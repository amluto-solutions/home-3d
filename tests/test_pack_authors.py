"""What the people who make packs get (#787, #792): the templates, the schemas for editors and tools/fp3dpack.py."""

from __future__ import annotations

import json
from pathlib import Path
import re
import shutil
import sys
from typing import Any

import pytest

import custom_components.home_3d  # noqa: F401

ROOT = Path(__file__).parent.parent
sys.path.insert(0, str(ROOT / "tools"))
import fp3dpack  # noqa: E402
import pack_schemas  # noqa: E402

packs = fp3dpack.packs
STYLE, LANGUAGE = (ROOT / "templates" / f"{kind}-pack" for kind in ("style", "language"))
SCHEMAS = {
    name: json.loads((ROOT / "schemas" / name).read_text(encoding="utf-8")) for name in pack_schemas.schemas(packs)
}


def fits(schema: Any, data: Any) -> bool:
    """Whether data fits one of our schemas: only the words those use, so that no package is needed for it."""
    if schema is False:
        return False
    types = {"string": str, "boolean": bool, "integer": int, "number": (int, float), "array": list, "object": dict}
    if "type" in schema and (
        not isinstance(data, types[schema["type"]]) or (isinstance(data, bool) and schema["type"] != "boolean")
    ):
        return False
    if ("const" in schema and data != schema["const"]) or ("enum" in schema and data not in schema["enum"]):
        return False
    if isinstance(data, str):
        ok = schema.get("minLength", 0) <= len(data) <= schema.get("maxLength", 10**9)
        ok = ok and re.search(schema.get("pattern", ""), data) is not None
    elif isinstance(data, list):
        ok = schema.get("minItems", 0) <= len(data) <= schema.get("maxItems", 10**9)
        ok = ok and all(fits(schema.get("items", {}), value) for value in data)
    elif isinstance(data, dict):
        ok = schema.get("minProperties", 0) <= len(data) <= schema.get("maxProperties", 10**9)
        ok = ok and set(schema.get("required", [])) <= data.keys()
        known, forms = schema.get("properties", {}), schema.get("patternProperties", {})
        for key, value in data.items():
            rules = [known[key]] if key in known else []
            rules += [rule for form, rule in forms.items() if re.search(form, key)]
            ok = ok and (bool(rules) or schema.get("additionalProperties", True)) and all(fits(r, value) for r in rules)
        if "if" in schema:
            ok = ok and fits(schema["then"] if fits(schema["if"], data) else schema.get("else", {}), data)
    else:
        ok = schema.get("minimum", data) <= data <= schema.get("maximum", data)
    return bool(ok)


def test_schemas_are_up_to_date() -> None:
    """They are made from the rules, the English texts and the notes: run tools/pack_schemas.py after a change."""
    for name, schema in pack_schemas.schemas(packs).items():
        assert (ROOT / "schemas" / name).read_text(encoding="utf-8") == pack_schemas.text_of(schema), name


@pytest.mark.parametrize("folder", [STYLE, LANGUAGE], ids=lambda folder: folder.name)
def test_templates_pass_as_they_are(folder: Path, capsys: pytest.CaptureFixture[str]) -> None:
    """A template is a valid pack of somebody who is not us, with the MIT licence, and fits the schemas."""
    pack = packs.official_only(fp3dpack.check(folder), None)
    fp3dpack.validate([folder])
    assert ": ok: " in capsys.readouterr().out
    assert pack["licence"] == "MIT" and (folder / "LICENSE").read_text(encoding="utf-8").startswith("MIT License")
    for name in ("pack", "styles", "strings"):
        if (folder / f"{name}.json").exists():
            assert fits(
                SCHEMAS[f"{name}.schema.json"], json.loads((folder / f"{name}.json").read_text(encoding="utf-8"))
            )


def _packs_with(kind: str) -> list[Path]:
    folders = [*(ROOT / "packs").iterdir(), *packs.BUNDLED_LANGUAGES_DIR.iterdir()]
    return [f for f in folders if (f / "pack.json").exists() and (f / kind).exists()]


def test_our_own_packs_fit_the_schemas() -> None:
    """Every style and language pack of ours, and the pack.json of the furniture packs."""
    for name in ("pack.json", "styles.json", "strings.json"):
        found = _packs_with(name)
        assert found
        for folder in found:
            data = json.loads((folder / name).read_text(encoding="utf-8"))
            assert fits(SCHEMAS[name.replace(".json", ".schema.json")], data), folder


BAD = [
    ({"id": "Harbour"}, "invalid_content"),
    ({"base": "dusk"}, "needs_update"),
    ({"ao": 0.8}, "invalid_content"),
    ({"ao": True}, "invalid_content"),
    ({"natural": True}, "invalid_content"),
    ({"bg": ["#000000"]}, "invalid_content"),
    ({"glow": 1}, "invalid_content"),
    ({"name": {"english": "Harbour"}}, "invalid_content"),
    ({"palette": {"line": "red", "dark": "#10222c", "light": "#8fb3c4"}}, "invalid_content"),
]


@pytest.mark.parametrize(("change", "code"), BAD)
def test_the_schema_refuses_what_the_rules_refuse(change: dict[str, Any], code: str) -> None:
    """The editor marks what Home Assistant would refuse."""
    style = json.loads((STYLE / "styles.json").read_text(encoding="utf-8"))["styles"][0]
    assert fits(SCHEMAS["styles.schema.json"], {"styles": [style]})
    assert not fits(SCHEMAS["styles.schema.json"], {"styles": [style | change]})
    with pytest.raises(packs.PackError) as err:
        packs.verify_style(style | change, "ada.looks")
    assert err.value.code == code


def _copy(folder: Path, to: Path, **files: str) -> Path:
    shutil.copytree(folder, to)
    for name, text in files.items():
        (to / f"{name}.json").write_text(text, encoding="utf-8")
    return to


def _refused(path: Path, capsys: pytest.CaptureFixture[str]) -> str:
    with pytest.raises(SystemExit) as end:
        fp3dpack.validate([path])
    assert end.value.code == 1
    return capsys.readouterr().out


def test_every_fault_is_listed_with_its_fix(tmp_path: Path, capsys: pytest.CaptureFixture[str]) -> None:
    """Not only the first one, as on import."""
    styles = json.loads((STYLE / "styles.json").read_text(encoding="utf-8"))["styles"]
    styles[0]["name"]["en"] = "Neon"
    styles[1] |= {"ao": 3}
    out = _refused(_copy(STYLE, tmp_path / "a", styles=json.dumps({"styles": styles})), capsys)
    assert "style 1: style_name_taken" in out and "Choose another one." in out
    assert 'style 2: invalid_content: "ao" has to be from 0 to 0.7' in out
    strings = {"room": "", "Bad key": "x", "floor": "https://example.com/x", "rooms": "Ĉambroj"}
    out = _refused(_copy(LANGUAGE, tmp_path / "b", strings=json.dumps(strings)), capsys)
    assert '"room" is empty' in out and '"Bad key" is not a text key' in out and "floor: links" in out


@pytest.mark.parametrize(
    ("text", "said"),
    [
        ('{\n  "room": "a"\n  "floor": "b"\n}', "line 3: A comma is missing"),
        ('{\n  "room": "a",\n}', "a comma too many"),
        ('{\n  "room": "a\n}', "quotation mark"),
        ('{\n  "room" "a"\n}', "line 2: A colon is missing"),
        ("\ufeff{}", "without BOM"),
    ],
)
def test_broken_json_names_the_line(tmp_path: Path, capsys: pytest.CaptureFixture[str], text: str, said: str) -> None:
    """A missing comma is the most common fault of a file made by hand."""
    out = _refused(_copy(LANGUAGE, tmp_path / "a", strings=text), capsys)
    assert "strings.json" in out and said in out


def test_names_of_ours_are_refused_before_an_import(tmp_path: Path, capsys: pytest.CaptureFixture[str]) -> None:
    """A folder import refuses them, so the check does too; no folder and a wrong one say so."""
    pack = json.loads((STYLE / "pack.json").read_text(encoding="utf-8")) | {"publisher": "Am1uto"}
    assert "reserved_id" in _refused(_copy(STYLE, tmp_path / "a", pack=json.dumps(pack)), capsys)
    assert "no such folder" in _refused(tmp_path / "none", capsys)
    assert "own folder, not the one around it" in _refused(tmp_path, capsys)


@pytest.mark.parametrize(
    ("change", "said"),
    [
        ({"id": "a-b"}, '"id" has to be 1 to 30 small letters, digits or _'),
        ({"name": {}}, '"name" has 0 entries; it may have 1 to 10'),
        ({"signal": "true"}, '"signal" has to be true or false, without quotation marks'),
        ({"base": "nein"}, '"base" has to be one of neon, day, blueprint, realistic'),
        ({"colour": 1}, 'there is no field "colour"'),
        ({"palette": {"line": "red"}}, '"palette" → "line" has to be a colour'),
    ],
)
def test_faults_are_plain_words(change: dict[str, Any], said: str) -> None:
    """The field and what it may hold, not the words of the checker."""
    files = fp3dpack.read_folder(STYLE)
    styles = json.loads(files["styles.json"])["styles"]
    files["styles.json"] = json.dumps({"styles": [styles[0] | change]})
    found = "\n".join(fp3dpack.faults(files))
    assert said in found and "data[" not in found and "regular expression" not in found


def test_what_does_not_belong_in_a_pack() -> None:
    """The message names the files a pack may have, and the forgotten "kind"."""
    files = fp3dpack.read_folder(STYLE)
    assert "styles.json or strings.json, README" in fp3dpack.faults(files | {"photo.png": "x"})[0]
    pack = json.loads(files["pack.json"])
    del pack["kind"]
    assert '"kind": "style" is missing' in fp3dpack.faults(files | {"pack.json": json.dumps(pack)})[0]


def test_language_has_its_usual_code() -> None:
    """No screen asks for "cym", so a pack for it would never show."""
    files = fp3dpack.read_folder(LANGUAGE)
    long = files["pack.json"].replace('"eo"', '"cym"')
    assert '"language" has to be "cy"' in fp3dpack.faults(files | {"pack.json": long})[0]


def test_language_notes(tmp_path: Path, capsys: pytest.CaptureFixture[str]) -> None:
    """What a language pack covers and what of it does not show."""
    protected = sorted(packs.PROTECTED_TEXTS)[0]
    strings = {"room": "Ĉambro", "floor": "Floor", "floor_lights": "lampoj", protected: "Jes", "no_such_text": "x"}
    fp3dpack.validate([_copy(LANGUAGE, tmp_path / "a", strings=json.dumps(strings))])
    out = capsys.readouterr().out
    assert "translated: 2 of " in out and "floor_lights (the English has {n}, the pack none)" in out
    assert "1 texts are the same as in English: floor" in out
    assert (
        f"only Home 3D itself words them: {protected}" in out
        and "no text of this version of Home 3D: no_such_text" in out
    )


def test_new_packs(tmp_path: Path, capsys: pytest.CaptureFixture[str]) -> None:
    """`new` makes a folder that passes at once, with the names asked for."""
    style = fp3dpack.new("style", "ada.harbour-looks", tmp_path, None, "Ada")
    language = fp3dpack.new("language", "ada.lang-gd", tmp_path, "Gàidhlig", None, "gd")
    fp3dpack.validate([style, language])
    out = capsys.readouterr().out
    assert '"Harbour looks" by Ada, 2 styles' in out and "texts (gd)" in out and "translated: 0 of " in out
    assert "not used" not in out and "warning" not in out
    assert (style / ".vscode/settings.json").is_file() and (language / ".vscode/settings.json").is_file()
    assert "Ada" in (style / "LICENSE").read_text(encoding="utf-8")
    with pytest.raises(SystemExit, match="is there already"):
        fp3dpack.new("style", "ada.harbour-looks", tmp_path, None, None)
    with pytest.raises(SystemExit, match="invalid_content"):
        fp3dpack.new("language", "ada.lang-x", tmp_path, None, None, "Gaelic")
    assert not (tmp_path / "ada.lang-x").exists()


def test_tool_knows_a_fix_for_every_code() -> None:
    """Every code a pack folder can be refused with, but for the ones the schema and the import explain themselves."""
    source = (ROOT / "custom_components" / "home_3d" / "packs.py").read_text(encoding="utf-8")
    assert set(re.findall(r'PackError\(\s*"([a-z_]+)"', source)) == set(fp3dpack.FIXES)
