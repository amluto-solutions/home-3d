"""What came with Home 3D up to 1.x and no longer does: furniture packs (#728, #729), styles and languages (#791).

Nothing placed in a home changes when a pack leaves: the plan has its own copy of every item. To place more of them the
pack must be added again, so an editor is told once which of these packs the homes use. This says which; the state (told
or not) is kept with the pack updates (pack_updates.py). It asks nobody, so it works without internet.

A home, a card or a device that uses one of the eight styles keeps it: the page has their values (looks.ts, OLD_STYLES).
A home in a language that is not here any more is English until its pack is added; an editor is told that once, in that
language: `languages_left.json` has the few texts for it, taken from the packs by tools/build_bundled.py.
"""

from __future__ import annotations

from collections import Counter
from collections.abc import Iterable
import json
import logging
from pathlib import Path
from typing import Any

from .recipes import PACK_TYPE_PREFIX, placed_types

_LOGGER = logging.getLogger(__name__)

# pack id -> its name, as it was in the last release that had it
PACKS_LEFT = {
    "amluto.celebrations": "Celebrations & home bar",
    "amluto.festive": "Festive & Christmas",
    "amluto.games": "Games & sport",
    "amluto.halloween": "Halloween",
    "amluto.hobby": "Hobby & fitness",
    "amluto.ikea-uk": "IKEA UK range",
    "amluto.makers": "Makers",
    "amluto.outdoor-hardscape": "Garden hardscape & street",
    "amluto.outdoor-plants": "Garden plants & ground",
    "amluto.unifi": "UniFi",
    "amluto.workshop": "Garage & workshop",
}
# the style packs that hold the eight styles that left, by id -> name
STYLE_PACKS_LEFT = {
    "amluto.style-cozy": "Cozy looks",
    "amluto.style-night": "Night looks",
    "amluto.style-studio": "Studio looks",
}
# the id each of them had -> the style in its pack. The old id stays valid everywhere, and it is what a page goes on
# storing for these eight, so an older Home 3D reads it too. looks.ts has the same table (a test compares them)
STYLES_LEFT = {
    "cozy": "amluto.style-cozy/cozy",
    "evening": "amluto.style-cozy/evening",
    "winter": "amluto.style-cozy/winter",
    "focus": "amluto.style-night/focus",
    "synthwave": "amluto.style-night/synthwave",
    "model": "amluto.style-studio/model",
    "pastel": "amluto.style-studio/pastel",
    "warm": "amluto.style-studio/warm",
}
LANGUAGES_LEFT_FILE = Path(__file__).parent / "languages_left.json"


def load_languages_left(path: Path = LANGUAGES_LEFT_FILE) -> dict[str, dict[str, Any]]:
    """The languages that are packs of their own, by code: {"id", "name", "texts"}, the texts of the message in that
    language. Reads the file, so not in the event loop; none when it cannot be read."""
    try:
        languages: dict[str, dict[str, Any]] = json.loads(path.read_bytes())["languages"]
        return dict(languages)
    except (OSError, ValueError, TypeError, KeyError) as err:
        _LOGGER.error("%s cannot be read: %s", path.name, err)
        return {}


def _pack_of(type_: str) -> str:
    return type_.removeprefix(PACK_TYPE_PREFIX).split(":", 1)[0] if type_.startswith(PACK_TYPE_PREFIX) else ""


def _styles(building: dict[str, Any]) -> list[Any]:
    """The styles a plan names: its day, evening and night style and those of the saved views."""
    settings = building.get("settings") or {}
    named = [settings.get(f"style_{phase}") for phase in ("day", "evening", "night")]
    return [*named, *(view.get("style") for view in building.get("views") or [])]


def packs_used(buildings: Iterable[dict[str, Any]], pinned: Iterable[str] = ()) -> list[str]:
    """The packs of PACKS_LEFT that these homes have items of or that are pinned, the one with the most items first,
    then the style packs whose styles they use. A plan that cannot be read says nothing."""
    counts: Counter[str] = Counter()
    styles: set[str] = set()
    for building in buildings:
        try:
            types = [*placed_types(building)]
            styles |= {STYLES_LEFT[s].split("/")[0] for s in _styles(building) if s in STYLES_LEFT}
        except (AttributeError, KeyError, TypeError):
            continue
        counts.update(pack for type_ in types if (pack := _pack_of(type_)) in PACKS_LEFT)
    counts.update({pack: 0 for pack in pinned if pack in PACKS_LEFT})
    return [*sorted(counts, key=lambda pack: (-counts[pack], PACKS_LEFT[pack])), *sorted(styles)]


def anything_placed(buildings: Iterable[dict[str, Any]]) -> bool:
    """Whether any of these homes has an item: a new install has none."""
    for building in buildings:
        try:
            if next(placed_types(building), None) is not None:
                return True
        except (AttributeError, KeyError, TypeError):
            return True
    return False
