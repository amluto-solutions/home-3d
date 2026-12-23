"""The rules and the test packs that the packs website shares with us (docs/packs.md, "The packs website")."""

from __future__ import annotations

import json

import export_rules
import pack_vectors
import pytest

from custom_components.home_3d import packs


def test_the_exported_rules_are_todays() -> None:
    """When this fails: run tools/export_rules.py as its help says, and tell the website (README there, "New rules")."""
    said = json.loads((pack_vectors.FOLDER / "rules.json").read_text(encoding="utf-8"))
    now = json.loads(export_rules.text_of(export_rules.rules_of(packs=packs)))
    # a new version alone changes no rule
    del said["home3d"], now["home3d"]
    assert said == now


@pytest.mark.parametrize("name", ["hostile.jsonl", "fields.jsonl.gz", "names.jsonl", "random.jsonl.gz"])
def test_home_3d_still_says_the_same_of_the_test_packs(name: str) -> None:
    """Both libraries Home 3D runs on: an ordinary run has voluptuous, one with Home Assistant 2026.9 has Probatio."""
    found = list(pack_vectors.differences(pack_vectors.FOLDER / name, packs))
    assert [(case.get("about") or case.get("name"), now) for case, now in found[:10]] == []


def test_a_rule_the_export_does_not_know_is_an_error() -> None:
    """Else the website would list packs that Home 3D refuses."""
    steps = export_rules.Schemas(packs.vol)
    with pytest.raises(export_rules.ExportError):
        steps.step(packs.vol.Range(min=0, min_included=False))
    with pytest.raises(export_rules.ExportError):
        steps.step(packs.vol.Schema({"a": int}, extra=packs.vol.ALLOW_EXTRA))
    with pytest.raises(export_rules.ExportError):
        steps.step(len)
