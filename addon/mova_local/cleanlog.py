"""What one clean found and did, for GET /api/map/clean (ENTITIES 6.8): the objects the robot recognised, the rooms'
settings, the spots it could not reach and why, and the dirt map. Read from a history map's tail (the frame a cleaning
record names, event 4.1 piid 9) or, for the clean under way, from the live map's obstacles.

Tail keys, as the vendor app's clean record screen reads them [app plugin 1758, CleanLogInfo; observed, r9419h fw 4.3.9]:
    ai_obstacle        mapdata's obstacles: type, confidence, position, photo name
    area_clean_detail  [[room id, reason, x, y, flag], ...]: rooms or parts it could not get to
    decmap             a frame of its own, 2 low bits per cell: 1 cleaned, 2 dirty; its tail's `origin` is its corner
    cleanset           per room: suction, water, passes (mapdata._settings)
"""
import base64

from . import frames, mapdata, mapimg
from .gallery import photo_id
from .photo_export import type_name

# area_clean_detail value 1 -> why (the app's cleanMissedData; the values it draws as missed)
MISSED = {2: "virtual_wall", 3: "door_or_threshold", 4: "door_or_threshold", 5: "obstacle", 6: "low_obstacle",
          7: "carpet", 8: "obstacle", 9: "obstacle", 10: "too_low", 27: "step_too_high", 33: "threshold_failed"}
MISSED_MAX, RUNS_MAX = 50, 6000


def _ints(v, n):
    return isinstance(v, list) and len(v) >= n and all(type(x) in (int, float) for x in v[:n])


def found(obstacles, has_photo):
    """The recognised objects without file names: id names a photo for the photo route, None when there is none."""
    return [{"n": o["n"], "id": photo_id(o), "x": o["x"], "y": o["y"], "type": o["type"], "name": type_name(o["type"]),
             "confidence": o["possibility"], "ignore": o["ignore"], "photo": bool(has_photo(o))}
            for o in obstacles or ()]


def missed(value):
    out = []
    for v in value if isinstance(value, list) else ():
        if _ints(v, 2) and int(v[1]) in MISSED:
            at = _ints(v, 4) and (v[2] or v[3])  # 0,0: the robot names the room only
            out.append({"room": int(v[0]), "reason": MISSED[int(v[1])], "code": int(v[1]),
                        "x": v[2] if at else None, "y": v[3] if at else None})
    return out[:MISSED_MAX]


def dirt(text):
    """The dirt map as runs [row, first, past last, 1 cleaned or 2 dirty] on a grid from (x, y) in mm, or None."""
    if not isinstance(text, str) or not text or "," in text:
        return None
    try:
        f = frames.decode(text)
    except ValueError:
        return None
    at = mapimg.tail_json(f).get("origin")
    x, y = at[:2] if _ints(at, 2) else (f.left, f.top)
    runs, w = [], f.width
    for row in range(f.height):
        cells, start = [p & 3 for p in f.pixels[row * w:(row + 1) * w]] + [0], 0
        for i in range(1, w + 1):
            if cells[i] != cells[start]:
                if cells[start] in (1, 2):
                    runs.append([row, start, i, cells[start]])
                start = i
    if not runs or len(runs) > RUNS_MAX:
        return None
    return {"x": x, "y": y, "grid": f.grid_size, "runs": runs}


def rooms(model):
    out = []
    for r in (model.get("rooms") or {}).values():
        s = r.get("cleanset")
        if s and not r.get("hidden"):
            out.append({"id": r["id"], "name": r["name"], "suction": s["suction"], "water": s["water"],
                        "times": s["times"], "order": s["order"]})
    return out


def of_frame(frame, has_photo):
    """(detail, obstacles) of a history map."""
    tail, model = mapimg.tail_json(frame), mapdata.from_frame(frame)
    obstacles = model.get("obstacles") or []
    return {"found": found(obstacles, has_photo), "missed": missed(tail.get("area_clean_detail")),
            "dirt": dirt(tail.get("decmap")), "rooms": rooms(model)}, obstacles


def jpeg_body(data):
    """A stored photo as JSON: Home Assistant's rest_command gives a card text, not bytes."""
    return {"jpg_b64": base64.b64encode(data).decode()}
