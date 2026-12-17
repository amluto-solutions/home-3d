"""Generate the bundled pack amluto.hobby (#600): fitness, sauna and wellness, music, crafts, games and hobby items.

    python tools/gen_hobby.py

Our own designs from boxes, cylinders, spheres, lathes, lofts, rounded boxes and a few polygon outlines, in true UK
sizes. Parts are written in metres from the item's centre on the floor (x across, z in depth with the front at +z,
y up from the floor); `pack_builder.Item` turns them into the fractions the pack format wants.

Devices: saunas and the infrared cabin have a light (the item's own light link), a heater slot (the heater glows while
it is on) and a door contact; aquariums have a light, a pump slot (a rotor turns) and a water level; screens (cross
trainer, smart mirror, DJ laptop) are `screen` parts for a media player; electric items link to a switch or a power
sensor.
"""

from __future__ import annotations

import math
import sys

import gen_gym
from pack_builder import Item as _Item, write_pack


class Item(_Item):
    # a part past the box grows the box instead of being clamped into it (#611: pool balls sank into the cloth)
    fit = True

PACK = "amluto.hobby"

DARK = "#2c2f33"
BLACK = "#1b1c1f"
RUBBER = "#25262a"
GREY = "#4a4d52"
CHROME = "#b9bdc2"
RED = "#c1272d"
BLUE = "#2a5db0"
BAIZE = "#1f7a45"
SCREEN_OFF = "glass"

ITEMS: list[Item] = []


# --------------------------------------------------------------------------- helpers


def reg(it: Item, rooms: list[str], tags: list[str], family: str, variant: str, **extra) -> Item:
    it.meta = {"room": rooms, "tags": [t for t in tags if len(t) <= 30][:12], "family": family, "variant": {"en": variant}, **extra}
    ITEMS.append(it)
    return it


def shade(hexcol: str, f: float) -> str:
    r, g, b = (int(hexcol[i : i + 2], 16) for i in (1, 3, 5))
    return "#%02x%02x%02x" % tuple(max(0, min(255, round(v * f))) for v in (r, g, b))


def cylv(it: Item, x: float, z: float, dia: float, y: float, h: float, c: str, **k) -> None:
    """An upright cylinder."""
    it.p("cyl", x, z, dia, dia, y, h, c, **k)


def cylx(it: Item, x: float, z: float, length: float, dia: float, y: float, c: str, **k) -> None:
    """A cylinder lying along x; `y` is its bottom."""
    it.p("cyl", x, z, length, dia, y, dia, c, axis="x", **k)


def cylz(it: Item, x: float, z: float, length: float, dia: float, y: float, c: str, **k) -> None:
    """A cylinder lying along z (front to back); `y` is its bottom."""
    it.p("cyl", x, z, dia, length, y, dia, c, axis="z", **k)


def sph(it: Item, x: float, z: float, dia: float, y: float, c: str, dh: float | None = None, **k) -> None:
    it.p("sphere", x, z, dia, dia, y, dia if dh is None else dh, c, **k)


def rbox(it: Item, x: float, z: float, w: float, d: float, y: float, h: float, c: str, r: float = 0.2, **k) -> None:
    it.p("rbox", x, z, w, d, y, h, c, round=r, **k)


def lathe(it: Item, x: float, z: float, dia: float, y: float, h: float, c: str, profile: list[list[float]], **k) -> None:
    it.p("lathe", x, z, dia, dia, y, h, c, profile=profile, **k)


def slant(it: Item, x: float, z0: float, z1: float, y: float, h: float, w: float, t: float, c: str, **k) -> None:
    """A bar that leans: its bottom centre is at z0, its top centre at z1."""
    it.p("loft", x, z0, w, t, y, h, c, tx=x, tz=z1, tw=w, td=t, **k)


def slant_x(it: Item, z: float, x0: float, x1: float, y: float, h: float, w: float, t: float, c: str, **k) -> None:
    """A bar that leans sideways: its bottom centre is at x0, its top centre at x1."""
    it.p("loft", x0, z, w, t, y, h, c, tx=x1, tz=z, tw=w, td=t, **k)


def poly_side(it: Item, x: float, z: float, w: float, d: float, y: float, h: float, c: str, half: list[tuple[float, float]], **k) -> None:
    """A flat outline seen from the front, pushed over depth d. `half` is the right half of a symmetric outline as
    (height 0..1 from the bottom, half width 0..1 of the part's width), listed from bottom to top."""
    right = [(round(hw * 0.5, 4), round(hy - 0.5, 4)) for hy, hw in half]
    left = [(-a, b) for a, b in reversed(right)]
    it.p("poly", x, z, w, d, y, h, c, pts=[list(p) for p in right + left], axis="z", **k)


def outline(it: Item, pts: list[tuple[float, float]], axis: str, at: float, thick: float, c: str, **k) -> None:
    """A flat outline from points in metres, pushed `thick` along `axis` (#611). axis "z": points are (x, y) and `at`
    is the z of the middle; axis "x": points are (z, y) and `at` is the x of the middle."""
    a = [p[0] for p in pts]
    b = [p[1] for p in pts]
    a0, a1, b0, b1 = min(a), max(a), min(b), max(b)
    fr = [[round((p[0] - (a0 + a1) / 2) / (a1 - a0), 4), round((p[1] - b0) / (b1 - b0) - 0.5, 4)] for p in pts]
    if axis == "z":
        it.p("poly", (a0 + a1) / 2, at, a1 - a0, thick, b0, b1 - b0, c, pts=fr, axis="z", **k)
    else:
        it.p("poly", at, (a0 + a1) / 2, thick, a1 - a0, b0, b1 - b0, c, pts=fr, axis="x", **k)


def tube(it: Item, x: float, zc: float, yc: float, length: float, dia: float, deg: float, c: str, **k) -> None:
    """A tube tilted up by `deg` towards the front (+z), centred at (x, zc, yc): its side view pushed over its
    diameter along x, so the ends stay square to the tube (a box or loft would shear) (#611)."""
    a = math.radians(deg)
    ux, uy = math.cos(a) * length / 2, math.sin(a) * length / 2
    nx, ny = -math.sin(a) * dia / 2, math.cos(a) * dia / 2
    pts = [(zc - ux - nx, yc - uy - ny), (zc + ux - nx, yc + uy - ny), (zc + ux + nx, yc + uy + ny), (zc - ux + nx, yc - uy + ny)]
    outline(it, pts, "x", x, dia, c, **k)


def sector(r0: float, r1: float, a0: float, a1: float, cx: float, cy: float, steps: int = 2) -> list[tuple[float, float]]:
    """An annulus sector as an outline (angles in degrees, 0 = +x, 90 = up)."""
    outer = [(cx + r1 * math.cos(math.radians(a0 + (a1 - a0) * i / steps)), cy + r1 * math.sin(math.radians(a0 + (a1 - a0) * i / steps))) for i in range(steps + 1)]
    inner = [(cx + r0 * math.cos(math.radians(a1 - (a1 - a0) * i / steps)), cy + r0 * math.sin(math.radians(a1 - (a1 - a0) * i / steps))) for i in range(steps + 1)]
    return outer + inner


# --------------------------------------------------------------------------- fitness: strength

STRENGTH_ROOMS = ["gym", "hobby", "garage", "utility", "loft"]


def plate(it: Item, x: float, z: float, y: float, dia: float, thick: float, c: str) -> None:
    cylx(it, x, z, thick, dia, y - dia / 2, c)


def barbell(it: Item, z: float, y: float, plates: bool = True) -> None:
    """A 2.2 m Olympic barbell lying along x with its bottom of the bar at y."""
    cylx(it, 0, z, 2.2, 0.028, y, CHROME)
    for s in (-1, 1):
        cylx(it, s * 0.8, z, 0.6, 0.05, y - 0.011, "metal")
        if plates:
            plate(it, s * 0.96, z, y + 0.014, 0.45, 0.03, RED)
            plate(it, s * 0.99 + s * 0.03, z, y + 0.014, 0.45, 0.03, RED)
            plate(it, s * 1.05, z, y + 0.014, 0.35, 0.025, BLUE)
            cylx(it, s * 1.085, z, 0.02, 0.06, y - 0.016, DARK)


def half_rack(with_bar: bool) -> None:
    it = Item("half_rack_barbell" if with_bar else "half_rack", "Half rack with barbell" if with_bar else "Half rack", (2.2 if with_bar else 1.25, 1.25, 2.25), "sport")
    s = 0.06
    xo, zr, zf = 0.6, -0.55, 0.2
    for sx in (-1, 1):
        for z in (zr, zf):
            it.box(sx * xo, z, s, s, 0, 2.25, DARK, fix="wd")
        it.box(sx * xo, 0, s, 1.24, 0, 0.05, DARK)  # base foot along the side
        it.box(sx * xo, (zr + zf) / 2, s, zf - zr, 2.19, 0.06, DARK)  # top side rail
        it.box(sx * (xo - 0.03), zf + 0.05, 0.04, 0.1, 1.3, 0.05, CHROME)  # J-hook
        it.box(sx * (xo - 0.03), zf + 0.09, 0.04, 0.03, 1.3, 0.1, CHROME)
        it.box(sx * (xo - 0.03), zf + 0.23, 0.04, 0.46, 0.82, 0.04, RED)  # spotter arm
        it.box(sx * xo, zf, s, s, 0.0, 0.05, RUBBER)  # foot pad
    it.box(0, zr, 2 * xo, s, 0, 0.05, DARK)  # rear floor bar
    it.box(0, zr, 2 * xo, s, 2.19, 0.06, DARK)  # rear top bar
    it.box(0, zr, 2 * xo, s, 1.0, 0.05, DARK)  # rear mid bar
    cylx(it, 0, zf, 2 * xo, 0.03, 2.1, "metal")  # pull-up bar
    if with_bar:
        barbell(it, zf + 0.09, 1.36)
    reg(it, STRENGTH_ROOMS, ["half rack", "squat rack", "power rack", "barbell", "weights", "gym", "home gym", "strength", "pull up bar", "j hooks"], "half_rack", "With barbell" if with_bar else "Empty")


def cable_tower() -> None:
    it = Item("cable_tower", "Dual cable tower", (1.2, 0.9, 2.2), "sport")
    s = 0.06
    xo = 0.57
    for sx in (-1, 1):
        for z in (-0.38, 0.35):
            it.box(sx * xo, z, s, s, 0, 2.2, DARK)
        it.box(sx * xo, -0.015, s, 0.8, 0, 0.05, DARK)
        it.box(sx * xo, -0.015, s, 0.8, 2.14, 0.06, DARK)
        it.box(sx * 0.42, -0.2, 0.24, 0.26, 0.08, 1.3, "#3a3d42", edges="faint")  # weight stack
        it.box(sx * 0.42, -0.2, 0.26, 0.28, 1.38, 0.03, CHROME)
        it.box(sx * 0.45, 0.345, 0.03, 0.02, 0.15, 1.9, CHROME)  # carriage track
        it.box(sx * 0.45, 0.31, 0.07, 0.06, 1.25, 0.1, RED)  # carriage
        cylx(it, sx * 0.45, 0.22, 0.04, 0.12, 1.95, GREY)  # top pulley
        cylv(it, sx * 0.45, 0.285, 0.008, 0.75, 0.5, "#8a8d92")  # cable down
        cylx(it, sx * 0.4, 0.3, 0.12, 0.028, 0.72, RUBBER)  # handle
        it.box(sx * 0.42, -0.2, 0.012, 0.012, 1.45, 0.7, "#8a8d92")  # cable up to top
    it.box(0, -0.38, 2 * xo, s, 2.14, 0.06, DARK)
    it.box(0, 0.35, 2 * xo, s, 2.14, 0.06, DARK)
    it.box(0, -0.38, 2 * xo, s, 0, 0.05, DARK)
    it.box(0, 0.35, 2 * xo, s, 0, 0.05, DARK)
    cylx(it, 0, 0.35, 2 * xo, 0.03, 2.05, "metal")  # pull-up bar
    it.box(0, -0.38, 0.5, 0.01, 1.1, 0.5, BLACK)  # back plate with label
    reg(it, STRENGTH_ROOMS, ["cable machine", "cable crossover", "functional trainer", "pulley", "gym", "home gym", "weight stack", "strength"], "cable_tower", "Dual stack")


def plate_tree() -> None:
    it = Item("plate_tree", "Weight plate tree", (0.8, 0.5, 1.0), "sport")
    it.box(0, 0, 0.7, 0.07, 0, 0.05, DARK)
    it.box(0, 0, 0.07, 0.5, 0, 0.05, DARK)
    cylv(it, 0, 0, 0.06, 0.05, 0.9, DARK)
    sph(it, 0, 0, 0.07, 0.93, GREY)
    for y in (0.2, 0.5, 0.8):
        for sx in (-1, 1):
            cylx(it, sx * 0.2, 0, 0.34, 0.025, y - 0.0125, CHROME)
            for i in range(3):
                plate(it, sx * (0.1 + i * 0.045), 0, y, 0.3, 0.03, [RED, BLUE, "#d3a516"][(i + int(y * 10)) % 3])
    reg(it, STRENGTH_ROOMS, ["plate tree", "weight plates", "plates", "plate rack", "gym", "storage", "barbell"], "plate_tree", "Six pegs")


def kettlebell(it: Item, x: float, z: float, y: float, dia: float, c: str) -> None:
    sph(it, x, z, dia, y, c)
    k = dia * 0.2
    it.box(x - dia * 0.22, z, k * 0.45, k * 0.9, y + dia * 0.78, dia * 0.42, c)
    it.box(x + dia * 0.22, z, k * 0.45, k * 0.9, y + dia * 0.78, dia * 0.42, c)
    it.box(x, z, dia * 0.5, k * 0.9, y + dia * 1.1, k * 0.5, c)


def kettlebell_rack() -> None:
    it = Item("kettlebell_rack", "Kettlebell rack with set", (1.0, 0.45, 0.72), "sport")
    for sx in (-1, 1):
        it.box(sx * 0.47, 0, 0.06, 0.45, 0, 0.62, DARK)
    it.box(0, 0, 1.0, 0.45, 0.05, 0.04, DARK)
    it.box(0, 0, 1.0, 0.45, 0.3, 0.04, DARK)
    it.box(0, -0.2, 1.0, 0.04, 0.05, 0.57, DARK)
    sizes = [0.14, 0.16, 0.18, 0.2, 0.22]
    cols = ["#e8d84a", "#d6572c", "#2a5db0", RUBBER, "#6a6d72"]
    for i, (d, c) in enumerate(zip(sizes, cols)):
        x = -0.38 + i * 0.19
        kettlebell(it, x, 0.0, 0.09, d, c)
        kettlebell(it, x, 0.0, 0.34, d + 0.03, cols[(i + 2) % 5])
    reg(it, STRENGTH_ROOMS, ["kettlebell", "kettlebell rack", "kettlebells", "weights", "gym", "cast iron", "set"], "kettlebell_rack", "Ten kettlebells")


def dumbbell(it: Item, x: float, z: float, y: float, length: float, head: float, c: str = RUBBER) -> None:
    cylx(it, x, z, length, 0.03, y + head / 2 - 0.015, CHROME)
    for s in (-1, 1):
        it.box(x + s * (length / 2 - 0.03), z, 0.06, head, y, head, c)


def dumbbell_tower() -> None:
    it = Item("dumbbell_tower", "Dumbbell tower", (0.62, 0.62, 1.0), "sport")
    it.box(0, 0, 0.62, 0.62, 0, 0.06, DARK)
    it.box(0, 0, 0.12, 0.12, 0.06, 0.9, DARK)
    for i, y in enumerate((0.3, 0.55, 0.8)):
        for sz in (-1, 1):
            it.box(0, sz * 0.14, 0.5, 0.12, y - 0.04, 0.03, GREY)
            for j in range(2):
                dumbbell(it, -0.11 + j * 0.22, sz * 0.15, y - 0.01, 0.2, 0.09 + 0.01 * i, [RUBBER, DARK][j % 2])
    reg(it, STRENGTH_ROOMS, ["dumbbell tower", "dumbbell rack", "dumbbells", "weights", "gym", "free weights"], "dumbbell_rack", "Tower, six pairs")


def dumbbell_rack_2tier() -> None:
    it = Item("dumbbell_rack_2tier", "Dumbbell rack, two tier", (1.4, 0.45, 0.85), "sport")
    for sx in (-1, 1):
        it.box(sx * 0.67, 0, 0.06, 0.4, 0, 0.78, DARK)
    for y in (0.28, 0.56):
        it.box(0, 0, 1.4, 0.4, y - 0.04, 0.04, GREY)
    it.box(0, -0.18, 1.4, 0.04, 0.04, 0.72, DARK)
    for ti, y in enumerate((0.28, 0.56)):
        for j in range(5):
            dumbbell(it, -0.5 + j * 0.25, 0.02, y, 0.22, 0.08 + 0.012 * j, [RUBBER, "#e8d84a" if ti else RED][j % 2])
    reg(it, STRENGTH_ROOMS, ["dumbbell rack", "dumbbells", "weights", "gym", "two tier", "free weights"], "dumbbell_rack", "Two tier, ten dumbbells")


# --------------------------------------------------------------------------- fitness: boxing, mobility, mats

def punching_bags() -> None:
    it = Item("punching_bag_hanging", "Hanging punching bag", (0.36, 0.36, 1.45), "sport")
    cylv(it, 0, 0, 0.04, 1.2, 0.25, "metal")
    cylv(it, 0, 0, 0.16, 1.4, 0.05, DARK)
    cylv(it, 0, 0, 0.34, 0.05, 1.15, RED)
    cylv(it, 0, 0, 0.30, 0.0, 0.05, shade(RED, 0.7))
    cylv(it, 0, 0, 0.32, 1.17, 0.04, DARK)
    it.box(0, 0.171, 0.14, 0.004, 0.65, 0.3, "white")  # label strip
    reg(it, ["gym", "hobby", "garage", "utility"], ["punching bag", "punch bag", "boxing", "heavy bag", "hanging", "mma", "gym", "ceiling", "fitness"], "punching_bag", "Hanging", mount="ceiling")

    it = Item("punching_bag_freestanding", "Freestanding punching bag", (0.7, 0.7, 1.75), "sport")
    lathe(it, 0, 0, 0.7, 0, 0.3, DARK, [[0, 0], [0.9, 0], [1, 0.25], [0.95, 0.9], [0.4, 1], [0, 1]])
    cylv(it, 0, 0, 0.14, 0.3, 0.3, GREY)
    cylv(it, 0, 0, 0.34, 0.45, 1.2, BLACK)
    cylv(it, 0, 0, 0.36, 0.45, 0.05, RED)
    cylv(it, 0, 0, 0.36, 1.6, 0.05, RED)
    sph(it, 0, 0, 0.34, 1.5, BLACK, dh=0.25)
    it.box(0, 0.172, 0.16, 0.004, 0.85, 0.35, "white")
    reg(it, ["gym", "hobby", "garage", "utility"], ["punching bag", "punch bag", "boxing", "free standing", "water base", "gym", "mma", "fitness"], "punching_bag", "Freestanding")


def wall_bars() -> None:
    it = Item("wall_bars", "Wall bars", (0.9, 0.14, 2.4), "sport")
    for sx in (-1, 1):
        it.box(sx * 0.41, -0.045, 0.08, 0.04, 0, 2.4, "wood", edges="faint")
    for i in range(15):
        cylx(it, 0, 0.0, 0.82, 0.035, 0.1 + i * 0.15, "wood")
    for sx in (-1, 1):
        it.box(sx * 0.41, 0.0, 0.06, 0.04, 0.05, 2.3, "wood")
    reg(it, ["gym", "hobby", "kids", "playroom", "garage"], ["wall bars", "swedish ladder", "stall bars", "ribs", "gymnastics", "stretching", "kids", "gym"], "wall_bars", "Fifteen rungs", mount="wall", wall_y=0.0)


def gym_mirror() -> None:
    it = Item("gym_mirror", "Gym wall mirror", (2.0, 0.03, 1.9), "deco")
    it.box(0, -0.005, 2.0, 0.02, 0, 1.9, "#d9dde0")
    it.box(0, 0.012, 1.96, 0.006, 0.02, 1.86, "glass")
    for x in (-0.66, 0.0, 0.66):
        it.box(x, 0.015, 0.012, 0.004, 0.02, 1.86, "#e6e9ec")
    reg(it, ["gym", "hobby", "bedroom", "hall", "dressing"], ["mirror", "gym mirror", "wall mirror", "dance", "fitness", "large", "panel", "yoga"], "gym_mirror", "2 m wide", mount="wall", wall_y=0.3)


def yoga_mat_block() -> None:
    it = Item("yoga_mat_block", "Yoga mat with block", (0.62, 1.83, 0.1), "sport")
    rbox(it, 0, 0, 0.61, 1.83, 0, 0.012, "#4a9a9a", 0.5)
    for sx in (-1, 1):
        it.box(sx * 0.13, -0.65, 0.23, 0.15, 0.012, 0.075, "#c9a05a", edges="faint")
    reg(it, ["gym", "hobby", "bedroom", "living", "playroom"], ["yoga mat", "yoga block", "yoga", "pilates", "stretching", "exercise mat", "fitness"], "yoga_mat_block", "Mat with two blocks")


def exercise_balls() -> None:
    for dia in (0.55, 0.65, 0.75):
        it = Item(f"exercise_ball_{round(dia * 100)}", f"Exercise ball {round(dia * 100)} cm", (dia, dia, dia), "sport")
        sph(it, 0, 0, dia, 0, "#4a7fc4")
        it.box(0, dia * 0.2, dia * 0.12, 0.003, dia * 0.45, dia * 0.1, "white")
        reg(it, ["gym", "hobby", "bedroom", "office", "playroom"], ["exercise ball", "swiss ball", "gym ball", "yoga ball", "pilates", "balance", "fitness", "birthing ball"], "exercise_ball", f"{round(dia * 100)} cm")


# --------------------------------------------------------------------------- fitness: cardio

def walking_pad() -> None:
    it = Item("walking_pad", "Walking pad", (0.58, 1.4, 0.14), "sport")
    rbox(it, 0, 0, 0.58, 1.4, 0.02, 0.11, DARK, 0.2)
    it.box(0, -0.06, 0.45, 1.05, 0.13, 0.008, "#17171a")  # belt
    for sx in (-1, 1):
        it.box(sx * 0.255, -0.06, 0.05, 1.05, 0.125, 0.012, GREY)
    rbox(it, 0, 0.58, 0.5, 0.2, 0.02, 0.11, GREY, 0.3)
    it.box(0, 0.68, 0.3, 0.004, 0.09, 0.025, "#8fd0ff", glow=False)
    cylx(it, 0, 0.35, 0.5, 0.02, 0.0, RUBBER)
    reg(it, ["office", "living", "bedroom", "gym", "hobby"], ["walking pad", "under desk treadmill", "walking machine", "treadmill", "cardio", "fitness", "folding", "home office"], "walking_pad", "Under desk, 58 × 140 cm", electric=True, watts=400)


def cross_trainer() -> None:
    it = Item("cross_trainer", "Cross trainer", (0.7, 1.65, 1.65), "sport")
    it.box(0, 0.0, 0.5, 1.6, 0.0, 0.05, DARK)
    for sx in (-1, 1):
        it.box(sx * 0.27, 0.0, 0.06, 1.6, 0.0, 0.08, GREY)
    rbox(it, 0, -0.55, 0.5, 0.5, 0.04, 0.4, DARK, 0.25)  # flywheel cover
    cylx(it, 0, -0.55, 0.6, 0.06, 0.2, CHROME)
    it.box(0, 0.38, 0.16, 0.12, 0.05, 0.8, DARK)  # column
    slant(it, 0, 0.38, 0.3, 0.8, 0.6, 0.12, 0.1, DARK)
    for sx in (-1, 1):
        it.box(sx * 0.27, -0.1, 0.1, 0.5, 0.2, 0.04, RUBBER)  # pedal
        it.box(sx * 0.27, 0.2, 0.1, 0.06, 0.1, 0.6, GREY)  # slider arm
        slant(it, sx * 0.3, 0.1, 0.25, 0.85, 0.75, 0.04, 0.04, CHROME)  # swing arm
        cylz(it, sx * 0.3, 0.28, 0.18, 0.03, 1.1, RUBBER)  # moving handle
        it.box(sx * 0.3, 0.6, 0.05, 0.06, 0.12, 0.04, "metal")
        slant(it, sx * 0.07, 0.3, 0.45, 1.3, 0.3, 0.025, 0.025, CHROME)  # fixed handlebar
    rbox(it, 0, 0.45, 0.4, 0.14, 1.3, 0.3, BLACK, 0.2)
    it.box(0, 0.527, 0.32, 0.01, 1.35, 0.2, "glass", screen=True)
    for sx in (-1, 1):
        cylx(it, sx * 0.27, 0.45, 0.12, 0.025, 1.25, RUBBER)
    reg(it, ["gym", "hobby", "garage", "utility", "bedroom", "loft"], ["cross trainer", "elliptical", "elliptical trainer", "cardio", "gym", "home gym", "fitness", "screen"], "cross_trainer", "With console screen", electric=True, watts=60)


def smart_mirror() -> None:
    it = Item("smart_fitness_mirror", "Smart fitness mirror", (0.55, 0.05, 1.65), "sport")
    rbox(it, 0, 0, 0.55, 0.05, 0, 1.65, BLACK, 0.08)
    it.box(0, 0.026, 0.5, 0.006, 0.05, 1.55, "glass", screen=True, edges="glow")
    it.box(0, 0.03, 0.06, 0.006, 1.6, 0.012, "#555a60")
    reg(it, ["gym", "hobby", "bedroom", "living"], ["fitness mirror", "smart mirror", "workout mirror", "connected", "screen", "yoga", "classes", "gym"], "smart_fitness_mirror", "Wall mounted, screen", electric=True, watts=60, mount="wall", wall_y=0.15)


# --------------------------------------------------------------------------- sauna and wellness

def sauna(item_id: str, name: str, W: float, D: float, kind: str) -> None:
    """kind: cabin | panorama | infrared. The front is +z."""
    H = 2.0 if kind != "infrared" else 1.9
    it = Item(item_id, name, (W, D, H), "bath")
    wood = "wood" if kind != "infrared" else "#d9b98a"
    t = 0.05
    glass_front = kind == "panorama"
    # floor and roof
    it.box(0, 0, W, D, 0, 0.06, "#7a5a3a", edges="faint")
    it.box(0, 0, W, D, H - 0.06, 0.06, wood, edges="faint")
    # walls
    it.box(0, -D / 2 + t / 2, W, t, 0.06, H - 0.12, wood, edges="faint")
    it.box(W / 2 - t / 2, 0, t, D, 0.06, H - 0.12, wood, edges="faint")
    if kind == "panorama":
        it.box(-W / 2 + t / 2, 0, t, D, 0.06, H - 0.12, "glass", edges="glow")
        it.box(-W / 2 + 0.03, 0, 0.06, 0.06, 0.06, H - 0.12, "#3a2e22")
    else:
        it.box(-W / 2 + t / 2, 0, t, D, 0.06, H - 0.12, wood, edges="faint")
    # front: posts, fixed glass, glass door
    fw = 0.55 if kind != "panorama" else 0.9
    it.box(-W / 2 + 0.04, D / 2 - 0.03, 0.08, 0.06, 0.06, H - 0.12, "#3a2e22")
    it.box(W / 2 - 0.04, D / 2 - 0.03, 0.08, 0.06, 0.06, H - 0.12, "#3a2e22")
    it.box(0, D / 2 - 0.03, W - 0.16, 0.06, H - 0.16, 0.1, "#3a2e22")
    it.box(0, D / 2 - 0.03, W - 0.16, 0.06, 0.06, 0.06, "#3a2e22")
    gx0 = -W / 2 + 0.08
    gw = W - 0.16 - fw
    if kind == "panorama":
        it.box(gx0 + gw / 2, D / 2 - 0.03, gw, 0.02, 0.12, H - 0.28, "glass", edges="glow")
    else:
        # a wooden front with a narrow window beside the glass door
        it.box(gx0 + gw / 2, D / 2 - 0.03, gw, 0.04, 0.06, H - 0.28, wood, edges="faint")
        it.box(gx0 + gw / 2, D / 2 - 0.008, gw * 0.55, 0.01, 0.9, 0.7, "glass", edges="glow")
    dx = W / 2 - 0.08 - fw / 2
    it.box(dx, D / 2 - 0.02, fw, 0.025, 0.12, H - 0.28, "glass", edges="glow", bind={"slot": "door", "kind": "open", "hinge": "right", "amount": 100})
    # a bar handle through the glass, both sides, inside the 1.2 m cabin size (#611)
    it.box(dx - fw / 2 + 0.06, D / 2 - 0.025, 0.02, 0.05, 0.9, 0.35, "metal", bind={"slot": "door", "kind": "open", "hinge": "right", "amount": 100})
    # benches (back wall), a lower bench, back rests
    inner = W - 2 * t
    it.box(0, -D / 2 + t + 0.25, inner, 0.5, 0.95, 0.04, wood, edges="faint")
    it.box(0, -D / 2 + t + 0.25, inner, 0.45, 0.45, 0.04, wood, edges="faint")
    it.box(0, -D / 2 + t + 0.01, inner, 0.02, 1.0, 0.45, wood)
    lb_depth = 0.32
    it.box(0, -D / 2 + t + 0.5 + lb_depth / 2 - 0.1, inner, lb_depth, 0.3, 0.04, wood, edges="faint")
    for sx in (-1, 1):
        it.box(sx * (inner / 2 - 0.03), -D / 2 + t + 0.22, 0.06, 0.4, 0.06, 0.9, wood)
    # light: a lamp in the ceiling and a strip under the bench
    it.box(0, 0.05, 0.22, 0.12, H - 0.1, 0.04, "white", glow=True)
    it.box(0, -D / 2 + t + 0.3, inner - 0.2, 0.03, 0.9, 0.03, "white", glow=True)
    # heater
    if kind == "infrared":
        for sx in (-1, 1):
            it.box(sx * 0.3, -D / 2 + t + 0.01, 0.4, 0.015, 0.5, 0.9, "#8c3a26", bind={"slot": "heater", "kind": "glow"})
        it.box(W / 2 - t - 0.01, 0.0, 0.015, 0.5, 0.2, 0.8, "#8c3a26", bind={"slot": "heater", "kind": "glow"})
        it.box(0, -D / 2 + t + 0.01, 0.9, 0.005, 1.5, 0.3, "#3a2e22")
    else:
        hx = -W / 2 + t + 0.22
        hz = D / 2 - 0.45
        rbox(it, hx, hz, 0.32, 0.32, 0.06, 0.62, DARK, 0.15)
        it.box(hx, hz + 0.161, 0.2, 0.004, 0.14, 0.4, "#ff7a2f", bind={"slot": "heater", "kind": "glow"})
        cylv(it, hx, hz, 0.26, 0.68, 0.14, "#6a6a6e")
        sph(it, hx - 0.05, hz, 0.1, 0.78, "#7a7a7e")
        sph(it, hx + 0.06, hz + 0.02, 0.09, 0.78, "#5e5e62")
        it.box(hx, hz + 0.05, 0.4, 0.4, 0.06, 0.02, "#3a2e22")  # guard rail base
    reg(
        it,
        ["bath", "hobby", "gym", "garden", "summerhouse", "cellar"],
        ["sauna", "steam", "spa", "wellness", "heater", "cabin", "relax", "finnish"] + (["infrared", "carbon panels"] if kind == "infrared" else []) + (["panorama", "glass front"] if kind == "panorama" else []),
        "sauna_cabin",
        {"cabin": f"{round(W * 100)} × {round(D * 100)} cm", "panorama": "Panorama, glass front", "infrared": "Infrared cabin"}[kind],
        electric=True,
        watts=3000 if kind != "infrared" else 1600,
        light="downlight",
        slots=[
            {"id": "door", "kind": "contact", "name": {"en": "Door contact"}},
            {"id": "heater", "kind": "power", "name": {"en": "Heater"}},
        ],
    )


def massage_chair() -> None:
    it = Item("massage_chair", "Massage chair", (0.85, 1.5, 1.2), "sport")
    rbox(it, 0, 0.0, 0.7, 0.9, 0.05, 0.25, "#2a2a2e", 0.2)  # base
    rbox(it, 0, 0.0, 0.5, 0.55, 0.25, 0.2, "fabric", 0.3)  # seat
    for sx in (-1, 1):
        rbox(it, sx * 0.33, 0.1, 0.18, 0.7, 0.3, 0.3, "#2a2a2e", 0.3)  # arm
        rbox(it, sx * 0.33, 0.1, 0.14, 0.5, 0.52, 0.04, "fabric", 0.4)  # arm pad
    slant(it, 0, -0.3, -0.5, 0.35, 0.8, 0.5, 0.2, "#2a2a2e")  # back rest
    slant(it, 0, -0.27, -0.45, 0.4, 0.7, 0.4, 0.06, "fabric")  # back cushion
    rbox(it, 0, -0.52, 0.34, 0.16, 1.05, 0.14, "fabric", 0.4)  # head rest
    slant(it, 0, 0.4, 0.6, 0.12, 0.32, 0.38, 0.2, "#2a2a2e")  # leg rest
    rbox(it, 0, 0.6, 0.4, 0.4, 0.1, 0.06, "#2a2a2e", 0.3)
    rbox(it, 0, 0.62, 0.34, 0.2, 0.17, 0.05, "fabric", 0.4)
    it.box(0.33, 0.35, 0.07, 0.07, 0.56, 0.01, "#8fd0ff")
    reg(it, ["living", "bedroom", "hobby", "gym", "office"], ["massage chair", "recliner", "zero gravity", "relax", "wellness", "armchair", "shiatsu", "spa"], "massage_chair", "Reclining, with leg rest", electric=True, watts=150)


# --------------------------------------------------------------------------- music

def guitar(it: Item, x: float, z: float, y0: float, kind: str) -> None:
    """A guitar standing upright on its body bottom at y0, its front towards +z."""
    if kind == "acoustic":
        Bw, Bh, Bd = 0.38, 0.5, 0.1
        half = [(0, 0.3), (0.04, 0.7), (0.12, 0.95), (0.25, 1.0), (0.38, 0.88), (0.47, 0.66), (0.55, 0.62), (0.65, 0.72), (0.78, 0.78), (0.9, 0.7), (1.0, 0.45)]
        body = "#c18a4a"
    else:
        Bw, Bh, Bd = 0.33, 0.42, 0.045
        half = [(0, 0.45), (0.06, 0.8), (0.2, 1.0), (0.35, 0.95), (0.47, 0.7), (0.55, 0.78), (0.68, 0.98), (0.85, 0.9), (1.0, 0.55)]
        body = "#a31f1f"
    poly_side(it, x, z, Bw, Bd, y0, Bh, body, half, edges="faint")
    zf = z + Bd / 2
    if kind == "acoustic":
        cylz(it, x, zf + 0.002, 0.006, 0.1, y0 + Bh * 0.52 - 0.05, "#1b1c1f")
        it.box(x, zf + 0.004, 0.16, 0.012, y0 + 0.12, 0.02, "#3a2a1a")
    else:
        it.box(x, zf + 0.002, Bw * 0.55, 0.004, y0 + 0.1, Bh * 0.55, "white")
        it.box(x, zf + 0.012, 0.08, 0.012, y0 + 0.2, 0.012, "metal")
        it.box(x, zf + 0.012, 0.08, 0.012, y0 + 0.14, 0.012, "metal")
        it.box(x, zf + 0.008, 0.06, 0.012, y0 + 0.06, 0.02, CHROME)
        cylv(it, x + 0.1, zf + 0.004, 0.03, y0 + 0.03, 0.01, BLACK)
    neck_h = 0.5 if kind == "acoustic" else 0.5
    it.box(x, z + 0.01, 0.045, 0.03, y0 + Bh - 0.02, neck_h, "#b07a42" if kind == "acoustic" else "#d8b678")
    it.box(x, z + 0.027, 0.04, 0.006, y0 + Bh, neck_h - 0.05, "#2a1d12")
    it.box(x, z + 0.01, 0.075, 0.018, y0 + Bh + neck_h - 0.03, 0.16, body if kind != "acoustic" else "#8a5a2e")
    for s in (-1, 1):
        it.box(x + s * 0.045, z + 0.01, 0.012, 0.012, y0 + Bh + neck_h + 0.0, 0.03, CHROME)
        it.box(x + s * 0.045, z + 0.01, 0.012, 0.012, y0 + Bh + neck_h + 0.07, 0.03, CHROME)


def guitar_stand_parts(it: Item, x: float, z: float) -> None:
    it.box(x, z, 0.46, 0.04, 0, 0.03, BLACK)
    it.box(x, z + 0.1, 0.04, 0.2, 0, 0.03, BLACK)
    it.box(x, z - 0.1, 0.04, 0.2, 0, 0.03, BLACK)
    cylv(it, x, z, 0.03, 0.03, 0.2, CHROME)
    it.box(x, z + 0.0, 0.18, 0.08, 0.2, 0.06, RUBBER)
    cylv(it, x, z - 0.08, 0.025, 0.2, 0.7, CHROME)
    cylz(it, x, z - 0.02, 0.12, 0.025, 0.87, CHROME)
    it.box(x, z + 0.04, 0.1, 0.05, 0.86, 0.04, RUBBER)


def guitar_stands() -> None:
    for kind, label in (("acoustic", "Acoustic guitar on stand"), ("electric", "Electric guitar on stand")):
        it = Item(f"guitar_stand_{kind}", label, (0.5, 0.45, 1.3), "media")
        guitar_stand_parts(it, 0, 0.0)
        guitar(it, 0, 0.0, 0.26, kind)
        reg(it, ["hobby", "living", "bedroom", "kids", "games"], ["guitar", f"{kind} guitar", "guitar stand", "music", "instrument", "band", "practice"], "guitar_stand", kind.title())
    it = Item("guitar_stand_double", "Two guitars on stand", (0.9, 0.45, 1.3), "media")
    for x, kind in ((-0.22, "acoustic"), (0.22, "electric")):
        guitar_stand_parts(it, x, 0.0)
        guitar(it, x, 0.0, 0.26, kind)
    reg(it, ["hobby", "living", "bedroom", "games"], ["guitar", "guitar stand", "two guitars", "music", "instrument", "band", "acoustic", "electric"], "guitar_stand", "Acoustic and electric")


def amps() -> None:
    it = Item("guitar_amp_combo", "Guitar amp combo", (0.55, 0.26, 0.46), "media")
    it.box(0, 0, 0.55, 0.26, 0.0, 0.46, "#1d1d20")
    it.box(0, 0.128, 0.47, 0.006, 0.03, 0.31, "#5a4a36")  # grille cloth
    it.box(0, 0.13, 0.52, 0.004, 0.36, 0.08, "#8c7a52")
    for i in range(6):
        cylv(it, -0.2 + i * 0.08, 0.1, 0.035, 0.41, 0.02, CHROME)
    it.box(0, 0.12, 0.11, 0.01, 0.4, 0.04, "#d8c27a")
    it.box(0, -0.03, 0.14, 0.06, 0.46, 0.04, BLACK)  # handle
    for sx in (-1, 1):
        for sy in (0.0, 0.43):
            it.box(sx * 0.26, 0.12, 0.03, 0.03, sy, 0.03, "metal")
    cylv(it, 0.22, 0.1, 0.012, 0.425, 0.012, "#e8504a", glow=False)
    reg(it, ["hobby", "living", "bedroom", "kids", "games"], ["guitar amp", "amplifier", "combo amp", "music", "practice amp", "speaker", "band"], "guitar_amp", "Combo", electric=True, watts=40)

    it = Item("guitar_amp_stack", "Guitar amp head and cabinet", (0.75, 0.38, 1.03), "media")
    it.box(0, 0, 0.75, 0.38, 0, 0.75, "#1d1d20")
    it.box(0, 0.19, 0.67, 0.006, 0.04, 0.67, "#2a2a2e")
    for cx, cy in ((-0.17, 0.52), (0.17, 0.52), (-0.17, 0.2), (0.17, 0.2)):  # the four speaker cones
        cylz(it, cx, 0.19, 0.01, 0.28, cy - 0.14, "#3a3328")
    it.box(0, 0, 0.74, 0.34, 0.75, 0.26, "#1d1d20")
    it.box(0, 0.172, 0.7, 0.006, 0.78, 0.2, "#8c7a52")
    for i in range(6):
        cylv(it, -0.24 + i * 0.09, 0.15, 0.04, 0.99, 0.02, CHROME)
    cylv(it, 0.3, 0.15, 0.03, 0.99, 0.015, "#e8504a")
    for sx in (-1, 1):
        it.box(sx * 0.37, 0.19, 0.02, 0.02, 0.0, 0.03, "metal")
        it.box(sx * 0.37, 0.19, 0.02, 0.02, 0.72, 0.03, "metal")
    reg(it, ["hobby", "games", "living"], ["guitar amp", "stack", "half stack", "amp head", "4x12", "cabinet", "music", "rock"], "guitar_amp", "Head and 4×12 cabinet", electric=True, watts=100)


KEY_WHITE = "#f4f4ef"


def keyboard_keys(it: Item, x0: float, x1: float, z: float, y: float, depth: float, groups: int, white_h: float = 0.02) -> None:
    """A key bed with black-key groups (two and three keys) across it."""
    w = x1 - x0
    xc = (x0 + x1) / 2
    it.box(xc, z, w, depth, y, white_h, KEY_WHITE, edges="faint")
    n_white = groups * 7
    kw = w / n_white
    for g in range(groups):
        base = x0 + g * 7 * kw
        for first, count in ((0, 2), (3, 3)):
            xs = base + (first + 0.65) * kw
            xe = base + (first + count - 0.65) * kw
            it.box((xs + xe) / 2 + (0.0), z - depth * 0.18, xe - xs + 0.012 * count, depth * 0.58, y + white_h, white_h * 0.8, "#15161a", edges="faint")


def pianos() -> None:
    it = Item("digital_piano_88", "Digital piano on stand", (1.4, 0.38, 0.95), "media")
    keyboard_keys(it, -0.62, 0.62, 0.0, 0.76, 0.17, 7)
    it.box(0, -0.0, 1.4, 0.38, 0.7, 0.06, BLACK)  # key bed
    it.box(0, -0.09, 1.4, 0.2, 0.78, 0.07, BLACK)  # control panel
    it.box(0, -0.09, 1.4, 0.2, 0.85, 0.02, "#2a2a2e")
    it.box(-0.22, 0.015, 0.14, 0.004, 0.795, 0.03, "#8fd0ff")
    for sx in (-1, 1):
        it.box(sx * 0.66, 0.0, 0.08, 0.38, 0.7, 0.2, BLACK)  # end block
        it.box(sx * 0.6, 0.0, 0.06, 0.3, 0.0, 0.7, BLACK)  # stand leg panel
        it.box(sx * 0.6, 0.0, 0.1, 0.34, 0.0, 0.03, DARK)
    it.box(0, -0.12, 1.2, 0.03, 0.15, 0.55, BLACK)  # rear brace
    it.box(0, 0.0, 1.2, 0.25, 0.28, 0.02, BLACK)  # shelf
    it.box(0, 0.12, 0.3, 0.1, 0.0, 0.02, BLACK)  # pedal board
    for i in (-1, 0, 1):
        it.box(i * 0.09, 0.15, 0.07, 0.05, 0.0, 0.025, "#c9a85a")
    reg(it, ["living", "hobby", "bedroom", "kids", "games"], ["piano", "digital piano", "keyboard", "88 keys", "stage piano", "music", "stand", "instrument"], "digital_piano", "88 keys, on stand", electric=True, watts=30)

    it = Item("digital_piano_cabinet", "Digital piano, cabinet style", (1.4, 0.45, 0.95), "media")
    it.box(0, 0.0, 1.4, 0.45, 0, 0.72, "#2a1d16")  # body with legs
    for sx in (-1, 1):
        it.box(sx * 0.66, 0.0, 0.08, 0.45, 0.0, 0.74, "#2a1d16")
    it.box(0, -0.1, 1.24, 0.2, 0.05, 0.69, "#2a1d16")
    it.box(0, 0.0, 1.4, 0.45, 0.72, 0.04, "#3a2a20")  # top rail
    keyboard_keys(it, -0.58, 0.58, 0.06, 0.76, 0.15, 7)
    it.box(0, -0.12, 1.2, 0.18, 0.76, 0.09, "#2a1d16")
    it.box(0, -0.205, 1.1, 0.03, 0.85, 0.1, "#2a1d16")  # music desk
    it.box(0, -0.18, 1.1, 0.02, 0.84, 0.01, "#2a1d16")
    it.box(0, 0.16, 0.34, 0.12, 0.04, 0.04, "#2a1d16")  # pedal lyre
    for i in (-1, 0, 1):
        it.box(i * 0.09, 0.2, 0.07, 0.07, 0.0, 0.025, "#c9a85a")
    reg(it, ["living", "hobby", "bedroom"], ["piano", "digital piano", "upright", "console", "cabinet piano", "music", "keyboard", "instrument"], "digital_piano", "Cabinet style, three pedals", electric=True, watts=40)

    it = Item("keyboard_61_stand", "Keyboard on stand", (0.95, 0.38, 0.85), "media")
    keyboard_keys(it, -0.42, 0.42, 0.0, 0.775, 0.16, 5)
    it.box(0, -0.02, 0.88, 0.3, 0.74, 0.04, BLACK)
    it.box(0, -0.04, 0.88, 0.14, 0.78, 0.04, "#2a2a2e")
    for sx in (-1, 1):
        slant_x(it, 0.0, sx * 0.38, sx * 0.2, 0.02, 0.72, 0.03, 0.03, BLACK)
        it.box(sx * 0.2, 0.0, 0.03, 0.3, 0.0, 0.03, BLACK)
    reg(it, ["hobby", "living", "bedroom", "kids", "office"], ["keyboard", "synthesiser", "synth", "61 keys", "stand", "music", "midi", "electric piano"], "keyboard_61", "61 keys on a stand", electric=True, watts=15)


def piano_stool(it: Item, x: float, z: float) -> None:
    """An adjustable piano stool: a padded round seat on four legs."""
    for sx in (-1, 1):
        for sz in (-1, 1):
            it.box(x + sx * 0.14, z + sz * 0.11, 0.035, 0.035, 0.0, 0.42, "#3a2418")
    cylv(it, x, z, 0.36, 0.42, 0.04, "#3a2418")
    cylv(it, x, z, 0.34, 0.46, 0.05, "#7a1f2a")


def acoustic_pianos() -> None:
    wood = "#2a1a14"
    it = Item("piano_upright", "Upright piano with stool", (1.5, 1.1, 1.2), "media")
    zb = -0.25  # the case is 0.6 deep, from z -0.55 to 0.05; the keys and the stool stand in front
    it.box(0, zb, 1.5, 0.6, 0.1, 1.05, wood, edges="faint")  # case
    it.box(0, zb, 1.5, 0.6, 0.0, 0.1, "#1b110d")  # plinth
    it.box(0, zb + 0.01, 1.5, 0.62, 1.15, 0.05, wood)  # lid, flush with the case sides (1.5 m wide in all)
    it.box(0, zb + 0.34, 1.4, 0.12, 0.7, 0.04, wood)  # key slip
    keyboard_keys(it, -0.66, 0.66, zb + 0.4, 0.74, 0.14, 7, 0.025)
    it.box(0, zb + 0.28, 1.2, 0.02, 0.82, 0.3, "#15100d")  # music desk
    for sx in (-1, 1):
        it.box(sx * 0.7, zb + 0.34, 0.08, 0.14, 0.62, 0.14, wood)  # key cheeks
        it.box(sx * 0.65, zb + 0.27, 0.06, 0.06, 0.0, 0.62, wood)  # front legs
    it.box(0, zb + 0.3, 0.5, 0.1, 0.0, 0.1, "#15100d")
    for i in (-1, 0, 1):
        it.box(i * 0.08, zb + 0.34, 0.05, 0.08, 0.0, 0.03, "#c9a85a")  # pedals
    piano_stool(it, 0.0, 0.35)
    reg(it, ["living", "hobby", "dining", "study"], ["piano", "upright piano", "acoustic piano", "88 keys", "music", "stool", "instrument"], "acoustic_piano", "Upright, 150 × 60 cm")

    it = Item("piano_baby_grand", "Baby grand piano with stool", (1.5, 1.95, 1.0), "media")
    zc = -0.2
    pts = [[-0.5, 0.5], [0.5, 0.5], [0.5, 0.2], [0.42, -0.05], [0.3, -0.25], [0.12, -0.4], [-0.12, -0.5], [-0.5, -0.5]]
    it.p("poly", 0, zc, 1.5, 1.5, 0.62, 0.16, wood, pts=pts, axis="y", edges="faint")  # case
    it.p("poly", 0, zc, 1.46, 1.46, 0.78, 0.03, "#15100d", pts=pts, axis="y")  # closed lid
    it.box(0, zc + 0.78, 1.4, 0.08, 0.66, 0.08, wood)  # key bed
    keyboard_keys(it, -0.62, 0.62, zc + 0.84, 0.74, 0.14, 7, 0.02)
    it.box(0, zc + 0.6, 1.2, 0.03, 0.82, 0.16, "#15100d")  # music desk
    for x, z in ((-0.55, zc + 0.7), (0.55, zc + 0.7), (0.0, zc - 0.55)):
        cylv(it, x, z, 0.09, 0.0, 0.62, wood)
        cylv(it, x, z, 0.06, 0.0, 0.02, "#c9a85a")
    it.box(0, zc + 0.62, 0.3, 0.2, 0.0, 0.03, "#15100d")  # pedal lyre
    it.box(0, zc + 0.7, 0.04, 0.04, 0.0, 0.5, wood)
    piano_stool(it, 0.0, 0.76)
    reg(it, ["living", "hobby", "dining", "study", "cinema"], ["piano", "baby grand", "grand piano", "acoustic piano", "88 keys", "music", "stool", "concert"], "acoustic_piano", "Baby grand, 150 cm", surface=False)


def cymbal(it: Item, x: float, z: float, y: float, dia: float, tilt_pole: float = 0.0) -> None:
    cylv(it, x, z, 0.02, 0.0, y, CHROME)
    cylv(it, x, z, dia, y, 0.008, "#c9a24a")
    cylv(it, x, z, 0.04, y + 0.008, 0.012, "#c9a24a")


def drum_stool(it: Item, x: float, z: float) -> None:
    cylv(it, x, z, 0.04, 0.0, 0.42, CHROME)
    cylv(it, x, z, 0.34, 0.42, 0.06, "#1b1c1f")
    it.box(x, z, 0.4, 0.03, 0.0, 0.025, CHROME)
    it.box(x, z, 0.03, 0.4, 0.0, 0.025, CHROME)


def drum_kits() -> None:
    red = "#8c1d1d"
    it = Item("drum_kit_acoustic", "Acoustic drum kit with stool", (1.7, 1.4, 1.35), "media")
    cylz(it, 0.0, -0.3, 0.4, 0.56, 0.0, red, edges="faint")  # bass drum
    cylz(it, 0.0, -0.09, 0.02, 0.56, 0.0, CHROME)
    it.box(0.0, -0.05, 0.03, 0.2, 0.0, 0.05, CHROME)  # bass drum spurs and pedal
    it.box(0.0, 0.1, 0.1, 0.25, 0.01, 0.04, BLACK)
    for sx in (-1, 1):
        cylv(it, sx * 0.17, -0.38, 0.3, 0.56, 0.24, red, edges="faint")  # rack toms
    cylv(it, -0.2, -0.02, 0.35, 0.62, 0.15, CHROME, edges="faint")  # snare
    cylv(it, -0.2, -0.02, 0.35, 0.77, 0.004, "white")
    cylv(it, -0.2, -0.02, 0.03, 0.0, 0.62, CHROME)
    cylv(it, 0.6, -0.15, 0.42, 0.45, 0.4, red, edges="faint")  # floor tom
    for ang in (0, 120, 240):
        a = math.radians(ang)
        cylv(it, 0.6 + 0.18 * math.cos(a), -0.15 + 0.18 * math.sin(a), 0.025, 0.0, 0.45, CHROME)
    cylv(it, -0.62, 0.0, 0.025, 0.0, 0.9, CHROME)  # hi-hat
    cylv(it, -0.62, 0.0, 0.3, 0.9, 0.008, "#c9a24a")
    cylv(it, -0.62, 0.0, 0.3, 0.915, 0.008, "#c9a24a")
    cymbal(it, -0.55, -0.45, 1.3, 0.4)  # crash
    cymbal(it, 0.55, -0.45, 1.15, 0.5)  # ride
    drum_stool(it, 0.0, 0.5)
    reg(it, ["hobby", "games", "garage", "cellar", "kids", "living"], ["drum kit", "drums", "acoustic drums", "drum set", "percussion", "band", "stool", "music"], "drum_kit", "Acoustic, five piece", surface=False)

    it = Item("drum_kit_electronic", "Electronic drum kit with stool", (1.5, 1.3, 1.3), "media")
    for sx in (-1, 1):
        it.box(sx * 0.55, -0.3, 0.04, 0.04, 0.0, 0.95, DARK)  # rack uprights
        it.box(sx * 0.55, -0.3, 0.04, 0.5, 0.0, 0.03, DARK)
    it.box(0, -0.3, 1.14, 0.04, 0.9, 0.04, DARK)  # rack bar
    for x in (-0.35, 0.0, 0.35):
        cylv(it, x, -0.3, 0.26, 0.92, 0.05, BLACK, edges="faint")  # tom pads
    cylv(it, -0.2, 0.0, 0.34, 0.62, 0.05, BLACK, edges="faint")  # snare pad
    cylv(it, -0.2, 0.0, 0.03, 0.0, 0.62, CHROME)
    it.box(0.0, -0.1, 0.3, 0.22, 0.0, 0.4, "#1b1c1f", edges="faint")  # kick tower
    it.box(0.0, 0.1, 0.1, 0.25, 0.01, 0.04, BLACK)
    cylv(it, -0.62, 0.05, 0.025, 0.0, 0.85, CHROME)
    cylv(it, -0.62, 0.05, 0.28, 0.85, 0.03, BLACK)  # hi-hat pad
    cymbal(it, -0.5, -0.4, 1.2, 0.34)
    cymbal(it, 0.5, -0.4, 1.1, 0.4)
    it.box(0.4, -0.3, 0.26, 0.1, 1.0, 0.18, BLACK)  # sound module
    it.box(0.4, -0.245, 0.14, 0.004, 1.06, 0.07, "glass", screen=True)
    drum_stool(it, 0.0, 0.45)
    reg(it, ["hobby", "games", "bedroom", "kids", "living", "loft"], ["electronic drums", "e-drums", "drum kit", "mesh pads", "digital drums", "midi", "practice", "stool"], "drum_kit", "Electronic, mesh pads", electric=True, watts=15)


def music_stand() -> None:
    it = Item("music_stand", "Music stand", (0.55, 0.5, 1.4), "media")
    it.box(0, 0.0, 0.5, 0.03, 0.0, 0.03, BLACK)
    it.box(0, 0.0, 0.03, 0.4, 0.0, 0.03, BLACK)
    cylv(it, 0, 0, 0.03, 0.03, 1.1, BLACK)
    cylv(it, 0, 0, 0.04, 0.7, 0.06, CHROME)
    it.p("loft", 0, 0.0, 0.5, 0.01, 1.1, 0.3, BLACK, tx=0, tz=-0.1, tw=0.5, td=0.01)  # desk, leaning back
    it.box(0, 0.05, 0.5, 0.06, 1.07, 0.03, BLACK)  # lip
    it.p("loft", 0, 0.004, 0.42, 0.004, 1.14, 0.22, "white", tx=0, tz=-0.1, tw=0.42, td=0.004)  # sheet
    reg(it, ["hobby", "living", "bedroom", "kids", "office"], ["music stand", "sheet music", "orchestra", "practice", "instrument", "conductor"], "music_stand", "Folding, 140 cm")


def dj_desk() -> None:
    it = Item("dj_desk", "DJ desk", (1.4, 0.65, 1.3), "media")
    for sx in (-1, 1):
        it.box(sx * 0.67, 0, 0.06, 0.6, 0, 0.92, BLACK)
    it.box(0, -0.02, 1.4, 0.65, 0.92, 0.04, BLACK, edges="glow")
    it.box(0, -0.28, 1.28, 0.03, 0.1, 0.8, "#1d1d20")
    it.box(0, 0.0, 1.28, 0.5, 0.45, 0.02, "#1d1d20")
    # decks and mixer
    for sx in (-1, 1):
        it.box(sx * 0.42, 0.05, 0.42, 0.34, 0.96, 0.03, "#2a2a2e")
        cylv(it, sx * 0.42, 0.06, 0.28, 0.99, 0.012, BLACK)
        cylv(it, sx * 0.42, 0.06, 0.1, 1.002, 0.004, RED)
        it.box(sx * 0.42 + sx * 0.15, 0.2, 0.03, 0.1, 0.99, 0.015, CHROME)
    it.box(0, 0.05, 0.32, 0.34, 0.96, 0.05, "#15161a")
    for i in range(4):
        it.box(-0.105 + i * 0.07, 0.12, 0.012, 0.09, 1.01, 0.012, CHROME)
        cylv(it, -0.105 + i * 0.07, -0.03, 0.03, 1.01, 0.015, "#e8504a")
    it.box(0, 0.16, 0.1, 0.012, 1.01, 0.012, "#8fd0ff")
    # laptop on a riser
    it.box(0.55, -0.1, 0.34, 0.24, 0.96, 0.1, "#2a2a2e")
    it.box(0.55, -0.1, 0.32, 0.22, 1.06, 0.015, CHROME)
    it.p("loft", 0.55, -0.2, 0.32, 0.012, 1.075, 0.2, CHROME, tx=0.55, tz=-0.24, tw=0.32, td=0.012)
    it.p("loft", 0.55, -0.188, 0.29, 0.004, 1.085, 0.17, "glass", tx=0.55, tz=-0.228, tw=0.29, td=0.004, screen=True)
    # monitors
    for sx in (-1, 1):
        it.box(sx * 0.6, -0.1, 0.16, 0.18, 0.96, 0.26, BLACK)
        cylv(it, sx * 0.6, -0.01, 0.1, 1.02, 0.01, GREY)
    reg(it, ["games", "hobby", "living", "bedroom", "kids"], ["dj desk", "dj booth", "decks", "mixer", "turntables", "controller", "music", "party"], "dj_desk", "Decks, mixer and laptop", electric=True, watts=120)


# --------------------------------------------------------------------------- crafts

def easels() -> None:
    it = Item("easel_standing", "Standing easel", (0.62, 0.7, 1.85), "deco")
    for sx in (-1, 1):
        slant(it, sx * 0.25, 0.3, 0.0, 0.0, 1.75, 0.04, 0.04, "wood")
    slant(it, 0, -0.3, -0.03, 0.0, 1.8, 0.04, 0.04, "wood")
    it.box(0, 0.12, 0.54, 0.03, 0.34, 0.03, "wood")  # cross bar low
    it.box(0, 0.06, 0.54, 0.03, 1.0, 0.03, "wood")
    it.box(0, 0.0, 0.05, 0.05, 1.05, 0.7, "wood")  # mast
    it.box(0, 0.12, 0.6, 0.06, 0.62, 0.02, "wood")  # shelf
    it.p("box", 0, 0.1, 0.52, 0.025, 0.66, 0.6, "white")  # canvas
    it.box(-0.1, 0.115, 0.18, 0.004, 1.0, 0.16, "#4a7fc4")
    it.box(0.08, 0.115, 0.2, 0.004, 0.85, 0.12, "#d6572c")
    it.box(0, 0.115, 0.4, 0.004, 0.72, 0.08, "#4a9a5a")
    it.box(0, 0.1, 0.06, 0.03, 1.24, 0.03, "wood")
    reg(it, ["hobby", "living", "kids", "study", "loft", "garden"], ["easel", "art", "painting", "canvas", "studio", "artist", "drawing"], "easel", "Standing, 185 cm")

    it = Item("easel_tabletop", "Tabletop easel", (0.42, 0.4, 0.55), "deco")
    for sx in (-1, 1):
        slant(it, sx * 0.17, 0.15, -0.0, 0.0, 0.5, 0.025, 0.025, "wood")
    slant(it, 0, -0.17, -0.02, 0.0, 0.5, 0.025, 0.025, "wood")
    it.box(0, 0.06, 0.36, 0.02, 0.06, 0.02, "wood")
    it.p("box", 0, 0.065, 0.3, 0.018, 0.12, 0.36, "white")
    it.box(0.03, 0.076, 0.1, 0.004, 0.3, 0.1, "#d6572c")
    reg(it, ["hobby", "kids", "study", "office", "living"], ["easel", "tabletop easel", "art", "painting", "canvas", "drawing", "desk"], "easel", "Tabletop", mount="surface")


def craft_table() -> None:
    it = Item("craft_table", "Craft table", (1.5, 0.75, 0.92), "table")
    it.box(0, 0, 1.5, 0.75, 0.84, 0.04, "wood", edges="faint")
    for sx in (-1, 1):
        for sz in (-1, 1):
            it.box(sx * 0.69, sz * 0.31, 0.06, 0.06, 0.0, 0.84, "white")
    it.box(0, 0, 1.38, 0.64, 0.14, 0.03, "white")  # lower shelf
    for i, c in enumerate(("#d6572c", "#4a7fc4", "#4a9a5a")):
        rbox(it, -0.45 + i * 0.45, 0.0, 0.4, 0.5, 0.17, 0.2, c, 0.15)
    it.box(0.0, 0.0, 0.64, 0.42, 0.88, 0.006, "#2f7a4a", edges="faint")  # cutting mat
    it.box(-0.5, 0.2, 0.2, 0.15, 0.88, 0.04, "white")
    cylv(it, 0.55, -0.2, 0.08, 0.88, 0.1, "#d6572c")
    cylv(it, 0.45, -0.22, 0.07, 0.88, 0.09, "#4a7fc4")
    for i in range(4):
        cylv(it, -0.62 + i * 0.07, -0.25, 0.05, 0.88, 0.05, ["#e8d84a", "#c1272d", "#2a5db0", "#4a9a5a"][i])
    reg(it, ["hobby", "study", "office", "kids", "playroom"], ["craft table", "crafting", "art table", "work table", "hobby", "scrapbooking", "storage", "cutting mat"], "craft_table", "150 × 75 cm, with storage", surface=True)


def sewing_table() -> None:
    it = Item("sewing_table", "Sewing table with machine", (1.2, 0.55, 1.1), "table")
    it.box(0, 0, 1.2, 0.55, 0.72, 0.03, "white", edges="faint")
    for sx in (-1, 1):
        for sz in (-1, 1):
            it.box(sx * 0.55, sz * 0.22, 0.04, 0.04, 0.0, 0.72, "wood")
    it.box(0.4, -0.05, 0.3, 0.4, 0.22, 0.3, "white", edges="faint")  # drawer unit
    it.box(0.4, 0.15, 0.26, 0.004, 0.3, 0.1, "wood")
    it.box(0.4, 0.152, 0.1, 0.01, 0.34, 0.012, CHROME)
    it.box(0.4, 0.15, 0.26, 0.004, 0.42, 0.1, "wood")
    it.box(0.4, 0.152, 0.1, 0.01, 0.46, 0.012, CHROME)
    # the machine
    rbox(it, -0.15, 0.0, 0.42, 0.18, 0.75, 0.06, "white", 0.3)
    rbox(it, -0.32, 0.0, 0.1, 0.12, 0.81, 0.22, "white", 0.3)  # pillar
    rbox(it, -0.15, 0.0, 0.42, 0.14, 1.0, 0.1, "white", 0.3)  # arm
    rbox(it, -0.01, 0.01, 0.16, 0.14, 0.8, 0.28, "white", 0.3)
    it.box(0.0, 0.0, 0.01, 0.01, 0.75, 0.3, "metal")
    cylz(it, -0.36, 0.1, 0.03, 0.09, 0.94, GREY)
    cylv(it, -0.15, 0.0, 0.03, 1.1, 0.02, "#c1272d")
    it.box(0.0, 0.07, 0.1, 0.01, 0.88, 0.1, "#2a2a2e")
    it.box(-0.15, 0.095, 0.2, 0.004, 1.05, 0.03, "#8fd0ff")
    cylv(it, -0.5, 0.0, 0.1, 0.75, 0.14, "#d6572c")  # thread tin
    cylv(it, -0.5, 0.0, 0.11, 0.89, 0.01, DARK)
    reg(it, ["hobby", "study", "office", "playroom", "utility"], ["sewing table", "sewing machine", "dressmaking", "craft", "tailor", "textile", "desk"], "sewing_table", "With machine and drawers", electric=True, watts=100)


def knitting() -> None:
    it = Item("knitting_basket", "Knitting basket", (0.42, 0.42, 0.45), "deco")
    lathe(it, 0, 0, 0.42, 0, 0.26, "#b08a55", [[0, 0], [0.7, 0], [1, 1], [0.92, 1], [0.64, 0.12], [0, 0.12]], edges="faint")
    for x, z, c in ((-0.07, 0.03, "#c1272d"), (0.08, -0.04, "#4a7fc4"), (0.0, 0.1, "#e8d84a")):
        sph(it, x, z, 0.13, 0.17, c)
    for s in (-1, 1):
        slant_x(it, 0.0, s * 0.04, s * 0.09, 0.18, 0.27, 0.012, 0.012, CHROME)
    reg(it, ["living", "bedroom", "hobby"], ["knitting", "wool", "yarn", "basket", "crochet", "craft", "needles", "sewing"], "knitting_basket", "Wool and needles", mount="surface")

    it = Item("knitting_chair_basket", "Knitting chair with basket", (1.36, 0.85, 1.0), "seating")
    for sx in (-1, 1):
        for sz in (-1, 1):
            it.box(-0.22 + sx * 0.28, sz * 0.28, 0.05, 0.05, 0.0, 0.2, "wood")
    rbox(it, -0.22, 0.0, 0.74, 0.7, 0.2, 0.22, "fabric", 0.2)  # seat
    slant(it, -0.22, -0.3, -0.38, 0.38, 0.6, 0.74, 0.18, "fabric")  # back
    for sx in (-1, 1):
        rbox(it, -0.22 + sx * 0.4, 0.0, 0.12, 0.7, 0.35, 0.28, "fabric", 0.3)  # arms
    rbox(it, -0.22, 0.0, 0.5, 0.45, 0.42, 0.1, "cushion", 0.3)
    lathe(it, 0.45, 0.0, 0.42, 0.0, 0.3, "#b08a55", [[0, 0], [0.7, 0], [1, 1], [0.92, 1], [0.64, 0.12], [0, 0.12]], edges="faint")
    for x, z, c in ((0.40, 0.03, "#c1272d"), (0.52, -0.04, "#4a7fc4"), (0.45, 0.1, "#e8d84a")):
        sph(it, x, z, 0.13, 0.2, c)
    for s in (-1, 1):
        slant_x(it, 0.0, 0.45 + s * 0.04, 0.45 + s * 0.09, 0.22, 0.3, 0.012, 0.012, CHROME)
    reg(it, ["living", "bedroom", "hobby", "study"], ["knitting chair", "armchair", "knitting", "basket", "wool", "reading chair", "craft", "chair"], "knitting_basket", "Armchair with wool basket")


# --------------------------------------------------------------------------- games

def pool_table(feet: int) -> None:
    L, Wd, Hh = (2.13, 1.19, 0.8) if feet == 7 else (2.46, 1.35, 0.82)
    it = Item(f"pool_table_{feet}ft", f"Pool table, {feet} ft", (L, Wd, Hh), "table")
    rail = 0.1
    top = Hh - 0.08
    for sx in (-1, 1):
        for sz in (-1, 1):
            it.box(sx * (L / 2 - 0.12), sz * (Wd / 2 - 0.12), 0.14, 0.14, 0.0, top, "#3a2418")
    rbox(it, 0, 0, L - 0.14, Wd - 0.14, top - 0.12, 0.12, "#4a2e1c", 0.1)  # apron
    cloth = Hh - 0.04  # the playing surface
    it.box(0, 0, L, Wd, top, 0.04, "#2a2a2e")  # slate bed
    it.box(0, 0, L - 2 * rail, Wd - 2 * rail, cloth, 0.003, BAIZE)
    for sz in (-1, 1):
        it.box(0, sz * (Wd / 2 - rail / 2), L, rail, top + 0.04, 0.04, "#5a381f", edges="faint")  # long rails
    for sx in (-1, 1):
        it.box(sx * (L / 2 - rail / 2), 0, rail, Wd - 2 * rail, top + 0.04, 0.04, "#5a381f", edges="faint")  # short rails
    for sx in (-1, 1):
        it.box(sx * (L / 2 - rail - 0.02), 0, 0.04, Wd - 2 * rail - 0.2, cloth, 0.03, "#175c34")  # cushions
    for sz in (-1, 1):
        it.box(0, sz * (Wd / 2 - rail - 0.02), L - 2 * rail - 0.3, 0.04, cloth, 0.03, "#175c34")
    for sx in (-1, 0, 1):
        for sz in (-1, 1):
            px = sx * (L / 2 - rail * 0.8) if sx else 0
            pz = sz * (Wd / 2 - rail * 0.8)
            cylv(it, px, pz, 0.11, cloth - 0.003, 0.012, BLACK)
    # balls: a cluster at the foot spot and the cue ball
    cols = ["#d8c020", "#2a5db0", "#c1272d", "#6a2a8a", "#d6702c", "#1f7a45", "#7a1f1f", "#1b1c1f"]
    r = 0.0286
    bx0 = L * 0.22
    k = 0
    for row in range(3):
        for j in range(row + 1):
            sph(it, bx0 + row * r * 1.75, (j - row / 2) * r * 2.02, r * 2, cloth + 0.003, cols[k % len(cols)])
            k += 1
    sph(it, -L * 0.22, 0.0, r * 2, cloth + 0.003, "white")
    reg(it, ["games", "hobby", "living", "garage", "cellar"], ["pool table", "pool", "billiards", "snooker", f"{feet}ft", f"{feet} foot", "pub", "games room", "cue sports"], "pool_table", f"{feet} ft, {round(L * 100)} × {round(Wd * 100)} cm", surface=False)


def pool_lamp() -> None:
    it = Item("pool_table_lamp", "Pool table light", (1.5, 0.32, 0.8), "lamp")
    # the three shades hang from one canopy bar, which hangs on two rods from a ceiling rail (#611: the middle shade
    # hung in the air)
    it.box(0, 0, 1.5, 0.06, 0.32, 0.05, "#2a2a2e")
    for sx in (-1, 1):
        cylv(it, sx * 0.55, 0, 0.012, 0.37, 0.39, "metal")
    it.box(0, 0, 1.2, 0.05, 0.76, 0.04, "#2a2a2e")
    for x in (-0.5, 0.0, 0.5):
        lathe(it, x, 0, 0.3, 0.1, 0.22, "#1f7a45", [[0.18, 0], [1, 0], [0.9, 0.2], [0.35, 1], [0.18, 1]], edges="faint")
        cylv(it, x, 0, 0.1, 0.1, 0.01, "white", glow=True)
    reg(it, ["games", "hobby", "living", "cellar"], ["pool table light", "snooker light", "billiard lamp", "pendant", "pub", "three shade", "lamp", "games room"], "pool_lamp", "Three shades, 150 cm", mount="ceiling", light="pendant")


def cue_rack() -> None:
    it = Item("cue_rack_wall", "Wall cue rack", (0.4, 0.12, 1.6), "storage")
    it.box(0, -0.05, 0.4, 0.02, 0.0, 1.6, "wood", edges="faint")
    it.box(0, 0.0, 0.34, 0.06, 0.4, 0.04, "wood")
    it.box(0, 0.0, 0.34, 0.06, 1.2, 0.04, "wood")
    for i in range(4):
        x = -0.12 + i * 0.08
        cylv(it, x, 0.01, 0.014, 0.0, 1.45, ["#d8b678", "#b07a42", "#d8b678", "#8a5a2e"][i])
        cylv(it, x, 0.01, 0.024, 0.0, 0.3, BLACK)
    sph(it, -0.1, 0.03, 0.0572, 0.44, "white")
    sph(it, 0.0, 0.03, 0.0572, 0.44, RED)
    sph(it, 0.1, 0.03, 0.0572, 0.44, "#d8c020")
    reg(it, ["games", "hobby", "living", "cellar"], ["cue rack", "pool cues", "snooker cues", "wall rack", "billiards", "games room", "storage"], "cue_rack", "Four cues", mount="wall", wall_y=0.0)


def table_football() -> None:
    it = Item("table_football", "Table football", (1.4, 0.75, 0.92), "table")
    for sx in (-1, 1):
        for sz in (-1, 1):
            it.box(sx * 0.62, sz * 0.27, 0.1, 0.1, 0.0, 0.8, "#2a2a2e")
    it.box(0, 0, 1.4, 0.64, 0.7, 0.14, "wood", edges="faint")  # cabinet
    it.box(0, 0, 1.3, 0.54, 0.84, 0.004, "#2f8a4a")  # pitch
    for sx in (-1, 1):
        it.box(sx * 0.655, 0.0, 0.07, 0.64, 0.84, 0.08, "#5a381f")
        it.box(sx * 0.61, 0.0, 0.03, 0.2, 0.844, 0.04, BLACK)  # goal
    for sz in (-1, 1):
        it.box(0, sz * 0.31, 1.34, 0.03, 0.84, 0.08, "#5a381f")
    rods = [(-0.54, 1, 0), (-0.38, 2, 1), (-0.22, 3, 0), (-0.06, 5, 1), (0.1, 5, 0), (0.26, 3, 1), (0.42, 2, 0), (0.55, 1, 1)]
    team = [BLUE, RED]
    for i, (x, n, side) in enumerate(rods):
        c = team[0 if i % 2 == 0 else 1]
        cylz(it, x, 0.0, 0.75, 0.016, 0.93, CHROME)
        sgn = 1 if i % 2 == 0 else -1
        cylz(it, x, sgn * 0.33, 0.1, 0.034, 0.915, RUBBER)
        spacing = 0.12 if n > 1 else 0
        for j in range(n):
            z = (j - (n - 1) / 2) * (0.5 / max(n, 1) if n > 1 else 0) if n > 1 else 0.0
            if n == 5:
                z = (j - 2) * 0.115
            elif n == 3:
                z = (j - 1) * 0.19
            elif n == 2:
                z = (j - 0.5) * 0.24
            it.box(x, z, 0.03, 0.025, 0.85, 0.09, c)
    sph(it, 0.0, 0.1, 0.034, 0.842, "white")
    reg(it, ["games", "hobby", "kids", "playroom", "living", "cellar"], ["table football", "foosball", "foosball table", "fussball", "babyfoot", "football table", "pub", "games room", "kicker", "arcade"], "table_football", "140 × 75 cm")


def table_tennis() -> None:
    L, Wd = 2.74, 1.525
    it = Item("table_tennis", "Table tennis table", (L, Wd, 0.92), "table")
    it.box(0, 0, L, Wd, 0.7, 0.06, "#1c3f8f", edges="faint")
    it.box(0, 0, L - 0.04, 0.006, 0.76, 0.002, "white")
    it.box(0, 0, L - 0.04, 0.01, 0.761, 0.002, "white")
    for sz in (-1, 1):
        it.box(0, sz * (Wd / 2 - 0.01), L - 0.02, 0.02, 0.761, 0.002, "white")
    for sx in (-1, 1):
        it.box(sx * (L / 2 - 0.01), 0, 0.02, Wd - 0.02, 0.761, 0.002, "white")
        for sz in (-1, 1):
            it.box(sx * 1.05, sz * 0.62, 0.05, 0.05, 0.0, 0.7, "#3a3d42")
        it.box(sx * 1.05, 0, 0.04, 1.24, 0.1, 0.04, "#3a3d42")
    it.box(0, 0, 0.03, 1.0, 0.64, 0.04, "#3a3d42")
    it.box(0, 0, 0.008, Wd, 0.78, 0.1525, "#2a2a2e", edges="faint")  # net
    for sz in (-1, 1):
        it.box(0, sz * (Wd / 2 - 0.015), 0.03, 0.03, 0.76, 0.16, "#2a2a2e")
    reg(it, ["games", "hobby", "garage", "playroom", "cellar"], ["table tennis", "ping pong", "pingpong", "ping pong table", "tennis table", "games room", "sport", "net", "family"], "table_tennis", "Full size, open", surface=False)

    it = Item("table_tennis_folded", "Table tennis table, folded", (Wd, 0.6, 1.7), "table")
    for sz in (-1, 1):
        it.box(0, sz * 0.05, Wd, 0.04, 0.2, 1.37, "#1c3f8f", edges="faint")
        it.box(0, sz * 0.05, Wd - 0.02, 0.043, 0.2, 0.02, "white")
    it.box(0, 0, Wd - 0.1, 0.12, 0.17, 0.06, "#3a3d42")
    for sx in (-1, 1):
        it.box(sx * 0.7, 0.0, 0.05, 0.5, 0.1, 0.9, "#3a3d42")
        it.box(sx * 0.7, 0.0, 0.05, 0.5, 0.0, 0.06, "#3a3d42")
        cylx(it, sx * 0.7, 0.2, 0.04, 0.1, 0.0, RUBBER)
        cylx(it, sx * 0.7, -0.2, 0.04, 0.1, 0.0, RUBBER)
    reg(it, ["games", "hobby", "garage", "playroom", "cellar"], ["table tennis", "ping pong", "pingpong", "folded", "storage", "games room", "castors", "sport"], "table_tennis", "Folded on castors")


def dart_discs(it: Item, x: float, yc: float, back: float, scale: float = 1.0) -> None:
    """The board face: stacked discs from a black number ring up to the bull, each a little proud of the last. Sizes
    are the tournament board's: 451 mm over the number ring, 340 mm over the double ring, 214 mm over the treble."""
    rings = [(0.451, 0.02, BLACK), (0.340, 0.024, "#1d7a46"), (0.322, 0.026, "#e9dcb4"), (0.214, 0.028, "#b8262d"), (0.195, 0.030, "#e9dcb4"), (0.032, 0.032, "#1d7a46"), (0.0127, 0.033, "#b8262d")]
    for dia, front, c in rings:
        cylz(it, x, (front + back) / 2, front - back, dia, yc - dia / 2, c)
    # the black segments (#611: a plain cream disc read as a target, not a dartboard): every other one of the 20,
    # the "20" at the top black, in both single beds, flush on their cream disc
    for k in range(0, 20, 2):
        a0, a1 = 81 + k * 18, 99 + k * 18
        outline(it, sector(0.0175, 0.0965, a0, a1, x, yc), "z", 0.0305, 0.001, BLACK)
        outline(it, sector(0.108, 0.16, a0, a1, x, yc), "z", 0.0265, 0.001, BLACK)


def dartboards() -> None:
    it = Item("dartboard", "Dartboard", (0.451, 0.06, 0.451), "deco")
    dart_discs(it, 0, 0.451 / 2, -0.02)
    reg(it, ["games", "hobby", "kids", "garage", "cellar", "living"], ["dartboard", "darts", "dart board", "pub", "bristle", "games room", "bull 1.73 m", "oche"], "dartboard", "Bristle board, bull 1.73 m", mount="wall", wall_y=1.73 - 0.451 / 2)

    it = Item("dartboard_cabinet", "Dartboard cabinet", (1.04, 0.1, 0.62), "deco")
    it.box(0, -0.03, 0.52, 0.04, 0.0, 0.62, "wood", edges="faint")
    dart_discs(it, 0, 0.31, -0.01)
    for sx in (-1, 1):
        it.box(sx * 0.39, -0.035, 0.26, 0.03, 0.0, 0.62, "wood", edges="faint")
        it.box(sx * 0.39, -0.019, 0.2, 0.006, 0.05, 0.52, "#233226")
        for i in range(3):
            it.box(sx * 0.39, -0.015, 0.14, 0.004, 0.14 + i * 0.12, 0.012, "white")
    reg(it, ["games", "hobby", "kids", "garage", "cellar", "living"], ["dartboard", "darts", "cabinet", "scoreboard", "chalkboard", "pub", "games room", "open doors"], "dartboard", "In cabinet, doors open", mount="wall", wall_y=1.73 - 0.31)


def card_chess_tables() -> None:
    it = Item("card_table_baize", "Card table", (0.9, 0.9, 0.76), "table")
    it.box(0, 0, 0.9, 0.9, 0.7, 0.06, "#4a2e1c", edges="faint")
    it.box(0, 0, 0.8, 0.8, 0.758, 0.003, BAIZE)
    for sx in (-1, 1):
        for sz in (-1, 1):
            it.box(sx * 0.4, sz * 0.4, 0.06, 0.06, 0.0, 0.7, "#4a2e1c")
            cylv(it, sx * 0.33, sz * 0.33, 0.07, 0.756, 0.004, "#175c34")
    it.box(0.0, 0.1, 0.07, 0.1, 0.761, 0.006, "white")
    it.box(0.02, 0.1, 0.07, 0.1, 0.767, 0.003, RED)
    for i, c in enumerate((RED, BLUE, BLACK, "white")):
        cylv(it, -0.2, -0.1 + i * 0.05, 0.04, 0.761, 0.012 + 0.003 * i, c)
    reg(it, ["games", "hobby", "living", "dining"], ["card table", "poker table", "bridge", "baize", "games table", "cards", "folding", "chips"], "card_table", "Square, green baize")

    it = Item("chess_table", "Chess table", (0.6, 0.6, 0.76), "table")
    it.box(0, 0, 0.6, 0.6, 0.7, 0.05, "#4a2e1c", edges="faint")
    it.box(0, 0, 0.48, 0.48, 0.75, 0.004, "#e8d3a2")
    sq = 0.06
    for r in range(8):
        for c in range(8):
            if (r + c) % 2:
                it.box(-0.21 + c * sq, -0.21 + r * sq, sq, sq, 0.754, 0.002, "#7a4a28")
    for sx in (-1, 1):
        for sz in (-1, 1):
            it.box(sx * 0.27, sz * 0.27, 0.05, 0.05, 0.0, 0.7, "#4a2e1c")
    for i, (x, z, hgt, c) in enumerate(((-0.15, -0.21, 0.07, "#1b1c1f"), (0.09, -0.21, 0.05, "#1b1c1f"), (-0.03, -0.15, 0.04, "#1b1c1f"), (0.15, 0.21, 0.07, "#f4f0e6"), (-0.09, 0.21, 0.05, "#f4f0e6"), (0.03, 0.15, 0.04, "#f4f0e6"))):
        cylv(it, x, z, 0.035, 0.756, hgt * 0.6, c)
        sph(it, x, z, 0.03, 0.756 + hgt * 0.6, c)
    reg(it, ["games", "hobby", "living", "study"], ["chess table", "chess", "draughts", "checkers", "board game", "games table", "chessboard", "inlaid"], "chess_table", "Inlaid board, six pieces")


def model_railway() -> None:
    it = Item("model_railway_table", "Model railway table", (2.44, 1.22, 1.15), "table")
    top = 0.9
    for sx in (-1, 1):
        for sz in (-1, 1):
            it.box(sx * 1.15, sz * 0.55, 0.07, 0.07, 0.0, top, "wood")
    for sz in (-1, 1):
        it.box(0, sz * 0.55, 2.3, 0.05, 0.4, 0.05, "wood")
    it.box(0, 0, 2.44, 1.22, top, 0.04, "wood", edges="faint")
    it.box(0, 0, 2.4, 1.18, top + 0.04, 0.012, "#5b9a4a")  # grass
    it.p("lathe", 0, 0.0, 1.9, 0.9, top + 0.052, 0.012, "#3a3a3d", profile=[[1, 0], [1, 1], [0.93, 1], [0.93, 0]])
    it.p("lathe", 0, 0.0, 1.88, 0.88, top + 0.064, 0.006, "metal", profile=[[0.995, 0], [0.995, 1], [0.985, 1], [0.985, 0]])
    it.p("lathe", 0, 0.0, 1.56, 0.74, top + 0.064, 0.006, "metal", profile=[[0.995, 0], [0.995, 1], [0.985, 1], [0.985, 0]])
    # hills and a tunnel at the back
    it.p("loft", -0.55, -0.4, 0.9, 0.35, top + 0.05, 0.22, "#4a8a3a", tx=-0.55, tz=-0.4, tw=0.5, td=0.2)
    it.p("loft", 0.7, -0.38, 0.8, 0.4, top + 0.05, 0.2, "#6a8a4a", tx=0.7, tz=-0.38, tw=0.4, td=0.15)
    it.box(0.0, -0.34, 0.5, 0.2, top + 0.05, 0.12, "#8a7a64")
    it.box(0.0, -0.215, 0.22, 0.02, top + 0.052, 0.09, "#1d1d20")
    # station and houses
    it.box(-0.7, 0.28, 0.4, 0.12, top + 0.05, 0.1, "#c9a05a")
    it.p("loft", -0.7, 0.28, 0.42, 0.14, top + 0.15, 0.05, "#8c3a26", tx=-0.7, tz=0.28, tw=0.42, td=0.06)
    for i, x in enumerate((0.35, 0.5, 0.65, 0.8)):
        it.box(x, 0.3, 0.1, 0.1, top + 0.05, 0.07, ["#d9c9a0", "#c98a6a", "#d9c9a0", "#a9b5a0"][i])
        it.p("loft", x, 0.3, 0.11, 0.11, top + 0.12, 0.04, "#8c3a26", tx=x, tz=0.3, tw=0.11, td=0.03)
    # the train
    for i, x in enumerate((-0.2, -0.05, 0.1, 0.25)):
        it.box(x, 0.37, 0.14 if i else 0.16, 0.035, top + 0.066, 0.035 if i else 0.04, ["#1b1c1f", "#c1272d", "#c1272d", "#c1272d"][i])
    cylv(it, -0.2, 0.37, 0.025, top + 0.106, 0.03, "#1b1c1f")
    sph(it, -1.0, -0.4, 0.22, top + 0.05, "#2f7a3a", dh=0.3)
    sph(it, 1.0, -0.35, 0.2, top + 0.05, "#2f7a3a", dh=0.28)
    sph(it, 0.9, 0.38, 0.16, top + 0.05, "#3f8a3a", dh=0.22)
    reg(it, ["hobby", "games", "loft", "garage", "kids", "playroom"], ["model railway", "model train", "train set", "oo gauge", "layout", "baseboard", "hobby", "railway table"], "model_railway", "8 × 4 ft layout, oval track", electric=True, watts=30)


# --------------------------------------------------------------------------- aquariums and nature

def aquarium(item_id: str, name: str, L: float, D: float, tank_h: float, stand_h: float, variant: str, small: bool = False) -> None:
    H = stand_h + tank_h + 0.08
    it = Item(item_id, name, (L, D, H), "household")
    wall = 0.012
    if stand_h > 0:
        it.box(0, 0, L, D, 0.0, stand_h, "#4a3a2c", edges="faint")
        it.box(0, D / 2 - 0.01, L * 0.46, 0.012, 0.06, stand_h - 0.12, "#3a2e22")
    y0 = stand_h
    it.box(0, 0, L, D, y0, 0.02, "#1b1c1f")
    it.box(0, 0, L - 0.02, D - 0.02, y0 + 0.02, 0.025, "#d8c79a")  # sand
    tank_top = y0 + tank_h
    # glass: four thin panes
    it.box(0, D / 2 - wall / 2, L, wall, y0 + 0.02, tank_h - 0.02, "glass", edges="glow")
    it.box(0, -D / 2 + wall / 2, L, wall, y0 + 0.02, tank_h - 0.02, "glass")
    for sx in (-1, 1):
        it.box(sx * (L / 2 - wall / 2), 0, wall, D, y0 + 0.02, tank_h - 0.02, "glass")
    # the water, filled by the water level
    it.box(0, 0, L - 0.03, D - 0.03, y0 + 0.045, tank_h - 0.1, "glass", bind={"slot": "water", "kind": "level"})
    # rock, plants
    sph(it, -L * 0.28, -D * 0.1, min(0.3, L * 0.22), y0 + 0.04, "#6a6d72", dh=min(0.25, tank_h * 0.45))
    sph(it, L * 0.22, D * 0.05, min(0.22, L * 0.16), y0 + 0.04, "#7a7d82", dh=min(0.18, tank_h * 0.35))
    for i, x in enumerate((-L * 0.4, L * 0.35, L * 0.05)):
        it.p("loft", x, -D * 0.25, 0.05, 0.03, y0 + 0.045, tank_h * 0.5, "plant", tx=x + 0.02 * (-1) ** i, tz=-D * 0.25, tw=0.1, td=0.03)
        it.p("loft", x + 0.05, -D * 0.2, 0.04, 0.03, y0 + 0.045, tank_h * 0.38, "#3f9a4a", tx=x + 0.02, tz=-D * 0.2, tw=0.08, td=0.03)
    # fish
    for i, (fx, fy, fz, c) in enumerate(((0.1, 0.55, 0.05, "#e8702a"), (-0.15, 0.62, -0.05, "#e8d84a"), (0.3, 0.45, 0.0, "#e8702a"))):
        if small and i > 1:
            continue
        it.p("loft", fx * L, fz * D, 0.07, 0.015, y0 + fy * tank_h, 0.035, c, tx=fx * L + 0.01, tz=fz * D, tw=0.03, td=0.015)
        it.box(fx * L - 0.05, fz * D, 0.025, 0.006, y0 + fy * tank_h, 0.03, c)
    # pump rotor (turns while the pump runs)
    px = L / 2 - 0.08
    it.box(px, -D / 2 + 0.06, 0.07, 0.014, y0 + tank_h * 0.5, 0.012, "#2a2a2e", bind={"slot": "pump", "kind": "spin", "axis": "y"})
    it.box(px, -D / 2 + 0.06, 0.014, 0.07, y0 + tank_h * 0.5, 0.012, "#2a2a2e", bind={"slot": "pump", "kind": "spin", "axis": "y"})
    cylv(it, px, -D / 2 + 0.06, 0.05, y0 + tank_h * 0.5 - 0.06, 0.06, "#1b1c1f")
    # hood with the light bar
    it.box(0, 0, L, D, tank_top, 0.04, "white", edges="faint")
    it.box(0, 0.0, L - 0.08, D * 0.35, tank_top - 0.012, 0.012, "white", glow=True)
    reg(
        it,
        ["living", "hobby", "kids", "office", "bedroom"],
        ["aquarium", "fish tank", "tank", "fish", "pump", "led light", "tropical", "freshwater"],
        "aquarium",
        variant,
        electric=True,
        watts=60 if not small else 20,
        light="strip",
        mount="surface" if stand_h == 0 else "floor",
        slots=[
            {"id": "pump", "kind": "power", "name": {"en": "Pump"}},
            {"id": "water", "kind": "level", "name": {"en": "Water level"}},
        ],
    )


def terrarium() -> None:
    it = Item("terrarium_90", "Terrarium", (0.9, 0.45, 0.6), "household")
    it.box(0, 0, 0.9, 0.45, 0.0, 0.05, "#1b1c1f")
    it.box(0, 0, 0.88, 0.43, 0.05, 0.04, "#8a6a44")  # substrate
    for sx in (-1, 1):
        it.box(sx * 0.443, 0, 0.012, 0.45, 0.05, 0.55, "glass", edges="glow")
    it.box(0, -0.219, 0.9, 0.012, 0.05, 0.55, "#1b1c1f")
    it.box(0, 0.219, 0.88, 0.012, 0.05, 0.5, "glass", edges="glow")
    it.box(0, 0, 0.9, 0.45, 0.55, 0.05, "#1b1c1f")
    sph(it, -0.25, -0.05, 0.22, 0.08, "#6a6d72", dh=0.14)
    sph(it, 0.28, 0.0, 0.16, 0.08, "#7a7d82", dh=0.1)
    slant_x(it, -0.05, -0.3, 0.1, 0.1, 0.3, 0.05, 0.05, "#5a3a20")
    it.box(0.12, -0.05, 0.3, 0.05, 0.38, 0.04, "#5a3a20")
    lathe(it, 0.3, -0.12, 0.2, 0.09, 0.3, "plant", [[0, 0], [0.3, 0.05], [0.9, 0.5], [0.5, 1], [0, 1]])
    lathe(it, -0.05, -0.15, 0.16, 0.09, 0.22, "#3f9a4a", [[0, 0], [0.3, 0.05], [1, 0.5], [0.4, 1], [0, 1]])
    cylv(it, -0.2, -0.05, 0.13, 0.52, 0.03, "#2a2a2e")
    cylv(it, -0.2, -0.05, 0.06, 0.5, 0.02, "#ffd9a0", glow=True)
    reg(it, ["living", "hobby", "kids", "office", "bedroom"], ["terrarium", "vivarium", "reptile", "gecko", "plants", "heat lamp", "glass", "habitat"], "terrarium", "90 × 45 × 60 cm, heat lamp", electric=True, watts=75, mount="surface", light="spot")


def telescopes() -> None:
    it = Item("telescope_refractor", "Telescope on tripod", (0.7, 0.75, 1.45), "deco")
    for ang in (270, 30, 150):
        a = math.radians(ang)
        x, z = 0.34 * math.cos(a), 0.34 * math.sin(a)
        it.p("loft", x, z, 0.035, 0.035, 0.0, 0.9, "#3a3d42", tx=x * 0.1, tz=z * 0.1, tw=0.035, td=0.035)
    it.box(0, 0, 0.1, 0.1, 0.9, 0.06, "#2a2a2e")  # tripod head
    it.box(0, 0, 0.05, 0.05, 0.96, 0.05, "#2a2a2e")  # mount
    # the tube tilted up 30 degrees, with its dew shield, focuser and eyepiece at the back and a finder on top (#611:
    # a sheared slab read as a board, not a telescope)
    a = math.radians(30)
    tube(it, 0, 0.0, 1.05, 0.8, 0.085, 30, "white")
    tube(it, 0, 0.34 * math.cos(a), 1.05 + 0.34 * math.sin(a), 0.16, 0.1, 30, "#2a2a2e")
    tube(it, 0, -0.43 * math.cos(a), 1.05 - 0.43 * math.sin(a), 0.08, 0.045, 30, "#2a2a2e")
    it.box(0, -0.47 * math.cos(a), 0.03, 0.03, 1.05 - 0.47 * math.sin(a) - 0.06, 0.08, "#2a2a2e")  # star diagonal and eyepiece
    tube(it, 0, -0.05 * math.cos(a) - 0.055 * math.sin(a), 1.05 - 0.05 * math.sin(a) + 0.055 * math.cos(a), 0.22, 0.025, 30, "#2a2a2e")  # finder
    reg(it, ["hobby", "living", "garden", "kids", "loft", "study"], ["telescope", "refractor", "astronomy", "stargazing", "tripod", "space", "stars"], "telescope", "Refractor on tripod")

    it = Item("telescope_dobsonian", "Dobsonian telescope", (0.6, 0.6, 1.15), "deco")
    it.box(0, 0, 0.55, 0.55, 0.0, 0.05, "#2a2a2e")
    # the rocker box with side boards up to the altitude bearings, and the tube tilted up 60 degrees on them (#611: an
    # upright box read as a bin, not a telescope)
    for sx in (-1, 1):
        it.box(sx * 0.24, 0, 0.04, 0.5, 0.05, 0.5, "#2a2a2e")
    it.box(0, -0.23, 0.5, 0.04, 0.05, 0.3, "#2a2a2e")
    a = math.radians(60)
    tube(it, 0, 0.0, 0.55, 1.0, 0.25, 60, "#e8e8ea")
    cylx(it, 0, 0, 0.48, 0.09, 0.505, CHROME)  # altitude bearings
    tube(it, 0, 0.42 * math.cos(a), 0.55 + 0.42 * math.sin(a), 0.08, 0.27, 60, "#2a2a2e")  # top ring
    it.box(0.15, 0.36 * math.cos(a), 0.06, 0.05, 0.55 + 0.36 * math.sin(a) - 0.03, 0.06, "#2a2a2e")  # focuser
    reg(it, ["hobby", "garden", "loft", "living", "study"], ["telescope", "dobsonian", "reflector", "astronomy", "stargazing", "space", "stars"], "telescope", "Dobsonian, rocker box")


# --------------------------------------------------------------------------- build


def build() -> None:
    half_rack(True)
    half_rack(False)
    cable_tower()
    plate_tree()
    kettlebell_rack()
    dumbbell_tower()
    dumbbell_rack_2tier()
    punching_bags()
    wall_bars()
    gym_mirror()
    yoga_mat_block()
    exercise_balls()
    walking_pad()
    cross_trainer()
    smart_mirror()
    sauna("sauna_cabin_120", "Sauna cabin", 1.2, 1.2, "cabin")
    sauna("sauna_panorama", "Panorama sauna", 1.8, 1.2, "panorama")
    sauna("infrared_cabin", "Infrared cabin", 1.2, 1.0, "infrared")
    massage_chair()
    guitar_stands()
    amps()
    pianos()
    music_stand()
    acoustic_pianos()
    drum_kits()
    dj_desk()
    easels()
    craft_table()
    sewing_table()
    knitting()
    pool_table(7)
    pool_table(8)
    pool_lamp()
    cue_rack()
    table_football()
    table_tennis()
    dartboards()
    card_chess_tables()
    model_railway()
    aquarium("aquarium_120", "Aquarium 120 cm", 1.2, 0.5, 0.55, 0.75, "120 cm tank on cabinet")
    aquarium("aquarium_60", "Aquarium 60 cm", 0.6, 0.32, 0.4, 0.72, "60 cm tank on cabinet", small=True)
    aquarium("aquarium_nano_30", "Nano aquarium", 0.3, 0.25, 0.3, 0.0, "30 cm desktop tank", small=True)
    terrarium()
    telescopes()
    gen_gym.build(sys.modules[__name__])


def main() -> None:
    build()
    write_pack(
        PACK,
        "Hobby & fitness",
        "Fitness kit, saunas, music, crafts, games and hobby items in true UK sizes, modelled for Home 3D from simple shapes. Saunas and the infrared cabin take a light, a heater and a door contact; aquariums a light, a pump and a water level; the cross trainer, smart mirror and DJ laptop show a media player. Ships with the app and works offline.",
        ITEMS,
        release=3,
        release_note="44 new gym, boxing and climbing items: punch bags, a boxing ring, treadmill, bikes, rowers, benches, racks and a climbing wall. Amps, drums, exercise balls, pool and card tables take your colours.",
    )


if __name__ == "__main__":
    main()
