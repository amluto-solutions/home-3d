"""The bundled festive pack (#598, amluto.festive): Christmas items with light slots and Advent flames."""

from __future__ import annotations

import json
from pathlib import Path

import pytest
import voluptuous as vol

from custom_components.home_3d import packs

FESTIVE = Path(__file__).resolve().parent.parent / "custom_components" / "home_3d" / "bundled_packs" / "amluto.festive"


def _items() -> list[dict]:
    return [
        json.loads(f.read_text(encoding="utf-8")) for f in sorted(FESTIVE.rglob("*.json")) if f.name != packs.PACK_FILE
    ]


def test_the_festive_pack_checks_like_an_imported_one() -> None:
    pack = packs.verify_folder(packs.read_folder(FESTIVE))
    assert pack["id"] == "amluto.festive"
    assert pack["licence"] == "MIT"


def _is_tree(item: dict) -> bool:
    return "christmas tree" in item["tags"]


def test_the_pack_has_at_least_20_trees_and_80_other_items() -> None:
    items = _items()
    trees = [i for i in items if _is_tree(i)]
    assert len(trees) >= 20
    assert len(items) - len(trees) >= 80
    # a tree is more than a recoloured copy: no two have the same size and number of parts
    shapes = [(tuple(i["size"]), len(i["parts"])) for i in trees]
    assert len(set(shapes)) >= 20
    assert all(any("bind" in p for p in i["parts"]) for i in trees), "every Christmas tree lights"


def test_ids_and_names_are_unique_and_items_stay_light() -> None:
    items = _items()
    assert len({i["id"] for i in items}) == len(items)
    names = [i["name"]["en"] if isinstance(i["name"], dict) else i["name"] for i in items]
    assert len(set(names)) == len(names)
    for item in items:
        assert len(item["parts"]) <= 60, item["id"]
        assert not any(field in part for part in item["parts"] for field in ("reel", "rim")), item["id"]


def test_every_kind_of_the_collection_is_there() -> None:
    """The lists of #427, one id for each line that came with it."""
    ids = {i["id"] for i in _items()}
    wanted = [
        "stocking_green_velvet",
        "stocking_cable_knit",
        "stocking_nordic",
        "stocking_striped",
        "stocking_name",
        "stocking_mini_mantel",
        "stockings_pair",
        "stocking_elf_boot",
        "stocking_pet_paw",
        "bauble_hanging_red",
        "bauble_hanging_gold",
        "bauble_hanging_silver",
        "bauble_hanging_blue",
        "bauble_hanging_striped",
        "glass_icicles_window",
        "snowflakes_hanging",
        "bells_hanging",
        "candy_canes_crossed",
        "gingerbread_men_garland",
        "robin_hanging",
        "wooden_star_hanging",
        "wreath_berry",
        "wreath_pinecone",
        "wreath_gold_bow",
        "wreath_eucalyptus",
        "garland_pine_180",
        "garland_frosted_180",
        "garland_berry_240",
        "gift_box_red_large",
        "gift_box_gold_round",
        "gift_box_striped",
        "santa_sack",
        "presents_stack",
        "nutcracker",
        "snow_globe",
        "ceramic_house_lit",
        "train_set",
        "christmas_table_runner",
        "christmas_mantel_clock",
        "string_lights_wall_cool",
        "string_lights_wall_red_green",
        "micro_lights_copper_wall",
        "candle_clip_lights",
        "bulb_string_outdoor_500",
        "wooden_sledge",
        "porch_lantern_festive",
        "snowflake_stake_lit",
        "winter_doormat",
        "letterbox_christmas",
        "porch_sign_joy",
        "santa_figure_120",
        "elf_figure_60",
        "angel_figure_lit",
        "polar_bear_lit",
        "penguin_pair",
        "robin_on_log",
        "carol_singers",
        "christmas_cushion",
        "christmas_wall_sign",
        "merry_christmas_door_sign",
        "christmas_mugs",
        "winter_rug_120x170",
    ]
    assert [i for i in wanted if i not in ids] == []


def test_every_light_up_item_has_a_glow_slot_and_can_be_linked() -> None:
    lit = 0
    for item in _items():
        if not any("bind" in part for part in item["parts"]):
            continue
        lit += 1
        assert item.get("electric") is True, item["id"]
        assert item["slots"] == [{"id": "lights", "kind": "glow", "name": {"en": "Lights"}}], item["id"]
    assert lit >= 50


def test_the_advent_wreath_has_one_flame_per_sunday() -> None:
    wreath = next(i for i in _items() if i["id"] == "advent_wreath")
    assert sorted(p["advent"] for p in wreath["parts"] if "advent" in p) == [1, 2, 3, 4]


@pytest.mark.parametrize("advent", [0, 5, -1])
def test_a_flame_is_one_of_the_four_sundays(advent: int) -> None:
    item = json.loads(json.dumps(next(i for i in _items() if i["id"] == "advent_wreath")))
    next(p for p in item["parts"] if "advent" in p)["advent"] = advent
    with pytest.raises(vol.Invalid):
        packs.ITEM_SCHEMA(item)
