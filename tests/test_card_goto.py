"""The glass card's Go to button (card/mova-glass-card.js): tap a spot, then send goto with rounded millimetres.

The card is an ES module, so the test cuts the click, map-mode and floor methods out and runs them in node with a
stand-in for the rest of the card. Skipped without node."""
import json
import shutil
import subprocess
from pathlib import Path

import pytest

SOURCE = (Path(__file__).resolve().parent.parent / "card" / "mova-glass-card.js").read_text(encoding="utf-8")
START, END = "  _click(ev) {", "\n  // The robot's saved maps from the add-on"

STAND_IN = """
class Card {
  constructor() {
    this.online = true; this._away = false; this._sel = [3]; this._zone = null; this._goto = null;
    this._going = false; this._zoning = false; this._fl = null; this._ht = null; this._hsel = null;
    this._tracks = null; this._mapNo = false; this.sent = []; this._e = { vac: "vacuum.x" };
    this._ROT = false; this._PS = 1;
    this._M = { map_id: 1, minX: 0, maxY: 0 }; this._F = [{ M: this._M }, { M: { map_id: 2, minX: 0, maxY: 0 } }];
    this.screen = { zoning: false, going: false, classList: {
      toggle: (name, on) => { this.screen[name] = !!on; },
      remove: (name) => { this.screen[name] = false; },
    }};
    this.pressed = { zone: "false", goto: "false" };
    this.handlers = {};
    this.ov = {
      getBoundingClientRect: () => ({ left: 0, top: 0 }),
      addEventListener: (name, fn) => { this.handlers[name] = fn; },
      setPointerCapture() {},
    };
  }
  _phase() { return { key: "docked" }; }
  _update() {}
  call(pk, domain, service, data, target) { this.sent.push([domain, service, data, target]); return true; }
  $(sel) {
    if (sel === ".screen") return this.screen;
    if (sel === ".ov") return this.ov;
    if (sel === '[data-act="zone"]' || sel === '[data-act="goto"]') {
      const key = sel.includes("goto") ? "goto" : "zone";
      return { setAttribute: (name, value) => { if (name === "aria-pressed") this.pressed[key] = String(value); } };
    }
    return { setAttribute() {}, classList: { toggle() {}, remove() {} } };
  }
  _floorOf(id) { return this._F.find((f) => String(f.M.map_id) === String(id)) || null; }
  attr(k, a) { return k === "map" && a === "map_id" ? this._M.map_id : undefined; }
  tap(x, y) {
    this.handlers.pointerdown({ pointerId: 1, clientX: x, clientY: y });
    this.handlers.pointerup({ pointerId: 1, clientX: x, clientY: y });
  }
  click(act) { this._click({ target: { closest: () => ({ disabled: false, dataset: { act } }) } }); }
"""


def run_js(tmp_path, body):
    node = shutil.which("node")
    if node is None:
        pytest.skip("node not installed: this test runs the card's own methods")
    i = SOURCE.index(START)
    script = tmp_path / "run.js"
    script.write_text(STAND_IN + SOURCE[i:SOURCE.index(END, i)] + "\n}\n" + body, encoding="utf-8")
    done = subprocess.run([node, str(script)], capture_output=True, text=True, timeout=30)
    assert done.returncode == 0, done.stderr
    return json.loads(done.stdout)


def test_go_here_sends_rounded_goto_and_leaves_the_mode(tmp_path):
    out = run_js(tmp_path, """
const c = new Card();
c.click("goto");
c._bindPlan();
c.tap(10.4, 2.6);
const spot = c._goto;
c.click("clean");
console.log(JSON.stringify([spot, c.sent, c._going, c._goto, c.pressed.goto]));""")
    assert out == [[10.4, -2.6],
                   [["vacuum", "send_command", {"command": "goto", "params": {"x": 10, "y": -3}}, {"entity_id": "vacuum.x"}]],
                   False, None, "false"]


def test_zone_clean_and_a_floor_change_leave_go_to(tmp_path):
    out = run_js(tmp_path, """
const c = new Card();
c.click("goto");
c._goto = [4, 5];
c.click("zone");
const afterZone = [c._going, c._goto, c._zoning, c.pressed.goto];
c.click("goto");
c._goto = [8, 9];
c._fl = 2;
c._pickFloor(false);
console.log(JSON.stringify([afterZone, c._going, c._goto, c._M.map_id, c.pressed.goto]));""")
    assert out == [[False, None, True, "false"], False, None, 2, "false"]


def test_a_drag_or_another_map_does_not_pick_a_spot(tmp_path):
    out = run_js(tmp_path, """
const c = new Card();
c.click("goto");
c._bindPlan();
c.handlers.pointerdown({ pointerId: 1, clientX: 0, clientY: 0 });
c.handlers.pointermove({ pointerId: 1, clientX: 40, clientY: 0 });
c.handlers.pointerup({ pointerId: 1, clientX: 40, clientY: 0 });
const dragged = c._goto;
c._away = true;
c.tap(3, 4);
console.log(JSON.stringify([dragged, c._goto]));""")
    assert out == [None, None]
