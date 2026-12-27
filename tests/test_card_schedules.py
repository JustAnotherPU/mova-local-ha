"""The glass card's schedule helpers (card/mova-glass-card.js): decoded 8.2 entry -> form -> request body.

The card is an ES module (import.meta, custom elements), so the test cuts out its schedule block, which is plain
functions and constants, and runs that in a node vm. Skipped without node. The entries are made by the add-on's own
decoder (extras.decode), so the card is checked against what the sensor attribute really holds.
"""
import json
import re
import shutil
import subprocess
from pathlib import Path

import pytest

from mova_local import extras

CARD = Path(__file__).resolve().parent.parent / "card" / "mova-glass-card.js"
SOURCE = CARD.read_text()
START, END = "// ---------- cleaning schedules (8.2", "\nfunction rng(seed)"


def block():
    i, j = SOURCE.index(START), SOURCE.index(END)
    assert i < j
    return SOURCE[i:j]


def run_js(tmp_path, expr):
    node = shutil.which("node")
    if node is None:
        pytest.skip("node not installed: this test runs the card's own functions")
    src = tmp_path / "block.js"
    src.write_text(block())
    script = tmp_path / "run.js"
    script.write_text(
        "const vm = require('vm'); const fs = require('fs');\n"
        "const ctx = {}; vm.createContext(ctx);\n"
        f"vm.runInContext(fs.readFileSync({json.dumps(str(src))}, 'utf8') + "
        f"';this.out = (' + {json.dumps(expr)} + ');', ctx);\n"
        "process.stdout.write(JSON.stringify(ctx.out));\n")
    done = subprocess.run([node, str(script)], capture_output=True, text=True, timeout=30)
    assert done.returncode == 0, done.stderr
    return json.loads(done.stdout)


def test_the_block_is_plain_functions():
    text = block()
    for bad in ("this.", "document", "window", "import.meta", "fetch(", "innerHTML"):
        assert bad not in text, bad


def room_code(**r):
    return extras.pack({**r, "mop_effect": 3}, extras.ROOM)


HOUSE = "1-1-08:30-0111110-1-0-20-297795617-0"
ROOMS = f"2-0-07:00-0000000-0-7-0-0-{room_code(room=5, times=1, route=1, suction=1, clean_type=2, water=20)}," \
        f"{room_code(room=3, times=2, route=4, suction=3, clean_type=0, water=1)}"


def test_entries_round_trip_to_bodies(tmp_path):
    house, rooms, quick = (extras.decode(e) for e in (HOUSE, ROOMS, extras.encode_shortcut(4, "18:45", [0, 6], True, 33, 7)))
    out = run_js(tmp_path, f"{json.dumps([house, rooms, quick])}.map(d => schedBody(schedFromEntry(d)))")
    b_house, b_rooms, b_quick = out
    assert b_house == {"time": "08:30", "days": [1, 2, 3, 4, 5], "enabled": True, "kind": "house", "id": 1,
                       "suction": 1, "route": 1, "water": 20, "clean_type": 2, "times": 1}
    assert extras.encode(**{k: v for k, v in b_house.items() if k != "kind"}) == HOUSE  # unchanged: same entry
    assert b_rooms == {"time": "07:00", "days": [], "enabled": False, "kind": "rooms", "id": 2, "rooms": [
        {"room": 5, "suction": 1, "water": 20, "times": 1, "clean_type": 2, "route": 1},
        {"room": 3, "suction": 3, "water": 1, "times": 2, "clean_type": 0, "route": 4}]}
    assert extras.encode_rooms(**{k: v for k, v in b_rooms.items() if k != "kind"}, map_id=7) == ROOMS
    assert b_quick == {"time": "18:45", "days": [0, 6], "enabled": True, "kind": "shortcut", "id": 4, "shortcut": 33}


def test_a_changed_room_setting_applies_to_every_ticked_room_and_the_rest_stay(tmp_path):
    rooms = extras.decode(ROOMS)
    out = run_js(tmp_path, f"""(() => {{
      const f = schedFromEntry({json.dumps(rooms)});
      f.set.suction = 0; f.touched.push("suction");  // the form's suction select changed
      f.pick = [3, 5, 9];                            // order changed, room 9 added
      return [schedFromEntry({json.dumps(rooms)}).set, schedBody(f)];
    }})()""")
    first, body = out
    assert first == {"suction": 1, "water": 20, "times": 1, "clean_type": 2, "route": 1}  # shown: the first room's
    assert body["rooms"] == [
        {"room": 3, "suction": 0, "water": 1, "times": 2, "clean_type": 0, "route": 4},   # own values, suction changed
        {"room": 5, "suction": 0, "water": 20, "times": 1, "clean_type": 2, "route": 1},
        {"room": 9, "suction": 0, "water": 20, "times": 1, "clean_type": 2, "route": 1}]  # new: the form's values
    for r in body["rooms"]:
        assert set(r) == set(extras.ROOM_RULES)  # exactly the keys the add-on accepts (extras._rooms_ok)


def test_new_schedule_body_and_kinds_not_edited(tmp_path):
    zones = extras.decode("4-1-07:00-1111111-1-0-0-0-D:[[-100,200,300,400]]")
    invalid = extras.decode("5-3-08:30-0111110-1-0-20-297795617-0")
    genius = extras.decode(extras.encode_cleangenius(6, "10:00", [], False, 2, 1, [], 7))
    out = run_js(tmp_path, f"""[schedBody(Object.assign(skNew(), {{days: [5, 1, 3]}})),
      {json.dumps([zones, invalid, genius, {"type": "unknown", "raw": "x"}])}.map(schedFromEntry)]""")
    body, forms = out
    assert body == {"time": "09:00", "days": [1, 3, 5], "enabled": True, "kind": "house", "suction": 1, "route": 1,
                    "water": 16, "clean_type": 2, "times": 1}  # no id: a new entry
    assert all(isinstance(body[k], int) and type(body[k]) is int for k in ("suction", "route", "water", "clean_type", "times"))
    assert forms == [None, None, None, None]


def test_numbers_without_a_name_stay_numbers(tmp_path):
    odd = extras.decode("1-1-08:30-0000000-0-0-84-" + str(extras.pack({"route": 9, "custom": 7, "suction": 5}, extras.MOP)) + "-0")
    out = run_js(tmp_path, f"schedFromEntry({json.dumps(odd)}).house")
    assert out == {"suction": 5, "route": 9, "water": 84 & 63, "clean_type": 7, "times": 0}


def test_lines(tmp_path):
    entries = [extras.decode(e) for e in (HOUSE, ROOMS, extras.encode_shortcut(4, "18:45", [0, 6], True, 33, 7),
                                          "4-1-07:00-1111111-1-0-0-0-D:[[-100,200,300,400]]", "junk")]
    out = run_js(tmp_path, f"{json.dumps(entries)}.map(d => schedLine(d, id => id === 5 ? 'Kitchen' : 'Room ' + id, id => 'Evening'))")
    assert out == [["08:30 · Weekdays", "Whole house · Standard · vacuum and mop"],
                   ["07:00 · Once", "Kitchen, Room 3"],
                   ["18:45 · Weekends", "Shortcut · Evening"],
                   ["07:00 · Every day", "1 zone"],
                   ["Schedule", "The add-on cannot read this one"]]


def test_the_card_calls_the_package_it_documents():
    package = (CARD.parent.parent / "docs" / "ha" / "mova_schedules.yaml").read_text()
    names = set(re.findall(r'_skSend\("(mova_\w+)"', SOURCE))
    assert names == {"mova_schedule", "mova_schedule_enable", "mova_schedule_delete"}
    for name in names:
        assert re.search(rf"^  {name}:\n    url: http://127\.0\.0\.1:8099/api/extras/{name[5:]}\n", package, re.M), name
    assert package.count('payload: "{{ body | tojson }}"') == 3
