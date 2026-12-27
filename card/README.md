# mova-glass-card

A Lovelace card for a robot run by this add-on: the station with the robot docked or away, the floor plan with tappable rooms, a Drive tab with live video and a joystick, and the care and station state. It is one JavaScript file and one picture, with no build step.

It reads the entities the add-on publishes (`<domain>.<entity_prefix>_<suffix>`), so it works with the `entity_prefix` of any robot the add-on runs, MOVA or Dreame. The station picture is the MOVA V50's whatever the model.

For a simpler card on one screen, built around a drawing of the dock, see [dock-card/](dock-card/README.md).

## Install

1. Copy this `card/` folder to `/config/www/mova-glass/`. The card loads `station.png` from the folder it is served from, so keep the two files together.
2. Settings > Dashboards > three-dot menu > Resources > Add resource: URL `/local/mova-glass/mova-glass-card.js?v=0.1.31`, type JavaScript module. Change `?v=` when you update the file, so browsers fetch the new one.
3. Add a card with the YAML from `config.example.yaml`, then replace its `plan` with your own (below).

The browser console shows `MOVA-GLASS-CARD 0.1.31` when it loaded.

Optional parts of the Drive tab:

- Live video needs a camera entity, which the add-on does not create. Make one as in [docs/VIDEO.md §7](../docs/VIDEO.md) and set `camera_entity`.
- Robot sound and talk call `rest_command.mova_listen` and `rest_command.mova_talk`. Add them with the package [docs/ha/mova_drive_audio.yaml](../docs/ha/mova_drive_audio.yaml). Without it, those buttons say "Not set up in Home Assistant".

## Schedules

Under Shortcuts, the line "Schedule: N set" opens the robot's cleaning schedules. Each has a switch to turn it on or off, and a delete button (tap it twice). Whole-house, room and shortcut schedules can be made and changed here: time, days (none: once), and suction, cleaning, water, passes and route. Room schedules use one set of settings for every ticked room. When a schedule's rooms already have different settings, only the settings you change here apply to all of them. Zone and CleanGenius schedules are listed, switched and deleted only.

The card writes through three `rest_command`s. Add them with the package [docs/ha/mova_schedules.yaml](../docs/ha/mova_schedules.yaml). Without it, a change says "Not set up in Home Assistant". The list comes from `sensor.<prefix>_schedules` and updates a few seconds after a change, once the add-on has read the robot's list back. The add-on keeps a copy of the list from before each change and refuses to report success if another schedule went missing.

## Floor plan

The card draws a saved snapshot of the robot's map. Export it once from two of the add-on's routes, `GET /api/map` and `GET /api/rooms`, on its web port 8099. They answer only loopback, Home Assistant and the ingress proxy. The add-on uses the host network, so run this in a shell on that host's network:

    curl -s http://127.0.0.1:8099/api/map > api_map.json
    curl -s http://127.0.0.1:8099/api/rooms > api_rooms.json
    python3 card/export_plan.py api_map.json api_rooms.json > plan.json

With the Docker image, run the two `curl` lines on the Docker host, or through the SSH tunnel in [docs/DOCKER.md](../docs/DOCKER.md).

Paste the one line of `plan.json` as the `plan:` value. The export needs a saved map with walls (`floor_plan` in `/api/map`). If `/api/map` answers `"map": false` or has no `floor_plan`, the script stops with an error.

When the robot's map changes (another map id, or other rooms), the card shows "Plan out of date". Export again.

`python3 card/export_plan.py --self-check` tests the script.

## Config

| key | default | |
|---|---|---|
| `entity_prefix` | `mova_v50` | entities are `<domain>.<prefix>_<suffix>` |
| `entities` | | override single entities: `{battery_level: sensor.x}` (key = suffix, `""` for the vacuum) |
| `camera_entity` | `camera.<prefix>_realtime` | live video on the Drive tab |
| `plan` | required | output of `export_plan.py` |
| `room_names` | | `{"7": "Kitchen"}`: replaces the name of room 7 |
| `label_points` | | `{"9": [x, y]}` in map mm: where a room's label and callout sit |
| `hide_furniture` | | furniture ids to leave out of the drawing |
| `fixtures` | | extra drawn items: `{kind: shower or double_vanity, room, x, y, w, h, angle}` in map mm |
| `theme` | `auto` | `auto` follows Home Assistant's dark mode, or `day` / `evening` |
| `height` | | CSS height of the card, e.g. `800px` |

## Layout

The layout follows the card's size: tablet, phone in portrait or landscape, and the iPhone Duo folded or open.


## Pictures

`station.png` is MOVA's product picture. It belongs to MOVA, not to this project, and the MIT licence does not cover it.
