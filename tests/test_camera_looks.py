"""The automatic shape of a UniFi Protect camera is kept in the plan (#735): the same with and without its pack."""

from __future__ import annotations

import copy
import json
from pathlib import Path

import build_bundled
from homeassistant.core import HomeAssistant
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import entity_registry as er
from pack_source import PACKS
import pytest
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.home_3d import packs, recipes
from custom_components.home_3d.camera_looks import PlanCameras, camera_shapes, is_camera, match_model
from custom_components.home_3d.const import DOMAIN
from custom_components.home_3d.pack_updates import pending_items
from tests.all_packs import left_packs
from tests.test_recipes import CHAIR_TYPE, PACK_JSON, _building, _call, _client, _files, _furniture

MODELS = json.loads((Path(__file__).parent / "fixtures" / "camera-models.json").read_text(encoding="utf-8"))
TURRET = "pack:amluto.unifi:unifi_g5_turret"
PART = {"shape": "box", "x": 0, "z": 0, "w": 1, "d": 1, "y": 0, "h": 1, "color": "white"}


def _camera(hass: HomeAssistant, entity: str, model: str | None, platform: str = "unifiprotect") -> str:
    entry = MockConfigEntry(domain=platform)
    entry.add_to_hass(hass)
    device = dr.async_get(hass).async_get_or_create(
        config_entry_id=entry.entry_id, identifiers={(platform, entity)}, model=model
    )
    registry = er.async_get(hass)
    return registry.async_get_or_create(
        "camera", platform, entity, suggested_object_id=entity, device_id=device.id, config_entry=entry
    ).entity_id


def _plan(*cameras: str, furniture: tuple[dict, ...] = ()) -> dict:
    plan = _building(*furniture)
    plan["floors"][0]["placements"] = [{"entity_id": c, "x": 1, "z": 1, "y": None, "mount": None} for c in cameras]
    return plan


def _cams(release: int, height: float) -> dict[str, str]:
    item = {"id": "g9", "name": {"en": "G9"}, "size": [0.1, 0.1, height], "parts": [PART]}
    return {
        "pack.json": json.dumps({**PACK_JSON, "id": "test.cams", "release": release}),
        "tech/g9.json": json.dumps({**item, "tags": ["security camera", "g9 bullet"]}),
    }


async def _recipes(client) -> dict:
    return (await _call(client, type="home_3d/building/get"))["building"]["recipes"]


def _with_unifi(hass: HomeAssistant) -> None:
    """The UniFi pack added, or the Home 3D of 1.x that shipped it."""
    data = hass.data[DOMAIN]
    data.bundled = [*data.bundled, *left_packs("amluto.unifi")]


def _without(hass: HomeAssistant, *ids: str) -> None:
    """Home 3D without some of its packs."""
    data = hass.data[DOMAIN]
    data.bundled = [p for p in data.bundled if p["id"] not in ids]


@pytest.mark.parametrize(("model", "type_"), MODELS["finds"])
def test_a_model_finds_the_same_camera_as_in_the_frontend(model: str, type_: str | None) -> None:
    assert match_model(model, [(t, {"tags": tags}) for t, tags in MODELS["tags"].items()]) == type_


def test_every_camera_of_our_packs_is_found_by_its_name_alone_among_the_plans_copies() -> None:
    """With the pack every model finds an item; with nothing but that item's copy it finds the same one."""
    cameras = {
        f"pack:{pack}:{item['id']}": item
        for pack in ("amluto.unifi", "amluto.devices")
        for item in packs.verify_folder(packs.read_folder(PACKS / pack))["items"]
        if is_camera(item)
    }
    found = 0
    for item in cameras.values():
        for tag in item["tags"]:
            if (type_ := match_model(tag, cameras.items())) is not None:
                assert match_model(tag, [(type_, cameras[type_])]) == type_
                found += 1
    assert len(cameras) >= 47 and found >= 47


async def test_a_protect_camera_keeps_its_shape_without_the_pack(hass: HomeAssistant, hass_ws_client) -> None:
    client = await _client(hass, hass_ws_client)
    _with_unifi(hass)
    drive = _camera(hass, "drive", "G5 Turret")
    other = _camera(hass, "other", "G4 Pro", platform="generic")
    plan = _plan(drive, other)
    await _call(client, type="home_3d/building/save", building=plan)
    before = await _recipes(client)
    # the Protect camera's model, not that of another integration's camera
    assert list(before) == [TURRET]
    # nobody placed it: no update waits for it
    assert pending_items(hass.data[DOMAIN].building, hass.data[DOMAIN].offered_packs) == []

    _without(hass, "amluto.unifi")
    # a save with the copies, one without them, a load, and a change the server makes itself
    sent = {**plan, "recipes": before}
    await _call(client, type="home_3d/building/save", building=copy.deepcopy(sent))
    assert await _recipes(client) == before
    await _call(client, type="home_3d/building/save", building=copy.deepcopy(plan))
    assert await _recipes(client) == before
    home = hass.data[DOMAIN].active
    await home.async_load()
    assert home.building["recipes"] == before
    await home.async_follow_custom_items()
    assert home.building["recipes"] == before


async def test_a_plan_from_before_gets_the_shape_when_it_loads(hass: HomeAssistant, hass_ws_client) -> None:
    client = await _client(hass, hass_ws_client)
    _with_unifi(hass)
    home = hass.data[DOMAIN].active
    await _call(client, type="home_3d/building/save", building=_plan("camera.drive"))
    assert home.building["recipes"] == {}
    revision, floors = home.revision, copy.deepcopy(home.building["floors"])
    assert _camera(hass, "drive", "G5 Turret") == "camera.drive"
    await home.async_load()
    assert list(home.building["recipes"]) == [TURRET]
    # nothing else of the plan changes, and an open editor is not behind
    assert home.revision == revision and home.building["floors"] == floors


async def test_a_camera_has_its_shape_without_the_pack_and_without_a_copy(hass: HomeAssistant, hass_ws_client) -> None:
    """Straight from 1.21.0 or older to 2.0.0 (#728): no plan had a copy then, and the UniFi pack is gone. The shape is
    the one the pack has."""
    client = await _client(hass, hass_ws_client)
    drive = _camera(hass, "drive", "UVC G5 Turret")
    door = _camera(hass, "door", "Some new model")
    await _call(client, type="home_3d/building/save", building=_plan(drive, door))
    shape = await _recipes(client)
    assert list(shape) == [TURRET]
    _with_unifi(hass)
    await _call(client, type="home_3d/building/save", building=_plan(drive, door))
    assert await _recipes(client) == shape


def test_the_shapes_that_come_with_home_3d_are_the_cameras_of_the_unifi_pack() -> None:
    [unifi] = left_packs("amluto.unifi")
    assert camera_shapes()["items"] == [item for item in unifi["items"] if is_camera(item)]
    assert build_bundled.SHAPES.read_bytes() == build_bundled.shapes_text(), "run python tools/build_bundled.py"


def test_the_plans_own_copy_goes_before_the_shape_that_comes_with_home_3d() -> None:
    """A copy of an older or newer pack release is what the home shows: it stays as it is."""
    [turret] = [item for item in camera_shapes()["items"] if item["id"] == TURRET.rsplit(":", 1)[1]]
    mine = recipes.recipe_copy({"id": "amluto.unifi", "release": 99}, {**turret, "size": [0.2, 0.2, 0.2]})
    plan = {**_plan("camera.drive"), "recipes": {TURRET: mine}}
    cameras = PlanCameras(frozenset({"G5 Turret"}))
    assert recipes.with_recipes(plan, None, packs.load_bundled(), cameras=cameras)["recipes"] == {TURRET: mine}


async def test_the_copy_stays_while_the_camera_is_not_known(hass: HomeAssistant, hass_ws_client) -> None:
    """The UniFi integration taken out and set up again, with no pack to take the shape from."""
    client = await _client(hass, hass_ws_client)
    _with_unifi(hass)
    drive = _camera(hass, "drive", "G5 Turret")
    plan = _plan(drive)
    await _call(client, type="home_3d/building/save", building=plan)
    before = await _recipes(client)
    _without(hass, "amluto.unifi")
    er.async_get(hass).async_remove(drive)
    await _call(client, type="home_3d/building/save", building=plan)
    assert await _recipes(client) == before
    # the camera taken out of the plan: its shape goes too
    await _call(client, type="home_3d/building/save", building=_plan())
    assert await _recipes(client) == {}


async def test_a_camera_with_a_look_of_its_own_needs_no_other(hass: HomeAssistant, hass_ws_client) -> None:
    client = await _client(hass, hass_ws_client)
    await _call(client, type="home_3d/packs/import", files=_files())
    drive = _camera(hass, "drive", "G5 Turret")
    plan = _plan(drive, furniture=(_furniture("a", CHAIR_TYPE, look_of=drive),))
    await _call(client, type="home_3d/building/save", building=plan)
    assert list(await _recipes(client)) == [CHAIR_TYPE]


async def test_the_shape_follows_its_pack_and_stays_when_the_pack_goes(hass: HomeAssistant, hass_ws_client) -> None:
    """As before #735: nobody placed it, so a new release needs no question. Placed items keep their copy."""
    client = await _client(hass, hass_ws_client)
    drive = _camera(hass, "drive", "G9 Bullet")
    await _call(client, type="home_3d/building/save", building=_plan(drive))
    assert await _recipes(client) == {}
    # the pack comes in: the camera has its shape at once
    await _call(client, type="home_3d/packs/import", files=_cams(1, 0.1))
    assert (await _recipes(client))["pack:test.cams:g9"]["recipe"]["size"] == [0.1, 0.1, 0.1]
    await _call(client, type="home_3d/packs/import", files=_cams(2, 0.2))
    assert (await _recipes(client))["pack:test.cams:g9"]["recipe"]["size"] == [0.1, 0.1, 0.2]
    await _call(client, type="home_3d/packs/remove", pack_id="test.cams")
    await _call(client, type="home_3d/building/save", building=_plan(drive))
    assert (await _recipes(client))["pack:test.cams:g9"]["release"] == 2
