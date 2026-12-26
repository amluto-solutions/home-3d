"""The gaps the security review found in the pack checks (#720): each rule here is for packs that come in now (an
import, an install, an update). What is kept already (installed packs, their earlier releases, the plans' copies, a
backup) still loads as before.

GitHub is mocked (aioclient_mock): no test reaches the network.
"""

from __future__ import annotations

import json
import time

import aiohttp
from homeassistant.core import HomeAssistant
from homeassistant.setup import async_setup_component
from pack_source import PACKS
import pytest
from pytest_homeassistant_custom_component.common import MockConfigEntry
from pytest_homeassistant_custom_component.test_util.aiohttp import AiohttpClientMocker

from custom_components.home_3d import pack_github, packs, recipes
from custom_components.home_3d.const import DOMAIN, STORAGE_KEY_PACK_UPDATES, STORAGE_KEY_PACKS
from custom_components.home_3d.pack_index import checked_setting, index_url, read_index
from custom_components.home_3d.packs import PackError, looks_like_us
from tests.all_packs import every_pack

PART = {"shape": "box", "x": 0, "z": 0, "w": 1, "d": 1, "y": 0, "h": 0.55, "color": "fabric"}
CHAIR = {"id": "chair", "name": {"en": "Chair"}, "size": [0.8, 0.8, 0.75], "parts": [PART]}
OFFICIAL = "amluto-solutions"


@pytest.fixture(autouse=True)
def _nothing_asked_yet() -> None:
    """The commits found on our main branch are remembered for as long as Home Assistant runs."""
    pack_github._ON_MAIN.clear()


def _pack(pack_id: str = "acme.chairs", **extra) -> dict:
    return {
        "format": "home3d-pack",
        "version": 2,
        "id": pack_id,
        "name": "Chairs",
        "publisher": "Acme",
        "licence": "MIT",
        "release": 1,
        **extra,
    }


def _files(item: dict | None = None, **pack) -> dict[str, str]:
    return {"pack.json": json.dumps(_pack(**pack)), "chair.json": json.dumps(item or CHAIR)}


def _texts(strings: dict[str, str], **pack) -> dict[str, str]:
    head = _pack(**{"pack_id": "acme.lang-uk", "language": "uk", **pack}, kind="language")
    return {"pack.json": json.dumps(head), "strings.json": json.dumps(strings)}


def _code(files: dict[str, str], **how) -> str | None:
    """The code a pack folder is refused with, None when it checks."""
    try:
        packs.verify_folder(files, **how)
    except PackError as err:
        # the answer of a refused import is sent as JSON: its text is always whole
        err.detail.encode()
        return err.code
    return None


def _kit(kit_id: str, parts: int) -> dict:
    return {**CHAIR, "kit": {"id": kit_id, "params": {}}, "parts": [PART] * parts}


# ---------------------------------------------------------------------------- H3: half a character


@pytest.mark.parametrize("stored", [False, True])
def test_a_text_with_half_a_character_is_refused(stored: bool) -> None:
    """json.dumps writes "\\ud800" as an escape: the file is fine, the text in it is not. Such a pack could never be
    saved, so there is none to go on loading: a backup is refused too."""
    half = "Chair \ud800"
    for files in (
        _files({**CHAIR, "name": {"en": half}}),
        _files({**CHAIR, "tags": [half]}),
        _files({**CHAIR, "kit": {"id": "stairs", "params": {half: 1}}}),
        _files(name=half),
        _files(description=half),
        _texts({"view": half}),
        _texts({half: "Vue"}),
    ):
        assert _code(files, stored=stored) == "invalid_content", files
    # a whole one (two halves in the file) is a character like any other
    whole = _files({**CHAIR, "name": {"en": "Chair \U0001fa91"}})
    assert "\\ud83e" in whole["chair.json"] and _code(whole, stored=stored) is None


@pytest.mark.parametrize("stored", [False, True])
def test_a_file_with_half_a_character_is_refused(stored: bool) -> None:
    """The half character stands in the file itself, not as an escape (#753): JSON around the files can bring one."""
    for files in (
        {**_files(), "chair.json": json.dumps({**CHAIR, "name": {"en": "Chair \ud800"}}, ensure_ascii=False)},
        {**_files(), "pack.json": _files()["pack.json"] + "\udfff"},
        {**_texts({"view": "Vue"}), "strings.json": '{"view": "\ud800"}'},
    ):
        assert _code(files, stored=stored) == "invalid_content", files
        with pytest.raises(PackError):
            packs.source_of_folder(files)
        with pytest.raises(PackError):
            packs.files_hash(files)


def test_an_old_pack_file_with_half_a_character_is_refused() -> None:
    old = {"format": "fp3dpack", "version": 1, "id": "old", "name": "Old", "publisher": "Acme", "items": [CHAIR]}
    assert packs.verify_pack(json.dumps(old))["id"] == "old"
    with pytest.raises(PackError):
        packs.verify_pack(json.dumps({**old, "name": "\udfff"}))


# ---------------------------------------------------------------------------- H4: one bad entry of the index


def _entry(pack_id: str = "acme.chairs", **extra) -> dict:
    return {
        "id": pack_id,
        "name": "Chairs",
        "publisher": "Acme",
        "licence": "MIT",
        "release": 1,
        "url": f"https://github.com/acme/packs/tree/main/{pack_id}",
        **extra,
    }


def test_one_bad_entry_does_not_take_the_index_away() -> None:
    huge = json.loads(json.dumps(CHAIR))
    huge["size"][0] = 10**400
    entries = [
        _entry("acme.url", url="https://[x"),
        _entry("acme.port", url="https://github.com:9999999/acme/packs"),
        _entry("acme.half", name="\ud800"),
        _entry("acme.turned", publisher="Acme \u202egro.live"),
        _entry("acme.huge", previews=[huge, CHAIR]),
        _entry("acme.good"),
    ]
    body = json.dumps({"format": "home3d-pack-index", "version": 1, "packs": entries}).encode()
    found = read_index(body)
    assert [p["id"] for p in found] == ["acme.huge", "acme.good"]
    # only the preview that can not be read is left out
    assert [p["id"] for p in found[0]["previews"]] == ["chair"]


def test_a_malformed_address_is_a_bad_url() -> None:
    for bad in ("https://[x", "https://[::1", "https://github.com:abc/a/b/blob/main/index.json"):
        for read in (pack_github.parse_url, index_url):
            with pytest.raises(PackError) as err:
                read(bad)
            assert err.value.code == "bad_url", bad
    import voluptuous as vol

    with pytest.raises(vol.Invalid):
        checked_setting("https://[x")


def test_a_huge_number_is_a_pack_error() -> None:
    assert _code(_files({**CHAIR, "size": [10**400, 1, 1]})) == "invalid_content"


# ---------------------------------------------------------------------------- H5: the limit of a kit item


def test_only_a_known_kit_lifts_the_limit_of_parts() -> None:
    for kit in packs.KIT_IDS:
        assert _code(_files(_kit(kit, packs.MAX_KIT_PARTS))) is None
    # maybe a kit of a newer Home 3D: the answer says to update
    assert _code(_files(_kit("anything", 61))) == "needs_update"
    assert _code(_files(_kit("anything", 1))) == "needs_update"
    with pytest.raises(PackError):
        packs.verify_item(_kit("anything", 61), custom=True)


# ---------------------------------------------------------------------------- H8: look-alikes of our name


@pytest.mark.parametrize(
    "publisher",
    [
        "Amluto Solutions Ltd",
        "Amluto\u200bSolutions",
        "Amlut\u043e Solutions",  # a Cyrillic "o"
        "\uff21\uff4d\uff4c\uff55\uff54\uff4f",  # full-width letters
        "\u0410\u041c\u029f\u03c5\u03c4\u03bf",  # Cyrillic, small capital and Greek letters
        "\u00c0mluto",
        "AmIuto",  # a capital i
        "Am1ut0",
        "Arnluto",
        "The Amluto team",
        "Home 3D",
        "H0me-3D",
        "Home Assistant",
        "Official",
    ],
)
def test_a_look_alike_of_our_name_is_refused(publisher: str) -> None:
    pack = _pack(publisher=publisher)
    with pytest.raises(PackError) as err:
        packs.official_only(pack, None)
    assert err.value.code == "reserved_id"
    assert packs.official_only(pack, {"type": "github", "owner": OFFICIAL}) is pack


def test_a_look_alike_of_our_id_is_refused_and_others_are_not() -> None:
    for pack_id in ("amluto-uk.chairs", "am1uto.chairs", "home3d.chairs", "home_3d.chairs"):
        with pytest.raises(PackError):
            packs.official_only(_pack(pack_id), None)
    for publisher in (
        "Acme",
        "Bob's Home",
        "3D Home Designs",
        "Official Bob",
        "Möbel Müller",
        "\u5bb6\u5177\u793e",
        "Lutetia",
    ):
        pack = _pack("home.furniture", publisher=publisher)
        assert packs.official_only(pack, None) is pack, publisher


# ---------------------------------------------------------------------------- H9: characters nobody sees


@pytest.mark.parametrize(
    "hidden", ["\u202e", "\u2066", "\u200b", "\u200e", "\ufeff", "\u2060", "\x07", "\n", "\x9f", "\ue000", "\u3164"]
)
def test_a_character_nobody_sees_is_refused(hidden: str) -> None:
    text = f"Chair{hidden}s"
    for files in (
        _files({**CHAIR, "name": {"en": text}}),
        _files({**CHAIR, "tags": [text]}),
        _files({**CHAIR, "kit": {"id": "stairs", "params": {"a": [text]}}}),
        _files(name=text),
        _files(publisher=text),
        _files(release_note=text),
    ):
        assert _code(files) == "invalid_content", files
        # a pack that has it already still loads
        assert hidden == "\n" or _code(files, stored=True) is None


def test_joiners_and_emoji_are_fine_where_they_belong() -> None:
    for text in (
        "\u0645\u06cc\u200c\u062e\u0648\u0627\u0647\u0645",  # Persian, a non-joiner between letters
        "\u0915\u094d\u200d\u0937",  # Hindi, a joiner after a sign
        "\U0001f468\u200d\U0001f469\u200d\U0001f467",  # a family
        "\U0001f3f3\ufe0f\u200d\U0001f308",  # a flag of two signs
        "\U0001f3f4\U000e0067\U000e0062\U000e0065\U000e006e\U000e0067\U000e007f",  # the flag of England
        "Möbel 家具 \u05db\u05d9\u05e1\u05d0",
    ):
        assert _code(_files({**CHAIR, "name": {"en": text}})) is None, text
    for text in ("Ch\u200dair", "\u200dChair", "Chair\u200c", "a \U000e0067"):
        assert _code(_files({**CHAIR, "name": {"en": text}})) == "invalid_content", ascii(text)


def test_lines_and_direction_marks_are_fine_in_longer_texts() -> None:
    assert _code(_files(description="Chairs\nand stools")) is None
    texts = {"view": "Two\nlines", "editor": "\u05e2\u05d5\u05e8\u05da\u200f (3D)", "floor": "Ge\u00adschoss"}
    assert _code(_texts(texts)) is None
    assert _code(_texts({"view": "Vue \u202eD3"})) == "invalid_content"
    assert _code(_texts({"view\n": "Vue"})) == "invalid_content"


# ---------------------------------------------------------------------------- H14: small ones


def test_a_colour_ends_where_it_ends() -> None:
    assert _code(_files({**CHAIR, "parts": [{**PART, "color": "#aabbcc"}]})) is None
    assert _code(_files({**CHAIR, "parts": [{**PART, "color": "#aabbcc\n"}]})) == "invalid_content"
    assert _code(_files({**CHAIR, "colors": {"body": "#aabbcc\n"}})) == "invalid_content"


def test_a_plan_symbol_says_where_it_is() -> None:
    whole = [
        {"shape": "rect", "x": 0, "z": 0, "w": 1, "d": 1},
        {"shape": "circle", "x": 0, "z": 0, "r": 0.5},
        {"shape": "line", "x1": 0, "z1": 0, "x2": 0.5, "z2": 0.5},
    ]
    assert _code(_files({**CHAIR, "symbol": whole})) is None
    for shape in whole:
        for field in set(shape) - {"shape"}:
            bad = {k: v for k, v in shape.items() if k != field}
            assert _code(_files({**CHAIR, "symbol": [bad]})) == "invalid_content", bad


# ---------------------------------------------------------------------------- what is kept already


# an item that breaks three new rules, as a pack of an older Home 3D may hold it
OLD_ITEM = {
    **_kit("anything", 61),
    "name": {"en": "Chair\u200b"},
    "symbol": [{"shape": "rect"}],
    "colors": {"body": "#aabbcc\n"},
}


def _our_languages() -> list[dict]:
    return [*packs.load_languages(), *packs.load_languages(PACKS)]


def test_every_pack_of_ours_meets_the_new_rules() -> None:
    furniture = every_pack()
    languages = _our_languages()
    assert (len(packs.load_bundled()), len(furniture), len(languages)) == (9, 22, 18)
    for pack in furniture:
        for item in pack["items"]:
            packs._new_item(item["id"], item)
    for pack in furniture + languages:
        assert packs.official_only(pack, {"type": "github", "owner": OFFICIAL}) is pack


def test_a_plan_keeps_its_copy_of_an_item_that_breaks_a_new_rule() -> None:
    pack = packs.verify_folder(_files(OLD_ITEM), stored=True)
    copy = recipes.recipe_copy(pack, pack["items"][0])
    assert recipes.recipes_validator({"pack:acme.chairs:chair": copy}) == {"pack:acme.chairs:chair": copy}


async def _client(hass: HomeAssistant, hass_ws_client):
    await async_setup_component(hass, "http", {})
    entry = MockConfigEntry(domain=DOMAIN, data={})
    entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done(wait_background_tasks=True)
    return await hass_ws_client(hass)


async def _send(client, **msg) -> dict:
    await client.send_json_auto_id(msg)
    return await client.receive_json()


def _stored(files: dict[str, str]) -> dict:
    """A pack as an older Home 3D stored it."""
    payload = packs.verify_folder(files, stored=True)
    return {**payload, "source": packs.source_of_folder(files), "imported_at": time.time()}


async def test_an_installed_pack_that_breaks_a_new_rule_stays_and_a_backup_brings_it_back(
    hass: HomeAssistant, hass_ws_client, hass_storage
) -> None:
    files = _files(OLD_ITEM, publisher="Home 3D fans")
    hass_storage[STORAGE_KEY_PACKS] = {"version": 1, "key": STORAGE_KEY_PACKS, "data": {"packs": [_stored(files)]}}
    client = await _client(hass, hass_ws_client)

    listed = (await _send(client, type="home_3d/packs/list"))["result"]["packs"]
    assert next(p for p in listed if p["id"] == "acme.chairs")["publisher"] == "Home 3D fans"
    items = await _send(client, type="home_3d/packs/items", pack_id="acme.chairs")
    assert len(items["result"]["items"][0]["parts"]) == 61

    # imported again it is new, and refused; the installed one stays
    refused = await _send(client, type="home_3d/packs/import", files=files, confirm=True)
    assert not refused["success"]
    assert [p["id"] for p in hass.data[DOMAIN].packs] == ["acme.chairs"]

    # its own backup brings it back
    backup = (await _send(client, type="home_3d/backup/export"))["result"]
    assert (await _send(client, type="home_3d/packs/remove", pack_id="acme.chairs"))["success"]
    restored = await _send(client, type="home_3d/backup/import", building=backup["building"], packs=backup["packs"])
    assert restored["success"], restored
    assert restored["result"]["packs"] == 1 and restored["result"]["skipped"] == []
    assert len(hass.data[DOMAIN].packs[0]["items"][0]["parts"]) == 61


# ---------------------------------------------------------------------------- H11: placeholders of a language pack


async def test_a_language_pack_with_other_placeholders_is_installed_with_a_warning(
    hass: HomeAssistant, hass_ws_client, aioclient_mock: AiohttpClientMocker
) -> None:
    client = await _client(hass, hass_ws_client)
    strings = {
        "view": "Vue",
        "pi_some": "{total}",  # {n} is missing
        "pb_removed": "{name} {n}",  # {n} is one too many
        "style_set": "{name}, {name}",  # twice the same: fine
        "no_such_text": "{anything}",  # no text of this Home 3D: nothing to compare with
    }
    files = _texts(strings)
    url = _github(aioclient_mock, "acme", "main", files)
    preview = (await _send(client, type="home_3d/packs/preview_url", url=url))["result"]
    assert preview["warnings"] == ["placeholders"]
    assert preview["placeholders"] == ["pb_removed", "pi_some"]

    done = await _send(client, type="home_3d/packs/import", files=files)
    assert done["success"] and done["result"]["placeholders"] == ["pb_removed", "pi_some"]
    good = await _send(client, type="home_3d/packs/import", files=_texts({"view": "Vue"}, pack_id="acme.lang-ja"))
    assert good["success"] and "placeholders" not in good["result"]


def test_our_own_language_packs_have_the_same_placeholders() -> None:
    languages = _our_languages()
    for pack in languages:
        assert packs.placeholder_faults(pack["strings"], languages) == [], pack["id"]


# ---------------------------------------------------------------------------- H6: a commit of a fork


SHA, TREE = "c" * 40, "d" * 40


def _github(mock: AiohttpClientMocker, owner: str, ref: str, files: dict[str, str], sha: str = SHA) -> str:
    """A public repo `owner`/packs with a pack at its root, at `ref`; the URL to install it from."""
    api = f"https://api.github.com/repos/{owner}/packs"
    mock.get(f"{api}/commits/{ref}", json={"sha": sha, "commit": {"tree": {"sha": TREE}}})
    entries = [{"path": p, "type": "blob", "size": len(t.encode())} for p, t in files.items()]
    for tree in (TREE, sha):  # GitHub lists the files of a commit under its own id as well
        mock.get(f"{api}/git/trees/{tree}", json={"sha": tree, "tree": entries, "truncated": False})
    for path, text in files.items():
        mock.get(f"https://raw.githubusercontent.com/{owner}/packs/{sha}/{path}", text=text)
    return f"https://github.com/{owner}/packs/tree/{ref}"


def _compare(mock: AiohttpClientMocker, **answer) -> None:
    mock.get(f"https://api.github.com/repos/{OFFICIAL}/packs/compare/HEAD...{SHA}", **answer)


def _compared(mock: AiohttpClientMocker) -> int:
    return sum("/compare/" in str(url) for _method, url, _data, _headers in mock.mock_calls)


OURS = {"pack_id": "amluto.garden", "publisher": "Amluto Solutions"}


@pytest.mark.parametrize(
    ("answer", "code"),
    [
        ({"json": {"status": "ahead"}}, "not_on_main"),
        ({"json": {"status": "diverged"}}, "not_on_main"),
        ({"status": 404}, "not_on_main"),
        ({"json": ["?"]}, "not_on_main"),
        # no answer: nothing is installed, and the words say that GitHub did not answer
        ({"status": 403}, "rate_limited"),
        ({"status": 500}, "fetch_failed"),
        ({"exc": TimeoutError()}, "fetch_failed"),
    ],
)
async def test_a_commit_that_is_not_on_our_main_branch_is_not_ours(
    hass: HomeAssistant, hass_ws_client, aioclient_mock: AiohttpClientMocker, answer: dict, code: str
) -> None:
    client = await _client(hass, hass_ws_client)
    for pack in (OURS, {"pack_id": "acme.chairs"}):
        aioclient_mock.clear_requests()
        url = _github(aioclient_mock, OFFICIAL, SHA, _files(**pack))
        _compare(aioclient_mock, **answer)
        for kind in ("home_3d/packs/preview_url", "home_3d/packs/install_url"):
            refused = await _send(client, type=kind, url=url)
            assert refused["error"]["code"] == code, refused
        # refused before any file was fetched
        assert not any("raw." in str(url) for _method, url, _data, _headers in aioclient_mock.mock_calls)
    assert hass.data[DOMAIN].packs == []


async def test_no_connection_says_so_without_technical_words(
    hass: HomeAssistant, hass_ws_client, aioclient_mock: AiohttpClientMocker
) -> None:
    client = await _client(hass, hass_ws_client)
    url = _github(aioclient_mock, OFFICIAL, SHA, _files(**OURS))
    _compare(aioclient_mock, exc=aiohttp.ClientError("Cannot connect to host api.github.com:443 ssl:True [...]"))
    refused = await _send(client, type="home_3d/packs/preview_url", url=url)
    assert refused["error"]["code"] == "fetch_failed"
    assert refused["error"]["message"].endswith(": no connection"), refused


async def test_a_commit_on_our_main_branch_is_asked_about_once(
    hass: HomeAssistant, hass_ws_client, aioclient_mock: AiohttpClientMocker
) -> None:
    client = await _client(hass, hass_ws_client)
    url = _github(aioclient_mock, OFFICIAL, SHA, _files(**OURS))
    _compare(aioclient_mock, json={"status": "behind"})
    assert (await _send(client, type="home_3d/packs/preview_url", url=url))["success"]
    assert (await _send(client, type="home_3d/packs/install_url", url=url))["success"]
    assert _compared(aioclient_mock) == 1


async def test_a_main_branch_costs_no_extra_request(
    hass: HomeAssistant, hass_ws_client, aioclient_mock: AiohttpClientMocker
) -> None:
    client = await _client(hass, hass_ws_client)
    ours = _github(aioclient_mock, OFFICIAL, "main", _files(**OURS))
    assert (await _send(client, type="home_3d/packs/install_url", url=ours))["success"]
    theirs = _github(aioclient_mock, "acme", "main", _files())
    assert (await _send(client, type="home_3d/packs/install_url", url=theirs))["success"]
    assert _compared(aioclient_mock) == 0


async def test_a_commit_outside_the_main_branch_of_another_account_is_asked_about(
    hass: HomeAssistant, hass_ws_client, aioclient_mock: AiohttpClientMocker
) -> None:
    """GitHub shows the commits of every copy of a repository under its address, so the account named in a link that
    pins a commit (#725) may not be the author."""
    client = await _client(hass, hass_ws_client)
    url = _github(aioclient_mock, "acme", SHA, _files())
    aioclient_mock.get(f"https://api.github.com/repos/acme/packs/compare/HEAD...{SHA}", json={"status": "diverged"})
    assert (await _send(client, type="home_3d/packs/preview_url", url=url))["result"]["warnings"] == ["foreign_commit"]
    asked = await _send(client, type="home_3d/packs/install_url", url=url)
    assert asked["error"]["code"] == "foreign_commit" and hass.data[DOMAIN].packs == []
    assert (await _send(client, type="home_3d/packs/install_url", url=url, confirm=True))["success"]


@pytest.mark.parametrize(
    ("ref", "foreign"),
    [(SHA[:7], True), (SHA.upper(), True), (f"v1.0-3-g{SHA[:7]}", True), ("2024", False), ("cafe", False)],
    ids=["short", "capitals", "described", "year", "word"],
)
async def test_a_commit_written_in_another_way_is_asked_about_too(
    hass: HomeAssistant, hass_ws_client, aioclient_mock: AiohttpClientMocker, ref: str, foreign: bool
) -> None:
    """GitHub also finds a commit of a stranger's copy by a part of its id, or in capitals (#745). A branch whose name
    could be one is no such commit, and nothing is asked about it."""
    client = await _client(hass, hass_ws_client)
    url = _github(aioclient_mock, "acme", ref, _files())
    aioclient_mock.get(f"https://api.github.com/repos/acme/packs/compare/HEAD...{SHA}", json={"status": "diverged"})
    preview = (await _send(client, type="home_3d/packs/preview_url", url=url))["result"]
    assert preview["warnings"] == (["foreign_commit"] if foreign else [])
    assert _compared(aioclient_mock) == foreign


@pytest.mark.parametrize("owner", ["arnluto-solutions", "amIuto-solutions", "Amluto", "amluto-solutions-packs"])
async def test_an_account_that_looks_like_ours_is_named(
    hass: HomeAssistant, hass_ws_client, aioclient_mock: AiohttpClientMocker, owner: str
) -> None:
    client = await _client(hass, hass_ws_client)
    url = _github(aioclient_mock, owner, "main", _files())
    preview = (await _send(client, type="home_3d/packs/preview_url", url=url))["result"]
    assert preview["warnings"] == ["looks_like_ours"] and not preview["official"]
    assert (await _send(client, type="home_3d/packs/install_url", url=url))["error"]["code"] == "looks_like_ours"


@pytest.mark.parametrize(
    "name",
    [
        *("amIuto-solutions", "arnluto", "am1uto", "aml-uto-solutions", "amlut0", "xamlutox", "amlvto-solutions"),
        *("ammluto", "amuto-solutions", "amlutto", "allmuto", "home3d", "home-3d-packs", "home3d-official"),
        *(
            "Home 3D \u2013 official packs",
            "Amluto Living (official)",
            "Amluto Solutions",
            "The official Home 3D garden",
        ),
    ],
)
def test_names_that_look_like_ours(name: str) -> None:
    assert looks_like_us(name)


@pytest.mark.parametrize(
    "name",
    [
        *("homelab3d", "smarthome3d", "home-3d-printing", "home-assistant", "homeassistant-addons", "3d-home-design"),
        *(
            "team-luto",
            "pluto",
            "aiuto-domotica",
            "absoluto",
            "minuto",
            "soluto",
            "amulet",
            "amlogic",
            "acme",
            "a",
            "3d",
        ),
        *(
            "Smart home lights",
            "Home 3D printer",
            "Official Raspberry Pi cases",
            "Plants for the home",
            "Aiuto!",
            "—",
            "家具",
        ),
    ],
)
def test_names_that_do_not_look_like_ours(name: str) -> None:
    assert not looks_like_us(name)


def test_the_names_of_our_own_packs_look_like_nobody() -> None:
    """Somebody's pack may be called what ours are: the names are plain words."""
    assert [p["name"] for p in packs.load_bundled() if looks_like_us(p["name"])] == []


async def test_a_pack_name_that_looks_like_ours_is_asked_about(
    hass: HomeAssistant, hass_ws_client, aioclient_mock: AiohttpClientMocker
) -> None:
    client = await _client(hass, hass_ws_client)
    url = _github(aioclient_mock, "acme", "main", _files(name="Home 3D official packs"))
    preview = (await _send(client, type="home_3d/packs/preview_url", url=url))["result"]
    assert preview["warnings"] == ["named_like_ours"]
    asked = await _send(client, type="home_3d/packs/install_url", url=url)
    assert asked["error"] == {
        "code": "looks_like_ours",
        "message": '"Home 3D official packs" does not come from Home 3D',
    }
    assert (await _send(client, type="home_3d/packs/install_url", url=url, confirm=True))["success"]


# ---------------------------------------------------------------------------- H7: the same id from another author


async def test_a_pack_of_another_author_asks_before_it_replaces_the_installed_one(
    hass: HomeAssistant, hass_ws_client, aioclient_mock: AiohttpClientMocker
) -> None:
    client = await _client(hass, hass_ws_client)
    first = _github(aioclient_mock, "acme", "main", _files())
    assert (await _send(client, type="home_3d/packs/install_url", url=first))["success"]
    # its own next release, from another place of the same account: no question
    aioclient_mock.clear_requests()
    again = _github(aioclient_mock, "Acme", "v2", _files(release=2))
    preview = await _send(client, type="home_3d/packs/preview_url", url=again)
    assert preview["result"]["warnings"] == []
    assert (await _send(client, type="home_3d/packs/install_url", url=again))["success"]

    # a higher release of the same name, from somebody else's account
    aioclient_mock.clear_requests()
    other = _github(aioclient_mock, "mallory", "main", _files(release=9))
    assert (await _send(client, type="home_3d/packs/preview_url", url=other))["result"]["warnings"] == ["other_author"]
    asked = await _send(client, type="home_3d/packs/install_url", url=other)
    assert asked["error"]["code"] == "other_author"
    assert "github.com/Acme" in asked["error"]["message"] and "github.com/mallory" in asked["error"]["message"]
    assert hass.data[DOMAIN].packs[0]["release"] == 2
    # files can come from anybody
    asked = await _send(client, type="home_3d/packs/import", files=_files(release=9))
    assert asked["error"]["code"] == "other_author"

    assert (await _send(client, type="home_3d/packs/install_url", url=other, confirm=True))["success"]
    assert hass.data[DOMAIN].packs[0]["release"] == 9
    # and the way back is there
    assert (await _send(client, type="home_3d/packs/rollback", pack_id="acme.chairs"))["result"]["release"] == 2


async def test_files_of_another_publisher_ask_first(hass: HomeAssistant, hass_ws_client) -> None:
    client = await _client(hass, hass_ws_client)
    assert (await _send(client, type="home_3d/packs/import", files=_files()))["success"]
    assert (await _send(client, type="home_3d/packs/import", files=_files(release=2)))["success"]
    asked = await _send(client, type="home_3d/packs/import", files=_files(release=3, publisher="Mallory"))
    assert asked["error"]["code"] == "other_author"


async def test_a_backup_never_replaces_a_pack_by_one_of_another_author(hass: HomeAssistant, hass_ws_client) -> None:
    """A restore asks nothing: what an import would ask about is skipped and listed (#376)."""
    client = await _client(hass, hass_ws_client)
    backup = (await _send(client, type="home_3d/backup/export"))["result"]
    assert (await _send(client, type="home_3d/packs/import", files=_files()))["success"]
    theirs = _stored(_files(release=9, publisher="Mallory"))
    restored = await _send(client, type="home_3d/backup/import", building=backup["building"], packs=[theirs])
    assert restored["result"]["skipped"] == [{"id": "acme.chairs", "reason": "other_author"}]
    assert hass.data[DOMAIN].packs[0]["publisher"] == "Acme"


# ---------------------------------------------------------------------------- roll back to a pack that left Home 3D


async def test_a_roll_back_to_a_bundled_release_that_is_gone_is_dropped(
    hass: HomeAssistant, hass_ws_client, hass_storage
) -> None:
    """A pack that came with Home 3D, was updated from GitHub, and comes with Home 3D no more: rolling back would only
    remove it. One that still comes with Home 3D keeps its way back."""
    left, stays = _pack("amluto.gone", publisher="Amluto Solutions", release=5), "amluto.living"
    files = {"pack.json": json.dumps(left), "chair.json": json.dumps(CHAIR)}
    hass_storage[STORAGE_KEY_PACKS] = {"version": 1, "key": STORAGE_KEY_PACKS, "data": {"packs": [_stored(files)]}}
    previous = {i: {"id": i, "release": 1, "bundled": True} for i in ("amluto.gone", stays)}
    # an earlier release that is kept whole has nothing to do with what comes with Home 3D
    previous["acme.chairs"] = _stored(_files())
    hass_storage[STORAGE_KEY_PACK_UPDATES] = {
        "version": 1,
        "key": STORAGE_KEY_PACK_UPDATES,
        "data": {"previous": previous, "pinned": ["amluto.gone"]},
    }
    client = await _client(hass, hass_ws_client)

    status = {p["id"]: p for p in (await _send(client, type="home_3d/packs/updates"))["result"]["packs"]}
    assert status["amluto.gone"]["previous_release"] is None and status["amluto.gone"]["pinned"]
    assert status[stays]["previous_release"] == 1
    refused = await _send(client, type="home_3d/packs/rollback", pack_id="amluto.gone")
    assert refused["error"]["code"] == "no_previous"
    assert [p["id"] for p in hass.data[DOMAIN].packs] == ["amluto.gone"]
    # dropped for good
    assert sorted(hass_storage[STORAGE_KEY_PACK_UPDATES]["data"]["previous"]) == ["acme.chairs", stays]
