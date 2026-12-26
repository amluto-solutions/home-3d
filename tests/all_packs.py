"""Home 3D as it was up to 1.x, with the packs that no longer ship (#728), for tests of what an update changes."""

from __future__ import annotations

from functools import lru_cache
from typing import Any
from unittest.mock import patch

from build_bundled import SHIPPED
from pack_source import PACKS

from custom_components.home_3d.packs import holds_items, load_bundled, load_languages, read_folder, verify_folder
from custom_components.home_3d.packs_left import PACKS_LEFT


@lru_cache(maxsize=1)
def every_pack() -> list[dict[str, Any]]:
    """All furniture packs in packs/, shipped, added or seasonal."""
    return [p for p in packs_of_all_kinds() if holds_items(p)]


@lru_cache(maxsize=1)
def packs_of_all_kinds() -> list[dict[str, Any]]:
    """All packs in packs/, with the languages and styles that do not ship."""
    return [verify_folder(read_folder(p.parent)) for p in sorted(PACKS.glob("*/pack.json"))]


def left_packs(*ids: str) -> list[dict[str, Any]]:
    """The packs that left (or these of them), as Home 3D 1.x had them."""
    return [{**p, "bundled": True} for p in every_pack() if p["id"] in (ids or PACKS_LEFT)]


def with_old_packs():
    """Home 3D 1.25: 20 packs come with it."""
    return patch("custom_components.home_3d.storage.load_bundled", side_effect=lambda: [*load_bundled(), *left_packs()])


def with_old_languages():
    """Home 3D 1.25: 18 languages come with it."""
    every = [*load_languages(), *load_languages(PACKS)]
    return patch("custom_components.home_3d.storage.load_languages", side_effect=lambda: [*every])


__all__ = ["SHIPPED", "every_pack", "left_packs", "packs_of_all_kinds", "with_old_languages", "with_old_packs"]
