"""A store that knows whether its file was written (#796).

Home Assistant writes a store's file and only logs it when that fails, for example on a full disk: whoever saved is told
nothing, and what was "added" is gone after the next restart. The packs are the largest file here (some 26 MB with all
that left Home 3D 2.0), so they are kept with this store: it looks for the room before, and says so when a write failed.
"""

from __future__ import annotations

import errno
from pathlib import Path
import shutil
from typing import Any

from homeassistant.helpers.storage import Store
from homeassistant.util.file import WriteError
from homeassistant.util.json import SerializationError
import orjson

from .packs import PackError

# what stays free for Home Assistant itself (its database and other stores) after packs were added
RESERVE_BYTES = 50 * 1024 * 1024
# a pack stands three levels deep in the file, two spaces each, on every line
_INDENT = 6


def stored_bytes(packs: list[dict[str, Any]]) -> int:
    """How much these packs take in the file, which Home Assistant writes with line breaks. Blocking."""
    texts = (orjson.dumps(pack, option=orjson.OPT_INDENT_2) for pack in packs)
    return sum(len(text) + _INDENT * (text.count(b"\n") + 1) for text in texts)


def check_room(path: str, packs: list[dict[str, Any]], waiting: int = 0) -> int:
    """How much these packs take in the file at `path`, next to `waiting` bytes that it does not hold yet. Raises
    PackError("no_space") when the disk has no room for that file: the new one is written beside the old one, so the
    whole of it needs room, not only what is added. Blocking."""
    added = stored_bytes(packs)
    file = Path(path)
    try:
        free = shutil.disk_usage(file.parent).free
        now = file.stat().st_size if file.exists() else 0
    except OSError:
        # a disk that says nothing: the write itself tells
        return added
    if free < (needed := now + waiting + added + RESERVE_BYTES):
        raise PackError("no_space", f"{needed // 1_000_000} MB needed, {free // 1_000_000} MB free")
    return added


class SureStore(Store[Any]):
    """A store whose `async_save_sure` raises when the file was not written."""

    _failed: BaseException | None = None

    async def _async_write_data(self, *args: Any) -> None:
        """Remember why a write failed: before 2027.1 the caller of this in Home Assistant only logs it. (Older
        versions give it the path too.)"""
        try:
            await super()._async_write_data(*args)
        except (WriteError, SerializationError, OSError) as err:
            self._failed = err
            raise

    async def async_save_sure(self, data: Any) -> None:
        """Save now; raises PackError when the file is not there afterwards: "no_space" on a full disk, else "other"."""
        self._failed = None
        try:
            await self.async_save(data)
        except (WriteError, SerializationError, OSError) as raised:
            # Home Assistant 2027.1 and newer tell the caller themselves (public issue 11)
            self._failed = raised
        if (err := self._failed) is None:
            return
        self._failed = None
        cause = err if isinstance(err, OSError) else err.__cause__
        full = isinstance(cause, OSError) and cause.errno in (errno.ENOSPC, errno.EDQUOT)
        raise PackError("no_space" if full else "other", str(cause or err)) from err
