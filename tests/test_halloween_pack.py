"""The bundled Halloween pack (#601, amluto.halloween): pumpkins with glowing carved faces, a graveyard, decorations."""

from __future__ import annotations

import json
from pathlib import Path

from custom_components.home_3d import packs

HALLOWEEN = (
    Path(__file__).resolve().parent.parent / "custom_components" / "home_3d" / "bundled_packs" / "amluto.halloween"
)
JACKS = ["jack_o_lantern_small", "jack_o_lantern_medium", "jack_o_lantern_large", "jack_o_lantern_stack_3"]


def _items() -> list[dict]:
    return [
        json.loads(f.read_text(encoding="utf-8"))
        for f in sorted(HALLOWEEN.rglob("*.json"))
        if f.name != packs.PACK_FILE
    ]


def test_the_halloween_pack_checks_like_an_imported_one() -> None:
    pack = packs.verify_folder(packs.read_folder(HALLOWEEN))
    assert pack["id"] == "amluto.halloween"
    assert pack["licence"] == "MIT"
    assert len(_items()) >= 29


def test_every_item_is_seasonal_and_english_only() -> None:
    for item in _items():
        assert "halloween" in item["tags"] and "seasonal 31 Oct" in item["tags"], item["id"]
        assert list(item["name"]) == ["en"], item["id"]


def test_every_light_up_item_has_a_glow_slot_and_can_be_linked() -> None:
    lit = 0
    for item in _items():
        bound = [part for part in item["parts"] if "bind" in part]
        if not bound:
            assert "slots" not in item, item["id"]
            continue
        lit += 1
        assert item.get("electric") is True, item["id"]
        assert item["slots"] == [{"id": "lights", "kind": "glow", "name": {"en": "Lights"}}], item["id"]
        assert all(part["bind"]["slot"] == "lights" and part["bind"]["kind"] == "glow" for part in bound), item["id"]
    assert lit >= 16


def test_the_carved_faces_are_glowing_orange_cut_outs_with_an_inner_glow() -> None:
    by_id = {item["id"]: item for item in _items()}
    for item_id in JACKS:
        parts = by_id[item_id]["parts"]
        faces = [p for p in parts if p["shape"] == "poly" and "bind" in p]
        assert len(faces) >= 8, item_id
        assert {p["color"] for p in faces} == {"#ff9a2e"}, item_id
        assert any(p["shape"] == "lathe" and "bind" in p for p in parts), item_id
    # sizes grow from the small one to the large one
    widths = [by_id[i]["size"][0] for i in JACKS[:3]]
    assert widths == sorted(widths)
