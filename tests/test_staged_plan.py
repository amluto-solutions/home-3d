"""Plans too large for one websocket message, sent ahead in parts (#674)."""

from __future__ import annotations

import json
from types import SimpleNamespace
from typing import Any

from homeassistant.core import HomeAssistant
import pytest

from custom_components.home_3d import staged_plan
from custom_components.home_3d.const import DOMAIN
from custom_components.home_3d.packs import MAX_MESSAGE_BYTES
from custom_components.home_3d.staged_plan import StagedPlanError, StagedPlans

from .test_init import BUILDING, _setup

PART = 1024 * 1024


def _connection() -> Any:
    return SimpleNamespace(subscriptions={})


async def _send(client, **msg: Any) -> dict[str, Any]:
    await client.send_json_auto_id(msg)
    return await client.receive_json()


def _large() -> dict[str, Any]:
    """A plan whose JSON is larger than Home Assistant takes in one message."""
    return {
        **BUILDING,
        "settings": {**BUILDING["settings"], "mods": {"sample": {"text": "é" + "x" * MAX_MESSAGE_BYTES}}},
    }


async def _stage(client, plan: dict[str, Any]) -> str:
    text = json.dumps(plan, ensure_ascii=False)
    token: dict[str, str] = {}
    for at in range(0, len(text), PART):
        res = await _send(client, type="home_3d/building/stage", part=text[at : at + PART], **token)
        assert res["success"], res
        token = {"token": res["result"]["token"]}
    return token["token"]


def _waiting(hass: HomeAssistant) -> int:
    return len(staged_plan.staged_plans(hass)._staged)


async def test_a_large_plan_is_saved_from_its_parts(hass: HomeAssistant, hass_ws_client) -> None:
    await _setup(hass)
    client = await hass_ws_client(hass)
    plan = _large()
    res = await _send(client, type="home_3d/building/save", staged=await _stage(client, plan), base_revision=0)
    assert res["success"], res
    assert res["result"]["revision"] == 1
    assert hass.data[DOMAIN].building["settings"]["mods"] == plan["settings"]["mods"]
    assert _waiting(hass) == 0

    # the same check of the revision as for a plan in one message, and nothing is kept of a refused one
    late = await _send(client, type="home_3d/building/save", staged=await _stage(client, plan), base_revision=0)
    assert late["error"]["code"] == "conflict"
    assert _waiting(hass) == 0


async def test_parts_are_checked_like_a_plan_in_one_message(hass: HomeAssistant, hass_ws_client) -> None:
    await _setup(hass)
    client = await hass_ws_client(hass)
    for text in ('{"version": 1, "floors"', "[]", '{"version": 1, "floors": 5}'):
        token = (await _send(client, type="home_3d/building/stage", part=text))["result"]["token"]
        res = await _send(client, type="home_3d/building/save", staged=token)
        assert res["error"]["code"] == "invalid_format", text
    assert (await _send(client, type="home_3d/building/save"))["error"]["code"] == "invalid_format"
    both = await _send(client, type="home_3d/building/save", building=BUILDING, staged="a")
    assert both["error"]["code"] == "invalid_format"
    gone = await _send(client, type="home_3d/building/save", staged="unknown")
    assert gone["error"]["code"] == "staged_expired"
    assert hass.data[DOMAIN].active.revision == 0


async def test_parts_belong_to_their_connection_and_go_with_it(hass: HomeAssistant, hass_ws_client) -> None:
    await _setup(hass)
    client = await hass_ws_client(hass)
    other = await hass_ws_client(hass)
    token = await _stage(client, BUILDING)
    for msg in (
        {"type": "home_3d/building/save", "staged": token},
        {"type": "home_3d/building/stage", "part": "x", "token": token},
    ):
        assert (await _send(other, **msg))["error"]["code"] == "staged_expired"
    assert _waiting(hass) == 1
    await client.close()
    await hass.async_block_till_done()
    assert _waiting(hass) == 0


async def test_only_editors_send_a_plan_ahead(hass: HomeAssistant, hass_ws_client, hass_read_only_access_token) -> None:
    await _setup(hass)
    viewer = await hass_ws_client(hass, hass_read_only_access_token)
    refused = await _send(viewer, type="home_3d/building/stage", part="{}")
    assert refused["error"]["code"] == "unauthorized"
    assert _waiting(hass) == 0


async def test_a_backup_restores_a_plan_sent_ahead(hass: HomeAssistant, hass_ws_client) -> None:
    await _setup(hass)
    client = await hass_ws_client(hass)
    plan = _large()
    home = hass.data[DOMAIN].active_id
    homes = [{"id": home, "name": "House", "building": {}}]
    check = await _send(
        client, type="home_3d/backup/import", homes=homes, check_only=True, staged_plan=await _stage(client, plan)
    )
    assert check["success"] and check["result"]["checked"] and not check["result"]["skipped"], check
    # (a small one here: the answer holds the plan, and this test's client takes no more than a message either)
    plan["settings"]["mods"]["sample"]["text"] = "é"
    for rest in ({"homes": homes}, {}):
        res = await _send(client, type="home_3d/backup/import", staged_plan=await _stage(client, plan), **rest)
        assert res["success"], res
        assert hass.data[DOMAIN].building["settings"]["mods"] == plan["settings"]["mods"]
        await _send(client, type="home_3d/building/save", building=BUILDING)
    gone = await _send(client, type="home_3d/backup/import", staged_plan="unknown")
    assert gone["error"]["code"] == "staged_expired"


def test_parts_are_limited_in_size_number_and_time(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(staged_plan, "MAX_PLAN_BYTES", 10)
    monkeypatch.setattr(staged_plan, "MAX_STAGED_BYTES", 15)
    now = [1000.0]
    monkeypatch.setattr(staged_plan.time, "monotonic", lambda: now[0])
    staged = StagedPlans()
    a, b = _connection(), _connection()

    # one plan, in bytes as sent: the parts so far go too
    token = staged.add(a, 1, None, "éé")
    with pytest.raises(StagedPlanError) as err:
        staged.add(a, 2, token, "1234567")
    assert err.value.code == "too_large"
    assert not staged._staged and not a.subscriptions

    # every plan together
    first = staged.add(a, 3, None, "x" * 10)
    with pytest.raises(StagedPlanError) as err:
        staged.add(b, 1, None, "x" * 6)
    assert err.value.code == "staged_full"
    assert list(staged._staged) == [first] and not b.subscriptions

    # plans of one connection: the oldest makes room
    second = staged.add(a, 4, None, "x")
    third = staged.add(a, 5, None, "y")
    assert list(staged._staged) == [second, third]
    assert list(a.subscriptions) == [4, 5]

    # time, counted from the last part
    now[0] += staged_plan.STAGE_SECONDS
    assert staged.add(a, 6, third, "z") == third
    now[0] += 1
    with pytest.raises(StagedPlanError) as err:
        staged.take(a, second)
    assert err.value.code == "staged_expired"
    assert staged.take(a, third) == ["y", "z"]
    assert not staged._staged and not a.subscriptions
