"""Store options shared by every store whose data can be large (#176).

Newer Home Assistant turns a store's data into JSON in the event loop unless told otherwise. The plans, the background
images, the restore points, the packs (with their source files and the previous release kept for a roll back) and the
custom items can each be a megabyte or more, so they are serialised in the executor (older versions always did that).
The data handed to such a store must not change afterwards: every store here is given new objects on each save.
"""

from __future__ import annotations

from typing import Any

from homeassistant.helpers.storage import Store


def _takes(func: Any, name: str) -> bool:
    """Whether a function has an argument of this name.

    Read from its code, not with inspect.signature: that reads the type hints too, and those of Home Assistant 2027.1
    name types that are only there for the type checker (public issue 11).
    """
    code = func.__code__
    return name in code.co_varnames[: code.co_argcount + code.co_kwonlyargcount]


OFF_LOOP: dict[str, Any] = {}
if _takes(Store.__init__, "serialize_in_event_loop"):
    OFF_LOOP["serialize_in_event_loop"] = False
