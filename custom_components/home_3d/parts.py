"""The parts of Home 3D that the house works without, each started on its own.

The plan, the packs, the panel and their websocket commands are the core: without them there is no house. Everything
in `MODULES` is extra. When the modules of a part cannot be loaded (a change in Home Assistant, as in 2027.1), or its
start fails or hangs, the log and Home Assistant's Repairs page say so and the house starts without that part.
"""

from __future__ import annotations

import asyncio
from collections.abc import Awaitable, Callable
import contextlib
from importlib import import_module
from inspect import isawaitable
import logging
import re
from typing import Any

from homeassistant.config_entries import ConfigEntry
from homeassistant.const import __version__ as HA_VERSION
from homeassistant.core import HomeAssistant
from homeassistant.loader import async_get_integration

from .const import DOMAIN, ISSUES_URL

_LOGGER = logging.getLogger(__name__)

# the modules of each part that are loaded apart from the core
MODULES: dict[str, tuple[str, ...]] = {
    "locate": ("locate.service", "locate.recorder", "locate.ws"),
    "pets": ("pets",),
    "agent": ("agent", "agent.ws"),
    # knows where people are, so it needs locating
    "voice": ("voice", "voice_ws"),
    "timetravel": ("timetravel",),
}
# a part that takes longer than this counts as failed (seconds)
START_LIMIT = 60

# a stop function of a part: called when it fails, or when the entry is unloaded
Stop = Callable[[], Any]
Keep = Callable[[Stop], None]

# why the modules of a part could not be loaded: for as long as Home Assistant runs, as Python keeps its modules
broken: dict[str, Exception] = {}


def load_all() -> None:
    """Load the modules of every part. Called while the integration itself is imported, which Home Assistant does in
    the executor; a later import of the same modules only looks them up."""
    for part, names in MODULES.items():
        try:
            for name in names:
                import_module(f"{__package__}.{name}")
        except Exception as err:
            broken[part] = err


async def async_versions(hass: HomeAssistant) -> dict[str, str]:
    """The running versions, for the log and the Repairs page."""
    try:
        version = str((await async_get_integration(hass, DOMAIN)).version)
    except Exception:
        version = "?"
    return {"version": version, "ha_version": HA_VERSION}


def _short(err: Exception) -> str:
    """An error in one short line of plain characters (the Repairs page reads Markdown)."""
    text = re.sub(r"[\s`*<>\[\]|#]+", " ", f"{type(err).__name__}: {err}").strip(" :")
    return text if len(text) <= 200 else f"{text[:199]}…"


def clear_all(hass: HomeAssistant) -> None:
    """Home 3D is removed: its messages leave the Repairs page."""
    with contextlib.suppress(Exception):
        from homeassistant.helpers import issue_registry as ir

        for domain, issue_id in list(ir.async_get(hass).issues):
            if domain == DOMAIN:
                ir.async_delete_issue(hass, DOMAIN, issue_id)


class Parts:
    """Starts the parts of one entry."""

    def __init__(self, hass: HomeAssistant, entry: ConfigEntry, versions: dict[str, str]) -> None:
        self.hass = hass
        self.entry = entry
        self.versions = versions

    async def async_start(
        self, part: str, setup: Callable[[Keep], Awaitable[None]], limit: float | None = START_LIMIT
    ) -> bool:
        """Start a part. `setup` hands each stop function to `keep` as it goes: they run at once when it fails, and
        with the entry when it works. `limit` is None for a part that must not be stopped halfway."""
        stops: list[Stop] = []
        try:
            if (err := broken.get(part)) is not None:
                raise err
            async with asyncio.timeout(limit):
                await setup(stops.append)
        except Exception as err:
            await self._async_stop(part, stops)
            self._tell(part, err)
            return False
        except BaseException:
            # Home Assistant itself stops the start
            await self._async_stop(part, stops)
            raise
        for stop in stops:
            self.entry.async_on_unload(stop)
        self._clear(part)
        return True

    async def _async_stop(self, part: str, stops: list[Stop]) -> None:
        for stop in reversed(stops):
            try:
                if isawaitable(result := stop()):
                    await result
            except Exception:
                _LOGGER.exception("Stopping the part %s failed", part)

    def _tell(self, part: str, err: Exception) -> None:
        _LOGGER.error(
            "The part '%s' did not start, Home 3D works without it (Home 3D %s, Home Assistant %s): %s",
            part,
            self.versions["version"],
            self.versions["ha_version"],
            _short(err),
            exc_info=err,
        )
        try:
            from homeassistant.helpers import issue_registry as ir

            ir.async_create_issue(
                self.hass,
                DOMAIN,
                f"part_{part}",
                is_fixable=False,
                severity=ir.IssueSeverity.WARNING,
                learn_more_url=ISSUES_URL,
                translation_key=f"part_{part}",
                translation_placeholders={**self.versions, "error": _short(err)},
            )
        except Exception:
            _LOGGER.exception("The Repairs page could not be told")

    def _clear(self, part: str) -> None:
        """A part that starts again takes its message from the Repairs page."""
        try:
            from homeassistant.helpers import issue_registry as ir

            ir.async_delete_issue(self.hass, DOMAIN, f"part_{part}")
        except Exception:
            _LOGGER.exception("The Repairs page could not be told")
