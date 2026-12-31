"""PHASE2 slice F8: the map page (mova_local/ui/map.*). Static checks (no external URL, no inline secret, no inline
script or style), every call maps to a route of mapedit.MapEdit, rooms.Rooms, the page's own provider or a named W
route, with the route's method; the class X calls go through one function that sends the typed `confirm`; the
page load only reads; the order/clear route is never referenced. Plus the page provider's /api/map geometry.

The coordinate test runs the page's own pure functions in node when node is installed (skipped otherwise).
"""
import asyncio
import dataclasses
import json
import re
import shutil
import subprocess
from pathlib import Path
from types import SimpleNamespace

import pytest
from conftest import http_request

from mova_local import cruise, extras, frames, httpd, mapedit, mapimg, rooms, settings, shortcuts, web
from mova_local.frames import Frame
from mova_local.mapvault import Vault
from mova_local.store import Store
from mova_local.ui import map as page

UI = Path(page.__file__).parent
HTML = (UI / "map.html").read_text()
CSS = (UI / "map.css").read_text()
JS = (UI / "map.js").read_text()
FILES = {"map.html": HTML, "map.css": CSS, "map.js": JS}

# Routes the page calls that slice W adds (see the report): a map request (6/1) before any class X edit.
W_ROUTES = {("POST", "/api/map/request")}
# Slice F's furniture route (mapedit.py, merged into p3-w after this branch was cut): {map_id, add?, move?, remove?}
F_ROUTES = {("POST", "/api/mapedit/furniture")}
# The 8.2 schedule writes, built into web.py under /api/extras/ (peer class "ha"); test_extras_routes_exist checks them
EXTRAS_ROUTES = {("POST", "/api/extras/" + n) for n in ("schedule", "schedule_enable", "schedule_delete")}
X_PREFIX = "/api/mapedit/x/"
# Ingress class X routes that take no typed name: x/multi_floor takes exactly {"on": bool} (mapedit._multi_floor)
NO_CONFIRM_X = {X_PREFIX + "multi_floor"}


def known_routes(tmp_path):
    store = Store(tmp_path)
    edit = mapedit.MapEdit(None, store, Vault(store), lambda: None, lambda: None, "192.0.2.1", 1)
    mine = page.MapPage(lambda: None, lambda: None)
    return (set(edit.routes) | set(rooms.Rooms(store).routes) | set(mine.routes) | W_ROUTES | F_ROUTES | EXTRAS_ROUTES
            | set(extras.Schedules().routes)
            | set(shortcuts.Shortcuts(None, store).routes) | set(cruise.Cruise().routes)
            | set(settings.Settings().routes) | {("GET", "/api/state")})  # web.route: the robots' names


def route_classes(tmp_path):
    store = Store(tmp_path)
    out = {}
    for prov in (mapedit.MapEdit(None, store, Vault(store), lambda: None, lambda: None, "192.0.2.1", 1),
                 rooms.Rooms(store), shortcuts.Shortcuts(None, store), cruise.Cruise(), settings.Settings(),
                 extras.Schedules()):
        out.update({k: cls for k, (_, cls) in prov.routes.items()})
    return out


CALL = re.compile(r'(?<![\w.])(get|post|xSend)\(\s*"(api/[^"?]*)')
IMAGE = re.compile(r'\.src\s*=\s*forRobot\("(api/[^"?]*)')


def calls(js=JS):
    """(method, path) of every call the page makes, path made absolute as the add-on routes it."""
    out = [("GET" if m == "get" else "POST", "/" + p) for m, p in CALL.findall(js)]
    return out + [("GET", "/" + p) for p in IMAGE.findall(js)]


def literals(js=JS):
    return re.findall(r'"(api/[^"?]*)', js)


def functions(js=JS):
    """{name: text} of the script's top-level functions (a line `function x(` or `async function x(` up to `}`)."""
    out = {}
    for chunk in re.split(r"\n(?=[^\s}])", js):  # a top-level statement starts at column 0
        m = re.match(r"(?:async )?function (\w+)\(", chunk)
        if m:
            out[m.group(1)] = chunk
    return out


def reachable(start, funcs):
    seen, todo = set(), list(start)
    while todo:
        name = todo.pop()
        if name in seen or name not in funcs:
            continue
        seen.add(name)
        body = funcs[name].split("{", 1)[1]
        todo += [f for f in funcs if re.search(rf"(?<![\w.]){f}\b", body)]
    return seen


def table(name, js=JS):
    m = re.search(rf"^const {name} = {{(.*?)^}};", js, re.M | re.S)
    assert m, name
    return re.findall(r":\s*(\w+)", m.group(1))


# ---------------------------------------------------------------- static checks

@pytest.mark.parametrize("name", FILES)
def test_no_external_url(name):
    text = FILES[name]
    assert not re.search(r"https?:|wss?:|ftp:", text, re.I)
    assert not re.search(r"""["'(=]\s*//""", text)  # protocol-relative
    assert "xmlns" not in text and "@import" not in text and "url(" not in text


def test_external_url_check_catches_a_poisoned_sample():
    bad = 'img.src = "//cdn.example.test/x.png"; const a = "https://example.test";'
    assert re.search(r"https?:", bad) and re.search(r"""["'(=]\s*//""", bad)


def test_html_references_only_its_own_assets():
    refs = re.findall(r'\b(?:src|href|action|formaction)\s*=\s*"([^"]*)"', HTML)
    assert sorted(refs) == ["map.css", "map.js"]  # relative: ingress prefixes the path


def twice(names):
    return sorted({n for n in names if names.count(n) > 1})


def test_ids_and_functions_are_unique():
    """Two controls with the id map-select and two functions doSelectMap: opening the list of saved maps selected a
    map, and "Use this map" sent another one than the chosen one."""
    def ids(html):
        return re.findall(r'\bid="([^"]+)"', html)

    def names(js):
        return re.findall(r"^(?:async )?function (\w+)\(", js, re.M)
    assert twice(ids(HTML)) == [] and twice(names(JS)) == []
    assert twice(ids(HTML + '<button id="undo">')) == ["undo"]  # the check can fail
    assert twice(names(JS + "\nasync function doUndo() {\n}\n")) == ["doUndo"]


def test_click_actions_are_on_buttons_and_each_map_list_has_its_own():
    buttons = set(re.findall(r'<button\b[^>]*\bid="([^"]+)"', HTML))
    assert set(table_keys("CLICKS")) <= buttons  # a click action on a select runs when it is only opened
    funcs = functions()
    assert '"map-select-btn": doUseMap' in JS and '"map-pick-btn": doSelectMap' in JS
    assert '"api/mapedit/map/select", {map_id: int("map-select")}' in funcs["doUseMap"]
    assert 'int("map-pick")' in funcs["doSelectMap"] and '"api/mapedit/select"' in funcs["doSelectMap"]


def test_no_inline_script_style_or_handlers():
    assert not re.search(r"<script(?![^>]*\bsrc=)", HTML)
    assert not re.search(r"<style\b|\sstyle\s*=", HTML, re.I)
    assert not re.search(r"\son[a-z]+\s*=", HTML, re.I)
    # names and refusal texts are robot data on a page that reaches class X routes: text only, never markup
    for bad in ("innerHTML", "outerHTML", "insertAdjacentHTML", "document.write", "eval(", "new Function",
                ".style.", "setAttribute(\"style"):
        assert bad not in JS, bad


@pytest.mark.parametrize("name", FILES)
def test_no_inline_secret(name):
    text = FILES[name]
    assert "-----BEGIN" not in text
    runs = re.findall(r"[A-Za-z0-9+/=_-]{20,}", text)  # a key, token or secret has digits among its letters
    assert [r for r in runs if sum(c.isdigit() for c in r) >= 2 and re.search(r"[A-Za-z]", r)] == []
    assert not re.search(r"\b\d{1,3}(?:\.\d{1,3}){3}\b", text)  # no address
    assert not re.search(r"password|secret|token|bearer|authorization", text, re.I)


def test_secret_check_catches_a_poisoned_sample():
    bad = 'const k = "a1b2c3d4e5f6a7b8c9d0e1f2"; // 192.0.2.7'
    runs = re.findall(r"[A-Za-z0-9+/=_-]{20,}", bad)
    assert [r for r in runs if sum(c.isdigit() for c in r) >= 2] and re.search(r"\b\d{1,3}(?:\.\d{1,3}){3}\b", bad)


def test_buttons_are_buttons_and_inputs_are_labelled():
    assert "<form" not in HTML  # no implicit submit: every request is a button press
    buttons = re.findall(r"<button\b[^>]*>", HTML)
    assert buttons and all('type="button"' in b for b in buttons)
    labels = set(re.findall(r'<label\b[^>]*\bfor="([^"]+)"', HTML))
    for tag in re.findall(r"<(?:input|select|textarea)\b[^>]*>", HTML):
        ident = re.search(r'\bid="([^"]+)"', tag)
        assert ident and ident.group(1) in labels, tag
    assert 'aria-live="polite"' in HTML
    # buttons and inputs made by the script carry their own text or label
    assert 'type = "button"' in JS and "aria-label" in JS


def test_map_is_not_colour_only():
    # every zone kind has a text legend and a stroke style besides its colour, and every zone is listed as text
    for kind in ("no-go", "no-mop", "wall"):
        assert re.search(rf"\.{kind}\b[^}}]*stroke-dasharray|\.{kind}\b[^}}]*stroke-width", CSS), kind
    assert "No-go" in HTML and "No-mop" in HTML and "Virtual wall" in HTML
    assert "zone-list" in HTML


# ---------------------------------------------------------------- every call maps to a route, with its method

def test_every_call_is_a_known_route_with_its_method(tmp_path):
    known = known_routes(tmp_path)
    made = calls()
    assert made and set(made) <= known, set(made) - known


def test_extras_routes_exist():
    # each is an endpoint of Extras.handle (a 400 for an empty body, never the 404 of an unknown name), class "ha"
    x = extras.Extras(None, None)
    for _, path in EXTRAS_ROUTES:
        assert web._built_in_class(path) == "ha"
        status, _, _ = asyncio.run(x.handle(path.rsplit("/", 1)[1], {}))
        assert status == 400, path
    assert {("GET", "/api/schedules")} | EXTRAS_ROUTES <= set(calls())


def test_every_api_literal_is_a_checked_call():
    # no path reaches fetch() by another way than get(), post(), xSend() or the map image
    # (forRobot compares one path: the robots' names are the same on every robot's page)
    assert sorted(literals()) == sorted([p[1:] for _, p in calls()] + ["api/state"])
    assert not re.search(r'(?<![\w.])(?<!function )(get|xSend)\(\s*[^"\s)]', JS)
    assert len(re.findall(r"\bfetch\(", JS)) == 1  # one place talks to the add-on
    assert "fetch(" in functions()["request"]
    # post() with a non-literal path only inside xSend (its path is the literal its callers give)
    for name, body in functions().items():
        if re.search(r'(?<![\w.])post\(\s*[^"\s)]', body.split("{", 1)[1]):
            assert name == "xSend", name


def test_route_check_catches_a_poisoned_sample(tmp_path):
    known = known_routes(tmp_path)
    for bad in ('get("api/mapedit/undo")', 'post("api/mapedit/edits", {})', 'post("api/mapedit/x/wipe", {})'):
        assert not set(calls(bad)) <= known, bad


def test_page_uses_the_class_r_routes_it_offers(tmp_path):
    used = {p for _, p in calls()}
    for path in ("room/rename", "room/type", "room/hidden", "zones", "map/rename", "map/rotate", "map/select",
                 "edits", "undo"):
        assert "/api/mapedit/" + path in used, path
    assert {"/api/mapvault", "/api/mapvault/backup", "/api/rooms", "/api/rooms/settings", "/api/rooms/order",
            "/api/rooms/floor", "/api/map", "/api/map/image", "/api/map/request"} <= used
    x = {p for p in used if p.startswith(X_PREFIX)}
    assert x == {X_PREFIX + n for n in ("merge", "split", "delete", "temp", "restore", "mapping", "multi_floor")}


def test_page_uses_the_phase3_routes(tmp_path):
    used = set(calls())
    for path in ("thresholds", "curtains", "low_lying", "carpets", "carpets/cleanset", "furniture", "floor_plan/wall", "floor_plan/reset", "select"):
        assert ("POST", "/api/mapedit/" + path) in used, path
    assert ("GET", "/api/mapedit/multi_floor") in used
    for path in ("create", "edit", "rename", "pin", "tasks", "delete"):
        assert ("POST", "/api/shortcuts/" + path) in used, path
    assert {("GET", "/api/shortcuts"), ("GET", "/api/cruise"), ("POST", "/api/cruise/create"),
            ("POST", "/api/cruise/enable"), ("POST", "/api/cruise/delete"), ("GET", "/api/settings/dnd"),
            ("POST", "/api/settings/dnd")} <= used
    # the page never sets the time zone and never runs a shortcut through a raw command
    assert "time_zone" not in JS and "api/command" not in JS


def test_every_ingress_write_is_a_class_x_route_with_its_own_guard(tmp_path):
    classes = route_classes(tmp_path)
    ingress = {p for (m, p) in set(calls()) if classes.get((m, p)) == "ingress"}
    assert ingress == {X_PREFIX + n for n in ("merge", "split", "delete", "temp", "restore", "mapping",
                                             "multi_floor")} | {"/api/shortcuts/delete"}


def test_order_clear_is_never_referenced():
    for text in FILES.values():
        assert "order/clear" not in text and "/clear" not in text


def test_posts_send_json():
    assert '"Content-Type": "application/json"' in JS  # _run_route answers 415 otherwise
    assert "JSON.stringify(body)" in functions()["request"]


# ---------------------------------------------------------------- class X: typed name, one function, fresh frame

def test_x_calls_go_through_xsend_which_sends_the_typed_name():
    funcs = functions()
    x_calls = re.findall(r'(?<![\w.])(\w+)\(\s*"api/mapedit/x/(?!multi_floor")', JS)
    assert x_calls and set(x_calls) == {"xSend"}
    # the one carve-out: x/multi_floor takes exactly {on: bool} (a confirm key would be refused with 400)
    mf = re.findall(r'post\("api/mapedit/x/multi_floor", (\{[^}]*\})\)', JS)
    assert sorted(mf) == ["{on: false}", "{on: true}"]
    assert {"/" + p for p in re.findall(r'"(api/mapedit/x/[^"]*)"', JS)} - {
        X_PREFIX + n for n in ("merge", "split", "delete", "temp", "restore", "mapping")} == NO_CONFIRM_X
    body = funcs["xSend"]
    assert re.search(r"confirm:\s*\$\(confirmId\)\.value\b", body)  # what the user typed, untrimmed
    assert "trim" not in body
    # a fresh live frame is asked for before the edit (X preflight reads the newest live frame)
    assert body.index("freshFrame(") < body.index("post(")
    assert 'post("api/map/request", {})' in funcs["freshFrame"]


def test_confirm_inputs_are_empty_and_never_filled_by_the_script():
    for tag in re.findall(r'<input\b[^>]*id="(?:x|sc)-[a-z]+-confirm"[^>]*>', HTML):
        assert "value=" not in tag and 'autocomplete="off"' in tag
    assert len(re.findall(r'id="x-[a-z]+-confirm"', HTML)) == 6
    assert len(re.findall(r'id="sc-delete-confirm"', HTML)) == 1  # shortcut delete (class X, ingress)
    # the script may only clear a confirm input (= ""), never put a value in it
    assert not re.search(r'confirm"\)\.value\s*=(?!\s*"";)', JS) and not re.search(r"confirm\w*\.value\s*=\s*\w", JS)
    assert re.search(r'confirm"\)\.value\s*=(?!\s*"";)', '$("x-a-confirm").value = name;')  # the check can fail


def test_shortcut_delete_sends_the_typed_name_untrimmed():
    body = functions()["doShortcutDelete"]
    assert re.search(r'confirm:\s*\$\("sc-delete-confirm"\)\.value\b', body) and "trim" not in body
    # outside the x-panel fieldset: shortcut delete and multi-floor are not behind map_destructive
    panel = HTML[HTML.index('<fieldset id="x-panel"'):HTML.index("</fieldset>")]
    for ident in ("sc-delete", "mf-on", "mf-off"):
        assert f'id="{ident}"' in HTML and f'id="{ident}"' not in panel, ident


def test_merge_takes_the_first_room_and_the_ticked_ones():
    assert 'id="x-merge-a"' in HTML and 'id="x-merge-rooms"' in HTML and 'id="x-merge-b"' not in HTML
    assert "mergeRooms(" in functions()["doMerge"]


def test_robot_reading_lists_are_not_read_after_every_map_action():
    # shortcuts (4.48), cruise (8.5), DND (5.4) and 6.7 each read the robot: not on every refresh
    funcs = functions()
    on_refresh = reachable(["refresh"], funcs)
    for name in ("loadShortcuts", "loadCruise", "loadDnd", "loadTasks", "doMultiFloorRead"):
        assert name not in on_refresh, name
    assert "loadTasks" in reachable(["load"], funcs) and "doMultiFloorRead" not in reachable(["load"], funcs)


def test_every_id_the_script_names_exists_in_the_page():
    ids = set(re.findall(r'\bid="([^"]+)"', HTML))
    named = set(re.findall(r'\$\("([^"]+)"\)', JS)) | set(table_keys("CLICKS")) | set(table_keys("INPUTS"))
    named |= {m for m in re.findall(r'fill\("([^"]+)"', JS)}
    assert named - ids == set(), named - ids
    assert set(GROUPS_IDS()) <= ids


def table_keys(name):
    m = re.search(rf"^const {name} = {{(.*?)^}};", JS, re.M | re.S)
    return re.findall(r'"([^"]+)":', m.group(1))


def GROUPS_IDS():
    m = re.search(r"^const GROUPS = {(.*?)};", JS, re.M)
    return re.findall(r':\s*"([^"]+)"', m.group(1))


def test_x_panel_shows_why_it_is_off():
    assert "turn on the map_destructive option" in HTML.lower()
    assert "destructive_enabled" in JS and "x-panel" in HTML
    assert re.search(r'id="x-panel"[^>]*\bdisabled\b', HTML)  # off until the server says otherwise


def test_refusals_are_shown_verbatim():
    assert re.search(r"\.error\b", functions()["why"])


# ---------------------------------------------------------------- page load only reads

def test_load_only_reads():
    funcs = functions()
    entry = re.findall(r'addEventListener\("DOMContentLoaded",\s*(\w+)\)', JS)
    assert entry and entry[0] in funcs
    assert "post" in funcs and "get" in funcs
    on_load = reachable(entry, funcs)
    assert "get" in on_load and "post" not in on_load, sorted(on_load)
    # writes happen only on a button click: from one click table and one delegated table of row buttons
    assert re.search(r'addEventListener\("click"', JS)
    writers = {n for n, b in funcs.items() if re.search(r'(?<![\w.])post\(', b.split("{", 1)[1])}
    clicks = set(table("CLICKS")) | set(table("ROW_ACTIONS"))
    assert writers - {"xSend", "freshFrame"} <= clicks | reachable(clicks, funcs) - on_load
    for name in ("INPUTS", "POINTER"):
        assert "post" not in reachable(table(name), funcs), name


def test_load_check_catches_a_poisoned_sample():
    bad = JS + '\nasync function sneaky() {\n  await post("api/mapedit/undo", {});\n}\n'
    bad = bad.replace("async function load() {\n", "async function load() {\n  sneaky();\n", 1)
    funcs = functions(bad)
    entry = re.findall(r'addEventListener\("DOMContentLoaded",\s*(\w+)\)', bad)
    assert "post" in reachable(entry, funcs)


# ---------------------------------------------------------------- pure functions, run in node

def test_coordinates_round_trip_in_node(tmp_path):
    node = shutil.which("node")
    if node is None:
        pytest.skip("node not installed: the coordinate test runs the page's own functions")
    g = {"left": -1000, "top": -2000, "grid": 50, "width": 80, "height": 60, "scale": 4}
    script = tmp_path / "run.js"
    script.write_text(
        "const vm = require('vm'); const fs = require('fs');\n"
        "const ctx = {}; vm.createContext(ctx);\n"
        f"vm.runInContext(fs.readFileSync({json.dumps(str(UI / 'map.js'))}, 'utf8') + "
        f"';const g = {json.dumps(g)}; this.out = [toPx(g, -1000, -2000), toPx(g, 0, 0), "
        "toMm(g, toPx(g, 1234, -567)), boxMm(g, toPx(g, 500, 400), toPx(g, -300, -100)), "
        "boxMm(g, {x: 10.6, y: 20.2}, {x: 30.1, y: 5.9})];', ctx);\n"
        "process.stdout.write(JSON.stringify(ctx.out));\n")
    done = subprocess.run([node, str(script)], capture_output=True, text=True, timeout=30)
    assert done.returncode == 0, done.stderr
    corner, origin, back, box, rounded = json.loads(done.stdout)
    assert corner == {"x": 0, "y": 60 * 4}  # left/top is the image's lower-left corner (rows are flipped)
    assert origin == {"x": 1000 / 50 * 4, "y": (-2000 + 60 * 50 - 0) / 50 * 4}
    assert back == {"x": 1234, "y": -567}
    assert box == [-300, -100, 500, 400]  # sorted, robot millimetres
    assert all(type(v) is int for v in rounded)


def run_js(tmp_path, expr):
    """The value of `expr` evaluated after map.js in a node vm (no DOM); skipped without node."""
    node = shutil.which("node")
    if node is None:
        pytest.skip("node not installed: this test runs the page's own functions")
    script = tmp_path / "run.js"
    script.write_text(
        "const vm = require('vm'); const fs = require('fs');\n"
        "const ctx = {}; vm.createContext(ctx);\n"
        f"vm.runInContext(fs.readFileSync({json.dumps(str(UI / 'map.js'))}, 'utf8') + "
        f"';this.out = (' + {json.dumps(expr)} + ');', ctx);\n"
        "process.stdout.write(JSON.stringify(ctx.out));\n")
    done = subprocess.run([node, str(script)], capture_output=True, text=True, timeout=30)
    assert done.returncode == 0, done.stderr
    return json.loads(done.stdout)


def test_list_bodies_echo_kept_items_raw_in_node(tmp_path):
    out = run_js(tmp_path, """[
      listBody("zones", 7, {no_go: [{box: [1, 2, 3, 4], raw: [3, 4, 1, 2, 15]}, {box: [0, 0, 9, 9], raw: null}],
                            walls: [{box: [0, 0, 5, 0], raw: [0, 0, 5, 0]}], no_mop: []}, new Set(["no_go"])),
      listBody("zones", 7, {no_go: [], walls: [], no_mop: []}, new Set(["passable"])),
      listBody("low_lying", 7, {low_lying: [{box: [0, 0, 10, 5], raw: null}, {box: null, raw: "odd"}]},
               new Set(["low_lying"])),
      listBody("curtains", 7, {curtains: [{box: [1, 1, 2, 2], raw: null}]}, new Set(["curtains"])),
      listBody("thresholds", 7, {passable: [], impassable: [{box: [0, 0, 1, 1], raw: null}], ramps: [{box: [0, 0, 4, 4],
               raw: [4, 4, 0, 0, 90]}]}, new Set(["impassable", "ramps"])),
      ellipse([0, 0, 200, 101]), quad([0, 1, 2, 3])]""")
    zones, none, low, curtains, sills, ell, q = out
    assert zones == {"map_id": 7, "no_go": [[3, 4, 1, 2, 15], [0, 0, 9, 9]]}  # walls not changed: not sent
    assert none is None  # a change of another group sends nothing here
    assert low == {"map_id": 7, "areas": [[0, 0, 10, 0, 10, 5, 0, 5], "odd"]}  # an unreadable item goes back as read
    assert curtains == {"map_id": 7, "lines": [[1, 1, 2, 2]]}
    assert sills == {"map_id": 7, "impassable": [[0, 0, 1, 1]], "ramps": [[4, 4, 0, 0, 90]]}
    assert ell == [100, 51, 100, 51] and q == [0, 1, 2, 1, 2, 3, 0, 3]


def test_move_and_resize_a_shape_in_node(tmp_path):
    out = run_js(tmp_path, """(() => {
      const zone = {box: [10, 20, 30, 40], raw: [30, 40, 10, 20, 0]}, turned = {box: [10, 20, 30, 40], raw: [30, 40, 10, 20, 15]};
      const line = {box: [0, 0, 0, 100], raw: [0, 0, 0, 100]}, marked = {box: [0, 0, 0, 100], raw: [0, 0, 0, 100, 1]}, area = {box: [0, 0, 100, 50], raw: [0, 0, 100, 0, 100, 50, 0, 50]};
      const slanted = {box: [0, 0, 100, 60], raw: [0, 10, 100, 0, 100, 50, 0, 60]}, odd = {box: null, raw: "odd"};
      const sent = (kind, i) => i && itemOut(kind, i);
      const again = movedItem("no_go", movedItem("no_go", turned, null, 5, 0), null, 0, 5);
      const lists = {no_go: [{box: [0, 0, 1000, 1000], raw: null}, {box: [400, 400, 600, 600], raw: null}, odd],
                     walls: [{box: [0, 500, 1000, 500], raw: null}]};
      return [sent("no_go", movedItem("no_go", zone, null, 100, -10)), sent("no_go", again),
              sent("no_go", movedItem("no_go", zone, [2, 1], 5, 50)), sent("passable", movedItem("passable", line, null, 7, 0)),
              sent("walls", movedItem("walls", {box: [0, 0, 100, 0], raw: null}, [0, 1], 300, 0)),
              sent("low_lying", movedItem("low_lying", slanted, null, 1, 2)),
              sent("low_lying", movedItem("low_lying", area, [2, 3], 10, 10)),
              [canResize("no_go", zone), canResize("no_go", turned), canResize("low_lying", area), canResize("low_lying", slanted),
               itemCoords("no_go", odd), itemCoords("passable", marked), typedItem("passable", {...marked}, [1, 0, 1, 9])],
              sent("no_go", typedItem("no_go", turned, [11, 21, 31, 41])), typedItem("no_go", turned, [11, 21, 99, 99]),
              shapeAt(lists, {x: 100, y: 100}, 50), shapeAt(lists, {x: 450, y: 450}, 10), shapeAt(lists, {x: 450, y: 480}, 50),
              shapeAt(lists, {x: 5000, y: 0}, 50),
              handleAt("no_go", lists.no_go[1], {x: 610, y: 610}, 50), handleAt("no_go", lists.no_go[1], {x: 500, y: 500}, 900),
              handleAt("no_go", turned, {x: 10, y: 20}, 50), zone.raw];
    })()""")
    (moved, again, resized, sill, wall, slanted, area, can, typed, refused, big, small, near_line, nothing, corner, middle,
     no_handle, untouched) = out
    assert moved == [130, 30, 110, 10, 0]  # every value as the robot holds it, shifted
    assert again == [35, 45, 15, 25, 15]  # moved twice: the angle stays
    assert resized == [10, 40, 35, 70]  # dragged past the other side: corners sorted again
    assert sill == [7, 0, 7, 100]  # the add-on takes 4 values for a new line
    assert wall == [300, 0, 100, 0]  # a line keeps its direction
    assert slanted == [1, 12, 101, 2, 101, 52, 1, 62] and area == [0, 0, 110, 0, 110, 60, 0, 60]
    assert can == [True, False, True, False, None, None, None]  # a 5th value nobody can name: never moved, so never lost
    assert typed == [31, 41, 11, 21, 15] and refused is None  # a turned zone moves, it is never resized
    assert big == {"kind": "no_go", "n": 0} and small == {"kind": "no_go", "n": 1}
    assert near_line == {"kind": "walls", "n": 0} and nothing is None
    assert corner == [2, 3] and middle is None and no_handle is None
    assert untouched == [30, 40, 10, 20, 0]


def test_moved_shapes_are_accepted_by_the_add_on():
    from mova_local import mapdata
    model = mapdata.decode({"vw": {"rect": [[30, 40, 10, 20, 15]]}, "vws": {"vwsl": [[0, 0, 0, 100]]}})
    assert mapedit.set_zones(model, {"rect": [[130, 30, 110, 10, 15]]})[0]["vw"]["rect"] == [[130, 30, 110, 10, 15]]
    assert mapedit.set_thresholds(model, {"vwsl": [[7, 0, 7, 100]]})[0]["vws"]["vwsl"] == [[7, 0, 7, 100]]


def test_map_edits_wait_for_the_new_map():
    for name, body in functions().items():  # every undoable edit whose result shows on the map
        if re.search(r'post\("api/mapedit/(?!x/|carpets/cleanset|map/re|map/ro)', body):
            assert "sendEdit(" in body or "sendGroup(" in body, name


def test_carpet_and_furniture_bodies_in_node(tmp_path):
    out = run_js(tmp_path, """(() => {
      const model = [{id: 0, type: 22, name: "Plants", w: 300, h: 300, x: 0, y: 0, angle: 0, edit_type: 0,
                      x0: -150, y0: -150, x1: 150, y1: 150},
                     {id: 1, type: 2, name: "Double bed", w: 1500, h: 2000, x: 0, y: 0, angle: 0, edit_type: 3,
                      x0: 0, y0: 0, x1: 1, y1: 1},
                     {id: 2, type: 27, name: null, w: 10, h: 10, x: 5, y: 5, angle: 0, edit_type: 0,
                      x0: 0, y0: 0, x1: 10, y1: 10},
                     {id: 3, type: 4, name: "Two-seat sofa", w: 1400, h: 600, x: 0, y: 0, angle: 90, edit_type: 0,
                      x0: -300, y0: -700, x1: 300, y1: 700}];
      const items = furnItems(model);
      const kept = furnitureBody(3, items);
      items[0] = furnMove(items[0], 100, -50);
      items[2] = furnRotate(items[2]);
      items.push({id: null, type: 12, x: 9, y: 9, op: "add"});
      items[1].op = "remove";  // a type the app cannot edit: never sent, even if marked
      return [items.slice(0, 3).map(f => [f.id, f.fixed]), kept, furnitureBody(3, items, [[0], [1]]), items[0].box, items[2].w, items[2].h,
              carpetBody(3, [], []), carpetBody(3, [{shape: "ellipse", coords: [1, 2, 3, 4], type: 6,
              tassels: [1, 0, 0, 0], tassel_length: 2, box: [0, 0, 1, 1]}], [5]),
              mergeRooms(3, [1, 3, 5]), mergeRooms(3, []),
              shortcutTasks([{room: 1, suction: 1, water: 16, times: 1, clean: 0, packed: 33, temp: 0}]),
              shortcutTasks([]), packed({route: 1, mop_water: 2, mop_effect: 1}), packed({route: null}),
              weekText("1000001"), weekText("0000000"), furnitureBody(3, [{id: 9, op: "remove", fixed: false}], [[9]]),
              furnitureBody(3, [{id: null, type: 22, x: 1, y: 2, op: "add"}], [[9]])];
    })()""")
    (ids, kept, body, box, w, h, no_carpet, carpet, merge, merge1, tasks, no_tasks, pk, pk0, week, once, rm,
     add) = out
    assert ids == [[0, False], [2, True], [3, False]]  # the deleted row is left out; type 27 is shown only
    assert kept is None  # nothing changed: nothing to send
    assert body == {"map_id": 3, "add": [{"type": 12, "x": 9, "y": 9}],
                    "move": [{"id": 0, "x": 100, "y": -50, "angle": 0}, {"id": 3, "x": 0, "y": 0, "angle": 0}],
                    "read": [[0], [1]]}  # ids index the rows read: the add-on refuses them if /9 changed since
    # rotate: angle -90, no w/h (the add-on swaps them)
    assert rm == {"map_id": 3, "remove": [9], "read": [[9]]}
    assert add == {"map_id": 3, "add": [{"type": 22, "x": 1, "y": 2}]}  # an add indexes nothing
    assert box == [-50, -200, 250, 100] and (w, h) == (600, 1400)
    assert no_carpet is None and carpet == {"map_id": 3, "add": [{"shape": "ellipse", "coords": [1, 2, 3, 4], "type": 6,
                                                                 "tassels": [1, 0, 0, 0], "tassel_length": 2}],
                                            "remove": [5]}
    assert merge == [3, 1, 5] and merge1 == [3]
    assert tasks == [[[1, 1, 16, 1, 0, 33, 0]]] and no_tasks is None
    assert pk == 1 | 2 << 4 | 1 << 8 and pk0 == 33
    assert week == "Sun Sat" and once == "once"


# ---------------------------------------------------------------- the page provider and /api/map

def b64(s):
    import base64
    return base64.b64encode(s.encode()).decode()


TAIL = {"ris": 2, "seg_inf": {"1": {"name": b64("Atelier"), "type": 0, "index": 0}, "2": {"type": 4, "index": 0},
                              "3": {"type": 4, "index": 1}},
        "delsr": [3], "vw": {"line": [[0, 0, 100, 0]], "rect": [[1, 2, 3, 4]], "mop": []}}


def frame(map_id, tail, x=10, y=20):
    return Frame(map_id, 5, ord("I"), x, y, 90, 40, 60, 180, 50, 3, 1, -100, -100, b"\x01\x02\x03",
                 json.dumps(tail).encode())


def saved_file(tmp_path, curr=7):
    f = tmp_path / "9"
    f.write_text(json.dumps({"curr_id": curr, "mapstr": [
        {"map": frames.encode(frame(7, TAIL)), "name": "Ground", "angle": 90},
        {"map": frames.encode(frame(8, {"seg_inf": {}})), "angle": 0}]}))
    return f


def ctx(cache=None):
    return SimpleNamespace(cache={k: (v, 0) for k, v in (cache or {}).items()})


def get_map(p, c=None):
    return asyncio.run(p.routes[("GET", "/api/map")][0](c or ctx(), SimpleNamespace(query={}), None))


def test_provider_shape():
    p = page.MapPage(lambda: None, lambda: None)
    assert p.poll == () and p.commands == {} and p.send_commands == {}
    assert p.configs(None) == () and p.states(None) == {}
    assert {k: cls for k, (_, cls) in p.routes.items()} == {
        ("GET", "/map"): "ingress", ("GET", "/map.css"): "ingress", ("GET", "/map.js"): "ingress",
        ("GET", "/api/map"): "ha", ("GET", "/api/map/image"): "ha", ("GET", "/api/map/path"): "ha",
        ("GET", "/api/map/clean"): "ha", ("GET", "/api/map/clean/photo"): "ha"}


def get_path(p, query=""):
    return asyncio.run(p.routes[("GET", "/api/map/path")][0](ctx(), SimpleNamespace(query=query), None))


def test_api_map_path_query(tmp_path):
    from test_forward import forward_at, frame
    assert get_path(page.MapPage(lambda: None, lambda: None))[0] == 404  # no forward wired
    f = forward_at(tmp_path)
    p = page.MapPage(lambda: None, lambda: None, forward=f)
    f._collect(frame({"tr": "S0,0L1,0L1,0"}))
    status, body, _ = get_path(p)
    assert status == 200 and body["n"] == 3 and len(body["points"]) == 3 and body["tracks"] == []
    status, body, _ = get_path(p, f"since=2&id={f.path_id}")
    assert body["from"] == 2 and body["points"] == [[2, 0, "s"]]
    class NoRobot:  # the route answers from what the add-on holds: any use of the context (robot calls) fails
        def __getattr__(self, name):
            raise AssertionError(f"route used ctx.{name}")
    assert asyncio.run(p.routes[("GET", "/api/map/path")][0](NoRobot(), SimpleNamespace(query=""), None))[0] == 200
    for bad in ("since=-1", "since=x&id=1", "since=1e9", "since=1&id=" + "a" * 5000):  # a bad cursor: everything
        assert get_path(p, bad)[1]["from"] == 0
    assert get_path(p)[1]["tracks"] == [] and get_path(p, "track=17")[0] == 404  # no history wired


def test_past_cleans_come_from_the_robots_history_maps(tmp_path):
    """A cleaning record (4.1) names its history map (piid 9): an I-frame whose tail holds that clean's tr."""
    from test_forward import forward_at
    from test_gallery import frame as gframe
    from mova_local import gallery
    store = Store(tmp_path)
    g = gallery.Gallery(store, lambda: None, False)
    p = page.MapPage(lambda: None, lambda: None, forward=forward_at(tmp_path / "f"), gallery=g)

    def record(t, name, minutes=30):
        store.append_event(4, 1, [{"piid": 8, "value": t}, {"piid": 2, "value": minutes}, {"piid": 3, "value": 25},
                                  {"piid": 13, "value": 1}, {"piid": 9, "value": name}], t=t + 60)

    def upload(name, tail):
        f = tmp_path / "uploads" / name
        f.parent.mkdir(parents=True, exist_ok=True)
        f.write_text(frames.encode(gframe(map_id=22, tail=tail)))
    record(1700000000, "ali_dreame/hist/a")
    upload("ali_dreame/hist/a", {"tr": "S0,0L100,0L0,100M0,200L50,0", "laser_obstacle": [[10.5, 20.5], [1, 2, 3]],
                                  "curid": 4})
    record(1700001000, "ali_dreame/hist/empty", minutes=0)
    upload("ali_dreame/hist/empty", {"tr": ""})
    record(1700002000, "ali_dreame/hist/locked,0123abcd")
    record(1700003000, "ali_dreame/hist/gone")
    assert get_path(p)[1]["tracks"] == [1700001000, 1700000000]  # newest first; encrypted and missing left out
    assert get_path(p)[1]["track_maps"] == [None, 4]  # the floor of each: tail curid, None when it does not say
    status, body, _ = get_path(p, "track=1700000000")
    assert status == 200 and body["id"] == "t1700000000" and body["k"] == 1
    assert body["points"] == [[0, 0, "S"], [100, 0], [100, 100], [0, 200, "M"], [50, 200]] and body["n"] == 5
    assert body["obstacles"] == [[10, 20, None], [1, 2, 3]]
    assert (body["start"], body["area"], body["minutes"], body["completed"]) == (1700000000, 25, 30, True)
    for start, reason in ((1700001000, "no path in its history map"), (1700002000, "encrypted"),
                          (1700003000, "not stored"), (1, "no such clean")):
        assert get_path(p, f"track={start}") == (404, {"available": False, "reason": reason}, {})


def get_clean(p, route="clean", query="", model=None):
    c = ctx()
    c.map = model
    return asyncio.run(p.routes["GET", f"/api/map/{route}"][0](c, SimpleNamespace(query=query), None))


def test_what_a_past_clean_found(tmp_path):
    """Objects, missed spots, dirt map and room settings from the history map; photos only from disk."""
    from test_forward import forward_at
    from test_gallery import frame as gframe
    from mova_local import gallery
    store, f = Store(tmp_path), forward_at(tmp_path / "f")
    p = page.MapPage(lambda: None, lambda: None, forward=f, gallery=gallery.Gallery(store, lambda: None, True))

    def row(x, kind, name):
        return [str(x), "20.0", str(kind), "0.9", "17.5", f"/data/record/ai_image/{name}.jpg", "7", "0.5", "0.5",
                "0.1", "0.1", "2", "0", "0", "0", "1", "0", "0"]
    decmap = frames.encode(dataclasses.replace(gframe(map_id=1, tail={"origin": [-100, -50]}), width=4, height=2,
                                               pixels=bytes([0, 1, 1, 2, 0, 0, 6, 0])))
    tail = {"tr": "S0,0L100,0", "curid": 6, "decmap": decmap, "ai_obstacle": [row(10, 158, "a"), row(30, 142, "b")],
            "area_clean_detail": [[3, 6, 300, -60, 1], [1, 11, 0, 0, 0], [2, 3, 0, 0, 0], "bad"]}
    (tmp_path / "uploads" / "data/record/ai_image").mkdir(parents=True)
    (tmp_path / "uploads" / "hist").write_text(frames.encode(gframe(map_id=1, tail=tail)))
    (tmp_path / "uploads" / "data/record/ai_image/a.jpg").write_bytes(b"\xff\xd8\xffpet")
    store.append_event(4, 1, [{"piid": 8, "value": 1700000000}, {"piid": 9, "value": "hist"}], t=1700000060)
    status, body, _ = get_clean(p, query="track=1700000000")
    assert status == 200 and body["start"] == 1700000000 and body["suction"] is None
    assert body["map_id"] == 6 and body["saved_maps"] == []
    assert [(o["n"], o["name"], o["confidence"], o["photo"]) for o in body["found"]] == \
        [(0, "pet", 90, True), (1, "obstacle", 90, False)]
    assert "ai_image" not in json.dumps(body)  # no robot file names
    assert [(m["room"], m["reason"], m["x"], m["y"]) for m in body["missed"]] == \
        [(3, "low_obstacle", 300, -60), (2, "door_or_threshold", None, None)]  # 11 is not a missed spot
    assert (body["dirt"]["x"], body["dirt"]["y"]) == (-100, -50)
    assert body["dirt"]["runs"] == [[0, 1, 3, 1], [0, 3, 4, 2], [1, 2, 3, 2]]  # the low two bits only
    ids = [o["id"] for o in body["found"]]
    assert len(set(ids)) == 2 and all(re.fullmatch("[0-9a-f]{16}", i) for i in ids)
    assert get_clean(p, "clean/photo", f"track=1700000000&id={ids[0]}")[1] == {"jpg_b64": "/9j/cGV0"}
    for q, reason in (("track=1700000000&id=0", "no photo"), ("track=1700000000", "no photo"),
                      (f"track=5&id={ids[0]}", "no such clean")):
        assert get_clean(p, "clean/photo", q) == (404, {"available": False, "reason": reason}, {})
    assert get_clean(p)[1]["found"] == []  # no live map yet


@pytest.mark.parametrize("tail, map_id", [({"curid": "3"}, 3), ({"curid": 5}, 5), ({"curid": 4}, 4),  # 4: no longer saved
                                          ({"curid": 0}, None), ({}, None)])
def test_a_past_clean_names_its_saved_map(tmp_path, tail, map_id):
    """The history map's own header id is a session counter (1 where the saved map is 3 on a MOVA V50): never served."""
    from test_forward import forward_at, saved_list
    from test_gallery import frame as gframe
    from mova_local import gallery
    store, saved = Store(tmp_path), tmp_path / "9"
    saved.write_bytes(saved_list(*(frames.encode(gframe(map_id=n)) for n in (3, 5)), "undecodable"))
    (tmp_path / "uploads").mkdir()
    (tmp_path / "uploads" / "hist").write_text(frames.encode(gframe(map_id=1, tail={"tr": "S0,0L100,0", **tail})))
    store.append_event(4, 1, [{"piid": 8, "value": 1700000000}, {"piid": 9, "value": "hist"}], t=1700000060)
    p = page.MapPage(lambda: saved, lambda: None, forward=forward_at(tmp_path),
                     gallery=gallery.Gallery(store, lambda: None, False))
    status, body, _ = get_path(p, "track=1700000000")
    assert status == 200 and body["points"] == [[0, 0, "S"], [100, 0]]
    assert (body["map_id"], body["saved_maps"]) == (map_id, [3, 5])


def test_api_map_without_a_saved_map(tmp_path):
    status, body, _ = get_map(page.MapPage(lambda: None, lambda: None))
    assert status == 200 and body["map"] is False and body["reason"] and body["destructive_enabled"] is False
    status, body, _ = asyncio.run(page.MapPage(lambda: None, lambda: None).routes[("GET", "/api/map/image")][0](
        ctx(), SimpleNamespace(query={}), None))
    assert status == 404 and body["ok"] is False


def test_api_map_geometry_of_the_selected_saved_map(tmp_path):
    f = saved_file(tmp_path)
    live = frame(7, {"suw": 0}, x=111, y=222)
    p = page.MapPage(lambda: f, lambda: live, lambda: True)
    status, body, _ = get_map(p, ctx({(3, 2): 0, (4, 1): 1}))  # not on the dock: the live pose
    assert status == 200 and body["map"] is True and body["destructive_enabled"] is True
    assert (body["map_id"], body["name"], body["rotation"]) == (7, "Ground", 90)
    assert body["maps"] == [{"map_id": 7, "name": "Ground", "selected": True},
                            {"map_id": 8, "name": "Map 8", "selected": False}]  # F5's confirm name rule
    assert {k: body[k] for k in ("left", "top", "grid", "width", "height")} == {
        "left": -100, "top": -100, "grid": 50, "width": 3, "height": 1}
    assert body["scale"] >= 1
    names = {r["id"]: (r["name"], r["hidden"]) for r in body["rooms"]}
    assert names == {1: ("Atelier", False), 2: ("Kitchen", False), 3: ("Kitchen 2", True)}
    room1 = next(r for r in body["rooms"] if r["id"] == 1)
    assert (room1["x0"], room1["y0"], room1["x1"], room1["y1"]) == (-100, -100, -50, -50)
    assert body["walls"] == [[0, 0, 100, 0]] and body["no_go"] == [[1, 2, 3, 4]] and body["no_mop"] == []
    assert body["carpets_found"] == [] and body["carpet"]["runs"] == []
    assert body["robot"] == {"x": 111, "y": 222, "a": 90} and body["charger"] == {"x": 40, "y": 60, "a": 180}
    assert body["live_frame_id"] == 5
    assert body["room_types"]["4"] == "Kitchen" and "0" not in body["room_types"]
    json.dumps(body)  # plain JSON


def test_api_map_of_another_floor(tmp_path):
    f = saved_file(tmp_path)
    live = frame(7, {"suw": 0}, x=111, y=222)
    p = page.MapPage(lambda: f, lambda: live)

    def of(query):
        return asyncio.run(p.routes[("GET", "/api/map")][0](ctx({(3, 2): 0, (4, 1): 1}), SimpleNamespace(query=query), None))
    status, body, _ = of("map=8")
    assert status == 200 and body["map"] is True and (body["map_id"], body["name"]) == (8, "Map 8")
    assert body["robot"] is None  # it is on map 7
    assert [m["map_id"] for m in body["maps"] if m["selected"]] == [7]
    assert of("map=7")[1] == of("")[1] and of("")[1]["robot"] == {"x": 111, "y": 222, "a": 90}
    status, body, _ = of("map=9")
    assert status == 200 and body["map"] is False and body["reason"] == "no saved map with that id" and body["maps"]
    assert of("map=x")[0] == 400 and of("map=-7")[0] == 400


def test_blocked_cells_are_plan_floor_the_robot_does_not_reach():
    from test_mapimg import GRID, LEFT, TOP, make_frame
    rows = ["..........",
            "...AAAAA..",
            "...Aaaaa..",
            "...Aa.aA..",  # a pillar inside the room
            "...AaaaA..",
            "...AAAAA..",
            ".........."]
    frame = make_frame(rows=rows, width=10, height=7)
    built = mapimg.build(frame)
    # the plan's wall runs 2 cells left of the reachable cells and 1 below them; the right wall is a few cm out
    x = lambda c: LEFT + c * GRID
    y = lambda c: TOP + c * GRID
    corners = [(x(1), y(1)), (x(8) + 10, y(1)), (x(8) + 10, y(7)), (x(1), y(7))]
    walls = [{"x0": a[0], "y0": a[1], "x1": b[0], "y1": b[1]} for a, b in zip(corners, corners[1:] + corners[:1])]
    b = page.blocked(built, {"rooms": [{"id": 4, "walls": walls}]})
    assert (b["grid"], b["left"], b["top"]) == (GRID, LEFT, TOP)
    assert b["runs"] == [[1, 1, 3], [2, 1, 3], [3, 1, 3], [3, 5, 6], [4, 1, 3], [5, 1, 3], [6, 1, 8]]
    assert page.blocked(built, None) is None


def test_a_c_tail_with_borders_in_bit_7_reads_as_a():
    """observed on a MOVA S70: a saved map whose tail picks C but whose bit 7 traces the room outlines (layout A)."""
    from test_mapimg import ROWS, encode_cell, make_frame
    patch = {(2, 2), (3, 2)}
    px = bytes(encode_cell(ch, "A", carpet=(x, y) in patch) for y, row in enumerate(ROWS) for x, ch in enumerate(row))
    frame = make_frame("A", tail={"saveMapId": 1}, px=px)
    assert mapimg.layout_for({"saveMapId": 1}) == "C" and mapimg.layout_for({"saveMapId": 1}, frame) == "A"
    built = mapimg.build(frame)
    assert built.layout == "A" and page.cell_runs(built, mapimg.carpet_cells(frame, "A"))["runs"] == [[2, 2, 4]]
    c = make_frame("C")  # a real C map (borders in bits 5-6, carpet in bit 7) stays C
    assert mapimg.layout_for({"saveMapId": 1}, c) == "C"


@pytest.mark.parametrize("layout", ["A", "B", "C"])
def test_carpet_cells_of_each_layout(layout):
    from test_mapimg import ROWS, encode_cell, make_frame
    patch = {(2, 1), (3, 1), (2, 2), (3, 2)}  # inside room A
    px = bytes(encode_cell(ch, layout, carpet=(x, y) in patch) for y, row in enumerate(ROWS) for x, ch in enumerate(row))
    frame = make_frame(layout, px=px)
    built = mapimg.build(frame, layout)
    assert page.cell_runs(built, mapimg.carpet_cells(frame, layout))["runs"] == [[1, 2, 4], [2, 2, 4]]
    assert mapimg.carpet_cells(make_frame(layout, px=bytes(encode_cell(ch, layout) for row in ROWS for ch in row)),
                               layout).count(1) == 0
    assert 1 not in bytes(mapimg._carpet(p, layout) for p in (0, encode_cell("#", layout)))  # outside, wall: no carpet


def test_api_map_on_the_dock_shows_the_robot_on_the_charger(tmp_path):
    f = saved_file(tmp_path)
    _, body, _ = get_map(page.MapPage(lambda: f, lambda: None), ctx({(3, 2): 1, (4, 1): 13}))
    assert body["robot"] == body["charger"] and body["live_frame_id"] is None


def test_api_map_with_no_selected_map_and_bad_file(tmp_path):
    f = saved_file(tmp_path, curr=99)
    _, body, _ = get_map(page.MapPage(lambda: f, lambda: None))
    assert body["map"] is False and "select" in body["reason"]
    assert [m["map_id"] for m in body["maps"]] == [7, 8]
    f.write_text("not json")
    _, body, _ = get_map(page.MapPage(lambda: f, lambda: None))
    assert body["map"] is False


def test_api_map_says_why_a_saved_map_cannot_be_read_and_logs_it_once(tmp_path, monkeypatch, caplog):
    def broken(frame):
        raise AttributeError("'list' object has no attribute 'get'")
    f = saved_file(tmp_path)
    p = page.MapPage(lambda: f, lambda: None)
    before = get_map(p)[1]["version"]
    monkeypatch.setattr(page.mapdata, "from_frame", broken)
    f.write_text(f.read_text() + " ")  # the robot uploads /9 again
    for _ in range(2):
        body = get_map(p)[1]
        assert body["map"] is False and "cannot be read (AttributeError)" in body["reason"]  # not "no saved map yet" (#49)
    assert len([r for r in caplog.records if r.exc_info]) == 1
    assert body["version"] not in (None, before)  # the page sees that a new upload landed
    f.unlink()
    body = get_map(p)[1]
    assert "no saved map list yet" in body["reason"] and body["version"] is None


def test_image_is_the_png_of_the_same_build(tmp_path):
    f = saved_file(tmp_path)
    p = page.MapPage(lambda: f, lambda: None)
    status, data, headers = asyncio.run(p.routes[("GET", "/api/map/image")][0](ctx(), SimpleNamespace(query={}),
                                                                              None))
    assert status == 200 and data.startswith(b"\x89PNG") and headers["Content-Type"] == "image/png"
    _, body, _ = get_map(p)
    w, h = int.from_bytes(data[16:20], "big"), int.from_bytes(data[20:24], "big")
    assert (w, h) == (body["width"] * body["scale"], body["height"] * body["scale"])


def test_served_under_the_ingress_prefix_to_ingress_only(monkeypatch, tmp_path):
    f = saved_file(tmp_path)

    async def go():
        prov = page.MapPage(lambda: f, lambda: None)
        server = await web.serve("127.0.0.1", 0, lambda: {}, ctx=SimpleNamespace(providers=[prov], cache={}))
        port = server.sockets[0].getsockname()[1]
        try:
            denied = await http_request(port, "GET", "/api/hassio_ingress/tok/map.js", tls=False)
            data = await http_request(port, "GET", "/api/hassio_ingress/tok/api/map", tls=False)  # loopback = ha
            monkeypatch.setattr(web, "INGRESS_PEERS", {"127.0.0.1"})  # the test client stands in for the proxy
            got = {p: await http_request(port, "GET", "/api/hassio_ingress/tok" + p, tls=False)
                   for p in ("/map", "/map.css", "/map.js")}
        finally:
            await httpd.stop(server)
        return denied, data, got
    denied, data, got = asyncio.run(go())
    assert denied[0] == 403 and data[0] == 200 and json.loads(data[2])["map_id"] == 7
    assert got["/map"][2] == HTML.encode() and got["/map.css"][2] == CSS.encode() and got["/map.js"][2] == JS.encode()
    assert {p: r[1]["content-type"] for p, r in got.items()} == {
        "/map": "text/html; charset=utf-8", "/map.css": "text/css; charset=utf-8",
        "/map.js": "text/javascript; charset=utf-8"}
    for _, headers, _ in got.values():
        assert headers["cache-control"] == "no-store" and headers["x-content-type-options"] == "nosniff"
        assert "default-src 'self'" in headers["content-security-policy"]


# ---------------------------------------------------------------- phase 3: raw items of every full-list kind

P3_TAIL = {"ris": 2, "seg_inf": {"1": {"type": 4, "index": 0}},
           "vw": {"line": [[0, 0, 100, 0]], "rect": [[30, 40, 10, 20, 15], "not an item"], "mop": [],
                  "addcpt": [[0, 0, 200, 100, 3, 0, 6, 0, 1, 0, 1, 0, 2], [500, 500, 100, 50, 4, 1, 5, 0, 0, 0, 0, 0, 0]],
                  "nocpt": [], "cliff": [[1, 1, 2, 2]]},
           "vws": {"vwsl": [[0, 0, 0, 100, 1]], "npthrsd": [], "ramp": [[10, 10, 0, 0, 90]], "pthrsd": [[5, 5, 6, 6]]},
           "curtain": {"line": [[1, 2, 3, 4]]},
           "sneak_areas": [{"id": 1, "type": 1, "hide": 0, "roi": [0, 0, 100, 0, 100, 50, 0, 50]},
                           {"id": 2, "type": 0, "hide": 2, "roi": [0, 0, 9, 0, 9, 9]}],
           "carpetcleanset": [[1, 3, 2, 0]]}


def p3_file(tmp_path, tail=P3_TAIL):
    f = tmp_path / "9"
    f.write_text(json.dumps({"curr_id": 7, "mapstr": [{"map": frames.encode(frame(7, tail)), "name": "Ground"}]}))
    return f


def test_api_map_lists_every_item_verbatim_with_a_box(tmp_path):
    _, body, _ = get_map(page.MapPage(lambda: p3_file(tmp_path), lambda: None))
    lists = body["lists"]
    assert lists["walls"] == [{"box": [0, 0, 100, 0], "raw": [0, 0, 100, 0]}]  # a line keeps its direction
    # a rect shows sorted corners, keeps its angle in raw, and an item mapdata cannot read is still listed
    assert lists["no_go"] == [{"box": [10, 20, 30, 40], "raw": [30, 40, 10, 20, 15]}, {"box": None, "raw": "not an item"}]
    assert lists["no_mop"] == []
    assert lists["passable"] == [{"box": [0, 0, 0, 100], "raw": [0, 0, 0, 100, 1]}]
    assert lists["impassable"] == [] and lists["ramps"] == [{"box": [0, 0, 10, 10], "raw": [10, 10, 0, 0, 90]}]
    assert lists["curtains"] == [{"box": [1, 2, 3, 4], "raw": [1, 2, 3, 4]}]
    # low-lying: the drawn quads as asa holds them (the detected area the user hid is not drawn)
    assert lists["low_lying"] == [{"box": [0, 0, 100, 50], "raw": [0, 0, 100, 0, 100, 50, 0, 50]}]
    assert body["carpets"] == [
        {"id": 3, "shape": 0, "type": 6, "box": [0, 0, 200, 100], "raw": P3_TAIL["vw"]["addcpt"][0]},
        {"id": 4, "shape": 1, "type": 5, "box": [400, 450, 600, 550], "raw": P3_TAIL["vw"]["addcpt"][1]}]
    assert body["carpet_cleanset"] == [[1, 3, 2, 0]]
    assert body.get("furniture") is None  # no funiture_info (or no key before slice F): the page hides the section
    json.dumps(body)


def test_api_map_lists_of_a_map_without_the_keys(tmp_path):
    _, body, _ = get_map(page.MapPage(lambda: saved_file(tmp_path), lambda: None))
    assert body["lists"]["walls"] == [{"box": [0, 0, 100, 0], "raw": [0, 0, 100, 0]}]
    # absent keys are "nothing set": editable, empty
    assert {k: body["lists"][k] for k in ("passable", "impassable", "ramps", "curtains", "low_lying")} == dict.fromkeys(
        ("passable", "impassable", "ramps", "curtains", "low_lying"), [])
    assert body["carpets"] is None and body["carpet_cleanset"] is None


def test_lists_are_none_when_the_current_value_is_unknown():
    from mova_local import mapdata
    assert set(page.lists(mapdata.decode("not a tail")).values()) == {None}
    odd = page.lists(mapdata.decode({"ct": {"x": 1}, "sneak_areas": [{"id": 1, "roi": [0, 0, 1, 1, 2, 2], "type": 7}]}))
    assert odd["curtains"] is None and odd["low_lying"] is None and odd["walls"] == []


def test_carpet_cleanset_falls_back_to_the_live_frame_of_the_same_map(tmp_path):
    tail = {k: v for k, v in P3_TAIL.items() if k != "carpetcleanset"}
    f = p3_file(tmp_path, tail)
    live = frame(2, {"curid": "7", "carpetcleanset": [[0, 9, 6, -1]]})  # header id: a session counter
    assert get_map(page.MapPage(lambda: f, lambda: live))[1]["carpet_cleanset"] == [[0, 9, 6, -1]]
    other = frame(7, {"curid": 8, "carpetcleanset": [[0, 9, 6, -1]]})
    assert get_map(page.MapPage(lambda: f, lambda: other))[1]["carpet_cleanset"] is None


def test_furniture_is_passed_when_the_model_has_the_key(tmp_path, monkeypatch):
    from mova_local import mapdata
    item = {"id": 0, "type": 2, "name": "Double bed", "room": 1, "w": 1500, "h": 2000, "x": 0, "y": 0, "angle": 0,
            "scale": 1, "edit_type": 0, "hidden": 0, "x0": -750, "y0": -1000, "x1": 750, "y1": 1000,
            "raw": [0, 2, 1, 1500, 2000, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0]}  # slice F's item shape
    real = mapdata.from_frame
    monkeypatch.setattr(mapdata, "from_frame", lambda fr: {**real(fr), "furniture": [item]})
    assert get_map(page.MapPage(lambda: p3_file(tmp_path), lambda: None))[1]["furniture"] == [item]


def test_api_map_passes_the_floor_plan(tmp_path):
    from test_mapedit_walls import WALLS_INFO
    body = get_map(page.MapPage(lambda: p3_file(tmp_path, {**P3_TAIL, "walls_info": WALLS_INFO}), lambda: None))[1]
    fp = body["floor_plan"]
    assert [r["id"] for r in fp["rooms"]] == [1, 2, 3] and fp["doors"][0]["orig"] == [3000, 800, 3000, 1600]
    json.dumps(body)
    assert get_map(page.MapPage(lambda: p3_file(tmp_path), lambda: None))[1]["floor_plan"] is None  # section hidden


def test_wall_list_and_move_body_in_node(tmp_path):
    out = run_js(tmp_path, """(() => {
      const seg = (o, now) => ({x0: now[0], y0: now[1], x1: now[2], y1: now[3], orig: o});
      const fp = {rooms: [{id: 1, walls: [seg([0, 0, 0, 100], [50, 0, 50, 100]), seg([0, 100, 90, 100], [50, 100, 90, 100]),
                                          seg([90, 100, 0, 0], [90, 100, 50, 0])]},
                          {id: 2, walls: [seg([5, 5, 5, 9], [5, 5, 5, 9])]}], doors: []};
      const walls = fpWalls(fp, new Set([2]));
      return [walls.map(w => [w.key, w.n, w.vertical, w.pos, w.stored]), wallMoveBody(7, walls[0], 150),
              fpWalls(null, new Set()).length];
    })()""")
    walls, body, none = out
    # room 2 is hidden; the slanted wall cannot move; pos is where the wall is now, stored where it was drawn
    assert walls == [["1:0", 1, True, 50, 0], ["1:1", 2, False, 100, 100]]
    assert body == {"map_id": 7, "room": 1, "wall": [0, 0, 0, 100], "position": 150} and none == 0


def test_schedule_form_and_body_in_node(tmp_path):
    # decoded entries as GET /api/schedules gives them (extras.decode of the EXTRAS §3.4 vectors and live forms)
    house = extras.decode("1-1-08:30-0111110-1-0-20-297795617-0")
    rooms_ = extras.decode("2-0-07:00-0000000-0-7-0-0-" + str(extras.pack(
        dict(room=5, times=1, route=1, suction=1, clean_type=2, mop_effect=3, water=20), extras.ROOM)) + "," + str(
        extras.pack(dict(room=3, times=2, route=4, suction=3, clean_type=0, mop_effect=3, water=1), extras.ROOM)))
    quick = extras.decode(extras.encode_shortcut(4, "18:45", [0, 6], True, 33, 7))
    zones = extras.decode("4-1-07:00-1111111-1-0-0-0-D:[[-100,200,300,400]]")
    odd = extras.decode("5-3-08:30-0111110-1-0-20-297795617-0")  # enable 3: invalid, never edited
    names = {5: "Kitchen"}
    out = run_js(tmp_path, f"""(() => {{
      const e = {json.dumps([house, rooms_, quick, zones, odd])}, f = e.map(scheduleForm);
      return {{forms: f, bodies: f.slice(0, 3).map(scheduleBody),
               fresh: scheduleBody({{id: null, kind: "house", time: "06:00", days: [5, 1], enabled: false,
                                     suction: 0, route: 2, water: 16, clean_type: 3, times: 2}}),
               text: e.map(d => scheduleText(d, id => ({json.dumps(names)})[id] || null, id => id === 33 ? "Evening" : null))}};
    }})()""")
    f_house, f_rooms, f_quick, f_zones, f_odd = out["forms"]
    assert f_zones is None and f_odd is None  # listed, never edited here
    b_house, b_rooms, b_quick = out["bodies"]
    assert b_house == {"time": "08:30", "days": [1, 2, 3, 4, 5], "enabled": True, "kind": "house", "id": 1,
                       "suction": 1, "route": 1, "water": 20, "clean_type": 2, "times": 1}
    # the body of an unchanged entry encodes back to the same entry string
    assert extras.encode(**{k: v for k, v in b_house.items() if k != "kind"}) == "1-1-08:30-0111110-1-0-20-297795617-0"
    assert b_rooms == {"time": "07:00", "days": [], "enabled": False, "kind": "rooms", "id": 2, "rooms": [
        {"room": 5, "times": 1, "route": 1, "suction": 1, "clean_type": 2, "water": 20},
        {"room": 3, "times": 2, "route": 4, "suction": 3, "clean_type": 0, "water": 1}]}
    assert extras.encode_rooms(**{k: v for k, v in b_rooms.items() if k != "kind"}, map_id=7) == \
        "2-0-07:00-0000000-0-7-0-0-" + ",".join(str(extras.pack({**r, "mop_effect": 3}, extras.ROOM)) for r in b_rooms["rooms"])
    assert b_quick == {"time": "18:45", "days": [0, 6], "enabled": True, "kind": "shortcut", "id": 4, "shortcut": 33}
    assert out["fresh"] == {"time": "06:00", "days": [1, 5], "enabled": False, "kind": "house", "suction": 0,
                            "route": 2, "water": 16, "clean_type": 3, "times": 2}  # no id: a new entry, days sorted
    assert out["text"][:4] == ["08:30, Mon Tue Wed Thu Fri, Whole house: Standard, vacuum and mop, 1 pass, on",
                               "07:00, once, Rooms: Kitchen, room 3, off",
                               "18:45, Sun Sat, Shortcut: Evening, on",
                               "07:00, Sun Mon Tue Wed Thu Fri Sat, Zones: 1, on"]


def test_schedule_form_keeps_numbers_without_a_name_in_node(tmp_path):
    entry = extras.decode("1-1-08:30-0000000-0-0-84-" + str(extras.pack({"route": 9, "custom": 7, "suction": 5}, extras.MOP)) + "-0")
    out = run_js(tmp_path, f"scheduleForm({json.dumps(entry)})")
    assert (out["route"], out["clean_type"], out["suction"], out["water"]) == (9, 7, 5, 84 & 63)
