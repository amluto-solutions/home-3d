"""What an AI agent can do (#696, #697), over HTTP as an agent does it: a whole session, every tool, its errors and its
pictures. What the plan and the devices give away: test_agent_privacy.py."""

from __future__ import annotations

import base64
from collections.abc import Awaitable, Callable
import copy
import json
from typing import Any

from aiohttp import ClientResponse
from homeassistant.core import HomeAssistant
import pytest
from pytest_homeassistant_custom_component.common import MockConfigEntry
from pytest_homeassistant_custom_component.typing import ClientSessionGenerator

from custom_components.home_3d.agent.clean import Notes, clean_plan
from custom_components.home_3d.agent.drafts import MAX_DRAFTS
from custom_components.home_3d.agent.drawing import grid_step
from custom_components.home_3d.agent.guide import EXAMPLE
from custom_components.home_3d.const import AGENT_URL, DATA_AGENT, DOMAIN
from tests.test_agent_checks import check
from tests.test_init import _setup

PNG = b"\x89PNG\r\n\x1a\n"
Tool = Callable[..., Awaitable[Any]]


async def switched_on(hass: HomeAssistant, *, devices: bool = False) -> MockConfigEntry:
    """Home 3D with the agent access on."""
    entry = await _setup(hass)
    hass.config_entries.async_update_entry(entry, options={"agent_access": True, "agent_devices": devices})
    await hass.async_block_till_done()
    return entry


def rpc(method: str, params: Any = None, request_id: Any = 1) -> dict[str, Any]:
    message = {"jsonrpc": "2.0", "method": method}
    if request_id is not None:
        message["id"] = request_id
    if params is not None:
        message["params"] = params
    return message


def use(name: str, **arguments: Any) -> dict[str, Any]:
    return rpc("tools/call", {"name": name, "arguments": arguments})


async def answer_of(response: ClientResponse) -> Any:
    """What a tool answered: its JSON, or the text of what went wrong."""
    assert response.status == 200, await response.text()
    result = (await response.json())["result"]
    text = result["content"][-1]["text"]
    if result["isError"]:
        return text
    return json.loads(text) if text.startswith("{") else {"text": text}


@pytest.fixture
async def tool(hass: HomeAssistant, hass_client: ClientSessionGenerator) -> Tool:
    """Call a tool: its JSON answer, or the text of the error."""
    await switched_on(hass)
    client = await hass_client()

    async def call(name: str, **arguments: Any) -> Any:
        return await answer_of(await client.post(AGENT_URL, json=use(name, **arguments)))

    return call


def test_the_example_of_the_guide_passes_the_checks() -> None:
    notes = Notes()
    clean_plan(EXAMPLE, notes)
    assert notes.listed() == []
    # its own note about what it guessed is all there is
    assert [finding.code for finding in check(copy.deepcopy(EXAMPLE))] == ["unsure"]


async def test_a_whole_session(hass: HomeAssistant, hass_client: ClientSessionGenerator) -> None:
    """Connect, read the guide, write a draft with a mistake, check, draw, correct, submit; the plan stays as it was."""
    await switched_on(hass)
    before = copy.deepcopy(hass.data[DOMAIN].active.building)
    client = await hass_client()

    async def ask(message: dict[str, Any]) -> Any:
        response = await client.post(AGENT_URL, json=message)
        assert response.status == 200
        return (await response.json())["result"]

    hello = await ask(
        rpc("initialize", {"protocolVersion": "2025-06-18", "capabilities": {}, "clientInfo": {"name": "x"}})
    )
    assert hello["protocolVersion"] == "2025-06-18" and "get_guide" in hello["instructions"]
    assert (await client.post(AGENT_URL, json=rpc("notifications/initialized", request_id=None))).status == 202
    names = [listed["name"] for listed in (await ask(rpc("tools/list")))["tools"]]
    assert names[0] == "get_guide" and "list_devices" not in names

    async def content(name: str, **arguments: Any) -> list[dict[str, Any]]:
        result = await ask(use(name, **arguments))
        assert not result["isError"], result
        return result["content"]

    guide = (await content("get_guide"))[0]["text"]
    # the example is in the guide as it can be sent
    example = json.loads(next(line for line in guide.splitlines() if line.startswith('{"format"')))
    assert example == EXAMPLE
    example["floors"][0]["doors"][1]["at"] = [3, 2]
    told = json.loads((await content("set_draft", plan=example))[0]["text"])
    assert told["floors"] == [
        {"index": 0, "name": "Ground floor", "rooms": 2, "doors": 2, "windows": 1, "furniture": 2, "outdoor": 1}
    ]
    found = json.loads((await content("check_draft"))[0]["text"])
    assert found["errors"] == 1 and found["findings"][0]["code"] == "opening_off_wall"
    assert found["findings"][0]["at"] == [3, 2] and found["furniture_by_words"] == 2
    # the agent's own note is counted, not listed again
    assert found["unsure_notes"] == 1 and found["hints"] == 0
    assert "unsure" not in {finding["code"] for finding in found["findings"]}
    every = json.loads((await content("check_draft", details=True))[0]["text"])
    assert [row["index"] for row in every["furniture_found"]] == [0, 1] and every["furniture_found"][0]["name"]
    picture, about = await content("draw_draft")
    assert picture["mimeType"] == "image/png" and base64.b64decode(picture["data"]).startswith(PNG)
    assert json.loads(about["text"])["errors"] == 1
    change = {"op": "change", "what": "door", "index": 1, "value": {"at": [5, 2]}}
    told = json.loads((await content("edit_draft", revision=told["revision"], operations=[change]))[0]["text"])
    found = json.loads((await content("check_draft"))[0]["text"])
    assert found["errors"] == found["warnings"] == 0
    done = json.loads((await content("submit_draft", revision=told["revision"]))[0]["text"])
    assert done["submitted"] is True
    await hass.async_block_till_done()
    assert hass.data[DOMAIN].active.building == before


async def test_a_draft_with_errors_cannot_be_submitted(tool: Tool) -> None:
    told = await tool("set_draft", plan={"floors": [{"rooms": [{"points": [[0, 0], [1, 1]]}]}]})
    refused = await tool("submit_draft", revision=told["revision"])
    assert "not submitted" in refused and "room_bad_outline" in refused
    assert (await tool("get_draft"))["submitted"] is False


async def test_a_change_needs_the_latest_revision(tool: Tool) -> None:
    first = await tool("set_draft", plan=EXAMPLE)
    second = await tool("set_draft", plan=EXAMPLE, revision=first["revision"])
    assert second["revision"] > first["revision"]
    for name, more in (
        ("set_draft", {"plan": EXAMPLE}),
        ("edit_draft", {"operations": [{"op": "remove", "what": "door", "index": 0}]}),
        ("submit_draft", {}),
        ("clear_draft", {}),
    ):
        refused = await tool(name, revision=first["revision"], **more)
        assert f"at revision {second['revision']}" in refused and "get_draft" in refused
    assert await tool("clear_draft", revision=second["revision"]) == {"cleared": True}
    assert "no draft" in await tool("get_draft")


async def test_a_change_after_the_submit_takes_the_mark_away(tool: Tool) -> None:
    told = await tool("set_draft", plan=EXAMPLE)
    done = await tool("submit_draft", revision=told["revision"])
    # sent twice, it stays the same
    assert await tool("submit_draft", revision=done["revision"]) == done
    chair = {"op": "add", "what": "item", "value": {"find": "chair", "at": [1, 1]}}
    await tool("edit_draft", revision=done["revision"], operations=[chair])
    assert (await tool("get_draft"))["submitted"] is False


async def test_editing(tool: Tool) -> None:
    told = await tool("set_draft", plan=EXAMPLE)
    bed = {"name": "Bed", "points": [[0, 0], [5, 0], [5, 4]]}
    lawn = {"type": "lawn", "points": [[0, 8], [5, 8], [5, 9]]}
    told = await tool(
        "edit_draft",
        revision=told["revision"],
        operations=[
            {"op": "add", "what": "floor", "value": {"name": "First", "elevation": 2.8, "rooms": []}},
            {"op": "add", "what": "room", "floor": "first", "value": bed},
            {"op": "change", "what": "room", "floor": 0, "name": "hall", "value": {"name": "Landing", "area": None}},
            {"op": "remove", "what": "window", "floor": 0, "index": 0},
            {"op": "add", "what": "outdoor", "floor": 0, "value": lawn},
            {"op": "change", "what": "floor", "floor": 1, "value": {"height": 2.3}},
            {"op": "change", "what": "plan", "value": {"facade_color": "#ffffff", "roof": None, "unsure": ["Sure?"]}},
        ],
    )
    assert told["revision"] and "left_out" not in told
    draft = (await tool("get_draft"))["draft"]
    assert [room["name"] for room in draft["floors"][0]["rooms"]] == ["Living room", "Landing"]
    assert draft["floors"][0]["windows"] == [] and len(draft["floors"][0]["outdoor"]) == 2
    assert draft["floors"][1]["height"] == 2.3 and draft["floors"][1]["rooms"][0]["name"] == "Bed"
    assert draft["unsure"] == [{"text": "Sure?"}] and "roof" not in draft and draft["facade_color"] == "#ffffff"
    assert len((await tool("get_draft", floor="First"))["draft"]["floors"]) == 1


async def test_an_edit_that_cannot_be_done_changes_nothing(tool: Tool) -> None:
    plan = copy.deepcopy(EXAMPLE)
    plan["floors"].append({"name": "First", "rooms": []})
    revision = (await tool("set_draft", plan=plan))["revision"]
    door = {"what": "door", "floor": 0, "index": 0}
    for operation, says in (
        ({"op": "remove", "what": "door", "index": 0}, 'Say which "floor"'),
        ({"op": "remove", "what": "door", "floor": 0}, '"index"'),
        ({"op": "remove", "what": "door", "floor": "Cellar", "index": 0}, "no floor"),
        ({"op": "remove", "what": "door", "floor": 0, "index": 9}, "this floor has 2"),
        ({"op": "remove", "what": "room", "floor": 0, "name": "Attic"}, "no room called"),
        ({"op": "change", "what": "room", "floor": 0, "index": 0, "name": "Hall", "value": {}}, "is called"),
        ({"op": "change", **door}, '"value"'),
        ({"op": "change", **door, "value": {"at": None}}, "no usable at"),
        ({"op": "add", "what": "door", "floor": 0, "value": {"width": 1}}, "no usable at"),
        ({"op": "remove", "what": "plan"}, "only be changed"),
    ):
        first = {"op": "remove", "what": "room", "floor": 0, "index": 1}
        told = await tool("edit_draft", revision=revision, operations=[first, operation])
        assert says in told and "operations[1]" in told and "Nothing was changed" in told, (operation, told)
    assert "do not fit" in await tool("edit_draft", revision=revision, operations=[{"op": "burn", "what": "room"}])
    draft = await tool("get_draft")
    assert draft["revision"] == revision and len(draft["draft"]["floors"][0]["rooms"]) == 2


async def test_wrong_arguments_are_explained(tool: Tool) -> None:
    for name, arguments, says in (
        ("set_draft", {}, "plan"),
        ("set_draft", {"plan": [1]}, "do not fit"),
        ("set_draft", {"plan": {"floors": []}}, "no floors"),
        ("set_draft", {"plan": EXAMPLE, "revision": 1.5}, "whole number"),
        ("search_items", {"words": "sofa", "limit": 500}, "limit"),
        ("search_items", {"words": "sofa", "colour": "red"}, "colour"),
        ("get_plan", {"home": "Elsewhere"}, "The homes are"),
        ("get_plan", {"floor": 7}, "no floor"),
        ("check_draft", {}, "set_draft"),
        ("list_devices", {}, "does not let agents"),
    ):
        told = await tool(name, **arguments)
        assert isinstance(told, str) and says in told, (name, arguments, told)
        assert len(told) < 700


async def test_searching(tool: Tool) -> None:
    found = await tool("search_items", words="corner sofa", limit=3)
    assert found["found"] > 3 and len(found["items"]) == 3
    assert {"type", "name", "size", "kind"} <= found["items"][0].keys()
    small = await tool("search_items", words="desk", max_width=1.0, min_height=0.5, limit=50)
    assert small["items"] and all(row["size"][0] <= 1 and row["size"][2] >= 0.5 for row in small["items"])
    assert "note" in await tool("search_items", words="desk", max_width=0.01)


async def test_several_searches_in_one_call(tool: Tool) -> None:
    """A whole room at once (#706), and the answer says which words were not used."""
    told = await tool("search_items", searches=["corner sofa", "flurb sofa", "flurb"], max_width=4)
    assert [row["words"] for row in told["searches"]] == ["corner sofa", "flurb sofa", "flurb"]
    sofa, left_out, nothing = told["searches"]
    assert len(sofa["items"]) == 5 and "not_used" not in sofa and "note" not in sofa
    assert left_out["not_used"] == ["flurb"] and left_out["items"] and "one thing" in left_out["note"]
    assert nothing["found"] == 0 and "Nothing fits" in nothing["note"]
    assert (await tool("search_items", words="flurb sofa", limit=1))["not_used"] == ["flurb"]
    for wrong in ({}, {"words": "sofa", "searches": ["bed"]}):
        assert 'Give either "words"' in await tool("search_items", **wrong)
    for wrong in ([], ["sofa"] * 21, [""], [5]):
        assert "do not fit" in await tool("search_items", searches=wrong)


async def test_a_home_by_its_name(hass: HomeAssistant, tool: Tool) -> None:
    other = await hass.data[DOMAIN].async_create_home("Holiday house")
    await tool("set_draft", plan=EXAMPLE, home="holiday house")
    assert "no draft" in await tool("get_draft")
    assert (await tool("get_draft", home=other.id))["draft"]["floors"]
    # the drafts of a deleted home go with it
    await hass.data[DOMAIN].async_delete_home(other.id)
    await hass.async_block_till_done()
    assert hass.data[DATA_AGENT].drafts.waiting(other.id) is None


# ---------------------------------------------------------------------------- the picture

_LINE = {"from": [1, 1], "to": [1, 1]}


@pytest.mark.parametrize(
    "floor",
    [
        {"rooms": []},
        {"rooms": [{"points": [[0, 0], [1e6, 0], [1e6, 1e6]]}]},
        {"rooms": [{"points": [[0, 0]]}], "doors": [{"at": [-1e6, 5]}]},
        {"rooms": [{"name": "漢字 🛋", "points": [[0, 0], [0.9, 0], [0.9, 0.01]]}]},
        {"rooms": [{"points": [[0, 0], [9, 0], [9, 9]]}], "furniture": [{"at": [i % 9, 5]} for i in range(400)]},
        {"rooms": [], "outdoor": [{"type": "fence", "points": [[0, 0], [5, 5]]}], "walls": [_LINE]},
        {
            "rooms": [{"name": "Bed", "points": [[0, 0], [4, 0], [4, 4], [0, 4]]}],
            "doors": [
                {"at": [2, 4], "hinge": [1.55, 4], "opens_into": "bed"},
                {"at": [4, 2], "kind": "patio", "width": 1.6, "opens_into": "Bed"},
                {"at": [0, 2], "kind": "opening", "width": 1.2},
                {"at": [2, 0], "hinge": [9, 9], "opens_into": "Nowhere"},
            ],
            "furniture": [{"find": "double bed", "at": [2, 1.1], "rotation": 30}, {"find": "cot", "at": [1, 3]}],
        },
    ],
)
async def test_any_draft_can_be_drawn(hass: HomeAssistant, hass_client: ClientSessionGenerator, floor: Any) -> None:
    """Empty, endless, tiny, in other scripts, full: a picture of a bounded size."""
    await switched_on(hass)
    client = await hass_client()
    await client.post(AGENT_URL, json=use("set_draft", plan={"floors": [floor]}))
    result = (await (await client.post(AGENT_URL, json=use("draw_draft"))).json())["result"]
    assert not result["isError"], result
    picture = base64.b64decode(result["content"][0]["data"])
    assert picture.startswith(PNG) and len(picture) < 1_500_000
    width, height = (int.from_bytes(picture[at : at + 4], "big") for at in (16, 20))
    assert width <= 2000 and height <= 2400


def test_the_grid_stays_readable() -> None:
    assert grid_step((0, 0, 12, 9)) == 1
    assert grid_step((0, 0, 250, 9)) == 5
    assert 2e6 / grid_step((-1e6, 0, 1e6, 9)) <= 80


# ---------------------------------------------------------------------------- keeping drafts


async def test_the_number_of_drafts_has_a_limit(hass: HomeAssistant) -> None:
    await switched_on(hass)
    drafts = hass.data[DATA_AGENT].drafts
    plan = clean_plan(EXAMPLE, Notes())
    for i in range(MAX_DRAFTS + 3):
        drafts.put("home", f"user{i}", plan, None)
    assert drafts.get("home", "user0") is None and drafts.get("home", "user2") is None
    assert drafts.get("home", "user3") is not None and drafts.get("home", f"user{MAX_DRAFTS + 2}") is not None


async def test_drafts_outlive_a_restart_but_not_the_integration(
    hass: HomeAssistant, hass_storage: dict[str, Any], tool: Tool
) -> None:
    told = await tool("set_draft", plan=EXAMPLE)
    drafts = hass.data[DATA_AGENT].drafts
    await drafts._store.async_save(drafts._data())
    entry = hass.config_entries.async_entries(DOMAIN)[0]
    # the store read anew, as at a start, with rows that are none
    hass_storage["home_3d.agent_drafts"]["data"]["drafts"] += [None, {}, {"home_id": "home", "plan": 5}]
    assert await hass.config_entries.async_unload(entry.entry_id)
    del hass.data[DATA_AGENT]
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    assert (await tool("get_draft"))["revision"] == told["revision"]
    # a revision is never used again
    assert (await tool("set_draft", plan=EXAMPLE))["revision"] > told["revision"]
    await hass.config_entries.async_remove(entry.entry_id)
    await hass.async_block_till_done()
    assert "home_3d.agent_drafts" not in hass_storage


async def test_search_takes_query_for_words(tool: Tool) -> None:
    """Agents guess "query"; it is the same as "words"."""
    found = await tool("search_items", query="corner sofa", limit=2)
    assert found["found"] > 2 and len(found["items"]) == 2


async def test_a_wrong_argument_names_the_keys_and_gives_an_example(tool: Tool) -> None:
    told = await tool("search_items", text="sofa")
    assert told.startswith('The arguments do not fit search_items: "text" is not one of its keys; its keys are words')
    assert '"searches": ["corner sofa"' in told and told.count(".") <= 4
    assert '"plan" is missing' in await tool("set_draft")
    assert '"operations[0].op"' in await tool("edit_draft", revision=1, operations=[{"op": "burn", "what": "room"}])


async def test_the_guide_has_one_call_of_each_tool(tool: Tool) -> None:
    guide = (await tool("get_guide"))["text"]
    assert '- search_items: {"searches": ["corner sofa"' in guide and "- list_devices" not in guide
    assert (
        "The front is the side you use: the seat side of a sofa, the doors of a cupboard, the screen of a TV, the foot "
        "end of a bed. So a bed with its head against the upper wall has rotation 0." in " ".join(guide.split())
    )
    for words in ("How to measure", '"stairs"', "rooms_at", '"opening"', "opens_into"):
        assert words in guide


async def test_only_doubtful_furniture_is_listed(tool: Tool) -> None:
    plan = copy.deepcopy(EXAMPLE)
    plan["floors"][0]["furniture"] += [
        {"find": "armchair", "at": [1, 1]},
        {"find": "armchair", "at": [3.5, 1], "width": 2.0},
        {"find": "wobblegong sofa", "at": [1, 2.2]},
    ]
    await tool("set_draft", plan=plan)
    found = await tool("check_draft")
    assert found["furniture_by_words"] == 5
    assert [(row["index"], row["doubt"][:9]) for row in found["furniture_found"]] == [(3, "stretched")]
    assert len((await tool("check_draft", details=True))["furniture_found"]) == 5
