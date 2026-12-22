"""Build the furniture packs that ship inside Home 3D: one file per pack, from the folders in packs/.

    python tools/build_bundled.py                 write custom_components/home_3d/bundled_packs/<pack id>.json
    python tools/build_bundled.py --check         write nothing, fail when those files are not up to date
    python tools/build_bundled.py --dist FOLDER   write FOLDER/<pack id>.json for every pack in packs/, shipped or
                                                  not: {"files": {path: text}}, what a folder import takes

Run it after every change in packs/ and commit the result; tests/test_build_bundled.py fails until then. SHIPPED below
is the only list of the packs that ship. To take a pack out of Home 3D, remove its line and run this again.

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
import sys
from typing import Any

sys.path.insert(0, str(Path(__file__).resolve().parent))
import fp3dpack  # noqa: E402
from pack_source import PACKS, ROOT  # noqa: E402

# The packs that ship with Home 3D. Folders in packs/ that are not listed are published, but do not ship.
SHIPPED = (
    "amluto.bedroom",
    "amluto.celebrations",
    "amluto.decor",
    "amluto.devices",
    "amluto.festive",
    "amluto.games",
    "amluto.halloween",
    "amluto.hobby",
    "amluto.household",
    "amluto.ikea-uk",
    "amluto.it",
    "amluto.kitchen-bath",
    "amluto.living",
    "amluto.makers",
    "amluto.office",
    "amluto.outdoor",
    "amluto.outdoor-hardscape",
    "amluto.outdoor-plants",
    "amluto.unifi",
    "amluto.workshop",
)
OUT = ROOT / "custom_components" / "home_3d" / "bundled_packs"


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


def out_of_date(built: dict[str, bytes], out: Path = OUT) -> list[str]:
    """The names in `out` that are missing, differ or should not be there."""
    there = {path.name: path.read_bytes() if path.is_file() else b"" for path in out.iterdir()} if out.is_dir() else {}
    return sorted(name for name in built.keys() | there.keys() if built.get(name) != there.get(name))


def write_dist(target: Path, source: Path = PACKS) -> int:
    """Every pack of `source` as one file of its files; returns how many."""
    folders = sorted(folder for folder in source.iterdir() if (folder / "pack.json").is_file())
    target.mkdir(parents=True, exist_ok=True)
    for folder in folders:
        fp3dpack.check(folder)
        text = _json({"files": fp3dpack.read_folder(folder)}) + "\n"
        (target / f"{folder.name}.json").write_bytes(text.encode())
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
    changed = out_of_date(built)
    if args.check:
        if changed:
            sys.exit(f"out of date, run python tools/build_bundled.py: {', '.join(changed)}")
        print(f"{len(built)} built packs are up to date")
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
    print(f"{len(built)} packs, {sum(map(len, built.values()))} bytes; changed: {', '.join(changed) or 'none'}")


if __name__ == "__main__":
    main()
