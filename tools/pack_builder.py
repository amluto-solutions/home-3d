"""Shared helpers for the generators of our own garden packs (gen_plants.py, gen_hardscape.py).

Parts are written in metres relative to the item's centre on the floor (x across, z in depth with the front at +z,
y up from the floor) and turned into the fractions of the item's size that the pack format wants.
"""

from __future__ import annotations

import json
from pathlib import Path
import shutil

from colour_rows import recolour
from pack_source import PACKS

ROOT = Path(__file__).resolve().parent.parent
BUNDLED = PACKS
LICENCE_SOURCE = BUNDLED / "amluto.outdoor" / "LICENSE"
#: packs of their own, published on the packs site and not shipped with the integration
PACKS = ROOT / "packs"


def _f(v: float) -> float:
    return round(v, 4)


def _clamp(v: float, lo: float, hi: float) -> float:
    return max(lo, min(hi, v))


class Item:
    """One pack item under construction.

    With `fit = True` (a subclass sets it) no part is ever clamped into the item's box (#611): a part that reaches
    past the box makes the box grow to hold it (width and depth both ways from the centre, height upwards), and every
    part keeps its place and size in metres. Without it a part past the box was moved and shrunk into it without a word:
    flames sank into candles, pool balls into the cloth, handles into the case.
    """

    fit = False

    def __init__(self, item_id: str, name: str, size: tuple[float, float, float], group: str) -> None:
        self.id = item_id
        self.name = name
        self.W, self.D, self.H = (round(s, 3) for s in size)
        self.group = group
        self.parts: list[dict] = []
        self.symbol: list[dict] = []
        self.meta: dict = {}
        self._raw: list[tuple] = []

    def p(
        self,
        shape: str,
        cx: float,
        cz: float,
        w: float,
        d: float,
        y: float,
        h: float,
        color: str,
        *,
        tx: float | None = None,
        tz: float | None = None,
        tw: float | None = None,
        td: float | None = None,
        **kw,
    ) -> None:
        W, D, H = self.W, self.D, self.H
        part: dict = {
            "shape": shape,
            "x": _f(_clamp(cx / W, -0.5, 0.5)),
            "z": _f(_clamp(cz / D, -0.5, 0.5)),
            "w": _f(_clamp(w / W, 0.001, 1)),
            "d": _f(_clamp(d / D, 0.001, 1)),
            "y": _f(_clamp(y / H, 0, 1)),
            "h": _f(_clamp(h / H, 0.001, 1)),
            "color": color,
        }
        if shape == "loft":
            part["tx"] = _f(_clamp((cx if tx is None else tx) / W, -0.5, 0.5))
            part["tz"] = _f(_clamp((cz if tz is None else tz) / D, -0.5, 0.5))
            part["tw"] = _f(_clamp((w if tw is None else tw) / W, 0.001, 1))
            part["td"] = _f(_clamp((d if td is None else td) / D, 0.001, 1))
        part.update(kw)
        self.parts.append(part)
        self._raw.append((part, shape, cx, cz, w, d, y, h, tx, tz, tw, td))

    def _refit(self) -> None:
        """Grow the box to hold every part (see `fit`) and write every part's fractions again from its metres."""
        if not self._raw:
            return
        low = min(r[6] for r in self._raw)
        if low < -1e-6:
            # a wall item's part below its bottom: the item starts lower on the wall; a floor item cannot
            if self.meta.get("mount") != "wall":
                raise SystemExit(f"{self.id}: a part reaches below the floor")
            self.meta["wall_y"] = round(self.meta.get("wall_y", 1) + low, 4)
            self._raw = [(r[0], r[1], r[2], r[3], r[4], r[5], r[6] - low, *r[7:]) for r in self._raw]
        half_w = max(abs(r[2]) + r[4] / 2 for r in self._raw)
        half_d = max(abs(r[3]) + r[5] / 2 for r in self._raw)
        for part, shape, cx, cz, w, d, y, h, tx, tz, tw, td in self._raw:
            if shape == "loft":
                half_w = max(half_w, abs(cx if tx is None else tx) + (w if tw is None else tw) / 2)
                half_d = max(half_d, abs(cz if tz is None else tz) + (d if td is None else td) / 2)
        top = max(r[6] + r[7] for r in self._raw)
        self.W = round(max(self.W, 2 * half_w), 3)
        self.D = round(max(self.D, 2 * half_d), 3)
        self.H = round(max(self.H, top), 3)
        W, D, H = self.W, self.D, self.H
        for part, shape, cx, cz, w, d, y, h, tx, tz, tw, td in self._raw:
            part.update(x=_f(cx / W), z=_f(cz / D), w=_f(_clamp(w / W, 0.001, 1)), d=_f(_clamp(d / D, 0.001, 1)), y=_f(y / H), h=_f(_clamp(h / H, 0.001, 1)))
            if shape == "loft":
                part.update(
                    tx=_f((cx if tx is None else tx) / W), tz=_f((cz if tz is None else tz) / D),
                    tw=_f(_clamp((w if tw is None else tw) / W, 0.001, 1)), td=_f(_clamp((d if td is None else td) / D, 0.001, 1)),
                )

    def box(self, *a, **k) -> None:
        self.p("box", *a, **k)

    def cyl(self, *a, **k) -> None:
        self.p("cyl", *a, **k)

    def sphere(self, *a, **k) -> None:
        self.p("sphere", *a, **k)

    def circle_symbol(self, r: float = 0.5) -> None:
        self.symbol = [{"shape": "circle", "x": 0, "z": 0, "r": r}]

    def rect_symbol(self, fill: bool = True) -> None:
        self.symbol = [{"shape": "rect", "x": 0, "z": 0, "w": 1, "d": 1, "fill": fill}]

    def data(self) -> dict:
        if self.fit:
            self._refit()
        out: dict = {
            "id": self.id,
            "name": {"en": self.name},
            "size": [self.W, self.D, self.H],
            "group": self.group,
        }
        out.update(self.meta)
        out["parts"] = self.parts
        if self.symbol:
            out["symbol"] = self.symbol
        return out


#: Colours that stay as they are: rubber, black fittings, chrome.
_FITTINGS = {"#2c2f33", "#1b1c1f", "#25262a", "#4a4d52", "#b9bdc2", "#17181b", "#2a2c30", "#0c0d0f", "#eef4f8"}


def let_recolour(item: Item, roles: dict[str, set[str]] | None = None, names: dict[str, str] | None = None) -> None:
    """Let the item panel change the item's own colours (a part's `finish`, see docs/packs.md).

    `roles` gives the colours that follow a role. Without it the colour with the largest surface is the item's main
    colour and the next one its second colour; black fittings, metal, glass, screens and lit parts stay as they are.
    """
    if roles is None:
        area: dict[str, float] = {}
        for part, _shape, _cx, _cz, w, d, _y, h, *_ in item._raw:
            c = part["color"]
            if c.startswith("#") and not (part.get("glow") or part.get("screen") or part.get("bind")):
                area[c] = area.get(c, 0) + w * d + w * h + d * h
        by_area = sorted(area, key=lambda c: -area[c])
        ranked = [c for c in by_area if c not in _FITTINGS]
        dark = next((c for c in by_area if c in _FITTINGS and c not in ("#b9bdc2", "#eef4f8")), None)
        if dark and (not ranked or area[dark] > 3 * area[ranked[0]]):  # a black bag with a red band is black
            ranked.insert(0, dark)
        ranked = [c for c in (ranked or by_area[:1]) if area[c] >= 0.04 * area[(ranked or by_area)[0]]]  # a tiny part is no second colour
        roles, names = {}, {}
        for role, word, c in zip(("body", "accent"), ("main", "second"), ranked):
            roles[role], names[role] = {c}, word
    for part in item.parts:
        for role, colours in roles.items():
            if part["color"] in colours and not part.get("glow"):
                part["finish"] = role
    if names:
        item.meta["role_names"] = names


def _compact(obj) -> str:
    return json.dumps(obj, separators=(", ", ": "), ensure_ascii=False)


def dump_item(data: dict) -> str:
    recolour(data["id"], data["parts"], data)  # the colour rows of items in fixed colours (#677)
    if names := data.get("role_names"):  # only the roles that are drawn get a colour row (#411)
        used = {p.get(k) for p in data["parts"] for k in ("color", "top", "finish")}
        data["role_names"] = {role: name for role, name in names.items() if role in used}
        if not data["role_names"]:
            del data["role_names"]
    lines = ["{"]
    keys = [k for k in data if k not in ("parts", "symbol")]
    for k in keys:
        lines.append(f'  "{k}": {_compact(data[k])},')
    lines.append('  "parts": [')
    lines.append(",\n".join("    " + _compact(p) for p in data["parts"]))
    lines.append("  ]" + ("," if data.get("symbol") else ""))
    if data.get("symbol"):
        lines.append('  "symbol": [')
        lines.append(",\n".join("    " + _compact(s) for s in data["symbol"]))
        lines.append("  ]")
    lines.append("}")
    return "\n".join(lines) + "\n"


def write_pack(pack_id: str, name: str, description: str, items: list[Item], release: int = 1, release_note: str | None = None,
               root: Path = BUNDLED) -> None:
    """Write the whole pack folder again (the old copy is removed first)."""
    folder = root / pack_id
    if folder.exists():
        shutil.rmtree(folder)
    folder.mkdir(parents=True)
    pack = {
        "format": "home3d-pack",
        "version": 2,
        "id": pack_id,
        "name": name,
        "publisher": "Amluto Solutions",
        "licence": "MIT",
        "release": release,
        "description": description,
    }
    if release_note:
        pack["release_note"] = release_note
    (folder / "pack.json").write_bytes((json.dumps(pack, indent=2, ensure_ascii=False) + "\n").encode("utf-8"))
    shutil.copyfile(LICENCE_SOURCE, folder / "LICENSE")
    seen: set[str] = set()
    for it in items:
        if it.id in seen:
            raise SystemExit(f"duplicate item id {it.id}")
        seen.add(it.id)
        if len(it.parts) > 60:
            raise SystemExit(f"{it.id}: {len(it.parts)} parts")
        sub = folder / it.group
        sub.mkdir(exist_ok=True)
        (sub / f"{it.id}.json").write_bytes(dump_item(it.data()).encode("utf-8"))
    print(f"{pack_id}: {len(items)} items")


def add_items(pack_id: str, items: list[Item], release: int, note: str) -> None:
    """Add (or rewrite) items in an existing bundled pack and set its release and `release_note`.

    Unlike `write_pack` the folder is not cleared: the pack's other items stay as they are.
    """
    folder = BUNDLED / pack_id
    if not (folder / "pack.json").exists():
        raise SystemExit(f"{pack_id} does not exist")
    seen: set[str] = set()
    for it in items:
        if it.id in seen:
            raise SystemExit(f"duplicate item id {it.id}")
        seen.add(it.id)
        if len(it.parts) > 60:
            raise SystemExit(f"{it.id}: {len(it.parts)} parts")
        sub = folder / it.group
        sub.mkdir(exist_ok=True)
        (sub / f"{it.id}.json").write_bytes(dump_item(it.data()).encode("utf-8"))
    meta = json.loads((folder / "pack.json").read_text(encoding="utf-8"))
    meta["release"] = release
    meta["release_note"] = note
    (folder / "pack.json").write_bytes((json.dumps(meta, indent=2, ensure_ascii=False) + "\n").encode("utf-8"))
    print(f"{pack_id}: {len(items)} items added or rewritten, release {release}")
