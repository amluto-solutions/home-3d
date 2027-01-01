"""UK recipes drawn from the product itself, part d. Metres, x and z from the centre, y upwards, front at +z."""

# ruff: noqa: E501

from math import cos, degrees, pi, sin, tau

from ikea_product_shapes import CORNERS, knob, plate, rod, wheel
from ikea_shapes import SIDES, shelves

HAIR = 0.0001  # a hole in an outline is reached through a cut this wide


# ---------------------------------------------------------------- shared shapes


def frame(i, axis, at, thick, u, v, w, h, edge, colour, **kw):
    """A flat rectangular frame in one part; (u, v) is the middle of its lower side."""
    a, b, e = u - w / 2, u + w / 2, edge
    ring = [(a, v), (b, v), (b, v + h), (a, v + h), (a, v + HAIR)]
    ring += [(a + e, v + e + HAIR), (a + e, v + h - e), (b - e, v + h - e), (b - e, v + e), (a + e, v + e)]
    plate(i, axis, at, thick, ring, colour, **kw)


def arc(cx, cz, r, start, steps, turn=pi / 2):
    return [(cx + r * cos(start + turn * k / steps), cz + r * sin(start + turn * k / steps)) for k in range(steps + 1)]


def rounded(w, d, r, steps=4):
    """A rounded rectangle, seen from above."""
    a, b = w / 2 - r, d / 2 - r
    return [p for n, (s, t) in enumerate(((1, 1), (-1, 1), (-1, -1), (1, -1))) for p in arc(s * a, t * b, r, n * pi / 2, steps)]  # fmt: skip


def rounded_wall(i, w, d, r, thick, y, h, colour):
    """An upright wall round a rounded rectangle, open at the top: a front half and a back half."""
    for t in SIDES:

        def half(w, d, r, t=t):
            a, b = w / 2 - r, d / 2 - r
            line = [(w / 2, 0), *arc(a, b, r, 0, 4), *arc(-a, b, r, pi / 2, 4), (-w / 2, 0)]
            return [(x, t * z) for x, z in line]

        plate(i, "y", y, h, half(w, d, r) + half(w - 2 * thick, d - 2 * thick, r - thick)[::-1], colour)


def tub(i, low, top, r, y, h, thick, colour, **kw):
    """Four leaning walls with rounded corners. `low` and `top` are the width and depth there."""
    (w0, d0), (w1, d1) = low, top
    for s in SIDES:
        i.p("loft", 0, s * (d0 - thick) / 2, w0 - 2 * r, thick, y, h, colour, tz=s * (d1 - thick) / 2, tw=w1 - 2 * r, **kw)
        i.p("loft", s * (w0 - thick) / 2, 0, thick, d0 - 2 * r, y, h, colour, tx=s * (w1 - thick) / 2, td=d1 - 2 * r, **kw)
    if r < 0.004:
        return
    mid, chord = r * cos(pi / 8) - thick / 2, 2 * r * sin(pi / 8) + 0.0006
    for n, (s, t) in enumerate(((1, 1), (-1, 1), (-1, -1), (1, -1))):
        dx, dz = s * (w1 - w0) / 2, t * (d1 - d0) / 2
        for k in (1, 3):
            a = n * pi / 2 + k * pi / 8
            x, z = s * (w0 / 2 - r) + mid * cos(a), t * (d0 / 2 - r) + mid * sin(a)
            turn = a - pi / 2
            i.p("loft", x, z, chord, thick, y, h, colour, rot=round(degrees(turn), 2),
                tx=x + dx * cos(turn) + dz * sin(turn), tz=z - dx * sin(turn) + dz * cos(turn), **kw)  # fmt: skip


def chain(i, axis, at, thick, centres, v, r, colour):
    """Equal round marks on one line, joined by hairlines into one part: one or two of them."""
    steps = 12 // len(centres) - 1
    top = [(c - r * cos(k * pi / steps), max(HAIR, r * sin(k * pi / steps))) for c in centres for k in range(steps + 1)]
    plate(i, axis, at, thick, [(u, v + y) for u, y in top] + [(u, v - y) for u, y in top[::-1]], colour)


def holes(i, axis, at, thick, centre, pitch, v, r, colour):
    """A row of six holes as one part: diamonds that touch."""
    left = centre - 3 * pitch
    up = [(left + k * pitch / 2, r if k % 2 else HAIR) for k in range(1, 12)]
    line = [(left, v), *((u, v + y) for u, y in up), (left + 6 * pitch, v), *((u, v - y) for u, y in up[::-1])]
    plate(i, axis, at, thick, line, colour)


def woven(i, axis, at, out, along, run, y, h, rows, thick, colour):
    """A piece of wall with woven ridges: its cross-section, pushed along `axis`. `out` is the side that faces outwards."""
    outer, inner = at + out * thick / 2, at - out * thick / 2
    dip = out * min(0.35 * thick, 0.004)
    line = [(inner, y), (outer - dip, y)]
    for k in range(rows):
        line += [(outer, y + (k + 0.3) * h / rows), (outer, y + (k + 0.7) * h / rows), (outer - dip, y + (k + 1) * h / rows)]
    plate(i, axis, along, run, [*line, (inner, y + h)], colour)


def holed(i, t, W, depth, H, low, hole, rows, thick, colour):
    """A front or back wall (t is its side) with a real opening: (bottom, height, width)."""
    at = t * (depth - thick) / 2
    y, h, wide = hole
    per = (H - low) / rows
    for a, b in ((low, y), (y + h, H)):
        woven(i, "x", at, t, 0, W, a, b - a, max(1, min(7, round((b - a) / per))), thick, colour)
    for s in SIDES:
        run = (W - wide) / 2
        woven(i, "x", at, t, s * (wide + run) / 2, run, y, h, max(1, round(h / per)), thick, colour)


def strap_arch(i, axis, at, mid, wide, low, high, band, thick, colour, steps=6):
    """A strap or rope that stands up as an arch; `band` is how wide it is, `thick` how deep."""
    line = []
    for a, b in ((wide / 2, high - low), (wide / 2 - band, high - low - band)):
        part = [(mid + a * cos(k * pi / steps), low + b * sin(k * pi / steps) ** 0.75) for k in range(steps + 1)]
        line += part if b == high - low else part[::-1]
    plate(i, axis, at, thick, line, colour)


def deco(i, *tags, **meta):
    i.meta.update(mount="surface", **meta)
    i.tags(*tags)


# ---------------------------------------------------------------- baskets


def gnabbas_storage_cube(i):
    deco(i, "storage", "organiser", "woven", "bamboo", "cube", colors={"wood": "#c9ae80", "dark": "#2b2b2d"})
    W, D, H = i.W, i.D, i.H
    band, t = 0.014, 0.006
    i.box(0, 0, W - 0.004, D - 0.004, 0, 0.006, "dark")
    for s in SIDES:
        # Black cloth, with strips of bamboo that come through it: the gaps between them are its dark lines.
        for axis, at, run in (("z", s * (D / 2 - t / 2 - 0.0015), W - 0.004), ("x", s * (W / 2 - t / 2 - 0.0015), D - 0.004)):
            face = s * ((D if axis == "z" else W) / 2 - 0.0007)
            size = (run, t) if axis == "z" else (t, run - 2 * t)
            place = (0, at) if axis == "z" else (at, 0)
            i.box(*place, *size, 0, H, "dark")
            step = (H - 2 * band) / 12
            for n in (0, 6):
                comb = []
                for k in range(6):
                    y = band + (n + k) * step
                    comb += [(face, y + 0.0012), (face, y + step - 0.0012), (at, y + step - 0.0012), (at, y + step + 0.0012)]
                comb = [(at - s * 0.001, comb[0][1]), *comb[:-1], (at - s * 0.001, comb[-2][1])][:24]
                plate(i, "x" if axis == "z" else "z", 0, run - (0 if axis == "z" else 0.001), comb, "wood")
            for y in (0, H - band):
                size = (run + 0.0038, 0.002) if axis == "z" else (0.002, run + 0.0038)
                edge = s * ((D if axis == "z" else W) / 2 - 0.001)
                i.box(*((0, edge) if axis == "z" else (edge, 0)), *size, y, band, "dark")


def ljungan_jute_basket(i):
    deco(i, "storage", "organiser", "soft", "two tone", colors={"wood": "#bfa38a", "white": "#e2dccd"})
    W, D, H = i.W, i.D, i.H
    r, t, split = 0.065, 0.008, 0.45 * H
    plate(i, "y", 0, 0.008, rounded(W - 0.004, D - 0.004, r), "wood")
    rounded_wall(i, W - 0.002, D - 0.002, r, t, 0, split, "wood")
    rounded_wall(i, W - 0.002, D - 0.002, r, t, split, H - split - 0.004, "white")
    rounded_wall(i, W, D, r, t + 0.002, H - 0.007, 0.007, "white")


def lustigkurre_storage_basket(i):
    deco(i, "storage", "organiser", "woven", "rattan", "natural", "cube", colors={"wood": "#c99f70", "dark": "#a98a5f"})
    W, D, H = i.W, i.D, i.H
    t, r, hy = 0.013, 0.044, 0.79 * H
    i.box(0, 0, W - 0.01, D - 0.01, 0, 0.012, "wood")
    for s, z in CORNERS:
        i.cyl(s * (W / 2 - 0.008), z * (D / 2 - 0.008), 0.015, 0.015, 0, H - 0.006, "dark")
    for s in SIDES:
        i.box(0, s * (D / 2 - 0.006), W, 0.012, H - 0.012, 0.012, "dark")
        i.box(s * (W / 2 - 0.006), 0, 0.012, D - 0.024, H - 0.012, 0.012, "dark")
        # The front and the back: thick braids that run out from a round hand hole.
        at = s * (D / 2 - 0.009)
        for side in SIDES:
            ring = arc(0, hy, r + 0.018, -pi / 2, 8, side * pi) + arc(0, hy, r, side * pi - pi / 2, 8, -side * pi)
            plate(i, "z", at, t + 0.002, ring, "wood")
            for y, x in ((H - 0.036, 0.045), (H - 0.061, 0.06), (H - 0.086, 0.06)):
                run = W / 2 - 0.01 - x
                i.p("rbox", side * (x + run / 2), at, run, t, y, 0.023, "wood", round=0.45)
        for k in range(7):
            a = (k - 3) * pi / 7.4
            x, y = (r + 0.014) * sin(a), hy - (r + 0.014) * cos(a)
            reach = min((y - 0.02) / cos(a), (W / 2 - 0.016 - abs(x)) / max(abs(sin(a)), 0.01))
            ex, ey = x + reach * sin(a), y - reach * cos(a)
            if abs(k - 3) == 3:
                i.p("loft", ex, at, 0.016, t, ey, y - ey, "wood", tx=x)
            else:
                i.p("loft", ex, at, 0.026, t, ey - 0.006, y - ey + 0.006, "wood", tx=x, tw=0.017)
        # The open sides: level braids on upright cords.
        at = s * (W / 2 - 0.009)
        for k in range(5):
            i.p("rbox", at, 0, t, D - 0.02, 0.016 + k * 0.064, 0.024, "wood", round=0.45)
        for k in (-1, 0, 1):
            i.box(at, k * D / 4, 0.005, 0.012, 0.01, H - 0.02, "dark")


def kalken_round_basket(i):
    i.circle_symbol()
    deco(i, "storage", "organiser", "basket", "natural", "handles", colors={"wood": "#bd9b72"})
    W, H = i.W, i.H
    body = 0.295
    i.p("lathe", 0, 0, W, W, 0, body, "wood", rot=15, profile=[[0, 0], [0.9, 0], [0.94, 0.04], [0.985, 0.5], [1, 0.97], [0.99, 1], [0.955, 1], [0.95, 0.5], [0.9, 0.05], [0, 0.05]])  # fmt: skip
    for s in SIDES:
        x = s * (W / 2 * 0.955 - 0.006)
        strap_arch(i, "x", x, 0, 0.17, body - 0.01, H, 0.03, 0.01, "wood")
        for z in (-0.07, 0.07):
            i.box(x, z, 0.01, 0.03, body - 0.075, 0.07, "wood")


def fladis_sedge_basket(i):
    i.circle_symbol()
    deco(i, "storage", "organiser", "basket", "natural", "handles", colors={"wood": "#c6a374", "dark": "#a98552"})
    W, H = i.W, i.H
    if i.layout:  # pressed flat: the upper half is folded into the lower one
        i.p("lathe", 0, 0, W, W, 0, 0.115, "wood", profile=[[0, 0], [0.7, 0], [0.8, 0.06], [0.95, 0.45], [1, 0.82], [0.99, 1], [0.93, 1], [0.8, 0.8], [0.74, 0.74], [0, 0.72]])  # fmt: skip
        rim, high = 0.115, H
    else:
        i.p("lathe", 0, 0, W, W, 0, 0.18, "wood", profile=[[0, 0], [0.66, 0], [0.8, 0.06], [0.93, 0.26], [1, 0.5], [0.93, 0.58], [0.84, 0.76], [0.79, 1], [0.74, 1], [0.79, 0.74], [0.92, 0.5], [0, 0.04]])  # fmt: skip
        i.p("lathe", 0, 0, W, W, 0.085, 0.01, "dark", profile=[[0.975, 0], [1, 0.5], [0.975, 1]])
        rim, high = 0.18, H
    r = (0.77 if not i.layout else 0.86) * W / 2
    for s in SIDES:
        for z in SIDES:  # two long ropes that lean a little outwards
            i.p("loft", s * r * 0.9, z * 0.05, 0.007, 0.007, rim - 0.035, high - rim - 0.005, "wood", tx=s * (r + 0.004), tz=z * 0.026)
        rod(i, (s * (r + 0.004), high - 0.0385, -0.027), (s * (r + 0.006), high - 0.007, -0.012), 0.007, "wood")
        rod(i, (s * (r + 0.004), high - 0.0385, 0.027), (s * (r + 0.006), high - 0.007, 0.012), 0.007, "wood")
        i.cyl(s * (r + 0.006), 0, 0.007, 0.03, high - 0.0075, 0.007, "wood", axis="z")


def knagglig_slatted_crate(i):
    deco(i, "storage", "organiser", "wood", "crate", colors={"wood": "#e8cfa8", "dark": "#d9bd92"})
    W, D, H = i.W, i.D, i.H
    small = H < 0.2
    rows, gap, t = 2 if small else 3, 0.008 if small else 0.018, 0.012
    each = (H - gap * (rows - 1)) / rows
    ends_x = W > D  # the hand holes are in the two short ends
    count = 3
    for k in range(count):  # the floor
        wide = (D - 2 * t) / count
        i.box(0, (k - 1) * wide, W - 2 * t, wide - 0.008, 0.004, 0.01, "dark")
    for s, z in CORNERS:
        i.box(s * (W / 2 - t - 0.011), z * (D / 2 - t - 0.011), 0.022, 0.022, 0.004, H - 0.012, "dark")
    for s in SIDES:
        for k in range(rows):
            y = k * (each + gap)
            if ends_x:
                i.box(0, s * (D - t) / 2, W - 2 * t, t, y, each, "wood")
            else:
                i.box(s * (W - t) / 2, 0, t, D - 2 * t, y, each, "wood")
            axis, at, run = ("x", s * (W - t) / 2, D) if ends_x else ("z", s * (D - t) / 2, W)
            cut = 0.022 if small else 0.024
            a, b = (0.055, 0.042) if small else (0.07, 0.055)
            board = [(-run / 2, y), (-a, y), (-b, y + cut), (b, y + cut), (a, y), (run / 2, y), (run / 2, y + each), (-run / 2, y + each)]  # fmt: skip
            plate(i, axis, at, t, board if k == rows - 1 else [board[0], *board[5:]], "wood")


def bekna_rectangular_basket(i):
    deco(i, "storage", "organiser", "woven", "rattan", "natural", colors={"wood": "#bd8a5c", "dark": "#a9784b"})
    basket(i, 7, 0.01, (0.62, 0.17, 0.36))
    rim(i, 0.016, 0.014, "dark")


def byholma_willow_basket(i):
    deco(i, "storage", "organiser", "woven", "willow", "rattan", colors={"wood": "#9c826c", "dark": "#84705f"})
    basket(i, 7, 0.013, (0.56, 0.22, 0.3))
    rim(i, 0.018, 0.016, "dark")


def labbsal_woven_cube_basket(i):
    deco(i, "storage", "organiser", "woven", "rattan", "natural", "cube", colors={"wood": "#c39a66", "dark": "#b18652"})
    basket(i, 7, 0.016, (0.76, 0.115, 0.3), 0.006)
    W, D, H = i.W, i.D, i.H
    rim(i, 0.022, 0.022, "dark")
    for s, t in CORNERS:  # every side is a woven panel in a wrapped frame
        i.box(s * (W / 2 - 0.011), t * (D / 2 - 0.011), 0.022, 0.022, 0, H - 0.022, "dark")
    for s in SIDES:
        i.box(0, s * (D / 2 - 0.009), W - 0.044, 0.018, 0, 0.018, "dark")
        i.box(s * (W / 2 - 0.009), 0, 0.018, D - 0.044, 0, 0.018, "dark")


def basket(i, rows, thick, hole, inset=0.0):
    """Woven walls and a floor; the hole is in shares of the height and the width."""
    W, D, H = i.W - 2 * inset, i.D - 2 * inset, i.H - 0.004
    i.box(0, 0, W - 0.004, D - 0.004, 0, 0.008, "wood")
    y, h, w = hole
    for s in SIDES:
        holed(i, s, W, D, H, 0, (y * i.H, h * i.H, w * i.W), rows, thick, "wood")
        woven(i, "z", s * (W - thick) / 2, s, 0, D - 2 * thick, 0, H, min(7, rows), thick, "wood")


def rim(i, wide, high, colour):
    for s in SIDES:
        i.p("rbox", 0, s * (i.D - wide) / 2, i.W, wide, i.H - high, high, colour, round=0.35)
        i.p("rbox", s * (i.W - wide) / 2, 0, wide, i.D - wide, i.H - high, high, colour, round=0.35)


def knipsa_sedge_cube_basket(i):
    deco(i, "storage", "organiser", "woven", "sedge", "natural", "cube", colors={"wood": "#94754c", "dark": "#745835"})
    W, D, H = i.W, i.D, i.H
    t = 0.014
    i.box(0, 0, W - 0.004, D - 0.004, 0, 0.01, "dark")
    for s in SIDES:
        # Each face is four woven fields that meet on its diagonals, the front and back round a square hole.
        for axis, at, run, hole in (("z", s * (D - t) / 2, W, 0.027), ("x", s * (W - t) / 2, D - 2 * t, 0.0005)):
            out = [(-run / 2, 0), (run / 2, 0), (run / 2, H), (-run / 2, H)]
            mid = [(-hole, H / 2 - hole), (hole, H / 2 - hole), (hole, H / 2 + hole), (-hole, H / 2 + hole)]
            for k in range(4):
                n = (k + 1) % 4
                plate(i, axis, at, t, [out[k], out[n], mid[n], mid[k]], "dark" if k % 2 == 0 else "wood")


# ---------------------------------------------------------------- vases


def kallarhals_vase(i):
    deco(i, "vase", "flowers", "bubbles", colors={"body": "#ff5c1a"})
    W, H = i.W, i.H
    # bottom, top, radius, and the waist it leaves above it
    bulbs = [(0, 0.195, 0.93, 0.7), (0.195, 0.43, 0.98, 0.72), (0.43, 0.65, 1.0, 0.7), (0.65, 0.825, 0.85, 0.57)]
    below = 0.6
    for low, high, r, waist in bulbs:
        i.p("lathe", 0, 0, W, W, low * H, (high - low) * H, "body", profile=[[0, 0], [below, 0], [0.93 * r, 0.17], [r, 0.4], [r, 0.6], [0.93 * r, 0.83], [waist, 1], [0, 1]])  # fmt: skip
        below = waist
    i.p("lathe", 0, 0, W, W, 0.825 * H, 0.175 * H, "body", profile=[[0, 0], [0.57, 0], [0.63, 0.3], [0.63, 0.7], [0.54, 1], [0.44, 1], [0.44, 0.2], [0, 0.2]])  # fmt: skip


def frovaxt_vase(i):
    small = i.H < 0.15
    deco(i, "vase", "flowers", "face", "smile", "pink" if small else "white", colors={"body": "#c98089" if small else "#efefec", "dark": "#2a2a2c"})
    W, H, R = i.W, i.H, i.W / 2
    sides = 8 if W < 0.1 else 12
    knee = 0.19
    facet = tau / sides
    for y, top, r, gap in ((0, 0.08, 0.955, 0.36), (0.08, 0.145, 0.945, 0.34), (0.145, knee, 0.935, 0.2)):
        # Two legs: the round outline cut off on both sides of an arch.
        reach = pi / 2 - gap
        turns = [-reach, *(a for k in range(-sides // 4, sides // 4) if abs(a := (k + 0.5) * facet) < reach - 0.01), reach]
        for s in SIDES:
            edge = []
            for a in turns:
                flat = r * R * cos(facet / 2) / cos((a + facet / 2) % facet - facet / 2)
                edge.append((s * flat * cos(a), flat * sin(a)))
            plate(i, "y", y * H, (top - y) * H, edge, "body")
    i.p("lathe", 0, 0, W, W, knee * H, (1 - knee) * H, "body", rot=round(180 / sides, 2), profile=[[0, 0], [0.93, 0], [0.75, 0.93], [0.72, 0.985], [0.68, 1], [0.58, 1], [0.58, 0.12], [0, 0.12]])  # fmt: skip

    def skin(y):  # how far the front facet stands out
        return R * (0.93 - 0.18 * (y - knee) / 0.75) * cos(pi / sides)

    eye = 0.73 if small else 0.83
    for s in SIDES:
        i.sphere(s * 0.18 * W, skin(eye) - 0.012 * W - (0.025 * W if sides == 12 else 0), 0.09 * W, 0.06 * W, eye * H, 0.045 * H, "dark")
    mouth = eye - 0.1
    smile = arc(0, (mouth + 0.05) * H, 0.19 * W, pi * 1.14, 6, pi * 0.72) + arc(0, (mouth + 0.05) * H, 0.145 * W, pi * 1.86, 6, -pi * 0.72)
    plate(i, "z", skin(mouth) - 0.02 * W, 0.055 * W, smile, "dark")


def padrag_fluted_vase(i):
    deco(i, "vase", "clear glass", "flowers", "fluted")
    i.p("lathe", 0, 0, i.W, i.W, 0, i.H, "glass", profile=[[0, 0], [0.62, 0], [0.9, 0.1], [1, 0.25], [0.93, 0.4], [0.58, 0.52], [0.72, 1], [0.67, 1], [0.53, 0.52], [0.9, 0.38], [0.94, 0.24], [0, 0.03]])  # fmt: skip


def grasparv_vase(i):
    deco(i, "vase", "clear glass", "flowers", "fluted")
    i.p("lathe", 0, 0, i.W, i.W, 0, i.H, "glass", profile=[[0, 0], [0.55, 0], [0.86, 0.14], [1, 0.38], [0.88, 0.6], [0.5, 0.75], [0.34, 0.79], [0.35, 1], [0.27, 1], [0.27, 0.78], [0.82, 0.56], [0, 0.04]])  # fmt: skip


def pomp_lantern_vase(i):
    deco(i, "vase", "clear glass", "flowers", "lantern", "candle")
    W, H = i.W, i.H
    i.p("lathe", 0, 0, W, W, 0, 0.1 * H, "glass", profile=[[0, 0], [0.6, 0], [0.63, 0.35], [0.52, 1], [0, 1]])
    i.p("lathe", 0, 0, W, W, 0.1 * H, 0.9 * H, "glass", profile=[[0, 0], [0.5, 0], [0.72, 0.06], [0.8, 0.17], [0.85, 0.7], [1, 1], [0.96, 1], [0.81, 0.7], [0.76, 0.18], [0.68, 0.09], [0, 0.07]])  # fmt: skip


# ---------------------------------------------------------------- soft cases, bags and boxes


def zip_line(i, half, back, front, r, y, colour, wide=0.006):
    """The zip in the top of a case: along both sides and round the front."""
    line = []
    for w in (0, wide):
        a, f, q = half - w, front - w, r - w
        part = [(a, back), *arc(a - q, f - q, q, 0, 4), *arc(-a + q, f - q, q, pi / 2, 4), (-a, back)]
        line += part if w == 0 else part[::-1]
    plate(i, "y", y, 0.003, line, colour)


def soft_case(i, *tags, strap=None, loop=False):
    i.tags("storage", "organiser", "underbed", "zip", "clothes", *tags)
    W, D, H = i.W, i.D, i.H
    i.p("rbox", 0, -0.003, W, D - 0.006, 0, H - 0.002, "fabric", round=0.09)
    # the lid lies a little lower than the piped edge round it
    frame(i, "y", H - 0.004, 0.003, 0, -D / 2 + 0.012, W - 0.03, D - 0.033, 0.004, "cushion")
    zip_line(i, W / 2 - 0.045, -D / 2 + 0.07, D / 2 - 0.045, 0.07, H - 0.003, "accent")
    face = D / 2 - 0.004
    if loop:
        i.p("rbox", 0, face + 0.0, 0.035, 0.008, H * 0.5, H * 0.38, "accent", round=0.3)
    for x in strap or ():
        i.box(x, face - 0.001, 0.036, 0.006, 0.012, H - 0.03, "accent")


def skubb_storage_case(i):
    i.meta["colors"] = {"fabric": "#f0f0f0", "cushion": "#e9e9e9", "accent": "#d2d2d2"}
    soft_case(i, "white")
    W, D, H = i.W, i.D, i.H
    for x in (-0.23, 0.23) if W > 0.8 else (0,):  # the slit of a hand grip
        i.box(x, D / 2 - 0.003, 0.05, 0.004, 0.03, H - 0.055, "cushion")
        i.box(x + 0.026, D / 2 - 0.003, 0.003, 0.006, 0.03, H - 0.055, "accent")


def parkla_storage_case(i):
    i.meta["colors"] = {"fabric": "#e6e8ea", "cushion": "#d2d6da", "accent": "#e2572b"}
    low = i.H < 0.25
    soft_case(i, "white", "orange", loop=low, strap=None if low else (0,))


def purrpingla_storage_case(i):
    i.meta["colors"] = {"fabric": "#d3c9ba", "cushion": "#c3b7a5", "accent": "#d9b9a2"}
    soft_case(i, "beige", "linen", strap=(0,))


def vattentrag_storage_box(i):
    deco(i, "storage", "organiser", "cardboard", "lid", colors={"body": "#b98f60", "dark": "#8f6a41"})
    W, D, H = i.W, i.D, i.H
    lid = 0.56 * H
    i.box(0, 0, W - 0.006, D - 0.006, 0, lid + 0.01, "body")
    i.box(0, 0, W, D - 0.001, lid, H - lid, "body")
    i.box(0, 0, W - 0.002, D - 0.002, lid - 0.0015, 0.0015, "dark")
    plate(i, "z", D / 2 - 0.0015, 0.003, [(0.016, lid), *arc(0, lid, 0.016, 0, 8, pi)][1:], "dark")


def pappis_archive_box(i):
    deco(i, "storage", "organiser", "cardboard", "lid", "files", colors={"body": "#c49d7a", "dark": "#2b2622"})
    W, D, H = i.W, i.D, i.H
    lid = 0.79 * H
    i.box(0, 0, W - 0.008, D - 0.008, 0, lid + 0.01, "body")
    i.box(0, 0, W, D, lid, H - lid, "body")
    for s in SIDES:
        face = s * (D / 2 - 0.0045)
        y, r = 0.685 * H, 0.0125
        oval = arc(0.034, y, r, -pi / 2, 5, pi) + arc(-0.034, y, r, pi / 2, 5, pi)
        plate(i, "z", face, 0.002, oval, "dark")
        for k in range(3):
            i.box(-0.006, face, 0.052, 0.0015, y - 0.036 - k * 0.013, 0.0012, "dark")
        i.box(s * (W / 2 - 0.004), 0.06 * s, 0.006, 0.036, H - 0.0008, 0.0008, "dark")


def dundergubbe_packing_box(i):
    deco(i, "storage", "organiser", "cardboard", "moving", colors={"body": "#b88f68", "dark": "#2b2622"})
    W, D, H = i.W, i.D, i.H
    i.box(0, 0, W - 0.002, D, 0, H - 0.003, "body")
    for s in SIDES:  # two flaps that meet in the middle
        i.box(0, s * (D / 4 + 0.0008), W - 0.002, D / 2 - 0.0022, H - 0.0035, 0.0035, "body")
        face = s * (W / 2 - 0.00125)
        y, r = 0.64 * H, 0.016
        plate(i, "x", face, 0.0025, arc(0.034, y, r, -pi / 2, 3, pi) + arc(-0.034, y, r, pi / 2, 3, pi), "dark")
        for k in range(4):
            i.box(face, 0, 0.0018, 0.2, 0.17 * H + k * 0.022, 0.0016, "dark")
    i.box(0, 0, W - 0.003, 0.004, H - 0.003, 0.0012, "dark")


def nojig_open_organiser(i):
    deco(i, "storage", "organiser", "tray", "cream", colors={"white": "#ebe3cf", "cushion": "#ddd4bb"})
    W, D, H = i.W, i.D, i.H
    r, t, lip = min(0.025, 0.2 * W), 0.004, 0.005
    lean = 0.006 if H > 0.07 else 0.004
    low, top = (W - 2 * lip - 2 * lean, D - 2 * lip - 2 * lean), (W - 2 * lip, D - 2 * lip)
    plate(i, "y", 0, 0.003, rounded(*low, r), "white")
    tub(i, low, top, r, 0, H - 0.003, t, "white")
    rounded_wall(i, W, D, r + lip, lip + t, H - 0.004, 0.004, "white")
    # Round marks, in rows
    big = H > 0.07
    rows = (0.3, 0.68) if big else (0.46,)
    dot = 0.0185 if big else 0.0145

    def places(run):
        n = max(1, int((run - 0.02) / (0.055 if big else 0.05)))
        pitch = (run - 2 * r) / n
        return [(k - (n - 1) / 2) * pitch for k in range(n)]

    for y in rows:
        inset = lip + lean * (1 - y) + 0.0007  # the mark stands upright in a leaning wall
        for s in SIDES:
            for axis, at, run in (("z", s * (D / 2 - inset), W - 2 * lip), ("x", s * (W / 2 - inset), D - 2 * lip)):
                spots = places(run)
                for group in filter(None, (spots[:2], spots[2:])):
                    chain(i, axis, at, 0.0038, group, y * H, dot, "cushion")


def plogsvang_storage_basket(i):
    deco(i, "storage", "organiser", "basket", "perforated", colors={"white": "#f2f2f2", "metal": "#b4b8bb"})
    W, D, H = i.W, i.D, i.H
    r, t, lip, lean = 0.024, 0.003, 0.005, 0.009
    low, top = (W - 2 * lip - 2 * lean, D - 2 * lip - 2 * lean), (W - 2 * lip, D - 2 * lip)
    plate(i, "y", 0, 0.003, rounded(*low, r), "white")
    tub(i, low, top, r, 0, H - 0.003, t, "white")
    rounded_wall(i, W, D, r + lip, lip + t, H - 0.005, 0.005, "white")
    for k in range(5):
        y = 0.018 + k * 0.0155
        inset = lip + lean * (1 - y / H)
        for s in SIDES:
            for axis, at, run in (("z", s * (D / 2 - inset), W), ("x", s * (W / 2 - inset), D)):
                pitch = (run - 2 * r - 0.014) / 6.5
                holes(i, axis, at, 0.0022, (k % 2 - 0.5) * pitch / 2, pitch, y, 0.0055, "metal")


def dimpa_zip_storage_bag(i):
    i.tags("storage", "organiser", "carry bag", "zip", "moving", "clear")
    i.meta["colors"] = {"fabric": "#dfe2e4", "dark": "#1f1f1f", "cushion": "#c5cacd"}
    W, D, H = i.W, i.D, i.H
    body = 0.75 * H
    i.p("rbox", 0, 0, W - 0.003, D - 0.02, 0, body, "fabric", round=0.1)
    i.box(0, 0, W - 0.03, 0.014, body - 0.003, 0.006, "dark")  # the zip over the top and down both ends
    for s in SIDES:
        i.box(s * (W / 2 - 0.003), 0, 0.006, 0.012, 0.42 * body, 0.54 * body, "dark")
        z = s * (D / 2 - 0.01)
        frame(i, "z", z - s * 0.001, 0.005, 0, 0.012, W - 0.03, body - 0.026, 0.005, "cushion")
        for x in SIDES:
            i.box(x * 0.115, z + s * 0.0015, 0.034, 0.008, body - 0.16, 0.16, "dark")
            # The two carrying straps lean together above the bag.
            i.p("loft", x * 0.115, z, 0.034, 0.006, body - 0.006, H - body - 0.05, "dark", tx=x * 0.07, tz=s * 0.035)
            i.p("loft", x * 0.07, s * 0.035, 0.034, 0.006, H - 0.056, 0.05, "dark", tx=x * 0.03, tz=s * 0.022)
        i.p("rbox", 0, s * 0.022, 0.085, 0.006, H - 0.03, 0.03, "dark", round=0.3)


def frakta_picnic_bag(i):
    i.tags("storage", "organiser", "carry bag", "zip", "cooler", "picnic")
    i.meta["colors"] = {"fabric": "#0d74cf", "cushion": "#0a61b2", "accent": "#f2d22e", "white": "#8fc4ea"}
    W, D, H = i.W, i.D, i.H
    deep = D - 0.02
    i.p("rbox", 0, 0, W, deep, 0, H - 0.006, "fabric", round=0.06)
    i.box(0, 0, W - 0.004, 0.012, H - 0.008, 0.004, "cushion")
    for s in SIDES:
        # Each long strap hangs down in front of the bag: blue, with a yellow print.
        z, half, band = s * (deep / 2 + 0.003), 0.088, 0.032
        low = 0.25 * H + half
        line = [(half, H), *arc(0, low, half, 0, 9, -pi), (-half, H)]
        line += [(-half + band, H), *arc(0, low, half - band, -pi, 9, pi), (half - band, H)]
        plate(i, "z", z, 0.007, line, "cushion")
        for x in SIDES:
            for k in range(3):
                i.box(x * (half - band / 2), z + s * 0.001, 0.016, 0.0075, low + 0.014 + k * 0.064, 0.042, "accent")
    for turn in (0, pi / 3, -pi / 3):  # the snowflake
        x, y, r, w = -0.118, 0.095, 0.032, 0.0022
        star = [(x + a * r * cos(turn) - b * w * sin(turn), y + a * r * sin(turn) + b * w * cos(turn)) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]  # fmt: skip
        plate(i, "z", deep / 2, 0.003, star, "white")


# ---------------------------------------------------------------- cabinets


def cabinet(i, low, high, front, slab=0.018, levels=(), colour="white", w=None, back=True):
    """Sides down to the floor, a back, and boards at `levels` (their undersides)."""
    w, rear = w or i.W, -i.D / 2
    for s in SIDES:
        i.box(s * (w - slab) / 2, (rear + front) / 2, slab, front - rear, 0, high, colour)
    if back:
        i.box(0, rear + 0.004, w - 2 * slab, 0.008, low, high - low, colour)
    for y in levels:
        i.box(0, (rear + front) / 2 + 0.003, w - 2 * slab, front - rear - 0.008, y, slab, colour)


def panel_door(i, x, y, w, h, front, edge, bind, fill="front", bars=(), slab=0.018, bar=None):
    """A door or a drawer front: a frame, a panel set back in it and cross rails at `bars` (their middles)."""
    z, bar = front - slab / 2, bar or edge
    frame(i, "z", z, slab, x, y, w, h, edge, "front", bind=bind)
    i.box(x, z - 0.003, w - 2 * edge, slab - 0.008, y + edge, h - 2 * edge, fill, bind=bind)
    for v in bars:
        i.box(x, z, w - 2 * edge, slab, v - bar / 2, bar, "front", bind=bind)


def tray(i, number, x, y, w, h, front, deep, slab=0.018):
    """A working drawer behind a front of its own: one fixed slide and an open tray."""
    b = i.bind(f"drawer_{number}", "drawer")
    back, t = front - slab, 0.012
    i.box(x, back - deep / 2, w * 0.3, deep, y + 0.006, 0.008, "metal")
    a, top = w / 2 - 0.018, y + 0.7 * h
    low = y + 0.014
    plate(i, "z", back - deep / 2, deep, [(x - a, low), (x + a, low), (x + a, top), (x + a - t, top), (x + a - t, low + 0.01), (x - a + t, low + 0.01), (x - a + t, top), (x - a, top)], "white", bind=b)  # fmt: skip
    i.box(x, back - deep + 0.006, 2 * (a - t), 0.01, low + 0.01, top - low - 0.01, "white", bind=b)
    return b


def brimnes_glass(i, bars, levels):
    i.tags("shelving", "storage", "glass", "display cabinet", "black")
    i.meta["colors"] = {"white": "#2b2928", "front": "#2b2928", "metal": "#1b1a1a"}
    W, D, H = i.W, i.D, i.H
    front, plinth = D / 2 - 0.024, 0.066 if H > 1 else 0.07
    i.box(0, -0.012, W, D - 0.024, H - 0.018, 0.018, "white")
    cabinet(i, plinth, H - 0.018, front - 0.02, levels=(plinth, *(v * H for v in levels)))
    i.box(0, front - 0.034, W - 0.036, 0.016, 0.012, plinth - 0.012, "white")
    for s in SIDES:
        b = i.bind("door", "left" if s < 0 else "right")
        w, y = W / 2 - 0.003, plinth + 0.004
        x = s * W / 4
        panel_door(i, x, y, w, H - 0.022 - y, front, 0.062, b, "glass", [v * H for v in bars])
        i.p("rbox", s * 0.034, front + 0.011, 0.02, 0.022, 0.505 * H - 0.08, 0.16, "metal", round=0.2, bind=b)


def brimnes_front_bookcase(i):
    brimnes_glass(i, (0.76, 0.515, 0.3), (0.855, 0.63, 0.5, 0.395))


def brimnes_two_door_cupboard(i):
    brimnes_glass(i, (0.53,), (0.8, 0.52, 0.315))


def brimnes_handle(i, y, front, bind):
    """A slanting white lip just under the upper edge of a drawer."""
    profile = [(front - 0.001, y), (front - 0.001, y + 0.01), (front + 0.014, y + 0.008), (front + 0.022, y - 0.012), (front + 0.016, y - 0.012), (front + 0.01, y)]  # fmt: skip
    plate(i, "x", 0, 0.15, profile, "white", bind=bind)


def brimnes_four_drawer_chest(i):
    i.meta.update(surface=True, room=["bedroom", "kids", "dressing"])
    i.tags("dresser", "drawers", "frosted glass")
    i.meta["colors"] = {"white": "#eeeeeb", "front": "#f4f4f2", "accent": "#c3d3cd"}
    W, D, H = i.W, i.D, i.H
    front = D / 2 - 0.023
    i.box(0, -0.0115, W, D - 0.023, H - 0.016, 0.016, "white")
    cabinet(i, 0, H - 0.016, front - 0.02)
    i.box(0, front - 0.011, W - 0.002, 0.022, 0, 0.062, "white")
    pitch = (H - 0.018 - 0.066) / 4
    for k in range(4):
        y = 0.066 + k * pitch
        h = pitch - 0.005
        b = tray(i, 4 - k, 0, y, W - 0.036, h, front, 0.36)
        panel_door(i, 0, y, W - 0.004, h, front, 0.055, b, "accent" if k == 3 else "front")
        brimnes_handle(i, y + h - 0.026, front, b)


def brimnes_with_drawers(i):
    i.tags("shelving", "storage", "drawers")
    i.meta["colors"] = {"white": "#eeeeeb", "front": "#f4f4f2"}
    W, D, H = i.W, i.D, i.H
    front, slab = D / 2 - 0.023, 0.018
    cabinet(i, 0.04, H, front, levels=(0.06, 0.315 * H, 0.49 * H, 0.66 * H, 0.83 * H, H - slab))
    i.box(0, front - 0.03, W - 2 * slab, 0.014, 0, 0.06, "white")
    w, y = W - 2 * slab - 0.004, 0.064
    h = (0.315 * H - 0.004 - y) / 2
    for k in range(2):
        b = tray(i, 2 - k, 0, y + k * h, w, h - 0.004, front, 0.27)
        panel_door(i, 0, y + k * h, w, h - 0.004, front, 0.05, b)
        brimnes_handle(i, y + (k + 1) * h - 0.028, front, b)


def kallax_shelves_on_a_stand(i):
    i.tags("shelving", "storage", "cube", "room divider", "black-brown")
    i.meta["colors"] = {"white": "#353230", "dark": "#1e1e1e"}
    W, D, H = i.W, i.D, i.H
    low, slab, thin = 0.172, 0.038, 0.016
    for s, t in CORNERS:
        i.box(s * (W / 2 - 0.027), t * (D / 2 - 0.027), 0.048, 0.048, 0, low, "dark")
    for s in SIDES:
        i.box(0, s * (D / 2 - 0.02), W - 0.1, 0.03, low - 0.045, 0.045, "dark")
        i.box(s * (W / 2 - 0.02), 0, 0.03, D - 0.1, low - 0.045, 0.045, "dark")
        i.box(s * (W - slab) / 2, 0, slab, D, low + slab, H - low - 2 * slab, "white")
    for y in (low, H - slab):
        i.box(0, 0, W, D, y, slab, "white")
    inner = H - low - 2 * slab
    i.box(0, 0, W - 2 * slab, D - 0.006, low + slab + (inner - thin) / 2, thin, "white")
    for k in (-1, 0, 1):
        i.box(k * (W - 2 * slab) / 4, 0, thin, D - 0.008, low + slab, inner, "white")


def hemnes_pine_bookcase(i):
    i.tags("shelving", "storage", "pine", "white stain")
    i.meta["colors"] = {"white": "#ecebe4", "wood": "#d2a376"}
    W, D, H = i.W, i.D, i.H
    w, front = W - 0.024, D / 2 - 0.014
    i.box(0, 0, W, D, H - 0.022, 0.022, "wood")
    for s in SIDES:
        for z in (front - 0.022, -D / 2 + 0.026):
            i.box(s * (w / 2 - 0.022), z, 0.044, 0.044, 0, H - 0.022, "white")
        i.box(s * (w / 2 - 0.018), -0.002, 0.016, D - 0.09, 0.09, H - 0.112, "white")
    i.box(0, front - 0.012, w - 0.088, 0.02, H - 0.066, 0.044, "white")
    i.box(0, front - 0.012, w - 0.088, 0.02, 0.085, 0.05, "white")
    i.box(0, -D / 2 + 0.01, w - 0.05, 0.01, 0.09, H - 0.112, "wood")
    for y in (0.117, 0.265, 0.41, 0.555, 0.7, 0.845):
        i.box(0, -0.004, w - 0.07, D - 0.06, y * H, 0.019, "wood")


def baggebo_slim_bookcase(i):
    i.tags("shelving", "storage")
    i.meta["colors"] = {"white": "#ecebe6"}
    W, D, H = i.W, i.D, i.H
    cabinet(i, 0.07 * H, H, D / 2, 0.015, levels=[v * H for v in (0.072, 0.283, 0.5, 0.715, 0.935)], back=False)
    i.box(0, -D / 2 + 0.004, W - 0.03, 0.006, 0.072 * H, 0.87 * H, "white")


def havsta_panelled_cupboard(i):
    i.meta["surface"] = True
    i.tags("cabinet", "cupboard", "storage", "panelled")
    i.meta["colors"] = {"white": "#eceae6", "front": "#f0eeea", "metal": "#4a4640"}
    W, D, H = i.W, i.D, i.H
    front, plinth, w = D / 2 - 0.03, 0.12, W - 0.022
    i.box(0, -0.008, W, D - 0.016, 0, plinth, "white")
    i.box(0, -0.015, W - 0.004, D - 0.03, H - 0.02, 0.02, "white")
    for s in SIDES:
        i.box(s * (w / 2 - 0.016), -0.016, 0.032, D - 0.034, plinth, H - plinth - 0.02, "white")
    i.box(0, -D / 2 + 0.006, w - 0.06, 0.01, plinth, H - plinth - 0.02, "white")
    i.box(0, -0.02, w - 0.062, D - 0.09, 0.5 * H, 0.016, "white")
    i.box(0, front - 0.012, w - 0.064, 0.022, plinth, 0.014, "white")
    for s in SIDES:
        b = i.bind("door", "left" if s < 0 else "right")
        wide, y = (w - 0.07) / 2, plinth + 0.017
        panel_door(i, s * (wide / 2 + 0.0015), y, wide, H - 0.024 - y, front, 0.062, b)
        knob(i, s * 0.032, 0.53 * H, front, 0.026, "metal", b)


def billy_with_panel_doors(i):
    if "s29281066" in i.id:  # its half-height doors are drawn elsewhere
        shelves(i, i.meta["ikea"])
        return
    i.tags("shelving", "storage", "cabinet", "cupboard")
    i.meta["colors"] = {"white": "#efeeeb", "front": "#f4f3f1", "metal": "#f4f3f1"}
    W, D, H = i.W, i.D, i.H
    front, plinth, tall = D / 2 - 0.023, 0.083, H > 1.5
    inner = H - plinth - 0.018
    count = 5 if tall else 2
    cabinet(i, plinth - 0.018, H, front - 0.02, levels=[plinth - 0.018, *(plinth + inner * (k + 1) / (count + 1) for k in range(count)), H - 0.018])
    i.box(0, front - 0.034, W - 0.036, 0.014, 0.002, plinth - 0.02, "white")
    sides = SIDES if W > 0.5 else (1 if i.layout else -1,)
    for s in sides:
        b = i.bind("door", "left" if s < 0 else "right")
        wide = W / len(sides) - 0.004
        x = s * W / 4 if len(sides) == 2 else 0
        high = H - plinth - 0.003
        mid = plinth + (0.5 * high if tall else 0.48 * high)
        panel_door(i, x, plinth, wide, high, front, 0.055, b, bars=[mid] if tall else (), slab=0.016)
        knob(i, x - s * (wide / 2 - 0.022), mid, front, 0.02, "metal", b)


def fagelfjallet_door_wardrobe(i):
    i.meta["room"] = ["bedroom", "kids", "dressing"]
    i.tags("wardrobe", "clothes", "off-white")
    i.meta["colors"] = {"white": "#e4e1da", "front": "#e4e1da", "metal": "#b6935a"}
    W, D, H = i.W, i.D, i.H
    w, front, plinth = W - 0.036, D / 2 - 0.04, 0.085
    i.box(0, 0, W, D, H - 0.018, 0.018, "white")
    i.box(0, -0.006, W - 0.018, D - 0.018, H - 0.036, 0.018, "white")
    cabinet(i, 0, H - 0.036, front - 0.02, w=w, levels=(plinth - 0.018, H - 0.25))
    arch = [(-0.5, 0), (-0.36, 0), (-0.335, 0.022), (0.335, 0.022), (0.36, 0), (0.5, 0), (0.5, plinth), (-0.5, plinth)]
    plate(i, "z", front + 0.002, 0.02, [(a * (w + 0.018), b) for a, b in arch], "white")
    for s in SIDES:
        plate(i, "x", s * (w / 2 + 0.002), 0.014, [(a * (D - 0.05) - 0.012, b) for a, b in arch], "white")
    i.cyl(0, 0, w - 0.03, 0.025, H - 0.33, 0.025, "metal", axis="x")
    for s in SIDES:
        b = i.bind("door", "left" if s < 0 else "right")
        wide, high = w / 2 - 0.003, H - 0.04 - plinth - 0.003
        panel_door(i, s * w / 4, plinth + 0.003, wide, high, front, 0.06, b, bars=(0.52 * H,))
        knob(i, s * 0.032, 0.52 * H, front, 0.028, "metal", b)


def ivar_pine_cabinet(i):
    i.meta["surface"] = True
    i.tags("cabinet", "cupboard", "storage", "pine")
    i.meta["colors"] = {"white": "#dfbd8b", "front": "#e6c594", "dark": "#c59a63"}
    W, D, H = i.W, i.D, i.H
    front, slab = D / 2, 0.018
    cabinet(i, 0, H, front - slab - 0.003, slab, levels=(0, 0.33 * H, 0.64 * H, H - slab))
    for s in SIDES:  # two plain boards, opened by the gap between them
        b = i.bind("door", "left" if s < 0 else "right")
        wide = W / 2 - 0.006
        i.box(s * (W / 4 + 0.003), front - slab / 2, wide, slab, 0.002, H - 0.004, "front", bind=b)
        for k, (u, v) in enumerate(((-0.3, 0.78), (0.12, 0.6), (-0.08, 0.38), (0.3, 0.22))):  # knots
            i.cyl(s * W / 4 + u * wide, front - 0.0006, 0.015, 0.0012, v * H + (0.05 if s > 0 else 0) * (-1) ** k, 0.015, "dark", axis="z", bind=b)


# ---------------------------------------------------------------- baskets in frames, racks


def mesh_basket(i, low, top, y, h, colour="accent", wire=False, **kw):
    """A basket that narrows downwards. Mesh is a light wall, a wire one shows its grid."""
    (w0, d0), (w1, d1) = low, top
    t = 0.003
    if not wire:
        tub(i, low, top, 0, y, h, t, colour, **kw)
        i.box(0, 0, w0, d0, y, t, colour, **kw)
        return
    # Each side is one comb: a bar along the top with the upright wires on it; level wires cross them.
    for s in SIDES:
        for axis, at, a0, a1 in (("z", s * (d0 + d1) / 4, w0, w1), ("x", s * (w0 + w1) / 4, d0, d1)):
            n, line = 5, []
            for k in range(n):
                f = (k + 0.5) / n - 0.5
                u, v = f * a0 * 1.1, f * a1 * 1.1
                line += [(v - t / 2, y + h - t), (u - t / 2, y), (u + t / 2, y), (v + t / 2, y + h - t)]
            plate(i, axis, at, t, [*line, (a1 / 2, y + h - t), (a1 / 2, y + h), (-a1 / 2, y + h), (-a1 / 2, y + h - t)], colour, **kw)
            run = (a0 + a1) / 2
            size = (run, t) if axis == "z" else (t, run)
            i.box(*((0, at) if axis == "z" else (at, 0)), *size, y + 0.5 * h, t, colour, **kw)
    line = []
    w0, d0 = (w0 + w1) / 2, (d0 + d1) / 2
    for k in range(5):
        u = ((k + 0.5) / 5 - 0.5) * w0
        line += [(u - t / 2, d0 / 2 - t), (u - t / 2, -d0 / 2), (u + t / 2, -d0 / 2), (u + t / 2, d0 / 2 - t)]
    plate(i, "y", y, t, [*line, (w0 / 2, d0 / 2 - t), (w0 / 2, d0 / 2), (-w0 / 2, d0 / 2), (-w0 / 2, d0 / 2 - t)], colour, **kw)


def jonaxel_wire_basket_unit(i):
    i.tags("wire", "mesh", "drawers", "laundry", "white")
    i.meta["colors"] = {"white": "#f4f4f2", "accent": "#e4e6e6", "metal": "#d8dadb"}
    W, D, H = i.W, i.D, i.H
    tube, wire = 0.02, W < 0.3
    rows = 6 if H > 1 else 4
    for s in SIDES:
        frame(i, "z", s * (D - tube) / 2, tube, 0, 0.006, W, H - 0.006, tube, "white")
        for x in SIDES:
            i.box(x * (W / 2 - 0.012), s * (D / 2 - 0.011), 0.016, 0.014, 0, 0.007, "metal")
    pitch = (H - 0.12) / rows
    for j in range(rows):
        rail = 0.06 + (j + 1) * pitch - 0.02
        b = i.bind(f"drawer_{rows - j}", "drawer")
        for s in SIDES:
            i.box(s * (W / 2 - 0.013), 0, 0.02, D - 2 * tube, rail, 0.012, "white")
        top = (W - 2 * tube - 0.004, D - 0.05)
        deep = min(pitch - 0.02, 0.145)
        lean = 0.014 if wire else 0.03
        mesh_basket(i, (top[0] - 2 * lean, top[1] - 2 * lean), top, rail + 0.01 - deep, deep, wire=wire, bind=b)


def algot_wire_basket(i):
    i.tags("archive", "mesh", "wire", "wardrobe", "white")
    i.meta.update(mount="surface", colors={"white": "#f4f4f2", "accent": "#e4e6e6", "metal": "#cfd3d5"})
    W, D, H = i.W, i.D, i.H
    lean, t = 0.035 if H < 0.2 else 0.05, 0.003
    low, top = (W - 0.03 - 2 * lean, D - 0.03 - 2 * lean), (W - 0.03, D - 0.03)
    mesh_basket(i, low, top, 0, H - 0.008)
    frame(i, "y", H - 0.01, 0.01, 0, -D / 2, W, D, 0.018, "white")
    count = 2 if H < 0.2 else 4
    for k in range(count):  # level wires in the mesh
        f = (k + 0.7) / (count + 0.4)
        for s in SIDES:
            i.box(0, s * (low[1] / 2 + lean * f), low[0] + 2 * lean * f, t, f * H, t, "metal")
            i.box(s * (low[0] / 2 + lean * f), 0, t, low[1] + 2 * lean * f, f * H, t, "metal")


def grejig_stackable_shoe_rack(i):
    i.tags("shoe rack", "footwear", "wire", "folding")
    i.meta["colors"] = {"metal": "#3a3a3a", "dark": "#29292a"}
    W, D, H = i.W, i.D, i.H
    wire, top = 0.005, H - 0.005
    for k in range(7):
        i.cyl(0, (k - 3) * (D - wire) / 6, W, wire, top - wire * 0.7, wire, "metal", axis="x")
    for k in range(13):
        i.cyl((k - 6) * (W - 0.01) / 12, 0, wire, D, top, wire, "metal", axis="z")
    for s in SIDES:
        x, foot, z = s * (W / 2 - 0.065), s * (W / 2 - 0.02), D / 2 - 0.035
        for t in SIDES:
            rod(i, (foot, 0.003, t * z), (x, top - 0.006, t * z), 0.0065, "metal")
            i.box(x, t * z, 0.03, 0.016, top - 0.02, 0.018, "dark")
            i.sphere(foot, t * z, 0.011, 0.011, 0, 0.014, "dark")
        i.cyl(foot, 0, 0.0065, 2 * z, 0.006, 0.0065, "metal", axis="z")


def vasskar_shoe_shelf(i):
    i.tags("shoe rack", "footwear", "bamboo", "slatted")
    i.meta["colors"] = {"wood": "#dfbb90"}
    W, D, H = i.W, i.D, i.H
    post = 0.022
    for s, t in CORNERS:
        i.box(s * (W - post) / 2, t * (D - post) / 2, post, post, 0, H, "wood")
    for y in (0.3 * H, 0.8 * H):
        for s in SIDES:
            i.box(0, s * (D / 2 - 0.011), W - 2 * post, 0.016, y, 0.03, "wood")
            i.box(s * (W / 2 - 0.011), 0, 0.016, D - 2 * post, y, 0.03, "wood")
            # Six short slats in one comb; its back bar lies in the rear rail.
            pitch, z = (W - 2 * post) / 12.6, D / 2 - 0.012
            line = []
            for k in range(6):
                x = s * (k + 0.5) * pitch
                line += [(x - s * 0.01, -z), (x - s * 0.01, z), (x + s * 0.01, z), (x + s * 0.01, -z)]
            line[0], line[-1] = (line[0][0], -z - 0.003), (line[-1][0], -z - 0.003)
            plate(i, "y", y + 0.018, 0.01, line, "wood")


def tjusig_shoe_rack(i):
    i.tags("shoe rack", "footwear", "black")
    i.meta["colors"] = {"dark": "#2c2c2c", "metal": "#a6a8aa"}
    W, D, H = i.W, i.D, i.H
    post = 0.038
    for s, t in CORNERS:
        i.box(s * (W - post) / 2, t * (D - post) / 2, post, post, 0, H, "dark")
    for y in (0.27 * H, 0.76 * H):
        for s in SIDES:
            i.box(s * (W / 2 - 0.02), 0, 0.022, D - 2 * post, y - 0.012, 0.04, "dark")
        for k in range(5):
            i.cyl(0, (k - 2) * (D - 0.036) / 4, W - 0.05, 0.013, y + 0.002, 0.013, "metal", axis="x")


def rigga_garment_rail(i):
    i.tags("coat rail", "clothes", "wheels", "white")
    i.meta["colors"] = {"white": "#f2f2f0", "metal": "#c9cccf", "dark": "#a9adb0"}
    W, D, H = i.W, i.D, i.H
    tube, foot, x = 0.025, 0.165, W / 2 - 0.085
    z, bend = D / 2 - 0.03, 0.09
    for s in SIDES:
        line = []
        for r in (bend, bend - tube):
            part = [(z + tube / 2, 0.05), *arc(z + tube / 2 - bend, foot + tube / 2 - bend, r, 0, 4)]
            part[0] = (part[1][0], 0.05)
            part += [(-a, b) for a, b in part[::-1]]
            line += part if r == bend else part[::-1]
        plate(i, "x", s * x, tube * 0.9, line, "white")
        for t in SIDES:
            wheel(i, s * x, t * z, 0.052, "metal")
        low = min(0.62 * H, 0.9)
        i.cyl(s * x, 0, tube, tube, foot, low, "white")
        i.cyl(s * x, 0, 0.018, 0.018, foot + low - 0.01, H - foot - low - 0.005, "white")
        i.cyl(s * x, 0, 0.02, 0.02, H - 0.06, 0.03, "metal")
    for k in range(4):
        i.cyl(0, (k - 1.5) * 0.085, 2 * x, 0.014, foot - 0.005, 0.014, "white", axis="x")
    i.cyl(0, 0, W - 0.02, 0.026, H - 0.03, 0.026, "white", axis="x")
    for s in SIDES:
        i.cyl(s * (W / 2 - 0.01), 0, 0.02, 0.03, H - 0.03, 0.03, "white", axis="x")


# ---------------------------------------------------------------- tables


def leg_table(i, leg, apron, top, over, legs_role, top_role, seams=(), inset=0.006):
    i.tags("dining", "kitchen")
    i.meta["surface"] = True
    W, D, H = i.W, i.D, i.H
    x, z = W / 2 - over, D / 2 - over
    i.box(0, 0, W, D, H - top, top, top_role)
    for s, t in CORNERS:
        i.box(s * (x - leg / 2), t * (z - leg / 2), leg, leg, 0, H - top, legs_role)
    for s in SIDES:
        i.box(0, s * (z - inset - 0.01), 2 * (x - leg), 0.02, H - top - apron, apron, legs_role)
        i.box(s * (x - inset - 0.01), 0, 0.02, 2 * (z - leg), H - top - apron, apron, legs_role)
    for at in seams:
        i.box(at, 0, 0.0025, D - 0.001, H - 0.0006, 0.0006, "cushion")


def alhult_extending_table(i):
    i.meta["colors"] = {"wood": "#8f6d52", "dark": "#1f1f1f", "cushion": "#5d4535"}
    leg_table(i, 0.07, 0.085, 0.02, 0.008, "dark", "wood", (-0.25, 0.25) if i.layout else (0,))


def alhult_dining_table(i):
    i.meta["colors"] = {"wood": "#7c5f45", "white": "#eeebe2"}
    leg_table(i, 0.07, 0.085, 0.02, 0.008, "white", "wood")


def vihals_dining_table(i):
    i.meta["colors"] = {"white": "#f3f3f1", "cushion": "#cfcfcb"}
    leg_table(i, 0.038, 0.06, 0.018, 0.002, "white", "white", (-0.3, 0.3) if i.layout else ())


def hauga_drop_leaf_table(i):
    i.tags("dining", "kitchen", "folding", "white")
    i.meta["surface"] = True
    i.meta["colors"] = {"white": "#f2efe8", "dark": "#3a3a38"}
    W, D, H = i.W, i.D, i.H
    one, both = i.layout == "one leaf", i.layout == "extended"
    leaf, top, slab = 0.27, 0.022, 0.018
    # The frame keeps its place when a leaf is up; the hanging leaves are inside the closed width.
    x = -W / 2 + 0.275 if one else 0
    i.box(x, 0, 0.504, D, H - top, top, "white")
    half, z, leg = 0.25, D / 2 - 0.012, 0.045
    for s, t in CORNERS:
        i.box(x + s * (half - leg / 2), t * (z - leg / 2), leg, leg, 0, H - top, "white")
    a, y = half - leg, H - top
    apron = [(-a, y), (-a, y - 0.095), (-a * 0.72, y - 0.09), (-a * 0.5, y - 0.068), (-a * 0.25, y - 0.075), (0, y - 0.085)]
    for t in SIDES:
        plate(i, "z", t * (z - 0.018), 0.02, [(x + u, v) for u, v in apron + [(-u, v) for u, v in apron[-2::-1]]], "white")
    for s in SIDES:
        i.box(x + s * (half - 0.026), 0, 0.018, 2 * (z - leg), y - 0.08, 0.08, "white")
        up = both or (one and s > 0)
        if up:
            i.box(x + s * (0.254 + leaf / 2), 0, leaf - 0.002, D, H - top, top, "white")
            i.box(x + s * (0.2 + leaf / 2), 0, leaf - 0.02, 0.03, y - 0.04, 0.04, "white")
        else:
            i.box(x + s * (0.275 - slab / 2), 0, slab, D - 0.004, H - top - leaf + 0.006, leaf - 0.01, "white")
            for t in SIDES:
                i.box(x + s * 0.254, t * D * 0.3, 0.014, 0.035, H - top - 0.008, 0.008, "dark")


def gnedby_cd_shelves(i):
    i.tags("archive", "cd", "dvd", "media", "tower")
    i.meta["colors"] = {"white": "#f1f0ec"}
    W, D, H = i.W, i.D, i.H
    low = 0.085
    step = (H - low - 0.012) / 12
    cabinet(i, low, H, D / 2, 0.012, levels=[low + k * step for k in range(13)])
    i.box(0, D / 2 - 0.02, W - 0.024, 0.012, 0, low, "white")


#: family -> recipe(item); used instead of the shared recipe
PRODUCTS = {
    fn.__name__: fn
    for fn in (
        gnabbas_storage_cube, ljungan_jute_basket, lustigkurre_storage_basket, kalken_round_basket, fladis_sedge_basket,
        knagglig_slatted_crate, bekna_rectangular_basket, byholma_willow_basket, labbsal_woven_cube_basket,
        knipsa_sedge_cube_basket, kallarhals_vase, frovaxt_vase, padrag_fluted_vase, grasparv_vase, pomp_lantern_vase,
        skubb_storage_case, parkla_storage_case, purrpingla_storage_case, vattentrag_storage_box, pappis_archive_box,
        dundergubbe_packing_box, nojig_open_organiser, plogsvang_storage_basket, dimpa_zip_storage_bag, frakta_picnic_bag,
        brimnes_front_bookcase, brimnes_two_door_cupboard, brimnes_four_drawer_chest, brimnes_with_drawers,
        kallax_shelves_on_a_stand, hemnes_pine_bookcase, baggebo_slim_bookcase, havsta_panelled_cupboard,
        billy_with_panel_doors, fagelfjallet_door_wardrobe, ivar_pine_cabinet, jonaxel_wire_basket_unit,
        algot_wire_basket, grejig_stackable_shoe_rack, vasskar_shoe_shelf, tjusig_shoe_rack, rigga_garment_rail,
        alhult_extending_table, alhult_dining_table, vihals_dining_table, hauga_drop_leaf_table, gnedby_cd_shelves,
    )
}  # fmt: skip

WALNUT = {"white": "#7f6145", "front": "#846549"}
BEIGE = {"fabric": "#cdbfa9", "cushion": "#bfb09a", "wood": "#d9bd94"}
#: family or item id -> {role: "#rrggbb"}, laid over the recipe's own colours
COLOURS = {
    "eket_door_cube_cabinet": WALNUT,
    "rudsta_display_cabinet_50450137": {"metal": "#1c1c1c", "white": "#1c1c1c", "dark": "#1c1c1c"},
    "norsborg_pocket_sofa": BEIGE,
    "norsborg_chaise": BEIGE,
    "norsborg_corner_sofa": BEIGE,
}
