# Home 3D import format

This page describes the **simple import format**: a plan that a person, a script or an AI can write easily. You
describe rooms, doors and windows by plain coordinates and furniture by kind and size, and a converter places
everything properly (doors and windows on their walls, rooms joined, furniture mapped to Home 3D's kinds).

> **Importing in the editor:** the floor menu's **Import a plan …** (also on an empty home's start list, in
> **Settings → Backup → Plans from other programs**, or drop a file on the plan) reads this format and other
> programs' files: NeonPlan 3D `.json`, Sweet Home 3D `.sh3d`, iPhone/iPad RoomPlan JSON, CAD `.dxf`, 3D models `.glb`/`.gltf`/`.obj`/`.stl`,
> Floorplanner exports, Valetudo maps and complete Home 3D plans. See [Importing other programs' plans](#importing-other-programs-plans)
> below and [ai-import.md](ai-import.md).

## The file

```json
{
  "format": "home3d-import",
  "units": "m",
  "rooms_at": "centre",
  "floors": [
    {
      "name": "Ground floor",
      "elevation": 0,
      "height": 2.5,
      "rooms": [
        { "name": "Living room", "points": [[0, 0], [6, 0], [6, 4.5], [0, 4.5]] },
        { "name": "Kitchen", "points": [[6, 0], [10, 0], [10, 4.5], [6, 4.5]] }
      ],
      "walls": [{ "from": [3, 4.5], "to": [3, 2.5], "thickness": 0.1 }],
      "doors": [{ "at": [6, 2.25], "width": 0.9, "height": 2.01 }],
      "windows": [{ "at": [3, 0], "width": 1.5, "height": 1.3, "sill": 0.9 }],
      "furniture": [
        { "type": "sofa", "at": [3, 3.6], "rotation": 180 },
        { "name": "Dining table", "at": [8, 2], "width": 1.6, "depth": 0.9, "height": 0.75 }
      ]
    }
  ]
}
```

| Field | Meaning |
|---|---|
| `format` | `"home3d-import"`. A file without it is still read as this format when it has the shape (floors with rooms that have `points`, and no plan `version`). |
| `units` | `"m"` (default), `"cm"` or `"mm"` – for every length in the file |
| `rooms_at` | `"centre"` (default): room outlines run along the **middle of the walls**, so neighbouring rooms share their edge. `"inner"`: outlines along the **inner faces** (measured inside dimensions) – rooms a wall apart are joined. |
| `floors[]` | lowest first. `elevation` = height of the floor above the ground floor (the ground floor is 0, a cellar is negative), `height` = storey height (default 2.5 m). `knee_wall`: the floor lies inside the roof, see [An attic](#an-attic-rooms-inside-the-roof). |
| `rooms[]` | `name` and `points` – the outline as `[x, z]` corners in order (at least 3). **x** runs to the right, **z** down the plan (from the top of the drawing to the bottom). Do not repeat the first corner at the end. |
| `walls[]` | optional, only walls that are **no room edge**: a partition through half a room, a half-height wall. `from`/`to`, `thickness`, `height` (optional) |
| `doors[]` | `at` = the **middle** of the door on its wall (a point on a room edge), `width`, `height` (optional) |
| `windows[]` | `at`, `width`, `height`, `sill` (bottom edge above the floor), optional `sill_board`: `"auto"` (default: board inside and sill outside from 0.3 m sill height, none for a window directly above another opening), `"none"`, `"inside"` or `"outside"`. Two windows above each other (a transom light) are listed as two windows with the same `at`. |
| `furniture[]` | `at` = the middle, `type` (a built-in kind, see below) or `name` (recognised by its words in several languages: "Sofa", "Fridge", "lit double" …), `width` (along its front), `depth`, `height` (optional: the kind's usual size), `rotation` in degrees clockwise (0 = its front faces down the plan, 180 = up), `elevation` (bottom above the floor, e.g. a wall cabinet) |

### More detail (all optional)

A file without these keys is read exactly as before.

| Field | Meaning |
|---|---|
| `rooms[]` | `floor_material`: `wood`, `oak`, `tiles`, `carpet`, `stone`, `concrete`, `herringbone`, `large_tiles` or `vinyl`. `floor_color` and `wall_color`: `"#rrggbb"`. `area`: the name or id of a Home Assistant area. |
| `doors[]` | `kind`: `"door"`, `"garage"` (without a kind, a door from 2.2 m width on is a garage door), `"patio"` (glass down to the floor, a terrace door or bifold: 1.8 m wide, 2.1 m high and 2 leaves unless said) or `"opening"` (a passage without a leaf; with a `sill`, the height of its lower edge, it is a hole in the wall such as a serving hatch). `leaves`: 1 or 2. `style`: `"interior"`, `"front"`, `"front_glass"`, `"sidelight"`, `"sidelights"`, `"glass"` or `"sliding"`, for the kind `"door"`. `action`, `leaf_count`, `shape`, `shape_low`: see [How doors and windows move](#how-doors-and-windows-move). `hinge`: `[x, z]`, a point at the end of the door where its hinges are. `opens_into`: the name of the room the leaf swings into, or `"outside"`. `contact`, `lock`, `cover`: entity ids. |
| `windows[]` | `kind`: `"roof"` for a window in the roof slope (see [An attic](#an-attic-rooms-inside-the-roof)). `leaves`: 1 or 2. `action`, `leaf_count`, `shape`, `shape_low`: see [How doors and windows move](#how-doors-and-windows-move). `hinge` as for doors. `contact`, `cover`: entity ids. |
| `furniture[]` | `item`: an exact library type (`pack:<pack>:<item>` or a built-in kind). `find`: words that describe the item (`"grey corner sofa"`); Home 3D searches its library and takes the good match nearest in size and shape; a round item is never stretched to an oval. `color`: the main colour. `entity`: the entity the item stands for. |
| `outdoor[]` | areas outside: `type` (`lawn`, `terrace`, `path`, `driveway`, `pool`, `bed`, `wild`, `hedge`, `fence`, `pergola` or `balcony`), `points`, and optionally `height` and `name`. |
| `facade_color` | top level: the colour of the walls outside |
| `roof` | top level: `type` (`none`, `flat`, `gable` or `hip`), `pitch` in degrees, `ridge` along the `"long"` or `"short"` side, `overhang`, `material` (`tile`, `slate`, `metal` or `green`), `color`. For a house with several roofs, `sections` instead of `type`: each with `shape`, `from` and `to` (two opposite corners on the room outlines), `ridge` (`"x"` or `"z"`), `eave` (height above the ground floor) and `pitch`. Over an attic, leave out `eave`: it follows from `knee_wall`. |
| `unsure[]` | top level, up to 50: what the writer could not read: `text`, and optionally `floor` (its name) and `at`. Shown with a mark in the preview. |

An item is looked up in this order: `item`, `find`, `type`, `name`. Lengths follow `units`. A value that Home 3D does not
know is left out and noted; it never stops the import. In an empty home the roof and the colour outside are taken over
too. New floors in a home that has rooms already leave its roof and colour as they are.

### How doors and windows move

| For | `action` | `shape` |
|---|---|---|
| a door | `"pocket"` (into the wall), `"barn"` (on a rail), `"fold"`, `"stable"` (two halves) | `"arch"` |
| a window or a `"patio"` | `"slide"`, `"fold"`, `"sash"` (slides up), `"awning"` (hinged at the top), `"louvre"`, `"fixed"` | `"arch"`, `"round"` (an oval when `width` and `height` differ) |
| a `"garage"` door | `"side_hinged"`, `"side_slide"` | – |
| an `"opening"` | – | `"arch"` |

`leaf_count` (2 to 8) is the number of panels of `"slide"` and `"fold"`. `hinge` is then the end they go to, and
`leaves: 2` parts them in the middle. `shape_low` is the height of the straight sides of an arch; without it the top is a
half circle. An opening with a `shape` has plain leaves, so it takes no `action`. A word that does not belong to the kind
is left out and noted, and the plain kind is drawn.

```json
"doors": [
  { "at": [3, 0], "kind": "patio", "width": 3, "action": "fold", "leaf_count": 4 },
  { "at": [5, 2], "action": "pocket" },
  { "at": [7, 2], "kind": "opening", "width": 1.2, "height": 0.9, "sill": 1 }
],
"windows": [{ "at": [0, 2], "width": 0.6, "sill": 1.4, "shape": "round" }]
```

### An attic (rooms inside the roof)

A floor whose ceiling is the slope of the roof has `knee_wall`: the height of its low side walls, measured inside the room
from the floor to where the slope starts. 0 when the slope starts at the floor, at most 3 m.

```json
{
  "format": "home3d-import",
  "roof": { "type": "gable", "pitch": 38, "ridge": "long" },
  "floors": [
    { "name": "Ground floor", "elevation": 0, "height": 2.5, "rooms": [{ "name": "Living room", "points": [[0, 0], [10, 0], [10, 8], [0, 8]] }] },
    {
      "name": "Attic",
      "elevation": 2.8,
      "knee_wall": 1,
      "rooms": [{ "name": "Studio", "points": [[0, 0], [10, 0], [10, 8], [0, 8]] }],
      "windows": [{ "at": [0, 4], "width": 1.2 }, { "kind": "roof", "at": [3, 2], "width": 0.78, "height": 1.18 }]
    }
  ]
}
```

- **The roof** needs a slope: `gable` or `hip`, or sloping `sections`. Home 3D starts it at the low side walls and closes the
  gables up to the ridge. Without a slope the floor comes in as an ordinary floor.
- **Rooms** reach to the low side walls, not only to where one can stand.
- **`height`** is only for a flat ceiling under the ridge. Left out, the rooms are open up to the roof.
- **A section's own `eave`** counts before `knee_wall`. Two sections can start at different heights.
- **Only the highest floor with rooms** can lie inside the roof. On other floors `knee_wall` is left out and noted.
- **A window in the slope** has `"kind": "roof"`. `at` is its middle seen from above, `width` runs along the eave (0.78 m unless
  said) and `height` up the slope (1.18 m). It moves a little when it would not lie whole on the roof. `contact` and `cover`
  work as for other windows.
- Also understood: `knee_wall_height` and `kneewall` for the height, `"under_roof": true` without a height (1 m), `skylight`,
  `roof_window`, `rooflight` and `velux` for the kind, and a list `windows` or `skylights` inside `roof`.

### The checks

The import dialog lists what does not fit, and **Copy the check for the AI** copies the list in English with the plan.

| Level | What is found |
|---|---|
| To correct | no floors or rooms; an outline that crosses itself; rooms that overlap; a door or window farther than 0.35 m from any wall, or wider than its wall; a roof window that is not under a sloping roof |
| Worth another look | a room without a door; a gap between two rooms; an odd size; doors or windows on top of each other; an item in no room, in another item or not in the library; an item on the floor that reaches more than 0.15 m through a wall of its room; something on the floor that covers more than a quarter of a door's width within 0.5 m of it (not outside, not for a passage over 1.5 m wide); an entity that does not exist; a floor that starts inside the one below |
| Hints | a room without a window; an attic with full-height walls and the roof on top; no door to the outside; no roof; everything in `unsure` |

Built-in furniture kinds: `sofa`, `sofa_l`, `sofa_u`, `armchair`, `stool`, `coffee_table`, `tv_board`, `tv_wall`, `sideboard`, `shelf`, `plant`, `rug`, `table`, `table_round`, `chair`, `bench`, `corner_bench`, `bar_stool`, `kitchen` (base cabinet), `kitchen_wall`, `kitchen_tall`, `island`, `worktop`, `sink`, `stove`, `dishwasher`, `fridge`, `bed`, `bunk_bed`, `nightstand`, `wardrobe`, `dresser`, `bathtub`, `shower`, `wc`, `washbasin`, `washer`, `dryer`, `desk`, `office_chair`, `tall_cabinet`, `coat_rack`, `stairs`, `stairs_u`, `radiator`, `ac_unit`, `robot_vacuum`, lamps `lamp_ceiling`, `lamp_downlight`, `lamp_spot`, `lamp_panel`, `lamp_pendant`, `lamp_floor`, `lamp_table`, `lamp_wall`, `led_strip`. Also `neon_sign`: a sign on the wall with optional `sign_text` (two lines split with `|`), `sign_color` (`#rrggbb`) `sign_font` (`script`, `sans`, `block` or `serif`; anything else counts as `script`) and `sign_entity` (an entity whose value it shows, behind the text or where the text says `{}`). A pack item with live parts may carry `binds`: the entity of each of its slots, slot id to entity id (up to 16; slot ids are lower-case letters, digits and `_`, see [Live parts](packs.md#live-parts)); without it the parts stand as drawn.

## Tips

- Keep the corners exact: rooms that share a wall should share the same coordinates (with `rooms_at: "centre"`).
- A door between two rooms is listed once.
- The converter reports what it had to leave out (a door that lies on no room edge, a room with too few corners).
- A complete Home 3D plan written by hand or by an AI is checked as it is imported (`repairPlan` in
  `frontend/src/import/simple.ts`): broken parts are repaired or left out, with a note for each in the preview.
- To let an AI write the file from your floor plan and photos, see [ai-import.md](ai-import.md).

## Importing other programs' plans

**Import a plan …** opens a dialog. Everything runs in the browser: the file goes nowhere until **Import** stores the
result in the home.

1. **Choose or drop the file.** The program is found by the file's name and its first bytes:

   | File | From |
   | --- | --- |
   | `.sh3d` | Sweet Home 3D 5.3 or newer (an older file: open and save it in a newer Sweet Home 3D first) |
   | `.json` | Apple RoomPlan (a CapturedRoom or CapturedStructure export of a LiDAR scan app), Floorplanner (JSON/FML export), a Valetudo robot map, this simple format, or a Home 3D plan |
   | `.json` | NeonPlan 3D: a backup, or one exported plan. With NeonPlan 3D in the same Home Assistant no file is needed: choose **NeonPlan 3D** at the top of the dialog (administrators) |
   | `.dxf` | CAD (AutoCAD, LibreCAD, ArchiCAD, Revit, magicplan …): walls, rooms, doors and windows by their layer names |
   | `.glb`, `.gltf`, `.obj`, `.stl` | a 3D model (Blender, SketchUp …), cut through on each storey: walls, rooms between them, doors and windows from the gaps. A `.gltf` that uses other files must be exported as one `.glb`. |

   A file Home 3D cannot read is named with the reason (unknown type, not JSON, damaged, too old, no plan found,
   larger than 50 MB).
2. **Check the preview.** It names the program, counts floors, rooms, doors, windows, furniture and free walls, draws
   each floor (doors green, windows blue, furniture amber) and lists notes (a door that lay on no wall, decorations
   left out, a robot map's estimated outlines).
3. **Check the size.** The preview shows the plan's width and depth. A home under 2 m or over 250 m across was most
   likely read in the wrong unit: the preview says so and offers the scale that fixes it. **Options → Scale** sets it
   by hand (× 0.001 for millimetres, × 0.01 for centimetres, × 0.0254 for inches, × 0.3048 for feet …).
4. **Options** (other programs' files): join rooms at their walls, square the plan to the axes, straighten nearly
   straight edges, take the furniture or not, mirror, turn; for a DXF the role of each layer; for a 3D model its up axis.
5. **Choose where it goes:**
   - **New floors in this home**: on top of the highest floor. In an empty home they take the place of the empty floor
     (and its Home Assistant floor link).
   - **Add to this floor**: the floor shown in the preview goes onto the floor being edited, beside what is there.
     Move it into place with the selection.
   - **A new home**: the whole plan as a home of its own, named after the file. The home being edited stays as it is.

New floors and an addition to a floor are one step: **Undo** takes them away again. A NeonPlan 3D plan that becomes a new home, or fills
an empty one, brings its roof, settings and links as well. Every other imported room, wall, door,
window and item gets a new id, so the same file can be imported twice. Then link the rooms to Home Assistant areas
and place your devices.

## Energy sensor signs (stored plan)

A stored plan's `energy` object names the power sensors of the energy balance. Two optional keys say which way the
grid and battery sensors count; the editor shows them as a choice next to each sensor (#423):

| Key | Meaning |
|---|---|
| `grid_invert` | `false` or absent (default): the grid sensor shows import as positive. `true`: it shows export as positive. |
| `battery_invert` | `false` or absent (default): the battery sensor shows discharging as positive. `true`: it shows charging as positive. |

Each entry of `energy.systems[]` (a further inverter or battery setup) has its own `grid_invert` and `battery_invert`
with the same meaning. The main keys also apply to the power sensors of the placed meter and home batteries, unless
the meter has a separate export sensor or the battery a separate charging sensor (then each sensor counts one way and
no sign is needed). The sign applies wherever the reading is used: the energy cables and their colours, the battery
chip with its power and charge, and time travel.

## Boards and circuits (stored plan)

A stored plan can say which board (consumer unit) each cable starts at (#871). Every key is optional and needs no new plan
version: a plan without them hangs everything on the main board, as before. In the editor: **Energy → Boards and circuits**.

`energy.circuits[]`, up to 200:

| Key | Meaning |
|---|---|
| `id` | The circuit's id. A device names it in `circuit`. |
| `name` | Its name, such as "Kitchen sockets". |
| `power` | Its power sensor, if there is one. A device may also name the circuit by this sensor. |
| `board` | The id of the board's item. Left out: the main one. |
| `rooms` | Ids of rooms: what stands there is on this circuit unless it says otherwise. |

On an item (`furniture[]`) or a placed device (`placements[]`):

| Key | Meaning |
|---|---|
| `circuit` | The circuit it is on: its id or its power sensor. |
| `board` | The board it is on when no circuit says so. A battery without `circuit` and `board` is on the nearest inverter of its floor. |

On the item of a consumer unit, or of another meter that is a board:

| Key | Meaning |
|---|---|
| `fed_by` | What feeds it: the id of another board, `"grid"`, or `"none"` (no part of the power flow). |
| `power` | For a board fed by another one: the sensor on its feed. Above 0: power runs into the board. |
| `feed_invert` | `true`: that sensor counts what leaves the board as positive. |

A cable that you laid by hand (`roof.cables[]`) may have `heights`, one for each point: metres above its floor, or `null`
for the height of the cable.

## The stored plan's version (for contributors)

A plan Home 3D stores carries a `version` (`PLAN_VERSION` in `custom_components/home_3d/const.py`). When Home Assistant starts, each plan is brought up to the current version by the steps in `custom_components/home_3d/migrations.py`, then checked against the schema in `schema.py`:

- A plan of a **newer** version is shown read-only and never written over, so rolling back to an older release loses nothing.
- A plan of the **same** version with a value the schema does not know (a new choice for a field, a new key in an object that allows no other keys) is repaired: that part is left out. The repaired plan is shown, the plan as stored stays on disk unchanged until an editor saves, and it is kept as a restore point that newer restore points never push out.

So **bump `PLAN_VERSION` whenever the stored plan can hold a value an older release would not read**, even when nothing needs migrating. Add a step to `MIGRATIONS` (it can return the plan unchanged), and add an entry for the new version to `tests/fixtures/plan-choices.json` (`tests/test_plan_choices.py` fails until you do). Never change an entry for a version that was released. New optional keys in objects that allow other keys (most of them) need no bump: an older release keeps them as they are.

### Plan versions

- **10**: Home 3D 1.13.0. The step from 9 changes nothing. The plan's copy of one of your own items can be drawn from
  your own 3D model (`model` on the item, `node` on a part, #633), and the settings can hold irrigation zones
  (`irrigation`, #636) and people as dots (`person_dots`, #637). A Home 3D that reads versions up to 9 (1.12.x) shows a
  version-10 plan read-only. The step changes only the version, so the upgrade itself makes no restore point: take a
  backup first if you may go back to 1.12.x.
- **9**: Home 3D 1.12.0. The step from 8 changes nothing. A garage door can have the style `roller` (a roll-up door in a
  box over the opening, #632). A Home 3D that reads versions up to 8 shows a version-9 plan read-only. The step changes
  only the version, so the upgrade itself makes no restore point: take a backup first if you may go back to 1.11.x.
- **8**: Home 3D 1.9.0. The step from 7 changes nothing. A placed device or furniture item can hold `show_rules`
  (when its icon and its card show, #535). See [Show rules](#show-rules). A Home 3D that reads versions up to 7 (1.8.x)
  shows a version-8 plan read-only. The step changes only the version, so the upgrade itself makes no restore point:
  take a backup first if you may go back to 1.8.x.
- **7**: Home 3D 1.8.0. The step from 6 changes nothing. The plan can hold `settings.surroundings.roofs` (the neighbours' houses
  with a gable roof, #491) and `card_templates` (the saved card templates, up to 30, #495). A Home 3D that reads versions up to 6
  (1.7.x) shows a version-7 plan read-only (the plan as stored before the upgrade stays as a restore point).
- **6**: Home 3D 1.7.0. The step from 5 changes nothing. The plan can hold the colour and material of door and drawer
  fronts (`front` in an item's `colors` and `materials`, #478), the height of the surroundings (`settings.surroundings_y`, #482)
  and the upper pitch of a mansard roof section (`pitch_upper`, #479). A Home 3D that reads versions up to 5 (1.6.x)
  shows a version-6 plan read-only (the plan as stored before the upgrade stays as a restore point).
- **5**: the neighbourhood from OpenStreetMap (`settings.surroundings`, #462). It is `null` or absent (no map), or an
  object with:

  | Key | Meaning |
  |---|---|
  | `on` | shown (`false` keeps the data in the plan, hidden) |
  | `lat`, `lon` | where it was loaded (degrees): Home Assistant's location at the time |
  | `at` | when it was loaded (unix seconds) |
  | `radius` | the radius loaded, in metres (the editor offers 100, 150 and 250; the schema takes 20 to 600) |
  | `x`, `z` | the plan point the home's location (the map's origin) lies on |
  | `own` | optional: the index in `buildings` of the house itself (not drawn, the plan stands there); `null` = none |
  | `hide`, `show` | optional: indices of map buildings hidden by hand, and of ones shown although they stand on the plan |
  | `flat` | optional: `true` draws the neighbours as outlines on the ground instead of blocks |
  | `roofs` | optional: `true` gives the neighbours' houses a simple gable roof, the ridge along the longer side of the footprint, instead of a flat top (#491). Halls, blocks of flats and winding buildings stay blocks. Ignored while `flat` is on. Needs no plan format change: older plans load unchanged, and a Home 3D that does not know the key ignores it |
  | `buildings[]` | `p` (the footprint, 2 to 200 `[east, north]` points in metres from the origin) and `h` (height, 0 to 400 m) |
  | `ways[]` | `p` (a centre line), `w` (width, 0 to 60 m) and `k`: `"road"`, `"path"`, `"rail"` or `"water"` |
  | `areas[]` | `p` (an outline) and `k`: `"water"`, `"green"` or `"wood"` |
  | `trees[]` | single trees, `[east, north]` |

  Map points are metres east and north of the origin, not plan coordinates: a map point `[e, n]` lies at
  `x + e·cos(t) + n·sin(t)`, `z + e·sin(t) − n·cos(t)` in the plan, where `t` is `settings.north` in radians. Turning
  or moving the map changes `north`, `x` and `z`, never the map points. At most 3,000 buildings, ways and trees and
  500 areas. The way and area kinds are new choices, so the version went up; the 4 -> 5 step changes nothing, and a
  plan of version 4 or older loads unchanged with no map. A Home 3D that reads versions up to 4 (1.5.x) shows a
  version-5 plan read-only, with or without a map (the plan as stored before the upgrade stays as a restore point).

  Beside the map, `settings.surroundings_y` (optional, #482, version 6) moves the whole map up (+) or down (-) from the ground
  floor's ground, in metres (-30 to 30; absent = 0). It sits beside the map and not in it, so Load again keeps it and
  removing the map drops it too. An older plan has none and loads unchanged.
- **4**: the house's style plan (`settings.style_day`, `style_evening`, `style_night`, `style_switch` = `"sun"` or `"time"`, `style_morning_at`, `style_evening_at`, `style_night_at` as `HH:MM`, `style_entity`). `style_switch` is a new choice, so the version went up; the 3 -> 4 step changes nothing. A Home 3D that reads versions up to 3 shows a version-4 plan read-only.
- Styles by Home Assistant's theme (`settings.theme_styles`, #869): `{ "light": "cozy", "dark": "evening" }`, two style ids for the screens that follow Home Assistant's theme and have no style of their own. Absent or `null`: Day under a light theme, Neon under a dark one. A style chosen on a device or a card always wins. The Sample Home uses it. Optional key, so the version stays 10; an older Home 3D ignores it and shows Day or Neon.
- Own styles (`settings.styles_custom`, #441): a list of up to 40 dicts, each with `id` (`my_` and letters or digits), `name` and the settings of a style (`base`, `palette`, `natural`, `ao`, `dim`, `floors`, `cutDark`, `bg`, `signal`, `shadows`, `sun`). It is an optional list of loose dicts, so the version stays 4; the frontend clamps every value it reads and drops what it does not know.
- Wall and facade colours (#437): a room's optional `wall_color` (all its walls) and `wall_colors` (one per wall, `null` = `wall_color`), and the setting `facade_color`, all `"#rrggbb"`. Optional keys, so the version stays 4.
- Covers (#453): a window or door's optional `blind_side` (`"inside"` puts the cassette and cloth on the room's side; absent or `"outside"` is the default) and `slat_invert` (`true`: a venetian blind's slats count the other way round, 0 = open). Optional keys, so the version stays 4.
- Wall tiles (#923): a room's optional `wall_tiles`, one entry per wall in the order of `points` (`null` = no tiles): `{ "height": 1.2, "w": 0.2, "h": 0.1, "color": "#f2f2ee", "grout": "#a9aaa6" }`. `height` is how high the tiles go in metres (absent or `null`: up to the top of the wall), `from` how high above the floor they begin (absent, `null` or `0`: at the floor), `w` and `h` the size of a tile in metres (0.02 to 3), `color` and `grout` the colours of tiles and joints. The colours show in every style. An optional key, so no bump.
- Tiles on a part of a wall (#927): `start` and `end` in an entry of `wall_tiles` say where the tiles begin and end along the wall, in metres from the wall's first corner (`points[i]`, as an opening's `offset`): `{ "from": 0.9, "height": 1.5, "start": 1.2, "end": 2.1, … }`. Absent or `null`: the whole wall. The first tile starts whole at `start`. Optional keys, so no bump; an older Home 3D ignores them and tiles the whole wall.
- Frame colours (#923): the setting `frame_color` for all window and door frames, and a window's, door's or garage door's own `frame_color`, which wins. Both `"#rrggbb"` or `null`. They show in every style. Optional keys, so no bump.
- Door colours (#923): a door's or garage door's `leaf_color` and `leaf_color_out`, the colour of the leaf and of its side away from the opening's room (for an outer door: outside; absent or `null`: as `leaf_color`), and the setting `door_color` for the leaves of all doors inside the house, over which a door's own wins. All `"#rrggbb"` or `null`; an open door stays orange. They show in every style. Optional keys, so no bump.
- Panes (#923): `panes` (`[columns, rows]`, 1 to 12 each) of a door with the style `"glass"` (absent: one pane) or a window with the style `"bars"` (absent: two by two), for each leaf. `panel_height` is the height in metres of a solid part under the glass, measured from the bottom of the opening. Optional keys, so no bump.
- Small panes at the top of a door (#927): `top_panes`, 1 to 6 panes side by side at the top of each leaf of a solid door (every style but `"glass"` and `"passage"`), on both faces: `{ "type": "door", "style": "front", "top_panes": 3, … }`. They stand in for the panes a front door's style has. Absent or `null`: none. An optional key, so no bump; an older Home 3D ignores it.
- Fixed panes over a window (#920): `top_panes` of a window with a level top (every style but `"glass_wall"`): 1 to 6 fixed panes side by side over the sashes, above a bar, and `top_height`, their height in metres (0.1 to 3; absent: a quarter of the window, at most 0.4). Optional keys, so no bump; an older Home 3D draws the window without them.
- Wooden garage doors (#920): `leaf_finish: "wood"` of a garage door draws it of boards; `leaf_color` is its stain (absent: brown). An open string, and any other word is a plain door, so no bump.
- Decoration at a window (#920): `dressing` (`"venetian"` or `"curtains"`; absent, `null` or any other word: nothing) hangs a venetian blind or a pair of curtains on the room's side of a window with a level top that has no blind entity. `dressing_closed` is how far it is closed in percent (absent or `null`: open), `dressing_color` its colour (`"#rrggbb"`). A blind entity wins: then the real blind is drawn. Optional keys, so no bump.
- What hangs at a window: an item's optional `opening` is the id of the opening on its floor it is fitted to (a blind, a curtain, a shutter), and `opening_fit: false` says that it keeps the place and the size a person gave it. The editor writes the place and the size into the item as well, so an older Home 3D draws it right and only does not move it with its window. Missing: it hangs on its own. Optional keys, so no bump.
- Colours of stairs and lamp shades (#923): the `colors` of the built-in `stairs` and `stairs_u` take `wood` (steps), `white` (risers) and `dark` (handrail and posts); without the last two they are as the steps. The `colors` of a built-in lamp with a shade take `fabric`. No new key, so no bump.
- Shaped windows (#663): a window's optional `shape` (`"slope_left"`: the top slopes and its low side is at the left as seen from the opening's room; `"slope_right"`; `"peak"`: highest in the middle; absent, `null` or any other word is a rectangle) and `shape_low`, the height of the low side or sides in metres above the sill (`0` is a triangle, absent is half of `height`, never above it). `height` stays the highest point. Both are optional and `shape` is an open string, so the plan version stays the same, and an older release draws a rectangle. Doors and garage doors ignore them. The plan keeps them where Home 3D cuts it to some rooms: an opening filed under the room on the other side has left and right swapped.
- Front colour (#478): a placed item's `colors` and `materials` may also hold `front` (door and drawer fronts, a pack colour role of 1.7.0; `"#rrggbb"` and a material). Since version 6 `front` is a role of the closed set, like `white` and `wood`. Where fronts and carcass are told apart, the carcass is the `white` colour.
- A colour for a single wall (#460): a wall drawn on its own (`floors[].walls[]`) has an optional `color` (`"#rrggbb"`, `null` = the room's wall colour, outside rooms the facade colour), for both its sides. An optional key, so no bump.
- Floor colours (#644): a room's optional `floor_color` (`"#rrggbb"`, `null` = the material's own colour) colours its floor over `floor_material`. An optional key, so no bump.
- Windows (2.12.0): an opening may have `window`, the cover that opens the window itself (`"none"`: never), with `window_moves: "tilt"` when it tilts and does not turn, and `tilt_only: true` for a window with its hinge at the bottom. `cover` stays the blind. Optional keys, so no bump.
- Doors and windows that slide, fold or part (2.13.0): an opening's optional `action` says how its leaves move. For a door `"pocket"`, `"barn"`, `"fold"` or `"stable"` (`contact2` is then the upper half), for a window `"slide"`, `"fold"`, `"sash"`, `"awning"`, `"louvre"` or `"fixed"`, for a garage door `"side_hinged"` or `"side_slide"`. `leaf_count` (2 to 8) is the number of panels of `"slide"` and `"fold"`; `leaves: 2` opens them from the middle, and `hinge` is the side they go to. `leaf_finish: "wood"` also works for a barn door. `shape: "arch"` with `shape_low` (the height of the straight sides) works for a window, a door (since 2.14.1 with two leaves too) and a passage. `shape: "round"` (2.14.1) is a window in a circle, or in an oval when `width` and `height` differ. Open strings: a word that does not belong to the type, or that an older Home 3D does not know, draws the plain kind. Optional keys, so no bump.
- A flat (2.12.0): `settings.home_flat`, `{floor, floors}` or `null`: the floor the home is on (0 is the ground floor) and how many floors the building has (1 to 60). An optional key, so no bump.
- Sensors chosen by hand for a warning (#817): `settings.alert_sensors`, a list of up to 50 `{entity, kind}` with the kind `"smoke"`, `"co"`, `"gas"` or `"water"`, for a sensor without a device class. An optional key, so no bump: an older Home 3D keeps it and does not warn for it.
- Tiles of a phone's first screen (#860): `settings.home_tiles`, a list of 1 to 24 tiles in their order; `null` or missing: Home 3D chooses them. A tile is a text, or an object when it has choices of its own. The text (`ref` in the object) is `"lights"`, `"door"`, `"climate"`, `"night"`, `"covers"`, `"room:<id>"`, `"button:<id>"`, `"chip:<id>"`, `"view:<id>"` (a part of Home 3D's own view, #880: for example `"view:flows"`, `"view:tt"`, `"view:saved:<id>"`, `"view:floor:<id>"`, `"view:style:<id>"`) or an entity. The object may have `ref` (none: the tile only does something), `name`, `icon` (a Material Design name without `mdi:`), `show` (`"text"`, `"value"` or `"both"`), `value` (an entity whose value it shows), `attribute`, `tap` (`{action, target, data}` with the action `"more_info"`, `"toggle"`, `"navigate"` with a path as `target`, `"service"` with `domain.service` as `target`, or `"none"`; `"none"` with `view`, an id as after `"view:"`, switches or opens that part of the view, and an older Home 3D does nothing), `confirm` (`true`: a second tap), `button` (`false`: no on and off button) and `wide` (`true`: the whole width). What is absent is automatic. Only an administrator adds or changes a `"service"`. A list of texts with `"auto"` in it, or of exactly four texts, is one of the first kind: four places, and `"auto"` leaves a place to Home 3D. An optional key, so no bump.
- How an opening stands without a sensor (2.14.1): a door's, garage door's or glass sliding or hinged door's optional `open_rest` is how far it stands open in percent (0 to 100) while no contact and no motor says so. Absent or `null`: as before, a door half open (closed with `shut: true`), glass and a garage door closed. Only drawn so: it never counts as open.
- Links nobody has seen yet (#817): the top-level list `opening_links_new` holds the ids of the doors and windows that Home 3D linked to a sensor by itself. An id goes when somebody says yes or unlinks it, and the key goes with the last one. An optional key, so no bump.
- An item's `show_when` with an `entity` and no `when` hides the item only with `unavailable: "hide"` (#817). Until 1.25 an unavailable entity hid it without that.
- Room names (#458): a room's optional `label_offset` (`[x, z]` in metres, -100 to 100: its name moved from the room's middle, in the plan and in 3D; `null` or missing = in the middle) and the setting `label_scale` (0.5 to 2, the size of the room names in 3D; missing = 1). Optional keys, so no bump.
- Upper roof pitch (#479): a roof section's optional `pitch_upper` (degrees) sets the slope of the upper, flatter part of a **mansard** roof; `pitch_a` and `pitch_b` still set the steep lower part. The frontend keeps it in 5 to 60; `null`, missing or any other shape means 30 (the slope of every mansard drawn before), and a mansard's break and ridge position follow from it (a steeper upper slope raises the ridge, the break stays). The schema takes `null` or a number from 0 to 80 and the frontend clamps it. An optional key: older plans load unchanged and a section without it keeps 30 degrees. It came with version 6, so a Home 3D that does not know it (1.6.x) opens such a plan read-only.

## Card templates

Home 3D 1.8.0 adds the optional top-level key `card_templates` (beside `settings`), a list of up to 30 dashboard card
templates (#495). It came with plan version 7 (with `settings.surroundings.roofs`): a plan without the key loads unchanged, and an older Home 3D
(1.7.x) opens a version-7 plan read-only. Each entry has:

| Key | Meaning |
|---|---|
| `id` | The template's id, 1 to 60 characters. A card names it with `template: <id>`. |
| `name` | The name shown in Settings, up to 80 characters. |
| `aliases` | Optional: up to 10 earlier ids. A renamed template keeps its old id here, so cards that name it keep working. |
| `config` | The card options of the template, as in the card's YAML, without `type`, `template` and `home`. See [card-options.md](card-options.md). |

The options in a card's own YAML win over the template's `config`.

## Roofs for the neighbours' houses

`settings.surroundings.roofs` is an optional boolean (#491). See the surroundings table above. It is why the plan format is 7.

## TV view

A TV's own picks for the TV view (#764) are in the optional key `binds` of its item (`furniture[]`) or of the placed
player (`placements[]`), an object of names and entity ids. A missing name means automatic. The key needs no new plan
version: a Home 3D that does not know it keeps it.

| Name | Meaning |
|---|---|
| `tv_remote` | The `remote.` entity (or an LG TV's media player) that gets the keys. `"none"`: no remote. |
| `tv_camera` | The camera that sees the TV. |
| `tv_power` | What the power button uses: a script or scene is started, a button is pressed, anything else is turned on or off. `"none"`: no power button. |
| `tv_state` | An entity that says whether the TV is on (2.0.0): a socket, a ping, a sensor with a word such as `on`, `standby` or `offline`, or a player. It decides for the card, the icon, the lists and "Good night". While it does not answer, the players decide. |
| `tv_plays` | The media player that knows what plays on the TV (2.0.0), such as that of Plex or Jellyfin. Automatic: a Plex, Jellyfin or Emby player in the room of the TV, while its app is in front and it alone plays. `"none"`: only the TV's own players. |

## Show rules

Home 3D 1.9.0 adds the optional key `show_rules` to a placed device (`placements[]`) and a furniture item
(`furniture[]`), #535. It came with plan version 8. `null` or no key: the item behaves as before. The object has two
optional rules, `icon` (when the item's icon shows, #536) and `card` (when its floating card shows), each `null` or:

| Key | Meaning |
|---|---|
| `match` | `"all"` (the default): every condition must be met. `"any"`: one is enough. |
| `conditions` | Up to 12 conditions. An empty list always shows. |

A condition is one of two kinds:

| Key | Meaning |
|---|---|
| `type` | `"state"` or `"time"`. |
| `entity` | State: `"self"` (this item: the item's own main entity, looked up each time the rule is judged, never stored as an entity id, so a copied rule works on another item at once) or one fixed entity id. |
| `when` | State: `"on"`, `"off"`, `"state"` (one of the typed states), `"above"` or `"below"` (a number, strictly). |
| `state` | State, with `"state"`: the states to match, comma separated, any letter case. Empty matches any state. |
| `value` | State, with `"above"` or `"below"`: the number to compare with. Required for those two. |
| `unavailable` | State: an unavailable, unknown or missing entity counts as met (`"show"`, the default) or not (`"hide"`). |
| `start`, `end` | Time: `"HH:MM"`, both or neither (neither: all day). A start after the end runs over midnight, and the night belongs to the day it started. |
| `days` | Time: weekdays, `0` = Monday to `6` = Sunday. Empty or absent: every day. |

"On" and "off" use the same words as an item's `show_when` (the editor's **Object** row): on, true, home, open, opening against off, false, not_home,
away, closed, closing; a person or tracker anywhere but home is off. A condition that cannot be judged is left out of
its rule: "this item" on an item without an entity, or a kind a newer release added. A rule with no condition left
shows.

The icon setting of the item (Automatic, Always show, Without watts, Hide) decides whether the item may have an icon.
With an icon rule, the rule decides when; Hide still hides it. A hidden icon does not stop a tap, hold or double tap
on the item's 3D object. The editor shows every item.

The card rule decides when the item's floating card shows (#537): a device's power card, a TV's or speaker's card, an
inverter's plant card, a parked car's, a rack's, a bin's tag and a module card hung on the item. A hidden card takes its
line to the item with it. "This item" is the placed device's entity, or the furniture item's linked entity, else its
power sensor (an inverter). Two cards that belong to no item have their rule in the settings, with the same keys:
`settings.roof.hologram.card_rule` (the main solar card, the house balance; "this item" is the plant's main sensor:
`energy.solar`, else the power sensor of the first inverter or solar panel item in the plan, set by hand or found on
its device, else `energy.grid`) and `settings.household.card_rule` ("Today
in the household"; it has no sensor of its own, so a "this item" condition there is left out). A card the viewer
touched stays while its rule would hide it, until they touch something else or this device's hold time passes without a
touch on it (30 seconds by default, #543); a card in the larger view (#541) stays until it closes. "Hide this TV card on
this screen" works as before. The editor shows every card.
