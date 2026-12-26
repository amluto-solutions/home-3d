"""Packs on a full disk (#796): Home Assistant only logs that a store could not be written, so Home 3D looks itself.

No test fills a disk: the functions that ask and write are made to answer like a full one.
"""

from __future__ import annotations

from collections import namedtuple
from collections.abc import Generator
from contextlib import contextmanager
import errno
import json
from pathlib import Path
from unittest.mock import patch

from homeassistant.core import HomeAssistant
from homeassistant.helpers.storage import Store
from homeassistant.util.file import WriteError
import pytest
from pytest_homeassistant_custom_component.test_util.aiohttp import AiohttpClientMocker

from custom_components.home_3d import sure_store
from custom_components.home_3d.const import DATA_PACK_UPDATES, DOMAIN
from custom_components.home_3d.packs import PackError
from custom_components.home_3d.storage import FloorplanData
from custom_components.home_3d.sure_store import RESERVE_BYTES, SureStore, check_room, stored_bytes
from tests.test_pack_add import _add, _client, _codes, _files, _github, _send, _wanted

Usage = namedtuple("Usage", "total used free")
# the tests of Home Assistant keep every store in memory: its own writing, before that
WRITE = Store._async_write_data


@pytest.fixture
def config_dir(hass: HomeAssistant, tmp_path: Path) -> Generator[Path]:
    """Stores are written to a folder of their own, as at home."""
    hass.config.config_dir = str(tmp_path)
    with patch.object(Store, "_async_write_data", WRITE):
        yield tmp_path


@contextmanager
def _free(free: int) -> Generator[None]:
    with patch.object(sure_store.shutil, "disk_usage", return_value=Usage(10**12, 0, free)):
        yield


@contextmanager
def _write_fails(code: int = errno.ENOSPC, only: str = "home_3d.packs") -> Generator[None]:
    """Home Assistant's own writing fails for one file, as it does when the disk has no room after all."""
    from homeassistant.helpers import storage

    def refused(name: str, write):
        def go(filename: str, *args, **kwargs) -> None:
            if not filename.endswith(only):
                return write(filename, *args, **kwargs)
            cause = OSError(code, "No space left on device")
            raise WriteError(cause) from cause

        return patch.object(storage, name, go)

    names = ("write_utf8_file", "write_utf8_file_atomic")
    with refused(names[0], getattr(storage, names[0])), refused(names[1], getattr(storage, names[1])):
        yield


def test_the_room_counts_the_whole_new_file_and_a_reserve(tmp_path: Path) -> None:
    file = tmp_path / "home_3d.packs"
    packs = [{"id": "acme.one", "items": [{"id": "chair", "name": {"en": "Chair ½"}, "parts": [{"x": 1}] * 50}]}]
    before = {"version": 1, "data": {"packs": packs}}
    text = json.dumps(before, indent=2, ensure_ascii=False).encode()
    # what Home Assistant writes for these packs, without the few lines around them
    assert 0 <= len(text) - stored_bytes(packs) < 200
    file.write_bytes(text)
    needed = len(text) + stored_bytes(packs) + RESERVE_BYTES
    with _free(needed):
        check_room(str(file), packs)
    with _free(needed - 1), pytest.raises(PackError) as refused:
        check_room(str(file), packs)
    assert refused.value.code == "no_space" and "MB free" in refused.value.detail
    # nothing is there yet, or the disk does not answer: the write tells
    with _free(stored_bytes(packs) + RESERVE_BYTES):
        check_room(str(tmp_path / "new"), packs)
    check_room(str(tmp_path / "no folder" / "new"), packs)


async def test_a_store_says_that_it_was_not_written(hass: HomeAssistant, config_dir: Path) -> None:
    store = SureStore(hass, 1, "home_3d.packs")
    await store.async_save_sure({"packs": [1]})
    file = Path(store.path)
    assert json.loads(file.read_text())["data"] == {"packs": [1]}
    for code, said in ((errno.ENOSPC, "no_space"), (errno.EDQUOT, "no_space"), (errno.EACCES, "other")):
        with _write_fails(code), pytest.raises(PackError) as refused:
            await store.async_save_sure({"packs": [2]})
        assert refused.value.code == said
        assert json.loads(file.read_text())["data"] == {"packs": [1]}, "the file before stays"
    # something that is no JSON is not written either
    with pytest.raises(PackError):
        await store.async_save_sure({"packs": object()})
    await store.async_save_sure({"packs": [3]})
    assert json.loads(file.read_text())["data"] == {"packs": [3]}


async def test_a_write_that_fails_leaves_no_half_file(hass: HomeAssistant, config_dir: Path) -> None:
    """Home Assistant's plain way to write leaves its half-written file behind, and the full disk stays full."""
    store = FloorplanData(hass)._pack_store
    await store.async_save_sure({"packs": [1]})
    full = OSError(errno.ENOSPC, "No space left on device")
    with patch("atomicwrites._proper_fsync", side_effect=full), pytest.raises(PackError) as refused:
        await store.async_save_sure({"packs": [2]})
    assert refused.value.code == "no_space"
    folder = Path(store.path).parent
    assert [p.name for p in folder.iterdir()] == ["home_3d.packs"]


async def test_a_full_disk_adds_nothing_and_says_so(
    hass: HomeAssistant, hass_ws_client, aioclient_mock: AiohttpClientMocker, config_dir: Path
) -> None:
    client = await _client(hass, hass_ws_client)
    urls = _github(aioclient_mock, _files("acme.one"), _files("acme.two"), _files("acme.red", kind="style"))
    data = hass.data[DOMAIN]
    assert _codes(await _add(client, _wanted(urls[0]))) == ["ok"]
    here = data.packs
    kept = Path(data._pack_store.path).read_bytes()
    for full in (_free(RESERVE_BYTES), _write_fails()):
        with full:
            results = await _add(client, *map(_wanted, urls[1:]))
            assert _codes(results) == ["no_space"] * 2
            # one pack by its address says it as well
            answer = await _send(client, type="home_3d/packs/install_url", url=urls[1], confirm=True)
            assert answer["error"]["code"] == "no_space"
        assert data.packs is here, "in memory as in the file"
        assert Path(data._pack_store.path).read_bytes() == kept
        assert not [s for s in data.pack_styles if s["id"] == "acme.red"]
    # some room again: "Try again" adds them
    assert _codes(await _add(client, *map(_wanted, urls[1:]))) == ["ok"] * 2
    assert {p["id"] for p in data.packs} == {"acme.one", "acme.two", "acme.red"}


async def test_packs_that_waited_and_were_not_written_are_not_here(
    hass: HomeAssistant, hass_ws_client, aioclient_mock: AiohttpClientMocker, config_dir: Path
) -> None:
    client = await _client(hass, hass_ws_client)
    names = ["acme.one", "acme.two", "acme.three"]
    urls = _github(aioclient_mock, *map(_files, names))
    data = hass.data[DOMAIN]
    assert _codes(await _add(client, _wanted(urls[0]))) == ["ok"]
    for url in urls[1:]:
        answer = await _send(client, type="home_3d/packs/install_many", packs=[_wanted(url)], later=True)
        assert _codes(answer["result"]["results"]) == ["ok"]
    with _write_fails():
        answer = (await _send(client, type="home_3d/packs/write", packs=names))["result"]
    assert answer["missing"] == names[1:] and answer["error"]["code"] == "no_space"
    file = json.loads(Path(data._pack_store.path).read_text())["data"]["packs"]
    assert [p["id"] for p in data.packs] == [p["id"] for p in file] == names[:1]
    # what waits counts as well when the next one asks for room
    room = Path(data._pack_store.path).stat().st_size + RESERVE_BYTES
    with _free(room + 3 * stored_bytes(file) // 2):
        for url, code in zip(urls[1:], ("ok", "no_space"), strict=True):
            answer = await _send(client, type="home_3d/packs/install_many", packs=[_wanted(url)], later=True)
            assert _codes(answer["result"]["results"]) == [code]
    answer = (await _send(client, type="home_3d/packs/write", packs=names[:2]))["result"]
    assert answer == {"missing": []}


async def test_an_update_that_was_not_written_leaves_the_release_before(
    hass: HomeAssistant, hass_ws_client, aioclient_mock: AiohttpClientMocker, config_dir: Path
) -> None:
    client = await _client(hass, hass_ws_client)
    [url] = _github(aioclient_mock, _files("acme.one"))
    assert _codes(await _add(client, _wanted(url))) == ["ok"]
    updates = hass.data[DATA_PACK_UPDATES]
    aioclient_mock.clear_requests()
    updates.kept.clear()
    [url] = _github(aioclient_mock, _files("acme.one", release=2))
    with _write_fails():
        assert _codes(await _add(client, _wanted(url))) == ["no_space"]
    assert [p["release"] for p in hass.data[DOMAIN].packs] == [1]
    assert updates.previous == {}, "nothing to roll back to"
    assert _codes(await _add(client, _wanted(url))) == ["ok"]
    assert updates.previous["acme.one"]["release"] == 1
