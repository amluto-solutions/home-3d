"""UK recipes drawn from the product itself, part b. Metres, x and z from the centre, y upwards, front at +z."""

# ruff: noqa: E501

from math import atan2, cos, degrees, hypot, pi, sin, tan, tau

from ikea_product_shapes import CORNERS, plate, rod, shell_case
from ikea_shapes import SIDES

BLACK = "#1f1f20"


# ---------------------------------------------------------------------------------------------------- shared pieces


def soft(i, x, z, w, d, y, h, colour, r=0.3, **kw):
    i.p("rbox", x, z, w, d, y, h, colour, round=r, **kw)


def turned(i, x, z, w, y, h, colour, profile, d=None, **kw):
    i.p("lathe", x, z, w, d or w, y, h, colour, profile=profile, **kw)


def splayed(i, thick, low, high, h, colour, shape="square", y=0):
    """Four legs that lean outwards: `low` and `high` give x and z of a leg at the floor and at the top."""
    for s, t in CORNERS:
        i.p("loft", s * low[0], t * low[1], thick, thick, y, h - y, colour, tx=s * high[0], tz=t * high[1])


def arc(x, y, r, start, end, n):
    """Points on a circle, angles in quarter turns."""
    return [(x + r * cos(a * pi / 2), y + r * sin(a * pi / 2)) for a in (start + (end - start) * k / n for k in range(n + 1))]  # fmt: skip


def bridge(half, high, r, thick, n=4):
    """A board bent down at both ends, seen from the front."""
    outer = [(half, 0), *arc(half - r, high - r, r, 0, 1, n), *arc(r - half, high - r, r, 1, 2, n), (-half, 0)]
    q, inner = r - thick, half - thick
    return [*outer, (-inner, 0), *arc(r - half, high - r, q, 2, 1, n), *arc(half - r, high - r, q, 1, 0, n), (inner, 0)]


def notched(w, h, wide, deep, soft_edge=0.0):
    """A drawer front seen from the front, its bottom at 0, with a finger hole cut from the top edge."""
    half = wide / 2
    if soft_edge:  # a long wave
        cut = [(half * (1 - k / 4), h - deep * (0.5 - 0.5 * cos(k * pi / 4))) for k in range(5)]
        cut += [(-u, v) for u, v in cut[-2::-1]]
    else:  # a slot with a round end
        cut = [(half, h), *arc(0, h - deep + half, half, 0, -2, 6), (-half, h)]
    return [(-w / 2, 0), (w / 2, 0), (w / 2, h), *cut, (-w / 2, h)]


def notch_drawer(i, number, x, y, w, h, front, deep, points, hole):
    """A working drawer: one fixed slide, a bent tray, a front with a finger hole and the dark inside behind it."""
    b = i.bind(f"drawer_{number}", "drawer")
    slab = 0.012
    back = front - slab
    i.box(x, back - deep / 2, w * 0.4, deep, y + 0.001, 0.004, "metal")
    half, t = w / 2 - 0.006, 0.006
    tray = [(-half, 0.006), (half, 0.006), (half, h * 0.8), (half - t, h * 0.8), (half - t, 0.012), (t - half, 0.012), (t - half, h * 0.8), (-half, h * 0.8)]  # fmt: skip
    plate(i, "z", back - deep / 2, deep, [(x + u, y + v) for u, v in tray], "white", bind=b)
    plate(i, "z", front - slab / 2, slab, [(x + u, y + v) for u, v in points], "front", bind=b)
    wide, high = hole
    i.box(x, back - 0.0015, wide, 0.003, y + h - high, high - 0.003, "dark", bind=b)


def pill(x, y, w, h):
    """An oval with straight sides, round at its two far ends."""
    if h > w:
        return [(x + v, y + u) for u, v in pill(0, 0, h, w)]
    half = (w - h) / 2
    return [*arc(x + half, y, h / 2, -1, 1, 5), *arc(x - half, y, h / 2, 1, 3, 5)]


def grip(i, x, y, front, w, h, colour, bind):
    """An oval grip hole, drawn as its dark inside."""
    plate(i, "z", front, 0.006, pill(x, y, w, h), colour, bind=bind)


def castor_base(i, r, y, arm, rim, wheel, top, steel=None):
    """Five arms on castors with a gas column up to `top`."""
    for k in range(5):
        a = (k / 5 + 0.05) * tau
        c, s = cos(a), sin(a)
        out = abs(c) >= abs(s)
        pts = [(0, y + 0.06), (r, y + 0.02), (r, y), (0, y + 0.012)]
        turn = round(degrees(a) if out else degrees(a) - 90, 2)
        us = pts if out else [(u, v) for u, v in pts]
        h = [v for _, v in us]
        low, high = min(h), max(h)
        shape = [[round(u / r - 0.5, 4), round((v - low) / (high - low) - 0.5, 4)] for u, v in us]
        w, d = (r, 0.04) if out else (0.04, r)
        i.p("poly", r / 2 * c, r / 2 * s, w, d, low, high - low, arm, axis="z" if out else "x", pts=shape, rot=turn)
        if wheel:
            e = r - 0.006
            i.cyl(e * c, e * s, 0.05, 0.058, 0, 0.058, wheel, axis="x", rot=round(degrees(a) + 60, 2))
            i.cyl(e * c, e * s, 0.022, 0.022, 0.03, y - 0.02, rim)
    i.cyl(0, 0, 0.055, 0.055, y - 0.02, 0.1, arm)
    i.cyl(0, 0, 0.032, 0.032, y + 0.07, top - y - 0.07, steel or arm)


def liner(i, w, low, high, colour, foot=0.86, rim=0.9):
    """The inside of a pot in its own colour."""
    turned(i, 0, 0, w, low, high - low, colour, [[foot + 0.02, 0], [rim + 0.035, 1], [rim - 0.03, 1], [foot - 0.03, 0.03], [0, 0.03]])  # fmt: skip


def pot(i, *words):
    i.meta.update(mount="surface")
    i.tags("planter", "plant", "flower pot", *words)


# ------------------------------------------------------------------------------------------------------------ pots


def kvastspirea_pot(i):
    pot(i, "flower shape")
    W, H = i.W, i.H
    turned(i, 0, 0, W, 0, H, "pot", [[0, 0], [0.59, 0], [0.6, 0.02], [0.82, 0.985], [0.79, 0.985], [0.56, 0.06], [0, 0.06]])  # fmt: skip
    # twelve flutes of three flat faces each: the outer one and two that turn in to the valleys, edge to edge
    thick, flat, valley = 0.008, 0.05 * W, tan(pi / 12)

    def face(a, turn, low, high):
        """A leaning wall; `low` and `high`: how far out, how far along and how wide its outer side is, seen from the flute."""
        g = a + turn
        (x, z), (tx, tz) = (
            (r * cos(a) - t * sin(a) - thick / 2 * cos(g), r * sin(a) + t * cos(a) - thick / 2 * sin(g))
            for r, t, _ in (low, high)
        )
        out, along = (tx - x) * cos(g) + (tz - z) * sin(g), (tz - z) * cos(g) - (tx - x) * sin(g)
        i.p("loft", x, z, thick, low[2], 0.003, H - 0.003, "pot", tx=x + out, tz=z + along, tw=thick, td=high[2], rot=round(degrees(g), 2))  # fmt: skip

    low, high = (0.327 * W, 0.302 * W), (0.47 * W, 0.42 * W)  # the flute and its valley, at the foot and at the rim
    for k in range(12):
        a = (k + 0.5) * tau / 12
        face(a, 0, (low[0], 0, 2 * flat), (high[0], 0, 2 * flat))
        for s in SIDES:
            ends = [
                ((r + v) / 2, s * (flat + v * valley) / 2, hypot(r - v, v * valley - flat) + 0.002)
                for r, v in (low, high)
            ]
            face(a, s * atan2(high[0] - high[1], high[1] * valley - flat), *ends)


def honungspalm_pot(i):
    pot(i, "fluted")
    W, H = i.W, i.H
    turned(i, 0, 0, W, 0, H, "pot", [[0, 0], [0.8, 0], [0.8, 0.17], [0.92, 0.24], [0.955, 0.29], [0.97, 0.93], [0.985, 1], [0.91, 1], [0.87, 0.1], [0, 0.1]])  # fmt: skip
    liner(i, W, 0.34 * H, H, "accent", 0.85, 0.9)
    size, n = 0.062 * W, 28
    for k in range(n):
        a = (k + 0.5) * tau / n
        i.cyl(0.467 * W * cos(a), 0.467 * W * sin(a), size, size, 0.27 * H, 0.65 * H, "pot")


def sandkorsbar_pot(i):
    pot(i, "speckled")
    W, H = i.W, i.H
    turned(i, 0, 0, W, 0, H, "pot", [[0, 0], [0.77, 0], [0.78, 0.1], [0.94, 0.12], [0.99, 0.17], [0.99, 0.97], [0.96, 1], [0.92, 1], [0.87, 0.12], [0, 0.12]])  # fmt: skip
    liner(i, W, 0.12 * H, H, "accent", 0.85, 0.9)
    for k in range(24):
        a = (k % 12 + 0.5) * tau / 12
        out = abs(cos(a)) > abs(sin(a)) + 1e-9
        r = 0.495 * W * cos(pi / 12)
        aside = ((k * 7) % 5 - 2) * 0.006
        w, d = (0.001, 0.0024) if out else (0.0024, 0.001)
        i.box(r * cos(a) - aside * sin(a), r * sin(a) + aside * cos(a), w, d, H * (0.2 + 0.7 * ((k * 11) % 24) / 24), 0.0024, "dark", rot=round(degrees(a) - (0 if out else 90), 2))  # fmt: skip


def bintje_pot(i):
    pot(i, "zinc")
    turned(i, 0, 0, i.W, 0, i.H, "body", [[0, 0], [0.72, 0], [0.72, 0.12], [0.69, 0.15], [0.73, 0.19], [0.91, 0.93], [1, 0.95], [1, 0.985], [0.94, 1], [0.88, 0.96], [0.68, 0.1], [0, 0.1]])  # fmt: skip


def daidai_pot(i):
    pot(i, "brass")
    turned(i, 0, 0, i.W, 0, i.H, "body", [[0, 0], [0.76, 0], [0.76, 0.03], [0.73, 0.05], [0.91, 0.93], [1, 0.95], [1, 0.985], [0.94, 1], [0.88, 0.96], [0.7, 0.1], [0, 0.1]])  # fmt: skip


def broktrast_pot(i):
    pot(i)
    turned(i, 0, 0, i.W, 0, i.H, "pot", [[0, 0], [0.66, 0], [0.66, 0.12], [0.8, 0.24], [0.87, 0.5], [0.93, 0.93], [1, 0.95], [1, 0.985], [0.95, 1], [0.89, 0.95], [0.7, 0.15], [0, 0.15]])  # fmt: skip


# ---------------------------------------------------------------------------------------------------------- benches


def hall(i, *words):
    i.meta["room"] = ["hall", "bootroom", "porch", "bedroom"]
    i.tags("bench", *words)


def perjohan_storage_bench(i):
    hall(i, "pine", "box")
    W, D, H = i.W, i.D, i.H
    t, top = 0.018, H - 0.02
    i.box(0, 0, W, D - 0.01, top, 0.02, "wood")
    foot, neck, wide = D / 2, D / 2 - 0.035, 0.085
    side = [(foot, 0), (neck, top), (-neck, top), (-foot, 0), (-wide, 0), *[(-wide * cos(k * pi / 6), 0.03 + 0.05 * sin(k * pi / 6)) for k in range(7)], (wide, 0)]  # fmt: skip
    for s in SIDES:
        plate(i, "x", s * (W / 2 - 0.045), t, side, "wood")
    w = W - 0.09 - t
    low, high = 0.09, 0.235

    def edge(y):
        return foot + (neck - foot) * y / top

    for s in SIDES:
        i.p("loft", 0, s * (edge(low) - 0.009), w, 0.016, low, high - low, "wood", tz=s * (edge(high) - 0.009))
        i.box(0, s * (neck - 0.008), w, 0.016, top - 0.04, 0.04, "wood")
    i.box(0, 0, w, 2 * edge(low) - 0.03, low, 0.014, "wood")


def skogsta_acacia_bench(i):
    hall(i, "dining")
    W, D, H = i.W, i.D, i.H
    top = H - 0.05
    for s in SIDES:
        i.box(0, s * (D / 4 + 0.001), W, D / 2 - 0.002, top, 0.05, "wood")
    i.box(0, 0, W - 0.01, 0.01, top, 0.044, "dark")
    splayed(i, 0.048, (W / 2 - 0.03, D / 2 - 0.026), (W / 2 - 0.085, D / 2 - 0.045), top, "wood")


def kallso_shoe_storage_bench(i):
    hall(i, "shoe rack", "footwear", "slatted")
    W, D, H = i.W, i.D, i.H
    top, x = H - 0.02, W / 2 - 0.045
    for s in SIDES:
        i.box(0, s * D / 4, W, D / 2 - 0.0015, top, 0.02, "wood")
        i.box(s * (x - 0.02), 0, 0.02, D - 0.06, top - 0.035, 0.035, "metal")
        for t in SIDES:
            i.p("loft", s * x, t * (D / 2 - 0.04), 0.02, 0.08, 0, top, "metal", tx=s * x, tz=t * 0.055, td=0.055)
    w = W - 0.09 - 0.022
    for y, deep in ((0.305, 0.27), (0.1, 0.35)):
        for s in SIDES:
            i.box(0, s * (deep / 2 - 0.007), w, 0.014, y - 0.008, 0.036, "wood")
            i.box(s * (w / 2 - 0.02), 0, 0.022, deep - 0.028, y - 0.004, 0.014, "wood")
        for j in range(4):
            i.box(0, (j - 1.5) * (deep - 0.02) / 4, w, (deep - 0.03) / 4 - 0.016, y + 0.01, 0.01, "wood")


def nipasen_shoe_bench(i):
    hall(i, "shoe rack", "footwear", "mesh")
    W, D, H = i.W, i.D, i.H
    for j in range(4):
        i.box(0, (j - 1.5) * D / 4, W, D / 4 - 0.003, H - 0.015, 0.015, "dark")
    for s in SIDES:
        i.box(0, s * (D / 2 - 0.035), W - 0.07, 0.014, H - 0.035, 0.02, "dark")
    x, z = W / 2 - 0.025, D / 2 - 0.03
    for s, t in CORNERS:
        i.cyl(s * x, t * z, 0.025, 0.025, 0, H - 0.015, "dark")
        i.cyl(s * x, t * z, 0.032, 0.032, 0, 0.012, "dark")
    y = 0.255
    for s in SIDES:
        i.box(0, s * (z - 0.01), 2 * x, 0.03, y, 0.02, "dark")
        i.box(s * (x - 0.02), 0, 0.03, 2 * z - 0.03, y, 0.02, "dark")
        i.box(s * 0.11, 0, 0.012, 2 * z - 0.03, y + 0.004, 0.014, "dark")
    i.box(0, 0, 2 * x - 0.06, 2 * z - 0.045, y + 0.008, 0.006, "body")


def kjuge_round_storage_stool(i):
    i.tags("storage", "pouffe", "footstool", "hexagon")
    W, H = i.W, i.H

    def six(scale):
        r = W / 2 * scale
        return [(r * cos(k * tau / 6), r * sin(k * tau / 6)) for k in range(7)]

    lid = 0.285
    outer, inner = six(0.965), six(0.9)
    i.p("poly", 0, 0, 2 * outer[0][0], 2 * outer[1][1], 0, 0.012, "fabric", pts=[[round(x / W / 0.965, 4), round(z / (2 * outer[1][1]), 4)] for x, z in outer[:6]])  # fmt: skip
    gap = [(x, z - 0.0002 * (k == 6)) for k, (x, z) in enumerate(outer)] + [(x, z - 0.0002 * (k == 0)) for k, (x, z) in enumerate(inner[::-1])]  # fmt: skip
    plate(i, "y", 0.012, lid - 0.012, gap, "fabric")
    rim, wall = W / 2 * sin(tau / 6), W / 2 * 0.965 * sin(tau / 6)
    i.box(
        0, -(rim + wall) / 2, W * 0.46, rim - wall, lid - 0.03, 0.03, "fabric"
    )  # the hinge strip, out to the edge of the lid
    b = i.bind("lid", "back", 74)
    plate(i, "y", lid, 0.03, six(1)[:6], "fabric", bind=b)
    plate(i, "y", H - 0.016, 0.016, six(0.95)[:6], "fabric", bind=b)
    i.box(-W / 4 + 0.03, outer[1][1] + 0.002, 0.012, 0.004, 0.17, 0.045, "dark")


# ---------------------------------------------------------------------------------------------------------- chairs


def chair(i, *words):
    i.tags("seat", "chair", *words)


def wooden_chair(i, seat, t, rails, colour="white", spread=0.04, apron=0.05, top=True):
    """Straight front legs, back legs that lean back above and below the seat, a seat board and its apron.

    `rails` are (bottom, height) of the boards between the back posts. Returns the z of the back at a height."""
    W, D, H = i.W, i.D, i.H
    x, rear, mid = W / 2 - t / 2, -D / 2 + t / 2, -D / 2 + t / 2 + 0.065

    def back(y):
        return mid + (rear - mid) * (y - seat) / (H - seat)

    for s in SIDES:
        i.box(s * (x - 0.002), D / 2 - t / 2 - 0.012, t, t, 0, seat - 0.02, colour)
        i.p("loft", s * x, rear, t, t, 0, seat, colour, tz=mid)
        i.p("loft", s * x, mid, t, t, seat, H - seat, colour, tz=rear)
        i.box(s * (x - 0.002), (D / 2 + mid) / 2 - 0.01, 0.02, D / 2 - mid - t, seat - 0.02 - apron, apron, colour)
    i.box(0, D / 2 - t / 2 - 0.006, W - 2 * t, 0.02, seat - 0.02 - apron, apron, colour)
    i.box(0, mid, W - 2 * t, 0.02, seat - 0.02 - apron, apron, colour)
    if top:
        i.box(0, (D / 2 + mid) / 2 + t / 4, W, D / 2 - mid - t / 2, seat - 0.02, 0.02, colour)
    for y, h in rails:
        i.p("loft", 0, back(y), W - 2 * t, 0.018, y, h, colour, tz=back(y + h))
    return back


def side_rails(i, y, t, h=0.03, colour="white"):
    W, D = i.W, i.D
    for s in SIDES:
        i.box(s * (W / 2 - t / 2), 0, 0.018, D - 1.6 * t, y, h, colour)


def pinntorp_dining_chair(i):
    chair(i, "dining", "wood")
    back = wooden_chair(i, 0.45, 0.036, ((0.58, 0.03), (0.82, 0.055)))
    for j in (-1, 0, 1):
        i.p("loft", j * 0.085, back(0.6), 0.032, 0.014, 0.605, 0.22, "white", tz=back(0.825))
    side_rails(i, 0.17, 0.036)


def hauga_wooden_dining_chair(i):
    chair(i, "dining", "wood")
    back = wooden_chair(i, 0.45, 0.036, ((0.65, 0.05),))
    w, H = i.W - 0.072, i.H
    top = [(-w / 2, H - 0.085), (w / 2, H - 0.085), *[(w / 2 * (1 - k / 5), H - 0.022 + 0.022 * sin(k * pi / 10)) for k in range(11)]]  # fmt: skip
    plate(i, "z", back(H - 0.045), 0.02, top, "white")
    side_rails(i, 0.135, 0.036)
    i.box(0, 0, i.W - 0.045, 0.018, 0.137, 0.026, "white")


def tonstad_dining_chair(i):
    chair(i, "dining", "oak", "upholstered")
    wooden_chair(i, 0.445, 0.038, ((0.62, 0.04), (0.72, 0.04), (0.82, 0.045)), "wood", top=False)
    soft(i, 0, 0.033, i.W - 0.005, i.D - 0.085, 0.42, 0.06, "fabric", 0.45)


def nordviken_bar_chair(i):
    chair(i, "bar stool", "counter", "wood")
    wooden_chair(i, 0.63, 0.04, ((i.H - 0.11, 0.085),))
    side_rails(i, 0.17, 0.04, 0.035)
    i.box(0, i.D / 2 - 0.034, i.W - 0.08, 0.022, 0.185, 0.035, "white")
    i.box(0, i.D / 2 - 0.032, i.W - 0.084, 0.026, 0.22, 0.007, "dark")


def bergmund_bar_chair(i):
    chair(i, "bar stool", "counter", "upholstered")
    W, D, H = i.W, i.D, i.H
    x, seat = W / 2 - 0.03, 0.63
    for s in SIDES:
        i.box(s * x, D / 2 - 0.035, 0.04, 0.04, 0, seat - 0.1, "dark")
        i.p("loft", s * x, -D / 2 + 0.02, 0.04, 0.04, 0, seat - 0.1, "dark", tz=-D / 2 + 0.05)
        i.box(s * x, 0, 0.02, D - 0.09, 0.2, 0.035, "dark")
    i.box(0, D / 2 - 0.035, W - 0.1, 0.02, 0.18, 0.03, "dark")
    i.box(0, D / 2 - 0.033, W - 0.1, 0.022, 0.21, 0.006, "metal")
    soft(i, 0, 0.018, W, D - 0.036, seat - 0.115, 0.115, "fabric", 0.25)
    i.p("shell", 0, -D / 2 + 0.07, W - 0.04, 0.14, seat - 0.06, H - seat + 0.06, "fabric", round=0.2, side=[[0, 0.4, 0.94], [0.12, 0.25, 0.99], [0.5, 0.04, 1], [0.75, 0, 0.75], [1, 0, 0.3]])  # fmt: skip


def skogsta_counter_chair(i):
    chair(i, "bar stool", "counter", "wood", "spindle")
    W, D, H = i.W, i.D, i.H
    seat, mid = 0.63, 0.025
    turned(i, 0, mid, W, seat - 0.032, 0.032, "wood", [[0, 0], [0.93, 0], [1, 0.5], [0.97, 1], [0, 1]], D - 0.055)
    low, high = (W / 2 - 0.018, D / 2 - 0.018), (0.125, 0.125)
    splayed(i, 0.034, low, high, seat - 0.03, "wood")
    for s in SIDES:
        i.box(s * 0.125, mid - 0.02, 0.035, 0.3, seat - 0.055, 0.025, "wood")

    def at(y):
        k = y / (seat - 0.03)
        return low[0] + (high[0] - low[0]) * k, low[1] + (high[1] - low[1]) * k

    for y, ends in ((0.2, ("front",)), (0.235, SIDES), (0.28, ("back",))):
        x, z = at(y)
        for e in ends:
            if e in SIDES:
                i.cyl(e * x, 0, 0.022, 2 * z, y, 0.022, "wood", axis="z")
            else:
                i.cyl(0, z if e == "front" else -z, 2 * x, 0.022, y, 0.022, "wood", axis="x")

    def lean(y):
        return -0.13 - 0.045 * (y - seat) / (H - seat)

    r, t = 0.165, 0.024
    spring = H - r
    bow = [*arc(0, spring, r, 0, 2, 11), *arc(0, spring, r - t, 2, 0, 11)]
    plate(i, "z", lean(spring + r / 2), t, bow, "wood")
    for s in SIDES:
        rod(i, (s * (r - 0.032), seat - 0.01, lean(seat)), (s * (r - t / 2), spring + 0.006, lean(spring + r / 2)), t, "wood")  # fmt: skip
    for x in (-0.09, -0.03, 0.03, 0.09):
        y = spring + ((r - t / 2) ** 2 - x * x) ** 0.5
        rod(i, (x * 0.85, seat - 0.005, lean(seat)), (x, y, lean(spring + r / 2)), 0.012, "wood")


def stig_counter_chair(i):
    chair(i, "bar stool", "counter", "stackable")
    W, D, H = i.W, i.D, i.H
    seat, t = 0.63, 0.018
    x, front, rear = W / 2 - 0.01, D / 2 - 0.01, -D / 2 + 0.01
    neck = 0.155
    for s in SIDES:
        rod(i, (s * x, 0, front), (s * neck, seat - 0.02, 0.15), t, "dark")
        rod(i, (s * x, 0, rear), (s * 0.172, seat - 0.02, -0.12), t, "dark")
        rod(i, (s * 0.165, seat - 0.03, -0.13), (s * 0.15, H - 0.1, rear + 0.01), t, "dark")
        i.cyl(s * 0.165, 0.01, t, 0.29, seat - 0.035, t, "dark", axis="z")
        i.cyl(s * (x - 0.014), 0, 0.014, 2 * front - 0.05, 0.185, 0.014, "dark", axis="z")
    i.cyl(0, front - 0.018, 2 * x - 0.02, 0.014, 0.185, 0.014, "dark", axis="x")
    i.cyl(0, 0.158, 2 * neck + 0.02, 0.014, 0.52, 0.014, "dark", axis="x")
    i.p("shell", 0, 0.025, W - 0.03, 0.34, seat - 0.04, 0.045, "dark", round=0.4, side=[[0, 0.55, 1], [0.35, 0.3, 0.75], [0.8, 0.45, 0.9], [1, 0, 0.45]], plan=[[0, 0.92], [0.7, 1], [1, 0.94]])  # fmt: skip
    half, low = W / 2 - 0.02, H - 0.165
    board = [(-half * 0.97, H), (half * 0.97, H), (half, H - 0.01), (half * 0.95, low + 0.03), (half * 0.6, low + 0.008), (0, low), (-half * 0.6, low + 0.008), (-half * 0.95, low + 0.03), (-half, H - 0.01)]  # fmt: skip
    plate(i, "z", rear + 0.012, 0.014, board, "dark")


def stein_dining_chair(i):
    chair(i, "dining", "transparent", "plastic")
    W, D, H = i.W, i.D, i.H
    seat = 0.45
    turned(i, 0, 0.045, 0.42, seat - 0.03, 0.03, "glass", [[0, 0], [0.97, 0], [1, 0.4], [0.97, 1], [0, 1]])
    for s, t in CORNERS:
        x, z = (0.15, 0.17) if t > 0 else (0.16, -0.125)
        foot = D / 2 - 0.02 if t > 0 else -D / 2 + 0.02
        i.p("loft", s * 0.2, foot, 0.032, 0.032, 0, 0.3, "glass", tx=s * (x + 0.01), tz=z + 0.01 * t)
        i.p("loft", s * (x + 0.01), z + 0.01 * t, 0.032, 0.032, 0.3, seat - 0.3, "glass", tx=s * x, tz=z)
        i.cyl(s * 0.2, foot, 0.034, 0.034, 0, 0.012, "dark")
    for s in SIDES:
        i.p("loft", s * 0.165, -0.145, 0.05, 0.02, seat - 0.03, 0.26, "glass", tx=s * 0.195, tz=-0.215, tw=0.045)
    i.p("loft", 0, -0.212, 0.435, 0.02, 0.665, H - 0.665, "glass", tz=-D / 2 + 0.01, tw=W - 0.01)


def dalfred_bar_stool(i):
    i.tags("adjustable", "bar stool", "seat")
    H = i.H
    top = 0.5
    for s, t in CORNERS:
        i.p("loft", s * 0.225, t * 0.225, 0.034, 0.034, 0, top, "body", tx=s * 0.055, tz=t * 0.055)
    i.cyl(0, 0, 0.15, 0.15, top - 0.02, 0.014, "dark")
    i.cyl(0, 0, 0.21, 0.21, top - 0.115, 0.016, "dark")
    i.cyl(0, 0, 0.055, 0.055, top - 0.12, 0.12, "dark")
    i.cyl(0, 0, 0.026, 0.026, top - 0.01, H - top - 0.01, "metal")
    turned(i, 0, 0, 0.3, H - 0.022, 0.022, "dark", [[0, 0], [0.94, 0], [1, 0.35], [1, 0.75], [0.96, 1], [0, 1]])
    y, r = 0.16, 0.228
    for k in range(12):
        a, b = (k * tau / 12, (k + 1) * tau / 12)
        rod(i, (r * cos(a), y, r * sin(a)), (r * cos(b), y, r * sin(b)), 0.014, "dark")


def tarno_side(i, x, a, b, thick):
    """Crossed bars in the side plane x, each from (z, y) to (z, y), with its little feet."""
    for s in SIDES:
        for (z, y), (tz, ty) in (a, b):
            rod(i, (s * x, y, z), (s * x, ty, tz), thick, "dark")
            i.cyl(s * x, z, 0.022, 0.022, 0, 0.014, "dark")


def tarno_folding_garden_chair(i):
    chair(i, "garden chair", "folding", "bistro")
    W, D, H = i.W, i.D, i.H
    x, t, seat = W / 2 - 0.035, 0.013, 0.45
    f, r = D / 2 - 0.012, -D / 2 + 0.012
    tarno_side(i, x, ((f, 0), (-0.13, seat)), ((r, 0), (0.12, seat - 0.015)), t)
    for s in SIDES:
        rod(i, (s * x, seat - 0.005, -0.13), (s * x, H - 0.01, r), t, "dark")
        i.box(s * x, 0.01, 0.014, 0.3, seat - 0.028, 0.014, "dark")

    def on(a, b, y):
        return a + (b - a) * y / seat

    for z, y in ((on(f, -0.13, 0.05), 0.05), (on(r, 0.12, 0.05), 0.05), (on(f, -0.13, 0.33), 0.33)):
        i.cyl(0, z, 2 * x, 0.011, y, 0.011, "dark", axis="x")
    for j in range(5):
        i.box(0, 0.02 + (j - 2) * 0.067, W, 0.05, seat - 0.014, 0.014, "wood")
    for y in (H - 0.14, H - 0.048):
        z = -0.13 + (r + 0.13) * (y - seat) / (H - seat)
        i.p("loft", 0, z + 0.008, W, 0.012, y, 0.045, "wood", tz=z + 0.002)


def tarno_folding_garden_table(i):
    i.meta["surface"] = True
    i.tags("table", "folding", "bistro")
    W, D, H = i.W, i.D, i.H
    long, t, top = W > 0.8, 0.014, H - 0.03
    x, z = W / 2 - 0.05, D / 2 - 0.02
    tarno_side(i, x, ((z, 0), (-z + 0.03, top)), ((-z, 0), (z - 0.03, top)), t)

    def on(y):
        return z - (2 * z - 0.03) * y / top

    for s in SIDES:
        i.cyl(0, s * on(0.11), 2 * x, 0.012, 0.11, 0.012, "dark", axis="x")
        i.box(s * x, 0, 0.018, D - 0.03, top - 0.002, 0.018, "dark")
        rod(i, (s * x, top * 0.56, 0), (s * (x - 0.16), top + 0.005, 0), 0.009, "dark")
    if long:
        i.cyl(0, 0, 2 * x, 0.012, top * 0.52, 0.012, "dark", axis="x")
    for s in SIDES if long else [0]:
        i.box(s * (x - 0.16), 0, 0.05 if long else 2 * x - 0.28, D - 0.03, top, 0.014, "dark" if not long else "wood")
    for j in range(8):
        i.box(0, (j - 3.5) * D / 8, W, D / 8 - 0.014, H - 0.016, 0.016, "wood")


# ------------------------------------------------------------------------------------------- footstools and pouffes


def glostad_padded_footstool(i):
    i.tags("pouffe", "ottoman")
    W, D, H = i.W, i.D, i.H
    for s, t in CORNERS:
        i.cyl(s * (W / 2 - 0.05), t * (D / 2 - 0.05), 0.026, 0.026, 0, 0.2, "dark")
    soft(i, 0, 0, W, D, 0.18, H - 0.18, "fabric", 0.13)


def box_footstool(i, foot, inset, lid):
    """A stool with room inside: the lid is the cushion."""
    i.tags("storage", "footrest", "pouffe", "ottoman")
    W, D, H = i.W - 2 * inset, i.D - 2 * inset, i.H
    t, high = 0.03, lid - foot
    i.box(0, 0, W, D, foot, 0.02, "fabric")
    for s in SIDES:
        i.box(s * (W - t) / 2, 0, t, D, foot + 0.02, high - 0.02, "fabric")
        i.box(0, s * (D - t) / 2, W - 2 * t, t, foot + 0.02, high - 0.02, "fabric")
    if inset > 0.01:  # the lid reaches further back than the box: its hinge strip closes the gap
        i.box(0, (inset + 0.008 - i.D) / 2, W - 0.04, inset, lid - 0.03, 0.036, "fabric")
    b = i.bind("lid", "back", 73)
    edge = H - 0.024
    i.box(0, 0, i.W - 0.008, i.D - 0.008, lid + 0.0015, edge - lid - 0.0015, "fabric", bind=b)
    soft(i, 0, 0, i.W, i.D, edge - 0.008, 0.016, "fabric", 0.5, bind=b)
    i.p("loft", 0, 0, i.W - 0.012, i.D - 0.012, edge, H - edge, "fabric", tw=i.W - 0.13, td=i.D - 0.13, bind=b)


def strandmon_footstool(i):
    box_footstool(i, 0.14, 0.018, 0.32)
    for s, t in CORNERS:
        turned(i, s * (i.W / 2 - 0.07), t * (i.D / 2 - 0.07), 0.046, 0, 0.145, "dark", [[0, 0], [0.55, 0], [1, 1], [0, 1]])  # fmt: skip


def kivik_storage_footstool(i):
    box_footstool(i, 0.03, 0.004, 0.27)
    for s, t in CORNERS:
        i.box(s * (i.W / 2 - 0.09), t * (i.D / 2 - 0.09), 0.07, 0.07, 0, 0.035, "dark")


def lillesater_round_pouffe(i):
    i.tags("footstool", "ottoman", "round")
    i.circle_symbol()
    for s, t in CORNERS:
        i.cyl(s * 0.17, t * 0.17, 0.035, 0.035, 0, 0.04, "dark")
    turned(i, 0, 0, i.W, 0.02, i.H - 0.02, "fabric", [[0, 0], [0.82, 0], [0.94, 0.08], [0.99, 0.22], [1, 0.42], [0.99, 0.65], [0.95, 0.81], [0.85, 0.92], [0.6, 0.985], [0, 1]])  # fmt: skip


def tolkning_storage_stool(i):
    i.tags("storage", "pouffe", "rattan", "woven")
    i.circle_symbol()
    W, H = i.W, i.H
    for s, t in CORNERS:
        i.cyl(s * 0.15, t * 0.15, 0.016, 0.016, 0, 0.02, "wood")
    body = 0.345
    turned(i, 0, 0, W - 0.01, 0.012, body - 0.012, "wood", [[0, 0], [1, 0], [0.985, 0.23], [1, 0.25], [0.985, 0.47], [1, 0.49], [0.985, 0.72], [1, 0.74], [1, 1], [0.92, 1], [0.92, 0.05], [0, 0.05]])  # fmt: skip
    b = i.bind("lid", "back", 74)
    turned(i, 0, 0, W, body, H - body, "wood", [[0, 0], [0.98, 0], [1, 0.15], [1, 0.45], [0.97, 0.6], [0.88, 0.78], [0.6, 0.94], [0.3, 1], [0, 1]], bind=b)  # fmt: skip
    # the hinge: a round lid touches its basket in one point only, so a strap on both sides of the joint closes the gap
    i.box(0, 0.016 - W / 2, 0.16, 0.028, body - 0.03, 0.03, "wood")
    i.box(0, 0.016 - W / 2, 0.16, 0.032, body, 0.025, "wood", bind=b)


def alseda_woven_floor_stool(i):
    i.tags("pouffe", "round", "woven")
    i.circle_symbol()
    W, H = i.W, i.H
    turned(i, 0, 0, W - 0.006, 0, H, "wood", [[0, 0], [0.68, 0], [0.88, 0.1], [0.98, 0.3], [1, 0.48], [0.98, 0.66], [0.9, 0.85], [0.76, 0.96], [0.58, 1], [0.35, 0.96], [0.12, 0.9], [0, 0.9]])  # fmt: skip
    for y, r in ((0.16, 0.93), (0.32, 0.99), (0.48, 1.0), (0.64, 0.99), (0.8, 0.935)):
        turned(i, 0, 0, W * r, y * H - 0.003, 0.006, "dark", [[0.97, 0], [1, 0.5], [0.97, 1]])


# ----------------------------------------------------------------------------------------------------------- sofas


def sofa(i):
    i.tags("sofa", "couch", "settee")


def cushion_back(i, x, w, z, d, y, h, colour="fabric", soft_edge=0.45):
    """A loose back cushion that leans back a little and is round at the top."""
    i.p("shell", x, z, w, d, y, h, colour, round=soft_edge, side=[[0, 0.18, 0.9], [0.2, 0.06, 1], [0.5, 0, 0.99], [0.8, 0, 0.82], [1, 0.08, 0.5]])  # fmt: skip


def gullvalla_low_arm_sofa(i):
    sofa(i)
    W, D, H = i.W, i.D, i.H
    foot, arm = 0.14, 0.14
    for s, t in CORNERS:
        turned(i, s * (W / 2 - 0.075), t * (D / 2 - 0.08), 0.05, 0, foot + 0.01, "dark", [[0, 0], [0.5, 0], [0.62, 0.6], [0.9, 0.64], [0.9, 0.75], [1, 0.8], [1, 1], [0, 1]])  # fmt: skip
    b, f = -D / 2, D / 2
    side = [(b, foot), (f - 0.01, foot), (f, foot + 0.02), (f, 0.47), (f - 0.02, 0.515), (f - 0.06, 0.53), (0.03, 0.545), (-0.06, 0.565), (-0.14, 0.61), (-0.22, 0.655), (-0.28, 0.67), (b + 0.02, 0.675), (b, 0.66)]  # fmt: skip
    for s in SIDES:
        plate(i, "x", s * (W - arm) / 2, arm, side, "fabric")
    w = W - 2 * arm
    i.box(0, -0.02, w, D - 0.06, foot, 0.1, "fabric")
    i.box(0, b + 0.07, w, 0.14, foot, 0.535, "fabric")
    for s in SIDES:
        soft(i, s * w / 4, 0.075, w / 2 - 0.003, D - 0.16, foot + 0.005, 0.29, "fabric", 0.14)
        cushion_back(i, s * w / 4, w / 2 - 0.004, -0.19, 0.3, 0.42, H - 0.42)


def hyltarp_skirted_sofa(i):
    sofa(i)
    W, D, H = i.W, i.D, i.H
    arm, hem, seat = 0.13, 0.3, 0.49
    i.p("loft", 0, 0, W, D, 0.004, hem, "fabric", tw=W - 0.03, td=D - 0.03)
    for s in SIDES:
        i.box(s * (W - 0.03 - arm) / 2, 0, arm, D - 0.03, hem, 0.335, "fabric")
        for z in (D / 2 - 0.008,):  # the pleats at the corners
            i.p("loft", s * (W / 2 - arm - 0.008), z, 0.006, 0.01, 0.006, hem - 0.03, "cushion", tz=z - 0.014)
            i.p(
                "loft", s * (W / 2 - 0.005), z - 0.1, 0.008, 0.006, 0.006, hem - 0.03, "cushion", tx=s * (W / 2 - 0.019)
            )
    w = W - 0.03 - 2 * arm
    i.box(0, -D / 2 + 0.095, w, 0.16, hem, 0.38, "fabric")
    soft(i, 0, 0.08, w - 0.004, D - 0.2, hem + 0.01, seat - hem - 0.01, "fabric", 0.35)
    for s in SIDES:
        cushion_back(i, s * w / 4, w / 2 - 0.004, -0.235, 0.32, seat - 0.02, H - seat + 0.02, soft_edge=0.17)
        soft(i, s * (w / 2 - 0.15), 0.02, 0.4, 0.11, seat - 0.005, 0.29, "cushion", 0.35, rot=s * 32)


def jattebo_single_seat(i):
    sofa(i)
    i.tags("modular", "storage", "corduroy")
    W, D, H = i.W, i.D, i.H
    back, foot, lid, t = 0.25, 0.02, 0.27, 0.03
    deep, mid = D - back - 0.002, back / 2
    for s, e in CORNERS:
        i.box(s * (W / 2 - 0.07), e * (D / 2 - 0.07), 0.05, 0.05, 0, foot + 0.01, "dark")
    soft(i, 0, (back - D) / 2, W, back, foot, H - foot, "fabric", 0.2)
    i.box(0, mid, W - 0.01, deep - 0.01, foot, 0.02, "fabric")
    for s in SIDES:
        i.box(s * (W - 0.01 - t) / 2, mid, t, deep - 0.01, foot + 0.02, lid - foot - 0.02, "fabric")
        i.box(0, mid + s * (deep - 0.01 - t) / 2, W - 0.01 - 2 * t, t, foot + 0.02, lid - foot - 0.02, "fabric")
    soft(i, 0, mid, W, deep, lid + 0.001, 0.19, "fabric", 0.14, bind=i.bind("lid", "back", 49))


def dyvlinge_lounge_chair(i):
    i.tags("armchair", "swivel", "corduroy")
    W, D, H = i.W, i.D, i.H
    r = 0.28
    for k in range(5):
        a = (k / 5 + 0.05) * tau
        i.p("loft", r * cos(a), r * sin(a), 0.035, 0.035, 0, 0.055, "metal", tx=0.02 * cos(a), tz=0.02 * sin(a), tw=0.04, td=0.04)  # fmt: skip
    i.cyl(0, 0, 0.05, 0.05, 0.02, 0.14, "metal")
    i.p("loft", 0, 0, 0.16, 0.16, 0.15, 0.065, "fabric", tw=W - 0.1, td=D - 0.2)
    soft(i, 0, 0.02, W - 0.02, D - 0.06, 0.205, 0.07, "fabric", 0.45)
    soft(i, 0, 0.08, W, D - 0.16, 0.25, 0.135, "fabric", 0.5)
    i.p("shell", 0, -0.215, W - 0.01, 0.34, 0.24, H - 0.24, "fabric", round=0.3, side=[[0, 0.35, 0.92], [0.14, 0.2, 0.99], [0.34, 0.08, 1], [0.62, 0, 0.8], [0.86, 0.02, 0.5], [1, 0.12, 0.34]])  # fmt: skip
    for s in SIDES:
        for z in (0.03, 0.2):
            i.cyl(s * 0.11, z, 0.03, 0.03, 0.378, 0.011, "cushion")
        for z, y in ((-0.155, 0.5), (-0.105, 0.4)):
            i.p("sphere", s * 0.1, z + 0.012, 0.03, 0.03, y, 0.03, "cushion")


# ---------------------------------------------------------------------------------------------------- office chairs


def desk_chair(i):
    i.tags("swivel", "office", "chair", "desk chair")


def alefjall_padded_desk_chair(i):
    desk_chair(i)
    H = i.H
    castor_base(i, 0.295, 0.07, "dark", "dark", "dark", 0.37)
    i.box(0, 0, 0.16, 0.2, 0.36, 0.05, "dark")
    soft(i, 0, 0.025, 0.52, 0.49, 0.4, 0.105, "fabric", 0.35)
    i.box(0, -0.215, 0.1, 0.014, 0.4, 0.24, "dark")
    soft(i, 0, -0.235, 0.5, 0.085, 0.585, H - 0.585, "fabric", 0.45)
    for s in SIDES:
        x = s * 0.285
        rod(i, (s * 0.1, 0.395, -0.03), (x, 0.395, -0.03), 0.018, "dark")
        rod(i, (x, 0.39, -0.03), (x, 0.69, 0.04), 0.018, "dark")
        rod(i, (x, 0.685, 0.04), (s * 0.235, 0.685, -0.22), 0.018, "dark")
        soft(i, x, 0.0, 0.065, 0.25, 0.69, 0.045, "fabric", 0.45)
        i.p("sphere", s * 0.1, -0.193, 0.022, 0.012, 0.79, 0.022, "cushion")
        i.p("sphere", s * 0.1, 0.04, 0.022, 0.022, 0.497, 0.012, "cushion")


def hattefjall_desk_chair(i):
    desk_chair(i)
    H = i.H
    castor_base(i, 0.31, 0.075, "white", "white", "metal", 0.4)
    i.box(0, 0, 0.2, 0.26, 0.385, 0.04, "white")
    i.p("shell", 0, 0.0, 0.56, 0.52, 0.42, 0.15, "fabric", round=0.45, side=[[0, 0.3, 1], [0.12, 0.1, 0.95], [0.4, 0, 0.62], [0.75, 0.02, 0.5], [1, 0.15, 0.4]], plan=[[0, 0.75], [0.3, 1], [0.7, 0.96], [1, 0.72]])  # fmt: skip
    soft(i, 0, 0.055, 0.46, 0.4, 0.45, 0.07, "fabric", 0.5)
    low, high = 0.535, H

    def egg(scale):
        mid, tall = (low + high) / 2, (high - low) / 2 * scale
        pts = []
        for k in range(20):
            a = k * tau / 20
            v = sin(a)
            pts.append((0.24 * scale * cos(a) * (1 - 0.2 * v), mid + tall * v))
        return pts

    plate(i, "z", -0.245, 0.036, egg(1), "fabric")
    plate(i, "z", -0.22, 0.018, egg(0.95), "fabric")
    i.box(0, -0.27, 0.07, 0.03, 0.4, 0.36, "white")
    i.box(0, -0.2, 0.07, 0.16, 0.395, 0.03, "white")
    for s in SIDES:
        i.p("loft", s * 0.265, -0.03, 0.03, 0.07, 0.42, 0.25, "white", tx=s * 0.305, tz=-0.02, td=0.05)
        soft(i, s * 0.3, 0.02, 0.08, 0.25, 0.665, 0.03, "white", 0.5)
        i.box(s * 0.19, -0.03, 0.17, 0.05, 0.415, 0.02, "white")


def jarvfjallet_office_chair(i):
    desk_chair(i)
    H = i.H
    castor_base(i, 0.31, 0.075, "dark", "dark", "metal", 0.4)
    i.box(0, 0, 0.2, 0.26, 0.385, 0.04, "dark")
    soft(i, 0, 0.035, 0.52, 0.49, 0.42, 0.095, "fabric", 0.45)
    i.p("loft", 0, -0.215, 0.5, 0.02, 0.47, 0.75, "body", tz=-0.265, tw=0.28)
    for s in SIDES:
        i.p("loft", s * 0.25, -0.215, 0.022, 0.034, 0.46, 0.77, "dark", tx=s * 0.142, tz=-0.265)
        i.p("loft", s * 0.265, -0.03, 0.03, 0.06, 0.43, 0.23, "dark", tx=s * 0.3, tz=-0.01)
        soft(i, s * 0.296, 0.02, 0.085, 0.25, 0.655, 0.03, "dark", 0.5)
        i.box(s * 0.19, -0.03, 0.17, 0.05, 0.42, 0.02, "dark")
    i.p("loft", 0, -0.237, 0.055, 0.02, 0.42, 0.84, "dark", tz=-0.29)
    soft(i, 0, -0.215, 0.22, 0.05, 0.6, 0.12, "dark", 0.45)
    soft(i, 0, -0.25, 0.33, 0.1, H - 0.185, 0.185, "fabric", 0.42)


# ------------------------------------------------------------------------------------------------ desk and storage


def drawer_box(i, w, d, back, high, low, slab, colour="white"):
    shell_case(i, w, back, back + d, low, high, slab, (low, high - slab), colour)


def friidrott_drawer_unit(i):
    i.meta["surface"] = True
    i.tags("desk drawers", "castors")
    W, D, H = i.W, i.D, i.H
    low, slab = 0.045, 0.016
    for s, t in CORNERS:
        i.cyl(s * (W / 2 - 0.04), t * (D / 2 - 0.04), 0.018, 0.04, 0, 0.04, "metal", axis="x")
        i.box(s * (W / 2 - 0.04), t * (D / 2 - 0.04), 0.024, 0.024, 0.02, low - 0.018, "metal")
    drawer_box(i, W, D, -D / 2, H, low, slab)
    w = W - 2 * slab - 0.004
    step = (H - low - 2 * slab) / 4
    h = step - 0.004
    shape = notched(w, h, 0.17, 0.034, 1)
    for j in range(4):
        notch_drawer(i, 4 - j, 0, low + slab + 0.002 + j * step, w, h, D / 2 - 0.001, D - 0.05, shape, (0.17, 0.036))


def moppe_mini_chest(i):
    i.meta.update(mount="surface", surface=True)
    i.tags("desk organiser", "plywood")
    W, D, H = i.W, i.D, i.H
    slab, front = 0.009, D / 2 - 0.004
    drawer_box(i, W, D, -D / 2, H, 0, slab)
    step = (H - slab) / 3
    for j in (1, 2):
        i.box(0, 0.004, W - 2 * slab, D - 0.01, j * step, slab, "white")
    number = 1
    for j, count in enumerate((3, 2, 1) if W > 0.4 else (2, 2, 2)):
        y = (2 - j) * step + slab
        cell = (W - slab) / count
        for k in range(count):
            x = -W / 2 + slab / 2 + (k + 0.5) * cell
            if k:
                i.box(x - cell / 2, 0.002, slab * 0.7, D - 0.012, y, step - slab, "white")
            w, h = cell - slab - 0.001, step - slab - 0.003
            notch_drawer(i, number, x, y + 0.001, w, h, front, D - 0.03, notched(w, h, 0.03, 0.036), (0.032, 0.038))
            number += 1


def tjabba_magazine_file(i):
    i.tags("storage", "organiser", "paper", "file holder", "smile")
    i.meta["mount"] = "surface"
    W, D, H = i.W, i.D, i.H
    t, f, b = 0.003, D / 2, -D / 2
    side = [(b, 0), (f, 0), (f, H - 0.02), (f - 0.03, H - 0.004), (f - 0.055, H), (f - 0.08, H - 0.012), (f - 0.095, H - 0.04), (0.02, 0.2), (0.005, 0.175), (-0.02, 0.165), (b + 0.01, 0.175), (b, 0.17)]  # fmt: skip
    for s in SIDES:
        plate(i, "x", s * (W - t) / 2, t, side, "white")
    i.box(0, 0, W - 2 * t, D, 0, t, "white")
    i.box(0, f - t / 2 - 0.0005, W - 2 * t, t, t, H - 0.02 - t, "white")
    i.box(0, b + t / 2, W - 2 * t, t, t, 0.165, "white")
    for s in SIDES:
        i.cyl(s * 0.017, f - 0.001, 0.009, 0.002, 0.083, 0.009, "dark", axis="z")
    plate(i, "z", f - 0.001, 0.002, [(0.023 * cos(k * pi / 8), 0.072 - 0.025 * sin(k * pi / 8)) for k in range(9)], "dark")  # fmt: skip


def vattenkar_monitor_riser(i):
    i.meta.update(mount="surface", surface=True)
    i.tags("laptop stand", "plywood")
    W, D, H = i.W, i.D, i.H
    t = 0.011
    plate(i, "z", 0, D, bridge(W / 2, H, 0.045, t), "wood")
    plate(i, "z", 0, D - 0.002, bridge(W / 2 - t, H * 0.57, 0.035, t), "body")
    for half, high, r in ((W / 2 - t * 0.3, H - t * 0.3, 0.045 - t * 0.3), (W / 2 - 1.3 * t, H * 0.57 - 0.3 * t, 0.035 - 0.3 * t)):  # fmt: skip
        plate(i, "z", D / 2 - 0.002, 0.004, bridge(half, high, r, t * 0.4), "dark")


def symfonisk_wifi_speaker(i):
    i.tags("Sonos", "wifi", "music", "bookshelf")
    i.meta.update(mount="surface", electric=True)
    W, D, H = i.W, i.D, i.H
    flat = W > H
    soft(i, 0, -0.003, W, D - 0.006, 0, H, "white", 0.12)
    i.box(0, D / 2 - 0.004, W - 0.012, 0.006, 0.006, H - 0.012, "fabric")
    f = D / 2 - 0.0015
    if flat:
        plate(i, "z", f, 0.003, pill(W / 2 - 0.038, H / 2, 0.014, 0.047), "white")
        i.box(-W / 2 + 0.01, f, 0.008, 0.003, H / 2 - 0.018, 0.036, "white")
    else:
        plate(i, "z", f, 0.003, pill(0, 0.038, 0.047, 0.014), "white")
        i.box(0, f, 0.036, 0.003, H - 0.014, 0.008, "white")
    for k in range(4):  # three buttons and the status light
        u = (k - 1.5) * 0.0105
        x, y = (W / 2 - 0.038, H / 2 + u) if flat else (u, 0.038)
        if k < 3:
            i.cyl(x, f + 0.001, 0.005, 0.001, y - 0.0025, 0.005, "dark", axis="z")
        else:
            i.box(x, f + 0.001, 0.003, 0.001, y - 0.0015, 0.003, "white", glow=True)


# ----------------------------------------------------------------------------------------------------------- lamps


def storsegel_table_lamp(i):
    i.meta.update(light="table", electric=True, mount="surface")
    i.tags("lamp", "light", "tripod")
    W, H = i.W, i.H
    y = 0.45 * H
    for k in range(3):
        a = (k / 3 + 1 / 12) * tau
        i.p("loft", 0.079 * cos(a), 0.079 * sin(a), 0.021, 0.021, 0, y + 0.03, "wood", tx=0.022 * cos(a), tz=0.022 * sin(a))  # fmt: skip
    i.cyl(0, 0, 0.05, 0.05, y + 0.015, 0.014, "white")
    turned(i, 0, 0, W - 0.002, y, H - y, "white", [[0.9, 0], [1, 0], [1, 1], [0.97, 1], [0.95, 0.3], [0, 0.3]], glow=True)  # fmt: skip


def pelarboj_pencil_lamp(i):
    i.meta.update(mount="surface", electric=True, light="table")
    i.tags("pencil", "led", "children")
    W, H = i.W, i.H

    def six(r):
        return [(r * cos((k + 0.5) * tau / 6), r * sin((k + 0.5) * tau / 6)) for k in range(6)]

    plate(i, "y", 0, 0.16 * H, six(W / 2), "white")
    plate(i, "y", 0.16 * H, 0.6 * H, six(W / 2 - 0.0012), "accent", glow=True)
    turned(i, 0, 0, W, 0.75 * H, 0.185 * H, "white", [[0, 0], [1, 0], [1, 0.05], [0.4, 1], [0, 1]])
    turned(i, 0, 0, W * 0.42, 0.915 * H, 0.085 * H, "white", [[0, 0], [1, 0], [0.97, 0.3], [0.78, 0.65], [0.45, 0.92], [0, 1]])  # fmt: skip


def flush(i, dome):
    i.tags("lamp", "light", "flush mount")
    wall = i.layout == "wall"
    i.meta.update(electric=True)
    W, D, H = i.W, i.D, i.H
    if wall:
        i.meta.update(mount="wall", light="wall", wall_y=1.68)
        i.cyl(0, -D / 2 + 0.01, W * 0.84, 0.02, H * 0.08, H * 0.84, "white", axis="z")
        if dome:
            i.p("sphere", 0, 0.008, W, D - 0.016, 0, H, "white", glow=True)
        else:
            for w, a, b in ((0.91, 0.018, 0.03), (1, 0.03, 0.05), (0.95, 0.05, 0.06)):
                i.cyl(0, -D / 2 + (a + b) / 2, W * w, b - a, H * (1 - w) / 2, H * w, "white", axis="z", glow=True)
        return
    i.meta.update(mount="ceiling", light="ceiling")
    i.cyl(0, 0, W * 0.84, W * 0.84, H - 0.02, 0.02, "white")
    shape = [[0, 0], [0.3, 0.035], [0.55, 0.13], [0.78, 0.33], [0.93, 0.57], [1, 0.78], [0.97, 0.86], [0.84, 1], [0, 1]]
    if not dome:
        shape = [[0, 0], [0.9, 0], [0.96, 0.07], [1, 0.25], [1, 0.33], [0.88, 1], [0, 1]]
    turned(i, 0, 0, W, 0, H - 0.016, "white", shape, glow=True)


def barlast_ceiling_wall(i):
    flush(i, True)


def stoftmoln_ceiling_wall(i):
    flush(i, False)


# --------------------------------------------------------------------------------------------------------- kitchen


def bekvam_block_trolley(i):
    i.meta["surface"] = True
    i.tags("trolley", "cart", "wheels", "kitchen island")
    W, D, H = i.W, i.D, i.H
    t, top = 0.045, H - 0.035
    x, z = W / 2 - 0.05, D / 2 - 0.05
    i.p("rbox", 0, 0, W, D, top, 0.035, "wood", round=0.15)
    for s, e in CORNERS:
        low = 0.095 if s < 0 else 0
        i.box(s * x, e * z, t, t, low, top - low, "wood")
        if low:
            i.cyl(s * x, e * z, 0.024, 0.075, 0, 0.075, "dark", axis="x")
            i.box(s * x, e * z, 0.032, 0.03, 0.06, 0.036, "metal")
    for s in SIDES:
        i.box(0, s * z, 2 * x - t, 0.02, top - 0.09, 0.09, "wood")
        i.box(s * x, 0, 0.02, 2 * z - t, top - 0.09, 0.09, "wood")
    for y in (0.2, 0.46):
        for s in SIDES:
            i.box(0, s * (z + 0.008), 2 * x + 0.03, 0.022, y, 0.03, "wood")
        for j in range(7):
            i.box((j - 3) * 0.064, 0, 0.036, 2 * z + 0.038, y + 0.03, 0.014, "wood")


def koncis_pan_with_rack(i):
    i.meta["mount"] = "surface"
    i.tags("baking", "roasting")
    W, D, H = i.W, i.D, i.H
    w, d, t, rim = W - 0.04, D - 0.02, 0.003, 0.012
    i.box(0, 0, w - 0.02, d - 0.02, 0, t, "metal")
    for s in SIDES:
        i.p("loft", s * (w / 2 - 0.012), 0, t, d - 0.022, 0, H - t, "body", tx=s * (w / 2 - t / 2), td=d)
        i.p("loft", 0, s * (d / 2 - 0.012), w - 0.022, t, 0, H - t, "body", tz=s * (d / 2 - t / 2), tw=w)
        i.box(s * (w / 2 + rim / 2 - t), 0, rim, d + 2 * rim - 0.006, H - t, t, "body")
        i.box(0, s * (d / 2 + rim / 2 - t), w, rim, H - t, t, "body")
        # The handle: a wire loop that folds down against the short end.
        x = s * (W / 2 - 0.006)
        loop = [(-0.05, 0.048), (-0.042, 0.018), (0.042, 0.018), (0.05, 0.048), (0.045, 0.048), (0.038, 0.023), (-0.038, 0.023), (-0.045, 0.048)]  # fmt: skip
        plate(i, "x", x, 0.005, loop, "metal")
        for z in SIDES:
            i.box(s * (w / 2 + 0.005), z * 0.0475, 0.022, 0.012, 0.042, 0.01, "metal")
        i.cyl(0, s * 0.1, w - 0.016, 0.004, 0.026, 0.004, "metal", axis="x")
        i.cyl(s * (w / 2 - 0.03), 0, 0.004, d - 0.03, 0.026, 0.004, "metal", axis="z")
    for j in range(13):
        i.cyl((j - 6) * 0.022, 0, 0.003, d - 0.06, 0.029, 0.003, "metal", axis="z")


def snurrad_fridge_tray(i):
    i.meta["mount"] = "surface"
    i.tags("lazy susan", "turntable", "organiser")
    W, D, H = i.W, i.D, i.H

    def outline(shrink):
        a, b = W / 2 - shrink, D / 2 - shrink
        right = [(a - 0.085 * abs(v) ** 2.2, b * v) for v in (-1, -0.66, -0.33, 0, 0.33, 0.66, 1)]
        return right + [(-x, -z) for x, z in right[:5]] + [(-x, -z) for x, z in right[5:]]

    turned(i, 0, 0, 0.19, 0, 0.012, "body", [[0, 0], [1, 0], [1, 0.6], [0.9, 1], [0, 1]])
    plate(i, "y", 0.01, 0.004, outline(0.002), "glass")
    for a, b, c, e in ((0, 7, 0, 7), (7, 14, 7, 14)):
        ring, hole = outline(0), outline(0.004)
        part = (ring + ring[:1])[a : b + 1]
        back = (hole + hole[:1])[c : e + 1][::-1]
        plate(i, "y", 0.014, H - 0.014, part + back, "glass")
    for r in (0.19, 0.11):
        turned(i, 0, 0, r, 0.014, 0.0015, "body", [[0.93, 0], [1, 0], [1, 1], [0.93, 1]])


def variera_wall_bag_dispenser(i):
    i.meta["mount"] = "wall"
    i.tags("white", "recycling", "carrier bags")
    W, D, H = i.W, i.D, i.H
    b = -D / 2
    bow = [(W / 2, b), (W / 2, 0.0), (0.05, D / 2 - 0.012), (0.025, D / 2 - 0.002), (-0.025, D / 2 - 0.002), (-0.05, D / 2 - 0.012), (-W / 2, 0.0), (-W / 2, b)]  # fmt: skip
    plate(i, "y", 0.008, H - 0.008, [(x * 0.985, z if z == b else z - 0.001) for x, z in bow], "body")
    plate(i, "y", 0, 0.012, bow, "white")
    plate(i, "y", H - 0.012, 0.012, bow, "white")
    for y in (0.045, 0.245):
        plate(i, "z", D / 2 - 0.0035, 0.004, pill(0, y + 0.0825, 0.036, 0.165), "accent")
    for s in SIDES:
        x, z = s * 0.0643, 0.0255  # the middle of the slanted side, which faces 30 degrees to the front
        for j in range(7):
            i.cyl(x, z, 0.004, 0.044, 0.032 + j * 0.057, 0.044, "accent", axis="x", rot=s * 30)


def variera_pan_lid_rack(i):
    i.meta["mount"] = "surface"
    i.tags("extendable", "pan lids", "organiser")
    W, D, H = i.W, i.D, i.H
    pin = 0.008
    x, z = W / 2 - 0.006, D / 2 - 0.006
    n, wide = (7, 0.0045) if i.layout == "extended" else (3, 0.005)  # pushed together it still reads as a zigzag
    at = [-x + 2 * x * k / (n - 1) for k in range(n)]
    for s in SIDES:
        for u in at:
            i.cyl(u, s * z, pin, pin, 0, H, "body")
    for k in range(n - 1):
        for s, y in ((1, 0.012), (-1, 0.014)):
            e = wide
            strip = [(at[k] - e, -s * z), (at[k] + e, -s * z), (at[k + 1] + e, s * z), (at[k + 1] - e, s * z)]
            plate(i, "y", y, 0.002, [(max(-W / 2, min(W / 2, u)), v) for u, v in strip], "body")


def grillskar_outdoor_island(i):
    i.meta["surface"] = True
    i.tags("garden kitchen", "barbecue", "shelves", "stainless steel")
    W, D, H = i.W, i.D, i.H
    top, t = H - 0.035, 0.04
    for s, e in CORNERS:
        i.box(s * (W / 2 - 0.03), e * (D / 2 - 0.03), t, t, 0.012, top - 0.012, "dark")
        i.cyl(s * (W / 2 - 0.03), e * (D / 2 - 0.03), 0.03, 0.03, 0, 0.014, "dark")
    for y in (0.1, 0.48):
        i.box(0, 0, W - 0.085, D - 0.03, y, 0.045, "dark")
        i.box(0, 0, W - 0.03, D - 0.105, y + 0.002, 0.042, "dark")
    for s in SIDES:
        i.box(0, s * (D / 2 - 0.025), W - 0.1, 0.02, top - 0.045, 0.045, "dark")
        i.box(s * (W / 2 - 0.025), 0, 0.02, D - 0.1, top - 0.045, 0.045, "dark")
    i.box(0, 0, W, D, top, 0.018, "metal")
    i.box(0, -D / 2 + 0.004, W, 0.008, top + 0.018, 0.017, "metal")


# ----------------------------------------------------------------------------------------------------------- STUVA


def wire_basket(i, y, w, z, d, h=0.13):
    for s in SIDES:
        for k in range(3):
            i.box(0, z + s * d / 2, w, 0.005, y + k * h / 2.1, 0.006, "metal")
        for k in range(2):
            i.box(s * w / 2, z, 0.005, d, y + k * h / 1.05, 0.006, "metal")
        for u in (-0.48, 0, 0.48):
            i.box(u * w, z + s * d / 2, 0.005, 0.005, y, h, "metal")
    i.box(0, z, w, d, y, 0.004, "metal")


def stuva_wardrobe(i):
    i.tags("toy storage", "nursery", "wardrobe", "clothes")
    W, D, H = i.W, i.D, i.H
    tall = H > 1.5
    slab, front = 0.018, D / 2 - 0.019
    low = H / 3 if tall else 0
    shelves = (0, low - slab / 2, low + 0.19, H - 0.26, H - slab) if tall else (0, 0.3, H - slab)
    shell_case(i, W, -D / 2, front - 0.001, 0, H, slab, shelves)
    wire_basket(i, low + 0.035 if tall else 0.06, W - 0.06, -0.01, D - 0.1)
    for s in SIDES:
        i.box(s * (W / 2 - 0.024), -0.01, 0.014, D - 0.09, (low if tall else 0.03) + 0.155, 0.01, "metal")
    i.cyl(0, 0, W - 2 * slab, 0.022, H - (0.34 if tall else 0.12), 0.022, "metal", axis="x")
    y = low + 0.004
    for s in SIDES:
        b = i.bind("door", "right" if s > 0 else "left", 90)
        i.box(s * W / 4, front + 0.009, W / 2 - 0.004, 0.018, y, H - y - 0.002, "front", bind=b)
        grip(i, s * 0.04, y + (H - y) * 0.5, front + 0.0158, 0.026, 0.1, "dark", b)
    if tall:
        unit, at = H / 12, low
        for number, high in ((1, unit), (2, unit), (3, 2 * unit)):
            at -= high
            b = i.bind(f"drawer_{number}", "drawer")
            base = max(at, slab)
            i.box(0, 0, W - 0.034, D - 0.09, base + 0.002, 0.008, "metal")
            i.box(0, front + 0.009, W - 0.004, 0.018, at + 0.002, high - 0.004, "front", bind=b)
            half, top = W / 2 - 0.03, high * 0.6
            tray = [(-half, 0.01), (half, 0.01), (half, top), (half - 0.01, top), (half - 0.01, 0.02), (0.01 - half, 0.02), (0.01 - half, top), (-half, top)]  # fmt: skip
            plate(i, "z", -0.01, D - 0.07, [(u, base + v) for u, v in tray], "white", bind=b)
            grip(i, 0, at + high - 0.05, front + 0.0158, 0.1, 0.026, "dark", b)


def stuva_toy_bench(i):
    i.meta["surface"] = True
    i.tags("toy storage", "nursery", "toy box", "bench")
    W, D, H = i.W, i.D, i.H
    t, front = 0.02, D / 2
    i.box(0, -0.006, W, D - 0.012, H - 0.03, 0.03, "white")
    for s in SIDES:
        i.box(s * (W - t) / 2, -0.012, t, D - 0.024, 0, H - 0.03, "white")
    i.box(0, -D / 2 + 0.006, W - 2 * t, 0.012, 0, H - 0.03, "white")
    b = i.bind("drawer_1", "drawer")
    i.box(0, -0.02, 0.3, D - 0.1, 0.004, 0.026, "metal")
    i.box(0, front - 0.011, W - 0.006, 0.018, 0.02, H - 0.055, "front", bind=b)
    i.box(0, -0.01, W - 0.07, D - 0.06, 0.03, 0.012, "white", bind=b)
    for s in SIDES:
        i.box(s * (W / 2 - 0.041), -0.01, 0.012, D - 0.06, 0.04, 0.33, "white", bind=b)
        grip(i, s * 0.28 * W, H - 0.1, front - 0.0035, 0.1, 0.03, "dark", b)
    i.box(0, -D / 2 + 0.03, W - 0.094, 0.012, 0.04, 0.33, "white", bind=b)


#: family -> recipe(item); used instead of the shared recipe
PRODUCTS = {
    fn.__name__: fn
    for fn in (
        kvastspirea_pot, honungspalm_pot, sandkorsbar_pot, bintje_pot, daidai_pot, broktrast_pot, perjohan_storage_bench,
        skogsta_acacia_bench, kallso_shoe_storage_bench, nipasen_shoe_bench, kjuge_round_storage_stool,
        pinntorp_dining_chair, hauga_wooden_dining_chair, tonstad_dining_chair, nordviken_bar_chair, bergmund_bar_chair,
        skogsta_counter_chair, stig_counter_chair, stein_dining_chair, dalfred_bar_stool, tarno_folding_garden_chair,
        tarno_folding_garden_table, glostad_padded_footstool, strandmon_footstool, kivik_storage_footstool,
        lillesater_round_pouffe, tolkning_storage_stool, alseda_woven_floor_stool, gullvalla_low_arm_sofa,
        hyltarp_skirted_sofa, jattebo_single_seat, dyvlinge_lounge_chair, alefjall_padded_desk_chair, hattefjall_desk_chair,
        jarvfjallet_office_chair, friidrott_drawer_unit, moppe_mini_chest, tjabba_magazine_file, vattenkar_monitor_riser,
        symfonisk_wifi_speaker, storsegel_table_lamp, pelarboj_pencil_lamp, barlast_ceiling_wall, stoftmoln_ceiling_wall,
        bekvam_block_trolley, koncis_pan_with_rack, snurrad_fridge_tray, variera_wall_bag_dispenser,
        variera_pan_lid_rack, grillskar_outdoor_island, stuva_wardrobe, stuva_toy_bench,
    )
}  # fmt: skip

#: family or item id -> {role: "#rrggbb"}, laid over the recipe's own colours
COLOURS = {
    "kvastspirea_pot": {"pot": "#e6e3e3"},
    "honungspalm_pot_40641345": {"pot": "#4c5520", "accent": "#dcc0a0"},
    "honungspalm_pot_90641343": {"pot": "#1c2f38", "accent": "#dcc0a0"},
    "sandkorsbar_pot": {"pot": "#e6e3dd", "accent": "#d9c19b", "dark": "#6b5434"},
    "bintje_pot": {"body": "#b5b8bc"},
    "daidai_pot": {"body": "#c5a95c"},
    "broktrast_pot": {"pot": "#303134"},
    "perjohan_storage_bench": {"wood": "#e3bf98"},
    "skogsta_acacia_bench": {"wood": "#c9a67c", "dark": "#7d6140"},
    "skogsta_counter_chair": {"wood": "#b9975f"},
    "pinntorp_dining_chair": {"white": "#f4f4f4"},
    "hauga_wooden_dining_chair": {"white": "#efede8"},
    "kallso_shoe_storage_bench": {"wood": "#d2a871", "metal": "#8d8f92"},
    "nipasen_shoe_bench": {"dark": "#222222", "body": "#4b4c4e"},
    "kjuge_round_storage_stool": {"fabric": "#383839", "dark": "#161616"},
    "stig_counter_chair": {"dark": BLACK},
    "gullvalla_low_arm_sofa_60618513": {"fabric": "#4f7355", "dark": BLACK},
    "gullvalla_low_arm_sofa_80618507": {"fabric": "#a89680", "dark": BLACK},
    "hyltarp_skirted_sofa": {"fabric": "#dedacf", "cushion": "#d6d1c5"},
    "beddinge_foldout": {"fabric": "#0a5a9c", "metal": "#8b949b"},
    "karlstad_square_sofa": {"fabric": "#eeeeec", "cushion": "#e4e4e1", "wood": "#d3b384"},
    "lagkapten_desk_top_30460830": {"white": "#e3cba8"},
    "ekbacken_laminate_worktop": {"wood": "#5a4233"},
    "pinnarp_veneered_worktop": {"wood": "#ddc8a9"},
    "grillskar_outdoor_island": {"dark": BLACK, "metal": "#bbbab7"},
    "dalfred_bar_stool": {"dark": "#26272a", "body": "#26272a", "metal": "#26272a"},
    "bergmund_bar_chair": {"fabric": "#bab1a0", "dark": "#2a2a2a", "metal": "#a9abad"},
    "glostad_padded_footstool": {"fabric": "#4d4d4f", "dark": BLACK},
    "strandmon_footstool": {"fabric": "#5d5f5e", "dark": "#232422"},
    "kivik_storage_footstool": {"fabric": "#87888a", "dark": BLACK},
    "lillesater_round_pouffe": {"fabric": "#dcdbca", "dark": BLACK},
    "tonstad_dining_chair": {"fabric": "#c7beb5", "wood": "#c9a164"},
    "tarno_folding_garden_chair": {"dark": BLACK, "wood": "#936f4b"},
    "tarno_folding_garden_table": {"dark": BLACK, "wood": "#936f4b"},
    "symfonisk_wifi_speaker": {"fabric": "#b9b9b7", "white": "#f6f6f4", "dark": "#77787a"},
    "alefjall_padded_desk_chair": {"fabric": "#b8713f", "cushion": "#98582c", "dark": BLACK},
    "hattefjall_desk_chair": {"fabric": "#cfc9bd", "white": "#ecebe6", "metal": "#a4a4a2"},
    "jarvfjallet_office_chair": {"fabric": "#26272a", "dark": BLACK, "body": "#45474b", "metal": "#6e7073"},
    "storsegel_table_lamp": {"white": "#f1efe9", "wood": "#a98562"},
    "pelarboj_pencil_lamp": {"white": "#f4f4f3", "accent": "#dcdee0"},
    "friidrott_drawer_unit": {"white": "#f2f2f1", "front": "#f2f2f1", "metal": "#b9bbbd", "dark": "#33302e"},
    "moppe_mini_chest": {"white": "#ead2a8", "front": "#efdab4", "metal": "#b99c6f", "dark": "#2a241c"},
    "tjabba_magazine_file": {"white": "#f1f1f0", "dark": "#6d6f71"},
    "vattenkar_monitor_riser": {"wood": "#e2d0bc", "body": "#c8ab86", "dark": "#bd9c72"},
    "bekvam_block_trolley": {"wood": "#e6c8ae", "dark": "#77777a", "metal": "#b4b6b8"},
    "koncis_pan_with_rack": {"metal": "#c4c7ca", "body": "#c0c3c6"},
    "snurrad_fridge_tray": {"glass": "#dcd6e0", "body": "#b3acb7"},
    "variera_wall_bag_dispenser": {"white": "#f4f5f6", "body": "#eceef0", "accent": "#bcc2c7"},
    "variera_pan_lid_rack": {"body": "#c0c3c6"},
    "barlast_ceiling_wall": {"white": "#f5f5f4"},
    "stoftmoln_ceiling_wall": {"white": "#f2f2f0"},
    "landskrona_tufted_sofa": {"fabric": "#5b595c", "cushion": "#5b595c", "wood": "#c9a06a"},
    "jattebo_single_seat": {"fabric": "#55603a", "dark": BLACK},
    "dyvlinge_lounge_chair": {"fabric": "#e0661c", "cushion": "#bd5014", "metal": "#b4b7ba"},
    "stein_dining_chair": {"glass": "#dfe6ea", "dark": "#55585c"},
    "tolkning_storage_stool": {"wood": "#b98a58"},
    "alseda_woven_floor_stool": {"wood": "#a98a62", "dark": "#7b6447"},
    "nordviken_bar_chair": {"white": "#eeede9", "dark": "#2b2b2d"},
    "stuva_wardrobe": {"dark": "#5d6063"},
    "stuva_toy_bench": {"dark": "#5d6063"},
}
