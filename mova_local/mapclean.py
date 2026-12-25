"""Tidy a saved map: remove reflection artefacts (mirror smears, window funnels) and smooth the outline,
working on the small CELL grid so it is fast in pure stdlib (no numpy/scipy; the add-on is stdlib-only).

Method (reflection removal by exposure to unmapped space): a reflection
paints phantom floor that floats in UNMAPPED space - its edge faces the unknown void, not walls or other
rooms; real rooms are backed by walls and each other. So split the floor into regions at its pinch-points
(watershed on the distance transform), score each region by how much of its edge faces border-reachable
unmapped space (walls block that reach), and PEEL the most-exposed regions, recomputing until only the
walled-in house remains. Width/morphology cannot do this (a reflection neck is as wide as a real doorway).

Public: clean_cells(room, image, width, height, grid_mm, stop=None) -> (cleaned image-cells bytes, core, stats dict).
`room` and `image` are the two mapimg.decode_cells layers: `room` folds wall/border cells into their room id
(0 outside, 1..63 room incl. border, 254 floor), `image` marks those border/wall cells as 255 (the gray the
PNG renders). Walls MUST come from `image`; the ROOM layer has no 255. The result is `image`-cells bytes
ready for mapimg.render (room ids kept on tidied floor, 255 on the tidied outline, 0 elsewhere).
"""
import heapq
import math
from collections import deque

OUTSIDE, FLOOR, WALL = 0, 254, 255

# tunables in mm (converted to cells with the map's grid size)
CLOSE_MM = 90
SMOOTH_MM = 150
SPLIT_MM = 350
EXPOSE_FRAC = 0.40
SPECK_MM2 = 90000.0      # 0.09 m^2
MINHOLE_MM2 = 90000.0


class Stopped(Exception):
    """Raised by clean_cells once its `stop` event is set: the add-on is stopping, nobody waits for the result."""


def _check(stop):
    if stop is not None and stop.is_set():
        raise Stopped


def _disk(r):
    r = max(1, int(round(r)))
    return [(dy, dx) for dy in range(-r, r + 1) for dx in range(-r, r + 1) if dx * dx + dy * dy <= r * r]


def _masks(room, image, w, h):
    """floor and wall boolean bytearrays. Walls come from the IMAGE layer (decode_cells' second output),
    where a detected wall / room border is 255; the ROOM layer folds those border cells into their room id,
    so it never has 255. This matters for the exposure test: a real room's edges carry wall bits (a barrier
    the void stops at) while a reflection's far edge has none (it faces open void), which is what lets the
    peel tell them apart."""
    floor = bytearray(w * h)
    wall = bytearray(w * h)
    for i in range(w * h):
        if image[i] == WALL:
            wall[i] = 1
        elif room[i] == FLOOR or 1 <= room[i] <= 63:
            floor[i] = 1
    return floor, wall


def _dilate(mask, w, h, disk):
    out = bytearray(w * h)
    for i, v in enumerate(mask):
        if not v:
            continue
        y, x = divmod(i, w)
        for dy, dx in disk:
            ny, nx = y + dy, x + dx
            if 0 <= ny < h and 0 <= nx < w:
                out[ny * w + nx] = 1
    return out


def _erode(mask, w, h, disk):
    # cell survives iff every disk offset is in-bounds and set (out-of-bounds erodes, as scipy default)
    out = bytearray(w * h)
    for i, v in enumerate(mask):
        if not v:
            continue
        y, x = divmod(i, w)
        keep = 1
        for dy, dx in disk:
            ny, nx = y + dy, x + dx
            if not (0 <= ny < h and 0 <= nx < w and mask[ny * w + nx]):
                keep = 0
                break
        out[i] = keep
    return out


def _close(mask, w, h, disk):
    return _erode(_dilate(mask, w, h, disk), w, h, disk)


def _open(mask, w, h, disk):
    return _dilate(_erode(mask, w, h, disk), w, h, disk)


def _components(mask, w, h):
    """4-connected labels (1..n) of the set cells; returns (labels list[int], sizes dict)."""
    labels = [0] * (w * h)
    sizes = {}
    nxt = 0
    for start in range(w * h):
        if not mask[start] or labels[start]:
            continue
        nxt += 1
        labels[start] = nxt
        stack = [start]
        n = 0
        while stack:
            i = stack.pop()
            n += 1
            y, x = divmod(i, w)
            for ny, nx in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
                if 0 <= ny < h and 0 <= nx < w:
                    j = ny * w + nx
                    if mask[j] and not labels[j]:
                        labels[j] = nxt
                        stack.append(j)
        sizes[nxt] = n
    return labels, sizes


def _largest(mask, w, h):
    labels, sizes = _components(mask, w, h)
    if not sizes:
        return mask
    keep = max(sizes, key=sizes.get)
    return bytearray(1 if labels[i] == keep else 0 for i in range(w * h))


def _areas(core, wall, w, h):
    """The areas to keep, one mask each: the largest, and every other one with walls around it (a room behind a
    closed door). A loose piece of a reflection has little wall at its edge, so it still goes."""
    labels, sizes = _components(core, w, h)
    largest = max(sizes, key=sizes.get, default=None)
    out = []
    for lb in sizes:
        area = bytearray(1 if v == lb else 0 for v in labels)
        ring = _dilate(area, w, h, _disk(1))
        edge = [wall[i] for i in range(w * h) if ring[i] and not area[i]]
        if lb == largest or sum(edge) > (1 - EXPOSE_FRAC) * len(edge):
            out.append(area)
    return out


def _fill_holes(mask, w, h):
    """Set to 1 any background not reachable from the border (holes)."""
    outside = bytearray(w * h)
    stack = []
    for x in range(w):
        for i in (x, (h - 1) * w + x):
            if not mask[i] and not outside[i]:
                outside[i] = 1
                stack.append(i)
    for y in range(h):
        for i in (y * w, y * w + w - 1):
            if not mask[i] and not outside[i]:
                outside[i] = 1
                stack.append(i)
    while stack:
        i = stack.pop()
        y, x = divmod(i, w)
        for ny, nx in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
            if 0 <= ny < h and 0 <= nx < w:
                j = ny * w + nx
                if not mask[j] and not outside[j]:
                    outside[j] = 1
                    stack.append(j)
    return bytearray(1 if (mask[i] or not outside[i]) else 0 for i in range(w * h))


def _border_void(floor, wall, w, h):
    """Unknown cells (not floor, not wall) reachable from the image border without crossing a wall."""
    void = bytearray(w * h)
    stack = []

    def seed(i):
        if not floor[i] and not wall[i] and not void[i]:
            void[i] = 1
            stack.append(i)
    for x in range(w):
        seed(x)
        seed((h - 1) * w + x)
    for y in range(h):
        seed(y * w)
        seed(y * w + w - 1)
    while stack:
        i = stack.pop()
        y, x = divmod(i, w)
        for ny, nx in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
            if 0 <= ny < h and 0 <= nx < w:
                j = ny * w + nx
                if not floor[j] and not wall[j] and not void[j]:
                    void[j] = 1
                    stack.append(j)
    return void


def _edt(floor, w, h):
    """Euclidean distance (in cells) from each floor cell to the nearest non-floor cell. Felzenszwalb 1D,
    separable (columns then rows) on the squared distance."""
    INF = float(w * w + h * h + 1)
    # pass 1: along columns, squared distance to nearest non-floor in the same column
    g = [0.0] * (w * h)
    for x in range(w):
        col = [0.0 if floor[y * w + x] else 0.0 for y in range(h)]
        # distance along the column
        d = [0.0] * h
        d[0] = 0.0 if not floor[x] else INF
        for y in range(1, h):
            d[y] = 0.0 if not floor[y * w + x] else d[y - 1] + 1
        for y in range(h - 2, -1, -1):
            if floor[y * w + x]:
                d[y] = min(d[y], d[y + 1] + 1)
        for y in range(h):
            g[y * w + x] = d[y] * d[y]
    # pass 2: along rows, combine with the 1D squared-distance lower envelope
    out = [0.0] * (w * h)
    for y in range(h):
        row = g[y * w:(y + 1) * w]
        v = [0] * w
        z = [0.0] * (w + 1)
        k = 0
        v[0] = 0
        z[0] = -INF
        z[1] = INF
        for q in range(1, w):
            s = ((row[q] + q * q) - (row[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k])
            while s <= z[k]:
                k -= 1
                s = ((row[q] + q * q) - (row[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k])
            k += 1
            v[k] = q
            z[k] = s
            z[k + 1] = INF
        k = 0
        for q in range(w):
            while z[k + 1] < q:
                k += 1
            dq = q - v[k]
            out[y * w + q] = math.sqrt(dq * dq + row[v[k]])
    return out


def _window_max(src, w, h, d):
    """Max of `src` over every (2d+1)x(2d+1) square window, O(w*h) via a monotonic deque (separable:
    rows then columns). Used so a marker must dominate a `sep`-radius neighbourhood, like skimage's
    peak_local_max(min_distance=sep) - a 3x3 test keeps far too many peaks and over-splits the floor."""
    def slide(get, put, n):
        dq = deque()
        for a in range(n + d):
            if a < n:
                val = get(a)
                while dq and get(dq[-1]) <= val:
                    dq.pop()
                dq.append(a)
            p = a - d
            if p >= 0:
                while dq[0] < p - d:
                    dq.popleft()
                put(p, get(dq[0]))
    tmp = [0.0] * (w * h)
    for y in range(h):
        b = y * w
        slide(lambda x: src[b + x], lambda p, v: tmp.__setitem__(b + p, v), w)
    out = [0.0] * (w * h)
    for x in range(w):
        slide(lambda y: tmp[y * w + x], lambda p, v: out.__setitem__(p * w + x, v), h)
    return out


def _markers(floor, dt, w, h, sep):
    """peak_local_max(min_distance=sep): a floor cell is a marker if its distance-transform value is the
    max over a `sep`-radius square window, then kept peaks are thinned to be at least `sep` apart (highest
    first). One marker per basin."""
    d = max(1, int(sep))
    wm = _window_max(dt, w, h, d)
    cand = [(dt[i], i) for i in range(w * h) if floor[i] and dt[i] > 0 and dt[i] >= wm[i]]
    cand.sort(reverse=True)
    chosen = []
    marks = {}
    nxt = 0
    sep2 = d * d
    for v, i in cand:
        y, x = divmod(i, w)
        if all((cy - y) ** 2 + (cx - x) ** 2 >= sep2 for cy, cx in chosen):
            chosen.append((y, x))
            nxt += 1
            marks[i] = nxt
    return marks


def _watershed(floor, dt, markers, w, h):
    """Flood from markers over the floor, thickest cells first, so basins meet at the pinch-points."""
    labels = [0] * (w * h)
    heap = []
    for i, lb in markers.items():
        labels[i] = lb
        heapq.heappush(heap, (-dt[i], i))
    while heap:
        _, i = heapq.heappop(heap)
        lb = labels[i]
        y, x = divmod(i, w)
        for ny, nx in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
            if 0 <= ny < h and 0 <= nx < w:
                j = ny * w + nx
                if floor[j] and not labels[j]:
                    labels[j] = lb
                    heapq.heappush(heap, (-dt[j], j))
    return labels


def _peel(floor, labels, void0, w, h, stop=None):
    """Drop regions whose 2-cell outer ring is mostly void, iteratively (necks open up as peninsulas fall)."""
    sizes = {}
    for lb in labels:
        if lb:
            sizes[lb] = sizes.get(lb, 0) + 1
    if not sizes:
        return bytearray(floor)
    bulk = max(sizes, key=sizes.get)
    dropped = bytearray(w * h)
    # A 1-cell ring is used here: it lands on
    # the wall cells that bound a real room (so a walled room reads as backed, not exposed), while a
    # reflection's far edge is adjacent to void with no wall between, so it still reads as exposed. A 2-cell
    # ring instead jumps over a 1-cell-thick wall to the void behind it and falsely exposes real rooms.
    ring_disk = _disk(1)
    alive = {lb for lb in sizes if lb != bulk}
    for _ in range(40):
        void = bytearray(1 if (void0[i] or dropped[i]) else 0 for i in range(w * h))
        hit = []
        for lb in list(alive):
            _check(stop)
            reg = bytearray(1 if labels[i] == lb else 0 for i in range(w * h))
            ring = _dilate(reg, w, h, ring_disk)
            tot = exp = 0
            for i in range(w * h):
                if ring[i] and not reg[i]:
                    tot += 1
                    if void[i]:
                        exp += 1
            if tot and exp / tot >= EXPOSE_FRAC:
                hit.append(lb)
        if not hit:
            break
        for lb in hit:
            for i in range(w * h):
                if labels[i] == lb:
                    dropped[i] = 1
            alive.discard(lb)
    return bytearray(1 if (floor[i] and not dropped[i]) else 0 for i in range(w * h))


def clean_masks(room, image, w, h, grid_mm, stop=None):
    """Return (core bool bytearray, stats) - the tidied floor. Pure geometry; no rendering. `room` and
    `image` are the two decode_cells layers (see _masks)."""
    cell = float(grid_mm)
    px = lambda mm: max(1, int(round(mm / cell)))
    area_cells = lambda mm2: mm2 / (cell * cell)
    floor, wall = _masks(room, image, w, h)
    raw_floor = sum(floor)

    # denoise
    f = _fill_holes(floor, w, h)
    f = _close(f, w, h, _disk(px(CLOSE_MM)))
    _check(stop)
    # speck filter
    labels, sizes = _components(f, w, h)
    minc = area_cells(SPECK_MM2)
    f = bytearray(1 if (f[i] and sizes.get(labels[i], 0) >= minc) else 0 for i in range(w * h))
    wclosed = _close(wall, w, h, _disk(px(CLOSE_MM)))
    _check(stop)

    # reflection removal by exposure
    void0 = _border_void(f, wclosed, w, h)
    dt = _edt(f, w, h)
    _check(stop)
    marks = _markers(f, dt, w, h, px(SPLIT_MM))
    _check(stop)
    lab = _watershed(f, dt, marks, w, h)
    peeled = _peel(f, lab, void0, w, h, stop)

    # smooth the outline, each area on its own so that closing never joins two of them through their wall
    sm = _disk(px(SMOOTH_MM))
    core = bytearray(w * h)
    for area in _areas(peeled, wclosed, w, h):
        _check(stop)
        area = _close(area, w, h, sm)
        _check(stop)
        area = _largest(_open(area, w, h, sm), w, h)
        core = bytearray(a | b for a, b in zip(core, area))
    _check(stop)

    # fill small holes, keep big furniture/unmapped holes
    filled = _fill_holes(core, w, h)
    holes = bytearray(1 if (filled[i] and not core[i]) else 0 for i in range(w * h))
    hl, hs = _components(holes, w, h)
    minhole = area_cells(MINHOLE_MM2)
    for i in range(w * h):
        if holes[i] and hs.get(hl[i], 0) < minhole:
            core[i] = 1

    stats = {"raw_floor_cells": raw_floor, "clean_floor_cells": sum(core),
             "cell_mm": cell, "regions": len(set(lab)) - (1 if 0 in lab else 0)}
    return core, stats


def clean_cells(room, image, w, h, grid_mm, stop=None):
    """Cleaned `image`-cells bytes for mapimg.render: tidied floor keeps its room id (else FLOOR), a crisp
    WALL outline rings the tidied floor and original interior walls against it are kept, elsewhere OUTSIDE.
    `room` and `image` are the two decode_cells layers (see _masks). `stop`: a threading.Event that ends the work
    early with Stopped, for a caller that runs this in a thread."""
    core, stats = clean_masks(room, image, w, h, grid_mm, stop)
    wall = bytearray(1 if image[i] == WALL else 0 for i in range(w * h))
    grown = _dilate(core, w, h, _disk(1))  # once, not per cell
    outline = bytearray(1 if (grown[i] and not core[i]) else 0 for i in range(w * h))
    near = _dilate(core, w, h, _disk(2))
    out = bytearray(w * h)  # OUTSIDE
    for i in range(w * h):
        if core[i]:
            v = room[i]
            out[i] = v if 1 <= v <= 63 else FLOOR
        elif outline[i] or (wall[i] and near[i]):
            out[i] = WALL
    return out, core, stats
