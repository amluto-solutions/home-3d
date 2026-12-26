"""How many restore points a home keeps and for how long (#845): the options, the marks that stay, deleting one, and
the clean-up at the start, once a day and when the options change."""

from __future__ import annotations

import asyncio
from datetime import timedelta
import time
from typing import Any
from unittest.mock import patch

from homeassistant.core import HomeAssistant
from homeassistant.data_entry_flow import FlowResultType
from homeassistant.util import dt as dt_util
import pytest
from pytest_homeassistant_custom_component.common import MockConfigEntry, async_fire_time_changed

from custom_components.home_3d.const import (
    DOMAIN,
    KEPT_MAX,
    STORAGE_KEY_BUILDING,
    STORAGE_KEY_HISTORY,
    STORAGE_KEY_IMAGES,
)
from custom_components.home_3d.storage import FloorplanData, Home, PointLimits, _rotated
from tests.test_init import _setup
from tests.test_restore_pictures import DAY, _ok, _restart, _setup_entry, _stored


def _ids(hass_storage: dict[str, Any]) -> list[str]:
    return [p["id"] for p in hass_storage[STORAGE_KEY_HISTORY]["data"]["snapshots"]]


def _points(hass_storage: dict[str, Any], ages: list[float]) -> None:
    """A home with a restore point of each age in days, the oldest first: p0, p1 …"""
    _stored(hass_storage, points=[("current.png", age) for age in ages], images=["current.png"])


async def _refused(client, msg: dict) -> str:
    await client.send_json_auto_id(msg)
    result = await client.receive_json()
    assert not result["success"], result
    return result["error"]["code"]


def _writes(home: Home):
    """Counts how often the restore points are written."""
    store = home._history_store
    return patch.object(store, "async_save", wraps=store.async_save)


# ---------------------------------------------------------------------------- what stays


def test_marks_and_the_newest_stay_whatever_the_limits() -> None:
    now = time.time()
    points: list[dict[str, Any]] = [
        {"id": f"m{i}", "saved_at": now - 900 * DAY, "kept": True, "pinned": True} for i in range(KEPT_MAX + 3)
    ]
    points += [{"id": f"r{i}", "saved_at": now - 800 * DAY, "kept": True} for i in range(KEPT_MAX + 1)]
    points += [{"id": f"p{i}", "saved_at": now - (40 - i) * DAY} for i in range(8)]
    left = [p["id"] for p in _rotated(points, PointLimits(5, 7))]
    # every one a person marked, the last repairs, and of the rest only the newest: all of them are too old
    marked = [f"m{i}" for i in range(KEPT_MAX + 3)]
    assert left == [*marked, *(f"r{i}" for i in range(1, KEPT_MAX + 1)), "p7"]
    assert [p["id"] for p in _rotated(points, PointLimits(5, 0))][-5:] == ["p3", "p4", "p5", "p6", "p7"]
    # a restore point without a time is not taken for an old one
    assert len(_rotated([{"id": "x"}, {"id": "y"}], PointLimits(5, 7))) == 2


def test_limits_from_the_options() -> None:
    assert PointLimits.of({}) == (20, 0)
    assert PointLimits.of({"restore_points": 50, "restore_point_days": 30}) == (50, 30)
    assert PointLimits.of({"restore_points": 1, "restore_point_days": -4}) == (5, 0)
    assert PointLimits.of({"restore_points": "many", "restore_point_days": None}) == (20, 0)


# ---------------------------------------------------------------------------- the clean-up


async def test_an_install_from_before_keeps_everything_and_writes_nothing(hass: HomeAssistant, hass_storage) -> None:
    _points(hass_storage, [900 - i for i in range(20)])
    before = hass_storage[STORAGE_KEY_HISTORY]["data"]["snapshots"]
    await _setup(hass)
    assert hass_storage[STORAGE_KEY_HISTORY]["data"]["snapshots"] is before


async def test_old_ones_go_at_the_start_and_once_a_day(hass: HomeAssistant, hass_storage) -> None:
    _points(hass_storage, [40, 31, 29.5, 3])
    entry = MockConfigEntry(domain=DOMAIN, data={}, options={"restore_point_days": 30})
    await _setup_entry(hass, entry)
    assert _ids(hass_storage) == ["p2", "p3"]
    home = hass.data[DOMAIN].active
    # a day later
    home._history = [{**p, "saved_at": p["saved_at"] - DAY} for p in home._history]
    with _writes(home) as saved:
        async_fire_time_changed(hass, dt_util.utcnow() + timedelta(days=1, minutes=1))
        await hass.async_block_till_done()
        assert _ids(hass_storage) == ["p3"]
        assert saved.await_count == 1
        # nothing to remove: nothing is written
        await hass.data[DOMAIN].async_purge_points()
        assert saved.await_count == 1


async def test_the_pictures_of_a_purged_point_go_with_it(hass: HomeAssistant, hass_storage) -> None:
    _stored(hass_storage, points=[("old.png", 40), ("new.png", 1)], images=["current.png", "old.png", "new.png"])
    await _setup_entry(hass, MockConfigEntry(domain=DOMAIN, data={}, options={"restore_point_days": 30}))
    assert sorted(hass.data[DOMAIN].active.images) == ["current.png", "new.png"]
    assert sorted(hass_storage[STORAGE_KEY_IMAGES]["data"]["images"]) == ["current.png", "new.png"]


async def test_a_home_whose_plan_cannot_be_read_keeps_all_its_points(hass: HomeAssistant, hass_storage) -> None:
    _points(hass_storage, [40, 35, 31])
    hass_storage[STORAGE_KEY_BUILDING]["data"]["building"]["version"] = 9999
    await _setup_entry(hass, MockConfigEntry(domain=DOMAIN, data={}, options={"restore_point_days": 30}))
    data: FloorplanData = hass.data[DOMAIN]
    assert data.active.read_only
    assert data.points_over(PointLimits(5, 7)) == [] and await data.async_purge_points() == 0
    assert _ids(hass_storage) == ["p0", "p1", "p2"]


async def test_a_restore_point_can_be_restored_while_it_goes(hass: HomeAssistant, hass_ws_client, hass_storage) -> None:
    _points(hass_storage, [40, 35, 1])
    await _setup(hass)
    home: Home = hass.data[DOMAIN].active
    building = home.snapshot("p0")
    assert building is not None
    hass.data[DOMAIN].point_limits = PointLimits(20, 30)
    removed, revision = await asyncio.gather(home.async_purge_points(), home.async_restore(building))
    assert removed == 2 and revision == 6
    assert home.building["floors"][0]["rooms"] and len(home.history()) == 2


# ---------------------------------------------------------------------------- the choice in the panel


async def test_a_lower_number_asks_first_and_then_removes(
    hass: HomeAssistant, hass_ws_client, hass_storage, mock_frontend
) -> None:
    _points(hass_storage, [40 - i for i in range(12)])
    entry = await _setup(hass)
    data: FloorplanData = hass.data[DOMAIN]
    await data.async_create_home("Flat")
    client = await hass_ws_client(hass)
    assert await _ok(client, {"type": "home_3d/history/limits"}) == {"points": 20, "days": 0}

    ask = await _ok(client, {"type": "home_3d/history/limits/set", "points": 5})
    assert ask == {"points": 20, "days": 0, "removes": 7, "homes": 1, "saved": False}
    assert len(_ids(hass_storage)) == 12 and "restore_points" not in entry.options

    with _writes(data.active) as saved:
        done = await _ok(client, {"type": "home_3d/history/limits/set", "points": 5, "confirm": True})
        await hass.async_block_till_done()
        assert saved.await_count == 1
        # the panel somebody is looking at is not taken away and put back
        mock_frontend["remove_panel"].assert_not_called()
    assert done == {"points": 5, "days": 0, "removes": 7, "homes": 1, "saved": True}
    assert _ids(hass_storage) == [f"p{i}" for i in range(7, 12)]
    assert entry.options == {"restore_points": 5, "restore_point_days": 0}

    # more, or an age none has reached: nothing goes, so nothing is asked; the other value stays
    done = await _ok(client, {"type": "home_3d/history/limits/set", "days": 90})
    assert done == {"points": 5, "days": 90, "removes": 0, "homes": 0, "saved": True}
    await _restart(hass, entry)
    assert hass.data[DOMAIN].point_limits == (5, 90)


async def test_the_limits_have_bounds(hass: HomeAssistant, hass_ws_client) -> None:
    await _setup(hass)
    client = await hass_ws_client(hass)
    for wrong in ({"points": 4}, {"points": 101}, {"days": -1}, {"days": 4000}, {"points": "20"}):
        assert await _refused(client, {"type": "home_3d/history/limits/set", **wrong}) == "invalid_format"


async def test_new_points_push_out_only_unmarked_ones(hass: HomeAssistant, hass_ws_client, hass_storage) -> None:
    _points(hass_storage, [40 - i for i in range(5)])
    await _setup_entry(hass, MockConfigEntry(domain=DOMAIN, data={}, options={"restore_points": 5}))
    client = await hass_ws_client(hass)
    await _ok(client, {"type": "home_3d/history/keep", "snapshot_id": "p0", "keep": True})
    # an older Home 3D goes by `kept`
    first = hass_storage[STORAGE_KEY_HISTORY]["data"]["snapshots"][0]
    assert first["kept"] is True and first["pinned"] is True
    assert hass_storage[STORAGE_KEY_HISTORY]["version"] == 1
    home = hass.data[DOMAIN].active
    for _ in range(6):
        await home.async_snapshot()
    listed = (await _ok(client, {"type": "home_3d/history/list"}))["snapshots"]
    assert len(listed) == 6
    assert [p["id"] for p in listed if p.get("pinned")] == ["p0"]
    assert all(p["size"] > 0 for p in listed)

    # the mark taken away: it goes with the next clean-up, not under the finger
    await _ok(client, {"type": "home_3d/history/keep", "snapshot_id": "p0", "keep": False})
    assert _ids(hass_storage)[0] == "p0"
    assert not {"kept", "pinned"} & set(hass_storage[STORAGE_KEY_HISTORY]["data"]["snapshots"][0])
    assert await hass.data[DOMAIN].async_purge_points() == 1


async def test_deleting_one(hass: HomeAssistant, hass_ws_client, hass_storage) -> None:
    _points(hass_storage, [3, 2, 1])
    await _setup(hass)
    client = await hass_ws_client(hass)
    with _writes(hass.data[DOMAIN].active) as saved:
        await _ok(client, {"type": "home_3d/history/delete", "snapshot_id": "p1"})
        assert saved.await_count == 1
        assert await _refused(client, {"type": "home_3d/history/delete", "snapshot_id": "p1"}) == "not_found"
        assert (
            await _refused(client, {"type": "home_3d/history/keep", "snapshot_id": "p1", "keep": True}) == "not_found"
        )
        assert saved.await_count == 1
    assert _ids(hass_storage) == ["p0", "p2"]


@pytest.mark.parametrize(
    "msg",
    [
        {"type": "home_3d/history/keep", "snapshot_id": "p0", "keep": True},
        {"type": "home_3d/history/delete", "snapshot_id": "p0"},
        {"type": "home_3d/history/limits/set", "points": 5, "confirm": True},
    ],
)
async def test_only_admins_change_them(
    hass: HomeAssistant, hass_ws_client, hass_storage, hass_admin_user, msg: dict[str, Any]
) -> None:
    _points(hass_storage, [40 - i for i in range(8)])
    await _setup(hass)
    client = await hass_ws_client(hass)
    # an editor who is no admin reads the limits and the list, and changes nothing
    await _ok(client, {"type": "home_3d/editors/set", "editors": [hass_admin_user.id]})
    hass_admin_user.groups = []
    assert await _ok(client, {"type": "home_3d/history/limits"}) == {"points": 20, "days": 0}
    assert await _refused(client, msg) == "unauthorized"
    assert len(_ids(hass_storage)) == 8


# ---------------------------------------------------------------------------- the choice under Configure


async def test_the_options_ask_before_points_go(hass: HomeAssistant, hass_storage) -> None:
    _points(hass_storage, [40 - i for i in range(9)])
    entry = await _setup(hass)
    flow = await hass.config_entries.options.async_init(entry.entry_id)
    shown = flow["data_schema"]({})
    assert (shown["restore_points"], shown["restore_point_days"]) == (20, 0)
    step = await hass.config_entries.options.async_configure(flow["flow_id"], {"restore_points": 6})
    assert step["type"] is FlowResultType.FORM and step["step_id"] == "confirm"
    assert step["description_placeholders"] == {"count": "3"}
    assert len(_ids(hass_storage)) == 9
    done = await hass.config_entries.options.async_configure(flow["flow_id"], {})
    assert done["type"] is FlowResultType.CREATE_ENTRY
    await hass.async_block_till_done()
    assert _ids(hass_storage) == [f"p{i}" for i in range(3, 9)]

    flow = await hass.config_entries.options.async_init(entry.entry_id)
    done = await hass.config_entries.options.async_configure(flow["flow_id"], {"restore_points": 40})
    assert done["type"] is FlowResultType.CREATE_ENTRY
    assert entry.options["restore_points"] == 40 and entry.options["restore_picture_days"] == 90
