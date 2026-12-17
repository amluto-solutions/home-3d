"""The drafts AI agents prepare (#696): one per home and user, kept in `.storage` apart from the plans. A draft never
becomes a plan here: an editor opens it in the import window and imports it."""

from __future__ import annotations

from dataclasses import dataclass
import datetime as dt
import time
from typing import Any

from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.dispatcher import async_dispatcher_send
from homeassistant.helpers.storage import Store

from ..const import SIGNAL_AGENT_UPDATED, STORAGE_KEY_AGENT, STORAGE_VERSION
from ..off_loop import OFF_LOOP

# the most drafts kept of every home and user together, and of one user (one per home); a further one replaces the
# user's own draft changed longest ago, and only a user under their own limit pushes out someone else's (#698)
MAX_DRAFTS = 12
MAX_DRAFTS_PER_USER = 4
# a draft nobody changed for this long is dropped at the next start
KEEP_SECONDS = 90 * 24 * 3600
# an agent changes its draft many times in a row: written this long after the last change (and when Home Assistant
# stops)
SAVE_DELAY = 10


@dataclass(frozen=True, slots=True)
class Draft:
    """One draft. Never changed, only replaced: the store writes it in another thread."""

    home_id: str
    user_id: str
    plan: dict[str, Any]
    # no two drafts ever have the same one, so a revision also names its draft
    revision: int
    updated: float
    submitted: bool

    @property
    def when(self) -> str:
        """When it last changed, as an ISO time."""
        return dt.datetime.fromtimestamp(self.updated, dt.UTC).isoformat(timespec="seconds")


class RevisionGone(Exception):
    """The draft changed, or went, since the revision the caller names."""


def _read(stored: Any) -> Draft | None:
    """A stored draft; None when it is not one."""
    try:
        draft = Draft(
            str(stored["home_id"]),
            str(stored["user_id"]),
            stored["plan"],
            int(stored["revision"]),
            float(stored["updated"]),
            bool(stored["submitted"]),
        )
    except (KeyError, TypeError, ValueError):
        return None
    plan = draft.plan
    return draft if isinstance(plan, dict) and isinstance(plan.get("floors"), list) else None


class Drafts:
    """Every draft of this Home Assistant. It stays when the integration is reloaded, so no write gets lost."""

    def __init__(self, hass: HomeAssistant) -> None:
        self.hass = hass
        self._store: Store[dict[str, Any]] = Store(
            hass, STORAGE_VERSION, STORAGE_KEY_AGENT, private=True, atomic_writes=True, **OFF_LOOP
        )
        self._drafts: dict[tuple[str, str], Draft] = {}
        self._revision = 0
        self._loaded = False

    async def async_load(self) -> None:
        if self._loaded:
            return
        stored = await self._store.async_load() or {}
        self._loaded = True
        self._revision = stored["revision"] if isinstance(stored.get("revision"), int) else 0
        rows = stored.get("drafts")
        old = time.time() - KEEP_SECONDS
        for row in rows if isinstance(rows, list) else []:
            if (draft := _read(row)) is not None and draft.updated > old:
                self._drafts[(draft.home_id, draft.user_id)] = draft
                self._revision = max(self._revision, draft.revision)

    def _data(self) -> dict[str, Any]:
        return {"revision": self._revision, "drafts": [stored_form(draft) for draft in self._drafts.values()]}

    @callback
    def _changed(self, home_id: str) -> None:
        self._store.async_delay_save(self._data, SAVE_DELAY)
        async_dispatcher_send(self.hass, SIGNAL_AGENT_UPDATED, home_id)

    def get(self, home_id: str, user_id: str) -> Draft | None:
        """A user's own draft for a home."""
        return self._drafts.get((home_id, user_id))

    def waiting(self, home_id: str) -> Draft | None:
        """The draft an editor is shown for a home: the submitted one, else the one changed last."""
        own = [draft for draft in self._drafts.values() if draft.home_id == home_id]
        return max(own, key=lambda draft: (draft.submitted, draft.revision), default=None)

    @callback
    def put(self, home_id: str, user_id: str, plan: dict[str, Any], base: int | None) -> Draft:
        """Keep a new state of a draft. `base`: the revision it was made from, None when it replaces the draft
        whatever it is. Raises RevisionGone."""
        key = (home_id, user_id)
        if base is not None and ((now := self._drafts.get(key)) is None or now.revision != base):
            raise RevisionGone
        if key not in self._drafts:
            own = [draft for draft in self._drafts.values() if draft.user_id == user_id]
            gone = own if len(own) >= MAX_DRAFTS_PER_USER else list(self._drafts.values())
            if len(own) >= MAX_DRAFTS_PER_USER or len(self._drafts) >= MAX_DRAFTS:
                oldest = min(gone, key=lambda draft: draft.revision)
                del self._drafts[(oldest.home_id, oldest.user_id)]
                if oldest.home_id != home_id:
                    async_dispatcher_send(self.hass, SIGNAL_AGENT_UPDATED, oldest.home_id)
        self._revision += 1
        draft = Draft(home_id, user_id, plan, self._revision, time.time(), False)
        self._drafts[key] = draft
        self._changed(home_id)
        return draft

    @callback
    def submit(self, draft: Draft) -> Draft:
        """Mark a draft as ready. Raises RevisionGone when it is not the current one any more."""
        key = (draft.home_id, draft.user_id)
        if self._drafts.get(key) is not draft:
            raise RevisionGone
        if draft.submitted:
            return draft
        self._revision += 1
        ready = Draft(draft.home_id, draft.user_id, draft.plan, self._revision, time.time(), True)
        self._drafts[key] = ready
        self._changed(draft.home_id)
        return ready

    @callback
    def clear(self, draft: Draft) -> None:
        if self._drafts.get((draft.home_id, draft.user_id)) is draft:
            del self._drafts[(draft.home_id, draft.user_id)]
            self._changed(draft.home_id)

    @callback
    def keep_homes(self, home_ids: set[str]) -> None:
        """Drop the drafts of homes that are gone."""
        for draft in [d for d in self._drafts.values() if d.home_id not in home_ids]:
            self.clear(draft)

    async def async_remove(self) -> None:
        """Forget every draft, with the file (the integration is removed)."""
        self._drafts.clear()
        await self._store.async_remove()


def stored_form(draft: Draft) -> dict[str, Any]:
    """A draft as it is stored (the plan itself, not a copy of it)."""
    return {
        "home_id": draft.home_id,
        "user_id": draft.user_id,
        "plan": draft.plan,
        "revision": draft.revision,
        "updated": draft.updated,
        "submitted": draft.submitted,
    }
