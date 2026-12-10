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
    assert len(_items()) >= 50


def test_every_light_up_item_has_a_glow_slot_and_can_be_linked() -> None:
    lit = 0
    for item in _items():
        if not any("bind" in part for part in item["parts"]):
            continue
        lit += 1
        assert item.get("electric") is True, item["id"]
        assert item["slots"] == [{"id": "lights", "kind": "glow", "name": {"en": "Lights"}}], item["id"]
    assert lit >= 30


def test_the_advent_wreath_has_one_flame_per_sunday() -> None:
    wreath = next(i for i in _items() if i["id"] == "advent_wreath")
    assert sorted(p["advent"] for p in wreath["parts"] if "advent" in p) == [1, 2, 3, 4]


@pytest.mark.parametrize("advent", [0, 5, -1])
def test_a_flame_is_one_of_the_four_sundays(advent: int) -> None:
    item = json.loads(json.dumps(next(i for i in _items() if i["id"] == "advent_wreath")))
    next(p for p in item["parts"] if "advent" in p)["advent"] = advent
    with pytest.raises(vol.Invalid):
        packs.ITEM_SCHEMA(item)
