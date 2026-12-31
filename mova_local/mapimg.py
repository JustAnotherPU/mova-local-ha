"""Saved map -> rooms, calibration and an indexed PNG; live frame header/tail -> pose and segments (ENTITIES §6).

Pure: no I/O, no logging of map values. Layout tables follow Tasshack dreame-vacuum v2.0.3 dreame/map.py
(`decode_map_data_from_partial`, `get_segments`); room type names from dreame/types.py (MIT).
"""
import base64
import binascii
import json
import struct
import zlib
from dataclasses import dataclass, replace

LAYOUTS = ("A", "B", "C")
NEW = "N"  # layout A before the robot has divided its map into rooms (tail `ris` 0 or 1): 1 and 3 floor, 2 wall [Tasshack:
# map.py `_get_pixel_type`; observed, r9419h fw 4.3.9: a history map with `ris` 1]
OUTSIDE, FLOOR, WALL = 0, 254, 255
NO_POSE = 32767
SCALE_MAX_PIXELS = 4_000_000

ROOM_TYPE_NAMES = {
    0: "Room", 1: "Living Room", 2: "Primary Bedroom", 3: "Study", 4: "Kitchen", 5: "Dining Hall",
    6: "Bathroom", 7: "Balcony", 8: "Corridor", 9: "Utility Room", 10: "Closet", 11: "Meeting Room",
    12: "Office", 13: "Fitness Area", 14: "Recreation Area", 15: "Secondary Bedroom",
}

# Palette (§6.6): 0 outside (alpha 0), 1 wall, 2 floor without a room, 3..6 room colours for color_index 0..3.
PALETTE = [(0, 0, 0), (128, 128, 128), (212, 212, 212),
           (110, 165, 235), (240, 165, 100), (115, 200, 130), (200, 130, 215)]


def _cell(p, layout):
    """One pixel byte -> (room grid value with borders as their room, image value with borders as wall)."""
    if layout == NEW:
        v = 0 if p & 0x80 else {1: FLOOR, 2: WALL, 3: FLOOR}.get(p & 0x3F, OUTSIDE)
        return (WALL, WALL) if p & 0x80 else (v, v)
    if layout == "A":
        rid = p & 0x3F
        if p & 0x80:
            return (rid, WALL) if rid else (WALL, WALL)
        return (rid, rid)  # bit 6 = carpet, ignored
    if layout == "B":
        rid = p >> 2
        if rid == 63:
            return WALL, WALL
        if rid == 62:
            return FLOOR, FLOOR
        if rid == 61:
            return OUTSIDE, OUTSIDE  # unknown: not drawn (the spec gives it no grid value)
        if rid:
            return rid, rid
        return ((WALL, WALL) if p == 2 else (FLOOR, FLOOR)) if p else (OUTSIDE, OUTSIDE)
    rid, wall = p & 0x1F, (p >> 5) & 3  # C; bit 7 = carpet
    if rid == 0:
        return OUTSIDE, OUTSIDE
    if wall == 3:
        return WALL, WALL  # hidden: excluded from rooms, as get_segments does
    if rid == 31:
        return (WALL, WALL) if wall else (FLOOR, FLOOR)
    return (rid, WALL) if wall else (rid, rid)


_TABLES = {lay: tuple(bytes(_cell(p, lay)[i] for p in range(256)) for i in (0, 1)) for lay in LAYOUTS + (NEW,)}


def _carpet(p, layout):
    """1 when pixel byte p is a floor cell with the carpet bit (§6.3: A bit 6, B `p & 3` = 3, C bit 7)."""
    if layout in ("A", NEW):
        return int(bool(p & 0x40) and not p & 0x80 and p & 0x3F != 0)
    if layout == "B":
        return int(p & 3 == 3 and 1 <= p >> 2 <= 62 and p >> 2 != 61)
    rid, wall = p & 0x1F, (p >> 5) & 3
    return int(bool(p & 0x80) and rid != 0 and wall == 0)


_CARPET = {lay: bytes(_carpet(p, lay) for p in range(256)) for lay in LAYOUTS + (NEW,)}


def carpet_cells(frame, layout):
    """Bytes per cell (index width*y+x): 1 where the saved map marks carpet (the robot's own detection), else 0."""
    return frame.pixels[:frame.width * frame.height].translate(_CARPET[layout])


def decode_cells(pixels, layout):
    """(room, image): bytes per cell, index width*y+x. room: 0 outside, 1..63 room (border included), 254 floor,
    255 wall. image: the same with a room's border as wall."""
    room_t, image_t = _TABLES[layout]
    return pixels.translate(room_t), pixels.translate(image_t)


def tail_json(frame):
    try:
        tail = json.loads(frame.tail.decode("utf-8").strip(" \t\r\n\x00"))
    except (ValueError, UnicodeDecodeError):
        return {}
    return tail if isinstance(tail, dict) else {}


def curid(tail):
    """Tail `curid`, the id of the saved map a live or history frame belongs to: an int in task frames, a digit string
    in docked ones and in history maps [observed]. None when absent or not an id (0 and below: no saved map)."""
    try:
        n = int(str(tail.get("curid")))
    except ValueError:
        return None
    return n if n > 0 else None


def layout_for(tail, frame=None):
    """The layout the integration would pick for an I frame (§6.3); with the frame, a C map whose bits read as A is A."""
    if tail.get("fsm") == 1:
        return "B"
    if any(k in tail for k in ("saveMapId", "cover", "diff", "curtain")):
        return "A" if frame is not None and _borders_in_bit7(frame) else "C"
    return "A"


def _borders_in_bit7(frame):
    """True when the cells with bit 7 border the outside more than the cells with bits 5-6 (C's border bits) do.
    Room borders run along the outside and carpet lies inside rooms, so this tells which of the two bits marks the
    borders. observed (MOVA S70 Roller, fw 4.3.9, a tail with saveMapId): bit 7 traces the room outlines and bit 6
    marks two mats, as in layout A, not as Tasshack's version 3 reading (bit 7 = carpet)."""
    w, h, px = frame.width, frame.height, frame.pixels
    touch = [0, 0]  # [bit 7 cells, bits 5-6 cells] with an outside 4-neighbour
    for i in range(min(len(px), w * h)):
        p = px[i]
        if not p & 0x1F or not p & 0xE0:
            continue
        x = i % w
        if any(px[j] == 0 for j in (i - w, i + w) if 0 <= j < w * h) or (x and px[i - 1] == 0) \
                or (x < w - 1 and px[i + 1] == 0):
            touch[0 if p & 0x80 and not p & 0x60 else 1] += 1  # both: a C border under carpet
    return touch[0] > touch[1]


def _int(v):
    return type(v) is int


def origin(frame, tail):
    """(left, top): the tail's `origin` overrides the header (§6.2)."""
    o = tail.get("origin")
    if isinstance(o, list) and len(o) > 1 and _int(o[0]) and _int(o[1]):
        return o[0], o[1]
    return frame.left, frame.top


def bounds(room, width, height):
    """{id: [minx, miny, maxx, maxy]} for every room id 1..63 with at least one cell."""
    out = {}
    for y in range(height):
        row = room[y * width:(y + 1) * width]
        for rid in set(row):
            if not 1 <= rid <= 63:
                continue
            x0, x1 = row.find(rid), row.rfind(rid)
            b = out.get(rid)
            if b is None:
                out[rid] = [x0, y, x1, y]
            else:
                b[0], b[2], b[3] = min(b[0], x0), max(b[2], x1), y
    return out


def _label(room, width, rid, b):
    """Cell of the middle of the longest run of the room on the box's middle row (§6.5)."""
    y = (b[1] + b[3]) // 2
    row = room[y * width:(y + 1) * width]
    best, x, start = (0, (b[0] + b[2]) // 2), b[0], None
    while x <= b[2] + 1:
        inside = x <= b[2] and row[x] == rid
        if inside and start is None:
            start = x
        elif not inside and start is not None:
            if x - start > best[0]:
                best = (x - start, start + (x - start - 1) // 2)
            start = None
        x += 1
    return best[1], y


def _pixel_neighbours(room, width, height):
    """Room pairs touching directly or across one cell (a thin wall), along rows and columns."""
    pairs = set()
    rows = [room[y * width:(y + 1) * width] for y in range(height)]
    for y, row in enumerate(rows):
        others = [row[1:], row[2:]] + [rows[y + d] for d in (1, 2) if y + d < height]
        for other in others:
            pairs.update((a, b) for a, b in zip(row, other) if a != b and 1 <= a <= 63 and 1 <= b <= 63)
    out = {}
    for a, b in pairs:
        out.setdefault(a, set()).add(b)
        out.setdefault(b, set()).add(a)
    return out


def _colours(ids, seg_inf, room, width, height):
    """Ascending id, lowest index no already-coloured neighbour has (§6.5). Neighbours from nei_id when the tail
    has it for a room, else from pixels; made symmetric."""
    nei = {rid: set() for rid in ids}
    pix = None
    for rid in ids:
        listed = (seg_inf.get(str(rid)) or {}).get("nei_id") if isinstance(seg_inf.get(str(rid)), dict) else None
        if isinstance(listed, list):
            found = {n for n in listed if _int(n)}
        else:
            if pix is None:
                pix = _pixel_neighbours(room, width, height)
            found = pix.get(rid, set())
        for n in found:
            if n in nei and n != rid:
                nei[rid].add(n)
                nei[n].add(rid)
    colour = {}
    for rid in sorted(ids):
        used = {colour[n] for n in nei[rid] if n in colour}
        # shortcut: a fifth colour is needed when four coloured neighbours surround a room; reuse id % 4 then
        colour[rid] = next((i for i in range(4) if i not in used), rid % 4)
    return colour


def _name(info, rid):
    """(name, custom name or None, type, index) as Tasshack `Segment.set_name`."""
    rtype = info.get("type") if _int(info.get("type")) else 0
    index = info.get("index") if _int(info.get("index")) else 0
    custom = None
    raw = info.get("name")
    if isinstance(raw, str) and raw:
        try:
            custom = base64.b64decode(raw, validate=True).decode("utf-8") or None
        except (binascii.Error, ValueError):
            custom = None
    if custom:
        name = custom
    elif rtype != 0 and rtype in ROOM_TYPE_NAMES:
        name = ROOM_TYPE_NAMES[rtype] + (f" {index + 1}" if index > 0 else "")
    else:
        name = f"Room {rid}"
    return name, custom, rtype, index


def rooms(frame, layout):
    """(rooms attribute keyed by str id, room grid, (left, top)) for a saved map frame (§6.5)."""
    tail = tail_json(frame)
    left, top = origin(frame, tail)
    g, w, h = frame.grid_size, frame.width, frame.height
    room, _ = decode_cells(frame.pixels, layout)
    boxes = bounds(room, w, h)
    seg_inf = tail.get("seg_inf") if isinstance(tail.get("seg_inf"), dict) else {}
    colour = _colours(boxes, seg_inf, room, w, h)
    hidden = tail.get("delsr") if isinstance(tail.get("delsr"), list) else []
    out = {}
    for rid in sorted(boxes):
        b = boxes[rid]
        info = seg_inf.get(str(rid)) if isinstance(seg_inf.get(str(rid)), dict) else {}
        name, custom, rtype, index = _name(info, rid)
        lx, ly = _label(room, w, rid, b)
        r = {"room_id": rid, "name": name, "type": rtype, "index": index, "color_index": colour[rid],
             "x0": left + b[0] * g, "y0": top + b[1] * g, "x1": left + b[2] * g + g, "y1": top + b[3] * g + g,
             "x": left + lx * g + g // 2, "y": top + ly * g + g // 2}
        if custom:
            r["custom_name"] = custom
        if rid in hidden:  # only on a hidden room: the card's plan leaves these out (#69)
            r["hidden"] = True
        out[str(rid)] = r
    return out, room, (left, top)


def drop_hidden(room, image, width, height, hidden):
    """(room, image) without the hidden rooms, as the app shows a map: their cells become outside, and so do the walls
    left with no room or floor beside them (up to 3 cells thick). A wall that also borders a drawn cell stays."""
    room, image = bytearray(room), bytearray(image)
    edge = [i for i, rid in enumerate(room) if rid in hidden]
    for i in edge:
        room[i] = image[i] = OUTSIDE

    def around(i):
        x, y = i % width, i // width
        for ny in range(max(y - 1, 0), min(y + 2, height)):
            for nx in range(max(x - 1, 0), min(x + 2, width)):
                yield ny * width + nx
    for _ in range(3):
        edge = {n for i in edge for n in around(i)
                if image[n] == WALL and all(image[m] in (OUTSIDE, WALL) for m in around(n))}
        for n in edge:
            room[n] = image[n] = OUTSIDE
    return bytes(room), bytes(image)


def crop(room, image, width, height, margin=1):
    """(room, image, (x0, y0, width, height)) cut to the drawn cells of `image` plus `margin`; unchanged when nothing
    is drawn."""
    drawn = [i for i, v in enumerate(image) if v]
    if not drawn:
        return room, image, (0, 0, width, height)
    cols = {i % width for i in drawn}
    x0, x1 = max(min(cols) - margin, 0), min(max(cols) + margin + 1, width)
    y0, y1 = max(drawn[0] // width - margin, 0), min(drawn[-1] // width + margin + 1, height)

    def cut(grid):
        return b"".join(grid[y * width + x0:y * width + x1] for y in range(y0, y1))
    return cut(room), cut(image), (x0, y0, x1 - x0, y1 - y0)


# ---------- image ----------

def scale_for(width, height):
    s = 4
    while s > 1 and width * height * s * s > SCALE_MAX_PIXELS:
        s //= 2
    return s


def _chunk(kind, body):
    return struct.pack(">I", len(body)) + kind + body + struct.pack(">I", zlib.crc32(kind + body) & 0xFFFFFFFF)


def png(index_rows, width, palette, opaque_from=1):
    """Indexed 8-bit PNG; entries below `opaque_from` are fully transparent."""
    raw = b"".join(b"\x00" + bytes(r) for r in index_rows)
    height = len(raw) // (width + 1)
    return (b"\x89PNG\r\n\x1a\n"
            + _chunk(b"IHDR", struct.pack(">IIBBBBB", width, height, 8, 3, 0, 0, 0))
            + _chunk(b"PLTE", b"".join(bytes(c) for c in palette))
            + _chunk(b"tRNS", bytes(opaque_from))
            + _chunk(b"IDAT", zlib.compress(raw, 9))
            + _chunk(b"IEND", b""))


def render(image_cells, width, height, colour, scale):
    """PNG of the image grid: rows flipped (row 0 = highest y), each cell `scale` x `scale` pixels (§6.6)."""
    lut = bytearray(256)
    lut[WALL], lut[FLOOR] = 1, 2
    for rid, ci in colour.items():
        lut[rid] = 3 + ci
    idx = image_cells.translate(bytes(lut))
    rows = []
    for y in range(height - 1, -1, -1):
        row = idx[y * width:(y + 1) * width]
        wide = bytearray(width * scale)
        for i in range(scale):
            wide[i::scale] = row
        rows.extend([wide] * scale)
    return png(rows, width * scale, PALETTE)


def calibration(left, top, grid, height, scale):
    """Three robot points -> image pixels, as the page's affine() reads them (§6.6)."""
    return [{"vacuum": {"x": vx, "y": vy},
             "map": {"x": int((vx - left) / grid * scale), "y": int((top + height * grid - vy) / grid * scale)}}
            for vx, vy in ((0, 0), (1000, 0), (0, 1000))]


# ---------- model ----------

@dataclass(frozen=True)
class SavedMap:
    map_id: int
    layout: str
    left: int
    top: int
    grid: int
    width: int
    height: int
    room: bytes  # room grid, borders as their room
    rooms: dict  # the camera's `rooms` attribute
    charger: object  # {"x","y","a"} or None
    png: bytes
    scale: int
    calibration: list
    updated_at: object  # ISO text given by the caller; only an image change sets it
    image: bytes = b""  # the cells `png` shows, walls as WALL (build_clean's second layer)


def build(frame, layout=None, updated_at=None, hide=False):
    """SavedMap from a decoded saved-map frame, or None when it has no cells. `layout` defaults to `layout_for`.
    `hide`: leave the hidden rooms out of the grid and picture and crop both to what remains. They stay in `rooms`."""
    if frame.width * frame.height == 0 or frame.grid_size <= 0:
        return None
    tail = tail_json(frame)
    layout = layout or layout_for(tail, frame)
    attr, room, (left, top) = rooms(frame, layout)
    _, image = decode_cells(frame.pixels, layout)
    g, width, height = frame.grid_size, frame.width, frame.height
    hidden = {r["room_id"] for r in attr.values() if r.get("hidden")} if hide else set()
    if hidden:  # a map without hidden room cells keeps its size
        room, image = drop_hidden(room, image, width, height, hidden)
        room, image, (x0, y0, width, height) = crop(room, image, width, height)
        left, top = left + x0 * g, top + y0 * g
    s = scale_for(width, height)
    colour = {int(k): r["color_index"] for k, r in attr.items()}
    charger = _pose(frame.charger_x, frame.charger_y, frame.charger_angle, tail.get("nc"))
    return SavedMap(frame.map_id, layout, left, top, g, width, height, room, attr,
                    charger, render(image, width, height, colour, s), s,
                    calibration(left, top, g, height, s), updated_at, image)


def build_clean(saved, image, updated_at=None, stop=None):
    """A tidied copy of `saved`: reflection artefacts (mirror smears, window funnels) removed and the
    outline smoothed by mapclean, re-rendered to a PNG at the same scale/calibration, with each room's box recomputed
    from the tidied floor. `image` is the second decode_cells layer for the same frame (walls as 255), which
    mapclean needs. Returns (cleaned SavedMap, stats dict), or None if the cleanup leaves no floor. Takes seconds on a
    big map, so discovery runs it in a thread; `stop` as in mapclean.clean_cells."""
    from . import mapclean  # stdlib-only; imported lazily so a cleanup fault never blocks the raw camera
    cells, core, stats = mapclean.clean_cells(saved.room, image, saved.width, saved.height, saved.grid, stop)
    if not any(core):
        return None
    colour = {int(k): r["color_index"] for k, r in saved.rooms.items()}
    boxes = bounds(cells, saved.width, saved.height)
    left, top, g = saved.left, saved.top, saved.grid
    rooms_out = {}
    for sid, r in saved.rooms.items():
        nr = dict(r)
        b = boxes.get(int(sid))
        if b is not None:
            lx, ly = _label(cells, saved.width, int(sid), b)
            nr["x0"], nr["y0"] = left + b[0] * g, top + b[1] * g
            nr["x1"], nr["y1"] = left + b[2] * g + g, top + b[3] * g + g
            nr["x"], nr["y"] = left + lx * g + g // 2, top + ly * g + g // 2
        rooms_out[sid] = nr
    png_bytes = render(cells, saved.width, saved.height, colour, saved.scale)
    clean = replace(saved, png=png_bytes, room=cells, rooms=rooms_out,
                    updated_at=updated_at or saved.updated_at)
    return clean, stats


def _pose(x, y, a, off=None):
    if off or a == NO_POSE or (x == NO_POSE and y == NO_POSE):
        return None
    return {"x": x, "y": y, "a": a}


def _same_map(saved, live):
    """live, or None when its tail `curid` names another map than saved. A lost robot opens a temporary map with its
    own origin [observed, r9419h fw 4.3.9], so its poses and room ids mean nothing on the saved map. A frame without a
    curid counts as the saved map's."""
    if live is None or curid(tail_json(live)) in (None, saved.map_id):
        return live
    return None


def vacuum_position(saved, live, on_dock):
    """Charger position while on the dock, else the newest live frame's robot pose; None when unknown or when the frame
    belongs to another map."""
    if on_dock:
        return saved.charger
    live = _same_map(saved, live)
    if live is None:
        return None
    return _pose(live.robot_x, live.robot_y, live.robot_angle, tail_json(live).get("nr"))


def segments(live, task_open):
    """(completed, pending) room ids from the newest live frame's tail; None when no task is open or a key is
    missing."""
    if not task_open or live is None:
        return None, None
    tail = tail_json(live)

    def ids(key):
        v = tail.get(key)
        if not isinstance(v, list):
            return None
        return [i[0] for i in v if isinstance(i, list) and len(i) == 1 and _int(i[0])]

    return ids("combinecleanedarea"), ids("combinenotcleanedarea")


def current_room(saved, pos):
    """Room id under the pose; else the smallest room box containing it; else None (§6.5), also for a hidden room."""
    if not pos:
        return None
    x, y = pos["x"], pos["y"]
    cx, cy = (x - saved.left) // saved.grid, (y - saved.top) // saved.grid
    if 0 <= cx < saved.width and 0 <= cy < saved.height:
        rid = saved.room[cy * saved.width + cx]
        if 1 <= rid <= 63:
            return rid
    inside = [((r["x1"] - r["x0"]) * (r["y1"] - r["y0"]), r["room_id"]) for r in saved.rooms.values()
              if r["x0"] <= x < r["x1"] and r["y0"] <= y < r["y1"]]
    rid = min(inside)[1] if inside else None
    return None if rid is None or saved.rooms[str(rid)].get("hidden") else rid


def camera_attributes(saved, live, on_dock, task_open):
    completed, pending = segments(_same_map(saved, live), task_open)
    return {"rooms": saved.rooms, "calibration_points": saved.calibration,
            "vacuum_position": vacuum_position(saved, live, on_dock), "charger_position": saved.charger,
            "completed_segments": completed, "pending_segments": pending,
            "updated_at": saved.updated_at, "map_id": saved.map_id}


def vacuum_attributes(saved, live, on_dock, task_open):
    return {"completed_segments": segments(_same_map(saved, live), task_open)[0],
            "current_segment": current_room(saved, vacuum_position(saved, live, on_dock))}


def ha_segments(saved):
    """§2.3 HA segments: {"<map id>_<room id>": room}. The map id keeps a room mapped on one saved map from standing
    in for the same room id on another. The integration uses "<map index>_<segment id>" instead
    [Tasshack: vacuum.py `_get_segments`]: its index is the map's place in the sorted map list, so deleting an
    earlier map shifts it [Tasshack: dreame/map.py `_refresh_map_list`]. Hidden rooms are left out."""
    return {f"{saved.map_id}_{r['room_id']}": r for r in saved.rooms.values() if not r.get("hidden")}


def current_room_sensor(saved, live, on_dock):
    """(state, attributes) of sensor.<P>_current_room, or (None, None) when no room is known."""
    rid = current_room(saved, vacuum_position(saved, live, on_dock))
    if rid is None:
        return None, None
    name = saved.rooms[str(rid)]["name"]
    return name, {"room_id": rid, "room_name": name, "room_icon": "mdi:home-outline"}
