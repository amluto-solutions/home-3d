"""The bundled celebrations pack (#608, amluto.celebrations): light slots, flickering flames and the bind checks."""

from __future__ import annotations

import json
from pathlib import Path

import pytest
import voluptuous as vol

from custom_components.home_3d import packs

CELEBRATIONS = (
    Path(__file__).resolve().parent.parent / "custom_components" / "home_3d" / "bundled_packs" / "amluto.celebrations"
)


def _items() -> list[dict]:
    return [
        json.loads(f.read_text(encoding="utf-8"))
        for f in sorted(CELEBRATIONS.rglob("*.json"))
        if f.name != packs.PACK_FILE
    ]


def _item(item_id: str) -> dict:
    return next(i for i in _items() if i["id"] == item_id)


def test_the_celebrations_pack_checks_like_an_imported_one() -> None:
    pack = packs.verify_folder(packs.read_folder(CELEBRATIONS))
    assert pack["id"] == "amluto.celebrations"
    assert pack["licence"] == "MIT"
    assert len(_items()) >= 40
    assert all("celebration" in item["tags"] for item in _items())


def test_every_light_up_item_has_one_slot_and_can_be_linked() -> None:
    lit = 0
    for item in _items():
        bound = [part["bind"] for part in item["parts"] if "bind" in part]
        if not bound:
            assert "slots" not in item, item["id"]
            continue
        lit += 1
        assert item.get("electric") is True, item["id"]
        assert len(item["slots"]) == 1, item["id"]
        assert {b["slot"] for b in bound} == {item["slots"][0]["id"]}, item["id"]
        assert all(b["kind"] == "glow" for b in bound), item["id"]
    assert lit >= 12
    assert _item("kegerator")["slots"] == [{"id": "running", "kind": "power"}]
    assert _item("bonfire")["slots"] == [{"id": "lights", "kind": "glow", "name": {"en": "Lights"}}]


def test_the_bonfire_flames_flicker() -> None:
    flames = [p for p in _item("bonfire")["parts"] if p.get("bind", {}).get("flicker")]
    assert len(flames) >= 4


def test_only_a_glowing_part_flickers() -> None:
    item = json.loads(json.dumps(_item("bonfire")))
    flame = next(p for p in item["parts"] if p.get("bind", {}).get("flicker"))
    packs.ITEM_SCHEMA(item)
    flame["bind"] = {"slot": "lights", "kind": "open", "flicker": True}
    with pytest.raises(vol.Invalid):
        packs.ITEM_SCHEMA(item)


@pytest.mark.parametrize("value", ["yes", 1.5])
def test_flicker_is_true_or_false(value: object) -> None:
    item = json.loads(json.dumps(_item("bonfire")))
    next(p for p in item["parts"] if p.get("bind", {}).get("flicker"))["bind"]["flicker"] = value
    with pytest.raises(vol.Invalid):
        packs.ITEM_SCHEMA(item)
