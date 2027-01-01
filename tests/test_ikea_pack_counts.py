"""Catalogue counts follow the UK recipes, including variants and historic extra sizes."""

from pathlib import Path

import gen_ikea_next
import ikea_counts
import pack_builder
import pytest


def test_uk_catalogue_is_current() -> None:
    assert ikea_counts.CATALOGUE.read_bytes() == ikea_counts.catalogue_text(), "Run tools/build_bundled.py"


def test_uk_catalogue_counts_each_recipe_once(tmp_path: Path) -> None:
    doc = """# Catalogue

Models: stale

| 1 | Chair | SAMPLE | `seating` | planned |
| 2 | Chair (more sizes) | SAMPLE | `seating` | planned <!-- slim_* --> |
"""
    for key in ("chair", "slim_1", "slim_2"):
        (tmp_path / f"{key}.json").write_text(
            f'{{"id": "{key}", "ikea": "SAMPLE", "group": "seating"}}', encoding="utf-8"
        )
    counted = ikea_counts.recount(doc, tmp_path)
    assert "Models: 1 (2 catalogue rows). Done: 1 (3 items)." in counted
    assert "done, 1 item |" in counted
    assert "done, 2 items <!-- slim_* --> |" in counted
    assert ikea_counts.recount(counted, tmp_path) == counted
    with pytest.raises(ValueError, match="Multiple catalogue rows"):
        ikea_counts.recount(doc + doc.splitlines()[-1], tmp_path)
    with pytest.raises(ValueError, match="Missing catalogue rows"):
        ikea_counts.recount(doc.replace("SAMPLE", "OTHER", 1), tmp_path)


def test_expansion_recipes_match_pack_files() -> None:
    """A changed size or variant must be regenerated and cannot silently overwrite another."""
    seen = set()
    for item in gen_ikea_next.build():
        assert item.id not in seen
        seen.add(item.id)
        path = ikea_counts.PACK / item.group / f"{item.id}.json"
        assert path.read_text(encoding="utf-8") == pack_builder.dump_item(item.data()), item.id


def test_thin_floor_coverings_keep_measured_height() -> None:
    for item in gen_ikea_next.build():
        if item.meta["ikea"] in {"STRÖG", "ÖSTERILD"}:
            assert item.H == 0.01
            top = max(p["y"] + p["h"] for p in item.parts)
            assert top * item.H == pytest.approx(0.007)
