"""Plain Docker (docs/DOCKER.md) and Dreame helpers: no Supervisor means loopback-only trust, E13 can be turned off,
and the robot check names the vendor's usual broker port."""
import asyncio
import json
import signal

import pytest
from test_main import fakes, wcfg  # noqa: F401  (fixture)

from mova_local import __main__ as entry
from mova_local import preflight as pf
from mova_local import say
from mova_local import web
from mova_local.config import load

TOKEN = "a" * 40
SUPERVISOR_SETS = ({"172.30.32.2"}, {"127.0.0.1", "::1", "172.30.32.1", "172.30.32.2"})


@pytest.fixture
def peer_sets(monkeypatch):
    """Copies, so the in-place change never leaks into other tests."""
    ingress, extras = (set(s) for s in SUPERVISOR_SETS)
    monkeypatch.setattr(web, "INGRESS_PEERS", ingress)
    monkeypatch.setattr(web, "EXTRAS_PEERS", extras)
    return ingress, extras


@pytest.mark.parametrize("standalone", [False, True])
def test_without_supervisor_drops_the_supervisor_network(peer_sets, standalone):
    ingress, extras = peer_sets
    assert web.peer_allowed("172.30.32.2", "ingress") and web.peer_allowed("172.30.32.1", "ha")  # positive control
    web.without_supervisor(standalone)
    for peer in ("172.30.32.1", "172.30.32.2", "::ffff:172.30.32.2", "192.168.1.20"):
        assert not web.peer_allowed(peer, "ingress") and not web.peer_allowed(peer, "ha")
    assert extras == {"127.0.0.1", "::1"} and web.peer_allowed("::1", "ha")
    # M1: a missing token alone never makes loopback `ingress`; only the root Dockerfile's flag does
    assert ingress == ({"127.0.0.1", "::1"} if standalone else set())
    assert web.peer_allowed("127.0.0.1", "ingress") is standalone and web.STANDALONE is standalone


@pytest.mark.parametrize("headers, ok", [
    ({"host": "127.0.0.1:8099"}, True),
    ({"host": "localhost:9000", "origin": "http://localhost:9000", "sec-fetch-site": "same-origin"}, True),
    ({"host": "[::1]:8099", "sec-fetch-site": "none"}, True),
    ({}, False),
    ({"host": "evil.example:8099"}, False),  # DNS rebinding
    ({"host": "127.0.0.1.evil.example"}, False),
    ({"host": "127.0.0.1:8099", "sec-fetch-site": "cross-site"}, False),  # <img> from another page
    ({"host": "127.0.0.1:8099", "origin": "http://evil.example"}, False),
    ({"host": "127.0.0.1:8099", "origin": "null"}, False),
])
def test_browser_local(headers, ok):
    assert web.browser_local(headers) is ok


def test_supervisor_gateway_bound_only_with_a_token(monkeypatch):
    monkeypatch.setattr(entry.preflight, "is_local", lambda ip: True)  # a Docker bridge holding 172.30.32.1
    monkeypatch.delenv("SUPERVISOR_TOKEN", raising=False)
    assert entry.binds(wcfg(), None)["web"] == ["127.0.0.1"]
    monkeypatch.setenv("SUPERVISOR_TOKEN", TOKEN)
    assert entry.binds(wcfg(), None)["web"] == ["127.0.0.1", web.SUPERVISOR_GATEWAY]


def _real_start(monkeypatch, tmp_path, token, standalone, check, **cfg):
    """start() on its real path (host None) with every listener on loopback; check(app) runs while it is up."""
    monkeypatch.delenv("SUPERVISOR_TOKEN", raising=False)
    monkeypatch.delenv("MOVA_LOCAL_STANDALONE", raising=False)
    if token:
        monkeypatch.setenv("SUPERVISOR_TOKEN", token)
    if standalone:
        monkeypatch.setenv("MOVA_LOCAL_STANDALONE", "1")
    monkeypatch.setattr(entry, "binds", lambda cfg, host: dict.fromkeys(
        ("broker", "api", "uploads", "web", "hub_mqtt", "dns"), "127.0.0.1"))
    monkeypatch.setattr(entry, "supervisor_get", lambda path: asyncio.sleep(0, None))

    async def go():
        app = await entry.start(wcfg(**cfg), tmp_path, None)
        try:
            await check(app)
        finally:
            await entry.stop(app)
    asyncio.run(go())


@pytest.mark.parametrize("token, standalone, ingress", [(None, False, set()), (None, True, {"127.0.0.1", "::1"}),
                                                         (TOKEN, True, {"172.30.32.2"})])
def test_start_trust_by_token_and_flag(tmp_path, fakes, monkeypatch, peer_sets, token, standalone, ingress):  # noqa: F811
    async def check(app):
        pass
    _real_start(monkeypatch, tmp_path, token, standalone, check)
    assert peer_sets[0] == ingress
    assert ("172.30.32.1" in peer_sets[1]) is bool(token)
    assert web.STANDALONE is (standalone and not token)


def test_standalone_page_refuses_a_foreign_host(tmp_path, fakes, monkeypatch, peer_sets):  # noqa: F811
    """The audit's probe: a rebound name or a cross-site request never reaches a route; loopback Host does."""
    from conftest import http_request

    async def check(app):
        port = app.web.sockets[0].getsockname()[1]

        async def status(method, path, **headers):
            return (await http_request(port, method, path, b"{}" if method == "POST" else b"",
                                       {"Host": f"127.0.0.1:{port}", **headers}, tls=False))[0]
        assert await status("GET", "/api/state") == 200  # positive control
        assert await status("GET", "/api/state", Host=f"localhost:{port}") == 200
        assert await status("GET", "/api/state", Host="evil.example") == 403
        assert await status("POST", "/api/command", Host="evil.example:18999",
                            **{"Content-Type": "application/json"}) == 403
        assert await status("GET", "/api/live/index.m3u8", **{"Sec-Fetch-Site": "cross-site"}) == 403
        assert await status("GET", "/api/state", Origin="http://evil.example") == 403
    _real_start(monkeypatch, tmp_path, None, True, check)


def test_options_defaults_and_vendor_port(tmp_path):
    p = tmp_path / "options.json"
    p.write_text("{}")
    cfg = load(str(p))
    assert cfg.entity_id_check is True and cfg.vendor_broker_port == 19974
    p.write_text(json.dumps({"vendor": "dreame", "entity_id_check": False}))
    cfg = load(str(p))
    assert cfg.entity_id_check is False and cfg.vendor_broker_port == 19973 and cfg.manufacturer == "Dreame"


@pytest.mark.parametrize("example", ["options.example.json", "options.dreame.example.json"])
def test_docker_examples_load(example):
    from pathlib import Path
    cfg = load(str(Path(__file__).parent.parent / "docker" / example))
    assert cfg.entity_id_check is False and cfg.tls_cert_file == "/ssl/chain.pem"
    if "dreame" in example:
        assert cfg.broker_port == cfg.vendor_broker_port == 19973


class _Stats:
    tcp_accepted = tls_failed = 0
    robot_connected = False


@pytest.mark.parametrize("broker_port, vendor_port, hint", [(19974, 19973, True), (19973, 19973, False),
                                                             (19974, 0, False)])
def test_robot_hint_names_the_vendor_port(broker_port, vendor_port, hint):
    r = asyncio.run(pf.check_robot(_Stats(), broker_port=broker_port, vendor_port=vendor_port))
    assert r.outcome == "no_connection" and str(broker_port) in r.message
    assert ("seen so far dial 19973" in r.message) is hint


def test_entity_id_check_off_is_reported_as_skipped():
    async def owner():
        raise AssertionError("must not be asked")
    for check, outcome in ((False, "skipped"), (True, "check_failed")):
        ctx = pf.Context(entity_owner=None if check else owner, entity_id_check=check)
        results = asyncio.run(pf.run_all(ctx))
        r = next(r for r in results if r.id == "entity_ids")
        assert r.outcome == outcome and r.ok is (not check)


@pytest.mark.parametrize("check", [False, True])
def test_entity_id_check_off_publishes_real_ids(tls_files, tmp_path, monkeypatch, check):
    from test_discovery import ha_ctx
    from test_discovery_all import P, by_entity
    from mova_local import discovery
    monkeypatch.setattr(discovery, "interlock", lambda *a: asyncio.sleep(0, False))  # HA unreachable: E13 holds

    async def go():
        async with ha_ctx(tls_files, tmp_path, device_name="MOVA V50", discovery_set="all",
                          entity_id_check=check) as (ha, _):
            if check:
                await asyncio.sleep(1.0)
                assert f"sensor.{P}_state" not in by_entity(ha)  # control: the check still holds the ids
            else:
                await ha.until(lambda: f"sensor.{P}_state" in by_entity(ha))
    asyncio.run(go())


# ---- #11: Home Assistant's API without the Supervisor (ha_url, ha_token) -------------------------------------------

HA_TOKEN = "eyJ0" + "b" * 60


@pytest.mark.parametrize("url", ["http://127.0.0.1:8123", "http://[::1]:8123", "http://127.0.0.1:65535"])
def test_ha_url_on_loopback_is_used(url):
    assert say.use_home_assistant(url, HA_TOKEN) is None
    assert say.HA == url and say.HA_WS == "ws" + url[4:] + "/api/websocket" and say.ha_token() == HA_TOKEN


@pytest.mark.parametrize("url, token", [
    ("http://192.168.1.5:8123", HA_TOKEN),  # the token would cross the network in plain HTTP
    ("https://127.0.0.1:8123", HA_TOKEN), ("http://127.0.0.1:8123/", HA_TOKEN), ("http://127.0.0.1", HA_TOKEN),
    ("http://u@127.0.0.1:8123", HA_TOKEN), ("http://127.0.0.1.evil.com:8123", HA_TOKEN),
    ("http://localhost:8123", HA_TOKEN),  # musl may resolve it through DNS
    ("http://127.0.0.1:0", HA_TOKEN), ("http://127.0.0.1:65536", HA_TOKEN), ("http://127.0.0.1:99999", HA_TOKEN),
    ("http://127.0.0.1:8123", ""), ("http://127.0.0.1:8123", "a b"), ("http://127.0.0.1:8123", "a\r\nX: y"),
])
def test_ha_url_or_token_refused(url, token):
    before = (say.HA, say.HA_WS)
    assert say.use_home_assistant(url, token)
    assert (say.HA, say.HA_WS) == before and say._direct_token is None


def test_ha_token_order(monkeypatch):
    monkeypatch.delenv("SUPERVISOR_TOKEN", raising=False)
    assert say.ha_token() is None
    monkeypatch.setenv("SUPERVISOR_TOKEN", TOKEN)
    assert say.ha_token() == TOKEN
    monkeypatch.delenv("SUPERVISOR_TOKEN")
    say.use_home_assistant("http://127.0.0.1:8123", HA_TOKEN)
    assert say.ha_token() == HA_TOKEN


def test_time_zone_through_ha_url(monkeypatch):
    from test_settings import TZ, FakeCtx, route

    from mova_local import settings as st
    seen = []

    async def fetch(method, url, body=b"", headers=None):
        seen.append((method, url, headers))
        return 200, b'{"time_zone":"Europe/Brussels"}'
    monkeypatch.setattr(say, "fetch", fetch)
    monkeypatch.delenv("SUPERVISOR_TOKEN", raising=False)
    ctx = FakeCtx({})
    assert route(st.Settings(), ctx, TZ, {})[0] == 503  # control: no token at all
    say.use_home_assistant("http://127.0.0.1:8123", HA_TOKEN)
    status, body, _ = route(st.Settings(), ctx, TZ, {})
    assert status == 200 and body["tz"] == "Europe/Brussels"
    assert seen == [("GET", "http://127.0.0.1:8123/api/config", {"Authorization": f"Bearer {HA_TOKEN}"})]


def test_id_check_through_ha_url(monkeypatch):
    from mova_local import discovery, hass_ws
    calls = []

    async def call(url, token, message):
        calls.append((url, token))
        return {"success": False, "error": {"code": "not_found"}}
    monkeypatch.setattr(hass_ws, "call", call)
    monkeypatch.delenv("SUPERVISOR_TOKEN", raising=False)
    assert asyncio.run(discovery.interlock("robot", "1")) is False and calls == []  # control: fails closed
    say.use_home_assistant("http://127.0.0.1:8123", HA_TOKEN)
    assert asyncio.run(discovery.interlock("robot", "1")) is True
    assert calls == [("ws://127.0.0.1:8123/api/websocket", HA_TOKEN)]


@pytest.mark.parametrize("token, url, used", [
    (None, "http://127.0.0.1:8123", True),
    (None, "http://10.0.0.2:8123", False),  # refused: logged, the Supervisor URLs stay
    (TOKEN, "http://127.0.0.1:8123", False),  # the Supervisor wins
])
def test_start_applies_ha_url_only_without_supervisor(tmp_path, fakes, monkeypatch, peer_sets, caplog,  # noqa: F811
                                                      token, url, used):
    async def check(app):
        pass
    with caplog.at_level("INFO"):
        _real_start(monkeypatch, tmp_path, token, True, check, ha_url=url, ha_token=HA_TOKEN)
    assert (say.HA == url) is used and (say._direct_token == HA_TOKEN) is used
    assert HA_TOKEN not in caplog.text


def test_restart_in_plain_docker(monkeypatch):
    """Without a Supervisor the process ends itself, and the container's restart policy starts it again."""
    sent = []
    monkeypatch.setattr(entry, "RESTART_DELAY", 0)
    monkeypatch.setattr(entry.os, "kill", lambda pid, sig: sent.append((pid, sig)))
    monkeypatch.delenv("SUPERVISOR_TOKEN", raising=False)

    async def ask():
        status = (await entry.SetupRoutes(None)._restart(None, None, {}))[0]
        await asyncio.sleep(0.01)
        return status
    monkeypatch.delenv("MOVA_LOCAL_STANDALONE", raising=False)
    assert (asyncio.run(ask()), sent) == (503, [])
    monkeypatch.setenv("MOVA_LOCAL_STANDALONE", "1")
    assert (asyncio.run(ask()), sent) == (200, [(entry.os.getpid(), signal.SIGTERM)])
