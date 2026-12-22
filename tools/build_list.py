"""Make and check the pack list v2 and the one-file packs of the packs repository (#723, #727).

    python tools/build_list.py dist ROOT --home3d HOME3D     write dist/<pack id>.json for every pack folder
    python tools/build_list.py list ROOT --home3d HOME3D     write list/v2/index.json
    python tools/build_list.py check ROOT --home3d HOME3D    write nothing, fail when either is not up to date

ROOT is a checkout of amluto-solutions/home-3d-packs, HOME3D one of Home 3D (its packs.py checks the packs). The script
and pack_sets.json next to it are made to be copied into the tools folder of the packs repository: they need nothing
else from Home 3D's own tools.

`dist/<pack id>.json` holds every file of a pack folder ({"files": {path: text}}), so Home 3D adds a pack with one
request. The check fails when it is not byte for byte what the folder gives, and for a dist file without a folder.

The list holds what index.json says of each pack, and also the commit that last changed the pack and a hash of its
files: Home 3D installs and updates a listed pack from that commit only. A commit cannot name itself, so the list is
made after the packs and dist are committed, and committed next:

    1. packs and dist, commit;  2. list, commit;  3. push both together.

Merge such a change with a merge commit or a fast forward: a squash makes new commits, and `check` then fails on the
main branch until the list is made again. The check needs the whole history (fetch-depth: 0).

Needs git, Python 3.11+ and the package "voluptuous".
"""

from __future__ import annotations

import argparse
import importlib.util
import json
from pathlib import Path
import subprocess
import sys
from types import ModuleType
from typing import Any

REPO = "amluto-solutions/home-3d-packs"
INDEX_FILE = "index.json"
DIST = "dist"
LIST_FILE = "list/v2/index.json"
LIST_FORMAT = "home3d-pack-list"
LIST_VERSION = 2
SETS_FILE = Path(__file__).resolve().parent / "pack_sets.json"


class ListError(Exception):
    """The list or a dist file cannot be made."""


def load_packs_module(home3d: Path) -> ModuleType:
    """Home 3D's own pack check (packs.py only needs voluptuous)."""
    path = home3d / "custom_components" / "home_3d" / "packs.py"
    if not path.is_file():
        raise ListError(f"{path} not found: --home3d must name a Home 3D checkout")
    spec = importlib.util.spec_from_file_location("home3d_packs_for_list", path)
    assert spec and spec.loader
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def pack_folders(root: Path) -> list[Path]:
    return sorted(p for p in root.iterdir() if not p.name.startswith(".") and (p / "pack.json").is_file())


# ---------------------------------------------------------------------------- dist


def dist_text(folder: Path, packs: ModuleType) -> str:
    """A pack folder as its one file; raises PackError when the pack does not check."""
    files = packs.read_folder(folder)
    packs.verify_folder(files)
    return json.dumps({"files": files}, sort_keys=True, ensure_ascii=False, separators=(",", ":")) + "\n"


def built_dist(root: Path, packs: ModuleType) -> dict[str, bytes]:
    """The dist files (name -> bytes) of the pack folders in `root`."""
    built = {}
    for folder in pack_folders(root):
        try:
            built[f"{folder.name}.json"] = dist_text(folder, packs).encode()
        except packs.PackError as err:
            raise ListError(f"{folder.name}: {err}") from err
    return built


def stale_dist(root: Path, built: dict[str, bytes]) -> list[str]:
    """The dist files that are missing, differ or belong to no pack folder."""
    dist = root / DIST
    there = {p.name: p.read_bytes() if p.is_file() else b"" for p in dist.iterdir()} if dist.is_dir() else {}
    return sorted(name for name in built.keys() | there.keys() if built.get(name) != there.get(name))


def write_dist(root: Path, packs: ModuleType) -> list[str]:
    """Bring dist up to date; returns the names of the changed files."""
    built = built_dist(root, packs)
    changed = stale_dist(root, built)
    (root / DIST).mkdir(exist_ok=True)
    for name in changed:
        if name in built:
            (root / DIST / name).write_bytes(built[name])
        else:
            (root / DIST / name).unlink()
    return changed


# ---------------------------------------------------------------------------- the list


def _git(root: Path, *args: str) -> str:
    done = subprocess.run(
        ["git", "-C", str(root), *args], capture_output=True, text=True, encoding="utf-8", check=False
    )
    if done.returncode != 0:
        raise ListError(f"git {args[0]}: {done.stderr.strip()}")
    return done.stdout.strip()


def _last_commit(root: Path, pack_id: str) -> tuple[str, str]:
    """The commit that last changed a pack or its dist file, and its date; both must be committed as they are."""
    paths = (pack_id, f"{DIST}/{pack_id}.json")
    if changed := _git(root, "status", "--porcelain", "--", *paths):
        raise ListError(f"{pack_id}: commit the pack and its dist file first:\n{changed}")
    commit, date = _git(root, "log", "-1", "--format=%H %cI", "--", *paths).split(" ")
    return commit, date


def _sets(sets_file: Path, listed: set[str]) -> list[dict[str, Any]]:
    """The sets, each with its listed packs; a set of which none is listed is left out."""
    sets = json.loads(sets_file.read_text(encoding="utf-8"))["sets"]
    kept = [{**one, "packs": [pack_id for pack_id in one["packs"] if pack_id in listed]} for one in sets]
    return [one for one in kept if one["packs"]]


def build_list(root: Path, packs: ModuleType, sets_file: Path = SETS_FILE) -> dict[str, Any]:
    """The list v2 of the packs in `root`; raises ListError."""
    if _git(root, "rev-parse", "--is-shallow-repository") == "true":
        raise ListError("this checkout has no whole history (fetch-depth: 0), so the commits cannot be named")
    index = json.loads((root / INDEX_FILE).read_text(encoding="utf-8"))["packs"]
    by_id = {entry["id"]: entry for entry in index}
    folders = [folder.name for folder in pack_folders(root)]
    if others := sorted(by_id.keys() - set(folders)):
        # a pack of somebody else: a person has to look at one commit of it, and that commit goes into the list
        raise ListError(f"list v2 cannot hold packs of other repositories yet: {', '.join(others)}")
    entries, dates = [], []
    for pack_id in folders:
        files = packs.read_folder(root / pack_id)
        pack = packs.verify_folder(files)
        entry = dict(by_id.get(pack_id, {}))
        if (pack["id"], pack["release"]) != (entry.get("id"), entry.get("release")):
            raise ListError(f"{pack_id}: {INDEX_FILE} is out of date, run tools/build_index.py first")
        commit, date = _last_commit(root, pack_id)
        del entry["url"], entry["source"]
        entries.append({**entry, "repo": REPO, "commit": commit, "folder": pack_id, "hash": packs.files_hash(files)})
        dates.append(date)
    return {
        "format": LIST_FORMAT,
        "version": LIST_VERSION,
        # the latest change of a listed pack, so the same packs give the same list
        "made": max(dates, default=""),
        "sets": _sets(sets_file, set(folders)),
        "packs": entries,
    }


def text_of(made: dict[str, Any]) -> str:
    return json.dumps(made, indent=1, ensure_ascii=False, sort_keys=True) + "\n"


def problems_of(root: Path, packs: ModuleType, sets_file: Path = SETS_FILE) -> list[str]:
    """What is not up to date in a checkout."""
    if stale := stale_dist(root, built_dist(root, packs)):
        return [f"{DIST} is not what the pack folders give: {', '.join(stale)}"]
    path = root / LIST_FILE
    there = path.read_text(encoding="utf-8") if path.is_file() else ""
    return [] if there == text_of(build_list(root, packs, sets_file)) else [f"{LIST_FILE} is out of date"]


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("command", choices=["dist", "list", "check"])
    parser.add_argument("root", type=Path, help="a checkout of the packs repository")
    parser.add_argument("--home3d", type=Path, required=True, help="a Home 3D checkout (its packs.py checks the packs)")
    args = parser.parse_args()
    try:
        packs = load_packs_module(args.home3d)
        if args.command == "dist":
            print(f"changed in {DIST}: {', '.join(write_dist(args.root, packs)) or 'nothing'}")
        elif args.command == "list":
            if stale := stale_dist(args.root, built_dist(args.root, packs)):
                raise ListError(f"run `dist` and commit first: {', '.join(stale)}")
            made = build_list(args.root, packs)
            path = args.root / LIST_FILE
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text(text_of(made), encoding="utf-8", newline="\n")
            print(f"wrote {path}: {len(made['packs'])} packs, {len(made['sets'])} sets")
        elif problems := problems_of(args.root, packs):
            sys.exit("\n".join(problems))
        else:
            print("ok: dist and the list are up to date")
    except ListError as err:
        sys.exit(str(err))


if __name__ == "__main__":
    main()
