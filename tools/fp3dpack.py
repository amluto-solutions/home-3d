"""Check packs for Home 3D before you import or publish them, and start new ones: furniture, styles and languages.

    python tools/fp3dpack.py validate PACK_FOLDER [PACK_FOLDER ...]
        Checks pack folders with the same rules as Home Assistant on import and prints a short summary. For a style or
        language pack it lists every fault with what to change, and what it would leave out or cannot translate.
        It takes an old single-file pack (format "fp3dpack", version 1) too: validate OLD_PACK.json

    python tools/fp3dpack.py new style ada.harbour-looks
        Makes the folder ada.harbour-looks with two styles to change (from templates/style-pack).

    python tools/fp3dpack.py new language eo ada.lang-eo
        Makes the folder ada.lang-eo for the language with the code "eo", with every text of Home 3D in English to
        translate. A text you have not translated yet does no harm: it shows in English anyway.

    Both take --name "Harbour looks" and --by "Ada", and --into FOLDER for another place than this one.

The guides: docs/styles.md, docs/languages.md and docs/packs.md. Exits with an error when anything does not validate.
Needs the package "voluptuous" (pip install voluptuous).
"""

from __future__ import annotations

import argparse
from datetime import date
import importlib.util
from itertools import pairwise
import json
from pathlib import Path
import re
import sys
from typing import Any

ROOT = Path(__file__).resolve().parent.parent
_spec = importlib.util.spec_from_file_location("fp3d_packs", ROOT / "custom_components" / "home_3d" / "packs.py")
assert _spec and _spec.loader
packs = importlib.util.module_from_spec(_spec)
try:
    _spec.loader.exec_module(packs)
except ModuleNotFoundError as missing:
    sys.exit(f"This tool needs the Python package {missing.name}. Install it once with: pip install {missing.name}")

TEMPLATES = ROOT / "templates"
# the English text of every key (tools/pack_schemas.py)
STRINGS_SCHEMA = ROOT / "schemas" / "strings.schema.json"

read_folder = packs.read_folder

# what to do about a fault, by its code; docs/styles.md and docs/languages.md have the long list
FIXES = {
    "invalid_content": "Compare the file with the guide. An editor such as VS Code marks the place.",
    "needs_update": "This word is not known. Check the spelling, or take a newer Home 3D.",
    "not_a_pack": 'The folder needs a pack.json with "format": "home3d-pack" and "version": 2. Give the pack\'s own'
    " folder, not the one around it.",
    "no_licence": 'Add "licence": "MIT" to pack.json.',
    "not_data": "Take out what is named: a pack holds data only, no links, pictures or other files.",
    "reserved_id": "Names like Amluto, Home 3D or Home Assistant belong to them. Choose another id, publisher or name.",
    "style_name_taken": "Home 3D has a style with that name. Choose another one.",
    "style_contrast": "Move the two colours further apart, one lighter or one darker.",
    "too_large": "Make the texts shorter, or split the pack in two.",
    "too_many_items": "Split the pack in two.",
}
# how a value has to look, by the pattern of its field
_PATTERNS = {
    "a-z0-9_]{1,30}": "1 to 30 small letters, digits or _",
    "0-9a-fA-F]{6}": "a colour: # and six digits or letters from a to f, such as #2f6f8f",
    "\\s<>": "1 to 40 characters without < and >, and no space in front",
    "_-]{0,29}": "your short name, a dot and a name for the pack, in small letters, such as ada.harbour-looks",
    "A-Za-z0-9.+-": 'the short name of a licence, such as "MIT"',
    "\\r\\n": "one line, without a line break",
    "(-hant)?": "the code of a language, two or three small letters, such as eo",
}
# three letters of a language and the two that everybody uses (ISO 639): no screen looks for the long one
_USUAL_CODES = (
    "aaraa abkab adpdz afraf akaak albsq alssq amham araar arbar argan armhy asmas avaav aveae aymay ayray azeaz "
    "azjaz bakba bambm baqeu belbe benbn bisbi bodbo bosbs brebr bulbg burmy catca cescs chach chece chizh chucu "
    "chvcv clssa cmnzh corkw cosco crecr cwdcr cymcy czecs danda deude divdv drhmn dutnl dzodz ekket ellel engen "
    "epoeo eskik estet euseu eweee faofo fasfa fatak fijfj finfi frafr frefr fryfy fucff fulff gazom geoka gerde "
    "glagd glega glggl glvgv greel grngn guggn gujgu hatht hauha hebhe herhz hinhi hmoho hrvhr hunhu hyehy iboig "
    "iceis idoio iiiii ikeiu ikuiu ileie inaia indid ipkik islis itait javjv jawjv jpnja kalkl kankn kasks katka "
    "kaukr kazkk khkmn khmkm kikki kinrw kirky kmrku knckr kngkg komkv konkg korko kpvkv kuakj kurku laolo latla "
    "lavlv limli linln litlt ltzlb lublu luglg lvslv macmk mahmh malml maomi marmr mayms mkdmk mlgmg mltmt molro "
    "monmn mrimi msams myamy nauna navnv nblnr ndend ndong nepne nldnl nnonn nobnb nornb npine nyany ocioc ojgoj "
    "ojioj orior ormom oryor ossos panpa pbups perfa pesfa plipi pltmg polpl porpt prpgu pusps quequ quzqu rohrm "
    "ronro rumro runrn rusru sagsg sansa sccsr scrhr sinsi slksk slosk slvsl smese smosm snasn sndsd somso sotst "
    "spaes sqisq srcsc srdsc srpsr sswss sunsu swasw swesv swhsw tahty tamta tattt telte tgktg thath tibbo tirti "
    "tonto tsntn tsots tuktk turtr twiak uigug ukruk urdur uzbuz uznuz venve vievi volvo welcy wlnwa wolwo xhoxh "
    "yddyi yidyi yoryo zhaza zhozh zsmms zulzu zybza"
)
USUAL_CODE = {pair[:3]: pair[3:] for pair in _USUAL_CODES.split()} | {"no": "nb", "iw": "he"}
# the faults of the JSON itself, which Home Assistant only calls "not JSON"
_JSON_FIXES = {
    "',' delimiter": 'A comma is missing before this place, or a text has a " in it: write \\\\" there.',
    "':' delimiter": "A colon is missing before this place.",
    "property name": "There is a comma too many before this place, or a name has no quotation marks.",
    "trailing comma": "There is a comma too many here.",
    "Unterminated string": 'A quotation mark (") is missing at the end of this text.',
    "control character": 'This text does not end on its line: a quotation mark (") is missing, or write \\n for a new'
    " line.",
    "Extra data": "The file goes on after its last bracket.",
    "escape": "Write \\\\ for a backslash.",
}


def check(path: Path) -> dict[str, Any]:
    """The checked pack at a path (a folder or an old single file); raises packs.PackError."""
    if path.is_dir():
        return packs.verify_folder(read_folder(path))
    return packs.verify_pack(path.read_text(encoding="utf-8"))


def _json_fault(path: str, text: str) -> str | None:
    """Where the JSON of a file breaks and what to do, or None when it is fine."""
    if text.startswith("\ufeff") or "\x00" in text or "\ufffd" in text[:3]:
        return f"{path}: not saved as plain UTF-8. Save it again with the encoding UTF-8, without BOM."
    try:
        json.loads(text)
    except json.JSONDecodeError as err:
        fix = next((fix for sign, fix in _JSON_FIXES.items() if sign in str(err)), "There is a sign that does not fit.")
        return f"{path}, line {err.lineno}: {fix}"
    except RecursionError:
        return f"{path}: nested too deeply"
    return None


def _against(schema: dict[str, Any], value: Any, at: str = "") -> list[str]:
    """Where a value breaks its JSON Schema, in words: every field, and what it may hold. It knows the few keywords
    that tools/pack_schemas.py writes. What is wrong is decided by packs.py; this only says it for people."""
    name = at or "the file"
    kinds: dict[str, tuple[type | tuple[type, ...], str]] = {
        "object": (dict, "an object in curly brackets, { … }"),
        "array": (list, "a list in square brackets, [ … ]"),
        "string": (str, "a text in quotation marks"),
        "boolean": (bool, "true or false, without quotation marks"),
        "integer": (int, "a whole number, without quotation marks"),
        "number": ((int, float), "a number, without quotation marks"),
    }
    if kind := schema.get("type"):
        python, words = kinds[kind]
        if not isinstance(value, python) or (isinstance(value, bool) and kind != "boolean"):
            return [f"invalid_content: {name} has to be {words}"]
    if "enum" in schema and value not in schema["enum"]:
        return [f"needs_update: {name} has to be one of {', '.join(schema['enum'])}"]
    if "const" in schema and value != schema["const"]:
        why = ", the version of the pack format. Your own number is the release" if at == '"version"' else ""
        return [f"invalid_content: {name} has to be {json.dumps(schema['const'])}{why}"]
    low, high = (
        next((schema[f"{end}{of}"] for of in ("Length", "Items", "Properties") if f"{end}{of}" in schema), None)
        for end in ("min", "max")
    )
    if hasattr(value, "__len__") and not (low or 0) <= len(value) <= (high or len(value)):
        what = "characters" if isinstance(value, str) else "entries"
        may = f"needs {low}" if low == high else f"may have {low or 0} to {high}"
        return [f"invalid_content: {name} has {len(value)} {what}; it {may}"]
    if isinstance(value, str) and "pattern" in schema and not re.search(schema["pattern"], value):
        words = next((words for sign, words in _PATTERNS.items() if sign in schema["pattern"]), schema["pattern"])
        return [f"invalid_content: {name} has to be {words}"]
    if "minimum" in schema and not schema["minimum"] <= value <= schema["maximum"]:
        return [f"invalid_content: {name} has to be from {schema['minimum']} to {schema['maximum']}"]
    if isinstance(value, list):
        return [
            fault for n, one in enumerate(value, 1) for fault in _against(schema.get("items", {}), one, f"{at}, {n}")
        ]
    if not isinstance(value, dict):
        return []
    inside = f"{at} → " if at else ""
    fields, patterns = schema.get("properties", {}), schema.get("patternProperties", {})
    found = [
        f'invalid_content: {inside}"{need}" is missing' for need in schema.get("required", []) if need not in value
    ]
    for key, one in value.items():
        rule = fields.get(key) or next((rule for sign, rule in patterns.items() if re.search(sign, key)), None)
        if rule is not None:
            found += _against(rule, one, f'{inside}"{key}"')
        elif schema.get("additionalProperties") is False:
            found.append(f'invalid_content: there is no field {inside}"{key}". Check the spelling, or take it out')
    return found


def _schema(name: str) -> dict[str, Any]:
    return json.loads((ROOT / "schemas" / name).read_text(encoding="utf-8"))


def _faults_of(one: Any, *args: Any) -> list[str]:
    try:
        one(*args)
    except packs.PackError as err:
        said = str(err)
        if "a pack holds only" in said:
            files = "pack.json, styles.json or strings.json, README, LICENSE and CHANGELOG"
            return [f"{said.split(': a pack holds only')[0]}: does not belong in the pack. Only {files} may be there"]
        return [f"{said}\n    {FIXES[err.code]}" if err.code in FIXES else said]
    return []


def faults(files: dict[str, str]) -> list[str]:
    """Every fault of a pack folder, each with what to change. The import stops at the first one; here each style and
    each text is checked on its own."""
    if broken := [
        f"invalid_content: {fault}"
        for path, text in files.items()
        if path.endswith(".json") and (fault := _json_fault(path, text))
    ]:
        return broken
    found = _faults_of(packs.verify_folder, files)
    if not found:
        pack = packs.verify_folder(files)
        if usual := USUAL_CODE.get(pack.get("language", "")):
            return [f'invalid_content: pack.json: "language" has to be "{usual}", the usual code of this language']
        return _faults_of(packs.official_only, pack, None)
    try:
        pack = packs.verify_pack_file(files[packs.PACK_FILE])
    except KeyError:
        return found
    except packs.PackError:
        data = json.loads(files[packs.PACK_FILE])
        known = isinstance(data, dict) and data.get("format") == packs.PACK_FORMAT_V2
        said = _against(_schema("pack.schema.json"), data) if known and data.get("licence") else []
        return [fault.replace(": ", ": pack.json: ", 1) for fault in said] or found
    if "does not belong" in found[0]:
        return found
    each: list[str] = []
    if "kind" not in json.loads(files[packs.PACK_FILE]):
        for kind, path in (("style", packs.STYLES_FILE), ("language", packs.STRINGS_FILE)):
            if path in files:
                return [f'invalid_content: pack.json: "kind": "{kind}" is missing, so {path} is read as furniture']
    if packs.is_style_pack(pack) and isinstance(data := json.loads(files.get(packs.STYLES_FILE, "0")), dict):
        styles, rules = data.get("styles"), _schema("styles.schema.json")["properties"]["styles"]["items"]
        for number, style in enumerate(styles if isinstance(styles, list) else [], 1):
            if refused := _faults_of(packs.verify_style, style, pack["id"]):
                each += [f"style {number}: {fault}" for fault in _against(rules, style) or refused]
    elif packs.is_language_pack(pack) and isinstance(data := json.loads(files.get(packs.STRINGS_FILE, "0")), dict):
        for key, text in data.items():
            if text == "":
                each.append(f'invalid_content: strings.json: "{key}" is empty: translate it, or take the line out')
                continue
            each += _faults_of(packs.verify_strings, packs.STRINGS_FILE, json.dumps({key: text}))
    return [fault.replace("the pack list: ", "").replace("styles[0].", "") for fault in each] or found


def english() -> dict[str, str]:
    """The English text of every key somebody else's pack may word."""
    keys = json.loads(STRINGS_SCHEMA.read_text(encoding="utf-8"))["properties"]
    return {key: said["title"] for key, said in keys.items() if key not in packs.PROTECTED_TEXTS}


def _has_words(text: str) -> bool:
    """Whether there is something to translate: signs, numbers and units such as "m²" are the same everywhere."""
    text = re.sub(r"\{\w+\}", "", text)
    return any(a.isalpha() and b.isalpha() for a, b in pairwise(text))


def _placeholders(text: str) -> list[str]:
    return sorted(set(re.findall(r"\{\w+\}", text)))


def _some(keys: list[str]) -> str:
    return ", ".join(keys[:12]) + (f" and {len(keys) - 12} more" if len(keys) > 12 else "")


def language_notes(pack: dict[str, Any], official: bool) -> list[str]:
    """How much of Home 3D a language pack covers, and what of it does not show as its author may expect."""
    ours, theirs = english(), pack["strings"]
    todo = {key for key, text in ours.items() if _has_words(text)}
    same = sorted(key for key in todo & theirs.keys() if theirs[key] == ours[key])
    done = len(todo & theirs.keys()) - len(same)
    wrong = [
        f"{key} (the English has {' '.join(_placeholders(ours[key])) or 'none'},"
        f" the pack {' '.join(_placeholders(text)) or 'none'})"
        for key, text in theirs.items()
        if key in ours and _placeholders(text) != _placeholders(ours[key])
    ]
    unused = sorted(theirs.keys() & packs.PROTECTED_TEXTS)
    unknown = sorted(theirs.keys() - ours.keys() - packs.PROTECTED_TEXTS)
    percent = done * 100 // len(todo) or ("under 1" if done else 0)
    notes = [f"translated: {done} of {len(todo)} texts, {percent} %"]
    if wrong:
        notes.append(f"warning: a {{placeholder}} is missing or unknown in: {_some(wrong)}")
    if same and not official:
        notes.append(f"{len(same)} texts are the same as in English: {_some(same)}")
    if unused and not official:
        notes.append(f"{len(unused)} texts are not used, only Home 3D itself words them: {_some(unused)}")
    if unknown:
        notes.append(f"{len(unknown)} texts belong to no text of this version of Home 3D: {_some(unknown)}")
    return notes


def validate(paths: list[Path]) -> None:
    """Check packs and print what they are, or what is wrong."""
    failed = False
    for path in paths:
        if not path.exists():
            print(f"{path}: there is no such folder or file")
            failed = True
            continue
        try:
            pack = check(path)
            official = packs.is_reserved(pack) and path.resolve().is_relative_to(ROOT)
            found = [] if official or not path.is_dir() else faults(read_folder(path))
        except (packs.PackError, UnicodeDecodeError) as err:
            found = faults(read_folder(path)) if path.is_dir() else [str(err)]
            found = found or [str(err)]
        if found:
            print("\n  ".join([f"{path}: invalid:", *found]))
            failed = True
            continue
        licence = pack["licence"] or "no licence (old pack)"
        # a language pack (#196) holds texts, a style pack (#783) looks
        content = (
            f"{len(pack['strings'])} texts ({pack['language']})"
            if packs.is_language_pack(pack)
            else f"{len(pack['styles'])} styles"
            if packs.is_style_pack(pack)
            else f"{len(pack['items'])} items"
        )
        print(
            f'{path}: ok: {pack["id"]} "{pack["name"]}" by {pack["publisher"]}, {content},'
            f" release {pack['release']}, {licence}"
        )
        for note in language_notes(pack, official) if packs.is_language_pack(pack) else []:
            print(f"  {note}")
    if failed:
        sys.exit(1)


def new(kind: str, pack_id: str, into: Path, name: str | None, by: str | None, language: str | None = None) -> Path:
    """Make a pack folder from a template and return it; ends the program when that cannot be."""
    folder = into / pack_id
    if folder.exists():
        sys.exit(f"{folder} is there already. Choose another id, or delete that folder first.")
    files = read_folder(TEMPLATES / f"{kind}-pack")
    pack = json.loads(files[packs.PACK_FILE])
    who = by or pack_id.split(".")[0]
    pack |= {"id": pack_id, "name": name or pack_id.split(".")[-1].replace("-", " ").capitalize(), "publisher": who}
    if kind == "language":
        pack |= {"language": language, "description": f"Texts for Home 3D in the language {language}."}
        files[packs.STRINGS_FILE] = (
            json.dumps({k: v for k, v in english().items() if _has_words(v)}, indent=2, ensure_ascii=False) + "\n"
        )
    else:
        pack["description"] = "Styles for the 3D view of Home 3D."
    files[packs.PACK_FILE] = json.dumps(pack, indent=2, ensure_ascii=False) + "\n"
    files["LICENSE"] = files["LICENSE"].replace("2026 Your name", f"{date.today().year} {who}")
    files["README.md"] = (
        f"# {pack['name']}\n\nA {kind} pack for [Home 3D](https://github.com/amluto-solutions/home-3d), the 3D view of"
        " your home in Home Assistant. It needs Home 3D 2.0.0 or newer.\n\n## Licence\n\nMIT, see [LICENSE](LICENSE).\n"
    )
    if found := faults(files):
        sys.exit("\n".join(found))
    # what makes VS Code help; it is no part of the pack
    files[".vscode/settings.json"] = (TEMPLATES / f"{kind}-pack/.vscode/settings.json").read_text(encoding="utf-8")
    for path, text in files.items():
        (folder / path).parent.mkdir(parents=True, exist_ok=True)
        (folder / path).write_text(text, encoding="utf-8", newline="\n")
    what = "strings.json: translate the text on the right of each line" if kind == "language" else "styles.json"
    print(f"{folder} is ready.\nNext: change {what}. Then check it:\n  python tools/fp3dpack.py validate {folder}")
    return folder


def main() -> None:
    """Read the command line."""
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = parser.add_subparsers(dest="command", required=True)
    p = sub.add_parser("validate", aliases=["verify"], help="check packs")
    p.add_argument("paths", type=Path, nargs="+")
    kinds = sub.add_parser("new", help="start a pack").add_subparsers(dest="kind", required=True)
    for kind in ("style", "language"):
        p = kinds.add_parser(kind)
        if kind == "language":
            p.add_argument("language", help='the code of the language, such as "eo"')
        p.add_argument("id", help='your short name, a dot and a name for the pack, such as "ada.harbour-looks"')
        p.add_argument("--name", help="the name people see")
        p.add_argument("--by", help="your name or nickname")
        p.add_argument("--into", type=Path, default=Path(), help="the folder to make it in")
    args = parser.parse_args()
    if args.command == "new":
        new(args.kind, args.id, args.into, args.name, args.by, getattr(args, "language", None))
    else:
        validate(args.paths)


if __name__ == "__main__":
    main()
