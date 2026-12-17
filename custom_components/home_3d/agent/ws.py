"""Websocket commands about the agents' drafts (#697), for the editor: the draft that waits, forgetting it, and hearing
of a change. Only editors; the draft may be another user's, as an agent best has a user of its own."""

from __future__ import annotations

from typing import Any

from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.dispatcher import async_dispatcher_connect
import voluptuous as vol

from ..const import AGENT_URL, DATA_AGENT, DOMAIN, SIGNAL_AGENT_UPDATED, SIGNAL_HOMES_UPDATED
from ..editors import can_edit
from .drafts import Draft
from .protocol import agent_options

# a home, as in the other commands (websocket.py); without it the active one
_HOME: dict[Any, Any] = {
    vol.Optional("home_id"): vol.All(str, vol.Length(min=1, max=32), vol.Match(r"^[A-Za-z0-9_]+$"))
}


@callback
def _waiting(hass: HomeAssistant, home_id: str) -> Draft | None:
    kept = hass.data.get(DATA_AGENT)
    return kept.drafts.waiting(home_id) if kept is not None else None


@callback
def _home_id(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> str | None:
    if (data := hass.data.get(DOMAIN)) is None:
        connection.send_error(msg["id"], "not_loaded", "Home 3D is not set up")
        return None
    if (home := data.home(msg.get("home_id"))) is None:
        connection.send_error(msg["id"], "home_not_found", "There is no such home")
        return None
    return str(home.id)


@websocket_api.websocket_command({vol.Required("type"): "home_3d/agent/get", **_HOME})
@websocket_api.async_response
async def ws_agent_get(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """Whether agents may connect, where, and the draft that waits for a home: the submitted one, else the latest."""
    if (home_id := _home_id(hass, connection, msg)) is None:
        return
    enabled, devices = agent_options(hass)
    draft = _waiting(hass, home_id)
    shown: dict[str, Any] | None = None
    if draft is not None:
        user = await hass.auth.async_get_user(draft.user_id)
        shown = {
            "plan": draft.plan,
            "revision": draft.revision,
            "updated": draft.when,
            "submitted": draft.submitted,
            "user_name": (user.name if user else None) or "",
        }
    connection.send_result(msg["id"], {"enabled": enabled, "devices": devices, "url_path": AGENT_URL, "draft": shown})


@websocket_api.websocket_command(
    {vol.Required("type"): "home_3d/agent/clear", vol.Required("revision"): vol.All(int, vol.Range(min=0)), **_HOME}
)
@callback
def ws_agent_clear(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """Forget the draft the editor was shown (it was imported, or is not wanted); "conflict" when an agent changed it
    since."""
    if (home_id := _home_id(hass, connection, msg)) is None:
        return
    draft = _waiting(hass, home_id)
    if draft is None or draft.revision != msg["revision"]:
        connection.send_error(msg["id"], "conflict", "The draft changed")
        return
    hass.data[DATA_AGENT].drafts.clear(draft)
    connection.send_result(msg["id"])


@websocket_api.websocket_command({vol.Required("type"): "home_3d/agent/subscribe", **_HOME})
@callback
def ws_agent_subscribe(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """Which draft waits for a home (its revision and whether it is submitted, not the draft itself), at once and
    whenever that or the options change. Without a home this follows the active home, like building/subscribe."""
    if (home_id := _home_id(hass, connection, msg)) is None:
        return
    named = msg.get("home_id")
    followed = [home_id]

    @callback
    def send(changed: str | None = None) -> None:
        # None: the options changed, which is for every home. Someone taken off the editors list hears no more
        if changed not in (None, followed[0]) or not can_edit(hass, connection.user):
            return
        draft = _waiting(hass, followed[0])
        event = {
            "home_id": followed[0],
            "enabled": agent_options(hass)[0],
            "revision": draft.revision if draft else None,
            "submitted": bool(draft and draft.submitted),
        }
        connection.send_message(websocket_api.event_message(msg["id"], event))

    @callback
    def homes_changed() -> None:
        data = hass.data.get(DOMAIN)
        if data is not None and named is None and data.active_id != followed[0] and data.active_id in data.homes:
            followed[0] = data.active_id
            send()

    unsubs = [
        async_dispatcher_connect(hass, SIGNAL_AGENT_UPDATED, send),
        async_dispatcher_connect(hass, SIGNAL_HOMES_UPDATED, homes_changed),
    ]

    @callback
    def unsubscribe() -> None:
        for unsub in unsubs:
            unsub()

    connection.subscriptions[msg["id"]] = unsubscribe
    connection.send_result(msg["id"])
    send()


COMMANDS = (ws_agent_get, ws_agent_clear, ws_agent_subscribe)
