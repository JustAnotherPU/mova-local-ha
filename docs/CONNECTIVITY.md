# Connectivity hosts observed

> Captured on one r9419h (EU), firmware 4.3.9_3909, 2026; see #2.

## Robot — r9419h

- `10000.mt.eu.iot.dreame.tech` → `47.91.92.111`, TCP 19973 — MQTT; TCP+TLS 1.2, no SNI; idle ~106 kB up /
  ~86 kB down in 15 min, ~1.49 MB up / ~0.76 MB down while cleaning [observed].
- `dreame-eu.iot.dreame.tech` → `47.254.187.29`, TCP 443 — HTTPS upload/map host; ~30 short connections,
  ~208 kB up / ~187 kB down while cleaning; idle ~60 kB / ~24 kB. The robot re-resolves this name constantly
  (47 A/AAAA queries in a 15-minute capture) [observed].
- `8.209.85.214`, TCP 15540 — 6 SYNs, never answered; unexplained, no add-on feature depends on it. Safe to
  drop [observed].
- `www.google.com`, TCP 443 — connectivity check; also queried in DNS. Do not NXDOMAIN or refuse this name on
  a resolver the robot uses — a resolver that does can look like "no internet" to the robot [observed].
- `time.izatcloud.net` → `44.251.244.39`, UDP 123 — Qualcomm IZat/xtra NTP; a Qualcomm SDK default, not a
  Dreame endpoint. Time-only; blocking it costs nothing [observed].
- The router (the DNS server from DHCP), UDP 53 — asked first [observed].
- `114.114.114.114`, UDP 53 — Chinese public resolver; the robot retries here when the router is slow,
  which is how `dreame-eu.iot.dreame.tech` can leak its real address around a local override [observed].
- `8.8.8.8`, UDP 53 — asked once for `10000.mt.eu.iot.dreame.tech`; not the steady-state resolver [observed].
- No destination in Chinese IP space was seen from the robot; the three Dreame peers are Alibaba Cloud
  Frankfurt [observed].

## Phone / vendor app (not the robot)

Only the phone-side hosts relevant to the add-on are kept; the capture also saw app-only camera-SDK, IoT
and licence hosts that no add-on feature uses, so they are omitted.

- `awsde0.fds.api.xiaomi.com` → `18.199.255.209` — Xiaomi FDS (AWS Frankfurt), the voice-pack
  catalogue/corpus host; this is the `serverCode: awsde0` host from the vendor plugin [observed, phone].
- `cnbj2.fds.api.xiaomi.com` → `125.35.234.142` — Xiaomi FDS Beijing; the vendor app's OTA list fetch
  [observed, phone].

## Other Dreame models in issue #2 (comparison only — not r9419h)

- `223.5.5.5`, `223.6.6.6`, `8.8.8.8` — external resolvers an X50-class robot tries, with fallback to the
  local resolver [issue #2].
- `10000.mt.us.iot.dreame.tech:19973`, `logserversavedata-us.oss-us-west-1.aliyuncs.com:443`,
  `autotest.dreame.tech:443`, `nlp-backend.dreame.tech:443` — US-region peers listed for the X50
  [issue #2].
- `ap-singapore.gateway.iotvideo.tencentcs.com:443` — Tencent video gateway an X50 needed reachable to
  initiate a stream while keeping the media local [issue #2].
- `iot-auth-global.aliyuncs.com`, `<productKey>.iot-as-mqtt.<region>.aliyuncs.com:443` — Ali licence/init
  path; tried on an X50 and an r2338a (the latter did not transfer) [issue #2].

## What this means for a local install

- **A local DNS override is not sufficient by itself.** The robot asks `114.114.114.114` and `8.8.8.8`
  directly when the router is slow. To keep it local, redirect (DNAT) the robot's UDP 53 egress to the
  local resolver rather than blocking it; a block that leaves the robot without answers is the failure
  `addon/README.md` warns about [inferred]. Otherwise it can obtain the real
  `dreame-eu.iot.dreame.tech` address and bypass the override.
- **Do not answer `www.google.com` with NXDOMAIN on a resolver the robot uses.** It is a connectivity check;
  a resolver that refuses or NXDOMAINs it can look like "no internet" to the robot. The add-on's built-in
  DNS refuses names it does not own, so it should not be the robot's only resolver (`addon/README.md`).
- **`8.209.85.214:15540` is safe to drop.** It never answered in two captures; no add-on feature depends on
  it.
- **The voice-pack host is phone-side.** The app reads the FDS catalogue; the app→robot handoff (the robot
  fetching the pack itself) is anecdotal for Dreame and `[unverified]`, though serving the catalogue locally
  is needed if the operator wants the app's voice page to work without the vendor cloud.
- **NTP and the other app-only SDK hosts are time-only or unused.** Blocking them costs nothing on this
  model; `time.izatcloud.net` is a Qualcomm SDK default, not a Dreame endpoint.
