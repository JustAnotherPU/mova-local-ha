"""Robot `/status/` pushes to the integration's status topic (PROTOCOL §4.4 step 6, §4.5): uid rewrite,
map-id rewrite of live frames (6.1), and path collection for the synthetic I-frame, `GET /api/map/path` and the
tracks of past cleans from the robot's history maps (ENTITIES §6.7).

No generic fan-out (PLAN §1), so this is the only path a robot push takes to the integration: every
`/status/<DID>/...` publish from the robot session is copied to `/status/<DID>/<UID>/<MODEL>/<REGION>/`,
also when the robot's own topic already equals it (§4.5 step 2 assumed fan-out covered that case).
"""
import dataclasses
import itertools
import json
import logging
import os
import re
import time

from . import entities, frames

log = logging.getLogger(__name__)

PATH_FILE = "map_path.txt"  # RULES §2
SUCTION_FILE = "map_suction.json"  # where on that path the suction level changed
SUCTION_DIR, SUCTION_KEEP = "clean_suction", 200  # the same for each past clean, <start time>.json; newest kept
PATH_POINTS = 8000  # PROTOCOL §4.5 step 4: points kept; past it the oldest tenth goes, whole tokens only
TAIL_POINTS = 40  # newest points in the camera's `live_path` attribute (ENTITIES §6.7)
OBSTACLES_MAX = 50  # laser_obstacle entries served
TRACK_POINTS = 1500  # per past clean served, after thinning
_TOKEN = re.compile(r"([MWSLlP])(-?\d{1,9}),(-?\d{1,9})")  # [Tasshack: dreame/map.py, the `tr` parser]; P ours
PASS_GAP = 300  # s: a task that opens this soon after a "mopping after sweeping" task closed is its mop pass
STARTS = "SWM"  # a piece starts here: sweep, sweep and mop, mop [Tasshack: types.py PathType]

# inferred (stub): saved-map pixel -> frame-map pixel. The spec gives only "the low 6 bits are the room id"
# for saved maps [unverified] (PROTOCOL §7) and p >> 2 = room 1..60, 61 unknown, 62 floor, 63 wall for frame
# maps (HA-INTEGRATION §5.2). So room ids 1..60 move to p >> 2 (rooms 7 and up included); the low-6-bit values
# 0 and 61..63 are carried over the same way, which is right only if saved maps use the same codes there;
# carpet and any upper-bit meaning are dropped. Replace once the saved-map encoding is known (PLAN §8 item 6).
_SAVED_TO_FRAME = bytes((p & 0x3F) << 2 for p in range(256))


class Forward:
    def __init__(self, broker, store, uid, model, region, cache=None):
        """cache: the robot's property cache (robot.cache); the path starts again when a task opens in it."""
        self.broker, self.store, self.uid, self.model, self.region = broker, store, uid, model, region
        self.cache = cache
        self._ids = itertools.count(1)  # inferred: ids of synthetic pushes; the integration does not match them
        self._saved = (None, None)  # (stat key of upload /9, saved map Frame or None)
        self.live = None  # latest decodable live frame (header source for the synthetic I-frame)
        self._tails = set()  # (frame type, tail key names) already logged (#12)
        self._task = None  # entities.task_open at the last look; None until the robot's state is known
        self._completed = None  # when the last cleaning record with completed true came (time.time)
        self._after = False  # the open task was a "mopping after sweeping" job at some look
        self.obstacles = []  # [[x, y, type]] of the newest laser_obstacle of this task
        file = store.root / PATH_FILE
        self._load(file.read_text(errors="replace") if file.exists() else "")
        self.suction = self._read_suction()  # [[absolute point index, level], ...]: the level (4.4) from that point on
        self._recorded = 0  # absolute index of the first point the next cleaning record covers
        # The path an earlier run left, until _watch_task knows whether it is the open task's: (its last write, the
        # index it ends at). Taken here, as every new point writes the file again.
        self._stored = (file.stat().st_mtime, self.base + len(self.points)) if self.points else None
        # when the mop task of a waiting pass mark was last seen open; after a start: the last write, the mark itself
        self._pass_at = self._stored[0] if self._stored else 0.0
        broker.on_robot_publish(self._on_publish)

    def _load(self, path):
        """Path text -> self.path, self.points; a new path id (served indexes start at 0 again)."""
        self.path, self.points, self.base, self._last = path, parse_path(path), 0, None
        marker = re.search(r"P([0-9]{1,3}),0$", path)  # a pass began and none of its points came yet
        self._pass = int(marker.group(1)) if marker else None
        self.path_id = os.urandom(4).hex()
        if len(self.points) > PATH_POINTS:
            self._trim()

    def topic(self):
        """The integration's one subscription (PROTOCOL §4.2). uid from config only (R7)."""
        did = self.broker.did
        return None if did is None else f"/status/{did}/{self.uid}/{self.model}/{self.region}/"

    def _on_publish(self, topic, payload):
        parts = topic.split("/")
        # Match by prefix and DID, never by uid (PROTOCOL §4.2).
        if len(parts) < 3 or parts[0] or parts[1] != "status" or parts[2] != self.broker.did:
            return
        self._watch_task()  # robot.py registered first: its cache already holds this push
        # inferred: copied even when the robot's topic equals the integration's (no fan-out delivers it otherwise)
        self.broker.send_to_subscribers(self.topic(), self.transform(payload))

    def transform(self, payload):
        """Map-id rewrite of every 6.1 value in a properties_changed push; anything else passes as it came."""
        try:
            msg = json.loads(payload)
        except (ValueError, UnicodeDecodeError):
            return payload
        data = msg.get("data") if isinstance(msg, dict) else None
        params = data.get("params") if isinstance(data, dict) else None
        if data is None or data.get("method") != "properties_changed" or not isinstance(params, list):
            return payload
        changed = False
        for it in params:
            if not (isinstance(it, dict) and it.get("siid") == 6 and it.get("piid") == 1
                    and isinstance(it.get("value"), str)):
                continue
            self._collect(it["value"])
            new = self.with_saved_map_id(it["value"])
            if new != it["value"]:
                it["value"], changed = new, True
        return json.dumps(msg, separators=(",", ":")).encode() if changed else payload

    def with_saved_map_id(self, text):
        """A live frame carrying the saved map's id (PROTOCOL §4.5 step 3). Unchanged while there is no saved map
        and when the frame does not decode: forwarded as it came, never dropped."""
        saved = self.saved_map()
        if saved is None:
            return text
        try:
            return frames.with_map_id(text, saved.map_id)
        except ValueError:
            return text

    def saved_map_file(self):
        """Path of the stored upload /9, or None while the DID is unknown."""
        if self.broker.did is None:
            return None
        try:
            return self.store.resolve_upload(f"ali_dreame/{self.uid}/{self.broker.did}/9")
        except ValueError:
            return None

    def saved_map(self):
        """The robot's current map in upload /9 as a Frame: the decodable mapstr[].map whose map id is curr_id (as
        mapdata.saved_maps selects it), else the first decodable one (ENTITIES §6.1), or None (PROTOCOL §4.5 step 3).
        Issue #10: with several saved maps the first entry need not be the current one."""
        file = self.saved_map_file()
        try:
            st = file.stat() if file else None
        except OSError:
            st = None
        if st is None:
            return None
        # inferred: re-read when /9 changes (a new or edited map), not only until first found
        key = (st.st_mtime_ns, st.st_size)
        if self._saved[0] == key:
            return self._saved[1]
        found = None
        try:
            doc = json.loads(file.read_bytes())
        except (OSError, ValueError):
            doc = None
        maps = doc.get("mapstr") if isinstance(doc, dict) else None
        current = doc.get("curr_id") if isinstance(doc, dict) else None
        first = None
        for entry in maps if isinstance(maps, list) else []:
            blob = entry.get("map") if isinstance(entry, dict) else None
            try:
                frame = frames.decode(blob) if isinstance(blob, str) else None
            except ValueError:
                continue  # inferred: "decodable" = a full frame (header and pixels), as the synthetic frame needs
            if frame is None:
                continue
            first = first or frame
            if current is not None and str(frame.map_id) == str(current):
                found = frame
                break
        matched = found is not None
        found = found or first
        self._saved = (key, found)
        if found is None:
            log.info("saved map not found in upload /9")
        else:
            log.info("saved map %s (%s)", found.map_id, "curr_id" if matched else "first entry, no curr_id match")
        return found

    def _collect(self, text):
        """PROTOCOL §4.5 step 4: append the frame tail's `tr` tokens to the persisted path, once per frame."""
        try:
            frame = frames.decode(text)
        except ValueError:
            return
        self.live = frame
        sig = (frame.frame_type, tuple(sorted(k[:40] for k in _tail(frame))))
        if sig not in self._tails and len(self._tails) < 64:  # #12: which keys carry the room progress; names only
            self._tails.add(sig)
            log.info("live frame type %s, tail keys %r", sig[0], ",".join(sig[1])[:600])
        tail = _tail(frame)
        if "laser_obstacle" in tail:  # each frame that has it carries the whole list [Tasshack: map.py]
            self.obstacles = laser_obstacles(tail["laser_obstacle"])
        tr = tail.get("tr")  # inferred: padding around the JSON tail is tolerated
        if not isinstance(tr, str) or not tr or (frame.frame_id, tr) == self._last:
            return  # the same frame again (a resend, or a map request's reply); equal steps in new frames are kept
        self._last = frame.frame_id, tr
        last = self.points[-1] if self.points else None
        pending = f"P{self._pass},0" if self._pass else ""
        new = parse_path(pending + tr, last, _kind(self.points, len(self.points) - 1))
        if not new:
            return  # nothing to draw (no piece started yet, or no token): the text keeps only what gives points
        self._mark_suction(self.base + len(self.points))
        self.points += new
        self._pass = None
        self.path += "".join(m.group(0) for m in _TOKEN.finditer(tr))
        if len(self.points) > PATH_POINTS:
            self._trim()
        self._set_path(self.path)

    def _trim(self):
        """Drop the oldest tenth past PATH_POINTS. The first kept point becomes a piece start of its piece's kind, so
        no relative step loses its origin, and the text is written again from the points (whole tokens only)."""
        cut = len(self.points) - PATH_POINTS * 9 // 10
        n = _pass_of(self.points, cut)
        first = self.points[cut][:2] + [_kind(self.points, cut)] + ([n] if n > 1 else [])
        self.points = [first] + self.points[cut + 1:]
        self.base += cut
        self.path = encode_path(self.points)
        if getattr(self, "suction", None):  # not yet set while the stored path loads
            before = [m for m in self.suction if m[0] <= self.base]
            self.suction = [[self.base, before[-1][1]]] * bool(before) + [m for m in self.suction if m[0] > self.base]
            self._write_suction()

    def _watch_task(self):
        """A task opens (from idle, as the robot's state says): a new path, however the clean was started (app,
        schedule, Home Assistant, the integration). Not on the first look after a start: that may be mid-task.
        A "mopping after sweeping" job runs as two tasks [observed, MOVA S70, fw 4.3.9]: the sweep task ends on the
        dock with a cleaning record that says completed, and the mop task opens about 20 s later, still on the dock.
        A task that opens like that (on the dock, within PASS_GAP of such a record, after a task of this path read
        "mopping after sweeping") is the mop pass: the path goes on with a pass mark instead of starting again.
        While no point has come since the mark, a task that opens within PASS_GAP of the last look that saw the mop task
        open is the same mop pass (the state flapped; the robot can stay minutes at the dock before the first mop
        point); a later one is a new clean, since the mop task closed without a point.
        A task open at the first look after a start keeps the stored path only if that can be its own (written since it
        began; in a mop pass too, since the mark is written when its task opens). That needs its cleaning time (4.2):
        until it is known, a later look decides.
        "No task open" counts only once the task status (4.7) was read, or 4.1 on a robot without 4.7: the first push
        after a start can be 4.1 alone, returning or charging in the middle of a clean."""
        c = self.cache
        if c is None:
            return
        now, t = entities.task_open(c), time.time()
        if not now and (4, 7) not in c and not ((4, 1) in c and entities.absent(c, (4, 7))):
            return  # not known yet, never a transition
        if self._task is False and now and not (self._pass and abs(t - self._pass_at) < PASS_GAP):
            if self._pass is None and self._after and self._completed is not None and t - self._completed < PASS_GAP \
                    and entities.on_dock(c) and self.points and _pass_of(self.points, len(self.points) - 1) == 1:
                self._pass = 2  # one mop pass per job
                self._set_path(self.path + "P2,0")
            else:
                self.clear_path()
        minutes = entities.num(c, (4, 2))
        if not now:
            self._stored = None  # the last clean's path: it stays until the next task opens
        elif self._stored and minutes is not None:
            if t - self._stored[0] > 60 * minutes + 600:
                self._drop_stored()
            self._stored = None
        if now and self._pass and not self._stored:  # not while the mark may be an earlier clean's
            self._pass_at = t
        if now and entities.mode(c) == "mopping_after_sweeping":
            self._after = True
        self._task = now

    def path_view(self, since=0, path_id=None, tail=None):
        """GET /api/map/path and the `live_path` attribute (ENTITIES §6.7): the points from absolute index `since` on
        when path_id is this path's, else from the first kept point; tail: only the newest that many."""
        n = self.base + len(self.points)
        start = since - self.base if path_id == self.path_id and self.base <= since <= n else 0
        if tail is not None:
            start = max(start, len(self.points) - tail)
        return {"id": self.path_id, "from": self.base + start, "n": n, "k": self.scale(self.points),
                "points": _chunk(self.points, start), "obstacles": self.obstacles, "suction": self.suction}

    def scale(self, points):
        saved = self.saved_map()
        return 1 if saved is None else path_scale(saved, points)

    def synthetic_iframe(self, now=None):
        """A saved-map I-frame the integration accepts as the current map (HA-INTEGRATION §5.2), or None.

        Saved map id and geometry kept; frame id and robot pose from the latest live frame, so the next
        P-frame (frame id + 1) fits; tail ris=2, fsm=1, rpur=1, tr = collected path.
        """
        saved = self.saved_map()
        if saved is None:
            return None
        live = self.live
        tail = _tail(saved)
        tail.update({"ris": 2, "fsm": 1, "rpur": 1, "tr": self.path})
        stamp = _tail(live).get("timestamp_ms") if live else None
        # inferred: with no live frame since start (the usual docked case) the header keeps the saved map's
        # own frame id and pose, and timestamp_ms is now; the spec names no source for that case.
        tail["timestamp_ms"] = stamp if type(stamp) is int else int((time.time() if now is None else now) * 1000)
        src = live or saved
        frame = dataclasses.replace(saved, frame_id=src.frame_id, frame_type=ord("I"), robot_x=src.robot_x,
                                    robot_y=src.robot_y, robot_angle=src.robot_angle,
                                    pixels=saved.pixels.translate(_SAVED_TO_FRAME),
                                    tail=json.dumps(tail, separators=(",", ":")).encode())
        return frames.encode(frame)

    def clear_path(self):
        """A new clean starts (a task opened, _watch_task)."""
        self._load("")
        self.obstacles, self._completed, self._after = [], None, False
        self.suction, self._recorded = [], 0
        self._write_suction()
        self._set_path("")

    def _drop_stored(self):
        """The add-on was down when the open task began, so the stored path is an earlier clean's. The points that came
        since the start are this task's and stay, from their first piece start on (lines before it have no origin)."""
        new, last = self.points[max(0, self._stored[1] - self.base):], self._last
        while new and len(new[0]) < 3:
            del new[0]
        self._load(encode_path([p[:3] for p in new]))  # without the pass a waiting mark gave them
        self._last = last
        self._set_path(self.path)
        self.suction, self._recorded = self.suction[-1:] and [[0, self.suction[-1][1]]], 0
        self._write_suction()

    def on_event(self, siid, eiid, arguments):
        """A cleaning record (event 4.1) that says completed: the next task may be this job's mop pass (_watch_task)."""
        if (siid, eiid) != (4, 1) or not isinstance(arguments, list):
            return
        args = {a["piid"]: a.get("value") for a in arguments if isinstance(a, dict) and type(a.get("piid")) is int}
        self._record_suction(args.get(8))
        completed = args.get(13)
        if completed == 1 or completed is True:
            self._completed = time.time()

    # ---- suction along the path: the robot's history maps do not carry it, so it is kept here ----

    def _mark_suction(self, at):
        level = entities.num(self.cache, (4, 4)) if self.cache is not None else None
        if level is None or (self.suction and self.suction[-1][1] == level):
            return
        self.suction = [m for m in self.suction if m[0] < at] + [[at, level]]
        self._write_suction()

    def _write_suction(self):
        """Indexes relative to the kept points, as the path text has no base."""
        try:
            self.store.write_atomic(SUCTION_FILE, json.dumps([[max(0, i - self.base), v] for i, v in self.suction]).encode())
        except OSError as e:
            log.warning("suction marks not saved: %s", type(e).__name__)

    def _read_suction(self):
        try:
            marks = json.loads((self.store.root / SUCTION_FILE).read_bytes())
        except (OSError, ValueError):
            return []
        ok = isinstance(marks, list) and all(isinstance(m, list) and [type(v) for v in m] == [int, int] for m in marks)
        return [[self.base + i, v] for i, v in marks if 0 <= i <= len(self.points)] if ok else []

    def _record_suction(self, start):
        """A cleaning record came: keep the levels of the points since the record before it, as pieces of path."""
        first, end = max(0, self._recorded - self.base), len(self.points)
        self._recorded = self.base + end
        if type(start) is not int or start <= 0 or first >= end or not self.suction:
            return
        marks, pieces = [[i - self.base, v] for i, v in self.suction] + [[end, None]], []
        for (i, level), (j, _) in zip(marks, marks[1:]):
            if j <= first:
                continue
            i = max(first, i)
            if i > first and len(self.points[i]) == 2:
                i -= 1  # a level holds for the line to its first point, which starts at the point before
            if j - i > 1:
                pieces.append([level, thin_path(_chunk(self.points[:j], i), TRACK_POINTS)])
        try:
            folder = self.store.root / SUCTION_DIR
            folder.mkdir(exist_ok=True)
            self.store.write_atomic(f"{SUCTION_DIR}/{start}.json", json.dumps(pieces, separators=(",", ":")).encode())
            for old in sorted(folder.glob("*.json"), key=lambda p: int(p.stem) if p.stem.isdigit() else 0)[:-SUCTION_KEEP]:
                old.unlink(missing_ok=True)
        except OSError as e:
            log.warning("suction of the clean not saved: %s", type(e).__name__)

    def past_suction(self, start):
        """[[level, points], ...] of a past clean, or None when this add-on did not record it."""
        try:
            return json.loads((self.store.root / SUCTION_DIR / f"{int(start)}.json").read_bytes())
        except (OSError, ValueError):
            return None

    def _set_path(self, path):
        self.path = path
        # shortcut: one atomic write per live frame; batch it if frame rates ever make the disk busy
        try:
            self.store.write_atomic(PATH_FILE, path.encode())
        except OSError as e:  # never let a disk error stop the push itself
            log.warning("map path not saved: %s", type(e).__name__)

    def push_properties(self, items):
        """PROTOCOL §4.4 step 6: valid get_properties values (code 0, siid not 6) as one properties_changed push."""
        self._watch_task()
        did = self.broker.did
        params = [{"did": did, "siid": it["siid"], "piid": it["piid"], "value": it["value"]}
                  for it in items if isinstance(it, dict) and it.get("code") == 0 and "value" in it
                  and type(it.get("siid")) is int and type(it.get("piid")) is int and it["siid"] != 6]
        if did is None or not params:
            return
        n = next(self._ids)
        # Envelope as the robot's own pushes (PROTOCOL §4.3): numeric did at the top, string did in params.
        msg = {"id": n, "did": int(did), "data": {"id": n, "method": "properties_changed", "params": params}}
        self.broker.send_to_subscribers(self.topic(), json.dumps(msg, separators=(",", ":")).encode())


def parse_path(text, last=None, kind="S"):
    """`tr` tokens as points: [x, y, kind] where a piece starts (S sweep, W sweep and mop, M mop: the robot did not
    draw from the point before), [x, y] for a line to the point. `L` is relative to the point before it; `l` is
    absolute and continues the line, also across frames [Tasshack: dreame/map.py; observed on a MOVA V50:
    `S-6167,238l-6171,1745L12,53`]. last: the point the text goes on from. Lines before the first piece start have
    nothing to draw from and are dropped; units as sent (path_scale). `P<n>,0` is this add-on's own mark (never
    sent by the robot; the integration's parser skips it): the next point starts pass n of the job, as
    [x, y, kind, n]. kind: the kind of the piece `last` belongs to."""
    out, prev, piece, mark = [], last, last is not None, None
    for op, a, b in _TOKEN.findall(text or ""):
        a, b = int(a), int(b)
        if op == "P":
            mark = a if 1 < a < 1000 else None
            continue
        if op == "L":
            if prev is None:
                continue
            a, b = prev[0] + a, prev[1] + b
        kind = op if op in STARTS else kind
        prev = [a, b, op] if op in STARTS else [a, b]
        piece = piece or op in STARTS
        if piece:
            if mark:
                prev, mark = [a, b, kind, mark], None
            out.append(prev)
    return out


def encode_path(points):
    """parse_path's points as `tr` text: piece starts absolute, lines as `L` steps."""
    out, prev = [], None
    for p in points:
        if len(p) == 4:
            out.append(f"P{p[3]},0")
        if len(p) >= 3 or prev is None:
            out.append(f"{p[2] if len(p) >= 3 else 'S'}{p[0]},{p[1]}")
        else:
            out.append(f"L{p[0] - prev[0]},{p[1] - prev[1]}")
        prev = p
    return "".join(out)


def _kind(points, i):
    """The kind of the piece point i belongs to."""
    return next((p[2] for p in reversed(points[:i + 1]) if len(p) >= 3), "S")


def _pass_of(points, i):
    """The pass of the job point i belongs to (1 before any pass mark)."""
    return next((p[3] for p in reversed(points[:i + 1]) if len(p) == 4), 1)


def _chunk(points, start):
    """points[start:]; a first point that continues a line carries its piece's kind in lower case, so a reader who
    missed the points before it can still start a piece there."""
    out = points[start:]
    if out and len(out[0]) == 2:
        n = _pass_of(points, start)
        out = [out[0] + [_kind(points, start).lower()] + ([n] if n > 1 else [])] + out[1:]
    return out


def path_scale(saved, points):
    """1 or 10: the factor that puts more path points inside the saved map (mm). inferred: other integrations read
    the units as cm; either unit then draws in the right place."""
    x0, y0 = saved.left, saved.top
    x1, y1 = x0 + saved.width * saved.grid_size, y0 + saved.height * saved.grid_size
    pts = points[::max(1, len(points) // 400)]

    def inside(k):
        return sum(x0 <= p[0] * k <= x1 and y0 <= p[1] * k <= y1 for p in pts)
    return 10 if inside(10) > inside(1) else 1


def _simplify(points, tol):
    """Ramer-Douglas-Peucker: drop points closer than tol to the line between their neighbours."""
    if len(points) < 3:
        return list(points)
    keep, stack = {0, len(points) - 1}, [(0, len(points) - 1)]
    while stack:
        i, j = stack.pop()
        (ax, ay), (bx, by) = points[i][:2], points[j][:2]
        dx, dy, far, at = bx - ax, by - ay, -1.0, None
        norm = (dx * dx + dy * dy) ** 0.5
        for k in range(i + 1, j):
            px, py = points[k][:2]
            d = abs(dy * (px - ax) - dx * (py - ay)) / norm if norm else ((px - ax) ** 2 + (py - ay) ** 2) ** 0.5
            if d > far:
                far, at = d, k
        if at is not None and far > tol:
            keep.add(at)
            stack += [(i, at), (at, j)]
    return [points[k] for k in sorted(keep)]


def thin_path(points, limit, tol=10):
    """points thinned piece by piece to at most limit (pieces keep their start and end), tol doubling as needed."""
    pieces, cur = [], []
    for p in points:
        if len(p) >= 3 and cur:
            pieces.append(cur)
            cur = []
        cur.append(p)
    pieces += [cur] if cur else []
    while True:
        out = [p for piece in pieces for p in _simplify(piece, tol)]
        # ponytail: with very many pieces (above about limit / 2) thinning cannot reach the limit and the newest
        # points are kept; merge short pieces first if real tracks ever lose their start
        if len(out) <= limit or tol > 100000:
            return _chunk(out, len(out) - limit) if len(out) > limit else out
        tol *= 2


def history_track(frame):
    """(points thinned to TRACK_POINTS, k, obstacles) of a history map (the frame a cleaning record names, event 4.1
    piid 9): its tail carries that clean's whole `tr` and `laser_obstacle` [observed, MOVA S70 Roller, fw 4.3.9].
    None when it has no path."""
    tail = _tail(frame)
    tr = tail.get("tr")
    points = parse_path(tr) if isinstance(tr, str) else []
    if not points:
        return None
    points = thin_path(points, TRACK_POINTS)
    return points, path_scale(frame, points), laser_obstacles(tail.get("laser_obstacle"))


def laser_obstacles(value):
    """laser_obstacle entries `[x, y, type, possibility?, id?]` [Tasshack: map.py], or `[x, y]` [observed in the
    history maps of a MOVA S70], as [[x, y, type]] (ints; type None when the entry has none); entries that do not
    parse are skipped. type is the robot's obstacle type number, unchecked."""
    out = []
    for e in value if isinstance(value, list) else ():
        if not isinstance(e, list) or len(e) < 2:
            continue
        try:
            x, y, *kind = (int(float(v)) for v in e[:3])
        except (TypeError, ValueError, OverflowError):
            continue
        kind = kind[0] if kind else None
        if abs(x) < 10 ** 7 and abs(y) < 10 ** 7 and (kind is None or 0 <= kind < 2 ** 31):
            out.append([x, y, kind])
        if len(out) >= OBSTACLES_MAX:
            break
    return out


def _tail(frame):
    try:
        tail = json.loads(frame.tail.decode("utf-8").strip(" \t\r\n\x00"))
    except (ValueError, UnicodeDecodeError):
        return {}
    return tail if isinstance(tail, dict) else {}
