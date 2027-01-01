"""Small changes to a draft (#696), so an agent corrects one door without sending the whole plan again."""

from __future__ import annotations

import copy
from typing import Any

from .clean import (
    FLOOR,
    FLOOR_LISTS,
    KNEE_KEYS,
    MAX_LISTS,
    PLAN,
    UNITS,
    DraftError,
    Notes,
    check_size,
    clean_entry,
    clean_fields,
    clean_floor,
    clean_roof,
    clean_unsure,
    move_roof_windows,
    quoted,
    read_knee_wall,
)

MAX_OPERATIONS = 200

# what an operation names, and the list of a floor it is in
PARTS = {
    "room": "rooms",
    "wall": "walls",
    "door": "doors",
    "window": "windows",
    "item": "furniture",
    "outdoor": "outdoor",
}


def find_floor(plan: dict[str, Any], named: Any) -> int:
    """A floor of a draft by its index or name; the only one when none is named. Raises DraftError."""
    floors = plan["floors"]
    if not floors:
        raise DraftError("The draft has no floors. Add one first, or send the whole plan with set_draft.")
    listed = ", ".join(f"{i}: {quoted(f.get('name', ''))}" for i, f in enumerate(floors))
    if named is None:
        if len(floors) == 1:
            return 0
        raise DraftError(f'Say which "floor" (index or name). The draft has {listed}.')
    if isinstance(named, int) and 0 <= named < len(floors):
        return named
    if isinstance(named, str):
        hits = [i for i, f in enumerate(floors) if f.get("name", "").casefold() == named.strip().casefold()]
        if len(hits) == 1:
            return hits[0]
        if hits:
            raise DraftError(f"Several floors are called {quoted(named)}: use the index. The draft has {listed}.")
    raise DraftError(f"The draft has no floor {quoted(named)}. It has {listed}.")


def _find_entry(entries: list[dict[str, Any]], what: str, operation: dict[str, Any]) -> int:
    index, name = operation.get("index"), operation.get("name")
    count = len(entries)
    if index is not None:
        if 0 <= index < count:
            entry = entries[index]
            if name is not None and entry.get("name", "").casefold() != name.casefold():
                raise DraftError(
                    f"The {what} with the index {index} is called {quoted(entry.get('name', ''))}, not {quoted(name)}. "
                    "Indexes move when an entry is removed: look at the draft with get_draft."
                )
            return int(index)
        raise DraftError(f"There is no {what} with the index {index}: this floor has {count} (the first is 0).")
    if name is None:
        raise DraftError(f'Say which {what}: give its "index" in the list, or its "name".')
    hits = [i for i, entry in enumerate(entries) if entry.get("name", "").casefold() == name.casefold()]
    if len(hits) == 1:
        return hits[0]
    if hits:
        raise DraftError(f"{len(hits)} entries are called {quoted(name)} (indexes {hits[:20]}): use the index.")
    raise DraftError(f"This floor has no {what} called {quoted(name)}.")


def _merged(old: dict[str, Any], value: dict[str, Any]) -> dict[str, Any]:
    """An entry with the given keys changed; null takes a key away."""
    return {k: v for k, v in {**old, **value}.items() if v is not None}


def _one(plan: dict[str, Any], operation: dict[str, Any], path: str, notes: Notes) -> None:
    op, what, value = operation["op"], operation["what"], operation.get("value")
    if op != "remove" and not isinstance(value, dict):
        raise DraftError(f'"{op}" needs a "value": an object with the keys to {"set" if op == "change" else "add"}.')
    if what == "plan":
        if op != "change":
            raise DraftError('The plan itself can only be changed: {"op": "change", "what": "plan", "value": {…}}.')
        _change_plan(plan, value or {}, notes)
        return
    if what == "floor":
        _change_floors(plan, operation, path, notes)
        return
    key = PARTS[what]
    floor = plan["floors"][find_floor(plan, operation.get("floor"))]
    entries = floor.setdefault(key, [])
    if op == "add":
        if len(entries) >= MAX_LISTS[key]:
            raise DraftError(f"This floor has {len(entries)} {key} already; no more are taken.")
        entry = clean_entry(key, value, f"{path}.value", notes)
        if entry is None:
            raise DraftError(f"The {what} cannot be added. " + " ".join(notes.listed()))
        entries.append(entry)
        return
    at = _find_entry(entries, what, operation)
    if op == "remove":
        entries.pop(at)
        return
    entry = clean_entry(key, _merged(entries[at], value or {}), f"{path}.value", notes)
    if entry is None:
        raise DraftError(f"The {what} cannot be changed like that. " + " ".join(notes.listed()))
    entries[at] = entry


def _change_plan(plan: dict[str, Any], value: dict[str, Any], notes: Notes) -> None:
    if "floors" in value or "units" in value:
        raise DraftError('"floors" and "units" are not changed here: use "what": "floor", or set_draft.')
    for key in value:
        if key not in (*PLAN, "roof", "unsure"):
            notes.add(f"The plan has no key {quoted(key, 40)}: left out")
    for key in ("roof", "unsure", *PLAN):
        if key in value and value[key] is None and key != "rooms_at":
            plan.pop(key, None)
    plan.update(clean_fields({k: value.get(k) for k in PLAN}, PLAN, "plan", notes))
    if value.get("roof") is not None and (roof := clean_roof(value["roof"], notes)):
        plan["roof"] = roof
    move_roof_windows(value.get("roof"), plan, notes)
    if value.get("unsure") is not None:
        plan["unsure"] = clean_unsure(value, notes)


def _change_floors(plan: dict[str, Any], operation: dict[str, Any], path: str, notes: Notes) -> None:
    floors, op, value = plan["floors"], operation["op"], operation.get("value") or {}
    unit = UNITS[plan["units"]]
    if op == "add":
        if len(floors) >= MAX_LISTS["floors"]:
            raise DraftError(f"The draft has {len(floors)} floors already; no more are taken.")
        floor = clean_floor(value, f"{path}.value", notes, unit)
        if floor is not None:
            floors.append(floor)
        return
    # the floor itself by "floor", or like any other entry by "index" or "name"
    named = next((operation[k] for k in ("floor", "index", "name") if operation.get(k) is not None), None)
    at = find_floor(plan, named)
    if op == "remove":
        floors.pop(at)
        return
    if lists := [key for key in FLOOR_LISTS if key in value]:
        raise DraftError(f"Change the {lists[0]} one by one, not as a list of the floor, or use set_draft.")
    if any(value.get(key) is not None for key in (*KNEE_KEYS, "under_roof")):
        value = read_knee_wall(value, f"{path}.value", unit, notes)
    for key in value:
        if key not in FLOOR:
            notes.add(f"A floor has no key {quoted(key, 40)}: left out")
    kept = {k: v for k, v in floors[at].items() if k not in FLOOR}
    own = _merged({k: v for k, v in floors[at].items() if k in FLOOR}, {k: v for k, v in value.items() if k in FLOOR})
    floors[at] = {**clean_fields(own, FLOOR, f"{path}.value", notes), **kept}


def edit_plan(plan: dict[str, Any], operations: list[dict[str, Any]], notes: Notes) -> dict[str, Any]:
    """A copy of a draft with the operations done in order: all of them, or DraftError naming the first that cannot
    be done (in the executor)."""
    changed = copy.deepcopy(plan)
    for i, operation in enumerate(operations):
        try:
            _one(changed, operation, f"operations[{i}]", notes)
        except DraftError as err:
            raise DraftError(f"operations[{i}]: {err} Nothing was changed.") from err
    check_size(changed)
    return changed
