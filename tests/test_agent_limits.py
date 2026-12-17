"""Four points of the security review (#698): links only where the owner lets agents see devices, the room names'
place search inside the work budget, a draft limit per user, and the nesting of a body counted before it is parsed."""

from __future__ import annotations

import json
from typing import Any
from unittest.mock import patch

from homeassistant.core import HomeAssistant
import pytest
from pytest_homeassistant_custom_component.typing import ClientSessionGenerator

from custom_components.home_3d.agent import drawing, protocol
from custom_components.home_3d.agent.clean import Notes, clean_plan, drop_links
from custom_components.home_3d.agent.drafts import MAX_DRAFTS, MAX_DRAFTS_PER_USER
from custom_components.home_3d.agent.geometry import Work
from custom_components.home_3d.agent.layout import measure
from custom_components.home_3d.const import AGENT_URL, DATA_AGENT
from tests.test_agent_checks import library
from tests.test_agent_tools import answer_of, rpc, switched_on, use

SQ = [[0, 0], [4, 0], [4, 3], [0, 3]]
LINKED: dict[str, Any] = {
    "format": "home3d-import",
    "floors": [
        {
            "name": "Ground floor",
            "rooms": [{"name": "Hall", "points": SQ, "area": "Hallway"}],
            "doors": [{"at": [2, 3], "contact": "binary_sensor.front", "lock": "lock.front", "cover": "cover.garage"}],
            "windows": [{"at": [0, 1.5], "contact": "binary_sensor.window", "cover": "cover.blind"}],
            "furniture": [{"type": "lamp_floor", "at": [1, 1], "entity": "light.lamp"}],
        }
    ],
}


# ---------------------------------------------------------------------------- 1. links


def _links(plan: dict[str, Any]) -> list[str]:
    floor = plan["floors"][0]
    return [
        f"{part}.{key}"
        for part in ("rooms", "doors", "windows", "furniture")
        for entry in floor.get(part, ())
        for key in ("area", "contact", "lock", "cover", "entity")
        if key in entry
    ]


def test_links_are_dropped_with_a_note() -> None:
    notes = Notes()
    plan = clean_plan(LINKED, notes)
    assert len(_links(plan)) == 7
    assert drop_links(plan, notes) == 7
    assert _links(plan) == []
    assert notes.listed() == [
        "7 device and area links (entity, contact, lock, cover, area): left out, because the owner does not let "
        "agents link devices"
    ]
    # the rest of the draft stays
    assert plan["floors"][0]["rooms"][0]["name"] == "Hall" and plan["floors"][0]["furniture"][0]["at"] == [1, 1]
    # nothing to drop, nothing said
    quiet = Notes()
    assert drop_links(plan, quiet) == 0 and quiet.listed() == []


@pytest.mark.parametrize("devices", [False, True])
async def test_a_draft_keeps_links_only_when_agents_may_see_devices(
    hass: HomeAssistant, hass_client: ClientSessionGenerator, devices: bool
) -> None:
    await switched_on(hass, devices=devices)
    client = await hass_client()

    async def tool(name: str, **arguments: Any) -> Any:
        return await answer_of(await client.post(AGENT_URL, json=use(name, **arguments)))

    told = await tool("set_draft", plan=LINKED)
    assert any("device and area links" in note for note in told.get("left_out", [])) is not devices
    draft = (await tool("get_draft"))["draft"]
    assert len(_links(draft)) == (7 if devices else 0)
    # an edit cannot bring a link back either
    change = {"op": "change", "what": "room", "floor": 0, "name": "Hall", "value": {"area": "Kitchen"}}
    told = await tool("edit_draft", revision=told["revision"], operations=[change])
    assert any("device and area links" in note for note in told.get("left_out", [])) is not devices
    room = (await tool("get_draft"))["draft"]["floors"][0]["rooms"][0]
    assert room.get("area") == ("Kitchen" if devices else None)


# ---------------------------------------------------------------------------- 2. room names


def _crowded_floor() -> Any:
    """About 200 rooms with 1,500 items: every room name looks long for a free place."""
    rooms, furniture = [], []
    for i in range(20):
        for j in range(10):
            x, z = i * 2, j * 2
            rooms.append({"name": f"Room {i}-{j}", "points": [[x, z], [x + 2, z], [x + 2, z + 2], [x, z + 2]]})
            furniture += [
                {"type": "box", "at": [x + 0.3 + 0.35 * k, z + 1], "width": 0.3, "depth": 1.8, "height": 0.5}
                for k in range(4)
            ]
            furniture += [
                {"type": "box", "at": [x + 1, z + 0.3 + 0.45 * k], "width": 1.8, "depth": 0.3, "height": 0.5}
                for k in range(4)
            ]
    plan = clean_plan({"format": "home3d-import", "floors": [{"name": "G", "rooms": rooms}]}, Notes())
    plan["floors"][0]["furniture"] = furniture[:1500]
    (floor,) = measure(plan, library(), Work())
    return floor


def test_room_names_look_for_a_place_within_a_budget() -> None:
    floor = _crowded_floor()
    assert len(floor.good_rooms) == 200 and len(floor.items) == 1500
    tried = 0
    real_inside = drawing.inside

    def counted(*args: Any) -> bool:
        nonlocal tried
        tried += 1
        return real_inside(*args)

    def draw(budget: int) -> tuple[int, int]:
        nonlocal tried
        tried = 0
        work = Work()
        with patch.object(drawing, "inside", counted), patch.object(drawing, "MAX_LABEL_WORK", budget):
            assert drawing.draw_floor(floor, [], 1.0, "m", work).startswith(b"\x89PNG")
        return tried, work.left

    # every place tried takes at least 4 steps per corner check, so the budget bounds the tries
    tried_small, left_small = draw(20_000)
    assert 0 < tried_small <= 20_000 // 4
    # past the budget every name goes in its room's middle: no place is tried at all
    assert draw(0)[0] == 0
    # what was spent counts against the same work as the rest of the drawing
    assert draw(0)[1] - left_small <= 20_000
    assert draw(0)[1] - left_small > 0
    # the usual budget holds the whole floor too
    assert draw(drawing.MAX_LABEL_WORK)[0] <= drawing.MAX_LABEL_WORK // 4


def test_a_label_budget_never_ends_a_drawing() -> None:
    floor = _crowded_floor()
    work = Work()
    work.left = 200_000
    # less work left than the labels would take: names go in the middle, the drawing is still made
    assert drawing.draw_floor(floor, [], 1.0, "m", work).startswith(b"\x89PNG")


# ---------------------------------------------------------------------------- 3. drafts per user


async def test_a_user_pushes_out_only_their_own_drafts(hass: HomeAssistant) -> None:
    await switched_on(hass)
    drafts = hass.data[DATA_AGENT].drafts
    plan = clean_plan(LINKED, Notes())
    others = [drafts.put("home", f"other{i}", plan, None) for i in range(MAX_DRAFTS - MAX_DRAFTS_PER_USER)]
    # one user writes drafts for many homes: past their own limit, their own oldest goes, never someone else's
    for i in range(MAX_DRAFTS_PER_USER + 5):
        drafts.put(f"home{i}", "busy", plan, None)
    assert all(drafts.get("home", other.user_id) is other for other in others)
    mine = [i for i in range(MAX_DRAFTS_PER_USER + 5) if drafts.get(f"home{i}", "busy") is not None]
    assert mine == list(range(5, MAX_DRAFTS_PER_USER + 5))
    # all drafts full and a user under their limit: the oldest of all goes
    drafts.put("home", "late", plan, None)
    assert drafts.get("home", "other0") is None and drafts.get("home", "other1") is not None
    assert drafts.get("home", "late") is not None
    # a new revision of a draft one has never pushes anything out
    count = len(drafts._drafts)
    drafts.put("home", "late", plan, None)
    assert len(drafts._drafts) == count


# ---------------------------------------------------------------------------- 4. deep JSON


def test_nesting_is_counted_before_parsing() -> None:
    ok = protocol.MAX_BODY_DEPTH
    assert protocol.nesting_ok(b"[" * ok + b"]" * ok)
    assert not protocol.nesting_ok(b"[" * (ok + 1) + b"]" * (ok + 1))
    assert not protocol.nesting_ok(b'{"a":' * (ok + 1) + b"1" + b"}" * (ok + 1))
    # many levels one after another are not deep
    assert protocol.nesting_ok(b"[" + b"[[]]," * 100_000 + b"[]]")
    # brackets in strings do not count, with escaped quotes and backslashes too
    assert protocol.nesting_ok(json.dumps({"text": "[" * 1000, "more": '\\"[{' * 500}).encode())
    assert protocol.nesting_ok(b'["\\\\", "' + b"[" * 100 + b'"]')
    assert not protocol.nesting_ok(b'["\\\\"' + b"[" * ok + b"]" * ok + b"]")
    # a string that never ends hides what follows it
    assert protocol.nesting_ok(b'"' + b"[" * 1000)


async def test_a_deep_body_is_refused_before_it_is_parsed(
    hass: HomeAssistant, hass_client: ClientSessionGenerator
) -> None:
    await switched_on(hass)
    client = await hass_client()
    deep = json.dumps(rpc("ping"))[:-1] + ', "x": ' + "[" * 100_000 + "]" * 100_000 + "}"
    with patch.object(protocol.json, "loads", wraps=json.loads) as loads:
        response = await client.post(AGENT_URL, data=deep, headers={"Content-Type": "application/json"})
        assert all(call.args[0] != deep for call in loads.call_args_list)
    assert response.status == 400
    assert (await response.json())["error"]["message"] == "The request nests too deeply"
    # a message that nests a little still works
    assert (await client.post(AGENT_URL, json=rpc("ping"))).status == 200
