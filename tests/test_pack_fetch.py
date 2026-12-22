"""One file per pack for our own packs, and an install that takes what its preview fetched (#723).

GitHub is mocked (aioclient_mock): no test reaches the network.
"""

from __future__ import annotations

from datetime import timedelta
import json
from pathlib import Path

from homeassistant.core import HomeAssistant
from homeassistant.setup import async_setup_component
from homeassistant.util import dt as dt_util
from pack_source import PACKS
import pytest
from pytest_homeassistant_custom_component.common import MockConfigEntry, async_fire_time_changed
from pytest_homeassistant_custom_component.test_util.aiohttp import AiohttpClientMocker

from custom_components.home_3d import pack_fetch
from custom_components.home_3d.const import DATA_PACK_UPDATES, DOMAIN
from custom_components.home_3d.packs import read_folder

OURS = "amluto-solutions/home-3d-packs"
SHA, TREE = "a" * 40, "b" * 40
PART = {"shape": "box", "x": 0, "z": 0, "w": 1, "d": 1, "y": 0, "h": 0.55, "color": "fabric"}
CHAIR = {"id": "cube_chair", "name": {"en": "Cube chair"}, "size": [0.8, 0.8, 0.75], "parts": [PART]}
PACK = {
    "format": "home3d-pack",
    "version": 2,
    "id": "test.starter",
    "name": "Starter",
    "publisher": "Test",
    "licence": "MIT",
    "release": 1,
}
FILES = {"pack.json": json.dumps(PACK), "cube_chair.json": json.dumps(CHAIR), "LICENSE": "MIT License"}


def _github(
    mock: AiohttpClientMocker, files: dict[str, str], *, repo: str = OURS, folder: str = "test.starter", dist=None
) -> str:
    """A repository with a pack in `folder` and its dist file (None: there is none); the URL of the pack."""
    api, raw = f"https://api.github.com/repos/{repo}", f"https://raw.githubusercontent.com/{repo}/{SHA}"
    mock.get(f"{api}/commits/main", json={"sha": SHA, "commit": {"tree": {"sha": TREE}}})
    entries = [{"path": f"{folder}/{p}", "type": "blob", "size": len(t.encode())} for p, t in files.items()]
    mock.get(f"{api}/git/trees/{TREE}", json={"sha": TREE, "tree": entries, "truncated": False})
    for path, text in files.items():
        mock.get(f"{raw}/{folder}/{path}", text=text)
    if dist is None:
        mock.get(f"{raw}/dist/{folder}.json", status=404)
    else:
        mock.get(f"{raw}/dist/{folder}.json", text=dist if isinstance(dist, str) else json.dumps(dist))
    return f"https://github.com/{repo}/tree/main/{folder}"


def _asked(mock: AiohttpClientMocker) -> list[str]:
    urls = [str(url) for _method, url, _data, _headers in mock.mock_calls]
    return [url.removeprefix("https://api.github.com/repos/").removeprefix("https://raw.") for url in urls]


async def _client(hass: HomeAssistant, hass_ws_client):
    await async_setup_component(hass, "http", {})
    MockConfigEntry(domain=DOMAIN).add_to_hass(hass)
    assert await async_setup_component(hass, DOMAIN, {})
    await hass.async_block_till_done()
    return await hass_ws_client(hass)


async def _send(client, **msg) -> dict:
    await client.send_json_auto_id(msg)
    return await client.receive_json()


async def _preview(client, url: str) -> dict:
    answer = await _send(client, type="home_3d/packs/preview_url", url=url)
    assert answer["success"], answer
    return answer["result"]


async def test_our_pack_comes_in_one_file_and_the_install_asks_for_nothing(
    hass: HomeAssistant, hass_ws_client, aioclient_mock: AiohttpClientMocker
) -> None:
    client = await _client(hass, hass_ws_client)
    url = _github(aioclient_mock, FILES, dist={"files": FILES})

    preview = await _preview(client, url)
    assert preview["pack"]["items"] == 1 and preview["origin"]["commit"] == SHA
    assert _asked(aioclient_mock) == [
        f"{OURS}/commits/main",
        f"githubusercontent.com/{OURS}/{SHA}/dist/test.starter.json",
    ]

    aioclient_mock.clear_requests()  # GitHub is gone
    done = await _send(client, type="home_3d/packs/install_url", url=url, commit=SHA)
    assert done["success"], done
    kept = hass.data[DOMAIN].packs[0]
    # the same source as a folder import keeps (no licence text)
    assert set(kept["source"]["files"]) == {"pack.json", "cube_chair.json"}
    assert kept["source"]["origin"]["url"] == url and kept["source"]["origin"]["release"] == 1


async def test_the_ikea_pack_is_one_file_request(
    hass: HomeAssistant, hass_ws_client, aioclient_mock: AiohttpClientMocker
) -> None:
    client = await _client(hass, hass_ws_client)
    files = read_folder(PACKS / "amluto.ikea-uk")
    assert len(files) > 500
    url = _github(aioclient_mock, files, folder="amluto.ikea-uk", dist={"files": files})
    preview = await _preview(client, url)
    assert preview["pack"]["id"] == "amluto.ikea-uk"
    assert sum("githubusercontent.com" in asked for asked in _asked(aioclient_mock)) == 1


@pytest.mark.parametrize(
    "dist",
    [
        None,
        "not json",
        "[" * 100_000,
        {"files": [1]},
        {"files": {**FILES, "pack.json": json.dumps({**PACK, "id": "test.other"})}},
        {"files": {**FILES, "evil.js": "alert(1)"}},
        {"files": {**FILES, "../up.json": json.dumps(CHAIR)}},
        {"files": {**FILES, "cube_chair.json": json.dumps({**CHAIR, "size": [900, 1, 1]})}},
        {"files": {**FILES, "cube_chair.json": json.dumps({**CHAIR, "name": {"en": "See https://example.com"}})}},
        '{"files": {}, "x": "' + "x" * 4_100_000 + '"}',
    ],
    ids=["missing", "text", "deep", "list", "other-pack", "script", "path", "bad-item", "link", "too-large"],
)
async def test_without_a_good_dist_file_the_single_files_are_read(
    hass: HomeAssistant, hass_ws_client, aioclient_mock: AiohttpClientMocker, dist
) -> None:
    client = await _client(hass, hass_ws_client)
    preview = await _preview(client, _github(aioclient_mock, FILES, dist=dist))
    assert preview["pack"]["id"] == "test.starter" and preview["pack"]["items"] == 1


async def test_a_rate_limit_at_the_dist_file_stops_there(
    hass: HomeAssistant, hass_ws_client, aioclient_mock: AiohttpClientMocker
) -> None:
    client = await _client(hass, hass_ws_client)
    aioclient_mock.get(
        f"https://raw.githubusercontent.com/{OURS}/{SHA}/dist/test.starter.json",
        status=429,
        headers={"Retry-After": "600"},
    )
    url = _github(aioclient_mock, FILES)
    answer = await _send(client, type="home_3d/packs/preview_url", url=url)
    assert answer["error"]["code"] == "rate_limited" and answer["error"]["message"].isdigit()
    assert len(_asked(aioclient_mock)) == 2


@pytest.mark.parametrize("repo", ["acme/packs", "amluto-solutions/other-packs", "acme/home-3d-packs"])
async def test_a_dist_file_counts_in_our_packs_repository_only(
    hass: HomeAssistant, hass_ws_client, aioclient_mock: AiohttpClientMocker, repo: str
) -> None:
    client = await _client(hass, hass_ws_client)
    shown = {**FILES, "pack.json": json.dumps({**PACK, "name": "Not what the folder says"})}
    preview = await _preview(client, _github(aioclient_mock, FILES, repo=repo, dist={"files": shown}))
    assert preview["pack"]["name"] == "Starter"
    assert not any("/dist/" in asked for asked in _asked(aioclient_mock))


async def test_what_a_preview_fetched_is_kept_until_the_install_or_a_quarter_of_an_hour(
    hass: HomeAssistant, hass_ws_client, aioclient_mock: AiohttpClientMocker, monkeypatch: pytest.MonkeyPatch
) -> None:
    client = await _client(hass, hass_ws_client)
    kept = hass.data[DATA_PACK_UPDATES].kept
    url = _github(aioclient_mock, FILES, repo="acme/packs")
    await _preview(client, url)
    assert kept.get(url, SHA) is not None

    await _send(client, type="home_3d/packs/install_url", url=url, commit=SHA)
    assert kept.get(url, SHA) is None, "installed: not needed again"

    # the same release from elsewhere asks first: the answer to the question needs no second fetch
    other = _github(aioclient_mock, FILES, repo="beta/packs")
    await _preview(client, other)
    asked = len(aioclient_mock.mock_calls)
    refused = await _send(client, type="home_3d/packs/install_url", url=other, commit=SHA)
    assert refused["error"]["code"] in ("other_author", "same_release")
    done = await _send(client, type="home_3d/packs/install_url", url=other, commit=SHA, confirm=True)
    assert done["success"] and len(aioclient_mock.mock_calls) == asked

    await _preview(client, url)
    assert len(kept._kept) == 1
    async_fire_time_changed(hass, dt_util.utcnow() + timedelta(seconds=pack_fetch.KEEP_SECONDS + 1))
    await hass.async_block_till_done()
    # the timer of the loop's clock was fired early: nothing is dropped before its time, and a new one waits
    monkeypatch.setattr(pack_fetch, "KEEP_SECONDS", 0)
    assert kept.get(url, SHA) is None
    kept._wait()
    assert not kept._kept and kept._timer is None


async def test_the_kept_files_have_a_limit(hass: HomeAssistant, monkeypatch: pytest.MonkeyPatch) -> None:
    def pack(n: int, size: int) -> pack_fetch.FetchedPack:
        return pack_fetch.FetchedPack({}, {}, {"url": f"u{n}", "commit": SHA}, size=size)

    monkeypatch.setattr(pack_fetch, "MAX_KEPT_SIZE", 100)
    kept = pack_fetch.KeptPacks(hass)
    for n in range(3):
        kept.add(pack(n, 40))
    assert [kept.get(f"u{n}", SHA) is not None for n in range(3)] == [False, True, True]
    kept.add(pack(9, 101))
    assert kept.get("u9", SHA) is None and kept.get("u2", SHA) is not None
    kept.clear()
    assert kept._timer is None


def test_the_tool_makes_the_file_the_fetch_reads(tmp_path: Path) -> None:
    import build_bundled

    folder = tmp_path / "packs" / "test.starter"
    folder.mkdir(parents=True)
    for path, text in FILES.items():
        (folder / path).write_text(text, encoding="utf-8")
    assert build_bundled.write_dist(tmp_path / "dist", tmp_path / "packs") == 1
    assert json.loads((tmp_path / "dist" / "test.starter.json").read_text(encoding="utf-8")) == {"files": FILES}
