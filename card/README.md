# mova-glass-card

A Lovelace card for a robot run by this add-on: the station with the robot docked or away, the floor plan with tappable rooms, a Drive tab with live video and a joystick, and the care and station state. It is one JavaScript file and one picture, with no build step.

It reads the entities the add-on publishes (`<domain>.<entity_prefix>_<suffix>`), so it works with the `entity_prefix` of any robot the add-on runs, MOVA or Dreame. By default, the station picture is the MOVA V50's. You can supply your own pictures for another model.

For a simpler card on one screen, built around a drawing of the dock, see [dock-card/](dock-card/README.md).

## Install

1. Copy this `card/` folder to `/config/www/mova-glass/`. The card loads `station.png` from the folder it is served from, so keep the two files together.
2. Settings > Dashboards > three-dot menu > Resources > Add resource: URL `/local/mova-glass/mova-glass-card.js?v=0.1.35-scene5`, type JavaScript module. Change `?v=` when you update the file, so browsers fetch the new one.
3. In the dashboard editor, choose **Add card → MOVA Glass Card**. Check the suggested vacuum and optionally select a live camera. Choose a floor, lighting and station placement in the visual editor. Save the card.

The editor uses Home Assistant's own form controls. On older frontends that load the form on demand, the basic form uses the prefix directly. Opening the editor again after Home Assistant loads the form enables the full picker. Advanced YAML settings, including manual plans, remain available. Automatic map loading needs the map package described below.

The browser console shows `MOVA-GLASS-CARD 0.1.35-scene5` when it loaded.

Optional parts of the Drive tab:

- Live video needs a camera entity, which the add-on does not create. Make one as in [docs/VIDEO.md §7](../docs/VIDEO.md) and set `camera_entity`.
- Robot sound and talk call `rest_command.mova_listen` and `rest_command.mova_talk`. Add them with the package [docs/ha/mova_drive_audio.yaml](../docs/ha/mova_drive_audio.yaml). Without it, those buttons say "Not set up in Home Assistant".

## Schedules

Under Shortcuts, the line "Schedule: N set" opens the robot's cleaning schedules. Each has a switch to turn it on or off, and a delete button (tap it twice). Whole-house, room and shortcut schedules can be made and changed here: time, days (none: once), and suction, cleaning, water, passes and route. Room schedules use one set of settings for every ticked room. When a schedule's rooms already have different settings, only the settings you change here apply to all of them. Zone and CleanGenius schedules are listed, switched and deleted only.

The card writes through three `rest_command`s. Add them with the package [docs/ha/mova_schedules.yaml](../docs/ha/mova_schedules.yaml). Without it, a change says "Not set up in Home Assistant". With several robots, a change goes to the robot whose list the card shows. The list comes from `sensor.<prefix>_schedules` and updates a few seconds after a change, once the add-on has read the robot's list back. The add-on keeps a copy of the list from before each change and refuses to report success if another schedule went missing.

## Reset buttons

On the Care tab, the two parts under "Next care" can have a Reset button, to press after you cleaned or replaced the part. The card shows it only for the parts whose reset button is enabled in Home Assistant. The add-on publishes these disabled: open the device's page in Home Assistant and enable `button.<prefix>_reset_main_brush`, `_reset_side_brush`, `_reset_filter`, `_reset_sensor` or `_reset_wheel`. Tap Reset twice within 5 seconds: a reset puts the robot's counter back to 100 % and can't be undone.

## Floor plan

With the package [docs/ha/mova_map_path.yaml](../docs/ha/mova_map_path.yaml) in Home Assistant the card fetches the robot's saved maps from the add-on by itself: leave `plan:` out. A robot with several saved maps gets a switch, and a map that changes is loaded again.

A `plan:` in the config still works and is used as it is, for a card without the package or a plan you want to edit. It is a saved snapshot of the robot's map. Export it from two of the add-on's routes, `GET /api/map` and `GET /api/rooms`, on its web port 8099. They answer only loopback, Home Assistant and the ingress proxy. The add-on uses the host network, so run this in a shell on that host's network:

    curl -s http://127.0.0.1:8099/api/map > api_map.json
    curl -s http://127.0.0.1:8099/api/rooms > api_rooms.json
    python3 card/export_plan.py api_map.json api_rooms.json > plan.json

With the Docker image, run the two `curl` lines on the Docker host, or through the SSH tunnel in [docs/DOCKER.md](../docs/DOCKER.md).

Paste the one line of `plan.json` as the `plan:` value. The export needs a saved map with walls (`floor_plan` in `/api/map`). If `/api/map` answers `"map": false` or has no `floor_plan`, the script stops with an error.

The plan also carries the no-go and no-mop zones and the virtual walls of `/api/map`, and the floor the plan draws but the robot does not reach (cabinets, furniture, pillars). It also carries the carpet the robot found (the saved map's carpet cells) and the carpets added in the app. The card greys those out as the vendor app does: no-go zones hatched grey, no-mop zones dashed blue, virtual walls as red lines, carpet dotted. Where a carpet the robot found has a box, the card draws the box rather than its cells. `export_plan.py` prints how many blocked and carpet cells it found. A plan exported before card 0.1.31 has none of these; export again to get them.

When the rooms of the robot's map change, or the robot has given the map a new id, the card uses the map it fetched; without the package it shows "Plan out of date" and keeps working. Export again. When the robot is on another map it still has and the card has no plan of, it says "On another saved map": its position is not shown, and rooms and zones cannot be picked, because the room ids of the plan would name other rooms there.

### More than one floor

Each floor is a saved map of its own. With the package above there is nothing to set up. To give a floor another name or options, or to keep a saved map that is no floor out of the switch, name it under `floors` by its id (the ids are in `maps` of `/api/map`):

```yaml
floors:
  - map_id: 4
    name: Upstairs          # room_names, label_points, hide_furniture and fixtures can stand beside it
  - map_id: 7
    hide: true
```

Without the package, export the others by id and put them under `floors`:

    curl -s "http://127.0.0.1:8099/api/map?map=4" > api_map_4.json
    python3 card/export_plan.py api_map_4.json > upstairs.json

```yaml
floor_name: Downstairs      # the name of the floor in plan
floors:
  - name: Upstairs
    plan: {"map_id":4, ...}   # upstairs.json; room_names, label_points, hide_furniture and fixtures can stand beside it
```

The card then shows a switch with the floors, a dot at the one the robot is on. It opens on the robot's floor, a past clean opens on the floor it was made on, and picking a floor shows its newest clean. Rooms and zones can be picked on the robot's own floor only, because room ids repeat between maps.

`python3 card/export_plan.py --self-check` tests the script.

## Path and past cleans

While the robot cleans, the plan shows its path as the add-on collects it from the robot, as the vendor app draws it: a thin line where it swept, a darker wet tint of the floor where it mopped, a dashed line where it moved between them, and obstacles the robot reported as round pins. The footer says what the robot does, for example "Vacuuming, mopping follows". In a "mopping after sweeping" job the sweep pass stays on the plan, fainter, while the mop pass is drawn, and the rooms are not tinted as done, because the robot lists them as done before the mop pass.

The card reads the newest points from the map camera's `live_path` attribute, so this works without setup from the moment the card is open. The camera has attributes only once the add-on has the robot's saved map; until then, with the package below, the card asks the route for the path every 15 s while the robot cleans. With the package [docs/ha/mova_map_path.yaml](../docs/ha/mova_map_path.yaml) it also fetches the whole path after a reload, and a menu in the footer picks a past clean to show its path, from the history map the robot uploads after each clean, with what it did, its area and time. A clean made on another floor opens on that floor. One made on a map the robot no longer has, or found floor that was in no room yet, opens on the map as it was that day, which the robot stores with each clean ("old map" in the footer). Floor without a room is labelled "New floor", or "No rooms yet" when the whole map is new. Without `mova_map` in Home Assistant the card draws such a clean on the plan it has when the robot no longer has that clean's map, and says "it was on another map" when it has. A clean whose history map is encrypted or missing shows "No path for that clean". With an add-on older than the attribute, the card draws the robot positions it sees instead. The robot does not report its travel between rooms as path (a MOVA S70 sends nothing while it drives to the room it was sent to), so the card draws none either. Whatever the setup, the footer now names what the robot does ("Vacuuming", "Mopping") where it said "Cleaning".

The same package adds what a clean found. A button beside the map opens the layers: the path, the found objects, the dirt map and the suction level. Found objects are pins; tap one for its photo, its class and how sure the robot was. A photo the add-on does not have yet is fetched from the robot at that moment, which can take half a minute and works during a clean as well. A red pin is a spot the robot could not reach, with the reason. The dirt map comes with the record at the end of a clean, and not every clean has one. The suction colours follow the path for cleans the add-on saw itself; for older ones the rooms are tinted by their setting.

## Station profiles and placement

**Station and water** detects the X50 Master from the Home Assistant device model (`dreame.vacuum.r9434j`) and also accepts the model name. If the device registry has no model, the vacuum name or entity ID may identify it. Use the profile override when detection is unavailable. The X50 Master defaults to a permanent water connection. You can choose tanks or plumbing independently of the model. Plumbing removes only the clean and dirty water displays on the station and in Care. Other maintenance items stay visible.

The card looks for optional `x50-master-docked.png` and `x50-master-away.png` next to the JavaScript module for the X50 Master. Supply your own pictures. This branch does not distribute Dreame artwork. A missing docked picture falls back to the bundled station. A missing away picture keeps the docked image. Explicit image paths in the editor take priority.

**Automatic** uses wall placement for the X50 Master and classic placement for other models. **Against the wall** centers the station in the available desktop column, projects the wall behind its footprint and seats the shadow on the bottom edge. Use front-facing transparent PNGs with matching framing. For same-origin pictures the card measures transparent padding in the docked image. For remote pictures the full frame is used. **Classic** keeps the original placement.

## Room photo

**Home Assistant** is the default for new photos. Each HA account has one photo per vacuum entity, shared across devices signed in to that account. The card stores a resized JPEG (up to 1600 px on the longest side and 200 KiB including base64) in the HA frontend user store. The photo may be included in HA backups. Dashboard YAML only contains display and storage settings. No extra integration, public image URL or filesystem access is needed. The card uses the frontend's internal WebSocket commands for user data. If live updates are unavailable, reload the dashboard on the other device.

**Moving an existing photo** — Open the editor in the original browser, using the same HA address, account and vacuum. Expand **Room photo · Import and preview** and press **Copy browser photo to Home Assistant**. Check the preview and save the card settings. This keeps the original browser copy. Existing photos are never uploaded automatically. To keep photos on just one device, set **Photo storage** to **This browser only**. Local storage uses IndexedDB and is cleared with site data.

**From Drive** — Start live video and tap the landscape icon beside the camera. Zoom, drag or use the arrow keys to frame the picture and lift dark shadows if needed. **Cancel** discards the preview. **Apply** replaces the photo immediately. The regular camera button still downloads or shares a photo. The default **Drive** display mode uses the choice saved with the image. Choose **Only when away** for an empty dock or **Always** for a permanent background. An explicit editor setting overrides Drive. **Off** keeps the rendered room even after a capture.

**From a file** — In the editor, choose **Room photo · Import and preview → Choose photo** for a JPEG, PNG or WebP. The editor shows a thumbnail and sets the display to **Always** unless **Only when away** is selected. Save the card when prompted. Photo replacements and deletions take effect immediately, even if you cancel editing. When display and storage settings are already saved, HA may keep **Save** disabled. Removing the active photo restores the rendered scene.

## Optional scene with a dynamic station

Open **AI scene · Dynamic station** in the visual editor. Existing scenes keep their original layout. Choose a **Scene type** before importing or generating a picture.

### Empty room + station artwork

Use a picture of an empty room. The card adds the dock and switches between the existing docked and away artwork. Supply both station pictures for custom models. Move the dashed line to the bottom of the wall in the preview. With wall placement, the card simulates diffuse overhead lighting with a soft shadow, floor contact and reflection.

### X50 Master · Integrated station

The scene itself includes a front-facing black X50 Master with the robot docked. The original lighting and shadows stay fixed. Only the opening changes when the robot leaves or returns. Washing and drying add a small status light with reduced-motion support.

1. For a finished scene with the robot already docked, choose **Import finished background**. For a new scene, choose a room photo, then **Load station image** to preview the configured same-origin docked artwork or the adjacent `x50-master-docked.png`. **Choose reference** accepts a separate local photo of the docked X50 instead. Check both thumbnails before sending.
2. Check the suggested opening just inside the bay under the gold strip. Detection runs locally and expects a nearly horizontal trim line against dark housing. Strong angles, occlusion and reflections can confuse it. Use **Set frame manually** if needed. Drag the frame or its four corners. For fine adjustments focus a handle and press the arrow keys. Shift increases the step.
3. Choose **Preview away** and **Adjust opening** to check both states. The empty opening uses the lower centre of the configured away image or `x50-master-away.png` next to the module. For best results use a tightly framed, front-facing station with the opening in the lower half. If the image cannot load, the card uses a shaded recess. If the generated product or perspective is wrong, discard the preview.

The opening is stored as fractions of the image dimensions. The card scales the image and opening together and may fade the edges on narrow displays to keep the station visible. This mode does not draw an additional dock or cast another shadow.

### Import, generate and save

- **Import finished background** accepts JPEG, PNG or WebP without an AI service.
- To generate as an HA administrator, use **Choose source photo** or **Use saved room photo** (including a saved Drive frame). Select an image task and style. Confirm the pictures being sent and choose **Generate preview**. Each attempt can incur charges. A generation failure leaves your saved scene unchanged.
- **Apply scene** writes the picture and alignment immediately to the selected **Photo storage** for this vacuum. Save the dashboard if the display setting changed. HA may keep **Save** disabled when only the stored scene changed. Both scene types share one slot, separate from the room photo. **Discard preview** restores the saved version. **Delete saved scene** clears the slot. Cancelling dashboard edits does not undo storage changes.

Generation requires a writable HA Local Media directory named `local` and an [AI Task](https://www.home-assistant.io/integrations/ai_task/) entity supporting image generation and attachments. Configure the provider in Home Assistant. The card stores no provider credentials. Only the editor calls `ai_task.generate_image`, once per confirmed request.

**Privacy** — Generation uploads a resized room JPEG and, in integrated mode, a resized station reference JPEG to HA Local Media and sends them through the selected task, even with browser-only photo storage. The provider may be external. Other HA users may have access to Media. The card requests deletion of each temporary `mova-scene-*.jpg` input after the task finishes, including on failure. Closing the page or losing connectivity may leave temporary files behind. HA keeps its own generated image in Media even if you discard the preview. Check Media separately to remove any retained files. Reopening the dashboard, changing devices and docking do not trigger generation.

## Floor behind the station

Set `floor_style: terracotta` at the same level as `theme`. Choose one of these finishes.

- `wood` (original planks) and `terracotta` (fired clay)
- `tile_sand`, `tile_gray`, `tile_graphite` (large square tiles)
- `laminate_ash`, `laminate_oak`, `laminate_gray`, `laminate_walnut` (staggered boards)

All finishes use the existing day and evening lighting. Missing or unknown values use `wood`. No additional files are needed.

## Config

| key | default | |
|---|---|---|
| `entity_prefix` | `mova_v50` | entities are `<domain>.<prefix>_<suffix>` |
| `entities` | | override single entities: `{battery_level: sensor.x}` (key = suffix, `""` for the vacuum) |
| `camera_entity` | `camera.<prefix>_realtime` | live video on the Drive tab |
| `station_image` | `station.png` | URL of a docked station picture, e.g. `/local/mova-glass/my-station-docked.png`. The card uses its image dimensions to keep the station's proportions and hides the MOVA-specific tank overlays. |
| `station_image_away` | `station_image` | matching picture with the robot away, preferably the same dimensions |
| `plan` | the robot's map | output of `export_plan.py`; without it the card fetches the maps (above) |
| `floor_name` | the map's name | the name of the floor in `plan`, shown when there are more |
| `floors` | none | options for the saved maps: a list of `map_id` or `plan`, with `name`, `hide` and the options below (above) |
| `room_names` | | `{"7": "Kitchen"}`: replaces the name of room 7. Without `plan` this and the next three count here for a robot with one saved map; with more, put them under `floors` |
| `label_points` | | `{"9": [x, y]}` in map mm: where a room's label and callout sit |
| `hide_furniture` | | furniture ids to leave out of the drawing |
| `fixtures` | | extra drawn items: `{kind: shower or double_vanity, room, x, y, w, h, angle}` in map mm |
| `theme` | `auto` | `auto` follows Home Assistant's dark mode, or `day` / `evening` |
| `floor_style` | `wood` | floor behind the station, independent of room materials on the map |
| `station_profile` | `auto` | `auto`, `v50`, `x50_master` |
| `water_supply` | `auto` | `auto`, `tanks`, `plumbed` |
| `station_placement` | `auto` | `auto`, `classic` or `wall` |
| `room_photo` | `drive` | `drive`, `off`, `away`, `always`, `scene` (empty room or integrated X50) |
| `room_photo_storage` | `ha` | `ha` (current HA account) or `local` (this browser) |
| `height` | | CSS height of the card, e.g. `800px` |

For a robot with a different station, put two matching pictures in `/config/www/mova-glass/` and add these keys to the card:

```yaml
station_image: /local/mova-glass/my-station-docked.png
station_image_away: /local/mova-glass/my-station-away.png
```

The second picture is optional; without it the docked picture stays visible when the robot is away. Custom pictures hide the tank windows and indicator ring because their positions fit only the MOVA V50 picture. The station action buttons and status remain available.

## Layout

The layout follows the card's size: tablet, phone in portrait or landscape, and the iPhone Duo folded or open.


## Pictures

`station.png` is MOVA's product picture. It belongs to MOVA, not to this project, and the MIT licence does not cover it. If you use custom station pictures, place them in Home Assistant's `/config/www/` and use their `/local/` URLs in the card config. Check the rights to pictures you provide.
