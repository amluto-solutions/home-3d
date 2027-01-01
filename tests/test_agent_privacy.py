"""What an AI agent learns of a home (#696, #697): the plan without its devices and places, names of devices only when
the owner allows them, never a state, and nothing it does reaches a device."""

from __future__ import annotations

import copy
import json
from pathlib import Path
from typing import Any

from homeassistant.core import HomeAssistant
from homeassistant.helpers import area_registry as ar
from homeassistant.helpers import entity_registry as er
from pytest_homeassistant_custom_component.common import async_mock_service
from pytest_homeassistant_custom_component.typing import ClientSessionGenerator

from custom_components.home_3d.agent.clean import Notes, clean_plan
from custom_components.home_3d.agent.guide import EXAMPLE
from custom_components.home_3d.const import AGENT_URL, DOMAIN
from tests.test_agent_tools import Tool, answer_of, switched_on, tool, use

__all__ = ["tool"]  # the fixture

PLAN = Path(__file__).parent / "fixtures" / "contract" / "plan.json"
# every key the draft format has (docs/plan-format.md), and those around the plan in the answer
_KEYS_TEXT = (
    "home floors plan index name format units rooms_at facade_color roof elevation height rooms walls doors windows "
    "furniture outdoor points floor_material floor_color wall_color from to thickness at width sill sill_board kind "
    "leaves hinge opens_into item depth rotation color type sections shape ridge eave pitch overhang material "
    "knee_wall"
)
FORMAT_KEYS = set(_KEYS_TEXT.split())


def _texts(value: Any) -> set[str]:
    if isinstance(value, dict):
        return {text for inner in value.values() for text in _texts(inner)}
    if isinstance(value, list):
        return {text for inner in value for text in _texts(inner)}
    return {value} if isinstance(value, str) else set()


def _keys(value: Any) -> set[str]:
    if isinstance(value, dict):
        return set(value) | {key for inner in value.values() for key in _keys(inner)}
    return {key for inner in value for key in _keys(inner)} if isinstance(value, list) else set()


async def test_the_plan_gives_no_entity_and_no_place_away(hass: HomeAssistant, tool: Tool) -> None:
    """A plan with every field there is: only what the draft format has comes out."""
    building = json.loads(PLAN.read_text(encoding="utf-8"))
    hass.data[DOMAIN].active.building = building
    for text in _texts(building):
        domain, dot, name = text.partition(".")
        if dot and domain.isidentifier() and name.isidentifier():
            hass.states.async_set(text.lower(), "on", {"latitude": 51.5})
    answer = await tool("get_plan")
    assert answer["plan"]["floors"][0]["rooms"]
    assert _keys(answer) <= FORMAT_KEYS
    domains = ("light.", "person.", "device_tracker.", "camera.", "alarm_control_panel.", "lock.", "sensor.", "cover.")
    assert not [text for text in _texts(answer) if text.startswith((*domains, "binary_sensor.", "http", "data:", "/"))]
    # and it is a draft this server takes as it is
    notes = Notes()
    clean_plan(answer["plan"], notes)
    assert notes.listed() == []


async def test_the_plan_names_devices_only_when_allowed(
    hass: HomeAssistant, hass_client: ClientSessionGenerator
) -> None:
    entry = await switched_on(hass, devices=True)
    area = ar.async_get(hass).async_create("Kitchen")
    building = copy.deepcopy(hass.data[DOMAIN].active.building)
    room = {"id": "r", "name": "Room", "points": [[0, 0], [4, 0], [4, 4], [0, 4]], "floor_material": "wood"}
    shape = {"x": 1, "z": 1, "rotation": 0, "w": 0.3, "d": 0.3, "h": 1.5, "type": "lamp_floor"}
    opening = {"room_id": "r", "edge": 0, "offset": 1, "width": 1, "height": 2, "sill": 0}
    floor = {
        "id": "f",
        "name": "G",
        "elevation": 0,
        "height": 2.5,
        "rooms": [room | {"area_id": area.id}],
        "openings": [
            opening | {"id": "o1", "type": "door", "lock": "lock.front", "contact": "binary_sensor.front"},
            opening | {"id": "o3", "type": "door", "style": "passage", "sill": 0.9, "height": 1, "offset": 3},
            opening | {"id": "o2", "type": "window", "contact": "binary_sensor.motion"},
        ],
        "furniture": [
            shape | {"id": entity_id, "entity": entity_id}
            for entity_id in ("light.lamp", "light.gone", "camera.hall", "alarm_control_panel.house")
        ],
        "placements": [{"entity_id": "device_tracker.phone", "x": 1, "z": 1}],
    }
    hass.data[DOMAIN].active.building = building | {"floors": [floor]}
    hass.states.async_set("lock.front", "locked")
    hass.states.async_set("binary_sensor.front", "off", {"device_class": "door"})
    hass.states.async_set("binary_sensor.motion", "on", {"device_class": "motion"})
    for entity_id in ("light.lamp", "camera.hall", "alarm_control_panel.house", "device_tracker.phone"):
        hass.states.async_set(entity_id, "idle")
    client = await hass_client()
    told = (await answer_of(await client.post(AGENT_URL, json=use("get_plan"))))["plan"]["floors"][0]
    assert told["rooms"][0]["area"] == "Kitchen"
    assert told["doors"][0]["lock"] == "lock.front" and told["doors"][0]["contact"] == "binary_sensor.front"
    assert told["doors"][1]["kind"] == "opening" and told["doors"][1]["sill"] == 0.9
    assert "contact" not in told["windows"][0]
    assert [item.get("entity") for item in told["furniture"]] == ["light.lamp", None, None, None]

    hass.config_entries.async_update_entry(entry, options={"agent_access": True, "agent_devices": False})
    told = await answer_of(await client.post(AGENT_URL, json=use("get_plan")))
    assert _keys(told) <= FORMAT_KEYS


async def test_the_list_of_devices_has_names_and_no_states(
    hass: HomeAssistant, hass_client: ClientSessionGenerator
) -> None:
    await switched_on(hass, devices=True)
    area = ar.async_get(hass).async_create("Lounge")
    entities = er.async_get(hass)
    lamp = entities.async_get_or_create("light", "test", "1", suggested_object_id="lamp", original_name="Reading lamp")
    entities.async_update_entity(lamp.entity_id, area_id=area.id)
    entities.async_get_or_create("light", "test", "2", disabled_by=er.RegistryEntryDisabler.USER)
    entities.async_get_or_create("light", "test", "3", hidden_by=er.RegistryEntryHider.USER)
    for entity_id, attributes in (
        ("light.lamp", {"brightness": 77}),
        ("cover.blind", {"friendly_name": "Blind", "current_position": 33}),
        ("binary_sensor.window", {"device_class": "window", "friendly_name": "Window"}),
        ("binary_sensor.motion", {"device_class": "motion"}),
        ("person.someone", {"latitude": 51.5}),
        ("device_tracker.phone", {"latitude": 51.5}),
        ("camera.hall", {"access_token": "secret"}),
        ("alarm_control_panel.house", {}),
        ("sensor.power", {}),
    ):
        hass.states.async_set(entity_id, "thestate", attributes)
    client = await hass_client()

    async def devices(**arguments: Any) -> Any:
        return await answer_of(await client.post(AGENT_URL, json=use("list_devices", **arguments)))

    told = await devices()
    assert [row["entity_id"] for row in told["devices"]] == ["binary_sensor.window", "cover.blind", "light.lamp"]
    assert told["devices"][2] == {"entity_id": "light.lamp", "name": "Reading lamp", "area": "Lounge"}
    assert told["areas"] == ["Lounge"]
    for secret in ("thestate", "77", "33", "51.5", "secret"):
        assert secret not in json.dumps(told)
    assert (await devices(domain="cover"))["found"] == 1
    assert (await devices(area="lounge", words="reading"))["found"] == 1
    assert (await devices(limit=1))["next_offset"] == 1
    assert "do not fit" in await devices(domain="camera")


async def test_links_are_checked_where_devices_may_be_known(
    hass: HomeAssistant, hass_client: ClientSessionGenerator
) -> None:
    entry = await switched_on(hass, devices=True)
    ar.async_get(hass).async_create("Lounge")
    hass.states.async_set("binary_sensor.window", "off", {"device_class": "window"})
    hass.states.async_set("camera.hall", "idle")
    floor = {
        "rooms": [{"name": "Hall", "points": [[0, 0], [4, 0], [4, 4]], "area": "lounge"}],
        "doors": [{"at": [2, 0], "contact": "binary_sensor.window", "lock": "lock.none"}],
        "furniture": [{"type": "lamp_floor", "at": [3, 1], "entity": "camera.hall"}],
    }
    client = await hass_client()

    async def unknown() -> list[str]:
        await client.post(AGENT_URL, json=use("set_draft", plan={"floors": [floor]}))
        found = await answer_of(await client.post(AGENT_URL, json=use("check_draft")))
        return [finding["text"] for finding in found["findings"] if finding["code"] == "entity_unknown"]

    # a camera exists, but is told the same way as what does not
    first, second = await unknown()
    assert "lock.none" in first and "camera.hall" in second
    # with the option off the check does not tell which ids exist
    hass.config_entries.async_update_entry(entry, options={"agent_access": True, "agent_devices": False})
    assert await unknown() == []


async def test_no_tool_calls_a_service(hass: HomeAssistant, tool: Tool) -> None:
    calls = [async_mock_service(hass, domain, "turn_on") for domain in ("light", "switch", "homeassistant")]
    told = await tool("set_draft", plan=EXAMPLE)
    for name in ("get_guide", "get_plan", "get_draft", "check_draft", "draw_draft"):
        await tool(name)
    await tool("submit_draft", revision=told["revision"])
    await hass.async_block_till_done()
    assert not any(calls)
