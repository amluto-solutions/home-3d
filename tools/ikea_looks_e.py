"""UK recipes drawn from the product itself, part e. Metres, x and z from the centre, y upwards, front at +z."""

# ruff: noqa: E501

from math import cos, pi, radians, sin

from ikea_looks_b import pill, soft, turned
from ikea_looks_d import HAIR, chain, rounded, rounded_wall, tray, tub
from ikea_product_shapes import CORNERS, bedside, knob, plate, rod, shell_case
from ikea_shapes import SIDES

BLACK = "#222223"
STEEL = "#c9cbcd"
LINEN = "#dccdb5"


# ---------------------------------------------------------------------------------------------------- shared pieces


def pierced(i, axis, at, thick, outer, hole, colour, **kw):
    """A flat outline with one real hole in it. Both run the same way round and start at the corner nearest each other."""
    (a, b), (u, v) = outer[0], hole[0]
    plate(i, axis, at, thick, [*outer, (a, b + HAIR), (u, v + HAIR), *hole[:0:-1], (u, v)], colour, **kw)


def board(a, b, c, d):
    return [(a, c), (b, c), (b, d), (a, d)]


def shifted(points, x, z):
    return [(x + a, z + b) for a, b in points]


def from_corner(points):
    """The outline started at its point nearest the lower left corner."""
    k = min(range(len(points)), key=lambda n: (round(points[n][0] + points[n][1], 6), n))
    return points[k:] + points[:k]


def mark(i, axis, x, z, y, size, colour="metal", thick=0.004):
    """A drain or an overflow: a small round plate. `y` is its middle, or its underside when it lies flat."""
    if axis == "y":
        i.cyl(x, z, size, size, y, thick, colour)
    else:
        i.cyl(x, z, size, thick, y - size / 2, size, colour, axis="z")


# --------------------------------------------------------------------------------------------------------- bedroom


def mattress(i):
    """One colour all round. A quilted top is one surface with fine stitches on it."""
    n = i.meta["ikea"]
    i.meta["room"] = ["bedroom", "kids", "dressing"]
    i.meta.update(surface=True)
    sprung = n in ("VANNAREID", "VÅGSTRANDA", "VADSÖ", "JÄTTETRÖTT")
    i.tags("mattress", "sprung" if sprung else "foam", "cot" if i.W < 0.8 else "bed")
    W, D, H = i.W, i.D, i.H
    low = 0.5 if n == "PELLEPLUTT" else 0.88
    waves = {"VÅGSTRANDA": 14, "SKÖNAST": 7, "KRUMMELUR": 7}.get(n, 0)
    top = H - 0.002 if waves or n == "JÄTTETRÖTT" else H
    edged = n in ("KRUMMELUR", "SKÖNAST", "JÄTTETRÖTT", "UNDERLIG")  # a thin edge in the colour of the underside
    foot = 0.007 if edged else 0
    soft(i, 0, 0, W, D, foot, low * H - foot, "fabric", 0.14)
    soft(i, 0, 0, W - 0.002, D - 0.002, (low - 0.06) * H, top - (low - 0.06) * H, "white", 0.45)
    if edged:
        soft(i, 0, 0, W - 0.01, D - 0.01, 0, 0.012, "metal", 0.3)
    if sprung:
        for s in SIDES:
            for z in (-0.24, 0.24):
                i.box(s * (W / 2 - 0.002), z * D, 0.004, 0.19, 0.35 * H, 0.16 * H, "cushion")
    if waves:  # stitched lines that wind across
        for k in range(waves):
            z, half = ((k + 0.5) / waves - 0.5) * (D - 0.06), W / 2 - 0.03
            line = [((m / 5.5 - 1) * half, z + 0.018 * (-1) ** (m + k)) for m in range(12)]
            plate(i, "y", H - 0.004, 0.003, line + [(x, v + 0.004) for x, v in line[::-1]], "accent")
    elif n == "JÄTTETRÖTT":
        for k in range(5):
            for s in (-1, 0, 1):
                i.box(0, (k - 2) * 0.21 * D + s * 0.014, W - 0.06, 0.004, H - 0.004, 0.004, "accent")


def radmanso_six_drawer_chest(i):
    i.meta.update(surface=True, room=["bedroom", "kids", "dressing"])
    i.tags("dresser", "drawers")
    i.meta["colors"] = {"white": "#6f5340", "front": "#77593f", "metal": "#c9a45f", "dark": "#26272a"}
    W, D, H = i.W, i.D, i.H
    low, slab, x, z = 0.13, 0.018, W / 2 - 0.07, D / 2 - 0.03
    for s, t in CORNERS:
        i.cyl(s * x, t * z, 0.02, 0.02, 0, low, "dark")
    for t in SIDES:
        i.box(0, t * z, 2 * x, 0.018, low - 0.026, 0.026, "dark")
    for s in SIDES:
        i.box(s * x, 0, 0.018, 2 * z - 0.018, low - 0.026, 0.026, "dark")
    shell_case(i, W, -D / 2, D / 2, low, H - slab, slab, (low,))
    i.box(0, 0, W, D, H - slab, slab, "white")
    i.box(0, 0.004, slab, D - 0.008, low + slab, H - low - 2 * slab, "white")
    wide, front = (W - 3 * slab) / 2, D / 2 - 0.006
    pitch = (H - low - 2 * slab) / 3
    for row in range(3):
        for s in SIDES:
            x, y = s * (wide + slab) / 2, low + slab + (2 - row) * pitch
            b = tray(i, 2 * row + (1 if s < 0 else 2), x, y + 0.002, wide - 0.004, pitch - 0.004, front, D - 0.06)
            i.box(x, front - slab / 2, wide - 0.004, slab, y + 0.002, pitch - 0.004, "front", bind=b)
            i.cyl(x, front + 0.002, 0.016, 0.008, y + pitch / 2 - 0.008, 0.016, "metal", axis="z", bind=b)


def knarrevik_bedside_table(i):
    bedside(i)
    W, D, H = i.W, i.D, i.H
    t, flat = 0.003, 0.028
    for y in (H - 0.018, 0.575 * H):
        i.box(0, 0, W - 2 * t, D - 2 * t, y, 0.018, "dark")
    for s, q in CORNERS:  # an angle iron: two flats
        i.box(s * (W / 2 - flat / 2), q * (D / 2 - t / 2), flat, t, 0, H - 0.002, "dark")
        i.box(s * (W / 2 - t / 2), q * (D / 2 - t - flat / 2), t, flat, 0, H - 0.002, "dark")


def eket_twin_drawer_cube(i):
    """Two fronts without handles, set in a white frame with a dark gap round them."""
    i.tags("storage", "drawers", "cube", "push to open")
    i.meta.update(surface=True)
    W, D, H = i.W, i.D, i.H
    slab, front = 0.016, D / 2 - 0.001
    shell_case(i, W, -D / 2, D / 2, 0, H, slab, (0, H - slab))
    w, h = W - 2 * slab, (H - 2 * slab) / 2
    for k in range(2):
        y = slab + k * h
        b = tray(i, 2 - k, 0, y + 0.0015, w - 0.003, h - 0.003, front, D - 0.05)
        i.box(0, front - 0.009, w - 0.003, 0.018, y + 0.0015, h - 0.003, "front", bind=b)
    i.box(0, front - 0.022, w, 0.003, H / 2 - 0.006, 0.012, "dark")


def hauga_bedside_cabinet(i):
    bedside(i, "drawer")
    i.meta["colors"] = {"white": "#efeeeb", "front": "#f3f2ef", "metal": "#55565a"}
    W, D, H = i.W, i.D, i.H
    slab, board_y, front = 0.018, 0.476, D / 2 - 0.004
    side = [(-D / 2, 0), (D / 2, 0), (D / 2, 0.56), (D / 2 - 0.02, 0.575), (D / 2 - 0.085, 0.622), (D / 2 - 0.11, H), (-D / 2, H)]  # fmt: skip
    for s in SIDES:
        plate(i, "x", s * (W - slab) / 2, slab, side, "white")
    i.box(0, -D / 2 + 0.006, W - 2 * slab, 0.012, 0.03, H - 0.03, "white")
    for y in (0.05, 0.318, board_y):
        i.box(0, 0.004, W - 2 * slab, D - 0.016, y, slab, "white")
    i.box(0, D / 2 - 0.03, W - 2 * slab, 0.014, 0, 0.05, "white")
    w, y, h = W - 2 * slab - 0.005, 0.339, board_y - 0.341
    b = tray(i, 1, 0, y, w, h, front, D - 0.06)
    i.box(0, front - 0.009, w, 0.018, y, h, "front", bind=b)
    knob(i, 0, y + h / 2, front - 0.018, 0.026, "metal", b)


# ------------------------------------------------------------------------------------------------------- household


def purrpingla_bag_on_stand(i):
    i.tags("storage", "organiser", "laundry", "linen", "handles")
    W, D, H = i.W, i.D, i.H
    t, low, post = 0.005, 0.05, 0.015
    for s, q in CORNERS:
        i.cyl(s * (W / 2 - 0.012), q * (D / 2 - 0.014), post, post, 0, H - 0.012, "wood")
    wide, x = D - 0.05, W / 2 - 0.008
    for s in SIDES:
        i.box(s * x, 0, t, wide, low, H - low, "fabric")
        i.box(0, s * (wide - t) / 2, 2 * x - t, t, low, H - low - 0.002, "fabric")
        for y, h in ((low + 0.002, 0.115), (H - 0.105, 0.105)):  # the cuffs round the posts
            i.box(0, s * (D / 2 - 0.0025), W, t, y, h, "fabric")
            for q in SIDES:
                i.box(q * (W / 2 - 0.0015), s * (D / 2 - 0.0175), 0.003, 0.025, y, h, "fabric")
        loop = [(0.066 * cos(k * pi / 8), -0.225 * sin(k * pi / 8) ** 0.8) for k in range(9)]
        loop += [(0.048 * cos(k * pi / 8), -0.203 * sin(k * pi / 8) ** 0.8) for k in range(8, -1, -1)]
        plate(i, "x", s * (W / 2 - 0.004), 0.004, [(a, H - 0.02 + b) for a, b in loop], "cushion")
    i.box(0, 0, 2 * x - t, wide - 2 * t, low, t, "fabric")


def slibb_laundry_basket(i):
    i.tags("laundry", "hamper", "washing")
    W, D, H = i.W, i.D, i.H
    top, r, t = H - 0.042, 0.07, 0.006
    small, big = (W - 0.085, D - 0.07), (W - 0.012, D - 0.012)
    i.meta["colors"] = {"white": "#e6e2dc", "dark": "#a39d94"}
    plate(i, "y", 0, 0.006, rounded(small[0] - 0.004, small[1] - 0.004, r - 0.002), "white")
    tub(i, small, big, r, 0, top, t, "white")
    rounded_wall(i, W, D, r + 0.006, 0.014, top - 0.006, 0.008, "white")
    for axis, across in (("z", D), ("x", W)):
        wide = 0.1 if axis == "z" else 0.085
        for s in SIDES:
            outer = [(-wide - 0.03, top - 0.012), (wide + 0.03, top - 0.012), (wide + 0.012, top + 0.012), (wide - 0.02, H), (0.02 - wide, H), (-wide - 0.012, top + 0.012)]  # fmt: skip
            hole = from_corner(pill(0, top + 0.016, 2 * wide - 0.05, 0.026))
            pierced(i, axis, s * (across / 2 - 0.006), 0.006, outer, hole, "white")
            low = (small[1] if axis == "z" else small[0]) / 2
            high = (big[1] if axis == "z" else big[0]) / 2
            for row in range(4):
                y = 0.034 + row * 0.041
                at = low + (high - low) * y / top - t / 2
                n = (8 if axis == "z" else 4) + row % 2
                pitch = 0.041
                us = [(k - (n - 1) / 2) * pitch for k in range(n)]
                for k in range(0, n, 3):
                    chain(i, axis, s * at, 0.0125, us[k : k + 3], y, 0.0125 - 0.0009 * (3 - row), "dark")


def ordning_steel_utensil_pot(i):
    i.meta["mount"] = "surface"
    W, H = i.W, i.H
    turned(
        i, 0, 0, W - 0.0012, 0, H, "body", [[0, 0], [0.97, 0], [1, 0.02], [1, 1], [0.95, 1], [0.95, 0.03], [0, 0.03]]
    )
    size = 0.0098
    for k in range(4):  # four groups, each four rows of three
        for turn in (-17, 0, 17):
            a, r = k * pi / 2 + radians(turn), W / 2 - (0.0048 if turn else 0.0032)
            axis, w, d = ("z", size, 0.006) if k % 2 else ("x", 0.006, size)
            for row in range(4):
                i.cyl(r * cos(a), r * sin(a), w, d, 0.024 + row * 0.0185, size, "dark", axis=axis, rot=turn)


# -------------------------------------------------------------------------------------------------------- cushions


def hemmahos_bench_pad(i):
    i.tags("archive", "striped")
    i.meta.update(mount="surface")
    W, D, H = i.W, i.D, i.H
    soft(i, 0, 0, W, D, 0, H - 0.001, "fabric", 0.3)
    for k in range(4):
        i.box(0, (k - 1.5) * 2 * D / 9, W - 0.016, D / 9, H - 0.006, 0.006, "white")


def malinda_chair_cushion(i):
    i.meta["mount"] = "surface"
    i.tags("seat cushion", "tufted")
    W, D, H = i.W, i.D, i.H
    d = D - 0.03  # the tie takes the rest
    soft(i, 0, 0.015, W, d, 0, 0.72 * H, "fabric", 0.5)
    soft(i, 0, 0.015, W - 0.02, d - 0.02, 0.2 * H, 0.78 * H, "fabric", 0.5)
    for a, b in ((0, 0), *CORNERS):  # a button in a dent, with creases that run from it
        x, z = a * W * 0.23, 0.015 + b * d * 0.23
        for turn in (45, -45):
            i.box(x, z, 0.1, 0.0035, 0.98 * H - 0.003, 0.0035, "cushion", rot=turn)
        i.cyl(x, z, 0.02, 0.02, 0.98 * H - 0.003, 0.0045, "accent")
    for s in SIDES:
        soft(i, s * (W / 2 - 0.05), -D / 2 + 0.03, 0.02, 0.06, 0.25 * H, 0.016, "cushion", 0.3)


# -------------------------------------------------------------------------------------------------------- bathroom


def frosjon_bathroom_shelves(i):
    i.tags("shelving", "storage", "metal")
    W, D, H = i.W, i.D, i.H
    t, x, rear, front = 0.014, W / 2 - 0.012, 0.012 - D / 2, D / 2 - 0.012
    tall = H > 1.2
    upper = front - 0.155  # the posts bend back above the third shelf
    levels = ((0.14, front), (0.53, front), (0.92, front), (1.17, upper), (1.41, upper)) if tall else ((0.1, front), (0.49, front), (0.81, front))  # fmt: skip
    for s in SIDES:
        i.cyl(s * x, rear, t, t, 0, H - 0.014, "dark")
        for z in (rear, front):
            i.cyl(s * x, z, 0.024, 0.024, 0, 0.01, "dark")
        for z in (rear,) if tall else (rear, front):
            i.p("sphere", s * x, z, 0.022, 0.022, H - 0.022, 0.022, "dark")
        if tall:
            for a, b in (((0, front), (1.0, front)), ((0.996, front), (1.14, upper)), ((1.136, upper), (1.49, upper)), ((1.487, upper), (1.52, upper - 0.035))):  # fmt: skip
                rod(i, (s * x, a[0], a[1]), (s * x, b[0], b[1]), t, "dark")
            rod(i, (s * x, 1.515, upper - 0.03), (s * x, 1.515, rear), t, "dark")
        else:
            i.cyl(s * x, front, t, t, 0, H - 0.014, "dark")
        for y, z in levels:
            rod(i, (s * x, y + 0.075, rear), (s * x, y + 0.075, z), 0.006, "dark")
    for y, z in levels:
        i.box(0, (rear + z) / 2, 2 * x, z - rear, y, 0.012, "body")
        rod(i, (-x, y + 0.075, rear), (x, y + 0.075, rear), 0.006, "dark")


def godmorgon_washstand(i):
    i.tags("archive", "vanity", "drawers", "bathroom cabinet")
    i.meta.update(mount="wall", wall_y=0.8 - i.H, surface=True)
    W, D, H = i.W, i.D, i.H
    slab, front = 0.018, D / 2 - 0.014
    for s in SIDES:
        i.box(s * (W - slab) / 2, -0.016, slab, D - 0.032, 0, H, "white")
    i.box(0, -D / 2 + 0.006, W - 2 * slab, 0.012, 0, H - 0.07, "white")
    i.box(0, -0.01, W - 2 * slab, D - 0.044, 0, 0.016, "white")
    count = 1 if H < 0.4 else 2
    h = H / count
    for j in range(count):
        y = H - (j + 1) * h + 0.0015
        b = tray(i, j + 1, 0, y + 0.02, W - 2 * slab - 0.006, h - 0.07, front, D - 0.05)
        i.box(0, front - slab / 2, W, slab, y, h - 0.003, "front", bind=b)
        i.box(0, front + 0.006, 0.095, 0.014, y + h - 0.013, 0.01, "accent", bind=b)


def basin(i, *words):
    i.tags("archive", "sink", "basin", "vanity", *words)
    i.meta.update(mount="surface")


def odensvik_inset_sink(i):
    """A thin slab: the bowl takes the whole of a narrow one, a wide one has flat decks beside it."""
    basin(i)
    W, D, H = i.W, i.D, i.H
    count = 2 if i.layout else 1
    part = W / count
    wide = 0.43 if count == 2 else 0.35 if W < 0.5 else min(0.52, W - 0.12)
    back, front = -D / 2 + 0.115, D / 2 - 0.045
    mid, deep, floor = (back + front) / 2, front - back, 0.012
    i.box(0, 0, W, D, 0, floor, "white")
    for j in range(count):
        x = (j - (count - 1) / 2) * part
        hole = from_corner(shifted(rounded(wide, deep, 0.06, 3), x, mid))
        pierced(i, "y", floor, H - floor - 0.001, board(x - part / 2, x + part / 2, -D / 2, D / 2), hole, "white")
        mark(i, "y", x, mid, floor, 0.06)
        mark(i, "z", x, back + 0.001, 0.038, 0.022)
        mark(i, "y", x, -D / 2 + 0.06, H - 0.0015, 0.034, "dark", 0.0015)


def braviken_washbasin(i):
    basin(i, "trough")
    W, D, H = i.W, i.D, i.H
    wide, deep, mid, floor = W - 0.1, 0.29, 0.045, 0.02
    i.box(0, 0, W, D, 0, floor, "white")
    hole = from_corner(pill(0, mid, wide, deep))
    pierced(i, "y", floor, H - floor - 0.001, board(-W / 2, W / 2, -D / 2, D / 2), hole, "white")
    mark(i, "y", 0, mid, floor, 0.06)
    mark(i, "z", 0, mid - deep / 2 + 0.001, 0.07, 0.022)
    for x in (-0.25, 0.25) if W > 0.9 else (0,):
        mark(i, "y", x, -D / 2 + 0.065, H - 0.0015, 0.036, "dark", 0.0015)


def horvik_counter_sink(i):
    basin(i, "rectangular", "countertop")
    W, D, H = i.W, i.D, i.H
    r, t = 0.065, 0.013
    plate(i, "y", 0, 0.03, rounded(W - 0.008, D - 0.008, r - 0.004), "white")
    rounded_wall(i, W - 0.004, D - 0.004, r - 0.002, t, 0.002, H - 0.008, "white")
    rounded_wall(i, W, D, r, t + 0.004, H - 0.01, 0.01, "white")
    mark(i, "y", 0, 0, 0.03, 0.06, thick=0.006)
    mark(i, "z", 0, -D / 2 + t + 0.003, 0.08, 0.03)


def tornviken_counter_sink(i):
    basin(i, "countertop", "tap ledge")
    W, H = i.W, i.H
    turned(i, 0, 0, W, 0, H, "white", [[0, 0], [0.9, 0], [0.97, 0.06], [1, 0.3], [1, 0.95], [0.985, 1], [0.94, 1], [0.92, 0.95], [0.9, 0.3], [0.75, 0.2], [0, 0.2]])  # fmt: skip
    r, chord = 0.475 * W, 0.24 * W
    turn = [pi + (k / 12) * pi for k in range(13)]
    edge = [(r * cos(a), min(-chord, r * sin(a))) for a in turn]
    ledge = [(-((r**2 - chord**2) ** 0.5), -chord), *[p for p in edge if p[1] < -chord - 1e-6], ((r**2 - chord**2) ** 0.5, -chord)]  # fmt: skip
    plate(i, "y", 0.025, H - 0.028, ledge, "white")
    mark(i, "y", 0, -0.35 * W, H - 0.0035, 0.036, "dark", 0.0015)
    mark(i, "z", 0, -chord + 0.001, 0.095, 0.022)
    mark(i, "y", 0, 0.03, 0.2 * H, 0.06)


def bin_of(i, *words):
    i.tags("bathroom bin", "bin", "bathroom", *words)


def holass_lidded_waste_bin(i):
    bin_of(i)
    W, D, H = i.W, i.D, i.H
    rim = H - 0.055
    plate(i, "y", 0, 0.006, rounded(W - 0.074, D - 0.054, 0.05), "dark")
    tub(i, (W - 0.07, D - 0.05), (W - 0.016, D - 0.016), 0.055, 0, rim + 0.02, 0.005, "dark")
    rounded_wall(i, W, D, 0.085, 0.011, rim, 0.036, "dark")
    b = i.bind("lid", "back", 75)
    plate(i, "y", H - 0.019, 0.012, rounded(W - 0.004, D, 0.085, 5), "dark", bind=b)
    plate(i, "y", H - 0.007, 0.004, rounded(W - 0.03, D - 0.03, 0.082, 5), "body", bind=b)
    i.box(0, D / 2 - 0.03, 0.075, 0.012, H - 0.004, 0.004, "dark", bind=b)


def ekoln_pedal_bin(i):
    bin_of(i)
    W, H = i.W, i.H
    w, z = W - 0.014, -0.007
    lid = H - 0.042
    turned(i, 0, z, w, 0, 0.012, "dark", [[0, 0], [1, 0], [1, 1], [0, 1]])
    turned(i, 0, z, w - 0.003, 0.01, lid - 0.018, "body", [[0, 0], [1, 0], [1, 1], [0.95, 1], [0.95, 0.03], [0, 0.03]])
    deep = lid - 0.02  # the black inner bucket: its collar is the dark line under the lid
    turned(i, 0, z, w - 0.006, 0.02, deep, "dark", [[0, 0], [0.92, 0], [0.92, 1 - 0.009 / deep], [1, 1 - 0.009 / deep], [1, 1], [0.88, 1], [0.88, 0.03], [0, 0.03]])  # fmt: skip
    b = i.bind("lid", "back", 75)
    turned(i, 0, z, w, lid, H - lid - 0.002, "accent", [[0, 0], [1, 0], [1, 0.62], [0.97, 0.85], [0.9, 1], [0, 1]], bind=b)  # fmt: skip
    turned(i, 0, z, w * 0.88, H - 0.003, 0.003, "metal", [[0, 0], [1, 0], [0.9, 1], [0, 1]], bind=b)
    i.box(0, W / 2 - 0.02, 0.056, 0.02, 0, 0.056, "dark")
    i.box(0, W / 2 - 0.006, 0.05, 0.012, 0, 0.008, "dark")
    soft(i, 0, W / 2 - 0.006, 0.042, 0.012, 0.03, 0.012, "pot", 0.3)


def brogrund_touch_bin(i):
    bin_of(i, "oval", "touch top")
    W, D, H = i.W, i.D, i.H
    r, seam = D / 2 - 0.0005, 0.79 * H
    plate(i, "y", 0, 0.008, rounded(W - 0.006, D - 0.006, r - 0.003), "dark")
    rounded_wall(i, W, D, r, 0.004, 0.006, seam - 0.006, "body")
    rounded_wall(i, W - 0.005, D - 0.005, r - 0.0025, 0.004, seam, 0.004, "dark")
    rounded_wall(i, W, D, r, 0.008, seam + 0.004, H - seam - 0.004, "body")
    b = i.bind("lid", "back", 75)
    plate(i, "y", H - 0.014, 0.01, rounded(W - 0.015, D - 0.015, r - 0.0075, 5), "accent", bind=b)


ALL_WHITE = {"fabric": "#f1f0ec", "white": "#f4f3f0", "accent": "#e3e2de", "cushion": "#d3d2ce", "metal": "#a9abae"}


def plain(colour, handle):
    return {"fabric": colour, "white": colour, "cushion": handle}


MATTRESSES = {
    "pelleplutt_cot_mattress": {**ALL_WHITE, "fabric": "#d3d4d6"},
    "krummelur_cot_mattress": ALL_WHITE,
    "skonast_cot_mattress": ALL_WHITE,
    "underlig_junior_mattress": {**ALL_WHITE, "metal": "#e3cb62"},
    "abygda_foam_mattress": ALL_WHITE,
    "akrehamn_foam_mattress": ALL_WHITE,
    "jattetrott_cot_mattress": {**ALL_WHITE, "accent": "#c9cacb"},
    "agotnes_foam_mattress": plain("#a7aebd", "#8d95a6"),
    "vadso_coil_spring_mattress": plain("#aeb8d3", "#8f9ab9"),
    "vannareid_spring_mattress": plain("#cdc2ae", "#3b3a39"),
    "vagstranda_spring_mattress": {"fabric": "#8c95a5", "white": "#f1f0ed", "accent": "#dddddb", "cushion": "#6f7888"},
}

PRODUCTS = {
    fn.__name__: fn
    for fn in (
        radmanso_six_drawer_chest, knarrevik_bedside_table, hauga_bedside_cabinet, eket_twin_drawer_cube, purrpingla_bag_on_stand,
        slibb_laundry_basket, ordning_steel_utensil_pot, hemmahos_bench_pad, malinda_chair_cushion,
        frosjon_bathroom_shelves, godmorgon_washstand, odensvik_inset_sink, braviken_washbasin, horvik_counter_sink,
        tornviken_counter_sink, holass_lidded_waste_bin, ekoln_pedal_bin, brogrund_touch_bin,
    )
} | dict.fromkeys(MATTRESSES, mattress)  # fmt: skip

#: family or item id -> {role: "#rrggbb"}, laid over the recipe's own colours
COLOURS = {
    **MATTRESSES,
    "knarrevik_bedside_table": {"dark": "#2b2b2d"},
    "purrpingla_bag_on_stand": {"fabric": LINEN, "cushion": "#cdbda3", "wood": "#ead9b8"},
    "ordning_steel_utensil_pot": {"body": STEEL, "dark": "#4b4c4e"},
    "hemmahos_bench_pad": {"fabric": BLACK, "white": "#f0eee9"},
    "malinda_chair_cushion": {"fabric": "#d8c9ae", "cushion": "#c6b698", "accent": "#b3a282"},
    "justina_chair_pad": {"fabric": "#5f5e67", "cushion": "#48474f"},
    "frosjon_bathroom_shelves": {"dark": "#2a2b2d", "body": "#3a3b3e"},
    "godmorgon_washstand": {"white": "#f1f1ef", "front": "#f4f4f2", "accent": "#e2e2df"},
    "holass_lidded_waste_bin": {"dark": BLACK, "body": "#2b2b2d"},
    "ekoln_pedal_bin": {"body": "#c9bbb0", "metal": "#86888b", "accent": "#d3d6d9", "dark": BLACK, "pot": "#39393b"},
    "brogrund_touch_bin": {"body": STEEL, "accent": "#9a9c9f", "dark": "#3a3b3d"},
    "detolf_showcase": {"dark": "#241e1c", "metal": "#a9acaf"},
}
