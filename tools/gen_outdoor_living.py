"""Generate the outdoor living and pool items of amluto.outdoor (#609): our own designs, true UK sizes.

    python tools/gen_outdoor_living.py

Writes only its own item files (by id) into the section folders `outdoor/` and `heating/` of the bundled pack
amluto.outdoor and leaves the rest of the pack (and other agents' items) alone; it does not touch pack.json either
(the lead sets the pack's release).

Living: a timber and an aluminium pergola, a louvred-roof pergola whose louvres tilt open with a cover (each louvre
about its own middle: `tilt`, one `piece` each), a pop-up and a hardtop gazebo, triangle and square shade sails, a
standing and a wall-mounted patio heater that glow while their switch is on, and a glass-door fridge unit for an
outdoor kitchen (the barbecue and sink units are in amluto.ikea-uk, GRILLSKAR).

Pool: a ladder and a pool robot cleaner on its caddy (static, with a status light). Home 3D draws the rest itself: the
pool is an outdoor area (water, basin, cover, light colour) and its pump, filter, heat pump and skimmer are built-in
devices of the pool module; the awning (folding-arm, drop-arm, pergola) is a built-in item that runs out with a cover.
"""

from __future__ import annotations

import math

from pack_builder import BUNDLED, Item, dump_item

PACK = "amluto.outdoor"

BAD: list[str] = []
ITEMS: list[tuple[str, Item]] = []

# colours
PINE = "#a97c50"
PINE_DARK = "#8b6440"
ANTHRACITE = "#3a3f44"
ANTHRACITE_LIGHT = "#4a5056"
ALU = "#c4c8cc"
ALU_DARK = "#8e959c"
WHITE = "#eef0ef"
STEEL = "#b8bcc2"
STEEL_DARK = "#6b737c"
BLACK = "#1b1d20"
CANOPY = "#2f6b55"
CANOPY_DARK = "#285c49"
SAND = "#d6c49c"
CHARCOAL = "#4d555d"
GRANITE = "#3c3f44"
GLOW_WARM = "#ff7a2e"
LED = "#ffe2a6"

GARDEN = ["garden", "terrace"]


class L(Item):
    """An item that refuses a part sticking out of its box (the builder would clamp it quietly)."""

    def p(self, shape, cx, cz, w, d, y, h, color, **kw):  # type: ignore[override]
        eps = 0.002
        if abs(cx) + w / 2 > self.W / 2 + eps or abs(cz) + d / 2 > self.D / 2 + eps or y < -eps or y + h > self.H + eps:
            BAD.append(f"{self.id}: {shape} x={cx:.3f} z={cz:.3f} w={w:.3f} d={d:.3f} y={y:.3f} h={h:.3f} leaves the box {self.W}x{self.D}x{self.H}")
        super().p(shape, cx, cz, w, d, y, h, color, **kw)

    def rbox(self, cx, cz, w, d, y, h, color, r=0.2, **kw):
        self.p("rbox", cx, cz, w, d, y, h, color, round=r, **kw)

    def post(self, cx, cz, dia, y, h, color, **kw):
        self.p("cyl", cx, cz, dia, dia, y, h, color, **kw)

    def cylx(self, cx, cz, length, dia, yc, color, **kw):
        self.p("cyl", cx, cz, length, dia, yc - dia / 2, dia, color, axis="x", **kw)

    def cylz(self, cx, cz, length, dia, yc, color, **kw):
        self.p("cyl", cx, cz, dia, length, yc - dia / 2, dia, color, axis="z", **kw)

    def lathe(self, cx, cz, w, d, y, h, color, profile, **kw):
        self.p("lathe", cx, cz, w, d, y, h, color, profile=profile, **kw)

    def loft(self, cx, cz, w, d, y, h, color, tx=None, tz=None, tw=None, td=None, **kw):
        self.p("loft", cx, cz, w, d, y, h, color, tx=tx, tz=tz, tw=tw, td=td, **kw)

    def poly(self, axis: str, pts: list[tuple[float, float]], at: float, thick: float, color: str, **kw) -> None:
        """A flat outline in metres pushed along `axis`.

        axis "x": pts are (z, y), pushed over `thick` across x, centred at x = `at` (a side view).
        axis "z": pts are (x, y), pushed over `thick` in depth, centred at z = `at` (a front view).
        axis "y": pts are (x, z), a plate from y = `at` up by `thick`.
        """
        _simple(pts)
        a = [q[0] for q in pts]
        c = [q[1] for q in pts]
        a0, a1, c0, c1 = min(a), max(a), min(c), max(c)
        sa, sc = max(a1 - a0, 0.004), max(c1 - c0, 0.004)
        ma, mc = (a0 + a1) / 2, (c0 + c1) / 2
        fr = [[round((u - ma) / sa, 4), round((v - mc) / sc, 4)] for u, v in pts]
        if axis == "x":
            self.p("poly", at, ma, thick, sa, c0, sc, color, axis="x", pts=fr, **kw)
        elif axis == "z":
            self.p("poly", ma, at, sa, thick, c0, sc, color, axis="z", pts=fr, **kw)
        else:
            self.p("poly", ma, mc, sa, sc, at, thick, color, pts=fr, **kw)


def _simple(pts: list[tuple[float, float]]) -> None:
    n = len(pts)
    assert 3 <= n <= 24, f"{n} outline points"

    def ccw(a, b, c):
        return (c[1] - a[1]) * (b[0] - a[0]) - (b[1] - a[1]) * (c[0] - a[0])

    for i in range(n):
        a, b = pts[i], pts[(i + 1) % n]
        for j in range(i + 1, n):
            if abs(i - j) in (1, n - 1):
                continue
            c, d = pts[j], pts[(j + 1) % n]
            if ccw(a, b, c) * ccw(a, b, d) < 0 and ccw(c, d, a) * ccw(c, d, b) < 0:
                raise AssertionError(f"outline crosses itself: {pts}")


def bar(p0: tuple[float, float], p1: tuple[float, float], t: float) -> list[tuple[float, float]]:
    """A straight bar from p0 to p1 as an outline, `t` thick across its length."""
    dx, dy = p1[0] - p0[0], p1[1] - p0[1]
    n = math.hypot(dx, dy)
    ox, oy = -dy / n * t / 2, dx / n * t / 2
    return [(p0[0] + ox, p0[1] + oy), (p1[0] + ox, p1[1] + oy), (p1[0] - ox, p1[1] - oy), (p0[0] - ox, p0[1] - oy)]


def arc(cx: float, cy: float, r_out: float, r_in: float, a0: float, a1: float, steps: int) -> list[tuple[float, float]]:
    """A curved band as one outline (degrees, 0 = +a, 90 = up)."""
    rad = math.radians
    outer = [(cx + r_out * math.cos(rad(a0 + (a1 - a0) * i / steps)), cy + r_out * math.sin(rad(a0 + (a1 - a0) * i / steps))) for i in range(steps + 1)]
    inner = [(cx + r_in * math.cos(rad(a0 + (a1 - a0) * i / steps)), cy + r_in * math.sin(rad(a0 + (a1 - a0) * i / steps))) for i in reversed(range(steps + 1))]
    return outer + inner


def add(folder: str, it: L, rooms: list[str], tags: list[str], family: str | None = None, variant: str | None = None, group: str = "outdoor", **extra) -> L:
    meta: dict = {"group": group, "room": rooms, "tags": [t for t in tags if len(t) <= 30][:12]}
    if family:
        meta["family"] = family
    if variant:
        meta["variant"] = {"en": variant}
    meta.update(extra)
    it.meta = meta
    it.group = group
    ITEMS.append((folder, it))
    return it


# ------------------------------------------------------------------------------------------------- pergolas


def pergola_timber() -> None:
    it = L("pergola_timber_3x3", "Timber pergola, 3 x 3 m", (3.0, 3.0, 2.6), "outdoor")
    W, D = it.W, it.D
    px = pz = 1.2  # post centres
    s = 0.12  # post section
    beam_y, beam_h = 2.25, 0.2
    raf_y, raf_h = beam_y + beam_h, 0.15
    for sx in (-1, 1):
        for sz in (-1, 1):
            it.box(sx * px, sz * pz, 0.2, 0.2, 0.0, 0.015, BLACK, fix="wd")  # post shoe
            it.box(sx * px, sz * pz, s, s, 0.015, beam_y - 0.015, PINE, fix="wd")  # post
    # two main beams along the width on the posts, their ends cut at a slant
    for sz in (-1, 1):
        it.poly("z", [(-W / 2, beam_y + 0.08), (-W / 2 + 0.12, beam_y), (W / 2 - 0.12, beam_y), (W / 2, beam_y + 0.08), (W / 2, beam_y + beam_h), (-W / 2, beam_y + beam_h)],
                sz * pz, 0.07, PINE_DARK, fix="d")
    # rafters across the beams, front to back, cut the same way
    n = 7
    for i in range(n):
        x = -px + (2 * px) * i / (n - 1)
        it.poly("x", [(-D / 2, raf_y + 0.06), (-D / 2 + 0.1, raf_y), (D / 2 - 0.1, raf_y), (D / 2, raf_y + 0.06), (D / 2, raf_y + raf_h), (-D / 2, raf_y + raf_h)],
                x, 0.045, PINE, fix="w")
    # knee braces at 45 degrees from each post to its beam (along the width) and to the outer rafter (in depth)
    k = 0.45
    for sx in (-1, 1):
        for sz in (-1, 1):
            x0 = sx * (px - s / 2)
            it.poly("z", bar((x0, beam_y - k), (x0 - sx * k, beam_y), 0.07), sz * pz, 0.06, PINE_DARK)
            z0 = sz * (pz - s / 2)
            it.poly("x", bar((z0, raf_y - k), (z0 - sz * k, raf_y), 0.07), sx * px, 0.06, PINE_DARK)
    it.symbol = [
        {"shape": "rect", "x": 0, "z": -pz / D, "w": 1, "d": 0.07 / D},
        {"shape": "rect", "x": 0, "z": pz / D, "w": 1, "d": 0.07 / D},
        *({"shape": "rect", "x": round(sx * px / W, 4), "z": round(sz * pz / D, 4), "w": round(s / W, 4), "d": round(s / D, 4), "fill": True} for sx in (-1, 1) for sz in (-1, 1)),
        *({"shape": "line", "x1": round((-px + 2 * px * i / (n - 1)) / W, 4), "z1": -0.5, "x2": round((-px + 2 * px * i / (n - 1)) / W, 4), "z2": 0.5} for i in range(n)),
    ]
    add("outdoor", it, GARDEN, ["pergola", "timber pergola", "wooden pergola", "garden structure", "climbing plants", "patio cover", "arbour", "shade", "rafters"], "pergola", "Timber, 3 x 3 m")


def pergola_aluminium() -> None:
    it = L("pergola_aluminium_3x4", "Aluminium pergola, 3 x 4 m", (3.0, 4.0, 2.5), "outdoor")
    W, D, H = it.W, it.D, it.H
    s = 0.1
    fy, fh = 2.3, 0.2  # frame
    px, pz = W / 2 - s / 2, D / 2 - s / 2
    for sx in (-1, 1):
        for sz in (-1, 1):
            it.box(sx * (W / 2 - 0.08), sz * (D / 2 - 0.08), 0.16, 0.16, 0.0, 0.012, ANTHRACITE_LIGHT, fix="wd")  # base plate
            it.box(sx * px, sz * pz, s, s, 0.012, fy - 0.012, ANTHRACITE, fix="wd")  # post
    for sz in (-1, 1):
        it.box(0, sz * pz, W, s, fy, fh, ANTHRACITE, fix="d")  # front and back beams
    for sx in (-1, 1):
        it.box(sx * px, 0, s, D - 2 * s, fy, fh, ANTHRACITE, fix="w")  # side beams
    # fixed roof fins running front to back, set into the frame
    n = 17
    inner = W - 2 * s
    for i in range(n):
        x = -inner / 2 + inner * (i + 0.5) / n
        it.box(x, 0, 0.035, D - 2 * s, fy + 0.05, 0.13, ANTHRACITE_LIGHT, fix="w")
    it.box(0, 0, W - 2 * s, 0.05, fy + 0.0, 0.05, ANTHRACITE)  # middle purlin under the fins
    it.symbol = [{"shape": "rect", "x": 0, "z": 0, "w": 1, "d": 1}] + [
        {"shape": "line", "x1": round((-inner / 2 + inner * (i + 0.5) / n) / W, 4), "z1": round(-0.5 + s / D, 4), "x2": round((-inner / 2 + inner * (i + 0.5) / n) / W, 4), "z2": round(0.5 - s / D, 4)} for i in range(0, n, 2)
    ]
    add("outdoor", it, GARDEN, ["pergola", "aluminium pergola", "modern pergola", "anthracite", "patio cover", "slatted roof", "shade", "garden structure"], "pergola", "Aluminium, 3 x 4 m")


def pergola_louvred() -> None:
    it = L("pergola_louvred_3x4", "Louvred roof pergola, 3 x 4 m", (3.0, 4.0, 2.6), "outdoor")
    W, D, H = it.W, it.D, it.H
    s = 0.15  # post
    fw, fy = 0.18, 2.35  # frame beam width and its underside
    fh = H - fy
    px, pz = W / 2 - s / 2, D / 2 - s / 2
    for sx in (-1, 1):
        for sz in (-1, 1):
            it.box(sx * (W / 2 - 0.11), sz * (D / 2 - 0.11), 0.22, 0.22, 0.0, 0.012, ANTHRACITE_LIGHT, fix="wd")  # base plate
            it.box(sx * px, sz * pz, s, s, 0.012, fy - 0.012, ANTHRACITE, fix="wd")  # post (the downpipe inside)
    # the frame: gutter beams all round
    for sz in (-1, 1):
        it.box(0, sz * (D / 2 - fw / 2), W, fw, fy, fh, ANTHRACITE, fix="d")
    for sx in (-1, 1):
        it.box(sx * (W / 2 - fw / 2), 0, fw, D - 2 * fw, fy, fh, ANTHRACITE, fix="w")
    # the louvres span the width; each tilts about its own long axis as the roof's cover opens (0 % closed, flat;
    # 100 % open, standing on edge)
    inner_w, inner_d = W - 2 * fw, D - 2 * fw
    n = 18
    pitch = inner_d / n
    yc = fy + fh * 0.55
    for i in range(n):
        z = -inner_d / 2 + pitch * (i + 0.5)
        it.rbox(0, z, inner_w - 0.01, pitch - 0.004, yc - 0.0175, 0.035, ALU, r=0.5,
                bind={"slot": "roof", "kind": "tilt", "amount": 90, "piece": i + 1})
    # LED strips on the inner faces of the side beams
    for sx in (-1, 1):
        it.box(sx * (W / 2 - fw - 0.006), 0, 0.012, inner_d - 0.1, fy + 0.03, 0.02, LED, bind={"slot": "lights", "kind": "glow"})
    it.symbol = [{"shape": "rect", "x": 0, "z": 0, "w": 1, "d": 1}] + [
        {"shape": "line", "x1": round(-0.5 + fw / W, 4), "z1": round((-inner_d / 2 + pitch * i) / D, 4), "x2": round(0.5 - fw / W, 4), "z2": round((-inner_d / 2 + pitch * i) / D, 4)} for i in range(0, n + 1, 2)
    ]
    add("outdoor", it, GARDEN, ["pergola", "louvred pergola", "louvre roof", "bioclimatic pergola", "motorised roof", "aluminium", "cover entity", "patio cover", "rain cover", "shade", "smart"],
        "pergola", "Louvred roof, 3 x 4 m", electric=True,
        slots=[{"id": "roof", "name": {"en": "Louvred roof"}, "domains": ["cover", "input_number", "number"]}, {"id": "lights", "kind": "glow", "name": {"en": "Lights"}}])


# ------------------------------------------------------------------------------------------------- gazebos, sails


def gazebo_popup() -> None:
    it = L("gazebo_popup_3x3", "Pop-up gazebo, 3 x 3 m", (3.0, 3.0, 3.05), "outdoor")
    W, D = it.W, it.D
    leg = 0.035
    p = W / 2 - leg / 2
    eaves = 2.0
    for sx in (-1, 1):
        for sz in (-1, 1):
            it.box(sx * (W / 2 - 0.05), sz * (D / 2 - 0.05), 0.1, 0.1, 0.0, 0.01, BLACK)  # foot
            it.box(sx * p, sz * p, leg, leg, 0.01, eaves - 0.01, ALU_DARK)  # telescopic leg
            it.box(sx * (W / 2 - leg * 0.7), sz * (D / 2 - leg * 0.7), leg * 1.4, leg * 1.4, 1.2, 0.08, BLACK)  # height lock
    # scissor trusses between the legs on all four sides: two crosses a side
    t0, t1 = eaves - 0.32, eaves - 0.02
    for side in (-1, 1):
        for half in (-1, 1):
            a, b = half * 0.03, half * (p - 0.02)
            it.poly("z", bar((a, t0), (b, t1), 0.022), side * p, 0.016, ALU_DARK)
            it.poly("z", bar((a, t1), (b, t0), 0.022), side * p, 0.016, ALU_DARK)
            it.poly("x", bar((a, t0), (b, t1), 0.022), side * p, 0.016, ALU_DARK)
            it.poly("x", bar((a, t1), (b, t0), 0.022), side * p, 0.016, ALU_DARK)
    # the canopy: a low pyramid over the frame, its valance hanging all round
    it.loft(0, 0, W, D, eaves, 0.95, CANOPY, tw=0.2, td=0.2, finish="fabric")
    it.loft(0, 0, 0.22, 0.22, eaves + 0.93, 0.12, CANOPY, tw=0.05, td=0.05, finish="fabric")  # vent cap
    vh = 0.22
    for sz in (-1, 1):
        it.box(0, sz * (D / 2 - 0.004), W, 0.008, eaves - vh + 0.02, vh, CANOPY_DARK, finish="fabric")
    for sx in (-1, 1):
        it.box(sx * (W / 2 - 0.004), 0, 0.008, D - 0.016, eaves - vh + 0.02, vh, CANOPY_DARK, finish="fabric")
    it.symbol = [{"shape": "rect", "x": 0, "z": 0, "w": 1, "d": 1}, {"shape": "line", "x1": -0.5, "z1": -0.5, "x2": 0.5, "z2": 0.5}, {"shape": "line", "x1": -0.5, "z1": 0.5, "x2": 0.5, "z2": -0.5}]
    add("outdoor", it, GARDEN, ["gazebo", "pop-up gazebo", "popup gazebo", "canopy", "marquee", "party tent", "event shelter", "shade", "folding gazebo"], "gazebo", "Pop-up, 3 x 3 m")


def gazebo_hardtop() -> None:
    it = L("gazebo_hardtop_3x3_6", "Hardtop gazebo, 3 x 3.6 m", (3.2, 3.8, 3.25), "outdoor")
    W, D, H = it.W, it.D, it.H
    s = 0.11
    px, pz = 1.45, 1.75
    fy, fh = 2.15, 0.16
    for sx in (-1, 1):
        for sz in (-1, 1):
            it.box(sx * px, sz * pz, 0.2, 0.2, 0.0, 0.015, ANTHRACITE_LIGHT, fix="wd")
            it.box(sx * px, sz * pz, s, s, 0.015, fy - 0.015, ANTHRACITE, fix="wd")
            # a curved corner bracket under the frame, each way
            it.poly("z", arc(sx * (px - 0.3), fy - 0.3, 0.3, 0.26, 0 if sx > 0 else 90, 90 if sx > 0 else 180, 5), sz * pz, 0.03, ANTHRACITE)
            # a curtain drawn back beside the post: three soft pleats hanging from the rail, tied back at the middle
            for k in range(3):
                it.rbox(sx * (px - 0.13 - 0.055 * k), sz * (pz - 0.01 * (k % 2)), 0.07, 0.07, 0.02, fy - 0.02, "#d8d0bd", r=0.5, finish="fabric")
            it.box(sx * (px - 0.185), sz * pz, 0.2, 0.09, 1.0, 0.04, "#b9ae95")  # tie-back
    for sz in (-1, 1):
        it.box(0, sz * pz, 2 * px + s, s, fy, fh, ANTHRACITE, fix="d")
    for sx in (-1, 1):
        it.box(sx * px, 0, s, 2 * pz - s, fy, fh, ANTHRACITE, fix="w")
    # a double roof of steel panels: the lower one overhangs the frame, a raised vent tier above a dark vent gap
    ry = fy + fh
    roof = "#5b4b3e"
    it.box(0, 0, W - 0.02, D - 0.02, ry, 0.035, "#2d3135")  # roof edge
    it.loft(0, 0, W, D, ry + 0.035, 0.6, roof, tw=1.0, td=1.6, finish="metal")
    it.box(0, 0, 1.0, 1.6, ry + 0.635, 0.08, "#1f2226")  # vent gap
    it.loft(0, 0, 1.4, 2.0, ry + 0.715, H - ry - 0.715, roof, tw=0.08, td=0.68, finish="metal")
    it.symbol = [{"shape": "rect", "x": 0, "z": 0, "w": 1, "d": 1}, {"shape": "rect", "x": 0, "z": 0, "w": 0.5, "d": 0.58}]
    add("outdoor", it, GARDEN, ["gazebo", "hardtop gazebo", "metal roof", "permanent gazebo", "double roof", "curtains", "pavilion", "shade", "patio cover"], "gazebo", "Hardtop, 3 x 3.6 m")


def _sail_outline(corners: list[tuple[float, float]], sag: float, steps: int = 4) -> list[tuple[float, float]]:
    """A shade sail's plan: straight between its corners but for the curved (catenary-cut) edges, pulled in by `sag`."""
    cx = sum(c[0] for c in corners) / len(corners)
    cz = sum(c[1] for c in corners) / len(corners)
    pts: list[tuple[float, float]] = []
    for i, a in enumerate(corners):
        b = corners[(i + 1) % len(corners)]
        for k in range(steps):
            t = k / steps
            x, z = a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t
            pull = sag * 4 * t * (1 - t)
            dx, dz = cx - x, cz - z
            n = math.hypot(dx, dz) or 1
            pts.append((x + dx / n * pull, z + dz / n * pull))
    return pts


def sail(shape: str) -> None:
    post_h = 2.7
    if shape == "triangle":
        it = L("sail_shade_triangle_3_6", "Shade sail, triangle 3.6 m", (3.6, 3.26, post_h), "outdoor")
        corners = [(-1.62, 1.42), (1.62, 1.42), (0.0, -1.42)]
        colour = SAND
        heights = [2.45, 2.45, 2.45]
    else:
        it = L("sail_shade_square_3_6", "Shade sail, square 3.6 m", (3.6, 3.6, post_h), "outdoor")
        corners = [(-1.62, 1.62), (1.62, 1.62), (1.62, -1.62), (-1.62, -1.62)]
        colour = CHARCOAL
        heights = [2.45] * 4
    sy = 2.3
    it.poly("y", _sail_outline(corners, 0.16), sy, 0.012, colour, finish="fabric")
    cx = sum(c[0] for c in corners) / len(corners)
    cz = sum(c[1] for c in corners) / len(corners)
    for (x, z), hy in zip(corners, heights):
        dx, dz = x - cx, z - cz
        n = math.hypot(dx, dz)
        ux, uz = dx / n, dz / n
        # the post stands a little beyond the corner; a tensioner and a D-ring reach from it to the sail
        ppx, ppz = x + ux * 0.12, z + uz * 0.12
        it.post(ppx, ppz, 0.076, 0.0, post_h - 0.03, STEEL_DARK)
        it.sphere(ppx, ppz, 0.085, 0.085, post_h - 0.05, 0.05, STEEL_DARK)  # post cap
        it.box(ppx, ppz, 0.14, 0.14, 0.0, 0.01, "#9a9a92")  # footing
        rot = round(-math.degrees(math.atan2(uz, ux)), 1)
        it.p("box", (x + ppx) / 2, (z + ppz) / 2, 0.15, 0.012, sy - 0.004, 0.012, STEEL, rot=rot)  # tensioner
        it.p("cyl", x, z, 0.05, 0.05, sy - 0.005, 0.02, STEEL)  # D-ring at the corner
    add("outdoor", it, GARDEN, ["shade sail", "sun sail", "sail shade", "shade", "canopy", "sun shade", "patio", "posts", shape],
        "shade_sail", f"{shape.capitalize()}, 3.6 m")


# ------------------------------------------------------------------------------------------------- heaters


def heater_standing() -> None:
    it = L("patio_heater_standing", "Patio heater, standing", (0.8, 0.8, 2.25), "heating")
    it.lathe(0, 0, 0.48, 0.48, 0.0, 0.09, STEEL_DARK, profile=[[1, 0], [1, 0.3], [0.55, 1], [0, 1]])  # weighted base
    it.post(0, 0, 0.11, 0.09, 0.22, STEEL_DARK)  # base collar
    it.post(0, 0, 0.055, 0.3, 1.5, STEEL)  # pole
    it.box(0, 0.035, 0.07, 0.03, 1.1, 0.1, BLACK)  # switch box
    it.cylz(0, 0.055, 0.012, 0.03, 1.17, "#cc3333")  # power button
    it.lathe(0, 0, 0.2, 0.2, 1.78, 0.08, STEEL, profile=[[0.4, 0], [1, 0.8], [1, 1], [0, 1]])  # head collar
    # the emitter: a heating mesh round the head, glowing while the switch is on
    it.post(0, 0, 0.2, 1.86, 0.24, GLOW_WARM, bind={"slot": "heat", "kind": "glow"})
    it.post(0, 0, 0.215, 1.86, 0.015, STEEL)
    for k in range(4):
        ang = math.radians(45 + 90 * k)
        it.post(0.108 * math.cos(ang), 0.108 * math.sin(ang), 0.012, 1.86, 0.24, STEEL)  # guard bars
    # the reflector hood
    it.lathe(0, 0, 0.8, 0.8, 2.08, 0.17, STEEL, profile=[[1, 0], [0.9, 0.35], [0.25, 0.85], [0.1, 1], [0, 1]], finish="metal")
    it.post(0, 0, 0.05, 2.21, 0.04, STEEL_DARK)  # top nut
    it.circle_symbol(0.5)
    add("heating", it, GARDEN, ["patio heater", "outdoor heater", "mushroom heater", "electric heater", "infrared", "terrace heater", "standing heater", "warm", "smart plug"],
        "patio_heater", "Standing", group="heating", electric=True, slots=[{"id": "heat", "kind": "glow", "name": {"en": "Heater switch"}}])


def heater_wall() -> None:
    it = L("patio_heater_wall_infrared", "Infrared patio heater, wall mounted", (0.9, 0.22, 0.16), "heating")
    W, D, H = it.W, it.D, it.H
    back = -D / 2
    # wall brackets, then the housing tilted 30 degrees down to the front
    for sx in (-1, 1):
        it.box(sx * 0.3, back + 0.04, 0.04, 0.08, 0.04, 0.1, STEEL_DARK)
    prof = [(back + 0.06, 0.15), (back + 0.2, 0.15), (back + 0.215, 0.07), (back + 0.15, 0.015), (back + 0.09, 0.03), (back + 0.06, 0.1)]
    it.poly("x", prof, 0, W - 0.02, ANTHRACITE)
    it.box(0, back + 0.09, W, 0.08, 0.07, 0.07, ANTHRACITE_LIGHT)  # end caps' backbone
    for sx in (-1, 1):
        it.poly("x", [(z, y + 0.004) for z, y in prof], sx * (W / 2 - 0.006), 0.012, BLACK)  # end caps
    # the lamp tube in its gold reflector, glowing while the switch is on, behind a guard
    it.poly("x", [(back + 0.2, 0.075), (back + 0.16, 0.03), (back + 0.12, 0.04), (back + 0.15, 0.08)], 0, W - 0.08, "#c9a54a")
    t = {"slot": "heat", "kind": "glow"}
    it.cylx(0, back + 0.16, W - 0.1, 0.022, 0.058, GLOW_WARM, bind=t)
    for k in range(3):
        it.cylx(0, back + 0.178 + 0.013 * k, W - 0.06, 0.004, 0.072 - 0.022 * k, STEEL)  # guard wires
    add("heating", it, GARDEN + ["balcony", "porch"], ["patio heater", "infrared heater", "wall heater", "outdoor heater", "halogen heater", "carbon heater", "2 kW", "terrace heater", "warm", "smart plug"],
        "patio_heater", "Wall infrared", group="heating", electric=True, mount="wall", wall_y=2.1,
        slots=[{"id": "heat", "kind": "glow", "name": {"en": "Heater switch"}}])


# ------------------------------------------------------------------------------------------------- outdoor kitchen

UNIT_H = 0.88
TOP = 0.04
KITCHEN_BODY = "#3f444a"


def kitchen_fridge() -> None:
    it = L("outdoor_kitchen_fridge_60", "Outdoor kitchen fridge unit, 60 cm", (0.6, 0.65, 0.92), "outdoor")
    W, D = it.W, it.D
    zf = D / 2 - 0.02  # the door's middle
    back = 0.08  # the cabinet's inside starts here
    it.box(0, -0.02, W - 0.04, D - 0.1, 0.0, 0.1, BLACK, fix="h")  # plinth
    it.box(0, (-D / 2 + back) / 2, W, back + D / 2, 0.1, UNIT_H - 0.1, KITCHEN_BODY)  # carcass behind the cabinet
    for sx in (-1, 1):
        it.box(sx * (W / 2 - 0.02), (back + zf - 0.01) / 2, 0.04, zf - 0.01 - back, 0.1, UNIT_H - 0.1, KITCHEN_BODY)  # sides
    it.box(0, (back + zf - 0.01) / 2, W - 0.08, zf - 0.01 - back, 0.1, 0.04, KITCHEN_BODY)  # floor of the cabinet
    it.box(0, (back + zf - 0.01) / 2, W - 0.08, zf - 0.01 - back, UNIT_H - 0.04, 0.04, KITCHEN_BODY)  # its roof
    it.box(0, 0, W, D, UNIT_H, TOP, GRANITE)  # worktop
    # the lit inside, two wire shelves and drinks: seen through the glass and with the door open
    it.box(0, back + 0.003, W - 0.08, 0.006, 0.14, UNIT_H - 0.18, "#dfe5ea")  # inner back wall
    it.box(0, (back + zf) / 2, W - 0.1, 0.004, UNIT_H - 0.055, 0.012, "#f4f8ff", bind={"slot": "light", "kind": "glow"})  # light strip
    zc = (back + zf - 0.01) / 2
    for y in (0.38, 0.6):
        it.box(0, zc, W - 0.08, zf - 0.02 - back, y, 0.008, STEEL)  # shelves
    for k in range(5):
        x = -0.2 + 0.1 * k
        it.post(x, zc, 0.066, 0.14, 0.12, ["#2e7d32", "#8d6e63", "#1565c0", "#c62828", "#f9a825"][k])  # cans
        it.post(x, zc, 0.07, 0.388, 0.16, ["#795548", "#2e7d32", "#1565c0", "#795548", "#2e7d32"][k])  # bottles
        it.post(x, zc, 0.022, 0.548, 0.045, ["#d4a72c", BLACK, "#d4a72c", BLACK, "#d4a72c"][k])  # necks
    door = {"slot": "door", "kind": "open", "hinge": "left", "amount": 100}
    it.box(0, zf, W - 0.02, 0.012, 0.12, 0.74, "glass", bind=door)  # glass door
    for sx in (-1, 1):
        it.box(sx * (W / 2 - 0.035), zf + 0.002, 0.05, 0.022, 0.12, 0.74, STEEL, bind=door)  # door frame sides
    for y in (0.12, 0.83):
        it.box(0, zf + 0.002, W - 0.02, 0.022, y, 0.03, STEEL, bind=door)  # top and bottom rails
    it.box(W / 2 - 0.035, zf + 0.014, 0.015, 0.008, 0.5, 0.25, STEEL_DARK, bind=door)  # handle
    add("outdoor", it, GARDEN, ["outdoor kitchen", "outdoor fridge", "drinks fridge", "beer fridge", "glass door fridge", "under counter", "stainless", "module"],
        "outdoor_kitchen", "Fridge unit", electric=True,
        slots=[{"id": "door", "kind": "contact", "name": {"en": "Door"}}, {"id": "light", "kind": "glow", "name": {"en": "Inside light"}}])


# ------------------------------------------------------------------------------------------------- pool


def pool_ladder() -> None:
    it = L("pool_ladder_stainless", "Pool ladder, stainless steel", (0.55, 0.7, 0.92), "outdoor")
    W, D = it.W, it.D
    # two handrails over the coping: up from the deck anchors, over and down into the water (+z, the pool side)
    r_out, r_in = 0.3, 0.258
    cz, cy = -0.01, 0.92 - r_out
    for sx in (-1, 1):
        x = sx * 0.23
        it.poly("x", arc(cz, cy, r_out, r_in, 0, 180, 10), x, 0.042, STEEL, finish="metal")
        it.post(x, cz - (r_out + r_in) / 2, 0.042, 0.0, cy, STEEL, finish="metal")  # back leg to the deck anchor
        it.post(x, cz + (r_out + r_in) / 2, 0.042, 0.0, cy, STEEL, finish="metal")  # front leg into the water
        it.post(x, cz - (r_out + r_in) / 2, 0.09, 0.0, 0.012, STEEL_DARK)  # anchor cover
    for k, y in enumerate((0.012, 0.0)):
        it.box(0, cz + (r_out + r_in) / 2 - 0.035 - 0.07 * k, 0.46, 0.08, y, 0.02, "#e3e6e8")  # the top treads at the waterline
    add("outdoor", it, GARDEN, ["pool ladder", "swimming pool ladder", "steps", "handrail", "stainless steel", "swimming pool"], "pool_ladder", "Stainless steel")


def pool_robot() -> None:
    it = L("pool_robot_cleaner_caddy", "Pool robot cleaner on its caddy", (0.5, 0.7, 1.0), "outdoor")
    W, D = it.W, it.D
    # the caddy: a frame on two wheels with a handle, the power supply hung on it
    for sx in (-1, 1):
        it.cylx(sx * 0.225, -0.2, 0.04, 0.16, 0.08, "#2b2e32")  # wheels
        it.cylx(sx * 0.225, -0.2, 0.042, 0.07, 0.08, "#8e959c")
        it.poly("x", bar((0.22, 0.03), (-0.2, 0.08), 0.03), sx * 0.2, 0.025, "#8e959c")  # side rail to the axle
        it.poly("x", bar((-0.2, 0.08), (-0.26, 0.97), 0.028), sx * 0.2, 0.025, "#8e959c")  # handle upright
        it.box(sx * 0.2, 0.22, 0.03, 0.04, 0.0, 0.03, "#2b2e32")  # rubber foot
    it.cylx(0, -0.255, 0.43, 0.03, 0.955, "#2b2e32")  # grip
    it.box(0, 0.0, 0.42, 0.46, 0.085, 0.02, "#8e959c")  # deck the robot sits on
    it.box(0, -0.235, 0.2, 0.07, 0.55, 0.16, "#3a3f44")  # power supply
    it.box(0, -0.199, 0.06, 0.002, 0.66, 0.02, "#3dff8a")  # its power lamp (always on, not linked)
    for k in range(4):
        it.post(0, -0.235, 0.21 - 0.015 * (k % 2), 0.36 + 0.043 * k, 0.04, "#202326")  # the floating cable, coiled
    # the robot: tracks, brush rollers, body and lid, the carry handle on top
    y0 = 0.105
    for sx in (-1, 1):
        it.rbox(sx * 0.18, 0.03, 0.055, 0.42, y0, 0.13, "#2b2e32", r=0.45)  # tracks
        it.rbox(sx * 0.207, 0.03, 0.004, 0.34, y0 + 0.03, 0.07, "#4a4f55", r=0.45)
    for sz in (-1, 1):
        it.cylx(0, 0.03 + sz * 0.16, 0.3, 0.09, y0 + 0.05, "#e6e8ea")  # brush rollers
        for k in range(4):
            it.cylx(-0.11 + 0.073 * k, 0.03 + sz * 0.16, 0.012, 0.096, y0 + 0.05, "#6a8fa0")
    it.rbox(0, 0.02, 0.31, 0.36, y0 + 0.06, 0.17, "#f2f3f4", r=0.4)  # body
    it.rbox(0, 0.0, 0.26, 0.24, y0 + 0.19, 0.05, "#2aa7b8", r=0.5)  # lid over the filter basket
    it.box(0, 0.2, 0.2, 0.01, y0 + 0.1, 0.06, "#2b2e32")  # front intake
    it.poly("x", arc(0.0, y0 + 0.2, 0.09, 0.07, 20, 160, 6), 0.0, 0.03, "#2b2e32")  # carry handle
    it.p("sphere", 0.08, -0.07, 0.03, 0.02, y0 + 0.232, 0.02, "#3dff8a", bind={"slot": "status", "kind": "blink"})  # status light
    add("outdoor", it, GARDEN, ["pool robot", "pool cleaner", "robotic pool cleaner", "robot", "swimming pool", "cleaner", "caddy", "vacuum"],
        "pool_robot", "Robot cleaner on caddy", electric=True,
        slots=[{"id": "status", "kind": "status", "name": {"en": "Cleaner"}, "domains": ["vacuum", "switch", "binary_sensor", "sensor", "input_boolean"]}])


def build() -> None:
    pergola_timber()
    pergola_aluminium()
    pergola_louvred()
    gazebo_popup()
    gazebo_hardtop()
    sail("triangle")
    sail("square")
    heater_standing()
    heater_wall()
    kitchen_fridge()
    pool_ladder()
    pool_robot()


def main() -> None:
    build()
    if BAD:
        raise SystemExit("\n".join(BAD))
    folder = BUNDLED / PACK
    # only our own item files (by id) in the pack's section folders: the rest of the pack is left alone
    seen: set[str] = set()
    for sub, it in ITEMS:
        if it.id in seen:
            raise SystemExit(f"duplicate {it.id}")
        seen.add(it.id)
        if len(it.parts) > 60:
            raise SystemExit(f"{it.id}: {len(it.parts)} parts")
        (folder / sub).mkdir(parents=True, exist_ok=True)
        (folder / sub / f"{it.id}.json").write_bytes(dump_item(it.data()).encode("utf-8"))
    print(f"{PACK}: {len(ITEMS)} outdoor living and pool items")


if __name__ == "__main__":
    main()
