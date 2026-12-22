"""Fetch a pack from GitHub and check it, once for its preview and its install (#723).

One of our own packs is read from its one file (`dist/<pack id>.json`) when there is a good one, every other pack from
its single files; both go through the check of a folder import. What a preview fetched is kept for a few minutes, so
the install takes exactly what the preview showed and asks GitHub for nothing.
"""

from __future__ import annotations

from collections import OrderedDict
from collections.abc import Callable
from dataclasses import dataclass, field
import logging
from typing import Any

from homeassistant.core import HassJob, HomeAssistant, callback
from homeassistant.helpers.event import async_call_later

from .custom_items import not_reserved
from .pack_github import (
    FileLists,
    PackPlace,
    RateLimited,
    fetch_dist,
    fetch_files,
    has_dist,
    locate_pack,
    looks_like_ours,
    parse_url,
)
from .packs import PackError, checked_folder, files_hash, is_official, looks_like_us, official_only

_LOGGER = logging.getLogger(__name__)

# how long a preview's files wait for the install, and how much of them is kept (characters; a set of packs is shown in
# one preview, #724). What does not fit is fetched again.
KEEP_SECONDS = 15 * 60
MAX_KEPT_SIZE = 8_000_000


@dataclass(frozen=True)
class FetchedPack:
    """A checked pack, the source kept with it (its files) and where it came from."""

    payload: dict[str, Any]
    source: dict[str, Any]
    origin: dict[str, Any]
    # the pack list names exactly this commit
    listed: bool = False
    # what an editor should know about the place it comes from, as codes the page words
    warnings: tuple[str, ...] = ()
    size: int = field(default=0, compare=False)

    @property
    def key(self) -> tuple[str, str]:
        return self.origin["url"], self.origin["commit"]

    @property
    def install_source(self) -> dict[str, Any]:
        return {**self.source, "origin": {**self.origin, "release": self.payload["release"]}}


class KeptPacks:
    """The packs previews fetched, by URL and commit, the oldest first; each goes after KEEP_SECONDS."""

    def __init__(self, hass: HomeAssistant) -> None:
        self.hass = hass
        self._kept: OrderedDict[tuple[str, str], tuple[float, FetchedPack]] = OrderedDict()
        self._timer: Callable[[], None] | None = None
        # GitHub's file lists of the last repositories, for the other packs of the same preview (#750)
        self.lists = FileLists()

    def add(self, pack: FetchedPack) -> None:
        if pack.size > MAX_KEPT_SIZE:
            return
        self.drop(pack)
        self._kept[pack.key] = (self.hass.loop.time(), pack)
        while sum(kept.size for _at, kept in self._kept.values()) > MAX_KEPT_SIZE:
            self._kept.popitem(last=False)
        self._wait()

    def get(self, url: str, commit: str) -> FetchedPack | None:
        found = self._kept.get((url, commit))
        return found[1] if found and self.hass.loop.time() - found[0] < KEEP_SECONDS else None

    def drop(self, pack: FetchedPack) -> None:
        self._kept.pop(pack.key, None)

    def clear(self) -> None:
        self._kept.clear()
        self._wait()

    @callback
    def _wait(self, _now: Any = None) -> None:
        """Drop what is too old, and come back when the next one is."""
        if self._timer is not None:
            self._timer()
            self._timer = None
        now = self.hass.loop.time()
        while self._kept:
            left = next(iter(self._kept.values()))[0] + KEEP_SECONDS - now
            if left > 0:
                job = HassJob(self._wait, "home_3d kept packs", cancel_on_shutdown=True)
                self._timer = async_call_later(self.hass, left, job)
                return
            self._kept.popitem(last=False)
        self.lists.held.clear()

    def tidy(self) -> None:
        """No file list stays when no pack does: nothing else would drop it."""
        if not self._kept:
            self.lists.held.clear()


def _checked(files: dict[str, str], wanted_hash: str | None) -> tuple[dict[str, Any], dict[str, Any]]:
    payload, source = checked_folder(files)
    if wanted_hash is not None and files_hash(source["files"]) != wanted_hash:
        raise PackError("not_as_listed", f"{payload['id']}: these are not the files the pack list names")
    return payload, source


async def _read_dist(
    hass: HomeAssistant, place: PackPlace, wanted_hash: str | None
) -> tuple[dict[str, Any], dict[str, Any]] | None:
    """One of our packs from its one file, checked like a folder; None when there is no good one."""
    try:
        files = await fetch_dist(hass, place)
        payload, source = await hass.async_add_executor_job(_checked, files, wanted_hash)
        if payload["id"] != place.where.folder:
            raise PackError("id_mismatch", f"it holds the pack {payload['id']}")
    except RateLimited:
        raise
    except PackError as err:
        level = logging.DEBUG if err.code == "not_found" else logging.WARNING
        _LOGGER.log(level, "dist file of %s not used: %s", place.where.folder, err)
        return None
    return payload, source


async def async_fetch(
    hass: HomeAssistant, url: str, kept: KeptPacks, entry: dict[str, Any] | None = None
) -> FetchedPack:
    """The checked pack at a GitHub URL; raises PackError. `entry`: what the pack list says of exactly this address
    (pack_index.py), whose commit was checked and whose files must be the ones it names."""
    try:
        return await _async_fetch(hass, url, kept, entry)
    finally:
        kept.tidy()


async def _async_fetch(hass: HomeAssistant, url: str, kept: KeptPacks, entry: dict[str, Any] | None) -> FetchedPack:
    where = parse_url(url)
    # only the default list was checked when it was made: a commit another list names can come from anybody (#743)
    trusted = entry is not None and bool(entry.get("trusted"))
    async with kept.lists.lock:
        # one after the other: the answer about a commit serves every pack at it
        place = await locate_pack(hass, where, checked=trusted)
    if (found := kept.get(where.url, place.commit)) is not None and (found.listed or not entry):
        return found
    wanted_hash = entry.get("hash") if entry is not None else None
    # a large pack takes a while to check: not in the event loop (#176)
    read = await _read_dist(hass, place, wanted_hash) if has_dist(place) else None
    if read is None:
        files = await fetch_files(hass, place, kept.lists)
        read = await hass.async_add_executor_job(_checked, files, wanted_hash)
    payload, source = read
    official_only(not_reserved(payload), place.origin)
    warnings = [
        *(["foreign_commit"] if place.foreign else []),
        *(["looks_like_ours"] if looks_like_ours(where.owner) else []),
        *(["named_like_ours"] if not is_official(place.origin) and looks_like_us(payload["name"]) else []),
    ]
    size = sum(len(text) for text in source["files"].values())
    pack = FetchedPack(payload, source, place.origin, entry is not None, tuple(warnings), size)
    kept.add(pack)
    return pack
