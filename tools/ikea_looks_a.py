"""UK recipes drawn from the product itself, part a. Metres, x and z from the centre, y upwards, front at +z."""

# ruff: noqa: E501

from itertools import pairwise
from math import atan2, cos, degrees, hypot, sin, sqrt, tau

from ikea_product_shapes import CORNERS, plate, pull_out, rod
from ikea_shapes import SIDES


def arc(r, start, end, n, cx=0.0, cz=0.0, deep=None):
    """n points on part of a circle (turns of 0 to 1, from +x to +z), or on an ellipse when `deep` is given."""
    out = []
    for k in range(n):
        a = tau * (start + (end - start) * k / (n - 1))
        out.append((cx + r * cos(a), cz + (r if deep is None else deep) * sin(a)))
    return out


def rounded(w, h, r, n=3, cx=0.0, cy=0.0):
    """The corners of a rounded rectangle, counter-clockwise from its lower right corner; n = 1 gives square ones."""
    if n == 1:
        return [(cx + s * w / 2, cy + t * h / 2) for s, t in ((1, -1), (1, 1), (-1, 1), (-1, -1))]
    out = []
    for k, (s, t) in enumerate(((1, -1), (1, 1), (-1, 1), (-1, -1))):
        out += arc(r, k / 4 - 0.25, k / 4, n, cx + s * (w / 2 - r), cy + t * (h / 2 - r))
    return out


def hollow(i, axis, at, thick, outer, inner, colour, **kw):
    """A flat frame as one part: both outlines counter-clockwise from the lower right, joined by a hairline at the bottom."""
    mid, low, high, e = (outer[0][0] + outer[-1][0]) / 2, outer[0][1], inner[0][1], 0.0001
    plate(i, axis, at, thick, [(mid + e, low), *outer, (mid - e, low), (mid - e, high), *reversed(inner), (mid + e, high)], colour, **kw)


def ring(i, r, thick, y, h, colour, gap=0.0, deep=None):
    """A flat ring in two halves, open at +x and -x when `gap` (turns) is given."""
    inner = None if deep is None else deep - thick
    for s in (0, 0.5):
        a, b = s + gap / 2, s + 0.5 - gap / 2
        plate(i, "y", y, h, arc(r, a, b, 12, deep=deep) + arc(r - thick, b, a, 12, deep=inner), colour)


def crossed(i, reach, thick, y, h, colour):
    """Two boards crossing in the middle as one part, on the diagonals; `reach` is how far along x and z."""
    t, out = thick / sqrt(2), []
    for s, u in ((1, 1), (-1, 1), (-1, -1), (1, -1)):
        ends = [(s * (reach + t), u * (reach - t)), (s * (reach - t), u * (reach + t))]
        out += ends if s * u > 0 else ends[::-1]
        out.append([(0, t * 2), (-t * 2, 0), (0, -t * 2), (t * 2, 0)][len(out) // 3])
    plate(i, "y", y, h, out, colour)


def strip(points, thick):
    """The outline of a bent sheet along a line in side view."""
    left, right = [], []
    for k, (a, b) in enumerate(points):
        p, q = points[max(0, k - 1)], points[min(len(points) - 1, k + 1)]
        u, v = q[0] - p[0], q[1] - p[1]
        n = hypot(u, v)
        left.append((a - v / n * thick / 2, b + u / n * thick / 2))
        right.append((a + v / n * thick / 2, b - u / n * thick / 2))
    return left + right[::-1]


def round_slats(i, r, count, fill, y, h, colour):
    """Parallel boards that make a round top."""
    pitch = 2 * r / count
    for k in range(count):
        x = (k + 0.5) * pitch - r
        i.box(x, 0, pitch * fill, 2 * sqrt(r * r - x * x), y, h, colour)


# ---------------------------------------------------------------- kitchen and lamps


def ronninge(i):
    i.meta.update(surface=True)
    i.tags("trolley", "cart", "wheels")
    i.meta["colors"] = {"white": "#e6cba8", "front": "#ecd3b4", "wood": "#ecd3b4"}
    W, D, H = i.W, i.D, i.H
    plate(i, "y", H - 0.02, 0.02, rounded(W, D, 0.045, 4), "wood")
    x, z = W / 2 - 0.032, D / 2 - 0.032
    for s, t in CORNERS:
        low = 0.05 if s < 0 else 0
        i.cyl(s * x, t * z, 0.036, 0.036, low, H - 0.02 - low, "wood")
        if s < 0:
            i.cyl(s * x, t * z, 0.056, 0.022, 0, 0.056, "front", axis="z")
    low, high = H - 0.084, 0.064
    for s in SIDES:
        i.box(s * x, 0, 0.016, 2 * z - 0.03, low, high, "wood")
        i.box(s * x, 0, 0.016, 2 * z - 0.03, 0.185, 0.045, "wood")
        i.box(0, s * z, 2 * x - 0.03, 0.016, 0.185, 0.045, "wood")
    i.box(0, -z, 2 * x - 0.03, 0.016, low, high, "wood")
    i.box(0, 0, 2 * x, 2 * z, 0.17, 0.016, "wood")
    w, front = 2 * x - 0.04, z + 0.014
    b = pull_out(i, 1, 0, low, w, high - 0.002, front, 2 * z - 0.05)
    i.parts.pop(-3), i._raw.pop(-3)  # the plain front gives way to one with a finger hole
    top = low + high - 0.002
    plate(i, "z", front - 0.009, 0.018, [(-w / 2, low), (w / 2, low), (w / 2, top), *[(a, top - c) for a, c in arc(0.021, 0, 0.5, 7)], (-w / 2, top)], "front", bind=b)
    i.box(0, front - 0.021, 0.05, 0.004, top - 0.026, 0.024, "#54402d", bind=b)


def ledsjo(i):
    i.meta.update(mount="wall", electric=True, light="wall")
    i.tags("mirror", "vanity")
    i.meta["colors"] = {"metal": "#c6cace", "white": "#f6f4ee"}
    W, D, H = i.W, i.D, i.H
    i.box(0, -D / 2 + 0.018, W, 0.036, 0, H, "metal")
    for share in (0.08, 0.29, 0.5, 0.71, 0.92):
        x = (share - 0.5) * W
        i.cyl(x, -D / 2 + 0.045, 0.03, 0.022, H / 2 - 0.015, 0.03, "metal", axis="z")
        i.sphere(x, D / 2 - 0.029, 0.058, 0.058, H / 2 - 0.029, 0.058, "white", glow=True)


def ceiling(i):
    i.meta.update(electric=True, mount="ceiling", light="ceiling")
    i.tags("lamp", "light")


def hamnfyr(i):
    ceiling(i)
    i.meta["colors"] = {"white": "#e8e8e4"}
    i.turn([[0, 0], [0.4, 0], [0.66, 0.08], [0.88, 0.26], [0.97, 0.5], [1, 1], [0, 1]], "white", 0.92, 0.49, 0.51)
    # Open below: up the inside first, then down over the rim and up the outside.
    i.turn([[0, 0.9], [0.4, 0.9], [0.84, 0.62], [0.94, 0], [1, 0], [0.96, 0.5], [0.87, 0.74], [0.66, 0.92], [0.4, 1], [0, 1]], "white", 1, 0, 0.5, glow=True)


def karrnocka(i):
    ceiling(i)
    i.meta["colors"] = {"white": "#e9ebee"}
    i.disc(0.72, 0.8, 0.2, "white")
    i.turn([[0, 0.84], [0.72, 0.82], [0.9, 0.55], [0.96, 0], [1, 0], [0.99, 0.34], [0.95, 0.62], [0.86, 0.83], [0.72, 0.95], [0.5, 1], [0, 1]], "white", 1, 0.03, 0.8)
    i.turn([[0, 0], [0.4, 0.06], [0.74, 0.26], [0.94, 0.6], [1, 1], [0, 1]], "#fbfaf6", 0.72, 0, 0.73, glow=True)


def vidja(i):
    i.meta.update(electric=True, light="floor")
    i.tags("lamp", "light")
    i.meta["colors"] = {"white": "#f3f2ee", "metal": "#b4b7ba"}
    i.disc(0.98, 0, 0.03, "metal")
    for k in range(3):
        y = 0.03 + k * 0.322
        i.disc(0.95, y, 0.314, "white", glow=True)
        i.disc(1, y + 0.313, 0.01 if k < 2 else 0.013, "metal")


def tokabo(i):
    i.meta.update(light="table", electric=True, mount="surface")
    i.tags("lamp", "light")
    i.turn([[0, 0], [0.56, 0], [0.66, 0.07], [0.7, 0.18], [0.7, 0.42], [0.86, 0.45], [0.98, 0.56], [1, 0.68], [0.93, 0.84], [0.74, 0.95], [0.44, 1], [0, 1]], "white", glow=True)


def tarnaby(i):
    i.meta.update(electric=True, light="table", mount="surface")
    i.tags("lamp", "light")
    i.meta["colors"] = {"dark": "#1c1c1c", "metal": "#c2a15a", "glass": "#dfe6e6"}
    i.turn([[0, 0], [0.84, 0], [0.98, 0.12], [1, 0.22], [1, 0.44], [0.94, 0.54], [0.58, 0.8], [0.55, 0.86], [0.55, 1], [0, 1]], "dark", 1, 0, 0.4)
    i.disc(0.46, 0.4, 0.015, "metal")
    i.part("cyl", 0.17, 0.3, 0.12, 0.1, 0.3, 0.075, "metal", axis="z")
    wall = [[0.5, 0], [0.66, 0.05], [0.72, 0.15], [0.72, 0.68], [0.64, 0.8], [0.4, 0.9], [0.37, 1]]
    i.turn([*wall, [0.34, 1], [0.37, 0.89], [0.69, 0.68], [0.69, 0.15], [0.48, 0.01]], "glass", 1, 0.41, 0.59)
    i.turn([[0, 0], [0.4, 0], [0.9, 0.2], [1, 0.38], [0.8, 0.66], [0.3, 0.92], [0, 1]], "#e6a64e", 0.24, 0.415, 0.24, glow=True)


# ---------------------------------------------------------------- media


def mesh(i, axis, at, u, v, w, h, count, colour, **kw):
    """Two crossing zigzag wires in a frame: an open metal mesh in two parts."""
    for s in SIDES:
        line = [(u - w / 2 + w * k / count, v + s * (h / 2 - 0.016) * (1 if k % 2 else -1)) for k in range(count + 1)]
        plate(i, axis, at, 0.003, [(a, b - 0.016) for a, b in line] + [(a, b + 0.016) for a, b in reversed(line)], colour, **kw)


def fjallbo(i):
    i.meta.update(surface=True)
    i.tags("tv unit", "cabinet")
    black = "#1f1f1f"
    i.meta["colors"] = {"wood": "#9a6a48", "dark": black, "front": black, "accent": "#4a3528"}
    W, D, H = i.W, i.D, i.H
    doors = round(W / 0.5)
    bar, low, top = 0.022, 0.1, H - 0.028
    i.box(0, 0, W, D, top, 0.028, "wood")
    x, front = W / 2 - 0.012, D / 2 - 0.016
    for s in SIDES:
        for z in (front - bar / 2, -D / 2 + 0.006 + bar / 2):
            i.box(s * (x - bar / 2), z, bar, bar, 0, top, "dark")
        deep, mid = front + D / 2 - 0.006, (front - D / 2 + 0.006) / 2
        side = rounded(deep - 0.07, top - low - 0.07, 0.05, 4, mid, (top + low) / 2)
        hollow(i, "x", s * (x - 0.008), 0.01, rounded(deep, top - low, 0, 1, mid, (top + low) / 2), side, "dark")
        mesh(i, "x", s * (x - 0.008), mid, (top + low) / 2, deep - 0.05, top - low - 0.05, 11, "dark")
        # the small arch between a front leg and the bottom board
        plate(i, "z", front - bar / 2, 0.008, [(s * (x - bar), low), (s * (x - bar), 0.04), (s * (x - bar - 0.014), 0.075), (s * (x - bar - 0.055), low)], "dark")
    for y, h, c in ((low, 0.014, "dark"), (0.3, 0.014, "accent"), (top - 0.016, 0.016, "dark")):
        i.box(0, -0.006, 2 * x - 0.02, D - 0.036, y, h, c)
    pitch = (2 * x - bar) / doors
    for k in range(doors):
        left = -x + bar / 2 + k * pitch
        if k:
            i.box(left, front - bar / 2, bar, bar, 0, top, "dark")
            i.box(left, -D / 2 + 0.017, bar, bar, 0, top, "dark")
        b = i.bind("door", "right" if k == doors - 1 else "left", 90 + k)
        mid, high = left + pitch / 2, top - low - 0.03
        w, y = pitch - bar - 0.006, low + 0.01
        size = (mid, y + high / 2)
        hollow(i, "z", front + 0.002, 0.012, rounded(w, high, 0, 1, *size), rounded(w - 0.05, high - 0.05, 0.055, 4, *size), "front", bind=b)
        mesh(i, "z", front + 0.002, *size, w - 0.04, high - 0.04, 11, "front", bind=b)
        i.box(mid + (-1 if k == doors - 1 else 1) * (w / 2 - 0.012), front + 0.01, 0.008, 0.01, y + high * 0.56, 0.05, "front", bind=b)


def kallax_raised(i):
    i.meta.update(surface=True)
    i.tags("tv unit", "cabinet")
    i.meta["colors"] = {"white": "#f1f0ec"}
    W, D, H = i.W, i.D, i.H
    slab, base, leg = 0.038, 0.155, 0.045
    for s, t in CORNERS:
        i.box(s * (W - leg) / 2, t * (D - leg) / 2, leg, leg, 0, base, "white")
    for t in SIDES:
        i.box(0, t * (D - 0.03) / 2, W - 2 * leg, 0.022, base - 0.045, 0.045, "white")
        i.box(t * (W - 0.03) / 2, 0, 0.022, D - 2 * leg, base - 0.045, 0.045, "white")
    for y in (base + 0.002, H - slab):
        i.box(0, 0, W, D, y, slab, "white")
    low, high = base + 0.002 + slab, H - slab
    shelf = low + 0.345
    for s in SIDES:
        i.box(s * (W - slab) / 2, 0, slab, D, low, high - low, "white")
    i.box(0, 0, W - 2 * slab, D - 0.004, shelf, 0.018, "white")
    for k in (-1, 0, 1):
        i.box(k * (W - 2 * slab) / 4, 0, 0.018, D - 0.004, low, shelf - low, "white")
    i.box(0, 0, 0.018, D - 0.004, shelf + 0.018, high - shelf - 0.018, "white")


def brimnes_tv(i):
    i.meta.update(surface=True)
    i.tags("tv unit", "cabinet")
    i.meta["colors"] = {"white": "#3a3938", "front": "#3d3c3b", "dark": "#1d1d1d", "accent": "#8d9a96"}
    W, D, H = i.W, i.D, i.H
    bays = round(W / 0.6)
    slab, front = 0.018, D / 2 - 0.022
    deep, mid = front - 0.02 + D / 2, (front - 0.02 - D / 2) / 2
    i.box(0, 0, W, D, H - 0.02, 0.02, "white")
    for s in SIDES:
        i.box(s * (W / 2 - 0.016), (front - D / 2) / 2, slab, front + D / 2, 0, H - 0.02, "white")
    inner = W - 0.05
    i.box(0, -D / 2 + 0.006, inner, 0.008, 0.05, H - 0.07, "white")
    i.box(0, front - 0.06, inner, 0.016, 0, 0.066, "white")
    i.box(0, mid, inner, deep, 0.05, slab, "white")
    i.box(0, mid + 0.01, inner, deep + 0.02, 0.325, slab, "white")
    pitch = inner / bays
    for k in range(bays):
        x = (k + 0.5) * pitch - inner / 2
        if k:
            i.box(x - pitch / 2, mid, slab, deep, 0.068, H - 0.088, "white")
        w, y, h = pitch - 0.004, 0.056, 0.266
        b = pull_out(i, k + 1, x, y, w - 0.016, h, front, deep - 0.04)
        i.parts.pop(-3), i._raw.pop(-3)
        outer, edge = rounded(w, h, 0, 1, x, y + h / 2), 0.056
        hollow(i, "z", front - 0.009, 0.018, outer, rounded(w - 2 * edge, h - 2 * edge, 0, 1, x, y + h / 2), "front", bind=b)
        i.box(x, front - 0.012, w - 2 * edge + 0.004, 0.01, y + edge - 0.002, h - 2 * edge + 0.004, "accent", bind=b)
        i.box(x, front + 0.01, 0.13, 0.016, y + h - 0.04, 0.014, "dark", bind=b)


# ---------------------------------------------------------------- office


def kallax_desk(i):
    i.meta.update(surface=True)
    i.tags("desk", "workstation")
    i.meta["colors"] = {"white": "#f2f2f0"}
    W, D, H = i.W, i.D, i.H
    slab, top = 0.038, H - 0.038
    unit = W / 2 - 0.39 * W
    i.box(0, 0, W, D, top, slab, "white")
    for x in (-W / 2 + slab / 2, unit + slab / 2, W / 2 - slab / 2):
        i.box(x, 0, slab, D, 0, top, "white")
    a, b = unit + slab, W / 2 - slab
    i.box((a + b) / 2, 0, b - a, D, 0, slab, "white")
    i.box((a + b) / 2, 0, b - a, D - 0.006, (top + slab) / 2 - 0.009, 0.018, "white")
    a, b = -W / 2 + slab, unit
    i.box((a + b) / 2, -D / 2 + 0.03, b - a, 0.02, top - 0.1, 0.085, "white")


def torald(i):
    i.meta.update(surface=True)
    i.tags("desk", "workstation")
    i.meta["colors"] = {"white": "#f1f1ef"}
    W, D, H = i.W, i.D, i.H
    slab, shelf = 0.018, 0.83 * H - 0.018
    i.box(0, 0, W, D, H - 0.022, 0.022, "white")
    for s in SIDES:
        i.box(s * (W - slab) / 2, 0, slab, D, 0, H - 0.022, "white")
        rod(i, (s * (W / 2 - slab), shelf - 0.15, -D / 2 + 0.06), (s * (W / 2 - 0.15), shelf + 0.002, -D / 2 + 0.06), 0.016, "white")
    i.box(0, 0, W - 2 * slab, D - 0.006, shelf, slab, "white")
    i.box(0, -D / 2 + 0.014, W - 2 * slab, 0.012, shelf + slab, H - 0.04 - shelf, "white")


def vattenkar(i):
    i.meta.update(mount="surface", surface=True)
    i.meta["colors"] = {"white": "#efefed", "metal": "#b9bcbf"}
    W, D, H = i.W, i.D, i.H
    w = W - 0.016
    for y in (0.4 * H, 0.87 * H):
        plate(i, "y", y, 0.004, rounded(w - 0.004, D - 0.004, 0.028), "white")
        hollow(i, "y", y, 0.042, rounded(w, D, 0.03), rounded(w - 0.008, D - 0.008, 0.02, 2), "white")
    for s in SIDES:
        x = s * (W / 2 - 0.012)
        i.box(x, -0.01, 0.024, 0.036, 0.085, H - 0.085, "white")
        # the clamp for the edge of the desk
        i.box(x, -0.022, 0.024, 0.01, 0.03, 0.06, "white")
        i.box(x, 0, 0.022, 0.05, 0.03, 0.008, "white")
        i.cyl(x, 0.008, 0.008, 0.008, 0.006, 0.05, "metal")
        i.cyl(x, 0.008, 0.024, 0.024, 0.052, 0.006, "white")
        i.cyl(x, 0.008, 0.022, 0.022, 0, 0.009, "white")


def bollsidan(i):
    i.meta.update(surface=True)
    i.tags("table")
    i.meta["colors"] = {"white": "#f1f1ef"}
    W, D, H = i.W, i.D, i.H
    x, top = 0.25 * W, H - 0.02
    plate(i, "y", top, 0.02, rounded(W, D, 0.025), "white")
    i.box(x, 0, 0.24, 0.07, top - 0.014, 0.014, "white")
    i.box(x + 0.11, D / 2 - 0.09, 0.035, 0.09, top - 0.02, 0.02, "white")
    joint = 0.42
    i.box(x, 0, 0.056, 0.05, 0.03, joint - 0.03, "white")
    i.box(x, 0, 0.044, 0.038, joint, top - joint, "white")
    left, right = -0.4 * W, 0.4 * W
    i.box(0, 0, right - left, 0.05, 0.012, 0.022, "white")
    for a in (left, right):
        i.p("rbox", a, 0, 0.056, D, 0.002, 0.03, "white", round=0.3)
        for t in SIDES:
            i.cyl(a, t * (D / 2 - 0.03), 0.03, 0.03, 0, 0.004, "white")


def dagotto(i):
    i.tags("foot rest", "office")
    i.meta["colors"] = {"dark": "#1d1e20", "metal": "#c8ccd0"}
    W, D, H = i.W, i.D, i.H
    low, rise, thick, pipe = 0.034, 0.046, 0.012, 0.016
    i.p("shell", 0, 0, W, D, low, rise + thick, "dark", round=0.35, side=[[0, round(rise / (rise + thick), 4), 1], [1, 0, round(thick / (rise + thick), 4)]], plan=[[0, 0.88], [0.02, 0.95], [0.07, 1], [0.93, 1], [0.98, 0.95], [1, 0.88]])

    def board(z):
        return low + rise * (0.5 - z / D)

    top = H - pipe / 2
    # one bent tube a side: up through the board, over in a tall bow and down behind to the floor
    bow = [(0.085, board(0.085)), (0.045, 0.1), (0.005, 0.128), (-0.03, top - 0.002), (-0.06, top), (-0.085, top - 0.008), (-0.103, 0.118), (-0.112, 0.09), (-0.118, board(-0.118))]
    for s in SIDES:
        x = s * 0.19
        plate(i, "x", x, pipe, strip(bow, pipe), "metal")
        rod(i, (x, board(-0.118) + 0.004, -0.118), (x, 0, -0.14), pipe, "metal")
        i.cyl(s * 0.12, D / 2 - 0.014, 0.055, 0.021, 0, 0.021, "dark", axis="x")
    y, z = pipe / 2 + 0.0025, D / 2 - 0.014
    bar = [(-0.2, low + 0.002), (-0.197, 0.023), (-0.185, 0.0135), (-0.168, y), (0.168, y), (0.185, 0.0135), (0.197, 0.023), (0.2, low + 0.002)]
    plate(i, "z", z, pipe, strip(bar, pipe), "metal")


def stenerik(i):
    i.meta.update(mount="surface")
    i.tags("laptop", "plywood")
    i.meta["tags"] = [t for t in i.meta["tags"] if t != "bamboo"]
    i.meta["colors"] = {"white": "#f2f2f0", "wood": "#c9a27c"}
    W, D, H = i.W, i.D, i.H
    wide, thick = 0.052, 0.01
    back = -D / 2 + 0.006
    line = [(D / 2 - 0.05, 0.0055), (back + 0.022, 0.0055), (back + 0.007, 0.011), (back, 0.027), (back, H - 0.032), (back + 0.006, H - 0.013), (back + 0.022, H - 0.0055), (back + 0.04, H - 0.009), (D / 2 - 0.022, 0.072), (D / 2 - 0.01, 0.0725), (D / 2 - 0.005, 0.081)]
    for s in SIDES:
        x = s * (W - wide) / 2
        plate(i, "x", x, wide, strip(line, thick - 0.0025), "wood")
        plate(i, "x", x, wide - 0.003, strip(line, thick), "white")
    i.box(0, D / 2 - 0.0275, W, 0.055, 0.0015, 0.0075, "wood")
    i.box(0, D / 2 - 0.0275, W - 0.003, 0.052, 0.0005, 0.01, "white")


def lennart(i):
    i.tags("wire", "drawers", "laundry")
    i.meta["colors"] = {"white": "#f1f1ef", "accent": "#dcdedd", "dark": "#242424", "metal": "#dcdcda"}
    W, D, H = i.W, i.D, i.H
    bar = 0.013
    x, z = (W - bar) / 2, (D - bar) / 2
    for s in SIDES:
        i.box(s * x, z, bar, bar, 0, H, "white")
        i.box(s * x, -z, bar, bar, 0.03, H - 0.03, "white")
        i.cyl(s * x, -z + 0.009, 0.012, 0.03, 0, 0.03, "dark", axis="x")
    i.box(0, z, W - 2 * bar, bar, 0, bar, "white")
    plate_outer = rounded(W, D, 0, 1)
    hollow(i, "y", H - 0.016, 0.016, plate_outer, rounded(W - 0.03, D - 0.03, 0, 1), "white")
    i.box(0, 0, W - 0.03, D - 0.03, H - 0.01, 0.005, "accent")
    high, w = 0.108, W - 2 * bar - 0.012
    for k in range(3):
        y = 0.2 * H + k * 0.131
        b = i.bind(f"drawer_{3 - k}", "drawer")
        for s in SIDES:
            i.box(s * (x - 0.006), 0, 0.018, 2 * z, y + high - 0.02, 0.008, "white")
            i.box(s * (w / 2 - 0.0005), 0.004, 0.005, D - 0.032, y + 0.006, high - 0.03, "accent", bind=b)
        hollow(i, "z", z, bar, rounded(w, high, 0, 1, 0, y + high / 2), rounded(w - 0.022, high - 0.022, 0, 1, 0, y + high / 2), "white", bind=b)
        i.box(0, z, w - 0.02, 0.004, y + 0.01, high - 0.02, "accent", bind=b)
        i.box(0, 0.004, w - 0.008, D - 0.032, y + 0.004, 0.005, "accent", bind=b)
        i.box(0, -D / 2 + 0.02, w - 0.008, 0.005, y + 0.009, high - 0.033, "accent", bind=b)


def alex_cupboard(i):
    i.meta.update(surface=True)
    grey = "#5d5c5a"
    i.meta["colors"] = {"white": grey, "front": grey, "dark": "#232323"}
    W, D, H = i.W, i.D, i.H
    slab, foot = 0.018, 0.012
    for s, t in CORNERS:
        i.cyl(s * (W / 2 - 0.03), t * (D / 2 - 0.04), 0.028, 0.028, 0, foot, "dark")
    i.box(0, 0, W, D, H - slab, slab, "white")
    i.box(0, 0, W, D, foot, slab, "white")
    low, high = foot + slab, H - slab
    for s in SIDES:
        i.box(s * (W - slab) / 2, 0, slab, D, low, high - low, "white")
    i.box(0, -D / 2 + 0.006, W - 2 * slab, 0.008, low, high - low, "white")
    i.box(0, -0.02, W - 2 * slab, D - 0.06, (low + high) / 2, slab, "white")
    right = i.layout == "right hinge"
    b = i.bind("door", "right" if right else "left")
    e = (W - 2 * slab) / 2 - 0.0025
    a, c, m = low + 0.0025, high - 0.0025, (low + high) / 2
    cut = [(0, -0.075), (0.008, -0.062), (0.019, -0.04), (0.023, 0), (0.019, 0.04), (0.008, 0.062), (0, 0.075)]
    s = -1 if right else 1
    plate(i, "z", D / 2 - 0.01, 0.018, [(-s * e, a), (s * e, a), *[(s * (e - u), m + v) for u, v in cut], (s * e, c), (-s * e, c)], "front", bind=b)
    i.box(s * (e - 0.016), D / 2 - 0.021, 0.03, 0.003, m - 0.08, 0.16, "dark", bind=b)


# ---------------------------------------------------------------- outdoor


def fejan_table(i):
    i.meta.update(surface=True)
    i.tags("outdoor")
    i.meta["colors"] = {"white": "#f0f0ed", "dark": "#2a2a2a"}
    W, D, H = i.W, i.D, i.H
    plate(i, "y", H - 0.03, 0.03, rounded(W, D, 0.014, 2), "white")
    for s, t in CORNERS:
        i.cyl(s * (W / 2 - 0.016), t * (D / 2 - 0.016), 0.021, 0.021, 0.008, H - 0.038, "white")
        i.cyl(s * (W / 2 - 0.016), t * (D / 2 - 0.016), 0.022, 0.022, 0, 0.01, "dark")


def fejan_chair(i):
    i.tags("outdoor")
    i.meta["colors"] = {"white": "#f0f0ed"}
    W, D, H = i.W, i.D, i.H
    pipe, seat = 0.02, 0.44
    x, back, front = W / 2 - pipe / 2, -D / 2 + 0.0115, D / 2 - 0.0115
    for s in SIDES:
        rod(i, (s * (x - 0.012), H - 0.01, back), (s * (x - 0.012), seat - 0.02, back + 0.075), pipe, "white")
        rod(i, (s * (x - 0.012), seat - 0.02, back + 0.075), (s * (x - 0.012), 0.004, front), pipe, "white")
        rod(i, (s * (x - 0.034), seat - 0.02, front - 0.05), (s * (x - 0.034), 0.004, back), pipe, "white")
    i.cyl(0, front, 2 * x - 0.03, pipe, 0, pipe, "white", axis="x")
    i.cyl(0, back, 2 * x - 0.07, pipe, 0, pipe, "white", axis="x")
    plate(i, "y", seat - 0.018, 0.026, rounded(W - 0.004, 0.335, 0.035, 4, 0, front - 0.158), "white")
    i.p("loft", 0, back + 0.046, W - 0.02, 0.014, H - 0.18, 0.18, "white", tx=0, tz=back + 0.0005, tw=W - 0.02, td=0.014)


def moulded(i, w, d, z, low, rim, tops, foot, thick=0.013):
    """A moulded seat: an open bowl whose wall goes on up round the back. `tops` are the heights of the edge at 0, 30,
    60 ... degrees behind the middle of each side (negative: in front of it); the bowl has the same 12 corners."""
    i.p("lathe", 0, z, w, d, low, rim - low, "white", profile=[[0, 0], [foot, 0], [(1 + foot) / 2 + 0.03, 0.22], [1, 1], [0.95, 1], [foot, 0.42], [0, 0.34]])
    for s in SIDES:
        for (a, y), (b, v) in pairwise(tops):
            p, q = [(s * (w - thick) / 2 * cos(tau * c / 360), z - (d - thick) / 2 * sin(tau * c / 360)) for c in (a, b)]
            long, flat = hypot(q[0] - p[0], q[1] - p[1]) / 2 + 0.002, abs(q[0] - p[0]) >= abs(q[1] - p[1])
            if (flat and q[0] < p[0]) or (not flat and q[1] < p[1]):
                p, q, y, v = q, p, v, y
            turn = degrees(atan2(q[1] - p[1], q[0] - p[0]))
            i.p("poly", (p[0] + q[0]) / 2, (p[1] + q[1]) / 2, *((2 * long, thick) if flat else (thick, 2 * long)), rim - 0.012, max(y, v) - rim + 0.012, "white", axis="z" if flat else "x", rot=round(turn if flat else turn - 90, 2), pts=[[-0.5, -0.5], [0.5, -0.5], [0.5, round((v - rim + 0.012) / (max(y, v) - rim + 0.012) - 0.5, 4)], [-0.5, round((y - rim + 0.012) / (max(y, v) - rim + 0.012) - 0.5, 4)]])


def gronsta_legs(i, colour, seat, x, z, tx, tz, thick=0.036, **kw):
    for s, t in CORNERS:
        i.p("loft", s * x, t * z, thick * 0.6, thick * 0.6, 0, seat, colour, tx=s * tx, tz=t * tz, tw=thick, td=thick, **kw)


def gronsta_seat(i):
    i.tags("garden chair", "indoor")
    i.meta["colors"] = {"white": "#f0efea", "wood": "#5e4332"}
    W, D, H = i.W, i.D, i.H
    arms = "arm" in i.meta["family"]
    seat = 0.42
    gronsta_legs(i, "wood", seat + 0.01, W / 2 - 0.02, D / 2 - 0.02, 0.14, 0.1)
    if arms:
        moulded(i, W, D - 0.01, 0, seat, 0.5, ((-60, 0.5), (-30, 0.57), (0, 0.63), (30, 0.685), (60, 0.768), (90, H)), 0.6)
    else:
        # One sheet, seen from the side: nearly flat under the seat, then up in a curve into the back.
        side = [(0, H - 0.06, H), (0.03, H - 0.16, H - 0.02), (0.07, 0.6, 0.74), (0.11, 0.53, 0.64), (0.16, 0.475, 0.54), (0.24, 0.435, 0.478), (0.36, seat, 0.446), (0.6, seat, 0.442), (0.84, seat + 0.004, 0.45), (0.95, seat + 0.006, 0.448), (1, seat + 0.002, 0.436)]
        h = H - seat
        i.p("shell", 0, 0, W - 0.06, D - 0.01, seat, h, "white", round=0.45, side=[[a, round((b - seat) / h, 4), round((c - seat) / h, 4)] for a, b, c in side], plan=[[0, 0.62], [0.015, 0.76], [0.04, 0.85], [0.1, 0.92], [0.25, 1], [0.6, 1], [0.85, 0.94], [0.95, 0.8], [1, 0.6]])


def gronsta_stool(i):
    i.tags("bar stool")
    i.meta["colors"] = {"white": "#f0efea", "wood": "#8f5f45"}
    W, D, H = i.W, i.D, i.H
    seat = 0.625
    lx, lz, tx, tz = W / 2 - 0.017, D / 2 - 0.017, 0.105, 0.095
    gronsta_legs(i, "wood", seat, lx, lz, tx, tz, 0.034)
    y, h = 0.24 * H, 0.032
    share = y / seat
    x, z = lx + (tx - lx) * share, lz + (tz - lz) * share
    for s, t in CORNERS:
        up = (y + h + 0.014) / seat
        i.p("loft", s * (x + 0.002), t * (z + 0.002), 0.034, 0.034, y - 0.014, h + 0.028, "white", tx=s * (lx + (tx - lx) * up), tz=t * (lz + (tz - lz) * up))
        i.cyl(s * tx, t * tz, 0.042, 0.042, seat - 0.03, 0.035, "white")
    for s in SIDES:
        i.box(0, s * z, 2 * x - 0.03, 0.014, y, h, "white")
        i.box(s * x, 0, 0.014, 2 * z - 0.03, y, h, "white")
    moulded(i, W - 0.02, 0.4, -0.01, seat - 0.005, 0.668, ((0, 0.67), (30, 0.705), (60, 0.752), (90, H)), 0.62)


def nammaro_screen(i):
    i.tags("privacy", "divider")
    i.meta["colors"] = {"wood": "#8a5a42", "dark": "#2b2725"}
    W, D, H = i.W, i.D, i.H
    pitch = W / 19.5
    for k in range(20):
        i.box(-W / 2 + (k + 0.25) * pitch, 0, pitch * 0.5, 0.032, 0.05, H - 0.05, "wood")
    for y in (0.17, 0.54, 0.86):
        i.cyl(0, 0, W - 0.004, 0.012, y * H, 0.012, "dark", axis="x")
    for x in (-0.27 * W, 0.27 * W):
        i.box(x, 0, 0.042, D, 0, 0.034, "wood")
        i.box(x, 0.03, 0.042, 0.026, 0.034, 0.24, "wood")
        i.box(x, -0.03, 0.042, 0.026, 0.034, 0.24, "wood")


def slatted(i, w, d, top, count, along, thick=0.022, edge=0.05, fill=0.72, seam=False):
    """A garden top: frame boards round a row of slats that run `along` x or z."""
    for s in SIDES:
        i.box(0, s * (d - edge) / 2, w, edge, top - thick, thick, "wood")
        i.box(s * (w - edge) / 2, 0, edge, d - 2 * edge, top - thick, thick, "wood")
    long = (w if along == "z" else d) - 2 * edge
    pitch = long / count
    for k in range(count):
        a = (k + 0.5) * pitch - long / 2
        if along == "z":
            i.box(a, 0, pitch * fill, d - 2 * edge, top - thick, thick - 0.001, "wood")
        else:
            i.box(0, a, w - 2 * edge, pitch * fill, top - thick, thick - 0.001, "wood")


def nammaro_seat(i):
    i.meta.update(surface=False)
    i.tags("outdoor")
    i.meta["colors"] = {"wood": "#9a6448"}
    W, D, H = i.W, i.D, i.H
    leg = 0.05
    slatted(i, W, D, H, 9, "x", edge=0.06, fill=0.84)
    for s, t in CORNERS:
        i.box(s * (W - leg) / 2, t * (D - leg) / 2, leg, leg, 0, H - 0.022, "wood")
    for y, h, back in ((H - 0.082, 0.06, 0.004), (0.12 * H, 0.055, 0.012)):
        for s in SIDES:
            i.box(0, s * (D / 2 - back - 0.012), W - 2 * leg, 0.024, y, h, "wood")
            i.box(s * (W / 2 - back - 0.012), 0, 0.024, D - 2 * leg, y, h, "wood")


def nammaro_table(i):
    i.meta.update(surface=True)
    i.tags("outdoor")
    W, D, H = i.W, i.D, i.H
    if W == D:
        return nammaro_round(i)
    i.meta["colors"] = {"wood": "#a06a4e", "dark": "#2b2320"}
    big, leg = W > 1, 0.05
    slatted(i, W, D, H, 18 if big else 10, "z", fill=0.74)
    for s, t in CORNERS:
        i.box(s * (W - leg) / 2, t * (D - leg) / 2, leg, leg * 0.8 if big else leg, 0, H - 0.022, "wood")
    for s in SIDES:
        i.box(0, s * (D / 2 - 0.016), W - 2 * leg, 0.024, H - 0.072, 0.05, "wood")
        i.box(s * (W / 2 - 0.016), 0, 0.024, D - 2 * leg, H - 0.072, 0.05, "wood")
        if big:
            i.box(s * (W / 2 - 0.025), 0, 0.034, D - 2 * leg, 0.05, 0.04, "wood")
            rod(i, (s * (W / 2 - 0.03), 0.062, 0), (s * 0.24, H - 0.03, 0), 0.036, "wood")
            i.box(s * 0.014, 0, 0.026, D - 2 * 0.05, H - 0.024, 0.024, "wood")
    if big:
        i.box(0, 0, 0.26, D - 0.1, H - 0.05, 0.026, "wood")
        i.cyl(0, 0, 0.042, 0.042, H - 0.01, 0.01, "dark")
    return None


def nammaro_round(i):
    i.meta["colors"] = {"wood": "#7d5f45", "dark": "#241d18"}
    R, H = i.W / 2, i.H
    thick = 0.024
    ring(i, R, 0.06, H - thick, thick, "wood")
    count, inner = 15, R - 0.055
    pitch = 2 * inner / count
    for k in range(count):
        x = (k + 0.5) * pitch - inner
        i.box(x, 0, pitch * 0.72, 2 * sqrt(inner * inner - x * x) + 0.01, H - thick, thick - 0.001, "wood")
    i.box(0, 0, 2 * R - 0.1, 0.07, H - thick - 0.003, thick + 0.003, "wood")
    i.cyl(0, 0, 0.05, 0.05, H - 0.006, 0.006, "dark")
    reach = R * 0.94 / sqrt(2)
    crossed(i, reach, 0.05, 0.012, 0.045, "wood")
    crossed(i, reach * 0.86, 0.05, H - thick - 0.042, 0.042, "wood")
    for s, t in CORNERS:
        i.box(s * (reach - 0.022), t * (reach - 0.022), 0.05, 0.05, 0, 0.014, "dark")
        for a, turn in ((reach * 0.8, 45), (0.07, 45)):
            i.box(s * a, t * a, 0.05, 0.05, 0.057, H - thick - 0.099, "wood", rot=turn)


def tanebro(i):
    i.meta.update(surface=True)
    i.meta["colors"] = {"white": "#e2dcd0"}
    W, H = i.W, i.H
    i.disc(1, 0.975, 0.025, "white")
    line = [(0.035, 0.976), (0.05, 0.72), (0.12, 0.5), (0.25, 0.345), (0.39, 0.235), (0.44, 0.13), (0.455, 0)]
    pipe = 0.016
    for s, t in CORNERS:
        at = [(r * W / sqrt(2), y * H) for r, y in line]
        for (a, y), (b, v) in pairwise(at):
            i.p("loft", s * b, t * b, pipe, pipe, v, y - v, "white", tx=s * a, tz=t * a)


def utsadd(i):
    i.tags("pet")
    i.meta["colors"] = {"wood": "#c09468", "accent": "#ad8056"}
    W, D, H = i.W, i.D, i.H
    wall, r, gap = 0.032, 0.09, 0.2
    plate(i, "y", 0, 0.026, rounded(W - 0.03, D - 0.03, r - 0.015, 4), "wood")
    rows = 11
    for k in range(rows):
        y, h = k * (H - 0.016) / rows, (H - 0.016) / rows
        shrink = 0.007 if k % 2 else 0.002
        w, d = W - shrink - 0.03 * (1 - k / rows), D - shrink - 0.03 * (1 - k / rows)
        c = "wood" if k % 2 == 0 else "accent"
        outer, inner = rounded(w, d, r), rounded(w - 2 * wall, d - 2 * wall, r - wall, 2)
        # counter-clockwise from the back right; the front is +z, where the wall is low in the middle
        open_at = gap + 0.075 * ((k - 4) / 6) ** 2 if k > 3 else 0.0001
        out = [*outer[6:], *outer[:6]]
        ins = [*inner[4:], *inner[:4]]
        plate(i, "y", y, h, [(-open_at, d / 2), *out, (open_at, d / 2), (open_at, d / 2 - wall), *reversed(ins), (-open_at, d / 2 - wall)], c)
    y = H - 0.018
    outer, inner = rounded(W, D, r), rounded(W - 0.084, D - 0.084, r - 0.04, 2)
    plate(i, "y", y, 0.018, [(-0.28, D / 2), *outer[6:], *outer[:6], (0.28, D / 2), (0.28, D / 2 - 0.042), *reversed([*inner[4:], *inner[:4]]), (-0.28, D / 2 - 0.042)], "wood")
    i.box(0, D / 2 - 0.021, 0.42, 0.04, 4 * (H - 0.016) / rows, 0.012, "wood")


# ---------------------------------------------------------------- plants


def stand(i):
    i.meta.update(surface=True)
    i.tags("stand", "planter", "plant", "flower pot")


def daksjus(i):
    stand(i)
    i.meta["colors"] = {"wood": "#cfa273", "accent": "#c39463"}
    W, H = i.W, i.H
    if H < 0.4:
        post = 0.022
        a = (W - post) / 2
        for s, t in CORNERS:
            i.cyl(s * a, t * a, post, post, 0, H, "wood")
        crossed(i, a - 0.004, 0.014, 0.3 * H, 0.12 * H, "accent")
        return
    post = 0.022
    low, high = W / 2 - post / 2, 0.085
    for s, t in CORNERS:
        i.p("loft", s * low, t * low, post, post, 0, H, "wood", tx=s * high, tz=t * high)
    for y, r, count in ((0.13 * H, 0.17, 9), (0.93 * H, 0.088, 5)):
        at = low + (high - low) * y / H
        crossed(i, at, 0.014, y - 0.01, 0.028, "accent")
        i.box(0, 0, 2 * r - 0.02, 0.016, y + 0.006, 0.013, "accent")
        round_slats(i, r, count, 0.84, y + 0.018, 0.01, "wood")


def langnabb(i):
    stand(i)
    i.meta["colors"] = {"white": "#f0f0e6"}
    W, H = i.W, i.H
    wire = 0.007
    ring(i, W / 2, wire, 0, wire, "white")
    i.turn([[0, 0], [0.97, 0], [1, 0.08], [1, 1], [0.96, 1], [0.95, 0.14], [0, 0.14]], "white", 0.87, 0.875, 0.125)
    for k in range(3):
        a = tau * (k / 3 + 0.25)
        r = W * 0.43 - wire
        i.p("loft", (W / 2 - wire / 2) * cos(a), (W / 2 - wire / 2) * sin(a), wire, wire, 0.004, 0.04, "white", tx=r * cos(a), tz=r * sin(a))
        i.cyl(r * cos(a), r * sin(a), wire, wire, 0.043, H * 0.89 - 0.043, "white")


def satsumas(i):
    i.meta.update(surface=True)
    i.meta["colors"] = {"wood": "#cf9c6c", "white": "#f1f1ee"}
    W, D, H = i.W, i.D, i.H
    post = 0.024
    x, z = (W - post) / 2 - 0.004, (D - post) / 2
    for s, t in CORNERS:
        i.cyl(s * x, t * z, post, post, 0, H, "wood")
    w, d = W - 0.02, 2 * z - post + 0.006
    y, r = 0.895 * H, d / 2

    def oval(w, r, n):
        half = w / 2 - r
        return arc(r, -0.25, 0.25, n, half) + arc(r, 0.25, 0.75, n, -half)

    plate(i, "y", y, 0.006, oval(w - 0.004, r - 0.002, 9), "white")
    hollow(i, "y", y, 0.085 * H, oval(w, r, 5), oval(w - 0.012, r - 0.006, 5), "white")
    for s in SIDES:  # the tray lies on a rail between the posts
        i.box(s * x, 0, 0.018, 2 * z - post + 0.006, y - 0.02, 0.02, "wood")
    shelf = 0.6 * H
    for s in SIDES:
        i.box(0, s * z, 2 * x - post + 0.006, 0.018, shelf, 0.024, "wood")
        i.box(s * x, 0, 0.018, 2 * z - post + 0.006, 0.44 * H, 0.03, "wood")
        i.box(s * (x - 0.03), 0, 0.02, 2 * z - 0.01, shelf + 0.006, 0.014, "wood")
    for k in range(12):
        i.box((k - 5.5) * (2 * x - 0.11) / 12, 0, 0.022, 2 * z - 0.01, shelf + 0.008, 0.012, "wood")


def nypon(i):
    i.meta.update(mount="surface")
    i.tags("plant", "pot", "planter")
    i.meta["colors"] = {"body": "#868b8b"}
    i.turn([[0, 0], [0.86, 0], [0.89, 0.03], [0.93, 0.46], [0.965, 0.475], [1, 1], [0.94, 1], [0.84, 0.08], [0, 0.08]], "body")


def ragkorn(i):
    i.tags("flower pot", "planter", "indoor")
    i.meta["colors"] = {"pot": "#c4a073", "dark": "#2e2a25"}
    H, R = i.H, i.W / 2 - 0.003

    def wide(y):
        """The radius at a height (share of H): a narrow foot, full width at 0.7."""
        points = ((0, 0.72), (0.2, 0.83), (0.4, 0.92), (0.6, 0.985), (0.7, 1), (0.85, 0.985), (1, 0.95))
        for (a, r), (b, q) in pairwise(points):
            if y <= b:
                return R * (r + (q - r) * (y - a) / (b - a))
        return R * 0.95

    def turned(y, h, w, c="pot", **kw):
        i.p("lathe", 0, 0, 2 * w, 2 * w, y * H, h * H, c, **kw)

    # a mouth in front and one behind: two cut-out handles
    low, high, half = 0.71, 0.875, 0.075
    turned(0, low, R, profile=[*[[0, 0]], *[[round(wide(a) / R, 4), round(a / low, 4)] for a in (0, 0.2, 0.4, 0.6, low)], [0.92, 1], [0.85, 0.5], [0.66, 0.06], [0, 0.06]])
    r = wide(0.8)
    for s in (0, 0.5):
        a, b = s - 0.25 + half, s + 0.25 - half
        plate(i, "y", low * H, (high - low) * H, arc(r, a, b, 7) + arc(r - 0.014, b, a, 7), "pot")
    ring(i, wide(0.94), 0.014, high * H, (1 - high) * H, "pot")
    for s in SIDES:
        for t in SIDES:
            a = tau * (0.25 * s + (half + 0.002) * t)
            i.cyl((r - 0.007) * cos(a), (r - 0.007) * sin(a), 0.02, 0.02, (low - 0.015) * H, (high - low + 0.03) * H, "dark")
    # the weave: dark strands climb around it and cross dark rows, so the cane shows as short dashes
    n, thick = 15, 0.007
    for k in range(n):
        end = k / n + 0.13
        open_here = abs((end + 0.035) % 0.5 - 0.25) < half + 0.02
        for y, v, start, stop in ((0.004, 0.37, 0, 0.065), (0.37, low if open_here else high, 0.065, 0.13 if open_here else 0.16)):
            a, b = tau * (k / n + start), tau * (k / n + stop)
            p, q = min(wide(y) + 0.002, R - 0.001), min(wide(v) + 0.002, R - 0.001)
            i.p("loft", p * cos(a), p * sin(a), thick, thick, y * H, (v - y) * H, "dark", tx=q * cos(b), tz=q * sin(b))
    for y in (*[0.055 + 0.0765 * k for k in range(9)], 0.935):
        ring(i, min(wide(y) + 0.001, R), 0.009, y * H, 0.014 * H, "dark")


#: family -> recipe(item); used instead of the shared recipe
PRODUCTS = {
    "ronninge_serving_trolley": ronninge,
    "ledsjo_vanity_light_bar": ledsjo,
    "hamnfyr_ceiling": hamnfyr,
    "karrnocka_ceiling": karrnocka,
    "vidja_floor_light": vidja,
    "tokabo_mushroom_lamp": tokabo,
    "tarnaby_table_lamp": tarnaby,
    "fjallbo_metal_tv_bench": fjallbo,
    "kallax_raised_tv_bench": kallax_raised,
    "brimnes_tv_drawer_unit": brimnes_tv,
    "kallax_cube_range_desk": kallax_desk,
    "torald_compact_desk": torald,
    "vattenkar_shelf": vattenkar,
    "bollsidan_laptop_table": bollsidan,
    "dagotto_desk_footrest": dagotto,
    "stenerik_laptop_riser": stenerik,
    "lennart_wire_drawer_tower": lennart,
    "alex_office_cupboard": alex_cupboard,
    "fejan_cafe_table": fejan_table,
    "fejan_chair": fejan_chair,
    "gronsta_armchair": gronsta_seat,
    "gronsta_chair": gronsta_seat,
    "gronsta_counter_stool": gronsta_stool,
    "nammaro_garden_screen": nammaro_screen,
    "nammaro_garden_seat": nammaro_seat,
    "nammaro_garden_table": nammaro_table,
    "tanebro_side_table": tanebro,
    "utsadd_woven_dog_bed": utsadd,
    "daksjus_plant_stand": daksjus,
    "langnabb_plant_stand": langnabb,
    "satsumas_plant_bench": satsumas,
    "nypon_tapered_planter": nypon,
    "ragkorn_basket_planter": ragkorn,
}
#: family or item id -> {role: "#rrggbb"}, laid over the recipe's own colours
COLOURS = {}
