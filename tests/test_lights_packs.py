"""The optional Lights set, its library cards and its links to Home Assistant."""

from __future__ import annotations

from collections import defaultdict
import json
from pathlib import Path

import pytest

from custom_components.home_3d import packs

ROOT = Path(__file__).resolve().parent.parent
LIGHTS = {
    "amluto.lights-strips": 25,
    "amluto.lights-modern": 30,
    "amluto.lights-outdoor": 20,
    "amluto.lights-christmas": 25,
}


@pytest.mark.parametrize(("pack_id", "count"), LIGHTS.items())
def test_lights_import_as_optional_packs(pack_id: str, count: int) -> None:
    folder = ROOT / "packs" / pack_id
    pack = packs.verify_folder(packs.read_folder(folder))
    assert pack["id"] == pack_id
    assert pack["publisher"] == "Amluto Solutions"
    assert pack["licence"] == "MIT"
    assert pack["release"] >= 1
    assert 0 < len(pack["description"]) < 400
    assert len(pack["items"]) == count
    assert (folder / "LICENSE").is_file()
    assert not (packs.BUNDLED_DIR / pack_id).exists()


@pytest.mark.parametrize("pack_id", LIGHTS)
def test_each_lamp_has_a_link_and_an_emitter(pack_id: str) -> None:
    variants: dict[str, list[str]] = defaultdict(list)
    for path in (ROOT / "packs" / pack_id).rglob("*.json"):
        if path.name == packs.PACK_FILE:
            continue
        item = json.loads(path.read_bytes())
        assert (path.parent.parent.name, path.parent.name, path.stem) == (pack_id, item["group"], item["id"])
        assert item["group"] in {"lamp", "outdoor"}
        assert item["name"]["en"] and item["room"] and item["tags"] and item["symbol"]
        assert item["light"] and item["electric"]
        assert (item["mount"] == "wall") == ("wall_y" in item)
        assert "slots" not in item
        assert any(p.get("glow") for p in item["parts"])
        for part in item["parts"]:
            assert bool(part.get("glow")) == (part["color"] == "white"), path.stem
            assert part["color"] in item["role_names"]
        if pack_id == "amluto.lights-christmas":
            assert "christmas" in item["tags"]
        if "family" in item:
            variants[item["family"]].append(item["variant"]["en"])
    for labels in variants.values():
        assert len(labels) == len(set(labels)) > 1


def test_lights_set_and_distinct_items() -> None:
    sets = json.loads((ROOT / "tools" / "pack_sets.json").read_bytes())["sets"]
    [lights] = [s for s in sets if s["id"] == "lights"]
    assert lights["name"]["en"] == "Lights"
    assert set(lights["packs"]) == set(LIGHTS)
    items = [json.loads(f.read_bytes()) for key in LIGHTS for f in (ROOT / "packs" / key).glob("*/*.json")]
    assert len({i["id"] for i in items}) == len({i["name"]["en"] for i in items}) == sum(LIGHTS.values())
