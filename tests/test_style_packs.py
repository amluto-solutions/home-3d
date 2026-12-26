"""Style packs (#783): looks of the 3D view as a pack folder, checked, installed, listed, updated and removed like a
furniture pack; every page gets the installed styles."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any
from unittest.mock import patch

from homeassistant.core import HomeAssistant
from homeassistant.setup import async_setup_component
import pytest
from pytest_homeassistant_custom_component.common import MockConfigEntry, flush_store
from pytest_homeassistant_custom_component.test_util.aiohttp import AiohttpClientMocker

from custom_components.home_3d import packs
from custom_components.home_3d.const import DOMAIN
from custom_components.home_3d.pack_index import read_index

FIXTURES = Path(__file__).parent / "fixtures"
PACK_JSON = {
    "format": "home3d-pack",
    "version": 2,
    "kind": "style",
    "id": "acme.looks",
    "name": "Acme looks",
    "publisher": "Acme",
    "licence": "MIT",
}
PALETTE = {"line": "#2f6f8f", "dark": "#10222c", "light": "#dfeaf0", "hue": 0.2, "lift": 0.1, "contrast": 2.5}
HARBOUR = {
    "id": "harbour",
    "name": {"en": "Harbour", "de": "Hafen"},
    "base": "neon",
    "palette": PALETTE,
    "bg": ["#04090c", "#0b1a22"],
}
LAMPLIGHT = {"id": "lamplight", "name": {"en": "Lamplight"}, "base": "day", "natural": True, "floors": 1, "dim": 0.6}


def _folder(*styles: dict, pack: dict | None = None, **extra: str) -> dict[str, str]:
    listed = list(styles) or [HARBOUR, LAMPLIGHT]
    return {
        "pack.json": json.dumps({**PACK_JSON, **(pack or {})}),
        "styles.json": json.dumps({"styles": listed}),
    } | extra


def test_a_style_pack_folder_checks_like_a_pack() -> None:
    pack = packs.verify_folder(_folder(README="Hello"))
    assert pack["kind"] == "style" and pack["items"] == [] and pack["release"] == 1
    # as written: nothing is filled in, so a style looks the same in every version
    assert pack["styles"] == [HARBOUR, LAMPLIGHT]
    # a backup carries the files and checks them again on restore
    assert packs.verify_source(packs.source_of_folder(_folder()))["styles"] == pack["styles"]
    assert packs.styles_of([pack]) == [{"id": "acme.looks", "name": "Acme looks", "styles": pack["styles"]}]
    changed = packs.verify_folder(_folder({**HARBOUR, "sun": 0.2}))
    assert packs.pack_hash(changed) != packs.pack_hash(pack)


@pytest.mark.parametrize(
    ("files", "code"),
    [
        ({"pack.json": json.dumps(PACK_JSON)}, "invalid_content"),
        (_folder(**{"chair.json": "{}"}), "not_data"),
        (_folder(pack={"language": "de"}), "invalid_content"),
        (_folder({**HARBOUR, "css": "x"}), "invalid_content"),
        (_folder({**HARBOUR, "base": "glass"}), "needs_update"),
        (_folder({**HARBOUR, "sun": 0.8}), "invalid_content"),
        (_folder({**HARBOUR, "natural": True}), "invalid_content"),
        (_folder(HARBOUR, HARBOUR), "invalid_content"),
        (_folder(*({**HARBOUR, "id": f"s{n}"} for n in range(41))), "too_many_items"),
        (_folder({**HARBOUR, "name": {"en": "Cozy evening"}}), "style_name_taken"),
        (_folder({**HARBOUR, "id": "neon"}), "style_name_taken"),
        (_folder({**HARBOUR, "name": {"en": "Home 3D night"}}), "reserved_id"),
        (_folder({**HARBOUR, "name": {"en": "www.example.org"}}), "not_data"),
        (_folder({**HARBOUR, "palette": {**PALETTE, "line": "#10222c", "light": "#12242e"}}), "style_contrast"),
        (_folder({**HARBOUR, "bg": ["#2f6f8f", "#0b1a22"]}), "style_contrast"),
    ],
)
def test_a_bad_style_pack_is_refused(files: dict[str, str], code: str) -> None:
    with pytest.raises(packs.PackError) as err:
        packs.verify_folder(files)
    assert err.value.code == code


def test_the_id_of_a_pack_and_a_style_fit_where_a_plan_keeps_them() -> None:
    """A plan of any version holds 64 characters: "<pack id>/<style id>@realistic" has at most that many."""
    assert packs.MAX_STYLE_REF + len("@realistic") == 64 and packs.MAX_STYLE_REF + len("@blueprint") == 64
    fits = f"{'a' * 30}.{'b' * 15}"
    assert len(f"{fits}/harbour") == packs.MAX_STYLE_REF
    assert packs.verify_folder(_folder(HARBOUR, pack={"id": fits}))["id"] == fits
    with pytest.raises(packs.PackError, match="more than 54 characters"):
        packs.verify_folder(_folder(HARBOUR, pack={"id": f"{fits}b"}))


def test_a_message_says_which_style_and_what_to_change() -> None:
    with pytest.raises(packs.PackError, match=r'styles.json: "harbour": line has a contrast of 1.\d\d, at least 1.5'):
        packs.verify_folder(_folder({**HARBOUR, "palette": {**PALETTE, "line": "#10222c", "light": "#12242e"}}))


def test_the_worst_styles_of_the_sign_test_pass_the_rules() -> None:
    """S5: frontend/src/viewer/style-signs.test.ts draws warnings and locks in them, so they must be styles a pack can
    really have."""
    worst = json.loads((FIXTURES / "style_packs" / "worst.json").read_text(encoding="utf-8"))["styles"]
    assert packs.verify_folder(_folder(*worst))["styles"] == worst


def test_only_home_3ds_own_packs_name_a_style_like_one_of_its_own() -> None:
    cozy = {**HARBOUR, "id": "cozy", "name": {"en": "Cozy"}}
    ours = packs.verify_folder(_folder(cozy, pack={"id": "amluto.style-x"}))
    assert ours["styles"][0]["id"] == "cozy"
    # and such an id comes from Home 3D's own account only
    with pytest.raises(packs.PackError) as err:
        packs.official_only(ours, None)
    assert err.value.code == "reserved_id"
    # a pack that is here already is not refused for a name that a later version takes
    source = packs.source_of_folder(_folder(cozy))
    assert packs.verify_folder(source["files"], stored=True)["styles"][0]["id"] == "cozy"


@pytest.mark.parametrize("style", [HARBOUR, {**HARBOUR, "id": "cozy", "name": {"en": "Cozy"}}])
async def test_only_our_account_may_send_a_style_pack_with_our_prefix(
    hass: HomeAssistant, hass_ws_client, aioclient_mock: AiohttpClientMocker, style: dict[str, Any]
) -> None:
    """The prefix lets a pack name a style like a built-in one, so it must not come from a folder, a link or a backup of
    somebody else."""
    client = await _client(hass, hass_ws_client)
    files = _folder(style, pack={"id": "amluto.x", "publisher": "Acme"})
    answer = await _call(client, type="home_3d/packs/import", files=files, confirm=True)
    assert answer["error"]["code"] == "reserved_id", answer
    _github(aioclient_mock, files)
    answer = await _call(client, type="home_3d/packs/preview_url", url=URL)
    assert answer["error"]["code"] == "reserved_id", answer
    answer = await _call(client, type="home_3d/packs/install_url", url=URL, confirm=True)
    assert answer["error"]["code"] == "reserved_id", answer
    wanted = {"url": URL, "commit": SHA, "pack_id": "amluto.x", "confirmed": ["foreign_commit", "looks_like_ours"]}
    answer = await _call(client, type="home_3d/packs/install_many", packs=[wanted])
    assert answer["result"]["results"][0]["error"]["code"] == "reserved_id", answer
    assert not hass.data[DOMAIN].pack_styles


async def _client(hass: HomeAssistant, hass_ws_client, token: str | None = None):
    if DOMAIN not in hass.data:
        await async_setup_component(hass, "http", {})
        entry = MockConfigEntry(domain=DOMAIN, data={})
        entry.add_to_hass(hass)
        assert await hass.config_entries.async_setup(entry.entry_id)
        await hass.async_block_till_done()
    return await hass_ws_client(hass, token) if token else await hass_ws_client(hass)


async def _call(client, **msg) -> dict[str, Any]:
    await client.send_json_auto_id(msg)
    return await client.receive_json()


async def test_every_page_gets_the_styles_and_hears_of_a_change(
    hass: HomeAssistant, hass_ws_client, hass_read_only_access_token: str
) -> None:
    client = await _client(hass, hass_ws_client)
    # a wall tablet: it may not edit, and it shows the styles too
    tablet = await _client(hass, hass_ws_client, hass_read_only_access_token)
    assert (await _call(tablet, type="home_3d/building/get"))["result"]["pack_styles"] == []
    assert (await _call(tablet, type="home_3d/building/subscribe"))["success"]
    first = (await tablet.receive_json())["event"]
    assert "pack_styles" not in first

    imported = await _call(client, type="home_3d/packs/import", files=_folder())
    assert imported["result"] | {"items": 0} == {
        **{key: PACK_JSON[key] for key in ("id", "name", "publisher", "licence", "kind")},
        "items": 0,
        "styles": 2,
    }
    event = (await tablet.receive_json())["event"]
    assert event["revision"] == first["revision"], "the plan did not change"
    assert event["pack_styles"] == [{"id": "acme.looks", "name": "Acme looks", "styles": [HARBOUR, LAMPLIGHT]}]
    assert (await _call(tablet, type="home_3d/building/get"))["result"]["pack_styles"] == event["pack_styles"]
    # the library lists it without furniture
    listed = {p["id"]: p for p in (await _call(client, type="home_3d/packs/list"))["result"]["packs"]}
    assert listed["acme.looks"]["kind"] == "style" and listed["acme.looks"]["items"] == []
    assert len(listed["acme.looks"]["styles"]) == 2

    # a pack of furniture says nothing to the pages
    chair = {
        **{"id": "chair", "name": {"en": "Chair"}, "size": [1, 1, 1]},
        "parts": [{"shape": "box", "x": 0, "z": 0, "w": 1, "d": 1, "y": 0, "h": 1, "color": "wood"}],
    }
    head = {key: value for key, value in PACK_JSON.items() if key != "kind"} | {"id": "acme.chairs"}
    files = {"pack.json": json.dumps(head), "chair.json": json.dumps(chair)}
    assert (await _call(client, type="home_3d/packs/import", files=files))["success"]
    assert (await _call(client, type="home_3d/packs/remove", pack_id="acme.looks"))["success"]
    assert (await tablet.receive_json())["event"]["pack_styles"] == []


async def test_a_style_pack_goes_through_a_backup_and_a_restart(hass: HomeAssistant, hass_ws_client) -> None:
    client = await _client(hass, hass_ws_client)
    assert (await _call(client, type="home_3d/packs/import", files=_folder()))["success"]
    backup = (await _call(client, type="home_3d/backup/export"))["result"]
    assert (await _call(client, type="home_3d/packs/remove", pack_id="acme.looks"))["success"]
    restored = await _call(client, type="home_3d/backup/import", building=backup["building"], packs=backup["packs"])
    assert restored["success"] and restored["result"]["skipped"] == [], restored
    got = (await _call(client, type="home_3d/building/get"))["result"]
    assert got["pack_styles"][0]["styles"] == [HARBOUR, LAMPLIGHT]

    data = hass.data[DOMAIN]
    [entry] = hass.config_entries.async_entries(DOMAIN)
    await flush_store(data._pack_store)
    assert await hass.config_entries.async_reload(entry.entry_id)
    await hass.async_block_till_done()
    got = (await _call(client, type="home_3d/building/get"))["result"]
    assert got["pack_styles"][0]["styles"] == [HARBOUR, LAMPLIGHT]


SHA = "a" * 40
URL = f"https://github.com/acme/packs/tree/{SHA}/looks"


def _github(mock: AiohttpClientMocker, files: dict[str, str]) -> None:
    api, raw = "https://api.github.com/repos/acme/packs", f"https://raw.githubusercontent.com/acme/packs/{SHA}"
    tree = [{"path": f"looks/{path}", "type": "blob", "size": len(text.encode())} for path, text in files.items()]
    mock.get(f"{api}/git/trees/{SHA}", json={"sha": SHA, "tree": tree, "truncated": False})
    mock.get(f"{api}/compare/HEAD...{SHA}", json={"status": "behind"})
    for path, text in files.items():
        mock.get(f"{raw}/looks/{path}", text=text)


async def test_a_preview_shows_the_styles_and_what_an_update_does_to_them(
    hass: HomeAssistant, hass_ws_client, aioclient_mock: AiohttpClientMocker
) -> None:
    client = await _client(hass, hass_ws_client)
    old = {**HARBOUR, "sun": 0.1}
    gone = {**LAMPLIGHT, "id": "gone"}
    assert (await _call(client, type="home_3d/packs/import", files=_folder(old, gone)))["success"]
    _github(aioclient_mock, _folder(pack={"release": 2}))
    preview = (await _call(client, type="home_3d/packs/preview_url", url=URL))["result"]
    assert preview["pack"]["kind"] == "style" and preview["pack"]["styles"] == 2
    changes = {key: [s["id"] for s in value] for key, value in preview["changes"].items() if isinstance(value, list)}
    assert changes == {"added": ["lamplight"], "changed": ["harbour"], "removed": ["gone"]}
    # whole, so that the page can draw them
    assert preview["styles"] == [HARBOUR, LAMPLIGHT]
    # some of a style pack: it stays whole
    wanted = {
        "url": URL,
        "commit": SHA,
        "pack_id": "acme.looks",
        "confirmed": preview["warnings"],
        "items": ["harbour"],
    }
    answer = await _call(client, type="home_3d/packs/install_many", packs=[wanted])
    assert answer["result"]["results"][0]["ok"], answer
    assert len(hass.data[DOMAIN].pack_styles[0]["styles"]) == 2


def test_the_list_shows_whole_styles_and_leaves_out_a_bad_one() -> None:
    entry = {
        **{"id": "acme.looks", "name": "Acme looks", "description": "Two looks.", "publisher": "Acme"},
        **{"licence": "MIT", "release": 1, "url": "https://github.com/acme/packs/tree/main/looks"},
        **{"source": "community", "kind": "style", "items": 0, "styles": 2, "categories": {}, "thumbnail": None},
        "previews": [HARBOUR, {**LAMPLIGHT, "sun": 9}],
    }
    del entry["thumbnail"]
    [read] = read_index(json.dumps({"format": "home3d-pack-index", "version": 1, "packs": [entry]}).encode())
    assert read["kind"] == "style" and read["styles"] == 2 and read["previews"] == [HARBOUR]


def test_a_check_of_a_new_style_never_runs_on_furniture() -> None:
    chairs = {"pack.json": json.dumps({k: v for k, v in PACK_JSON.items() if k != "kind"}), "styles.json": "{}"}
    with patch.object(packs, "verify_styles", side_effect=AssertionError("checked")), pytest.raises(packs.PackError):
        packs.verify_folder(chairs)
