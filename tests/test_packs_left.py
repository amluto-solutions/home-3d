"""Home 3D 2.0 ships nine packs instead of 20 (#728), four styles instead of 12 and five languages instead of 19
(#791): nobody's home changes, and an editor is told once (#729).

tests/fixtures/upgrade/<version>.json.gz is what that release itself stored for a home with items of every pack it had:
painted items, a lamp with a light, a parking spot with two cars and a filled rack. No test reaches the network.
"""

from __future__ import annotations

import copy
import gzip
import io
import json
from pathlib import Path
from typing import Any
import zipfile

from homeassistant.core import HomeAssistant
from homeassistant.setup import async_setup_component
import pytest
from pytest_homeassistant_custom_component.common import MockConfigEntry, flush_store

from custom_components.home_3d.const import DATA_PACK_UPDATES, DOMAIN, STORAGE_KEY_PACK_UPDATES
from custom_components.home_3d.packs import BUNDLED_DIR, load_bundled, load_languages, source_of_folder
from custom_components.home_3d.packs_left import (
    PACKS_LEFT,
    STYLE_PACKS_LEFT,
    STYLES_LEFT,
    anything_placed,
    load_languages_left,
    packs_used,
)
from custom_components.home_3d.recipes import MAX_RECIPES, recipe_copy, with_recipes, without_copy
from custom_components.home_3d.storage import _loaded_plan
from tests.all_packs import SHIPPED, every_pack, left_packs, packs_of_all_kinds, with_old_languages, with_old_packs

UPGRADE = Path(__file__).parent / "fixtures" / "upgrade"
VERSIONS = ("1.3.0", "1.12.0", "1.25.0")
PLANT = "pack:amluto.outdoor-plants:silver_birch_young"
LATHE = next(f"pack:{p['id']}:{p['items'][0]['id']}" for p in every_pack() if p["id"] == "amluto.workshop")


def _old_store(version: str) -> dict[str, Any]:
    return json.loads(gzip.decompress((UPGRADE / f"{version}.json.gz").read_bytes()))


def _old_plan(version: str) -> dict[str, Any]:
    [plan] = [value["data"]["building"] for key, value in _old_store(version).items() if key.endswith(".building")]
    return plan


def _item(n: int, type_: str) -> dict[str, Any]:
    return {"id": f"i{n}", "type": type_, "x": n % 50, "z": n // 50, "rotation": 0, "w": 1, "d": 1, "h": 1}


def _plan(*types: str) -> dict[str, Any]:
    floor = {"id": "f1", "name": "Ground floor", "elevation": 0, "height": 2.5, "cut_height": 1.15}
    empty: dict[str, Any] = {"rooms": [], "openings": [], "placements": [], "background": None}
    furniture = [_item(n, type_) | {"variant": None} for n, type_ in enumerate(types)]
    settings = {"wall_exterior": 0.24, "wall_interior": 0.12, "grid": 0.05}
    return {"version": 1, "settings": settings, "floors": [{**floor, **empty, "furniture": furniture}]}


async def _start(hass: HomeAssistant) -> MockConfigEntry:
    await async_setup_component(hass, "http", {})
    entry = MockConfigEntry(domain=DOMAIN, data={})
    entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done(wait_background_tasks=True)
    return entry


async def _restart(hass: HomeAssistant, entry: MockConfigEntry) -> None:
    await _flush(hass)
    assert await hass.config_entries.async_reload(entry.entry_id)
    await hass.async_block_till_done(wait_background_tasks=True)


async def _flush(hass: HomeAssistant) -> None:
    data = hass.data[DOMAIN]
    for store in (*(home._building_store for home in data.homes.values()), data._pack_store):
        await flush_store(store)


async def _call(client, **msg) -> dict:
    await client.send_json_auto_id(msg)
    result = await client.receive_json()
    assert result["success"], result
    return result["result"]


async def _get(client) -> dict:
    return await _call(client, type="home_3d/building/get")


# ---------------------------------------------------------------------------- what ships


def test_the_nine_packs_are_the_ones_that_ship() -> None:
    assert [p["id"] for p in load_bundled()] == sorted(SHIPPED) and len(SHIPPED) == 9
    # a pack of 1.x either still ships or is one an editor is told about; the names are those of the packs
    assert not {*SHIPPED} & {*PACKS_LEFT} and len(PACKS_LEFT) == 11
    assert {p["id"]: p["name"] for p in left_packs()} == PACKS_LEFT


def test_the_nine_stay_small() -> None:
    """A limit for later packs: at most 500 kB in the download and 2,000 items."""
    zipped = io.BytesIO()
    with zipfile.ZipFile(zipped, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as archive:
        for path in sorted(BUNDLED_DIR.glob("*.json")):
            archive.write(path, path.name)
    assert zipped.tell() <= 500_000
    assert sum(len(p["items"]) for p in load_bundled()) <= 2_000


# ---------------------------------------------------------------------------- homes from before


def test_a_home_with_every_item_of_all_packs_is_the_same_with_nine() -> None:
    """The most a home can hold, several times over: each item with the copy a 1.x gave it."""
    everything = every_pack()
    types = [f"pack:{p['id']}:{i['id']}" for p in everything for i in p["items"]]
    assert len(types) > 4_000
    nine = load_bundled()
    for start in range(0, len(types), MAX_RECIPES):
        bare = _plan(*types[start : start + 1000])
        # a floor holds 1,000 items
        [floor] = bare["floors"]
        rest = [
            _item(n, type_) | {"variant": None}
            for n, type_ in enumerate(types[start + 1000 : start + MAX_RECIPES], 1000)
        ]
        if rest:
            bare["floors"].append({**floor, "id": "f2", "name": "First floor", "elevation": 2.5, "furniture": rest})
        before = with_recipes(bare, None, everything)
        assert len(before["recipes"]) == len(types[start : start + MAX_RECIPES])
        stored = json.dumps(before)
        with_all, *_ = _loaded_plan(json.loads(stored), everything, {})
        after, problem, _, _ = _loaded_plan(json.loads(stored), nine, {})
        # compared first: the difference of two such plans takes pytest minutes to write
        same = (after == with_all, after["recipes"] == before["recipes"])
        assert problem is None and same == (True, True)
        # an editor's save that sends no copies keeps them too
        kept = with_recipes(bare, after["recipes"], nine)["recipes"] == before["recipes"]
        assert kept


@pytest.mark.parametrize("version", VERSIONS)
async def test_a_home_of_an_older_version_does_not_change(
    hass: HomeAssistant, hass_ws_client, hass_storage: dict[str, Any], version: str
) -> None:
    """Straight from 1.3.0, 1.12.0 and 1.25.0, without internet: the furniture, its colours, links, cars and racks."""
    old = _old_plan(version)
    hass_storage.update(_old_store(version))
    entry = await _start(hass)
    client = await hass_ws_client(hass)
    answer = await _get(client)
    new = answer["building"]
    furniture = old["floors"][0]["furniture"]
    assert len(new["floors"][0]["furniture"]) == len(furniture) > 40
    for was, now in zip(furniture, new["floors"][0]["furniture"], strict=True):
        assert {key: now.get(key) for key in was} == was
    assert new["recipes"] == old["recipes"] and without_copy(new) == set()
    assert {p["id"] for p in hass.data[DOMAIN].offered_packs if p.get("items")} == set(SHIPPED)

    # it says what the home uses, and only that
    left = {type_.split(":")[1] for type_ in old["recipes"]} - set(SHIPPED)
    assert set(answer["packs_left"]["used"]) == left and "amluto.unifi" in left
    assert answer["packs_left"]["ships"] == 9

    # an editor's save, a restart, and the same home again
    new["floors"][0]["name"] = "Downstairs"
    saved = await _call(client, type="home_3d/building/save", building={**new, "recipes": {}})
    assert saved["recipes"] == old["recipes"] and "missing" not in saved
    await _restart(hass, entry)
    again = (await _get(client))["building"]
    assert again["recipes"] == old["recipes"]
    assert again["floors"][0]["furniture"] == new["floors"][0]["furniture"]


@pytest.mark.parametrize("version", VERSIONS)
async def test_a_backup_of_an_older_version_restores_whole(hass: HomeAssistant, hass_ws_client, version: str) -> None:
    await _start(hass)
    client = await hass_ws_client(hass)
    old = _old_plan(version)
    await _call(client, type="home_3d/backup/import", building=copy.deepcopy(old))
    new = (await _get(client))["building"]
    assert new["recipes"] == old["recipes"] and without_copy(new) == set()
    assert [i["type"] for i in new["floors"][0]["furniture"]] == [i["type"] for i in old["floors"][0]["furniture"]]


async def test_undo_brings_back_the_last_item_of_a_pack_that_left(hass: HomeAssistant, hass_ws_client) -> None:
    """The last birch is deleted and saved, then the editor undoes it: it still has the plan with the copy."""
    with with_old_packs():
        entry = await _start(hass)
    client = await hass_ws_client(hass)
    await _call(client, type="home_3d/building/save", building=_plan(PLANT, LATHE))
    await _restart(hass, entry)
    before = (await _get(client))["building"]
    gone = copy.deepcopy(before)
    gone["floors"][0]["furniture"].pop(0)
    saved = await _call(client, type="home_3d/building/save", building=gone)
    assert list(saved["recipes"]) == [LATHE]
    saved = await _call(client, type="home_3d/building/save", building=before)
    assert set(saved["recipes"]) == {PLANT, LATHE} and "missing" not in saved
    await _restart(hass, entry)
    assert (await _get(client))["building"] == before


# ---------------------------------------------------------------------------- the message


async def test_an_editor_is_told_once(
    hass: HomeAssistant, hass_ws_client, hass_storage: dict[str, Any], hass_read_only_access_token: str
) -> None:
    with with_old_packs():
        entry = await _start(hass)
    client = await hass_ws_client(hass)
    await _call(client, type="home_3d/building/save", building=_plan(PLANT, LATHE, LATHE))
    # the store of 1.25 does not know the message
    hass_storage.pop(STORAGE_KEY_PACK_UPDATES, None)
    await _restart(hass, entry)

    left = (await _get(client))["packs_left"]
    # the pack with the most items first
    assert left["used"] == ["amluto.workshop", "amluto.outdoor-plants"]
    assert left["names"] == PACKS_LEFT | STYLE_PACKS_LEFT and left["ships"] == 9
    # somebody who only looks is not told, and cannot answer
    viewer = await hass_ws_client(hass, hass_read_only_access_token)
    assert "packs_left" not in await _get(viewer)
    await viewer.send_json_auto_id({"type": "home_3d/packs/left_told"})
    assert not (await viewer.receive_json())["success"]
    # it waits for an answer, also over a restart
    await _restart(hass, entry)
    assert "packs_left" in await _get(client)
    await _call(client, type="home_3d/packs/left_told")
    assert "packs_left" not in await _get(client)
    await _restart(hass, entry)
    assert "packs_left" not in await _get(client)


async def test_a_pack_that_was_added_from_github_stays_and_is_not_named(
    hass: HomeAssistant, hass_ws_client, hass_storage: dict[str, Any]
) -> None:
    """In 1.x somebody took a newer release of two bundled packs; one is pinned, and one can go back to the bundled
    release, which is not there any more."""
    with with_old_packs():
        entry = await _start(hass)
    client = await hass_ws_client(hass)
    data = hass.data[DOMAIN]
    [plants] = left_packs("amluto.outdoor-plants")
    newer = {key: value for key, value in plants.items() if key != "bundled"} | {"release": 99}
    origin = {"type": "github", "owner": "amluto-solutions", "url": "https://github.com/amluto-solutions/home-3d-packs"}
    await data.async_add_pack(newer, {"origin": origin, "files": {}})
    await _call(client, type="home_3d/building/save", building=_plan(PLANT))
    await _flush(hass)
    hass_storage[STORAGE_KEY_PACK_UPDATES] = {
        "version": 1,
        "minor_version": 1,
        "key": STORAGE_KEY_PACK_UPDATES,
        "data": {
            "pinned": ["amluto.unifi"],
            "previous": {pack: {"id": pack, "release": 1, "bundled": True} for pack in ("amluto.outdoor-plants",)},
        },
    }
    assert await hass.config_entries.async_unload(entry.entry_id)
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done(wait_background_tasks=True)

    offered = {p["id"]: p["release"] for p in hass.data[DOMAIN].offered_packs}
    assert offered["amluto.outdoor-plants"] == 99
    updates = hass.data[DATA_PACK_UPDATES]
    assert updates.previous == {} and updates.pinned == {"amluto.unifi"}
    left = (await _get(client))["packs_left"]
    assert left["used"] == ["amluto.unifi"] and "amluto.outdoor-plants" not in left["names"]


async def test_a_new_install_has_nothing_to_be_told(hass: HomeAssistant, hass_ws_client) -> None:
    """Offline: the nine packs, the Sample Home whole, and no message, also not after the first item."""
    entry = await _start(hass)
    client = await hass_ws_client(hass)
    assert "packs_left" not in await _get(client)
    listed = (await _call(client, type="home_3d/packs/list"))["packs"]
    assert {p["id"] for p in listed if p.get("items")} == set(SHIPPED)
    home = (await _call(client, type="home_3d/homes/load_sample"))["home"]["id"]
    sample = (await _call(client, type="home_3d/building/get", home_id=home))["building"]
    assert without_copy(sample) == set() and packs_used([sample]) == []
    await _restart(hass, entry)
    assert "packs_left" not in await _get(client)


def test_what_a_home_uses() -> None:
    assert packs_used([_plan("sofa")]) == [] and packs_used([]) == []
    assert packs_used([_plan(PLANT), _plan(LATHE, LATHE)], pinned=["amluto.unifi", "test.other"]) == [
        "amluto.workshop",
        "amluto.outdoor-plants",
        "amluto.unifi",
    ]
    # a plan that cannot be read says nothing, and is no new install
    assert packs_used([{"floors": 3}]) == []
    assert anything_placed([{"floors": 3}]) and anything_placed([_plan("sofa")]) and not anything_placed([_plan()])


# ---------------------------------------------------------------------------- styles and languages (#791)


def _with_styles(**settings: str | None) -> dict[str, Any]:
    plan = _plan("sofa")
    plan["settings"] |= settings
    plan["views"] = [{"id": "v1", "name": "Evening", "style": "focus", "floor": None, "room": None}]
    return plan


async def test_a_home_with_styles_that_left_keeps_them(hass: HomeAssistant, hass_ws_client) -> None:
    """Without internet, over an update, a save, a restart and a backup: the ids stay as an older Home 3D reads them,
    and the page has their values (frontend/src/looks.test.ts)."""
    with with_old_packs(), with_old_languages():
        entry = await _start(hass)
    client = await hass_ws_client(hass)
    chosen = {
        "style_day": "cozy",
        "style_evening": "evening",
        "style_night": "synthwave",
        "style_entity": "input_text.a",
    }
    await _call(client, type="home_3d/building/save", building=_with_styles(**chosen))
    before = (await _get(client))["building"]
    await _restart(hass, entry)
    after = await _get(client)
    assert after["building"] == before and after["pack_styles"] == []
    assert {key: after["building"]["settings"][key] for key in chosen} == chosen
    assert after["building"]["views"][0]["style"] == "focus"
    # the message names their packs, after the furniture
    assert packs_used([before, _plan(PLANT)]) == ["amluto.outdoor-plants", "amluto.style-cozy", "amluto.style-night"]
    # an old backup
    await _call(client, type="home_3d/backup/import", building=copy.deepcopy(before))
    assert (await _get(client))["building"]["settings"] == before["settings"]
    # back to 1.25: nothing in the plan is new to it
    with with_old_packs(), with_old_languages():
        await _restart(hass, entry)
        assert (await _get(client))["building"]["settings"] == before["settings"]


def test_each_style_that_left_is_in_its_pack() -> None:
    assert {ref.split("/")[0] for ref in STYLES_LEFT.values()} == set(STYLE_PACKS_LEFT)
    found = {p["id"]: p for p in packs_of_all_kinds() if p["id"] in STYLE_PACKS_LEFT}
    for old, ref in STYLES_LEFT.items():
        pack_id, style_id = ref.split("/")
        assert style_id == old
        if found:
            assert style_id in {s["id"] for s in found[pack_id]["styles"]}
    assert {p["id"]: p["name"] for p in found.values()} in ({}, STYLE_PACKS_LEFT)


async def test_an_editor_is_offered_their_language_once(
    hass: HomeAssistant, hass_ws_client, hass_storage: dict[str, Any], hass_read_only_access_token: str
) -> None:
    with with_old_packs(), with_old_languages():
        entry = await _start(hass)
    client = await hass_ws_client(hass)

    async def language(code: str, by=client) -> dict:
        return await _call(by, type="home_3d/languages/get", language=code)

    assert len((await language("sv"))["strings"]) > 5000 and "offer" not in await language("sv")
    await _restart(hass, entry)
    # English until the pack is there, and the message in Swedish
    got = await language("sv")
    assert got["strings"] == {} and got["offer"]["id"] == "amluto.lang-sv" and got["offer"]["name"] == "Svenska"
    assert got["offer"]["texts"]["lang_offer"].endswith("svenska.") and "{packs}" in got["offer"]["texts"]["left_text"]
    # a page that kept the texts of 1.25 does not go on with them
    assert (await language("sv"))["hash"] != ""
    for code in ("de", "fr", "es", "nl", "ja"):
        assert "offer" not in await language(code), code
    # a wall tablet sees English and no message
    viewer = await hass_ws_client(hass, hass_read_only_access_token)
    assert "offer" not in await language("sv", viewer)

    # answered: not again, also after a restart; another language is another person's
    await _call(client, type="home_3d/packs/left_told", language="sv")
    await _restart(hass, entry)
    assert "offer" not in await language("sv") and (await language("da"))["offer"]["id"] == "amluto.lang-da"


async def test_the_offer_goes_when_the_language_is_there(hass: HomeAssistant, hass_ws_client) -> None:
    await _start(hass)
    client = await hass_ws_client(hass)
    pack = next(p for p in packs_of_all_kinds() if p["id"] == "amluto.lang-sv")
    data = hass.data[DOMAIN]
    await data.async_add_pack(pack, {"origin": {"type": "github", "owner": "amluto-solutions"}, "files": {}})
    got = await _call(client, type="home_3d/languages/get", language="sv")
    # whole: the texts that only our own packs may word are in use too
    assert got["strings"] == pack["strings"] and "offer" not in got
    # somebody else's pack for the language does as well
    await data.async_remove_pack("amluto.lang-sv")
    head = {"format": "home3d-pack", "version": 2, "kind": "language", "language": "sv", "id": "acme.lang-sv"}
    files = {
        "pack.json": json.dumps({**head, "name": "Svenska", "publisher": "Acme", "licence": "MIT"}),
        "strings.json": json.dumps({"view": "Hus"}),
    }
    await _call(client, type="home_3d/packs/import", files=files)
    assert "offer" not in await _call(client, type="home_3d/languages/get", language="sv")
    assert source_of_folder(files)["files"] == files


def test_every_language_that_does_not_ship_has_its_offer() -> None:
    offered = load_languages_left()
    left = {p["language"]: p for p in packs_of_all_kinds() if p.get("kind") == "language"}
    assert offered.keys() == left.keys() and len(offered) == 14
    assert not offered.keys() & {p["language"] for p in load_languages()}
    english = {"Home 3D is available in English.", "Your home has not changed.", "Not now", "Add"}
    for code, offer in offered.items():
        assert (offer["id"], offer["name"]) == (left[code]["id"], left[code]["name"])
        assert not english & set(offer["texts"].values()), code
        for key in ("left_text", "left_text_one"):
            assert "{ships}" in offer["texts"][key] and "{packs}" in offer["texts"][key], (code, key)
            assert "4" in offer["texts"][key] and "5" in offer["texts"][key], (code, key)


def test_a_missing_offer_file_offers_nothing(tmp_path: Path, caplog: pytest.LogCaptureFixture) -> None:
    assert load_languages_left(tmp_path / "none.json") == {}
    assert "cannot be read" in caplog.text


# ---------------------------------------------------------------------------- a page that was open meanwhile (#730)


async def test_a_save_says_which_new_items_have_no_drawing(hass: HomeAssistant, hass_ws_client) -> None:
    await _start(hass)
    client = await hass_ws_client(hass)
    saved = await _call(client, type="home_3d/building/save", building=_plan("sofa", PLANT))
    # nothing is lost: the item is in the plan, as a box
    assert saved["missing"] == [PLANT]
    plan = (await _get(client))["building"]
    assert [i["type"] for i in plan["floors"][0]["furniture"]] == ["sofa", PLANT]
    # it is said once, not with every save after it
    assert "missing" not in await _call(client, type="home_3d/building/save", building=plan)
    # the pack comes: the item has its drawing with the next save
    [plants] = left_packs("amluto.outdoor-plants")
    await hass.data[DOMAIN].async_add_pack({k: v for k, v in plants.items() if k != "bundled"}, {"files": {}})
    saved = await _call(client, type="home_3d/building/save", building=plan)
    [birch] = [item for item in plants["items"] if item["id"] == PLANT.rsplit(":", 1)[1]]
    assert saved["recipes"][PLANT] == recipe_copy(plants, birch)
