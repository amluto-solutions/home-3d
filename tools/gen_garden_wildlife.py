"""Wildlife homes, feeders, pet things and play for amluto.garden-living.

Our own designs from simple shapes, true UK sizes. `wildlife_items()` returns them; gen_garden_packs.py writes the pack.
Wall items are written with the wall at z = 0 and the room (or garden) towards +z.
"""

from __future__ import annotations

import math

from gen_garden26 import band, bezier
from gen_garden_tools import BARK, BLACK, CHARCOAL, CREAM, CUT, GREEN, GREEN_DARK, LEAF, OAK, PINE, PINE_DARK, RED, RUBBER, SOIL, STEEL, STEEL_DARK, T, TAU, TURF, finish, log
from gen_outdoor_living import arc
from pack_builder import Item

CEDAR = "#a5683f"
TERRACOTTA = "#bd6a45"
MOSS = "#6f8f3a"
WATER = "#6fb3cf"
BLUE = "#3b78b5"
YELLOW = "#e2b33c"
SEED = "#c8a05a"
STRAW = "#d8b968"
GLASS = "glass"
GARDEN = ("garden",)
PLAY = ("garden", "kids", "playroom")


class Body:
    """A place to build an animal: forward, side and up from a point on the ground, turned by `turn` degrees."""

    def __init__(self, it: T, x: float, y: float, z: float, turn: float, scale: float = 1.0) -> None:
        self.it, self.x, self.y, self.z, self.turn, self.k = it, x, y, z, turn, scale
        self.c, self.s = math.cos(math.radians(turn)), math.sin(math.radians(turn))

    def at(self, f: float, side: float, y: float) -> tuple[float, float, float]:
        f, side = f * self.k, side * self.k
        return (self.x + side * self.c - f * self.s, self.y + y * self.k, self.z + side * self.s + f * self.c)

    def put(self, shape: str, f: float, across: float, y: float, long: float, wide: float, h: float, color: str, **kw) -> None:
        x, yy, z = self.at(f, across, y)
        if self.turn:
            kw["rot"] = self.turn
        self.it.p(shape, x, z, wide * self.k, long * self.k, yy, h * self.k, color, **kw)

    def rod(self, a: tuple[float, float, float], b: tuple[float, float, float], t: float, color: str, wide: float | None = None) -> None:
        self.it.rod(self.at(*a), self.at(*b), t * self.k, color, wide=wide * self.k if wide else None)

    def eyes(self, f: float, side: float, y: float, size: float) -> None:
        for s in (-1, 1):
            self.put("sphere", f, s * side, y - size / 2, size, size, size, "#17181b")


def hedgehog(it: T, x: float, z: float, turn: float, y: float = 0.0, k: float = 1.0) -> None:
    """24 cm long; 18 parts."""
    b = Body(it, x, y, z, turn, k)
    b.put("shell", -0.015, 0, 0.012, 0.2, 0.135, 0.12, "#6b5240", side=[[0, 0.1, 0.4], [0.25, 0, 0.9], [0.6, 0, 1], [0.9, 0.1, 0.75], [1, 0.25, 0.55]], plan=[[0, 0.4], [0.3, 1], [0.75, 0.95], [1, 0.6]], round=0.5)
    for k, (f, w, h) in enumerate(((0.052, 0.128, 0.112), (0.03, 0.15, 0.128), (0.005, 0.158, 0.137), (-0.02, 0.156, 0.138), (-0.045, 0.144, 0.13), (-0.07, 0.12, 0.112), (-0.095, 0.085, 0.09))):
        rim = []  # a fan of spines right across the back
        for q in range(23):
            a = math.pi * q / 22
            rr = 0.5 if q % 2 == k % 2 else 0.4
            rim.append([round(rr * math.cos(a), 4), round(-0.5 + 2 * rr * math.sin(a), 4)])
        b.put("poly", f, 0, 0.028, 0.012, w, h - 0.028, "#4a382c" if k % 2 else "#7d6450", axis="z", pts=rim)
    b.put("shell", 0.09, 0, 0.018, 0.075, 0.075, 0.062, "#cfae86", side=[[0, 0.05, 1], [0.5, 0.1, 0.75], [1, 0.25, 0.5]], plan=[[0, 1], [0.5, 0.75], [1, 0.25]], round=0.5)
    b.put("sphere", 0.128, 0, 0.032, 0.017, 0.017, 0.017, BLACK)
    b.eyes(0.088, 0.026, 0.06, 0.013)
    for s in (-1, 1):
        b.put("sphere", 0.07, s * 0.036, 0.06, 0.012, 0.024, 0.026, "#b8936c")
        b.put("box", 0.05, s * 0.04, 0, 0.03, 0.02, 0.025, "#b8936c")
        b.put("box", -0.06, s * 0.04, 0, 0.03, 0.02, 0.03, "#b8936c")


def bird(it: T, x: float, y: float, z: float, turn: float, back: str, breast: str, cap: str, k: float = 1.0, legs: float = 0.025, tit: bool = False) -> None:
    """A garden bird, 14 cm from beak to tail at k = 1; 11 parts. `tit`: a white face with a cap, an eye stripe and a small beak."""
    b = Body(it, x, y + legs * 0.9, z, turn, k)
    b.put("shell", 0, 0, 0, 0.09, 0.052, 0.055, back, side=[[0, 0.55, 0.75], [0.3, 0.12, 0.92], [0.65, 0, 1], [0.9, 0.2, 0.95], [1, 0.45, 0.8]], plan=[[0, 0.35], [0.4, 1], [0.8, 0.9], [1, 0.5]], round=0.5)
    b.put("sphere", 0.022, 0, 0.002, 0.052, 0.046, 0.046, breast)
    b.put("sphere", 0.032, 0, 0.036, 0.042, 0.04, 0.04, "#f4f3ec" if tit else cap)
    if tit:
        b.put("sphere", 0.03, 0, 0.06, 0.038, 0.036, 0.02, cap)
        b.put("cyl", 0.0318, 0, 0.0565, 0.0432, 0.0412, 0.0045, "#24344f")
        b.rod((0.048, 0, 0.053), (0.062, 0, 0.051), 0.0055, "#2b2f36")
    else:
        b.put("loft", 0.058, 0, 0.049, 0.02, 0.01, 0.009, "#4a3a22")
    b.rod((-0.03, 0, 0.034), (-0.082, 0, 0.026), 0.007, back, wide=0.022)
    for s in (-1, 1):
        b.put("sphere", -0.01, s * 0.024, 0.014, 0.062, 0.014, 0.034, back)
        b.rod((0.002, s * 0.011, 0.016), (0.004, s * 0.011, -legs / k), 0.005, "#6b4a35")
    b.eyes(0.043, 0.016, 0.06, 0.007)


# ------------------------------------------------------------------------------------------------------ habitats


def hedgehog_house() -> T:
    it = T("hedgehog_house", "Hedgehog house with a tunnel entrance")
    w, d, h = 0.52, 0.4, 0.3
    it.box(-0.04, 0, w, d, 0.012, h - 0.05, CEDAR)
    for k in range(3):
        it.box(-0.04, d / 2 + 0.002, w + 0.002, 0.004, 0.075 + 0.065 * k, 0.005, "#7d4c2c")
    for x in (-0.29, 0.21):
        for z in (-0.19, 0.19):
            it.box(x, z, 0.036, 0.036, 0, h - 0.045, "#8a5533")
    # the hipped roof with turf and leaves on it
    it.loft(-0.04, 0, 0.6, 0.48, h - 0.045, 0.02, "#8a5533")
    it.loft(-0.04, 0, 0.58, 0.46, h - 0.026, 0.1, TURF, tx=-0.04, tz=0, tw=0.36, td=0.1)
    for x, z, y, c in ((-0.18, 0.1, 0.33, "#b8752c"), (0.02, 0.12, 0.32, "#c99a3a"), (0.13, 0.05, 0.33, "#9c4f22"), (-0.07, 0.04, 0.37, "#b8752c")):
        it.p("poly", x, z, 0.09, 0.06, y, 0.02, c, axis="y", rot=60 * round(x * 20) % 360, pts=[[-0.5, 0], [-0.2, -0.42], [0.2, -0.45], [0.5, 0], [0.2, 0.45], [-0.2, 0.42]])
    # the tunnel: an arched porch that runs out to the front
    tz, tx, r = 0.35, -0.1, 0.085
    for s in (-1, 1):
        it.box(tx + s * r, tz, 0.022, 0.32, 0, 0.1, "#8a5533")
    it.poly("z", arc(tx, 0.1, r + 0.011, r - 0.011, 0, 180, 9), tz, 0.32, CEDAR)
    it.poly("z", arc(tx, 0.1, r + 0.022, r - 0.013, 0, 180, 9), tz + 0.165, 0.022, "#8a5533")
    it.box(tx, d / 2 + 0.006, 2 * r - 0.022, 0.006, 0.003, 0.17, "#201a16")
    it.box(tx, tz, 2 * r - 0.01, 0.34, 0, 0.008, SOIL)
    hedgehog(it, 0.13, 0.44, -28)
    it.s_rect(-0.04, 0, 0.6, 0.48)
    it.s_rect(tx, tz, 0.19, 0.32)
    return finish(it, ["wildlife", "hibernation", "nest box", "animal shelter", "habitat"], {"wood": (CEDAR, "wood"), "plant": (TURF, "plant")}, GARDEN)


def hedgehog_fence() -> T:
    it = T("fence_panel_hedgehog_arch", "Fence panel with a hedgehog arch")
    W, H = 1.83, 1.8
    for s in (-1, 1):
        it.box(s * (W / 2 + 0.045), 0, 0.1, 0.1, 0, H + 0.03, PINE_DARK)
        it.loft(s * (W / 2 + 0.045), 0, 0.12, 0.12, H + 0.03, 0.05, PINE_DARK, tx=s * (W / 2 + 0.045), tz=0, tw=0.03, td=0.03)
    # the bottom board with its arch, off to one side
    ax, r, bh = -0.4, 0.085, 0.27
    arch = [(ax + r * math.cos(math.radians(a)), 0.07 + r * math.sin(math.radians(a))) for a in range(0, 181, 20)]
    it.poly("z", [(W / 2, 0), (W / 2, bh), (-W / 2, bh), (-W / 2, 0), (ax - r, 0), *arch[::-1], (ax + r, 0)], 0, 0.034, PINE_DARK)
    it.poly("z", arc(ax, 0.07, r + 0.026, r - 0.002, 0, 180, 9), 0.022, 0.02, CREAM)
    for s in (-1, 1):
        it.box(ax + s * (r + 0.012), 0.022, 0.028, 0.02, 0, 0.071, CREAM)
    it.box(ax, 0.02, 0.2, 0.012, 0.195, 0.055, CREAM)  # the little sign with three paw dots
    for k in (-1, 0, 1):
        it.sphere(ax + 0.045 * k, 0.026, 0.024, 0.008, 0.212, 0.022, "#6b5240")
    n = 11
    for k in range(n):
        w = W / n
        it.box(-W / 2 + w * (k + 0.5), 0.012 if k % 2 else -0.004, w + 0.03 if k % 2 else w, 0.018, bh - 0.005, H - bh - 0.03, PINE if k % 2 else "#a88050")
    for y in (bh + 0.12, H / 2 + 0.13, H - 0.17):
        it.box(0, -0.034, W, 0.045, y, 0.07, PINE_DARK)
    it.box(0, 0.0, W, 0.07, H - 0.037, 0.035, PINE_DARK)
    hedgehog(it, ax + 0.005, 0.03, -12, k=0.95)
    it.s_rect(0, 0, W, 0.05, True)
    for s in (-1, 1):
        it.s_rect(s * (W / 2 + 0.045), 0, 0.1, 0.1)
    return finish(it, ["hedgehog highway", "wildlife gap", "closeboard", "timber fence", "hedgehog hole"], {"wood": (PINE, "wood"), "body": (PINE_DARK, "frame")}, GARDEN)


def house_front(w: float, wall: float, top: float) -> list[tuple[float, float]]:
    return [(-w / 2, 0), (w / 2, 0), (w / 2, wall), (0, top), (-w / 2, wall)]


def bee_hotel() -> T:
    it = T("bee_hotel_bamboo", "Solitary bee hotel with bamboo tubes")
    w, d, wall, top = 0.27, 0.15, 0.25, 0.37
    it.poly("z", house_front(w, wall, top), 0.006, 0.012, CEDAR)  # back
    it.box(0, d / 2, w, d, 0, 0.016, CEDAR)
    for s in (-1, 1):
        it.box(s * (w / 2 - 0.007), d / 2, 0.015, d, 0.016, wall - 0.01, CEDAR)
        it.rod((s * (w / 2 + 0.035), wall - 0.021, 0.085), (0, top + 0.012, 0.085), 0.018, "#6f7f56", wide=0.19)
    it.cylz(0, 0.085, 0.192, 0.02, top + 0.013, "#5d6b48")
    # the bamboo: canes packed like honeycomb, some already sealed with mud
    dia, row = 0.053, 0
    y = 0.016 + dia / 2
    count = 0
    while y + dia / 2 < top - 0.02:
        n = 4 if row % 2 == 0 else 5
        for k in range(n):
            x = (k - (n - 1) / 2) * dia * 1.03
            if abs(x) + dia / 2 > w / 2 - 0.012 or (y > wall - 0.02 and abs(x) > (top - y - 0.02) * (w / 2) / (top - wall) - dia / 2):
                continue
            z1 = 0.128 + 0.006 * ((count * 5) % 3)
            it.cylz(x, z1 / 2 + 0.005, z1 - 0.01, dia, y, (STRAW, "#c9a552", "#dcc27a")[count % 3])
            it.cylz(x, z1 - 0.004, 0.01, dia * 0.56, y, "#8b6b47" if count % 6 == 4 else "#2b2018")
            count += 1
        y += dia * 0.9
        row += 1
    it.box(0, 0.016, 0.05, 0.006, top + 0.02, 0.03, STEEL_DARK)
    it.s_rect(0, 0.075, w, 0.15)
    it.s_line(0, 0, 0, 0.17)
    return finish(it, ["insect house", "mason bee", "pollinators", "wildlife", "bug house"], {"wood": (CEDAR, "wood")}, GARDEN, mount="wall", wall_y=1.3)


def bat_box() -> T:
    it = T("bat_box_landing_board", "Bat roost box with a landing board")
    w = 0.3
    it.box(0, 0.011, w - 0.02, 0.022, 0.0, 0.7, PINE_DARK)  # the back board runs on below: the landing board
    for k in range(8):
        it.box(0, 0.0235, w - 0.05, 0.005, 0.018 + 0.022 * k, 0.007, "#5e4429")  # grooves to cling to
    for s in (-1, 1):
        it.poly("x", [(0.02, 0.2), (0.11, 0.2), (0.11, 0.56), (0.02, 0.63)], s * (w / 2 - 0.011), 0.022, OAK)
    it.box(0, 0.115, w, 0.02, 0.2, 0.225, OAK)
    it.box(0, 0.115, w, 0.02, 0.437, 0.125, OAK)
    it.box(0, 0.108, w - 0.02, 0.012, 0.42, 0.02, "#241c15")  # vent gap
    it.box(0, 0.062, w - 0.05, 0.012, 0.21, 0.35, "#3b2c1d")  # inner partition of the roost
    it.box(0, 0.085, w - 0.05, 0.03, 0.215, 0.33, "#241c15")
    it.rod((0, 0.645, 0.0), (0, 0.565, 0.16), 0.02, CHARCOAL, wide=w + 0.05)
    # a bat silhouette on the front
    half = [(0, 0.045), (0.012, 0.062), (0.018, 0.042), (0.045, 0.058), (0.095, 0.035), (0.082, 0.012), (0.06, 0.02), (0.045, -0.002), (0.025, 0.01), (0, -0.018)]
    bat = half + [(-a, c) for a, c in half[-2:0:-1]]
    it.poly("z", [(a, c + 0.485) for a, c in bat], 0.128, 0.008, "#241c15")
    for y in (0.03, 0.67):
        it.cylz(0, 0.026, 0.01, 0.018, y if y > 0.5 else 0.19, STEEL)
    it.s_rect(0, 0.065, w, 0.13, True)
    it.s_rect(0, 0.08, w + 0.05, 0.16)
    return finish(it, ["bat house", "wildlife", "roosting", "nesting box", "conservation"], {"wood": (OAK, "wood"), "accent": (PINE_DARK, "second")}, GARDEN, mount="wall", wall_y=2.6)


def swift_brick() -> T:
    it = T("swift_brick_wall", "Swift brick built into a wall")
    bw, bh, m = 0.215, 0.065, 0.01
    it.box(0, 0.045, 0.7, 0.09, 0, 0.535, "#c9c1b2")  # mortar
    reds = ("#a9543c", "#b4614a", "#9b4a35", "#b05a40")
    n = 0
    for r in range(7):
        y = m + r * (bh + m)
        shift = 0 if r % 2 else 0.5
        for k in range(-2, 4):
            x0 = (k - 0.5 + shift) * (bw + m) - (bw + m) / 2
            lo, hi = max(x0, -0.353), min(x0 + bw, 0.353)
            if r in (3, 4) and lo < 0.165 and hi > -0.165:  # room for the swift brick
                if lo < -0.175:
                    hi = -0.175
                elif hi > 0.175:
                    lo = 0.175
                else:
                    continue
            if hi - lo < 0.02:
                continue
            n += 1
            it.box((lo + hi) / 2, 0.052, hi - lo, 0.1, y, bh, reds[(n * 7 + r) % 4])
    y0 = m + 3 * (bh + m)
    it.box(0, 0.053, 0.33, 0.106, y0, 0.14, "#d9c7a4")
    # the entrance: a low half-round slot with a lip
    ex = 0.075
    it.poly("z", [(ex + 0.044 * math.cos(math.radians(a)), y0 + 0.03 + 0.04 * math.sin(math.radians(a))) for a in range(0, 181, 20)], 0.107, 0.006, "#1c1613")
    it.poly("z", arc(ex, y0 + 0.03, 0.054, 0.043, 0, 180, 8), 0.11, 0.012, "#b7a481")
    it.box(ex, 0.116, 0.115, 0.022, y0 + 0.018, 0.012, "#b7a481")
    # a swift on its way in: sickle wings and a forked tail
    sx, sy = -0.07, y0 + 0.085
    dark = "#3d3530"
    it.p("sphere", sx, 0.125, 0.085, 0.036, sy - 0.016, 0.034, dark)
    it.sphere(sx + 0.043, 0.125, 0.034, 0.032, sy - 0.012, 0.03, dark)
    it.sphere(sx + 0.05, 0.136, 0.018, 0.014, sy - 0.012, 0.014, "#e8e0d2")
    wing = [(sx + 0.022, sy), (sx + 0.018, sy + 0.05), (sx - 0.02, sy + 0.1), (sx - 0.075, sy + 0.13), (sx - 0.03, sy + 0.07), (sx - 0.018, sy)]
    it.poly("z", wing, 0.128, 0.007, dark)
    it.poly("z", [(a, 2 * sy - c) for a, c in wing], 0.128, 0.007, "#4a413b")
    it.poly("z", [(sx - 0.035, sy + 0.009), (sx - 0.09, sy + 0.022), (sx - 0.065, sy), (sx - 0.09, sy - 0.022), (sx - 0.035, sy - 0.009)], 0.125, 0.008, dark)
    it.s_rect(0, 0.05, 0.7, 0.1)
    it.s_rect(0, 0.05, 0.33, 0.1, True)
    return finish(it, ["nest box", "bird box", "nesting", "wildlife", "masonry"], {"pot": ("#d9c7a4", "main")}, GARDEN, mount="wall", wall_y=2.4)


def robin_box() -> T:
    it = T("nest_box_open_front", "Open-front robin nest box")
    w, d = 0.19, 0.16
    it.box(0, 0.009, 0.13, 0.018, 0, 0.4, "#8a5533")
    it.box(0, 0.024, w, 0.016, 0.06, 0.26, CEDAR)
    for s in (-1, 1):
        it.poly("x", [(0.018, 0.06), (d, 0.06), (d, 0.265), (0.018, 0.325)], s * (w / 2 - 0.008), 0.016, CEDAR)
    it.box(0, d / 2 + 0.01, w - 0.034, d - 0.024, 0.06, 0.016, CEDAR)
    it.box(0, d + 0.004, w, 0.016, 0.06, 0.1, CEDAR)  # half-height front
    it.box(0, d + 0.009, w + 0.012, 0.024, 0.157, 0.012, "#8a5533")
    it.rod((0, 0.345, 0.0), (0, 0.268, 0.215), 0.018, CHARCOAL, wide=w + 0.05)
    # the nest of moss and straw, eggs, and the robin
    it.lathe(0, 0.085, 0.15, 0.12, 0.07, 0.105, "#7a5b34", [[0.8, 0], [1, 0.5], [1, 0.85], [0.85, 1], [0.6, 0.8], [0, 0.72]])
    for k in range(7):
        a = TAU * k / 7
        x, z = 0.055 * math.cos(a), 0.085 + 0.045 * math.sin(a)
        it.rod((x, 0.158, z), (x + 0.03 * math.sin(a), 0.178, z + 0.02 * math.cos(a) + 0.004), 0.006, MOSS if k % 2 else STRAW)
    bird(it, 0.03, 0.166, d + 0.009, -25, "#8a6a48", "#d9622e", "#d9622e", k=1.05)
    for y in (0.025, 0.375):
        it.cylz(0, 0.021, 0.008, 0.016, y, STEEL)
    it.s_rect(0, 0.085, w, 0.17)
    it.s_rect(0, 0.108, w + 0.05, 0.215)
    return finish(it, ["bird house", "bird box", "nesting", "redbreast", "wildlife"], {"wood": (CEDAR, "wood")}, GARDEN, mount="wall", wall_y=1.7)


def owl_box() -> T:
    it = T("owl_box_post", "Owl box on a timber post")
    y0, w, d, h = 1.95, 0.52, 0.42, 0.5
    it.box(0, -0.05, 0.14, 0.14, 0, y0 + 0.02, PINE_DARK)
    for s in (-1, 1):
        it.rod((s * 0.05, 1.55, -0.05), (s * 0.23, y0 + 0.005, -0.05), 0.06, PINE_DARK)
        it.rod((0, 1.62, -0.05 + s * 0.05), (0, y0 + 0.005, -0.05 + s * 0.17), 0.05, PINE_DARK)
        it.rod((s * 0.05, 0.42, -0.05), (s * 0.32, 0.0, -0.05), 0.06, PINE_DARK)
    it.box(0, 0, w + 0.02, d + 0.02, y0, 0.025, "#8a5533")
    # box: three walls and a front with its big square hole
    it.box(0, -d / 2 + 0.01, w, 0.02, y0 + 0.024, h - 0.03, CEDAR)
    for s in (-1, 1):
        it.box(s * (w / 2 - 0.01), 0, 0.02, d - 0.04, y0 + 0.024, h - 0.03, CEDAR)
    fz = d / 2 - 0.01
    hole, hy = 0.15, y0 + 0.27
    hx = -0.09
    it.box(0, fz, w, 0.02, y0 + 0.024, hy - y0 - 0.024, CEDAR)
    it.box(0, fz, w, 0.02, hy + hole, y0 + h - 0.006 - hy - hole, CEDAR)
    lw = hx - hole / 2 + w / 2
    it.box(-w / 2 + lw / 2, fz, lw, 0.02, hy, hole, CEDAR)
    rw = w / 2 - hx - hole / 2
    it.box(w / 2 - rw / 2, fz, rw, 0.02, hy, hole, CEDAR)
    it.box(0, 0.1, w - 0.05, 0.01, y0 + 0.03, h - 0.05, "#2b211a")
    for s in (-1, 1):  # pitched roof
        it.rod((s * 0.33, y0 + h - 0.045, 0.02), (0, y0 + h + 0.14, 0.02), 0.024, "#5f6d50", wide=d + 0.14)
    it.poly("z", [(-w / 2, y0 + h - 0.008), (w / 2, y0 + h - 0.008), (0, y0 + h + 0.13)], fz - 0.004, 0.02, "#8a5533")
    it.poly("z", [(-w / 2, y0 + h - 0.008), (w / 2, y0 + h - 0.008), (0, y0 + h + 0.13)], -fz, 0.02, "#8a5533")
    # the landing ledge and a barn owl on it
    ly = y0 + 0.2
    it.box(0, fz + 0.085, w, 0.15, ly, 0.02, "#8a5533")
    ox, oz = 0.12, fz + 0.09
    it.lathe(ox, oz, 0.16, 0.13, ly + 0.025, 0.21, "#f1e8d8", [[0.45, 0], [0.8, 0.15], [1, 0.5], [0.85, 0.85], [0.5, 1], [0, 1]])
    for s in (-1, 1):
        it.sphere(ox + s * 0.068, oz - 0.012, 0.04, 0.11, ly + 0.03, 0.18, "#c9985a")
        it.sphere(ox + s * 0.026, oz + 0.068, 0.018, 0.01, ly + 0.265, 0.018, "#17181b")
        it.box(ox + s * 0.022, oz + 0.02, 0.022, 0.045, ly + 0.018, 0.014, "#d8b27a")
    it.sphere(ox, oz, 0.135, 0.11, ly + 0.205, 0.125, "#c9985a")
    for s in (-1, 1):  # the heart-shaped face
        it.p("sphere", ox + s * 0.024, oz + 0.043, 0.062, 0.05, ly + 0.222, 0.09, "#fbf5ea")
    it.loft(ox, oz + 0.07, 0.012, 0.014, ly + 0.236, 0.026, "#d9a54a")
    it.s_rect(0, 0.02, 0.66, 0.56)
    it.s_rect(0, -0.05, 0.14, 0.14, True)
    return finish(it, ["barn owl", "nest box", "bird box", "wildlife", "nesting"], {"wood": (CEDAR, "wood"), "accent": (PINE_DARK, "second")}, GARDEN)


def bug_hotel() -> T:
    it = T("bug_hotel_pallets", "Bug hotel made from stacked pallets")
    W, D, lh = 1.0, 0.5, 0.21
    for lv in range(5):
        y = lv * lh
        it.box(0, 0, W, D, y, 0.024, PINE_DARK)
        if lv < 4:
            for x in (-0.44, 0.0, 0.44):
                it.box(x, 0, 0.1, D - 0.03, y + 0.022, lh - 0.02, PINE)
    z = 0.09
    # bottom left: logs with drilled holes; bottom right: bricks
    for x, dy, dia in ((-0.33, 0.0, 0.1), (-0.225, 0.0, 0.105), (-0.115, 0.0, 0.11), (-0.225, 0.095, 0.075)):
        yy = 0.026 + dia / 2 + dy
        it.cylz(x, z, 0.3, dia, yy, BARK)
        it.cylz(x, z + 0.003, 0.302, dia * 0.8, yy, CUT)
    for k in range(4):
        it.box(0.14 + 0.16 * (k % 2), z, 0.145, 0.26 - 0.02 * (k % 2), 0.026 + 0.08 * (k // 2), 0.074, "#a9543c" if k % 3 else "#b86a50")
    # second floor: bamboo and pine cones
    for r in range(2):
        for k in range(4):
            it.cylz(0.105 + 0.075 * k + 0.02 * (r % 2), z + 0.01 * ((k + r) % 2), 0.28, 0.078, lh + 0.063 + 0.073 * r, STRAW if (k + r) % 2 else "#b9964a")
    for x, dy in ((-0.33, 0), (-0.22, 0), (-0.11, 0), (-0.22, 0.085)):
        it.lathe(x, z + 0.05, 0.11, 0.13, lh + 0.024 + dy, 0.095, "#6e4a2c", [[0.3, 0], [0.9, 0.12], [0.75, 0.3], [1, 0.34], [0.72, 0.55], [0.85, 0.6], [0.4, 0.85], [0, 1]])
    # third floor: straw behind slats, and clay pots on their sides
    it.box(-0.22, 0.04, 0.335, 0.36, 2 * lh + 0.024, 0.18, STRAW)
    for k in range(3):
        it.box(-0.31 + 0.09 * k, 0.225, 0.03, 0.012, 2 * lh + 0.022, 0.19, PINE_DARK)
    for x in (0.135, 0.3):
        it.cylz(x, z + 0.02, 0.26, 0.15, 2 * lh + 0.1, TERRACOTTA)
        it.cylz(x, z + 0.14, 0.05, 0.17, 2 * lh + 0.1125, TERRACOTTA)
        it.cylz(x, z + 0.142, 0.05, 0.125, 2 * lh + 0.1125, "#3a2018")
    # top floor: split wood and moss
    for k in range(4):
        it.box(-0.33 + 0.075 * k, z - 0.01 * (k % 2), 0.066, 0.29, 3 * lh + 0.024, 0.15 + 0.012 * (k % 3), (CUT, "#b98d58")[k % 2])
    it.rbox(0.22, 0.05, 0.33, 0.36, 3 * lh + 0.022, 0.15, MOSS, r=0.35)
    # the green roof
    it.box(0, 0, W + 0.1, D + 0.08, 4 * lh + 0.024, 0.03, PINE_DARK)
    it.rbox(0, 0, W + 0.06, D + 0.04, 4 * lh + 0.05, 0.06, TURF, r=0.45)
    it.s_rect(0, 0, W + 0.1, D + 0.08)
    it.s_rect(0, 0, W, D)
    return finish(it, ["insect hotel", "wildlife stack", "beetles", "ladybird", "habitat"], {"wood": (PINE, "wood"), "accent": (PINE_DARK, "second")}, GARDEN)


def frog_shelter() -> T:
    it = T("frog_shelter_pot", "Frog shelter under a broken pot")
    it.lathe(0, 0, 0.62, 0.5, 0, 0.035, SOIL, [[1, 0], [0.92, 0.6], [0.7, 1], [0, 1]])
    # half a flower pot on its side: hollow hoops that grow towards the mouth, broken unevenly
    for k, (ro, end) in enumerate(((0.117, 190), (0.126, 190), (0.135, 158))):
        it.poly("z", arc(-0.03, 0.045, ro, ro - 0.016, -10, end, 10), -0.108 + 0.09 * k, 0.092, TERRACOTTA)
    it.poly("z", arc(-0.03, 0.045, 0.158, 0.128, 2, 126, 9), 0.135, 0.045, "#c97a55")  # what is left of the rim
    it.cylz(-0.03, -0.15, 0.014, 0.226, 0.113, TERRACOTTA)
    # shards and pebbles
    it.p("poly", 0.2, 0.13, 0.09, 0.07, 0.03, 0.013, TERRACOTTA, axis="y", rot=25, pts=[[-0.5, -0.4], [0.1, -0.5], [0.5, 0.1], [0, 0.5]])
    it.p("poly", -0.17, 0.17, 0.06, 0.05, 0.028, 0.013, "#c97a55", axis="y", rot=80, pts=[[-0.5, -0.3], [0.4, -0.5], [0.3, 0.5]])
    for x, z, w, c in ((0.15, -0.02, 0.1, "#8f938f"), (0.21, 0.05, 0.065, "#a9aaa2"), (-0.2, 0.06, 0.09, "#9a9d98"), (-0.23, -0.02, 0.07, "#7f8480"), (0.1, -0.13, 0.08, "#8f938f")):
        it.sphere(x, z, w, w * 0.8, 0.02, w * 0.6, c)
    it.sphere(-0.05, -0.05, 0.12, 0.1, 0.145, 0.03, MOSS)
    # fern fronds behind
    for a in (20, 60, 100, 140, 175):
        c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
        base = (0.19, 0.03, -0.12)
        mid = (0.19 + 0.05 * c, 0.15, -0.12 - 0.03 * s)
        it.rod(base, mid, 0.012, GREEN_DARK, wide=0.022)
        it.rod(mid, (0.19 + 0.14 * c, 0.18, -0.12 - 0.07 * s), 0.008, LEAF, wide=0.05)
    # the frog in the doorway
    b = Body(it, 0.0, 0.032, 0.16, -18)
    skin = "#6f9a3c"
    b.put("shell", 0, 0, 0.0, 0.09, 0.062, 0.05, skin, side=[[0, 0, 0.45], [0.35, 0, 0.85], [0.7, 0.2, 1], [1, 0.45, 0.75]], plan=[[0, 0.5], [0.35, 1], [0.75, 0.9], [1, 0.5]], round=0.5)
    b.put("sphere", 0.012, 0, 0.004, 0.05, 0.048, 0.03, "#d9dba0")
    for s in (-1, 1):
        b.put("sphere", 0.022, s * 0.019, 0.04, 0.018, 0.018, 0.018, skin)
        b.put("sphere", 0.028, s * 0.023, 0.044, 0.01, 0.01, 0.011, "#17181b")
        b.put("sphere", -0.02, s * 0.036, 0.0, 0.055, 0.022, 0.026, "#5f8a33")
        b.rod((0.025, s * 0.024, 0.02), (0.036, s * 0.034, 0.002), 0.009, "#5f8a33")
        b.put("box", 0.01, s * 0.045, 0.0, 0.035, 0.018, 0.005, "#5f8a33")
    it.s_circle(0, 0, 0.24)
    it.s_rect(-0.03, 0, 0.27, 0.3)
    return finish(it, ["toad house", "wildlife", "amphibian", "terracotta", "pond life"], {"pot": (TERRACOTTA, "pot")}, GARDEN)


def log_pile() -> T:
    it = T("log_pile_mossy", "Log pile with bark and moss")
    dia = 0.17
    rows = ((-0.36, -0.12, 0.12, 0.36), (-0.24, 0.0, 0.24), (-0.11, 0.13))
    y = dia * 0.62
    for r, xs in enumerate(rows):
        for k, x in enumerate(xs):
            dd = 0.235 - 0.02 * ((k + r) % 3)
            log(it, "z", x, dd / 2 + r * 0.185 if r == 0 else y + r * 0.163, 0.02 * ((k * 2 + r) % 3 - 1), 0.78 - 0.05 * ((k + r) % 2), dd, (BARK, "#745a45", "#5d4838")[(k + 2 * r) % 3])
    # moss on the shoulders of the logs
    for x, z, yy, w, d in ((-0.36, 0.12, 0.185, 0.16, 0.34), (-0.26, 0.22, 0.355, 0.15, 0.2), (0.24, -0.02, 0.365, 0.17, 0.36), (0.13, 0.17, 0.535, 0.16, 0.26), (-0.11, -0.12, 0.525, 0.15, 0.3)):
        it.sphere(x, z, w, d, yy, 0.055, MOSS if x < 0 else "#7c9c42")
    # bracket fungi and toadstools
    for x, yy, w in ((-0.27, 0.3, 0.09), (-0.2, 0.34, 0.07)):
        it.lathe(x, 0.4, w, 0.07, yy, 0.022, "#d9a86a", [[0.7, 0], [1, 0.5], [0.8, 1], [0, 1]])
    for x, z, h in ((0.49, 0.28, 0.1), (0.54, 0.2, 0.07), (-0.5, 0.3, 0.08)):
        it.cyl(x, z, 0.018, 0.018, 0, h, CREAM)
        it.lathe(x, z, 0.07, 0.07, h - 0.012, 0.035, "#b8633a", [[1, 0], [0.9, 0.5], [0.5, 0.9], [0, 1]])
    for a in (15, 60, 115, 160):  # a fern at the side
        c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
        mid = (0.5 + 0.07 * c, 0.2, -0.2 + 0.07 * s)
        it.rod((0.5, 0.0, -0.2), mid, 0.014, GREEN_DARK, wide=0.03)
        it.rod(mid, (0.5 + 0.2 * c, 0.235, -0.2 + 0.2 * s), 0.01, LEAF, wide=0.075)
    it.s_rect(0, 0, 0.95, 0.76)
    for x in rows[0]:
        it.s_line(x, -0.38, x, 0.38)
    return finish(it, ["beetle bank", "wildlife", "dead wood", "habitat", "stag beetle"], {"wood": (BARK, "wood"), "plant": (MOSS, "plant")}, GARDEN)


# ------------------------------------------------------------------------------------------------- feeding and pets


def window_feeder() -> T:
    it = T("bird_feeder_window", "Window-mounted bird feeder with suction cups")
    w, d = 0.3, 0.12
    it.box(0, 0.016, w, 0.006, 0.02, 0.22, GLASS)
    for x in (-0.11, 0, 0.11):  # suction cups with their knobs
        it.cylz(x, 0.007, 0.014, 0.05, 0.215, "#cfe0e6")
        it.cylz(x, 0.022, 0.022, 0.022, 0.215, "#8fb3c0")
    for s in (-1, 1):
        it.poly("x", [(0.013, 0.02), (d + 0.013, 0.02), (d + 0.013, 0.07), (0.07, 0.165), (0.013, 0.185)], s * (w / 2 - 0.003), 0.006, GLASS)
    it.box(0, 0.077, w + 0.004, d + 0.01, 0.01, 0.012, GREEN)
    it.box(0, d + 0.016, w + 0.004, 0.01, 0.01, 0.045, GREEN)
    for s in (-1, 1):
        it.box(s * (w / 2 + 0.003), 0.077, 0.008, d + 0.01, 0.01, 0.045, GREEN)
    it.box(0, 0.075, 0.006, d - 0.01, 0.02, 0.035, GREEN_DARK)
    it.box(-0.075, 0.072, 0.14, 0.1, 0.021, 0.022, SEED)
    it.box(0.075, 0.072, 0.14, 0.1, 0.021, 0.018, "#4a3f35")
    for k, (x, z) in enumerate(((-0.11, 0.05), (-0.07, 0.09), (-0.04, 0.05), (0.05, 0.095), (0.1, 0.06), (0.06, 0.05))):
        it.sphere(x, z, 0.016, 0.011, 0.036, 0.012, "#e6c98a" if k < 3 else "#2b2622")
    it.rod((0, 0.196, 0.01), (0, 0.15, d + 0.05), 0.008, GREEN, wide=w + 0.05)
    it.cylx(0, d + 0.03, w, 0.012, 0.045, OAK)
    for s in (-1, 1):
        it.box(s * 0.13, d + 0.024, 0.01, 0.016, 0.036, 0.014, GREEN)
    bird(it, 0.03, 0.046, d + 0.03, -62, "#5b86a0", "#ecd25a", "#2f6fb5", k=1.0, tit=True)
    it.s_rect(0, 0.07, w, 0.14)
    it.s_line(-0.15, 0.143, 0.15, 0.143)
    return finish(it, ["window feeder", "clear", "blue tit", "seed tray", "bird watching"], {"body": (GREEN, "main")}, ("garden", "balcony", "conservatory"), mount="wall", wall_y=1.35)


def hanging_feeder() -> T:
    it = T("bird_feeder_squirrel_guard", "Hanging seed feeder with a squirrel guard")
    z = 0.27
    it.box(0, 0.006, 0.05, 0.012, 0.5, 0.26, BLACK)
    it.box(0, z / 2 + 0.01, 0.018, z + 0.03, 0.72, 0.018, BLACK)
    it.poly("x", band(bezier((0.01, 0.53), (0.13, 0.56), (0.2, 0.72), 6), 0.014), 0, 0.014, BLACK)
    it.poly("x", band([(z + 0.02, 0.728), (z + 0.045, 0.74), (z + 0.045, 0.765)], 0.014), 0, 0.016, BLACK)
    it.cyl(0, z, 0.008, 0.008, 0.6, 0.125, STEEL)
    # the guard: a wide smooth dome a squirrel slides off
    it.lathe(0, z, 0.4, 0.4, 0.5, 0.12, GREEN, [[1, 0], [0.98, 0.12], [0.8, 0.5], [0.45, 0.82], [0.12, 0.95], [0, 1]])
    it.cyl(0, z, 0.403, 0.403, 0.498, 0.01, GREEN_DARK)
    # the seed tube
    it.cyl(0, z, 0.012, 0.012, 0.42, 0.1, STEEL)
    it.lathe(0, z, 0.105, 0.105, 0.42, 0.035, GREEN, [[1, 0], [1, 0.4], [0.5, 1], [0, 1]])
    it.cyl(0, z, 0.09, 0.09, 0.09, 0.34, GLASS)
    it.cyl(0, z, 0.08, 0.08, 0.095, 0.26, SEED)
    it.cyl(0, z, 0.105, 0.105, 0.07, 0.03, GREEN)
    it.lathe(0, z, 0.24, 0.24, 0.045, 0.028, GREEN, [[0, 0], [0.8, 0], [1, 0.6], [1, 1], [0.94, 1], [0.8, 0.4], [0, 0.4]])
    it.cyl(0, z, 0.03, 0.03, 0.03, 0.05, BLACK)
    for y in (0.15, 0.27):
        for a in (0, 90, 180):
            c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
            it.p("box", 0.046 * c, z + 0.046 * s, 0.012, 0.034, y, 0.034, "#2b2622", rot=a)
            it.rod((0.04 * c, y - 0.008, z + 0.04 * s), (0.1 * c, y - 0.008, z + 0.1 * s), 0.009, OAK)
            it.p("box", 0.05 * c, z + 0.05 * s, 0.02, 0.046, y + 0.034, 0.008, GREEN, rot=a)
    bird(it, 0.105, 0.265, z, 90, "#5d7a3f", "#e4cf52", "#26282b", k=0.85)
    bird(it, -0.1, 0.145, z, -90, "#a8794a", "#dcae84", "#8d98a5", k=0.85)
    it.s_circle(0, z, 0.2)
    it.s_line(0, 0, 0, z)
    return finish(it, ["squirrel proof", "baffle", "bird feeder", "nuts", "great tit"], {"body": (GREEN, "main"), "metal": (BLACK, "metal")}, ("garden", "balcony"), mount="wall", wall_y=1.45)


def ground_feeder() -> T:
    it = T("bird_feeder_ground_cage", "Ground bird feeder with a protective cage")
    s, h = 0.29, 0.3
    for sx in (-1, 1):
        for sz in (-1, 1):
            it.cyl(sx * s, sz * s, 0.016, 0.016, 0, h, GREEN_DARK)
            it.sphere(sx * s, sz * s, 0.026, 0.026, h - 0.012, 0.026, GREEN_DARK)
    t = 0.007
    for e in (-1, 1):
        for y in (0.055, h - 0.01):
            it.box(0, e * s, 2 * s, 0.01, y, 0.01, GREEN_DARK)
            it.box(e * s, 0, 0.01, 2 * s, y, 0.01, GREEN_DARK)
        for k in range(6):
            u = -0.207 + 0.083 * k
            if e > 0 or k % 2:
                it.cyl(u, e * s, t, t, 0.0, h - 0.004, GREEN)
            if k % 2 == 0:
                it.cyl(e * s, u + 0.04, t, t, 0.0, h - 0.004, GREEN)
    for k in range(5):  # bars over the top
        it.cylx(0, -0.193 + 0.0965 * k, 2 * s, t, h - 0.005, GREEN)
        if k in (1, 3):
            it.cylz(-0.193 + 0.0965 * k, 0, 2 * s, t, h - 0.001, GREEN)
    # the mesh tray with seed, and two diners
    it.box(0, 0, 0.44, 0.44, 0.062, 0.012, "#8f979d")
    for e in (-1, 1):
        it.box(0, e * 0.22, 0.45, 0.012, 0.06, 0.03, PINE)
        it.box(e * 0.22, 0, 0.012, 0.43, 0.06, 0.03, PINE)
        it.cylx(0, e * 0.15, 2 * s, 0.01, 0.06, GREEN_DARK)
    it.lathe(0.02, 0.02, 0.3, 0.26, 0.073, 0.025, SEED, [[1, 0], [0.6, 0.8], [0, 1]])
    bird(it, -0.08, 0.082, 0.07, -35, "#9a7048", "#e08a52", "#8d9aa8", k=1.1)
    it.s_rect(0, 0, 2 * s, 2 * s)
    for k in range(5):
        it.s_line(-s, -0.193 + 0.0965 * k, s, -0.193 + 0.0965 * k)
    return finish(it, ["squirrel proof", "seed tray", "sparrow", "robin", "wire guard"], {"metal": (GREEN, "metal"), "wood": (PINE, "wood")}, GARDEN)


def squirrel(it: T, x: float, y: float, z: float, turn: float, k: float = 1.0) -> None:
    """A red squirrel that sits and eats, 21 cm tall; 17 parts."""
    b = Body(it, x, y, z, turn, k)
    fur, light = "#b5602e", "#f0e4cf"
    b.put("lathe", 0, 0, 0, 0.09, 0.08, 0.12, fur, profile=[[0.6, 0], [1, 0.25], [0.95, 0.5], [0.65, 0.85], [0.4, 1], [0, 1]])
    b.put("sphere", 0.021, 0, 0.018, 0.055, 0.054, 0.085, light)
    b.put("sphere", 0.022, 0, 0.108, 0.066, 0.052, 0.054, fur)
    b.put("sphere", 0.05, 0, 0.112, 0.026, 0.03, 0.026, light)
    b.put("sphere", 0.061, 0, 0.124, 0.009, 0.01, 0.009, "#2a1a14")
    b.eyes(0.038, 0.022, 0.14, 0.011)
    for s in (-1, 1):
        b.rod((0.01, s * 0.018, 0.15), (0.004, s * 0.022, 0.188), 0.013, fur)
        b.put("sphere", 0.008, s * 0.036, 0, 0.075, 0.032, 0.06, fur)
        b.put("box", 0.04, s * 0.028, 0, 0.05, 0.018, 0.01, fur)
        b.rod((0.02, s * 0.03, 0.09), (0.058, s * 0.01, 0.082), 0.014, fur)
    b.put("sphere", 0.062, 0, 0.074, 0.02, 0.024, 0.02, "#a87a48")
    # the tail stands up behind and curls over
    b.put("sphere", -0.05, 0, 0.0, 0.045, 0.045, 0.1, "#a85526")
    b.put("sphere", -0.062, 0, 0.055, 0.05, 0.058, 0.11, "#a85526")
    b.put("sphere", -0.05, 0, 0.125, 0.058, 0.055, 0.07, "#c4713a")


def squirrel_box() -> T:
    it = T("squirrel_feeder_box", "Squirrel feeding box with a lifting lid")
    w, d = 0.2, 0.15
    it.box(0, 0.009, 0.16, 0.018, 0, 0.42, "#8a5533")
    it.box(0, 0.15, w + 0.06, 0.29, 0.05, 0.018, CEDAR)  # the platform to sit on
    it.box(0, 0.029, w, 0.02, 0.066, 0.27, CEDAR)
    for s in (-1, 1):
        it.poly("x", [(0.018, 0.066), (d, 0.066), (d, 0.265), (0.018, 0.335)], s * (w / 2 - 0.008), 0.016, CEDAR)
        it.box(s * 0.078, d + 0.004, 0.03, 0.012, 0.066, 0.2, CEDAR)
    it.box(0, d - 0.004, w - 0.034, 0.005, 0.085, 0.17, GLASS)
    it.box(0, 0.09, w - 0.034, 0.1, 0.067, 0.125, "#c79a5c")
    for k, (x, y) in enumerate(((-0.05, 0.1), (-0.015, 0.12), (0.03, 0.1), (0.05, 0.14), (-0.035, 0.155), (0.008, 0.16))):  # nuts behind the pane
        it.sphere(x, 0.138, 0.034, 0.018, y - 0.015, 0.024, ("#d9b070", "#b98548")[k % 2])
    # the lid, lifted on its hinge
    it.cylx(0, 0.03, w + 0.02, 0.014, 0.345, STEEL_DARK)
    it.rod((0, 0.35, 0.028), (0, 0.465, 0.16), 0.016, "#8a5533", wide=w + 0.05)
    it.rod((0.085, 0.3, 0.1), (0.085, 0.42, 0.115), 0.007, STEEL)
    squirrel(it, 0.0, 0.068, 0.235, -30, 0.95)
    for y in (0.025, 0.395):
        it.cylz(0, 0.021, 0.008, 0.016, y, STEEL)
    it.s_rect(0, 0.08, w, 0.15)
    it.s_rect(0, 0.15, w + 0.06, 0.29)
    return finish(it, ["squirrel feeder", "peanuts", "red squirrel", "hazelnuts", "wildlife"], {"wood": (CEDAR, "wood")}, GARDEN, mount="wall", wall_y=1.4)


def butterfly(it: T, x: float, y: float, z: float, turn: float, color: str, edge: str, k: float = 1.0) -> None:
    """Wings raised in a V; 7 parts."""
    b = Body(it, x, y, z, turn, k)
    b.rod((-0.02, 0, 0.012), (0.02, 0, 0.016), 0.008, "#2a211c")
    for s in (-1, 1):
        b.rod((0.012, s * 0.002, 0.016), (0.018, s * 0.05, 0.05), 0.004, color, wide=0.044)
        b.rod((-0.014, s * 0.002, 0.014), (-0.02, s * 0.038, 0.038), 0.004, edge, wide=0.034)
        b.rod((0.02, 0, 0.018), (0.036, s * 0.01, 0.034), 0.003, "#2a211c")


def butterfly_dish() -> T:
    it = T("butterfly_feeder_dish", "Butterfly feeding dish on a stake")
    it.lathe(0, 0, 0.26, 0.26, 0, 0.035, SOIL, [[1, 0], [0.8, 0.6], [0.3, 1], [0, 1]])
    it.cyl(0, 0, 0.018, 0.018, 0.02, 0.72, GREEN_DARK)
    for x, z, h, a in ((0.05, 0.03, 0.2, 40), (-0.05, 0.02, 0.17, 150), (0.0, -0.05, 0.22, 270)):  # leaves at the foot
        c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
        it.rod((x * 0.4, 0.025, z * 0.4), (0.09 * c, h, 0.09 * s), 0.008, LEAF, wide=0.035)
    # two leaves on the stake
    for s in (-1, 1):
        it.rod((0, 0.42 + 0.04 * s, 0), (s * 0.11, 0.5 + 0.04 * s, 0.03), 0.01, GREEN, wide=0.045)
    # the dish: a flower with a shallow well
    y = 0.735
    it.lathe(0, 0, 0.09, 0.09, y - 0.04, 0.05, GREEN, [[0.2, 0], [1, 1], [0, 1]])
    for k in range(8):
        a = 45 * k
        c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
        it.p("poly", 0.105 * c, 0.105 * s, 0.13, 0.1, y + 0.004 * (k % 2), 0.014, "#c7447f" if k % 2 else "#dd6a9c", axis="y", rot=a, pts=[[-0.5, -0.22], [0.1, -0.5], [0.42, -0.32], [0.5, 0], [0.42, 0.32], [0.1, 0.5], [-0.5, 0.22]])
    it.lathe(0, 0, 0.17, 0.17, y + 0.012, 0.03, YELLOW, [[0, 0], [0.85, 0], [1, 1], [0.9, 1], [0.8, 0.4], [0, 0.4]])
    it.cyl(0, 0, 0.142, 0.142, y + 0.02, 0.01, "#e79a4a")  # nectar
    it.cyl(0.03, 0.025, 0.06, 0.06, y + 0.028, 0.012, "#e8862e")  # orange slices
    it.cyl(0.03, 0.025, 0.048, 0.048, y + 0.032, 0.0105, "#f4b04e")
    it.cyl(-0.035, -0.005, 0.05, 0.05, y + 0.028, 0.011, "#c8375a")
    butterfly(it, -0.02, y + 0.028, 0.04, 35, "#d9702a", "#8a3a1c", 1.25)
    butterfly(it, 0.115, y + 0.005, -0.03, -60, "#4f8fd0", "#2c5c94", 1.1)
    it.s_circle(0, 0, 0.16)
    it.s_circle(0, 0, 0.08)
    return finish(it, ["butterflies", "nectar", "pollinators", "flower dish", "wildlife"], {"accent": ("#dd6a9c", "main"), "metal": (GREEN_DARK, "metal")}, ("garden", "balcony"))


def cat_sitting(it: T, x: float, y: float, z: float, turn: float, fur: str, light: str, k: float = 1.0) -> None:
    """A cat that sits, 40 cm tall; 16 parts."""
    b = Body(it, x, y, z, turn, k)
    b.put("lathe", -0.02, 0, 0, 0.22, 0.17, 0.28, fur, profile=[[0.75, 0], [1, 0.15], [0.95, 0.4], [0.68, 0.75], [0.45, 1], [0, 1]])
    b.put("sphere", 0.045, 0, 0.09, 0.09, 0.1, 0.16, light)
    b.put("sphere", 0.045, 0, 0.255, 0.12, 0.125, 0.11, fur)
    b.put("sphere", 0.095, 0, 0.268, 0.04, 0.06, 0.042, light)
    b.put("sphere", 0.113, 0, 0.292, 0.012, 0.016, 0.012, "#c77a72")
    b.eyes(0.092, 0.029, 0.32, 0.017)
    for s in (-1, 1):
        b.put("loft", 0.035, s * 0.036, 0.345, 0.025, 0.045, 0.055, fur, tx=b.at(0.035, s * 0.045, 0)[0], tz=b.at(0.035, s * 0.045, 0)[2], tw=0.008 * k, td=0.008 * k)
        b.put("cyl", 0.06, s * 0.034, 0, 0.042, 0.042, 0.17, light)
        b.put("sphere", 0.02, s * 0.07, 0, 0.14, 0.06, 0.1, fur)
    b.rod((-0.1, 0.03, 0.018), (-0.06, 0.12, 0.018), 0.034, fur)
    b.rod((-0.07, 0.115, 0.018), (0.07, 0.125, 0.018), 0.032, fur)


def catio() -> T:
    it = T("catio_climbing_shelves", "Enclosed cat patio with climbing shelves", "pets")
    W, D, H = 1.9, 1.2, 2.05
    x1, z1 = W / 2 - 0.03, D / 2 - 0.03
    for sx in (-1, 1):
        for sz in (-1, 1):
            it.box(sx * x1, sz * z1, 0.06, 0.06, 0, H - 0.1 * (sz + 1) / 2, PINE)
        for y in (0.0, 0.95, H - 0.16):
            it.box(sx * x1, 0, 0.05, D - 0.12, y, 0.06, PINE)
        for k in range(2):
            it.box(sx * x1, -0.19 + 0.38 * k, 0.007, 0.007, 0.05, H - 0.2, CHARCOAL)
    for sz in (-1, 1):
        for y in (0.0, H - 0.16):
            it.box(0, sz * z1, W - 0.12, 0.05, y, 0.06, PINE)
    # door in the front, left
    it.box(-0.2, z1, 0.055, 0.052, 0.06, H - 0.22, PINE)
    it.box(-0.555, z1, 0.66, 0.045, 0.95, 0.06, PINE)
    it.box(-0.26, z1 + 0.026, 0.02, 0.03, 0.985, 0.12, BLACK)
    for k in range(3):
        it.box(-0.75 + 0.19 * k, z1, 0.007, 0.007, 0.05, H - 0.2, CHARCOAL)
    for k in range(5):
        it.box(-0.02 + 0.18 * k, z1, 0.007, 0.007, 0.05, H - 0.2, CHARCOAL)
    it.box(0, z1 + 0.006, W - 0.1, 0.006, 1.45, 0.006, CHARCOAL)
    it.rod((0, H + 0.02, -D / 2 - 0.06), (0, H - 0.085, D / 2 + 0.08), 0.02, GLASS, wide=W + 0.12)
    # carpeted shelves up the back, a ramp and a perch
    for x in (-0.42, 0.42):
        it.box(x, -z1, 0.05, 0.045, 0.06, H - 0.22, PINE)
    for x, y, w in ((-0.55, 0.55, 0.6), (0.2, 0.95, 0.6), (0.62, 1.35, 0.5), (-0.35, 1.5, 0.6)):
        it.box(x, -0.38, w, 0.34, y, 0.03, OAK)
        it.box(x, -0.38, w - 0.03, 0.31, y + 0.03, 0.012, "#8fa58b")
    it.rod((0.75, 0.03, -0.2), (0.0, 0.95, -0.3), 0.024, OAK, wide=0.2)
    it.cyl(0.45, 0.2, 0.1, 0.1, 0.0, 0.62, "#d2b98a")  # scratching post
    it.cyl(0.45, 0.2, 0.36, 0.36, 0.62, 0.035, OAK)
    it.cyl(0.45, 0.2, 0.34, 0.34, 0.0, 0.03, OAK)
    cat_sitting(it, 0.45, 0.655, 0.2, 12, "#c98a4a", "#f3e6d2", 0.95)
    it.s_rect(0, 0, W, D)
    it.s_rect(-0.15, -0.38, 1.4, 0.34)
    it.s_circle(0.45, 0.2, 0.17)
    return finish(it, ["catio", "cat run", "cat enclosure", "cat house", "mesh"], {"wood": (PINE, "wood"), "fabric": ("#8fa58b", "fabric")}, ("garden", "terrace", "balcony"))


def dog(it: T, x: float, y: float, z: float, turn: float, coat: str, light: str, k: float = 1.0) -> None:
    """A dog that stands, 60 cm at the head; 20 parts."""
    b = Body(it, x, y, z, turn, k)
    b.put("shell", -0.02, 0, 0.215, 0.5, 0.2, 0.22, coat, side=[[0, 0.35, 0.8], [0.15, 0.18, 0.97], [0.5, 0.12, 0.95], [0.8, 0, 1], [1, 0.25, 0.85]], plan=[[0, 0.6], [0.2, 0.95], [0.5, 0.88], [0.8, 1], [1, 0.6]], round=0.5)
    b.rod((0.17, 0, 0.36), (0.26, 0, 0.5), 0.11, coat)
    b.put("rbox", 0.275, 0, 0.46, 0.15, 0.13, 0.125, coat, round=0.45)
    b.put("rbox", 0.37, 0, 0.465, 0.11, 0.075, 0.07, light, round=0.4)
    b.put("sphere", 0.424, 0, 0.51, 0.025, 0.034, 0.026, BLACK)
    b.eyes(0.345, 0.034, 0.555, 0.019)
    for s in (-1, 1):
        b.put("rbox", 0.255, s * 0.073, 0.455, 0.065, 0.024, 0.12, "#8a5a32", round=0.45)
        b.put("cyl", 0.17, s * 0.055, 0, 0.052, 0.052, 0.3, coat)
        b.put("sphere", 0.185, s * 0.055, 0, 0.08, 0.058, 0.04, light)
        b.put("cyl", -0.2, s * 0.055, 0, 0.05, 0.05, 0.2, coat)
        b.put("sphere", -0.19, s * 0.056, 0.13, 0.15, 0.085, 0.24, coat)
        b.put("sphere", -0.187, s * 0.055, 0, 0.08, 0.056, 0.04, light)
    b.rod((-0.25, 0, 0.37), (-0.4, 0, 0.5), 0.034, coat)


def dog_wash() -> T:
    it = T("dog_wash_raised", "Outdoor dog wash with a raised platform", "pets")
    W, D, y = 1.3, 0.75, 0.5
    for sx in (-1, 1):
        for sz in (-1, 1):
            it.box(sx * (W / 2 - 0.04), sz * (D / 2 - 0.04), 0.07, 0.07, 0, y, OAK)
        it.box(sx * (W / 2 - 0.04), 0, 0.05, D - 0.15, 0.13, 0.05, OAK)
    it.box(0, 0, W, D, y - 0.05, 0.05, OAK)
    it.box(0, D / 2 - 0.04, W - 0.15, 0.04, 0.13, 0.05, OAK)
    # the shallow tray with a drain
    white = "#eef0ef"
    it.box(0, 0.02, W - 0.05, D - 0.09, y, 0.025, white)
    for s in (-1, 1):
        it.box(s * (W / 2 - 0.045), 0.02, 0.04, D - 0.09, y + 0.02, 0.055, white)
    it.box(0, D / 2 - 0.045, W - 0.13, 0.04, y + 0.02, 0.055, white)
    it.cyl(-0.32, 0.08, 0.11, 0.11, y + 0.02, 0.01, STEEL_DARK)
    it.cyl(-0.12, 0.12, 0.05, 0.05, y - 0.35, 0.31, "#8b9197")
    # the splash wall
    it.box(0, -D / 2 + 0.03, W, 0.05, y, 1.0, OAK)
    for k in range(3):
        it.box(0, -D / 2 + 0.06, W - 0.06, 0.014, y + 0.03 + 0.315 * k, 0.305, "#8fb5bd")
    # shower: mixer, hose and spray head
    zz = -D / 2 + 0.09
    it.cylx(0.32, zz + 0.02, 0.24, 0.05, y + 0.55, STEEL)
    for s in (-1, 1):
        it.cylx(0.32 + s * 0.14, zz + 0.02, 0.05, 0.06, y + 0.55, RED if s < 0 else BLUE)
    it.poly("z", band(bezier((0.32, y + 0.53), (0.42, y + 0.1), (0.52, y + 0.5), 8), 0.018), zz + 0.015, 0.018, BLACK)
    it.poly("z", band(bezier((0.52, y + 0.49), (0.55, y + 0.7), (0.5, y + 0.83), 6), 0.018), zz + 0.015, 0.018, BLACK)
    it.rod((0.5, y + 0.82, zz + 0.0), (0.5, y + 0.9, zz + 0.09), 0.034, STEEL)
    it.cyl(0.5, zz + 0.1, 0.1, 0.1, y + 0.875, 0.03, STEEL)
    it.box(0.5, zz - 0.01, 0.05, 0.05, y + 0.8, 0.05, STEEL_DARK)
    # steps at the left end
    for k in range(3):
        h = 0.125 * (k + 1)
        it.box(-W / 2 - 0.42 + 0.17 * k, 0.05, 0.19, 0.46, h - 0.03, 0.03, PINE)
    for s in (-1, 1):
        it.poly("z", [(-W / 2 - 0.5, 0), (-W / 2 - 0.3, 0), (-W / 2, 0.24), (-W / 2, 0.41), (-W / 2 - 0.5, 0.09)], 0.05 + s * 0.245, 0.024, OAK)
    dog(it, 0.05, y + 0.024, 0.05, -90, "#c99a5c", "#f0dfc0", 0.95)
    it.s_rect(0, 0, W, D)
    it.s_rect(-W / 2 - 0.25, 0.05, 0.5, 0.5)
    it.s_circle(-0.32, 0.08, 0.05)
    return finish(it, ["dog shower", "pet bath", "dog grooming", "muddy paws", "washing"], {"wood": (OAK, "wood"), "accent": ("#8fb5bd", "panels")}, ("garden", "terrace", "utility"))


def weave_poles() -> T:
    it = T("dog_weave_poles", "Dog agility weave poles", "pets")
    n, gap = 6, 0.6
    L = (n - 1) * gap
    it.box(0, 0, L + 0.3, 0.06, 0, 0.012, STEEL)
    for k in range(n):
        x = -L / 2 + gap * k
        it.box(x, 0, 0.05, 0.34, 0, 0.0145, STEEL_DARK)
        it.lathe(x, 0, 0.06, 0.06, 0.012, 0.07, BLACK, [[1, 0], [0.7, 0.3], [0.65, 1], [0, 1]])
        c = (RED, BLUE)[k % 2]
        it.cyl(x, 0, 0.034, 0.034, 0.06, 0.98, "#f1f1ee")
        for y in (0.2, 0.5, 0.8):
            it.cyl(x, 0, 0.037, 0.037, y, 0.12, c)
        it.sphere(x, 0, 0.037, 0.037, 1.025, 0.03, c)
    it.s_rect(0, 0, L + 0.3, 0.06)
    for k in range(n):
        it.s_circle(-L / 2 + gap * k, 0, 0.05)
    return finish(it, ["dog training", "slalom", "obstacle course", "canine sport", "agility set"], {"accent": (RED, "main"), "body": (BLUE, "second")}, GARDEN)


def dog_tunnel() -> T:
    it = T("dog_agility_tunnel", "Dog agility tunnel", "pets")
    r = 0.3
    n = 10
    R, span = 2.1, 78  # the tunnel bends along an arc
    step = math.radians(span / n)
    seg = R * step
    for k in range(n):
        a = -math.radians(span / 2) + step * (k + 0.5)
        x, z = R * math.sin(a), R - R * math.cos(a)
        for half in (0, 180):
            pts = arc(0, r, r - 0.012, r - 0.026, half, half + 180, 7)
            lo, hi = min(q[1] for q in pts), max(q[1] for q in pts)
            fr = [[round(u / (2 * r - 0.024), 4), round((v - (lo + hi) / 2) / (hi - lo), 4)] for u, v in pts]
            it.p("poly", x, z, seg * 1.1, 2 * r - 0.024, lo, hi - lo, BLUE if k % 2 else YELLOW, axis="x", pts=fr, rot=round(math.degrees(a), 2))
    for k in range(n + 1):  # the spring wire under the fabric
        a = -math.radians(span / 2) + step * k
        x, z = R * math.sin(a), R - R * math.cos(a)
        for half in (0, 180):
            pts = arc(0, r, r, r - 0.028, half, half + 180, 7)
            lo, hi = min(q[1] for q in pts), max(q[1] for q in pts)
            fr = [[round(u / (2 * r), 4), round((v - (lo + hi) / 2) / (hi - lo), 4)] for u, v in pts]
            it.p("poly", x, z, 0.026, 2 * r, max(lo, 0.0), hi - lo, "#24507d", axis="x", pts=fr, rot=round(math.degrees(a), 2))
    for k in (3, 7):  # sandbag saddles keep it still
        a = -math.radians(span / 2) + step * k
        x, z = R * math.sin(a), R - R * math.cos(a)
        for s in (-1, 1):
            ox, oz = -s * 0.335 * math.sin(a), s * 0.335 * math.cos(a)
            it.p("rbox", x + ox, z + oz, 0.24, 0.13, 0, 0.13, CHARCOAL, round=0.45, rot=round(math.degrees(a), 2))
        it.p("poly", x, z, 0.06, 0.632, 0.3 - 0.316 * math.sin(math.radians(40)), 0.316 * (1 + math.sin(math.radians(40))), CHARCOAL, axis="x", rot=round(math.degrees(a), 2),
             pts=[[round(u / 0.632, 4), round((v - 0.3 + 0.316 * math.sin(math.radians(40))) / (0.316 * (1 + math.sin(math.radians(40)))) - 0.5, 4)] for u, v in arc(0, 0.3, 0.316, 0.298, -40, 220, 11)])
    it.s_rect(0, 0.2, 2.6, 0.6)
    for x in (-0.85, -0.42, 0.0, 0.42, 0.85):
        it.s_line(x, -0.1, x, 0.5)
    return finish(it, ["dog training", "obstacle course", "play tunnel", "canine sport", "agility set"], {"body": (BLUE, "main"), "accent": (YELLOW, "second")}, GARDEN)


def guinea_pig(it: T, x: float, z: float, turn: float, coat: str, patch: str, k: float = 1.0) -> None:
    """26 cm long; 12 parts."""
    b = Body(it, x, 0.018, z, turn, k)
    b.put("shell", 0, 0, 0.008, 0.25, 0.12, 0.115, coat, side=[[0, 0.1, 0.7], [0.3, 0, 1], [0.65, 0, 0.95], [0.88, 0.1, 0.9], [1, 0.3, 0.6]], plan=[[0, 0.55], [0.35, 1], [0.7, 0.85], [1, 0.45]], round=0.5)
    b.put("sphere", -0.02, 0, 0.012, 0.09, 0.125, 0.115, patch)
    b.put("sphere", 0.118, 0, 0.045, 0.03, 0.036, 0.034, "#e8b8a4")
    b.eyes(0.09, 0.034, 0.082, 0.014)
    for s in (-1, 1):
        b.put("sphere", 0.05, s * 0.038, 0.082, 0.032, 0.026, 0.028, "#c98f78")
        b.put("box", 0.06, s * 0.026, 0, 0.04, 0.02, 0.022, "#e8b8a4")


def guinea_run() -> T:
    it = T("guinea_pig_run", "Guinea pig lawn run with a shaded end", "pets")
    W, D, H = 1.7, 0.85, 0.45
    it.box(0, 0, W - 0.03, D - 0.03, 0, 0.018, TURF)
    for sx in (-1, 1):
        for sz in (-1, 1):
            it.box(sx * (W / 2 - 0.018), sz * (D / 2 - 0.018), 0.036, 0.036, 0, H, PINE)
        for y in (0.0, H - 0.036):
            it.box(sx * (W / 2 - 0.018), 0, 0.034, D - 0.072, y, 0.036, PINE)
    for sz in (-1, 1):
        for y in (0.0, H - 0.036):
            it.box(0, sz * (D / 2 - 0.018), W - 0.072, 0.034, y, 0.036, PINE)
        it.box(0.27, sz * (D / 2 - 0.018), 0.034, 0.033, 0.036, H - 0.072, PINE)
    # the shaded end: boarded sides and a felt roof
    for k in range(3):
        if k:
            it.box(0.55, D / 2 - 0.017, 0.53, 0.016, 0.038 + 0.126 * k, 0.12, CEDAR)
        it.box(W / 2 - 0.017, 0, 0.016, D - 0.074, 0.038 + 0.126 * k, 0.12, CEDAR)
    it.box(0.55, -D / 2 + 0.017, 0.53, 0.016, 0.038, 0.37, CEDAR)
    it.box(0.57, 0, 0.62, D + 0.05, H, 0.022, GREEN_DARK)
    # wire mesh round the open part
    for k in range(7):
        x = -0.72 + 0.14 * k
        it.box(x, D / 2 - 0.018, 0.005, 0.005, 0.03, H - 0.06, STEEL)
        if k % 2:
            it.box(x, -D / 2 + 0.018, 0.005, 0.005, 0.03, H - 0.06, STEEL)
            it.box(x, 0, 0.005, D - 0.05, H - 0.02, 0.005, STEEL)
    for y in (0.17, 0.3):
        it.box(-0.28, D / 2 - 0.0165, 1.09, 0.005, y, 0.005, STEEL)
        it.box(-W / 2 + 0.018, 0, 0.005, D - 0.07, y, 0.005, STEEL)
    it.box(-0.28, 0.0, 1.09, 0.005, H - 0.017, 0.005, STEEL)
    guinea_pig(it, -0.2, 0.17, -60, "#f0e6d4", "#8a5a36")
    guinea_pig(it, -0.52, -0.08, 35, "#c98a4a", "#3a2c24", 0.92)
    it.lathe(-0.0, -0.12, 0.13, 0.13, 0.016, 0.05, BLUE, [[0, 0], [1, 0], [0.9, 1], [0.78, 1], [0.7, 0.45], [0, 0.45]])
    it.s_rect(0, 0, W, D)
    it.s_rect(0.57, 0, 0.55, D, True)
    return finish(it, ["rabbit run", "pet run", "playpen", "small animals", "grazing"], {"wood": (PINE, "frame"), "body": (CEDAR, "wood"), "accent": (GREEN_DARK, "top")}, GARDEN)


# ------------------------------------------------------------------------------------------------------ play


def mud_kitchen() -> T:
    it = T("mud_kitchen_pump", "Mud kitchen with bowls and a water pump", "kids")
    W, D, y = 1.15, 0.42, 0.55
    for sx in (-1, 1):
        it.box(sx * (W / 2 - 0.03), D / 2 - 0.03, 0.055, 0.055, 0, y - 0.03, PINE)
        it.box(sx * (W / 2 - 0.03), -D / 2 + 0.03, 0.055, 0.055, 0, 1.12, PINE)
        it.box(sx * (W / 2 - 0.03), 0, 0.03, D - 0.115, y - 0.1, 0.07, PINE)
    it.box(0, D / 2 - 0.03, W - 0.115, 0.026, y - 0.1, 0.07, PINE)
    for k in range(3):
        it.box(0, -0.135 + 0.135 * k, W + 0.02, 0.128, y - 0.03, 0.03, OAK)
        it.box(0, -0.12 + 0.12 * k, W - 0.03, 0.105, 0.13, 0.022, OAK)
    for k in range(3):
        it.box(0, -D / 2 + 0.014, W - 0.03, 0.02, y + 0.03 + 0.155 * k, 0.145, OAK)
    it.box(0, -D / 2 + 0.08, W, 0.14, 1.0, 0.022, OAK)
    # two steel bowls sunk in the top, one full of mud
    for x, c, yy in ((-0.36, WATER, 0.026), (-0.03, "#5a3d28", 0.032)):
        it.lathe(x, 0.035, 0.28, 0.28, y - 0.09, 0.105, STEEL, [[0, 0], [0.5, 0], [0.88, 0.7], [1, 0.95], [1, 1], [0.86, 1], [0.8, 0.8], [0, 0.8]])
        it.cyl(x, 0.035, 0.23, 0.23, y - 0.014, yy - 0.008, c)
    it.sphere(-0.03, 0.03, 0.13, 0.11, y - 0.005, 0.045, "#6b4a31")
    # the hand pump
    px, pz = -0.36, -0.13
    it.cyl(px, pz, 0.075, 0.075, y, 0.018, GREEN_DARK)
    it.lathe(px, pz, 0.065, 0.065, y + 0.015, 0.27, GREEN, [[0.75, 0], [0.7, 0.7], [1, 0.75], [1, 0.95], [0.4, 1], [0, 1]])
    it.rod((px, y + 0.2, pz + 0.02), (px, y + 0.185, pz + 0.11), 0.028, GREEN)
    it.cyl(px, pz + 0.11, 0.028, 0.028, y + 0.15, 0.045, GREEN)
    it.rod((px, y + 0.27, pz), (px, y + 0.32, pz), 0.016, STEEL_DARK)
    it.rod((px - 0.03, y + 0.335, pz), (px + 0.2, y + 0.24, pz), 0.02, GREEN_DARK)
    it.sphere(px + 0.205, pz, 0.038, 0.038, y + 0.218, 0.038, RED)
    # hob rings and knobs
    for x in (0.27, 0.45):
        it.cyl(x, 0.04, 0.14, 0.14, y, 0.008, BLACK)
        it.cyl(x, 0.04, 0.09, 0.09, y + 0.002, 0.008, RED if x < 0.3 else STEEL_DARK)
        it.cylz(x, D / 2 - 0.01, 0.03, 0.045, y - 0.065, RED)
    it.lathe(0.45, 0.04, 0.14, 0.14, y + 0.009, 0.085, BLUE, [[0, 0], [0.95, 0], [1, 1], [0.92, 1], [0.88, 0.7], [0, 0.7]])
    it.rod((0.51, y + 0.075, 0.06), (0.6, y + 0.08, 0.12), 0.016, BLACK)
    # utensils on hooks, pots below and above
    for x, c, r in ((0.12, STEEL, 0.05), (0.22, RED, 0.04), (0.32, STEEL, 0.055)):
        it.box(x, -D / 2 + 0.036, 0.012, 0.008, y + 0.22, 0.17, c)
        it.cylz(x, -D / 2 + 0.036, 0.012, r, y + 0.2, c)
    for x, c in ((-0.3, TERRACOTTA), (0.02, GREEN), (0.3, YELLOW)):
        it.lathe(x, 0.02, 0.18, 0.18, 0.15, 0.15, c, [[0, 0], [0.7, 0], [1, 1], [0.9, 1], [0.8, 0.6], [0, 0.6]])
    it.lathe(0.3, -D / 2 + 0.085, 0.09, 0.09, 1.02, 0.1, TERRACOTTA, [[0, 0], [0.7, 0], [1, 1], [0, 1]])
    it.sphere(0.3, -D / 2 + 0.085, 0.13, 0.12, 1.1, 0.09, LEAF)
    it.s_rect(0, 0, W, D)
    it.s_circle(-0.36, 0.035, 0.13)
    it.s_circle(-0.03, 0.035, 0.13)
    it.s_circle(0.27, 0.04, 0.06)
    it.s_circle(0.45, 0.04, 0.06)
    return finish(it, ["outdoor play kitchen", "messy play", "sand and water", "toy kitchen", "forest school"], {"wood": (OAK, "wood"), "accent": (GREEN, "second")}, PLAY)


def splash_table() -> T:
    it = T("splash_table_channels", "Children's splash table with channels", "kids")
    # two basins and channels at falling heights along x
    def trough(x, z, w, d, y, color, h=0.11):
        it.pan(x, z, y, h, w, d, w + 0.03, d + 0.03, color, t=0.014)
        it.box(x, z, w - 0.01, d - 0.01, y + 0.045, 0.012, WATER)

    trough(-0.42, 0.0, 0.34, 0.52, 0.52, BLUE)
    trough(0.36, 0.0, 0.46, 0.6, 0.3, GREEN)
    # a winding channel between them: three open gutters
    for z, y0, y1 in ((-0.17, 0.545, 0.43), (0.17, 0.545, 0.43)):
        c = YELLOW
        it.rod((-0.245, y0, z), (0.2, y1, z), 0.014, c, wide=0.11)
        it.rod((-0.25, y0 + 0.012, z), (0.215, y1 + 0.008, z), 0.012, WATER, wide=0.08)
        for s in (-1, 1):
            it.rod((-0.23, y0 + 0.02, z + s * 0.055), (0.2, y1 + 0.02, z + s * 0.055), 0.05, c, wide=0.012)
        it.box(0.225, z, 0.006, 0.075, 0.355, y1 - 0.35, "#a5d5e6")  # the fall into the lower basin
    # legs
    for x, z, h in ((-0.56, 0.22, 0.53), (-0.56, -0.22, 0.53), (-0.28, 0.22, 0.53), (-0.28, -0.22, 0.53), (0.17, 0.26, 0.31), (0.17, -0.26, 0.31), (0.55, 0.26, 0.31), (0.55, -0.26, 0.31)):
        it.cyl(x, z, 0.045, 0.045, 0, h, "#f1f1ee")
    # a water wheel over the lower basin
    for s in (-1, 1):
        it.box(0.36, s * 0.09, 0.03, 0.014, 0.33, 0.28, RED)
    it.cylz(0.36, 0, 0.22, 0.02, 0.58, YELLOW)
    for k in range(3):
        a = math.radians(60 * k + 15)
        c, s = math.cos(a), math.sin(a)
        it.rod((0.36 - 0.11 * c, 0.58 - 0.11 * s, 0), (0.36 + 0.11 * c, 0.58 + 0.11 * s, 0), 0.012, YELLOW, wide=0.13)
    # a tipping tower that feeds the upper basin
    it.cyl(-0.56, -0.24, 0.03, 0.03, 0.6, 0.38, RED)
    it.rod((-0.56, 0.965, -0.24), (-0.42, 0.965, -0.13), 0.026, RED)
    it.lathe(-0.42, -0.13, 0.12, 0.12, 0.85, 0.11, YELLOW, [[0, 0], [0.6, 0], [1, 1], [0, 1]])
    it.cyl(-0.42, -0.13, 0.02, 0.02, 0.57, 0.285, "#a5d5e6")
    # toys: a duck and a boat
    it.sphere(-0.4, 0.12, 0.09, 0.06, 0.57, 0.055, "#f0c93a")
    it.sphere(-0.375, 0.12, 0.045, 0.042, 0.61, 0.045, "#f0c93a")
    it.box(-0.348, 0.12, 0.022, 0.018, 0.626, 0.009, "#e07a2c")
    it.p("shell", 0.47, 0.18, 0.075, 0.16, 0.345, 0.045, RED, side=[[0, 0, 0.9], [0.6, 0, 0.9], [1, 0.4, 1]], plan=[[0, 0.8], [0.5, 1], [1, 0.15]], round=0.2)
    it.cyl(0.47, 0.18, 0.01, 0.01, 0.38, 0.13, OAK)
    it.poly("x", [(0.183, 0.41), (0.183, 0.505), (0.24, 0.415)], 0.47, 0.006, "#f1f1ee")
    it.s_rect(-0.42, 0, 0.36, 0.54)
    it.s_rect(0.36, 0, 0.48, 0.62)
    it.s_rect(-0.02, -0.17, 0.45, 0.12)
    it.s_rect(-0.02, 0.17, 0.45, 0.12)
    return finish(it, ["water table", "sand and water", "water play", "toddler", "paddling"], {"body": (BLUE, "main"), "accent": (GREEN, "second")}, PLAY)


def treehouse() -> T:
    it = T("treehouse_trunk", "Treehouse wrapped around a trunk", "kids")
    y = 2.0  # deck height
    it.lathe(0, 0, 0.85, 0.85, 0, 4.4, BARK, [[1, 0], [0.75, 0.03], [0.62, 0.12], [0.56, 0.5], [0.45, 0.9], [0.3, 1], [0, 1]])
    for a in (20, 110, 200, 290):
        c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
        it.rod((0.18 * c, 1.2, 0.18 * s), (1.0 * c, y - 0.05, 1.0 * s), 0.12, PINE_DARK)
    S = 1.35
    for k in range(7):
        it.box(0, -S + 0.193 + 0.386 * k, 2 * S, 0.374, y, 0.05, PINE)
    for s in (-1, 1):
        it.box(0, s * (S - 0.1), 2 * S - 0.02, 0.08, y - 0.12, 0.12, PINE_DARK)
        it.box(s * (S - 0.1), 0, 0.08, 2 * S - 0.3, y - 0.115, 0.115, PINE_DARK)
    # the cabin round the trunk: walls with a door and windows
    x0, x1, z0, z1, h = -1.2, 0.85, -1.2, 0.55, 1.35
    b, t = y + 0.05, 0.06
    dx = (-0.75, -0.15)
    it.box((x0 + dx[0]) / 2, z1, dx[0] - x0, t, b, h, CEDAR)
    it.box((dx[1] + 0.12) / 2, z1, 0.12 - dx[1], t, b, h, CEDAR)
    it.box((0.62 + x1) / 2, z1, x1 - 0.62, t, b, h, CEDAR)
    it.box(0.37, z1, 0.5, t, b, 0.5, CEDAR)
    it.box(0.37, z1, 0.5, t, b + 0.98, h - 0.98, CEDAR)
    it.box(-0.45, z1, 0.6, t, b + 1.12, h - 1.12, CEDAR)
    it.box(0.37, z1 + 0.004, 0.03, t, b + 0.5, 0.48, CREAM)
    it.box(0.37, z1 + 0.006, 0.6, t + 0.05, b + 0.46, 0.045, CREAM)
    it.box(0.37, z1 - 0.01, 0.5, 0.01, b + 0.5, 0.48, GLASS)
    it.box((x0 + x1) / 2, z0, x1 - x0, t, b, h, CEDAR)
    it.box(x0 + t / 2, (z0 + z1) / 2, t, z1 - z0 - t, b, h, CEDAR)
    it.box(x1 - t / 2, (z0 + z1) / 2, t, z1 - z0 - t, b, h, CEDAR)
    it.box(x1 - 0.001, -0.35, t, 0.5, b + 0.5, 0.45, "#9cc3cf")
    # gable roof that lets the trunk through
    mx = (x0 + x1) / 2
    hw = (x1 - x0) / 2
    for zz in (z0, z1):
        it.poly("z", [(x0, b + h - 0.01), (x1, b + h - 0.01), (mx, b + h + 0.62)], zz, t - 0.004, CEDAR)
    for s in (-1, 1):
        it.rod((mx + s * (hw + 0.2), b + h - 0.1, (z0 + z1) / 2), (mx, b + h + 0.68, (z0 + z1) / 2), 0.05, GREEN_DARK, wide=z1 - z0 + 0.4)
    # rail along the front deck
    for x in (-1.3, -0.1, 1.3):
        it.box(x, S - 0.05, 0.07, 0.07, b, 0.75, PINE)
    for yy in (0.38, 0.7):
        it.box(0.6, S - 0.05, 1.4, 0.05, b + yy, 0.06, PINE)
        it.box(1.3, 0.62, 0.05, 1.3, b + yy, 0.06, PINE)
    # the ladder up to the gap in the rail
    for s in (-1, 1):
        it.rod((-0.7 + s * 0.25, 0, S + 0.62), (-0.7 + s * 0.25, b + 0.55, S - 0.02), 0.07, PINE)
    for k in range(6):
        yy = 0.28 + 0.32 * k
        it.box(-0.7, S + 0.62 - 0.64 * yy / (b + 0.55), 0.5, 0.06, yy, 0.045, PINE)
    # the crown over the roof
    for x, z, yy, w, c in ((0, 0, 4.0, 2.6, "#4c8a3a"), (-0.95, 0.35, 3.75, 1.6, "#5d9a45"), (0.95, 0.3, 3.8, 1.7, "#5d9a45"), (0.25, -0.95, 3.7, 1.8, "#437c33"), (0.1, 0.75, 4.25, 1.5, "#66a34d"), (0.0, -0.1, 4.9, 1.7, "#5d9a45")):
        it.sphere(x, z, w, w, yy, w * 0.62, c)
    it.s_rect(0, 0, 2 * S, 2 * S)
    it.s_circle(0, 0, 0.3)
    it.s_rect(mx, (z0 + z1) / 2, x1 - x0, z1 - z0)
    it.s_rect(-0.7, S + 0.32, 0.5, 0.6)
    return finish(it, ["tree house", "den", "playhouse", "climbing", "hideout"], {"wood": (CEDAR, "wood"), "body": (PINE, "frame"), "accent": (GREEN_DARK, "top")}, ("garden", "kids"))


def a_frame(it: T, half: float, spread: float, h: float, t: float, color: str, joint: str) -> None:
    """Two A-shaped ends and the beam between them."""
    for sx in (-1, 1):
        for s in (-1, 1):
            it.rod((sx * (half + 0.12), 0.0, s * spread), (sx * half, h, s * 0.03), t, color)
        k = 0.42
        it.box(sx * (half + 0.12 * (1 - k)), 0, t * 0.7, 2 * spread * (1 - k), h * k - t / 2, t, color)
        it.box(sx * (half + 0.012), 0, 0.09, 0.2, h - 0.13, 0.15, joint)
    it.cylx(0, 0, 2 * half + 0.24, t * 1.15, h + 0.02, color)


def nest_swing() -> T:
    it = T("nest_swing_a_frame", "Nest swing on an A-frame", "kids")
    h = 2.15
    a_frame(it, 1.05, 0.85, h, 0.09, PINE, STEEL_DARK)
    r, y = 0.52, 0.45
    # the padded hoop and the net in it
    it.ring("y", 0, 0, r, r - 0.07, y, 0.07, BLUE, steps=9)
    for k in range(9):
        u = -0.4 + 0.1 * k
        half = math.sqrt((r - 0.04) ** 2 - u * u)
        it.box(u, 0, 0.018, 2 * half, y + 0.024, 0.014, BLACK)
        it.box(0, u, 2 * half, 0.018, y + 0.028, 0.014, BLACK)
    # four ropes that meet two by two at the beam
    for sx in (-1, 1):
        top = (sx * 0.42, h - 0.12, 0)
        for s in (-1, 1):
            it.rod((sx * 0.33, y + 0.05, s * 0.35), top, 0.022, YELLOW)
        it.cyl(sx * 0.42, 0, 0.05, 0.05, h - 0.14, 0.13, STEEL)
    it.s_circle(0, 0, r)
    it.s_line(-1.17, 0, 1.17, 0)
    for sx in (-1, 1):
        it.s_line(sx * 1.17, -0.85, sx * 1.17, 0.85)
    return finish(it, ["basket swing", "saucer swing", "bird nest swing", "play equipment", "rope net"], {"wood": (PINE, "wood"), "fabric": (BLUE, "seat")}, ("garden", "kids"))


def tyre_swing() -> T:
    it = T("tyre_swing_chains", "Tyre swing with three chains", "kids")
    h = 2.3
    for sx in (-1, 1):  # two round posts with braces and a cross beam
        x = sx * 1.05
        it.cyl(x, 0, 0.13, 0.13, 0, h, PINE_DARK)
        it.rod((x - sx * 0.02, h - 0.5, 0), (x - sx * 0.5, h - 0.03, 0), 0.08, PINE_DARK)
        for s in (-1, 1):
            it.rod((x, 0.0, s * 0.6), (x, 0.95, s * 0.04), 0.08, PINE_DARK)
        it.box(x, 0, 0.09, 1.25, 0.0, 0.06, PINE_DARK)
    it.cylx(0, 0, 2.4, 0.14, h + 0.05, PINE_DARK)
    # the tyre, flat like a seat
    y, R, ri = 0.45, 0.36, 0.19
    it.ring("y", 0, 0, R - 0.03, ri, y, 0.035, RUBBER, steps=9)
    it.ring("y", 0, 0, R, ri + 0.012, y + 0.035, 0.13, RUBBER, steps=9)
    it.ring("y", 0, 0, R - 0.03, ri, y + 0.165, 0.035, "#383b40", steps=9)
    for k in range(12):  # tread blocks
        a = 30 * k + 15
        c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
        it.p("box", (R + 0.0) * c, (R + 0.0) * s, 0.016, 0.075, y + 0.045, 0.11, BLACK, rot=a)
    # three chains to one swivel
    hub = h - 0.2
    it.cyl(0, 0, 0.05, 0.05, hub - 0.02, 0.22, STEEL)
    it.cyl(0, 0, 0.11, 0.11, hub - 0.03, 0.03, STEEL_DARK)
    for a in (90, 210, 330):
        c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
        lo, hi = (0.275 * c, y + 0.19, 0.275 * s), (0.04 * c, hub - 0.02, 0.04 * s)
        it.rod(lo, hi, 0.012, STEEL)
        it.sphere(0.275 * c, 0.275 * s, 0.05, 0.05, y + 0.18, 0.05, STEEL_DARK)
        for k in range(5):  # links
            t = (k + 0.5) / 5
            p = [lo[i] + (hi[i] - lo[i]) * t for i in range(3)]
            it.box(p[0], p[2], 0.03, 0.03, p[1] - 0.045, 0.09, STEEL)
    it.s_circle(0, 0, R)
    it.s_circle(0, 0, ri)
    it.s_line(-1.2, 0, 1.2, 0)
    for sx in (-1, 1):
        it.s_line(sx * 1.05, -0.62, sx * 1.05, 0.62)
    return finish(it, ["tire swing", "rubber tyre", "play equipment", "garden swing", "swivel"], {"wood": (PINE_DARK, "wood"), "body": (RUBBER, "seat")}, ("garden", "kids"))


def sunk_trampoline() -> T:
    it = T("trampoline_in_ground", "In-ground trampoline with a flush surround", "kids")
    R = 1.5
    def disc(rr: float) -> list[tuple[float, float]]:
        return [(rr * math.cos(TAU * k / 22), rr * math.sin(TAU * k / 22)) for k in range(22)]

    it.poly("y", disc(R + 0.35), 0, 0.035, TURF)
    it.poly("y", disc(R + 0.32), 0.03, 0.02, TURF)
    it.ring("y", 0, 0, R, R - 0.3, 0.049, 0.035, GREEN, steps=11)
    it.ring("y", 0, 0, R + 0.03, R - 0.03, 0.049, 0.026, GREEN_DARK, steps=11)
    it.poly("y", disc(R - 0.27), 0.049, 0.015, "#101113")
    it.poly("y", disc(R - 0.4), 0.06, 0.012, "#24272b")
    for a in range(0, 360, 15):  # springs between the pad and the mat
        c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
        it.p("box", (R - 0.35) * c, (R - 0.35) * s, 0.12, 0.022, 0.063, 0.012, STEEL, rot=a)
    for a in (0, 90):
        it.p("box", 0, 0, 0.5, 0.03, 0.0715, 0.004, "#f1f1ee", rot=a + 45)
    for k in range(8):  # grass tufts round the edge
        a = 45 * k + 20
        c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
        for j in range(2):
            x, z = (R + 0.17) * c + 0.04 * j, (R + 0.17) * s
            it.loft(x, z, 0.03, 0.03, 0.045, 0.09 + 0.03 * j, LEAF, tx=x + 0.03 * (1 - 2 * j), tz=z + 0.02, tw=0.004, td=0.004)
    it.s_circle(0, 0, R)
    it.s_circle(0, 0, R - 0.3)
    return finish(it, ["sunken trampoline", "ground level", "bounce", "jumping", "play equipment"], {"fabric": (GREEN, "fabric"), "plant": (TURF, "plant")}, ("garden", "kids"))


def slide() -> T:
    it = T("garden_slide_ladder", "Freestanding garden slide with a ladder", "kids")
    H = 1.25
    # the wavy chute runs to the front
    line = [(-0.32, H), (-0.12, H - 0.005), (0.08, H - 0.1), (0.42, 0.83), (0.62, 0.7), (0.82, 0.6), (1.16, 0.31), (1.38, 0.17), (1.58, 0.12), (1.78, 0.115)]
    it.poly("x", band(line, 0.03), 0, 0.44, YELLOW)
    for s in (-1, 1):
        it.poly("x", band([(z, y + 0.055) for z, y in line], 0.13), s * 0.23, 0.035, YELLOW)
        it.poly("x", band([(z, y + 0.125) for z, y in line], 0.03), s * 0.23, 0.05, "#d29f28")
    # the ladder
    for s in (-1, 1):
        it.rod((s * 0.23, 0, -0.82), (s * 0.23, H + 0.02, -0.32), 0.055, BLUE)
        it.poly("x", band([(-0.33, H - 0.02), (-0.33, H + 0.3), (-0.22, H + 0.42), (-0.04, H + 0.36), (0.06, H + 0.05)], 0.034), s * 0.262, 0.034, BLUE)  # hand hoops
        it.rod((s * 0.21, 0, 0.12), (s * 0.21, H - 0.05, -0.18), 0.05, BLUE)
        it.box(s * 0.24, -0.36, 0.05, 1.12, 0.0, 0.045, BLUE)
        it.rod((s * 0.2, 0.0, 1.22), (s * 0.2, 0.25, 1.22), 0.05, BLUE)
    for k in range(5):
        y = 0.19 + 0.205 * k
        it.box(0, -0.82 + 0.5 * y / (H + 0.02), 0.43, 0.09, y, 0.032, RED)
    it.box(0, 0.09, 0.42, 0.04, 0.12, 0.04, BLUE)
    it.box(0, 1.22, 0.45, 0.06, 0.0, 0.03, BLUE)
    it.box(0, -0.23, 0.45, 0.2, H - 0.06, 0.035, BLUE)
    it.s_rect(0, 0.7, 0.46, 2.1)
    it.s_rect(0, -0.57, 0.5, 0.5)
    for k in range(4):
        it.s_line(-0.25, -0.78 + 0.11 * k, 0.25, -0.78 + 0.11 * k)
    return finish(it, ["playground slide", "chute", "toddler", "play equipment", "climbing"], {"accent": (YELLOW, "main"), "body": (BLUE, "frame")}, PLAY)


def stepping_logs() -> T:
    it = T("balance_logs_stepping", "Wooden balance stepping logs", "kids")
    # a curved row of stumps that rise and fall, and a beam to walk along
    path = ((-1.35, 0.28, 0.2, 0.34), (-0.95, 0.02, 0.3, 0.3), (-0.55, 0.3, 0.4, 0.32), (-0.12, 0.05, 0.28, 0.3), (0.22, 0.38, 0.18, 0.34))
    for k, (x, z, h, w) in enumerate(path):
        it.lathe(x, z, w, w, 0, h, (BARK, "#745a45")[k % 2], [[1, 0], [0.94, 0.15], [0.97, 0.7], [0.93, 1], [0, 1]])
        it.cyl(x, z, w * 0.84, w * 0.84, h - 0.01, 0.016, CUT)
        it.cyl(x, z, w * 0.56, w * 0.56, h - 0.01, 0.0185, "#b98d58")
        it.cyl(x, z, w * 0.46, w * 0.46, h - 0.01, 0.021, CUT)
        it.cyl(x, z, w * 0.14, w * 0.14, h - 0.01, 0.0235, "#a87a48")
    log(it, "x", 0.98, 0.27, 0.2, 1.2, 0.21)
    it.box(0.98, 0.2, 1.17, 0.12, 0.36, 0.018, CUT)  # flattened walking face
    for x in (0.55, 1.4):
        for s in (-1, 1):
            it.rod((x, 0.0, 0.2 + s * 0.19), (x, 0.3, 0.2 + s * 0.06), 0.075, PINE_DARK)
        it.box(x, 0.2, 0.074, 0.3, 0.1, 0.07, PINE_DARK)
    for x, z in ((-1.15, -0.12), (-0.35, -0.12), (0.1, -0.1), (-0.75, 0.42), (0.62, 0.52)):  # tufts of grass
        for j in range(3):
            it.loft(x + 0.03 * (j - 1), z, 0.026, 0.026, 0, 0.1 + 0.03 * (j % 2), LEAF, tx=x + 0.07 * (j - 1), tz=z + 0.02, tw=0.004, td=0.004)
    for x, z, _h, w in path:
        it.s_circle(x, z, w / 2)
    it.s_rect(0.98, 0.2, 1.2, 0.21)
    return finish(it, ["stepping stumps", "tree stumps", "balance beam", "natural play", "forest school"], {"wood": (CUT, "wood"), "body": (BARK, "main")}, ("garden", "kids"))


def seesaw() -> T:
    it = T("seesaw_double", "Double-ended garden seesaw", "kids")
    y, a = 0.48, math.radians(9)
    c, s = math.cos(a), math.sin(a)

    def at(u: float, v: float, z: float) -> tuple[float, float, float]:
        return (u * c - v * s, y + u * s + v * c, z)

    # the stand
    for sz in (-1, 1):
        for sx in (-1, 1):
            it.rod((sx * 0.3, 0.0, sz * 0.16), (0, y + 0.03, sz * 0.13), 0.06, BLUE)
        it.box(0, sz * 0.16, 0.72, 0.06, 0, 0.035, BLUE)
        it.cylz(0, sz * 0.145, 0.06, 0.12, y, STEEL_DARK)
    it.box(0.33, 0, 0.06, 0.3, 0.0, 0.034, BLUE)
    it.box(-0.33, 0, 0.06, 0.3, 0.0, 0.034, BLUE)
    it.cylz(0, 0, 0.38, 0.045, y, STEEL)
    # the beam, one end down
    it.rod(at(-1.15, 0.03, 0), at(1.15, 0.03, 0), 0.09, PINE, wide=0.15)
    for e in (-1, 1):
        it.rod(at(e * 0.86, 0.092, 0), at(e * 1.18, 0.092, 0), 0.035, RED, wide=0.27)  # seat
        it.rod(at(e * 1.165, 0.1, 0), at(e * 1.2, 0.27, 0), 0.032, RED, wide=0.27)  # low backrest
        # handlebar
        for sz in (-1, 1):
            it.rod(at(e * 0.7, 0.07, sz * 0.045), at(e * 0.7, 0.3, sz * 0.045), 0.026, STEEL)
        p = at(e * 0.7, 0.3, 0)
        it.cylz(p[0], 0, 0.34, 0.032, p[1], STEEL)
        for sz in (-1, 1):
            it.cylz(p[0], sz * 0.13, 0.1, 0.044, p[1], BLACK)
        # half a tyre as a bumper under each end
        q = at(e * 1.02, 0.0, 0)
        low = max(0.0, q[1] - 0.17)
        it.poly("z", [(px, max(py, 0.0)) for px, py in arc(q[0], q[1], q[1] - low, q[1] - low - 0.04, 180, 360, 9)], 0, 0.12, RUBBER)
    it.s_rect(0, 0, 2.35, 0.15)
    for e in (-1, 1):
        it.s_rect(e * 1.02, 0, 0.32, 0.27, True)
        it.s_line(e * 0.7, -0.17, e * 0.7, 0.17)
    it.s_rect(0, 0, 0.7, 0.36)
    return finish(it, ["teeter totter", "playground", "two seats", "rocker", "play equipment"], {"wood": (PINE, "wood"), "accent": (RED, "seat"), "body": (BLUE, "frame")}, ("garden", "kids"))


def chalkboard() -> T:
    it = T("chalkboard_outdoor", "Outdoor chalkboard with a chalk shelf", "kids")
    W, y0, y1 = 1.3, 0.42, 1.3
    for s in (-1, 1):
        x = s * (W / 2 + 0.035)
        it.box(x, 0, 0.075, 0.075, 0, 1.44, PINE)
        it.loft(x, 0, 0.09, 0.09, 1.44, 0.035, PINE_DARK, tx=x, tz=0, tw=0.03, td=0.03)
        for sz in (-1, 1):
            it.rod((x, 0.0, sz * 0.32), (x, 0.38, sz * 0.02), 0.06, PINE)
        it.box(x, 0, 0.06, 0.7, 0, 0.05, PINE)
    it.box(0, 0, W, 0.022, y0, y1 - y0, "#2c3a35")
    for y in (y0 - 0.03, y1 - 0.02):
        it.box(0, 0, W, 0.05, y, 0.055, PINE_DARK)
    # the shelf with a lip, chalks and a duster
    it.box(0, 0.075, W, 0.12, y0 - 0.012, 0.022, PINE)
    it.box(0, 0.137, W, 0.014, y0 - 0.012, 0.042, PINE)
    for k, c in enumerate(("#f4f4f0", "#e88fa8", "#f0d060", "#8fc4e8", "#9ed08a", "#e8a060")):
        it.cylx(-0.5 + 0.12 * k, 0.09 + 0.012 * (k % 2), 0.085, 0.022, y0 + 0.021, c)
    it.rbox(0.4, 0.09, 0.15, 0.055, y0 + 0.01, 0.045, OAK, r=0.2)
    it.box(0.4, 0.09, 0.152, 0.057, y0 + 0.0095, 0.014, "#e9e2d2")
    # a child's drawing: sun, house, flower, hills
    z, w = 0.013, 0.006
    it.cylz(-0.43, z, w, 0.15, 1.1, "#f0d060")
    for a in range(0, 360, 60):
        c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
        it.rod((-0.43 + 0.095 * c, 1.1 + 0.095 * s, z), (-0.43 + 0.145 * c, 1.1 + 0.145 * s, z), 0.014, "#f0d060", wide=w)
    chalk = "#f4f4f0"
    hx, hy = 0.02, 0.6
    for a, b in (((hx - 0.17, hy), (hx + 0.17, hy)), ((hx - 0.2, hy + 0.27), (hx, hy + 0.45)), ((hx + 0.2, hy + 0.27), (hx, hy + 0.45)), ((hx - 0.2, hy + 0.27), (hx + 0.2, hy + 0.27))):
        it.rod((a[0], a[1], z), (b[0], b[1], z), 0.014, "#e88fa8" if a[1] > hy else chalk, wide=w)
    for x in (hx - 0.17, hx + 0.17):
        it.box(x, z, 0.014, w + 0.003, hy, 0.27, chalk)
    it.box(hx, z, 0.09, w, hy + 0.007, 0.16, "#8fc4e8")
    it.box(0.44, z, 0.014, w, 0.6, 0.24, "#9ed08a")
    it.rod((0.44, 0.66, z), (0.52, 0.73, z), 0.014, "#9ed08a", wide=w)
    for a in range(0, 360, 72):
        it.cylz(0.44 + 0.055 * math.sin(math.radians(a)), z, w + 0.003, 0.065, 0.89 + 0.055 * math.cos(math.radians(a)), "#e88fa8")
    it.cylz(0.44, z + 0.003, w + 0.002, 0.055, 0.89, "#f0d060")
    it.s_rect(0, 0, W + 0.15, 0.05, True)
    it.s_rect(0, 0.08, W, 0.12)
    for s in (-1, 1):
        it.s_line(s * 0.685, -0.35, s * 0.685, 0.35)
    return finish(it, ["blackboard", "drawing board", "outdoor easel", "art", "messy play"], {"wood": (PINE, "wood"), "accent": (PINE_DARK, "frame")}, PLAY)


# ------------------------------------------------------------------------------------------------ catios and rabbits

WIRE = "#8a9399"
SAGE = "#8fa58b"
HAY = "#d9c06a"
DOOR_SLOT = {"id": "door", "kind": "contact", "name": {"en": "Door"}}
Pts = list[tuple[float, float]]


def flat(it: T, x: float, z: float, turn: float, pts: Pts, deep: float, color: str, out: float = 0.0, **kw) -> None:
    """An upright plate: `pts` are (along, up) from the point (x, z); `turn` 0 faces the front, 90 a side; `out` moves it outwards."""
    c, s = math.cos(math.radians(turn)), math.sin(math.radians(turn))
    x, z = x - out * s, z + out * c
    us, vs = [q[0] for q in pts], [q[1] for q in pts]
    mu, mv = (min(us) + max(us)) / 2, (min(vs) + max(vs)) / 2
    su, sv = max(us) - min(us), max(vs) - min(vs)
    fr = [[round((u - mu) / su, 4), round((v - mv) / sv, 4)] for u, v in pts]
    side = turn == 90
    if turn and not side:
        kw["rot"] = turn
    it.p("poly", x + mu * c, z + mu * s, *((deep, su) if side else (su, deep)), min(vs), sv, color, axis="x" if side else "z", pts=fr, **kw)


def frame_of(outer: Pts, inner: Pts) -> Pts:
    """A closed frame as one outline: the two rings meet at a hair's breadth of a cut after their first corner."""
    (ax, ay), (bx, by) = outer[0], inner[0]
    e = 0.0006
    return [*outer, (ax, ay + e), (bx, by + e), *inner[:0:-1], (bx, by)]


def frame(a0: float, a1: float, y0: float, y1: float, t: float, y1b: float | None = None) -> Pts:
    """A rectangular frame `t` wide; with `y1b` its top slopes from y1 (at a0) to y1b (at a1)."""
    yb = y1 if y1b is None else y1b
    return frame_of([(a0, y0), (a1, y0), (a1, yb), (a0, y1)], [(a0 + t, y0 + t), (a1 - t, y0 + t), (a1 - t, yb - t), (a0 + t, y1 - t)])


def wires(line: Pts, t: float) -> Pts:
    """A square-cornered line of wire made into an outline `t` thick."""
    left, right = [], []
    n = len(line)
    for i, (a, c) in enumerate(line):
        steps = []
        for p, q in ((line[i - 1], line[i]) if i else (line[0], line[1]), (line[i], line[i + 1]) if i < n - 1 else (line[-2], line[-1])):
            ln = math.hypot(q[0] - p[0], q[1] - p[1])
            steps.append(((q[0] - p[0]) / ln, (q[1] - p[1]) / ln))
        (ux, uy), (vx, vy) = steps
        k = t / 2 / max(0.3, 1 + ux * vx + uy * vy)
        ox, oy = -(uy + vy) * k, (ux + vx) * k
        left.append((a + ox, c + oy))
        right.append((a - ox, c - oy))
    return left + right[::-1]


def snakes(count: int, lo: float, hi: float, ends) -> list[Pts]:
    """`count` wires between lo and hi, six to a line; `ends(q)` gives both ends of the wire at q."""
    at = [lo + (hi - lo) * (k + 1) / (count + 1) for k in range(count)]
    out = []
    for i in range(0, count, 6):
        line: Pts = []
        for k, q in enumerate(at[i : i + 6]):
            line += ends(q) if k % 2 == 0 else ends(q)[::-1]
        out.append(line)
    return out


def mesh(it: T, x: float, z: float, turn: float, a0: float, a1: float, y0: float, top, up: int, across: int, out: float = 0.0, y1: float | None = None, t: float = 0.006, **kw) -> None:
    """Wire netting in a panel. Up to six wires are one part: they run up and down like a snake, their bends lie in the frame.

    `top` is the height of the upright wires, a number or a function of their place; the level wires stop at `y1`.
    """
    high = top if callable(top) else lambda _a: top
    level = y1 if y1 is not None else high(a0)
    for line in snakes(up, a0, a1, lambda q: [(q, y0), (q, high(q))]):
        flat(it, x, z, turn, wires(line, t), 0.004, WIRE, out + 0.0025, **kw)
    for line in snakes(across, y0, level, lambda q: [(a0, q), (a1, q)]):
        flat(it, x, z, turn, wires(line, t), 0.004, WIRE, out - 0.0025, **kw)


def net(it: T, x0: float, x1: float, z0: float, z1: float, y: float, nx: int, nz: int) -> None:
    """Level netting over the top: nx wires from front to back, nz from side to side."""
    for line in snakes(nx, x0, x1, lambda q: [(q, z0), (q, z1)]):
        it.poly("y", wires(line, 0.006), y, 0.004, WIRE)
    for line in snakes(nz, z0, z1, lambda q: [(x0, q), (x1, q)]):
        it.poly("y", wires(line, 0.006), y - 0.005, 0.004, WIRE)


def cat_lying(it: T, x: float, y: float, z: float, turn: float, fur: str, light: str, k: float = 1.0) -> None:
    """A cat that lies with its head up, 40 cm long; 11 parts."""
    b = Body(it, x, y, z, turn, k)
    b.put("shell", -0.03, 0, 0, 0.32, 0.17, 0.145, fur, side=[[0, 0, 0.7], [0.25, 0, 1], [0.7, 0, 0.9], [1, 0.05, 0.7]], plan=[[0, 0.55], [0.3, 1], [0.7, 0.85], [1, 0.5]], round=0.5)
    b.put("sphere", 0.12, 0, 0.09, 0.115, 0.12, 0.105, fur)
    b.put("sphere", 0.166, 0, 0.1, 0.04, 0.058, 0.04, light)
    b.put("sphere", 0.184, 0, 0.123, 0.012, 0.016, 0.012, "#c77a72")
    b.eyes(0.165, 0.028, 0.15, 0.016)
    for s in (-1, 1):
        tip = b.at(0.112, s * 0.044, 0)
        b.put("loft", 0.112, s * 0.035, 0.175, 0.025, 0.044, 0.052, fur, tx=tip[0], tz=tip[2], tw=0.008 * k, td=0.008 * k)
        b.put("rbox", 0.155, s * 0.034, 0, 0.12, 0.04, 0.036, light, round=0.45)
    b.rod((-0.16, 0.0, 0.022), (-0.08, 0.13, 0.02), 0.034, fur)


def cat_walking(it: T, x: float, y: float, z: float, turn: float, fur: str, light: str, k: float = 1.0) -> None:
    """A cat on the move, 30 cm high at the head; 14 parts."""
    b = Body(it, x, y, z, turn, k)
    b.put("shell", 0, 0, 0.125, 0.33, 0.115, 0.125, fur, side=[[0, 0.3, 0.9], [0.25, 0.1, 1], [0.6, 0.05, 0.92], [1, 0.3, 0.95]], plan=[[0, 0.6], [0.3, 1], [0.75, 0.9], [1, 0.55]], round=0.5)
    b.put("sphere", 0.195, 0, 0.205, 0.105, 0.11, 0.1, fur)
    b.put("sphere", 0.238, 0, 0.214, 0.036, 0.054, 0.038, light)
    b.put("sphere", 0.254, 0, 0.235, 0.012, 0.015, 0.011, "#c77a72")
    b.eyes(0.236, 0.026, 0.262, 0.015)
    for s in (-1, 1):
        tip = b.at(0.186, s * 0.04, 0)
        b.put("loft", 0.186, s * 0.032, 0.287, 0.024, 0.04, 0.05, fur, tx=tip[0], tz=tip[2], tw=0.007 * k, td=0.007 * k)
        b.rod((0.115, s * 0.032, 0.17), (0.115 + 0.04 * s, s * 0.032, 0.0), 0.036, light)
        b.rod((-0.125, s * 0.034, 0.18), (-0.125 - 0.04 * s, s * 0.034, 0.0), 0.038, fur)
    b.rod((-0.155, 0, 0.215), (-0.24, 0, 0.29), 0.028, fur)
    b.rod((-0.235, 0, 0.28), (-0.255, 0, 0.36), 0.025, light)


def rabbit(it: T, x: float, y: float, z: float, turn: float, fur: str, light: str, k: float = 1.0) -> None:
    """A rabbit that sits on all fours, 34 cm long; 11 parts."""
    b = Body(it, x, y, z, turn, k)
    b.put("shell", -0.03, 0, 0, 0.27, 0.15, 0.17, fur, side=[[0, 0.05, 0.6], [0.35, 0, 1], [0.75, 0.05, 0.85], [1, 0.25, 0.75]], plan=[[0, 0.55], [0.35, 1], [0.75, 0.8], [1, 0.5]], round=0.5)
    b.put("sphere", 0.12, 0, 0.095, 0.115, 0.085, 0.095, fur)
    b.put("sphere", 0.158, 0, 0.1, 0.045, 0.055, 0.045, light)
    b.eyes(0.14, 0.035, 0.155, 0.017)
    for s in (-1, 1):
        b.rod((0.1, s * 0.022, 0.175), (0.055, s * 0.036, 0.3), 0.016, fur, wide=0.036)
        b.put("sphere", -0.07, s * 0.058, 0, 0.15, 0.06, 0.11, fur)
    b.put("sphere", -0.17, 0, 0.05, 0.055, 0.06, 0.055, light)
    b.put("rbox", 0.1, 0, 0, 0.09, 0.085, 0.045, light, round=0.45)


def shelf(it: T, x: float, z: float, w: float, d: float, y: float) -> None:
    it.box(x, z, w, d, y, 0.03, OAK, top=SAGE)


def grass_pot(it: T, x: float, y: float, z: float, w: float, d: float, h: float, color: str, n: int) -> None:
    """A planter of cat grass."""
    it.loft(x, z, w * 0.86, d * 0.86, y, h, color, tx=x, tz=z, tw=w, td=d, top=SOIL)
    for k in range(n):
        u = (k + 0.5) / n - 0.5
        it.poly("z", [(x + u * w * 0.8 + a * w * 0.42 / n, y + h + c * 0.17 - 0.004) for a, c in ((-1, 0), (-1.5, 0.8), (-0.7, 0.35), (-0.4, 1), (-0.05, 0.4), (0.5, 0.95), (0.55, 0.35), (1.4, 0.75), (1, 0))], z + (0.12 if k % 2 else -0.12) * d, 0.012, LEAF if k % 2 else "#7fb352")


def window_catio() -> T:
    it = T("catio_window_box", "Window box catio on brackets", "pets")
    W, D, y0, h0, h1 = 1.0, 0.5, 0.26, 1.02, 1.14  # floor, front height, height at the wall
    t = 0.04
    it.box(0, D / 2, W, D, y0, 0.03, OAK)
    it.box(0, D / 2 - 0.01, W - 2 * t, D - 0.07, y0 + 0.028, 0.012, SAGE)
    b = y0 + 0.03
    flat(it, 0, D - t / 2, 0, frame(-W / 2, W / 2, b, h0, t), t, PINE)
    mesh(it, 0, D - t / 2, 0, -W / 2 + 0.02, W / 2 - 0.02, b + 0.02, h0 - 0.02, 12, 6)
    for s in (-1, 1):
        flat(it, s * (W / 2 - t / 2), 0, 90, frame(0.0, D - t, b, h1, t, h0 + 0.01), t, PINE)
        mesh(it, s * (W / 2 - t / 2), 0, 90, 0.02, D - t - 0.02, b + 0.02, lambda a: h1 - 0.02 - a * 0.23, 6, 6, y1=h0 - 0.02)
        it.box(s * 0.36, 0.02, 0.05, 0.04, 0.0, y0, PINE_DARK)  # brackets
        it.box(s * 0.36, 0.23, 0.045, 0.42, y0 - 0.045, 0.045, PINE_DARK)
        it.rod((s * 0.36, 0.05, 0.03), (s * 0.36, y0 - 0.03, 0.36), 0.04, PINE_DARK)
    it.rod((0, h1 + 0.012, 0.0), (0, h0 + 0.004, D + 0.06), 0.012, GLASS, wide=W + 0.08)  # clear sloping roof
    it.box(0, 0.014, W + 0.09, 0.028, h1 + 0.012, 0.03, PINE_DARK)
    # inside: a raised half shelf with a sleeper, a look-out below and a pot of grass
    shelf(it, -0.21, 0.23, 0.48, 0.3, 0.68)
    it.box(0.025, 0.23, 0.03, 0.28, b, 0.4, OAK)
    cat_lying(it, -0.2, 0.71, 0.24, -62, "#7d8086", "#eceae4", 0.9)
    cat_sitting(it, 0.24, b + 0.01, 0.25, -14, "#c98a4a", "#f3e6d2", 0.95)
    grass_pot(it, -0.3, b + 0.01, 0.34, 0.26, 0.12, 0.09, TERRACOTTA, 3)
    it.s_rect(0, D / 2, W, D)
    it.s_rect(-0.21, 0.23, 0.48, 0.3)
    return finish(it, ["cat window box", "cat balcony", "cat enclosure", "window perch", "mesh"], {"wood": (PINE, "wood"), "fabric": (SAGE, "fabric")}, ("garden", "balcony"), mount="wall", wall_y=0.75)


def lean_to_catio() -> T:
    it = T("catio_lean_to_walk_in", "Walk-in lean-to catio with a clear roof", "pets")
    W, D, hf, hb, t = 3.0, 1.8, 1.98, 2.28, 0.06
    zf = D - t / 2
    x0 = W / 2
    # the front: one large frame, a door in its left bay
    flat(it, 0, zf, 0, frame(-x0, x0, 0, hf, t), t, PINE)
    d0, d1 = -x0 + t, -0.6
    for x in (d1 + t / 2, 0.45 + t / 2):
        it.box(x, zf, t, t - 0.004, t - 0.002, hf - 2 * t + 0.004, PINE)
    for a0, a1 in ((d1 + t, 0.45), (0.45 + t, x0 - t)):
        mesh(it, 0, zf, 0, a0 - 0.02, a1 + 0.02, 0.04, hf - 0.04, 12, 12)
        it.box((a0 + a1) / 2, zf, a1 - a0, t - 0.01, 0.95, 0.05, PINE)
    door = {"slot": "door", "kind": "open", "hinge": "left", "amount": 70}
    flat(it, 0, zf + 0.008, 0, frame(d0 + 0.006, d1 - 0.006, t + 0.006, hf - t - 0.006, 0.055), 0.045, OAK, bind=door)
    mesh(it, 0, zf + 0.008, 0, d0 + 0.03, d1 - 0.03, t + 0.03, hf - t - 0.03, 6, 12, bind=door)
    it.box((d0 + d1) / 2, zf + 0.008, d1 - d0 - 0.1, 0.04, 0.95, 0.055, OAK, bind=door)
    it.box(d1 - 0.035, zf + 0.045, 0.022, 0.04, 1.02, 0.12, BLACK, bind=door)
    for s in (-1, 1):  # sides with a sloping top
        x = s * (x0 - t / 2)
        flat(it, x, 0, 90, frame(0, D - t, 0, hb, t, hf + 0.01), t, PINE)
        mesh(it, x, 0, 90, 0.04, D - t - 0.04, 0.04, lambda a: hb - 0.04 - a * (hb - hf - 0.01) / (D - t), 12, 12, y1=hf - 0.05)
    # clear sheets on rafters
    for x in (-0.75, 0.75):
        it.rod((x, hb - 0.03, 0.0), (x, hf - 0.02, D - t), 0.045, PINE)
    it.rod((0, hb + 0.012, 0.0), (0, hf + 0.0, D + 0.12), 0.012, GLASS, wide=W + 0.12)
    it.box(0, 0.02, W + 0.13, 0.04, hb + 0.012, 0.045, PINE_DARK)
    # shelves at several heights on the house side, ramps between them
    for x, y, w in ((0.95, 0.5, 0.8), (-0.15, 1.05, 0.7), (1.05, 1.6, 0.7), (-1.05, 1.5, 0.6)):
        shelf(it, x, 0.17, w, 0.32, y)
    for x in (-1.05, -0.15, 1.0):  # uprights against the house carry the shelves
        it.box(x, 0.03, 0.07, 0.05, 0, hb - 0.03, PINE_DARK)
    it.rod((-0.35, 0.02, 0.42), (0.6, 0.52, 0.26), 0.026, OAK, wide=0.22)
    it.rod((0.17, 1.065, 0.17), (0.74, 1.61, 0.17), 0.026, OAK, wide=0.2)
    # the hammock hangs between two posts
    hz = 1.05
    for x in (0.52, 1.36):
        it.box(x, hz, 0.05, 0.05, 0, 0.98, PINE_DARK)
        it.cylz(x, hz, 0.42, 0.03, 0.95, PINE_DARK)
    it.poly("z", band(bezier((0.52, 0.95), (0.94, 0.55), (1.36, 0.95), 9), 0.014), hz, 0.36, "#c9785a")
    cat_lying(it, 0.96, 0.762, hz, -70, "#8a8d92", "#f0eee8", 1.0)
    it.s_rect(0, D / 2, W, D)
    it.s_line(d0, zf, d1, zf)
    it.s_rect(0.94, hz, 0.84, 0.36)
    it.s_rect(0.95, 0.17, 0.8, 0.32)
    it.s_rect(-0.6, 0.17, 1.5, 0.32)
    return finish(it, ["cat patio", "cat enclosure", "cat run", "cat veranda", "mesh"], {"wood": (PINE, "frame"), "fabric": ("#c9785a", "fabric"), "accent": (SAGE, "second")}, ("garden", "terrace"), slots=[DOOR_SLOT])


def tower_catio() -> T:
    it = T("catio_tower_tree", "Tall catio tower round a real trunk", "pets")
    R, H, t = 0.6, 2.1, 0.045  # a six-sided tower: corner radius, wall height
    ap, half = R * math.cos(math.pi / 6), R / 2

    def six(r: float) -> Pts:
        return [(r * math.cos(math.radians(60 * k)), r * math.sin(math.radians(60 * k))) for k in range(6)]

    it.poly("y", six(R), 0, 0.04, PINE_DARK)
    it.poly("y", six(R - 0.05), 0.038, 0.012, TURF)
    b = 0.04
    for k in range(6):
        turn = 60 * k
        c, s = math.cos(math.radians(turn)), math.sin(math.radians(turn))
        o = ap - t / 2
        kw = {"bind": {"slot": "door", "kind": "open", "hinge": "left", "amount": 60}} if k == 0 else {}
        e = 0.0 if k else 0.008
        flat(it, -o * s, o * c, turn, frame(-half + 0.012 + e, half - 0.012 - e, b + e, H, t), t, OAK if k == 0 else PINE, **kw)
        mesh(it, -o * s, o * c, turn, -half + 0.03, half - 0.03, b + 0.025, H - 0.02, 6, 12 if k in (0, 1, 5) else 6, **kw)
    it.box(half - 0.045, ap + 0.014, 0.02, 0.03, 1.0, 0.11, BLACK, bind={"slot": "door", "kind": "open", "hinge": "left", "amount": 60})
    # the roof: a low six-sided hat
    it.poly("y", six(R + 0.05), H, 0.035, PINE_DARK)
    for k, (r0, y, h) in enumerate(((R + 0.03, H + 0.034, 0.1), (R * 0.66, H + 0.13, 0.09))):
        it.lathe(0, 0, 2 * r0, 2 * r0, y, h, GREEN_DARK if k == 0 else GREEN, [[1, 0], [0.6, 1], [0, 1]])
    it.sphere(0, 0, 0.09, 0.09, H + 0.205, 0.09, OAK)
    # a real trunk with side branches
    it.lathe(0, 0, 0.17, 0.17, 0.045, H - 0.04, "#8a6b50", [[1, 0], [0.78, 0.08], [0.85, 0.3], [0.62, 0.55], [0.7, 0.75], [0.5, 1], [0, 1]])
    it.rod((0.03, 0.85, 0.0), (0.33, 1.28, 0.16), 0.06, "#7b5e46")
    it.rod((-0.03, 1.3, 0.0), (-0.3, 1.78, 0.1), 0.05, "#7b5e46")
    # the spiral of shelves
    for k in range(7):
        a0 = 200 - 62 * k
        pts = [(0.05 * math.cos(math.radians(a0)), 0.05 * math.sin(math.radians(a0)))]
        pts += [(0.43 * math.cos(math.radians(a0 + d)), 0.43 * math.sin(math.radians(a0 + d))) for d in (-33, -17, 0, 17, 33)]
        it.poly("y", pts, 0.28 + 0.245 * k, 0.028, OAK, top=SAGE)
    k = 2
    a = math.radians(200 - 62 * k)
    cat_sitting(it, 0.28 * math.cos(a), 0.28 + 0.245 * k + 0.028, 0.28 * math.sin(a), 5, "#4a4b50", "#f0eee8", 0.9)
    for k in range(6):
        p, q = six(R)[k], six(R)[(k + 1) % 6]
        it.s_line(*p, *q)
    it.s_circle(0, 0, 0.43)
    it.s_circle(0, 0, 0.08)
    return finish(it, ["cat tree", "cat enclosure", "spiral shelves", "cat aviary", "mesh"], {"wood": (PINE, "frame"), "body": (GREEN_DARK, "top"), "fabric": (SAGE, "fabric")}, ("garden", "terrace", "balcony"), slots=[DOOR_SLOT])


def garden_catio() -> T:
    it = T("catio_garden_gable", "Large garden catio with a gable roof", "pets")
    W, D, he, hr, t = 3.5, 2.5, 1.82, 2.45, 0.07
    x0, zf = W / 2, D / 2 - t / 2
    slope = (hr - he) / x0

    def under(a: float) -> float:
        return hr - 0.05 - abs(a) * slope

    house = frame_of([(-x0, 0), (x0, 0), (x0, he), (0, hr), (-x0, he)], [(-x0 + t, t), (x0 - t, t), (x0 - t, he - t * 0.55), (0, hr - t * 1.1), (-x0 + t, he - t * 0.55)])
    for z in (zf, -zf):
        flat(it, 0, z, 0, house, t, PINE)
    dw = 0.46  # half the door's width
    for s in (-1, 1):
        it.box(s * (dw + t / 2), zf, t, t - 0.006, t - 0.002, 2.21 - t, PINE)
        a0, a1 = sorted((s * (dw + 0.05), s * (x0 - 0.05)))
        mesh(it, 0, zf, 0, a0, a1, 0.05, under, 12, 12, y1=he - 0.03)
        # side walls
        flat(it, s * (x0 - t / 2), 0, 90, frame(-D / 2 + t, D / 2 - t, 0, he - 0.03, t), t, PINE)
        mesh(it, s * (x0 - t / 2), 0, 90, -D / 2 + 0.1, D / 2 - 0.1, 0.05, he - 0.06, 12, 6)
        # clear roof sheets
        it.rod((s * (x0 + 0.12), he - 0.12 * slope + 0.012, 0), (0, hr + 0.012, 0), 0.014, GLASS, wide=D + 0.2)
    it.box(0, zf, 2 * dw, t - 0.01, 1.98, 0.06, PINE)
    mesh(it, 0, -zf, 0, -x0 + 0.05, x0 - 0.05, 0.05, under, 12, 6, y1=he - 0.03)
    it.box(0, 0, 0.1, D + 0.21, hr + 0.012, 0.04, PINE_DARK)
    door = {"slot": "door", "kind": "open", "hinge": "left", "amount": 75}
    flat(it, 0, zf + 0.008, 0, frame(-dw + 0.008, dw - 0.008, t + 0.008, 1.972, 0.065), 0.045, OAK, bind=door)
    mesh(it, 0, zf + 0.008, 0, -dw + 0.04, dw - 0.04, t + 0.04, 1.94, 6, 12, bind=door)
    it.box(0, zf + 0.008, 2 * dw - 0.13, 0.04, 0.95, 0.06, OAK, bind=door)
    it.box(dw - 0.045, zf + 0.045, 0.024, 0.04, 1.03, 0.13, BLACK, bind=door)
    # a climbing tree with platforms
    tx, tz = 1.0, -0.35
    bark = "#8a6b50"
    it.lathe(tx, tz, 0.24, 0.24, 0, 1.75, bark, [[1, 0], [0.7, 0.07], [0.62, 0.5], [0.45, 1], [0, 1]])
    it.rod((tx, 0.7, tz), (tx - 0.42, 1.18, tz + 0.2), 0.09, bark)
    it.rod((tx, 0.4, tz), (tx + 0.3, 0.755, tz + 0.27), 0.08, bark)
    for x, z, y, w in ((tx - 0.44, tz + 0.21, 1.17, 0.5), (tx + 0.33, tz + 0.3, 0.78, 0.44), (tx, tz, 1.73, 0.56)):
        it.cyl(x, z, w, w, y, 0.035, OAK, top=SAGE)
    cat_lying(it, tx - 0.43, 1.205, tz + 0.2, 12, "#c98a4a", "#f3e6d2", 1.05)
    # a bench for people
    bx, bz = -0.98, -0.72
    for s in (-1, 1):
        it.poly("x", [(bz - 0.22, 0), (bz - 0.16, 0), (bz - 0.16, 0.36), (bz + 0.14, 0.36), (bz + 0.14, 0), (bz + 0.2, 0), (bz + 0.2, 0.42), (bz - 0.18, 0.42), (bz - 0.24, 0.86), (bz - 0.29, 0.86)], bx + s * 0.52, 0.05, OAK)
    it.box(bx, bz, 1.2, 0.42, 0.42, 0.035, OAK)
    it.rod((bx, 0.55, bz - 0.21), (bx, 0.84, bz - 0.245), 0.03, OAK, wide=1.2)
    grass_pot(it, -1.15, 0, 0.55, 0.75, 0.3, 0.24, CEDAR, 4)
    it.s_rect(0, 0, W, D)
    it.s_line(0, -D / 2, 0, D / 2)
    it.s_circle(tx, tz, 0.28)
    it.s_rect(bx, bz, 1.2, 0.42)
    it.s_rect(-1.15, 0.55, 0.75, 0.3)
    return finish(it, ["cat enclosure", "cat run", "cat house", "cat aviary", "mesh"], {"wood": (PINE, "frame"), "body": (OAK, "wood"), "fabric": (SAGE, "fabric")}, GARDEN, slots=[DOOR_SLOT])


def cat_walkway() -> T:
    it = T("catio_tunnel_run", "Raised cat tunnel run on posts", "pets")
    L, D, y, h, t = 3.0, 0.45, 1.2, 0.45, 0.035
    # square ends, flush, so that the next length or a catio joins on
    for x in (-L / 2 + t / 2, -0.5, 0.5, L / 2 - t / 2):
        flat(it, x, 0, 90, frame(-D / 2, D / 2, y, y + h, t), t, PINE)
    for s in (-1, 1):
        for yy in (y + 0.001, y + h - t + 0.001):
            it.box(0, s * (D / 2 - t / 2), L - 0.002, t - 0.002, yy, t - 0.002, PINE)
        for k in range(3):
            mesh(it, -1.0 + k, s * (D / 2 - t / 2), 0, -0.5, 0.5, y + 0.015, y + h - 0.015, 6, 0)
        mesh(it, 0, s * (D / 2 - t / 2), 0, -L / 2 + 0.02, L / 2 - 0.02, y + 0.03, y + h - 0.03, 0, 3)
    it.box(0, 0, L - 0.01, D - 2 * t + 0.01, y + 0.008, 0.022, OAK, top=SAGE)
    net(it, -L / 2 + 0.02, L / 2 - 0.02, -D / 2 + 0.02, D / 2 - 0.02, y + h - 0.014, 18, 2)
    # posts with a cross arm and two braces
    for x in (-1.0, 1.0):
        it.box(x, 0, 0.09, 0.09, 0, y - 0.05, PINE_DARK)
        it.box(x, 0, 0.08, D - 0.01, y - 0.052, 0.052, PINE_DARK)
        for s in (-1, 1):
            it.rod((x + s * 0.03, y - 0.42, 0), (x + s * 0.33, y - 0.004, 0), 0.05, PINE_DARK)
        it.box(x, 0, 0.2, 0.2, 0, 0.03, STEEL_DARK)
    cat_walking(it, 0.12, y + 0.03, 0.0, -90, "#c98a4a", "#f3e6d2", 1.0)
    it.s_rect(0, 0, L, D)
    for k in range(5):
        it.s_line(-1.0 + 0.5 * k, -D / 2, -1.0 + 0.5 * k, D / 2)
    return finish(it, ["cat walkway", "catio", "cat bridge", "cat enclosure", "mesh"], {"wood": (PINE, "frame"), "body": (PINE_DARK, "legs"), "fabric": (SAGE, "fabric")}, ("garden", "terrace"))


def rabbit_hutch() -> T:
    it = T("rabbit_hutch_two_storey", "Two-storey rabbit hutch with a ramp", "pets")
    W, D, y, hf, hb, t = 1.2, 0.6, 0.6, 1.08, 1.2, 0.045
    x0, zf = W / 2, D / 2 - t / 2
    for s in (-1, 1):
        it.box(s * (x0 - t / 2), zf, t, t, 0, hf, PINE)
        it.box(s * (x0 - t / 2), -zf, t, t, 0, hb, PINE)
        # boarded above, mesh below
        it.poly("x", [(-D / 2 + t, y - 0.02), (D / 2 - t, y - 0.02), (D / 2 - t, hf), (-D / 2 + t, hb - 0.01)], s * (x0 - 0.018), 0.02, CEDAR)
        flat(it, s * (x0 - t / 2), 0, 90, frame(-D / 2 + t, D / 2 - t, 0, y - 0.02, 0.035), 0.035, PINE)
        mesh(it, s * (x0 - t / 2), 0, 90, -D / 2 + t + 0.02, D / 2 - t - 0.02, 0.02, y - 0.04, 6, 6)
    it.box(0, -zf, W - 2 * t, 0.02, 0, hb - 0.03, CEDAR)
    it.box(0, 0, W - 0.03, D - 0.03, y - 0.045, 0.03, OAK)  # upper floor
    it.box(0, 0, W - 0.1, D - 0.1, 0, 0.014, TURF)
    # lower front: a mesh run
    flat(it, 0, zf, 0, frame(-x0 + t, x0 - t, 0, y + 0.012, t), 0.04, PINE)
    mesh(it, 0, zf, 0, -x0 + t + 0.02, x0 - t - 0.02, 0.02, y - 0.02, 12, 6)
    # upper front: the closed sleeping room on the left, the mesh door on the right
    m = -0.06
    it.box(m, zf, t, 0.04, y + 0.01, hf - y - 0.01, PINE)
    lw = m - t / 2 + x0 - t
    it.box(-x0 + t + lw / 2, zf + 0.004, lw - 0.01, 0.026, y + 0.018, hf - y - 0.05, CEDAR)
    for k in range(3):
        it.box(-x0 + t + lw / 2, zf + 0.0175, lw - 0.03, 0.003, y + 0.12 + 0.1 * k, 0.005, "#7d4c2c")
    it.box(m - t / 2 - 0.05, zf + 0.026, 0.022, 0.024, y + 0.21, 0.07, BLACK)
    it.box(0, zf, W - 2 * t, 0.036, hf - 0.034, 0.034, PINE)
    door = {"slot": "door", "kind": "open", "hinge": "right", "amount": 80}
    a0, a1 = m + t / 2 + 0.005, x0 - t - 0.005
    flat(it, 0, zf + 0.004, 0, frame(a0, a1, y + 0.018, hf - 0.04, 0.036), 0.03, OAK, bind=door)
    mesh(it, 0, zf + 0.004, 0, a0 + 0.02, a1 - 0.02, y + 0.035, hf - 0.055, 6, 6, bind=door)
    it.box(a0 + 0.018, zf + 0.028, 0.02, 0.024, y + 0.21, 0.07, BLACK, bind=door)
    it.box(m, -0.02, 0.018, D - 0.1, y - 0.016, 0.47, CEDAR)  # the wall of the sleeping room
    it.box(0.24, -0.05, 0.5, 0.3, y - 0.016, 0.035, HAY)
    # the ramp to the run
    it.rod((-0.28, 0.02, 0.05), (0.45, y - 0.03, 0.05), 0.02, OAK, wide=0.2)
    for k in range(5):
        q = 0.12 + 0.17 * k
        it.box(-0.28 + 0.73 * q, 0.05, 0.02, 0.19, 0.028 + (y - 0.05) * q, 0.014, PINE_DARK)
    # the felt roof
    it.rod((0, hb + 0.022, -D / 2 - 0.05), (0, hf - 0.008, D / 2 + 0.09), 0.024, CHARCOAL, wide=W + 0.12)
    rabbit(it, -0.33, 0.014, 0.13, -40, "#a97f58", "#f3ece0", 0.92)
    it.s_rect(0, 0, W, D)
    it.s_line(m, -D / 2, m, D / 2)
    return finish(it, ["bunny", "rabbit house", "pet hutch", "small animals", "guinea pig"], {"wood": (PINE, "frame"), "body": (CEDAR, "wood"), "accent": (CHARCOAL, "top")}, GARDEN, slots=[DOOR_SLOT])


def rabbit_walk_in() -> T:
    it = T("rabbit_run_walk_in", "Large walk-in rabbit run", "pets")
    W, D, H, t = 3.0, 2.0, 1.9, 0.06
    x0, zf = W / 2, D / 2 - t / 2
    it.box(0, 0, W - 0.04, D - 0.04, 0, 0.02, TURF)
    flat(it, 0, zf, 0, frame(-x0, x0, 0, H, t), t, PINE)
    d0, d1 = 0.55, 1.38  # the door on the right
    it.box(d0 - t / 2, zf, t, t - 0.004, t - 0.002, H - 2 * t + 0.004, PINE)
    it.box(-0.5, zf, t, t - 0.004, t - 0.002, H - 2 * t + 0.004, PINE)
    it.box((d1 + x0 - t) / 2, zf, x0 - t - d1, t - 0.004, t - 0.002, H - 2 * t + 0.004, PINE)
    mesh(it, 0, zf, 0, -x0 + 0.04, d0 - t + 0.02, 0.04, H - 0.04, 18, 12)
    door = {"slot": "door", "kind": "open", "hinge": "right", "amount": 70}
    flat(it, 0, zf + 0.008, 0, frame(d0 + 0.006, d1 - 0.006, t + 0.006, H - t - 0.006, 0.055), 0.045, OAK, bind=door)
    mesh(it, 0, zf + 0.008, 0, d0 + 0.03, d1 - 0.03, t + 0.03, H - t - 0.03, 6, 12, bind=door)
    it.box(d0 + 0.036, zf + 0.045, 0.022, 0.04, 0.95, 0.12, BLACK, bind=door)
    for s in (-1, 1):
        flat(it, s * (x0 - t / 2), 0, 90, frame(-D / 2 + t, D / 2 - t, 0, H, t), t, PINE)
        mesh(it, s * (x0 - t / 2), 0, 90, -D / 2 + t + 0.03, D / 2 - t - 0.03, 0.04, H - 0.04, 12, 6)
    flat(it, 0, -zf, 0, frame(-x0, x0, 0, H, t), t, PINE)
    mesh(it, 0, -zf, 0, -x0 + 0.04, x0 - 0.04, 0.04, H - 0.04, 6, 6)
    # netting overhead and a felt sheet over the hutch end
    net(it, -x0 + 0.03, x0 - 0.03, -D / 2 + 0.03, D / 2 - 0.03, H - 0.02, 6, 6)
    it.box(-0.95, 0, 1.2, D + 0.08, H + 0.001, 0.03, GREEN_DARK)
    # the small hutch on legs' height, with its pitched roof
    hx, hz = -0.98, -0.55
    it.box(hx, hz, 0.72, 0.5, 0.0, 0.42, CEDAR)
    it.poly("z", [(hx - 0.13, 0.05), (hx + 0.07, 0.05), (hx + 0.07, 0.24), (hx + 0.02, 0.29), (hx - 0.08, 0.29), (hx - 0.13, 0.24)], hz + 0.252, 0.008, "#2b211a")
    it.poly("z", [(hx - 0.43, 0.4), (hx + 0.43, 0.4), (hx, 0.62)], hz, 0.58, CHARCOAL)
    # a pipe to run through
    it.ring("z", 0.02, 0.165, 0.165, 0.14, -0.3, 0.75, "#a9643f")
    # hay rack and water bottle on the netting
    it.poly("x", [(-0.968, 0.3), (-0.92, 0.3), (-0.7, 0.62), (-0.968, 0.62)], 0.8, 0.5, OAK)
    it.rbox(0.8, -0.82, 0.46, 0.22, 0.56, 0.17, HAY, r=0.4)
    it.cyl(0.21, -0.928, 0.085, 0.085, 0.3, 0.2, "#9cc9dd")
    it.rod((0.21, 0.31, -0.928), (0.21, 0.2, -0.86), 0.016, STEEL)
    rabbit(it, -0.45, 0.02, 0.45, -35, "#8d8f94", "#f0eee8", 1.0)
    rabbit(it, 0.55, 0.02, -0.02, 40, "#b98550", "#f5ede0", 1.0)
    it.s_rect(0, 0, W, D)
    it.s_rect(hx, hz, 0.72, 0.5)
    it.s_rect(0.02, -0.3, 0.33, 0.75)
    it.s_line(d0, zf, d1, zf)
    return finish(it, ["bunny", "rabbit enclosure", "pet aviary", "pet run", "small animals"], {"wood": (PINE, "frame"), "body": (CEDAR, "wood"), "accent": (GREEN_DARK, "top")}, GARDEN, slots=[DOOR_SLOT])


def catio_items() -> list[Item]:
    """Five more catios: at a window, against the house, a tower, a large one in the garden and a tunnel run."""
    return [window_catio(), lean_to_catio(), tower_catio(), garden_catio(), cat_walkway()]


def rabbit_items() -> list[Item]:
    """A two-storey hutch and a walk-in run."""
    return [rabbit_hutch(), rabbit_walk_in()]


def wildlife_items() -> list[Item]:
    """Ideas 301 to 330, in the list's order, then the other catios and the rabbit homes."""
    return [
        hedgehog_house(), hedgehog_fence(), bee_hotel(), bat_box(), swift_brick(), robin_box(), owl_box(), bug_hotel(), frog_shelter(), log_pile(),
        window_feeder(), hanging_feeder(), ground_feeder(), squirrel_box(), butterfly_dish(), catio(), dog_wash(), weave_poles(), dog_tunnel(), guinea_run(),
        mud_kitchen(), splash_table(), treehouse(), nest_swing(), tyre_swing(), sunk_trampoline(), slide(), stepping_logs(), seesaw(), chalkboard(),
        *catio_items(), *rabbit_items(),
    ]
