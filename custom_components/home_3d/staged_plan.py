"""Plans larger than one websocket message (#674): their JSON comes ahead in parts (`building/stage`), and the save or
the backup import that follows names them by a token. Nothing is read or checked before that command runs, and the
parts are kept in memory only: per connection, limited in size and number, gone with the connection."""

from __future__ import annotations

from dataclasses import dataclass, field
import secrets
import time
from typing import Any

from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant, callback
from homeassistant.util.json import JSON_DECODE_EXCEPTIONS, json_loads

# the largest plan (its JSON in bytes) that is taken in parts; the frontend's ws-size.ts MAX_PLAN_BYTES is the same
MAX_PLAN_BYTES = 32 * 1024 * 1024
# all parts waiting at once, of every connection together
MAX_STAGED_BYTES = 2 * MAX_PLAN_BYTES
# plans one connection may have waiting; a further one replaces its oldest
MAX_STAGED_PLANS = 2
# how long parts wait for the next one, or for the command that names them
STAGE_SECONDS = 5 * 60

_DATA = "home_3d_staged_plans"


class StagedPlanError(Exception):
    """Parts that cannot be taken, with the error code for the client."""

    def __init__(self, code: str, detail: str) -> None:
        super().__init__(detail)
        self.code = code


@dataclass
class _Staged:
    connection: websocket_api.ActiveConnection
    # the first part's message id: the connection drops the parts by it when it closes
    msg_id: int
    at: float
    parts: list[str] = field(default_factory=list)
    size: int = 0


class StagedPlans:
    """The plans being sent in parts, by token."""

    def __init__(self) -> None:
        self._staged: dict[str, _Staged] = {}

    def _drop(self, token: str) -> None:
        if (entry := self._staged.pop(token, None)) is not None:
            entry.connection.subscriptions.pop(entry.msg_id, None)

    def _expire(self) -> None:
        now = time.monotonic()
        for token in [t for t, entry in self._staged.items() if now - entry.at > STAGE_SECONDS]:
            self._drop(token)

    @callback
    def add(self, connection: websocket_api.ActiveConnection, msg_id: int, token: str | None, part: str) -> str:
        """Keep the next part of a plan's JSON; the token to send the rest and the command with (a new one when
        `token` is None). Raises StagedPlanError; the parts sent so far are gone then."""
        self._expire()
        if token is None:
            own = [t for t, entry in self._staged.items() if entry.connection is connection]
            for old in own[: len(own) - MAX_STAGED_PLANS + 1]:
                self._drop(old)
            token = secrets.token_hex(16)
            self._staged[token] = _Staged(connection, msg_id, 0)
            # a closed connection runs its subscriptions' removers: its parts go too (the entry stays in the dict
            # that is being walked, so it is only forgotten here)
            connection.subscriptions[msg_id] = lambda: self._staged.pop(token, None)
        entry = self._staged.get(token)
        if entry is None or entry.connection is not connection:
            raise StagedPlanError("staged_expired", "The parts of the plan sent ahead are gone: save again")
        size = len(part.encode("utf-8", "surrogatepass"))
        if entry.size + size > MAX_PLAN_BYTES:
            self._drop(token)
            raise StagedPlanError("too_large", f"The plan is larger than {MAX_PLAN_BYTES // 1024**2} MB")
        if sum(e.size for e in self._staged.values()) + size > MAX_STAGED_BYTES:
            self._drop(token)
            raise StagedPlanError("staged_full", "Too many large plans are being saved at once: save again in a moment")
        entry.parts.append(part)
        entry.size += size
        entry.at = time.monotonic()
        return token

    @callback
    def take(self, connection: websocket_api.ActiveConnection, token: str) -> list[str]:
        """The parts under a token, which is then forgotten. Raises StagedPlanError for one this connection has not."""
        self._expire()
        entry = self._staged.get(token)
        if entry is None or entry.connection is not connection:
            raise StagedPlanError("staged_expired", "The parts of the plan sent ahead are gone: save again")
        self._drop(token)
        return entry.parts


def staged_plans(hass: HomeAssistant) -> StagedPlans:
    """The plans being sent to this Home Assistant in parts."""
    return hass.data.setdefault(_DATA, StagedPlans())


def _parse(parts: list[str]) -> dict[str, Any]:
    try:
        plan = json_loads("".join(parts))
    except JSON_DECODE_EXCEPTIONS as err:
        raise StagedPlanError(websocket_api.ERR_INVALID_FORMAT, "The parts sent ahead are no plan") from err
    if not isinstance(plan, dict):
        raise StagedPlanError(websocket_api.ERR_INVALID_FORMAT, "The parts sent ahead are no plan")
    return plan


async def async_take_plan(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, token: str
) -> dict[str, Any]:
    """The plan sent ahead under a token, parsed in the executor but not checked yet. Raises StagedPlanError."""
    return await hass.async_add_executor_job(_parse, staged_plans(hass).take(connection, token))
