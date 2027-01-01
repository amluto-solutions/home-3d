# Packs

A pack adds furniture, styles or a language to Home 3D. This page is about furniture packs first; most of it (the
folder, `pack.json`, installing, updates, links) is the same for all three. [Style packs](#style-packs) have a section
below, languages [a page of their own](languages.md).

A furniture pack adds items to the Home 3D library. Items are built from a few simple shapes (boxes, cylinders,
lofts, spheres, lathes and rounded boxes), like the built-in furniture, so they run just as smoothly on slow wall
tablets.

Packs are **data only**: JSON that Home Assistant checks against a schema before it keeps anything. A pack carries no
code, no pictures and no links. The schema and the limits live in `custom_components/home_3d/packs.py`; the same code
checks a pack on import and in `tools/fp3dpack.py`.

To find packs, or to share yours, go to the packs site: [packs.home3d.amluto.com](https://packs.home3d.amluto.com). Its
page [Make a pack](https://packs.home3d.amluto.com/help/authors) is the short way to a first pack. This page has every
detail.

This page describes **pack format v2**. Old single-file packs (format `fp3dpack`, version 1) still import; see the end
of the page.

## A pack is a folder

```
amluto.living/
├── pack.json                 the pack: id, name, publisher, licence
├── LICENSE                   optional, not read
├── README.md                 optional, not read
├── seating/
│   ├── bar_stool.json        one item per file
│   └── dining_chair.json
└── tables/
    └── side_table.json
```

- `pack.json` sits at the top of the folder.
- Every other `.json` file in the folder is one item. Subfolders (up to three deep) are only for keeping a large pack
  tidy, for example one folder per category; they mean nothing to Home 3D.
- File and folder names are lower case: letters, digits, `_` and `-` (file names may also contain `.`).
- An item file is named after its item: `seating/bar_stool.json` holds the item `bar_stool`.
- A `README`, `LICENSE`/`LICENCE`, `COPYING` or `CHANGELOG` file (optionally `.md` or `.txt`) at the top of the folder
  may come along and is ignored. Hidden files and folders (`.git`, `.github`) are skipped by the importer and the
  checker.
- Anything else (pictures, scripts, other files) makes the import fail.

A repository can hold several packs, one folder each (like `amluto-solutions/home-3d-packs`). Pick the repository folder
in the importer and every folder with a `pack.json` in it is imported as its own pack.

## pack.json

```json
{
  "format": "home3d-pack",
  "version": 2,
  "id": "amluto.living",
  "name": "Living",
  "publisher": "Amluto Solutions",
  "licence": "MIT",
  "release": 1,
  "description": "Everyday furniture for every room."
}
```

| Field | Required | Meaning |
| --- | --- | --- |
| `format` | yes | Always `"home3d-pack"`. |
| `version` | yes | Always `2`. |
| `id` | yes | `publisher.pack`: two lower-case names joined by a dot (letters, digits, `_`, `-`; up to 30 characters each), e.g. `amluto.ikea-uk`. |
| `name` | yes | The pack's name as people see it (1 to 80 characters). |
| `publisher` | yes | Who made the pack, as people see it (1 to 80 characters). |
| `licence` | yes | The licence of the pack's content as an [SPDX id](https://spdx.org/licenses/) such as `MIT` or `CC-BY-4.0`. A pack without a licence is refused. `"license"` is read as `"licence"`. |
| `release` | no | Release number of the pack (1 to 100000, default 1). A newer release of the same pack id replaces the installed one. |
| `description` | no | Up to 400 characters. |
| `release_note` | no | One line (up to 200 characters) on what this release changed. It is shown next to the update on the Extensions page, for the pack and for placed items that can take it. |
| `kind` | no | `"furniture"` (the default), `"style"` for a [style pack](#style-packs) or `"language"` for a [language pack](languages.md). A folder holds one kind. |
| `language` | language packs only | The language a language pack is for, e.g. `"fr"`. |

No other fields are allowed. The fields of older signed packs (`signature`, `licensee`, `instance`) are not
part of v2 and make a v2 pack fail.

## Item ids

An item's full id is the pack id, a slash and the item id: `amluto.living/bar_stool`. The item id is unique
within its pack (1 to 40 characters: lower-case letters, digits, `_`, `.`, `-`), so the full id is unique across
packs. In a saved plan, an item from a pack is stored with the furniture type `pack:amluto.living:bar_stool`.

## Placed items keep their recipe

The plan keeps a copy of the recipe of every pack item placed in it, in `recipes`, by furniture type. There is one
copy per item, however often it is placed:

```json
{
  "recipes": {
    "pack:amluto.living:bar_stool": {
      "pack": "amluto.living",
      "item": "bar_stool",
      "release": 1,
      "hash": "sha256:<hash of the recipe>",
      "commit": "<the commit its files came from, only for a pack installed from GitHub>",
      "recipe": {
        "id": "bar_stool",
        "name": { "en": "Bar stool" },
        "size": [0.42, 0.42, 0.75],
        "parts": [{ "shape": "cyl", "x": 0, "z": 0, "w": 1, "d": 1, "y": 0, "h": 1, "color": "wood" }]
      }
    }
  }
}
```

The views draw a placed item from the plan's copy, so:

- removing a pack leaves its placed items looking exactly as before;
- a newer release of a pack does not change items already placed; an item placed again later takes the same copy.
  Only updating the item replaces its copy (see [Updates](#updates)).

Home Assistant fills the copies in: when an item is placed (on save), and once for plans saved before copies
existed, from the packs installed then. A save that sends no copies (an older frontend, a script) keeps the copies the
plan has. Copies of items no longer in the plan are dropped. `hash` is the SHA-256 of the recipe's JSON with sorted
keys, so it can be compared with the installed item.

One copy is of an item nobody placed: a UniFi Protect camera without a look of its own is drawn as the model its
device reports, and the plan keeps that model's copy. So the camera looks the same without the pack, and on a tablet.
This copy follows the installed pack; it goes when the camera does.

## How the library loads

The browser never gets every recipe at once. Two websocket commands serve the library:

- `home_3d/packs/list` returns every offered pack (bundled, imported, your own items) with its fields, a `hash` of its
  items and an index of the items: every item field except `parts` and `symbol`, without the defaults the check
  fills in (`mount: "floor"`, `electric: false` and the like). That is enough to browse, search (readable and IKEA
  names, tags, UK synonyms), filter and size items. A pack's imported files stay in Home Assistant; only where it came
  from (`source.origin`) is listed. Your own items come whole, since the item editor works on them.
- `home_3d/packs/items` with `pack_id` and `items` (a list of item ids; leave it out for all) returns those items with
  their recipes, plus the pack's `release` and `hash`. Ids the pack does not have are left out.

The editor fetches a recipe when it first draws or places the item (a library card's picture, the hover preview,
adding the item), gathering the requests of a moment into one per pack, and keeps it while the pack's `hash` stays.
A view that only shows the plan, such as a wall tablet or a dashboard card, fetches no library at all: placed items
draw from the plan's recipe copies. The editor and the extensions page load the library when they open.

## Item files

```json
{
  "id": "bar_stool",
  "name": { "en": "Bar stool", "fr": "Tabouret de bar" },
  "size": [0.42, 0.42, 0.75],
  "group": "seating",
  "room": ["kitchen", "dining"],
  "tags": ["counter", "high"],
  "parts": [
    { "shape": "cyl", "x": 0, "z": 0, "w": 1, "d": 1, "y": 0.93, "h": 0.07, "color": "wood", "fix": "h" },
    { "shape": "cyl", "x": 0, "z": 0, "w": 0.12, "d": 0.12, "y": 0, "h": 0.93, "color": "metal" },
    { "shape": "cyl", "x": 0, "z": 0, "w": 0.8, "d": 0.8, "y": 0, "h": 0.03, "color": "metal", "fix": "h" }
  ],
  "symbol": [{ "shape": "circle", "x": 0, "z": 0, "r": 0.5 }]
}
```

### Required fields

- `id`: the item id; it must match the file name.
- `name`: the name by language code (`"en"`, `"fr"`, …; 1 to 10 languages, 1 to 80 characters each). English, then
  the first name, is the fallback for other languages. Write the English name first, as a readable name in UK
  words: "Wardrobe", "Hob", "Worktop", "Bedside table", "Cooker" (not a product name: that goes in `ikea`).
- `size`: the default size in metres as `[width, depth, height]` (0.01 to 10 each). In the plan every item can be
  resized freely; all parts grow with it, except the measures a part keeps with `fix`.
- `parts`: 1 to 60 parts (see below); an item built with a kit may have up to 400 parts and 160 symbol shapes.

### Parts

All measures of a part are **fractions of the item's size**:

- `x`, `z`: centre across and in depth (−0.5 to 0.5; the front is +z).
- `w`, `d`: width and depth (0.001 to 1).
- `y`: bottom (0 to 1 of the height); `h`: height (0.001 to 1).
- `shape`:
  - `box`: a box.
  - `cyl`: a cylinder. Its diameter is the smaller of `w` and `d`. With `axis: "x"` or `"z"` it lies down (wheels,
    rollers, pipes): its length is the extent along that axis and its diameter the smaller of the other extent and
    `h`.
  - `loft`: a box whose top face is another rectangle: `tx`/`tz` for its centre and `tw`/`td` for its size (default:
    the same as the bottom). Use it for sloped surfaces such as bonnets, windscreens and lamp shades; a thin loft
    with an offset top makes a slanted bar (a handrail).
  - `sphere`: a ball that fills the part's box, squashed when `w`, `d` and `h` differ (a pouffe, a globe lamp, a
    knob). See [Round shapes](#round-shapes).
  - `lathe`: a `profile` turned around the part's upright axis (vases, lamp bases, bowls, planters).
  - `rbox`: a box with rounded edges (cushions, mattresses, appliances, soft seats); `round` sets how round.
  - `shell`: a curved body lofted through cross-sections (car bodies, boats, bath tubs): `side` and `plan` give its
    side and plan views. See [Curved shells](#curved-shells).
  - `poly` (1.10.0): a flat outline `pts` pushed along `axis`, drawn as one closed piece lit like a box, with its
    outline when `edges` is set. See [Polygon parts](#polygon-parts).
- `color`: `#rrggbb` or a role of the built-in palette (`body`, `fabric`, `cushion`, `wood`, `white`, `front`, `metal`,
  `dark`, `glass`, `plant`, `pot`, `accent`, `paint`). Roles follow the look of the plan, so prefer them. `front` is
  the door and drawer fronts of a cabinet, kitchen unit or dresser (1.7.0): it is drawn like `white` until the placed
  item has a colour for it. An item with `front` parts lists "Fronts" and, beside it, "Carcass" (the `white` parts, the
  body behind the fronts) in the item panel. A front colour colours the carcass too until the carcass has a colour of
  its own, as a colour for the white parts always did. An item that has no `front` part is as it always was. `paint` is the body of a vehicle: the item panel offers ten base car colours and a hex value for it (the catalogue is in [vehicles.md](vehicles.md)). In the realistic
  look each role also has a material (`fabric` and `cushion` fabric, `metal` metal, `glass` glass, `white` gloss, the
  rest matt), which an editor can change per placed item in the item panel (matt, gloss, fabric, glass, metal or
  rattan weave); a `#rrggbb` part is matt.
- `top` (optional): another colour for the top face.
- `finish` (optional, 1.7.0): a colour role that a part in a colour of its own (`#rrggbb`, or a role like `dark`)
  follows. The part keeps its colour until the placed item has a colour for that role, then it takes it, sides and top
  (a gaming chair's red cover with `"finish": "fabric"`, a table's oak top with `"finish": "wood"`). A part drawn in
  the role itself needs no `finish`.
- `edges` (optional): glowing outlines: `true` (soft blue), `"glow"` (cyan like the walls) or `"faint"`.
- `rot` (optional): turn of the part around its own centre, in degrees around the vertical axis (−360 to 360), for
  spiral stairs or diagonal struts.
- `fix` (optional): the measures the part **keeps** when the item is resized: `"w"`, `"d"`, `"h"` or several
  (`"wdh"`). Legs, armrests, plates and handles keep their size and their distance from the item's edge, and the
  parts between them (seat, carcass) stretch. Per axis there is a fixed zone at each end and a middle that grows; a
  fixed part in the middle stays centred. When there is not enough room for the fixed parts (a very narrow item),
  everything scales as before.
- `glow` (optional, lamps): the part shines in the colour and brightness of the linked light. On a 3D printer it is
  the chamber light (see [3D printers](#3d-printers)). On an item with a `screen` that is no lamp it is Ambilight:
  LED strips round the back of a TV that shine in the screen's colour whenever the screen is lit
  (`amluto.living/tv_ambilight_55`). On a speaker without a screen it is the light ring, lit while it plays.
- `screen` (optional): the part is a screen (TV, monitor). The item can then be linked to a media player and its
  front (+z) shows the colour and picture of the running app, like the built-in TVs.
- `profile` (`lathe` only, required there): see [Round shapes](#round-shapes).
- `round` (`rbox` and `shell` only, optional): see [Round shapes](#round-shapes) and [Curved shells](#curved-shells).
- `side` (`shell` only, required there), `plan` and `taper` (`shell` only, optional): see [Curved shells](#curved-shells).
- `bind` (optional): the part is a **live part**: it moves or lights with the entity linked to one of the item's
  `slots` (a door opens, a drawer slides out). See [Live parts](#live-parts).
- `advent` (optional, 1.11.0): 1 to 4. The part (an Advent candle's flame) is drawn only from the n-th Sunday of Advent until 6
  January: one more flame on each Sunday, none for the rest of the year (`amluto.festive/deco/advent_wreath`; the date logic
  is `frontend/src/advent.ts`, ported from NeonPlan 3D 4.1.2, MIT, Mastershort).
- `spin` (optional): fan blades, `"y"` (about the upright axis, a ceiling fan) or `"z"` (about the front axis, a desk
  fan). They turn while the item's fan runs. See [Live parts](#live-parts).
- `reel` and `rim` (optional, 1.16.0): a filament reel of a printer's filament unit. See [Filament reels](#filament-reels-reel).
- `sweep` (optional, 1.12.0): a fan's head, which sweeps from side to side while the fan oscillates; the number is the
  share of the item's depth from its middle where it turns (its stand's pole). See [Fan heads](#fan-heads-sweep).

### Round shapes

A sphere, a lathe and a rounded box fill the part's box like the other shapes: they take `x`, `z`, `w`, `d`, `y`,
`h`, the colour roles, `top`, `edges`, `rot` and `fix`, and grow with the item. When `w` and `d` differ they are oval
seen from above. They are low-poly (12 points around, 8 on parts under 10 cm), so a room full of them stays smooth on
a wall tablet. In the plan a sphere and a lathe show as an ellipse as wide as they reach, a rounded box as a rectangle
with rounded corners. An item whose largest part is a sphere or a lathe casts a round shadow.

**Sphere.** Nothing more to set. A flat `h` gives a squashed ball; for a dome or half a ball, use a lathe.

```json
{
  "id": "pouffe_round",
  "name": { "en": "Round pouffe" },
  "size": [0.5, 0.5, 0.4],
  "group": "seating",
  "parts": [
    { "shape": "sphere", "x": 0, "z": 0, "w": 1, "d": 1, "y": 0, "h": 1, "color": "fabric" }
  ]
}
```

**Lathe.** `profile` is a list of 2 to 12 points `[radius, height]`, turned around the part's upright axis:

- `radius` is a fraction of the part's half width and half depth: `1` touches the part's box, `0` is the axis.
- `height` is a fraction of the part's height: `0` its bottom, `1` its top.
- Write the points from the bottom up the outside, like drawing the right half of the object's silhouette. A
  profile that starts or ends away from the axis is closed with a flat disc there, so the solid has no holes. A
  profile can come back down on the inside (a bowl): go up the outside, over the rim and down the inside.

```json
{
  "id": "vase_tall",
  "name": { "en": "Tall vase" },
  "size": [0.22, 0.22, 0.45],
  "group": "vase",
  "mount": "surface",
  "parts": [
    {
      "shape": "lathe", "x": 0, "z": 0, "w": 1, "d": 1, "y": 0, "h": 1, "color": "pot",
      "profile": [[0, 0], [0.55, 0], [1, 0.35], [0.4, 0.85], [0.5, 1], [0, 1]]
    }
  ]
}
```

A bowl, its hollow 15 % above the bottom:

```json
{
  "id": "bowl",
  "name": { "en": "Bowl" },
  "size": [0.3, 0.3, 0.12],
  "group": "deco",
  "mount": "surface",
  "parts": [
    {
      "shape": "lathe", "x": 0, "z": 0, "w": 1, "d": 1, "y": 0, "h": 1, "color": "white",
      "profile": [[0, 0], [0.6, 0], [1, 1], [0.9, 1], [0.55, 0.15], [0, 0.15]]
    }
  ]
}
```

**Rounded box.** `round` is the radius of the rounded edges as a fraction of the part's shortest side, from `0.01`
to `0.5` (default `0.2`). At `0.5` the shortest side is fully round, like a bolster.

```json
{
  "id": "floor_cushion",
  "name": { "en": "Floor cushion" },
  "size": [0.6, 0.6, 0.15],
  "group": "seating",
  "room": ["living", "kids"],
  "parts": [
    { "shape": "rbox", "x": 0, "z": 0, "w": 1, "d": 1, "y": 0, "h": 1, "color": "cushion", "round": 0.4 }
  ]
}
```

### Curved shells

A shell (#252) is a body lofted through cross-sections along the part's depth, for shapes a box with sloped sides
cannot make: a car's body, glasshouse and roof, a boat's hull, a bath tub. Like the other shapes it fills its part box
(`x`, `z`, `w`, `d`, `y`, `h`), takes the colour roles, `top`, `edges`, `rot` and `fix`, and grows with the item.

- `side` (required): 2 to 16 stations `[z, bottom, top]`, the side view. `z` runs along the part's depth from its
  back (`0`) to its front (`1`) and never goes down; `bottom` and `top` are fractions of the part's height. The shell
  starts at the first station and ends at the last, each end closed with a flat face.
- `plan` (optional): 2 to 16 points `[z, width]`, the plan view; `width` is a fraction of the part's width (default
  `1` all along). Narrow it at the ends for a rounded nose or tail.
- `round` (optional): the corner radius of every cross-section as a fraction of its shorter side, from `0.01` to `0.5`
  (default `0.25`; `0.5` is fully round).
- `taper` (optional): the width at the top of every cross-section against its bottom, from `0.1` to `1.5` (default
  `1`). Below 1 the sides lean in, like a car's glasshouse; the widest edge is the plan's width.

Between the stations the side and plan run as smooth curves that pass through every station and never overshoot, so
a few stations give a smooth body. The 3D view cuts a shell about 16 times along its length with 12 points round each
cross-section (at most about 450 triangles); on the tablet level only at its stations, with 8 points round (about a
quarter of that). Make windows a second shell in `glass` sitting on the body, and pillars a short slice of the
glasshouse a centimetre proud of it. In the plan a shell shows as its part's rectangle.

```json
{
  "id": "rowing_boat",
  "name": { "en": "Rowing boat" },
  "size": [1.4, 3.6, 0.6],
  "group": "outdoor",
  "parts": [
    {
      "shape": "shell", "x": 0, "z": 0, "w": 1, "d": 1, "y": 0, "h": 1, "color": "wood",
      "side": [[0, 0.35, 0.95], [0.15, 0.05, 0.85], [0.6, 0, 0.85], [0.92, 0.2, 0.95], [1, 0.6, 1]],
      "plan": [[0, 0.6], [0.3, 1], [0.7, 0.9], [1, 0.1]],
      "round": 0.45,
      "taper": 1.2
    }
  ]
}
```

The cars of `amluto.outdoor` (from release 3) are built this way: `tools/gen_vehicles.py` and `tools/gen_leaf.py`
write them.

A newer Home 3D shape in an older Home 3D is refused with `needs_update` (see below), so a pack that uses these
shapes needs a Home 3D version that knows them (shells: Home 3D after 0.2.1).

### Polygon parts

A `poly` part (1.10.0) is a flat outline pushed along an axis: a winder stair's wedge, a stringer's side view, a
sloped board or a plate of any shape, in one closed piece instead of layers of boxes. `pts` (needed, and only a `poly`
has it) lists 3 to 24 points `[a, c]` in order round the outline (either turn, no crossing). Each value is a fraction
of the part's own box (−0.5 to 0.5). `axis` says how it is pushed:

- `"y"` (default): a plate. `a` runs along x and `c` along z; it rises from the part's bottom over its height.
- `"z"`: a side view. `a` runs along x and `c` up the part's height (−0.5 is its bottom); it is pushed over the depth `d`.
- `"x"`: a side view. `a` runs along z and `c` up the part's height; it is pushed over the width `w`.

A version before 1.10.0 does not know `poly` and asks for an update. The packs repository supports 1.13.0 and later
only, so a pack that uses it is published.

```json
{
  "id": "winder_wedge",
  "name": { "en": "Winder wedge" },
  "size": [0.8, 0.8, 0.2],
  "parts": [
    { "shape": "poly", "x": 0, "z": 0, "w": 1, "d": 1, "y": 0, "h": 1, "color": "wood", "edges": "faint", "pts": [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5]] }
  ]
}
```

### Optional item fields

- `symbol`: up to 40 shapes for the plan's top view, in the same fractions: `rect` (`x`, `z`, `w`, `d`, `fill` for a
  filled one), `circle` (`x`, `z`, `r` as a fraction of the shorter side) and `line` (`x1`, `z1`, `x2`, `z2`).
  Without a symbol the plan draws the parts from above.
- `electric`: the item can be linked to a switch and a power sensor.
- `mount`: where the item sits: `floor` (default), `surface` (on the item below it, such as a coffee machine on a
  worktop), `wall` (bottom at `wall_y` metres, 0 to 3, default 1; such as a wallbox) or `ceiling` (hangs from the
  ceiling, such as a cooker hood or pendant lights).
- `surface`: its top carries other items (a table, a kitchen island, a workbench).
- `vehicle`: a vehicle; offered for parking spots. Put its body in the `paint` role so the item panel's car colours
  repaint it.
- `colors`: the item's own colour for a role, as `{"paint": "#a51c2c"}`: its parts in that role show this colour
  until the placed item is given one of its own, and the item panel's reset goes back to it. A car's colourways use it
  for their paint, so each looks as it should and can still be repainted. Roles left out follow the look.
- `role_names`: what the part drawn in a role is, as `{"white": "panels", "metal": "valves"}`: the item panel names
  that colour row so ("Panels", "Valves") instead of by the role's colour word. Names: `main`, `second`, `third`,
  `details`, `paint`, `trim`, `tyres`, `tyres_trim`, `wheels`, `windows`, `lights`, `frame`, `legs`, `seat`, `fabric`,
  `cushion`, `wood`, `metal`, `glass`, `plant`, `pot`, `case`, `panels`, `valves`, `grille`, `buttons`, `screen`,
  `top`, `base`, `fronts`, `handles`, `shade`, `carcass`. A role left out keeps a plain name: its material (Fabric, Wood, Metal,
  Glass …) or "Main colour", "Second colour", "Details"; a vehicle's are Paint, Tyres and trim, Wheels and Windows.
- `slots`: the slots the item's live parts are bound to, 1 to 8. See [Live parts](#live-parts).
- `hole`: stairs. When they reach the floor above, they cut the stairwell opening into that floor, like the built-in
  stairs; the steps rise from the front edge (+z) to the back.
- `opening`: with `hole`, the opening it cuts, as up to 24 outlines of 3 to 32 `[x, z]` points (fractions of the
  item's width and depth, -0.5 to 0.5), each one convex. Without it the opening is the item's whole footprint.
- `kit`: the kit the item was built with and its form values (`{"id": "stairs", "params": {...}}`); see
  [kits.md](kits.md). Home 3D draws the item from its parts; the kit is only needed to change it.
- `rack_frame`: the item is an empty rack (19 or 10 inch, its height in U); see [Racks](#racks).
- `light`: the item is a lamp and is linked to a light (or a switch). The value says how the light spreads in the
  room: `ceiling`, `downlight`, `spot`, `panel`, `pendant`, `floor`, `uplight`, `table`, `wall`, `strip`,
  `bollard` or `garden`.
- Library fields:
  - `group`: what the item is, which is its section in the library: `mine` (My furniture, the household's own
    items: kit items and custom items without a section go there by themselves), `sofa`, `seating`, `table`, `storage`, `bed`,
    `kitchen`, `appliance`, `bath`, `lamp`, `media`, `office`, `tech`, `network`, `heating`, `energy`,
    `household`, `deco`, `tray`, `frame`, `vase`, `cushion`, `throw`, `candle`, `plant`, `outdoor`, `kids`,
    `sport`, `pets`, `vehicle`, `stairs` or `architecture`.
  - `room`: up to 12 rooms the item is meant for: `living`, `dining`, `kitchen`, `bedroom`, `kids`, `bath`,
    `office`, `hall`, `utility`, `garage`, `garden`, `hobby`, `conservatory`, `loft`, `ensuite`, `cloakroom`, `bootroom`, `pantry`, `study`, `playroom`,
    `nursery`, `gym`, `cinema`, `games`, `laundry`, `workshop`, `shed`, `summerhouse`, `greenhouse`, `cellar`, `landing`,
    `porch`, `wardrobe`, `dressing`, `plantroom`, `balcony`, `terrace`, `carport`. Empty means any room.
  - `tags`: up to 12 more search words (1 to 30 characters each).
  - `family`: groups variants of one thing (a table in three lengths) into one library card; `variant` (text by
    language, like `name`) labels the variant's chip.
  - `ikea`: the IKEA product name (1 to 40 characters, such as `"KALLAX"`). Searching for it finds the item as well
    as its readable name does; the readable name stays the item's label.

  Without these fields Home 3D sorts the item by its words and its pack id; it finds variants by a size at the end of
  the id (`table_160`) and by the numbers in the name.

  The groups and their library sections:

  | Group | Section | Group | Section |
  | --- | --- | --- | --- |
  | `mine` | My furniture (first) | | |
  | `sofa` | Sofas | `household` | Household |
  | `seating` | Seating (chairs, stools, benches) | `deco` | Decoration (rugs, mirrors, anything else) |
  | `table` | Tables | `tray` | Trays |
  | `storage` | Cabinets & shelves (wardrobes, chests of drawers) | `frame` | Frames & pictures |
  | `bed` | Beds | `vase` | Vases |
  | `kitchen` | Kitchen (units, worktops, sinks) | `cushion` | Cushions |
  | `appliance` | Appliances (cooker, hob, fridge, washing machine) | `throw` | Throws |
  | `bath` | Bathroom | `candle` | Candles |
  | `lamp` | Lights | `plant` | Plants |
  | `media` | TV & audio | `outdoor` | Garden & outdoors |
  | `office` | Office | `kids` | Kids |
  | `tech` | Tech & smart home (switches, sockets, sensors) | `sport` | Fitness |
  | `network` | Network (router, switch, access point, NAS) | `pets` | Pets |
  | `heating` | Heating & climate | `vehicle` | Vehicles |
  | `energy` | Energy | `stairs` | Stairs & railings |
  | | | `architecture` | Architecture |

  **Other words for a thing.** The library knows the common other words for many things, UK word first: an item
  named "Induction cooktop" is found by `hob`, a "Countertop" by `worktop`, a "Closet" by `wardrobe`, and the other
  way round. A plural finds the one (`blinds`, `shelves`). A pack needs no `tags` for these; use `tags` for words the library does not know. The list lives in
  `frontend/src/vocabulary.ts` (`SYNONYMS`), next to the group and room ids.

No other fields are allowed, in an item or in a part.

### 3D printers

An item whose id names a 3D printer (`3d_printer`, `3d_printer_enclosed`, `resin_3d_printer`, …) and is `electric`
shows the printer it is linked to. Link it to one entity of the printer's Home Assistant device, usually its print
status sensor; Home 3D finds the rest on the same device, whatever integration made it:

- while a print runs (or is paused), a ring on the item's top fills with the print's progress (a sensor in `%` whose
  name says progress);
- its `glow` parts shine while the printer's light (its chamber light) is on, in that light's colour;
- a tap opens the printer's camera when its device has one (an own tap action set in the editor still wins).

`amluto.makers/3d_printer` is one; see its file for a model to start from.

### Camera models

An item tagged `security camera` is a camera model: the editor offers it under *Camera model* for every placed camera.
It is only the camera's look; the camera keeps its live view, field-of-view wedge and actions. Make the lens look
along +z, like any item's front. A `ceiling` item (a dome, a turret) moves the camera to the ceiling and a `wall`
item to the wall, with the camera's pin in the middle of the item; the wedge keeps its angle, reach and tilt.

A tag with a number in it names the model as Home Assistant's device registry reports it, such as `g4 pro` or
`rlc-810a`. A camera whose device reports that model (with or without UniFi's `UVC` prefix, or a longer name that
starts with it, like `G5 Turret Ultra` for `g5 turret`) shows it as the model *the device reports*, and a camera placed
from now on gets that look straight away. Cameras already in the plan keep their look until one is chosen. The
UniFi cameras in `amluto.unifi/tech/` (`unifi_g3_flex`, `unifi_g4_pro`, `unifi_g4_dome`, …) are examples.

### Energy devices

An `electric` item takes part in the energy flow by its `family`, like the built-in meter, inverter, home battery
and wallbox. The editor then offers the same links as for the built-in one, and the cables run to and from it:

| `family` | Plays the part of | Links |
| --- | --- | --- |
| `consumer_unit`, `energy_monitor` (a CT clamp box), `meter` | the meter: where the cables meet, the grid comes in | power (the grid, + = import), export |
| `inverter` | an inverter: the solar fields' and panels' cables end here, it feeds the meter | power (its solar output) |
| `home_battery`, `power_station` | a battery: on the nearest inverter of its floor, else on the meter | power, charge, state of charge |
| `ev_charger`, `ev_charger_<brand>` | a wallbox: its cable has its own colour | power, status |
| `solar_panel` | a solar panel placed as an item (a garden array, a balcony panel): a cable to the nearest inverter of its floor, else to a battery there, else to the meter | power (its own output, optional) |

A `meter` tagged `gas` or `water` is a gas or water meter and plays no part. Every other electric item (a smart plug,
a heat pump) is a consumer once it has a power sensor. The meter, inverter, battery and solar panel are never
consumers, even when their power sensor is placed on its own as well: a discharging battery is a source (the green
share of the cables' colour), a charging one draws through its own cable. A consumer inside a circuit that has its
own meter (a circuit monitor's channel placed in the plan) names that circuit's power sensor under *Inside circuit*:
it keeps its own watts and its own branch, but the circuit's cable and the house total count those watts only once. Plans made before this
existed keep counting such a plug twice until its circuit is set on the item, and the editor says so under every device that has a power
sensor but no circuit. A hot-water cylinder whose id starts with `hot_water_cylinder`
also takes a `water_heater` entity. `amluto.devices` has one of each in `energy/` and `heating/`.

### Smart-home devices

`amluto.devices` holds models of smart-home devices. A few `family` values decide what the item's Device field
offers (the entities of these families are listed by their kind):

| `family` | Device field offers |
| --- | --- |
| `entity_marker` | any entity: a sensor or switch marker that stands for a device without a model |
| `thermostat` (also `radiator_trv`, `radiator_valve`) | `climate` entities |
| `video_doorbell` (any item tagged `doorbell` or `camera`) | `camera` entities, and the device's switches |
| `sensor`, `water_meter`, `smoke_alarm` | `sensor` and `binary_sensor` entities |
| ids ending `gas_boiler`, `combi_boiler`, `heat_pump_indoor` … | `water_heater` and `climate` entities |

### Robot vacuums and robot mowers

An item whose id ends in `robot_vacuum` (`amluto.kitchen-bath/robot_vacuum`) is a dock with its robot and takes a
`vacuum` entity; one whose id ends in `robot_mower` (`amluto.outdoor/robot_mower`, 1.11.0) takes a `lawn_mower`
entity. Draw the dock at the back and the robot in front of it: parts whose centre lies more than 5 % of the depth in
front of the middle are the robot, and its largest cylinder (a robot vacuum's body, a mower's blade disc) is the
middle it turns about. In 3D the dock stays where it is placed and the robot drives: a vacuum lanes through its room
while it cleans, a mower over the lawn by its dock (a lawn area of the plan it stands on or within 3 m of, else a lawn
item from the library) while it mows, around the furniture on it and the beds, ponds and paths in it. Both go back to
the dock when they return and wait in front of it when docked; a paused mower stops where it is.

### Roof window blinds

An item whose id starts with `roof_window` and ends with `_blind` (`roof_window_mk04_blind`) and is `electric` has a
blind that follows a cover, like a motorised curtain: link it to the blind's cover (or a switch that drives it). Its
`fabric` parts, other than cylinders, are the blind: lofts that lie on the slope from the window's low edge up to its
high edge. Open, the blind runs up the slope to its top edge; closed, it covers the pane. The run time, a live
position sensor and the other direction are set like a curtain's.

### Curtains and blinds that follow a cover

A `mount: "wall"` item that is `electric` moves with its cover (or a switch that drives it) when its id has one of these
ends. An older version of the app shows the item standing still, so the pack stays usable there.

| Id ends with | What moves |
| --- | --- |
| `_curtain_motor` | Its `fabric` parts are the folds: opening, they gather at both ends (or at one, as the item's side is set) |
| `_roll_motor` (2.11.0) | Its `fabric` parts, other than cylinders, hang from their top edge and get shorter as it opens: a roller, Roman or pleated blind, a roller shutter, an insect screen. Give the box, the rails and the roller another role |

Draw both closed. Shutters that swing, slide or tilt use `bind` with `open`, `slide` or `tilt` and a slot that takes
the domain `cover`.

### What fits a window

A blind, a curtain, a shutter, a film, an insect screen or an awning that is put at a window or a glazed door takes that
one's place and size and goes with it. The app knows such an item by the words of its id, not by a field, so an older
version still loads the pack:

| Words in the id | Where it hangs, and how large |
| --- | --- |
| `blind`, or the end `_roll_motor` | Inside, over the glass and the frame |
| `curtain`, `curtains`, `drapes`, `voile` | Inside, wider than the window and from above it. Made for the floor (`wall_y` under 0.3 m, or no `wall_y`): down to the floor |
| `cafe_curtain`, `net_curtain_half`, a shutter ending with `_cafe` | Inside, the lower half |
| `valance` at the end | Inside, along the top with its own height |
| `film` at the end | On the glass |
| `shutter`, `shutters` | Outside. With `plantation`, `solid_panels`, `doors_patio`, `sliding_track`, `interior` or `inside`: inside |
| `roller_shutter`, `external_` at the start, `grille` | Outside, with room for the box above |
| `awning` | Outside, along the top with its own height and depth |
| `insect_screen`, `pollen_screen` at the start; `insect_door`, `fly_curtain`, `door_curtain` | On the side it is put; the last three at any door |

Accessories (a bare pole, a chain motor, a strap winder), roof windows, bay and arched windows are left out. Parts with
`fix` keep their measures when the item takes another size.

### Architecture items and openings

Doors, windows, garage doors and roof windows that cut a wall or a roof are **openings** and **roof windows** of the
plan, not library items; they follow contacts and covers. The architecture items in `amluto.household` are for what
those cannot show, or for places without a wall or a roof to cut:

| Item | In a wall or roof of the plan | The library item |
| --- | --- | --- |
| Roof window with blind | A roof window on a roof face: blind, window motor, contact | A window on a sloped ceiling the plan has no roof for (a loft room); its blind follows a cover |
| French doors | The opening's **French doors** preset | Doors for a garden room, a summerhouse or a shed drawn from items |
| Up-and-over garage door | A garage door opening with the style **Up-and-over door**: it tilts up into a canopy with its cover | The door's look for a garage drawn from items |
| Bay window | Draw the room's outline with the bay and put a window on each side | A bay that stands in front of a window opening |
| Chimney breast, half-wall with cap | A free wall can be low, but has no cap | The breast (plain, with an open fireplace or a mantelpiece) and the capped half-wall |

### Live parts

Live parts make an item move with Home Assistant: a door opens with its contact, a drawer slides out, an oven or a
dishwasher door folds down, a washing machine's drum turns while it runs, a tank fills with its level and a status
light shows green (fine), grey (off) or red (a fault, pulsing). Fan blades turn while the fan runs.

You need two things:

1. **Slots** on the item (`slots`): what the item panel asks an entity for. Each slot has an `id` and a `kind` (or a
   `name` of its own); the person who places the item picks one entity per slot under **Live parts**.
2. **A `bind` on each part that moves**: the slot it follows and what it does. Parts with the same `bind` move together
   as one piece (a drawer front and its handle).

In 3D a live part is its own small model, so the rest of the item is never drawn again: a live part costs nothing
while nothing moves. It takes the placed item's colours and materials and keeps its edges. In the plan, the library
pictures and previews the item is drawn as it is in the file: closed, full, in its own colours. So draw every live
part **at rest**: doors and drawers closed, a tank full, a status light in its own colour.

**Without an entity** a part stays as drawn. An item with **one slot** takes the item's own entity for it (its main
link) when that entity is of a kind the slot takes: an oven's power switch does not open its door, a door contact
does. With two or more slots, each slot needs its own link.

#### A worked example

A sink base unit with a drawer, a door and the status light of a leak sensor under the sink. The tests use this very
example (`frontend/src/live-parts.test.ts` and `tests/test_packs.py`), so it always passes the checks.

<!-- live-example -->
```json
{
  "id": "base_unit_live",
  "name": { "en": "Sink base unit (live example)" },
  "size": [0.6, 0.58, 0.88],
  "group": "kitchen",
  "room": ["kitchen"],
  "slots": [
    { "id": "door", "kind": "contact" },
    { "id": "drawer", "kind": "drawer" },
    { "id": "status", "kind": "status", "name": { "en": "Leak sensor" } }
  ],
  "parts": [
    { "shape": "box", "x": 0, "z": -0.04, "w": 0.94, "d": 0.88, "y": 0, "h": 0.11, "color": "dark", "fix": "h" },
    { "shape": "box", "x": 0, "z": -0.03, "w": 1, "d": 0.94, "y": 0.11, "h": 0.89, "color": "body" },
    {
      "shape": "box", "x": 0, "z": 0.46, "w": 0.98, "d": 0.04, "y": 0.78, "h": 0.21, "color": "white", "edges": "faint",
      "bind": { "slot": "drawer", "kind": "slide" }
    },
    {
      "shape": "box", "x": 0, "z": 0.49, "w": 0.4, "d": 0.02, "y": 0.87, "h": 0.025, "color": "metal",
      "bind": { "slot": "drawer", "kind": "slide" }
    },
    {
      "shape": "box", "x": 0, "z": 0.46, "w": 0.98, "d": 0.04, "y": 0.12, "h": 0.65, "color": "white", "edges": "faint",
      "bind": { "slot": "door", "kind": "open", "hinge": "left", "amount": 100 }
    },
    {
      "shape": "box", "x": 0.4, "z": 0.49, "w": 0.03, "d": 0.02, "y": 0.52, "h": 0.2, "color": "metal",
      "bind": { "slot": "door", "kind": "open", "hinge": "left", "amount": 100 }
    },
    {
      "shape": "sphere", "x": -0.4, "z": 0.41, "w": 0.03, "d": 0.02, "y": 0.035, "h": 0.04, "color": "accent",
      "bind": { "slot": "status", "kind": "blink" }
    }
  ]
}
```

Linked to a door contact, a drawer contact and a leak sensor, the door swings out by 100° about its left edge, the
drawer slides out by 45 % of the unit's depth and the light turns red while the sensor reports a leak.

#### `bind`: what a part does

| `kind` | The part … | `amount` (optional) | Other fields |
| --- | --- | --- | --- |
| `open` | turns about an edge of the parts it moves with, at their front | degrees, 0 to 180 (default 95) | `hinge`: `left` (default), `right`, `top`, `bottom` or `back` (a lid that lifts at the front) |
| `slide` | slides out to the front, or sideways | a share of the item's depth (of its width with `to`), 0 to 1 (default 0.45) | `to`: `left` or `right` (a sliding door) |
| `spin` | turns about the middle of its parts while its entity is on or running | turns a minute at full speed, 0 to 180 (default 60) | `axis`: `y` (default, upright), `x` or `z` |
| `level` | fills from its bottom up to the entity's share (a percent, or 0 to 1) | | |
| `blink` | is a status light: green while on or fine, grey while off, red and pulsing for a fault, a problem or unavailable. An `alarm_control_panel` shows disarmed green, armed away steady red, armed home, night or vacation (and arming or pending) amber and triggered pulsing red; a `lock` shows locked green, unlocked amber and jammed pulsing red; a `siren` that is on pulses red | | |
| `glow` | glows in its own colour while on, dim while off | | `flicker` (1.11.0): `true` makes it waver like a flame while on (a bonfire, a candle, a torch) |
| `tilt` | tilts about its own middle as its entity's share rises (a louvre that opens with a cover) | degrees at full, 0 to 180 (default 90) | `axis`: `x` (default, about its length from side to side) or `z` (front to back); `piece` |
| `travel` (1.11.0) | travels by its entity's share: along a straight line (`run`) or a path (`path`, #613): at 0 % where it is drawn, at 100 % at the end; it speeds up and slows down smoothly, at about 0.6 m a second and never in under four seconds end to end | | `run`: `[x, y, z]`, how far it goes as shares of the item's width, height and depth (−4 to 4; x turns round for a mirrored item); or `path`: 2 to 64 points `[x, y, z, heading]`, placed as a part is (shares of the item's width, height and depth, x and z from its middle, y from its floor, −4 to 4) with the heading in degrees about the upright (counter-clockwise seen from above, −1080 to 1080). One of `run` and `path` is required. The first point is a point of the part as it is drawn; the part goes along the points by distance with that point on the path, and turns about it by the change in heading from the first point (eased over about 0.4 m, so a corner never turns it at once; write 270, not −90, to keep turning the same way). A mirrored item turns the other way. `fold` (optional): degrees it is folded up while parked at either end, unfolding over the first and last 8 % of the way; `hinge` (with `fold`): the edge it folds about, at the top of that edge, `back` (default), `left` or `right` |

`slot` is the id of one of the item's slots. Left, right and the front are seen from the front of the item (+z), as
everywhere in a recipe; a mirrored item hinges on the other side by itself. Typical uses:

- A door: `{ "slot": "door", "kind": "open", "hinge": "left" }`; a wardrobe's right door `"hinge": "right"`.
- An oven, a dishwasher or a drop-down flap folds down: `"hinge": "bottom"`, `"amount": 90`. A wall cabinet's lift-up
  door: `"hinge": "top"`.
- A drawer: `{ "slot": "drawer", "kind": "slide" }`; a deep pan drawer `"amount": 0.6`.
- A lid hinged along its back edge (a chest freezer): `{ "slot": "lid", "kind": "open", "hinge": "back", "amount": 70 }`.
- A sliding door: `{ "slot": "door", "kind": "slide", "to": "right", "amount": 0.4 }` slides 40 % of the item's width to the
  right (seen from the front). Give each door its own `to` (or `amount`), so each moves as a model of its own; a door in
  front of another one slides past it.
- Two doors that open together: the same `bind` on both would turn them about one edge, so give each door its own
  `bind` with its own hinge on the same slot (`{ "slot": "doors", "kind": "open", "hinge": "left" }` and
  `"hinge": "right"`). To open them apart, give each its own slot (`door_left`, `door_right`).
- A louvred roof: give each blade `{ "slot": "roof", "kind": "tilt", "piece": 1 }`, `"piece": 2` and so on. Parts with
  the same `bind` move as one model about the middle of them all; a different `piece` (1 to 99) makes each blade a model
  of its own that tilts about its own middle. A cover's position (0 % shut, 100 % upright) drives it; a cover that only
  tilts gives its tilt position.
- A washing machine's drum: `{ "slot": "running", "kind": "spin", "axis": "z" }`, with a slot of kind `power` (it turns
  while the power reading is above 5 W or the switch is on).
- A water tank's level: `{ "slot": "fill", "kind": "level" }`, with a slot of kind `level`.
- A stairlift (`amluto.household/stairs/stairlift_straight`): the carriage `{ "slot": "position", "kind": "travel", "run": [0.86, 0.83, 0] }`
  climbs its rail; the seat `{ ..., "fold": 85, "hinge": "back" }` also folds up in front of its backrest while parked at
  the bottom or the top. The slot takes a position % (sensor, number, cover) or on/off (on: at the top). A through-floor
  lift's car `{ "slot": "floor", "kind": "travel", "run": [0, 1, 0] }` rises one item height, through the aperture the
  item (`hole` with an `opening`) cuts into the floor above.
- A stairlift round the turn of an L or U stair (the stair kit, #613): the carriage `{ "slot": "position", "kind": "travel",
  "path": [[-0.37, 0.06, 0.39, 0], [-0.37, 0.39, 0.25, 0], ..., [0.12, 0.78, -0.42, 90]] }` follows the rail's points with
  their headings: its seat stays level and turns with the rail round the landing or the winders.

What counts as open or on: `on`, `open`, `opening`, `home`, `playing`, `running`, `cleaning`, `printing`, `charging` and
the like; a cover or a valve by its position; a number above 5 (watts) or as a percent.

#### `slots`: what the item asks an entity for

| Field | Required | Meaning |
| --- | --- | --- |
| `id` | yes | Lower-case letters, digits and `_`, up to 24 characters. Every slot has at least one part bound to it, and every bound part names a slot of the list. |
| `kind` | `kind` or `name` | What the slot is. It names the picker (in every language of Home 3D) and says which entities fit. |
| `name` | `kind` or `name` | Its own name by language, like an item's `name` (`{ "en": "Leak sensor" }`). It wins over the kind's name. |
| `domains` | no | Up to 8 entity domains it takes (`["binary_sensor", "cover"]`). They win over the kind's. |

| Slot `kind` | Picker | Domains it takes |
| --- | --- | --- |
| `contact` | Door contact | `binary_sensor`, `cover`, `input_boolean`, `lock` |
| `drawer` | Drawer contact | `binary_sensor`, `cover`, `input_boolean` |
| `fan` | Fan | `fan`, `switch`, `input_boolean`, `binary_sensor`, `sensor` |
| `level` | Fill level | `sensor`, `number`, `input_number`, `cover`, `valve` |
| `progress` | Progress | `sensor`, `number`, `input_number` |
| `status` | Status light | `binary_sensor`, `sensor`, `switch`, `device_tracker`, `input_boolean`, `update`, `vacuum`, `lawn_mower` |
| `power` | Running (switch or power) | `switch`, `sensor`, `binary_sensor`, `input_boolean`, `media_player`, `climate`, `water_heater` |
| `glow` | Light | `light`, `switch`, `binary_sensor`, `input_boolean`, `media_player` |

The plan keeps the links in the placed item's `binds` (slot id to entity id, see [Plan format](plan-format.md)). The
library marks an item with slots with ✨, and its **Live** chip shows only such items.

#### Fan blades: `spin`

Fan blades need no slot: mark each blade (and the hub, if it should turn too) with `"spin": "y"` for a ceiling fan or
`"spin": "z"` for a desk or pedestal fan. All the item's `spin` parts turn as one about their middle. They turn with
the item's fan: a pack lamp with fan blades (an item with `light`) gets a **Fan** picker beside its light, as the
built-in ceiling fan does, and turns at the fan's speed; any other item turns with its own entity (a fan at its speed,
a switch at a middle pace while it is on). A part has either `spin` or `bind`, not both.

Fan blades turn the other way while the fan runs in reverse (Home Assistant's `direction`, a ceiling fan's winter
mode); they speed up and coast down rather than jump to a speed (1.12.0).

#### Fan heads: `sweep`

A desk, pedestal or tower fan's head sweeps from side to side while its fan oscillates (`oscillating`, 1.12.0): mark
each part of the head (the motor, the guard, the blades) with `"sweep"` and the share of the item's depth from its
middle where it turns, the stand's pole (`-0.5` to `0.5`, `0` for the middle), e.g. `"sweep": -0.2`. The head turns
40° to either side and back in about 12 seconds, slowing at either end like a pendulum; turned off, it stops where it
is. The item's `spin` parts sweep with it. A part has `sweep` or `spin` or `bind`, only one of them. Home 3D before
1.12.0 asks for an update for an item that uses it, and `tools/publish_packs.py` holds such a pack back.

#### Filament reels: `reel`

The reels of a printer's filament unit (a Bambu Lab AMS) follow the real ones (1.16.0). Mark the wound filament of each
reel with `"reel"` and its slot, 1 to 24 in the order of the units (`"reel": 1` for the first slot of the first unit).
It takes the real reel's colour and gets thinner about its `axis` as the filament is used; an empty slot shows no reel.
Mark the sides and the core of an open spool with the same `"reel"` and `"rim": true`: they come and go with the reel
but keep their size and colour. The item needs no slots: it is a printer (its id contains `3d_printer`) or one of the
`bambu_ams` units, linked to the printer or to the unit. Without a link the reels stay as drawn. A part has `reel` or
`spin` or `sweep` or `bind`, only one of them. Home 3D before 1.16.0 refuses an item that uses it, and
`tools/publish_packs.py` holds such a pack back. `tools/live_ams.py` marks the reels of our own models.

#### Our own cabinets

Home 3D's own wardrobes, chests of drawers, bedside tables, sideboards, TV benches, display cabinets, shoe cabinets and
hall and bathroom cabinets (the `amluto.bedroom`, `amluto.ikea-uk` and `amluto.kitchen-bath` items with a ✨) are live.
`tools/live_cabinets.py` makes them from the plain items and is the repeatable step (a second run changes nothing): it
binds each door and drawer front, with its handles, to a slot and adds what an open door or drawer shows.

- A **chest** has one `drawer` slot per drawer (`drawer_1` ...), named by its place ("Top drawer", "Second right drawer"); the
  drawer slides out and carries a box (a bottom and two sides) behind its front.
- A **wardrobe, cabinet or TV bench** has one `door` slot (`contact`): all its doors open together. Doors open outwards,
  each column of doors about its own edge, so each column has its own `hinge` and a slightly different `amount` (100, 96,
  92 ...): parts with the same `bind` would turn about one edge as one piece. Stacked doors of one column swing together.
- A **shoe cabinet's** tip-out compartments are `open` parts with `"hinge": "bottom"` and a slot each (`flap_1` ...).
- A **solid** cabinet (one block for the carcass) gets a thin dark recess behind each front, so an open door shows a
  recess and not a flat face. A cabinet without side panels gets no drawer boxes (they would show from the side).
- The closed item is unchanged: parts added inside stay hidden behind the fronts, and an item without a `symbol` gets one
  drawn from its old parts (the top view shows the parts seen from above, and the new ones are inside).

`tools/live_ikea_more.py` does the same for the IKEA UK items that `live_cabinets.py` does not read: desks and drawer
units (a drawer unit with more than 8 drawers lets its lowest drawers share a slot, as a slot is one drawer contact),
day-beds, loft beds (their drawers have no side panels, so the fronts slide alone and shorter), the washing machines and
washer-dryer (`door` and `running` slots; paddles in a dark drum opening turn while the machine runs) and the microwave
oven. The MICKE desks get a drawer unit with a drawer in a box and a door, and a second drawer under the top on the wide desk.
It reads each item from a list, not by guessing, and a second run changes nothing.

#### Older Home 3D versions

A part of kind `travel` (and its `run`, `path` and `fold`) came in 1.11.0: older versions ask for an update. The packs
repository supports 2.0.0 and later only, so a pack that uses it is published.

`bind`, `spin` and `slots` came in Home 3D 1.6.0. Older versions refuse an item that uses them (an unknown field), so
`tools/publish_packs.py` knows the version of each such field (`MIN_HOME3D_VERSION` decides whether a pack is held
back, see "Publishing the packs"). From 1.6.0 on, a part or slot field that a later version adds asks for an update (`needs_update`) instead
of breaking the pack.

The role `front` and a part's `finish` came in 1.7.0 and ask older versions for an update the same way
(a part drawn in `front`, a `front` colour or name in an item's `colors` or `role_names`, a part with `finish`).
Bedroom & kids (`front` drawer fronts) and Outdoor (`finish`) use them.

A glowing part's `flicker` (1.11.0, `amluto.celebrations`) asks older versions for an update the same way.

### Racks

The whole rack feature (placing, filling, linking to Home Assistant, the card, voice) is described in [racks.md](racks.md); this section is the pack format.

An item with a `rack_frame` is an empty 19-inch or 10-inch rack. Its `parts` draw the frame like any other item;
the spec says how many rack units (U) it has and where they sit, so Home 3D can mark them and fit rack-mount gear
into them (see "Rack-mount gear" below). It places, moves and rotates like any other item.

```json
{
  "id": "wall_cabinet_6u",
  "name": {"en": "Wall cabinet 19-inch 6U"},
  "size": [0.6, 0.45, 0.37],
  "group": "network",
  "mount": "wall",
  "wall_y": 1.2,
  "rack_frame": {"u": 6, "form": "wall_cabinet", "door": "glass"},
  "parts": [
    {"shape": "box", "x": 0, "z": -0.02, "w": 1, "d": 0.96, "y": 0, "h": 1, "color": "dark"},
    {"shape": "box", "x": -0.389, "z": 0.35, "w": 0.026, "d": 0.033, "y": 0.14, "h": 0.72, "color": "metal"},
    {"shape": "box", "x": 0.389, "z": 0.35, "w": 0.026, "d": 0.033, "y": 0.14, "h": 0.72, "color": "metal"}
  ]
}
```

| Field | Value | Default |
| --- | --- | --- |
| `u` | Height in rack units, a whole number from 1 to 60. 1U is 44.45 mm. | required |
| `form` | `frame2` (2-post relay rack), `frame4` (4-post open frame), `cabinet` (4-post cabinet), `wall_frame` (wall-mounted frame) or `wall_cabinet` (wall-mounted cabinet), as NetBox names them. | required |
| `width` | `19` or `10` (inches). | `19` |
| `door` | A cabinet's front door: `none`, `glass`, `mesh` or `solid`. Only a cabinet has one. | `none` |
| `start_u` | The number of the lowest U, 1 to 100. | `1` |
| `desc` | `true`: the numbers run from the top down. | `false` |
| `mount_depth` | Metres from the front rails to the rear rails, 0.05 to 1.5: the deepest gear that fits. | from the item's depth |
| `bottom` | Metres from the item's bottom to the bottom of its lowest U (a plinth, castors), 0 to 2. | the U space centred in the item's height |

The spec must fit its item, or the pack is refused (`invalid_content`):

- the panels fit the width: 482.6 mm for 19 inches, 254 mm for 10 inches;
- `bottom` plus `u` x 44.45 mm fit the height, and `mount_depth` the depth;
- a `wall_frame` or `wall_cabinet` has `"mount": "wall"`; any other form stands on the floor or a desk (`floor` or
  `surface`).

A form, width or door this version does not know yet asks for an update (`needs_update`).

The rails sit centred across the width, 450.85 mm apart for 19 inches (222.25 mm for 10 inches). Gear goes in from
the front (+z): the front rails stand 80 mm behind a floor cabinet's front, 60 mm behind a wall cabinet's, 20 mm behind
a wall frame's and at the front of an open frame; a 2-post rack holds gear on its posts in the middle of its depth. The
3D view draws a tick on both front rails at every U (a longer one every fifth). A rack resized in the editor keeps its
number of U and its U height; squeezed below its U space, the units shrink to fit.

In the plan, a cabinet with a door shows the door's swing as a dashed quarter circle in front of it (hinged on the
left, as wide as the cabinet), so the room it needs to open stays clear.

The bundled racks in `amluto.it` (`network/rack_*.json`) are written by `node tools/rack-frames.ts` from the list
in `frontend/src/rack-catalogue.ts`, which draws each frame from its spec (`rackFrameParts` in
`frontend/src/rack-frame.ts`); a test fails while a file differs. To add a bundled rack, add it to that list and run
the tool. The catalogue (33 racks) and where each size comes from are in [rack-frames.md](rack-frames.md). Other packs may draw their racks any way they like.

### Rack-mount gear

An item with a `rack` spec is rack-mount gear: a switch, a patch panel, a blanking plate. It can still be placed on
its own like any item, and it can go into a rack: in the editor, choose a placed rack and press **Edit rack**. The
sheet shows the rack's U positions numbered down both sides; pick gear from the list and tap the lowest U it should
take. Tap gear in the rack to move it a U up or down, move it to another U, rename or delete it. Gear that would
overlap other gear, stick out of the rack or not fit is refused, with the U and the gear in the way in red.

A rack with gear shows a **front view** in its item panel: the rack with every U numbered on both sides and each piece
of gear drawn from its own parts at its U, with its name across it. In the 2D view, tap a rack with gear to see the
same drawing (sized for a wall tablet: 1U is at least 24 px tall). A rack that is linked to a device keeps its tap
for that device.

```json
{
  "id": "switch_24_1u",
  "name": {"en": "Switch 24-port 1U"},
  "size": [0.4826, 0.25, 0.0437],
  "rack": {"u": 1},
  "parts": [{"shape": "box", "x": 0, "z": 0, "w": 1, "d": 1, "y": 0, "h": 1, "color": "dark"}]
}
```

| Field | Value | Default |
| --- | --- | --- |
| `u` | Height in rack units, a whole number from 0 to 60. 0: a vertical PDU, which stands in a side lane beside the rails, as many U long as it is tall. | required |
| `width` | `full`, `half` or `third` of the rack's width. Half- and third-width gear share a U side by side, a column each. | `full` |
| `depth` | `half` (on the face it is mounted on) or `full` (it takes the front and the rear face). | `half` |
| `inch` | The rack width it is made for: `19` or `10`. It only goes into racks of that width. | `19` |
| `shelf` | `true`: a shelf, at least 1U. Loose gear (a hub, a mini PC, a modem) stands on it. | `false` |

Draw gear with its front at +z and its `size` the real box: across the ears (482.6 mm for 19-inch gear, about
220 mm for half width), its depth and its height (a 1U box is 43.7 mm). In a rack it is drawn at its own size in its
column, centred in its U; gear deeper than the rack's mounting depth does not go in. A shelf is drawn from the bottom
of its lowest U; loose gear stands on its 4 mm tray, side by side from the left, its front at the shelf's front.

Any item may give its estimated typical power draw in `watts` (a number, 0 to 100,000). The rack sheet adds up the
watts of a rack's gear, shelves' loose gear included; when electric gear has no `watts` the total is shown as a minimum ("≥ 93 W").

The bundled `amluto.it` pack has six starters: `rack_switch_24_1u`, `rack_patch_panel_24_1u`, `rack_blank_1u`,
`rack_switch_8_half_1u` (half width), `rack_pdu_vertical_0u` (0U, 980 mm: for floor cabinets) and `rack_shelf_2u`.

The rest of our gear (about 50 more, the UniFi ones in the `amluto.unifi` pack: switches 5-48 ports standard and PoE, the UniFi switch range, UDM Pro / SE / Pro Max, UNVRs, firewalls, patch panels, blanks, brush and cable panels, shelves, UPS, PDUs, servers and rack NAS) is written by `python tools/rack_gear.py`; its sizes, power figures and sources are in [rack-gear.md](rack-gear.md).

The gear is saved on the placed rack (`rack.slots`). Each slot has:

| Field | Value |
| --- | --- |
| `id` | Unique within the rack. |
| `type` | The gear's item type. |
| `u` | Its lowest rail position counted from the bottom, 1 = the lowest U whatever the rack's numbering. Loose gear: its shelf's. |
| `name` | Its own name (optional). |
| `col` | Its column: 0 or 1 for half width, 0 to 2 for a third, from the left; for 0U gear its lane, 0 left, 1 right. Default 0. |
| `face` | `front` (default) or `rear`. A 2-post rack has no rear. Full-depth gear takes both faces whichever it names. |
| `on` | Loose gear only: the id of the shelf slot it stands on. |
| `entity` | Its status entity in Home Assistant (optional): what its status LED shows and what a hold opens. |
| `links` | Further entities of the same device (optional, at most 16, each once): load, battery, temperature … |

The rules: gear takes whole U from its lowest one up; two pieces clash when they share a U, a face and some of the
width (0U gear only clashes with 0U gear in the same lane and face, loose gear only with the room left on its
shelf). Gear sticks out when it runs past the top or the bottom, or has no such column or lane. Loose gear must be no
taller than the shelf's U less the tray, no deeper than the shelf, and all loose gear on a shelf together no wider
than the opening between the rails (its half or third for a narrower shelf).

The editor's **Edit rack** sheet shows the front or the rear (a toggle in its head, beside U used / free and the
estimated watts). Half- and third-width gear goes into the column under the pointer; 0U gear goes into the narrow
lanes either side of the U numbers. Choose a shelf to put loose gear on it. A rack's item panel has a **Rack frame**
picker: another rack of the same kind (wall or floor) takes the rack's place at its own size, and the gear stays; gear
that no longer fits is listed with why (in the panel and in the sheet) and is not drawn until it is moved.

**Links to Home Assistant.** Choose gear in the sheet and pick the HA device behind it: its status entity (a
connectivity or running sensor, a status text such as a UPS's, a tracker) and up to eight useful values come along,
buttons, switches, updates and per-port entities left out; the gear takes the device's name when it has none of its
own. Set the status entity and further links by hand, or add more from the same device. Linked gear shows a status
LED in 3D, in the front view and in the sheet: green online, amber warning (on battery, a problem sensor on, a linked
entity unavailable, an unknown state), red offline (off, disconnected, unavailable, gone). In the view, tap gear in
3D or in the front view for its details (status and linked entities with their states, each opening Home
Assistant's more-info); hold it in 3D for its status entity's more-info. Only editors change links.

**The rack card.** A rack with linked gear gets a glass card over it in 3D, in the energy cards' look. Without a
choice it shows a default set: the UPS's load, battery and runtime, the PoE watts (else the UPS's output power), the
hottest temperature among the gear, how many devices are online, a NAS volume's used % and one throughput figure
(WAN or uplink first), leaving out what the rack has nothing for. Small, as it comes, it shows the first few values. A
click opens it large, and **+** makes it normal in the house: every value with the device it comes from and a sparkline
of the last six hours (the recorder's statistics, fetched then and at most every five minutes). In the editor, the rack's item panel lists **Card values**
grouped by device and kind: tick up to eight (`rack.card.metrics`; unticking all hides the card, **Default values**
goes back to the default set). The dashboard card's **Rack cards** option (`rack_cards: false`) hides them.

The plan keeps a copy of each gear's recipe like any placed item's, so a rack shows its gear without the pack. Home
Assistant refuses an editor's save that breaks the rules above (`invalid_rack`), except gear left misplaced by a
change of the rack frame (another type or size) in that save, and breaks the plan had already.

## What the loader checks

A pack is refused, with a message that names the file and the fault, when:

| Check | Limit | Error code |
| --- | --- | --- |
| The folder has no `pack.json`, or its `format` is not `home3d-pack` | | `not_a_pack` |
| `pack.json` has no `licence` | | `no_licence` |
| A file is not `pack.json`, an item `.json` or a readme/licence text; a path leaves the folder or breaks the naming rules | | `not_data` |
| Any text contains a link (`http:`, `https:`, `www.` and the like) | | `not_data` |
| Too many items | 1,000 per pack | `too_many_items` |
| A file is too large | 50,000 characters | `too_large` |
| The whole pack is too large | 3,000,000 characters, and 3,800,000 bytes as a folder import sends them (UTF-8 JSON) | `too_large` |
| A file is not JSON, breaks the schema, or an item id does not match its file name or is used twice | 60 parts and 40 symbol shapes per item | `invalid_content` |
| A value this version does not know yet (a newer shape, for example), or a field of a part or a slot it does not know | | `needs_update` |
| A style has the name of one of Home 3D's own styles (and the pack is not ours) | | `style_name_taken` |
| The colours of a style are too close to tell things apart | see [Enough contrast](styles.md#enough-contrast) | `style_contrast` |

The size limits keep a pack within one websocket message (Home Assistant takes at most 4 MiB): the page measures a
folder before sending it and says `too_large` instead of losing the connection, and a pack installed from GitHub is
held to the same byte limit, so it can always be imported again as a folder. A larger collection is split into
several packs. A full backup sends its packs ahead in parts when they don't fit in one message with the rest
(`home_3d/backup/stage`, then `backup/import` with the `staged` token); a single pack too large for one message is
refused before anything is sent. A large plan goes ahead in parts as well (`home_3d/building/stage`, up to 32 MB).

## Checking and importing

1. Write the pack folder.
2. Check it: `python tools/fp3dpack.py validate path/to/amluto.living` (needs the Python package `voluptuous`).
   It runs the same checks as Home Assistant and prints the pack's id, item count, release and licence.
   It knows all three kinds of packs. For a style or a language it lists every fault with what to change, and
   `python tools/fp3dpack.py new style|language …` starts a folder.
3. Import it in Home Assistant: **Extensions** → **From a file or a link** → **Import a pack folder …**, then pick the pack folder (or a
   repository folder that holds several packs).

The plan keeps working when a pack is removed: its placed items keep their look from the plan's copies of their
recipes (see [Placed items keep their recipe](#placed-items-keep-their-recipe)). Only items placed before copies
existed, whose pack was already gone then, show as plain boxes.

## Installing from GitHub

An editor can also paste a GitHub URL into **Extensions** → **From a file or a link** → **Install from GitHub**:

- a repository with the pack at its root: `https://github.com/<owner>/<repo>` (the default branch);
- a pack folder inside a repository: `https://github.com/<owner>/<repo>/tree/<branch or tag>/<folder>`, for example
  `https://github.com/amluto-solutions/home-3d-packs/tree/main/amluto.living`;
- a release: `https://github.com/<owner>/<repo>/releases/tag/<tag>`.

Home Assistant fetches the pack, not the browser, and only from `api.github.com` (the repository, the commit and its
file list) and `raw.githubusercontent.com` (the files, at that commit). The repository must be public. Before
anything is downloaded the file list is checked: the names (as above), at most 1,010 files in the folder and the size
of each file; hidden files and folders and the readme and licence texts are not fetched. The files then go through
the same checks as a folder import. A repository root that holds several packs is refused with the URLs of its pack
folders. Branch names that contain a `/` cannot be told from the folder and are not supported.

A pack of our own repository of packs comes in one request: `dist/<pack id>.json` at the same commit holds every
file of its folder (see [Publishing the packs](#publishing-the-packs)), so the IKEA UK pack needs a single request. It goes through the same checks as the folder. When there is no such file, or it is not a good pack with the
folder's id, the single files are read as before. In any other repository that file is never read: it could hold
something else than the folder people look at.

A URL that names a commit is asked about: GitHub answers for the commits of every copy of a repository under the
address of the original, so the account in the URL may not be the author. A commit that is not on the default branch is
refused for our own account (`not_on_main`), and is a question for every other account (`foreign_commit`). An account
whose name looks like ours is a question as well (`looks_like_ours`), and so is such a name of a pack from another
account (`named_like_ours`, asked as `looks_like_ours`).

| Problem | Error code |
| --- | --- |
| Not a URL of a GitHub repository, folder or release | `bad_url` |
| The repository (or branch, tag, folder) does not exist or is private | `not_found` |
| GitHub cannot be reached or redirects elsewhere | `fetch_failed` |
| GitHub refuses for now (rate limit); the message is the time to ask again, in seconds since 1970 | `rate_limited` |
| The files are not the ones the pack list names for this commit | `not_as_listed` |
| The disk of Home Assistant has no room for the pack with 50 MB to spare, or could not be written; nothing is installed | `no_space` |

Before anything is installed, the page shows what it would change: the repository, the ref and the commit, the
release now installed, and the items added, changed and removed (`home_3d/packs/preview_url`, nothing is written).
**Install** then sends the previewed commit (`commit` on `install_url`) and gets exactly what the preview showed: Home
Assistant keeps the fetched files in memory for 15 minutes (8 million characters at most) and asks GitHub for nothing.
When they are gone and the ref moved on since, the install is refused with `changed_since_preview` and the editor looks
again. The commit stays visible next to the pack's origin
in the pack list.

The installed pack keeps where it came from in `source.origin`, so an update check knows where to look:

```json
{
  "type": "github",
  "url": "https://github.com/amluto-solutions/home-3d-packs/tree/main/amluto.living",
  "owner": "amluto-solutions",
  "repo": "home-3d-packs",
  "ref": "main",
  "default_branch": false,
  "folder": "amluto.living",
  "commit": "<the 40-character commit id the files came from>",
  "release": 1,
  "fetched_at": 1793232000.0
}
```

`ref` is the branch, tag or commit the URL named, or the default branch's name when it named none
(`default_branch: true`); `folder` is `""` for a pack at the repository root; `release` is the pack's release number
when it was fetched. A backup carries the origin; on restore it is kept only when it still names GitHub.
Restoring a backup checks each pack as an import does: one entry per id (the last wins), the same sizes, only the
files a pack is read from are kept, and the reserved ids and kinds as below. What an import would ask about is
skipped and listed instead (`older_release`, `pinned`, `other_kind`, `other_author`); a pack the restore replaces can be rolled back.
A pack installed this way whose id is one of the packs that ship with Home 3D follows the same rule as an imported
copy (see below).

## Updates

Packs installed from GitHub are checked for new releases on a schedule set on the **Extensions** page, in the row about updates, under **Check for new releases**:
daily, weekly (on a chosen day) or monthly (on the 1st), at a chosen time, or never (default: daily at 04:00). An
editor can also press **Check now**.

A pack that the pack list names (list v2, see [Browse packs](#browse-packs-the-pack-index)) does not follow its branch:
the check compares its release with the one in the list and takes the commit named there, whatever its author pushed
since. When the list stops naming it, it gets no more updates, and the pack list on the page says so. While the list
cannot be read, a listed pack, our own packs and a pack that was never looked for in the list report that and do not go
to the branch. A pack that is known not to be in the list is checked at its branch, as described here. A household's own
list can name any commit: one that is not on the main branch of its repository waits for an editor, also with
auto-update.

- A check reads the commit the pack's `ref` points at. When it is the installed commit, nothing more is fetched.
  Otherwise it reads only the pack's own `pack.json` there and compares its `release` with the installed one. A
  repository with a folder per pack (like `amluto-solutions/home-3d-packs`) changes when any pack in it changes, so the
  release of the pack's folder decides, not the commit: **publishers raise `release` with every change to a pack**.
- A higher release is only recorded as "available" (with its commit) unless **Update placed items automatically** is
  on: an editor presses **See what changes**, reads the added, changed and removed items and installs the update (or
  cancels). With auto-update on, the check installs it itself. Either way the release goes into the library, and
  placed items keep their recipe copies: the row about updates
  on **Extensions** lists every placed item whose installed item differs from its copy, with the release it has and the one
  it would get, and **Update** replaces its copy (**Update all** does every listed item).
- With **Update placed items automatically** on (off by default), new releases are applied to placed items without
  asking: after a check, an import or an install, when the setting is switched on, and when a Home 3D update brings
  a newer bundled pack.
- A check never installs an older release. Importing or installing an older release than the one the library offers
  asks first (the backend refuses with `older_release`; the page asks and sends it again with `confirm: true`).
  So does the installed release with other content or from another place (`same_release`); either way the release it
  replaces is kept for **Roll back**.
- Auto-update leaves a new release to an editor when it changes the pack's kind or publisher, or removes items that
  are placed in a home: the check records it as available with the reason (`held`), and the Extensions page says why.
- **Keep this release**, in the pack's row, keeps a pack where it is: checks skip it, auto-update leaves its placed items alone (they can still
  be updated one by one), and importing another release of it, or the same release with other content or from
  another place, asks first (`pinned`).
- **Roll back to v…** puts back the release the pack had before its last update, together with the placed items that
  had taken that update, and keeps the pack at that release so the next check does not bring the update back. Switch **Keep this release**
  off to take updates again. One step back is kept per pack.
- The household's own items (`household.custom`) are never listed: placed copies follow every edit at once. Bundled
  packs update with Home 3D itself; their placed items follow the auto-update setting like any other pack's.

A check asks GitHub without holding up anything else: an import, a removal or a roll back made meanwhile goes ahead,
and the check applies nothing over it. When GitHub refuses (403 or 429, a rate limit), the round stops there and no
check asks GitHub again before the time GitHub names (or an hour; at most six hours); the Extensions page shows that
time. A pack whose check fails in an unexpected way is logged and shows the error; the other packs' results are kept.

The settings, pins, previous releases, last check results and a rate-limit wait are kept in
`.storage/home_3d.pack_updates`.

## Checks for new packs only

These rules came after the first packs were made (#720). They hold for a pack that comes in: an import, an install or an
update. A pack that is installed already, its kept earlier release, the copies in a plan and a backup load as before; an
update that breaks a rule is refused and the installed release stays.

- **No characters nobody sees** in names, ids and other texts (`invalid_content`): control characters, blanks without a
  width, characters that change the reading direction, private ones. A joiner is fine between letters that join (Persian,
  Hindi) and in an emoji. A description may have new lines.
- **Only kits Home 3D has** (`stairs`, `kitchen`, `wardrobe`, `bathroom`; `needs_update` for another): a kit lifts the
  limit of 60 parts to 400.
- **A plan symbol says where it is**: `rect` has `x`, `z`, `w` and `d`, `circle` has `x`, `z` and `r`, `line` has `x1`,
  `z1`, `x2` and `z2` (`invalid_content`).
- **No name that looks like ours**, see below (`reserved_id`).

Half a character (one of the two escapes of an emoji, such as `\ud83d`, without the other) is refused everywhere, also in a backup:
Home Assistant could not save such a pack.

## Style packs

A style pack holds looks of the 3D view: `pack.json` with `"kind": "style"` and one `styles.json`. **[The guide for
styles](styles.md)** has everything for people who make one: how to get a pack from Home 3D without writing a file, every
field with its range and what it does, the contrast a palette needs, error messages and updates.
[`templates/style-pack`](../templates/style-pack) is a pack to start from.

Warnings, leaks, alarms and locks keep Home 3D's own colours in every style, whatever the pack says.

An installed style is in every style menu under the name of its pack. A plan and a screen store the choice as
`<pack id>/<style id>@<base>`, for example `acme.looks/harbour@neon`; an automation may leave out `@neon`. When the pack is
gone, they show the base look and find the style again when the pack comes back.

Our own style packs are `amluto.style-southern` (Terracotta, Aegean, Olive grove), `amluto.style-dusk` (Golden hour, Aurora,
Ember) and the three below. They are in `packs/` and make good examples.

Four styles ship: Neon, Day, Realistic and High contrast. The other eight of Home 3D 1.x are three packs:
`amluto.style-cozy` (Cozy, Cozy evening, Winter evening), `amluto.style-studio` (Architectural model, Pastel, Wood and
paper) and `amluto.style-night` (Focus, Synthwave). They keep their old ids (`cozy`, `evening`, ...), so a home, a card or an
automation that uses one looks the same without the pack. The pack adds them to the menus.

## Packs that ship with Home 3D

The source of our own library is `packs/` at the top of this repository, one folder per pack. Nine of them ship with
Home 3D since 2.0.0: `amluto.living`, `amluto.bedroom`, `amluto.kitchen-bath`, `amluto.office`, `amluto.it`,
`amluto.decor`, `amluto.outdoor`, `amluto.household` and `amluto.devices`. The others are added from the library or the
packs site: `amluto.outdoor-plants`, `amluto.outdoor-hardscape`, `amluto.makers`, `amluto.workshop`, `amluto.games`,
`amluto.hobby`, `amluto.festive`, `amluto.celebrations`, `amluto.halloween`, `amluto.unifi` and `amluto.ikea-uk`, which
came with Home 3D 1.x, and `amluto.easter` and `amluto.valentine`. (The former `amluto.core` was split into the themed
ones and retired, #111.)

**A home from 1.x keeps every item.** A plan has its own copy of each item it shows, so it needs no pack. What people
lose is the choice of new items from those packs, until they add the pack. On the first start with 2.0.0, Home 3D works
out which of them the homes use (`packs_left.py`) and tells an editor once; `home_3d/building/get` sends this as
`packs_left` (`names`, `used`, `ships`) and `home_3d/packs/left_told` ends it. When a save places an item that nothing
can draw, because its pack went while the page was open, the answer names its type in `missing`. The item is saved and
shows as a box that names its pack.

The integration holds one built file per pack instead, `custom_components/home_3d/bundled_packs/<pack id>.json`.
`python tools/build_bundled.py` makes them from `packs/`: run it after every change there and commit the result (a test
fails until then). The list `SHIPPED` in that file is the only place that says which packs ship. Home Assistant reads
the files from its own disk when the integration starts, so the packs are there on a fresh install without network
access and nothing has to be imported. The build checks every pack like an imported one, so the start does not check
the items again; a file that cannot be read is logged and left out. Tools and tests find the source through
`tools/pack_source.py` and `frontend/src/pack-source.ts`.

The same tool writes `custom_components/home_3d/pack_names.json`: the names, groups and tags of the items in our packs
that do not ship. When somebody searches the library, Home 3D asks for this list, so the search also finds items of
packs that are not installed and offers "Add pack", which opens the preview of that pack. The list needs no internet. A pack in `packs/` that is not in the public pack list yet stands in `UNPUBLISHED`
in that file, so the search does not offer what cannot be added.

It also writes `camera_shapes.json`, the camera models of the UniFi pack. A placed UniFi Protect camera is drawn as its
own model by itself, and that works without the pack.

`packs/` is in this repository but not in GitHub's archive of a release (`.gitattributes`, `export-ignore`), which is
what HACS downloads: a home needs only the built files. To work on the packs, clone the repository.

- A bundled pack shows under **Extensions** in the row **Comes with Home 3D** and cannot be removed. It is not part of a
  backup: the next version of Home 3D brings it again.
- An installed pack with the same id and at least the same `release` takes the bundled one's place (for example a
  newer `amluto.living` from `https://github.com/amluto-solutions/home-3d-packs/tree/main/amluto.living`). That
  asks first, naming the pack it replaces (`replaces_bundled`; the page sends it again with `confirm: true`). An older
  copy is kept but the bundled one is shown. Removing the copy brings the bundled one back.
- The id prefix `amluto.` and the publisher `Amluto Solutions` belong to Home 3D's own packs: only the bundled packs
  and packs installed from `github.com/amluto-solutions` may use them. A folder or file import, another GitHub
  account or a backup without such an origin is refused with `reserved_id`. Replacing an installed `amluto.*` pack with one
  from another URL asks first (`replaces_official`). A new pack is refused too when its publisher or the first part of its
  id only looks like them: `amluto`, `home3d` or `homeassistant` anywhere in it, also with other letters or digits drawn
  the same (`Am1uto`, `Аmluto` with a Cyrillic А), or a publisher called Official, Admin, Moderator, Support, Staff,
  Security, System or Household.
- A pack from `github.com/amluto-solutions` is taken only from a commit on the main branch of its repository
  (`not_on_main`): GitHub shows the commits of every fork under our address too. A URL that names no ref or `main` needs
  no such check. When GitHub gives no answer, nothing is installed (`fetch_failed`).
- An installed pack is replaced by one with its id from another author only after a question (`other_author`): another
  GitHub account, files instead of GitHub (or the other way round), or files that name another publisher.
- No pack replaces a pack of another kind under the same id (a furniture pack can't take a language pack's place):
  `other_kind`, whatever is confirmed.
- Only Home 3D's own packs may give a style the name of one of its styles in any language ("Neon", "Cozy", "Wohnlich"):
  `style_name_taken`. Only they may change the [protected texts](languages.md#texts-a-pack-cannot-change).
- The Library's Browse tab marks a pack official only when the default index lists it with a URL on
  `github.com/amluto-solutions`; an index at another URL lists every pack as community. Installing an index entry sends
  the entry's id (`pack_id`), and a URL that holds another pack is refused with `id_mismatch`.

### Adding an item to a bundled pack

Every item is one file, in the folder of its library section: `packs/<pack id>/<group>/<item id>.json` (pick the pack from the table below), where
`<group>` is one of the `group` values above (`sofa`, `seating`, `table`, `storage`, `bed`, `kitchen`, `lamp`,
`tech`, `pets`, …) and the item's `group` field says the same. There is no index to edit: run
`python tools/build_bundled.py` afterwards. Every bundled item has an English name.

```
packs/amluto.living/
├── pack.json
├── LICENSE
├── sofa/
│   └── loveseat_simple.json
├── lamp/
│   └── floor_lamp_simple.json
└── tech/
    └── desktop_tower_simple.json
```

`tests/test_core_pack.py` checks every bundled pack and every item file against the schema and that each item sits
in the folder of its `group`; `frontend/src/core-pack.test.ts` checks that each item shows in the library under that
section. Adding an item does not touch `pack.json`; its `release` goes up once per Home 3D release that changes the
pack, so installs holding an older imported copy pick up the bundled one.

### Moving an item to another bundled pack

An item's type names its pack (`pack:<pack id>:<item id>`), so moving an item file into another pack folder changes
the id every placed copy refers to. Every move goes into `custom_components/home_3d/moved_items.json`, old type to
new type (the item id may change too):

```json
{
  "moved": {
    "pack:amluto.core:loveseat_simple": "pack:amluto.living:loveseat_simple"
  }
}
```

- Plans migrate wherever they come in: when a home loads (written back once, at the same revision), when a plan is
  saved or imported, when a backup or a restore point is restored and when a home is added (the sample home too).
  Placed items, parking spots' vehicles and the plan's recipe copies take the new ids; a copy keeps the recipe the
  plan showed, with its release reset to 1 (the old pack's release says nothing about the new pack).
- An old id still resolves: the library lists the old ids of the items that moved into each pack (`aliases`), so a
  browser draws an old plan file before it is saved, and the editor's plan import takes the new ids at once.
- A pin follows the items into their new packs. Rolling back a pack that items moved out of also rolls back the moved
  placed items that had taken its update.
- A pack all of whose items moved away can be retired: delete its folder. Its pin, rollback entry and last check are
  dropped; plans keep working through the table. Never remove an entry from the table.
- A later move of the same item adds another entry (`a -> b`, then `b -> c`); the chain is followed.
- `tests/test_moved_items.py` checks that every entry leads to an item in `packs/`, and that no pack there still
  offers an old id.

### The themed packs

The former core pack (847 items) was split by part of the home (#111) so every pack stays under the 1000-item limit
and people can tell the collections apart. Items kept their ids; `moved_items.json` holds one entry per item. The packs
are laid out alike (`<pack>/<group>/<item id>.json`, MIT, offline):

| Pack | Name in the library | What goes in it |
|---|---|---|
| `amluto.living` | Living | sofa, seating, table, lamp, media |
| `amluto.lights-strips` | LED strips & neon | 25 lights for screens, walls, stairs, ceilings and cabinets, including five neon rope designs |
| `amluto.lights-modern` | Modern indoor lights | 30 lights including wall panels, corner lamps, track spots, recessed downlights, pendants, picture and mirror lights |
| `amluto.lights-outdoor` | Outdoor lights | 20 garden lights including eaves pods, deck ropes, floodlights, path lights, fence caps and pergola pendants |
| `amluto.lights-christmas` | Christmas lights | 25 lights including window silhouettes, garlands, meteor curtains, icicles, ribbon trees and walkway arches |
| `amluto.bedroom` | Bedroom & kids | bed, kids, storage |
| `amluto.kitchen-bath` | Kitchen & bath | kitchen, appliance, bath |
| `amluto.office` | Office & tech | office, tech (cameras, computers; not 3D printers) |
| `amluto.it` | IT & network | racks, switches, routers, NAS, access points, UPS |
| `amluto.decor` | Decor & plants | deco, frame, candle, vase, tray, cushion, throw, plant |
| `amluto.outdoor` | Garden & outdoor | outdoor, sport, vehicle, heating, pets, kids (climbing frame, playhouse); the garden round of #630 (garden buildings, play kit, decking) is made by `tools/gen_garden26.py` |
| `amluto.outdoor-plants` | Garden plants & ground | plant (50 plants in sizes and colours, and 90 more: flowers, shrubs, climbers, trees and hedges), outdoor (grass, soils and mulch, raised beds); the 90 are made by `tools/gen_garden_packs.py` |
| `amluto.outdoor-hardscape` | Garden hardscape & street | outdoor (fences, walls, gates, kerbs, roads and pavements, driveways), lamp (street lights); made by `tools/gen_hardscape.py` |
| `amluto.garden-water` | Pools & ponds | 57 models: plunge pools, steps, covers and pool gear, ponds, fountains and water features; made by `tools/gen_garden_packs.py`, as the three below |
| `amluto.garden-kitchen` | Kitchen garden & orchard | 135 models: raised beds and planters, fruit, vegetables and herbs, greenhouses, an orchard with its picking gear |
| `amluto.garden-tools` | Garden tools & watering | 60 models: hoses, sprinklers, drip lines and water butts, hand and power tools, compost |
| `amluto.garden-living` | Garden living | 67 models: homes for wildlife, play for children and pets, seats, shade and outdoor cooking |
| `amluto.windows` | Curtains, blinds & shutters | 95 models: curtains, blinds, shutters, roller shutters, awnings and insect screens; many follow a cover; made by `tools/gen_home_packs.py`, as the two below |
| `amluto.european-home` | European home | 129 models: stoves and heating, kitchen, bathroom, rooms, building parts, courtyard and seasons from all over Europe |
| `amluto.electrical` | Electrical | 168 models: sockets, switches, smart plugs, extension leads, fuse boards, meters and cables; most link to a switch and a power sensor |
| `amluto.household` | Household & building | household, architecture, pets; later living and access (stairlift, through-floor lift, grab rails, bathroom aids, riser recliner, profiling bed, wheelchairs, walkers, hoist, ramps; made by `tools/gen_access.py`) |
| `amluto.makers` | Makers | 3D printers (FDM and resin), wash and cure stations, maker and workshop kit |
| `amluto.workshop` | Garage & workshop | appliance (table saw, mitre saw, bandsaw, grinder, welder, compressor, vacuum, pressure washer, drinks fridge), storage (cabinet, lockers, shelving, tyre rack), household (bike stand and holder, two-post car lift, wheel stops, parking traffic light), energy (e-bike charging station), lamp (hexagon grid, work light, batten), outdoor (snow blower); made by `tools/gen_workshop.py` |
| `amluto.games` | Games & sport | Pool, snooker, table football, air hockey, shuffleboard, table tennis, card tables, arcade machines, darts, garden games, basketball, goals, nets and golf |
| `amluto.hobby` | Hobby & fitness | Fitness kit, boxing, climbing, saunas, music, crafts, games, aquariums and telescopes |
| `amluto.devices` | Smart-home devices | sensors, switches, thermostats, doorbells, boilers, meters, alarms, smart speakers, radiators and other device models |
| `amluto.festive` | Festive & Christmas | deco, outdoor, plant, cushion (148 items): 29 Christmas trees (classic, pencil, flocked, blue spruce, tinsel, sparse alpine, wooden slat, ring and wall trees, a 4 m outdoor pine), baubles and hanging ornaments, stockings, wreaths, an Advent wreath, garlands, string, icicle, net and micro lights, presents, table and mantel pieces, figures, garden and porch decorations, signs, a cushion and a rug, a nativity and a lit village; made by `tools/gen_festive.py` |
| `amluto.halloween` | Halloween | deco: jack-o'-lanterns with carved faces that glow from inside, pumpkins, gourds and a hay bale, spooky string lights, a bat garland, a cobweb corner, a hanging ghost, gravestones, skeletons, a glowing cauldron, a broom, inflatables, a wreath, a doormat, a lantern, a candelabra, lit window silhouettes, a sweet bowl and a witch's hat; made by `tools/gen_halloween.py` |
| `amluto.celebrations` | Celebrations & home bar | deco, outdoor, table, seating, storage, appliance, vase, candle: Easter (egg tree, basket, bunnies, wreath, bunting), Bonfire Night (a bonfire with flickering flames, a Guy, a sparkler bucket, a firework rack, fire lanterns), birthdays (balloon bunches and arches, number balloons 0-9, a banner, a cake with candles, party and gift tables), Valentine's Day, New Year (champagne, a lit sign, confetti cannons) and a home bar (bar cart, counter, stools, back shelves, kegerator, wine fridge); made by `tools/gen_celebrations.py` |

The four Lights packs are made by `python tools/gen_lights.py`. Each item links to one light or switch.
The whole strip, string or fitting follows the same entity. For separate colours, place and link separate items.

Printers in the makers pack work like any other printer item: an item whose id contains `3d_printer` and is
`electric` shows the progress ring, chamber light (a part with `glow`) and camera of the Home Assistant device it is
linked to (see "3D printers" above), whichever pack it comes from. Desk and table lamps and fires are furniture, not
devices, and do not go in the devices pack.

The library has a row of pack chips ("All packs", then one per installed pack) above the filter chips, so the library
can be narrowed to one pack; the search also finds an item by its pack's name ("makers", "devices").

### The IKEA UK pack

`amluto.ikea-uk` holds models of IKEA UK bestsellers, laid out like the core pack
(`amluto.ikea-uk/<group>/<item id>.json`). Each item has a readable English `name` ("Cube shelving unit 2x4")
and the IKEA product name in `ikea` ("KALLAX"); searching either finds it. The models are our own, built from the
shapes above. Dimensions come from IKEA UK product pages. The archive in the [catalogue](ikea-uk-models.md)
also identifies measurements from IKEA buying guides and matching international editions. No IKEA pictures
or 3D files are used. See the trademark note in the repository's `NOTICE`.

- Every size, layout and left/right version is its own item, grouped into one library card by `family`.
- Colourways are not separate items: the parts are drawn in colour roles (the white carcass of a KALLAX in `white`,
  a walnut veneer in `wood`), and a placed item takes its colourway from the colour presets in the item panel
  (white gloss, black-brown, white stained oak, oak, walnut, birch, pine, acacia, anthracite, …). The colourways IKEA
  sells are listed in the item's `tags`, so "kallax black-brown" finds it. The pack can hold up to 1,000 items.
- Kitchen cabinets (METOD, ENHET) come without a worktop, as in the shop, and carry items on top: put a worktop
  (SÄLJAN, KARLBY) on a run of them and a hob or an inset sink on that. Wall cabinets hang with their top at 2.20 m;
  integrated appliances (RENGÖRA, TVÄTTAD) show the kitchen front they hide behind. KNOXHULT kitchens are whole.
- The models and their batches are tracked in `docs/ikea-uk-models.md`.

## Publishing the packs

Our packs are published together in one public repository, [`amluto-solutions/home-3d-packs`](https://github.com/amluto-solutions/home-3d-packs),
with one folder per pack. The folders in `packs/` in this repository stay the source: Home 3D ships files built from them for offline
use, and the packs repository is a generated copy so other installs can add or update a pack by URL.

1. Check out the packs repository next to this one (`git clone https://github.com/amluto-solutions/home-3d-packs`).
2. Run `python tools/publish_packs.py path/to/home-3d-packs`. It checks every pack in `packs/`, and the four
   language packs that ship (`custom_components/home_3d/bundled_languages`), with the same schema and
   limits as `tools/fp3dpack.py` and refuses to publish anything if one fails, or if a pack changed since its copy
   in the checkout without a higher `release`. The packs repository supports Home 3D 2.0.0 and later only
   (`MIN_HOME3D_VERSION`). Every field older versions refuse (`HELD_FIELDS`, `HELD_PART_FIELDS`, `HELD_BIND_KINDS`,
   `HELD_BIND_FIELDS`, `HELD_ROLE`) has the Home 3D version that first reads it, and a pack is held back only when
   its items use a field newer than the minimum: it is left out of the checkout and named in the output until
   `MIN_HOME3D_VERSION` is raised. Today nothing is held. When you add a
   field, give it its version (for example `"2.1.0"`); the packs that use it are then held until the constant moves
   up. Otherwise it copies each pack folder
   over its copy in the checkout (files removed from a pack are removed there too) and writes `README.md` (how to
   install and share, and a table of the packs with their pages on the packs site and their install URLs), `NOTICE` (with the IKEA trademark note while the IKEA UK pack is in) and
   `LICENSE`. A pack that was retired (all its items are in `moved_items.json` and its folder is gone, like the former
   core pack) has its folder in the checkout replaced by a README pointing at the packs its items went to. Git data
   and folders of other packs in the checkout are not touched. Last it rebuilds `index.json` (the Browse packs list,
   see below) with the checkout's `tools/build_index.py`, keeping its community entries. When the checkout has a
   `dist` folder, its one-file packs are made again too.
3. Commit and push the checkout. Every pack that changed needs a higher `release` in its `pack.json` (raise it in
   this repository; the script names the packs that need one): the update check compares each pack's own
   `release`, so a pack whose release did not move shows no update.
4. Tag a release in the packs repository (`vYYYY.MM.DD`, for example `v2026.10.29`) so a version can be named in a URL:
   `https://github.com/amluto-solutions/home-3d-packs/tree/v2026.10.29/amluto.living`.

### One-file packs and the pack list v2

`tools/build_list.py` makes `dist/<pack id>.json` and `list/v2/index.json`; the packs repository has both, and a copy of
the tool and of `tools/pack_sets.json` (copy them again when they change here). `publish_packs.py` keeps `dist` up to date.
The repository's checks run `python tools/build_list.py check . --home3d .home-3d`. It fails when a dist file is not byte
for byte what its folder gives, or when the list is not up to date.

After every publish: commit the packs with `dist`, run `python tools/build_list.py list . --home3d ../home-3d`, commit
`list/v2/index.json`, push both commits together. The list names the last commit of each pack, so it can only be made
after that commit. Do not squash such a pull request: a squash makes other commits than the ones the list names.
`index.json` stays for Home 3D versions that do not read list v2.

After pushing, `python tools/check_pack_urls.py` fetches every pack by its folder URL from real GitHub with the
code Home Assistant uses and runs the update check against an older commit (needs the network and Home
Assistant's packages, so run it in the test virtualenv).

Each pack installs by its folder URL, for example
`https://github.com/amluto-solutions/home-3d-packs/tree/main/amluto.ikea-uk`. The repository URL alone is refused
with the list of folders to pick from.

## The packs website

The packs website checks community packs in PHP, and must never list a pack that Home 3D refuses. So it does not have rules
of its own for what a pack may be: it reads ours.

- `tools/export_rules.py` writes the two schemas, the limits, the patterns and the reserved names of `packs.py` into
  `tests/pack_vectors/rules.json`. The checks between fields (`_check` and others) are code, which the website has written a
  second time; the file holds a fingerprint of each, so that a change here fails a test there.
- `tools/pack_vectors.py` writes test packs with our verdict into the same folder: hostile packs, every field with wrong
  values, names, and random broken variants of real items. The website runs the same files.
- `tests/test_pack_vectors.py` fails when a file is no longer what `packs.py` says.

After a change of the rules:

```
python tools/export_rules.py --out tests/pack_vectors/rules.json
python tools/pack_vectors.py make
python tools/pack_vectors.py random ../home-3d-packs --out tests/pack_vectors/random.jsonl.gz --count 3000 --seed 40 --longest 1500
```

Then run `python tools/pack_vectors.py judge FILE --merge` for each `.jsonl` file except `names.jsonl` with the other library.
(Home Assistant has voluptuous before 2026.9 and Probatio since.) Copy the files to the website as its README says. Give a new field of an item cases of its own in
`pack_vectors.py`. A release without changed rules needs nothing.

## Browse packs (the pack index)

At the end of the list is a link to the packs site, to its styles or languages when the list shows those. Home 3D itself
never contacts the site.

The editor's Library shows what can be placed. **Browse packs** is in its menu of packs (editors only). Browse packs
lists the packs in `index.json` of [`amluto-solutions/home-3d-packs`](https://github.com/amluto-solutions/home-3d-packs).
Those are our packs today. The list can hold community packs too (`community.json`), but it takes no new ones by pull
request: people share a pack on the [packs site](https://packs.home3d.amluto.com/help/authors). CI there checks every
listed pack with the rules of this repository's `packs.py`, plus MIT licence and unique ids.

- **Search and filters.** Four buttons show all packs, or only furniture, styles or languages. The search matches a
  pack's name, description, publisher, id, categories and the names of its styles; the categories are the item groups
  of the packs, the publishers those listed.
- **A pack's page** shows its details, its categories with item counts and pictures of up to six of its items. The
  index carries those items whole, so the pictures are drawn before anything is installed. A style pack shows its
  styles as colour swatches, a language pack how many texts it has.
- **Install / Update / Remove** use the paths described above: Install and Update fetch the pack by its GitHub URL
  (Installing from GitHub), show what changes and install exactly the commit shown; Remove is the Extensions page's.
  A listed pack with a higher `release` than the installed one shows "Update to vN". Pin and roll back stay on the
  Extensions page.
- **Home Assistant fetches the index**, never the browser (websocket `home_3d/packs/index`, editors only), and keeps
  it in memory for six hours; the tab's refresh button asks again. Without internet the tab says the list could not
  be loaded; nothing else changes, and the bundled and installed packs keep working. A failed refresh keeps showing
  the list it had. When GitHub asks to wait, the error code is `rate_limited` with the time, as for a pack.
- **Another index.** "Pack list (index URL)" at the bottom of the tab sets where the list comes from (kept with the
  update settings as `index_url`; empty means the default,
  `https://raw.githubusercontent.com/amluto-solutions/home-3d-packs/main/index.json`). It must be a file on
  raw.githubusercontent.com (a github.com file link is turned into one). Every pack it lists still installs only
  through its GitHub URL and the same checks.

The index is built by `tools/build_index.py` in the packs repository; `tools/publish_packs.py` here runs it after
publishing, so `index.json` follows our packs. Each entry holds `id`, `name`, `description`, `publisher`,
`licence`, `release` (and `release_note`), `url` (the GitHub folder URL), `source` (`official` or `community`),
`kind` (`furniture`, `style` with `styles`: the whole styles, or `language` with `language` and `texts`), `items`, `categories` (item group -> count),
`thumbnail` (an item id) and `previews` (whole items). An entry Home 3D cannot read is left out, not the whole list.

**List v2** (`list/v2/index.json`, `"format": "home3d-pack-list"`, `"version": 2`) is asked for first; when it is not
there, `index.json` is read as before. "Pack list (index URL)" takes either form. An entry has the same fields, but
instead of `url` and `source`:

- `repo` (`<owner>/<repository>`), `folder` and `commit` (40 characters): the pack is installed and updated at exactly
  this commit;
- `hash`: `sha256:` and the SHA-256 of the pack's data files (`files_hash` in `packs.py`: `pack.json` and the item
  files as compact JSON with sorted keys, line ends as `\n`). Files with another hash are refused (`not_as_listed`).

Up to 10,000 packs and 6 MB are read. The list may also name sets:

```json
{
  "sets": [
    { "id": "garden", "name": { "en": "Garden" }, "packs": ["amluto.outdoor-plants", "amluto.outdoor-hardscape"] }
  ]
}
```

## Adding several packs at once

A **set** at the top of Browse packs opens one preview with a tick box per pack; it is shown while it has something to
add. The sets are defined by the list (`tools/pack_sets.json` here), not by the code. The button says how many packs it
adds, and each pack has its own result: one that fails does not stop the others and can be tried again. A pack with a
question (an older release, another author, a foreign commit) is not ticked; the question stands next to it and ticking
it is the answer. A set, a link and one preview may hold packs of all kinds. A language pack says there how many of
Home 3D's texts it replaces, and how many it may not change.

GitHub answers 60 API requests an hour. A pack of ours at the commit in the pack list costs none of them. Any other pack
costs two for each repository at a commit: whether the commit is on the main branch, and the file list. So twenty listed
packs cost 0 requests, twenty others 2 (one repository at one commit) to 40 (twenty repositories). The page shows the
packs of five such places at a time, and the listed ones at once; **Show more** asks for the next ones.

The websocket command is `home_3d/packs/install_many` (editors only): `packs` is a list of 1 to 20 packs, each with
`url`, `commit` and `pack_id` as previewed and `confirmed`, the codes of the questions shown. Its `results` are in the
same order: `pack_id`, `ok`, and `pack` or `error` (`code`, `message`). All packs are written to the storage at once.

The storage is one file with every installed pack (some 26 MB with all of ours), too much to write for each pack on an
SD card. A page that sends one request per pack sets `later: true` and sends `home_3d/packs/write` after the last one,
with the ids of the packs that were `ok`. New packs are then offered at once and written together: with that command,
after 10 seconds, or when Home Assistant stops. The answer names the packs that are not here because the file could not
be written (`missing`, with `error`). An update of an installed pack never waits.

## Some items of a pack

A pack can be installed in part. The whole pack is fetched, checked and stored as always; the choice is a list next to
it, `chosen` on the stored pack (no list: the whole pack). Everything that reads the offered packs gets the chosen items
only: the library, the search, the counts, `home_3d/packs/list` (with `total`, the number of items in the pack),
`home_3d/packs/items` and the types a plan may use. So hash, publisher, commit, the withdrawn list and the updates see
the pack as its author made it, and **Add all** needs no download. A version of Home 3D that does not know the list
offers the whole pack.

- `items` in `home_3d/packs/install_url` and in a pack of `install_many` is a list of item ids. They join the ones that
  are here. Without `items` the pack becomes whole. An empty list updates the chosen ones and adds nothing.
- An id the pack does not have refuses that pack with `unknown_items`; nothing is installed instead.
- `home_3d/packs/choose` (editors only) changes the choice of an installed pack: `pack_id` with `add` and `remove`
  (lists of ids) or `all: true`. Placed items are taken out only with `confirm: true` (`removes_placed` otherwise). At
  least one item stays; to take out the last one, remove the pack.
- An update, a rollback, a backup and its restore keep the choice. An update never adds an item.
- Packs that come with Home 3D, style packs and language packs are always whole.

## Install links

`/home_3d?add=<owner>/<repository>/<commit>/<folder>` opens that preview on the Extensions page. `add` can be there up
to 20 times, once per pack, and the packs may be of different kinds:

```text
/home_3d?add=amluto-solutions/home-3d-packs/<40 characters>/amluto.games&add=acme/packs/<40 characters>/chairs
```

A link can ask for some items of a pack with `only=<pack id>:<item id>,<item id>`, once per pack:

```text
/home_3d?add=amluto-solutions/home-3d-packs/<40 characters>/amluto.easter&only=amluto.easter:simnel_cake,hot_cross_buns
```

- Those items are ticked in the preview, the others are not. An item the pack does not have is named there, and nothing
  is added in its place. The same goes for a pack id that none of the packs has.
- One `only` of another form, one without an item, the same pack twice with different items, or more `only` than `add`
  refuses the whole link. `only` without `add` does nothing. The whole query has at most 8,000 characters.
- Home 3D 1.24 and older do not know `only`: they offer the whole pack.
- The commit has all 40 characters, in lower case. A branch or a tag is refused, so a link always means the same files.
- The folder can be left out (the pack is at the top of the repository) or be up to five folders deep.
- The link holds only parts of a GitHub address. One value of another form, or the same pack at two commits, refuses
  the whole link and nothing is fetched.
- A link never installs: it leaves the address bar, and the preview waits for an editor's press on **Add**. Someone who
  may not edit the plan gets a message, a wall tablet ignores the link. The plan and unsaved changes stay as they are.
- Signed out: Home Assistant's sign-in keeps the link, and nothing is fetched before.
- Home Assistant reloads the page by itself after an update and at a browser's first visit. The tab keeps the link for
  that one reload, at most two minutes, until the packs are added or the preview is closed.
- What the preview says of a pack that is installed already, older than the installed one, from another author, gone from
  GitHub, or not reachable now (no internet, or GitHub's hourly limit, with the time) stands next to that pack. The
  others can still be added.
- The packs website makes such links. `tests/pack_vectors/links.json` holds what a link may be and what is refused; the
  tests of both read it, so change the form of a link in both places.

## Your own items

Editors can build items in Home 3D itself: **Extensions** → **Your own items** opens the item editor. It
adds parts from the shapes above on a live 3D picture, sets their colour roles and fixed measures, and gives the item
a name, a library section (`group`), rooms, search words (`tags`) and an optional IKEA name.

- A saved item is an item file like the ones in a pack folder, checked against the same schema.
- The items are kept in Home Assistant (`.storage/home_3d.custom_items`) and shared by everyone who uses it. The
  library shows them as the pack `household.custom` ("Your own items"), so a placed one is the furniture type
  `pack:household.custom:<item id>`. No imported pack may use that pack id.
- The item id comes from the name while the item is new and stays the same once it is saved, so placed copies follow
  later changes: placed copies of an item change with it when it is saved, with no update to accept. Removing an
  item leaves placed copies as they were last saved.
- **Export** downloads the item as `<item id>.json`. **Import item files …** takes one or more such files (exported
  on another install, or written by hand); an item whose id is already used either replaces that item or is kept
  beside it under a free id. **Paste an item** takes the same JSON pasted in; an LLM's answer can be pasted as it
  came, inside a code fence or a line of chat.
- **Copy instructions for an LLM** copies a short brief on this format (shapes, sizes, colour roles, fixed measures,
  the library's sections and rooms, the limits, and two core items as examples). Paste it into ChatGPT, Claude or
  Gemini, say what item you want, and paste the answer under **Paste an item**. The brief is written from the same
  lists and limits the backend checks (`frontend/src/item-format.ts`, held equal to `packs.py` by a test), so it
  follows this page as the format changes.
- Home 3D's own backup file carries the custom items as well. A custom item whose id is taken here by an item that
  looks different (a backup from another install with its own "shelf") comes in under a free id (`shelf_2`, named
  "Shelf (2)"), and the restored plans place it under that id, so no placed item changes. The restore lists the
  renamed items, and the items past the limit of 1,000 that it skipped.

### Own 3D models

**Import a 3D model …** in the item editor makes an item from a model file (#633). Only Home Assistant admins can
upload one.

- The file is a `.glb`, or a `.gltf` with its buffers and pictures embedded as `data:` URIs, at most 100 MB and
  4,000,000 triangles. It may be packed with Draco or meshopt. A file that names other files or web addresses, that
  has Basis (KTX2) pictures, or that needs a glTF extension Home 3D does not read is refused with the reason
  (`KHR_texture_transform`, `KHR_mesh_quantization`, WebP pictures and clear glass are read; extensions a file only
  uses, such as sheen, specular or material variants, are left out). Nothing in the file is run: Home 3D reads its
  JSON and its binary data only.
- The browser makes two plain files of it, in a worker of its own (`home-3d-model-import.js`, loaded only for this):
  - the **model**, with as many triangles as the **Detail** allows (low 10,000, medium 50,000, high 150,000) and its
    pictures no larger than 512, 1024 or 2048 px. *Original* keeps a plain file of at most 10 MB as it is. The nodes,
    meshes and materials keep their names. The editor shows the triangles before and after, and you can pick another
    detail until you close the item;
  - its **light version** for the Tablet quality, about 3,000 triangles. Its pictures become colours of the surfaces
    (their average), and everything but the live parts becomes one mesh for each kind of material, so it takes few
    draw calls. When you add a live part, saving the item makes the light version again.

  A model imported before 1.15.0 stays as it is; **Make a light version for Tablet quality** gives it one. A browser
  without WebAssembly or module workers takes plain files of at most 10 MB only, without a light version (Tablet
  quality then shows a box).
- The backend (`custom_components/home_3d/models.py`) checks each file again (plain, at most 10 MB and 500,000
  triangles, no more data claimed than there is) and keeps it as
  `.storage/home_3d_models/<content hash>.glb` (or `.gltf`), so Home Assistant's own backups include it. It is served
  only to signed-in users at `/api/home_3d/models/<file>`. A file no item uses any more (the item was removed or
  switched to another model) is deleted; an upload never saved is deleted a day later. All stored files together
  take at most 512 MB; an upload past that is refused.
- **Home 3D's own backup file** carries the model files as well (#653), up to 100 MB of them, the light versions first. An
  item whose file did not fit is named when the backup is made (and in the file, `models_left_out`); Home Assistant's
  own backups have every file. A restore, for admins only, sends each file through the same upload as the item editor, so
  it is checked like a new one, and one that does not match its name is not used. Items without their file are named
  after the restore and show a box. Backups from before 1.15.0 have no model files and restore as before.
- The item gets the field `model`: `file` (the stored name), `up` (`"y"`, the glTF default, or `"z"`), `turn` (0, 90,
  180 or 270 degrees about the upright), `origin` (`"file"` keeps the file's own origin instead of standing the model
  on the floor, centred), `units` (`m`, `cm`, `mm`, `in` or `ft`, for **Use the file's size**), `box` (its size in
  those units), `triangles`, `name` (the file's name) and `colors` (see below) and `light` (the light version:
  `file` and `triangles`). Only your own items may have it; a pack item with `model` is refused.
- The item's size is the model's size in metres when it is imported (a model larger than 10 m on a side comes in at
  10 m, in proportion). Changing the size stretches the model to it;
  **Keep proportions** (on by default) changes the other sides with the one typed.
- The item keeps one part, a box of its size: it stands for the model in the 2D plan, while the model loads, and at
  the Tablet quality when there is no light version.
- **Live parts of the model** links a named node, mesh or material of the file: it opens (a door, about a hinge), slides
  (a drawer), turns (blades) or glows (a lamp shade). Each is a part with `node` and a `bind` (see Live parts above),
  with a slot of its own named after the node, linked to an entity when the item is placed.
- In the 3D view the model is read once per page and shared by every copy placed. In every look but
  Realistic it has outlines where its faces meet at more than 35°. In the realistic look it has its own materials and
  pictures (larger than 2048 px made smaller). The file reader is a bundle of its own
  (`home-3d-models.js`) that loads only when a model item shows.
- **Colours** (the field `colors`) says which colours it has in the other looks: `"file"` (**Colours of the file**, new
  imports) or no field (**Colours of the style**, the look's item colours, as in items from before 1.15.0). The file's
  colours are its material colours, its vertex colours and the average of its pictures where a triangle lies on them:
  no picture is put on the screen. Neon and dark styles tone them down, Day and light styles show them as they are, High
  contrast keeps its own fills, and glass stays see-through in all of them.

## Old single-file packs (v1)

Packs made for earlier versions are one JSON file: `{"payload": {…}}` or the payload itself, with
`"format": "fp3dpack"`, `"version": 1`, an `id` without a publisher prefix and all items in an `items` list. They
still import through **Extensions** → **From a file or a link** → **Import pack files …**, and `tools/fp3dpack.py validate old-pack.json` checks
them. Their items use the same fields as above. They declare no licence. Fields of older signed packs
(`signature`, `licensee`, `instance`) are dropped on import. An old pack may list `features`; they unlock nothing,
since every feature whose code is in this repository is always on.

To move an old pack to v2: put the payload's `id`, `name`, `publisher`, `release` and `description` into a
`pack.json` with `"format": "home3d-pack"`, `"version": 2`, a `publisher.pack` id and a `licence`, then save each
entry of `items` as `<item id>.json`.
