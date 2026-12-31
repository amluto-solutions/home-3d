"""Seats, shade, cooking gear and smart garden devices for the optional pack amluto.garden-living: our own designs.

    python tools/gen_garden_packs.py

`living_items()` gives 30 items at true UK sizes. Seating and shelter: a hammock chair for two under its pergola, a
round tree bench, an Adirondack chair with its footstool, a conversation pit, an arbour, a sofa with a folding hood, a
side screen, a slatted screen with planters, an inflatable cinema screen and a projector cabinet. Cooking: an egg
barbecue in its table, a smoker, a pellet grill, a griddle, an Argentinian grill, a tandoor, an ice trough, a garden
bar, a drinks dispenser and a fold-down barbecue. Smart garden and rainwater: a weather mast, a soil probe, a rain
sensor, an irrigation controller, a rain chain, a slim tank, a caged tank, a pump set, a downpipe diverter and a power
bollard.

Live parts: fires glow with a light or a switch, the mast's cups turn with the wind, tanks fill with their level, the
sensors, zones and pumps have status lights, and the cinema screen shows its media player.
"""

from __future__ import annotations

import math
import random

import gen_outdoor_living as gol
from gen_outdoor_living import arc, bar
from pack_builder import Item, let_recolour

# colours
CEDAR = "#a86f45"
CEDAR_DARK = "#8a5836"
OAK = "#b98d5c"
OAK_DARK = "#96703f"
TEAK = "#a9774a"
STONE = "#b9b2a5"
STONE_DARK = "#8f897e"
ANTHRACITE = "#3a3f44"
IRON = "#25262a"
SOOT = "#1b1c1f"
GREY = "#6f767d"
GALV = "#b4b9be"
CREAM = "#e6dcc6"
SAND = "#d3c5a8"
TERRACOTTA = "#c0623f"
TEAL = "#3f7480"
COPPER = "#b8693c"
BRASS = "#c39a45"
LEAF = "#4f7f3c"
LEAF_DARK = "#37602f"
LEAF_LIGHT = "#79a04f"
SOIL = "#4a3626"
BARK = "#6b4f3a"
EMBER = "#ff5a1a"
FLAME = "#ffb648"
CASE = "#e9ebe8"
LCD = "#a9c9b4"
WATER = "#7fbfe0"

GARDEN = ["garden", "terrace"]
FLAME_FORM = [[0, 0], [0.75, 0.12], [1, 0.32], [0.8, 0.56], [0.36, 0.84], [0, 1]]
FIRE = {"id": "fire", "kind": "glow", "name": {"en": "Fire"}}


class X(Item):
    """An item whose box is measured from its parts: every part keeps its metres and the item is centred on them."""

    fit = True

    rbox = gol.L.rbox
    post = gol.L.post
    cylx = gol.L.cylx
    cylz = gol.L.cylz
    lathe = gol.L.lathe
    loft = gol.L.loft
    poly = gol.L.poly

    def __init__(self, item_id: str, name: str, group: str = "outdoor") -> None:
        super().__init__(item_id, name, (1, 1, 1), group)
        self.plan: list[tuple] = []

    def beam(self, a: tuple[float, float, float], b: tuple[float, float, float], t: float, color: str, wide: float | None = None, **kw) -> None:
        """A straight bar between two points (x, y, z) in space, `t` thick and `wide` across."""
        dx, dy, dz = (b[i] - a[i] for i in range(3))
        flat = math.hypot(dx, dz)
        mx, mz = (a[0] + b[0]) / 2, (a[2] + b[2]) / 2
        wide = wide or t
        if flat < 1e-6:
            return self.box(mx, mz, wide, t, min(a[1], b[1]), abs(dy), color, **kw)
        turn = math.degrees(math.atan2(dz, dx))
        if abs(dx) >= abs(dz):
            axis, mid, turn = "z", mx, turn
        else:
            axis, mid, turn = "x", mz, turn - 90
        turn = (turn + 90) % 360 - 90
        low, high = a[1], b[1]
        if turn > 90 - 1e-9:  # the other way round: the same bar
            turn -= 180
            low, high = high, low
        if abs(turn) > 1e-6:
            kw["rot"] = round(turn, 2)
        self.poly(axis, bar((mid - flat / 2, low), (mid + flat / 2, high), t), mz if axis == "z" else mx, wide, color, **kw)

    def flame(self, x: float, z: float, w: float, y: float, h: float, color: str = FLAME) -> None:
        self.lathe(x, z, w, w, y, h, color, FLAME_FORM, bind={"slot": "fire", "kind": "glow", "flicker": True})

    def leaves(self, x: float, z: float, y: float, h: float, spread: float, n: int, colours: tuple[str, ...], seed: str, blade: float = 0.022) -> None:
        """A tuft of `n` blades that lean out of one point."""
        r = random.Random(seed)
        for i in range(n):
            a = 2 * math.pi * i / n + r.uniform(-0.2, 0.2)
            out = spread * r.uniform(0.55, 1)
            tall = h * r.uniform(0.7, 1)
            cx, cz = x + 0.012 * math.cos(a), z + 0.012 * math.sin(a)
            self.loft(cx, cz, blade, blade, y, tall, colours[i % len(colours)], tx=x + out * math.cos(a), tz=z + out * math.sin(a), tw=0.006, td=0.006)

    def _refit(self) -> None:
        x0 = z0 = y0 = 1e9
        x1 = z1 = y1 = -1e9
        for part, shape, cx, cz, w, d, y, h, tx, tz, tw, td in self._raw:
            a = math.radians(part.get("rot", 0))
            ew = abs(w * math.cos(a)) + abs(d * math.sin(a))
            ed = abs(w * math.sin(a)) + abs(d * math.cos(a))
            spans = [(cx, cz, ew, ed)]
            if shape == "loft":
                spans.append((cx if tx is None else tx, cz if tz is None else tz, w if tw is None else tw, d if td is None else td))
            for px, pz, pw, pd in spans:
                x0, x1 = min(x0, px - pw / 2), max(x1, px + pw / 2)
                z0, z1 = min(z0, pz - pd / 2), max(z1, pz + pd / 2)
            y0, y1 = min(y0, y), max(y1, y + h)
        if y0 < -1e-6 and self.meta.get("mount") != "wall":
            raise SystemExit(f"{self.id}: a part reaches {y0} below the floor")
        mx, mz = (x0 + x1) / 2, (z0 + z1) / 2
        self.W, self.D, self.H = (round(v, 4) for v in (x1 - x0, z1 - z0, y1 - y0))
        moved = []
        for part, shape, cx, cz, w, d, y, h, tx, tz, tw, td in self._raw:
            if w > self.W * 1.001 or d > self.D * 1.001:
                raise SystemExit(f"{self.id}: a turned {shape} is longer than the item")
            moved.append((part, shape, cx - mx, cz - mz, w, d, y - y0, h, None if tx is None else tx - mx, None if tz is None else tz - mz, tw, td))
        self._raw = moved
        super()._refit()
        W, D = self.W, self.D
        self.symbol = []
        for kind, *v in self.plan:
            if kind == "rect":
                x, z, w, d, fill = v
                self.symbol.append({"shape": "rect", "x": round((x - mx) / W, 4), "z": round((z - mz) / D, 4), "w": round(min(w / W, 1), 4), "d": round(min(d / D, 1), 4), "fill": fill})
            elif kind == "circle":
                x, z, r = v
                self.symbol.append({"shape": "circle", "x": round((x - mx) / W, 4), "z": round((z - mz) / D, 4), "r": round(min(r / min(W, D), 0.5), 4)})
            else:
                xa, za, xb, zb = v
                self.symbol.append({"shape": "line", "x1": round((xa - mx) / W, 4), "z1": round((za - mz) / D, 4), "x2": round((xb - mx) / W, 4), "z2": round((zb - mz) / D, 4)})
        self.plan = []
        for sign in self.symbol:  # a line may end a rounding past the box
            for k in ("x", "z", "x1", "z1", "x2", "z2"):
                if k in sign:
                    sign[k] = max(-0.5, min(0.5, sign[k]))
        if not self.symbol:
            self.rect_symbol()


def done(it: X, tags: list[str], roles: dict[str, set[str]], names: dict[str, str] | None = None, room: list[str] | None = None, **meta) -> X:
    it.meta = {"room": room or GARDEN, "tags": tags, **meta}
    let_recolour(it, roles, names)
    return it


# ------------------------------------------------------------------------------------------------- seating and shelter


def hammock_chair() -> X:
    it = X("hammock_chair_pergola_2", "Two-person hammock chair under a small pergola")
    px, pz = 1.15, 0.72
    for sx in (-1, 1):
        for sz in (-1, 1):
            it.box(sx * px, sz * pz, 0.1, 0.1, 0, 2.2, CEDAR)
            it.beam((sx * (px - 0.04), 1.82, sz * pz), (sx * (px - 0.42), 2.21, sz * pz), 0.07, CEDAR_DARK, 0.05)
    for sz in (-1, 1):
        it.poly("z", [(-1.45, 2.27), (-1.35, 2.2), (1.35, 2.2), (1.45, 2.27), (1.45, 2.36), (-1.45, 2.36)], sz * pz, 0.07, CEDAR_DARK)
    for i in range(7):
        it.poly("x", [(-1.0, 2.42), (-0.92, 2.36), (0.92, 2.36), (1.0, 2.42), (1.0, 2.48), (-1.0, 2.48)], -1.2 + 0.4 * i, 0.045, CEDAR)
    it.box(0, 0, 2.44, 0.09, 2.22, 0.14, CEDAR_DARK)  # the beam that carries the chair
    it.post(0, 0, 0.05, 2.13, 0.09, IRON)
    # spreader bar, ropes and the sling
    bar_y = 1.78
    it.cylx(0, 0, 1.5, 0.045, bar_y, OAK)
    rope = "#efe7d2"
    for sx in (-1, 1):
        it.beam((0, 2.15, 0), (sx * 0.71, bar_y, 0), 0.016, rope)
        for z, y in ((-0.42, 1.36), (-0.43, 1.0), (0.3, 0.5), (0.5, 0.64)):
            it.beam((sx * 0.71, bar_y, 0), (sx * 0.645, y, z), 0.012, rope)
    line = [(-0.42, 1.38), (-0.44, 1.0), (-0.38, 0.72), (-0.2, 0.53), (0.05, 0.46), (0.3, 0.5), (0.52, 0.66)]

    def band(t: float) -> list[tuple[float, float]]:
        up, down = [], []
        for i, (z, y) in enumerate(line):
            a, b = line[max(i - 1, 0)], line[min(i + 1, len(line) - 1)]
            n = math.hypot(b[0] - a[0], b[1] - a[1])
            oz, oy = -(b[1] - a[1]) / n * t / 2, (b[0] - a[0]) / n * t / 2
            up.append((z + oz, y + oy))
            down.append((z - oz, y - oy))
        return up + down[::-1]

    it.poly("x", band(0.024), 0, 1.3, CREAM)
    for x, w in ((-0.5, 0.1), (-0.3, 0.05), (0.3, 0.05), (0.5, 0.1), (0, 0.16)):
        it.poly("x", band(0.032), x, w, TERRACOTTA)
    for i in range(9):  # tassels on the front hem
        it.box(-0.6 + 0.15 * i, 0.515, 0.02, 0.012, 0.55, 0.1, CREAM)
    for sx in (-1, 1):
        it.loft(sx * 0.31, -0.2, 0.5, 0.15, 0.56, 0.42, TEAL, tz=-0.32, tw=0.46, td=0.1)
    it.plan = [("rect", 0, sz * pz, 2.9, 0.07, False) for sz in (-1, 1)] + [("line", -1.2 + 0.4 * i, -1, -1.2 + 0.4 * i, 1) for i in range(7)] + [("rect", 0, 0, 1.3, 0.95, True)]
    return done(it, ["hanging chair", "swing", "garden seat", "relax", "boho", "sling"], {"wood": {CEDAR, CEDAR_DARK}, "fabric": {CREAM}, "accent": {TERRACOTTA}, "cushion": {TEAL}}, {"accent": "second"}, room=["garden", "terrace", "conservatory"])


def tree_bench() -> X:
    it = X("tree_bench_round", "Round bench around a tree")
    for k in range(4):
        a0 = 45 + 90 * k + 0.6
        a1 = a0 + 88.8
        for r in (0.52, 0.635, 0.75, 0.865):
            it.poly("y", arc(0, 0, r + 0.1, r, a0, a1, 10), 0.41, 0.03, OAK)
        for y in (0.62, 0.77):
            it.poly("y", arc(0, 0, 0.525, 0.5, a0, a1, 10), y, 0.09, OAK)
    for i in range(6):
        a = math.radians(60 * i + 15)
        c, s = math.cos(a), math.sin(a)
        it.box(0.48 * c, 0.48 * s, 0.045, 0.045, 0, 0.88, OAK_DARK, rot=60 * i + 15)
        it.box(0.9 * c, 0.9 * s, 0.05, 0.05, 0, 0.405, OAK_DARK, rot=60 * i + 15)
        it.beam((0.48 * c, 0.37, 0.48 * s), (0.9 * c, 0.37, 0.9 * s), 0.07, OAK_DARK, 0.03)
    it.lathe(0, 0, 0.5, 0.5, 0, 1.9, BARK, [[1, 0], [0.72, 0.05], [0.58, 0.2], [0.5, 0.7], [0.62, 1], [0, 1]])
    for a in (20, 140, 260):
        r = math.radians(a)
        it.beam((0.03 * math.cos(r), 1.7, 0.03 * math.sin(r)), (0.6 * math.cos(r), 2.4, 0.6 * math.sin(r)), 0.1, BARK)
    for i in range(7):
        a = math.radians(360 / 7 * i + 10)
        it.sphere(0.62 * math.cos(a), 0.62 * math.sin(a), 1.0, 1.0, 2.05 + 0.18 * (i % 3), 0.8, (LEAF, LEAF_DARK, LEAF_LIGHT)[i % 3])
    it.sphere(0.05, 0, 1.45, 1.4, 2.35, 1.05, LEAF)
    it.sphere(-0.2, 0.25, 0.8, 0.8, 2.85, 0.65, LEAF_LIGHT)
    it.plan = [("circle", 0, 0, 0.965), ("circle", 0, 0, 0.52), ("circle", 0, 0, 0.16)]
    return done(it, ["circular seat", "tree seat", "garden bench", "wooden", "park", "shade"], {"wood": {OAK, OAK_DARK}, "plant": {LEAF, LEAF_DARK, LEAF_LIGHT}})


def adirondack() -> X:
    it = X("adirondack_chair_footstool", "Adirondack chair with footstool")
    c, dark = "#4f8088", "#406a71"
    for sx in (-1, 1):
        it.poly("x", [(0.42, 0.27), (0.42, 0.37), (-0.05, 0.225), (-0.56, 0.07), (-0.56, 0), (-0.43, 0)], sx * 0.255, 0.028, dark)
        it.box(sx * 0.284, 0.35, 0.028, 0.1, 0, 0.552, c)  # front leg
        it.poly("z", [(sx * 0.299, 0.54), (sx * 0.4, 0.54), (sx * 0.4, 0.52), (sx * 0.299, 0.36)], 0.35, 0.028, dark)
        it.poly("y", [(sx * 0.26, 0.46), (sx * 0.4, 0.46), (sx * 0.43, 0.4), (sx * 0.43, 0.15), (sx * 0.36, -0.3), (sx * 0.28, -0.3), (sx * 0.26, 0.1)], 0.552, 0.024, c)
    for i in range(6):  # seat boards on the sloping sides
        z = 0.385 - 0.083 * i
        y = 0.372 + (z - 0.42) * 0.3085
        it.beam((0, y + 0.011 - 0.0115, z - 0.0375), (0, y + 0.011 + 0.0115, z + 0.0375), 0.021, c, 0.56)
    it.box(0, 0.432, 0.56, 0.022, 0.29, 0.085, c)
    for i in range(-3, 4):  # the fanned back
        top = 1.03 - 0.019 * i * i
        lean = 0.45 * (top - 0.24)
        it.loft(i * 0.074, -0.05, 0.07, 0.022, 0.24, top - 0.24, c, tx=i * 0.105, tz=-0.05 - lean, tw=0.095, td=0.022)
    it.box(0, -0.225, 0.78, 0.03, 0.482, 0.07, dark)  # the rails behind it; the arms rest on the lower one
    it.box(0, -0.325, 0.62, 0.03, 0.75, 0.07, dark)
    # the footstool in front of it
    for sx in (-1, 1):
        it.poly("x", [(0.66, 0.24), (0.66, 0.33), (0.78, 0.355), (1.0, 0.34), (1.1, 0.29), (1.1, 0.2), (1.0, 0.25), (0.78, 0.265)], sx * 0.22, 0.028, dark)
        it.box(sx * 0.249, 0.72, 0.028, 0.085, 0, 0.33, c)
        it.box(sx * 0.249, 1.03, 0.028, 0.085, 0, 0.3, c)
    for z, y, t in ((0.695, 0.349, 0.2), (0.78, 0.366, 0.04), (0.865, 0.3625, -0.06), (0.95, 0.3565, -0.07), (1.045, 0.33, -0.48)):
        it.beam((0, y - 0.039 * t, z - 0.039), (0, y + 0.039 * t, z + 0.039), 0.02, c, 0.52)
    it.plan = [("rect", 0, -0.05, 0.6, 0.95, True), ("rect", -0.35, 0.08, 0.15, 0.76, False), ("rect", 0.35, 0.08, 0.15, 0.76, False), ("rect", 0, 0.88, 0.52, 0.44, True)]
    return done(it, ["cape cod chair", "muskoka", "slatted", "deck chair", "lounge", "ottoman", "patio"], {"body": {c, dark}})


def conversation_pit() -> X:
    it = X("conversation_pit_sunken", "Sunken conversation pit with built-in benches")
    S, well, H = 3.7, 2.6, 0.62
    rim = (S - well) / 2
    m = S / 2 - rim / 2
    it.box(0, 0, well, well, 0, 0.02, STONE_DARK)
    for s in (-1, 1):
        it.box(0, s * m, S - 0.04, rim - 0.04, 0, H - 0.05, STONE)
        it.box(s * m, 0, rim - 0.04, well + 0.04, 0, H - 0.05, STONE)
        for t in (-1, 1):
            it.box(s * m, t * m, rim - 0.012, rim - 0.012, H - 0.05, 0.05, SAND)
        for i in range(3):
            u = (i - 1) * well / 3
            it.box(u, s * m, well / 3 - 0.012, rim - 0.012, H - 0.05, 0.05, SAND)
            it.box(s * m, u, rim - 0.012, well / 3 - 0.012, H - 0.05, 0.05, SAND)
    seat, base = 0.56, 0.3
    e = well / 2
    it.box(0, -e + seat / 2, well, seat, 0.02, base, TEAK)
    run = well - seat - 0.02
    for s in (-1, 1):
        it.box(s * (e - seat / 2), seat / 2 - 0.01, seat, run, 0.02, base, TEAK)
        for i in range(2):
            z = -e + seat + run * (i + 0.5) / 2
            it.rbox(s * (e - seat / 2), z, seat - 0.02, run / 2 - 0.015, base + 0.02, 0.12, CREAM, r=0.3)
            it.rbox(s * (e - 0.08), z, 0.15, run / 2 - 0.03, base + 0.13, 0.33, TEAL, r=0.4)
    for i in range(3):
        x = (i - 1) * well / 3
        it.rbox(x, -e + seat / 2, well / 3 - 0.015, seat - 0.02, base + 0.02, 0.12, CREAM, r=0.3)
        it.rbox(x, -e + 0.08, well / 3 - 0.18, 0.15, base + 0.13, 0.33, TEAL, r=0.4)
    for y, z in ((0.4, e - 0.14), (0.2, e - 0.42)):  # the steps down into it
        it.box(0, z, 0.95, 0.28, 0.02, y - 0.02, SAND)
    it.box(0, S / 2 + 0.15, 1.1, 0.34, 0, 0.3, SAND)
    # the fire bowl in the middle
    it.post(0, 0.2, 0.62, 0.02, 0.3, STONE)
    it.lathe(0, 0.2, 0.74, 0.74, 0.32, 0.08, ANTHRACITE, [[0.9, 0], [1, 0.2], [1, 1], [0.8, 1], [0.7, 0.4], [0, 0.4]])
    it.lathe(0, 0.2, 0.5, 0.5, 0.35, 0.05, EMBER, [[1, 0], [0.7, 0.8], [0, 1]], bind={"slot": "fire", "kind": "glow", "flicker": True})
    for x, z, w, h in ((0, 0.2, 0.2, 0.34), (-0.12, 0.25, 0.14, 0.22), (0.12, 0.17, 0.14, 0.25)):
        it.flame(x, z, w, 0.385, h)
    it.plan = [("rect", 0, 0, S, S, False), ("rect", 0, 0, well, well, False), ("rect", 0, -e + seat / 2, well, seat, True), ("rect", -e + seat / 2, seat / 2, seat, run, True), ("rect", e - seat / 2, seat / 2, seat, run, True), ("circle", 0, 0.2, 0.37)]
    return done(it, ["fire pit seating", "lounge", "seating area", "patio", "cushions", "fire bowl"], {"body": {STONE, STONE_DARK, SAND}, "wood": {TEAK}, "cushion": {CREAM}, "accent": {TEAL}}, {"body": "main", "accent": "second"},
                light="garden", slots=[FIRE])


def arbour() -> X:
    it = X("garden_arbour_bench", "Garden arbour with an enclosed bench")
    px, pz = 0.74, 0.3
    for sx in (-1, 1):
        for sz in (-1, 1):
            it.box(sx * px, sz * pz, 0.07, 0.07, 0, 1.92, CEDAR)
        it.box(sx * px, 0, 0.03, 2 * pz - 0.07, 0.06, 0.62, CEDAR)
        it.box(sx * px, 0, 0.1, 2 * pz + 0.07, 0.68, 0.035, CEDAR_DARK)  # arm rest
        it.box(sx * px, 0, 0.05, 2 * pz + 0.07, 1.85, 0.07, CEDAR_DARK)
        for y0, y1, z0, z1 in ((0.715, 1.245, -0.265, 0.265), (1.245, 1.775, -0.265, 0.265), (0.715, 1.245, 0.265, -0.265), (1.245, 1.775, 0.265, -0.265)):
            it.beam((sx * px + (0.008 if z0 < 0 else -0.008), y0, z0), (sx * px + (0.008 if z0 < 0 else -0.008), y1 + 0.07, z1), 0.022, CEDAR_DARK, 0.014)
    for i in range(6):
        it.box(0, -pz - 0.01, 1.41, 0.024, 0.06 + 0.17 * i, 0.162, CEDAR)
    for i in range(7):  # trellis above the boards
        it.box(-0.6 + 0.2 * i, -pz - 0.01, 0.024, 0.016, 1.07, 0.8, CEDAR_DARK)
    for i in range(4):
        it.box(0, -pz + 0.006, 1.41, 0.014, 1.2 + 0.19 * i, 0.024, CEDAR_DARK)
    it.box(0, -0.0, 1.45, 0.5, 0.05, 0.37, CEDAR)  # the closed bench with its lift-up lid
    for x in (-0.47, 0, 0.47):
        it.box(x, 0.252, 0.4, 0.012, 0.1, 0.27, CEDAR_DARK)
    it.box(0, 0.02, 1.41, 0.56, 0.42, 0.035, CEDAR_DARK)
    it.rbox(0, 0.02, 1.34, 0.5, 0.455, 0.075, CREAM, r=0.4)
    for sx in (-1, 1):
        it.loft(sx * 0.4, -0.16, 0.42, 0.13, 0.53, 0.38, "#7d9a86", tz=-0.24, tw=0.4, td=0.08)
    # a curved roof on a front and a back arch
    outer = arc(0, 1.06, 1.24, 1.205, 40, 140, 10)
    it.poly("z", outer, 0, 0.86, CEDAR)
    for sz in (-1, 1):
        it.poly("z", arc(0, 1.06, 1.255, 1.13, 41, 139, 10), sz * 0.315, 0.05, CEDAR_DARK)
    it.plan = [("rect", 0, 0, 1.9, 0.86, False), ("rect", 0, 0.02, 1.45, 0.56, True)]
    return done(it, ["arbor", "bower", "love seat", "covered seat", "trellis", "storage bench", "climbing plants"], {"wood": {CEDAR, CEDAR_DARK}, "cushion": {CREAM}, "accent": {"#7d9a86"}}, {"accent": "second"})


def canopy_sofa() -> X:
    it = X("outdoor_sofa_canopy", "Outdoor sofa with an adjustable canopy")
    frame, light, dark = "#5b5048", "#d9cfb9", "#c6baa0"
    W = 2.1
    for sx in (-1, 1):
        for z in (-0.38, 0.4):
            it.box(sx * 0.98, z, 0.06, 0.06, 0, 0.09, IRON)
        it.rbox(sx * 1.0, 0, 0.16, 0.95, 0.08, 0.56, frame, r=0.25)
        it.cylx(sx * 1.098, -0.12, 0.04, 0.16, 0.56, GALV)  # the canopy's locking disc
        it.cylx(sx * 1.125, -0.12, 0.03, 0.07, 0.56, IRON)
    it.box(0, 0.01, 1.86, 0.9, 0.08, 0.2, frame)
    for y in (0.13, 0.2):
        it.box(0, 0.462, 1.84, 0.006, y, 0.012, "#473e37")
    it.box(0, -0.42, 1.86, 0.1, 0.27, 0.5, frame)
    for i in range(3):
        x = (i - 1) * 0.61
        it.rbox(x, 0.06, 0.6, 0.78, 0.27, 0.17, CREAM, r=0.3)
        it.loft(x, -0.24, 0.58, 0.2, 0.43, 0.42, CREAM, tz=-0.32, tw=0.56, td=0.12)
    it.rbox(-0.68, -0.08, 0.4, 0.14, 0.44, 0.36, TERRACOTTA, r=0.45)
    it.rbox(0.68, -0.08, 0.4, 0.14, 0.44, 0.36, TERRACOTTA, r=0.45)
    # the folding hood: fabric between ribs that turn on the discs
    R, cz, cy = 1.12, -0.12, 0.56
    ribs = (66, 95, 124, 153)
    for k in range(3):
        it.poly("x", arc(cz, cy, R, R - 0.012, ribs[k], ribs[k + 1], 5), 0, W + 0.12, (light, dark, light)[k])
    for a in ribs:
        r = math.radians(a)
        z, y = cz + (R - 0.02) * math.cos(r), cy + (R - 0.02) * math.sin(r)
        it.cylx(0, z, W + 0.16, 0.034, y, GALV)
        for sx in (-1, 1):
            it.beam((sx * 1.098, cy, cz), (sx * 1.098, y, z), 0.026, GALV, 0.016)
    r = math.radians(66)
    z, y = cz + R * math.cos(r), cy + R * math.sin(r)
    it.poly("z", [(-1.1, y)] + [(-1.1 + 0.22 * i / 1, y - (0.15 if i % 2 else 0.1)) for i in range(11)] + [(1.1, y)], z + 0.004, 0.01, dark)
    it.plan = [("rect", 0, 0, 2.2, 0.95, True), ("rect", 0, -0.42, 1.86, 0.1, False), ("rect", 0, 0.02, 2.26, 0.6, False)]
    return done(it, ["daybed", "sun hood", "garden sofa", "shade", "rattan", "cabana", "3 seater"], {"body": {frame}, "fabric": {light, dark}, "cushion": {CREAM}, "accent": {TERRACOTTA}}, {"body": "frame", "fabric": "shade", "accent": "second"})


def side_screen() -> X:
    it = X("side_screen_retractable", "Retractable side screen in a cassette")
    fabric = "#8d9a9c"
    x0, x1, H = -1.5, 1.5, 1.72
    # the open-fronted cassette with the roll of fabric in it
    it.box(x0, -0.075, 0.17, 0.02, 0.03, H - 0.06, ANTHRACITE)
    it.box(x0 - 0.077, 0, 0.016, 0.14, 0.03, H - 0.06, ANTHRACITE)
    it.box(x0 + 0.077, -0.04, 0.016, 0.05, 0.03, H - 0.06, ANTHRACITE)
    for y in (0.0, H - 0.05):
        it.rbox(x0, -0.005, 0.18, 0.165, y, 0.05, ANTHRACITE, r=0.2)
    it.post(x0 - 0.003, 0.003, 0.11, 0.05, H - 0.1, fabric)
    it.post(x0 - 0.003, 0.003, 0.035, 0.045, H - 0.09, GALV)
    for y in (0.3, H - 0.3):
        it.box(x0, -0.095, 0.12, 0.02, y - 0.05, 0.1, GALV)
    # the pulled-out fabric with its seams, the pull bar and the catch post
    it.box(0.0, 0.053, 2 * x1 - 0.05, 0.006, 0.08, H - 0.16, fabric)
    for y in (0.08, H - 0.11):
        it.box(0.0, 0.053, 2 * x1 - 0.06, 0.011, y, 0.03, "#6d797b")
    for x in (-0.5, 0.5):
        it.box(x, 0.053, 0.014, 0.0095, 0.112, H - 0.225, "#6d797b")
    it.rbox(x1 - 0.05, 0.053, 0.045, 0.04, 0.06, H - 0.12, GALV, r=0.3)
    it.poly("x", arc(0.073, 0.95, 0.075, 0.055, -90, 90, 8), x1 - 0.05, 0.025, IRON)
    it.box(x1 + 0.045, 0.02, 0.06, 0.06, 0.012, H - 0.012, ANTHRACITE)
    it.box(x1 + 0.045, 0.02, 0.18, 0.18, 0, 0.012, ANTHRACITE)
    for sx in (-1, 1):
        for sz in (-1, 1):
            it.post(x1 + 0.045 + sx * 0.065, 0.02 + sz * 0.065, 0.02, 0.012, 0.01, GALV)
    for y in (0.35, H - 0.3):
        it.box(x1 - 0.005, 0.053, 0.07, 0.016, y, 0.03, IRON)
    it.plan = [("rect", x0, 0, 0.18, 0.17, True), ("line", x0, 0.05, x1, 0.05), ("rect", x1 + 0.045, 0.02, 0.18, 0.18, True)]
    return done(it, ["side awning", "windbreak", "privacy", "patio blind", "sun protection", "roll-out"], {"fabric": {fabric}, "body": {ANTHRACITE}}, {"body": "case"}, room=["garden", "terrace", "balcony"])


def screen_planters() -> X:
    it = X("privacy_screen_planters", "Slatted privacy screen with planters")
    slat = CEDAR
    for x in (-0.93, 0, 0.93):
        it.box(x, -0.13, 0.06, 0.05, 0, 1.85, ANTHRACITE)
    for i in range(12):
        it.box(0, -0.093, 1.92, 0.022, 0.48 + 0.113 * i, 0.09, slat)
    # one long trough at the foot and a shallow one hung halfway up
    for y, h, w, d, z, x in ((0.03, 0.4, 1.92, 0.36, 0.1, 0), (1.05, 0.17, 0.8, 0.19, 0.0165, 0.45)):
        t = 0.02
        it.box(x, z + d / 2 - t / 2, w, t, y, h, ANTHRACITE)
        it.box(x, z - d / 2 + t / 2, w, t, y, h, ANTHRACITE)
        for s in (-1, 1):
            it.box(x + s * (w / 2 - t / 2), z, t, d - 2 * t, y, h, ANTHRACITE)
        it.box(x, z, w - 2 * t, d - 2 * t, y, h - 0.035, SOIL)
    greens = (LEAF, LEAF_LIGHT, LEAF_DARK)
    it.leaves(-0.72, 0.1, 0.38, 0.62, 0.22, 7, ("#9aa85a", "#b9b56a", "#7f9148"), "screen-a", 0.04)
    it.leaves(0.72, 0.1, 0.38, 0.55, 0.22, 6, ("#9aa85a", "#b9b56a", "#7f9148"), "screen-b", 0.04)
    r = random.Random("screen-lavender")
    for i, x in enumerate((-0.32, -0.12, 0.1, 0.32)):
        it.sphere(x, 0.1, 0.24, 0.26, 0.36, 0.2, greens[i % 3])
        for k in range(2):
            a, b = x - 0.05 + 0.1 * k, 0.1 + r.uniform(-0.05, 0.07)
            it.lathe(a, b, 0.045, 0.045, 0.5, 0.3, "#8a6fb5", [[0.2, 0], [0.2, 0.45], [1, 0.55], [0.8, 0.85], [0, 1]])
    for i, x in enumerate((0.2, 0.45, 0.7)):
        it.sphere(x, 0.03, 0.25, 0.17, 1.17, 0.13, greens[i])
        it.sphere(x + 0.04, 0.11, 0.05, 0.05, 1.23, 0.045, "#e0567a")
    it.plan = [("rect", 0, -0.1, 1.92, 0.07, True), ("rect", 0, 0.1, 1.92, 0.36, False)] + [("circle", x, 0.1, 0.12) for x in (-0.72, -0.32, 0.1, 0.32, 0.72)]
    return done(it, ["fence panel", "room divider", "planter box", "trough", "ornamental grass", "lavender", "windbreak"], {"wood": {slat}, "pot": {ANTHRACITE}, "plant": set(greens)}, {"pot": "frame"}, room=["garden", "terrace", "balcony"])


def cinema_screen() -> X:
    it = X("cinema_screen_inflatable", "Inflatable outdoor cinema screen")
    tube = "#2b2e33"
    y0, t = 0.62, 0.3
    w, h = 3.4, 1.92
    X1 = w / 2 + t / 2 - 0.02
    for sx in (-1, 1):
        it.post(sx * X1, 0, t, 0.02, y0 + h + 0.3, tube)
        it.sphere(sx * X1, 0, t, t, y0 + h + 0.17, t, tube)
        it.cylz(sx * X1, 0, 1.6, 0.28, 0.14, tube)
        for sz in (-1, 1):
            it.sphere(sx * X1, sz * 0.8, 0.28, 0.28, 0, 0.28, tube)
            it.beam((sx * X1, 0.75, 0), (sx * X1, 0.2, sz * 0.62), 0.16, tube)
    it.cylx(0, 0, 2 * X1, t, y0 + h + 0.16, tube)
    it.cylx(0, 0, 2 * X1, t, y0 - 0.13, tube)
    it.box(0, 0.06, w - 0.02, 0.05, y0 - 0.02, h + 0.06, tube)
    it.box(0, 0.088, w - 0.12, 0.01, y0 + 0.05, h - 0.1, "white", screen=True)
    for x in (-1.3, -0.65, 0, 0.65, 1.3):  # lacing under the screen
        it.box(x, 0.118, 0.02, 0.09, y0 - 0.03, 0.07, "#d8d8d2")
    for sx in (-1, 1):
        for sz in (-1, 1):
            top, foot = (sx * X1, y0 + h + 0.2, sz * 0.12), (sx * (X1 + 0.62), 0.05, sz * 1.5)
            it.beam(top, foot, 0.016, "#f0b429")
            it.beam((foot[0] - sx * 0.02, 0.09, foot[2] - sz * 0.02), (foot[0] + sx * 0.02, 0.01, foot[2] + sz * 0.02), 0.022, GALV)
        it.box(sx * X1, 0.0, 0.1, t + 0.02, y0 + h + 0.12, 0.1, "#f0b429")
    # the blower at the back, with its hose into the frame
    it.rbox(1.05, -0.62, 0.3, 0.3, 0, 0.3, "#e07b28", r=0.3)
    it.cylz(1.05, -0.79, 0.05, 0.2, 0.15, IRON)
    it.beam((1.2, 0.16, -0.62), (X1, 0.16, -0.5), 0.12, IRON)
    it.plan = [("rect", 0, 0, 2 * X1 + t, t, True)] + [("rect", sx * X1, 0, 0.28, 1.88, False) for sx in (-1, 1)] + [("line", sx * X1, 0, sx * (X1 + 0.62), sz * 1.5) for sx in (-1, 1) for sz in (-1, 1)]
    return done(it, ["projector screen", "movie night", "open-air", "blow-up", "film", "party", "guy ropes"], {"body": {tube}}, {"body": "frame"}, room=["garden"], electric=True)


def projector_cabinet() -> X:
    it = X("projector_cabinet_post", "Outdoor projector cabinet on a post")
    case = "#58616a"
    it.box(0, 0, 0.3, 0.3, 0, 0.014, IRON)
    for sx in (-1, 1):
        for sz in (-1, 1):
            it.post(sx * 0.115, sz * 0.115, 0.028, 0.014, 0.014, GALV)
    it.box(0, 0, 0.09, 0.09, 0.014, 1.2, ANTHRACITE)
    for sz in (-1, 1):
        it.poly("x", [(sz * 0.045, 0.98), (sz * 0.045, 1.2), (sz * 0.2, 1.2)], 0, 0.03, ANTHRACITE)
    y = 1.2
    W, D, h = 0.56, 0.5, 0.33
    it.box(0, 0, W, D, y, 0.02, case)
    for sx in (-1, 1):
        it.box(sx * (W / 2 - 0.01), 0, 0.02, D, y + 0.02, h, case)
        for k in range(4):
            it.box(sx * (W / 2 + 0.002), -0.08, 0.008, 0.22, y + 0.09 + 0.05 * k, 0.018, IRON)
    it.box(0, -D / 2 + 0.01, W - 0.04, 0.02, y + 0.02, h, case)
    # front frame round the window
    it.box(0, D / 2 - 0.012, W - 0.04, 0.016, y + 0.02, 0.04, case)
    it.box(0, D / 2 - 0.012, W - 0.04, 0.016, y + h - 0.03, 0.05, case)
    it.box(0, D / 2 - 0.018, W - 0.04, 0.004, y + 0.06, h - 0.09, "glass")
    it.poly("x", [(-0.3, y + h + 0.02), (0.34, y + h + 0.075), (0.34, y + h + 0.105), (-0.3, y + h + 0.05)], 0, W + 0.08, ANTHRACITE)
    it.poly("x", [(-D / 2, y + h + 0.02), (D / 2, y + h + 0.02), (D / 2, y + h + 0.066), (-D / 2, y + h + 0.024)], 0, W, case)
    # the projector behind the glass
    it.rbox(0, -0.0, 0.38, 0.3, y + 0.05, 0.15, CASE, r=0.2)
    for sx in (-1, 1):
        it.box(sx * 0.14, 0, 0.03, 0.2, y + 0.018, 0.04, IRON)
    it.cylz(-0.09, 0.165, 0.05, 0.12, y + 0.125, IRON)
    it.cylz(-0.09, 0.193, 0.012, 0.085, y + 0.125, "#a9d8ff", bind={"slot": "running", "kind": "glow", "amount": 80})
    for k in range(3):
        it.box(0.09, 0.152, 0.13, 0.006, y + 0.085 + 0.03 * k, 0.012, "#6b7076")
    it.box(W / 2 - 0.05, D / 2 + 0.003, 0.03, 0.012, y + 0.03, 0.05, GALV)
    it.beam((0.05, 1.19, -0.06), (0.05, 0.03, -0.06), 0.018, IRON)
    it.plan = [("rect", 0, 0, W + 0.08, 0.64, False), ("rect", 0, 0, 0.38, 0.3, True), ("rect", -0.09, 0.2, 0.12, 0.08, True)]
    return done(it, ["beamer", "home cinema", "movie night", "weatherproof box", "enclosure", "garden cinema"], {"body": {case}, "accent": {ANTHRACITE}}, {"body": "case", "accent": "frame"}, room=["garden", "terrace"], electric=True, slots=[{"id": "running", "kind": "power"}])


SEATING = (hammock_chair, tree_bench, adirondack, conversation_pit, arbour, canopy_sofa, side_screen, screen_planters, cinema_screen, projector_cabinet)


# ------------------------------------------------------------------------------------------------- cooking and entertaining


def castor(it: X, x: float, z: float, r: float = 0.05) -> None:
    it.cylx(x, z, 0.03, 2 * r, r, IRON)
    it.cylx(x, z, 0.036, r, r, GALV)


def dial(it: X, x: float, y: float, z: float, d: float = 0.07) -> None:
    it.cylz(x, z, 0.02, d, y, "metal")
    it.cylz(x, z + 0.011, 0.004, d * 0.8, y, "#f4f4ee")
    it.box(x + d * 0.1, z + 0.0145, d * 0.32, 0.003, y - 0.002, 0.005, "#c8342c")


def egg_barbecue() -> X:
    it = X("barbecue_egg_timber_table", "Ceramic egg barbecue in a timber table")
    glaze = "#5d3b36"
    W, D, top = 1.5, 0.76, 0.8
    for sx in (-1, 1):
        for sz in (-1, 1):
            it.box(sx * 0.69, sz * 0.32, 0.08, 0.08, 0.1, top - 0.14, OAK_DARK)
            castor(it, sx * 0.69, sz * 0.32)
            it.box(sx * 0.69, sz * 0.32, 0.05, 0.05, 0.06, 0.04, GALV)
        it.box(sx * 0.69, 0, 0.05, 0.56, 0.64, 0.121, OAK_DARK)
        it.box(sx * 0.69, 0, 0.05, 0.56, 0.2, 0.06, OAK_DARK)
    for sz in (-1, 1):
        it.box(0, sz * 0.335, 1.3, 0.04, 0.64, 0.121, OAK_DARK)
    for i in range(5):
        it.box(0, -0.304 + 0.152 * i, W, 0.146, top - 0.04, 0.04, OAK)
        it.box(0, -0.26 + 0.13 * i, 1.43, 0.115, 0.26, 0.028, OAK)
    x = -0.33
    it.lathe(x, 0, 0.62, 0.62, top, 0.012, IRON, [[1, 0], [1, 1], [0, 1]])
    it.lathe(x, 0, 0.56, 0.56, 0.288, 0.57, glaze, [[0.45, 0], [0.62, 0.04], [0.85, 0.35], [0.98, 0.75], [1, 1], [0, 1]])
    it.post(x, 0, 0.58, 0.845, 0.028, "metal")
    it.post(x, 0, 0.555, 0.873, 0.012, IRON)
    it.post(x, 0, 0.58, 0.885, 0.028, "metal")
    it.lathe(x, 0, 0.56, 0.56, 0.91, 0.32, glaze, [[1, 0], [0.98, 0.25], [0.86, 0.55], [0.62, 0.8], [0.32, 0.94], [0.28, 1], [0, 1]])
    it.lathe(x, 0, 0.17, 0.17, 1.225, 0.07, IRON, [[1, 0], [1, 0.4], [0.75, 0.55], [0.75, 1], [0, 1]])
    for s in (-1, 1):
        it.beam((x + s * 0.13, 0.9, 0.235), (x + s * 0.13, 0.93, 0.36), 0.022, GALV)
    it.cylx(x, 0.36, 0.34, 0.036, 0.93, OAK_DARK)
    dial(it, x, 1.06, 0.262)
    it.box(x, 0.235, 0.14, 0.05, 0.42, 0.075, "metal")
    it.box(x, -0.3, 0.2, 0.07, 0.83, 0.11, IRON)
    for i, h in enumerate((0.34, 0.3)):  # tongs and a fork on the end rail
        it.box(0.725, -0.1 + 0.16 * i, 0.012, 0.024, 0.68 - h, h, "metal")
        it.cylx(0.725, -0.1 + 0.16 * i, 0.03, 0.02, 0.67, IRON)
    it.plan = [("rect", 0, 0, W, D, False), ("circle", x, 0, 0.29), ("circle", x, 0, 0.08)]
    return done(it, ["bbq", "kamado", "charcoal grill", "smoker", "outdoor kitchen", "grill table"], {"body": {glaze}, "wood": {OAK, OAK_DARK}}, {"body": "main"}, room=["garden", "terrace"], surface=True)


def offset_smoker() -> X:
    it = X("smoker_offset_firebox", "Offset smoker with a side firebox")
    bx, by, r = -0.14, 0.98, 0.25
    it.cylx(bx, 0, 0.98, 2 * r, by, SOOT)
    for s in (-1, 1):
        it.cylx(bx + s * 0.485, 0, 0.02, 2 * r + 0.025, by, IRON)
    it.poly("x", arc(0, by, r + 0.012, r - 0.02, -5, 115, 10), bx, 0.84, "#303236")  # the lid
    for s in (-1, 1):
        it.beam((bx + s * 0.2, by + 0.05, r - 0.01), (bx + s * 0.2, by + 0.06, r + 0.07), 0.02, GALV)
        a = math.radians(114)
        it.cylx(bx + s * 0.3, r * math.cos(a), 0.12, 0.034, by + (r + 0.012) * math.sin(a), GALV)
    it.cylx(bx, r + 0.07, 0.52, 0.034, by + 0.06, OAK)
    dial(it, bx, by + 0.155, 0.207)
    # chimney at the far end
    it.cylx(bx - 0.53, 0, 0.12, 0.1, by + 0.06, SOOT)
    it.post(bx - 0.56, 0, 0.1, by + 0.02, 0.69, SOOT)
    it.lathe(bx - 0.56, 0, 0.17, 0.17, by + 0.7, 0.05, IRON, [[1, 0], [1, 0.3], [0, 1]])
    # the firebox, lower at the side
    fx, fy = 0.57, 0.8
    it.cylx(fx, 0, 0.42, 0.44, fy, SOOT)
    for s in (-1, 1):
        it.cylx(fx + s * 0.205, 0, 0.02, 0.465, fy, IRON)
    it.box(fx, 0.0, 0.3, 0.22, fy + 0.2, 0.03, "#303236")
    it.poly("z", arc(fx, fy + 0.225, 0.075, 0.057, 0, 180, 8), 0.0, 0.018, GALV)
    it.box(fx + 0.222, 0, 0.018, 0.27, fy - 0.12, 0.25, "#303236")
    it.box(fx + 0.234, 0, 0.012, 0.18, fy - 0.075, 0.035, EMBER, bind={"slot": "fire", "kind": "glow", "flicker": True})
    it.box(fx + 0.245, 0.1, 0.02, 0.025, fy + 0.01, 0.09, GALV)
    # stand, shelf of logs, wheels and the front shelf
    for s, x in ((-1, bx - 0.4), (1, bx + 0.42)):
        for sz in (-1, 1):
            it.box(x, sz * 0.2, 0.045, 0.045, 0.02 if s < 0 else 0.13, 0.82 if s < 0 else 0.71, IRON)
    it.box(bx + 0.01, 0, 0.84, 0.42, 0.24, 0.02, IRON)
    it.cylx(bx + 0.42, 0, 0.03, 0.03, 0.14, GALV)
    for sz in (-1, 1):
        it.cylx(bx + 0.42, sz * 0.25, 0.05, 0.28, 0.14, IRON, rot=90)
        it.cylx(bx + 0.42, sz * 0.25, 0.058, 0.13, 0.14, "#9c2f28", rot=90)
    it.cylz(bx + 0.42, 0, 0.5, 0.03, 0.14, GALV)
    for i, (x, y) in enumerate(((-0.3, 0.32), (-0.18, 0.32), (-0.06, 0.32), (-0.24, 0.42), (-0.12, 0.42))):
        it.cylz(bx + x + 0.12, 0, 0.36, 0.118, y, (BARK, "#7d5f45")[i % 2])
    for i in range(3):
        it.box(bx, 0.29 + 0.062 * i, 0.84, 0.055, 0.8, 0.022, OAK)
    for s in (-1, 1):
        it.poly("x", [(0.2, 0.62), (0.2, 0.66), (0.24, 0.798), (0.44, 0.798), (0.44, 0.78), (0.24, 0.74)], bx + (0.42 if s > 0 else -0.4), 0.025, IRON)
    it.plan = [("rect", bx, 0, 0.98, 0.5, True), ("rect", fx, 0, 0.42, 0.44, False), ("circle", bx - 0.56, 0, 0.06), ("rect", bx, 0.35, 0.84, 0.18, False)]
    return done(it, ["bbq", "barbecue", "low and slow", "brisket", "charcoal", "barrel", "wood smoke"], {"body": {SOOT, "#303236"}, "wood": {OAK}}, {"body": "main"}, room=["garden", "terrace"], slots=[FIRE])


def pellet_grill() -> X:
    it = X("pellet_grill_side_hopper", "Wood pellet grill with a side hopper")
    lid = "#7c2f28"
    y, w = 0.92, 0.76
    it.poly("x", [(-0.27, y), (0.27, y), (0.27, y - 0.1), (0.1, y - 0.26), (-0.1, y - 0.26), (-0.27, y - 0.1)], 0.1, w, IRON)
    it.poly("x", [(-0.265, y + 0.003), (0.265, y + 0.003), (0.255, y + 0.11), (0.2, y + 0.21), (0.11, y + 0.27), (-0.11, y + 0.27), (-0.2, y + 0.21), (-0.255, y + 0.11)], 0.1, w - 0.01, lid)
    for s in (-1, 1):
        it.poly("x", [(-0.275, y + 0.004), (0.275, y + 0.004), (0.265, y + 0.115), (0.205, y + 0.22), (0.112, y + 0.28), (-0.112, y + 0.28), (-0.205, y + 0.22), (-0.265, y + 0.115)], 0.1 + s * (w / 2 - 0.01), 0.026, IRON)
        it.box(0.1 + s * 0.22, 0.28, 0.02, 0.07, y + 0.07, 0.022, GALV)
    it.cylx(0.1, 0.318, 0.52, 0.034, y + 0.08, "metal")
    dial(it, 0.1, y + 0.165, 0.238)
    # hopper: walls, pellets and its lid leaning open
    hx, hw, hy, hh = -0.45, 0.32, 0.72, 0.42
    it.box(hx, 0.0, hw, 0.5, hy, hh - 0.06, IRON)
    for s in (-1, 1):
        it.box(hx + s * (hw / 2 - 0.01), 0, 0.02, 0.5, hy + hh - 0.06, 0.06, IRON)
        it.box(hx, s * 0.24, hw - 0.04, 0.02, hy + hh - 0.06, 0.06, IRON)
    it.lathe(hx, 0, 0.275, 0.455, hy + hh - 0.06, 0.05, "#b98a54", [[1, 0], [0.8, 0.4], [0.35, 0.9], [0, 1]])
    it.beam((hx, hy + hh, -0.255), (hx, hy + hh + 0.4, -0.37), 0.022, lid, hw + 0.01)
    it.box(hx, 0.256, 0.27, 0.012, hy + 0.13, 0.2, "#4a4e54")
    it.box(hx, 0.264, 0.13, 0.006, hy + 0.23, 0.06, LCD, bind={"slot": "running", "kind": "glow", "amount": 70})
    it.cylz(hx, 0.274, 0.025, 0.055, hy + 0.178, "metal")
    for i in range(2):
        it.cylz(hx - 0.09 + 0.18 * i, 0.266, 0.01, 0.022, hy + 0.178, "#d8dcdf")
    # chimney, shelf, legs, wheels, the bottom shelf with its pellet sack and the grease bucket
    it.post(0.36, -0.29, 0.085, y + 0.02, 0.48, IRON)
    it.lathe(0.36, -0.29, 0.15, 0.15, y + 0.5, 0.045, IRON, [[1, 0], [1, 0.4], [0, 1]])
    it.box(0.65, 0, 0.32, 0.42, y - 0.03, 0.022, "metal")
    for sz in (-1, 1):
        it.beam((0.49, y - 0.17, sz * 0.15), (0.74, y - 0.03, sz * 0.15), 0.02, IRON)
        for x in (-0.38, 0.4):
            it.box(x, sz * 0.21, 0.045, 0.045, 0.02 if x > 0 else 0.09, 0.8 if x > 0 else 0.65, "#4a4e54")
        it.cylx(-0.43, sz * 0.21, 0.05, 0.19, 0.095, IRON)
        it.cylx(-0.43, sz * 0.21, 0.058, 0.09, 0.095, GALV)
    it.box(0.01, 0, 0.8, 0.44, 0.24, 0.02, "#4a4e54")
    it.rbox(-0.1, 0, 0.42, 0.34, 0.26, 0.13, "#c9a878", r=0.45)
    it.box(-0.1, 0.0, 0.22, 0.345, 0.3, 0.06, "#6d4b2d")
    it.lathe(0.57, 0.12, 0.13, 0.13, 0.63, 0.14, "metal", [[0.8, 0], [1, 1], [0.92, 1], [0.7, 0.1], [0, 0.1]])
    it.beam((0.49, 0.74, 0.12), (0.57, 0.765, 0.12), 0.012, GALV)
    it.poly("z", arc(0.57, 0.765, 0.066, 0.056, 0, 180, 8), 0.12, 0.008, GALV)
    it.plan = [("rect", 0.1, 0, w, 0.54, True), ("rect", hx, 0, hw, 0.5, False), ("rect", 0.65, 0, 0.32, 0.42, False), ("circle", 0.36, -0.29, 0.045)]
    return done(it, ["bbq", "barbecue", "smoker", "electric grill", "wood fired", "outdoor cooker"], {"body": {lid}, "accent": {IRON, "#4a4e54"}}, {"body": "main", "accent": "frame"}, room=["garden", "terrace"], electric=True,
                slots=[{"id": "running", "kind": "power"}])


def griddle() -> X:
    it = X("griddle_flat_top_trolley", "Flat-top griddle on a wheeled trolley")
    y = 0.86
    it.box(0, 0, 0.92, 0.52, y - 0.16, 0.15, IRON)
    it.box(0, 0.263, 0.9, 0.012, y - 0.15, 0.13, "metal")
    for i in range(4):
        it.cylz(-0.33 + 0.22 * i, 0.285, 0.035, 0.058, y - 0.085, IRON)
        it.box(-0.33 + 0.22 * i, 0.304, 0.008, 0.006, y - 0.083, 0.024, "#e8e8e4")
    it.box(0, 0, 0.94, 0.54, y - 0.01, 0.025, "#3b3e42")  # the steel plate and its splash rim
    it.box(0, -0.263, 0.94, 0.014, y + 0.015, 0.09, "#4b4f54")
    for s in (-1, 1):
        it.poly("x", [(-0.256, y + 0.015), (0.2, y + 0.015), (0.2, y + 0.035), (-0.05, y + 0.105), (-0.256, y + 0.105)], s * 0.463, 0.014, "#4b4f54")
        it.box(s * 0.64, 0, 0.33, 0.46, y - 0.035, 0.026, "metal")
        it.box(s * 0.64, 0.236, 0.33, 0.012, y - 0.065, 0.056, "metal")
        for sz in (-1, 1):
            it.box(s * 0.42, sz * 0.22, 0.045, 0.045, 0.1, y - 0.26, IRON)
            it.box(s * 0.42, sz * 0.22, 0.03, 0.03, 0.06, 0.04, GALV)
            castor(it, s * 0.42, sz * 0.22)
    it.box(0, 0, 0.88, 0.48, 0.2, 0.024, IRON)
    it.box(0, -0.235, 0.84, 0.012, 0.224, 0.12, IRON)
    # what is on it: burgers, peppers, a spatula and a sauce bottle
    for x, z in ((-0.3, 0.05), (-0.16, -0.08), (-0.14, 0.11)):
        it.lathe(x, z, 0.11, 0.11, y + 0.015, 0.022, "#5e3524", [[0.9, 0], [1, 0.5], [0.85, 1], [0, 1]])
    for i, x in enumerate((0.1, 0.17, 0.24)):
        it.rbox(x, 0.0, 0.045, 0.2, y + 0.015, 0.022, ("#c8402f", "#e0a53a", "#5d8f3c")[i], r=0.45)
    it.box(0.62, 0.02, 0.1, 0.12, y - 0.009, 0.006, "metal")
    it.beam((0.62, y - 0.003, -0.03), (0.62, y + 0.03, -0.17), 0.018, OAK_DARK)
    it.lathe(-0.68, -0.05, 0.06, 0.06, y - 0.009, 0.19, "#c8342c", [[0.9, 0], [1, 0.1], [1, 0.65], [0.35, 0.8], [0.15, 1], [0, 1]])
    it.lathe(-0.58, -0.08, 0.06, 0.06, y - 0.009, 0.19, "#e6b93a", [[0.9, 0], [1, 0.1], [1, 0.65], [0.35, 0.8], [0.15, 1], [0, 1]])
    # the gas bottle on the lower shelf
    it.lathe(-0.18, 0.02, 0.27, 0.27, 0.224, 0.36, "#c4562c", [[0.8, 0], [1, 0.06], [1, 0.75], [0.7, 0.93], [0.3, 1], [0, 1]])
    it.post(-0.18, 0.02, 0.06, 0.575, 0.05, BRASS)
    it.poly("y", arc(-0.18, 0.02, 0.09, 0.078, -60, 240, 10), 0.545, 0.075, "#c4562c")
    it.plan = [("rect", 0, 0, 0.94, 0.54, True), ("rect", -0.64, 0, 0.33, 0.46, False), ("rect", 0.64, 0, 0.33, 0.46, False)]
    return done(it, ["plancha", "teppanyaki", "gas grill", "bbq", "barbecue", "burger", "outdoor kitchen"], {"body": {IRON}}, {"body": "frame"}, room=["garden", "terrace"])


def argentinian_grill() -> X:
    it = X("argentinian_grill_wheel", "Argentinian grill with a height wheel")
    brick = ("#b0603f", "#a35536", "#bd7049")
    y = 0.72
    for sx in (-1, 1):
        for sz in (-1, 1):
            it.box(sx * 0.62, sz * 0.27, 0.05, 0.05, 0, y - 0.05, IRON)
        it.box(sx * 0.62, 0, 0.055, 0.06, y - 0.05, 1.06, IRON)  # the uprights
        it.box(sx * 0.65, 0, 0.012, 0.6, y - 0.05, 0.17, SOOT)
    it.box(0, 0, 1.29, 0.6, y - 0.05, 0.05, IRON)
    it.box(0, 0, 1.24, 0.5, 0.2, 0.024, IRON)
    it.box(0, 0.294, 1.29, 0.012, y - 0.05, 0.09, SOOT)
    for i in range(6):  # fire bricks: the back wall and the hearth
        it.box(-0.535 + 0.214 * i, -0.265, 0.208, 0.06, y, 0.3, brick[i % 3])
        it.box(-0.535 + 0.214 * i, 0.025, 0.208, 0.51, y, 0.03, brick[(i + 1) % 3])
    # the axle with its chains and the wheel at the side
    ay = y + 0.96
    it.cylx(0.05, 0, 1.44, 0.035, ay, GALV)
    gy = y + 0.36
    for x in (-0.24, 0.52):
        it.cylx(x, 0, 0.05, 0.07, ay, GALV)
        for sz in (-1, 1):
            it.beam((x, ay - 0.01, 0), (x, gy + 0.02, sz * 0.2), 0.012, GALV)
    wx, wz, R = 0.62, 0.2, 0.23
    wy = ay - 0.2
    it.box(wx, 0.05, 0.075, 0.09, wy - 0.05, 0.1, GREY)  # the gear box on the upright, its chain to the axle
    it.box(wx + 0.045, 0.0, 0.014, 0.014, wy, 0.2, GALV)
    it.cylz(wx, 0.14, 0.14, 0.034, wy, GALV)
    for a in (0, 180):
        it.poly("z", arc(wx, wy, R, R - 0.026, a, a + 180, 11), wz, 0.026, "#9c2f28")
    for a in (0, 60, 120):
        c, s = (R - 0.015) * math.cos(math.radians(a)), (R - 0.015) * math.sin(math.radians(a))
        it.poly("z", bar((wx - c, wy - s), (wx + c, wy + s), 0.02), wz, 0.014 + a / 30000, "#9c2f28")
    it.cylz(wx, wz, 0.045, 0.075, wy, IRON)
    a = math.radians(40)
    it.cylz(wx + (R - 0.013) * math.cos(a), wz + 0.06, 0.1, 0.03, wy + (R - 0.013) * math.sin(a), OAK)
    # the hanging grill of V bars with the fat tray in front
    for z in (-0.21, 0.21):
        it.box(0.14, z, 0.84, 0.022, gy - 0.005, 0.03, "metal")
    for i in range(8):
        it.box(-0.26 + 0.114 * i, 0, 0.034, 0.4, gy, 0.018, "metal")
    it.box(0.14, 0.245, 0.84, 0.05, gy - 0.025, 0.035, "metal")
    it.rbox(0.16, -0.02, 0.34, 0.15, gy + 0.018, 0.04, "#7a3b2a", r=0.45)
    # embers under the grill, the burning basket of logs beside it
    it.lathe(0.14, 0.04, 0.72, 0.34, y + 0.03, 0.05, EMBER, [[1, 0], [0.7, 0.7], [0, 1]], bind={"slot": "fire", "kind": "glow", "flicker": True})
    for x in (-0.56, -0.47, -0.38):
        it.box(x, 0.15, 0.014, 0.014, y + 0.03, 0.3, IRON)
    it.box(-0.47, 0.15, 0.22, 0.02, y + 0.31, 0.02, IRON)
    it.cylz(-0.47, 0.0, 0.26, 0.09, y + 0.07, BARK)
    it.flame(-0.47, 0.0, 0.18, y + 0.1, 0.3)
    it.plan = [("rect", 0, 0, 1.29, 0.6, False), ("rect", 0.14, 0, 0.84, 0.42, True), ("rect", wx, wz, 2 * R, 0.03, True)]
    return done(it, ["parrilla", "asado", "santa maria grill", "bbq", "barbecue", "fire", "charcoal"], {"body": {IRON, SOOT}, "accent": {"#9c2f28"}}, {"body": "frame", "accent": "wheels"}, room=["garden", "terrace"], slots=[FIRE])


def tandoor() -> X:
    it = X("tandoor_oven_tiled", "Tandoor oven in a tiled surround")
    tiles = ("#2f6f8f", "#e9e2cf", "#d08a3c")
    S, h = 0.92, 0.86
    it.box(0, 0, S, S, 0, h, "#d8d0bf")
    n = 4
    p = S / n
    for i in range(n):
        for j in range(n):
            if j == 0 and i in (1, 2):
                continue
            c = tiles[(i + j) % 2] if (i + j) % 4 != 3 else tiles[2]
            it.box(-S / 2 + p * (i + 0.5), S / 2 + 0.003, p - 0.012, 0.01, 0.02 + 0.21 * j, 0.198, c)
        for j in range(n):
            c = tiles[(i + j + 1) % 2] if (i + j) % 4 != 1 else tiles[2]
            it.box(S / 2 + 0.003, -S / 2 + p * (i + 0.5), 0.01, p - 0.012, 0.02 + 0.21 * j, 0.198, c)
    # the arched draught hole
    arch = [(0.13, 0.02), (0.13, 0.1)] + [(0.13 * math.cos(math.radians(a)), 0.1 + 0.1 * math.sin(math.radians(a))) for a in (30, 60, 90, 120, 150)] + [(-0.13, 0.1), (-0.13, 0.02)]
    it.poly("z", arch, S / 2 + 0.004, 0.012, SOOT)
    it.box(0, S / 2 + 0.012, 0.17, 0.006, 0.03, 0.05, EMBER, bind={"slot": "fire", "kind": "glow", "flicker": True})
    it.box(0, 0, S + 0.05, S + 0.05, h, 0.05, STONE)
    # the clay pot's mouth with the glow inside
    y = h + 0.05
    it.lathe(0, 0, 0.6, 0.6, y, 0.13, TERRACOTTA, [[1, 0], [1, 0.35], [0.86, 1], [0.7, 1], [0.76, 0.12], [0, 0.12]])
    it.post(0, 0, 0.43, y + 0.017, 0.012, EMBER, bind={"slot": "fire", "kind": "glow", "flicker": True})
    for x, z in ((-0.12, 0.05), (0.0, 0.1), (0.12, 0.03)):  # skewers standing in it
        it.beam((x, y + 0.03, z), (x * 1.5, y + 0.52, z - 0.17), 0.012, "metal")
        for k in range(2):
            t = 0.42 + 0.17 * k
            it.sphere(x + x * 0.5 * t, z - 0.17 * t, 0.07, 0.07, y + 0.03 + 0.49 * t - 0.035, 0.075, ("#c8622c", "#b4512a")[k])
    # its lid leaning at the back corner and two breads on the ledge
    it.beam((-0.36, y - 0.002, -0.36), (-0.36, y + 0.3, -0.43), 0.02, IRON, 0.2)
    it.sphere(0.36, 0.36, 0.17, 0.13, y - 0.002, 0.022, "#dcb273")
    it.sphere(0.35, 0.35, 0.15, 0.13, y + 0.014, 0.022, "#e3bd80")
    it.plan = [("rect", 0, 0, S + 0.05, S + 0.05, False), ("circle", 0, 0, 0.3), ("circle", 0, 0, 0.21)]
    return done(it, ["clay oven", "naan", "indian oven", "bbq", "skewers", "outdoor kitchen", "charcoal"], {"body": {tiles[0]}, "accent": {tiles[2]}, "pot": {TERRACOTTA}}, {"body": "main", "accent": "second"}, room=["garden", "terrace"], slots=[FIRE])


def ice_trough() -> X:
    it = X("bar_counter_ice_trough", "Outdoor bar counter with built-in ice trough")
    W, D, H = 1.4, 0.66, 0.94
    it.box(0, -0.01, W - 0.1, D - 0.1, 0, 0.08, IRON)
    it.box(0, 0, W - 0.04, D - 0.06, 0.08, 0.6, OAK_DARK)
    for s in (-1, 1):
        it.box(0, s * (D / 2 - 0.045), W - 0.04, 0.03, 0.68, H - 0.72, OAK_DARK)
        it.box(s * (W / 2 - 0.14), 0, 0.24, D - 0.12, 0.68, H - 0.72, OAK_DARK)
    for i in range(6):
        it.box(0, D / 2 - 0.024, W - 0.03, 0.018, 0.1 + 0.135 * i, 0.125, OAK)
    # stone top round the opening
    ow, od = 0.86, 0.38
    for s in (-1, 1):
        it.box(0, s * (D / 2 + od / 2) / 2, W, D / 2 - od / 2, H - 0.04, 0.04, "#4c5055")
        it.box(s * (W / 2 + ow / 2) / 2, 0, W / 2 - ow / 2, od, H - 0.04, 0.04, "#4c5055")
        it.box(0, s * (od / 2 - 0.006), ow, 0.012, 0.69, H - 0.682, "metal")
        it.box(s * (ow / 2 - 0.006), 0, 0.012, od - 0.024, 0.69, H - 0.682, "metal")
    it.box(0, 0, ow - 0.024, od - 0.024, 0.685, 0.02, "metal")
    it.box(0, 0, ow - 0.026, od - 0.026, 0.705, 0.165, "#cfe6f0")
    r = random.Random("ice")
    for i in range(15):
        x = -0.36 + 0.18 * (i % 5) + r.uniform(-0.03, 0.03)
        z = -0.11 + 0.11 * (i // 5) + r.uniform(-0.015, 0.015)
        s = r.uniform(0.07, 0.09)
        it.rbox(x, z, s, s, 0.845 + r.uniform(0, 0.02), 0.07, ("#e4f3fa", "#d2e9f4", "#f2fafd")[i % 3], r=0.25, rot=r.randrange(0, 90, 15))
    bottle = [[1, 0], [1, 0.55], [0.4, 0.75], [0.36, 0.97], [0.45, 0.97], [0.45, 1], [0, 1]]
    for x, z, h, c in ((-0.31, -0.05, 0.3, "#2f6b3a"), (-0.18, 0.05, 0.25, "#8a4b20"), (-0.03, -0.06, 0.25, "#8a4b20"), (0.14, 0.03, 0.31, "#2f6b3a"), (0.29, -0.05, 0.25, "#d9a441")):
        it.lathe(x, z, 0.075, 0.075, 0.85, h, c, bottle)
    it.cylz(0.5, D / 2 + 0.02, 0.07, 0.024, 0.2, BRASS)  # the drain tap
    it.post(0.5, D / 2 + 0.045, 0.02, 0.15, 0.05, BRASS)
    it.box(0.5, D / 2 + 0.03, 0.05, 0.012, 0.212, 0.014, "#a3171e")
    it.plan = [("rect", 0, 0, W, D, False), ("rect", 0, 0, ow, od, True)]
    return done(it, ["drinks cooler", "beer", "outdoor kitchen", "party", "worktop", "champagne"], {"wood": {OAK, OAK_DARK}, "body": {"#4c5055"}}, {"body": "top"}, room=["garden", "terrace"], surface=True)


def garden_bar() -> X:
    it = X("garden_bar_hatch", "Garden bar with a lift-up serving hatch")
    c, trim = "#6d8573", "#ece7da"
    W, D = 2.2, 1.3
    front, eave = D / 2, 2.0
    it.box(0, 0, W, D, 0, 0.06, OAK_DARK)
    it.box(0, -front + 0.02, W, 0.04, 0.06, eave - 0.06, c)
    gable = [(-front + 0.04, 0.06), (front, 0.06), (front, eave), (0, 2.38), (-front + 0.04, eave)]
    for s in (-1, 1):
        it.poly("x", gable, s * (W / 2 - 0.02), 0.04, c)
        it.box(s * (W / 2 - 0.115), front - 0.02, 0.15, 0.036, 1.0, eave - 1.0, c)
        it.box(s * (W / 2 - 0.02), front + 0.012, 0.07, 0.024, 0.06, eave - 0.06, trim)
        for k in range(3):  # board lines on the ends
            it.box(s * (W / 2 + 0.001), 0, 0.006, D - 0.1, 0.45 + 0.5 * k, 0.012, "#5b7161")
    it.box(0, front - 0.02, W - 0.08, 0.036, 0.06, 0.94, c)
    it.box(0, front - 0.02, W - 0.08, 0.036, 1.78, 0.22, c)
    for k in range(5):
        it.box(0, front + 0.002, W - 0.14, 0.008, 0.2 + 0.16 * k, 0.012, "#5b7161")
    # counter, hatch held up by two struts
    it.box(0, front + 0.06, W - 0.1, 0.42, 1.0, 0.045, OAK)
    for x in (-0.75, 0, 0.75):
        it.poly("x", [(front + 0.004, 0.76), (front + 0.004, 0.998), (front + 0.22, 0.998)], x, 0.04, trim)
    hatch = ((0, 1.8, front + 0.02), (0, 1.86, front + 0.9))
    it.beam(*hatch, 0.03, c, W - 0.34)
    for s in (-1, 1):
        it.beam((s * 0.88, 1.822, front + 0.05), (s * 0.88, 1.877, front + 0.85), 0.02, trim, 0.09)
        it.beam((s * 0.9, 1.35, front + 0.004), (s * 0.9, 1.825, front + 0.6), 0.022, GALV)
    it.beam((0, 1.874, front + 0.8), (0, 1.88, front + 0.89), 0.02, trim, W - 0.53)
    # roof with felt
    for s in (-1, 1):
        it.poly("x", bar((s * (front + 0.1), eave - 0.035), (0, 2.402), 0.035), 0, W + 0.24, "#454a50")
        for e in (-1, 1):
            it.poly("x", bar((s * (front + 0.095), eave - 0.09), (0, 2.345), 0.09), e * (W / 2 + 0.1), 0.024, trim)
    # inside: shelves with bottles and glasses, a lamp
    for y in (1.12, 1.5):
        it.box(0, -front + 0.14, W - 0.3, 0.2, y, 0.025, OAK)
    bottle = [[1, 0], [1, 0.6], [0.4, 0.78], [0.4, 1], [0, 1]]
    for i in range(7):
        it.lathe(-0.72 + 0.24 * i, -front + 0.15, 0.09, 0.09, (1.525, 1.145)[i % 2], 0.28, ("#2f6b3a", "#c8803a", "#8f2f2a", "#d8c27a")[i % 4], bottle)
    for x in (-0.5, 0.45):
        it.lathe(x, front + 0.12, 0.08, 0.08, 1.045, 0.15, "glass", [[0.75, 0], [1, 1], [0, 1]])
    it.post(0, 0, 0.012, 2.05, 0.345, IRON)
    it.lathe(0, 0, 0.24, 0.24, 1.94, 0.13, IRON, [[1, 0], [0.4, 0.7], [0.2, 1], [0, 1]])
    it.sphere(0, 0, 0.1, 0.1, 1.89, 0.1, "#ffe2a6", bind={"slot": "lights", "kind": "glow"})
    it.plan = [("rect", 0, 0, W, D, False), ("rect", 0, front + 0.06, W - 0.1, 0.42, True), ("line", -W / 2, 0, W / 2, 0)]
    return done(it, ["pub shed", "kiosk", "outdoor bar", "party", "drinks", "tiki"], {"body": {c}, "white": {trim}, "wood": {OAK, OAK_DARK}}, {"body": "main", "white": "trim"}, room=["garden"], electric=True,
                slots=[{"id": "lights", "kind": "glow", "name": {"en": "Lights"}}])


def drinks_dispenser() -> X:
    it = X("drinks_dispenser_twin", "Outdoor drinks dispenser with twin taps")
    for s in (-1, 1):
        for z in (-0.11, 0.11):
            it.box(s * 0.3, z, 0.035, 0.035, 0, 0.2, OAK_DARK)
        it.box(s * 0.3, 0, 0.03, 0.185, 0.05, 0.03, OAK_DARK)
    for z in (-0.095, 0, 0.095):
        it.box(0, z, 0.68, 0.088, 0.2, 0.024, OAK)
    it.box(0, -0.0, 0.57, 0.03, 0.055, 0.02, OAK_DARK)
    for s, juice, fruit in ((-1, "#e98a3a", "#f3b23c"), (1, "#d9536b", "#8fbf4a")):
        x = s * 0.165
        it.lathe(x, -0.01, 0.25, 0.25, 0.224, 0.33, "glass", [[0.86, 0], [1, 0.06], [1, 0.85], [0.84, 0.95], [0.84, 1], [0, 1]])
        it.lathe(x, -0.01, 0.225, 0.225, 0.236, 0.235, juice, [[0.86, 0], [1, 0.08], [1, 1], [0, 1]])
        for u, y in ((-0.05, 0.4), (0.045, 0.35), (-0.02, 0.29)):
            it.cylz(x + u, 0.093 - abs(u) * 0.35, 0.02, 0.062, y, fruit)
        it.post(x, -0.01, 0.225, 0.553, 0.022, "metal")
        it.sphere(x, -0.01, 0.04, 0.04, 0.572, 0.036, OAK_DARK)
        # tap
        it.cylz(x, 0.14, 0.09, 0.024, 0.262, "metal")
        it.post(x, 0.172, 0.028, 0.225, 0.055, "metal")
        it.box(x, 0.172, 0.016, 0.022, 0.278, 0.055, IRON)
        it.sphere(x, 0.172, 0.03, 0.03, 0.327, 0.03, IRON)
        it.lathe(x, 0.172, 0.075, 0.075, 0, 0.12, "glass", [[0.75, 0], [1, 1], [0.92, 1], [0.68, 0.06], [0, 0.06]])
        it.lathe(x, 0.172, 0.062, 0.062, 0.009, 0.075, juice, [[0.8, 0], [1, 1], [0, 1]])
        it.box(x, 0.119, 0.07, 0.004, 0.44, 0.04, "#2b2d30")
    it.plan = [("rect", 0, 0, 0.68, 0.28, False), ("circle", -0.165, -0.01, 0.12), ("circle", 0.165, -0.01, 0.12)]
    return done(it, ["lemonade", "juice", "beverage", "party", "punch", "glass jar", "bar"], {"wood": {OAK, OAK_DARK}}, room=["garden", "terrace", "kitchen", "dining"], mount="surface")


def wall_barbecue() -> X:
    it = X("barbecue_wall_fold_down", "Wall-mounted fold-down barbecue")
    case = "#4a4f55"
    W, H = 0.66, 0.62
    it.box(0, -0.0, W, 0.02, 0, H, case)
    for s in (-1, 1):
        it.box(s * (W / 2 - 0.01), 0.06, 0.02, 0.1, 0, H, case)
    it.box(0, 0.06, W - 0.04, 0.1, H - 0.02, 0.02, case)
    it.box(0, 0.06, W - 0.04, 0.1, 0, 0.02, case)
    it.box(0, 0.013, W - 0.05, 0.006, 0.03, H - 0.06, "metal")
    # the fire tray folded down on two chains
    y, z0, z1 = 0.035, 0.115, 0.53
    zc, d = (z0 + z1) / 2, z1 - z0
    w = W - 0.05
    it.box(0, zc, w, d, y, 0.015, case)
    for s in (-1, 1):
        it.box(s * (w / 2 - 0.008), zc, 0.016, d, y + 0.015, 0.09, case)
        it.beam((s * (W / 2 - 0.035), H - 0.09, 0.03), (s * (W / 2 - 0.035), y + 0.1, z1 - 0.03), 0.014, GALV)
        it.box(s * (W / 2 - 0.035), 0.026, 0.03, 0.03, H - 0.11, 0.04, GALV)
        it.cylx(s * (w / 2 - 0.05), z0, 0.09, 0.024, y + 0.006, GALV)
    it.box(0, z1 - 0.008, w - 0.032, 0.016, y + 0.015, 0.09, case)
    it.box(0, z0 + 0.008, w - 0.032, 0.016, y + 0.015, 0.09, case)
    it.box(0, zc, w - 0.034, d - 0.034, y + 0.015, 0.03, SOOT)
    r = random.Random("coals")
    for i in range(10):
        hot = i % 3 == 0
        kw = {"bind": {"slot": "fire", "kind": "glow", "flicker": True}} if hot else {}
        it.rbox(-0.23 + 0.115 * (i % 5), zc - 0.09 + 0.17 * (i // 5) + r.uniform(-0.03, 0.03), 0.09, 0.1, y + 0.04, 0.036, EMBER if hot else "#3a3634", r=0.4, **kw)
    for i in range(11):
        it.cylz(-0.25 + 0.05 * i, zc, d - 0.02, 0.009, y + 0.1, "metal")
    it.cylx(0, z1 + 0.035, 0.36, 0.024, y + 0.05, OAK)
    for s in (-1, 1):
        it.box(s * 0.15, z1 + 0.015, 0.016, 0.04, y + 0.042, 0.016, GALV)
    for x, h in ((-0.12, 0.3), (0, 0.33), (0.12, 0.28)):  # tools hung inside
        it.box(x, 0.026, 0.02, 0.014, 0.53 - h, h, "metal")
        it.box(x, 0.026, 0.028, 0.02, 0.42, 0.11, OAK_DARK)
    it.box(0.0, 0.026, 0.07, 0.012, 0.17, 0.09, "metal")
    it.plan = [("rect", 0, 0.05, W, 0.12, True), ("rect", 0, zc, w, d, False)]
    return done(it, ["bbq", "balcony grill", "charcoal grill", "space saving", "folding", "small garden"], {"body": {case}, "wood": {OAK, OAK_DARK}}, {"body": "case"}, room=["garden", "terrace", "balcony"], mount="wall", wall_y=0.85, slots=[FIRE])


COOKING = (egg_barbecue, offset_smoker, pellet_grill, griddle, argentinian_grill, tandoor, ice_trough, garden_bar, drinks_dispenser, wall_barbecue)


# ------------------------------------------------------------------------------------------------- smart garden and rainwater


def weather_mast() -> X:
    it = X("weather_mast_station", "Weather mast with wind cups, vane and rain collector")
    it.box(0, 0, 0.3, 0.3, 0, 0.014, GALV)
    for sx in (-1, 1):
        for sz in (-1, 1):
            it.post(sx * 0.11, sz * 0.11, 0.026, 0.014, 0.016, GREY)
            it.beam((sx * 0.1, 0.01, sz * 0.1), (sx * 0.015, 0.2, sz * 0.015), 0.012, GALV, 0.012)
    it.post(0, 0, 0.055, 0.014, 1.95, GALV)
    it.lathe(0, 0, 0.06, 0.06, 1.96, 0.03, IRON, [[1, 0], [1, 0.5], [0, 1]])
    y = 1.9
    it.cylx(0, 0, 1.06, 0.034, y, GALV)
    it.box(0, 0, 0.08, 0.075, y - 0.035, 0.07, GREY)
    # wind cups
    x = -0.5
    it.post(x, 0, 0.034, y, 0.13, IRON)
    spin = {"bind": {"slot": "wind", "kind": "spin", "axis": "y", "amount": 45}}
    cy = y + 0.175
    it.lathe(x, 0, 0.06, 0.06, cy - 0.045, 0.075, IRON, [[1, 0], [1, 0.6], [0.5, 1], [0, 1]], **spin)
    it.box(x, 0, 0.34, 0.012, cy - 0.006, 0.012, IRON, **spin)
    it.box(x, 0, 0.012, 0.34, cy - 0.006, 0.012, IRON, **spin)
    for dx, dz in ((1, 0), (0, 1), (-1, 0), (0, -1)):  # each cup is open on the side it turns away from
        px, pz = x + 0.18 * dx, 0.18 * dz
        ox, oz = -dz, dx
        it.sphere(px, pz, 0.075 if ox else 0.105, 0.075 if oz else 0.105, cy - 0.0525, 0.105, "#c8342c", **spin)
        if ox:
            it.cylx(px - 0.032 * ox, pz, 0.018, 0.105, cy, "#5e1512", **spin)
        else:
            it.cylz(px, pz - 0.032 * oz, 0.018, 0.105, cy, "#5e1512", **spin)
    # the vane
    x = 0.5
    it.post(x, 0, 0.034, y, 0.13, IRON)
    it.lathe(x, 0, 0.055, 0.055, y + 0.13, 0.05, IRON, [[1, 0], [1, 0.6], [0.5, 1], [0, 1]])
    it.cylx(x, 0, 0.36, 0.016, y + 0.175, IRON)
    it.poly("z", [(x + 0.07, y + 0.17), (x + 0.2, y + 0.1), (x + 0.24, y + 0.1), (x + 0.21, y + 0.175), (x + 0.24, y + 0.25), (x + 0.2, y + 0.25), (x + 0.07, y + 0.18)], 0, 0.008, "#c8342c")
    it.poly("z", [(x - 0.17, y + 0.148), (x - 0.17, y + 0.202), (x - 0.25, y + 0.175)], 0, 0.016, "#c8342c")
    # rain collector on its own arm
    it.box(0, 0.1, 0.03, 0.17, 1.42, 0.03, GALV)
    it.box(0, 0, 0.075, 0.07, 1.4, 0.07, GREY)
    it.lathe(0, 0.24, 0.2, 0.2, 1.4, 0.26, CASE, [[0.62, 0], [0.66, 0.25], [1, 0.5], [1, 1], [0.93, 1], [0.9, 0.7], [0.15, 0.5], [0, 0.5]])
    it.post(0, 0.24, 0.03, 1.532, 0.004, IRON)
    # radiation shield for the thermometer, the data box and its solar panel
    it.cylx(-0.1, 0, 0.16, 0.026, 1.32, GALV)
    for k in range(5):
        it.lathe(-0.2, 0, 0.15, 0.15, 1.2 + 0.034 * k, 0.03, CASE, [[1, 0], [0.62, 1], [0, 1]])
    it.post(-0.2, 0, 0.07, 1.19, 0.19, GREY)
    it.rbox(0, 0.06, 0.16, 0.08, 0.98, 0.2, CASE, r=0.15)
    it.sphere(0.045, 0.101, 0.016, 0.01, 1.14, 0.016, "#41c46b", bind={"slot": "status", "kind": "blink"})
    it.beam((0, 1.05, 0.14), (0, 1.15, 0.055), 0.008, "#22324d", 0.2)
    it.beam((0, 1.043, 0.133), (0, 1.143, 0.048), 0.012, GALV, 0.214)
    it.plan = [("circle", 0, 0, 0.05), ("line", -0.5, 0, 0.5, 0), ("circle", -0.5, 0, 0.2), ("circle", 0, 0.24, 0.1), ("line", 0.3, 0, 0.74, 0)]
    return done(it, ["weather station", "anemometer", "rain gauge", "wind speed", "thermometer", "sensor", "solar"], {"accent": {"#c8342c"}}, {"accent": "second"}, room=["garden"], family="sensor", electric=True,
                slots=[{"id": "wind", "name": {"en": "Wind speed"}, "domains": ["sensor", "number", "input_number", "input_boolean"]}, {"id": "status", "kind": "status", "name": {"en": "Station"}}])


def soil_probe() -> X:
    it = X("soil_moisture_probe", "Soil moisture probe with transmitter")
    it.lathe(0, 0, 0.2, 0.16, 0, 0.035, SOIL, [[1, 0], [0.92, 0.45], [0.6, 0.85], [0, 1]])
    for x, z, s in ((-0.06, 0.035, 0.028), (0.055, 0.03, 0.022), (0.03, -0.045, 0.03), (-0.04, -0.04, 0.02)):
        it.sphere(x, z, s, s, 0.012, s * 0.8, "#5b4431")
    for x in (-0.018, 0.018):
        it.box(x, 0, 0.012, 0.004, 0.02, 0.1, "metal")
    it.loft(0, 0, 0.05, 0.016, 0.115, 0.022, IRON, tw=0.056, td=0.026)
    it.rbox(0, 0, 0.062, 0.03, 0.135, 0.085, "#f0f1ec", r=0.35)
    it.box(0, 0.0152, 0.036, 0.003, 0.152, 0.03, "#5fa05a")
    it.lathe(0, 0.0172, 0.014, 0.002, 0.157, 0.02, "#f0f1ec", [[0.5, 0], [1, 0.3], [0.7, 0.6], [0, 1]])
    it.sphere(0, 0.0145, 0.008, 0.005, 0.2, 0.008, "#41c46b", bind={"slot": "status", "kind": "blink"})
    it.post(0.019, 0, 0.012, 0.215, 0.012, IRON)
    it.post(0.019, 0, 0.007, 0.225, 0.055, IRON)
    it.plan = [("circle", 0, 0, 0.08), ("rect", 0, 0, 0.062, 0.03, True)]
    return done(it, ["plant sensor", "humidity", "irrigation", "zigbee", "smart garden", "watering", "flower care"], {"body": {"#f0f1ec"}, "accent": {"#5fa05a"}}, {"body": "case", "accent": "second"}, room=["garden", "greenhouse", "terrace"], family="sensor", electric=True,
                slots=[{"id": "status", "kind": "status", "name": {"en": "Soil too dry"}}])


def rain_sensor() -> X:
    it = X("rain_sensor_gutter", "Rain sensor on a gutter bracket")
    gutter = "#4a4e53"
    it.box(0, -0.075, 0.6, 0.02, 0.02, 0.2, "#eceae2")  # fascia board
    it.poly("x", arc(0, 0.13, 0.065, 0.06, 180, 360, 10), 0, 0.56, gutter)
    for z in (-0.0635, 0.0635):
        it.cylx(0, z, 0.56, 0.012, 0.132, gutter)
    for x in (-0.2, 0.2):
        it.poly("x", arc(0, 0.13, 0.073, 0.063, 185, 355, 10), x, 0.03, "#3a3d41")
        it.box(x, -0.068, 0.03, 0.012, 0.1, 0.06, "#3a3d41")
    # clamp over the front rim, arm and the sensor with its vented cap
    it.box(0.06, 0.077, 0.05, 0.01, 0.075, 0.075, "metal")
    it.box(0.06, 0.066, 0.05, 0.03, 0.142, 0.008, "metal")
    it.cylz(0.06, 0.09, 0.03, 0.02, 0.1, BRASS)
    it.box(0.06, 0.077, 0.022, 0.008, 0.14, 0.12, "metal")
    it.box(0.06, 0.095, 0.022, 0.04, 0.25, 0.01, "metal")
    it.lathe(0.06, 0.12, 0.06, 0.06, 0.235, 0.075, CASE, [[0.8, 0], [1, 0.1], [1, 1], [0, 1]])
    for k in range(3):
        it.post(0.06, 0.12, 0.062, 0.25 + 0.018 * k, 0.007, "#5c6166")
    it.lathe(0.06, 0.12, 0.078, 0.078, 0.31, 0.04, CASE, [[1, 0], [1, 0.25], [0.75, 0.7], [0.3, 1], [0, 1]])
    it.sphere(0.06, 0.158, 0.01, 0.008, 0.313, 0.01, "#3a8dde", bind={"slot": "rain", "kind": "blink"})
    it.beam((0.06, 0.238, 0.115), (0.13, 0.145, 0.066), 0.007, IRON)
    it.beam((0.13, 0.148, 0.068), (0.3, 0.14, 0.068), 0.007, IRON)
    it.plan = [("rect", 0, -0.075, 0.6, 0.02, True), ("rect", 0, 0, 0.56, 0.13, False), ("circle", 0.06, 0.12, 0.039)]
    return done(it, ["rain detector", "weather", "irrigation", "awning sensor", "smart garden", "roof"], {"body": {gutter}, "white": {"#eceae2"}}, {"body": "main"}, room=["garden"], mount="wall", wall_y=2.3, family="sensor", electric=True,
                slots=[{"id": "rain", "kind": "status", "name": {"en": "Rain"}}])


def irrigation_controller() -> X:
    it = X("irrigation_controller_6", "Irrigation controller with zone lights")
    case, face = "#e9ebe8", "#3b4248"
    it.box(0, -0.0475, 0.25, 0.012, 0.09, 0.2, GREY)
    it.rbox(0, 0, 0.3, 0.09, 0.06, 0.26, case, r=0.18)
    it.rbox(0, 0.039, 0.27, 0.02, 0.075, 0.23, face, r=0.3)
    it.box(-0.045, 0.05, 0.14, 0.004, 0.225, 0.06, LCD)
    it.box(-0.045, 0.0525, 0.055, 0.002, 0.243, 0.022, "#2f4038")
    for i in range(3):
        it.box(-0.095 + 0.016 * i, 0.0525, 0.01, 0.002, 0.236, 0.012 + 0.01 * i, "#2f4038")
    it.cylz(0.083, 0.054, 0.012, 0.075, 0.25, "#d8dcda")  # the programme dial
    it.cylz(0.083, 0.065, 0.02, 0.05, 0.25, "#5fa05a")
    it.box(0.083, 0.0765, 0.006, 0.004, 0.252, 0.02, "#f2f4f0")
    for i in range(6):  # a light and a button for each zone
        x = -0.105 + 0.042 * i
        it.sphere(x, 0.05, 0.02, 0.012, 0.178, 0.02, "#41c46b", bind={"slot": f"zone_{i + 1}", "kind": "blink"})
        it.box(x, 0.0502, 0.028, 0.006, 0.142, 0.022, "#aeb5ba")
        it.box(x, 0.0502, 0.003, 0.003, 0.168, 0.009, "#aeb5ba")
    it.poly("z", [(-0.02, 0.1), (0.02, 0.1), (0.024, 0.115), (0, 0.128), (-0.024, 0.115)], 0.0505, 0.004, "#5fa05a")
    # the cable to the valves and the supply
    for i in range(5):
        x = -0.06 + 0.02 * i
        it.post(x, 0, 0.011, -0.12, 0.185, ("#3f8f4a", "#c8342c", "#e0c23c", "#3a72b8", "#e8e8e4")[i])
    it.post(0.09, 0, 0.022, 0.045, 0.02, IRON)
    it.post(0.09, 0, 0.011, -0.12, 0.17, IRON)
    it.box(0.0, -0.028, 0.26, 0.05, -0.13, 0.05, GREY)
    return done(it, ["sprinkler timer", "watering", "valves", "smart garden", "lawn", "drip"], {"body": {case}, "accent": {"#5fa05a"}}, {"body": "case", "accent": "second"}, room=["garden", "terrace", "garage", "shed"], mount="wall", wall_y=1.3, electric=True,
                slots=[{"id": f"zone_{i}", "kind": "status", "name": {"en": f"Zone {i}"}, "domains": ["valve", "switch", "binary_sensor", "input_boolean"]} for i in range(1, 7)])


def rain_chain() -> X:
    it = X("rain_chain_cups", "Rain chain with cups and a basin")
    top = 2.4
    it.poly("x", arc(0, top + 0.02, 0.065, 0.058, 180, 360, 10), 0, 0.5, COPPER)
    for z in (-0.063, 0.063):
        it.cylx(0, z, 0.5, 0.013, top + 0.022, COPPER)
    it.lathe(0, 0, 0.085, 0.085, top - 0.115, 0.075, COPPER, [[0.6, 0], [0.6, 0.6], [1, 1], [0, 1]])
    n, pitch = 10, 0.205
    for i in range(n):
        y = top - 0.29 - pitch * i
        it.lathe(0, 0, 0.13, 0.13, y, 0.11, COPPER, [[0.3, 0], [0.55, 0.12], [0.75, 0.55], [1, 1], [0.92, 1], [0.65, 0.55], [0.4, 0.2], [0, 0.2]])
        it.box(0, 0, 0.014, 0.014, y - 0.115 if i < n - 1 else 0.1, 0.13 if i < n - 1 else y - 0.09, "#8f4f2c")
        it.poly("x" if i % 2 else "z", arc(0, y + 0.075, 0.048, 0.036, 0, 180, 8), 0, 0.01, "#8f4f2c")
    it.box(0, 0, 0.014, 0.014, top - 0.18, 0.08, "#8f4f2c")
    it.box(0, 0, 0.014, 0.014, top - 0.27, 0.1, "#8f4f2c")
    # the basin with pebbles
    it.lathe(0, 0, 0.5, 0.5, 0, 0.2, ANTHRACITE, [[0.6, 0], [0.86, 0.3], [1, 0.9], [1, 1], [0.92, 1], [0.8, 0.55], [0, 0.55]])
    it.post(0, 0, 0.42, 0.105, 0.012, WATER)
    r = random.Random("pebbles")
    for i in range(12):
        a = 2 * math.pi * i / 12 + r.uniform(-0.15, 0.15)
        q = (0.155, 0.085)[i % 2]
        s = r.uniform(0.07, 0.1)
        it.sphere(q * math.cos(a), q * math.sin(a), s, s * 0.8, 0.095, s * 0.6, ("#a9a59b", "#8b877e", "#c2beb3")[i % 3], rot=r.randrange(0, 180, 30))
    it.plan = [("circle", 0, 0, 0.25), ("circle", 0, 0, 0.065), ("rect", 0, 0, 0.5, 0.13, False)]
    return done(it, ["downpipe", "gutter", "copper", "japanese", "kusari doi", "rainwater"], {"metal": {COPPER, "#8f4f2c"}, "pot": {ANTHRACITE}}, room=["garden", "terrace", "porch"])


def slim_tank() -> X:
    it = X("rainwater_tank_slim_wall", "Slim rainwater tank with level gauge")
    c, dark = "#59646b", "#49535a"
    W, D, H = 1.2, 0.36, 1.75
    it.box(0, 0, W + 0.04, D + 0.02, 0, 0.05, STONE)
    it.rbox(0, 0, W, D - 0.02, 0.05, H - 0.05, c, r=0.22)
    for i in range(5):  # ribs moulded in the wall
        it.rbox(-0.34 + 0.205 * i, D / 2 - 0.012, 0.115, 0.036, 0.42, 1.18, dark, r=0.45)
    for y in (0.3, 1.63):
        it.rbox(0, 0, W + 0.014, D - 0.004, y, 0.05, dark, r=0.3)
    # gauge: a clear tube with the water in it and marks beside it
    x, z = -0.5, D / 2 + 0.022
    it.box(x, D / 2 - 0.004, 0.085, 0.012, 0.36, 1.24, "#f0f1ec")
    it.post(x, z, 0.036, 0.4, 1.16, "glass")
    it.post(x, z, 0.026, 0.402, 1.05, "#2f8fd6", bind={"slot": "fill", "kind": "level"})
    for y in (0.38, 1.55):
        it.rbox(x, z - 0.008, 0.05, 0.046, y, 0.035, IRON, r=0.3)
    for i in range(6):
        it.box(x + 0.03, D / 2 + 0.003, 0.02 if i % 5 else 0.024, 0.004, 0.44 + 0.21 * i, 0.007, IRON)
    # filler lid, inlet from the downpipe, tap and overflow
    it.post(0.32, 0, 0.26, H, 0.04, IRON)
    it.post(0.32, 0, 0.08, H + 0.04, 0.02, IRON)
    it.post(-0.36, -0.07, 0.085, H - 0.01, 0.42, "#7d8489")
    it.post(-0.36, -0.07, 0.105, H, 0.05, IRON)
    it.cylz(0.36, D / 2 + 0.03, 0.09, 0.03, 0.22, BRASS)
    it.post(0.36, D / 2 + 0.066, 0.026, 0.155, 0.075, BRASS)
    it.box(0.36, D / 2 + 0.045, 0.07, 0.016, 0.24, 0.014, "#a3171e")
    it.cylx(W / 2 + 0.03, 0, 0.09, 0.055, 1.52, IRON)
    it.post(W / 2 + 0.06, 0, 0.055, 0.05, 1.49, "#7d8489")
    it.plan = [("rect", 0, 0, W, D, False), ("circle", 0.32, 0, 0.13), ("circle", -0.36, -0.07, 0.043)]
    return done(it, ["water butt", "rain barrel", "water storage", "harvesting", "wall tank", "tap"], {"body": {c, dark}}, {"body": "main"}, room=["garden", "terrace", "balcony"], family="water_butt", variant={"en": "Slim wall tank, 500 l"},
                slots=[{"id": "fill", "kind": "level", "name": {"en": "Water level"}}])


def caged_tank() -> X:
    it = X("rainwater_tank_caged_pallet", "Caged rainwater tank on a pallet")
    W, D = 1.2, 1.0
    for z in (-0.44, 0, 0.44):
        it.box(0, z, W, 0.1, 0, 0.022, OAK_DARK)
        for x in (-0.53, 0, 0.53):
            it.box(x, z, 0.14, 0.1, 0.022, 0.08, OAK)
    it.box(0, 0, W, D, 0.102, 0.024, OAK)
    y0, h = 0.135, 0.98
    it.box(0, 0, W - 0.02, D - 0.02, 0.126, 0.012, GALV)
    it.rbox(0, 0, W - 0.09, D - 0.09, y0, h, "#e8eef0", r=0.12)
    it.rbox(0, 0, W - 0.078, D - 0.078, y0 + 0.012, h * 0.78, "#b9d9e6", r=0.12, bind={"slot": "fill", "kind": "level"})
    t = 0.022
    for s in (-1, 1):  # the cage
        for i in range(5):
            it.box(-W / 2 + 0.03 + (W - 0.06) * i / 4, s * (D / 2 - 0.013), t, t, y0, h + 0.01, GALV)
        for i in range(3):
            it.box(s * (W / 2 - 0.013), -0.235 + 0.235 * i, t, t, y0, h + 0.01, GALV)
        for k in range(4):
            y = y0 + 0.1 + 0.295 * k
            it.box(0, s * (D / 2 - 0.004), W, 0.018, y, 0.024, GALV)
            it.box(s * (W / 2 - 0.004), 0, 0.018, D - 0.01, y, 0.024, GALV)
        it.box(s * 0.27, 0, 0.035, D, y0 + h + 0.002, 0.022, GALV)
    it.post(0, 0, 0.24, y0 + h - 0.005, 0.05, "#c8342c")
    it.post(0, 0, 0.1, y0 + h + 0.045, 0.014, "#a32a24")
    # drain valve low at the front, the plate on the cage
    it.cylz(0, D / 2 + 0.02, 0.13, 0.085, 0.215, "#3b4248")
    it.cylz(0, D / 2 + 0.095, 0.03, 0.1, 0.215, IRON)
    it.box(0, D / 2 + 0.03, 0.03, 0.03, 0.25, 0.045, IRON)
    it.box(0.035, D / 2 + 0.03, 0.13, 0.03, 0.29, 0.016, "#c8342c")
    it.box(-0.29, D / 2 + 0.009, 0.24, 0.008, 0.62, 0.17, "#dfe3e5")
    it.plan = [("rect", 0, 0, W, D, False), ("circle", 0, 0, 0.12), ("line", -0.27, -0.5, -0.27, 0.5), ("line", 0.27, -0.5, 0.27, 0.5)]
    return done(it, ["ibc", "water butt", "1000 litres", "water storage", "harvesting", "container", "allotment"], {"wood": {OAK, OAK_DARK}, "metal": {GALV}}, room=["garden", "shed"], family="water_butt", variant={"en": "Caged, 1,000 l"},
                slots=[{"id": "fill", "kind": "level", "name": {"en": "Water level"}}])


def pump_set() -> X:
    it = X("rainwater_pump_vessel", "Rainwater pump with pressure vessel")
    blue, motor = "#2f66a8", "#4d7f5b"
    it.box(0, 0, 0.86, 0.46, 0, 0.05, STONE)
    it.box(0, 0, 0.78, 0.38, 0.05, 0.018, GREY)
    # the vessel on its three feet
    vx = -0.22
    for a in (90, 210, 330):
        r = math.radians(a)
        it.beam((vx + 0.16 * math.cos(r), 0.062, 0.145 * math.sin(r)), (vx + 0.11 * math.cos(r), 0.2, 0.11 * math.sin(r)), 0.03, IRON)
    it.lathe(vx, 0, 0.35, 0.35, 0.13, 0.6, blue, [[0, 0], [0.55, 0.03], [0.88, 0.12], [1, 0.22], [1, 0.78], [0.88, 0.88], [0.55, 0.97], [0, 1]])
    it.post(vx, 0, 0.358, 0.42, 0.02, "#264f82")
    it.post(vx, 0, 0.05, 0.725, 0.03, BRASS)
    it.box(vx, 0.176, 0.12, 0.006, 0.5, 0.09, "#e6eaec")
    # the pump: finned motor, fan cowl, terminal box and the pump head
    px, py = 0.22, 0.235
    for s in (-1, 1):
        it.box(px + 0.03 + s * 0.06, 0, 0.03, 0.17, 0.068, 0.08, IRON)
    it.cylx(px + 0.04, 0, 0.22, 0.17, py, motor)
    for k in range(6):
        it.cylx(px - 0.045 + 0.034 * k, 0, 0.009, 0.188, py, "#3c6749")
    it.cylx(px + 0.17, 0, 0.05, 0.19, py, IRON)
    it.rbox(px + 0.04, 0, 0.11, 0.1, py + 0.08, 0.055, IRON, r=0.2)
    it.cylx(px - 0.1, 0, 0.07, 0.21, py, "metal")
    it.cylx(px - 0.142, 0, 0.02, 0.15, py, GREY)
    # pipes: suction in front, delivery up and over to the vessel
    it.cylz(px - 0.1, 0.15, 0.12, 0.05, py, BRASS)
    it.cylz(px - 0.1, 0.21, 0.03, 0.075, py, "#3a72b8")
    it.post(px - 0.1, 0, 0.042, py + 0.09, 0.49, "metal")
    ty = py + 0.56
    it.cylx((vx + px - 0.1) / 2, 0, px - 0.1 - vx + 0.05, 0.042, ty, "metal")
    it.post(vx, 0, 0.042, 0.745, 0.07, "metal")
    # controller with its gauge and light on the delivery pipe
    it.rbox(px - 0.1, 0.012, 0.11, 0.09, 0.5, 0.17, "#e2703a", r=0.2)
    it.cylz(px - 0.1, 0.062, 0.02, 0.07, 0.615, IRON)
    it.cylz(px - 0.1, 0.073, 0.004, 0.058, 0.615, "#f4f4ee")
    it.box(px - 0.092, 0.0765, 0.024, 0.003, 0.615, 0.005, "#c8342c")
    it.sphere(px - 0.1, 0.057, 0.018, 0.012, 0.535, 0.018, "#41c46b", bind={"slot": "running", "kind": "blink"})
    it.beam((px + 0.04, py + 0.12, -0.03), (px - 0.07, 0.52, -0.01), 0.013, IRON)
    it.plan = [("rect", 0, 0, 0.86, 0.46, False), ("circle", vx, 0, 0.175), ("rect", px, 0, 0.36, 0.19, True)]
    return done(it, ["booster pump", "waterworks", "pressure tank", "irrigation", "well", "harvesting"], {"body": {blue}, "accent": {motor, "#3c6749"}}, {"body": "main", "accent": "second"}, room=["garden", "garage", "utility", "plantroom", "cellar"], electric=True,
                slots=[{"id": "running", "kind": "status", "name": {"en": "Pump"}}])


def downpipe_diverter() -> X:
    it = X("downpipe_diverter_leaf_filter", "Downpipe diverter with leaf filter")
    pipe, body = "#7d8489", "#3b4248"
    d = 0.08
    it.post(0, 0, d, 0, 0.42, pipe)
    it.post(0, 0, d, 0.95, 0.35, pipe)
    it.lathe(0, 0, 0.1, 0.1, 0.95, 0.05, pipe, [[1, 0], [1, 0.8], [0.8, 1], [0, 1]])
    for y in (0.12, 1.16):  # wall clips
        it.post(0, 0, d + 0.014, y, 0.03, body)
        it.box(0, -0.055, 0.05, 0.05, y, 0.03, body)
        it.box(0, -0.085, 0.09, 0.012, y - 0.015, 0.06, body)
    # the open leaf filter: a sloping mesh between two cheeks, the leaves slide off the front
    for s in (-1, 1):
        it.poly("x", [(-0.06, 0.66), (0.07, 0.66), (0.12, 0.7), (0.05, 0.95), (-0.06, 0.95)], s * 0.075, 0.008, body)
    it.box(0, -0.057, 0.142, 0.008, 0.66, 0.29, body)
    it.box(0, -0.005, 0.158, 0.11, 0.946, 0.012, body)
    a, b = (-0.053, 0.87), (0.115, 0.695)
    it.poly("x", bar(a, b, 0.006), 0, 0.142, "#c9ced2")
    for i in range(7):
        x = -0.06 + 0.02 * i
        it.poly("x", bar((a[0] + 0.004, a[1] + 0.004), (b[0] + 0.004, b[1] + 0.004), 0.008), x, 0.005, "#6b737a")
    for i, (x, t, c) in enumerate(((-0.035, 0.5, "#b4702c"), (0.03, 0.66, "#8f8a35"), (0.0, 0.84, "#a8482a"), (0.045, 0.36, "#c08a34"))):
        z, y = a[0] + (b[0] - a[0]) * t + 0.011, a[1] + (b[1] - a[1]) * t + 0.003
        it.sphere(x, z, 0.04, 0.03, y - 0.004, 0.016, c, rot=35 * i)
    it.poly("x", [(-0.06, 0.6), (0.05, 0.6), (0.075, 0.662), (-0.06, 0.662)], 0, 0.158, body)
    # the diverter below it with its lever and the hose to the water butt
    it.post(0, 0, 0.125, 0.41, 0.2, body)
    for y in (0.41, 0.575):
        it.post(0, 0, 0.137, y, 0.025, "#2b3035")
    it.cylz(0, 0.068, 0.03, 0.055, 0.51, "#d9862f")
    it.box(0, 0.088, 0.018, 0.012, 0.485, 0.075, "#d9862f")
    it.cylx(0.08, 0, 0.07, 0.05, 0.47, "#2b3035")
    it.cylx(0.13, 0, 0.05, 0.036, 0.47, "#4d7f5b")
    it.poly("z", arc(0.15, 0.37, 0.118, 0.082, 90, 0, 8), 0, 0.036, "#4d7f5b")
    it.box(0.25, 0, 0.036, 0.036, 0.1, 0.272, "#4d7f5b")
    it.plan = [("circle", 0, 0, 0.05), ("rect", 0, 0.03, 0.158, 0.17, False), ("line", 0.05, 0, 0.26, 0)]
    return done(it, ["rain diverter", "gutter", "rainwater", "water butt filler", "drain", "harvesting"], {"body": {pipe}, "accent": {body}}, {"body": "main", "accent": "second"}, room=["garden", "terrace"], mount="wall", wall_y=0.35)


def power_bollard() -> X:
    it = X("power_bollard_outdoor", "Outdoor power bollard with covered sockets")
    c, dark = "#4b5157", "#33383d"
    it.box(0, 0, 0.24, 0.24, 0, 0.012, GALV)
    for sx in (-1, 1):
        for sz in (-1, 1):
            it.post(sx * 0.097, sz * 0.097, 0.022, 0.012, 0.012, GREY)
    it.rbox(0, 0, 0.17, 0.17, 0.012, 0.86, c, r=0.12)
    it.rbox(0, 0, 0.186, 0.186, 0.862, 0.035, dark, r=0.3)
    it.box(0, 0.0855, 0.128, 0.008, 0.36, 0.45, dark)
    z = 0.09
    # lower socket under its closed cover, upper one with the cover lifted
    for y, lifted in ((0.4, False), (0.6, True)):
        it.rbox(0, z + 0.006, 0.108, 0.026, y, 0.12, "#c9ced2", r=0.2)
        if lifted:
            it.box(0, z + 0.02, 0.088, 0.004, y + 0.014, 0.092, "#f1f2ee")
            it.box(0, z + 0.0225, 0.01, 0.003, y + 0.07, 0.022, IRON)
            for s in (-1, 1):
                it.box(s * 0.02, z + 0.0225, 0.018, 0.003, y + 0.036, 0.01, IRON)
            it.beam((0, y + 0.118, z + 0.014), (0, y + 0.17, z + 0.115), 0.012, "#8fa3ad", 0.108)
            for s in (-1, 1):
                it.beam((s * 0.05, y + 0.107, z + 0.02), (s * 0.05, y + 0.159, z + 0.119), 0.022, "#8fa3ad", 0.008)
        else:
            it.rbox(0, z + 0.027, 0.106, 0.024, y + 0.004, 0.112, "#8fa3ad", r=0.3)
            it.box(0, z + 0.042, 0.04, 0.01, y + 0.01, 0.014, dark)
        it.cylx(0, z + 0.016, 0.112, 0.014, y + 0.12, dark)
    it.sphere(0, z + 0.001, 0.018, 0.012, 0.775, 0.018, "#41c46b", bind={"slot": "power", "kind": "blink"})
    it.box(0, 0.0852, 0.05, 0.004, 0.15, 0.05, "#e6b93a")
    it.poly("z", [(-0.004, 0.158), (0.012, 0.178), (0.002, 0.178), (0.006, 0.194), (-0.01, 0.174), (0, 0.174)], 0.088, 0.003, IRON)
    it.plan = [("rect", 0, 0, 0.17, 0.17, True), ("rect", 0, 0, 0.24, 0.24, False)]
    return done(it, ["garden socket", "outlet", "electric", "ip66", "extension", "pedestal"], {"body": {c}, "accent": {dark}}, {"body": "case", "accent": "second"}, room=["garden", "terrace"], electric=True,
                slots=[{"id": "power", "kind": "status", "name": {"en": "Socket"}}])


SMART = (weather_mast, soil_probe, rain_sensor, irrigation_controller, rain_chain, slim_tank, caged_tank, pump_set, downpipe_diverter, power_bollard)


def living_items() -> list[Item]:
    return [make() for make in (*SEATING, *COOKING, *SMART)]
