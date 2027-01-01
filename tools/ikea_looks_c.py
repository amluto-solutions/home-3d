"""UK recipes drawn from the product itself, part c. Metres, x and z from the centre, y upwards, front at +z."""

# ruff: noqa: E501

from math import atan2, cos, degrees, hypot, pi, sin

from ikea_product_shapes import WHITE, framed, knob, plate, rod
from ikea_shapes import SIDES, shelves

CORNERS = [(s, t) for s in SIDES for t in SIDES]


def band(i, axis, at, deep, path, thick, colour, **kw):
    """A bent tube in one flat part: a line of at most 12 points made `thick` wide and pushed `deep` along the axis."""
    left, right = [], []
    for n, (u, v) in enumerate(path):
        (pu, pv), (qu, qv) = path[max(n - 1, 0)], path[min(n + 1, len(path) - 1)]
        a, b = (u - pu, v - pv), (qu - u, qv - v)
        la, lb = hypot(*a) or 1, hypot(*b) or 1
        du, dv = a[0] / la + b[0] / lb, a[1] / la + b[1] / lb
        long = hypot(du, dv)
        # At a bend the two edges meet further out, so that the tube stays equally thick.
        half = thick / 2 / (long / 2 if 0 < n < len(path) - 1 else 1)
        du, dv = du / long * half, dv / long * half
        left.append((u - dv, v + du))
        right.append((u + dv, v - du))
    plate(i, axis, at, deep, left + right[::-1], colour, **kw)


def arc(u, v, r, start, end, count):
    """Points on a circle, angles in degrees."""
    steps = [(start + (end - start) * k / (count - 1)) * pi / 180 for k in range(count)]
    return [(u + r * cos(a), v + r * sin(a)) for a in steps]


def slant(i, a, b, thick, colour):
    """A straight bar between two points at any slope: a flat part turned towards its end."""
    (x, y, z), (tx, ty, tz) = a, b
    along, turn = hypot(tx - x, tz - z), degrees(atan2(tz - z, tx - x))
    n = thick / 2 * hypot(along, ty - y) / along
    flat = abs(tx - x) >= abs(tz - z)
    line = [(-along / 2, y - n), (along / 2, ty - n), (along / 2, ty + n), (-along / 2, y + n)]
    u, v, rise = (x + tx) / 2, (z + tz) / 2, [p[1] for p in line]
    low, h = min(rise), max(rise) - min(rise)
    pts = [[round(p / along, 4), round((q - low) / h - 0.5, 4)] for p, q in line]
    w, d = (along, thick) if flat else (thick, along)
    i.p("poly", u, v, w, d, low, h, colour, axis="z" if flat else "x", pts=pts, rot=round(turn if flat else turn - 90, 2))


def soft(i, x, z, w, d, y, h, colour, bend=0.3, **kw):
    i.p("rbox", x, z, w, d, y, h, colour, round=bend, **kw)


# ---------------------------------------------------------------------------- sofas


def landskrona(i):
    if i.W < 1.9:
        from gen_ikea_next import couch

        return couch(i, "LANDSKRONA")
    i.tags("sofa", "couch", "settee")
    i.meta["colors"] = {"fabric": "#5d5b60", "cushion": "#47454a", "wood": "#d3a670"}
    W, D, H = i.W, i.D, i.H
    arm, base, seat = 0.125, 0.15, 0.44
    for s, t in CORNERS:
        x, z = s * (W / 2 - 0.1), t * (D / 2 - 0.09)
        i.cyl(x, z, 0.04, 0.04, 0, 0.07, "wood")
        i.cyl(x, z, 0.04, 0.04, 0.07, base - 0.07, "cushion")
    inner = W - 2 * arm
    i.box(0, 0, inner, D - 0.02, base, 0.145, "fabric")
    for s in SIDES:
        soft(i, s * (W - arm) / 2, 0, arm, D, base, 0.49, "fabric", 0.16)
    soft(i, 0, -D / 2 + 0.07, inner, 0.14, base, 0.49, "fabric", 0.16)
    w = inner / 2
    z, deep = -D / 2 + 0.245, D - 0.16
    face, low = z + 0.1, seat - 0.005
    for s in SIDES:
        soft(i, s * w / 2, D / 2 - deep / 2, w - 0.005, deep, 0.29, seat - 0.29, "fabric", 0.35)
        soft(i, s * w / 2, z, w - 0.005, 0.2, low, H - low, "fabric", 0.35)
        for k in (-1, 0, 1):  # the seams between the tufts
            x = s * w / 2 + k * w * 0.235
            i.box(x, 0.11, 0.007, D - 0.45, seat - 0.004, 0.0055, "cushion")
            i.box(x, face - 0.002, 0.007, 0.006, low + 0.07, H - low - 0.13, "cushion")
        for v in (-0.04, 0.16):
            i.box(s * w / 2, v + 0.05, w - 0.13, 0.007, seat - 0.004, 0.0055, "cushion")
        for y in (0.56, 0.665):
            i.box(s * w / 2, face - 0.002, w - 0.13, 0.006, y, 0.007, "cushion")


def saltmyran(i):
    i.tags("sofa", "couch", "settee")
    i.meta["colors"] = {"fabric": "#708695", "dark": "#1e1e1e"}
    W, D, H = i.W, i.D, i.H
    arm, out, low = 0.12, W / 2 - 0.022, 0.145
    for s, t in CORNERS:
        i.cyl(s * (W / 2 - 0.0175), t * (D / 2 - 0.055), 0.035, 0.035, 0, 0.24, "dark")
    top = 0.6
    for s in SIDES:
        mid = s * (out - arm / 2)
        crown = arc(mid, top - arm / 2, arm / 2, 0, 180, 11)
        plate(i, "z", 0, D, [(mid + arm / 2, low), *crown, (mid - arm / 2, low)], "fabric")
    inner = 2 * (out - arm)
    i.box(0, -0.02, inner, D - 0.06, low, 0.11, "fabric")
    f, b = D / 2, -D / 2
    seat = [(b + 0.06, 0.25), (f - 0.035, 0.25), (f - 0.012, 0.262), (f - 0.004, 0.29), (f - 0.004, 0.385), (f - 0.018, 0.413), (f - 0.05, 0.427), (b + 0.3, 0.432), (b + 0.06, 0.432)]
    plate(i, "x", 0, inner, seat, "fabric")
    soft(i, 0, b + 0.05, inner, 0.1, low, 0.47, "fabric", 0.3)
    back = [(b + 0.09, 0.42), (f - 0.5, 0.42), (f - 0.495, 0.47), (b + 0.215, 0.725), (b + 0.195, 0.757), (b + 0.165, H), (b + 0.12, H), (b + 0.085, 0.755), (b + 0.07, 0.72)]
    plate(i, "x", 0, inner - 0.01, back, "fabric")


def valnas(i):
    i.tags("sofa", "couch", "settee")
    i.meta["colors"] = {"fabric": "#e8dec9", "wood": "#c99d62", "metal": "#b9975c"}
    W, D, H = i.W, i.D, i.H
    low, roll = 0.14, 0.24
    for s, t in CORNERS:
        x, z = s * (W / 2 - 0.14), t * (D / 2 - 0.1)
        i.p("loft", x, z, 0.032, 0.032, 0.02, low - 0.02, "wood", tw=0.056, td=0.056)
        i.cyl(x, z, 0.034, 0.034, 0, 0.022, "metal")
    base = W - 0.14
    soft(i, 0, 0, base, D - 0.03, low, 0.19, "fabric", 0.12)
    inner = W - 2 * roll + 0.03
    arms = D - 0.15
    for s in SIDES:
        x = s * (W - roll) / 2
        i.cyl(x, -0.06, roll, arms, 0.6 - roll, roll, "fabric", axis="z")
        i.cyl(x, -0.06 + arms / 2, roll * 0.62, 0.016, 0.6 - roll * 0.81, roll * 0.62, "fabric", axis="z")
        i.box(s * (W / 2 - 0.145), -0.06, 0.15, arms - 0.02, 0.32, 0.16, "fabric")
        # The seat cushions reach round the front of the arms.
        soft(i, s * W / 4, D / 2 - 0.09, W / 2 - 0.004, 0.18, 0.322, 0.16, "fabric", 0.4)
        soft(i, s * inner / 4, 0.1, inner / 2 - 0.004, D - 0.2, 0.322, 0.168, "fabric", 0.35)
        wide = inner / 2 + 0.05
        soft(i, s * wide / 2, -D / 2 + 0.2, wide - 0.002, 0.24, 0.45, H - 0.45, "fabric", 0.24)
    soft(i, 0, -D / 2 + 0.06, inner, 0.12, 0.3, 0.5, "fabric", 0.3)


# ---------------------------------------------------------------------------- racks, shelves, trolleys


def stadium(i, axis, at, deep, half_u, half_v, tube, colour, v=0.0):
    """A closed tube loop with two round ends, longest along u, from two halves."""
    r, k = min(half_u, half_v) - tube / 2, max(half_u, half_v) - min(half_u, half_v)
    for s in SIDES:
        bend = [(s * (k + r * sin(a)), r * cos(a)) for a in [pi * n / 9 for n in range(10)]]
        line = [(0, r), *bend, (0, -r)]
        if half_v > half_u:
            line = [(b, a) for a, b in line]
        band(i, axis, at, deep, [(a, b + v) for a, b in line], tube, colour)


def alganas(i):
    i.tags("shoe rack", "footwear")
    W, D, H = i.W, i.D, i.H
    i.meta["colors"] = {"dark": "#1c1c1c"}
    tube, wire = 0.014, 0.004
    stadium(i, "y", 0, 0.018, W / 2, D / 2, 0.018, "dark")
    for s in SIDES:
        i.cyl(s * (W / 2 - 0.011), 0, 0.022, 0.022, 0, 0.53, "dark")
    half, r = W / 2 - 0.022, 0.118
    deep, rise = 0.074, 0.087  # of half a tray: outwards and upwards
    for y in (0.2, 0.348, 0.496):

        def at(u, v, mid=y):
            return u, mid - v * rise, v * deep

        for v in SIDES:
            rod(i, at(-half + r, v), at(half - r, v), tube, "dark")
        for s in SIDES:
            turns = [(s * (half - r + r * sin(k * pi / 4)), cos(k * pi / 4)) for k in range(5)]
            for p, q in zip(turns, turns[1:]):
                slant(i, at(*p), at(*q), tube, "dark")
        for v in (-0.35, 0.35):
            rod(i, at(-half + 0.01, v), at(half - 0.01, v), wire, "dark")
        for k in range(6):
            u = (k - 2.5) * 0.1
            slant(i, at(u, -1), at(u, 1), wire, "dark")


def baggebo_shelving(i):
    i.tags("shelving", "storage")
    i.meta["colors"] = {"white": "#f4f4f2"}
    W, D, H = i.W, i.D, i.H
    post = 0.018
    for s, t in CORNERS:
        i.box(s * (W - post) / 2, t * (D - post) / 2, post, post, 0, H, "white")
    for y in (0.13, 0.41, 0.69, 1):
        y = y * H - 0.016
        for s in SIDES:
            i.box(0, s * (D - 0.012) / 2, W - 2 * post, 0.012, y, 0.016, "white")
            i.box(s * (W - 0.012) / 2, 0, 0.012, D - 2 * post, y, 0.016, "white")
        i.box(0, 0, 0.012, D - 0.024, y + 0.002, 0.01, "white")
        for k in (-2, -1, 0, 1, 2):
            i.box(0, k * 0.039, W - 0.024, 0.0025, y + 0.012, 0.0025, "white")
    low, high = 0.41 * H, 0.69 * H - 0.01
    for s in SIDES:
        i.box(s * 0.09, -D / 2 + 0.006, 0.006, 0.004, low, high - low, "white")
    for k in range(7):
        i.box(0, -D / 2 + 0.006, 0.174, 0.003, low + (k + 0.7) * (high - low) / 7.5, 0.004, "white")
    for k in (-1, 0, 1):
        i.box(k * 0.045, -D / 2 + 0.0055, 0.003, 0.003, low, high - low, "white")


def fargsattare(i):
    i.tags("shelving", "storage")
    i.meta.update(mount="wall", wall_y=1.25, surface=False)
    i.meta["colors"] = {"body": "#1f8045"}
    W, D, H = i.W, i.D, i.H
    tube = 0.012
    for s in SIDES:
        x = s * (W - tube) / 2
        stadium(i, "x", x, tube, D / 2, H / 2, tube, "body", H / 2)
        for y in (0.335, 0.665):
            i.cyl(x, 0, 0.008, D - tube, y * H, 0.008, "body", axis="z")
        for y in (0.17, 0.83):
            i.cyl(x - s * 0.027, -D / 2 + 0.003, 0.065, 0.006, y * H - 0.0325, 0.065, "body", axis="z")
    for y in (0.17, 0.5, 0.83):
        i.box(0, 0, W - 0.012, D - 0.008, y * H - 0.007, 0.014, "body")


def gullhult(i):
    i.tags("shelving", "storage")
    i.meta.update(mount="wall", wall_y=1.25, surface=False)
    i.meta["colors"] = {"dark": "#1c1c1c", "wood": "#a0704c"}
    W, D, H = i.W, i.D, i.H
    wire = 0.005
    for k in range(7):
        end = k in (0, 6)
        t = 0.008 if end else wire
        z, u, c = (k - 3) * (D - 0.008) / 6, W / 2 - t / 2, 0.012
        for s in SIDES:
            loop = [(0, t / 2), (s * (u - c), t / 2), (s * u, c + t / 2), (s * u, H - c - t / 2), (s * (u - c), H - t / 2), (0, H - t / 2)]
            band(i, "z", z, t, loop, t, "dark")
    for s in SIDES:
        for y in (0.13, 0.33, 0.67, 0.87):
            i.cyl(s * (W / 2 - 0.006), 0, wire, D, y * H, wire, "dark", axis="z")
    for x in (-0.09, 0, 0.09):
        for y in (0.005, H - 0.01):
            i.cyl(x, 0, wire, D, y, wire, "dark", axis="z")
    i.box(0, 0, W - 0.014, D - 0.012, 0.48 * H - 0.008, 0.016, "wood")


def svenshult(i):
    i.tags("shelving", "storage")
    i.meta.update(mount="wall", wall_y=1.25, surface=True)
    i.meta["colors"] = {"dark": "#6f725f"}
    W, D, H = i.W, i.D, i.H
    for k in range(7):
        t = 0.008 if k in (0, 6) else 0.004
        u, c, mid, end = W / 2 - 0.004, 0.03, H / 2, 0 if k in (0, 6) else 0.004
        line = [(-u, end), (-u, mid - c), (-u + c * 0.3, mid - c * 0.3), (-u + c, mid), (u - c, mid), (u - c * 0.3, mid + c * 0.3), (u, mid + c), (u, H - end)]
        band(i, "z", (k - 3) * (D - 0.008) / 6, t, line, t, "dark")
    for s in SIDES:
        x = s * (W / 2 - 0.004)
        i.cyl(x, 0, 0.008, D, 0 if s < 0 else H - 0.008, 0.008, "dark", axis="z")
        for k in (1, 2, 3):
            i.cyl(x, 0, 0.004, D - 0.004, H / 2 + s * k * 0.042 - 0.002, 0.004, "dark", axis="z")
    for k in range(13):
        i.cyl((k - 6) * 0.044, 0, 0.004, D - 0.004, H / 2 - 0.002, 0.004, "dark", axis="z")


def grafjallet(i):
    i.tags("coat rail", "clothes")
    i.meta["colors"] = {"dark": "#2b2b2b"}
    W, D, H = i.W, i.D, i.H
    tube, x = 0.02, W / 2 - 0.03
    r = D / 2 - 0.015 - tube / 2
    top = H - 0.018
    for s in SIDES:
        bend = arc(0, top - r - tube / 2, r, 0, 180, 10)
        band(i, "x", s * x, tube, [(r, 0.006), *bend, (-r, 0.006)], tube, "dark")
        i.cyl(s * x, 0, 0.014, 2 * r, 0.52 * H, 0.014, "dark", axis="z")
        for y in (0.1, 0.27):
            i.cyl(s * x, 0, 0.014, 2 * r, y * H - 0.014, 0.014, "dark", axis="z")
        for t in SIDES:
            i.cyl(s * x, t * r, 0.03, 0.03, 0, 0.008, "dark")
            i.cyl(0, t * r, 2 * x, 0.014, 0.27 * H - 0.014, 0.014, "dark", axis="x")
    i.cyl(0, 0, W, 0.02, H - 0.02, 0.02, "dark", axis="x")
    i.box(0, 0, 2 * x - 0.01, 2 * r + 0.01, 0.27 * H, 0.008, "dark")
    for k in range(6):
        i.cyl(0, (k - 2.5) * 2 * r / 5, 2 * x, 0.011, 0.1 * H - 0.01, 0.011, "dark", axis="x")


def nissafors(i):
    i.tags("trolley", "cart", "wheels")
    W, D, H = i.W, i.D, i.H
    big = D > 0.25
    i.meta["colors"] = {"white": "#c3b8ad" if big else "#f2f2f2", "dark": "#1c1c1d", "metal": "#8d8f91"}
    post = 0.019
    x, z = (W - post) / 2, (D - post) / 2
    for s in SIDES:
        handle, rolls = big or s < 0, big or s > 0
        low, high = 0.07 if rolls else 0, H if handle else 0.945 * H
        for t in SIDES:
            i.box(s * x, t * z, post, post, low, high - low, "white")
            if rolls:
                at = s * (W / 2 - 0.03)
                i.cyl(at, t * (D / 2 - 0.014), 0.055, 0.024, 0, 0.055, "dark", axis="z")
                i.box(at + s * 0.012, t * (D / 2 - 0.015), 0.026, 0.03, 0.03, 0.042, "metal")
        i.box(s * x, 0, post, D - 2 * post, high - post, post, "white")
    w, slab = W - 2 * post, 0.005
    for low, high in ((0.085, 0.225), (0.53, 0.6), (0.87, 0.94)):
        y, h = low * H, (high - low) * H
        i.box(0, 0, w, D - 2 * slab, y, slab, "white")
        for s in SIDES:
            i.box(0, s * (D - slab) / 2, w, slab, y, h, "white")
            i.box(s * (w - slab) / 2, 0, slab, D - 2 * slab, y, h, "white")


def nipasen(i):
    i.tags("hooks", "coat stand")
    i.meta["colors"] = {"dark": "#1c1c1c"}
    R, H = i.W / 2, i.H
    i.cyl(0, 0, 0.032, 0.032, 0.42, 0.88 * H - 0.42, "dark")
    ring = 0.205
    for s in SIDES:
        band(i, "y", 0.12 * H, 0.014, arc(0, 0, ring, 90, 90 - s * 180, 12), 0.014, "dark")
    leg = [(0.016, 0.33 * H), (0.016, 0.27 * H), (0.03, 0.25 * H), (0.06, 0.225 * H), (0.175, 0.145 * H), (0.212, 0.113 * H), (0.236, 0.08 * H), (0.25, 0.04 * H), (0.253, 0.02 * H), (0.253, 0)]
    top = [(0.016, 0.86 * H), (0.018, 0.9 * H), (0.035, 0.92 * H), (0.075, 0.932 * H), (0.135, 0.94 * H), (0.165, 0.952 * H), (0.18, 0.965 * H), (0.185, 0.98 * H), (0.185, H)]
    small = [(0.012, 0.03), (0.022, 0.006), (0.045, 0), (0.07, 0.006), (0.084, 0.026)]
    for s in SIDES:
        for axis in "xz":
            band(i, axis, 0, 0.022, [(s * u, v) for u, v in leg], 0.022, "dark")
            band(i, axis, 0, 0.018, [(s * u, v) for u, v in top], 0.018, "dark")
            for y, k in ((0.845 * H, 1), (0.575 * H, 0.85)):
                band(i, axis, 0, 0.013, [(s * (0.012 + (u - 0.012) * k), y + v) for u, v in small], 0.013, "dark")
            at = s * (R - 0.02)
            i.cyl(0 if axis == "x" else at, at if axis == "x" else 0, 0.03, 0.03, 0, 0.012, "dark")


def murvel(i):
    i.meta["mount"] = "surface"
    i.tags("footwear")
    i.meta["colors"] = {"body": "#747474"}
    W, D, H = i.W, i.D, i.H
    slab = 0.006

    def line(points):
        return [(u * D, v * H) for u, v in points]

    top = line([(-0.47, 0.965), (-0.42, 0.965), (0.3, 0.36), (0.37, 0.35), (0.43, 0.4), (0.485, 0.53)])
    band(i, "x", 0, W, top, slab, "body")
    outer = [(-0.47, 0.98), (-0.5, 0.14), (-0.485, 0.04), (-0.44, 0), (-0.38, 0.03), (-0.26, 0.15), (-0.14, 0.17), (-0.03, 0.12), (0.08, 0.02), (0.14, 0), (0.2, 0.04), (0.38, 0.36)]
    inner = [(0.24, 0.4), (0.17, 0.24), (0.11, 0.21), (0.05, 0.25), (-0.04, 0.38), (-0.12, 0.42), (-0.26, 0.43), (-0.32, 0.49), (-0.33, 0.88)]
    for s in SIDES:
        plate(i, "x", s * (W - slab) / 2, slab, line(outer + inner), "body")


# ---------------------------------------------------------------------------- cabinets


def billy(i):
    if i.meta["variant"]["en"] != "80x30x202 cm":
        return shelves(i, "BILLY / OXBERG")
    i.tags("cabinet", "cupboard", "shelving", "storage")
    i.meta["colors"] = {"white": "#f3f2ee", "front": "#f3f2ee"}
    W, D, H = i.W, i.D, i.H
    back, front, slab = -D / 2, D / 2 - 0.024, 0.018
    case = front - 0.02
    mid, deep = (back + case) / 2, case - back
    for s in SIDES:
        i.box(s * (W - slab) / 2, mid, slab, deep, 0, H, "white")
    w = W - 2 * slab
    i.box(0, back + 0.004, w, 0.008, 0.07, H - 0.07, "white")
    i.box(0, case - 0.014, w, 0.014, 0, 0.07, "white")
    for y in (0.07, 0.29 * H, 0.53 * H, 0.69 * H, 0.845 * H, H - slab):
        i.box(0, mid + 0.004, w, deep - 0.008, y, slab, "white")
    for s in SIDES:
        b = i.bind("door", "right" if s > 0 else "left", 90 + (s > 0))
        framed(i, s * W / 4, 0.078, W / 2 - 0.004, 0.53 * H - 0.07, front, 0.058, b)
        knob(i, s * 0.03, 0.29 * H, front, 0.018, "white", b)


def vitrine(i, w, d, low, high, edge, levels, back="glass", double=False, sides="glass", lid=0.022, grip=0.5, rear=None):
    """A framed display case of four posts, glass, loose shelves and glazed doors. `grip` is the height of the handle."""
    i.tags("glass", "display cabinet", "shelving", "storage")
    i.meta["colors"]["accent"] = "#9db9b3"
    rear = -i.D / 2 if rear is None else rear
    front = rear + d
    case = front - 0.02
    mid, deep = (rear + case) / 2, case - rear
    for s in SIDES:
        for z in (rear + edge / 2, case - edge / 2):
            i.box(s * (w - edge) / 2, z, edge, edge, low, high - low, "body")
        if sides:
            i.box(s * (w / 2 - 0.006), mid, 0.004, deep - 2 * edge, low + lid, high - low - 2 * lid, sides)
    for y in (low, high - lid):
        i.box(0, mid, w, deep, y, lid, "body")
    i.box(0, rear + 0.005, w - 2 * edge, 0.004, low + lid, high - low - 2 * lid, back)
    for y in levels:
        i.box(0, mid, w - 0.016, deep - 0.016, y, 0.006, "glass")
        for z in (rear + 0.008, case - 0.006):  # the ground edges: behind a closed glass door only they are seen
            i.box(0, z, w - 2 * edge, 0.004, y - 0.0005, 0.007, "accent")
    for s in SIDES if double else (1 if i.layout == "right hinge" else -1,):
        b = i.bind("door", "right" if s > 0 else "left", 90 + (s > 0 and double))
        wide = w / 2 - 0.002 if double else w
        x = s * w / 4 if double else 0
        framed(i, x, low + 0.004, wide, high - low - 0.008, front, max(edge, 0.022), b, "glass")
        yield b, (x - s * (wide / 2 - 0.014)), low + (high - low) * grip, front


def fabrikor(i):
    i.meta["colors"] = {"body": "#45443f", "front": "#45443f", "metal": "#b8b6ae"}
    w, d, low, H = 0.5, 0.4, 0.35, i.H
    for b, x, y, z in vitrine(i, w, d, low, H - 0.012, 0.03, (0.73, 1.16), lid=0.03, rear=-d / 2):
        knob(i, x, y, z, 0.018, "metal", b)
    i.box(0, -0.01, w - 0.06, d - 0.08, H - 0.012, 0.012, "body")
    i.box(0, 0, w + 0.012, d + 0.012, low - 0.03, 0.034, "body")
    X, Z = i.W / 2 - 0.018, i.D / 2 - 0.018
    for s, t in CORNERS:
        i.p("loft", s * X, t * Z, 0.034, 0.034, 0, low - 0.02, "body", tx=s * (w / 2 - 0.02), tz=t * (d / 2 - 0.02), tw=0.046, td=0.046)
    a, c, n = X - 0.012, Z - 0.012, 0.014
    cross = [(a - n, c), (0, n), (-a + n, c), (-a, c - n), (-n, 0), (-a, -c + n), (-a + n, -c), (0, -n), (a - n, -c), (a, -c + n), (n, 0), (a, c - n)]
    plate(i, "y", 0.125, 0.022, cross, "body")


def baggebo_cabinet(i):
    i.meta["colors"] = {"body": "#f2f2f0", "front": "#f2f2f0", "white": "#eeeeeb"}
    w, d, low, H = i.W, i.D - 0.024, 0.13 * i.H, i.H
    for b, x, y, z in vitrine(i, w, d, low, H, 0.018, (0.43 * H, 0.7 * H), "white", sides=None, grip=0.66):
        knob(i, x, y, z, 0.018, "white", b)
    for s, t in CORNERS:
        i.box(s * (w - 0.018) / 2, (-i.D + 0.018) / 2 if t < 0 else -i.D / 2 + d - 0.029, 0.018, 0.018, 0, low, "body")
    for s in SIDES:  # the mesh of the sides
        for k in range(11):
            i.box(s * (w / 2 - 0.008), -0.022, 0.003, d - 0.05, low + 0.022 + (k + 1) * (H - low - 0.044) / 12, 0.004, "body")


def blaliden(i):
    i.meta["colors"] = {"body": "#1e1e1e", "front": "#1e1e1e"}
    H = i.H
    for b, x, y, z in vitrine(i, i.W, i.D - 0.024, 0, H, 0.018, (0.27 * H, 0.515 * H, 0.755 * H), grip=0.64):
        knob(i, x, y, z, 0.018, "body", b)


def milsbo(i):
    i.meta["colors"] = {"body": "#1e1e1e", "front": "#1e1e1e"}
    H, low, w, d = i.H, 0.125 * i.H, i.W - 0.03, i.D - 0.03
    for b, x, y, z in vitrine(i, w, d, low, H, 0.026, (0.34 * H, 0.555 * H, 0.77 * H), double=True, lid=0.03, rear=-d / 2):
        i.box(x, z + 0.006, 0.014, 0.012, y - 0.045, 0.09, "body", bind=b)
    for s, t in CORNERS:
        i.p("loft", s * (i.W / 2 - 0.012), t * (i.D / 2 - 0.012), 0.022, 0.022, 0, low, "body", tx=s * (w / 2 - 0.016), tz=t * (d / 2 - 0.022), tw=0.032, td=0.032)


def rudsta(i):
    i.meta["colors"] = {"body": "#1c1c1c", "front": "#1c1c1c", "dark": "#1f1f1f"}
    W, H, d, wide = i.W, i.H, i.D - 0.014, i.W > 0.6
    low = (0.12 if wide else 0.33) * H
    rise = H - low
    for b, x, y, z in vitrine(i, W, d, low, H, 0.02, (low + 0.34 * rise, low + 0.66 * rise), "dark", double=wide, grip=0.8):
        if not wide or x < 0:
            i.box(x, z + 0.006, 0.014, 0.012, y - 0.04, 0.08, "body", bind=b)
    for s, t in CORNERS:
        i.box(s * (W - 0.02) / 2, (-i.D + 0.02) / 2 if t < 0 else -i.D / 2 + d - 0.03, 0.02, 0.02, 0, low, "body")
    if not wide:
        i.box(0, -0.017, W - 0.01, d - 0.03, 0.11 * H, 0.018, "body")


def chamfered(x, y, w, h, c):
    """An upright panel with its corners cut in."""
    a, b = x - w / 2, x + w / 2
    return [(a + c, y), (b - c, y), (b, y + c), (b, y + h - c), (b - c, y + h), (a + c, y + h), (a, y + h - c), (a, y + c)]


def lommarp_door(i, x, y, w, h, front, bind):
    """A door with two tall raised panels; a dark line goes round each."""
    i.box(x, front - 0.009, w, 0.018, y, h, "front", bind=bind)
    for s in SIDES:
        at, wide = x + s * w * 0.215, w * 0.35
        plate(i, "z", front + 0.001, 0.003, chamfered(at, y + 0.05, wide, h - 0.1, 0.022), "dark", bind=bind)
        plate(i, "z", front + 0.002, 0.005, chamfered(at, y + 0.056, wide - 0.012, h - 0.112, 0.02), "front", bind=bind)


def lommarp_base(i, w, d, top, mid=0.0):
    """The moulding and the arched plinth on flared feet."""
    X, n = w / 2, 0.085
    i.p("rbox", 0, mid, w + 0.02, d + 0.02, top - 0.022, 0.022, "body", round=0.45)
    y = top - 0.02
    for half, at, axis in ((X, mid + d / 2 - 0.011, "z"), (d / 2, X - 0.011, "x"), (d / 2, -X + 0.011, "x"), (X, mid - d / 2 + 0.011, "z")):
        u, off = half, mid if axis == "x" else 0
        line = [(-u, 0), (-u + 0.055, 0), (-u + 0.07, 0.05), (-u + n + 0.02, y - 0.055), (-u * 0.45, y - 0.045), (0, y - 0.065)]
        line += [(-a, b) for a, b in line[-2::-1]]
        plate(i, axis, at, 0.022, [(a + off, b) for a, b in [*line, (u, y), (-u, y)]], "body")


DEEP = "#2e3f41"


def lommarp_colours(i):
    i.meta["colors"] = {"front": DEEP, "body": DEEP, "dark": "#1d292b", "metal": "#b08d4f", "wood": "#d9c6a2"}


def drop(i, x, y, front, bind):
    i.cyl(x, front + 0.005, 0.022, 0.01, y - 0.011, 0.022, "metal", axis="z", bind=bind)
    i.p("loft", x, front + 0.01, 0.014, 0.014, y - 0.052, 0.046, "metal", tw=0.007, td=0.007, bind=bind)


def lommarp_low(i):
    lommarp_colours(i)
    W, D, H = i.W, i.D, i.H
    w, d, mid = W - 0.05, D - 0.06, -0.008
    back, front = mid - d / 2, mid + d / 2
    low, slab = 0.165, 0.018
    lommarp_base(i, w + 0.012, d + 0.01, low, mid)
    i.p("rbox", 0, 0, W, D, H - 0.026, 0.026, "body", round=0.4)
    case = front - 0.02
    deep, at = case - back, (case + back) / 2
    for s in SIDES:
        i.box(s * (w - slab) / 2, at, slab, deep, low, H - 0.026 - low, "body")
    i.box(0, back + 0.004, w - 2 * slab, 0.008, low, H - 0.026 - low, "body")
    split = 0.365 * H
    for y in (low, split - 0.01, 0.57 * H, 0.76 * H):
        i.box(0, at, w - 2 * slab, deep - 0.01, y, slab, "body")
    i.p("rbox", 0, front - 0.006, w + 0.008, 0.02, split - 0.011, 0.016, "body", round=0.45)
    b = i.bind("drawer_1", "drawer")
    y, h = low + 0.004, split - low - 0.02
    i.box(0, front - 0.009, w, 0.018, y, h, "front", bind=b)
    for v in (0.022, h - 0.026):
        i.box(0, front + 0.0005, w - 0.06, 0.002, y + v, 0.004, "dark", bind=b)
    inner, run = w - 2 * slab - 0.02, deep - 0.04
    i.box(0, case - run / 2, inner, run, y + 0.022, 0.008, "wood", bind=b)
    for s in SIDES:
        i.box(s * (inner / 2 - 0.005), case - run / 2, 0.01, run, y + 0.03, h * 0.55, "wood", bind=b)
        i.box(s * (w / 2 - slab - 0.006), case - run / 2, 0.012, run, y + 0.016, 0.008, "metal")
        knob(i, s * w * 0.25, y + h / 2, front, 0.026, "metal", b)
    i.box(0, case - run + 0.005, inner - 0.02, 0.01, y + 0.03, h * 0.55, "wood", bind=b)
    for s in SIDES:
        b = i.bind("door", "right" if s > 0 else "left", 90 + (s > 0))
        y = split + 0.008
        lommarp_door(i, s * w / 4, y, w / 2 - 0.003, H - 0.03 - y, front, b)
        drop(i, s * 0.026, 0.66 * H, front, b)


def lommarp_glass(i):
    lommarp_colours(i)
    W, D, H = i.W, i.D, i.H
    w, d, mid = W - 0.04, D - 0.05, -0.008
    back, front = mid - d / 2, mid + d / 2
    low, ledge, slab = 0.15, 0.52 * H, 0.018
    lommarp_base(i, w + 0.01, d + 0.008, low, mid)
    i.p("rbox", 0, 0, W, D, ledge - 0.022, 0.022, "body", round=0.4)
    case = front - 0.02
    for s in SIDES:
        i.box(s * (w - slab) / 2, (case + back) / 2, slab, case - back, low, ledge - 0.022 - low, "body")
    i.box(0, back + 0.004, w - 2 * slab, 0.008, low, H - 0.05 - low, "body")
    for y in (0.24 * H, 0.38 * H):
        i.box(0, (case + back) / 2, w - 2 * slab, case - back - 0.01, y, slab, "body")
    for s in SIDES:
        b = i.bind("door", "right" if s > 0 else "left", 90 + (s > 0))
        lommarp_door(i, s * w / 4, low + 0.004, w / 2 - 0.003, ledge - 0.03 - low, front, b)
        knob(i, s * 0.028, 0.335 * H, front, 0.022, "metal", b)
    # The upper part: narrower and less deep, with glass in its sides.
    w, front = 0.93 * W - 0.05, back + d * 0.84
    case = front - 0.02
    at, deep, top = (case + back) / 2, case - back, H - 0.045
    for s in SIDES:
        for z, n in ((back + 0.02, 0.04), (case - 0.02, 0.04)):
            i.box(s * (w / 2 - 0.01), z, 0.02, n, ledge, top - ledge, "body")
        for y, h in ((ledge, 0.05), (top - 0.045, 0.045)):
            i.box(s * (w / 2 - 0.01), at, 0.02, deep - 0.08, y, h, "body")
        i.box(s * (w / 2 - 0.01), at, 0.004, deep - 0.08, ledge + 0.05, top - ledge - 0.095, "glass")
    for y in (0.675 * H, 0.815 * H):
        i.box(0, at, w - 0.042, deep - 0.012, y, 0.016, "body")
    i.box(0, at + 0.022, w + 0.02, deep + 0.05, top, 0.02, "body")
    i.box(0, at + 0.034, 0.97 * W, deep + 0.085, H - 0.026, 0.026, "body")
    for s in SIDES:
        b = i.bind("door", "right" if s > 0 else "left", 91 + (s > 0))
        framed(i, s * w / 4, ledge + 0.006, w / 2 - 0.003, top - ledge - 0.01, front, 0.05, b, "glass")
        drop(i, s * 0.026, 0.745 * H, front, b)


def bow(i, x, y, front, long, bind, axis="x"):
    """A black bow handle: upright on a door, level on a drawer."""
    arch = [(-0.5, 0.003), (-0.42, 0.006), (-0.34, 0.019), (-0.15, 0.024), (0.15, 0.024), (0.34, 0.019), (0.42, 0.006), (0.5, 0.003)]
    if axis == "x":
        band(i, "x", x, 0.012, [(front + b, y + a * long) for a, b in arch], 0.0055, "dark", bind=bind)
    else:
        band(i, "y", y - 0.006, 0.012, [(x + a * long, front + b) for a, b in arch], 0.0055, "dark", bind=bind)


def skruvby(i):
    i.meta["surface"] = True
    i.tags("sideboard", "cabinet")
    i.meta["colors"] = {"body": "#22384c", "front": "#22384c", "dark": "#161719", "wood": "#c8986c", "cushion": "#14222f", "white": "#eeede9"}
    W, D, H = i.W, i.D, i.H
    w, back, front, slab = W - 0.016, -D / 2, D / 2 - 0.03, 0.018
    case = front - 0.02
    i.p("rbox", 0, 0, W, D, H - 0.024, 0.024, "wood", round=0.3)
    top, plinth = H - 0.024, 0.045
    at, deep = (case + back) / 2, case - back
    for s in SIDES:
        i.box(s * (w - slab) / 2, at, slab, deep, 0, top, "body")
    i.p("rbox", 0, 0.003, w + 0.01, D - 0.016, 0.004, 0.026, "body", round=0.3)
    i.box(0, at, w - 2 * slab, deep, 0.022, plinth - 0.004, "body")
    i.box(0, back + 0.004, w - 2 * slab, 0.008, plinth, top - plinth, "body")
    split = -w / 2 + 0.6 * w
    i.box(split + 0.006, at + 0.01, slab * 1.5, deep + 0.02, plinth, top - plinth, "body")
    left, right = split - 0.008 + w / 2, w / 2 - split - 0.008
    i.box(split / 2 - w / 4, at, left - 2 * slab, deep - 0.01, 0.5 * H, slab, "body")
    mid = split + 0.008 + right / 2
    for y in (0.28 * H, 0.515 * H, 0.745 * H):
        i.box(mid + 0.004, at + 0.008, right - 0.044, deep + 0.012, y, slab, "body")
    door = left / 2
    for k, s in enumerate((-1, 1)):
        b = i.bind("door", "right" if s > 0 else "left", 90 + k)
        x = -w / 2 + (k + 0.5) * door
        i.box(x, front - 0.009, door - 0.003, 0.018, plinth + 0.005, top - plinth - 0.01, "front", bind=b)
        for n in (-1.5, -0.5, 0.5, 1.5):
            i.box(x + n * door / 4.6, front + 0.0003, 0.004, 0.0016, plinth + 0.005, top - plinth - 0.012, "cushion", bind=b)
        bow(i, x - s * (door / 2 - 0.035), 0.53 * H, front, 0.15, b)
    y = 0.775 * H
    drawer_box(i, 1, mid, y, right - 0.002, top - 0.006 - y, front, deep - 0.03, right - 0.06)
    bow(i, mid, y + 0.1, front, 0.15, i.bind("drawer_1", "drawer"), "y")


def drawer_box(i, number, x, y, w, h, front, deep, inner, tray="white"):
    """A plain full front with its tray between the sides, and the runners that stay behind."""
    b = i.bind(f"drawer_{number}", "drawer")
    back = front - 0.018
    i.box(x, front - 0.009, w, 0.018, y, h, "front", bind=b)
    i.box(x, back - deep / 2, inner, deep, y + 0.02, 0.008, tray, bind=b)
    i.box(x, back - deep + 0.005, inner - 0.024, 0.01, y + 0.028, h * 0.55, tray, bind=b)
    for s in SIDES:
        i.box(x + s * (inner / 2 - 0.006), back - deep / 2, 0.012, deep, y + 0.028, h * 0.55, tray, bind=b)
        i.box(x + s * (inner / 2 - 0.01), back - deep / 2, 0.02, deep - 0.01, y + 0.012, 0.008, "metal")
    return b


def chest(i):
    i.meta.update(surface=True, room=["bedroom", "kids", "dressing"])
    i.tags("dresser", "drawers")


def lastare(i):
    chest(i)
    i.meta["colors"] = {"white": WHITE, "front": "#f3f2ef", "dark": "#8c8b88"}
    W, D, H = i.W, i.D, i.H
    slab, front = 0.018, D / 2
    case = front - 0.02
    at, deep = (case - D / 2) / 2, case + D / 2
    for s in SIDES:
        i.box(s * (W - slab) / 2, at, slab, deep, 0.008, H - slab - 0.008, "white")
        for t in SIDES:
            i.cyl(s * (W / 2 - 0.03), t * (D / 2 - 0.035), 0.025, 0.025, 0, 0.01, "dark")
    i.box(0, 0, W, D, H - slab, slab, "white")
    i.box(0, -D / 2 + 0.004, W - 2 * slab, 0.008, 0.05, H - slab - 0.05, "white")
    i.box(0, front - 0.011, W, 0.018, 0.008, 0.05, "white")
    # The dark gaps between the plain fronts.
    i.box(0, case - 0.004, W - 2 * slab, 0.006, 0.055, H - slab - 0.06, "dark")
    low, top = 0.062, H - slab - 0.004
    high = 0.79 * (top - low) / 3
    for k in range(4):
        y = low + k * high
        drawer_box(i, 4 - k, 0, y, W, (high if k < 3 else top - y) - 0.005, front, deep - 0.04, W - 2 * slab - 0.02)


def rast(i):
    chest(i)
    i.meta["colors"] = {"front": "#f5daaa", "white": "#f1d3a0", "wood": "#efcf9a", "dark": "#8a6a42", "body": "#f1d3a0"}
    W, D, H = i.W, i.D, i.H
    slab, front = 0.018, D / 2 - 0.024
    deep, at = front + D / 2 + 0.008, (front + 0.008 - D / 2) / 2
    for s in SIDES:
        i.box(s * (W - slab) / 2, at, slab, deep, 0, H, "white")
    w = W - 2 * slab
    i.box(0, at, w, deep, H - 0.034, slab, "white")
    i.box(0, -D / 2 + 0.004, w, 0.008, 0.03, H - 0.07, "white")
    i.box(0, front - 0.01, w, 0.018, 0.02, 0.042, "white")
    i.box(0, front - 0.021, w, 0.004, 0.06, H - 0.1, "dark")
    low, top = 0.066, H - 0.038
    high = (top - low) / 3
    for k in range(3):
        y = low + k * high
        b = drawer_box(i, 3 - k, 0, y, w - 0.006, high - 0.004, front, D - 0.05, w - 0.03, "body")
        knob(i, 0, y + high / 2, front, 0.03, "wood", b)


# ---------------------------------------------------------------------------- tables


def table(i):
    i.meta["surface"] = True
    i.tags("table")


def ammaryd(i):
    table(i)
    i.meta["colors"] = {"white": "#f1f0ec", "wood": "#caa264"}
    W, D, H = i.W, i.D, i.H
    top, x, z = H - 0.02, W / 2 - 0.045, D / 2 - 0.04
    i.box(0, 0, W, D, top, 0.02, "wood")
    for s, t in CORNERS:
        i.p("loft", s * (x - 0.02), t * (z - 0.02), 0.04, 0.04, 0, top, "white", tx=s * (x - 0.042), tz=t * (z - 0.036), tw=0.084, td=0.072)
    for s in SIDES:
        i.box(0, s * (z - 0.014), 2 * x - 0.16, 0.018, top - 0.075, 0.075, "white")
        i.box(s * (x - 0.014), 0, 0.018, 2 * z - 0.14, top - 0.075, 0.075, "white")


def holmerud(i):
    table(i)
    i.meta["colors"] = {"wood": "#d3b389"}
    W, D, H = i.W, i.D, i.H
    slab = 0.018
    left, low = -W / 2, 0.35 * H
    i.box(0, 0, W, D, H - slab, slab, "wood")
    i.box(left + slab / 2, 0, slab, D, 0, H - slab, "wood")
    i.box(slab / 2, 0, W - slab, D, low - slab, slab, "wood")
    split = left + 0.68 * W
    i.box(split, 0, slab, D, low, H - slab - low, "wood")
    i.box((left + slab + split - slab / 2) / 2, 0, split - left - 1.5 * slab, D - 0.01, 0.75 * H - slab, slab, "wood")
    i.box(W / 2 - slab / 2, 0, slab, D, 0, low - slab, "wood")
    i.box(0, -0.02, W - 2 * slab, slab, low - slab - 0.05, 0.05, "wood")


def torsjo(i):
    table(i)
    i.meta["colors"] = {"metal": "#ba935b", "glass": "#dfeceb"}
    W, H = i.W, i.H
    rim, t = 0.07 * H, 0.008
    for s in SIDES:
        band(i, "y", H - rim, rim, arc(0, 0, W / 2 - 0.008, 90, 90 - s * 180, 12), t, "metal")
    i.cyl(0, 0, W - 0.03, W - 0.03, H - 0.017, 0.008, "glass")
    at, bar, y = (W / 2 - 0.021) * 0.7071, 0.018, 0.3 * H
    for s, t in CORNERS:
        i.cyl(s * at, t * at, bar, bar, 0.008, H - 0.018, "metal")
        for low in (0, y - 0.0145):
            i.sphere(s * at, t * at, 0.029, 0.029, low, 0.029, "metal")
        i.cyl(s * (at + 0.004), t * (at + 0.004), 0.014, 0.014, H - rim, 0.03, "metal")
    for s in SIDES:
        rod(i, (-at, y, s * -at), (at, y, s * at), 0.0125, "metal")
    i.sphere(0, 0, 0.03, 0.03, y - 0.02, 0.03, "metal")


def olserod(i):
    table(i)
    i.meta["colors"] = {"dark": "#1c1c1c", "wood": "#e0d2c0", "fabric": "#c8843f"}
    W, D, H = i.W, i.D, i.H
    tube, z = 0.024, D / 2 - 0.022
    half = tube / 2
    # The two posts stand at the right; the top and the foot reach out from them to the left.
    low, high, post, end = half, H - 0.022 - half, W / 2 - half, -W / 2 + 0.012
    r, c = 0.065, 0.06
    for s in SIDES:
        band(i, "z", s * z, tube, [(end + c, low), *arc(post - r, low + r, r, -90, 0, 5), (post, H / 2)], tube, "dark")
        band(i, "z", s * z, tube, [(post, H / 2), *arc(post - r, high - r, r, 0, 90, 5), (end + c, high)], tube, "dark")
    for y in (0, high - half):  # the far end of the loops, with round corners
        band(i, "y", y, tube, [*arc(end + c, z - c, c, 90, 180, 5), *arc(end + c, -z + c, c, 180, 270, 5)], tube, "dark")
    i.box(post, 0, 0.018, 2 * z, 0.715 * H, 0.022, "dark")
    u, v, e = W / 2, D / 2, 0.055
    a, b = -u, u - 0.03
    corner = [*arc(b - e, v - e, e, 0, 90, 4), *arc(a + e, v - e, e, 90, 180, 4), *arc(a + e, -v + e, e, 180, 270, 4), *arc(b - e, -v + e, e, 270, 360, 4)]
    plate(i, "y", H - 0.022, 0.022, corner, "wood")
    # The sling hangs from two rods under the top.
    x, wide, top, sag = post - 0.1, 0.08, 0.895 * H, 0.085
    for s in SIDES:
        i.cyl(x + s * wide, 0, 0.01, 2 * z - 0.02, top - 0.01, 0.01, "dark", axis="z")
        i.cyl(post - 0.09, s * (z - 0.012), 0.18, 0.01, top - 0.01, 0.01, "dark", axis="x")
    cloth = [(x - wide * cos(k * pi / 8), top - 0.002 - sag * sin(k * pi / 8) ** 0.7) for k in range(9)]
    band(i, "z", 0, 2 * z - 0.07, cloth, 0.006, "fabric")


#: family -> recipe(item); used instead of the shared recipe
PRODUCTS = {
    "landskrona_tufted_sofa": landskrona,
    "saltmyran_compact_sofa": saltmyran,
    "valnas_wide_sofa": valnas,
    "alganas_tiered_shoe_rack": alganas,
    "baggebo_mesh_side_shelving": baggebo_shelving,
    "fargsattare_shelf_rack": fargsattare,
    "gullhult_display_shelf": gullhult,
    "svenshult_wire_wall_shelf": svenshult,
    "grafjallet_and_shoe_rack": grafjallet,
    "nissafors_tier_trolley": nissafors,
    "nipasen_coat_tree": nipasen,
    "murvel_shoe_stacker": murvel,
    "billy_with_panel_doors": billy,
    "fabrikor_display_case": fabrikor,
    "baggebo_slim_glass_cabinet": baggebo_cabinet,
    "blaliden_display_tower": blaliden,
    "milsbo_tall_display_case": milsbo,
    "rudsta_display_cabinet": rudsta,
    "lommarp_low_cabinet": lommarp_low,
    "lommarp_glass_cabinet": lommarp_glass,
    "skruvby_sideboard": skruvby,
    "lastare_four_drawer_chest": lastare,
    "rast_three_drawer_chest": rast,
    "ammaryd_coffee_table": ammaryd,
    "holmerud_open_side_table": holmerud,
    "torsjo_round_coffee_table": torsjo,
    "torsjo_round_side_table": torsjo,
    "olserod_side_table": olserod,
}
#: family or item id -> {role: "#rrggbb"}, laid over the recipe's own colours
COLOURS = {}
