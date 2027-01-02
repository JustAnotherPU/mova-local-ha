"""Gallery (PHASE2 §A6, §E F7): obstacle photos, saved maps, Wi-Fi map, recovery maps and history maps.

One provider: routes (peer class "ha") and the sensor `obstacles`. Pictures come from stored uploads; the only robot calls are
one 4/6 per obstacle photo (photos.py: guard ledger R2/R3, never twice) and action 6/4 on request (Wi-Fi map). A photo
the robot uploaded by itself is served from that upload and never asked for.
A picture that cannot be shown is a 404 JSON {"available": false, "reason": ...}, never a broken image.

Wiring (slice W, __main__.py):
    gallery.Gallery(store, forward.saved_map_file, cfg.obstacle_photos)

Routes:
    GET  /api/gallery                        JSON index: obstacles, saved_maps, recovery_maps, history_maps
    GET  /api/gallery/obstacle?n=<n>         JPEG of live-map obstacle n (requests it once, then the cache)
    GET  /api/gallery/saved_map?id=<map id>  PNG (mapimg) of a saved map from upload /9
    GET  /api/gallery/wifi_map?id=<map id>   PNG of that saved map's `whm` W frame
    POST /api/gallery/wifi_map  body {}      action 6/4: the robot makes a new Wi-Fi map [unpinned: what it uploads]
    GET  /api/gallery/recovery_map?n=<n>     PNG of recovery entry n (`rismobj` upload)
    GET  /api/gallery/history_map?n=<n>      PNG of history entry n (event 4.1 piid 9 upload), newest first

Object names (6.9, `rismobj`, 4.1 piid 9) are robot data: they reach the disk only through store.resolve_upload,
exact lookup, and never appear in the index or a log line (they carry the DID, R6).
"""
import asyncio
import hashlib
import json
import logging
import time
import urllib.parse

from . import cipher, frames, mapdata, mapimg
from .photos import ANSWER_WITHIN, Photos, open_sent, sent
from .photos import FILENAME as PHOTO_NAME

RECOVERY_LIST = (6, 9)  # [T types.py:1682]: JSON with object_name/obj_name, or the bare name [T device.py:974-989]
HISTORY_EVENT, HISTORY_FILE = (4, 1), 9  # [T types.py:1610, 4505-4511]: "<object>" or "<object>,<key>" (AES)
HISTORY_MAX = 50  # inferred: newest clean records listed
LATE = 60.0  # s a photo can still come after its request timed out [observed, r9419h fw 4.3.9: 12 to 32 s while cleaning]
WIFI_ACTION = {"siid": 6, "aiid": 4, "in": []}  # [T types.py:1987, map.py:443-449]
WIFI_PERIOD = 60.0  # inferred: one Wi-Fi map request a minute is plenty
W_FRAME = ord("W")  # [T types.py:4602-4606]
# W-frame pixel (low nibble) -> palette index [T map.py:4575-4582, types.py:4609-4617]; anything else is outside.
WIFI_PIXELS = {2: 1, 10: 2, 11: 3, 12: 4, 13: 5, 14: 6}
WIFI_PALETTE = [(0, 0, 0), (160, 160, 160), (200, 200, 200),          # outside, wall, unreached
                (220, 80, 60), (240, 170, 60), (150, 200, 90), (60, 170, 90)]  # poor, low, high, excellent
_WIFI_LUT = bytes(WIFI_PIXELS.get(p & 0x0F, 0) for p in range(256))


def _na(reason, status=404):
    return status, {"available": False, "reason": reason}, {}


def _png(data):
    return 200, data, {"Content-Type": "image/png"}


def _int_arg(req, name):
    """One non-negative int query argument, else None."""
    values = urllib.parse.parse_qs(req.query or "").get(name, [])
    v = values[0] if len(values) == 1 else ""
    return int(v) if v.isascii() and v.isdigit() and len(v) <= 9 else None


# ---------- pure helpers ----------

log = logging.getLogger(__name__)
OBSTACLES_FILE = "obstacles.json"  # the last list, for the sensor after a restart


def obstacle_list(model):
    """Index entries of the live map's obstacles (mapdata Model), or None when the model has none. No file names."""
    obs = model.get("obstacles") if isinstance(model, dict) else None
    if obs is None:
        return None
    return [{"n": o["n"], "x": o["x"], "y": o["y"], "type": o["type"], "possibility": o["possibility"],
             "ignore": o["ignore"], "photo": _photo_file(o) is not None} for o in obs]


def _photo_file(o):
    """[T map.py:1229-1233]: a file name and picture status 2 (or none given)."""
    f = o.get("file")
    return f if f and len(f) > 1 and o.get("picture_status") in (None, 2) else None


def photo_id(o):
    """A name for an object's photo that does not give the robot's file name away; None without a photo. The same in the
    live map and in the history map of that clean, where the object's number can differ."""
    file = _photo_file(o)
    if file is None:
        return None
    name = file.removeprefix("/")
    if not PHOTO_NAME.fullmatch(name):  # data/record/<n>.jpg (r2338a): a number can come back, the object id tells them apart
        name = f"{name}-{o.get('object_id')}"
    return hashlib.sha256(name.encode()).hexdigest()[:16]


def decode_text(text):
    """(Frame, None) for an encoded saved-map style frame, else (None, reason). Never raises."""
    if not isinstance(text, str):
        return None, "undecodable"
    if "," in text:
        return None, "encrypted"  # vendor AES with an IV this repo must not hold (R6)
    try:
        return frames.decode(text), None
    except ValueError:
        return None, "undecodable"


def render_text(text):
    """(PNG, None) for an encoded saved-map style frame, else (None, reason). Never raises."""
    frame, reason = decode_text(text)
    return render_frame(frame) if frame is not None else (None, reason)


def render_frame(frame):
    """(PNG, None) for a decoded frame (mapimg rendering), else (None, reason). Never raises."""
    try:
        saved = mapimg.build(frame)
    except (ValueError, TypeError, KeyError, IndexError):
        return None, "undecodable"
    return (saved.png, None) if saved is not None else (None, "empty")


def wifi_png(frame):
    """PNG of a W frame (rows flipped like mapimg.render), or None when nothing known is in it."""
    w, h = frame.width, frame.height
    if frame.frame_type != W_FRAME or not w * h:
        return None
    idx = frame.pixels.translate(_WIFI_LUT)
    if not idx.strip(b"\x00"):
        return None
    s = mapimg.scale_for(w, h)
    rows = []
    for y in range(h - 1, -1, -1):
        wide = bytearray(w * s)
        for i in range(s):
            wide[i::s] = idx[y * w:(y + 1) * w]
        rows.extend([wide] * s)
    return mapimg.png(rows, w * s, WIFI_PALETTE)


def wifi_from_saved(saved_map):
    """(PNG, None) from a SavedMap's tail `whm` [T map.py:5015-5021], else (None, reason)."""
    frame = saved_map.get("frame")
    whm = mapimg.tail_json(frame).get("whm") if frame is not None else None
    if not isinstance(whm, str) or len(whm) < 2:
        return None, "no wifi map"
    if "," in whm:
        return None, "encrypted"
    try:
        png = wifi_png(frames.decode(whm))
    except ValueError:
        return None, "undecodable"
    return (png, None) if png is not None else (None, "unknown format")  # store and show a known frame only


def history_list(events):
    """[(time, object or None, reason or None, {piid: value})] from stored 4.1 events, newest first."""
    out = []
    for ev in events:
        args = ev.get("arguments") if isinstance(ev, dict) else None
        args = {a["piid"]: a.get("value") for a in args
                if isinstance(a, dict) and type(a.get("piid")) is int} if isinstance(args, list) else {}
        name = args.get(HISTORY_FILE)
        if isinstance(name, str) and len(name) > 1:
            obj, _, key = name.partition(",")
            out.append((ev.get("t"), None if key else obj, "encrypted" if key else None, args))
    return out[:HISTORY_MAX]


# ---------- the provider ----------

class _Robot:
    """photos.Photos' robot, routed through ctx.call (guard, rate limits); timeout and origin are ctx.call's own."""

    def __init__(self, ctx):
        self.ctx = ctx

    async def call(self, method, params, timeout=None, origin=None):
        # the guard's ledger already stops a repeat (R3); only the global command cap applies here
        return await self.ctx.call(method, params, key=("gallery_photo",), period=0.0)


class Gallery:
    name = "gallery"
    poll = (RECOVERY_LIST,)
    commands = {}
    send_commands = {}

    def __init__(self, store, saved_map_file, request_photos=True):
        self.store, self.saved_map_file, self.request_photos = store, saved_map_file, request_photos
        self._photos = None
        self._disk = Photos(None, store, request=False)  # cache and late arrivals only, never a robot call
        self._asked = {}  # photo id -> [task, monotonic time it ended or None]
        self._map_ids = {}  # history map object -> saved map id or None (history_map_id)
        self._obstacles = self._read_obstacles()
        self.routes = {
            ("GET", "/api/gallery"): (self._index, "ha"),
            ("GET", "/api/gallery/obstacle"): (self._obstacle, "ha"),
            ("GET", "/api/gallery/saved_map"): (self._saved_map, "ha"),
            ("GET", "/api/gallery/wifi_map"): (self._wifi_map, "ha"),
            ("POST", "/api/gallery/wifi_map"): (self._wifi_request, "ha"),
            ("GET", "/api/gallery/recovery_map"): (self._recovery_map, "ha"),
            ("GET", "/api/gallery/history_map"): (self._history_map, "ha"),
        }

    def photos(self, ctx):
        """The one photos.Photos of the add-on's map side (this page and photo_export.py share its lock)."""
        if self._photos is None:
            self._photos = Photos(_Robot(ctx), self.store, self.request_photos, pwd=True)  # R22 canary
        return self._photos

    def _sent(self, o):
        """The upload of this photo that the robot sent by itself (photos.sent), or None."""
        return sent(self.store, _photo_file(o), o.get("object_id"), o.get("key"))

    def _open_sent(self, o):
        """(JPEG or None, reason) of a photo the robot sent by itself; (None, None) when it sent none."""
        path = self._sent(o)
        if path is None:
            return None, None
        try:
            data = open_sent(path, o["key"])
        except cipher.OpensslUnavailable:
            log.warning("photo: openssl did not run; tried again on the next call")
            return None, "not now"
        return (data, None) if data is not None else (None, "undecodable")

    def stored_photo(self, o):
        """The photo of an obstacle when it is on disk already, else None. Never asks the robot (ask_photo does). One the
        robot sent by itself is still encrypted there."""
        path = self._sent(o)
        if path is not None:
            return path
        file = _photo_file(o)
        if file is None or not PHOTO_NAME.fullmatch(file.removeprefix("/")):
            return None
        name = file.rsplit("/", 1)[-1]
        for path in (f"data/record/ai_image/{name}", f"camera/aiimg_{name}"):
            try:
                p = self.store.resolve_upload(path)
                if p.is_file():
                    with p.open("rb") as f:
                        if f.read(3) == b"\xff\xd8\xff":
                            return p
            except (OSError, ValueError):
                pass
        return None

    async def ask_photo(self, ctx, o):
        """(JPEG or None, reason) of an object, asking the robot when the photo is not on disk, also while it cleans.
        Does not wait: "asked" says to call again. "gone": it was asked for once and did not come (R3: never twice).
        "not now": the request did not reach the robot. "off": obstacle_photos is off. A photo the robot sent by itself is
        answered at once; "undecodable": its key does not open it, and its name is not one to ask the robot for."""
        file, pid = _photo_file(o), photo_id(o)
        if pid is None:
            return None, "no photo"
        data, reason = await asyncio.to_thread(self._open_sent, o)
        if data is not None or reason == "not now":
            return data, reason
        if not PHOTO_NAME.fullmatch(file.removeprefix("/")):
            return None, reason or "no photo"
        data = await self._disk.get(file)
        if data is not None:
            return (data, None) if data.startswith(b"\xff\xd8\xff") else (None, "gone")
        if not self.request_photos:
            return None, "off"
        asked = self._asked.get(pid)
        if asked is not None:
            task, ended = asked
            if not task.done() or (time.monotonic() - ended < LATE and not task.result()):
                return None, "asked"
        if self.store.ledger_has(file.removeprefix("/")):
            return None, "gone"
        if asked is not None:
            del self._asked[pid]
            return None, "not now"
        self._asked[pid] = entry = [None, None]

        async def ask():
            """True when no upload is coming: refused, denied or offline. False when it can still come late."""
            t = time.monotonic()
            try:
                got = await self.photos(ctx).get(file)
            except Exception as e:
                log.warning("photo request failed: %s", type(e).__name__)
                got = None
            entry[1] = time.monotonic()
            return got is None and entry[1] - t < ANSWER_WITHIN - 1
        entry[0] = asyncio.ensure_future(ask())
        return None, "asked"

    def configs(self, ctx):
        # shortcut: no camera entities (states() may not read files); add them if HA cards need them
        if self._current_obstacles(ctx) is not None:
            yield "sensor", "obstacles", {"name": "Obstacles", "icon": "mdi:map-marker-alert"}

    def _read_obstacles(self):
        try:
            obs = json.loads((self.store.root / OBSTACLES_FILE).read_bytes())
        except (OSError, ValueError):
            return None
        return obs if isinstance(obs, list) else None

    def _current_obstacles(self, ctx):
        """The live map's list, else the last one: a docked robot sends no live map, so without the file the sensor
        would be removed from Home Assistant at each restart of the add-on."""
        obs = obstacle_list(ctx.map)
        if obs is not None and obs != self._obstacles:
            self._obstacles = obs
            try:
                self.store.write_atomic(OBSTACLES_FILE, json.dumps(obs).encode())
            except OSError as e:
                log.warning("obstacles not saved: %s", type(e).__name__)
        return self._obstacles

    # shortcut: every picture is rendered again on each GET (no PNG cache); add one keyed by file stat if slow

    def states(self, ctx):
        """The live map's obstacles, as in GET /api/gallery (#21). A sensor of its own: the camera's attributes are
        near Home Assistant's 16 kB recorder limit already."""
        obs = self._current_obstacles(ctx)
        return {} if obs is None else {"obstacles": (str(len(obs)), {"obstacles": obs}, True)}

    # ---- stored files ----

    def _read(self, obj):
        """Bytes of a stored upload by exact object name, or None."""
        try:
            path = self.store.resolve_upload(obj.lstrip("/")) if isinstance(obj, str) else None
            ok = path is not None and path.is_file() and not path.name.endswith(".part")  # never a half upload
            return path.read_bytes() if ok else None
        except (ValueError, OSError):
            return None

    def _saved(self):
        file = self.saved_map_file()
        try:
            return mapdata.saved_maps(file.read_bytes() if file is not None else None)["maps"]
        except OSError:
            return []

    def _recovery_name(self, ctx):
        raw = ctx.value(*RECOVERY_LIST)
        try:
            doc = json.loads(raw) if isinstance(raw, str) else None
        except ValueError:
            doc = None
        if isinstance(doc, dict):
            return doc.get("object_name") or doc.get("obj_name")
        return raw if isinstance(raw, str) and raw else None

    def _recovery(self, ctx):
        name = self._recovery_name(ctx)
        data = self._read(name) if name is not None else None
        if data is None:  # inferred: upload index 8 beside /9 holds the recovery list (PROTOCOL §7 [observed])
            file = self.saved_map_file()
            try:
                data = file.with_name("8").read_bytes() if file is not None else None
            except OSError:
                data = None
        return mapdata.recovery_maps(data)

    def _stored_frame(self, obj):
        """(Frame, None) of a stored upload holding one encoded frame, else (None, reason)."""
        if not obj:
            return None, "no map"
        if "," in obj:
            return None, "encrypted"
        text = self._read(obj)
        return decode_text(text.decode("utf-8", "replace")) if text is not None else (None, "not stored")

    def _history(self):
        return history_list(self.store.read_events(siid=HISTORY_EVENT[0], eiid=HISTORY_EVENT[1]))

    def _history_frame(self, item):
        obj, reason = item[1], item[2]
        return (None, reason) if reason else self._stored_frame(obj)

    def history_map_id(self, item):
        """The saved map a past clean was made on (mapdata.saved_map_id), or None. The upload of a finished clean does
        not change, so each is decoded once."""
        if item[1] not in self._map_ids:
            frame, _reason = self._history_frame(item)
            if frame is None:
                return None  # not kept: the upload may still arrive
            self._map_ids[item[1]] = mapdata.saved_map_id(frame)
        return self._map_ids[item[1]]

    def history(self):
        """The history maps for GET /api/map/path: [(start, item, stored)], newest first. start: the record's start
        time (piid 8), else the event's time; item: a _history() entry for _history_frame; stored: not encrypted and
        its upload is on disk (not decoded here: that waits for the request)."""
        out = []
        for item in self._history():
            try:
                path = self.store.resolve_upload(item[1].lstrip("/")) if item[1] else None
                stored = path is not None and path.is_file() and not path.name.endswith(".part")
            except (ValueError, OSError):
                stored = False
            out.append((item[3][8] if type(item[3].get(8)) is int else item[0], item, stored))
        return out

    # ---- routes ----

    async def _index(self, ctx, req, body):
        saved = [{"map_id": m["map_id"], "name": m["name"], "rotation": m["rotation"], "selected": m["selected"],
                  "available": m["error"] is None and m["frame"] is not None, "reason": m["error"],
                  "wifi_map": wifi_from_saved(m)[0] is not None} for m in self._saved()]
        recovery = []
        for n, e in enumerate(self._recovery(ctx)):
            reason = self._stored_frame(e["rismobj"])[1]  # decoded, not rendered: rendering waits for the GET
            recovery.append({"n": n, "map_id": e["map_id"], "time": e["time"], "first": e["first"],
                             "available": reason is None, "reason": reason})
        history = []
        for n, item in enumerate(self._history()):
            reason = self._history_frame(item)[1]
            history.append({"n": n, "time": item[0], "available": reason is None, "reason": reason})
        return 200, {"obstacles": obstacle_list(ctx.map), "saved_maps": saved, "recovery_maps": recovery,
                     "history_maps": history}, {}

    async def _obstacle(self, ctx, req, body):
        n = _int_arg(req, "n")
        if n is None:
            return _na("bad n", 400)
        obs = (ctx.map or {}).get("obstacles") if isinstance(ctx.map, dict) else None
        o = next((o for o in obs or () if o["n"] == n), None)
        file = _photo_file(o) if o is not None else None
        if file is None:
            return _na("no photo")
        data, _reason = await asyncio.to_thread(self._open_sent, o)
        if data is None:
            data = await self.photos(ctx).get(file)
        if data is None:
            return _na("no photo")
        if not data.startswith(b"\xff\xd8\xff"):
            return _na("not a JPEG")
        return 200, data, {"Content-Type": "image/jpeg"}

    def _saved_by_id(self, req):
        map_id = _int_arg(req, "id")
        return next((m for m in self._saved() if map_id is not None and m["map_id"] == map_id), None)

    async def _saved_map(self, ctx, req, body):
        m = self._saved_by_id(req)
        if m is None:
            return _na("no map")
        png, reason = render_frame(m["frame"]) if m["frame"] is not None else (None, m["error"])
        return _png(png) if png else _na(reason)

    async def _wifi_map(self, ctx, req, body):
        m = self._saved_by_id(req)
        png, reason = wifi_from_saved(m) if m is not None else (None, "no map")
        return _png(png) if png else _na(reason)

    async def _wifi_request(self, ctx, req, body):
        if body != {}:
            return 400, {"ok": False, "error": "body must be {}"}, {}
        result = await ctx.call("action", {**WIFI_ACTION, "in": []}, period=WIFI_PERIOD)
        code = result.get("code", 0) if isinstance(result, dict) else None
        return 200, {"ok": code == 0, "code": code}, {}

    async def _recovery_map(self, ctx, req, body):
        n, entries = _int_arg(req, "n"), self._recovery(ctx)
        frame, reason = self._stored_frame(entries[n]["rismobj"]) if n is not None and n < len(entries) \
            else (None, "no map")
        png, reason = render_frame(frame) if frame is not None else (None, reason)
        return _png(png) if png else _na(reason)

    async def _history_map(self, ctx, req, body):
        n, items = _int_arg(req, "n"), self._history()
        frame, reason = self._history_frame(items[n]) if n is not None and n < len(items) else (None, "no map")
        png, reason = render_frame(frame) if frame is not None else (None, reason)
        return _png(png) if png else _na(reason)
