"""Some items of a pack instead of the whole pack (#777).

A pack is always fetched, checked and kept whole; the household's choice is applied after that, in one place
(FloorplanData.shown). GitHub is mocked (aioclient_mock): no test reaches the network.
"""

from __future__ import annotations

import json
from typing import Any

from homeassistant.core import HomeAssistant
import pytest
from pytest_homeassistant_custom_component.test_util.aiohttp import AiohttpClientMocker

from custom_components.home_3d import packs
from custom_components.home_3d.const import DATA_PACK_UPDATES, DOMAIN, STORAGE_KEY_PACKS
from custom_components.home_3d.recipes import installed_copies
from tests.test_pack_updates import FOLDER_URL, PACK_JSON, _building, _call, _client, _furniture, _github, _send, _sha

PART = {"shape": "box", "x": 0, "z": 0, "w": 1, "d": 1, "y": 0, "h": 0.55, "color": "fabric"}
PACK = "test.starter"
FOUR = ("chair", "lamp", "stool", "table")
NAMES = "home_3d/packs/names"
CHOOSE = "home_3d/packs/choose"


def _item(item_id: str, width: float = 0.8) -> str:
    name = {"en": item_id.capitalize()}
    return json.dumps({"id": item_id, "name": name, "size": [width, 0.8, 0.75], "parts": [PART], "tags": ["cosy"]})


def _files(release: int = 1, items: tuple[str, ...] = FOUR, width: float = 0.8, **extra: Any) -> dict[str, str]:
    pack = {**PACK_JSON, "release": release, **extra}
    return {"pack.json": json.dumps(pack), **{f"{i}.json": _item(i, width) for i in items}}


def _type(item_id: str) -> str:
    return f"pack:{PACK}:{item_id}"


async def _install(client, *items: str, **more: Any) -> dict:
    """The whole pack, or these items of it."""
    chosen = {"items": list(items)} if items else {}
    return await _call(client, **{"type": "home_3d/packs/install_url", "url": FOLDER_URL, **chosen, **more})


async def _items(client) -> list[str]:
    """The ids the library shows of the pack."""
    return [i["id"] for i in (await _call(client, type="home_3d/packs/items", pack_id=PACK))["items"]]


async def _listed(client) -> dict:
    return next(p for p in (await _call(client, type="home_3d/packs/list"))["packs"] if p["id"] == PACK)


def _kept(hass: HomeAssistant) -> dict[str, Any]:
    return next(p for p in hass.data[DOMAIN].packs if p["id"] == PACK)


# ---------------------------------------------------------------------------- the choice itself


def _pack(**extra: Any) -> dict[str, Any]:
    return {"id": PACK, "name": "Starter", "items": [{"id": i} for i in FOUR], **extra}


def test_a_pack_without_a_choice_is_offered_as_it_is() -> None:
    pack = _pack()
    assert packs.chosen_only(pack) is pack


def test_a_choice_leaves_the_other_items_out_and_says_how_many_there_are() -> None:
    offered = packs.chosen_only(_pack(chosen=["lamp", "gone", "table"]))
    assert offered == {"id": PACK, "name": "Starter", "items": [{"id": "lamp"}, {"id": "table"}], "total": 4}


@pytest.mark.parametrize("bad", [None, "lamp", [], {"lamp": 1}, [1], ["../x"], ["a"] * 2001, ["lamp", None]])
def test_a_choice_that_cannot_be_read_is_the_whole_pack(bad: Any) -> None:
    assert packs.checked_choice({"chosen": bad}, _pack()) is None


# ---------------------------------------------------------------------------- installing


async def test_one_item_of_a_pack_is_offered_and_the_whole_pack_is_kept(
    hass: HomeAssistant, hass_ws_client, hass_storage, aioclient_mock: AiohttpClientMocker
) -> None:
    client = await _client(hass, hass_ws_client)
    before = len(installed_copies(hass.data[DOMAIN].offered_packs))
    _github(aioclient_mock, 1, _files())
    answer = await _install(client, "lamp")
    assert (answer["items"], answer["total"]) == (1, 4)
    assert await _items(client) == ["lamp"]
    listed = await _listed(client)
    assert listed["total"] == 4 and "chosen" not in listed
    # everything that goes through the offered packs sees one item more: plans, looks, missing types, the AI's import
    assert len(installed_copies(hass.data[DOMAIN].offered_packs)) == before + 1
    # an item that was not taken is not served by its id either
    asked = await _call(client, type="home_3d/packs/items", pack_id=PACK, items=["chair", "lamp"])
    assert [i["id"] for i in asked["items"]] == ["lamp"]
    # kept whole, with every file, as a Home 3D from before #777 reads it
    kept = _kept(hass)
    assert [i["id"] for i in kept["items"]] == list(FOUR) and kept["chosen"] == ["lamp"]
    assert len(kept["source"]["files"]) == 5
    assert hass_storage[STORAGE_KEY_PACKS]["data"]["packs"][0]["chosen"] == ["lamp"]


async def test_without_a_choice_nothing_is_new(
    hass: HomeAssistant, hass_ws_client, aioclient_mock: AiohttpClientMocker
) -> None:
    client = await _client(hass, hass_ws_client)
    _github(aioclient_mock, 1, _files())
    preview = await _call(client, type="home_3d/packs/preview_url", url=FOLDER_URL)
    assert preview["installed"] is None and len(preview["changes"]["added"]) == 4
    assert "total" not in await _install(client)
    assert "chosen" not in _kept(hass) and "total" not in await _listed(client)
    preview = await _call(client, type="home_3d/packs/preview_url", url=FOLDER_URL)
    assert preview["installed"]["whole"] is True and preview["installed"]["items"] == list(FOUR)


async def test_every_item_is_the_whole_pack(
    hass: HomeAssistant, hass_ws_client, aioclient_mock: AiohttpClientMocker
) -> None:
    client = await _client(hass, hass_ws_client)
    _github(aioclient_mock, 1, _files())
    assert "total" not in await _install(client, *FOUR)
    assert "chosen" not in _kept(hass)


async def test_an_item_the_pack_does_not_have_installs_nothing(
    hass: HomeAssistant, hass_ws_client, aioclient_mock: AiohttpClientMocker
) -> None:
    client = await _client(hass, hass_ws_client)
    _github(aioclient_mock, 1, _files())
    wanted = {"type": "home_3d/packs/install_url", "url": FOLDER_URL}
    answer = await _send(client, **wanted, items=["lamp", "sofa"])
    assert answer["error"] == {"code": "unknown_items", "message": "sofa"}
    assert hass.data[DOMAIN].packs == []
    # none, of a pack that is not here, is nothing to install
    assert (await _send(client, **wanted, items=[]))["error"]["code"] == "nothing_left"
    for bad in (["../x"], ["Lamp"], "lamp", ["a"] * 1001):
        assert (await _send(client, **wanted, items=bad))["error"]["code"] == "invalid_format", bad


async def test_the_whole_pack_is_checked_whatever_was_chosen(
    hass: HomeAssistant, hass_ws_client, aioclient_mock: AiohttpClientMocker
) -> None:
    """A fault in an item nobody asked for refuses the pack, and a question about the pack is still asked."""
    client = await _client(hass, hass_ws_client)
    _github(aioclient_mock, 1, {**_files(), "table.json": _item("table", width=900)})
    wanted = {"type": "home_3d/packs/install_url", "url": FOLDER_URL, "items": ["lamp"]}
    assert (await _send(client, **wanted))["error"]["code"] == "invalid_content"

    _github(aioclient_mock, 2, _files(2))
    await _install(client, "lamp")
    # the same release with another table, which is not in the library
    _github(aioclient_mock, 3, {**_files(2), "table.json": _item("table", width=1.2)})
    assert (await _send(client, **wanted))["error"]["code"] == "same_release"
    _github(aioclient_mock, 4, _files(1))
    assert (await _send(client, **wanted))["error"]["code"] == "older_release"


async def test_more_items_join_and_the_whole_pack_makes_it_whole(
    hass: HomeAssistant, hass_ws_client, aioclient_mock: AiohttpClientMocker
) -> None:
    client = await _client(hass, hass_ws_client)
    _github(aioclient_mock, 1, _files())
    await _install(client, "lamp")
    await _install(client, "chair")
    assert await _items(client) == ["chair", "lamp"]
    preview = await _call(client, type="home_3d/packs/preview_url", url=FOLDER_URL)
    assert [i["id"] for i in preview["changes"]["added"]] == ["stool", "table"]
    assert preview["installed"]["items"] == ["chair", "lamp"] and preview["installed"]["whole"] is False
    assert preview["pack"]["items"] == 4
    await _install(client)
    assert await _items(client) == list(FOUR) and "chosen" not in _kept(hass)
    # and a whole pack stays whole when a link names one item of it
    await _install(client, "lamp")
    assert await _items(client) == list(FOUR)
    # the same files each time: nothing to roll back to
    assert hass.data[DATA_PACK_UPDATES].previous == {}


async def test_several_packs_each_with_its_items(
    hass: HomeAssistant, hass_ws_client, aioclient_mock: AiohttpClientMocker
) -> None:
    client = await _client(hass, hass_ws_client)
    _github(aioclient_mock, 1, _files())
    aioclient_mock.get(
        f"https://api.github.com/repos/amluto-solutions/home-3d-packs/compare/HEAD...{_sha(1)}",
        json={"status": "behind"},
    )
    place = "https://github.com/amluto-solutions/home-3d-packs/tree/main"

    async def add(**items: list[str]) -> list[dict]:
        wanted = [
            {"url": f"{place}/test.{name}", "commit": _sha(1), "pack_id": f"test.{name}", "items": ids}
            for name, ids in items.items()
        ]
        return (await _call(client, type="home_3d/packs/install_many", packs=wanted))["results"]

    refused, added = await add(starter=["sofa"], other=["stool"])
    assert refused["error"] == {"code": "unknown_items", "message": "sofa"}
    assert added["ok"] and "total" not in added["pack"], "its only item"
    (added,) = await add(starter=["table", "table"])
    assert added["pack"]["items"] == 1 and added["pack"]["total"] == 4
    assert await _items(client) == ["table"]


async def test_a_pack_that_comes_with_home_3d_stays_whole(hass: HomeAssistant, hass_ws_client) -> None:
    client = await _client(hass, hass_ws_client)
    data, updates = hass.data[DOMAIN], hass.data[DATA_PACK_UPDATES]
    shipped = data.bundled[0]
    newer = {**shipped, "release": shipped["release"] + 1}
    assert "chosen" not in updates._with_items(newer, [shipped["items"][0]["id"]])
    # nor does a choice that got there another way hide its items
    data.packs = [{**newer, "chosen": [shipped["items"][0]["id"]]}]
    assert len(next(p for p in data.offered_packs if p["id"] == shipped["id"])["items"]) == len(shipped["items"])
    answer = await _send(client, type=CHOOSE, pack_id=shipped["id"], remove=[shipped["items"][0]["id"]])
    assert answer["error"]["code"] == "bundled"


# ---------------------------------------------------------------------------- choosing in an installed pack


async def test_items_are_added_and_taken_out_without_asking_github(
    hass: HomeAssistant, hass_ws_client, aioclient_mock: AiohttpClientMocker
) -> None:
    client = await _client(hass, hass_ws_client)
    _github(aioclient_mock, 1, _files())
    await _install(client, "lamp")
    aioclient_mock.clear_requests()

    answer = await _call(client, type=CHOOSE, pack_id=PACK, add=["chair", "table"], remove=["lamp"])
    assert (answer["items"], answer["total"]) == (2, 4) and await _items(client) == ["chair", "table"]
    # out of the last ones is out of the pack: that is Remove, with its own question
    last = await _send(client, type=CHOOSE, pack_id=PACK, remove=["chair", "table"])
    assert last["error"]["code"] == "nothing_left" and await _items(client) == ["chair", "table"]
    assert (await _send(client, type=CHOOSE, pack_id=PACK, add=["sofa"]))["error"]["code"] == "unknown_items"
    assert (await _send(client, type=CHOOSE, pack_id="test.none", all=True))["error"]["code"] == "not_found"
    answer = await _call(client, type=CHOOSE, pack_id=PACK, all=True)
    assert answer["items"] == 4 and "total" not in answer and "chosen" not in _kept(hass)
    # a whole pack too can leave items out
    assert (await _call(client, type=CHOOSE, pack_id=PACK, remove=["stool"]))["items"] == 3
    assert _kept(hass)["source"]["origin"]["commit"] == _sha(1), "where it came from stays"


async def test_a_placed_item_is_taken_out_only_after_the_question(
    hass: HomeAssistant, hass_ws_client, aioclient_mock: AiohttpClientMocker
) -> None:
    client = await _client(hass, hass_ws_client)
    _github(aioclient_mock, 1, _files())
    await _install(client, "lamp", "chair")
    # placed in the second home only
    other = (await _call(client, type="home_3d/homes/create", name="Cabin"))["home"]["id"]
    plan = _building(_furniture("a", _type("lamp")))
    await _call(client, type="home_3d/building/save", building=plan, home_id=other)
    wanted = {"type": CHOOSE, "pack_id": PACK, "remove": ["lamp"]}
    assert (await _send(client, **wanted))["error"] == {"code": "removes_placed", "message": "lamp"}
    assert await _items(client) == ["chair", "lamp"]
    await _call(client, **wanted, confirm=True)
    assert await _items(client) == ["chair"]
    # it keeps its look: the plan has its recipe
    kept = (await _call(client, type="home_3d/building/get", home_id=other))["building"]
    assert kept["recipes"][_type("lamp")]["pack"] == PACK


async def test_only_editors_choose(hass: HomeAssistant, hass_ws_client, hass_read_only_access_token) -> None:
    client = await _client(hass, hass_ws_client, hass_read_only_access_token)
    assert (await _send(client, type=CHOOSE, pack_id=PACK, all=True))["error"]["code"] == "unauthorized"


async def test_the_names_of_the_items_that_were_left_out(
    hass: HomeAssistant, hass_ws_client, aioclient_mock: AiohttpClientMocker
) -> None:
    client = await _client(hass, hass_ws_client)
    _github(aioclient_mock, 1, _files())
    await _install(client, "lamp", "chair")
    found = next(p for p in (await _call(client, type=NAMES))["packs"] if p["id"] == PACK)
    assert found["partial"] is True and [i["id"] for i in found["items"]] == ["stool", "table"]
    assert found["items"][0]["name"] == {"en": "Stool"} and "parts" not in found["items"][0]
    # every item of the one pack, for choosing
    (whole,) = (await _call(client, type=NAMES, pack_id=PACK))["packs"]
    assert [i["id"] for i in whole["items"]] == list(FOUR) and whole["chosen"] == ["chair", "lamp"]
    await _call(client, type=CHOOSE, pack_id=PACK, all=True)
    assert all(p["id"] != PACK for p in (await _call(client, type=NAMES))["packs"])
    assert "chosen" not in (await _call(client, type=NAMES, pack_id=PACK))["packs"][0]
    assert (await _call(client, type=NAMES, pack_id="test.none"))["packs"] == []


# ---------------------------------------------------------------------------- updates, rollback, backup


async def test_an_update_brings_new_versions_of_the_chosen_items_only(
    hass: HomeAssistant, hass_ws_client, aioclient_mock: AiohttpClientMocker
) -> None:
    client = await _client(hass, hass_ws_client)
    _github(aioclient_mock, 1, _files())
    await _install(client, "lamp", "chair")
    _github(aioclient_mock, 2, _files(2, (*FOUR, "sofa"), width=0.9))
    preview = await _call(client, type="home_3d/packs/preview_url", url=FOLDER_URL)
    assert [i["id"] for i in preview["changes"]["added"]] == ["sofa", "stool", "table"]
    assert [i["id"] for i in preview["changes"]["changed"]] == ["chair", "lamp"]
    answer = await _install(client, commit=preview["origin"]["commit"], items=[])
    assert (answer["items"], answer["total"]) == (2, 5) and await _items(client) == ["chair", "lamp"]
    # one more item with the update, by hand
    _github(aioclient_mock, 3, _files(3, (*FOUR, "sofa")))
    await _install(client, "sofa")
    assert await _items(client) == ["chair", "lamp", "sofa"] and (await _listed(client))["release"] == 3


async def test_a_check_with_auto_update_adds_no_new_item(
    hass: HomeAssistant, hass_ws_client, aioclient_mock: AiohttpClientMocker
) -> None:
    client = await _client(hass, hass_ws_client)
    _github(aioclient_mock, 1, _files())
    await _install(client, "lamp", "chair")
    plan = _building(_furniture("a", _type("lamp")))
    await _call(client, type="home_3d/building/save", building=plan)
    await _call(client, type="home_3d/packs/updates/settings", auto_update=True)
    # an item that was never taken leaves the pack: nobody is asked about it
    _github(aioclient_mock, 2, _files(2, ("chair", "lamp", "sofa", "table"), width=0.9))
    status = await _call(client, type="home_3d/packs/check")
    assert status["installed"] == [PACK] and await _items(client) == ["chair", "lamp"]
    copies = (await _call(client, type="home_3d/building/get"))["building"]["recipes"]
    assert copies[_type("lamp")]["release"] == 2
    # a placed one that leaves is held for an editor, as today
    _github(aioclient_mock, 3, _files(3, ("chair", "table")))
    status = await _call(client, type="home_3d/packs/check")
    assert status["installed"] == [] and await _items(client) == ["chair", "lamp"]
    held = next(p for p in status["packs"] if p["id"] == PACK)
    assert held["held"] == {"reason": "removes_placed", "items": ["lamp"]}


async def test_a_roll_back_keeps_the_items_as_they_are_now_and_brings_a_gone_one_back(
    hass: HomeAssistant, hass_ws_client, aioclient_mock: AiohttpClientMocker
) -> None:
    client = await _client(hass, hass_ws_client)
    _github(aioclient_mock, 1, _files())
    await _install(client, "lamp", "chair")
    _github(aioclient_mock, 2, _files(2, ("chair", "stool", "table")))
    await _install(client, items=[])
    assert await _items(client) == ["chair"]
    await _call(client, type=CHOOSE, pack_id=PACK, add=["table"])
    await _call(client, type="home_3d/packs/rollback", pack_id=PACK)
    assert await _items(client) == ["chair", "lamp", "table"] and (await _listed(client))["release"] == 1
    # the pin holds the release, not the choice
    await _call(client, type=CHOOSE, pack_id=PACK, remove=["table"])
    assert hass.data[DATA_PACK_UPDATES].pinned == {PACK} and await _items(client) == ["chair", "lamp"]


async def test_a_backup_keeps_the_choice(
    hass: HomeAssistant, hass_ws_client, aioclient_mock: AiohttpClientMocker
) -> None:
    client = await _client(hass, hass_ws_client)
    _github(aioclient_mock, 1, _files())
    await _install(client, "lamp")
    saved = json.loads(json.dumps(await _call(client, type="home_3d/backup/export")))
    await _call(client, type="home_3d/packs/remove", pack_id=PACK)
    back = {"type": "home_3d/backup/import", "building": _building()}
    await _call(client, **back, packs=saved["packs"])
    assert await _items(client) == ["lamp"] and [i["id"] for i in _kept(hass)["items"]] == list(FOUR)
    # a choice that was changed by hand to something else is the whole pack, never an error
    await _call(client, **back, packs=[{**saved["packs"][0], "chosen": ["../x"]}])
    assert await _items(client) == list(FOUR)
