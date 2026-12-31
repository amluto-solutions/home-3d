"""Rooms and buildings for the optional pack amluto.european-home: our own designs.

`living_items()` gives beds, wardrobes, benches, clocks and small things for bedroom and living room, `building_items()`
the things of a hall, a stairwell, a cellar and a front wall. All at true sizes in metres, the front at +z.
"""

from __future__ import annotations

import math

from gen_garden_living import X, arc, done
from pack_builder import Item

# colours
OAK = "#b98d5c"
OAK_DARK = "#8f683c"
PINE = "#d0a068"
PINE_DARK = "#a8763f"
WALNUT = "#7a5234"
WALNUT_DARK = "#5a3a24"
LINEN = "#efe9dc"
WHITE = "#f4f3ee"
CREAM = "#e9dfc8"
GREY = "#8c9198"
GREY_DARK = "#5d636b"
IRON = "#25262a"
STEEL = "#b8bdc2"
STEEL_DARK = "#7b828a"
BRASS = "#c39a45"
RED = "#a8322d"
BLUE = "#33588f"
GREEN = "#4b6b52"
LEAF = "#4f7f3c"
LEAF_DARK = "#37602f"
GLASS = "#bcd3da"
MIRROR = "#cfdde2"
STONE = "#b9b2a5"
STONE_DARK = "#8f897e"

LIVING = ["living", "dining"]


def ring(it: X, axis: str, at: float, cx: float, cy: float, r: float, inner: float, thick: float, color: str, **kw) -> None:
    """A whole ring, made of two half ones (an outline has at most 24 points)."""
    for a in (0, 180):
        it.poly(axis, arc(cx, cy, r, inner, a, a + 180, 11), at, thick, color, **kw)


def star(cx: float, cy: float, r: float, inner: float, n: int, turn: float = 90) -> list[tuple[float, float]]:
    pts = []
    for i in range(2 * n):
        a = math.radians(turn + 180 * i / n)
        q = inner if i % 2 else r
        pts.append((cx + q * math.cos(a), cy + q * math.sin(a)))
    return pts


def heart(cx: float, cy: float, w: float, h: float) -> list[tuple[float, float]]:
    """A heart round its middle: point down."""
    half = [(0, -0.5), (0.3, -0.18), (0.48, 0.12), (0.48, 0.34), (0.36, 0.49), (0.17, 0.49), (0, 0.32)]
    full = half + [(-a, b) for a, b in half[-2:0:-1]]
    return [(cx + a * w, cy + b * h) for a, b in full]


def crest(w: float, y0: float, y1: float, rise: float, n: int = 12, power: float = 1.0) -> list[tuple[float, float]]:
    """A board from y0 to y1 with a top that swells by `rise` in the middle."""
    top = [(w / 2 - w * i / n, y1 + rise * (0.5 - 0.5 * math.cos(2 * math.pi * i / n)) ** power) for i in range(n + 1)]
    return [(-w / 2, y0), (w / 2, y0), *top]


def soft(it: X, a: tuple[float, float], b: tuple[float, float], t: float, x: float, wide: float, color: str) -> None:
    """A loose cushion that lies on the slope from a to b (z, y), its long edges bevelled."""
    dz, dy = b[0] - a[0], b[1] - a[1]
    n = math.hypot(dz, dy)
    uz, uy = dz / n, dy / n
    c = 0.32 * t
    out = [(0, -t / 2 + c), (c, -t / 2), (n - c, -t / 2), (n, -t / 2 + c), (n, t / 2 - c), (n - c, t / 2), (c, t / 2), (0, t / 2 - c)]
    pts = [(a[0] + s * uz - q * uy, a[1] + s * uy + q * uz) for s, q in out]
    it.poly("x", pts, x, wide, color)


def dial(it: X, x: float, y: float, z: float, r: float, face: str = WHITE, ink: str = IRON) -> None:
    """A clock face at z: twelve marks and two hands."""
    it.cylz(x, z + 0.003, 0.006, 2 * r, y, face)
    it.poly("z", star(x, y, r * 0.93, r * 0.6, 12), z + 0.007, 0.002, ink)
    it.cylz(x, z + 0.009, 0.004, r * 1.44, y, face)
    it.beam((x, y, z + 0.013), (x - r * 0.4, y + r * 0.24, z + 0.013), r * 0.09, ink, 0.003)
    it.beam((x, y, z + 0.0165), (x + r * 0.3, y + r * 0.62, z + 0.0165), r * 0.06, ink, 0.003)
    it.cylz(x, z + 0.017, 0.006, r * 0.14, y, ink)


# ------------------------------------------------------------------------------------------------- beds


def box_spring() -> X:
    it = X("box_spring_bed_180", "Box spring bed, 180 cm", "bed")
    c, duvet, runner = "#7d8590", WHITE, "#4c5a68"
    for sx in (-1, 1):
        for z in (-0.85, 0.9):
            it.post(sx * 0.8, z, 0.05, 0, 0.1, STEEL)
        it.rbox(sx * 0.4515, 0.02, 0.9, 2.0, 0.1, 0.26, c, r=0.12)
        it.rbox(sx * 0.4515, 0.02, 0.898, 1.99, 0.362, 0.21, LINEN, r=0.18)
        it.box(sx * 0.4515, 0.02, 0.905, 1.94, 0.458, 0.012, c)
    it.rbox(0, 0.02, 1.8, 1.98, 0.574, 0.07, WHITE, r=0.4)
    it.box(0, -1.07, 1.84, 0.04, 0.06, 1.08, "#6d7580")
    for i in range(7):
        it.rbox(-0.789 + 0.263 * i, -1.022, 0.26, 0.1, 0.08, 1.09, c, r=0.45)
    it.rbox(0, 0.32, 1.92, 1.42, 0.56, 0.17, duvet, r=0.4)
    it.rbox(0, -0.38, 1.925, 0.3, 0.6, 0.15, "#dfe3e6", r=0.45)
    it.rbox(0, 0.66, 1.945, 0.5, 0.55, 0.192, runner, r=0.35)
    for sx in (-1, 1):
        it.rbox(sx * 0.45, -0.88, 0.76, 0.17, 0.65, 0.5, WHITE, r=0.48)
        it.rbox(sx * 0.45, -0.7, 0.68, 0.17, 0.645, 0.4, "#dfe3e6", r=0.48)
        it.rbox(sx * 0.3, -0.55, 0.42, 0.13, 0.65, 0.28, runner, r=0.48)
    it.plan = [("rect", 0, 0, 1.8, 2.1, False), ("rect", 0, -1.04, 1.84, 0.1, True), ("rect", -0.45, -0.75, 0.75, 0.4, False), ("rect", 0.45, -0.75, 0.75, 0.4, False), ("line", -0.9, -0.35, 0.9, -0.35)]
    return done(it, ["hotel bed", "double mattress", "upholstered", "continental bed"], {"fabric": {c, "#6d7580"}, "cushion": {runner}}, None, room=["bedroom"])


def two_duvets() -> X:
    it = X("double_bed_two_duvets", "Double bed with two duvets", "bed")
    for sx in (-1, 1):
        for z in (-0.98, 0.98):
            it.box(sx * 0.82, z, 0.06, 0.06, 0, 0.3 if z > 0 else 0.98, OAK)
        it.box(sx * 0.835, 0, 0.03, 1.9, 0.2, 0.14, OAK)
        it.rbox(sx * 0.402, 0, 0.8, 1.9, 0.24, 0.2, WHITE, r=0.2)
    it.box(0, 0.985, 1.58, 0.03, 0.2, 0.1, OAK)
    for y in (0.5, 0.66, 0.82):
        it.box(0, -0.98, 1.58, 0.025, y, 0.11, OAK)
    for sx, c in ((-1, "#e8e6df"), (1, "#8ba3b5")):
        it.rbox(sx * 0.41, 0.24, 0.77, 1.36, 0.425, 0.15, c, r=0.48)
        it.rbox(sx * 0.41, 0.05, 0.74, 0.62, 0.53, 0.12, c, r=0.48)  # the end folded back
        it.rbox(sx * 0.41, -0.7, 0.66, 0.46, 0.43, 0.15, WHITE, r=0.48)
    it.plan = [("rect", 0, 0, 1.68, 2.0, False), ("rect", -0.41, 0.24, 0.76, 1.36, True), ("rect", 0.41, 0.24, 0.76, 1.36, True), ("rect", -0.41, -0.7, 0.66, 0.46, False), ("rect", 0.41, -0.7, 0.66, 0.46, False)]
    return done(it, ["scandinavian bed", "separate covers", "160 cm", "oak frame"], {"wood": {OAK}, "fabric": {"#e8e6df"}, "cushion": {"#8ba3b5"}}, room=["bedroom"])


def square_pillows() -> X:
    it = X("bed_square_pillows", "Double bed with square pillows", "bed")
    for sx in (-1, 1):
        it.box(sx * 0.84, -1.0, 0.07, 0.07, 0, 1.06, PINE)
        it.box(sx * 0.84, 1.0, 0.07, 0.07, 0, 0.56, PINE)
        it.box(sx * 0.85, 0, 0.03, 1.94, 0.22, 0.17, PINE)
        for z, h in ((-1.0, 1.06), (1.0, 0.56)):
            it.sphere(sx * 0.84, z, 0.085, 0.085, h - 0.012, 0.08, PINE_DARK)
    it.box(0, -1.005, 1.62, 0.03, 0.4, 0.6, PINE)
    it.box(0, 1.005, 1.62, 0.03, 0.22, 0.28, PINE)
    for z, y in ((-1.0, 0.98), (1.0, 0.49)):
        it.box(0, z, 1.62, 0.055, y, 0.05, PINE_DARK)
    it.rbox(0, 0, 1.6, 1.94, 0.24, 0.23, WHITE, r=0.2)
    it.box(0, 0, 1.69, 1.9, 0.225, 0.03, PINE_DARK)
    for sx in (-1, 1):  # the plumped pillows, each with the dent of a hand
        x = sx * 0.405
        for t, s in ((0.13, 1.0), (0.21, 0.86)):
            w, y0, y1 = 0.38 * s, 0.47 if s == 1 else 0.52, 1.13 if s == 1 else 1.05
            it.poly("z", [(x - w, y0 + 0.03), (x - w + 0.04, y0), (x + w - 0.04, y0), (x + w, y0 + 0.03), (x + w * 0.94, 0.8), (x + w * 1.03, y1 - 0.02), (x + w * 0.95, y1),
                          (x + w * 0.35, y1 - 0.02), (x, y1 - 0.065), (x - w * 0.35, y1 - 0.02), (x - w * 0.95, y1), (x - w * 1.03, y1 - 0.02), (x - w * 0.94, 0.8)], -0.84, t, WHITE if s == 1 else "#ebe9e2")
        # the folded duvets
        it.rbox(sx * 0.4, 0.42, 0.78, 0.98, 0.45, 0.17, "#c9d6c4", r=0.48)
        it.rbox(sx * 0.4, 0.44, 0.76, 0.9, 0.58, 0.16, "#d6e0d1", r=0.48)
    it.plan = [("rect", 0, 0, 1.74, 2.07, False), ("rect", -0.405, -0.84, 0.76, 0.2, True), ("rect", 0.405, -0.84, 0.76, 0.2, True), ("rect", -0.4, 0.42, 0.78, 0.98, False), ("rect", 0.4, 0.42, 0.78, 0.98, False)]
    return done(it, ["80 x 80 pillow", "german bed", "guest house", "feather bed"], {"wood": {PINE, PINE_DARK}, "fabric": {"#c9d6c4", "#d6e0d1"}}, room=["bedroom"])


def french_bed() -> X:
    it = X("french_bed_bolster", "French bed with a bolster", "bed")
    paint, cloth, gilt = "#e4ddcd", "#c9bfae", "#b99f6b"
    for z, y1, rise, y0 in ((-1.0, 1.0, 0.24, 0.3), (1.0, 0.58, 0.12, 0.26)):
        it.poly("z", crest(1.56, y0, y1, rise), z, 0.06, paint)
        it.poly("z", crest(1.38, y0 + 0.12, y1 - 0.08, rise), z, 0.085, cloth)
        for sx in (-1, 1):
            it.lathe(sx * 0.75, z, 0.1, 0.1, 0, y0 + 0.1, paint, [[0.35, 0], [0.55, 0.06], [0.4, 0.25], [0.75, 0.75], [1, 0.9], [0.9, 1], [0, 1]])
            it.lathe(sx * 0.75, z, 0.08, 0.08, y1 - 0.01, 0.09, paint, [[0.5, 0], [0.9, 0.3], [1, 0.55], [0.5, 0.9], [0, 1]])
        s = 0.045
        it.sphere(0, z, 0.2, 2 * s + 0.02, y1 + rise - 0.095, 0.075, gilt)
        for sx in (-1, 1):
            it.sphere(sx * 0.14, z, 0.14, 2 * s + 0.012, y1 + rise - 0.108, 0.05, gilt, rot=0)
    for sx in (-1, 1):
        it.poly("x", [(-0.97, 0.26), (-0.8, 0.3), (0, 0.27), (0.8, 0.3), (0.97, 0.26), (0.97, 0.46), (-0.97, 0.46)], sx * 0.745, 0.04, paint)
    it.rbox(0, 0, 1.42, 1.9, 0.33, 0.24, WHITE, r=0.25)
    it.rbox(0, 0.17, 1.47, 1.55, 0.42, 0.2, "#dcd5e0", r=0.35)
    for i in range(5):  # quilting
        it.box(0, -0.36 + 0.26 * i, 1.36, 0.012, 0.615, 0.008, "#c5bccb")
    it.cylx(0, -0.8, 1.4, 0.24, 0.685, WHITE)
    for sx in (-1, 1):
        it.cylx(sx * 0.7, -0.8, 0.02, 0.19, 0.685, "#dcd5e0")
        it.cylx(sx * 0.712, -0.8, 0.018, 0.05, 0.685, gilt)
        it.cylx(sx * 0.6, -0.8, 0.02, 0.248, 0.685, "#c5bccb")
    it.plan = [("rect", 0, 0, 1.56, 2.06, False), ("rect", 0, -0.8, 1.4, 0.24, True), ("rect", 0, 0.17, 1.47, 1.55, False)]
    return done(it, ["louis style", "upholstered headboard", "traversin", "140 cm", "carved"], {"body": {paint}, "fabric": {cloth}, "cushion": {"#dcd5e0", "#c5bccb"}, "accent": {gilt}}, {"body": "frame", "accent": "trim"}, room=["bedroom"])


def alcove_bed() -> X:
    it = X("alcove_bed_panelled", "Alcove bed", "bed")
    c, dark, curtain = "#5f7f86", "#4a666d", "#b9554a"
    w, h = 2.24, 2.25
    it.box(0, -0.5, w - 0.02, 0.03, 0, h, dark)
    for sx in (-1, 1):
        it.box(sx * (w / 2 - 0.015), -0.0, 0.03, 0.97, 0, h, c)
        it.box(sx * (w / 2 + 0.004), 0, 0.012, 0.6, 0.75, 1.2, dark)
        it.box(sx * (w / 2 - 0.12), 0.485, 0.24, 0.05, 0, h, c)
        it.box(sx * (w / 2 - 0.12), 0.5145, 0.13, 0.012, 0.75, 1.2, dark)
    it.box(0, 0, w, 1.0, h, 0.03, c)
    it.box(0, 0.02, w + 0.1, 1.09, h + 0.03, 0.035, dark)
    it.box(0, 0.02, w + 0.17, 1.15, h + 0.065, 0.045, c)
    # front: arched header, drawers in the base
    it.poly("z", [(0.89, 1.7), (0.89, h), (-0.89, h), (-0.89, 1.7), *[(-0.89 + 1.78 * i / 10, 1.7 + 0.2 * math.sin(math.pi * i / 10)) for i in range(1, 10)]], 0.485, 0.05, c)
    it.poly("z", heart(0, 2.08, 0.13, 0.13), 0.514, 0.01, curtain)
    it.box(0, 0.485, 1.77, 0.05, 0, 0.54, c)
    for sx in (-1, 1):
        it.box(sx * 0.45, 0.518, 0.82, 0.02, 0.1, 0.34, dark)
        it.box(sx * 0.45, 0.53, 0.7, 0.012, 0.15, 0.24, c)
        it.sphere(sx * 0.45, 0.548, 0.04, 0.04, 0.25, 0.04, BRASS)
    it.box(0, 0.5, 1.8, 0.09, 0.54, 0.03, dark)
    # the bed inside, its head on the left
    it.rbox(0, -0.02, 2.14, 0.9, 0.36, 0.26, WHITE, r=0.2)
    it.rbox(0.25, -0.0, 1.55, 0.86, 0.56, 0.17, "#e7dcc0", r=0.45)
    it.rbox(-0.78, -0.04, 0.42, 0.72, 0.6, 0.17, WHITE, r=0.48)
    it.cylx(0, 0.42, 1.76, 0.022, 1.83, BRASS)
    for sx in (-1, 1):
        for i, (o, d) in enumerate(((0.0, 0.07), (0.07, 0.05), (0.135, 0.07))):
            it.loft(sx * (0.84 - o), 0.42, 0.075, d, 0.63, 1.21, curtain if i != 1 else "#a2473d", tx=sx * (0.83 - o * 1.7), tw=0.11)
        it.box(sx * 0.775, 0.42, 0.22, 0.086, 1.1, 0.04, BRASS)
    it.box(0.0, 0.66, 0.5, 0.26, 0.2, 0.03, dark)  # the step
    for sx in (-1, 1):
        it.box(sx * 0.2, 0.66, 0.03, 0.22, 0, 0.2, c)
    it.plan = [("rect", 0, 0, w, 1.02, False), ("rect", 0.25, 0, 1.55, 0.86, True), ("rect", -0.78, -0.04, 0.42, 0.72, False), ("rect", 0, 0.66, 0.5, 0.26, False)]
    return done(it, ["cupboard bed", "box bed", "built-in bed", "bedstead with curtains"], {"body": {c}, "accent": {dark}, "fabric": {curtain, "#a2473d"}, "cushion": {"#e7dcc0"}}, {"body": "main", "accent": "panels"}, room=["bedroom", "loft"])


def alpine_bed() -> X:
    it = X("alpine_carved_bed", "Alpine carved bed", "bed")
    dark, red = PINE_DARK, "#b23a34"
    turned = [[0.7, 0], [0.7, 0.12], [1, 0.16], [0.75, 0.24], [0.75, 0.62], [1, 0.68], [0.7, 0.76], [1, 0.86], [0.85, 0.96], [0, 1]]
    for sx in (-1, 1):
        it.lathe(sx * 0.86, -1.0, 0.1, 0.1, 0, 1.3, dark, turned)
        it.lathe(sx * 0.86, 1.0, 0.1, 0.1, 0, 0.8, dark, turned)
        it.box(sx * 0.86, 0, 0.035, 1.94, 0.24, 0.2, PINE)
        it.poly("x", [(-0.7, 0.29), (0.7, 0.29), (0.62, 0.34), (0.7, 0.39), (-0.7, 0.39), (-0.62, 0.34)], sx * 0.88, 0.012, dark)
    for z, y0, y1, rise in ((-1.0, 0.4, 1.12, 0.3), (1.0, 0.24, 0.62, 0.14)):
        pts = [(-0.83, y0), (0.83, y0), (0.83, y1), (0.62, y1 + 0.03), (0.5, y1 + rise * 0.6), (0.2, y1 + rise * 0.75), (0, y1 + rise), (-0.2, y1 + rise * 0.75), (-0.5, y1 + rise * 0.6), (-0.62, y1 + 0.03), (-0.83, y1)]
        it.poly("z", pts, z, 0.045, PINE)
        face = z + 0.028
        for sx in (-1, 1):
            it.box(sx * 0.42, face, 0.62, 0.014, y0 + 0.12, y1 - y0 - 0.2, dark)
            it.box(sx * 0.42, face + 0.006, 0.54, 0.014, y0 + 0.16, y1 - y0 - 0.28, PINE)
            it.poly("z", star(sx * 0.42, (y0 + y1) / 2 + 0.02, 0.095, 0.04, 6), face + 0.017, 0.01, dark)
        it.poly("z", heart(0, y1 + rise * 0.42, 0.2 if z < 0 else 0.14, 0.17 if z < 0 else 0.11), face, 0.014, red)
    it.rbox(0, 0, 1.66, 1.92, 0.3, 0.22, WHITE, r=0.2)
    it.rbox(0, 0.22, 1.7, 1.42, 0.45, 0.2, WHITE, r=0.42)
    for i in range(7):  # gingham
        it.box(-0.66 + 0.22 * i, 0.22, 0.09, 1.26, 0.644, 0.01, red)
    for i in range(5):
        it.box(0, -0.29 + 0.255 * i, 1.54, 0.09, 0.64, 0.017, "#cc6a60")
    for sx in (-1, 1):
        it.rbox(sx * 0.41, -0.74, 0.72, 0.42, 0.49, 0.2, WHITE, r=0.48)
        it.box(sx * 0.41, -0.74, 0.5, 0.06, 0.683, 0.01, red)
    it.plan = [("rect", 0, 0, 1.8, 2.08, False), ("rect", 0, 0.22, 1.7, 1.42, True), ("rect", -0.41, -0.74, 0.72, 0.42, False), ("rect", 0.41, -0.74, 0.72, 0.42, False)]
    return done(it, ["chalet", "tyrolean", "gingham", "mountain hut", "pine bed", "rustic"], {"wood": {PINE, dark}, "fabric": {red, "#cc6a60"}}, room=["bedroom"])


# ------------------------------------------------------------------------------------------------- cupboards and seats


def painted_wardrobe() -> X:
    it = X("painted_farmhouse_wardrobe", "Painted farmhouse wardrobe", "storage")
    c, dark, cream = "#3f6a69", "#8a3b30", "#ead9ac"
    for sx in (-1, 1):
        for z in (-0.2, 0.2):
            it.sphere(sx * 0.6, z, 0.13, 0.13, 0, 0.12, dark)
    it.box(0, 0, 1.42, 0.58, 0.09, 0.2, c)
    it.box(0, 0, 1.46, 0.62, 0.29, 0.035, dark)
    it.box(0, 0, 1.38, 0.55, 0.325, 1.415, c)
    it.box(0, 0.292, 1.1, 0.02, 0.125, 0.13, cream)
    for sx in (-1, 1):
        it.sphere(sx * 0.33, 0.306, 0.035, 0.03, 0.172, 0.035, BRASS)
    it.box(0, 0.0, 1.47, 0.63, 1.74, 0.05, dark)
    it.poly("z", crest(1.42, 1.79, 1.83, 0.16), 0.26, 0.06, c)
    it.poly("z", crest(1.5, 1.86, 1.865, 0.16)[2:] + [(x, y - 0.035) for x, y in crest(1.5, 1.86, 1.865, 0.16)[-2:2:-1]], 0.28, 0.1, dark)
    it.poly("z", heart(0, 1.88, 0.13, 0.1), 0.295, 0.012, cream)
    it.box(0, 0.02, 1.4, 0.5, 1.79, 0.03, c)
    z = 0.275
    for sx in (-1, 1):
        it.box(sx * 0.655, z + 0.012, 0.06, 0.024, 0.34, 1.385, dark)
        it.box(sx * 0.313, z + 0.01, 0.6, 0.02, 0.35, 1.365, c)
        for y, h in ((0.43, 0.42), (0.95, 0.69)):
            it.box(sx * 0.313, z + 0.022, 0.45, 0.012, y, h, dark)
            it.box(sx * 0.313, z + 0.027, 0.4, 0.012, y + 0.025, h - 0.05, cream)
        f = z + 0.0355
        x = sx * 0.313
        it.poly("z", heart(x, 0.64, 0.2, 0.2), f, 0.006, dark)
        it.poly("z", star(x, 0.65, 0.05, 0.02, 5), f + 0.0045, 0.006, cream)
        # a painted vase with three flowers
        it.poly("z", [(x - 0.04, 1.02), (x + 0.04, 1.02), (x + 0.06, 1.1), (x + 0.03, 1.15), (x + 0.045, 1.18), (x - 0.045, 1.18), (x - 0.03, 1.15), (x - 0.06, 1.1)], f, 0.006, BLUE)
        it.poly("z", [(x - 0.006, 1.17), (x + 0.006, 1.17), (x + 0.02, 1.3), (x + 0.12, 1.38), (x + 0.02, 1.34), (x + 0.006, 1.5), (x - 0.006, 1.5), (x - 0.02, 1.34), (x - 0.12, 1.38), (x - 0.02, 1.3)], f, 0.005, LEAF)
        for dx, y, r, col in ((0, 1.5, 0.055, "#c23b34"), (-0.115, 1.385, 0.045, "#c23b34"), (0.115, 1.385, 0.045, "#d98a2f")):
            it.poly("z", star(x + dx, y, r, r * 0.62, 6), f + 0.0015, 0.007, col)
            it.cylz(x + dx, f + 0.004, 0.008, r * 0.5, y, "#f1d9a0")
    it.box(0, z + 0.022, 0.035, 0.012, 0.35, 1.365, dark)
    it.box(0.0, z + 0.03, 0.022, 0.01, 0.98, 0.07, BRASS)
    it.plan = [("rect", 0, 0, 1.46, 0.62, True), ("line", 0, 0.31, 0, 0.1)]
    return done(it, ["bauernschrank", "folk art", "alpine cupboard", "painted flowers", "antique"], {"body": {c}, "accent": {dark}, "front": {cream}}, {"body": "main", "accent": "trim", "front": "panels"}, room=["bedroom", "hall", "living"])


def sliding_wardrobe() -> X:
    it = X("wardrobe_sliding_doors_250", "Tall wardrobe with sliding doors", "storage")
    case, door = "#d8d4cb", "#f1efe9"
    w, h, d = 2.5, 2.36, 0.62
    it.box(0, -d / 2 + 0.01, w - 0.04, 0.02, 0.06, h - 0.08, case)
    for sx in (-1, 1):
        it.box(sx * (w / 2 - 0.0125), 0, 0.025, d, 0, h, case)
    it.box(0, 0, w - 0.05, d, h - 0.03, 0.03, case)
    it.box(0, 0, w - 0.05, d - 0.01, 0, 0.07, case)
    it.box(0, 0.24, w - 0.05, 0.1, h - 0.075, 0.045, STEEL)
    it.box(0, 0.24, w - 0.05, 0.1, 0.07, 0.014, STEEL)
    dw = 0.835
    for k, (x, z) in enumerate(((-0.807, 0.222), (0, 0.262), (0.807, 0.222))):
        glass = k == 1
        it.box(x, z, dw, 0.024, 0.084, h - 0.165, MIRROR if glass else door)
        for sx in (-1, 1):
            it.box(x + sx * (dw / 2 - 0.0125), z + 0.004, 0.025, 0.038, 0.086, h - 0.169, STEEL)
        for y in (0.084, h - 0.103):
            it.box(x, z + 0.004, dw - 0.05, 0.034, y, 0.02, STEEL)
        if not glass:
            for y in (0.82, 1.56):
                it.box(x, z + 0.002, dw - 0.05, 0.03, y, 0.012, STEEL)
            it.box(x, z + 0.004, dw - 0.05, 0.024, 0.834, 0.724, "#cdb99a")
        else:
            it.poly("z", [(x - 0.3, 0.5), (x - 0.2, 0.5), (x + 0.3, 2.0), (x + 0.2, 2.0)], z + 0.0125, 0.003, "#e4eef1")
    it.plan = [("rect", 0, 0, w, d, False), ("line", -1.22, 0.22, -0.4, 0.22), ("line", -0.42, 0.26, 0.42, 0.26), ("line", 0.4, 0.22, 1.22, 0.22)]
    return done(it, ["mirror door", "floor to ceiling", "clothes", "closet", "2.5 m"], {"white": {case}, "front": {door}, "wood": {"#cdb99a"}}, {"white": "carcass", "front": "fronts", "wood": "panels"}, room=["bedroom", "dressing", "hall"])


def corner_bench() -> X:
    it = X("corner_bench_table_set", "Corner bench with a table", "seating")
    cloth = "#8f3b34"
    # the L of the bench: along the back and down the left
    it.box(0.0, -0.72, 1.9, 0.46, 0.4, 0.035, PINE)
    it.box(-0.72, 0.13, 0.46, 1.238, 0.4, 0.035, PINE)
    it.box(0.0, -0.525, 1.86, 0.025, 0.04, 0.36, PINE_DARK)
    it.box(-0.525, 0.12, 0.025, 1.2, 0.04, 0.36, PINE_DARK)
    for i in range(3):
        it.box(-0.2 + 0.46 * i, -0.508, 0.38, 0.014, 0.1, 0.24, PINE)
    for i in range(2):
        it.box(-0.508, -0.1 + 0.5 * i, 0.014, 0.42, 0.1, 0.24, PINE)
    it.box(0, -0.925, 1.9, 0.03, 0.435, 0.47, PINE)
    it.box(-0.925, 0.0, 0.03, 1.5, 0.435, 0.47, PINE)
    for i in range(4):
        it.box(-0.62 + 0.46 * i, -0.905, 0.36, 0.014, 0.52, 0.3, PINE_DARK)
        it.poly("z", heart(-0.62 + 0.46 * i, 0.68, 0.11, 0.11), -0.896, 0.01, PINE)
    for i in range(3):
        it.box(-0.905, -0.55 + 0.46 * i, 0.014, 0.36, 0.52, 0.3, PINE_DARK)
    it.box(0, -0.91, 1.94, 0.08, 0.905, 0.03, PINE_DARK)
    it.box(-0.91, 0.02, 0.08, 1.56, 0.905, 0.03, PINE_DARK)
    side = [(0.0, 0), (0.46, 0), (0.46, 0.44), (0.4, 0.62), (0.2, 0.66), (0.1, 0.9), (0, 0.9)]
    it.poly("x", [(-0.95 + a, y) for a, y in side], 0.965, 0.03, PINE)
    it.poly("z", [(-0.95 + a, y) for a, y in side], 0.765, 0.03, PINE)
    it.rbox(0.2, -0.71, 1.44, 0.4, 0.435, 0.05, cloth, r=0.45)
    it.rbox(-0.71, 0.1, 0.4, 1.2, 0.435, 0.05, cloth, r=0.45)
    # the table with splayed legs
    it.rbox(0.2, 0.17, 1.15, 0.8, 0.715, 0.035, PINE, r=0.3)
    it.box(0.2, 0.17, 0.95, 0.6, 0.64, 0.076, PINE_DARK)
    for sx in (-1, 1):
        for sz in (-1, 1):
            it.loft(0.2 + sx * 0.5, 0.17 + sz * 0.33, 0.05, 0.05, 0, 0.66, PINE_DARK, tx=0.2 + sx * 0.4, tz=0.17 + sz * 0.23, tw=0.075, td=0.075)
    for sz in (-1, 1):
        it.box(0.2, 0.17 + sz * 0.312, 0.94, 0.035, 0.12, 0.05, PINE_DARK)
    for sx in (-1, 1):
        it.box(0.2 + sx * 0.482, 0.17, 0.035, 0.6, 0.12, 0.05, PINE_DARK)
    it.box(0.2, 0.17, 0.3, 0.806, 0.7505, 0.003, LINEN)
    it.lathe(0.2, 0.17, 0.2, 0.2, 0.7535, 0.06, "#6d8a94", [[0.5, 0], [0.6, 0.1], [1, 1], [0.92, 1], [0.5, 0.3], [0, 0.3]])
    it.plan = [("rect", 0, -0.72, 1.9, 0.46, True), ("rect", -0.72, 0.13, 0.46, 1.24, True), ("rect", 0.2, 0.17, 1.15, 0.8, False)]
    return done(it, ["eckbank", "breakfast nook", "banquette", "dining corner", "alpine", "l-shaped"], {"wood": {PINE, PINE_DARK}, "cushion": {cloth}}, room=["kitchen", "dining"])


def heart_chair() -> X:
    it = X("alpine_dining_chair_heart", "Alpine dining chair with a heart", "seating")
    it.poly("y", [(-0.2, -0.19), (0.2, -0.19), (0.225, 0.17), (0.17, 0.21), (-0.17, 0.21), (-0.225, 0.17)], 0.425, 0.035, PINE)
    for sx in (-1, 1):
        it.box(sx * 0.12, 0, 0.05, 0.32, 0.4, 0.027, PINE_DARK)
        for sz in (-1, 1):
            it.loft(sx * 0.2, sz * 0.2 - (0.03 if sz < 0 else 0), 0.032, 0.032, 0, 0.41, PINE_DARK, tx=sx * 0.12, tz=sz * 0.12, tw=0.042, td=0.042)
    hole = [(0, 0.645), (0.034, 0.69), (0.05, 0.72), (0.05, 0.745), (0.036, 0.762), (0.015, 0.762), (0, 0.745)]
    out = [(0, 0.95), (0.05, 0.935), (0.085, 0.89), (0.15, 0.875), (0.2, 0.82), (0.195, 0.73), (0.165, 0.67), (0.18, 0.6), (0.12, 0.52), (0.09, 0.46), (0, 0.46)]
    for sx in (-1, 1):
        it.poly("z", [(sx * a, y) for a, y in out + hole], -0.165, 0.028, PINE)
        it.cylz(sx * 0.12, -0.149, 0.012, 0.045, 0.79, PINE_DARK)
        it.poly("z", star(sx * 0.12, 0.79, 0.02, 0.009, 6), -0.142, 0.006, PINE)
    it.poly("z", star(0, 0.56, 0.05, 0.022, 6), -0.1485, 0.008, PINE_DARK)
    it.plan = [("rect", 0, 0.01, 0.44, 0.4, False), ("rect", 0, -0.165, 0.4, 0.03, True)]
    return done(it, ["chalet chair", "carved", "farmhouse", "board chair", "tyrolean"], {"wood": {PINE, PINE_DARK}}, room=["kitchen", "dining"])


def wire_shelves() -> X:
    it = X("shelf_wall_wire_ladders", "Shelf wall on wire ladders", "storage")
    wire, wood = IRON, OAK
    xs = (-0.81, 0, 0.81)
    for x in xs:
        for z in (-0.142, 0.142):
            it.box(x, z, 0.008, 0.008, 0, 1.4, wire)
        for i in range(5):
            it.box(x, 0, 0.007, 0.284, 0.004 + 0.3465 * i, 0.007, wire)
    left, right = ((xs[0] + xs[1]) / 2, (xs[1] + xs[2]) / 2)
    for x, y in ((left, 0.21), (left, 0.61), (left, 1.0), (right, 0.4), (right, 0.8), (right, 1.2)):
        it.box(x, 0, 0.785, 0.29, y, 0.02, wood)
    # a cabinet, books and a few things
    it.box(right, -0.005, 0.76, 0.28, 0.42, 0.34, WHITE)
    for sx in (-1, 1):
        it.box(right + sx * 0.19, 0.142, 0.372, 0.012, 0.428, 0.324, "#e6e2d8")
        it.sphere(right + sx * 0.04, 0.155, 0.018, 0.018, 0.58, 0.018, wire)
    books = (("#7d3f36", 0.24, 0.045), ("#d8c79a", 0.21, 0.03), ("#3f5f6b", 0.25, 0.05), ("#c9843d", 0.2, 0.035), ("#54704f", 0.23, 0.04), ("#d9d3c4", 0.25, 0.03), ("#2f3a47", 0.22, 0.045))
    for y, x0, pick in ((0.63, xs[0] + 0.06, books[:5]), (1.02, xs[0] + 0.4, books[3:]), (1.22, xs[1] + 0.2, books[::-2])):
        for c, h, t in pick:
            it.box(x0 + t / 2, -0.02, t - 0.002, 0.17, y, h * 0.85, c)
            x0 += t
    it.lathe(left - 0.15, 0, 0.15, 0.15, 0.23, 0.2, "#c76f4e", [[0.5, 0], [1, 0.35], [0.8, 0.7], [0.35, 0.85], [0.45, 1], [0, 1]])
    it.box(left + 0.15, -0.02, 0.3, 0.2, 0.23, 0.035, "#d8c79a")
    it.box(left + 0.14, -0.02, 0.26, 0.18, 0.265, 0.03, "#3f5f6b")
    it.lathe(right - 0.1, 0, 0.13, 0.13, 0.82, 0.12, WHITE, [[0.7, 0], [1, 1], [0.88, 1], [0.8, 0.8], [0, 0.8]])
    it.leaves(right - 0.1, 0, 0.91, 0.24, 0.13, 9, (LEAF, LEAF_DARK), "ladder", 0.03)
    it.plan = [("rect", 0, 0, 1.63, 0.29, False), ("line", 0, -0.145, 0, 0.145)]
    return done(it, ["ladder shelf", "modular shelving", "danish", "swedish", "bookshelf", "mid-century"], {"wood": {wood}, "metal": {wire}, "front": {WHITE, "#e6e2d8"}}, {"metal": "frame"}, room=["living", "office", "dining", "study"], mount="wall", wall_y=0.75)


def lounge_chair() -> X:
    it = X("danish_lounge_chair", "Danish lounge chair", "seating")
    wood, dark, cloth = "#a4693c", "#84522d", "#5f6f64"
    for sx in (-1, 1):
        x = sx * 0.33
        it.beam((x, 0.005, 0.34), (x, 0.535, 0.26), 0.036, wood)
        it.beam((x, 0.006, -0.4), (x, 0.555, -0.24), 0.036, wood)
        it.beam((x, 0.36, 0.3), (x, 0.24, -0.33), 0.05, dark, 0.028)
        it.poly("y", [(sx * a, z) for a, z in ((0.3, -0.3), (0.35, -0.3), (0.39, 0.0), (0.4, 0.2), (0.375, 0.33), (0.33, 0.36), (0.295, 0.32), (0.3, 0.0))], 0.545, 0.026, wood)
        it.beam((sx * 0.27, 0.22, -0.25), (sx * 0.27, 0.86, -0.485), 0.034, wood)
    it.cylx(0, 0.285, 0.63, 0.034, 0.345, dark)
    it.cylx(0, -0.27, 0.63, 0.034, 0.262, dark)
    for i in range(5):
        y = 0.4 + 0.1 * i
        it.box(0, -0.25 - (y - 0.22) * 0.367 - 0.012, 0.52, 0.016, y, 0.045, dark)
    it.box(0, -0.484, 0.6, 0.03, 0.835, 0.055, wood)
    soft(it, (-0.27, 0.35), (0.35, 0.445), 0.12, 0, 0.56, cloth)
    soft(it, (-0.215, 0.415), (-0.4, 0.92), 0.11, 0, 0.54, cloth)
    it.plan = [("rect", 0, 0.03, 0.56, 0.62, True), ("rect", -0.35, 0.03, 0.09, 0.66, False), ("rect", 0.35, 0.03, 0.09, 0.66, False), ("rect", 0, -0.4, 0.6, 0.1, False)]
    return done(it, ["mid-century", "teak armchair", "easy chair", "scandinavian", "reading chair"], {"wood": {wood, dark}, "cushion": {cloth}}, room=["living", "study", "bedroom"])


def layered_pendant() -> X:
    it = X("danish_pendant_layered", "Danish pendant lamp, layered", "lamp")
    c, inner = "#f1efe8", "#d98f5c"
    it.lathe(0, 0, 0.11, 0.11, 0.86, 0.04, c, [[0.3, 0], [0.9, 0.3], [1, 1], [0, 1]])
    it.post(0, 0, 0.01, 0.3, 0.57, IRON)
    it.lathe(0, 0, 0.12, 0.12, 0.262, 0.07, c, [[1, 0], [0.9, 0.45], [0.35, 0.8], [0.25, 1], [0, 1]])
    for w, y, h, hole in ((0.26, 0.205, 0.05, 0.38), (0.38, 0.13, 0.07, 0.45), (0.5, 0.03, 0.095, 0.56)):
        it.lathe(0, 0, w, w, y, h, c, [[hole, 1], [0.8, 0.62], [1, 0], [0.97, 0], [0.76, 0.54], [hole - 0.04, 0.9]])
        it.lathe(0, 0, w * 0.97, w * 0.97, y + 0.002, h * 0.86, inner, [[hole, 0.98], [0.76, 0.6], [0.99, 0], [0.96, 0], [0.73, 0.5], [hole - 0.05, 0.9]])
    for i in range(3):
        a = math.radians(90 + 120 * i)
        it.beam((0.045 * math.cos(a), 0.255, 0.04 * math.sin(a)), (0.17 * math.cos(a), 0.078, 0.17 * math.sin(a)), 0.006, BRASS, 0.006)
    it.lathe(0, 0, 0.1, 0.1, 0.12, 0.15, "#fff0cc", [[0, 0], [0.7, 0.1], [1, 0.4], [0.7, 0.8], [0.4, 1], [0, 1]], glow=True)
    it.lathe(0, 0, 0.14, 0.14, 0.0, 0.05, c, [[0, 0], [0.7, 0.1], [1, 1], [0.93, 1], [0.6, 0.3], [0, 0.3]])
    for i in range(3):
        a = math.radians(30 + 120 * i)
        it.beam((0.055 * math.cos(a), 0.03, 0.055 * math.sin(a)), (0.155 * math.cos(a), 0.095, 0.155 * math.sin(a)), 0.005, BRASS, 0.005)
    it.post(0, 0, 0.02, 0.012, 0.12, BRASS)
    it.plan = [("circle", 0, 0, 0.25), ("circle", 0, 0, 0.13)]
    return done(it, ["hanging light", "layered shades", "scandinavian", "mid-century", "dining table light"], {"white": {c}, "accent": {inner}}, {"white": "shade", "accent": "second"}, room=["dining", "living", "kitchen"], mount="ceiling", electric=True, light="pendant")


def kitchen_sofa() -> X:
    it = X("swedish_kitchen_sofa", "Swedish kitchen sofa", "sofa")
    c, dark, cloth, stripe = "#7f9a9c", "#667f82", "#ece5d4", "#a94a42"
    w = 1.9
    for sx in (-1, 1):
        for z in (-0.24, 0.25):
            it.loft(sx * (w / 2 - 0.05), z, 0.045, 0.045, 0, 0.13, dark, tw=0.07, td=0.07)
        it.poly("x", [(-0.3, 0.12), (0.29, 0.12), (0.29, 0.5), (0.31, 0.6), (0.27, 0.66), (0.2, 0.64), (0.08, 0.6), (-0.1, 0.64), (-0.22, 0.78), (-0.24, 0.95), (-0.3, 0.95)], sx * (w / 2 - 0.02), 0.04, c)
    it.box(0, 0.005, w - 0.084, 0.55, 0.13, 0.29, c)
    for i in range(3):
        it.box((i - 1) * 0.59, 0.284, 0.5, 0.014, 0.18, 0.19, dark)
        it.box((i - 1) * 0.59, 0.289, 0.42, 0.014, 0.21, 0.13, c)
    it.box(0, 0.015, w - 0.084, 0.59, 0.42, 0.025, dark)
    it.box(0, -0.275, w - 0.084, 0.035, 0.5, 0.06, c)
    for i in range(13):
        it.post(-0.78 + 0.13 * i, -0.275, 0.022, 0.555, 0.34, c)
    it.poly("z", crest(w - 0.02, 0.86, 0.94, 0.12), -0.275, 0.04, c)
    it.poly("z", star(0, 0.96, 0.05, 0.025, 6), -0.251, 0.01, dark)
    it.rbox(0, 0.03, w - 0.1, 0.55, 0.445, 0.08, cloth, r=0.45)
    for i in range(6):
        it.box(-0.75 + 0.3 * i, 0.03, 0.05, 0.5, 0.519, 0.01, stripe)
    for sx in (-1, 1):
        it.rbox(sx * 0.68, -0.16, 0.36, 0.13, 0.53, 0.34, stripe if sx < 0 else cloth, r=0.48)
    it.plan = [("rect", 0, 0, w, 0.6, False), ("rect", 0, 0.03, w - 0.1, 0.55, True), ("line", -0.93, -0.25, 0.93, -0.25)]
    return done(it, ["settle", "pull-out bench", "farmhouse sofa", "kokssoffa", "spindle back", "storage bench"], {"body": {c, dark}, "cushion": {cloth}, "accent": {stripe}}, {"body": "frame", "accent": "second"}, room=["kitchen", "dining", "hall"])


def gustavian_bench() -> X:
    it = X("gustavian_bench", "Gustavian bench", "seating")
    c, cloth, gilt = "#dcdcd3", "#a9bcc4", "#c0a566"
    leg = [[0.4, 0], [0.55, 0.05], [0.5, 0.1], [0.9, 0.8], [1, 0.84], [0.8, 0.9], [1, 0.95], [1, 1], [0, 1]]
    for x in (-0.72, -0.24, 0.24, 0.72):
        for z in (-0.2, 0.22):
            it.lathe(x, z, 0.055, 0.055, 0, 0.33, c, leg)
            it.box(x, z, 0.065, 0.065, 0.33, 0.085, c)
        it.poly("z", star(x, 0.372, 0.022, 0.012, 6), 0.2565, 0.009, gilt)
    for z in (-0.205, 0.225):
        it.box(0, z, 1.44, 0.035, 0.335, 0.07, c)
    for sx in (-1, 1):
        it.box(sx * 0.725, 0.01, 0.035, 0.4, 0.335, 0.07, c)
        # posts, arms and side
        it.box(sx * 0.72, -0.205, 0.05, 0.045, 0.415, 0.47, c)
        it.sphere(sx * 0.72, -0.205, 0.055, 0.055, 0.88, 0.055, gilt)
        it.poly("x", [(-0.2, 0.68), (-0.05, 0.665), (0.15, 0.65), (0.2, 0.63), (0.21, 0.655), (0.17, 0.685), (-0.05, 0.7), (-0.2, 0.715)], sx * 0.72, 0.045, c)
        it.lathe(sx * 0.72, 0.17, 0.04, 0.04, 0.415, 0.24, c, [[1, 0], [0.6, 0.15], [0.9, 0.55], [0.6, 0.9], [0.9, 1], [0, 1]])
    it.box(0, -0.205, 1.4, 0.035, 0.83, 0.05, c)
    it.box(0, -0.205, 1.4, 0.03, 0.5, 0.035, c)
    for x in (-0.24, 0.24):
        it.box(x, -0.205, 0.035, 0.034, 0.53, 0.302, c)
    for x in (-0.48, 0, 0.48):  # crossed lattice with a rosette
        for s in (-1, 1):
            it.beam((x - 0.205, 0.685 - s * 0.14, -0.205 + s * 0.004), (x + 0.205, 0.685 + s * 0.14, -0.205 + s * 0.004), 0.022, c, 0.018)
        it.cylz(x, -0.2, 0.034, 0.06, 0.685, gilt)
    it.rbox(0, 0.01, 1.4, 0.42, 0.405, 0.09, cloth, r=0.4)
    for sx in (-1, 1):
        it.cylz(sx * 0.6, 0.0, 0.38, 0.14, 0.557, cloth)
    it.plan = [("rect", 0, 0, 1.5, 0.48, False), ("rect", 0, 0.01, 1.4, 0.42, True)]
    return done(it, ["swedish antique", "neoclassical", "settee", "hall bench", "fluted legs"], {"body": {c}, "cushion": {cloth}, "accent": {gilt}}, {"body": "frame", "accent": "details"}, room=["hall", "bedroom", "living", "dining"])


def french_buffet() -> X:
    it = X("french_buffet_dresser", "French buffet", "storage")
    wood, dark = "#8f5d36", "#6d4325"
    w = 1.5
    for sx in (-1, 1):
        it.poly("z", [(sx * 0.64, 0.12), (sx * 0.74, 0.12), (sx * 0.75, 0.04), (sx * 0.78, 0), (sx * 0.72, 0), (sx * 0.7, 0.05)], 0.23, 0.05, dark)
        it.box(sx * 0.7, -0.21, 0.06, 0.05, 0, 0.12, dark)
    it.poly("z", [(-0.72, 0.17), (-0.66, 0.1), (-0.3, 0.12), (0, 0.07), (0.3, 0.12), (0.66, 0.1), (0.72, 0.17)], 0.235, 0.035, dark)
    it.box(0, 0, w - 0.04, 0.48, 0.12, 0.76, wood)
    it.box(0, 0.01, w + 0.04, 0.54, 0.88, 0.035, dark)
    for i in (-1, 0, 1):  # drawers over doors with swung panels
        x = i * 0.475
        it.box(x, 0.245, 0.44, 0.018, 0.71, 0.14, dark)
        it.box(x, 0.252, 0.38, 0.016, 0.735, 0.09, wood)
        it.sphere(x, 0.268, 0.03, 0.03, 0.765, 0.03, BRASS)
        it.box(x, 0.245, 0.44, 0.018, 0.16, 0.53, dark)
        it.poly("z", [(x - 0.17, 0.2), (x + 0.17, 0.2), (x + 0.17, 0.53), (x + 0.1, 0.55), (x + 0.05, 0.62), (x, 0.64), (x - 0.05, 0.62), (x - 0.1, 0.55), (x - 0.17, 0.53)], 0.253, 0.018, wood)
        it.box(x + 0.195, 0.257, 0.012, 0.01, 0.38, 0.09, BRASS)
    # the plate rack above
    it.box(0, -0.225, w - 0.1, 0.02, 0.915, 1.1, wood)
    for sx in (-1, 1):
        it.poly("x", [(-0.235, 0.915), (0.06, 0.915), (0.02, 1.02), (0.05, 1.12), (0.05, 2.0), (-0.235, 2.0)], sx * (w / 2 - 0.055), 0.03, wood)
    for y in (1.27, 1.63):
        it.box(0, -0.09, w - 0.14, 0.26, y, 0.022, dark)
        it.box(0, 0.02, w - 0.14, 0.012, y + 0.07, 0.014, dark)
    it.poly("z", crest(w - 0.04, 1.96, 2.0, 0.12), 0.05, 0.04, dark)
    it.box(0, -0.09, w - 0.04, 0.29, 1.985, 0.025, dark)
    it.poly("z", heart(0, 2.045, 0.09, 0.07), 0.074, 0.012, wood)
    for y, n, r in ((1.292, 5, 0.23), (1.652, 5, 0.23)):
        for i in range(n):
            x = -0.52 + 0.26 * i
            it.cylz(x, -0.18, 0.016, r, y + r / 2, WHITE)
            it.cylz(x, -0.17, 0.008, r * 0.66, y + r / 2, "#6f8fb5" if i % 2 == 0 else "#e2d6b8")
    it.lathe(-0.4, 0.0, 0.2, 0.2, 0.915, 0.21, "#7f9bb8", [[0.5, 0], [1, 0.3], [0.9, 0.6], [0.5, 0.8], [0.65, 1], [0, 1]])
    it.lathe(0.38, 0.02, 0.3, 0.3, 0.915, 0.11, CREAM, [[0.45, 0], [0.55, 0.1], [1, 1], [0.93, 1], [0.5, 0.25], [0, 0.25]])
    it.plan = [("rect", 0, 0, w, 0.54, True), ("rect", 0, -0.1, w - 0.1, 0.28, False)]
    return done(it, ["vaisselier", "welsh dresser", "plate rack", "crockery cupboard", "country kitchen"], {"wood": {wood, dark}}, room=["dining", "kitchen"])


def mirror_armoire() -> X:
    it = X("armoire_mirror_doors", "Wardrobe, French armoire with mirrors", "storage")
    c, dark, gilt = "#e3dccb", "#cbc2ad", "#b99f6b"
    w = 1.4
    for sx in (-1, 1):
        it.poly("z", [(sx * 0.58, 0.16), (sx * 0.69, 0.16), (sx * 0.69, 0.07), (sx * 0.73, 0.0), (sx * 0.65, 0), (sx * 0.64, 0.06)], 0.25, 0.06, c)
        it.box(sx * 0.65, -0.24, 0.07, 0.06, 0, 0.16, c)
        it.post(sx * 0.665, 0.262, 0.05, 0.18, 1.82, dark)
        for y in (0.18, 1.96):
            it.box(sx * 0.665, 0.265, 0.062, 0.062, y, 0.045, c)
    it.poly("z", [(-0.64, 0.2), (-0.58, 0.11), (-0.25, 0.14), (0, 0.08), (0.25, 0.14), (0.58, 0.11), (0.64, 0.2)], 0.262, 0.035, c)
    it.box(0, 0, w - 0.04, 0.54, 0.16, 1.88, c)
    it.box(0, 0.005, w + 0.03, 0.62, 2.04, 0.04, dark)
    it.poly("z", crest(w + 0.05, 2.08, 2.12, 0.2, power=1.6), 0.24, 0.08, c)
    it.poly("z", crest(w - 0.2, 2.1, 2.1, 0.15, power=1.6), 0.285, 0.014, dark)
    it.box(0, -0.05, w - 0.02, 0.5, 2.08, 0.04, c)
    it.sphere(0, 0.29, 0.16, 0.05, 2.14, 0.1, gilt)
    for sx in (-1, 1):
        it.sphere(sx * 0.13, 0.29, 0.15, 0.04, 2.14, 0.055, gilt)
        x = sx * 0.317
        it.box(x, 0.279, 0.62, 0.02, 0.24, 1.78, dark)

        def door(m: float, y0: float, y1: float, x: float = x) -> list[tuple[float, float]]:
            return [(x + a, y + (y1 - 0.0)) for a, y in arc(0, 0, m, 0, 0, 180, 10)[:11]] + [(x - m, y0), (x + m, y0)]

        it.poly("z", door(0.255, 0.66, 1.7), 0.292, 0.012, gilt)
        it.poly("z", door(0.235, 0.68, 1.7), 0.296, 0.012, MIRROR)
        it.poly("z", [(x - 0.15, 0.95), (x - 0.08, 0.95), (x + 0.13, 1.7), (x + 0.06, 1.7)], 0.303, 0.003, "#e6eff2")
        it.box(x, 0.292, 0.5, 0.012, 0.3, 0.29, gilt)
        it.box(x, 0.296, 0.46, 0.012, 0.32, 0.25, c)
        it.poly("z", star(x, 0.445, 0.08, 0.03, 4), 0.304, 0.008, gilt)
        it.sphere(sx * 0.035, 0.3, 0.025, 0.03, 1.08, 0.03, BRASS)
    it.box(0.035, 0.293, 0.02, 0.012, 1.02, 0.2, BRASS)
    it.box(-0.035, 0.293, 0.02, 0.012, 1.02, 0.2, BRASS)
    it.plan = [("rect", 0, 0, w, 0.6, True), ("line", 0, 0.3, 0, 0.1)]
    return done(it, ["french wardrobe", "mirrored", "carved crest", "antique", "closet"], {"body": {c}, "accent": {dark}, "metal": {gilt}}, {"body": "main", "accent": "second", "metal": "trim"}, room=["bedroom", "dressing", "hall"])


# ------------------------------------------------------------------------------------------------- clocks and small things


def cuckoo_clock() -> X:
    it = X("cuckoo_clock", "Cuckoo clock", "deco")
    wood, dark, green = "#7a4a28", "#54311a", "#4f6b35"
    it.poly("z", [(-0.1, 0.5), (0.1, 0.5), (0.1, 0.66), (0, 0.76), (-0.1, 0.66)], 0, 0.13, wood)
    for sx in (-1, 1):
        it.beam((sx * 0.155, 0.625, 0.01), (0, 0.79, 0.01), 0.016, dark, 0.19)
        it.poly("z", [(sx * 0.1, 0.5), (sx * 0.15, 0.52), (sx * 0.165, 0.57), (sx * 0.135, 0.585), (sx * 0.145, 0.63), (sx * 0.1, 0.64)], 0.072, 0.016, green)
        it.poly("z", [(sx * 0.02, 0.5), (sx * 0.1, 0.505), (sx * 0.14, 0.47), (sx * 0.09, 0.455), (sx * 0.06, 0.435), (sx * 0.03, 0.46)], 0.072, 0.018, green)
    it.poly("z", [(-0.12, 0.5), (0.12, 0.5), (0.12, 0.515), (-0.12, 0.515)], 0.02, 0.15, dark)
    it.poly("z", star(0, 0.8, 0.055, 0.03, 5), 0.09, 0.02, green)
    it.cylz(0, 0.069, 0.012, 0.13, 0.59, dark)
    dial(it, 0, 0.59, 0.073, 0.05, "#3a2415", "#efe6d0")
    # the bird in its open door
    it.box(0, 0.066, 0.05, 0.006, 0.672, 0.05, "#1b1310")
    it.box(-0.032, 0.085, 0.004, 0.036, 0.673, 0.048, green)
    it.sphere(0, 0.086, 0.024, 0.045, 0.678, 0.026, "#c98a3c")
    it.sphere(0, 0.107, 0.018, 0.02, 0.694, 0.018, "#c98a3c")
    it.loft(0, 0.12, 0.006, 0.012, 0.7, 0.006, "#d8452f")
    # chains with pine cones and the pendulum
    for x, y in ((-0.045, 0.07), (0.045, 0.16)):
        it.post(x, 0.02, 0.005, y + 0.09, 0.5 - y - 0.09, BRASS)
        it.lathe(x, 0.02, 0.036, 0.036, y, 0.1, "#4a3120", [[0, 0], [0.6, 0.12], [1, 0.35], [0.9, 0.6], [0.6, 0.85], [0.2, 1]])
    it.box(0, -0.03, 0.007, 0.005, 0.27, 0.24, dark)
    it.poly("z", [(0, 0.23), (0.03, 0.265), (0.02, 0.3), (0, 0.29), (-0.02, 0.3), (-0.03, 0.265)], -0.03, 0.012, green)
    it.plan = [("rect", 0, 0, 0.3, 0.13, True), ("line", -0.15, 0, 0.15, 0)]
    return done(it, ["black forest", "wall clock", "bird", "pine cone weights", "carved"], {"wood": {wood, dark}, "accent": {green}}, {"accent": "details"}, room=["living", "dining", "kitchen", "hall"], mount="wall", wall_y=1.25)


def mora_clock() -> X:
    it = X("mora_clock", "Mora clock", "deco")
    c, dark, gilt = "#cfd6d2", "#aab5b1", "#c0a566"
    for sx in (-1, 1):
        it.box(sx * 0.17, 0, 0.06, 0.22, 0, 0.05, dark)
    it.box(0, 0, 0.46, 0.27, 0.05, 0.05, dark)
    it.box(0, 0, 0.42, 0.24, 0.1, 0.36, c)
    it.box(0, 0.121, 0.3, 0.012, 0.15, 0.26, dark)
    it.box(0, 0.126, 0.25, 0.012, 0.175, 0.21, c)
    it.box(0, 0, 0.47, 0.28, 0.46, 0.035, dark)
    # the pear-shaped body
    side = [(0.16, 0.495), (0.225, 0.68), (0.25, 0.86), (0.23, 1.04), (0.17, 1.22), (0.12, 1.36), (0.105, 1.46), (0.13, 1.55)]
    it.poly("z", side + [(-a, y) for a, y in side[::-1]], 0, 0.2, c)
    small = [(a - 0.035, y) for a, y in side]
    it.poly("z", small + [(-a, y) for a, y in small[::-1]], 0.012, 0.21, dark)
    small = [(a - 0.05, y) for a, y in side]
    it.poly("z", small + [(-a, y) for a, y in small[::-1]], 0.017, 0.212, c)
    it.cylz(0, 0.122, 0.014, 0.19, 0.87, gilt)
    it.cylz(0, 0.127, 0.012, 0.155, 0.87, "#33404a")
    it.cylz(0.012, 0.133, 0.008, 0.075, 0.86, BRASS)
    # the round head
    it.cylz(0, 0, 0.22, 0.42, 1.71, c)
    it.cylz(0, 0.112, 0.03, 0.4, 1.71, dark)
    ring(it, "z", 0.133, 0, 1.71, 0.185, 0.165, 0.016, gilt)
    dial(it, 0, 1.71, 0.127, 0.166)
    it.poly("z", [(-0.16, 1.87), (0.16, 1.87), (0.13, 1.93), (0.08, 1.94), (0.05, 2.0), (0, 2.03), (-0.05, 2.0), (-0.08, 1.94), (-0.13, 1.93)], 0.03, 0.12, c)
    it.poly("z", star(0, 1.955, 0.045, 0.02, 8), 0.095, 0.014, gilt)
    it.plan = [("rect", 0, 0, 0.47, 0.28, True), ("circle", 0, 0, 0.1)]
    return done(it, ["grandfather clock", "longcase clock", "swedish antique", "gustavian", "pendulum"], {"body": {c}, "accent": {dark}, "metal": {gilt}}, {"body": "main", "accent": "second", "metal": "trim"}, room=["hall", "living", "dining"])


def dala_horse() -> X:
    it = X("dala_horse", "Dala horse", "deco")
    red, navy, white, yellow = "#c8371f", "#22405e", "#f3efe2", "#e0ab3a"
    cm = 0.01
    body = [(-7.6, 8.6), (-8.2, 11.6), (-6.8, 13.8), (-3, 13.6), (0.5, 12.9), (2.6, 13.8), (3.6, 17), (4.6, 20.4), (5.6, 21.6), (6.4, 20.2), (8.6, 18.6), (11.2, 16), (11, 14.2), (9.6, 13.7), (7.8, 14.9), (7.4, 12), (6.8, 8.8), (3, 7.4), (-3, 7.4)]
    it.poly("z", [(a * cm, b * cm) for a, b in body], 0, 0.05, red)
    small = [(-7, 9.2), (-7.4, 11.4), (-6.2, 13), (-3, 12.9), (0.4, 12.3), (3.4, 13), (5, 16.5), (6.4, 15.5), (6.8, 12), (6, 9.2), (3, 8.2), (-3, 8.2)]
    it.poly("z", [(a * cm, b * cm) for a, b in small], 0, 0.066, red)
    for sz in (-1, 1):
        for x0, x1 in ((-0.062, -0.055), (0.058, 0.05)):
            it.loft(x0, sz * 0.02, 0.024, 0.021, 0, 0.1, red, tx=x1, tz=sz * 0.0175, tw=0.036, td=0.026)
            it.loft(x0, sz * 0.02, 0.0265, 0.0235, 0, 0.014, navy, tw=0.027, td=0.0245)
        # painted saddle, bridle and flowers
        it.poly("z", [(-0.03, 0.128), (-0.03, 0.105), (-0.016, 0.094), (0.0, 0.09), (0.016, 0.094), (0.026, 0.105), (0.026, 0.128)], sz * 0.0335, 0.004, white)
        it.poly("z", [(-0.022, 0.127), (-0.022, 0.108), (-0.002, 0.097), (0.018, 0.108), (0.018, 0.126)], sz * 0.0365, 0.003, navy)
        it.poly("z", star(-0.002, 0.114, 0.0105, 0.005, 6), sz * 0.0385, 0.002, yellow)
        it.poly("z", star(-0.055, 0.11, 0.014, 0.006, 6), sz * 0.034, 0.003, white)
        it.cylz(-0.055, sz * 0.0355, 0.003, 0.009, 0.11, yellow)
        it.beam((0.064, 0.202, sz * 0.026), (0.078, 0.149, sz * 0.026), 0.007, white, 0.004)
        it.beam((0.088, 0.183, sz * 0.026), (0.096, 0.138, sz * 0.026), 0.006, yellow, 0.004)
        it.cylz(0.069, sz * 0.027, 0.005, 0.008, 0.185, "#16202b")
        it.beam((0.037, 0.116, sz * 0.034), (0.062, 0.121, sz * 0.034), 0.008, white, 0.003)
    it.beam((-0.03, 0.132, 0), (0.026, 0.131, 0), 0.006, white, 0.067)
    it.poly("z", [(0.02, 0.135), (0.03, 0.17), (0.042, 0.208), (0.05, 0.213), (0.045, 0.2), (0.038, 0.165), (0.032, 0.138)], 0, 0.054, navy)
    it.plan = [("rect", 0, 0, 0.2, 0.06, True)]
    return done(it, ["swedish horse", "wooden horse", "folk art", "souvenir", "ornament"], {"body": {red}, "accent": {navy}}, {"body": "main", "accent": "second"}, room=["living", "kids", "hall"], mount="surface")


def delft_tiles() -> X:
    it = X("delft_tile_panel", "Delft tile panel", "deco")
    blue, light, tile = "#2f559c", "#6d8fc6", "#f1f2ee"
    t = 0.132
    it.box(0, 0, 4 * t, 0.012, 0, 3 * t, "#c4c8c6")
    for sy in (0, 1):
        it.box(0, 0.004, 4 * t + 0.05, 0.024, -0.025 + sy * (3 * t + 0.025), 0.025, WALNUT)
    for sx in (-1, 1):
        it.box(sx * (2 * t + 0.0125), 0.004, 0.025, 0.024, 0, 3 * t, WALNUT)
    z, f = 0.008, 0.0125
    kinds = ["mill", "tulip", "ship", "rose", "ship", "rose", "mill", "tulip", "tulip", "mill", "rose", "ship"]
    for k, kind in enumerate(kinds):
        x, y = (-1.5 + k % 4) * t, (2.5 - k // 4) * t
        it.box(x, z, t - 0.004, 0.008, y - t / 2 + 0.002, t - 0.004, tile)
        if kind == "mill":
            it.poly("z", [(x - 0.022, y - 0.045), (x + 0.022, y - 0.045), (x + 0.012, y + 0.015), (x, y + 0.025), (x - 0.012, y + 0.015)], f, 0.002, light)
            it.poly("z", star(x, y + 0.012, 0.045, 0.006, 4, 45), f + 0.0015, 0.002, blue)
        elif kind == "tulip":
            it.poly("z", [(x - 0.003, y - 0.045), (x + 0.003, y - 0.045), (x + 0.004, y - 0.03), (x + 0.03, y - 0.005), (x + 0.004, y - 0.015), (x + 0.003, y + 0.01), (x - 0.003, y + 0.01), (x - 0.004, y - 0.015), (x - 0.03, y - 0.005), (x - 0.004, y - 0.03)], f, 0.002, light)
            it.poly("z", [(x, y - 0.002), (x + 0.016, y + 0.008), (x + 0.02, y + 0.042), (x + 0.009, y + 0.026), (x, y + 0.046), (x - 0.009, y + 0.026), (x - 0.02, y + 0.042), (x - 0.016, y + 0.008)], f + 0.0015, 0.002, blue)
        elif kind == "ship":
            it.poly("z", [(x - 0.045, y - 0.018), (x + 0.045, y - 0.018), (x + 0.03, y - 0.038), (x - 0.03, y - 0.038)], f, 0.002, blue)
            it.poly("z", [(x - 0.034, y - 0.014), (x + 0.036, y - 0.014), (x + 0.004, y + 0.044)], f, 0.002, light)
        else:
            it.poly("z", star(x, y, 0.044, 0.018, 8), f, 0.002, light)
            it.cylz(x, f + 0.0015, 0.002, 0.03, y, blue)
    for i in range(1, 4):  # corner motifs where four tiles meet
        for j in range(1, 3):
            it.poly("z", star((i - 2) * t, j * t, 0.02, 0.007, 4), f + 0.0002, 0.002, blue)
    it.plan = [("line", -0.29, 0, 0.29, 0), ("rect", 0, 0, 0.58, 0.03, True)]
    return done(it, ["dutch tiles", "blue and white", "windmill", "splashback", "ceramic picture"], {"wood": {WALNUT}, "accent": {blue, light}}, {"wood": "frame", "accent": "second"}, room=["kitchen", "living", "hall"], mount="wall", wall_y=1.2)


def wine_wall() -> X:
    it = X("wine_rack_wall_diamond", "Wine rack wall", "storage")
    wood, dark = "#8b5f3c", "#6b452a"
    w, h, d = 1.26, 1.25, 0.3
    it.box(0, -d / 2 + 0.008, w - 0.02, 0.012, 0.02, h - 0.04, "#4a2f1d")
    for sx in (-1, 1):
        it.box(sx * (w / 2 - 0.015), 0, 0.03, d, 0, h, wood)
    for y in (0, 0.61, h - 0.03):
        it.box(0, 0.001, w - 0.06, d - 0.004, y, 0.03, wood)
    cell = 0.58
    for row in range(2):
        y0 = 0.032 + 0.61 * row
        for sx in (-1, 1):
            x0 = sx * 0.3
            for s in (-1, 1):
                it.beam((x0 - 0.288, y0 + (cell - 0.004) * (0.5 - s * 0.485), -0.004 * s), (x0 + 0.288, y0 + (cell - 0.004) * (0.5 + s * 0.485), -0.004 * s), 0.016, dark, d - 0.03)
    it.box(0, 0.002, 0.02, d - 0.02, 0.03, h - 0.06, wood)
    glassy = ("#28382a", "#3a1d22", "#5b6b3a")
    foil = ("#7c1f2b", "#c0a04a", "#1d1e22")
    k = 0
    for row in range(2):
        yc = 0.032 + 0.61 * row + cell / 2
        for sx in (-1, 1):
            spots = [(-0.082, -0.248), (0, -0.248), (0.082, -0.248)] if row else [(-0.041, -0.248), (0.041, -0.248), (0, -0.178)]
            spots += [(-0.248, -0.182), (0, 0.068)] if sx < 0 else [(0, 0.068), (0.0565, 0.124), (-0.0565, 0.124)][: 3 - row]
            for dx, dy in spots:
                x, y = sx * 0.3 + dx, yc + dy
                it.cylz(x, -0.01, 0.2, 0.078, y, glassy[k % 3])
                it.cylz(x, 0.13, 0.1, 0.03, y, foil[(k * 2 + row) % 3])
                k += 1
    it.plan = [("rect", 0, 0, w, d, False), ("line", -0.6, 0.15, 0.6, 0.15)]
    return done(it, ["bottle rack", "cellar", "cantina", "bodega", "diamond shelves"], {"wood": {wood, dark}}, room=["cellar", "kitchen", "dining", "pantry"])


def accordion() -> X:
    it = X("accordion_piano", "Accordion", "deco")
    red, pearl, gold = "#a4232c", "#e9e4da", "#cda74e"
    y0, h, d = 0.0, 0.4, 0.19
    # bass side (left), bellows, treble side
    it.rbox(-0.185, 0, 0.1, d, y0, h, red, r=0.15)
    it.rbox(0.1, 0, 0.11, d, y0, h, red, r=0.15)
    for i in range(7):
        it.box(-0.124 + 0.0272 * i, 0, 0.0145, d - 0.012, 0.012, h - 0.024, "#22242a")
    for i in range(6):
        it.box(-0.1104 + 0.0272 * i, 0, 0.0127, d - 0.034, 0.024, h - 0.048, pearl)
    # the grille on the front of the treble side
    it.box(0.1, 0.0965, 0.085, 0.006, 0.05, 0.3, gold)
    for i in range(6):
        it.box(0.1, 0.1005, 0.07, 0.004, 0.068 + 0.046 * i, 0.03, "#5e1218")
    it.box(-0.185, 0.0965, 0.07, 0.006, 0.08, 0.24, gold)
    it.poly("z", star(-0.185, 0.2, 0.03, 0.013, 8), 0.1005, 0.004, red)
    # keyboard on the right
    it.box(0.175, 0.045, 0.045, 0.085, 0.01, h - 0.02, red)
    it.box(0.22, 0.03, 0.05, 0.05, 0.012, h - 0.024, "#2a2c31")
    it.box(0.224, 0.065, 0.075, 0.02, 0.015, h - 0.03, pearl)
    for i in range(13):
        it.box(0.224, 0.0755, 0.074, 0.0015, 0.0405 + 0.0264 * i, 0.0022, "#3a3c40")
    for i in (0, 1, 3, 4, 5, 7, 8, 10, 11, 12):
        it.box(0.207, 0.08, 0.04, 0.013, 0.0345 + 0.0264 * i, 0.0135, IRON)
    # register switches and straps
    for i in range(3):
        it.box(0.152, 0.092, 0.016, 0.012, 0.12 + 0.05 * i, 0.03, pearl)
    for x in (0.075, 0.125):
        it.poly("x", [(-0.09, 0.05), (-0.11, 0.04), (-0.17, 0.12), (-0.175, 0.25), (-0.11, 0.365), (-0.09, 0.355), (-0.16, 0.24), (-0.155, 0.13)], x, 0.026, "#3b2a20")
    it.box(-0.238, 0, 0.012, 0.03, 0.05, 0.3, "#3b2a20")
    it.plan = [("rect", -0.02, 0, 0.44, 0.19, False), ("rect", 0.22, 0.05, 0.075, 0.09, True), ("line", -0.12, -0.09, -0.12, 0.09), ("line", 0.04, -0.09, 0.04, 0.09)]
    return done(it, ["squeezebox", "musical instrument", "bellows", "folk music", "akkordeon"], {"body": {red}, "accent": {gold}}, {"body": "case", "accent": "details"}, room=["living", "hobby"], mount="surface")


def cafe_football() -> X:
    it = X("foosball_table_cafe_french", "Table football, French café style", "table")
    wood, dark, felt = "#9a6236", "#6f4323", "#5f8f5a"
    L, W = 1.42, 0.86
    for sx in (-1, 1):
        for sz in (-1, 1):
            it.loft(sx * 0.7, sz * 0.4, 0.06, 0.06, 0, 0.64, wood, tx=sx * 0.6, tz=sz * 0.33, tw=0.1, td=0.1)
    it.box(0, 0, L - 0.1, W - 0.1, 0.6, 0.12, dark)
    for sz in (-1, 1):
        it.box(0, sz * (W / 2 - 0.0225), L - 0.08, 0.045, 0.64, 0.25, wood)
    for sx in (-1, 1):
        it.box(sx * (L / 2 - 0.0225), 0, 0.045, W - 0.08, 0.64, 0.25, wood)
        for sz in (-1, 1):
            it.post(sx * (L / 2 - 0.045), sz * (W / 2 - 0.045), 0.092, 0.638, 0.262, dark)
        it.box(sx * (L / 2 - 0.047), 0, 0.006, 0.22, 0.735, 0.09, IRON)
        it.box(sx * (L / 2 + 0.004), 0.0, 0.012, 0.3, 0.69, 0.1, dark)
        it.cylx(sx * (L / 2 + 0.02), 0, 0.03, 0.05, 0.74, STEEL)
    it.box(0, 0, L - 0.09, W - 0.09, 0.72, 0.01, felt)
    it.box(0, 0, 0.012, W - 0.092, 0.7302, 0.002, WHITE)
    # eight steel rods; the men stand under them
    rods = [(1, "r"), (2, "r"), (3, "b"), (4, "r"), (4, "b"), (3, "r"), (2, "b"), (1, "b")]
    for i, (n, side) in enumerate(rods):
        x = -0.56 + 0.16 * i
        s = 1 if side == "r" else -1
        it.cylz(x, s * 0.09, W + 0.22, 0.016, 0.835, STEEL)
        it.cylz(x, s * (W / 2 + 0.17), 0.12, 0.034, 0.835, "#c9a56b")
        gap = 0.7 / n
        for k in range(n):
            z = (k - (n - 1) / 2) * gap * 0.9
            it.loft(x, z, 0.03, 0.026, 0.745, 0.125, RED if side == "r" else BLUE, tw=0.02, td=0.036)
    for sx in (-1, 1):  # score beads over the ends
        it.cylz(sx * (L / 2 - 0.022), 0, 0.3, 0.02, 0.905, "#d8b45a")
    it.plan = [("rect", 0, 0, L, W, False), ("rect", 0, 0, L - 0.1, W - 0.1, False), *[("line", -0.56 + 0.16 * i, -0.5, -0.56 + 0.16 * i, 0.5) for i in range(8)]]
    return done(it, ["babyfoot", "foosball", "bar football", "kicker", "games room", "bistro"], {"wood": {wood, dark}, "accent": {felt}}, {"accent": "top"}, room=["games", "living", "hobby"])


LIVING_ALL = (box_spring, two_duvets, square_pillows, french_bed, alcove_bed, alpine_bed, painted_wardrobe, sliding_wardrobe, corner_bench, heart_chair, wire_shelves, lounge_chair,
              layered_pendant, kitchen_sofa, gustavian_bench, french_buffet, mirror_armoire, cuckoo_clock, mora_clock, dala_horse, delft_tiles, wine_wall, accordion, cafe_football)


def living_items() -> list[Item]:
    return [make() for make in LIVING_ALL]


# ------------------------------------------------------------------------------------------------- hall and stairwell

def shoe_bench() -> X:
    it = X("shoe_bench_flap", "Shoe bench with a flap", "storage")
    c, dark, cloth = "#d9cdb6", "#b7a88c", "#6f7f72"
    w = 1.0
    for sx in (-1, 1):
        it.box(sx * (w / 2 - 0.011), 0, 0.022, 0.36, 0, 0.46, c)
    it.box(0, 0, 0.018, 0.34, 0.06, 0.4, c)
    it.box(0, 0, w - 0.044, 0.35, 0.05, 0.02, c)
    it.box(0, -0.172, w - 0.044, 0.012, 0.05, 0.41, dark)
    it.box(0, 0.005, w + 0.02, 0.38, 0.46, 0.025, OAK)
    it.rbox(0, 0.005, w - 0.02, 0.36, 0.485, 0.06, cloth, r=0.42)
    for sx in (-1, 1):
        it.box(sx * 0.25, 0.026, 0.012, 0.36, 0.4835, 0.063, "#5e6d61")
    # the closed flap on the left
    it.box(-0.2435, 0.172, 0.468, 0.018, 0.075, 0.375, c)
    it.box(-0.2435, 0.184, 0.14, 0.012, 0.405, 0.014, OAK_DARK)
    # the open one on the right, tipped out with its shoe tray
    it.beam((0.2435, 0.085, 0.178), (0.2435, 0.42, 0.345), 0.018, c, 0.468)
    it.beam((0.2435, 0.385, 0.342), (0.2435, 0.391, 0.354), 0.02, OAK_DARK, 0.14)
    for sx in (-1, 1):
        it.poly("x", [(0.17, 0.085), (0.33, 0.405), (0.05, 0.4), (0.1, 0.12)], 0.2435 + sx * 0.222, 0.01, dark)
    it.beam((0.2435, 0.115, 0.1), (0.2435, 0.115, 0.185), 0.01, dark, 0.44)
    for k, (x, col) in enumerate(((0.09, "#7a3f2c"), (0.19, "#7a3f2c"), (0.3, "#e8e6e0"), (0.4, "#e8e6e0"))):
        # toes down in the tray, heels up
        it.poly("x", [(0.15, 0.13), (0.2, 0.15), (0.235, 0.24), (0.29, 0.4), (0.26, 0.46), (0.215, 0.45), (0.19, 0.33), (0.15, 0.24), (0.13, 0.17)], x, 0.078, col)
        it.poly("x", [(0.2, 0.146), (0.213, 0.14), (0.308, 0.4), (0.275, 0.468), (0.262, 0.46), (0.288, 0.398)], x, 0.082, "#3a2a22" if k < 2 else "#b9bdc2")
    it.plan = [("rect", 0, 0, w, 0.38, True), ("rect", 0.2435, 0.26, 0.468, 0.16, False)]
    return done(it, ["shoe storage", "tilt-out", "hall seat", "entrance", "sneakers"], {"body": {c}, "wood": {OAK, OAK_DARK}, "cushion": {cloth, "#5e6d61"}}, {"body": "main"}, room=["hall", "bootroom", "porch"])


def slipper_basket() -> X:
    it = X("slipper_basket_guests", "Slipper basket for guests", "household")
    wick, dark = "#b98f58", "#8f6a3c"
    it.lathe(0, 0, 0.66, 0.5, 0, 0.19, wick, [[0.8, 0], [0.92, 0.35], [1, 1], [0.95, 1], [0.93, 0.785], [0, 0.785]])
    for y, k in ((0.02, 0.86), (0.075, 0.94)):
        it.lathe(0, 0, 0.66 * k + 0.012, 0.5 * k + 0.012, y, 0.022, dark, [[0.95, 0], [1, 0.5], [0.95, 1], [0, 1]])
    for y, k in ((0.125, 0.985), (0.172, 1.0)):  # open bands above the floor of the basket
        for half in (0, 180):
            it.poly("y", [(q, p * 0.765) for q, p in arc(0, 0, 0.33 * k + 0.008, 0.33 * k - 0.014, half, half + 180, 11)], y, 0.022, dark)
    for sx in (-1, 1):
        it.poly("x", arc(0, 0.17, 0.08, 0.058, 0, 180, 9), sx * 0.32, 0.018, dark)
    cols = ("#7f8790", "#a8433a", "#5d7a5b")

    def slipper(x: float, z: float, y: float, c: str) -> None:
        """A felt slipper, its toe to the front."""
        sole = [(-0.026, -0.12), (0.026, -0.12), (0.036, -0.09), (0.032, -0.02), (0.042, 0.06), (0.03, 0.115), (0, 0.13), (-0.03, 0.115), (-0.042, 0.06), (-0.032, -0.02), (-0.036, -0.09)]
        it.poly("y", [(x + a, z + b) for a, b in sole], y, 0.018, "#4a3b30")
        it.poly("y", [(x + a * 0.84, z + b * 0.94) for a, b in sole], y + 0.018, 0.008, "#e9dfca")
        it.rbox(x, z + 0.052, 0.084, 0.148, y + 0.012, 0.062, c, r=0.5)
        it.box(x, z - 0.0185, 0.062, 0.012, y + 0.02, 0.05, "#e9dfca")

    for k, c in enumerate(cols):
        for q in (-1, 1):
            slipper((k - 1) * 0.172 + q * 0.0425, 0.0, 0.148, c)
    for q in (-1, 1):  # a pair that waits on the floor
        slipper(0.12 + q * 0.046, 0.4, 0.0, "#c79a4e")
    it.rbox(-0.1, 0.24, 0.13, 0.016, 0.055, 0.06, WHITE, r=0.2)
    it.poly("z", heart(-0.1, 0.085, 0.034, 0.034), 0.2495, 0.004, cols[1])
    it.plan = [("rect", 0, 0, 0.66, 0.5, False), *[("rect", 0.0445 * i, 0, 0.07, 0.25, True) for i in (-5, -3, -1, 1, 3, 5)], ("rect", 0.074, 0.4, 0.07, 0.25, True), ("rect", 0.166, 0.4, 0.07, 0.25, True)]
    return done(it, ["felt slippers", "house shoes", "wicker", "entrance", "hausschuhe"], {"wood": {wick, dark}, "accent": {cols[1]}}, {"wood": "main", "accent": "second"}, room=["hall", "porch"])


def letterboxes() -> X:
    it = X("letterbox_wall_6", "Wall of letterboxes, 6", "household")
    case, front = "#9aa1a8", "#d3d7da"
    bw, bh = 0.36, 0.32
    w, h = 2 * bw + 0.05, 3 * bh + 0.05
    it.box(0, -0.01, w, 0.26, 0, h, case)
    it.box(0, -0.005, w + 0.04, 0.3, h, 0.02, STEEL_DARK)
    for i in range(6):
        x, y = (-0.5 + i % 2) * bw, 0.025 + (i // 2) * bh
        it.box(x, 0.124, bw - 0.012, 0.014, y + 0.006, bh - 0.012, front)
        it.box(x, 0.13, bw - 0.05, 0.008, y + bh - 0.075, 0.045, "#4c5359")
        it.beam((x, y + bh - 0.028, 0.136), (x, y + bh - 0.07, 0.146), 0.005, STEEL, bw - 0.045)
        it.box(x - 0.055, 0.1325, 0.13, 0.004, y + 0.165, 0.034, "#f7f6f0")
        it.box(x - 0.065, 0.135, 0.09, 0.002, y + 0.179, 0.006, IRON)
        it.cylz(x + 0.12, 0.135, 0.014, 0.024, y + 0.12, STEEL_DARK)
    for x, y, c in ((-0.21, 0.025 + 2 * bh, "#e6e2d6"), (0.17, 0.025, "#e8c25a")):  # post that sticks out
        it.beam((x, y + bh - 0.058, 0.1), (x, y + bh - 0.075, 0.24), 0.018, c, 0.2)
    it.plan = [("rect", 0, 0, w, 0.28, True), ("line", 0, -0.14, 0, 0.14)]
    return done(it, ["mailbox", "block of flats", "stairwell", "post", "apartment", "name plate"], {"body": {case}, "front": {front}}, {"body": "case"}, room=["hall", "porch", "landing"], mount="wall", wall_y=0.75)


def letterbox_post() -> X:
    it = X("letterbox_on_post", "Letterbox on a post", "outdoor")
    c, dark = "#3f6b52", "#2f5340"
    it.box(0, -0.02, 0.2, 0.16, 0, 0.012, STEEL_DARK)
    for sx in (-1, 1):
        for sz in (-1, 1):
            it.post(sx * 0.08, -0.02 + sz * 0.06, 0.018, 0.012, 0.008, STEEL)
    it.post(0, -0.02, 0.06, 0.012, 1.04, STEEL_DARK)
    it.box(0, 0, 0.36, 0.2, 1.05, 0.24, c)
    for sx in (-1, 1):
        it.poly("z", [(sx * 0.2, 1.285), (0, 1.375), (0, 1.39), (sx * 0.215, 1.293)], 0.005, 0.25, dark)
        it.poly("z", [(sx * 0.18, 1.289), (0, 1.289), (0, 1.37)], 0.0, 0.198, c)
    it.box(0, 0.101, 0.32, 0.01, 1.07, 0.2, dark)
    it.box(0, 0.105, 0.3, 0.01, 1.08, 0.12, c)
    it.beam((0, 1.262, 0.112), (0, 1.215, 0.125), 0.006, STEEL, 0.28)
    it.cylz(0.11, 0.114, 0.016, 0.026, 1.15, BRASS)
    # a post horn, and the newspaper tube below
    it.poly("z", arc(-0.03, 1.14, 0.036, 0.026, -60, 240, 11), 0.112, 0.006, BRASS)
    it.poly("z", [(-0.01, 1.112), (0.03, 1.105), (0.045, 1.088), (0.05, 1.128), (0.035, 1.118), (-0.008, 1.124)], 0.112, 0.006, BRASS)
    ring(it, "z", 0.0, 0, 0.98, 0.066, 0.058, 0.32, dark)
    it.box(0, -0.14, 0.11, 0.008, 0.925, 0.11, dark)
    it.cylz(0, 0.03, 0.33, 0.085, 0.968, "#e6e2d6")
    it.cylz(0, 0.18, 0.034, 0.05, 0.968, "#c9c4b6")
    it.plan = [("rect", 0, 0, 0.43, 0.25, True), ("circle", 0, -0.02, 0.03)]
    return done(it, ["mailbox", "newspaper tube", "front garden", "post box", "driveway"], {"body": {c}, "accent": {dark}, "metal": {STEEL_DARK}}, {"body": "main", "accent": "second"}, room=["garden", "porch"])


def entry_panel() -> X:
    it = X("entry_panel_camera_4", "Entry panel with a camera", "tech")
    steel, dark = "#c3c7ca", "#3a3e43"
    it.rbox(0, -0.012, 0.13, 0.016, 0, 0.34, dark, r=0.3)
    it.rbox(0, 0.0, 0.118, 0.018, 0.006, 0.328, steel, r=0.3)
    it.cylz(0, 0.011, 0.01, 0.05, 0.288, IRON)
    it.cylz(0, 0.017, 0.006, 0.034, 0.288, "#101216")
    it.sphere(0, 0.018, 0.018, 0.01, 0.279, 0.018, "#3d5a78")
    it.cylz(-0.042, 0.0095, 0.006, 0.009, 0.288, "#f2e6b8")
    it.cylz(0.042, 0.0095, 0.006, 0.009, 0.288, WHITE, bind={"slot": "door", "kind": "blink"})
    for i in range(4):
        it.box(0, 0.0095, 0.05, 0.003, 0.224 + 0.007 * i, 0.003, IRON)
    for i in range(4):
        y = 0.182 - 0.032 * i
        it.box(-0.016, 0.0095, 0.066, 0.003, y, 0.022, "#f5edd0")
        it.box(-0.022, 0.0115, 0.04, 0.002, y + 0.009, 0.004, IRON)
        it.rbox(0.037, 0.0105, 0.021, 0.009, y, 0.021, STEEL, r=0.35)
        it.cylz(0.037, 0.0155, 0.002, 0.006, y + 0.0105, "#4b7fd0")
    it.cylz(0, 0.0115, 0.008, 0.034, 0.045, dark)
    ring(it, "z", 0.0155, 0, 0.045, 0.013, 0.01, 0.003, "#4b7fd0")
    for sx in (-1, 1):
        for y in (0.018, 0.322):
            it.cylz(sx * 0.05, 0.0095, 0.004, 0.006, y, STEEL_DARK)
    it.plan = [("rect", 0, 0, 0.13, 0.03, True)]
    return done(it, ["intercom", "doorbell", "door station", "name plates", "apartment", "buzzer"], {"metal": {steel}, "accent": {dark}}, {"metal": "panels", "accent": "frame"}, room=["porch", "hall"], mount="wall", wall_y=1.3,
                electric=True, slots=[{"id": "door", "kind": "status", "name": {"en": "Door lock or opener"}, "domains": ["binary_sensor", "lock", "switch", "input_boolean"]}])


def door_phone() -> X:
    it = X("door_phone_handset", "Door phone handset", "tech")
    c, dark = "#efeee9", "#c9c8c2"
    it.rbox(0.02, -0.017, 0.15, 0.03, 0.04, 0.2, c, r=0.3)
    # the handset on its cradle at the left
    it.box(-0.033, 0.008, 0.05, 0.02, 0.075, 0.13, dark)
    it.rbox(-0.033, 0.03, 0.044, 0.024, 0.055, 0.17, c, r=0.45)
    for y in (0.05, 0.182):
        it.rbox(-0.033, 0.022, 0.054, 0.046, y, 0.048, c, r=0.35)
    # speaker holes, door button and two small ones
    for i in range(4):
        it.box(0.05, -0.0015, 0.05, 0.003, 0.196 + 0.008 * i, 0.003, "#6b6f74")
    it.rbox(0.05, 0.001, 0.046, 0.01, 0.128, 0.046, "#dfe4e8", r=0.3)
    it.cylz(0.044, 0.0065, 0.002, 0.012, 0.151, "#8a6d2c")
    it.box(0.055, 0.0065, 0.014, 0.002, 0.149, 0.004, "#8a6d2c")
    for x in (0.038, 0.062):
        it.rbox(x, 0.0, 0.018, 0.008, 0.095, 0.016, dark, r=0.3)
    it.cylz(0.05, -0.001, 0.004, 0.007, 0.074, "#41c46b", bind={"slot": "ring", "kind": "blink"})
    # the curly cord
    path = [(-0.033, 0.056), (-0.03, 0.028), (-0.014, 0.009), (0.008, 0.006), (0.028, 0.017), (0.036, 0.044)]
    for (x0, y0), (x1, y1) in zip(path, path[1:], strict=False):
        it.beam((x0, y0, 0.004), (x1, y1, 0.004), 0.006, dark)
        for t in (0.0, 0.33, 0.66):
            x, y = x0 + (x1 - x0) * t, y0 + (y1 - y0) * t
            it.sphere(x, 0.004, 0.0115, 0.0115, y - 0.0055, 0.011, c)
    it.box(0.036, -0.012, 0.012, 0.036, 0.04, 0.012, dark)
    it.plan = [("rect", 0, 0, 0.16, 0.05, True)]
    return done(it, ["intercom", "entry phone", "receiver", "door opener", "flat"], {"body": {c}, "accent": {dark}}, {"body": "case", "accent": "details"}, room=["hall", "landing"], mount="wall", wall_y=1.35, electric=True,
                slots=[{"id": "ring", "kind": "status", "name": {"en": "Bell"}}])


# ------------------------------------------------------------------------------------------------- doors, stores and balconies


def front_door() -> X:
    it = X("front_door_side_panel", "Front door with a side panel", "architecture")
    c, leaf, dark = "#3b4046", "#4b5b4a", "#39473a"
    w, h = 1.62, 2.22
    door = {"bind": {"slot": "door", "kind": "open", "hinge": "left"}}
    for x, bw in ((-w / 2 + 0.035, 0.07), (0.29, 0.07), (w / 2 - 0.035, 0.07)):
        it.box(x, 0, bw, 0.1, 0.02, h - 0.02, c)
    it.box(0, 0.001, w - 0.14, 0.098, h - 0.075, 0.075, c)
    it.box(0, 0.015, w, 0.14, 0, 0.022, STEEL)
    # the leaf with three small windows and a long bar handle
    x0 = (-w / 2 + 0.07 + 0.255) / 2
    lw = 0.255 + w / 2 - 0.07 - 0.006
    it.box(x0, 0.005, lw, 0.07, 0.026, h - 0.105, leaf, **door)
    for y in (0.35, 0.75, 1.15, 1.55, 1.95):
        it.box(x0, 0.041, lw - 0.004, 0.003, y - 0.04, 0.008, dark, **door)
    for y in (0.95, 1.35, 1.75):
        it.box(x0 - 0.16, 0.042, 0.3, 0.012, y - 0.13, 0.26, STEEL, **door)
        it.box(x0 - 0.16, 0.046, 0.26, 0.01, y - 0.11, 0.22, "#dbe8ea", **door)
    it.post(x0 + lw / 2 - 0.09, 0.095, 0.034, 0.5, 1.2, STEEL, **door)
    for y in (0.62, 1.58):
        it.cylz(x0 + lw / 2 - 0.09, 0.062, 0.06, 0.02, y, STEEL, **door)
    it.cylz(x0 + lw / 2 - 0.045, 0.044, 0.012, 0.045, 1.05, STEEL, **door)
    it.box(x0 + lw / 2 - 0.045, 0.051, 0.004, 0.003, 1.042, 0.014, IRON, **door)
    it.box(x0, 0.044, lw - 0.03, 0.01, 0.04, 0.12, STEEL, **door)
    it.box(x0, -0.033, lw - 0.16, 0.01, 0.12, h - 0.3, dark, **door)  # inside: a panel and a lever
    it.box(x0 - 0.16, -0.039, 0.26, 0.01, 0.84, 1.02, "#dbe8ea", **door)
    it.rbox(x0 + lw / 2 - 0.045, -0.036, 0.04, 0.012, 0.98, 0.18, STEEL, r=0.4, **door)
    it.cylx(x0 + lw / 2 - 0.1, -0.075, 0.13, 0.02, 1.1, STEEL, **door)
    it.cylz(x0 + lw / 2 - 0.045, -0.057, 0.04, 0.02, 1.1, STEEL, **door)
    # the glazed side panel with a letter slot below
    sx = (0.325 + w / 2 - 0.07) / 2
    sw = w / 2 - 0.07 - 0.325
    it.box(sx, 0.0, sw + 0.01, 0.022, 0.62, h - 0.69, "#cfe0e4")
    it.box(sx, 0.0, sw + 0.004, 0.066, 0.02, 0.6, leaf)
    it.box(sx, 0.0, sw + 0.004, 0.09, 0.59, 0.05, c)
    it.box(sx, 0.038, sw - 0.08, 0.012, 0.4, 0.07, STEEL)
    it.box(sx, 0.045, sw - 0.12, 0.006, 0.415, 0.035, IRON)
    for y in (1.0, 1.4, 1.8):
        it.box(sx, 0.0, sw + 0.004, 0.03, y, 0.06, "#e9f0f1")
    it.box(sx, 0.012, 0.12, 0.006, 1.6, 0.13, WHITE)
    it.poly("z", [(sx - 0.02, 1.62), (sx + 0.005, 1.62), (sx + 0.022, 1.71), (sx - 0.018, 1.71), (sx - 0.018, 1.695), (sx + 0.002, 1.695)], 0.0165, 0.004, IRON)
    it.plan = [("rect", 0, 0, w, 0.1, False), ("rect", x0, 0, lw, 0.07, True), ("line", 0.32, 0, w / 2, 0)]
    return done(it, ["entrance", "sidelight", "house door", "glazed", "letter slot"], {"front": {leaf, dark}, "metal": {c}}, {"front": "fronts", "metal": "frame"}, room=["hall", "porch"], slots=[{"id": "door", "kind": "contact"}])


def security_door() -> X:
    it = X("security_door_italian", "Security door, Italian style", "architecture")
    wood, dark, frame = "#7d4a2b", "#5e351d", "#4a3426"
    w, h = 1.04, 2.2
    door = {"bind": {"slot": "door", "kind": "open", "hinge": "left", "amount": 80}}
    for sx in (-1, 1):
        it.box(sx * (w / 2 - 0.04), 0, 0.08, 0.12, 0, h, frame)
        it.box(sx * (w / 2 - 0.035), 0.066, 0.09, 0.014, 0, h + 0.012, dark)
    it.box(0, 0.001, w - 0.16, 0.118, h - 0.08, 0.08, frame)
    it.box(0, 0.066, w - 0.16, 0.014, h - 0.08, 0.092, dark)
    it.box(0, 0.01, w - 0.16, 0.1, 0, 0.015, STEEL)
    lw = w - 0.168
    it.box(0, 0.0, lw, 0.085, 0.018, h - 0.102, STEEL_DARK, **door)
    it.box(0, 0.046, lw - 0.014, 0.012, 0.024, h - 0.114, wood, **door)
    for y, ph in ((0.14, 0.36), (0.58, 0.62), (1.28, 0.7)):  # deep pressed panels, two by two
        for sx in (-1, 1):
            x = sx * 0.205
            it.box(x, 0.055, 0.34, 0.01, y, ph, dark, **door)
            it.loft(x, 0.062, 0.3, 0.012, y + 0.02, ph - 0.04, wood, **door)
    # knob in the middle, spyhole, armoured lock plate, bolts in the edge
    it.cylz(0, 0.056, 0.012, 0.1, 1.24, BRASS, **door)
    it.cylz(0, 0.075, 0.05, 0.03, 1.24, BRASS, **door)
    it.sphere(0, 0.108, 0.075, 0.05, 1.2025, 0.075, BRASS, **door)
    it.cylz(0, 0.056, 0.012, 0.03, 1.62, BRASS, **door)
    it.cylz(0, 0.0625, 0.004, 0.018, 1.62, "#1a2026", **door)
    it.rbox(lw / 2 - 0.055, 0.056, 0.058, 0.014, 0.9, 0.26, BRASS, r=0.4, **door)
    it.cylz(lw / 2 - 0.055, 0.068, 0.014, 0.044, 1.09, STEEL, **door)
    it.box(lw / 2 - 0.055, 0.076, 0.006, 0.003, 1.077, 0.026, IRON, **door)
    it.cylz(lw / 2 - 0.055, 0.066, 0.014, 0.022, 0.96, STEEL, **door)
    it.sphere(lw / 2 - 0.055, 0.064, 0.012, 0.008, 1.012, 0.012, "#41c46b", bind={"slot": "lock", "kind": "blink"})
    for y in (0.35, 0.95, 1.05, 1.15, 1.85):
        it.cylx(lw / 2 - 0.001, -0.005, 0.03, 0.022, y, STEEL, **door)
    it.box(0, -0.046, lw - 0.03, 0.01, 0.03, h - 0.126, "#e9e6de", **door)  # inside: a pale lining, lever and latch
    for y in (0.16, 0.74, 1.32):
        it.box(0, -0.0525, lw - 0.26, 0.006, y, 0.5 if y < 1.3 else 0.62, "#d3cfc4", **door)
    it.rbox(lw / 2 - 0.055, -0.056, 0.05, 0.014, 0.9, 0.26, BRASS, r=0.4, **door)
    it.cylz(lw / 2 - 0.055, -0.075, 0.03, 0.02, 1.09, BRASS, **door)
    it.cylx(lw / 2 - 0.11, -0.093, 0.13, 0.02, 1.09, BRASS, **door)
    for y in (0.3, 1.1, 1.9):
        it.post(-lw / 2 + 0.002, 0.077, 0.024, y, 0.13, BRASS)
    it.plan = [("rect", 0, 0, w, 0.12, False), ("rect", 0, 0.0, lw, 0.085, True)]
    return done(it, ["porta blindata", "armoured door", "apartment door", "steel door", "multi-point lock", "entrance"], {"front": {wood, dark}, "metal": {frame}}, {"front": "fronts", "metal": "frame"}, room=["hall", "porch", "landing"], electric=True,
                slots=[{"id": "door", "kind": "contact"}, {"id": "lock", "kind": "status", "name": {"en": "Lock"}, "domains": ["lock", "binary_sensor", "input_boolean"]}])


def quarter(it: X) -> None:
    """Swap width and depth of all there is so far: what was the right side becomes the front."""
    for i, (part, shape, cx, cz, w, d, y, h, tx, tz, tw, td) in enumerate(it._raw):
        if part.get("axis") in ("x", "z"):
            part["axis"] = "z" if part["axis"] == "x" else "x"
        elif shape == "poly":
            part["pts"] = [[c, a] for a, c in part["pts"]]
        it._raw[i] = (part, shape, cz, cx, d, w, y, h, tz, tx, td, tw)
    turned = []
    for kind, *v in it.plan:
        turned.append((kind, v[1], v[0], *((v[3], v[2]) if kind != "circle" else ()), *(v[4:] if kind != "circle" else v[2:])))
    it.plan = turned


def stair_bin_store() -> X:
    it = X("stair_bin_store", "Stair bin store", "outdoor")
    wall, tread, slat = "#c9c2b4", "#8f897e", "#a87a4c"
    # seven steps rise from the front to a landing; two bins live under it, their doors in the right side
    rise, go, n, w = 0.175, 0.27, 7, 1.2
    zl = 0.35  # the landing's front edge
    for i in range(n - 1):
        z1 = zl + (n - 1 - i) * go
        it.box(-0.0, (zl + z1) / 2 - 0.001 * i, w - 0.02 - 0.003 * i, z1 - zl + 0.002 * i, rise * i, rise - 0.03, wall)
        it.box(0, z1 - go / 2 + 0.012, w, go + 0.025, rise * (i + 1) - 0.03, 0.03, tread)
    h = rise * n
    back = -1.15
    it.box(-w / 2 + 0.06, (zl + back) / 2, 0.1, zl - back - 0.02, 0, h - 0.06, wall)
    it.box(0, back + 0.05, w - 0.02, 0.1, 0, h - 0.06, wall)
    it.box(0.0, zl - 0.05, w - 0.021, 0.1, 0, h - 0.06, wall)
    it.box(0, (zl + back) / 2, w, zl - back + 0.02, h - 0.06, 0.06, tread)
    x = w / 2 - 0.05
    zm = (zl - 0.1 + back + 0.1) / 2
    it.box(x, zm, 0.08, 0.05, 0, h - 0.06, IRON)
    run = (zl - back - 0.2 - 0.05) / 2
    zc = zm + 0.025 + run / 2
    for i in range(6):  # the closed slatted door at the back
        it.box(x + 0.02, zm - 0.025 - run * (i + 0.5) / 6, 0.024, run / 6 - 0.012, 0.05, h - 0.14, slat)
    for y in (0.18, 0.9):
        it.box(x, zm - 0.025 - run / 2, 0.022, run - 0.01, y, 0.07, IRON)
    it.box(x + 0.04, zm - 0.075, 0.02, 0.025, 0.55, 0.14, STEEL)
    # the open one, swung out against the front wall, and the bin behind it
    for i in range(6):
        it.box(x + 0.06 + run * (i + 0.5) / 6, zc + run / 2 + 0.016, run / 6 - 0.012, 0.024, 0.05, h - 0.14, slat)
    for y in (0.18, 0.9):
        it.box(x + 0.055 + run / 2, zc + run / 2 - 0.005, run + 0.05, 0.022, y, 0.07, IRON)
    for z, body, lid in ((zc, "#3f4a45", "#d8a92f"),):
        it.loft(0.2, z, 0.5, 0.42, 0.06, 0.86, body, tw=0.58, td=0.48)
        it.rbox(0.2, z, 0.62, 0.5, 0.92, 0.06, lid, r=0.4)
        it.cylz(0.5, z, 0.4, 0.03, 0.9, IRON)
        for s in (-1, 1):
            it.cylz(-0.02, z + s * 0.19, 0.05, 0.18, 0.09, IRON)
    # hand rail at the back
    for z0, y0 in ((zl + (n - 1) * go - 0.14, rise), (zl + 0.05, h), (back + 0.08, h)):
        it.post(-w / 2 + 0.07, z0, 0.035, y0 - 0.01, 0.92, IRON)
    it.beam((-w / 2 + 0.07, rise + 0.91, zl + (n - 1) * go - 0.14), (-w / 2 + 0.07, h + 0.91, zl + 0.05), 0.045, IRON)
    it.beam((-w / 2 + 0.07, h + 0.91, zl + 0.055), (-w / 2 + 0.07, h + 0.91, back + 0.06), 0.045, IRON)
    it.plan = [("rect", 0, (zl + back) / 2, w, zl - back, False), *[("line", -w / 2, zl + i * go, w / 2, zl + i * go) for i in range(n)], ("line", -w / 2, zl, -w / 2, zl + 6 * go), ("line", w / 2, zl, w / 2, zl + 6 * go)]
    quarter(it)
    return done(it, ["bin store", "under stairs", "front steps", "entrance steps", "rubbish", "bin cupboard"], {"body": {wall}, "accent": {tread}, "wood": {slat}}, {"body": "main", "accent": "top"}, room=["garden", "porch"])


def spoked_wheel(it: X, x: float, z: float, r: float, tyre: float, rim: str = STEEL, y: float | None = None, hub: float = 0.09) -> None:
    """A bicycle wheel seen from the side: tyre, rim, twelve spokes and its hub."""
    y = r if y is None else y
    ring(it, "x", x, z, y, r, r - tyre, tyre, "#22242a")
    ring(it, "x", x, z, y, r - tyre + 0.002, r - tyre - 0.014, tyre * 0.6, rim)
    it.poly("x", star(z, y, r - tyre - 0.008, 0.02, 12), x, 0.006, "#d5d9dc")
    it.cylx(x, z, hub, 0.036, y, rim)


def pram_rack() -> X:
    it = X("pram_bicycle_rack", "Pram and bicycle rack", "storage")
    bike, cloth, dark = "#2f6d7a", "#6c7480", "#4b525c"
    # the rack: a floor frame with wheel hoops and a rail that keeps the pram's bay free
    for x in (-0.72, 0.72):
        it.box(x, 0, 0.05, 1.5, 0, 0.03, STEEL_DARK)
    for z in (-0.725, 0.725):
        it.box(0, z, 1.39, 0.05, 0, 0.03, STEEL_DARK)
    it.box(-0.02, 0, 0.05, 1.4, 0.001, 0.03, STEEL_DARK)
    for x in (-0.52, -0.2):
        for s in (-1, 1):
            q = x + s * 0.035
            it.poly("x", [(-0.7, 0.03), (-0.67, 0.03), (-0.67, 0.3), (-0.55, 0.42), (-0.4, 0.42), (-0.3, 0.3), (-0.3, 0.03), (-0.27, 0.03), (-0.27, 0.31), (-0.385, 0.45), (-0.565, 0.45), (-0.7, 0.31)], q, 0.014, STEEL)
        it.box(x, -0.685, 0.08, 0.05, 0.028, 0.012, STEEL_DARK)
        it.box(x, -0.285, 0.38 if x < -0.3 else 0.36, 0.05, 0.005, 0.03, STEEL_DARK)
    # the bicycle in the left bay, its front wheel between the hoops
    x = -0.52
    zf, zr, r = -0.42, 0.585, 0.34
    for z in (zf, zr):
        spoked_wheel(it, x, z, r, 0.03, y=r + 0.001)
    b = 0.001
    bb, seat, head = (0.2, 0.3 + b), (0.34, 0.86 + b), (-0.26, 0.86 + b)
    for p, q, t, c in (((zr, r + b), bb, 0.02, bike), ((zr, r + b), (seat[0] - 0.015, seat[1] - 0.05), 0.018, bike), (bb, seat, 0.03, bike), ((seat[0] - 0.02, seat[1] - 0.08), (head[0], head[1] - 0.02), 0.03, bike),
                       (bb, (head[0] - 0.02, head[1] - 0.12), 0.034, bike), ((zf, r + b), (head[0] + 0.01, head[1] + 0.08), 0.026, STEEL)):
        it.beam((x, p[1], p[0]), (x, q[1], q[0]), t, c)
    it.rbox(x, 0.36, 0.15, 0.26, 0.86, 0.06, IRON, r=0.4)
    it.cylx(x, -0.24, 0.56, 0.026, 0.945, IRON)
    it.cylx(x, 0.2, 0.09, 0.11, 0.3, STEEL_DARK)
    # the pram in the right bay
    px = 0.36
    for sx in (-1, 1):
        for z, d in ((-0.36, 0.26), (0.36, 0.26)):
            it.cylx(px + sx * 0.25, z, 0.045, d, d / 2 + 0.001, "#22242a")
            it.cylx(px + sx * 0.25, z, 0.05, d * 0.5, d / 2 + 0.001, STEEL)
        it.beam((px + sx * 0.21, 0.13, -0.36), (px + sx * 0.21, 0.62, 0.22), 0.022, STEEL)
        it.beam((px + sx * 0.21, 0.13, 0.36), (px + sx * 0.21, 0.95, -0.56), 0.022, STEEL)
    for z in (-0.36, 0.36):
        it.cylx(px, z, 0.5, 0.018, 0.13, STEEL)
    it.cylx(px, -0.56, 0.45, 0.034, 0.955, IRON)
    it.p("shell", px, 0.08, 0.4, 0.82, 0.52, 0.24, cloth, side=[[0, 0.35, 1], [0.12, 0.06, 1], [0.5, 0, 1], [0.88, 0.06, 1], [1, 0.35, 1]], plan=[[0, 0.7], [0.15, 1], [0.85, 1], [1, 0.7]], round=0.2)
    it.poly("x", arc(0.24, 0.74, 0.27, 0, 0, 125, 8)[:9] + [(0.24, 0.74)], px, 0.41, dark)
    it.rbox(px, -0.12, 0.37, 0.42, 0.74, 0.05, "#d8cdb8", r=0.45)
    it.box(px, 0.02, 0.4, 0.42, 0.2, 0.09, dark)
    it.plan = [("rect", 0, 0, 1.49, 1.5, False), ("line", -0.02, -0.75, -0.02, 0.75), ("rect", -0.52, 0.1, 0.06, 1.3, True), ("rect", px, 0.08, 0.4, 0.82, True)]
    return done(it, ["cycle stand", "pushchair parking", "stairwell", "apartment block", "communal"], {"paint": {bike}, "fabric": {cloth, dark}}, room=["hall", "porch", "garden"])


def cellar_cage() -> X:
    it = X("cellar_storage_cage", "Cellar storage cage", "storage")
    lath, dark = "#c79a63", "#9a7142"
    W, D, H = 1.9, 1.5, 2.05
    x1, z1 = W / 2, D / 2
    for x, z in ((-x1 + 0.03, z1 - 0.03), (x1 - 0.03, z1 - 0.03), (x1 - 0.03, -z1 + 0.03), (-x1 + 0.03, -z1 + 0.03), (0.0, z1 - 0.03)):
        it.box(x, z, 0.06, 0.06, 0, H, dark)
    for y in (0.12, 1.0, H - 0.08):
        it.box(x1 - 0.03, 0, 0.034, D - 0.12, y, 0.06, dark)
        it.box(-x1 + 0.03, 0, 0.034, D - 0.12, y, 0.06, dark)
        it.box(-x1 / 2, z1 - 0.03, x1 - 0.07, 0.034, y, 0.06, dark)
    for i in range(7):
        it.box(-x1 + 0.115 + 0.12 * i, z1 + 0.0, 0.055, 0.02, 0.04, H - 0.02, lath)
        it.box(x1 + 0.0, z1 - 0.17 - 0.198 * i, 0.02, 0.055, 0.04, H - 0.02, lath)
    # the lath door with its padlock
    for y in (0.2, 1.72):
        it.box(x1 / 2 - 0.005, z1 - 0.02, x1 - 0.09, 0.03, y, 0.07, dark)
    it.beam((0.07, 0.25, z1 - 0.024), (x1 - 0.1, 1.74, z1 - 0.024), 0.06, dark, 0.024)
    for i in range(6):
        it.box(0.09 + 0.146 * i, z1 + 0.004, 0.055, 0.02, 0.06, 1.86, lath)
    it.box(0.055, z1 + 0.02, 0.11, 0.012, 1.04, 0.035, STEEL)
    it.box(0.03, z1 + 0.034, 0.05, 0.022, 0.96, 0.055, BRASS)
    it.poly("z", arc(0.03, 1.015, 0.02, 0.013, 0, 180, 6), z1 + 0.034, 0.008, STEEL)
    it.box(-0.13, z1 + 0.014, 0.12, 0.008, 1.55, 0.07, WHITE)
    # what people keep there
    it.box(-0.45, -0.42, 0.7, 0.5, 0, 0.42, "#b98a55")
    it.box(-0.48, -0.45, 0.55, 0.42, 0.42, 0.34, "#a97b48")
    for i in range(3):
        it.post(0.35, -0.35, 0.6, 0.2 * i, 0.19, "#26282c")
    it.box(0.68, -0.5, 0.36, 0.22, 0, 0.55, "#3f6fa0")
    for i in range(2):
        it.box(-0.78 + 0.09 * i, -0.62, 0.07, 0.018, 0, 1.75, "#c23b34")
    it.plan = [("rect", 0, 0, W, D, False), ("line", -0.95, 0.72, 0, 0.72), ("rect", -0.45, -0.42, 0.7, 0.5, True), ("circle", 0.35, -0.35, 0.3), ("line", 0, 0.75, 0.6, 0.35)]
    return done(it, ["basement", "lattice partition", "locker", "apartment cellar", "storage unit", "kellerabteil"], {"wood": {lath, dark}}, room=["cellar", "utility"])


def juliet_rail() -> X:
    it = X("juliet_balcony_rail", "Juliet balcony rail", "architecture")
    c = "#2b2e33"
    w = 1.5
    for y, t in ((0.06, 0.03), (0.2, 0.02), (0.84, 0.02)):
        it.box(0, 0.09, w, 0.025, y, t, c)
    it.rbox(0, 0.09, w + 0.05, 0.055, 1.0, 0.035, c, r=0.4)
    for i in range(13):
        x = -0.69 + 0.115 * i
        it.box(x, 0.09, 0.014, 0.014, 0.08, 0.93, c)
        if i % 2:
            it.sphere(x, 0.09, 0.036, 0.036, 0.5, 0.055, BRASS)
    for i in range(6):
        ring(it, "z", 0.09, -0.575 + 0.23 * i, 0.93, 0.062, 0.05, 0.012, c)
    for sx in (-1, 1):
        it.box(sx * (w / 2 - 0.015), 0.09, 0.03, 0.03, 0.04, 0.97, c)
        for y in (0.16, 0.9):
            it.box(sx * (w / 2 - 0.015), 0.036, 0.026, 0.1, y, 0.026, c)
            it.box(sx * (w / 2 - 0.015), -0.012, 0.08, 0.008, y - 0.035, 0.1, c)
    it.plan = [("rect", 0, 0.09, w, 0.05, True), ("line", -0.735, -0.016, -0.735, 0.09), ("line", 0.735, -0.016, 0.735, 0.09)]
    return done(it, ["french balcony", "window guard", "balustrade", "iron railing", "full-length window"], {"metal": {c}, "accent": {BRASS}}, {"metal": "main", "accent": "details"}, room=["balcony", "bedroom", "living"], mount="wall", wall_y=0.02)


def iron_balcony() -> X:
    it = X("wrought_iron_balcony", "Wrought-iron balcony", "architecture")
    c, stone = "#26292d", "#cfc6b4"
    w, d = 2.4, 0.85
    it.box(0, 0, w, d, 0, 0.05, "#b3a995")
    it.box(0, 0.0, w + 0.08, d + 0.08, 0.05, 0.07, stone)
    x1, z1, y0 = w / 2 - 0.05, d / 2 - 0.05, 0.12
    for sx in (-1, 1):
        for z in (z1, -z1):
            it.box(sx * x1, z, 0.035, 0.035, y0, 1.0, c)
        it.sphere(sx * x1, z1, 0.07, 0.07, y0 + 1.02, 0.08, BRASS)
        for y in (y0 + 0.06, y0 + 0.78):
            it.box(sx * x1, 0, 0.022, 2 * z1 - 0.03, y, 0.022, c)
        it.box(sx * x1, 0, 0.05, 2 * z1 + 0.05, y0 + 1.0, 0.03, c)
    for y in (y0 + 0.06, y0 + 0.78):
        it.box(0, z1, 2 * x1 - 0.03, 0.022, y, 0.022, c)
    it.box(0, z1, 2 * x1 - 0.05, 0.05, y0 + 1.0, 0.03, c)

    def belly(m: float, s: int) -> list[tuple[float, float]]:
        line = [(0, 0.06), (0.05, 0.12), (0.12, 0.2), (0.14, 0.3), (0.1, 0.42), (0.03, 0.56), (0, 0.8)]
        out = [(m + s * a, y0 + b) for a, b in line]
        return out + [(q + s * 0.014, y + (0.004 if i < 3 else 0)) for i, (q, y) in enumerate(out)][::-1]

    for i in range(13):
        it.poly("x", belly(z1, 1), -1.02 + 0.17 * i, 0.014, c)
    for sx in (-1, 1):
        for i in range(4):
            it.poly("z", belly(sx * x1, sx), -0.255 + 0.17 * i, 0.014, c)
    for i in range(6):
        x = -0.92 + 0.368 * i
        ring(it, "z", z1, x, y0 + 0.9, 0.095, 0.082, 0.012, c)
        it.poly("z", star(x, y0 + 0.9, 0.09, 0.022, 4), z1, 0.016, BRASS)
    it.plan = [("rect", 0, 0, w + 0.08, d + 0.08, False), ("rect", 0, z1, 2 * x1, 0.05, True), ("rect", -x1, 0, 0.05, 2 * z1, True), ("rect", x1, 0, 0.05, 2 * z1, True)]
    return done(it, ["french balcony", "bellied railing", "balustrade", "haussmann", "seville", "iron railing"], {"metal": {c}, "body": {stone, "#b3a995"}, "accent": {BRASS}}, {"metal": "main", "body": "base", "accent": "details"}, room=["balcony"])


def flower_balcony() -> X:
    it = X("balcony_flower_boxes_alpine", "Balcony with flower boxes", "architecture")
    wood, dark, box = "#9a6638", "#6f4524", "#5a3a22"
    w, d = 3.0, 1.0
    it.box(0, 0, w, d, 0.06, 0.06, dark)
    for i in range(3):
        it.box(-1.2 + 1.2 * i, 0.0, 0.12, d + 0.16, 0, 0.12, box)
    x1, z1 = w / 2 - 0.05, d / 2 - 0.05
    for sx in (-1, 1):
        for z in (z1, -z1):
            it.box(sx * x1, z, 0.09, 0.09, 0.12, 1.0, dark)
        it.box(sx * x1, 0, 0.05, 2 * z1, 0.24, 0.06, dark)
        it.box(sx * x1, 0, 0.12, 2 * z1 + 0.14, 1.12, 0.045, dark)
        for i in range(3):
            it.box(sx * (x1 + 0.034), -0.27 + 0.27 * i, 0.022, 0.24, 0.18, 0.92, wood)
    it.box(0, z1, 2 * x1, 0.05, 0.24, 0.06, dark)
    it.box(0, z1, 2 * x1 - 0.1, 0.12, 1.121, 0.044, dark)
    # sawn boards: each pair leaves a heart-like gap between them
    n = 9
    for i in range(n):
        x, b = -1.28 + 0.32 * i, 0.155
        it.poly("z", [(x - b, 0.17), (x + b, 0.17), (x + b, 0.55), (x + b - 0.05, 0.62), (x + b - 0.045, 0.7), (x + b, 0.74), (x + b, 1.12), (x - b, 1.12), (x - b, 0.74), (x - b + 0.045, 0.7), (x - b + 0.05, 0.62), (x - b, 0.55)], z1 + 0.036, 0.022, wood)
    for sx in (-1, 0, 1):
        x = sx * 0.94
        it.box(x, z1 + 0.15, 0.88, 0.18, 0.93, 0.17, box)
        it.rbox(x, z1 + 0.16, 0.9, 0.26, 1.06, 0.12, LEAF_DARK, r=0.5)
        for k in range(3):  # leaves that hang over the box
            it.sphere(x - 0.29 + 0.29 * k, z1 + 0.25, 0.36, 0.17, 0.84 + 0.05 * (k % 2), 0.3, LEAF if k % 2 else LEAF_DARK)
    k = 0
    while len(it.parts) < 60:
        x = -1.3 + 2.6 * ((k * 0.618 + 0.1) % 1)
        up = (0.0, 0.5, 1.0)[k % 3]
        it.sphere(x, z1 + 0.325 - 0.055 * up, 0.12, 0.075, 0.95 + 0.17 * up, 0.085, ("#d5282f", "#e2443f", "#e86b86")[(k // 2) % 3])
        k += 1
    it.plan = [("rect", 0, 0, w, d, False), ("rect", 0, z1 + 0.15, 2.76, 0.2, True)]
    return done(it, ["alpine balcony", "geraniums", "chalet", "bavarian", "window box", "carved boards"], {"wood": {wood, dark}, "plant": {LEAF, LEAF_DARK}}, room=["balcony"])


def spanish_gallery() -> X:
    it = X("glazed_gallery_spanish", "Glazed Spanish gallery", "architecture")
    c, shade, glass = "#f3f2ec", "#d8d6cc", "glass"
    w, d, h = 2.6, 0.8, 2.75
    x1, z1 = w / 2, d / 2
    it.box(0, -0.0, w + 0.02, d + 0.02, 0, 0.14, shade)
    it.box(0, 0, w + 0.12, d + 0.12, 0.14, 0.05, c)
    it.box(0, 0, w + 0.02, d + 0.02, h - 0.2, 0.12, c)
    it.box(0, 0, w + 0.16, d + 0.16, h - 0.08, 0.05, shade)
    it.loft(0, -0.03, w + 0.1, d + 0.06, h - 0.03, 0.12, "#8a5a44", tw=w - 0.3, td=d - 0.35, tz=-0.15)
    # panels below, glass above, all between slim posts
    n = 4
    pitch = (w - 0.07) / n
    for i in range(n + 1):
        it.box(-x1 + 0.035 + pitch * i, z1 - 0.035, 0.07, 0.07, 0.19, h - 0.39, c)
    for sx in (-1, 1):
        it.box(sx * (x1 - 0.035), -z1 + 0.035, 0.07, 0.07, 0.19, h - 0.39, c)
        it.box(sx * (x1 - 0.03), 0, 0.04, d - 0.14, 0.19, 0.72, c)
        it.box(sx * (x1 - 0.012), 0, 0.02, d - 0.3, 0.3, 0.5, shade)
        it.box(sx * (x1 - 0.035), 0, 0.014, d - 0.14, 0.97, h - 1.17, glass)
        it.box(sx * (x1 - 0.034), 0, 0.075, d - 0.14, 0.91, 0.06, c)
        it.box(sx * (x1 - 0.036), 0, 0.044, 0.03, 0.97, h - 1.17, c)
        for y in (1.5, 2.05):
            it.box(sx * (x1 - 0.035), 0, 0.034, d - 0.14, y, 0.026, c)
    it.box(0, z1 - 0.034, w - 0.07, 0.076, 0.91, 0.06, c)
    it.box(0, z1 - 0.036, w - 0.07, 0.034, 0.19, 0.72, c)
    it.box(0, z1 - 0.035, w - 0.07, 0.014, 0.97, h - 1.17, glass)
    for y in (1.5, 2.05):
        it.box(0, z1 - 0.035, w - 0.07, 0.034, y, 0.026, c)
    for i in range(n):
        x = -x1 + 0.035 + pitch * (i + 0.5)
        it.box(x, z1 - 0.014, pitch - 0.2, 0.016, 0.3, 0.5, shade)
        it.box(x, z1 - 0.036, 0.034, 0.044, 0.97, h - 1.17, c)
        # the curved heads of the windows
        it.poly("z", [(x - pitch / 2 + 0.03, h - 0.2)]
                + [(x + (pitch / 2 - 0.03) * math.cos(math.radians(a)), h - 0.36 + 0.13 * math.sin(math.radians(a))) for a in range(180, -1, -20)] + [(x + pitch / 2 - 0.03, h - 0.2)], z1 - 0.032, 0.03, c)
    it.plan = [("rect", 0, 0, w, d, False), ("line", -x1, z1 - 0.07, x1, z1 - 0.07), *[("line", -x1 + 0.035 + pitch * i, z1 - 0.07, -x1 + 0.035 + pitch * i, z1) for i in range(1, n)]]
    return done(it, ["mirador", "galeria", "enclosed balcony", "oriel", "la coruna", "bay window"], {"white": {c, shade}}, {"white": "frame"}, room=["balcony", "living"])


def maypole() -> X:
    it = X("maypole_bavarian", "Maypole", "outdoor")
    white, blue = "#f2f3f0", "#2f73b8"
    h = 8.4
    for sx in (-1, 1):  # the timber stand with its bolts
        it.box(sx * 0.21, 0, 0.18, 0.26, 0, 1.25, "#8b6440")
        for y in (0.4, 0.95):
            it.cylx(sx * 0.31, 0, 0.05, 0.07, y, IRON)
    it.box(0, 0, 1.0, 1.0, 0, 0.08, STONE)
    # white and blue wind up the pole: slanted bands on both visible sides, here as shifted rings
    it.lathe(0, 0, 0.24, 0.24, 0.08, h - 0.6, white, [[1, 0], [0.62, 1], [0, 1]])
    n = 13
    for i in range(n):
        y = 0.62 + 0.55 * i
        r = 0.12 * (1 - 0.38 * (y - 0.08) / (h - 0.6))
        t = r * 2 + 0.012
        it.poly("z", [(-t / 2, y), (t / 2, y + 0.3), (t / 2, y + 0.53), (-t / 2, y + 0.23)], 0, t * 0.86, blue)
    # wreaths and the tree on top
    for y, r in ((6.2, 0.62), (7.0, 0.42)):
        ring(it, "y", y, 0, 0, r, r - 0.13, 0.13, LEAF_DARK)
        for a in (45, 135):
            ca, sa = math.cos(math.radians(a)) * (r - 0.05), math.sin(math.radians(a)) * (r - 0.05)
            it.beam((-ca, y + 0.07, -sa), (ca, y + 0.07, sa), 0.03, "#8b6440")
        for k in range(4):
            a = math.radians(90 * k + 45)
            it.box(r * math.cos(a), r * math.sin(a), 0.05, 0.05, y - 0.4, 0.42, (blue, white)[k % 2])
    for y, w, t in ((7.35, 0.9, 0.62), (7.75, 0.62, 0.65)):
        it.lathe(0, 0, w, w, y, t, LEAF_DARK if w > 0.8 else LEAF, [[0.2, 0.1], [1, 0], [0.55, 0.45], [0, 1]])
    # the guild signs on three pairs of arms
    signs = ((2.6, 0.95, "#c23b34"), (3.7, 0.8, "#e0ab3a"), (4.8, 0.66, "#4f7f3c"))
    for y, r, col in signs:
        it.box(0, 0.0, 2 * r + 0.3, 0.05, y, 0.06, "#8b6440")
        for sx in (-1, 1):
            x = sx * r
            it.poly("z", [(x - 0.17, y + 0.06), (x + 0.17, y + 0.06), (x + 0.17, y + 0.32), (x + 0.1, y + 0.4), (x - 0.1, y + 0.4), (x - 0.17, y + 0.32)], 0, 0.035, white)
            it.poly("z", heart(x, y + 0.22, 0.18, 0.18) if sx < 0 else star(x, y + 0.22, 0.12, 0.05, 6), 0, 0.055, col)
    it.plan = [("circle", 0, 0, 0.12), ("circle", 0, 0, 0.62), ("rect", 0, 0, 2.2, 0.05, True)]
    return done(it, ["maibaum", "bavarian", "village pole", "may day", "festival", "folk"], {"accent": {blue}, "plant": {LEAF, LEAF_DARK}}, {"accent": "second"}, room=["garden"])


BUILDING_ALL = (shoe_bench, slipper_basket, letterboxes, letterbox_post, entry_panel, door_phone, front_door, security_door, stair_bin_store, pram_rack, cellar_cage, juliet_rail, iron_balcony, flower_balcony, spanish_gallery, maypole)


def building_items() -> list[Item]:
    return [make() for make in BUILDING_ALL]
