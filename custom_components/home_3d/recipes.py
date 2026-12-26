"""The plan's copies of the recipes of its pack items (#2).

A placed pack item is stored with its type "pack:<pack id>:<item id>"; the plan keeps one copy of that item's recipe
under `building["recipes"][type]`, one per type however often it is placed. The copy is what the views draw, so
removing a pack or installing a newer release of it never changes a placed item; an update replaces the copy on
purpose (#26).

A copy is {"pack", "item", "release", "hash", "recipe"} and, for a pack installed from GitHub, the "commit" its files
came from. `hash` is recipe_hash() of the recipe, so an update check compares it with the installed item.

The one copy nobody placed is the automatic shape of a UniFi Protect camera (#735, camera_looks.py).

This module only depends on voluptuous (through packs.py).
"""

from __future__ import annotations

from collections.abc import Iterator
import logging
from typing import Any

import voluptuous as vol

from .camera_looks import PlanCameras, camera_shapes, is_camera, match_model
from .packs import CUSTOM_PACK_ID, ITEM_SCHEMA, PackError, no_links, recipe_hash

_LOGGER = logging.getLogger(__name__)

PACK_TYPE_PREFIX = "pack:"
# the household's own items (#13)
CUSTOM_TYPE_PREFIX = f"{PACK_TYPE_PREFIX}{CUSTOM_PACK_ID}:"
# one copy per pack item type in use; a plan has at most 20 floors of 1000 items
MAX_RECIPES = 2000

RECIPE_COPY_SCHEMA = vol.Schema(
    {
        vol.Required("pack"): vol.All(str, vol.Length(min=1, max=64)),
        vol.Required("item"): vol.All(str, vol.Length(min=1, max=40)),
        vol.Optional("release", default=1): vol.All(int, vol.Range(min=1, max=100000)),
        vol.Optional("hash"): str,
        vol.Optional("commit"): vol.Any(None, vol.All(str, vol.Match(r"^[0-9a-f]{7,64}$"))),
        vol.Required("recipe"): ITEM_SCHEMA,
    }
)


def _checked_copy(type_: str, entry: Any) -> dict[str, Any] | None:
    """A recipe copy as the plan keeps it (its hash computed again), or None when it does not check: a copy this
    version cannot read is dropped rather than refusing the whole plan."""
    try:
        clean = RECIPE_COPY_SCHEMA(entry)
        no_links(type_, clean["recipe"])
    except (vol.Invalid, PackError, OverflowError) as err:
        _LOGGER.warning("Dropping the plan's copy of %s: %s", type_, err)
        return None
    if f"{PACK_TYPE_PREFIX}{clean['pack']}:{clean['item']}" != type_ or clean["recipe"]["id"] != clean["item"]:
        _LOGGER.warning("Dropping the plan's copy of %s: it names another item", type_)
        return None
    clean["hash"] = recipe_hash(clean["recipe"])
    return clean


def recipes_validator(value: Any) -> dict[str, dict[str, Any]]:
    """The `recipes` of a building: pack item type -> recipe copy; copies that do not check are left out."""
    if not isinstance(value, dict):
        raise vol.Invalid("recipes must be a mapping of pack item types to recipe copies")
    if len(value) > MAX_RECIPES:
        raise vol.Invalid(f"at most {MAX_RECIPES} recipes")
    kept: dict[str, dict[str, Any]] = {}
    for type_, entry in value.items():
        if not isinstance(type_, str) or not type_.startswith(PACK_TYPE_PREFIX):
            raise vol.Invalid(f"not a pack item type: {type_!r}")
        if (clean := _checked_copy(type_, entry)) is not None:
            kept[type_] = clean
    return kept


def placed_types(building: dict[str, Any]) -> Iterator[str]:
    """The furniture types a building shows, once per placed item: its own type, the vehicles of a parking spot and
    the gear in a rack (#113) (frontend pack-recipes.ts packTypesIn walks the same way)."""
    for floor in building.get("floors", []):
        for item in floor.get("furniture", []):
            types = {item.get("type"), item.get("vehicle"), *(t.get("vehicle") for t in item.get("types") or [])}
            types.update(s.get("type") for s in ((item.get("rack") or {}).get("slots") or []))
            yield from (type_ for type_ in types if isinstance(type_, str))


def used_pack_types(building: dict[str, Any]) -> set[str]:
    """The pack item types a building shows: its furniture and the vehicles of its parking spots."""
    return {type_ for type_ in placed_types(building) if type_.startswith(PACK_TYPE_PREFIX)}


def without_copy(building: dict[str, Any]) -> set[str]:
    """The pack item types a plan shows and has no copy of: they are plain boxes while their pack is not installed."""
    return used_pack_types(building) - (building.get("recipes") or {}).keys()


def recipe_copy(pack: dict[str, Any], item: dict[str, Any]) -> dict[str, Any]:
    """The plan's copy of an installed pack item."""
    entry: dict[str, Any] = {
        "pack": pack["id"],
        "item": item["id"],
        "release": pack.get("release", 1),
        "hash": recipe_hash(item),
        "recipe": item,
    }
    origin = (pack.get("source") or {}).get("origin")
    if isinstance(origin, dict) and origin.get("commit"):
        entry["commit"] = origin["commit"]
    return entry


def installed_copies(packs: list[dict[str, Any]]) -> dict[str, tuple[dict[str, Any], dict[str, Any]]]:
    """Every installed pack item by its type, with its pack."""
    return {f"{PACK_TYPE_PREFIX}{p['id']}:{i['id']}": (p, i) for p in packs for i in p.get("items", [])}


def _unchanged_but_stale(sent: dict[str, Any], kept: dict[str, Any] | None, base: str | None) -> bool:
    """The client sends the copy it started from while the plan's copy has changed since."""
    return base is not None and kept is not None and sent["hash"] == base and kept.get("hash") != base


def _same_origin(sent: dict[str, Any], kept: dict[str, Any]) -> bool:
    return all(sent.get(key) == kept.get(key) for key in ("pack", "item", "release", "commit"))


def with_recipes(
    building: dict[str, Any],
    kept: dict[str, Any] | None,
    packs: list[dict[str, Any]],
    bases: dict[str, str] | None = None,
    cameras: PlanCameras | None = None,
) -> dict[str, Any]:
    """The building with a recipe copy for every pack item type it uses, and no others.

    A type keeps the copy the building brings, else the one the plan kept before (`kept`: a client that does not know
    recipes, or an older frontend, sends none), else gets a copy of the installed item. A type whose pack is gone and
    that has no copy stays without one (it shows as a plain box, as before). The household's own items (#13) are the
    exception: their copies follow the item as it is now (#26), and keep the last copy only once the item is gone.

    `bases` are the hashes of the copies the client started from (#45): a copy it sends unchanged while the kept one
    has changed since (an update, a rollback or a custom item followed on the server meanwhile) gives way to the kept
    one.

    `cameras` are the plan's cameras that are drawn as their device's model (#735): their models get copies too.
    """
    own = building.get("recipes") or {}
    kept = kept or {}
    installed: dict[str, tuple[dict[str, Any], dict[str, Any]]] | None = None
    recipes: dict[str, dict[str, Any]] = {}
    for type_ in sorted(used_pack_types(building)):
        if type_.startswith(CUSTOM_TYPE_PREFIX):
            if installed is None:
                installed = installed_copies(packs)
            if type_ in installed:
                recipes[type_] = recipe_copy(*installed[type_])
                continue
        if (
            type_ in own
            and type_ in kept
            and own[type_]["recipe"] == kept[type_]["recipe"]
            and _same_origin(own[type_], kept[type_])
        ):
            # the same values, maybe written in another way (a browser makes 0 of -0.0): copy and hash stay (#817)
            recipes[type_] = kept[type_]
        elif type_ in own and not _unchanged_but_stale(own[type_], kept.get(type_), (bases or {}).get(type_)):
            recipes[type_] = own[type_]
        elif type_ in kept:
            recipes[type_] = kept[type_]
        else:
            if installed is None:
                installed = installed_copies(packs)
            if type_ in installed:
                recipes[type_] = recipe_copy(*installed[type_])
    if cameras is not None and (cameras.models or cameras.unknown):
        looks = _camera_copies(cameras, {**kept, **own}, installed_copies(packs) if installed is None else installed)
        recipes = dict(sorted({**looks, **recipes}.items()))
    return kit_sizes({**building, "recipes": recipes})


def _camera_copies(
    cameras: PlanCameras,
    copies: dict[str, dict[str, Any]],
    installed: dict[str, tuple[dict[str, Any], dict[str, Any]]],
) -> dict[str, dict[str, Any]]:
    """The copies of the camera models that Protect cameras are drawn as (#735): as the installed pack has them, else
    the copy the plan has, else the shape that comes with Home 3D (a plan that no pack ever gave a copy, #728)."""
    items = {type_: item for type_, (_, item) in installed.items()}
    items |= {type_: copy["recipe"] for type_, copy in copies.items() if type_ not in items}
    shapes = installed_copies([camera_shapes()])
    # with the pack installed its own models count, also when they are other ones
    more = {} if shapes.keys() & installed.keys() else {t: item for t, (_, item) in shapes.items() if t not in items}
    types = set()
    for model in cameras.models:
        type_ = match_model(model, items.items())
        types.add(type_ if type_ in copies else match_model(model, (items | more).items()))
    if cameras.unknown:
        types |= {type_ for type_, copy in copies.items() if is_camera(copy["recipe"])}
    return {
        type_: recipe_copy(*installed[type_])
        if type_ in installed
        else copies[type_]
        if type_ in copies
        else recipe_copy(*shapes[type_])
        for type_ in types
        if type_ is not None
    }


def kit_sizes(building: dict[str, Any]) -> dict[str, Any]:
    """Placed copies of a kit item (#595) have the kit's size: it is built to measure, so a copy has no size of its own
    and follows the item when its kit changes it. The building itself when every copy has it already."""
    sizes = {
        type_: [round(float(v), 4) for v in copy["recipe"]["size"]]
        for type_, copy in (building.get("recipes") or {}).items()
        if isinstance(copy, dict) and isinstance(copy.get("recipe"), dict) and "kit" in copy["recipe"]
    }
    if not sizes:
        return building

    def sized(item: dict[str, Any]) -> dict[str, Any]:
        size = sizes.get(item.get("type"))  # type: ignore[arg-type]
        if size is None or all(
            abs(float(item.get(k, 0)) - v) < 1e-4 for k, v in zip(("w", "d", "h"), size, strict=True)
        ):
            return item
        return {**item, "w": size[0], "d": size[1], "h": size[2]}

    floors = building.get("floors") or []
    changed = [[sized(item) for item in floor.get("furniture", [])] for floor in floors]
    if all(
        new is old
        for floor, items in zip(floors, changed, strict=True)
        for new, old in zip(items, floor.get("furniture", []), strict=True)
    ):
        return building
    return {**building, "floors": [{**floor, "furniture": items} for floor, items in zip(floors, changed, strict=True)]}
