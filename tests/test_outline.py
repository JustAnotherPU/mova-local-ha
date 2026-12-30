"""Room outlines traced from cells (mova_local/outline.py), and the map of a past clean (mapdata.clean_map, /api/map?track=)."""
import asyncio
import json
from types import SimpleNamespace

import pytest
from test_mapimg import make_frame

from mova_local import frames, gallery, mapdata, mapimg, outline
from mova_local.store import Store
from mova_local.ui import map as page


def cells(rows, layout, tail=None, **kw):
    """rows top down as drawn, y up as the robot counts: '.' outside, 'f' floor, '#' wall, a digit a room."""
    code = {"B": {".": 0, "f": 62 << 2, "#": 63 << 2}, "N": {".": 0, "f": 1, "#": 2}}[layout]
    px = bytes(code[c] if c in code else int(c) << 2 for row in reversed(rows) for c in row)
    tail = {"fsm": 1, "ris": 2} if tail is None else tail
    return make_frame(tail=tail, px=px, width=len(rows[0]), height=len(rows), left=0, top=0, **kw)


def corners(room):
    return [(w["x0"], w["y0"]) for w in room["walls"]]


def area(pts):
    return sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(pts, pts[1:] + pts[:1])) / 2


TWO = ["." * 24] + ["." + "1" * 10 + "#" + "2" * 11 + "."] * 10 + ["." * 24]


def test_rooms_become_closed_outlines_with_inner_and_outer_walls():
    out = outline.outline(mapimg.build(cells(TWO, "B")))
    one, two = out["rooms"]
    g = 50
    assert (one["id"], two["id"], out["doors"]) == (1, 2, [])
    assert sorted(corners(one)) == sorted([(g, g), (11 * g, g), (11 * g, 11 * g), (g, 11 * g)])
    assert area(corners(two)) == 11 * 10 * g * g
    assert all((a["x1"], a["y1"]) == (b["x0"], b["y0"]) for a, b in zip(one["walls"], one["walls"][1:] + one["walls"][:1]))
    kinds = {(w["x0"], w["x1"]): w["raw"]["type"] for w in one["walls"]}
    assert kinds[(11 * g, 11 * g)] == 0 and sorted(kinds.values()) == [0, 1, 1, 1]  # the other room is behind the wall cells


def test_steps_of_one_cell_are_straightened_and_holes_and_crumbs_left_out():
    rows = [list("." + "1" * 20 + ".") for _ in range(12)]
    rows[0][5] = rows[0][6] = rows[0][7] = "."  # a dent of one cell
    rows[5][10] = rows[6][10] = "."  # a pillar
    rows = ["".join(r) for r in rows] + ["." * 22, "." + "1" * 3 + "." * 18]  # and a loose piece
    (room,) = outline.outline(mapimg.build(cells(rows, "B")))["rooms"]
    assert len(room["walls"]) == 4 and area(corners(room)) == 20 * 12 * 2500


def test_cells_that_touch_at_a_corner_only():
    n = 8
    rows = ["1" * n + "." * n] * n + ["." * n + "1" * n] * n
    (room,) = outline.outline(mapimg.build(cells(rows, "B")))["rooms"]
    assert area(corners(room)) == n * n * 2500 and len(room["walls"]) == 4


@pytest.mark.parametrize("rows", [["." * 9] * 9, ["." * 9] * 4 + ["....1...."] + ["." * 9] * 4])
def test_nothing_or_less_than_a_robot_has_no_outline(rows):
    assert outline.outline(mapimg.build(cells(rows, "B"))) is None


NEW = ["." * 12] + [".##########."] + [".#ffffffff#."] * 8 + [".##########."] + ["." * 12]


def test_a_map_without_rooms_is_one_area():
    f = cells(NEW, "N", {"ris": 1})
    out = outline.outline(mapimg.build(f, mapimg.NEW))
    assert [r["id"] for r in out["rooms"]] == [0] and area(corners(out["rooms"][0])) == 10 * 10 * 2500
    assert outline.new_floor(mapimg.build(f, mapimg.NEW)) is None


def test_new_floor_is_floor_outside_the_rooms():
    rows = ["1" * 10 + "f" * 9] * 9
    r = outline.new_floor(mapimg.build(cells(rows, "B")))
    assert r["id"] == 0 and area(corners(r)) == 81 * 2500
    assert outline.new_floor(mapimg.build(cells(["1" * 10 + "f"] * 9, "B"))) is None  # smaller than the robot
    assert outline.new_floor(mapimg.build(cells(TWO, "B"))) is None


def test_clean_map_takes_the_copy_of_the_clean_s_own_map_only():
    saved = cells(TWO, "B", {"ris": 2, "fsm": 1}, map_id=4)
    own = {"ris": 1, "rism": frames.encode(saved)}
    f, layout = mapdata.clean_map(cells(NEW, "N", {**own, "ris": 2, "curid": 4}))
    assert (f.map_id, f.width, layout) == (4, 24, None)
    assert mapdata.clean_map(cells(NEW, "N", own))[0].map_id == 4  # curid absent
    for tail in ({**own, "curid": 6}, {"ris": 0}, {"ris": 1, "rism": "no frame"}, {"ris": 1, "rism": 7}):
        f = cells(NEW, "N", tail)
        assert mapdata.clean_map(f) == (f, mapimg.NEW)
    f = cells(TWO, "B", {"fsm": 1, "ris": 1})  # layout B says itself what a cell is
    assert mapdata.clean_map(f) == (f, None)
    f = cells(NEW, "N", {})  # ris absent: unknown, read as before
    assert mapdata.clean_map(f) == (f, None)


def test_api_map_of_a_past_clean(tmp_path):
    store = Store(tmp_path)
    p = page.MapPage(lambda: None, lambda: None, gallery=gallery.Gallery(store, lambda: None, False))

    def add(t, name, f):
        store.append_event(4, 1, [{"piid": 8, "value": t}, {"piid": 9, "value": name}], t=t + 60)
        path = tmp_path / "uploads" / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(frames.encode(f) if f else "junk")

    def of(query):
        status, body, _ = asyncio.run(p.routes[("GET", "/api/map")][0](SimpleNamespace(cache={}), SimpleNamespace(query=query), None))
        json.dumps(body)
        return status, body
    wall = [{"beg_pt_x": a[0], "beg_pt_y": a[1], "end_pt_x": b[0], "end_pt_y": b[1], "type": 1}
            for a, b in (((0, 0), (500, 0)), ((500, 0), (500, 500)), ((500, 500), (0, 0)))]
    walls = {"storeys": [{"rooms": [{"room_id": 1, "walls": wall}], "doors": []}]}
    saved = frames.encode(cells(TWO, "B", {"ris": 2, "fsm": 1, "walls_info": walls}, map_id=4))
    add(1700000000, "h/a", cells(TWO, "B", {"fsm": 1, "ris": 2, "curid": 4, "rism": saved, "tr": "S0,0L100,0"}))
    add(1700001000, "h/b", cells(NEW, "N", {"ris": 1, "curid": 6, "rism": saved}))
    add(1700002000, "h/c", cells(["1" * 10 + "f" * 9] * 9, "B", {"fsm": 1, "curid": 4, "rism": saved, "tr": "S0,0L100,0"}))
    add(1700003000, "h/d", None)
    status, b = of("track=1700000000")
    assert status == 200 and b["map"] is True and (b["track"], b["map_id"], b["robot"]) == (1700000000, 4, None)
    assert [r["id"] for r in b["floor_plan"]["rooms"]] == [1] and "outline" not in b and [r["id"] for r in b["rooms"]] == [1, 2]
    b = of("track=1700001000")[1]  # a map it had just begun: the old map's copy is not taken
    assert b["map_id"] == 6 and b["rooms"] == [] and b["floor_plan"] is None and [r["id"] for r in b["outline"]["rooms"]] == [0]
    b = of("track=1700002000")[1]  # floor it found during that clean comes first, the robot's walls stay
    assert [r["id"] for r in b["outline"]["rooms"]] == [0, 1] and b["outline"]["rooms"][1] == b["floor_plan"]["rooms"][0]
    path = p.routes[("GET", "/api/map/path")][0]
    p._forward = SimpleNamespace(path_view=lambda *a: {})
    seen = {t: asyncio.run(path(None, SimpleNamespace(query=f"track={t}"), None))[1].get("new_floor") for t in (1700000000, 1700002000)}
    assert seen == {1700000000: False, 1700002000: True}
    for q, why in (("track=1700003000", None), ("track=5", "no such clean")):
        b = of(q)[1]
        assert b["map"] is False and "track" not in b and b["reason"] and why in (None, b["reason"])
    assert of("track=x")[0] == 400
    assert page.MapPage._new_floor(make_frame(tail={}, px=b"", width=0, height=0)) is None
    assert page.MapPage._new_floor(SimpleNamespace()) is None
