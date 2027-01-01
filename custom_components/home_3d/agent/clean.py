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
# how leaves move, which outline an opening may have and how a door looks, in the plan format's words (model.ts
# OPENING_ACTIONS and DOOR_STYLES; the plans in tests/fixtures/agent-export/ hold every one of them)
ACTIONS = {
    "door": ("pocket", "barn", "fold", "stable"),
    "window": ("slide", "fold", "sash", "awning", "louvre", "fixed"),
    "garage": ("side_hinged", "side_slide"),
    "opening": (),
}
SHAPES = {"door": ("arch",), "window": ("arch", "round"), "garage": (), "opening": ("arch",)}
DOOR_LOOKS = ("interior", "front", "front_glass", "sidelight", "sidelights", "glass", "sliding")
# panels that slide or fold: at least and at most
PANELS = (2, 8)
# a window in the slope of the roof is a window of this kind; the other words for it are read as the same
ROOF_KIND = "roof"
_ROOF_KINDS = frozenset({"roof", "skylight", "roof_window", "roof window", "rooflight", "roof_light", "velux"})
# the same windows listed at the roof, and the other names of a floor's "knee_wall"
_ROOF_LISTS = ("windows", "skylights", "roof_windows")
KNEE_KEYS = ("knee_wall", "knee_wall_height", "kneewall")
# the low side walls of an attic (m): what one gets that only says it lies under the roof, and the highest
KNEE_WALL = 1.0
KNEE_MAX = 3.0
# metres per unit of a draft, and how far apart floors without an elevation stand (m; the importer's defaults)
FLOOR_STEP = 2.8
UNITS = {"m": 1.0, "cm": 0.01, "mm": 0.001}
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


def _window_kind(value: Any) -> str:
    kind = value.strip().lower() if isinstance(value, str) else ""
    if kind == "window":
        return kind
    if kind not in _ROOF_KINDS:
        raise ValueError(f'must be "{ROOF_KIND}" for a window in the roof slope, or left out')
    return ROOF_KIND


def _panels(value: Any) -> int:
    if not PANELS[0] <= (read := _number(value)) <= PANELS[1]:
        raise ValueError(f"must be from {PANELS[0]} to {PANELS[1]}")
    return round(read)


def _low(value: Any) -> float:
    if (read := _number(value)) < 0:
        raise ValueError("must be 0 or larger")
    return read


def _word(value: Any) -> str:
    if not isinstance(value, str):
        raise ValueError("is no text")
    return plain_text(value, 40).lower()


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
# which words belong to which kind: see fit_opening
_MOVES: dict[str, Reader] = {"action": _word, "leaf_count": _panels, "shape": _word, "shape_low": _low}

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
    **_MOVES,
    "style": _one_of(DOOR_LOOKS),
    "hinge": _point,
    "opens_into": _NAME,
    "contact": _ENTITY_ID,
    "lock": _ENTITY_ID,
    "cover": _ENTITY_ID,
}
WINDOW: dict[str, Reader] = {
    "at": _point,
    "kind": _window_kind,
    "width": _size,
    "height": _size,
    "sill": _number,
    "sill_board": _one_of(("auto", "none", "inside", "outside")),
    "leaves": _LEAVES,
    **_MOVES,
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
    "eave": _number,
    "material": _one_of(("tile", "slate", "metal", "green")),
    "color": _HEX,
}
FLOOR: dict[str, Reader] = {"name": _NAME, "elevation": _number, "height": _size, "knee_wall": _number}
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


def fit_opening(entry: dict[str, Any], window: bool, path: str, notes: Notes) -> None:
    """Leaves out what a door or window of this kind cannot be: it is then the plain one."""
    if not window and "kind" not in entry and entry.get("action") in ACTIONS["garage"]:
        entry["kind"] = "garage"
    kind = entry.get("kind", "window" if window else "door")
    if kind == ROOF_KIND:
        for key in _MOVES:
            if entry.pop(key, None) is not None:
                notes.add(f"{path}.{key} is not for a window in the roof slope: left out")
        return
    sort = "window" if kind == "patio" else kind
    for key, known in (("shape", SHAPES[sort]), ("action", ACTIONS[sort])):
        if key in entry and entry[key] not in known:
            one = f"must be one of {', '.join(known)} here" if known else f'is not for the kind "{kind}"'
            notes.add(f"{path}.{key} {one}: left out")
            del entry[key]
    if "shape" in entry and "action" in entry:
        notes.add(f"{path}.action does not go with a shape: left out")
        del entry["action"]
    if sort != "door" and "style" in entry:
        notes.add(f'{path}.style is only for the kind "door": left out')
        del entry["style"]
    for key, fits in (
        ("leaf_count", entry.get("action") in ("slide", "fold")),
        ("shape_low", entry.get("shape") == "arch"),
    ):
        if key in entry and not fits:
            what = '"slide" and "fold"' if key == "leaf_count" else 'the shape "arch"'
            notes.add(f"{path}.{key} is only for {what}: left out")
            del entry[key]


def clean_entry(kind: str, value: Any, path: str, notes: Notes) -> dict[str, Any] | None:
    """One room, wall, door, window, item or outdoor area; None when it cannot be used."""
    known, needed = FLOOR_LISTS[kind]
    if not isinstance(value, dict):
        notes.add(f"{path} is no object: left out")
        return None
    entry = clean_fields(value, known, path, notes)
    _unknown(value, set(known), path, notes)
    if kind in ("doors", "windows"):
        fit_opening(entry, kind == "windows", path, notes)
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


def read_knee_wall(value: dict[str, Any], path: str, unit: float, notes: Notes) -> dict[str, Any]:
    """A floor with its low side walls under "knee_wall" only, whatever the agent called them."""
    found = next((value[key] for key in KNEE_KEYS if value.get(key) not in (None, "")), None)
    under = value.get("under_roof")
    value = {k: v for k, v in value.items() if k not in (*KNEE_KEYS, "under_roof")}
    if found is None:
        if under is not True and under != "true":
            return value
        found = round(KNEE_WALL / unit, 4)
        notes.add(f'{path} lies under the roof but has no "knee_wall": taken as {found:g}. Give the height you see')
    elif (read := number(found)) is not None and not 0 <= read * unit <= KNEE_MAX + 1e-6:
        notes.add(f"{path}.knee_wall must be from 0 to {KNEE_MAX / unit:g}: left out")
        return value
    return value | {"knee_wall": found}


def clean_floor(value: Any, path: str, notes: Notes, unit: float = 1.0) -> dict[str, Any] | None:
    if not isinstance(value, dict):
        notes.add(f"{path} is no object: left out")
        return None
    value = read_knee_wall(value, path, unit, notes)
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


def floor_under(floors: list[dict[str, Any]], at: list[float], unit: float) -> dict[str, Any] | None:
    """The floor under a point of the roof: the highest one with a room there, else the highest."""
    from .geometry import inside  # geometry.py needs this file

    order = sorted(enumerate(floors), key=lambda f: f[1].get("elevation", f[0] * FLOOR_STEP / unit), reverse=True)
    for _, floor in order:
        if any(len(r.get("points", ())) >= 3 and inside((at[0], at[1]), _corners(r)) for r in floor.get("rooms", ())):
            return floor
    return order[0][1] if order else None


def _corners(room: dict[str, Any]) -> list[tuple[float, float]]:
    return [(p[0], p[1]) for p in room["points"]]


def move_roof_windows(roof: Any, plan: dict[str, Any], notes: Notes) -> None:
    """Roof windows an agent listed at the roof become windows of the floors under them."""
    if not isinstance(roof, dict):
        return
    unit = UNITS.get(plan.get("units", "m"), 1.0)
    for key in _ROOF_LISTS:
        found = roof.get(key)
        for i, raw in enumerate(found[: MAX_LISTS["windows"]] if isinstance(found, list) else ()):
            entry = {**raw, "kind": ROOF_KIND} if isinstance(raw, dict) else raw
            window = clean_entry("windows", entry, f"roof.{key}[{i}]", notes)
            if window is None or (floor := floor_under(plan["floors"], window["at"], unit)) is None:
                continue
            windows = floor.setdefault("windows", [])
            if len(windows) >= MAX_LISTS["windows"]:
                raise DraftError(f"A floor has more than {MAX_LISTS['windows']} windows; no more are taken.")
            windows.append(window)


def clean_roof(value: Any, notes: Notes) -> dict[str, Any] | None:
    if not isinstance(value, dict):
        notes.add("roof is no object: left out")
        return None
    roof = clean_fields(value, ROOF, "roof", notes)
    _unknown(value, {*ROOF, "sections", *_ROOF_LISTS}, "roof", notes)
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
        if (floor := clean_floor(raw, f"floors[{i}]", notes, UNITS[plan["units"]])) is not None
    ]
    move_roof_windows(value.get("roof"), plan, notes)
    check_size(plan)
    return plan
