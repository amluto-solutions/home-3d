"""The names of the items in our packs that do not ship (#726): the built list, and what the library is told."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import build_bundled
from homeassistant.core import HomeAssistant
from pack_source import PACKS
import pytest
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.home_3d import pack_names
from custom_components.home_3d.const import DOMAIN
from custom_components.home_3d.packs_left import PACKS_LEFT
from tests.all_packs import left_packs

NEVER_SHIPPED = (
    "amluto.electrical",
    "amluto.european-home",
    "amluto.windows",
    "amluto.easter",
    "amluto.garden-kitchen",
    "amluto.garden-living",
    "amluto.garden-tools",
    "amluto.garden-water",
    "amluto.lights-christmas",
    "amluto.lights-modern",
    "amluto.lights-outdoor",
    "amluto.lights-strips",
    "amluto.valentine",
)


def test_the_names_list_is_up_to_date() -> None:
    assert build_bundled.NAMES.read_bytes() == build_bundled.names_text(), "run python tools/build_bundled.py"


def test_with_every_pack_shipped_the_list_is_empty() -> None:
    everything = tuple(p.parent.name for p in PACKS.glob("*/pack.json"))
    assert json.loads(build_bundled.names_text(shipped=everything)) == {"packs": []}


def test_the_list_names_every_item_of_the_packs_that_do_not_ship() -> None:
    names = build_bundled.NAMES.read_bytes()
    listed = {pack["id"]: pack for pack in json.loads(names)["packs"]}
    furniture = {p.parent.name for p in PACKS.glob("*/pack.json") if "kind" not in json.loads(p.read_text("utf-8"))}
    left = furniture - {*build_bundled.SHIPPED, *build_bundled.UNPUBLISHED}
    assert set(listed) == left and "amluto.hobby" in left
    for pack_id, pack in listed.items():
        items = build_bundled.fp3dpack.check(PACKS / pack_id)["items"]
        assert [i["id"] for i in pack["items"]] == [i["id"] for i in items]
        for named, item in zip(pack["items"], items, strict=True):
            assert named["name"] == item["name"] and named["group"] == item["group"]
            assert not {"size", "parts", "recipe"} & set(named)
            # a tag that is left out is in the words that are searched anyway
            said = build_bundled._words(" ".join([item["id"], *item["name"].values()]))
            for tag in set(item.get("tags") or []) - set(named.get("tags") or []):
                assert build_bundled._words(tag) <= said, (item["id"], tag)
    # Keep the offline index compact as the catalogue grows. The previous budget
    # allowed just under 198 bytes per item, including pack headers and separators.
    count = sum(len(pack["items"]) for pack in listed.values())
    assert len(names) < 195 * count


def test_the_names_of_the_packs_that_left_are_those_of_the_list() -> None:
    """The message to an editor (#729) and the search name them alike; NEVER_SHIPPED came as packs only."""
    names = {pack["id"]: pack["name"] for pack in pack_names.load_names(set())}
    assert names == PACKS_LEFT | {pack_id: names[pack_id] for pack_id in NEVER_SHIPPED}


def test_only_packs_that_are_not_installed_are_named() -> None:
    everything = {pack["id"] for pack in pack_names.load_names(set())}
    left = {pack["id"] for pack in pack_names.load_names({"amluto.hobby", "acme.own"})}
    assert everything - left == {"amluto.hobby"}


def test_a_list_that_cannot_be_read_names_nothing(tmp_path: Path, caplog: pytest.LogCaptureFixture) -> None:
    assert pack_names.load_names(set(), tmp_path / "missing.json") == []
    for text in ("{", "[]", '{"packs": 1}'):
        (tmp_path / "bad.json").write_text(text, encoding="utf-8")
        assert pack_names.load_names(set(), tmp_path / "bad.json") == []
    assert "bad.json cannot be read" in caplog.text


async def test_everybody_may_ask_for_the_names(
    hass: HomeAssistant, hass_ws_client: Any, hass_read_only_access_token: str
) -> None:
    entry = MockConfigEntry(domain=DOMAIN)
    entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    client = await hass_ws_client(hass, hass_read_only_access_token)

    async def ask() -> list[str]:
        await client.send_json_auto_id({"type": "home_3d/packs/names"})
        answer = await client.receive_json()
        assert answer["success"], answer
        return [pack["id"] for pack in answer["result"]["packs"]]

    # only the packs that do not come with Home 3D, and of those only the ones that are not added yet
    everything = sorted([*PACKS_LEFT, *NEVER_SHIPPED])
    assert await ask() == everything
    [hobby] = left_packs("amluto.hobby")
    added = {key: value for key, value in hobby.items() if key != "bundled"}
    await hass.data[DOMAIN].async_add_pack(added, {"files": {}})
    assert await ask() == [pack for pack in everything if pack != "amluto.hobby"]
