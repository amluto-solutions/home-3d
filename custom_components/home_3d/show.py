"""The action `home_3d.show` (#620): the open Home 3D screens fly to a saved view, a floor, a room or an entity.

It goes the way of `home_3d.set_style`: a dispatcher signal the open views receive on their sentence subscription (the
views that asked for styles; an older frontend ignores what it does not know), filtered by screen name. With `minutes`
a screen goes back to where it was after that time. Nothing open: nothing happens (no error).
"""

from __future__ import annotations

from typing import Any
import uuid

from homeassistant.core import HomeAssistant, ServiceCall, callback
from homeassistant.exceptions import ServiceValidationError
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers.dispatcher import async_dispatcher_send
import voluptuous as vol

from .const import DOMAIN, SIGNAL_SHOW

SERVICE_SHOW = "show"
TARGETS = ("view", "floor", "room", "entity")

_NAME = vol.All(cv.string, vol.Strip, vol.Length(min=1, max=64))


def _one_target(data: dict[str, Any]) -> dict[str, Any]:
    given = [t for t in TARGETS if data.get(t)]
    if len(given) != 1:
        raise vol.Invalid("give exactly one of view, floor, room or entity")
    return data


SHOW_SCHEMA = vol.All(
    vol.Schema(
        {
            vol.Optional("view"): _NAME,
            vol.Optional("floor"): _NAME,
            vol.Optional("room"): _NAME,
            vol.Optional("entity"): cv.entity_id,
            vol.Optional("screens", default=[]): vol.All(cv.ensure_list, [vol.All(cv.string, vol.Length(max=60))]),
            vol.Optional("minutes"): vol.Any(None, vol.All(vol.Coerce(int), vol.Range(min=1, max=1440))),
        }
    ),
    _one_target,
)


def show_message(data: dict[str, Any]) -> dict[str, Any]:
    """The message the open views get for the action `home_3d.show`."""
    message: dict[str, Any] = {
        "id": uuid.uuid4().hex[:12],
        "screens": [s.strip() for s in data.get("screens", []) if s.strip()],
        "minutes": data.get("minutes"),
    }
    for target in TARGETS:
        if data.get(target):
            message[target] = data[target]
    return message


def _key(value: Any) -> str:
    return str(value or "").strip().casefold()


def _known(buildings: list[dict[str, Any]], kind: str, wanted: str) -> bool:
    """Whether some home has this saved view, floor or room (by id or name; a room also by area or alias)."""
    k = _key(wanted)
    for b in buildings:
        if kind == "view":
            if any(v.get("id") == wanted or _key(v.get("name")) == k for v in b.get("settings", {}).get("views", [])):
                return True
        elif kind == "floor":
            if k == "house" or any(
                f.get("id") == wanted or k in (_key(f.get("name")), _key(f.get("ha_floor")))
                for f in b.get("floors", [])
            ):
                return True
        else:
            for f in b.get("floors", []):
                for r in [*f.get("rooms", []), *f.get("outdoor", [])]:
                    names = {_key(r.get("name")), _key(r.get("area_id")), *(_key(a) for a in r.get("aliases") or [])}
                    if r.get("id") == wanted or k in names - {""}:
                        return True
    return False


def check_target(buildings: list[dict[str, Any]], data: dict[str, Any]) -> None:
    """A view, floor or room no home knows is an error the caller sees (a typo in an automation); an entity need not
    be placed (a screen shows its area's room)."""
    for kind in ("view", "floor", "room"):
        if (wanted := data.get(kind)) and buildings and not _known(buildings, kind, wanted):
            raise ServiceValidationError(f"Home 3D knows no {kind} named {wanted!r}")


def _buildings(hass: HomeAssistant) -> list[dict[str, Any]]:
    data = hass.data.get(DOMAIN)
    homes = getattr(data, "homes", None) or {}
    return [home.building for home in homes.values() if isinstance(getattr(home, "building", None), dict)]


@callback
def async_setup_show(hass: HomeAssistant) -> None:
    """Registers the action."""

    async def handle_show(call: ServiceCall) -> None:
        check_target(_buildings(hass), call.data)
        async_dispatcher_send(hass, SIGNAL_SHOW, show_message(call.data))

    hass.services.async_register(DOMAIN, SERVICE_SHOW, handle_show, schema=SHOW_SCHEMA)


@callback
def async_unload_show(hass: HomeAssistant) -> None:
    hass.services.async_remove(DOMAIN, SERVICE_SHOW)
