"""tools/publish_packs.py: copy the bundled packs into a checkout of amluto-solutions/home-3d-packs (#27).
No network."""

from __future__ import annotations

import importlib.util
import json
from pathlib import Path

from pack_source import PACKS
import pytest

ROOT = Path(__file__).resolve().parent.parent
_spec = importlib.util.spec_from_file_location("publish_packs", ROOT / "tools" / "publish_packs.py")
assert _spec and _spec.loader
publish_packs = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(publish_packs)

BUNDLED = PACKS

CHAIR = {
    "id": "cube_chair",
    "name": {"en": "Cube chair"},
    "size": [0.8, 0.8, 0.75],
    "parts": [{"shape": "box", "x": 0, "z": 0, "w": 1, "d": 1, "y": 0, "h": 0.55, "color": "fabric"}],
}


def _pack(root: Path, pack_id: str, *, name: str = "Starter", release: int = 1, **extra: str) -> Path:
    folder = root / pack_id
    (folder / "seating").mkdir(parents=True)
    pack = {
        "format": "home3d-pack",
        "version": 2,
        "id": pack_id,
        "name": name,
        "publisher": "Test",
        "licence": "MIT",
        "release": release,
        "description": "Chairs for tests.",
        **extra,
    }
    (folder / "pack.json").write_text(json.dumps(pack), encoding="utf-8")
    (folder / "seating" / "cube_chair.json").write_text(json.dumps(CHAIR), encoding="utf-8")
    (folder / "LICENSE").write_text("MIT License\n\nCopyright (c) 2026 Test\n", encoding="utf-8")
    return folder


def _tree(root: Path) -> dict[str, str]:
    return {
        p.relative_to(root).as_posix(): p.read_text(encoding="utf-8")
        for p in sorted(root.rglob("*"))
        if p.is_file() and ".git" not in p.relative_to(root).parts
    }


def test_each_pack_folder_is_copied_whole(tmp_path: Path) -> None:
    source, target = tmp_path / "source", tmp_path / "packs"
    _pack(source, "test.one")
    _pack(source, "test.two")
    target.mkdir()

    published = publish_packs.publish(target, source)

    assert published == ["test.one", "test.two"]
    for pack_id in published:
        assert _tree(target / pack_id) == _tree(source / pack_id)


def test_files_removed_from_a_pack_are_removed_from_the_checkout(tmp_path: Path) -> None:
    source, target = tmp_path / "source", tmp_path / "packs"
    _pack(source, "test.one")
    (target / "test.one" / "seating").mkdir(parents=True)
    (target / "test.one" / "seating" / "old_chair.json").write_text("{}", encoding="utf-8")

    publish_packs.publish(target, source)

    assert not (target / "test.one" / "seating" / "old_chair.json").exists()
    assert (target / "test.one" / "seating" / "cube_chair.json").exists()


def test_git_data_and_other_files_in_the_checkout_are_left_alone(tmp_path: Path) -> None:
    source, target = tmp_path / "source", tmp_path / "packs"
    _pack(source, "test.one")
    (target / ".git").mkdir(parents=True)
    (target / ".git" / "HEAD").write_text("ref: refs/heads/main\n", encoding="utf-8")
    (target / "other-pack").mkdir()
    (target / "other-pack" / "pack.json").write_text("{}", encoding="utf-8")

    publish_packs.publish(target, source)

    assert (target / ".git" / "HEAD").read_text(encoding="utf-8") == "ref: refs/heads/main\n"
    assert (target / "other-pack" / "pack.json").exists()


def test_a_pack_that_fails_validation_stops_everything(tmp_path: Path) -> None:
    source, target = tmp_path / "source", tmp_path / "packs"
    _pack(source, "test.good")
    bad = _pack(source, "test.bad")
    (bad / "seating" / "cube_chair.json").write_text(json.dumps({**CHAIR, "parts": []}), encoding="utf-8")
    target.mkdir()

    with pytest.raises(publish_packs.PublishError, match=r"test.bad"):
        publish_packs.publish(target, source)

    assert list(target.iterdir()) == []


def test_a_changed_pack_needs_a_new_release(tmp_path: Path) -> None:
    """The update check compares releases, so a change published under the same release would never be offered (#47).
    Nothing is written then; the same content again, or a change with a higher release, publishes."""
    source, target = tmp_path / "source", tmp_path / "packs"
    target.mkdir()
    folder = _pack(source, "test.one")
    _pack(source, "test.two")
    publish_packs.publish(target, source)
    before = _tree(target)
    assert publish_packs.publish(target, source) == ["test.one", "test.two"]

    (folder / "seating" / "cube_chair.json").write_text(json.dumps({**CHAIR, "size": [1, 1, 1]}), encoding="utf-8")
    with pytest.raises(publish_packs.PublishError, match=r"test.one.*release"):
        publish_packs.publish(target, source)
    assert _tree(target) == before

    pack = json.loads((folder / "pack.json").read_text(encoding="utf-8"))
    (folder / "pack.json").write_text(json.dumps({**pack, "release": 2}), encoding="utf-8")
    publish_packs.publish(target, source)
    assert json.loads((target / "test.one" / "pack.json").read_text(encoding="utf-8"))["release"] == 2


def test_a_folder_name_that_is_not_the_pack_id_is_refused(tmp_path: Path) -> None:
    source, target = tmp_path / "source", tmp_path / "packs"
    _pack(source, "test.one").rename(source / "test.renamed")
    target.mkdir()

    with pytest.raises(publish_packs.PublishError, match=r"test.renamed"):
        publish_packs.publish(target, source)


def test_the_readme_lists_every_pack_with_its_page_and_install_url(tmp_path: Path) -> None:
    source, target = tmp_path / "source", tmp_path / "packs"
    _pack(source, "test.one", name="Chair | pack", release=4)
    target.mkdir()

    publish_packs.publish(target, source)

    readme = (target / "README.md").read_text(encoding="utf-8")
    assert (
        "| [Chair \\| pack](https://packs.home3d.amluto.com/packs/test.one) | 1 | No "
        "| [`test.one`](https://github.com/amluto-solutions/home-3d-packs/tree/main/test.one) |"
    ) in readme
    assert "1 free item in 1 pack for" in readme
    assert "MIT" in readme
    # no picture of a pack that is not here, and nothing said about packs that come with Home 3D
    assert "![" not in readme
    assert "come with Home 3D" not in readme and "## Styles" not in readme and "## Languages" not in readme


def test_the_readme_sends_people_to_the_site_first(tmp_path: Path) -> None:
    source, target = tmp_path / "source", tmp_path / "packs"
    _pack(source, "test.one")
    target.mkdir()

    publish_packs.publish(target, source)

    readme = (target / "README.md").read_text(encoding="utf-8")
    site = "https://packs.home3d.amluto.com"
    for page in ("/packs", "/help/install", "/help/authors", "/add", "/safety"):
        assert f"({site}{page})" in readme, page
    # the button of the site comes before the install URL, and packs are shared there
    assert readme.index("press **Install**") < readme.index("**Install from GitHub**")
    assert "community.json" not in readme


def test_the_readme_says_which_packs_come_with_home_3d(tmp_path: Path) -> None:
    publish_packs.publish(tmp_path, BUNDLED)
    readme = (tmp_path / "README.md").read_text(encoding="utf-8")
    shipped = publish_packs.bundled_ids()
    listed = [pack for _, pack in publish_packs._checked(BUNDLED) if not publish_packs.held_back(pack)]
    rows = [line for line in readme.splitlines() if line.startswith("| [") and "/tree/main/" in line]

    assert len(rows) == len(listed)
    for pack in listed:
        row = next(line for line in rows if f"/packs/{pack['id']})" in line)
        if "styles" in pack:  # no style pack comes with it
            assert " | No | " not in row and " | Yes | " not in row
            assert all(style["name"]["en"] in row for style in pack["styles"])
        else:
            assert f" | {'Yes' if pack['id'] in shipped else 'No'} | " in row
    # one table for each kind; what there is to install stands first
    for kind, count in (("Furniture", 22), ("Languages", 18)):
        table = readme.split(f"## {kind}\n")[1].split("\n## ")[0]
        answers = [" | No | " in line for line in table.splitlines() if line.startswith("| [")]
        assert len(answers) == count and answers == sorted(answers, reverse=True)
    assert "9 of the 22 come with Home 3D." in readme
    assert f"{sum(len(p.get('items', ())) for p in listed):,} free items" in readme
    assert f"18 languages in {len(listed)} packs" in readme


def test_the_readme_has_a_table_for_each_kind(tmp_path: Path) -> None:
    looks = [{"id": "dusk", "name": {"en": "Dusk"}}, {"id": "dawn", "name": {"de": "Dämmerung"}}]
    packs = [
        {"id": "a.chairs", "name": "Chairs", "items": [{}, {}]},
        {"id": "a.looks", "name": "Looks", "styles": looks},
        {"id": "a.lang-it", "name": "Italiano", "strings": {"view": "x"}, "language": "it"},
    ]
    (tmp_path / "images").mkdir()
    (tmp_path / "images" / "looks.jpg").write_bytes(b"")
    readme = publish_packs.readme(packs, set(), tmp_path)
    assert "2 free items, 2 styles and 1 language in 3 packs for" in readme
    for row in (
        "/packs/a.chairs) | 2 | No |",
        "/packs/a.looks) | Dusk, dawn<br><img ",
        "/packs/a.lang-it) | Italian | No |",
    ):
        assert row in readme
    assert 'src="images/looks.jpg" width="340" alt="The same house in Dusk, dawn"' in readme
    assert "<img" not in publish_packs.readme(packs, set())


def test_the_pictures_of_the_readme_exist() -> None:
    """They are fetched from the public Home 3D repository, which has the pictures of docs/images."""
    ids = {folder.name for folder in BUNDLED.iterdir()}
    for pack_id, file, alt in publish_packs.PICTURES:
        assert pack_id in ids
        assert (ROOT / "docs" / "images" / file).is_file(), file
        assert alt


def test_a_pack_that_says_it_ships_with_the_app_does() -> None:
    shipped = publish_packs.bundled_ids()
    for _folder, pack in publish_packs._checked(BUNDLED):
        if "ships with" in pack.get("description", "").lower():
            assert pack["id"] in shipped, pack["id"]


def test_the_ikea_notice_is_written_only_when_the_ikea_pack_is_published(tmp_path: Path) -> None:
    source, plain, with_ikea = tmp_path / "source", tmp_path / "plain", tmp_path / "ikea"
    _pack(source, "test.one")
    plain.mkdir()
    with_ikea.mkdir()
    publish_packs.publish(plain, source)
    _pack(source, "amluto.ikea-uk", name="IKEA UK range")
    publish_packs.publish(with_ikea, source)

    assert "IKEA" not in (plain / "NOTICE").read_text(encoding="utf-8")
    assert "IKEA" not in (plain / "README.md").read_text(encoding="utf-8")
    for name in ("NOTICE", "README.md"):
        text = " ".join((with_ikea / name).read_text(encoding="utf-8").split())
        assert "trademark of Inter IKEA Systems B.V." in text
        assert "not affiliated with, sponsored by or endorsed by IKEA" in text


def test_the_licence_at_the_top_is_the_packs_mit_licence(tmp_path: Path) -> None:
    source, target = tmp_path / "source", tmp_path / "packs"
    _pack(source, "test.one")
    target.mkdir()

    publish_packs.publish(target, source)

    assert (target / "LICENSE").read_text(encoding="utf-8") == (source / "test.one" / "LICENSE").read_text(
        encoding="utf-8"
    )


def test_publishing_twice_changes_nothing(tmp_path: Path) -> None:
    source, target = tmp_path / "source", tmp_path / "packs"
    _pack(source, "test.one")
    target.mkdir()

    publish_packs.publish(target, source)
    first = _tree(target)
    publish_packs.publish(target, source)

    assert _tree(target) == first


def test_the_real_packs_publish(tmp_path: Path) -> None:
    publish_packs.publish(tmp_path, BUNDLED)

    published = {p.name for p in tmp_path.iterdir() if (p / "pack.json").exists()}
    # nothing is held back: the packs repository supports 2.0.0 and later, which reads every field of today
    assert published == {pack["id"] for _folder, pack in publish_packs._checked(BUNDLED)}
    assert "amluto.makers" in published
    # all 18 languages, also the four that ship (their folders are not in packs/)
    assert len([p for p in published if p.startswith("amluto.lang-")]) == 18
    assert {"amluto.lang-de", "amluto.lang-sv"} <= published
    assert {"amluto.it", "amluto.unifi", "amluto.outdoor-plants", "amluto.outdoor-hardscape"} <= published
    assert "amluto.core" not in published  # retired
    assert {"amluto.decor", "amluto.household", "amluto.living", "amluto.office", "amluto.devices"} <= published
    assert {"amluto.bedroom", "amluto.ikea-uk", "amluto.kitchen-bath"} <= published
    readme = (tmp_path / "README.md").read_text(encoding="utf-8")
    assert "tree/main/amluto.unifi" in readme
    assert "tree/main/amluto.decor" in readme
    assert "tree/main/amluto.living" in readme
    assert "amluto-solutions/home-3d-packs" in readme


@pytest.fixture
def minimum_1_0(monkeypatch: pytest.MonkeyPatch) -> None:
    """Pretend the packs repository still supports every version, so each field's version shows."""
    monkeypatch.setattr(publish_packs, "MIN_HOME3D_VERSION", "1.0.0")


def test_a_pack_with_a_field_older_versions_refuse_is_held_back(tmp_path: Path, minimum_1_0: None) -> None:
    """`role_names` (#411, 1.2.0) makes older Home 3D versions refuse the item, so an update to such a pack would fail
    there (#424): with an older minimum the pack stays out of the checkout and its README."""
    source, target = tmp_path / "source", tmp_path / "packs"
    _pack(source, "test.one")
    named = _pack(source, "test.named")
    chair = {**CHAIR, "role_names": {"fabric": "cushion"}}
    (named / "seating" / "cube_chair.json").write_text(json.dumps(chair), encoding="utf-8")
    target.mkdir()

    assert publish_packs.publish(target, source) == ["test.one"]

    assert not (target / "test.named").exists()
    assert "test.named" not in (target / "README.md").read_text(encoding="utf-8")


def test_the_readme_goes_on_listing_the_older_copy_of_a_held_pack(tmp_path: Path, minimum_1_0: None) -> None:
    source, target = tmp_path / "source", tmp_path / "packs"
    _pack(source, "test.one")
    named = _pack(source, "test.named")
    target.mkdir()
    assert publish_packs.publish(target, source) == ["test.named", "test.one"]
    older = (target / "test.named" / "seating" / "cube_chair.json").read_bytes()
    chair = {**CHAIR, "role_names": {"fabric": "cushion"}}
    (named / "seating" / "cube_chair.json").write_text(json.dumps(chair), encoding="utf-8")

    assert publish_packs.publish(target, source) == ["test.one"]

    assert (target / "test.named" / "seating" / "cube_chair.json").read_bytes() == older
    assert "/packs/test.named)" in (target / "README.md").read_text(encoding="utf-8")


def test_a_pack_with_live_parts_is_held_back(minimum_1_0: None) -> None:
    """Slots, bound parts and fan blades (#466, #1084) came in 1.6.0: older versions refuse them."""
    plain = {"items": [CHAIR]}
    assert publish_packs.held_back(plain) == []
    blades = {"items": [{**CHAIR, "parts": [{**CHAIR["parts"][0], "spin": "y"}]}]}
    assert publish_packs.held_back(blades) == ["spin"]
    door = {**CHAIR["parts"][0], "bind": {"slot": "door", "kind": "open"}}
    live = {"items": [{**CHAIR, "slots": [{"id": "door", "kind": "contact"}], "parts": [door]}]}
    assert publish_packs.held_back(live) == ["bind", "slots"]


def test_a_pack_with_a_1_11_bind_is_held_back(minimum_1_0: None) -> None:
    """Travel (#607) and tilt (#609) parts, pieces (#609), a flickering glow (#608) and a path (#613) came in 1.11.0."""
    part = CHAIR["parts"][0]
    for bind, held in (
        ({"slot": "lift", "kind": "travel", "run": [0, 1, 0]}, ["bind", "bind travel", "slots"]),
        ({"slot": "lift", "kind": "tilt", "piece": 2}, ["bind", "bind piece", "bind tilt", "slots"]),
        ({"slot": "lift", "kind": "glow", "flicker": True}, ["bind", "bind flicker", "slots"]),
        (
            {"slot": "lift", "kind": "travel", "path": [[0, 0, 0, 0], [0, 0.5, -0.4, 0], [-0.3, 0.6, -0.4, 90]]},
            ["bind", "bind path", "bind travel", "slots"],
        ),
    ):
        item = {**CHAIR, "slots": [{"id": "lift", "kind": "level"}], "parts": [{**part, "bind": bind}]}
        assert publish_packs.held_back({"items": [item]}) == held, bind


def test_a_pack_with_a_front_role_or_a_part_that_follows_a_role_is_held_back(minimum_1_0: None) -> None:
    """The role `front` and a part's `finish` came in 1.7.0 (#478): 1.6.x asks for an update instead of reading them."""
    part = CHAIR["parts"][0]
    assert publish_packs.held_back({"items": [CHAIR]}) == []
    assert publish_packs.held_back({"items": [{**CHAIR, "parts": [{**part, "finish": "wood"}]}]}) == ["finish"]
    for changed in (
        {"parts": [{**part, "color": "front"}]},
        {"parts": [{**part, "top": "front"}]},
        {"colors": {"front": "#445566"}},
    ):
        assert publish_packs.held_back({"items": [{**CHAIR, **changed}]}) == ["role front"]


def test_a_bundled_pack_that_uses_the_front_role_or_a_followed_role_is_held_back_with_an_old_minimum(
    minimum_1_0: None,
) -> None:
    """Our own packs may use the role `front` and a part's `finish` (1.7.0, #478); with a minimum older than 1.7.0 a
    pack that does is held back."""
    for _folder, pack in publish_packs._checked(BUNDLED):
        held = publish_packs.held_back(pack)
        for item in pack.get("items", ()):
            if publish_packs._uses_role(item, "front"):
                assert "role front" in held, f"{pack['id']}/{item['id']}"
            if any("finish" in part for part in item["parts"]):
                assert "finish" in held, f"{pack['id']}/{item['id']}"


def test_a_retired_pack_folder_is_replaced_by_a_readme_pointing_at_its_successors(tmp_path: Path) -> None:
    """A pack all of whose items moved away (#111) leaves the repository as a folder with only a README."""
    source, target = tmp_path / "source", tmp_path / "packs"
    _pack(source, "test.new")
    old = _pack(target, "test.old")  # published earlier, now retired
    assert (old / "pack.json").exists()
    moves = tmp_path / "moved_items.json"
    moves.write_text(json.dumps({"moved": {"pack:test.old:cube_chair": "pack:test.new:cube_chair"}}), encoding="utf-8")

    publish_packs.publish(target, source, moves_file=moves)

    assert sorted(p.name for p in old.iterdir()) == ["README.md"]
    readme = (old / "README.md").read_text(encoding="utf-8")
    assert "tree/main/test.new" in readme
    assert "retired" in readme.lower()
    assert (target / "test.new" / "pack.json").exists()


# a stand-in for the packs repository's tools/build_index.py (#336): notes how it was run, or fails
_FAKE_INDEX_SCRIPT = """
import json, sys
from pathlib import Path
args = sys.argv[1:]
if (Path(args[1]) / "fail").exists():
    sys.exit("the index breaks these rules: test.one")
(Path(args[1]) / "index.json").write_text(json.dumps({"args": args}), encoding="utf-8")
"""


def test_publishing_builds_the_checkouts_pack_index_again(tmp_path: Path) -> None:
    source, target = tmp_path / "source", tmp_path / "packs"
    _pack(source, "test.one")
    (target / "tools").mkdir(parents=True)
    (target / "tools" / "build_index.py").write_text(_FAKE_INDEX_SCRIPT, encoding="utf-8")

    publish_packs.publish(target, source)

    args = json.loads((target / "index.json").read_text(encoding="utf-8"))["args"]
    # built from the checkout, checked with this repository's pack check, community entries kept (no --fetch)
    assert args == ["build", str(target), "--home3d", str(ROOT)]


def test_a_checkout_without_the_index_script_gets_no_index(tmp_path: Path) -> None:
    source, target = tmp_path / "source", tmp_path / "packs"
    _pack(source, "test.one")
    target.mkdir()

    publish_packs.publish(target, source)

    assert not (target / "index.json").exists()


def test_an_index_that_fails_its_rules_stops_the_publish_with_its_reason(tmp_path: Path) -> None:
    source, target = tmp_path / "source", tmp_path / "packs"
    _pack(source, "test.one")
    (target / "tools").mkdir(parents=True)
    (target / "tools" / "build_index.py").write_text(_FAKE_INDEX_SCRIPT, encoding="utf-8")
    (target / "fail").write_text("", encoding="utf-8")

    with pytest.raises(publish_packs.PublishError, match=r"index\.json was not built"):
        publish_packs.publish(target, source)


def test_a_pack_with_a_poly_part_is_held_back(minimum_1_0: None) -> None:
    """A poly part (#585) came in 1.10.0: older versions refuse its shape and its outline."""
    wedge = {**CHAIR["parts"][0], "shape": "poly", "pts": [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5]]}
    assert publish_packs.held_back({"items": [{**CHAIR, "parts": [wedge]}]}) == ["pts"]


def test_only_a_field_newer_than_the_minimum_version_holds_a_pack(monkeypatch: pytest.MonkeyPatch) -> None:
    """The packs repository supports MIN_HOME3D_VERSION and later: a field that came in that version or before holds
    nothing; a field of a newer version holds the pack until the minimum is raised."""
    assert publish_packs.MIN_HOME3D_VERSION == "2.0.0"
    versions = [
        *publish_packs.HELD_FIELDS.values(),
        *publish_packs.HELD_PART_FIELDS.values(),
        *publish_packs.HELD_BIND_KINDS.values(),
        *publish_packs.HELD_BIND_FIELDS.values(),
        publish_packs.HELD_ROLE_VERSION,
    ]
    assert not [v for v in versions if publish_packs._newer(v)]

    part = CHAIR["parts"][0]
    item = {**CHAIR, "parts": [{**part, "sweep": 30}], "role_names": {"fabric": "cushion"}}
    assert publish_packs.held_back({"items": [item]}) == []

    monkeypatch.setitem(publish_packs.HELD_PART_FIELDS, "sweep", "2.1.0")
    assert publish_packs.held_back({"items": [item]}) == ["sweep"]
    monkeypatch.setitem(publish_packs.HELD_PART_FIELDS, "sweep", "2.0.0")  # at the minimum: not held
    assert publish_packs.held_back({"items": [item]}) == []
    monkeypatch.setitem(publish_packs.HELD_PART_FIELDS, "sweep", "2.1.0")
    monkeypatch.setattr(publish_packs, "MIN_HOME3D_VERSION", "2.1.0")  # minimum raised: released again
    assert publish_packs.held_back({"items": [item]}) == []


def test_a_pack_with_a_field_newer_than_the_minimum_is_not_published(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    source, target = tmp_path / "source", tmp_path / "packs"
    _pack(source, "test.one")
    newer = _pack(source, "test.newer")
    (newer / "seating" / "cube_chair.json").write_text(
        json.dumps({**CHAIR, "role_names": {"fabric": "cushion"}}), encoding="utf-8"
    )
    target.mkdir()
    monkeypatch.setitem(publish_packs.HELD_FIELDS, "role_names", "2.1.0")

    assert publish_packs.publish(target, source) == ["test.one"]
    assert not (target / "test.newer").exists()
