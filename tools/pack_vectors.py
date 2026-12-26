"""Make and judge the shared test packs: what Home 3D says of good, bad and hostile packs.

    python tools/pack_vectors.py make                              write tests/pack_vectors/*
    python tools/pack_vectors.py judge FILE                        does this Home 3D still say the same?
    python tools/pack_vectors.py ours PACKS_CHECKOUT --out FILE    all packs of the packs repository, folders and dist
    python tools/pack_vectors.py random PACKS_CHECKOUT --out FILE --count 20000 --seed 1    random broken packs

The packs website checks packs with rules exported from here (tools/export_rules.py) and runs the same files. A pack
that is accepted there must be accepted here, so tests/test_pack_vectors.py and the website's tests both read them.

Home 3D runs on two libraries that check schemas: voluptuous, and Probatio since Home Assistant 2026.9. `make` and
`random` write what the one in use says. Run `judge FILE --merge` with the other one afterwards: a case they do not
agree on gets "only" with the library that accepts it, and counts as refused, because a pack must work in every home.
A pack with several faults may get another reason: that is "or".

A line of a file is one case, as JSON:

    about    what is wrong with it
    files    path -> text. A text is a string, {"base64": ...} for bytes that are no text, or {"pieces": [...]} whose
             pieces are strings or [string, how often]
    many     instead of a long list of files: {"count": 1001, "path": "i{n}.json", "text": "... {n} ..."}
    item     instead of files: the text of chair.json in an ordinary pack
    dist     instead of files: the text of a one-file pack
    official whether it comes from Home 3D's own account
    ok, code the verdict, and the reason of a refusal
    hash, files_hash    the fingerprints of an accepted pack
    left_out how many texts of an accepted language pack are not used, because only our own packs may word them

names.jsonl holds names instead, with what each function about names says of them. random.jsonl.gz was made by

    python tools/pack_vectors.py random PACKS_CHECKOUT --out tests/pack_vectors/random.jsonl.gz --count 3000 \\
        --seed 40 --longest 1500
"""

from __future__ import annotations

import argparse
import base64
from collections.abc import Iterable, Iterator
import copy
import gzip
import json
from pathlib import Path
import random
import sys
from types import ModuleType
from typing import Any

import build_list

ROOT = Path(__file__).resolve().parent.parent
FOLDER = ROOT / "tests" / "pack_vectors"
OFFICIAL = {"type": "github", "owner": "amluto-solutions"}

PART = {"shape": "box", "x": 0, "z": 0, "w": 1, "d": 1, "y": 0, "h": 0.5, "color": "fabric"}
CHAIR = {"id": "chair", "name": {"en": "Chair"}, "size": [0.8, 0.8, 0.75], "parts": [PART]}
PACK = {
    **{"format": "home3d-pack", "version": 2, "id": "acme.chairs", "name": "Chairs", "publisher": "Acme"},
    **{"licence": "MIT", "release": 1},
}
WORDS = {**PACK, "id": "acme.lang-uk", "kind": "language", "language": "uk"}
STYLES = {**PACK, "id": "acme.looks", "kind": "style"}
PALETTE = {"line": "#2f6f8f", "dark": "#10222c", "light": "#dfeaf0", "hue": 0.2, "lift": 0.1, "contrast": 2.5}
LOOK = {"id": "harbour", "name": {"en": "Harbour"}, "base": "neon", "palette": PALETTE, "bg": ["#04090c", "#0b1a22"]}
ROOMS = {"id": "lamplight", "name": {"en": "Lamplight"}, "base": "neon", "natural": True, "floors": 1, "dim": 0.6}


# ---------------------------------------------------------------------------- reading and judging


def text_bytes(text: Any) -> bytes:
    """The bytes of a file of a case."""
    if isinstance(text, str):
        return text.encode()
    if "base64" in text:
        return base64.b64decode(text["base64"])
    return "".join(piece if isinstance(piece, str) else piece[0] * piece[1] for piece in text["pieces"]).encode()


def files_of(case: dict[str, Any]) -> dict[str, bytes]:
    """The files of a case (path -> bytes)."""
    if "item" in case:
        return {"pack.json": dumps(PACK).encode(), "chair.json": text_bytes(case["item"])}
    files = {path: text_bytes(text) for path, text in case["files"].items()}
    if many := case.get("many"):
        for n in range(many["count"]):
            files[many["path"].replace("{n}", str(n))] = many["text"].replace("{n}", str(n)).encode()
    return files


def verdict(case: dict[str, Any], packs: ModuleType) -> dict[str, Any]:
    """What Home 3D says of a case, as it checks a pack from GitHub (pack_fetch.py): the files that are read, their
    texts, the pack, and whose name it uses."""
    try:
        read = _read(case, packs)
        payload, source = packs.checked_folder(read)
        if payload["id"] == packs.CUSTOM_PACK_ID:
            raise packs.PackError("reserved")
        origin = OFFICIAL if case.get("official") else None
        packs.official_only(payload, origin)
        hashes = {"hash": packs.pack_hash(payload), "files_hash": packs.files_hash(source["files"])}
        if unused := packs.left_out_texts(payload, origin):
            hashes["left_out"] = len(unused)
    except packs.PackError as err:
        return {"ok": False, "code": err.code}
    except Exception as err:
        # a fault of Home 3D: a pack may be refused, but the check may not fall over
        return {"ok": False, "code": f"crash {type(err).__name__}"}
    return {"ok": True, **hashes}


def _read(case: dict[str, Any], packs: ModuleType) -> dict[str, str]:
    """The texts of a pack as pack_github.py gives them to the check (fetch_dist, fetch_files)."""
    try:
        if "dist" not in case:
            files = files_of(case)
            return {path: files[path].decode("utf-8") for path in packs.data_paths(list(files))}
        read = json.loads(text_bytes(case["dist"]))["files"]
    except (ValueError, RecursionError, KeyError, TypeError) as err:
        raise packs.PackError("invalid_content") from err
    if not isinstance(read, dict) or not all(isinstance(text, str) for text in read.values()):
        raise packs.PackError("invalid_content")
    return read


def name_verdict(name: str, packs: ModuleType) -> dict[str, Any]:
    """What the functions about names say of one."""
    return {
        "name": name,
        "skeleton": packs._skeleton(name),
        "reserved": packs.looks_reserved({"publisher": name, "id": "acme.x"}),
        "reserved_id": packs.looks_reserved({"publisher": "Acme", "id": f"{name}.x"}),
        "like_us": packs.looks_like_us(name),
        "hidden": packs._hidden_in(name),
        "hidden_in_text": packs._hidden_in(name, packs._IN_TEXTS),
    }


# ---------------------------------------------------------------------------- the files


def dumps(value: Any) -> str:
    return json.dumps(value, ensure_ascii=False, separators=(",", ":"))


def read_cases(path: Path) -> Iterator[dict[str, Any]]:
    data = path.read_bytes()
    for line in (gzip.decompress(data) if path.suffix == ".gz" else data).splitlines():
        yield json.loads(line)


def write_cases(path: Path, cases: Iterable[dict[str, Any]]) -> int:
    lines = [json.dumps(case, separators=(",", ":")) + "\n" for case in cases]
    data = "".join(lines).encode()
    path.write_bytes(gzip.compress(data, 9, mtime=0) if path.suffix == ".gz" else data)
    return len(lines)


def judged(cases: Iterable[dict[str, Any]], packs: ModuleType) -> Iterator[dict[str, Any]]:
    for case in cases:
        yield {**case, **verdict(case, packs)}


# ---------------------------------------------------------------------------- cases written by hand


def raw(value: Any, **tokens: str) -> str:
    """The JSON of a value in which each "@name" is replaced by a text that need not be good JSON."""
    text = dumps(value)
    for name, token in tokens.items():
        text = text.replace(f'"@{name}"', token)
    return text


def chair(part: dict[str, Any] | None = None, **fields: Any) -> dict[str, Any]:
    return {**CHAIR, **({"parts": [{**PART, **part}]} if part else {}), **fields}


def item(about: str, value: Any, **tokens: str) -> dict[str, Any]:
    return {"about": about, "item": raw(value, **tokens)}


def pack(about: str, *, files: dict[str, Any] | None = None, **fields: Any) -> dict[str, Any]:
    """A case with other fields in pack.json (None: without the field) or other files beside it."""
    head = {key: value for key, value in {**PACK, **fields}.items() if value is not None}
    return {
        "about": about,
        "files": {"pack.json": dumps(head), **({"chair.json": dumps(CHAIR)} if files is None else files)},
    }


def words(about: str, strings: Any, **fields: Any) -> dict[str, Any]:
    text = (
        strings if isinstance(strings, str) or (isinstance(strings, dict) and "pieces" in strings) else dumps(strings)
    )
    head = {key: value for key, value in {**WORDS, **fields}.items() if value is not None}
    return {"about": about, "files": {"pack.json": dumps(head), "strings.json": text}}


def looks(about: str, styles: Any, *, files: dict[str, Any] | None = None, **fields: Any) -> dict[str, Any]:
    """A case with a style pack: its styles, or the text of styles.json."""
    text = styles if isinstance(styles, (str, dict)) else dumps({"styles": styles})
    head = {key: value for key, value in {**STYLES, **fields}.items() if value is not None}
    return {"about": about, "files": {"pack.json": dumps(head), "styles.json": text, **(files or {})}}


def _slot(kind: str = "contact") -> list[dict[str, str]]:
    return [{"id": "a", "kind": kind}]


def _json_cases() -> Iterator[dict[str, Any]]:
    """Texts that are no JSON, or JSON that readers do not agree on."""
    good = dumps(CHAIR)
    for about, text in {
        "an ordinary item": good,
        "blanks around it": f" \t\r\n{good}\n\n",
        "an empty file": "",
        "only blanks": " \n",
        "two values": good + good,
        "a comma too many": good[:-1] + ",}",
        "a comment": "// a chair\n" + good,
        "single quotes": good.replace('"', "'"),
        "cut off": good[:-20],
        "a blank JSON does not know": "\u00a0" + good,
        "a byte-order mark": "\ufeff" + good,
        "a null": "null",
        "a list": f"[{good}]",
        "a number": "1",
        "a text": '"chair"',
        "a line break inside a text": good.replace("Chair", "Ch\nair"),
        "a tab inside a text": good.replace("Chair", "Ch\tair"),
        "an escape JSON does not know": good.replace("Chair", "\\x41"),
        "an escape with bad digits": good.replace("Chair", "\\u00zz"),
        "a name written in escapes": good.replace("Chair", "\\u0043hair \\ud83e\\ude91"),
        "half a character": good.replace("Chair", "a\\ud800b"),
        "the second half of a character": good.replace("Chair", "a\\udc00b"),
        "two halves the wrong way round": good.replace("Chair", "\\ude91\\ud83e"),
        "a field name of half a character": good.replace('"en"', '"\\ud800"'),
        "NUL as an escape": good.replace("Chair", "a\\u0000b"),
        "a field name that starts with NUL": good.replace('"en"', '"\\u0000en"'),
        "an empty field name": good[:-1] + ',"":1}',
        "a field twice, the last one counts": '{"id":"nope",' + good[1:],
        "a field twice, the last one is bad": good[:-1] + ',"id":"nope"}',
        "a field twice inside a part": good.replace('"x":0', '"x":9,"x":0'),
        "a leading zero": good.replace('"x":0', '"x":00'),
        "a plus sign": good.replace('"x":0', '"x":+0'),
        "a point without digits": good.replace('"h":0.5', '"h":.5'),
        "NaN": good.replace('"x":0', '"x":NaN'),
        "Infinity": good.replace('"x":0', '"x":Infinity'),
        "minus Infinity": good.replace('"x":0', '"x":-Infinity'),
        "a number without end": good.replace('"x":0', '"x":1e999'),
        "a number that is almost nothing": good.replace('"x":0', '"x":1e-999'),
        "minus nothing": good.replace('"x":0', '"x":-0'),
        "minus nothing with a point": good.replace('"x":0', '"x":-0.0'),
        "a hexadecimal number": good.replace('"x":0', '"x":0x1'),
    }.items():
        yield {"about": about, "item": text}
    digits: dict[str, list[Any]] = {"400 digits": ["1", ["0", 400]], "5,000 digits": [["9", 5000]]}
    for about, number in digits.items():
        before, after = good.split('"x":0')
        yield {"about": about, "item": {"pieces": [before + '"x":', *number, after]}}
        yield {"about": f"{about} behind the point", "item": {"pieces": [before + '"x":0.', *number, after]}}
    for about, pieces in {
        "20,000 open brackets": [["[", 20000]],
        "20,000 nested lists": [["[", 20000], ["]", 20000]],
        "8,000 nested objects": [['{"a":', 8000], "1", ["}", 8000]],
        "a deep list inside an item": [good[:-1] + ',"tags":', ["[", 5000], ["]", 5000], "}"],
        "deep kit parameters": [good[:-1] + ',"kit":{"id":"stairs","params":{"a":', ["[", 1900], ["]", 1900], "}}}"],
        "kit parameters nested 100 deep": [
            good[:-1] + ',"kit":{"id":"stairs","params":{"a":',
            ["[", 100],
            ["]", 100],
            "}}}",
        ],
    }.items():
        yield {"about": about, "item": {"pieces": pieces}}
    for about, data in {
        "bytes that are no UTF-8": good.encode().replace(b"Chair", b"Ch\xffir"),
        "Latin-1": good.replace("Chair", "Fauteuil \u00e9l\u00e9gant").encode("latin-1"),
        "UTF-16": good.encode("utf-16"),
        "a letter written too long": good.encode().replace(b"Chair", b"\xc1\xa1"),
        "half a character as bytes": good.encode().replace(b"Chair", b"\xed\xa0\x80"),
        "a character past the last one": good.encode().replace(b"Chair", b"\xf4\x90\x80\x80"),
        "cut in the middle of a character": good.encode()[:-1] + b"\xe2\x82",
    }.items():
        yield {"about": about, "item": {"base64": base64.b64encode(data).decode()}}


def _item_cases() -> Iterator[dict[str, Any]]:
    """Items: the rules that compare fields, and what hostile authors try."""
    ring = {"shape": "lathe", "profile": [[0, 0], [1, 1]]}
    shell = {"shape": "shell", "side": [[0, 0, 1], [1, 0, 1]]}
    poly = {"shape": "poly", "pts": [[0, 0], [0.5, 0], [0, 0.5]]}
    for about, part in {
        "a lathe": ring,
        "a lathe without a profile": {"shape": "lathe"},
        "a box with a profile": {"profile": ring["profile"]},
        "a lathe with 13 points": {"shape": "lathe", "profile": [[0, 0]] * 13},
        "a shell": {**shell, "plan": [[0, 0.5], [1, 1]], "taper": 0.5, "round": 0.2},
        "a shell without a side view": {"shape": "shell"},
        "a shell that runs backwards": {"shape": "shell", "side": [[1, 0, 1], [0, 0, 1]]},
        "a shell plan that runs backwards": {**shell, "plan": [[1, 0.5], [0, 1]]},
        "a shell with its top below its bottom": {"shape": "shell", "side": [[0, 0.6, 0.5], [1, 0, 1]]},
        "a box with a plan": {"plan": [[0, 0.5], [1, 1]]},
        "a box with a taper": {"taper": 1},
        "a rounded box": {"shape": "rbox", "round": 0.5},
        "a box with a rounding": {"round": 0.2},
        "a polygon": poly,
        "a polygon without points": {"shape": "poly"},
        "a box with points": {"pts": poly["pts"]},
        "a polygon of 2 points": {"shape": "poly", "pts": [[0, 0], [0.5, 0]]},
        "a polygon of 25 points": {"shape": "poly", "pts": [[0, 0]] * 25},
        "a point of 3 numbers": {"shape": "poly", "pts": [[0, 0, 0]] * 3},
        "an unknown shape": {"shape": "mesh"},
        "a colour of an unknown role": {"color": "gold"},
        "a colour with a line break at its end": {"color": "#aabbcc\n"},
        "a colour with an address in it": {"color": "url(https://evil.example/x)"},
        "a colour as an expression": {"color": "{{ states('lock.door') }}"},
        "a measure as an expression": {"x": "=1+1"},
        "a measure as a function call": {"x": "__import__('os').system('id')"},
        "a measure as a text": {"x": "0.4"},
        "a measure in Arabic digits": {"x": "\u0660.\u0664"},
        "a measure with an underline": {"x": "0_0.1_0"},
        "a measure in wide digits": {"x": "\uff10"},
        "a measure between odd blanks": {"x": "\u20030.4\u2028"},
        "a measure between blanks and zero-width": {"x": "\u200b0.4"},
        "a field that is no field": {"onclick": "alert(1)"},
        "__proto__": {"__proto__": {"x": 1}},
        "a part of a model that is not there": {"node": "Door"},
        "a reel": {"reel": 3, "rim": True},
        "a reel as a text": {"reel": "3"},
        "a reel as true": {"reel": True},
        "a reel with a rest": {"reel": 3.9},
        "a rim without a reel": {"rim": True},
        "a rim that is false": {"rim": False},
        "a reel that turns": {"reel": 3, "spin": "y"},
        "a sweeping fan": {"sweep": 0.1},
        "a sweeping fan that turns": {"sweep": 0.1, "spin": "y"},
        "an Advent candle": {"advent": 4},
        "a fifth Advent candle": {"advent": 5},
        "fixed measures": {"fix": "wd"},
        "a fixed measure that is none": {"fix": "x"},
    }.items():
        yield item(about, chair(part))
    binds: dict[str, dict[str, Any]] = {
        "a door": {"kind": "open", "hinge": "left", "amount": 90},
        "a door as a text": {"kind": "open", "amount": "90"},
        "a drawer": {"kind": "slide", "amount": 1},
        "a drawer that falls out": {"kind": "slide", "amount": 1.01},
        "a sliding door": {"kind": "slide", "to": "left"},
        "a door that slides to a side": {"kind": "open", "to": "left"},
        "a hinge on a drawer": {"kind": "slide", "hinge": "left"},
        "an axis on a door": {"kind": "open", "axis": "x"},
        "a drum": {"kind": "spin", "axis": "y", "amount": 30},
        "a louvre": {"kind": "tilt", "axis": "z"},
        "a louvre about y": {"kind": "tilt", "axis": "y"},
        "a flame": {"kind": "glow", "flicker": True},
        "a door that flickers": {"kind": "open", "flicker": False},
        "a stairlift": {"kind": "travel", "run": [0, 1, 0.5], "hinge": "back", "fold": 90},
        "a stairlift on a path": {"kind": "travel", "path": [[0, 0, 0, 0], [1, 1, 1, 90]]},
        "a path as texts": {"kind": "travel", "path": [["0", "0", "0", "0"], ["1", "1", "1", "90"]]},
        "a path that goes too far": {"kind": "travel", "path": [[0, 0, 0, 0], [4.1, 1, 1, 90]]},
        "a path of 65 points": {"kind": "travel", "path": [[0, 0, 0, 0]] * 65},
        "a stairlift with a run and a path": {"kind": "travel", "run": [0, 1, 0], "path": [[0, 0, 0, 0]] * 2},
        "a stairlift that goes nowhere": {"kind": "travel"},
        "a stairlift that hangs at the top": {"kind": "travel", "run": [0, 1, 0], "hinge": "top", "fold": 9},
        "a stairlift with a hinge and no fold": {"kind": "travel", "run": [0, 1, 0], "hinge": "back"},
        "a stairlift with an amount": {"kind": "travel", "run": [0, 1, 0], "amount": 1},
        "a door with a run": {"kind": "open", "run": [0, 1, 0]},
        "an unknown kind": {"kind": "explode"},
        "a field nobody knows": {"kind": "open", "speed": 1},
        "a piece": {"kind": "open", "piece": 99},
        "a piece that is no number": {"kind": "open", "piece": "one"},
        "a piece as a text with a point": {"kind": "open", "piece": "1.0"},
    }
    for about, bind in binds.items():
        yield item(f"bound: {about}", chair({"bind": {"slot": "a", **bind}}, slots=_slot()))
    door = {"bind": {"slot": "a", "kind": "open"}}
    for about, value in {
        "61 parts": chair(parts=[PART] * 61),
        "60 parts": chair(parts=[PART] * 60),
        "no part": chair(parts=[]),
        "400 parts of a kit": chair(parts=[PART] * 400, kit={"id": "stairs", "params": {}}),
        "401 parts of a kit": chair(parts=[PART] * 401, kit={"id": "stairs", "params": {}}),
        "400 parts of a kit nobody knows": chair(parts=[PART] * 400, kit={"id": "anything", "params": {}}),
        "kit parameters that are no object": chair(kit={"id": "stairs", "params": [1]}),
        "kit parameters of all kinds": chair(
            kit={
                "id": "stairs",
                "params": {"a": 1, "b": 1.5, "c": [True, None, {"d": "\u00e9/"}], "e": 1e-7, "f": 1e22},
            }
        ),
        "kit parameters of 4,000 characters": chair(kit={"id": "stairs", "params": {"a": "x" * 3992}}),
        "kit parameters of 4,001 characters": chair(kit={"id": "stairs", "params": {"a": "x" * 3993}}),
        "kit parameters that are longer as escapes": chair(kit={"id": "stairs", "params": {"a": "\u00e9" * 667}}),
        "kit parameters with an address": chair(kit={"id": "stairs", "params": {"a": "https://evil.example"}}),
        "kit parameters with a hidden name": chair(kit={"id": "stairs", "params": {"a\u200b": 1}}),
        "a plan symbol": chair(
            symbol=[
                {"shape": "rect", "x": 0, "z": 0, "w": 1, "d": 1},
                {"shape": "circle", "x": 0, "z": 0, "r": 0.5},
                {"shape": "line", "x1": 0, "z1": 0, "x2": 0.5, "z2": 0.5},
            ]
        ),
        "a plan symbol without a place": chair(symbol=[{"shape": "rect"}]),
        "a plan symbol nobody knows": chair(symbol=[{"shape": "star", "x": 0, "z": 0}]),
        "a circle with a width": chair(symbol=[{"shape": "circle", "x": 0, "z": 0, "r": 0.5, "w": 1}]),
        "41 plan symbols": chair(symbol=[{"shape": "circle", "x": 0, "z": 0, "r": 0.5}] * 41),
        "an opening": chair(opening=[[[0, 0], [0.5, 0], [0, 0.5]]]),
        "25 openings": chair(opening=[[[0, 0], [0.5, 0], [0, 0.5]]] * 25),
        "its own model": chair(model={"file": "0" * 32 + ".glb"}),
        "a model that is none": chair(model={"file": "../../secrets.yaml"}),
        "a part that is bound": chair(door, slots=_slot()),
        "a part bound to nothing": chair(door),
        "a slot nobody uses": chair(slots=_slot()),
        "a slot twice": chair(door, slots=_slot() * 2),
        "a slot without a name": chair(door, slots=[{"id": "a"}]),
        "a slot with a name of its own": chair(door, slots=[{"id": "a", "name": {"en": "Door"}, "domains": ["lock"]}]),
        "a slot of a newer kind": chair(door, slots=_slot("siren")),
        "9 slots": chair(
            slots=[{"id": f"s{n}", "kind": "glow"} for n in range(9)],
            parts=[{**PART, "bind": {"slot": f"s{n}", "kind": "glow"}} for n in range(9)],
        ),
        "a fan bound and turning": chair({**door, "spin": "y"}, slots=_slot()),
        "a name in 11 languages": chair(name={f"l{n}": "x" for n in range(11)}),
        "no name": chair(name={}),
        "a name for a language of one letter": chair(name={"e": "Chair"}),
        "a name of 80 emoji": chair(name={"en": "\U0001fa91" * 80}),
        "a name of 81 letters": chair(name={"en": "x" * 81}),
        "a name of 81 accents": chair(name={"en": "e\u0301" * 40 + "e"}),
        "an id that is not the file": chair(id="table"),
        "an id with a line break": chair(id="chair\n"),
        "an id with a capital": chair(id="Chair"),
        "4 measures": chair(size=[1, 1, 1, 1]),
        "a measure of 10.01 m": chair(size=[10.01, 1, 1]),
        "a size as true": chair(size=[True, True, True]),
        "a colour of its own": chair(colors={"fabric": "#aabbcc"}),
        "colours of nothing": chair(colors={}),
        "a colour for an unknown role": chair(colors={"gold": "#aabbcc"}),
        "a role with a name": chair(role_names={"fabric": "seat"}),
        "a role with a name nobody knows": chair(role_names={"fabric": "Sitz"}),
        "13 tags": chair(tags=["x"] * 13),
        "a tag of 31 letters": chair(tags=["x" * 31]),
        "a field nobody knows": chair(script="x"),
        "100,001 watts": chair(watts=100001),
        "watts as true": chair(watts=True),
        "watts as a text": chair(watts="5"),
        "half a watt": chair(watts=0.5),
        "whole watts": chair(watts=5),
        "very exact measures": chair(size=[0.1 + 0.2, 1 / 3, 9.999999999999998], wall_y=1e-5),
    }.items():
        yield item(about, value)
    for name, about in {
        "javascript:alert(1)": "a script address",
        "see www.evil.example": "www",
        "HTTPS://evil.example": "an address in capitals",
        "http\u017f://evil.example": "an address with a long s",
        "F\u0131LE:secret": "an address with an i without a dot",
        "f\u0130le:x": "an address with a capital i with a dot",
        "xhttp://evil.example": "an address behind a letter",
        "\u00e9http://evil.example": "an address behind a letter with an accent",
        "\u0301http://evil.example": "an address behind an accent alone",
        "-http://evil.example": "an address behind a dash",
        "hxxp://evil.example": "an address that is written wrongly on purpose",
        "evil.example/x": "an address without a scheme",
        "profile: blue": "a word that ends like one",
        "file: blue": "a word that is one",
        "<img src=x onerror=alert(1)>": "markup",
        "'; DROP TABLE pack; --": "a database command",
        "{{7*7}}": "a template",
        "..\\..\\windows": "a path",
        "\u202egnp.exe": "a name that is read from the right",
        "a\u2066b\u2069c": "a name with isolated directions",
        "a\u200bb": "a blank without a width",
        "a\u00adb": "a soft hyphen",
        "a\u200eb": "a direction mark",
        "a\ufeffb": "a byte-order mark inside a name",
        "a\ue000b": "a private character",
        "a\u0085b": "a control character of Latin-1",
        "a\u007fb": "a deleted character",
        "a\ufffeb": "a character that is none",
        "\u3164": "a letter that is empty",
        "a\u200db": "a joiner between Latin letters",
        "\u0915\u094d\u200d\u0937": "a joiner in Hindi",
        "\u0646\u0645\u06cc\u200c\u062e\u0648\u0627\u0647\u0645": "a non-joiner in Persian",
        "\u0915\u094d\u200d": "a joiner at the end, after a sign on a letter",
        "\u0915\u200d": "a joiner at the end, after a letter",
        "\u200d\u0915": "a joiner at the start",
        "\U0001f468\u200d\U0001f469\u200d\U0001f467": "a family",
        "\U0001f3f4\U000e0067\U000e0062\U000e0065\U000e006e\U000e0067\U000e007f": "the flag of England",
        "\U0001f3f4\U000e0067\U000e0062": "half of that flag",
        "\U000e0041": "a letter nobody sees",
        " ": "a blank",
        "\u00a0": "a blank that does not break",
        "\u2028": "a line separator",
        "\ufffd": "the sign for a character that is lost",
    }.items():
        yield item(f"name: {about}", chair(name={"en": name}))
        yield item(f"tag: {about}", chair(tags=[name]))
    rack = {"u": 2, "form": "cabinet"}
    tall = {"size": [0.6, 1, 2]}
    for about, value in {
        "a rack": chair(rack_frame=rack, **tall),
        "a rack with all": chair(
            rack_frame={
                **rack,
                "door": "glass",
                "width": 10,
                "start_u": 100,
                "desc": True,
                "mount_depth": 0.9,
                "bottom": 0.1,
            },
            **tall,
        ),
        "a rack wider than the item": chair(rack_frame=rack, size=[0.4, 1, 2]),
        "a rack that is just as wide": chair(rack_frame=rack, size=[0.4816, 1, 2]),
        "a rack higher than the item": chair(rack_frame={**rack, "u": 46}, **tall),
        "a rack that just fits": chair(rack_frame={**rack, "u": 45}, **tall),
        "a rack too high above the floor": chair(rack_frame={**rack, "bottom": 1.95}, **tall),
        "a rack deeper than the item": chair(rack_frame={**rack, "mount_depth": 1.1}, **tall),
        "a wall rack on the floor": chair(rack_frame={"u": 2, "form": "wall_frame"}, **tall),
        "a wall rack": chair(rack_frame={"u": 2, "form": "wall_frame"}, mount="wall", **tall),
        "a cabinet on a wall": chair(rack_frame=rack, mount="wall", **tall),
        "a wall rack on the ceiling": chair(rack_frame={"u": 2, "form": "wall_frame"}, mount="ceiling", **tall),
        "an open frame with a door": chair(rack_frame={"u": 2, "form": "frame2", "door": "solid"}, **tall),
        "an open frame without a door": chair(rack_frame={"u": 2, "form": "frame2", "door": "none"}, **tall),
        "a rack of 2.0 units": chair(rack_frame={**rack, "u": 2.0}, **tall),
        "a rack of true units": chair(rack_frame={**rack, "u": True}, **tall),
        "a rack 12 inches wide": chair(rack_frame={**rack, "width": 12}, **tall),
        "gear": chair(rack={"u": 1, "width": "half", "depth": "full", "inch": 10}),
        "a shelf": chair(rack={"u": 1, "shelf": True}),
        "a shelf without height": chair(rack={"u": 0, "shelf": True}),
        "gear without height": chair(rack={"u": 0}),
        "gear 19.0 inches wide": chair(rack={"u": 1, "inch": 19.0}),
    }.items():
        yield item(f"rack: {about}", value)
    yield item("gear of minus nothing units", chair(rack={"u": "@u"}), u="-0")
    yield item("minus nothing watts", chair(watts="@w"), w="-0")
    yield item(
        "minus nothing in kit parameters",
        chair(kit={"id": "stairs", "params": {"a": "@a", "b": "-0", "c": "@b"}}),
        a="-0",
        b="-0.0",
    )
    yield item(
        "a huge whole number in kit parameters", chair(kit={"id": "stairs", "params": {"a": "@a"}}), a="1" + "0" * 30
    )
    yield item("NaN in kit parameters", chair(kit={"id": "stairs", "params": {"a": "@a"}}), a="NaN")
    yield item("1e999 in kit parameters", chair(kit={"id": "stairs", "params": {"a": "@a"}}), a="1e999")


def _pack_cases() -> Iterator[dict[str, Any]]:
    """pack.json, the folder and its limits."""
    yield {"about": "no pack.json", "files": {"chair.json": dumps(CHAIR)}}
    yield {"about": "no file at all", "files": {}}
    yield pack("no item", files={})
    yield {"about": "a pack.json that is a list", "files": {"pack.json": "[]", "chair.json": dumps(CHAIR)}}
    for about, fields in {
        "an ordinary pack": {},
        "another format": {"format": "fp3dpack"},
        "no format": {"format": None},
        "version 3": {"version": 3},
        "version 2.0": {"version": 2.0},
        "version as a text": {"version": "2"},
        "no licence": {"licence": None},
        "an empty licence": {"licence": ""},
        "license in American": {"licence": None, "license": "MIT"},
        "both spellings": {"license": "MIT"},
        "another licence": {"licence": "CC-BY-4.0"},
        "a licence with a line break": {"licence": "MIT\n"},
        "a licence that is a list": {"licence": ["MIT"]},
        "release 0": {"release": 0},
        "release 100000": {"release": 100000},
        "release 100001": {"release": 100001},
        "release true": {"release": True},
        "release 2.0": {"release": 2.0},
        "no release": {"release": None},
        "a description": {"description": "Two lines\nand a tab\t."},
        "a description of 401 letters": {"description": "x" * 401},
        "a description with an address": {"description": "More on https://evil.example"},
        "a description read from the right": {"description": "a\u202eb"},
        "a description with direction marks": {"description": "a\u200fb\u00adc"},
        "a note": {"release_note": "Better"},
        "a note of two lines": {"release_note": "a\nb"},
        "a note with a line break at its end": {"release_note": "a\n"},
        "furniture by name": {"kind": "furniture"},
        "a kind nobody knows": {"kind": "sound"},
        "a language on furniture": {"language": "de"},
        "a field nobody knows": {"script": "x"},
        "an id without a point": {"id": "chairs"},
        "an id with two points": {"id": "acme.chairs.red"},
        "an id with capitals": {"id": "Acme.chairs"},
        "an id with a line break": {"id": "acme.chairs\n"},
        "an id that climbs": {"id": "acme.../x"},
        "the household's own id": {"id": "household.custom"},
        "a name read from the right": {"name": "\u202erepap"},
        "a name with a line break": {"name": "a\nb"},
        "a publisher with a blank nobody sees": {"publisher": "Ac\u200bme"},
        "a name with an address": {"name": "www.evil.example"},
    }.items():
        yield pack(about, **fields)
    for about, fields in {
        "our id": {"id": "amluto.chairs"},
        "our publisher": {"publisher": "Amluto Solutions"},
        "our publisher with other blanks": {"publisher": "AMLUTO_solutions"},
        "our publisher with a Cyrillic letter": {"publisher": "Amlut\u043e Solutions"},
        "our publisher in wide letters": {"publisher": "\uff21\uff4d\uff4c\uff55\uff54\uff4f"},
        "our publisher with accents": {"publisher": "\u00c0ml\u00fat\u00f6"},
        "our publisher with rn": {"publisher": "Arnluto"},
        "our publisher with a 1": {"publisher": "Am1uto"},
        "Home 3D as the publisher": {"publisher": "Home 3D"},
        "Home Assistant in the id": {"id": "home-assistant.chairs"},
        "an official publisher": {"publisher": "Official"},
        "an unofficial publisher": {"publisher": "Unofficial"},
        "support": {"publisher": "Supp\u043ert"},
    }.items():
        yield pack(f"names: {about}", **fields)
        yield {**pack(f"names, from our own account: {about}", **fields), "official": True}
    good = dumps(CHAIR)
    for about, path in {
        "three folders": "a/b/c/chair.json",
        "four folders": "a/b/c/d/chair.json",
        "a way up": "../chair.json",
        "a way up inside": "a/../chair.json",
        "from the root": "/chair.json",
        "of Windows": "a\\chair.json",
        "of a drive": "C:/chair.json",
        "with a capital": "Chair.json",
        "with a blank": "my chair.json",
        "with NUL": "chair\u0000.json",
        "with a line break at the end": "chair.json\n",
        "in Cyrillic": "\u0441hair.json",
        "hidden": ".chair.json",
        "with two ends": "chair.json.json",
        "a picture": "chair.png",
        "a page": "chair.html",
        "PHP": "chair.php",
        "without an end": "chair",
        "a second pack.json": "a/pack.json",
        "a folder with a point": "a.b/chair.json",
        "an address": "https://evil.example/chair.json",
        "encoded": "%2e%2e/chair.json",
        "empty folder names": "a//chair.json",
        "of 41 letters": "x" * 41 + ".json",
    }.items():
        yield pack(f"path: {about}", files={path: good})
    yield pack("path: with a line break, and an id that fits", files={"chair.json\n": dumps(chair(id="chair.json\n"))})
    for name in (
        "README.md",
        "readme.TXT",
        "LICENCE",
        "LICENSE.md",
        "COPYING",
        "CHANGELOG.txt",
        "NOTICE",
        "README.html",
        "docs/README.md",
        "README.md\n",
        "L\u0130CENSE",
    ):
        yield pack(f"beside it: {name.strip()}", files={"chair.json": good, name: "https://example.com \u202e"})
    yield {
        "about": "a readme that is no text",
        "files": {"pack.json": dumps(PACK), "chair.json": good, "README": {"base64": "//4="}},
    }
    yield pack("the same id twice", files={"a/chair.json": good, "b/chair.json": good})
    yield pack("an item called pack", files={"a/pack.json": dumps(chair(id="pack"))})
    yield pack("an item called strings", files={"strings.json": dumps(chair(id="strings"))})
    yield pack(
        "an item called strings that is too large",
        files={"strings.json": {"pieces": [dumps(chair(id="strings")), [" ", 50000]]}},
    )
    for size in (50000, 50001):
        yield pack(f"an item of {size} characters", files={"chair.json": {"pieces": [good, [" ", size - len(good)]]}})
    accents = dumps(chair(name={"en": "\u00e9"}))
    yield pack(
        "an item of 50,000 characters and more bytes",
        files={"chair.json": {"pieces": [accents, [" ", 50000 - len(accents)]]}},
    )
    small = dumps(chair(id="i@")).replace("@", "{n}")
    for count in (1000, 1001):
        yield {
            "about": f"{count} items",
            "files": {"pack.json": dumps(PACK)},
            "many": {"count": count, "path": "i{n}.json", "text": small},
        }
    large = small.replace('"Chair"', '"' + "Chair" + '"') + " " * (30300 - len(small))
    yield {
        "about": "3,030,000 characters",
        "files": {"pack.json": dumps(PACK)},
        "many": {"count": 100, "path": "i{n}.json", "text": large},
    }
    # each quote takes one byte more in the message that carries the folder
    quotes = small[:-1] + ',"tags":[' + ",".join(['"x"'] * 12) + "]}"
    quotes += "\n" * (2800 - len(quotes))
    yield {
        "about": "small enough in characters, too large as sent",
        "files": {"pack.json": dumps(PACK)},
        "many": {"count": 1000, "path": "i{n}.json", "text": quotes},
    }


def _word_cases() -> Iterator[dict[str, Any]]:
    """Language packs."""
    good = {
        "save": "\u0417\u0431\u0435\u0440\u0435\u0433\u0442\u0438",
        "door_unlock_confirm": "\u0412\u0456\u0434\u0447\u0438\u043d\u0438\u0442\u0438 {name}?",
    }
    yield words("an ordinary language pack", good)
    for about, strings in {
        "no text": {},
        "a list of texts": ["a"],
        "an empty text": {"save": ""},
        "a text that is a number": {"save": 1},
        "a text that is an object": {"save": {"a": "b"}},
        "a key with a capital": {"Save": "x"},
        "a key with a line break": {"save\n": "x"},
        "a key of 81 letters": {"x" * 81: "x"},
        "a text of 2,001 letters": {"save": "x" * 2001},
        "a text of 2,000 emoji": {"save": "\U0001fa91" * 2000},
        "an address": {"save": "https://evil.example"},
        "the start of an address": {"save": "https://\u2026"},
        "www alone": {"save": "www."},
        "www and a letter": {"save": "www.\u00e9"},
        "a script": {"save": "javascript:x"},
        "a word before a colon": {"save": "File: {name}"},
        "a file address": {"save": "file:x"},
        "a file address with an i without a dot": {"save": "f\u0131le:x"},
        "a text with line breaks and tabs": {"save": "a\r\n\tb"},
        "a text with direction marks": {"save": "\u200fa\u200e"},
        "a text read from the right": {"save": "\u202ea"},
        "a text with a blank nobody sees": {"save": "a\u200bb"},
        "a text with NUL": {"save": "a\u0000b"},
        "a placeholder that is missing": {"door_unlock_confirm": "?"},
        "markup": {"save": "<b>x</b>"},
    }.items():
        yield words(f"texts: {about}", strings)
    yield words("texts: a field twice", '{"save":"","save":"x"}')
    for about, fields in {
        "no language": {"language": None},
        "a language with a region": {"language": "pt-br"},
        "a language with a script": {"language": "zh-hant"},
        "a language with a line break": {"language": "uk\n"},
        "a language in capitals": {"language": "UK"},
        "English": {"language": "en"},
        "no kind": {"kind": None},
        "furniture": {"kind": "furniture"},
    }.items():
        yield words(f"language: {about}", good, **fields)
    case = words("a language pack with an item", good)
    yield {**case, "files": {**case["files"], "chair.json": dumps(CHAIR)}}
    yield {"about": "a language pack without texts", "files": {"pack.json": dumps(WORDS)}}
    for count in (10000, 10001):
        yield words(f"{count} texts", dumps({f"k{n}": "x" for n in range(count)}))
    yield words("texts of 400,001 characters", {"pieces": [dumps(good), [" ", 400001 - len(dumps(good))]]})


def _style_cases() -> Iterator[dict[str, Any]]:
    """Style packs."""
    yield looks("an ordinary style pack", [LOOK, ROOMS])
    for about, fields in {
        "every field": {"signal": True, "shadows": False, "sun": 0.3, "ao": 0.7},
        "only what a style must have": {"palette": None, "bg": None},
        "a name in 10 languages": {"name": {f"l{chr(97 + n)}": "x" for n in range(10)}},
        "a name in 11 languages": {"name": {f"l{chr(97 + n)}": "x" for n in range(11)}},
        "no name": {"name": {}},
        "a name that is one text": {"name": "Harbour"},
        "a name for a region": {"name": {"en-GB": "Harbour"}},
        "a name in Chinese signs": {"name": {"zh-hant": "\u6e2f\u53e3"}},
        "a name of 40 letters": {"name": {"en": "x" * 40}},
        "a name of 41 letters": {"name": {"en": "x" * 41}},
        "a name with a blank before it": {"name": {"en": " Harbour"}},
        "a name with a tag": {"name": {"en": "<b>Harbour"}},
        "a name with an address": {"name": {"en": "www.evil.example"}},
        "a name read from the right": {"name": {"en": "Har\u202ebour"}},
        "a name with a blank nobody sees": {"name": {"en": "Har\u200bbour"}},
        "a name of ours": {"name": {"en": "Cozy evening"}},
        "a name of ours in another language": {"name": {"en": "Harbour", "de": "NEON"}},
        "a name of ours with other signs": {"name": {"en": "Sy\u03b7th-wave"}},
        "a name of ours inside another": {"name": {"en": "Neon harbour"}},
        "an id of ours": {"id": "cozy"},
        "a choice as an id": {"id": "auto"},
        "Home 3D in the name": {"name": {"en": "Home 3D harbour"}},
        "Amluto in the id": {"id": "amluto_look"},
        "an id with a dash": {"id": "harbour-night"},
        "an id with a line break": {"id": "harbour\n"},
        "an id of 30 letters": {"id": "x" * 30},
        "an id of 31 letters": {"id": "x" * 31},
        "another style underneath": {"base": "cozy"},
        "no style underneath": {"base": None},
        "natural with a palette": {"natural": True},
        "not natural, with a palette": {"natural": False},
        "a field nobody knows": {"css": "body{display:none}"},
        "a font": {"font": "Comic Sans"},
        "one background colour": {"bg": ["#04090c"]},
        "three background colours": {"bg": ["#04090c"] * 3},
        "a background with an address": {"bg": ["url(https://evil.example/x)", "#04090c"]},
        "a short colour": {"bg": ["#fff", "#04090c"]},
        "a colour with a line break": {"bg": ["#04090c\n", "#04090c"]},
        "a colour with a transparency": {"bg": ["#04090cff", "#04090c"]},
        "no signal colours": {"signal": False},
        "a signal as a text": {"signal": "true"},
        "sun past the end": {"sun": 0.71},
        "sun as a text": {"sun": "0.3"},
        "sun as true": {"sun": True},
        "everything dark": {"dim": 1},
    }.items():
        yield looks(f"style: {about}", [{key: value for key, value in {**LOOK, **fields}.items() if value is not None}])
    for about, colours in {
        "lines that cannot be seen": {"line": "#10222c", "light": "#12242e"},
        "lines that are just the light": {"line": "#dfeaf0"},
        "faces that are all one": {"line": "#ffffff", "dark": "#445566", "light": "#445566"},
        "faces that are almost one": {"line": "#ffffff", "dark": "#445566", "light": "#4b5d6f"},
        "lines like the background": {"line": "#0b1a22"},
        "no light": {"light": None},
        "a colour nobody knows": {"glow": "#ffffff"},
        "a hue past the end": {"hue": 1.5},
        "a lift past the end": {"lift": 0.61},
        "too little contrast": {"contrast": 0.4},
        "too much contrast": {"contrast": 4.1},
    }.items():
        palette = {key: value for key, value in {**PALETTE, **colours}.items() if value is not None}
        yield looks(f"palette: {about}", [{**LOOK, "palette": palette}])
    grey = [{**LOOK, "palette": {**PALETTE, "line": f"#{n:02x}{n:02x}{n:02x}"}} for n in range(16, 80, 4)]
    for number, one in enumerate(grey):
        yield looks(f"palette: line grey {number}", [one])
    yield looks("no style", [])
    yield looks("the same id twice", [LOOK, LOOK])
    for count in (40, 41):
        yield looks(f"{count} styles", [{**LOOK, "id": f"s{n}"} for n in range(count)])
    yield looks("styles.json that is a list", dumps([LOOK]))
    yield looks("styles.json with another field", dumps({"styles": [LOOK], "css": "x"}))
    yield looks("styles.json that is no JSON", "{")
    yield looks("styles.json that is too large", {"pieces": [dumps({"styles": [LOOK]}), [" ", 50000]]})
    yield looks("an item beside the styles", [LOOK], files={"chair.json": dumps(CHAIR)})
    yield looks("texts beside the styles", [LOOK], files={"strings.json": '{"save":"x"}'})
    yield looks("a readme and a licence beside the styles", [LOOK], files={"README.md": "x", "LICENSE": "MIT"})
    yield looks("styles with a language", [LOOK], language="de")
    yield looks("styles that say furniture", [LOOK], kind=None)
    yield {"about": "a style pack without styles.json", "files": {"pack.json": dumps(STYLES)}}
    for length in (54, 55):
        name = "a" * (length - len(f"{'a' * 30}./harbour"))
        yield looks(f"an id and a style of {length} characters", [LOOK], id=f"{'a' * 30}.{name}")
    ours = {"id": "amluto.style-x", "publisher": "Amluto Solutions"}
    cozy = [{**LOOK, "id": "cozy", "name": {"en": "Cozy"}}]
    yield {**looks("a style of ours in our own pack", cozy, **ours), "official": True}
    yield looks("a style of ours in a pack that says it is ours", cozy, **ours)
    yield {**looks("a style of ours in a pack from our account with another id", cozy), "official": True}


def _protected_cases(packs: ModuleType) -> Iterator[dict[str, Any]]:
    """Language packs with texts that only our own packs may word."""
    keys = sorted(packs.PROTECTED_TEXTS)
    for about, strings in {
        "one": {keys[0]: "x", "save": "x"},
        "all of them": dict.fromkeys(keys, "x"),
        "only such": {keys[-1]: "x"},
    }.items():
        yield words(f"protected texts: {about}", strings)
        yield {**words(f"protected texts, from our own account: {about}", strings), "official": True}


def _dist_cases() -> Iterator[dict[str, Any]]:
    """Packs in one file."""
    files = {"pack.json": dumps(PACK), "chair.json": dumps(CHAIR), "LICENSE": "MIT"}
    for about, value in {
        "an ordinary one": {"files": files},
        "something beside the files": {"files": files, "official": True},
        "no files": {},
        "files that are a list": {"files": [files]},
        "a file that is no text": {"files": {**files, "chair.json": CHAIR}},
        "a path that climbs": {"files": {**files, "../x.json": "{}"}},
        "a hidden file": {"files": {**files, ".git/config": ""}},
        "a list": [files],
    }.items():
        yield {"about": f"one file: {about}", "dist": dumps(value)}
    yield {
        "about": "one file: half a character in a text",
        "dist": dumps({"files": files}).replace("Chair", "\\\\ud800"),
    }
    yield {
        "about": "one file: half a character in the file",
        "dist": dumps({"files": files}).replace("Chair", "\\ud800"),
    }
    yield {"about": "one file: no JSON", "dist": "home3d"}
    yield {"about": "one file: 20,000 brackets", "dist": {"pieces": [["[", 20000]]}}


def hostile(packs: ModuleType) -> Iterator[dict[str, Any]]:
    for cases in (_json_cases, _item_cases, _pack_cases, _word_cases, _dist_cases, _style_cases):
        yield from cases()
    yield from _protected_cases(packs)


# ---------------------------------------------------------------------------- every field with every odd value

# JSON as it stands in the file
ODD = [
    *(
        "null",
        "true",
        "false",
        "0",
        "-0",
        "-0.0",
        "1",
        "-1",
        "2",
        "3",
        "5",
        "10",
        "19",
        "19.0",
        "24",
        "25",
        "1.0",
        "0.01",
        "0.001",
    ),
    *(
        "0.5",
        "-0.5",
        "-0.5000001",
        "0.5000000000000001",
        "1.5",
        "2.5",
        "4.5",
        "60",
        "61",
        "99",
        "180",
        "360.5",
        "100000",
        "100001",
    ),
    *(
        "1e2",
        "1E+5",
        "1e-7",
        "5e-324",
        "0.1234567890123456789",
        "1e999",
        "-1e999",
        "NaN",
        "Infinity",
        "12345678901234567890",
    ),
    *(
        "9007199254740993",
        "1" + "0" * 40,
        "[]",
        "{}",
        "[1]",
        "[0,0]",
        "[[0,0],[0,0],[0,0]]",
        "[[0,0,1],[1,0,1]]",
        '["x"]',
        '{"en":"a"}',
        '{"x":1}',
    ),
    *(
        '""',
        '"x"',
        '"0.4"',
        '" 1 "',
        '"1_0"',
        '"_1"',
        '"1__0"',
        '"0x10"',
        '"1."',
        '".5"',
        '"."',
        '"-"',
        '"+1"',
        '"1e1"',
        '"1e"',
        '"nan"',
        '"-inf"',
        '"Infinity"',
    ),
    *(
        '"1e999"',
        '"1\\u0000"',
        '"\\u0661"',
        '"\\uff11"',
        '"\\u2003" ',
        '"\\u20031"',
        '"\\u001c1"',
        '"\\u200b1"',
        '"1\\n"',
        '"\\u4e00"',
        '"\\u00b2"',
        '"12345678901234567890"',
    ),
    *(
        '"a\\n"',
        '"https://x.example"',
        '"www.a"',
        '"f\\u0131le:x"',
        '"\\u202ex"',
        '"\\ud800"',
        '"\\u017f"',
        '"<b>"',
        '"{{7*7}}"',
        '"=1+1"',
    ),
    *(
        '"box"',
        '"poly"',
        '"wood"',
        '"front"',
        '"#12345"',
        '"#abcdef"',
        '"#ABCDEF\\n"',
        '"glow"',
        '"faint"',
        '"x"',
        '"y"',
        '"z"',
        '"left"',
        '"back"',
        '"top"',
    ),
    *(
        '"open"',
        '"slide"',
        '"travel"',
        '"cabinet"',
        '"glass"',
        '"half"',
        '"full"',
        '"wall"',
        '"ceiling"',
        '"floor"',
        '"stairs"',
        '"en"',
        '"seat"',
        '"hwd"',
    ),
    json.dumps("\u00e9" * 81),
    json.dumps("\U0001fa91" * 40),
    '"' + "x" * 200 + '"',
]
# a good value for each field, so that the odd ones are tried where the field belongs
_BIND = {"slot": "a", "kind": "open"}
_FRAME = {"u": 2, "form": "cabinet"}
_TALL = {"size": [0.6, 1, 2]}
_ALONE: dict[str, dict[str, Any]] = {
    **{"profile": {"shape": "lathe"}, "pts": {"shape": "poly"}, "rim": {"reel": 1}},
    **{key: {"shape": "shell", "side": [[0, 0, 1], [1, 0, 1]]} for key in ("side", "plan", "taper", "round")},
}
_BINDS = {
    **{
        "to": {"kind": "slide"},
        "axis": {"kind": "tilt"},
        "flicker": {"kind": "glow"},
        "run": {"kind": "travel"},
        "path": {"kind": "travel"},
    },
    "fold": {"kind": "travel", "run": [0, 1, 0]},
}


def _places(packs: ModuleType) -> Iterator[tuple[str, Any]]:
    """Every field Home 3D knows of an item, as an item with "@" in that field."""
    schema = {str(key): value for key, value in packs._ITEM_FIELDS.schema.items()}
    parts = {str(key): value for key, value in packs._PART_FIELDS.schema.items()}
    for field in schema:
        yield field, chair(**{field: "@"})
    for field in [*parts, "unknown"]:
        yield f"part {field}", chair({**_ALONE.get(field, {}), field: "@"})
    for field in [*map(str, parts["bind"].schema), "unknown"]:
        yield f"bind {field}", chair({"bind": {**_BIND, **_BINDS.get(field, {}), field: "@"}}, slots=_slot())
    for field in ("id", "kind", "name", "domains", "unknown"):
        yield f"slot {field}", chair({"bind": _BIND}, slots=[{"id": "a", "kind": "contact", field: "@"}])
    for field in [*map(str, packs.RACK_FRAME_SCHEMA.schema), "unknown"]:
        yield f"rack frame {field}", chair(rack_frame={**_FRAME, field: "@"}, **_TALL)
    for field in [*map(str, packs.RACK_GEAR_SCHEMA.schema), "unknown"]:
        yield f"rack gear {field}", chair(rack={"u": 1, field: "@"})
    for field in ("id", "params", "unknown"):
        yield f"kit {field}", chair(kit={"id": "stairs", "params": {}, field: "@"})
    yield "kit parameter", chair(kit={"id": "stairs", "params": {"a": "@"}})
    for shape, fields in packs.SYMBOL_FIELDS.items():
        whole = {"shape": shape, **dict.fromkeys(fields, 0.5)}
        for field in ("shape", *fields, "fill"):
            yield f"symbol {shape} {field}", chair(symbol=[{**whole, field: "@"}])
    for about, lists in {
        "size": chair(size=["@", 1, 1]),
        "name": chair(name={"en": "@"}),
        "variant": chair(variant={"en": "@"}),
        "tag": chair(tags=["@"]),
        "room": chair(room=["@"]),
        "colour": chair(colors={"wood": "@"}),
        "role name": chair(role_names={"wood": "@"}),
        "opening point": chair(opening=[[["@", 0], [0.5, 0], [0, 0.5]]]),
        "profile point": chair({"shape": "lathe", "profile": [["@", 0], [1, 1]]}),
        "side point": chair({"shape": "shell", "side": [[0, 0, "@"], [1, 0, 1]]}),
        "path point": chair(
            {"bind": {**_BIND, "kind": "travel", "path": [["@", 0, 0, 0], [0, 0, 0, 0]]}}, slots=_slot()
        ),
        "path heading": chair(
            {"bind": {**_BIND, "kind": "travel", "path": [[0, 0, 0, "@"], [0, 0, 0, 0]]}}, slots=_slot()
        ),
        "run": chair({"bind": {**_BIND, "kind": "travel", "run": ["@", 0, 0]}}, slots=_slot()),
        "domain": chair({"bind": _BIND}, slots=[{"id": "a", "kind": "contact", "domains": ["@"]}]),
        "part": chair(parts=["@"]),
        "symbol": chair(symbol=["@"]),
        "slot": chair({"bind": _BIND}, slots=["@"]),
    }.items():
        yield f"in {about}", lists


# for the fields of a style, beside ODD
ODD_STYLE = [
    '"neon"',
    '"day"',
    '"blueprint"',
    '"realistic"',
    '"#abcdef "',
    "0.6",
    "0.7",
    "0.61",
    "0.9",
    "4",
    "4.01",
    "-0.01",
]


def _style_places(packs: ModuleType) -> Iterator[tuple[str, Any]]:
    """Every field of a style, as a style with "@" in that field."""
    [style] = packs.STYLES_SCHEMA.schema["styles"].validators[0]
    known = {str(key): value for key, value in style.schema.items()}
    for field in [*known, "unknown"]:
        base = ROOMS if field in ("natural", "floors", "cutDark", "dim") else LOOK
        yield f"style {field}", {**base, field: "@"}
    for field in [*map(str, known["palette"].schema), "unknown"]:
        yield f"style palette {field}", {**LOOK, "palette": {**PALETTE, field: "@"}}
    yield "in style name", {**LOOK, "name": {"en": "@"}}
    yield "in style bg", {**LOOK, "bg": ["@", "#04090c"]}


def fields(packs: ModuleType) -> Iterator[dict[str, Any]]:
    for place, value in _places(packs):
        text = dumps(value)
        for token in ODD:
            yield {"about": f"{place}: {token[:40]}", "item": text.replace('"@"', token)}
    for field in [*map(str, packs.PACK_SCHEMA_V2.schema), "license", "unknown"]:
        for base, kind in ((PACK, ""), (WORDS, "language "), (STYLES, "style ")):
            head = {key: value for key, value in base.items() if field != "license" or key != "licence"}
            other = {
                "": {"chair.json": dumps(CHAIR)},
                "language ": {"strings.json": '{"save":"x"}'},
                "style ": {"styles.json": dumps({"styles": [LOOK]})},
            }[kind]
            for token in ODD:
                files = {"pack.json": dumps({**head, field: "@"}).replace('"@"', token), **other}
                yield {"about": f"{kind}pack {field}: {token[:40]}", "files": files}
    for place, value in _style_places(packs):
        text = dumps({"styles": [value]})
        for token in [*ODD, *ODD_STYLE]:
            files = {"pack.json": dumps(STYLES), "styles.json": text.replace('"@"', token)}
            yield {"about": f"{place}: {token[:40]}", "files": files}


# ---------------------------------------------------------------------------- random broken packs


def our_items(checkout: Path) -> list[tuple[str, str]]:
    """The item files of the packs repository: the name and the text. Not the texts and styles, which are no items."""
    return [
        (path.name, path.read_text(encoding="utf-8"))
        for folder in build_list.pack_folders(checkout)
        for path in sorted(folder.rglob("*.json"))
        if path.name not in ("pack.json", "strings.json", "styles.json")
    ]


def _paths(value: Any, before: tuple[Any, ...] = ()) -> Iterator[tuple[Any, ...]]:
    if before:
        yield before
    if isinstance(value, dict):
        for key in value:
            yield from _paths(value[key], (*before, key))
    elif isinstance(value, list):
        for index, one in enumerate(value[:6]):
            yield from _paths(one, (*before, index))


def _change(value: Any, names: list[str], dice: random.Random, tokens: list[str]) -> None:
    """One random change somewhere in an item or a pack.json."""
    places = list(_paths(value))
    if not places:
        return
    *way, last = dice.choice(places)
    holder = value
    for key in way:
        holder = holder[key]
    old, act = holder[last], dice.random()
    if act < 0.2:
        del holder[last]
    elif act < 0.5:
        tokens.append(dice.choice(ODD))
        holder[last] = f"@{len(tokens) - 1}@"
    elif act < 0.7:
        tokens.append(dice.choice(ODD))
        (holder if isinstance(holder, dict) else value)[dice.choice(names)] = f"@{len(tokens) - 1}@"
    elif act < 0.75 and isinstance(holder, dict):
        holder[dice.choice(names)] = holder.pop(last)
    elif isinstance(old, (int, float)) and not isinstance(old, bool):
        holder[last] = old * dice.choice([-1, 1.0001, 3, 1000, 1e-9])
    elif isinstance(old, str):
        at = dice.randint(0, len(old))
        holder[last] = (
            old[:at]
            + dice.choice(
                [
                    "\n",
                    " ",
                    "\u2028",
                    "A",
                    "http://e",
                    "www.x",
                    "\u017f",
                    "\u200d",
                    "\u202e",
                    "\U0001fa91",
                    "\u0301",
                    "\u0000",
                    "x" * 90,
                ]
            )
            + old[at:]
        )
    elif isinstance(old, list):
        holder[last] = old * dice.choice([0, 2, 3, 40]) if act < 0.95 else [old]
    elif isinstance(old, dict):
        holder[last] = [old]


def _break_text(text: str, dice: random.Random) -> str:
    """One random change of the text itself."""
    at = dice.randrange(len(text))
    return dice.choice(
        [
            text[:at],
            text[:at] + text[at + 1 :],
            text[:at] + dice.choice('{}[]",:\\0-.eE+ntf\u0000\u00a0\n\t\ufeff') + text[at:],
            text[:at] + text[at : at + 20] + text[at:],
            text[:at] + "\\u" + dice.choice(["d800", "dc00", "0000", "202e", "0041", "zzzz"]) + text[at:],
        ]
    )


def broken(
    checkout: Path, count: int, seed: int, packs: ModuleType, longest: int | None = None
) -> Iterator[dict[str, Any]]:
    """Random broken variants of good packs: an item of ours, and sometimes the pack.json or the folder."""
    dice = random.Random(seed)
    items = [one for one in our_items(checkout) if longest is None or len(one[1]) <= longest]
    # items with each field once: the rare fields would hardly come up in ours
    special = [json.loads(dumps(value).replace('"@"', "0.5")) for _place, value in _places(packs)]
    known = [
        str(key)
        for key in (*packs._ITEM_FIELDS.schema, *packs._PART_FIELDS.schema, *packs._PART_FIELDS.schema["bind"].schema)
    ]
    names = [*known, "script", "\u202e", "", "en", "de", "wood", "r", "x1"]
    for _ in range(count):
        if dice.random() < 0.25:
            name, value = "chair.json", copy.deepcopy(dice.choice(special))
        else:
            name, text = dice.choice(items)
            value = json.loads(text)
        head: dict[str, Any] = dict(PACK)
        tokens: list[str] = []
        which = dice.random()
        for _change_no in range(dice.choice([1, 1, 1, 2, 3])):
            _change(
                head if which < 0.12 else value,
                [*PACK, "kind", "language", "license", "release_note"] if which < 0.12 else names,
                dice,
                tokens,
            )
        text, first = (
            json.dumps(one, ensure_ascii=dice.random() < 0.5, separators=(",", ":")) for one in (value, head)
        )
        for number, token in enumerate(tokens):
            text, first = text.replace(f'"@{number}@"', token), first.replace(f'"@{number}@"', token)
        if dice.random() < 0.1:
            text = _break_text(text, dice)
        if dice.random() < 0.05:
            name = dice.choice(
                [f"a/{name}", f"../{name}", name.upper(), name[:-5], f"{name}\n", f"a/b/c/d/{name}", f"a//{name}"]
            )
        # a half character cannot be in a file
        case = {"files": {"pack.json": first, name: text.encode("utf-8", "replace").decode()}}
        yield {**case, "official": True} if dice.random() < 0.02 else case


# ---------------------------------------------------------------------------- names

_US = ("amluto", "Amluto Solutions", "Home 3D", "home-3d-packs", "Home Assistant", "official", "Household", "support")


def some_names(count: int = 600, seed: int = 3) -> list[str]:
    """Names that are ours, look like ours, or must stay free."""
    names = [
        *_US,
        *(
            "Acme",
            "homelab3d",
            "Smart home lights",
            "aiuto",
            "team-luto",
            "aml-uto",
            "arnluto",
            "ammluto",
            "amlto",
            "amulto",
        ),
        *(
            "home-3d-printing",
            "the real home3d",
            "home3dofficial",
            "My Home 3D rooms",
            "Stra\u00dfe",
            "\u0130stanbul",
            "\u00c5ngstr\u00f6m",
        ),
        *(
            "",
            " ",
            "...",
            "\u6c99\u53d1",
            "\u0645\u0628\u0644",
            "\u0421\u0442\u0456\u043b",
            "K\u00fcche",
            "\ufb01ne",
            "\u00bd",
            "\u2460",
            "x" * 80,
            "ab" * 40,
            "pro" * 26,
        ),
        *(
            "packs" * 16,
            "home3d" + "packs" * 14,
            "\u200bAcme",
            "Ac\u00adme",
            "A\u202eB",
            "\U0001fa91",
            "a\u200d",
            "\u0915\u094d\u200d\u0937",
            "\ufdfa",
            "\u1e9e",
            "\u01c5",
            "0",
            "|||",
        ),
    ]
    dice = random.Random(seed)
    alike = "a\u0430\u03b1l1i|\u0456\u0131\u0142o0\u043e\u03bfu\u03c5t\u0442\u0167m\u043ch\u043de\u0435s\u0455"
    alike += "-_. \u0301\u200b\uff21\U0001d400"
    while len(names) < count:
        letters = list(dice.choice(_US))
        for _ in range(dice.choice([1, 1, 2, 3])):
            at = dice.randrange(len(letters))
            letters[at : at + dice.choice([0, 1, 1])] = dice.choice(
                [dice.choice(alike), letters[at] * 2, letters[at].upper(), ""]
            )
            letters = letters or ["x"]
        names.append("".join(letters))
    return names


# ---------------------------------------------------------------------------- commands


def make(packs: ModuleType) -> dict[str, int]:
    """Write the files in tests/pack_vectors that need nothing but this repository."""
    FOLDER.mkdir(exist_ok=True)
    return {
        "hostile.jsonl": write_cases(FOLDER / "hostile.jsonl", judged(hostile(packs), packs)),
        "fields.jsonl.gz": write_cases(FOLDER / "fields.jsonl.gz", judged(fields(packs), packs)),
        "names.jsonl": write_cases(FOLDER / "names.jsonl", (name_verdict(name, packs) for name in some_names())),
    }


def ours(checkout: Path) -> Iterator[dict[str, Any]]:
    """Every pack of the packs repository, as a folder and as its one file."""
    for folder in build_list.pack_folders(checkout):
        files = {
            path.relative_to(folder).as_posix(): path.read_bytes().decode()
            for path in sorted(folder.rglob("*"))
            if path.is_file()
        }
        yield {"about": folder.name, "files": files, "official": True}
        dist = (checkout / build_list.DIST / f"{folder.name}.json").read_bytes().decode()
        yield {"about": f"{folder.name}, one file", "dist": dist, "official": True}


KEYS = ("ok", "code", "hash", "files_hash", "left_out")


def agrees(case: dict[str, Any], now: dict[str, Any]) -> bool:
    """Whether a case still says what Home 3D says now, on either library."""
    if "name" in case:
        return case == now
    if case["ok"] or now["ok"]:
        return all(case.get(key) == now.get(key) for key in KEYS)
    return now["code"] in (case["code"], case.get("or"))


def differences(path: Path, packs: ModuleType) -> Iterator[tuple[dict[str, Any], dict[str, Any]]]:
    """The cases of a file about which this Home 3D says something else, with what it says."""
    here = library(packs)
    for case in read_cases(path):
        now = name_verdict(case["name"], packs) if "name" in case else verdict(case, packs)
        if case.get("only") == here and now["ok"]:
            continue
        if not agrees(case, now):
            yield case, now


def library(packs: ModuleType) -> str:
    """The library that checks schemas here."""
    return "probatio" if type(packs.PACK_SCHEMA_V2).__module__.startswith("probatio") else "voluptuous"


def merge(path: Path, packs: ModuleType) -> tuple[int, int]:
    """Put into a file what this library says differently from the one that made it; how many verdicts and how many
    reasons that are."""
    here = library(packs)
    other = "voluptuous" if here == "probatio" else "probatio"
    verdicts = reasons = 0
    cases = []
    for case in read_cases(path):
        now = verdict(case, packs)
        if now["ok"] != case["ok"]:
            verdicts += 1
            refused = {"ok": False, "code": now["code"] if case["ok"] else case["code"]}
            case = {k: v for k, v in case.items() if k not in KEYS} | refused | {"only": other if case["ok"] else here}
        elif not agrees(case, now):
            if case["ok"]:
                raise SystemExit(f"both libraries accept a pack and read it differently: {case.get('about')}")
            reasons += 1
            case = {**case, "or": now["code"]}
        cases.append(case)
    if verdicts or reasons:
        write_cases(path, cases)
    return verdicts, reasons


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("command", choices=["make", "judge", "ours", "random"])
    parser.add_argument("path", type=Path, nargs="?", help="a file of cases, or a checkout of the packs repository")
    parser.add_argument("--out", type=Path)
    parser.add_argument("--count", type=int, default=2000)
    parser.add_argument("--seed", type=int, default=1)
    parser.add_argument("--longest", type=int, help="only items of at most so many characters")
    parser.add_argument("--merge", action="store_true")
    args = parser.parse_args()
    packs = build_list.load_packs_module(ROOT)
    if args.command == "make":
        print(make(packs))
    elif args.command == "ours":
        print(write_cases(args.out, judged(ours(args.path), packs)), "cases")
    elif args.command == "random":
        print(
            write_cases(args.out, judged(broken(args.path, args.count, args.seed, packs, args.longest), packs)), "cases"
        )
    elif args.merge:
        verdicts, reasons = merge(args.path, packs)
        print(f"{library(packs)}: {verdicts} other verdicts, {reasons} other reasons")
    else:
        found = list(differences(args.path, packs))
        for case, now in found[:20]:
            print(json.dumps({k: v for k, v in case.items() if k in ("about", "only", *KEYS)}), "now", json.dumps(now))
        print(f"{len(found)} differences with {library(packs)}")
        sys.exit(bool(found))


if __name__ == "__main__":
    main()
