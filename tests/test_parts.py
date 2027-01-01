"""A part that cannot start never stops the house (parts.py): it says so in the log and on the Repairs page."""

from __future__ import annotations

import asyncio
import json
from pathlib import Path
import shutil
import subprocess
import sys
from unittest.mock import patch

from homeassistant.config_entries import ConfigEntryState
from homeassistant.core import HomeAssistant
from homeassistant.helpers import issue_registry as ir
from homeassistant.setup import async_setup_component
import pytest
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.home_3d import parts
from custom_components.home_3d.const import DATA_EDITORS, DATA_PACK_UPDATES, DATA_PETS, DOMAIN
from custom_components.home_3d.locate.service import DATA_LOCATE
from tests.test_backup import _named, _with_a_pack

ROOT = Path(__file__).resolve().parent.parent
FOLDER = ROOT / "custom_components" / "home_3d"
# the step of each part that fails in the tests, and where the part keeps its data
STEPS = {
    "packs": ("custom_components.home_3d.pack_updates.PackUpdates.async_load", DATA_PACK_UPDATES),
    "editors": ("custom_components.home_3d.editors.Editors.async_load", DATA_EDITORS),
    "locate": ("custom_components.home_3d.locate.service.LocateService.async_load", DATA_LOCATE),
    "pets": ("custom_components.home_3d.pets.PetRoutines.start", DATA_PETS),
    "agent": ("custom_components.home_3d.agent.async_setup_agent", None),
    "voice": ("custom_components.home_3d.voice.VoiceSettings.async_load", None),
    "card": ("custom_components.home_3d.async_schedule_card_resource", None),
}


async def _start(hass: HomeAssistant) -> MockConfigEntry:
    await async_setup_component(hass, "http", {})
    entry = MockConfigEntry(domain=DOMAIN, data={})
    entry.add_to_hass(hass)
    await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    return entry


async def _building(hass: HomeAssistant, client) -> dict:
    await client.send_json_auto_id({"type": "home_3d/building/get"})
    return await client.receive_json()


def _issues(hass: HomeAssistant) -> set[str]:
    return {issue_id for domain, issue_id in ir.async_get(hass).issues if domain == DOMAIN}


@pytest.mark.parametrize("part", STEPS)
async def test_a_part_that_fails_leaves_the_house(
    hass: HomeAssistant, mock_frontend, hass_ws_client, caplog: pytest.LogCaptureFixture, part: str
) -> None:
    step, key = STEPS[part]
    with patch(step, side_effect=RuntimeError("boom *now*")):
        entry = await _start(hass)
    assert entry.state is ConfigEntryState.LOADED
    assert mock_frontend["register"].await_count == 1
    assert (await _building(hass, await hass_ws_client(hass)))["success"]
    # what it had started is gone again
    assert key is None or key not in hass.data
    # said once, with both versions, and plainly on the Repairs page
    assert _issues(hass) == {f"part_{part}"}
    issue = ir.async_get(hass).async_get_issue(DOMAIN, f"part_{part}")
    assert issue.translation_placeholders["error"] == "RuntimeError: boom now"
    told = [r for r in caplog.records if r.levelname == "ERROR" and f"The part '{part}' did not start" in r.message]
    assert len(told) == 1
    assert "Home Assistant 20" in told[0].message

    # it works again after a reload, and the message goes
    assert await hass.config_entries.async_reload(entry.entry_id)
    await hass.async_block_till_done()
    assert entry.state is ConfigEntryState.LOADED
    assert _issues(hass) == set()
    assert key is None or key in hass.data
    assert await hass.config_entries.async_unload(entry.entry_id)


@pytest.mark.parametrize("part", parts.MODULES)
async def test_a_part_whose_modules_do_not_load(
    hass: HomeAssistant, mock_frontend, hass_ws_client, monkeypatch: pytest.MonkeyPatch, part: str
) -> None:
    monkeypatch.setitem(parts.broken, part, ImportError("cannot import name 'gone'"))
    entry = await _start(hass)
    assert entry.state is ConfigEntryState.LOADED
    assert _issues(hass) == {f"part_{part}"}
    assert (await _building(hass, await hass_ws_client(hass)))["success"]
    assert await hass.config_entries.async_reload(entry.entry_id)
    assert await hass.config_entries.async_remove(entry.entry_id)


async def test_a_part_that_hangs(hass: HomeAssistant, mock_frontend, monkeypatch: pytest.MonkeyPatch) -> None:
    async def hang(*_args) -> None:
        await asyncio.sleep(3600)

    monkeypatch.setattr(parts.Parts.async_start, "__defaults__", (0.05,))
    monkeypatch.setattr("custom_components.home_3d.voice.async_setup_voice", hang)
    entry = await _start(hass)
    assert entry.state is ConfigEntryState.LOADED
    assert _issues(hass) == {"part_voice"}


async def test_the_core_says_which_versions(
    hass: HomeAssistant, mock_frontend, caplog: pytest.LogCaptureFixture
) -> None:
    with patch("custom_components.home_3d.FloorplanData.async_load", side_effect=RuntimeError("boom")):
        entry = await _start(hass)
    assert entry.state is ConfigEntryState.SETUP_ERROR
    assert "did not start on Home Assistant 20" in caplog.text


async def test_the_sensors_go_when_the_start_fails_after_them(
    hass: HomeAssistant, mock_frontend, caplog: pytest.LogCaptureFixture
) -> None:
    """Home Assistant keeps the platforms of a failed start: the next start would leave them on the old service."""
    with patch("custom_components.home_3d._async_register_panel", side_effect=RuntimeError("boom")):
        entry = await _start(hass)
    assert entry.state is ConfigEntryState.SETUP_ERROR
    assert await hass.config_entries.async_reload(entry.entry_id)
    await hass.async_block_till_done()
    assert entry.state is ConfigEntryState.LOADED
    assert "already been setup" not in caplog.text
    assert _issues(hass) == set()


async def test_the_sensors_go_when_they_hang(
    hass: HomeAssistant, mock_frontend, monkeypatch: pytest.MonkeyPatch, caplog: pytest.LogCaptureFixture
) -> None:
    # Home Assistant shields the start of a platform: it goes on until this is set
    over = asyncio.Event()

    async def hang(*_args) -> None:
        await over.wait()

    with monkeypatch.context() as only_now:
        only_now.setattr(parts.Parts.async_start, "__defaults__", (0.2,))
        only_now.setattr("custom_components.home_3d.sensor.async_setup_entry", hang)
        entry = await _start(hass)
    assert entry.state is ConfigEntryState.LOADED
    assert _issues(hass) == {"part_locate"}
    over.set()
    assert await hass.config_entries.async_reload(entry.entry_id)
    await hass.async_block_till_done()
    assert "already been setup" not in caplog.text
    assert _issues(hass) == set()


async def test_a_stopped_start_leaves_nothing_behind(hass: HomeAssistant) -> None:
    stopped: list[str] = []

    async def setup(keep: parts.Keep) -> None:
        keep(lambda: stopped.append("timer"))
        raise asyncio.CancelledError

    entry = MockConfigEntry(domain=DOMAIN, data={})
    with pytest.raises(asyncio.CancelledError):
        await parts.Parts(hass, entry, {"version": "1", "ha_version": "2"}).async_start("pets", setup)
    assert stopped == ["timer"]


async def test_no_packs_are_restored_without_their_checks(hass: HomeAssistant, mock_frontend, hass_ws_client) -> None:
    client, pack = await _with_a_pack(hass, hass_ws_client)
    entry = hass.config_entries.async_entries(DOMAIN)[0]
    with patch(STEPS["packs"][0], side_effect=RuntimeError("boom")):
        assert await hass.config_entries.async_reload(entry.entry_id)
    before = (await _building(hass, client))["result"]["revision"]
    await client.send_json_auto_id({"type": "home_3d/backup/import", "building": _named("Restored"), "packs": [pack]})
    assert (await client.receive_json())["error"]["code"] == "not_loaded"
    assert (await _building(hass, client))["result"]["revision"] == before
    # a backup without packs comes back
    await client.send_json_auto_id({"type": "home_3d/backup/import", "building": _named("Restored")})
    assert (await client.receive_json())["success"]


async def test_removing_clears_the_page_and_the_recordings(
    hass: HomeAssistant, mock_frontend, monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> None:
    monkeypatch.setitem(parts.broken, "locate", ImportError("gone"))
    hass.config.config_dir = str(tmp_path)
    (tmp_path / "home_3d_locate").mkdir()
    entry = await _start(hass)
    assert _issues(hass) == {"part_locate"}
    assert await hass.config_entries.async_remove(entry.entry_id)
    await hass.async_block_till_done()
    assert _issues(hass) == set()
    assert not (tmp_path / "home_3d_locate").exists()


@pytest.mark.parametrize("module", ["locate/engine.py", "pets.py", "agent/tools.py", "voice.py", "timetravel_rows.py"])
def test_the_core_loads_without_a_part(tmp_path: Path, module: str) -> None:
    """A real broken file, in a fresh Python: the integration, its commands and its config flow still load."""
    copy = tmp_path / "home_3d_copy"
    big = shutil.ignore_patterns("frontend", "bundled_packs", "bundled_languages", "licenses", "brand", "__pycache__")
    shutil.copytree(FOLDER, copy, ignore=big)
    (copy / module).write_text("from homeassistant.core import gone_in_a_later_version\n", "utf-8")
    code = "import home_3d_copy as h, home_3d_copy.config_flow; print(sorted(h.parts.broken))"
    done = subprocess.run([sys.executable, "-c", code], cwd=tmp_path, capture_output=True, text=True, check=False)
    assert done.returncode == 0, done.stderr
    assert module.split("/")[0].removesuffix(".py").removesuffix("_rows") in done.stdout


def test_every_part_has_its_words() -> None:
    wanted = {f"part_{part}" for part in (*STEPS, "timetravel")}
    for file in (FOLDER / "strings.json", *sorted((FOLDER / "translations").glob("*.json"))):
        issues = json.loads(file.read_text("utf-8")).get("issues", {})
        assert set(issues) == wanted, file.name
        for text in issues.values():
            assert all(f"{{{name}}}" in text["description"] for name in ("version", "ha_version", "error")), file.name
