#!/usr/bin/env python3
"""Print the `plan` snapshot the mova-glass-card config takes, from the add-on's /api/map and /api/rooms.

    python3 card/export_plan.py api_map.json api_rooms.json > plan.json
    python3 card/export_plan.py api_map_4.json > upstairs.json    # another floor: saved from /api/map?map=4
    python3 card/export_plan.py --self-check

Output (JSON, one line): map_id, rooms [{id, name, type, material, direction, poly [[x, y, wall_type]...],
label [x, y]}], doors [[x0, y0, x1, y1]], furniture [{id, type, name, room, x, y, w, h, angle}], charger {x, y, a},
no_go and no_mop [[x0, y0, x1, y1]], virtual_walls [[x0, y0, x1, y1]], blocked {grid, left, top, runs [[row, x0,
x1]]} (the floor the plan draws but the robot does not reach; absent with an add-on that does not send it), carpet
(the same for the cells the saved map marks as carpet) and rugs [[x0, y0, x1, y1]] (carpets added in the app and the boxes of
those the robot found). The number
of blocked and carpet cells goes to stderr, so an export shows whether the robot marks any.
All coordinates are robot millimetres. wall_type is the type of the wall from that vertex to the next one
(1 = outer wall, 0 = inner wall), as the robot reports it in floor_plan.
"""
import json
import sys


def outline(walls):
    """floor_plan walls -> polygon [[x, y, type]]; zero-length walls (the robot's corner markers) are dropped. raw is an
    object with "type", or in the robot's compact form a list that starts with it."""
    def kind(raw):
        return (raw.get("type", 0) if isinstance(raw, dict) else raw[0] if raw else 0) or 0
    return [[w["x0"], w["y0"], kind(w.get("raw"))] for w in walls if (w["x0"], w["y0"]) != (w["x1"], w["y1"])]


def export(api_map, api_rooms):
    settings = {r["id"]: r for r in api_rooms.get("rooms", [])}
    plan = api_map.get("outline") or api_map.get("floor_plan")  # outline: traced by the add-on where the walls lack
    if not plan or not plan.get("rooms"):
        sys.exit("this map has neither walls nor an outline")
    walls = {r["id"]: r["walls"] for r in plan["rooms"]}
    rooms = []
    if 0 in walls:  # floor that is in no room yet
        poly = outline(walls[0])
        rooms.append({"id": 0, "name": "", "type": None, "material": None, "direction": None, "poly": poly,
                      "label": [sum(p[i] for p in poly) // len(poly) for i in (0, 1)]})
    for r in api_map["rooms"]:
        if r.get("hidden") or r["id"] not in walls:
            continue
        s = settings.get(r["id"], {})
        rooms.append({"id": r["id"], "name": r["name"], "type": r["type"], "material": s.get("material") if s else r.get("material"),
                      "direction": s.get("direction") if s else r.get("direction"), "poly": outline(walls[r["id"]]), "label": [r["x"], r["y"]]})
    doors = [[d["x0"], d["y0"], d["x1"], d["y1"]] for d in plan.get("doors", [])]
    furniture = [{k: f[k] for k in ("id", "type", "name", "room", "x", "y", "w", "h", "angle")}
                 for f in api_map.get("furniture") or [] if not f.get("hidden")]
    ch = api_map.get("charger") or {}
    return {"map_id": api_map["map_id"], "rooms": rooms, "doors": doors, "furniture": furniture,
            "charger": {k: ch.get(k) for k in ("x", "y", "a")} if ch else None,
            "no_go": api_map.get("no_go") or [], "no_mop": api_map.get("no_mop") or [],
            "virtual_walls": api_map.get("walls") or [],
            "rugs": [c["box"] for c in api_map.get("carpets") or [] if c.get("box")] + (api_map.get("carpets_found") or []),
            **{k: api_map[k] for k in ("blocked", "carpet") if k in api_map}}


def cells(part):
    return sum(r[2] - r[1] for r in (part or {}).get("runs", []))


def self_check():
    m = {"map_id": 3, "rooms": [{"id": 1, "name": "A", "type": 1, "x": 5, "y": 5}],
         "floor_plan": {"rooms": [{"id": 1, "walls": [
             {"x0": 0, "y0": 0, "x1": 10, "y1": 0, "raw": {"type": 1}}, {"x0": 10, "y0": 0, "x1": 10, "y1": 0},
             {"x0": 10, "y0": 0, "x1": 10, "y1": 10, "raw": {"type": 0}},
             {"x0": 10, "y0": 10, "x1": 0, "y1": 0, "raw": {"type": 0}}]}], "doors": []},
         "furniture": [{"id": 4, "type": 2, "name": "Bed", "room": 1, "x": 1, "y": 2, "w": 3, "h": 4, "angle": 90,
                        "hidden": False}], "charger": {"x": 1, "y": 2, "a": 3},
         "no_go": [[1, 2, 3, 4]], "walls": [[0, 0, 5, 0]],
         "blocked": {"grid": 50, "left": -100, "top": 0, "runs": [[0, 1, 2]]},
         "carpet": {"grid": 50, "left": -100, "top": 0, "runs": [[3, 1, 4]]},
         "carpets": [{"id": 1, "box": [0, 0, 5, 5]}, {"id": 2, "box": None}], "carpets_found": [[1, 1, 2, 2]]}
    p = export(m, {"rooms": [{"id": 1, "material": 2, "direction": 0}]})
    assert p["rooms"][0]["poly"] == [[0, 0, 1], [10, 0, 0], [10, 10, 0]], p
    assert p["rooms"][0]["material"] == 2 and p["rooms"][0]["label"] == [5, 5]
    assert p["furniture"][0]["id"] == 4 and p["charger"] == {"x": 1, "y": 2, "a": 3}
    assert p["no_go"] == [[1, 2, 3, 4]] and p["no_mop"] == [] and p["virtual_walls"] == [[0, 0, 5, 0]]
    assert cells(p["blocked"]) == 1 and cells(p["carpet"]) == 3 and p["rugs"] == [[0, 0, 5, 5], [1, 1, 2, 2]]
    m["rooms"][0].update(material=4, direction=90)  # without /api/rooms: the floor /api/map itself gives
    assert export(m, {})["rooms"][0]["material"] == 4 and export(m, {})["rooms"][0]["direction"] == 90
    m["floor_plan"]["rooms"][0]["walls"][0]["raw"] = [1, 0, 0, 10, 0, 0, 1]  # the compact form
    assert export(m, {})["rooms"][0]["poly"][0] == [0, 0, 1]
    o = {**m, "floor_plan": None, "outline": m["floor_plan"]}
    assert export(o, {})["rooms"] == export(m, {})["rooms"]
    o = {**o, "rooms": [], "outline": {"rooms": [{**m["floor_plan"]["rooms"][0], "id": 0}], "doors": []}}
    assert [(r["id"], r["name"], len(r["poly"])) for r in export(o, {})["rooms"]] == [(0, "", 3)]
    assert export({**m, "furniture": None}, {})["furniture"] == []  # a map from before furniture, or one just begun
    del m["no_go"], m["walls"], m["blocked"], m["carpet"], m["carpets"], m["carpets_found"]  # an older add-on
    p = export(m, {"rooms": []})
    assert p["no_go"] == [] and p["virtual_walls"] == [] and "blocked" not in p and "carpet" not in p and p["rugs"] == []
    print("self-check ok")


if __name__ == "__main__":
    if sys.argv[1:] == ["--self-check"]:
        self_check()
    elif len(sys.argv) in (2, 3):  # /api/rooms describes the selected map only, so another floor comes without it
        with open(sys.argv[1]) as a:
            api_map = json.load(a)
        if not api_map.get("map", True):
            sys.exit(f"the add-on has no such map: {api_map.get('reason')}")
        api_rooms = {}
        if len(sys.argv) == 3:
            with open(sys.argv[2]) as b:
                api_rooms = json.load(b)
        plan = export(api_map, api_rooms)
        print(json.dumps(plan, separators=(",", ":")))
        print(f"blocked cells: {cells(plan.get('blocked'))}, carpet cells: {cells(plan.get('carpet'))}, "
              f"rugs: {len(plan['rugs'])}", file=sys.stderr)
    else:
        sys.exit(__doc__)
