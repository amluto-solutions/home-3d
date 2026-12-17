"""The names of devices and areas an agent may read when the second option is on (#697): what can be linked to an item,
a door, a window or a room. Names, ids and areas, never a state. Kinds that tell about people or the home's safety
(people, trackers, cameras, alarm panels) and readings are not in the list, nor is what the user may not read."""

from __future__ import annotations

from typing import Any

from homeassistant.auth.models import User
from homeassistant.auth.permissions.const import POLICY_READ
from homeassistant.const import ATTR_DEVICE_CLASS, ATTR_FRIENDLY_NAME
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers import area_registry as ar
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import entity_registry as er

from .clean import MAX_NAME, plain_text

DOMAINS = frozenset(
    {
        "binary_sensor",
        "climate",
        "cover",
        "fan",
        "humidifier",
        "lawn_mower",
        "light",
        "lock",
        "media_player",
        "switch",
        "vacuum",
        "valve",
        "water_heater",
    }
)
# of the binary sensors only those that say whether something is open
CONTACTS = frozenset({"door", "garage_door", "opening", "window"})


class Devices:
    """What one user may know of, looked up in the event loop."""

    def __init__(self, hass: HomeAssistant, user: User) -> None:
        self._hass = hass
        self._user = user
        self._entities = er.async_get(hass)
        self._devices = dr.async_get(hass)
        self._areas = ar.async_get(hass)

    @callback
    def _device_class(self, entity_id: str, entry: er.RegistryEntry | None) -> str | None:
        if entry is not None:
            return entry.device_class or entry.original_device_class
        state = self._hass.states.get(entity_id)
        found = state.attributes.get(ATTR_DEVICE_CLASS) if state else None
        return found if isinstance(found, str) else None

    @callback
    def allowed(self, entity_id: str) -> bool:
        """Whether this entity exists, is of a kind the list has, and the user may read it."""
        domain = entity_id.partition(".")[0]
        if domain not in DOMAINS:
            return False
        entry = self._entities.async_get(entity_id)
        if entry is None and self._hass.states.get(entity_id) is None:
            return False
        if entry is not None and (entry.hidden_by or entry.disabled_by):
            return False
        if domain == "binary_sensor" and self._device_class(entity_id, entry) not in CONTACTS:
            return False
        return self._user.permissions.check_entity(entity_id, POLICY_READ)

    @callback
    def area_name(self, area_id: str) -> str | None:
        area = self._areas.async_get_area(area_id)
        return area.name if area else None

    @callback
    def area_words(self) -> frozenset[str]:
        """The names and ids of the areas, in lower case."""
        return frozenset(word.lower() for area in self._areas.async_list_areas() for word in (area.id, area.name))

    @callback
    def areas(self) -> list[str]:
        return sorted((area.name for area in self._areas.async_list_areas()), key=str.casefold)

    @callback
    def entity_ids(self, domain: str | None = None) -> list[str]:
        """Every entity the user may link, or those of one domain."""
        domains = {domain} if domain else DOMAINS
        every = {e for e in self._entities.entities if e.partition(".")[0] in domains}
        every |= set(self._hass.states.async_entity_ids(domains))
        return sorted(entity_id for entity_id in every if self.allowed(entity_id))

    @callback
    def row(self, entity_id: str) -> dict[str, Any]:
        """One entity as it is listed."""
        entry = self._entities.async_get(entity_id)
        state = self._hass.states.get(entity_id)
        name = (entry.name if entry else None) or (state.attributes.get(ATTR_FRIENDLY_NAME) if state else None)
        area_id = entry.area_id if entry else None
        if entry is not None and entry.device_id and (device := self._devices.async_get(entry.device_id)):
            area_id = area_id or device.area_id
            name = name or device.name_by_user or device.name
        row: dict[str, Any] = {
            "entity_id": entity_id,
            "name": plain_text(str(name or (entry.original_name if entry else None) or entity_id), MAX_NAME),
        }
        if area_id and (area := self.area_name(area_id)):
            row["area"] = area
        if device_class := self._device_class(entity_id, entry):
            row["class"] = device_class
        return row
