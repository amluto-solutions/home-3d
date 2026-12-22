"""Generate the pack amluto.valentine (#719): our own designs, a pack of its own that is not bundled.

    python tools/gen_valentine.py

A table for two, breakfast in bed, desserts and chocolates; a heart-back loveseat, heart cushions, rug, mirror and
throw, a bed laid with petals and towel swans, a giant teddy and candles for the hearth; neon, string and LOVE letter
lights; a rose under glass, roses in a box, gifts and cards; a garden love swing, a picnic and a rose arch.

The whole folder packs/amluto.valentine is written again.
"""

from __future__ import annotations

import math

from gen_celebrations import (
    CI, TAU, TUMBLER, bind, ell_band, flute, bottle, heart_pts, present, rect, shade,
)
from pack_builder import PACKS, write_pack

PACK = "amluto.valentine"
DESCRIPTION = (
    "Valentine's Day: a table for two, breakfast in bed, desserts and chocolates; a heart-back loveseat, cushions, rug, "
    "mirror and throw, a bed laid with petals, a giant teddy and hearth candles; neon, string and LOVE letter lights; a "
    "rose under glass, roses, gifts and cards; a love swing, a picnic and a rose arch. Own designs."
)

ITEMS: list[CI] = []

RED, DEEP, PINK, BLUSH = "#c8102e", "#9e0c24", "#f06ba0", "#f7c6d4"
CREAM, CHINA, LEAF, STEM = "#f3ead8", "#fbfaf6", "#2f5d2a", "#3d6b2f"
GOLD, CHOC, CHOC2, BERRY = "#c8a24a", "#4a2a18", "#6e4026", "#d4182c"
IRON, ROPE = "#3a3d42", "#c9b28a"


# ----------------------------------------------------------------------------- hearts and shared pieces


def heart(it: CI, cx: float, cy: float, cz: float, w: float, h: float, d: float, col: str, **kw) -> None:
    """A heart standing up, facing the front."""
    it.poly(heart_pts(cx, cy, w, h, 24), cz, d, col, **kw)


def puffy(it: CI, cx: float, cy: float, cz: float, w: float, h: float, d: float, col: str, **kw) -> None:
    """A stuffed heart: three layers, each smaller and deeper than the last, so its edge reads as round."""
    for s, t in ((1.0, 0.45), (0.86, 0.78), (0.66, 1.0)):
        heart(it, cx, cy + h * (1 - s) * 0.08, cz, w * s, h * s, d * t, col, **kw)


def flat_heart(it: CI, cx: float, cz: float, y: float, w: float, d: float, t: float, col: str, **kw) -> None:
    """A heart lying flat, its point to the front."""
    pts = [(x, cz - (yy - cz)) for x, yy in heart_pts(cx, cz, w, d, 24)]
    it.poly(pts, y, t, col, axis="y", **kw)


def heart_half(cx: float, cy: float, w: float, h: float, side: int, t: float, n: int = 12) -> list[tuple[float, float]]:
    """One half of a heart-shaped tube of thickness t: an outline from the notch to the point and back inside it."""
    raw = []
    for i in range(n):
        a = math.pi * i / (n - 1)
        raw.append((side * 16 * math.sin(a) ** 3, 13 * math.cos(a) - 5 * math.cos(2 * a) - 2 * math.cos(3 * a) - math.cos(4 * a)))
    def fit(ww: float, hh: float) -> list[tuple[float, float]]:
        return [(cx + x / 32 * ww, cy + (y + 17) / 29 * hh - hh / 2) for x, y in raw]
    outer = fit(w, h)
    inner = fit(w - 2 * t, h - 2.4 * t)
    # the two ends lie on the middle line, so the halves meet
    return outer + list(reversed(inner))


def rose(it: CI, cx: float, cz: float, y: float, w: float, col: str = DEEP) -> None:
    """A rose head: a cup of petals with a darker bud in it."""
    it.lathe(cx, cz, w, w, y, w * 0.8, col, [[0.3, 0], [0.85, 0.3], [1, 0.75], [0.9, 1], [0.7, 0.72], [0, 0.7]])
    it.sphere(cx, cz, w * 0.62, w * 0.62, y + w * 0.38, w * 0.55, shade(col, 0.8))


def candle(it: CI, cx: float, cz: float, y: float, dia: float, h: float, col: str = CREAM) -> None:
    it.cyl(cx, cz, dia, dia, y, h, col)
    it.flame(cx, cz, y + h, max(dia * 0.32, 0.018), max(dia * 0.55, 0.035))


def plate(it: CI, cx: float, cz: float, y: float, dia: float, col: str = CHINA) -> None:
    it.lathe(cx, cz, dia, dia, y, 0.018, col, [[0.6, 0], [1, 0.8], [0.96, 1], [0.6, 0.45], [0, 0.45]])


def strawberry(it: CI, cx: float, cz: float, y: float, s: float, dipped: bool = False) -> None:
    it.lathe(cx, cz, s, s, y, s * 1.15, CHOC if dipped else BERRY, [[0.3, 0], [0.8, 0.3], [1, 0.7], [0.65, 0.95], [0, 1]])
    it.sphere(cx, cz, s * 0.6, s * 0.6, y + s * 0.95, s * 0.35, BERRY if dipped else LEAF)


def chair(it: CI, cx: float, cz: float, side: int) -> None:
    """A dining chair turned to the table: its back at the `side` (-1 left, 1 right)."""
    for dx in (-0.19, 0.19):
        for dz in (-0.18, 0.18):
            it.cyl(cx + dx, cz + dz, 0.036, 0.036, 0, 0.43, "wood")
    it.rbox(cx, cz, 0.44, 0.43, 0.43, 0.03, "wood", 0.3)
    it.rbox(cx - side * 0.01, cz, 0.4, 0.39, 0.46, 0.035, "cushion", 0.4)
    for dz in (-0.18, 0.18):
        it.box(cx + side * 0.2, cz + dz, 0.035, 0.035, 0.46, 0.46, "wood")
    # a heart for a back rest, edge on to the front: a plate across the chair
    it.poly(heart_pts(cz, 0.77, 0.36, 0.3, 24), cx + side * 0.2, 0.03, "wood", axis="x")


def keep(it: CI) -> CI:
    if not it.meta:
        raise SystemExit(f"{it.id} has no finish()")
    ITEMS.append(it)
    return it


def done(it: CI, tags: list[str], rooms: list[str], **kw) -> CI:
    it.finish("valentine's", tags, rooms, **kw)
    return it


# ----------------------------------------------------------------------------- table


def table_for_two() -> CI:
    it = CI("table_for_two_dinner", "Table for two, laid for a romantic dinner", (1.7, 0.84, 1.1), "table")
    for side in (-1, 1):
        chair(it, side * 0.6, 0, side)
    it.lathe(0, 0, 0.42, 0.42, 0, 0.03, "wood", [[1, 0], [0.9, 1], [0, 1]])
    it.cyl(0, 0, 0.09, 0.09, 0.03, 0.46, "wood")
    # the cloth falls from the round top
    it.lathe(0, 0, 0.84, 0.84, 0.48, 0.27, "fabric", [[0.93, 0], [1, 0.05], [0.96, 0.9], [0.93, 1], [0, 1]])
    top = 0.75
    flat_heart(it, 0, 0, top, 0.3, 0.27, 0.004, RED)
    for side in (-1, 1):
        x = side * 0.25
        plate(it, x, 0.02, top + 0.004, 0.24)
        flat_heart(it, x, 0.02, top + 0.012, 0.1, 0.09, 0.012, RED)
        it.box(x, 0.19, 0.17, 0.016, top + 0.004, 0.006, "metal")
        it.box(x, -0.15, 0.17, 0.016, top + 0.004, 0.006, "metal")
        flute(it, side * 0.16, -0.22, top, 0.21)
    for x, z, h in ((-0.045, -0.07, 0.24), (0.045, -0.07, 0.19)):
        it.lathe(x, z, 0.07, 0.07, top + 0.004, 0.06, GOLD, [[1, 0], [0.3, 0.3], [0.25, 0.8], [0.45, 1], [0, 1]])
        candle(it, x, z, top + 0.064, 0.022, h - 0.06)
    it.lathe(0, 0.09, 0.07, 0.07, top + 0.004, 0.14, "glass", [[0.7, 0], [1, 0.3], [0.45, 0.75], [0.6, 1], [0, 1]])
    it.cyl(0, 0.09, 0.007, 0.007, top + 0.02, 0.19, STEM)
    rose(it, 0, 0.09, top + 0.2, 0.065, RED)
    return done(it, ["table for two", "dinner for two", "date night", "romantic dinner", "dining set", "anniversary", "love"],
                ["dining", "kitchen", "living", "terrace", "garden"], surface=False, symbol="rect",
                colors={"fabric": "#f4efe8", "cushion": "#b3193a", "wood": "#7a4e2e"}, role_names={"fabric": "fabric", "cushion": "seat", "wood": "wood"})


def breakfast_tray() -> CI:
    it = CI("breakfast_in_bed_tray", "Breakfast in bed tray with a rose", (0.62, 0.4, 0.4), "tray")
    for x in (-0.29, 0.29):
        for z in (-0.17, 0.17):
            it.box(x, z, 0.022, 0.022, 0, 0.17, "wood")
        it.box(x, 0, 0.022, 0.36, 0, 0.018, "wood")
    it.box(0, 0, 0.62, 0.4, 0.17, 0.018, "wood")
    for z in (-0.192, 0.192):
        it.box(0, z, 0.62, 0.016, 0.188, 0.035, "wood")
    for x in (-0.302, 0.302):
        it.box(x, 0, 0.016, 0.368, 0.188, 0.035, "wood")
    y = 0.188
    plate(it, -0.1, 0.05, y, 0.23)
    for x, z in ((-0.135, 0.06), (-0.062, 0.035)):
        flat_heart(it, x, z, y + 0.009, 0.085, 0.08, 0.016, "#d9a15a")
        flat_heart(it, x, z, y + 0.025, 0.04, 0.036, 0.006, BERRY)
    strawberry(it, -0.11, 0.12, y + 0.01, 0.028)
    strawberry(it, -0.06, 0.11, y + 0.01, 0.028)
    # a cup on its saucer, a glass of juice
    plate(it, 0.12, 0.08, y, 0.13)
    it.lathe(0.12, 0.08, 0.085, 0.085, y + 0.009, 0.07, CHINA, [[0.65, 0], [1, 1], [0.9, 1], [0.6, 0.15], [0, 0.15]])
    it.cyl(0.12, 0.08, 0.07, 0.07, y + 0.062, 0.006, CHOC2)
    heart(it, 0.12, y + 0.045, 0.122, 0.034, 0.03, 0.004, RED)
    it.lathe(0.2, -0.08, 0.065, 0.065, y, 0.12, "#f5a21c", TUMBLER)
    it.lathe(0.04, -0.1, 0.055, 0.055, y, 0.09, "glass", [[0.75, 0], [1, 0.25], [0.45, 0.75], [0.6, 1], [0, 1]])
    it.cyl(0.04, -0.1, 0.006, 0.006, y + 0.02, 0.13, STEM)
    rose(it, 0.04, -0.1, y + 0.14, 0.06, RED)
    it.sphere(0.065, -0.095, 0.035, 0.02, y + 0.1, 0.01, LEAF)
    # a card leaning at the back
    it.poly(rect(-0.21, y, -0.09, y + 0.13), -0.12, 0.006, CHINA)
    heart(it, -0.15, y + 0.066, -0.115, 0.06, 0.055, 0.004, RED)
    return done(it, ["breakfast in bed", "bed tray", "breakfast tray", "rose", "surprise", "anniversary", "love"],
                ["bedroom", "kitchen", "living"], mount="surface", symbol="rect", colors={"wood": "#c99a66"}, role_names={"wood": "wood"})


def dessert_stand() -> CI:
    it = CI("dessert_stand_three_tier", "Three-tier dessert stand with strawberries and cupcakes", (0.34, 0.34, 0.47), "tray")
    it.lathe(0, 0, 0.16, 0.16, 0, 0.022, GOLD, [[1, 0], [0.8, 1], [0, 1]])
    it.cyl(0, 0, 0.014, 0.014, 0.02, 0.37, GOLD)
    tiers = ((0.022, 0.34), (0.16, 0.26), (0.29, 0.18))
    for y, dia in tiers:
        it.lathe(0, 0, dia, dia, y, 0.016, CHINA, [[0.8, 0], [1, 1], [0, 0.7]])
        it.cyl(0, 0, dia * 0.99, dia * 0.99, y + 0.011, 0.005, BLUSH)
    for i in range(8):
        a = TAU * i / 8 + 0.2
        strawberry(it, 0.125 * math.cos(a), 0.125 * math.sin(a), 0.038, 0.042, dipped=i % 2 == 0)
    for i in range(4):
        a = TAU * i / 4 + 0.75
        x, z = 0.076 * math.cos(a), 0.076 * math.sin(a)
        it.lathe(x, z, 0.056, 0.056, 0.176, 0.033, RED, [[0.72, 0], [1, 1], [0, 1]])
        it.lathe(x, z, 0.06, 0.06, 0.207, 0.04, BLUSH if i % 2 else CHINA, [[1, 0], [0.8, 0.35], [0.45, 0.6], [0.25, 0.85], [0, 1]])
        it.sphere(x, z, 0.018, 0.018, 0.24, 0.018, RED)
    for i in range(3):
        a = TAU * i / 3 + 0.3
        it.cyl(0.052 * math.cos(a), 0.052 * math.sin(a), 0.046, 0.046, 0.306, 0.026, [PINK, BERRY, BLUSH][i])
    heart(it, 0, 0.427, 0, 0.082, 0.074, 0.016, GOLD)
    return done(it, ["dessert stand", "cake stand", "tiered stand", "cupcakes", "chocolate strawberries", "afternoon tea", "love"],
                ["dining", "kitchen", "living"], mount="surface", symbol="circle")


def chocolate_box() -> CI:
    it = CI("chocolate_box_heart", "Heart-shaped box of chocolates", (0.62, 0.3, 0.075), "deco")
    bx = -0.15
    flat_heart(it, bx, 0, 0, 0.3, 0.28, 0.012, DEEP)
    # the wall round the tray, in two halves
    for s in (-1, 1):
        it.poly([(x, -y) for x, y in heart_half(bx, 0, 0.3, 0.28, s, 0.012)], 0.012, 0.033, DEEP, axis="y")
    flat_heart(it, bx, 0, 0.012, 0.27, 0.25, 0.004, "#f1dcc0")
    spots = [(-0.075, -0.06), (-0.035, -0.072), (0.04, -0.072), (0.08, -0.06), (-0.09, -0.015), (-0.045, -0.02), (0.0, -0.028),
             (0.045, -0.02), (0.09, -0.015), (-0.055, 0.028), (-0.008, 0.022), (0.042, 0.028), (-0.022, 0.066), (0.022, 0.066)]
    for i, (x, z) in enumerate(spots):
        col = (CHOC, CHOC2, CHOC, "#efe0c4", CHOC2)[i % 5]
        if i % 4 == 1:
            flat_heart(it, bx + x, z, 0.016, 0.038, 0.035, 0.02, col)
        else:
            it.sphere(bx + x, z, 0.036, 0.036, 0.016, 0.024, col)
    lx = 0.155
    flat_heart(it, lx, 0, 0, 0.31, 0.29, 0.038, RED)
    flat_heart(it, lx, 0, 0.038, 0.25, 0.23, 0.005, "#d8203c")
    it.box(lx, -0.01, 0.262, 0.028, 0.043, 0.005, GOLD)
    for s in (-1, 1):
        it.sphere(lx + s * 0.032, -0.01, 0.062, 0.035, 0.045, 0.024, GOLD)
    it.sphere(lx, -0.01, 0.022, 0.026, 0.047, 0.022, shade(GOLD, 0.8))
    return done(it, ["chocolates", "chocolate box", "box of chocolates", "candy", "sweets", "gift", "love"],
                ["living", "dining", "bedroom", "kitchen"], mount="surface", symbol="rect")


def fondue_set() -> CI:
    it = CI("fondue_set_chocolate", "Chocolate fondue set for two", (0.52, 0.34, 0.24), "tray")
    it.rbox(0, 0, 0.52, 0.34, 0, 0.018, "wood", 0.3)
    y = 0.018
    px = -0.09
    for i in range(3):
        a = TAU * i / 3 + math.pi / 2
        it.loft(px + 0.082 * math.cos(a), 0.082 * math.sin(a), y, px + 0.07 * math.cos(a), 0.07 * math.sin(a), y + 0.09, 0.012, IRON)
    it.cyl(px, 0, 0.055, 0.055, y, 0.016, "metal")
    it.flame(px, 0, y + 0.016, 0.022, 0.035)
    it.lathe(px, 0, 0.17, 0.17, y + 0.09, 0.085, RED, [[0.6, 0], [0.92, 0.2], [1, 1], [0.92, 1], [0.8, 0.6], [0, 0.6]])
    it.cyl(px, 0, 0.152, 0.152, y + 0.14, 0.014, CHOC)
    heart(it, px, y + 0.133, 0.086, 0.04, 0.036, 0.006, CHINA)
    for x1, z1 in ((-0.215, -0.06), (-0.175, 0.1)):
        it.loft(px - 0.02, 0, y + 0.15, x1, z1, y + 0.208, 0.007, "metal")
        it.sphere(x1, z1, 0.022, 0.022, y + 0.2, 0.022, RED)
    for x, z, dia in ((0.11, -0.07, 0.15), (0.14, 0.09, 0.13)):
        it.lathe(x, z, dia, dia, y, 0.035, CHINA, [[0.55, 0], [1, 1], [0.9, 1], [0.5, 0.25], [0, 0.25]])
    for dx, dz in ((-0.03, -0.02), (0.025, -0.025), (0.0, 0.025), (0.035, 0.015)):
        strawberry(it, 0.11 + dx, -0.07 + dz, y + 0.01, 0.034)
    for i, (dx, dz) in enumerate(((-0.022, -0.012), (0.018, -0.018), (-0.005, 0.022), (0.028, 0.016))):
        it.cyl(0.14 + dx, 0.09 + dz, 0.028, 0.028, y + 0.01, 0.028, BLUSH if i % 2 else CHINA)
    return done(it, ["fondue", "chocolate fondue", "fondue pot", "strawberries", "marshmallows", "date night", "love"],
                ["dining", "living", "kitchen"], mount="surface", symbol="rect", colors={"wood": "#9a6a40"}, role_names={"wood": "wood"})


# ----------------------------------------------------------------------------- lounge and bedroom


def heart_cushions() -> CI:
    it = CI("heart_cushions_pair", "Heart cushions (2)", (0.82, 0.19, 0.4), "cushion")
    puffy(it, -0.19, 0.2, -0.025, 0.44, 0.4, 0.13, "cushion")
    puffy(it, 0.21, 0.17, 0.028, 0.38, 0.34, 0.12, "fabric")
    return done(it, ["heart cushion", "heart pillow", "throw pillow", "scatter cushion", "cushions", "love"],
                ["living", "bedroom", "conservatory", "kids"], mount="surface",
                colors={"cushion": "#c4142f", "fabric": "#f2a3bd"}, role_names={"cushion": "main", "fabric": "second"})


def heart_loveseat() -> CI:
    it = CI("heart_back_loveseat", "Loveseat with a heart-shaped back", (1.54, 0.84, 1.08), "sofa")
    for x in (-0.68, 0.68):
        for z in (-0.34, 0.34):
            it.lathe(x, z, 0.06, 0.06, 0, 0.14, "wood", [[0.45, 0], [1, 1], [0, 1]])
    it.rbox(0, 0.02, 1.46, 0.78, 0.13, 0.2, "fabric", 0.25)
    for x in (-0.33, 0.33):
        it.rbox(x, 0.09, 0.64, 0.64, 0.32, 0.13, "fabric", 0.4)
    for x in (-0.695, 0.695):
        it.rbox(x, 0.04, 0.15, 0.74, 0.3, 0.27, "fabric", 0.35)
        it.cyl(x * 0.983, 0.04, 0.17, 0.74, 0.49, 0.15, "fabric", axis="z")
    heart(it, 0, 0.66, -0.34, 1.4, 0.84, 0.13, "fabric")
    heart(it, 0, 0.69, -0.265, 1.2, 0.69, 0.04, "fabric")
    for x, y in ((-0.34, 0.86), (0.34, 0.86), (-0.17, 0.7), (0.17, 0.7)):
        it.sphere(x, -0.243, 0.035, 0.025, y, 0.035, GOLD)
    puffy(it, -0.4, 0.62, -0.13, 0.34, 0.3, 0.12, "cushion")
    puffy(it, 0.4, 0.62, -0.13, 0.34, 0.3, 0.12, "cushion")
    return done(it, ["loveseat", "love seat", "heart sofa", "velvet sofa", "settee", "couch", "love"],
                ["living", "bedroom", "conservatory"], symbol="rect",
                colors={"fabric": "#b3193a", "cushion": "#f4c3d0", "wood": "#5a3a26"}, role_names={"fabric": "fabric", "cushion": "cushion", "wood": "legs"})


def heart_rug() -> CI:
    it = CI("rug_heart", "Heart-shaped rug", (1.4, 1.26, 0.022), "deco")
    flat_heart(it, 0, 0, 0, 1.4, 1.26, 0.014, "fabric")
    flat_heart(it, 0, -0.01, 0.014, 1.12, 1.0, 0.004, "cushion")
    flat_heart(it, 0, -0.02, 0.018, 0.9, 0.8, 0.004, "fabric")
    return done(it, ["heart rug", "rug", "carpet", "mat", "area rug", "fluffy rug", "love"],
                ["living", "bedroom", "kids", "hall"], colors={"fabric": "#c4142f", "cushion": "#f4c3d0"},
                role_names={"fabric": "main", "cushion": "second"})


def heart_mirror() -> CI:
    it = CI("heart_mirror_wall", "Heart-shaped wall mirror", (0.66, 0.05, 0.6), "deco")
    heart(it, 0, 0.3, -0.005, 0.66, 0.6, 0.04, "wood")
    heart(it, 0, 0.308, 0.017, 0.55, 0.49, 0.006, "#b9cdd8")
    it.poly([(-0.18, 0.33), (-0.08, 0.45), (-0.05, 0.43), (-0.16, 0.3)], 0.022, 0.003, "#e6f2f8")
    it.poly([(-0.13, 0.27), (-0.03, 0.39), (-0.015, 0.378), (-0.118, 0.254)], 0.022, 0.003, "#e6f2f8")
    return done(it, ["heart mirror", "mirror", "wall mirror", "gold mirror", "love"],
                ["bedroom", "hall", "living", "bath"], mount="wall", wall_y=1.2, colors={"wood": "#c8a24a"},
                role_names={"wood": "frame"})


def heart_throw() -> CI:
    it = CI("heart_throw_folded", "Folded throw with hearts", (0.62, 0.46, 0.11), "throw")
    for i in range(3):
        it.rbox(0, 0, 0.62 - i * 0.02, 0.44, i * 0.034, 0.036, "fabric", 0.45)
    for x, z, w in ((-0.16, -0.08, 0.14), (0.14, -0.09, 0.11), (0.0, 0.07, 0.13), (-0.21, 0.12, 0.09), (0.2, 0.09, 0.12)):
        flat_heart(it, x, z, 0.103, w, w * 0.9, 0.006, "cushion")
    for i in range(11):
        it.box(-0.25 + i * 0.05, 0.222, 0.014, 0.016, 0.004, 0.012, "fabric")
    return done(it, ["throw", "blanket", "heart blanket", "throw blanket", "bed throw", "snuggle", "love"],
                ["living", "bedroom", "conservatory"], mount="surface", symbol="rect",
                colors={"fabric": "#f2a3bd", "cushion": "#c4142f"}, role_names={"fabric": "fabric", "cushion": "second"})


def towel_swan(it: CI, x: float, z: float, y: float, side: int) -> None:
    """A swan folded from a towel, looking to the middle; `side` -1 stands on the left."""
    it.sphere(x + side * 0.03, z, 0.26, 0.2, y, 0.11, CHINA)
    it.sphere(x + side * 0.12, z, 0.14, 0.14, y + 0.03, 0.11, CHINA)
    # the neck: up, back out and over, so two swans make a heart between them
    mx = x - side * 0.07
    pts = [(mx, y + 0.06), (mx + side * 0.03, y + 0.15), (mx + side * 0.035, y + 0.22), (mx, y + 0.28), (mx - side * 0.06, y + 0.29),
           (mx - side * 0.1, y + 0.25), (mx - side * 0.1, y + 0.21), (mx - side * 0.063, y + 0.245), (mx - side * 0.035, y + 0.24),
           (mx - side * 0.022, y + 0.2), (mx - side * 0.04, y + 0.13), (mx - side * 0.07, y + 0.06)]
    it.poly(pts, z, 0.055, CHINA)
    it.sphere(mx - side * 0.098, z, 0.05, 0.05, y + 0.195, 0.05, CHINA)
    it.sphere(mx - side * 0.098, z + 0.02, 0.014, 0.014, y + 0.222, 0.014, "#1b1c1f")
    it.sphere(mx - side * 0.103, z, 0.022, 0.022, y + 0.175, 0.03, "#f28c1c")


def petal_bed() -> CI:
    it = CI("bed_romantic_petals", "Double bed with rose petals and towel swans", (1.46, 2.06, 1.2), "bed")
    for x in (-0.67, 0.67):
        for z in (-0.94, 0.98):
            it.box(x, z, 0.06, 0.06, 0, 0.08, "wood")
    it.rbox(0, 0.02, 1.45, 1.98, 0.08, 0.22, "fabric", 0.12)
    it.rbox(0, 0.02, 1.38, 1.94, 0.28, 0.2, "white", 0.3)
    it.rbox(0, 0.22, 1.43, 1.55, 0.43, 0.1, "white", 0.4)
    it.box(0, -1.005, 1.46, 0.05, 0.08, 0.9, "fabric")
    # its upholstered channels, rounded at the top
    for i in range(7):
        it.rbox(-0.624 + i * 0.208, -0.985, 0.2, 0.07, 0.5, 0.7 - 0.012 * (i - 3) ** 2, "fabric", 0.45)
    for x in (-0.34, 0.34):
        it.rbox(x, -0.76, 0.6, 0.36, 0.47, 0.13, "white", 0.45)
    puffy(it, 0, 0.68, -0.57, 0.38, 0.33, 0.11, "cushion")
    top = 0.53
    for i, (x, z) in enumerate([(x, -y) for x, y in heart_pts(0, 0.1, 0.84, 0.76, 22)]):
        it.sphere(x, z, 0.085 if i % 2 else 0.07, 0.06 if i % 2 else 0.08, top - 0.004, 0.022, RED if i % 3 else DEEP, rot=i * 47 % 180)
    towel_swan(it, -0.19, 0.74, top, -1)
    towel_swan(it, 0.19, 0.74, top, 1)
    for x, z in ((-0.5, 0.62), (0.48, 0.5), (-0.42, -0.3), (0.55, -0.12)):
        it.sphere(x, z, 0.055, 0.04, top - 0.004, 0.018, RED)
    return done(it, ["romantic bed", "rose petals", "towel swans", "double bed", "honeymoon", "anniversary", "hotel bed", "love"],
                ["bedroom"], symbol="rect", colors={"fabric": "#d9b7a8", "cushion": "#c4142f", "white": "#f6f3ee", "wood": "#7a4e2e"},
                role_names={"fabric": "fabric", "cushion": "cushion", "wood": "legs"})


def teddy_bear() -> CI:
    it = CI("teddy_bear_giant_heart", "Giant cuddly teddy with a heart", (0.86, 0.76, 1.08), "deco")
    fur, pale = "fabric", "cushion"
    it.sphere(0, -0.09, 0.56, 0.48, 0.02, 0.6, fur)
    it.sphere(0, 0.1, 0.34, 0.14, 0.1, 0.38, pale)
    it.sphere(0, -0.07, 0.46, 0.4, 0.55, 0.42, fur)
    it.sphere(0, 0.1, 0.22, 0.17, 0.62, 0.17, pale)
    it.sphere(0, 0.18, 0.09, 0.05, 0.71, 0.062, "#2b2018")
    it.box(0, 0.183, 0.012, 0.012, 0.66, 0.055, "#2b2018")
    for s in (-1, 1):
        it.sphere(s * 0.095, 0.115, 0.044, 0.032, 0.785, 0.048, "#17181b")
        it.sphere(s * 0.18, -0.08, 0.17, 0.09, 0.89, 0.17, fur)
        it.sphere(s * 0.178, -0.038, 0.09, 0.03, 0.93, 0.095, pale)
        # legs out to the front, their soles showing
        it.cyl(s * 0.23, 0.1, 0.22, 0.4, 0.01, 0.22, fur, axis="z")
        it.sphere(s * 0.23, 0.29, 0.24, 0.16, 0, 0.25, fur)
        it.sphere(s * 0.23, 0.365, 0.13, 0.025, 0.055, 0.13, pale)
        # arms round the heart
        it.sphere(s * 0.29, -0.02, 0.2, 0.24, 0.29, 0.3, fur)
        it.sphere(s * 0.23, 0.14, 0.17, 0.18, 0.24, 0.17, fur)
    puffy(it, 0, 0.36, 0.23, 0.42, 0.37, 0.13, RED)
    # a ribbon bow under the chin
    for s in (-1, 1):
        it.sphere(s * 0.07, 0.14, 0.11, 0.05, 0.545, 0.065, RED)
    it.sphere(0, 0.15, 0.045, 0.05, 0.552, 0.05, DEEP)
    return done(it, ["teddy bear", "giant teddy", "big bear", "soft toy", "plush", "stuffed animal", "heart", "love"],
                ["bedroom", "living", "kids", "hall"], symbol="circle", colors={"fabric": "#b98556", "cushion": "#ecd6b4"},
                role_names={"fabric": "main", "cushion": "second"})


def hearth_candles() -> CI:
    it = CI("hearth_candle_cluster", "Candle cluster for a fireplace or hearth", (0.82, 0.36, 0.62), "candle")
    for x, z, dia, h in ((-0.3, 0.0, 0.1, 0.34), (-0.19, -0.09, 0.09, 0.45), (-0.2, 0.08, 0.085, 0.2), (0.21, -0.08, 0.09, 0.37),
                         (0.31, 0.03, 0.1, 0.26), (0.18, 0.09, 0.08, 0.15), (-0.07, 0.09, 0.07, 0.1)):
        it.cyl(x, z, dia * 1.3, dia * 1.3, 0, 0.012, GOLD)
        candle(it, x, z, 0.012, dia, h)
    # a tall hurricane glass in the middle
    it.cyl(0.02, -0.06, 0.2, 0.2, 0, 0.025, GOLD)
    candle(it, 0.02, -0.06, 0.025, 0.1, 0.28)
    it.lathe(0.02, -0.06, 0.18, 0.18, 0.025, 0.46, "glass", [[0.75, 0], [1, 0.3], [0.8, 0.8], [0.92, 1], [0.88, 1], [0.76, 0.8], [0.96, 0.3], [0.72, 0.02]])
    heart(it, 0.05, 0.1, 0.12, 0.2, 0.18, 0.035, RED)
    it.box(0.05, 0.12, 0.12, 0.08, 0, 0.012, "wood")
    for i, (x, z) in enumerate(((-0.36, 0.11), (-0.13, 0.15), (-0.03, 0.14), (0.13, 0.15), (0.29, 0.13), (0.37, -0.07))):
        it.sphere(x, z, 0.05, 0.038, 0, 0.012, RED if i % 2 else DEEP, rot=i * 55)
    return done(it, ["candles", "fireplace candles", "pillar candles", "led candles", "hearth", "romantic", "mantel", "love"],
                ["living", "bedroom", "dining", "bath"], symbol="rect", colors={"wood": "#7a4e2e"}, role_names={"wood": "wood"})


# ----------------------------------------------------------------------------- lights


def neon_hearts() -> CI:
    it = CI("neon_heart_wall", "Neon double heart wall light", (0.82, 0.05, 0.52), "deco")
    for cx, cy, w, h, z, col in ((-0.12, 0.27, 0.52, 0.48, -0.004, "red"), (0.17, 0.23, 0.42, 0.39, 0.014, "pink")):
        for s in (-1, 1):
            it.poly(heart_half(cx, cy, w, h, s, 0.024), z, 0.016, "#ff3b30" if col == "red" else "#ff6fb5", **bind(col))
    for x, y in ((-0.3, 0.33), (-0.1, 0.11), (0.31, 0.29), (0.1, 0.12)):
        it.cyl(x, -0.018, 0.016, 0.014, y, 0.016, "#c9ccd1", axis="z")
    return done(it, ["neon heart", "neon sign", "heart light", "led sign", "wall light", "love"],
                ["bedroom", "living", "games", "kids", "hall"], mount="wall", wall_y=1.3)


def heart_string_lights() -> CI:
    it = CI("string_lights_hearts", "Heart string lights, 2 m", (2.0, 0.035, 0.36), "deco")
    n = 11
    sag = lambda x: 0.34 - 0.13 * (1 - (x / 0.99) ** 2)
    xs = [-0.99 + 1.98 * i / 10 for i in range(11)]
    it.poly([(x, sag(x)) for x in xs] + [(x, sag(x) - 0.006) for x in reversed(xs)], -0.008, 0.006, "#8a8d92")
    for i in range(n):
        x = -0.92 + 0.184 * i
        y = sag(x) - 0.006
        it.box(x, -0.004, 0.012, 0.012, y - 0.028, 0.03, "#8a8d92")
        col = ("red", "pink", "warm")[i % 3]
        it.lit("poly", col, x, 0.004, 0.11, 0.026, y - 0.122, 0.1, axis="z", pts=unit_heart())
    return done(it, ["string lights", "fairy lights", "heart lights", "heart garland", "led", "bedroom lights", "love"],
                ["bedroom", "living", "kids", "dining", "hall", "garden", "terrace"], mount="wall", wall_y=1.7)


def unit_heart() -> list[list[float]]:
    return [[round(x, 4), round(y, 4)] for x, y in heart_pts(0, 0, 1, 1, 18)]


def love_letters() -> CI:
    it = CI("love_letters_lit", "Light-up LOVE letters", (1.6, 0.17, 0.62), "deco")
    H, W, T = 0.62, 0.34, 0.09
    body = "white"
    face = 0.045
    bulbs: list[tuple[float, float]] = []

    def stroke(pts: list[tuple[float, float]]) -> None:
        it.poly(pts, 0, T, body)

    # L
    x = -0.78
    stroke([(x, 0), (x + 0.29, 0), (x + 0.29, 0.13), (x + 0.12, 0.13), (x + 0.12, H), (x, H)])
    bulbs += [(x + 0.06, y) for y in (0.065, 0.19, 0.315, 0.44, 0.555)] + [(x + 0.15, 0.065), (x + 0.23, 0.065)]
    # O: a ring in two halves
    cx = -0.23
    for a0, a1 in ((90, 270), (-90, 90)):
        it.poly(ell_band(cx, H / 2, 0.18, H / 2, 0.11, a0, a1, 11), 0, T, body)
    bulbs += [(cx + 0.125 * math.cos(TAU * i / 10), H / 2 + 0.255 * math.sin(TAU * i / 10)) for i in range(10)]
    # V
    x = 0.005
    stroke([(x, H), (x + 0.115, 0), (x + 0.265, 0), (x + 0.38, H), (x + 0.255, H), (x + 0.19, 0.2), (x + 0.125, H)])
    bulbs += [(x + 0.063 + 0.0855 * t, 0.56 - 0.5 * t) for t in (0, 0.34, 0.67, 1)]
    bulbs += [(x + 0.317 - 0.0855 * t, 0.56 - 0.5 * t) for t in (0, 0.34, 0.67)]
    # E
    x = 0.47
    stroke([(x, 0), (x + 0.31, 0), (x + 0.31, 0.12), (x + 0.12, 0.12), (x + 0.12, 0.25), (x + 0.27, 0.25), (x + 0.27, 0.37),
            (x + 0.12, 0.37), (x + 0.12, 0.5), (x + 0.31, 0.5), (x + 0.31, H), (x, H)])
    bulbs += [(x + 0.06, y) for y in (0.06, 0.185, 0.31, 0.435, 0.56)]
    bulbs += [(x + u, y) for y in (0.06, 0.56) for u in (0.155, 0.25)] + [(x + 0.2, 0.31)]
    for bx, by in bulbs:
        it.bulb(bx, face + 0.012, by, 0.042, "warm")
    return done(it, ["love letters", "light up letters", "marquee letters", "giant letters", "wedding", "love sign", "lamp"],
                ["living", "bedroom", "dining", "hall", "games"], symbol="rect", colors={"white": "#f6f2ea"}, role_names={"white": "panels"})


# ----------------------------------------------------------------------------- gifts and flowers


def rose_dome() -> CI:
    it = CI("rose_dome_glass", "Single red rose under a glass dome", (0.22, 0.22, 0.38), "vase")
    it.lathe(0, 0, 0.22, 0.22, 0, 0.045, "wood", [[0.95, 0], [1, 0.4], [0.88, 1], [0, 1]])
    it.loft(-0.008, 0, 0.045, 0.006, 0, 0.23, 0.009, STEM)
    it.sphere(-0.035, 0, 0.055, 0.026, 0.13, 0.014, LEAF)
    it.sphere(0.035, 0.008, 0.05, 0.024, 0.17, 0.014, LEAF)
    rose(it, 0.007, 0, 0.215, 0.095, RED)
    for x, z in ((0.05, 0.035), (-0.055, 0.02), (0.012, -0.055)):
        it.sphere(x, z, 0.03, 0.022, 0.045, 0.008, DEEP)
    for i in range(8):
        a = TAU * i / 8
        it.bulb(0.07 * math.cos(a), 0.07 * math.sin(a), 0.056 + 0.008 * (i % 2), 0.011, "warm")
    it.lathe(0, 0, 0.19, 0.19, 0.045, 0.31, "glass", [[1, 0], [1, 0.66], [0.86, 0.83], [0.55, 0.95], [0, 1]])
    it.sphere(0, 0, 0.032, 0.032, 0.348, 0.032, "glass")
    return done(it, ["rose dome", "rose in glass", "eternal rose", "forever rose", "cloche", "bell jar", "gift", "love"],
                ["living", "bedroom", "dining", "hall"], mount="surface", symbol="circle", role_names={"wood": "base"})


def roses_box() -> CI:
    it = CI("roses_long_stem_box", "Long-stem roses in an open gift box", (0.72, 0.36, 0.15), "vase")
    box = "#1d1d20"
    cz = 0.04
    it.box(0, cz, 0.7, 0.25, 0, 0.012, box)
    for z in (cz - 0.125, cz + 0.125):
        it.box(0, z, 0.72, 0.012, 0, 0.07, box)
    for x in (-0.354, 0.354):
        it.box(x, cz, 0.012, 0.25, 0, 0.07, box)
    it.box(0.0, cz, 0.69, 0.235, 0.012, 0.01, BLUSH)
    # the lid stands against the back
    it.box(0, -0.145, 0.72, 0.022, 0, 0.15, box)
    heart(it, 0, 0.08, -0.131, 0.1, 0.09, 0.005, GOLD)
    for i, (dz, x1) in enumerate(((-0.084, 0.21), (-0.052, 0.27), (-0.017, 0.2), (0.018, 0.28), (0.053, 0.22), (0.086, 0.265))):
        y = 0.024 + 0.008 * (i % 2)
        it.cyl((-0.3 + x1) / 2, cz + dz, x1 + 0.3, 0.008, y, 0.008, STEM, axis="x")
        rose(it, x1 + 0.015, cz + dz, y - 0.008, 0.062, RED if i % 2 else DEEP)
        it.sphere(x1 - 0.13 - 0.05 * (i % 3), cz + dz + 0.012, 0.075, 0.032, y, 0.008, LEAF)
    it.box(-0.11, cz, 0.04, 0.22, 0.022, 0.028, GOLD)
    for s in (-1, 1):
        it.sphere(-0.11, cz + s * 0.035, 0.042, 0.065, 0.045, 0.022, GOLD)
    return done(it, ["roses", "long stem roses", "rose box", "flower box", "bouquet", "flowers", "gift", "love"],
                ["living", "dining", "bedroom", "hall"], mount="surface", symbol="rect")


def gift_stack() -> CI:
    it = CI("valentine_gift_stack", "Stack of Valentine's presents", (0.46, 0.38, 0.5), "deco")
    present(it, 0, 0, 0, 0.44, 0.34, 0.17, RED, CHINA)
    present(it, -0.02, 0.0, 0.17, 0.3, 0.25, 0.14, BLUSH, DEEP)
    y = 0.31 + 0.001
    flat_heart(it, -0.01, 0, y, 0.22, 0.2, 0.08, DEEP)
    flat_heart(it, -0.01, 0, y + 0.08, 0.235, 0.215, 0.025, RED)
    it.box(-0.01, -0.01, 0.2, 0.024, y + 0.105, 0.004, GOLD)
    for s in (-1, 1):
        it.sphere(-0.01 + s * 0.035, -0.01, 0.065, 0.034, y + 0.107, 0.036, GOLD)
    it.sphere(-0.01, -0.01, 0.025, 0.028, y + 0.11, 0.028, shade(GOLD, 0.8))
    # a gift tag hanging on the front
    it.poly([(0.08, 0.06), (0.15, 0.06), (0.15, 0.13), (0.115, 0.15), (0.08, 0.13)], 0.176, 0.004, CHINA)
    heart(it, 0.115, 0.1, 0.179, 0.04, 0.036, 0.003, RED)
    return done(it, ["presents", "gifts", "gift boxes", "wrapped presents", "anniversary", "love"],
                ["living", "bedroom", "dining", "hall"], symbol="rect")


def card_display() -> CI:
    it = CI("valentine_cards_display", "Valentine's cards standing (3)", (0.6, 0.16, 0.25), "deco")
    for x, w, h, col, mark, z in ((-0.2, 0.15, 0.21, CHINA, RED, 0.0), (0.005, 0.18, 0.25, RED, CHINA, -0.025), (0.205, 0.14, 0.19, BLUSH, DEEP, 0.015)):
        # the front of the card and its back, open like a tent
        it.poly(rect(x - w / 2, 0, x + w / 2, h), z + 0.022, 0.006, col)
        it.poly(rect(x - w / 2, 0, x + w / 2, h), z - 0.022, 0.006, shade(col, 0.82))
        it.box(x, z, w, 0.05, h - 0.006, 0.006, col)
        heart(it, x, h * 0.57, z + 0.028, w * 0.62, w * 0.55, 0.006, mark)
        it.box(x, z + 0.027, w * 0.5, 0.003, h * 0.17, 0.008, mark)
    for x, z in ((-0.11, 0.055), (0.1, 0.05), (0.27, 0.06)):
        flat_heart(it, x, z, 0, 0.038, 0.034, 0.008, RED)
    return done(it, ["cards", "valentine cards", "greeting cards", "card display", "mantel", "love"],
                ["living", "dining", "bedroom", "hall", "kitchen"], mount="surface", symbol="rect")


# ----------------------------------------------------------------------------- outdoors


def love_swing() -> CI:
    it = CI("garden_love_swing", "Garden love swing with cushions and lights", (1.8, 1.16, 1.98), "outdoor")
    for x in (-0.86, 0.86):
        for s in (-1, 1):
            it.loft(x, s * 0.545, 0, x, s * 0.04, 1.92, 0.07, "wood")
        it.box(x, 0, 0.05, 0.62, 0.86, 0.05, "wood")
    it.box(0, 0, 1.8, 0.09, 1.89, 0.09, "wood")
    for x in (-0.64, 0.64):
        for z in (-0.19, 0.24):
            it.loft(x, z, 0.43, x, 0.0, 1.89, 0.022, ROPE)
    for z in (-0.13, 0.0, 0.13):
        it.box(0, z + 0.03, 1.34, 0.11, 0.41, 0.03, "wood")
    it.rbox(0, 0.04, 1.24, 0.44, 0.44, 0.08, "cushion", 0.45)
    # the back rest: two rails and three hearts
    for y in (0.6, 0.91):
        it.box(0, -0.2, 1.34, 0.035, y, 0.055, "wood")
    for x in (-0.64, 0.64):
        it.box(x, -0.2, 0.05, 0.035, 0.44, 0.52, "wood")
        it.box(x, 0.02, 0.06, 0.48, 0.62, 0.035, "wood")
        it.box(x, 0.23, 0.04, 0.04, 0.43, 0.2, "wood")
    for x in (-0.38, 0.0, 0.38):
        heart(it, x, 0.79, -0.2, 0.32, 0.28, 0.035, "wood")
    puffy(it, -0.37, 0.7, -0.1, 0.4, 0.35, 0.13, "fabric")
    puffy(it, 0.37, 0.7, -0.1, 0.4, 0.35, 0.13, "fabric")
    # fairy lights hang from the top beam
    for i in range(13):
        x = -0.78 + 0.13 * i
        drop = 0.07 + 0.11 * (i % 2)
        it.box(x, 0.052, 0.005, 0.005, 1.89 - drop, drop, IRON)
        it.bulb(x, 0.052, 1.89 - drop, 0.042, "warm")
    return done(it, ["swing", "love swing", "garden swing", "swing seat", "porch swing", "bench swing", "fairy lights", "love"],
                ["garden", "terrace", "conservatory"], symbol="rect", colors={"cushion": "#f4efe8", "fabric": "#c4142f", "wood": "#a97a4c"},
                role_names={"wood": "wood", "cushion": "seat", "fabric": "cushion"})


def picnic_set() -> CI:
    it = CI("picnic_blanket_romantic", "Picnic blanket set for two", (1.7, 1.5, 0.4), "outdoor")
    it.box(0, 0, 1.7, 1.5, 0, 0.012, "fabric")
    # the checks of the cloth
    for x in (-0.57, -0.19, 0.19, 0.57):
        it.box(x, 0, 0.1, 1.5, 0.012, 0.002, "cushion")
    for z in (-0.5, -0.17, 0.17, 0.5):
        it.box(0, z, 1.7, 0.09, 0.014, 0.002, "cushion")
    y = 0.016
    # a wicker basket with its handle
    bx, bz = -0.45, -0.34
    it.rbox(bx, bz, 0.46, 0.3, y, 0.2, "#a9743f", 0.2)
    it.box(bx, bz, 0.48, 0.32, y + 0.19, 0.025, "#8a5a2c")
    for dz in (-0.07, 0.07):
        it.box(bx, bz + dz, 0.47, 0.012, y + 0.07, 0.018, "#8a5a2c")
    it.poly(ell_band(bx, y + 0.215, 0.17, 0.15, 0.028, 0, 180, 11), bz, 0.035, "#8a5a2c")
    # a bottle in a cooler and two flutes on a board
    it.rbox(0.36, -0.36, 0.34, 0.24, y, 0.022, "wood", 0.3)
    bottle(it, 0.27, -0.37, y + 0.022, 0.085, 0.31, "#1d3b2a", "wine", GOLD)
    flute(it, 0.39, -0.34, y + 0.022, 0.2)
    flute(it, 0.47, -0.39, y + 0.022, 0.2)
    for x in (-0.14, 0.34):
        plate(it, x, 0.14, y, 0.25)
    for dx, dz in ((-0.04, -0.02), (0.035, -0.035), (0.01, 0.04)):
        strawberry(it, -0.14 + dx, 0.14 + dz, y + 0.008, 0.042)
    flat_heart(it, 0.34, 0.14, y + 0.008, 0.16, 0.145, 0.055, BLUSH)
    flat_heart(it, 0.34, 0.14, y + 0.063, 0.14, 0.127, 0.008, RED)
    for x, w in ((-0.52, 0.4), (0.55, 0.36)):
        flat_heart(it, x, 0.42, y, w, w * 0.92, 0.06, RED)
        flat_heart(it, x, 0.415, y + 0.06, w * 0.76, w * 0.7, 0.035, RED)
    return done(it, ["picnic", "picnic blanket", "picnic set", "hamper", "picnic basket", "date", "love"],
                ["garden", "terrace", "living"], symbol="rect", colors={"fabric": "#e9dcc6", "cushion": "#c4142f", "wood": "#a97a4c"},
                role_names={"fabric": "fabric", "cushion": "second", "wood": "wood"})


def rose_arch() -> CI:
    it = CI("garden_rose_arch", "Garden rose arch", (1.66, 0.56, 2.38), "outdoor")
    cy, r = 1.55, 0.66
    for z in (-0.18, 0.18):
        for x in (-r, r):
            it.box(x, z, 0.04, 0.04, 0, cy, "#e8e6e0")
        it.poly(ell_band(0, cy, r + 0.02, r + 0.02, 0.04, 0, 90, 11), z, 0.04, "#e8e6e0")
        it.poly(ell_band(0, cy, r + 0.02, r + 0.02, 0.04, 90, 180, 11), z, 0.04, "#e8e6e0")
    for x in (-r, r):
        for y in (0.55, 1.25):
            it.box(x, 0, 0.025, 0.36, y, 0.025, "#e8e6e0")
    # climbing leaves and roses up both sides and over the top
    spots = [(-r, 0.2 + 0.23 * i) for i in range(6)]
    spots += [(r * math.cos(math.radians(a)), cy + r * math.sin(math.radians(a))) for a in range(164, 10, -18)]
    spots += [(r, 1.35 - 0.23 * i) for i in range(6)]
    for i, (x, y) in enumerate(spots):
        w = (0.25, 0.2, 0.23)[i % 3]
        it.sphere(x + 0.025 * (-1) ** i, 0.045 * (-1) ** i, w, 0.4, y - w * 0.55, w * 1.1, (LEAF, STEM, "#38702f")[i % 3])
    for i, (x, y) in enumerate(spots):
        col = (RED, PINK, DEEP, BLUSH, RED)[i % 5]
        dx, dy = 0.05 * math.sin(i * 2.4), 0.06 * math.cos(i * 1.7)
        fx = max(-0.77, min(0.77, x + dx))
        it.sphere(fx, 0.215, 0.1, 0.085, y - 0.05 + dy, 0.1, col)
    return done(it, ["rose arch", "garden arch", "flower arch", "wedding arch", "pergola", "climbing roses", "love"],
                ["garden", "terrace"], symbol="rect")


for make in (table_for_two, breakfast_tray, dessert_stand, chocolate_box, fondue_set, heart_cushions, heart_loveseat, heart_rug,
             heart_mirror, heart_throw, petal_bed, teddy_bear, hearth_candles, neon_hearts, heart_string_lights, love_letters,
             rose_dome, roses_box, gift_stack, card_display, love_swing, picnic_set, rose_arch):
    keep(make())


def main() -> None:
    write_pack(PACK, "Valentine's Day", DESCRIPTION, ITEMS, root=PACKS)


if __name__ == "__main__":
    main()
