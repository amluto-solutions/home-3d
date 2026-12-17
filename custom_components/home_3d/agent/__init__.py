"""AI agents such as Claude Code prepare a draft of the plan from floor plans and photos (#695, #696, #697).

protocol.py   the endpoint: who may use it, its limits, the Model Context Protocol
tools.py      what an agent can do, with schemas.py (the arguments) and guide.py (what it is told first)
clean.py      reading what an agent sent; edit.py small changes to it; drafts.py keeping it
layout.py     a draft in metres; geometry.py; checks.py its mistakes; drawing.py its picture
library.py    the furniture search; words.py and library_words.json the words it shares with the editor
export.py     the home's plan as an agent may read it; devices.py the names of devices, when the owner allows it
ws.py         the editor's side: the draft that waits

An agent never saves a plan, calls a service or learns a state: no module here does that.
"""

from __future__ import annotations

import asyncio

from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.dispatcher import async_dispatcher_connect, async_dispatcher_send

from ..const import DATA_AGENT, DOMAIN, SIGNAL_AGENT_UPDATED, SIGNAL_HOMES_UPDATED
from .drafts import Drafts
from .library import LibraryCache
from .protocol import AgentView
from .tools import MAX_JOBS, AgentTools

__all__ = ["AgentView", "async_options_changed", "async_remove_agent", "async_setup_agent"]


async def async_setup_agent(hass: HomeAssistant, entry: ConfigEntry) -> None:
    """Load the drafts. They stay in memory when the entry is reloaded, so a change still to be written is not lost."""
    kept: AgentTools | None = hass.data.get(DATA_AGENT)
    if kept is None:
        kept = AgentTools(Drafts(hass), LibraryCache(), asyncio.Semaphore(MAX_JOBS))
        await kept.drafts.async_load()
        hass.data[DATA_AGENT] = kept
    drafts = kept.drafts

    @callback
    def homes_changed() -> None:
        if (data := hass.data.get(DOMAIN)) is not None:
            drafts.keep_homes(set(data.homes))

    entry.async_on_unload(async_dispatcher_connect(hass, SIGNAL_HOMES_UPDATED, homes_changed))
    homes_changed()


@callback
def async_options_changed(hass: HomeAssistant) -> None:
    """Tell the open editors that the access was switched on or off."""
    async_dispatcher_send(hass, SIGNAL_AGENT_UPDATED, None)


async def async_remove_agent(hass: HomeAssistant) -> None:
    """Forget every draft (the integration is removed): a draft is no plan of the user's."""
    kept: AgentTools | None = hass.data.pop(DATA_AGENT, None)
    await (kept.drafts if kept is not None else Drafts(hass)).async_remove()
