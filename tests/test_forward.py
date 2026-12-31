"""Slice 6: map-id rewrite of live frames and path collection (PROTOCOL §4.5 steps 3-4)."""
import asyncio
import json
import os

import pytest

from conftest import DID, Client, http_request
from test_cloud_api import INTEGRATION, ROBOT_STATUS, SEND, api, app_ctx, command, ctrl, dumps, reply, run
from test_frames import inflate, raw_frame, to_text

from mova_local import entities
from mova_local import forward as fw
from mova_local.forward import PATH_FILE, encode_path, laser_obstacles, parse_path, thin_path
from mova_local.store import Store


def saved_list(*maps):
    return json.dumps({"curr_id": 1, "mapstr": [{"map": m, "name": "m", "angle": 0} for m in maps]}).encode()


def write_saved(tmp_path, body):
    d = tmp_path / "uploads" / "ali_dreame" / DID
    d.mkdir(parents=True, exist_ok=True)
    (d / "9").write_bytes(body)
    return d / "9"


def push(*values, siid=6, piid=1):
    params = [{"did": DID, "siid": siid, "piid": piid, "value": v} for v in values]
    return dumps({"id": 1, "did": int(DID), "data": {"id": 1, "method": "properties_changed", "params": params}})


async def integration(bport, n):
    ha = await Client.open(bport, "p_" + str(n) * 32)
    await ha.subscribe(INTEGRATION)
    return ha


def values(pkt):
    return [p["value"] for p in json.loads(pkt.payload)["data"]["params"]]


def test_only_map_id_bytes_change(tls_files, tmp_path):
    async def go():
        async with app_ctx(tls_files, tmp_path) as (app, c, aport, bport):
            ha = await integration(bport, 5)
            live_raw = raw_frame(map_id=5)
            live = to_text(live_raw)
            # no saved map yet: forwarded byte for byte
            await c.publish(ROBOT_STATUS, push(live))
            assert (await ha.recv()).payload == push(live)
            # saved map: an undecodable entry first, then map id 0x1234
            write_saved(tmp_path, saved_list("!!", "ab,key", to_text(raw_frame(map_id=0x1234))))
            await c.publish(ROBOT_STATUS, push(live, "short-not-a-frame"))
            got = values(await ha.recv())
            assert inflate(got[0]) == (0x1234).to_bytes(2, "little") + live_raw[2:]
            assert got[1] == "short-not-a-frame"  # undecodable: unchanged, not dropped
            # encrypted frames and other properties pass unchanged
            for payload in (push(live + ",k"), push(live, siid=6, piid=3), b'{"data":{"method":"event_occured"}}', b"\xff"):
                await c.publish(ROBOT_STATUS, payload)
                assert (await ha.recv()).payload == payload
            # a new /9 (other map id) is picked up
            f = write_saved(tmp_path, saved_list(to_text(raw_frame(map_id=9))))
            os.utime(f, ns=(1, 1))
            await c.publish(ROBOT_STATUS, push(live))
            assert inflate(values(await ha.recv())[0])[:2] == (9).to_bytes(2, "little")
            ha.close()
    run(go())


def test_served_live_frames_get_the_saved_map_id(tls_files, tmp_path):
    async def go():
        async with app_ctx(tls_files, tmp_path, robot=False) as (app, c, aport, _):
            live_raw = raw_frame(map_id=5)
            d = tmp_path / "uploads" / "ali_dreame" / DID
            d.mkdir(parents=True)
            for name, body in (("0", to_text(live_raw)), ("1", to_text(live_raw) + ",k"), ("8", to_text(live_raw))):
                (d / name).write_text(body)

            async def get(name):
                status, _, body = await http_request(aport, "GET", f"/files/ali_dreame//{DID}/{name}&current=1")
                assert status == 200
                return body.decode()
            assert await get("0") == to_text(live_raw)  # no saved map yet: served as stored
            write_saved(tmp_path, saved_list(to_text(raw_frame(map_id=0x1234))))
            assert inflate(await get("0")) == (0x1234).to_bytes(2, "little") + live_raw[2:]
            assert await get("1") == to_text(live_raw) + ",k"  # encrypted: unchanged
            assert await get("8") == to_text(live_raw)  # not a live object
    run(go())


def test_saved_map_needs_a_full_frame(tls_files, tmp_path):
    async def go():
        async with app_ctx(tls_files, tmp_path, robot=False) as (app, c, aport, bport):
            for body in (b"not json", b"[]", json.dumps({"mapstr": "x"}).encode(), saved_list("!!")):
                write_saved(tmp_path, body)
                os.utime(tmp_path / "uploads" / "ali_dreame" / DID / "9", ns=(len(body), len(body)))
                assert app.forward.saved_map() is None
            write_saved(tmp_path, saved_list(to_text(raw_frame(map_id=3))))
            assert app.forward.saved_map().map_id == 3  # positive control
    run(go())


def test_saved_map_is_the_current_map(tls_files, tmp_path):
    """Issue #10: three saved maps, the current one (curr_id) last; it wins over the first decodable entry."""
    def body(curr):
        maps = [to_text(raw_frame(map_id=i)) for i in (61, 25, 3)]
        return json.dumps({"curr_id": curr, "mapstr": [{"map": m, "name": "m", "angle": 0} for m in ["!!", *maps]]}).encode()

    async def go():
        async with app_ctx(tls_files, tmp_path, robot=False) as (app, c, aport, bport):
            for n, (curr, want) in enumerate(((3, 3), ("25", 25), (99, 61), (None, 61))):
                f = write_saved(tmp_path, body(curr))
                os.utime(f, ns=(n + 1, n + 1))  # a new stat key: re-read
                assert app.forward.saved_map().map_id == want, curr
            assert frames_map_id(app.forward.with_saved_map_id(to_text(raw_frame(map_id=7)))) == 61
    run(go())


def frames_map_id(text):
    from mova_local import frames
    return frames.decode(text).map_id


def frame(tail):
    return to_text(raw_frame(tail=json.dumps(tail).encode()))


def test_path_collected_and_deduplicated(tls_files, tmp_path):
    async def go():
        async with app_ctx(tls_files, tmp_path) as (app, c, aport, bport):
            ha = await integration(bport, 6)
            for tr in ("S1,2", "S1,2", "L3,4"):
                await c.publish(ROBOT_STATUS, push(frame({"tr": tr})))
                await ha.recv()
            assert app.forward.path == "S1,2L3,4" and app.forward.points == [[1, 2, "S"], [4, 6]]
            assert (tmp_path / PATH_FILE).read_text() == "S1,2L3,4"
            # a relayed 2/1 keeps it (it may resume a paused clean): the robot's state decides when a clean starts
            task = asyncio.create_task(api(aport, SEND, command(70, "action", {"did": DID, "siid": 2, "aiid": 1, "in": []})))
            await reply(c, (await ctrl(c))["id"], {"code": 0, "out": []})
            assert (await task)[1]["code"] == 0
            assert app.forward.path == "S1,2L3,4"
            ha.close()
    run(go())


def test_path_starts_again_when_the_robot_opens_a_task(tls_files, tmp_path):
    """However the clean was started (app, schedule, entities): the robot's own state resets the path."""
    async def go():
        async with app_ctx(tls_files, tmp_path) as (app, c, aport, bport):
            ha = await integration(bport, 7)
            for payload in (push(frame({"tr": "S1,2L3,4"})), push(0, siid=4, piid=7), push(frame({"tr": "L1,1"}))):
                await c.publish(ROBOT_STATUS, payload)  # task closed: the path is kept
                await ha.recv()
            old = app.forward.path_id
            assert app.forward.points == [[1, 2, "S"], [4, 6], [5, 7]]
            await c.publish(ROBOT_STATUS, push(1, siid=4, piid=7))  # a task opens
            await ha.recv()
            assert app.forward.points == [] and app.forward.path_id != old
            await c.publish(ROBOT_STATUS, push(frame({"tr": "W5,5L1,0"})))
            await ha.recv()
            await c.publish(ROBOT_STATUS, push(1, siid=4, piid=7))  # still open: kept
            await ha.recv()
            assert app.forward.points == [[5, 5, "W"], [6, 5]]
            ha.close()
    run(go())


def forward_at(tmp_path, cache=None):
    broker = type("B", (), {"did": None, "on_robot_publish": lambda self, cb: None})()
    return fw.Forward(broker, Store(tmp_path), "", "m", "eu", cache)


def test_no_reset_on_the_first_look_or_before_the_state_is_known(tmp_path):
    cache = {}
    f = forward_at(tmp_path, cache)
    f._collect(frame({"tr": "S1,1L1,0"}))
    f._watch_task()  # nothing read yet
    cache[(4, 7)] = (1, 0)
    f._watch_task()  # first look: a task is open, maybe since before a restart
    assert f.points == [[1, 1, "S"], [2, 1]]
    cache[(4, 7)] = (0, 0)
    f._watch_task()
    cache[(4, 7)] = (1, 0)
    f._watch_task()
    assert f.points == []


def job(tmp_path, monkeypatch):
    clock = [1000.0]
    monkeypatch.setattr(fw.time, "time", lambda: clock[0])
    cache = {(4, 7): (0, 0), (4, 23): (3, 0), (3, 2): (0, 0)}  # 4.23 bits 0-1 = 3: mopping after sweeping
    f = forward_at(tmp_path, cache)

    def task(open_, dt=10, docked=False):
        clock[0] += dt
        cache[(4, 7)], cache[(3, 2)] = (1 if open_ else 0, 0), (1 if docked else 0, 0)
        f._watch_task()
    f._watch_task()
    task(True)
    f._collect(frame({"tr": "S0,0L10,0"}))
    return f, cache, task, clock


def test_the_mop_pass_of_a_job_continues_the_path(tmp_path, monkeypatch):
    """A "mopping after sweeping" job runs as two tasks a few seconds apart: the second is a pass, not a new path."""
    f, cache, task, clock = job(tmp_path, monkeypatch)
    task(False, docked=True)
    f.on_event(4, 1, record(int(clock[0]) - 600, minutes=10))  # the sweep pass is complete
    task(True, dt=20, docked=True)  # the mop pass
    assert f.path.endswith("P2,0") and parse_path(f.path) == [[0, 0, "S"], [10, 0]]
    for open_ in (False, True):  # the state flapping between the passes adds no second mark
        task(open_, dt=1, docked=True)
    assert f.path.count("P2,0") == 1
    g = forward_at(tmp_path, cache)  # a restart before the first mop point keeps the mark
    f._collect(frame({"tr": "junk"}))  # nothing usable: the mark waits for the first point
    f._collect(frame({"tr": "W0,5L10,0"}))
    assert f.points == [[0, 0, "S"], [10, 0], [0, 5, "W", 2], [10, 5]]
    assert parse_path(f.path) == f.points and parse_path(encode_path(f.points)) == f.points
    assert f.path_view(3, f.path_id)["points"] == [[10, 5, "w", 2]]
    g._collect(frame({"tr": "l3,3"}))
    assert g.points[-1] == [3, 3, "S", 2]
    assert thin_path(f.points, 10) == f.points
    task(False, docked=True)
    task(True, docked=True)  # a third task soon after the mop pass: a new job
    assert f.points == []


@pytest.mark.parametrize("case", ["stopped", "late", "away"])
def test_a_new_clean_after_a_sweep_pass_is_a_new_job(tmp_path, monkeypatch, case):
    f, cache, task, clock = job(tmp_path, monkeypatch)
    task(False, docked=True)
    if case != "stopped":  # stopped: no record says the sweep pass completed
        f.on_event(4, 1, record(int(clock[0]) - 600, minutes=10))
    task(True, dt=fw.PASS_GAP + 1 if case == "late" else 20, docked=case != "away")
    assert f.points == [] and "P2" not in f.path


@pytest.mark.parametrize("restart", [False, True])
@pytest.mark.parametrize("dt, kept", [(20, True), (fw.PASS_GAP, False), (3 * 86400, False),
                                      (-86400, False)])  # the clock set back
def test_a_mop_pass_without_a_point_expires(tmp_path, monkeypatch, dt, kept, restart):
    """The mop task opens and closes without a point: its mark holds for PASS_GAP, then the next task is a new clean."""
    f, cache, task, clock = job(tmp_path, monkeypatch)
    task(False, docked=True)
    f.on_event(4, 1, record(int(clock[0]) - 600, minutes=10))
    task(True, dt=20, docked=True)
    marked = clock[0]
    os.utime(tmp_path / PATH_FILE, (marked, marked))  # the test's clock, as the write of the mark
    task(False, dt=0, docked=True)
    f.on_event(4, 1, record(int(clock[0]), minutes=0))  # a record of the empty pass starts no second mop pass
    if restart:
        f = forward_at(tmp_path, cache)
        f._watch_task()  # the first look finds no task open
    clock[0] = marked + dt
    cache[(4, 7)] = (1, 0)
    f._watch_task()
    assert f.points == ([[0, 0, "S"], [10, 0]] if kept else [])
    assert (tmp_path / PATH_FILE).read_text() == f.path == ("S0,0L10,0P2,0" if kept else "")
    f._collect(frame({"tr": "S50,50L1,0"}))
    assert f.points[-2:] == ([[50, 50, "S", 2], [51, 50]] if kept else [[50, 50, "S"], [51, 50]])


@pytest.mark.parametrize("closed, kept", [(1, True), (fw.PASS_GAP, False), (3 * 86400, False)])
def test_a_mop_task_may_wait_at_the_dock_longer_than_pass_gap(tmp_path, monkeypatch, closed, kept):
    """PASS_GAP counts from when the mop task was last seen open, not from when it opened."""
    f, cache, task, clock = job(tmp_path, monkeypatch)
    task(False, docked=True)
    f.on_event(4, 1, record(int(clock[0]) - 600, minutes=10))
    task(True, dt=20, docked=True)
    task(True, dt=fw.PASS_GAP + 100, docked=True)  # still open, no point yet
    task(False, dt=0, docked=True)
    task(True, dt=closed, docked=True)
    f._collect(frame({"tr": "W0,5L10,0"}))
    assert f.points == ([[0, 0, "S"], [10, 0], [0, 5, "W", 2], [10, 5]] if kept else [[0, 5, "W"], [10, 5]])


def test_a_restart_mid_task_keeps_the_path_only_if_it_is_this_tasks(tmp_path, monkeypatch):
    f = forward_at(tmp_path)
    f._collect(frame({"tr": "S0,0L10,0"}))
    cache = {(4, 7): (1, 0), (4, 2): (5, 0)}  # a task open for 5 min
    assert forward_at(tmp_path, cache)._watch_task() is None and forward_at(tmp_path, cache).points  # fresh: kept
    old = os.path.getmtime(tmp_path / PATH_FILE) - 3600
    os.utime(tmp_path / PATH_FILE, (old, old))
    g = forward_at(tmp_path, cache)
    g._watch_task()  # written an hour before a 5 min old task: an earlier clean's
    assert g.points == []


@pytest.mark.parametrize("first", ["status", "frame", "status without 4.2"])  # what the add-on sees first
@pytest.mark.parametrize("text", ["S0,0L10,0", "S0,0L10,0P2,0", "S0,0L10,0P2,0W0,5L10,0"])  # P2,0: a mop pass
@pytest.mark.parametrize("age, kept", [(4 * 60, True), (3600, False), (3 * 86400, False)])
def test_a_restart_keeps_the_stored_path_only_if_it_is_this_tasks(tmp_path, text, age, kept, first):
    file, cache, new = tmp_path / PATH_FILE, {}, ""
    file.write_text(text)
    written = file.stat().st_mtime - age
    os.utime(file, (written, written))
    f = forward_at(tmp_path, cache)
    f._watch_task()
    if first == "frame":  # it writes the file again, which must not make an old path look new
        new = "S50,50L5,0"
        f._collect(frame({"tr": new, "laser_obstacle": [[1, 2, 3]]}))
    cache[(4, 7)] = (1, 0)  # a task is open
    if first == "status without 4.2":
        f._watch_task()
        assert f.path == text  # cannot tell yet
    cache[(4, 2)] = (5, 0)  # for 5 min
    f._watch_task()
    want = (text if kept else "") + new
    assert file.read_text() == f.path == want and f.points == parse_path(want)
    assert f.obstacles == ([[1, 2, 3]] if new else [])  # this task's
    f._collect(frame({"tr": "M7,7"}))
    f._watch_task()
    assert f.points[:-1] == parse_path(want) and f.points[-1][:3] == [7, 7, "M"]  # decided once
    for open_ in (0, 1):
        cache[(4, 7)] = (open_, 0)
        f._watch_task()
    assert f.points == []  # the next task: a new path, as ever


@pytest.mark.parametrize("status", [3, 6])  # 4.1: returning, charging
def test_a_first_push_of_only_the_status_does_not_close_the_task(tmp_path, status):
    """A restart while the robot is at the station mid-clean: 4.1 comes first, 4.7 with the first read."""
    (tmp_path / PATH_FILE).write_text("S0,0L10,0")
    f = forward_at(tmp_path, cache := {(4, 1): (status, 0)})
    f._watch_task()
    cache.update({(4, 7): (3, 0), (4, 2): (50, 0)})  # the task is open
    f._watch_task()
    assert f.path == "S0,0L10,0"
    g = forward_at(tmp_path, cache := {(4, 1): (status, 0), (4, 7): (0, 0)})  # no task is open
    g._watch_task()
    assert g.path == "S0,0L10,0"
    cache[(4, 7)] = (3, 0)
    g._watch_task()
    assert g.path == ""  # a new clean


def test_a_robot_without_a_task_status_uses_the_status(tmp_path):
    (tmp_path / PATH_FILE).write_text("S0,0L10,0")
    f = forward_at(tmp_path, cache := {(entities.ABSENT, 4, 7): 0})  # the first read asks for 4.7 before 4.1
    f._watch_task()
    for status, path in ((2, "S0,0L10,0"), (6, "S0,0L10,0"), (2, "")):  # cleaning since before the start, charging, new
        cache[(4, 1)] = (status, 0)
        f._watch_task()
        assert f.path == path


def test_points_before_the_first_status_need_an_origin_of_their_own(tmp_path):
    (tmp_path / PATH_FILE).write_text("S0,0L10,0")
    os.utime(tmp_path / PATH_FILE, (1000, 1000))
    f = forward_at(tmp_path, cache := {})
    f._collect(frame({"tr": "L1,0L1,0"}))  # steps from a point the add-on never saw, not from the old path's end
    f._collect(frame({"tr": "L1,0S50,50L1,0"}))
    cache.update({(4, 7): (1, 0), (4, 2): (5, 0)})
    f._watch_task()
    f._collect(frame({"tr": "L1,0S50,50L1,0"}))  # the same frame again: once
    assert f.points == [[50, 50, "S"], [51, 50]]


def test_equal_steps_in_new_frames_are_kept_and_junk_is_not(tmp_path):
    def numbered(n, tr):
        raw = raw_frame(tail=json.dumps({"tr": tr}).encode())
        return to_text(raw[:2] + n.to_bytes(2, "little") + raw[4:])
    f = forward_at(tmp_path)
    for i, tr in enumerate(("S0,0", "L100,0", "L100,0", "L100,0")):
        f._collect(numbered(i, tr))
    assert f.points == [[0, 0, "S"], [100, 0], [200, 0], [300, 0]]
    f._collect(numbered(3, "L100,0"))
    assert len(f.points) == 4  # the same frame again: once
    for i in range(50):
        f._collect(frame({"tr": f"junk{i} " * 20}))
    assert f.path == "S0,0L100,0L100,0L100,0" and len(f.points) == 4


def test_every_tr_token_kind():
    assert parse_path("S1,2L3,4l10,10W20,20L1,1M30,30L0,-5") == [
        [1, 2, "S"], [4, 6], [10, 10], [20, 20, "W"], [21, 21], [30, 30, "M"], [30, 25]]
    assert parse_path("L5,5l7,7L1,1S0,0") == [[0, 0, "S"]]  # nothing to draw from before the first piece
    assert parse_path("L1,1l9,9", [4, 6]) == [[5, 7], [9, 9]]  # a P-frame goes on from the last point
    assert parse_path("junk S5,5 ??L6,-6 X1,1 L1") == [[5, 5, "S"], [11, -1]]
    assert parse_path("") == [] and parse_path(None) == []
    pts = parse_path("S1,2L3,4l10,10M0,0L-1,-1")
    assert parse_path(encode_path(pts)) == pts


def test_truncation_keeps_whole_tokens_and_absolute_points(tmp_path, monkeypatch):
    monkeypatch.setattr(fw, "PATH_POINTS", 10)
    f = forward_at(tmp_path)
    f._collect(frame({"tr": "M100,100L1,0L1,0"}))
    for i in range(6):
        f._collect(frame({"tr": f"L0,{i + 1}L0,-{i + 1}"}))
    absolute = parse_path("M100,100L1,0L1,0" + "".join(f"L0,{i + 1}L0,-{i + 1}" for i in range(6)))
    assert len(f.points) <= 10 and f.base == len(absolute) - len(f.points)
    assert f.points[0] == absolute[f.base][:2] + ["M"]  # the first kept point starts a mop piece where it was
    assert f.points[1:] == absolute[f.base + 1:]
    assert parse_path(f.path) == f.points and (tmp_path / PATH_FILE).read_text() == f.path
    # a restart reads the trimmed text back to the same points (a new path id: indexes start again)
    g = forward_at(tmp_path)
    assert g.points == f.points and g.path_id != f.path_id and g.base == 0


def test_since_cursor_and_tail(tmp_path, monkeypatch):
    monkeypatch.setattr(fw, "PATH_POINTS", 10)
    f = forward_at(tmp_path)
    f._collect(frame({"tr": "S0,0L1,0L1,0L1,0"}))
    v = f.path_view()
    assert v["from"] == 0 and v["n"] == 4 and v["k"] == 1 and v["points"] == [[0, 0, "S"], [1, 0], [2, 0], [3, 0]]
    assert f.path_view(4, v["id"])["points"] == []
    assert f.path_view(2, v["id"])["points"] == [[2, 0, "s"], [3, 0]]  # a reader can start a piece there
    assert f.path_view(2, "other")["from"] == 0  # another path's cursor gets everything
    assert f.path_view(99, v["id"])["from"] == 0  # a cursor past the end too
    assert f.path_view(tail=1)["points"] == [[3, 0, "s"]]
    for i in range(5):
        f._collect(frame({"tr": f"L0,{i + 1}L0,1"}))
    v2 = f.path_view(2, v["id"])  # the points before the cursor were dropped: from the first kept one
    assert v2["from"] == f.base > 2 and v2["n"] == 14 and len(v2["points"]) == len(f.points)


def test_suction_is_kept_along_the_path_and_per_clean(tmp_path):
    """The robot's history maps do not say where the suction changed, so the add-on keeps it: marks on the live path,
    and the pieces of each clean by its start time."""
    cache = {(4, 7): (0, 0), (4, 4): (1, 0)}
    f = forward_at(tmp_path, cache)
    f._watch_task()
    cache[(4, 7)] = (1, 0)
    f._watch_task()
    f._collect(frame({"tr": "S0,0L100,0"}))
    cache[(4, 4)] = (2, 0)
    f._collect(frame({"tr": "L100,0L0,100"}))
    f._collect(frame({"tr": "L0,100"}))  # no change, no mark
    cache[(4, 4)] = (1, 0)
    f._collect(frame({"tr": "L-100,0"}))
    assert f.path_view()["suction"] == [[0, 1], [2, 2], [5, 1]]
    assert forward_at(tmp_path, cache).suction == [[0, 1], [2, 2], [5, 1]]  # after a restart
    f.on_event(4, 1, [{"piid": 8, "value": 1700000000}, {"piid": 13, "value": 1}])
    past = f.past_suction(1700000000)
    assert [level for level, _ in past] == [1, 2, 1] and past[1][1] == [[100, 0, "s"], [200, 0], [200, 200]]
    assert past[2][1] == [[200, 200, "s"], [100, 200]]
    assert f.past_suction(5) is None
    f.on_event(4, 1, [{"piid": 8, "value": 1700000001}])  # no point since the last record: nothing to keep
    assert f.past_suction(1700000001) is None
    f.clear_path()
    assert f.suction == [] and f.past_suction(1700000000) == past


def test_suction_marks_follow_a_trimmed_path(tmp_path, monkeypatch):
    monkeypatch.setattr(fw, "PATH_POINTS", 10)
    cache = {(4, 4): (0, 0)}
    f = forward_at(tmp_path, cache)
    f._collect(frame({"tr": "S0,0" + "L1,1" * 7}))
    cache[(4, 4)] = (3, 0)
    f._collect(frame({"tr": "L1,1" * 4}))
    assert f.base == 3 and f.suction == [[3, 0], [8, 3]]
    again = forward_at(tmp_path, cache)
    assert again.base == 0 and again.suction == [[0, 0], [5, 3]]


def test_laser_obstacles_decoded_and_replaced_per_frame(tmp_path):
    assert laser_obstacles([[1500.5, "2000", 3, 0.9, "7"], [1, 2], "x", [1, "a", 3], {"x": 1}, [1e9, 0, 1], [5]]) == \
        [[1500, 2000, 3], [1, 2, None]]  # [x, y] alone: as in the history maps of a MOVA S70
    assert laser_obstacles(None) == [] and laser_obstacles([[0, 0, 1]] * 99) == [[0, 0, 1]] * fw.OBSTACLES_MAX
    f = forward_at(tmp_path)
    f._collect(frame({"tr": "S0,0", "laser_obstacle": [[10, 20, 128]]}))
    f._collect(frame({"tr": "L1,0"}))  # no key: the list stays
    assert f.path_view()["obstacles"] == [[10, 20, 128]]
    f._collect(frame({"laser_obstacle": []}))
    assert f.obstacles == []


def record(start, minutes=30, area=25, completed=1):
    return [{"piid": 8, "value": start}, {"piid": 2, "value": minutes}, {"piid": 3, "value": area},
            {"piid": 13, "value": completed}]


def test_thinning_keeps_pieces_and_the_limit():
    lane = [[0, 0, "S"]] + [[x, (x % 2) * 3] for x in range(1, 400)] + [[0, 500, "M"], [400, 500]]
    out = thin_path(lane, 50)
    assert len(out) <= 50 and out[0] == [0, 0, "S"] and [0, 500, "M"] in out and out[-1] == [400, 500]
    assert thin_path(lane, 1000) == [[0, 0, "S"], [399, 3], [0, 500, "M"], [400, 500]]  # 3 mm wobble: gone
    corner = [[0, 0, "S"], [100, 0], [100, 100]]
    assert thin_path(corner, 10) == corner


def test_path_survives_a_restart(tls_files, tmp_path):
    (tmp_path / PATH_FILE).write_text("M9,9")

    async def go():
        async with app_ctx(tls_files, tmp_path, robot=False) as (app, c, aport, bport):
            assert app.forward.path == "M9,9" and app.forward.points == [[9, 9, "M"]]
    run(go())


def test_other_action_keeps_the_path(tls_files, tmp_path):
    (tmp_path / PATH_FILE).write_text("M9,9")

    async def go():
        async with app_ctx(tls_files, tmp_path) as (app, c, aport, bport):
            task = asyncio.create_task(api(aport, SEND, command(71, "action", {"did": DID, "siid": 2, "aiid": 2, "in": []})))
            await reply(c, (await ctrl(c))["id"], {"code": 0, "out": []})
            await task
            assert app.forward.path == "M9,9"
    run(go())


def test_live_tail_keys_logged_once_per_key_set_names_only(tls_files, tmp_path, caplog):
    """#12: which tail keys a model sends during a task, without their values."""
    async def go():
        async with app_ctx(tls_files, tmp_path) as (app, c, aport, bport):
            ha = await integration(bport, 6)
            tails = ({"combinenotcleanedarea": [[7]], "tr": "M1,2"}, {"combinenotcleanedarea": [[7]], "tr": "L3,4"},
                     {"combinecleanedarea": [[7]], "combinenotcleanedarea": [], "tr": "L5,6"})
            for tail in tails:
                await c.publish(ROBOT_STATUS, push(to_text(raw_frame(tail=json.dumps(tail).encode()))))
                await ha.recv()
            ha.close()
    with caplog.at_level("INFO", logger="mova_local.forward"):
        run(go())
    lines = [r.getMessage() for r in caplog.records if "tail keys" in r.getMessage()]
    assert len(lines) == 2
    assert "'combinenotcleanedarea,tr'" in lines[0] and "'combinecleanedarea,combinenotcleanedarea,tr'" in lines[1]
    assert not any("M1,2" in line or "[[7]]" in line for line in lines)
