"""The glass card's Reset buttons on the Care tab (card/mova-glass-card.js): two taps send one press, to the entity the
add-on publishes. The card is an ES module, so the test cuts the two methods out and runs them in node with a stand-in
for the rest of the card. Skipped without node."""
import json
import re
import shutil
import subprocess
from pathlib import Path

import pytest

from mova_local import station

SOURCE = (Path(__file__).resolve().parent.parent / "card" / "mova-glass-card.js").read_text(encoding="utf-8")
START, END = "  _rst(k) {", "\n  _carePane() {"

STAND_IN = """
let now = 10000, timers = [];
const Date = { now: () => now };
const setTimeout = (f, ms) => timers.push({ f, at: now + ms }), clearTimeout = (id) => { if (id) timers[id - 1] = null; };
const wait = (ms) => { now += ms; timers.forEach((t, i) => { if (t && t.at <= now) { timers[i] = null; t.f(); } }); };
class Card {
  constructor(state) { this.online = true; this.state = state; this._pend = {}; this.sent = []; this._e = { filter_rst: "button.x_reset_filter" }; }
  sv() { return this.state; }
  $() { return null; }
  _carePane() {}
  call(pk, ...rest) { this._pend[pk] = 1; this.sent.push(rest); }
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


def test_two_taps_send_one_press(tmp_path):
    out = run_js(tmp_path, """
const c = new Card("unknown"), seen = [c._rst("filter")];
c._careReset("filter"); seen.push(c._rst("filter"));
wait(200); c._careReset("filter"); seen.push(c.sent.length);  // a double-click does not confirm
wait(1000); c._careReset("filter"); seen.push(c._rst("filter"));
console.log(JSON.stringify([seen, c.sent]));""")
    assert out == [["idle", "arm", 0, "send"],
                   [["button", "press", {}, {"entity_id": "button.x_reset_filter"}]]]


def test_the_first_tap_expires_and_another_part_does_not_confirm_it(tmp_path):
    out = run_js(tmp_path, """
const c = new Card("unknown");
c._careReset("filter"); wait(5000); const after = c._rst("filter");
c._careReset("filter"); wait(1000); c._careReset("side_brush");
console.log(JSON.stringify([after, c._rst("filter"), c._rst("side_brush"), c.sent.length]));""")
    assert out == ["idle", "idle", "arm", 0]


def test_no_button_while_disabled_unavailable_or_offline(tmp_path):
    out = run_js(tmp_path, """
const off = new Card("unknown"); off.online = false;
console.log(JSON.stringify([new Card(undefined)._rst("filter"), new Card("unavailable")._rst("filter"), off._rst("filter")]));""")
    assert out == ["", "", ""]


def test_every_care_part_has_a_reset_button_in_the_add_on():
    parts = re.findall(r'\["(\w+)", "', SOURCE[SOURCE.index("const CARE = "):SOURCE.index("const BAD = ")])
    assert len(parts) == 5 and 'reset_${k.replace("_dirty", "")}' in SOURCE
    assert {p.replace("_dirty", "") for p in parts} <= set(station.RESETS)
