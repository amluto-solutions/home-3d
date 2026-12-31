"""The models of the pack "Pools & ponds" (amluto.garden-water): our own designs, true sizes.

`water_items()` gives all of them; tools/gen_garden_packs.py writes the pack.

Pools and swimming: whole pools stand on the ground with their water inside. Things for a pool the user draws in the
app stand at its edge: the ground is y = 0, the water lies to the front (+z), and what belongs in the water is shown
above the edge only. Steps for a pool that stands on the ground lead up from the front to the pool behind them.

Ponds: water features with their water joined to spout and basin, pond equipment, and plants for the water and its edge.
"""

from __future__ import annotations

from itertools import pairwise
import math
import random

from gen_garden26 import band, bezier
from gen_outdoor_living import L, arc, bar
from pack_builder import Item

# colours
WATER, WATER_TOP = "#3f7f9a", "#5fa6c4"  # as the garden ponds of amluto.outdoor
FALL, FOAM = "#9fd6f5", "#dff1fa"  # moving water, as the pond pump's fountain
TIMBER, TIMBER2, TIMBER_DARK = "#a97c50", "#9b7047", "#6e4f33"
GREY_WOOD, GREY_WOOD2 = "#8b857b", "#7d776e"
STONE, STONE2, STONE3 = "#a19c91", "#8d8a82", "#77746d"
SAND, SAND2 = "#cbbfa6", "#b8ab91"
BASALT, BASALT2 = "#4b4f54", "#3f4347"
STEEL, STEEL_DARK = "#b8bcc2", "#6b737c"
ANTHRACITE, BLACK = "#3a3f44", "#1b1d20"
WHITE, OFFWHITE = "#f2f3f2", "#e4e6e5"
BLUE, NAVY = "#2f7fb8", "#24476b"
RED, YELLOW, ORANGE = "#c8372d", "#f0c23b", "#e8762c"
CORTEN, CORTEN2 = "#9a5230", "#7f4227"
SOIL, LINER = "#4a3626", "#2b2f2a"
LED = "#ffe2a6"
LEAF, LEAF2, LEAF3 = "#3f7d3a", "#4e9147", "#2f6b34"
STEM = "#5f8a3c"
GLASS = "glass"

GARDEN = ["garden", "terrace"]
PUMP = {"id": "pump", "kind": "level", "name": {"en": "Pump"}, "domains": ["switch", "input_boolean", "valve"]}
LIGHTS = {"id": "lights", "kind": "glow", "name": {"en": "Lights"}}
FLOW = {"slot": "pump", "kind": "level"}
GLOW = {"slot": "lights", "kind": "glow"}
TAU = 2 * math.pi


class W(L):
    """An item whose size is what its parts take up: `done` moves them to the middle and measures them."""

    fit = True

    def __init__(self, item_id: str, name: str) -> None:
        super().__init__(item_id, name, (1, 1, 1), "outdoor")
        self.marks: list[dict] = []

    def p(self, *a, **k) -> None:  # the box is not known yet: nothing to refuse
        Item.p(self, *a, **k)

    # ---- shapes
    def rib(self, x0, z0, y0, x1, z1, y1, t, color, t1=None, **kw) -> None:
        """A slanted bar from a low point to a high point."""
        t1 = t if t1 is None else t1
        self.p("loft", x0, z0, t, t, y0, y1 - y0, color, tx=x1, tz=z1, tw=t1, td=t1, **kw)

    def ring(self, n, ro, ri, y, h, color, off=0.0, cx=0.0, cz=0.0, **kw) -> None:
        """A closed ring with n corners (at most 11), one part."""
        pts = [(cx + q[0], cz + q[1]) for q in arc(0, 0, ro, ri, off, off + 359.93, n)]
        self.poly("y", pts, y, h, color, **kw)

    def ngon(self, n, r, y, h, color, off=0.0, cx=0.0, cz=0.0, rz=None, **kw) -> None:
        rz = r if rz is None else rz
        pts = [(cx + r * math.cos(math.radians(off + 360 * i / n)), cz + rz * math.sin(math.radians(off + 360 * i / n))) for i in range(n)]
        self.poly("y", pts, y, h, color, **kw)

    def frame(self, w, d, t, y, h, color, cx=0.0, cz=0.0, **kw) -> None:
        """A closed rectangular frame seen from above, `t` wide, one part."""
        a, b, e = w / 2, d / 2, 0.001
        i, j = a - t, b - t
        pts = [(-a, -b), (a, -b), (a, b), (-a, b), (-a, -b + e), (-i, -j + e), (-i, j), (i, j), (i, -j), (-i, -j)]
        self.poly("y", [(cx + x, cz + z) for x, z in pts], y, h, color, **kw)

    def torus(self, cx, cz, dia, tube, y, h, color, **kw) -> None:
        """A lying ring of round section; the disc that closes it lies at half its height."""
        ro = dia / 2
        prof = []
        for k in range(9):
            a = math.radians(180 + 45 * k)
            prof.append([round((ro - tube / 2 + tube / 2 * math.cos(a)) / ro, 4), round(0.5 + 0.5 * math.sin(a), 4)])
        self.lathe(cx, cz, dia, dia, y, h, color, profile=prof, **kw)

    def disc(self, cx, cz, dia, y, h, color, dz=None, **kw) -> None:
        """A flat round plate with the same 12 corners as a lathe (a cylinder has 14)."""
        self.lathe(cx, cz, dia, dia if dz is None else dz, y, h, color, profile=[[1, 0], [1, 1], [0, 1]], **kw)

    def water(self, cx, cz, dia, y, h, dz=None) -> None:
        self.disc(cx, cz, dia, y, h, WATER, dz=dz, top=WATER_TOP)

    def blade(self, x, z, y0, a, reach, h, wide, color, tip=0.006, t=0.006, tip_t=None) -> None:
        """A leaf from (x, z, y0), leaning `reach` out in the direction a (radians), its broad side across."""
        self.p("loft", x, z, t, wide, y0, h, color, tx=x + reach, tz=z, tw=t if tip_t is None else tip_t, td=tip, rot=round(math.degrees(a) % 360, 1))

    def leaf(self, x, z, y0, a, reach, h, wide, color, bend=0.55) -> None:
        """A leaf in two pieces: broadest at the bend, then to a point."""
        r1, h1 = reach * bend * 0.8, h * bend
        self.blade(x, z, y0, a, r1, h1, wide * 0.45, color, tip=wide)
        self.blade(x + r1 * math.cos(a), z + r1 * math.sin(a), y0 + h1 - 0.0005, a, reach - r1, h - h1, wide, color)

    # ---- plan symbol, in metres
    def sym(self, shape: str, *v, fill: bool = False) -> None:
        self.marks.append({"shape": shape, "v": v, "fill": fill})

    # ---- finish
    def _extent(self) -> tuple[float, float, float, float]:
        xs: list[float] = []
        zs: list[float] = []
        for part, shape, cx, cz, w, d, _y, _h, tx, tz, tw, td in self._raw:
            r = math.radians(part.get("rot", 0))
            boxes = [(cx, cz, w, d)]
            if shape == "loft":
                boxes.append((cx if tx is None else tx, cz if tz is None else tz, w if tw is None else tw, d if td is None else td))
            for bx, bz, bw, bd in boxes:
                for sx in (-1, 1):
                    for sz in (-1, 1):
                        dx, dz = bx + sx * bw / 2 - cx, bz + sz * bd / 2 - cz
                        if r and shape in ("sphere", "lathe", "cyl"):
                            dx, dz = dx * 0.75, dz * 0.75
                        xs.append(cx + dx * math.cos(r) - dz * math.sin(r))
                        zs.append(cz + dx * math.sin(r) + dz * math.cos(r))
        return min(xs), max(xs), min(zs), max(zs)

    def done(self, tags: list[str], colours: dict[str, tuple] | None = None, sym: str | None = "rect", group="outdoor", room=None, **extra) -> W:
        """Put the item in the middle, take its size, its symbol, search words and colour rows (role: (name, colours...))."""
        x0, x1, z0, z1 = self._extent()
        mx, mz = (x0 + x1) / 2, (z0 + z1) / 2
        self._raw = [
            (r[0], r[1], r[2] - mx, r[3] - mz, *r[4:8], None if r[8] is None else r[8] - mx, None if r[9] is None else r[9] - mz, *r[10:]) for r in self._raw
        ]
        self.W, self.D, self.H = round(x1 - x0, 3), round(z1 - z0, 3), round(max(r[6] + r[7] for r in self._raw), 3)
        if sym == "circle":
            self.circle_symbol()
        elif sym == "rect":
            self.rect_symbol(False)
        s = min(self.W, self.D)
        for m in self.marks:
            v = m["v"]
            if m["shape"] == "circle":
                out = {"shape": "circle", "x": round((v[0] - mx) / self.W, 4), "z": round((v[1] - mz) / self.D, 4), "r": round(v[2] / s, 4)}
            elif m["shape"] == "rect":
                out = {"shape": "rect", "x": round((v[0] - mx) / self.W, 4), "z": round((v[1] - mz) / self.D, 4), "w": round(v[2] / self.W, 4), "d": round(v[3] / self.D, 4)}
                if m["fill"]:
                    out["fill"] = True
            else:
                out = {"shape": "line", "x1": round((v[0] - mx) / self.W, 4), "z1": round((v[1] - mz) / self.D, 4), "x2": round((v[2] - mx) / self.W, 4), "z2": round((v[3] - mz) / self.D, 4)}
            self.symbol.append({k: max(-0.5, min(0.5, v)) if isinstance(v, float) and k[0] in "xz" else v for k, v in out.items()})
        self.group = group
        self.meta = {"room": room or GARDEN, "tags": tags}
        if colours:
            names = {}
            for role, (word, *cols) in colours.items():
                names[role] = word
                for part in self.parts:
                    if part["color"] in cols:
                        part["finish"] = role
            self.meta["role_names"] = names
        self.meta.update(extra)
        return self


def rng(key: str) -> random.Random:
    return random.Random(key)


def around(n: int, r: float, off: float = 0.0):
    """n places on a circle: (angle in radians, x, z)."""
    for i in range(n):
        a = off + TAU * i / n
        yield a, r * math.cos(a), r * math.sin(a)


# ------------------------------------------------------------------------------------------------ pools and surrounds


def plunge_pool() -> W:
    it = W("plunge_pool_octagonal_timber", "Timber-clad octagonal plunge pool")
    o = 22.5
    it.ring(8, 1.21, 1.13, 0, 1.0, TIMBER_DARK, off=o)  # frame behind the boards, dark in the joints
    for k in range(6):
        it.ring(8, 1.24, 1.15, 0.03 + 0.165 * k, 0.153, TIMBER2 if k % 2 else TIMBER, off=o)
    it.ring(8, 1.128, 1.10, 0.02, 0.985, "#7fb4cc", off=o)  # liner
    it.ngon(8, 1.11, 0.02, 0.86, WATER, off=o, top=WATER_TOP)
    it.ring(8, 1.32, 1.05, 1.01, 0.045, TIMBER, off=o)  # capping board to sit on
    for a, x, z in around(8, 1.235, math.radians(o)):
        it.box(x, z, 0.075, 0.13, 0, 1.008, TIMBER_DARK, rot=round(math.degrees(a), 1))
        it.box(x * 0.963, z * 0.963, 0.24, 0.006, 1.054, 0.003, TIMBER_DARK, rot=round(math.degrees(a), 1))  # mitre joint
    zf = 1.24 * math.cos(math.radians(o))  # the flat front
    for sx in (-1, 1):  # steps up to the rim, with a handrail
        it.poly("x", [(zf + 0.02, 0), (zf + 0.92, 0), (zf + 0.92, 0.12), (zf + 0.12, 0.86), (zf + 0.02, 0.86)], sx * 0.4, 0.045, TIMBER_DARK)
        it.poly("x", arc(zf + 0.02, 1.2, 0.36, 0.322, 0, 180, 8), sx * 0.44, 0.038, STEEL)
        it.post(sx * 0.44, zf + 0.361, 0.038, 0.5, 0.705, STEEL)
        it.post(sx * 0.44, zf - 0.321, 0.038, 0.87, 0.335, STEEL)
    for k in range(4):
        it.box(0, zf + 0.79 - 0.235 * k, 0.86, 0.27, 0.19 + 0.215 * k, 0.035, TIMBER)
    it.sym("circle", 0, -0.45, 1.0)
    return it.done(["cold plunge", "plunge tub", "swimming pool", "wooden pool", "small pool", "dip pool"], {"wood": ("wood", TIMBER, TIMBER2), "metal": ("metal", STEEL)})


def paddling_pool() -> W:
    it = W("paddling_pool_inflatable_rings", "Inflatable ring paddling pool")
    for k, c in enumerate(("#2f9fd0", "#f7f7f4", "#f0c23b")):
        it.torus(0, 0, 1.6 - 0.02 * (k == 1), 0.2, 0.125 * k, 0.145, c)
    it.water(0, 0, 1.3, 0.02, 0.32)
    it.cylx(0.785, 0.12, 0.06, 0.035, 0.2, WHITE)  # valve, on the middle ring
    # sea stars on the front of the wall
    for a in (60, 90, 120):
        r = math.radians(a)
        pts = [(0.055 * (1 if i % 2 == 0 else 0.45) * math.cos(TAU * i / 10 + TAU / 4), 0.2 + 0.055 * (1 if i % 2 == 0 else 0.45) * math.sin(TAU * i / 10 + TAU / 4)) for i in range(10)]
        it.poly("z", [(0.785 * math.cos(r) + x, y) for x, y in pts], 0.782 * math.sin(r), 0.02, RED)
    # a rubber duck, a beach ball and a little boat on the water
    it.p("sphere", 0.24, 0.2, 0.2, 0.15, 0.325, 0.11, "#ffd23f")
    it.p("sphere", 0.31, 0.2, 0.1, 0.1, 0.405, 0.1, "#ffd23f")
    it.loft(0.365, 0.2, 0.05, 0.05, 0.445, 0.018, ORANGE, tw=0.035, td=0.035)
    it.p("sphere", 0.355, 0.24, 0.016, 0.012, 0.46, 0.016, BLACK)
    it.p("loft", 0.155, 0.2, 0.05, 0.06, 0.37, 0.07, "#ffd23f", tx=0.125, tz=0.2, tw=0.012, td=0.02)
    for k, c in enumerate((BLUE, WHITE, RED, WHITE, YELLOW)):  # beach ball in bands
        a0, a1 = (-90, -40, -10, 20, 50, 90)[k : k + 2]
        ang = [math.radians(a0 + (a1 - a0) * i / 2) for i in range(3)]
        lo, hi = math.sin(ang[0]), math.sin(ang[2])
        wide = max(math.cos(q) for q in ang)
        it.lathe(-0.28, -0.18, 0.3 * wide, 0.3 * wide, 0.46 + 0.15 * lo, 0.15 * (hi - lo), c, profile=[[round(math.cos(q) / wide, 4), round((math.sin(q) - lo) / (hi - lo), 4)] for q in ang])
    return it.done(["kiddie pool", "children's pool", "blow-up", "splash pool", "toddler", "rubber duck"], {"body": ("main", "#2f9fd0"), "accent": ("second", "#f0c23b")}, sym="circle", room=["garden", "terrace", "kids"])


def frame_pool() -> W:
    it = W("frame_pool_rectangular", "Rectangular tubular-frame pool with visible legs")
    w, d, h = 4.0, 2.1, 1.0
    it.frame(w, d, 0.02, 0.0, h - 0.03, "#5f8fb0")
    it.frame(w + 0.012, d + 0.012, 0.02, 0.1, 0.05, "#3f6d8c")  # printed band at the foot
    it.box(0, 0, w - 0.03, d - 0.03, 0.01, h - 0.17, WATER, top=WATER_TOP)
    t = 0.06
    X, Z = w / 2 + 0.02, d / 2 + 0.02
    for s in (-1, 1):
        it.cylx(0, s * Z, 2 * X, t, h, WHITE)
        it.cylz(s * X, 0, 2 * Z, t, h, WHITE)
        for q in (-1, 1):
            it.p("sphere", s * X, q * Z, 0.1, 0.1, h - 0.05, 0.1, STEEL_DARK)
    legs = [(x, s, 0) for s in (-1, 1) for x in (-1.75, -0.6, 0.6, 1.75)] + [(z, s, 1) for s in (-1, 1) for z in (-0.65, 0.65)]
    for u, s, side in legs:
        if side:
            it.poly("z", bar((s * (X + 0.24), 0.012), (s * (X + 0.012), h), 0.045), u, 0.045, WHITE)
            it.box(s * (X + 0.13), u, 0.3, 0.045, 0.0, 0.035, WHITE)
        else:
            it.poly("x", bar((s * (Z + 0.24), 0.012), (s * (Z + 0.012), h), 0.045), u, 0.045, WHITE)
            it.box(u, s * (Z + 0.13), 0.045, 0.3, 0.0, 0.035, WHITE)
    # the filter pump beside it, on two hoses
    px = X + 0.62
    it.post(px, 0.1, 0.26, 0.0, 0.05, ANTHRACITE)
    it.post(px, 0.1, 0.2, 0.05, 0.36, "#d5d9db")
    it.post(px, 0.1, 0.23, 0.41, 0.05, BLUE)
    it.rbox(px, -0.12, 0.17, 0.28, 0.03, 0.18, ANTHRACITE, r=0.3)
    for z, y in ((0.12, 0.3), (0.06, 0.16)):
        it.cylx((X + px) / 2 - 0.03, z, px - X, 0.045, y, "#8fa6b3")
    it.sym("rect", -0.32, 0, w - 0.3, d - 0.3)
    return it.done(["above ground pool", "swimming pool", "steel frame", "filter pump", "family pool", "metal frame"], {"fabric": ("fabric", "#5f8fb0"), "metal": ("frame", WHITE)}, electric=True)


def stock_tank_pool() -> W:
    it = W("stock_tank_pool_round", "Stock tank pool with corrugated sides")
    dia = 2.4
    ribs = [[1.0 if k % 2 else 0.972, round(k / 8, 4)] for k in range(9)]
    it.lathe(0, 0, dia, dia, 0.01, 0.285, "#a9b0b5", profile=ribs)
    upper = [[q[0], round(q[1] * 0.86, 4)] for q in ribs[:7]]  # the same ribs, the rolled rim and the inside
    it.lathe(0, 0, dia * 1.02, dia * 1.02, 0.295, 0.325, "#a9b0b5", profile=[*[[round(q[0] / 1.02, 4), q[1]] for q in upper], [0.985, 0.85], [1, 0.92], [0.98, 1], [0.94, 1], [0.93, 0.05]])
    it.water(0, 0, dia * 0.95, 0.32, 0.18)
    for a in (75, 255):  # the seams of the sheet with their bolts
        r = math.radians(a)
        it.box(dia / 2 * 0.985 * math.cos(r), dia / 2 * 0.985 * math.sin(r), 0.05, 0.05, 0.01, 0.57, "#8f979d", rot=a)
    # hoses to a small pump and filter
    px = dia / 2 + 0.4
    it.box(px, -0.05, 0.42, 0.55, 0, 0.03, STONE2)
    it.post(px, 0.05, 0.21, 0.03, 0.34, BLACK)
    it.post(px, 0.05, 0.23, 0.33, 0.05, "#4a4d52")
    it.rbox(px, -0.17, 0.16, 0.22, 0.03, 0.17, "#4a4d52", r=0.3)
    for z, y in ((0.09, 0.27), (0.01, 0.13)):
        it.cylx(dia / 2 + 0.14, z, 0.36, 0.045, y, BLACK)
        it.cylx(dia / 2 + 0.005, z, 0.03, 0.09, y, STEEL_DARK)
    # a timber step in front and a floating ring
    zf = dia / 2 + 0.2
    for sx in (-1, 1):
        it.box(sx * 0.22, zf + 0.12, 0.04, 0.5, 0.0, 0.17, TIMBER_DARK)
        it.box(sx * 0.22, zf - 0.0, 0.04, 0.24, 0.17, 0.18, TIMBER_DARK)
    for k, (z, y) in enumerate(((zf + 0.31, 0.17), (zf + 0.19, 0.17), (zf + 0.055, 0.35), (zf - 0.065, 0.35))):
        it.box(0, z, 0.56, 0.11, y, 0.03, TIMBER2 if k % 2 else TIMBER)
    it.torus(-0.35, -0.2, 0.86, 0.24, 0.45, 0.2, "#f3a6b4")
    it.water(-0.35, -0.2, 0.42, 0.52, 0.045)
    it.sym("circle", -0.3, -0.2, dia / 2 - 0.08)
    return it.done(["cowboy pool", "galvanised tank", "plunge pool", "trough pool", "round pool", "above ground pool"], {"metal": ("metal", "#a9b0b5"), "wood": ("wood", TIMBER, TIMBER2)}, electric=True)


def dog_pool() -> W:
    it = W("dog_pool_collapsible", "Collapsible dog paddling pool")
    dia, h = 1.2, 0.3
    it.lathe(0, 0, dia, dia, 0, h, BLUE, profile=[[0.985, 0], [1, 0.5], [0.985, 1], [0.94, 1], [0.94, 0.3]])
    it.lathe(0, 0, dia + 0.02, dia + 0.02, 0.1, h - 0.09, NAVY, profile=[[0.95, 0], [0.95, 0.78], [1, 0.78], [1, 1], [0.92, 1], [0.92, 0]])
    it.water(0, 0, dia * 0.945, 0.11, 0.09)
    for a, x, z in around(12, dia / 2 - 0.005, 0):  # the folds between the stiff panels
        it.box(x, z, 0.022, 0.022, 0.0, h - 0.03, NAVY, rot=round(math.degrees(a), 1))
    # paw prints on the panels at the front (a panel's middle lies at 75, 105, 45 and 135 degrees)
    for a in (75, 105, 15, 165):
        r = math.radians(a)
        R = dia / 2 * math.cos(math.radians(15)) + 0.004
        ox, oz = R * math.cos(r), R * math.sin(r)
        tx, tz = -math.sin(r), math.cos(r)
        rot = round(a - 90, 1)
        it.p("sphere", ox, oz, 0.085, 0.022, 0.085, 0.07, WHITE, rot=rot)
        for u, y in ((-0.052, 0.15), (-0.018, 0.172), (0.018, 0.172), (0.052, 0.15)):
            it.p("sphere", ox + u * tx, oz + u * tz, 0.028, 0.02, y, 0.036, WHITE, rot=rot)
    # a ball and a bone to fetch
    it.p("sphere", 0.2, 0.14, 0.11, 0.11, 0.175, 0.11, "#c6dd3c")
    it.cylx(-0.14, -0.05, 0.17, 0.04, 0.215, WHITE)
    for sx in (-1, 1):
        for sz in (-1, 1):
            it.p("sphere", -0.14 + sx * 0.09, -0.05 + sz * 0.024, 0.055, 0.05, 0.19, 0.05, WHITE)
    return it.done(["dog bath", "pet pool", "puppy", "folding pool", "pet splash", "paw print"], {"body": ("main", BLUE), "accent": ("second", NAVY)}, sym="circle")


def swim_spa() -> W:
    it = W("swim_spa_seating_bay", "Swim spa with a separate seating bay")
    w, d, h = 4.6, 2.2, 1.28
    cab, dark = "#6f665c", "#4b453e"
    it.frame(w - 0.08, d - 0.08, 0.06, 0.06, h - 0.12, dark)
    it.frame(w - 0.12, d - 0.12, 0.1, 0.0, 0.06, BLACK)
    n = 9
    for k in range(n):  # boards of the cabinet, front and ends
        it.box(-w / 2 + 0.07 + (w - 0.14) * (k + 0.5) / n, d / 2 - 0.03, (w - 0.14) / n - 0.015, 0.03, 0.08, h - 0.15, cab)
    for sx in (-1, 1):
        for k in range(4):
            it.box(sx * (w / 2 - 0.03), -d / 2 + 0.08 + (d - 0.16) * (k + 0.5) / 4, 0.03, (d - 0.16) / 4 - 0.015, 0.08, h - 0.15, cab)
    it.box(0, -d / 2 + 0.03, w - 0.14, 0.03, 0.08, h - 0.15, cab)
    it.frame(w, d, 0.2, h - 0.07, 0.07, OFFWHITE)  # the shell's rim
    it.frame(w - 0.34, d - 0.34, 0.035, 0.5, h - 0.572, WHITE)  # its inside
    xb = 0.98  # the wall between the swimming lane and the bay
    it.box(xb, 0, 0.16, d - 0.39, h - 0.4, 0.38, OFFWHITE)
    wx0, wx1 = -w / 2 + 0.19, w / 2 - 0.19
    it.box((wx0 + xb) / 2, 0, xb - wx0 - 0.15, d - 0.385, 0.4, h - 0.57, WATER, top=WATER_TOP)
    it.box((wx1 + xb) / 2, 0, wx1 - xb - 0.15, d - 0.385, 0.4, h - 0.54, WATER, top=WATER_TOP)
    # the bay: moulded backs round it with head cushions
    bx = (wx1 + xb + 0.08) / 2
    for z in (-0.62, 0.62):
        it.rbox(wx1 - 0.09, z, 0.24, 0.52, h - 0.35, 0.28, WHITE, r=0.4)
        it.rbox(wx1 - 0.21, z, 0.07, 0.3, h - 0.16, 0.12, ANTHRACITE, r=0.45)
    for s in (-1, 1):
        it.rbox(bx - 0.12, s * (d / 2 - 0.27), 0.5, 0.2, h - 0.35, 0.28, WHITE, r=0.4)
        it.rbox(bx - 0.12, s * (d / 2 - 0.375), 0.3, 0.07, h - 0.16, 0.12, ANTHRACITE, r=0.45)
    # the lane: three swim jets at the end and a grab rail
    for z in (-0.45, 0.0, 0.45):
        it.cylx(wx0 + 0.025, z, 0.06, 0.13, h - 0.145, STEEL)
        it.cylx(wx0 + 0.06, z, 0.03, 0.07, h - 0.145, BLACK)
    for s in (-1, 1):
        it.box(-0.6, s * (d / 2 - 0.225), 0.02, 0.05, h - 0.13, 0.03, STEEL)
        it.box(0.2, s * (d / 2 - 0.225), 0.02, 0.05, h - 0.13, 0.03, STEEL)
        it.cylx(-0.2, s * (d / 2 - 0.255), 0.86, 0.03, h - 0.115, STEEL)
    it.rbox(xb, d / 2 - 0.12, 0.3, 0.13, h - 0.01, 0.022, BLACK, r=0.3)  # controls
    it.box(xb, d / 2 - 0.12, 0.12, 0.06, h + 0.012, 0.002, "#7fd0ff", bind={"slot": "running", "kind": "glow"})
    # steps to the bay
    for k, (dz, y) in enumerate(((0.45, 0.0), (0.16, 0.0))):
        it.box(1.35, d / 2 + dz - 0.0, 0.9, 0.28, y, 0.27 + 0.27 * k, dark)
        it.box(1.35, d / 2 + dz + 0.0, 0.94, 0.3, y + 0.27 + 0.27 * k, 0.03, cab)
    it.sym("rect", -0.66, -0.3, 2.9, 1.8)
    it.sym("rect", 1.6, -0.3, 1.0, 1.8)
    return it.done(["exercise pool", "endless pool", "hot tub", "jacuzzi", "counter current", "hydrotherapy"], {"wood": ("panels", cab), "white": ("main", OFFWHITE, WHITE)}, electric=True,
                   slots=[{"id": "running", "kind": "power"}])


def half_wrap_deck() -> W:
    it = W("pool_deck_half_wrap", "Half-wrap pool deck with steps")
    r0, r1, y = 1.9, 2.9, 1.1  # it goes round a pool of about 3.7 m; the walk is 1 m wide
    n = 5
    b = (r1 - r0) / n
    for k in range(n):  # curved boards
        it.poly("y", arc(0, 0, r0 + b * (k + 1) - 0.006, r0 + b * k + 0.006, 0, 180, 10), y, 0.035, TIMBER2 if k % 2 else TIMBER)
    it.poly("y", arc(0, 0, r1 - 0.03, r1 - 0.07, 0, 180, 10), y - 0.16, 0.158, TIMBER_DARK)
    it.poly("y", arc(0, 0, r0 + 0.07, r0 + 0.03, 0, 180, 10), y - 0.16, 0.158, TIMBER_DARK)
    gap = 14  # half the opening for the steps, degrees
    for a in (0, 36, 90 - gap, 90 + gap, 144, 180):
        r = math.radians(a)
        c, s = math.cos(r), math.sin(r)
        off = 0.045 if a in (0, 180) else 0.0
        it.box((r1 - 0.095) * c, (r1 - 0.095) * s + off, 0.08, 0.08, 0.0, y + 0.98, TIMBER_DARK, rot=a)
        it.box((r0 + 0.1) * c, (r0 + 0.1) * s + off, 0.08, 0.08, 0.0, y - 0.002, TIMBER_DARK, rot=a)
        it.box((r0 + r1) / 2 * c, (r0 + r1) / 2 * s + off, r1 - r0 - 0.16, 0.05, y - 0.14, 0.138, TIMBER_DARK, rot=a)
    for a0, a1 in ((1, 90 - gap), (90 + gap, 179)):  # handrail and two rails, each side of the steps
        it.poly("y", arc(0, 0, r1 - 0.045, r1 - 0.145, a0, a1, 6), y + 0.98, 0.035, TIMBER)
        for q in (0.3, 0.64):
            it.poly("y", arc(0, 0, r1 - 0.08, r1 - 0.11, a0, a1, 6), y + q, 0.09, TIMBER2)
    for sx in (-1, 1):  # closed ends
        for q in (0.3, 0.64):
            it.box(sx * (r0 + r1) / 2, 0.045, r1 - r0 - 0.2, 0.028, y + q, 0.09, TIMBER2)
        it.box(sx * (r0 + 0.1), 0.045, 0.078, 0.078, y + 0.03, 0.95, TIMBER_DARK)
        it.box(sx * (r0 + r1) / 2, 0.045, r1 - r0 - 0.1, 0.095, y + 0.981, 0.033, TIMBER)
    # steps down to the lawn
    zf = r1 * math.cos(math.radians(9)) - 0.02
    half = 0.52
    for sx in (-1, 1):
        it.poly("x", [(zf - 0.06, y - 0.02), (zf - 0.06, y - 0.28), (zf + 1.08, 0), (zf + 1.32, 0), (zf + 1.32, 0.05)], sx * half, 0.05, TIMBER_DARK)
    for k in range(4):
        it.box(0, zf + 0.16 + 0.27 * k, 2 * half + 0.06, 0.27, y - 0.22 * (k + 1), 0.035, TIMBER)
    # a ladder down into the pool
    zi = r0 * math.cos(math.radians(9)) + 0.02
    for sx in (-1, 1):
        it.poly("x", arc(zi - 0.02, y + 0.5, 0.26, 0.222, 0, 180, 8), sx * 0.26, 0.038, STEEL)
        it.post(sx * 0.26, zi + 0.221, 0.038, y + 0.03, 0.475, STEEL)
        it.post(sx * 0.26, zi - 0.261, 0.038, y - 0.72, 1.225, STEEL)
    for k in range(3):
        it.box(0, zi - 0.261, 0.5, 0.08, y - 0.2 - 0.24 * k, 0.025, WHITE)
    for r in (r0, r1):
        pts = [(r * math.cos(math.radians(a)), r * math.sin(math.radians(a))) for a in range(0, 181, 20)]
        for (x0, z0), (x1, z1) in pairwise(pts):
            it.sym("line", x0, z0, x1, z1)
    for sx in (-1, 1):
        it.sym("line", sx * r0, 0, sx * r1, 0)
    it.sym("rect", 0, zf + 0.62, 1.1, 1.3)
    for k in range(3):
        it.sym("line", -0.55, zf + 0.3 + 0.27 * k, 0.55, zf + 0.3 + 0.27 * k)
    return it.done(["above ground pool", "decking", "pool surround", "raised deck", "walkway", "handrail"], {"wood": ("wood", TIMBER, TIMBER2), "accent": ("frame", TIMBER_DARK)}, sym=None, surface=True)


# ----------------------------------------------------------------------------------------------- access and equipment


def cover_roller() -> W:
    it = W("pool_cover_roller_handwheel", "Pool cover roller with a handwheel")
    half, y = 2.1, 0.62
    cover, cover2 = "#3b86b5", "#2f6f99"
    it.cylx(0, 0, 2 * half + 0.1, 0.09, y, STEEL)  # tube
    it.cylx(0, 0, 3.7, 0.36, y, cover)  # the rolled cover
    for sx in (-1, 1):
        it.cylx(sx * 1.853, 0, 0.012, 0.29, y, cover2)  # the layers seen at the ends
        it.cylx(sx * 1.86, 0, 0.012, 0.22, y, cover)
        it.cylx(sx * 1.867, 0, 0.012, 0.15, y, cover2)
        x = sx * half
        for sz in (-1, 1):  # stand
            it.poly("x", bar((sz * 0.34, 0.09), (0, y), 0.05), x, 0.05, STEEL)
            it.cylx(x, sz * 0.36, 0.05, 0.13, 0.065, BLACK)
            it.cylx(x, sz * 0.36, 0.056, 0.06, 0.065, STEEL_DARK)
        it.box(x, 0, 0.04, 0.56, 0.17, 0.04, STEEL)
        it.box(x, 0, 0.09, 0.13, y - 0.065, 0.13, ANTHRACITE)  # bearing
    for x in (-1.3, 0.0, 1.3):  # straps
        it.cylx(x, 0, 0.05, 0.372, y, WHITE)
    # the loose end hangs to the pool in front
    it.poly("x", band(bezier((0.176, y + 0.02), (0.24, 0.3), (0.46, 0.1), 7), 0.016), 0, 3.6, cover)
    it.cylx(0, 0.47, 3.64, 0.05, 0.09, WHITE)
    # handwheel
    wx = half + 0.12
    it.cylx(half + 0.07, 0, 0.14, 0.05, y, STEEL_DARK)
    it.poly("x", [(q[0], q[1] + y) for q in arc(0, 0, 0.23, 0.195, 0, 359.9, 11)], wx, 0.035, BLACK)
    for a in (30, 90, 150):
        c, s = math.cos(math.radians(a)) * 0.2, math.sin(math.radians(a)) * 0.2
        it.poly("x", bar((-c, y - s), (c, y + s), 0.028), wx, 0.02, STEEL_DARK)
    it.cylx(wx + 0.06, 0.15, 0.12, 0.035, y + 0.15, BLACK)
    return it.done(["pool cover reel", "solar cover", "bubble cover", "swimming pool", "winding", "crank"], {"fabric": ("fabric", cover, cover2), "metal": ("metal", STEEL)})


def a_frame_steps() -> W:
    it = W("pool_steps_a_frame", "Above-ground A-frame pool steps")
    y, half = 1.2, 0.31
    it.rbox(0, 0, 0.7, 0.4, y - 0.05, 0.05, OFFWHITE, r=0.3)  # platform over the pool's wall
    for sz in (-1, 1):
        for sx in (-1, 1):
            it.poly("x", bar((sz * 0.72, 0.02), (sz * 0.16, y - 0.04), 0.07), sx * half, 0.05, OFFWHITE)  # string
            it.box(sx * half, sz * 0.72, 0.09, 0.16, 0.0, 0.035, ANTHRACITE)  # foot
        for k in range(4):
            f = (k + 0.85) / 4.9
            it.box(0, sz * (0.72 - 0.56 * f) + sz * 0.03, 2 * half - 0.05, 0.17, y * f - 0.02, 0.04, BLUE)
            it.box(0, sz * (0.72 - 0.56 * f) + sz * 0.03, 2 * half - 0.12, 0.1, y * f + 0.02, 0.004, "#79b4d8")  # grip
    it.box(0, 0, 0.56, 0.28, y, 0.004, BLUE)
    for sx in (-1, 1):  # handrails, arched over the platform
        x = sx * (half + 0.045)
        it.poly("x", arc(0, y + 0.32, 0.33, 0.292, 0, 180, 10), x, 0.038, STEEL)
        for sz in (-1, 1):
            it.poly("x", bar((sz * 0.47, 0.62), (sz * 0.311, y + 0.325), 0.038), x, 0.038, STEEL)
        it.cylx(sx * (half + 0.012), 0.47, 0.09, 0.045, 0.62, STEEL_DARK)
        it.cylx(sx * (half + 0.012), -0.47, 0.09, 0.045, 0.62, STEEL_DARK)
    it.sym("line", -0.35, 0, 0.35, 0)
    for z in (-0.6, -0.4, -0.2, 0.2, 0.4, 0.6):
        it.sym("line", -0.3, z, 0.3, z)
    return it.done(["pool ladder", "swimming pool", "step ladder", "handrail", "entry", "double sided"], {"accent": ("second", BLUE), "body": ("main", OFFWHITE)})


def fan_steps() -> W:
    it = W("pool_steps_curved_fan", "Curved fan steps for an above-ground pool")
    n, rise = 5, 0.23
    side, tread = "#cfd3d3", "#8f979c"
    zb = -0.6
    for k in range(n):
        r = 1.45 - 0.245 * k
        y = rise * k
        out = [(r * math.cos(math.radians(15 * i)), zb + r * math.sin(math.radians(15 * i))) for i in range(13)]
        it.poly("y", out, y, rise - 0.03, side)
        big = [((r + 0.025) * math.cos(math.radians(15 * i)), zb + (r + 0.025) * math.sin(math.radians(15 * i))) for i in range(13)]
        it.poly("y", big, y + rise - 0.03, 0.03, OFFWHITE)
        it.poly("y", arc(0, zb, r - 0.03, r - 0.19, 4, 176, 10), y + rise, 0.004, tread)  # anti-slip band
    top = n * rise
    for sx in (-1, 1):  # handrails down both sides
        pts = [(zb + 0.12, top + 0.86), (zb + 0.32, top + 0.84), (zb + 0.95, 0.98)]
        x = sx * 0.4
        it.post(x, zb + 0.14, 0.04, top, 0.86, STEEL)
        it.post(x, zb + 0.95, 0.04, 2 * rise, 0.98 - 2 * rise + 0.02, STEEL)
        it.poly("x", band(pts, 0.04), x, 0.04, STEEL)
        for z, y in ((zb + 0.14, top), (zb + 0.95, 2 * rise)):
            it.post(x, z, 0.1, y, 0.015, STEEL_DARK)
    it.symbol = []
    for k in range(n):
        r = 1.45 - 0.245 * k
        p = [(r * math.cos(math.radians(30 * i)), zb + r * math.sin(math.radians(30 * i))) for i in range(7)]
        for (x0, z0), (x1, z1) in pairwise(p):
            it.sym("line", x0, z0, x1, z1)
    it.sym("line", -1.45, zb, 1.45, zb)
    return it.done(["pool stairs", "wedding cake steps", "swimming pool", "pool entry", "semicircular", "handrail"], {"body": ("main", side, OFFWHITE), "accent": ("second", tread)}, sym=None)


def pool_lift() -> W:
    it = W("pool_access_lift_seat", "Pool access lift with swing seat")
    it.rbox(0, -0.62, 0.62, 0.66, 0.0, 0.05, STEEL_DARK, r=0.3)  # base, on the deck
    for x in (-0.24, 0.24):
        for z in (-0.88, -0.38):
            it.post(x, z, 0.05, 0.05, 0.02, STEEL)
    it.rbox(0, -0.68, 0.2, 0.2, 0.04, 1.02, WHITE, r=0.25)  # column
    it.post(0, -0.68, 0.17, 1.05, 0.12, ANTHRACITE)  # slewing head
    it.rbox(0, -0.86, 0.3, 0.17, 0.5, 0.4, ANTHRACITE, r=0.2)  # battery and control box
    it.box(0, -0.948, 0.1, 0.006, 0.78, 0.04, "#3dff8a", bind={"slot": "status", "kind": "blink"})
    arm = [(-0.74, 1.24), (-0.2, 1.46), (0.45, 1.5), (0.72, 1.42), (0.78, 1.2)]
    it.poly("x", band(arm, 0.09), 0, 0.075, WHITE)  # the boom, out over the water
    it.poly("x", bar((-0.68, 0.72), (-0.12, 1.42), 0.055), 0, 0.05, STEEL)  # actuator
    it.poly("x", bar((-0.6, 0.72), (-0.34, 1.06), 0.075), 0, 0.068, ANTHRACITE)
    it.post(0, 0.78, 0.06, 0.92, 0.3, STEEL)
    it.box(0, 0.78, 0.62, 0.05, 1.0, 0.05, WHITE)  # hanger behind the seat
    # the seat, facing the water; its back towards the mast
    seat = "#2f7fb8"
    for sx in (-1, 1):
        it.box(sx * 0.29, 0.78, 0.035, 0.05, 0.42, 0.6, WHITE)
        it.box(sx * 0.29, 0.98, 0.035, 0.42, 0.42, 0.035, WHITE)
        it.rbox(sx * 0.29, 0.99, 0.055, 0.34, 0.68, 0.05, ANTHRACITE, r=0.4)  # armrest
        it.box(sx * 0.29, 1.12, 0.03, 0.03, 0.44, 0.25, WHITE)
        it.poly("x", bar((1.17, 0.44), (1.3, 0.13), 0.032), sx * 0.17, 0.032, WHITE)
    it.rbox(0, 1.0, 0.52, 0.44, 0.44, 0.07, seat, r=0.35)
    it.rbox(0, 0.83, 0.52, 0.07, 0.5, 0.5, seat, r=0.35)
    it.rbox(0, 1.33, 0.42, 0.17, 0.1, 0.03, seat, r=0.4)  # footrest
    it.box(0, 1.0, 0.54, 0.05, 0.508, 0.008, BLACK)  # lap belt
    it.box(0, 1.0, 0.06, 0.056, 0.512, 0.01, RED)
    it.cylx(0.17, -0.7, 0.28, 0.02, 0.95, BLACK)
    it.rbox(0.31, -0.7, 0.05, 0.05, 0.86, 0.17, YELLOW, r=0.3)  # hand control
    it.sym("rect", 0, -0.62, 0.62, 0.66)
    it.sym("rect", 0, 1.0, 0.56, 0.5, fill=True)
    it.sym("line", 0, -0.6, 0, 0.8)
    return it.done(["disabled access", "pool hoist", "accessibility", "swimming pool", "wheelchair", "mobility"], {"white": ("frame", WHITE), "fabric": ("seat", seat)}, sym=None, electric=True,
                   slots=[{"id": "status", "kind": "status"}])


def counter_current() -> W:
    it = W("counter_current_jet_unit", "Counter-current swimming jet unit")
    body = "#e4e8ea"
    # over the edge: a housing on the deck, a hood that reaches out and down over the water
    hood = [(-0.42, 0.0), (-0.42, 0.5), (-0.36, 0.62), (-0.24, 0.68), (0.1, 0.68), (0.24, 0.62), (0.3, 0.5), (0.3, 0.02), (0.06, 0.02), (0.06, 0.12), (-0.02, 0.12), (-0.02, 0.0)]
    it.poly("x", hood, 0, 0.66, body)
    for sx in (-1, 1):
        it.poly("x", [(z * 0.985, y * 0.985 + 0.004) for z, y in hood], sx * 0.342, 0.03, "#5f6b75")  # side covers
    it.box(0, 0.302, 0.56, 0.01, 0.06, 0.4, "#5f6b75")  # front plate over the water
    for sx in (-1, 1):  # two swivel jets
        it.cylz(sx * 0.15, 0.32, 0.04, 0.19, 0.3, STEEL)
        it.cylz(sx * 0.15, 0.345, 0.03, 0.13, 0.3, BLACK)
        it.cylz(sx * 0.15, 0.37, 0.05, 0.075, 0.3, STEEL)
        it.cylz(sx * 0.15, 0.3965, 0.004, 0.05, 0.3, "#7fc8ea")
    it.cylz(0, 0.31, 0.02, 0.09, 0.13, STEEL)  # suction grille and light
    it.cylz(0, 0.318, 0.012, 0.065, 0.13, LED, bind=GLOW)
    for sx in (-1, 1):  # the jets, out into the pool
        it.poly("x", [(0.39, 0.32), (0.39, 0.275), (0.95, 0.012), (1.06, 0.012), (0.9, 0.14)], sx * 0.15, 0.07, FALL)
        it.p("sphere", sx * 0.15, 1.0, 0.24, 0.32, 0.0, 0.07, FOAM)
    # grab rail in front
    for sx in (-1, 1):
        it.cylz(sx * 0.25, 0.39, 0.17, 0.028, 0.455, STEEL)
        it.p("sphere", sx * 0.25, 0.475, 0.04, 0.04, 0.435, 0.04, STEEL)
    it.cylx(0, 0.475, 0.5, 0.03, 0.455, STEEL)
    # controls on top
    it.rbox(0, -0.06, 0.34, 0.18, 0.676, 0.02, BLACK, r=0.3)
    for x, c in ((-0.1, "#3dff8a"), (0.0, "#e8ecee"), (0.1, "#e8ecee")):
        it.post(x, -0.06, 0.05, 0.694, 0.01, c)
    for k in range(4):  # cooling slots at the back
        it.box(0, -0.421, 0.42, 0.008, 0.14 + 0.07 * k, 0.025, "#5f6b75")
    it.poly("y", band(bezier((0.24, -0.42), (0.26, -0.72), (0.62, -0.7), 7), 0.035), 0.0, 0.035, BLACK)  # its cable
    it.sym("line", -0.35, 0.1, 0.35, 0.1)
    return it.done(["swim jet", "endless swimming", "pool jet", "swimming trainer", "wave", "pump"], {"body": ("main", body), "accent": ("second", "#5f6b75")}, electric=True, slots=[LIGHTS])


def solar_shower() -> W:
    it = W("solar_shower_foot_rinse", "Poolside solar shower with foot rinse")
    for k in range(6):  # duckboard
        it.box(0, 0.02 + 0.125 * k, 0.78, 0.1, 0.035, 0.025, TIMBER2 if k % 2 else TIMBER)
    for sx in (-1, 1):
        it.box(sx * 0.3, 0.33, 0.06, 0.74, 0.0, 0.035, TIMBER_DARK)
    it.rbox(0, -0.17, 0.32, 0.26, 0.0, 0.03, STEEL, r=0.3)  # foot plate
    tank = "#25282c"
    it.poly("x", band([(-0.2, 0.03), (-0.2, 1.3), (-0.17, 1.75), (-0.07, 2.02), (0.09, 2.15), (0.24, 2.17)], 0.125), 0, 0.17, tank)  # the curved tank that the sun warms
    it.rbox(0, -0.2, 0.19, 0.145, 0.03, 0.05, STEEL, r=0.2)
    it.box(0, -0.2, 0.176, 0.131, 1.0, 0.03, STEEL)
    # head
    it.post(0, 0.2, 0.05, 2.06, 0.06, STEEL)
    it.lathe(0, 0.2, 0.24, 0.24, 2.02, 0.05, STEEL, profile=[[0.9, 0], [1, 0.2], [1, 0.5], [0.25, 1], [0, 1]])
    it.post(0, 0.2, 0.2, 2.014, 0.008, STEEL_DARK)
    # mixer and hand shower
    it.cylz(0, -0.11, 0.09, 0.075, 1.12, STEEL)
    it.box(0, -0.05, 0.022, 0.03, 1.105, 0.13, STEEL)
    it.cylz(0, -0.1, 0.08, 0.04, 1.28, STEEL)  # hook
    # foot rinse: a low tap over the boards
    it.cylz(0, -0.06, 0.2, 0.035, 0.42, STEEL)
    it.post(0, 0.03, 0.038, 0.32, 0.115, STEEL)
    it.post(0, 0.03, 0.055, 0.3, 0.025, STEEL_DARK)
    it.cylx(0, -0.06, 0.11, 0.024, 0.455, STEEL)  # cross handle
    it.post(0, -0.06, 0.024, 0.43, 0.035, STEEL)
    it.lathe(0, 0.03, 0.09, 0.09, 0.06, 0.245, FALL, profile=[[1, 0], [0.5, 0.35], [0.36, 1], [0, 1]])  # water on the boards
    it.disc(0, 0.03, 0.24, 0.06, 0.004, FOAM)
    it.sym("circle", 0, 0.2, 0.12)
    return it.done(["outdoor shower", "garden shower", "swimming pool", "sun-heated", "foot wash", "beach shower"], {"dark": ("main", tank), "wood": ("wood", TIMBER, TIMBER2)})


def equipment_screen() -> W:
    it = W("pool_equipment_screen", "Pool equipment screen with hinged doors")
    w, d, h = 2.0, 1.0, 1.3
    it.box(0, 0, w - 0.06, d - 0.06, 0.0, 0.05, STONE2)  # slab
    slats = 8
    for sx in (-1, 1):
        for sz in (-1, 1):
            it.box(sx * (w / 2 - 0.04), sz * (d / 2 - 0.04), 0.08, 0.08, 0.0, h, ANTHRACITE)
    step = (h - 0.12) / slats
    for k in range(slats):
        y = 0.09 + step * k
        for sx in (-1, 1):
            it.box(sx * (w / 2 - 0.03), 0, 0.022, d - 0.16, y, step - 0.045, TIMBER2 if k % 2 else TIMBER)
    it.box(0, -d / 2 + 0.03, w - 0.16, 0.022, 0.09, h - 0.14, TIMBER)
    for sx, hinge in ((-1, "left"), (1, "right")):  # the doors
        door = {"slot": "doors", "kind": "open", "hinge": hinge, "amount": 110}
        cx, dw = sx * 0.46, 0.9
        for k in range(slats):
            it.box(cx, d / 2 - 0.03, dw, 0.022, 0.09 + step * k, step - 0.045, TIMBER2 if k % 2 else TIMBER, bind=door)
        for u in (-1, 1):
            it.box(cx + u * (dw / 2 - 0.05), d / 2 - 0.05, 0.05, 0.02, 0.1, h - 0.17, ANTHRACITE, bind=door)
        it.box(sx * 0.075, d / 2 - 0.005, 0.02, 0.03, 0.62, 0.17, STEEL, bind=door)
    # inside: sand filter with its valve, pump, pipes
    it.lathe(-0.45, -0.08, 0.6, 0.6, 0.05, 1.08, "#d9dcd8", profile=[[0.6, 0], [0.75, 0.1], [1, 0.25], [1, 0.62], [0.8, 0.85], [0.4, 0.97], [0, 1]])
    it.post(-0.45, -0.08, 0.2, 1.11, 0.16, BLACK)
    it.box(-0.45, -0.08, 0.05, 0.26, 1.27, 0.03, BLACK)
    it.cylz(0.42, 0.02, 0.5, 0.24, 0.24, BLACK)
    it.post(0.42, 0.16, 0.2, 0.2, 0.32, "#7fa9bd")
    it.box(0.42, 0, 0.26, 0.42, 0.05, 0.08, ANTHRACITE)
    it.cylx(0.0, -0.08, 0.86, 0.055, 1.18, WHITE)
    it.post(0.42, -0.08, 0.055, 0.34, 0.87, WHITE)
    for sx in (-1, 1):
        it.sym("line", sx * w / 2, d / 2, sx * 0.4, d / 2 + 0.0)
    it.sym("circle", -0.45, -0.08, 0.28)
    it.sym("rect", 0.42, 0.02, 0.24, 0.5)
    return it.done(["pump house", "pool pump cover", "filter housing", "slatted", "plant screen", "pool plant"], {"wood": ("wood", TIMBER, TIMBER2), "dark": ("frame", ANTHRACITE)}, electric=True,
                   slots=[{"id": "doors", "kind": "contact", "name": {"en": "Doors"}}])


def pool_enclosure() -> W:
    it = W("pool_enclosure_retractable", "Retractable transparent pool enclosure")
    seg, n = 2.3, 3
    total = 5.7
    fr = "#c9cdd1"
    for sx in (-1, 1):
        it.box(sx * 2.45, 0, 0.34, total, 0.0, 0.03, STEEL_DARK)  # rails
    for k in range(n):
        half, top = 2.55 - 0.1 * k, 1.75 - 0.1 * k
        zc = total / 2 - seg / 2 - 1.7 * k
        out = [(half * math.cos(math.pi * i / 11), 0.03 + top * math.sin(math.pi * i / 11) ** 0.85 if 0 < i < 11 else 0.03) for i in range(12)]
        ins = [(x * (half - 0.05) / half, 0.03 + (y - 0.03) * (top - 0.05) / top) for x, y in out]
        gl = [(x * (half - 0.018) / half, 0.03 + (y - 0.03) * (top - 0.018) / top) for x, y in out]
        gi = [(x * (half - 0.03) / half, 0.03 + (y - 0.03) * (top - 0.03) / top) for x, y in out]
        for s in (-1, 0, 1):
            it.poly("z", out + ins[::-1], zc + s * (seg / 2 - 0.03), 0.06, fr)
        it.poly("z", gl + gi[::-1], zc, seg - 0.02, GLASS)
        for i in (0, 3, 8, 11):
            x, y = out[i]
            it.box(x * (half - 0.03) / half, zc, 0.05, seg - 0.02, max(0.03, y - 0.05), 0.045, fr)
        if k == 0 or k == n - 1:  # the closed ends
            z = zc + (seg / 2 - 0.03 if k == 0 else -(seg / 2 - 0.03))
            it.poly("z", gi, z, 0.012, GLASS)
            for x in (-0.45, 0.45) if k == 0 else (0.0,):
                it.box(x, z, 0.05, 0.05, 0.03, top - 0.05, fr)
            if k == 0:
                it.box(0, z, 0.9, 0.05, 0.05, 0.05, fr)
                it.box(0.41, z + 0.035, 0.03, 0.04, 0.8, 0.18, BLACK)
    for k in range(1, 3):
        it.sym("line", -2.4, total / 2 - 1.7 * k - 0.3, 2.4, total / 2 - 1.7 * k - 0.3)
    return it.done(["pool cover", "pool dome", "telescopic", "polycarbonate", "swimming pool", "sliding roof"], {"metal": ("frame", fr)})


# ------------------------------------------------------------------------------------------------ poolside accessories


def pool_fence() -> W:
    it = W("pool_safety_fence_gate", "Poolside safety fence with a self-closing gate")
    h, black = 1.25, "#2b2e32"
    xs = (-1.6, -0.5, 0.5, 1.6)
    for x in xs:
        tall = 0.24 if x == 0.5 else 0.0
        it.box(x, 0, 0.055, 0.055, 0.012, h + tall, black)
        it.box(x, 0, 0.13, 0.13, 0.0, 0.012, black)
        it.box(x, 0, 0.065, 0.065, h + tall + 0.012, 0.012, STEEL_DARK)
    for x0, x1 in ((-1.6, -0.5), (0.5, 1.6)):
        for y in (0.09, h - 0.1):
            it.box((x0 + x1) / 2, 0, x1 - x0 - 0.05, 0.03, y, 0.04, black)
        for k in range(10):
            it.box(x0 + (x1 - x0) * (k + 1) / 11, 0, 0.018, 0.018, 0.12, h - 0.2, black)
    gate = {"slot": "gate", "kind": "open", "hinge": "left", "amount": 90}
    for x in (-0.43, 0.43):
        it.box(x, 0, 0.04, 0.036, 0.1, h - 0.12, black, bind=gate)
    for y in (0.1, h - 0.06):
        it.box(0, 0, 0.82, 0.032, y, 0.04, black, bind=gate)
    for k in range(7):
        it.box(-0.43 + 0.86 * (k + 1) / 8, 0, 0.018, 0.018, 0.13, h - 0.18, black, bind=gate)
    for y in (0.26, 0.98):  # spring hinges that shut it
        it.post(-0.462, 0.012, 0.042, y, 0.12, STEEL)
    it.box(0.455, 0.036, 0.05, 0.04, h - 0.08, 0.33, STEEL_DARK)  # latch out of a child's reach
    it.post(0.455, 0.036, 0.045, h + 0.25, 0.045, RED)
    it.box(0.02, 0.022, 0.3, 0.01, 0.62, 0.3, WHITE, bind=gate)  # sign: a ring round a swimmer
    it.poly("z", [(q[0] + 0.02, q[1] + 0.77) for q in arc(0, 0, 0.125, 0.1, 0, 359.9, 11)], 0.029, 0.006, RED, bind=gate)
    it.poly("z", bar((-0.055, 0.695), (0.095, 0.845), 0.022), 0.029, 0.005, RED, bind=gate)
    it.sym("line", -1.6, 0, 1.6, 0)
    return it.done(["pool barrier", "child safety", "railing", "swimming pool", "pool guard", "latch"], {"dark": ("frame", black)}, sym="rect", slots=[{"id": "gate", "kind": "contact", "name": {"en": "Gate"}}])


def water_blade() -> W:
    it = W("water_blade_cascade", "Water-blade cascade at the pool edge")
    it.rbox(0, -0.16, 0.72, 0.36, 0.0, 0.03, STEEL_DARK, r=0.3)
    path = [(-0.2, 0.02), (-0.24, 0.35), (-0.2, 0.68), (-0.08, 0.88), (0.1, 0.93), (0.26, 0.88)]
    it.poly("x", band(path, 0.05), 0, 0.6, STEEL)  # the curved blade
    for sx in (-1, 1):
        it.poly("x", band(path, 0.075), sx * 0.307, 0.018, "#d5d9dc")
    it.box(0, 0.262, 0.54, 0.012, 0.852, 0.012, LED, bind=GLOW)
    fall = [(0.24, 0.892), (0.36, 0.82), (0.45, 0.6), (0.5, 0.3), (0.52, 0.02)]
    it.poly("x", band(fall, 0.022), 0, 0.54, FALL)  # the sheet of water
    for x, w in ((-0.19, 0.05), (-0.04, 0.03), (0.14, 0.06)):
        it.poly("x", band(fall, 0.03), x, w, FOAM)
    for k in range(5):
        it.p("sphere", -0.24 + 0.12 * k, 0.52 + 0.015 * (k % 2), 0.17, 0.2, 0.0, 0.05 + 0.012 * (k % 2), FOAM)
    for sx in (-1, 1):
        for z in (-0.29, -0.03):
            it.post(sx * 0.31, z, 0.035, 0.03, 0.012, STEEL)
    it.rect_symbol(False)
    it.sym("rect", 0, 0.05, 0.6, 0.5, fill=True)
    return it.done(["waterfall", "swan neck", "cobra", "swimming pool", "water curtain", "stainless steel"], {"metal": ("metal", STEEL, "#d5d9dc")}, sym=None, electric=True, slots=[LIGHTS])


def towel_tree() -> W:
    it = W("poolside_towel_tree", "Poolside towel tree with a weighted base")
    it.lathe(0, 0, 0.56, 0.56, 0, 0.1, "#55585c", profile=[[0.95, 0], [1, 0.25], [1, 0.6], [0.85, 0.95], [0.3, 1], [0, 1]])
    it.post(0, 0, 0.045, 0.1, 1.62, TIMBER)
    it.p("sphere", 0, 0, 0.09, 0.09, 1.7, 0.09, TIMBER_DARK)
    cloth = (("#2f7fb8", 0, 0), ("#f2efe6", 90, 1), ("#e8762c", 180, 0), ("#4fa3a0", 270, 1))
    for c, a, low in cloth:
        y = 1.52 - 0.17 * low
        r = math.radians(a)
        ax = a % 180 == 0
        s = round(math.cos(r) + math.sin(r))
        L_ = 0.44
        (it.cylx if ax else it.cylz)(s * L_ / 2 if ax else 0, 0 if ax else s * L_ / 2, L_, 0.03, y, TIMBER)
        it.p("sphere", s * L_ if ax else 0, 0 if ax else s * L_, 0.045, 0.045, y - 0.0225, 0.045, TIMBER_DARK)
        # a towel folded over the arm, its two halves of unequal length
        over = [(-0.06, y - 0.62), (-0.03, y - 0.1), (-0.018, y + 0.008), (0.0, y + 0.024), (0.018, y + 0.008), (0.03, y - 0.1), (0.06, y - 0.5)]
        m = s * 0.24
        it.poly("x" if ax else "z", band(over, 0.016), m, 0.3, c)
        for e in (-0.12, 0.12):  # woven stripe near the ends
            it.poly("x" if ax else "z", band([(-0.056, y - 0.54), (-0.035, y - 0.2), (-0.018, y + 0.009), (0, y + 0.026), (0.018, y + 0.009), (0.035, y - 0.2), (0.055, y - 0.42)], 0.02), m + e * 1, 0.03, WHITE if c != "#f2efe6" else NAVY)
    return it.done(["towel stand", "towel rack", "coat stand", "swimming pool", "drying", "hooks"], {"wood": ("wood", TIMBER, TIMBER_DARK)}, sym="circle")


def life_ring() -> W:
    it = W("life_ring_on_post", "Life ring on a post")
    it.box(0, -0.06, 0.09, 0.09, 0, 1.75, WHITE)
    it.loft(0, -0.06, 0.11, 0.11, 1.75, 0.05, RED, tw=0.02, td=0.02)
    it.box(0, -0.06, 0.24, 0.24, 0, 0.03, STEEL_DARK)
    it.box(0, 0.0, 0.8, 0.03, 0.8, 0.84, BLUE)  # board
    it.box(0, 0.016, 0.84, 0.012, 1.63, 0.13, RED)
    for x in (-0.24, -0.12, 0.0, 0.12, 0.24):  # its print, as bars
        it.box(x, 0.023, 0.085, 0.004, 1.665, 0.04, WHITE)
    cy, zc = 1.21, 0.075
    for k in range(8):  # ring in red and white quarters
        a0 = 45 * k - 22.5
        white = k % 2 == 1
        pts = arc(0, cy, 0.335, 0.195, a0 + (3 if not white else -3), a0 + 45 + (-3 if not white else 3), 3)
        it.poly("z", pts, zc, 0.085 if white else 0.075, WHITE if white else ORANGE)
        core = arc(0, cy, 0.318, 0.212, a0, a0 + 45, 3)
        if k % 2 == 0:
            it.poly("z", core, zc, 0.108, ORANGE)
    for k in range(4):  # grab line, slack between the white bands
        m = 90 * k
        pts = [(0.33 * math.cos(math.radians(m - 42)), 0.33 * math.sin(math.radians(m - 42))), (0.375 * math.cos(math.radians(m - 22)), 0.375 * math.sin(math.radians(m - 22))),
               (0.385 * math.cos(math.radians(m)), 0.385 * math.sin(math.radians(m))), (0.375 * math.cos(math.radians(m + 22)), 0.375 * math.sin(math.radians(m + 22))),
               (0.33 * math.cos(math.radians(m + 42)), 0.33 * math.sin(math.radians(m + 42)))]
        it.poly("z", band([(x, y + cy) for x, y in pts], 0.014), zc, 0.016, "#e9e3cf")
    it.cylz(0, 0.08, 0.16, 0.035, 1.37, STEEL_DARK)  # peg the ring hangs on
    for k in range(3):  # throwing line, coiled below
        it.poly("z", [(x, y + 0.62) for x, y in arc(0, 0, 0.13 - 0.006 * k, 0.105 - 0.006 * k, 0, 359.9, 11)], 0.012 + 0.02 * k, 0.019, "#e9e3cf" if k % 2 == 0 else "#d3cbb2")
    it.cylz(0, 0.02, 0.12, 0.03, 0.727, STEEL_DARK)
    it.sym("circle", 0, 0, 0.09)
    return it.done(["lifebuoy", "life buoy", "lifebelt", "rescue", "water safety", "swimming pool"], {"accent": ("second", ORANGE), "white": ("main", WHITE)})


def tool_rack() -> W:
    it = W("pool_tool_wall_rack", "Wall rack for skimmer nets and brushes")
    pole = "#c4c8cc"
    for y in (0.45, 1.5):  # two boards with clips
        it.box(0, 0.0125, 1.15, 0.025, y, 0.11, TIMBER)
        for x in (-0.42, 0.0, 0.42):
            it.box(x, 0.04, 0.07, 0.035, y + 0.03, 0.05, BLACK)
    z = 0.075
    for x, y0, y1 in ((-0.42, 0.12, 1.72), (0.0, 0.1, 1.72), (0.42, 0.2, 1.75)):
        it.post(x, z, 0.03, y0, y1 - y0, pole)
        it.post(x, z, 0.037, y0, 0.2, BLUE)  # grip
        it.post(x, z, 0.038, 0.95, 0.06, BLUE)  # clamp of the telescopic pole
    # leaf net, head up: a frame with its fine mesh bag
    net = [(-0.05, 1.72), (-0.17, 1.86), (-0.17, 2.12), (0.17, 2.12), (0.17, 1.86), (0.05, 1.72)]
    it.poly("z", [(x - 0.42, y) for x, y in band(net, 0.03)], z, 0.028, BLUE)
    it.poly("z", [(x - 0.42, y) for x, y in [(-0.05, 1.73), (-0.16, 1.865), (-0.16, 2.11), (0.16, 2.11), (0.16, 1.865), (0.05, 1.73)]], z, 0.006, "#dfeef4")
    for k in range(5):
        it.box(-0.42 - 0.1 + 0.05 * k, z + 0.004, 0.004, 0.004, 1.82, 0.28, "#9fc3d3")
    for k in range(4):
        it.box(-0.42, z + 0.005, 0.31, 0.004, 1.88 + 0.055 * k, 0.004, "#9fc3d3")
    # wall brush: a curved back with blue bristles
    it.poly("z", band([(-0.2, 1.79), (-0.14, 1.74), (0, 1.72), (0.14, 1.74), (0.2, 1.79)], 0.045), z, 0.05, WHITE)
    it.poly("z", band([(-0.19, 1.835), (-0.13, 1.79), (0, 1.77), (0.13, 1.79), (0.19, 1.835)], 0.06), z, 0.035, "#4b9ecb")
    # vacuum head with wheels, and its hose rolled below
    it.poly("z", [(0.42 + x, y) for x, y in [(-0.18, 1.8), (-0.05, 1.86), (0.05, 1.86), (0.18, 1.8), (0.18, 1.76), (-0.18, 1.76)]], z, 0.11, BLUE)
    it.post(0.42, z, 0.055, 1.85, 0.09, BLACK)
    for s in (-1, 1):
        it.cylz(0.42 + s * 0.15, z, 0.14, 0.05, 1.765, BLACK)
    for k in range(3):
        it.poly("z", [(x + 0.21, y + 0.78) for x, y in arc(0, 0, 0.155 - 0.012 * k, 0.115 - 0.012 * k, 0, 359.9, 11)], 0.022 + 0.032 * k, 0.03, "#7fb7d6" if k % 2 == 0 else "#5d9cc0")
    it.cylz(0.21, 0.06, 0.12, 0.035, 0.885, STEEL_DARK)
    return it.done(["pool cleaning", "leaf net", "pool vacuum", "telescopic pole", "tool holder", "swimming pool"], {"wood": ("wood", TIMBER), "accent": ("second", BLUE)}, mount="wall", wall_y=0.1, room=["garden", "terrace", "shed", "garage"])


def noodle_cage() -> W:
    it = W("pool_noodle_cage", "Pool noodle storage cage")
    w, d, h, wire = 0.62, 0.62, 0.85, "#e9ebec"
    for sx in (-1, 1):
        for sz in (-1, 1):
            it.post(sx * w / 2, sz * d / 2, 0.028, 0.05, h - 0.05, wire)
            it.p("sphere", sx * w / 2, sz * d / 2, 0.06, 0.06, 0.0, 0.06, BLACK)
    for y in (0.1, 0.35, 0.6, h - 0.02):
        t = 0.02 if y in (0.1, h - 0.02) else 0.01
        it.frame(w + t, d + t, t, y, t, wire)
    for k in range(4):
        u = -w / 2 + w * (k + 1) / 5
        for s in (-1, 1):
            it.post(u, s * d / 2, 0.01, 0.1, h - 0.11, wire)
            it.post(s * d / 2, u, 0.01, 0.1, h - 0.11, wire)
    it.box(0, 0, w - 0.01, d - 0.01, 0.1, 0.012, wire)
    r = rng("noodles")
    cols = ["#e8437a", "#f4c531", "#2fa6d8", "#5fbf4a", "#f08a2c", "#8a5fc4"]
    for k in range(13):
        ix, iz = divmod(k, 4) if k < 12 else (1.5, 1.5)
        x, z = -0.2 + 0.2 * ix, -0.21 + 0.14 * iz
        top = 1.25 + 0.4 * r.random()
        c = cols[(k * 5 + k // 4) % 6]
        it.post(x, z, 0.066, 0.112, top - 0.112, c)
    # one long noodle bent over the rim
    it.poly("z", band(bezier((0.24, 0.5), (0.36, 1.75), (0.6, 0.78), 9), 0.066), 0.23, 0.066, "#2fa6d8")
    return it.done(["pool toys", "foam noodles", "floats", "toy bin", "wire basket", "swimming pool"], {"white": ("frame", wire)})


def lane_divider() -> W:
    it = W("pool_lane_divider", "Floating lane divider with end anchors")
    length, y = 5.0, 0.075
    it.cylx(0, 0, length - 0.3, 0.014, y, "#dfe3e6")  # cable
    n = 20
    run = length - 0.9
    for k in range(n):
        c = RED if (k < 4 or k >= n - 4) else (WHITE if k % 4 < 2 else BLUE)
        x = -run / 2 + run * (k + 0.5) / n
        it.cylx(x, 0, run / n * 0.48, 0.13, y, c)
        it.cylx(x + run / n * 0.49, 0, run / n * 0.46, 0.1, y, c)
    for s in (-1, 1):
        x = s * (length / 2 - 0.09)
        it.rbox(x, 0, 0.2, 0.18, 0.0, 0.02, STEEL, r=0.3)  # anchor plate on the edge
        it.poly("z", [(x - s * 0.05, 0.018), (x + s * 0.07, 0.018), (x + s * 0.035, 0.19), (x - s * 0.01, 0.19)], 0, 0.045, STEEL_DARK)
        it.cylx(x - s * 0.075, 0, 0.13, 0.022, y, STEEL)
        it.cylx(x - s * 0.22, 0, 0.19, 0.036, y, STEEL)  # tensioner
        it.cylz(x + s * 0.012, 0, 0.15, 0.026, 0.165, STEEL)
        for z in (-0.06, 0.06):
            it.post(x + s * 0.07, z, 0.03, 0.02, 0.01, STEEL_DARK)
    it.sym("line", -length / 2, 0, length / 2, 0)
    return it.done(["lane rope", "swimming lane", "lane line", "swimming pool", "floats", "racing"], {"accent": ("second", RED)})


def float_chair() -> W:
    it = W("inflatable_floating_armchair", "Inflatable floating armchair")
    c, c2 = "#38b0c8", "#e9f6f8"
    it.rbox(0, 0.0, 1.06, 1.0, 0.0, 0.2, c, r=0.5)  # hull
    for k in range(3):
        it.rbox(-0.22 + 0.22 * k, 0.12, 0.215, 0.74, 0.16, 0.14, c2, r=0.5)  # ribbed seat
    for sx in (-1, 1):
        it.rbox(sx * 0.44, 0.06, 0.24, 0.92, 0.17, 0.25, c, r=0.5)  # arms
        it.rbox(sx * 0.44, 0.0, 0.2, 0.7, 0.35, 0.11, c2, r=0.5)
    for k in range(4):  # back in upright tubes
        it.p("loft", -0.33 + 0.22 * k, -0.36, 0.215, 0.17, 0.2, 0.6, c, tx=-0.33 + 0.22 * k, tz=-0.5, tw=0.2, td=0.13)
        it.p("sphere", -0.33 + 0.22 * k, -0.5, 0.21, 0.16, 0.72, 0.15, c)
    it.rbox(0, -0.4, 0.62, 0.17, 0.66, 0.19, c2, r=0.5)  # head cushion
    # cup holder with a drink
    it.post(0.44, 0.26, 0.125, 0.43, 0.045, NAVY)
    it.lathe(0.44, 0.26, 0.085, 0.085, 0.47, 0.13, ORANGE, profile=[[0.75, 0], [1, 1], [0, 1]])
    it.rib(0.44, 0.26, 0.59, 0.465, 0.25, 0.7, 0.012, RED)
    it.p("sphere", 0.42, 0.29, 0.05, 0.02, 0.585, 0.05, YELLOW)
    for sx in (-1, 1):  # grab handles, valve
        it.poly("x", [(z + 0.1, y + 0.24) for z, y in arc(0, 0, 0.09, 0.065, 0, 180, 6)], sx * 0.555, 0.025, NAVY)
    it.cylz(-0.44, 0.515, 0.03, 0.05, 0.3, WHITE)
    return it.done(["pool float", "lilo", "pool lounger", "floating chair", "swimming pool", "drink holder"], {"body": ("main", c), "accent": ("second", c2)})


def pool_hoop() -> W:
    it = W("pool_basketball_hoop", "Pool basketball hoop on a weighted base")
    it.rbox(0, -0.42, 0.78, 0.5, 0.0, 0.17, BLUE, r=0.35)  # tank to fill with water
    it.rbox(0, -0.4, 0.5, 0.26, 0.16, 0.05, "#276b9c", r=0.4)
    it.post(-0.28, -0.42, 0.075, 0.165, 0.025, WHITE)  # filler cap
    for sx in (-1, 1):
        it.cylx(sx * 0.33, -0.66, 0.05, 0.11, 0.055, BLACK)
    it.poly("x", band([(-0.34, 0.18), (-0.34, 0.72), (-0.28, 0.92), (-0.12, 1.08)], 0.06), 0, 0.06, WHITE)
    it.poly("x", bar((-0.52, 0.19), (-0.345, 0.6), 0.035), 0, 0.035, WHITE)
    it.box(0, -0.105, 0.3, 0.05, 1.02, 0.26, WHITE)
    # board
    it.rbox(0, -0.06, 1.02, 0.04, 0.88, 0.7, "#f6f7f7", r=0.45)
    edge = [(-0.485, 0.905), (0.485, 0.905), (0.485, 1.555), (-0.485, 1.555), (-0.485, 0.906), (-0.455, 0.935), (-0.455, 1.525), (0.455, 1.525), (0.455, 0.935), (-0.455, 0.935)]
    edge[-1] = (-0.454, 0.934)
    it.poly("z", edge, -0.038, 0.006, BLUE)
    sq = [(-0.17, 1.04), (0.17, 1.04), (0.17, 1.3), (-0.17, 1.3), (-0.17, 1.041), (-0.145, 1.066), (-0.145, 1.275), (0.145, 1.275), (0.145, 1.065), (-0.144, 1.065)]
    it.poly("z", sq, -0.038, 0.006, RED)
    # hoop with its net, over the water
    zc, y = 0.23, 1.06
    it.ring(11, 0.215, 0.19, y, 0.025, ORANGE, cz=zc)
    it.box(0, -0.0, 0.13, 0.09, y - 0.03, 0.055, ORANGE)
    for _a, x, z in around(10, 0.2, 0.2):
        it.rib(x * 0.58, z * 0.58 + zc, y - 0.3, x, z + zc, y + 0.005, 0.009, WHITE)
    for q, s in ((0.1, 0.86), (0.2, 0.72), (0.295, 0.58)):
        it.ring(10, 0.205 * s, 0.205 * s - 0.009, y - q, 0.009, WHITE, cz=zc, off=11.46)
    it.p("sphere", 0.26, -0.3, 0.22, 0.22, 0.185, 0.22, ORANGE)  # the ball, lying on the base
    it.cyl(0.26, -0.3, 0.224, 0.224, 0.29, 0.008, BLACK)
    it.sym("rect", 0, -0.06, 1.02, 0.05, fill=True)
    it.sym("circle", 0, zc, 0.21)
    return it.done(["water basketball", "pool game", "swimming pool", "backboard", "pool toys", "ball game"], {"accent": ("base", BLUE)}, room=["garden", "terrace", "games"])


def rinse_tray() -> W:
    it = W("poolside_foot_rinse_tray", "Poolside rinse tray for feet")
    w, d, tray = 0.9, 0.66, "#d9dee0"
    it.frame(w, d, 0.045, 0.0, 0.1, tray)
    it.frame(w + 0.05, d + 0.05, 0.075, 0.1, 0.018, "#eef1f2")
    it.box(0, 0, w - 0.08, d - 0.08, 0.004, 0.05, WATER, top=WATER_TOP)
    # a rubber mat with two feet on it, just out of the water
    it.rbox(0, 0.03, 0.56, 0.48, 0.02, 0.045, "#55606a", r=0.3)
    for sx in (-1, 1):
        x = sx * 0.12
        foot = [(-0.035, 0.19), (-0.048, 0.12), (-0.04, 0.03), (-0.058, -0.07), (-0.05, -0.12), (0.0, -0.135), (0.052, -0.12), (0.056, -0.06), (0.044, 0.04), (0.042, 0.13), (0.03, 0.19), (0, 0.205)]
        it.poly("y", [(x - sx * u, v + 0.05) for u, v in foot], 0.065, 0.005, WHITE)
        for u, v, s in ((0.04, -0.125, 0.04), (0.008, -0.14, 0.032), (-0.02, -0.132, 0.028), (-0.042, -0.115, 0.025), (-0.06, -0.09, 0.022)):
            it.post(x - sx * u, v + 0.022, s, 0.065, 0.005, WHITE)
    # the spray bar behind, fed by a hose, with a push knob
    for sx in (-1, 1):
        it.post(sx * 0.26, -d / 2 + 0.02, 0.03, 0.1, 0.22, STEEL)
    it.cylx(0, -d / 2 + 0.02, 0.56, 0.034, 0.325, STEEL)
    it.post(0.26, -d / 2 + 0.02, 0.07, 0.342, 0.025, BLUE)
    for k in range(4):
        x = -0.18 + 0.12 * k
        it.poly("x", band([(-d / 2 + 0.03, 0.316), (-d / 2 + 0.11, 0.27), (-d / 2 + 0.16, 0.17), (-d / 2 + 0.18, 0.066)], 0.012), x, 0.012, FALL)
        it.disc(x, -d / 2 + 0.18, 0.05, 0.0655, 0.004, FOAM)
    it.poly("y", band(bezier((-0.26, -d / 2 - 0.01), (-0.3, -d / 2 - 0.16), (-0.6, -d / 2 - 0.1), 7), 0.028), 0.0, 0.026, "#3f8f4e")
    it.post(-0.26, -d / 2 - 0.02, 0.028, 0.0, 0.125, "#3f8f4e")
    it.cylz(-0.26, -d / 2 - 0.0, 0.06, 0.028, 0.125, STEEL)
    return it.done(["foot bath", "foot wash", "swimming pool", "clean feet", "foot spray", "pool hygiene"], {"white": ("main", tray, "#eef1f2")})


def changing_cubicle() -> W:
    it = W("changing_cubicle_freestanding", "Freestanding changing cubicle")
    w, d, h = 1.15, 1.1, 2.05
    a, b = "#2f6f9f", "#f3f1ea"
    for sx in (-1, 1):
        for sz in (-1, 1):
            it.box(sx * (w / 2 - 0.035), sz * (d / 2 - 0.035), 0.07, 0.07, 0.0, h, TIMBER)
            it.loft(sx * (w / 2 - 0.035), sz * (d / 2 - 0.035), 0.085, 0.085, h, 0.05, TIMBER_DARK, tw=0.02, td=0.02)
        it.box(sx * (w / 2 - 0.035), 0, 0.045, d - 0.13, 0.22, 0.07, TIMBER)
        it.box(sx * (w / 2 - 0.035), 0, 0.045, d - 0.13, h - 0.13, 0.07, TIMBER)
        n = 7
        for k in range(n):  # striped canvas between the rails
            z = -d / 2 + 0.07 + (d - 0.14) * (k + 0.5) / n
            it.box(sx * (w / 2 - 0.035), z, 0.016, (d - 0.14) / n, 0.285, h - 0.41, a if k % 2 == 0 else b)
    for y in (0.22, h - 0.13):
        it.box(0, -d / 2 + 0.035, w - 0.13, 0.045, y, 0.07, TIMBER)
    it.box(0, -d / 2 + 0.035, w - 0.13, 0.016, 0.285, h - 0.41, b)
    it.box(0, 0, w - 0.05, d - 0.05, 0.0, 0.04, TIMBER2)  # floor
    it.cylx(0, d / 2 - 0.035, w - 0.13, 0.03, h - 0.08, STEEL)
    for k in range(6):  # curtain, half drawn, in folds
        x = -w / 2 + 0.11 + 0.095 * k
        it.rbox(x, d / 2 - 0.035 + (0.012 if k % 2 else -0.012), 0.1, 0.05, 0.3, h - 0.375, a if k % 2 == 0 else b, r=0.5)
    # inside: a bench, a mirror and hooks with a towel
    it.box(0, -d / 2 + 0.25, w - 0.13, 0.32, 0.45, 0.04, TIMBER)
    for sx in (-1, 1):
        it.box(sx * 0.4, -d / 2 + 0.25, 0.05, 0.28, 0.04, 0.41, TIMBER_DARK)
    it.box(0.12, -d / 2 + 0.055, 0.34, 0.03, 1.1, 0.55, TIMBER_DARK)
    it.box(0.12, -d / 2 + 0.072, 0.28, 0.006, 1.13, 0.49, "#c9dbe2")
    it.box(0.4, -d / 2 + 0.06, 0.15, 0.04, 1.62, 0.05, TIMBER_DARK)
    it.rbox(0.4, -d / 2 + 0.1, 0.15, 0.06, 1.02, 0.62, ORANGE, r=0.4)
    return it.done(["changing room", "beach hut", "cabana", "privacy", "swimming pool", "dressing"], {"wood": ("wood", TIMBER, TIMBER2), "fabric": ("fabric", a)})


def daybed() -> W:
    it = W("poolside_daybed_canopy", "Slatted poolside daybed with a canopy")
    w, d, h = 2.1, 2.05, 2.15
    cloth = "#f1ece0"
    for sx in (-1, 1):
        for sz in (-1, 1):
            it.box(sx * (w / 2 - 0.045), sz * (d / 2 - 0.045), 0.09, 0.09, 0, h, TIMBER)
            it.p("loft", sx * (w / 2 - 0.1), sz * (d / 2 - 0.1), 0.17, 0.17, 1.12, h - 1.13, cloth, tx=sx * (w / 2 - 0.17), tz=sz * (d / 2 - 0.17), tw=0.3, td=0.3)  # curtain above its tie
            it.p("loft", sx * (w / 2 - 0.11), sz * (d / 2 - 0.11), 0.24, 0.24, 0.42, 0.7, cloth, tx=sx * (w / 2 - 0.1), tz=sz * (d / 2 - 0.1), tw=0.17, td=0.17)
            it.rbox(sx * (w / 2 - 0.1), sz * (d / 2 - 0.1), 0.19, 0.19, 1.09, 0.06, "#b98a4a", r=0.4)
    it.frame(w - 0.09, d - 0.09, 0.06, 0.2, 0.14, TIMBER)
    it.box(0, 0, w - 0.03, d - 0.03, 0.05, 0.02, TIMBER_DARK)  # shelf below
    n = 9
    for k in range(n):  # platform slats, seen at the edge
        it.box(0, -d / 2 + 0.1 + (d - 0.2) * (k + 0.5) / n, w - 0.1, (d - 0.2) / n - 0.025, 0.34, 0.03, TIMBER2 if k % 2 else TIMBER)
    it.rbox(0, 0, w - 0.3, d - 0.3, 0.37, 0.17, cloth, r=0.35)  # mattress
    it.box(0, -d / 2 + 0.045, w - 0.18, 0.03, 0.62, 0.05, TIMBER)
    for k in range(3):
        it.box(0, -d / 2 + 0.045, w - 0.18, 0.025, 0.7 + 0.13 * k, 0.09, TIMBER2 if k % 2 else TIMBER)
    for x, c in ((-0.55, "#3b86a8"), (0.0, "#f7f4ec"), (0.55, "#3b86a8")):
        it.p("loft", x, -d / 2 + 0.33, 0.5, 0.16, 0.53, 0.38, c, tx=x, tz=-d / 2 + 0.15, tw=0.46, td=0.08)
    it.cylx(0, -0.38, 0.8, 0.18, 0.62, "#e0b04a")
    # roof: frame, slats and a cloth that sags between them
    it.frame(w, d, 0.08, h, 0.09, TIMBER)
    for k in range(7):
        it.box(-w / 2 + 0.08 + (w - 0.16) * (k + 0.5) / 7, 0, 0.05, d - 0.15, h + 0.03, 0.05, TIMBER2)
    it.poly("x", band([(-d / 2 + 0.05, h + 0.105), (-0.55, h + 0.085), (0, h + 0.1), (0.55, h + 0.085), (d / 2 - 0.05, h + 0.105)], 0.012), 0, w - 0.35, cloth)
    it.sym("rect", 0, 0, w - 0.3, d - 0.3)
    return it.done(["cabana", "four-poster", "outdoor bed", "sun bed", "lounger", "gazebo bed"], {"wood": ("wood", TIMBER, TIMBER2), "fabric": ("fabric", cloth)})


def pool_items() -> list[Item]:
    first = [plunge_pool(), paddling_pool(), frame_pool(), stock_tank_pool(), dog_pool(), swim_spa(), half_wrap_deck(), cover_roller(), a_frame_steps(), fan_steps(), pool_lift(),
             counter_current(), solar_shower(), equipment_screen(), pool_enclosure()]
    return first + [pool_fence(), water_blade(), towel_tree(), life_ring(), tool_rack(), noodle_cage(), lane_divider(), float_chair(), pool_hoop(), rinse_tray(), changing_cubicle(), daybed()]


# --------------------------------------------------------------------------------------------------- water features


def flower(it: W, x, z, y, r, n, color, centre=None, h=0.006, off=0.0, notch=0.35, cr=0.3) -> None:
    """A flat open flower: one star with broad petals (at most 6) and its middle."""
    pts = []
    for i in range(n):
        m = off + TAU * i / n
        for da, q in ((-math.pi / n, notch), (-0.5 * math.pi / n, 0.92), (0, 1.0), (0.5 * math.pi / n, 0.92)):
            pts.append((x + r * q * math.cos(m + da), z + r * q * math.sin(m + da)))
    it.poly("y", pts, y, h, color)
    if centre:
        it.post(x, z, r * 2 * cr, y + h - 0.001, h, centre)


def pad(it: W, x, z, y, r, a, color, h=0.006, cut=16) -> None:
    """A round floating leaf with its slit, turned to `a` degrees."""
    pts = [(x + 0.12 * r * math.cos(math.radians(a)), z + 0.12 * r * math.sin(math.radians(a)))]
    for i in range(13):
        q = math.radians(a + cut + (360 - 2 * cut) * i / 12)
        pts.append((x + r * math.cos(q), z + r * math.sin(q)))
    it.poly("y", pts, y, h, color)


def fish(it: W, x, y, z, long, color, patch, way=1) -> None:
    """A koi seen from the side, swimming along x."""
    it.p("sphere", x, z, long * 0.8, long * 0.2, y - long * 0.13, long * 0.26, color)
    t = x - way * long * 0.34
    it.poly("z", [(t, y), (t - way * long * 0.24, y + long * 0.15), (t - way * long * 0.17, y), (t - way * long * 0.24, y - long * 0.15)], z, long * 0.05, color)
    it.p("sphere", x + way * long * 0.08, z + 0.002, long * 0.3, long * 0.2, y - long * 0.02, long * 0.16, patch)
    it.poly("z", [(x + way * long * 0.1, y + long * 0.1), (x - way * long * 0.12, y + long * 0.2), (x - way * long * 0.2, y + long * 0.08)], z, long * 0.04, color)


def stones(it: W, places, lo=0.07, hi=0.13, key="s", h=0.7, cols=(STONE, STONE2, STONE3)) -> None:
    """Round stones on the ground at the given places."""
    r = rng(it.id + key)
    for i, (x, z) in enumerate(places):
        s = r.uniform(lo, hi)
        it.p("sphere", x, z, s * r.uniform(1.0, 1.35), s, 0, s * h, cols[i % len(cols)], rot=round(r.uniform(0, 180), 1))


def koi_pond() -> W:
    it = W("koi_pond_raised_window", "Raised koi pond with a viewing window")
    w, d, t = 2.4, 1.5, 0.14
    a, b, g = w / 2, d / 2, 0.68
    rise = 0.17
    for k in range(4):  # sleepers; the middle courses leave the window open at the front
        c = TIMBER2 if k % 2 else TIMBER
        y = rise * k
        if k in (0, 3):
            it.frame(w, d, t, y, rise - 0.006, c)
        else:
            i, j = a - t, b - t
            it.poly("y", [(-g, b), (-a, b), (-a, -b), (a, -b), (a, b), (g, b), (g, j), (i, j), (i, -j), (-i, -j), (-i, j), (-g, j)], y, rise - 0.006, c)
    it.frame(w + 0.07, d + 0.07, 0.24, 4 * rise - 0.006, 0.045, TIMBER)
    for sx in (-1, 1):
        for sz in (-1, 1):
            it.box(sx * (a - 0.035), sz * (b - 0.035), 0.09, 0.09, 0.0, 4 * rise - 0.008, TIMBER_DARK)
    # the water, its face set back from the glass so that the koi are seen in it
    zf = b - t - 0.03
    it.box(0, (zf - (b - t)) / 2 - 0.0, w - 2 * t + 0.004, zf + (b - t), 0.01, 0.6, WATER, top=WATER_TOP)
    it.box(0, b - 0.045, 2 * g, 0.012, rise - 0.006, 2 * rise, GLASS)
    for y in (rise - 0.006, 3 * rise - 0.034):
        it.box(0, b - 0.012, 2 * g + 0.05, 0.05, y, 0.03, STEEL)
    for sx in (-1, 1):
        it.box(sx * (g + 0.01), b - 0.012, 0.03, 0.05, rise + 0.024, 2 * rise - 0.056, STEEL)
    fish(it, -0.38, 0.34, zf + 0.045, 0.46, "#e8702a", "#f6f1e6", 1)
    fish(it, 0.12, 0.25, zf + 0.036, 0.38, "#f4efe4", "#d8421f", -1)
    fish(it, 0.47, 0.37, zf + 0.03, 0.32, "#f0b63a", "#e8702a", 1)
    for x, z, q, c in ((-0.6, -0.1, 25, "#e8702a"), (0.15, -0.25, 160, "#f4efe4")):  # two backs at the surface
        it.p("sphere", x, z, 0.36, 0.09, 0.575, 0.06, c, rot=q)
    pad(it, 0.65, -0.3, 0.609, 0.13, 40, LEAF2)
    pad(it, 0.85, -0.12, 0.611, 0.1, 200, LEAF)
    pad(it, 0.48, -0.42, 0.613, 0.09, 300, LEAF)
    flower(it, 0.7, -0.28, 0.614, 0.06, 6, "#f2b6cf", YELLOW, h=0.02)
    it.sym("rect", 0, 0, w - 0.4, d - 0.4)
    return it.done(["fish pond", "carp", "aquarium", "sleepers", "raised pond", "water garden"], {"wood": ("wood", TIMBER, TIMBER2)}, room=["garden"])


def barrel_pond() -> W:
    it = W("half_barrel_pond", "Half-barrel wildlife pond")
    dia, h = 0.76, 0.46
    oak = "#8a5f3b"
    it.lathe(0, 0, dia, dia, 0, h, oak, profile=[[0.84, 0], [0.94, 0.45], [1, 1], [0.93, 1], [0.92, 0.6]])
    for _a, x, z in around(12, dia / 2, 0):  # the joints of the staves
        it.rib(x * 0.845, z * 0.845, 0.0, x * 0.998, z * 0.998, h - 0.002, 0.012, "#5b3d26")
    for y, r0, r1 in ((0.05, 0.866, 0.886), (0.3, 0.965, 0.98)):
        it.lathe(0, 0, dia, dia, y, 0.045, "#4a4d52", profile=[[r0, 0], [r0 + 0.02, 0], [r1 + 0.02, 1], [r1, 1]])
    it.water(0, 0, dia * 0.93, h - 0.17, 0.1)
    y = h - 0.07
    for x, z, r, q, c, t in ((0.1, 0.16, 0.085, 20, LEAF2, 0.0085), (-0.05, 0.24, 0.065, 130, LEAF, 0.006), (0.23, 0.08, 0.06, 250, LEAF, 0.006)):
        pad(it, x, z, y + 0.001, r, q, c, h=t)
    for i in range(6):  # a small water lily
        it.blade(0.09, 0.17, y + 0.005, TAU * i / 6, 0.045, 0.03, 0.022, "#f7f3f5", tip=0.008)
    it.p("sphere", 0.09, 0.17, 0.03, 0.03, y + 0.008, 0.025, YELLOW)
    r = rng("barrel")
    for i in range(7):  # yellow flag iris at the back
        q = TAU * i / 7
        it.blade(-0.14 + 0.03 * math.cos(q), -0.13 + 0.03 * math.sin(q), y - 0.02, q, 0.05 + 0.06 * r.random(), 0.4 + 0.2 * r.random(), 0.028, LEAF2 if i % 2 else LEAF)
    for x, z, t in ((-0.16, -0.1, 0.5), (-0.1, -0.17, 0.42)):
        it.post(x, z, 0.012, y - 0.01, t, STEM)
        flower(it, x, z, y + t - 0.015, 0.05, 3, YELLOW, h=0.025, notch=0.3)
    # stones as a way out, with a frog on them
    for x, z, sz, t in ((0.18, -0.16, 0.18, 0.1), (0.05, -0.24, 0.15, 0.08), (0.26, -0.04, 0.12, 0.06)):
        it.p("sphere", x, z, sz, sz * 0.8, y - 0.05, t, STONE)
    it.p("sphere", 0.18, -0.15, 0.075, 0.09, y + 0.035, 0.05, "#6fa63a")
    for sx in (-1, 1):
        it.p("sphere", 0.18 + sx * 0.02, -0.12, 0.022, 0.022, y + 0.07, 0.022, "#d9e08a")
    it.sym("circle", 0, 0, 0.3)
    return it.done(["container pond", "mini pond", "patio pond", "frog", "whisky barrel", "water lily"], {"wood": ("wood", oak)}, sym="circle", room=["garden", "terrace", "balcony"])


def reflecting_pool() -> W:
    it = W("reflecting_pool_stone_rim", "Reflecting pool with a narrow stone rim")
    w, d, t = 3.2, 1.3, 0.12
    it.frame(w - 0.04, d - 0.04, t - 0.02, 0.0, 0.1, SAND2)
    n = 5
    for s in (-1, 1):  # coping slabs with open joints
        for k in range(n):
            it.box(-w / 2 + w * (k + 0.5) / n, s * (d / 2 - t / 2), w / n - 0.006, t, 0.1, 0.04, SAND)
        for k in range(2):
            it.box(s * (w / 2 - t / 2), (k - 0.5) * (d / 2 - t), t, d / 2 - t - 0.006, 0.1, 0.04, SAND)
    it.box(0, 0, w - 2 * t + 0.03, d - 2 * t + 0.03, 0.004, 0.115, WATER, top="#4f97b6")
    a, b = w / 2 - t, d / 2 - t
    # the sky in the still water: slanting bands of light and a pale cloud
    for x, q in ((-0.95, 0.34), (-0.4, 0.1), (0.75, 0.22)):
        it.poly("y", [(x - 0.3, b - 0.002), (x - 0.3 + q, b - 0.002), (x + 0.3 + q, -b + 0.002), (x + 0.3, -b + 0.002)], 0.119, 0.002, "#7dbbd3")
    assert a > 1.3
    it.sym("rect", 0, 0, w - 2 * t, d - 2 * t)
    return it.done(["formal pond", "mirror pool", "still water", "water basin", "courtyard", "water garden"], {"body": ("main", SAND, SAND2)})


def rill() -> W:
    it = W("rill_stepping_slab_bridge", "Rill with a stepping slab bridge")
    long, half = 3.6, 0.15
    n = 6
    for s in (-1, 1):  # the paved edges
        for k in range(n):
            it.box(-1.12 + 2.24 * (k + 0.5) / n, s * (half + 0.13), 2.24 / n - 0.008, 0.26, 0, 0.1, SAND if (k + (s > 0)) % 2 else "#c3b69b")
    it.box(0, 0, long - 0.5, 2 * half + 0.02, 0.002, 0.066, WATER, top=WATER_TOP)
    for x, w in ((-long / 2 + 0.29, 0.62), (long / 2 - 0.29, 0.62)):  # a small basin at each end
        i = 0.21
        s = 1 if x < 0 else -1
        o = w / 2 + 0.08
        e = half + 0.004
        pts = [(s * i, e), (s * o, e), (s * o, o), (-s * o, o), (-s * o, -o), (s * o, -o), (s * o, -e), (s * i, -e), (s * i, -i), (-s * i, -i), (-s * i, i), (s * i, i)]
        it.poly("y", [(x + px, pz) for px, pz in pts], 0.0, 0.14, "#b3a68b")
        it.box(x, 0, 2 * i + 0.02, 2 * i + 0.02, 0.002, 0.07, WATER, top=WATER_TOP)
    # a bubble of water where it rises
    x0 = -long / 2 + 0.29
    it.lathe(x0, 0, 0.2, 0.2, 0.07, 0.13, FALL, profile=[[1, 0], [0.7, 0.25], [0.45, 0.8], [0.25, 1], [0, 1]], bind=FLOW)
    it.disc(x0, 0, 0.3, 0.071, 0.006, FOAM)
    for k in range(3):  # stepping slabs across
        it.rbox(-0.42 + 0.42 * k, 0, 0.33, 0.62, 0.1, 0.05, "#8d8a82" if k % 2 == 0 else "#9a968c", r=0.15)
    stones(it, [(-1.25, 0.03), (-1.05, -0.05), (0.75, 0.05), (0.95, -0.04), (1.15, 0.03)], 0.07, 0.09, h=1.1)
    for k in range(3):  # ripples
        it.box(-0.95 + 0.95 * k + 0.05, 0.03 - 0.03 * k, 0.24, 0.018, 0.068, 0.002, FALL)
    for s in (-1, 1):  # grasses along it
        for i in range(5):
            q = TAU * i / 5 + s
            it.blade(s * 1.12 + 0.02 * math.cos(q), -0.42 + 0.02 * math.sin(q), 0.0, q, 0.1, 0.24 + 0.03 * i, 0.02, LEAF2 if i % 2 else LEAF)
    it.sym("rect", 0, 0, long - 0.4, 0.3)
    for k in range(3):
        it.sym("rect", -0.42 + 0.42 * k, 0, 0.33, 0.62)
    return it.done(["water channel", "garden stream", "canal", "stepping stones", "paved", "water feature"], {"body": ("main", SAND, "#c3b69b", "#b3a68b")}, electric=True, slots=[PUMP], surface=False)


def basalt_columns() -> W:
    it = W("basalt_column_fountain", "Bubbling basalt column cluster")
    it.disc(0, 0, 1.1, 0.0, 0.05, "#6b6862")
    for x, z, h, r, q in ((-0.14, -0.14, 0.98, 0.17, 10), (0.2, -0.06, 0.72, 0.155, 35), (-0.04, 0.2, 0.46, 0.15, 20)):
        it.ngon(6, r, 0.03, h - 0.03, BASALT, off=q, cx=x, cz=z)
        it.ngon(6, r + 0.006, h * 0.36, 0.012, BASALT2, off=q, cx=x, cz=z)  # breaks in the rock
        it.ngon(6, r + 0.006, h * 0.72, 0.01, BASALT2, off=q, cx=x, cz=z)
        it.ngon(6, r * 0.93, h, 0.008, WATER_TOP, off=q, cx=x, cz=z)
        it.lathe(x, z, 0.13, 0.13, h + 0.006, 0.09, FOAM, profile=[[1, 0], [0.8, 0.35], [0.55, 0.85], [0, 1]])
        for face in (0, 1, 3):  # water running down the faces
            m = math.radians(q + 30 + 60 * face)
            ap = r * math.cos(math.radians(30)) + 0.004
            it.box(x + ap * math.cos(m), z + ap * math.sin(m), 0.012, 0.055 + 0.015 * face, 0.04, h - 0.034, FALL, rot=round(math.degrees(m), 1))
    stones(it, [(p[1], p[2]) for p in around(17, 0.47, 0.1)], 0.13, 0.17, h=0.75, cols=("#8f8c86", "#a8a59e", "#6f6d69", "#bdb9b0"))
    stones(it, [(0.33, 0.24), (-0.35, 0.12), (0.2, 0.33), (0.02, -0.36)], 0.12, 0.15, key="i", cols=("#a8a59e", "#8f8c86"))
    return it.done(["water feature", "standing stones", "pebble pool", "monolith", "self-contained", "patio"], {"dark": ("main", BASALT)}, sym="circle", electric=True)


def tiered_fountain() -> W:
    it = W("fountain_tiered_stone", "Tiered stone fountain")
    c, c2 = "#c9c2b4", "#b7b0a2"
    it.lathe(0, 0, 1.6, 1.6, 0, 0.36, c, profile=[[0.94, 0], [0.94, 0.2], [0.9, 0.3], [0.92, 0.75], [1, 0.82], [1, 1], [0.87, 1], [0.86, 0.3]])
    it.water(0, 0, 1.39, 0.12, 0.17)
    it.lathe(0, 0, 0.44, 0.44, 0.1, 0.66, c2, profile=[[1, 0], [1, 0.3], [0.7, 0.4], [0.5, 0.55], [0.75, 0.7], [0.5, 0.85], [0.8, 1], [0, 1]])
    it.lathe(0, 0, 0.92, 0.92, 0.74, 0.17, c, profile=[[0.2, 0], [0.65, 0.3], [0.96, 0.75], [1, 1], [0.9, 1], [0.85, 0.7]])
    it.water(0, 0, 0.79, 0.86, 0.035)
    it.lathe(0, 0, 0.26, 0.26, 0.86, 0.42, c2, profile=[[1, 0], [1, 0.2], [0.6, 0.35], [0.5, 0.6], [0.7, 0.75], [0.5, 0.9], [0.8, 1], [0, 1]])
    it.lathe(0, 0, 0.52, 0.52, 1.26, 0.12, c, profile=[[0.25, 0], [0.7, 0.3], [0.96, 0.75], [1, 1], [0.88, 1], [0.83, 0.7]])
    it.water(0, 0, 0.44, 1.345, 0.025)
    it.lathe(0, 0, 0.16, 0.16, 1.36, 0.24, c2, profile=[[0.9, 0], [0.5, 0.2], [0.8, 0.5], [1, 0.7], [0.5, 0.92], [0, 1]])
    it.lathe(0, 0, 0.17, 0.17, 1.585, 0.12, FALL, profile=[[0.25, 0], [0.5, 0.75], [0.8, 1], [1, 0.5], [0.8, 0.45], [0.4, 0.4]], bind=FLOW)
    for r, y1, y0, out, n, t in ((0.25, 1.38, 0.893, 0.07, 8, 0.022), (0.45, 0.91, 0.287, 0.08, 12, 0.026)):  # water over the rims
        for _a, x, z in around(n, 1, math.pi / n):
            k = r + out
            pts = [(r - 0.02, y1 + 0.008), (r + 0.012, y1 + 0.006), (k - 0.02, (y0 + y1) / 2 + 0.05), (k, y0)]
            for (r0, h0), (r1, h1) in pairwise(pts[1:]):
                it.rib(x * r1, z * r1, h1, x * r0, z * r0, h0, t, FALL, t1=t * 0.8, rot=0)
        it.lathe(0, 0, 1.14, 1.14, 0.286, 0.012, FOAM, profile=[[0.86, 0], [0.98, 0], [1, 0.5], [0.86, 1]])
    it.sym("circle", 0, 0, 0.46)
    it.sym("circle", 0, 0, 0.26)
    return it.done(["garden fountain", "classical", "courtyard", "water feature", "cascading bowls", "formal garden"], {"body": ("main", c, c2)}, sym="circle", electric=True, slots=[PUMP])


def corten_bowl() -> W:
    it = W("water_bowl_corten", "Corten steel water bowl")
    dia, h, y = 1.2, 0.36, 0.05
    it.lathe(0, 0, 0.62, 0.62, 0.0, y + 0.03, CORTEN2, profile=[[1, 0], [1, 1], [0, 1]])
    it.lathe(0, 0, dia, dia, y, h, CORTEN, profile=[[0.42, 0], [0.68, 0.18], [0.88, 0.5], [0.98, 0.86], [1, 1], [0.965, 1], [0.94, 0.86]])
    it.lathe(0, 0, dia * 1.004, dia * 1.004, y + h * 0.86, h * 0.147, CORTEN2, profile=[[0.984, 0], [1.0, 0.95], [0.965, 1.0], [0.94, 0]])
    it.water(0, 0, dia * 0.955, y + h * 0.865, h * 0.08)
    top = y + h * 0.95
    it.lathe(0, 0, 0.3, 0.3, top, 0.02, FOAM, profile=[[1, 0], [0.7, 1], [0, 1]])
    it.lathe(0, 0, 0.16, 0.16, top + 0.01, 0.15, FALL, profile=[[1, 0], [0.75, 0.3], [0.55, 0.75], [0.35, 1], [0, 1]], bind=FLOW)
    for r in (0.27, 0.43):  # rings in the water
        it.lathe(0, 0, 2 * r, 2 * r, top + 0.0005, 0.004, FALL, profile=[[0.955, 0], [1, 0], [0.98, 1], [0.955, 1]])
    # a spout at the front lets it run over into the pebbles
    R = dia / 2
    it.poly("y", [(-0.07, R - 0.045), (0.07, R - 0.045), (0.05, R + 0.09), (-0.05, R + 0.09)], y + h - 0.012, 0.016, CORTEN2)
    it.poly("x", band([(R - 0.06, y + h + 0.01), (R + 0.09, y + h + 0.008), (R + 0.135, y + h - 0.08), (R + 0.15, 0.03)], 0.014), 0, 0.075, FALL)
    r = rng("bowl")
    ring = [(p[1], p[2]) for p in around(16, 0.5, 0.2)] + [(-0.1, 0.72), (0.12, 0.73), (0.02, 0.82), (-0.18, 0.6), (0.2, 0.61), (0.24, 0.72), (-0.24, 0.72)]
    ring = [(x + r.uniform(-0.03, 0.03), z + r.uniform(-0.02, 0.02)) for x, z in ring]
    it.poly("y", [(0.62 * math.cos(TAU * i / 12), 0.62 * math.sin(TAU * i / 12) + (0.27 if 1 < i < 5 else 0)) for i in range(12)], 0.0, 0.025, "#7b7770")
    stones(it, ring, 0.09, 0.13, h=0.6, cols=("#a8a59e", "#8f8c86", "#c4c0b6", "#77746d"))
    return it.done(["rusty steel", "water feature", "weathering steel", "modern", "overflow", "pebbles"], {"metal": ("metal", CORTEN, CORTEN2)}, sym="circle", electric=True, slots=[PUMP])


def lion_spout() -> W:
    it = W("lion_head_wall_fountain", "Wall-mounted lion-head spout and basin")
    c, c2, c3 = "#c4bcab", "#b1a996", "#8f8775"
    zb = 0.0
    it.poly("z", [(-0.3, 0.3), (0.3, 0.3), (0.3, 1.0), (0.24, 1.06), (0.24, 1.12), *[(0.24 * math.cos(math.radians(a)), 1.12 + 0.2 * math.sin(math.radians(a))) for a in range(30, 180, 30)], (-0.24, 1.12), (-0.24, 1.06), (-0.3, 1.0)], zb + 0.025, 0.05, c)  # back plate
    it.poly("z", [(-0.24, 0.42), (0.24, 0.42), (0.24, 1.0), (-0.24, 1.0)], zb + 0.054, 0.012, c2)
    y, z = 0.86, zb + 0.06
    for n, r0, r1, dz, dd, col, off in ((11, 0.2, 0.155, 0.03, 0.06, c3, 0), (11, 0.165, 0.12, 0.065, 0.06, c, 0.28)):  # mane, two rows of locks
        pts = []
        for i in range(n):
            for da, q in ((0, r1), (math.pi / n, r0)):
                m = off + TAU * i / n + da
                pts.append((q * math.cos(m), y + q * math.sin(m) * 1.05))
        it.poly("z", pts, z + dz, dd, col)
    it.p("sphere", 0, z + 0.09, 0.22, 0.14, y - 0.12, 0.23, c)  # face
    it.p("sphere", 0, z + 0.155, 0.13, 0.12, y - 0.085, 0.09, c)  # muzzle
    it.p("sphere", 0, z + 0.205, 0.05, 0.03, y - 0.025, 0.03, c3)  # nose
    it.loft(0, z + 0.15, 0.035, 0.09, y - 0.01, 0.075, c, tx=0, tz=z + 0.12, tw=0.055, td=0.05)
    for sx in (-1, 1):
        it.p("sphere", sx * 0.05, z + 0.143, 0.036, 0.025, y + 0.015, 0.026, "#3f3a31")  # eyes
        it.rbox(sx * 0.05, z + 0.145, 0.06, 0.03, y + 0.042, 0.018, c3, r=0.4)  # brows
        it.p("sphere", sx * 0.1, z + 0.08, 0.06, 0.05, y + 0.085, 0.065, c)  # ears
        it.p("sphere", sx * 0.032, z + 0.19, 0.055, 0.05, y - 0.065, 0.045, c)  # cheeks
    it.p("sphere", 0, z + 0.15, 0.075, 0.09, y - 0.125, 0.045, c)  # lower jaw
    it.box(0, z + 0.18, 0.05, 0.05, y - 0.083, 0.018, "#3f3a31")  # open mouth
    it.cylz(0, z + 0.2, 0.09, 0.024, y - 0.074, STEEL_DARK)
    it.poly("x", band(bezier((z + 0.235, y - 0.074), (z + 0.34, y - 0.09), (z + 0.34, 0.327), 6), 0.02), 0, 0.022, FALL)
    # half-round basin on its bracket
    half = [(q[0], q[1]) for q in arc(0, 0.05, 0.42, 0.355, 0, 180, 10)]
    it.poly("y", half, 0.2, 0.17, c)
    it.poly("y", arc(0, 0.05, 0.45, 0.34, 0, 180, 10), 0.37, 0.035, c2)
    it.box(0, 0.024, 0.84, 0.048, 0.2, 0.17, c)
    for sx in (-1, 1):
        it.box(sx * 0.395, 0.025, 0.11, 0.051, 0.37, 0.035, c2)
    solid = [(0.4 * math.cos(math.radians(15 * i)), 0.05 + 0.4 * math.sin(math.radians(15 * i))) for i in range(13)]
    it.poly("y", solid, 0.17, 0.04, c2)
    it.poly("y", [(x * 0.93, 0.05 + (q - 0.05) * 0.93) for x, q in solid], 0.2, 0.125, WATER, top=WATER_TOP)
    it.p("sphere", 0, z + 0.34, 0.13, 0.13, 0.315, 0.022, FOAM)
    it.p("loft", 0, 0.06, 0.12, 0.1, 0.0, 0.17, c, tx=0, tz=0.2, tw=0.4, td=0.38)
    return it.done(["water feature", "wall fountain", "mask", "gargoyle", "courtyard", "stone"], {"body": ("main", c, c2)}, mount="wall", wall_y=0.35, electric=True)


def millstone() -> W:
    it = W("millstone_fountain", "Millstone bubbling fountain")
    it.disc(0, 0, 1.24, 0.0, 0.045, "#6b6862")
    c = "#a59c8a"
    it.lathe(0, 0, 0.9, 0.9, 0.03, 0.2, c, profile=[[0.95, 0], [1, 0.1], [1, 0.88], [0.96, 1], [0.2, 1], [0.19, 0.3]])
    y = 0.23
    for k in range(12):  # the furrows cut in its face
        a = TAU * k / 12 + 0.13
        q = a + 0.35
        x, z = 0.265 * math.cos(a), 0.265 * math.sin(a)
        it.box(x, z, 0.31 if k % 2 == 0 else 0.23, 0.02, y - 0.004, 0.0055, "#6f6757", rot=round(math.degrees(q), 1))
    it.disc(0, 0, 0.17, 0.12, 0.105, WATER, top=WATER_TOP)
    it.lathe(0, 0, 0.36, 0.36, y + 0.0005, 0.006, FALL, profile=[[1, 0], [0.8, 1], [0, 1]])
    it.lathe(0, 0, 0.17, 0.17, y + 0.004, 0.14, FOAM, profile=[[1, 0], [0.75, 0.25], [0.6, 0.7], [0.4, 0.95], [0, 1]], bind=FLOW)
    for a in (20, 75, 130, 200, 290):  # water running over the edge
        m = math.radians(a)
        it.box(0.31 * math.cos(m), 0.31 * math.sin(m), 0.27, 0.05, y + 0.001, 0.0035, FALL, rot=a)
        R = 0.45 * (math.cos(math.radians(15)) / math.cos(math.radians((a % 30) - 15)))
        it.box(R * math.cos(m), R * math.sin(m), 0.014, 0.05, 0.04, y - 0.036, FALL, rot=a)
    stones(it, [(p[1], p[2]) for p in around(19, 0.545, 0.1)], 0.12, 0.155, h=0.7, cols=("#8f8c86", "#a8a59e", "#6f6d69", "#c4c0b6"))
    return it.done(["water feature", "grinding stone", "pebble pool", "self-contained", "mill wheel", "bubbler"], {"body": ("main", c)}, sym="circle", electric=True, slots=[PUMP])


def rock_cascade() -> W:
    it = W("rock_cascade_three_pools", "Rock cascade with three shallow pools")
    r = rng("cascade")
    pools = ((-0.12, -0.62, 0.42, 0.3, 0.74), (0.14, -0.02, 0.5, 0.33, 0.42), (-0.05, 0.66, 0.68, 0.4, 0.1))
    for i, (x, z, rx, rz, y) in enumerate(pools):
        n = 11
        out = [((rx + 0.12) * r.uniform(0.95, 1.1), (rz + 0.1) * r.uniform(0.95, 1.1), TAU * k / n) for k in range(n)]
        it.poly("y", [(x + a * math.cos(q), z + b * math.sin(q)) for a, b, q in out], 0.0, y - 0.03 if y > 0.2 else 0.06, (STONE3, STONE2, "#6f6c65")[i])
        it.poly("y", [(x + rx * math.cos(TAU * k / n), z + rz * math.sin(TAU * k / n)) for k in range(n)], y - 0.045 if y > 0.2 else 0.055, 0.05, WATER, top=WATER_TOP)
        # stones round the rim, open where the water leaves at the front
        m = 11 if i < 2 else 14
        for k in range(m):
            q = 90 + 360 * (k + 0.5) / m
            if i < 2 and (abs(q - 90) < 25 or abs(q - 450) < 25):
                continue
            q = math.radians(q)
            s = r.uniform(0.2, 0.27) if i < 2 else r.uniform(0.18, 0.25)
            base = max(0.0, y - 0.12)
            it.rbox(x + (rx + 0.03) * math.cos(q), z + (rz + 0.03) * math.sin(q), s * 1.2, s, base, y - base + r.uniform(0.04, 0.1), (STONE, STONE2, STONE3)[k % 3], r=0.42, rot=round((math.degrees(q) + r.uniform(60, 120)) % 360, 1))
    for (x, z, _rx, rz, y), (_x2, z2, _r2, _rz2, y2) in pairwise(pools):  # the falls between them
        zl = z + rz
        edge = max(zl + 0.14, z2 - _rz2 + 0.1)
        it.rbox(x, zl + 0.03, 0.34, 0.2, y - 0.13, 0.12, STONE3, r=0.2)
        path = [(zl - 0.05, y + 0.012), (zl + 0.1, y + 0.012), (edge, y - 0.05), (edge + 0.035, (y + y2) / 2), (edge + 0.045, y2)]
        it.poly("x", band(path, 0.018), x, 0.26, FALL)
        for dx, w in ((-0.07, 0.035), (0.06, 0.05)):
            it.poly("x", band(path, 0.026), x + dx, w, FOAM)
        it.p("sphere", x, edge + 0.05, 0.36, 0.17, y2 - 0.012, 0.045, FOAM)
    it.p("sphere", 0.32, -1.0, 0.4, 0.34, 0.0, 0.86, STONE2, rot=20)
    it.p("sphere", -0.5, -0.98, 0.42, 0.34, 0.0, 0.7, STONE3, rot=-30)
    for x, z in ((0.72, 0.1), (-0.55, 0.05)):  # ferns between the rocks
        for k in range(5):
            it.blade(x, z, 0.25 if x < 0 else 0.0, TAU * k / 5 + 0.4, 0.15, 0.32, 0.03, LEAF2 if k % 2 else LEAF, tip=0.05)
    return it.done(["waterfall", "rockery", "stream", "natural pond", "water feature", "stepped"], None, electric=True, room=["garden"])


# ------------------------------------------------------------------------------------------ pond equipment and details


def footbridge() -> W:
    it = W("footbridge_arched_timber", "Arched timber footbridge")
    L2, rise, wide = 1.3, 0.34, 0.92
    R = (L2 * L2 + rise * rise) / (2 * rise)
    y0 = 0.17

    def top(x: float) -> float:
        return y0 + math.sqrt(R * R - x * x) - (R - rise)

    n = 15
    for k in range(n):  # boards, each lying at the slope of the arch
        x = -L2 + 2 * L2 * (k + 0.5) / n
        h = 0.5 * 2 * L2 / n * 0.92
        it.poly("z", band([(x - h, top(x - h)), (x + h, top(x + h))], 0.032), 0, wide + 0.06, TIMBER2 if k % 2 else TIMBER)
    xs = [-L2 + 2 * L2 * i / 10 for i in range(11)]
    for s in (-1, 1):
        z = s * (wide / 2 - 0.05)
        it.poly("z", [(x, max(0.0, top(x) - 0.018)) for x in xs] + [(x, max(0.0, top(x) - 0.17)) for x in xs[::-1]], z, 0.07, TIMBER_DARK)
        zr = s * (wide / 2 + 0.055)
        for x in (-1.12, -0.4, 0.4, 1.12):
            it.box(x, zr, 0.07, 0.05, top(x) - 0.13, 0.13 + 0.72, TIMBER_DARK)
        rail = [-1.24 + 2.48 * i / 10 for i in range(11)]
        it.poly("z", band([(x, top(x) + 0.75) for x in rail], 0.05), zr, 0.095, TIMBER)
        it.poly("z", band([(x, top(x) + 0.42) for x in rail], 0.07), zr - s * 0.002, 0.028, TIMBER2)
    for s in (-1, 1):
        it.box(s * (L2 - 0.02), 0, 0.2, wide + 0.12, 0.0, 0.09, STONE2)  # footings
    for k in range(9):
        x = -L2 + 2 * L2 * (k + 1) / 10
        it.sym("line", x, -wide / 2, x, wide / 2)
    return it.done(["garden bridge", "pond bridge", "Japanese garden", "stream crossing", "wooden bridge", "handrail"], {"wood": ("wood", TIMBER, TIMBER2), "accent": ("frame", TIMBER_DARK)}, room=["garden"])


def drum_filter() -> W:
    it = W("koi_drum_filter_cabinet", "Koi pond drum filter cabinet")
    w, d, h = 0.95, 0.7, 0.62
    body = "#5d666e"
    for sx in (-1, 1):
        for sz in (-1, 1):
            it.box(sx * (w / 2 - 0.06), sz * (d / 2 - 0.06), 0.07, 0.07, 0, 0.06, BLACK)
    it.box(0, 0, w - 0.02, d - 0.02, 0.05, 0.26, body)
    it.frame(w, d, 0.03, 0.05, h - 0.05, body)
    it.frame(w + 0.04, d + 0.04, 0.055, h, 0.03, "#2b2f33")
    it.box(0, 0, w - 0.05, d - 0.05, 0.3, 0.12, WATER, top=WATER_TOP)
    turn = {"slot": "running", "kind": "spin", "axis": "x", "amount": 8}
    y = 0.5
    it.cylx(-0.02, 0.02, 0.62, 0.44, y, "#cfd6da", bind=turn)  # the drum with its fine screen
    for x in (-0.33, -0.12, 0.08, 0.29):
        it.cylx(x, 0.02, 0.03, 0.46, y, "#2f7fb8", bind=turn)
    for k in range(3):  # bars that hold the screen
        it.poly("x", [(q[0] * 0.2255 + 0.02, q[1] * 0.2255 + y) for q in ((math.cos(a + e), math.sin(a + e)) for a in (TAU * k / 6, TAU * k / 6 + math.pi) for e in (-0.06, 0.06))], -0.02, 0.62, "#8f9aa1", bind=turn)
    it.cylx(0, 0.02, w - 0.06, 0.05, y, STEEL)
    it.cylx(0, -0.24, w - 0.08, 0.035, h + 0.1, STEEL)  # spray bar
    for x in (-0.25, -0.08, 0.09, 0.26):
        it.poly("x", bar((-0.235, h + 0.1), (-0.17, h + 0.035), 0.022), x, 0.022, BLACK)
    for sx in (-1, 1):
        it.box(sx * (w / 2 - 0.045), -0.24, 0.02, 0.05, h - 0.05, 0.17, STEEL)
    # clear hood
    it.loft(0, 0, w - 0.01, d - 0.01, h + 0.03, 0.2, GLASS, tw=w - 0.12, td=d - 0.18)
    it.box(0, 0, 0.24, 0.05, h + 0.229, 0.025, BLACK)
    # inlet and outlets, controls
    for x, z, dia in ((-1, -0.14, 0.11), (-1, 0.14, 0.11), (1, 0.0, 0.11)):
        it.cylx(x * (w / 2 + 0.07), z, 0.16, dia, 0.19, STEEL_DARK)
        it.cylx(x * (w / 2 + 0.03), z, 0.05, dia + 0.03, 0.19, BLACK)
    it.cylz(0.3, d / 2 + 0.05, 0.12, 0.075, 0.15, "#b5642f")  # waste
    it.rbox(-0.2, d / 2 + 0.03, 0.26, 0.07, 0.25, 0.28, WHITE, r=0.2)
    it.box(-0.2, d / 2 + 0.066, 0.16, 0.004, 0.42, 0.07, "#1d3340")
    for k, c in enumerate(("#3dff8a", "#e8ecee", RED)):
        it.cylz(-0.26 + 0.06 * k, d / 2 + 0.068, 0.01, 0.028, 0.35, c)
    return it.done(["pond filter", "filtration", "fish pond", "pump house", "clean water", "self-cleaning"], {"body": ("main", body)}, electric=True, slots=[{"id": "running", "kind": "power"}], room=["garden", "shed"])


def air_pump() -> W:
    it = W("pond_air_pump_twin", "Pond air pump with twin hoses")
    green = "#3f6b57"
    for sx in (-1, 1):
        for sz in (-1, 1):
            it.post(sx * 0.09, sz * 0.07 - 0.12, 0.03, 0, 0.022, BLACK)
    it.rbox(0, -0.12, 0.26, 0.2, 0.018, 0.075, BLACK, r=0.3)
    it.rbox(0, -0.12, 0.27, 0.21, 0.088, 0.085, green, r=0.4)
    for k in range(7):  # cooling ribs
        it.rbox(-0.09 + 0.03 * k, -0.12, 0.012, 0.18, 0.15, 0.034, green, r=0.4)
    it.cylx(0, -0.005, 0.12, 0.026, 0.055, STEEL_DARK)  # outlet with two taps
    for s in (-1, 1):
        x = s * 0.045
        it.cylz(x, 0.02, 0.06, 0.018, 0.055, STEEL)
        it.post(x, 0.015, 0.012, 0.06, 0.03, STEEL)
        it.box(x, 0.015, 0.034, 0.01, 0.086, 0.008, RED)
        it.poly("x", band([(0.045, 0.055), (0.075, 0.05), (0.095, 0.03), (0.12, 0.008)], 0.014), x, 0.014, "#a9d3e4")
        path = bezier((x, 0.115), (x + s * 0.02, 0.32), (s * 0.24, 0.36), 9)
        it.poly("y", band(path, 0.014), 0.001, 0.014, "#a9d3e4")
        sx, sz = s * 0.29, 0.37
        it.lathe(sx, sz, 0.12, 0.12, 0.0, 0.035, "#8fa9c0", profile=[[0.85, 0], [1, 0.3], [0.9, 1], [0, 1]])  # air stone
        it.post(sx - s * 0.062, sz, 0.02, 0.0, 0.018, STEEL_DARK)
        for u, v, y, q in ((0.02, 0.01, 0.028, 0.024), (-0.02, 0.02, 0.03, 0.02), (0.0, -0.022, 0.029, 0.026), (0.015, 0.0, 0.044, 0.028), (-0.012, 0.006, 0.046, 0.022)):
            it.p("sphere", sx + u, sz + v, q, q, y, q, FOAM)
    it.poly("y", band(bezier((-0.13, -0.14), (-0.26, -0.13), (-0.3, -0.24), 7), 0.012), 0.022, 0.012, BLACK)  # mains cable
    return it.done(["aerator", "oxygen", "air stone", "koi", "fish pond", "blower"], {"body": ("main", green)}, electric=True, room=["garden", "shed"], sym="rect")


def uv_clarifier() -> W:
    it = W("pond_uv_clarifier", "External UV pond clarifier")
    y, r = 0.2, 0.15
    uv = {"slot": "lights", "kind": "glow"}
    it.box(0, 0, 0.74, 0.16, 0.0, 0.025, STONE2)
    for x in (-0.24, 0.24):  # brackets
        it.box(x, 0, 0.04, 0.12, 0.025, 0.12, STEEL)
        it.cylx(x, 0, 0.045, r + 0.016, y, STEEL)
    it.cylx(0, 0, 0.62, r, y, BLACK)
    it.cylx(0, 0, 0.16, r + 0.012, y, "#8f7cff", bind=uv)  # window that shows the lamp burns
    for x in (-0.09, 0.09):
        it.cylx(x, 0, 0.02, r + 0.024, y, "#3a3d42")
    for s in (-1, 1):  # end caps with ribs, hose tails on top
        it.cylx(s * 0.335, 0, 0.06, r + 0.03, y, "#2f6fa3")
        it.cylx(s * 0.375, 0, 0.03, r - 0.03, y, "#2f6fa3")
        x = s * 0.17
        it.post(x, 0, 0.07, y + 0.05, 0.05, "#3a3d42")
        it.post(x, 0, 0.05, y + 0.1, 0.05, "#3a3d42")
        it.post(x, 0, 0.056, y + 0.115, 0.012, "#3a3d42")
        path = bezier((x, y + 0.14), (x, y + 0.27), (s * 0.4, y + 0.25), 6)
        it.poly("z", band(path, 0.046), 0, 0.046, "#5b6a4e")
        it.post(x, 0, 0.06, y + 0.143, 0.016, STEEL)
    it.rbox(0.0, 0.112, 0.2, 0.06, y - 0.115, 0.1, "#3a3d42", r=0.25)  # ballast
    it.box(0.0, 0.1435, 0.14, 0.003, y - 0.09, 0.05, YELLOW)
    it.poly("z", [(-0.018, y - 0.085), (0.018, y - 0.085), (0, y - 0.05)], 0.146, 0.003, BLACK)
    it.poly("y", band(bezier((0.095, 0.115), (0.2, 0.12), (0.4, 0.14), 6), 0.012), 0.0, 0.012, BLACK)
    it.box(0.0, 0.112, 0.05, 0.03, 0.02, y - 0.13, "#3a3d42")
    it.post(0.095, 0.112, 0.014, 0.0, y - 0.09, BLACK)
    return it.done(["algae", "green water", "steriliser", "ultraviolet", "koi", "pond filter"], {"accent": ("second", "#2f6fa3")}, electric=True, slots=[{"id": "lights", "kind": "glow", "name": {"en": "Lamp"}}], room=["garden", "shed"])


def pond_skimmer() -> W:
    it = W("pond_skimmer_floating", "Floating pond skimmer basket")
    it.lathe(0, 0, 0.26, 0.26, 0.0, 0.1, "#2f3338", profile=[[0.8, 0], [1, 0.15], [1, 0.8], [0.7, 1], [0, 1]])  # pump below
    for a, x, z in around(10, 0.13, 0.3):
        it.box(x * 0.985, z * 0.985, 0.006, 0.02, 0.018, 0.055, "#5a6068", rot=round(math.degrees(a), 1))
    it.post(0, 0, 0.17, 0.09, 0.06, "#4a4f55")
    it.lathe(0, 0, 0.3, 0.3, 0.14, 0.13, "#3a3f45", profile=[[0.45, 0], [0.9, 0.4], [1, 1], [0.93, 1], [0.85, 0.42], [0, 0.42]])
    it.torus(0, 0, 0.46, 0.085, 0.18, 0.085, BLUE)  # float
    for a, x, z in around(4, 0.17, math.pi / 4):  # arms between float and body
        it.box(x, z, 0.09, 0.03, 0.225, 0.014, "#4a4f55", rot=round(math.degrees(a), 1))
    # the basket with its bars, and leaves in it
    for _a, x, z in around(12, 0.112, 0.1):
        it.rib(x * 0.8, z * 0.8, 0.2, x, z, 0.295, 0.008, WHITE, rot=0)
    it.ring(11, 0.122, 0.107, 0.29, 0.012, WHITE)
    it.water(0, 0, 0.2, 0.195, 0.045)
    for k, (x, z, q, c) in enumerate(((0.03, 0.03, 20, "#c98a2b"), (-0.04, 0.02, 130, "#a8552a"), (0.0, -0.045, 75, "#8a9a3a"), (-0.01, 0.05, 200, "#d9b13b"))):
        m = math.radians(q)
        shape = ((0.055, 0), (0.016, 0.028), (-0.034, 0.018), (-0.055, 0), (-0.034, -0.018), (0.016, -0.028))
        it.poly("y", [(x + u * math.cos(m) - v * math.sin(m), z + u * math.sin(m) + v * math.cos(m)) for u, v in shape], 0.237 + 0.004 * k, 0.006, c)
    it.poly("x", arc(0, 0.295, 0.115, 0.103, 0, 180, 10), 0, 0.014, WHITE)  # lifting handle
    it.cylz(0, -0.19, 0.18, 0.04, 0.05, "#4a4f55")
    for k in range(3):  # ribbed hose
        it.cylz(0, -0.27 + 0.04 * k, 0.014, 0.048, 0.05, BLACK)
    return it.done(["leaf catcher", "surface skimmer", "pond pump", "leaves", "koi", "pond cleaning"], {"accent": ("second", BLUE)}, sym="circle", electric=True, room=["garden"])


def pond_deck() -> W:
    it = W("pond_inspection_deck", "Pond inspection deck that projects over the water")
    w, d, y = 1.5, 2.1, 0.42
    n = 14
    for k in range(n):
        it.box(0, -d / 2 + d * (k + 0.5) / n, w, d / n - 0.012, y, 0.032, TIMBER2 if k % 2 else TIMBER)
    for x in (-w / 2 + 0.08, w / 2 - 0.08):
        it.box(x, 0, 0.06, d - 0.03, y - 0.15, 0.149, TIMBER_DARK)  # joists run out over the water
    it.box(0, d / 2 - 0.045, w - 0.24, 0.05, y - 0.14, 0.138, TIMBER_DARK)
    for sx in (-1, 1):
        x = sx * (w / 2 - 0.08)
        it.box(x, -d / 2 + 0.12, 0.1, 0.1, 0, y - 0.15, TIMBER_DARK)  # posts, all on the bank
        it.box(x, -0.12, 0.1, 0.1, 0, y - 0.15, TIMBER_DARK)
        it.poly("x", bar((-0.1, 0.05), (0.55, y - 0.14), 0.07), x, 0.06, TIMBER_DARK)  # strut
        for z in (-d / 2 + 0.12, -0.12, d / 2 - 0.09):
            it.box(sx * (w / 2 + 0.035), z, 0.07, 0.07, y - 0.12, 1.02, TIMBER_DARK)
            it.p("sphere", sx * (w / 2 + 0.035), z, 0.085, 0.085, y + 0.88, 0.085, TIMBER)
        for z0, z1 in ((-d / 2 + 0.12, -0.12), (-0.12, d / 2 - 0.09)):  # rope that sags between them
            m = (z0 + z1) / 2
            it.poly("x", band(bezier((z0, y + 0.8), (m, y + 0.58), (z1, y + 0.8), 7), 0.03), sx * (w / 2 + 0.035), 0.03, "#cdbb8f")
    it.box(0, -0.12, w - 0.2, 0.08, y - 0.14, 0.138, TIMBER_DARK)
    it.box(0, -d / 2 - 0.17, w - 0.2, 0.3, 0.0, 0.2, TIMBER_DARK)  # step
    for k in range(2):
        it.box(0, -d / 2 - 0.245 + 0.15 * k, w - 0.16, 0.14, 0.2, 0.03, TIMBER)
    it.box(0, d / 2 + 0.015, w, 0.03, y - 0.1, 0.13, TIMBER)  # front board, over the water
    # a landing net against the rail
    for k in range(6):
        it.sym("line", -w / 2, -d / 2 + d * (k + 1) / 7, w / 2, -d / 2 + d * (k + 1) / 7)
    return it.done(["jetty", "pier", "viewing platform", "pontoon", "dipping platform", "decking"], {"wood": ("wood", TIMBER, TIMBER2), "accent": ("frame", TIMBER_DARK)}, surface=True, room=["garden"])


def escape_ramp() -> W:
    it = W("wildlife_ramp_pond", "Wildlife escape ramp at the pond edge")
    # a bay of the pond (it slips under the water of a pond beside it) with its stone edge behind
    it.poly("y", [(0.62 * math.cos(math.radians(a)), -0.12 + 0.72 * math.sin(math.radians(a))) for a in range(0, 181, 15)], 0.0, 0.045, WATER, top=WATER_TOP)
    stones(it, [(-0.62, 0.0), (-0.56, 0.2), (0.62, 0.02), (0.57, 0.22)], 0.2, 0.25, h=0.6)
    for x, s, c in ((-0.52, 0.32, STONE2), (-0.24, 0.3, STONE), (0.28, 0.32, STONE3), (0.55, 0.3, STONE)):
        it.rbox(x, -0.28, s, 0.3, 0.0, 0.24, c, r=0.3)
    it.rbox(0.02, -0.3, 0.32, 0.3, 0.0, 0.225, STONE2, r=0.2)
    # the ramp: two boards with cross battens, down into the water
    p0, p1 = (-0.3, 0.245), (0.52, 0.035)
    for s in (-1, 1):
        it.poly("x", bar(p0, p1, 0.026), s * 0.072, 0.138, TIMBER if s < 0 else TIMBER2)
    for k in range(9):
        f = (k + 0.7) / 9.3
        z, y = p0[0] + (p1[0] - p0[0]) * f, p0[1] + (p1[1] - p0[1]) * f
        it.poly("x", [(z - 0.014, y + 0.014), (z + 0.014, y + 0.007), (z + 0.018, y + 0.028), (z - 0.01, y + 0.035)], 0, 0.27, TIMBER_DARK)
    # a hedgehog that is out, on the stone beside the ramp
    hx, hz, hy = 0.32, -0.24, 0.225
    it.lathe(hx, hz, 0.26, 0.18, hy, 0.15, "#5d4734", profile=[[0.8, 0], [1, 0.3], [0.85, 0.7], [0.45, 0.95], [0, 1]])
    for k in range(12):  # its spines, in two rows
        a = TAU * k / 12
        up = k % 2
        c, q = math.cos(a), math.sin(a)
        u, v = (0.055, 0.04) if up else (0.1, 0.07)
        y = hy + (0.115 if up else 0.075)
        it.rib(hx + u * c, hz + v * q, y, hx + u * 1.35 * c - 0.012, hz + v * 1.35 * q, y + 0.055, 0.028, "#8a7154", t1=0.003)
    it.p("sphere", hx - 0.115, hz, 0.1, 0.11, hy + 0.012, 0.1, "#d3b48a")  # face
    it.loft(hx - 0.155, hz, 0.06, 0.05, hy + 0.03, 0.035, "#d3b48a", tx=hx - 0.15, tz=hz, tw=0.05, td=0.035)
    it.p("sphere", hx - 0.19, hz, 0.024, 0.024, hy + 0.04, 0.024, BLACK)
    for sz in (-1, 1):
        it.p("sphere", hx - 0.148, hz + sz * 0.032, 0.017, 0.017, hy + 0.068, 0.017, BLACK)
        it.p("sphere", hx - 0.1, hz + sz * 0.05, 0.03, 0.022, hy + 0.09, 0.035, "#b8946a")
        it.p("sphere", hx - 0.07, hz + sz * 0.05, 0.05, 0.035, hy - 0.004, 0.025, "#b8946a")
    for k in range(6):  # sedge beside it
        it.blade(0.6, -0.38, 0.2, TAU * k / 6, 0.09, 0.26 + 0.03 * k, 0.02, LEAF2 if k % 2 else LEAF)
    return it.done(["hedgehog", "frog", "wildlife pond", "animal rescue", "climb out", "nature garden"], {"wood": ("wood", TIMBER, TIMBER2)}, room=["garden"])


def pond_net() -> W:
    it = W("pond_net_curved_frame", "Protective net on a curved frame")
    half, d, top = 0.95, 2.2, 0.62
    pipe, net = "#3f7a4a", "#4b5a50"

    def hoop(r: float) -> list[tuple[float, float]]:
        return [((half + r) * math.cos(math.radians(a)), 0.02 + (top + r) * math.sin(math.radians(a))) for a in range(0, 181, 18)]

    def ribbon(t: float, r: float = 0.0) -> list[tuple[float, float]]:
        return hoop(r + t / 2) + hoop(r - t / 2)[::-1]

    n = 4
    for k in range(n):
        it.poly("z", ribbon(0.03), -d / 2 + 0.02 + (d - 0.04) * k / (n - 1), 0.03, pipe)
    for k in range(17):  # the net: threads across ...
        z = -d / 2 + 0.02 + (d - 0.04) * (k + 0.5) / 17
        it.poly("z", ribbon(0.006, 0.016), z, 0.006, net)
    for a in range(12, 180, 12):  # ... and along
        x, y = (half + 0.02) * math.cos(math.radians(a)), 0.02 + (top + 0.02) * math.sin(math.radians(a))
        it.box(x, 0, 0.006, d - 0.01, y - 0.003, 0.006, net)
    it.cylz(0, 0, d - 0.02, 0.026, top + 0.012, pipe)  # ridge
    it.frame(2 * half + 0.04, d, 0.03, 0.0, 0.03, pipe)
    for s in (-1, 1):  # the ends: threads in a grille
        for k in range(1, 6):
            x = -half + 2 * half * k / 6
            it.box(x, s * (d / 2 - 0.02), 0.006, 0.006, 0.02, top * math.sqrt(1 - (x / half) ** 2), net)
        for q in (0.2, 0.4):
            it.box(0, s * (d / 2 - 0.02), 2 * half * math.sqrt(1 - (q / top) ** 2), 0.006, q, 0.006, net)
    for k in range(4):
        it.sym("line", -half, -d / 2 + d * (k + 0.5) / 4, half, -d / 2 + d * (k + 0.5) / 4)
        it.sym("line", -half + 2 * half * (k + 0.5) / 4, -d / 2, -half + 2 * half * (k + 0.5) / 4, d / 2)
    return it.done(["pond cover", "heron", "leaf net", "fish protection", "hoops", "netting"], {"accent": ("frame", pipe)}, room=["garden"])


def duck_house() -> W:
    it = W("duck_house_floating", "Floating duck house with a pitched roof")
    w, d = 0.95, 1.15
    for sx in (-1, 1):  # floats
        it.cylz(sx * 0.33, 0, d - 0.06, 0.16, 0.08, "#33506b")
    n = 9
    for k in range(n):
        it.box(0, -d / 2 + d * (k + 0.5) / n, w, d / n - 0.01, 0.16, 0.025, GREY_WOOD2 if k % 2 else GREY_WOOD)
    y, a, b, zc = 0.185, 0.3, 0.29, -0.2  # half width, half depth and middle of the house
    wall, trim = "#8fa58b", "#f0ece0"
    ye, yr = y + 0.36, y + 0.6
    it.box(0, zc - b + 0.0125, 2 * a - 0.052, 0.025, y, ye - y, wall)
    for sx in (-1, 1):
        it.box(sx * (a - 0.0125), zc, 0.025, 2 * b, y, ye - y, wall)
        it.box(sx * (a - 0.01), zc + b - 0.01, 0.05, 0.035, y, ye - y, trim)
        it.box(sx * (a / 2 + 0.06), zc + b - 0.0125, a - 0.12 - 0.026, 0.025, y, ye - y, wall)
    door = [(-0.13, y + 0.2), *[(0.13 * math.cos(math.radians(q)), y + 0.2 + 0.12 * math.sin(math.radians(q))) for q in (150, 120, 90, 60, 30)], (0.13, y + 0.2)]
    it.poly("z", [(-a + 0.025, ye - 0.03), *door, (a - 0.025, ye - 0.03), (a - 0.025, ye), (0, yr - 0.02), (-a + 0.025, ye)], zc + b - 0.0125, 0.024, wall)  # gable over the arched door
    it.poly("z", [(-a + 0.02, ye), (a - 0.02, ye), (0, yr - 0.02)], zc - b + 0.0125, 0.024, wall)
    it.poly("z", band(door, 0.024), zc + b + 0.003, 0.014, trim)
    it.box(0, zc, 0.5, 0.5, y, 0.03, "#d8b95e")  # straw
    for s in (-1, 1):  # shingled roof, three courses a side
        for k in range(3):
            f0, f1 = k / 3 - 0.02, (k + 1) / 3
            x0, y0 = s * (a + 0.08) * (1 - f0), ye - 0.055 + (yr - ye + 0.055) * f0
            x1, y1 = s * (a + 0.08) * (1 - f1), ye - 0.055 + (yr - ye + 0.055) * f1
            e = 0.012
            it.poly("z", [(x0, y0 + e), (x1, y1), (x1, y1 + 0.02), (x0, y0 + 0.022 + e)], zc, 2 * b + 0.16, "#7a5a40" if k % 2 else "#6b4e37")
    it.cylz(0, zc, 2 * b + 0.18, 0.045, yr + 0.012, "#5b4230")
    it.poly("x", bar((d / 2 - 0.02, 0.172), (d / 2 + 0.34, 0.02), 0.022), 0.22, 0.22, GREY_WOOD)  # ramp to the water
    for k in range(4):
        f = (k + 0.6) / 4
        it.box(0.22, d / 2 - 0.02 + 0.36 * f, 0.22, 0.014, 0.178 - 0.152 * f, 0.016, TIMBER_DARK)
    # a mallard on the deck
    x, z, q = -0.24, 0.32, 0.172
    it.p("sphere", x, z, 0.26, 0.14, q + 0.01, 0.13, "#9b9488")
    it.p("sphere", x + 0.085, z, 0.12, 0.125, q + 0.03, 0.11, "#6b4326")
    it.p("loft", x - 0.12, z, 0.07, 0.06, q + 0.07, 0.05, "#2f2b28", tx=x - 0.165, tz=z, tw=0.012, td=0.03)
    it.post(x + 0.115, z, 0.05, q + 0.1, 0.07, "#1f6b45")
    it.post(x + 0.115, z, 0.054, q + 0.115, 0.012, WHITE)
    it.p("sphere", x + 0.122, z, 0.085, 0.07, q + 0.145, 0.07, "#1f6b45")
    it.loft(x + 0.178, z, 0.055, 0.035, q + 0.165, 0.016, "#e3b22f", tw=0.045, td=0.03)
    it.sym("line", 0, zc - b - 0.08, 0, zc + b + 0.08)
    it.sym("rect", 0, zc, 2 * a + 0.16, 2 * b + 0.16)
    return it.done(["duck island", "mallard", "nesting", "waterfowl", "pond", "bird house"], {"body": ("main", wall), "accent": ("second", "#7a5a40", "#6b4e37")}, room=["garden"])


def waterwheel() -> W:
    it = W("waterwheel_timber_channel", "Small timber waterwheel and channel")
    turn = {"slot": "running", "kind": "spin", "axis": "z", "amount": 10}
    R, cy, cx = 0.44, 0.56, 0.3
    # trough below with its water
    it.frame(1.24, 0.6, 0.05, 0.0, 0.17, TIMBER_DARK, cx=cx)
    it.box(cx, 0, 1.15, 0.51, 0.004, 0.1, WATER, top=WATER_TOP)
    for z in (-0.13, 0.13):  # the two rims
        it.poly("z", [(cx + q[0], cy + q[1]) for q in arc(0, 0, R - 0.03, R - 0.1, 0, 359.9, 11)], z, 0.03, TIMBER, bind=turn)
    for k in range(12):  # paddles
        a = TAU * k / 12 + 0.1
        p0, p1 = (cx + (R - 0.15) * math.cos(a), cy + (R - 0.15) * math.sin(a)), (cx + R * math.cos(a), cy + R * math.sin(a))
        it.poly("z", bar(p0, p1, 0.02), 0, 0.23, TIMBER2, bind=turn)
    for k in range(3):  # spokes, both sides
        a = TAU * k / 6
        c, s = (R - 0.07) * math.cos(a), (R - 0.07) * math.sin(a)
        for z in (-0.13, 0.13):
            it.poly("z", bar((cx - c, cy - s), (cx + c, cy + s), 0.035), z + (0.002 * k), 0.022, TIMBER_DARK, bind=turn)
    it.cylz(cx, 0, 0.32, 0.12, cy, TIMBER_DARK, bind=turn)
    it.cylz(cx, 0, 0.62, 0.04, cy, STEEL_DARK)
    for z in (-0.26, 0.26):  # bearing trestles
        for s in (-1, 1):
            it.poly("z", bar((cx + s * 0.26, 0.1), (cx + s * 0.01, cy + 0.02), 0.055), z + 0.002 * s, 0.045, TIMBER)
        it.box(cx, z, 0.12, 0.06, cy - 0.04, 0.09, TIMBER_DARK)
    # the channel that brings the water over the top
    x0, x1 = -1.1, cx - 0.06
    yb = cy + R + 0.03
    it.box((x0 + x1) / 2, 0, x1 - x0, 0.24, yb, 0.025, TIMBER2)
    for z in (-0.11, 0.11):
        it.box((x0 + x1) / 2, z, x1 - x0, 0.025, yb + 0.02, 0.12, TIMBER)
    it.box(x0 + 0.0125, 0, 0.025, 0.196, yb + 0.02, 0.119, TIMBER_DARK)
    it.box((x0 + x1) / 2 + 0.01, 0, x1 - x0 - 0.03, 0.196, yb + 0.024, 0.055, WATER, top=WATER_TOP)
    for x in (-0.95, -0.35):  # its trestles
        for z in (-0.14, 0.14):
            it.rib(x, z * 1.6, 0.0, x, z, yb + 0.03, 0.055, TIMBER_DARK)
        it.box(x, 0, 0.045, 0.3, yb - 0.05, 0.05, TIMBER_DARK)
    fall = [(x1 - 0.06, yb + 0.066), (x1 + 0.05, yb + 0.055), (cx + 0.16, cy + R - 0.02), (cx + 0.33, cy + 0.33), (cx + R + 0.015, cy + 0.05), (cx + R + 0.03, 0.1)]
    it.poly("z", band(fall, 0.02), 0, 0.17, FALL)
    it.p("sphere", cx + R + 0.02, 0, 0.17, 0.3, 0.085, 0.05, FOAM)
    it.sym("rect", cx, 0, 2 * R, 0.29, fill=True)
    it.sym("rect", (x0 + x1) / 2, 0, x1 - x0, 0.24)
    return it.done(["water mill", "mill wheel", "flume", "water feature", "stream", "rustic"], {"wood": ("wood", TIMBER, TIMBER2), "accent": ("frame", TIMBER_DARK)}, electric=True, slots=[{"id": "running", "kind": "power"}], room=["garden"])


# --------------------------------------------------------------------------------------------------- aquatic planting


def plant(it: W, tags: list[str], leaf=(LEAF, LEAF2, LEAF3), **kw) -> W:
    return it.done(tags, {"plant": ("plant", *leaf)}, sym=kw.pop("sym", "circle"), group="plant", room=["garden"], **kw)


def lily_flower(it: W, x, z, y, r, c, c2) -> None:
    for i in range(8):
        it.blade(x, z, y, TAU * i / 8, r, r * 0.35, r * 0.5, c, tip=r * 0.2)
    for i in range(6):
        it.blade(x, z, y + 0.004, TAU * (i + 0.5) / 6, r * 0.62, r * 0.62, r * 0.44, c2, tip=r * 0.16)
    it.lathe(x, z, r * 0.5, r * 0.5, y + r * 0.1, r * 0.4, YELLOW, profile=[[0.6, 0], [1, 1], [0.5, 0.8], [0, 0.8]])


def water_lily() -> W:
    it = W("water_lily_pink", "Flowering water lily with floating pads")
    for i, (x, z, r, a) in enumerate(((0.0, 0.05, 0.15, 60), (0.27, 0.1, 0.14, 200), (-0.28, 0.12, 0.15, 330), (0.13, -0.22, 0.14, 110), (-0.16, -0.2, 0.15, 260), (0.36, -0.16, 0.11, 20), (-0.4, -0.12, 0.11, 160),
                                      (0.08, 0.34, 0.13, 290), (-0.17, 0.37, 0.1, 80))):
        pad(it, x, z, 0.0, r, a, (LEAF, LEAF2, "#5c8f3f")[i % 3], h=0.006 + 0.0025 * i)
    lily_flower(it, -0.05, 0.12, 0.01, 0.13, "#ee9fc1", "#f7cbdc")
    lily_flower(it, 0.2, -0.13, 0.01, 0.115, "#ee9fc1", "#f7cbdc")
    it.post(-0.29, 0.25, 0.01, 0.0, 0.05, STEM)  # a bud
    it.lathe(-0.29, 0.25, 0.045, 0.045, 0.04, 0.07, "#e687b0", profile=[[0.4, 0], [1, 0.35], [0.6, 0.8], [0, 1]])
    return plant(it, ["pond plant", "nymphaea", "lily pad", "aquatic", "lotus", "koi pond"])


def bulrush() -> W:
    it = W("bulrush_seed_heads", "Bulrushes with brown seed heads")
    r = rng("bulrush")
    for i in range(15):
        a = TAU * i / 15 * 2.4
        q = 0.05 + 0.13 * r.random()
        it.leaf(q * math.cos(a), q * math.sin(a), 0, a, 0.12 + 0.2 * r.random(), 1.15 + 0.4 * r.random(), 0.032, (LEAF, LEAF2, "#6a9a4c")[i % 3], bend=0.6)
    for i, (x, z) in enumerate(((0.0, 0.02), (0.12, 0.08), (-0.13, 0.05), (0.07, -0.11), (-0.07, -0.1), (-0.02, 0.16), (0.2, -0.04))):
        h = 1.35 + 0.07 * ((i * 3) % 6)
        it.post(x, z, 0.014, 0, h, STEM)
        it.lathe(x, z, 0.045, 0.045, h - 0.02, 0.2, "#5a3820", profile=[[0.6, 0], [1, 0.08], [1, 0.92], [0.6, 1], [0, 1]])
        it.rib(x, z, h + 0.175, x + 0.006, z, h + 0.32, 0.011, "#b59a62", t1=0.005)
    return plant(it, ["reedmace", "cattail", "typha", "pond plant", "marginal", "reeds"], (LEAF, LEAF2, "#6a9a4c"))


def marsh_marigold() -> W:
    it = W("marsh_marigold", "Marsh marigold clump")
    r = rng("caltha")
    for i in range(12):  # kidney-shaped leaves on stalks
        a = i * 2.4
        q = 0.05 + 0.13 * math.sqrt(i / 11)
        x, z = q * math.cos(a), q * math.sin(a)
        y = 0.17 - 0.45 * q + 0.03 * r.random()
        it.rib(x * 0.3, z * 0.3, 0, x, z, y + 0.002, 0.009, STEM)
        pad(it, x + 0.02 * math.cos(a), z + 0.02 * math.sin(a), y, 0.062 + 0.012 * r.random(), math.degrees(a) + 180, (LEAF, LEAF2, LEAF3)[i % 3], cut=22)
    for i in range(9):
        a = i * 2.4 + 1
        q = 0.02 + 0.145 * math.sqrt(i / 8)
        x, z = q * math.cos(a), q * math.sin(a)
        y = 0.29 - 0.5 * q + 0.025 * r.random()
        it.rib(x * 0.4, z * 0.4, 0.0, x, z, y + 0.001, 0.008, STEM)
        flower(it, x, z, y, 0.036, 5, "#ffcf1f", "#e39a12", h=0.009, off=i, notch=0.55, cr=0.28)
    return plant(it, ["kingcup", "caltha", "pond plant", "yellow flowers", "bog garden", "marginal"], (LEAF, LEAF2, LEAF3))


def water_forget_me_not() -> W:
    it = W("water_forget_me_not", "Water forget-me-not at the pond edge")
    r = rng("myosotis")
    stones(it, [(-0.24, 0.17), (-0.07, 0.22), (0.11, 0.21), (0.27, 0.15)], 0.13, 0.17, h=0.55)
    for i in range(11):
        a = i * 2.4
        q = 0.04 + 0.2 * math.sqrt(i / 10)
        x, z = q * 1.15 * math.cos(a), q * 0.75 * math.sin(a) - 0.03
        y = 0.2 - 0.3 * q + 0.04 * r.random()
        it.rib(x * 0.4, z * 0.4 - 0.015, 0, x, z, y, 0.008, STEM)
        it.blade(x * 0.55, z * 0.55, y * 0.3, a + 0.7, 0.07, 0.05, 0.026, (LEAF2, LEAF)[i % 2], tip=0.014)
        n = 2 if i < 10 else 1
        for k in range(n):  # small blue flowers with a yellow eye
            b = a + 2.6 * k
            s = 0.021 if k else 0.0
            flower(it, x + s * math.cos(b), z + s * math.sin(b), y - 0.012 * k, 0.019, 5, "#6fb1ec" if (i + k) % 3 else "#8fc4f4", "#ffe27a" if k == 0 else None, h=0.005, off=i + k, notch=0.6, cr=0.3)
    return plant(it, ["myosotis", "pond plant", "blue flowers", "marginal", "bog garden", "stream bank"], (LEAF, LEAF2), sym="rect")


def horsetail() -> W:
    it = W("horsetail_reed_screen", "Horsetail reed screen")
    w, d, h = 1.2, 0.3, 0.32
    box = "#5a5f63"
    it.frame(w, d, 0.025, 0, h, box)
    it.frame(w + 0.012, d + 0.012, 0.035, h - 0.03, 0.036, "#4a4f53")
    it.box(0, 0, w - 0.04, d - 0.04, 0.02, h - 0.06, SOIL)
    r = rng("equisetum")
    n = 26
    for i in range(n):  # straight green canes with dark joints
        x = -w / 2 + 0.06 + (w - 0.12) * (i + 0.5) / n + r.uniform(-0.01, 0.01)
        z = (-0.075, 0.03, 0.085, -0.02)[i % 4] + r.uniform(-0.012, 0.012)
        t = 0.98 + 0.32 * r.random()
        it.lathe(x, z, 0.026, 0.026, h - 0.045, t, ("#4f8f45", "#3f7d3a", "#5c9b4c")[i % 3], profile=[[0.72, 0], [0.72, 0.24], [1, 0.25], [0.72, 0.27], [0.72, 0.49], [1, 0.5], [0.72, 0.52], [0.72, 0.74], [1, 0.75], [0.7, 0.77], [0.65, 0.96], [0, 1]])
        for q in (0.25, 0.5, 0.75) if i % 4 == 2 else ((0.5,) if i % 4 == 1 else ()):
            it.post(x, z, 0.0285, h - 0.045 + t * q - 0.004, 0.012, "#23331f")
    return plant(it, ["equisetum", "scouring rush", "privacy", "pond plant", "architectural", "planter"], ("#4f8f45", "#3f7d3a", "#5c9b4c"), sym="rect")


def pickerel() -> W:
    it = W("pickerel_weed_blue", "Pickerel weed with blue flower spikes")
    r = rng("pontederia")
    for i in range(12):  # lance leaves held up on stalks
        a = i * 2.4
        q = 0.03 + 0.06 * r.random()
        x, z = q * math.cos(a), q * math.sin(a)
        reach, h = 0.05 + 0.12 * r.random(), 0.3 + 0.16 * r.random()
        x1, z1 = x + reach * math.cos(a), z + reach * math.sin(a)
        it.rib(x, z, 0, x1, z1, h, 0.011, STEM)
        it.leaf(x1, z1, h - 0.015, a, 0.1, 0.2, 0.085, (LEAF, LEAF2, LEAF3)[i % 3], bend=0.4)
    for i, (x, z) in enumerate(((0.02, 0.06), (-0.09, 0.02), (0.1, -0.03), (-0.02, -0.1), (0.13, 0.1), (-0.13, 0.12))):
        h = 0.52 + 0.05 * ((i * 2) % 5)
        it.post(x, z, 0.012, 0, h + 0.02, STEM)
        it.lathe(x, z, 0.062, 0.062, h, 0.2, "#5f6fd6" if i % 2 else "#7483e6", profile=[[0.3, 0], [1, 0.1], [0.75, 0.2], [0.98, 0.32], [0.7, 0.42], [0.9, 0.54], [0.62, 0.64], [0.75, 0.76], [0.4, 0.88], [0, 1]])
    return plant(it, ["pontederia", "pond plant", "blue flowers", "marginal", "aquatic", "bog garden"], (LEAF, LEAF2, LEAF3))


def water_soldier() -> W:
    it = W("water_soldier_rosettes", "Water soldier rosettes")
    for j, (x, z, s, n) in enumerate(((-0.17, 0.05, 1.0, 14), (0.2, 0.1, 0.85, 13), (0.05, -0.2, 0.75, 13))):
        for i in range(n):  # stiff saw-edged leaves like the top of a pineapple
            a = i * 2.4 + j
            up = i / n
            reach, h = s * (0.2 - 0.13 * up), s * (0.055 + 0.14 * up)
            it.blade(x, z, 0.0, a, reach, h, 0.034 * s, ("#4d8a4a", "#3c7540", "#66a055")[i % 3], tip=0.005)
        if j < 2:  # white flower with three petals
            it.post(x, z, 0.008, 0.0, 0.2 * s, STEM)
            flower(it, x, z, 0.2 * s - 0.002, 0.042, 3, "#f6f6f0", YELLOW, h=0.01, off=j, cr=0.26)
    return plant(it, ["stratiotes", "water aloe", "pond plant", "floating plant", "aquatic", "spiky"], ("#4d8a4a", "#3c7540", "#66a055"))


def frogbit() -> W:
    it = W("frogbit_raft", "Raft of floating frogbit")
    r = rng("hydrocharis")
    spots: list[tuple[float, float, float]] = []
    while len(spots) < 34:
        a, q = r.uniform(0, TAU), 0.34 * math.sqrt(r.random())
        x, z, s = q * math.cos(a) * 1.2, q * math.sin(a), r.uniform(0.042, 0.06)
        if all(math.hypot(x - u, z - v) > (s + t) * 0.74 for u, v, t in spots):
            spots.append((x, z, s))
    for i, (x, z, s) in enumerate(spots):
        pad(it, x, z, 0.0, s, r.uniform(0, 360), (LEAF2, "#6aa84f", LEAF, "#7a9a48")[i % 4], h=0.005 + 0.0018 * ((i * 3) % 11), cut=20)
    for i in (3, 9, 14, 20, 27):  # white flowers with three petals and a yellow heart
        x, z, s = spots[i]
        x += s * 0.6
        it.post(x, z, 0.007, 0.0, 0.052, STEM)
        flower(it, x, z, 0.05, 0.033, 3, "#fbfbf6", YELLOW, h=0.007, off=i, notch=0.4, cr=0.3)
    return plant(it, ["hydrocharis", "pond plant", "floating plant", "lily pads", "aquatic", "wildlife pond"], (LEAF2, "#6aa84f", LEAF, "#7a9a48"))


def umbrella_grass() -> W:
    it = W("umbrella_grass_pond_basket", "Umbrella grass in a mesh pond basket")
    s0, s1, h, c = 0.24, 0.32, 0.2, "#25282b"
    it.loft(0, 0, s0 - 0.014, s0 - 0.014, 0.006, h - 0.03, SOIL, tw=s1 - 0.03, td=s1 - 0.03)
    it.box(0, 0, s0, s0, 0, 0.012, c)
    it.frame(s1 + 0.012, s1 + 0.012, 0.022, h - 0.014, 0.016, c)
    for k in range(5):  # mesh: uprights on the four sides ...
        f = -0.5 + k / 4
        for s in (-1, 1):
            it.p("loft", f * s0, s * s0 / 2, 0.008, 0.008, 0, h - 0.01, c, tx=f * s1, tz=s * s1 / 2, tw=0.008, td=0.008)
            if 0 < k < 4:
                it.p("loft", s * s0 / 2, f * s0, 0.008, 0.008, 0, h - 0.01, c, tx=s * s1 / 2, tz=f * s1, tw=0.008, td=0.008)
    for q in (0.3, 0.62):  # ... and round it
        w = s0 + (s1 - s0) * q + 0.004
        it.frame(w, w, 0.008, h * q, 0.008, c)
    it.box(0, 0, s1 - 0.036, s1 - 0.036, h - 0.03, 0.014, "#a59f92")  # gravel
    r = rng("cyperus")
    for x, z, t in ((0.0, 0.0, 0.98), (0.07, 0.05, 0.8), (-0.08, 0.03, 0.86), (0.04, -0.08, 0.72), (-0.05, -0.07, 0.62), (-0.02, 0.09, 0.56), (0.09, -0.03, 0.6)):
        x1, z1 = x * 2.6, z * 2.6
        it.rib(x, z, h - 0.03, x1, z1, t, 0.011, STEM)
        for k, (R, up) in enumerate(((0.17, 0.0), (0.12, 0.005))):  # rays like the ribs of an umbrella
            m = 11
            off = r.random()
            pts = []
            for j in range(m):
                a = off + TAU * j / m
                pts += [(x1 + R * math.cos(a), z1 + R * math.sin(a)), (x1 + 0.022 * math.cos(a + math.pi / m), z1 + 0.022 * math.sin(a + math.pi / m))]
            it.poly("y", pts, t - 0.004 + up, 0.006, (LEAF2, "#69a354")[k])
        it.lathe(x1, z1, 0.05, 0.05, t + 0.004, 0.034, "#b59a62", profile=[[0.5, 0], [1, 0.5], [0, 1]])
    return plant(it, ["cyperus", "umbrella palm", "papyrus", "pond plant", "marginal", "aquatic basket"], (LEAF2, "#69a354"))


def floating_island() -> W:
    it = W("floating_island_planter", "Floating island planter with mixed pond plants")
    r = rng("island")
    n = 12
    rim = [(0.45 * r.uniform(0.92, 1.06) * math.cos(TAU * k / n), 0.34 * r.uniform(0.92, 1.06) * math.sin(TAU * k / n)) for k in range(n)]
    it.poly("y", rim, 0.0, 0.05, "#3d4a3a")  # float
    it.poly("y", [(x * 0.97, z * 0.97) for x, z in rim], 0.05, 0.035, "#9a7a4e")  # coir mat
    it.poly("y", [(x * 0.86, z * 0.86) for x, z in rim], 0.084, 0.014, SOIL)
    y = 0.09
    for i in range(8):  # flag iris
        a = TAU * i / 8
        it.blade(-0.2 + 0.03 * math.cos(a), -0.12 + 0.03 * math.sin(a), y, a, 0.05 + 0.08 * r.random(), 0.42 + 0.2 * r.random(), 0.034, LEAF2 if i % 2 else LEAF)
    for x, z, t in ((-0.23, -0.08, 0.55), (-0.16, -0.17, 0.62), (-0.14, -0.07, 0.48)):
        it.post(x, z, 0.012, y, t, STEM)
        flower(it, x, z, y + t - 0.004, 0.06, 3, "#7a63c9", YELLOW, h=0.014, off=x * 9, cr=0.2)
        it.lathe(x, z, 0.045, 0.045, y + t + 0.012, 0.045, "#8f7ad8", profile=[[0.3, 0], [1, 0.6], [0.5, 1], [0, 1]])
    for i in range(9):  # sedge that hangs over the edge
        a = TAU * i / 9
        it.blade(0.22, -0.08, y, a, 0.17, 0.2 + 0.1 * (i % 3), 0.018, "#86a84a" if i % 2 else "#6f9640")
    for i in range(7):  # marsh marigold in front
        a = i * 2.4
        q = 0.1 * math.sqrt(i / 6)
        x, z = 0.08 + q * math.cos(a), 0.18 + q * math.sin(a)
        pad(it, x, z, y + 0.045 + 0.006 * i, 0.055, 50 * i, (LEAF, LEAF3)[i % 2], cut=22)
        it.post(x, z, 0.01, y, 0.05 + 0.006 * i, STEM)
        if i < 5:
            it.post(x + 0.02, z, 0.007, y, 0.105 + 0.005 * i, STEM)
            flower(it, x + 0.02, z, y + 0.1 + 0.005 * i, 0.03, 5, "#ffcf1f", None, h=0.01, off=i, notch=0.55)
    pad(it, -0.27, 0.14, y + 0.004, 0.07, 100, "#5c8f3f")
    pad(it, -0.3, 0.05, y + 0.0065, 0.055, 240, LEAF2)
    return plant(it, ["pond island", "wetland", "bee-friendly", "aquatic plants", "floating garden", "wildlife pond"], (LEAF, LEAF2, LEAF3))


def pond_items() -> list[Item]:
    return [koi_pond(), barrel_pond(), reflecting_pool(), rill(), basalt_columns(), tiered_fountain(), corten_bowl(), lion_spout(), millstone(), rock_cascade(),
            footbridge(), drum_filter(), air_pump(), uv_clarifier(), pond_skimmer(), pond_deck(), escape_ramp(), pond_net(), duck_house(), waterwheel(),
            water_lily(), bulrush(), marsh_marigold(), water_forget_me_not(), horsetail(), pickerel(), water_soldier(), frogbit(), umbrella_grass(), floating_island()]


def water_items() -> list[Item]:
    return pool_items() + pond_items()
