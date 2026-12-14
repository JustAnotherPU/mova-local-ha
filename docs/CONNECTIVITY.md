# Connectivity hosts observed

> Observed on an r9419h in EU; see mova-local-ha issue #2 and parent user's capture notes.

## Robot — r9419h

- `10000.mt.eu.iot.dreame.tech` → `47.91.92.111`, TCP 19973 — MQTT; TCP+TLS 1.2, no SNI; idle ~106 kB up /
  ~86 kB down in 15 min, ~1.49 MB up / ~0.76 MB down while cleaning.
- `dreame-eu.iot.dreame.tech` → `47.254.187.29`, TCP 443 — HTTPS upload/map host; ~30 short connections,
  ~208 kB up / ~187 kB down while cleaning; idle ~60 kB / ~24 kB. The robot re-resolves this name constantly
  (47 A/AAAA queries in a 15-minute capture).
- `8.209.85.214`, TCP 15540 — 6 SYNs, never answered; unexplained, no add-on feature depends on it. Safe to
  drop.
- `www.google.com`, TCP 443 — connectivity check; also queried in DNS. Do not NXDOMAIN or refuse this name on
  a resolver the robot uses — a resolver that does can look like "no internet" to the robot.
- `time.izatcloud.net` → `44.251.244.39`, UDP 123 — Qualcomm IZat/xtra NTP; a Qualcomm SDK default, not a
  Dreame endpoint. Time-only; blocking it costs nothing.
- `192.168.1.1`, UDP 53 — the router, asked first.
- `114.114.114.114`, UDP 53 — Chinese public resolver; the robot retries here when the router is slow,
  which is how `dreame-eu.iot.dreame.tech` can leak its real address around a local override.
- `8.8.8.8`, UDP 53 — asked once for `10000.mt.eu.iot.dreame.tech`; not the steady-state resolver.
- No destination in Chinese IP space was seen from the robot; the three Dreame peers are Alibaba Cloud
  Frankfurt.

## Phone / vendor app (not the robot)

- `dreame-eu.iot.dreame.tech` → `47.254.187.29:443` — app polling the same signed map file.
- `app.mt.eu.iot.dreame.tech` → `47.91.92.111` — app-side MQTT; no live session seen in the capture window.
- `pssvreuce7.mearicloud.com`, `events-euce.mearicloud.com` → `8.211.8.132`, `8.209.124.221` — Meari
  camera-cloud SDK; app-only.
- `public.itls.eu-central-1.aliyuncs.com` → `8.209.119.138` — Alibaba IoT; under 1 kB.
- `awsde0.fds.api.xiaomi.com` → `18.199.255.209` — Xiaomi FDS (AWS Frankfurt), the voice-pack
  catalogue/corpus host; this is the `serverCode: awsde0` host from the vendor plugin.
- `apis-eu-frankfurt.cloudedge360.com` → `52.28.41.72` — CloudEdge; negligible traffic.
- `cnbj2.fds.api.xiaomi.com` → `125.35.234.142` — Xiaomi FDS Beijing; the vendor app's OTA list fetch.
- `1327891875.trtcube-license.cn` — Tencent TRTC licence; DNS lookup only, no connection seen.

## Other Dreame models in issue #2 (comparison only — not r9419h)

- `223.5.5.5`, `223.6.6.6`, `8.8.8.8` — external resolvers an X50-class robot tries, with fallback to the
  local resolver.
- `10000.mt.us.iot.dreame.tech:19973`, `logserversavedata-us.oss-us-west-1.aliyuncs.com:443`,
  `autotest.dreame.tech:443`, `nlp-backend.dreame.tech:443` — US-region peers listed for the X50.
- `ap-singapore.gateway.iotvideo.tencentcs.com:443` — Tencent video gateway an X50 needed reachable to
  initiate a stream while keeping the media local.
- `iot-auth-global.aliyuncs.com`, `<productKey>.iot-as-mqtt.<region>.aliyuncs.com:443` — Ali licence/init
  path; tried on an X50 and an r2338a (the latter did not transfer).

## What this means for a local install

- **A local DNS override is not sufficient by itself.** The robot asks `114.114.114.114` and `8.8.8.8`
  directly when the router is slow. To keep it local, block or NAT-redirect the robot's UDP 53 egress to the
  local resolver; otherwise it can obtain the real `dreame-eu.iot.dreame.tech` address and bypass the
  override.
- **Do not answer `www.google.com` with NXDOMAIN on a resolver the robot uses.** It is a connectivity check;
  a resolver that refuses or NXDOMAINs it can look like "no internet" to the robot. The add-on's built-in
  DNS refuses names it does not own, so it should not be the robot's only resolver (`addon/README.md`).
- **`8.209.85.214:15540` is safe to drop.** It never answered in two captures; no add-on feature depends on
  it.
- **The voice-pack host is phone-side.** The app reads the FDS catalogue; the app→robot handoff (the robot
  fetching the pack itself) is anecdotal for Dreame and `[unverified]`, though serving the catalogue locally
  is needed if the operator wants the app's voice page to work without the vendor cloud.
- **NTP and the Meari/CloudEdge SDK hosts are app-only or time-only.** Blocking them costs nothing on this
  model; `time.izatcloud.net` is a Qualcomm SDK default, not a Dreame endpoint.
