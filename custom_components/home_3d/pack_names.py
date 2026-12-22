"""The names of the items in our packs that do not ship with Home 3D (#726), so the library's search finds them too.

`pack_names.json` is written by tools/build_bundled.py from packs/: an index of names, without sizes and recipes. It is
read when somebody searches, asks nobody and works offline. It can be older than the packs; the preview of a pack
always shows what is in it.
"""

from __future__ import annotations

import json
import logging
from pathlib import Path
from typing import Any

_LOGGER = logging.getLogger(__name__)

NAMES_FILE = Path(__file__).parent / "pack_names.json"


def load_names(installed: set[str], path: Path | None = None) -> list[dict[str, Any]]:
    """The packs of the names list that are not installed: {"id", "name", "items"}. Reads the file, so not in the event
    loop; none when it cannot be read."""
    path = path or NAMES_FILE
    try:
        return [pack for pack in json.loads(path.read_bytes())["packs"] if pack["id"] not in installed]
    except (OSError, ValueError, TypeError, KeyError) as err:
        _LOGGER.error("The names list %s cannot be read: %s", path.name, err)
        return []
