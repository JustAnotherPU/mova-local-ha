"""Offline tests for mapclean (reflection artefact removal) and mapimg.build_clean.

Every map here is made up by code (a walled two-room house plus a made-up reflection), never a real home.
Layers follow mapimg.decode_cells: `room` folds wall cells into their room id (0 outside, 1..63 room,
254 floor), `image` marks those wall cells 255.
"""
import threading

import pytest

from mova_local import mapclean, mapimg

GRID = 50  # mm per cell
W, H = 140, 100
WALL = 255
A, B = 1, 2


def house():
    """Two walled rooms side by side: A is x 20..58, B is x 60..99, both y 20..59; wall ring one cell thick.
    Returns (room, image) as bytearrays of W*H."""
    room, image = bytearray(W * H), bytearray(W * H)
    for y in range(19, 61):
        for x in range(19, 101):
            i = y * W + x
            ring = x in (19, 100, 59) or y in (19, 60)
            rid = A if x < 60 else B
            room[i] = rid
            image[i] = WALL if ring else rid
    return room, image


def floor_cells(room):
    return sum(1 for v in room if v)


def add_door_and_fan(room, image):
    """A made-up reflection above room A: a doorway gap in its top wall and a fan of phantom floor above it
    with no walls around it (what a mirror or a window does to the lidar)."""
    for x in range(36, 44):
        i = 19 * W + x
        image[i] = room[i] = A
    length, half_width = 17, 14
    for k in range(length):
        half = int(1 + half_width * k / length)
        y = 18 - k
        for x in range(40 - half, 40 + half + 1):
            room[y * W + x] = A
            image[y * W + x] = A


def test_isolated_walled_rooms_are_kept_whole():
    room, image = house()
    out, core, stats = mapclean.clean_cells(room, image, W, H, GRID)
    walled_floor = sum(1 for i in range(W * H) if room[i] and image[i] != WALL)
    assert sum(core) >= 0.97 * walled_floor
    assert {A, B} <= set(out)


def test_reflection_fan_is_removed_and_house_kept():
    room, image = house()
    walled = floor_cells(room)
    add_door_and_fan(room, image)
    assert floor_cells(room) > walled
    out, core, stats = mapclean.clean_cells(room, image, W, H, GRID)
    fan_left = sum(1 for y in range(0, 17) for x in range(W) if core[y * W + x])
    assert fan_left == 0
    kept_house = sum(1 for y in range(20, 60) for x in range(20, 100) if core[y * W + x])
    assert kept_house >= 0.95 * (40 * 80)
    assert stats["clean_floor_cells"] < stats["raw_floor_cells"]


def test_window_funnel_beyond_the_wall_is_removed():
    room, image = house()
    for x in range(100, 120):
        half = 1 + (x - 100) // 2
        for y in range(40 - half, 40 + half + 1):
            room[y * W + x] = B
            image[y * W + x] = B
    out, core, stats = mapclean.clean_cells(room, image, W, H, GRID)
    assert sum(1 for y in range(H) for x in range(104, W) if core[y * W + x]) == 0


def closed_rooms(wall):
    """Two 3 x 3 m rooms (60 x 60 cells) with `wall` cells of wall around and between them and no opening: a room
    behind a closed door. Returns (room, image, width, height)."""
    w, h = 3 * wall + 140, 2 * wall + 80
    room, image = bytearray(w * h), bytearray(w * h)
    for y in range(10, h - 10):
        for x in range(10, w - 10):
            i, dx = y * w + x, x - 10 - wall
            inside = 10 + wall <= y < 70 + wall and (0 <= dx < 60 or 60 <= dx - wall < 120)
            room[i] = A if dx < 60 + wall // 2 else B
            image[i] = room[i] if inside else WALL
    return room, image, w, h


@pytest.mark.parametrize("wall", [1, 4, 5, 6, 10])  # cells of 50 mm; from 5 on nothing joins the two rooms
def test_room_behind_a_closed_door_is_kept(wall):
    room, image, w, h = closed_rooms(wall)
    out, core, stats = mapclean.clean_cells(room, image, w, h, GRID)
    for rid in (A, B):
        inside = [i for i in range(w * h) if image[i] == rid]
        assert sum(core[i] for i in inside) >= 0.97 * len(inside)
    if wall >= 5:  # smoothing must not fill the wall between them
        middle = h // 2 * w + 10 + wall + 60
        assert not any(core[middle:middle + wall])


def test_loose_floor_without_walls_is_removed():
    room, image = house()
    for y in range(70, 90):  # 1 x 2 m of phantom floor, not connected to the house
        for x in range(30, 70):
            room[y * W + x] = image[y * W + x] = A
    for x in range(30, 70):  # a wall along one side does not make it a room
        room[69 * W + x], image[69 * W + x] = A, WALL
    out, core, stats = mapclean.clean_cells(room, image, W, H, GRID)
    assert not any(core[65 * W:]) and {A, B} <= set(out)


def test_a_separate_area_needs_walls_around_it():
    floor, no_walls = bytearray(W * H), bytearray(W * H)
    for y0, size in ((10, 30), (60, 20)):  # a big square, and a smaller one apart from it
        for y in range(y0, y0 + size):
            floor[y * W + 10:y * W + 10 + size] = b"\1" * size
    ring = mapclean._dilate(floor, W, H, mapclean._disk(1))
    walls = bytearray(a and not b for a, b in zip(ring, floor))
    half = walls[:70 * W] + bytearray((H - 70) * W)  # the lower half of the small square has no wall
    assert [sum(a) for a in mapclean._areas(floor, walls, W, H)] == [900, 400]
    assert [sum(a) for a in mapclean._areas(floor, half, W, H)] == [900]
    assert [sum(a) for a in mapclean._areas(floor, no_walls, W, H)] == [900]


def test_stop_ends_the_cleanup():
    stop = threading.Event()
    stop.set()
    with pytest.raises(mapclean.Stopped):
        mapclean.clean_cells(*house(), W, H, GRID, stop)


def test_build_clean_keeps_scale_and_recomputes_the_boxes():
    room, image = house()
    add_door_and_fan(room, image)
    rooms = {str(A): {"color_index": 0, "x0": 0, "y0": 0, "x1": 1, "y1": 1, "x": 0, "y": 0},
             str(B): {"color_index": 1, "x0": 0, "y0": 0, "x1": 1, "y1": 1, "x": 0, "y": 0}}
    saved = mapimg.SavedMap(1, "A", -1000, -500, GRID, W, H, bytes(room), rooms, None,
                            mapimg.render(image, W, H, {A: 0, B: 1}, 2), 2, [], "t0")
    clean, stats = mapimg.build_clean(saved, bytes(image), "t1")
    assert (clean.left, clean.top, clean.grid, clean.width, clean.height, clean.scale) == \
           (saved.left, saved.top, saved.grid, saved.width, saved.height, saved.scale)
    assert clean.png != saved.png and clean.png[:4] == b"\x89PNG"
    assert clean.updated_at == "t1"
    # room A's box no longer reaches up into the fan: the fan covered rows 2..18, so the raw box starts at
    # row 2; the cleaned one starts at most a doorway stub above the wall (row 19)
    raw_y0 = saved.top + mapimg.bounds(room, W, H)[A][1] * GRID
    assert clean.rooms[str(A)]["y0"] - raw_y0 >= 12 * GRID
    assert saved.rooms[str(A)]["y0"] == 0  # the original is untouched


def test_build_clean_returns_none_when_no_floor_is_left():
    saved = mapimg.SavedMap(1, "A", 0, 0, GRID, W, H, bytes(W * H), {}, None, b"", 2, [], None)
    assert mapimg.build_clean(saved, bytes(W * H)) is None
