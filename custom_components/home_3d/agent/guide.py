"""What an AI agent is told first (#696): how to work, and the draft format with a short complete example. The example
passes every check (tests/test_agent_tools.py), so an agent can start from it."""

from __future__ import annotations

import json
from typing import Any

from .clean import ACTIONS, DOOR_LOOKS, FORMAT, MAX_LISTS, PANELS
from .words import FLOOR_MATERIALS, OUTDOOR_TYPES, ROOF_SHAPES

EXAMPLE: dict[str, Any] = {
    "format": FORMAT,
    "units": "m",
    "rooms_at": "centre",
    "roof": {"type": "gable", "pitch": 35, "ridge": "long", "material": "tile", "color": "#7a4a3a"},
    "floors": [
        {
            "name": "Ground floor",
            "elevation": 0,
            "height": 2.5,
            "rooms": [
                {"name": "Living room", "points": [[0, 0], [5, 0], [5, 4], [0, 4]], "floor_material": "oak"},
                {"name": "Hall", "points": [[5, 0], [7, 0], [7, 4], [5, 4]], "floor_material": "tiles"},
            ],
            "doors": [
                {"at": [6, 4], "width": 0.95},
                {"at": [5, 2], "width": 0.8, "hinge": [5, 1.6], "opens_into": "Living room"},
            ],
            "windows": [{"at": [2.5, 0], "width": 1.8, "height": 1.3, "sill": 0.9}],
            "furniture": [
                {"find": "3 seat sofa", "at": [2.5, 3.4], "rotation": 180, "color": "#6b7a8f"},
                {"find": "tv bench", "at": [2.5, 0.35], "width": 1.6, "depth": 0.4, "rotation": 0},
            ],
            "outdoor": [{"type": "terrace", "points": [[0, 4.2], [5, 4.2], [5, 7], [0, 7]], "name": "Terrace"}],
        }
    ],
    "unsure": [{"text": "The width of the front door is a guess.", "floor": "Ground floor", "at": [6, 4]}],
}

ORDER = """\
# How to prepare a plan for Home 3D

You prepare a DRAFT of the home. You cannot save the plan: an editor opens your draft in Home 3D, looks at it and
imports it. Home 3D never sees your pictures; you read them yourself.

1. Look at everything the user gave you: the floor plan of each floor, then the photos. Work out the scale before you
   place anything (see "How to measure").
2. Optional: get_plan shows what the home's plan has now. Use it when the user wants that plan changed or completed.
3. Choose one corner of the house as [0, 0] and use the same zero point on every floor.
4. set_draft with floors, rooms, doors and windows first. Get these right before you add furniture.
5. check_draft, then correct every error and look at each warning. Use edit_draft for small corrections.
6. draw_draft for each floor, and compare it with the original plan side by side: the shape and size of each room,
   which rooms touch, and which wall each door and window is in. Correct what differs. Repeat steps 5 and 6.
7. Add furniture, floors, colours, outdoor areas and the roof, room by room, from the photos (see "How to read the
   photos"). Use "find" with plain words, or search_items for exact items: look up a whole room in one call with
   "searches". Check and draw again.
8. Write what you could not see or had to guess in "unsure". Do not invent rooms, measurements or furniture.
9. submit_draft when there are no errors. Then tell the user to open the Home 3D editor, where the draft waits.

# How to measure

- Scale the plan from a written size. Sizes written in a room ("4.20 x 3.60 m") are inside sizes: from wall face to
  wall face. Measure the same room on the picture between its inner wall faces; metres per pixel = the written size /
  the pixels. Check the scale with a second room. Without any written size, use a known length: an inside door is
  about 0.8 m wide.
- With "rooms_at": "centre" (the default) an outline runs along the middle of the walls. Add half of each wall to the
  inside size: about 0.05 m for an inside wall and 0.15 m for an outer wall on each side. So a room of 4.20 m inside,
  between two inside walls, is 4.30 m from centre line to centre line. Or write the inside sizes as they are and set
  "rooms_at": "inner".
- Stairs: put an item "stairs" (find "stairs", or "u-shaped stairs") on the LOWER floor, where the flight is. It rises
  away from its front, so its front is at the bottom step. On the upper floor the stairs open the floor by
  themselves: give that floor the room around the top of the stairs (a landing or hall) and no room or item for the
  hole. Use an item "stairwell" only for another hole in a floor, such as a gallery.
- Outside: a terrace, a garden or a drive is an "outdoor" area. Furniture may stand on it (a garden table, a car);
  its middle may lie outside every room there.

# How to read the photos

Take one room at a time and look at all its photos together. First write down what they show, then place it, then look
at the photos once more and compare.

- Lights: count every ceiling light, downlight, spotlight, wall light and lamp. The room in your draft has the same
  number, each of the kind the photo shows (a rattan globe, a drum shade, a bare bulb).
- Colours: give each room its floor_material and wall_color, and each larger item the colour of its frame or cover in
  "color". Without one it comes in plain.
- Things of the same kind count one by one: three monitors, two shelves side by side, four cushioned chairs.
- What people know their home by: a 3D printer, a server rack, a cat tree, a pet feeder, an exercise bike.
- Place only what you can see. A thing you only expect (a fireplace because there is a chimney, a pouffe under a
  table) goes into "unsure", not into the draft.
- Spaces that are easy to miss: a cupboard under the stairs, a bay window (its floor is part of the room's outline), the
  low storage behind the walls of an attic room, a loft over a garage. Each is a room of its own when one can
  open it.
- An attic inside a pitched roof is a floor of its own with "knee_wall": the height of its low side walls, from its
  floor to where the slope starts (0 if the slope starts at the floor). Draw its rooms out to those low walls, not only
  where one can stand. Leave out its "height". A floor with full-height walls has no "knee_wall".
- Windows in the roof slope: count them on the photos from outside and inside. Each is a window with "kind": "roof".
- A chimney on an outside wall is an extra wall or nothing at all. The item "chimney breast" belongs inside a room;
  never stretch it over several floors.

Every change gives the draft a new "revision". edit_draft and submit_draft need the latest one. Indexes count from 0 and
move up when an entry before them is removed.
"""

FORMAT_TEXT = f"""\
# The draft format

Plan view from above. x grows to the right, z grows down the page. Points are [x, z] in "units". Every key is optional
unless marked *. Leave out what you do not know. Colours are "#rrggbb".

Top level
- format*: "{FORMAT}". units: "m" (default), "cm" or "mm"; used for every length and point.
- rooms_at: "centre" (default): outlines run along the middle of the walls, so two neighbours share the same edge with
  the same corners. "inner": outlines are the inside faces of the rooms; neighbours then lie one wall apart.
- floors*: the floors, lowest first. facade_color: the outside walls.
- roof: {{type: "none"|"flat"|"gable"|"hip", pitch: degrees, ridge: "long"|"short", overhang, material:
  "tile"|"slate"|"metal"|"green", color}}. For a roof of several parts instead of type: sections: [{{shape:
  {"|".join(ROOF_SHAPES)}, from: [x, z], to: [x, z], ridge: "x"|"z", eave: height, pitch: degrees}}].
- unsure: up to {MAX_LISTS["unsure"]} notes {{text*, floor: name, at: [x, z]}} about what you could not see or guessed.

A floor: name, elevation (height of its floor surface above the ground floor), height (floor to ceiling), knee_wall
(only for an attic inside a pitched roof: the height of its low side walls, 0 to 3 m; then leave out height), and lists:
- rooms*: {{name, points*: the corners in order around the room, floor_material: {"|".join(FLOOR_MATERIALS)},
  floor_color, wall_color, area: a Home Assistant area}}. List each corner once; do not repeat the first one.
  Rooms never overlap. A wide passage between two rooms is a door as wide as the passage.
- doors: {{at*: the middle of the door ON the wall line, width, height, kind, leaves: 1|2, hinge, opens_into, contact,
  lock, cover}}. kind: "door" (default, a leaf that swings), "garage", "patio" (glass to the floor: a terrace door
  or bifolds; 2 leaves unless you say 1) or "opening" (an open passage without a leaf, as wide as the passage; with a
  sill, the height of its lower edge, it is a hole in the wall such as a serving hatch).
  hinge: [x, z], the end of the door where its hinges are (on the plan: where the swing arc starts). opens_into: the
  name of the room the leaf swings into. A door between two rooms is listed once.
  Also, where you see it: action: {"|".join(ACTIONS["door"])} for a door, one of the window's for a patio,
  {"|".join(ACTIONS["garage"])} for a garage door; style: {"|".join(DOOR_LOOKS)} for the kind door;
  shape: "arch" for a door, patio or opening, with shape_low: the height of its straight sides.
- windows: {{at*: the middle ON the wall line, width, height, sill: height of its lower edge, sill_board:
  "auto"|"none"|"inside"|"outside", leaves: 1|2, hinge: [x, z], the end with the hinges, contact, cover}}
  action: {"|".join(ACTIONS["window"])} (awning is hinged at the top). leaf_count: {PANELS[0]} to {PANELS[1]} panels for
  slide and fold; hinge is then the end they go to, and leaves 2 parts them in the middle. shape: "arch" or "round"; an
  opening with a shape takes no action.
  A window in the slope of the roof has kind: "roof". Its at is the middle seen from above, inside the room; width runs
  along the eave, height up the slope (default 0.78 x 1.18 m). It has no sill, hinge or leaves.
- furniture: {{find: words such as "grey corner sofa", or item: an exact type from search_items; name; at*: its middle;
  width, depth, height (default: the item's own size); rotation: degrees clockwise; elevation: height above the floor;
  color; entity}}. At rotation 0 the front faces down the page (+z); 90 faces left (-x), 180 up (-z), 270 right (+x).
  The front is the side you use: the seat side of a sofa, the doors of a cupboard, the screen of a TV, the foot end
  of a bed. So a bed with its head against the upper wall has rotation 0. A round item keeps its round shape: give it
  one size, as width.
- walls: extra walls that bound no room: {{from*: [x, z], to*: [x, z], thickness, height}}
- outdoor: {{type*: {"|".join(OUTDOOR_TYPES)}, points*, height, name}}

Limits: {MAX_LISTS["floors"]} floors; for each floor {MAX_LISTS["rooms"]} rooms, {MAX_LISTS["doors"]} doors,
{MAX_LISTS["windows"]} windows, {MAX_LISTS["furniture"]} items; 2 MB in all. A value that cannot be used is left out,
and the answer says which and why.
"""

LINKS_ON = """\
# Links to devices

The owner lets you read the names of devices and areas: see list_devices. When it is clear which device an item, a door
or a window is, add it: furniture.entity (a lamp's light, a TV's media player), doors and windows contact (a door or
window sensor), lock, cover (a blind, a garage door), rooms.area. Leave out what you are not sure of; the editor asks
the person to confirm the links.
"""

LINKS_OFF = """\
# Links to devices

You cannot read this home's devices. Leave out entity, contact, lock, cover and area: Home 3D takes them out of the
draft.
"""


def guide_text(devices: bool) -> str:
    """The whole guide; `devices`: whether the agent may read the names of devices."""
    example = json.dumps(EXAMPLE, ensure_ascii=False, separators=(", ", ": "))
    return "\n".join(
        (ORDER, FORMAT_TEXT, "# A complete example\n", example, "", LINKS_ON if devices else LINKS_OFF)
    ).strip()
