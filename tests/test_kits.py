"""Kits (#595): a kit item is a custom item with the kit's parameters and the recipe the kit built. It may have more
parts than a hand-made item, an opening cut for a stair, and its placed copies take its size."""

from __future__ import annotations

from homeassistant.core import HomeAssistant
import pytest
import voluptuous as vol

from custom_components.home_3d import packs
from custom_components.home_3d.recipes import kit_sizes, with_recipes
from tests.test_init import _setup

STEP = {"shape": "box", "x": 0, "z": 0, "w": 1, "d": 0.1, "y": 0, "h": 0.05, "color": "wood"}

STAIR = {
    "id": "oak_stairs",
    "name": {"en": "Oak stairs"},
    "size": [0.9, 3.2, 2.6],
    "hole": True,
    "parts": [{**STEP, "z": -0.45 + i * 0.07, "y": i * 0.075} for i in range(13)] * 8,
    "opening": [[[-0.5, -0.5], [0.5, -0.5], [0.5, 0.1], [-0.5, 0.1]]],
    "kit": {"id": "stairs", "params": {"shape": "straight", "rise": 2.6, "width": 0.9, "led": False}},
}


def test_a_kit_item_may_have_more_parts_and_an_opening() -> None:
    assert len(STAIR["parts"]) > packs.MAX_PARTS
    packs.ITEM_SCHEMA(STAIR)
    # without its kit the same item is too big for a hand-made one
    plain = {k: v for k, v in STAIR.items() if k != "kit"}
    with pytest.raises(vol.Invalid):
        packs.ITEM_SCHEMA(plain)
    packs.ITEM_SCHEMA({**plain, "parts": STAIR["parts"][: packs.MAX_PARTS]})


@pytest.mark.parametrize(
    "bad",
    [
        {**STAIR, "parts": [STEP] * (packs.MAX_KIT_PARTS + 1)},
        {**STAIR, "opening": [[[-0.5, -0.5], [0.7, -0.5], [0.5, 0.1]]]},
        {**STAIR, "opening": [[[-0.5, -0.5], [0.5, -0.5]]]},
        {**STAIR, "kit": {"id": "Not An Id", "params": {}}},
        {**STAIR, "kit": {"id": "stairs"}},
        {**STAIR, "kit": {"id": "stairs", "params": {"x": "y" * packs.MAX_KIT_PARAMS}}},
    ],
)
def test_a_broken_kit_item_is_refused(bad: dict) -> None:
    with pytest.raises(vol.Invalid):
        packs.ITEM_SCHEMA(bad)


def test_placed_copies_of_a_kit_item_take_its_size() -> None:
    type_ = "pack:household.custom:oak_stairs"
    pack = {"id": "household.custom", "custom": True, "items": [STAIR]}
    building = {
        "floors": [
            {
                "id": "g",
                "furniture": [
                    {"id": "a", "type": type_, "w": 1, "d": 3, "h": 2.6},
                    {"id": "b", "type": "sofa", "w": 2, "d": 1, "h": 1},
                ],
            },
        ],
    }
    out = with_recipes(building, None, [pack])
    stairs, sofa = out["floors"][0]["furniture"]
    assert (stairs["w"], stairs["d"], stairs["h"]) == (0.9, 3.2, 2.6)
    assert sofa is building["floors"][0]["furniture"][1]
    # once the copies have it, the building is returned as it is
    assert kit_sizes(out) is out


async def test_a_kit_item_saves_and_comes_back_whole(hass: HomeAssistant, hass_ws_client) -> None:
    await _setup(hass)
    client = await hass_ws_client(hass)
    await client.send_json_auto_id({"type": "home_3d/items/save", "item": STAIR})
    result = await client.receive_json()
    assert result["success"], result
    item = result["result"]["item"]
    assert item["kit"] == STAIR["kit"]
    assert item["opening"] == STAIR["opening"]
    assert len(item["parts"]) == len(STAIR["parts"])
