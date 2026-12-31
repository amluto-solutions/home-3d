"""Garden tools and maintenance models for amluto.garden-tools: lawn and hedge care, hand tools, composting and tidying.

Our own designs from simple shapes, true UK sizes. `tool_items()` returns them; gen_garden_packs.py writes the pack.
Also holds `T`, the item class that gen_garden_wildlife.py shares: parts are written in metres anywhere, the item's
box is then drawn tightly round them.
"""

from __future__ import annotations

import math

from gen_garden26 import G, band, bezier
from gen_outdoor_living import arc
from pack_builder import Item, _clamp, _f, let_recolour

GREEN = "#3f7d45"
GREEN_DARK = "#2c5a34"
RED = "#b8402f"
ORANGE = "#d9772b"
STEEL = "#b3b8bd"
STEEL_DARK = "#767d84"
BLACK = "#1f2124"
RUBBER = "#2c2f33"
CHARCOAL = "#3d4246"
ASH = "#c39a63"
OAK = "#a87a48"
PINE = "#b98f5e"
PINE_DARK = "#8f6a42"
BARK = "#6a5140"
CUT = "#d3ab74"
SOIL = "#4a3626"
TURF = "#5c8f3e"
LEAF = "#5d9440"
CREAM = "#e9e2d2"
LED = "#7dff9a"
BRASS = "#c09a48"
TAU = 2 * math.pi

Vec = tuple[float, float, float]


class T(G):
    """An item whose box is fitted to its parts: across and in depth round their middle, from the ground (or wall) up."""

    fit = True

    def __init__(self, item_id: str, name: str, group: str = "outdoor") -> None:
        super().__init__(item_id, name, (0.01, 0.01, 0.01), group)
        self.plan: list[tuple] = []
        self.done = False

    def p(self, shape, cx, cz, w, d, y, h, color, **kw):  # type: ignore[override]
        Item.p(self, shape, cx, cz, w, d, y, h, color, **kw)

    # ------------------------------------------------------------------ shapes
    def rod(self, a: Vec, b: Vec, t: float, color: str, wide: float | None = None, **kw) -> None:
        """A straight bar between any two points (x, y, z): `t` thick, `wide` across (default as thick)."""
        (x0, y0, z0), (x1, y1, z1) = (a, b)
        dx, dz = x1 - x0, z1 - z0
        run = math.hypot(dx, dz)
        w = wide or t
        if run < 1e-4:
            self.p("cyl", x0, z0, t, t, min(y0, y1), abs(y1 - y0), color, **kw)
            return
        n = math.hypot(run, y1 - y0)
        ox, oy = -(y1 - y0) / n * t / 2, run / n * t / 2
        pts = [(-run / 2 + ox, y0 + oy), (run / 2 + ox, y1 + oy), (run / 2 - ox, y1 - oy), (-run / 2 - ox, y0 - oy)]
        pts = [(u, max(v, 0.0)) for u, v in pts]  # a leg is cut flat where it meets the ground
        us, vs = [q[0] for q in pts], [q[1] for q in pts]
        su, sv = max(us) - min(us), max(vs) - min(vs)
        mv = (max(vs) + min(vs)) / 2
        fr = [[round(u / su, 4), round((v - mv) / sv, 4)] for u, v in pts]
        # the longer way decides along which side of the box it is drawn: a part cannot be longer than its box
        across = abs(dx) >= abs(dz)
        turn = round(math.degrees(math.atan2(dz, dx) if across else math.atan2(-dx, dz)), 2)
        if turn:
            kw["rot"] = turn
        size = (su, w) if across else (w, su)
        self.p("poly", (x0 + x1) / 2, (z0 + z1) / 2, *size, min(vs), sv, color, axis="z" if across else "x", pts=fr, **kw)

    def ring(self, axis: str, a: float, c: float, r_out: float, r_in: float, at: float, thick: float, color: str, steps: int = 7, **kw) -> None:
        """A flat ring in two halves; `a`, `c` its middle and `at` its place along `axis` (as `poly`)."""
        for start in (0, 180):
            self.poly(axis, arc(a, c, r_out, r_in, start, start + 180, steps), at, thick, color, **kw)

    def pan(self, cx, cz, y, h, w0, d0, w1, d1, color, t=0.012, shift=0.0, **kw) -> None:
        """A hollow tray with sloped sides: floor w0 x d0, mouth w1 x d1 (moved `shift` in depth)."""
        self.box(cx, cz, w0, d0, y, t, color, **kw)
        for s in (-1, 1):
            self.loft(cx + s * (w0 - t) / 2, cz, t, d0, y, h, color, tx=cx + s * (w1 - t) / 2, tz=cz + shift, tw=t, td=d1, **kw)
            self.loft(cx, cz + s * (d0 - t) / 2, w0 - 2 * t, t, y, h, color, tx=cx, tz=cz + shift + s * (d1 - t) / 2, tw=w1 - 2 * t, td=t, **kw)

    def wheel(self, x, z, dia, wide, hub=STEEL, share=0.55, tyre=RUBBER, y=None) -> None:
        """A wheel that rolls in depth: tyre, rim and cap."""
        c = dia / 2 if y is None else y
        self.cylx(x, z, wide, dia, c, tyre)
        self.cylx(x, z, wide + 0.008, dia * share, c, hub)
        self.cylx(x, z, wide + 0.022, dia * 0.16, c, BLACK)

    # ------------------------------------------------------------------ the plan symbol, in metres
    def s_rect(self, x, z, w, d, fill=False) -> None:
        self.plan.append(("rect", x, z, w, d, fill))

    def s_circle(self, x, z, r) -> None:
        self.plan.append(("circle", x, z, r))

    def s_line(self, x1, z1, x2, z2) -> None:
        self.plan.append(("line", x1, z1, x2, z2))

    # ------------------------------------------------------------------ the fitted box
    def _refit(self) -> None:
        if self.done:
            return
        self.done = True
        xs, zs = [], []
        for part, shape, cx, cz, w, d, _y, _h, tx, tz, tw, td in self._raw:
            rects = [(cx, cz, w, d)]
            if shape == "cyl" and part.get("axis", "y") == "y":
                rects = [(cx, cz, min(w, d), min(w, d))]
            if shape == "loft":
                rects.append((cx if tx is None else tx, cz if tz is None else tz, w if tw is None else tw, d if td is None else td))
            a = math.radians(part.get("rot", 0))
            for rx, rz, rw, rd in rects:
                for sx in (-0.5, 0.5):
                    for sz in (-0.5, 0.5):
                        ux, uz = rx + sx * rw - cx, rz + sz * rd - cz
                        xs.append(cx + ux * math.cos(a) - uz * math.sin(a))
                        zs.append(cz + ux * math.sin(a) + uz * math.cos(a))
        low = min(r[6] for r in self._raw)
        if self.meta.get("mount") != "wall" and abs(low) > 0.004:
            raise SystemExit(f"{self.id}: lowest part at {low:.3f}")
        if self.meta.get("mount") == "wall":
            self.meta["wall_y"] = round(self.meta.get("wall_y", 1) + low, 3)
        mx, mz = (min(xs) + max(xs)) / 2, (min(zs) + max(zs)) / 2
        W = self.W = round(max(xs) - min(xs), 3)
        D = self.D = round(max(zs) - min(zs), 3)
        H = self.H = round(max(r[6] + r[7] for r in self._raw) - low, 3)
        for part, shape, cx, cz, w, d, y, h, tx, tz, tw, td in self._raw:
            if w > W + 0.002 or d > D + 0.002:
                raise SystemExit(f"{self.id}: a turned {shape} of {w:.3f} x {d:.3f} is longer than the box {W} x {D}")
            part.update(x=_f((cx - mx) / W), z=_f((cz - mz) / D), w=_f(_clamp(w / W, 0.001, 1)), d=_f(_clamp(d / D, 0.001, 1)),
                        y=_f(_clamp((y - low) / H, 0, 1)), h=_f(_clamp(h / H, 0.001, 1)))
            if shape == "loft":
                part.update(tx=_f(((cx if tx is None else tx) - mx) / W), tz=_f(((cz if tz is None else tz) - mz) / D),
                            tw=_f(_clamp((w if tw is None else tw) / W, 0.001, 1)), td=_f(_clamp((d if td is None else td) / D, 0.001, 1)))

        def cut(v: float) -> float:
            return _f(_clamp(v, -0.5, 0.5))

        for s in self.plan:
            if s[0] == "rect":
                self.symbol.append({"shape": "rect", "x": cut((s[1] - mx) / W), "z": cut((s[2] - mz) / D), "w": _f(min(1, s[3] / W)), "d": _f(min(1, s[4] / D)), "fill": s[5]})
            elif s[0] == "circle":
                self.symbol.append({"shape": "circle", "x": cut((s[1] - mx) / W), "z": cut((s[2] - mz) / D), "r": _f(min(0.5, s[3] / min(W, D)))})
            else:
                self.symbol.append({"shape": "line", "x1": cut((s[1] - mx) / W), "z1": cut((s[2] - mz) / D), "x2": cut((s[3] - mx) / W), "z2": cut((s[4] - mz) / D)})


def finish(it: T, tags: list[str], rows: dict[str, tuple[str, str]], room: tuple[str, ...] = ("garden", "shed"), **meta) -> T:
    """The library fields and the colours an owner can change: {role: (colour, row name)}."""
    assert 3 <= len(tags) <= 6, it.id
    it.meta = {"room": list(room), "tags": tags, **meta}
    let_recolour(it, {role: {c} for role, (c, _) in rows.items()}, {role: word for role, (_, word) in rows.items()})
    if not it.plan:
        it.rect_symbol(False)
    return it


# --------------------------------------------------------------------------------------------- lawn and hedge care


def robot_garage() -> T:
    it = T("robot_mower_garage", "Robot mower garage with a hinged roof")
    w, d = 0.76, 0.82
    it.box(0, 0, w + 0.04, d + 0.04, 0, 0.025, CHARCOAL)
    for sx in (-1, 1):
        x = sx * (w / 2 - 0.02)
        for z, h in ((-d / 2 + 0.025, 0.43), (d / 2 - 0.025, 0.36)):
            it.box(x, z, 0.045, 0.045, 0.025, h - 0.025, CHARCOAL)
        for k in range(5):
            it.box(x, 0, 0.022, d - 0.09, 0.045 + 0.063 * k, 0.05, PINE)
        it.rod((x, 0.372, d / 2 - 0.0), (x, 0.442, -d / 2 + 0.0), 0.024, CHARCOAL, wide=0.05)
    for k in range(6):
        it.box(0, -d / 2 + 0.02, w - 0.085, 0.022, 0.045 + 0.063 * k, 0.05, PINE)
    it.box(0, d / 2 - 0.025, w - 0.085, 0.03, 0.30, 0.055, CHARCOAL)  # lintel over the open front
    # the roof, lifted on its hinge along the back edge
    a = math.radians(48)
    hz, hy = -d / 2 - 0.005, 0.468
    fz, fy = hz + 0.9 * math.cos(a), hy + 0.9 * math.sin(a)
    it.cylx(0, hz, w, 0.028, hy - 0.006, STEEL_DARK)
    it.rod((0, hy, hz), (0, fy, fz), 0.03, GREEN, wide=w + 0.1)
    for k in range(5):  # standing seams on the roof sheet
        x = -0.36 + 0.18 * k
        it.rod((x, hy + 0.02, hz - 0.018), (x, fy + 0.02, fz - 0.018), 0.018, GREEN_DARK, wide=0.02)
    for sx in (-1, 1):
        it.rod((sx * 0.34, 0.39, 0.12), (sx * 0.34, hy + 0.55 * math.sin(a), hz + 0.55 * math.cos(a)), 0.016, STEEL)
    # the mower parked in its dock
    it.p("shell", 0, 0.03, 0.42, 0.58, 0.05, 0.19, "#e8e9e6", side=[[0, 0.1, 0.6], [0.3, 0, 1], [0.75, 0, 0.8], [1, 0.15, 0.4]], plan=[[0, 0.75], [0.35, 1], [0.8, 0.9], [1, 0.55]], round=0.4, taper=0.8)
    it.cyl(0, -0.02, 0.09, 0.09, 0.225, 0.025, RED)
    for sx in (-1, 1):
        it.wheel(sx * 0.215, -0.12, 0.2, 0.05, hub=GREEN, y=0.126)
    it.box(0, -0.33, 0.3, 0.05, 0.025, 0.2, BLACK)
    it.box(0, -0.303, 0.06, 0.006, 0.16, 0.02, LED)
    it.s_rect(0, 0, w + 0.04, d + 0.04)
    it.s_rect(0, 0.03, 0.4, 0.55, True)
    return finish(it, ["robotic lawn mower", "shelter", "carport", "charging dock", "automower house"], {"wood": (PINE, "wood"), "body": (GREEN, "top"), "metal": (CHARCOAL, "frame")}, ("garden",))


def reference_station() -> T:
    it = T("mower_reference_station", "Robot mower satellite reference station on a pole")
    it.lathe(0, 0, 0.3, 0.3, 0, 0.05, CHARCOAL, [[0, 0], [1, 0], [1, 0.35], [0.4, 1], [0, 1]])
    for a in (90, 210, 330):
        x, z = 0.115 * math.cos(math.radians(a)), 0.115 * math.sin(math.radians(a))
        it.cyl(x, z, 0.022, 0.022, 0.02, 0.022, STEEL)
        it.rod((x * 0.9, 0.03, z * 0.9), (0, 0.26, 0), 0.014, CHARCOAL)
    it.cyl(0, 0, 0.042, 0.042, 0.04, 1.32, STEEL)
    it.cyl(0, 0, 0.056, 0.056, 0.6, 0.05, BLACK)  # clamp of the two pole halves
    # the receiver: a wide dish-like antenna under a white dome
    it.lathe(0, 0, 0.1, 0.1, 1.33, 0.07, BLACK, [[0.42, 0], [0.6, 0.4], [1, 1], [0, 1]])
    it.lathe(0, 0, 0.25, 0.25, 1.4, 0.035, CHARCOAL, [[0.55, 0], [1, 0.5], [1, 1], [0, 1]])
    it.lathe(0, 0, 0.24, 0.24, 1.435, 0.085, "#f1f1ee", [[1, 0], [0.98, 0.25], [0.82, 0.62], [0.5, 0.9], [0, 1]])
    it.cyl(0, 0, 0.253, 0.253, 1.43, 0.008, GREEN)
    # the radio box with its stub aerial and light
    it.box(0, 0.026, 0.05, 0.02, 0.93, 0.1, BLACK)
    it.rbox(0, 0.06, 0.12, 0.055, 0.9, 0.17, "#f1f1ee", r=0.25)
    it.box(0, 0.0885, 0.07, 0.004, 1.02, 0.012, LED)
    it.box(0, 0.0885, 0.07, 0.004, 0.935, 0.045, CHARCOAL)
    it.cyl(0.045, 0.045, 0.013, 0.013, 1.06, 0.17, BLACK)
    # the lead: from the receiver to the box and down to the ground
    it.poly("x", band(bezier((0.03, 1.34), (0.11, 1.24), (0.055, 1.06), 6), 0.009), -0.035, 0.009, BLACK)
    it.poly("x", band(bezier((0.05, 0.91), (0.02, 0.8), (0.026, 0.3), 6), 0.009), -0.0, 0.009, BLACK)
    it.poly("x", band(bezier((0.026, 0.3), (0.03, 0.02), (0.2, 0.005), 7), 0.009), 0, 0.009, BLACK)
    it.s_circle(0, 0, 0.15)
    it.s_circle(0, 0, 0.06)
    return finish(it, ["rtk", "gps antenna", "gnss base station", "robotic lawn mower", "wire-free"], {"white": ("#f1f1ee", "case"), "metal": (STEEL, "frame")}, ("garden",), electric=True)


def reel_mower() -> T:
    it = T("cylinder_mower_manual", "Manual cylinder mower with an open spiral blade")
    ry, r, half = 0.13, 0.095, 0.19
    for sx in (-1, 1):
        it.wheel(sx * 0.245, 0, 0.25, 0.045, hub=GREEN, share=0.72)
        it.poly("x", [(-0.2, 0.03), (-0.19, 0.09), (-0.06, 0.2), (0.03, 0.235), (0.1, 0.2), (0.12, 0.12), (0.06, 0.05), (-0.05, 0.03)], sx * 0.205, 0.016, GREEN)
        it.cylx(sx * half * 0.98, 0, 0.012, 0.15, ry, STEEL_DARK)
    it.cylx(0, 0, 2 * half + 0.03, 0.028, ry, STEEL_DARK)
    n, seg, twist = 6, 3, math.radians(75)
    for b in range(n):  # the six blades wind round the shaft
        for s in range(seg):
            pts = []
            for q in (s / seg, (s + 1) / seg):
                a = TAU * b / n + twist * q
                pts.append((-half + 2 * half * q, ry + r * math.sin(a), r * math.cos(a)))
            it.rod(pts[0], pts[1], 0.017, STEEL)
    it.box(0, -0.065, 2 * half + 0.02, 0.05, 0.03, 0.012, STEEL_DARK)  # bed knife
    it.cylx(0, -0.18, 2 * half + 0.02, 0.055, 0.0275, ASH)  # wooden rear roller
    it.cylx(0, 0.085, 2 * half + 0.02, 0.018, 0.21, GREEN)  # tie bar
    for sx in (-1, 1):
        it.rod((sx * 0.19, 0.13, -0.09), (sx * 0.05, 0.52, -0.5), 0.022, GREEN)
    it.rod((0, 0.49, -0.47), (0, 0.98, -0.97), 0.03, ASH)
    it.cylx(0, -0.49, 0.13, 0.03, 0.51, STEEL_DARK)
    it.cylx(0, -0.97, 0.46, 0.028, 0.985, ASH)
    for sx in (-1, 1):
        it.cylx(sx * 0.18, -0.97, 0.11, 0.036, 0.985, BLACK)
    it.s_rect(0, 0, 0.52, 0.25, True)
    it.s_line(0, -0.12, 0, -0.97)
    it.s_line(-0.23, -0.97, 0.23, -0.97)
    return finish(it, ["push mower", "reel mower", "lawn", "grass cutter", "hand mower"], {"body": (GREEN, "main"), "wood": (ASH, "handles")})


def strimmer_wall() -> T:
    it = T("strimmer_on_hooks", "Cordless strimmer on wall hooks")
    y, z = 0.62, 0.13
    it.box(0.0, 0.011, 1.05, 0.022, y - 0.09, 0.09, OAK)  # hook rail
    for x in (-0.35, 0.3):
        it.box(x, 0.026, 0.05, 0.01, y - 0.085, 0.08, STEEL_DARK)
        it.box(x, 0.09, 0.022, 0.13, y - 0.034, 0.014, STEEL_DARK)
        it.box(x, 0.158, 0.022, 0.012, y - 0.034, 0.055, STEEL_DARK)
    it.cylx(-0.02, z, 1.16, 0.032, y, STEEL)  # shaft
    # motor, grip and battery at the back end
    it.rbox(-0.68, z, 0.24, 0.1, y - 0.055, 0.12, GREEN, r=0.35)
    it.rbox(-0.83, z, 0.12, 0.115, y - 0.075, 0.15, BLACK, r=0.2)
    it.box(-0.83, z + 0.059, 0.06, 0.004, y + 0.02, 0.014, LED)
    it.cylx(-0.5, z, 0.2, 0.046, y, BLACK)
    it.poly("z", [(-0.5, y - 0.02), (-0.45, y - 0.02), (-0.47, y - 0.075), (-0.5, y - 0.07)], z, 0.02, RED)
    # the loop handle halfway
    it.poly("z", arc(-0.12, y + 0.075, 0.105, 0.077, -65, 245, 11), z, 0.028, BLACK)
    it.box(-0.12, z, 0.06, 0.05, y - 0.022, 0.044, BLACK)
    # the bent neck, the head, its guard and lines
    it.poly("z", band(bezier((0.55, y), (0.74, y), (0.8, y - 0.17), 7), 0.032), z, 0.032, STEEL)
    it.lathe(0.81, z, 0.1, 0.1, y - 0.27, 0.12, GREEN, [[1, 0], [1, 0.4], [0.5, 1], [0, 1]])
    it.lathe(0.81, z, 0.12, 0.12, y - 0.33, 0.055, BLACK, [[0, 0], [0.7, 0], [1, 0.3], [1, 0.8], [0.8, 1], [0, 1]])
    it.poly("y", [(0.81 + 0.15 * math.cos(math.radians(a)), z + 0.128 * math.sin(math.radians(a))) for a in range(90, 271, 20)], y - 0.275, 0.012, GREEN)
    it.poly("z", arc(0.81, y - 0.29, 0.152, 0.14, 150, 180, 2), z, 0.1, GREEN)
    it.box(0.93, z, 0.14, 0.006, y - 0.312, 0.006, ORANGE)
    it.s_rect(0.0, 0.011, 1.05, 0.022, True)
    it.s_line(-0.88, z, 0.8, z)
    it.s_circle(0.81, z, 0.1)
    return finish(it, ["grass trimmer", "line trimmer", "weed whacker", "edge trimmer", "battery"], {"body": (GREEN, "main"), "wood": (OAK, "wood")}, ("garden", "shed", "garage"), mount="wall", wall_y=0.9)


def lawn_edger() -> T:
    it = T("lawn_edger_wheeled", "Wheeled lawn edger")
    for x in (-0.13, 0.05):
        it.wheel(x, 0, 0.2, 0.045, hub=GREEN, share=0.6)
    it.cylx(-0.04, 0, 0.22, 0.02, 0.1, STEEL_DARK)
    it.box(0.11, 0, 0.05, 0.03, 0.085, 0.06, GREEN)
    star = []
    for k in range(24):
        rr = 0.13 if k % 2 == 0 else 0.098
        star.append((rr * math.sin(TAU * k / 24), 0.13 + rr * math.cos(TAU * k / 24)))
    it.poly("x", star, 0.145, 0.008, STEEL)  # the toothed cutting disc
    it.cylx(0.145, 0, 0.026, 0.06, 0.13, GREEN)
    it.poly("x", arc(0, 0.13, 0.153, 0.141, 85, 190, 7), 0.145, 0.05, GREEN)  # its guard
    it.poly("x", [(-0.05, 0.215), (0.012, 0.215), (0.012, 0.29), (-0.05, 0.29)], 0.095, 0.012, GREEN)
    it.box(0.055, -0.02, 0.09, 0.04, 0.216, 0.018, GREEN)
    it.box(0.11, -0.02, 0.04, 0.03, 0.265, 0.018, GREEN)
    # the fork carries the handle
    for x in (-0.082, 0.002):
        it.box(x, -0.012, 0.012, 0.05, 0.08, 0.15, GREEN)
    it.box(-0.04, -0.012, 0.096, 0.052, 0.215, 0.022, GREEN)
    it.rod((-0.04, 0.22, -0.01), (-0.04, 1.02, -0.46), 0.032, ASH)
    it.rod((-0.04, 0.2, 0.0), (-0.04, 0.36, -0.09), 0.044, STEEL_DARK)
    it.cylx(-0.04, -0.465, 0.3, 0.03, 1.025, ASH)
    for s in (-1, 1):
        it.cylx(-0.04 + s * 0.11, -0.465, 0.09, 0.038, 1.025, BLACK)
    # the prop that keeps it upright
    it.rod((-0.04, 0.5, -0.185), (-0.04, 0.012, -0.42), 0.018, STEEL_DARK)
    it.cylx(-0.04, -0.42, 0.18, 0.02, 0.01, BLACK)
    it.s_rect(-0.02, 0, 0.32, 0.2, True)
    it.s_line(-0.04, 0, -0.04, -0.46)
    it.s_line(-0.19, -0.46, 0.11, -0.46)
    return finish(it, ["rotary edger", "edging tool", "border", "grass edge", "half moon"], {"body": (GREEN, "main"), "wood": (ASH, "handles")})


def scarifier() -> T:
    it = T("lawn_scarifier", "Powered lawn scarifier")
    for sx in (-1, 1):
        it.wheel(sx * 0.255, -0.19, 0.22, 0.05, hub=STEEL)
        it.wheel(sx * 0.255, 0.22, 0.16, 0.045, hub=STEEL)
        it.poly("x", [(-0.28, 0.1), (-0.26, 0.23), (0.05, 0.27), (0.25, 0.19), (0.29, 0.1), (0.2, 0.07), (-0.2, 0.07)], sx * 0.215, 0.02, ORANGE)
    # the open front: a shaft full of tines
    it.cylx(0, 0.15, 0.42, 0.035, 0.105, STEEL_DARK)
    for k in range(11):
        x = -0.175 + 0.035 * k
        off = 60 * (k % 2)
        pts = []
        for j in range(6):
            rr = 0.1 if j % 2 == 0 else 0.028
            a = math.radians(60 * j + off + 90)
            pts.append((0.15 + rr * math.cos(a), 0.105 + rr * math.sin(a)))
        it.poly("x", pts, x, 0.006, STEEL)
    it.p("shell", 0, -0.08, 0.41, 0.36, 0.13, 0.17, ORANGE, side=[[0, 0, 0.75], [0.4, 0, 1], [0.8, 0.1, 0.8], [1, 0.35, 0.5]], round=0.3, taper=0.85)
    it.rbox(0, -0.07, 0.22, 0.2, 0.27, 0.1, BLACK, r=0.3)
    for k in range(4):
        it.box(-0.06 + 0.04 * k, 0.0315, 0.016, 0.006, 0.29, 0.05, STEEL_DARK)
    it.cylx(0, 0.275, 0.42, 0.022, 0.13, ORANGE)
    # the catcher behind
    it.loft(0, -0.4, 0.38, 0.32, 0.08, 0.22, CHARCOAL, tx=0, tz=-0.43, tw=0.4, td=0.38)
    it.box(0, -0.43, 0.41, 0.39, 0.3, 0.025, BLACK)
    # the push handle
    for sx in (-1, 1):
        it.rod((sx * 0.232, 0.2, -0.16), (sx * 0.232, 0.98, -0.86), 0.024, STEEL)
        it.cylx(sx * 0.235, -0.44, 0.045, 0.045, 0.51, BLACK)
    it.cylx(0, -0.86, 0.49, 0.03, 0.98, BLACK)
    it.cylx(0, -0.80, 0.46, 0.014, 0.913, ORANGE)
    it.rbox(0.12, -0.80, 0.09, 0.09, 0.89, 0.06, BLACK, r=0.3)
    it.s_rect(0, 0, 0.5, 0.56, True)
    it.s_rect(0, -0.45, 0.41, 0.37)
    it.s_line(-0.24, -0.86, 0.24, -0.86)
    return finish(it, ["dethatcher", "lawn raker", "moss", "aerator", "verticutter"], {"body": (ORANGE, "main"), "metal": (STEEL, "metal")}, electric=True)


def spreader() -> T:
    it = T("lawn_spreader", "Push-along lawn spreader")
    for sx in (-1, 1):
        it.wheel(sx * 0.24, 0, 0.26, 0.05, hub=RED, share=0.6)
    it.cylx(0, 0, 0.46, 0.018, 0.13, STEEL)
    it.pan(0, 0, 0.24, 0.26, 0.14, 0.14, 0.46, 0.4, RED, t=0.01)
    it.box(0, 0, 0.375, 0.32, 0.43, 0.02, CREAM)  # the feed inside
    it.loft(0, 0, 0.3, 0.24, 0.45, 0.04, CREAM, tx=0.02, tz=0, tw=0.06, td=0.05)
    for s in (-1, 1):  # the rolled rim
        it.cylx(0, s * 0.2, 0.47, 0.018, 0.5, RED)
        it.cylz(s * 0.23, 0, 0.4, 0.018, 0.5, RED)
    it.cyl(0, 0, 0.06, 0.06, 0.12, 0.13, BLACK)
    it.cyl(0, 0.03, 0.24, 0.24, 0.175, 0.01, CREAM)  # the spinner that throws the seed
    for k in range(4):
        a = 45 + 90 * k
        it.p("box", 0.065 * math.cos(math.radians(a)), 0.03 + 0.065 * math.sin(math.radians(a)), 0.1, 0.006, 0.185, 0.018, STEEL_DARK, rot=a)
    for sx in (-1, 1):
        it.rod((sx * 0.1, 0.13, 0.0), (sx * 0.1, 0.27, 0.05), 0.016, STEEL)
        it.rod((sx * 0.1, 0.13, 0.0), (sx * 0.17, 0.95, -0.72), 0.02, STEEL)
        it.rod((sx * 0.112, 0.28, -0.13), (sx * 0.112, 0.012, -0.26), 0.018, STEEL)
        it.cylx(sx * 0.145, -0.72, 0.13, 0.036, 0.955, BLACK)
    it.cylx(0, -0.72, 0.41, 0.022, 0.955, STEEL)
    it.cylx(0, -0.26, 0.25, 0.02, 0.01, BLACK)
    it.box(0, -0.45, 0.27, 0.02, 0.63, 0.025, STEEL)
    it.rod((0, 0.65, -0.44), (0, 0.79, -0.5), 0.014, RED)  # the feed lever
    it.sphere(0, -0.505, 0.035, 0.035, 0.785, 0.035, BLACK)
    it.s_rect(0, 0, 0.47, 0.41)
    it.s_circle(0, 0, 0.1)
    it.s_line(-0.21, -0.72, 0.21, -0.72)
    return finish(it, ["fertiliser", "grass seed", "broadcast spreader", "feed", "salt spreader"], {"body": (RED, "main"), "metal": (STEEL, "frame")})


def spike_roller() -> T:
    it = T("lawn_aerator_roller", "Spike aerator roller")
    r, half, sp = 0.13, 0.25, 0.045
    cy = r + sp
    it.cylx(0, 0, 2 * half, 2 * r, cy, GREEN)
    for sx in (-1, 1):
        it.cylx(sx * half, 0, 0.012, 2 * r - 0.05, cy, GREEN_DARK)
        it.cylx(sx * (half + 0.015), 0, 0.05, 0.05, cy, STEEL)
    for row in range(8):
        a = math.radians(90 + 45 * row)
        n = 5 if row % 2 == 0 else 4
        for k in range(n):
            x = -0.2 + 0.4 * k / 4 + (0.05 if row % 2 else 0)
            c, s = math.cos(a), math.sin(a)
            it.rod((x, cy + (r - 0.012) * s, (r - 0.012) * c), (x, cy + (r + sp) * s, (r + sp) * c), 0.013, STEEL)
    for sx in (-1, 1):  # the yoke
        it.rod((sx * (half + 0.03), cy, 0.0), (sx * (half + 0.03), 0.42, -0.24), 0.022, BLACK)
    it.cylx(0, -0.24, 2 * half + 0.08, 0.024, 0.42, BLACK)
    it.rod((0, 0.41, -0.235), (0, 1.02, -0.85), 0.03, BLACK)
    it.cylx(0, -0.85, 0.34, 0.03, 1.02, BLACK)
    for s in (-1, 1):
        it.cylx(s * 0.12, -0.85, 0.11, 0.038, 1.02, GREEN)
        it.rod((s * 0.12, 0.42, -0.24), (s * 0.16, 0.01, -0.5), 0.018, BLACK)  # prop legs
    it.s_rect(0, 0, 2 * half, 2 * r, True)
    it.s_line(0, -0.24, 0, -0.85)
    it.s_line(-0.17, -0.85, 0.17, -0.85)
    return finish(it, ["lawn aerator", "spiked drum", "grass", "drainage", "rolling"], {"body": (GREEN, "main"), "metal": (STEEL, "metal")})


def pole_trimmer() -> T:
    it = T("hedge_trimmer_long_reach", "Long-reach hedge trimmer")
    y = 0.42
    for x in (-0.55, 0.45):  # two timber trestles carry it
        for s in (-1, 1):
            it.rod((x, 0.02, s * 0.17), (x, y + 0.07, -s * 0.05), 0.03, PINE, wide=0.034 if s > 0 else 0.03)
            it.box(x, s * 0.17, 0.05, 0.07, 0, 0.022, PINE)
        it.box(x, 0, 0.028, 0.25, 0.1, 0.03, PINE)
    it.box(-0.05, 0, 0.99, 0.02, 0.105, 0.022, PINE)
    it.cylx(-0.1, 0, 1.55, 0.032, y, STEEL)
    it.cylx(-0.02, 0, 0.09, 0.046, y, BLACK)  # telescope collar
    it.cylx(-0.32, 0, 0.26, 0.044, y, BLACK)  # foam grip
    it.rbox(-0.92, 0, 0.26, 0.09, y - 0.05, 0.11, ORANGE, r=0.35)
    it.rbox(-1.08, 0, 0.12, 0.105, y - 0.07, 0.15, BLACK, r=0.2)
    it.poly("z", arc(-0.86, y - 0.05, 0.075, 0.052, 180, 360, 7), 0, 0.028, BLACK)
    # the swivel head and its toothed blade, raised at an angle
    it.cylz(0.7, 0, 0.075, 0.09, y, BLACK)
    a = math.radians(28)

    def at(u: float, v: float) -> tuple[float, float]:
        return (0.7 + u * math.cos(a) - v * math.sin(a), y + u * math.sin(a) + v * math.cos(a))

    it.poly("z", [at(0.02, -0.045), at(0.2, -0.05), at(0.22, 0), at(0.2, 0.05), at(0.02, 0.045)], 0, 0.07, ORANGE)
    for shift, zz, colour in ((0.0, 0.006, STEEL), (0.035, -0.006, STEEL_DARK)):
        up, down = [], []
        for k in range(5):
            u = 0.2 + shift + 0.085 * k
            up += [at(u, 0.018), at(u + 0.03, 0.048)]
            down += [at(u, -0.018), at(u + 0.03, -0.048)]
        it.poly("z", up + [at(0.66 + shift, 0.0)] + down[::-1], zz, 0.008, colour)
    it.s_line(-1.1, 0, 0.7, 0)
    it.s_rect(-0.55, 0, 0.05, 0.4)
    it.s_rect(0.45, 0, 0.05, 0.4)
    it.s_rect(0.95, 0, 0.5, 0.09, True)
    return finish(it, ["pole trimmer", "hedge cutter", "telescopic", "extending", "cordless"], {"body": (ORANGE, "main"), "wood": (PINE, "wood")})


def backpack_blower() -> T:
    it = T("backpack_leaf_blower", "Backpack leaf blower")
    # the carrying frame
    it.poly("x", band([(-0.05, 0.012), (-0.13, 0.02), (-0.145, 0.06), (-0.14, 0.5)], 0.022), -0.14, 0.022, BLACK)
    it.poly("x", band([(-0.05, 0.012), (-0.13, 0.02), (-0.145, 0.06), (-0.14, 0.5)], 0.022), 0.14, 0.022, BLACK)
    for y, z in ((0.013, 0.13), (0.013, -0.09), (0.49, -0.14)):
        it.cylx(0, z, 0.3, 0.022, y, BLACK)
    for sx in (-1, 1):
        it.cylz(sx * 0.14, 0.03, 0.22, 0.022, 0.013, BLACK)
    it.rbox(0, -0.115, 0.27, 0.05, 0.1, 0.4, CHARCOAL, r=0.4)  # back pad
    for sx in (-1, 1):  # shoulder straps
        it.poly("x", band(bezier((-0.13, 0.49), (-0.38, 0.5), (-0.14, 0.1), 9), 0.016), sx * 0.09, 0.055, RUBBER)
    # the fan housing, engine and tank
    it.cylz(0, -0.02, 0.15, 0.32, 0.22, ORANGE)
    it.cylz(0, 0.06, 0.03, 0.27, 0.22, BLACK)
    for k in range(4):
        it.p("poly", 0, 0.078, 0.24, 0.01, 0.1, 0.24, STEEL_DARK, axis="z", pts=[[round(0.5 * math.cos(a), 4), round(0.5 * math.sin(a), 4)] for a in (math.radians(45 * k + e) for e in (-3, 3, 177, 183))])
    it.cylz(0, 0.082, 0.02, 0.09, 0.22, ORANGE)
    it.rbox(0, 0.0, 0.25, 0.17, 0.36, 0.15, ORANGE, r=0.3)
    it.rbox(-0.05, 0.02, 0.12, 0.13, 0.5, 0.055, BLACK, r=0.3)
    it.rbox(0, 0.05, 0.26, 0.13, 0.028, 0.08, CREAM, r=0.35)  # fuel tank
    it.cylz(0.085, 0.12, 0.03, 0.045, 0.07, BLACK)
    # the hose and the blowing tube, laid forward to the ground
    it.cylx(0.2, -0.02, 0.12, 0.1, 0.13, BLACK)
    for k, (z, yy, dia) in enumerate(((0.0, 0.13, 0.105), (0.05, 0.125, 0.112), (0.1, 0.118, 0.105), (0.15, 0.11, 0.112))):
        it.cylz(0.27, z, 0.052, dia, yy, RUBBER if k % 2 else BLACK)
    it.rod((0.27, 0.105, 0.16), (0.27, 0.045, 0.78), 0.076, ORANGE)
    it.rod((0.27, 0.048, 0.76), (0.27, 0.0375, 0.9), 0.07, BLACK, wide=0.1)
    it.rod((0.27, 0.13, 0.27), (0.27, 0.23, 0.29), 0.03, BLACK)  # grip with trigger
    it.s_rect(0, 0, 0.32, 0.3, True)
    it.s_rect(0.27, 0.45, 0.08, 0.9)
    return finish(it, ["leaf vacuum", "blower", "petrol", "autumn leaves", "knapsack"], {"body": (ORANGE, "main")})


# --------------------------------------------------------------------------------------------- hand tools and transport


def wheelbarrow() -> T:
    it = T("wheelbarrow_builders", "Builder's wheelbarrow with a single wheel")
    it.wheel(0, 0.62, 0.38, 0.09, hub=STEEL, share=0.5)
    it.pan(0, 0.05, 0.3, 0.27, 0.36, 0.5, 0.64, 0.95, GREEN, t=0.012, shift=0.06)
    for sx in (-1, 1):  # rolled rim of the tray
        it.cylz(sx * 0.32, 0.11, 0.97, 0.022, 0.57, GREEN)
    for z in (-0.365, 0.585):
        it.cylx(0, z, 0.65, 0.022, 0.57, GREEN)
    for sx in (-1, 1):
        it.rod((sx * 0.085, 0.19, 0.64), (sx * 0.15, 0.272, 0.22), 0.032, STEEL_DARK)
        it.rod((sx * 0.15, 0.272, 0.24), (sx * 0.25, 0.4, -0.52), 0.032, STEEL_DARK)
        it.rod((sx * 0.248, 0.397, -0.5), (sx * 0.27, 0.52, -0.82), 0.032, STEEL_DARK)
        it.rod((sx * 0.259, 0.46, -0.665), (sx * 0.271, 0.525, -0.835), 0.042, BLACK)
        it.rod((sx * 0.19, 0.32, -0.1), (sx * 0.23, 0.02, -0.28), 0.026, STEEL_DARK)  # legs
        it.rod((sx * 0.232, 0.365, -0.36), (sx * 0.23, 0.02, -0.28), 0.026, STEEL_DARK)
        it.box(sx * 0.23, -0.28, 0.05, 0.1, 0, 0.022, STEEL_DARK)
        it.rod((sx * 0.085, 0.2, 0.63), (sx * 0.13, 0.36, 0.38), 0.018, STEEL_DARK)
        it.cylx(sx * 0.07, 0.62, 0.05, 0.03, 0.19, STEEL_DARK)
    it.cylx(0, -0.28, 0.48, 0.02, 0.13, STEEL_DARK)
    it.s_rect(0, 0.11, 0.65, 0.95)
    it.s_rect(0, 0.62, 0.09, 0.38, True)
    for sx in (-1, 1):
        it.s_line(sx * 0.24, -0.36, sx * 0.27, -0.83)
    return finish(it, ["barrow", "building site", "soil", "mortar", "pneumatic tyre"], {"body": (GREEN, "main"), "metal": (STEEL_DARK, "frame")}, ("garden", "shed", "garage"))


def tipping_cart() -> T:
    it = T("garden_cart_tipping", "Four-wheel tipping garden cart")
    for sx in (-1, 1):
        for z in (-0.32, 0.32):
            it.wheel(sx * 0.29, z, 0.26, 0.08, hub=ORANGE, share=0.45)
        it.box(sx * 0.13, 0.0, 0.03, 0.8, 0.17, 0.03, STEEL_DARK)
    for z in (-0.32, 0.32):
        it.cylx(0, z, 0.56, 0.024, 0.13, STEEL_DARK)
        it.box(0, z, 0.3, 0.05, 0.142, 0.03, STEEL_DARK)
    # the tub, tipped forward about the front of the chassis
    a = math.radians(-24)
    oz, oy = 0.36, 0.215

    def at(u: float, v: float) -> tuple[float, float]:
        return (oz + u * math.cos(a) - v * math.sin(a), oy + u * math.sin(a) + v * math.cos(a))

    def bow(p, q, wide, x=0.0, t=0.014, c=CHARCOAL):
        it.rod((x, p[1], p[0]), (x, q[1], q[0]), t, c, wide=wide)

    floor0, floor1, back, lip = at(-0.72, 0), at(0.02, 0), at(-0.82, 0.3), at(0.2, 0.22)
    bow(floor0, floor1, 0.44)
    bow(floor0, back, 0.44)
    bow(floor1, lip, 0.44)
    for sx in (-1, 1):
        it.poly("x", [floor0, floor1, lip, at(-0.3, 0.3), back], sx * 0.226, 0.014, CHARCOAL)
        bow(back, at(-0.3, 0.3), 0.034, x=sx * 0.231, t=0.024, c=BLACK)
        bow(at(-0.3, 0.3), lip, 0.034, x=sx * 0.231, t=0.024, c=BLACK)
        bow(at(-0.5, -0.02), at(0.0, -0.02), 0.03, x=sx * 0.13, t=0.028, c=STEEL_DARK)
    it.cylx(0, back[0], 0.49, 0.026, back[1], BLACK)
    it.cylx(0, lip[0], 0.49, 0.026, lip[1], BLACK)
    it.poly("x", [at(-0.55, 0.005), at(0.02, 0.005), at(0.14, 0.15), at(-0.1, 0.16), at(-0.38, 0.09)], 0, 0.43, SOIL)  # a load of soil
    for x, u, v, w in ((-0.1, -0.12, 0.1, 0.2), (0.11, -0.02, 0.1, 0.17), (0.08, -0.27, 0.07, 0.22), (-0.12, -0.33, 0.05, 0.16)):
        z, y = at(u, v)
        it.sphere(x, z, w, w, y, 0.11, "#5b4331")
    it.rod((0.0, 0.2, -0.1), (0.0, at(-0.4, 0)[1] - 0.01, at(-0.4, 0)[0]), 0.018, STEEL)
    # the pull handle at the back
    it.rod((0, 0.15, -0.36), (0, 0.72, -0.72), 0.026, STEEL_DARK)
    it.box(0, -0.37, 0.12, 0.06, 0.142, 0.03, STEEL_DARK)
    it.ring("z", 0, 0.775, 0.07, 0.045, -0.735, 0.026, BLACK, steps=6)
    it.s_rect(0, 0.0, 0.47, 0.95)
    for sx in (-1, 1):
        for z in (-0.32, 0.32):
            it.s_rect(sx * 0.29, z, 0.08, 0.26, True)
    it.s_line(0, -0.36, 0, -0.74)
    return finish(it, ["dump cart", "trolley", "tip truck", "wagon", "trailer"], {"body": (CHARCOAL, "main"), "accent": (ORANGE, "wheels"), "metal": (STEEL_DARK, "frame")})


def spade_blade(it: T, x: float, z: float, y: float) -> None:
    it.loft(x, z, 0.15, 0.007, y, 0.26, STEEL, tx=x, tz=z, tw=0.175, td=0.012)
    it.box(x, z, 0.18, 0.026, y + 0.258, 0.012, STEEL_DARK)


def tool_rack() -> T:
    it = T("tool_rack_spade_fork_rake", "Wall rack with spade, fork and rake")
    top = 1.08
    it.box(0, 0.011, 0.86, 0.022, top - 0.055, 0.11, OAK)
    it.box(0, 0.011, 0.86, 0.022, 0.42, 0.07, OAK)
    z = 0.075
    xs = (-0.28, 0.0, 0.29)
    for x in xs:
        for s in (-1, 1):
            it.cylz(x + s * 0.03, 0.065, 0.09, 0.018, top - 0.02, STEEL_DARK)
            it.cylz(x + s * 0.03, 0.065, 0.09, 0.014, 0.455, STEEL_DARK)
    # spade and fork: D grips up, heads down
    for x in xs[:2]:
        it.cyl(x, z, 0.032, 0.032, 0.3, 0.76, ASH)
        it.cyl(x, z, 0.04, 0.04, 0.27, 0.16, STEEL_DARK)
        for s in (-1, 1):
            it.rod((x, 1.05, z), (x + s * 0.052, 1.13, z), 0.02, ASH)
            it.cyl(x + s * 0.052, z, 0.02, 0.02, 1.125, 0.045, ASH)
        it.cylx(x, z, 0.13, 0.027, 1.178, BLACK)
    spade_blade(it, xs[0], z, 0.0)
    it.box(xs[1], z, 0.175, 0.024, 0.255, 0.024, STEEL)
    for k in range(4):
        it.loft(xs[1] - 0.076 + 0.0507 * k, z, 0.006, 0.006, 0.0, 0.26, STEEL, tx=xs[1] - 0.076 + 0.0507 * k, tz=z, tw=0.013, td=0.013)
    # the rake: head up
    x = xs[2]
    it.cyl(x, z, 0.03, 0.03, 0.0, 1.27, ASH)
    it.cyl(x, z, 0.036, 0.036, 1.2, 0.09, GREEN)
    it.box(x, z, 0.36, 0.022, 1.285, 0.028, GREEN)
    for k in range(9):
        it.loft(x - 0.168 + 0.042 * k, z + 0.045, 0.008, 0.075, 1.292, 0.012, STEEL)
    it.s_rect(0, 0.011, 0.86, 0.022, True)
    for x in xs:
        it.s_circle(x, z, 0.03)
    it.s_rect(xs[2], z + 0.03, 0.36, 0.1)
    return finish(it, ["tool holder", "digging fork", "shovel", "hanging tools", "storage"], {"wood": (OAK, "wood"), "accent": (GREEN, "second")}, ("garden", "shed", "garage"), mount="wall", wall_y=0.45)


def kneeler() -> T:
    it = T("garden_kneeler", "Garden kneeler with folding handles")
    it.rbox(0, 0, 0.54, 0.26, 0.11, 0.055, GREEN, r=0.45)
    it.box(0, 0, 0.52, 0.24, 0.095, 0.018, BLACK)
    for sx in (-1, 1):
        x = sx * 0.285
        for s in (-1, 1):
            it.box(x, s * 0.115, 0.026, 0.026, 0.0, 0.5, STEEL)
            it.box(x, s * 0.115, 0.034, 0.034, 0, 0.02, BLACK)
        it.box(x, 0, 0.026, 0.25, 0.5, 0.026, STEEL)
        it.rbox(x, 0, 0.042, 0.19, 0.493, 0.04, BLACK, r=0.45)
        it.box(x, 0, 0.022, 0.21, 0.1, 0.022, STEEL)
        it.box(x, 0, 0.018, 0.21, 0.3, 0.018, STEEL)
        for s in (-1, 1):
            it.cylx(sx * 0.292, s * 0.115, 0.05, 0.046, 0.11, ORANGE)  # the folding hinge
    # a pouch of hand tools on the right side
    it.rbox(0.321, 0, 0.05, 0.2, 0.14, 0.17, GREEN_DARK, r=0.2)
    it.box(0.347, 0, 0.004, 0.18, 0.16, 0.07, GREEN)
    it.cyl(0.322, -0.05, 0.026, 0.026, 0.28, 0.12, ASH)
    it.cyl(0.322, 0.04, 0.026, 0.026, 0.28, 0.1, RED)
    it.s_rect(0, 0, 0.54, 0.26, True)
    for sx in (-1, 1):
        it.s_line(sx * 0.285, -0.125, sx * 0.285, 0.125)
    return finish(it, ["kneeling pad", "garden seat", "weeding stool", "knee cushion", "foldable"], {"cushion": (GREEN, "cushion"), "metal": (STEEL, "frame")})


def trug() -> T:
    it = T("trug_trowel_fork", "Hand trowel and fork in a trug")
    bright = "#e3e8ea"
    it.pan(0, 0, 0.022, 0.08, 0.36, 0.2, 0.48, 0.3, PINE, 0.008, 0.0)
    for k in range(5):  # the boards of the floor
        it.box(0, 0.037 * (k - 2), 0.345, 0.034, 0.029, 0.006, CUT if k % 2 else PINE)
    for s in (-1, 1):  # a neat rim, and the feet
        it.box(0, s * 0.152, 0.504, 0.016, 0.088, 0.022, PINE_DARK)
        it.box(s * 0.244, 0, 0.016, 0.29, 0.088, 0.022, PINE_DARK)
        it.box(s * 0.11, 0, 0.025, 0.17, 0, 0.026, PINE_DARK)
        it.box(0, s * 0.163, 0.034, 0.008, 0.07, 0.045, PINE_DARK)
    it.poly("x", arc(0, 0.105, 0.172, 0.162, 0, 180, 11), 0, 0.028, PINE_DARK)  # the hoop handle
    # trowel: the blade on the floor, the handle over the right end
    z = 0.03
    it.poly("y", [(0.06, z - 0.03), (0.06, z + 0.03), (0.0, z + 0.036), (-0.06, z + 0.027), (-0.11, z), (-0.06, z - 0.027), (0.0, z - 0.036)], 0.038, 0.009, bright)
    it.rod((0.045, 0.047, z), (0.125, 0.08, z), 0.012, bright)
    it.rod((0.115, 0.076, z), (0.285, 0.144, z), 0.028, RED)
    it.sphere(0.287, z, 0.034, 0.034, 0.128, 0.034, RED)
    # hand fork: the prongs on the floor, the handle over the left end
    z = -0.057
    it.rod((-0.045, 0.047, z), (-0.125, 0.08, z), 0.012, bright)
    it.rod((-0.115, 0.076, z), (-0.285, 0.144, z), 0.028, RED)
    it.sphere(-0.287, z, 0.034, 0.034, 0.128, 0.034, RED)
    it.box(-0.042, z, 0.024, 0.086, 0.038, 0.011, bright)
    for k in range(3):
        it.box(0.03, z - 0.037 + 0.037 * k, 0.13, 0.012, 0.039, 0.009, bright)
    it.s_rect(0, 0, 0.5, 0.32)
    it.s_line(0, -0.16, 0, 0.16)
    return finish(it, ["basket", "sussex trug", "hand tools", "harvest basket", "willow"], {"wood": (PINE, "wood"), "accent": (RED, "handles")}, ("garden", "shed", "greenhouse"), mount="surface")


def soil_sieve() -> T:
    it = T("soil_sieve_rotary", "Rotary soil sieve on legs")
    cy, r, x0, x1 = 0.78, 0.2, -0.36, 0.32
    for sx in (-1, 1):  # two A-frames
        x = sx * 0.43
        for s in (-1, 1):
            it.rod((x, 0.0, s * 0.27), (x, cy, s * 0.02), 0.034, GREEN)
        it.box(x, 0, 0.026, 0.38, 0.22, 0.026, GREEN)
        it.cylx(x, 0, 0.06, 0.07, cy, STEEL_DARK)
    for s in (-1, 1):
        it.cylx(0, s * 0.198, 0.87, 0.024, 0.235, GREEN)
    # the drum of bars and hoops
    for x in (x0, (x0 + x1) / 2, x1):
        it.ring("x", 0, cy, r + 0.012, r - 0.012, x, 0.02, STEEL_DARK, steps=8)
    for k in range(16):
        a = TAU * k / 16
        it.cylx((x0 + x1) / 2, r * math.cos(a), x1 - x0, 0.01, cy + r * math.sin(a), STEEL)
    it.cylx(0, 0, 0.94, 0.024, cy, STEEL_DARK)
    for x in (x0, x1):
        it.box(x, 0, 0.012, 2 * r, cy - 0.014, 0.028, STEEL_DARK)
        it.box(x, 0, 0.012, 0.028, cy - r, 2 * r, STEEL_DARK)
    it.poly("x", [(-0.17, cy - 0.09), (0.17, cy - 0.07), (0.13, cy - 0.15), (0.05, cy - 0.187), (-0.06, cy - 0.187), (-0.14, cy - 0.14)], -0.02, 0.6, SOIL)
    # the crank
    it.box(0.475, 0.07, 0.016, 0.17, cy - 0.014, 0.028, STEEL_DARK)
    it.cylx(0.53, 0.14, 0.12, 0.034, cy, ASH)
    # sifted soil below
    it.lathe(0, 0, 0.68, 0.42, 0, 0.17, SOIL, [[1, 0], [0.82, 0.25], [0.45, 0.75], [0.15, 1], [0, 1]])
    it.lathe(0.15, 0.03, 0.34, 0.3, 0.03, 0.12, "#5b4331", [[1, 0], [0.6, 0.6], [0, 1]])
    it.s_rect(-0.02, 0, 0.68, 0.42)
    it.s_line(-0.43, -0.27, -0.43, 0.27)
    it.s_line(0.43, -0.27, 0.43, 0.27)
    it.s_line(0.43, 0, 0.59, 0)
    return finish(it, ["riddle", "compost screener", "drum", "crank", "trommel"], {"body": (GREEN, "frame"), "metal": (STEEL, "metal")})


def bulb_planter() -> T:
    it = T("bulb_planter_long", "Bulb planter with a long handle")
    it.rbox(0, 0, 0.5, 0.38, 0, 0.05, SOIL, r=0.3)
    it.rbox(0, 0, 0.485, 0.365, 0.03, 0.035, TURF, r=0.45)
    # the tool pressed into the turf
    x, z = -0.07, -0.05
    it.lathe(x, z, 0.09, 0.09, 0.05, 0.14, STEEL, [[0.86, 0], [1, 1], [0.86, 1], [0.8, 0.3], [0, 0.3]])
    it.lathe(x, z, 0.076, 0.076, 0.12, 0.06, SOIL, [[1, 0], [1, 0.7], [0.5, 1], [0, 1]])
    for s in (-1, 1):
        it.rod((x + s * 0.042, 0.17, z), (x + s * 0.012, 0.31, z), 0.016, STEEL)
        it.box(x + s * 0.075, z, 0.075, 0.034, 0.182, 0.012, GREEN)  # foot treads
    it.cyl(x, z, 0.036, 0.036, 0.29, 0.1, STEEL_DARK)
    it.cyl(x, z, 0.03, 0.03, 0.38, 0.55, ASH)
    it.cylx(x, z, 0.28, 0.032, 0.94, ASH)
    for s in (-1, 1):
        it.cylx(x + s * 0.1, z, 0.085, 0.04, 0.94, GREEN)
    # a planted hole, the plug cut from it, and bulbs ready to go in
    it.cyl(0.1, 0.07, 0.085, 0.085, 0.06, 0.008, "#2e2118")
    it.lathe(0.1, 0.07, 0.05, 0.05, 0.062, 0.05, "#c98f4e", [[0.5, 0], [1, 0.3], [0.8, 0.6], [0.2, 0.9], [0, 1]])
    it.cyl(0.19, -0.03, 0.078, 0.078, 0.062, 0.07, SOIL)
    it.cyl(0.19, -0.03, 0.08, 0.08, 0.13, 0.014, TURF)
    for bx, bz in ((-0.14, 0.1), (-0.07, 0.125), (-0.1, 0.06), (0.0, 0.1)):
        it.lathe(bx, bz, 0.05, 0.05, 0.062, 0.062, "#c98f4e", [[0.5, 0], [1, 0.28], [0.85, 0.55], [0.25, 0.85], [0, 1]])
        it.cyl(bx, bz, 0.008, 0.008, 0.115, 0.022, "#e6dcb0")
    for gx, gz in ((-0.2, -0.12), (0.2, 0.12), (0.03, -0.13), (-0.21, 0.02)):
        for k in range(2):
            it.loft(gx + 0.02 * k, gz, 0.012, 0.012, 0.06, 0.05 + 0.015 * k, LEAF, tx=gx + 0.05 * k - 0.01, tz=gz + 0.01, tw=0.003, td=0.003)
    it.s_rect(0, 0, 0.5, 0.38)
    it.s_circle(x, z, 0.045)
    it.s_line(x - 0.14, z, x + 0.14, z)
    return finish(it, ["tulips", "daffodil bulbs", "planting tool", "hole cutter", "lawn plug"], {"wood": (ASH, "handles"), "metal": (STEEL, "metal")}, ("garden",))


def apple(it: T, x: float, y: float, z: float, s: float, color: str) -> None:
    it.lathe(x, z, s, s, y, s * 0.88, color, [[0.4, 0], [0.88, 0.2], [1, 0.55], [0.75, 0.9], [0.3, 1], [0, 0.88]])


def fruit_picker() -> T:
    it = T("fruit_picker_pole", "Fruit picker with a basket head")
    # an apple crate holds the pole
    w, d, h = 0.46, 0.34, 0.24
    for sx in (-1, 1):
        for sz in (-1, 1):
            it.box(sx * (w / 2 - 0.022), sz * (d / 2 - 0.022), 0.03, 0.03, 0, h, PINE_DARK)
        for k in range(3):
            it.box(sx * (w / 2), 0, 0.012, d, 0.012 + 0.08 * k, 0.065, PINE)
    for sz in (-1, 1):
        for k in range(3):
            it.box(0, sz * (d / 2), w - 0.014, 0.012, 0.012 + 0.08 * k, 0.065, PINE)
    it.box(0, 0, w - 0.03, d - 0.03, 0.01, 0.15, "#7d2c22")
    for x, z, c in ((-0.12, 0.09, RED), (0.0, 0.1, "#c9563a"), (0.13, 0.08, RED), (-0.05, -0.0, "#cf7a35"), (0.08, -0.01, RED), (0.16, -0.08, "#c9563a"), (0.02, -0.1, RED)):
        apple(it, x, 0.14, z, 0.095, c)
    # the pole leans in the back corner
    x, z = -0.14, -0.09
    it.rod((x, 0.02, z), (x - 0.03, 0.95, z), 0.026, GREEN)
    it.rod((x - 0.0275, 0.88, z), (x - 0.04, 1.32, z), 0.02, STEEL)
    it.cyl(x - 0.029, z, 0.036, 0.036, 0.91, 0.06, BLACK)
    # the head: a wire basket with claws at its front edge
    hx, y = x - 0.04, 1.3
    it.lathe(hx, z, 0.12, 0.12, y, 0.035, RED, [[0.25, 0], [1, 0.7], [1, 1], [0, 1]])
    for yy, rr in ((y + 0.028, 0.063), (y + 0.09, 0.083), (y + 0.15, 0.09)):
        it.ring("y", hx, z, rr, rr - 0.009, yy, 0.009, RED, steps=6)
    for k in range(12):
        a = TAU * k / 12
        c, s = math.cos(a), math.sin(a)
        it.rib(hx + 0.056 * c, z + 0.056 * s, y + 0.02, hx + 0.086 * c, z + 0.086 * s, y + 0.155, 0.007, RED)
        if k < 7:
            it.rib(hx + 0.086 * c, z + 0.086 * s, y + 0.15, hx + 0.066 * c, z + 0.066 * s, y + 0.215, 0.009, RED)
    apple(it, hx, y + 0.036, z, 0.105, "#a8c04a")
    it.s_rect(0, 0, w, d)
    it.s_circle(hx, z, 0.09)
    return finish(it, ["apple picker", "orchard", "harvest", "telescopic pole", "apples"], {"accent": (RED, "second"), "wood": (PINE, "wood")}, ("garden", "shed"))


def tripod_ladder() -> T:
    it = T("ladder_tripod_orchard", "Orchard tripod ladder")
    H, zf, zt = 2.35, -0.32, 0.0
    ab, at = 0.46, 0.13
    for sx in (-1, 1):
        it.rib(sx * ab, zf, 0.012, sx * at, zt, H, 0.05, STEEL)
        it.box(sx * ab, zf, 0.09, 0.1, 0, 0.02, BLACK)
    n = 8
    for k in range(n):
        t = (0.28 + 0.27 * k) / H
        half = ab + (at - ab) * t
        z = zf + (zt - zf) * t
        it.box(0, z + 0.0, 2 * half, 0.085, 0.28 + 0.27 * k, 0.03, STEEL)
        it.box(0, z + 0.0, 2 * half - 0.06, 0.07, 0.309 + 0.27 * k, 0.005, STEEL_DARK)
    it.box(0, zt + 0.01, 0.33, 0.13, H - 0.01, 0.035, ORANGE)
    # the third leg, swung out to the front
    it.rod((0, H - 0.02, 0.05), (0, 0.02, 1.15), 0.05, STEEL)
    it.box(0, 1.15, 0.12, 0.1, 0, 0.022, BLACK)
    for sx in (-1, 1):
        it.box(sx * 0.04, 0.06, 0.012, 0.07, H - 0.09, 0.09, ORANGE)
    it.poly("x", band([(-0.17, 1.1), (0.2, 1.02), (0.61, 1.17)], 0.012), 0, 0.012, BLACK)  # safety chain
    it.s_line(-ab, zf, -at, zt)
    it.s_line(ab, zf, at, zt)
    it.s_line(-ab, zf, ab, zf)
    it.s_rect(0, 0, 0.3, 0.12, True)
    it.s_line(0, 0, 0, 1.15)
    return finish(it, ["three-legged ladder", "step ladder", "fruit picking", "hedge cutting", "aluminium"], {"metal": (STEEL, "main"), "accent": (ORANGE, "second")}, ("garden", "shed"))


def tool_board() -> T:
    it = T("tool_board_saw_loppers", "Pruning saw and loppers on a tool board")
    w, h = 0.86, 0.72
    it.box(0, 0.0105, w - 0.01, 0.017, 0.005, h - 0.01, "#d8c6a4")
    for s in (-1, 1):
        it.box(s * (w / 2 - 0.015), 0.013, 0.034, 0.026, 0, h, OAK)
        it.box(0, 0.013, w - 0.064, 0.026, (h - 0.034) if s > 0 else 0, 0.034, OAK)
    # loppers, hung open like a pair of scissors
    x, y, z = -0.2, 0.48, 0.045
    for s in (-1, 1):
        it.rod((x - s * 0.006, y - 0.02, z + s * 0.004), (x + s * 0.085, 0.24, z + s * 0.004), 0.022, STEEL_DARK, wide=0.012)
        it.rod((x + s * 0.082, 0.25, z + s * 0.004), (x + s * 0.125, 0.09, z + s * 0.004), 0.034, RED, wide=0.03)
    it.poly("z", [(x - 0.022, y - 0.03), (x + 0.02, y - 0.02), (x + 0.052, y + 0.05), (x + 0.05, y + 0.11), (x + 0.028, y + 0.15), (x + 0.012, y + 0.08), (x - 0.02, y + 0.03)], z + 0.01, 0.007, STEEL)
    it.poly("z", [(x + 0.018, y - 0.03), (x - 0.03, y - 0.01), (x - 0.062, y + 0.05), (x - 0.05, y + 0.115), (x - 0.034, y + 0.11), (x - 0.036, y + 0.06), (x + 0.008, y + 0.02)], z - 0.003, 0.009, STEEL_DARK)
    it.cylz(x, z + 0.004, 0.03, 0.034, y - 0.005, BLACK)
    # the pruning saw: a curved toothed blade
    x0, y0 = 0.05, 0.52
    back = bezier((x0, y0 + 0.03), (x0 + 0.17, y0 + 0.03), (x0 + 0.31, y0 - 0.075), 5)
    teeth = []
    under = bezier((x0, y0 - 0.02), (x0 + 0.15, y0 - 0.015), (x0 + 0.3, y0 - 0.083), 8)
    for k, (a, c) in enumerate(under):
        teeth.append((a, c))
        if k < 8:
            teeth.append((a + 0.014, c - 0.013 - 0.0015 * k))
    it.poly("z", back + teeth[::-1], 0.04, 0.006, STEEL)
    it.poly("z", [(x0 + 0.02, y0 + 0.034), (x0 + 0.02, y0 - 0.026), (x0 - 0.04, y0 - 0.03), (x0 - 0.09, y0 - 0.075), (x0 - 0.115, y0 - 0.05), (x0 - 0.075, y0 + 0.01), (x0 - 0.03, y0 + 0.036)], 0.042, 0.028, ORANGE)
    # secateurs and twine keep them company
    x, y = 0.12, 0.25
    for s in (-1, 1):
        it.rod((x, y, 0.04 + s * 0.004), (x + s * 0.035, y - 0.12, 0.04 + s * 0.004), 0.02, RED, wide=0.016)
    it.poly("z", [(x - 0.016, y - 0.012), (x + 0.018, y - 0.012), (x + 0.03, y + 0.03), (x + 0.008, y + 0.075), (x - 0.012, y + 0.03)], 0.042, 0.008, STEEL)
    it.cylz(x, 0.044, 0.024, 0.02, y, BLACK)
    it.cylz(0.29, 0.055, 0.075, 0.12, 0.2, "#c7a56a")
    it.cylz(0.29, 0.06, 0.09, 0.045, 0.2, OAK)
    for px, py in ((-0.225, 0.565), (-0.155, 0.46), (0.17, 0.555), (0.02, 0.51), (0.144, 0.215), (0.096, 0.215)):
        it.cylz(px, 0.035, 0.036, 0.013, py, STEEL_DARK)
    it.s_rect(0, 0.013, w, 0.026, True)
    it.s_line(-0.33, 0.045, 0.36, 0.045)
    return finish(it, ["pegboard", "secateurs", "tool wall", "branch cutter", "hand saw"], {"wood": (OAK, "wood"), "accent": (RED, "handles")}, ("garden", "shed", "garage", "workshop"), mount="wall", wall_y=1.1)


# --------------------------------------------------------------------------------------------- composting and tidying


def tumbler() -> T:
    it = T("composter_tumbling_twin", "Twin-chamber tumbling composter")
    cy, r = 0.68, 0.33
    for sx in (-1, 1):
        x = sx * 0.55
        for s in (-1, 1):
            it.rod((x, 0.012, s * 0.33), (x, cy + 0.02, s * 0.015), 0.034, STEEL_DARK)
        it.box(x, 0, 0.028, 0.44, 0.2, 0.028, STEEL_DARK)
        it.cylx(x, 0, 0.05, 0.08, cy, BLACK)
        it.cylz(x, 0, 0.74, 0.03, 0.015, STEEL_DARK)
    it.cylx(0, -0.22, 1.1, 0.026, 0.215, STEEL_DARK)
    it.cylx(0, 0, 1.14, 0.034, cy, STEEL)
    turn = 22.5
    ap = r * math.cos(math.radians(turn))  # from the axle to a facet

    def octo(rr: float) -> list[tuple[float, float]]:
        return [(rr * math.cos(math.radians(turn + 45 * k)), cy + rr * math.sin(math.radians(turn + 45 * k))) for k in range(8)]

    for sx in (-1, 1):
        x = sx * 0.255
        it.poly("x", octo(r), x, 0.46, BLACK)
        for e in (-1, 1):
            it.poly("x", octo(r + 0.016), x + e * 0.225, 0.03, CHARCOAL)
        it.poly("x", octo(r * 0.55), x + sx * 0.236, 0.02, CHARCOAL)
        # the sliding door on the sloped front facet, with its grip
        def face(u: float, out: float, x=x) -> Vec:
            return (x, cy + (ap + out + u) * math.sqrt(0.5), (ap + out - u) * math.sqrt(0.5))

        it.rod(face(-0.1, 0.006), face(0.1, 0.006), 0.016, GREEN, wide=0.3)
        it.rod(face(-0.012, 0.022), face(0.012, 0.022), 0.024, CREAM, wide=0.12)
        for k in (-0.12, 0, 0.12):  # air vents on the front facet
            it.cylz(x + k, ap + 0.002, 0.012, 0.045, cy, GREEN)
        it.box(x, ap + 0.012, 0.3, 0.03, cy - 0.1, 0.026, CHARCOAL)  # turning rib
    it.s_rect(-0.255, 0, 0.46, 0.64)
    it.s_rect(0.255, 0, 0.46, 0.64)
    it.s_line(-0.57, 0, 0.57, 0)
    return finish(it, ["compost bin", "rotating", "hot composting", "kitchen waste", "drum"], {"body": (BLACK, "main"), "accent": (GREEN, "second"), "metal": (STEEL_DARK, "frame")}, ("garden",))


def wormery() -> T:
    it = T("wormery_stacking", "Stacking wormery with a liquid tap")
    base = 0.24
    for a in (45, 135, 225, 315):
        c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
        it.rib(0.215 * c, 0.215 * s, 0, 0.19 * c, 0.19 * s, base + 0.06, 0.036, BLACK)
    it.lathe(0, 0, 0.45, 0.45, base - 0.02, 0.15, BLACK, [[0, 0], [0.55, 0.05], [0.93, 0.4], [1, 0.45], [1, 1], [0, 1]])
    y = base + 0.13
    for _ in range(3):  # three working trays
        it.lathe(0, 0, 0.45, 0.45, y, 0.125, GREEN, [[0.88, 0], [0.96, 0.75], [1, 0.78], [1, 1], [0, 1]])
        for a in (50, 90, 130):
            c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
            it.p("box", 0.203 * c, 0.203 * s, 0.07, 0.02, y + 0.045, 0.014, BLACK, rot=a - 90)
        for sx in (-1, 1):
            it.rbox(sx * 0.225, 0, 0.04, 0.12, y + 0.098, 0.022, GREEN_DARK, r=0.4)
        y += 0.125
    it.lathe(0, 0, 0.47, 0.47, y, 0.065, BLACK, [[1, 0], [1, 0.4], [0.85, 0.75], [0.3, 1], [0, 1]])
    it.rbox(0, 0, 0.14, 0.035, y + 0.055, 0.035, GREEN, r=0.4)
    # the tap over its jug
    ty = base + 0.035
    it.cylz(0, 0.225, 0.09, 0.034, ty, BRASS)
    it.cylz(0, 0.198, 0.02, 0.055, ty, BRASS)
    it.cyl(0, 0.262, 0.026, 0.026, ty - 0.055, 0.06, BRASS)
    it.box(0, 0.25, 0.022, 0.022, ty + 0.012, 0.03, BRASS)
    it.box(0.02, 0.25, 0.075, 0.018, ty + 0.038, 0.014, RED)
    it.lathe(0, 0.275, 0.13, 0.13, 0, 0.15, CREAM, [[0, 0], [0.85, 0], [1, 1], [0.9, 1], [0.8, 0.62], [0, 0.62]])
    it.cyl(0, 0.275, 0.104, 0.104, 0.085, 0.016, "#7a4a22")
    it.poly("z", arc(0.06, 0.08, 0.05, 0.036, -90, 90, 6), 0.275, 0.016, CREAM)
    it.s_circle(0, 0, 0.225)
    it.s_circle(0, 0.275, 0.06)
    return finish(it, ["worm composter", "worm farm", "compost bin", "liquid feed", "vermicompost"], {"body": (GREEN, "main"), "accent": (BLACK, "second")}, ("garden", "shed", "balcony"))


def leaf_cage() -> T:
    it = T("leaf_mould_cage", "Leaf mould cage made of wire mesh")
    s, h, wire = 0.45, 0.9, 0.009
    for sx in (-1, 1):
        for sz in (-1, 1):
            it.box(sx * s, sz * s, 0.055, 0.055, 0, h + 0.07, PINE_DARK)
    for e in (-1, 1):
        o = e * (s + 0.032)
        for k in range(5):
            y = 0.05 + 0.2 * k
            it.box(0, o, 2 * s + 0.05, wire, y, wire, STEEL)
            it.box(o, 0, wire, 2 * s + 0.05, y, wire, STEEL)
        for k in range(5):
            u = -0.3 + 0.15 * k
            it.box(u, o - e * 0.006, wire, wire, 0.0, h - 0.03, STEEL)
            if e > 0 or k % 2 == 0:
                it.box(o - e * 0.006, u, wire, wire, 0.0, h - 0.03, STEEL)
    # the heap of leaves
    it.rbox(0, 0, 0.94, 0.94, 0, 0.68, "#7d5228", r=0.12)
    it.lathe(0, 0, 0.9, 0.9, 0.6, 0.17, "#8a5b2b", [[1, 0], [0.95, 0.4], [0.7, 0.75], [0.3, 1], [0, 1]])
    seed = ((-0.2, 0.18, "#b8752c"), (0.12, 0.24, "#9c4f22"), (0.24, -0.04, "#c99a3a"), (-0.05, -0.06, "#b8752c"), (-0.26, -0.12, "#9c4f22"), (0.08, 0.05, "#c99a3a"), (0.02, -0.26, "#a8642a"))
    for k, (x, z, c) in enumerate(seed):  # loose leaves on top
        rr = math.hypot(x, z)
        it.p("poly", x, z, 0.17, 0.11, 0.762 - 0.45 * rr * rr, 0.03, c, axis="y", rot=47 * k % 360, pts=[[-0.5, 0], [-0.2, -0.42], [0.2, -0.45], [0.5, 0], [0.2, 0.45], [-0.2, 0.42]])
    it.s_rect(0, 0, 0.96, 0.96)
    it.s_circle(0, 0, 0.42)
    return finish(it, ["leaf bin", "autumn leaves", "compost", "chicken wire", "leaf mold"], {"wood": (PINE_DARK, "wood")}, ("garden",))


def shredder() -> T:
    it = T("garden_shredder_box", "Garden shredder with a collection box")
    # the collection box slides in under the motor
    it.box(0, 0.02, 0.42, 0.4, 0.05, 0.3, GREEN_DARK)
    it.box(0, 0.02, 0.45, 0.43, 0.34, 0.025, BLACK)
    it.rbox(0, 0.225, 0.16, 0.03, 0.24, 0.045, BLACK, r=0.4)
    for k in range(5):
        it.box(-0.14 + 0.07 * k, 0.2215, 0.016, 0.004, 0.09, 0.11, BLACK)
    for sx in (-1, 1):  # frame, wheels and feet
        it.rod((sx * 0.235, 0.39, 0.14), (sx * 0.235, 0.01, 0.24), 0.03, STEEL)
        it.rod((sx * 0.235, 0.39, -0.1), (sx * 0.235, 0.08, -0.22), 0.03, STEEL)
        it.box(sx * 0.235, 0.24, 0.045, 0.06, 0, 0.025, BLACK)
        it.wheel(sx * 0.28, -0.23, 0.2, 0.05)
        it.box(sx * 0.235, 0.02, 0.03, 0.3, 0.37, 0.03, STEEL)
    it.cylx(0, -0.23, 0.55, 0.02, 0.1, STEEL_DARK)
    # the motor housing and its switch
    it.rbox(0, 0, 0.38, 0.34, 0.36, 0.28, GREEN, r=0.2)
    it.box(0, 0.172, 0.18, 0.012, 0.44, 0.1, BLACK)
    it.cylz(-0.045, 0.182, 0.014, 0.036, 0.49, "#5fc46a")
    it.cylz(0.045, 0.182, 0.014, 0.036, 0.49, RED)
    for k in range(4):
        it.box(0.191, -0.06 + 0.04 * k, 0.006, 0.02, 0.45, 0.09, BLACK)
    # the tall funnel, with a branch going in
    it.loft(0, -0.01, 0.2, 0.17, 0.62, 0.2, BLACK, tx=0, tz=-0.01, tw=0.21, td=0.18)
    it.pan(0, -0.01, 0.81, 0.22, 0.2, 0.17, 0.42, 0.34, GREEN, t=0.012, shift=0.03)
    it.rod((0.03, 0.8, -0.01), (0.13, 1.28, 0.05), 0.026, BARK)
    it.rod((0.09, 1.06, 0.022), (-0.02, 1.3, 0.09), 0.015, BARK)
    for x, y, z in ((0.14, 1.23, 0.05), (0.09, 1.16, 0.03), (-0.03, 1.27, 0.09), (0.02, 1.2, 0.055), (0.17, 1.15, 0.05)):
        it.sphere(x, z, 0.09, 0.05, y, 0.065, LEAF)
    it.s_rect(0, 0.02, 0.45, 0.43)
    it.s_rect(0, 0.02, 0.42, 0.34)
    return finish(it, ["wood chipper", "branches", "mulcher", "prunings", "chippings"], {"body": (GREEN, "main"), "metal": (STEEL, "frame")}, ("garden", "shed"), electric=True)


def waste_sack() -> T:
    it = T("garden_waste_sack", "Pop-up garden waste sack")
    r, h = 0.28, 0.72
    it.lathe(0, 0, 2 * r, 2 * r, 0, h, GREEN, [[0, 0], [0.98, 0], [1, 0.03], [0.965, 0.25], [1, 0.33], [0.965, 0.58], [1, 0.66], [0.97, 0.9], [1, 1], [0.95, 1], [0.93, 0.82], [0, 0.82]])
    for y in (0.0, 0.33 * h, 0.66 * h):  # the spring coils
        it.cyl(0, 0, 2 * r + 0.012, 2 * r + 0.012, y, 0.014, GREEN_DARK)
    it.ring("y", 0, 0, r + 0.008, r - 0.012, h - 0.012, 0.018, GREEN_DARK)
    for s in (-1, 1):  # carrying loops
        it.poly("z", band([(s * r, 0.36), (s * (r + 0.02), 0.44), (s * (r + 0.075), 0.53), (s * (r + 0.06), 0.61), (s * r, 0.655)], 0.012), 0, 0.045, BLACK)
    it.poly("z", band(bezier((-0.09, h - 0.04), (0, h + 0.22), (0.09, h - 0.04), 7), 0.012), -r + 0.01, 0.04, BLACK)
    # clippings heaped over the rim
    it.lathe(0, 0, 0.525, 0.525, h * 0.8, 0.2, "#6d9a45", [[1, 0], [0.98, 0.45], [0.7, 0.85], [0.3, 1], [0, 1]])
    for x, z, w, c in ((0.1, 0.1, 0.2, LEAF), (-0.12, 0.06, 0.18, "#7fab4e"), (0.0, -0.1, 0.22, LEAF), (0.13, -0.05, 0.15, "#b9853c"), (-0.05, 0.16, 0.13, "#b9853c")):
        it.sphere(x, z, w, w * 0.8, h - 0.03, 0.11, c)
        for k in range(3):  # grass and weeds
            it.rib(x + 0.02 * k - 0.02, z, h + 0.03, x + 0.07 * (k - 1), z + 0.05 * (k % 2), h + 0.14 + 0.02 * k, 0.013, "#86b552" if k % 2 else c)
    for (x, z, tx, tz) in ((-0.1, 0.0, -0.24, 0.05), (0.06, 0.02, 0.2, 0.12), (0.02, -0.08, -0.02, -0.2), (-0.03, 0.1, -0.08, 0.22)):
        it.rod((x, h - 0.02, z), (tx, h + 0.2, tz), 0.014, BARK)
        it.sphere(tx, tz, 0.09, 0.05, h + 0.16, 0.055, LEAF)
    it.s_circle(0, 0, r)
    it.s_circle(0, 0, r - 0.04)
    return finish(it, ["leaf bag", "garden bag", "weeds", "clippings", "tidy bag"], {"fabric": (GREEN, "fabric"), "accent": (BLACK, "handles")}, ("garden", "shed"))


def log(it: T, axis: str, x: float, y: float, z: float, length: float, dia: float, bark: str = BARK) -> None:
    """A round log with pale cut ends."""
    if axis == "x":
        it.cylx(x, z, length, dia, y, bark)
        it.cylx(x, z, length + 0.008, dia * 0.86, y, CUT)
        it.cylx(x, z, length + 0.012, dia * 0.4, y, "#b98d58")
    else:
        it.cylz(x, z, length, dia, y, bark)
        it.cylz(x, z, length + 0.008, dia * 0.86, y, CUT)
        it.cylz(x, z, length + 0.012, dia * 0.4, y, "#b98d58")


def log_splitter() -> T:
    it = T("log_splitter_cradle", "Powered log splitter with a cradle")
    y = 0.42
    it.box(0.02, 0, 1.3, 0.1, y - 0.06, 0.06, RED)  # the beam
    it.box(0.02, 0, 1.28, 0.13, y, 0.016, STEEL_DARK)
    # legs and wheels
    for s in (-1, 1):
        it.rod((0.5, y - 0.05, s * 0.03), (0.56, 0.01, s * 0.2), 0.036, RED)
        it.box(0.56, s * 0.2, 0.08, 0.05, 0, 0.02, BLACK)
        it.cylz(-0.42, s * 0.2, 0.06, 0.24, 0.12, RUBBER)
        it.cylz(-0.42, s * 0.2, 0.07, 0.12, 0.12, STEEL)
        it.rod((-0.42, y - 0.04, s * 0.04), (-0.42, 0.13, s * 0.15), 0.034, RED)
    it.cylz(-0.42, 0, 0.42, 0.026, 0.12, STEEL_DARK)
    # the pump motor behind, the ram and its pusher
    it.cylx(-0.42, 0, 0.42, 0.13, y + 0.085, STEEL)
    it.cylx(-0.215, 0, 0.03, 0.15, y + 0.085, RED)
    it.cylx(-0.63, 0, 0.04, 0.15, y + 0.085, RED)
    it.cylx(-0.15, 0, 0.16, 0.05, y + 0.085, "#dfe3e6")
    it.box(-0.075, 0, 0.03, 0.13, y + 0.012, 0.16, STEEL_DARK)
    it.rbox(-0.44, -0.16, 0.3, 0.16, y - 0.09, 0.17, BLACK, r=0.3)
    it.cylx(-0.27, -0.16, 0.05, 0.12, y - 0.005, STEEL_DARK)
    it.box(-0.44, -0.08, 0.12, 0.04, y - 0.05, 0.05, BLACK)
    # the splitting wedge at the far end
    it.loft(0.59, 0, 0.14, 0.09, y + 0.014, 0.25, STEEL_DARK, tx=0.59, tz=0, tw=0.12, td=0.09)
    it.poly("y", [(0.41, 0), (0.53, 0.045), (0.53, -0.045)], y + 0.014, 0.24, STEEL)
    # the cradle: curved arms that hold the log, and the log
    for x in (0.0, 0.33):
        it.poly("x", arc(0, y + 0.14, 0.152, 0.136, 200, 340, 8), x, 0.03, RED)
    for s in (-1, 1):
        it.box(0.165, s * 0.137, 0.36, 0.014, y + 0.075, 0.03, RED)
    log(it, "x", 0.17, y + 0.135, 0, 0.44, 0.225)
    # the two-hand control
    it.rod((-0.3, y, 0.06), (-0.3, y + 0.2, 0.14), 0.018, STEEL_DARK)
    it.sphere(-0.3, 0.14, 0.045, 0.045, y + 0.185, 0.045, BLACK)
    it.rbox(-0.5, 0.085, 0.1, 0.06, y + 0.04, 0.09, BLACK, r=0.3)
    it.cylz(-0.5, 0.117, 0.01, 0.034, y + 0.085, "#5fc46a")
    it.rod((-0.62, y - 0.03, 0), (-0.86, y + 0.2, 0), 0.028, STEEL_DARK)
    it.cylz(-0.86, 0, 0.24, 0.034, y + 0.2, BLACK)
    # split pieces on the ground
    it.poly("z", [(0.08, 0.0), (0.3, 0.0), (0.26, 0.09), (0.18, 0.11), (0.1, 0.07)], 0.3, 0.34, CUT)
    it.s_rect(0.02, 0, 1.3, 0.13)
    it.s_rect(0.17, 0, 0.44, 0.23, True)
    it.s_line(-0.42, -0.23, -0.42, 0.23)
    it.s_line(-0.86, -0.12, -0.86, 0.12)
    return finish(it, ["firewood", "hydraulic", "wood splitter", "wedge", "log burner"], {"body": (RED, "main"), "metal": (STEEL, "metal")}, ("garden", "shed", "garage"), electric=True)


def sawhorse() -> T:
    it = T("sawhorse_log", "Log sawhorse with retaining arms")
    xs = (-0.36, 0.0, 0.36)
    cross = 0.42
    for x in xs:
        for s in (-1, 1):
            o = 0.021 * s
            it.rod((x + o, 0.012, s * 0.3), (x + o, 0.95, -s * 0.2), 0.05, PINE, wide=0.038)
        it.cylx(x, 0, 0.1, 0.03, cross + 0.14, STEEL_DARK)
    for s in (-1, 1):
        it.box(0, s * 0.268, 0.9, 0.026, 0.1, 0.07, PINE)
    # the toothed arms fold over and grip the logs
    for x in (-0.18, 0.18):
        it.rod((x, 0.36, -0.13), (x, 1.02, -0.27), 0.05, PINE_DARK, wide=0.036)
        for k in range(4):
            y = 0.72 + 0.075 * k
            z = -0.13 - 0.14 * (y - 0.36) / 0.66
            it.poly("x", [(z + 0.02, y - 0.03), (z + 0.07, y - 0.012), (z + 0.015, y + 0.03)], x, 0.012, STEEL)
    it.cylx(0, -0.115, 0.9, 0.024, 0.36, STEEL_DARK)
    log(it, "x", 0.02, 0.735, -0.015, 1.15, 0.17)
    log(it, "x", -0.03, 0.885, -0.045, 1.0, 0.135)
    # sawdust and a cut piece
    it.lathe(0.52, 0.02, 0.26, 0.2, 0, 0.03, CUT, [[1, 0], [0.6, 0.6], [0, 1]])
    log(it, "z", 0.62, 0.075, 0.12, 0.24, 0.15)
    it.s_rect(0, 0, 0.8, 0.6)
    it.s_rect(0.02, -0.015, 1.15, 0.17, True)
    return finish(it, ["saw bench", "firewood", "trestle", "chainsaw stand", "log holder"], {"wood": (PINE, "wood")}, ("garden", "shed", "workshop"))


def lawn_sweeper() -> T:
    it = T("lawn_sweeper", "Lawn sweeper with a rear hopper")
    for sx in (-1, 1):
        it.wheel(sx * 0.33, 0.16, 0.26, 0.055, hub=GREEN, share=0.6)
        it.poly("x", [(0.0, 0.06), (0.0, 0.26), (0.12, 0.3), (0.25, 0.24), (0.27, 0.12), (0.22, 0.06)], sx * 0.285, 0.014, GREEN)
    # the brush reel under its hood
    ry = 0.13
    it.cylx(0, 0.16, 0.56, 0.05, ry, BLACK)
    for k in range(8):
        a = TAU * k / 8 + 0.2
        c, s = math.cos(a), math.sin(a)
        it.rod((0, ry + 0.02 * s, 0.16 + 0.02 * c), (0, ry + 0.122 * s, 0.16 + 0.122 * c), 0.022, ORANGE, wide=0.53)
    it.poly("x", arc(0.13, 0.13, 0.165, 0.153, 60, 178, 8), 0, 0.556, GREEN)
    # the canvas hopper behind, held open by its wire frame
    zf, zb = -0.03, -0.62
    it.box(0, (zf + zb) / 2, 0.54, zf - zb, 0.05, 0.012, CHARCOAL)
    for sx in (-1, 1):
        it.poly("x", [(zf, 0.05), (zf, 0.27), (zb, 0.47), (zb, 0.05)], sx * 0.274, 0.01, CHARCOAL)
        it.rod((sx * 0.283, 0.275, zf), (sx * 0.283, 0.475, zb), 0.018, STEEL)
        it.cyl(sx * 0.283, zb, 0.018, 0.018, 0.04, 0.44, STEEL)
    it.box(0, zb, 0.545, 0.012, 0.05, 0.42, CHARCOAL)
    it.cylx(0, zb, 0.58, 0.018, 0.475, STEEL)
    it.cylx(0, zb, 0.58, 0.022, 0.045, STEEL)
    for sx in (-1, 1):
        it.cyl(sx * 0.2, zb, 0.03, 0.03, 0, 0.045, BLACK)
    # swept leaves inside
    it.poly("x", [(-0.05, 0.062), (-0.05, 0.2), (-0.3, 0.31), (-0.61, 0.33), (-0.61, 0.062)], 0, 0.53, "#8a5b2b")
    for k, (x, z) in enumerate(((-0.17, -0.2), (0.12, -0.28), (-0.05, -0.38), (0.19, -0.5), (-0.18, -0.52), (0.03, -0.16))):
        y = 0.2 + 0.44 * (-0.05 - z) if z > -0.3 else 0.31 + 0.065 * (-0.3 - z)
        it.p("poly", x, z, 0.13, 0.085, y - 0.012, 0.03, ("#c99a3a", "#b8602c", "#d0802f")[k % 3], axis="y", rot=53 * k % 360, pts=[[-0.5, 0], [-0.2, -0.42], [0.2, -0.45], [0.5, 0], [0.2, 0.45], [-0.2, 0.42]])
    # the push handle
    for sx in (-1, 1):
        it.rod((sx * 0.304, 0.2, 0.05), (sx * 0.304, 1.0, -0.86), 0.022, STEEL)
    it.cylx(0, -0.86, 0.63, 0.026, 1.0, STEEL)
    for s in (-1, 1):
        it.cylx(s * 0.16, -0.86, 0.22, 0.036, 1.0, BLACK)
    it.s_rect(0, 0.13, 0.6, 0.28, True)
    it.s_rect(0, -0.32, 0.55, 0.59)
    it.s_line(-0.31, -0.86, 0.31, -0.86)
    return finish(it, ["leaf sweeper", "leaf collector", "push sweeper", "autumn leaves", "brush"], {"body": (GREEN, "main"), "fabric": (CHARCOAL, "fabric"), "metal": (STEEL, "frame")})


def boot_scraper() -> T:
    it = T("boot_scraper_brushes", "Outdoor boot scraper with side brushes")
    it.box(0, 0, 0.34, 0.3, 0, 0.018, BLACK)
    for sx in (-1, 1):
        # side brushes: a wooden back with rows of bristles that point inwards
        it.box(sx * 0.142, 0, 0.026, 0.27, 0.018, 0.2, OAK)
        for row in range(4):
            for c in range(5):
                y, zz = 0.05 + 0.044 * row, -0.112 + 0.056 * c
                it.rod((sx * 0.13, y, zz), (sx * 0.076, y + 0.004, zz), 0.022, "#c9a464" if (row + c) % 2 else "#a8803f", wide=0.026)
    # the brush under the sole and the iron blade
    it.box(0, 0.0, 0.15, 0.27, 0.017, 0.02, OAK)
    for c in range(5):
        it.loft(0, -0.108 + 0.054 * c, 0.13, 0.036, 0.037, 0.03, "#c9a464" if c % 2 else "#b78f4f", tx=0, tz=-0.108 + 0.054 * c, tw=0.14, td=0.046)
    z = 0.175
    for sx in (-1, 1):
        it.cyl(sx * 0.13, z, 0.022, 0.022, 0, 0.16, BLACK)
        it.sphere(sx * 0.13, z, 0.036, 0.036, 0.155, 0.036, BLACK)
        it.box(sx * 0.13, 0.155, 0.03, 0.05, 0.004, 0.014, BLACK)
    it.box(0, z, 0.26, 0.008, 0.075, 0.045, STEEL_DARK)
    it.box(0, z, 0.26, 0.018, 0.066, 0.012, BLACK)
    it.s_rect(0, 0, 0.34, 0.3)
    it.s_rect(-0.125, 0, 0.05, 0.27, True)
    it.s_rect(0.125, 0, 0.05, 0.27, True)
    it.s_line(-0.13, z, 0.13, z)
    return finish(it, ["shoe cleaner", "muddy boots", "boot brush", "welly cleaner", "doorstep"], {"wood": (OAK, "wood"), "metal": (BLACK, "metal")}, ("garden", "porch", "bootroom"))


def washing_station() -> T:
    it = T("tool_washing_station", "Garden tool washing station with a drainboard")
    w, d, h = 1.2, 0.52, 0.86
    for sx in (-1, 1):
        it.box(sx * (w / 2 - 0.035), d / 2 - 0.035, 0.06, 0.06, 0, h - 0.04, OAK)
        it.box(sx * (w / 2 - 0.035), -d / 2 + 0.035, 0.06, 0.06, 0, 1.4, OAK)
        it.box(sx * (w / 2 - 0.035), 0, 0.034, d - 0.13, h - 0.13, 0.08, OAK)
        it.box(sx * (w / 2 - 0.035), 0, 0.034, d - 0.13, 0.17, 0.06, OAK)
    it.box(0, d / 2 - 0.035, w - 0.13, 0.03, h - 0.14, 0.1, OAK)
    for k in range(4):
        it.box(0, -0.17 + 0.113 * k, w - 0.06, 0.1, 0.23, 0.022, PINE)
    for k in range(3):
        it.box(0, -d / 2 + 0.02, w - 0.13, 0.022, 0.93 + 0.155 * k, 0.14, PINE)
    # the zinc sink and the ribbed drainboard
    zinc = "#a9b1b6"
    it.pan(-0.31, 0.01, 0.62, 0.25, 0.4, 0.34, 0.5, 0.44, zinc, t=0.012)
    it.box(-0.31, 0.01, 0.42, 0.36, 0.74, 0.008, "#6f9fae")
    for s in (-1, 1):
        it.cylx(-0.31, 0.01 + s * 0.22, 0.52, 0.02, 0.872, zinc)
    it.cylz(-0.56, 0.01, 0.44, 0.02, 0.872, zinc)
    it.poly("z", [(-0.055, 0.845), (0.585, 0.868), (0.585, 0.88), (-0.055, 0.857)], 0.0, 0.5, zinc)
    for k in range(6):
        z = -0.18 + 0.072 * k
        it.rod((-0.04, 0.862, z), (0.57, 0.884, z), 0.01, "#8d969c", wide=0.016)
    # the tap on the back boards
    it.cylz(-0.31, -0.17, 0.12, 0.034, 1.07, BRASS)
    it.poly("x", arc(-0.112, 1.026, 0.058, 0.03, 0, 92, 5), -0.31, 0.028, BRASS)
    it.cyl(-0.31, -0.068, 0.032, 0.032, 0.98, 0.05, BRASS)
    it.box(-0.31, -0.15, 0.09, 0.018, 1.082, 0.016, BRASS)
    # clean tools dry on the board, a brush hangs behind
    it.rod((0.12, 0.89, 0.06), (0.28, 0.913, 0.02), 0.026, ASH)
    it.rod((0.27, 0.912, 0.022), (0.33, 0.892, 0.007), 0.012, STEEL_DARK)
    it.poly("y", [(0.32, -0.03), (0.32, 0.045), (0.41, 0.03), (0.46, -0.005), (0.41, -0.04)], 0.882, 0.012, STEEL)
    it.cyl(0.25, -d / 2 + 0.05, 0.022, 0.022, 1.12, 0.2, ASH)
    it.box(0.25, -d / 2 + 0.05, 0.06, 0.03, 1.0, 0.13, ASH)
    it.box(0.25, -d / 2 + 0.077, 0.05, 0.03, 1.005, 0.12, "#c9a464")
    it.lathe(0.32, 0.02, 0.3, 0.3, 0.252, 0.26, GREEN, [[0, 0], [0.74, 0], [1, 1], [0.92, 1], [0.7, 0.2], [0, 0.2]])
    it.s_rect(0, 0, w, d)
    it.s_rect(-0.31, 0.01, 0.46, 0.4)
    for k in range(4):
        it.s_line(0.0, -0.15 + 0.1 * k, 0.55, -0.15 + 0.1 * k)
    return finish(it, ["outdoor sink", "potting sink", "vegetable washing", "zinc", "garden tap"], {"wood": (OAK, "wood"), "metal": (zinc, "metal")}, ("garden", "terrace"), surface=True)


def tool_items() -> list[Item]:
    """Ideas 271 to 300, in the list's order."""
    return [
        robot_garage(), reference_station(), reel_mower(), strimmer_wall(), lawn_edger(), scarifier(), spreader(), spike_roller(), pole_trimmer(), backpack_blower(),
        wheelbarrow(), tipping_cart(), tool_rack(), kneeler(), trug(), soil_sieve(), bulb_planter(), fruit_picker(), tripod_ladder(), tool_board(),
        tumbler(), wormery(), leaf_cage(), shredder(), waste_sack(), log_splitter(), sawhorse(), lawn_sweeper(), boot_scraper(), washing_station(),
    ]
