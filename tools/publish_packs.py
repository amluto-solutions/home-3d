"""Publish the packs that ship with Home 3D into a checkout of the packs repository (#27).

    python tools/publish_packs.py PACKS_CHECKOUT [--source PACKS_FOLDER]

Every pack folder in packs/, whether it ships with Home 3D or not, and the language packs that ship
(custom_components/home_3d/bundled_languages) are published: furniture, styles and languages. Each is checked first
with the same schema and limits Home Assistant uses on import (tools/fp3dpack.py), and a pack whose content differs
from its copy in the checkout must have a higher `release` than that copy: the update check compares releases only. If
any pack fails, nothing is written.
Otherwise each pack folder is copied into the checkout (files that are gone from the pack are removed from its copy),
and README.md (readme() below: change its text there), NOTICE and LICENSE at the top of the checkout are written again.
CONTRIBUTING.md and community.json are written by hand in that repository. Git data and folders of other packs
in the checkout are left alone. When the checkout has tools/build_index.py (#336), index.json (the list the Library's
Browse packs tab shows) is built again from the packs, keeping the community entries it lists. When it has a dist
folder (#723), its one-file packs are made again too. Commit, push and tag the checkout yourself; see docs/packs.md
("Publishing the packs"), also for the pack list v2, which is made after that commit (tools/build_list.py).

Every field that older Home 3D versions refuse (HELD_FIELDS and the other HELD_ tables) has the version that first
reads it. The packs repository supports MIN_HOME3D_VERSION and later only, so a pack is held back only when it uses a
field newer than that: it is then left out of the checkout, README and index until the constant is raised, and
listed as held. Today no field is newer, so every pack is published.
"""

from __future__ import annotations

import argparse
import importlib.util
import json
from pathlib import Path
import shutil
import subprocess
import sys

import build_list
from pack_source import PACKS

ROOT = Path(__file__).resolve().parent.parent
MOVES_FILE = ROOT / "custom_components" / "home_3d" / "moved_items.json"
REPO = "amluto-solutions/home-3d-packs"
BRANCH = "main"
# the packs website: a page for every pack (/packs/<pack id>), installing with one button, and where people share packs
SITE = "https://packs.home3d.amluto.com"
# the packs that come with Home 3D are the built files here (tools/build_bundled.py)
BUNDLED = ROOT / "custom_components" / "home_3d" / "bundled_packs"
# the language packs that come with it are pack folders there; the other languages are in packs/ (#791)
BUNDLED_LANGUAGES = ROOT / "custom_components" / "home_3d" / "bundled_languages"
# pictures at the top of the README, from the public Home 3D repository: pack, file in docs/images, what it shows
PICTURE_ROOT = "https://raw.githubusercontent.com/amluto-solutions/home-3d/main/docs/images"
PICTURES = (
    ("amluto.games", "readme-games.jpg", "A games room with a pool table, air hockey and arcade machines"),
    ("amluto.hobby", "readme-gym.jpg", "A home gym with a rower, a treadmill and a climbing wall"),
    ("amluto.festive", "release-1170-christmas.jpg", "A lounge with three Christmas trees, presents and a Santa Claus"),
)
# a style pack's picture in the README, in the packs repository (amluto.style-cozy: images/style-cozy.jpg): the same
# house in each of its styles, in their order. Made by hand; a pack without one has only the names
STYLE_PICTURE = "images/{name}.jpg"
STYLE_PICTURE_WIDTH = 170  # for each style in it
# the English names of our languages, for the README; another language shows its code
LANGUAGE_NAMES = {
    **{"cs": "Czech", "da": "Danish", "de": "German", "es": "Spanish", "fi": "Finnish", "fr": "French"},
    **{"hu": "Hungarian", "it": "Italian", "nb": "Norwegian Bokmål", "nl": "Dutch", "nn": "Norwegian Nynorsk"},
    **{"pl": "Polish", "pt": "Portuguese", "ro": "Romanian", "sl": "Slovenian", "sv": "Swedish"},
    **{"zh": "Chinese (Simplified)", "zh-hant": "Chinese (Traditional)"},
}
# the pack whose licence text becomes the licence of the whole repository (else the first pack that has one)
LICENCE_PACK = "amluto.living"
# The oldest Home 3D version the packs repository supports (the owner's decision, 23 Dec 2026): a pack in it must load
# in this version and later ones. 2.0.0 is the first one that reads style packs. Raise it when support for an older
# version ends.
MIN_HOME3D_VERSION = "2.0.0"
# Item fields older Home 3D versions do not read, each with the Home 3D version that first reads it: an older version's
# item check refuses an unknown field (or asks for an update), so an update to a pack with one would fail there. A pack
# is held back only when it uses a field newer than MIN_HOME3D_VERSION, so adding a field with a newer version holds
# the packs that use it until the constant is raised.
# Item fields: `role_names` (#411) came in 1.2.0; live parts (#466) with `slots` in 1.6.0.
HELD_FIELDS = {"role_names": "1.2.0", "slots": "1.6.0"}
# Part fields: `bind` and `spin` (#466, 1.6.0); `finish` (1.7.0, #478); `pts` of a poly part (1.10.0, #585); `advent`
# (1.11.0, #598); `sweep` of a fan head (1.12.0, #622); `reel` and `rim` of a
# filament unit (1.16.0, #658).
HELD_PART_FIELDS = {
    "bind": "1.6.0",
    "spin": "1.6.0",
    "finish": "1.7.0",
    "pts": "1.10.0",
    "advent": "1.11.0",
    "sweep": "1.12.0",
    "reel": "1.16.0",
    "rim": "1.16.0",
}
# The door and drawer front role `front` (1.7.0, #478), in a part's `color` or `top`, an item's `colors` or
# `role_names`.
HELD_ROLE = "front"
HELD_ROLE_VERSION = "1.7.0"
# Bind kinds (1.11.0): a part that travels along a line (`travel`, a stairlift, #607) and a louvre that tilts
# (`tilt`, #609).
HELD_BIND_KINDS = {"travel": "1.11.0", "tilt": "1.11.0"}
# Bind fields (1.11.0): parts that move as pieces of their own (`piece`, #609), a glow that flickers like a flame
# (`flicker`, #608) and a travelling part that follows a path (`path`, #613).
HELD_BIND_FIELDS = {"piece": "1.11.0", "flicker": "1.11.0", "path": "1.11.0"}


def _version(text: str) -> tuple[int, ...]:
    return tuple(int(n) for n in text.split("."))


def _newer(version: str) -> bool:
    """Whether a field that came in `version` is newer than the oldest supported Home 3D version."""
    return _version(version) > _version(MIN_HOME3D_VERSION)


IKEA_PACK = "amluto.ikea-uk"
IKEA_NOTICE = (
    "IKEA is a trademark of Inter IKEA Systems B.V. The IKEA UK pack (amluto.ikea-uk/) names IKEA products only\n"
    "so they can be found; its models are our own work, built from simple shapes. Home 3D is not affiliated with,\n"
    "sponsored by or endorsed by IKEA or Inter IKEA Systems B.V."
)

_spec = importlib.util.spec_from_file_location("fp3dpack", Path(__file__).resolve().parent / "fp3dpack.py")
assert _spec and _spec.loader
fp3dpack = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(fp3dpack)


class PublishError(Exception):
    """Nothing was published."""


def _pack_folders(source: Path) -> list[Path]:
    """The pack folders in `source`, by name; with our own packs also the languages that ship."""
    places = [source, BUNDLED_LANGUAGES] if source == PACKS else [source]
    found = [p for place in places for p in place.iterdir() if p.is_dir() and not p.name.startswith(".")]
    return sorted((p for p in found if (p / "pack.json").exists()), key=lambda p: p.name)


def _checked(source: Path) -> list[tuple[Path, dict]]:
    folders = _pack_folders(source)
    if not folders:
        raise PublishError(f"no pack folders (with a pack.json) in {source}")
    problems: list[str] = []
    checked: list[tuple[Path, dict]] = []
    for folder in folders:
        try:
            pack = fp3dpack.check(folder)
        except fp3dpack.packs.PackError as err:
            problems.append(f"{folder.name}: {err}")
            continue
        if pack["id"] != folder.name:
            problems.append(f"{folder.name}: the folder must be named after the pack id {pack['id']}")
            continue
        checked.append((folder, pack))
    if problems:
        raise PublishError("not published, these packs fail the check:\n  " + "\n  ".join(problems))
    return checked


def _content(pack: dict) -> str:
    """What a pack holds apart from its release."""
    return json.dumps({k: v for k, v in pack.items() if k != "release"}, sort_keys=True)


def _not_bumped(checked: list[tuple[Path, dict]], target: Path) -> list[str]:
    """The packs that changed since their copy in the checkout without a higher release (#47): the update check
    would never offer the change."""
    problems: list[str] = []
    for folder, pack in checked:
        published = target / folder.name
        if not (published / "pack.json").exists():
            continue
        try:
            before = fp3dpack.check(published)
        except fp3dpack.packs.PackError:
            # a copy this version cannot read: compare by its release alone
            release = json.loads((published / "pack.json").read_text(encoding="utf-8")).get("release", 1)
            before = {"release": release, "content": None}
        if _content(before) != _content(pack) and pack["release"] <= before.get("release", 1):
            problems.append(
                f"{folder.name}: the content changed, so its release must go above {before.get('release', 1)}"
            )
    return problems


def _plural(count: int, word: str) -> str:
    return f"{count} {word}" + ("" if count == 1 else "s")


def bundled_ids(folder: Path = BUNDLED) -> set[str]:
    """The ids of the packs that come with Home 3D: one built file each, and the folders of its languages."""
    return {file.stem for file in folder.glob("*.json")} | {file.parent.name for file in _shipped_languages()}


def _shipped_languages() -> list[Path]:
    return sorted(BUNDLED_LANGUAGES.glob("*/pack.json"))


def _total(packs: list[dict]) -> str:
    """The first words of the README: what all packs together hold."""
    items = sum(len(pack.get("items", ())) for pack in packs)
    styles = sum(len(pack.get("styles", ())) for pack in packs)
    languages = sum("strings" in pack for pack in packs)
    parts = [f"{items:,} free {'item' if items == 1 else 'items'}"] if items or not (styles or languages) else []
    parts += [_plural(count, word) for count, word in ((styles, "style"), (languages, "language")) if count]
    return " and ".join([", ".join(parts[:-1]), parts[-1]] if len(parts) > 1 else parts)


def _picture_row(packs: list[dict]) -> list[str]:
    """A row of pictures with the packs they show, for the packs that are listed."""
    names = {pack["id"]: pack["name"] for pack in packs}
    shown = [(pack_id, file, alt) for pack_id, file, alt in PICTURES if pack_id in names]
    if not shown:
        return []
    return [
        "| " + " | ".join(f"[{names[pack_id]}]({SITE}/packs/{pack_id})" for pack_id, _, _ in shown) + " |",
        "|" + ":---:|" * len(shown),
        "| "
        + " | ".join(f"[![{alt}]({PICTURE_ROOT}/{file})]({SITE}/packs/{pack_id})" for pack_id, file, alt in shown)
        + " |",
        "",
    ]


def _cells(pack: dict) -> tuple[str, str]:
    """A pack's page on the site and its folder here, the first and the last cell of its row."""
    name = pack["name"].replace("|", "\\|")
    url = f"https://github.com/{REPO}/tree/{BRANCH}/{pack['id']}"
    return f"[{name}]({SITE}/packs/{pack['id']})", f"[`{pack['id']}`]({url})"


def _furniture_table(packs: list[dict], bundled: set[str]) -> list[str]:
    lines = ["| Pack | Items | Comes with Home 3D | Files |", "|---|---:|:---:|---|"]
    # what there is to install comes first
    for pack in sorted(packs, key=lambda pack: (pack["id"] in bundled, pack["name"].casefold())):
        page, files = _cells(pack)
        lines.append(f"| {page} | {len(pack['items'])} | {'Yes' if pack['id'] in bundled else 'No'} | {files} |")
    return lines


def _style_table(packs: list[dict], pictures: Path | None) -> list[str]:
    """The style packs with the names of their styles, and their picture when the checkout has it."""
    lines = ["| Pack | Styles | Files |", "|---|---|---|"]
    for pack in sorted(packs, key=lambda pack: pack["name"].casefold()):
        page, files = _cells(pack)
        names = ", ".join(style["name"].get("en", style["id"]).replace("|", "\\|") for style in pack["styles"])
        picture = STYLE_PICTURE.format(name=pack["id"].split(".")[-1])
        if pictures is not None and (pictures / picture).is_file():
            width = STYLE_PICTURE_WIDTH * len(pack["styles"])
            names += f'<br><img src="{picture}" width="{width}" alt="The same house in {names}">'
        lines.append(f"| {page} | {names} | {files} |")
    return lines


def _language_table(packs: list[dict], bundled: set[str]) -> list[str]:
    lines = ["| Pack | Language | Comes with Home 3D | Files |", "|---|---|:---:|---|"]
    named = [(LANGUAGE_NAMES.get(pack["language"], pack["language"]), pack) for pack in packs]
    for name, pack in sorted(named, key=lambda one: (one[1]["id"] in bundled, one[0])):
        page, files = _cells(pack)
        lines.append(f"| {page} | {name} | {'Yes' if pack['id'] in bundled else 'No'} | {files} |")
    return lines


def _ships(count: int, total: int) -> list[str]:
    """How many packs of a table come with Home 3D."""
    return [f"{count} of the {total} come with Home 3D.", ""] if count else []


def readme(packs: list[dict], bundled: set[str] | None = None, pictures: Path | None = None) -> str:
    """The front page of the packs repository. `bundled`: the packs that come with Home 3D (default: the built ones);
    `pictures`: the checkout, for the pictures of the styles."""
    bundled = bundled_ids() if bundled is None else bundled
    furniture = [pack for pack in packs if "styles" not in pack and "strings" not in pack]
    styles = [pack for pack in packs if "styles" in pack]
    languages = [pack for pack in packs if "strings" in pack]
    lines = [
        "# Home 3D packs",
        "",
        f"{_total(packs)} in {_plural(len(packs), 'pack')} for",
        "[Home 3D](https://github.com/amluto-solutions/home-3d), the 3D plan of your house in Home Assistant.",
        "",
        f"**[See every pack and install it on packs.home3d.amluto.com]({SITE})**",
        "",
        *_picture_row(packs),
        "## Install a pack",
        "",
        f"1. Open the pack on [the site]({SITE}/packs) and press **Install**. The first time, the site asks for the",
        "   address of your Home Assistant, which stays in your browser.",
        "2. Home 3D opens with a preview. Press **Add**.",
        "",
        f"You need Home 3D {MIN_HOME3D_VERSION.removesuffix('.0')} or newer."
        " To install by hand, copy the link in the Files column below, open",
        "**Extensions** in Home 3D, paste it and press **Install from GitHub**.",
        f"[Install help]({SITE}/help/install)",
    ]
    if furniture:
        ours = sum(pack["id"] in bundled for pack in furniture)
        lines += ["", "## Furniture", "", *_ships(ours, len(furniture)), *_furniture_table(furniture, bundled)]
    if styles:
        lines += [
            "",
            "## Styles",
            "",
            "A style changes how the whole house looks. Neon, Day, Realistic and High contrast come with Home 3D.",
            "",
            *_style_table(styles, pictures),
        ]
    if languages:
        lines += [
            "",
            "## Languages",
            "",
            "Home 3D speaks the language of your Home Assistant. English is built in.",
            "",
            *_language_table(languages, bundled),
        ]
    lines += [
        "",
        "## Share your own pack",
        "",
        "Furniture, styles and languages are all welcome. Share them on the site, not with a pull request here.",
        "",
        "1. Make a folder with a `pack.json` and your items, styles or texts. Put it in a public GitHub repository,",
        f"   under the MIT licence. [Make a pack]({SITE}/help/authors) shows each step.",
        "   Home 3D makes the folder for a [style](https://github.com/amluto-solutions/home-3d/blob/main/docs/styles.md) or a",
        "   [language](https://github.com/amluto-solutions/home-3d/blob/main/docs/languages.md) for you, in about 10 minutes.",
        f"2. Paste its address on [Add your pack]({SITE}/add).",
        "",
        "We look at the first pack of every author ourselves, usually within 3 days.",
        "",
        "## Safety",
        "",
        "A pack is data: it holds no programs, no pictures and no links. The site checks each release, and your Home",
        f"Assistant checks the files again when you install. [How safety works]({SITE}/safety)",
        "",
        "## Something wrong with one of these packs?",
        "",
        "[Tell us in the Home 3D repository](https://github.com/amluto-solutions/home-3d/issues/new/choose). The",
        "folders here are made from the packs there, so a change made here is lost with the next release.",
        "",
        "The packs are free. If you find them useful, you're welcome to "
        "[buy us a coffee](https://ko-fi.com/amluto). No need to, but thank you if you do.",
        "",
        "## Licence",
        "",
        "Made by Amluto Solutions Ltd. MIT, see [LICENSE](LICENSE).",
    ]
    if any(p["id"] == IKEA_PACK for p in packs):
        lines += ["", IKEA_NOTICE.replace("\n", " ")]
    return "\n".join(lines) + "\n"


def notice(packs: list[dict]) -> str:
    text = (
        "Home 3D packs\nCopyright (c) 2026 Amluto Solutions Ltd\n\n"
        "The packs in this repository are original work, published under the MIT License (LICENSE).\n"
    )
    if any(p["id"] == IKEA_PACK for p in packs):
        text += "\n" + IKEA_NOTICE + "\n"
    return text


def _copy_pack(folder: Path, destination: Path) -> None:
    if destination.exists():
        shutil.rmtree(destination)
    shutil.copytree(folder, destination, ignore=shutil.ignore_patterns(".*", "__pycache__"))


def _retire(target: Path, published: list[str], moves_file: Path) -> list[str]:
    """Replace the folder of every pack that items moved out of (moved_items.json) and that is no longer published
    by a README pointing at the packs its items went to; returns the retired pack ids."""
    table = json.loads(moves_file.read_text(encoding="utf-8")).get("moved", {})
    successors: dict[str, set[str]] = {}
    for old, new in table.items():
        old_pack, new_pack = old.split(":")[1], new.split(":")[1]
        successors.setdefault(old_pack, set()).add(new_pack)
    retired = []
    for pack_id, new_packs in sorted(successors.items()):
        if pack_id in published or not (target / pack_id).is_dir():
            continue
        shutil.rmtree(target / pack_id)
        (target / pack_id).mkdir()
        lines = [
            f"# {pack_id} (retired)",
            "",
            "This pack was split into themed packs and retired. Its items kept their ids; Home 3D moves plans over by",
            "itself. Install the packs you want instead:",
            "",
            *[f"- https://github.com/{REPO}/tree/{BRANCH}/{p}" for p in sorted(new_packs - {pack_id})],
        ]
        (target / pack_id / "README.md").write_text("\n".join(lines) + "\n", encoding="utf-8", newline="\n")
        retired.append(pack_id)
    return retired


def held_back(pack: dict) -> list[str]:
    """The held fields a pack's items use whose Home 3D version is newer than MIN_HOME3D_VERSION (none: it is
    published): HELD_FIELDS on items, HELD_PART_FIELDS and bind kinds and fields on parts, and the role `front`."""
    items = pack.get("items", [])
    parts = [part for item in items for part in item.get("parts", [])]
    fields = {field for item in items for field, v in HELD_FIELDS.items() if field in item and _newer(v)}
    fields |= {field for part in parts for field, v in HELD_PART_FIELDS.items() if field in part and _newer(v)}
    binds = [part["bind"] for part in parts if isinstance(part.get("bind"), dict)]
    fields |= {f"bind {b.get('kind')}" for b in binds if _newer(HELD_BIND_KINDS.get(b.get("kind"), "0"))}
    fields |= {f"bind {field}" for b in binds for field, v in HELD_BIND_FIELDS.items() if field in b and _newer(v)}
    if _newer(HELD_ROLE_VERSION) and any(_uses_role(item, HELD_ROLE) for item in items):
        fields.add(f"role {HELD_ROLE}")
    return sorted(fields)


def _uses_role(item: dict, role: str) -> bool:
    """Whether an item draws a part in a colour role (or gives it a colour or a name)."""
    parts = item.get("parts", [])
    return (
        any(role in (part.get("color"), part.get("top"), part.get("finish")) for part in parts)
        or role in item.get("colors", {})
        or role in item.get("role_names", {})
    )


def publish(target: Path, source: Path = PACKS, moves_file: Path | None = None) -> list[str]:
    """Copy the packs in `source` into the checkout `target`; returns the published pack ids. Packs held back
    (held_back) are left out; an older copy the checkout already has stays, and the README goes on listing it. With
    `moves_file` (the moved-items table), packs that were retired are replaced by a README. Raises PublishError, with
    nothing written, if any pack fails the check."""
    every = _checked(source)
    checked = [(folder, pack) for folder, pack in every if not held_back(pack)]
    if not target.is_dir():
        raise PublishError(f"{target} is not a folder")
    if problems := _not_bumped(checked, target):
        raise PublishError("not published, these packs need a new release:\n  " + "\n  ".join(problems))
    for folder, _ in checked:
        _copy_pack(folder, target / folder.name)
    packs = [pack for _, pack in checked]
    # a held pack that is already in the checkout stays there in its older version
    older = [target / folder.name for folder, pack in every if held_back(pack) and (target / folder.name).is_dir()]
    listed = sorted([*packs, *(fp3dpack.check(folder) for folder in older)], key=lambda pack: pack["id"])
    (target / "README.md").write_text(readme(listed, pictures=target), encoding="utf-8", newline="\n")
    (target / "NOTICE").write_text(notice(listed), encoding="utf-8", newline="\n")
    licences = [
        f / "LICENSE" for f, p in sorted(checked, key=lambda c: c[1]["id"] != LICENCE_PACK) if (f / "LICENSE").exists()
    ]
    if licences:
        shutil.copyfile(licences[0], target / "LICENSE")
    if moves_file:
        _retire(target, [pack["id"] for pack in packs], moves_file)
    rebuild_index(target)
    if (target / build_list.DIST).is_dir():
        # the check of the packs repository compares it with the folders byte for byte
        build_list.write_dist(target, fp3dpack.packs)
    return [pack["id"] for pack in packs]


def rebuild_index(target: Path) -> bool:
    """Build the checkout's index.json again with its own tools/build_index.py (#336), checking the packs with this
    repository's pack check; False when the checkout has no such script. Raises PublishError when the index fails."""
    script = target / "tools" / "build_index.py"
    if not script.is_file():
        return False
    done = subprocess.run(
        [sys.executable, str(script), "build", str(target), "--home3d", str(ROOT)],
        capture_output=True,
        text=True,
        check=False,
    )
    if done.returncode != 0:
        raise PublishError(f"the packs were copied, but index.json was not built: {done.stderr or done.stdout}")
    return True


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("target", type=Path, help="a checkout of the packs repository")
    parser.add_argument("--source", type=Path, default=PACKS, help="folder holding the pack folders")
    args = parser.parse_args()
    try:
        published = publish(args.target, args.source, MOVES_FILE)
    except PublishError as err:
        sys.exit(str(err))
    print(f"published {len(published)} packs into {args.target}: {', '.join(published)}")
    for _, pack in _checked(args.source):
        if fields := held_back(pack):
            print(f"held back {pack['id']}: needs Home 3D after {MIN_HOME3D_VERSION} for {', '.join(fields)}")


if __name__ == "__main__":
    main()
