"""The map page (PHASE2 §E F8): serves map.html, map.css and map.js to the ingress proxy only, and the read-only
geometry the page draws (GET /api/map, GET /api/map/image).

The page is plain HTML, CSS and vanilla JS with relative URLs only (ingress prefixes the path), served at the ingress
root depth like the setup page: "/map", "/map.css", "/map.js". Loading it only reads; every change is a button press.
It calls the routes of mapedit.MapEdit (class R incl. thresholds, curtains, low_lying, carpets, carpets/cleanset,
furniture, floor_plan/wall, floor_plan/reset and GET multi_floor; vault; class X incl. x/multi_floor, which takes no typed name),
rooms.Rooms (never order/clear's route), shortcuts.Shortcuts (delete with the typed name; no run route: running stays the
start_shortcut send_command), cruise.Cruise, settings.Settings' DND routes (never time_zone), the two GET routes
below, and one route slice W adds. The robot-reading lists (shortcuts, cruise, DND) are read at page load and after
their own actions only; 6.7 only on the "Read state" button.
    POST /api/map/request   {} -> sends 6/1 (the request_map payload) through ctx.call even when docked, and feeds
                            the reply's frame (out piid 1, or the upload named by piid 3, as extras._iframe reads it)
                            into forward.live, so MapEdit's class X preflight sees a live frame. 404 is tolerated.

GET /api/map (peer "ha"), the selected saved map of upload /9, the map MapEdit edits and takes inverses from:
    {"device_name": str | None,  # the robot this answer is about; ?robot=<device_name> picks another (web.serve)
     "map": bool, "reason": str | None, "destructive_enabled": bool, "maps": [{"map_id", "name", "selected"}],
     "version": str | None,                              # changes with every upload /9: the page waits for it
     "map_id", "name", "rotation",                       # name: saved name, else "Map <id>" (F5's confirm rule)
     "left", "top", "grid", "width", "height", "scale",  # image pixel = ((x - left) / grid * scale,
                                                         #                (top + height * grid - y) / grid * scale)
     "rooms": [{"id", "name", "type", "hidden", "material", "direction", "x0", "y0", "x1", "y1", "x", "y"}],
                                                         # mapdata names and floor (raw seg_inf), mapimg boxes
                                                         # (a room without pixels has no box: null coordinates)
     "room_types": {str type: name}, "walls" | "no_go" | "no_mop": [[x0, y0, x1, y1], ...],
     "charger": {"x", "y", "a"} | None, "robot": {"x", "y", "a"} | None, "live_frame_id": int | None,
     "lists": {kind: [{"box": [x0, y0, x1, y1] | None, "raw": item as read}] | None},
         # kind: walls, no_go, no_mop (vw), passable, impassable, ramps (vws), curtains, low_lying (asa quads).
         # Taken from mapdata.inverse, so every item the robot holds is listed verbatim (none skipped): the page
         # posts `raw` for an item it keeps, and mapedit's full-list routes send it back unchanged (PLAN3 A).
         # None: the current value is unknown, so the kind cannot be edited.
     "carpets": [{"id", "shape", "type", "box", "raw"}] | None,   # vw.addcpt as mapdata reads it
     "carpet_cleanset": [[from, id, type, bits], ...] | None,     # the saved map's, else the live frame's (same map)
     "furniture": [Furniture] | None,  # mapdata's model key as it is (slice F); None: the map has no
                                         # funiture_info, so the page hides its furniture section
     "floor_plan": {"rooms": [{"id", "walls": [Segment]}], "doors": [Segment]} | None,  # mapdata's model key
                                         # (walls_info); None hides the walls-and-doors section
     "blocked": {"grid", "left", "top", "runs": [[row, x0, x1], ...]} | None,  # blocked(): floor the plan draws
                                         # that the robot does not reach; cell columns x0 to x1 - 1
     "carpet": {"grid", "left", "top", "runs": [[row, x0, x1], ...]},  # the cells the saved map marks as carpet
                                         # (the robot's own detection, mapimg.carpet_cells): cell columns x0 to x1 - 1
     "carpets_found": [[x0, y0, x1, y1], ...]}  # the boxes of the carpets the robot found (carpet_polygon,
                                         # else carpet_info: mapdata's carpets.detected); "carpets" are those added
    With "map" false only "device_name", "reason", "destructive_enabled", "maps" and "version" are filled.
    ?map=<id>: the same for any other saved map (another floor); "robot" is then null, as the robot is not on it.
    ?track=<start>: the same for the map a past clean was made on, as it was then, with "track": <start>.
    "outline" is there when floor_plan has no rooms or lacks floor the robot found during that clean: what to draw in
    its place, the same shape, traced from the cells (outline.py). Its room 0 is floor that is in no room.
GET /api/map/image (peer "ha"): the PNG of the same mapimg.build, so the numbers above match its pixels.
GET /api/map/path (peer "ha"): the robot's path and obstacles of the current or last clean (forward.path_view), or
    of a past clean from its history map (gallery.Gallery.history, forward.history_track); shape in ENTITIES §6.7.
    Query: `since` (int) and `id` (the path id the caller holds) for the new points only; `track` (the record's
    start time, epoch s) for a past clean, 404 with the reason when its map is encrypted, not stored or has no path.
    It answers from what the add-on holds (memory, map_path.txt, the stored uploads) and never calls the robot.

Wiring (slice W, __main__.py), one line in the provider list (edit = the mapedit.MapEdit instance):
    providers = [..., ui.map.MapPage(forward.saved_map_file, lambda: forward.live, lambda: edit.destructive_enabled,
                                    forward, gallery)]
"""
import asyncio
import logging
import math
import re
import urllib.parse
from pathlib import Path

from .. import cleanlog, entities, gallery, mapdata, mapimg, outline
from ..forward import history_track

log = logging.getLogger(__name__)

_DIR = Path(__file__).parent
_CSP = "default-src 'self'; object-src 'none'; base-uri 'none'"  # the page has no inline script or style
_TYPES = {"html": "text/html", "css": "text/css", "js": "text/javascript"}
ROOM_TYPES = {str(k): v for k, v in mapimg.ROOM_TYPE_NAMES.items() if k}


def _file(name):
    body = (_DIR / name).read_bytes()
    headers = {"Content-Type": f"{_TYPES[name.rsplit('.', 1)[1]]}; charset=utf-8", "Cache-Control": "no-store",
               "X-Content-Type-Options": "nosniff", "Content-Security-Policy": _CSP}

    async def handler(ctx, req, body_):
        return 200, body, headers
    return handler


def _boxes(items):
    return [[i["x0"], i["y0"], i["x1"], i["y1"]] for i in items or ()]


def _box(item, sort):
    """The first four values as a box (sorted corners for an area), or the bounding box of an 8-value quad."""
    if not (isinstance(item, list) and len(item) >= 4 and all(type(v) in (int, float) for v in item[:4])):
        return None
    if len(item) == 8 and all(type(v) in (int, float) for v in item):
        xs, ys = item[0::2], item[1::2]
        return [min(xs), min(ys), max(xs), max(ys)]
    x0, y0, x1, y1 = item[:4]
    return [min(x0, x1), min(y0, y1), max(x0, x1), max(y0, y1)] if sort else [x0, y0, x1, y1]


def _list(raw, sort):
    return None if raw is None else [{"box": _box(i, sort), "raw": i} for i in raw]


def lists(model):
    """{kind: [{"box", "raw"}] | None} of every full-list kind the page edits, from mapdata.inverse (verbatim)."""
    inv = {k: mapdata.inverse(model, k) for k in ("vw", "vws", "curtain", "asa")}
    vw, vws = (inv[k][k] if inv[k] else {} for k in ("vw", "vws"))
    out = {name: _list(vw.get(key) if inv["vw"] else None, sort)
           for name, key, sort in (("walls", "line", False), ("no_go", "rect", True), ("no_mop", "mop", True))}
    out.update({name: _list(vws.get(key) if inv["vws"] else None, sort)
                for name, key, sort in (("passable", "vwsl", False), ("impassable", "npthrsd", False),
                                        ("ramps", "ramp", True))})
    out["curtains"] = _list(inv["curtain"]["curtain"]["line"] if inv["curtain"] else None, False)
    out["low_lying"] = _list(inv["asa"]["asa"] if inv["asa"] else None, True)
    return out


def blocked(built, plan):
    """The floor the plan draws but the robot does not reach (cabinets, furniture, pillars), which the vendor app greys
    out [inferred], as cell runs (cell_runs): every cell whose centre lies inside a room polygon of the floor plan
    (`plan`, the walls the card draws the rooms from) and that is no room or floor cell of the saved map (outside or
    wall). None without a floor plan."""
    if not plan or not plan.get("rooms"):
        return None
    w, h, g, left, top = built.width, built.height, built.grid, built.left, built.top
    mask = bytearray(w * h)
    for room in plan["rooms"]:
        walls = [s for s in room["walls"] if (s["x0"], s["y0"]) != (s["x1"], s["y1"])]
        for y in range(h):  # even-odd scanline through the cell centres
            py = top + y * g + g / 2
            cut = sorted(s["x0"] + (py - s["y0"]) * (s["x1"] - s["x0"]) / (s["y1"] - s["y0"]) for s in walls
                         if (s["y0"] > py) != (s["y1"] > py))
            for a, b in zip(cut[0::2], cut[1::2]):
                for x in range(max(0, math.ceil((a - left) / g - .5)), min(w, math.ceil((b - left) / g - .5))):
                    mask[y * w + x] = built.room[y * w + x] in (0, 255)
    return cell_runs(built, bytes(mask))


def cell_runs(built, mask):
    """{"grid", "left", "top", "runs": [[row, x0, x1], ...]}: the cells where mask (a byte per cell) is 1, as runs of
    cell columns x0 to x1 - 1 per row."""
    w, run = built.width, re.compile(b"\x01+")
    runs = [[y, m.start(), m.end()] for y in range(built.height) for m in run.finditer(mask[y * w:(y + 1) * w])]
    return {"grid": built.grid, "left": built.left, "top": built.top, "runs": runs}


def _carpets(model):
    added = model["carpets"]["added"]
    return None if added is None else [{"id": c["id"], "shape": c["shape"], "type": c["carpet_type"],
                                        "box": [c["x0"], c["y0"], c["x1"], c["y1"]], "raw": c["raw"]} for c in added]


class MapPage:
    name = "map_page"
    poll = ()
    commands = {}
    send_commands = {}

    def __init__(self, saved_file, live_frame, destructive_enabled=lambda: False, forward=None, gallery=None,
                 robot=None):
        """saved_file(): path of upload /9 or None. live_frame(): newest live frames.Frame or None. forward: the
        forward.Forward whose path GET /api/map/path serves; gallery: the gallery.Gallery whose history maps it reads.
        robot: the device name, so the page knows which robot it edits (#55)."""
        self._saved_file, self._live_frame, self._destructive = saved_file, live_frame, destructive_enabled
        self._forward, self._gallery, self._robot = forward, gallery, robot
        self._error = None  # why the newest /9 cannot be read, or None
        self._cache = None  # (/9 stat key, (saved list, selected entry, SavedMap or None, model or None))
        self.routes = {("GET", "/map"): (_file("map.html"), "ingress"),
                       ("GET", "/map.css"): (_file("map.css"), "ingress"),
                       ("GET", "/map.js"): (_file("map.js"), "ingress"),
                       ("GET", "/api/map"): (self._map, "ha"),
                       ("GET", "/api/map/image"): (self._image, "ha"),
                       ("GET", "/api/map/path"): (self._path, "ha"),
                       ("GET", "/api/map/clean"): (self._clean, "ha"),
                       ("GET", "/api/map/clean/photo"): (self._clean_photo, "ha")}

    def configs(self, ctx):
        return ()

    def states(self, ctx):
        return {}

    def _selected(self):
        """(saved list or None, selected entry or None, SavedMap or None, model or None), cached by the /9 stat.
        A /9 that cannot be read is logged once per upload; the reason is in self._error."""
        path = self._saved_file()
        try:
            st = path.stat()
            key = (st.st_mtime_ns, st.st_size)
            if self._cache is not None and self._cache[0] == key:
                return self._cache[1]
            data = path.read_bytes()
        except (AttributeError, OSError):
            self._cache = self._error = None
            return None, None, None, None
        self._error, out = None, (None, None, None, None)
        try:
            saved = mapdata.saved_maps(data)
            entry = next((m for m in saved["maps"] if m["selected"]), None)
            frame = entry["frame"] if entry else None
            built = mapimg.build(frame) if frame is not None else None
            out = saved, entry, built, mapdata.from_frame(frame) if built else None
        except Exception as e:  # robot data: say what failed instead of "no map yet" (#49)
            log.exception("the saved map list (upload /9) cannot be read")
            self._error = f"the saved map list cannot be read ({type(e).__name__}): see the add-on log"
        self._cache = key, out
        return out

    def _by_id(self, map_id):
        """_selected()'s tuple for the saved map with this id, whether or not it is the selected one."""
        saved, entry, built, model = self._selected()
        if saved is None or (entry is not None and entry["map_id"] == map_id):
            return saved, entry, built, model
        entry = next((m for m in saved["maps"] if m["map_id"] == map_id), None)
        frame = entry["frame"] if entry else None
        try:
            built = mapimg.build(frame) if frame is not None else None
            return saved, entry, built, mapdata.from_frame(frame) if built else None
        except Exception as e:  # robot data, as in _selected
            log.warning("saved map %s cannot be read: %s", map_id, type(e).__name__)
            return saved, entry, None, None

    @staticmethod
    def _new_floor(frame):
        """outline.new_floor of a history frame; None too when its cells cannot be read, the rest of it still can."""
        try:
            built = mapimg.build(frame)
            return outline.new_floor(built) if built else None
        except Exception as e:  # robot data, as in _selected
            log.warning("the cells of a history map cannot be read: %s", type(e).__name__)
            return None

    def _of_clean(self, start):
        """(_selected()'s tuple with the map past clean `start` was made on, as it was then (mapdata.clean_map), the
        reason when there is none)."""
        saved = self._selected()[0]
        history = self._gallery.history() if self._gallery is not None else []
        item = next((item for s, item, _stored in history if s == start), None)
        frame, reason = self._gallery._history_frame(item) if item else (None, "no such clean")
        if frame is None:
            return (saved, None, None, None), reason
        try:
            own, layout = mapdata.clean_map(frame)
            built = mapimg.build(own, layout)
            entry = {"map_id": mapimg.curid(mapimg.tail_json(frame)) or (own.map_id if own is not frame else None),
                     "name": None, "rotation": 0, "selected": False, "frame": own,
                     "new_floor": self._new_floor(frame) if own is not frame else None}
            return (saved, entry, built, mapdata.from_frame(own, layout) if built else None), "no map in its history map"
        except Exception as e:  # robot data, as in _selected
            log.warning("the map of clean %s cannot be read: %s", start, type(e).__name__)
            return (saved, None, None, None), "its map cannot be read"

    async def _map(self, ctx, req, body):
        """The selected saved map, with ?map=<id> any other one the robot has (its other floors), or with
        ?track=<start> the map a past clean was made on."""
        q = {k: v[0] for k, v in urllib.parse.parse_qs(req.query or "").items()}
        want, track = q.get("map", ""), q.get("track", "")
        if want and not re.fullmatch(r"[0-9]{1,10}", want):
            return 400, {"ok": False, "error": "map must be a saved map's id"}, {}
        if track and not re.fullmatch(r"[0-9]{1,12}", track):
            return 400, {"ok": False, "error": "track must be the start of a past clean"}, {}
        why = None
        if track:
            (saved, entry, built, model), why = await asyncio.to_thread(self._of_clean, int(track))
        else:
            saved, entry, built, model = await asyncio.to_thread(self._by_id, int(want)) if want else self._selected()
        out = {"device_name": self._robot, "map": False, "reason": None, "destructive_enabled": bool(self._destructive()),
               "version": "-".join(map(str, self._cache[0])) if self._cache else None,
               "maps": [{"map_id": m["map_id"], "name": m["name"] or f"Map {m['map_id']}", "selected": m["selected"]}
                        for m in (saved or {}).get("maps", ()) if m["map_id"] is not None]}
        if built is None:
            out["reason"] = why or self._error or ("no saved map list yet (upload /9)" if saved is None else ("no saved map with that id" if want else
                             "no map is selected") if entry is None else "the map cannot be decoded" if want else
                             "the selected map cannot be decoded")
            return 200, out, {}
        if track:
            out["track"] = int(track)
        live = None if track else self._live_frame()
        boxes = built.rooms
        plan = model["floor_plan"]
        drawn = plan if plan and plan["rooms"] else await asyncio.to_thread(outline.outline, built)
        new = entry.get("new_floor")
        rooms = []
        for rid, r in model["rooms"].items():
            b = boxes.get(rid, {})
            rooms.append({"id": r["id"], "name": r["name"], "type": r["type"], "hidden": r["hidden"],
                          "material": r["material"], "direction": r["direction"],
                          **{k: b.get(k) for k in ("x0", "y0", "x1", "y1", "x", "y")}})
        out.update(map=True, map_id=entry["map_id"], name=entry["name"] or f"Map {entry['map_id']}",
                   rotation=entry["rotation"], left=built.left, top=built.top, grid=built.grid, width=built.width,
                   height=built.height, scale=built.scale, rooms=rooms, room_types=ROOM_TYPES,
                   walls=_boxes(model["walls"]), no_go=_boxes(model["no_go"]), no_mop=_boxes(model["no_mop"]),
                   charger=built.charger,
                   robot=mapimg.vacuum_position(built, live, entities.on_dock(ctx.cache)) if entry["selected"] else None,
                   live_frame_id=live.frame_id if live is not None else None, lists=lists(model),
                   carpets=_carpets(model), carpet_cleanset=self._cleanset(model, entry, live),
                   floor_plan=plan, blocked=blocked(built, drawn),
                   carpet=cell_runs(built, mapimg.carpet_cells(entry["frame"], built.layout)),
                   carpets_found=[[c["x0"], c["y0"], c["x1"], c["y1"]] for c in model["carpets"]["detected"] or ()])
        if new and drawn:
            drawn = {**drawn, "rooms": [new] + drawn["rooms"]}
        if drawn is not plan:
            out["outline"] = drawn
        if "furniture" in model:  # slice F's key (absent before F is merged); None or absent hides the section
            out["furniture"] = model["furniture"]
        return 200, out, {}

    @staticmethod
    def _cleanset(model, entry, live):
        """The saved map's carpetcleanset, else the live frame's of the same map (as mapedit's route reads it)."""
        cs = model["carpet_cleanset"]
        if cs is None and live is not None:
            cs = mapdata.live_carpet_cleanset(live, entry["map_id"])
        return cs if isinstance(cs, list) else None

    async def _image(self, ctx, req, body):
        built = self._selected()[2]
        if built is None:
            return 404, {"ok": False, "error": "no selected saved map"}, {}
        return 200, built.png, {"Content-Type": "image/png", "Cache-Control": "no-store"}

    async def _path(self, ctx, req, body):
        q = {k: v[0] for k, v in urllib.parse.parse_qs(req.query or "").items()}
        f = self._forward
        if f is None:
            return 404, {"ok": False, "error": "no path"}, {}
        history = self._gallery.history() if self._gallery is not None else []
        track = q.get("track", "")
        if track:
            return await self._track(int(track) if re.fullmatch(r"[0-9]{1,12}", track) else None, history)
        since = q.get("since", "")
        view = f.path_view(int(since) if re.fullmatch(r"[0-9]{1,9}", since) else 0, q.get("id"))
        tracks = [(start, item) for start, item, stored in history if stored]
        maps = await asyncio.to_thread(lambda: [self._gallery.history_map_id(item) for _start, item in tracks])
        return 200, {**view, "tracks": [start for start, _item in tracks], "track_maps": maps, "saved_maps": self._ids()}, {}

    def _ids(self):
        """The ids of the saved maps the robot has now."""
        return [m["map_id"] for m in (self._selected()[0] or {}).get("maps", ()) if m["map_id"] is not None]

    async def _clean_data(self, ctx, req):
        """(detail, obstacles, track or None), else (None, reason, track): ?track=<start> a past clean, none the
        live map (the clean under way or the last one)."""
        q = {k: v[0] for k, v in urllib.parse.parse_qs(req.query or "").items()}
        track, g = q.get("track", ""), self._gallery
        if g is None:
            return None, "no history", None
        has = g.stored_photo
        if not track:
            obs = (ctx.map.get("obstacles") if isinstance(ctx.map, dict) else None) or []
            detail = await asyncio.to_thread(cleanlog.found, obs, has)
            return {"found": detail, "missed": [], "dirt": None, "rooms": [], "map_id": None}, obs, None
        start = int(track) if re.fullmatch(r"[0-9]{1,12}", track) else None
        item = next((item for s, item, _stored in g.history() if s == start), None)
        frame, reason = g._history_frame(item) if item else (None, "no such clean")
        if frame is None:
            return None, reason, start
        detail, obs = await asyncio.to_thread(cleanlog.of_frame, frame, has)
        return {**detail, "map_id": mapdata.saved_map_id(frame)}, obs, start

    async def _clean(self, ctx, req, body):
        detail, obs, start = await self._clean_data(ctx, req)
        if detail is None:
            return 404, {"available": False, "reason": obs}, {}
        suction = self._forward.past_suction(start) if start is not None and self._forward is not None else None
        maps = (self._selected()[0] or {}).get("maps", ())
        return 200, {"start": start, **detail, "suction": suction,
                     "saved_maps": [m["map_id"] for m in maps if m["map_id"] is not None]}, {}

    async def _clean_photo(self, ctx, req, body):
        """?id=<found id>: the photo, 202 while the robot uploads it (call again), else 404 with the reason."""
        want = urllib.parse.parse_qs(req.query or "").get("id", [""])[0]
        detail, obs, _start = await self._clean_data(ctx, req)
        if detail is None:
            return 404, {"available": False, "reason": obs}, {}
        o = next((o for o in obs if want and gallery.photo_id(o) == want), None)
        data, reason = await self._gallery.ask_photo(ctx, o) if o is not None else (None, "no photo")
        if data is None:
            return 202 if reason == "asked" else 404, {"available": False, "reason": reason}, {}
        return 200, cleanlog.jpeg_body(data), {}

    async def _track(self, start, history):
        """A past clean from its history map: the path_view shape plus the record's basics, else 404 with the reason.
        map_id: the saved map the robot was using when that clean ended, by the id it had then (mapdata.saved_map_id),
        None when the history map does not say or its two signs disagree; saved_maps: the ids of the saved maps now.
        Ids change when the robot updates a map, so one that is not in saved_maps says nothing (ENTITIES §6.7).
        new_floor: it found floor that was in no room of that map; /api/map?track= has it."""
        item = next((item for s, item, _stored in history if s == start), None)
        frame, reason = self._gallery._history_frame(item) if item else (None, "no such clean")
        found = await asyncio.to_thread(history_track, frame) if frame is not None else None  # seconds on a huge clean
        if found is None:
            return 404, {"available": False, "reason": reason or "no path in its history map"}, {}
        points, k, obstacles = found
        new = await asyncio.to_thread(self._new_floor, frame)
        args = item[3]
        area, minutes = (args.get(p) if type(args.get(p)) is int else None for p in (3, 2))
        return 200, {"id": f"t{start}", "from": 0, "n": len(points), "k": k, "points": points, "obstacles": obstacles,
                     "start": start, "map_id": mapdata.saved_map_id(frame),
                     "saved_maps": self._ids(), "new_floor": new is not None,
                     "area": area, "minutes": minutes,
                     "completed": args.get(13) == 1 or args.get(13) is True}, {}
