"""Make the JSON Schema files of a pack's files, for the help of editors such as VS Code.

    python tools/pack_schemas.py
        Writes schemas/pack.schema.json, styles.schema.json and strings.schema.json. Run it after a change of the rules
        in custom_components/home_3d/packs.py, of the English texts (frontend/src/i18n.ts, i18n-late.ts) or of their
        notes (frontend/src/make-pack/text-notes.json); a test fails until then.

The fields and their ranges are read from the schemas in packs.py, never written here a second time; what is here are
the words that explain a field. Needs the package "voluptuous".
"""

from __future__ import annotations

import importlib.util
import json
from pathlib import Path
import re
import sys
from typing import Any

ROOT = Path(__file__).resolve().parent.parent
FOLDER = ROOT / "schemas"
SOURCES = [ROOT / "frontend" / "src" / name for name in ("i18n.ts", "i18n-late.ts")]
NOTES = ROOT / "frontend" / "src" / "make-pack" / "text-notes.json"
URL = "https://raw.githubusercontent.com/amluto-solutions/home-3d/main/schemas/"

# what an editor says about a field: docs/styles.md and docs/languages.md say more
PACK_WORDS = {
    "format": "Always home3d-pack.",
    "version": "Always 2: the version of the pack format, not of your pack.",
    "id": "Your short name, a dot and a name for the pack, such as ada.harbour-looks. Keep it for every later release.",
    "name": "The name people see.",
    "publisher": "Your name or nickname. Everybody can see it.",
    "licence": "The licence as a short name. The packs website takes MIT.",
    "release": "1 for the first one, then one more for each change. Homes get an update only when it goes up.",
    "description": "What is in the pack, in a few sentences. No links.",
    "release_note": "What is new in this release, in one line.",
    "kind": "What the pack holds: furniture (or left out), style or language.",
    "language": "Only for a language pack: the code of the language, such as eo, or zh-hant.",
}
STYLE_WORDS = {
    "id": "The short name of the style. Screens remember the style by it: keep it once the pack is shared.",
    "name": 'The name by language, such as {"en": "Harbour"}. English shows where a language is missing.',
    "base": "The look underneath: neon or blueprint (dark), day (light) or realistic. It decides how lines, menus and"
    " the ground look, and it shows when the pack is gone.",
    "palette": "Three colours for lines and surfaces instead of the colours of the base look. Not together with"
    " natural.",
    "natural": "true: real materials (wood, tiles, fabric, the wall colours of the rooms) instead of a palette.",
    "signal": "false: lit lamps, open windows and screens take the colours of the palette too. Left out: they keep"
    " theirs.",
    "shadows": "No effect at the moment.",
    "cutDark": "true: the cut tops of the walls are dark, as in an architect's model. Only with natural.",
    "floors": "How strongly planks, tile joints and grain show on the floors, 0 to 1. Only with natural.",
    "sun": "No effect at the moment.",
    "ao": "How dark walls and cabinets get towards the floor, 0 (not at all) to 0.7.",
    "dim": "How far the house dims in a warm evening light, 0 to 0.9. Only with natural.",
    "bg": "The background behind the house: the colour at the top and the one at the bottom.",
    "line": "The colour of edges and outlines.",
    "dark": "The colour of the darkest surfaces.",
    "light": "The colour of the lightest surfaces.",
    "hue": "How much of its own colour a thing keeps, 0 (none) to 1. Left out: 0.",
    "lift": "How bright the darkest surfaces start, 0 to 0.6. Left out: 0.2.",
    "contrast": "How far dark and light surfaces lie apart, 0.5 to 4. Left out: 2.5.",
}
OURS = "Not used: this text comes only from Home 3D itself."


def load_packs() -> Any:
    """packs.py on its own, without Home Assistant."""
    spec = importlib.util.spec_from_file_location("fp3d_packs", ROOT / "custom_components" / "home_3d" / "packs.py")
    assert spec and spec.loader
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


class Converter:
    """The schemas of packs.py as JSON Schema."""

    def __init__(self, packs: Any) -> None:
        """Keep the module: its schema library (`vol`) and its number check are what is looked for."""
        self.packs, self.vol = packs, packs.vol

    def of(self, rule: Any, words: dict[str, str]) -> dict[str, Any]:
        """One rule; raises TypeError for one this does not know, so that none is left out without a word."""
        vol = self.vol
        if isinstance(rule, vol.Schema):
            return self.of(rule.schema, words)
        if isinstance(rule, vol.All):
            out: dict[str, Any] = {}
            for part in rule.validators:
                self._add(out, part, words)
            return out
        if isinstance(rule, vol.In):
            return {"enum": list(rule.container)}
        if isinstance(rule, dict):
            return self._object(rule, words)
        if isinstance(rule, list) and len(rule) == 1:
            return {"type": "array", "items": self.of(rule[0], words)}
        if rule in (str, bool, int):
            return {"type": {str: "string", bool: "boolean", int: "integer"}[rule]}
        if rule is self.packs._watts:
            return {"type": "number"}
        if isinstance(rule, (str, int)):
            return {"const": rule}
        raise TypeError(f"a rule this tool does not know: {rule!r}")

    def _add(self, out: dict[str, Any], part: Any, words: dict[str, str]) -> None:
        """A rule that narrows the one before it."""
        vol = self.vol
        if isinstance(part, vol.Match):
            out["pattern"] = part.pattern.pattern.replace(r"\Z", "$")
        elif isinstance(part, vol.Range):
            out |= {k: v for k, v in (("minimum", part.min), ("maximum", part.max)) if v is not None}
        elif isinstance(part, vol.Length):
            suffix = {"string": "Length", "array": "Items", "object": "Properties"}[out["type"]]
            out |= {k + suffix: v for k, v in (("min", part.min), ("max", part.max)) if v is not None}
        else:
            out |= self.of(part, words)

    def _object(self, fields: dict[Any, Any], words: dict[str, str]) -> dict[str, Any]:
        vol = self.vol
        out: dict[str, Any] = {"type": "object", "properties": {}, "additionalProperties": False}
        required = []
        for key, rule in fields.items():
            if not isinstance(key, (vol.Required, vol.Optional)):
                # any name of a form, such as a language
                out["patternProperties"] = {self.of(key, words)["pattern"]: self.of(rule, words)}
                continue
            name = str(key.schema)
            out["properties"][name] = {"description": words[name], **self.of(rule, words)}
            if isinstance(key, vol.Required):
                required.append(name)
        if required:
            out["required"] = required
        if not out["properties"]:
            del out["properties"]
        return out


def english() -> dict[str, str]:
    """The English texts by key, in the order of the tables."""
    texts: dict[str, str] = {}
    for path in SOURCES:
        for key, text in re.findall(
            r'^  ([a-z][a-z0-9_]*):\s*("(?:[^"\\\n]|\\.)*"),?', path.read_text(encoding="utf-8"), re.MULTILINE
        ):
            texts[key] = json.loads(text.replace(r"\'", "'"))
    return texts


def note_of(notes: dict[str, dict[str, str]], key: str, text: str) -> str:
    """Where a text shows and what it means (frontend/src/make-pack/text-notes.ts says the same)."""
    place, rest = "", key
    while rest and not place:
        place, rest = notes["places"].get(rest, ""), rest.rpartition("_")[0]
    fills = [
        f"{{{n}}} is {notes['fills'].get(n, 'filled in by Home 3D')}"
        for n in sorted(set(re.findall(r"\{(\w+)\}", text)))
    ]
    return ". ".join(part for part in (place, notes["texts"].get(key, ""), ", ".join(fills)) if part)


def schemas(packs: Any) -> dict[str, dict[str, Any]]:
    """The three schemas by file name."""
    convert = Converter(packs)

    def head(name: str, title: str) -> dict[str, Any]:
        return {"$schema": "http://json-schema.org/draft-07/schema#", "$id": f"{URL}{name}", "title": title}

    pack = convert.of(packs.PACK_SCHEMA_V2, PACK_WORDS)
    language = {"properties": {"kind": {"const": packs.LANGUAGE_KIND}}, "required": ["kind"]}
    pack |= {"if": language, "then": {"required": ["language"]}, "else": {"properties": {"language": False}}}
    styles = convert.of(packs.STYLES_SCHEMA, {**STYLE_WORDS, "styles": "The styles of the pack."})
    styles["properties"]["styles"]["maxItems"] = packs.MAX_STYLES
    natural = {"properties": {"natural": {"const": True}}, "required": ["natural"]}
    styles["properties"]["styles"]["items"] |= {"if": natural, "then": {"properties": {"palette": False}}}
    notes = json.loads(NOTES.read_text(encoding="utf-8"))
    text = {"type": "string", "minLength": 1, "maxLength": packs.MAX_STRING_LENGTH}
    strings = {
        "type": "object",
        "minProperties": 1,
        "maxProperties": packs.MAX_STRINGS,
        "patternProperties": {packs._STRING_KEY.pattern: text},
        "additionalProperties": False,
        "properties": {
            key: {"title": words, "deprecationMessage": OURS}
            if key in packs.PROTECTED_TEXTS
            else {"title": words, "description": note_of(notes, key, words)}
            for key, words in english().items()
        },
    }
    return {
        "pack.schema.json": head("pack.schema.json", "pack.json of a Home 3D pack") | pack,
        "styles.schema.json": head("styles.schema.json", "styles.json of a Home 3D style pack") | styles,
        "strings.schema.json": head("strings.schema.json", "strings.json of a Home 3D language pack") | strings,
    }


def text_of(schema: dict[str, Any]) -> str:
    """A schema as a file; the texts of a language one to a line, so that a change shows as its line."""
    properties = schema["properties"]
    if len(properties) < 100:
        return json.dumps(schema, indent=2, ensure_ascii=False) + "\n"
    rest = json.dumps({**schema, "properties": {}}, indent=2, ensure_ascii=False)
    lines = ",\n".join(f"    {json.dumps(k)}: {json.dumps(v, ensure_ascii=False)}" for k, v in properties.items())
    return rest.replace('"properties": {}', f'"properties": {{\n{lines}\n  }}') + "\n"


def main() -> None:
    """Write the files."""
    FOLDER.mkdir(exist_ok=True)
    for name, schema in schemas(load_packs()).items():
        (FOLDER / name).write_text(text_of(schema), encoding="utf-8", newline="\n")
        print(f"schemas/{name}")


if __name__ == "__main__":
    sys.exit(main())
