"""The draft format as JSON Schema, for the agent's side of set_draft and edit_draft (clean.py is what reads it)."""

from __future__ import annotations

from typing import Any

from .clean import ACTIONS, DOOR_KINDS, DOOR_LOOKS, FORMAT, KNEE_MAX, MAX_LISTS, PANELS, ROOF_KIND, SHAPES
from .edit import MAX_OPERATIONS, PARTS
from .words import FLOOR_MATERIALS, OUTDOOR_TYPES, ROOF_SHAPES


def _some(text: str) -> dict[str, Any]:
    return {"type": "string", "description": text}


_POINT = {"type": "array", "items": {"type": "number"}, "minItems": 2, "maxItems": 2}
_POINTS = {"type": "array", "items": _POINT, "description": "The corners in order, each once."}
_NUMBER = {"type": "number"}
_STRING = {"type": "string"}
_COLOUR = {"type": "string", "pattern": "^#[0-9a-fA-F]{6}$"}
_ON_WALL = {**_POINT, "description": "[x, z] of its middle, on the wall line."}
_HINGE = {**_POINT, "description": "[x, z]: the end where its hinges are."}


def _object(properties: dict[str, Any], *required: str) -> dict[str, Any]:
    return {"type": "object", "properties": properties} | ({"required": list(required)} if required else {})


def _list(key: str, entry: dict[str, Any]) -> dict[str, Any]:
    return {"type": "array", "maxItems": MAX_LISTS[key], "items": entry}


_ROOM = _object(
    {
        "name": _STRING,
        "points": _POINTS,
        "floor_material": {"enum": list(FLOOR_MATERIALS)},
        "floor_color": _COLOUR,
        "wall_color": _COLOUR,
        "area": _some("A Home Assistant area."),
    },
    "points",
)
_WALL = _object({"from": _POINT, "to": _POINT, "thickness": _NUMBER, "height": _NUMBER}, "from", "to")
_PANELS = {
    "type": "integer",
    "minimum": PANELS[0],
    "maximum": PANELS[1],
    "description": "Panels of slide and fold; hinge is the end they go to, leaves 2 parts them in the middle.",
}
_ARCH_LOW = {**_NUMBER, "description": "Height of an arch's straight sides (default: a half circle on top)."}
_DOOR = _object(
    {
        "at": _ON_WALL,
        "width": _NUMBER,
        "height": _NUMBER,
        "kind": {
            "enum": list(DOOR_KINDS),
            "description": "door (a leaf that swings), garage, patio (glass to the floor, 2 leaves unless said) or "
            "opening (an open passage without a leaf).",
        },
        "sill": {**_NUMBER, "description": "Only for an opening: the height of its lower edge (a serving hatch)."},
        "leaves": {"enum": [1, 2]},
        "action": {
            "enum": [*ACTIONS["door"], *ACTIONS["window"], *ACTIONS["garage"]],
            "description": f"How it moves when its leaves do not just swing. door: {', '.join(ACTIONS['door'])}; "
            f"patio: {', '.join(ACTIONS['window'])}; garage: {', '.join(ACTIONS['garage'])}.",
        },
        "leaf_count": _PANELS,
        "shape": {"enum": ["arch"]},
        "shape_low": _ARCH_LOW,
        "style": {"enum": list(DOOR_LOOKS), "description": "Only for the kind door."},
        "hinge": _HINGE,
        "opens_into": _some("The name of the room the leaf swings into."),
        "contact": _STRING,
        "lock": _STRING,
        "cover": _STRING,
    },
    "at",
)
_WINDOW = _object(
    {
        "at": _ON_WALL,
        "width": _NUMBER,
        "height": _NUMBER,
        "sill": {**_NUMBER, "description": "Height of the lower edge above the floor."},
        "kind": {
            "enum": [ROOF_KIND],
            "description": "Only for a window in the slope of the roof. Its at is then the middle seen from above, "
            "inside the room; width runs along the eave, height up the slope. It has no sill, hinge or leaves.",
        },
        "sill_board": {"enum": ["auto", "none", "inside", "outside"]},
        "leaves": {"enum": [1, 2]},
        "action": {"enum": list(ACTIONS["window"]), "description": "awning is hinged at the top, sash slides up."},
        "leaf_count": _PANELS,
        "shape": {"enum": list(SHAPES["window"]), "description": "round: a circle, or an oval by its two sizes."},
        "shape_low": _ARCH_LOW,
        "hinge": _HINGE,
        "contact": _STRING,
        "cover": _STRING,
    },
    "at",
)
_ITEM = _object(
    {
        "find": _some('Plain words, for example "grey corner sofa".'),
        "item": _some("An exact type from search_items."),
        "name": _STRING,
        "at": {**_POINT, "description": "[x, z] of its middle."},
        "width": _NUMBER,
        "depth": _NUMBER,
        "height": _NUMBER,
        "rotation": {
            **_NUMBER,
            "description": "Degrees clockwise. The front faces 0: down the page, 90: left, 180: up, 270: right. The "
            "front is the side you use: the seat side of a sofa, the doors of a cupboard, the screen of a TV, the foot "
            "end of a bed. So a bed with its head against the upper wall has rotation 0.",
        },
        "elevation": {**_NUMBER, "description": "Height above the floor, for wall items."},
        "color": _COLOUR,
        "entity": _STRING,
    },
    "at",
)
_OUTDOOR = _object(
    {"type": {"enum": list(OUTDOOR_TYPES)}, "points": _POINTS, "height": _NUMBER, "name": _STRING}, "type", "points"
)
_FLOOR = _object(
    {
        "name": _STRING,
        "elevation": {**_NUMBER, "description": "Height of the floor surface above the ground floor."},
        "height": {**_NUMBER, "description": "Floor to ceiling. Leave it out for an attic under a sloping ceiling."},
        "knee_wall": {
            **_NUMBER,
            "minimum": 0,
            "description": "Only for an attic inside a pitched roof: the height of its low side walls, from its floor "
            f"to where the slope starts (0: at the floor; at most {KNEE_MAX:g} m).",
        },
        "rooms": _list("rooms", _ROOM),
        "walls": _list("walls", _WALL),
        "doors": _list("doors", _DOOR),
        "windows": _list("windows", _WINDOW),
        "furniture": _list("furniture", _ITEM),
        "outdoor": _list("outdoor", _OUTDOOR),
    },
    "rooms",
)
_SECTION = _object(
    {
        "shape": {"enum": list(ROOF_SHAPES)},
        "from": _POINT,
        "to": _POINT,
        "ridge": {"enum": ["x", "z"]},
        "eave": {**_NUMBER, "description": "Height above the ground where the slope starts."},
        "pitch": _NUMBER,
    },
    "shape",
    "from",
    "to",
)
_ROOF = _object(
    {
        "type": {"enum": ["none", "flat", "gable", "hip"]},
        "pitch": _NUMBER,
        "ridge": {"enum": ["long", "short"]},
        "overhang": _NUMBER,
        "material": {"enum": ["tile", "slate", "metal", "green"]},
        "color": _COLOUR,
        "sections": _list("sections", _SECTION),
    }
)

DRAFT_SCHEMA: dict[str, Any] = {
    "description": "The whole draft. x grows to the right, z down the page.",
    **_object(
        {
            "format": {"const": FORMAT},
            "units": {"enum": ["m", "cm", "mm"], "default": "m"},
            "rooms_at": {
                "enum": ["centre", "inner"],
                "default": "centre",
                "description": "centre: outlines along the middle of the walls, neighbours share an edge. inner: the "
                "inside faces of the rooms.",
            },
            "facade_color": _COLOUR,
            "roof": _ROOF,
            "floors": _list("floors", _FLOOR),
            "unsure": _list("unsure", _object({"text": _STRING, "floor": _STRING, "at": _POINT}, "text")),
        },
        "floors",
    ),
}

OPERATIONS_SCHEMA: dict[str, Any] = {
    "type": "array",
    "minItems": 1,
    "maxItems": MAX_OPERATIONS,
    "items": _object(
        {
            "op": {"enum": ["add", "change", "remove"]},
            "what": {
                "enum": [*PARTS, "floor", "plan"],
                "description": "item: an entry of furniture. plan: roof, unsure, facade_color or rooms_at (only with "
                '"change").',
            },
            "floor": {
                "type": ["integer", "string"],
                "description": "The floor's index or name. Not needed when there is one floor.",
            },
            "index": {
                "type": "integer",
                "minimum": 0,
                "description": "Which entry of the list, for change and remove.",
            },
            "name": {"type": "string", "description": "Which entry by its name, instead of index."},
            "value": {
                "type": "object",
                "description": "For add: the new entry, as in the draft format. For change: only the keys that change; "
                "null removes a key.",
            },
        },
        "op",
        "what",
    ),
}
