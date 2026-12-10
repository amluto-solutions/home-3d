# Kits

A kit builds a piece of furniture to measure: a form on the left, a live 3D picture in the middle, and a list of the
pieces already built. What a kit makes is an ordinary custom item (see [packs.md](packs.md)): it is kept in Home
Assistant, shows in the library under *My furniture* and can be placed as often as wanted. The item also keeps the
kit's id and the form values, so Kits can open it again.

- The stair kit (#596) is the first kit: `frontend/src/kits/stairs/`. A stair with flights (straight, mid landing, L, U,
  winders at the foot; not a spiral, a space saver or floating treads) can carry a stairlift on either side (#607, #613,
  *Stairlift* under Handrails; `stairs/lift.ts`): a rail over the nosings from a short overrun in front of the first
  riser, round every turn (a curve round winders and round the newel on the inside, a 250 mm bend at a landing's outer
  corner) to a short overrun at the top, and a carriage that travels it with the item's *Stairlift position* (a live
  part of kind `travel`, see [packs.md](packs.md#live-parts)): a straight `run` on a straight stair, a `path` of the
  rail's points and headings on the others, so the seat stays level and turns with the rail. Its seat is folded while
  parked.
- The kitchen kit (#597) is built the same way, with two additions: it is saved as several items (one per run) and it
  has its own editing area under the form (an elevation view per run). See [The kitchen kit](#the-kitchen-kit) below.

## How a kit item is stored

A kit item is a custom item with three extra things:

| Field | What it is |
| --- | --- |
| `kit` | `{"id": "stairs", "params": {...}}`: the kit and its form values. At most 4000 characters as JSON. |
| `parts`, `symbol` | The recipe the kit built: up to 400 parts and 160 symbol shapes (a hand-made item: 60 and 40). |
| `opening` | Optional, with `hole`: the outlines the item cuts into the floor above (convex, up to 24 of 32 points). |

The plan keeps a copy of every placed custom item (its recipe), so the 3D view, the 2D plan and a wall tablet draw a
kit item without the kits bundle. Only the Kits page loads `home-3d-kits.js`.

A placed copy of a kit item always has the item's size: the editor shows no size handles and the item panel shows the
size with a *Change in Kits* button. When a kit item is saved again, the server gives every placed copy the new size
(`recipes.kit_sizes`) and the new recipe.

### Following the floor height (#613)

A kit can take a parameter from the floor-to-floor height (`follows` in `KIT_LIST`, the stair's `rise`): its defaults
take it from the floor, and the floor picker on the Kits page sets it again (`fromFloor`, then the kit's optional
`follow` hook: a stair's fixed riser count goes back to *Auto* when the new rise would make its steps over 220 mm or
under 150 mm).

When a floor's height changes later, the built-in stairs follow at once. A kit stair does not, on purpose: its recipe is
one shared custom item, kept in Home Assistant, that every placed copy draws, and copies can stand on floors of
different heights (a ground floor of 2.8 m to the first floor and a first floor of 2.6 m to the loft). Rebuilding it
behind the user's back would change the copies on the other floors and rewrite a shared item without being asked. So
(`frontend/src/kits/kit-follow.ts`):

- The item panel of a copy whose floor is now another height (more than 5 mm off) says so ("Built for a rise of
  2600 mm, but this floor is 2800 mm to the floor above") with one button, *Rebuild for the new height*. Changing a
  floor's elevation or height also says how many kit items no longer fit.
- Only a kit with `follows` (the stairs) is checked: a kitchen's pieces (#597) never are, and a saved piece
  (`<id>_<key>`) is never rebuilt on its own.
- The rebuild (`kit-rebuild.ts`, in the kits bundle) makes the item again for this floor: the rise follows and the
  risers are worked out again. It changes the item itself only when **every** placed copy stands on a floor of that
  height; otherwise it saves a copy of the item ("Oak stairs (2)") for the copies on floors of that height and leaves the
  others as they are, so a copy that fits its floor never changes.
- Each rebuilt copy keeps its foot (the first riser, the kit's own 0, 0) where it was and takes the new size; the plan
  change is one undo step (the saved item stays, as after a save in Kits).

## Writing a kit

A kit is one object that the kits bundle registers (`frontend/src/kits/kit.ts`):

```ts
export interface Kit {
  id: string;                 // "stairs", "kitchen": also the start of its texts (kit_<id>_...)
  icon: string;               // an emoji for the buttons
  sections: KitSection[];     // the form, in groups
  defaults(ctx): KitParams;   // a new piece, for the floor it is built for
  normalize(raw, ctx): KitParams;  // stored or typed values, made whole and kept in range
  generate(params, ctx): KitBuild; // the recipe (size, parts, symbol, opening) and the hints
  changed?(params, key): KitParams; // optional: what changing one field does to others
  follow?(params, ctx): KitParams;  // optional: what goes with a new floor height (#613, see above)
  newName: string;            // text key of a new piece's name
  rooms?: string[]; tags?: string[]; // library rooms and search words for the item
}
```

Steps:

1. Make a folder `frontend/src/kits/<id>/` with the kit's parameters, layout and build.
2. Register it in `frontend/src/kits/all.ts` (`registerKit(myKit)`).
3. Add it to `KIT_LIST` in `frontend/src/kits/kit-list.ts`: the library and Settings show these buttons without loading
   the kits bundle. A test checks that the two lists agree.
4. Add the English texts to `frontend/src/i18n-late.ts` (see Texts below).
5. Write tests beside the kit: the maths, the hints and a valid recipe for every choice (see
   `frontend/src/kits/stairs/stairs.test.ts`).

### The context

`generate` gets a `KitContext` from the floor the piece is built for:

- `floorToFloor`: the height from this floor to the next one up (the top floor: its height plus 0.25 m).
- `ceiling`: the clear height of the floor.
- `floorName`.
- `floor`, `wallInterior` and `roomId`: the floor itself (its rooms and openings), the interior wall thickness and the
  room open in the editor. Only set when the plan has rooms; a kit that fits a room (the kitchen) reads them.

The user can pick another floor at the top of the form. The fields whose default changes with the floor height (the
stair's total rise) follow.

### The form

`sections` is a list of `{ key, fields }`. A field is one of:

| Type | Shown as | Notes |
| --- | --- | --- |
| `number` | a number box with its unit | `unit`: `mm` (stored in metres, shown in mm), `m`, `deg`, `count`. `min`, `max` and `step` are in stored units. `auto: true` adds an *Auto* box: the value 0 means "work it out". |
| `choice` | a list, or buttons with `buttons: true` | `options`: the stored values. |
| `toggle` | a tick box | |
| `colour` | the shared colour field with a reset to the kit's default | stored as `#rrggbb` |

Every field may have `show(params)` to hide it when it does not apply (the spiral's diameter), and `hint: true` to show
a line of help under it.

### Building the recipe

Use `RecipeBuilder` (`frontend/src/kits/recipe.ts`). Work in metres in the item's own space: x to the right, z towards
the front, y up. Call `finish()` at the end: it measures the parts, sets the item size and turns every part into
fractions of it.

- `box(x0, x1, y0, y1, z0, z1, look)` and `post(centre, w, d, y0, y1, look, rot)`.
- `cyl(...)` for round parts.
- `plate(points, y0, y1, look)`: a flat poly part (a winder tread, a worktop with a cut corner).
- `side(...)`: a band seen from the side and pushed sideways (a stringer, a cut string, a side panel). A band of more
  than 24 points is split into pieces.
- `bar(a, b, w, t, look)`: a bar from one 3D point to another (a handrail on the pitch, a spindle).
- `line`, `rect`, `circle`, `path` for the 2D symbol.
- `opening(ring)`: a convex outline (in plan, metres) cut into the floor above, for an item with `hole`.

A look is `{ color: role, edges?, glow? }`. Use the item colour roles (`wood`, `white`, `paint`, `dark`, `metal`,
`glass`, `accent`) and set the role colours and their names in `KitBuild.item.colors` and `role_names`, so the item
panel can recolour the piece. Keep within 400 parts: the stair kit uses 20 to 130.

### Hints and summary

`generate` returns `summary` (a few facts as chips: "13 risers of 200 mm") and `hints` (the rules it checks). A hint is
`{ level: "ok" | "warn" | "info", key, vars }`. Hints never block a save: they tell the user what to check.

### Texts

All in English, in `frontend/src/i18n-late.ts`:

- `kit_<id>`: the kit's name in "New {kit}" (lower case: "staircase").
- `kit_<id>_new_name`: a new piece's name.
- `kit_<id>_sec_<section>`: each section's title.
- `kit_<id>_<field>`: each field's label; `kit_<id>_<field>_hint` for a field with `hint: true`.
- `kit_<id>_<field>_<option>`: each choice option.
- `kit_<id>_rules`, `kit_<id>_rules_hint`: the hints box title and its line of help.
- `kit_<id>_rule_<key>` and `kit_<id>_sum_<key>`: each hint and summary text, with their `{vars}`.

## Kits of several items

A kit can return `pieces` in its build: each is a recipe of its own with a `key`, an optional `item` (colours, slots)
and an optional `place` (`x`, `z`, `rotation` in degrees on the floor). Kits then saves one custom item per piece, with
the id `<kit item id>_<key>` and the form values plus `piece: <key>`. The list shows the pieces as one entry; opening
one opens the whole kit item, deleting it deletes all of its pieces, and a save removes a piece the kit no longer makes
unless it is placed. *Place in the room* puts each saved piece where `place` says on the floor the piece was measured
for, and moves a copy that is placed already (`kits/kit-place.ts`). The editor and the Extensions page both hand Kits a
`place` callback; from Extensions, Kits starts on the floor with a room named like a kitchen, and the form's floor and
the kitchen's room select choose another.

A kit can also add its own area under the form with `workspace(w)`: it gets the form values, the context, the last
build, `kt` and `t` for texts, `set(patch)` to change values, and `ui`, a place to keep its own state (the chosen unit)
while the piece is open. The area is drawn inside the Kits page, so it uses the page's styles.

## The kitchen kit

`frontend/src/kits/kitchen/`. A fitted kitchen for a room of the plan, at UK sizes: base units 150 mm plinth + 720 mm
carcass + 40 mm worktop = 910 mm (a 30 mm quartz top: 900 mm), 600 mm deep (620 mm with the worktop); wall units 720 mm
high, 300 or 350 mm deep, their underside at 1400 to 1600 mm (1450 by default, 1450 to 1500 is usual); tall units up to the wall units' top.
About 30 unit types in UK widths from 150 to 1000 mm (`units.ts`), fronts slab, shaker, handleless or glass, handles
bar, knob, J-pull or none, and laminate, wood or quartz worktops with an upstand and a splashback behind the hob.

| File | What it does |
| --- | --- |
| `room.ts` | The room: picked in the form, else the room open in the editor, else one named like a kitchen, else the largest. Its walls' inner faces, and their doors and windows. Without a plan room the kit uses a 4.2 × 3.6 m room and says so. |
| `layout.ts` | The runs: single, galley, L or U along the room's walls, the main wall picked by length and window, an island facing the main run across the aisle, or a peninsula from its end. Where runs meet, one owns the corner and the other butts against it. |
| `propose.ts` | The first layout of units, by the rules below. Widths fill each run exactly (fillers at walls, end panels at free ends). |
| `plan.ts` | The kitchen's plan: the stored rows of units, or the proposal where a row is empty. A row too long for its run is cut back and the hints say so. |
| `build.ts` | The recipes: one per run and one for the island or peninsula, and the whole kitchen as the page's picture. |
| `rules.ts` | The hints: what a kitchen fitter checks. |
| `workspace.ts` | The kitchen's area on the Kits page: the room, the main wall, a tab per run, the elevation view and the chosen unit. |

The proposal puts the sink under a window (centred on it) with the dishwasher beside it, tall units (fridge freezer,
oven housing) at the ends of the runs, the hob in another run where it can, at least 300 mm of worktop from a corner
and from a tall unit and never under a window, a hood over the hob, wall units clear of windows and of tall units, and
corner units where runs meet. With *Hob on the island*, the hob goes on the island or peninsula, and *Island hood*
hangs a hood over it: a steel chimney hood from the ceiling, or an extractor flush in the ceiling. The hood is a piece
of its own (key `hood`), placed over the hob, up to the floor's ceiling, with lamps on the same live slot as a wall
hood's. The hints check the same rules after every change, plus the work triangle (sink, hob
and fridge) and the walkway round an island.

### Why one item per run

A kitchen is saved as one item per run (and one for the island) rather than one item for the whole room:

- Each run stands along its own wall. A single item would be a box the size of the room: it would cover the floor in
  the 2D plan, catch every tap inside the room, and its symbol would hide the room's other furniture.
- Each run can be moved by a few centimetres to meet a real wall, or turned, without moving the others.
- A run's live parts (hob, oven, dishwasher, fridge door, the lights under its wall units) link to entities on that
  run's item, and an item has at most 8 slots.
- An item has at most 400 parts. A U-shaped kitchen with wall units needs more than that; a run needs 60 to 150.

The kit item's form values are stored on every piece, so any piece opens the whole kitchen in Kits.

### Rows of units

Each run keeps its units as a short text per row (`ab`, `aw`: run A base and wall; `bb`, `bw`, `cb`, `cw`, `ib`):
`type:width[:front:colour:handle]` separated by commas, for example `filler:50,base:600,sink:600:glass::knob`. An empty
row follows the proposal. The first edit in the elevation view writes every row, so a later change to the form that
lays the kitchen out again (a new layout, another wall) is the only thing that moves units nobody touched.

### Live parts

With *Appliances* on, a run's item gets slots for its hob (zones glow), oven (its window lights), dishwasher and
washing machine (a light on the plinth while running), and fridge door (opens with a door contact). *Under-cabinet
lights* adds a light strip under the wall units with its glow on the wall below. A hood (on the wall or over the island) gets a *Cooker hood* slot: its lamps
light while the linked light, fan or switch is on. Link each slot on the placed run.

## The wardrobe kit

`frontend/src/kits/wardrobe/` (#602). Fitted furniture built to measure for a wall, an alcove or the space under the
stairs or the eaves. Types: fitted wardrobe, freestanding wardrobe, shelves or bookcase, alcove unit, sideboard, TV wall
unit, under the stairs; each type brings its own sizes (`typeDefaults`). UK sizes: 18 mm boards, a 350 or 580 mm carcass
(or any depth), a hat shelf at 1950 mm at most so the rail stays in reach, 200 mm drawers, hinged leaves up to 600 mm,
sliding doors on an 80 mm two-lane track.

| File | What it does |
| --- | --- |
| `bays.ts` | What a bay holds (`hang`, `hang2`, `shelves`, `drawers`, `shoes`, `cupboard`, `tv`, `filler`), its door, the sizes, and the row text. |
| `params.ts` | The form, the defaults per type, and what a change of a field resets. |
| `plan.ts` | The room (the kitchen's `room.ts`), the wall or alcove (a wall with a 150 to 900 mm wall beside it), the run and its return round a corner, the proposal and the rows fitted to the runs. |
| `build.ts` | The recipes: carcass, bays, doors, lights; one piece per run (`main`, `return`). Draws with the shared `pen.ts`. |
| `rules.ts` | The hints: door swing (the room in front of the unit), leaf width, hanger depth, sliding depth, shelf span, alcove fit. |
| `workspace.ts` | The wall select, a tab per run, the elevation view and the chosen bay. |

A run keeps its bays as a short text per row (`m`: the run, `r`: the return): `type:width[:count:door:leaves:colour]`,
for example `hang:900::mirror:2,drawers:500:4`. An empty row follows the proposal. A run's ends are zones outside the
bays: a filler scribed to a wall (`scribe`), an end panel, the blind corner behind the return (the return's depth and
50 mm), or a 50 mm gap where the return meets the run's front. With *Door contacts* each bay's doors (or each sliding
panel) get a contact slot; with more doors than free slots, neighbours share one (each leaf still turns on its own, by
its `piece`). *Lights inside* adds one glow slot for the LED strips.

## The bathroom kit

`frontend/src/kits/bathroom/`. A fitted bathroom, en-suite or cloakroom for a room of the plan (#614), at UK sizes:
baths 1500 to 1800 × 700 to 800 mm (straight, P-shaped shower bath, freestanding, corner), shower trays from 760 to
1200 mm (quadrant, square, rectangle, walk-in with a glass panel), close-coupled, back-to-wall and wall-hung WCs,
pedestal, semi-pedestal and cloakroom basins, vanity units (floor-standing, wall-hung, double, countertop basin, WC and
vanity combination), cupboards, a tall unit and heated towel rails; on the wall mirrors (plain, lit, cabinet), glass
shelves, a wall cupboard and an extractor fan (`fittings.ts`).

| File | What it does |
| --- | --- |
| `room.ts` | The room: picked in the form, else the room open in the editor if it is named like a bathroom, else one named like a bathroom, else the open room, else the smallest. Its walls' clear stretches between doors, the corners where two walls meet square, and the doors' swing into the room. Without a plan room the kit uses a 2.4 × 2.0 m room and says so. |
| `space.ts` | Each fitting's footprint and the activity spaces a fitter keeps in front of it, tested against the room and the other fittings. |
| `propose.ts` | The first layout: bath or shower by the room's name and size (*Auto*), then the WC, the basin, the towel rail and storage, each at the best free place; the mirror over the basin, the fan over the shower or bath. |
| `plan.ts` | The bathroom's plan: the stored rows, or the proposal where a wall's rows no longer match its stretches. A bath or shower in a corner takes that corner from the next wall's row. |
| `tiles.ts` | Wall tiles by level: full beside a shower, half beside a bath, a splashback behind a basin; cut round doors and windows. |
| `build.ts` | The recipes: one per wall with fittings, its tiles and its devices, and the whole bathroom as the page's picture. |
| `rules.ts` | The hints: what a bathroom fitter checks. |
| `workspace.ts` | The bathroom's area on the Kits page: the room, a tab per wall, the elevation view, the wall's tiles and the chosen fitting. |

The spaces follow UK guidance (BS 6465-2 and the usual fitter's rules): 700 mm in front of the WC (800 wide) and the
basin, 200 mm each side of the WC's middle line, a 1100 × 700 mm drying space beside the bath and 700 mm in front of a
shower, with the doors' swing kept clear. The proposal tries them strictly first; a WC or a basin it can only fit with a
shorter space is still placed, and the hints say how much space there is. The hints also check corner fittings in
corners, nothing hung over a window, an extractor fan (Approved Document F: 15 l/s with a bath or shower, 6 l/s in a WC),
IP44 lights within 600 mm of a bath or shower (zone 2) and an electric shower's own circuit.

Each wall keeps its fittings as two rows (`f0`..`f7` on the floor, `w0`..`w7` on the wall), the stretches between doors
separated by `|`: `type:width[:size:colour:taps]`, for example `bath:1700:700::shower|wc_btw:500,space:300`. As in the
kitchen, the first edit writes every row. `tiles` keeps each wall's own tiling and colour, comma-separated by wall.

Live parts (*Link devices*): the shower's controls (a pump or electric shower, its lamp lights with the linked switch or
water heater), the towel rail's lamp (switch or climate), the lit mirror and the cabinet light (light), *LED strips*
under a wall-hung vanity, *Extractor fan* (its blades turn with a fan or switch), *Underfloor heating* (a thermostat by
the door, lit while the climate entity heats) and *Leak sensor* (a puck by the WC, its status light). A bathroom is one
item per wall, for the same reasons as the kitchen's runs.

Colours: while the sanitaryware, furniture, tops and taps keep their default colour, the item gives those roles no
colour of its own and the look's palette draws them (white and chrome in every look; an own light colour turns warm in
the realistic look). Changed fronts go in the `paint` role, not `front` (a pack item's white parts take the front colour
unless white has its own), tops in `wood`. Mirror glass is the look's chrome (`metal`) with the default taps, else
silver-blue (`pot`), with a darker bevel round it.

## The elevation view

`frontend/src/kits/elevation.ts` is shared by every kit that edits units along a wall (the kitchen, the bathroom, the
wardrobe kit #602). It has two parts:

- `renderElevation(elevation, { selected, onSelect, label })`: an SVG of a wall seen from the room, with its doors and
  windows and the units as boxes that can be tapped or chosen with the keyboard. `Elevation` is `{ length, height,
  boxes, openings, levels }` in millimetres; a box has a `key` (handed back on a tap), a label, a width line, a kind
  (`unit`, `appliance`, `gap`, `filler`, `wall`) and an optional colour swatch. `elevationCss` is its look.
- Row editing that keeps a row's width: `moveItem`, `insertItem`, `duplicateItem`, `replaceItem`, `removeItem` and
  `roomFor`. A row's "flex" units (a kitchen's filler and gap) give way when a unit is put in or made wider; a unit taken
  out leaves one in its place. The kit says which units are flex with `RowRules`.
