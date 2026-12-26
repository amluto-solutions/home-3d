"""Packs: data-only JSON. Most hold furniture, models built from boxes, cylinders, lofts, spheres, lathes, rounded
boxes and curved shells; a language pack holds texts (#196), a style pack looks of the 3D view (#783).

A pack (format v2, see docs/packs.md) is a folder: a pack.json naming the pack, its publisher and its licence, and
one JSON file per item, in subfolders if wanted. The pack id is "publisher.pack", an item's full id
"publisher.pack/item_id". verify_folder() checks every file against the schemas below, within limits (item count,
parts per item, file size), and refuses anything else: packs carry no code, pictures or links.

Old single-file packs (format "fp3dpack", version 1) still import through verify_pack().

This module only depends on voluptuous, so tools/fp3dpack.py (which checks packs) uses the same schema.
"""

from __future__ import annotations

import hashlib
import itertools
import json
import logging
from pathlib import Path
import re
from typing import Any
import unicodedata

import voluptuous as vol

_LOGGER = logging.getLogger(__name__)

# The lists and limits of an item. The item editor's brief for an LLM (frontend/src/item-format.ts, #14) states the
# same ones, and a frontend test reads them from here, so keep these names and keep each a plain literal.
PART_SHAPES = ["box", "cyl", "loft", "sphere", "lathe", "rbox", "shell", "poly"]
COLOUR_ROLES = [
    "body",
    "fabric",
    "cushion",
    "wood",
    "white",
    "front",
    "metal",
    "dark",
    "glass",
    "plant",
    "pot",
    "accent",
    "paint",
]
# "front" (door and drawer fronts, #478) is the one role a placed plan keeps in an optional key of its own (schema.py),
# so the plan's closed set of roles stays what it was. It is drawn like "white" until the placed item has a colour
# for it.
# what an item may call the part drawn in a colour role (`role_names`, #411): the names of its colour rows in the panel
PART_NAMES = [
    "main",
    "second",
    "third",
    "details",
    "paint",
    "trim",
    "tyres",
    "tyres_trim",
    "wheels",
    "windows",
    "lights",
    "frame",
    "legs",
    "seat",
    "fabric",
    "cushion",
    "wood",
    "metal",
    "glass",
    "plant",
    "pot",
    "case",
    "panels",
    "valves",
    "grille",
    "buttons",
    "screen",
    "top",
    "base",
    "fronts",
    "handles",
    "shade",
    "carcass",
]
MOUNTS = ["floor", "surface", "wall", "ceiling"]
LIGHTS = [
    "ceiling",
    "downlight",
    "spot",
    "panel",
    "pendant",
    "floor",
    "uplight",
    "table",
    "wall",
    "strip",
    "bollard",
    "garden",
]
MAX_PARTS = 60
# a kit item (#595: built to measure on the Kits page, `kit` names its kit and parameters) is generated, not drawn by
# hand: a stair has a tread, a riser and two spindles per step. It may have more parts, plan symbols and an opening
MAX_KIT_PARTS = 400
# the kits there are (frontend/src/kits/kit-list.ts, a test compares them): a new pack names no other (#720)
KIT_IDS = ["stairs", "kitchen", "wardrobe", "bathroom"]
MAX_SYMBOLS = 40
MAX_KIT_SYMBOLS = 160
# the kit's parameters as stored (JSON text, compact): plenty for a form of fields
MAX_KIT_PARAMS = 4000
# the opening a stair cuts into the floor above (#596): convex outlines in fractions of the item's width and depth
MAX_OPENINGS = 24
MAX_OPENING_POINTS = 32
# a travelling part's path (#613, frontend/src/live-parts.ts MAX_PATH_POINTS): at most this many points
MAX_PATH_POINTS = 64
# live parts (#466, frontend/src/live-parts.ts reads the same lists, a test compares them): what a bound part does,
# the edge a door turns about, what a slot is, and how many slots an item may have
BIND_KINDS = ["open", "slide", "spin", "level", "blink", "glow", "tilt", "travel"]
BIND_HINGES = ["left", "right", "top", "bottom", "back"]
BIND_SIDES = ["left", "right"]
SLOT_KINDS = ["contact", "drawer", "fan", "level", "progress", "status", "power", "glow"]
MAX_SLOTS = 8
# a slot id, as the plan stores it in furniture "binds" (schema.py)
SLOT_ID = r"^[a-z0-9_]{1,24}$"
# an own 3D model (#633): the file an item of the household's own draws (models.py keeps it: its content hash and
# kind), and a node or mesh of it a part stands for (a door that opens, a shade that glows)
MODEL_FILE = r"^[0-9a-f]{32}\.(glb|gltf)$"
MODEL_UNITS = ["m", "cm", "mm", "in", "ft"]
MODEL_TURNS = [0, 90, 180, 270]
MAX_NODE_NAME = 64
MAX_NAME_LENGTH = 80
MAX_ROOMS = 12
MAX_TAGS = 12
MAX_TAG_LENGTH = 30
METRES_RANGE = (0.01, 10)
FRACTION_RANGE = (-0.5, 0.5)
SPAN_RANGE = (0.001, 1)
LEVEL_RANGE = (0, 1)
WALL_Y_RANGE = (0, 3)
ROT_RANGE = (-360, 360)


def _range(limits: tuple[float, float]) -> vol.All:
    """A number from limits[0] to limits[1]."""
    return vol.All(vol.Coerce(float), vol.Range(min=limits[0], max=limits[1]))


_ID = vol.All(str, vol.Match(r"^[a-z0-9][a-z0-9_.-]{0,39}$"))
_TEXT = vol.All(str, vol.Length(min=1, max=MAX_NAME_LENGTH))
# a colour: "#rrggbb" or a role of the built-in palette (so packs follow the look of the plan)
_COLOR = vol.Any(
    vol.Match(r"^#[0-9a-fA-F]{6}$"),
    vol.In(COLOUR_ROLES),
)
_FRACTION = _range(FRACTION_RANGE)
_SPAN = _range(SPAN_RANGE)
_LEVEL = _range(LEVEL_RANGE)
_METRES = _range(METRES_RANGE)

# A lathe's profile: [radius, height] points turned around the part's upright axis (#4). The radius is a fraction of
# the part's half width and half depth (1 touches the part's box), the height a fraction of the part's height.
# At most 12 points keeps a turned part low-poly on wall tablets.
MAX_PROFILE_POINTS = 12
_PROFILE = vol.All(
    [vol.All([_LEVEL], vol.Length(min=2, max=2))],
    vol.Length(min=2, max=MAX_PROFILE_POINTS),
)
# A rounded box: the radius of its rounded edges as a fraction of the part's shortest side (0.5: fully round)
ROUND_RANGE = (0.01, 0.5)
_ROUND = _range(ROUND_RANGE)

# A curved shell (#252): a body lofted through cross-sections, for car bodies and the like. `side` is its side view as
# stations [z, bottom, top] from the part's back (z 0) to its front (z 1), the heights fractions of the part's height;
# `plan` its plan view as [z, width], the width a fraction of the part's width (default: the whole width). Between the
# stations both run as smooth curves. Each cross-section is a rectangle with rounded corners (`round`, default 0.25 of
# its shorter side), its top `taper` times as wide as its bottom (default 1). 16 stations at most keeps it low-poly.
MAX_SHELL_POINTS = 16
TAPER_RANGE = (0.1, 1.5)
_SIDE = vol.All(
    [vol.All([_LEVEL], vol.Length(min=3, max=3))],
    vol.Length(min=2, max=MAX_SHELL_POINTS),
)
_PLAN = vol.All(
    [vol.All([_LEVEL], vol.Length(min=2, max=2))],
    vol.Length(min=2, max=MAX_SHELL_POINTS),
)


# A poly (4.0.7): a polygon of 3 to 24 points [a, c] in fractions of the part's box (-0.5..0.5), pushed along `axis`
# ("y": a plate over x and z; "z": a side view over x and y, pushed over the depth; "x": over z and y, pushed over the
# width). 24 points keeps it low-poly on wall tablets.
MAX_POLY_POINTS = 24
_POLY = vol.All(
    [vol.All([_FRACTION], vol.Length(min=2, max=2))],
    vol.Length(min=3, max=MAX_POLY_POINTS),
)


def _rising(points: list[list[float]], path: str) -> None:
    """Stations along a shell run from its back to its front: z never goes down."""
    for before, after in itertools.pairwise(points):
        if after[0] < before[0]:
            raise vol.Invalid("a shell's stations run from z 0 (back) to z 1 (front)", path=[path])


def _not_bool(value: Any) -> Any:
    """A number, not true or false (which Python counts as 1 and 0)."""
    if isinstance(value, bool):
        raise vol.Invalid("expected a number")
    return value


def _shape_fields(part: dict[str, Any]) -> dict[str, Any]:
    """A lathe has a profile and only a lathe; only a rounded box or a shell has a rounding; a shell has a side view
    and only a shell has one, a plan or a taper; a poly has an outline and only a poly has one."""
    if (part["shape"] == "poly") != ("pts" in part):
        raise vol.Invalid("a poly part needs an outline (pts), and only a poly part has one", path=["pts"])
    if (part["shape"] == "lathe") != ("profile" in part):
        raise vol.Invalid("a lathe part needs a profile, and only a lathe part has one", path=["profile"])
    if "round" in part and part["shape"] not in ("rbox", "shell"):
        raise vol.Invalid("only a rounded box (rbox) or a shell part has a rounding", path=["round"])
    if (part["shape"] == "shell") != ("side" in part):
        raise vol.Invalid("a shell part needs a side view, and only a shell part has one", path=["side"])
    for key in ("plan", "taper"):
        if key in part and part["shape"] != "shell":
            raise vol.Invalid(f"only a shell part has a {key}", path=[key])
    if part["shape"] == "shell":
        _rising(part["side"], "side")
        if any(top < bottom for _z, bottom, top in part["side"]):
            raise vol.Invalid("a shell's top is above its bottom at every station", path=["side"])
        _rising(part.get("plan", []), "plan")
    return part


# Parts in fractions of the item's size: x/z centre (-0.5..0.5, front at +z), w/d extent, y/h bottom
# and height of the item height. A cylinder's diameter is the smaller of w and d; a sphere, a lathe and a rounded
# box fill their part box (squashed when w, d and h differ).
def _path_point(point: list[float]) -> list[float]:
    """A point of a travelling part's path (#613): x, y and z within four item sizes, the heading in degrees."""
    if any(abs(v) > 4 for v in point[:3]):
        raise vol.Invalid("a path point lies within four item sizes (x, y, z from -4 to 4)")
    return point


_PART_FIELDS = vol.Schema(
    {
        vol.Required("shape"): vol.In(PART_SHAPES),
        vol.Required("x"): _FRACTION,
        vol.Required("z"): _FRACTION,
        vol.Required("w"): _SPAN,
        vol.Required("d"): _SPAN,
        vol.Required("y"): _LEVEL,
        vol.Required("h"): _SPAN,
        vol.Required("color"): _COLOR,
        vol.Optional("top"): _COLOR,
        # the colour role a part in a colour of its own follows (#478): it keeps its colour until the placed item has a
        # colour for that role (a gaming chair's red cover takes the fabric colour, a table's oak top the wood colour)
        vol.Optional("finish"): vol.In(COLOUR_ROLES),
        # outline: True (soft blue), "glow" (cyan like the walls) or "faint"
        vol.Optional("edges", default=False): vol.Any(bool, vol.In(["glow", "faint"])),
        # lamps: the part shines in the colour and brightness of the linked light
        vol.Optional("glow", default=False): bool,
        # a screen (TV, monitor): shows the linked media player's app colour and picture on its front (+z)
        vol.Optional("screen", default=False): bool,
        # loft: centre and extent of the top rectangle (default: the same as the bottom)
        vol.Optional("tx"): _FRACTION,
        vol.Optional("tz"): _FRACTION,
        vol.Optional("tw"): _SPAN,
        vol.Optional("td"): _SPAN,
        # cylinder axis: upright (default) or lying along x or z (wheels, rollers); a poly is pushed along it
        vol.Optional("axis"): vol.In(["x", "y", "z"]),
        # poly (1.10.0): its outline in the part's own box, 3 to 24 points in fractions of it (a winder's wedge, a
        # stringer's side view); an older Home 3D refuses it
        vol.Optional("pts"): _POLY,
        # turn of the part around its own centre (degrees around the vertical axis): spiral steps, diagonals
        vol.Optional("rot"): _range(ROT_RANGE),
        # free sizes (1.23): the measures that stay when the item is resized ("w", "d", "h" or several): legs,
        # arms and plates keep their size and their distance from the edge, the parts between them stretch
        vol.Optional("fix"): vol.All(str, vol.Match(r"^[wdh]{1,3}$")),
        # lathe: the profile turned around the upright axis (vases, lamp bases, bowls)
        vol.Optional("profile"): _PROFILE,
        # rounded box: the radius of its edges (default 0.2 of the shortest side); shell: of its cross-sections' corners
        vol.Optional("round"): _ROUND,
        # shell (#252): side view [z, bottom, top], plan view [z, width] and taper of its cross-sections
        vol.Optional("side"): _SIDE,
        vol.Optional("plan"): _PLAN,
        vol.Optional("taper"): _range(TAPER_RANGE),
        # fan blades (#1084): turn while the item's fan runs, about the upright ("y") or the front axis ("z")
        vol.Optional("spin"): vol.In(["y", "z"]),
        # a fan's head (#622): sweeps from side to side while its fan oscillates, about the upright line through the
        # item's middle across and this share of its depth from its middle (where its stand's pole is, -0.5 to 0.5)
        vol.Optional("sweep"): vol.All(_not_bool, vol.Coerce(float), vol.Range(min=-0.5, max=0.5)),
        # a filament reel (#658, 1.16.0): the slot of the printer's filament unit it stands in; it has the real reel's
        # colour and gets thinner about its `axis` as it is used, an empty slot shows none. `rim`: the spool's sides or
        # core, which come and go with the reel but keep their size and colour
        vol.Optional("reel"): vol.All(_not_bool, vol.Coerce(int), vol.Range(min=1, max=24)),
        vol.Optional("rim"): bool,
        # an Advent candle's flame (#598): drawn only from the n-th Sunday of Advent (1 to 4) until 6 January
        vol.Optional("advent"): vol.All(vol.Coerce(int), vol.Range(min=1, max=4)),
        # an own model's node or mesh this part stands for (#633): its `bind` moves or lights that node of the model;
        # the part's box is where the node is in the item (its pivot is found from it like a drawn part's)
        vol.Optional("node"): vol.All(str, vol.Length(min=1, max=MAX_NODE_NAME)),
        # a live part (#466): moves or lights with the entity linked to one of the item's slots - a door opens
        # ("open", about `hinge` by `amount` degrees; a lid hinges at the "back"), a drawer slides out ("slide",
        # `amount` of the depth; `to` a side: a sliding door, `amount` of the width), a drum turns ("spin", about
        # `axis`, `amount` turns a minute), a tank fills ("level"), a status light shows ok, off or a fault
        # ("blink"), a part glows while on ("glow"), a louvre tilts about its own middle with a cover's position
        # ("tilt", about `axis` x or z by `amount` degrees, #609); parts with another `piece` move as a model of their
        # own; a part travels along a straight line by its entity's share ("travel", 1.11.0: `run` is where it is at
        # 100 % as shares of the item's width, height and depth; or #613 `path`, points [x, y, z, heading] placed as a
        # part is with the heading in degrees, travelled by distance and turning with the heading, a stairlift round an
        # L or U stair; `fold` degrees it is folded up about the top of its `hinge` edge while parked at either end, a
        # stairlift's seat)
        vol.Optional("bind"): vol.Schema(
            {
                vol.Required("slot"): vol.All(str, vol.Match(SLOT_ID)),
                vol.Required("kind"): vol.In(BIND_KINDS),
                vol.Optional("hinge"): vol.In(BIND_HINGES),
                vol.Optional("axis"): vol.In(["x", "y", "z"]),
                # a part that slides sideways (a sliding door): the way it goes, seen from the front
                vol.Optional("to"): vol.In(BIND_SIDES),
                vol.Optional("amount"): vol.All(vol.Coerce(float), vol.Range(min=0, max=180)),
                vol.Optional("piece"): vol.All(vol.Coerce(int), vol.Range(min=1, max=99)),
                # a glowing part that flickers like a flame while on (#608: a bonfire, a candle, a torch)
                vol.Optional("flicker"): bool,
                vol.Optional("run"): vol.All(
                    [vol.All(vol.Coerce(float), vol.Range(min=-4, max=4))], vol.Length(min=3, max=3)
                ),
                vol.Optional("path"): vol.All(
                    [
                        vol.All(
                            [vol.All(vol.Coerce(float), vol.Range(min=-1080, max=1080))],
                            vol.Length(min=4, max=4),
                            _path_point,
                        )
                    ],
                    vol.Length(min=2, max=MAX_PATH_POINTS),
                ),
                vol.Optional("fold"): vol.All(vol.Coerce(float), vol.Range(min=0, max=180)),
            }
        ),
    }
)


def _bind_fields(part: dict[str, Any]) -> dict[str, Any]:
    """A live part's fields fit its kind: only a door has a hinge, only a turning part an axis, a drawer slides at
    most its item's depth; fan blades (spin) are no bound part."""
    bind = part.get("bind")
    if "sweep" in part and ("spin" in part or bind is not None):
        raise vol.Invalid(
            "a fan's head (sweep) is neither its blades (spin) nor bound to a slot (bind)", path=["sweep"]
        )
    if "reel" in part and ("spin" in part or "sweep" in part or bind is not None):
        raise vol.Invalid("a filament reel (reel) neither turns (spin, sweep) nor is bound (bind)", path=["reel"])
    if part.get("rim") and "reel" not in part:
        raise vol.Invalid("a spool's side (rim) names its slot (reel)", path=["rim"])
    if bind is None:
        return part
    if "spin" in part:
        raise vol.Invalid("a part either turns with the item's fan (spin) or is bound to a slot (bind)", path=["bind"])
    kind = bind["kind"]
    if kind == "travel":
        if ("run" in bind) == ("path" in bind):
            raise vol.Invalid(
                'a travelling part ("travel") says where it goes: a straight run or a path, one of them',
                path=["bind", "run"],
            )
        if "hinge" in bind and ("fold" not in bind or bind["hinge"] not in ("back", "left", "right")):
            raise vol.Invalid(
                'a travelling part folds about its "back", "left" or "right" edge, with a fold',
                path=["bind", "hinge"],
            )
        if "amount" in bind:
            raise vol.Invalid("a travelling part goes as far as its run says (no amount)", path=["bind", "amount"])
    elif "run" in bind or "fold" in bind or "path" in bind:
        raise vol.Invalid('only a travelling part ("travel") has a run, a path and a fold', path=["bind"])
    elif "hinge" in bind and kind != "open":
        raise vol.Invalid('only a part that opens ("open") has a hinge', path=["bind", "hinge"])
    if "axis" in bind and kind not in ("spin", "tilt"):
        raise vol.Invalid('only a part that turns ("spin") or tilts ("tilt") has an axis', path=["bind", "axis"])
    if kind == "tilt" and bind.get("axis", "x") not in ("x", "z"):
        raise vol.Invalid('a part tilts about "x" or "z"', path=["bind", "axis"])
    if "to" in bind and kind != "slide":
        raise vol.Invalid('only a part that slides ("slide") goes to a side', path=["bind", "to"])
    if "flicker" in bind and kind != "glow":
        raise vol.Invalid('only a part that glows ("glow") flickers', path=["bind", "flicker"])
    if kind == "slide" and bind.get("amount", 0) > 1:
        raise vol.Invalid(
            "a drawer slides out at most the item's depth, a sliding door at most its width (amount up to 1)",
            path=["bind", "amount"],
        )
    return part


PART_SCHEMA = vol.All(_PART_FIELDS, _shape_fields, _bind_fields)

# Plan symbol in the same fractions (optional: without it the parts are drawn from above).
SYMBOL_SCHEMA = vol.Any(
    vol.Schema(
        {
            vol.Required("shape"): "rect",
            "x": _FRACTION,
            "z": _FRACTION,
            "w": _SPAN,
            "d": _SPAN,
            vol.Optional("fill", default=False): bool,
        }
    ),
    vol.Schema({vol.Required("shape"): "circle", "x": _FRACTION, "z": _FRACTION, "r": _SPAN}),
    vol.Schema({vol.Required("shape"): "line", "x1": _FRACTION, "z1": _FRACTION, "x2": _FRACTION, "z2": _FRACTION}),
)

# A rack frame (#112): an empty 19" or 10" rack that rack-mount gear is fitted into later (docs/packs.md, "Racks").
# The item's parts draw the frame; the spec says where its U positions are. frontend/src/rack-frame.ts reads the same
# spec with the same rules (a test compares these lists).
RACK_FORMS = ["frame2", "frame4", "cabinet", "wall_frame", "wall_cabinet"]
RACK_WALL_FORMS = ["wall_frame", "wall_cabinet"]
RACK_CABINET_FORMS = ["cabinet", "wall_cabinet"]
RACK_DOORS = ["none", "glass", "mesh", "solid"]
RACK_WIDTHS = [19, 10]
# 1U in metres, and the width across a panel's mounting ears by rack width (19" = 482.6 mm, 10" = 254 mm)
RACK_UNIT = 0.04445
RACK_PANEL_WIDTH = {19: 0.4826, 10: 0.254}
RACK_MAX_U = 60
RACK_START_U_RANGE = (1, 100)
RACK_MOUNT_DEPTH_RANGE = (0.05, 1.5)
RACK_BOTTOM_RANGE = (0, 2)
# measures may round to the millimetre (racks.py too)
RACK_SLACK = 0.001


def _whole(value: Any) -> int:
    """A whole number (not true or false, which Python counts as numbers)."""
    if isinstance(value, bool) or not isinstance(value, int):
        raise vol.Invalid("expected a whole number")
    return value


RACK_FRAME_SCHEMA = vol.Schema(
    {
        # height in rack units
        vol.Required("u"): vol.All(_whole, vol.Range(min=1, max=RACK_MAX_U)),
        # 2-post, 4-post open frame, 4-post cabinet, wall-mounted frame, wall-mounted cabinet (NetBox's form factors)
        vol.Required("form"): vol.In(RACK_FORMS),
        # 19 or 10 inch (default 19)
        vol.Optional("width"): vol.All(_whole, vol.In(RACK_WIDTHS)),
        # a cabinet's front door (default none)
        vol.Optional("door"): vol.In(RACK_DOORS),
        # the number of the lowest U (default 1), and whether the numbers run from the top down (default false)
        vol.Optional("start_u"): vol.All(_whole, vol.Range(min=RACK_START_U_RANGE[0], max=RACK_START_U_RANGE[1])),
        vol.Optional("desc"): bool,
        # metres from the front rails to the rear ones: the deepest gear that fits (default: from the item's depth)
        vol.Optional("mount_depth"): _range(RACK_MOUNT_DEPTH_RANGE),
        # metres from the item's bottom to the bottom of its lowest U (default: the U space centred in the height)
        vol.Optional("bottom"): _range(RACK_BOTTOM_RANGE),
    }
)


# Rack-mount gear (#113): an item that fits into a rack's U positions. frontend/src/rack.ts reads the same spec (a test
# compares these lists). Half / third width, the rear face and 0U side-lane gear are placed from #114 on.
RACK_GEAR_WIDTHS = ["full", "half", "third"]
RACK_GEAR_DEPTHS = ["half", "full"]

# an item's estimated watts (#114), at most this
MAX_WATTS = 100000


def _watts(value: Any) -> float:
    """A number of watts (not true or false, which Python counts as numbers)."""
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        raise vol.Invalid("expected a number of watts")
    return value


RACK_GEAR_SCHEMA = vol.Schema(
    {
        # height in rack units (0 = a vertical PDU in the side lane)
        vol.Required("u"): vol.All(_whole, vol.Range(min=0, max=RACK_MAX_U)),
        # how much of the rack's width it takes (default full)
        vol.Optional("width"): vol.In(RACK_GEAR_WIDTHS),
        # half depth sits on the front rails, full depth blocks the rear face too (default half)
        vol.Optional("depth"): vol.In(RACK_GEAR_DEPTHS),
        # the rack standard it is made for: 19 or 10 inch (default 19)
        vol.Optional("inch"): vol.All(_whole, vol.In(RACK_WIDTHS)),
        # a shelf: loose gear stands on its top (#114)
        vol.Optional("shelf"): bool,
    }
)


def _shelf_has_room(gear: dict[str, Any]) -> dict[str, Any]:
    """A shelf takes at least 1U (loose gear stands in its U space)."""
    if gear.get("shelf") and gear["u"] < 1:
        raise vol.Invalid("a shelf takes at least 1U", path=["shelf"])
    return gear


def _rack_fits(item: dict[str, Any]) -> dict[str, Any]:
    """A rack frame fits its item: its panels across the width, its U space in the height, its mounting depth in the
    depth; wall racks hang on a wall, the others stand; only cabinets have a door."""
    frame = item.get("rack_frame")
    if frame is None:
        return item
    width, depth, height = item["size"]
    form = frame["form"]
    if RACK_PANEL_WIDTH[frame.get("width", 19)] > width + RACK_SLACK:
        raise vol.Invalid("the rack's panels are wider than the item", path=["rack_frame", "width"])
    if frame.get("mount_depth", 0) > depth + RACK_SLACK:
        raise vol.Invalid("the mounting depth is deeper than the item", path=["rack_frame", "mount_depth"])
    space = frame["u"] * RACK_UNIT
    bottom = frame.get("bottom", max(0.0, (height - space) / 2))
    if bottom + space > height + RACK_SLACK:
        raise vol.Invalid(f"{frame['u']}U do not fit in the item's height", path=["rack_frame", "u"])
    mount = item.get("mount", "floor")
    if (form in RACK_WALL_FORMS) != (mount == "wall") or mount == "ceiling":
        raise vol.Invalid('a wall rack has "mount": "wall", any other stands on the floor or a desk', path=["mount"])
    if frame.get("door", "none") != "none" and form not in RACK_CABINET_FORMS:
        raise vol.Invalid("only a cabinet has a door", path=["rack_frame", "door"])
    return item


def _kit_params(params: dict[str, Any]) -> dict[str, Any]:
    """A kit's parameters: plain JSON (names to numbers, text, true / false or lists of them), small."""
    try:
        text = json.dumps(params, separators=(",", ":"), allow_nan=False)
    except (TypeError, ValueError) as err:
        raise vol.Invalid(f"a kit's parameters are plain JSON: {err}") from err
    if len(text) > MAX_KIT_PARAMS:
        raise vol.Invalid(f"a kit's parameters take at most {MAX_KIT_PARAMS} characters")
    return params


def _kit_fits(item: dict[str, Any]) -> dict[str, Any]:
    """An item drawn by hand has at most MAX_PARTS parts and MAX_SYMBOLS plan symbols; a kit item (#595) more."""
    if "kit" in item:
        return item
    if len(item["parts"]) > MAX_PARTS:
        raise vol.Invalid(f"at most {MAX_PARTS} parts (a kit item: {MAX_KIT_PARTS})", path=["parts"])
    if len(item.get("symbol", [])) > MAX_SYMBOLS:
        raise vol.Invalid(f"at most {MAX_SYMBOLS} plan symbols", path=["symbol"])
    return item


_ITEM_FIELDS = vol.Schema(
    {
        vol.Required("id"): _ID,
        # names by language ("de", "en", …); "en" or the first one is the fallback
        vol.Required("name"): vol.All({vol.All(str, vol.Length(min=2, max=5)): _TEXT}, vol.Length(min=1, max=10)),
        vol.Required("size"): vol.All([_METRES], vol.Length(min=3, max=3)),
        vol.Optional("electric", default=False): bool,
        # where it stands: on the floor, on the furniture below it, on a wall (bottom at wall_y) or
        # hanging from the ceiling
        vol.Optional("mount", default="floor"): vol.In(MOUNTS),
        vol.Optional("wall_y", default=1.0): _range(WALL_Y_RANGE),
        # its top carries other items (like a table or a worktop)
        vol.Optional("surface", default=False): bool,
        # a vehicle: offered for parking spots
        vol.Optional("vehicle", default=False): bool,
        # the item's own colour for a role (#404): what its parts in that role show while the placed item has no
        # colour of its own for it (a car's paint in this colourway)
        vol.Optional("colors"): vol.All({vol.In(COLOUR_ROLES): vol.Match(r"^#[0-9a-fA-F]{6}$")}, vol.Length(min=1)),
        # what its part in a role is called (#411): the item panel names that colour row so ("Paint", "Legs")
        vol.Optional("role_names"): vol.All({vol.In(COLOUR_ROLES): vol.In(PART_NAMES)}, vol.Length(min=1)),
        # stairs: when it reaches the floor above, it cuts a stairwell opening into that floor
        vol.Optional("hole", default=False): bool,
        # a lamp: how its light spreads (like the built-in lamp of that kind)
        vol.Optional("light"): vol.In(LIGHTS),
        # (a kit item may have more of both: _kit_fits)
        vol.Required("parts"): vol.All([PART_SCHEMA], vol.Length(min=1, max=MAX_KIT_PARTS)),
        vol.Optional("symbol"): vol.All([SYMBOL_SCHEMA], vol.Length(max=MAX_KIT_SYMBOLS)),
        # stairs: the opening they cut into the floor above (#596), convex outlines in fractions of width and depth
        # (x, z); without it the parts seen from above are cut
        vol.Optional("opening"): vol.All(
            [vol.All([vol.All([_FRACTION], vol.Length(min=2, max=2))], vol.Length(min=3, max=MAX_OPENING_POINTS))],
            vol.Length(min=1, max=MAX_OPENINGS),
        ),
        # a kit item (#595): the kit it was built with and that kit's parameters, so the Kits page opens it again;
        # the parts are what the kit made of them, so the plan draws it without the kit
        vol.Optional("kit"): vol.Schema(
            {
                vol.Required("id"): _ID,
                vol.Required("params"): vol.All(dict, _kit_params),
            }
        ),
        # the library (since 1.23): what the item is, the rooms it is made for, words that find it, and
        # variants of one thing (a table in three lengths) as a family with the variant's name by language
        vol.Optional("group"): _ID,
        vol.Optional("room"): vol.All([_ID], vol.Length(max=MAX_ROOMS)),
        vol.Optional("tags"): vol.All([vol.All(str, vol.Length(min=1, max=MAX_TAG_LENGTH))], vol.Length(max=MAX_TAGS)),
        vol.Optional("family"): _ID,
        vol.Optional("variant"): vol.All({vol.All(str, vol.Length(min=2, max=5)): _TEXT}, vol.Length(min=1, max=10)),
        # the IKEA product name ("KALLAX"): the library finds the item by it as well as by its readable name
        vol.Optional("ikea"): vol.All(str, vol.Length(min=1, max=40)),
        # an empty rack that gear can be fitted into (#112)
        vol.Optional("rack_frame"): RACK_FRAME_SCHEMA,
        # rack-mount gear that fits into a rack (#113)
        vol.Optional("rack"): vol.All(RACK_GEAR_SCHEMA, _shelf_has_room),
        # its estimated typical power draw: a rack's total adds up its gear's (#114)
        vol.Optional("watts"): vol.All(_watts, vol.Range(min=0, max=MAX_WATTS)),
        # an own 3D model (#633, the household's own items only): the uploaded file the item is drawn from, its up axis
        # (a Z-up file stands up), a turn about the upright, "file" keeps the file's own origin (default: the middle of
        # the model on the floor), the file's units and size in them (after the up fix and turn, for the editor) and its
        # triangle count; the parts stand in for it where the model is not drawn (a 2D plan); `light` (#651) is a
        # second file, its light version for the Tablet quality; `colors` "file" (#652) draws it in the file's
        # colours in every look (absent: in the look's item colours)
        vol.Optional("model"): vol.Schema(
            {
                vol.Required("file"): vol.All(str, vol.Match(MODEL_FILE)),
                vol.Optional("up"): vol.In(["y", "z"]),
                vol.Optional("turn"): vol.All(_whole, vol.In(MODEL_TURNS)),
                vol.Optional("origin"): vol.In(["file"]),
                vol.Optional("units"): vol.In(MODEL_UNITS),
                vol.Optional("box"): vol.All(
                    [vol.All(vol.Coerce(float), vol.Range(min=0, max=100000))], vol.Length(min=3, max=3)
                ),
                vol.Optional("triangles"): vol.All(_whole, vol.Range(min=0, max=10_000_000)),
                vol.Optional("name"): vol.All(str, vol.Length(max=120)),
                vol.Optional("colors"): vol.In(["file"]),
                vol.Optional("light"): vol.Schema(
                    {
                        vol.Required("file"): vol.All(str, vol.Match(MODEL_FILE)),
                        vol.Optional("triangles"): vol.All(_whole, vol.Range(min=0, max=10_000_000)),
                    }
                ),
            }
        ),
        # the slots its live parts are bound to (#466): the item panel links an entity to each; a slot's kind names
        # it and says which entities fit, unless it has a name and domains of its own
        vol.Optional("slots"): vol.All(
            [
                vol.Schema(
                    {
                        vol.Required("id"): vol.All(str, vol.Match(SLOT_ID)),
                        vol.Optional("kind"): vol.In(SLOT_KINDS),
                        vol.Optional("name"): vol.All(
                            {vol.All(str, vol.Length(min=2, max=5)): _TEXT}, vol.Length(min=1, max=10)
                        ),
                        vol.Optional("domains"): vol.All(
                            [vol.All(str, vol.Match(r"^[a-z_]{2,30}$"))], vol.Length(min=1, max=8)
                        ),
                    }
                )
            ],
            vol.Length(min=1, max=MAX_SLOTS),
        ),
    }
)


def _slots_fit(item: dict[str, Any]) -> dict[str, Any]:
    """Every bound part names a slot of its item, every slot is named (by its kind or a name) and used, once each."""
    slots = item.get("slots", [])
    ids = [slot["id"] for slot in slots]
    if len(set(ids)) != len(ids):
        raise vol.Invalid("each slot id once", path=["slots"])
    for slot in slots:
        if "kind" not in slot and "name" not in slot:
            raise vol.Invalid(f"slot {slot['id']} needs a kind or a name", path=["slots"])
    used = {part["bind"]["slot"] for part in item["parts"] if "bind" in part}
    for missing in sorted(used - set(ids)):
        raise vol.Invalid(f"a part is bound to slot {missing!r}, which the item's slots do not list", path=["parts"])
    for unused in sorted(set(ids) - used):
        raise vol.Invalid(f"slot {unused!r} has no part bound to it", path=["slots"])
    return item


def _nodes_need_model(item: dict[str, Any]) -> dict[str, Any]:
    """A part stands for a node of a model (#633) only in an item that has one."""
    if "model" not in item and any("node" in part for part in item["parts"]):
        raise vol.Invalid("a part names a node of a model, but the item has no model", path=["parts"])
    return item


ITEM_SCHEMA = vol.All(_ITEM_FIELDS, _rack_fits, _slots_fit, _kit_fits, _nodes_need_model)


class PackError(Exception):
    """A pack that cannot be imported; `code` says why, `detail` names the file and the fault."""

    def __init__(self, code: str, detail: str = "") -> None:
        """Keep the reason. The detail may quote the pack: half a character in it (#720) could not be sent as JSON."""
        detail = detail.encode("utf-8", "replace").decode()
        super().__init__(f"{code}: {detail}" if detail else code)
        self.code = code
        self.detail = detail


def _newer_field(err: Any) -> bool:
    """A field this version does not know yet on a part or a slot (#466: a part field of a newer pack release)."""
    path = [str(p) for p in getattr(err, "path", None) or []]
    if not ({"parts", "slots"} & set(path)):
        return False
    return getattr(err, "code", None) in ("extra_key", "extra_keys_not_allowed") or "extra keys not allowed" in str(err)


def _unknown_value(err: vol.Invalid) -> bool:
    """Whether a value outside a known list failed: voluptuous says so in its message; Probatio, which checks
    schemas since Home Assistant 2026.9, gives it the code "not_in_list" (pointed out by hohoanganh). A field of a part
    or a slot this version does not know counts the same (#466); an unknown item or pack field stays an error."""
    found = getattr(err, "errors", None) or [err]
    return any(
        getattr(e, "code", None) == "not_in_list" or "value must be one of" in str(e) or _newer_field(e) for e in found
    )


def _check(schema: vol.Schema | vol.All, path: str, data: Any) -> dict[str, Any]:
    """Data against a schema; raises PackError naming the file (a value this version does not know yet, as a
    newer pack may use, asks for an update)."""
    try:
        return schema(data)
    except vol.Invalid as err:
        code = "needs_update" if _unknown_value(err) else "invalid_content"
        raise PackError(code, f"{path}: {err}" if path else str(err)) from err
    except OverflowError as err:
        # a whole number too large for a float (#720; Probatio, since Home Assistant 2026.9, says so itself)
        raise PackError(
            "invalid_content", f"{path}: a number is too large" if path else "a number is too large"
        ) from err


# ---------------------------------------------------------------------------- stricter rules for new packs (#720)

# ITEM_SCHEMA and the pack schemas also read what is kept already: a plan's copy of an item (recipes.py drops one that
# does not check, which would turn placed furniture into a plain box) and a backup. A rule added later is therefore no
# part of them: it is one of the checks below, which run only on what comes in now (an import, an install, an update).
# `stored=True` leaves them out, for a pack that was installed before.

# what a plan symbol of each shape needs to be drawn
SYMBOL_FIELDS = {"rect": ("x", "z", "w", "d"), "circle": ("x", "z", "r"), "line": ("x1", "z1", "x2", "z2")}
# characters nobody sees: control characters, blanks without a width, characters that turn the reading direction
# around, private and broken ones. A name with one looks like another name
_HIDDEN = re.compile(
    "[\x00-\x1f\x7f-\x9f\xad\u061c\u115f\u1160\u180e\u200b\u200e\u200f\u2028-\u202e\u2060-\u206f\u3164"
    "\ud800-\uf8ff\ufeff\uffa0\ufff0-\ufffb\ufffe\uffff\U000e0000-\U0010ffff]"
)
# what a longer text (a description, a text of a language pack) may hold of them: a new line, a tab, a soft hyphen and
# the direction marks of a language written from right to left
_IN_TEXTS = "\n\r\t\xad\u200e\u200f"
# the flags of England, Scotland and Wales: a black flag and letters nobody sees
_FLAG = re.compile("\U0001f3f4[\U000e0020-\U000e007e]+\U000e007f")
_JOINER = re.compile("[\u200c\u200d]")


def _joins(character: str) -> bool:
    """Whether a joiner may stand next to a character: a letter or a sign on one of a script that joins, an emoji."""
    return not character.isascii() and unicodedata.category(character)[0] in "LMS"


def _hidden_in(text: str, allowed: str = "") -> str | None:
    """The first character of a text that nobody sees, as "U+202E", or None. A joiner is fine where it joins."""
    if text.isascii() and text.isprintable():
        return None
    text = _FLAG.sub("", text)
    for found in _HIDDEN.finditer(text):
        if found[0] not in allowed:
            return f"U+{ord(found[0]):04X}"
    for found in _JOINER.finditer(text):
        before, after = text[: found.start()][-1:], text[found.end() :][:1]
        if not (before and _joins(before) and (_joins(after) if after else unicodedata.category(before) == "Mn")):
            return f"U+{ord(found[0]):04X}"
    return None


def no_hidden(path: str, data: Any, allowed: str = "") -> Any:
    """The checked JSON itself, or PackError when a text or a field name in it holds a character nobody sees."""
    if isinstance(data, str):
        if (found := _hidden_in(data, allowed)) is not None:
            raise PackError("invalid_content", f"{path}: a text holds a character nobody sees ({found})")
    elif isinstance(data, dict):
        for key, value in data.items():
            no_hidden(path, key)
            no_hidden(path, value, allowed)
    elif isinstance(data, list):
        for value in data:
            no_hidden(path, value, allowed)
    return data


def _new_kit_and_symbol(path: str, item: dict[str, Any]) -> dict[str, Any]:
    """An item that comes in now: only a kit Home 3D has lifts the limit of parts, and a plan symbol says where it is
    and how large."""
    if "kit" in item and item["kit"]["id"] not in KIT_IDS:
        # maybe one of a newer Home 3D
        raise PackError("needs_update", f'{path}: there is no kit "{item["kit"]["id"]}"')
    for number, shape in enumerate(item.get("symbol", []), 1):
        if missing := [field for field in SYMBOL_FIELDS[shape["shape"]] if field not in shape]:
            raise PackError(
                "invalid_content", f"{path}: plan symbol {number} ({shape['shape']}) has no {', '.join(missing)}"
            )
    return item


def _new_item(path: str, item: dict[str, Any]) -> dict[str, Any]:
    """An item of a pack that comes in now, after ITEM_SCHEMA."""
    try:
        return no_hidden(path, _new_kit_and_symbol(path, item))
    except RecursionError as err:
        raise PackError("invalid_content", f"{path}: nested too deeply") from err


# ---------------------------------------------------------------------------- pack format v2: a folder

# the pack the household's own items (#13) are offered as; no imported pack may take this id
CUSTOM_PACK_ID = "household.custom"
PACK_FORMAT_V2 = "home3d-pack"
PACK_VERSION_V2 = 2
PACK_FILE = "pack.json"
# limits of a pack folder: items, characters per file and in all (one websocket message carries the folder)
MAX_ITEMS = 1000
MAX_FILE_SIZE = 50_000
MAX_FOLDER_SIZE = 3_000_000
# Home Assistant takes a websocket message of at most 4 MiB (aiohttp's default); a larger one drops the connection
MAX_MESSAGE_BYTES = 4 * 1024 * 1024
# the data files as a folder import sends them (#375): their JSON in UTF-8 bytes, with room left in the message for
# the rest of it. A folder within this fits in one message however it was installed (files or GitHub), so it also
# round-trips: an installed pack can always be imported again as a folder.
MAX_FOLDER_BYTES = 3_800_000
# an item file: lower-case names, at most three folders deep ("seating/chairs/stool.json")
_ITEM_PATH = re.compile(r"^(?:[a-z0-9][a-z0-9_-]{0,39}/){0,3}[a-z0-9][a-z0-9_.-]{0,39}\.json$")
# a readme and the licence text may come along; they are not read
_DOC_PATH = re.compile(r"^(?:README|LICEN[CS]E|COPYING|CHANGELOG)(?:\.(?:md|txt))?$", re.IGNORECASE)
# packs are data only: no links in any text
_LINK = re.compile(r"\b(?:https?|ftp|file|data|javascript|mailto):|\bwww\.", re.IGNORECASE)

# ---------------------------------------------------------------------------- language packs (#196)

# A language pack is a pack folder whose pack.json says "kind": "language" and names the "language"; next to it, one
# strings.json holds that language's texts: an object of text key -> text. A key the pack lacks shows in English.
PACK_KINDS = ["furniture", "language", "style"]
LANGUAGE_KIND = "language"
# a base language code; the Traditional script of a language has texts of its own ("zh-hant", #649)
LANGUAGE_CODE = r"^[a-z]{2,3}(-hant)?$"
STRINGS_FILE = "strings.json"
# a language's texts are many short strings in one file: it may be larger than an item file
MAX_STRINGS_SIZE = 400_000
MAX_STRINGS = 10_000
MAX_STRING_LENGTH = 2_000
_STRING_KEY = re.compile(r"^[a-z][a-z0-9_]{0,79}$")
# a text may not hold a web address ("https://…" with nothing after it, as a hint for a field, is no address)
_TEXT_LINK = re.compile(r"\b(?:https?|ftp)://[\w-]|\b(?:javascript|data|file|mailto):\S|\bwww\.[\w-]", re.IGNORECASE)


def is_language_pack(pack: dict[str, Any]) -> bool:
    """Whether a checked pack holds a language's texts (#196) rather than furniture."""
    return pack.get("kind") == LANGUAGE_KIND


def verify_strings(path: str, text: str, *, stored: bool = False) -> dict[str, str]:
    """The checked texts of a language pack's strings.json; raises PackError naming the key and the fault."""
    data = _parse(path, text)
    if not isinstance(data, dict) or not data:
        raise PackError("invalid_content", f"{path}: an object of text key -> text, with at least one text")
    if len(data) > MAX_STRINGS:
        raise PackError("too_many_items", f"{path}: {len(data)} texts, at most {MAX_STRINGS}")
    for key, value in data.items():
        if not _STRING_KEY.match(key):
            raise PackError("invalid_content", f'{path}: "{key[:60]}" is not a text key (lower case, digits and _)')
        if not isinstance(value, str) or not value or len(value) > MAX_STRING_LENGTH:
            raise PackError("invalid_content", f"{path}: {key} must be a text of 1 to {MAX_STRING_LENGTH} characters")
        if _TEXT_LINK.search(value):
            raise PackError("not_data", f"{path}: {key}: links are not allowed ({value[:60]})")
        if not stored:
            no_hidden(f"{path}: {key}", {key: value}, _IN_TEXTS)
    return data


def _verify_language(pack: dict[str, Any], files: dict[str, str], stored: bool) -> dict[str, Any]:
    """A language pack's payload: pack.json with "language", and strings.json as its only other file."""
    if "language" not in pack:
        raise PackError("invalid_content", f'{PACK_FILE}: a language pack names its "language", e.g. "de"')
    others = sorted(path for path in files if path not in (PACK_FILE, STRINGS_FILE))
    if others:
        raise PackError("not_data", f"{others[0]}: a language pack holds only {PACK_FILE} and {STRINGS_FILE}")
    if STRINGS_FILE not in files:
        raise PackError("invalid_content", f"a language pack needs {STRINGS_FILE}")
    strings = verify_strings(STRINGS_FILE, files[STRINGS_FILE], stored=stored)
    return {**pack, "features": [], "items": [], "strings": strings}


def strings_hash(strings: dict[str, str]) -> str:
    """A fingerprint of a language's texts: "sha256:" and the hash of their JSON with sorted keys."""
    text = json.dumps(strings, sort_keys=True, separators=(",", ":"), ensure_ascii=False)
    return "sha256:" + hashlib.sha256(text.encode()).hexdigest()


# the texts only Home 3D's own packs may word (#784): the questions before something is unlocked, opened, deleted or
# installed, the warnings, what a lock, an alarm or a garage door says. They are left out of any other language pack,
# so the bundled translation or the English shows. A frontend test makes sure that a new text of this kind is listed.
# Read once, when the integration is loaded
PROTECTED_TEXTS_FILE = Path(__file__).parent / "protected_texts.json"
PROTECTED_TEXTS = frozenset(json.loads(PROTECTED_TEXTS_FILE.read_text(encoding="utf-8"))["keys"])


def left_out_texts(pack: dict[str, Any], origin: Any) -> list[str]:
    """The texts of a language pack that are not used (#784): the protected ones, unless the pack ships with Home 3D
    or comes from its own account (`origin`: where it was installed from, None for files)."""
    if not is_language_pack(pack) or pack.get("bundled") or is_official(origin):
        return []
    return sorted(PROTECTED_TEXTS & pack.get("strings", {}).keys())


def used_texts(pack: dict[str, Any], origin: Any) -> dict[str, str]:
    """The texts of a language pack that Home 3D shows (see left_out_texts)."""
    strings: dict[str, str] = pack.get("strings", {})
    unused = set(left_out_texts(pack, origin))
    return {key: text for key, text in strings.items() if key not in unused} if unused else strings


def language_of(packs: list[dict[str, Any]], language: str) -> tuple[dict[str, str], list[str]]:
    """The texts the offered packs have for a language, and the ids of the packs they came from. Several packs for
    one language add up: a key in a later pack (an installed one comes after the bundled ones) wins, but a pack of
    somebody else words no protected text."""
    strings: dict[str, str] = {}
    ids: list[str] = []
    for pack in packs:
        if is_language_pack(pack) and pack.get("language") == language:
            strings.update(used_texts(pack, (pack.get("source") or {}).get("origin")))
            ids.append(pack["id"])
    return strings, ids


_PLACEHOLDER = re.compile(r"\{(\w+)\}")


def placeholder_faults(strings: dict[str, str], bundled: list[dict[str, Any]]) -> list[str]:
    """The keys of a language pack's texts whose placeholders ("{name}") are not those of the text (#720): one that is
    missing leaves out what the text is about, one too many shows as it is. They are compared with the languages that
    come with Home 3D, which have those of the English text (a frontend test holds them to it): the English texts are
    in the page only. A key those do not have is not compared."""
    known = [pack["strings"] for pack in bundled if is_language_pack(pack)]
    faults: list[str] = []
    for key, text in strings.items():
        ours = next((texts[key] for texts in known if key in texts), None)
        if ours is not None and set(_PLACEHOLDER.findall(text)) != set(_PLACEHOLDER.findall(ours)):
            faults.append(key)
    return sorted(faults)


# ---------------------------------------------------------------------------- style packs (#783)

# A style pack is a pack folder whose pack.json says "kind": "style"; next to it, one styles.json holds the styles, as
# {"styles": [...]}. A style is a closed list of values, the ones an own style has (frontend/src/looks.ts,
# cleanOwnStyle, whose ranges these are; a frontend test compares them): no CSS, no pictures, no fonts.
STYLE_KIND = "style"
STYLES_FILE = "styles.json"
MAX_STYLES = 40
MAX_STYLE_NAMES = 10
STYLE_BASES = ["neon", "day", "blueprint", "realistic"]
# a chosen style is kept as "<pack id>/<style id>@<base>" (the base is what shows when the pack is gone), and a plan
# keeps at most 64 characters of it, also in the versions before this one
MAX_STYLE_REF = 54
# the ids and the words of Home 3D's own styles, those that come with it and those that are packs now (#791), and the
# other choices of a style menu (looks.ts, a test compares them): "set the style to cozy" must never mean a pack of
# somebody else. Home 3D's own packs may use them
STYLE_NAMES = (
    *("neon", "standard", "blueprint", "high contrast", "contrast", "day", "light", "focus", "night", "dark"),
    *("synthwave", "synth", "retro", "party", "realistic", "real", "photo", "cozy", "cosy", "homely", "evening"),
    *("cozy evening", "cosy evening", "homely evening", "winter", "winter evening", "christmas", "model"),
    *("architectural model", "architect", "white", "pastel", "colourful", "colorful", "kids", "warm", "wood", "paper"),
    *("wood and paper", "auto", "theme", "house", "reset"),
)
# the least contrast of a palette (WCAG's ratio), so that something can be seen: the lines against the dark or the
# light surfaces, those two against each other, and the lines against both background colours. The lowest of the
# built-in palettes are 1.9, 1.36 and 1.88
STYLE_CONTRAST = {"line": 1.5, "faces": 1.2, "background": 1.3}


def _amount(low: float, high: float) -> vol.All:
    """A number (no text, not true or false) from `low` to `high`."""
    return vol.All(_watts, vol.Range(min=low, max=high))


_HEX = vol.All(str, vol.Match(r"^#[0-9a-fA-F]{6}\Z"))
_STYLE_SCHEMA = vol.Schema(
    {
        vol.Required("id"): vol.All(str, vol.Match(r"^[a-z0-9_]{1,30}\Z")),
        # by language, as an item's; the English one, else the first, stands in for a language that is missing
        vol.Required("name"): vol.All(
            {
                vol.All(str, vol.Match(LANGUAGE_CODE)): vol.All(
                    str, vol.Length(min=1, max=40), vol.Match(r"^[^\s<>][^<>]*\Z")
                )
            },
            vol.Length(min=1, max=MAX_STYLE_NAMES),
        ),
        # the classic look underneath
        vol.Required("base"): vol.In(STYLE_BASES),
        vol.Optional("palette"): vol.Schema(
            {
                vol.Required("line"): _HEX,
                vol.Required("dark"): _HEX,
                vol.Required("light"): _HEX,
                vol.Optional("hue"): _amount(0, 1),
                vol.Optional("lift"): _amount(0, 0.6),
                vol.Optional("contrast"): _amount(0.5, 4),
            }
        ),
        vol.Optional("natural"): bool,
        vol.Optional("signal"): bool,
        vol.Optional("shadows"): bool,
        vol.Optional("cutDark"): bool,
        vol.Optional("floors"): _amount(0, 1),
        vol.Optional("sun"): _amount(0, 0.7),
        vol.Optional("ao"): _amount(0, 0.7),
        vol.Optional("dim"): _amount(0, 0.9),
        vol.Optional("bg"): vol.All([_HEX], vol.Length(min=2, max=2)),
    }
)
STYLES_SCHEMA = vol.Schema({vol.Required("styles"): vol.All([_STYLE_SCHEMA], vol.Length(min=1))})


def is_style_pack(pack: dict[str, Any]) -> bool:
    """Whether a checked pack holds styles of the 3D view (#783) rather than furniture."""
    return pack.get("kind") == STYLE_KIND


def holds_items(pack: dict[str, Any]) -> bool:
    """Whether a checked pack holds furniture: only such a pack can be taken in part (#777)."""
    return not is_language_pack(pack) and not is_style_pack(pack)


def style_contrast(one: str, other: str) -> float:
    """The contrast of two colours "#rrggbb" as WCAG counts it: 1 (the same) to 21."""
    light = []
    for colour in (one, other):
        parts = [int(colour[at : at + 2], 16) / 255 for at in (1, 3, 5)]
        r, g, b = (part / 12.92 if part <= 0.04045 else ((part + 0.055) / 1.055) ** 2.4 for part in parts)
        light.append(0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05)
    return max(light) / min(light)


def _new_style_name(where: str, style: dict[str, Any], pack_id: str) -> None:
    """A style that comes in now is not named like one of Home 3D's own, or like Home 3D; raises PackError. Not for the
    packs that may use Home 3D's id prefix (official_only sees to that)."""
    if pack_id.startswith(RESERVED_PREFIX):
        return
    taken = {_skeleton(word) for word in STYLE_NAMES}
    for name in (style["id"], *style["name"].values()):
        if _skeleton(name) in taken:
            raise PackError("style_name_taken", f'{where}: "{name}" is a style of Home 3D')
        if any(_skeleton(word) in _skeleton(name) for word in RESERVED_WORDS):
            raise PackError("reserved_id", f'{where}: "{name}" looks like a name of Home 3D')


def _style_fits(where: str, style: dict[str, Any], pack_id: str) -> None:
    """The rules between the values of a style; raises PackError."""
    if len(f"{pack_id}/{style['id']}") > MAX_STYLE_REF:
        raise PackError(
            "invalid_content", f"{where}: the pack id and the style id have more than {MAX_STYLE_REF} characters"
        )
    if "palette" not in style:
        return
    if style.get("natural"):
        raise PackError("invalid_content", f"{where}: a natural style draws in real colours, it has no palette")
    line, dark, light = (style["palette"][key] for key in ("line", "dark", "light"))
    seen = {
        "line": max(style_contrast(line, dark), style_contrast(line, light)),
        "faces": style_contrast(dark, light),
        "background": min((style_contrast(line, colour) for colour in style.get("bg", [])), default=21),
    }
    for key, least in STYLE_CONTRAST.items():
        if seen[key] < least:
            raise PackError("style_contrast", f"{where}: {key} has a contrast of {seen[key]:.2f}, at least {least}")


def verify_styles(path: str, text: str, pack_id: str, *, stored: bool = False) -> list[dict[str, Any]]:
    """The checked styles of a style pack's styles.json; raises PackError naming the style and the fault."""
    data = no_links(path, _parse(path, text))
    listed = data.get("styles") if isinstance(data, dict) else None
    if isinstance(listed, list) and len(listed) > MAX_STYLES:
        raise PackError("too_many_items", f"{path}: {len(listed)} styles, at most {MAX_STYLES}")
    styles: list[dict[str, Any]] = _check(STYLES_SCHEMA, path, data)["styles"]
    seen: set[str] = set()
    for style in styles:
        if style["id"] in seen:
            raise PackError("invalid_content", f'{path}: the style id "{style["id"]}" is used twice')
        seen.add(style["id"])
        where = f'{path}: "{style["id"]}"'
        _style_fits(where, style, pack_id)
        if not stored:
            _new_style_name(where, style, pack_id)
    return styles if stored else no_hidden(path, styles)


def verify_style(data: Any, pack_id: str) -> dict[str, Any]:
    """One style of a pack on its own, as the pack list shows it; raises PackError."""
    path = "the pack list"
    [style] = _check(STYLES_SCHEMA, path, no_links(path, {"styles": [data]}))["styles"]
    _style_fits(path, style, pack_id)
    _new_style_name(path, style, pack_id)
    checked: dict[str, Any] = no_hidden(path, style)
    return checked


def _verify_style(pack: dict[str, Any], files: dict[str, str], stored: bool) -> dict[str, Any]:
    """A style pack's payload: pack.json, and styles.json as its only other file."""
    others = sorted(path for path in files if path not in (PACK_FILE, STYLES_FILE))
    if others:
        raise PackError("not_data", f"{others[0]}: a style pack holds only {PACK_FILE} and {STYLES_FILE}")
    if STYLES_FILE not in files:
        raise PackError("invalid_content", f"a style pack needs {STYLES_FILE}")
    styles = verify_styles(STYLES_FILE, files[STYLES_FILE], pack["id"], stored=stored)
    return {**pack, "features": [], "items": [], "styles": styles}


def styles_hash(styles: list[dict[str, Any]]) -> str:
    """A fingerprint of a pack's styles, in their order."""
    text = json.dumps(styles, sort_keys=True, separators=(",", ":"), ensure_ascii=False)
    return "sha256:" + hashlib.sha256(text.encode()).hexdigest()


def styles_of(packs: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """The styles of the offered packs, as a page needs them to draw one: by pack, with the pack's id and name."""
    return [{"id": p["id"], "name": p["name"], "styles": p.get("styles", [])} for p in packs if is_style_pack(p)]


# ---------------------------------------------------------------------------- pack.json

# a pack id is "publisher.pack"; an item's full id is "publisher.pack/item_id"
_PACK_ID = vol.All(str, vol.Match(r"^[a-z0-9][a-z0-9_-]{0,29}\.[a-z0-9][a-z0-9_-]{0,29}$"))

PACK_SCHEMA_V2 = vol.Schema(
    {
        vol.Required("format"): PACK_FORMAT_V2,
        vol.Required("version"): PACK_VERSION_V2,
        vol.Required("id"): _PACK_ID,
        vol.Required("name"): _TEXT,
        vol.Required("publisher"): _TEXT,
        # an SPDX licence id ("MIT", "CC-BY-4.0", …); "license" is read as "licence"
        vol.Required("licence"): vol.All(str, vol.Match(r"^[A-Za-z0-9][A-Za-z0-9.+-]{1,39}$")),
        # release number of the pack (a newer release of the same id replaces an installed one)
        vol.Optional("release", default=1): vol.All(int, vol.Range(min=1, max=100000)),
        vol.Optional("description", default=""): vol.All(str, vol.Length(max=400)),
        # one line on what this release changed (#288), shown next to the update; optional
        vol.Optional("release_note"): vol.All(str, vol.Length(max=200), vol.Match(r"^[^\r\n]*$")),
        # what the pack holds: furniture (the default, left out), the texts of one language (#196) or styles (#783)
        vol.Optional("kind"): vol.In(PACK_KINDS),
        # the language a language pack is for: a base language code ("de", "fr", "pt"), lower case, or "zh-hant"
        # (Traditional Chinese, whose texts are not those of "zh"; #649)
        vol.Optional("language"): vol.All(str, vol.Match(LANGUAGE_CODE)),
    }
)


def recipe_hash(item: dict[str, Any]) -> str:
    """A fingerprint of a checked item's recipe: "sha256:" and the hash of its JSON with sorted keys. A plan's copy
    of a recipe (#2) and the installed item have the same hash while the recipe is the same."""
    text = json.dumps(item, sort_keys=True, separators=(",", ":"), ensure_ascii=False)
    return "sha256:" + hashlib.sha256(text.encode()).hexdigest()


# ---------------------------------------------------------------------------- the library's light form (#44)

# An item without what draws it: enough to browse, search, filter and size it. The recipe (its parts and plan symbol)
# comes on demand with `packs/items`; placed items draw from the plan's recipe copies (#2).
RECIPE_FIELDS = ("parts", "symbol")
# values the check fills in for a missing field (the schema's defaults): left out of the index, the frontend reads a
# missing field the same way
_DEFAULTS = {
    str(key): key.default() for key in _ITEM_FIELDS.schema if isinstance(key, vol.Optional) and callable(key.default)
}


def item_index(item: dict[str, Any]) -> dict[str, Any]:
    """An item as the library lists it: every field but its recipe, without the filled-in defaults."""
    return {k: v for k, v in item.items() if k not in RECIPE_FIELDS and not (k in _DEFAULTS and _DEFAULTS[k] == v)}


def pack_hash(pack: dict[str, Any]) -> str:
    """A fingerprint of a pack's items: it changes whenever any recipe does (a browser keeps recipes by it). A
    language pack's is that of its texts, a style pack's that of its styles."""
    if is_language_pack(pack):
        return strings_hash(pack.get("strings", {}))
    if is_style_pack(pack):
        return styles_hash(pack.get("styles", []))
    digest = hashlib.sha256()
    for item in pack.get("items", []):
        digest.update(f"{item['id']}={recipe_hash(item)}\n".encode())
    return "sha256:" + digest.hexdigest()


def library_pack(pack: dict[str, Any], *, whole: bool = False) -> dict[str, Any]:
    """A pack as `packs/list` sends it: its fields, its hash and the index of its items (`whole`: the items with
    their recipes); a style pack's styles are few and small, and come whole. The files it was imported from stay on the
    server (a backup carries them); where it came from (#25) is kept."""
    light = {k: v for k, v in pack.items() if k not in ("items", "source", "strings", CHOSEN)}
    if is_language_pack(pack):
        # the texts come with `languages/get`, for the language a page shows (#196); the list only counts them
        light["texts"] = len(pack.get("strings", {}))
    origin = (pack.get("source") or {}).get("origin")
    if unused := left_out_texts(pack, origin):
        light["left_out"] = len(unused)
    if origin is not None:
        light["source"] = {"origin": origin}
    items = pack.get("items", [])
    return {**light, "hash": pack_hash(pack), "items": items if whole else [item_index(item) for item in items]}


def _parse(path: str, text: str) -> Any:
    """One file of a pack folder as JSON; raises PackError naming the file."""
    try:
        return _no_half(path, text, json.loads(text))
    except ValueError as err:
        raise PackError("invalid_content", f"{path}: not JSON") from err
    except RecursionError as err:
        raise PackError("invalid_content", f"{path}: nested too deeply") from err


# half a character in a JSON text: one of the two escapes of a character past U+FFFF
_HALF = re.compile(r"\\u[dD][89a-fA-F]|[\ud800-\udfff]")


def _no_half(path: str, text: str, data: Any) -> Any:
    """The parsed JSON itself, or PackError when a text in it holds half a character (#720): it can be neither hashed,
    sent nor saved. For a stored pack too: Home Assistant could never save one."""
    if _HALF.search(text):
        try:
            json.dumps(data, ensure_ascii=False).encode()
        except UnicodeEncodeError as err:
            raise PackError("invalid_content", f"{path}: a text holds half a character") from err
    return data


def _link_in(data: Any) -> str | None:
    """The first text with a link in parsed JSON, or None."""
    if isinstance(data, str):
        return data if _LINK.search(data) else None
    values = data.values() if isinstance(data, dict) else data if isinstance(data, list) else []
    for value in values:
        if (found := _link_in(value)) is not None:
            return found
    return None


def no_links(path: str, data: Any) -> Any:
    """The parsed JSON itself, or PackError when any text in it holds a link (a pack is data, nothing is fetched)."""
    try:
        found = _link_in(data)
    except RecursionError as err:
        # no pack nests anywhere near this deep (#47)
        raise PackError("invalid_content", f"{path}: nested too deeply") from err
    if found is not None:
        raise PackError("not_data", f"{path}: links are not allowed ({found[:60]})")
    return data


def verify_pack_file(text: str, *, stored: bool = False) -> dict[str, Any]:
    """The checked pack.json of a folder (`stored`: of a pack that was installed before, see no_hidden)."""
    pack = no_links(PACK_FILE, _parse(PACK_FILE, text))
    if not isinstance(pack, dict) or pack.get("format") != PACK_FORMAT_V2:
        raise PackError("not_a_pack", f'{PACK_FILE}: "format" must be "{PACK_FORMAT_V2}"')
    if "licence" not in pack and "license" in pack:
        pack = {**pack, "licence": pack["license"]}
        del pack["license"]
    if not pack.get("licence"):
        raise PackError("no_licence", f'{PACK_FILE} must name the licence of the pack, e.g. "licence": "MIT"')
    pack = _check(PACK_SCHEMA_V2, PACK_FILE, pack)
    if not stored:
        no_hidden(PACK_FILE, pack["description"], _IN_TEXTS)
        no_hidden(PACK_FILE, {k: v for k, v in pack.items() if k != "description"})
    return pack


def no_model(path: str, item: dict[str, Any]) -> dict[str, Any]:
    """A pack's item, unless it is drawn from an own 3D model (#633): a model stays in the home it was uploaded to,
    packs are data only; raises PackError."""
    if "model" in item:
        raise PackError("not_data", f"{path}: an own 3D model stays in its home; packs hold no models")
    return item


def _item_file(path: str, text: str, stored: bool) -> dict[str, Any]:
    """One checked item file; its name is the item's id ("seating/stool.json" holds "stool")."""
    item = no_model(path, _check(ITEM_SCHEMA, path, no_links(path, _parse(path, text))))
    stem = path.rsplit("/", 1)[-1].removesuffix(".json")
    if item["id"] != stem:
        raise PackError("invalid_content", f'{path}: the item id "{item["id"]}" must match the file name')
    return item if stored else _new_item(path, item)


def verify_item(data: Any, custom: bool = False, *, stored: bool = False) -> dict[str, Any]:
    """One item on its own, as an item file holds it (an item made in the item editor, #13): the same checks as an
    item in a pack folder; `custom`: one of the household's own, which may be drawn from an own model (#633) and is
    named as they like; `stored`: one kept before (a backup). Raises PackError."""
    path = f"{data['id']}.json" if isinstance(data, dict) and isinstance(data.get("id"), str) else "item"
    item = _check(ITEM_SCHEMA, path, no_links(path, data))
    if custom:
        return item if stored else _new_kit_and_symbol(path, item)
    return no_model(path, item if stored else _new_item(path, item))


def data_paths(paths: list[str]) -> list[str]:
    """The paths of a folder's files that are read (pack.json and the items, not the readme or licence text), after
    the checks on names and count; raises PackError. A fetch from GitHub runs it before downloading anything."""
    if PACK_FILE not in paths:
        raise PackError("not_a_pack", f"no {PACK_FILE}")
    kept: list[str] = []
    for path in paths:
        if _DOC_PATH.match(path):
            continue
        if path != PACK_FILE and not _ITEM_PATH.match(path):
            raise PackError("not_data", f"{path}: a pack holds only {PACK_FILE} and item .json files")
        kept.append(path)
    if len(kept) - 1 > MAX_ITEMS:
        raise PackError("too_many_items", f"{len(kept) - 1} items, at most {MAX_ITEMS}")
    return kept


def _data_files(files: dict[str, str]) -> dict[str, str]:
    """The pack.json and item files of a folder, after the checks on names, count and size; raises PackError."""
    kept = {path: files[path] for path in data_paths(list(files))}
    for path, text in kept.items():
        limit = MAX_STRINGS_SIZE if path == STRINGS_FILE else MAX_FILE_SIZE
        if len(text) > limit:
            raise PackError("too_large", f"{path}: {len(text)} characters, at most {limit}")
    total = sum(len(text) for text in kept.values())
    if total > MAX_FOLDER_SIZE:
        raise PackError("too_large", f"the pack: {total} characters, at most {MAX_FOLDER_SIZE}")
    try:
        sent = folder_bytes(kept)
    except UnicodeEncodeError as err:
        # the file itself, not an escape in it (_no_half): from a one-file pack or an import (#753)
        raise PackError("invalid_content", "the pack: a file holds half a character") from err
    if sent > MAX_FOLDER_BYTES:
        raise PackError("too_large", f"the pack: {sent} bytes as sent, at most {MAX_FOLDER_BYTES}")
    return kept


def folder_bytes(files: dict[str, str]) -> int:
    """The size of a folder's files as a folder import sends them: compact JSON, UTF-8 (frontend api.ts measures
    the same way)."""
    return len(json.dumps(files, ensure_ascii=False, separators=(",", ":")).encode())


def verify_folder(files: dict[str, str], *, stored: bool = False) -> dict[str, Any]:
    """Check a pack folder (relative path -> file text) and return the pack with its items; raises PackError.
    `stored`: a pack that was installed before (a backup), without the rules added for new ones (#720).

    The result has the same shape as an old single-file pack (see verify_pack), so everything after the import
    treats both alike."""
    files = _data_files(files)
    pack = verify_pack_file(files[PACK_FILE], stored=stored)
    if is_language_pack(pack):
        return _verify_language(pack, files, stored)
    if "language" in pack:
        raise PackError("invalid_content", f'{PACK_FILE}: "language" belongs to a language pack ("kind": "language")')
    if is_style_pack(pack):
        return _verify_style(pack, files, stored)
    if len(files.get(STRINGS_FILE, "")) > MAX_FILE_SIZE:
        raise PackError("too_large", f"{STRINGS_FILE}: {len(files[STRINGS_FILE])} characters, at most {MAX_FILE_SIZE}")
    items = [_item_file(path, text, stored) for path, text in sorted(files.items()) if path != PACK_FILE]
    if not items:
        raise PackError("invalid_content", "a pack needs at least one item file")
    seen: set[str] = set()
    for item in items:
        if item["id"] in seen:
            raise PackError("invalid_content", f'the item id "{item["id"]}" is used twice')
        seen.add(item["id"])
    return {**pack, "features": [], "items": items}


def read_folder(folder: Path) -> dict[str, str]:
    """Every file of a pack folder on disk (relative path with "/" -> text), leaving out hidden files and folders."""
    files: dict[str, str] = {}
    for path in sorted(folder.rglob("*")):
        rel = path.relative_to(folder)
        if path.is_file() and not any(part.startswith(".") for part in rel.parts):
            files[rel.as_posix()] = path.read_text(encoding="utf-8", errors="replace")
    return files


# ---------------------------------------------------------------------------- packs that ship with Home 3D

# The furniture packs bundled with the integration: one built file per pack (amluto.living.json, ...), read from the
# disk at setup, so they are there on a fresh install without network access. tools/build_bundled.py makes them from
# the folders in packs/ (at the top of the repository).
BUNDLED_DIR = Path(__file__).parent / "bundled_packs"
# the language packs that ship with Home 3D (#196): one folder per language. Only four ship (#791); the others are in
# packs/, like the furniture packs that do not
BUNDLED_LANGUAGES_DIR = Path(__file__).parent / "bundled_languages"


def load_bundled(root: Path = BUNDLED_DIR) -> list[dict[str, Any]]:
    """The bundled furniture packs, marked "bundled". Their items are not checked again: the build checked them and
    wrote what verify_folder() returned, and tests/test_build_bundled.py proves that the files are what it writes. A
    file that cannot be read is logged and left out. (Pack folders next to the files, left by an older version, are
    not read.)"""
    found: list[dict[str, Any]] = []
    for path in sorted(root.glob("*.json"), key=lambda p: p.stem):
        try:
            found.append({**json.loads(path.read_bytes()), "bundled": True})
        except (OSError, ValueError, TypeError) as err:
            _LOGGER.error("Bundled pack %s cannot be read: %s", path.name, err)
    return found


def load_languages(root: Path = BUNDLED_LANGUAGES_DIR) -> list[dict[str, Any]]:
    """The checked bundled language packs, marked "bundled"; a folder that does not check is logged and left out."""
    found: list[dict[str, Any]] = []
    if not root.is_dir():
        return found
    for folder in sorted(p for p in root.iterdir() if (p / PACK_FILE).is_file() and (p / STRINGS_FILE).is_file()):
        try:
            found.append({**verify_folder(read_folder(folder)), "bundled": True})
        except PackError as err:
            _LOGGER.error("Bundled pack %s does not check: %s", folder.name, err)
    return found


def kind_of(pack: dict[str, Any]) -> str:
    """What a pack holds: "furniture" (the default), "language" (#196) or "style" (#783)."""
    return str(pack.get("kind") or "furniture")


def with_bundled(bundled: list[dict[str, Any]], imported: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """All packs to offer: the bundled ones, then the imported ones, one per pack id. When a pack is both bundled
    and imported (a copy imported from files or installed from a GitHub URL), the higher release wins; on a tie the
    imported one. An imported pack of another kind never takes a bundled pack's place (#372: a furniture pack named
    like a bundled language pack, kept from before 1.0.1, must not leave the page in English)."""
    kinds = {p["id"]: kind_of(p) for p in bundled}
    imported = [p for p in imported if kinds.get(p["id"], kind_of(p)) == kind_of(p)]
    release = {p["id"]: p.get("release", 1) for p in imported}
    kept = [p for p in bundled if release.get(p["id"], 0) < p.get("release", 1)]
    shadowed = {p["id"] for p in kept}
    return kept + [p for p in imported if p["id"] not in shadowed]


def is_bundled(bundled: list[dict[str, Any]], pack_id: str) -> bool:
    """Whether a pack id is one of the bundled packs."""
    return any(p["id"] == pack_id for p in bundled)


# ---------------------------------------------------------------------------- some items of a pack (#777)

# A pack is always checked and kept whole. When the household took only some of its items, their ids stand next to it
# under this key; without the key every item is offered. An id stays in the choice when a release drops its item, so a
# roll back brings the item back. A Home 3D from before this does not know the key and offers the whole pack.
CHOSEN = "chosen"
MAX_CHOSEN = 2 * MAX_ITEMS
# the ids of some items of a pack, as a page names them
ITEM_IDS = vol.All([_ID], vol.Length(max=MAX_ITEMS))


def chosen_ids(pack: dict[str, Any]) -> set[str] | None:
    """The items the household took of a pack; None: all of them."""
    chosen = pack.get(CHOSEN)
    return None if chosen is None else set(chosen)


def with_choice(pack: dict[str, Any], chosen: set[str] | None) -> dict[str, Any]:
    """A whole pack with the items the household wants of it (None: all of them)."""
    plain = {k: v for k, v in pack.items() if k != CHOSEN}
    return plain if chosen is None else {**plain, CHOSEN: sorted(chosen)}


def chosen_only(pack: dict[str, Any]) -> dict[str, Any]:
    """The pack as the library offers it: only its chosen items, with `total`, the number of all. The pack itself when
    nothing was chosen. Whatever shows, counts or places items gets this form (FloorplanData.shown)."""
    if (chosen := chosen_ids(pack)) is None:
        return pack
    items = [item for item in pack["items"] if item["id"] in chosen]
    return {**with_choice(pack, None), "items": items, "total": len(pack["items"])}


def checked_choice(entry: dict[str, Any], pack: dict[str, Any]) -> set[str] | None:
    """The choice a backup's entry of a (checked) pack names; None, the whole pack, when it names none that can be
    read."""
    chosen = entry.get(CHOSEN)
    if not holds_items(pack) or not isinstance(chosen, list) or not 0 < len(chosen) <= MAX_CHOSEN:
        return None
    try:
        return {_ID(item_id) for item_id in chosen}
    except vol.Invalid:
        return None


# ---------------------------------------------------------------------------- our own packs (#372)

# Home 3D's own packs use this id prefix and publisher. Only an official source may: the bundled packs, and packs
# installed from the GitHub account that publishes them (the default pack index lists them from there). A file, a
# backup without such an origin or another account can never pass for one of ours.
RESERVED_PREFIX = "amluto."
RESERVED_PUBLISHER = "Amluto Solutions"
OFFICIAL_OWNER = "amluto-solutions"
# compared folded (see _folded)
RESERVED_PUBLISHERS = frozenset({"amlutosolutions", "amluto"})


def _folded(text: Any) -> str:
    """A name without case, spaces, dots, dashes and underscores ("Amluto Solutions" -> "amlutosolutions")."""
    return re.sub(r"[\s._-]+", "", str(text or "")).casefold()


def is_reserved(pack: dict[str, Any]) -> bool:
    """Whether a pack uses the id prefix or the publisher of Home 3D's own packs."""
    pack_id = str(pack.get("id", ""))
    return pack_id.startswith(RESERVED_PREFIX) or _folded(pack.get("publisher")) in RESERVED_PUBLISHERS


# the words that make a publisher or an id look like ours (#720): anywhere in it, or the whole of it
RESERVED_WORDS = ("amluto", "home3d", "homeassistant")
RESERVED_NAMES = ("official", "admin", "moderator", "support", "staff", "security", "system", "household")
# letters and digits drawn like the ones in those words, in the other alphabets a font has
_LOOK_ALIKES = str.maketrans(
    {
        look: letter
        for letter, looks in {
            "a": "\u0430\u03b1\u0251\u1d00",
            "c": "\u0441\u03f2\u1d04",
            "d": "\u0501\u0111\u1d05",
            "e": "\u0435\u03b5\u1d07",
            "h": "\u043d\u04bb\u03b7\u0127\u029c",
            "l": "1i|\u0456\u04cf\u03b9\u0131\u0142\u029f\u026a",
            "m": "\u043c\u03bc\u1d0d",
            "n": "\u0578\u03bd\u0274",
            "o": "0\u043e\u03bf\u00f8\u0585\u1d0f",
            "p": "\u0440\u03c1\u1d18",
            "s": "\u0455\ua731",
            "t": "\u0442\u03c4\u0167\u1d1b",
            "u": "\u03c5\u057d\u1d1c",
            "y": "\u0443\u04af\u028f",
            "3": "\u0437\u0292\u025c",
        }.items()
        for look in looks
    }
)


def _skeleton(text: Any) -> str:
    """What a name looks like: without case, accents, blanks and signs, and with one letter for all that are drawn
    alike ("Am1ut\u043e" -> "amluto")."""
    plain = unicodedata.normalize("NFKD", unicodedata.normalize("NFKC", str(text or "")).casefold())
    return "".join(c for c in plain.translate(_LOOK_ALIKES) if c.isalnum()).replace("rn", "m")


def looks_reserved(pack: dict[str, Any]) -> bool:
    """Whether a pack's publisher, or the publisher's part of its id, looks like Home 3D's own (#720)."""
    names = (_skeleton(pack.get("publisher")), _skeleton(str(pack.get("id", "")).split(".")[0]))
    return any(_skeleton(word) in name for word in RESERVED_WORDS for name in names) or names[0] in {
        _skeleton(word) for word in RESERVED_NAMES
    }


# words around "Home 3D" that name nothing else: with only these, a name claims to be Home 3D itself ("home-3d-packs",
# not "home-3d-printing")
_PLAIN_WORDS = (
    *("the", "real", "original", "official", "team", "group", "project", "app", "hq", "org", "dev", "io", "github"),
    *("pack", "packs", "addon", "addons", "furniture", "items", "library", "store", "shop", "solutions", "support"),
    *("default", "core", "basic", "basics", "starter", "extra", "extras", "plus", "pro", "by", "from", "and"),
)


def _once(text: str) -> str:
    """The text without doubled letters."""
    return re.sub(r"(.)\1+", r"\1", text)


def _one_slip(one: str, other: str) -> bool:
    """Whether two words are the same but for one letter: another, missing, one too many, or two swapped."""
    if len(one) > len(other):
        one, other = other, one
    at = next((i for i, letter in enumerate(one) if letter != other[i]), len(one))
    if len(one) < len(other):
        return len(other) - len(one) == 1 and one[at:] == other[at + 1 :]
    swapped = one[at + 1 : at + 2] + one[at : at + 1] == other[at : at + 2] and one[at + 2 :] == other[at + 2 :]
    return swapped or one[at + 1 :] == other[at + 1 :]


def looks_like_us(name: str) -> bool:
    """Whether the name of an account or a pack looks like Amluto or Home 3D (#749). It makes a question, not a
    refusal, and other names must stay free of it: "homelab3d", "Smart home lights", the Italian "aiuto"."""
    us = _skeleton("amluto")
    words = [w for w in re.split(r"[\W_]+", unicodedata.normalize("NFKC", name)) if w]
    # from the start of a word on: "aml-uto" is one, "team-luto" is not
    if any(form("".join(words[i:])).startswith(us) for i in range(len(words)) for form in (_skeleton, _spelt_once)):
        return True
    plain = [_once(w.casefold().translate({ord("0"): "o", ord("1"): "l"})) for w in words]
    if any(us in _skeleton(w) for w in words) or any(_one_slip(w, us) for w in plain):
        return True
    whole = _skeleton(name)
    around = "|".join(sorted({_skeleton(w) for w in _PLAIN_WORDS}, key=len, reverse=True))
    ours = _skeleton("home3d")
    return re.fullmatch(f"(?:{around})*{ours}(?:{around})*", whole) is not None or (
        ours in whole and _skeleton("official") in whole
    )


def _spelt_once(text: str) -> str:
    return _once(_skeleton(text))


def content_of(pack: dict[str, Any]) -> dict[str, Any]:
    """What an answer says of a checked pack that holds no furniture: its kind, a language pack's (#196) language and
    how many texts it has, how many styles a style pack (#783) has."""
    if is_language_pack(pack):
        return {"kind": LANGUAGE_KIND, "language": pack["language"], "texts": len(pack["strings"])}
    if is_style_pack(pack):
        return {"kind": STYLE_KIND, "styles": len(pack["styles"])}
    return {}


def is_official(origin: Any) -> bool:
    """Whether a pack's origin is an official source: installed from GitHub from Home 3D's own account."""
    return (
        isinstance(origin, dict)
        and origin.get("type") == "github"
        and str(origin.get("owner", "")).casefold() == OFFICIAL_OWNER
    )


def official_only(pack: dict[str, Any], origin: Any, *, stored: bool = False) -> dict[str, Any]:
    """A pack being imported, installed or restored from `origin` (None: files), unless it uses the id prefix or the
    publisher of Home 3D's own packs without coming from an official source; raises PackError("reserved_id"). A name
    that only looks like ours is refused too, except for a pack that was installed before (`stored`, #720)."""
    if (is_reserved(pack) or (not stored and looks_reserved(pack))) and not is_official(origin):
        raise PackError(
            "reserved_id",
            f'{pack["id"]} by {pack.get("publisher")}: the id prefix "{RESERVED_PREFIX}" and the publisher '
            f'"{RESERVED_PUBLISHER}" belong to Home 3D\'s own packs, which install only from '
            f"github.com/{OFFICIAL_OWNER}",
        )
    return pack


# ---------------------------------------------------------------------------- old single-file packs (v1)

PACK_FORMAT = "fp3dpack"
PACK_VERSION = 1
# largest single pack file accepted (characters of JSON)
MAX_PACK_SIZE = 1_000_000

# feature names an old pack may list (kept for pack compatibility; every feature whose code is here is on anyway)
KNOWN_FEATURES = [
    "camera_cockpit",
    "weather",
    "screens",
    "fridge_smart",
    "energy_pro",
    "sound",
    "auto_pro",
    "time_travel",
    "pool",
    "household",
    # fun extras (pets, seasonal decorations)
    "fun_pets",
    "fun_halloween",
    "fun_seasons",
]

# An old pack's payload. Top-level keys this version does not read (the fields of the old signed shop packs) are
# dropped; the items are checked as strictly as in a v2 pack.
PAYLOAD_SCHEMA = vol.Schema(
    {
        vol.Required("format"): PACK_FORMAT,
        vol.Required("version"): PACK_VERSION,
        vol.Required("id"): _ID,
        vol.Required("name"): _TEXT,
        vol.Required("publisher"): _TEXT,
        vol.Optional("release", default=1): vol.All(int, vol.Range(min=1, max=100000)),
        vol.Optional("description", default=""): vol.All(str, vol.Length(max=400)),
        # feature names (compatibility only: they unlock nothing that is not already on)
        vol.Optional("features", default=[]): vol.All([vol.In(KNOWN_FEATURES)], vol.Length(max=10)),
        vol.Required("items"): vol.All([ITEM_SCHEMA], vol.Length(min=0, max=200)),
    },
    extra=vol.REMOVE_EXTRA,
)


def _payload_of(data: Any) -> dict[str, Any] | None:
    """The payload of a parsed old pack file: {"payload": {...}} (anything next to it is ignored) or the payload
    itself; None when it is not an old pack."""
    if not isinstance(data, dict):
        return None
    payload = data["payload"] if isinstance(data.get("payload"), dict) else data
    return payload if payload.get("format") == PACK_FORMAT else None


def validate_payload(payload: Any, *, stored: bool = False) -> dict[str, Any]:
    """Check the content of an old single-file pack; raises PackError."""
    features = payload.get("features") if isinstance(payload, dict) else None
    if isinstance(features, list):
        unknown = [f for f in features if isinstance(f, str) and f not in KNOWN_FEATURES]
        if unknown:
            # a Pro add-on newer than this installation (#218): ask for an update, not a cryptic error
            raise PackError("needs_update", ", ".join(unknown))
    clean = _check(PAYLOAD_SCHEMA, "", payload)
    for item in clean["items"]:
        no_model(item["id"], item if stored else _new_item(item["id"], item))
    if not stored:
        no_hidden("the pack", clean["description"], _IN_TEXTS)
        no_hidden("the pack", [clean["id"], clean["name"], clean["publisher"]])
    ids = [item["id"] for item in clean["items"]]
    if len(ids) != len(set(ids)):
        raise PackError("invalid_content", "item ids must be unique")
    if not ids and not clean["features"]:
        raise PackError("invalid_content", "a pack needs items or features")
    # an old pack declares no licence
    return {**clean, "licence": None}


def verify_pack(text: str) -> dict[str, Any]:
    """Parse an old single-file pack and return its checked payload; raises PackError."""
    if len(text) > MAX_PACK_SIZE:
        raise PackError("too_large", f"{len(text)} characters, at most {MAX_PACK_SIZE}")
    try:
        data = _no_half("the pack", text, json.loads(text))
    except ValueError as err:
        raise PackError("not_a_pack", "not JSON") from err
    except RecursionError as err:
        raise PackError("invalid_content", "nested too deeply") from err
    payload = _payload_of(data)
    if payload is None:
        if isinstance(data, dict) and data.get("format") == PACK_FORMAT_V2:
            raise PackError("not_a_pack", f"this is the {PACK_FILE} of a pack folder: import the whole folder")
        raise PackError("not_a_pack", f'neither a pack folder nor an old pack file (format "{PACK_FORMAT}")')
    return validate_payload(payload)


def parts_of(text: str) -> dict[str, Any]:
    """The source kept with an old pack that verify_pack accepted: its payload with only the fields this version
    reads, so a backup can carry the pack and a restore can check it again."""
    payload = _payload_of(json.loads(text))
    assert payload is not None
    return {key: value for key, value in payload.items() if key in {str(k) for k in PAYLOAD_SCHEMA.schema}}


# ---------------------------------------------------------------------------- the kept source of a pack


def source_of_folder(files: dict[str, str]) -> dict[str, Any]:
    """The source kept with a v2 pack: its data files as they were imported."""
    return {"files": _data_files(files)}


def files_hash(files: dict[str, str]) -> str:
    """A fingerprint of a pack's data files, as the pack list v2 names it (#727): the same on every system (line ends
    do not count) and in every Home 3D version (unlike pack_hash, which covers the values a version fills in)."""
    plain = {path: text.replace("\r\n", "\n") for path, text in source_of_folder(files)["files"].items()}
    text = json.dumps(plain, sort_keys=True, ensure_ascii=False, separators=(",", ":"))
    return "sha256:" + hashlib.sha256(text.encode()).hexdigest()


def checked_folder(files: dict[str, str]) -> tuple[dict[str, Any], dict[str, Any]]:
    """A pack folder's checked payload and the source kept with it; raises PackError. Plain work without the event
    loop: a large pack takes a while, so callers run it in the executor (#176)."""
    return verify_folder(files), source_of_folder(files)


def checked_file(text: str) -> tuple[dict[str, Any], dict[str, Any]]:
    """An old single-file pack's checked payload and the source kept with it; raises PackError (see checked_folder)."""
    return verify_pack(text), parts_of(text)


def checked_source(source: Any) -> tuple[dict[str, Any], dict[str, Any]]:
    """The kept source of an imported pack checked again (a backup being restored), as an import keeps it: the
    payload, and the source with only what a pack is read from (#376: no readme or licence text, no fields this
    version does not read). Raises PackError. The caller adds a checked origin."""
    payload = verify_source(source)
    if isinstance(source.get("files"), dict):
        return payload, source_of_folder(source["files"])
    fields = {str(k) for k in PAYLOAD_SCHEMA.schema}
    return payload, {key: value for key, value in source.items() if key in fields}


def verify_source(source: Any) -> dict[str, Any]:
    """Check the kept source of an imported pack again (a backup being restored); raises PackError."""
    if isinstance(source, dict) and isinstance(source.get("files"), dict):
        files = source["files"]
        if not all(isinstance(k, str) and isinstance(v, str) for k, v in files.items()):
            raise PackError("invalid_content", "the files of a pack are texts")
        return verify_folder(files, stored=True)
    return validate_payload(source, stored=True)
