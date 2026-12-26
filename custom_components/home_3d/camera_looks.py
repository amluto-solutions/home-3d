"""The automatic shape of UniFi Protect cameras (#273), kept in the plan (#735).

A placed UniFi Protect camera without a look of its own is drawn as the camera model its device reports. Nobody places
that model, so the plan keeps its recipe copy because of the camera: the views find the model among the plan's copies
(frontend markers.ts), with or without the pack it comes from, in the editor and on a tablet that never loads the
library. Home 3D 1.21.0 and older read such a plan and drop the copies nobody placed.

The shape follows the installed pack, as it always did; the copy stays when the pack is gone. Since 2.0.0 the UniFi pack
does not come with Home 3D: its camera models still do (camera_shapes.json, built by tools/build_bundled.py), for a plan
that has no copy yet: one last opened by 1.21.0 or older, or a home without the pack.

This module only depends on the standard library: Home Assistant's registries come as arguments.
"""

from __future__ import annotations

from collections.abc import Iterable, Mapping
from functools import lru_cache
import json
import logging
from pathlib import Path
import re
from typing import TYPE_CHECKING, Any, NamedTuple

if TYPE_CHECKING:
    from homeassistant.helpers.device_registry import DeviceRegistry
    from homeassistant.helpers.entity_registry import EntityRegistry

# the tag that makes a pack item a camera model (frontend camera-models.ts)
CAMERA_TAG = "security camera"
SHAPES_FILE = Path(__file__).parent / "camera_shapes.json"
_PLATFORM = "unifiprotect"
_LOGGER = logging.getLogger(__name__)


class PlanCameras(NamedTuple):
    """The cameras of a plan that are drawn as their device's model."""

    # the models their devices report
    models: frozenset[str] = frozenset()
    # one of the cameras is not known here now (its integration is gone, another Home Assistant's plan): the copies
    # the plan has may be of its model, so they stay
    unknown: bool = False


def _without_look(building: Any) -> set[str]:
    """The camera entities a plan places without a look of their own; none in a plan that cannot be read (#165)."""
    try:
        floors = building["floors"]
        cameras = {p["entity_id"] for f in floors for p in f["placements"] if p["entity_id"].startswith("camera.")}
        return cameras - {item.get("look_of") for f in floors for item in f["furniture"]}
    except (AttributeError, KeyError, TypeError):
        return set()


def plan_cameras(entities: EntityRegistry, devices: DeviceRegistry, building: Any) -> PlanCameras:
    """What the registries know of the cameras a plan draws by their model (call it in the event loop)."""
    models: set[str] = set()
    unknown = False
    for entity_id in _without_look(building):
        entry = entities.async_get(entity_id)
        if entry is not None and entry.platform != _PLATFORM:
            continue
        device = devices.async_get(entry.device_id) if entry is not None and entry.device_id else None
        # (a child device has no model of its own)
        if model := getattr(device, "model", None):
            models.add(model)
        else:
            unknown = True
    return PlanCameras(frozenset(models), unknown)


@lru_cache(maxsize=1)
def camera_shapes() -> dict[str, Any]:
    """The UniFi pack with its cameras alone, as it was when this Home 3D was built (it reads a file: the first call is
    in the executor). Without the file there are none."""
    try:
        pack = json.loads(SHAPES_FILE.read_bytes())
        return pack if isinstance(pack["items"], list) else {"id": "", "items": []}
    except (OSError, ValueError, KeyError, TypeError):
        _LOGGER.exception("The camera shapes cannot be read")
        return {"id": "", "items": []}


def _plain(model: str) -> str:
    """A model name in one form: lower case, single spaces, without UniFi's "UVC" prefix."""
    return re.sub(r"\s+", " ", model.lower()).strip().removeprefix("uvc ")


def is_camera(recipe: Mapping[str, Any]) -> bool:
    """Whether a pack item is the shape of a camera."""
    return CAMERA_TAG in (recipe.get("tags") or [])


def match_model(model: str, items: Iterable[tuple[str, Mapping[str, Any]]]) -> str | None:
    """The type of the camera item a device's model names: the same rule as matchCameraModel in the frontend's
    camera-models.ts (tests/fixtures/camera-models.json holds both to it)."""
    want = _plain(model)
    best: tuple[int, str] | None = None
    for type_, item in items:
        if not is_camera(item):
            continue
        for tag in map(_plain, item.get("tags") or []):
            if not (re.search(r"[0-9]", tag) or re.match(r"ai \S", tag)):
                continue
            if (want == tag or want.startswith(f"{tag} ")) and (best is None or len(tag) > best[0]):
                best = len(tag), type_
    return best[1] if best else None
