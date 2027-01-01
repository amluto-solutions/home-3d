"""Add the furniture round's new types (#631) to the bundled packs amluto.kitchen-bath and amluto.devices.

    python tools/gen_types26.py

Our own designs from boxes, cylinders, spheres, lathes, rounded boxes and poly parts, at true UK sizes. Where the
library was thin (see the 9 Dec 2026 research):

* amluto.kitchen-bath/bath: toilets (close-coupled, compact cloakroom, back-to-wall with a WC unit, wall-hung with a
  frame boxing, high-level cistern), bidets (floor-standing, wall-hung), baths (plain with a panel 1500/1600/1700,
  P-shaped and L-shaped shower baths left and right, freestanding double-ended and roll-top, corner 1200/1350). The
  shapes follow the bathroom kit (frontend/src/kits/bathroom/build.ts: the WC pan, the cistern housing, the bath's
  plinth, panel, rim and bowl, the P-shaped outline, the corner bath's outline), so a library item looks like the kit's.
* amluto.kitchen-bath/appliance: tall fridge freezers 55 and 60 cm (50/50 and 70/30), an integrated fridge freezer in
  a tall housing, a tall larder fridge and a tall freezer; freestanding cookers 50, 55 and 60 cm (electric and gas,
  one with an eye-level grill); slimline 45 cm dishwashers (freestanding and integrated), a tabletop dishwasher, a
  freestanding washer-dryer and a heat pump tumble dryer.
* amluto.devices/heating: a system boiler, a heat-only (regular) boiler and a back boiler unit behind a gas fire.

Live parts (docs/packs.md): fridge doors open with a door contact and light the inside while open; oven doors fold
down and the oven light shines while the oven is on; hob rings glow red (electric) or gas flames flicker blue while the
hob is on; dishwashers and washers open their door, show a running light (the integrated dishwasher a spot on the
floor) and turn the drum; boilers show their burner light, the back boiler's fire flickers. Every electric item has
realistic `watts`.

The generator writes only its own item files, by id (`add_items`); the packs' other items stay as they are.
"""

from __future__ import annotations

import math

from gen_festive import FI
from pack_builder import add_items

BAD: list[str] = []

WHITE = "white"
METAL = "metal"
DARK = "dark"
GLASS = "glass"
WOOD = "wood"
BODY = "body"
BOWL = "#dfe4e7"  # the inside of a bowl or a tub (the bathroom kit's)
SHADOW = "#3a3f44"  # a recessed plinth (the bathroom kit's)
CHROME = "#c9d0d6"
LINER = "#eef1f3"  # the white plastic liner inside a fridge
FRIDGE_LIGHT = "#fff3d6"
OVEN_LIGHT = "#ffb35c"
RING_RED = "#ff4a2a"
FLAME_BLUE = "#4aa8ff"
LED_BLUE = "#7fe3ff"
LED_GREEN = "#3ddc84"
FLOOR_SPOT = "#ff3b30"
FLAME = "#ff8c1a"
ENAMEL = "#23272b"
CERAMIC = "#15181b"
BRASS = "#b08d57"


class T(FI):
    """An item that refuses a part sticking out of its box (the builder would clamp it quietly)."""

    def p(self, shape, cx, cz, w, d, y, h, color, **kw):  # type: ignore[override]
        eps = 0.0015
        if abs(cx) + w / 2 > self.W / 2 + eps or abs(cz) + d / 2 > self.D / 2 + eps or y < -eps or y + h > self.H + eps:
            BAD.append(f"{self.id}: part {shape} x={cx:.3f} z={cz:.3f} w={w:.3f} d={d:.3f} y={y:.3f} h={h:.3f} leaves the box ({self.W}x{self.D}x{self.H})")
        super().p(shape, cx, cz, w, d, y, h, color, **kw)

    # ---- corner helpers: x0..x1 across, y0..y1 up, z0..z1 in depth (front +z), metres from the item's middle

    def bx(self, x0, x1, y0, y1, z0, z1, color, **kw):
        self.p("box", (x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0, y0, y1 - y0, color, **kw)

    def rb(self, x0, x1, y0, y1, z0, z1, color, rnd=0.2, **kw):
        self.p("rbox", (x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0, y0, y1 - y0, color, round=rnd, **kw)

    def ball(self, x0, x1, y0, y1, z0, z1, color, **kw):
        self.p("sphere", (x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0, y0, y1 - y0, color, **kw)

    def turned(self, x0, x1, y0, y1, z0, z1, color, profile, **kw):
        self.p("lathe", (x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0, y0, y1 - y0, color, profile=profile, **kw)

    def post(self, cx, cz, dia, y0, y1, color, **kw):
        self.p("cyl", cx, cz, dia, dia, y0, y1 - y0, color, **kw)

    def cylx(self, x0, x1, cz, dia, yc, color, **kw):
        self.p("cyl", (x0 + x1) / 2, cz, x1 - x0, dia, yc - dia / 2, dia, color, axis="x", **kw)

    def cylz(self, cx, z0, z1, dia, yc, color, **kw):
        self.p("cyl", cx, (z0 + z1) / 2, dia, z1 - z0, yc - dia / 2, dia, color, axis="z", **kw)

    def plate(self, pts, y0, y1, color, **kw):
        """A plan outline (x, z in metres) pushed up from y0 to y1 (a poly part along y)."""
        pts = dedupe(pts)
        from gen_festive import assert_simple

        assert_simple(pts)
        xs = [p[0] for p in pts]
        zs = [p[1] for p in pts]
        x0, x1, z0, z1 = min(xs), max(xs), min(zs), max(zs)
        cx, cz = (x0 + x1) / 2, (z0 + z1) / 2
        sw, sd = max(x1 - x0, 0.004), max(z1 - z0, 0.004)
        fr = [[round((x - cx) / sw, 4), round((z - cz) / sd, 4)] for x, z in pts]
        self.p("poly", cx, cz, sw, sd, y0, y1 - y0, color, axis="y", pts=fr, **kw)


def dedupe(pts):
    out = []
    for p in pts:
        q = out[-1] if out else pts[-1]
        if math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-4:
            out.append(p)
    return out


def arc(c, r, a0, a1, n):
    return [(c[0] + r * math.cos(a0 + (a1 - a0) * i / n), c[1] + r * math.sin(a0 + (a1 - a0) * i / n)) for i in range(n + 1)]


def rounded(x0, x1, z0, z1, r):
    """A rounded rectangle in plan, its corners r round (the bathroom kit's), 20 points."""
    rr = max(0.002, min(r, (x1 - x0) / 2 - 0.001, (z1 - z0) / 2 - 0.001))
    h = math.pi / 2
    return [
        *arc((x1 - rr, z0 + rr), rr, -h, 0, 4),
        *arc((x1 - rr, z1 - rr), rr, 0, h, 4),
        *arc((x0 + rr, z1 - rr), rr, h, 2 * h, 4),
        *arc((x0 + rr, z0 + rr), rr, 2 * h, 3 * h, 4),
    ]


def meta(it: T, rooms, tags, **extra) -> T:
    m: dict = {"room": rooms, "tags": [t for t in tags if len(t) <= 30][:12]}
    m.update(extra)
    it.meta = m
    return it


KB: list[T] = []  # amluto.kitchen-bath
DEV: list[T] = []  # amluto.devices

WC_ROOMS = ["bath", "ensuite", "cloakroom"]
BATH_ROOMS = ["bath", "ensuite"]


# ================================================================================================================ WCs


def pan(it: T, z0: float, z1: float, hung: bool, hw: float = 0.18, seat: str = WHITE) -> None:
    """A WC pan with its seat and lid down (the bathroom kit's pan), from z0 (its back) to z1 (its front), round x = 0."""
    if hung:
        it.bx(-0.16, 0.16, 0.24, 0.32, z0, z0 + 0.14, WHITE, edges="faint")
    else:
        # the foot: wider on the floor, narrowing up into the bowl
        it.p("loft", 0, z0 + 0.14, 0.2, 0.26, 0, 0.24, WHITE, tx=0, tz=z0 + 0.13, tw=0.16, td=0.2, edges="faint")
    it.ball(-hw, hw, 0.26 if hung else 0.2, 0.4, z0, z1, WHITE, edges="faint")
    it.rb(-(hw - 0.01), hw - 0.01, 0.31, 0.4, z0, z0 + 0.12, WHITE, 0.3, edges="faint")
    it.ball(-(hw + 0.005), hw + 0.005, 0.395, 0.43, z0 + 0.02, z1 + 0.005, seat, edges="faint")
    # the seat's hinge posts
    for s in (-1, 1):
        it.bx(s * 0.07 - 0.012, s * 0.07 + 0.012, 0.4, 0.425, z0 + 0.03, z0 + 0.06, CHROME)


def wc_symbol(it: T, z0: float, z1: float, hw: float, back: float) -> None:
    D = it.D
    it.symbol = [
        {"shape": "rect", "x": 0, "z": round((-D / 2 + back / 2) / D, 4), "w": 1, "d": round(back / D, 4)},
        {"shape": "circle", "x": 0, "z": round(((z0 + z1) / 2 + 0.04) / D, 4), "r": round(hw / min(it.W, D), 4)},
    ]


def wc_close_coupled(compact: bool) -> None:
    W, D, H = (0.36, 0.6, 0.76) if compact else (0.4, 0.66, 0.81)
    iid = "toilet_compact" if compact else "toilet_close_coupled"
    name = "Toilet, compact cloakroom" if compact else "Toilet, close-coupled"
    it = T(iid, name, (W, D, H), "bath")
    b = -D / 2
    ch = 0.17 if compact else 0.19  # the cistern's half width
    top = H - 0.025
    it.rb(-ch, ch, 0.4 if compact else 0.42, top - 0.02, b + 0.015, b + (0.165 if compact else 0.19), WHITE, 0.12, edges="faint")
    it.bx(-(ch + 0.01), ch + 0.01, top - 0.02, top, b + 0.01, b + (0.175 if compact else 0.2), WHITE, edges="faint")
    it.post(0, b + 0.09, 0.05, top, H, CHROME)
    z0, z1 = b + (0.15 if compact else 0.17), D / 2 - 0.006
    pan(it, z0, z1, False, 0.165 if compact else 0.18)
    wc_symbol(it, z0, z1, 0.165 if compact else 0.18, 0.18)
    meta(it, WC_ROOMS, ["toilet", "wc", "close coupled", "loo", "cistern", "short projection" if compact else "dual flush", "cloakroom"],
         family="toilet", variant={"en": "Compact" if compact else "Close-coupled"})
    KB.append(it)


def wc_back_to_wall(width: int) -> None:
    W, D, H = width / 1000, 0.72, 0.882
    it = T(f"toilet_back_to_wall_{width}", f"Toilet, back-to-wall with WC unit {width}", (W, D, H), "bath")
    b, x0, x1 = -D / 2, -W / 2, W / 2
    # the unit: its carcass on a recessed plinth, its top, the flush button in the top (the kit's housing)
    it.bx(x0 + 0.01, x1 - 0.01, 0, 0.08, b, b + 0.17, DARK)
    it.bx(x0, x1, 0.08, 0.85, b, b + 0.2, BODY, edges="faint")
    it.bx(x0 + 0.004, x1 - 0.004, 0.1, 0.83, b + 0.2, b + 0.203, BODY, edges="faint")
    it.bx(x0, x1, 0.85, 0.875, b, b + 0.22, WOOD, edges="faint")
    it.post(0, b + 0.1, 0.06, 0.875, H, CHROME)
    z0, z1 = b + 0.2, D / 2 - 0.006
    pan(it, z0, z1, False)
    wc_symbol(it, z0, z1, 0.18, 0.22)
    meta(it, WC_ROOMS, ["toilet", "wc", "back to wall", "btw", "wc unit", "concealed cistern", "toilet unit", "loo"],
         family="toilet", variant={"en": f"Back-to-wall {width}"}, colors={"body": "#c9c2b6"},
         role_names={"body": "fronts", "wood": "top", "white": "main"})
    KB.append(it)


def wc_wall_hung() -> None:
    W, D, H = 0.55, 0.72, 1.0
    it = T("toilet_wall_hung", "Toilet, wall-hung with frame", (W, D, H), "bath")
    b = -D / 2
    # the boxing round the frame, tiled like the wall, with a shelf top and the dual flush plate on its front
    it.bx(-W / 2, W / 2, 0, H - 0.02, b, b + 0.2, "#d6d2ca", edges="faint")
    it.bx(-W / 2, W / 2, H - 0.02, H, b, b + 0.215, "#e9e6e0", edges="faint")
    it.bx(-0.12, 0.12, 0.8, 0.95, b + 0.2, b + 0.206, CHROME)
    it.bx(-0.11, -0.005, 0.81, 0.94, b + 0.206, b + 0.209, METAL)
    it.bx(0.005, 0.11, 0.81, 0.94, b + 0.206, b + 0.209, METAL)
    z0, z1 = b + 0.2, D / 2 - 0.006
    pan(it, z0, z1, True)
    wc_symbol(it, z0, z1, 0.18, 0.2)
    meta(it, WC_ROOMS, ["toilet", "wc", "wall hung", "wall mounted", "rimless", "concealed cistern", "frame", "flush plate", "loo"],
         family="toilet", variant={"en": "Wall-hung"}, role_names={"white": "main"})
    KB.append(it)


def wc_high_level() -> None:
    W, D, H = 0.46, 0.58, 2.1
    it = T("toilet_high_level", "Toilet, high-level cistern", (W, D, H), "bath")
    b = -D / 2
    z0, z1 = b + 0.06, D / 2 - 0.006
    pan(it, z0, z1, False, seat=WOOD)
    # the flush pipe down the wall into the back of the pan
    it.post(0, b + 0.035, 0.038, 0.36, 1.88, CHROME)
    it.cylz(0, b + 0.016, b + 0.09, 0.04, 0.36, CHROME)
    # the cistern on its brackets, its lid, lever, chain and pull
    for s in (-1, 1):
        it.p("loft", s * 0.15, b + 0.09, 0.03, 0.18, 1.74, 0.14, DARK, tx=s * 0.15, tz=b + 0.09, tw=0.03, td=0.02)
        it.bx(s * 0.15 - 0.015, s * 0.15 + 0.015, 1.86, 1.88, b, b + 0.19, DARK)
    it.rb(-0.21, 0.21, 1.88, 2.06, b + 0.005, b + 0.2, WHITE, 0.1, edges="faint")
    it.bx(-0.225, 0.225, 2.06, 2.1, b, b + 0.215, WOOD, edges="faint")
    it.bx(0.12, 0.215, 1.99, 2.005, b + 0.19, b + 0.205, CHROME)
    it.post(0.205, b + 0.198, 0.006, 1.32, 1.995, CHROME)
    it.p("lathe", 0.205, b + 0.198, 0.032, 0.032, 1.2, 0.12, WOOD, profile=[[0, 0], [0.7, 0.05], [1, 0.4], [0.6, 0.9], [0.3, 1], [0, 1]])
    wc_symbol(it, z0, z1, 0.18, 0.06)
    meta(it, WC_ROOMS, ["toilet", "wc", "high level", "victorian", "traditional", "pull chain", "cistern", "period", "loo"],
         family="toilet", variant={"en": "High-level cistern"}, role_names={"white": "main", "wood": "seat", "dark": "frame"})
    KB.append(it)


def monobloc(it: T, z: float, y: float, reach: float = 0.1, tall: float = 0.13) -> None:
    """A monobloc mixer on a deck at height y (the kit's monoTap): its base, body, spout and lever."""
    it.post(0, z, 0.044, y, y + 0.02, CHROME)
    it.post(0, z, 0.03, y + 0.02, y + tall, CHROME)
    it.p("loft", 0, z + 0.01, 0.022, 0.02, y + tall - 0.03, 0.02, CHROME, tx=0, tz=z + reach, tw=0.018, td=0.016)
    it.bx(-0.006, 0.006, y + tall - 0.005, y + tall + 0.012, z - 0.05, z, CHROME)


BOWL_PROFILE = [[0, 0], [0.62, 0], [0.86, 0.45], [1, 0.95], [1, 1], [0.86, 1], [0.7, 0.55], [0.4, 0.35], [0, 0.35]]


def bidet(hung: bool) -> None:
    W, D, H = 0.36, (0.54 if hung else 0.56), 0.56
    iid = "bidet_wall_hung" if hung else "bidet"
    it = T(iid, "Bidet, wall-hung" if hung else "Bidet", (W, D, H), "bath")
    b = -D / 2
    if hung:
        it.bx(-0.15, 0.15, 0.24, 0.32, b, b + 0.14, WHITE, edges="faint")
    else:
        it.p("loft", 0, b + 0.18, 0.2, 0.26, 0, 0.24, WHITE, tx=0, tz=b + 0.17, tw=0.16, td=0.2, edges="faint")
    it.turned(-0.175, 0.175, 0.2 if not hung else 0.24, 0.4, b + 0.04, D / 2, WHITE, BOWL_PROFILE, edges="faint")
    # the deck at the back for the tap
    it.rb(-0.13, 0.13, 0.34, 0.405, b, b + 0.15, WHITE, 0.3, edges="faint")
    monobloc(it, b + 0.09, 0.405)
    it.symbol = [{"shape": "rect", "x": 0, "z": round((b + 0.075) / D, 4), "w": 0.72, "d": round(0.15 / D, 4)},
                 {"shape": "circle", "x": 0, "z": round(0.06 / D, 4), "r": 0.46}]
    meta(it, WC_ROOMS, ["bidet", "wall hung" if hung else "floor standing", "monobloc", "sanitaryware", "bathroom suite"],
         family="bidet", variant={"en": "Wall-hung" if hung else "Floor-standing"})
    KB.append(it)


# ================================================================================================================ baths

TOP = 0.55  # a bath's rim (the kit's SIZES.bathTop)


def bath_taps(it: T, xt: float, zt: float, dirx: int, shower: bool = False) -> None:
    """Deck taps at a bath's end: two pillars across the bath with a mixer spout into it (a shower mixer when asked)."""
    for dz in (-0.09, 0.09):
        it.post(xt, zt + dz, 0.034, TOP, TOP + 0.08, CHROME)
        it.ball(xt - 0.024, xt + 0.024, TOP + 0.075, TOP + 0.105, zt + dz - 0.024, zt + dz + 0.024, CHROME)
    it.cylz(xt, zt - 0.09, zt + 0.09, 0.03, TOP + 0.06, CHROME)
    it.bx(min(xt, xt + dirx * 0.13), max(xt, xt + dirx * 0.13), TOP + 0.045, TOP + 0.068, zt - 0.012, zt + 0.012, CHROME)
    if shower:
        it.post(xt, zt + 0.0, 0.026, TOP + 0.075, TOP + 0.1, CHROME)


def bath_body(it: T, outline, inner, x_waste: float, z_waste: float) -> None:
    """The kit's bath: a recessed plinth, the panel, the rim and the bowl seen from above, with its waste."""
    it.plate([(x, min(z, max(-it.D / 2 + 0.05, z - 0.05))) for x, z in outline], 0, 0.05, SHADOW)
    it.plate(outline, 0.05, TOP - 0.04, WHITE, edges="faint")
    it.plate(outline, TOP - 0.04, TOP, WHITE, edges="faint")
    it.plate(inner, TOP, TOP + 0.003, BOWL)
    it.post(x_waste, z_waste, 0.05, TOP + 0.003, TOP + 0.005, CHROME)


def bath_panel(length: int) -> None:
    L, s = length / 1000, 0.7
    it = T(f"bath_panel_{length}", f"Bath {length} with panel", (L, s, 0.66), "bath")
    x0, x1, b, f = -L / 2, L / 2, -s / 2, s / 2
    outline = [(x0, b), (x1, b), (x1, f), (x0, f)]
    inner = rounded(x0 + 0.08, x1 - 0.08, b + 0.08, f - 0.08, 0.2)
    bath_body(it, outline, inner, x0 + 0.2, 0)
    # the panel's front: a recessed line where it meets the end panel
    it.bx(x0 + 0.004, x1 - 0.004, 0.06, TOP - 0.05, f - 0.003, f, WHITE, edges="faint")
    bath_taps(it, x0 + 0.07, 0, 1)
    it.symbol = [{"shape": "rect", "x": 0, "z": 0, "w": 1, "d": 1}, {"shape": "rect", "x": 0, "z": 0, "w": round((L - 0.16) / L, 4), "d": round((s - 0.16) / s, 4)}]
    meta(it, BATH_ROOMS, ["bath", "straight bath", "bath panel", "acrylic bath", "single ended", "bathtub"],
         family="bath_panel", variant={"en": str(length)})
    KB.append(it)


def shower_screen(it: T, xe: float, dirx: int, zs: float, length: float, p_shape: bool) -> None:
    """A glass bath screen on the front rim from the tap end, a slide rail with its hand shower on the wall, a hose."""
    b = -it.D / 2
    xr = xe + dirx * 0.35
    it.bx(xr - 0.012, xr + 0.012, 1.05, 1.95, b + 0.03, b + 0.05, CHROME)
    for y in (1.05, 1.95):
        it.bx(xr - 0.02, xr + 0.02, y - 0.02, y + 0.02, b + 0.008, b + 0.05, CHROME)
    it.ball(xr - 0.05, xr + 0.05, 1.77, 1.87, b + 0.05, b + 0.08, CHROME)
    it.post(xr - dirx * 0.1, b + 0.035, 0.012, TOP, 1.05, CHROME)
    xs0, xs1 = xe + dirx * 0.02, xe + dirx * length
    it.bx(min(xs0, xs1), max(xs0, xs1), TOP + 0.005, TOP + 1.45, zs - 0.004, zs + 0.004, GLASS, edges="faint")
    it.bx(min(xs0, xs1), max(xs0, xs1), TOP + 1.44, TOP + 1.46, zs - 0.008, zs + 0.008, CHROME)
    # the hinge channel on the wall end
    xw = min(xs0, xs1) if dirx > 0 else max(xs0, xs1) - 0.015
    it.bx(xw, xw + 0.015, TOP + 0.005, TOP + 1.45, zs - 0.012, zs + 0.012, CHROME)
    if p_shape:
        # the curved end of a P-shaped screen as a short pane turned 45 degrees
        it.p("box", xs1 + dirx * 0.1, zs - 0.075, 0.2, 0.008, TOP + 0.005, 1.44, GLASS, rot=-dirx * 45, edges="faint")


def shower_bath(kind: str, side: str) -> None:
    L, s, n = 1.7, 0.85, 0.7
    H = TOP + 1.46
    shape = "P-shaped" if kind == "p" else "L-shaped"
    it = T(f"shower_bath_{kind}_{side}", f"Shower bath, {shape} 1700, {side}", (L, s, H), "bath")
    x0, x1, b = -L / 2, L / 2, -s / 2
    left = side == "left"
    xe, dirx = (x0, 1) if left else (x1, -1)
    if kind == "p":
        # the kit's P outline: the wide end s deep, curving in to n about a metre from its end
        curve = [(xe + dirx * (1.0 - 0.45 * t), b + n + (s - n) * math.sin(t * math.pi / 2)) for t in [k / 5 for k in range(6)]]
        icurve = [(xe + dirx * (0.94 - 0.42 * t), b + n - 0.07 + (s - n) * math.sin(t * math.pi / 2)) for t in [k / 5 for k in range(6)]]
        if left:
            outline = [(x0, b), (x1, b), (x1, b + n), *curve, (x0, b + s)]
            inner = [(x0 + 0.08, b + 0.08), (x1 - 0.08, b + 0.08), (x1 - 0.08, b + n - 0.07), *icurve, (x0 + 0.08, b + s - 0.08)]
        else:
            outline = [(x0, b), (x1, b), (x1, b + s), *reversed(curve), (x0, b + n)]
            inner = [(x0 + 0.08, b + 0.08), (x1 - 0.08, b + 0.08), (x1 - 0.08, b + s - 0.08), *reversed(icurve), (x0 + 0.08, b + n - 0.07)]
    else:
        k = 0.85  # the square shower end
        if left:
            outline = [(x0, b), (x1, b), (x1, b + n), (x0 + k, b + n), (x0 + k, b + s), (x0, b + s)]
            inner = [(x0 + 0.08, b + 0.08), (x1 - 0.08, b + 0.08), (x1 - 0.08, b + n - 0.08), (x0 + k - 0.08, b + n - 0.08), (x0 + k - 0.08, b + s - 0.08), (x0 + 0.08, b + s - 0.08)]
        else:
            outline = [(x0, b), (x1, b), (x1, b + s), (x1 - k, b + s), (x1 - k, b + n), (x0, b + n)]
            inner = [(x0 + 0.08, b + 0.08), (x1 - 0.08, b + 0.08), (x1 - 0.08, b + s - 0.08), (x1 - k + 0.08, b + s - 0.08), (x1 - k + 0.08, b + n - 0.08), (x0 + 0.08, b + n - 0.08)]
    bath_body(it, outline, inner, xe + dirx * 0.2, b + 0.3)
    bath_taps(it, xe + dirx * 0.07, b + 0.3, dirx, shower=True)
    shower_screen(it, xe, dirx, b + s - 0.06, 0.78 if kind == "p" else 0.82, kind == "p")
    pts = [[round(x / L, 4), round(z / s, 4)] for x, z in outline]
    it.symbol = [{"shape": "line", "x1": a[0], "z1": a[1], "x2": c[0], "z2": c[1]} for a, c in zip(pts, pts[1:] + pts[:1])]
    meta(it, BATH_ROOMS, ["shower bath", "p shaped bath" if kind == "p" else "l shaped bath", "bath screen", "bath", "shower over bath", side + " hand", "bathtub"],
         family=f"shower_bath_{kind}", variant={"en": f"1700 {side}"})
    KB.append(it)


def bath_freestanding() -> None:
    L, s, H = 1.7, 0.75, 0.88
    it = T("bath_freestanding_1700", "Freestanding bath 1700, double-ended", (L, s, H), "bath")
    x0, x1, z0, z1 = -L / 2, L / 2, -s / 2, s / 2
    it.plate(rounded(x0 + 0.06, x1 - 0.06, z0 + 0.06, z1 - 0.06, 0.25), 0, 0.05, SHADOW)
    it.plate(rounded(x0 + 0.03, x1 - 0.03, z0 + 0.03, z1 - 0.03, 0.29), 0.05, 0.22, WHITE, edges="faint")
    it.plate(rounded(x0, x1, z0, z1, 0.32), 0.22, 0.6, WHITE, edges="faint")
    it.plate(rounded(x0 + 0.06, x1 - 0.06, z0 + 0.06, z1 - 0.06, 0.26), 0.6, 0.603, BOWL)
    it.post(0, 0, 0.05, 0.603, 0.605, CHROME)
    # a tall deck mixer in the middle of the back rim
    zt = z0 + 0.03
    it.post(0, zt, 0.04, 0.6, 0.62, CHROME)
    it.post(0, zt, 0.028, 0.62, H - 0.02, CHROME)
    it.p("loft", 0, zt + 0.02, 0.024, 0.024, H - 0.06, 0.03, CHROME, tx=0, tz=zt + 0.16, tw=0.02, td=0.02)
    it.bx(-0.006, 0.006, H - 0.02, H, zt - 0.01, zt + 0.04, CHROME)
    it.symbol = [{"shape": "rect", "x": 0, "z": 0, "w": 1, "d": 1}, {"shape": "circle", "x": 0, "z": 0, "r": 0.04}]
    meta(it, BATH_ROOMS, ["freestanding bath", "double ended", "modern bath", "bath", "bathtub", "statement bath"],
         family="bath_freestanding", variant={"en": "Double-ended"})
    KB.append(it)


def bath_roll_top() -> None:
    L, s, H = 1.7, 0.76, 0.78
    it = T("bath_roll_top_1700", "Freestanding roll-top bath 1700", (L, s, H), "bath")
    x0, x1, z0, z1 = -L / 2, L / 2, -s / 2, s / 2
    # the claw feet: a leg and a ball, at each corner
    for sx in (-1, 1):
        for sz in (-1, 1):
            fx, fz = sx * (L / 2 - 0.2), sz * (s / 2 - 0.12)
            it.p("loft", fx, fz, 0.07, 0.07, 0.03, 0.12, BRASS, tx=fx - sx * 0.02, tz=fz - sz * 0.01, tw=0.05, td=0.05)
            it.ball(fx + sx * 0.005 - 0.035, fx + sx * 0.005 + 0.035, 0, 0.055, fz - 0.035, fz + 0.035, BRASS)
    # the tub: a rounded body narrowing to its base, the rolled rim, the bowl
    it.rb(x0 + 0.03, x1 - 0.03, 0.12, 0.65, z0 + 0.02, z1 - 0.02, WHITE, 0.5)
    it.rb(x0, x1, 0.61, 0.67, z0, z1, WHITE, 0.5, edges="faint")
    it.plate(rounded(x0 + 0.07, x1 - 0.07, z0 + 0.07, z1 - 0.07, 0.28), 0.67, 0.673, BOWL)
    # a telephone-style mixer at one end on the rim, its handset on the cradle
    xt = x0 + 0.06
    for dz in (-0.08, 0.08):
        it.post(xt, dz, 0.026, 0.67, 0.75, CHROME)
        it.post(xt, dz, 0.05, 0.75, 0.765, CHROME)
    it.cylz(xt, -0.08, 0.08, 0.028, 0.72, CHROME)
    it.bx(xt, xt + 0.12, 0.7, 0.72, -0.012, 0.012, CHROME)
    it.cylz(xt, -0.06, 0.06, 0.022, H - 0.012, CHROME)
    it.symbol = [{"shape": "rect", "x": 0, "z": 0, "w": 1, "d": 1}]
    meta(it, BATH_ROOMS, ["roll top bath", "freestanding bath", "claw feet", "victorian", "traditional", "cast iron", "bath", "bathtub"],
         family="bath_freestanding", variant={"en": "Roll-top"})
    KB.append(it)


def bath_corner(size: int) -> None:
    w = size / 1000
    it = T(f"bath_corner_{size}", f"Corner bath {size}", (w, w, 0.66), "bath")
    x0, b = -w / 2, -w / 2
    k = 0.5
    outline = [(x0, b), (x0 + w, b), (x0 + w, b + k), (x0 + k, b + w), (x0, b + w)]
    cx = x0 + 0.42 * w
    inner = rounded(cx - 0.3 * w, cx + 0.3 * w, b + 0.1, b + 0.1 + 0.58 * w, 0.25)
    bath_body(it, outline, inner, cx, b + 0.12)
    # taps in the back corner's deck, the spout into the bowl
    tx = x0 + 0.5 * w + 0.05
    for dx in (-0.09, 0.09):
        it.post(tx + dx, b + 0.07, 0.034, TOP, TOP + 0.08, CHROME)
        it.ball(tx + dx - 0.024, tx + dx + 0.024, TOP + 0.075, TOP + 0.105, b + 0.046, b + 0.094, CHROME)
    it.cylx(tx - 0.09, tx + 0.09, b + 0.07, 0.03, TOP + 0.06, CHROME)
    it.bx(tx - 0.012, tx + 0.012, TOP + 0.045, TOP + 0.068, b + 0.07, b + 0.18, CHROME)
    pts = [[round(x / w, 4), round(z / w, 4)] for x, z in outline]
    it.symbol = [{"shape": "line", "x1": a[0], "z1": a[1], "x2": c[0], "z2": c[1]} for a, c in zip(pts, pts[1:] + pts[:1])]
    meta(it, BATH_ROOMS, ["corner bath", "bath", "bathtub", "space saving", "acrylic bath"], family="bath_corner", variant={"en": str(size)})
    KB.append(it)


# ================================================================================================================ fridges


def feet(it: T, inset: float = 0.05) -> None:
    for s in (-1, 1):
        it.post(s * (it.W / 2 - inset), it.D / 2 - 0.1, 0.03, 0, 0.012, DARK, fix="wdh")


def fridge_shell(it: T, foot: float, door_d: float, colour: str) -> tuple[float, float, float]:
    """A hollow cabinet (back, sides, top and bottom) so an open door shows the inside. Returns (inside left, right, front)."""
    W, D, H = it.W, it.D, it.H
    b, fr = -D / 2, D / 2 - door_d - 0.026  # room for the handles in front of the doors
    t = 0.045
    it.bx(-W / 2, W / 2, foot, H, b, b + 0.03, colour)  # back
    it.bx(-W / 2 + 0.03, W / 2 - 0.03, foot + t, H - t, b + 0.03, b + 0.04, LINER)  # the liner's back
    for s in (-1, 1):
        it.bx(s * W / 2 - (t if s > 0 else 0), s * W / 2 + (t if s < 0 else 0), foot, H, b + 0.03, fr, colour, edges="faint")
    it.bx(-W / 2 + t, W / 2 - t, H - t, H, b + 0.03, fr, colour)  # top
    it.bx(-W / 2 + t, W / 2 - t, foot, foot + t, b + 0.03, fr, colour)  # bottom
    # the kick grille under the doors
    it.bx(-W / 2 + 0.03, W / 2 - 0.03, 0.012, foot, fr - 0.06, fr - 0.01, DARK)
    return -W / 2 + t, W / 2 - t, fr


def fridge_door(it: T, slot: str, y0: float, y1: float, fr: float, door_d: float, colour: str, hinge: str, bins: int) -> None:
    W = it.W
    open_ = {"slot": slot, "kind": "open", "hinge": hinge, "amount": 105}
    it.rb(-W / 2 + 0.002, W / 2 - 0.002, y0, y1, fr + 0.004, fr + 0.004 + door_d, colour, 0.12, edges="faint", bind=open_)
    # a long bar handle on the opening side
    hx = -W / 2 + 0.04 if hinge == "right" else W / 2 - 0.04
    hl = min(0.42, (y1 - y0) * 0.6)
    hy0 = y0 + 0.08 if y1 < it.H * 0.6 else y0 + 0.06
    if slot.startswith("freezer") or slot == "door_low":
        hy0, hy1 = y1 - 0.06 - hl, y1 - 0.06
    else:
        hy1 = hy0 + hl
    it.bx(hx - 0.011, hx + 0.011, hy0, hy1, fr + 0.004 + door_d, fr + 0.004 + door_d + 0.022, METAL, bind=open_)
    # door bins on its inside: hidden behind the door until it opens
    for k in range(bins):
        yb = y0 + (y1 - y0) * (0.18 + 0.62 * k / max(1, bins - 1)) if bins > 1 else y0 + (y1 - y0) * 0.4
        it.bx(-W / 2 + 0.07, W / 2 - 0.07, yb, yb + 0.07, fr - 0.06, fr + 0.003, LINER, edges="faint", bind=open_)


def fridge_inside(it: T, xl: float, xr: float, fr: float, y0: float, y1: float, shelves: int, crisper: bool, light: bool, slot: str) -> None:
    b = -it.D / 2 + 0.04
    lo = y0 + (0.2 if crisper else 0.02)
    for k in range(shelves):
        ys = lo + (y1 - lo - 0.12) * (k + 1) / (shelves + 0.6)
        it.bx(xl, xr, ys, ys + 0.006, b, fr - 0.08, GLASS, edges="faint")
    if crisper:
        it.bx(xl + 0.01, xr - 0.01, y0 + 0.01, y0 + 0.18, b + 0.02, fr - 0.075, GLASS, edges="faint")
        it.bx(xl, xr, y0 + 0.18, y0 + 0.186, b, fr - 0.075, GLASS)
    if light:
        it.bx(-0.07, 0.07, y1 - 0.03, y1, fr - 0.2, fr - 0.1, FRIDGE_LIGHT, bind={"slot": slot, "kind": "glow"})


def freezer_drawers(it: T, xl: float, xr: float, fr: float, y0: float, y1: float, n: int) -> None:
    b = -it.D / 2 + 0.06
    step = (y1 - y0) / n
    for k in range(n):
        ya = y0 + k * step + 0.01
        it.bx(xl + 0.01, xr - 0.01, ya, ya + step - 0.03, b, fr - 0.04, "#cfe3ee", edges="faint")


FRIDGE_TAGS = ["fridge freezer", "fridge", "freezer", "freestanding", "tall", "frost free", "cold"]


def fridge_freezer(width: int, split: str, colour: str = WHITE, suffix: str = "", label: str = "") -> None:
    W = width / 1000
    D, H = (0.63, 1.75 if split == "50_50" else 1.8) if width == 550 else (0.66, 1.85)
    sid = f"fridge_freezer_{width // 10}_{split}{suffix}"
    nice = "50/50" if split == "50_50" else "70/30"
    it = T(sid, f"Fridge freezer {width // 10} cm, {nice}{label}", (W, D, H), "appliance")
    foot, door_d = 0.07, 0.055
    feet(it)
    xl, xr, fr = fridge_shell(it, foot, door_d, colour)
    share = 0.5 if split == "50_50" else 0.3
    ym = foot + 0.045 + (H - foot - 0.09) * share  # the divider between the freezer (below) and the fridge
    it.bx(xl, xr, ym - 0.025, ym + 0.025, -D / 2 + 0.04, fr, colour)
    freezer_drawers(it, xl, xr, fr, foot + 0.045, ym - 0.025, 3 if split == "50_50" else 2)
    fridge_inside(it, xl, xr, fr, ym + 0.025, H - 0.045, 3 if split == "50_50" else 4, True, True, "fridge_door")
    fridge_door(it, "freezer_door", foot + 0.004, ym - 0.006, fr, door_d, colour, "right", 0)
    fridge_door(it, "fridge_door", ym + 0.006, H - 0.004, fr, door_d, colour, "right", 2 if split == "50_50" else 3)
    it.symbol = [{"shape": "rect", "x": 0, "z": 0, "w": 1, "d": 1}, {"shape": "line", "x1": -0.5, "z1": round(fr / D, 4), "x2": 0.5, "z2": round(fr / D, 4)}]
    meta(it, ["kitchen", "utility", "garage"], [*FRIDGE_TAGS, nice, f"{width // 10} cm"],
         family="fridge_freezer", variant={"en": f"{width // 10} cm {nice}{label}"}, electric=True, watts=110 if width == 550 else 120,
         slots=[{"id": "fridge_door", "kind": "contact", "name": {"en": "Fridge door"}}, {"id": "freezer_door", "kind": "contact", "name": {"en": "Freezer door"}}],
         )
    KB.append(it)


def tall_single(kind: str) -> None:
    W, D, H = 0.6, 0.66, 1.85 if kind == "larder" else 1.86
    it = T("larder_fridge_tall" if kind == "larder" else "freezer_tall", "Larder fridge, tall" if kind == "larder" else "Freezer, tall", (W, D, H), "appliance")
    foot, door_d = 0.07, 0.055
    feet(it)
    xl, xr, fr = fridge_shell(it, foot, door_d, WHITE)
    if kind == "larder":
        fridge_inside(it, xl, xr, fr, foot + 0.045, H - 0.045, 5, True, True, "door")
        bins = 4
    else:
        freezer_drawers(it, xl, xr, fr, foot + 0.045, H - 0.2, 6)
        it.bx(xl, xr, H - 0.2, H - 0.194, -D / 2 + 0.04, fr - 0.04, GLASS, edges="faint")
        it.bx(-0.07, 0.07, H - 0.075, H - 0.045, fr - 0.2, fr - 0.1, FRIDGE_LIGHT, bind={"slot": "door", "kind": "glow"})
        bins = 0
    fridge_door(it, "door", foot + 0.004, H - 0.004, fr, door_d, WHITE, "right", bins)
    it.symbol = [{"shape": "rect", "x": 0, "z": 0, "w": 1, "d": 1}, {"shape": "line", "x1": -0.5, "z1": round(fr / D, 4), "x2": 0.5, "z2": round(fr / D, 4)}]
    tags = ["larder fridge", "tall fridge", "fridge", "freestanding", "side by side", "no freezer", "cold"] if kind == "larder" else \
        ["tall freezer", "freezer", "upright freezer", "freestanding", "side by side", "frost free", "drawers"]
    meta(it, ["kitchen", "utility", "garage"], tags, family="tall_fridge", variant={"en": "Larder fridge" if kind == "larder" else "Freezer"},
         electric=True, watts=90 if kind == "larder" else 120, slots=[{"id": "door", "kind": "contact", "name": {"en": "Door"}}])
    KB.append(it)


def integrated_fridge_freezer() -> None:
    W, D, H = 0.6, 0.6, 2.15
    it = T("fridge_freezer_integrated_70_30", "Fridge freezer, integrated in a tall housing, 70/30", (W, D, H), "appliance")
    b, plinth, t = -D / 2, 0.15, 0.018
    fr = D / 2 - 0.042
    it.bx(-W / 2 + 0.003, W / 2 - 0.003, 0, plinth, b + 0.02, D / 2 - 0.08, DARK, fix="h")
    # the housing: back, sides, top, the fixed shelf under the top cupboard
    it.bx(-W / 2, W / 2, plinth, H, b, b + 0.02, WHITE)
    for s in (-1, 1):
        it.bx(s * W / 2 - (t if s > 0 else 0), s * W / 2 + (t if s < 0 else 0), plinth, H, b + 0.02, fr, WHITE, edges="faint")
    it.bx(-W / 2 + t, W / 2 - t, H - t, H, b + 0.02, fr, WHITE)
    ytop = plinth + 1.78  # the appliance's top; a cupboard above it
    it.bx(-W / 2 + t, W / 2 - t, ytop, ytop + t, b + 0.02, fr, WHITE)
    # the appliance inside: its liner, the divider, shelves, drawers and light
    xl, xr = -W / 2 + t + 0.03, W / 2 - t - 0.03
    it.bx(xl - 0.03, xr + 0.03, plinth, plinth + 0.04, b + 0.02, fr, LINER)
    it.bx(xl - 0.03, xr + 0.03, ytop - 0.04, ytop, b + 0.02, fr, LINER)
    it.bx(xl, xr, plinth + 0.04, ytop - 0.04, b + 0.02, b + 0.05, LINER)
    for s in (-1, 1):
        it.bx(s * (xr + 0.015) - 0.015, s * (xr + 0.015) + 0.015, plinth + 0.04, ytop - 0.04, b + 0.05, fr, LINER)
    ym = plinth + 0.04 + (ytop - plinth - 0.08) * 0.3
    it.bx(xl, xr, ym - 0.02, ym + 0.02, b + 0.05, fr, LINER)
    freezer_drawers(it, xl, xr, fr, plinth + 0.04, ym - 0.02, 3)
    fridge_inside(it, xl, xr, fr, ym + 0.02, ytop - 0.04, 4, True, True, "fridge_door")
    # the fronts: the top cupboard (fixed), the fridge and the freezer doors, each with a bar handle
    fd = 0.02
    it.bx(-W / 2 + 0.002, W / 2 - 0.002, ytop + 0.003, H - 0.002, fr, fr + fd, BODY, edges="faint")
    it.bx(W / 2 - 0.06, W / 2 - 0.04, ytop + 0.03, ytop + 0.16, fr + fd, fr + fd + 0.02, METAL, fix="wdh")
    for slot, y0, y1, bins in (("fridge_door", ym + 0.003, ytop - 0.002, 3), ("freezer_door", plinth + 0.003, ym - 0.003, 0)):
        op = {"slot": slot, "kind": "open", "hinge": "right", "amount": 110}
        it.bx(-W / 2 + 0.002, W / 2 - 0.002, y0, y1, fr, fr + fd, BODY, edges="faint", bind=op)
        hy = (y1 - 0.18, y1 - 0.04) if slot == "freezer_door" else (y0 + 0.04, y0 + 0.24)
        it.bx(-W / 2 + 0.04, -W / 2 + 0.06, hy[0], hy[1], fr + fd, fr + fd + 0.02, METAL, bind=op)
        for k in range(bins):
            yb = y0 + (y1 - y0) * (0.2 + 0.3 * k)
            it.bx(xl + 0.02, xr - 0.02, yb, yb + 0.07, fr - 0.06, fr - 0.002, LINER, edges="faint", bind=op)
    it.symbol = [{"shape": "rect", "x": 0, "z": 0, "w": 1, "d": 1}, {"shape": "line", "x1": -0.5, "z1": -0.5, "x2": 0.5, "z2": 0.5},
                 {"shape": "line", "x1": -0.5, "z1": 0.5, "x2": 0.5, "z2": -0.5}]
    meta(it, ["kitchen", "utility"], ["integrated fridge freezer", "built-in", "tall housing", "fridge freezer", "fitted kitchen", "70/30", "tall unit", "cold"],
         family="fridge_freezer", variant={"en": "Integrated 70/30"}, electric=True, watts=100,
         slots=[{"id": "fridge_door", "kind": "contact", "name": {"en": "Fridge door"}}, {"id": "freezer_door", "kind": "contact", "name": {"en": "Freezer door"}}],
         role_names={"body": "fronts", "white": "carcass"})
    KB.append(it)


# ================================================================================================================ cookers


def oven_door(it: T, slot: str, x0: float, x1: float, y0: float, y1: float, fr: float, colour: str) -> None:
    """An oven door that folds down, its window and its bar handle; the oven light behind the window."""
    op = {"slot": slot, "kind": "open", "hinge": "bottom", "amount": 88}
    gy0, gy1 = y0 + (y1 - y0) * 0.14, y1 - (y1 - y0) * 0.3
    # a frame round the window; the window itself is the oven's light behind it (dark while the oven is off): a bound
    # glass pane would draw opaque in the realistic look
    it.bx(x0, x1, y0, gy0, fr, fr + 0.03, colour, edges="faint", bind=op)
    it.bx(x0, x1, gy1, y1, fr, fr + 0.03, colour, edges="faint", bind=op)
    it.bx(x0, x0 + 0.05, gy0, gy1, fr, fr + 0.03, colour, bind=op)
    it.bx(x1 - 0.05, x1, gy0, gy1, fr, fr + 0.03, colour, bind=op)
    it.cylx(x0 + 0.04, x1 - 0.04, fr + 0.05, 0.018, y1 - (y1 - y0) * 0.13, METAL, bind=op)
    for s in (-1, 1):
        it.bx((x0 + x1) / 2 + s * ((x1 - x0) / 2 - 0.05) - 0.008, (x0 + x1) / 2 + s * ((x1 - x0) / 2 - 0.05) + 0.008, y1 - (y1 - y0) * 0.15, y1 - (y1 - y0) * 0.11,
               fr + 0.03, fr + 0.042, METAL, bind=op)
    # inside the oven: its lit cavity, seen through the glass (and when the door is down)
    it.bx(x0 + 0.05, x1 - 0.05, gy0, gy1, fr + 0.001, fr + 0.004, OVEN_LIGHT, bind={"slot": "oven", "kind": "glow"})
    it.bx(x0 + 0.05, x1 - 0.05, gy0 + 0.02, gy0 + 0.026, fr + 0.004, fr + 0.02, "#3b4046")


def cooker(width: int, fuel: str, eye_level: bool = False) -> None:
    W, D = width / 1000, 0.6
    H = 1.4 if eye_level else 0.9
    if eye_level:
        iid, name = "cooker_50_gas_eye_level_grill", "Gas cooker 50 cm with eye-level grill"
    else:
        iid = f"cooker_{width // 10}_{fuel}"
        name = f"{'Electric' if fuel == 'electric' else 'Gas'} cooker {width // 10} cm, double oven"
    it = T(iid, name, (W, D, H), "appliance")
    b, fr = -D / 2, D / 2 - 0.035
    colour = WHITE if width < 600 or eye_level else ("#2b2f33" if fuel == "gas" else METAL)
    top_y = 0.9 if fuel == "electric" else 0.886  # the pan supports stand on a gas hob
    # the body on its plinth, the storage drawer under the ovens
    it.bx(-W / 2 + 0.01, W / 2 - 0.01, 0, 0.02, b + 0.02, fr - 0.03, DARK, fix="h")
    it.bx(-W / 2, W / 2, 0.02, top_y - 0.02, b, fr - 0.03, colour, edges="faint")
    it.bx(-W / 2, W / 2, 0.02, 0.145, fr - 0.03, fr, colour)
    it.bx(-W / 2 + 0.01, W / 2 - 0.01, 0.025, 0.14, fr, fr + 0.025, colour, edges="faint")
    it.bx(-0.08, 0.08, 0.11, 0.125, fr + 0.025, fr + 0.035, METAL)
    # the ovens: a top oven and grill (small), the main oven (big)
    xm0, xm1 = -W / 2 + 0.005, W / 2 - 0.005
    oven_door(it, "main_oven_door", xm0, xm1, 0.145, 0.535, fr - 0.03, colour)
    oven_door(it, "top_oven_door", xm0, xm1, 0.545, 0.77, fr - 0.03, colour)
    # the control panel: hob knobs, oven knobs and a clock
    it.bx(-W / 2, W / 2, 0.78, top_y - 0.02, fr - 0.03, fr, colour, edges="faint")
    knobs = [-0.4, -0.27, -0.14, 0.14, 0.27, 0.4] if width >= 550 else [-0.4, -0.27, -0.14, 0.27, 0.4]
    for k in knobs:
        it.cylz(k * W, fr, fr + 0.03, 0.036, 0.84, METAL if colour != METAL else DARK)
    it.bx(-0.04, 0.04, 0.825, 0.855, fr - 0.001, fr + 0.003, LED_BLUE if fuel == "electric" else LED_GREEN, edges="faint")
    # the hob
    if fuel == "electric":
        it.bx(-W / 2, W / 2, top_y - 0.02, top_y - 0.004, b, D / 2, CERAMIC, edges="faint")
        rings = [(-0.18, -0.12, 0.18), (0.18, -0.12, 0.14), (-0.18, 0.14, 0.14), (0.18, 0.14, 0.18)]
        for rx, rz, dia in rings:
            x, dia = rx * W / 0.6, dia * W / 0.6
            it.post(x, rz, dia, top_y - 0.004, top_y - 0.002, "#2a2e33")
            it.post(x, rz, dia * 0.8, top_y - 0.002, top_y - 0.0005, RING_RED, bind={"slot": "hob", "kind": "glow"})
            it.post(x, rz, dia * 0.64, top_y - 0.0005, top_y, CERAMIC)
    else:
        it.bx(-W / 2, W / 2, top_y - 0.02, top_y - 0.008, b, D / 2, ENAMEL if colour != WHITE else "#e7e9ea", edges="faint")
        burners = [(-0.2, -0.12, 0.09), (0.2, -0.12, 0.07), (-0.2, 0.13, 0.07), (0.2, 0.13, 0.1)]
        for rx, rz, dia in burners:
            x = rx * W / 0.6
            it.post(x, rz, dia * 1.2, top_y - 0.008, top_y - 0.004, METAL)
            it.post(x, rz, dia * 0.92, top_y - 0.004, top_y - 0.0015, FLAME_BLUE, bind={"slot": "hob", "kind": "glow", "flicker": True})
            it.post(x, rz, dia * 0.8, top_y - 0.004, top_y, DARK)
        # the cast pan supports: two grids, each a frame of four bars
        for s in (-1, 1):
            gx0, gx1 = (-W / 2 + 0.02, -0.005) if s < 0 else (0.005, W / 2 - 0.02)
            it.bx(gx0, gx1, top_y, top_y + 0.012, b + 0.03, b + 0.045, DARK)
            it.bx(gx0, gx1, top_y, top_y + 0.012, D / 2 - 0.045, D / 2 - 0.03, DARK)
            it.bx((gx0 + gx1) / 2 - 0.007, (gx0 + gx1) / 2 + 0.007, top_y, top_y + 0.012, b + 0.03, D / 2 - 0.03, DARK)
    if eye_level:
        # the back panel and the grill on top of it, with the grill's own light through its glass
        it.bx(-W / 2, W / 2, top_y, 1.16, b, b + 0.03, colour, edges="faint")
        it.bx(-W / 2, W / 2, 1.16, H - 0.01, b, b + 0.32, colour, edges="faint")
        it.bx(-W / 2, W / 2, H - 0.01, H, b, b + 0.33, METAL)
        it.bx(-W / 2 + 0.05, W / 2 - 0.05, 1.19, 1.33, b + 0.323, b + 0.325, GLASS, edges="faint")
        it.bx(-W / 2 + 0.05, W / 2 - 0.05, 1.19, 1.33, b + 0.318, b + 0.3215, OVEN_LIGHT, bind={"slot": "oven", "kind": "glow"})
        it.bx(-0.1, 0.1, 1.17, 1.185, b + 0.322, b + 0.34, METAL)
    it.symbol = [{"shape": "rect", "x": 0, "z": 0, "w": 1, "d": 1}] + [
        {"shape": "circle", "x": round(sx * 0.35, 4), "z": round(sz, 4), "r": 0.15} for sx in (-1, 1) for sz in (-0.2, 0.22)]
    fuel_tags = ["electric cooker", "ceramic hob", "double oven"] if fuel == "electric" else ["gas cooker", "gas hob", "double oven"]
    if eye_level:
        fuel_tags = ["gas cooker", "eye level grill", "retro", "50 cm"]
    variant = "50 cm gas, eye-level grill" if eye_level else f"{width // 10} cm {fuel}"
    meta(it, ["kitchen"], ["cooker", "freestanding cooker", "oven", "hob", *fuel_tags, f"{width // 10} cm", "grill"],
         family="freestanding_cooker", variant={"en": variant}, electric=True,
         watts=(2500 if width < 600 else 3000) if fuel == "electric" else 100,
         slots=[{"id": "top_oven_door", "kind": "contact", "name": {"en": "Top oven door"}},
                {"id": "main_oven_door", "kind": "contact", "name": {"en": "Main oven door"}},
                {"id": "oven", "kind": "power", "name": {"en": "Oven (light while on)"}},
                {"id": "hob", "kind": "power", "name": {"en": "Hob (glows while on)"}}])
    KB.append(it)


# ================================================================================================================ dishwashers, laundry


def running_light(it: T, x: float, y: float, z: float, colour: str = LED_BLUE, size: float = 0.016) -> None:
    it.ball(x - size / 2, x + size / 2, y - size / 2, y + size / 2, z, z + 0.006, colour, bind={"slot": "running", "kind": "glow"})


def dishwasher_inside(it: T, xl: float, xr: float, y0: float, y1: float, b: float, fr: float) -> None:
    """The steel tub and its two racks with the cutlery tray, seen once the door folds down."""
    it.bx(xl, xr, y0, y1, b, b + 0.02, METAL)
    for yr, hgt in ((y0 + 0.05, 0.14), (y0 + (y1 - y0) * 0.55, 0.1)):
        it.bx(xl + 0.01, xr - 0.01, yr, yr + 0.008, b + 0.04, fr - 0.04, "#9aa3ab", edges="faint")
        it.bx(xl + 0.01, xr - 0.01, yr, yr + hgt, fr - 0.05, fr - 0.04, "#9aa3ab", edges="faint")
    it.bx(xl + 0.01, xr - 0.01, y1 - 0.06, y1 - 0.052, b + 0.04, fr - 0.04, "#b9c0c6", edges="faint")


def dishwasher_slim(integrated: bool) -> None:
    W, D, H = (0.45, 0.55, 0.82) if integrated else (0.45, 0.6, 0.85)
    iid = "dishwasher_slimline_45_integrated" if integrated else "dishwasher_slimline_45"
    it = T(iid, "Dishwasher, slimline 45 cm, integrated" if integrated else "Dishwasher, slimline 45 cm", (W, D, H), "appliance")
    b = -D / 2
    door_t = 0.02 if integrated else 0.045
    fr = D / 2 - door_t
    op = {"slot": "door", "kind": "open", "hinge": "bottom", "amount": 88}
    if integrated:
        it.bx(-W / 2 + 0.002, W / 2 - 0.002, 0, 0.1, b + 0.03, D / 2 - 0.07, DARK, fix="h")
        base, colour = 0.1, METAL
    else:
        for s in (-1, 1):
            it.post(s * (W / 2 - 0.04), D / 2 - 0.08, 0.03, 0, 0.012, DARK, fix="wdh")
        it.bx(-W / 2 + 0.01, W / 2 - 0.01, 0.012, 0.08, fr - 0.04, fr, DARK)
        base, colour = 0.012, WHITE
    t = 0.02
    # the hollow body: back, sides, a top (a worktop on the freestanding one), and the steel tub inside
    it.bx(-W / 2, W / 2, base, H, b, b + 0.02, colour)
    for s in (-1, 1):
        it.bx(s * W / 2 - (t if s > 0 else 0), s * W / 2 + (t if s < 0 else 0), base, H - 0.02, b + 0.02, fr, colour, edges="faint")
    it.bx(-W / 2, W / 2, H - 0.02 if not integrated else H - 0.03, H, b, fr if integrated else D / 2, WHITE if not integrated else METAL, edges="faint")
    floor_y = base + (0.07 if not integrated else 0.0)
    it.bx(-W / 2 + t, W / 2 - t, floor_y, floor_y + 0.02, b + 0.02, fr, METAL)
    dishwasher_inside(it, -W / 2 + t, W / 2 - t, floor_y + 0.02, H - 0.04, b + 0.02, fr)
    if integrated:
        # the kitchen front on the door, the controls along the door's top edge, the spot on the floor while it runs
        y0 = base + 0.003
        it.bx(-W / 2 + 0.002, W / 2 - 0.002, y0, H - 0.004, fr, D / 2, BODY, edges="faint", bind=op)
        it.post(0, D / 2 - 0.05, 0.035, 0, 0.002, FLOOR_SPOT, bind={"slot": "running", "kind": "glow"})
        role = {"body": "fronts"}
    else:
        it.bx(-W / 2 + 0.002, W / 2 - 0.002, 0.08, H - 0.1, fr, D / 2, WHITE, edges="faint", bind=op)
        it.bx(-W / 2 + 0.002, W / 2 - 0.002, H - 0.1, H - 0.022, fr, D / 2, WHITE, edges="faint", bind=op)
        it.bx(-W / 2 + 0.06, W / 2 - 0.06, H - 0.095, H - 0.088, D / 2 - 0.001, D / 2, DARK, bind=op)
        it.bx(-W / 2 + 0.02, -W / 2 + 0.14, H - 0.07, H - 0.045, D / 2 - 0.002, D / 2, "#1d2226", bind=op)
        for k in range(3):
            it.cylz(-W / 2 + 0.2 + 0.05 * k, D / 2 - 0.004, D / 2, 0.014, H - 0.058, METAL, bind=op)
        running_light(it, W / 2 - 0.04, H - 0.058, D / 2 - 0.006)
        role = {"white": "main"}
    # the door's steel inside, seen when it folds down
    it.bx(-W / 2 + t, W / 2 - t, base + 0.08, H - 0.04, fr - 0.004, fr, METAL, bind=op)
    it.symbol = [{"shape": "rect", "x": 0, "z": 0, "w": 1, "d": 1}, {"shape": "line", "x1": -0.5, "z1": round(fr / D, 4), "x2": 0.5, "z2": round(fr / D, 4)}]
    meta(it, ["kitchen", "utility"], ["dishwasher", "slimline", "45 cm", "integrated" if integrated else "freestanding", "10 place", "dish washer", "time on floor" if integrated else "eco"],
         family="dishwasher", variant={"en": "Slimline 45 integrated" if integrated else "Slimline 45"}, electric=True, watts=1900,
         slots=[{"id": "door", "kind": "contact", "name": {"en": "Door"}}, {"id": "running", "kind": "power", "name": {"en": "Running (power or switch)"}}],
         role_names=role)
    KB.append(it)


def dishwasher_tabletop() -> None:
    W, D, H = 0.55, 0.5, 0.44
    it = T("dishwasher_tabletop", "Dishwasher, tabletop", (W, D, H), "appliance")
    b, fr = -D / 2, D / 2 - 0.04
    op = {"slot": "door", "kind": "open", "hinge": "bottom", "amount": 88}
    for sx in (-1, 1):
        for sz in (-1, 1):
            it.post(sx * (W / 2 - 0.04), sz * (D / 2 - 0.06), 0.025, 0, 0.012, DARK, fix="wdh")
    t = 0.02
    it.bx(-W / 2, W / 2, 0.012, H, b, b + 0.02, WHITE)
    for s in (-1, 1):
        it.bx(s * W / 2 - (t if s > 0 else 0), s * W / 2 + (t if s < 0 else 0), 0.012, H - 0.02, b + 0.02, fr, WHITE, edges="faint")
    it.rb(-W / 2, W / 2, H - 0.02, H, b, D / 2 - 0.002, WHITE, 0.3, edges="faint")
    it.bx(-W / 2 + t, W / 2 - t, 0.012, 0.05, b + 0.02, fr, METAL)
    it.bx(-W / 2 + t, W / 2 - t, 0.05, H - 0.03, b + 0.02, b + 0.035, METAL)
    it.bx(-W / 2 + t + 0.01, W / 2 - t - 0.01, 0.07, 0.078, b + 0.05, fr - 0.03, "#9aa3ab", edges="faint")
    it.bx(-W / 2 + t + 0.01, W / 2 - t - 0.01, 0.07, 0.2, fr - 0.04, fr - 0.03, "#9aa3ab", edges="faint")
    # the door (its right part is the control panel, fixed), the window, handle, buttons and the running light
    xd = W / 2 - 0.12
    it.rb(-W / 2 + 0.002, xd, 0.015, H - 0.025, fr, D / 2, WHITE, 0.1, edges="faint", bind=op)
    it.bx(-W / 2 + 0.06, xd - 0.05, 0.1, H - 0.11, D / 2 - 0.001, D / 2, GLASS, edges="faint", bind=op)
    it.bx(-W / 2 + 0.08, xd - 0.07, H - 0.07, H - 0.05, D / 2 - 0.002, D / 2, DARK, bind=op)
    it.bx(-W / 2 + t, xd, 0.06, H - 0.04, fr - 0.004, fr, METAL, bind=op)
    it.rb(xd + 0.003, W / 2 - 0.002, 0.015, H - 0.025, fr, D / 2, "#e4e7ea", 0.1, edges="faint")
    for k in range(4):
        it.cylz(xd + 0.06, D / 2 - 0.006, D / 2, 0.016, 0.12 + 0.05 * k, METAL)
    it.bx(xd + 0.02, W / 2 - 0.02, H - 0.1, H - 0.06, D / 2 - 0.002, D / 2, "#1d2226")
    running_light(it, xd + 0.06, H - 0.08, D / 2 - 0.006)
    meta(it, ["kitchen", "utility"], ["dishwasher", "tabletop", "countertop dishwasher", "compact", "6 place", "dish washer"],
         family="dishwasher", variant={"en": "Tabletop"}, electric=True, watts=1300, mount="surface",
         slots=[{"id": "door", "kind": "contact", "name": {"en": "Door"}}, {"id": "running", "kind": "power", "name": {"en": "Running (power or switch)"}}],
         role_names={"white": "main"})
    KB.append(it)


def front_loader(iid: str, name: str, D: float, family: str, variant: str, watts: int, tags: list[str], heat_pump: bool = False) -> None:
    W, H = 0.6, 0.85
    it = T(iid, name, (W, D, H), "appliance")
    b, fr = -D / 2, D / 2 - 0.01
    door = {"slot": "door", "kind": "open", "hinge": "left", "amount": 100}
    spin = {"slot": "running", "kind": "spin", "axis": "z", "amount": 45}
    for sx in (-1, 1):
        for sz in (-1, 1):
            it.post(sx * (W / 2 - 0.05), sz * (D / 2 - 0.05), 0.035, 0, 0.015, DARK, fix="wdh")
    it.rb(-W / 2, W / 2, 0.015, H, b, fr, WHITE, 0.03)
    # the control strip: the drawer (a water tank on a heat pump dryer), the dial, the display, the running light
    it.bx(-W / 2 + 0.01, W / 2 - 0.01, H - 0.11, H - 0.01, fr - 0.002, fr + 0.004, WHITE, edges="faint")
    it.bx(-W / 2 + 0.02, -W / 2 + 0.19, H - 0.1, H - 0.025, fr + 0.004, fr + 0.01, "#dfe3e6" if heat_pump else METAL, edges="faint")
    it.cylz(0.17, fr + 0.004, fr + 0.01, 0.06, H - 0.06, METAL)
    it.bx(-0.07, 0.07, H - 0.08, H - 0.045, fr + 0.004, fr + 0.006, "#1d2226")
    running_light(it, 0.25, H - 0.06, fr + 0.004, LED_GREEN, 0.014)
    # the drum behind the door: its rim and the paddles that turn while it runs
    yc = 0.39
    it.cylz(0, fr - 0.012, fr + 0.003, 0.36, yc, METAL, edges="faint")
    it.cylz(0, fr - 0.009, fr + 0.004, 0.32, yc, DARK, edges="faint", bind=spin)
    it.bx(-0.145, 0.145, yc - 0.008, yc + 0.008, fr + 0.003, fr + 0.0045, METAL, bind=spin)
    it.bx(-0.008, 0.008, yc - 0.145, yc + 0.145, fr + 0.003, fr + 0.0045, METAL, bind=spin)
    # the round door: its ring and its glass
    it.cylz(0, fr, fr + 0.01, 0.4, yc, CHROME if not heat_pump else "#3b4046", bind=door)
    it.cylz(0, fr + 0.002, fr + 0.01, 0.3, yc, GLASS, bind=door)
    it.bx(0.17, 0.2, yc - 0.04, yc + 0.04, fr + 0.004, fr + 0.01, METAL, bind=door)
    # the service flap at the foot
    it.bx(-W / 2 + 0.03, -W / 2 + 0.13, 0.04, 0.1, fr - 0.001, fr + 0.003, WHITE, edges="faint")
    it.symbol = [{"shape": "rect", "x": 0, "z": 0, "w": 1, "d": 1}, {"shape": "circle", "x": 0, "z": 0.2, "r": 0.3}]
    meta(it, ["utility", "kitchen", "bath", "garage"], tags, family=family, variant={"en": variant}, electric=True, watts=watts,
         slots=[{"id": "door", "kind": "contact", "name": {"en": "Door"}}, {"id": "running", "kind": "power", "name": {"en": "Running (power or switch)"}}])
    KB.append(it)


# ================================================================================================================ boilers


def wall_boiler(kind: str) -> None:
    system = kind == "system"
    W, D, H = (0.4, 0.3, 0.72) if system else (0.39, 0.29, 0.66)
    iid = "system_boiler" if system else "heat_only_boiler"
    it = T(iid, "System boiler (wall-hung)" if system else "Heat-only boiler (regular)", (W, D, H), "heating")
    b, f = -D / 2, D / 2
    pipe_h = 0.12
    it.rb(-W / 2, W / 2, pipe_h, H - 0.06, b, f, WHITE, 0.06, edges="faint")
    # the flue on top, the case's lower trim
    it.post(0, b + 0.12, 0.1, H - 0.06, H, "#e8e8e8")
    it.bx(-W / 2 + 0.01, W / 2 - 0.01, pipe_h, pipe_h + 0.05, f - 0.02, f, "#d9dcdf")
    # the control fascia: its display, the burner light, two dials, and (system boiler) the pressure gauge
    it.rb(-W / 2 + 0.04, W / 2 - 0.04, pipe_h + 0.01, pipe_h + 0.11, f - 0.004, f, DARK, 0.2)
    it.bx(-0.07, 0.03, pipe_h + 0.04, pipe_h + 0.08, f - 0.001, f, "#3aa0ff", edges="faint")
    it.ball(0.05, 0.072, pipe_h + 0.05, pipe_h + 0.072, f - 0.003, f, OVEN_LIGHT, bind={"slot": "burner", "kind": "glow"})
    for x in (-0.13, 0.12):
        it.cylz(x, f - 0.006, f, 0.035, pipe_h + 0.06, METAL)
    pipes = [(-0.14, "#b87333"), (-0.07, "#b87333"), (0.0, "#d8a33a"), (0.07, "#b87333"), (0.14, "#b87333")] if system else \
        [(-0.1, "#b87333"), (0.0, "#d8a33a"), (0.1, "#b87333")]
    for x, c in pipes:
        it.post(x, 0.0, 0.022, 0, pipe_h, c)
        it.post(x, 0.0, 0.03, pipe_h - 0.03, pipe_h - 0.01, METAL)
    # the white condensate pipe
    it.post(0.17 if not system else 0.175, -0.04, 0.022, 0, pipe_h, "#f2f2f2")
    if system:
        # the relief valve's discharge pipe
        it.post(-0.17, -0.06, 0.016, 0, pipe_h, "#b87333")
    it.symbol = [{"shape": "rect", "x": 0, "z": 0, "w": 1, "d": 1}]
    tags = ["system boiler", "boiler", "gas boiler", "central heating", "unvented", "sealed system", "cylinder", "condensing"] if system else \
        ["heat only boiler", "regular boiler", "conventional boiler", "boiler", "gas boiler", "open vented", "central heating", "condensing"]
    meta(it, ["kitchen", "utility", "garage", "loft"], tags, family="system_boiler" if system else "heat_only_boiler",
         variant={"en": "System" if system else "Heat-only"}, electric=True, watts=110 if system else 70, mount="wall", wall_y=1.2,
         slots=[{"id": "burner", "kind": "power", "name": {"en": "Burner (heating on)"}}])
    DEV.append(it)


def back_boiler() -> None:
    W, D, H = 0.56, 0.34, 0.66
    it = T("back_boiler_gas_fire", "Back boiler unit with gas fire", (W, D, H), "heating")
    b, f = -D / 2, D / 2
    # the boiler behind, in the fireplace opening
    it.bx(-0.2, 0.2, 0.02, 0.6, b, b + 0.22, "#5b6066")
    it.post(0, b + 0.1, 0.12, 0.6, H, "#3c4146")
    # the fire's front: side cheeks, the firebox with its coal bed and flames behind the glass, a thin brass trim round
    # the glass, the louvred canopy above, the control flap below
    it.bx(-W / 2, W / 2, 0, 0.03, b + 0.16, f, "#2c2f33")
    for sx in (-1, 1):
        it.bx(min(sx * W / 2, sx * (W / 2 - 0.03)), max(sx * W / 2, sx * (W / 2 - 0.03)), 0.03, H - 0.02, b + 0.22, f, "#2c2f33", edges="faint")
        it.bx(min(sx * (W / 2 - 0.03), sx * (W / 2 - 0.05)), max(sx * (W / 2 - 0.03), sx * (W / 2 - 0.05)), 0.1, 0.5, f - 0.035, f, BRASS)
    it.bx(-W / 2 + 0.03, W / 2 - 0.03, 0.03, 0.5, b + 0.22, b + 0.25, "#1b1d20")
    it.bx(-W / 2 + 0.03, W / 2 - 0.03, 0.03, 0.14, b + 0.25, f - 0.035, "#1b1d20")
    for k, x in enumerate((-0.15, -0.05, 0.05, 0.15)):
        it.ball(x - 0.05, x + 0.05, 0.14, 0.2, f - 0.12, f - 0.05, "#3a3532")
        it.p("loft", x, f - 0.08, 0.06, 0.03, 0.18, 0.12 + 0.03 * (k % 2), FLAME, tx=x + 0.005, tz=f - 0.085, tw=0.01, td=0.01,
             bind={"slot": "fire", "kind": "glow", "flicker": True})
    it.bx(-W / 2 + 0.05, W / 2 - 0.05, 0.1, 0.48, f - 0.032, f - 0.03, GLASS, edges="faint")
    it.bx(-W / 2 + 0.03, W / 2 - 0.03, 0.48, 0.5, f - 0.035, f, BRASS)
    it.bx(-W / 2 + 0.03, W / 2 - 0.03, 0.5, H - 0.02, b + 0.22, f, "#2c2f33", edges="faint")
    for y in (0.54, 0.57, 0.6):
        it.bx(-W / 2 + 0.08, W / 2 - 0.08, y, y + 0.008, f - 0.001, f, "#121417")
    it.bx(-W / 2 + 0.03, W / 2 - 0.03, 0.03, 0.1, f - 0.035, f, "#2c2f33", edges="faint")
    it.bx(0.12, 0.2, 0.045, 0.085, f - 0.001, f, "#1b1d20")
    it.ball(0.15, 0.17, 0.055, 0.075, f - 0.002, f, LED_BLUE, bind={"slot": "boiler", "kind": "glow"})
    for x in (-0.2, -0.12):
        it.cylz(x, f - 0.006, f, 0.03, 0.065, METAL)
    it.symbol = [{"shape": "rect", "x": 0, "z": 0, "w": 1, "d": 1}, {"shape": "rect", "x": 0, "z": round((b + 0.11) / D, 4), "w": 0.72, "d": round(0.22 / D, 4)}]
    meta(it, ["living", "dining"], ["back boiler", "bbu", "gas fire", "boiler", "gas boiler", "fireplace", "central heating", "coal effect"],
         family="back_boiler", variant={"en": "Gas fire front"}, electric=True, watts=40,
         slots=[{"id": "fire", "kind": "power", "name": {"en": "Gas fire"}}, {"id": "boiler", "kind": "power", "name": {"en": "Boiler (heating on)"}}])
    DEV.append(it)


# ================================================================================================================ main


def build() -> None:
    wc_close_coupled(False)
    wc_close_coupled(True)
    wc_back_to_wall(500)
    wc_back_to_wall(600)
    wc_wall_hung()
    wc_high_level()
    bidet(False)
    bidet(True)
    for mm in (1500, 1600, 1700):
        bath_panel(mm)
    for kind in ("p", "l"):
        for side in ("left", "right"):
            shower_bath(kind, side)
    bath_freestanding()
    bath_roll_top()
    bath_corner(1200)
    bath_corner(1350)
    fridge_freezer(550, "50_50")
    fridge_freezer(550, "70_30")
    fridge_freezer(600, "50_50")
    fridge_freezer(600, "70_30")
    fridge_freezer(600, "70_30", METAL, "_steel", ", stainless steel")
    integrated_fridge_freezer()
    tall_single("larder")
    tall_single("freezer")
    cooker(500, "electric")
    cooker(550, "gas")
    cooker(600, "electric")
    cooker(600, "gas")
    cooker(500, "gas", eye_level=True)
    dishwasher_slim(False)
    dishwasher_slim(True)
    dishwasher_tabletop()
    front_loader("washer_dryer", "Washer-dryer", 0.6, "washer_dryer", "Freestanding", 2000,
                 ["washer dryer", "washing machine", "tumble dryer", "laundry", "front loader", "8 kg", "freestanding"])
    front_loader("tumble_dryer_heat_pump", "Tumble dryer, heat pump", 0.64, "tumble_dryer", "Heat pump", 700,
                 ["tumble dryer", "heat pump dryer", "dryer", "condenser", "laundry", "water tank", "energy saving"], heat_pump=True)
    wall_boiler("system")
    wall_boiler("heat_only")
    back_boiler()


def main() -> None:
    build()
    if BAD:
        raise SystemExit("\n".join(BAD))
    for it in KB + DEV:
        if not it.meta.get("role_names"):
            it.meta.pop("role_names", None)
    add_items("amluto.kitchen-bath", KB, 8, "Release 8 (#631): toilets, bidets, plain, shower, corner and freestanding baths, tall fridge freezers, freestanding cookers, slimline dishwashers, washer-dryer, heat pump dryer.")
    add_items("amluto.devices", DEV, 8, "Release 8 (#631): a system boiler, a heat-only (regular) boiler and a back boiler unit with a gas fire, each with its burner light.")


if __name__ == "__main__":
    main()
