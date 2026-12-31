"""Greenhouses and propagation for the pack amluto.garden-kitchen: our own designs, true sizes.

`glass_items()` gives the models; tools/gen_garden_packs.py writes the pack. The helper class `K` and the small plants
are also used by gen_garden_watering.py.

Glass is always the role `glass`, so the panes are clear in every look, and every frame is drawn as bars of its own.
"""

from __future__ import annotations

from collections.abc import Iterable
import math
import random

from pack_builder import Item

Pt = tuple[float, float]

FRAME = "#2f4a3a"  # painted aluminium
CREAM = "#eeeadd"
TIMBER, TIMBER_DARK, CEDAR = "#a9804f", "#86613a", "#b07a4a"
ALU, STEEL = "#c2c7cb", "#8e959c"
BLACK, CHARCOAL = "#1f2124", "#3a3e43"
SOIL, SOIL_DARK = "#4a3626", "#382819"
TERRACOTTA, TERRACOTTA_LIGHT = "#b8623c", "#cb7a52"
LEAF, LEAF2, LEAF3, STEM = "#3f7d3a", "#5a9c48", "#86bb58", "#6f9a49"
TOMATO, WHITE, BRASS = "#d3301f", "#f2f2ec", "#c39a45"
GLASS = "glass"


class K(Item):
    """An item whose box grows with its parts (turned parts by their turned outline), with short names for the shapes."""

    fit = True

    #: the frame that new parts are placed in: its middle on the floor and its turn (see `turned_to`)
    at: tuple[float, float, float] = (0.0, 0.0, 0.0)

    def turned_to(self, x: float = 0.0, z: float = 0.0, deg: float = 0.0) -> None:
        """Place the parts that follow in a frame at (x, z), turned by `deg` (its +x points in that direction)."""
        self.at = (x, z, deg)

    def p(self, shape, cx, cz, w, d, y, h, color, **kw):  # type: ignore[override]
        if self.at != (0.0, 0.0, 0.0):
            ox, oz, deg = self.at
            c, s = math.cos(math.radians(deg)), math.sin(math.radians(deg))
            nx, nz = ox + cx * c - cz * s, oz + cx * s + cz * c
            if kw.get("tx") is not None:
                kw["tx"] += nx - cx
            if kw.get("tz") is not None:
                kw["tz"] += nz - cz
            cx, cz = nx, nz
            turn = round((kw.pop("rot", 0) + deg) % 360, 2)
            if turn:
                kw["rot"] = turn
        super().p(shape, cx, cz, w, d, y, h, color, **kw)
        if kw.get("rot"):
            a = math.radians(kw["rot"])
            c, s = abs(math.cos(a)), abs(math.sin(a))
            corners = [(sx * w / 2, sz * d / 2) for sx in (-1, 1) for sz in (-1, 1)]
            if shape == "loft":
                tx, tz = kw.get("tx", cx) - cx, kw.get("tz", cz) - cz
                tw, td = kw.get("tw", w), kw.get("td", d)
                corners += [(tx + sx * tw / 2, tz + sz * td / 2) for sx in (-1, 1) for sz in (-1, 1)]
                ca, sa = math.cos(a), math.sin(a)
                ex = [(u * ca - v * sa, u * sa + v * ca) for u, v in corners]
                self.W = max(self.W, *(2 * abs(cx + u) for u, _ in ex))
                self.D = max(self.D, *(2 * abs(cz + v) for _, v in ex))
            else:
                self.W = max(self.W, 2 * abs(cx) + w * c + d * s)
                self.D = max(self.D, 2 * abs(cz) + w * s + d * c)

    def rbox(self, cx, cz, w, d, y, h, color, r=0.2, **kw):
        self.p("rbox", cx, cz, w, d, y, h, color, round=r, **kw)

    def post(self, cx, cz, dia, y, h, color, **kw):
        self.p("cyl", cx, cz, dia, dia, y, h, color, **kw)

    def cylx(self, cx, cz, length, dia, yc, color, **kw):
        self.p("cyl", cx, cz, length, dia, yc - dia / 2, dia, color, axis="x", **kw)

    def cylz(self, cx, cz, length, dia, yc, color, **kw):
        self.p("cyl", cx, cz, dia, length, yc - dia / 2, dia, color, axis="z", **kw)

    def lathe(self, cx, cz, dia, y, h, color, profile, **kw):
        self.p("lathe", cx, cz, dia, kw.pop("depth", dia), y, h, color, profile=[list(q) for q in profile], **kw)

    def ball(self, cx, cz, dia, y, color, **kw):
        """A ball whose middle is at the height `y`."""
        self.p("sphere", cx, cz, dia, dia, y - dia / 2, dia, color, **kw)

    def rib(self, a: tuple[float, float, float], b: tuple[float, float, float], t: float, color: str, t2: float | None = None, **kw):
        """A slanted bar between two points (x, y, z), the lower one first or last."""
        if a[1] > b[1]:
            a, b = b, a
        e = t if t2 is None else t2
        self.p("loft", a[0], a[2], t, t, a[1], max(b[1] - a[1], 0.002), color, tx=b[0], tz=b[2], tw=e, td=e, **kw)

    def poly(self, axis: str, pts: Iterable[Pt], at: float, thick: float, color: str, **kw):
        """An outline in metres pushed along `axis`: "x" takes (z, y), "z" takes (x, y), both centred at `at`; "y" takes
        (x, z) and rises from `at`."""
        pts = list(pts)
        assert 3 <= len(pts) <= 24, f"{self.id}: {len(pts)} outline points"
        a, c = [q[0] for q in pts], [q[1] for q in pts]
        sa, sc = max(max(a) - min(a), 0.002), max(max(c) - min(c), 0.002)
        ma, mc = (max(a) + min(a)) / 2, (max(c) + min(c)) / 2
        fr = [[round((u - ma) / sa, 4), round((v - mc) / sc, 4)] for u, v in pts]
        if axis == "x":
            self.p("poly", at, ma, thick, sa, mc - sc / 2, sc, color, axis="x", pts=fr, **kw)
        elif axis == "z":
            self.p("poly", ma, at, sa, thick, mc - sc / 2, sc, color, axis="z", pts=fr, **kw)
        else:
            self.p("poly", ma, mc, sa, sc, at, thick, color, pts=fr, **kw)

    def leaf(self, x, z, y, deg, length, wide, thick, color, start=0.0):
        """One flat leaf that reaches out from (x, z) in the direction `deg`."""
        a = math.radians(deg)
        r = start + length / 2
        self.p("sphere", x + r * math.cos(a), z + r * math.sin(a), length, wide, y, thick, color, rot=round(deg % 360, 1))

    def done(self, name_rooms: list[str], tags: list[str], **meta) -> K:
        assert all(len(t) <= 30 for t in tags) and len(tags) <= 12, self.id
        self.meta = {**self.meta, "room": name_rooms, "tags": tags, **meta}
        if not self.symbol:
            self.rect_symbol(False)
        return self


# ------------------------------------------------------------------------------------------------- outlines


def bar(p0: Pt, p1: Pt, t: float) -> list[Pt]:
    """A straight bar as an outline, `t` thick."""
    dx, dy = p1[0] - p0[0], p1[1] - p0[1]
    n = math.hypot(dx, dy)
    ox, oy = -dy / n * t / 2, dx / n * t / 2
    return [(p0[0] + ox, p0[1] + oy), (p1[0] + ox, p1[1] + oy), (p1[0] - ox, p1[1] - oy), (p0[0] - ox, p0[1] - oy)]


def band(pts: list[Pt], t: float) -> list[Pt]:
    """A line of up to 12 points made into an outline `t` thick (a hose on the ground, a bent tube)."""
    up, down = [], []
    n = len(pts)
    for i, (a, c) in enumerate(pts):
        pa, pc = pts[max(i - 1, 0)]
        na, nc = pts[min(i + 1, n - 1)]
        da, dc = na - pa, nc - pc
        ln = math.hypot(da, dc) or 1
        up.append((a - dc / ln * t / 2, c + da / ln * t / 2))
        down.append((a + dc / ln * t / 2, c - da / ln * t / 2))
    return up + down[::-1]


def curve(cx: float, cy: float, rx: float, ry: float, a0: float, a1: float, n: int = 12) -> list[Pt]:
    """`n` points on an ellipse (degrees, 0 = +a, 90 = up)."""
    return [(cx + rx * math.cos(math.radians(a0 + (a1 - a0) * i / (n - 1))), cy + ry * math.sin(math.radians(a0 + (a1 - a0) * i / (n - 1)))) for i in range(n)]


def hoop(cx: float, cy: float, r: float, t: float, ry: float | None = None) -> list[Pt]:
    """A whole ring as one outline (its two ends meet)."""
    e = r if ry is None else ry
    return curve(cx, cy, r + t / 2, e + t / 2, 0, 360) + curve(cx, cy, r - t / 2, e - t / 2, 360, 0)


def frame_ring(hw: float, hd: float, t: float) -> list[Pt]:
    """A rectangle's rim as one outline."""
    o = [(-hw, -hd), (hw, -hd), (hw, hd), (-hw, hd), (-hw, -hd)]
    a, b = hw - t, hd - t
    return o + [(-a, -b), (-a, b), (a, b), (a, -b), (-a, -b)]


def cee(hw: float, hd: float, t: float, gap: float) -> list[Pt]:
    """A wall round a rectangle with an opening `gap` to each side of the middle of its front."""
    a, b = hw - t, hd - t
    return [(-gap, hd), (-hw, hd), (-hw, -hd), (hw, -hd), (hw, hd), (gap, hd), (gap, b), (a, b), (a, -b), (-a, -b), (-a, b), (-gap, b)]


def tunnel(r: float, leg: float, ry: float, n: int = 12) -> list[Pt]:
    """A hoop with straight legs, from the left foot over the top to the right foot."""
    return [(-r, 0.0)] + curve(0, leg, r, ry, 180, 0, n - 2) + [(r, 0.0)]


# ------------------------------------------------------------------------------------------------- small plants


def lettuce(it: K, x: float, z: float, y: float, s: float, a: str = LEAF2, b: str = LEAF3) -> None:
    """Wide outer leaves round a rounded heart with folded tips."""
    it.lathe(x, z, s, y, s * 0.36, a, [(0.2, 0), (0.6, 0.12), (1, 0.75), (0.96, 1), (0.6, 0.62), (0, 0.5)])
    it.lathe(x, z, s * 0.62, y + s * 0.12, s * 0.45, b, [(0.6, 0), (1, 0.42), (0.92, 0.72), (0.62, 0.9), (0.5, 0.78), (0.3, 1), (0, 0.92)])


def seedling(it: K, x: float, z: float, y: float, h: float, s: float, deg: float = 20, color: str = LEAF3) -> None:
    it.post(x, z, max(0.005, s * 0.1), y, h, STEM)
    for a in (deg, deg + 180):
        it.leaf(x, z, y + h - s * 0.06, a, s * 0.55, s * 0.32, s * 0.16, color, start=-s * 0.04)


#: where the leaves of a `sprig` start, how far they rise and how far they reach (left and right in turn)
_BLADES = ((0.12, 0.3, 1.0), (0.46, 0.26, 0.78)), ((0.24, 0.3, 0.92), (0.58, 0.24, 0.62))


def sprig(it: K, x: float, z: float, y: float, w: float, h: float, color: str = LEAF, planes: int = 2, deg: float = 25, color2: str | None = None) -> None:
    """A leafy plant: flat leaf shapes with pointed blades on a stem, crossed through each other."""
    s, r, t = 0.025 * w, w / 2, max(0.004, 0.02 * w)
    for k in range(planes):
        right, left = _BLADES if k % 2 == 0 else _BLADES[::-1]
        sides = []
        for blades in (right, left):
            pts: list[Pt] = [(s, 0.0)]
            for y0, rise, reach in blades:
                pts += [(s, y0), (r * reach * 0.6, y0 + rise * 0.3), (r * reach, y0 + rise), (r * reach * 0.42, y0 + rise * 0.3 + 0.17)]
            sides.append(pts)
        o = sides[0] + [(0.11 * w, 0.88), (0.0, 1.0), (-0.11 * w, 0.88)] + [(-u, v) for u, v in reversed(sides[1])]
        ph = 1 - 0.06 * k
        pts = [(u, v * h * ph) for u, v in o]
        it.p("poly", x, z, w, t, y, h * ph, color2 if color2 and k % 2 else color, axis="z", rot=round((deg + 180 * k / planes) % 360, 1),
             pts=[[round(u / w, 4), round(v / (h * ph) - 0.5, 4)] for u, v in pts])


def on_blade(x: float, z: float, y: float, w: float, h: float, planes: int, deg: float, k: int) -> tuple[float, float, float]:
    """A point (x, z, y) on one of a sprig's lower leaves, where a fruit hangs."""
    plane, side, tier = k % planes, 1 if (k // planes) % 2 == 0 else -1, (k // (2 * planes)) % 2
    pair = _BLADES if plane % 2 == 0 else _BLADES[::-1]
    y0, rise, reach = pair[0 if side > 0 else 1][tier]
    a, u = math.radians(deg + 180 * plane / planes), side * w / 2 * reach * 0.6
    return x + u * math.cos(a), z + u * math.sin(a), y + h * (1 - 0.06 * plane) * (y0 + rise * 0.3)


def pot(it: K, x: float, z: float, y: float, dia: float, h: float, color: str = TERRACOTTA, soil: bool = True) -> None:
    pr = [(0.62, 0), (0.86, 0.72), (1, 0.74), (1, 1), (0.86, 1), (0.84, 0.9), (0, 0.9)]
    it.lathe(x, z, dia, y, h, color, pr)
    if soil:
        it.post(x, z, dia * 0.83, y + h * 0.88, h * 0.05, SOIL)


def tomato(it: K, x: float, z: float, y: float, w: float, h: float, fruits: int = 5, cane: bool = True, planes: int = 3, deg: float = 15) -> None:
    if cane:
        it.post(x, z, 0.014, y, h * 1.06, "#c9a865")
    lo = h * 0.6
    sprig(it, x, z, y, w, lo, LEAF, planes, deg, LEAF2)
    sprig(it, x, z, y + h * 0.42, w * 0.8, h * 0.58, LEAF2, 2, deg + 40, LEAF)
    for k in range(fruits):
        fx, fz, fy = on_blade(x, z, y, w, lo, planes, deg, k * 2 if k * 2 < 4 * planes else k * 2 + 1)
        it.ball(fx, fz, 0.075, fy, TOMATO if k % 4 else "#e88a2a")


BUILDING = ["garden", "greenhouse"]
BENCH = ["greenhouse", "shed", "conservatory", "garden", "utility"]


# ------------------------------------------------------------------------------------------------- houses


def polytunnel() -> K:
    it = K("polytunnel_3x4", "Walk-in polytunnel with a roll-up door", (3.0, 4.0, 2.2), "outdoor")
    r, leg, ry, half = 1.46, 0.95, 1.2, 1.95
    out, inn = tunnel(r, leg, ry), tunnel(r - 0.012, leg, ry - 0.012)
    it.poly("z", out + inn[::-1], 0, 2 * half - 0.05, GLASS)
    o2, i2 = tunnel(r + 0.02, leg, ry + 0.02), tunnel(r - 0.02, leg, ry - 0.02)
    for k in range(5):
        it.poly("z", o2 + i2[::-1], -half + 2 * half * k / 4, 0.045, ALU, finish="metal")
    for sx in (-1, 1):
        it.box(sx * (r + 0.01), 0, 0.05, 2 * half, 0.0, 0.16, TIMBER, finish="wood")  # base boards
        it.cylz(sx * (r - 0.03), 0, 2 * half, 0.03, leg, ALU, finish="metal")
        # the end walls beside the doorway
        dx = 0.52
        pts = [(sx * dx, 0.0), (sx * (r - 0.02), 0.0), (sx * (r - 0.02), leg)] + [
            (sx * (r - 0.02) * math.cos(math.radians(a)), leg + (ry - 0.02) * math.sin(math.radians(a))) for a in (14, 28, 42, 56, 68)
        ]
        pts = [q for q in pts if abs(q[0]) >= dx] + [(sx * dx, leg + (ry - 0.02) * math.sqrt(1 - (dx / (r - 0.02)) ** 2))]
        it.poly("z", pts, half - 0.01, 0.01, GLASS)
        it.box(sx * dx, half, 0.06, 0.06, 0, 1.98, TIMBER, finish="wood")  # door posts
        it.box(sx * 0.3, half + 0.05, 0.035, 0.2, 1.7, 0.25, CREAM)  # straps round the rolled door
    it.poly("z", tunnel(r - 0.02, leg, ry - 0.02), -half + 0.01, 0.01, GLASS)
    it.box(0, half, 1.1, 0.06, 1.98, 0.07, TIMBER, finish="wood")
    it.cylx(0, half + 0.05, 1.16, 0.17, 1.83, "#4c7a52", finish="fabric")  # the door, rolled up
    it.cylx(0, half + 0.05, 1.3, 0.035, 1.83, ALU, finish="metal")
    for sx in (-1, 1):
        it.box(sx * 0.92, -0.05, 0.86, 3.6, 0.0, 0.14, TIMBER_DARK, finish="wood")
        it.box(sx * 0.92, -0.05, 0.8, 3.54, 0.1, 0.055, SOIL)
    it.box(0, 0, 0.9, 3.8, 0.0, 0.02, "#b9ae98")  # path
    for k in range(3):
        lettuce(it, 0.78, 1.4 - 0.5 * k, 0.15, 0.34, *((LEAF2, LEAF3) if k % 2 else ("#7c3b4a", "#a3566a")))
        tomato(it, -0.95, 1.2 - 0.95 * k, 0.15, 0.6, 1.25, 3, cane=False, planes=2, deg=50 * k)
    sprig(it, 0.9, -0.7, 0.15, 0.7, 0.8, LEAF2, 3)
    sprig(it, 0.9, -1.4, 0.15, 0.7, 1.0, LEAF, 3, 50)
    it.symbol = [{"shape": "rect", "x": 0, "z": 0, "w": 1, "d": 1}] + [{"shape": "line", "x1": -0.5, "z1": z, "x2": 0.5, "z2": z} for z in (-0.25, 0, 0.25)]
    return it.done(BUILDING, ["poly tunnel", "hoop house", "greenhouse", "polythene", "tomatoes", "vegetables", "allotment", "growing under cover"])


def victorian() -> K:
    it = K("greenhouse_victorian_brick", "Victorian greenhouse on a brick dwarf wall", (2.7, 3.6, 3.1), "outdoor")
    hw, hd, base, eave, ridge = 1.3, 1.75, 0.6, 1.75, 2.75
    brick, mortar, stone = "#a5553d", "#c9b8a4", "#d9d2c2"
    t = 0.14
    it.poly("y", cee(hw, hd, t, 0.55), 0, base, brick)
    it.poly("y", cee(hw + 0.025, hd + 0.025, t + 0.05, 0.55), base, 0.05, stone)
    for y in (0.15, 0.3, 0.45):  # mortar joints right round, only as deep as the wall's face
        it.poly("y", cee(hw + 0.003, hd + 0.003, 0.02, 0.55), y, 0.012, mortar)
    y0 = base + 0.05
    # glass: sides, back gable, the front beside and above the doors, roof
    for sx in (-1, 1):
        it.box(sx * (hw - 0.07), 0, 0.008, 2 * hd - 0.14, y0, eave - y0, GLASS)
        it.poly("z", bar((sx * (hw + 0.02), eave - 0.02), (0, ridge - 0.02), 0.01), 0, 2 * hd - 0.08, GLASS)
        it.box(sx * 0.9, hd - 0.07, 0.6, 0.008, y0, eave - y0, GLASS)
    gable = [(-hw + 0.07, eave), (hw - 0.07, eave), (0, ridge - 0.05)]
    it.poly("z", gable, hd - 0.07, 0.008, GLASS)
    it.poly("z", [(-hw + 0.07, y0), (hw - 0.07, y0), *gable[1:], gable[0]], -hd + 0.07, 0.008, GLASS)
    f = {"finish": "white"}
    for sx in (-1, 1):
        for z in (-hd + 0.07, -0.56, 0.56, hd - 0.07):
            it.box(sx * (hw - 0.07), z, 0.07, 0.07, y0, eave - y0, CREAM, **f)
        it.box(sx * (hw - 0.05), 0, 0.12, 2 * hd - 0.02, eave, 0.08, CREAM, **f)  # gutter beam
        for z in (-hd + 0.04, -0.56, 0.56, hd - 0.04):
            it.poly("z", bar((sx * (hw + 0.03), eave + 0.03), (0, ridge + 0.02), 0.06), z, 0.06, CREAM, **f)
        it.box(sx * 0.53, hd - 0.07, 0.07, 0.07, 0.0, eave, CREAM, **f)
    it.box(0, hd - 0.07, 2 * hw - 0.16, 0.074, eave, 0.076, CREAM, **f)
    it.box(0, 0, 0.09, 2 * hd + 0.02, ridge, 0.07, CREAM, **f)
    crest = [(-hd + 0.12, 0.0), (hd - 0.12, 0.0)]
    n = 11
    zig = [(hd - 0.12 - (2 * hd - 0.24) * k / (2 * n - 2), 0.15 if k % 2 == 0 else 0.05) for k in range(2 * n - 1)]
    it.poly("x", [(z, ridge + 0.06 + y) for z, y in crest + zig], 0, 0.02, CREAM, **f)  # iron cresting
    for sz in (-1, 1):
        it.lathe(0, sz * (hd - 0.03), 0.11, ridge + 0.05, 0.36, CREAM, [(0.6, 0), (0.35, 0.2), (1, 0.42), (0.9, 0.55), (0.3, 0.68), (0.2, 0.85), (0, 1)], **f)
    # double doors: panel below, glass above
    for sx, hinge in ((-1, "left"), (1, "right")):
        b = {"slot": "door", "kind": "open", "hinge": hinge}
        it.box(sx * 0.248, hd - 0.05, 0.48, 0.04, 0.03, 0.62, CREAM, bind=b, **f)
        it.box(sx * 0.248, hd - 0.045, 0.36, 0.008, 0.65, 1.02, GLASS, bind=b)
        for u in (0.035, 0.46):
            it.box(sx * u, hd - 0.05, 0.06, 0.04, 0.65, 1.09, CREAM, bind=b, **f)
        it.ball(sx * 0.05, hd - 0.022, 0.035, 0.95, BRASS, bind=b)
    it.symbol = [{"shape": "rect", "x": 0, "z": 0, "w": 1, "d": 1}, {"shape": "line", "x1": 0, "z1": -0.5, "x2": 0, "z2": 0.5}, {"shape": "rect", "x": 0, "z": 0, "w": 0.9, "d": 0.92}]
    return it.done(BUILDING, ["glasshouse", "orangery", "period greenhouse", "traditional", "finials", "cresting", "garden building", "growing"],
                   slots=[{"id": "door", "kind": "contact", "name": {"en": "Door contact"}}], role_names={"white": "frame"})


def octagon() -> K:
    it = K("greenhouse_octagonal", "Octagonal glasshouse with a roof finial", (2.3, 2.3, 2.9), "outdoor")
    ap, eave, top = 1.05, 1.7, 2.45  # apothem, eaves, the lantern's foot
    side = 2 * ap * math.tan(math.pi / 8)
    rad = ap / math.cos(math.pi / 8)
    it.p("cyl", 0, 0, 2 * ap - 0.02, 2 * ap - 0.02, 0, 0.03, "#b5ab98")
    f = {"finish": "body"}
    for k in range(8):
        a = 45 * k
        r = math.radians(a)
        x, z = -ap * math.sin(r), ap * math.cos(r)
        door = k == 0
        it.box(x, z, side, 0.05, 0, 0.3 if not door else 0.04, FRAME, rot=a, **f)  # plinth
        if not door:
            it.box(x, z, side, 0.008, 0.3, eave - 0.3, GLASS, rot=a)
            if k in (1, 7, 2, 6):
                it.box(x, z, side, 0.03, 1.0, 0.03, FRAME, rot=a, **f)
        it.box(x, z, side + 0.03, 0.06, eave, 0.06, FRAME, rot=a, **f)
        s = 0.1
        it.p("loft", x, z, side, 0.008, eave + 0.05, top - eave - 0.05, GLASS, tx=x, tz=z - (ap - s), tw=side * s / ap, td=0.008, rot=a)
        b = math.radians(a + 22.5)
        px, pz = -rad * math.sin(b), rad * math.cos(b)
        it.box(px, pz, 0.055, 0.055, 0, eave, FRAME, rot=a + 22.5, **f)
        it.rib((px * 1.02, eave + 0.04, pz * 1.02), (px * 0.09, top + 0.03, pz * 0.09), 0.045, FRAME, **f)
    d = {"slot": "door", "kind": "open", "hinge": "left"}
    for sx in (-1, 1):
        it.box(sx * (side / 2 - 0.05), ap + 0.01, 0.05, 0.035, 0.05, eave - 0.07, FRAME, bind=d, **f)
    for y in (0.05, 0.85, eave - 0.07):
        it.box(0, ap + 0.01, side - 0.12, 0.033, y, 0.05, FRAME, bind=d, **f)
    it.box(0, ap + 0.01, side - 0.12, 0.008, 0.06, eave - 0.1, GLASS, bind=d)
    it.box(side / 2 - 0.05, ap + 0.04, 0.02, 0.03, 0.95, 0.14, BRASS, bind=d)
    it.lathe(0, 0, 0.32, top - 0.02, 0.45, FRAME, [(0.8, 0), (1, 0.1), (0.45, 0.2), (0.25, 0.35), (0.6, 0.48), (0.55, 0.6), (0.2, 0.7), (0.12, 0.88), (0, 1)], **f)
    it.symbol = [{"shape": "line", "x1": round(0.5 * math.cos(math.radians(22.5 + 45 * k)), 4), "z1": round(0.5 * math.sin(math.radians(22.5 + 45 * k)), 4),
                  "x2": round(0.5 * math.cos(math.radians(67.5 + 45 * k)), 4), "z2": round(0.5 * math.sin(math.radians(67.5 + 45 * k)), 4)} for k in range(8)]
    it.symbol += [{"shape": "line", "x1": round(0.5 * math.cos(math.radians(22.5 + 45 * k)), 4), "z1": round(0.5 * math.sin(math.radians(22.5 + 45 * k)), 4),
                   "x2": round(-0.5 * math.cos(math.radians(22.5 + 45 * k)), 4), "z2": round(-0.5 * math.sin(math.radians(22.5 + 45 * k)), 4)} for k in range(4)]
    return it.done(BUILDING, ["greenhouse", "gazebo greenhouse", "conservatory", "garden building", "eight sided", "growing"],
                   slots=[{"id": "door", "kind": "contact", "name": {"en": "Door contact"}}], role_names={"body": "frame"})


def mini_zip() -> K:
    it = K("greenhouse_mini_zip_up", "Mini zip-up greenhouse with shelf tiers", (0.7, 0.5, 1.6), "outdoor")
    hw, hd, eave, ridge = 0.335, 0.235, 1.38, 1.57
    green = "#3f7a4c"
    for sx in (-1, 1):
        for sz in (-1, 1):
            it.post(sx * (hw - 0.02), sz * (hd - 0.02), 0.02, 0, eave, green, finish="metal")
        it.box(sx * hw, 0, 0.005, 2 * hd, 0.02, eave - 0.02, GLASS)
        it.poly("z", bar((sx * (hw + 0.005), eave), (0, ridge), 0.006), 0, 2 * hd, GLASS)
        for sz in (-1, 1):
            it.poly("z", bar((sx * (hw + 0.005), eave), (0, ridge), 0.022), sz * hd, 0.012, green, finish="fabric")  # taped seams
            it.box(sx * hw, sz * hd, 0.016, 0.016, 0.02, eave - 0.02, green, finish="fabric")
        it.box(sx * 0.24, hd + 0.003, 0.028, 0.008, 0.03, 1.2, CREAM)  # open zip
        it.box(sx * 0.285, hd + 0.001, 0.07, 0.004, 0.02, eave - 0.02, GLASS)
    it.box(0, -hd, 2 * hw, 0.005, 0.02, eave - 0.02, GLASS)
    it.poly("z", [(-hw, eave), (hw, eave), (0, ridge)], hd, 0.005, GLASS)
    it.cylx(0, hd + 0.03, 0.56, 0.085, 1.26, "#b9d3c4")  # the front, rolled up
    it.box(0, hd, 2 * hw, 0.014, eave - 0.03, 0.03, green, finish="fabric")
    r = random.Random("mini")
    for n, y in enumerate((0.12, 0.5, 0.88)):
        it.poly("y", frame_ring(hw - 0.02, hd - 0.02, 0.014), y, 0.014, green, finish="metal")
        for k in range(2):
            it.box(0, -0.08 + 0.16 * k, 2 * hw - 0.05, 0.09, y + 0.002, 0.01, green, finish="metal")
        for k in range(3):
            x = -0.2 + 0.2 * k
            pot(it, x, 0.02, y + 0.013, 0.13, 0.11, TERRACOTTA if (k + n) % 2 else "#5b5148", soil=False)
            sprig(it, x, 0.02, y + 0.115, 0.17, 0.14 + 0.05 * r.random(), (LEAF, LEAF2, LEAF3)[(k + n) % 3], 2, 30 + 50 * k)
    return it.done(["garden", "balcony", "terrace"], ["plastic greenhouse", "pop up greenhouse", "patio greenhouse", "growhouse", "seedlings", "small greenhouse", "cover"])


def fruit_cage() -> K:
    it = K("fruit_cage_walk_in", "Fruit cage with a walk-in net door", (2.5, 2.5, 2.0), "outdoor")
    h, H = 1.22, 1.96
    net = "#46554a"
    for x in (-h, 0, h):
        for z in (-h, h):
            if (x, z) != (0, h):
                it.post(x, z, 0.035, 0, H, ALU, finish="metal")
            else:
                for sx in (-0.42, 0.42):
                    it.post(sx, z, 0.035, 0, H, ALU, finish="metal")
        it.cylz(x, 0, 2 * h, 0.035, H, ALU, finish="metal")
    for s in (-h, h):
        it.cylx(0, s, 2 * h, 0.035, H, ALU, finish="metal")
        it.post(s, 0, 0.035, 0, H, ALU, finish="metal")
    # the net: rings round the walls, and strands up one wall, over the roof and down the other
    n, t = h + 0.02, 0.009
    for k in range(6):
        it.poly("y", frame_ring(n, n, t), 0.12 + 0.33 * k, t, net)
    top = H + 0.02
    for k in range(7):
        a = -1.05 + 0.35 * k
        u = [(-n, 0.03), (-n, top), (n, top), (n, 0.03), (n - t, 0.03), (n - t, top - t), (-n + t, top - t), (-n + t, 0.03)]
        it.poly("z", u, a, t, net)
        it.poly("x", u, a, t, net)
    door = {"slot": "door", "kind": "open", "hinge": "left"}
    for sx in (-1, 1):
        it.box(sx * 0.37, h + 0.045, 0.04, 0.035, 0.05, 1.8, "#5f8f5a", bind=door, finish="body")
    for y in (0.05, 0.95, 1.81):
        it.box(0, h + 0.045, 0.7, 0.033, y, 0.04, "#5f8f5a", bind=door, finish="body")
    it.box(0.33, h + 0.075, 0.025, 0.03, 0.9, 0.14, BLACK, bind=door)
    for n2, (x, z, hh) in enumerate(((-0.75, 0.45, 1.3), (0.75, 0.5, 1.2), (0.05, -0.1, 1.4), (-0.75, -0.7, 1.45), (0.75, -0.65, 1.35))):
        sprig(it, x, z, 0, 0.66, hh * 0.62, LEAF, 2, 35 * n2, LEAF2)
        sprig(it, x, z, hh * 0.42, 0.52, hh * 0.58, LEAF2, 1, 35 * n2 + 50)
        fx, fz, fy = on_blade(x, z, 0, 0.66, hh * 0.62, 2, 35 * n2, n2 % 2)
        it.ball(fx, fz, 0.07, fy, "#c2213f")
    return it.done(["garden"], ["netting", "berry cage", "raspberries", "currants", "soft fruit", "bird protection", "allotment", "vegetable cage"],
                   slots=[{"id": "door", "kind": "contact", "name": {"en": "Door contact"}}])


def fleece_tunnel() -> K:
    it = K("fleece_tunnel_low", "Low fleece tunnel over a crop row", (0.8, 2.6, 0.5), "outdoor")
    r, ry = 0.33, 0.46
    white = "#eceee8"
    it.poly("z", [(-0.4, 0), (0.4, 0), (0.33, 0.05), (-0.33, 0.05)], 0, 2.6, SOIL)
    out, inn = curve(0, 0.03, r, ry, 180, 0), curve(0, 0.03, r - 0.008, ry - 0.008, 0, 180)
    it.poly("z", out + inn, -0.4, 1.7, white, finish="fabric")
    it.poly("z", curve(0, 0.03, r - 0.005, ry - 0.005, 180, 0), -1.24, 0.01, white, finish="fabric")
    for k, z in enumerate((-1.235, -0.67, -0.1, 0.44, 1.0)):
        e = 0.008
        it.poly("z", curve(0, 0.03, r + e, ry + e, 180, 0) + curve(0, 0.03, r - 0.008, ry - 0.008, 0, 180), z, 0.02, "#8f9da0" if k > 2 else "#d6dad4")
    for k in range(3):  # the fleece pushed back in folds
        g = 0.02 + 0.012 * (k % 2)
        it.poly("z", curve(0, 0.03, r + g, ry + g, 180, 0) + curve(0, 0.03, r - 0.006, ry - 0.006, 0, 180), 0.47 + 0.05 * k, 0.045, white if k % 2 else "#dfe2da", finish="fabric")
    for sx in (-1, 1):
        it.box(sx * 0.355, -0.4, 0.06, 1.7, 0.03, 0.02, "#dfe2da", finish="fabric")  # hem on the ground
        for z in (-1.0, -0.4, 0.2):
            it.rbox(sx * 0.36, z, 0.09, 0.12, 0.045, 0.05, "#8b8880", r=0.4)  # stones on the hem
    for k in range(5):
        lettuce(it, 0.0 if k % 1 else (-0.11 if k % 2 else 0.11), 0.12 + 0.26 * k, 0.045, 0.27, LEAF2 if k % 2 else LEAF, LEAF3)
    return it.done(["garden"], ["cloche tunnel", "row cover", "frost fleece", "hoops", "lettuce", "vegetable bed", "allotment", "frost protection"])


def tomato_shelter() -> K:
    it = K("tomato_shelter_open_front", "Tomato shelter with an open front", (1.6, 0.85, 2.05), "outdoor")
    hw, hd, yb, yf = 0.76, 0.38, 1.98, 1.72
    for sx in (-1, 1):
        it.box(sx * hw, hd - 0.02, 0.05, 0.05, 0, yf, CEDAR, finish="wood")
        it.box(sx * hw, -hd + 0.02, 0.05, 0.05, 0, yb, CEDAR, finish="wood")
        for y in (0.04, 0.9):
            it.box(sx * hw, 0, 0.035, 2 * hd - 0.09, y, 0.05, CEDAR, finish="wood")
        it.poly("x", [(-hd + 0.04, 0.09), (hd - 0.04, 0.09), (hd - 0.04, yf), (-hd + 0.04, yb)], sx * hw, 0.006, GLASS)
        it.poly("x", bar((-hd - 0.02, yb + 0.02), (hd + 0.05, yf + 0.0), 0.05), sx * hw, 0.05, CEDAR, finish="wood")
    it.poly("x", bar((-hd - 0.02, yb + 0.04), (hd + 0.05, yf + 0.02), 0.045), 0, 0.045, CEDAR, finish="wood")
    it.box(0, -hd + 0.02, 0.045, 0.045, 0, yb, CEDAR, finish="wood")
    it.poly("x", bar((-hd - 0.04, yb + 0.06), (hd + 0.1, yf + 0.034), 0.008), 0, 2 * hw + 0.14, GLASS)
    it.box(0, -hd + 0.02, 2 * hw - 0.05, 0.006, 0.09, yb - 0.09, GLASS)
    for y in (0.04, 0.95, yb - 0.05):
        it.box(0, -hd + 0.02, 2 * hw - 0.05, 0.035, y, 0.05, CEDAR, finish="wood")
    it.box(0, hd - 0.02, 2 * hw - 0.05, 0.04, yf - 0.07, 0.07, CEDAR, finish="wood")
    for x in (-0.48, 0, 0.48):
        pot(it, x, 0.02, 0, 0.32, 0.28, "#3b3f3c")
        tomato(it, x, 0.02, 0.26, 0.5, 1.25, 5, deg=40 * x)
    return it.done(["garden", "terrace"], ["tomato house", "lean-to", "blight cover", "growhouse", "grow house", "patio tomatoes", "rain cover", "vegetables"])


def shade_house() -> K:
    it = K("shade_house_mesh", "Shade house with mesh sides", (3.0, 2.4, 2.3), "outdoor")
    hw, hd, H = 1.44, 1.14, 2.2
    net = "#2f5f46"
    for x in (-hw, -0.5, 0.5, hw):
        for z in (-hd, hd):
            it.box(x, z, 0.07, 0.07, 0, H, TIMBER, finish="wood")
    for z in (-hd, hd):
        it.box(0, z, 2 * hw + 0.07, 0.07, H, 0.08, TIMBER, finish="wood")
    for x in (-hw, -0.5, 0.5, hw):
        it.box(x, 0, 0.06, 2 * hd - 0.07, H + 0.005, 0.07, TIMBER, finish="wood")
    # shade cloth: close strands with gaps, open at the doorway
    a, b, g, t = hw + 0.045, hd + 0.045, 0.5, 0.012
    for k in range(15):
        it.poly("y", cee(a, b, t, g), 0.05 + 0.148 * k, 0.03, net, finish="fabric")
    t2, top = 0.014, H + 0.1
    for k in range(8):  # strands along the width, over the roof
        u = [(-a, 0.05), (-a, top), (a, top), (a, 0.05), (a - t2, 0.05), (a - t2, top - t2), (-a + t2, top - t2), (-a + t2, 0.05)]
        it.poly("z", u, -1.05 + 0.3 * k, 0.03, net, finish="fabric")
    for k in range(10):  # and front to back, open over the doorway
        x = -1.35 + 0.3 * k
        u = [(-b, 0.05), (-b, top + 0.002), (b, top + 0.002), (b, 0.05 if abs(x) > g else H), (b - t2, 0.05 if abs(x) > g else H), (b - t2, top - t2), (-b + t2, top - t2), (-b + t2, 0.05)]
        it.poly("x", u, x, 0.03, net, finish="fabric")
    it.box(0, 0, 2.8, 2.2, 0, 0.02, "#b9ae98")
    it.box(0, -0.75, 2.5, 0.45, 0.62, 0.04, TIMBER_DARK, finish="wood")
    for x in (-1.15, 1.15):
        it.box(x, -0.75, 0.05, 0.42, 0.01, 0.62, TIMBER_DARK, finish="wood")
    for k, x in enumerate((-0.7, 0.0, 0.7)):
        pot(it, x, -0.72, 0.66, 0.24, 0.2, soil=False)
        sprig(it, x, -0.72, 0.85, 0.42, 0.4, (LEAF, LEAF3, LEAF2, LEAF)[k], 2, 30 + 50 * k)
    it.symbol = [{"shape": "rect", "x": 0, "z": 0, "w": 1, "d": 1}] + [{"shape": "line", "x1": -0.5 + 0.125 * k, "z1": -0.5, "x2": -0.5 + 0.125 * k, "z2": 0.5} for k in range(1, 8)]
    return it.done(BUILDING, ["shade cloth", "fernery", "ferns", "orchids", "nursery", "net house", "lath house", "garden building"])


def shed_greenhouse() -> K:
    it = K("greenhouse_with_potting_shed", "Greenhouse joined to a timber potting shed", (4.3, 2.3, 2.5), "outdoor")
    hd, eave, ridge, x0, xm, x1 = 1.05, 1.7, 2.36, -2.05, -0.35, 2.05
    f = {"finish": "body"}
    paint = "#7f9585"
    mid, ln = (x0 + xm) / 2, xm - x0
    pent = [(-hd, 0.05), (hd, 0.05), (hd, eave), (0, ridge), (-hd, eave)]
    it.poly("x", pent, mid, ln, paint, **f)
    for k in range(9):  # board joints on the front
        x = x0 + 0.09 + 0.19 * k
        if not -1.62 < x < -0.78:
            it.box(x, hd + 0.001, 0.012, 0.006, 0.05, eave - 0.05, "#64786a")
    for z in (-0.75, -0.45, -0.15, 0.15, 0.45, 0.75):
        it.box(x0 - 0.001, z, 0.006, 0.012, 0.05, eave + (ridge - eave) * (1 - abs(z) / hd) - 0.07, "#64786a")
    for sz in (-1, 1):
        it.poly("x", bar((sz * (hd + 0.1), eave - 0.04), (0, ridge + 0.03), 0.05), mid - 0.03, ln + 0.1, "#4b4f55")
    d = {"slot": "door", "kind": "open", "hinge": "left"}
    it.box(-1.2, hd + 0.015, 0.8, 0.035, 0.06, 1.62, "#5f7566", bind=d)  # stable door
    it.box(-1.2, hd + 0.033, 0.72, 0.006, 0.93, 0.03, "#4a5d50", bind=d)
    it.box(-1.2, hd + 0.035, 0.42, 0.012, 1.08, 0.46, "#4a5d50", bind=d)
    it.box(-1.2, hd + 0.043, 0.36, 0.008, 1.11, 0.4, GLASS, bind=d)
    it.box(-0.87, hd + 0.045, 0.03, 0.03, 0.82, 0.12, BLACK, bind=d)
    # the glasshouse
    gm, gl = (xm + x1) / 2, x1 - xm
    fr = {"finish": "accent"}
    for sz in (-1, 1):
        it.box(gm, sz * (hd - 0.03), gl, 0.06, 0, 0.35, paint, **f)
        it.box(gm, sz * (hd - 0.03), gl, 0.008, 0.35, eave - 0.35, GLASS)
        it.poly("x", bar((sz * (hd + 0.05), eave), (0, ridge), 0.01), gm, gl, GLASS)
        it.box(gm, sz * (hd - 0.03), gl + 0.02, 0.07, eave, 0.06, CREAM, **fr)
        for k in range(1, 5):
            x = xm + gl * k / 4 - (0.03 if k == 4 else 0)
            it.box(x, sz * (hd - 0.03), 0.05, 0.05, 0.35, eave - 0.35, CREAM, **fr)
            it.poly("x", bar((sz * (hd + 0.05), eave + 0.015), (0, ridge + 0.015), 0.04), x, 0.04, CREAM, **fr)
    it.box(x1 - 0.03, 0, 0.06, 2 * hd - 0.08, 0, 0.35, paint, **f)
    it.poly("x", [(-hd + 0.03, 0.35), (hd - 0.03, 0.35), (hd - 0.03, eave), (0, ridge - 0.02), (-hd + 0.03, eave)], x1 - 0.03, 0.008, GLASS)
    for z, h in ((-0.35, eave + 0.44), (0.35, eave + 0.44)):
        it.box(x1 - 0.03, z, 0.05, 0.05, 0.35, h - 0.38, CREAM, **fr)
    it.box(x1 - 0.03, 0, 0.055, 2 * hd - 0.08, eave + 0.003, 0.055, CREAM, **fr)
    it.box((x0 + x1) / 2, 0, x1 - x0 + 0.1, 0.09, ridge + 0.02, 0.05, "#4b4f55")
    it.box(gm, -0.6, gl - 0.2, 0.6, 0.7, 0.04, TIMBER, finish="wood")
    for x in (0.1, 1.75):
        it.box(x, -0.6, 0.05, 0.5, 0, 0.7, TIMBER, finish="wood")
    r = random.Random("shed")
    for k, x in enumerate((0.2, 0.75, 1.3)):
        pot(it, x, -0.5, 0.74, 0.24, 0.2, soil=False)
        sprig(it, x, -0.5, 0.92, 0.42, 0.42 + 0.1 * r.random(), (LEAF2, LEAF, LEAF3)[k], 2, 30 * k)
    it.symbol = [{"shape": "rect", "x": 0, "z": 0, "w": 1, "d": 1}, {"shape": "rect", "x": round(mid / 4.3, 4), "z": 0, "w": round(ln / 4.3, 4), "d": 1, "fill": True}, {"shape": "line", "x1": -0.5, "z1": 0, "x2": 0.5, "z2": 0}]
    return it.done([*BUILDING, "shed"], ["combi shed", "half shed half greenhouse", "glasshouse", "workshop", "garden building", "garden shed", "growing"],
                   slots=[{"id": "door", "kind": "contact", "name": {"en": "Door contact"}}], role_names={"body": "main", "accent": "frame"})


def balcony_cupboard() -> K:
    it = K("balcony_growing_cupboard", "Glazed balcony growing cupboard", (0.8, 0.4, 1.6), "outdoor")
    W, D, H = 0.8, 0.36, 1.56
    c = "#4c5a52"
    f = {"finish": "body"}
    for sx in (-1, 1):
        for sz in (-1, 1):
            it.box(sx * (W / 2 - 0.02), sz * (D / 2 - 0.02), 0.04, 0.04, 0, H - (0.0 if sz < 0 else 0.07), c, **f)
        for y in (0.1, 0.78):
            it.box(sx * (W / 2 - 0.02), 0, 0.03, D - 0.08, y, 0.03, c, **f)
        it.box(sx * (W / 2 - 0.02), 0, 0.006, D - 0.08, 0.1, H - 0.18, GLASS)
    it.box(0, -D / 2 + 0.015, W - 0.08, 0.012, 0.1, H - 0.12, CEDAR, finish="wood")  # back board
    it.poly("x", bar((-D / 2 - 0.0, H + 0.02), (D / 2 + 0.04, H - 0.05), 0.035), 0, W + 0.04, c, **f)
    it.box(0, 0, W - 0.03, D - 0.03, 0.08, 0.03, c, **f)
    for sx, hinge in ((-1, "left"), (1, "right")):
        b = {"slot": "door", "kind": "open", "hinge": hinge, "amount": 100}
        x = sx * 0.19
        for u in (0.02, 0.355):
            it.box(sx * u, D / 2 + 0.012, 0.035, 0.022, 0.1, H - 0.19, c, bind=b, **f)
        for y in (0.1, H - 0.125):
            it.box(x, D / 2 + 0.012, 0.3, 0.021, y, 0.035, c, bind=b, **f)
        it.box(x, D / 2 + 0.012, 0.31, 0.006, 0.12, H - 0.24, GLASS, bind=b)
        it.box(sx * 0.02, D / 2 + 0.032, 0.012, 0.02, 0.72, 0.13, BRASS, bind=b)
    for n, y in enumerate((0.11, 0.55, 0.99)):
        if n:
            it.box(0, 0, W - 0.07, D - 0.07, y - 0.02, 0.02, CEDAR, finish="wood")
        for k in range(3):
            x = -0.23 + 0.23 * k
            pot(it, x, 0.02, y, 0.15, 0.13, (TERRACOTTA, "#d9d4c6", "#7f8b86")[(k + n) % 3], soil=False)
            if (k + n) % 2:
                lettuce(it, x, 0.02, y + 0.11, 0.21)
            else:
                sprig(it, x, 0.02, y + 0.12, 0.19, 0.2, LEAF if n else LEAF3, 2, 30 + 50 * k)
    return it.done(["balcony", "terrace", "garden"], ["mini greenhouse", "plant cabinet", "herbs", "flat", "small space", "glass doors", "growhouse"],
                   slots=[{"id": "door", "kind": "contact", "name": {"en": "Door contact"}}])


# ------------------------------------------------------------------------------------------------- staging and propagation


def staging() -> K:
    it = K("greenhouse_staging_slatted", "Slatted greenhouse staging with a lower shelf", (1.5, 0.56, 0.8), "outdoor")
    m = {"finish": "metal"}
    for x in (-0.7, 0, 0.7):
        for z in (-0.24, 0.24):
            it.box(x, z, 0.035, 0.035, 0, 0.77, ALU, fix="wd", **m)
        for y in (0.22, 0.735):
            it.box(x, 0, 0.03, 0.46, y, 0.035, ALU, **m)
    for sz in (-1, 1):
        for y in (0.22, 0.735):
            it.box(0, sz * 0.24, 1.36, 0.03, y, 0.034, ALU, **m)
    for sx in (-1, 1):
        it.poly("z", bar((sx * 0.68, 0.45), (sx * 0.4, 0.74), 0.022), 0.22, 0.012, ALU, **m)
    for k in range(7):
        it.box(0, -0.24 + 0.08 * k, 1.5, 0.055, 0.77, 0.022, CEDAR, finish="wood", fix="h")
    for k in range(6):
        it.box(0, -0.2 + 0.08 * k, 1.42, 0.05, 0.255, 0.018, CEDAR, finish="wood", fix="h")
    for x, dia, h in ((-0.5, 0.22, 0.2), (-0.24, 0.17, 0.15), (0.38, 0.26, 0.22)):
        pot(it, x, 0, 0.273, dia, h)
    it.symbol = [{"shape": "rect", "x": 0, "z": 0, "w": 1, "d": 1}] + [{"shape": "line", "x1": -0.5, "z1": round(-0.36 + 0.145 * k, 3), "x2": 0.5, "z2": round(-0.36 + 0.145 * k, 3)} for k in range(6)]
    return it.done(BENCH, ["greenhouse bench", "plant stand", "greenhouse table", "potting bench", "shelving", "aluminium", "cedar"], surface=True, role_names={"wood": "top", "metal": "frame"})


def capillary() -> K:
    it = K("capillary_watering_tray", "Capillary mat watering tray with a header tank", (1.15, 0.42, 0.3), "outdoor")
    tray = "#30473a"
    it.box(-0.13, 0, 0.88, 0.42, 0, 0.012, tray, finish="body")
    it.p("poly", -0.13, 0, 0.88, 0.42, 0.01, 0.04, tray, finish="body", pts=[[a / 0.88, c / 0.42] for a, c in frame_ring(0.44, 0.21, 0.016)])
    it.box(-0.13, 0, 0.84, 0.38, 0.012, 0.014, "#6d8f9e")  # the wet mat
    for k in range(5):
        it.box(-0.13, -0.15 + 0.075 * k, 0.838, 0.008, 0.0255, 0.0015, "#54788a")
    it.box(0.3, 0.0, 0.06, 0.12, 0.012, 0.03, "#6d8f9e")  # the wick in the trough
    # header tank on its stand: clear, so its water shows
    it.box(0.44, 0, 0.2, 0.3, 0, 0.1, tray, finish="body")
    it.box(0.44, 0, 0.19, 0.29, 0.1, 0.15, GLASS)
    it.box(0.44, 0, 0.176, 0.276, 0.1, 0.1, "#5fa9cf")
    it.rbox(0.44, 0, 0.21, 0.31, 0.25, 0.03, tray, finish="body")
    it.post(0.44, 0, 0.07, 0.28, 0.02, "#d8662c")  # filler cap
    it.poly("z", band([(0.34, 0.13), (0.315, 0.13), (0.3, 0.115), (0.3, 0.03)], 0.012), 0.1, 0.012, BLACK)  # feed pipe
    it.box(0.33, 0.1, 0.03, 0.035, 0.115, 0.03, "#d8662c")
    n = 0
    for k in range(4):
        for z in (-0.095, 0.095):
            x = -0.46 + 0.205 * k
            pot(it, x, z, 0.0265, 0.125, 0.11, TERRACOTTA if n % 3 else TERRACOTTA_LIGHT, soil=False)
            sprig(it, x, z, 0.125, 0.16, 0.13 + 0.03 * (n % 3), (LEAF2, LEAF, LEAF3)[n % 3], 2, 30 + 50 * k)
            n += 1
    return it.done(BENCH, ["self watering", "holiday watering", "seedlings", "pots", "irrigation", "matting", "plant tray"], mount="surface")


def sand_bed() -> K:
    it = K("propagation_bed_heated_sand", "Heated propagation bed with a sand base", (1.3, 0.75, 1.1), "outdoor")
    w = {"finish": "wood"}
    W, D, y0, y1 = 1.24, 0.7, 0.62, 0.84
    for sx in (-1, 1):
        for sz in (-1, 1):
            it.box(sx * (W / 2 - 0.035), sz * (D / 2 - 0.035), 0.07, 0.07, 0, y0, TIMBER, **w)
        it.box(sx * (W / 2 - 0.012), 0, 0.024, D, y0, y1 - y0, TIMBER, **w)
        it.box(0, sx * (D / 2 - 0.013), W - 0.05, 0.024, y0, y1 - y0, TIMBER, **w)
    it.box(0, D / 2 + 0.001, W, 0.004, 0.728, 0.006, TIMBER_DARK)
    it.box(0, 0, W - 0.1, 0.04, 0.2, 0.05, TIMBER_DARK, **w)
    for sx in (-1, 1):
        it.box(sx * (W / 2 - 0.035), 0, 0.04, D - 0.14, 0.2, 0.05, TIMBER_DARK, **w)
    it.box(0, 0, W - 0.05, D - 0.05, y0 + 0.01, 0.16, "#d9c08c")  # sand
    sand = y0 + 0.17
    cable = {"bind": {"slot": "heater", "kind": "glow"}}
    for k in range(5):  # the warming cable laid in loops
        it.box(0.29, -0.24 + 0.12 * k, 0.48, 0.014, sand - 0.004, 0.012, "#e2562a", **cable)
        if k < 4:
            it.box(0.05 if k % 2 else 0.53, -0.18 + 0.12 * k, 0.014, 0.12, sand - 0.004, 0.0115, "#e2562a", **cable)
    # a tray of cuttings in the sand under a clear cover
    it.box(-0.3, 0, 0.5, 0.56, sand - 0.01, 0.06, BLACK)
    it.box(-0.3, 0, 0.47, 0.53, sand + 0.045, 0.008, SOIL)
    for i in range(3):
        for k in range(3):
            seedling(it, -0.46 + 0.16 * i, -0.17 + 0.17 * k, sand + 0.05, 0.075, 0.11, 35 * (i + k), LEAF2 if (i + k) % 2 else LEAF3)
    it.p("loft", -0.3, 0, 0.5, 0.56, sand + 0.05, 0.17, GLASS, tw=0.42, td=0.48)
    it.box(-0.3, 0, 0.1, 0.03, sand + 0.22, 0.02, BLACK)
    # thermostat on the front
    it.rbox(0.42, D / 2 + 0.02, 0.13, 0.04, 0.66, 0.15, WHITE, r=0.2)
    it.cylz(0.42, D / 2 + 0.045, 0.02, 0.055, 0.72, BLACK)
    it.ball(0.42, D / 2 + 0.042, 0.016, 0.785, "#ff4d3a", bind={"slot": "heater", "kind": "glow"})
    return it.done(BENCH, ["propagator", "cuttings", "soil warming cable", "bottom heat", "sand bench", "thermostat", "seedlings", "rooting"],
                   electric=True, slots=[{"id": "heater", "kind": "power", "name": {"en": "Heater"}}])


def seed_trays() -> K:
    it = K("seedling_trays_labels", "Seedling trays with plant labels", (0.8, 0.4, 0.16), "outdoor")
    r = random.Random("trays")
    for t, x0 in enumerate((-0.2, 0.2)):
        it.p("loft", x0, 0, 0.34, 0.2 + 0.14, 0, 0.055, "#2c3231", tw=0.375, td=0.375, finish="body")
        it.box(x0, 0, 0.345, 0.345, 0.05, 0.009, SOIL)
        if t == 0:  # cells
            for k in range(1, 3):
                it.box(x0 - 0.1725 + 0.115 * k, 0, 0.008, 0.35, 0.05, 0.013, "#3a4240", finish="body")
                it.box(x0, -0.1725 + 0.115 * k, 0.35, 0.008, 0.05, 0.0125, "#3a4240", finish="body")
        for i in range(3):
            for k in range(3):
                x, z = x0 - 0.115 + 0.115 * i, -0.115 + 0.115 * k
                if t:
                    sprig(it, x, z, 0.055, 0.1, 0.06 + 0.03 * r.random(), LEAF3 if i == 1 else LEAF2, 2, 30 + 50 * k)
                    continue
                seedling(it, x + r.uniform(-0.01, 0.01), z, 0.055, 0.04 + 0.025 * r.random(), 0.1, r.uniform(0, 180), LEAF3 if i == 1 else LEAF2)
        for z in (0.165,):
            for dx in (-0.12, 0.09):
                it.poly("z", [(x0 + dx - 0.013, 0.04), (x0 + dx + 0.013, 0.04), (x0 + dx + 0.013, 0.12), (x0 + dx, 0.132), (x0 + dx - 0.013, 0.12)][::-1], z - 0.0, 0.003, WHITE if dx < 0 else "#f0d048")
    return it.done(BENCH, ["seeds", "sowing", "plug plants", "module tray", "cell tray", "germination", "markers", "propagation"], mount="surface")


def pot_stack() -> K:
    it = K("terracotta_pots_nested", "Stack of nested terracotta pots", (0.62, 0.42, 0.75), "outdoor")
    cols = ("#b8623c", "#c26d45", "#ab5936", "#c97850")
    rim = [(0.62, 0), (0.84, 0.7), (1, 0.7), (1, 1), (0.88, 1), (0.82, 0.62), (0, 0.6)]

    def stack(x, z, dia, h, n, step):
        for k in range(n):
            it.lathe(x + 0.004 * ((k * 7) % 3 - 1), z + 0.004 * ((k * 5) % 3 - 1), dia, step * k, h, cols[k % 4], rim, finish="pot")

    stack(-0.13, -0.04, 0.3, 0.27, 7, 0.078)
    stack(0.17, -0.05, 0.22, 0.2, 5, 0.06)
    # one small pot upside down in front, and one with crocks beside it
    it.lathe(0.09, 0.14, 0.15, 0, 0.13, cols[3], [(1, 0), (1, 0.28), (0.86, 0.29), (0.62, 1), (0.12, 1), (0.1, 0.9), (0, 0.9)], finish="pot")
    it.lathe(0.24, 0.12, 0.12, 0, 0.11, cols[0], rim, finish="pot")
    it.circle_symbol(0.4)
    return it.done([*BENCH, "terrace"], ["flower pots", "plant pots", "clay pots", "flowerpots", "potting", "earthenware"])


# ------------------------------------------------------------------------------------------------- fittings


def roof_vent() -> K:
    it = K("greenhouse_roof_vent_auto", "Greenhouse roof vent with an automatic opener", (1.24, 0.9, 0.85), "outdoor")
    m = {"finish": "metal"}
    zb, yb, zf, yf = -0.41, 0.53, 0.41, 0.04  # the roof's slope, from the ridge at the wall down to the front
    slope = (yf - yb) / (zf - zb)

    def y_at(z: float) -> float:
        return yb + slope * (z - zb)

    for x in (-0.6, -0.31, 0.31, 0.6):
        it.poly("x", bar((zb, yb), (zf, yf), 0.045), x, 0.035, ALU, **m)
    it.box(0, -0.425, 1.24, 0.05, yb - 0.02, 0.07, ALU, **m)
    it.box(0, zf, 1.235, 0.04, 0.0, 0.065, ALU, **m)
    for sx in (-1, 1):
        it.poly("x", bar((zb, yb), (zf, yf), 0.008), sx * 0.455, 0.27, GLASS)
    it.poly("x", bar((0.13, y_at(0.13)), (zf, yf), 0.008), 0, 0.6, GLASS)
    it.box(0, 0.12, 0.6, 0.035, y_at(0.12) - 0.02, 0.04, ALU, **m)
    # the vent, standing open on its hinge at the ridge
    h0, h1 = (-0.385, yb + 0.055), (0.1, yb + 0.33)
    for x in (-0.3, 0, 0.3):
        it.poly("x", bar(h0, h1, 0.03), x, 0.034 if x else 0.018, FRAME, finish="body")
    it.poly("x", bar(h0, h1, 0.008), 0, 0.6, GLASS)
    it.box(0, h1[0], 0.64, 0.036, h1[1] - 0.018, 0.036, FRAME, finish="body")
    it.cylx(0, h0[0], 0.64, 0.036, h0[1], FRAME, finish="body")
    # the opener: a wax cylinder between two arms, no power needed
    it.poly("x", bar((0.12, y_at(0.12) + 0.01), (-0.12, y_at(-0.12) + 0.10), 0.022), 0.03, 0.012, BLACK)
    it.poly("x", bar((-0.12, y_at(-0.12) + 0.10), (0.075, h1[1] - 0.025), 0.022), 0.03, 0.013, BLACK)
    it.poly("x", bar((-0.14, y_at(-0.14) + 0.11), (0.08, y_at(0.08) + 0.10), 0.05), -0.01, 0.05, "#d9782b")
    it.poly("x", bar((0.08, y_at(0.08) + 0.10), (0.12, y_at(0.12) + 0.03), 0.02), -0.01, 0.02, STEEL)
    it.cylx(0.01, -0.12, 0.08, 0.026, y_at(-0.12) + 0.10, STEEL)
    it.symbol = [{"shape": "rect", "x": 0, "z": 0, "w": 1, "d": 1}, {"shape": "rect", "x": 0, "z": -0.13, "w": 0.5, "d": 0.62, "fill": True}]
    return it.done(["greenhouse", "garden", "conservatory"], ["skylight", "window", "ventilation", "wax cylinder", "autovent", "louvre", "glasshouse", "cooling"], mount="wall", wall_y=1.8, role_names={"body": "main", "metal": "frame"})


def grow_light() -> K:
    it = K("grow_light_suspended_chains", "Suspended grow light on chains", (0.8, 0.32, 0.8), "outdoor")
    g = {"bind": {"slot": "light", "kind": "glow"}}
    it.p("loft", 0, 0, 0.8, 0.32, 0.012, 0.063, WHITE, tw=0.72, td=0.2, finish="body")
    it.box(0, 0, 0.7, 0.1, 0.07, 0.035, CHARCOAL)
    for k in range(4):
        it.box(-0.24 + 0.16 * k, 0, 0.09, 0.09, 0.104, 0.008, STEEL)  # cooling fins
    for k in range(3):
        it.box(0, -0.09 + 0.09 * k, 0.7, 0.05, 0.002, 0.012, "#ff8fdc" if k % 2 == 0 else "#ffe3f4", **g)
    top = 0.8
    for sx in (-1, 1):
        x = sx * 0.33
        for sz in (-1, 1):
            it.rib((x, 0.07, sz * 0.1), (x, 0.21, 0), 0.007, STEEL, finish="metal")  # wire bail
        for k in range(12):
            y = 0.225 + 0.045 * k
            it.poly("z" if k % 2 else "x", hoop(x if k % 2 else 0, y, 0.009, 0.006, 0.024), 0 if k % 2 else x, 0.006, "#b4b9be", finish="metal")
        it.post(x, 0, 0.05, top - 0.018, 0.018, STEEL)
        it.box(x, 0, 0.008, 0.012, 0.735, 0.05, STEEL)
    it.poly("z", band([(0.1, 0.1), (0.16, 0.16), (0.19, 0.3), (0.2, 0.5), (0.2, top)], 0.008), 0, 0.008, BLACK)
    return it.done(["greenhouse", "conservatory", "utility", "garage", "shed", "plantroom"], ["led", "plant light", "hydroponics", "seedlings", "indoor growing", "lamp", "full spectrum", "propagation"],
                   mount="ceiling", electric=True, light="pendant", slots=[{"id": "light", "kind": "glow", "name": {"en": "Grow light"}}], role_names={"body": "case"})


def circulation_fan() -> K:
    it = K("greenhouse_fan_bracket", "Greenhouse circulation fan on a bracket", (0.48, 0.5, 0.56), "outdoor")
    cy, zc = 0.24, 0.08
    it.box(0, -0.243, 0.12, 0.014, 0.2, 0.34, CHARCOAL)
    for y in (0.24, 0.48):
        it.cylz(0, -0.232, 0.012, 0.022, y, STEEL)
    it.box(0, -0.09, 0.035, 0.3, 0.49, 0.035, CHARCOAL)  # the arm
    it.poly("x", bar((-0.235, 0.27), (0.0, 0.5), 0.028), 0, 0.022, CHARCOAL)
    it.box(0, 0.045, 0.03, 0.03, 0.3, 0.2, CHARCOAL)
    it.cylz(0, zc - 0.02, 0.22, 0.12, cy, "#5b6167", finish="body")  # motor
    gd = {"finish": "metal"}
    for r, z in ((0.235, zc + 0.02), (0.235, zc + 0.13), (0.16, zc + 0.148), (0.085, zc + 0.15)):
        it.poly("z", hoop(0, cy, r, 0.011), z, 0.012, ALU, **gd)
    it.poly("z", hoop(0, cy, 0.235, 0.008), zc + 0.075, 0.1, "#4f8f63", finish="body")  # the drum
    for k in range(6):
        a = math.radians(30 * k + 15)
        c, s = 0.232 * math.cos(a), 0.232 * math.sin(a)
        it.poly("z", bar((-c, cy - s), (c, cy + s), 0.006), zc + 0.142, 0.006, ALU, **gd)
        if k % 2 == 0:
            it.poly("z", bar((-c, cy - s), (c, cy + s), 0.012), zc + 0.018, 0.012, ALU, **gd)
    rotor: list[Pt] = []
    for k in range(4):  # one piece with four blades
        for da, rr in ((-32, 0.05), (-24, 0.19), (4, 0.212), (24, 0.17), (26, 0.05)):
            a = math.radians(90 * k + da)
            rotor.append((rr * math.cos(a), cy + rr * math.sin(a)))
    it.poly("z", rotor, zc + 0.085, 0.02, "#e8ebec", spin="z")
    it.cylz(0, zc + 0.158, 0.02, 0.07, cy, CHARCOAL)
    it.poly("x", band([(-0.23, 0.02), (-0.2, 0.05), (-0.12, 0.13), (-0.05, 0.2)], 0.01), 0.03, 0.01, BLACK)
    it.rect_symbol()
    return it.done(["greenhouse", "conservatory", "garage", "shed", "workshop"], ["air circulation", "ventilation", "cooling", "wall fan", "airflow", "extractor", "horizontal airflow"],
                   mount="wall", wall_y=1.7, electric=True, watts=45)


def tube_heater() -> K:
    it = K("greenhouse_tube_heater_guard", "Greenhouse tube heater with a guard", (1.05, 0.16, 0.2), "outdoor")
    y = 0.095
    it.cylx(0, 0, 0.9, 0.055, y, "#d8d6cc", finish="body")
    for sx in (-1, 1):
        it.cylx(sx * 0.455, 0, 0.05, 0.064, y, CHARCOAL)
        it.box(sx * 0.4, 0, 0.022, 0.1, 0.0, y, CHARCOAL)
        it.box(sx * 0.4, 0, 0.03, 0.15, 0.0, 0.012, CHARCOAL)
    w = {"finish": "metal"}
    prof = [(-0.07, 0.012), (-0.07, 0.13), (-0.045, 0.175), (0.045, 0.175), (0.07, 0.13), (0.07, 0.012)]
    for k in range(13):
        it.poly("x", band(prof, 0.005), -0.42 + 0.07 * k, 0.006, "#e4e6e6", **w)
    for z, yy in ((-0.07, 0.015), (0.07, 0.015), (0.07, 0.07), (0.07, 0.125), (-0.07, 0.125), (-0.045, 0.176), (0.045, 0.176), (0.0, 0.176)):
        it.cylx(0, z, 0.87, 0.008, yy, "#e4e6e6", **w)
    it.rbox(0.505, 0, 0.05, 0.06, 0.05, 0.085, "#c9cdcf", r=0.2)
    it.ball(0.505, 0.03, 0.014, 0.112, "#ff4d3a", bind={"slot": "heater", "kind": "glow"})
    it.poly("y", band([(0.515, -0.02), (0.49, -0.055), (0.44, -0.105), (0.3, -0.12), (0.1, -0.12), (0.0, -0.11)], 0.009), 0.0, 0.009, BLACK)
    it.box(0.505, -0.028, 0.012, 0.012, 0, 0.06, BLACK)
    return it.done(["greenhouse", "shed", "conservatory", "garage", "utility", "loft"], ["frost protection", "tubular heater", "frost heater", "heating", "low energy", "airing cupboard", "electric heater"],
                   electric=True, watts=120, slots=[{"id": "heater", "kind": "power", "name": {"en": "Heater"}}])


def shade_blind() -> K:
    it = K("greenhouse_shading_blind", "Roll-down greenhouse shading blind", (1.34, 0.2, 1.72), "outdoor")
    H, z0 = 1.7, -0.07
    for x in (-0.62, 0, 0.62):
        it.box(x, z0, 0.045, 0.045, 0, H, FRAME, finish="body")
    for y in (0.0, 0.62, H - 0.05):
        it.box(0, z0 - 0.002, 1.24, 0.04, y, 0.045, FRAME, finish="body")
    it.box(0, z0, 1.24, 0.008, 0.02, H - 0.05, GLASS)
    # the roll at the top on its two brackets
    for sx in (-1, 1):
        it.box(sx * 0.64, 0.0, 0.012, 0.13, H - 0.12, 0.13, ALU, finish="metal")
    it.cylx(0, 0.02, 1.27, 0.12, H - 0.06, "#b99a62", finish="wood")
    it.cylx(0, 0.02, 1.32, 0.03, H - 0.06, ALU, finish="metal")
    for k in range(17):
        it.box(0, 0.063, 1.2, 0.012, H - 0.13 - 0.062 * k, 0.05, "#c4a56c" if k % 2 else "#b99a62", finish="wood")
    for x in (-0.45, 0, 0.45):
        it.box(x, 0.071, 0.012, 0.006, H - 1.14, 1.08, "#e9e2cf")
    it.cylx(0, 0.063, 1.24, 0.035, H - 1.16, "#8f7343", finish="wood")
    it.box(0.6, 0.075, 0.008, 0.008, 0.36, H - 0.42, "#e9e2cf")
    it.lathe(0.6, 0.075, 0.03, 0.29, 0.075, "#8f7343", [(0.4, 0), (1, 0.15), (0.6, 0.6), (0.3, 1)])
    return it.done(["greenhouse", "conservatory", "garden"], ["shade", "sun screen", "reed blind", "bamboo blind", "roller blind", "slats", "summer", "glasshouse"], mount="wall", wall_y=0.4, role_names={"body": "frame", "wood": "main"})


# ------------------------------------------------------------------------------------------------- on the bench


def mixing_tray() -> K:
    it = K("potting_compost_mixing_tray", "Potting compost mixing tray", (0.66, 0.56, 0.26), "outdoor")
    c = "#3f7552"
    f = {"finish": "body"}
    it.box(0, 0, 0.64, 0.54, 0, 0.012, c, **f)
    it.box(0, -0.264, 0.64, 0.012, 0.01, 0.23, c, **f)
    it.box(0, 0.264, 0.64, 0.012, 0.01, 0.035, c, **f)
    for sx in (-1, 1):
        it.poly("x", [(-0.265, 0.008), (0.265, 0.008), (0.265, 0.045), (0.1, 0.07), (-0.12, 0.24), (-0.265, 0.24)], sx * 0.318, 0.012, c, **f)
    it.box(0, -0.264, 0.66, 0.026, 0.235, 0.018, "#2f5b3f", **f)
    it.lathe(-0.06, -0.06, 0.46, 0.01, 0.15, SOIL, [(1, 0), (0.86, 0.22), (0.6, 0.6), (0.32, 0.92), (0, 1)], depth=0.36)
    it.lathe(0.1, 0.05, 0.3, 0.01, 0.07, SOIL_DARK, [(1, 0), (0.7, 0.5), (0.3, 0.95), (0, 1)], depth=0.26)
    r = random.Random("mix")
    for k in range(9):  # white perlite on the heap: (share of its radius, share of its height)
        e, h = ((0.86, 0.22), (0.73, 0.41), (0.6, 0.6), (0.46, 0.76), (0.32, 0.92))[k % 5]
        a = 0.7 * k + r.uniform(0, 0.4)
        it.ball(-0.06 + 0.224 * e * math.cos(a), -0.06 + 0.175 * e * math.sin(a), 0.018, 0.01 + 0.15 * h, WHITE)
    # a trowel standing in the heap
    it.p("loft", -0.12, 0.0, 0.02, 0.012, 0.07, 0.1, STEEL, tx=-0.145, tz=0.03, tw=0.075, td=0.012, finish="metal")
    it.rib((-0.145, 0.165, 0.03), (-0.155, 0.215, 0.045), 0.012, STEEL)
    it.rib((-0.155, 0.21, 0.045), (-0.177, 0.33, 0.075), 0.028, "#b5763f", 0.032, finish="wood")
    pot(it, 0.21, 0.14, 0.012, 0.13, 0.115)
    pot(it, 0.235, -0.13, 0.012, 0.13, 0.115)
    pot(it, 0.06, 0.18, 0.012, 0.1, 0.085, TERRACOTTA_LIGHT)
    seedling(it, 0.21, 0.14, 0.115, 0.07, 0.1, 30)
    return it.done(BENCH, ["potting tray", "potting tidy", "soil", "repotting", "trowel", "perlite", "tabletop"], mount="surface")


def seed_rack() -> K:
    it = K("seed_packet_rack_wall", "Wall rack for seed packets", (0.52, 0.12, 0.72), "outdoor")
    w = {"finish": "wood"}
    zb = -0.053
    for sx in (-1, 1):
        it.box(sx * 0.25, 0, 0.018, 0.12, 0, 0.7, CEDAR, **w)
    for y in (0.0, 0.235, 0.47, 0.64):
        it.box(0, zb, 0.485, 0.014, y, 0.06 if y else 0.08, CEDAR, **w)
    picks = ("#d3301f", "#f0b429", "#7b4fa8", "#ee7a26", "#e070a4", "#5d9c3f", "#c2213f", "#f3df5a", "#4e79c9", "#e8e0d0", "#8a2f5a", "#f08c3a")
    for n in range(3):
        y = 0.02 + 0.225 * n
        it.box(0, 0.0, 0.485, 0.1, y - 0.014, 0.014, CEDAR, **w)
        it.box(0, 0.048, 0.485, 0.012, y - 0.001, 0.055, TIMBER_DARK, **w)
        for k in range(4):
            x, i = -0.177 + 0.118 * k, 4 * n + k
            tall = 0.158 + 0.008 * ((i * 5) % 3)
            it.poly("x", bar((0.02, y), (-0.022, y + tall), 0.012), x, 0.1, "#f1ead9" if i % 3 else "#dfe8d6")
            # the picture: a leaf-green field with the crop on it
            u = (0.02 - 0.042 * 0.42 + 0.0065, y + tall * 0.42 + 0.0015), (0.02 - 0.042 * 0.86 + 0.0065, y + tall * 0.86 + 0.0015)
            it.poly("x", bar(u[0], u[1], 0.003), x, 0.082, "#3f6f3a" if i % 2 else "#a9c98a")
            m = ((u[0][0] + u[1][0]) / 2, (u[0][1] + u[1][1]) / 2)
            it.p("sphere", x, m[0] + 0.003, 0.05, 0.014, m[1] - 0.022, 0.044, picks[i])
    return it.done(BENCH, ["seeds", "seed storage", "display", "organiser", "holder", "sowing", "potting shed"], mount="wall", wall_y=1.2)


def runner_tray() -> K:
    it = K("strawberry_runner_tray", "Strawberry runner propagation tray", (0.86, 0.62, 0.32), "outdoor")
    c = "#38423d"
    it.box(0, 0, 0.84, 0.6, 0, 0.012, c, finish="body")
    it.p("poly", 0, 0, 0.84, 0.6, 0.01, 0.045, c, finish="body", pts=[[a / 0.84, b / 0.6] for a, b in frame_ring(0.42, 0.3, 0.014)])
    it.box(0, 0, 0.812, 0.572, 0.011, 0.012, "#a89c86")  # grit
    pot(it, 0, 0, 0.022, 0.2, 0.17)
    y0 = 0.185
    for k in range(7):
        a = 51.4 * k + 10
        it.leaf(0, 0, y0 + 0.03 * (k % 2), a, 0.13, 0.09, 0.035, LEAF if k % 2 else LEAF2, start=0.01)
    it.leaf(0, 0, y0 + 0.055, 40, 0.09, 0.08, 0.035, LEAF3, start=-0.03)
    for a in (60, 118, 270):  # berries hanging over the rim
        x, z = 0.115 * math.cos(math.radians(a)), 0.115 * math.sin(math.radians(a))
        it.lathe(x, z, 0.042, y0 - 0.05, 0.052, "#d42a2a", [(0, 0), (0.6, 0.3), (1, 0.78), (0.6, 1), (0, 1)])
    for a in (88, 200):
        x, z = 0.07 * math.cos(math.radians(a)), 0.07 * math.sin(math.radians(a))
        it.p("lathe", x, z, 0.045, 0.045, y0 + 0.055, 0.012, WHITE, profile=[[0.2, 0], [1, 0.6], [0.9, 1], [0, 0.8]])
        it.ball(x, z, 0.016, y0 + 0.066, "#f0c02e")
    for a, d in ((0, 0.31), (180, 0.31), (38, 0.315), (142, 0.315), (218, 0.315), (322, 0.315)):
        ca, sa = math.cos(math.radians(a)), math.sin(math.radians(a))
        x, z = d * ca, d * sa
        pot(it, x, z, 0.022, 0.12, 0.09, "#4b4f4c", soil=False)
        # the runner: a thin red-green stem that arches over to the young plant
        pts = [(0.03 + (d - 0.03) * t, 0.2 + 0.32 * t * (1 - t) - 0.09 * t) for t in (0, 0.2, 0.4, 0.6, 0.8, 1)]
        mid = (0.03 + d) / 2
        o = band([(u - mid, v) for u, v in pts], 0.007)
        us, vs = [q[0] for q in o], [q[1] for q in o]
        w, h = max(us) - min(us), max(vs) - min(vs)
        mu, mv = (max(us) + min(us)) / 2, (max(vs) + min(vs)) / 2
        it.p("poly", (mid + mu) * ca, (mid + mu) * sa, w, 0.007, mv - h / 2, h, "#a8604a", axis="z", rot=a, pts=[[round((u - mu) / w, 4), round((v - mv) / h, 4)] for u, v in o])
        for k in range(3):
            it.leaf(x, z, 0.108 + 0.008 * k, a + 60 + 120 * k, 0.075, 0.055, 0.024, LEAF3 if k else LEAF2, start=-0.004)
    return it.done(BENCH, ["strawberries", "runners", "plantlets", "cuttings", "young plants", "fruit", "pegging down"], mount="surface")


def bell_cloche() -> K:
    it = K("bell_cloche_glass", "Glass bell cloche over a seedling", (0.46, 0.46, 0.46), "outdoor")
    it.lathe(0, 0, 0.46, 0, 0.05, SOIL, [(1, 0), (0.9, 0.55), (0.7, 0.9), (0, 1)])
    b = 0.044
    it.lathe(0, 0, 0.33, b, 0.35, GLASS, [(1, 0), (1, 0.03), (0.93, 0.06), (0.91, 0.55), (0.82, 0.76), (0.6, 0.91), (0.3, 0.985), (0, 1)])
    it.poly("y", hoop(0, 0, 0.16, 0.014), b + 0.004, 0.014, "#a9c4bd")  # the thick rim
    it.lathe(0, 0, 0.06, b + 0.34, 0.075, "#a9c4bd", [(0.7, 0), (0.45, 0.25), (0.6, 0.4), (1, 0.7), (0.7, 0.95), (0, 1)])  # knob
    it.post(0, 0, 0.012, 0.04, 0.15, STEM)
    for k, (y, n, ln, wd, c) in enumerate(((0.1, 2, 0.085, 0.042, LEAF), (0.145, 3, 0.1, 0.052, LEAF2), (0.183, 3, 0.065, 0.036, LEAF3))):
        for i in range(n):
            it.leaf(0, 0, y, 25 + 65 * k + 360 * i / n, ln, wd, 0.02, c, start=-0.004)
    it.poly("z", [(0.115, 0.03), (0.143, 0.03), (0.143, 0.13), (0.129, 0.145), (0.115, 0.13)], 0.17, 0.003, WHITE)
    for a, d in ((200, 0.05), (320, 0.04), (75, 0.045)):
        it.p("sphere", 0.19 * math.cos(math.radians(a)), 0.19 * math.sin(math.radians(a)), d, d * 0.8, 0.02, 0.035, "#8d877b")
    it.circle_symbol()
    return it.done(["garden", "greenhouse"], ["glass dome", "victorian cloche", "frost protection", "bell jar", "young plant", "vegetable garden"])


def cane_stand() -> K:
    it = K("bamboo_canes_stand", "Stack of bamboo canes in a stand", (0.44, 0.44, 2.0), "outdoor")
    w = {"finish": "wood"}
    s = 0.17
    it.box(0, 0, 0.4, 0.4, 0, 0.05, TIMBER_DARK, **w)
    for sx in (-1, 1):
        for sz in (-1, 1):
            it.box(sx * s, sz * s, 0.045, 0.045, 0.05, 0.85, TIMBER, **w)
    for y in (0.4, 0.83):
        it.poly("y", frame_ring(s + 0.035, s + 0.035, 0.022), y, 0.055, TIMBER, **w)
    r = random.Random("canes")
    cols = ("#d9b872", "#c9a55c", "#e2c98c", "#b8944f")
    for k in range(18):
        x0, z0 = -0.12 + 0.048 * (k % 6), -0.11 + 0.105 * (k // 6)
        h = r.uniform(1.45, 1.98)
        x1, z1 = max(-0.2, min(0.2, x0 * 1.35 + r.uniform(-0.03, 0.03))), max(-0.2, min(0.2, z0 * 1.35 + r.uniform(-0.03, 0.03)))
        it.rib((x0, 0.05, z0), (x1, h, z1), 0.02, cols[k % 4], 0.015)
        if k % 6 in (0, 2, 4, 5) or k >= 12:  # joints on the canes one sees
            for e in ((0.62, 0.84) if k >= 12 else (0.8,)):
                it.post(x0 + (x1 - x0) * e, z0 + (z1 - z0) * e, 0.026, 0.05 + (h - 0.05) * e, 0.014, "#8d6d38")
    return it.done(["garden", "shed", "greenhouse", "garage"], ["plant supports", "garden canes", "sticks", "bean poles", "plant stakes", "storage", "holder"])


def mushrooms() -> K:
    it = K("mushroom_growing_shelves_logs", "Mushroom growing shelves with logs", (1.0, 0.45, 1.5), "outdoor")
    w = {"finish": "wood"}
    for sx in (-1, 1):
        for sz in (-1, 1):
            it.box(sx * 0.475, sz * 0.19, 0.05, 0.05, 0, 1.5, TIMBER_DARK, **w)
    r = random.Random("shroom")
    bark = ("#6a5140", "#5a4434", "#77604c")
    kinds = (("#c08a4e", "#e9dcc2"), ("#e8ddc8", "#f3ecdd"), ("#8e6f5a", "#ddd0bd"))
    for n, y in enumerate((0.16, 0.6, 1.04)):
        it.box(0, 0, 0.94, 0.42, y - 0.03, 0.03, TIMBER, **w)
        cap, stem = kinds[n]
        for k in range(3):
            x, d = -0.3 + 0.3 * k + r.uniform(-0.015, 0.015), 0.19 + 0.03 * ((k + n) % 3)
            it.cylz(x, 0.0, 0.42, d, y + d / 2 - 0.003, bark[(k + n) % 3])
            it.cylz(x, 0.001, 0.426, d * 0.8, y + d / 2 - 0.003, "#cfae7c")
            for m in range(2 if n or k else 1):
                a = (62, 118)[m] + r.uniform(-10, 10)
                z = (0.12, -0.02)[m] + 0.05 * ((k + m) % 2)
                px, py = x + d / 2 * math.cos(math.radians(a)), y + d / 2 + d / 2 * math.sin(math.radians(a))
                s = 0.075 + 0.02 * ((k + m + n) % 2)
                it.post(px, z, s * 0.3, py - 0.02, s * 0.75 + 0.02, stem)
                it.lathe(px, z, s * 1.25, py + s * 0.55, s * 0.55, cap, [(0.35, 0), (1, 0.12), (0.88, 0.55), (0.5, 0.92), (0, 1)])
    return it.done(["cellar", "shed", "garden", "greenhouse", "garage"], ["shiitake", "oyster mushrooms", "fungi", "log growing", "rack", "spores", "grow your own"])


def hydro_tower() -> K:
    it = K("hydroponic_tower_vertical", "Vertical hydroponic tower with planting cups", (0.55, 0.55, 1.75), "outdoor")
    it.lathe(0, 0, 0.5, 0, 0.36, WHITE, [(0.8, 0), (0.88, 0.05), (1, 0.85), (1, 0.93), (0.92, 1), (0, 1)], finish="body")
    it.post(0, 0, 0.42, 0.36, 0.02, "#d5dadb", finish="body")
    it.post(0, 0, 0.14, 0.37, 1.22, WHITE, finish="body")
    for k in range(5):
        it.post(0, 0, 0.152, 0.6 + 0.24 * k - 0.095, 0.014, "#c8cecf")
    it.lathe(0, 0, 0.17, 1.58, 0.05, "#d5dadb", [(1, 0), (1, 0.5), (0.6, 1), (0, 1)])
    it.post(0.16, 0.12, 0.06, 0.375, 0.02, "#4b8fc0")  # filler cap
    it.ball(0.03, 0.247, 0.02, 0.27, "#41c46b", bind={"slot": "pump", "kind": "glow"})
    cols = ((LEAF2, LEAF3), ("#7c3b4a", "#a3566a"), (LEAF, LEAF2), (LEAF3, "#a9d178"))
    for n in range(5):
        for k in range(4):
            a = math.radians(90 * k + 45 * (n % 2) + 22)
            c, s = math.cos(a), math.sin(a)
            y = 0.52 + 0.24 * n
            it.rib((0.055 * c, y, 0.055 * s), (0.125 * c, y + 0.07, 0.125 * s), 0.05, WHITE, 0.066, finish="body")
            it.lathe(0.14 * c, 0.14 * s, 0.18, y + 0.058, 0.13, cols[(n + k) % 4][k % 2], [(0.25, 0), (0.7, 0.1), (1, 0.42), (0.92, 0.55), (0.62, 0.5), (0.72, 0.72), (0.5, 0.92), (0.3, 0.8), (0.16, 1), (0, 0.95)])
    it.circle_symbol()
    return it.done(["greenhouse", "conservatory", "kitchen", "balcony", "terrace", "garden"], ["aeroponic", "tower garden", "indoor farm", "lettuce", "salad", "herbs", "soilless", "vertical garden"],
                   electric=True, slots=[{"id": "pump", "kind": "power", "name": {"en": "Pump"}}])


def hydro_frame() -> K:
    it = K("hydroponic_channels_a_frame", "Hydroponic channels on an A-frame", (1.6, 1.0, 1.55), "outdoor")
    f = {"finish": "metal"}
    for sx in (-1, 1):
        for sz in (-1, 1):
            it.poly("x", bar((sz * 0.46, 0.012), (sz * 0.03, 1.5), 0.045), sx * 0.7, 0.04, STEEL, **f)
        it.box(sx * 0.7, 0, 0.035, 0.66, 0.38, 0.035, STEEL, **f)
        it.box(sx * 0.7, 0, 0.042, 0.12, 1.47, 0.04, STEEL, **f)
    it.box(0, 0, 1.4, 0.04, 1.475, 0.035, STEEL, **f)
    for n, y in enumerate((0.42, 0.8, 1.18)):
        for sz in (-1, 1):
            z = sz * (0.46 - 0.43 * (y - 0.012) / 1.488 + 0.055)
            it.box(0, z, 1.52, 0.1, y, 0.062, WHITE, finish="body")
            for k in range(4 if sz > 0 else 3):
                x = (-0.54 + 0.36 * k) if sz > 0 else (-0.42 + 0.42 * k)
                c = (LEAF2, LEAF3) if (k + n) % 3 else ("#7c3b4a", "#a3566a")
                if sz > 0:
                    lettuce(it, x, z, y + 0.06, 0.25, *c)
                else:
                    it.lathe(x, z, 0.25, y + 0.06, 0.15, c[0], [(0.25, 0), (0.7, 0.1), (1, 0.42), (0.92, 0.55), (0.62, 0.5), (0.7, 0.75), (0.4, 0.95), (0, 1)])
        # the drain from this channel down to the next one or the tank
        z, zl = 0.46 - 0.43 * (y - 0.012) / 1.488 + 0.055, 0.46 - 0.43 * (max(y - 0.38, 0.2) - 0.012) / 1.488 + 0.055
        it.rib((0.74 * (-1) ** n, (y - 0.32) if n else 0.2, zl if n else 0.2), (0.74 * (-1) ** n, y + 0.004, z), 0.024, CHARCOAL)
    it.box(0.35, 0, 0.8, 0.42, 0, 0.25, "#4c6f86", finish="accent")
    it.rbox(0.35, 0, 0.82, 0.44, 0.24, 0.03, "#3c5a6e", finish="accent")
    it.box(0.74, 0.19, 0.03, 0.05, 0.19, 0.03, CHARCOAL)
    it.box(-0.2, 0.0, 0.32, 0.03, 0.16, 0.03, CHARCOAL)
    it.box(-0.35, 0, 0.03, 0.03, 0.16, 1.32, CHARCOAL)
    it.ball(0.1, 0.212, 0.022, 0.2, "#41c46b", bind={"slot": "pump", "kind": "glow"})
    return it.done(["greenhouse", "conservatory", "garage", "garden", "plantroom"], ["nft", "nutrient film", "indoor farm", "lettuce", "salad", "soilless", "vertical garden", "growing system"],
                   electric=True, slots=[{"id": "pump", "kind": "power", "name": {"en": "Pump"}}])


def heat_mat() -> K:
    it = K("seedling_heat_mat_thermostat", "Seedling heat mat with a thermostat", (0.86, 0.34, 0.16), "outdoor")
    x0 = -0.12
    it.rbox(x0, 0, 0.56, 0.3, 0, 0.007, "#26282b", r=0.4)
    g = {"bind": {"slot": "heater", "kind": "glow"}}
    for k in range(5):  # the warm element, printed on the mat
        it.box(x0 - 0.15, -0.1 + 0.05 * k, 0.2, 0.012, 0.006, 0.003, "#e8692c", **g)
        if k < 4:
            it.box(x0 - (0.056 if k % 2 else 0.244), -0.075 + 0.05 * k, 0.012, 0.05, 0.006, 0.0028, "#e8692c", **g)
    # a half tray of seedlings that stands on the mat
    it.p("loft", x0 + 0.12, 0, 0.24, 0.24, 0.007, 0.055, "#39413d", tw=0.27, td=0.27, finish="body")
    it.box(x0 + 0.12, 0, 0.245, 0.245, 0.056, 0.01, SOIL)
    for i in range(3):
        for k in range(3):
            seedling(it, x0 + 0.04 + 0.08 * i, -0.08 + 0.08 * k, 0.062, 0.05 + 0.012 * ((i + 2 * k) % 3), 0.075, 50 * (i + k), LEAF3 if (i + k) % 2 else LEAF2)
    # the thermostat with its display, the probe in the soil and the cable to the mat
    it.p("loft", 0.33, 0.02, 0.1, 0.075, 0, 0.13, WHITE, tz=0.0, tw=0.1, td=0.03)
    it.p("loft", 0.33, 0.0455, 0.07, 0.008, 0.066, 0.045, "#1d2a22", tz=0.0265, tw=0.07, td=0.008)
    it.p("loft", 0.325, 0.0465, 0.035, 0.009, 0.08, 0.016, "#ff5a36", tz=0.0398, tw=0.035, td=0.009, **g)
    for k in range(3):
        it.box(0.305 + 0.025 * k, 0.0515, 0.015, 0.01, 0.036, 0.01, "#7b8288")
    it.poly("y", band([(0.15, -0.08), (0.2, -0.09), (0.26, -0.07), (0.3, -0.03), (0.32, 0.0)], 0.009), 0, 0.009, BLACK)
    it.poly("z", band([(0.05, 0.05), (0.052, 0.13), (0.09, 0.15), (0.17, 0.09), (0.22, 0.02), (0.3, 0.006)], 0.007), -0.02, 0.007, BLACK)
    return it.done(BENCH, ["propagation mat", "bottom heat", "germination", "heated mat", "propagator", "seeds", "temperature controller", "plug in"], mount="surface", electric=True, watts=20,
                   slots=[{"id": "heater", "kind": "power", "name": {"en": "Heater"}}])


def root_trainers() -> K:
    it = K("root_trainer_cells_open", "Root trainer cells opened to show seedlings", (0.3, 0.34, 0.3), "outdoor")
    c, rib = "#2f3b36", "#46564f"
    n, p, z0 = 4, 0.062, -0.075
    w = n * p + 0.01
    f = {"finish": "body"}
    # the back half stands up: grooves with the root balls in them; the front half is folded down flat
    it.box(0, z0 - 0.033, w, 0.008, 0, 0.15, c, **f)
    it.box(0, z0 - 0.02, w, 0.034, 0, 0.008, c, **f)
    it.box(0, 0.05, w, 0.216, 0, 0.0072, c, **f)
    it.cylx(0, z0 + 0.012, w, 0.012, 0.007, rib)  # the hinge
    for k in range(n + 1):
        x = -n * p / 2 + p * k
        it.box(x, z0 - 0.012, 0.005, 0.04, 0.004, 0.146, rib, **f)
        it.poly("x", [(z0 + 0.022, 0.005), (0.156, 0.005), (0.156, 0.03), (z0 + 0.03, 0.02)], x, 0.005, rib, **f)
    for k in range(n):
        x = -n * p / 2 + p * (k + 0.5)
        it.p("loft", x, z0 - 0.01, 0.034, 0.034, 0.008, 0.142, SOIL, tw=0.052, td=0.042)
        for j, dx in enumerate((-0.011, 0.009)):  # white roots down the front of the root ball
            pts = [(x + dx + 0.004 * (-1) ** (i + j), 0.018 + 0.024 * i) for i in range(6)]
            it.poly("z", band(pts, 0.003), z0 + 0.0095, 0.006, "#efe6d2")
        it.post(x, z0 - 0.01, 0.006, 0.148, 0.07 + 0.012 * (k % 2), STEM)
        for i in range(3):
            it.leaf(x, z0 - 0.01, 0.196 + 0.012 * (k % 2) + 0.006 * i, 40 + 120 * i + 30 * k, 0.052, 0.03, 0.013, (LEAF2, LEAF3)[(i + k) % 2], start=-0.003)
    return it.done(BENCH, ["deep cells", "sweet peas", "seed tray", "beans", "roots", "plug plants", "propagation", "book cells"], mount="surface")


# ------------------------------------------------------------------------------------------------- larger houses and tunnels

DOOR = {"id": "door", "kind": "contact", "name": {"en": "Door"}}
VENT = {"id": "vent", "kind": "contact", "name": {"en": "Roof vent"}, "domains": ["cover", "binary_sensor", "switch", "input_boolean"]}
GRAVEL, PAVING = "#b9ae98", "#c2bbab"
BODY = {"finish": "body"}


def door_leaf(it: K, cx: float, w: float, y0: float, h: float, z: float, color: str, bind: dict, side: int = 1, t: float = 0.05, solid: float = 0.0, finish: str = "body") -> None:
    """A glazed door on the front: its frame, its pane, a middle rail and a handle on its `side` (-1 left, 1 right)."""
    it.poly("z", [(cx + a, y0 + h / 2 + b) for a, b in frame_ring(w / 2, h / 2, t)], z, 0.036, color, bind=bind, finish=finish)
    it.box(cx, z, w - 2 * t + 0.01, 0.008, y0 + t, h - 2 * t, GLASS, bind=bind)
    if solid:
        it.box(cx, z, w - 2 * t + 0.004, 0.022, y0 + t - 0.002, solid, color, bind=bind, finish=finish)
    else:
        it.box(cx, z, w - 2 * t + 0.004, 0.028, y0 + 0.42 * h, 0.04, color, bind=bind, finish=finish)
    it.box(cx + side * (w / 2 - t / 2), z + 0.03, 0.022, 0.03, y0 + 0.46 * h, 0.16, STEEL, bind=bind)


def slide_doors(it: K, half: float, y0: float, h: float, z: float, color: str, amount: float) -> None:
    for sx, to in ((-1, "left"), (1, "right")):
        door_leaf(it, sx * half / 2, half - 0.004, y0, h, z, color, {"slot": "door", "kind": "slide", "to": to, "amount": amount}, -sx)


def end_glass(it: K, path: list[Pt], z: float, half: float, top: float) -> None:
    """The glass of a gable end along `path` (left foot over the top to the right foot) with a doorway in it."""
    y = path[0][1]
    it.poly("z", [*path, (half, y), (half, top), (-half, top), (-half, y)], z, 0.008, GLASS)


def bench_z(it: K, x: float, z0: float, z1: float, w: float, h: float = 0.78, color: str = TIMBER) -> None:
    """Staging that runs front to back: a top and two trestles."""
    it.box(x, (z0 + z1) / 2, w, z1 - z0, h, 0.035, color, finish="wood")
    for z in (z0 + 0.12, z1 - 0.12):
        it.poly("z", band([(x - w / 2 + 0.03, 0.0), (x - w / 2 + 0.03, h - 0.02), (x + w / 2 - 0.03, h - 0.02), (x + w / 2 - 0.03, 0.0)], 0.045), z, 0.045, color, finish="wood")


def vines(it: K, x: float, z0: float, z1: float, y: float, h: float, thick: float, seed: str, fruit: int = 0) -> None:
    """A long crop row: three leafy hedges with pointed tops behind each other, so it looks full from every side."""
    r = random.Random(seed)
    for k, (dx, hh, c) in enumerate(((0.0, 1.0, LEAF), (-thick * 0.36, 0.8, LEAF2), (thick * 0.36, 0.76, LEAF2))):
        n = 21
        top = [(z1 - (z1 - z0) * i / (n - 1), y + h * hh * ((0.99 if i % 2 else 0.8) - 0.09 * r.random())) for i in range(n)]
        it.poly("x", [(z0, y), (z1, y), *top], x + dx, thick * (0.4 if k == 0 else 0.26), c)
    for k in range(fruit):
        z = z0 + (z1 - z0) * (k + 0.5) / fruit
        it.ball(x + thick * 0.5 * (1 if k % 2 else -1), z, 0.13, y + h * (0.3 + 0.12 * (k % 3)), TOMATO)


def tree_in_pot(it: K, x: float, z: float, y: float, h: float, color: str = TERRACOTTA, fruit: str | None = None) -> None:
    pot(it, x, z, y, 0.5, 0.42, color)
    it.post(x, z, 0.045, y + 0.38, h * 0.5, "#7b6350")
    sprig(it, x, z, y + h * 0.42, h * 0.52, h * 0.6, LEAF, 3, 20, LEAF2)
    if fruit:
        for k in range(3):
            fx, fz, fy = on_blade(x, z, y + h * 0.42, h * 0.52, h * 0.6, 3, 20, k)
            it.ball(fx, fz, 0.1, fy, fruit)


def ridge_symbol(it: K, across: bool = False, bays: int = 4) -> None:
    it.symbol = [{"shape": "rect", "x": 0, "z": 0, "w": 1, "d": 1}]
    it.symbol.append({"shape": "line", "x1": -0.5, "z1": 0, "x2": 0.5, "z2": 0} if across else {"shape": "line", "x1": 0, "z1": -0.5, "x2": 0, "z2": 0.5})
    for k in range(1, bays):
        u = round(-0.5 + k / bays, 4)
        it.symbol.append({"shape": "line", "x1": u, "z1": -0.5, "x2": u, "z2": 0.5} if across else {"shape": "line", "x1": -0.5, "z1": u, "x2": 0.5, "z2": u})


def house_lean_to() -> K:
    it = K("greenhouse_lean_to_wall_3x1_5", "Lean-to greenhouse against a house wall", (3.1, 1.6, 2.5), "outdoor")
    c, brick, stone = "#7d957f", "#a5553d", "#d9d2c2"
    hw, hd, base, yf, yb, g, t = 1.5, 0.76, 0.55, 1.75, 2.42, 0.5, 0.11
    for s in (-1, 1):
        def ell(e: float, th: float, s: int = s) -> list[Pt]:
            return [(s * g, hd + e), (s * (hw + e), hd + e), (s * (hw + e), -hd), (s * (hw + e - th), -hd), (s * (hw + e - th), hd + e - th), (s * g, hd + e - th)]
        it.poly("y", ell(0, t), 0, base, brick)
        it.poly("y", ell(0.025, t + 0.05), base, 0.045, stone)
        for y in (0.17, 0.36):
            it.poly("y", ell(0.003, 0.02), y, 0.012, "#c9b8a4")
        it.poly("x", [(-hd, base + 0.04), (hd - 0.05, base + 0.04), (hd - 0.05, yf), (-hd, yb)], s * (hw - 0.05), 0.008, GLASS)
        it.box(s * (hw + g) / 2, hd - 0.05, hw - g - 0.05, 0.008, base + 0.04, yf - base - 0.04, GLASS)
        it.box(s * g, hd - 0.05, 0.06, 0.07, 0, yf, c, **BODY)
        it.box(s * (hw - 0.05), -0.02, 0.045, 0.045, base + 0.04, 1.42, c, **BODY)
    for k, x in enumerate((-hw + 0.05, -g, g, hw - 0.05)):
        path = [(hd - 0.05, base + 0.04), (hd - 0.05, yf), (-hd + 0.03, yb)] if k in (0, 3) else [(hd - 0.02, yf + 0.02), (-hd + 0.03, yb)]
        it.poly("x", band(path, 0.055), x, 0.055, c, **BODY)
    it.poly("x", bar((hd + 0.03, yf + 0.03), (-hd, yb + 0.035), 0.008), 0, 2 * hw - 0.02, GLASS)
    it.box(0, hd - 0.05, 2 * hw, 0.09, yf - 0.02, 0.065, c, **BODY)
    it.box(0, -hd + 0.03, 2 * hw, 0.06, yb - 0.06, 0.12, c, **BODY)
    vent = {"slot": "vent", "kind": "open", "hinge": "back", "amount": 32}
    m = (yf - yb) / (2 * hd)
    v = [(z, yb + m * (z + hd) + 0.062) for z in (-hd + 0.07, 0.0)]
    for x in (-0.95, 0.95):
        for dx in (-0.36, 0.36):
            it.poly("x", bar(*v, 0.035), x + dx, 0.035, c, bind=vent, **BODY)
        it.poly("x", bar(*v, 0.008), x, 0.7, GLASS, bind=vent)
        it.box(x, v[1][0], 0.755, 0.04, v[1][1] - 0.02, 0.04, c, bind=vent, **BODY)
    door_leaf(it, 0, 2 * g - 0.07, 0.03, yf - 0.06, hd - 0.03, c, {"slot": "door", "kind": "open", "hinge": "left"}, solid=0.5)
    it.box(0, -hd + 0.3, 2.6, 0.5, 0.74, 0.035, TIMBER, finish="wood")
    for x in (-1.2, 1.2):
        it.box(x, -hd + 0.3, 0.05, 0.44, 0, 0.74, TIMBER, finish="wood")
    for k, x in enumerate((-1.0, -0.4, 0.5, 1.0)):
        pot(it, x, -hd + 0.3, 0.775, 0.24, 0.2, soil=False)
        sprig(it, x, -hd + 0.3, 0.955, 0.42, 0.5, (LEAF, LEAF2)[k % 2], 2, 40 * k, LEAF3)
    it.symbol = [{"shape": "rect", "x": 0, "z": 0, "w": 1, "d": 1}, {"shape": "line", "x1": -0.5, "z1": -0.44, "x2": 0.5, "z2": -0.44}] + [{"shape": "line", "x1": u, "z1": -0.5, "x2": u, "z2": 0.5} for u in (-0.17, 0.17)]
    return it.done(BUILDING, ["glasshouse", "wall greenhouse", "conservatory", "brick base", "roof vent", "period", "growing"], slots=[DOOR, VENT], role_names={"body": "frame"})


def house_aluminium() -> K:
    it = K("greenhouse_aluminium_3x6", "Large aluminium greenhouse with double sliding doors", (3.1, 6.15, 2.6), "outdoor")
    c, hw, hd, eave, ridge = "#c3c8cb", 1.5, 3.0, 1.89, 2.55
    m = {"finish": "metal"}
    path = [(-hw, 0.1), (-hw, eave), (0, ridge), (hw, eave), (hw, 0.1)]
    it.poly("y", frame_ring(hw + 0.03, hd + 0.03, 0.07), 0, 0.11, "#8b9297", **m)
    it.poly("z", band(path, 0.008), 0, 2 * hd, GLASS)
    for k in range(9):
        it.poly("z", band(path, 0.04), -hd + 0.75 * k, 0.035, c, **m)
    it.poly("z", path, -hd, 0.008, GLASS)
    d, top = 0.62, 1.86
    end_glass(it, path, hd, d, top)
    for z in (-hd, hd):
        for x in (-1.06, -d, d, 1.06):
            it.box(x, z, 0.035, 0.036, 0.1, eave + (ridge - eave) * (1 - abs(x) / hw) - 0.12, c, **m)
        it.box(0, z, 2 * hw, 0.037, eave - 0.02, 0.04, c, **m)
    for s in (-1, 1):
        it.box(s * hw, 0, 0.045, 2 * hd, eave - 0.03, 0.07, c, **m)  # gutter
        it.box(s * hw, 0, 0.03, 2 * hd, 0.85, 0.03, c, **m)
        for n, z in enumerate((-1.5, 0.0, 1.5)):  # roof vents that stand open
            if (n + (s > 0)) % 2 == 0:
                a, b = (s * 0.03, ridge + 0.03), (s * 0.68, ridge - 0.06)
                it.poly("z", bar(a, b, 0.008), z, 0.7, GLASS)
                for dz in (-0.36, 0.36):
                    it.poly("z", bar(a, b, 0.03), z + dz, 0.03, c, **m)
                it.box(b[0], z, 0.03, 0.75, b[1] - 0.015, 0.03, c, **m)
                it.poly("z", bar((s * 0.6, ridge - 0.3), (s * 0.6, ridge - 0.05), 0.014), z, 0.014, STEEL)
    it.box(0, 0, 0.06, 2 * hd + 0.03, ridge - 0.02, 0.05, c, **m)
    it.box(0, hd + 0.045, 2.55, 0.05, top + 0.015, 0.05, c, **m)  # the doors' top rail
    slide_doors(it, d, 0.11, top - 0.08, hd + 0.045, c, 0.19)
    it.box(0, 0, 0.9, 2 * hd - 0.1, 0, 0.025, PAVING)
    ridge_symbol(it, bays=8)
    return it.done(BUILDING, ["glasshouse", "10 x 20 ft", "big greenhouse", "freestanding", "allotment", "empty", "roof vents", "growing"], slots=[DOOR], role_names={"metal": "frame"})


def cross_house(it: K, c: str, hw: float, zb: float, zf: float, base: float, eave: float, roof: list[Pt], xs: tuple[float, ...], pw: float, pz: float, pe: float, pr: float, back: float, t: float, wall: str, cap: str | None) -> None:
    """A glasshouse whose ridge runs across, with a gabled porch in the middle of its front.

    `roof` is the line of the roof between the back and the front eaves as (z, y); the porch is 2 `pw` wide, comes out to
    `pz` and has its eaves at `pe` and its ridge at `pr`, which runs back to `back` into the main roof.
    """
    y0 = base + (0.045 if cap else 0)
    line = [(zb, y0), (zb, eave), *roof, (zf, eave), (zf, y0)]
    zm, hd = (zb + zf) / 2, (zf - zb) / 2
    e = 0.06

    def low(o: float, th: float) -> list[Pt]:
        return [(u, v + zm) for u, v in cee(hw + o, hd + o, th, pw)]

    it.poly("y", low(e, 0.12), 0, base, wall)
    for s in (-1, 1):
        it.box(s * pw, (zf + pz) / 2 + 0.05, 0.12, pz - zf, 0, base, wall)
        it.box(s * (pw - 0.12 + 0.03), pz + 0.0, 0.24, 0.12, 0, base - 0.003, wall)
    if cap:
        it.poly("y", low(e + 0.02, 0.16), base, 0.045, cap)
        for s in (-1, 1):
            it.box(s * pw, (zf + pz) / 2 + 0.06, 0.16, pz - zf - 0.02, base + 0.001, 0.045, cap)
    for s in (-1, 1):
        it.poly("x", band(line, 0.008), s * (hw + pw) / 2, hw - pw, GLASS)
        it.poly("x", line, s * hw, 0.008, GLASS)
        it.box(s * pw, (zf + pz) / 2, 0.008, pz - zf, y0, pe - y0, GLASS)
        it.poly("z", bar((s * pw * 1.05, pe - 0.03), (0, pr), 0.008), (back + pz) / 2, pz - back, GLASS)
    it.poly("x", band(line[:-1], 0.008), 0, 2 * pw, GLASS)
    for x in xs:
        it.poly("x", band(line if abs(x) >= pw - 0.01 else line[:-1], t), x, t, c, **BODY)
    ph = [(-pw, y0), (-pw, pe), (0, pr), (pw, pe), (pw, y0)]
    for z in (zf + 0.02, pz):
        it.poly("z", band(ph, t * 1.1), z, t, c, **BODY)
    d = 0.5
    end_glass(it, ph, pz, d, pe - 0.02)
    it.box(0, pz, 2 * pw, t * 1.05, pe - 0.04, 0.07, c, **BODY)
    for s in (-1, 1):
        it.box(s * d, pz, 0.06, t * 1.1, 0, pe - 0.03, c, **BODY)
        door_leaf(it, s * (d - 0.02) / 2, d - 0.035, 0.03, pe - 0.08, pz + 0.045, c, {"slot": "door", "kind": "open", "hinge": "left" if s < 0 else "right"}, -s, solid=0.45)
    rz, ry = roof[0] if len(roof) == 1 else roof[-1]
    run = (zf - rz) / (ry - eave)  # how far the main roof goes back for each metre up
    back = zf - run * (pr + 0.02 - eave)
    it.box(0, (back + pz) / 2 + 0.02, 0.06, pz - back + 0.01, pr - 0.02, 0.06, c, **BODY)
    for s in (-1, 1):  # the valleys where the porch roof meets the main roof
        it.rib((0, pr + 0.015, back + 0.02), (s * pw, pe + 0.015, zf - run * (pe - eave) + 0.02), t * 1.1, c, **BODY)
    for z in (zb, zf):
        if z == zb:
            it.box(0, z, 2 * hw + 0.05, 0.1, eave - 0.03, 0.08, c, **BODY)
        else:
            for s in (-1, 1):
                it.box(s * (hw + pw) / 2, z, hw - pw + 0.05, 0.1, eave - 0.03, 0.08, c, **BODY)
    it.symbol = [
        {"shape": "rect", "x": 0, "z": round(zm / it.D, 4), "w": round(2 * hw / it.W, 4), "d": round((zf - zb) / it.D, 4)},
        {"shape": "rect", "x": 0, "z": round((zf + pz) / 2 / it.D, 4), "w": round(2 * pw / it.W, 4), "d": round((pz - zf) / it.D, 4)},
        {"shape": "line", "x1": -0.5, "z1": round(zm / it.D, 4), "x2": 0.5, "z2": round(zm / it.D, 4)},
        {"shape": "line", "x1": 0, "z1": round(back / it.D, 4), "x2": 0, "z2": 0.5},
    ]


def house_lantern() -> K:
    it = K("greenhouse_victorian_lantern_6x4", "Large Victorian greenhouse with a lantern roof and a porch", (6.2, 4.3, 3.95), "outdoor")
    c = CREAM
    zm, q = -0.5, 0.42
    roof = [(zm - q, 2.85), (zm - q, 3.2), (zm, 3.55), (zm + q, 3.2), (zm + q, 2.85)]
    cross_house(it, c, 3.0, -2.0, 1.0, 0.55, 1.95, roof, (-3.0, -2.25, -1.5, -0.75, 0.75, 1.5, 2.25, 3.0), 0.75, 2.05, 2.05, 2.6, 0.17, 0.055, "#a5553d", "#d9d2c2")
    for s in (-1, 1):
        for y in (2.84, 3.18):
            it.box(0, zm + s * q, 6.04, 0.075, y, 0.06, c, **BODY)
    n = 11
    it.poly("z", [(-2.9, 3.56), (2.9, 3.56)] + [(2.9 - 5.8 * k / (2 * n - 2), 3.75 if k % 2 == 0 else 3.63) for k in range(2 * n - 1)], zm, 0.025, c, **BODY)
    for x, z, y in ((-2.98, zm, 3.55), (2.98, zm, 3.55), (0, 2.05, 2.62)):
        it.lathe(x, z, 0.13, y, 0.4, c, [(0.6, 0), (0.35, 0.2), (1, 0.42), (0.9, 0.55), (0.3, 0.68), (0.2, 0.85), (0, 1)], **BODY)
    it.box(0, 0, 1.2, 3.8, 0, 0.02, PAVING)
    return it.done(BUILDING, ["glasshouse", "orangery", "conservatory", "period", "estate", "brick base", "finials", "cresting", "double doors"], slots=[DOOR], role_names={"body": "frame"})


def house_t() -> K:
    it = K("greenhouse_t_shaped_4x4", "T-shaped greenhouse with a porch", (4.2, 4.2, 2.8), "outdoor")
    c = "#3d5b4b"
    cross_house(it, c, 2.0, -2.0, 0.3, 0.3, 1.8, [(-0.85, 2.65)], (-2.0, -1.4, -0.85, 0.85, 1.4, 2.0), 0.85, 1.98, 1.8, 2.38, -0.56, 0.05, "#5c7a68", None)
    it.box(0, -0.85, 4.05, 0.07, 2.63, 0.06, c, **BODY)
    it.box(0, 0, 1.0, 3.7, 0, 0.02, GRAVEL)
    for s in (-1, 1):  # beds on both sides of the path
        it.box(s * 1.24, -0.85, 1.3, 1.9, 0, 0.12, SOIL)
    r = random.Random("tee")
    for s in (-1, 1):
        sprig(it, s * 1.3, -1.35, 0.11, 0.8, 1.2 + 0.2 * r.random(), LEAF, 2, 20 * s, LEAF2)
        sprig(it, s * 1.3, -0.45, 0.11, 0.7, 0.8, LEAF2, 2, 60 * s, LEAF3)
    return it.done(BUILDING, ["glasshouse", "porch greenhouse", "cross shaped", "potting porch", "double doors", "garden building", "growing"], slots=[DOOR], role_names={"body": "frame"})


def orangery() -> K:
    it = K("orangery_5x4", "Orangery with arched windows and a glass roof lantern", (5.2, 4.2, 3.95), "outdoor")
    c, brick, stone = "#efece2", "#a5553d", "#d2cab8"
    hw, hd, top, spring = 2.45, 1.95, 2.7, 2.05
    f = {"finish": "white"}
    it.poly("y", cee(hw, hd, 0.25, 0.75), 0, 0.5, brick)
    it.poly("y", cee(hw + 0.03, hd + 0.03, 0.31, 0.75), 0.5, 0.05, stone)
    it.poly("y", cee(hw - 0.1, hd - 0.1, 0.01, 0.75), 0.54, top - 0.54, GLASS)
    it.poly("y", cee(hw - 0.08, hd - 0.08, 0.05, 0.76), 1.25, 0.045, c, **f)  # transoms
    it.box(0, -hd + 0.1, 2 * hw - 0.1, 0.22, 0.54, top - 0.55, c, **f)  # plain wall at the back
    for s in (-1, 1):
        it.box(s * 2.325, hd - 0.125, 0.252, 0.252, 0.54, top - 0.54, c, **f)
        it.box(s * 0.8625, hd - 0.12, 0.225, 0.24, 0, top - 0.002, c, **f)
        for z in (-0.565, 0.565):
            it.box(s * (hw - 0.12), z, 0.24, 0.17, 0.54, top - 0.542, c, **f)
        it.poly("z", [(s * 1.587 - 0.62, top), (s * 1.587 + 0.62, top)] + curve(s * 1.587, spring, 0.62, 0.5, 0, 180, 11), hd - 0.12, 0.22, c, **f)
        it.box(s * 1.587, hd - 0.1, 0.045, 0.05, 0.54, top - 0.6, c, **f)
        for z, e in ((-1.175, 0.53), (0, 0.49), (1.175, 0.53)):
            it.poly("x", [(z - e, top), (z + e, top)] + curve(z, spring, e, 0.5, 0, 180, 11), s * (hw - 0.12), 0.22, c, **f)
            it.box(s * (hw - 0.1), z, 0.05, 0.045, 0.54, top - 0.6, c, **f)
        door_leaf(it, s * 0.372, 0.74, 0.03, spring - 0.03, hd - 0.06, c, {"slot": "door", "kind": "open", "hinge": "left" if s < 0 else "right"}, -s, t=0.075, solid=0.45, finish="white")
    it.poly("z", [(-0.76, top), (0.76, top)] + curve(0, spring + 0.03, 0.76, 0.5, 0, 180, 11), hd - 0.12, 0.22, c, **f)
    it.poly("z", curve(0, spring + 0.02, 0.74, 0.51, 0, 180, 11), hd - 0.12, 0.01, GLASS)
    # the flat roof with its cornice, and the lantern in its middle
    ow, od, iw, id_ = hw + 0.1, hd + 0.1, 1.5, 1.0

    def ring(a: float, b: float, e: float, g: float) -> list[Pt]:
        return [(-a, -b), (a, -b), (a, b), (-a, b), (-a, -b), (-e, -g), (-e, g), (e, g), (e, -g), (-e, -g)]

    it.poly("y", ring(ow, od, iw, id_), top, 0.17, c, **f)
    it.poly("y", ring(ow + 0.05, od + 0.05, iw, id_), top + 0.16, 0.05, "#8c9094")
    it.poly("y", ring(iw + 0.08, id_ + 0.08, iw, id_), top + 0.2, 0.26, c, **f)
    y0, y1 = top + 0.45, top + 1.0
    it.p("loft", 0, 0, 2 * iw + 0.08, 2 * id_ + 0.08, y0, y1 - y0, GLASS, tw=1.4, td=0.02)
    for sx in (-1, 1):
        for sz in (-1, 1):
            it.rib((sx * (iw + 0.04), y0, sz * (id_ + 0.04)), (sx * 0.7, y1, 0), 0.06, c, **f)
    for x in (-0.35, 0.35):
        it.poly("x", band([(-id_ - 0.04, y0), (0, y1 + 0.01), (id_ + 0.04, y0)], 0.045), x, 0.045, c, **f)
    it.box(0, 0, 1.46, 0.07, y1 - 0.01, 0.06, c, **f)
    for x in (-0.7, 0.7):
        it.lathe(x, 0, 0.1, y1 + 0.04, 0.2, c, [(0.6, 0), (1, 0.4), (0.3, 0.65), (0, 1)], **f)
    it.symbol = [{"shape": "rect", "x": 0, "z": 0, "w": 1, "d": 1}, {"shape": "rect", "x": 0, "z": 0, "w": 0.6, "d": 0.5}] + [{"shape": "line", "x1": sx * 0.3, "z1": sz * 0.25, "x2": sx * 0.13, "z2": 0} for sx in (-1, 1) for sz in (-1, 1)]
    return it.done([*BUILDING, "conservatory"], ["greenhouse", "garden room", "conservatory", "citrus", "georgian", "brick", "roof lantern", "double doors"], slots=[DOOR], role_names={"white": "main"})


def dome() -> K:
    it = K("greenhouse_geodesic_dome_4m", "Geodesic dome greenhouse, 4 m", (4.2, 4.2, 2.35), "outdoor")
    c, b = "#b9834f", 0.18
    w = {"finish": "wood"}
    levels = ((2.0, b, 10, 0.0), (1.72, b + 1.03, 10, 18.0), (1.06, b + 1.72, 5, 18.0))
    nodes = [[(r * math.cos(math.radians(o + 360 * k / n)), y, r * math.sin(math.radians(o + 360 * k / n))) for k in range(n)] for r, y, n, o in levels]
    it.poly("y", [(1.05 * x, 1.05 * z) for x, _, z in nodes[0]], 0, 0.03, GRAVEL)

    def rim(ns: list, e: float) -> list[Pt]:
        o = [(x * (1 + e), z * (1 + e)) for x, _, z in [*ns, ns[0]]]
        return o + [(x * (1 - e), z * (1 - e)) for x, _, z in [ns[0], *ns[::-1]]]

    it.poly("y", rim(nodes[0], 0.022), 0, b, TIMBER_DARK, **w)
    it.poly("y", rim(nodes[1], 0.014), levels[1][1] - 0.025, 0.05, c, **w)
    it.poly("y", rim(nodes[2], 0.022), levels[2][1] - 0.022, 0.045, c, **w)
    # the skin, just inside the struts
    pr = [(0.945, 0.0), (0.88, 0.35), (0.815, 0.505), (0.66, 0.7), (0.5, 0.845), (0.25, 0.945), (0, 0.985)]
    it.lathe(0, 0, 4.0, b * 0.5, 2.0 + b * 0.5, GLASS, pr)
    top = (0.0, b + 2.0, 0.0)
    for k in range(10):
        for j in (k, (k + 1) % 10):  # up from the ring on the ground, open at the doorway
            if not (k == 2 and j == 2) and not (k == 2 and j == 3):
                it.rib(nodes[0][j], nodes[1][k], 0.05, c, **w)
    for k in range(5):
        for j in (-1, 0, 1):
            it.rib(nodes[1][(2 * k + j) % 10], nodes[2][k], 0.05, c, **w)
        it.rib(nodes[2][k], top, 0.05, c, **w)
    it.lathe(0, 0, 0.3, b + 1.97, 0.07, TIMBER_DARK, [(1, 0), (1, 0.4), (0, 1)], **w)
    # the doorway stands out of the dome
    it.poly("z", band([(-0.46, 0.0), (-0.46, 1.86), (0.46, 1.86), (0.46, 0.0)], 0.07), 1.98, 0.09, c, **w)
    it.poly("y", [(-0.5, 1.0), (0.5, 1.0), (0.5, 2.06), (-0.5, 2.06)], 1.885, 0.03, c, **w)
    for s in (-1, 1):
        it.poly("x", [(1.95, 0.1), (1.95, 1.88), (1.05, 1.88), (1.6, 1.2), (1.85, 0.2)], s * 0.46, 0.008, GLASS)
    door_leaf(it, 0, 0.83, 0.04, 1.77, 2.0, c, {"slot": "door", "kind": "open", "hinge": "left"}, finish="wood")
    for s in (-1, 1):
        it.poly("y", [(s * 0.6, -1.2), (s * 1.3, -0.9), (s * 1.5, 0.2), (s * 1.2, 0.9), (s * 0.6, 0.7)], 0.02, 0.2, "#70492e")
        sprig(it, s * 0.95, -0.35, 0.21, 0.8, 1.15, LEAF, 2, 40 * s, LEAF2)
    it.symbol = [{"shape": "line", "x1": round(nodes[0][k][0] / 4.2, 4), "z1": round(nodes[0][k][2] / 4.2, 4), "x2": round(nodes[0][(k + 1) % 10][0] / 4.2, 4), "z2": round(nodes[0][(k + 1) % 10][2] / 4.2, 4)} for k in range(10)]
    it.symbol += [{"shape": "line", "x1": 0, "z1": 0, "x2": round(nodes[0][2 * k][0] / 4.2, 4), "z2": round(nodes[0][2 * k][2] / 4.2, 4)} for k in range(5)]
    return it.done(BUILDING, ["glasshouse", "biodome", "igloo", "bubble", "triangles", "garden dome", "growing dome"], slots=[DOOR])


def house_dutch() -> K:
    it = K("greenhouse_dutch_light_3x4", "Dutch light greenhouse with sloping sides", (3.3, 4.2, 2.5), "outdoor")
    c = "#e6e1d2"
    hw, ew, hd, eave, ridge = 1.55, 1.2, 2.0, 1.65, 2.35
    path = [(-hw, 0.08), (-ew, eave), (0, ridge), (ew, eave), (hw, 0.08)]
    it.poly("y", frame_ring(hw + 0.05, hd + 0.04, 0.1), 0, 0.09, TIMBER_DARK)
    it.poly("z", band(path, 0.008), 0, 2 * hd, GLASS)
    for k in range(6):
        it.poly("z", band(path, 0.055), -hd + 0.8 * k, 0.055, c, **BODY)
    it.poly("z", path, -hd, 0.008, GLASS)
    d, top = 0.45, 1.8
    end_glass(it, path, hd, d, top)
    for z in (-hd, hd):
        if z < 0:
            it.box(0, z, 2 * ew, 0.05, eave - 0.02, 0.05, c, **BODY)
        for s in (-1, 1):
            if z > 0:
                it.box(s * (ew + d) / 2, z, ew - d, 0.05, eave - 0.02, 0.05, c, **BODY)
            it.poly("z", bar((s * 1.02, 0.08), (s * 0.82, 1.82), 0.045), z, 0.045, c, **BODY)
            if z > 0:
                it.box(s * d, z, 0.055, 0.058, 0.0, 2.05, c, **BODY)
    it.box(0, hd, 2 * d, 0.056, top, 0.06, c, **BODY)
    for s in (-1, 1):
        it.box(s * ew, 0, 0.07, 2 * hd + 0.05, eave - 0.03, 0.07, c, **BODY)
        a, b2 = (s * 0.03, ridge + 0.04), (s * 0.62, ridge - 0.03)
        z = 0.8 * s
        it.poly("z", bar(a, b2, 0.008), z, 0.72, GLASS)  # a light propped open near the ridge
        for dz in (-0.36, 0.36):
            it.poly("z", bar(a, b2, 0.04), z + dz, 0.04, c, **BODY)
        it.box(b2[0], z, 0.04, 0.76, b2[1] - 0.02, 0.04, c, **BODY)
        it.poly("z", bar((s * 0.52, ridge - 0.31), (s * 0.55, ridge - 0.03), 0.02), z, 0.02, TIMBER_DARK)
    it.box(0, 0, 0.07, 2 * hd + 0.06, ridge - 0.01, 0.06, c, **BODY)
    door_leaf(it, 0, 2 * d - 0.07, 0.03, top - 0.05, hd + 0.03, c, {"slot": "door", "kind": "open", "hinge": "left"}, solid=0.4)
    it.box(0, 0.02, 0.7, 2 * hd - 0.1, 0, 0.03, GRAVEL)
    for s in (-1, 1):  # crops in the ground on both sides
        it.box(s * 0.92, 0, 1.08, 2 * hd - 0.12, 0, 0.07, SOIL)
        for k in range(3):
            lettuce(it, s * 0.95, 1.5 - 0.62 * k, 0.065, 0.5, *((LEAF2, LEAF3) if (k + (s > 0)) % 2 else ("#7c3b4a", "#a3566a")))
    vines(it, -0.95, -1.85, -0.35, 0.06, 1.3, 0.5, "dutch")
    ridge_symbol(it, bays=5)
    return it.done(BUILDING, ["glasshouse", "slanted sides", "traditional", "timber", "market garden", "lettuce", "allotment"], slots=[DOOR], role_names={"body": "frame"})


def house_modern() -> K:
    it = K("glasshouse_modern_black_4x3", "Modern black-framed glasshouse with a sloping roof", (4.2, 3.3, 2.85), "outdoor")
    c, hw, hd, yf, yb = "#202326", 2.0, 1.5, 2.72, 2.25
    it.box(0, 0, 4.2, 3.2, 0, 0.09, "#a7a39a")  # the slab it stands on
    y0 = 0.09
    line = [(-hd, y0), (-hd, yb), (hd, yf), (hd, y0)]
    for x in (-hw, -1.0, 0.0, 1.0, hw):
        it.poly("x", band(line if abs(x) > 0.5 else line[:3], 0.055), x, 0.045, c, **BODY)
    for s in (-1, 1):
        it.poly("x", line, s * hw, 0.008, GLASS)
        for z in (-0.5, 0.5):
            it.box(s * hw, z, 0.035, 0.035, y0, yb + (yf - yb) * (z + hd) / (2 * hd) - y0, c, **BODY)
        it.box(s * hw, 0, 0.034, 2 * hd, y0, 0.05, c, **BODY)
        it.box(s * 1.5, hd, 1.0, 0.008, y0, yf - y0, GLASS)
    it.poly("x", bar((-hd - 0.04, yb + 0.03), (hd + 0.1, yf + 0.045), 0.012), 0, 2 * hw + 0.05, GLASS)
    it.box(0, -hd, 2 * hw, 0.008, y0, yb - y0, GLASS)
    for z, y in ((-hd, yb - 0.03), (hd, yf - 0.04), (hd, 2.24), (-hd, y0), (-hd, 1.15)):
        it.box(0, z, 2 * hw + 0.045, 0.05, y, 0.06, c, **BODY)
    it.box(0, hd, 2.0, 0.0085, 2.28, yf - 2.3, GLASS)
    slide_doors(it, 1.0, y0 + 0.02, 2.17, hd + 0.05, c, 0.21)
    it.box(0, hd + 0.05, 4.0, 0.05, 2.285, 0.035, c, **BODY)
    # a bench and tall plants in big pots
    it.box(-0.9, -1.12, 1.9, 0.5, 0.86, 0.045, CEDAR, finish="wood")
    for x in (-1.75, -0.05):
        it.box(x, -1.12, 0.045, 0.46, y0, 0.78, c, **BODY)
    for k, x in enumerate((-1.45, -0.9, -0.35)):
        pot(it, x, -1.12, 0.905, 0.24, 0.2, "#d9d4c6", soil=False)
        sprig(it, x, -1.12, 1.085, 0.42, 0.42, (LEAF2, LEAF, LEAF3)[k], 2, 50 * k)
    tree_in_pot(it, 1.35, -0.8, y0, 1.75, "#4a4e52")
    it.symbol = [{"shape": "rect", "x": 0, "z": 0, "w": 1, "d": 1}] + [{"shape": "line", "x1": u, "z1": -0.5, "x2": u, "z2": 0.5} for u in (-0.24, 0, 0.24)]
    return it.done([*BUILDING, "terrace"], ["greenhouse", "garden room", "mono pitch", "contemporary", "sliding doors", "minimalist", "steel frame"], slots=[DOOR], role_names={"body": "frame"})


def house_cedar() -> K:
    it = K("greenhouse_cedar_2_5x3_7", "Cedar greenhouse on a timber base", (2.7, 3.9, 2.65), "outdoor")
    c = "#a8663a"
    w = {"finish": "wood"}
    hw, hd, base, eave, ridge = 1.24, 1.84, 0.72, 1.7, 2.5
    for k in range(4):  # overlapped boards round the base
        it.poly("y", cee(hw + 0.035 - 0.006 * (k % 2), hd + 0.035 - 0.006 * (k % 2), 0.05, 0.45), 0.02 + 0.175 * k, 0.17, (c, "#9b5c33")[k % 2], **w)
    it.poly("y", cee(hw + 0.06, hd + 0.06, 0.13, 0.45), base, 0.04, "#8f5530", **w)
    y0 = base + 0.03
    path = [(-hw, y0), (-hw, eave), (0, ridge), (hw, eave), (hw, y0)]
    it.poly("z", band(path, 0.008), 0, 2 * hd, GLASS)
    for k in range(6):
        it.poly("z", band(path, 0.07), -hd + 2 * hd * k / 5, 0.06, c, **w)
    it.poly("z", path, -hd, 0.008, GLASS)
    end_glass(it, path, hd, 0.45, 1.86)
    for s in (-1, 1):
        it.box(s * 0.45, hd, 0.075, 0.08, 0, 2.14, c, **w)
        it.box(s * 0.85, hd, 0.05, 0.05, y0, 1.2, c, **w)
        it.box(s * 0.45, -hd, 0.05, 0.05, y0, 1.42, c, **w)
        it.box(s * hw, 0, 0.1, 2 * hd + 0.05, eave - 0.03, 0.08, c, **w)
        a, b = (s * 0.03, ridge + 0.05), (s * 0.66, ridge - 0.1)
        z = -0.74 * s
        it.poly("z", bar(a, b, 0.008), z, 0.66, GLASS)
        for dz in (-0.33, 0.33):
            it.poly("z", bar(a, b, 0.045), z + dz, 0.045, c, **w)
        it.box(b[0], z, 0.045, 0.7, b[1] - 0.022, 0.045, c, **w)
        # wide barge boards
        it.poly("z", bar((s * (hw + 0.1), eave - 0.08), (0, ridge + 0.02), 0.13), hd + 0.05, 0.025, "#8f5530", **w)
        bench_z(it, s * 0.9, -1.7, 1.3, 0.5, 0.74)
        for k in range(2):
            pot(it, s * 0.9, 0.8 - 1.2 * k, 0.775, 0.26, 0.22, soil=False)
            sprig(it, s * 0.9, 0.8 - 1.2 * k, 0.97, 0.46, 0.5, LEAF if k else LEAF2, 2, 30 + 40 * k * s)
    it.box(0, hd, 0.86, 0.075, 1.86, 0.07, c, **w)
    it.box(0, 0, 0.08, 2 * hd + 0.12, ridge, 0.06, "#8f5530", **w)
    door_leaf(it, 0, 0.81, 0.03, 1.82, hd + 0.02, c, {"slot": "door", "kind": "open", "hinge": "left"}, t=0.08, solid=0.6, finish="wood")
    ridge_symbol(it, bays=5)
    return it.done(BUILDING, ["wooden greenhouse", "timber greenhouse", "glasshouse", "red cedar", "staging", "roof vents", "garden building"], slots=[DOOR], role_names={"wood": "frame"})


def house_twin_span() -> K:
    it = K("greenhouse_twin_span_8x8", "Twin-span growing house with crop rows", (8.3, 8.3, 3.9), "outdoor")
    c = "#c9ced0"
    m = {"finish": "metal"}
    hw, hd, eave, ridge = 4.0, 4.0, 2.7, 3.7
    path = [(-hw, 0.0), (-hw, eave), (-hw / 2, ridge), (0, eave), (hw / 2, ridge), (hw, eave), (hw, 0.0)]
    it.poly("z", band(path, 0.012), 0, 2 * hd, GLASS)
    for k in range(5):
        z = -hd + 2.0 * k
        it.poly("z", band(path, 0.08), z, 0.07, c, **m)
        it.box(0, z, 0.08, 0.075, 0, eave, c, **m)
        if k in (0, 4):
            it.box(0, z, 2 * hw, 0.06, eave - 0.06, 0.07, c, **m)
    it.poly("z", path, -hd, 0.012, GLASS)
    d, top = 0.95, 2.3
    it.poly("z", [*path, (-2 + d + 4, 0.0), (-2 + d + 4, top), (-2 - d + 4, top), (-2 - d + 4, 0.0)], hd, 0.012, GLASS)
    for s in (-1, 1):
        it.box(2 + s * d, hd, 0.07, 0.075, 0, eave, c, **m)
        it.box(s * hw, 0, 0.12, 2 * hd + 0.06, eave - 0.05, 0.1, c, **m)
        it.box(s * hw, 0, 0.06, 2 * hd, 1.3, 0.05, c, **m)
        x = s * 2.0
        it.box(x, 0, 0.09, 2 * hd + 0.05, ridge - 0.02, 0.07, c, **m)
        a, b = (x + 0.04, ridge + 0.06), (x + 0.98, ridge + 0.0)  # a long vent along each ridge, open
        it.poly("z", bar(a, b, 0.012), 0, 5.8, GLASS)
        for z in (-2.9, 2.9):
            it.poly("z", bar(a, b, 0.05), z, 0.05, c, **m)
        it.box(b[0], 0, 0.05, 5.86, b[1] - 0.025, 0.05, c, **m)
    it.box(-2, hd, 0.06, 0.06, 0, ridge - 0.05, c, **m)
    it.box(0, 0, 0.3, 2 * hd + 0.04, eave - 0.03, 0.08, c, **m)  # the gutter between the spans
    it.box(2, hd + 0.07, 3.9, 0.07, top, 0.07, c, **m)
    for s, to in ((-1, "left"), (1, "right")):
        door_leaf(it, 2 + s * d / 2, d - 0.01, 0.03, top - 0.03, hd + 0.07, "#5f8f78", {"slot": "door", "kind": "slide", "to": to, "amount": 0.11}, -s, t=0.07)
    it.box(0, 0, 7.8, 7.8, 0, 0.03, "#d9d9d2")  # white ground cover
    for k, x in enumerate((-3.1, -1.1, 0.75, 3.25)):
        it.box(x, -0.3, 0.42, 6.6, 0.03, 0.12, "#efefe9")
        vines(it, x, -3.5, 2.9, 0.14, 1.9 if k != 2 else 1.7, 0.6, f"span{k}")
    ridge_symbol(it, bays=4)
    it.symbol[1] = {"shape": "line", "x1": 0, "z1": -0.5, "x2": 0, "z2": 0.5}
    it.symbol += [{"shape": "line", "x1": u, "z1": -0.5, "x2": u, "z2": 0.5} for u in (-0.25, 0.25)]
    return it.done(BUILDING, ["commercial greenhouse", "nursery", "venlo", "glasshouse", "tomatoes", "market garden", "large greenhouse", "farm"], slots=[DOOR], role_names={"metal": "frame"})


def cover(it: K, path: list[Pt], half: float, hoops: int, t: float = 0.045, skin: str = GLASS, ends: float = 0.0) -> None:
    """A tunnel's skin along `path` with its hoops, and its closed back end."""
    n = len(path)
    if skin == GLASS:
        it.poly("z", band(path, 0.01), 0, 2 * half - 0.03, GLASS)
        it.poly("z", path, -half + 0.012, 0.01, GLASS)
    assert n <= 12
    for k in range(hoops):
        it.poly("z", band(path, t), -half + 2 * half * k / (hoops - 1), t, ALU, finish="metal")


def tunnel_small() -> K:
    it = K("polytunnel_small_2x3", "Small polytunnel with a zipped door", (2.1, 3.1, 1.95), "outdoor")
    r, half, g = 0.98, 1.48, "#4f8a5b"
    path = [(-r, 0.0)] + curve(0, 0.55, r, 1.32, 180, 0, 10) + [(r, 0.0)]
    cover(it, path, half, 4, 0.032)
    d, top = 0.42, 1.55
    end_glass(it, path, half, d, top)
    for z in (-half, half):  # green taped edges
        it.poly("z", band(path, 0.05), z, 0.02, g, finish="fabric")
    it.poly("z", band([(-d, 0.0), (-d, top), (d, top), (d, 0.0)], 0.045), half + 0.012, 0.02, CREAM)  # the zip
    it.cylx(0, half + 0.07, 0.86, 0.13, top + 0.0, "#cfe0d4")  # the flap rolled up under two ties
    for x in (-0.25, 0.25):
        it.poly("x", hoop(half + 0.07, top, 0.074, 0.012), x, 0.03, g, finish="fabric")
    for s in (-1, 1):
        it.cylz(s * 0.95, 0, 2 * half, 0.028, 0.62, ALU, finish="metal")
        it.poly("y", [(s * r, -half), (s * (r + 0.06), -half), (s * (r + 0.06), half), (s * r, half)], 0, 0.035, g, finish="fabric")
        for z in (-0.95, 0.0, 0.95):  # flaps for air, rolled up
            pts = [(s * (r * math.cos(math.radians(a)) + 0.012), 0.55 + 1.332 * math.sin(math.radians(a))) for a in (8, 30)]
            it.poly("z", bar(pts[0], pts[1], 0.012), z, 0.4, "#5e6f66")
            it.cylz(pts[1][0], z, 0.44, 0.05, pts[1][1], g, finish="fabric")
        it.box(s * 0.62, -0.05, 0.5, 2.7, 0, 0.1, SOIL)
        for k in range(3):
            if s < 0:
                sprig(it, -0.6, 0.95 - 0.95 * k, 0.09, 0.5, 0.95, LEAF, 2, 40 * k, LEAF2)
            else:
                lettuce(it, 0.62, 0.95 - 0.75 * k, 0.09, 0.4)
    it.box(0, 0, 0.6, 2.8, 0, 0.02, GRAVEL)
    ridge_symbol(it, bays=3)
    return it.done(BUILDING, ["poly tunnel", "hoop house", "walk in", "pop up greenhouse", "zip", "green cover", "allotment", "vegetables"], family="polytunnel", variant={"en": "Small, 2 × 3 m"})


def tunnel_long() -> K:
    it = K("polytunnel_long_4x10", "Long polytunnel with double doors and beds", (4.15, 9.95, 2.5), "outdoor")
    r, half = 2.0, 4.85
    path = [(-r, 0.0)] + curve(0, 0.8, r, 1.6, 180, 0, 10) + [(r, 0.0)]
    cover(it, path, half, 8, 0.055)
    d, top, w = 0.85, 2.02, {"finish": "wood"}
    end_glass(it, path, half, d, top)
    for s in (-1, 1):
        it.box(s * d, half, 0.09, 0.09, 0, 2.2, TIMBER, **w)
        it.box(s * 1.45, half, 0.06, 0.06, 0, 1.85, TIMBER, **w)
        door_leaf(it, s * (d - 0.035) / 2, d - 0.055, 0.03, top - 0.05, half + 0.03, TIMBER, {"slot": "door", "kind": "open", "hinge": "left" if s < 0 else "right"}, -s, t=0.08, finish="wood")
        it.box(s * (r + 0.01), 0, 0.05, 2 * half, 0, 0.2, TIMBER, **w)
        it.cylz(s * 1.93, 0, 2 * half, 0.035, 1.1, ALU, finish="metal")
        for k in range(2):
            z = 2.35 - 4.7 * k
            it.box(s * 1.28, z, 1.2, 4.3, 0, 0.2, TIMBER_DARK, **w)
            it.box(s * 1.28, z, 1.1, 4.2, 0.1, 0.112, SOIL)
        vines(it, s * 1.4, -4.3, -0.4, 0.2, 1.25, 0.6, f"long{s}", 0)
        for k in range(4):
            lettuce(it, s * 1.2, 4.0 - 0.95 * k, 0.21, 0.62, *((LEAF2, LEAF3) if (k + (s > 0)) % 2 else ("#7c3b4a", "#a3566a")))
    it.box(0, half, 2 * d, 0.088, top, 0.08, TIMBER, **w)
    it.cylz(0, 0, 2 * half, 0.04, 2.36, ALU, finish="metal")
    it.box(0, 0, 1.2, 9.6, 0, 0.025, GRAVEL)
    ridge_symbol(it, bays=7)
    return it.done(BUILDING, ["poly tunnel", "hoop house", "raised beds", "market garden", "allotment", "tomatoes", "vegetables", "smallholding"], slots=[DOOR], family="polytunnel", variant={"en": "Long, 4 × 10 m"})


def tunnel_straight() -> K:
    it = K("polytunnel_straight_sides_6x10", "Large polytunnel with straight sides and side vents", (6.3, 9.95, 3.3), "outdoor")
    r, half, side, low = 3.0, 4.85, 1.7, 0.75
    path = [(-r, 0.0)] + curve(0, side, r, 1.45, 180, 0, 10) + [(r, 0.0)]
    for k in range(7):
        it.poly("z", band(path, 0.065), -half + 2 * half * k / 6, 0.065, ALU, finish="metal")
        if k in (0, 2, 4):
            it.box(0, -half + 2 * half * k / 6, 2 * r, 0.045, side + 0.25, 0.045, ALU, finish="metal")  # crop bars
    it.poly("z", band(path[1:-1], 0.01), 0, 2 * half - 0.03, GLASS)
    it.poly("z", path, -half + 0.012, 0.01, GLASS)
    d, top = 1.25, 2.4
    end_glass(it, path, half, d, top)
    for s in (-1, 1):
        # the side is open for air between the skirt and the rolled-up sheet, with netting behind
        it.box(s * r, 0, 0.012, 2 * half, 0, low, "#dfe5e0")
        it.box(s * (r + 0.01), 0, 0.07, 2 * half, low - 0.04, 0.07, TIMBER, finish="wood")
        it.cylz(s * (r + 0.05), 0, 2 * half + 0.1, 0.13, side - 0.05, "#e9eeec", finish="fabric")
        it.box(s * (r + 0.05), half + 0.02, 0.03, 0.03, side - 0.45, 0.42, STEEL)  # its crank
        it.cylx(s * (r + 0.05), half + 0.06, 0.12, 0.035, side - 0.45, BLACK)
        for y in (0.95, 1.15, 1.35):
            it.cylz(s * r, 0, 2 * half, 0.016, y, "#4c5b52")
        it.box(s * d, half, 0.09, 0.09, 0, 2.95, ALU, finish="metal")
        it.box(s * 2.1, half, 0.07, 0.07, 0, 2.6, ALU, finish="metal")
        door_leaf(it, s * d / 2, d - 0.01, 0.04, top - 0.05, half + 0.09, "#5f8f78", {"slot": "door", "kind": "slide", "to": "left" if s < 0 else "right", "amount": 0.19}, -s, t=0.08)
    it.box(0, half + 0.09, 5.0, 0.07, top - 0.01, 0.07, ALU, finish="metal")
    it.box(0, 0, 5.8, 9.5, 0, 0.02, "#a99f88")
    for k, x in enumerate((-2.2, 2.2)):
        it.box(x, -0.2, 0.8, 8.4, 0, 0.08, SOIL)
        vines(it, x, -4.2, 3.7, 0.07, 1.35, 0.7, f"wide{k}", 4)
    ridge_symbol(it, bays=6)
    return it.done(BUILDING, ["poly tunnel", "commercial", "hoop house", "roll up sides", "ventilation", "market garden", "farm", "large"], slots=[DOOR], family="polytunnel", variant={"en": "Straight sides, 6 × 10 m"})


def tunnel_gothic() -> K:
    it = K("polytunnel_gothic_arch_4x8", "Gothic-arch polytunnel", (4.2, 8.1, 3.1), "outdoor")
    r, half = 2.0, 3.95
    right = [(r, 0.0), (r, 0.85), (1.93, 1.35), (1.66, 1.87), (1.2, 2.34), (0.0, 2.98)]
    path = [(-x, y) for x, y in right[:-1]] + right[::-1]
    cover(it, path, half, 7, 0.055)
    d, top, w = 0.6, 2.02, {"finish": "wood"}
    end_glass(it, path, half, d, top)
    it.box(0, 0, 0.09, 2 * half + 0.06, 2.95, 0.05, ALU, finish="metal")  # ridge
    for s in (-1, 1):
        it.box(s * d, half, 0.08, 0.08, 0, 2.55, CEDAR, **w)
        it.box(s * 1.35, half, 0.06, 0.06, 0, 2.15, CEDAR, **w)
        door_leaf(it, s * (d - 0.03) / 2, d - 0.05, 0.03, top - 0.05, half + 0.03, CEDAR, {"slot": "door", "kind": "open", "hinge": "left" if s < 0 else "right"}, -s, t=0.07, solid=0.55, finish="wood")
        it.box(s * (r + 0.01), 0, 0.055, 2 * half, 0, 0.3, CEDAR, **w)
        it.cylz(s * 1.95, 0, 2 * half, 0.035, 1.15, ALU, finish="metal")
        bench_z(it, s * 1.4, -3.7, 0.0, 0.8, 0.76, CEDAR)
        for k in range(3):
            pot(it, s * 1.4, -3.2 + 1.3 * k, 0.795, 0.34, 0.28, soil=False)
            sprig(it, s * 1.4, -3.2 + 1.3 * k, 1.05, 0.62, 0.6, (LEAF, LEAF2, LEAF3)[k], 2, 35 * k)
    it.box(0, half, 2 * d, 0.078, top, 0.08, CEDAR, **w)
    # the triangular vent over the doors, propped open
    it.poly("z", [(-0.5, 2.3), (0.5, 2.3), (0.0, 2.78)], half + 0.018, 0.03, CEDAR, **w)
    it.box(0, 0, 1.4, 7.7, 0, 0.025, GRAVEL)
    ridge_symbol(it, bays=6)
    return it.done(BUILDING, ["poly tunnel", "pointed arch", "hoop house", "snow", "greenhouse", "nursery", "staging", "allotment"], slots=[DOOR], family="polytunnel", variant={"en": "Gothic arch, 4 × 8 m"})


def tunnel_mesh() -> K:
    it = K("mesh_tunnel_3x6", "Mesh tunnel with shade netting", (3.2, 6.1, 2.35), "outdoor")
    r, half, net = 1.5, 2.95, "#2f6549"
    path = [(-r, 0.0)] + curve(0, 0.95, r, 1.3, 180, 0, 10) + [(r, 0.0)]
    cover(it, path, half, 4, 0.05, net)
    out = [(x * 1.02, y * 1.015) for x, y in path]
    for k in range(14):  # the net's strands over the hoops
        it.poly("z", band(out, 0.012), -half + 0.21 + 0.425 * k, 0.045, net, finish="fabric")
    for k in range(13):  # and along the tunnel
        a = 180 * (k - 1) / 10 if 1 <= k <= 11 else 0
        x, y = (1.53 * math.cos(math.radians(a)), 0.964 + 1.32 * math.sin(math.radians(a))) if 1 <= k <= 11 else (1.53 * (1 if k == 0 else -1), 0.45)
        it.box(x, 0, 0.035, 2 * half + 0.03, y - 0.0175, 0.035, net, finish="fabric")
    d, top = 0.5, 1.95

    def height(x: float) -> float:
        return 0.95 + 1.3 * math.sqrt(1 - (x / r) ** 2)

    for x in (-1.2, -0.85, -d, d, 0.85, 1.2):
        door = abs(x) == d
        it.box(x, half, 0.06 if door else 0.035, 0.06 if door else 0.035, 0, height(x) - 0.01, TIMBER if door else net, finish="wood" if door else "fabric")
    for y in (0.35, 0.8, 1.25, 1.7):
        e = r if y < 0.95 else r * math.sqrt(1 - ((y - 0.95) / 1.3) ** 2)
        for s in (-1, 1):
            it.box(s * (e + d) / 2, half, e - d, 0.033, y, 0.035, net, finish="fabric")
    it.box(0, half, 2 * d, 0.058, top, 0.06, TIMBER, finish="wood")
    for x in (-0.85, 0.85):
        it.box(x, -0.1, 0.9, 5.4, 0, 0.12, SOIL)
    it.box(0, 0, 0.75, 5.8, 0, 0.02, GRAVEL)
    for s in (-1, 1):
        for k in range(2):
            lettuce(it, s * 0.85, 1.9 - 1.0 * k, 0.115, 0.62, *((LEAF, LEAF2) if s > 0 else (LEAF2, LEAF3)))
    ridge_symbol(it, bays=5)
    return it.done(["garden"], ["net tunnel", "shade cloth", "brassica cage", "insect mesh", "bird netting", "polytunnel", "allotment", "crop protection"], family="polytunnel", variant={"en": "Mesh, 3 × 6 m"})


def glasshouse_items() -> list[Item]:
    return [
        house_lean_to(), house_aluminium(), house_lantern(), orangery(), dome(), house_dutch(), house_t(), house_modern(), house_cedar(), house_twin_span(),
        tunnel_small(), tunnel_long(), tunnel_straight(), tunnel_gothic(), tunnel_mesh(),
    ]


def glass_items() -> list[Item]:
    return [
        polytunnel(), victorian(), octagon(), mini_zip(), fruit_cage(), fleece_tunnel(), tomato_shelter(), shade_house(), shed_greenhouse(),
        balcony_cupboard(), staging(), capillary(), sand_bed(), seed_trays(), pot_stack(),
        roof_vent(), grow_light(), circulation_fan(), tube_heater(), shade_blind(), mixing_tray(), seed_rack(), runner_tray(), bell_cloche(),
        cane_stand(), mushrooms(), hydro_tower(), hydro_frame(), heat_mat(), root_trainers(),
        *glasshouse_items(),
    ]
