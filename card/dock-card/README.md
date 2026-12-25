# mova-dock-card

A second Lovelace card for a robot run by this add-on. It is one screen: a drawing of the dock that shows the tanks, the dust bag and the robot, one sentence saying what the robot is doing, the floor plan with tappable rooms, and one main button. Everything else opens from the dock, the "How to clean" row or the "..." button.

![The card in four states: ready, cleaning, two problems at the dock, and dark mode](../../docs/media/dock-card.png)

It reads the same entities and the same exported floor plan as [mova-glass-card](../README.md), so you can use either card, or both.

## Install

1. Copy the `card/` folder to `/config/www/mova-glass/`, as for the other card. This card needs only `dock-card/`. Keep `AtkinsonHyperlegibleNext.woff2` next to the JavaScript file.
2. Settings > Dashboards > three-dot menu > Resources > Add resource: URL `/local/mova-glass/dock-card/mova-dock-card.js?v=0.1.0`, type JavaScript module. Change `?v=` when you update the file, so browsers fetch the new one.
3. Export your floor plan as described in [../README.md](../README.md#floor-plan). If you already use the other card, copy its `plan:` line.
4. Add a card with the YAML from `config.example.yaml`, then replace its `plan` with your own.

The browser console shows `MOVA-DOCK-CARD 0.1.0` when it loaded.

## Config

| key | default | |
|---|---|---|
| `entity_prefix` | `mova_v50` | entities are `<domain>.<prefix>_<suffix>` |
| `entities` | | override single entities: `{battery_level: sensor.x}` (key = suffix, `""` for the vacuum) |
| `plan` | | output of `export_plan.py`. Without it the card still works, but has no map |
| `name` | the vacuum's name | what the card calls the robot |
| `room_names` | | `{"7": "Kitchen"}`: replaces the name of room 7 |
| `label_points` | | `{"9": [x, y]}` in map mm: where a room's label sits |
| `theme` | `auto` | `auto` follows Home Assistant's dark mode, or `light` / `dark` (`day` / `evening` also work) |
| `height` | | CSS height of the card, e.g. `800px` |

## The dock drawing

- The robot reports each tank, the bag and the detergent as fine or not fine, not as an amount. The drawing has one level for each, so a half-full tank means "OK", not 50%.
- A part that needs attention gets an outline and a word. The others have no label. Tap the dock for the full list.
- The proportions follow a MOVA P10 Pro Ultra, whatever the model.

## What it leaves out

- Live video, robot sound and talk. Use the other card's Drive tab for those.
- Doors, furniture and fixtures on the floor plan.
- Languages other than English.

## Font

Atkinson Hyperlegible Next, under the SIL Open Font License 1.1 in [OFL.txt](OFL.txt). The MIT licence does not cover it.
