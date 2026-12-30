"""Room outlines traced from a map's cells, for a map without the wall list (`walls_info`) the card draws rooms from:
one the robot has just begun, or a model whose saved map has none [inferred: all maps read so far had one].

Pure: no I/O."""
from .mapimg import FLOOR, WALL

SLACK = 1.0  # cells a corner may lie off a straight wall: steps of one cell are the grid's, not the wall's
ROBOT = 350  # mm, the width of a robot: a piece smaller than its footprint is noise


def _loops(cells):
    """The closed borders of a set of (x, y) cells as corner lists, the cells on the left: the outer border runs
    counterclockwise (positive area), holes clockwise."""
    out = {}
    for x, y in cells:
        for side, a, b in (((x, y - 1), (x, y), (x + 1, y)), ((x + 1, y), (x + 1, y), (x + 1, y + 1)),
                           ((x, y + 1), (x + 1, y + 1), (x, y + 1)), ((x - 1, y), (x, y + 1), (x, y))):
            if side not in cells:
                out.setdefault(a, []).append(b)
    while out:
        start = at = next(iter(out))
        loop, way = [], None
        while True:
            ends = out[at]
            # two cells that touch at a corner only: the left turn stays with this one
            left = (at[0] - way[1], at[1] + way[0]) if way else None
            to = ends.pop(ends.index(left) if left in ends else 0)
            if not ends:
                del out[at]
            loop.append(at)
            way, at = (to[0] - at[0], to[1] - at[1]), to
            if at == start:
                break
        yield loop


def _area(loop):
    return sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(loop, loop[1:] + loop[:1])) / 2


def _straight(pts):
    """Douglas-Peucker on an open line: the corners that matter, both ends kept."""
    keep, todo = {0, len(pts) - 1}, [(0, len(pts) - 1)]
    while todo:
        i, j = todo.pop()
        (x0, y0), (x1, y1) = pts[i], pts[j]
        dx, dy = x1 - x0, y1 - y0
        size = (dx * dx + dy * dy) ** .5
        far, at = SLACK, None
        for k in range(i + 1, j):
            x, y = pts[k][0] - x0, pts[k][1] - y0
            d = abs(x * dy - y * dx) / size if size else (x * x + y * y) ** .5
            if d > far:
                far, at = d, k
        if at is not None:
            keep.add(at)
            todo += [(i, at), (at, j)]
    return [pts[k] for k in sorted(keep)]


def _corners(loop):
    """A closed border without the grid's steps."""
    a = min(range(len(loop)), key=lambda i: (loop[i][0] + loop[i][1], loop[i]))
    loop = loop[a:] + loop[:a]
    b = max(range(len(loop)), key=lambda i: (loop[i][0] - loop[0][0]) ** 2 + (loop[i][1] - loop[0][1]) ** 2)
    return _straight(loop[:b + 1])[:-1] + _straight(loop[b:] + loop[:1])[:-1]


def _drawn(built, rid, cells, rooms):
    """{"id", "walls"} of the largest piece of these cells, or None without one; rooms: every room id of the map."""
    w, g = built.width, built.grid
    loop = max(_loops(cells), key=_area, default=None)
    pts = _corners(loop) if loop else []
    if len(pts) < 3 or _area(loop) * g * g < ROBOT ** 2:
        return None
    walls = []
    for (x0, y0), (x1, y1) in zip(pts, pts[1:] + pts[:1]):
        size = ((x1 - x0) ** 2 + (y1 - y0) ** 2) ** .5
        behind = set()
        for far in (1.5, 2.5):  # past the wall cells between two rooms, if any
            x, y = int((x0 + x1) / 2 + far * (y1 - y0) / size), int((y0 + y1) / 2 - far * (x1 - x0) / size)
            behind.add(built.room[y * w + x] if 0 <= x < w and 0 <= y < built.height else 0)
        walls.append({"x0": built.left + x0 * g, "y0": built.top + y0 * g, "x1": built.left + x1 * g,
                      "y1": built.top + y1 * g, "raw": {"type": int(not behind & (rooms - {rid}))}})
    return {"id": rid, "walls": walls}


def _cells(built, want):
    return {(n % built.width, n // built.width) for n, v in enumerate(built.room) if v in want}


def outline(built):
    """{"rooms": [{"id", "walls": [{"x0", "y0", "x1", "y1", "raw": {"type"}}]}], "doors": []} of a mapimg.SavedMap,
    or None when it has no floor. type as in `walls_info`: 1 an outer wall, 0 one with another room behind it. Only the
    largest piece of a room is drawn. A map without rooms gives one area, id 0: its floor and walls together."""
    ids = set(built.room) - {0, FLOOR, WALL}
    if ids:
        rooms = [_drawn(built, i, _cells(built, {i}), ids) for i in sorted(ids)]
    else:
        rooms = [_drawn(built, 0, _cells(built, {FLOOR, WALL}), ids)]
    rooms = [r for r in rooms if r]
    return {"rooms": rooms, "doors": []} if rooms else None


def new_floor(built):
    """The largest piece of floor outside every room, as outline()'s room with id 0, or None: what the robot found during
    a clean before it became a room [observed, r9419h fw 4.3.9]. None too on a map without rooms: outline() draws that."""
    ids = set(built.room) - {0, FLOOR, WALL}
    return _drawn(built, 0, _cells(built, {FLOOR}), ids) if ids else None
