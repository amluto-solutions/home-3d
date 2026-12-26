"""Write Home 3D's rules for packs as plain JSON, for the packs website (packs.home3d.amluto.com).

    python tools/export_rules.py --out tests/pack_vectors/rules.json            this checkout
    python tools/export_rules.py --out rules.json --home3d ../another-checkout   another version, from 1.11.0 on

packs.py stays the only place where a rule is made. The website checks a pack with these exported rules, so that it
never lists one that Home 3D refuses. The file holds

- `schemas`: the schemas of an item, of pack.json and of styles.json, as the few steps the website's interpreter knows;
- `limits`, `names`: the numbers, lists and words the rest of the check uses;
- `patterns`: the regular expressions for PCRE. Letter case and character classes are written out, because Python and
  PCRE do not mean the same by "i", \\w and \\b;
- `functions`: a fingerprint of each function that the website has written a second time. When one changes, the test
  of the website fails until somebody has looked at it.

tests/test_pack_vectors.py fails when rules.json is not what this script writes. See docs/packs.md, "The packs website".
"""

from __future__ import annotations

import argparse
import ast
from collections.abc import Callable, Iterator
import functools
import hashlib
import inspect
import io
import json
from pathlib import Path
import re
from re import _constants as sre  # type: ignore[attr-defined]
from re import _parser as sre_parse  # type: ignore[attr-defined]
import sys
import tokenize
from types import FunctionType, ModuleType
from typing import Any
import unicodedata

import build_list

ROOT = Path(__file__).resolve().parent.parent

LIMITS = (
    *("MAX_ITEMS", "MAX_FILE_SIZE", "MAX_FOLDER_SIZE", "MAX_FOLDER_BYTES", "MAX_STRINGS_SIZE", "MAX_STRINGS"),
    *("MAX_STRING_LENGTH", "MAX_PARTS", "MAX_KIT_PARTS", "MAX_SYMBOLS", "MAX_KIT_SYMBOLS", "MAX_KIT_PARAMS"),
    *("RACK_UNIT", "RACK_SLACK", "MAX_STYLES", "MAX_STYLE_NAMES", "MAX_STYLE_REF"),
)
# limits of the download from GitHub, which are worked out from the ones above in pack_github.py
FETCH_LIMITS = ("MAX_FILE_BYTES", "MAX_STRINGS_BYTES", "MAX_FILES")
NAMES = (
    *("PACK_FILE", "STRINGS_FILE", "PACK_FORMAT_V2", "PACK_KINDS", "KIT_IDS", "SYMBOL_FIELDS", "SLOT_KINDS"),
    *("RACK_PANEL_WIDTH", "RACK_WALL_FORMS", "RACK_CABINET_FORMS", "CUSTOM_PACK_ID", "RESERVED_PREFIX"),
    *("RESERVED_PUBLISHERS", "RESERVED_WORDS", "RESERVED_NAMES", "_PLAIN_WORDS", "_LOOK_ALIKES", "_IN_TEXTS"),
    *("STYLES_FILE", "STYLE_BASES", "STYLE_NAMES", "STYLE_CONTRAST", "PROTECTED_TEXTS"),
)
PATTERNS = (
    *("_ITEM_PATH", "_DOC_PATH", "_LINK", "_TEXT_LINK", "_STRING_KEY", "_HIDDEN", "_FLAG", "_JOINER"),
    "_PLACEHOLDER",
)
# what the website has written a second time, beside the functions inside the schemas
WRITTEN_TWICE = (
    *(
        "_rising",
        "_no_half",
        "_parse",
        "_link_in",
        "no_links",
        "_joins",
        "_hidden_in",
        "no_hidden",
        "_new_kit_and_symbol",
    ),
    *("_new_item", "no_model", "_item_file", "data_paths", "_data_files", "folder_bytes", "verify_pack_file"),
    *("verify_strings", "_verify_language", "verify_folder", "_newer_field", "_unknown_value", "_check"),
    *("recipe_hash", "strings_hash", "pack_hash", "files_hash", "placeholder_faults"),
    *("_folded", "is_reserved", "_skeleton", "looks_reserved", "official_only"),
    *("_once", "_one_slip", "_spelt_once", "looks_like_us"),
    *("verify_styles", "_verify_style", "_style_fits", "_new_style_name", "style_contrast", "styles_hash"),
    *("left_out_texts", "used_texts"),
)


class ExportError(Exception):
    """A rule is written in a way this script does not know."""


# ---------------------------------------------------------------------------- functions


def fingerprint(function: Callable[..., Any]) -> str:
    """The hash of a function's code, without comments and line breaks."""
    skip = {tokenize.COMMENT, tokenize.NL, tokenize.NEWLINE, tokenize.INDENT, tokenize.DEDENT, tokenize.ENCODING}
    source = inspect.getsource(function).encode()
    words = [t.string for t in tokenize.tokenize(io.BytesIO(source).readline) if t.type not in skip]
    return hashlib.sha256("\n".join(words).encode()).hexdigest()[:16]


# ---------------------------------------------------------------------------- patterns

_EVERY = [chr(c) for c in range(sys.maxunicode + 1) if not 0xD800 <= c <= 0xDFFF]


@functools.cache
def _same_letters(letter: str) -> str:
    """Every character that Python takes for this one when letter case does not count: "s" is also a long s."""
    found = re.compile(re.escape(letter), re.IGNORECASE).findall("".join(_EVERY))
    return "".join(sorted(set(found)))


@functools.cache
def _blanks() -> str:
    return "".join(_code(ord(c)) for c in _EVERY if re.match(r"\s", c))


@functools.cache
def _word_is_letter_or_number() -> bool:
    return all((re.match(r"\w", c) is not None) == (c == "_" or unicodedata.category(c)[0] in "LN") for c in _EVERY)


def _code(code: int) -> str:
    return chr(code) if chr(code).isascii() and chr(code).isalnum() else f"\\x{{{code:x}}}"


def _class_of(category: Any) -> str:
    if category is sre.CATEGORY_WORD:
        if not _word_is_letter_or_number():
            raise ExportError(r"\w is not letters, numbers and _ in this Python")
        return r"\p{L}\p{N}_"
    if category is sre.CATEGORY_SPACE:
        return _blanks()
    raise ExportError(f"unknown character class {category}")


def _range(low: int, high: int) -> str:
    """A range without the halves of characters: PCRE refuses them, and no text that was read holds one."""
    parts = [(low, min(high, 0xD7FF)), (max(low, 0xE000), high)]
    return "".join(f"{_code(a)}-{_code(b)}" for a, b in parts if a <= b)


def pcre(pattern: re.Pattern[str]) -> str:
    """A pattern for PCRE in UTF-8 mode, without the flag "i"."""
    fold = bool(pattern.flags & re.IGNORECASE)
    if pattern.flags & ~(re.IGNORECASE | re.UNICODE):
        raise ExportError(f"flags of {pattern.pattern!r}")

    def letter(code: int) -> str:
        same = _same_letters(chr(code)) if fold else chr(code)
        return "".join(_code(ord(c)) for c in same)

    def one(op: Any, value: Any) -> str:
        if op is sre.LITERAL:
            return found if len(found := letter(value)) == 1 or not fold else f"[{found}]"
        if op is sre.IN:
            out = ""
            for kind, what in value[1:] if value[0][0] is sre.NEGATE else value:
                if kind is sre.LITERAL:
                    out += letter(what)
                elif kind is sre.RANGE:
                    if fold and re.search("[^\\W_]", "".join(map(chr, range(what[0], min(what[1], what[0] + 9) + 1)))):
                        out += "".join(letter(code) for code in range(what[0], what[1] + 1))
                    else:
                        out += _range(*what)
                elif kind is sre.CATEGORY and what is sre.CATEGORY_NOT_SPACE and len(value) == 1:
                    return f"[^{_blanks()}]"
                elif kind is sre.CATEGORY:
                    out += _class_of(what)
                else:
                    raise ExportError(f"{kind} in {pattern.pattern!r}")
            return f"[{'^' if value[0][0] is sre.NEGATE else ''}{out}]"
        if op is sre.MAX_REPEAT:
            low, high, inner = value
            text = every(inner)
            return f"(?:{text}){{{low},{'' if high is sre.MAXREPEAT else high}}}"
        if op is sre.SUBPATTERN:
            group, add, remove, inner = value
            if add or remove:
                raise ExportError(f"flags inside {pattern.pattern!r}")
            return f"({'?:' if group is None else ''}{every(inner)})"
        if op is sre.BRANCH:
            return f"(?:{'|'.join(every(branch) for branch in value[1])})"
        if op is sre.AT and value is sre.AT_BEGINNING:
            return r"\A"
        if op is sre.AT and value is sre.AT_END:
            # also before a line break at the very end
            return r"(?=\n?\z)"
        if op is sre.AT and value is sre.AT_END_STRING:
            return r"\z"
        if op is sre.AT and value is sre.AT_BOUNDARY:
            word = f"[{_class_of(sre.CATEGORY_WORD)}]"
            return f"(?:(?<!{word})(?={word})|(?<={word})(?!{word}))"
        raise ExportError(f"{op} in {pattern.pattern!r}")

    def every(parts: Any) -> str:
        return "".join(one(op, value) for op, value in parts)

    return every(sre_parse.parse(pattern.pattern, pattern.flags))


# ---------------------------------------------------------------------------- schemas


class Schemas:
    """Walks voluptuous schemas (or Probatio's, which has the same classes) into plain steps."""

    def __init__(self, vol: ModuleType) -> None:
        self.vol = vol
        self.functions: dict[str, Callable[..., Any]] = {}

    def step(self, rule: Any) -> dict[str, Any]:
        vol = self.vol
        if isinstance(rule, vol.Schema):
            if rule.extra != vol.PREVENT_EXTRA or rule.required:
                raise ExportError("a schema that lets unknown fields through")
            return self.step(rule.schema)
        if isinstance(rule, vol.All):
            return {"all": [self.step(one) for one in rule.validators]}
        if isinstance(rule, vol.Any):
            return {"any": [self.step(one) for one in rule.validators]}
        if isinstance(rule, vol.In):
            return {"in": list(rule.container)}
        if isinstance(rule, vol.Range):
            if not (rule.min_included and rule.max_included):
                raise ExportError("a range without its ends")
            return {"range": [rule.min, rule.max]}
        if isinstance(rule, vol.Length):
            return {"length": [rule.min, rule.max]}
        if isinstance(rule, vol.Match):
            return {"match": pcre(rule.pattern)}
        if isinstance(rule, vol.Coerce) and rule.type in (int, float):
            return {"number": rule.type.__name__}
        if isinstance(rule, dict):
            return self._fields(rule)
        if isinstance(rule, list) and len(rule) == 1:
            return {"list": self.step(rule[0])}
        if rule in (str, int, bool, dict):
            return {"is": rule.__name__}
        if isinstance(rule, FunctionType):
            self.functions[rule.__name__] = rule
            return {"call": rule.__name__}
        if isinstance(rule, (str, int)):
            return {"same": rule}
        raise ExportError(f"unknown rule {rule!r}")

    def _fields(self, rule: dict[Any, Any]) -> dict[str, Any]:
        """An object: its named fields, and for other names the rule of the name and of the value."""
        vol = self.vol
        fields: dict[str, Any] = {}
        others = []
        for key, value in rule.items():
            name = key.schema if isinstance(key, (vol.Required, vol.Optional)) else key
            if not isinstance(name, str):
                others.append([self.step(name), self.step(value)])
                continue
            field: dict[str, Any] = {"rule": self.step(value)}
            if isinstance(key, vol.Required):
                field["required"] = True
            elif isinstance(key, vol.Optional) and callable(key.default):
                field["default"] = key.default()
            fields[name] = field
        return {"fields": fields, "others": others}


# ---------------------------------------------------------------------------- the file


def _plain(name: str, value: Any) -> Any:
    if name == "_LOOK_ALIKES":  # the character's number -> the letter it looks like
        return {chr(code): letter for code, letter in value.items()}
    if isinstance(value, frozenset):
        return sorted(value)
    return value


def _fetch_limits(home3d: Path, packs: ModuleType) -> dict[str, int]:
    """The limits in pack_github.py, read without running it (it needs Home Assistant)."""
    tree = ast.parse((home3d / "custom_components" / "home_3d" / "pack_github.py").read_text(encoding="utf-8"))
    found = {}
    for node in tree.body:
        if (
            isinstance(node, ast.Assign)
            and isinstance(node.targets[0], ast.Name)
            and node.targets[0].id in FETCH_LIMITS
        ):
            code = compile(ast.Expression(node.value), "pack_github.py", "eval")
            found[node.targets[0].id] = eval(code, dict(vars(packs)))
    return found


def _have(packs: ModuleType, names: tuple[str, ...]) -> Iterator[tuple[str, Any]]:
    """What this version has of the names: an older one lacks some."""
    return ((name, getattr(packs, name)) for name in names if hasattr(packs, name))


def rules_of(home3d: Path = ROOT, packs: ModuleType | None = None) -> dict[str, Any]:
    """The rules of a Home 3D checkout."""
    packs = packs or build_list.load_packs_module(home3d)
    schemas = Schemas(packs.vol)
    made = {"item": schemas.step(packs.ITEM_SCHEMA), "pack": schemas.step(packs.PACK_SCHEMA_V2)}
    if hasattr(packs, "STYLES_SCHEMA"):  # since 2.0.0
        made["styles"] = schemas.step(packs.STYLES_SCHEMA)
    twice = {**schemas.functions, **dict(_have(packs, WRITTEN_TWICE))}
    manifest = json.loads((home3d / "custom_components" / "home_3d" / "manifest.json").read_text(encoding="utf-8"))
    return {
        "home3d": manifest["version"],
        "limits": {**dict(_have(packs, LIMITS)), **_fetch_limits(home3d, packs)},
        "names": {name.strip("_"): _plain(name, value) for name, value in _have(packs, NAMES)},
        "patterns": {name.strip("_"): pcre(pattern) for name, pattern in _have(packs, PATTERNS)},
        "functions": {name: fingerprint(function) for name, function in sorted(twice.items())},
        "schemas": made,
    }


def text_of(rules: dict[str, Any]) -> str:
    """The file, only ASCII: some of the characters in it cannot be seen."""
    return json.dumps(rules, indent=1, ensure_ascii=True) + "\n"


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--home3d", type=Path, default=ROOT, help="a Home 3D checkout (default: this one)")
    args = parser.parse_args()
    rules = rules_of(args.home3d)
    args.out.write_text(text_of(rules), encoding="utf-8", newline="\n")
    print(f"wrote {args.out}: the rules of Home 3D {rules['home3d']}, {len(rules['functions'])} functions")


if __name__ == "__main__":
    main()
