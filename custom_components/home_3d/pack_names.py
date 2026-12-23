"""The names of the items in our packs that do not ship with Home 3D (#726), so the library's search finds them too.

`pack_names.json` is written by tools/build_bundled.py from packs/: an index of names, without sizes and recipes. It is
read when somebody searches, asks nobody and works offline. It can be older than the packs; the preview of a pack
always shows what is in it. The names of a pack that is here in part (#777) come from the pack itself.
"""

from __future__ import annotations

import json
import logging
from pathlib import Path
from typing import Any

from .packs import chosen_ids

_LOGGER = logging.getLogger(__name__)

NAMES_FILE = Path(__file__).parent / "pack_names.json"


def _named(item: dict[str, Any]) -> dict[str, Any]:
    """What the search reads of an item, as in the names list."""
    return {key: item[key] for key in ("id", "name", "group", "family", "ikea", "tags") if item.get(key)}


def item_names(pack: dict[str, Any]) -> dict[str, Any]:
    """Every item of an installed pack by name; `chosen` are the ids that were taken when it is not the whole pack."""
    listed = {"id": pack["id"], "name": pack["name"], "items": [_named(item) for item in pack.get("items", [])]}
    return listed if (chosen := chosen_ids(pack)) is None else {**listed, "chosen": sorted(chosen)}


def left_out(pack: dict[str, Any]) -> dict[str, Any]:
    """The items of an installed pack that were not taken, as an entry of the names list with `partial`."""
    chosen = chosen_ids(pack) or set()
    items = [_named(item) for item in pack["items"] if item["id"] not in chosen]
    return {"id": pack["id"], "name": pack["name"], "items": items, "partial": True}


def load_names(installed: set[str], path: Path | None = None) -> list[dict[str, Any]]:
    """The packs of the names list that are not installed: {"id", "name", "items"}. Reads the file, so not in the event
    loop; none when it cannot be read."""
    path = path or NAMES_FILE
    try:
        return [pack for pack in json.loads(path.read_bytes())["packs"] if pack["id"] not in installed]
    except (OSError, ValueError, TypeError, KeyError) as err:
        _LOGGER.error("The names list %s cannot be read: %s", path.name, err)
        return []
