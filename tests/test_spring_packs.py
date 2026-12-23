"""The Easter (#718) and Valentine's Day (#719) packs in packs/: packs of their own, not bundled."""

from __future__ import annotations

import json
from pathlib import Path

import pytest

from custom_components.home_3d import packs

ROOT = Path(__file__).resolve().parent.parent
SPRING = ("amluto.easter", "amluto.valentine")


def _files(pack_id: str) -> list[Path]:
    return sorted(f for f in (ROOT / "packs" / pack_id).rglob("*.json") if f.name != packs.PACK_FILE)


def _items(pack_id: str) -> list[dict]:
    return [json.loads(f.read_text(encoding="utf-8")) for f in _files(pack_id)]


@pytest.mark.parametrize("pack_id", SPRING)
def test_the_pack_checks_like_an_imported_one(pack_id: str) -> None:
    pack = packs.verify_folder(packs.read_folder(ROOT / "packs" / pack_id))
    assert pack["id"] == pack_id
    assert pack["publisher"] == "Amluto Solutions"
    assert pack["licence"] == "MIT"
    assert pack["release"] >= 1
    if pack["release"] > 1:  # a later release says what changed
        assert pack["release_note"].startswith(f"Release {pack['release']}:")
    assert len(pack["description"]) < 400
    assert len(pack["items"]) == 23
    assert (ROOT / "packs" / pack_id / "LICENSE").is_file()
    assert not (packs.BUNDLED_DIR / pack_id).exists()


@pytest.mark.parametrize("pack_id", SPRING)
def test_every_item_sits_in_its_category_folder(pack_id: str) -> None:
    for path in _files(pack_id):
        item = packs.ITEM_SCHEMA(json.loads(path.read_text(encoding="utf-8")))
        assert path.parent.parent.name == pack_id
        assert (item["id"], item["group"]) == (path.stem, path.parent.name)
        assert item["name"].get("en")
        assert "celebration" in item["tags"]
        assert "amluto.celebrations" not in path.read_text(encoding="utf-8")


@pytest.mark.parametrize("pack_id", SPRING)
def test_every_light_up_item_has_one_slot_and_can_be_linked(pack_id: str) -> None:
    lit = 0
    for item in _items(pack_id):
        bound = [part["bind"] for part in item["parts"] if "bind" in part]
        if not bound:
            assert "slots" not in item, item["id"]
            continue
        lit += 1
        assert item.get("electric") is True, item["id"]
        assert len(item["slots"]) == 1, item["id"]
        assert {b["slot"] for b in bound} == {item["slots"][0]["id"]}, item["id"]
        assert all(b["kind"] == "glow" for b in bound), item["id"]
    assert lit >= 1


def test_no_item_id_is_also_in_the_celebrations_pack() -> None:
    bundled = {f.stem for f in (packs.BUNDLED_DIR / "amluto.celebrations").rglob("*.json") if f.name != packs.PACK_FILE}
    spring = [f.stem for pack_id in SPRING for f in _files(pack_id)]
    assert not bundled & set(spring)
    assert len(spring) == len(set(spring))
