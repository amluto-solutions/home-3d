"""Saved views and the action `home_3d.show` (#620)."""

from __future__ import annotations

import asyncio
import copy
from typing import Any

from homeassistant.core import HomeAssistant
from homeassistant.exceptions import ServiceValidationError
import pytest
import voluptuous as vol

from custom_components.home_3d.const import DOMAIN
from custom_components.home_3d.schema import BUILDING_SCHEMA, SAVED_VIEW_SCHEMA, SETTINGS_SCHEMA
from custom_components.home_3d.show import SHOW_SCHEMA, check_target, show_message

from .test_init import BUILDING, _setup

CAMERA = {"theta": 0.5, "phi": 0.9, "radius": 12, "target": {"x": 1, "y": 0.3, "z": 2}}
VIEW = {
    "id": "view_a",
    "name": "Garden watch",
    "camera": CAMERA,
    "floor_id": "f1",
    "room_id": "r1",
    "style": "cozy",
    "layers": {"holograms": False, "flows": True, "heat": "temperature"},
}


def _plan(**settings: Any) -> dict[str, Any]:
    plan = copy.deepcopy(BUILDING)
    plan["settings"].update(settings)
    return plan


# ---------------------------------------------------------------------------- saved views in the plan


def test_a_saved_view_keeps_camera_place_style_and_layers() -> None:
    view = SAVED_VIEW_SCHEMA(copy.deepcopy(VIEW))
    assert view["camera"]["target"] == {"x": 1.0, "y": 0.3, "z": 2.0}
    assert (view["floor_id"], view["room_id"], view["style"]) == ("f1", "r1", "cozy")
    assert view["layers"] == {"holograms": False, "flows": True, "heat": "temperature"}
    # the house view: no floor, no room, no style, no layers
    bare = SAVED_VIEW_SCHEMA({"id": "v", "name": " House ", "camera": {"theta": 0, "phi": 1, "radius": 20}})
    assert bare["name"] == "House"
    assert (bare["floor_id"], bare["room_id"], bare["style"], bare["layers"]) == (None, None, None, None)


@pytest.mark.parametrize(
    "bad",
    [
        {**VIEW, "name": ""},
        {**VIEW, "name": "x" * 41},
        {**VIEW, "id": ""},
        {**VIEW, "camera": {"theta": 0, "phi": 9, "radius": 12}},
        {**VIEW, "layers": {"heat": "x" * 21}},
        {k: v for k, v in VIEW.items() if k != "camera"},
    ],
)
def test_a_broken_saved_view_is_refused(bad: dict[str, Any]) -> None:
    with pytest.raises(vol.Invalid):
        SAVED_VIEW_SCHEMA(copy.deepcopy(bad))


def test_the_settings_hold_up_to_30_views_and_a_start_view() -> None:
    base = {"wall_exterior": 0.24, "wall_interior": 0.12, "grid": 0.05}
    settings = SETTINGS_SCHEMA({**base})
    assert settings["views"] == [] and settings["start_saved_view"] is None
    many = [{**VIEW, "id": f"v{i}", "name": f"View {i}"} for i in range(30)]
    assert len(SETTINGS_SCHEMA({**base, "views": many, "start_saved_view": "v3"})["views"]) == 30
    with pytest.raises(vol.Invalid):
        SETTINGS_SCHEMA({**base, "views": [*many, {**VIEW, "id": "v30"}]})
    # stored with the home: the whole plan keeps them
    plan = BUILDING_SCHEMA(_plan(views=[copy.deepcopy(VIEW)], start_saved_view="view_a"))
    assert plan["settings"]["views"][0]["name"] == "Garden watch"
    assert plan["settings"]["start_saved_view"] == "view_a"


# ---------------------------------------------------------------------------- the action


def test_show_takes_exactly_one_target() -> None:
    assert SHOW_SCHEMA({"view": " Garden watch ", "screens": "Hall", "minutes": "5"}) == {
        "view": "Garden watch",
        "screens": ["Hall"],
        "minutes": 5,
    }
    assert SHOW_SCHEMA({"entity": "light.hall"})["screens"] == []
    for bad in (
        {},
        {"screens": ["Hall"]},
        {"view": "A", "room": "B"},
        {"floor": "Ground floor", "entity": "light.hall"},
        {"entity": "not an entity"},
        {"room": "Living", "minutes": 0},
        {"room": "Living", "minutes": 1441},
        {"room": "x" * 65},
        {"room": "Living", "x": 1},
    ):
        with pytest.raises(vol.Invalid):
            SHOW_SCHEMA(bad)
    message = show_message(SHOW_SCHEMA({"room": "Living", "screens": ["Hall", " "]}))
    assert (message["room"], message["screens"], message["minutes"]) == ("Living", ["Hall"], None)
    assert "view" not in message and len(message["id"]) == 12


def test_a_name_no_home_knows_is_an_error_the_caller_sees() -> None:
    plan = _plan(views=[VIEW])
    plan["floors"][0]["rooms"][0].update({"area_id": "living_room", "aliases": ["Lounge"]})
    plan["floors"][0]["ha_floor"] = "ground"
    for ok in (
        {"view": "garden WATCH"},
        {"view": "view_a"},
        {"floor": "ground floor"},
        {"floor": "f1"},
        {"floor": "ground"},
        {"floor": "house"},
        {"room": "living"},
        {"room": "living_room"},
        {"room": "lounge"},
        {"entity": "light.unplaced"},
    ):
        check_target([plan], ok)
    for bad in ({"view": "Night"}, {"floor": "Cellar"}, {"room": "Attic"}):
        with pytest.raises(ServiceValidationError):
            check_target([plan], bad)
    # no home loaded yet: nothing to check against
    check_target([], {"view": "Night"})


async def _show_view(hass_ws_client, hass: HomeAssistant, screen: str = "", style: bool = True):
    client = await hass_ws_client(hass)
    msg: dict[str, Any] = {"id": 1, "type": "home_3d/voice/subscribe", "screen": screen}
    if style:
        msg["style"] = True
    await client.send_json(msg)
    assert (await client.receive_json())["success"]
    return client


async def test_show_reaches_the_screens_named_and_only_views_that_asked(hass: HomeAssistant, hass_ws_client) -> None:
    await _setup(hass)
    hass.data[DOMAIN].active.building = _plan(views=[VIEW])
    hall = await _show_view(hass_ws_client, hass, "Hall")
    kitchen = await _show_view(hass_ws_client, hass, "Kitchen")
    older = await _show_view(hass_ws_client, hass, "Hall", style=False)
    await hass.services.async_call(
        DOMAIN, "show", {"view": "Garden watch", "screens": ["hall"], "minutes": 5}, blocking=True
    )
    show = (await hall.receive_json())["event"]["show"]
    assert (show["view"], show["screens"], show["minutes"]) == ("Garden watch", ["hall"], 5)
    # every screen: none named
    await hass.services.async_call(DOMAIN, "show", {"room": "Living"}, blocking=True)
    assert (await kitchen.receive_json())["event"]["show"]["room"] == "Living"
    assert (await hall.receive_json())["event"]["show"]["room"] == "Living"
    # a view without the flag never gets one (an older frontend)
    with pytest.raises(TimeoutError):
        await asyncio.wait_for(older.receive_json(), 0.2)


async def test_show_with_nothing_open_does_nothing_and_a_typo_is_refused(hass: HomeAssistant) -> None:
    await _setup(hass)
    hass.data[DOMAIN].active.building = _plan(views=[VIEW])
    # no screen open: no error
    await hass.services.async_call(DOMAIN, "show", {"floor": "Ground floor", "minutes": 1}, blocking=True)
    await hass.services.async_call(DOMAIN, "show", {"entity": "binary_sensor.front_door"}, blocking=True)
    with pytest.raises(ServiceValidationError):
        await hass.services.async_call(DOMAIN, "show", {"view": "Night"}, blocking=True)
    with pytest.raises(vol.Invalid):
        await hass.services.async_call(DOMAIN, "show", {"view": "Garden watch", "room": "Living"}, blocking=True)


async def test_the_action_goes_with_the_integration(hass: HomeAssistant) -> None:
    entry = await _setup(hass)
    assert hass.services.has_service(DOMAIN, "show")
    assert await hass.config_entries.async_unload(entry.entry_id)
    assert not hass.services.has_service(DOMAIN, "show")
