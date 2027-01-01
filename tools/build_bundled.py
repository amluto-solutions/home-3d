"""Build the furniture packs that ship inside Home 3D: one file per pack, from the folders in packs/; the names of the
items in the packs that do not ship (custom_components/home_3d/pack_names.json), for the library's search (#726); the
UniFi camera models (camera_shapes.json), which a placed Protect camera gets by itself (#728); and the texts that offer
a language that does not ship, in that language (languages_left.json, #791).

    python tools/build_bundled.py                 write custom_components/home_3d/bundled_packs/<pack id>.json
                                                  pack_names.json, camera_shapes.json, languages_left.json and IKEA catalogue counts
    python tools/build_bundled.py --check         write nothing, fail when those files are not up to date
    python tools/build_bundled.py --dist FOLDER   write FOLDER/<pack id>.json for every pack in packs/, shipped or
                                                  not: {"files": {path: text}}, what a folder import takes

Run it after every change in packs/ and commit the result; tests/test_build_bundled.py fails until then. SHIPPED below
is the only list of the furniture packs that ship (no style pack does; a language ships when its folder is in
custom_components/home_3d/bundled_languages instead of packs/). To take a pack out of Home 3D, remove its line and run this again: the names
list then has its items.

A built file holds the pack as Home 3D's own check returns it (packs.verify_folder), with the defaults filled in, so
Home Assistant reads it at start without checking it again. It is plain JSON with sorted keys and one item per line:
the same bytes on every system, and a change of one item is a change of one line. (Compressed files load no faster,
are no smaller once the download is zipped, and their bytes depend on the version of zlib.)

Needs the package "voluptuous".
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path
import re
import sys
from typing import Any

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build_list  # noqa: E402
import fp3dpack  # noqa: E402
import ikea_counts  # noqa: E402
from pack_source import PACKS, ROOT  # noqa: E402

# The packs that ship with Home 3D. Folders in packs/ that are not listed are published, but do not ship.
SHIPPED = (
    "amluto.bedroom",
    "amluto.decor",
    "amluto.devices",
    "amluto.household",
    "amluto.it",
    "amluto.kitchen-bath",
    "amluto.living",
    "amluto.office",
    "amluto.outdoor",
)
# Packs that do not ship and that the search does not name: "Add pack" could not open them, as they are not in the
# public pack list yet. Remove a line when its pack is published.
UNPUBLISHED: tuple[str, ...] = ()
OUT = ROOT / "custom_components" / "home_3d" / "bundled_packs"
NAMES = ROOT / "custom_components" / "home_3d" / "pack_names.json"
CAMERA_PACK = "amluto.unifi"
CAMERA_TAG = "security camera"  # as in camera_looks.py
SHAPES = ROOT / "custom_components" / "home_3d" / "camera_shapes.json"
LANGUAGES = ROOT / "custom_components" / "home_3d" / "languages_left.json"
# the texts of the message that offers a language (panel.ts): they show before the pack is there
OFFER_TEXTS = ("lang_offer", "lang_offer_add", "left_title", "left_text", "left_text_one", "left_later")


def _json(data: Any) -> str:
    return json.dumps(data, sort_keys=True, ensure_ascii=False, separators=(",", ":"))


def built_text(pack: dict[str, Any]) -> str:
    """A checked pack as its built file: the pack's own fields on the first line, then one item per line."""
    head = _json({key: value for key, value in pack.items() if key != "items"})
    items = ",\n".join(_json(item) for item in pack["items"])
    return f'{head[:-1]},"items":[\n{items}\n]}}\n'


def build(source: Path = PACKS, shipped: tuple[str, ...] = SHIPPED) -> dict[str, bytes]:
    """The built files (name -> bytes) of the shipped packs; raises PackError when a pack does not check."""
    built: dict[str, bytes] = {}
    for pack_id in sorted(shipped):
        pack = fp3dpack.check(source / pack_id)
        if pack["id"] != pack_id:
            raise fp3dpack.packs.PackError("invalid_content", f"packs/{pack_id} holds the pack {pack['id']}")
        built[f"{pack_id}.json"] = built_text(pack).encode()
    return built


def _words(text: str) -> set[str]:
    return set(re.findall(r"\w+", text.lower().replace("_", " ")))


def _named(item: dict[str, Any]) -> dict[str, Any]:
    """What the search reads of an item: its names, kind, family and tags. A tag that only repeats words of the name or
    the id is left out: they find the item already."""
    named = {key: item[key] for key in ("id", "name", "group", "family", "ikea") if item.get(key)}
    said = _words(" ".join([item["id"], *item["name"].values()]))
    if tags := [tag for tag in item.get("tags") or [] if not _words(tag) <= said]:
        named["tags"] = tags
    return named


def names_text(source: Path = PACKS, shipped: tuple[str, ...] = SHIPPED) -> bytes:
    """The names list: the furniture packs of `source` that are published but do not ship, one item per line."""
    left = sorted(p.parent.name for p in source.glob("*/pack.json") if p.parent.name not in {*shipped, *UNPUBLISHED})
    packs = []
    for pack_id in left:
        pack = fp3dpack.check(source / pack_id)
        if not fp3dpack.packs.holds_items(pack):
            continue
        items = ",\n".join(_json(_named(item)) for item in pack["items"])
        packs.append(f'{{"id":{_json(pack_id)},"name":{_json(pack["name"])},"items":[\n{items}\n]}}')
    return ('{"packs":[' + ",\n".join(packs) + "]}\n").encode()


def languages_text(source: Path = PACKS) -> bytes:
    """The languages that are in `source`, so do not ship: their pack and OFFER_TEXTS in that language, one per line."""
    lines = []
    for folder in sorted(source.glob("*/strings.json")):
        pack = fp3dpack.check(folder.parent)
        if missing := [key for key in OFFER_TEXTS if key not in pack["strings"]]:
            raise fp3dpack.packs.PackError("invalid_content", f"{pack['id']} needs the texts {', '.join(missing)}")
        texts = {key: pack["strings"][key] for key in OFFER_TEXTS}
        lines.append(f"{_json(pack['language'])}:{_json({'id': pack['id'], 'name': pack['name'], 'texts': texts})}")
    return ('{"languages":{\n' + ",\n".join(lines) + "\n}}\n").encode()


def shapes_text(source: Path = PACKS) -> bytes:
    """The UniFi pack with its cameras alone."""
    pack = fp3dpack.check(source / CAMERA_PACK)
    cameras = [item for item in pack["items"] if CAMERA_TAG in item.get("tags", [])]
    return built_text({key: pack[key] for key in ("id", "release")} | {"items": cameras}).encode()


def out_of_date(built: dict[str, bytes], out: Path = OUT) -> list[str]:
    """The names in `out` that are missing, differ or should not be there."""
    there = {path.name: path.read_bytes() if path.is_file() else b"" for path in out.iterdir()} if out.is_dir() else {}
    return sorted(name for name in built.keys() | there.keys() if built.get(name) != there.get(name))


def write_dist(target: Path, source: Path = PACKS) -> int:
    """Every pack of `source` as one file of its files; returns how many."""
    folders = sorted(folder for folder in source.iterdir() if (folder / "pack.json").is_file())
    target.mkdir(parents=True, exist_ok=True)
    for folder in folders:
        (target / f"{folder.name}.json").write_bytes(build_list.dist_text(folder, fp3dpack.packs).encode())
    return len(folders)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--check", action="store_true", help="write nothing, fail when a built file is out of date")
    parser.add_argument("--dist", type=Path, help="write one file per pack in packs/ to this folder instead")
    args = parser.parse_args()
    if args.dist:
        print(f"wrote {write_dist(args.dist)} packs to {args.dist}")
        return
    built = build()
    lists = {NAMES: names_text(), SHAPES: shapes_text(), LANGUAGES: languages_text()}
    lists[ikea_counts.CATALOGUE] = ikea_counts.catalogue_text()
    changed = out_of_date(built)
    lists_changed = [path.name for path, data in lists.items() if not path.is_file() or path.read_bytes() != data]
    if args.check:
        if changed or lists_changed:
            listed = ", ".join(changed + lists_changed)
            sys.exit(f"out of date, run python tools/build_bundled.py: {listed}")
        print(f"{len(built)} built packs, the names list, the camera shapes and the offered languages are up to date")
        return
    if folders := [name for name in changed if (OUT / name).is_dir()]:
        # not removed: a branch from before the move may have brought new items there
        sys.exit(f"{OUT} holds folders, move what they hold to packs/ and remove them: {', '.join(folders)}")
    OUT.mkdir(exist_ok=True)
    for name in changed:
        if name in built:
            (OUT / name).write_bytes(built[name])
        else:
            (OUT / name).unlink()
    for path, data in lists.items():
        path.write_bytes(data)
    print(f"{len(built)} packs, {sum(map(len, built.values()))} bytes; changed: {', '.join(changed) or 'none'}")


if __name__ == "__main__":
    main()
