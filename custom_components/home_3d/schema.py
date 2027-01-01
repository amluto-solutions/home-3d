"""Validation schemas for the building data (mirrors frontend/src/model.ts).

Known fields are checked; fields added by newer frontends are passed through (extra=ALLOW_EXTRA),
so saving keeps working after a frontend update until Home Assistant restarts with the new backend.

The two must not drift apart (#166): tests/test_contract.py checks that every field here is in the frontend's
contract plan (tests/fixtures/contract/plan.json, written from frontend/src/plan-contract.fixture.ts, which holds every
field model.ts has) and that the contract plan has no field this schema does not know.
"""

from __future__ import annotations

import json
import math
import re
from typing import Any

import voluptuous as vol

from .const import PET_EVENT_REFUSED, PLAN_VERSION, TIME_PATTERN
from .migrations import migrate_plan
from .packs import COLOUR_ROLES
from .racks import RACK_CONTENTS_SCHEMA
from .recipes import recipes_validator

MAX_FLOORS = 20
MAX_ROOMS = 200
MAX_POINTS = 200
# entities a room keeps out of its panel or shows without state: an LED strip from Govee2MQTT alone brings
# hundreds of segment lights into an area (#645)
MAX_HIDDEN = 2000
MAX_ITEMS = 1000
MAX_IMAGE_CHARS = 8 * 1024 * 1024
# the pictures of one home (#364): every change rewrites them all as one file. A real plan (a background plan of up to
# 2048 px per floor, a few hundred item pictures of up to 512 px) stays far below both; they only stop a runaway client
MAX_IMAGES = 300
MAX_IMAGES_CHARS = 96 * 1024 * 1024

_ID = vol.All(str, vol.Length(min=1, max=64), vol.Match(r"^[A-Za-z0-9_\-.]+$"))
_NAME = vol.All(str, vol.Length(max=100))
_COORD = vol.All(vol.Coerce(float), vol.Range(min=-1000, max=1000))
_LENGTH = vol.All(vol.Coerce(float), vol.Range(min=0, max=100))
_POINT = vol.All([_COORD], vol.Length(min=2, max=2))
_ENTITY_REF = vol.Any(None, vol.All(str, vol.Length(max=255)))

# what feeds a consumer unit, or the one a thing hangs on (#871): an item's id or a word; one that is gone: the main one
_BOARD_REF = vol.Any(None, vol.All(str, vol.Length(max=64)))

_SENSOR_REF = vol.Any(None, vol.All(str, vol.Length(max=255)))

# what a module keeps on an item of the plan, by the module's id (plain JSON the module reads itself)
_MODULE_DATA = vol.Any(None, vol.All({vol.All(str, vol.Length(min=1, max=64)): dict}, vol.Length(max=20)))

# a camera to open with: angles, distance and (optional) the point it looks at; for a floor or a room the
# point's height is counted from that floor
# a warning's kind as the 3D view's banner names it (#138): the house's own or a module's
ALERT_KIND = vol.All(str, vol.Length(min=1, max=64))
# warnings about life and property: they can be dismissed for now, never ignored for good (alerts.ts SAFETY_ALERTS)
SAFETY_ALERTS = frozenset({"smoke", "co", "gas", "water", "alarm", "alarm_pending"})


def _drop_safety_alerts(entries: list[dict]) -> list[dict]:
    """An ignored warning of a safety kind is dropped: smoke, CO, gas, water and the alarm always warn again."""
    return [e for e in entries if e["kind"] not in SAFETY_ALERTS]


# how a room's panel lists its entities (#229): pinned ones on top, the order of the rows and of the groups; ids of
# entities no longer in the room are ignored by the panel, so they need no cleaning up here
_ENTITY_IDS = [vol.All(str, vol.Length(max=255))]
PANEL_LAYOUT_SCHEMA = vol.Any(
    None,
    {
        vol.Optional("pinned"): vol.All(_ENTITY_IDS, vol.Length(max=100)),
        vol.Optional("order"): vol.All(_ENTITY_IDS, vol.Length(max=MAX_HIDDEN)),
        vol.Optional("groups"): vol.All([vol.All(str, vol.Length(max=32))], vol.Length(max=16)),
    },
)

START_VIEW_SCHEMA = vol.Schema(
    {
        # the camera may have turned round several times: the angle counts once round (#416)
        vol.Required("theta"): vol.All(vol.Coerce(float), lambda v: math.remainder(v, math.tau)),
        vol.Required("phi"): vol.All(vol.Coerce(float), vol.Range(min=0, max=3.2)),
        vol.Required("radius"): vol.All(vol.Coerce(float), vol.Range(min=1, max=500)),
        vol.Optional("target"): {
            vol.Required("x"): vol.All(vol.Coerce(float), vol.Range(min=-1000, max=1000)),
            vol.Required("y"): vol.All(vol.Coerce(float), vol.Range(min=-200, max=200)),
            vol.Required("z"): vol.All(vol.Coerce(float), vol.Range(min=-1000, max=1000)),
        },
    },
    extra=vol.ALLOW_EXTRA,
)

# a saved view (#620, frontend saved-views.ts): a name, the camera (its target's height counts from the floor), the
# floor and room shown (None: the house, no room), a style id and the layers it switches (None: left as they are)
MAX_SAVED_VIEWS = 30
SAVED_VIEW_SCHEMA = vol.Schema(
    {
        vol.Required("id"): vol.All(str, vol.Length(min=1, max=64)),
        vol.Required("name"): vol.All(str, vol.Strip, vol.Length(min=1, max=40)),
        vol.Required("camera"): START_VIEW_SCHEMA,
        vol.Optional("floor_id", default=None): vol.Any(None, vol.All(str, vol.Length(max=64))),
        vol.Optional("room_id", default=None): vol.Any(None, vol.All(str, vol.Length(max=64))),
        vol.Optional("style", default=None): vol.Any(None, vol.All(str, vol.Length(max=64))),
        vol.Optional("layers", default=None): vol.Any(
            None,
            vol.Schema(
                {
                    vol.Optional("holograms"): vol.Any(None, bool),
                    vol.Optional("flows"): vol.Any(None, bool),
                    # a heatmap mode as the frontend names it (heatmap.ts); a word it does not know leaves the heatmap
                    # as it is (a free string, so a new mode needs no new plan version)
                    vol.Optional("heat"): vol.Any(None, vol.All(str, vol.Length(max=20))),
                },
                extra=vol.ALLOW_EXTRA,
            ),
        ),
    },
    extra=vol.ALLOW_EXTRA,
)

# a colour as "#rrggbb" (wall colours, the facade colour: #437)
_HEX_COLOR = vol.All(str, vol.Match(r"^#[0-9a-fA-F]{6}$"))

# a roof covering or a facade finish (#635: "tile", "slate", "metal", "green"; "brick", "render", "timber", "stone"). An
# open word on purpose, like blind_side: a word the frontend does not know draws plain, so no closed set of choices
# (and no PLAN_VERSION bump) for optional keys an older release keeps as they are
_SURFACE = vol.Any(None, vol.All(str, vol.Length(max=16)))

# the tiles on one wall of a room (#923): up to `height` m (None = the whole wall), one tile `w` x `h` m,
# and the colours of the tiles and of the joints
WALL_TILES_SCHEMA = vol.Schema(
    {
        vol.Optional("height"): vol.Any(None, vol.All(vol.Coerce(float), vol.Range(min=0.05, max=20))),
        # how high above the floor they begin (a splashback over a worktop; None = at the floor)
        vol.Optional("from"): vol.Any(None, vol.All(vol.Coerce(float), vol.Range(min=0, max=20))),
        # where they begin and end along the wall, from its first corner (None = the whole wall, #927)
        vol.Optional("start"): vol.Any(None, _LENGTH),
        vol.Optional("end"): vol.Any(None, _LENGTH),
        vol.Required("w"): vol.All(vol.Coerce(float), vol.Range(min=0.02, max=3)),
        vol.Required("h"): vol.All(vol.Coerce(float), vol.Range(min=0.02, max=3)),
        vol.Required("color"): _HEX_COLOR,
        vol.Required("grout"): _HEX_COLOR,
    },
    extra=vol.ALLOW_EXTRA,
)


def _rule(value: Any) -> Any:
    """A rule as for an item's icon or card (SHOW_RULE_SCHEMA stands further down)."""
    return SHOW_RULE_SCHEMA(value)


ROOM_SCHEMA = vol.Schema(
    {
        # room climate read from chosen sensors (None = automatic, "none" = no value)
        vol.Optional("climate", default=None): vol.Any(
            None,
            {
                vol.Optional("temperature", default=None): _SENSOR_REF,
                vol.Optional("humidity", default=None): _SENSOR_REF,
                vol.Optional("co2", default=None): _SENSOR_REF,
            },
        ),
        # leak and motion sensors chosen for the live room effects (None = automatic, "none" = none, #10)
        vol.Optional("live", default=None): vol.Any(
            None,
            {
                vol.Optional("leak", default=None): _SENSOR_REF,
                vol.Optional("motion", default=None): _SENSOR_REF,
            },
        ),
        # underfloor heating (#664): the floor glows as it heats; "auto" = the room's thermostat, else the entity that
        # says so (None or missing = no floor heating)
        vol.Optional("floor_heating"): vol.Any(None, vol.All(str, vol.Length(max=255))),
        # its lights ask before they go on, off or both (#901), while the rule is met (None or missing = always).
        # An open word and open keys: an older Home 3D reads such a plan and only does not ask, so no new plan version
        vol.Optional("lights_ask"): vol.Any(
            None,
            vol.Schema(
                {
                    vol.Required("when"): vol.All(str, vol.Length(min=1, max=20)),
                    vol.Optional("rule"): vol.Any(None, _rule),
                },
                extra=vol.ALLOW_EXTRA,
            ),
        ),
        vol.Required("id"): _ID,
        vol.Required("name"): _NAME,
        # further names the voice answers to
        vol.Optional("aliases"): vol.All([vol.All(str, vol.Length(min=1, max=60))], vol.Length(max=12)),
        vol.Required("area_id"): vol.Any(None, vol.All(str, vol.Length(max=255))),
        vol.Required("points"): vol.All([_POINT], vol.Length(min=3, max=MAX_POINTS)),
        vol.Required("floor_material"): vol.All(str, vol.Length(max=32)),
        # the room's name moved from its middle in the plan and in 3D (metres; None = in the middle) (#458)
        vol.Optional("label_offset"): vol.Any(
            None, vol.All([vol.All(vol.Coerce(float), vol.Range(min=-100, max=100))], vol.Length(min=2, max=2))
        ),
        # left out of the room selector unless "Show hidden" is on (#298); the room is still drawn
        vol.Optional("hide_in_picker"): bool,
        # the camera this room opens with when it is tapped (None = framed from above)
        vol.Optional("start_view", default=None): vol.Any(None, START_VIEW_SCHEMA),
        # entities shown in the room's panel although they are not in the plan
        vol.Optional("panel", default=list): vol.All([vol.All(str, vol.Length(max=255))], vol.Length(max=100)),
        # entities of the area kept out of the room panel
        vol.Optional("hidden", default=list): vol.All([vol.All(str, vol.Length(max=255))], vol.Length(max=MAX_HIDDEN)),
        # entities whose state text the room panel leaves out
        vol.Optional("no_state", default=list): vol.All(
            [vol.All(str, vol.Length(max=255))], vol.Length(max=MAX_HIDDEN)
        ),
        # how the room panel lists them (#229)
        vol.Optional("panel_layout"): PANEL_LAYOUT_SCHEMA,
        # split points on each edge (metres from the edge's start) that cut the wall into parts of their own
        vol.Optional("wall_splits"): vol.All(
            [vol.Any(None, vol.All([vol.All(vol.Coerce(float), vol.Range(min=0.05, max=200))], vol.Length(max=16)))],
            vol.Length(max=MAX_POINTS),
        ),
        # ceiling height of the room (None = the floor height)
        vol.Optional("ceiling_height"): vol.Any(None, vol.All(vol.Coerce(float), vol.Range(min=1, max=30))),
        # colour of the room's side of each wall ("#rrggbb", None = wall_color) and of all its walls (#437)
        vol.Optional("wall_colors"): vol.Any(None, vol.All([vol.Any(None, _HEX_COLOR)], vol.Length(max=MAX_POINTS))),
        vol.Optional("wall_color"): vol.Any(None, _HEX_COLOR),
        # colour of the room's floor over its material (None = the material's own, #644)
        vol.Optional("floor_color"): vol.Any(None, _HEX_COLOR),
        # finish of the outer face of each wall (aligned with the points, None = plain, #635)
        vol.Optional("facades"): vol.Any(None, vol.All([_SURFACE], vol.Length(max=MAX_POINTS))),
        # tiles on the room's side of each wall (aligned with the points, None = none, #923)
        vol.Optional("wall_tiles"): vol.Any(
            None, vol.All([vol.Any(None, WALL_TILES_SCHEMA)], vol.Length(max=MAX_POINTS))
        ),
        # thickness of the wall on each edge in m (None = the building's exterior / interior thickness)
        vol.Optional("wall_thickness"): vol.All(
            [vol.Any(None, vol.All(vol.Coerce(float), vol.Range(min=0.02, max=1.5)))],
            vol.Length(max=MAX_POINTS),
        ),
        # height of the wall on each edge (None = full floor height, 0 = no wall), aligned with the points;
        # a split edge may carry one height per part instead
        vol.Optional("wall_heights"): vol.All(
            [
                vol.Any(
                    None,
                    vol.All(vol.Coerce(float), vol.Range(min=0, max=20)),
                    vol.All([vol.Any(None, vol.All(vol.Coerce(float), vol.Range(min=0, max=20)))], vol.Length(max=32)),
                )
            ],
            vol.Length(max=MAX_POINTS),
        ),
        # sloping walls: the height at an edge's start and end corner (None = its plain height)
        vol.Optional("wall_slopes"): vol.All(
            [
                vol.Any(
                    None,
                    vol.All([vol.All(vol.Coerce(float), vol.Range(min=0.05, max=20))], vol.Length(min=2, max=2)),
                )
            ],
            vol.Length(max=MAX_POINTS),
        ),
        # what a module keeps for this room or the whole house (its settings), by the module's id
        vol.Optional("mods"): _MODULE_DATA,
    },
    extra=vol.ALLOW_EXTRA,
)

# the materials a colour role can take (#40, frontend/src/role-materials.ts); the realistic look shows them
MATERIALS = ["matt", "gloss", "fabric", "glass", "metal", "rattan"]
# door looks (room door, front doors with glass and sidelights, glass and sliding door) and window looks
_OPENING_STYLES = ["interior", "front", "front_glass", "sidelight", "sidelights", "glass", "sliding", "passage"]
_OPENING_STYLES += ["standard", "bars", "glass_wall"]
# garage doors: sectional (the default), up-and-over (#24) or roller (#632)
_OPENING_STYLES += ["sectional", "up_and_over", "roller"]

OPENING_SCHEMA = vol.Schema(
    {
        vol.Required("id"): _ID,
        vol.Required("room_id"): _ID,
        vol.Required("edge"): vol.All(int, vol.Range(min=0, max=MAX_POINTS)),
        vol.Required("offset"): _LENGTH,
        # an opening in a free wall: the wall's id (room_id is then the room the wall stands in)
        vol.Optional("wall", default=None): vol.Any(None, _ID),
        vol.Required("width"): _LENGTH,
        vol.Required("type"): vol.In(["door", "window", "garage"]),
        vol.Required("sill"): _LENGTH,
        vol.Required("height"): _LENGTH,
        # window sash hinge as seen from the room; entities: None = assign automatically by area,
        # "none" = no entity
        vol.Optional("hinge", default="left"): vol.In(["left", "right"]),
        # double doors and windows: two leaves, the second with a contact of its own
        vol.Optional("leaves", default=1): vol.In([1, 2]),
        # doors: swing into the room ("in") or to the other side ("out")
        vol.Optional("swing", default="in"): vol.In(["in", "out"]),
        # look: None = automatic (front door in an exterior wall, room door inside; plain window)
        vol.Optional("style", default=None): vol.Any(None, vol.In(_OPENING_STYLES)),
        # how it opens when its leaves do not just swing: "slide", "fold", "pocket", "barn", "stable", "sash", "awning",
        # "louvre", "fixed", "side_hinged", "side_slide". An open string on purpose, like shape: an older release draws
        # the opening as its type and style say, so no PLAN_VERSION bump. leaf_count: how many panels slide or fold
        vol.Optional("action"): vol.Any(None, vol.All(str, vol.Length(max=16))),
        vol.Optional("leaf_count"): vol.Any(None, vol.All(vol.Coerce(int), vol.Range(min=2, max=8))),
        # windows with a sloped top or a peak (#663): "slope_left" (the low side at the left, seen from the room),
        # "slope_right", "peak", "arch" (a door too) or "round" (a circle, or an oval); None or any other word draws a
        # rectangle. An open string on purpose, like blind_side: no closed set of
        # choices, so no PLAN_VERSION bump, and an older release draws a rectangle.
        # shape_low: height of the low side(s) above the sill (0 = a triangle, None = half the height)
        vol.Optional("shape"): vol.Any(None, vol.All(str, vol.Length(max=16))),
        vol.Optional("shape_low"): vol.Any(None, _LENGTH),
        # the colour of this one's frame (None = the house's frame_color, #923)
        vol.Optional("frame_color"): vol.Any(None, _HEX_COLOR),
        # the colour of a door's or garage door's leaf, and another one for its other side (outside, for an outer door)
        vol.Optional("leaf_color"): vol.Any(None, _HEX_COLOR),
        vol.Optional("leaf_color_out"): vol.Any(None, _HEX_COLOR),
        # glass doors: small panes per leaf, columns x rows (None = one pane), and the height of the solid part (m)
        vol.Optional("panes"): vol.Any(
            None, vol.All([vol.All(vol.Coerce(int), vol.Range(min=1, max=12))], vol.Length(min=2, max=2))
        ),
        vol.Optional("panel_height"): vol.Any(None, vol.All(vol.Coerce(float), vol.Range(min=0, max=3))),
        # solid doors: so many small panes side by side at the top of each leaf (None = none, #927)
        # windows: so many fixed panes over the sashes, and how high they are (None = by the window's height, #920)
        vol.Optional("top_panes"): vol.Any(None, vol.All(vol.Coerce(int), vol.Range(min=1, max=6))),
        vol.Optional("top_height"): vol.Any(None, vol.All(vol.Coerce(float), vol.Range(min=0.1, max=3))),
        # garage doors: "wood" is made of boards, leaf_color its stain. windows without a blind entity: a "venetian"
        # blind or "curtains" as decoration, how far closed (percent, None = open) and their colour (#920). Open
        # strings on purpose, like blind_side: a word the frontend does not know draws nothing of its own, so no
        # PLAN_VERSION bump
        vol.Optional("leaf_finish"): vol.Any(None, vol.All(str, vol.Length(max=16))),
        vol.Optional("dressing"): vol.Any(None, vol.All(str, vol.Length(max=16))),
        vol.Optional("dressing_closed"): vol.Any(None, vol.All(vol.Coerce(int), vol.Range(min=0, max=100))),
        vol.Optional("dressing_color"): vol.Any(None, _HEX_COLOR),
        # front doors with sidelights: one on the hinge side, and the widths (None = automatic)
        vol.Optional("sidelight_hinge", default=False): bool,
        vol.Optional("sidelight_width", default=None): vol.Any(
            None, vol.All(vol.Coerce(float), vol.Range(min=0.1, max=3))
        ),
        vol.Optional("sidelight_width2", default=None): vol.Any(
            None, vol.All(vol.Coerce(float), vol.Range(min=0.1, max=3))
        ),
        vol.Optional("contact2", default=None): vol.Any(None, vol.All(str, vol.Length(max=255))),
        # doors: its smart lock (lock.*), a pin at the door (model.ts had it, the schema did not: #166)
        vol.Optional("lock"): vol.Any(None, vol.All(str, vol.Length(max=255))),
        # windows: a plain contact, a handle sensor (open / tilted / closed), or a contact and a tilt sensor
        vol.Optional("sensor", default=None): vol.Any(None, vol.In(["contact", "handle", "contact_tilt"])),
        # the same for the second leaf of a double window
        vol.Optional("sensor2", default=None): vol.Any(None, vol.In(["contact", "handle", "contact_tilt"])),
        vol.Optional("tilt2", default=None): vol.Any(None, vol.All(str, vol.Length(max=255))),
        # a sensor with the blind's position while it moves (covers that only report at the end)
        vol.Optional("position", default=None): vol.Any(None, vol.All(str, vol.Length(max=255))),
        # the position sensor counts the other way round (0 = open)
        vol.Optional("position_inverted", default=False): bool,
        # a venetian blind whose cover reports its slats the other way round (0 = open): turned in 3D and the sliders
        vol.Optional("slat_invert"): vol.Any(None, bool),
        # where the blind sits: outside as a roller shutter (None, "outside") or inside the room as a roller shade
        # ("inside"). An open string on purpose: only "inside" counts, anything else is outside, so no closed set of
        # choices (and no PLAN_VERSION bump) for an optional key an older release keeps as it is
        vol.Optional("blind_side"): vol.Any(None, vol.All(str, vol.Length(max=16))),
        # windows: a sensor with the sash's tilt angle (degrees), the angle that counts as fully tilted,
        # an offset the sensor reports when closed, and the other sign
        vol.Optional("tilt_angle", default=None): _ENTITY_REF,
        vol.Optional("tilt_max", default=None): vol.Any(None, vol.All(vol.Coerce(float), vol.Range(min=1, max=90))),
        vol.Optional("tilt_offset", default=None): vol.Any(
            None, vol.All(vol.Coerce(float), vol.Range(min=-360, max=360))
        ),
        vol.Optional("tilt_invert", default=False): bool,
        # windows: their motor (a cover, public #7) and what it does to the sash, "tilt" or turning it (None, any other
        # word: an open string on purpose, like blind_side); a window hinged at the bottom only never turns
        vol.Optional("window"): _ENTITY_REF,
        vol.Optional("window_moves"): vol.Any(None, vol.All(str, vol.Length(max=16))),
        vol.Optional("tilt_only"): vol.Any(None, bool),
        # a door without a sensor is drawn closed instead of half open
        vol.Optional("shut", default=False): bool,
        vol.Optional("open_angle", default=None): vol.Any(None, vol.All(vol.Coerce(float), vol.Range(min=0, max=180))),
        # how far it stands open while no sensor says so, in percent (None: as its kind does)
        vol.Optional("open_rest"): vol.Any(None, vol.All(vol.Coerce(float), vol.Range(min=0, max=100))),
        # the contact sensors report the other way round (on = closed)
        vol.Optional("contact_invert", default=False): bool,
        # no rain warning for this window
        vol.Optional("rain_ignore", default=False): bool,
        # a window below the ground: its light well (False: none) and how far its rim stands above the ground
        vol.Optional("well", default=True): bool,
        vol.Optional("well_rim", default=None): vol.Any(None, vol.All(vol.Coerce(float), vol.Range(min=-0.3, max=1))),
        # highlight in 3D while open (None) or while closed ("closed": a WC or a child's room door)
        vol.Optional("mark", default=None): vol.Any(None, vol.In(["closed"])),
        # windows: board inside and sill outside, "auto" (from 0.3 m sill height, none for a window
        # directly above another opening), "none", "inside" or "outside"
        vol.Optional("sill_board", default="auto"): vol.Any(None, vol.In(["auto", "none", "inside", "outside"])),
        # ask before moving the blind or garage door (no moving by a swipe then)
        vol.Optional("confirm", default=False): bool,
        vol.Optional("cover", default=None): _ENTITY_REF,
        vol.Optional("contact", default=None): _ENTITY_REF,
        vol.Optional("tilt", default=None): _ENTITY_REF,
    },
    extra=vol.ALLOW_EXTRA,
)

# screens: a picture shown while an entity is in a state (an image id of the image store, or an http URL)
_SCREEN_PICTURE_SCHEMA = vol.Schema(
    {
        vol.Required("entity"): vol.All(str, vol.Length(max=255)),
        # compare this attribute (e.g. app_name) instead of the state
        vol.Optional("attribute", default=None): vol.Any(None, vol.All(str, vol.Length(max=64))),
        vol.Required("state"): vol.All(str, vol.Length(max=128)),
        vol.Required("image"): vol.All(str, vol.Length(max=2048)),
    }
)

# Cars: the car's entities on a parking spot (None = found on the car's device)
_CAR_ENTITY = vol.Any(None, vol.All(str, vol.Length(max=255)))
CAR_SCHEMA = vol.Schema(
    {
        vol.Optional("device", default=None): _CAR_ENTITY,
        vol.Optional("soc", default=None): _CAR_ENTITY,
        vol.Optional("range", default=None): _CAR_ENTITY,
        vol.Optional("charging", default=None): _CAR_ENTITY,
        vol.Optional("plugged", default=None): _CAR_ENTITY,
        vol.Optional("lock", default=None): _CAR_ENTITY,
        vol.Optional("climate", default=None): _CAR_ENTITY,
        vol.Optional("tracker", default=None): _CAR_ENTITY,
    },
    extra=vol.ALLOW_EXTRA,
)
# parking spots: which vehicle a state of the type sensor means
_VEHICLE_TYPE_SCHEMA = vol.Schema(
    {vol.Required("state"): vol.All(str, vol.Length(max=64)), vol.Required("vehicle"): vol.All(str, vol.Length(max=96))}
)

# the kinds of waste a bin can take (household.ts WASTE_KINDS)
WASTE_KINDS = ["rest", "bio", "paper", "plastic", "glass", "garden", "recycling", "other"]

# seasonal and conditional items (#15): while an entity is available and/or inside an interval of days ("MM-DD",
# both included, over the new year when from > to) and/or times of day ("HH:MM", over midnight when start > end, the
# night then belonging to the day it started); each pair is given whole or not at all (#46)
_DAY = vol.Any(None, vol.Match(r"^(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$"))
_MONTH_DAY = vol.Match(r"^(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$")
_TIME = vol.Any(None, vol.Match(TIME_PATTERN))

# roaming pets (#337): the poses (sleeping is "curl", loafing "lie"), a place on a floor, a routine spot (a place with a
# time window and days, 0 = Monday) and a trigger (an HA state, event or time that sends the pet to a place for a while)
_PET_POSE = vol.In(["sit", "lie", "curl", "stand", "groom"])
_PET_PLACE: dict[Any, Any] = {
    vol.Optional("floor_id", default=None): vol.Any(None, vol.All(str, vol.Length(max=64))),
    vol.Optional("x", default=None): vol.Any(None, vol.All(vol.Coerce(float), vol.Range(min=-1000, max=1000))),
    vol.Optional("z", default=None): vol.Any(None, vol.All(vol.Coerce(float), vol.Range(min=-1000, max=1000))),
    vol.Optional("pose", default=None): vol.Any(None, _PET_POSE),
    vol.Optional("rotation", default=None): vol.Any(None, vol.All(vol.Coerce(float), vol.Range(min=-360, max=360))),
}
_PET_SPOT = vol.Schema(
    {
        vol.Required("id"): vol.All(str, vol.Length(min=1, max=64)),
        **_PET_PLACE,
        vol.Optional("from", default=None): _TIME,
        vol.Optional("to", default=None): _TIME,
        vol.Optional("days", default=None): vol.Any(
            None, vol.All([vol.All(int, vol.Range(min=0, max=6))], vol.Length(max=7))
        ),
    },
    extra=vol.ALLOW_EXTRA,
)


def _pet_trigger_ok(trigger: dict[str, Any]) -> dict[str, Any]:
    """An event trigger must not name `*` or a very frequent core event (#359): the whole trigger is invalid, so a
    stored plan with one loads with that trigger left out (storage.check_plan)."""
    if trigger.get("kind") == "event" and str(trigger.get("event") or "").strip() in PET_EVENT_REFUSED:
        raise vol.Invalid(f"event type {trigger['event']!r} is too frequent for a pet trigger")
    return trigger


_PET_TRIGGER = vol.All(
    vol.Schema(
        {
            vol.Required("id"): vol.All(str, vol.Length(min=1, max=64)),
            vol.Optional("kind", default="state"): vol.In(["state", "event", "time"]),
            vol.Optional("entity", default=None): vol.Any(None, vol.All(str, vol.Length(max=255))),
            vol.Optional("to", default=None): vol.Any(None, vol.All(str, vol.Length(max=255))),
            vol.Optional("event", default=None): vol.Any(None, vol.All(str, vol.Length(max=64))),
            vol.Optional("at", default=None): _TIME,
            **_PET_PLACE,
            vol.Optional("minutes", default=10): vol.All(vol.Coerce(float), vol.Range(min=0.5, max=1440)),
        },
        extra=vol.ALLOW_EXTRA,
    ),
    _pet_trigger_ok,
)

# robot vacuum maps (#350): a map camera's picture on a floor; up to three pairs of the same point on the robot's map
# (`v`, its own coordinates, millimetres) and on the plan (`p`, metres) align it
_VACUUM_PAIR = vol.Schema(
    {
        vol.Required("v"): vol.All(
            [vol.All(vol.Coerce(float), vol.Range(min=-1e6, max=1e6))], vol.Length(min=2, max=2)
        ),
        vol.Required("p"): vol.All(
            [vol.All(vol.Coerce(float), vol.Range(min=-1000, max=1000))], vol.Length(min=2, max=2)
        ),
    },
    extra=vol.ALLOW_EXTRA,
)
_VACUUM_MAP = vol.Schema(
    {
        vol.Required("id"): vol.All(str, vol.Length(min=1, max=64)),
        vol.Required("camera"): vol.All(str, vol.Length(min=1, max=255)),
        vol.Required("floor_id"): vol.All(str, vol.Length(min=1, max=64)),
        vol.Optional("vacuum", default=None): vol.Any(None, vol.All(str, vol.Length(max=255))),
        vol.Optional("points", default=None): vol.Any(None, vol.All([_VACUUM_PAIR], vol.Length(max=3))),
        vol.Optional("opacity", default=None): vol.Any(None, vol.All(vol.Coerce(float), vol.Range(min=0.1, max=1))),
        vol.Optional("show", default=None): vol.Any(None, bool),
    },
    extra=vol.ALLOW_EXTRA,
)


_SEASON_DATE = vol.Match(r"^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$")


def _season_rule(rule: dict) -> dict:
    """A holiday date rule (#339) has the fields its kind needs (a fixed day, days from Easter, ...)."""
    need = {
        "fixed": ("month", "day"),
        "easter": ("offset",),
        "nth": ("month", "nth", "weekday"),
        "once": ("from",),
        "cny": (),
    }
    for key in need[rule["kind"]]:
        if key not in rule:
            raise vol.Invalid(f"a {rule['kind']} rule needs {key}")
    return rule


SEASON_RULE_SCHEMA = vol.All(
    vol.Schema(
        {
            vol.Required("kind"): vol.In(["fixed", "easter", "nth", "once", "cny"]),
            vol.Optional("month"): vol.All(int, vol.Range(min=1, max=12)),
            vol.Optional("day"): vol.All(int, vol.Range(min=1, max=31)),
            vol.Optional("offset"): vol.All(int, vol.Range(min=-366, max=366)),
            vol.Optional("nth"): vol.In([-1, 1, 2, 3, 4, 5]),
            vol.Optional("weekday"): vol.All(int, vol.Range(min=0, max=6)),
            vol.Optional("from"): _SEASON_DATE,
            vol.Optional("to"): _SEASON_DATE,
            vol.Optional("days"): vol.All(int, vol.Range(min=1, max=366)),
            vol.Optional("start"): vol.Match(TIME_PATTERN),
            vol.Optional("end"): vol.Match(TIME_PATTERN),
        },
        extra=vol.ALLOW_EXTRA,
    ),
    _season_rule,
)


def _whole_interval(interval: dict) -> dict:
    """Both first and last day and both start and end, or neither: one end alone is no interval (#46)."""
    for first, last in (("from", "to"), ("start", "end")):
        if (interval[first] is None) != (interval[last] is None):
            raise vol.Invalid(f"an interval needs both {first} and {last}, or neither")
    return interval


SHOW_WHEN_SCHEMA = vol.Schema(
    {
        vol.Optional("entity", default=None): vol.Any(None, vol.All(str, vol.Length(max=255))),
        # an entity's state decides (#338): on / off / a typed state; unset = only while available. New optional keys.
        vol.Optional("when"): vol.Any(None, vol.In(["on", "off", "state"])),
        vol.Optional("state"): vol.Any(None, vol.All(str, vol.Length(max=255))),
        vol.Optional("unavailable"): vol.Any(None, vol.In(["show", "hide"])),
        vol.Optional("intervals", default=[]): vol.All(
            [
                vol.All(
                    vol.Schema(
                        {
                            vol.Optional("from", default=None): _DAY,
                            vol.Optional("to", default=None): _DAY,
                            vol.Optional("start", default=None): _TIME,
                            vol.Optional("end", default=None): _TIME,
                        }
                    ),
                    _whole_interval,
                )
            ],
            vol.Length(max=12),
        ),
    }
)

# show rules (#535, #538): when an item's icon and its card show. A rule is all or any of up to 12 conditions; a state
# condition asks "self" (the item's own entity, found when the rule is judged and never stored as an entity id) or one
# fixed entity, a time condition a time of day (over midnight when start > end) and/or weekdays (0 = Monday).
_RULE_ENTITY = vol.Any("self", vol.All(str, vol.Length(max=255), vol.Match(r"^[a-z0-9_]+\.\S+$")))
_RULE_NUMBER = vol.All(vol.Coerce(float), vol.Range(min=-1e12, max=1e12))


def _number_has_value(condition: dict) -> dict:
    """An above or below condition compares with a number of its own: never one fixed in code (#538)."""
    if condition["when"] in ("above", "below") and condition.get("value") is None:
        raise vol.Invalid(f"a condition '{condition['when']}' needs its value", path=["value"])
    return condition


def _whole_times(condition: dict) -> dict:
    """Both start and end, or neither."""
    if (condition.get("start") is None) != (condition.get("end") is None):
        raise vol.Invalid("a time condition needs both start and end, or neither")
    return condition


_STATE_CONDITION = vol.All(
    vol.Schema(
        {
            vol.Required("type"): vol.In(["state"]),
            vol.Required("entity"): _RULE_ENTITY,
            vol.Required("when"): vol.In(["on", "off", "state", "above", "below"]),
            vol.Optional("state"): vol.Any(None, vol.All(str, vol.Length(max=255))),
            vol.Optional("value"): vol.Any(None, _RULE_NUMBER),
            vol.Optional("unavailable"): vol.Any(None, vol.In(["show", "hide"])),
        }
    ),
    _number_has_value,
)
_TIME_CONDITION = vol.All(
    vol.Schema(
        {
            vol.Required("type"): vol.In(["time"]),
            vol.Optional("start"): _TIME,
            vol.Optional("end"): _TIME,
            vol.Optional("days"): vol.Any(None, vol.All([vol.All(int, vol.Range(min=0, max=6))], vol.Length(max=7))),
        }
    ),
    _whole_times,
)
SHOW_RULE_SCHEMA = vol.Schema(
    {
        vol.Optional("match", default="all"): vol.In(["all", "any"]),
        vol.Optional("conditions", default=[]): vol.All(
            [vol.Any(_STATE_CONDITION, _TIME_CONDITION)], vol.Length(max=12)
        ),
    }
)
SHOW_RULES_SCHEMA = vol.Schema(
    {vol.Optional("icon"): vol.Any(None, SHOW_RULE_SCHEMA), vol.Optional("card"): vol.Any(None, SHOW_RULE_SCHEMA)}
)

# a url action opens a web page or a path on this Home Assistant, never javascript: or another scheme (#51)
# "//host" and "/\host" are other hosts, not paths (#384): a browser reads the backslash as a slash
_WEB_ADDRESS = re.compile(r"^(https?://[^\s]+|/(?![/\\])\S*)$", re.IGNORECASE)


def _web_address_only(action: dict) -> dict:
    if action["action"] == "url" and action.get("target") and not _WEB_ADDRESS.match(action["target"]):
        raise vol.Invalid("a url action opens http(s) addresses or paths on this Home Assistant only", path=["target"])
    return action


# own tap, hold and double-tap actions of a placed device or furniture item (#6); a gesture left out (or
# "default") keeps what the item does by its kind
_ITEM_ACTION = vol.Any(
    None,
    vol.All(
        vol.Schema(
            {
                vol.Required("action"): vol.In(
                    ["default", "none", "toggle", "more_info", "camera", "navigate", "url", "perform_action"]
                ),
                vol.Optional("target"): vol.Any(None, vol.All(str, vol.Length(max=2000))),
                vol.Optional("data"): vol.Any(None, dict),
                vol.Optional("confirm"): bool,
                vol.Optional("confirm_text"): vol.Any(None, vol.All(str, vol.Length(max=300))),
            }
        ),
        _web_address_only,
    ),
)
_ITEM_ACTIONS = vol.Any(
    None,
    {vol.Optional("tap"): _ITEM_ACTION, vol.Optional("hold"): _ITEM_ACTION, vol.Optional("double_tap"): _ITEM_ACTION},
)

# an item's links by slot id (slot id -> entity id): a pack item's live parts (#466), a 3D printer's own picks
# (print_...) and a TV's remote, camera and power button (tv_..., #764). Any slot id the pack format allows is kept:
# no closed list
_BINDS = vol.Any(
    None,
    vol.All(
        vol.Schema(
            {vol.All(str, vol.Match(r"^[a-z0-9_]{1,24}$")): vol.All(str, vol.Length(max=255))},
            extra=vol.PREVENT_EXTRA,
        ),
        vol.Length(max=16),
    ),
)

FURNITURE_SCHEMA = vol.Schema(
    {
        vol.Required("id"): _ID,
        # built-in type, or "pack:<pack id>:<item id>" for furniture from a pack
        vol.Required("type"): vol.All(str, vol.Length(max=96)),
        vol.Required("x"): _COORD,
        vol.Required("z"): _COORD,
        vol.Required("rotation"): vol.Coerce(float),
        vol.Required("w"): _LENGTH,
        vol.Required("d"): _LENGTH,
        vol.Required("h"): _LENGTH,
        vol.Required("variant"): vol.Any(None, vol.All(str, vol.Length(max=32))),
        # its own name (e.g. "Inverter north"); None = the type's name; show_name puts it under the marker
        vol.Optional("name", default=None): vol.Any(None, vol.All(str, vol.Length(max=60))),
        vol.Optional("aliases"): vol.All([vol.All(str, vol.Length(min=1, max=60))], vol.Length(max=12)),
        vol.Optional("show_name", default=False): bool,
        # lamps / lights: how strongly they glow in 3D (None = as reported)
        vol.Optional("glow_scale", default=None): vol.Any(
            None, vol.All(vol.Coerce(float), vol.Range(min=0.1, max=1.5))
        ),
        # linked entities (e.g. the TV's media player, a power sensor): None = automatic, "none" = no entity
        vol.Optional("entity", default=None): vol.Any(None, vol.All(str, vol.Length(max=255))),
        vol.Optional("power", default=None): vol.Any(None, vol.All(str, vol.Length(max=255))),
        # smart fridge: door sensors of the left and the right door
        vol.Optional("door_left", default=None): vol.Any(None, vol.All(str, vol.Length(max=255))),
        vol.Optional("door_right", default=None): vol.Any(None, vol.All(str, vol.Length(max=255))),
        # home battery: state of charge; wallbox: status (charging, plugged in)
        vol.Optional("soc", default=None): vol.Any(None, vol.All(str, vol.Length(max=255))),
        # home battery: a separate charging power sensor when the power sensor only reports discharging
        vol.Optional("charge", default=None): vol.Any(None, vol.All(str, vol.Length(max=255))),
        # meter: a separate export power sensor when the power sensor only reports import
        vol.Optional("export", default=None): vol.Any(None, vol.All(str, vol.Length(max=255))),
        # Energy: a hologram card over the device (power now, today's kWh, day curve)
        vol.Optional("holo", default=False): bool,
        # the power sensor of the circuit it is inside (a circuit monitor's channel): not counted twice (#43)
        vol.Optional("circuit"): vol.Any(None, vol.All(str, vol.Length(max=255))),
        # the consumer unit (an item's id) it hangs on when no circuit says so (left out: the main one, #871)
        vol.Optional("board"): _BOARD_REF,
        # consumer unit, meter: what feeds it: another unit's id, "grid", or "none" (no part of the power flow, #871);
        # and whether its power sensor counts what leaves the unit as positive
        vol.Optional("fed_by"): _BOARD_REF,
        vol.Optional("feed_invert"): bool,
        # the energy sensor (kWh) its wire end shows today's use of (#29; left out = found on the device)
        vol.Optional("energy"): vol.Any(None, vol.All(str, vol.Length(max=255))),
        # Energy, inverter: False hides the plant's card over its field
        vol.Optional("plant_card"): bool,
        # Energy, inverter: its plant card moved along the eave / up the slope (m)
        vol.Optional("plant_right"): vol.All(vol.Coerce(float), vol.Range(min=-30, max=30)),
        vol.Optional("plant_up"): vol.All(vol.Coerce(float), vol.Range(min=-30, max=30)),
        vol.Optional("status", default=None): vol.Any(None, vol.All(str, vol.Length(max=255))),
        # robot vacuum: sensor naming the room it cleans right now (None = automatic)
        vol.Optional("room_sensor", default=None): vol.Any(None, vol.All(str, vol.Length(max=255))),
        # ask before switching the linked entity
        vol.Optional("confirm", default=False): bool,
        vol.Optional("actions"): _ITEM_ACTIONS,
        # its marker in 3D: None = automatic, always, without watts, or hidden
        vol.Optional("marker", default=None): vol.Any(None, vol.In(["always", "no_power", "never"])),
        # an own symbol for the marker: a Material Design icon name without "mdi:"
        vol.Optional("icon", default=None): vol.Any(None, vol.All(str, vol.Length(max=64))),
        # parking spots: the vehicle shown (a pack item type) while the entity reports a car, its size
        # factor, and a sensor naming the kind of vehicle with a state -> vehicle mapping
        # height of the bottom edge above the floor (None = default: the floor, a pack item's mount)
        vol.Optional("mount_y", default=None): vol.Any(None, vol.All(vol.Coerce(float), vol.Range(min=0, max=10))),
        # any furniture: an entity whose state the item shows (glows while on / occupied / home), optionally
        # two of them for the halves of a bed (left/right) or a bunk bed (bottom/top)
        vol.Optional("state_entity", default=None): vol.Any(None, vol.All(str, vol.Length(max=255))),
        vol.Optional("state_entity2", default=None): vol.Any(None, vol.All(str, vol.Length(max=255))),
        vol.Optional("state_split", default=None): vol.Any(None, vol.In(["left_right", "top_bottom"])),
        # lamps: a second entity with the colour and brightness (a relay switches, the bulb knows its colour)
        vol.Optional("color_entity", default=None): vol.Any(None, vol.All(str, vol.Length(max=255))),
        # any electric item: a sensor whose value stands at its symbol (a boiler's water temperature)
        vol.Optional("extra", default=None): vol.Any(None, vol.All(str, vol.Length(max=255))),
        # radiator or hot-water cylinder: the temperature it shades with (None = automatic, "none" = none, #10)
        vol.Optional("temp_sensor", default=None): _SENSOR_REF,
        # radiator: a sensor saying whether it heats when the thermostat does not (#166: was only in model.ts)
        vol.Optional("heat_sensor"): vol.Any(None, vol.All(str, vol.Length(max=255))),
        # lamps: glow only while the light shows this colour ("#rrggbb"); with a power sensor: running above these
        # watts; a camera's look: the camera (entity id) it moves with (#166: these were only in model.ts)
        vol.Optional("only_color"): vol.Any(None, vol.All(str, vol.Length(max=32))),
        vol.Optional("run_w"): vol.Any(None, vol.All(vol.Coerce(float), vol.Range(min=0, max=100000))),
        vol.Optional("look_of"): vol.Any(None, vol.All(str, vol.Length(max=255))),
        # ceiling fan with light: its fan entity (the blades turn with its speed)
        vol.Optional("fan"): vol.Any(None, vol.All(str, vol.Length(max=255))),
        # mirrored left-right
        vol.Optional("mirror", default=False): bool,
        # a piece taller than the cut height stays whole in the cut view (default: cut with the walls)
        vol.Optional("uncut"): bool,
        # straight stairs (#16): open treads, a quarter turn with winders at the bottom (entered from the left or
        # right side), that many risers of a flat bottom landing, a flat top step (m); the start height is mount_y
        vol.Optional("stair_open"): vol.Any(None, bool),
        vol.Optional("stair_turn"): vol.Any(None, vol.In(["left", "right"])),
        vol.Optional("stair_landing"): vol.Any(None, vol.All(int, vol.Range(min=0, max=60))),
        vol.Optional("stair_top"): vol.Any(None, vol.All(vol.Coerce(float), vol.Range(min=0, max=10))),
        # awning: the fabric's fall (degrees), the valance, a position sensor, its run time and the other direction
        vol.Optional("awning_pitch", default=None): vol.Any(None, vol.All(vol.Coerce(float), vol.Range(min=0, max=80))),
        vol.Optional("awning_valance", default=True): bool,
        vol.Optional("awning_position", default=None): vol.Any(None, vol.All(str, vol.Length(max=255))),
        vol.Optional("awning_time", default=None): vol.Any(None, vol.All(vol.Coerce(float), vol.Range(min=2, max=300))),
        vol.Optional("awning_invert", default=False): bool,
        # its own colour per role (#12); roles left out follow the theme
        # (#478) "front", the colour of door and drawer fronts, is a role of the closed set since plan version 6
        vol.Optional("colors"): vol.Any(
            None,
            vol.Schema(
                {vol.In(COLOUR_ROLES): vol.Match(r"^#[0-9a-fA-F]{6}$")},
                extra=vol.PREVENT_EXTRA,
            ),
        ),
        # its own material per role (#40); roles left out take their usual one
        vol.Optional("materials"): vol.Any(
            None,
            vol.Schema(
                {vol.In(COLOUR_ROLES): vol.In(MATERIALS)},
                extra=vol.PREVENT_EXTRA,
            ),
        ),
        # household: a waste bin's kind and colours, its calendar (household feature); a mailbox's emptying door
        vol.Optional("bin_kind"): vol.Any(None, vol.In(WASTE_KINDS)),
        vol.Optional("bin_color"): vol.Any(None, vol.Match(r"^#[0-9a-fA-F]{6}$")),
        vol.Optional("bin_lid"): vol.Any(None, vol.Match(r"^#[0-9a-fA-F]{6}$")),
        vol.Optional("bin_source"): vol.Any(None, vol.All(str, vol.Length(max=255))),
        vol.Optional("bin_match"): vol.Any(None, vol.All(str, vol.Length(max=120))),
        vol.Optional("mailbox_door"): vol.Any(None, vol.All(str, vol.Length(max=255))),
        # a neon sign: its own text (two lines split with |), the colour of its tubes and its font. The font is an
        # open string on purpose: the frontend knows script, sans, block and serif, anything else is script, so a
        # newer version may add fonts without a closed set of choices (and a PLAN_VERSION bump)
        vol.Optional("sign_text"): vol.Any(None, vol.All(str, vol.Length(max=80))),
        vol.Optional("sign_color"): vol.Any(None, vol.Match(r"^#[0-9a-fA-F]{6}$")),
        vol.Optional("sign_font"): vol.Any(None, vol.All(str, vol.Length(max=16))),
        vol.Optional("sign_entity"): vol.Any(None, vol.All(str, vol.Length(max=255))),
        # live parts of a pack item (#466): the entity of each of its slots (slot id -> entity id); the slots are the
        # pack's, so any slot id the pack format allows is kept (no closed list, no plan format bump)
        vol.Optional("binds"): _BINDS,
        # Household: on while the bin is out (an input_boolean a nightly automation resets)
        vol.Optional("bin_out"): vol.Any(None, vol.All(str, vol.Length(max=255))),
        # where the bin stands while it is out (#142): a point on its floor's plan, drawn there while bin_out is on
        vol.Optional("bin_kerb"): vol.Any(
            None, vol.Schema({vol.Required("x"): _COORD, vol.Required("z"): _COORD}, extra=vol.PREVENT_EXTRA)
        ),
        # Household: a plant's moisture, an appliance's time left, a service, a fridge's door alarm
        vol.Optional("moisture"): vol.Any(None, vol.All(str, vol.Length(max=255))),
        vol.Optional("moisture_min"): vol.Any(None, vol.All(vol.Coerce(float), vol.Range(min=0, max=100))),
        vol.Optional("remaining"): vol.Any(None, vol.All(str, vol.Length(max=255))),
        vol.Optional("service"): vol.Any(None, vol.All(str, vol.Length(max=255))),
        vol.Optional("service_min"): vol.Any(None, vol.All(vol.Coerce(float), vol.Range(min=0, max=1000))),
        # a second service (a robot vacuum's dock) with its own threshold
        vol.Optional("service2"): vol.Any(None, vol.All(str, vol.Length(max=255))),
        vol.Optional("service2_min"): vol.Any(None, vol.All(vol.Coerce(float), vol.Range(min=0, max=1000))),
        vol.Optional("door_alarm"): vol.Any(None, vol.All(vol.Coerce(float), vol.Range(min=0.5, max=120))),
        # LED strip: tilt about its length (degrees) and standing upright
        vol.Optional("tilt", default=0.0): vol.All(vol.Coerce(float), vol.Range(min=-90, max=90)),
        vol.Optional("upright", default=False): bool,
        # access point: its clients sensor; water heater: its water temperature
        vol.Optional("clients"): vol.Any(None, vol.All(str, vol.Length(max=255))),
        vol.Optional("water_temp"): vol.Any(None, vol.All(str, vol.Length(max=255))),
        # wall switch and socket: one entry per gang (its entity, a socket's power sensor)
        vol.Optional("gangs"): vol.Any(
            None,
            vol.All(
                [
                    vol.Schema(
                        {
                            vol.Optional("entity", default=None): vol.Any(None, vol.All(str, vol.Length(max=255))),
                            vol.Optional("power", default=None): vol.Any(None, vol.All(str, vol.Length(max=255))),
                        }
                    )
                ],
                vol.Length(max=4),
            ),
        ),
        # LED strip: rising along its length (degrees), e.g. up the stairs
        vol.Optional("rise"): vol.All(vol.Coerce(float), vol.Range(min=-80, max=80)),
        vol.Optional("pictures", default=[]): vol.All([_SCREEN_PICTURE_SCHEMA], vol.Length(max=20)),
        # screens: the screen around a rule picture is dark (default) or white
        # the glow colour while its entity is active (#289); none = the usual one
        vol.Optional("active_color", default=None): vol.Any(None, vol.Match(r"^#[0-9a-fA-F]{6}$")),
        vol.Optional("screen_bg", default="black"): vol.In(["black", "white"]),
        vol.Optional("vehicle", default=None): vol.Any(None, vol.All(str, vol.Length(max=96))),
        # Pool module: the sand filter's six-way valve and whether a ball valve is open
        vol.Optional("valve_position", default=None): vol.Any(
            None, vol.In(["filter", "backwash", "rinse", "waste", "recirculate", "closed"])
        ),
        vol.Optional("valve_open", default=None): vol.Any(None, bool),
        # Cars: the car's entities
        vol.Optional("car", default=None): vol.Any(None, CAR_SCHEMA),
        vol.Optional("scale", default=1.0): vol.All(vol.Coerce(float), vol.Range(min=0.2, max=2)),
        vol.Optional("type_entity", default=None): vol.Any(None, vol.All(str, vol.Length(max=255))),
        vol.Optional("types", default=[]): vol.All([_VEHICLE_TYPE_SCHEMA], vol.Length(max=20)),
        # furniture block: items with the same group id move and turn together (a kitchen, a wall unit)
        vol.Optional("group", default=None): vol.Any(None, vol.All(str, vol.Length(max=64))),
        # fixed against moving by accident
        vol.Optional("locked", default=None): vol.Any(None, bool),
        # what hangs at a window: the opening it is fitted to; False = it keeps its own place and size
        vol.Optional("opening"): vol.Any(None, vol.All(str, vol.Length(max=64))),
        vol.Optional("opening_fit"): vol.Any(None, bool),
        # a module's own data for this item
        vol.Optional("mods"): _MODULE_DATA,
        # when it shows in 3D (None = always)
        vol.Optional("show_when"): vol.Any(None, SHOW_WHEN_SCHEMA),
        # when its icon and its card show (#535; None or left out = as before)
        vol.Optional("show_rules"): vol.Any(None, SHOW_RULES_SCHEMA),
        # a rack (#113): the gear in its U positions (racks.py)
        vol.Optional("rack"): vol.Any(None, RACK_CONTENTS_SCHEMA),
    },
    extra=vol.ALLOW_EXTRA,
)

# an mmWave radar's links (#624): its target sensors (left out or None: found on the device), whether its x runs the
# other way, and its zones on the plan. Optional, so the plan format stays 9
MAX_RADAR_TARGETS = 8
MAX_RADAR_ZONES = 16
RADAR_TARGET_SCHEMA = vol.Schema(
    {
        vol.Required("x"): vol.All(str, vol.Length(min=1, max=255)),
        vol.Required("y"): vol.All(str, vol.Length(min=1, max=255)),
        vol.Optional("polar"): bool,
    }
)
RADAR_ZONE_SCHEMA = vol.Schema(
    {
        vol.Required("id"): _ID,
        vol.Optional("name"): vol.Any(None, vol.All(str, vol.Length(max=60))),
        vol.Required("points"): vol.All([_POINT], vol.Length(min=3, max=64)),
        vol.Optional("occupancy"): _ENTITY_REF,
        vol.Optional("device_zone"): vol.Any(None, vol.All(int, vol.Range(min=0, max=99))),
    }
)
RADAR_SCHEMA = vol.Schema(
    {
        vol.Optional("targets"): vol.Any(None, vol.All([RADAR_TARGET_SCHEMA], vol.Length(max=MAX_RADAR_TARGETS))),
        vol.Optional("mirror"): bool,
        vol.Optional("zones"): vol.All([RADAR_ZONE_SCHEMA], vol.Length(max=MAX_RADAR_ZONES)),
    }
)

PLACEMENT_SCHEMA = vol.Schema(
    {
        vol.Required("entity_id"): vol.All(str, vol.Length(max=255)),
        vol.Required("x"): _COORD,
        vol.Required("z"): _COORD,
        vol.Required("y"): vol.Any(None, _LENGTH),
        # lights: how the lamp is mounted (None = ceiling)
        vol.Optional("mount", default=None): vol.Any(None, vol.In(["ceiling", "floor", "table", "wall"])),
        # a light kept as a device pin on purpose (not turned into a lamp on load)
        vol.Optional("pin"): bool,
        # turn around the vertical axis (degrees)
        vol.Optional("rotation", default=0.0): vol.Coerce(float),
        # cameras: opening angle (degrees) and reach (m) of the field of view; None = default
        vol.Optional("fov", default=None): vol.Any(None, vol.All(vol.Coerce(float), vol.Range(min=10, max=360))),
        vol.Optional("reach", default=None): vol.Any(None, vol.All(vol.Coerce(float), vol.Range(min=0.5, max=50))),
        vol.Optional("tilt", default=None): vol.Any(None, vol.All(vol.Coerce(float), vol.Range(min=0, max=90))),
        # ask before switching this device from the 3D view, the quick menu or the room panel
        vol.Optional("confirm", default=False): bool,
        vol.Optional("actions"): _ITEM_ACTIONS,
        # its marker in 3D: None = automatic, always, without watts, or hidden
        vol.Optional("marker", default=None): vol.Any(None, vol.In(["always", "no_power", "never"])),
        # when its icon and its card show (#535; None or left out = as before); "self" is entity_id
        vol.Optional("show_rules"): vol.Any(None, SHOW_RULES_SCHEMA),
        # a TV: its remote, camera and power button, and who knows more of it
        # (tv_remote, tv_camera, tv_power, tv_state, tv_plays; #764, #850)
        vol.Optional("binds"): _BINDS,
        # an own symbol for the marker: a Material Design icon name without "mdi:"
        vol.Optional("icon", default=None): vol.Any(None, vol.All(str, vol.Length(max=64))),
        # an own name in the plan, without renaming the entity; show_name puts it under the marker
        vol.Optional("name", default=None): vol.Any(None, vol.All(str, vol.Length(max=60))),
        vol.Optional("aliases"): vol.All([vol.All(str, vol.Length(min=1, max=60))], vol.Length(max=12)),
        vol.Optional("show_name", default=False): bool,
        # lamps / lights: how strongly they glow in 3D (None = as reported)
        vol.Optional("glow_scale", default=None): vol.Any(
            None, vol.All(vol.Coerce(float), vol.Range(min=0.1, max=1.5))
        ),
        # Energy: a glass card over the placed device (a smart plug)
        vol.Optional("holo", default=False): bool,
        # the power sensor of the circuit it is inside (a circuit monitor's channel): not counted twice (#43)
        vol.Optional("circuit"): vol.Any(None, vol.All(str, vol.Length(max=255))),
        # the consumer unit (an item's id) it hangs on when no circuit says so (left out: the main one, #871)
        vol.Optional("board"): _BOARD_REF,
        # the energy sensor (kWh) its wire end shows today's use of (#29; left out = found on the device)
        vol.Optional("energy"): vol.Any(None, vol.All(str, vol.Length(max=255))),
        # retired: the field-of-view wedge is gone (#137); kept so saved plans still load
        vol.Optional("cone", default=None): vol.Any(None, bool),
        # detection pins over the camera (None = shown); off leaves only the camera turning red
        vol.Optional("detect_pins", default=None): vol.Any(None, bool),
        # cameras: the detection sensors that count, chosen by hand (None: the camera's own; #166: only in model.ts)
        vol.Optional("detect_sensors"): vol.Any(
            None, vol.All([vol.All(str, vol.Length(max=255))], vol.Length(max=MAX_HIDDEN))
        ),
        # fixed against moving by accident
        vol.Optional("locked", default=None): vol.Any(None, bool),
        # an mmWave radar (#624): its targets and zones live on the plan; None or left out = not a radar
        vol.Optional("radar"): vol.Any(None, RADAR_SCHEMA),
    },
    extra=vol.ALLOW_EXTRA,
)

BACKGROUND_SCHEMA = vol.Schema(
    {
        vol.Required("image_id"): _ID,
        vol.Required("x"): _COORD,
        vol.Required("z"): _COORD,
        vol.Required("width"): vol.All(vol.Coerce(float), vol.Range(min=0.1, max=1000)),
        vol.Required("opacity"): vol.All(vol.Coerce(float), vol.Range(min=0, max=1)),
        # turn about the picture's middle (degrees)
        vol.Optional("rotation", default=0.0): vol.All(vol.Coerce(float), vol.Range(min=-360, max=360)),
    },
    extra=vol.ALLOW_EXTRA,
)

# Pool module: water temperature, heat pump, filter pump, light, pH, chlorine and cover of a pool
_POOL_ENTITY = vol.Any(None, vol.All(str, vol.Length(max=255)))
_POINT = vol.All([vol.Coerce(float)], vol.Length(min=2, max=2))
POOL_PORT_SCHEMA = vol.Schema(
    {
        vol.Required("id"): vol.All(str, vol.Length(max=80)),
        vol.Required("kind"): vol.In(["skimmer", "drain", "inlet", "waste"]),
        vol.Required("x"): vol.Coerce(float),
        vol.Required("z"): vol.Coerce(float),
        # skimmer and inlet: how far below the water line (m)
        vol.Optional("depth", default=None): vol.Any(None, vol.All(vol.Coerce(float), vol.Range(min=0, max=5))),
    },
    extra=vol.ALLOW_EXTRA,
)
POOL_FITTING_SCHEMA = vol.Schema(
    {
        vol.Required("id"): vol.All(str, vol.Length(max=80)),
        vol.Required("kind"): vol.In(["valve", "sight"]),
        vol.Required("at"): vol.All(vol.Coerce(float), vol.Range(min=0, max=1000)),
        vol.Optional("open", default=True): bool,
    },
    extra=vol.ALLOW_EXTRA,
)
POOL_PIPE_SCHEMA = vol.Schema(
    {
        vol.Required("id"): vol.All(str, vol.Length(max=80)),
        vol.Required("from"): vol.All(str, vol.Length(max=120)),
        vol.Required("to"): vol.All(str, vol.Length(max=120)),
        vol.Required("floor_id"): vol.All(str, vol.Length(max=80)),
        vol.Optional("points", default=list): vol.All([_POINT], vol.Length(max=80)),
        vol.Optional("height", default=None): vol.Any(None, vol.All(vol.Coerce(float), vol.Range(min=-5, max=10))),
        # a height per point (laid on a wall: up from the floor, along, round the corner, down into the ground)
        vol.Optional("heights", default=None): vol.Any(
            None,
            vol.All([vol.Any(None, vol.All(vol.Coerce(float), vol.Range(min=-5, max=10)))], vol.Length(max=80)),
        ),
        # ball valves and sight glasses in the pipe, at a distance along it
        vol.Optional("fittings", default=None): vol.Any(None, vol.All([POOL_FITTING_SCHEMA], vol.Length(max=40))),
    },
    extra=vol.ALLOW_EXTRA,
)
# a T-piece where pipes meet (a node of the pipes like a port or a device)
POOL_JOINT_SCHEMA = vol.Schema(
    {
        vol.Required("id"): vol.All(str, vol.Length(max=80)),
        vol.Required("x"): vol.Coerce(float),
        vol.Required("z"): vol.Coerce(float),
        vol.Required("y"): vol.All(vol.Coerce(float), vol.Range(min=-5, max=10)),
        # a T- or Y-piece, or a hole through a wall (its normal into the room, the wall's depth) or the floor
        vol.Optional("kind", default=None): vol.Any(None, vol.In(["tee", "y", "wall", "floor"])),
        vol.Optional("name", default=None): vol.Any(None, vol.All(str, vol.Length(max=60))),
        vol.Optional("nx", default=None): vol.Any(None, vol.Coerce(float)),
        vol.Optional("nz", default=None): vol.Any(None, vol.Coerce(float)),
        vol.Optional("depth", default=None): vol.Any(None, vol.All(vol.Coerce(float), vol.Range(min=0, max=2))),
    },
    extra=vol.ALLOW_EXTRA,
)
POOL_SCHEMA = vol.Schema(
    {
        **{
            vol.Optional(role): _POOL_ENTITY
            for role in ("temperature", "heater", "pump", "light", "ph", "chlorine", "salt", "cover")
        },
        vol.Optional("ports"): vol.All([POOL_PORT_SCHEMA], vol.Length(max=40)),
        vol.Optional("pipes"): vol.All([POOL_PIPE_SCHEMA], vol.Length(max=80)),
        vol.Optional("joints"): vol.All([POOL_JOINT_SCHEMA], vol.Length(max=80)),
    },
    extra=vol.ALLOW_EXTRA,
)

OUTDOOR_TYPES = ["lawn", "terrace", "path", "driveway", "pool", "bed", "wild", "hedge", "fence", "pergola", "balcony"]

OUTDOOR_SCHEMA = vol.Schema(
    {
        vol.Required("id"): _ID,
        vol.Required("type"): vol.In(OUTDOOR_TYPES),
        vol.Required("points"): vol.All([_POINT], vol.Length(min=3, max=MAX_POINTS)),
        # hedges and fences: their height (None = default); outline False hides the neon line
        vol.Optional("height", default=None): vol.Any(None, vol.All(vol.Coerce(float), vol.Range(min=0.1, max=6))),
        vol.Optional("outline", default=True): bool,
        # height offset in m (a driveway down to a lower garage, a raised terrace)
        # (None = 0: the editor clears the field when it is set back to 0, #242)
        vol.Optional("offset", default=0.0): vol.Any(None, vol.All(vol.Coerce(float), vol.Range(min=-10, max=10))),
        # fall in m across the area along slope_dir (the high edge sits at the offset)
        vol.Optional("slope", default=0.0): vol.Any(None, vol.All(vol.Coerce(float), vol.Range(min=0, max=20))),
        vol.Optional("slope_dir", default="x"): vol.In(["x", "-x", "z", "-z"]),
        # fences and pergolas: the closing edge is left out; pergola: X-bracing on the sides
        vol.Optional("open", default=False): bool,
        vol.Optional("bracing", default=False): bool,
        # cut out of every area beneath it that contains it
        vol.Optional("cut", default=False): bool,
        # pools: round or oval, resized as a whole
        vol.Optional("pool_shape", default=None): vol.Any(None, vol.In(["round", "oval"])),
        # pools: standing on the ground instead of let into it
        vol.Optional("above", default=False): bool,
        # pool: depth of the basin (rim to floor) and, in the ground, the rim's height above the lawn
        vol.Optional("depth", default=None): vol.Any(None, vol.All(vol.Coerce(float), vol.Range(min=0, max=5))),
        vol.Optional("rim", default=None): vol.Any(None, vol.All(vol.Coerce(float), vol.Range(min=-0.5, max=2))),
        # Pool module: the pool's entities
        vol.Optional("pool", default=None): vol.Any(None, POOL_SCHEMA),
        # an outdoor area like a room (#100): its name and Home Assistant area
        vol.Optional("name", default=None): vol.Any(None, vol.All(str, vol.Length(max=80))),
        vol.Optional("area_id", default=None): vol.Any(None, vol.All(str, vol.Length(max=255))),
        # like a room's: entities pinned to its panel, kept out of it, or shown without their state (#597)
        vol.Optional("panel"): vol.All([vol.All(str, vol.Length(max=255))], vol.Length(max=100)),
        vol.Optional("hidden"): vol.All([vol.All(str, vol.Length(max=255))], vol.Length(max=MAX_HIDDEN)),
        vol.Optional("no_state"): vol.All([vol.All(str, vol.Length(max=255))], vol.Length(max=MAX_HIDDEN)),
        vol.Optional("panel_layout"): PANEL_LAYOUT_SCHEMA,
        # a module's own data for this area
        vol.Optional("mods"): _MODULE_DATA,
    },
    extra=vol.ALLOW_EXTRA,
)

_COORD = vol.All(vol.Coerce(float), vol.Range(min=-1000, max=1000))
_HEIGHT = vol.All(vol.Coerce(float), vol.Range(min=-50, max=200))

# one roof section of a "custom" roof: a rectangle with its own shape, ridge direction, eaves and pitches
ROOF_SECTION_SCHEMA = vol.Schema(
    {
        vol.Required("id"): _ID,
        vol.Required("x0"): _COORD,
        vol.Required("z0"): _COORD,
        vol.Required("x1"): _COORD,
        vol.Required("z1"): _COORD,
        vol.Optional("shape", default="gable"): vol.In(
            ["gable", "hip", "halfhip", "pyramid", "mansard", "pent", "flat", "parapet"]
        ),
        vol.Optional("axis", default="x"): vol.In(["x", "z"]),
        vol.Required("eave_a"): _HEIGHT,
        vol.Required("eave_b"): _HEIGHT,
        vol.Optional("pitch_a", default=35): vol.All(vol.Coerce(float), vol.Range(min=0, max=80)),
        vol.Optional("pitch_b", default=35): vol.All(vol.Coerce(float), vol.Range(min=0, max=80)),
        # mansard: the slope of the upper part (None or missing = 30 degrees, the frontend keeps it in 5 ... 60, #479)
        vol.Optional("pitch_upper"): vol.Any(None, vol.All(vol.Coerce(float), vol.Range(min=0, max=80))),
        vol.Required("base"): _HEIGHT,
        vol.Optional("overhang", default=None): vol.Any(None, vol.All(vol.Coerce(float), vol.Range(min=0, max=2))),
        vol.Optional("flip", default=False): bool,
        # a flat roof as a free shape: its footprint polygon (x0 … z1 hold the bounding box)
        vol.Optional("points", default=None): vol.Any(None, vol.All([_POINT], vol.Length(min=3, max=MAX_POINTS))),
        # a dormer on the slope of another section
        vol.Optional("dormer", default=False): bool,
        vol.Optional("locked", default=False): bool,
        # a canopy (terrace roof, carport): posts instead of walls, a see-through roof
        vol.Optional("open", default=False): bool,
        # gable, hip and half-hip: how the ridge ends at either end (None = as the shape, #466)
        vol.Optional("end_u0", default=None): vol.Any(None, vol.In(["gable", "hip", "halfhip"])),
        vol.Optional("end_u1", default=None): vol.Any(None, vol.In(["gable", "hip", "halfhip"])),
        # turned (degrees, clockwise in the plan) about a pivot point: a wing at an angle (#634, #724)
        vol.Optional("rotation", default=None): vol.Any(None, vol.All(vol.Coerce(float), vol.Range(min=-360, max=360))),
        vol.Optional("pivot", default=None): vol.Any(None, _POINT),
        # the section's own covering and colour (None = the roof's, #635)
        vol.Optional("material"): _SURFACE,
        vol.Optional("color"): vol.Any(None, _HEX_COLOR),
    },
    extra=vol.ALLOW_EXTRA,
)

# a field of solar modules on a roof face: rows x columns from its lower left corner on the face
SOLAR_FIELD_SCHEMA = vol.Schema(
    {
        vol.Required("id"): _ID,
        vol.Required("face"): vol.All(str, vol.Length(max=80)),
        vol.Required("u"): vol.All(vol.Coerce(float), vol.Range(min=-50, max=200)),
        vol.Required("v"): vol.All(vol.Coerce(float), vol.Range(min=-50, max=200)),
        vol.Required("rows"): vol.All(int, vol.Range(min=1, max=40)),
        vol.Required("cols"): vol.All(int, vol.Range(min=1, max=60)),
        vol.Optional("portrait", default=True): bool,
        # frames on flat ground (up to 45 degrees), away from a wall (up to 90: a canopy)
        vol.Optional("tilt", default=None): vol.Any(None, vol.All(vol.Coerce(float), vol.Range(min=0, max=90))),
        vol.Optional("flip", default=False): bool,
        vol.Optional("entity", default=None): vol.Any(None, vol.All(str, vol.Length(max=255))),
        vol.Optional("name", default=None): vol.Any(None, vol.All(str, vol.Length(max=80))),
        # modules per row when the rows differ, how shorter rows sit, modules left out ("row:column")
        vol.Optional("layout", default=None): vol.Any(
            None, vol.All([vol.All(int, vol.Range(min=0, max=60))], vol.Length(max=40))
        ),
        vol.Optional("align", default=None): vol.Any(None, vol.In(["left", "center", "right"])),
        vol.Optional("skip", default=None): vol.Any(
            None, vol.All([vol.All(str, vol.Length(max=12))], vol.Length(max=2400))
        ),
        vol.Optional("look", default=None): vol.Any(None, vol.In(["black", "blue"])),
        # module size in portrait (None = 1.13 x 1.72 m) and the string the field belongs to
        vol.Optional("module_w", default=None): vol.Any(None, vol.All(vol.Coerce(float), vol.Range(min=0.3, max=3))),
        vol.Optional("module_h", default=None): vol.Any(None, vol.All(vol.Coerce(float), vol.Range(min=0.3, max=3))),
        # peak power of one module in Wp (None = 400)
        vol.Optional("wp", default=None): vol.Any(None, vol.All(vol.Coerce(float), vol.Range(min=50, max=1500))),
        vol.Optional("string", default=None): vol.Any(None, _ID),
        # garden fields (face "ground"): rotation of the rows in the plan
        vol.Optional("rotation", default=None): vol.Any(None, vol.All(vol.Coerce(float), vol.Range(min=-360, max=360))),
        # free-standing fields: height of the surface they stand on (a garage roof); None = the ground
        vol.Optional("base", default=None): vol.Any(None, vol.All(vol.Coerce(float), vol.Range(min=0, max=60))),
        vol.Optional("locked", default=False): bool,
    },
    extra=vol.ALLOW_EXTRA,
)

# a string of solar modules: fields wired together to one inverter
SOLAR_STRING_SCHEMA = vol.Schema(
    {
        vol.Required("id"): _ID,
        vol.Required("name"): vol.All(str, vol.Length(max=80)),
        vol.Optional("entity", default=None): vol.Any(None, vol.All(str, vol.Length(max=255))),
        vol.Optional("inverter", default=None): vol.Any(None, _ID),
    },
    extra=vol.ALLOW_EXTRA,
)

# a roof window on a roof face, with an optional blind (cover) and contacts
ROOF_WINDOW_SCHEMA = vol.Schema(
    {
        vol.Required("id"): _ID,
        vol.Required("face"): vol.All(str, vol.Length(max=80)),
        vol.Required("u"): vol.All(vol.Coerce(float), vol.Range(min=-50, max=200)),
        vol.Required("v"): vol.All(vol.Coerce(float), vol.Range(min=-50, max=200)),
        vol.Optional("w", default=None): vol.Any(None, vol.All(vol.Coerce(float), vol.Range(min=0.3, max=4))),
        vol.Optional("h", default=None): vol.Any(None, vol.All(vol.Coerce(float), vol.Range(min=0.3, max=4))),
        vol.Optional("cover", default=None): _ENTITY_REF,
        vol.Optional("contact", default=None): _ENTITY_REF,
        vol.Optional("tilt", default=None): _ENTITY_REF,
        # a window motor: a cover whose position opens the sash that far
        vol.Optional("window", default=None): _ENTITY_REF,
        vol.Optional("name", default=None): vol.Any(None, vol.All(str, vol.Length(max=64))),
        vol.Optional("locked", default=False): bool,
        # ask before the blind is moved (like a wall window's)
        vol.Optional("confirm"): bool,
        # stays over its room when the roof fades out (off: shown in the roof only)
        vol.Optional("float", default=False): bool,
    },
    extra=vol.ALLOW_EXTRA,
)

# Energy: a cable laid by hand: its way in the plan at a height above its floor
CABLE_SCHEMA = vol.Schema(
    {
        vol.Required("id"): vol.All(str, vol.Length(max=80)),
        vol.Required("floor_id"): _ID,
        vol.Required("points"): vol.All([_POINT], vol.Length(min=1, max=60)),
        vol.Optional("height", default=0.03): vol.All(vol.Coerce(float), vol.Range(min=0, max=30)),
        # a point's own height above (or below) that floor, None: the cable's (#871)
        vol.Optional("heights"): vol.All(
            [vol.Any(None, vol.All(vol.Coerce(float), vol.Range(min=-30, max=30)))], vol.Length(max=60)
        ),
        vol.Optional("locked", default=False): bool,
    },
    extra=vol.ALLOW_EXTRA,
)

# Energy: the hologram hangs on a solar field, moved along it and scaled
HOLOGRAM_SCHEMA = vol.Schema(
    {
        vol.Optional("place", default="field"): vol.In(["field", "free"]),
        vol.Optional("field", default=None): vol.Any(None, _ID),
        vol.Optional("x", default=0.0): vol.All(vol.Coerce(float), vol.Range(min=-500, max=500)),
        vol.Optional("z", default=0.0): vol.All(vol.Coerce(float), vol.Range(min=-500, max=500)),
        vol.Optional("height", default=3.0): vol.All(vol.Coerce(float), vol.Range(min=0, max=60)),
        vol.Optional("size", default=1.0): vol.All(vol.Coerce(float), vol.Range(min=0.3, max=3)),
        vol.Optional("right", default=0.0): vol.All(vol.Coerce(float), vol.Range(min=-30, max=30)),
        vol.Optional("up", default=0.0): vol.All(vol.Coerce(float), vol.Range(min=-30, max=30)),
        # no longer used: the cards are readable from every side (#758); older plans still hold it
        vol.Optional("mirror"): bool,
        # device cards hide while their device draws less than this (W; 0 = always shown)
        vol.Optional("device_house", default=True): bool,
        vol.Optional("device_room", default=False): bool,
        # the house balance and the plant cards also in a floor view
        vol.Optional("plant_floor", default=False): bool,
        vol.Optional("device_min_w", default=0): vol.All(vol.Coerce(float), vol.Range(min=0, max=100000)),
        # when the main card (the house balance) shows (#537; None = always); "self" is the plant's main sensor
        vol.Optional("card_rule"): vol.Any(None, SHOW_RULE_SCHEMA),
    },
    extra=vol.ALLOW_EXTRA,
)

ROOF_SCHEMA = vol.Schema(
    {
        vol.Optional("type", default="none"): vol.In(["none", "flat", "gable", "custom"]),
        # roof sections of a "custom" roof
        vol.Optional("sections", default=list): vol.All([ROOF_SECTION_SCHEMA], vol.Length(max=64)),
        # solar fields on the roof faces
        vol.Optional("solar", default=list): vol.All([SOLAR_FIELD_SCHEMA], vol.Length(max=32)),
        vol.Optional("strings", default=list): vol.All([SOLAR_STRING_SCHEMA], vol.Length(max=16)),
        vol.Optional("windows", default=list): vol.All([ROOF_WINDOW_SCHEMA], vol.Length(max=32)),
        vol.Optional("hologram", default=None): vol.Any(None, HOLOGRAM_SCHEMA),
        vol.Optional("cables", default=list): vol.All([CABLE_SCHEMA], vol.Length(max=64)),
        vol.Optional("pitch", default=35): vol.All(vol.Coerce(float), vol.Range(min=5, max=60)),
        vol.Optional("overhang", default=0.4): vol.All(vol.Coerce(float), vol.Range(min=0, max=2)),
        # gable roof: ridge along the long side (None) or along the short side (terraced houses)
        vol.Optional("ridge", default=None): vol.Any(None, vol.In(["long", "short"])),
        # the roof's covering and its own colour (None = plain / the covering's colour, #635)
        vol.Optional("material"): _SURFACE,
        vol.Optional("color"): vol.Any(None, _HEX_COLOR),
    },
    extra=vol.ALLOW_EXTRA,
)

FREE_WALL_SCHEMA = vol.Schema(
    {
        vol.Required("id"): _ID,
        vol.Required("a"): _POINT,
        vol.Required("b"): _POINT,
        vol.Optional("thickness", default=None): vol.Any(None, vol.All(vol.Coerce(float), vol.Range(min=0.02, max=1))),
        vol.Optional("height", default=None): vol.Any(None, vol.All(vol.Coerce(float), vol.Range(min=0.05, max=20))),
        # colour of both sides (#460, homely styles; None = the room's wall, or the facade outside the rooms)
        vol.Optional("color"): vol.Any(None, vol.All(str, vol.Length(max=16))),
    },
    extra=vol.ALLOW_EXTRA,
)

FLOOR_SCHEMA = vol.Schema(
    {
        vol.Required("id"): _ID,
        vol.Required("name"): _NAME,
        vol.Required("elevation"): vol.All(vol.Coerce(float), vol.Range(min=-100, max=500)),
        vol.Required("height"): vol.All(vol.Coerce(float), vol.Range(min=1, max=20)),
        vol.Required("cut_height"): vol.All(vol.Coerce(float), vol.Range(min=0.2, max=20)),
        vol.Required("rooms"): vol.All([ROOM_SCHEMA], vol.Length(max=MAX_ROOMS)),
        vol.Required("openings"): vol.All([OPENING_SCHEMA], vol.Length(max=MAX_ITEMS)),
        vol.Required("furniture"): vol.All([FURNITURE_SCHEMA], vol.Length(max=MAX_ITEMS)),
        vol.Required("placements"): vol.All([PLACEMENT_SCHEMA], vol.Length(max=MAX_ITEMS)),
        vol.Required("background"): vol.Any(None, BACKGROUND_SCHEMA),
        vol.Optional("outdoor", default=list): vol.All([OUTDOOR_SCHEMA], vol.Length(max=MAX_ITEMS)),
        # free-standing walls (partitions); room walls come from the room edges
        vol.Optional("walls", default=list): vol.All([FREE_WALL_SCHEMA], vol.Length(max=MAX_ITEMS)),
        # floor of Home Assistant's floor registry this floor stands for
        vol.Optional("ha_floor", default=None): vol.Any(None, vol.All(str, vol.Length(max=255))),
        # the camera this floor opens with (None = the house view's side)
        vol.Optional("start_view", default=None): vol.Any(None, START_VIEW_SCHEMA),
    },
    extra=vol.ALLOW_EXTRA,
)


# the neighbourhood from OpenStreetMap (#462, surroundings.ts): map metres (east, north) around the home's location,
# fetched once in the browser when an admin taps Load surroundings. Plan version 5: an older Home 3D opens a plan with
# it read-only. The limits are those of surround-fetch.ts (SURROUND_LIMITS, 200 points a shape).
_MAP_POINT = vol.All([_COORD], vol.Length(min=2, max=2))
_MAP_SHAPE = vol.All([_MAP_POINT], vol.Length(min=2, max=MAX_POINTS))
_MAP_INDEX = vol.All(int, vol.Range(min=0, max=2999))
SURROUNDINGS_SCHEMA = vol.Schema(
    {
        # shown; the data stays in the plan when it is switched off
        vol.Required("on"): bool,
        # where (degrees) and when (unix seconds) it was fetched, and the radius (m)
        vol.Required("lat"): vol.All(vol.Coerce(float), vol.Range(min=-90, max=90)),
        vol.Required("lon"): vol.All(vol.Coerce(float), vol.Range(min=-180, max=180)),
        vol.Required("at"): vol.All(vol.Coerce(float), vol.Range(min=0)),
        vol.Required("radius"): vol.All(vol.Coerce(float), vol.Range(min=20, max=600)),
        # the plan point the home's location lies on
        vol.Required("x"): _COORD,
        vol.Required("z"): _COORD,
        # the map building that is the house itself (None = none), hidden by hand, shown although on the plan
        vol.Optional("own"): vol.Any(None, _MAP_INDEX),
        vol.Optional("hide"): vol.All([_MAP_INDEX], vol.Length(max=3000)),
        vol.Optional("show"): vol.All([_MAP_INDEX], vol.Length(max=3000)),
        # the neighbours only as outlines on the ground
        vol.Optional("flat"): bool,
        # the neighbours' houses with a simple gable roof (optional, #491)
        vol.Optional("roofs"): bool,
        vol.Required("buildings"): vol.All(
            [
                vol.Schema(
                    {
                        vol.Required("p"): _MAP_SHAPE,
                        vol.Required("h"): vol.All(vol.Coerce(float), vol.Range(min=0, max=400)),
                    }
                )
            ],
            vol.Length(max=3000),
        ),
        vol.Required("ways"): vol.All(
            [
                vol.Schema(
                    {
                        vol.Required("p"): _MAP_SHAPE,
                        vol.Required("w"): vol.All(vol.Coerce(float), vol.Range(min=0, max=60)),
                        vol.Required("k"): vol.In(["road", "path", "rail", "water"]),
                    }
                )
            ],
            vol.Length(max=3000),
        ),
        vol.Required("areas"): vol.All(
            [vol.Schema({vol.Required("p"): _MAP_SHAPE, vol.Required("k"): vol.In(["water", "green", "wood"])})],
            vol.Length(max=500),
        ),
        vol.Required("trees"): vol.All([_MAP_POINT], vol.Length(max=3000)),
    }
)


# An alarm zone (#626): a group of rooms armed in the arm modes listed (home, away, night, vacation, custom_bypass)
ALARM_MODES = ("home", "away", "night", "vacation", "custom_bypass")
ALARM_ZONE_SCHEMA = vol.Schema(
    {
        vol.Required("id"): _ID,
        vol.Required("name"): vol.All(str, vol.Length(max=40)),
        vol.Optional("rooms", default=list): vol.All([vol.All(str, vol.Length(max=64))], vol.Length(max=200)),
        vol.Optional("modes", default=list): vol.All([vol.In(ALARM_MODES)], vol.Length(max=len(ALARM_MODES))),
        vol.Optional("sensors"): vol.Any(None, vol.In(("all", "contacts"))),
        vol.Optional("panel"): vol.Any(None, vol.All(str, vol.Length(max=255))),
    },
    extra=vol.ALLOW_EXTRA,
)


# people as dots at their real position (#637): per person (opted in by an admin, off unless "on"), an entity with x/y,
# distances to placed receivers and whether radar targets may stand for them; and two point pairs that lay a tracker's
# own frame onto the plan. Only this set-up is stored, never a position. Optional; its closed sets of keys came with
# plan format 10 (tests/test_plan_choices.py)
MAX_PERSON_DOTS = 50
MAX_PERSON_DISTANCES = 16
_ENTITY_ID = vol.All(str, vol.Length(min=1, max=255))
PERSON_DOT_SCHEMA = vol.Schema(
    {
        vol.Required("person"): _ENTITY_ID,
        vol.Required("on"): bool,
        vol.Optional("xy"): vol.Any(None, _ENTITY_ID),
        vol.Optional("distances"): vol.Any(
            None,
            vol.All(
                [vol.Schema({vol.Required("sensor"): _ENTITY_ID, vol.Required("receiver"): _ENTITY_ID})],
                vol.Length(max=MAX_PERSON_DISTANCES),
            ),
        ),
        vol.Optional("radar"): vol.Any(None, bool),
    }
)
_TRACKER_POINT = vol.All([vol.All(vol.Coerce(float), vol.Range(min=-10000, max=10000))], vol.Length(min=2, max=2))
TRACKER_ALIGN_SCHEMA = vol.Schema(
    {
        vol.Required("tracker"): vol.All([_TRACKER_POINT], vol.Length(min=2, max=2)),
        vol.Required("plan"): vol.All([_POINT], vol.Length(min=2, max=2)),
        vol.Optional("mirror"): vol.Any(None, bool),
    }
)
PERSON_DOTS_SCHEMA = vol.Schema(
    {
        vol.Required("people"): vol.All([PERSON_DOT_SCHEMA], vol.Length(max=MAX_PERSON_DOTS)),
        vol.Optional("align"): vol.Any(None, TRACKER_ALIGN_SCHEMA),
    }
)


# irrigation zones (#636): a lawn or bed (or an outline of its own) linked to the valve or switch that waters it, with
# an optional moisture sensor and "next run" sensor; moisture thresholds (%) for dry and wet. Only this set-up is
# stored. Optional; its closed sets of keys came with plan format 10 (tests/test_plan_choices.py)
MAX_IRRIGATION_ZONES = 48
_PERCENT = vol.All(vol.Coerce(float), vol.Range(min=0, max=100))


def _zone_has_outline(zone: dict) -> dict:
    """A zone covers an outdoor area or has an outline of its own (three corners or more)."""
    if not zone.get("area") and not zone.get("points"):
        raise vol.Invalid("an irrigation zone needs an area or an outline")
    return zone


IRRIGATION_ZONE_SCHEMA = vol.All(
    vol.Schema(
        {
            vol.Required("id"): _ID,
            vol.Optional("name"): vol.Any(None, _NAME),
            vol.Required("entity"): _ENTITY_ID,
            vol.Required("floor_id"): _ID,
            vol.Optional("area"): vol.Any(None, _ID),
            vol.Optional("points"): vol.Any(None, vol.All([_POINT], vol.Length(min=3, max=64))),
            vol.Optional("moisture"): vol.Any(None, _ENTITY_ID),
            vol.Optional("next_run"): vol.Any(None, _ENTITY_ID),
            vol.Optional("duration"): vol.Any(None, vol.All(vol.Coerce(int), vol.Range(min=1, max=1440))),
            vol.Optional("dry"): vol.Any(None, _PERCENT),
            vol.Optional("wet"): vol.Any(None, _PERCENT),
        }
    ),
    _zone_has_outline,
)
IRRIGATION_SCHEMA = vol.Schema(
    {
        vol.Required("zones"): vol.All([IRRIGATION_ZONE_SCHEMA], vol.Length(max=MAX_IRRIGATION_ZONES)),
        vol.Optional("dry"): vol.Any(None, _PERCENT),
        vol.Optional("wet"): vol.Any(None, _PERCENT),
    }
)

# the tiles of a phone's first screen (#860): so many at most, and so much data an action may be sent with (as JSON)
MAX_HOME_TILES = 24
MAX_TILE_DATA_CHARS = 8000


def _tile_data(data: dict[str, Any]) -> dict[str, Any]:
    if len(json.dumps(data)) > MAX_TILE_DATA_CHARS:
        raise vol.Invalid(f"longer than {MAX_TILE_DATA_CHARS} characters")
    return data


def _tile_tap(tap: dict[str, Any]) -> dict[str, Any]:
    """A page of Home Assistant starts with one slash; an action is "domain.service"."""
    target = tap.get("target")
    if target and tap["action"] == "navigate" and not re.match(r"/(?![/\\])", target):
        raise vol.Invalid("a page starts with /", path=["target"])
    if target and tap["action"] == "service" and not re.fullmatch(r"[a-z0-9_]+\.[a-z0-9_]+", target):
        raise vol.Invalid("an action is domain.service", path=["target"])
    return tap


# what a tile is about: "lights", "door", "climate", "night", "covers", "room:<id>", "button:<id>", "chip:<id>",
# "view:<id>" (a part of Home 3D's own view) or an entity
_TILE_REF = vol.All(str, vol.Length(min=1, max=255))
# the whole list is new to an older Home 3D, which keeps it unread: so no new PLAN_VERSION. One more word in
# these two needs it. So a tap that changes the view is a "view" beside the action "none": an older Home 3D does nothing
_TILE_SHOW = vol.Match(r"^(text|value|both)$")
_TILE_ACTION = vol.Match(r"^(more_info|toggle|navigate|service|none)$")
# a tile: only what it is about ("auto" left a place to Home 3D in the first lists), or that with choices of its own
HOME_TILE = vol.Any(
    _TILE_REF,
    vol.Schema(
        {
            vol.Optional("ref"): _TILE_REF,
            vol.Optional("name"): vol.All(str, vol.Length(max=80)),
            vol.Optional("icon"): vol.All(str, vol.Length(max=64), vol.Match(r"^[a-z0-9-]+$")),
            vol.Optional("show"): _TILE_SHOW,
            vol.Optional("value"): _TILE_REF,
            vol.Optional("attribute"): vol.All(str, vol.Length(min=1, max=100)),
            vol.Optional("tap"): vol.All(
                vol.Schema(
                    {
                        vol.Required("action"): _TILE_ACTION,
                        vol.Optional("target"): vol.All(str, vol.Length(max=255)),
                        vol.Optional("data"): vol.All(dict, _tile_data),
                        vol.Optional("view"): _TILE_REF,
                    },
                    extra=vol.ALLOW_EXTRA,
                ),
                _tile_tap,
            ),
            vol.Optional("confirm"): bool,
            vol.Optional("button"): bool,
            vol.Optional("wide"): bool,
        },
        extra=vol.ALLOW_EXTRA,
    ),
)

SETTINGS_SCHEMA = vol.Schema(
    {
        vol.Required("wall_exterior"): vol.All(vol.Coerce(float), vol.Range(min=0.02, max=1)),
        vol.Required("wall_interior"): vol.All(vol.Coerce(float), vol.Range(min=0.02, max=1)),
        vol.Required("grid"): vol.All(vol.Coerce(float), vol.Range(min=0.01, max=1)),
        # direction of north in the plan, degrees clockwise from "up"
        vol.Optional("north", default=0): vol.All(vol.Coerce(float), vol.Range(min=-360, max=360)),
        # lengths in the editor: metric or imperial (None = Home Assistant's unit system); storage stays metric
        vol.Optional("units", default=None): vol.Any(None, vol.In(["metric", "imperial"])),
        # located people in 3D: a neon figure (None = default), a pin, or not at all
        vol.Optional("person_look", default=None): vol.Any(None, vol.In(["figure", "pin", "off"])),
        # people as dots (#637): who is shown at a point and from which sources (None or left out: nobody)
        vol.Optional("person_dots"): vol.Any(None, PERSON_DOTS_SCHEMA),
        # irrigation zones (#636): lawns and beds linked to their valves (None or left out: none)
        vol.Optional("irrigation"): vol.Any(None, IRRIGATION_SCHEMA),
        # plan lock: rooms, walls, doors, windows and outdoor areas cannot be moved by accident
        vol.Optional("lock_plan", default=False): bool,
        # size of the room names in 3D (None = 1, as before) (#458)
        vol.Optional("label_scale"): vol.Any(None, vol.All(vol.Coerce(float), vol.Range(min=0.5, max=2))),
        # the floor the editor opens with (None: the first) (#166: was only in model.ts)
        # the floor the Home 3D page opens with (None = the whole house, #666)
        vol.Optional("open_floor"): vol.Any(None, vol.All(str, vol.Length(max=64))),
        vol.Optional("editor_floor"): vol.Any(None, vol.All(str, vol.Length(max=64))),
        # False for a sample or template home (#61): the editor never offers to add rooms from this install's areas
        vol.Optional("area_import", default=True): bool,
        # a sample or demo home (#100): linked entities this install lacks show fixed demo states in the viewer
        vol.Optional("demo", default=False): bool,
        # entities left out of the editor's "Unplaced entities" list on purpose (#83)
        vol.Optional("unplaced_hidden", default=list): vol.All(
            [vol.All(str, vol.Length(max=255))], vol.Length(max=2000)
        ),
        # Home Assistant users whose panel opens in locked tablet mode (#92, wall displays) and the seconds without a
        # touch before it goes back to the whole house (None = the frontend default, 0 = never)
        vol.Optional("tablet_users", default=list): vol.All([vol.All(str, vol.Length(max=64))], vol.Length(max=200)),
        vol.Optional("tablet_idle", default=None): vol.Any(None, vol.All(vol.Coerce(int), vol.Range(min=0, max=86400))),
        # stations and playlists for the speakers' quick menu (media_player.play_media type + content id)
        vol.Optional("media_presets", default=list): vol.All(
            [
                vol.Schema(
                    {
                        vol.Required("id"): vol.All(str, vol.Length(min=1, max=64)),
                        vol.Required("label"): vol.All(str, vol.Length(max=60)),
                        vol.Required("type"): vol.All(str, vol.Length(max=40)),
                        vol.Required("content"): vol.All(str, vol.Length(max=500)),
                    },
                    extra=vol.ALLOW_EXTRA,
                )
            ],
            vol.Length(max=30),
        ),
        # own buttons in the central menu: navigate, more-info, a service or a DOM event (browser_mod popup)
        vol.Optional("buttons", default=list): vol.All(
            [
                vol.Schema(
                    {
                        vol.Required("id"): vol.All(str, vol.Length(min=1, max=64)),
                        vol.Required("label"): vol.All(str, vol.Length(max=60)),
                        vol.Optional("icon", default=None): vol.Any(None, vol.All(str, vol.Length(max=64))),
                        vol.Required("action"): vol.In(["navigate", "more_info", "service", "fire_dom_event"]),
                        vol.Optional("target", default=None): vol.Any(None, vol.All(str, vol.Length(max=255))),
                        vol.Optional("data", default=None): vol.Any(None, dict),
                        vol.Optional("confirm"): bool,
                    },
                    extra=vol.ALLOW_EXTRA,
                )
            ],
            vol.Length(max=20),
        ),
        # favourites of the house in the central menu of the 3D view (scenes, scripts, switches …)
        vol.Optional("favorites", default=list): vol.All([vol.All(str, vol.Length(max=255))], vol.Length(max=40)),
        # the tiles of a phone's first screen in their order (#813, #860); missing: all of them by themselves
        vol.Optional("home_tiles"): vol.Any(None, vol.All([HOME_TILE], vol.Length(min=1, max=MAX_HOME_TILES))),
        # the camera the house view opens with (None = fitted from the front left)
        vol.Optional("start_view", default=None): vol.Any(None, START_VIEW_SCHEMA),
        # named views kept with the home (#620): camera, floor, room, style and layers; shown as buttons, as the
        # view a screen opens with (`start_saved_view`, an id) and by the action `home_3d.show`
        vol.Optional("views", default=list): vol.All([SAVED_VIEW_SCHEMA], vol.Length(max=MAX_SAVED_VIEWS)),
        vol.Optional("start_saved_view", default=None): vol.Any(None, vol.All(str, vol.Length(min=1, max=64))),
        vol.Optional("roof", default=lambda: {"type": "none", "pitch": 35, "overhang": 0.4}): ROOF_SCHEMA,
        # the weather entity for the weather outside (None = the first one)
        vol.Optional("weather_entity", default=None): vol.Any(None, vol.All(str, vol.Length(max=255))),
        # which weather effects the 3D view shows (None = all but fog)
        # warning for a window open while it rains
        vol.Optional("rain_warning", default=True): bool,
        # rain from an own weather station (a rain sensor or rain rate) instead of the weather entity
        vol.Optional("rain_entity", default=None): vol.Any(None, vol.All(str, vol.Length(max=255))),
        # warnings name the device after the room
        vol.Optional("alert_names", default=True): bool,
        vol.Optional("alert_unavailable", default=False): bool,
        # warnings dismissed from the 3D view's banner (#138): "for now" while the same activation stands (began at or
        # before `at`; an editor's 3D view tidies spent ones), "for good" for one entity and kind (never a safety kind)
        vol.Optional("alert_snoozed", default=list): vol.All(
            [
                vol.Schema(
                    {
                        vol.Required("kind"): ALERT_KIND,
                        vol.Required("entity"): vol.All(str, vol.Length(min=1, max=255)),
                        vol.Required("at"): vol.All(vol.Coerce(int), vol.Range(min=0)),
                    }
                )
            ],
            vol.Length(max=200),
        ),
        vol.Optional("alert_ignored", default=list): vol.All(
            [
                vol.Schema(
                    {vol.Required("kind"): ALERT_KIND, vol.Required("entity"): vol.All(str, vol.Length(min=1, max=255))}
                )
            ],
            vol.Length(max=200),
            _drop_safety_alerts,
        ),
        # smoke, CO, gas and leak sensors chosen by hand (#817): Home Assistant gives them no device class. Optional
        # and without a default, so a plan without them stays as it is. The kind is an open word on purpose (smoke, co,
        # gas or water; the frontend passes over any other), so no closed set of choices and no PLAN_VERSION bump
        vol.Optional("alert_sensors"): vol.All(
            [
                vol.Schema(
                    {
                        vol.Required("entity"): vol.All(str, vol.Length(max=255)),  # empty while it is being picked
                        vol.Required("kind"): vol.All(str, vol.Length(min=1, max=20)),
                    },
                    extra=vol.ALLOW_EXTRA,
                )
            ],
            vol.Length(max=50),
        ),
        # live room effects (#10): seconds motion lights a room, the temperatures radiators and cylinders shade between
        vol.Optional("effects", default=None): vol.Any(
            None,
            {
                vol.Optional("motion_seconds"): vol.Any(None, vol.All(vol.Coerce(int), vol.Range(min=0, max=3600))),
                vol.Optional("camera_seconds"): vol.Any(None, vol.All(vol.Coerce(int), vol.Range(min=0, max=3600))),
                **{
                    vol.Optional(key): vol.Any(None, vol.All(vol.Coerce(float), vol.Range(min=-20, max=100)))
                    for key in ("radiator_cold", "radiator_hot", "tank_cold", "tank_hot")
                },
            },
        ),
        # an entity that reports a power outage (None = no outage warning)
        vol.Optional("outage_entity", default=None): vol.Any(None, vol.All(str, vol.Length(max=255))),
        # sunlight through the windows as patches on the floor
        vol.Optional("sun_patches", default=True): bool,
        vol.Optional("sun_shadow", default=True): bool,
        # the real sky behind the house (#476; missing = on)
        vol.Optional("sky"): bool,
        # "Fly in from space" when the view opens (#477; missing = off)
        vol.Optional("flyin"): bool,
        vol.Optional("window_glow", default=True): bool,
        # fun pack "Halloween": the ghost floating through the house (on unless switched off)
        # Household: the hours a waste bin glows (from the day before, until on the day)
        vol.Optional("household"): vol.Any(
            None,
            vol.Schema(
                {
                    vol.Optional("bin_from"): vol.Any(None, vol.All(vol.Coerce(float), vol.Range(min=0, max=24))),
                    vol.Optional("bin_until"): vol.Any(None, vol.All(vol.Coerce(float), vol.Range(min=0, max=24))),
                    # only the bins of the next pickup wear a tag; tags only from some days before (None = always)
                    vol.Optional("bin_next_only"): vol.Any(None, bool),
                    vol.Optional("bin_days"): vol.Any(None, vol.All(vol.Coerce(int), vol.Range(min=0, max=60))),
                    # calendars whose entries of today stand in the glass card "Today in the household" (#457)
                    vol.Optional("calendars"): vol.Any(
                        None, vol.All([vol.All(str, vol.Length(max=255))], vol.Length(max=10))
                    ),
                    # a to-do list for the household's notes (#166: was only in model.ts)
                    vol.Optional("notes"): vol.Any(None, vol.All(str, vol.Length(max=255))),
                    # when the card "Today in the household" shows (#537; None = always)
                    vol.Optional("card_rule"): vol.Any(None, SHOW_RULE_SCHEMA),
                },
                extra=vol.ALLOW_EXTRA,
            ),
        ),
        # the outside of the house in the Homely styles and Realistic (#437)
        vol.Optional("facade_color"): vol.Any(None, _HEX_COLOR),
        # colour of the window and door frames (None = the style's own, #923)
        vol.Optional("frame_color"): vol.Any(None, _HEX_COLOR),
        # colour of the leaves of all doors inside the house (None = the style's own, #923)
        vol.Optional("door_color"): vol.Any(None, _HEX_COLOR),
        # the house's style plan (#440): a style per time of day for the screens set to "house", switched by the sun or
        # the clock; a helper entity (input_select / input_text) naming a style wins (ported from NeonPlan 3D 3.1, MIT)
        vol.Optional("style_day"): vol.Any(None, vol.All(str, vol.Length(max=64))),
        vol.Optional("style_evening"): vol.Any(None, vol.All(str, vol.Length(max=64))),
        vol.Optional("style_night"): vol.Any(None, vol.All(str, vol.Length(max=64))),
        vol.Optional("style_switch"): vol.Any(None, vol.In(["sun", "time"])),
        vol.Optional("style_morning_at"): _TIME,
        vol.Optional("style_evening_at"): _TIME,
        vol.Optional("style_night_at"): _TIME,
        vol.Optional("style_entity"): vol.Any(None, vol.All(str, vol.Length(max=255))),
        # the styles of a screen that follows Home Assistant's theme and has none of its own (#869, the Sample Home):
        # under a light theme and under a dark one (None = Day and Neon)
        vol.Optional("theme_styles"): vol.Any(
            None,
            vol.Schema(
                {
                    vol.Optional("light"): vol.Any(None, vol.All(str, vol.Length(max=64))),
                    vol.Optional("dark"): vol.Any(None, vol.All(str, vol.Length(max=64))),
                },
                extra=vol.ALLOW_EXTRA,
            ),
        ),
        # own styles (#441): up to 40, ids `my_*`; a style's settings (palette or natural materials, ao, dim, floors,
        # cut tops, background) are read loosely and clamped by the frontend, so a newer version may add keys (no
        # PLAN_VERSION bump)
        vol.Optional("styles_custom"): vol.Any(
            None,
            vol.All(
                [
                    vol.Schema(
                        {
                            vol.Required("id"): vol.All(str, vol.Match(r"^my_[A-Za-z0-9]{1,24}$")),
                            vol.Required("name"): vol.All(str, vol.Length(min=1, max=40)),
                            vol.Optional("base"): vol.All(str, vol.Length(max=16)),
                            vol.Optional("palette"): vol.Any(
                                None,
                                vol.Schema(
                                    {
                                        vol.Optional("line"): vol.All(str, vol.Length(max=16)),
                                        vol.Optional("dark"): vol.All(str, vol.Length(max=16)),
                                        vol.Optional("light"): vol.All(str, vol.Length(max=16)),
                                        vol.Optional("hue"): vol.Coerce(float),
                                        vol.Optional("lift"): vol.Coerce(float),
                                        vol.Optional("contrast"): vol.Coerce(float),
                                    },
                                    extra=vol.ALLOW_EXTRA,
                                ),
                            ),
                            vol.Optional("natural"): vol.Any(None, bool),
                            vol.Optional("signal"): vol.Any(None, bool),
                            vol.Optional("shadows"): vol.Any(None, bool),
                            vol.Optional("cutDark"): vol.Any(None, bool),
                            vol.Optional("sun"): vol.Any(None, vol.Coerce(float)),
                            vol.Optional("ao"): vol.Any(None, vol.Coerce(float)),
                            vol.Optional("dim"): vol.Any(None, vol.Coerce(float)),
                            vol.Optional("floors"): vol.Any(None, vol.Coerce(float)),
                            vol.Optional("bg"): vol.Any(None, [vol.All(str, vol.Length(max=16))]),
                        },
                        extra=vol.ALLOW_EXTRA,
                    )
                ],
                vol.Length(max=40),
            ),
        ),
        # the background behind the 3D house (None = the look's own sky): a colour, a gradient or a picture
        vol.Optional("backdrop", default=None): vol.Any(
            None,
            vol.Schema(
                {
                    vol.Optional("kind", default=None): vol.Any(None, vol.In(["color", "gradient", "image"])),
                    vol.Optional("color", default=None): vol.Any(None, vol.All(str, vol.Length(max=16))),
                    vol.Optional("color2", default=None): vol.Any(None, vol.All(str, vol.Length(max=16))),
                    vol.Optional("image", default=None): vol.Any(None, vol.All(str, vol.Length(max=2048))),
                    vol.Optional("dim", default=None): vol.Any(
                        None, vol.All(vol.Coerce(float), vol.Range(min=0, max=0.9))
                    ),
                },
                extra=vol.ALLOW_EXTRA,
            ),
        ),
        # the live director: events a wall screen shows by itself. None: never set, so the view takes its defaults
        vol.Optional("director", default=None): vol.Any(
            None,
            vol.Schema(
                {
                    vol.Optional("doorbell", default=False): bool,
                    vol.Optional("doorbell_entity", default=None): vol.Any(None, vol.All(str, vol.Length(max=255))),
                    vol.Optional("doorbell_camera", default=None): vol.Any(None, vol.All(str, vol.Length(max=255))),
                    vol.Optional("motion", default="off"): vol.In(["off", "person", "all"]),
                    vol.Optional("appliances", default=False): bool,
                    vol.Optional("alerts", default=False): bool,
                    vol.Optional("live", default=False): bool,
                    vol.Optional("triggers", default=None): vol.Any(
                        None,
                        vol.All(
                            [
                                vol.Schema(
                                    {
                                        vol.Required("entity"): vol.All(str, vol.Length(max=255)),
                                        vol.Optional("camera", default=None): _ENTITY_REF,
                                    }
                                )
                            ],
                            vol.Length(max=20),
                        ),
                    ),
                    vol.Optional("hold", default=None): vol.Any(
                        None, vol.All(vol.Coerce(float), vol.Range(min=10, max=600))
                    ),
                },
                extra=vol.ALLOW_EXTRA,
            ),
        ),
        # easter eggs (#139): one house-wide switch for every surprise (the Halloween ghost and later ones); off hides
        # them on every screen, cards and wall tablets included
        vol.Optional("easter_eggs", default=True): bool,
        vol.Optional("halloween", default=None): vol.Any(
            None, vol.Schema({vol.Optional("ghost", default=True): bool}, extra=vol.ALLOW_EXTRA)
        ),
        # seasonal themes (#239): a holiday switched off is False here (missing = on); the ids are in seasons.ts
        vol.Optional("seasons"): vol.Any(None, vol.Schema({vol.Optional(str): bool}, extra=vol.ALLOW_EXTRA)),
        # dates a holiday is on when the house changed them (#287): "MM-DD" from and to (to may come before from, over
        # the turn of the year); missing = the usual dates
        vol.Optional("season_dates"): vol.Any(
            None,
            vol.Schema(
                {
                    vol.Optional(str): vol.Schema(
                        {vol.Required("from"): _MONTH_DAY, vol.Optional("to"): _MONTH_DAY},
                        extra=vol.ALLOW_EXTRA,
                    )
                },
                extra=vol.ALLOW_EXTRA,
            ),
        ),
        # date rules of a holiday (#339): fixed day, days from Easter, n-th weekday of a month, one-off window; a
        # holiday with rules here ignores its season_dates (which still load, as fixed day rules)
        vol.Optional("season_rules"): vol.Any(
            None,
            vol.Schema({vol.Optional(str): vol.All([SEASON_RULE_SCHEMA], vol.Length(max=24))}, extra=vol.ALLOW_EXTRA),
        ),
        # how long the holiday effect plays when the view opens (#385): "none", "brief" (None), "long", "always". Kept
        # open (any short text, an unknown one plays as "brief") so a new choice needs no plan version (#379)
        vol.Optional("season_effect"): vol.Any(None, vol.All(str, vol.Length(max=16))),
        # the alarm map (#626): the alarm panel it shows and alarm zones (rooms, the arm modes that arm them, doors and
        # windows only, a panel of their own such as an Alarmo area); every key optional, so the plan format stays
        vol.Optional("alarm"): vol.Any(
            None,
            vol.Schema(
                {
                    vol.Optional("panel"): vol.Any(None, vol.All(str, vol.Length(max=255))),
                    vol.Optional("zones"): vol.Any(None, vol.All([ALARM_ZONE_SCHEMA], vol.Length(max=12))),
                },
                extra=vol.ALLOW_EXTRA,
            ),
        ),
        # festive roof (#594): fairy lights along the eaves (their own light or switch, colours, the whole outline) and
        # snow on the roof (while it snows, and at Christmas); every key optional, missing = the default
        vol.Optional("winter"): vol.Any(
            None,
            vol.Schema(
                {
                    vol.Optional("roof_lights"): bool,
                    vol.Optional("roof_entity"): vol.Any(None, vol.All(str, vol.Length(max=255))),
                    vol.Optional("roof_color"): bool,
                    vol.Optional("roof_outline"): bool,
                    vol.Optional("snow"): bool,
                    vol.Optional("christmas_snow"): bool,
                },
                extra=vol.ALLOW_EXTRA,
            ),
        ),
        # the ground around the house: its height and the earth around cellars
        vol.Optional("terrain", default=None): vol.Any(
            None,
            vol.Schema(
                {
                    vol.Optional("level", default=None): vol.Any(
                        None, vol.All(vol.Coerce(float), vol.Range(min=-20, max=20))
                    ),
                    vol.Optional("earth", default=True): bool,
                },
                extra=vol.ALLOW_EXTRA,
            ),
        ),
        vol.Optional("weather_effects", default=None): vol.Any(
            None, [vol.In(["rain", "snow", "fog", "clouds", "lightning", "sky"])]
        ),
        # robot vacuum maps on the floors (#350)
        vol.Optional("vacuum_maps", default=None): vol.Any(None, vol.All([_VACUUM_MAP], vol.Length(max=16))),
        # fun pack "pets": animals that live in the 3D house (switched on and off)
        vol.Optional("pets", default=None): vol.Any(
            None,
            vol.Schema(
                {
                    vol.Optional("on", default=True): bool,
                    # roaming (#337): off, every pet stays on its first spot
                    vol.Optional("roam", default=True): bool,
                    vol.Optional("list", default=list): vol.All(
                        [
                            vol.Schema(
                                {
                                    vol.Required("id"): vol.All(str, vol.Length(min=1, max=64)),
                                    vol.Required("kind"): vol.In(["cat", "dog", "rabbit"]),
                                    vol.Optional("name", default=""): vol.All(str, vol.Length(max=30)),
                                    vol.Optional("fur", default="orange"): vol.All(str, vol.Length(max=20)),
                                    # eye colour (#42): dark unless set
                                    vol.Optional("eyes", default="dark"): vol.In(
                                        ["dark", "copper", "green", "yellow", "blue"]
                                    ),
                                    vol.Optional("breed", default=None): vol.Any(
                                        None, vol.All(str, vol.Length(max=20))
                                    ),
                                    vol.Optional("floor_id", default=None): vol.Any(
                                        None, vol.All(str, vol.Length(max=64))
                                    ),
                                    # static (#17): stays at its spot in a pose instead of roaming
                                    vol.Optional("static", default=False): bool,
                                    vol.Optional("pose", default=None): vol.Any(None, _PET_POSE),
                                    vol.Optional("x", default=None): vol.Any(
                                        None, vol.All(vol.Coerce(float), vol.Range(min=-1000, max=1000))
                                    ),
                                    vol.Optional("z", default=None): vol.Any(
                                        None, vol.All(vol.Coerce(float), vol.Range(min=-1000, max=1000))
                                    ),
                                    vol.Optional("rotation", default=None): vol.Any(
                                        None, vol.All(vol.Coerce(float), vol.Range(min=-360, max=360))
                                    ),
                                    # roaming pets (#337): the daily routine (null: the old spot above, if any) and
                                    # the triggers, as many as wanted
                                    vol.Optional("spots", default=None): vol.Any(
                                        None, vol.All([_PET_SPOT], vol.Length(max=48))
                                    ),
                                    vol.Optional("triggers", default=None): vol.Any(None, [_PET_TRIGGER]),
                                },
                                extra=vol.ALLOW_EXTRA,
                            )
                        ],
                        vol.Length(max=8),
                    ),
                },
                extra=vol.ALLOW_EXTRA,
            ),
        ),
        # what a module keeps for this room or the whole house (its settings), by the module's id
        vol.Optional("mods"): _MODULE_DATA,
        # the neighbourhood from OpenStreetMap (#462, plan version 5)
        vol.Optional("surroundings"): vol.Any(None, SURROUNDINGS_SCHEMA),
        # the whole map moved up or down from the ground floor's ground (m, #482). A key of its own beside the map: the
        # map's object lets in no other keys, so a new key in it would need a plan version
        vol.Optional("surroundings_y"): vol.All(vol.Coerce(float), vol.Range(min=-30, max=30)),
        # the home is a flat (public #7): the floor it is on (0 = ground floor) and how many the building has
        vol.Optional("home_flat"): vol.Any(
            None,
            vol.Schema(
                {
                    vol.Required("floor"): vol.All(vol.Coerce(int), vol.Range(min=0, max=60)),
                    vol.Required("floors"): vol.All(vol.Coerce(int), vol.Range(min=1, max=60)),
                },
                extra=vol.ALLOW_EXTRA,
            ),
        ),
    },
    extra=vol.ALLOW_EXTRA,
)

_ENTITY = vol.Any(None, vol.All(str, vol.Length(max=255)))

METER_SCHEMA = vol.Schema(
    {vol.Required("floor_id"): _ID, vol.Required("x"): _COORD, vol.Required("z"): _COORD}, extra=vol.ALLOW_EXTRA
)

# Energy: a circuit of a consumer unit (#871); a device names it by its id, or by its power sensor as before
CIRCUIT_SCHEMA = vol.Schema(
    {
        vol.Required("id"): _ID,
        vol.Optional("name"): vol.Any(None, _NAME),
        vol.Optional("power"): _ENTITY,
        # the consumer unit's item (left out: the main one)
        vol.Optional("board"): _BOARD_REF,
        # the rooms whose devices hang on it unless they say otherwise
        vol.Optional("rooms"): vol.All([_ID], vol.Length(max=100)),
    },
    extra=vol.ALLOW_EXTRA,
)
MAX_CIRCUITS = 200

ENERGY_DEFAULTS: dict[str, Any] = {
    "meter": None,
    "grid": None,
    "grid_invert": False,
    "solar": None,
    "battery": None,
    "battery_invert": False,
    "battery_soc": None,
    "consumption": None,
    "tariff": None,
    "gas": None,
    "water": None,
    "cheap_rate": None,
    "cheap_from": None,
    "cheap_to": None,
    "systems": [],
    "rates_from": "here",
    "rate_entity": None,
    "cheap_states": [],
    "price_fixed": None,
    "cost_sensors": [],
    "earning_sensors": [],
    "price_mode": "one",
    "price_peak": None,
    "price_cheap": None,
}

# Further inverter / battery setups (#285). The top-level sensors of the energy settings are setup 1 and stay as they
# were (so a plan with one inverter needs no migration); each entry here is one more setup with its own sensors. Totals
# add up across all setups. `inverter` names the placed inverter the setup belongs to (its batteries share the setup's
# charge when they have none of their own, #282).
ENERGY_SYSTEM_SCHEMA = vol.Schema(
    {
        vol.Required("id"): _ID,
        vol.Optional("name", default=""): vol.All(str, vol.Length(max=80)),
        vol.Optional("inverter", default=None): vol.Any(None, _ID),
        vol.Optional("grid", default=None): _ENTITY,
        vol.Optional("grid_invert", default=False): bool,
        vol.Optional("solar", default=None): _ENTITY,
        vol.Optional("battery", default=None): _ENTITY,
        vol.Optional("battery_invert", default=False): bool,
        vol.Optional("battery_soc", default=None): _ENTITY,
    },
    extra=vol.ALLOW_EXTRA,
)
MAX_ENERGY_SYSTEMS = 8

RATES_FROM = ("here", "sensors")
MAX_RATE_SOURCES = 20
# cost and earning sources (#323): entity ids or statistic ids (an external statistic has a colon in place of the dot)
_RATE_SOURCES = vol.All([vol.All(str, vol.Length(min=1, max=255))], vol.Length(max=MAX_RATE_SOURCES))
_CHEAP_STATES = vol.All([vol.All(str, vol.Length(max=255))], vol.Length(max=MAX_RATE_SOURCES))
# a price per kWh (may be negative: some tariffs pay for use at times)
_PRICE = vol.Any(None, vol.All(vol.Coerce(float), vol.Range(min=-1000, max=1000)))
PRICE_MODES = ("one", "split")
_PRICE_SOURCE = vol.Any(
    None,
    vol.All(vol.Any(int, float), vol.Range(min=-1000, max=1000)),
    vol.All(str, vol.Length(min=1, max=255)),
)

# Own chips in the header bar (#621): any entity, an optional label and icon; the list's order is the order shown
MAX_ENERGY_CHIPS = 12
ENERGY_CHIP_SCHEMA = vol.Schema(
    {
        vol.Required("id"): _ID,
        vol.Required("entity"): vol.All(str, vol.Length(max=255)),  # empty while it is being picked; not shown
        vol.Optional("label"): vol.All(str, vol.Length(max=40)),
        vol.Optional("icon"): vol.All(str, vol.Length(max=64)),
        # colour thresholds: amber at warn, red at alert (numeric states), red while the state is alert_state
        vol.Optional("warn"): vol.All(vol.Coerce(float), vol.Range(min=-1e9, max=1e9)),
        vol.Optional("alert"): vol.All(vol.Coerce(float), vol.Range(min=-1e9, max=1e9)),
        vol.Optional("direction"): vol.In(("above", "below")),
        vol.Optional("alert_state"): vol.All(str, vol.Length(max=60)),
    },
    extra=vol.ALLOW_EXTRA,
)

# Power sensors in watts: grid positive = import, battery positive = discharging (both can be inverted)
ENERGY_SCHEMA = vol.Schema(
    {
        vol.Optional("meter", default=None): vol.Any(None, METER_SCHEMA),
        vol.Optional("grid", default=None): _ENTITY,
        vol.Optional("grid_invert", default=False): bool,
        vol.Optional("solar", default=None): _ENTITY,
        vol.Optional("battery", default=None): _ENTITY,
        vol.Optional("battery_invert", default=False): bool,
        vol.Optional("battery_soc", default=None): _ENTITY,
        vol.Optional("consumption", default=None): _ENTITY,
        vol.Optional("tariff", default=None): _ENTITY,
        # Energy: gas and water meters (counters, e.g. m³); the house card shows today's use
        vol.Optional("gas", default=None): _ENTITY,
        vol.Optional("water", default=None): _ENTITY,
        # the cheap rate (#29): an entity that is "on" while it runs, or a daily window "HH:MM" (over midnight when
        # the start is after the end); the entity wins
        vol.Optional("cheap_rate", default=None): _ENTITY,
        vol.Optional("cheap_from", default=None): _TIME,
        vol.Optional("cheap_to", default=None): _TIME,
        vol.Optional("systems", default=list): vol.All([ENERGY_SYSTEM_SCHEMA], vol.Length(max=MAX_ENERGY_SYSTEMS)),
        # where rates and costs come from (#323): "here" (the cheap rate above; what a plan without the field means) or
        # "sensors" (Home Assistant's own: a tariff entity and the states of it that are cheap, a fixed price from the
        # energy dashboard when there is no price sensor in `tariff`, cost and export earning sensors or statistics)
        vol.Optional("rates_from", default="here"): vol.In(RATES_FROM),
        vol.Optional("rate_entity", default=None): _ENTITY,
        vol.Optional("cheap_states", default=list): _CHEAP_STATES,
        vol.Optional("price_fixed", default=None): _PRICE,
        vol.Optional("cost_sensors", default=list): _RATE_SOURCES,
        vol.Optional("earning_sensors", default=list): _RATE_SOURCES,
        # the price from one sensor (`tariff`) or a peak and a cheap price, each an entity or a typed number (#323)
        vol.Optional("price_mode", default="one"): vol.In(PRICE_MODES),
        vol.Optional("price_peak", default=None): _PRICE_SOURCE,
        vol.Optional("price_cheap", default=None): _PRICE_SOURCE,
        # own chips in the header bar and whether the energy chips hide (#621); optional, so the plan format stays
        vol.Optional("chips"): vol.All([ENERGY_CHIP_SCHEMA], vol.Length(max=MAX_ENERGY_CHIPS)),
        vol.Optional("hide_energy_chips"): bool,
        # the circuits of the consumer units (#871); optional, so the plan format stays
        vol.Optional("circuits"): vol.All([CIRCUIT_SCHEMA], vol.Length(max=MAX_CIRCUITS)),
    },
    extra=vol.ALLOW_EXTRA,
)

# Which sensor tells the room of a person (ESPresense, Bermuda: the state is a room or area name)
PRESENCE_SCHEMA = vol.Schema(
    {vol.Required("person"): vol.All(str, vol.Length(max=255)), vol.Required("sensor"): _ENTITY},
    extra=vol.ALLOW_EXTRA,
)

# A card template (#495, Settings > Card templates; ported from NeonPlan 3D 4.0.0, MIT, Mastershort): a dashboard card
# on a wall tablet or a phone names it and takes its options from here, so a change in Settings reaches every card.
# The options are the card's own (the card checks them); an optional key, so the plan format stays.
CARD_TEMPLATE_SCHEMA = vol.Schema(
    {
        vol.Required("id"): vol.All(str, vol.Length(min=1, max=60)),
        vol.Required("name"): vol.All(str, vol.Length(max=80)),
        vol.Optional("aliases"): vol.All([vol.All(str, vol.Length(min=1, max=60))], vol.Length(max=10)),
        vol.Optional("config", default=dict): vol.Schema({}, extra=vol.ALLOW_EXTRA),
    },
    extra=vol.ALLOW_EXTRA,
)
MAX_CARD_TEMPLATES = 30

# the fields of a plan of the current version (#165)
BUILDING_FIELDS = vol.Schema(
    {
        vol.Required("version"): PLAN_VERSION,
        vol.Required("floors"): vol.All([FLOOR_SCHEMA], vol.Length(max=MAX_FLOORS)),
        vol.Required("settings"): SETTINGS_SCHEMA,
        vol.Optional("energy", default=lambda: {**ENERGY_DEFAULTS, "systems": []}): ENERGY_SCHEMA,
        vol.Optional("presence", default=list): vol.All([PRESENCE_SCHEMA], vol.Length(max=50)),
        # a copy of the recipe of every pack item type the plan uses (#2, see recipes.py)
        vol.Optional("recipes", default=dict): recipes_validator,
        # set once the contact sensors once matched with doors and windows by position are saved as links (#203): a
        # one-off the frontend does (it needs Home Assistant's states), apart from the plan's version; no default, so
        # a plan without it is one still to do
        vol.Optional("opening_links_saved"): bool,
        # the doors and windows that got a sensor by it and wait for a yes (#817)
        vol.Optional("opening_links_new"): vol.All([_ID], vol.Length(max=2000)),
        vol.Optional("card_templates"): vol.All([CARD_TEMPLATE_SCHEMA], vol.Length(max=MAX_CARD_TEMPLATES)),
    },
    extra=vol.ALLOW_EXTRA,
)

# a plan as the backend takes it in (#165): brought to the current version first (migrations.py), then checked and
# completed with the defaults of the fields added since; a plan of a newer version is refused (PlanTooNew)
BUILDING_SCHEMA = vol.All(migrate_plan, BUILDING_FIELDS)

IMAGE_DATA = vol.All(
    str,
    vol.Length(max=MAX_IMAGE_CHARS),
    vol.Match(r"^data:image/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$"),
)


def empty_building() -> dict:
    """Return a building without floors."""
    return {
        "version": PLAN_VERSION,
        "floors": [],
        "settings": {"wall_exterior": 0.24, "wall_interior": 0.12, "grid": 0.05},
        "energy": {**ENERGY_DEFAULTS, "systems": []},
        "presence": [],
    }


def image_ids(building: dict) -> set[str]:
    """Return the ids of all images a building refers to: floor backgrounds and screen pictures."""
    ids = {floor["background"]["image_id"] for floor in building.get("floors", []) if floor.get("background")}
    for floor in building.get("floors", []):
        for item in floor.get("furniture", []):
            for rule in item.get("pictures") or []:
                # a URL or a camera ("camera:<entity>") is no stored image
                if not rule["image"].startswith(("http://", "https://", "camera:")):
                    ids.add(rule["image"])
    return ids
