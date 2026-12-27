# Running without the Supervisor (plain Docker)

The add-on is the main way to run MOVA Local. If your Home Assistant has no Supervisor (Home Assistant Container or Core), or you want the server on another Linux machine, run the same code as a plain Docker container. The image is built from the [`Dockerfile`](../Dockerfile) at the root of this repository. There is no prebuilt image: you build it from the code you checked out, so you run what you read.

## What changes without the Supervisor

- **The page trusts loopback only.** Under the Supervisor, the ingress proxy and Home Assistant reach the page from `172.30.32.x`. On a plain Docker host those addresses can belong to any container, so without the Supervisor's token the add-on trusts them nowhere and never binds `172.30.32.1`. The image sets `MOVA_LOCAL_STANDALONE=1`, which lets loopback (`127.0.0.1`, `::1`) use the setup page. It accepts a request only when it names `127.0.0.1`, `localhost` or `[::1]` as its host, and a browser request only when it comes from that same page, so another web site can't use your browser to reach it. Open the page through an SSH tunnel: `ssh -L 8099:127.0.0.1:8099 you@server`, then `http://127.0.0.1:8099`. Do not set `SUPERVISOR_TOKEN` yourself, because that turns the Supervisor trust back on.
- **Every program on the host can use the page,** and so can Home Assistant with all its custom integrations if it runs on the host network. The page has no password. Run the container only on a machine where you trust what runs there, and never put a reverse proxy in front of the page unless the proxy asks for its own login.
- **Home Assistant and the MQTT broker must be on the same host,** on the host network: the page listens on `127.0.0.1` only, and the examples use `mqtt_host` `127.0.0.1`. A Home Assistant in a bridged container can't call the page (`rest_command`, live video). Point `mqtt_host` at the broker's address if it runs elsewhere.
- **You write `options.json` by hand.** It goes in `data/options.json`. A key you leave out takes its default (every option is listed in [`addon/config.yaml`](../addon/config.yaml) and [docs/RULES.md](RULES.md) §2), and so does a new option after an update.
- **Set `mqtt_host`.** The add-on can't ask the Supervisor for the Mosquitto add-on.
- **Give the add-on Home Assistant's API:** set `ha_url` to `http://127.0.0.1:8123` (your Home Assistant's port on this host) and `ha_token` to a long-lived access token (your Home Assistant profile, Security tab). The add-on then checks the entity ids, sets the robot's time zone and runs say and the assistant as it does under the Supervisor. `ha_url` must be `http://127.0.0.1:<port>` or `http://[::1]:<port>`, not `localhost`, which the image may look up through DNS: the add-on speaks plain HTTP to it, so the token never leaves the host. Keep `data/options.json` readable by root only (below), since it holds the token.
- **Without a token, set `entity_id_check` to `false`,** but first check in Home Assistant that `sensor.<device name>_state` does not exist yet (for "Dreame X40 Ultra": `sensor.dreame_x40_ultra_state`). The check normally asks Home Assistant through the Supervisor. Without it the add-on publishes only the few extras entities. If the id is already taken, the new entities get `_2` ids.
- **The restart button on the setup page stops the container,** and Docker starts it again if it has a restart policy (`restart: unless-stopped` in `docker/compose.yaml`). Without one it stays stopped.
- **Not available without `ha_token`:** say, the assistant and the time zone sync.

## Setup

1. Clone the repository on the Docker host and go to `docker/`:
   ```
   git clone https://github.com/JustAnotherPU/mova-local-ha
   cd mova-local-ha/docker
   mkdir data ssl
   ```
2. Copy an example to `data/options.json` and fill it in: [`options.example.json`](../docker/options.example.json) for MOVA, [`options.dreame.example.json`](../docker/options.dreame.example.json) for Dreame. `advertise_host` is this host's LAN address and `device_ip` the robot's.
3. Put the certificate chain and key in `ssl/` as `chain.pem` and `key.pem` (see [addon/README.md](../addon/README.md)). `options.json` holds the MQTT password, so lock both down and give them to root. The container runs as root but without Linux capabilities, so it obeys file permissions like any other user:
   ```
   chmod 600 data/options.json ssl/key.pem
   sudo chown -R root:root data ssl
   ```
   With `dns` off you can run it as your own user instead: add `user: "1000:1000"` (your uid and gid) to `compose.yaml` and skip the `chown`.
4. Set up DNS and the internet block for the robot as in [addon/README.md](../addon/README.md). On Dreame the names end in `.iot.dreame.tech` instead of `.iot.mova-tech.com`, and the robot's is `10000.mt.<region>.iot.dreame.tech`.
5. Start it with `docker compose up -d --build`, then follow `docker logs -f mova-local`. The robot is connected when you see `robot online`.

The container uses the host's network, because the robot connects to this host's broker port. [`compose.yaml`](../docker/compose.yaml) runs it with a read-only file system, no Linux capabilities except binding port 53 (only needed with `dns` on), and `no-new-privileges`. The ports are the same as for the add-on (listed in addon/README.md under "Stopped by default").

## Dreame robots

Set `vendor` to `dreame`, `broker_port` to `19973`, and `device_model` and `device_name` to your robot's. The model is in the vendor app under the robot's settings (for example `dreame.vacuum.r2449a`). The models users report working are listed in the [README](../README.md) FAQ. The project itself was tested only on a MOVA V50 Ultra. If the robot does not connect, the setup page's robot check names the port Dreame robots were seen to use.

## Updating

```
git pull
docker compose up -d --build
```

Read the changes before you rebuild.
