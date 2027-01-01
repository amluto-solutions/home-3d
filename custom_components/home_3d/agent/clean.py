"""The plan format an AI agent writes ("home3d-import", docs/plan-format.md), read with limits (#696).

What an agent sends is data from outside: only the keys of the format are kept, texts are shortened and lose control
characters, numbers are numbers, and lists have a length. Odd values are left out with a note that says where and why,
so the agent can correct them; only a plan past the limits, or one that is no plan at all, is refused as a whole.
"""

from __future__ import annotations

from collections.abc import Callable
import json
import math
import re
from typing import Any

from ..schema import MAX_FLOORS, MAX_POINTS, MAX_ROOMS
from .words import FLOOR_MATERIALS, OUTDOOR_TYPES, ROOF_SHAPES

FORMAT = "home3d-import"
# a door: one that swings, a garage door, glass to the floor (a terrace door, bifolds) or an open passage without a leaf
DOOR_KINDS = ("door", "garage", "patio", "opening")
# the largest draft, as the bytes of its JSON
MAX_DRAFT_BYTES = 2 * 1024 * 1024
# how deep a message's JSON may nest (a plan needs nine levels inside a tool call)
MAX_DEPTH = 24
MAX_LISTS = {
    "floors": MAX_FLOORS,
    "rooms": MAX_ROOMS,
    "walls": 500,
    "doors": 500,
    "windows": 500,
    "furniture": 2000,
    "outdoor": 200,
    "unsure": 50,
    "sections": 40,
}
# notes named one by one; the rest are only counted
MAX_NOTES = 40
MAX_NAME = 80
MAX_UNSURE_TEXT = 300
# the largest number kept for a length or a place, in the plan's own units
MAX_NUMBER = 1_000_000

ENTITY_ID = re.compile(r"[a-z0-9_]{1,64}\.[a-z0-9_]{1,190}")
HEX_COLOUR = re.compile(r"#[0-9a-fA-F]{6}")
_PACK_TYPE = re.compile(r"[a-z0-9_]{1,64}|pack:[a-z0-9_.-]{1,61}:[a-z0-9_.-]{1,40}")
_LEADING_NUMBER = re.compile(r"\s*[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d{1,3})?")
# control characters, and the marks that turn the direction of a text around (they can make it read as another one)
_UNSEEN = re.compile("[\x00-\x1f\x7f-\x9f‎‏‪-‮⁦-⁩﻿\ud800-\udfff]+")


class DraftError(Exception):
    """A draft or a change that is refused; the text tells the agent how to correct it."""


class Notes:
    """What was left out of a plan, in plain words."""

    def __init__(self) -> None:
        self.texts: list[str] = []
        self.more = 0

    def add(self, text: str) -> None:
        if len(self.texts) < MAX_NOTES:
            self.texts.append(text)
        else:
            self.more += 1

    def listed(self) -> list[str]:
        return self.texts + ([f"… and {self.more} more"] if self.more else [])


def depth_ok(value: Any, limit: int = MAX_DEPTH) -> bool:
    """Whether a JSON value nests no deeper than `limit` (without recursion)."""
    level = [value]
    for _ in range(limit + 1):
        level = [
            inner
            for outer in level
            for inner in (outer.values() if isinstance(outer, dict) else outer)
            if isinstance(inner, (dict, list))
        ]
        if not level:
            return True
    return False


def plain_text(value: Any, limit: int) -> str:
    """A text without control characters and no longer than `limit`."""
    return _UNSEEN.sub(" ", value).strip()[:limit]


def quoted(text: Any, limit: int = 60) -> str:
    """A text of the agent's inside one of ours: in quotes, escaped and short."""
    return json.dumps(plain_text(str(text), limit), ensure_ascii=False)


def number(value: Any) -> float | None:
    """A number as the editor reads it: a number, or a text that starts with one ("3.5 m")."""
    if isinstance(value, bool):
        return None
    if isinstance(value, str):
        if (match := _LEADING_NUMBER.match(value[:40])) is None:
            return None
        value = float(match.group())
    if not isinstance(value, (int, float)) or abs(value) > MAX_NUMBER or not math.isfinite(value):
        return None
    return round(value, 4) if isinstance(value, float) else value


def point(value: Any) -> list[float] | None:
    """An [x, z] pair; also {"x": …, "z": …}."""
    if isinstance(value, dict):
        value = [value.get("x"), value.get("z", value.get("y"))]
    if not isinstance(value, list) or len(value) < 2:
        return None
    x, z = number(value[0]), number(value[1])
    return None if x is None or z is None else [x, z]


# ---------------------------------------------------------------------------- one reader per kind of value

Reader = Callable[[Any], Any]


def _number(value: Any) -> float:
    if (read := number(value)) is None:
        raise ValueError("is no number")
    return read


def _size(value: Any) -> float:
    if (read := _number(value)) <= 0:
        raise ValueError("must be larger than 0")
    return read


def _text(limit: int) -> Reader:
    def read(value: Any) -> str:
        if isinstance(value, (int, float)) and not isinstance(value, bool):
            value = str(value)
        if not isinstance(value, str):
            raise ValueError("is no text")
        return plain_text(value, limit)

    return read


def _one_of(choices: tuple[Any, ...]) -> Reader:
    def read(value: Any) -> Any:
        if isinstance(value, (dict, list, bool)) or value not in choices:
            raise ValueError("must be one of " + ", ".join(str(c) for c in choices))
        return value

    return read


def _matching(pattern: re.Pattern[str], what: str) -> Reader:
    def read(value: Any) -> str:
        if not isinstance(value, str) or not pattern.fullmatch(value):
            raise ValueError(f"must be {what}")
        return value

    return read


def _point(value: Any) -> list[float]:
    if (read := point(value)) is None:
        raise ValueError("must be a point [x, z] of two numbers")
    return read


def _points(value: Any) -> list[list[float]]:
    if not isinstance(value, list):
        raise ValueError("must be a list of points [x, z]")
    if len(value) > MAX_POINTS:
        raise DraftError(f"An outline has {len(value)} points; at most {MAX_POINTS} are taken. List only its corners.")
    read = [point(p) for p in value]
    if None in read:
        raise ValueError(f"has a point that is no [x, z] pair of numbers (point {read.index(None)})")
    return [p for p in read if p is not None]


_NAME = _text(MAX_NAME)
_HEX = _matching(HEX_COLOUR, 'a colour as "#rrggbb"')
_ENTITY_ID = _matching(ENTITY_ID, 'an entity id such as "light.kitchen"')
_TYPE = _matching(_PACK_TYPE, "a type as search_items returns it")
_LEAVES = _one_of((1, 2))

ROOM: dict[str, Reader] = {
    "name": _NAME,
    "points": _points,
    "floor_material": _one_of(FLOOR_MATERIALS),
    "floor_color": _HEX,
    "wall_color": _HEX,
    "area": _text(255),
}
WALL: dict[str, Reader] = {"from": _point, "to": _point, "thickness": _size, "height": _size}
DOOR: dict[str, Reader] = {
    "at": _point,
    "width": _size,
    "height": _size,
    "kind": _one_of(DOOR_KINDS),
    "sill": _number,
    "leaves": _LEAVES,
    "hinge": _point,
    "opens_into": _NAME,
    "contact": _ENTITY_ID,
    "lock": _ENTITY_ID,
    "cover": _ENTITY_ID,
}
WINDOW: dict[str, Reader] = {
    "at": _point,
    "width": _size,
    "height": _size,
    "sill": _number,
    "sill_board": _one_of(("auto", "none", "inside", "outside")),
    "leaves": _LEAVES,
    "hinge": _point,
    "contact": _ENTITY_ID,
    "cover": _ENTITY_ID,
}
ITEM: dict[str, Reader] = {
    "item": _TYPE,
    "find": _NAME,
    "type": _NAME,
    "name": _NAME,
    "at": _point,
    "width": _size,
    "depth": _size,
    "height": _size,
    "rotation": _number,
    "elevation": _number,
    "color": _HEX,
    "entity": _ENTITY_ID,
}
OUTDOOR: dict[str, Reader] = {
    "type": _one_of(OUTDOOR_TYPES),
    "points": _points,
    "height": _size,
    "name": _NAME,
}
UNSURE: dict[str, Reader] = {"text": _text(MAX_UNSURE_TEXT), "floor": _NAME, "at": _point}
SECTION: dict[str, Reader] = {
    "shape": _one_of(ROOF_SHAPES),
    "from": _point,
    "to": _point,
    "ridge": _one_of(("x", "z")),
    "eave": _number,
    "pitch": _number,
}
ROOF: dict[str, Reader] = {
    "type": _one_of(("none", "flat", "gable", "hip")),
    "pitch": _number,
    "ridge": _one_of(("long", "short")),
    "overhang": _number,
    "material": _one_of(("tile", "slate", "metal", "green")),
    "color": _HEX,
}
FLOOR: dict[str, Reader] = {"name": _NAME, "elevation": _number, "height": _size}
PLAN: dict[str, Reader] = {
    "units": _one_of(("m", "cm", "mm")),
    "rooms_at": _one_of(("centre", "inner")),
    "facade_color": _HEX,
}
# the lists of a floor: what an entry holds, and what it cannot be placed without (an entry without it is left out;
# a room stays, so the check can say what is wrong with its outline)
FLOOR_LISTS: dict[str, tuple[dict[str, Reader], tuple[str, ...]]] = {
    "rooms": (ROOM, ()),
    "walls": (WALL, ("from", "to")),
    "doors": (DOOR, ("at",)),
    "windows": (WINDOW, ("at",)),
    "furniture": (ITEM, ("at",)),
    "outdoor": (OUTDOOR, ("type", "points")),
}


# ---------------------------------------------------------------------------- the plan


def clean_fields(value: dict[str, Any], fields: dict[str, Reader], path: str, notes: Notes) -> dict[str, Any]:
    """The known keys of an object that hold what they should; null is the same as leaving a key out."""
    read: dict[str, Any] = {}
    for key, reader in fields.items():
        if value.get(key) is None:
            continue
        try:
            read[key] = reader(value[key])
        except ValueError as err:
            notes.add(f"{path}.{key} {err}: left out")
    return read


def _unknown(value: dict[str, Any], known: set[str], path: str, notes: Notes) -> None:
    for key in value:
        if key not in known:
            notes.add(f"{path} has no key {quoted(key, 40)} in this format: left out")


def clean_entry(kind: str, value: Any, path: str, notes: Notes) -> dict[str, Any] | None:
    """One room, wall, door, window, item or outdoor area; None when it cannot be used."""
    known, needed = FLOOR_LISTS[kind]
    if not isinstance(value, dict):
        notes.add(f"{path} is no object: left out")
        return None
    entry = clean_fields(value, known, path, notes)
    _unknown(value, set(known), path, notes)
    if missing := [key for key in needed if key not in entry]:
        notes.add(f"{path} has no usable {' and '.join(missing)}: left out")
        return None
    return entry


def _list(value: dict[str, Any], key: str, path: str, notes: Notes) -> list[Any]:
    found = value.get(key)
    if found is None:
        return []
    if not isinstance(found, list):
        notes.add(f"{path}{key} is no list: left out")
        return []
    if len(found) > MAX_LISTS[key]:
        raise DraftError(f"{path}{key} has {len(found)} entries; at most {MAX_LISTS[key]} are taken.")
    return found


def clean_floor(value: Any, path: str, notes: Notes) -> dict[str, Any] | None:
    if not isinstance(value, dict):
        notes.add(f"{path} is no object: left out")
        return None
    floor = clean_fields(value, FLOOR, path, notes)
    _unknown(value, {*FLOOR, *FLOOR_LISTS}, path, notes)
    for kind in FLOOR_LISTS:
        entries = [
            entry
            for i, raw in enumerate(_list(value, kind, f"{path}.", notes))
            if (entry := clean_entry(kind, raw, f"{path}.{kind}[{i}]", notes)) is not None
        ]
        if entries or kind == "rooms":
            floor[kind] = entries
    return floor


def clean_roof(value: Any, notes: Notes) -> dict[str, Any] | None:
    if not isinstance(value, dict):
        notes.add("roof is no object: left out")
        return None
    roof = clean_fields(value, ROOF, "roof", notes)
    _unknown(value, {*ROOF, "sections"}, "roof", notes)
    sections = []
    for i, raw in enumerate(_list(value, "sections", "roof.", notes)):
        section = clean_fields(raw, SECTION, f"roof.sections[{i}]", notes) if isinstance(raw, dict) else {}
        if {"shape", "from", "to"} <= section.keys():
            sections.append(section)
        else:
            notes.add(f"roof.sections[{i}] needs shape, from and to: left out")
    if sections:
        roof["sections"] = sections
    return roof or None


def clean_unsure(value: dict[str, Any], notes: Notes) -> list[dict[str, Any]]:
    entries = []
    for i, raw in enumerate(_list(value, "unsure", "", notes)):
        entry = (
            clean_fields({"text": raw} if isinstance(raw, str) else raw, UNSURE, f"unsure[{i}]", notes)
            if (isinstance(raw, (str, dict)))
            else {}
        )
        if entry.get("text"):
            entries.append(entry)
        else:
            notes.add(f"unsure[{i}] has no text: left out")
    return entries


# the keys that link a draft to Home Assistant (#697): kept only while the owner lets agents read devices (#698)
LINK_KEYS: dict[str, tuple[str, ...]] = {
    "rooms": ("area",),
    "doors": ("contact", "lock", "cover"),
    "windows": ("contact", "cover"),
    "furniture": ("entity",),
}


def drop_links(plan: dict[str, Any], notes: Notes) -> int:
    """Take every device and area link out of a cleaned plan, in place; how many went (with a note when any did)."""
    dropped = 0
    for floor in plan["floors"]:
        for part, keys in LINK_KEYS.items():
            for entry in floor.get(part, ()):
                for key in keys:
                    if entry.pop(key, None) is not None:
                        dropped += 1
    if dropped:
        notes.add(
            f"{dropped} device and area links (entity, contact, lock, cover, area): left out, because the owner does "
            "not let agents link devices"
        )
    return dropped


def plan_bytes(plan: dict[str, Any]) -> int:
    return len(json.dumps(plan, ensure_ascii=False, separators=(",", ":")).encode())


def check_size(plan: dict[str, Any]) -> None:
    if (size := plan_bytes(plan)) > MAX_DRAFT_BYTES:
        raise DraftError(f"The draft is {size} bytes; at most {MAX_DRAFT_BYTES} are kept. Describe fewer things.")


def clean_plan(value: Any, notes: Notes) -> dict[str, Any]:
    """A whole draft as it is kept (slow for a large one: in the executor). Raises DraftError past the limits."""
    if isinstance(value, str):
        # some agents send the object as a text
        if len(value) > MAX_DRAFT_BYTES:
            raise DraftError(f"The draft is too long; at most {MAX_DRAFT_BYTES} bytes are kept.")
        try:
            value = json.loads(value)
        except (ValueError, RecursionError) as err:
            raise DraftError('"plan" is a text that is no JSON. Send the plan as a JSON object.') from err
    if not isinstance(value, dict):
        raise DraftError('"plan" must be a JSON object with "format", "units" and "floors": see get_guide.')
    if not depth_ok(value):
        raise DraftError("The plan nests too deeply. See get_guide for its structure.")
    if value.get("version") is not None and "format" not in value:
        raise DraftError(
            'This is a stored Home 3D plan. A draft is written in the simpler format "home3d-import": see get_guide.'
        )
    if value.get("format", FORMAT) != FORMAT:
        notes.add(f'format is not "{FORMAT}": read as that format all the same')
    plan: dict[str, Any] = {"format": FORMAT, **clean_fields(value, PLAN, "plan", notes)}
    plan.setdefault("units", "m")
    plan.setdefault("rooms_at", "centre")
    _unknown(value, {"format", *PLAN, "roof", "unsure", "floors"}, "plan", notes)
    if value.get("roof") is not None and (roof := clean_roof(value["roof"], notes)):
        plan["roof"] = roof
    if unsure := clean_unsure(value, notes):
        plan["unsure"] = unsure
    plan["floors"] = [
        floor
        for i, raw in enumerate(_list(value, "floors", "", notes))
        if (floor := clean_floor(raw, f"floors[{i}]", notes)) is not None
    ]
    check_size(plan)
    return plan
