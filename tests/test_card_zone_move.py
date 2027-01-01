"""The glass card's zone rectangle (card/mova-glass-card.js): after it is drawn, a drag inside it moves it.

The card is an ES module, so the test cuts the map coordinate and pointer methods out and runs them in node with a
stand-in for the rest of the card. Skipped without node."""
import json
import shutil
import subprocess
from pathlib import Path

import pytest

SOURCE = (Path(__file__).resolve().parent.parent / "card" / "mova-glass-card.js").read_text(encoding="utf-8")
START, END = "  _SP(x, y) {", "\n  _mapAttrs() {"

STAND_IN = """
class Card {
  constructor() {
    this._zoning = true; this._zone = null; this._ROT = false; this._PS = 1;
    this._M = { minX: 0, maxX: 1000, minY: 0, maxY: 1000 };
    this.handlers = {};
    this.ov = {
      getBoundingClientRect: () => ({ left: 0, top: 0 }),
      addEventListener: (name, fn) => { this.handlers[name] = fn; },
      setPointerCapture() {},
    };
    this.rect = { style: {}, attrs: {}, setAttribute(name, value) { this.attrs[name] = value; } };
  }
  $ (sel) {
    if (sel === ".ov") return this.ov;
    if (sel === ".ov .zone") return this.rect;
    return null;
  }
  _update() {}
  _callout() {}
  drag(x1, y1, x2, y2) {
    this.handlers.pointerdown({ pointerId: 1, clientX: x1, clientY: y1, preventDefault() {} });
    this.handlers.pointermove({ pointerId: 1, clientX: x2, clientY: y2 });
    this.handlers.pointerup({ pointerId: 1, clientX: x2, clientY: y2 });
  }
  tap(x, y) {
    this.handlers.pointerdown({ pointerId: 1, clientX: x, clientY: y, preventDefault() {} });
    this.handlers.pointerup({ pointerId: 1, clientX: x, clientY: y });
  }
  box() {
    const z = this._zone;
    return z && [Math.min(z[0], z[2]), Math.min(z[1], z[3]), Math.max(z[0], z[2]), Math.max(z[1], z[3])];
  }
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


def test_a_drag_inside_the_rectangle_moves_it_and_keeps_its_size(tmp_path):
    out = run_js(tmp_path, """
const c = new Card();
c._bindPlan();
c.drag(100, 200, 300, 400);
const drawn = c.box();
c.drag(200, 300, 250, 320);
console.log(JSON.stringify([drawn, c.box()]));""")
    assert out == [[100, 600, 300, 800], [150, 580, 350, 780]]


def test_a_tap_inside_keeps_the_rectangle_and_a_tap_outside_clears_it(tmp_path):
    out = run_js(tmp_path, """
const c = new Card();
c._bindPlan();
c.drag(100, 200, 300, 400);
c.tap(200, 300);
const kept = c.box();
c.tap(20, 20);
console.log(JSON.stringify([kept, c._zone]));""")
    assert out == [[100, 600, 300, 800], None]


def test_a_drag_outside_draws_a_new_rectangle(tmp_path):
    out = run_js(tmp_path, """
const c = new Card();
c._bindPlan();
c.drag(100, 200, 300, 400);
c.drag(20, 20, 60, 50);
console.log(JSON.stringify(c.box()));""")
    assert out == [20, 950, 60, 980]


def test_a_move_stops_at_the_map_edge_and_a_cancel_puts_it_back(tmp_path):
    out = run_js(tmp_path, """
const c = new Card();
c._bindPlan();
c.drag(100, 200, 300, 400);
c.drag(200, 300, 900, 300);
const edge = c.box();
c.handlers.pointerdown({ pointerId: 1, clientX: 850, clientY: 300, preventDefault() {} });
c.handlers.pointermove({ pointerId: 1, clientX: 700, clientY: 340 });
c.handlers.pointercancel({ pointerId: 1 });
console.log(JSON.stringify([edge, c.box()]));""")
    assert out == [[800, 600, 1000, 800], [800, 600, 1000, 800]]
