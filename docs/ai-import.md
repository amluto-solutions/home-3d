# Let an AI draw your home

You have a floor plan and a phone full of photos. An AI can turn them into a plan for Home 3D: rooms, doors, windows,
furniture, the garden and the roof. You check the result before anything in your home changes.

There are two ways:

| | With a chat | With an AI agent |
| --- | --- | --- |
| **For** | everyone | people who already use an agent such as Claude Code |
| **You need** | ChatGPT, Claude, Gemini or another AI that can read pictures | an agent that can connect to an MCP server |
| **How** | copy a prompt, paste the answer | the agent works in Home 3D's draft by itself |

You do not need to know anything about AI for the chat. If you can send a photo in a chat, you can do it.

## With a chat

A free account with ChatGPT, Claude or Gemini works, but some free plans limit how many pictures you can send in a day.

Choose **More → Open editor**, open the floor menu and choose **Import a plan …** (also on an empty home's start
list and in **Settings → Backup**), then **With an AI**.

1. **Copy the prompt** and paste it into a new chat. Add your pictures and send.
   The answer can take a minute or two.
2. **Copy the whole answer**, most chats have a copy button under it, and **paste it** into the box. Text around the plan does
   not matter.
3. **Check the plan.** Home 3D draws it and lists what does not fit: rooms that overlap, a door that is on no wall, a
   bedroom without a window. Click an entry to see its place in the drawing.

Something is wrong? Press **Copy the check for the AI** and paste it into the same chat. The AI gets the list and the
plan, and answers with a better one. **Save the plan picture** gives you a drawing with a grid of one metre, names and
sizes: add it to the chat, and the AI sees what it drew. Two or three rounds are normal.

When you are happy, choose where the plan goes (a new home, new floors, or beside what is on this floor) and press
**Import**. New floors and an addition are one step: **Undo** takes them away again.

The AI gets the shape of the house right more often than the furniture. Expect to move a few things by hand. After the
import, the plan is yours to change like one you drew yourself.

![The check: two things to look at again, a drawing of the plan with numbered marks, and the links to devices](images/readme-ai-check.jpg)

A punch bag or a pool table is in a pack that does not come with Home 3D. The import then takes the nearest item it has,
and a line above the plan says, for example, "2 items fit better from: Games & sport". Press **Add pack**, and after that
**Use the better match**. The items keep their places.

### Which pictures help

- The floor plan of every floor, with measurements if it has them. A photo or a hand sketch is fine.
- Two photos of each room, taken from opposite corners.
- Every wall with a door or a window that is not in those photos.
- Each side of the house from outside, and the roof.

The pictures go to the AI you choose and are handled under its terms. Home 3D does not get them.

### If the answer does not work

| Home 3D says | Do this |
| --- | --- |
| The plan stops in the middle | The answer was too long for the chat. Ask the AI to go on exactly where it stopped, then paste both parts one after the other. |
| The plan has a mistake in its JSON | Ask the AI to correct the JSON and to send the whole plan again. |
| There is no plan in this text | Ask for the plan as JSON, or start a new chat with the prompt. |

You can also save the answer as a `.json` file and import that.

## With an AI agent

The agent connects to Home 3D itself. It looks up library items, writes a draft, checks it, looks at a drawing of it and
corrects it. It cannot save your plan, switch anything or read what your devices are doing.

1. An administrator switches it on: **Settings → Devices & services → Home 3D → Configure**. A second option lets the
   agent read the **names** of your devices and areas, so it can suggest links. Both are off at first.
2. **Import a plan … → With an AI → Connect an AI agent** shows the address. Add it to your agent as an MCP server, with
   a long-lived access token from your Home Assistant profile.
3. Give the agent your floor plan and photos and ask for a plan.

When the agent has something to show, the editor says **An AI agent prepared a plan**. **Review** opens it, and follows
the agent while it works. **Dismiss** deletes it.

## Links to your devices

A plan may suggest which Home Assistant device belongs to a lamp, a door or a window, and which area to a room. The
import lists every suggestion, unticked: tick the ones you want, or press **Tick all**. One that does not exist in your
Home Assistant, or that does not fit (a light on a door lock), cannot be ticked. Only ticked links are imported.

## The prompt

The button copies this text. Every key it uses is described in [plan-format.md](plan-format.md).

```text
Turn my floor plan and photos into a plan of my home for Home 3D. I attach the floor plan and photos of the rooms and the outside. If a picture is missing or unreadable, carry on and say so in "unsure".

Work in this order:
1. Floor plan: list every floor and room with its measurements. Put the origin [0, 0] at the top left corner of the house. Write down the corner coordinates of every room.
   Scale: take a written inside size (a room of 4.20 m) and measure the drawing against it.
   An inside size plus half the wall on each side gives the centre lines the outlines follow.
2. Photos: note for each photo which room it shows and which way it looks. Match doors, windows and corners with the floor plan.
3. Doors and windows: go round every room wall by wall. Check each door and window of the floor plan in the photos, and look for ones the plan does not show. Look also for spaces that are easy to miss: a cupboard under the stairs, a bay window, windows in the roof slope, low storage behind attic walls. Judge widths and sill heights by things of known size (a door is about 2 m high, a worktop 0.9 m).
4. Furniture: take one room at a time. List what its photos show, place it with real sizes against the right wall, then compare with the photos again. Count the lamps: the plan has as many as the room, each of the kind you see. Only place what you can see; a thing you expect but do not see goes into "unsure".
5. Outside: garden areas, the roof (its shape, and how high the walls are where it starts) and the colour of the walls.
6. Check before you answer: neighbouring rooms have the same corners, no rooms overlap, every door and window lies on a wall, every room has a door, every item stands inside its room and keeps doors free.

Answer with one JSON object in a code block and nothing else. If it is too long for one answer, stop anywhere; when I say "go on", continue with the next character.

Rules
- Metres. x runs right, z runs DOWN the page. "at" and "points" are [x, z].
- A room outline follows the MIDDLE of its walls, so two rooms with a shared wall use the same corner coordinates. If the plan gives inside measurements, add half a wall on each side (inner walls 0.12 m thick, outer walls 0.3 m, unless stated). List the corners in order around the room. Do not repeat the first.
- One entry in "floors" per storey, lowest first. "elevation" is its height above the ground floor. All floors share one origin.
- Doors and windows: "at" is the middle of the opening, exactly on the room's edge. List a door between two rooms once. "kind": "patio" for a glass door to the floor (terrace door, bifold), "opening" for a passage without a door, "garage" for a garage door. "leaves": 2 for a double one. "hinge": [x, z] is the end with the hinges; "opens_into": the room the door swings into. "sill" is the height of a window's bottom edge.
- How they move and look, only where you see it. "action": for a door "pocket", "barn", "fold" or "stable"; for a window or a "patio" "slide", "fold", "sash", "awning" (top-hung), "louvre" or "fixed"; for a garage door "side_hinged" or "side_slide". "leaf_count": the panels of "slide" and "fold"; "hinge" is then the end they go to. "shape": "arch" (also a door or an "opening"; "shape_low" is the height of its straight sides) or "round" for a window. "style" of a door: "front", "glass" or "sliding". An "opening" with a "sill" is a hatch.
- An attic inside a pitched roof is a floor of its own with "knee_wall": the height in metres of its low side walls, from its floor to where the slope starts (0 if the slope starts at the floor). Draw its rooms out to those low walls, not only where one can stand. Leave out its "height". A floor with full-height walls has no "knee_wall".
- A window in the roof slope has "kind": "roof". "at" is its middle seen from above, "width" runs along the eave, "height" up the slope.
- Furniture: "find" describes the item in a few English words ("corner sofa", "round dining table"), without brands. "at" is its middle, "width" runs along its front, "depth" from front to back. "rotation" in degrees clockwise: 0 = the front looks down the page, 90 = left, 180 = up, 270 = right. The front is the side you use: the seat side of a sofa, the doors of a cupboard, the screen of a TV, the foot end of a bed. So a bed with its head against the upper wall has rotation 0. "elevation" for things on a wall. "color" is the main colour; give it to every larger item, or it comes in plain. Leave out small things.
- "floor_material": wood, oak, tiles, carpet, stone, concrete, herringbone, large_tiles or vinyl. Give each room its "floor_material" and "wall_color" from the photos. Colours are "#rrggbb".
- "outdoor" areas have "type": lawn, terrace, path, driveway, pool, bed, wild, hedge, fence, pergola or balcony.
- "roof": "type" none, flat, gable or hip, "pitch" in degrees, "ridge" along the "long" or "short" side, "material" tile, slate, metal or green. A flat in a larger building has "type": "none".
- Do not invent. List every guess in "unsure" with its floor and place, so I can check it.

Example (a tiny house; yours has all its rooms):
{
  "format": "home3d-import",
  "units": "m",
  "facade_color": "#e8e2d6",
  "roof": { "type": "gable", "pitch": 35, "ridge": "long", "overhang": 0.4, "material": "tile", "color": "#8a4b38" },
  "floors": [
    {
      "name": "Ground floor",
      "elevation": 0,
      "height": 2.5,
      "rooms": [
        { "name": "Living room", "points": [[0, 0], [5, 0], [5, 4], [0, 4]], "floor_material": "oak" },
        { "name": "Hall", "points": [[5, 0], [7, 0], [7, 4], [5, 4]], "floor_material": "tiles" }
      ],
      "doors": [
        { "at": [6, 4], "width": 1.0, "hinge": [5.55, 4], "opens_into": "Hall" },
        { "at": [5, 2.5], "width": 0.9 }
      ],
      "windows": [
        { "at": [2.5, 0], "width": 1.8, "height": 1.3, "sill": 0.9, "leaves": 2 },
        { "at": [0, 2], "width": 1.6, "height": 2.1, "sill": 0 }
      ],
      "furniture": [
        { "find": "three-seat sofa", "at": [2.5, 3.4], "width": 2.1, "depth": 0.9, "rotation": 180, "color": "#7d8790" },
        { "find": "coffee table", "at": [2.5, 2.2], "width": 1.1, "depth": 0.6 }
      ],
      "outdoor": [ { "type": "terrace", "points": [[-3, 0], [-0.2, 0], [-0.2, 4], [-3, 4]] } ]
    }
  ],
  "unsure": [ { "text": "The window on the left could be a door.", "floor": "Ground floor", "at": [0, 2] } ]
}
```

If you would rather draw yourself, put a picture of the floor plan under the floor as a background and trace over it.
