"""The pack index (#336): the curated list of packs the Library's Browse tab offers.

`index.json` in amluto-solutions/home-3d-packs lists our packs and the community packs added by pull request (CI there
checks every listed pack with the same rules as packs.py). Home Assistant fetches it, never the browser, and only from
GitHub: the URL is configurable (a fork's index), but must be a raw.githubusercontent.com file (a github.com "blob"
link is turned into its raw form). Installing a listed pack goes through the install-by-URL path (#25) with its
GitHub URL, so the index itself is never trusted to install anything: it only names packs.

Since #727 there is a second form of it, list v2 (`list/v2/index.json`, made by tools/build_list.py): it also names the
commit of every pack and a hash of its files, so a listed pack is installed and updated at the commit that was checked
and at no other, and the sets of packs that belong together (#724). The default list is read as v2 when it is there,
else as v1; another list may be either.

The index is kept in memory for a few hours (CACHE_SECONDS); a failed fetch hands back the copy it has, marked stale,
or "offline" when it has none. Entries this version cannot read are left out, not the whole index.
"""

from __future__ import annotations

import asyncio
from functools import partial
import json
import logging
import time
from typing import Any
from urllib.parse import urlsplit

from homeassistant.core import HomeAssistant
from homeassistant.helpers.aiohttp_client import async_get_clientsession
import voluptuous as vol

from .pack_github import GitHubPackUrl, RateLimited, _get, names_commit, parse_url
from .packs import (
    LANGUAGE_CODE,
    LANGUAGE_KIND,
    MAX_STYLES,
    OFFICIAL_OWNER,
    PACK_KINDS,
    STYLE_KIND,
    PackError,
    no_hidden,
    verify_item,
    verify_style,
)

_LOGGER = logging.getLogger(__name__)

DEFAULT_INDEX_URL = "https://raw.githubusercontent.com/amluto-solutions/home-3d-packs/main/index.json"
# the same list as v2, asked first; None: there is none
DEFAULT_LIST_URL: str | None = (
    "https://raw.githubusercontent.com/amluto-solutions/home-3d-packs/main/list/v2/index.json"
)
INDEX_FORMAT = "home3d-pack-index"
INDEX_VERSION = 1
LIST_FORMAT = "home3d-pack-list"
LIST_VERSION = 2
# how long a fetched index is used before it is fetched again (a refresh asks at once)
CACHE_SECONDS = 6 * 3600
# how long a list that could not be read is left alone (#748); a refresh asks at once, but not during a rate limit
RETRY_SECONDS = 5 * 60
MAX_INDEX_BYTES = 6_000_000
MAX_PACKS = 500
MAX_LISTED = 10_000
MAX_SETS = 30
# the packs of one set: as many as one preview shows (pack_add.py)
MAX_SET_PACKS = 20
MAX_PREVIEWS = 6
MAX_URL_LENGTH = 500

_TEXT = vol.All(str, vol.Length(min=1, max=80))
_COUNT = vol.All(int, vol.Range(min=0, max=100000))
_PACK_ID = vol.All(str, vol.Match(r"^[a-z0-9][a-z0-9_-]{0,29}\.[a-z0-9][a-z0-9_-]{0,29}$"))
_ENTRY_FIELDS: dict[Any, Any] = {
    vol.Required("id"): _PACK_ID,
    vol.Required("name"): _TEXT,
    vol.Required("publisher"): _TEXT,
    vol.Required("licence"): vol.All(str, vol.Match(r"^[A-Za-z0-9][A-Za-z0-9.+-]{1,39}$")),
    vol.Required("release"): vol.All(int, vol.Range(min=1, max=100000)),
    vol.Optional("description", default=""): vol.All(str, vol.Length(max=400)),
    vol.Optional("release_note"): vol.All(str, vol.Length(max=200)),
    vol.Optional("kind", default="furniture"): vol.In(PACK_KINDS),
    vol.Optional("language"): vol.All(str, vol.Match(LANGUAGE_CODE)),
    vol.Optional("items", default=0): _COUNT,
    vol.Optional("texts"): _COUNT,
    # how many styles a style pack has (#783)
    vol.Optional("styles"): vol.All(int, vol.Range(min=1, max=MAX_STYLES)),
    # item group -> how many items of it (the Browse tab's categories)
    vol.Optional("categories", default={}): vol.All({vol.All(str, vol.Match(r"^[a-z0-9][a-z0-9_.-]{0,39}$")): _COUNT}),
    # the item whose picture stands for the pack (one of the previews)
    vol.Optional("thumbnail"): vol.All(str, vol.Length(max=40)),
    # a few whole items, or styles, drawn as the pack's pictures before it is installed (checked one by one below)
    vol.Optional("previews", default=[]): list,
}
ENTRY_SCHEMA = vol.Schema(
    {
        **_ENTRY_FIELDS,
        vol.Required("url"): vol.All(str, vol.Length(max=MAX_URL_LENGTH)),
        vol.Optional("source", default="community"): vol.In(["official", "community"]),
    },
    extra=vol.REMOVE_EXTRA,
)
# an entry of list v2: the address in parts, the commit that was checked and the hash of its files (files_hash)
LISTED_SCHEMA = vol.Schema(
    {
        **_ENTRY_FIELDS,
        vol.Required("repo"): vol.All(str, vol.Length(max=140), vol.Match(r"^[^/]+/[^/]+$")),
        vol.Required("commit"): vol.All(str, vol.Match(r"^[0-9a-f]{40}\Z")),
        vol.Required("folder"): vol.All(str, vol.Length(max=250)),
        vol.Required("hash"): vol.All(str, vol.Match(r"^sha256:[0-9a-f]{64}\Z")),
    },
    extra=vol.REMOVE_EXTRA,
)
# packs that belong together, added with one preview (#724); the names by language, as an item's
SET_SCHEMA = vol.Schema(
    {
        vol.Required("id"): vol.All(str, vol.Match(r"^[a-z0-9][a-z0-9_-]{0,29}\Z")),
        vol.Required("name"): vol.All({vol.All(str, vol.Match(LANGUAGE_CODE)): _TEXT}, vol.Length(min=1, max=60)),
        vol.Required("packs"): vol.All([_PACK_ID], vol.Length(min=1, max=MAX_SET_PACKS)),
    },
    extra=vol.REMOVE_EXTRA,
)


def index_url(text: str | None) -> str:
    """The index URL to fetch for a setting (empty: the default). A github.com "blob" link becomes its raw file;
    anything but an https file on raw.githubusercontent.com raises PackError("bad_url")."""
    text = (text or "").strip()
    if not text:
        return DEFAULT_INDEX_URL
    if len(text) > MAX_URL_LENGTH:
        raise PackError("bad_url", "the index URL is too long")
    try:
        parts = urlsplit(text)
        port = parts.port
    except ValueError as err:
        # a bracket or a port that belongs to no address (#720)
        raise PackError("bad_url", "the index URL is not an address") from err
    host = (parts.hostname or "").lower()
    if parts.scheme != "https" or parts.username or parts.password or port or parts.query or parts.fragment:
        raise PackError("bad_url", "the index URL must be a plain https link to a file on GitHub")
    segments = [s for s in parts.path.split("/") if s]
    if host in ("github.com", "www.github.com") and len(segments) >= 5 and segments[2] == "blob":
        owner, repo, _blob, ref, *path = segments
        return f"https://raw.githubusercontent.com/{owner}/{repo}/{ref}/{'/'.join(path)}"
    if host != "raw.githubusercontent.com" or len(segments) < 4 or any(s in (".", "..") for s in segments):
        raise PackError("bad_url", "the index URL must be a raw.githubusercontent.com file (or a github.com file link)")
    return f"https://raw.githubusercontent.com/{'/'.join(segments)}"


def checked_setting(value: Any) -> str:
    """The stored `index_url` setting: "" (the default) or a URL index_url() accepts, kept as typed."""
    if not isinstance(value, str):
        raise vol.Invalid("the index URL must be text")
    try:
        index_url(value)
    except PackError as err:
        raise vol.Invalid(err.detail) from err
    return value.strip()


def _listed(raw: Any) -> tuple[dict[str, Any], GitHubPackUrl]:
    """An entry of list v2 and its address, which names the listed commit."""
    entry = LISTED_SCHEMA(raw)
    folder = entry.pop("folder")
    url = parse_url(f"https://github.com/{entry.pop('repo')}/tree/{entry['commit']}/{folder}")
    if (url.ref, url.folder) != (entry["commit"], folder):
        raise PackError("bad_url", "not the address of a pack folder")
    return entry, url


def _names(raw: Any) -> list[Any]:
    """The address and the id a v2 entry names, as far as they can be read: for an entry that is left out."""
    if not isinstance(raw, dict):
        return []
    repo, folder, pack_id = raw.get("repo"), raw.get("folder"), raw.get("id")
    found: list[Any] = [pack_id] if isinstance(pack_id, str) else []
    if isinstance(repo, str) and repo.count("/") == 1 and isinstance(folder, str):
        found.append((*repo.casefold().split("/"), folder))
    return found


def _entry(raw: Any, official: bool, version: int = 1) -> dict[str, Any] | None:
    """One listed pack as the Browse tab gets it, or None when this version cannot read it."""
    try:
        if version == 1:
            entry = ENTRY_SCHEMA(raw)
            url = parse_url(entry["url"])
        else:
            entry, url = _listed(raw)
        no_hidden("index.json", entry["description"], "\n")
        no_hidden("index.json", {k: v for k, v in entry.items() if k not in ("description", "previews")})
    except (vol.Invalid, PackError, ValueError, OverflowError):
        # whatever is wrong with one entry, the others are listed (#720)
        return None
    # the install path only takes GitHub URLs; keep the plain form it installs (and an update check compares)
    entry["url"] = url.url
    # "official" is not the entry's to say (#372): only the default index, for a pack on Home 3D's own account
    ours = official and url.owner.casefold() == OFFICIAL_OWNER
    if version > 1:
        entry["source"] = "official" if ours else "community"
        # its commits were checked when the list was made; another list may name any commit
        entry["trusted"] = official
    elif not ours:
        entry["source"] = "community"
    previews: list[dict[str, Any]] = []
    for item in [] if entry["kind"] == LANGUAGE_KIND else entry["previews"][:MAX_PREVIEWS]:
        try:
            previews.append(verify_style(item, entry["id"]) if entry["kind"] == STYLE_KIND else verify_item(item))
        except (PackError, KeyError, TypeError, ValueError, OverflowError):
            continue
    entry["previews"] = previews
    if entry.get("thumbnail") not in {p["id"] for p in previews}:
        entry.pop("thumbnail", None)
        if previews:
            entry["thumbnail"] = previews[0]["id"]
    return entry


def _sets(raw: Any, listed: set[str]) -> list[dict[str, Any]]:
    """The sets a list names, each with the packs that are in the list; a set that cannot be read is left out."""
    sets: list[dict[str, Any]] = []
    for one in raw[:MAX_SETS] if isinstance(raw, list) else []:
        try:
            entry = SET_SCHEMA(one)
            no_hidden("index.json", entry["name"])
        except (vol.Invalid, PackError, ValueError, OverflowError):
            continue
        entry["packs"] = [p for p in dict.fromkeys(entry["packs"]) if p in listed]
        if entry["packs"] and entry["id"] not in {s["id"] for s in sets}:
            sets.append(entry)
    return sets


def read_list(body: bytes, *, official: bool = False) -> dict[str, Any]:
    """What a list file of either version holds: its version, the packs (unreadable entries and repeated ids left out),
    the sets, and as `unread` what the entries left out of a list v2 name (_names); raises PackError. Only the default
    index (`official`) may mark an entry official."""
    try:
        data = json.loads(body)
    except (ValueError, RecursionError) as err:
        raise PackError("invalid_index", "the pack index is not JSON") from err
    form = data.get("format") if isinstance(data, dict) else None
    if form not in (INDEX_FORMAT, LIST_FORMAT) or not isinstance(data.get("packs"), list):
        raise PackError("invalid_index", f'the pack index must say "format": "{INDEX_FORMAT}" and list "packs"')
    version = data.get("version")
    if not isinstance(version, int) or version < 1:
        raise PackError("invalid_index", "the pack index names no version")
    if form == LIST_FORMAT and version != LIST_VERSION:
        # another meaning gets another number (and its own file)
        raise PackError("invalid_index", f"this Home 3D reads version {LIST_VERSION} of the pack list")
    read_as = LIST_VERSION if form == LIST_FORMAT else INDEX_VERSION
    packs: list[dict[str, Any]] = []
    seen: set[str] = set()
    unread: set[Any] = set()
    for raw in data["packs"][: MAX_LISTED if read_as == LIST_VERSION else MAX_PACKS]:
        entry = _entry(raw, official, read_as)
        if entry is None or entry["id"] in seen:
            unread.update(_names(raw) if read_as > 1 else [])
            continue
        seen.add(entry["id"])
        packs.append(entry)
    sets = _sets(data.get("sets"), seen) if read_as > 1 else []
    return {"version": read_as, "packs": packs, "sets": sets, "unread": unread}


def read_index(body: bytes, *, official: bool = False) -> list[dict[str, Any]]:
    """The packs a list file names (read_list)."""
    return read_list(body, official=official)["packs"]


def address_of(where: GitHubPackUrl) -> tuple[str, str, str]:
    """A pack's address without its branch or commit. GitHub reads accounts and repositories in any case."""
    return where.owner.casefold(), where.repo.casefold(), where.folder


class _Kept:
    """One fetched list: what it holds, when it came, its v2 entries by address, and what its unreadable ones name."""

    def __init__(self, found: dict[str, Any]) -> None:
        self.unread = found["unread"]
        self.found = {k: v for k, v in found.items() if k != "unread"}
        self.fetched_at = time.time()
        self.by_address = {address_of(parse_url(e["url"])): e for e in found["packs"] if "commit" in e}


class PackIndex:
    """The lists fetched, by the URL they were asked for: the default one and the household's own."""

    def __init__(self, hass: HomeAssistant) -> None:
        self.hass = hass
        self._kept: dict[str, _Kept] = {}
        # when GitHub last said that there is no list v2
        self._no_list_at = 0.0
        # list file -> until when it is not asked for again, and why (#748)
        self._failed: dict[str, tuple[float, PackError]] = {}
        # previews asked for together share one answer
        self._lock = asyncio.Lock()

    async def _fetch(self, url: str, official: bool, refresh: bool) -> dict[str, Any]:
        until, why = self._failed.get(url, (0.0, None))
        if why is not None and time.time() < until and (not refresh or isinstance(why, RateLimited)):
            raise why.with_traceback(None)
        self._failed = {u: failed for u, failed in self._failed.items() if u != url and failed[0] > time.time()}
        try:
            body = await _get(async_get_clientsession(self.hass), url, MAX_INDEX_BYTES, "the pack index")
            # checking every entry and its previews takes seconds for a large index: not in the event loop (#374)
            return await self.hass.async_add_executor_job(partial(read_list, body, official=official))
        except PackError as err:
            until = err.retry_at if isinstance(err, RateLimited) else time.time() + RETRY_SECONDS
            self._failed[url] = (until, err)
            raise

    async def _fetch_any(self, url: str, refresh: bool) -> dict[str, Any]:
        """The list at a URL; for the default one its v2, or v1 when there is no v2 that this version reads."""
        official = url == DEFAULT_INDEX_URL
        if official and DEFAULT_LIST_URL is not None:
            try:
                return await self._fetch(DEFAULT_LIST_URL, True, refresh)
            except PackError as err:
                if self._names_commits(url) or err.code not in ("not_found", "invalid_index"):
                    # the copy kept says more than v1, which names no commits (#746)
                    raise
                if err.code == "invalid_index":
                    _LOGGER.warning("The pack list v2 cannot be read: %s", err.detail)
        return await self._fetch(url, official, refresh)

    async def async_get(self, url: str, *, refresh: bool = False) -> dict[str, Any]:
        """The index at `url`: from memory while it is fresh (unless `refresh`), else fetched. A failed fetch gives
        the copy kept for this URL with `stale` and the error; with none kept it raises PackError("offline"), or
        RateLimited with the time to ask again (#796)."""
        async with self._lock:
            return await self._async_get(url, refresh)

    async def _async_get(self, url: str, refresh: bool) -> dict[str, Any]:
        kept = self._kept.get(url)
        if kept is not None and not refresh and time.time() - kept.fetched_at < CACHE_SECONDS:
            return self._answer(url)
        try:
            found = await self._fetch_any(url, refresh)
        except PackError as err:
            if kept is not None:
                return {**self._answer(url), "stale": True, "error": err.code}
            if isinstance(err, RateLimited):
                raise
            raise PackError("offline", f"{err.code}: {err.detail}" if err.detail else err.code) from err
        # the default list and one more: a list no longer asked for goes
        self._kept = {u: k for u, k in self._kept.items() if u == DEFAULT_INDEX_URL}
        self._kept[url] = _Kept(found)
        return self._answer(url)

    async def async_listed(self, urls: list[str], *, refresh: bool = False) -> bool:
        """Have the lists at `urls` ready for `listed`; False when one of them could not be read now."""
        ready = True
        for url in urls:
            try:
                if url == DEFAULT_INDEX_URL:
                    async with self._lock:
                        await self._async_default_list(refresh)
                elif "error" in await self.async_get(url, refresh=refresh):
                    ready = False
            except PackError:
                ready = False
        return ready

    async def _async_default_list(self, refresh: bool) -> None:
        """Have the default list v2 ready, without v1 where there is no v2: v1 names no commits. Raises PackError when
        GitHub gives no answer, or a list that cannot be read; a copy kept before stays."""
        names_commits = self._names_commits(DEFAULT_INDEX_URL)
        known = self._kept[DEFAULT_INDEX_URL].fetched_at if names_commits else self._no_list_at
        if DEFAULT_LIST_URL is None or (not refresh and time.time() - known < CACHE_SECONDS):
            return
        try:
            self._kept[DEFAULT_INDEX_URL] = _Kept(await self._fetch(DEFAULT_LIST_URL, True, refresh))
        except PackError as err:
            if names_commits or err.code != "not_found":
                raise
            self._no_list_at = time.time()

    def _names_commits(self, url: str) -> bool:
        """Whether a list v2 is kept for a URL."""
        return (kept := self._kept.get(url)) is not None and kept.found["version"] > 1

    def holds(self, urls: list[str]) -> bool:
        """Whether every one of these lists was read: the default one as v2, the only form that names commits."""
        return all(url in self._kept and (url != DEFAULT_INDEX_URL or self._names_commits(url)) for url in urls)

    def names_unread(self, where: GitHubPackUrl, pack_id: str) -> bool:
        """Whether a kept list has an entry for this pack that cannot be read (#746)."""
        return any(not kept.unread.isdisjoint((address_of(where), pack_id)) for kept in self._kept.values())

    def listed(self, where: GitHubPackUrl) -> dict[str, Any] | None:
        """What the kept lists say of the pack at an address, whatever branch or commit the URL names (list v2 only;
        the default list before the household's own); None when none names it."""
        address = address_of(where)
        order = sorted(self._kept, key=lambda url: url != DEFAULT_INDEX_URL)
        return next((e for url in order if (e := self._kept[url].by_address.get(address)) is not None), None)

    def listed_at(self, where: GitHubPackUrl) -> dict[str, Any] | None:
        """The entry whose commit is exactly the one the URL names, or None."""
        entry = self.listed(where) if names_commit(where.ref) else None
        return entry if entry is not None and entry["commit"] == where.ref else None

    def _answer(self, url: str) -> dict[str, Any]:
        kept = self._kept[url]
        return {"url": url, "fetched_at": kept.fetched_at, **kept.found}
