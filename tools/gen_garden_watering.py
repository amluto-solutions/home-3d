"""Hoses, watering by hand and irrigation for the pack amluto.garden-tools: our own designs, true sizes.

`watering_items()` gives the models; tools/gen_garden_packs.py writes the pack.

Water is a live part like that of the sprinklers and the drip line of amluto.outdoor: a "level" part on a valve or
switch slot, there while the valve is open. The app lets an item throw water with its irrigation zone when its id holds
the word "sprinkler" (frontend/src/irrigation.ts), so only the two sprinklers here have it in their id.
"""

from __future__ import annotations

from collections.abc import Iterable
import math

from gen_garden_glass import (
    ALU, BLACK, BRASS, CEDAR, CHARCOAL, CREAM, GLASS, LEAF, LEAF2, LEAF3, SOIL, SOIL_DARK, STEEL, TIMBER, TIMBER_DARK,
    K, Pt, band, bar, curve, frame_ring, hoop, lettuce, pot, sprig,
)
from pack_builder import Item

HOSE, HOSE_DARK, YELLOW = "#4a9a55", "#3a7f46", "#f0c33a"
GALV, WATER, STONE = "#a9b0b4", "#9fd6f5", "#b6b0a3"
CASE, CASE_DARK = "#55695c", "#3d4d43"

GARDEN = ["garden", "terrace"]
VALVE = {"id": "water", "kind": "level", "name": {"en": "Water valve"}, "domains": ["valve", "switch", "input_boolean"]}
WET = {"bind": {"slot": "water", "kind": "level"}}


# ------------------------------------------------------------------------------------------------- hoses


def smooth(pts: list[Pt], n: int) -> list[Pt]:
    """`n` points on a soft line through `pts`."""
    out = []
    m = len(pts) - 1
    for i in range(n):
        t = i / (n - 1) * m
        k = min(int(t), m - 1)
        f = t - k
        p0, p1, p2, p3 = pts[max(k - 1, 0)], pts[k], pts[k + 1], pts[min(k + 2, m)]
        out.append(tuple(0.5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f**3) for a, b, c, d in zip(p0, p1, p2, p3, strict=True)))
    return out


def lay(it: K, pts: list[Pt], y: float = 0.0, dia: float = 0.024, color: str = HOSE, chunks: int = 2, soft: bool = True, **kw) -> None:
    """A hose on the ground along `pts` (x, z): a flat body and a narrower back on it, so that it looks round."""
    line = smooth(pts, 11 * chunks + 1) if soft else pts
    for c in range(chunks):
        part = line[11 * c : 11 * c + 12]
        it.poly("y", band(part, dia), y + dia * 0.2, dia * 0.6, color, finish="accent", **kw)
        it.poly("y", band(part, dia * 0.58), y, dia, color, finish="accent", **kw)


def coil_y(it: K, x: float, z: float, y: float, r: float, turns: int, dia: float = 0.024, colors: Iterable[str] = (HOSE, HOSE_DARK)) -> None:
    """A hose coiled flat: rings on top of each other, each a little out of place."""
    cs = tuple(colors)
    for k in range(turns):
        rr = r + 0.012 * ((k * 2) % 3 - 1)
        it.poly("y", hoop(x + 0.008 * ((k * 5) % 3 - 1), z + 0.008 * ((k * 4) % 3 - 1), rr, dia), y + dia * 0.86 * k, dia * 0.96, cs[k % len(cs)], finish="accent")


def hang(it: K, x: float, y: float, z: float, r: float, turns: int, drop: float = 1.2, dia: float = 0.024) -> None:
    """A hose coil that hangs over a hook: the inside of its top is at the height `y`, it is `drop` as long as wide."""
    for k in range(turns):
        rr = r + 0.014 * ((k * 2) % 3 - 1)
        it.poly("z", hoop(x + 0.004 * ((k * 5) % 3 - 1), y - rr * drop + dia / 2 + 0.002 * (k % 2), rr, dia, rr * drop), z + dia * 0.9 * k, dia * 0.96, HOSE if k % 2 else HOSE_DARK, finish="accent")


def drum(it: K, x: float, z: float, y: float, r: float, length: float, color: str = HOSE, n: int = 7) -> None:
    """The hose wound on a drum that lies across: ridges side by side."""
    p = length / n
    for k in range(n):
        it.cylx(x - length / 2 + p * (k + 0.5), z, p * 1.02 if k % 2 == 0 else p * 1.3, 2 * r - (0.012 if k % 2 else 0), y, color if k % 2 == 0 else HOSE_DARK, finish="accent")


def gun(it: K, y: float = 0.0, color: str = YELLOW) -> None:
    """A spray gun that lies on its side in the item's present frame; the hose comes in at (0, 0), it points along +x."""
    it.poly("y", [(-0.01, -0.016), (0.075, -0.018), (0.1, -0.075), (0.19, -0.085), (0.19, -0.04), (0.125, -0.034), (0.105, 0.016), (-0.01, 0.016)], y + 0.002, 0.03, color)
    it.cylx(0.2, -0.0625, 0.03, 0.05, y + 0.025, CHARCOAL)
    it.poly("y", bar((0.12, -0.028), (0.075, 0.03), 0.01), y + 0.011, 0.012, CHARCOAL)
    it.cylx(-0.016, 0, 0.03, 0.03, y + 0.017, CHARCOAL)


def nozzle(it: K, y: float = 0.0) -> None:
    """A straight brass nozzle on the hose end at (0, 0), pointing along +x."""
    it.cylx(0.015, 0, 0.045, 0.036, y + 0.018, YELLOW)
    it.cylx(0.065, 0, 0.07, 0.028, y + 0.016, BRASS)
    it.cylx(0.105, 0, 0.02, 0.034, y + 0.017, BRASS)


def flower(it: K, x: float, z: float, y: float, s: float, color: str, eye: str = "#f4dc6a") -> None:
    it.lathe(x, z, s, y, s * 0.4, color, [(0.12, 0), (0.55, 0.45), (1, 0.85), (0.94, 1), (0.4, 0.7), (0, 0.6)])
    it.post(x, z, s * 0.26, y + s * 0.2, s * 0.14, eye)


def basket(it: K, x: float, z: float, y: float, dia: float, cols: tuple[str, str], n: int = 8, eyes: bool = True, leaves: int = 5, trails: int = 6) -> None:
    """A full hanging basket: its rim is at the height `y`; leaves trail over the rim, flowers stand in the green."""
    h = dia * 0.5
    it.lathe(x, z, dia, y - h, h, "#6d5236", [(0, 0), (0.5, 0.08), (0.85, 0.42), (1, 0.9), (1, 1), (0, 1)])
    it.lathe(x, z, dia * 1.08, y - h * 0.1, h * 0.52, LEAF, [(0.8, 0), (1, 0.25), (0.93, 0.5), (0.7, 0.78), (0.35, 0.95), (0, 1)])
    sprig(it, x, z, y + h * 0.05, dia * 0.86, dia * 0.5, LEAF2, 2, 65, LEAF3)
    for k in range(leaves):  # leaves that stick out of the green at uneven angles and heights
        it.leaf(x, z, y + h * (0.02, 0.24, 0.1, 0.3, 0.0, 0.2, 0.12)[k], 360 / leaves * k + (12 if k % 2 else -8), dia * (0.34 if k % 2 else 0.42), dia * 0.2, dia * 0.05, (LEAF2, LEAF3, LEAF)[k % 3], start=dia * (0.2 if k % 2 else 0.3))
    for k, low in enumerate((1.25, 0.7, 1.0, 0.55, 1.4, 0.8)[:trails]):  # trailing stems of uneven length, leafy down both sides
        a = 360 / trails * k + 35 + 9 * (k % 2)
        c, sn, w, d = math.cos(math.radians(a)), math.sin(math.radians(a)), dia * 0.25, h * low
        half = [(0.3, 0.12), (0.5, -0.12), (0.26, -0.24), (0.42, -0.45), (0.2, -0.55), (0.3, -0.76), (0.0, -1.0)]
        pts = [(u * w, v * d) for u, v in half] + [(-u * w * 0.9, (v - 0.07) * d) for u, v in half[-2::-1]]
        lo, hi = -d, 0.12 * d
        it.p("poly", x + dia * 0.525 * c, z + dia * 0.525 * sn, w, dia * 0.035, y + lo, hi - lo, LEAF3 if k % 2 else LEAF2, axis="z", rot=round((a + 270) % 360, 1), pts=[[round(u / w, 4), round((v - lo) / (hi - lo) - 0.5, 4)] for u, v in pts])
    for k in range(n):
        top = k >= n - 2
        a = 2 * math.pi * k / (n - 2) + 0.3
        rad = dia * (0.17 if top else 0.52)
        fx, fz, fy = x + rad * math.cos(a), z + rad * math.sin(a), y + (h * 0.45 if top else h * (0.0 if k % 2 else 0.16))
        s = dia * 0.27
        if eyes:
            flower(it, fx, fz, fy, s, cols[k % 2])
        else:
            it.lathe(fx, fz, s, fy, s * 0.42, cols[k % 2], [(0.12, 0), (0.55, 0.45), (1, 0.85), (0.94, 1), (0.4, 0.7), (0, 0.6)])


# ------------------------------------------------------------------------------------------------- hose storage


def reel_post() -> K:
    it = K("hose_reel_swivel_post", "Freestanding retractable hose reel on a swivel post", (0.56, 0.62, 1.15), "outdoor")
    m = {"finish": "metal"}
    it.lathe(0, 0, 0.42, 0, 0.03, CHARCOAL, [(1, 0), (1, 0.6), (0.9, 1), (0, 1)], **m)
    for k in range(4):
        a = math.radians(45 + 90 * k)
        it.post(0.17 * math.cos(a), 0.17 * math.sin(a), 0.028, 0.025, 0.016, STEEL)
    it.post(0, 0, 0.055, 0.03, 0.55, "#5d6469", **m)
    it.post(0, 0, 0.085, 0.55, 0.05, BLACK)  # swivel collar
    it.turned_to(0, 0, -58)
    it.poly("z", [(-0.13, 0.62), (-0.13, 0.95), (-0.115, 0.95), (-0.115, 0.632), (0.115, 0.632), (0.115, 0.95), (0.13, 0.95), (0.13, 0.62)], 0, 0.06, BLACK)  # yoke
    it.box(0, 0, 0.1, 0.09, 0.595, 0.03, BLACK)
    # the round case, its rims, and the slot that lets the hose out
    y = 0.88
    it.cylx(0, 0, 0.2, 0.46, y, CASE, finish="body")
    for sx in (-1, 1):
        it.cylx(sx * 0.103, 0, 0.022, 0.42, y, CASE_DARK, finish="body")
        it.cylx(sx * 0.12, 0, 0.03, 0.12, y, CHARCOAL)
    it.box(0, 0.2, 0.12, 0.1, y - 0.16, 0.11, BLACK)
    it.poly("x", band([(-0.09, y + 0.21), (-0.07, y + 0.28), (0.07, y + 0.28), (0.09, y + 0.21)], 0.026), 0, 0.07, BLACK)
    # the hose out of the slot, down in a bow, with its gun parked in the holder
    it.poly("x", band(curve(0.17, y - 0.23, 0.115, 0.13, 85, -170, 12), 0.02), 0, 0.02, HOSE, finish="accent")
    it.ball(0, 0.255, 0.05, y - 0.11, YELLOW)
    it.poly("x", [(0.2, y - 0.1), (0.235, y - 0.12), (0.31, y - 0.125), (0.31, y - 0.095), (0.24, y - 0.085)], 0, 0.034, YELLOW)
    it.turned_to()
    it.circle_symbol(0.42)
    return it.done(GARDEN, ["auto rewind", "hosepipe", "hose holder", "automatic reel", "hose cart", "watering", "swivelling"], role_names={"body": "case", "accent": "second"})


def cassette() -> K:
    it = K("hose_cassette_flat", "Portable flat hose cassette with a carry handle", (0.95, 0.5, 0.46), "outdoor")
    x, y, r = -0.22, 0.2, 0.17
    blue = "#3d78b8"
    for sx in (-1, 1):
        it.box(x + sx * 0.1, 0, 0.05, 0.2, 0, 0.03, CHARCOAL, finish="body")
    for k in range(4):  # the flat hose rolled up edge to edge
        it.poly("z", hoop(x, y, 0.145 - 0.026 * k, 0.026), 0, 0.055 - 0.004 * (k % 2), blue if k % 2 else "#2f629b", finish="accent")
    for sz in (-1, 1):
        it.poly("z", hoop(x, y, r, 0.024), sz * 0.04, 0.014, "#d8692e", finish="body")
        for d in (30, 90, 150):
            a = math.radians(d)
            c, s = r * math.cos(a), r * math.sin(a)
            it.poly("z", bar((x - c, y - s), (x + c, y + s), 0.018), sz * 0.04, 0.012, "#d8692e", finish="body")
        it.poly("z", bar((x - 0.1, 0.02), (x - 0.06, 0.07), 0.03), sz * 0.04, 0.0145, "#d8692e", finish="body")
        it.poly("z", bar((x + 0.1, 0.02), (x + 0.06, 0.07), 0.03), sz * 0.04, 0.0145, "#d8692e", finish="body")
    it.cylz(x, 0.0, 0.13, 0.055, y, CHARCOAL)
    it.poly("z", bar((x, y), (x + 0.07, y + 0.08), 0.02), 0.069, 0.014, CHARCOAL)  # crank
    it.cylz(x + 0.07, 0.1, 0.06, 0.024, y + 0.08, BLACK)
    it.poly("z", band([(x - 0.07, y + 0.15), (x - 0.06, y + 0.22), (x - 0.03, y + 0.245), (x + 0.03, y + 0.245), (x + 0.06, y + 0.22), (x + 0.07, y + 0.15)], 0.024), 0, 0.045, CHARCOAL)
    # the flat hose runs out over the ground to its nozzle
    it.poly("z", band([(x + 0.13, y - 0.09), (x + 0.15, 0.06), (x + 0.2, 0.012), (x + 0.26, 0.004)], 0.007), 0, 0.05, blue, finish="accent")
    it.poly("y", band(smooth([(x + 0.25, 0), (0.18, 0.02), (0.32, 0.1), (0.4, 0.17)], 12), 0.05), 0, 0.008, blue, finish="accent")
    it.turned_to(0.41, 0.178, 40)
    nozzle(it)
    it.turned_to()
    return it.done([*GARDEN, "balcony"], ["layflat hose", "hosepipe", "hose reel", "camping hose", "caravan", "hand crank", "compact"], role_names={"body": "main", "accent": "second"})


def wagon() -> K:
    it = K("hose_wagon_twin_drum", "Four-wheel twin-drum hose wagon", (0.72, 1.3, 1.0), "outdoor")
    m = {"finish": "body"}
    g = "#3f5d4a"
    for sx in (-1, 1):
        it.box(sx * 0.24, -0.06, 0.035, 0.98, 0.22, 0.035, g, **m)
        for z in (-0.4, 0.28):
            it.cylx(sx * 0.31, z, 0.075, 0.26, 0.13, BLACK)
            it.cylx(sx * 0.313, z, 0.08, 0.13, 0.13, CREAM)
        for z in (-0.3, 0.18):  # A-stands that carry the drums
            it.poly("x", bar((z - 0.13, 0.25), (z, 0.52), 0.025), sx * 0.24, 0.022, g, **m)
            it.poly("x", bar((z + 0.13, 0.25), (z, 0.52), 0.025), sx * 0.24, 0.021, g, **m)
    for z in (-0.53, -0.06, 0.41):
        it.box(0, z, 0.47, 0.034, 0.221, 0.034, g, **m)
    for z in (-0.4, 0.28):
        it.cylx(0, z, 0.6, 0.022, 0.13, STEEL)
        it.box(0, z, 0.46, 0.028, 0.125, 0.1, g, **m)
    for z, c in ((-0.3, "#c9a13b"), (0.18, HOSE)):
        for k in range(5):
            it.cylx(-0.16 + 0.08 * k, z, 0.075 if k % 2 == 0 else 0.09, 0.32 - (0.014 if k % 2 else 0), 0.52, c)
        for sx in (-1, 1):
            it.poly("x", hoop(z, 0.52, 0.205, 0.022), sx * 0.212, 0.012, g, **m)
            for d in (0, 60, 120):
                a = math.radians(d + 15)
                it.poly("x", bar((z - 0.2 * math.cos(a), 0.52 - 0.2 * math.sin(a)), (z + 0.2 * math.cos(a), 0.52 + 0.2 * math.sin(a)), 0.016), sx * 0.212, 0.01, g, **m)
        it.cylx(0.0, z, 0.52, 0.03, 0.52, STEEL)
        it.poly("x", bar((z, 0.52), (z + 0.09, 0.6), 0.02), 0.266, 0.012, STEEL)
        it.cylx(0.31, z + 0.09, 0.09, 0.028, 0.6, BLACK)
    # the pull handle at the front
    it.poly("x", bar((0.41, 0.2), (0.6, 0.86), 0.028), 0, 0.028, g, **m)
    it.cylx(0, 0.603, 0.3, 0.035, 0.87, BLACK)
    return it.done(["garden", "garage", "shed"], ["hose cart", "hose trolley", "hose reel", "two hoses", "large garden", "hosepipe", "pneumatic tyres"], role_names={"body": "frame"})


def swing_reel() -> K:
    it = K("hose_reel_metal_swing_out", "Wall-mounted swing-out metal reel with a folding crank", (0.6, 0.76, 0.52), "outdoor")
    b, y = "#33393d", 0.25
    m = {"finish": "body"}
    it.box(0, -0.373, 0.12, 0.014, 0.02, 0.46, b, **m)
    for yy in (0.06, 0.44):
        for sx in (-1, 1):
            it.cylz(sx * 0.04, -0.364, 0.012, 0.018, yy, STEEL)
    for yy in (0.08, 0.36):
        it.box(0, -0.335, 0.05, 0.07, yy, 0.03, b, **m)
    it.post(0, -0.3, 0.026, 0.06, 0.38, STEEL)  # the hinge pin
    it.turned_to(0, -0.3, 14)
    # a bracket like a gate leaf, with the drum between its two arms
    for yy in (0.13, 0.335):
        it.poly("y", [(-0.02, -0.02), (0.02, -0.02), (0.02, 0.08), (0.17, 0.1), (0.17, 0.36), (0.135, 0.36), (0.135, 0.128), (-0.135, 0.128), (-0.135, 0.36), (-0.17, 0.36), (-0.17, 0.1), (-0.02, 0.08)], yy, 0.022, b, **m)
    for sx in (-1, 1):
        it.box(sx * 0.1525, 0.34, 0.03, 0.036, 0.13, 0.227, b, **m)
        zc = 0.345
        it.poly("x", hoop(zc, y, 0.215, 0.022), sx * 0.116, 0.012, "#8f3b2c", finish="metal")
        for d in (0, 45, 90, 135):
            a = math.radians(d)
            it.poly("x", bar((zc - 0.21 * math.cos(a), y - 0.21 * math.sin(a)), (zc + 0.21 * math.cos(a), y + 0.21 * math.sin(a)), 0.018), sx * 0.116, 0.01, "#8f3b2c", finish="metal")
    drum(it, 0, 0.345, y, 0.165, 0.21, n=7)
    it.cylx(0, 0.345, 0.4, 0.032, y, STEEL)
    it.box(0.2, 0.375, 0.014, 0.1, y - 0.014, 0.028, b)  # the crank
    it.cylx(0.245, 0.415, 0.085, 0.03, y, "#a9753f")
    it.turned_to()
    return it.done(["garden", "terrace", "garage"], ["hosepipe", "hose holder", "swivel", "steel", "heavy duty", "wall reel", "crank handle"], mount="wall", wall_y=0.7, role_names={"body": "frame", "metal": "second", "accent": "details"})


def deck_box() -> K:
    it = K("hose_reel_deck_box", "Low-profile hose reel hidden in a deck box", (0.8, 0.52, 0.5), "outdoor")
    w = {"finish": "wood"}
    W, D, H = 0.76, 0.46, 0.43
    for sz in (-1, 1):
        for k in range(4):
            if sz > 0 and k == 1:  # the hose leaves through a gap in the second board
                for sx in (-1, 1):
                    it.box(sx * 0.2125, D / 2 - 0.01, 0.295, 0.02, 0.03 + 0.1 * k, 0.09, CEDAR, **w)
                continue
            it.box(0, sz * (D / 2 - 0.01), W - 0.04, 0.02, 0.03 + 0.1 * k, 0.09, CEDAR, **w)
    for sx in (-1, 1):
        for k in range(4):
            it.box(sx * (W / 2 - 0.01), 0, 0.02, D - 0.08, 0.03 + 0.1 * k, 0.09, CEDAR, **w)
        for sz in (-1, 1):
            it.box(sx * (W / 2 - 0.016), sz * (D / 2 - 0.016), 0.045, 0.045, 0, H, TIMBER_DARK, **w)
    it.box(0, 0, W - 0.04, D - 0.04, 0.02, 0.012, SOIL_DARK)
    lid = {"slot": "lid", "kind": "open", "hinge": "back", "amount": 80}
    for k in range(5):
        it.box(0, -0.2 + 0.1 * k, W + 0.03, 0.093, H + 0.002, 0.022, CEDAR, bind=lid, **w)
    for sx in (-1, 1):
        it.box(sx * 0.28, 0, 0.05, 0.42, H - 0.02, 0.021, TIMBER_DARK, bind=lid, **w)
    drum(it, 0, -0.02, 0.215, 0.14, 0.4, n=7)
    for sx in (-1, 1):
        it.cylx(sx * 0.215, -0.02, 0.014, 0.35, 0.215, CHARCOAL)
        it.box(sx * 0.25, -0.02, 0.03, 0.05, 0.03, 0.2, CHARCOAL)
    it.cylx(0, -0.02, 0.55, 0.03, 0.215, STEEL)
    it.poly("x", band([(0.1, 0.13), (0.2, 0.175), (0.255, 0.17), (0.285, 0.12), (0.285, 0.02)], 0.022), 0, 0.022, HOSE, finish="accent")
    it.poly("y", band([(0.0, 0.275), (0.0, 0.3), (0.03, 0.325), (0.09, 0.335), (0.15, 0.335)], 0.022), 0, 0.022, HOSE, finish="accent")
    it.turned_to(0.15, 0.335, 0)
    nozzle(it)
    it.turned_to()
    return it.done(GARDEN, ["hosepipe", "hose storage", "hidden hose", "wooden box", "patio", "decking", "slatted"], slots=[{"id": "lid", "kind": "contact", "name": {"en": "Lid"}}])


def in_ground() -> K:
    it = K("hose_reel_in_ground", "In-ground hose reel with a flush lid", (1.0, 0.8, 0.09), "outdoor")
    x, z, g = -0.2, -0.13, "#3f6b4a"
    it.turned_to(x, z, 0)
    it.p("poly", 0, 0, 0.54, 0.5, 0, 0.055, g, finish="body", pts=[[a / 0.54, b / 0.5] for a, b in frame_ring(0.27, 0.25, 0.03)])
    it.box(0, 0, 0.5, 0.46, 0, 0.006, SOIL_DARK)
    for k in range(5):  # the wound hose in the pit
        it.poly("y", hoop(0, 0, 0.19 - 0.025 * k, 0.0245), 0.006, 0.034 - 0.005 * (k % 2), HOSE if k % 2 else HOSE_DARK, finish="accent")
    it.post(0, 0, 0.13, 0.005, 0.036, CHARCOAL)
    for d in (0, 60, 120):
        it.p("box", 0, 0, 0.38, 0.018, 0.038, 0.006, CHARCOAL, rot=d)
    it.post(0.06, 0.02, 0.03, 0.04, 0.012, YELLOW)
    lid = {"slot": "lid", "kind": "open", "hinge": "back", "amount": 75}
    it.box(0, 0.0, 0.52, 0.48, 0.056, 0.014, g, bind=lid, finish="body")
    for k in range(6):  # grip ribs on the lid
        it.box(0, -0.19 + 0.076 * k, 0.46, 0.014, 0.069, 0.005, "#35593f", bind=lid, finish="body")
    it.poly("y", hoop(0, 0.215, 0.022, 0.008), 0.069, 0.01, STEEL, bind=lid)
    it.turned_to()
    lay(it, [(x + 0.15, z + 0.245), (0.0, 0.2), (0.06, 0.3), (0.22, 0.29), (0.33, 0.2)], 0, 0.024, chunks=1)
    it.box(x + 0.15, z + 0.252, 0.06, 0.03, 0, 0.05, CHARCOAL)
    it.turned_to(0.33, 0.2, -38)
    nozzle(it)
    it.turned_to()
    it.symbol = [{"shape": "rect", "x": x, "z": round(z / 0.8, 3), "w": 0.54, "d": 0.62}, {"shape": "circle", "x": x, "z": round(z / 0.8, 3), "r": 0.22}]
    return it.done(["garden"], ["hosepipe", "buried reel", "hidden hose", "lawn", "access box", "pop up hose", "valve box"], slots=[{"id": "lid", "kind": "contact", "name": {"en": "Lid"}}])


def cast_hanger() -> K:
    it = K("hose_hanger_cast_iron", "Decorative cast-iron hose hanger", (0.5, 0.2, 0.66), "outdoor")
    b = "#2b2e2d"
    f = {"finish": "body"}
    zb = -0.093
    # the back plate: a shield with a scroll to each side and a leaf on top
    it.poly("z", [(-0.03, 0.27), (-0.075, 0.33), (-0.06, 0.43), (-0.09, 0.5), (-0.04, 0.56), (0, 0.66), (0.04, 0.56), (0.09, 0.5), (0.06, 0.43), (0.075, 0.33), (0.03, 0.27), (0, 0.24)], zb, 0.014, b, **f)
    for sx in (-1, 1):  # C-scrolls that curl in beside the plate
        up = [(0.02, 0.56), (0.07, 0.6), (0.13, 0.6), (0.175, 0.56), (0.18, 0.5), (0.14, 0.465), (0.1, 0.48), (0.095, 0.515), (0.125, 0.53)]
        low = [(0.02, 0.4), (0.08, 0.43), (0.15, 0.42), (0.2, 0.37), (0.19, 0.31), (0.145, 0.295), (0.12, 0.325), (0.14, 0.35)]
        it.poly("z", band([(sx * u, v) for u, v in up], 0.016), zb, 0.018, b, **f)
        it.poly("z", band([(sx * u, v) for u, v in low], 0.016), zb, 0.018, b, **f)
    for y in (0.31, 0.53):
        it.cylz(0, zb + 0.01, 0.012, 0.02, y, STEEL)
    it.poly("z", bar((0, 0.55), (0, 0.63), 0.012), zb + 0.008, 0.012, "#4a4e4c", **f)
    # the saddle: a curved shelf that sticks out, with an upturned front
    sad = curve(0, 0.36, 0.13, 0.085, 155, 25, 10)
    it.poly("z", band(sad, 0.014), -0.02, 0.15, b, **f)
    it.poly("z", band(curve(0, 0.375, 0.14, 0.1, 160, 20, 10), 0.026), 0.06, 0.014, b, **f)
    hang(it, 0, 0.452, -0.072, 0.17, 5, 1.12)
    it.poly("z", band([(0.09, 0.105), (0.13, 0.06), (0.19, 0.055), (0.215, 0.12)], 0.022), 0.03, 0.022, HOSE, finish="accent")
    it.post(0.215, 0.03, 0.036, 0.11, 0.025, YELLOW)
    it.post(0.215, 0.03, 0.028, 0.13, 0.06, BRASS)
    return it.done(GARDEN, ["hosepipe", "hose holder", "wall hook", "victorian", "ornate", "scrolls", "hose rack"], mount="wall", wall_y=0.6, role_names={"body": "main", "accent": "second"})


def hose_pot() -> K:
    it = K("hose_pot_side_outlet", "Hose pot with a hole for the hose", (0.98, 0.72, 0.36), "outdoor")
    x, z = -0.18, -0.08
    c = "#3f6f86"
    it.lathe(x, z, 0.52, 0, 0.34, c, [(0.72, 0), (0.94, 0.3), (1, 0.62), (0.94, 0.88), (1, 0.93), (1, 1), (0.88, 1), (0.86, 0.6), (0, 0.55)], finish="pot")
    it.poly("y", hoop(x, z, 0.235, 0.012), 0.336, 0.007, "#5e93aa", finish="pot")
    coil_y(it, x, z, 0.18, 0.165, 7)
    coil_y(it, x, z, 0.18, 0.115, 6)
    it.post(x, z, 0.11, 0.18, 0.12, c, finish="pot")  # the cone in the middle
    # the outlet low in the side: a collar with the hose through it
    it.turned_to(x, z, 35)
    it.cylx(0.225, 0, 0.07, 0.085, 0.075, "#2d5366", finish="pot")
    it.cylx(0.24, 0, 0.044, 0.06, 0.075, BLACK)
    it.poly("z", band([(0.22, 0.075), (0.28, 0.072), (0.315, 0.05), (0.34, 0.02), (0.37, 0.012)], 0.024), 0, 0.024, HOSE, finish="accent")
    it.turned_to()
    a = math.radians(35)
    p = (x + 0.36 * math.cos(a), z + 0.36 * math.sin(a))
    lay(it, [p, (p[0] + 0.1, p[1] + 0.08), (p[0] + 0.2, p[1] + 0.02), (p[0] + 0.24, p[1] - 0.1)], 0, 0.024, chunks=1)
    it.turned_to(p[0] + 0.24, p[1] - 0.1, -78)
    gun(it)
    it.turned_to()
    return it.done(GARDEN, ["hosepipe", "hose storage", "hose bowl", "ceramic", "glazed pot", "hose holder", "patio"], role_names={"pot": "main", "accent": "second"})


def hanger_tap() -> K:
    it = K("hose_hanger_post_tap", "Freestanding hose hanger with a tap", (0.5, 0.42, 1.08), "outdoor")
    b = "#3b4145"
    f = {"finish": "body"}
    it.box(0, 0, 0.32, 0.3, 0, 0.014, b, **f)
    for sx in (-1, 1):
        for sz in (-1, 1):
            it.post(sx * 0.125, sz * 0.115, 0.024, 0.012, 0.012, STEEL)
    it.box(0, 0, 0.07, 0.07, 0.014, 1.04, b, **f)
    it.p("loft", 0, 0, 0.09, 0.09, 1.05, 0.035, b, tw=0.03, td=0.03, **f)
    # the hanger on the front, near the top
    it.poly("z", band(curve(0, 0.83, 0.14, 0.09, 160, 20, 10), 0.014), 0.105, 0.15, b, **f)
    it.poly("z", band(curve(0, 0.845, 0.15, 0.105, 162, 18, 10), 0.03), 0.186, 0.012, b, **f)
    hang(it, 0, 0.927, 0.05, 0.18, 5, 1.2)
    # the tap on the front, clear of the hose, with its hose tail
    ty, tz = 0.27, 0.125
    it.cylz(0, 0.075, 0.09, 0.032, ty + 0.03, BRASS)
    it.post(0, tz, 0.046, ty, 0.075, BRASS)
    it.post(0, tz, 0.018, ty + 0.075, 0.035, BRASS)
    it.box(0, tz, 0.09, 0.022, ty + 0.105, 0.015, "#b8322b")
    it.post(0, tz, 0.032, ty - 0.045, 0.05, BRASS)
    it.post(0, tz, 0.038, ty - 0.09, 0.05, YELLOW)
    it.poly("z", band([(0.0, ty - 0.085), (0.008, 0.13), (0.035, 0.08), (0.09, 0.06), (0.145, 0.09), (0.172, 0.2), (0.178, 0.45), (0.17, 0.72)], 0.022), tz, 0.022, HOSE, finish="accent")
    # a cane-shaped inlet pipe at the back
    it.post(0, -0.05, 0.022, 0.012, 0.62, STEEL)
    it.box(0, -0.045, 0.03, 0.03, 0.605, 0.03, STEEL)
    return it.done(GARDEN, ["hosepipe", "hose holder", "outside tap", "standpipe", "hose stand", "steel post", "garden tap"], role_names={"body": "main", "accent": "second"})


def twin_hooks() -> K:
    it = K("hose_hooks_twin_wall", "Twin wall hooks with a hose in a figure of eight", (0.9, 0.18, 0.4), "outdoor")
    b = "#33383b"
    f = {"finish": "body"}
    ax, y, peg = 0.275, 0.2, 0.285
    for sx in (-1, 1):
        it.box(sx * ax, -0.084, 0.05, 0.012, 0.2, 0.19, b, **f)
        for yy in (0.22, 0.37):
            it.cylz(sx * ax, -0.076, 0.01, 0.016, yy, STEEL)
        it.poly("x", band([(-0.08, peg), (0.0, peg), (0.055, peg + 0.005), (0.072, peg + 0.03), (0.075, peg + 0.075)], 0.02), sx * ax, 0.034, b, **f)
        it.ball(sx * ax, 0.075, 0.036, peg + 0.083, b, **f)
    # a lying eight: each turn is two loops that cross in the middle
    for k in range(4):
        w, h, z = 0.38 + 0.022 * ((k * 2) % 3), 0.118 + 0.002 * ((k * 2) % 3), -0.055 + 0.026 * k
        col = HOSE if k % 2 else HOSE_DARK
        eight = [(w * math.sin(t), y + h * math.sin(2 * t)) for t in (2 * math.pi * i / 22 for i in range(23))]
        it.poly("z", band(eight[:12], 0.023), z, 0.022, col, finish="accent")
        it.poly("z", band(eight[11:], 0.023), z + 0.004, 0.022, col, finish="accent")
    it.poly("z", band([(0.0, 0.2), (0.03, 0.13), (0.03, 0.05), (0.03, 0.02)], 0.023), 0.05, 0.022, HOSE, finish="accent")
    it.post(0.03, 0.05, 0.034, -0.0, 0.04, YELLOW)
    return it.done(["garden", "terrace", "garage", "shed"], ["hosepipe", "hose holder", "hose hanger", "cable hook", "coil", "metal hooks", "storage"], mount="wall", wall_y=1.0, role_names={"body": "main", "accent": "second"})


# ------------------------------------------------------------------------------------------------- watering by hand


def spiral_hose() -> K:
    it = K("hose_spiral_spray_gun", "Coiled spiral hose with a spray gun", (1.25, 0.6, 0.11), "outdoor")
    blue = "#2f7fc1"
    line = smooth([(-0.5, -0.12), (-0.28, 0.1), (0.0, 0.08), (0.2, -0.1), (0.4, -0.06)], 40)
    r = 0.045
    for k, (x, z) in enumerate(line):
        a, b = line[max(k - 1, 0)], line[min(k + 1, 39)]
        deg = math.degrees(math.atan2(b[1] - a[1], b[0] - a[0]))
        it.turned_to(x, z, deg + 14)
        it.poly("x", hoop(0, r + 0.0055, r, 0.011), 0, 0.012, blue if k % 2 else "#4a96d3", finish="accent")
    it.turned_to()
    # straight tails at both ends
    it.poly("y", band([(line[0][0] - 0.12, line[0][1] - 0.06), (line[0][0] - 0.05, line[0][1] - 0.06), (line[0][0], line[0][1] - 0.035)], 0.013), 0, 0.013, blue, finish="accent")
    it.turned_to(line[0][0] - 0.12, line[0][1] - 0.06, 180)
    it.cylx(0.02, 0, 0.05, 0.032, 0.016, YELLOW)
    it.turned_to(line[-1][0], line[-1][1] + 0.03, 12)
    it.box(0.035, 0, 0.09, 0.013, 0, 0.014, blue, finish="accent")
    it.turned_to(line[-1][0] + 0.09, line[-1][1] + 0.05, 12)
    gun(it)
    it.turned_to()
    return it.done([*GARDEN, "balcony"], ["curly hose", "coil hose", "hosepipe", "stretch hose", "expandable", "hand sprayer", "trigger nozzle"], role_names={"accent": "main"})


def loose_hose() -> K:
    it = K("hose_partly_unwound", "Partly unwound hose with a loose loop and nozzle", (1.7, 1.1, 0.13), "outdoor")
    cx, cz = -0.45, -0.15
    coil_y(it, cx, cz, 0, 0.27, 4)
    coil_y(it, cx + 0.01, cz, 0, 0.225, 3, colors=(HOSE_DARK, HOSE))
    # from the coil a wide loop that crosses itself, then the nozzle
    lay(it, [(cx, cz + 0.29), (-0.2, 0.18), (0.12, 0.2), (0.45, 0.1), (0.56, -0.2), (0.3, -0.38), (0.12, -0.2)], 0, 0.024, chunks=2)
    lay(it, [(0.12, -0.2), (0.1, 0.02), (0.13, 0.12)], 0, 0.024, chunks=1)
    lay(it, [(0.13, 0.12), (0.16, 0.22), (0.2, 0.29)], 0.012, 0.024, chunks=1)
    lay(it, [(0.2, 0.29), (0.3, 0.38), (0.48, 0.36), (0.6, 0.27)], 0, 0.024, chunks=1)
    it.turned_to(0.6, 0.27, -36)
    nozzle(it)
    it.turned_to()
    lay(it, [(cx - 0.27, cz - 0.02), (cx - 0.33, cz + 0.12), (cx - 0.32, cz + 0.26)], 0, 0.024, chunks=1)
    it.turned_to(cx - 0.32, cz + 0.26, 86)
    it.cylx(0.02, 0, 0.055, 0.036, 0.018, YELLOW)
    it.cylx(0.05, 0, 0.02, 0.03, 0.017, CHARCOAL)
    it.turned_to()
    return it.done(GARDEN, ["hosepipe", "garden hose", "coiled hose", "hose on the lawn", "watering", "untidy hose"], role_names={"accent": "main"})


def lance() -> K:
    it = K("watering_lance_wall_clips", "Long-reach watering lance on wall clips", (1.1, 0.16, 0.26), "outdoor")
    y, z = 0.15, 0.015
    it.box(-0.02, -0.071, 0.66, 0.018, 0.12, 0.055, TIMBER, finish="wood")
    for x in (-0.24, 0.2):
        it.box(x, -0.035, 0.03, 0.06, 0.135, 0.028, CHARCOAL)
        it.poly("x", band([(z - 0.022, y - 0.004), (z - 0.008, y - 0.013), (z + 0.008, y - 0.013), (z + 0.018, y - 0.004), (z + 0.02, y + 0.014)], 0.008), x, 0.034, CHARCOAL)
        it.box(x, z - 0.024, 0.032, 0.012, 0.135, 0.032, CHARCOAL)
    it.cylx(0.02, z, 0.72, 0.02, y, ALU, finish="metal")
    # the rose: a bent neck and a wide head
    it.poly("z", band([(0.37, y), (0.42, y + 0.004), (0.46, y - 0.012), (0.485, y - 0.035)], 0.02), z, 0.02, ALU, finish="metal")
    it.lathe(0.49, z, 0.105, 0.055, 0.06, "#2f8f86", [(0.94, 0), (1, 0.2), (0.9, 0.42), (0.35, 0.75), (0.25, 1), (0, 1)], finish="body")
    it.post(0.49, z, 0.088, 0.051, 0.006, ALU)
    # grip, trigger and the click-on hose end
    it.cylx(-0.37, z, 0.12, 0.036, y, "#2f8f86", finish="body")
    it.poly("z", [(-0.42, y + 0.016), (-0.36, y + 0.016), (-0.385, y - 0.02), (-0.425, y - 0.11), (-0.465, y - 0.105), (-0.44, y - 0.02)], z, 0.032, "#2f8f86", finish="body")
    it.poly("z", bar((-0.365, y - 0.015), (-0.39, y - 0.085), 0.01), z, 0.016, CHARCOAL)
    it.post(-0.448, z, 0.034, 0.005, 0.045, YELLOW)
    it.poly("z", bar((-0.43, y - 0.06), (-0.4, y - 0.06), 0.02), z + 0.0, 0.0345, CHARCOAL)
    return it.done(["garden", "terrace", "greenhouse", "shed"], ["watering wand", "hose attachment", "hanging baskets", "rose head", "sprayer", "extension", "tool rack"], mount="wall", wall_y=1.2, role_names={"body": "main", "metal": "second"})


def guide_roller() -> K:
    it = K("hose_guide_roller", "Hose guide roller for a border corner", (0.75, 0.75, 0.36), "outdoor")
    # the corner of a border: soil with a brick edge round it, plants behind
    it.poly("y", [(-0.37, -0.37), (0.13, -0.37), (0.13, 0.13), (-0.37, 0.13)], 0, 0.05, SOIL)
    for k in range(4):
        c = ("#a5553d", "#b26249")[k % 2]
        it.box(-0.31 + 0.125 * k, 0.16, 0.12, 0.06, 0, 0.075, c)
        it.box(0.16, -0.31 + 0.125 * k, 0.06, 0.12, 0, 0.075, c)
    it.box(0.16, 0.16, 0.06, 0.06, 0, 0.075, "#9a4c36")
    # the guide: a spike with a waisted roller and a round cap
    x = z = 0.245
    it.post(x, z, 0.05, 0, 0.02, CHARCOAL)
    it.lathe(x, z, 0.115, 0.02, 0.15, "#3d4a44", [(1, 0), (1, 0.1), (0.62, 0.28), (0.55, 0.5), (0.62, 0.72), (1, 0.9), (1, 1), (0, 1)], finish="body")
    it.post(x, z, 0.018, 0.17, 0.06, STEEL)
    it.lathe(x, z, 0.075, 0.21, 0.09, BRASS, [(0.4, 0), (0.5, 0.1), (0.95, 0.35), (1, 0.55), (0.75, 0.85), (0.3, 0.97), (0, 1)], finish="metal")
    # the hose comes along one side, turns round the roller and leaves along the other
    r = 0.055
    pts = [(-0.37, z + r + 0.0), (-0.05, z + r)] + curve(x, z, r, r, 90, 0, 7) + [(x + r, -0.05), (x + r, -0.37)]
    it.poly("y", band(pts, 0.024), 0.088, 0.014, HOSE, finish="accent")
    it.poly("y", band(pts, 0.014), 0.083, 0.024, HOSE, finish="accent")
    for px, pz in ((-0.3, z + r), (x + r, -0.3)):  # it rests on the lawn further on
        it.box(px, pz, 0.05 if pz > 0 else 0.03, 0.03 if pz > 0 else 0.05, 0, 0.086, STONE)
    sprig(it, -0.1, -0.1, 0.05, 0.26, 0.27, LEAF, 3, 20, LEAF2)
    sprig(it, -0.25, 0.02, 0.05, 0.18, 0.18, LEAF3, 2, 60)
    sprig(it, 0.03, -0.25, 0.05, 0.18, 0.2, LEAF2, 2, 10)
    for px, pz, y in ((-0.1, -0.1, 0.29), (-0.25, 0.02, 0.2), (0.03, -0.25, 0.22)):
        flower(it, px, pz, y, 0.07, "#8a5cc0")
    return it.done(["garden"], ["hose guard", "hosepipe", "border protection", "flower bed", "corner post", "stake", "edging"], role_names={"body": "main", "metal": "second", "accent": "details"})


def hose_bridge() -> K:
    it = K("hose_bridge_path", "Hose bridge over a garden path", (1.5, 0.9, 0.09), "outdoor")
    for k in range(3):  # a piece of the path
        for j in range(2):
            it.box(-0.0 + 0.305 * (k - 1), -0.225 + 0.45 * j, 0.3, 0.445, 0, 0.022, ("#b9b2a4", "#aaa396", "#c3bdb0")[(k + j) % 3])
    y = 0.022
    # the ramp: a low rubber hump across the path with two channels under it, in three clicked parts
    for k in range(3):
        x = 0.305 * (k - 1)
        pts = [(-0.22, y), (-0.07, y + 0.078), (0.07, y + 0.078), (0.22, y), (0.052, y), (0.052, y + 0.034), (0.012, y + 0.034), (0.012, y),
               (-0.012, y), (-0.012, y + 0.034), (-0.052, y + 0.034), (-0.052, y)]
        it.poly("x", pts, x, 0.3, "#2d2f31", finish="body")
        for sz in (-1, 1):
            it.poly("x", bar((sz * 0.19, y + 0.017), (sz * 0.095, y + 0.0665), 0.006), x, 0.26, "#e8b92c")
        for u in (-0.07, 0.07):
            it.box(x + u, 0, 0.09, 0.11, y + 0.077, 0.005, "#3f4244", finish="body")
    for z, c in ((-0.032, HOSE), (0.032, "#d0722f")):
        it.cylx(0, z, 1.0, 0.024, y + 0.014, c)
    lay(it, [(0.49, -0.032), (0.58, -0.05), (0.66, -0.16), (0.73, -0.3)], 0.012, 0.024, HOSE, chunks=1)
    lay(it, [(-0.49, -0.032), (-0.58, -0.04), (-0.66, -0.12), (-0.74, -0.14)], 0.012, 0.024, HOSE, chunks=1)
    lay(it, [(0.49, 0.032), (0.58, 0.04), (0.66, 0.1), (0.74, 0.12)], 0.012, 0.024, "#d0722f", chunks=1)
    lay(it, [(-0.49, 0.032), (-0.58, 0.05), (-0.65, 0.17), (-0.72, 0.3)], 0.012, 0.024, "#d0722f", chunks=1)
    for part in it.parts:  # the two hoses keep a colour of their own
        if part.get("finish") == "accent":
            del part["finish"]
    for sx in (-1, 1):
        it.box(sx * 0.605, 0, 0.29, 0.89, 0, 0.0145, "#5f8a45")  # the lawn's edge that the hoses lie on
    return it.done(["garden"], ["hose ramp", "cable protector", "hosepipe", "trip hazard", "wheelbarrow ramp", "crossing", "rubber ramp"])


def splitter() -> K:
    it = K("tap_splitter_brass_two_way", "Two-way brass tap splitter with shut-off levers", (0.24, 0.19, 0.36), "outdoor")
    z = 0.02
    b = {"finish": "metal"}
    it.cylz(0, -0.089, 0.012, 0.075, 0.285, BRASS, **b)  # wall plate
    it.cylz(0, -0.035, 0.11, 0.028, 0.285, BRASS, **b)
    it.post(0, z, 0.046, 0.245, 0.075, BRASS, **b)  # the tap
    it.post(0, z, 0.018, 0.315, 0.025, BRASS, **b)
    it.box(0, z, 0.085, 0.02, 0.335, 0.014, "#b8322b")
    it.post(0, z, 0.034, 0.215, 0.032, BRASS, **b)
    it.lathe(0, z, 0.054, 0.18, 0.042, "#a9812f", [(1, 0), (1, 0.85), (0.8, 1), (0, 1)], **b)  # knurled nut
    # the Y: two arms, each with a ball valve, its lever and a threaded outlet
    it.poly("z", [(-0.022, 0.185), (-0.08, 0.13), (-0.08, 0.095), (-0.05, 0.095), (0, 0.135), (0.05, 0.095), (0.08, 0.095), (0.08, 0.13), (0.022, 0.185)], z, 0.034, BRASS, **b)
    for sx in (-1, 1):
        x = sx * 0.066
        it.lathe(x, z, 0.05, 0.075, 0.055, BRASS, [(0.8, 0), (1, 0.2), (1, 0.8), (0.8, 1), (0, 1)], **b)
        it.cylz(x, z + 0.03, 0.022, 0.026, 0.103, "#a9812f", **b)
        c = "#2f6fb0"
        if sx < 0:  # open: the lever lies along the pipe; shut: across it
            it.poly("z", [(x - 0.01, 0.115), (x + 0.01, 0.115), (x + 0.012, 0.05), (x - 0.012, 0.05)], z + 0.043, 0.01, c)
        else:
            it.poly("z", [(x - 0.012, 0.093), (x + 0.06, 0.091), (x + 0.06, 0.115), (x - 0.012, 0.113)], z + 0.043, 0.01, c)
        for k in range(4):
            it.post(x, z, 0.034 if k % 2 else 0.038, 0.04 + 0.009 * k, 0.0091, BRASS, **b)
    it.post(-0.066, z, 0.044, 0.005, 0.042, YELLOW)
    it.post(-0.066, z, 0.03, 0.0, 0.03, HOSE)
    it.post(0.066, z, 0.044, 0.028, 0.014, CHARCOAL)
    return it.done([*GARDEN, "utility"], ["hose splitter", "y connector", "double tap", "outside tap", "manifold", "hosepipe", "tap adaptor"], mount="wall", wall_y=0.45)


def standpipe() -> K:
    it = K("garden_standpipe", "Freestanding garden standpipe", (0.46, 0.56, 1.05), "outdoor")
    it.p("poly", 0, 0.04, 0.44, 0.46, 0, 0.05, "#9b968b", pts=[[a / 0.44, b / 0.46] for a, b in frame_ring(0.22, 0.23, 0.045)])
    it.box(0, 0.04, 0.36, 0.38, 0, 0.022, "#3a3d3f")
    for k in range(6):  # the grid over the drain
        it.box(0, -0.1 + 0.056 * k, 0.35, 0.022, 0.02, 0.016, GALV, finish="metal")
    w = {"finish": "wood"}
    it.box(0, -0.17, 0.12, 0.12, 0, 0.95, TIMBER, **w)
    it.p("loft", 0, -0.17, 0.15, 0.15, 0.95, 0.06, TIMBER_DARK, tw=0.03, td=0.03, **w)
    m = {"finish": "metal"}
    it.post(0.0, -0.095, 0.034, 0.02, 0.76, GALV, **m)
    it.poly("x", band([(-0.095, 0.77), (-0.09, 0.8), (-0.07, 0.815), (0.02, 0.815)], 0.036), 0, 0.034, GALV, **m)
    for y in (0.25, 0.6):
        it.box(0, -0.098, 0.085, 0.036, y, 0.022, STEEL)
    it.cylz(0, 0.03, 0.07, 0.05, 0.815, BRASS)
    it.post(0, 0.045, 0.048, 0.785, 0.075, BRASS)
    it.post(0, 0.045, 0.018, 0.855, 0.035, BRASS)
    it.box(0, 0.045, 0.1, 0.022, 0.887, 0.016, "#b8322b")
    it.poly("x", band([(0.05, 0.81), (0.09, 0.812), (0.112, 0.795), (0.115, 0.74)], 0.032), 0, 0.03, BRASS)
    it.post(0, 0.115, 0.042, 0.7, 0.045, BRASS)
    # a bucket under the tap
    it.lathe(0, 0.115, 0.26, 0.036, 0.24, GALV, [(0.72, 0), (1, 0.95), (1, 1), (0.92, 1), (0.7, 0.2), (0, 0.2)], **m)
    it.post(0, 0.115, 0.22, 0.19, 0.01, "#6fb3d9")
    it.poly("z", band(curve(0, 0.265, 0.125, 0.12, 180, 0, 10), 0.007), 0.115, 0.007, STEEL)
    return it.done(["garden"], ["outside tap", "garden tap", "water point", "allotment tap", "outdoor tap", "bucket", "drain", "post"], role_names={"wood": "main", "metal": "second"})


def watering_can() -> K:
    it = K("watering_can_galvanised", "Galvanised watering can with a long rose", (0.82, 0.24, 0.42), "outdoor")
    m = {"finish": "metal"}
    x = -0.13
    it.lathe(x, 0, 0.22, 0, 0.26, GALV, [(0.98, 0), (1, 0.03), (0.95, 0.06), (0.95, 0.9), (1, 0.93), (1, 1), (0.9, 1), (0.88, 0.8), (0, 0.8)], **m)
    for y in (0.07, 0.17):
        it.post(x, 0, 0.217, y, 0.01, "#c0c7ca", **m)
    it.poly("z", [(x - 0.095, 0.255), (x + 0.0, 0.255), (x - 0.03, 0.285), (x - 0.075, 0.29)], 0, 0.18, GALV, **m)  # half cover
    # the long spout with its brace, and the big round rose
    it.p("loft", x + 0.09, 0, 0.055, 0.055, 0.03, 0.29, GALV, tx=0.31, tz=0, tw=0.026, td=0.026, **m)
    it.poly("z", bar((x + 0.09, 0.245), (0.2, 0.235), 0.01), 0, 0.01, STEEL, **m)
    ca, sa = math.cos(math.radians(42)), math.sin(math.radians(42))

    def part_of_rose(u0: float, u1: float, h0: float, h1: float, deep: float, color: str) -> None:
        o = [(0.303 + u * ca - v * sa, 0.308 + u * sa + v * ca) for u, v in ((u0, -h0), (u1, -h1), (u1, h1), (u0, h0))]
        it.poly("z", o, 0, deep, color)

    part_of_rose(-0.012, 0.045, 0.017, 0.019, 0.038, BRASS)
    part_of_rose(0.043, 0.085, 0.019, 0.053, 0.05, BRASS)
    part_of_rose(0.055, 0.085, 0.024, 0.042, 0.086, BRASS)
    part_of_rose(0.084, 0.098, 0.058, 0.058, 0.066, "#d8b25a")
    part_of_rose(0.0843, 0.0983, 0.042, 0.042, 0.112, "#d8b25a")
    part_of_rose(0.09, 0.1005, 0.038, 0.038, 0.076, "#8d6d2c")
    # the handles: one over the top, one down the back
    it.poly("z", band([(x + 0.08, 0.25), (x + 0.085, 0.34), (x + 0.05, 0.395), (x - 0.03, 0.41), (x - 0.12, 0.39), (x - 0.19, 0.31), (x - 0.2, 0.2), (x - 0.16, 0.11), (x - 0.1, 0.09)], 0.016), 0, 0.026, GALV, **m)
    it.poly("z", band([(x + 0.03, 0.408), (x - 0.03, 0.418), (x - 0.1, 0.403)], 0.026), 0, 0.034, TIMBER, finish="wood")
    return it.done([*GARDEN, "greenhouse", "balcony"], ["zinc", "metal can", "traditional", "long reach", "sprinkling can", "brass rose", "cottage garden"], role_names={"metal": "main", "wood": "handles"})


def mister() -> K:
    it = K("misting_bottle_pump", "Greenhouse misting bottle with a pump handle", (0.22, 0.16, 0.36), "outdoor")
    c = "#c9e3dd"
    it.lathe(0, 0, 0.15, 0, 0.215, c, [(0.85, 0), (1, 0.05), (1, 0.62), (0.88, 0.8), (0.5, 0.95), (0.42, 1), (0, 1)], finish="body")
    it.post(0, 0, 0.1505, 0.035, 0.085, "#7cc0cf")  # the water shows through
    for k in range(4):
        it.box(0, 0.0755, 0.02 if k % 2 else 0.032, 0.003, 0.03 + 0.03 * k, 0.003, CHARCOAL)
    o = "#d9762c"
    it.lathe(0, 0, 0.085, 0.205, 0.045, CHARCOAL, [(1, 0), (1, 0.7), (0.8, 1), (0, 1)])
    it.box(0.012, 0, 0.09, 0.036, 0.245, 0.03, o, finish="accent")
    # nozzle to the front, and the trigger grip at the back
    it.cylx(0.075, 0, 0.05, 0.022, 0.262, BRASS)
    it.cylx(0.103, 0, 0.012, 0.03, 0.262, BRASS)
    it.poly("z", band([(-0.02, 0.262), (-0.07, 0.258), (-0.095, 0.235), (-0.1, 0.14)], 0.022), 0, 0.026, o, finish="accent")
    it.poly("z", bar((-0.045, 0.255), (-0.075, 0.17), 0.009), 0, 0.016, CHARCOAL)
    # the pump: a rod and its T-handle, pulled up
    it.post(0, 0, 0.034, 0.27, 0.014, CHARCOAL)
    it.post(0, 0, 0.012, 0.28, 0.055, STEEL)
    it.rbox(0, 0, 0.042, 0.13, 0.328, 0.026, o, r=0.45, finish="accent")
    return it.done(["greenhouse", "conservatory", "garden", "kitchen", "balcony"], ["spray bottle", "plant mister", "pressure sprayer", "atomiser", "houseplants", "hand sprayer", "orchids"], mount="surface", role_names={"body": "main", "accent": "second"})


def basket_pulley() -> K:
    it = K("hanging_basket_pulley_wand", "Hanging basket pulley and watering wand", (0.84, 0.62, 1.55), "outdoor")
    zb, b = -0.303, "#2f3335"
    x, zf = -0.16, 0.01
    it.box(x, zb, 0.05, 0.014, 1.12, 0.4, b, finish="body")
    it.box(x, -0.12, 0.024, 0.36, 1.46, 0.024, b, finish="body")
    it.poly("x", band(curve(-0.3, 1.46, 0.24, 0.26, -90, 0, 8), 0.018), x, 0.018, b, finish="body")
    # the pulley under the arm's end, the rope over it back to its cleat on the wall
    it.box(x, zf, 0.05, 0.02, 1.4, 0.065, b, finish="body")
    it.cylx(x, zf, 0.03, 0.085, 1.4, "#c9803a")
    it.cylx(x, zf, 0.06, 0.02, 1.4, STEEL)
    rope = "#e3d8bd"
    it.post(x, zf + 0.04, 0.01, 0.98, 0.42, rope)
    it.poly("x", bar((zf - 0.04, 1.39), (-0.28, 0.84), 0.01), x, 0.01, rope)
    it.box(x, zb + 0.012, 0.03, 0.03, 0.8, 0.09, CHARCOAL)
    it.poly("z", hoop(x, 0.78, 0.045, 0.012, 0.09), -0.268, 0.014, rope)
    ry, cz = 0.68, zf + 0.04
    it.ball(x, cz, 0.03, 0.98, STEEL)
    for k in range(3):
        a = math.radians(90 + 120 * k)
        it.rib((x + 0.17 * math.cos(a), ry, cz + 0.17 * math.sin(a)), (x, 0.975, cz), 0.007, STEEL)
    basket(it, x, cz, ry, 0.36, ("#d9447f", "#f4eef2"))
    # the wand with its hook-shaped neck, on two clips
    wx = 0.3
    for y in (0.35, 0.95):
        it.box(wx, zb + 0.025, 0.05, 0.062, y, 0.035, CHARCOAL)
    it.post(wx, -0.245, 0.022, 0.2, 1.12, ALU, finish="metal")
    it.poly("x", band([(-0.245, 1.31), (-0.235, 1.4), (-0.19, 1.45), (-0.13, 1.44), (-0.1, 1.39)], 0.022), wx, 0.022, ALU, finish="metal")
    it.lathe(wx, -0.095, 0.1, 1.33, 0.07, "#2f8f86", [(0.95, 0), (1, 0.2), (0.85, 0.45), (0.3, 0.8), (0.25, 1), (0, 1)])
    it.post(wx, -0.245, 0.038, 0.08, 0.2, "#2f8f86")
    it.post(wx, -0.245, 0.044, 0.02, 0.06, YELLOW)
    it.box(wx, -0.215, 0.016, 0.03, 0.19, 0.06, CHARCOAL)
    return it.done(GARDEN, ["wall bracket", "raise and lower", "rope", "petunias", "watering lance", "flowers", "basket hoist"], mount="wall", wall_y=0.75, role_names={"body": "main"})


# ------------------------------------------------------------------------------------------------- irrigation


def manifold() -> K:
    it = K("irrigation_manifold_4_zone", "Four-zone irrigation manifold in a valve box", (0.66, 0.62, 0.45), "outdoor")
    g = "#3f6b4a"
    f = {"finish": "body"}
    z0 = 0.06
    it.turned_to(0, z0, 0)
    it.p("poly", 0, 0, 0.6, 0.42, 0, 0.17, g, pts=[[a / 0.6, b / 0.42] for a, b in frame_ring(0.3, 0.21, 0.022)], **f)
    it.p("poly", 0, 0, 0.64, 0.46, 0.15, 0.022, g, pts=[[a / 0.64, b / 0.46] for a, b in frame_ring(0.32, 0.23, 0.03)], **f)
    it.box(0, 0, 0.56, 0.38, 0, 0.03, "#a39c8d")  # gravel
    white = "#e4e6e3"
    it.cylx(0, -0.12, 0.54, 0.042, 0.085, white)  # supply
    for sx in (-1, 1):
        it.cylx(sx * 0.262, -0.12, 0.03, 0.056, 0.085, white)
    for k in range(4):
        x = -0.195 + 0.13 * k
        it.cylz(x, -0.01, 0.27, 0.034, 0.085, white)
        it.rbox(x, 0.0, 0.088, 0.115, 0.05, 0.075, BLACK, r=0.3)
        it.post(x, -0.012, 0.075, 0.115, 0.03, CHARCOAL)
        it.post(x, -0.012, 0.042, 0.14, 0.055, BLACK)  # solenoid
        it.ball(x, -0.012, 0.024, 0.197, "#41c46b", bind={"slot": f"zone_{k + 1}", "kind": "blink"})
        it.cylz(x, 0.15, 0.07, 0.044, 0.085, ("#d0722f", "#3d78b8", "#c9a13b", "#7a4fa0")[k])
        it.poly("x", band([(-0.012, 0.18), (-0.05, 0.185), (-0.1, 0.16), (-0.13, 0.115)], 0.006), x + 0.022, 0.006, ("#d0722f", "#3d78b8", "#c9a13b", "#7a4fa0")[k])
    it.turned_to()
    # the lid stands behind the box and leans on it
    it.poly("x", bar((-0.216, 0.012), (-0.123, 0.42), 0.022), 0, 0.6, g, **f)
    for y in (0.09, 0.17, 0.25, 0.33):
        zc = -0.216 + 0.093 * (y - 0.012) / 0.408
        it.poly("x", bar((zc + 0.012, y), (zc + 0.017, y + 0.025), 0.006), 0, 0.5, "#35593f", **f)
    return it.done(["garden"], ["solenoid valves", "irrigation valves", "irrigation controller", "zones", "watering system", "access box", "smart garden", "lawn"],
                   slots=[{"id": f"zone_{k}", "kind": "status", "name": {"en": f"Zone {k}"}, "domains": ["valve", "switch", "binary_sensor"]} for k in range(1, 5)])


def impact() -> K:
    it = K("sprinkler_impact_tripod", "Impact sprinkler on a tripod", (1.7, 0.7, 1.15), "outdoor")
    m = {"finish": "metal"}
    H = 0.78
    for k in range(3):
        a = math.radians(90 + 120 * k)
        c, s = math.cos(a), math.sin(a)
        it.rib((0.33 * c, 0.012, 0.33 * s), (0.03 * c, H - 0.12, 0.03 * s), 0.022, GALV, **m)
        it.p("sphere", 0.33 * c, 0.33 * s, 0.05, 0.05, 0, 0.026, BLACK)
        it.rib((0.165 * c, 0.36, 0.165 * s), (0.02 * c, 0.42, 0.02 * s), 0.012, STEEL)
    it.lathe(0, 0, 0.1, H - 0.16, 0.06, CHARCOAL, [(0.8, 0), (1, 0.3), (1, 0.8), (0.6, 1), (0, 1)])
    it.post(0, 0, 0.03, 0.4, H - 0.4, GALV, **m)
    it.poly("x", band([(0.0, 0.43), (0.05, 0.4), (0.1, 0.3), (0.12, 0.15), (0.16, 0.03), (0.24, 0.012), (0.34, 0.012)], 0.022), 0.0, 0.022, HOSE, finish="accent")
    # the head: body, slanted nozzle, the knocking arm with its spring and the weight
    it.lathe(0, 0, 0.05, H, 0.09, BRASS, [(0.8, 0), (1, 0.15), (0.7, 0.4), (0.9, 0.7), (0.7, 1), (0, 1)])
    it.poly("z", bar((-0.02, H + 0.05), (0.09, H + 0.105), 0.03), 0, 0.03, BRASS)
    it.poly("z", [(-0.03, H + 0.06), (-0.03, H + 0.165), (0.03, H + 0.165), (0.03, H + 0.15), (-0.012, H + 0.15), (-0.012, H + 0.06)], 0, 0.02, "#a9812f")
    it.lathe(0.0, 0, 0.034, H + 0.09, 0.06, STEEL, [(1, 0), (0.7, 0.17), (1, 0.34), (0.7, 0.5), (1, 0.67), (0.7, 0.84), (1, 1)])
    it.poly("z", bar((-0.1, H + 0.128), (0.115, H + 0.128), 0.016), 0, 0.014, "#d8b25a")
    it.box(0.12, 0, 0.022, 0.034, H + 0.1, 0.045, "#d8b25a")
    it.box(-0.11, 0, 0.035, 0.03, H + 0.112, 0.032, "#d8b25a")
    # the jet: a long throw to one side that breaks up into drops, and a short spray to the other
    y0 = H + 0.1
    jet = [(0.085 + 0.75 * t, y0 + 0.92 * t - 1.55 * t * t) for t in (i / 11 for i in range(12))]
    up = [(u, v + 0.008 + 0.03 * i / 11) for i, (u, v) in enumerate(jet)]
    down = [(u, v - 0.008 - 0.03 * i / 11) for i, (u, v) in enumerate(jet)]
    it.poly("z", up + down[::-1], 0, 0.016, WATER, **WET)
    for dz in (-1, 1):
        far = [(u * (1 - 0.012 * i), v - 0.004 * i) for i, (u, v) in enumerate(jet)]
        it.turned_to(0, 0, dz * 5)
        it.poly("z", [(u, v + 0.008) for u, v in far] + [(u, v - 0.014) for u, v in far][::-1], 0, 0.012, WATER, **WET)
        it.turned_to()
    back = [(-0.03 - 0.32 * t, y0 + 0.25 * t - 0.75 * t * t) for t in (i / 7 for i in range(8))]
    it.poly("z", [(u, v + 0.007 + 0.02 * i / 7) for i, (u, v) in enumerate(back)] + [(u, v - 0.007 - 0.02 * i / 7) for i, (u, v) in enumerate(back)][::-1], 0, 0.012, WATER, **WET)
    it.symbol = [{"shape": "circle", "x": 0, "z": 0, "r": 0.2}] + [{"shape": "line", "x1": 0, "z1": 0, "x2": u, "z2": v} for u, v in ((0, 0.47), (-0.17, -0.24), (0.17, -0.24), (0.48, 0))]
    return it.done(["garden"], ["pulse sprinkler", "irrigation", "lawn", "field", "brass head", "watering", "allotment", "smart garden"], slots=[VALVE], role_names={"metal": "main", "accent": "second"})


def rotary() -> K:
    it = K("sprinkler_rotary_sled", "Rotary sprinkler on a sled", (1.1, 1.1, 0.42), "outdoor")
    g = "#3a8f86"
    f = {"finish": "body"}
    for sx in (-1, 1):  # the runners, turned up at the front
        it.poly("x", band([(-0.17, 0.011), (0.1, 0.011), (0.15, 0.02), (0.18, 0.045), (0.19, 0.075)], 0.02), sx * 0.115, 0.028, g, **f)
    for z in (-0.12, 0.09):
        it.box(0, z, 0.24, 0.03, 0.014, 0.018, g, **f)
    it.lathe(0, 0, 0.13, 0.01, 0.1, g, [(1, 0), (1, 0.2), (0.5, 0.45), (0.4, 1), (0, 1)], **f)
    it.cylz(0, -0.13, 0.17, 0.034, 0.05, CHARCOAL)
    it.cylz(0, -0.215, 0.05, 0.042, 0.05, YELLOW)
    lay(it, [(0, -0.24), (0.02, -0.31), (0.1, -0.38), (0.22, -0.42)], 0.0, 0.024, chunks=1)
    it.poly("x", band([(-0.22, 0.05), (-0.245, 0.04), (-0.26, 0.012)], 0.024), 0, 0.0235, HOSE, finish="accent")
    spin = {"bind": {"slot": "water", "kind": "spin", "axis": "y", "amount": 60}}
    it.lathe(0, 0, 0.06, 0.11, 0.05, YELLOW, [(0.8, 0), (1, 0.3), (1, 0.7), (0.4, 1), (0, 1)], **spin)
    for k in range(3):
        a = 120 * k + 40
        it.turned_to(0, 0, a)
        it.cylx(0.085, 0, 0.15, 0.018, 0.13, ALU, **spin)
        it.p("poly", 0.17, 0.018, 0.034, 0.05, 0.12, 0.022, YELLOW, pts=[[-0.5, -0.5], [0.5, -0.4], [0.4, 0.5], [-0.1, 0.5]], **spin)
        # a curved throw of water from each arm
        arc = [(0.18 + 0.33 * t, 0.135 + 0.85 * t - 0.96 * t * t) for t in (i / 9 for i in range(10))]
        it.turned_to(0, 0, a + 6)
        it.poly("z", [(u, v + 0.005 + 0.018 * i / 9) for i, (u, v) in enumerate(arc)] + [(u, v - 0.005 - 0.018 * i / 9) for i, (u, v) in enumerate(arc)][::-1], 0, 0.012, WATER, **WET)
        it.turned_to(0, 0, a + 14)
        arc2 = [(0.17 + 0.24 * t, 0.135 + 0.6 * t - 0.71 * t * t) for t in (i / 9 for i in range(10))]
        it.poly("z", [(u, v + 0.005 + 0.012 * i / 9) for i, (u, v) in enumerate(arc2)] + [(u, v - 0.005 - 0.012 * i / 9) for i, (u, v) in enumerate(arc2)][::-1], 0, 0.01, WATER, **WET)
    it.turned_to()
    it.circle_symbol(0.5)
    return it.done(["garden"], ["three arm", "spinning", "irrigation", "lawn", "watering", "hose", "smart garden"], slots=[VALVE], role_names={"body": "main", "accent": "second"})


def bottle_spike() -> K:
    it = K("watering_spike_bottle", "Watering spike with an inverted bottle", (0.42, 0.36, 0.52), "outdoor")
    pot(it, 0, 0, 0, 0.36, 0.27)
    y = 0.245
    sprig(it, -0.07, -0.02, y, 0.3, 0.24, LEAF, 3, 15, LEAF2)
    for px, pz, h in ((-0.07, -0.02, 0.24), (-0.13, 0.04, 0.16), (-0.02, -0.08, 0.17)):
        flower(it, px, pz, y + h - 0.012, 0.075, "#e0503c")
    # the clay spike in the soil and the bottle that stands on its neck in it
    x, z = 0.09, 0.055
    it.lathe(x, z, 0.055, y - 0.02, 0.06, "#c8744c", [(0.45, 0), (0.8, 0.55), (1, 0.6), (1, 1), (0.6, 1), (0, 0.9)])
    b = y + 0.03
    it.lathe(x, z, 0.085, b, 0.23, GLASS, [(0.3, 0), (0.3, 0.2), (0.55, 0.34), (0.98, 0.45), (1, 0.55), (1, 0.95), (0.9, 1), (0, 1)])
    it.lathe(x, z, 0.074, b + 0.002, 0.16, "#5fb0d8", [(0.26, 0), (0.28, 0.28), (0.55, 0.5), (0.97, 0.66), (1, 0.78), (1, 1), (0, 1)])
    it.post(x, z, 0.0865, b + 0.128, 0.05, "#e9ede8")  # its label
    it.post(x, z, 0.034, b, 0.02, "#2f6fb0")
    it.circle_symbol()
    return it.done([*GARDEN, "balcony", "greenhouse", "conservatory"], ["plant waterer", "holiday watering", "self watering", "terracotta spike", "drip", "plastic bottle", "pot plant"], mount="surface")


def clay_pot() -> K:
    it = K("irrigation_olla_clay_cap", "Porous clay irrigation pot with a cap", (1.0, 0.72, 0.42), "outdoor")
    it.p("poly", 0, 0, 0.98, 0.7, 0, 0.06, SOIL, pts=[[-0.5, -0.36], [-0.42, -0.5], [0.42, -0.5], [0.5, -0.36], [0.5, 0.36], [0.42, 0.5], [-0.42, 0.5], [-0.5, 0.36]])
    it.lathe(0, 0, 0.56, 0.055, 0.035, SOIL_DARK, [(1, 0), (0.8, 0.8), (0, 1)])  # the damp ring
    c = "#c06d45"
    # belly, neck and rim; the lower part is in the soil
    it.lathe(0, 0, 0.32, 0.03, 0.29, c, [(0.7, 0), (0.97, 0.25), (1, 0.42), (0.86, 0.62), (0.5, 0.77), (0.4, 0.86), (0.44, 0.95), (0.54, 1), (0, 1)], finish="pot")
    it.lathe(0, 0, 0.3215, 0.115, 0.025, "#9c5534", [(0.985, 0), (1, 0.5), (0.985, 1)])  # where it is wet
    it.lathe(0, 0, 0.19, 0.318, 0.075, "#d08a5e", [(0.95, 0), (1, 0.22), (0.7, 0.5), (0.25, 0.62), (0.32, 0.85), (0.2, 1), (0, 1)], finish="pot")
    for k in range(6):
        a = math.radians(60 * k + 30)
        x, z = 0.36 * math.cos(a), 0.25 * math.sin(a)
        if k % 3 == 1:
            lettuce(it, x, z, 0.055, 0.2)
        elif k % 3 == 0:
            sprig(it, x, z, 0.055, 0.22, 0.26, LEAF, 2, 40 * k, LEAF2)
        else:
            lettuce(it, x, z, 0.055, 0.21, "#7c3b4a", "#a3566a")
    return it.done(["garden", "greenhouse"], ["olla", "buried pot", "unglazed", "self watering", "terracotta", "vegetable bed", "slow watering"], role_names={"pot": "main"})


def misting_rail() -> K:
    it = K("greenhouse_misting_rail", "Greenhouse overhead misting rail", (2.2, 0.46, 0.6), "outdoor")
    y = 0.47
    it.cylx(0, 0, 2.14, 0.03, y, CHARCOAL)
    for sx in (-1, 1):
        it.cylx(sx * 1.075, 0, 0.04, 0.042, y, BLACK)
    for x in (-0.9, 0, 0.9):
        it.box(x, -0.226, 0.05, 0.008, y - 0.05, 0.13, STEEL)  # a short bracket on the wall: plate, arm and brace
        it.box(x, -0.117, 0.022, 0.214, y + 0.018, 0.012, STEEL)
        it.poly("x", bar((-0.223, y - 0.035), (-0.09, y + 0.022), 0.01), x, 0.014, STEEL)
        it.poly("x", hoop(0, y, 0.021, 0.008), x, 0.02, STEEL)
    for k in range(5):
        x = -0.84 + 0.42 * k + (0.03 if k == 2 else 0)
        it.post(x, 0, 0.04, y - 0.022, 0.04, BLACK)
        it.post(x, 0, 0.014, y - 0.1, 0.09, CHARCOAL)
        it.lathe(x, 0, 0.042, y - 0.135, 0.045, "#d0722f", [(0.4, 0), (0.9, 0.35), (1, 0.7), (0.5, 1), (0, 1)])
    it.box(1.0, 0, 0.1, 0.09, y - 0.045, 0.09, CHARCOAL)  # the valve on the rail; its light is green while the mist runs
    it.box(1.0, 0.047, 0.03, 0.01, y - 0.012, 0.022, "#6fcf6f", bind={"slot": VALVE["id"], "kind": "blink"})
    it.symbol = [{"shape": "line", "x1": -0.5, "z1": 0, "x2": 0.5, "z2": 0}] + [{"shape": "circle", "x": round(-0.38 + 0.19 * k, 3), "z": 0, "r": 0.4} for k in range(5)]
    return it.done(["greenhouse", "conservatory", "garden"], ["fogger", "mist nozzles", "humidity", "irrigation", "propagation", "orchids", "cooling", "watering system"], mount="wall", wall_y=2.0, slots=[VALVE])


def tree_bag() -> K:
    it = K("tree_watering_bag", "Tree watering bag around a trunk", (1.7, 1.7, 3.0), "outdoor")
    trunk = "#7b6350"
    it.lathe(0, 0, 0.9, 0, 0.05, "#6b4a30", [(1, 0), (0.85, 0.7), (0, 1)])  # mulch
    it.lathe(0, 0, 0.09, 0.03, 2.35, trunk, [(1, 0), (0.75, 0.15), (0.6, 0.8), (0.35, 1), (0, 1)])
    # the bag: wide at its foot, zipped up at the front, filled through a flap at the top
    g = "#3e7a4d"
    it.lathe(0, 0, 0.5, 0.04, 0.78, g, [(0.92, 0), (1, 0.06), (0.98, 0.3), (0.82, 0.65), (0.58, 0.93), (0.46, 1), (0.2, 0.98)], finish="fabric")
    it.poly("x", band([(0.245, 0.08), (0.25, 0.28), (0.215, 0.55), (0.158, 0.765)], 0.022), 0, 0.03, "#22302a")  # zip
    it.box(0, 0.172, 0.022, 0.022, 0.7, 0.05, STEEL)
    for sx in (-1, 1):
        it.poly("x", band([(0.232, 0.08), (0.237, 0.28), (0.202, 0.55), (0.147, 0.765)], 0.022), sx * 0.04, 0.016, "#5a9a68", finish="fabric")
    it.poly("y", hoop(0, 0, 0.122, 0.022), 0.76, 0.045, BLACK)  # strap
    it.turned_to(0, 0, 40)
    it.poly("z", bar((0.13, 0.76), (0.2, 0.62), 0.016), 0, 0.12, "#22302a")  # filling flap
    it.turned_to()
    # the crown: branches with leaf sprays at their ends
    ends = []
    for k in range(6):
        a = math.radians(60 * k + 12)
        y0, y1, r = 1.35 + 0.13 * k, 1.75 + 0.12 * k, 0.5 - 0.05 * k
        x, z = r * math.cos(a), r * math.sin(a)
        it.rib((0, y0, 0), (x, y1, z), 0.03, trunk, 0.014)
        ends.append((x, y1, z))
    for k, (x, y, z) in enumerate(ends):
        sprig(it, x, z, y - 0.3, 0.72, 0.7, LEAF2 if k % 2 else LEAF, 3, 25 * k, LEAF3 if k % 3 == 0 else LEAF)
    sprig(it, 0, 0, 1.75, 0.95, 1.05, LEAF2, 3, 50, LEAF)
    sprig(it, 0, 0, 1.35, 0.8, 0.9, LEAF, 3, 10, LEAF2)
    it.circle_symbol()
    return it.done(["garden"], ["slow release", "young tree", "sapling", "irrigation bag", "new tree", "orchard", "drought", "street tree"], role_names={"fabric": "fabric"})


def drip_grid() -> K:
    it = K("raised_bed_drip_grid", "Raised-bed drip grid with corner fittings", (1.3, 0.95, 0.5), "outdoor")
    W, D, H = 1.2, 0.8, 0.28
    w = {"finish": "wood"}
    for sz in (-1, 1):
        for k in range(2):
            it.box(0, sz * (D / 2 - 0.018), W - 0.07, 0.036, 0.14 * k, 0.136, TIMBER, **w)
    for sx in (-1, 1):
        for k in range(2):
            it.box(sx * (W / 2 - 0.018), 0, 0.036, D - 0.07, 0.14 * k, 0.136, TIMBER, **w)
        for sz in (-1, 1):
            it.box(sx * (W / 2 - 0.03), sz * (D / 2 - 0.03), 0.07, 0.07, 0, H + 0.02, TIMBER_DARK, **w)
    it.box(0, 0, W - 0.06, D - 0.06, 0, H - 0.04, SOIL)
    y = H - 0.04
    gx, gz, t = 0.48, 0.29, 0.02
    for sz in (-1, 1):
        it.cylx(0, sz * gz, 2 * gx, t, y + 0.012, BLACK)
    for x in (-gx, -gx / 3, gx / 3, gx):
        it.cylz(x, 0, 2 * gz, t, y + 0.012, BLACK)
    for x in (-gx, gx):
        for sz in (-1, 1):  # corner elbows
            sx = 1 if x > 0 else -1
            it.p("poly", x - sx * 0.015, sz * (gz - 0.015), 0.07, 0.07, y, 0.034, "#d0722f",
                 pts=[[sx * a, sz * b] for a, b in ((-0.5, 0.5), (0.5, 0.5), (0.5, -0.5), (0.06, -0.5), (0.06, 0.06), (-0.5, 0.06))])
    for x in (-gx / 3, gx / 3):
        for sz in (-1, 1):
            it.box(x, sz * gz, 0.06, 0.034, y, 0.033, "#d0722f")
    n = 0
    for x in (-gx, -gx / 3, gx / 3, gx):  # drippers with a wet patch and a drop
        z = 0.14 if n % 2 else -0.02
        it.post(x, z, 0.034, y + 0.004, 0.03, "#3d78b8")
        it.p("cyl", x + 0.035, z, 0.075, 0.075, y - 0.004, 0.008, "#6fb3d9", **WET)
        n += 1
    # the feed: over the edge of the bed, with its tap connector
    it.poly("z", band([(gx, y + 0.012), (0.55, y + 0.02), (0.58, H + 0.012), (0.615, H + 0.005), (0.622, 0.2), (0.625, 0.03)], t), -0.12, t, BLACK)
    it.post(0.625, -0.12, 0.04, 0, 0.06, YELLOW)
    for i, x in enumerate((-0.32, 0, 0.32)):
        lettuce(it, x, 0.15, y, 0.22, *((LEAF2, LEAF3) if i % 2 else ("#7c3b4a", "#a3566a")))
        sprig(it, x, -0.14, y, 0.26, 0.3, LEAF, 2, 30 * i + 10, LEAF2)
    return it.done(["garden", "greenhouse"], ["drip irrigation", "vegetable bed", "soaker", "watering system", "garden grid", "drippers", "lettuce", "smart garden"], slots=[VALVE])


def micro_stakes() -> K:
    it = K("micro_sprayer_stakes_border", "Micro-sprayer stakes for a flower border", (1.7, 0.6, 0.5), "outdoor")
    it.p("poly", 0, 0, 1.6, 0.5, 0, 0.05, SOIL, pts=[[-0.5, -0.3], [-0.46, -0.5], [0.46, -0.5], [0.5, -0.3], [0.5, 0.3], [0.46, 0.5], [-0.46, 0.5], [-0.5, 0.3]])
    it.cylx(0, 0.17, 1.62, 0.02, 0.058, BLACK)
    for k in range(3):
        x = -0.52 + 0.52 * k
        it.box(x, 0.17, 0.035, 0.03, 0.045, 0.03, "#d0722f")
        it.poly("z", band([(x + 0.01, 0.07), (x + 0.045, 0.11), (x + 0.05, 0.2), (x + 0.012, 0.27)], 0.008), 0.155, 0.008, BLACK)
        it.p("loft", x, 0.13, 0.026, 0.02, 0.03, 0.27, "#3a3e43", tw=0.012, td=0.012)
        it.box(x, 0.13, 0.05, 0.012, 0.2, 0.012, "#3a3e43")
        it.lathe(x, 0.13, 0.042, 0.295, 0.05, "#d0722f", [(0.5, 0), (0.6, 0.3), (0.35, 0.5), (1, 0.85), (0.9, 1), (0, 1)])
        # fan of fine water to the back over the flowers
        for j in range(5):
            a = math.radians(180 + 30 + 30 * j)
            arc = [(0.012 + 0.21 * t, 0.33 + 0.36 * t - 0.42 * t * t) for t in (i / 6 for i in range(7))]
            it.turned_to(x, 0.13, math.degrees(a))
            it.poly("z", [(u, v + 0.003 + 0.004 * i / 6) for i, (u, v) in enumerate(arc)] + [(u, v - 0.003 - 0.004 * i / 6) for i, (u, v) in enumerate(arc)][::-1], 0, 0.006, WATER, **WET)
        it.turned_to()
    cols = ("#8a5cc0", "#e8c23a", "#e0607a", "#f0ede4")
    for k in range(4):
        x, z, h = -0.68 + 0.45 * k + (0.02 if k == 3 else 0), -0.12 + 0.03 * (k % 2), 0.2 + 0.03 * ((k * 2) % 3)
        sprig(it, x, z, 0.045, 0.26, h, LEAF if k % 2 else LEAF2, 2, 35 * k, LEAF3)
        for dx, dz, dh in ((0, 0, 0), (0.07, 0.045, -0.07)):
            if dx:
                it.post(x + dx, z + dz, 0.007, 0.045, h + dh - 0.0, "#6f9a49")
            flower(it, x + dx, z + dz, 0.035 + h + dh, 0.085, cols[k])
    return it.done(["garden"], ["micro irrigation", "drip system", "spray heads", "flower bed", "watering system", "nozzles", "perennials", "smart garden"], slots=[VALVE])


def basket_drip() -> K:
    it = K("hanging_basket_drip_kit", "Hanging basket drip kit with individual feeders", (1.4, 0.6, 0.78), "outdoor")
    zb, b = -0.293, "#2f3335"
    it.cylx(0, zb + 0.012, 1.36, 0.018, 0.735, BLACK)  # the supply pipe along the wall
    for x in (-0.6, 0, 0.6):
        it.box(x, zb + 0.004, 0.03, 0.022, 0.72, 0.03, "#5a5f63")
    for n, x in enumerate((-0.36, 0.36)):
        zc = 0.02
        it.box(x, zb, 0.036, 0.014, 0.4, 0.3, b, finish="body")
        it.box(x, (zb + zc) / 2, 0.018, zc - zb + 0.03, 0.664, 0.018, b, finish="body")
        it.poly("x", band(curve(-0.29, 0.664, 0.2, 0.2, -90, 0, 7), 0.014), x, 0.014, b, finish="body")
        ry = 0.29
        for k in range(3):
            a = math.radians(90 + 120 * k)
            it.rib((x + 0.15 * math.cos(a), ry, zc + 0.15 * math.sin(a)), (x, 0.67, zc), 0.006, STEEL)
        basket(it, x, zc, ry, 0.33, (("#7d4fb5", "#efe9f4"), ("#e2562f", "#f5c84a"))[n], 6, eyes=False, leaves=3, trails=4)
        # its own feeder: a tee on the pipe, thin tube over the arm, a dripper at the end
        fx = x + 0.05
        it.box(fx, zb + 0.014, 0.036, 0.028, 0.72, 0.03, "#d0722f")
        it.poly("x", band([(zb + 0.02, 0.735), (-0.2, 0.75), (-0.08, 0.72), (0.0, 0.62), (0.035, 0.5), (0.04, ry + 0.13)], 0.009), fx, 0.009, "#d0722f")
        it.post(fx, 0.04, 0.026, ry + 0.095, 0.045, "#3d78b8")
        it.p("loft", fx, 0.04, 0.016, 0.016, ry + 0.03, 0.068, WATER, tw=0.005, td=0.005, **WET)
    it.cylx(0.695, zb + 0.014, 0.03, 0.028, 0.735, YELLOW)
    return it.done(GARDEN, ["drip irrigation", "drippers", "automatic watering", "flowers", "wall brackets", "feeder tubes", "micro irrigation", "smart garden"], mount="wall", wall_y=1.4, slots=[VALVE], role_names={"body": "main"})


def watering_items() -> list[Item]:
    return [
        reel_post(), cassette(), wagon(), swing_reel(), deck_box(), in_ground(), cast_hanger(), hose_pot(), hanger_tap(), twin_hooks(),
        spiral_hose(), loose_hose(), lance(), guide_roller(), hose_bridge(), splitter(), standpipe(), watering_can(), mister(), basket_pulley(),
        manifold(), impact(), rotary(), bottle_spike(), clay_pot(), misting_rail(), tree_bag(), drip_grid(), micro_stakes(), basket_drip(),
    ]
