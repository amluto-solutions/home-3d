"""The Model Context Protocol over HTTP for AI agents (#696): `POST /api/home_3d/mcp`.

One request, one JSON answer, nothing kept between them. It speaks the current protocol (2026-07-28: each request names
its version) and the ones before it (an `initialize` first), so today's and older agents can both connect.

Who gets in: Home Assistant checks the access token (`requires_auth`); then the option must be on (404 when it is off),
a browser page must come from this Home Assistant (the Origin check against DNS rebinding), and the user must be on the
editors list. Requests are counted and their size is limited before anything is read or worked out. The log names the
user and the tool, never what a request holds.
"""

from __future__ import annotations

import asyncio
import base64
import binascii
from collections.abc import Iterator
from contextlib import contextmanager
from dataclasses import dataclass, field
from http import HTTPStatus
import json
import logging
import re
import time
import traceback
from typing import Any

from aiohttp import web
from homeassistant.auth.models import User
from homeassistant.components.http import KEY_HASS_USER, HomeAssistantView
from homeassistant.core import HomeAssistant
from homeassistant.helpers.http import KEY_HASS
from homeassistant.loader import async_get_integration
from yarl import URL

from ..const import AGENT_URL, CONF_AGENT_ACCESS, CONF_AGENT_DEVICES, DATA_AGENT, DOMAIN
from ..editors import can_edit
from .clean import MAX_DRAFT_BYTES, depth_ok
from .tools import TOOLS, AgentTools, call_tool, list_tools

_LOGGER = logging.getLogger(__name__)

# the versions that start with `initialize`, newest first, and the ones where every request names its version
LEGACY_VERSIONS = ("2025-11-25", "2025-06-18", "2025-03-26")
MODERN_VERSIONS = ("2026-07-28",)
# a legacy request without the header (2025-06-18, "Protocol Version Header")
ASSUMED_VERSION = "2025-03-26"

META = "io.modelcontextprotocol/"
PARSE_ERROR, INVALID_REQUEST, METHOD_NOT_FOUND, INVALID_PARAMS = -32700, -32600, -32601, -32602
INTERNAL_ERROR, HEADER_MISMATCH, UNSUPPORTED_VERSION = -32603, -32020, -32022

# a request may hold the largest draft and the words around it
MAX_BODY = MAX_DRAFT_BYTES + 64 * 1024
# the most a body may open before it is parsed (#698); depth_ok holds the message to less after parsing
MAX_BODY_DEPTH = 64
BODY_SECONDS = 30
# how many requests a user may send: this many at once, and then this many a second
BURST, PER_SECOND = 60.0, 2.0
MAX_AT_ONCE = 4
# a user who is refused over and over is logged once in this many seconds
REFUSAL_LOG_SECONDS = 60
# how long a client may keep the list of tools (the options can change it)
LIST_TTL_MS = 60_000

INSTRUCTIONS = (
    "Home 3D keeps a floor plan of a home. With these tools you prepare a draft of it from floor plans and photos. "
    "Call get_guide first. You cannot save the plan: a person imports your draft in the Home 3D editor."
)
HEADERS = {"Cache-Control": "no-store", "X-Content-Type-Options": "nosniff"}


class RpcError(Exception):
    """A request answered with a JSON-RPC error."""

    def __init__(self, code: int, message: str, status: int = HTTPStatus.OK, data: Any = None) -> None:
        super().__init__(message)
        self.code = code
        self.message = message
        self.status = status
        self.data = data


@dataclass(slots=True)
class _Caller:
    """What is counted for one user."""

    tokens: float = BURST
    counted: float = 0.0
    running: int = 0
    logged: dict[str, float] = field(default_factory=dict)
    # a user's calls run one after the other, so two changes of a draft never mix
    lock: asyncio.Lock = field(default_factory=asyncio.Lock)


def agent_options(hass: HomeAssistant) -> tuple[bool, bool]:
    """Whether agents may connect, and whether they may read the names of devices."""
    if hass.data.get(DOMAIN) is None:
        return False, False
    for entry in hass.config_entries.async_loaded_entries(DOMAIN):
        access = entry.options.get(CONF_AGENT_ACCESS) is True
        return access, access and entry.options.get(CONF_AGENT_DEVICES) is True
    return False, False


def _origin(url: str | None) -> str | None:
    """The scheme, host and port of an address."""
    try:
        found = URL(url or "")
        return str(found.origin()).lower() if found.host and found.scheme in ("http", "https") else None
    except ValueError:
        return None


def own_origin(hass: HomeAssistant, origin: str) -> bool:
    """Whether a page of this address may ask: only Home Assistant's own configured addresses. The request's Host is no
    help here: with DNS rebinding it is the attacker's name, the same as the Origin."""
    asked = _origin(origin)
    return asked is not None and asked in {_origin(hass.config.internal_url), _origin(hass.config.external_url)}


def _error(request_id: Any, err: RpcError) -> dict[str, Any]:
    error: dict[str, Any] = {"code": err.code, "message": err.message}
    if err.data is not None:
        error["data"] = err.data
    # without an id where the request's own could not be read
    return {"jsonrpc": "2.0", "error": error} | ({} if request_id is None else {"id": request_id})


def _answer(body: dict[str, Any] | None, status: int = HTTPStatus.OK, **headers: str) -> web.Response:
    if body is None:
        return web.Response(status=status, headers=HEADERS | headers)
    return web.json_response(
        body, status=status, headers=HEADERS | headers, dumps=lambda value: json.dumps(value, ensure_ascii=False)
    )


def _refuse(status: int, message: str, **headers: str) -> web.Response:
    return _answer(_error(None, RpcError(INVALID_REQUEST, message)), status, **headers)


async def _read_body(request: web.Request) -> bytes | None:
    """The request's body, None when it is too long (read no further than that)."""
    if request.content_length is not None and request.content_length > MAX_BODY:
        return None
    body = bytearray()
    async for chunk in request.content.iter_chunked(64 * 1024):
        body += chunk
        if len(body) > MAX_BODY:
            return None
    return bytes(body)


# a string of JSON (to its end, or to the end of the body when it never ends) or a bracket; nothing else counts
_NESTING = re.compile(rb'"(?:[^"\\]|\\.)*"?|[\[\]{}]', re.DOTALL)


def nesting_ok(body: bytes, limit: int = MAX_BODY_DEPTH) -> bool:
    """Whether a body opens no more than `limit` levels, brackets inside strings left out: one pass, no parsing."""
    depth = 0
    for found in _NESTING.finditer(body):
        bracket = found.group()
        if bracket in (b"[", b"{"):
            depth += 1
            if depth > limit:
                return False
        elif bracket in (b"]", b"}"):
            depth -= 1
    return True


def _parse(body: bytes) -> Any:
    """The message (in the executor)."""
    if not nesting_ok(body):
        raise RpcError(INVALID_REQUEST, "The request nests too deeply", HTTPStatus.BAD_REQUEST)
    try:
        message = json.loads(body.decode("utf-8"))
    except (ValueError, RecursionError) as err:
        raise RpcError(PARSE_ERROR, "The request is not valid JSON", HTTPStatus.BAD_REQUEST) from err
    if isinstance(message, list):
        raise RpcError(INVALID_REQUEST, "Send one message at a time: batches are not taken", HTTPStatus.BAD_REQUEST)
    if not isinstance(message, dict) or message.get("jsonrpc") != "2.0":
        raise RpcError(INVALID_REQUEST, 'Expected a JSON-RPC 2.0 message ("jsonrpc": "2.0")', HTTPStatus.BAD_REQUEST)
    if not depth_ok(message):
        raise RpcError(INVALID_REQUEST, "The request nests too deeply", HTTPStatus.BAD_REQUEST)
    return message


def _header_value(value: str) -> str | None:
    """A header that mirrors a value of the body; one with other characters comes as =?base64?…?=."""
    if not (value.startswith("=?base64?") and value.endswith("?=")):
        return value
    try:
        return base64.b64decode(value[9:-2], validate=True).decode("utf-8")
    except (binascii.Error, ValueError):
        return None


def _modern_version(request: web.Request, message: dict[str, Any]) -> str | None:
    """The version a request of the current protocol names, after checking what that protocol asks of it; None for a
    request of an older one."""
    params = message.get("params")
    meta = params.get("_meta") if isinstance(params, dict) else None
    named = meta.get(f"{META}protocolVersion") if isinstance(meta, dict) else None
    header = request.headers.get("MCP-Protocol-Version")
    if named is None and (header is None or header in LEGACY_VERSIONS):
        return None
    bad = HTTPStatus.BAD_REQUEST
    for version in (named, header):
        if version is not None and version not in MODERN_VERSIONS:
            data = {"supported": [*MODERN_VERSIONS, *LEGACY_VERSIONS], "requested": str(version)[:40]}
            raise RpcError(UNSUPPORTED_VERSION, "Unsupported protocol version", bad, data)
    if named is None:
        raise RpcError(INVALID_PARAMS, f'params._meta needs "{META}protocolVersion"', bad)
    if header != named:
        raise RpcError(HEADER_MISMATCH, "The header MCP-Protocol-Version must equal the version in _meta", bad)
    if "id" in message and not isinstance(meta, dict | None):
        raise RpcError(INVALID_PARAMS, "params._meta must be an object", bad)
    if "id" in message and not isinstance((meta or {}).get(f"{META}clientCapabilities"), dict):
        raise RpcError(INVALID_PARAMS, f'params._meta needs "{META}clientCapabilities"', bad)
    if request.headers.get("Mcp-Method") != message.get("method"):
        raise RpcError(HEADER_MISMATCH, "The header Mcp-Method must equal the method", bad)
    if message.get("method") == "tools/call":
        name = request.headers.get("Mcp-Name")
        if name is None or not isinstance(params, dict) or _header_value(name) != params.get("name"):
            raise RpcError(HEADER_MISMATCH, "The header Mcp-Name must equal the tool's name", bad)
    return str(named)


class AgentView(HomeAssistantView):
    """The endpoint for AI agents."""

    url = AGENT_URL
    name = f"{DOMAIN}:agent"
    requires_auth = True

    def __init__(self) -> None:
        self._callers: dict[str, _Caller] = {}

    async def get(self, request: web.Request) -> web.Response:
        """There is no stream to listen to and no session to end: only POST."""
        hass: HomeAssistant = request.app[KEY_HASS]
        if not agent_options(hass)[0]:
            raise web.HTTPNotFound
        return _refuse(HTTPStatus.METHOD_NOT_ALLOWED, "Only POST is taken here", Allow="POST")

    delete = get

    async def post(self, request: web.Request) -> web.Response:
        hass: HomeAssistant = request.app[KEY_HASS]
        user: User = request[KEY_HASS_USER]
        if not agent_options(hass)[0]:
            # as if there were nothing here
            raise web.HTTPNotFound
        caller = self._callers.setdefault(user.id, _Caller())
        if (wait := self._wait(caller)) is not None:
            self._log_refusal(user, caller, "too many requests")
            return _refuse(HTTPStatus.TOO_MANY_REQUESTS, "Too many requests. Wait a little.", **{"Retry-After": wait})
        origin = request.headers.get("Origin")
        if origin is not None and not own_origin(hass, origin):
            self._log_refusal(user, caller, "a web page of another address")
            return _refuse(HTTPStatus.FORBIDDEN, "This web page may not use the agent access")
        if not can_edit(hass, user):
            self._log_refusal(user, caller, "not an editor")
            return _refuse(HTTPStatus.FORBIDDEN, "This user is not on the list of Home 3D editors")
        if request.content_type != "application/json" or request.headers.get("Content-Encoding"):
            return _refuse(HTTPStatus.UNSUPPORTED_MEDIA_TYPE, "Send application/json, not compressed")
        accept = request.headers.get("Accept", "*/*")
        if not any(kind in accept for kind in ("application/json", "application/*", "*/*")):
            return _refuse(HTTPStatus.NOT_ACCEPTABLE, "The answer is application/json")
        with self._running(caller):
            return await self._answer(hass, user, caller, request)

    @staticmethod
    def _wait(caller: _Caller) -> str | None:
        """Count one request; the seconds to wait when it is one too many."""
        now = time.monotonic()
        if caller.counted:
            caller.tokens = min(BURST, caller.tokens + (now - caller.counted) * PER_SECOND)
        caller.counted = now
        if caller.tokens < 1 or caller.running >= MAX_AT_ONCE:
            return "1"
        caller.tokens -= 1
        return None

    @staticmethod
    @contextmanager
    def _running(caller: _Caller) -> Iterator[None]:
        caller.running += 1
        try:
            yield
        finally:
            caller.running -= 1

    @staticmethod
    def _log_refusal(user: User, caller: _Caller, why: str) -> None:
        """Like the audit of the websocket commands (#188), but not for every one of a flood of requests."""
        now = time.monotonic()
        if now - caller.logged.get(why, -REFUSAL_LOG_SECONDS) >= REFUSAL_LOG_SECONDS:
            caller.logged[why] = now
            _LOGGER.warning("%s (%s) was refused the agent access: %s", user.name or "unknown user", user.id, why)

    async def _answer(self, hass: HomeAssistant, user: User, caller: _Caller, request: web.Request) -> web.Response:
        try:
            async with asyncio.timeout(BODY_SECONDS):
                body = await _read_body(request)
        except TimeoutError:
            return _refuse(HTTPStatus.REQUEST_TIMEOUT, "The request came too slowly")
        if body is None:
            self._log_refusal(user, caller, "a request too large")
            return _refuse(HTTPStatus.REQUEST_ENTITY_TOO_LARGE, f"At most {MAX_BODY} bytes are taken")
        request_id: Any = None
        try:
            message = await hass.async_add_executor_job(_parse, body)
            del body
            if "method" not in message and ("result" in message or "error" in message):
                # an answer to a question this server never asks
                return _answer(None, HTTPStatus.ACCEPTED)
            if not isinstance(message.get("method"), str):
                raise RpcError(INVALID_REQUEST, "The message has no method", HTTPStatus.BAD_REQUEST)
            if "id" in message:
                named = message["id"]
                if isinstance(named, bool) or not isinstance(named, (str, int, float)) or len(str(named)) > 200:
                    raise RpcError(INVALID_REQUEST, "The id must be a short text or number", HTTPStatus.BAD_REQUEST)
                request_id = named
            version = _modern_version(request, message)
            if request_id is None:
                # a notification ("notifications/initialized" and others) needs nothing done
                return _answer(None, HTTPStatus.ACCEPTED)
            params = message.get("params", {})
            if not isinstance(params, dict):
                raise RpcError(INVALID_PARAMS, "params must be an object")
            result = await self._run(hass, user, caller, version, message["method"], params)
        except RpcError as err:
            return _answer(_error(request_id, err), err.status)
        except Exception as err:
            at = traceback.extract_tb(err.__traceback__)[-1]
            where = f"{at.filename}:{at.lineno}"
            _LOGGER.error("An agent request of %s failed: %s at %s", user.id, type(err).__name__, where)
            return _answer(_error(request_id, RpcError(INTERNAL_ERROR, "Home 3D could not do this")))
        return _answer({"jsonrpc": "2.0", "id": request_id, "result": result})

    async def _run(
        self,
        hass: HomeAssistant,
        user: User,
        caller: _Caller,
        version: str | None,
        method: str,
        params: dict[str, Any],
    ) -> dict[str, Any]:
        """The result of one request. `version`: None for the protocols before 2026-07-28."""
        modern = version is not None
        server = {"name": "home-3d", "title": "Home 3D", "version": await _version(hass)}
        capabilities: dict[str, Any] = {"tools": {}}
        result: dict[str, Any]
        if method == "initialize" and not modern:
            asked = params.get("protocolVersion")
            # a version this server does not speak is answered with the newest it does; the client then decides
            agreed = asked if asked in LEGACY_VERSIONS else LEGACY_VERSIONS[0]
            return {
                "protocolVersion": agreed,
                "capabilities": capabilities,
                "serverInfo": server,
                "instructions": INSTRUCTIONS,
            }
        if method == "ping" and not modern:
            return {}
        if method == "server/discover" and modern:
            result = {
                "supportedVersions": [*MODERN_VERSIONS, *LEGACY_VERSIONS],
                "capabilities": capabilities,
                "instructions": INSTRUCTIONS,
                "ttlMs": LIST_TTL_MS,
                "cacheScope": "private",
            }
        elif method == "tools/list":
            result = {"tools": list_tools(agent_options(hass)[1])}
            if modern:
                result |= {"ttlMs": LIST_TTL_MS, "cacheScope": "private"}
        elif method == "tools/call":
            result = await self._call(hass, user, caller, params)
        else:
            status = HTTPStatus.NOT_FOUND if modern else HTTPStatus.OK
            raise RpcError(METHOD_NOT_FOUND, "This server has no such method", status)
        if modern:
            result = {"resultType": "complete", **result, "_meta": {f"{META}serverInfo": server}}
        return result

    async def _call(self, hass: HomeAssistant, user: User, caller: _Caller, params: dict[str, Any]) -> dict[str, Any]:
        name, arguments = params.get("name"), params.get("arguments")
        if not isinstance(name, str) or name not in TOOLS:
            raise RpcError(INVALID_PARAMS, f"There is no such tool. The tools are {', '.join(TOOLS)}.")
        if arguments is not None and not isinstance(arguments, dict):
            raise RpcError(INVALID_PARAMS, "arguments must be an object")
        async with caller.lock:
            # it may have been switched off, or the user taken off the list, while this waited
            access, devices = agent_options(hass)
            data = hass.data.get(DOMAIN)
            kept: AgentTools | None = hass.data.get(DATA_AGENT)
            if not access or data is None or kept is None or not can_edit(hass, user):
                raise RpcError(INVALID_REQUEST, "The agent access is off", HTTPStatus.NOT_FOUND)
            level = logging.INFO if name in ("submit_draft", "clear_draft") else logging.DEBUG
            _LOGGER.log(level, "%s (%s) called %s as an agent", user.name or "unknown user", user.id, name)
            return await call_tool(hass, user, data, kept, devices, name, arguments or {})


async def _version(hass: HomeAssistant) -> str:
    return str((await async_get_integration(hass, DOMAIN)).version)
