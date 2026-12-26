"""Add several packs with one preview and one tap (#724): a set from the pack list, or the packs of an install link
(#725).

The page previews every pack by itself (`packs/preview_url`) and an editor ticks the ones to add. This command then
installs exactly those, at the commits that were shown. It says for each pack whether it worked: one that fails does
not stop the others.
"""

from __future__ import annotations

import logging
from typing import Any

from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant
import voluptuous as vol

from .const import DATA_PACK_UPDATES
from .pack_fetch import FetchedPack
from .pack_github import RateLimited, parse_url
from .pack_updates import PackUpdates
from .packs import ITEM_IDS, PackError, chosen_only, content_of

_LOGGER = logging.getLogger(__name__)

# the packs of one preview: a set or an install link
MAX_ADDED = 20

ADDED_SCHEMA = vol.Schema(
    {
        vol.Required("url"): vol.All(str, vol.Length(min=1, max=500)),
        # what the preview showed: installed only as this pack at this commit
        vol.Required("commit"): vol.All(str, vol.Match(r"^[0-9a-f]{40}\Z")),
        vol.Required("pack_id"): vol.All(str, vol.Match(r"^[a-z0-9._-]{3,61}\Z")),
        # the warnings the editor saw next to this pack when ticking it; any other question stops it
        vol.Optional("confirmed", default=[]): vol.All([vol.All(str, vol.Length(max=40))], vol.Length(max=10)),
        # only these items of it (#777), next to those that are here; without the field the whole pack
        vol.Optional("items"): ITEM_IDS,
    }
)


def error_of(err: PackError) -> dict[str, Any]:
    """A refusal as the page words it. GitHub's rate limit has a code of its own, with the time to ask again as its
    text: the page then asks for nothing more."""
    if isinstance(err, RateLimited):
        return {"code": "rate_limited", "message": str(int(err.retry_at))}
    return {"code": err.code, "message": err.detail or err.code}


def summary_of(payload: dict[str, Any]) -> dict[str, Any]:
    """What an answer says of an installed pack: how many items it has here, and of how many when that is not all
    (#777); of a language pack (#196) its language and how many texts it has, of a style pack (#783) how many styles."""
    payload = chosen_only(payload)
    fields = {k: payload[k] for k in ("id", "name", "publisher", "licence")}
    total = {"total": payload["total"]} if "total" in payload else {}
    return {**fields, "items": len(payload["items"]), **total, **content_of(payload)}


async def _async_fetched(
    updates: PackUpdates, wanted: dict[str, Any], limited: RateLimited | None
) -> FetchedPack | PackError:
    """One wanted pack; once GitHub refused (`limited`), only what a preview kept."""
    try:
        if limited is not None and updates.kept.get(parse_url(wanted["url"]).url, wanted["commit"]) is None:
            raise limited
        pack = await updates.async_fetch(wanted["url"], commit=wanted["commit"])
        if pack.payload["id"] != wanted["pack_id"]:
            raise PackError("id_mismatch", f"{wanted['pack_id']} was shown, the URL holds {pack.payload['id']}")
    except PackError as err:
        return err
    except Exception as err:
        # whatever is wrong with one pack, the others are installed
        _LOGGER.exception("Pack %s could not be fetched", wanted["pack_id"])
        return PackError("other", type(err).__name__)
    return pack


@websocket_api.websocket_command(
    {
        vol.Required("type"): "home_3d/packs/install_many",
        vol.Required("packs"): vol.All([ADDED_SCHEMA], vol.Length(min=1, max=MAX_ADDED)),
        # more requests are coming, and packs/write after the last one (#796): the file is written once for all
        vol.Optional("later", default=False): bool,
    }
)
@websocket_api.async_response
async def ws_packs_install_many(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> None:
    """Install the ticked packs of a preview; the answer has a result for each, in the same order."""
    updates: PackUpdates | None = hass.data.get(DATA_PACK_UPDATES)
    if updates is None:
        connection.send_error(msg["id"], "not_loaded", "Home 3D is not set up")
        return
    answers: list[Any] = []
    for wanted in msg["packs"]:
        limited = next((answer for answer in answers if isinstance(answer, RateLimited)), None)
        answers.append(await _async_fetched(updates, wanted, limited))
    fetched = [
        (index, pack, (pack, set(wanted["confirmed"]), wanted.get("items")))
        for index, (pack, wanted) in enumerate(zip(answers, msg["packs"], strict=True))
        if isinstance(pack, FetchedPack)
    ]
    installed = await updates.async_install_many([asked for _index, _pack, asked in fetched], later=msg["later"])
    for (index, pack, _asked), answer in zip(fetched, installed, strict=True):
        answers[index] = answer
        if not isinstance(answer, PackError):
            updates.kept.drop(pack)
    results: list[dict[str, Any]] = []
    for wanted, answer in zip(msg["packs"], answers, strict=True):
        if isinstance(answer, PackError):
            results.append({"pack_id": wanted["pack_id"], "ok": False, "error": error_of(answer)})
        else:
            results.append({"pack_id": wanted["pack_id"], "ok": True, "pack": summary_of(answer)})
    added = ", ".join(r["pack_id"] for r in results if r["ok"])
    _LOGGER.info("%s (%s) added packs: %s", connection.user.name or "unknown user", connection.user.id, added or "none")
    connection.send_result(msg["id"], {"results": results})


@websocket_api.websocket_command(
    {
        vol.Required("type"): "home_3d/packs/write",
        vol.Required("packs"): vol.All([vol.All(str, vol.Length(max=64))], vol.Length(min=1, max=100)),
    }
)
@websocket_api.async_response
async def ws_packs_write(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """After several install_many with `later` (#796): write their packs now. The answer names those of `packs` that
    are not here (`missing`), with the reason: the disk was full, now or when a part of them was written before."""
    updates: PackUpdates | None = hass.data.get(DATA_PACK_UPDATES)
    if updates is None:
        connection.send_error(msg["id"], "not_loaded", "Home 3D is not set up")
        return
    await updates.async_written()
    here = {pack["id"] for pack in updates.data.packs}
    missing = [pack_id for pack_id in msg["packs"] if pack_id not in here]
    why = {"error": error_of(updates.write_error or PackError("other", "not installed"))} if missing else {}
    connection.send_result(msg["id"], {"missing": missing, **why})


@websocket_api.websocket_command(
    {
        vol.Required("type"): "home_3d/packs/choose",
        vol.Required("pack_id"): vol.All(str, vol.Length(max=64)),
        vol.Optional("add"): ITEM_IDS,
        vol.Optional("remove"): ITEM_IDS,
        vol.Optional("all", default=False): bool,
        # items placed in a home leave the library too: an editor was asked
        vol.Optional("confirm", default=False): bool,
    }
)
@websocket_api.async_response
async def ws_packs_choose(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """Add items of an installed pack to the library, take some out, or add them all (#777). Nothing is fetched: the
    whole pack is kept, whatever the library shows of it."""
    updates: PackUpdates | None = hass.data.get(DATA_PACK_UPDATES)
    if updates is None:
        connection.send_error(msg["id"], "not_loaded", "Home 3D is not set up")
        return
    try:
        pack = await updates.async_choose(
            msg["pack_id"],
            add=msg.get("add", []),
            remove=msg.get("remove", []),
            everything=msg["all"],
            confirm=msg["confirm"],
        )
    except PackError as err:
        connection.send_error(msg["id"], **error_of(err))
        return
    connection.send_result(msg["id"], summary_of(pack))


# all of them are for editors only (websocket.py wraps them)
COMMANDS = (ws_packs_install_many, ws_packs_write, ws_packs_choose)
