"""Pack updates (#26): update checks, per-item updates, auto-update, pin and roll back.

A placed pack item is drawn from the plan's copy of its recipe (#2, recipes.py), so a newer release of its pack
changes nothing in the house by itself. A placed item "has an update" when the installed item differs from the copy
and is not an older release than it (an older release never silently replaces a newer one). Updating an item puts a
copy of the installed item into the plan; with the auto-update setting on, that happens without asking whenever a
newer release arrives (an import, an install, a scheduled check, a Home 3D update that brings a bundled pack).

Packs installed from GitHub (#25) are checked on the schedule the household sets (daily, weekly or monthly at a
time, or off): when the pack's own pack.json at the ref names a higher release, the check records "update available"
(#189); an editor sees what it changes (items added, changed, removed) and installs it, or, with auto-update on, the new
release is installed into the library by the check itself (placed items still keep their copies). A pack folder in a
repository with several packs is compared by its own release, so a release of the repository that changes other packs
is no update for it. A pack that the pack list names (list v2, #727) does not follow its ref: its updates come only from
the list, at the commit that was checked. That stays so when the list no longer names it: it then gets no updates.

A pinned pack is left alone: no check installs a newer release of it, auto-update skips its items, and an import of
another release asks first. Rolling back puts back the release a pack had before its last update (and the placed
items that had taken that update), and pins the pack so the next check does not bring the update back.

Of a pack the household may have taken only some items (#777, `chosen` in packs.py). Every check here is about the whole
pack, as it is kept; the choice is applied after it, stays through updates and roll backs, and new items never join it.

The packs are shared by every home (#53), so are their updates (#164): an update, an auto-update and a roll back
change the placed items of every home, and the list of items with an update covers every home. Removing a pack forgets
its pin, its previous release and its last check.

The household's own items (#13, `household.custom`) are never listed: placed copies follow their edits by themselves.
Bundled packs come with Home 3D itself; their placed items follow the auto-update setting like any other.
"""

from __future__ import annotations

import asyncio
from collections import Counter
from collections.abc import Callable
from datetime import datetime, timedelta
import logging
import time
from typing import TYPE_CHECKING, Any

from homeassistant.const import EVENT_HOMEASSISTANT_STOP
from homeassistant.core import Event, HomeAssistant, callback
from homeassistant.helpers.event import async_call_later, async_track_time_change
from homeassistant.helpers.start import async_at_started
from homeassistant.helpers.storage import Store
from homeassistant.util import dt as dt_util
import voluptuous as vol

from . import pack_index
from .const import STORAGE_KEY_PACK_UPDATES, STORAGE_VERSION, TIME_PATTERN
from .moves import migrate_pins, moved_copy, moved_out_of, retired_packs
from .off_loop import OFF_LOOP
from .pack_fetch import FetchedPack, KeptPacks, async_fetch
from .pack_github import RateLimited, checked_origin, latest_release, names_commit, parse_url
from .pack_index import PackIndex, address_of, checked_setting, index_url
from .pack_preview import pack_preview
from .packs import (
    CUSTOM_PACK_ID,
    ITEM_SCHEMA,
    PackError,
    chosen_ids,
    holds_items,
    is_bundled,
    is_language_pack,
    is_official,
    is_reserved,
    kind_of,
    language_of,
    pack_hash,
    placeholder_faults,
    used_texts,
    with_bundled,
    with_choice,
)
from .packs_left import PACKS_LEFT, STYLE_PACKS_LEFT, anything_placed, load_languages_left, packs_used
from .recipes import PACK_TYPE_PREFIX, installed_copies, placed_types, recipe_copy

if TYPE_CHECKING:
    from .storage import FloorplanData, Home

_LOGGER = logging.getLogger(__name__)

# packs that are added one after the other are written together (#796): all of them at the end, and on a slow line what
# is here after this many seconds. The file holds every pack, some 26 MB: too much for an SD card to write for each
WRITE_AFTER = 10

# how often installed packs are checked for a new release ("off": only when asked)
FREQUENCIES = ["off", "daily", "weekly", "monthly"]
DEFAULT_SETTINGS: dict[str, Any] = {
    # updates are opt-in: placed items wait for an editor until this is switched on
    "auto_update": False,
    "frequency": "daily",
    # local time of the check, "HH:MM"
    "time": "04:00",
    # the day of a weekly check, 0 = Monday (a monthly check runs on the 1st)
    "weekday": 0,
    # where the Library's Browse tab gets its list of packs (#336): "" is the default index (pack_index.py)
    "index_url": "",
}
SETTINGS_FIELDS: dict[Any, Any] = {
    vol.Optional("auto_update"): bool,
    vol.Optional("frequency"): vol.In(FREQUENCIES),
    vol.Optional("time"): vol.All(str, vol.Match(TIME_PATTERN)),
    vol.Optional("weekday"): vol.All(int, vol.Range(min=0, max=6)),
    vol.Optional("index_url"): checked_setting,
}
SETTINGS_SCHEMA = vol.Schema(SETTINGS_FIELDS)


def placed_counts(building: dict[str, Any]) -> dict[str, int]:
    """How often each furniture type is placed (a parking spot's vehicles count too)."""
    return dict(Counter(placed_types(building)))


def _current_recipe(copy_: dict[str, Any]) -> dict[str, Any] | None:
    """A plan's copy read with today's item rules (#288). A copy kept before an item field with a default was added has
    no such field, so its stored hash differs from the installed item's although nothing changed: that showed as an
    update from a release to the same release."""
    try:
        recipe: dict[str, Any] = ITEM_SCHEMA(copy_["recipe"])
        return recipe
    except (vol.Invalid, KeyError, TypeError):
        return None


def pending_items(building: dict[str, Any], packs: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """The placed pack items with an update, sorted by type: the installed item differs from the plan's copy and is
    not an older release. The household's own items follow their edits by themselves and are never listed."""
    installed = installed_copies(packs)
    counts = placed_counts(building)
    found: list[dict[str, Any]] = []
    for type_, copy_ in sorted((building.get("recipes") or {}).items()):
        # nor is the automatic shape of a camera (#735): nobody placed it, it follows the pack by itself
        if copy_["pack"] == CUSTOM_PACK_ID or type_ not in installed or type_ not in counts:
            continue
        pack, item = installed[type_]
        new = recipe_copy(pack, item)
        # the stored hash first: the copy is read with today's item rules (ITEM_SCHEMA) only when it differs (#374)
        if new["hash"] == copy_.get("hash") or new["release"] < copy_.get("release", 1):
            continue
        # compared as values, not as hashes: a browser writes a pack's -0.0 as 0, which made an "update" at every start
        # and with it a new revision of the plan (#817)
        if item == _current_recipe(copy_):
            continue
        found.append(
            {
                "type": type_,
                "pack": copy_["pack"],
                "item": copy_["item"],
                "name": item["name"],
                "release": copy_.get("release", 1),
                "new_release": new["release"],
                # the pack's one line on what this release changed (#288), when it gave one
                **({"note": pack["release_note"]} if pack.get("release_note") else {}),
                "placed": counts.get(type_, 0),
            }
        )
    return found


# one pack's result in a check round: the pack as it was asked about, its check, the release to install
_Found = tuple[dict[str, Any], dict[str, Any], tuple[dict[str, Any], dict[str, Any]] | None]


def _origin_url(pack: dict[str, Any]) -> str | None:
    """The GitHub URL a pack was installed from, None for one imported from files (or bundled)."""
    origin = (pack.get("source") or {}).get("origin")
    return origin.get("url") if isinstance(origin, dict) else None


def _same_place(one: Any, other: Any) -> bool:
    """Whether two origins (None: files) are the same place. Another branch of a repository is another place; a URL
    that names a commit is a point in the history of the folder it names, whatever branch the other one follows."""
    if not isinstance(one, dict) or not isinstance(other, dict):
        return not isinstance(one, dict) and not isinstance(other, dict)
    if one.get("url") == other.get("url"):
        return True
    if not names_commit(one.get("ref")) and not names_commit(other.get("ref")):
        return False
    urls = (parse_url(str(one.get("url"))), parse_url(str(other.get("url"))))
    return address_of(urls[0]) == address_of(urls[1])


def _origin(pack: dict[str, Any]) -> Any:
    return (pack.get("source") or {}).get("origin")


def _author(pack: dict[str, Any], origin: Any) -> tuple[str, str]:
    """Who a pack comes from (#720), to compare and to show: the GitHub account, which only its owner has; for files
    the publisher they name, which anybody can write."""
    if isinstance(origin, dict) and origin.get("owner"):
        return f"github.com/{str(origin['owner']).casefold()}", f"github.com/{origin['owner']}"
    publisher = str(pack.get("publisher") or "?")
    return f"files {publisher.casefold()}", f'files by "{publisher}"'


def _differs(current: dict[str, Any], payload: dict[str, Any], origin: dict[str, Any] | None) -> str | None:
    """How a pack differs from the installed one beyond its release (#373): other items or texts, or another place
    it comes from (a GitHub URL, or files); None when it is the same."""
    if pack_hash(current) != pack_hash(payload):
        return "this one has other content"
    if not current.get("bundled") and not _same_place(_origin(current), origin):
        here = (origin or {}).get("url") or "files"
        return f"this one comes from {here}, the installed one from {_origin_url(current) or 'files'}"
    return None


def last_due(settings: dict[str, Any], now: datetime) -> datetime | None:
    """The last time a scheduled check was due up to `now` (None when checks are off)."""
    frequency = settings["frequency"]
    if frequency == "off":
        return None
    hour, minute = (int(x) for x in settings["time"].split(":"))
    due = now.replace(hour=hour, minute=minute, second=0, microsecond=0)
    if due > now:
        due -= timedelta(days=1)
    if frequency == "weekly":
        due -= timedelta(days=(due.weekday() - settings["weekday"]) % 7)
    elif frequency == "monthly":
        due -= timedelta(days=due.day - 1)
    return due


def with_updates(
    building: dict[str, Any], packs: list[dict[str, Any]], types: list[str] | None
) -> tuple[dict[str, Any], list[str]]:
    """The building with the named placed items (None: every one with an update) updated to the installed item, and
    the types that were updated."""
    wanted = [p["type"] for p in pending_items(building, packs) if types is None or p["type"] in types]
    if not wanted:
        return building, []
    installed = installed_copies(packs)
    recipes = dict(building.get("recipes") or {})
    for type_ in wanted:
        recipes[type_] = recipe_copy(*installed[type_])
    return {**building, "recipes": recipes}, wanted


class PackUpdates:
    """The update settings, pins and previous releases of one installation, and the scheduled check."""

    def __init__(self, hass: HomeAssistant, data: FloorplanData) -> None:
        self.hass = hass
        self.data = data
        # the previous releases are whole packs: written in the executor (#176)
        self._store: Store = Store(hass, STORAGE_VERSION, STORAGE_KEY_PACK_UPDATES, **OFF_LOOP)
        self.settings: dict[str, Any] = dict(DEFAULT_SETTINGS)
        self.pinned: set[str] = set()
        # pack id -> the pack entry its last update replaced ({"id", "release", "bundled": True} for a bundled one)
        self.previous: dict[str, dict[str, Any]] = {}
        # pack id -> the result of its last check: {"checked_at", "latest_release"} or {"checked_at", "error"}
        self.checks: dict[str, dict[str, Any]] = {}
        self.last_check: float | None = None
        # whether an editor is still to be told that packs left Home 3D (#729, packs_left.py)
        self.left_open = False
        # the languages an editor was told about (#791), and the texts for it, by language
        self.languages_told: set[str] = set()
        self.languages_left: dict[str, dict[str, Any]] = {}
        self._unsub: Callable[[], None] | None = None
        self._unsub_started: Callable[[], None] | None = None
        self._lock = asyncio.Lock()
        # added packs wait to be written: what stops the waiting (#796), and why the last write failed
        self._unsub_write: Callable[[], None] | None = None
        self.write_error: PackError | None = None
        # one check round at a time; it holds `_lock` only to apply its results (#377)
        self._round = asyncio.Lock()
        # no check asks GitHub before this time (a rate limit, #377); None: no wait
        self.backoff_until: float | None = None
        # the pack index the Browse tab shows (#336), kept in memory for a while
        self.index = PackIndex(hass)
        # what previews fetched, for the install that follows (#723)
        self.kept = KeptPacks(hass)

    async def async_load(self) -> None:
        stored = await self._store.async_load() or {}
        try:
            self.settings = {**DEFAULT_SETTINGS, **SETTINGS_SCHEMA(stored.get("settings") or {})}
        except vol.Invalid:
            self.settings = dict(DEFAULT_SETTINGS)
        self.pinned = {str(p) for p in stored.get("pinned") or []}
        self.previous = dict(stored.get("previous") or {})
        self.checks = dict(stored.get("checks") or {})
        self.last_check = stored.get("last_check")
        backoff = stored.get("backoff_until")
        self.backoff_until = float(backoff) if isinstance(backoff, (int, float)) else None
        self.languages_told = {str(code) for code in stored.get("languages_told") or []}
        self.languages_left = await self.hass.async_add_executor_job(load_languages_left)
        # the first start with a Home 3D that has fewer packs, whichever version was there before; not on a new install
        first = not isinstance(stored.get("left_open"), bool)
        plans = [home.building for home in self.data.homes.values()]
        self.left_open = (bool(self.pinned) or anything_placed(plans)) if first else stored["left_open"]
        if self._follow_moves() | self._drop_lost_rollbacks() | first:
            await self._async_save()

    def _drop_lost_rollbacks(self) -> bool:
        """An entry that points to "the bundled release" of a pack that no longer comes with Home 3D goes (#720):
        rolling back to it would only take the imported copy away, and the pack with it. Whether anything changed."""
        kept = {k: v for k, v in self.previous.items() if not v.get("bundled") or is_bundled(self.data.bundled, k)}
        if len(kept) == len(self.previous):
            return False
        self.previous = kept
        return True

    def _follow_moves(self) -> bool:
        """Pins and rollback entries after items moved between packs (#110): a pin follows the items into their new
        packs; a retired pack (every item moved out, no longer installed) keeps no pin, rollback entry or check.
        Whether anything changed."""
        moves = self.data.moves
        installed = {p["id"] for p in with_bundled(self.data.bundled, self.data.packs)}
        retired = retired_packs(moves, installed)
        pinned = migrate_pins(self.pinned, moves, installed)
        previous = {k: v for k, v in self.previous.items() if k not in retired}
        checks = {k: v for k, v in self.checks.items() if k not in retired}
        if (pinned, previous, checks) == (self.pinned, self.previous, self.checks):
            return False
        self.pinned, self.previous, self.checks = pinned, previous, checks
        return True

    async def async_forget_uninstalled(self) -> None:
        """After the packs were replaced (a backup, #153): pins, previous releases and checks of packs that are no
        longer installed go."""
        installed = {p["id"] for p in with_bundled(self.data.bundled, self.data.packs)}
        pinned = {p for p in self.pinned if p in installed}
        previous = {k: v for k, v in self.previous.items() if k in installed}
        checks = {k: v for k, v in self.checks.items() if k in installed}
        if (pinned, previous, checks) == (self.pinned, self.previous, self.checks):
            return
        self.pinned, self.previous, self.checks = pinned, previous, checks
        await self._async_save()

    async def _async_save(self) -> None:
        await self._store.async_save(
            {
                "settings": self.settings,
                "pinned": sorted(self.pinned),
                # copies: the JSON is written in the executor while a check may add to these (#176)
                "previous": dict(self.previous),
                "checks": dict(self.checks),
                "last_check": self.last_check,
                "backoff_until": self.backoff_until,
                "left_open": self.left_open,
                "languages_told": sorted(self.languages_told),
            }
        )

    # ------------------------------------------------------------------------ packs that left Home 3D (#729)

    def packs_left(self) -> dict[str, Any] | None:
        """What an editor is told once: the packs that no longer come with Home 3D and are not installed, by id and
        name, and which of them the homes use (`used`, the most used first); None when it was told. The page adds the
        packs of its favourites and the style of its device, which only the browser knows."""
        if not self.left_open:
            return None
        installed = {p["id"] for p in with_bundled(self.data.bundled, self.data.packs)}
        names = {pack: name for pack, name in (PACKS_LEFT | STYLE_PACKS_LEFT).items() if pack not in installed}
        plans = [home.building for home in self.data.homes.values()]
        return {
            "names": names,
            "used": [pack for pack in packs_used(plans, self.pinned) if pack in names],
            "ships": sum(holds_items(pack) for pack in self.data.bundled),
        }

    def language_offer(self, code: str) -> dict[str, Any] | None:
        """The pack of a language that no installed pack has (#791): {"id", "name", "texts"}, the texts of the message
        in that language. None when there is no such pack, or when an editor answered it."""
        if code in self.languages_told or any(p.get("language") == code for p in self.data.offered_packs):
            return None
        return self.languages_left.get(code)

    async def async_left_told(self, language: str | None = None) -> None:
        """An editor answered the message, which may have offered a language too: it does not come back."""
        if not self.left_open and (language is None or language in self.languages_told):
            return
        self.left_open = False
        if language is not None:
            self.languages_told.add(language)
        await self._async_save()

    # ------------------------------------------------------------------------ status and settings

    def _installed(self, pack_id: str) -> dict[str, Any] | None:
        """The pack the library offers under an id (an imported copy or the bundled one), not the custom items."""
        return next((p for p in with_bundled(self.data.bundled, self.data.packs) if p["id"] == pack_id), None)

    def status(self) -> dict[str, Any]:
        """The settings, every installed pack with its pin, previous release and last check, and the placed items
        with an update."""
        packs = []
        for pack in with_bundled(self.data.bundled, self.data.packs):
            previous = self.previous.get(pack["id"])
            packs.append(
                {
                    "id": pack["id"],
                    "release": pack.get("release", 1),
                    **({"note": pack["release_note"]} if pack.get("release_note") else {}),
                    "bundled": bool(pack.get("bundled")),
                    "pinned": pack["id"] in self.pinned,
                    # whether a check looks for new releases (installed from GitHub)
                    "checked": isinstance((pack.get("source") or {}).get("origin"), dict),
                    "previous_release": previous.get("release", 1) if previous else None,
                    **{k: v for k, v in self.checks.get(pack["id"], {}).items() if k != "outside"},
                }
            )
        items = [{**item, "pinned": item["pack"] in self.pinned} for item in self._pending_everywhere()]
        backoff = self.backoff_until if (self.backoff_until or 0) > time.time() else None
        return {
            "settings": dict(self.settings),
            "last_check": self.last_check,
            # a rate limit: no check asks GitHub before then (#377)
            "backoff_until": backoff,
            "packs": packs,
            "items": items,
        }

    def _pending_everywhere(self) -> list[dict[str, Any]]:
        """The placed items with an update in any home (#164: the packs are shared, so an update is too): one entry
        per type, `placed` counted over every home, `release` the oldest copy and `homes` the homes that have one."""
        packs = self.data.offered_packs
        merged: dict[str, dict[str, Any]] = {}
        for home in self.data.homes.values():
            # a plan this Home 3D cannot read (#165) is never updated, so it lists nothing
            if home.read_only:
                continue
            for item in pending_items(home.building, packs):
                if (seen := merged.get(item["type"])) is None:
                    merged[item["type"]] = {**item, "homes": [home.id]}
                    continue
                seen["placed"] += item["placed"]
                seen["release"] = min(seen["release"], item["release"])
                seen["homes"].append(home.id)
        return [merged[type_] for type_ in sorted(merged)]

    async def async_set(self, changes: dict[str, Any]) -> None:
        """Change settings (checked by SETTINGS_SCHEMA); switching auto-update on applies the waiting updates."""
        self.settings = {**self.settings, **SETTINGS_SCHEMA(changes)}
        await self._async_save()
        self.schedule()
        await self.async_auto_update()

    async def async_index(self, *, refresh: bool = False) -> dict[str, Any]:
        """The pack index at the set URL (#336), fresh or kept; raises PackError ("offline" with nothing kept)."""
        return await self.index.async_get(index_url(self.settings["index_url"]), refresh=refresh)

    # ------------------------------------------------------------------------ placed items

    async def async_apply(self, types: list[str] | None, *, skip_pinned: bool = False) -> tuple[list[str], int]:
        """Update placed items (None: every one with an update) to the installed release in every home (#164); the
        updated types and the active plan's revision. Each home's change is worked out from its plan as it is once no
        save runs there (#149), so none is overwritten."""
        updated: set[str] = set()
        for home in list(self.data.homes.values()):
            updated.update(await self._async_apply_home(home, types, skip_pinned))
        return sorted(updated), self.data.revision

    async def _async_apply_home(self, home: Home, types: list[str] | None, skip_pinned: bool) -> list[str]:
        """Update one home's placed items (see async_apply); the types updated there."""
        updated: list[str] = []

        def change(building: dict[str, Any]) -> dict[str, Any] | None:
            nonlocal updated
            packs = self.data.offered_packs
            wanted = types
            if skip_pinned:
                wanted = [
                    p["type"]
                    for p in pending_items(building, packs)
                    if p["pack"] not in self.pinned and (types is None or p["type"] in types)
                ]
            new, updated = with_updates(building, packs, wanted)
            return new if updated else None

        await home.async_update_building(change)
        return updated

    async def async_auto_update(self) -> list[str]:
        """With auto-update on, update every placed item of a pack that is not pinned; the updated types."""
        if not self.settings["auto_update"]:
            return []
        updated, _revision = await self.async_apply(None, skip_pinned=True)
        return updated

    # ------------------------------------------------------------------------ fetching

    def _lists(self) -> list[str]:
        """The pack lists that may name a commit: the default one and the household's own."""
        default = [] if pack_index.DEFAULT_LIST_URL is None else [pack_index.DEFAULT_INDEX_URL]
        own = [index_url(self.settings["index_url"])] if self.settings["index_url"] else []
        return list(dict.fromkeys([*default, *own]))

    async def async_fetch(self, url: str, *, commit: str | None = None) -> FetchedPack:
        """The checked pack at a GitHub URL, kept for the install after a preview (#723); raises PackError. `commit`:
        the one a preview showed. What the preview fetched is used while it is kept; after that the URL must still
        stand for that commit ("changed_since_preview")."""
        where = parse_url(url)
        if commit is not None and (kept := self.kept.get(where.url, commit)) is not None:
            return kept
        entry = None
        if names_commit(where.ref):
            # a listed commit needs no questions to GitHub, and its files must be the ones the list names (#727)
            await self.index.async_listed(self._lists())
            entry = self.index.listed_at(where)
        fetched = await async_fetch(self.hass, url, self.kept, entry)
        if commit is not None and fetched.origin["commit"] != commit:
            raise PackError("changed_since_preview", "the pack changed since the preview; look at the changes again")
        return fetched

    # ------------------------------------------------------------------------ installing

    async def async_install(
        self,
        payload: dict[str, Any],
        source: dict[str, Any],
        *,
        confirm: bool = False,
        warnings: tuple[str, ...] = (),
        items: list[str] | None = None,
    ) -> dict[str, Any]:
        """Install a checked pack (an import, a URL install or a check). When the library would then offer an older
        release than now, or another release of a pinned pack, it asks first: PackError("older_release" / "pinned")
        unless `confirm`; so does a pack of another author ("other_author", #720) and what the fetch warned about
        (`warnings`). (An older copy of a bundled pack changes nothing: the bundled release stays offered.)
        `items`: see _with_items. The answer is the pack as it was installed."""
        # never in the middle of a check, which could put its release over this one (#47)
        async with self._lock:
            self._refuse_other_kind(payload)
            if not confirm and (asked := self._asks_first(payload, source.get("origin"), warnings)) is not None:
                raise asked
            payload = self._with_items(payload, items)
            await self._async_add([(payload, source)])
        await self._async_after_install()
        return payload

    async def _async_after_install(self) -> None:
        """Auto-update after an install. The packs are there, so its failure is not theirs (#750)."""
        try:
            await self.async_auto_update()
        except Exception:
            _LOGGER.exception("Updating the placed items after an install failed")

    async def async_install_many(
        self, wanted: list[tuple[FetchedPack, set[str], list[str] | None]], *, later: bool = False
    ) -> list[dict[str, Any] | PackError]:
        """Install several fetched packs at once (#724), each with the questions its preview showed and an editor
        confirmed, and the items wanted of it (#777; None: all): the pack as it was installed, or why it was not. One
        that is refused does not stop the others, and the packs are written once. `later` (#796): more are coming, so
        packs that are new here are offered at once and written with those (async_write, or after WRITE_AFTER)."""
        answers: list[dict[str, Any] | PackError] = []
        ready: dict[str, tuple[dict[str, Any], dict[str, Any]]] = {}
        async with self._lock:
            for pack, confirmed, items in wanted:
                payload = pack.payload
                try:
                    if payload["id"] in ready:
                        raise PackError("twice", payload["id"])
                    self._refuse_other_kind(payload)
                    questions = self._questions(payload, pack.origin, pack.warnings)
                    if asked := [(code, detail) for code, detail in questions if code not in confirmed]:
                        raise PackError(asked[0][0], "; ".join(detail for _code, detail in asked))
                    payload = self._with_items(payload, items)
                except PackError as err:
                    answers.append(err)
                    continue
                except Exception as err:
                    # whatever is wrong with one pack, the others are installed (#750)
                    _LOGGER.exception("Pack %s could not be checked against the installed one", payload["id"])
                    answers.append(PackError("other", type(err).__name__))
                    continue
                ready[payload["id"]] = (payload, pack.install_source)
                answers.append(payload)
            later = later and all(self._installed(pack_id) is None for pack_id in ready)
            if ready:
                try:
                    await self._async_add(list(ready.values()), later=later)
                except PackError as err:
                    # not one of them is on the disk (#796)
                    answers = [answer if isinstance(answer, PackError) else err for answer in answers]
                    ready = {}
        if ready and later:
            self._write_soon()
        elif ready:
            await self._async_after_install()
        return answers

    def _write_soon(self) -> None:
        """Write the packs that wait in WRITE_AFTER seconds at the latest, or when Home Assistant stops before."""
        if self._unsub_write is not None:
            return

        async def due(_now: datetime) -> None:
            await self.async_written()

        async def ends(_event: Event) -> None:
            await self.async_unload()

        stops = (
            async_call_later(self.hass, WRITE_AFTER, due),
            self.hass.bus.async_listen(EVENT_HOMEASSISTANT_STOP, ends),
        )

        def stop() -> None:
            for one in stops:
                one()

        self._unsub_write = stop

    async def async_write(self, *, last: bool = False) -> None:
        """Write the packs that wait for it now. Raises PackError when they are not on the disk: the library does not
        offer them any more then, so it is as after a restart. `last`: Home 3D stops, the next start does the rest."""
        async with self._lock:
            if self._unsub_write is not None:
                self._unsub_write()
                self._unsub_write = None
            try:
                written = await self.data.async_write_packs()
            except PackError as err:
                self.write_error = err
                raise
        if written and not last:
            await self._async_after_install()

    async def async_unload(self) -> None:
        """Home 3D or Home Assistant stops: write what still waits."""
        await self.async_written(last=True)

    async def async_written(self, *, last: bool = False) -> None:
        """async_write for those who do not take an error; it stays in `write_error`."""
        try:
            await self.async_write(last=last)
        except PackError as err:
            _LOGGER.warning("The packs added last could not be written and are not here: %s", err)

    def _with_items(self, payload: dict[str, Any], items: list[str] | None) -> dict[str, Any]:
        """A checked pack with the items an install leaves in the library (#777): `items` join those that were taken
        before, so none is an update of these; all of a pack, or None, is the whole pack. A pack that is here whole, or
        comes with Home 3D, stays whole. Raises PackError("unknown_items" / "nothing_left")."""
        current = self._installed(payload["id"])
        if items is None or not holds_items(payload) or is_bundled(self.data.bundled, payload["id"]):
            return payload
        known = {item["id"] for item in payload["items"]}
        if unknown := sorted(set(items) - known):
            raise PackError("unknown_items", ", ".join(unknown))
        here = set() if current is None else chosen_ids(current)
        if here is None or (items and known <= here | set(items)):
            return payload
        if not here and not items:
            raise PackError("nothing_left", payload["id"])
        return with_choice(payload, here | set(items))

    def _refuse_other_kind(self, payload: dict[str, Any]) -> None:
        """Raises PackError("other_kind") when the library offers a pack of another kind under the payload's id: no
        confirmation lets a furniture pack replace a language pack, or the other way round (#372)."""
        current = self._installed(payload["id"])
        if current is not None and kind_of(current) != kind_of(payload):
            raise PackError(
                "other_kind",
                f'{payload["id"]} is installed as a {kind_of(current)} pack ("{current.get("name")}"), this is a '
                f"{kind_of(payload)} pack",
            )

    def _questions(
        self, payload: dict[str, Any], origin: dict[str, Any] | None, warnings: tuple[str, ...] = ()
    ) -> list[tuple[str, str]]:
        """What an install of this pack from `origin` (None: files) must be confirmed against, as (code, detail);
        `warnings` are those of its fetch (FetchedPack)."""
        place = f"{(origin or {}).get('owner')}/{(origin or {}).get('repo')}"
        about = {
            "foreign_commit": f"commit {str((origin or {}).get('commit'))[:7]} is not on the main branch of {place}",
            "looks_like_ours": f"{place} is not an account of Home 3D",
            "named_like_ours": f'"{payload["name"]}" does not come from Home 3D',
        }
        return [*self._pack_questions(payload, origin), *((code, about.get(code, code)) for code in warnings)]

    def _pack_questions(self, payload: dict[str, Any], origin: dict[str, Any] | None) -> list[tuple[str, str]]:
        """The questions about the pack that is installed under the id now."""
        current = self._installed(payload["id"])
        if current is None:
            return []
        asked: list[tuple[str, str]] = []
        installed = current.get("release", 1)
        after = self._offered_after(payload)
        new = after.get("release", 1)
        if new < installed:
            asked.append(
                (
                    "older_release",
                    f"release {payload.get('release', 1)} is older than the installed release {installed}",
                )
            )
        # the same release with other content, or from another place (#373): never in silently
        other = _differs(current, payload, origin) if after is payload and new == installed else None
        if payload["id"] in self.pinned and (new != installed or other):
            asked.append(
                ("pinned", f"{payload['id']} is pinned to release {installed}" + (f" ({other})" if other else ""))
            )
        # it takes the place of one of Home 3D's own packs (#372): the question names the pack it replaces
        what = f'"{current.get("name")}" ({current["id"]} release {installed} by {current.get("publisher")})'
        elsewhere = not _same_place(_origin(current), origin)
        if after is payload and current.get("bundled"):
            # our own newer release of it is an update like any other (#857)
            if new <= installed or not is_official(origin):
                asked.append(("replaces_bundled", f"it replaces {what}, which comes with Home 3D"))
        elif after is payload and is_reserved(current) and elsewhere:
            asked.append(("replaces_official", f"it replaces {what}, installed from {_origin_url(current) or 'files'}"))
        elif after is payload and (others := self._other_author(current, payload, origin)):
            # the same id from somebody else (#720), whatever its release says
            asked.append(("other_author", f"it replaces {what}, installed from {others[0]}, with one from {others[1]}"))
        elif other and payload["id"] not in self.pinned:
            asked.append(("same_release", f"release {installed} of {payload['id']} is installed; {other}"))
        return asked

    @staticmethod
    def _other_author(current: dict[str, Any], payload: dict[str, Any], origin: Any) -> tuple[str, str] | None:
        """Where the installed pack and another one of its id come from, when that is not the same author."""
        theirs, ours = _author(payload, origin), _author(current, (current.get("source") or {}).get("origin"))
        return None if theirs[0] == ours[0] else (ours[1], theirs[1])

    def placeholders(self, payload: dict[str, Any], origin: dict[str, Any] | None = None) -> list[str]:
        """The keys of a language pack's texts with a placeholder missing or one too many (#720): it is installed all
        the same, with a warning. The protected texts of a pack from elsewhere (`origin`) are not used (#784)."""
        return placeholder_faults(used_texts(payload, origin), self.data.bundled) if is_language_pack(payload) else []

    def _texts(self, payload: dict[str, Any], origin: dict[str, Any]) -> dict[str, int] | None:
        """What a language pack does to the texts on the screens (#784): how many it words other than they are without
        it, and how many of its texts are protected and not used. None for another pack."""
        if not is_language_pack(payload):
            return None
        others = [pack for pack in self.data.offered_packs if pack["id"] != payload["id"]]
        now, _ids = language_of(others, payload["language"])
        new = used_texts(payload, origin)
        return {
            "replaces": sum(now.get(key) != text for key, text in new.items()),
            "left_out": len(payload["strings"]) - len(new),
        }

    def _asks_first(
        self, payload: dict[str, Any], origin: dict[str, Any] | None = None, warnings: tuple[str, ...] = ()
    ) -> PackError | None:
        """The question an install of this pack must be confirmed against (its detail names every reason), or None."""
        asked = self._questions(payload, origin, warnings)
        if not asked:
            return None
        code = asked[0][0]
        # the page asks about both in the same words
        return PackError(
            "looks_like_ours" if code == "named_like_ours" else code, "; ".join(detail for _code, detail in asked)
        )

    def preview(self, fetched: FetchedPack) -> dict[str, Any]:
        """What installing this checked pack from GitHub would change (#189) in what the library offers (#777); nothing
        is written. Raises PackError for a pack no confirmation installs (#372)."""
        payload, origin = fetched.payload, fetched.origin
        self._refuse_other_kind(payload)
        current = self._installed(payload["id"])
        warnings = [code for code, _detail in self._questions(payload, origin, fetched.warnings)]
        if current is not None and current.get("bundled") and current.get("publisher") != payload["publisher"]:
            # the id of a pack that ships with Home 3D, from another publisher
            warnings.append("bundled_publisher")
        if faults := self.placeholders(payload, origin):
            warnings.append("placeholders")
        preview = pack_preview(
            payload,
            origin,
            None if current is None else self.data.shown(current),
            pinned=payload["id"] in self.pinned,
            warnings=warnings,
            placeholders=faults,
            texts=self._texts(payload, origin),
        )
        return {**preview, "official": is_official(origin), "listed": fetched.listed}

    async def _async_add(self, packs: list[tuple[dict[str, Any], dict[str, Any]]], *, later: bool = False) -> None:
        """Install packs with their sources, keeping the releases the library offered so far for a roll back. Raises
        PackError when they are not on the disk (#796): then everything is as before."""
        before = dict(self.previous)
        if kept := any([self._keep_previous(payload, source) for payload, source in packs]):
            await self._async_save()
        try:
            await self.data.async_add_packs(packs, later=later)
        except PackError:
            if kept:
                self.previous = before
                await self._async_save()
            raise
        answered = False
        for payload, _source in packs:
            # an install of the release a check found (or a later one) answers its "update available"
            check = self.checks.get(payload["id"])
            if check and check.get("available", {}).get("release", 0) <= payload.get("release", 1):
                answered = check.pop("available", None) is not None or answered
                check.pop("held", None)
        if answered:
            await self._async_save()

    def _keep_previous(self, payload: dict[str, Any], source: dict[str, Any]) -> bool:
        """Remember the release a pack replaces; whether it replaces one."""
        current = self._installed(payload["id"])
        after = self._offered_after(payload)
        # another release, or the same one with other content or from another place (#373), can be rolled back
        if (
            current is not None
            and after is payload
            and (
                current.get("release", 1) != payload.get("release", 1)
                or _differs(current, payload, source.get("origin"))
            )
        ):
            if current.get("bundled"):
                self.previous[payload["id"]] = {
                    "id": current["id"],
                    "release": current.get("release", 1),
                    "bundled": True,
                }
            else:
                self.previous[payload["id"]] = current
            return True
        return False

    # ------------------------------------------------------------------------ restoring a backup (#376)

    def restore_plan(
        self, packs: list[dict[str, Any]]
    ) -> tuple[list[dict[str, Any]], dict[str, dict[str, Any]], list[dict[str, str]]]:
        """The checks an import makes, for a backup's checked packs (one per id): the packs to restore, the entries
        their restore replaces (kept for a roll back) and the packs skipped. A restore asks nothing, so what an
        import would ask about is skipped and listed instead: an older release than the library offers, or another
        release (or other content) of a pinned pack, or a pack of another author under the id (#720); so is a pack of
        another kind under it. Nothing is written."""
        kept: list[dict[str, Any]] = []
        replaced: dict[str, dict[str, Any]] = {}
        skipped: list[dict[str, str]] = []
        for pack in packs:
            current = self._installed(pack["id"])
            if current is None:
                kept.append(pack)
                continue
            installed, after = current.get("release", 1), self._offered_after(pack)
            new = after.get("release", 1)
            origin = (pack.get("source") or {}).get("origin")
            differs = after is pack and (new != installed or _differs(current, pack, origin) is not None)
            if kind_of(current) != kind_of(pack):
                skipped.append({"id": pack["id"], "reason": "other_kind"})
            elif new < installed:
                skipped.append({"id": pack["id"], "reason": "older_release"})
            elif pack["id"] in self.pinned and differs:
                skipped.append({"id": pack["id"], "reason": "pinned"})
            elif after is pack and not current.get("bundled") and self._other_author(current, pack, origin):
                skipped.append({"id": pack["id"], "reason": "other_author"})
            else:
                kept.append(pack)
                if differs:
                    bundled = {"id": current["id"], "release": installed, "bundled": True}
                    replaced[pack["id"]] = bundled if current.get("bundled") else current
        return kept, replaced, skipped

    async def async_restored(self, replaced: dict[str, dict[str, Any]]) -> None:
        """After a backup's packs were restored (#376): the entries they replaced are kept for a roll back, and the
        last check of a replaced pack goes (it was about the release before), but not that the pack list named it: a
        pack taken out of the list must not go back to its author's branch (#747)."""
        if not replaced:
            return
        for pack_id, entry in replaced.items():
            self.previous[pack_id] = entry
            listed = self.checks.pop(pack_id, {}).get("listed")
            if listed:
                self.checks[pack_id] = {"listed": listed}
        await self._async_save()

    def _offered_after(self, payload: dict[str, Any]) -> dict[str, Any]:
        """The pack the library would offer under the payload's id once it is installed."""
        imported = [p for p in self.data.packs if p["id"] != payload["id"]] + [payload]
        return next(p for p in with_bundled(self.data.bundled, imported) if p["id"] == payload["id"])

    # ------------------------------------------------------------------------ schedule

    def schedule(self) -> None:
        """(Re)start the scheduled check from the settings."""
        if self._unsub is not None:
            self._unsub()
            self._unsub = None
        if self.settings["frequency"] == "off":
            return
        hour, minute = (int(x) for x in self.settings["time"].split(":"))
        self._unsub = async_track_time_change(self.hass, self._scheduled, hour=hour, minute=minute, second=0)

    def start(self) -> None:
        """Start the scheduled check, and run a check missed while Home Assistant was down once it has started
        (#47): one was due since the last check, or none has run yet for a pack installed from GitHub."""
        self.stop()  # a second start never leaves the first one's catch-up listener behind (#190)
        self.schedule()

        @callback
        def catch_up(_hass: HomeAssistant) -> None:
            self._unsub_started = None
            due = last_due(self.settings, dt_util.now())
            if due is None:
                return
            if self.last_check is None:
                overdue = any(checked_origin((p.get("source") or {}).get("origin")) for p in self.data.packs)
            else:
                overdue = self.last_check < due.timestamp()
            if overdue:
                self.hass.async_create_background_task(self._async_scheduled_check(), "home_3d missed pack check")

        self._unsub_started = async_at_started(self.hass, catch_up)

    def stop(self) -> None:
        """Stop the scheduled check (unloading)."""
        self.kept.clear()
        if self._unsub is not None:
            self._unsub()
            self._unsub = None
        if self._unsub_started is not None:
            self._unsub_started()
            self._unsub_started = None

    @callback
    def _scheduled(self, now: datetime) -> None:
        """The time of the check: daily, weekly on the set day, monthly on the 1st."""
        frequency = self.settings["frequency"]
        if (frequency == "weekly" and now.weekday() != self.settings["weekday"]) or (
            frequency == "monthly" and now.day != 1
        ):
            return
        self.hass.async_create_background_task(self._async_scheduled_check(), "home_3d pack update check")

    async def _async_scheduled_check(self) -> None:
        try:
            await self.async_check()
        except Exception:
            _LOGGER.exception("The scheduled pack update check failed")

    # ------------------------------------------------------------------------ checking

    async def async_check(self) -> dict[str, Any]:
        """Check every pack installed from GitHub that is not pinned: a higher release of the pack at its ref is
        installed into the library (placed items follow only with auto-update on). The answer names the packs that
        were installed and the placed items auto-update updated.

        GitHub is asked without the lock (#377): an import, a removal or a roll back never waits for the network. The
        lock is taken only to apply the results, and a pack that changed meanwhile (an import, a roll back, a pin)
        keeps what it got. A rate limit (403 / 429) ends the round: the rest are not asked, and no check runs until
        the time GitHub names (or an hour). A pack whose check fails unexpectedly is logged and reported; the
        round's results are saved either way."""
        async with self._round:
            if self.backoff_until is not None and time.time() < self.backoff_until:
                _LOGGER.info("Pack update check skipped: GitHub asked to wait until %s", self.backoff_until)
                return {"installed": [], "updated": [], "backoff_until": self.backoff_until}
            todo = [
                (pack, origin)
                for pack in list(self.data.packs)
                if (origin := checked_origin((pack.get("source") or {}).get("origin"))) is not None
                and pack["id"] not in self.pinned
            ]
            found: list[_Found] = []
            lists_read = await self.index.async_listed(self._lists(), refresh=True) if todo else True
            for pack, origin in todo:
                result: dict[str, Any] = {"checked_at": time.time()}
                new: tuple[dict[str, Any], dict[str, Any]] | None = None
                try:
                    new = await self._async_check_pack(pack, origin, result, lists_read)
                except RateLimited as err:
                    _LOGGER.warning("GitHub rate limit: pack update checks wait until %s", err.retry_at)
                    result["error"] = f"{err.code}: {err.detail}"
                    self.backoff_until = err.retry_at
                    found.append((pack, result, None))
                    break
                except PackError as err:
                    _LOGGER.info("Update check of pack %s failed: %s", pack["id"], err)
                    result["error"] = f"{err.code}: {err.detail}" if err.detail else err.code
                except Exception as err:
                    _LOGGER.exception("Update check of pack %s failed unexpectedly", pack["id"])
                    result["error"] = f"unexpected: {type(err).__name__}"
                found.append((pack, result, new))
            installed = await self._async_apply_round(found)
        updated = await self.async_auto_update()
        return {"installed": installed, "updated": updated}

    async def _async_apply_round(self, found: list[_Found]) -> list[str]:
        """Apply a round's results under the lock (#377): record each check, install the releases found unless the
        pack changed meanwhile, and save; the ids installed."""
        installed: list[str] = []
        async with self._lock:
            try:
                for pack, result, new in found:
                    current = next((p for p in self.data.packs if p["id"] == pack["id"]), None)
                    if current is None:
                        # removed meanwhile: its check goes with it
                        continue
                    # an import, a roll back or a pin that came first stays: nothing found is applied over it
                    if new is not None and current is pack and pack["id"] not in self.pinned:
                        try:
                            await self._async_add([(self._with_items(new[0], []), new[1])])
                            installed.append(pack["id"])
                        except PackError as err:
                            # a full disk (#796): the next check tries it again
                            _LOGGER.warning(
                                "Release %s of pack %s not installed: %s", new[0]["release"], pack["id"], err
                            )
                            result["error"] = f"{err.code}: {err.detail}"
                        except Exception as err:
                            _LOGGER.exception("Installing release %s of pack %s failed", new[0]["release"], pack["id"])
                            result["error"] = f"unexpected: {type(err).__name__}"
                    self.checks[pack["id"]] = result
            finally:
                # the checks of packs removed since are dropped (#47); what the round found is kept either way
                self.checks = {k: v for k, v in self.checks.items() if any(p["id"] == k for p in self.data.packs)}
                self.last_check = time.time()
                await self._async_save()
        return installed

    async def _async_check_pack(
        self, pack: dict[str, Any], origin: dict[str, Any], result: dict[str, Any], lists_read: bool
    ) -> tuple[dict[str, Any], dict[str, Any]] | None:
        """Check one pack (network only, nothing is written): the newer release to install with its source, or None
        (with auto-update off it is only recorded as available). Raises PackError."""
        release = pack.get("release", 1)
        found = await self._async_latest(pack, origin, result, lists_read)
        result["latest_release"] = found["release"] if found is not None else release
        if found is None or found["release"] <= release:
            # nothing newer for this pack (a check never installs an older release)
            return None
        available = {k: found[k] for k in ("release", "commit", "url", "note") if found.get(k)}
        if not self.settings["auto_update"]:
            # updates are opt-in (#189): the check only records that one is waiting; an editor looks at what it
            # changes and installs it (nothing is downloaded here, only the pack.json or the list was read)
            result["available"] = available
            return None
        fetched = await self.async_fetch(found.get("url") or origin["url"])
        payload = fetched.payload
        if payload["id"] != pack["id"] or payload["release"] <= release:
            return None
        if "foreign_commit" in fetched.warnings:
            # the household's own list names a commit that can come from anybody (#743): the preview says so
            result["available"] = available
            _LOGGER.warning("Release %s of pack %s waits for an editor: foreign commit", payload["release"], pack["id"])
            return None
        if (held := self._held(pack, payload)) is not None:
            # a release that changes what the pack is, or takes away placed items, waits for an editor (#373)
            available.pop("note", None)
            result["available"] = {**available, "release": payload["release"], "commit": fetched.origin["commit"]}
            if note := payload.get("release_note"):
                result["available"]["note"] = note
            result["held"] = held
            _LOGGER.info("Release %s of pack %s waits for an editor: %s", payload["release"], pack["id"], held)
            return None
        self.kept.drop(fetched)
        result["latest_release"] = payload["release"]
        return payload, fetched.install_source

    async def _async_latest(
        self, pack: dict[str, Any], origin: dict[str, Any], result: dict[str, Any], lists_read: bool
    ) -> dict[str, Any] | None:
        """The latest release of a pack: "release", "commit" and "note", and the "url" to fetch it from when the pack
        list names it (#727). None: nothing new. Raises PackError."""
        where = parse_url(origin["url"])
        entry = self.index.listed(where)
        address = "/".join(address_of(where))
        # once in the list, always by the list: taken out of it, a pack must not go back to its author's branch
        by_list = entry is not None or self.checks.get(pack["id"], {}).get("listed") == address
        if by_list:
            result["listed"] = address
        if entry is not None:
            if entry["id"] != pack["id"]:
                raise PackError("id_mismatch", f"the list names {entry['id']} at this address")
            return {**{k: entry[k] for k in ("release", "commit", "url")}, "note": entry.get("release_note")}
        if self.index.names_unread(where, pack["id"]):
            raise PackError("offline", "the pack list has an entry for this pack that could not be read")
        # a pack that these very lists did not name may be checked at its branch without them; one that was never
        # looked for in them could be listed (#746)
        outside = " ".join([address, *self._lists()])
        known_outside = self.checks.get(pack["id"], {}).get("outside") == outside
        if not lists_read and (by_list or is_official(origin) or not known_outside):
            raise PackError("offline", "the pack list could not be read")
        if by_list:
            result["unlisted"] = True
            return None
        if known_outside or self.index.holds(self._lists()):
            result["outside"] = outside
        commit, pack_json = await latest_release(self.hass, origin)
        if pack_json is None:
            return None
        if pack_json["id"] != pack["id"]:
            raise PackError("not_a_pack", f"the folder now holds the pack {pack_json['id']}")
        return {"release": pack_json["release"], "commit": commit, "note": pack_json.get("release_note")}

    def _held(self, pack: dict[str, Any], payload: dict[str, Any]) -> dict[str, Any] | None:
        """Why auto-update leaves a new release of an installed pack to an editor, or None (#373): it changes the
        pack's kind or publisher, or removes items that are placed in a home."""
        if kind_of(payload) != kind_of(pack):
            return {"reason": "kind", "from": kind_of(pack), "to": kind_of(payload)}
        if payload.get("publisher") != pack.get("publisher"):
            return {"reason": "publisher", "from": pack.get("publisher"), "to": payload.get("publisher")}
        kept, placed = {item["id"] for item in payload.get("items", [])}, self._placed_of(pack["id"])
        offered = self.data.shown(pack).get("items", [])
        removed = sorted(item["id"] for item in offered if item["id"] not in kept and item["id"] in placed)
        return {"reason": "removes_placed", "items": removed} if removed else None

    async def async_choose(
        self, pack_id: str, *, add: list[str], remove: list[str], everything: bool, confirm: bool
    ) -> dict[str, Any]:
        """Change which items of an installed pack the library offers (#777), without GitHub: the whole pack is here.
        The answer is the pack as it is offered then. Raises PackError: "unknown_items", "nothing_left" (that is
        removing the pack), and, unless `confirm`, "removes_placed" for items placed in a home."""
        async with self._lock:
            pack = next((p for p in self.data.packs if p["id"] == pack_id), None)
            if is_bundled(self.data.bundled, pack_id):
                raise PackError("bundled", f"{pack_id} comes with Home 3D and stays whole")
            if pack is None or not holds_items(pack):
                raise PackError("not_found", f"{pack_id} is not an installed furniture pack")
            known = {item["id"] for item in pack["items"]}
            if unknown := sorted({*add, *remove} - known):
                raise PackError("unknown_items", ", ".join(unknown))
            here = chosen_ids(pack)
            chosen = known if everything else ((known if here is None else here) | set(add)) - set(remove)
            if not chosen & known:
                raise PackError("nothing_left", pack_id)
            if not confirm and (placed := sorted((set(remove) - chosen) & self._placed_of(pack_id))):
                raise PackError("removes_placed", ", ".join(placed))
            await self.data.async_choose(pack, None if known <= chosen else chosen)
        await self._async_after_install()
        return next(p for p in self.data.offered_packs if p["id"] == pack_id)

    def _placed_of(self, pack_id: str) -> set[str]:
        """The items of a pack that are placed in some home, by their ids."""
        prefix = f"{PACK_TYPE_PREFIX}{pack_id}:"
        placed = {type_ for home in self.data.homes.values() for type_ in placed_types(home.building)}
        return {type_.removeprefix(prefix) for type_ in placed if type_.startswith(prefix)}

    async def async_pin(self, pack_id: str, pinned: bool) -> None:
        """Pin a pack to its installed release, or unpin it (auto-update then catches up); raises PackError."""
        if self._installed(pack_id) is None:
            raise PackError("not_found", f"{pack_id} is not installed")
        if pinned:
            self.pinned.add(pack_id)
        else:
            self.pinned.discard(pack_id)
        await self._async_save()
        if not pinned:
            await self.async_auto_update()

    async def async_remove(self, pack_id: str) -> bool:
        """Remove an imported pack and forget its pin, its previous release and its last check (#164), so the same
        pack installed again starts afresh; whether a pack was removed. Removing an imported copy of a bundled pack
        brings the bundled release back, which auto-update then applies like any other new release."""
        # never in the middle of a check, which could install the pack again
        async with self._lock:
            if not await self.data.async_remove_pack(pack_id):
                return False
            if pack_id in self.pinned or pack_id in self.previous or pack_id in self.checks:
                self.pinned.discard(pack_id)
                self.previous.pop(pack_id, None)
                self.checks.pop(pack_id, None)
                await self._async_save()
        await self.async_auto_update()
        return True

    async def async_rollback(self, pack_id: str) -> dict[str, Any]:
        """Put back the release a pack had before its last update, with the placed items that had taken that update
        in every home (#164), and pin the pack to it; raises PackError. The answer names the release now installed."""
        # never in the middle of a check, which could install over the release put back (#47)
        async with self._lock:
            current = self._installed(pack_id)
            previous = self.previous.get(pack_id)
            if current is None or previous is None:
                raise PackError("no_previous", f"{pack_id} has no earlier release to go back to")
            # the copies that show the release being rolled back: of its own items, by item id (worked out once for
            # the items placed in some home) ...
            current_items = {i["id"]: i for i in current["items"]}
            took_hashes: dict[str, str] = {}

            def shows_current(item_id: str, hash_: str | None) -> bool:
                if item_id not in current_items:
                    return False
                if item_id not in took_hashes:
                    took_hashes[item_id] = recipe_copy(current, current_items[item_id])["hash"]
                return took_hashes[item_id] == hash_

            # ... and of the items that moved out of the pack since (#110), by their new type
            moved_hashes = {
                type_: (item_id, moved_copy(recipe_copy(current, current_items[item_id]), type_)["hash"])
                for type_, item_id in moved_out_of(pack_id, self.data.moves).items()
                if item_id in current_items
            }
            if previous.get("bundled"):
                # the bundled release comes back once the imported copy is gone
                await self.data.async_remove_pack(pack_id)
            else:
                payload = {k: v for k, v in previous.items() if k not in ("imported_at", "source")}
                # the household's items as they are now (#777), whatever was chosen when the update came
                payload = with_choice(payload, chosen_ids(current))
                await self.data.async_add_pack(payload, previous.get("source"))
            del self.previous[pack_id]
            self.pinned.add(pack_id)
            await self._async_save()
            restored = self._installed(pack_id)
            release = restored.get("release", 1) if restored else previous.get("release", 1)
            if restored is not None:
                installed = installed_copies([restored])
                restored_items = {i["id"]: i for i in restored["items"]}

                # on each home's plan as it is once no save runs there (#149)
                def change(building: dict[str, Any]) -> dict[str, Any] | None:
                    recipes = building.get("recipes") or {}
                    new = dict(recipes)
                    for type_, copy_ in recipes.items():
                        took = copy_["pack"] == pack_id and shows_current(copy_["item"], copy_.get("hash"))
                        if took and type_ in installed:
                            new[type_] = recipe_copy(*installed[type_])
                        moved = moved_hashes.get(type_)
                        if moved is not None and moved[1] == copy_.get("hash") and moved[0] in restored_items:
                            new[type_] = moved_copy(recipe_copy(restored, restored_items[moved[0]]), type_)
                    return {**building, "recipes": new} if new != recipes else None

                for home in list(self.data.homes.values()):
                    await home.async_update_building(change)
        return {"release": release}
