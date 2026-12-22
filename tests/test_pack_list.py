"""The pack list v2 (#727): it names a commit and a hash per pack, and the updates of a listed pack go only there.
And the tool that makes and checks it for the packs repository.

GitHub is mocked (aioclient_mock): no test reaches the network.
"""

from __future__ import annotations

import json
from pathlib import Path
import subprocess

from homeassistant.core import HomeAssistant
from homeassistant.setup import async_setup_component
import pytest
from pytest_homeassistant_custom_component.common import MockConfigEntry
from pytest_homeassistant_custom_component.test_util.aiohttp import AiohttpClientMocker

from custom_components.home_3d import pack_index, packs
from custom_components.home_3d.const import DOMAIN
from custom_components.home_3d.pack_index import DEFAULT_INDEX_URL, read_index, read_list

LIST_URL = "https://raw.githubusercontent.com/amluto-solutions/home-3d-packs/main/list/v2/index.json"
OWN_LIST = "https://raw.githubusercontent.com/me/lists/main/index.json"
OURS = "amluto-solutions/home-3d-packs"
PART = {"shape": "box", "x": 0, "z": 0, "w": 1, "d": 1, "y": 0, "h": 0.55, "color": "fabric"}
CHAIR = {"id": "cube_chair", "name": {"en": "Cube chair"}, "size": [0.8, 0.8, 0.75], "parts": [PART]}


def _sha(n: int) -> str:
    return f"{n:040x}"


def _files(release: int = 1, pack_id: str = "acme.chairs", **extra: str) -> dict[str, str]:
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
    return {"pack.json": json.dumps(pack), "cube_chair.json": json.dumps(CHAIR)}


def _entry(files: dict[str, str], commit: int, repo: str = "acme/packs", **extra) -> dict:
    pack = json.loads(files["pack.json"])
    return {
        **{key: pack[key] for key in ("id", "name", "publisher", "licence", "release")},
        "kind": "furniture",
        "items": 1,
        "categories": {"seating": 1},
        "repo": repo,
        "commit": _sha(commit),
        "folder": "chairs",
        "hash": packs.files_hash(files),
        **extra,
    }


def _list(*entries: dict, **extra) -> dict:
    return {"format": "home3d-pack-list", "version": 2, "made": "2026-12-22", "packs": list(entries), **extra}


class GitHub:
    """GitHub with one repository of packs (folder "chairs") at several commits, and the pack lists."""

    def __init__(self, mock: AiohttpClientMocker) -> None:
        self.mock = mock
        self.commits: dict[int, dict[str, str]] = {}
        self.branch = 0
        # the commits that are only in a stranger's copy of the repository
        self.foreign: set[int] = set()
        self.lists: dict[str, dict | None] = {}
        self.repo = "acme/packs"

    def serve(self) -> None:
        """Answer with what is set now (the calls so far are forgotten)."""
        self.mock.clear_requests()
        api, raw = f"https://api.github.com/repos/{self.repo}", f"https://raw.githubusercontent.com/{self.repo}"
        for url, body in self.lists.items():
            if body is None:
                self.mock.get(url, status=404)
            else:
                self.mock.get(url, text=json.dumps(body))
        for n, files in self.commits.items():
            sha = _sha(n)
            entries = [{"path": f"chairs/{p}", "type": "blob", "size": len(t)} for p, t in files.items()]
            for tree in (sha, _sha(n + 1000)):
                self.mock.get(f"{api}/git/trees/{tree}", json={"sha": tree, "tree": entries, "truncated": False})
            self.mock.get(f"{api}/compare/HEAD...{sha}", json={"status": "diverged" if n in self.foreign else "behind"})
            for path, text in files.items():
                self.mock.get(f"{raw}/{sha}/chairs/{path}", text=text)
            self.mock.get(f"{raw}/{sha}/dist/chairs.json", status=404)
        if self.branch:
            sha = _sha(self.branch)
            answer = {"sha": sha, "commit": {"tree": {"sha": _sha(self.branch + 1000)}}}
            self.mock.get(f"{api}/commits/main", json=answer)

    @property
    def asked(self) -> list[str]:
        return [str(url) for _method, url, _data, _headers in self.mock.mock_calls]


@pytest.fixture
def github(aioclient_mock: AiohttpClientMocker, monkeypatch: pytest.MonkeyPatch, no_pack_list: None) -> GitHub:
    monkeypatch.setattr(pack_index, "DEFAULT_LIST_URL", LIST_URL)
    return GitHub(aioclient_mock)


async def _client(hass: HomeAssistant, hass_ws_client):
    await async_setup_component(hass, "http", {})
    MockConfigEntry(domain=DOMAIN).add_to_hass(hass)
    assert await async_setup_component(hass, DOMAIN, {})
    await hass.async_block_till_done()
    return await hass_ws_client(hass)


async def _send(client, **msg) -> dict:
    await client.send_json_auto_id(msg)
    return await client.receive_json()


async def _call(client, **msg) -> dict:
    answer = await _send(client, **msg)
    assert answer["success"], answer
    return answer["result"]


async def _checked(client) -> dict:
    """The state of the chairs after a check."""
    status = await _call(client, type="home_3d/packs/check")
    return next(p for p in status["packs"] if p["id"] == "acme.chairs")


BRANCH_URL = "https://github.com/acme/packs/tree/main/chairs"


def _commit_url(n: int) -> str:
    return f"https://github.com/acme/packs/tree/{_sha(n)}/chairs"


# ---------------------------------------------------------------------------- reading


def test_a_v2_entry_becomes_an_entry_with_the_url_of_its_commit() -> None:
    ours = _entry(_files(pack_id="amluto.chairs"), 2, repo=OURS)
    found = read_list(json.dumps(_list(_entry(_files(), 1, needs=16, page="x"), ours)).encode(), official=True)
    first, second = found["packs"]
    assert first["url"] == _commit_url(1) and first["commit"] == _sha(1) and first["source"] == "community"
    assert "repo" not in first and "folder" not in first and first["previews"] == []
    assert second["source"] == "official" and second["trusted"]
    # another list vouches for nobody
    assert [p["trusted"] for p in read_index(json.dumps(_list(ours)).encode())] == [False]


@pytest.mark.parametrize(
    "bad",
    [
        {"commit": "main"},
        {"commit": "A" * 40},
        {"commit": _sha(1) + "\n"},
        {"hash": "sha256:" + "0" * 63},
        {"repo": "acme"},
        {"repo": "acme/packs/tree/main"},
        {"repo": "acme/.."},
        {"repo": "https://evil.example/x"},
        {"folder": "../other"},
        {"folder": "chairs/"},
        {"folder": "chairs?x=1"},
        {"folder": "a//b"},
        {"id": "Chairs"},
        {"name": "Cha\u202eirs"},
        {"release": 0},
    ],
)
def test_a_bad_v2_entry_is_left_out_alone(bad: dict) -> None:
    good = _entry(_files(pack_id="acme.good"), 1)
    found = read_index(json.dumps(_list({**_entry(_files(), 1), **bad}, good)).encode(), official=True)
    assert [p["id"] for p in found] == ["acme.good"]


def test_the_list_defines_the_sets() -> None:
    entries = [_entry(_files(pack_id=f"acme.{n}"), 1) for n in ("one", "two")]
    sets = [
        {
            "id": "both",
            "name": {"en": "Both", "de": "Beide"},
            "packs": ["acme.one", "acme.two", "acme.gone", "acme.one"],
        },
        {"id": "none", "name": {"en": "None"}, "packs": ["acme.gone"]},
        {"id": "both", "name": {"en": "Twice"}, "packs": ["acme.one"]},
        {"id": "bad name", "name": {"en": "Bad"}, "packs": ["acme.one"]},
        {"id": "hidden", "name": {"en": "Hid\u202eden"}, "packs": ["acme.one"]},
        "text",
    ]
    found = read_list(json.dumps(_list(*entries, sets=sets)).encode())
    assert found["sets"] == [{"id": "both", "name": {"en": "Both", "de": "Beide"}, "packs": ["acme.one", "acme.two"]}]


def test_a_later_list_is_refused_and_a_v1_list_has_no_sets() -> None:
    with pytest.raises(packs.PackError, match="version 2"):
        read_list(json.dumps({**_list(), "version": 3}).encode())
    v1 = {"format": "home3d-pack-index", "version": 1, "packs": [], "sets": [{"id": "x"}]}
    assert read_list(json.dumps(v1).encode()) == {"version": 1, "packs": [], "sets": [], "unread": set()}


def test_the_hash_does_not_depend_on_line_ends_or_the_licence_text() -> None:
    files = {**_files(), "pack.json": json.dumps(json.loads(_files()["pack.json"]), indent=1)}
    windows = {path: text.replace("\n", "\r\n") for path, text in files.items()}
    assert packs.files_hash(files) == packs.files_hash({**windows, "LICENSE": "MIT"})
    assert packs.files_hash(files) != packs.files_hash(_files(2))


async def test_the_default_list_is_v2_and_v1_where_there_is_none(
    hass: HomeAssistant, hass_ws_client, github: GitHub
) -> None:
    client = await _client(hass, hass_ws_client)
    v1_entry = {**_entry(_files(), 1), "url": BRANCH_URL, "source": "community"}
    v1 = {"format": "home3d-pack-index", "version": 1, "packs": [v1_entry]}
    github.lists = {LIST_URL: _list(_entry(_files(), 1)), DEFAULT_INDEX_URL: v1}
    github.serve()
    answer = await _call(client, type="home_3d/packs/index")
    assert answer["url"] == DEFAULT_INDEX_URL and answer["packs"][0]["url"] == _commit_url(1)
    assert github.asked == [LIST_URL]

    for missing in (None, {**_list(), "version": 3}):
        github.lists[LIST_URL] = missing
        github.serve()
        hass.data["home_3d_pack_updates"].index._kept.clear()
        answer = await _call(client, type="home_3d/packs/index", refresh=True)
        assert answer["version"] == 1 and answer["packs"][0]["url"] == BRANCH_URL
        assert github.asked == [LIST_URL, DEFAULT_INDEX_URL]


# ---------------------------------------------------------------------------- installing a listed commit


async def test_a_listed_commit_is_installed_only_with_the_listed_files(
    hass: HomeAssistant, hass_ws_client, github: GitHub
) -> None:
    client = await _client(hass, hass_ws_client)
    github.commits = {1: _files()}
    github.lists = {LIST_URL: _list(_entry(_files(2), 1))}
    github.serve()
    answer = await _send(client, type="home_3d/packs/preview_url", url=_commit_url(1))
    assert answer["error"]["code"] == "not_as_listed"

    github.lists = {LIST_URL: _list(_entry(_files(), 1))}
    github.serve()
    await _call(client, type="home_3d/packs/index", refresh=True)
    preview = await _call(client, type="home_3d/packs/preview_url", url=_commit_url(1))
    assert preview["listed"] and not preview["official"] and preview["warnings"] == []


async def test_our_own_listed_pack_needs_no_api_request(hass: HomeAssistant, hass_ws_client, github: GitHub) -> None:
    client = await _client(hass, hass_ws_client)
    files = _files(pack_id="amluto.chairs", publisher="Amluto Solutions Ltd")
    github.repo, github.commits = OURS, {1: files}
    github.lists = {LIST_URL: _list(_entry(files, 1, repo=OURS, folder="amluto.chairs"))}
    github.serve()
    github.mock.get(
        f"https://raw.githubusercontent.com/{OURS}/{_sha(1)}/dist/amluto.chairs.json", text=json.dumps({"files": files})
    )
    url = f"https://github.com/{OURS}/tree/{_sha(1)}/amluto.chairs"
    preview = await _call(client, type="home_3d/packs/preview_url", url=url)
    assert preview["official"] and preview["listed"]
    assert not any("api.github.com" in asked for asked in github.asked)


async def test_a_household_list_cannot_vouch_for_a_commit_behind_our_address(
    hass: HomeAssistant, hass_ws_client, github: GitHub
) -> None:
    client = await _client(hass, hass_ws_client)
    files = _files(pack_id="amluto.chairs", publisher="Amluto Solutions Ltd")
    github.repo, github.commits = OURS, {1: files}
    github.lists = {LIST_URL: _list(), OWN_LIST: _list(_entry(files, 1, repo=OURS))}
    github.serve()
    github.mock.get(f"https://api.github.com/repos/{OURS}/compare/HEAD...{_sha(1)}", json={"status": "diverged"})
    # the first answer registered wins: take the "behind" one away
    github.mock._mocks = [
        m for m in github.mock._mocks if "/compare/" not in str(m._url) or m is github.mock._mocks[-1]
    ]
    await _call(client, type="home_3d/packs/updates/settings", index_url=OWN_LIST)
    url = f"https://github.com/{OURS}/tree/{_sha(1)}/chairs"
    answer = await _send(client, type="home_3d/packs/preview_url", url=url)
    assert answer["error"]["code"] == "not_on_main"


# ---------------------------------------------------------------------------- updates


async def test_the_update_of_a_listed_pack_is_the_listed_commit(
    hass: HomeAssistant, hass_ws_client, github: GitHub
) -> None:
    client = await _client(hass, hass_ws_client)
    github.commits = {1: _files(), 2: _files(2), 3: _files(3)}
    github.lists, github.branch = {LIST_URL: _list(_entry(_files(), 1))}, 1
    github.serve()
    await _call(client, type="home_3d/packs/install_url", url=BRANCH_URL)

    # the author moved on; the list did not
    github.branch = 3
    github.serve()
    state = await _checked(client)
    assert "available" not in state and state["listed"]
    assert github.asked == [LIST_URL], "a listed pack costs no request of its own"

    github.lists = {LIST_URL: _list(_entry(_files(2), 2))}
    github.serve()
    state = await _checked(client)
    assert state["available"] == {"release": 2, "commit": _sha(2), "url": _commit_url(2)}

    # what the editor reviews is that commit, and it is the same place as the branch: no question
    preview = await _call(client, type="home_3d/packs/preview_url", url=_commit_url(2))
    assert preview["warnings"] == [] and preview["pack"]["release"] == 2
    await _call(client, type="home_3d/packs/install_url", url=_commit_url(2), commit=_sha(2))
    assert "available" not in await _checked(client)

    github.lists = {LIST_URL: _list(_entry(_files(3), 3))}
    github.serve()
    assert (await _checked(client))["available"]["url"] == _commit_url(3)


async def test_auto_update_takes_the_listed_commit(hass: HomeAssistant, hass_ws_client, github: GitHub) -> None:
    client = await _client(hass, hass_ws_client)
    github.commits = {1: _files(), 2: _files(2), 3: _files(3)}
    github.lists, github.branch = {LIST_URL: _list(_entry(_files(), 1))}, 1
    github.serve()
    await _call(client, type="home_3d/packs/install_url", url=BRANCH_URL)
    await _call(client, type="home_3d/packs/updates/settings", auto_update=True)

    github.lists, github.branch = {LIST_URL: _list(_entry(_files(2), 2))}, 3
    github.serve()
    state = await _checked(client)
    assert state["release"] == 2 and "error" not in state
    assert hass.data[DOMAIN].packs[0]["source"]["origin"]["commit"] == _sha(2)

    # files that are not the ones in the list are not installed
    github.lists = {LIST_URL: _list({**_entry(_files(2), 3), "release": 3})}
    github.serve()
    state = await _checked(client)
    assert state["release"] == 2 and "error" in state


async def test_a_pack_taken_out_of_the_list_gets_no_updates(
    hass: HomeAssistant, hass_ws_client, github: GitHub
) -> None:
    client = await _client(hass, hass_ws_client)
    github.commits = {1: _files(), 3: _files(3)}
    github.lists, github.branch = {LIST_URL: _list(_entry(_files(), 1))}, 1
    github.serve()
    await _call(client, type="home_3d/packs/install_url", url=BRANCH_URL)
    await _checked(client)

    github.lists, github.branch = {LIST_URL: _list()}, 3
    github.serve()
    for _again in range(2):
        state = await _checked(client)
        assert state["unlisted"] and "available" not in state and state["release"] == 1


async def test_without_the_list_a_listed_pack_does_not_go_back_to_its_branch(
    hass: HomeAssistant, hass_ws_client, github: GitHub
) -> None:
    client = await _client(hass, hass_ws_client)
    github.commits = {1: _files(), 3: _files(3)}
    github.lists, github.branch = {LIST_URL: _list(_entry(_files(), 1))}, 1
    github.serve()
    await _call(client, type="home_3d/packs/install_url", url=BRANCH_URL)
    await _checked(client)

    github.branch = 3
    github.serve()
    github.mock.clear_requests()
    github.mock.get(LIST_URL, status=500)
    # the copy kept in memory still answers for it
    assert "available" not in await _checked(client)
    hass.data["home_3d_pack_updates"].index._kept.clear()
    state = await _checked(client)
    assert "error" in state and "available" not in state


async def test_a_pack_outside_the_list_is_checked_as_before(
    hass: HomeAssistant, hass_ws_client, github: GitHub
) -> None:
    client = await _client(hass, hass_ws_client)
    github.commits = {1: _files(), 2: _files(2)}
    github.lists, github.branch = {LIST_URL: _list()}, 1
    github.serve()
    await _call(client, type="home_3d/packs/install_url", url=BRANCH_URL)
    github.branch = 2
    github.serve()
    state = await _checked(client)
    assert state["available"]["commit"] == _sha(2) and "url" not in state["available"]


async def test_a_check_without_a_list_v2_asks_for_it_once_and_not_for_v1(
    hass: HomeAssistant, hass_ws_client, github: GitHub
) -> None:
    client = await _client(hass, hass_ws_client)
    github.commits = {1: _files()}
    github.lists, github.branch = {LIST_URL: None}, 1
    github.serve()
    await _call(client, type="home_3d/packs/install_url", url=BRANCH_URL)
    state = await _checked(client)
    assert state["latest_release"] == 1 and "error" not in state
    for _again in range(2):
        await _call(client, type="home_3d/packs/preview_url", url=_commit_url(1))
    assert github.asked.count(LIST_URL) == 1 and DEFAULT_INDEX_URL not in github.asked


async def test_a_restored_pack_is_still_one_of_the_list(hass: HomeAssistant, hass_ws_client, github: GitHub) -> None:
    client = await _client(hass, hass_ws_client)
    github.commits = {1: _files(), 2: _files(2), 3: _files(3)}
    github.lists, github.branch = {LIST_URL: _list(_entry(_files(), 1))}, 1
    github.serve()
    await _call(client, type="home_3d/packs/install_url", url=BRANCH_URL)
    await _checked(client)
    data, updates = hass.data[DOMAIN], hass.data["home_3d_pack_updates"]
    backup = {**data.packs[0], "release": 2}
    packs_, replaced, skipped = updates.restore_plan([backup])
    assert packs_ and replaced and not skipped
    await data.async_set_packs(packs_)
    await updates.async_restored(replaced)

    github.lists, github.branch = {LIST_URL: _list()}, 3
    github.serve()
    state = await _checked(client)
    assert state["unlisted"] and "available" not in state


@pytest.mark.parametrize("answer", [{"status": 500}, {"status": 429}, {"text": "{half"}], ids=["500", "429", "broken"])
async def test_a_failing_list_is_asked_for_once_and_later_again(
    hass: HomeAssistant, hass_ws_client, github: GitHub, monkeypatch: pytest.MonkeyPatch, answer: dict
) -> None:
    """Not with every preview (#748)."""
    client = await _client(hass, hass_ws_client)
    github.commits = {n: _files() for n in range(1, 11)}
    github.serve()
    github.mock.get(LIST_URL, **answer)
    for n in range(1, 11):
        await client.send_json_auto_id({"type": "home_3d/packs/preview_url", "url": _commit_url(n)})
    for _n in range(1, 11):
        assert (await client.receive_json())["success"]
    assert github.asked.count(LIST_URL) == 1
    # the button asks at once, unless GitHub named a time
    await _send(client, type="home_3d/packs/index", refresh=True)
    assert github.asked.count(LIST_URL) == (1 if answer.get("status") == 429 else 2)
    later = pack_index.time.time() + 3700
    monkeypatch.setattr(pack_index.time, "time", lambda: later)
    asked = github.asked.count(LIST_URL)
    await _call(client, type="home_3d/packs/preview_url", url=_commit_url(1))
    assert github.asked.count(LIST_URL) == asked + 1


BAD_ENTRY = {**_entry(_files(), 1), "licence": "?"}


def _break(github: GitHub, how: str) -> None:
    """The default list is there no more, or not to be read."""
    text = {"not json": "{half", "later": json.dumps({**_list(), "version": 3}), "entry": json.dumps(_list(BAD_ENTRY))}
    github.lists = {}
    github.serve()
    github.mock.get(LIST_URL, **({"text": text[how]} if how in text else {"status": int(how)}))


@pytest.mark.parametrize("how", ["not json", "later", "entry", "500"])
async def test_a_pack_never_looked_for_in_the_list_waits_for_it(
    hass: HomeAssistant, hass_ws_client, github: GitHub, how: str
) -> None:
    """It could be a listed one: its author's branch is no answer (#746)."""
    client = await _client(hass, hass_ws_client)
    github.commits = {1: _files(), 3: _files(3)}
    github.lists, github.branch = {LIST_URL: None}, 1
    github.serve()
    await _call(client, type="home_3d/packs/install_url", url=BRANCH_URL)
    await _call(client, type="home_3d/packs/updates/settings", auto_update=True)
    github.branch = 3
    _break(github, how)
    state = await _checked(client)
    assert state["release"] == 1 and "available" not in state and state["error"].startswith("offline")


@pytest.mark.parametrize("how", ["not json", "later", "entry", "404"])
async def test_a_broken_list_does_not_replace_the_good_copy(
    hass: HomeAssistant, hass_ws_client, github: GitHub, how: str
) -> None:
    client = await _client(hass, hass_ws_client)
    github.commits = {1: _files(), 3: _files(3)}
    github.lists, github.branch = {LIST_URL: _list(_entry(_files(), 1))}, 1
    github.serve()
    await _call(client, type="home_3d/packs/install_url", url=BRANCH_URL)
    await _checked(client)
    github.branch = 3
    _break(github, how)
    github.mock.get(DEFAULT_INDEX_URL, json={"format": "home3d-pack-index", "version": 1, "packs": []})
    if how != "entry":
        shown = await _call(client, type="home_3d/packs/index", refresh=True)
        assert shown["stale"] and [p["id"] for p in shown["packs"]] == ["acme.chairs"]
    state = await _checked(client)
    assert state["release"] == 1 and "available" not in state and "unlisted" not in state


async def test_a_pack_known_to_be_outside_the_list_does_not_need_it(
    hass: HomeAssistant, hass_ws_client, github: GitHub
) -> None:
    client = await _client(hass, hass_ws_client)
    github.commits = {1: _files(), 2: _files(2)}
    github.lists, github.branch = {LIST_URL: _list()}, 1
    github.serve()
    await _call(client, type="home_3d/packs/install_url", url=BRANCH_URL)
    assert "outside" not in await _checked(client)
    github.branch = 2
    _break(github, "500")
    assert (await _checked(client))["available"]["release"] == 2


async def test_a_strangers_commit_in_a_household_list_is_a_question_and_no_auto_update(
    hass: HomeAssistant, hass_ws_client, github: GitHub
) -> None:
    """Any list can name a commit of a fork under another account's address (#743)."""
    client = await _client(hass, hass_ws_client)
    github.commits, github.foreign = {1: _files(), 2: _files(2)}, {2}
    github.lists, github.branch = {LIST_URL: _list(), OWN_LIST: _list(_entry(_files(2), 2))}, 1
    github.serve()
    await _call(client, type="home_3d/packs/install_url", url=BRANCH_URL)
    await _call(client, type="home_3d/packs/updates/settings", index_url=OWN_LIST, auto_update=True)
    preview = await _call(client, type="home_3d/packs/preview_url", url=_commit_url(2))
    assert preview["warnings"] == ["foreign_commit"] and preview["listed"]
    state = await _checked(client)
    assert state["release"] == 1 and state["available"]["url"] == _commit_url(2)


# ---------------------------------------------------------------------------- the tool


def _git(root: Path, *args: str) -> str:
    identity = ["-c", "user.name=Test", "-c", "user.email=test@example.invalid", "-c", "core.autocrlf=false"]
    done = subprocess.run(["git", "-C", str(root), *identity, *args], capture_output=True, text=True, check=True)
    return done.stdout.strip()


def _commit(root: Path, text: str) -> str:
    _git(root, "add", "-A")
    _git(root, "commit", "-q", "-m", text)
    return _git(root, "rev-parse", "HEAD")


def _write(root: Path, pack_id: str, release: int = 1) -> None:
    (root / pack_id).mkdir(exist_ok=True)
    for path, text in _files(release, pack_id).items():
        (root / pack_id / path).write_text(text, encoding="utf-8", newline="\n")


def _write_index(root: Path, **releases: int) -> None:
    listed = [
        {**_entry(_files(release, f"amluto.{name}"), 0), "url": "u", "source": "official"}
        for name, release in releases.items()
    ]
    for entry in listed:
        for field in ("repo", "commit", "folder", "hash"):
            del entry[field]
    (root / "index.json").write_text(json.dumps({"packs": listed}), encoding="utf-8")


def test_the_tool_makes_dist_and_a_list_of_the_commits(tmp_path: Path) -> None:
    import build_list

    _git(tmp_path, "init", "-q")
    for name in ("one", "two"):
        _write(tmp_path, f"amluto.{name}")
    _write_index(tmp_path, one=1, two=1)
    sets = tmp_path / "sets.json"
    sets.write_text(json.dumps({"sets": [{"id": "s", "name": {"en": "S"}, "packs": ["amluto.two", "amluto.no"]}]}))
    assert build_list.write_dist(tmp_path, packs) == ["amluto.one.json", "amluto.two.json"]
    assert build_list.write_dist(tmp_path, packs) == []
    with pytest.raises(build_list.ListError):
        build_list.build_list(tmp_path, packs, sets)  # nothing is committed yet
    first = _commit(tmp_path, "packs")
    _write(tmp_path, "amluto.two", 2)
    _write_index(tmp_path, one=1, two=2)
    assert build_list.problems_of(tmp_path, packs, sets) == ["dist is not what the pack folders give: amluto.two.json"]
    build_list.write_dist(tmp_path, packs)
    second = _commit(tmp_path, "two, release 2")

    made = build_list.build_list(tmp_path, packs, sets)
    path = tmp_path / build_list.LIST_FILE
    path.parent.mkdir(parents=True)
    path.write_text(build_list.text_of(made), encoding="utf-8", newline="\n")
    _commit(tmp_path, "list")
    assert build_list.problems_of(tmp_path, packs, sets) == []

    # Home 3D reads what the tool wrote, and the hash is the one of the files
    found = read_list(path.read_bytes(), official=True)
    assert [p["commit"] for p in found["packs"]] == [first, second]
    assert found["packs"][1]["hash"] == packs.files_hash(_files(2, "amluto.two"))
    assert found["packs"][1]["source"] == "official" and found["sets"][0]["packs"] == ["amluto.two"]

    (tmp_path / "dist" / "amluto.gone.json").write_text("{}")
    assert build_list.stale_dist(tmp_path, build_list.built_dist(tmp_path, packs)) == ["amluto.gone.json"]


def test_the_tool_refuses_what_it_cannot_name(tmp_path: Path) -> None:
    import build_list

    whole, shallow = tmp_path / "whole", tmp_path / "shallow"
    whole.mkdir()
    _git(whole, "init", "-q")
    _write(whole, "amluto.one")
    _write_index(whole, one=1)
    _commit(whole, "packs")
    build_list.write_dist(whole, packs)
    _commit(whole, "dist")
    _git(tmp_path, "clone", "-q", "--depth", "1", whole.as_uri(), str(shallow))
    with pytest.raises(build_list.ListError, match="history"):
        build_list.build_list(shallow, packs)

    _write_index(whole, one=2)
    with pytest.raises(build_list.ListError, match="out of date"):
        build_list.build_list(whole, packs)
    _write_index(whole, one=1, theirs=1)
    with pytest.raises(build_list.ListError, match="other repositories"):
        build_list.build_list(whole, packs)


def test_the_sets_of_this_repository_name_packs_that_exist() -> None:
    import build_list
    from pack_source import PACKS

    sets = json.loads(build_list.SETS_FILE.read_text(encoding="utf-8"))["sets"]
    listed = {pack_id for one in sets for pack_id in one["packs"]}
    assert listed <= {folder.name for folder in build_list.pack_folders(PACKS)}
    assert [pack_index.SET_SCHEMA(one) for one in sets] == sets
