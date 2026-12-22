"""Several packs with one preview and one tap (#724), also those of an install link (#725).

GitHub is mocked (aioclient_mock): no test reaches the network.
"""

from __future__ import annotations

import asyncio
import itertools
import json
from unittest.mock import patch

from build_bundled import PACKS
from homeassistant.core import HomeAssistant
from homeassistant.setup import async_setup_component
import pytest
from pytest_homeassistant_custom_component.common import MockConfigEntry
from pytest_homeassistant_custom_component.test_util.aiohttp import AiohttpClientMocker

from custom_components.home_3d import pack_github, pack_index
from custom_components.home_3d.const import DATA_PACK_UPDATES, DOMAIN
from custom_components.home_3d.packs import files_hash, load_bundled, read_folder

PART = {"shape": "box", "x": 0, "z": 0, "w": 1, "d": 1, "y": 0, "h": 0.55, "color": "fabric"}
CHAIR = {"id": "cube_chair", "name": {"en": "Cube chair"}, "size": [0.8, 0.8, 0.75], "parts": [PART]}
SHA = "a" * 40
MANY = "home_3d/packs/install_many"


def _files(pack_id: str, release: int = 1, **extra: str) -> dict[str, str]:
    pack = {
        "format": "home3d-pack",
        "version": 2,
        "id": pack_id,
        "name": "Chairs",
        "publisher": "Acme",
        "licence": "MIT",
        "release": release,
        **extra,
    }
    if extra.get("kind") == "language":
        return {"pack.json": json.dumps(pack), "strings.json": json.dumps({"view": "Vue"})}
    return {"pack.json": json.dumps(pack), "cube_chair.json": json.dumps(CHAIR)}


def _github(
    mock: AiohttpClientMocker, *packs: dict[str, str], owner: str = "acme", status: str = "behind"
) -> list[str]:
    """A repository with a folder per pack at SHA (a commit of its main branch, or `status`); the pinned URLs."""
    api, raw = f"https://api.github.com/repos/{owner}/packs", f"https://raw.githubusercontent.com/{owner}/packs/{SHA}"
    names = [json.loads(files["pack.json"])["id"] for files in packs]
    texts = {f"{name}/{path}": text for name, files in zip(names, packs, strict=True) for path, text in files.items()}
    entries = [{"path": path, "type": "blob", "size": len(text.encode())} for path, text in texts.items()]
    mock.get(f"{api}/git/trees/{SHA}", json={"sha": SHA, "tree": entries, "truncated": False})
    mock.get(f"{api}/compare/HEAD...{SHA}", json={"status": status})
    for path, text in texts.items():
        mock.get(f"{raw}/{path}", text=text)
    return [f"https://github.com/{owner}/packs/tree/{SHA}/{name}" for name in names]


def _wanted(url: str, *confirmed: str, pack_id: str | None = None, commit: str = SHA) -> dict:
    pack_id = pack_id or url.rsplit("/", 1)[1]
    return {"url": url, "commit": commit, "pack_id": pack_id, "confirmed": list(confirmed)}


async def _client(hass: HomeAssistant, hass_ws_client, token: str | None = None):
    if DOMAIN not in hass.data:
        await async_setup_component(hass, "http", {})
        MockConfigEntry(domain=DOMAIN).add_to_hass(hass)
        assert await async_setup_component(hass, DOMAIN, {})
        await hass.async_block_till_done()
    return await hass_ws_client(hass, token) if token else await hass_ws_client(hass)


async def _send(client, **msg) -> dict:
    await client.send_json_auto_id(msg)
    return await client.receive_json()


async def _add(client, *wanted: dict) -> list[dict]:
    answer = await _send(client, type=MANY, packs=list(wanted))
    assert answer["success"], answer
    return answer["result"]["results"]


def _codes(results: list[dict]) -> list[str]:
    return ["ok" if r["ok"] else r["error"]["code"] for r in results]


async def test_the_previewed_packs_are_added_at_once_and_written_once(
    hass: HomeAssistant, hass_ws_client, aioclient_mock: AiohttpClientMocker
) -> None:
    client = await _client(hass, hass_ws_client)
    urls = _github(aioclient_mock, _files("acme.one"), _files("acme.two"), _files("acme.three"))
    for url in urls:
        preview = (await _send(client, type="home_3d/packs/preview_url", url=url))["result"]
        assert preview["warnings"] == [] and preview["listed"] is False
    assert hass.data[DOMAIN].packs == [], "a preview installs nothing"
    aioclient_mock.clear_requests()  # GitHub is gone

    store = hass.data[DOMAIN]._pack_store
    with patch.object(store, "async_save", wraps=store.async_save) as save:
        results = await _add(client, *map(_wanted, urls[:2]))
    assert _codes(results) == ["ok", "ok"] and save.call_count == 1
    assert results[0]["pack"] == {"id": "acme.one", "name": "Chairs", "publisher": "Acme", "licence": "MIT", "items": 1}
    kept = {p["id"]: p for p in hass.data[DOMAIN].packs}
    assert set(kept) == {"acme.one", "acme.two"}, "the pack that was not ticked is not there"
    assert kept["acme.two"]["source"]["origin"]["commit"] == SHA
    assert kept["acme.two"]["source"]["origin"]["release"] == 1


# the packs that stay when the others move to the packs repository (SLIM.md of the packs site)
NINE = ("living", "bedroom", "kitchen-bath", "office", "decor", "household", "devices", "it", "outdoor")


@pytest.mark.parametrize("nine", [False, True], ids=["all-shipped", "nine-shipped"])
async def test_a_set_of_our_packs_with_all_packs_shipped_and_with_nine(
    hass: HomeAssistant, hass_ws_client, aioclient_mock: AiohttpClientMocker, nine: bool
) -> None:
    ours, garden = "amluto-solutions/home-3d-packs", ("amluto.outdoor-plants", "amluto.outdoor-hardscape")
    shipped = [p for p in load_bundled() if not nine or p["id"].removeprefix("amluto.") in NINE]
    assert len(shipped) == (9 if nine else 20)
    with patch("custom_components.home_3d.storage.load_bundled", return_value=shipped):
        client = await _client(hass, hass_ws_client)
    aioclient_mock.get(f"https://api.github.com/repos/{ours}/compare/HEAD...{SHA}", json={"status": "behind"})
    for name in garden:
        text = json.dumps({"files": read_folder(PACKS / name)})
        aioclient_mock.get(f"https://raw.githubusercontent.com/{ours}/{SHA}/dist/{name}.json", text=text)
    urls = [f"https://github.com/{ours}/tree/{SHA}/{name}" for name in garden]

    for url in urls:
        preview = (await _send(client, type="home_3d/packs/preview_url", url=url))["result"]
        assert preview["official"] is True and preview["warnings"] == ([] if nine else ["replaces_bundled"])
        assert (preview["installed"] is None) is nine
        assert (len(preview["changes"]["added"]) == preview["pack"]["items"]) is nine
    if not nine:
        return  # the same release and items as the shipped ones: the page offers nothing to add
    assert _codes(await _add(client, *map(_wanted, urls))) == ["ok", "ok"]
    assert {p["id"] for p in hass.data[DOMAIN].packs} == set(garden)


async def test_one_failure_does_not_stop_the_others(
    hass: HomeAssistant, hass_ws_client, aioclient_mock: AiohttpClientMocker
) -> None:
    client = await _client(hass, hass_ws_client)
    broken = _files("acme.broken")
    broken["cube_chair.json"] = json.dumps({**CHAIR, "size": [900, 1, 1]})
    urls = _github(aioclient_mock, _files("acme.one"), broken, _files("acme.two"))
    gone = urls[0].replace("acme.one", "acme.gone")
    results = await _add(
        client,
        _wanted(urls[0]),
        _wanted(urls[1]),
        _wanted(gone),
        _wanted("https://evil.example/x/y", pack_id="acme.evil"),
        _wanted(urls[2], pack_id="acme.other"),
        _wanted(urls[2]),
    )
    assert _codes(results) == ["ok", "invalid_content", "not_found", "bad_url", "id_mismatch", "ok"]
    assert [r["pack_id"] for r in results][:2] == ["acme.one", "acme.broken"]
    assert {p["id"] for p in hass.data[DOMAIN].packs} == {"acme.one", "acme.two"}


async def test_an_unexpected_error_of_one_pack_is_its_own(
    hass: HomeAssistant, hass_ws_client, aioclient_mock: AiohttpClientMocker
) -> None:
    client = await _client(hass, hass_ws_client)
    urls = _github(aioclient_mock, _files("acme.one"), _files("acme.two"))
    updates = hass.data[DATA_PACK_UPDATES]
    real = updates.async_fetch

    async def fetch(url: str, **kwargs):
        if url.endswith("one"):
            raise RuntimeError("boom")
        return await real(url, **kwargs)

    with patch.object(updates, "async_fetch", fetch):
        assert _codes(await _add(client, *map(_wanted, urls))) == ["other", "ok"]


async def test_a_fault_in_the_questions_or_in_auto_update_fails_no_other_pack(
    hass: HomeAssistant, hass_ws_client, aioclient_mock: AiohttpClientMocker
) -> None:
    client = await _client(hass, hass_ws_client)
    urls = _github(aioclient_mock, _files("acme.one"), _files("acme.two"))
    updates = hass.data[DATA_PACK_UPDATES]
    ask = updates._questions

    def questions(payload: dict, *more) -> list:
        return [][1] if payload["id"] == "acme.one" else ask(payload, *more)

    with (
        patch.object(updates, "_questions", questions),
        patch.object(updates, "async_auto_update", side_effect=RuntimeError("x")),
    ):
        results = await _add(client, *map(_wanted, urls))
    assert _codes(results) == ["other", "ok"]
    assert [p["id"] for p in hass.data[DOMAIN].packs] == ["acme.two"]


async def _asked_for_a_link(client, mock: AiohttpClientMocker, urls: list[str]) -> int:
    """The requests to GitHub's API (60 an hour) for the previews of a link and for adding all of its packs."""
    mock.mock_calls.clear()
    ask = pack_github._get_json

    async def slowly(*args) -> object:
        await asyncio.sleep(0.01)
        return await ask(*args)

    # two at a time, as the page does: the second one comes before GitHub answered the first
    with patch.object(pack_github, "_get_json", slowly):
        for two in itertools.batched(urls, 2, strict=False):
            for url in two:
                await client.send_json_auto_id({"type": "home_3d/packs/preview_url", "url": url})
            for _url in two:
                assert (await client.receive_json())["success"]
    wanted = [_wanted(url, pack_id=f"acme.p{n}", commit=url.split("/")[6]) for n, url in enumerate(urls)]
    assert _codes(await _add(client, *wanted)) == ["ok"] * len(urls)
    return sum("api.github.com" in str(url) for _method, url, _data, _headers in mock.mock_calls)


async def test_what_a_link_of_twenty_packs_costs(
    hass: HomeAssistant, hass_ws_client, aioclient_mock: AiohttpClientMocker
) -> None:
    """GitHub answers 60 API requests an hour (#750)."""
    client = await _client(hass, hass_ws_client)
    packs = [_files(f"acme.p{n}") for n in range(20)]
    # one repository at one commit: whether the commit is on its main branch, and its file list
    assert await _asked_for_a_link(client, aioclient_mock, _github(aioclient_mock, *packs)) == 2
    hass.data[DOMAIN].packs = []
    # twenty repositories: both for each of them; the page shows them in steps
    urls = [url for n, pack in enumerate(packs) for url in _github(aioclient_mock, pack, owner=f"acme{n}")]
    assert await _asked_for_a_link(client, aioclient_mock, urls) == 40


async def test_a_refused_pack_leaves_no_file_list_behind(
    hass: HomeAssistant, hass_ws_client, aioclient_mock: AiohttpClientMocker
) -> None:
    client = await _client(hass, hass_ws_client)
    [url] = _github(aioclient_mock, {**_files("acme.one"), "chair.json": "{half"})
    assert not (await _send(client, type="home_3d/packs/preview_url", url=url))["success"]
    assert not hass.data[DATA_PACK_UPDATES].kept.lists.held


async def test_twenty_packs_of_the_pack_list_cost_no_api_request(
    hass: HomeAssistant, hass_ws_client, aioclient_mock: AiohttpClientMocker, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Each at a commit of its own, as the list has them: one file each, checked by its hash (#750)."""
    ours, list_url = "amluto-solutions/home-3d-packs", "https://raw.githubusercontent.com/list/v2/main/index.json"
    monkeypatch.setattr(pack_index, "DEFAULT_LIST_URL", list_url)
    client = await _client(hass, hass_ws_client)
    entries, urls = [], []
    for n in range(20):
        files, commit = _files(f"acme.p{n}"), f"{n:040x}"
        head = json.loads(files["pack.json"])
        entry = {key: head[key] for key in ("id", "name", "publisher", "licence", "release")}
        entries.append({**entry, "repo": ours, "commit": commit, "folder": head["id"], "hash": files_hash(files)})
        url = f"https://raw.githubusercontent.com/{ours}/{commit}/dist/{head['id']}.json"
        aioclient_mock.get(url, text=json.dumps({"files": files}))
        urls.append(f"https://github.com/{ours}/tree/{commit}/{head['id']}")
    aioclient_mock.get(list_url, json={"format": "home3d-pack-list", "version": 2, "packs": entries})
    assert await _asked_for_a_link(client, aioclient_mock, urls) == 0
    assert len(aioclient_mock.mock_calls) == 21, "the list, and one file for each pack"


async def test_a_question_that_was_not_shown_stops_its_pack(
    hass: HomeAssistant, hass_ws_client, aioclient_mock: AiohttpClientMocker
) -> None:
    client = await _client(hass, hass_ws_client)
    assert (await _send(client, type="home_3d/packs/import", files=_files("acme.one", 5)))["success"]
    urls = _github(aioclient_mock, _files("acme.one", 2), _files("acme.two"), owner="mallory", status="diverged")
    warnings = (await _send(client, type="home_3d/packs/preview_url", url=urls[0]))["result"]["warnings"]
    assert "older_release" in warnings and "foreign_commit" in warnings

    known = [code for code in warnings if code != "foreign_commit"]
    results = await _add(client, _wanted(urls[0], *known), _wanted(urls[1], "foreign_commit"))
    assert _codes(results) == ["foreign_commit", "ok"] and hass.data[DOMAIN].packs[0]["release"] == 5
    assert _codes(await _add(client, _wanted(urls[0], *warnings))) == ["ok"]


async def test_the_same_pack_twice_and_other_peoples_language_packs_are_refused(
    hass: HomeAssistant, hass_ws_client, aioclient_mock: AiohttpClientMocker
) -> None:
    client = await _client(hass, hass_ws_client)
    urls = _github(aioclient_mock, _files("acme.one"), _files("acme.lang-ja", kind="language", language="ja"))
    others = _github(aioclient_mock, _files("acme.one", name="Look-alike"), owner="mallory")
    results = await _add(client, _wanted(urls[0]), _wanted(others[0]), _wanted(urls[1]))
    assert _codes(results) == ["ok", "twice", "language_alone"]
    assert [p["name"] for p in hass.data[DOMAIN].packs] == ["Chairs"]


async def test_a_commit_that_is_not_the_previewed_one_is_refused(
    hass: HomeAssistant, hass_ws_client, aioclient_mock: AiohttpClientMocker
) -> None:
    client = await _client(hass, hass_ws_client)
    urls = _github(aioclient_mock, _files("acme.one"))
    assert _codes(await _add(client, _wanted(urls[0], commit="b" * 40))) == ["changed_since_preview"]
    assert hass.data[DOMAIN].packs == []


async def test_a_rate_limit_says_until_when(
    hass: HomeAssistant, hass_ws_client, aioclient_mock: AiohttpClientMocker
) -> None:
    client = await _client(hass, hass_ws_client)
    api = "https://api.github.com/repos/acme/packs"
    aioclient_mock.get(f"{api}/compare/HEAD...{SHA}", status=403, headers={"X-RateLimit-Reset": "4102444800"})
    urls = [f"https://github.com/acme/packs/tree/{SHA}/acme.{name}" for name in ("one", "two")]
    results = await _add(client, *map(_wanted, urls))
    assert _codes(results) == ["rate_limited"] * 2 and results[0]["error"]["message"].isdigit()
    assert aioclient_mock.call_count == 1, "GitHub is not asked again"


@pytest.mark.parametrize(
    "packs",
    [
        [],
        [_wanted("https://github.com/a/b/tree/x/acme.one")] * 21,
        [_wanted("https://github.com/a/b/tree/x/acme.one", commit="main")],
        [_wanted("https://github.com/a/b/tree/x/acme.one", commit=SHA + "\n")],
        [_wanted("https://github.com/a/b/tree/x/acme.one", pack_id="../x")],
        [_wanted("https://github.com/a/b/" + "x" * 500, pack_id="acme.one")],
        [{**_wanted("https://github.com/a/b/tree/x/acme.one"), "confirm": True}],
    ],
    ids=["none", "21", "branch", "newline", "id", "long", "extra"],
)
async def test_strange_requests_are_refused_whole(hass: HomeAssistant, hass_ws_client, packs: list[dict]) -> None:
    client = await _client(hass, hass_ws_client)
    answer = await _send(client, type=MANY, packs=packs)
    assert not answer["success"] and answer["error"]["code"] == "invalid_format"


async def test_only_editors_preview_and_add(
    hass: HomeAssistant, hass_ws_client, hass_read_only_access_token: str, aioclient_mock: AiohttpClientMocker
) -> None:
    client = await _client(hass, hass_ws_client, hass_read_only_access_token)
    url = f"https://github.com/acme/packs/tree/{SHA}/acme.one"
    for msg in ({"type": MANY, "packs": [_wanted(url)]}, {"type": "home_3d/packs/preview_url", "url": url}):
        answer = await _send(client, **msg)
        assert not answer["success"] and answer["error"]["code"] == "unauthorized"
    assert aioclient_mock.call_count == 0
