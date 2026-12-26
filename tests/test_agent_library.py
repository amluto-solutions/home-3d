"""The furniture search of the AI agents (#696) over the real bundled packs: everyday words find the thing itself."""

from __future__ import annotations

import json
from typing import Any

from homeassistant.core import HomeAssistant
import pytest

from custom_components.home_3d.agent.geometry import Work
from custom_components.home_3d.agent.layout import measure
from custom_components.home_3d.agent.library import Library, LibraryCache, same_thing
from custom_components.home_3d.agent.words import FLOOR_MATERIALS, OUTDOOR_TYPES, ROOF_SHAPES, WORDS_FILE, load_words
from tests.all_packs import every_pack
from tests.test_agent_checks import library


def test_the_closed_lists_are_those_of_the_shared_file() -> None:
    """words.py holds them too, so importing it reads no file (agent-words.mjs takes them from the editor)."""
    shared = json.loads(WORDS_FILE.read_text(encoding="utf-8"))
    assert list(FLOOR_MATERIALS) == shared["floor_materials"]
    assert list(OUTDOOR_TYPES) == shared["outdoor_types"]
    assert list(ROOF_SHAPES) == shared["roof_shapes"]


@pytest.mark.parametrize(
    ("words", "first"),
    [
        ("telly", "tv"),
        ("television", "tv"),
        ("couch", "sofa"),
        ("settee", "sofa"),
        ("grey corner sofa", "corner sofa"),
        ("closet", "wardrobe"),
        ("wardrobe", "wardrobe"),
        ("stroller", "pushchair"),
        ("desk", "desk"),
        ("fridge", "fridge"),
        ("cooker", "cooker"),
        ("hob", "hob"),
        ("dishwasher", "dishwasher"),
        ("washing machine", "washing machine"),
        ("bath", "bathtub"),
        ("loo", "wc"),
        ("wash basin", "basin"),
        ("walk in shower", "walk-in shower"),
        ("bookshelf", "bookcase"),
        ("nightstand", "bedside table"),
        ("coffee table", "coffee table"),
        ("dining table", "dining table"),
        ("office chair", "office chair"),
        ("armchair", "armchair"),
        ("crib", "cot"),
        ("bunk bed", "bunk bed"),
        ("double bed", "double bed"),
        ("rug", "rug"),
        ("mirror", "mirror"),
        ("piano", "piano"),
        ("treadmill", "treadmill"),
        ("bbq", "barbecue"),
        ("stairs", "stairs"),
        ("radiator", "radiator"),
        ("chest of drawers", "drawers"),
        ("floor lamp", "floor lamp"),
        ("leather chesterfield sofa", "chesterfield sofa"),
    ],
)
def test_everyday_words_find_the_thing_itself(words: str, first: str) -> None:
    found = [entry for _, entry in library().search(words)]
    assert found and first in found[0].name.lower(), [entry.name for entry in found[:5]]


def test_with_more_packs_added_their_words_find_their_items() -> None:
    added = Library(load_words(), every_pack())
    for words, first in (
        ("punching bag", "punching bag"),
        ("christmas tree", "christmas tree"),
        ("ping pong table", "table tennis table"),
        ("couch", "sofa"),
    ):
        assert first in added.search(words)[0][1].name.lower(), words


def test_a_car_is_found_by_the_word_car() -> None:
    assert library().search("car")[0][1].kind == "vehicle"


def test_words_that_mean_nothing_find_nothing() -> None:
    for words in ("qzxwvk", "", "   ", "!!!", "\x00", "x" * 5000):
        assert library().search(words) == []


def _become(size: tuple[float | None, float | None, float | None] = (None, None, None), **item: Any) -> str:
    entry = library().resolve(item, size).entry
    assert entry is not None
    return entry.type


def test_what_an_item_of_a_draft_becomes() -> None:
    """`item`, then `find`, then `type`, then `name`; the nearest in size among equals."""
    desk = next(entry for _, entry in library().search("desk") if entry.pack)
    assert _become(item=desk.type, find="sofa") == desk.type
    assert _become(type="wardrobe", name="Couch") == "wardrobe"
    assert _become(name="Couch") == "sofa"
    gone = library().resolve({"item": "pack:no:thing", "type": "wardrobe"}, (None, None, None))
    assert gone.item_missing and gone.entry is not None and gone.entry.type == "wardrobe"
    assert library().resolve({"name": "qzxwvk"}, (None, None, None)).entry is None
    small = library().by_type[_become((0.8, 0.5, 0.7), find="desk")]
    large = library().by_type[_become((2.0, 0.9, 0.7), find="desk")]
    assert small.size[0] < 1.1 < 1.5 < large.size[0]
    assert "desk" in small.name.lower() and "desk" in large.name.lower()


async def test_the_index_is_kept_until_a_pack_changes(hass: HomeAssistant) -> None:
    cache = LibraryCache()
    item = {"id": "thing", "name": {"en": "Flurb"}, "size": [1, 1, 1]}
    pack = {"id": "mine", "name": "Mine", "items": [item]}
    first = await cache.async_get(hass, [pack])
    # the list of packs is made anew for each call, the items are not
    assert await cache.async_get(hass, [dict(pack)]) is first
    assert isinstance(first, Library) and first.search("flurb")[0][1].type == "pack:mine:thing"
    again = await cache.async_get(hass, [{**pack, "items": [item | {"name": {"en": "Gnarl"}}]}])
    assert again is not first and again.search("gnarl") and not again.search("flurb")


def test_the_shape_asked_for_comes_first_and_round_things_stay_round() -> None:
    """find-rule.md: a rug of 2 x 1.4 m is a rectangular one; a round rug only for a round size, never an oval."""
    oblong = library().by_type[_become((2.0, 1.4, None), find="rug")]
    assert not oblong.round and oblong.size[0] != oblong.size[1]
    assert not library().by_type[_become((3.0, 2.0, None), find="rug")].round
    assert library().by_type[_become((1.6, 1.6, None), find="round rug")].round
    plan = {
        "units": "m",
        "floors": [
            {
                "furniture": [
                    {"find": "round rug", "at": [0, 0], "width": 1.6, "depth": 1.2},
                    {"find": "round rug", "at": [0, 0], "width": 1.4},
                    {"find": "round table", "at": [0, 0], "depth": 1.1},
                ]
            }
        ],
    }
    for item in measure(plan, library(), Work())[0].items:
        assert item.found.entry is not None and item.found.entry.round
        assert item.width == item.depth
    assert [item.width for item in measure(plan, library(), Work())[0].items] == [1.4, 1.4, 1.1]


@pytest.mark.parametrize(
    ("words", "found", "same"),
    [("grey corner sofa", "corner sofa", True), ("telly", "tv", True), ("couch", "sofa", True), ("sofa", "bed", False)],
)
def test_whether_an_item_is_plainly_the_thing_asked_for(words: str, found: str, same: bool) -> None:
    entry = next(entry for _, entry in library().search(found) if entry.pack == 0)
    assert same_thing(entry, words) is same
