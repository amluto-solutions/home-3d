"""Generate the pack amluto.easter (#718): our own designs, a pack of its own that is not bundled.

    python tools/gen_easter.py

The table (laid for four, a centrepiece, hot cross buns, a simnel cake, egg cups, chocolate eggs in boxes, a large foil
egg), the living room and hall (a jug of daffodils, tulips, a blossom branch, a mantel garland, a bunny cushion, a giant
bunny, a dressed hall console), children (egg hunt baskets, chick toys, a bunny play tent, an egg painting table) and the
garden (an egg hunt signpost, wooden bunnies, a wheelbarrow of spring flowers, large eggs, a light-up bunny). Our own
designs; true UK sizes. The whole folder packs/amluto.easter is written again.
"""

from __future__ import annotations

import math

from gen_celebrations import PASTELS, TAU, CI, bar, ell_band, rect, shade
from pack_builder import PACKS, Item, write_pack

PACK = "amluto.easter"
DESCRIPTION = (
    "Easter for the home and garden: a laid table, a centrepiece, hot cross buns and a simnel cake; daffodils, tulips, "
    "blossom and a mantel garland; a giant bunny and a dressed console; egg hunt baskets, chicks, a play tent and an egg "
    "painting table; a signpost, wooden bunnies, a flower wheelbarrow, large eggs and a light-up bunny. Own designs."
)

WHITE, CREAM, CHINA = "#f4f4f2", "#f3eee4", "#fbfaf6"
YELLOW, ORANGE, PINK, ROSE = "#f7d23e", "#f29a2e", "#f2a7c0", "#e5708f"
STEM, LEAF, LEAF2, MOSS = "#5f9440", "#6fa64a", "#4f8a3c", "#8fb55a"
TWIG, WICKER, CHOC, CHOC2 = "#6e5640", "#b8894c", "#6a3f24", "#8a5432"
EYE = "#2a2522"
PLY, PLY2 = "#d9ad72", "#b98a55"

EGG = [[0, 0], [0.57, 0.05], [0.87, 0.17], [1, 0.38], [0.94, 0.6], [0.74, 0.8], [0.43, 0.94], [0, 1]]
NEST = [[0.75, 0], [1, 0.45], [0.94, 0.85], [0.8, 1], [0.66, 0.6], [0, 0.45]]
PLATE = [[0.6, 0], [1, 0.8], [1, 1], [0.9, 1], [0.62, 0.45], [0, 0.45]]
CUP = [[0.62, 0], [0.62, 0.1], [0.3, 0.3], [0.3, 0.45], [0.82, 0.68], [1, 1], [0.86, 1], [0, 0.72]]
STAND = [[0.62, 0], [0.55, 0.08], [0.16, 0.24], [0.14, 0.78], [0.3, 0.86], [1, 0.9], [1, 1], [0, 1]]
JUG = [[0.7, 0], [0.95, 0.18], [1, 0.42], [0.72, 0.68], [0.66, 0.82], [0.8, 1], [0.68, 1], [0, 0.85]]
DOME = [[1, 0], [0.96, 0.45], [0.74, 0.8], [0.4, 0.96], [0, 1]]
BUN = [[0.8, 0], [1, 0.3], [0.86, 0.68], [0.52, 0.92], [0, 1]]


def egg(it: CI, cx: float, cz: float, y: float, w: float, col: str, h: float | None = None, **kw) -> None:
    """An egg standing on its round end."""
    it.lathe(cx, cz, w, w, y, w * 1.32 if h is None else h, col, EGG, **kw)


def _radius(t: float) -> float:
    for (r0, h0), (r1, h1) in zip(EGG, EGG[1:]):
        if h0 <= t <= h1:
            return r0 + (r1 - r0) * (t - h0) / (h1 - h0)
    return 0.0


def striped_egg(it: CI, cx: float, cz: float, y: float, w: float, h: float, cuts: list[float], cols: list[str], **kw) -> None:
    """A painted egg in horizontal bands: `cuts` are the heights (0 to 1) where the colour changes."""
    edges = [0.0, *cuts, 1.0]
    for i, (t0, t1) in enumerate(zip(edges, edges[1:])):
        pts = [t0, *[hh for _, hh in EGG if t0 < hh < t1], t1]
        top = max(_radius(t) for t in pts)
        prof = [[round(_radius(t) / top, 4), round((t - t0) / (t1 - t0), 4)] for t in pts]
        it.lathe(cx, cz, w * top, w * top, y + t0 * h, (t1 - t0) * h, cols[i % len(cols)], prof, **kw)


def ellipse(cx: float, cy: float, rx: float, ry: float, tilt: float = 0.0, n: int = 14) -> list[tuple[float, float]]:
    """An ellipse outline, leaned `tilt` degrees to the right."""
    t = math.radians(tilt)
    out = []
    for i in range(n):
        a = TAU * i / n
        x, y = rx * math.cos(a), ry * math.sin(a)
        out.append((cx + x * math.cos(t) + y * math.sin(t), cy - x * math.sin(t) + y * math.cos(t)))
    return out


def rabbit(it: CI, cx: float, cz: float, y: float, s: float, col: str, belly: str = CHINA, inner: str = "#f2b8c6", **kw) -> None:
    """A sitting rabbit facing the front, about s metres tall to the ear tips."""
    def sp(x: float, z: float, w: float, d: float, yy: float, h: float, c: str) -> None:
        it.sphere(cx + x * s, cz + z * s, w * s, d * s, y + yy * s, h * s, c, **({} if c in (EYE, ROSE) else kw))

    sp(0, -0.06, 0.4, 0.42, 0.0, 0.44, col)
    sp(0, 0.085, 0.24, 0.17, 0.06, 0.3, belly)
    for k in (-1, 1):
        sp(k * 0.15, -0.09, 0.2, 0.33, 0.0, 0.26, shade(col, 0.95))
        sp(k * 0.13, 0.12, 0.13, 0.19, 0.0, 0.085, shade(col, 0.97))
        sp(k * 0.075, 0.13, 0.085, 0.1, 0.2, 0.17, shade(col, 0.97))
    sp(0, 0.04, 0.32, 0.29, 0.38, 0.28, col)
    sp(-0.04, 0.165, 0.11, 0.09, 0.44, 0.09, belly)
    sp(0.04, 0.165, 0.11, 0.09, 0.44, 0.09, belly)
    sp(0, 0.212, 0.045, 0.028, 0.505, 0.033, ROSE)
    for k in (-1, 1):
        sp(k * 0.085, 0.165, 0.042, 0.04, 0.55, 0.05, EYE)
        it.poly(ellipse(cx + k * 0.1 * s, y + 0.8 * s, 0.062 * s, 0.19 * s, k * 11), cz + 0.02 * s, 0.05 * s, col, **kw)
        it.poly(ellipse(cx + k * 0.103 * s, y + 0.81 * s, 0.03 * s, 0.14 * s, k * 11), cz + 0.048 * s, 0.012 * s, inner, **kw)
    sp(0, -0.27, 0.15, 0.13, 0.1, 0.15, belly)


def daffodil(it: CI, x: float, z: float, y: float, s: float) -> None:
    """A daffodil head facing the front: a yellow star of petals and an orange trumpet."""
    pts = []
    for i in range(12):
        r = s / 2 if i % 2 == 0 else s * 0.27
        a = TAU * i / 12 + TAU / 4
        pts.append((x + r * math.cos(a), y + r * math.sin(a)))
    it.poly(pts, z, s * 0.14, YELLOW)
    it.cyl(x, z + s * 0.2, s * 0.36, s * 0.3, y - s * 0.18, s * 0.36, ORANGE, axis="z")


def tulip(it: CI, x: float, z: float, y: float, s: float, col: str) -> None:
    it.lathe(x, z, s, s, y, s * 1.35, col, [[0, 0], [0.75, 0.12], [1, 0.45], [0.82, 0.86], [0.7, 1], [0.4, 0.72], [0, 0.7]])


def stem(it: CI, x0: float, z0: float, y0: float, x1: float, z1: float, y1: float, t: float = 0.007, col: str = STEM) -> None:
    it.loft(x0, z0, y0, x1, z1, y1, t, col)


def plate(it: CI, cx: float, cz: float, y: float, dia: float, col: str = CHINA) -> None:
    it.lathe(cx, cz, dia, dia, y, dia * 0.09, col, PLATE)


def egg_cup(it: CI, cx: float, cz: float, y: float, col: str, egg_col: str = "#e8c9a0") -> None:
    it.lathe(cx, cz, 0.05, 0.05, y, 0.06, col, CUP)
    egg(it, cx, cz, y + 0.038, 0.043, egg_col)


def basket(it: CI, cx: float, cz: float, y: float, w: float, h: float, col: str, eggs: int = 5, handle: float = 0.0) -> None:
    it.lathe(cx, cz, w, w, y, h, col, [[0.74, 0], [0.92, 0.4], [1, 1], [0.9, 1], [0.8, 0.55], [0, 0.55]])
    it.lathe(cx, cz, w * 0.99, w * 0.99, y + h * 0.5, h * 0.22, shade(col, 0.82), [[0.95, 0], [0.99, 1], [0.9, 1], [0.86, 0]])
    ew = w * 0.26
    for i in range(eggs):
        a = TAU * i / max(eggs - 1, 1) + 0.4
        r = 0 if i == eggs - 1 else w * 0.24
        egg(it, cx + r * math.cos(a), cz + r * math.sin(a), y + h * 0.52 + (ew * 0.4 if i == eggs - 1 else 0), ew, PASTELS[i % len(PASTELS)])
    if handle:
        it.poly(ell_band(cx, y + h * 0.95, w * 0.48, handle, w * 0.06, 0, 180, 10), cz, w * 0.07, shade(col, 0.9))


ITEMS: list[CI] = []


class EI(CI):
    """As CI, but a part that reaches a little past the given size makes the box grow to hold it (`Item.fit`)."""

    fit = True

    def p(self, shape: str, cx: float, cz: float, w: float, d: float, y: float, h: float, color: str, **kw) -> None:
        if "bind" in kw:
            self.slots.setdefault(kw["bind"]["slot"], "glow")
        Item.p(self, shape, cx, cz, w, d, y, h, color, **kw)


def keep(it: CI, tags: list[str], rooms: list[str], **kw) -> None:
    it.finish("easter", tags, rooms, **kw)
    ITEMS.append(it)


# ----------------------------------------------------------------------------- the table

DINING = ["dining", "kitchen", "conservatory", "living"]


def table_laid() -> None:
    it = EI("easter_table_laid", "Easter table, laid for four", (1.4, 0.85, 1.06), "table")
    for x in (-0.62, 0.62):
        for z in (-0.355, 0.355):
            it.box(x, z, 0.065, 0.065, 0, 0.72, "wood")
    for z in (-0.355, 0.355):
        it.box(0, z, 1.175, 0.025, 0.64, 0.08, "wood")
    it.box(0, 0, 1.4, 0.85, 0.72, 0.03, "wood")
    # a runner over the table, hanging at both ends
    it.box(0, 0, 1.4, 0.3, 0.75, 0.004, "#f6e58a", finish="fabric")
    for x in (-0.698, 0.698):
        it.box(x, 0, 0.004, 0.3, 0.55, 0.2, "#f6e58a", finish="fabric")
    cols = ["#b8dcf4", "#f7b2c4", "#c5e5a5", "#d9c2f0"]
    for i, (x, z) in enumerate([(-0.34, 0.265), (0.34, 0.265), (-0.34, -0.265), (0.34, -0.265)]):
        plate(it, x, z, 0.754, 0.25)
        it.cyl(x, z, 0.16, 0.16, 0.765, 0.004, cols[i])
        egg_cup(it, x, z, 0.769, cols[i])
        it.lathe(x + 0.18, z * 0.66, 0.065, 0.065, 0.754, 0.11, "glass", [[0.5, 0], [0.55, 0.05], [0.12, 0.1], [0.12, 0.45], [0.75, 0.6], [1, 1], [0, 1]])
    # the middle: a jug of daffodils between two nests of eggs
    it.lathe(0, 0, 0.12, 0.12, 0.754, 0.14, "#9fc7e8", JUG)
    for dx, dz, h in [(-0.07, 0.01, 0.98), (0.0, 0.04, 1.02), (0.07, 0.0, 0.97), (-0.02, -0.03, 1.025), (0.035, -0.02, 0.99)]:
        stem(it, dx * 0.2, dz * 0.2, 0.86, dx, dz, h)
        daffodil(it, dx, dz + 0.006, h, 0.068)
    for x in (-0.25, 0.25):
        it.lathe(x, 0, 0.17, 0.17, 0.754, 0.045, "#a57f52", NEST)
        for j in range(3):
            a = TAU * j / 3 + 0.5
            egg(it, x + 0.035 * math.cos(a), 0.035 * math.sin(a), 0.77, 0.043, PASTELS[(j + (x > 0) * 3) % 6])
    keep(it, ["easter table", "easter lunch", "table setting", "place setting", "easter dinner", "tablescape", "spring"], DINING, symbol="rect")


def centrepiece() -> None:
    it = EI("easter_centrepiece", "Easter table centrepiece, nest of eggs", (0.42, 0.42, 0.2), "deco")
    it.cyl(0, 0, 0.34, 0.34, 0, 0.016, "wood")
    for i in range(16):
        a = TAU * i / 16
        it.sphere(0.135 * math.cos(a), 0.135 * math.sin(a), 0.085, 0.085, 0.008, 0.065, ["#8a6a4a", "#76583b", "#9b7b58"][i % 3])
    it.lathe(0, 0, 0.25, 0.25, 0.012, 0.055, MOSS, DOME)
    for i, (x, z, w) in enumerate([(-0.055, 0.03, 0.07), (0.05, 0.045, 0.066), (0.005, -0.05, 0.072), (0.06, -0.025, 0.058), (-0.06, -0.035, 0.056)]):
        striped_egg(it, x, z, 0.052, w, w * 1.32, [0.34, 0.54], [PASTELS[i], CHINA, PASTELS[i]])
    for i in range(6):
        a = TAU * i / 6 + 0.25
        x, z = 0.14 * math.cos(a), 0.14 * math.sin(a)
        if i % 2:
            daffodil(it, x, z + 0.015, 0.09, 0.07)
        else:
            tulip(it, x, z, 0.055, 0.042, [PINK, "#d9c2f0", CHINA][i // 2])
    keep(it, ["centrepiece", "centerpiece", "egg nest", "table decoration", "painted eggs", "spring"], DINING + ["hall"], mount="surface",
         symbol="circle")


def buns() -> None:
    it = EI("hot_cross_buns", "Hot cross buns on a plate", (0.34, 0.34, 0.14), "deco")
    it.lathe(0, 0, 0.34, 0.34, 0, 0.022, "#dbe9f4", PLATE)
    crust = "#b9702c"
    cross = "#f6e3b4"

    def bun(x: float, z: float, y: float, turn: float) -> None:
        it.lathe(x, z, 0.095, 0.095, y, 0.058, crust, BUN)
        # the cross: two thin arches over the top
        it.poly(ell_band(x, y + 0.012, 0.046, 0.05, 0.007, 14, 166, 8), z, 0.012, cross)
        it.poly(ell_band(z, y + 0.012, 0.046, 0.05, 0.007, 14, 166, 8), x, 0.012, cross, axis="x")

    for i in range(5):
        a = TAU * i / 5 + 0.3
        bun(0.096 * math.cos(a), 0.096 * math.sin(a), 0.01, a)
    bun(0.0, 0.0, 0.055, 0)
    keep(it, ["hot cross buns", "buns", "bakery", "good friday", "plate of buns", "food", "sweet bread"], ["kitchen", "dining", "pantry"],
         mount="surface", symbol="circle")


def simnel() -> None:
    it = EI("simnel_cake", "Simnel cake on a stand", (0.32, 0.32, 0.22), "deco")
    it.lathe(0, 0, 0.32, 0.32, 0, 0.08, CHINA, STAND)
    it.cyl(0, 0, 0.23, 0.23, 0.08, 0.085, "#c58a42")
    it.cyl(0, 0, 0.233, 0.233, 0.113, 0.014, "#ecc766")
    it.cyl(0, 0, 0.238, 0.238, 0.165, 0.012, "#f1cf6e")
    for i in range(11):
        a = TAU * i / 11
        it.sphere(0.092 * math.cos(a), 0.092 * math.sin(a), 0.033, 0.033, 0.172, 0.032, "#e2ae45")
    for i in range(3):
        a = TAU * i / 3 + 0.5
        egg(it, 0.028 * math.cos(a), 0.028 * math.sin(a), 0.176, 0.027, PASTELS[i])
    it.lathe(0, 0, 0.242, 0.242, 0.092, 0.022, "#f4d44a", [[0.965, 0], [1, 0], [1, 1], [0.965, 1]])
    keep(it, ["simnel cake", "easter cake", "marzipan", "cake stand", "fruit cake", "food"], ["kitchen", "dining", "pantry"], mount="surface",
         symbol="circle")


def egg_cups() -> None:
    it = EI("egg_cups_tray", "Egg cups with boiled eggs on a tray", (0.36, 0.24, 0.12), "tray")
    it.rbox(0, 0, 0.36, 0.24, 0, 0.018, PLY, 0.3, finish="wood")
    for x in (-0.176, 0.176):
        it.box(x, 0, 0.008, 0.11, 0.012, 0.022, PLY2, finish="wood")
    cols = ["#f7d23e", "#8cc4ea", "#f49ab4", "#9fd07a"]
    for i, (x, z) in enumerate([(-0.095, 0.052), (0.02, 0.052), (-0.04, -0.052), (0.085, -0.052)]):
        egg_cup(it, x, z, 0.018, cols[i], "#e3bd8f" if i % 2 else "#f0dcc0")
    plate(it, 0.11, 0.05, 0.018, 0.1)
    for k in range(3):
        it.box(0.11, 0.028 + 0.022 * k, 0.07, 0.015, 0.025, 0.012, "#d99a45", top="#f1c77a")
    keep(it, ["egg cups", "boiled eggs", "dippy eggs", "soldiers", "breakfast tray", "eggs"], ["kitchen", "dining"], mount="surface")


def boxed_eggs() -> None:
    it = EI("chocolate_eggs_boxed", "Chocolate Easter eggs in boxes", (0.52, 0.16, 0.34), "deco")

    def pack_of(x: float, z: float, w: float, h: float, col: str, foil: str | None) -> None:
        d = 0.11
        # an open-fronted carton: back card, base, sides and a header over the window
        it.box(x, z - d / 2 + 0.006, w, 0.012, 0, h, col)
        it.box(x, z, w, d, 0, h * 0.17, col)
        for k in (-1, 1):
            it.box(x + k * (w / 2 - 0.009), z, 0.018, d, h * 0.17, h * 0.69, col)
        it.box(x, z, w, d, h * 0.84, h * 0.16, col)
        it.box(x, z + d / 2 + 0.001, w * 0.62, 0.002, h * 0.055, h * 0.07, CHINA)
        it.box(x, z + d / 2 + 0.001, w * 0.7, 0.002, h * 0.885, h * 0.07, "#f4d44a")
        ew = min(w * 0.68, 0.11)
        egg(it, x, z + 0.008, h * 0.17, ew, CHOC if foil is None else foil, h=h * 0.65)
        if foil is None:
            it.lathe(x, z + 0.008, ew * 1.02, ew * 1.02, h * 0.42, h * 0.06, "#f4d44a", [[0.99, 0], [1, 0.5], [0.99, 1]])

    pack_of(-0.175, -0.01, 0.16, 0.27, "#6c3fa0", None)
    pack_of(0.0, 0.008, 0.17, 0.34, "#c9303f", "#d8ac3c")
    pack_of(0.18, -0.008, 0.15, 0.25, "#2d8a9a", None)
    keep(it, ["chocolate egg", "chocolate eggs", "easter egg", "boxed egg", "gift", "sweets", "candy"], ["kitchen", "dining", "living", "kids", "pantry"],
         mount="surface")


def foil_egg() -> None:
    it = EI("easter_egg_foil_large", "Large foil-wrapped Easter egg", (0.26, 0.26, 0.38), "deco")
    it.lathe(0, 0, 0.17, 0.17, 0, 0.035, CHINA, [[0.85, 0], [1, 0.4], [0.8, 1], [0, 0.6]])
    striped_egg(it, 0, 0, 0.018, 0.23, 0.31, [0.3, 0.36, 0.55, 0.61], ["#7b4fb8", "#e2b94a", "#c6397a", "#e2b94a", "#7b4fb8"])
    # the gathered foil and a bow on top
    it.lathe(0, 0, 0.07, 0.07, 0.315, 0.035, "#e2b94a", [[0.5, 0], [0.3, 0.4], [1, 1], [0, 0.7]])
    for k in (-1, 1):
        it.poly(ellipse(k * 0.05, 0.342, 0.052, 0.024, -k * 22), 0.004, 0.035, "#f2d36b")
        it.poly(bar(k * 0.012, 0.33, k * 0.075, 0.265, 0.018), 0.1, 0.006, "#f2d36b")
    it.sphere(0, 0.004, 0.035, 0.045, 0.325, 0.035, "#e2b94a")
    keep(it, ["foil egg", "chocolate egg", "giant egg", "easter egg", "gift", "sweets", "candy"], ["living", "dining", "kitchen", "kids", "hall"],
         mount="surface", symbol="circle")


# ----------------------------------------------------------------------------- living room and hall

LIVING = ["living", "dining", "hall", "kitchen", "conservatory"]


def daffodil_jug() -> None:
    it = EI("daffodil_jug", "Jug of daffodils", (0.36, 0.28, 0.46), "vase")
    it.lathe(0, 0, 0.17, 0.17, 0, 0.21, "#eef0ea", JUG)
    it.lathe(0, 0, 0.172, 0.172, 0.06, 0.028, "#3f6fb5", [[0.985, 0], [1, 1]])
    it.poly(ell_band(-0.07, 0.115, 0.07, 0.07, 0.018, 90, 270, 8), 0, 0.026, "#eef0ea")
    heads = [(-0.13, 0.02, 0.34), (-0.075, 0.07, 0.3), (-0.06, -0.04, 0.4), (0.0, 0.03, 0.425), (0.065, -0.05, 0.39), (0.075, 0.06, 0.33),
             (0.13, 0.0, 0.31), (0.01, 0.095, 0.27), (0.02, -0.08, 0.34)]
    for x, z, y in heads:
        stem(it, x * 0.2, z * 0.2, 0.15, x, z - 0.012, y)
        daffodil(it, x, z, y, 0.088)
    for x, z, y in [(-0.11, -0.05, 0.35), (0.11, 0.05, 0.39), (0.04, -0.09, 0.42), (-0.03, 0.09, 0.36)]:
        it.loft(x * 0.15, z * 0.15, 0.16, x, z, y, 0.016, LEAF, t1=0.003)
    keep(it, ["daffodils", "narcissus", "jug of flowers", "pitcher", "spring flowers", "yellow flowers"], LIVING, mount="surface", symbol="circle")


def tulips() -> None:
    it = EI("tulip_vase_spring", "Vase of spring tulips", (0.4, 0.4, 0.48), "vase")
    it.lathe(0, 0, 0.15, 0.15, 0, 0.22, "glass", [[0.66, 0], [0.74, 0.06], [0.66, 0.45], [1, 1], [0, 1]])
    cols = [PINK, "#e2455f", "#f7d23e", "#d9a2e0", CHINA]
    heads = [(0, 0, 0.405)] + [(0.085 * math.cos(TAU * i / 6), 0.085 * math.sin(TAU * i / 6), 0.355) for i in range(6)]
    heads += [(0.15 * math.cos(TAU * i / 7 + 0.3), 0.15 * math.sin(TAU * i / 7 + 0.3), 0.275 + 0.015 * (i % 2)) for i in range(7)]
    for i, (x, z, y) in enumerate(heads):
        stem(it, x * 0.12, z * 0.12, 0.02, x, z, y + 0.008)
        tulip(it, x, z, y, 0.052, cols[(i * 2) % 5])
    for i in range(6):
        a = TAU * i / 6 + 0.5
        it.loft(0.02 * math.cos(a), 0.02 * math.sin(a), 0.19, 0.165 * math.cos(a), 0.165 * math.sin(a), 0.3, 0.026, LEAF2, t1=0.004)
    keep(it, ["tulips", "tulip vase", "bouquet", "cut flowers", "spring flowers", "flower display"], LIVING + ["bedroom"], mount="surface",
         symbol="circle")


def blossom_branches() -> None:
    it = EI("blossom_branches_floor_vase", "Blossom branches in a floor vase", (0.8, 0.5, 1.55), "vase")
    it.lathe(0, 0, 0.26, 0.26, 0, 0.55, "pot", [[0.6, 0], [0.82, 0.1], [1, 0.45], [0.82, 0.74], [0.52, 0.88], [0.62, 1], [0, 1]])
    pink = ["#f7b2c4", "#fbd3de", CHINA]
    branches = [
        [(0, 0, 0.45), (-0.1, 0.02, 0.9), (-0.27, 0.05, 1.18), (-0.36, 0.06, 1.34)],
        [(0, 0, 0.45), (0.03, -0.02, 0.95), (-0.02, -0.04, 1.28), (0.06, -0.06, 1.5)],
        [(0, 0, 0.45), (0.12, 0.03, 0.85), (0.22, 0.06, 1.12), (0.35, 0.05, 1.27)],
        [(0, 0, 0.45), (-0.02, 0.08, 0.8), (-0.11, 0.17, 1.02), (-0.13, 0.2, 1.17)],
        [(0, 0, 0.45), (0.05, -0.1, 0.82), (0.17, -0.17, 1.05), (0.2, -0.19, 1.24)],
    ]
    n = 0
    for b in branches:
        for k, (p, q) in enumerate(zip(b, b[1:])):
            stem(it, p[0], p[1], p[2], q[0], q[1], q[2], 0.02 - 0.005 * k, TWIG)
            if k == 0:
                continue
            for t in (0.35, 0.72, 1.0):
                x, z, y = (p[i] + (q[i] - p[i]) * t for i in range(3))
                if len(it.parts) < 52:
                    it.sphere(x + 0.018 * (-1) ** n, z + 0.012, 0.062, 0.05, y - 0.022, 0.052, pink[n % 3])
                    n += 1
    for i, (j, k, t) in enumerate([(0, 1, 0.55), (2, 1, 0.6), (3, 2, 0.4), (1, 1, 0.55), (4, 1, 0.5)]):
        x, z, y = (branches[j][k][m] + (branches[j][k + 1][m] - branches[j][k][m]) * t for m in range(3))
        it.box(x, z, 0.004, 0.004, y - 0.085, 0.085, CHINA)
        egg(it, x, z, y - 0.152, 0.055, ["#8cc4ea", "#f4d44a", "#9fd07a", "#c39bd3", "#f49a6a"][i])
    keep(it, ["blossom", "cherry blossom", "branches", "floor vase", "easter tree", "hanging eggs", "spring"], ["living", "hall", "dining", "landing"],
         symbol="circle")


def mantel_garland() -> None:
    it = EI("easter_mantel_garland", "Easter mantel garland with eggs, 1.5 m", (1.5, 0.17, 0.17), "deco")
    # a twisted vine along the shelf with pointed leaves standing and reaching out from it
    it.cyl(0, 0, 1.36, 0.03, 0.002, 0.03, TWIG, axis="x")
    for i in range(11):
        x = -0.65 + 1.3 * i / 10
        for k, (lean, col) in enumerate([(-1, LEAF), (1, LEAF2)]):
            # an upright pointed leaf, leaning to one side
            tx, ty = x + lean * 0.07, 0.1 + 0.014 * ((i + k) % 2)
            mx, my = (x + tx) / 2, (0.012 + ty) / 2
            nx, ny = (ty - 0.012) * 0.34, -(tx - x) * 0.34
            it.poly([(x, 0.012), (mx + nx, my + ny), (tx, ty), (mx - nx, my - ny)], -0.022 + 0.018 * k, 0.008, col)
        # and one lying towards the front or the back
        k = 1 if i % 2 else -1
        it.poly([(x, 0), (x - 0.045, k * 0.045), (x + 0.01, k * 0.085), (x + 0.045, k * 0.04)], 0.014, 0.012, MOSS, axis="y")
    for i in range(8):
        it.sphere(-0.62 + 1.24 * i / 7, 0.004, 0.14, 0.09, 0.004, 0.062, [LEAF, LEAF2][i % 2])
    for i in range(7):
        x = -0.6 + 1.2 * i / 6
        egg(it, x, 0.024, 0.038, 0.078, PASTELS[i % 6])
    for i in range(6):
        x = -0.5 + 1.0 * i / 5
        daffodil(it, x, 0.04, 0.09 + 0.012 * (i % 2), 0.088) if i % 2 == 0 else tulip(it, x, -0.012, 0.06, 0.05, [CHINA, PINK, "#d9c2f0"][i // 2])
    keep(it, ["garland", "mantel", "mantelpiece", "fireplace", "shelf decoration", "eggs", "spring"], ["living", "dining", "hall"],
         mount="surface")


def bunny_cushion() -> None:
    it = EI("bunny_cushion", "Bunny cushion", (0.45, 0.16, 0.45), "cushion")
    it.rbox(0, -0.01, 0.45, 0.13, 0, 0.45, "#a9d6c4", 0.45, finish="cushion")
    z, d = 0.058, 0.012
    for k in (-1, 1):
        it.poly(ellipse(k * 0.05, 0.31, 0.036, 0.095, k * 14), z, d, CHINA)
        it.poly(ellipse(k * 0.052, 0.315, 0.017, 0.067, k * 14), z + 0.008, 0.006, PINK)
    it.poly(ellipse(0, 0.175, 0.115, 0.095, n=20), z + 0.004, 0.016, CHINA)
    for k in (-1, 1):
        it.sphere(k * 0.045, 0.073, 0.022, 0.01, 0.185, 0.026, EYE)
        it.sphere(k * 0.072, 0.072, 0.034, 0.006, 0.142, 0.024, "#f7c6d4")
        for dy in (0.0, 0.022):
            it.poly(bar(k * 0.035, 0.145, k * 0.1, 0.13 + dy, 0.004), z + 0.014, 0.003, "#8a8078")
    it.sphere(0, 0.075, 0.028, 0.012, 0.145, 0.02, ROSE)
    keep(it, ["cushion", "pillow", "throw pillow", "rabbit cushion", "scatter cushion", "kids"], ["living", "bedroom", "kids", "nursery"],
         mount="surface", role_names={"cushion": "cushion"})


def giant_bunny() -> None:
    it = EI("easter_bunny_giant", "Giant Easter bunny", (0.56, 0.62, 1.15), "deco")
    rabbit(it, 0, 0, 0, 1.15, "#cdb49a", "#f6efe4")
    # a bow tie
    for k in (-1, 1):
        it.poly([(k * 0.015, 0.425), (k * 0.11, 0.47), (k * 0.11, 0.375)], 0.2, 0.03, "#6fb4e0")
    it.sphere(0, 0.205, 0.045, 0.04, 0.4, 0.045, "#4a94c8")
    keep(it, ["giant bunny", "rabbit", "bunny figure", "easter bunny", "life size", "statue", "porch decoration"], ["living", "hall", "porch", "kids", "garden"],
         symbol="circle")


def console() -> None:
    it = EI("easter_console_table", "Hall console table dressed for Easter", (1.1, 0.34, 1.3), "table")
    for x in (-0.515, 0.515):
        for z in (-0.135, 0.135):
            it.box(x, z, 0.045, 0.045, 0, 0.76, "wood")
    it.box(0, 0, 1.1, 0.34, 0.76, 0.03, "wood")
    it.box(0, 0, 0.985, 0.29, 0.64, 0.12, "wood")
    for x in (-0.245, 0.245):
        it.box(x, 0.148, 0.44, 0.006, 0.655, 0.09, "front")
        it.sphere(x, 0.158, 0.028, 0.02, 0.687, 0.028, "metal")
    it.box(0, 0, 0.985, 0.27, 0.16, 0.022, "wood")
    basket(it, -0.22, 0, 0.182, 0.24, 0.13, WICKER, 5)
    for x, z, h, c in [(0.22, 0.0, 0.17, "#f4d44a"), (0.33, 0.06, 0.12, "#8cc4ea")]:
        egg(it, x, z, 0.182, h * 0.72, c, h=h)
    # tulips in a jug, a rabbit and a bowl of eggs on top
    it.lathe(-0.36, -0.02, 0.14, 0.14, 0.79, 0.2, "#9fc7e8", JUG)
    for i, (dx, dz, y) in enumerate([(-0.1, 0.0, 1.12), (-0.045, 0.06, 1.17), (0.0, -0.05, 1.23), (0.055, 0.03, 1.19), (0.1, -0.02, 1.11), (-0.06, -0.06, 1.16)]):
        stem(it, -0.36 + dx * 0.2, -0.02 + dz * 0.2, 0.93, -0.36 + dx, -0.02 + dz, y)
        tulip(it, -0.36 + dx, -0.02 + dz, y - 0.008, 0.052, [PINK, "#f7d23e", CHINA][i % 3])
    rabbit(it, 0.06, -0.01, 0.79, 0.34, CREAM)
    it.lathe(0.35, 0.0, 0.24, 0.24, 0.79, 0.065, CHINA, [[0.5, 0], [1, 1], [0.92, 1], [0.45, 0.25], [0, 0.25]])
    for i, (x, z) in enumerate([(0.31, -0.02), (0.38, -0.035), (0.37, 0.045), (0.31, 0.045)]):
        egg(it, x, z, 0.808, 0.055, PASTELS[i])
    keep(it, ["console table", "hall table", "sideboard", "entryway table", "easter display", "spring display"], ["hall", "porch", "living", "dining", "landing"],
         symbol="rect")


# ----------------------------------------------------------------------------- children

KIDS = ["kids", "playroom", "living", "garden", "hall"]


def hunt_baskets() -> None:
    it = EI("egg_hunt_baskets", "Egg hunt baskets", (0.66, 0.42, 0.34), "kids")
    basket(it, -0.19, -0.03, 0, 0.26, 0.17, WICKER, 6, handle=0.15)
    basket(it, 0.1, 0.06, 0, 0.22, 0.14, "#f49ab4", 5, handle=0.12)
    basket(it, 0.21, -0.11, 0, 0.19, 0.13, "#8cc4ea", 4, handle=0.11)
    for i, (x, z) in enumerate([(-0.07, 0.15), (0.27, 0.11), (-0.28, 0.13)]):
        egg(it, x, z, 0, 0.055, ["#f4d44a", "#9fd07a", "#c39bd3"][i])
    keep(it, ["egg hunt", "easter basket", "buckets", "children", "collect eggs", "egg basket"], KIDS)


def chick(it: CI, cx: float, cz: float, y: float, s: float, col: str) -> None:
    it.sphere(cx, cz, s * 0.82, s * 0.82, y, s * 0.62, col)
    it.sphere(cx, cz + s * 0.12, s * 0.56, s * 0.56, y + s * 0.46, s * 0.52, col)
    it.lathe(cx, cz + s * 0.44, s * 0.17, s * 0.17, y + s * 0.6, s * 0.13, ORANGE, [[0.4, 0], [1, 0.5], [0, 1]])
    for k in (-1, 1):
        it.sphere(cx + k * s * 0.13, cz + s * 0.36, s * 0.085, s * 0.07, y + s * 0.72, s * 0.09, EYE)
        it.sphere(cx + k * s * 0.39, cz - s * 0.04, s * 0.2, s * 0.5, y + s * 0.14, s * 0.3, shade(col, 0.93))


def chicks() -> None:
    it = EI("chick_toys", "Chick soft toys", (0.56, 0.3, 0.27), "kids")
    chick(it, -0.15, 0.0, 0, 0.26, "#fbdc52")
    chick(it, 0.06, 0.05, 0, 0.17, "#fde88a")
    # a little one in the bottom half of its shell
    jag = "#f6efe2"
    it.lathe(0.2, -0.02, 0.13, 0.13, 0, 0.065, jag, [[0.45, 0], [0.85, 0.3], [1, 1], [0.9, 1], [0.7, 0.45], [0, 0.45]])
    for i in range(8):
        a = TAU * i / 8
        x, z = 0.2 + 0.06 * math.cos(a), -0.02 + 0.06 * math.sin(a)
        it.lathe(x, z, 0.022, 0.022, 0.062, 0.022, jag, [[1, 0], [0, 1]])
    chick(it, 0.2, -0.02, 0.028, 0.11, "#fbdc52")
    keep(it, ["chicks", "soft toy", "plush", "cuddly toy", "stuffed animal", "chick", "hatching"], ["kids", "playroom", "nursery", "bedroom", "living"],
         mount="surface")


def play_tent() -> None:
    it = EI("bunny_play_tent", "Bunny play tent", (1.1, 1.1, 1.45), "kids")
    body, trim = "#f7d9e2", CHINA
    it.cyl(0, 0, 1.08, 1.08, 0, 0.025, "#b8dcf4", finish="accent")
    # a dome of fabric
    it.lathe(0, 0, 1.04, 1.04, 0.025, 0.98, body, [[0.98, 0], [1, 0.22], [0.92, 0.5], [0.72, 0.76], [0.42, 0.93], [0, 1]], finish="fabric")
    # the doorway with its trim, on the front
    door = [(-0.24, 0.025), (0.24, 0.025), (0.24, 0.36), (0.2, 0.47), (0.11, 0.545), (0.0, 0.57), (-0.11, 0.545), (-0.2, 0.47), (-0.24, 0.36)]
    it.poly([(x * 1.16, 0.025 + (y - 0.025) * 1.08) for x, y in door], 0.49, 0.06, trim)
    it.poly(door, 0.505, 0.055, "#6b5566")
    # the face above it, each feature set into the dome where it is
    def front(x: float, y: float) -> float:
        pts = [(0.98, 0), (1, 0.22), (0.92, 0.5), (0.72, 0.76), (0.42, 0.93), (0, 1)]
        t = (y - 0.025) / 0.98
        r = next(r0 + (r1 - r0) * (t - h0) / (h1 - h0) for (r0, h0), (r1, h1) in zip(pts, pts[1:]) if h0 <= t <= h1)
        return math.sqrt(max((r * 0.52) ** 2 - x * x, 0)) * 0.985

    for k in (-1, 1):
        it.sphere(k * 0.15, front(0.15, 0.72), 0.075, 0.06, 0.672, 0.095, EYE)
        it.sphere(k * 0.24, front(0.24, 0.63) - 0.008, 0.11, 0.06, 0.59, 0.08, "#f49ab4")
    it.sphere(0, front(0, 0.66) + 0.008, 0.085, 0.06, 0.63, 0.055, ROSE)
    for k in (-1, 1):
        for y1 in (0.635, 0.69):
            y0, y2 = sorted((0.65, y1))
            x0, x2 = (0.08, 0.29) if y1 > 0.65 else (0.29, 0.08)
            stem(it, k * x0, front(x0, y0) + 0.012, y0, k * x2, front(x2, y2) + 0.012, y2, 0.009, "#8a7078")
    # the ears
    for k in (-1, 1):
        it.poly(ellipse(k * 0.19, 1.17, 0.105, 0.27, k * 13, 18), 0, 0.08, body, finish="fabric")
        it.poly(ellipse(k * 0.195, 1.185, 0.052, 0.2, k * 13, 18), 0.046, 0.014, "#f49ab4")
    keep(it, ["play tent", "bunny tent", "playhouse", "den", "rabbit", "children", "teepee"], ["kids", "playroom", "nursery", "bedroom", "living", "garden"],
         symbol="circle", role_names={"fabric": "fabric", "accent": "base"})


def craft_table() -> None:
    it = EI("easter_craft_table", "Children's egg painting table with stools", (1.14, 0.62, 0.66), "kids")
    for x in (-0.36, 0.36):
        for z in (-0.24, 0.24):
            it.box(x, z, 0.045, 0.045, 0, 0.48, "wood")
    it.rbox(0, 0, 0.8, 0.56, 0.48, 0.035, "#f6e58a", 0.3, finish="accent")
    for x, c in [(-0.47, "#8cc4ea"), (0.47, "#f49ab4")]:
        it.cyl(x, 0.02, 0.2, 0.2, 0.27, 0.035, c)
        for dx, dz in [(-0.055, -0.055), (0.055, -0.055), (-0.055, 0.055), (0.055, 0.055)]:
            it.box(x + dx, 0.02 + dz, 0.028, 0.028, 0, 0.27, "wood")
    top = 0.515
    it.box(-0.08, 0.02, 0.34, 0.26, top, 0.003, CHINA)
    # an egg box with painted eggs
    it.box(0.2, -0.13, 0.26, 0.11, top, 0.03, "#b9ab95")
    for i in range(4):
        egg(it, 0.11 + 0.06 * i, -0.13, top + 0.016, 0.045, ["#e2455f", "#f4d44a", "#3f9fd8", "#62b356"][i])
    striped_egg(it, -0.12, 0.04, top + 0.022, 0.06, 0.08, [0.35, 0.6], ["#3f9fd8", CHINA, "#e2455f"])
    it.lathe(-0.12, 0.04, 0.052, 0.052, top, 0.032, CHINA, CUP)
    egg(it, 0.02, 0.09, top, 0.048, CHINA)
    # paint pots, a water jar with brushes and two brushes on the table
    for i, c in enumerate(["#e2455f", "#f29a2e", "#f4d44a", "#62b356", "#3f9fd8", "#9a62c4"]):
        x, z = 0.17 + 0.075 * (i % 3), 0.06 + 0.075 * (i // 3)
        it.cyl(x, z, 0.055, 0.055, top, 0.035, CHINA)
        it.cyl(x, z, 0.044, 0.044, top + 0.033, 0.006, c)
    it.lathe(-0.31, -0.14, 0.085, 0.085, top, 0.1, "glass", [[0.9, 0], [1, 1], [0, 1]])
    for dx, c in [(-0.025, "#e2455f"), (0.012, "#3f9fd8"), (0.035, "#62b356")]:
        stem(it, -0.31, -0.14, top + 0.01, -0.31 + dx, -0.14, top + 0.14, 0.009, c)
    it.cyl(-0.29, 0.13, 0.012, 0.16, top, 0.012, "wood", axis="z")
    it.cyl(-0.29, 0.2, 0.016, 0.03, top, 0.016, "#3f9fd8", axis="z")
    keep(it, ["craft table", "egg painting", "egg decorating", "kids table", "paint", "stools", "activity table"], ["kids", "playroom", "kitchen", "dining"],
         symbol="rect", role_names={"accent": "top"})


# ----------------------------------------------------------------------------- the garden

GARDEN = ["garden", "terrace", "porch", "balcony", "conservatory"]


def tufts(it: EI, spots: list[tuple[float, float]], w: float = 0.12) -> None:
    """Clumps of grass: a row of blades each."""
    blades = [(-0.5, 0.0), (-0.48, 0.42), (-0.28, 0.2), (-0.2, 0.66), (-0.03, 0.24), (0.07, 0.72), (0.18, 0.22), (0.36, 0.56), (0.33, 0.2),
              (0.5, 0.34), (0.42, 0.0)]
    for i, (x, z) in enumerate(spots):
        it.poly([(x + a * w, c * w * 0.8) for a, c in blades], z, w * 0.3, [LEAF, LEAF2, MOSS][i % 3])


def signpost() -> None:
    it = EI("egg_hunt_signpost", "Egg hunt signpost", (0.8, 0.44, 1.2), "outdoor")
    it.box(0, -0.03, 0.07, 0.07, 0, 1.14, PLY2, finish="wood")
    it.lathe(0, -0.03, 0.1, 0.1, 1.14, 0.06, PLY2, [[0.7, 0], [1, 0.3], [0, 1]], finish="wood")
    for y, k, col, x in [(0.93, 1, "#f4d44a", 0.05), (0.73, -1, "#f49ab4", -0.05), (0.53, 1, "#8cc4ea", 0.04)]:
        pts = [(x - k * 0.24, y), (x + k * 0.2, y), (x + k * 0.33, y + 0.08), (x + k * 0.2, y + 0.16), (x - k * 0.24, y + 0.16)]
        it.poly(pts, 0.022, 0.035, col)
        # an egg and two lines of "writing" on each arrow
        it.poly(ellipse(x - k * 0.17, y + 0.08, 0.035, 0.048), 0.044, 0.008, CHINA)
        for dy, ln in [(0.1, 0.22), (0.05, 0.16)]:
            it.box(x + k * (ln / 2 - 0.09), 0.043, ln, 0.006, y + dy - 0.01, 0.02, "#5a4a3c")
    tufts(it, [(-0.09, 0.02), (0.09, -0.05), (0.0, -0.13), (-0.12, -0.1)], 0.17)
    for i, (x, z, w) in enumerate([(-0.19, 0.11, 0.11), (0.14, 0.12, 0.13), (0.27, 0.02, 0.085), (-0.02, 0.15, 0.08)]):
        striped_egg(it, x, z, 0, w, w * 1.3, [0.36, 0.56], [["#e2455f", "#3f9fd8", "#9a62c4", "#62b356"][i], CHINA, ["#f29a2e", "#f4d44a", "#f49ab4", "#f4d44a"][i]])
    keep(it, ["egg hunt", "signpost", "sign", "arrow sign", "easter garden", "lawn decoration", "yard"], GARDEN + ["kids"], symbol="rect")


def wooden_bunnies() -> None:
    it = EI("garden_bunny_silhouettes", "Wooden bunny silhouettes", (1.0, 0.24, 0.85), "outdoor")

    def bunny_board(cx: float, s: float, face: int, cz: float) -> None:
        def ell(x: float, y: float, rx: float, ry: float, tilt: float, dz: float = 0.0, col: str = PLY, n: int = 18) -> None:
            it.poly(ellipse(cx + face * x * s, y * s, rx * s, ry * s, face * tilt, n), cz + dz, 0.024, col, finish="wood")

        ell(-0.04, 0.22, 0.2, 0.2, 0)
        ell(0.07, 0.3, 0.13, 0.21, 25, 0.001)
        ell(0.12, 0.54, 0.13, 0.12, 0, 0.002)
        ell(0.07, 0.72, 0.042, 0.135, -8, 0.0)
        ell(0.175, 0.71, 0.038, 0.125, 18, 0.001)
        it.box(cx + face * 0.12 * s, cz, 0.06 * s, 0.026, 0, 0.14 * s, PLY, finish="wood")
        it.sphere(cx - face * 0.23 * s, cz, 0.13 * s, 0.05, 0.2 * s, 0.13 * s, CHINA)
        it.sphere(cx + face * 0.16 * s, cz + 0.016, 0.026 * s, 0.01, 0.55 * s, 0.03 * s, EYE)
        it.box(cx, cz, 0.36 * s, 0.09, 0, 0.035, PLY2, finish="wood")
        # a painted ribbon round the neck
        it.poly(bar(cx + face * 0.015 * s, 0.47 * s, cx + face * 0.17 * s, 0.415 * s, 0.035 * s), cz + 0.018, 0.008, PINK if face > 0 else "#8cc4ea")

    bunny_board(-0.2, 1.0, 1, -0.02)
    bunny_board(0.27, 0.68, -1, 0.04)
    tufts(it, [(-0.42, 0.05), (-0.08, 0.05), (0.03, -0.02), (0.43, -0.02)], 0.13)
    keep(it, ["bunny silhouettes", "rabbit", "wooden bunny", "garden ornament", "lawn decoration", "yard", "cut-out"], GARDEN,
         symbol="rect")


def wheelbarrow() -> None:
    it = EI("spring_flower_wheelbarrow", "Wheelbarrow of spring flowers", (1.35, 0.66, 0.85), "outdoor")
    tray, rim = "#4f8f62", "#3f7850"
    # the wheel at the left end, the handles and legs at the right
    it.cyl(-0.47, 0, 0.3, 0.09, 0, 0.3, "#2c2f33", axis="z")
    it.cyl(-0.47, 0, 0.15, 0.1, 0.075, 0.15, "#b9bdc2", axis="z")
    for z in (-0.2, 0.2):
        stem(it, -0.47, z * 0.35, 0.14, -0.22, z, 0.28, 0.03, "#2b2b2b")
        it.box(0.23, z, 0.035, 0.035, 0, 0.27, "#2b2b2b")
        it.box(0.02, z, 0.52, 0.03, 0.25, 0.03, "#2b2b2b")
        stem(it, 0.25, z, 0.27, 0.6, z, 0.53, 0.03, "#2b2b2b")
        it.cyl(0.6, z, 0.13, 0.042, 0.51, 0.042, "wood", axis="x")
    it.p("loft", -0.04, 0, 0.56, 0.38, 0.28, 0.24, tray, tx=-0.05, tz=0, tw=0.84, td=0.6, finish="body")
    it.box(-0.05, 0, 0.86, 0.62, 0.52, 0.025, rim, finish="body")
    it.box(-0.05, 0, 0.8, 0.56, 0.537, 0.012, "#5a3e2a")
    for i, (x, z) in enumerate([(-0.34, -0.14), (-0.1, -0.16), (0.14, -0.14), (-0.3, 0.12), (-0.04, 0.14), (0.2, 0.11)]):
        it.sphere(x, z, 0.25, 0.23, 0.52, 0.13, [LEAF, LEAF2][i % 2])
    for x, z, y in [(-0.33, -0.13, 0.74), (-0.22, -0.18, 0.78), (-0.13, -0.08, 0.76), (-0.36, 0.0, 0.7)]:
        stem(it, x, z - 0.012, 0.6, x, z - 0.012, y)
        daffodil(it, x, z, y, 0.11)
    for i, (x, z, y) in enumerate([(0.08, -0.15, 0.72), (0.18, -0.07, 0.75), (0.27, -0.15, 0.69), (0.05, -0.04, 0.68)]):
        stem(it, x, z, 0.6, x, z, y)
        tulip(it, x, z, y, 0.072, ["#e2455f", PINK][i % 2])
    for i, (x, z) in enumerate([(-0.3, 0.19), (-0.17, 0.21), (-0.02, 0.2), (0.13, 0.22), (0.25, 0.15), (-0.09, 0.08), (0.08, 0.09)]):
        it.sphere(x, z, 0.09, 0.09, 0.6 + 0.02 * (i % 2), 0.065, ["#9a62c4", CHINA, "#f4d44a"][i % 3])
    keep(it, ["wheelbarrow", "planter", "spring flowers", "daffodils", "tulips", "flower display", "garden"], GARDEN, symbol="rect", role_names={"body": "main"})


def garden_eggs() -> None:
    it = EI("garden_eggs_large", "Large painted garden eggs", (1.04, 0.6, 0.72), "outdoor")
    striped_egg(it, -0.2, -0.06, 0.0, 0.46, 0.66, [0.24, 0.33, 0.5, 0.66, 0.75], ["#f49ab4", CHINA, "#3f9fd8", "#f4d44a", "#3f9fd8", "#f49ab4"])
    striped_egg(it, 0.2, 0.05, 0.0, 0.34, 0.47, [0.3, 0.44, 0.62], ["#9a62c4", "#f4d44a", "#62b356", "#9a62c4"])
    striped_egg(it, 0.0, 0.16, 0.0, 0.22, 0.3, [0.38, 0.58], ["#f29a2e", CHINA, "#e2455f"])
    for k in range(5):
        a = TAU * k / 5
        it.sphere(0.2 + 0.168 * math.sin(a), 0.05 + 0.168 * math.cos(a), 0.035, 0.035, 0.232, 0.035, CHINA)
    tufts(it, [(-0.42, 0.04), (-0.24, 0.18), (0.42, 0.04), (0.2, 0.22), (-0.14, 0.22), (0.38, -0.12)], 0.15)
    keep(it, ["giant eggs", "garden eggs", "painted eggs", "easter garden", "lawn decoration", "yard", "outdoor eggs"], GARDEN, symbol="rect")


def lit_bunny() -> None:
    it = EI("garden_bunny_lit", "Light-up garden bunny", (0.46, 0.52, 0.92), "outdoor")
    white = "#f4f8ff"
    rabbit(it, 0, 0, 0.02, 0.9, white, white, "#f6cbd8", bind={"slot": "lights", "kind": "glow"})
    it.cyl(0, -0.01, 0.34, 0.34, 0, 0.025, "#4a4d52")
    keep(it, ["light up bunny", "lit rabbit", "garden light", "led bunny", "outdoor light", "lawn decoration", "yard"], GARDEN + ["hall"],
         symbol="circle")


for make in (table_laid, centrepiece, buns, simnel, egg_cups, boxed_eggs, foil_egg, daffodil_jug, tulips, blossom_branches, mantel_garland,
             bunny_cushion, giant_bunny, console, hunt_baskets, chicks, play_tent, craft_table, signpost, wooden_bunnies, wheelbarrow,
             garden_eggs, lit_bunny):
    make()


def main() -> None:
    write_pack(PACK, "Easter", DESCRIPTION, ITEMS, root=PACKS)


if __name__ == "__main__":
    main()
