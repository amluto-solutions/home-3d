"""The furniture packs that ship: one built file per pack (tools/build_bundled.py), read at start without a check."""

from __future__ import annotations

import json
from pathlib import Path
import shutil
from typing import Any
from unittest.mock import patch

import build_bundled
from pack_source import PACKS
import pytest

from custom_components.home_3d import packs


@pytest.fixture(scope="module")
def built() -> dict[str, bytes]:
    """What the build writes now."""
    return build_bundled.build()


def test_the_built_files_are_up_to_date(built: dict[str, bytes]) -> None:
    """The proof that lets Home 3D read them without a check: they are what the checked folders in packs/ give."""
    assert build_bundled.out_of_date(built) == [], "run python tools/build_bundled.py and commit the result"


def test_home_3d_reads_what_the_check_of_the_folders_returns() -> None:
    loaded = packs.load_bundled()
    assert [p["id"] for p in loaded] == sorted(build_bundled.SHIPPED)
    for pack in loaded:
        checked: dict[str, Any] = packs.verify_folder(packs.read_folder(PACKS / pack["id"]))
        assert pack == {**checked, "bundled": True}, pack["id"]
        # equal is not enough: 1 == 1.0, but the fingerprints in plans tell them apart
        assert packs.pack_hash(pack) == packs.pack_hash(checked), pack["id"]


def test_reading_the_built_files_checks_no_item() -> None:
    with patch.object(packs, "_check", side_effect=AssertionError("checked")):
        assert len(packs.load_bundled()) == len(build_bundled.SHIPPED)


def test_a_built_file_has_one_item_per_line(built: dict[str, bytes]) -> None:
    for name, data in built.items():
        assert b"\r" not in data and data.endswith(b"\n]}\n"), name
        items = [json.loads(line.rstrip(",")) for line in data.decode().splitlines()[1:-1]]
        assert items == json.loads(data)["items"], name


def test_the_list_of_shipped_packs_decides_what_is_written(tmp_path: Path) -> None:
    out = tmp_path / "bundled_packs"
    built = build_bundled.build(shipped=("amluto.makers", "amluto.games"))
    assert build_bundled.out_of_date(built, out) == ["amluto.games.json", "amluto.makers.json"]
    out.mkdir()
    for name, data in built.items():
        (out / name).write_bytes(data)
    assert build_bundled.out_of_date(built, out) == []
    (out / "amluto.games.json").write_bytes(b"{}")
    (out / "amluto.gone.json").write_bytes(b"{}")
    (out / "amluto.living").mkdir()
    assert build_bundled.out_of_date(built, out) == ["amluto.games.json", "amluto.gone.json", "amluto.living"]


def test_a_pack_that_does_not_check_is_not_built(tmp_path: Path) -> None:
    shutil.copytree(PACKS / "amluto.workshop", tmp_path / "amluto.workshop")
    item = next((tmp_path / "amluto.workshop").glob("*/*.json"))
    item.write_text(json.dumps({**json.loads(item.read_text(encoding="utf-8")), "size": [1, 1]}), encoding="utf-8")
    with pytest.raises(build_bundled.fp3dpack.packs.PackError, match=item.name):
        build_bundled.build(tmp_path, ("amluto.workshop",))


def test_a_file_that_cannot_be_read_is_left_out(tmp_path: Path, caplog: pytest.LogCaptureFixture) -> None:
    """Also: the pack folders an older version left next to the files are not read."""
    shutil.copyfile(packs.BUNDLED_DIR / "amluto.living.json", tmp_path / "amluto.living.json")
    (tmp_path / "amluto.cut.json").write_text('{"id": "amluto.cut", "items": [', encoding="utf-8")
    (tmp_path / "amluto.list.json").write_text("[1]", encoding="utf-8")
    shutil.copytree(PACKS / "amluto.workshop", tmp_path / "amluto.workshop")
    assert [p["id"] for p in packs.load_bundled(tmp_path)] == ["amluto.living"]
    assert "amluto.cut.json" in caplog.text and "amluto.list.json" in caplog.text
    assert packs.load_bundled(tmp_path / "missing") == []


def test_a_dist_file_holds_the_files_of_a_folder(tmp_path: Path) -> None:
    source = tmp_path / "packs"
    shutil.copytree(PACKS / "amluto.workshop", source / "amluto.workshop")
    assert build_bundled.write_dist(tmp_path / "dist", source) == 1
    dist = json.loads((tmp_path / "dist" / "amluto.workshop.json").read_bytes())
    assert dist == {"files": packs.read_folder(PACKS / "amluto.workshop")}


def test_the_offered_languages_are_up_to_date() -> None:
    made = build_bundled.languages_text()
    assert build_bundled.LANGUAGES.read_bytes() == made, "run python tools/build_bundled.py"
    # a few texts for each, nothing more: it is read at every start
    assert len(made) < 20_000
