"""The endpoint for AI agents (#696): who gets in, its limits, and the Model Context Protocol of today and before. Also
the editor's side: the options and the websocket commands (#697)."""

from __future__ import annotations

import asyncio
import gzip
import json
import logging
from typing import Any
from unittest.mock import patch

from homeassistant.core import HomeAssistant
from homeassistant.data_entry_flow import FlowResultType
import pytest
from pytest_homeassistant_custom_component.common import MockUser
from pytest_homeassistant_custom_component.typing import ClientSessionGenerator, WebSocketGenerator

from custom_components.home_3d.agent import protocol
from custom_components.home_3d.agent.guide import EXAMPLE
from custom_components.home_3d.const import AGENT_URL, DATA_AGENT, DATA_EDITORS
from tests.test_agent_tools import answer_of, rpc, switched_on, use
from tests.test_init import _setup

META = "io.modelcontextprotocol/"
NOW = "2026-07-28"


def modern(method: str, params: dict[str, Any] | None = None, **headers: str | None) -> dict[str, Any]:
    """A request of the current protocol: the version in the body and the headers that mirror it."""
    meta = {f"{META}protocolVersion": NOW, f"{META}clientCapabilities": {}}
    usual: dict[str, str | None] = {"MCP-Protocol-Version": NOW, "Mcp-Method": method}
    if params and "name" in params:
        usual["Mcp-Name"] = params["name"]
    usual |= {key.replace("_", "-"): value for key, value in headers.items()}
    return {
        "json": rpc(method, (params or {}) | {"_meta": meta}),
        "headers": {key: value for key, value in usual.items() if value is not None},
    }


# ---------------------------------------------------------------------------- who gets in


async def test_the_endpoint_is_not_there_until_it_is_switched_on(
    hass: HomeAssistant, hass_client: ClientSessionGenerator
) -> None:
    entry = await _setup(hass)
    client = await hass_client()
    for method in ("post", "get", "delete"):
        assert (await getattr(client, method)(AGENT_URL, json=rpc("ping"))).status == 404
    # the second option alone opens nothing
    hass.config_entries.async_update_entry(entry, options={"agent_devices": True})
    assert (await client.post(AGENT_URL, json=rpc("ping"))).status == 404
    hass.config_entries.async_update_entry(entry, options={"agent_access": True})
    assert (await client.post(AGENT_URL, json=rpc("ping"))).status == 200
    for method in ("get", "delete"):
        response = await getattr(client, method)(AGENT_URL)
        assert response.status == 405 and response.headers["Allow"] == "POST"
    hass.config_entries.async_update_entry(entry, options={})
    assert (await client.post(AGENT_URL, json=rpc("ping"))).status == 404
    hass.config_entries.async_update_entry(entry, options={"agent_access": True})
    assert await hass.config_entries.async_unload(entry.entry_id)
    assert (await client.post(AGENT_URL, json=rpc("ping"))).status == 404


async def test_a_token_is_needed(hass: HomeAssistant, hass_client_no_auth: ClientSessionGenerator) -> None:
    await switched_on(hass)
    client = await hass_client_no_auth()
    for headers in ({}, {"Authorization": "Bearer nonsense"}):
        for method in ("post", "get", "delete"):
            assert (await getattr(client, method)(AGENT_URL, json=rpc("ping"), headers=headers)).status == 401


async def test_only_editors(
    hass: HomeAssistant,
    hass_client: ClientSessionGenerator,
    hass_admin_user: MockUser,
    hass_read_only_access_token: str,
    hass_read_only_user: MockUser,
    caplog: pytest.LogCaptureFixture,
) -> None:
    """The list of editors decides, at every request: not being an admin is fine, not being on the list is not."""
    await switched_on(hass)
    reader = await hass_client(hass_read_only_access_token)
    response = await reader.post(AGENT_URL, json=use("get_plan"))
    assert response.status == 403 and "result" not in await response.json()
    assert hass_read_only_user.id in caplog.text and "was refused the agent access: not an editor" in caplog.text
    editors = hass.data[DATA_EDITORS]
    await editors.async_set([hass_admin_user.id, hass_read_only_user.id])
    assert (await reader.post(AGENT_URL, json=use("get_plan"))).status == 200
    await editors.async_set([hass_admin_user.id])
    assert (await reader.post(AGENT_URL, json=use("get_plan"))).status == 403


async def test_web_pages_of_other_addresses_are_refused(
    hass: HomeAssistant, hass_client: ClientSessionGenerator, caplog: pytest.LogCaptureFixture
) -> None:
    """DNS rebinding: the Origin is the attacker's and so is the Host; only the configured addresses count."""
    await switched_on(hass)
    hass.config.internal_url = "http://home.example:8123"
    client = await hass_client()
    for origin in ("http://evil.example", "null", "", "http://home.example", "https://home.example:8123", "file://"):
        headers = {"Origin": origin, "Host": "evil.example"}
        response = await client.post(AGENT_URL, json=rpc("ping"), headers=headers)
        assert response.status == 403, origin
        assert "id" not in await response.json()
    assert "a web page of another address" in caplog.text
    headers = {"Origin": "http://HOME.example:8123"}
    assert (await client.post(AGENT_URL, json=rpc("ping"), headers=headers)).status == 200


async def test_one_user_never_sees_the_draft_of_another(
    hass: HomeAssistant,
    hass_client: ClientSessionGenerator,
    hass_admin_user: MockUser,
    hass_read_only_access_token: str,
    hass_read_only_user: MockUser,
) -> None:
    await switched_on(hass)
    await hass.data[DATA_EDITORS].async_set([hass_admin_user.id, hass_read_only_user.id])
    one, other = await hass_client(), await hass_client(hass_read_only_access_token)
    told = await answer_of(await one.post(AGENT_URL, json=use("set_draft", plan=EXAMPLE)))
    for name, arguments in (
        ("get_draft", {}),
        ("check_draft", {}),
        ("draw_draft", {}),
        ("clear_draft", {"revision": told["revision"]}),
        ("submit_draft", {"revision": told["revision"]}),
        ("edit_draft", {"revision": told["revision"], "operations": [{"op": "remove", "what": "door", "index": 0}]}),
    ):
        assert "You have no draft" in await answer_of(await other.post(AGENT_URL, json=use(name, **arguments))), name
    guide = await answer_of(await other.post(AGENT_URL, json=use("get_guide")))
    assert "You have no draft yet" in guide["text"]
    assert (await answer_of(await one.post(AGENT_URL, json=use("get_draft"))))["revision"] == told["revision"]


# ---------------------------------------------------------------------------- limits


async def test_too_much_is_refused_before_it_is_read(hass: HomeAssistant, hass_client: ClientSessionGenerator) -> None:
    await switched_on(hass)
    client = await hass_client()
    json_type = {"Content-Type": "application/json"}

    async def chunks():
        for _ in range(60):
            yield b" " * 50_000

    for body in (b" " * (protocol.MAX_BODY + 1), chunks()):
        with patch.object(protocol, "_parse") as parse:
            assert (await client.post(AGENT_URL, data=body, headers=json_type)).status == 413
        assert not parse.called
    for headers, status in (
        ({"Content-Type": "text/plain"}, 415),
        (json_type | {"Accept": "text/html"}, 406),
        (json_type | {"Accept": "application/json, text/event-stream"}, 200),
    ):
        response = await client.post(AGENT_URL, data=json.dumps(rpc("ping")), headers=headers)
        assert response.status == status, headers
    # small on the way, endless once unpacked
    bomb = gzip.compress(b" " * 20_000_000)
    response = await client.post(AGENT_URL, data=bomb, headers=json_type | {"Content-Encoding": "gzip"})
    assert response.status == 415


async def test_too_many_requests(
    hass: HomeAssistant, hass_client: ClientSessionGenerator, caplog: pytest.LogCaptureFixture
) -> None:
    await switched_on(hass)
    client = await hass_client()
    with patch.object(protocol.time, "monotonic", return_value=1000.0):
        answers = [(await client.post(AGENT_URL, json=rpc("ping"))).status for _ in range(int(protocol.BURST) + 5)]
        assert answers == [200] * int(protocol.BURST) + [429] * 5
        refused = await client.post(AGENT_URL, json=rpc("ping"))
        assert refused.headers["Retry-After"] == "1"
    # a flood of refusals is one line in the log
    assert caplog.text.count("too many requests") == 1
    with patch.object(protocol.time, "monotonic", return_value=1001.0):
        answers = [(await client.post(AGENT_URL, json=rpc("ping"))).status for _ in range(3)]
        assert answers == [200, 200, 429]


async def test_only_a_few_at_once(hass: HomeAssistant, hass_client: ClientSessionGenerator) -> None:
    await switched_on(hass)
    client = await hass_client()
    go_on = asyncio.Event()

    async def slow(*_: Any) -> dict[str, Any]:
        await go_on.wait()
        return {"content": [], "isError": False}

    with patch.object(protocol, "call_tool", slow):
        running = [
            asyncio.create_task(client.post(AGENT_URL, json=use("get_guide"))) for _ in range(protocol.MAX_AT_ONCE)
        ]
        await asyncio.sleep(0.2)
        assert (await client.post(AGENT_URL, json=use("get_guide"))).status == 429
        go_on.set()
        assert [(await task).status for task in running] == [200] * protocol.MAX_AT_ONCE
    assert (await client.post(AGENT_URL, json=use("get_guide"))).status == 200


async def test_nothing_of_a_request_is_logged(
    hass: HomeAssistant, hass_client: ClientSessionGenerator, caplog: pytest.LogCaptureFixture
) -> None:
    caplog.set_level(logging.DEBUG, logger="custom_components.home_3d")
    await switched_on(hass)
    client = await hass_client()
    plan = {"floors": [{"name": "topsecret", "rooms": [{"name": "topsecret", "points": [[0, 0]]}]}]}
    await client.post(AGENT_URL, json=use("set_draft", plan=plan))
    await client.post(AGENT_URL, json=use("topsecret"))
    await client.post(AGENT_URL, json=rpc("topsecret"))
    await client.post(AGENT_URL, data=b'{"topsecret', headers={"Content-Type": "application/json"})
    with patch.object(protocol, "call_tool", side_effect=KeyError("topsecret")):
        response = await client.post(AGENT_URL, json=use("get_plan"))
    assert (await response.json())["error"]["code"] == -32603
    assert "called set_draft as an agent" in caplog.text and "failed: KeyError" in caplog.text
    assert "topsecret" not in caplog.text


# ---------------------------------------------------------------------------- the protocol


@pytest.mark.parametrize(
    ("body", "status", "code"),
    [
        (b"{", 400, -32700),
        (b"\xff\xfe", 400, -32700),
        (b"[" * 100_000, 400, -32600),
        (b"[]", 400, -32600),
        (b'[{"jsonrpc":"2.0","id":1,"method":"ping"}]', 400, -32600),
        (b"5", 400, -32600),
        (b'{"id":1,"method":"ping"}', 400, -32600),
        (b'{"jsonrpc":"2.0","id":1}', 400, -32600),
        (b'{"jsonrpc":"2.0","id":null,"method":"ping"}', 400, -32600),
        (b'{"jsonrpc":"2.0","id":{},"method":"ping"}', 400, -32600),
        (b'{"jsonrpc":"2.0","id":1,"method":"ping","x":' + b"[" * 60 + b"]" * 60 + b"}", 400, -32600),
        (b'{"jsonrpc":"2.0","id":1,"method":"resources/list"}', 200, -32601),
        (b'{"jsonrpc":"2.0","id":1,"method":"server/discover"}', 200, -32601),
        (b'{"jsonrpc":"2.0","id":1,"method":"tools/call","params":[]}', 200, -32602),
        (b'{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"rm"}}', 200, -32602),
        (b'{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":["get_plan"]}}', 200, -32602),
        (b'{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"get_plan","arguments":[]}}', 200, -32602),
    ],
)
async def test_bad_messages(
    hass: HomeAssistant, hass_client: ClientSessionGenerator, body: bytes, status: int, code: int
) -> None:
    await switched_on(hass)
    client = await hass_client()
    response = await client.post(AGENT_URL, data=body, headers={"Content-Type": "application/json"})
    answer = await response.json()
    assert (response.status, answer["error"]["code"]) == (status, code)
    assert answer["jsonrpc"] == "2.0"


async def test_numbers_that_are_none(hass: HomeAssistant, hass_client: ClientSessionGenerator) -> None:
    """JSON from outside can hold an endless number."""
    await switched_on(hass)
    client = await hass_client()
    for number in ("1e999", "NaN", "-Infinity", "1" + "0" * 4000):
        for arguments in (
            f'{{"words":"sofa","max_width":{number}}}',
            f'{{"words":"sofa","limit":{number}}}',
            f'{{"words":"sofa","limit":{number}}}',
        ):
            body = use("search_items")
            text = json.dumps(body).replace('"arguments": {}', f'"arguments": {arguments}')
            response = await client.post(AGENT_URL, data=text, headers={"Content-Type": "application/json"})
            assert "do not fit" in await answer_of(response)
        text = json.dumps(use("set_draft")).replace(
            '"arguments": {}', f'"arguments": {{"plan":{{"floors":[{{"elevation":{number},"rooms":[]}}]}}}}'
        )
        response = await client.post(AGENT_URL, data=text, headers={"Content-Type": "application/json"})
        assert "elevation is no number" in (await answer_of(response))["left_out"][0]


async def test_the_protocols_with_a_handshake(hass: HomeAssistant, hass_client: ClientSessionGenerator) -> None:
    await switched_on(hass)
    client = await hass_client()

    async def ask(message: dict[str, Any], **headers: str) -> Any:
        sent = {key.replace("_", "-"): value for key, value in headers.items()}
        response = await client.post(AGENT_URL, json=message, headers=sent)
        assert response.status == 200
        assert response.headers["Cache-Control"] == "no-store"
        return (await response.json())["result"]

    for asked, agreed in (
        ("2025-11-25", "2025-11-25"),
        ("2025-03-26", "2025-03-26"),
        ("2024-11-05", "2025-11-25"),
        (None, "2025-11-25"),
        (["x"], "2025-11-25"),
    ):
        hello = await ask(rpc("initialize", {"protocolVersion": asked}))
        assert hello["protocolVersion"] == agreed
        assert hello["capabilities"] == {"tools": {}} and hello["serverInfo"]["name"] == "home-3d"
    assert await ask(rpc("ping", request_id="a")) == {}
    listed = await ask(rpc("tools/list"), MCP_Protocol_Version="2025-11-25")
    assert set(listed) == {"tools"}
    # a made-up version is refused, with those there are
    response = await client.post(AGENT_URL, json=rpc("ping"), headers={"MCP-Protocol-Version": "1999-01-01"})
    error = (await response.json())["error"]
    assert response.status == 400 and NOW in error["data"]["supported"]
    for message in (rpc("notifications/cancelled", {}, None), {"jsonrpc": "2.0", "id": 4, "result": {}}):
        response = await client.post(AGENT_URL, json=message)
        assert response.status == 202 and await response.read() == b""


async def test_the_protocol_without_a_handshake(hass: HomeAssistant, hass_client: ClientSessionGenerator) -> None:
    await switched_on(hass)
    client = await hass_client()

    async def ask(request: dict[str, Any]) -> tuple[int, Any]:
        response = await client.post(AGENT_URL, **request)
        return response.status, await response.json()

    status, answer = await ask(modern("server/discover"))
    assert status == 200 and answer["result"]["resultType"] == "complete"
    assert NOW in answer["result"]["supportedVersions"]
    status, answer = await ask(modern("tools/list"))
    assert answer["result"]["cacheScope"] == "private" and answer["result"]["tools"]
    assert answer["result"]["_meta"][f"{META}serverInfo"]["name"] == "home-3d"
    status, answer = await ask(modern("tools/call", {"name": "get_guide"}, Mcp_Name="=?base64?Z2V0X2d1aWRl?="))
    assert status == 200 and answer["result"]["isError"] is False

    no_capabilities = modern("tools/list")
    del no_capabilities["json"]["params"]["_meta"][f"{META}clientCapabilities"]
    no_version = modern("tools/list")
    del no_version["json"]["params"]["_meta"]
    future = modern("tools/list", MCP_Protocol_Version="2030-01-01")
    for request, want_status, want_code in (
        (modern("tools/list", MCP_Protocol_Version=None), 400, -32020),
        (modern("tools/list", MCP_Protocol_Version="2025-06-18"), 400, -32022),
        (modern("tools/list", Mcp_Method=None), 400, -32020),
        (modern("tools/list", Mcp_Method="tools/call"), 400, -32020),
        (modern("tools/call", {"name": "get_guide"}, Mcp_Name="get_plan"), 400, -32020),
        (modern("tools/call", {"name": "get_guide"}, Mcp_Name="=?base64?%%%?="), 400, -32020),
        (no_capabilities, 400, -32602),
        (no_version, 400, -32602),
        (future, 400, -32022),
        (modern("initialize"), 404, -32601),
        (modern("resources/list"), 404, -32601),
    ):
        status, answer = await ask(request)
        assert (status, answer["error"]["code"]) == (want_status, want_code), request


async def test_the_list_of_tools_is_complete(hass: HomeAssistant, hass_client: ClientSessionGenerator) -> None:
    """An agent should succeed from the list and the guide alone: each tool says what it does and takes."""
    await switched_on(hass, devices=True)
    client = await hass_client()
    tools = (await (await client.post(AGENT_URL, json=rpc("tools/list"))).json())["result"]["tools"]
    names = (
        "get_guide get_plan get_draft set_draft edit_draft check_draft draw_draft search_items list_devices "
        "submit_draft clear_draft"
    )
    assert " ".join(tool["name"] for tool in tools) == names
    for tool in tools:
        schema = tool["inputSchema"]
        assert len(tool["description"]) > 60 and schema["type"] == "object" and tool["annotations"]["title"]
        assert set(schema.get("required", [])) <= set(schema["properties"])
    read_only = {tool["name"] for tool in tools if tool["annotations"]["readOnlyHint"]}
    assert read_only == {tool["name"] for tool in tools} - {"set_draft", "edit_draft", "submit_draft", "clear_draft"}


# ---------------------------------------------------------------------------- the editor's side


async def test_the_options(hass: HomeAssistant) -> None:
    """Both are off until someone switches them on; a saved form keeps the others."""
    entry = await _setup(hass)
    assert protocol.agent_options(hass) == (False, False)
    flow = await hass.config_entries.options.async_init(entry.entry_id)
    defaults = flow["data_schema"]({})
    assert defaults["agent_access"] is False and defaults["agent_devices"] is False
    done = await hass.config_entries.options.async_configure(flow["flow_id"], defaults | {"agent_access": True})
    assert done["type"] is FlowResultType.CREATE_ENTRY
    await hass.async_block_till_done()
    assert protocol.agent_options(hass) == (True, False)
    assert entry.options["show_in_sidebar"] is True


async def test_the_editor_reads_and_clears_the_waiting_draft(
    hass: HomeAssistant, hass_client: ClientSessionGenerator, hass_ws_client: WebSocketGenerator
) -> None:
    entry = await _setup(hass)
    ws = await hass_ws_client(hass)

    async def command(kind: str, **more: Any) -> Any:
        await ws.send_json_auto_id({"type": f"home_3d/agent/{kind}", **more})
        while (answer := await ws.receive_json())["type"] != "result":
            events.append(answer["event"])
        return answer

    events: list[dict[str, Any]] = []
    nothing = {"enabled": False, "devices": False, "url_path": "/api/home_3d/mcp", "draft": None}
    assert (await command("get"))["result"] == nothing
    assert (await command("subscribe"))["success"]
    event = (await ws.receive_json())["event"]
    assert event == {"home_id": "home", "enabled": False, "revision": None, "submitted": False}
    hass.config_entries.async_update_entry(entry, options={"agent_access": True})
    assert (await ws.receive_json())["event"]["enabled"] is True
    client = await hass_client()
    told = await answer_of(await client.post(AGENT_URL, json=use("set_draft", plan=EXAMPLE)))
    assert (await ws.receive_json())["event"]["revision"] == told["revision"]
    done = await answer_of(await client.post(AGENT_URL, json=use("submit_draft", revision=told["revision"])))
    assert (await ws.receive_json())["event"]["submitted"] is True

    draft = (await command("get", home_id="home"))["result"]["draft"]
    assert draft["plan"] == EXAMPLE and draft["submitted"] is True and draft["user_name"]
    assert draft["revision"] == done["revision"] and draft["updated"].startswith("20")
    # an agent changed it since: the editor must look again
    assert (await command("clear", revision=told["revision"]))["error"]["code"] == "conflict"
    assert (await command("clear", revision=done["revision"]))["success"]
    assert (await command("get"))["result"]["draft"] is None
    assert events[-1]["revision"] is None
    assert (await command("get", home_id="nowhere"))["error"]["code"] == "home_not_found"


async def test_the_submitted_draft_waits_before_a_newer_one(hass: HomeAssistant) -> None:
    await switched_on(hass)
    drafts = hass.data[DATA_AGENT].drafts
    ready = drafts.submit(drafts.put("home", "one", EXAMPLE, None))
    newer = drafts.put("home", "two", EXAMPLE, None)
    assert drafts.waiting("home") is ready
    drafts.clear(ready)
    assert drafts.waiting("home") is newer


async def test_the_websocket_commands_are_for_editors(
    hass: HomeAssistant, hass_ws_client: WebSocketGenerator, hass_read_only_access_token: str
) -> None:
    await switched_on(hass)
    ws = await hass_ws_client(hass, hass_read_only_access_token)
    for kind, more in (("get", {}), ("clear", {"revision": 1}), ("subscribe", {})):
        await ws.send_json_auto_id({"type": f"home_3d/agent/{kind}", **more})
        assert (await ws.receive_json())["error"]["code"] == "unauthorized"
