"""The websocket commands of the voice part: the sentences Assist hands to the views, their answers and the settings."""

from __future__ import annotations

from typing import Any

from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.dispatcher import async_dispatcher_connect
import voluptuous as vol

from .const import DATA_ASK, DATA_VOICE, SIGNAL_SHOW, SIGNAL_STYLE
from .voice import SENTENCE_MODES, AskBroker, VoiceSettings, style_wanted, subscribe_view


@websocket_api.websocket_command(
    {
        vol.Required("type"): "home_3d/voice/subscribe",
        # the view's screen name ("": none): a sentence for one screen goes only to the views of that name (#366)
        vol.Optional("screen"): vol.All(str, vol.Length(max=60)),
        # asks for styles set by the action `home_3d.set_style` (#442): without it a view never gets one, so a
        # frontend that does not know them cannot take a style for a sentence
        vol.Optional("style", default=False): bool,
    }
)
@callback
def ws_voice_subscribe(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """The sentences Assist (or the service `home_3d.ask`) hands to the views; each open view listens.

    What a view gets (#367): the sentences for every screen and for its own screen name, with their text (the view
    needs it to answer, and answering is what a wall tablet of a user who is no admin is for; the text is what was
    said to the house, never an answer); never a sentence for another screen. Where people are (a locating answer's
    rooms) only while the view's user is an admin, when people are shown to admins only; the server filters, the
    screen is not trusted to hide it."""

    @callback
    def forward(ask: dict[str, Any]) -> None:
        connection.send_message(websocket_api.event_message(msg["id"], ask))

    stop = subscribe_view(hass, forward, msg.get("screen"), bool(connection.user and connection.user.is_admin))
    if msg["style"]:
        screen = msg.get("screen")

        @callback
        def forward_style(style: dict[str, Any]) -> None:
            if style_wanted(screen, style):
                connection.send_message(websocket_api.event_message(msg["id"], {"style": style}))

        stop_style = async_dispatcher_connect(hass, SIGNAL_STYLE, forward_style)

        # a place to show (the action `home_3d.show`, #620) comes the same way: a view that asked for styles knows
        # it (an older frontend with the flag ignores a message it does not know)
        @callback
        def forward_show(show: dict[str, Any]) -> None:
            if style_wanted(screen, show):
                connection.send_message(websocket_api.event_message(msg["id"], {"show": show}))

        stop_show = async_dispatcher_connect(hass, SIGNAL_SHOW, forward_show)

        @callback
        def stop_both() -> None:
            stop()
            stop_style()
            stop_show()

        connection.subscriptions[msg["id"]] = stop_both
    else:
        connection.subscriptions[msg["id"]] = stop
    connection.send_result(msg["id"])


@websocket_api.websocket_command(
    {
        vol.Required("type"): "home_3d/voice/answer",
        vol.Required("ask_id"): vol.All(str, vol.Length(max=64)),
        vol.Required("text"): vol.All(str, vol.Length(max=2000)),
        vol.Optional("answered", default=True): bool,
    }
)
@callback
def ws_voice_answer(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """A view's answer to a sentence: the first that understood is taken, one that did not is counted (it
    counts when no view understands); answers to a question answered already are told so (`taken: false`)."""
    broker: AskBroker | None = hass.data.get(DATA_ASK)
    taken = broker.answer(msg["ask_id"], msg["text"], msg["answered"]) if broker else False
    connection.send_result(msg["id"], {"taken": taken})


@websocket_api.websocket_command({vol.Required("type"): "home_3d/voice/settings"})
@callback
def ws_voice_settings(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """The voice settings: which sentences Assist hands to Home 3D."""
    settings: VoiceSettings | None = hass.data.get(DATA_VOICE)
    connection.send_result(msg["id"], {"sentences": settings.sentences if settings else "off"})


@websocket_api.websocket_command(
    {vol.Required("type"): "home_3d/voice/settings/set", vol.Required("sentences"): vol.In(SENTENCE_MODES)}
)
@websocket_api.require_admin
@websocket_api.async_response
async def ws_voice_settings_set(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> None:
    """Sets which sentences Assist hands to Home 3D; the sentence files are rewritten and Assist reloads them."""
    settings: VoiceSettings | None = hass.data.get(DATA_VOICE)
    if settings is None:
        connection.send_error(msg["id"], "not_ready", "voice settings not loaded")
        return
    try:
        kept = await settings.async_set_sentences(msg["sentences"])
    except OSError as err:
        connection.send_error(msg["id"], "write_failed", str(err))
        return
    connection.send_result(msg["id"], {"sentences": settings.sentences, "kept": kept})


COMMANDS = (ws_voice_subscribe, ws_voice_answer, ws_voice_settings, ws_voice_settings_set)
