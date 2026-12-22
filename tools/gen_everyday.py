"""Add the everyday things that only packs leaving Home 3D had (#739): one own design each, in a pack that stays.

    python tools/gen_everyday.py

Our own designs, brand-free, at true UK sizes. Only the files of these items are written; every other item of the packs
stays as it is (`add_items`):

* `amluto.living`: a round pedestal dining table and an upright piano.
* `amluto.decor`: a roller blind.
* `amluto.household`: a wall shelf, a shoe rack and an aquarium on its cabinet (its light links to a light or switch).
* `amluto.outdoor`: a flower pot, a shrub, a length of hedge and a sandpit.
"""

from __future__ import annotations

import math
import random

from gen_living26 import BAD, L, meta, rect_symbol
from pack_builder import add_items

PACKS: dict[str, list[L]] = {}


def add(pack: str, it: L) -> None:
    PACKS.setdefault(pack, []).append(it)


def circle_symbol(it: L, circles) -> None:
    """Plan symbol from (x, z, diameter) circles in metres."""
    short = min(it.W, it.D)
    it.symbol = [{"shape": "circle", "x": round(x / it.W, 4), "z": round(z / it.D, 4), "r": round(d / 2 / short, 4)} for x, z, d in circles]


# ------------------------------------------------------------------------------------------------------------ living

def round_dining_table() -> None:
    D, H = 1.1, 0.75
    it = L("dining_table_round_110", "Round dining table", (D, D, H), "table")
    # a 35 mm top with a bevel under its rim, a turned column and four feet
    # plates with 24 corners (the most a flat outline takes): a cylinder has only 12 sides
    ring = [[round(0.5 * math.cos(math.tau * i / 24), 4), round(0.5 * math.sin(math.tau * i / 24), 4)] for i in range(24)]
    it.p("poly", 0, 0, D, D, H - 0.028, 0.028, "wood", axis="y", pts=ring, fix="h", edges="faint")
    it.p("poly", 0, 0, D - 0.05, D - 0.05, H - 0.038, 0.01, "wood", axis="y", pts=ring, fix="h")  # the eased lower edge
    it.lathe(0, 0, 0.56, 0.56, H - 0.09, 0.052, "wood", [[0.3, 0], [0.92, 0.55], [1, 1], [0, 1]], fix="wdh")
    it.lathe(0, 0, 0.19, 0.19, 0.075, H - 0.165, "wood",
             [[0.78, 0], [0.8, 0.07], [0.52, 0.14], [0.86, 0.34], [0.88, 0.44], [0.46, 0.68], [0.45, 0.9], [0.72, 1]], fix="wd")
    for sx, sz in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        along_x = sx != 0
        axis = "z" if along_x else "x"
        # a curved foot, seen from the side: high at the column, down to a pad
        side = [(0.04, 0.17), (0.1, 0.13), (0.2, 0.08), (0.34, 0.05), (0.39, 0.035), (0.39, 0.012), (0.31, 0.012), (0.21, 0.03), (0.11, 0.055), (0.04, 0.06)]
        s = sx + sz
        pts = [(s * a, y) for a, y in side]
        if s < 0:
            pts.reverse()
        it.poly(pts, 0, 0.065, "wood", axis=axis)
        it.post(sx * 0.355, sz * 0.355, 0.055, 0, 0.012, "dark", fix="wdh")
    it.post(0, 0, 0.2, 0.055, 0.085, "wood", fix="wdh")
    circle_symbol(it, [(0, 0, D), (0, 0, 0.2)])
    meta(it, ["dining", "kitchen", "conservatory", "living"],
         ["round dining table", "dining table", "kitchen table", "round table", "pedestal table", "4 seater", "table"],
         surface=True, colors={"wood": "#b5834f"}, role_names={"wood": "wood"})
    add("amluto.living", it)


def upright_piano() -> None:
    W, D, H = 1.5, 0.62, 1.2
    it = L("piano_upright", "Upright piano", (W, D, H), "media")
    b = -D / 2
    back = b + 0.34  # the front of the upright case
    keys_front = D / 2 - 0.02
    wood, dark = "wood", "#17171a"
    # the case: back, two sides, lid with a lip, upper front panel with two fields, lower front panel
    it.bx(-0.72, 0.72, 0.05, H - 0.035, b, back - 0.03, wood)
    for s in (-1, 1):
        it.bx(s * 0.75 - 0.045 if s > 0 else -0.75, 0.75 if s > 0 else -0.75 + 0.045, 0, H - 0.035, b, back, wood, edges="faint")
    it.bx(-W / 2, W / 2, H - 0.035, H, b, back + 0.03, wood, edges="faint")
    it.bx(-0.705, 0.705, 0.8, H - 0.035, back - 0.03, back - 0.01, wood)
    for s in (-1, 1):
        it.bx(s * 0.36 - 0.31, s * 0.36 + 0.31, 0.86, H - 0.085, back - 0.012, back - 0.004, wood, edges="faint")
    it.bx(-0.705, 0.705, 0.12, 0.62, back - 0.03, back - 0.01, wood, edges="faint")
    it.bx(-0.705, 0.705, 0, 0.12, b + 0.02, back - 0.005, wood)
    # the music desk with an open score
    it.bx(-0.33, 0.33, 0.855, 0.875, back - 0.01, back + 0.035, wood)
    for s in (-1, 1):
        it.p("loft", s * 0.125, back + 0.012, 0.235, 0.006, 0.875, 0.17, "#f6f2e6", tz=back - 0.008, td=0.006)
    # the key bed, the cheeks at its ends and the fall board behind the keys
    it.bx(-0.705, 0.705, 0.62, 0.69, back - 0.02, keys_front, wood, edges="faint")
    for s in (-1, 1):
        it.rb(s * 0.6825 - 0.0475, s * 0.6825 + 0.0475, 0.62, 0.755, back - 0.02, D / 2, wood, 0.18)
        it.rb(s * 0.685 - 0.04, s * 0.685 + 0.04, 0, 0.06, b + 0.1, D / 2 - 0.02, wood, 0.2)  # the toe blocks
        it.lathe(s * 0.685, D / 2 - 0.085, 0.075, 0.075, 0.06, 0.56, wood,
                 [[0.55, 0], [0.75, 0.08], [0.45, 0.16], [0.72, 0.6], [0.95, 0.9], [0.95, 1]])
    it.bx(-0.635, 0.635, 0.69, 0.8, back - 0.012, back + 0.022, wood)
    # 52 white keys as one bed with 36 black keys in their real pattern
    span, key = 1.222, 1.222 / 52
    it.bx(-span / 2 - 0.012, span / 2 + 0.012, 0.69, 0.715, back + 0.022, keys_front - 0.004, "#f4f1e8")
    for i in range(51):
        # from the low A: black keys follow A, C, D, F and G
        if i % 7 in (0, 2, 3, 5, 6):
            x = -span / 2 + (i + 1) * key
            it.bx(x - 0.0065, x + 0.0065, 0.715, 0.727, back + 0.022, back + 0.115, dark)
    # three brass pedals
    for x in (-0.085, 0, 0.085):
        it.rb(x - 0.017, x + 0.017, 0.055, 0.072, back - 0.02, back + 0.07, "#c3a04a", 0.4)
    rect_symbol(it, [(-W / 2, W / 2, b, back, True), (-W / 2, W / 2, back, D / 2, False), (-span / 2, span / 2, back + 0.05, keys_front, False)])
    meta(it, ["living", "hobby", "dining", "office"], ["piano", "upright piano", "acoustic piano", "music", "keys", "instrument"],
         colors={"wood": "#6e4128"}, role_names={"wood": "wood"})
    add("amluto.living", it)


# ------------------------------------------------------------------------------------------------------------- decor

def roller_blind() -> None:
    W, D, H = 1.2, 0.09, 1.35
    it = L("roller_blind_120", "Roller blind", (W, D, H), "deco")
    b = -D / 2
    cloth, white = "fabric", "white"
    zc = b + 0.04  # the middle of the roll
    for s in (-1, 1):
        it.rb(s * 0.585 - 0.015, s * 0.585 + 0.015, H - 0.085, H, b, b + 0.075, white, 0.25, fix="wdh")
    it.cylx(0, zc, 1.14, 0.056, H - 0.056, cloth, fix="dh")
    it.rb(-0.572, 0.572, H - 0.052, H - 0.004, b + 0.004, b + 0.08, white, 0.35, fix="dh", edges="faint")  # the cassette
    # the cloth hangs from the front of the roll, with the pole pocket and bottom bar
    it.bx(-0.565, 0.565, 0.045, H - 0.05, zc + 0.027, zc + 0.032, cloth)
    it.bx(-0.565, 0.565, 0.12, 0.128, zc + 0.031, zc + 0.035, cloth, edges="faint")
    it.rb(-0.572, 0.572, 0.015, 0.047, zc + 0.018, zc + 0.042, white, 0.45, fix="dh")
    it.post(0, zc + 0.04, 0.008, 0, 0.02, "metal", fix="wdh")
    # the side chain with its weight
    for dz in (-0.008, 0.012):
        it.post(0.584, zc + dz + 0.02, 0.004, 0.36, H - 0.05, "#d4d6d8", fix="wd")
    it.rb(0.576, 0.592, 0.33, 0.37, zc + 0.008, zc + 0.038, white, 0.45, fix="wdh")
    rect_symbol(it, [(-W / 2, W / 2, b, b + 0.075, True)])
    meta(it, ["living", "kitchen", "bedroom", "bath", "office", "dining", "nursery"],
         ["roller blind", "blind", "window blind", "blackout blind", "shade", "window"],
         mount="wall", wall_y=0.95, colors={"fabric": "#b9a78d"}, role_names={"fabric": "fabric", "white": "frame"})
    add("amluto.decor", it)


# --------------------------------------------------------------------------------------------------------- household

def wall_shelf() -> None:
    W, D, H = 0.8, 0.22, 0.42
    it = L("wall_shelf_80", "Wall shelf", (W, D, H), "storage")
    b = -D / 2
    top = 0.17  # of the board
    black = "#26282b"
    it.rb(-W / 2, W / 2, top - 0.032, top, b, D / 2, "wood", 0.12, edges="faint")
    for x in (-0.28, 0.28):
        it.bx(x - 0.012, x + 0.012, 0, top - 0.032, b, b + 0.008, black)
        it.bx(x - 0.012, x + 0.012, top - 0.04, top - 0.032, b + 0.008, D / 2 - 0.025, black)
        it.poly([(b + 0.008, 0.008), (b + 0.008, 0.028), (D / 2 - 0.05, top - 0.04), (D / 2 - 0.03, top - 0.04)], x, 0.016, black, axis="x")
    # a row of books, the last one leaning
    x = -0.37
    for w, h, col in ((0.032, 0.21, "#8c3b32"), (0.026, 0.185, "#e4dccb"), (0.038, 0.225, "#2f4a63"), (0.022, 0.2, "#c99a3c"), (0.03, 0.19, "#4d6b4a")):
        it.bx(x, x + w, top, top + h, b + 0.03, b + 0.17, col)
        it.bx(x + 0.003, x + w - 0.003, top + h - 0.05, top + h - 0.035, b + 0.17, b + 0.172, "#f0e6c8")
        x += w + 0.002
    it.poly([(x + 0.035, top), (x + 0.063, top), (x + 0.026, top + 0.17), (x, top + 0.163)], b + 0.1, 0.13, "#7a5a78")
    # a vase and a small plant
    it.lathe(0.08, b + 0.11, 0.09, 0.09, top, 0.19, "#e9e4da", [[0.6, 0], [1, 0.3], [0.85, 0.55], [0.35, 0.82], [0.45, 1], [0, 0.95]])
    it.lathe(0.29, b + 0.11, 0.12, 0.12, top, 0.1, "pot", [[0, 0], [0.7, 0], [1, 1], [0.86, 1], [0, 0.82]])
    for dx, dz, y, d in ((0, 0, 0.11, 0.11), (-0.045, 0.02, 0.085, 0.07), (0.05, 0.015, 0.09, 0.07), (0.01, -0.02, 0.15, 0.07)):
        it.p("sphere", 0.29 + dx, b + 0.11 + dz, d, d, top + y - 0.03, d * 0.85, "#4f8a3c" if dx else "#5f9a44", finish="plant")
    for dy, dx in ((0.075, 0.062), (0.035, 0.07)):
        it.p("sphere", 0.29 + dx, b + 0.165, 0.032, 0.026, top + dy, 0.03, "#5f9a44", finish="plant")
    rect_symbol(it, [(-W / 2, W / 2, b, D / 2, False), (-0.29, -0.27, b, D / 2 - 0.03, True), (0.27, 0.29, b, D / 2 - 0.03, True)])
    meta(it, ["living", "bedroom", "office", "kitchen", "hall", "kids", "dining"],
         ["wall shelf", "shelf", "floating shelf", "shelving", "bracket shelf", "books"],
         mount="wall", wall_y=1.25, colors={"wood": "#c0915c", "pot": "#b9633f"}, role_names={"wood": "wood", "pot": "pot"})
    add("amluto.household", it)


def shoe(it: L, x: float, y: float, z: float, col: str, sole: str, boot: bool = False) -> None:
    """One shoe on a tier, heel at the back, toe to the front."""
    it.rb(x - 0.05, x + 0.05, y, y + 0.022, z - 0.13, z + 0.13, sole, 0.45)
    it.rb(x - 0.045, x + 0.045, y + 0.018, y + 0.06, z - 0.03, z + 0.127, col, 0.5)
    it.rb(x - 0.047, x + 0.047, y + 0.018, y + (0.14 if boot else 0.092), z - 0.128, z - 0.005, col, 0.42)
    it.rb(x - 0.03, x + 0.03, y + (0.128 if boot else 0.082), y + (0.142 if boot else 0.094), z - 0.105, z - 0.03, "#161617", 0.45)


def shoe_rack() -> None:
    W, D, H = 0.8, 0.32, 0.58
    it = L("shoe_rack_80", "Shoe rack", (W, D, H), "storage")
    b = -D / 2
    wood = "wood"
    for s in (-1, 1):
        x = s * 0.385
        for z in (b + 0.018, D / 2 - 0.018):
            it.rb(x - 0.015, x + 0.015, 0, 0.5, z - 0.018, z + 0.018, wood, 0.3, fix="wd")
    tiers = (0.06, 0.27, 0.48)
    for y in tiers:
        for s in (-1, 1):
            it.bx(s * 0.385 - 0.012, s * 0.385 + 0.012, y - 0.035, y, b + 0.036, D / 2 - 0.036, wood, fix="w")
        for z in (-0.095, 0.0, 0.095):
            it.bx(-0.37, 0.37, y - 0.014, y, z - 0.03, z + 0.03, wood, fix="h")
    pairs = ((0.06, -0.27, "#2c3e57", "#efece4", False), (0.06, -0.02, "#5a3a26", "#33241a", True), (0.06, 0.24, "#33363b", "#1b1c1f", True),
             (0.27, -0.22, "#dfe0e2", "#c9c4b8", False), (0.27, 0.08, "#a5372f", "#efece4", False))
    for y, x, col, sole, boot in pairs:
        for dx in (-0.056, 0.056):
            shoe(it, x + dx, y, 0, col, sole, boot)
    rect_symbol(it, [(-W / 2, W / 2, b, D / 2, False), (-W / 2, W / 2, -0.04, -0.03, True), (-W / 2, W / 2, 0.03, 0.04, True)])
    meta(it, ["hall", "porch", "bootroom", "cloakroom", "bedroom"], ["shoe rack", "shoes", "shoe storage", "shoe stand", "boots", "tidy"],
         colors={"wood": "#c49a66"}, role_names={"wood": "wood"})
    add("amluto.household", it)


def fish(it: L, x: float, y: float, z: float, s: float, col: str, to: int) -> None:
    """A fish seen from the side, swimming to the left (-1) or the right (1)."""
    body = [(-0.5, 0), (-0.3, -0.22), (0.05, -0.27), (0.35, -0.15), (0.5, 0), (0.35, 0.16), (0.05, 0.28), (-0.3, 0.2)]
    tail = [(-0.46, 0), (-0.85, -0.27), (-0.74, 0), (-0.85, 0.27)]
    for pts in (body, tail):
        out = [(x + to * a * s, y + c * s) for a, c in pts]
        it.poly(out, z, s * 0.16, col)
    it.p("sphere", x + to * 0.28 * s, z + s * 0.08, s * 0.1, s * 0.05, y, s * 0.1, "#141414")


def aquarium() -> None:
    W, D, H = 1.0, 0.42, 1.36
    it = L("aquarium_100", "Aquarium fish tank", (W, D, H), "pets")
    b = -D / 2
    black = "#1c1e21"
    stand, floor, rim = 0.72, 0.76, 1.28
    # the cabinet: plinth, carcass and two doors with bar handles
    it.bx(-0.48, 0.48, 0, 0.06, b + 0.02, D / 2 - 0.04, "dark", fix="h")
    it.bx(-W / 2, W / 2, 0.06, stand, b, D / 2 - 0.02, "wood", edges="faint")
    for s in (-1, 1):
        it.bx(s * 0.249 - 0.245, s * 0.249 + 0.245, 0.075, stand - 0.015, D / 2 - 0.02, D / 2 - 0.004, "wood", edges="faint")
        it.bx(s * 0.035 - 0.006, s * 0.035 + 0.006, 0.42, 0.6, D / 2 - 0.004, D / 2, "metal", fix="wdh")
    # the tank: bottom frame, gravel, water, corner seams and the hood with its light
    it.bx(-W / 2, W / 2, stand, floor, b, D / 2 - 0.01, black, fix="h")
    front, rear = D / 2 - 0.016, b + 0.006
    it.bx(-0.49, 0.49, floor, floor + 0.05, rear, front, "#c9b48a")
    it.bx(-0.49, 0.49, floor + 0.05, rim - 0.04, rear, rear + 0.006, "#1f5f86")
    for x in (-0.492, 0.492):
        for z in (rear + 0.004, front - 0.004):
            it.bx(x - 0.008, x + 0.008, floor, rim, z - 0.008, z + 0.008, black, fix="wd")
    for z in (rear + 0.004, front - 0.004):
        it.bx(-0.484, 0.484, rim - 0.045, rim - 0.04, z - 0.002, z + 0.002, "#cfe9f2")  # the water line
    it.rb(-W / 2, W / 2, rim, H, b, D / 2 - 0.01, black, 0.18, fix="h", edges="faint")
    it.lit("box", 0, D / 2 - 0.05, 0.92, 0.04, rim - 0.008, 0.008, "#cdeeff", "light")
    # rocks, a root and plants
    for x, w, h, col in ((-0.3, 0.19, 0.11, "#6d6a66"), (-0.2, 0.11, 0.07, "#85817b"), (0.27, 0.13, 0.08, "#6d6a66")):
        it.rb(x - w / 2, x + w / 2, floor + 0.04, floor + 0.04 + h, -0.09, 0.06, col, 0.5)
    it.p("loft", 0.02, -0.04, 0.05, 0.05, floor + 0.045, 0.17, "#6e4a2c", tx=0.1, tw=0.022, td=0.03)
    for x, z, h, col in ((-0.43, -0.12, 0.34, "#3f8a45"), (-0.39, -0.08, 0.25, "#5aa04a"), (-0.34, -0.13, 0.19, "#3f8a45"),
                         (0.36, -0.12, 0.3, "#5aa04a"), (0.42, -0.07, 0.37, "#3f8a45"), (0.31, -0.1, 0.18, "#2f6e3a")):
        it.p("loft", x, z, 0.03, 0.014, floor + 0.045, h, col, tx=x + 0.022, tw=0.008, td=0.006)
    for x, y, z, s, col, to in ((-0.17, 1.06, 0.03, 0.09, "#f28a1e", 1), (0.14, 0.95, 0.09, 0.075, "#f2b51e", -1), (0.24, 1.14, -0.03, 0.065, "#e8452c", -1),
                                (-0.05, 0.9, 0.11, 0.05, "#3fc6e0", 1), (0.02, 1.16, 0.06, 0.045, "#3fc6e0", 1)):
        fish(it, x, y, z, s, col, to)
    rect_symbol(it, [(-W / 2, W / 2, b, D / 2 - 0.01, False), (-0.48, 0.48, rear + 0.01, front - 0.01, False)])
    meta(it, ["living", "office", "kids", "dining", "hall"], ["aquarium", "fish tank", "fish", "tropical fish", "tank", "pet"],
         electric=True, slots=[{"id": "light", "kind": "glow"}], colors={"wood": "#3d3f44"}, role_names={"wood": "wood"})
    add("amluto.household", it)


# ----------------------------------------------------------------------------------------------------------- outdoor

def leaf_ball(it: L, x: float, z: float, y: float, d: float, col: str, h: float | None = None) -> None:
    it.p("sphere", x, z, d, d, y, d * 0.85 if h is None else h, col)


def flower_pot() -> None:
    W, H = 0.36, 0.5
    it = L("flower_pot_30", "Flower pot", (W, W, H), "outdoor")
    it.lathe(0, 0, 0.3, 0.3, 0, 0.035, "pot", [[0, 0], [0.86, 0], [1, 1], [0.9, 1], [0.85, 0.5], [0, 0.5]])
    it.lathe(0, 0, 0.31, 0.31, 0.015, 0.265, "pot", [[0, 0], [0.66, 0], [0.9, 0.8], [0.99, 0.8], [1, 1], [0.9, 1], [0.87, 0.9], [0, 0.9]])
    it.post(0, 0, 0.26, 0.24, 0.262, "#4a3524")
    # leaves in a low dome, then geraniums on short stems
    for i in range(7):
        a = math.tau * i / 7
        leaf_ball(it, 0.095 * math.cos(a), 0.095 * math.sin(a), 0.255 + 0.012 * (i % 2), 0.12, "#5f9a44" if i % 2 else "#47803a", 0.085)
    leaf_ball(it, 0, 0, 0.28, 0.15, "#4f8a3c", 0.11)
    for part in it.parts:
        if part["shape"] == "sphere":
            part["finish"] = "plant"
    heads = ((0.0, 0.02, 0.45), (-0.095, 0.05, 0.4), (0.09, 0.06, 0.39), (0.075, -0.07, 0.43), (-0.06, -0.085, 0.41))
    for n, (x, z, y) in enumerate(heads):
        it.post(x, z, 0.008, 0.33, y, "#4f8a3c")
        for k in range(4):
            a = math.tau * k / 4 + n
            leaf_ball(it, x + 0.02 * math.cos(a), z + 0.02 * math.sin(a), y - 0.012 + 0.004 * k, 0.038, "accent", 0.03)
        leaf_ball(it, x, z, y + 0.006, 0.036, "accent", 0.032)
    circle_symbol(it, [(0, 0, 0.31), (0, 0, 0.24)])
    meta(it, ["garden", "conservatory", "porch", "balcony"],
         ["flower pot", "flowerpot", "plant pot", "terracotta pot", "geranium", "flowers", "pot", "patio"],
         colors={"pot": "#b9633f", "accent": "#d5384a"}, role_names={"pot": "pot", "accent": "main", "plant": "plant"})
    add("amluto.outdoor", it)


def shrub() -> None:
    W, D, H = 0.95, 0.9, 0.85
    it = L("shrub_90", "Shrub", (W, D, H), "outdoor")
    it.lathe(0, 0, 0.5, 0.5, 0, 0.022, "#4a3524", [[1, 0], [0.75, 0.8], [0, 1]])
    for x, z, t in ((-0.06, 0.0, -0.17), (0.05, 0.03, 0.16), (0.0, -0.05, 0.02)):
        it.p("loft", x, z, 0.035, 0.035, 0.02, 0.3, "#6e5640", tx=x + t, tw=0.02, td=0.02)
    dark, mid = "#3a6833", "#4d8540"
    leaf_ball(it, 0, 0, 0.12, 0.62, dark, 0.6)
    for i in range(8):
        a = math.tau * i / 8 + 0.2
        r, d = (0.27, 0.36) if i % 2 else (0.29, 0.31)
        leaf_ball(it, r * math.cos(a), r * 0.93 * math.sin(a), 0.13 + 0.07 * (i % 3), d, mid if i % 2 else "#4f8a3c")
    for i in range(6):
        a = math.tau * i / 6 + 0.7
        leaf_ball(it, 0.19 * math.cos(a), 0.18 * math.sin(a), 0.43 + 0.05 * (i % 2), 0.3, "#5f9a44" if i % 2 else mid)
    leaf_ball(it, 0.02, -0.01, 0.54, 0.34, "#5f9a44", 0.3)
    # small clumps half sunk into the body, so the outline is leafy and nothing floats
    for i in range(30):
        a = i * 2.4
        t = (i + 0.5) / 30
        r = 0.36 * math.sin(math.pi * (0.18 + 0.66 * t))
        leaf_ball(it, r * math.cos(a), r * 0.93 * math.sin(a), 0.2 + 0.52 * t, 0.13, ("#5f9a44", "#6ea64c", mid)[i % 3], 0.09)
    for part in it.parts:
        if part["shape"] == "sphere":
            part["finish"] = "plant"
    circle_symbol(it, [(0, 0, 0.9), (-0.14, 0.08, 0.42), (0.15, -0.09, 0.42)])
    meta(it, ["garden"], ["shrub", "bush", "evergreen", "garden plant", "border", "planting"],
         role_names={"plant": "plant"})
    add("amluto.outdoor", it)


def tuft(it: L, rnd: random.Random, face: str, u: float, v: float, size: float, at: float, col: str) -> None:
    """A small flat leaf tuft with an irregular outline on a face of the hedge: `at` is how far out its middle lies."""
    n = 18
    turn = rnd.uniform(0, math.tau)
    ring = []
    for i in range(n):
        a = turn + math.tau * i / n + rnd.uniform(-0.08, 0.08)
        r = size / 2 * (rnd.uniform(0.82, 1.0) if i % 2 == 0 else rnd.uniform(0.62, 0.82))  # many small leaf tips
        ring.append((u + r * math.cos(a) * 1.15, v + r * math.sin(a) * 0.9))
    thick = 0.022
    if face in ("front", "back"):
        it.poly([(max(-it.W / 2, min(it.W / 2, x)), min(it.H, max(0.17, y))) for x, y in ring], at, thick, col, finish="plant")
    elif face in ("left", "right"):
        it.poly([(max(-it.D / 2, min(it.D / 2, z)), min(it.H, max(0.17, y))) for z, y in ring], at, thick, col, axis="x", finish="plant")
    else:  # the top: a flat plate seen from above
        cu = (min(x for x, _ in ring) + max(x for x, _ in ring)) / 2
        cv = (min(z for _, z in ring) + max(z for _, z in ring)) / 2
        w = max(x for x, _ in ring) - min(x for x, _ in ring)
        d = max(z for _, z in ring) - min(z for _, z in ring)
        it.p("poly", cu, cv, w, d, at, thick, col, axis="y", finish="plant",
             pts=[[round((x - cu) / w, 4), round((z - cv) / d, 4)] for x, z in ring])


def hedge_plant() -> None:
    W, D, H = 1.0, 0.46, 1.2
    it = L("hedge_plant_100", "Hedge plant", (W, D, H), "outdoor")
    it.rb(-0.49, 0.49, 0, 0.025, -0.16, 0.16, "#4a3524", 0.4)
    for x, lean in ((-0.36, -0.06), (-0.12, 0.05), (0.13, -0.04), (0.37, 0.05)):
        it.post(x, 0, 0.04, 0.015, 0.22, "#6e5640")
        it.p("loft", x, 0, 0.018, 0.018, 0.06, 0.15, "#6e5640", tx=x + lean, tw=0.012, td=0.012)
    # the clipped body: a box that narrows a little to the top
    foot, top = 0.18, 1.172
    half_w, half_d = (0.48, 0.46), (0.205, 0.175)  # at the foot and at the top
    it.p("loft", 0, 0, 2 * half_w[0], 2 * half_d[0], foot, top - foot, "#44753a", tw=2 * half_w[1], td=2 * half_d[1], finish="plant")

    def face_at(half, y: float) -> float:
        return half[0] + (half[1] - half[0]) * min(1.0, max(0.0, (y - foot) / (top - foot)))

    rnd = random.Random(739)
    greens = ("#4f8441", "#5b9249", "#39652f")

    def scatter(count: int, u0: float, u1: float, v0: float, v1: float, gap: float):
        """Places spread over a face with no rows: random, but not closer together than `gap`."""
        got: list[tuple[float, float]] = []
        while len(got) < count:
            for _ in range(200):
                u, v = rnd.uniform(u0, u1), rnd.uniform(v0, v1)
                if all(math.hypot(u - a, v - b) >= gap for a, b in got):
                    got.append((u, v))
                    break
            else:
                gap *= 0.9
        return got

    n = 0

    def put(face: str, u: float, v: float, size: float, at: float) -> None:
        nonlocal n
        tuft(it, rnd, face, u, v, size, at, greens[(n * 2 + rnd.randrange(2)) % 3])
        n += 1

    # each tuft stands out by its own measure (1 to 3 cm), so no two faces of tufts lie in one plane
    for face, sign, count, gap in (("front", 1, 24, 0.13), ("back", -1, 10, 0.2)):
        for u, v in scatter(count, -0.41, 0.41, 0.26, 1.09, gap):
            put(face, u, v, rnd.uniform(0.15, 0.22), sign * (face_at(half_d, v) + rnd.uniform(0.0, 0.012)))
    for face, sign in (("left", -1), ("right", 1)):
        for u, v in scatter(4, -0.1, 0.1, 0.3, 1.08, 0.2):
            put(face, u, v, rnd.uniform(0.17, 0.23), sign * (face_at(half_w, v) + rnd.uniform(0.0, 0.008)))
    for u, v in scatter(8, -0.38, 0.38, -0.08, 0.08, 0.1):
        put("top", u, v, rnd.uniform(0.15, 0.2), top - 0.012 + rnd.uniform(0.0, 0.016))
    rect_symbol(it, [(-W / 2, W / 2, -0.21, 0.21, True)])
    meta(it, ["garden"], ["hedge", "hedge plant", "hedging", "privet", "box hedge", "screen", "border", "garden"],
         role_names={"plant": "plant"})
    add("amluto.outdoor", it)


def sandpit() -> None:
    W, D, H = 1.2, 1.2, 0.36
    it = L("sandpit_120", "Sandpit", (W, D, H), "kids")
    wood, sand = "wood", "#e3c88f"
    for y in (0.0, 0.107):
        for s in (-1, 1):
            it.rb(-0.6, 0.6, y, y + 0.103, s * 0.5775 - 0.0225, s * 0.5775 + 0.0225, wood, 0.12, edges="faint")
            it.rb(s * 0.5775 - 0.0225, s * 0.5775 + 0.0225, y, y + 0.103, -0.555, 0.555, wood, 0.12, edges="faint")
    it.bx(-0.555, 0.555, 0, 0.14, -0.555, 0.555, sand)
    # a triangle seat across each corner
    for sx in (-1, 1):
        for sz in (-1, 1):
            a, c, n = 0.6, 0.6, 0.34
            pts = [(sx * a, sz * c), (sx * (a - n), sz * c), (sx * a, sz * (c - n))]
            it.p("poly", sx * (a - n / 2), sz * (c - n / 2), n, n, 0.21, 0.028, wood, axis="y",
                 pts=[[round((px - sx * (a - n / 2)) / n, 4), round((pz - sz * (c - n / 2)) / n, 4)] for px, pz in pts], edges="faint")
    # a sandcastle with a flag, a heap, a bucket and a spade
    cx, cz = -0.17, -0.12
    it.lathe(cx, cz, 0.3, 0.3, 0.135, 0.05, sand, [[1, 0], [0.75, 1], [0, 1]])
    it.lathe(cx, cz, 0.15, 0.15, 0.17, 0.11, "#d9bb7d", [[1, 0], [0.8, 1], [0, 1]])
    for dx, dz in ((-0.09, -0.07), (0.09, -0.07), (-0.09, 0.07), (0.09, 0.07)):
        it.lathe(cx + dx, cz + dz, 0.07, 0.07, 0.17, 0.07, "#d9bb7d", [[1, 0], [0.82, 1], [0, 1]])
    it.post(cx, cz, 0.008, 0.27, 0.36, "#8a6a4a")
    it.poly([(cx, 0.355), (cx + 0.07, 0.335), (cx, 0.315)], cz, 0.004, "#d5384a")
    it.lathe(0.2, 0.16, 0.17, 0.17, 0.14, 0.15, "accent", [[0, 0], [0.72, 0], [1, 1], [0.9, 1], [0.66, 0.1], [0, 0.1]])
    it.poly([(0.2 + 0.083 * math.cos(math.pi * i / 8), 0.28 + 0.07 * math.sin(math.pi * i / 8)) for i in range(9)]
            + [(0.2 + 0.074 * math.cos(math.pi * i / 8), 0.28 + 0.061 * math.sin(math.pi * i / 8)) for i in range(8, -1, -1)], 0.16, 0.008, "#f2c230")
    it.rb(0.19, 0.29, 0.14, 0.165, -0.27, -0.15, "#2f7fc4", 0.4)
    it.bx(0.228, 0.252, 0.147, 0.17, -0.15, 0.02, "#2f7fc4")
    it.rb(0.205, 0.275, 0.145, 0.172, 0.0, 0.035, "#2f7fc4", 0.45)
    it.lathe(-0.22, 0.27, 0.3, 0.3, 0.138, 0.055, sand, [[1, 0], [0.6, 0.7], [0, 1]])
    rect_symbol(it, [(-0.6, 0.6, -0.6, 0.6, False), (-0.555, 0.555, -0.555, 0.555, False)])
    meta(it, ["garden", "kids"], ["sandpit", "sand pit", "sandbox", "sand box", "play sand", "children", "toys", "garden"],
         colors={"wood": "#c18f55", "accent": "#d5384a"}, role_names={"wood": "wood", "accent": "second"})
    add("amluto.outdoor", it)


# each touched pack's release before this ticket; the generator sets the next one, so a second run changes nothing
BASE_RELEASE = {"amluto.living": 11, "amluto.decor": 8, "amluto.household": 10, "amluto.outdoor": 14}
#: the new release's note, then what the releases before it brought (up to 200 characters)
RELEASE_NOTES = {
    "amluto.living": "a round dining table and an upright piano (#739). Release 11: rattan colours (#705). Release 9: fire surrounds, radios (#629).",
    "amluto.decor": "a roller blind (#739). Release 8: cushions and the macrame plant recolour (#677). Release 7: more curtains (#629).",
    "amluto.household": "wall shelf, shoe rack and an aquarium with a linkable light (#739). Release 10: pet items recolour (#677). Release 9: living aids (#629).",
    "amluto.outdoor": "flower pot, shrub, hedge and sandpit (#739). Release 14: rattan colours (#705). Release 13: garden buildings and play (#630).",
}


def build() -> None:
    round_dining_table()
    upright_piano()
    roller_blind()
    wall_shelf()
    shoe_rack()
    aquarium()
    flower_pot()
    shrub()
    hedge_plant()
    sandpit()


def main() -> None:
    build()
    if BAD:
        raise SystemExit("\n".join(BAD))
    for pack, items in PACKS.items():
        add_items(pack, items, BASE_RELEASE[pack] + 1, f"Release {BASE_RELEASE[pack] + 1}: {RELEASE_NOTES[pack]}")


if __name__ == "__main__":
    main()
