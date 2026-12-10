"""Add the single missing items of #610 to the bundled packs, each in the pack where its kind lives.

    python tools/gen_topup.py

Our own designs from boxes, cylinders, spheres, lathes, lofts, rounded boxes, shells and flat outlines (`poly`), at
true UK sizes. Only the files of these items are written; every other item of the packs stays as it is (`add_items`):

* `amluto.bedroom`: a Georgian dolls house (its two front halves open on a contact; room lights on a light or a
  plug), the same house standing open, a play teepee with fairy lights, and a dressing table with its mirror and stool.
* `amluto.decor`: grow tents in two sizes (zipped front rolled up, glowing grow light), a heated propagator, an indoor
  herb garden with its grow light, and an illuminated Hollywood vanity mirror (a lamp).
* `amluto.living`: two chandeliers, classic crystal (lathe drops) and modern rings (both lamps); a party speaker with
  karaoke microphone (its light rings shine while it plays).
* `amluto.office`: a paper shredder (power, a running light).
* `amluto.outdoor`: a car under a fitted cover, a small boat on its trailer, kayak and paddleboard wall racks and a
  fishing rod rack.

A light slot (`glow`) takes a light or a switch (a smart plug): the parts bound to it glow while it is on.
"""

from __future__ import annotations

import math

from gen_festive import FI
from pack_builder import add_items

BAD: list[str] = []

WHITE = "#f3f1ec"
GOLD = "#c9a24c"
BLACK = "#1d1f22"
DARK = "#2d3136"
GREY = "#8d949b"
WARM = "#ffd98a"


class T(FI):
    """An item that refuses a part sticking out of its box (the builder would clamp it quietly)."""

    def p(self, shape, cx, cz, w, d, y, h, color, **kw):  # type: ignore[override]
        eps = 0.0015
        boxes = [(cx, cz, w, d)]
        if shape == "loft":
            boxes.append((kw.get("tx", cx), kw.get("tz", cz), kw.get("tw", w), kw.get("td", d)))
        for bx, bz, bw, bd in boxes:
            if abs(bx) + bw / 2 > self.W / 2 + eps or abs(bz) + bd / 2 > self.D / 2 + eps:
                BAD.append(f"{self.id}: part {shape} x={bx:.3f} z={bz:.3f} w={bw:.3f} d={bd:.3f} leaves the item box ({self.W}x{self.D}x{self.H})")
        if y < -eps or y + h > self.H + eps or h <= 0:
            BAD.append(f"{self.id}: part {shape} y={y:.3f} h={h:.3f} leaves the item box in height ({self.H})")
        super().p(shape, cx, cz, w, d, y, h, color, **kw)

    def cylx(self, cx, cz, length, dia, yc, color, **kw):
        self.p("cyl", cx, cz, length, dia, yc - dia / 2, dia, color, axis="x", **kw)

    def cylz(self, cx, cz, length, dia, yc, color, **kw):
        self.p("cyl", cx, cz, dia, length, yc - dia / 2, dia, color, axis="z", **kw)

    def post(self, cx, cz, dia, y, h, color, **kw):
        self.p("cyl", cx, cz, dia, dia, y, h, color, **kw)

    def rbox(self, cx, cz, w, d, y, h, color, rnd=0.2, **kw):
        self.p("rbox", cx, cz, w, d, y, h, color, round=rnd, **kw)

    def bar(self, a: tuple[float, float, float], b: tuple[float, float, float], thick: float, color: str, **kw) -> None:
        """A straight slanted bar between two points (x, y, z); its horizontal cross-section is `thick` square."""
        if a[1] > b[1]:
            a, b = b, a
        self.p("loft", a[0], a[2], thick, thick, a[1], b[1] - a[1], color, tx=b[0], tz=b[2], tw=thick, td=thick, **kw)

    def ring(self, R: float, n: int, y: float, t: float, h: float, color: str, cx: float = 0.0, cz: float = 0.0, **kw) -> None:
        """A flat ring of `n` straight segments round (cx, cz): centre-line radius R, `t` wide, `h` high. Each segment is
        a box turned by at most 45 degrees, so its unturned box stays inside the item like any other part."""
        L = 2 * (R + t / 2) * math.tan(math.pi / n) + 0.002
        for k in range(n):
            a = 2 * math.pi * k / n
            x, z = cx + R * math.cos(a), cz + R * math.sin(a)
            deg = math.degrees(a) % 180.0  # the segment's line repeats every half turn
            if deg <= 45 or deg >= 135:  # the tangent runs mostly along z: the box is long in depth
                rot = deg if deg <= 45 else deg - 180
                self.p("box", x, z, t, L, y, h, color, rot=round(rot, 2), **kw)
            else:  # the tangent runs mostly along x: the box is long across
                self.p("box", x, z, L, t, y, h, color, rot=round(deg - 90, 2), **kw)

    def lit(self, shape: str, cx, cz, w, d, y, h, color: str, slot: str = "light", **kw) -> None:
        """A part that glows in its own colour while the slot's light or switch is on."""
        self.p(shape, cx, cz, w, d, y, h, color, bind={"slot": slot, "kind": "glow"}, **kw)


def close(it: T, rooms: list[str], tags: list[str], family: str | None = None, variant: str | None = None, **extra) -> T:
    meta: dict = {"room": rooms, "tags": [t for t in tags if len(t) <= 30][:12]}
    if family:
        meta["family"] = family
        meta["variant"] = {"en": variant or ""}
    meta.update(extra)
    it.meta = meta
    return it


BEDROOM: list[T] = []
DECOR: list[T] = []
LIVING: list[T] = []
OFFICE: list[T] = []
OUTDOOR: list[T] = []

LIGHT_SLOT = {"id": "light", "kind": "glow", "name": {"en": "Grow light"}}


# ================================================================================================ kids
BRICK = "#b4573f"
SLATE = "#4b525c"
CREAM = "#f1e9d8"
FLOORS = "#b98a58"
PAPERS = ["#f2c6cf", "#cfe8d6", "#cfdff0", "#f6e3a6", "#dccff0", "#f6d2b6"]
# the house: 0.72 wide, its body 0.38 deep, three storeys on a plinth
HW = 0.72
LEVELS = [0.036, 0.277, 0.512]  # floor tops
CEIL = [0.265, 0.5, 0.728]  # slab bottoms above each storey
EAVES = 0.74
PART_X = 0.06  # the partition between the left and the right room


def house_body(it: T, z0: float, z1: float) -> None:
    """The house without its front: plinth, walls, floors, rooms, roof, stairs, small furniture and room lights.
    z0 is the back of the house, z1 the plane of the front (the closed front lies just in front of it)."""
    zc = (z0 + z1) / 2
    depth = z1 - z0
    it.box(0, zc + 0.01, HW, depth + 0.02, 0.0, 0.03, "#6d8a5c")  # plinth, a little proud at the front
    it.box(0, zc, HW - 0.024, depth - 0.012, 0.03, 0.006, FLOORS)  # ground floor boards
    it.box(0, z0 + 0.006, HW, 0.012, 0.03, EAVES - 0.03, CREAM)  # back wall
    for sx in (-1, 1):
        it.box(sx * (HW / 2 - 0.006), zc, 0.012, depth, 0.03, EAVES - 0.03, CREAM)  # side walls
    for y in CEIL:
        it.box(0, zc, HW - 0.024, depth, y, 0.012, FLOORS)  # floors and the top ceiling
    inner = HW / 2 - 0.012
    for lvl, (yb, yt) in enumerate(zip(LEVELS, CEIL)):
        it.box(PART_X, zc, 0.01, depth - 0.012, yb, yt - yb, CREAM)  # partition
        for side, (xa, xb) in enumerate(((-inner, PART_X - 0.005), (PART_X + 0.005, inner))):
            it.box((xa + xb) / 2, z0 + 0.014, xb - xa, 0.004, yb, yt - yb, PAPERS[lvl * 2 + side])  # wallpaper
        for x in (-0.15, 0.21):  # a small pendant light in each room
            it.lit("sphere", x, zc + 0.06, 0.032, 0.032, yt - 0.05, 0.03, "#fff0c4", slot="lights")
    # roof: a slate prism over the whole depth, with its eaves a hair over the front
    it.poly([(z0, EAVES), (z1 + 0.018, EAVES), ((z0 + z1 + 0.018) / 2, 0.875)], 0.0, HW, SLATE, axis="x")
    for sx in (-1, 1):
        it.box(sx * 0.25, (z0 + z1) / 2, 0.07, 0.05, 0.79, 0.11, "#a8503a")  # chimney stacks
        it.post(sx * 0.25, (z0 + z1) / 2, 0.022, 0.9, 0.02, "#c2683f")  # pots
    # stairs in the right ground-floor room, rising to the left along the back wall
    y0, y1, xa, xb, n = LEVELS[0], LEVELS[1], PART_X + 0.02, inner - 0.01, 8
    run, rise = (xb - xa) / n, (y1 - y0) / n
    pts = [(xb, y0)]
    for k in range(n):
        pts += [(xb - k * run, y0 + (k + 1) * rise), (xb - (k + 1) * run, y0 + (k + 1) * rise)]
    pts.append((xb - n * run, y0))
    it.poly(pts, z0 + 0.05, 0.07, "#d8b27a", edges="faint")
    # kitchen: range cooker and a table
    it.box(-0.3, z0 + 0.05, 0.09, 0.06, LEVELS[0], 0.075, "#8e2b2b")
    it.box(-0.12, zc, 0.12, 0.07, LEVELS[0], 0.05, "#8a5a32")
    # sitting room: sofa, rug, fireplace
    it.rbox(-0.17, z0 + 0.05, 0.16, 0.06, LEVELS[1], 0.035, "#3f6f8f", 0.3)
    it.rbox(-0.17, z0 + 0.022, 0.16, 0.02, LEVELS[1], 0.07, "#3f6f8f", 0.3)
    it.box(-0.16, zc + 0.03, 0.2, 0.12, LEVELS[1], 0.003, "#a33b4a")
    it.box(-inner + 0.012, zc, 0.024, 0.1, LEVELS[1], 0.1, WHITE)
    # bathroom: a roll-top bath
    it.rbox(0.22, z0 + 0.06, 0.15, 0.07, LEVELS[1], 0.045, WHITE, 0.4)
    # bedroom: bed with headboard and quilt; nursery: toy chest
    it.box(-0.2, z0 + 0.018, 0.12, 0.012, LEVELS[2], 0.075, "#8a5a32")
    it.rbox(-0.2, z0 + 0.105, 0.12, 0.17, LEVELS[2], 0.04, "#d26a8a", 0.25)
    it.rbox(-0.2, z0 + 0.045, 0.09, 0.035, LEVELS[2] + 0.035, 0.02, WHITE, 0.4)
    it.box(0.22, z0 + 0.05, 0.09, 0.05, LEVELS[2], 0.045, "#4d86c6")


WIN_Y = [0.07, 0.305, 0.54]  # window bottoms of the three storeys


def front_half(it: T, side: int, zf: float, bind: dict | None) -> None:
    """One half of the closed front (side -1 left, 1 right): brick, white-framed windows and, on the left, the door.
    zf is the plane of the front's back face."""
    kw = {"bind": bind} if bind else {}
    cx = side * HW / 4
    it.box(cx, zf + 0.006, HW / 2 - 0.002, 0.012, 0.03, EAVES - 0.03, BRICK, **kw)
    for lvl, y in enumerate(WIN_Y):
        if lvl == 0 and side < 0:  # the front door with its white surround and fanlight
            it.box(cx, zf + 0.014, 0.12, 0.004, 0.03, 0.215, WHITE, **kw)
            it.box(cx, zf + 0.0175, 0.085, 0.003, 0.036, 0.16, "#23395b", **kw)
            it.box(cx, zf + 0.0175, 0.085, 0.003, 0.2, 0.03, "glass", **kw)
            continue
        it.box(cx, zf + 0.014, 0.11, 0.004, y, 0.155, WHITE, **kw)
        it.box(cx, zf + 0.0175, 0.08, 0.003, y + 0.015, 0.125, "glass", **kw)


def front_half_open(it: T, side: int, zf: float) -> None:
    """A front half swung open by 90 degrees about its outer edge: it stands along the side of the house, its brick
    face outwards, from the front plane zf forwards."""
    x_in = side * (HW / 2 + 0.002)  # its inside face, against the house's side line
    it.box(x_in + side * 0.006, zf + HW / 4, 0.012, HW / 2 - 0.002, 0.03, EAVES - 0.03, BRICK)
    it.box(x_in - side * 0.001, zf + HW / 4, 0.002, HW / 2 - 0.03, 0.05, EAVES - 0.07, CREAM)  # painted inside
    for lvl, y in enumerate(WIN_Y):
        # a window HW/4 from the hinge: after the swing it is HW/4 in front of the front plane
        zc = zf + HW / 4
        if lvl == 0 and side < 0:
            it.box(x_in + side * 0.014, zc, 0.004, 0.12, 0.03, 0.215, WHITE)
            it.box(x_in + side * 0.0175, zc, 0.003, 0.085, 0.036, 0.16, "#23395b")
            it.box(x_in + side * 0.0175, zc, 0.003, 0.085, 0.2, 0.03, "glass")
            continue
        it.box(x_in + side * 0.014, zc, 0.004, 0.11, y, 0.155, WHITE)
        it.box(x_in + side * 0.0175, zc, 0.003, 0.08, y + 0.015, 0.125, "glass")


DOLLS_TAGS = ["dolls house", "doll's house", "dollhouse", "georgian", "toy", "wooden toy", "play house", "miniature", "rooms", "kids"]
DOLLS_ROOMS = ["kids", "playroom", "bedroom", "nursery", "living"]


def dolls_house() -> None:
    it = T("dolls_house_georgian", "Dolls house", (0.72, 0.40, 0.92), "kids")
    house_body(it, -0.2, 0.17)
    front_half(it, -1, 0.17, {"slot": "front", "kind": "open", "hinge": "left", "amount": 110})
    front_half(it, 1, 0.17, {"slot": "front", "kind": "open", "hinge": "right", "amount": 105})
    close(it, DOLLS_ROOMS, DOLLS_TAGS, "dolls_house", "Georgian, front closed", electric=True,
          slots=[{"id": "front", "kind": "contact", "name": {"en": "Front"}}, {"id": "lights", "kind": "glow", "name": {"en": "Room lights"}}])
    BEDROOM.append(it)


def dolls_house_open() -> None:
    it = T("dolls_house_georgian_open", "Dolls house", (0.77, 0.76, 0.92), "kids")
    house_body(it, -0.38, -0.01)
    for side in (-1, 1):
        front_half_open(it, side, -0.01)
    close(it, DOLLS_ROOMS, DOLLS_TAGS + ["open"], "dolls_house", "Georgian, front open", electric=True,
          slots=[{"id": "lights", "kind": "glow", "name": {"en": "Room lights"}}])
    BEDROOM.append(it)


def teepee() -> None:
    it = T("play_tent_teepee", "Play teepee", (1.2, 1.2, 1.75), "kids")
    b, top, door = 0.58, 1.42, 0.17
    canvas, band = "#efe6d4", "#8fae9f"

    def panel(bot: tuple[float, float, float, float], tip: tuple[float, float, float, float], ya: float, yb: float, color: str, push: tuple[float, float] = (0.0, 0.0)) -> None:
        """A slice (ya..yb) of a slanted panel whose bottom rectangle (x, z, w, d) narrows to `tip` at the apex."""
        def at(y: float) -> list[float]:
            t = y / top
            return [bot[i] + (tip[i] - bot[i]) * t for i in range(4)]
        lo, hi = at(ya), at(yb)
        it.p("loft", lo[0] + push[0], lo[1] + push[1], lo[2], lo[3], ya, yb - ya, color, tx=hi[0] + push[0], tz=hi[1] + push[1], tw=hi[2], td=hi[3])

    panels = [
        ((0.0, -b, 2 * b, 0.012), (0.0, -0.012, 0.03, 0.012), (0.0, -0.004)),  # back
        ((-b, 0.0, 0.012, 2 * b), (-0.012, 0.0, 0.012, 0.03), (-0.004, 0.0)),  # left
        ((b, 0.0, 0.012, 2 * b), (0.012, 0.0, 0.012, 0.03), (0.004, 0.0)),  # right
        ((-(b + door) / 2, b, b - door, 0.012), (-0.008, 0.012, 0.016, 0.012), (0.0, 0.004)),  # front flaps, tied back
        (((b + door) / 2, b, b - door, 0.012), (0.008, 0.012, 0.016, 0.012), (0.0, 0.004)),
    ]
    for bot, tip, push in panels:
        panel(bot, tip, 0.0, top, canvas)
        panel(bot, tip, 0.0, 0.2, band, push)  # a coloured hem band
        panel(bot, tip, 1.12, 1.34, band, push)  # and a band under the crossing poles
    for sx, sz in ((-1, -1), (1, -1), (-1, 1), (1, 1)):  # the four poles cross above the apex
        k = 1.72 / top
        it.bar((sx * 0.57, 0.0, sz * 0.57), (-sx * 0.57 * (k - 1), 1.72, -sz * 0.57 * (k - 1)), 0.028, "#c9a57a")
    it.lathe(0, -0.02, 1.0, 1.0, 0.0, 0.05, "#e4d3c4", [[0, 0], [0.97, 0], [1, 0.5], [0.97, 1], [0, 1]])  # floor mat
    it.rbox(-0.18, -0.3, 0.34, 0.14, 0.05, 0.3, "#c9a3b3", 0.45)  # cushions
    it.rbox(0.18, -0.28, 0.32, 0.14, 0.05, 0.28, "#9fb7c9", 0.45)
    for k, col in enumerate(["#f2b5c4", "#f6dc8e", "#a9d6c2", "#b9c9ef", "#f2b5c4"]):  # bunting over the door
        x = -0.2 + k * 0.1
        y = 0.92 - 0.04 * (1 - ((k - 2) / 2) ** 2)
        zf = b - (b - 0.012) * (y / top) + 0.012
        it.poly([(x - 0.04, y + 0.05), (x + 0.04, y + 0.05), (x, y - 0.03)], zf, 0.004, col)
    for side in (-1, 1):  # fairy lights up both edges of the doorway
        for t in (0.1, 0.27, 0.44, 0.61):
            it.lit("sphere", side * (door * (1 - t) + 0.012), (b - (b - 0.012) * t) + 0.018, 0.036, 0.036, top * t - 0.018, 0.036, WARM, slot="lights")
        it.p("sphere", side * (door * 0.55 + 0.04), b - (b - 0.012) * 0.45 + 0.015, 0.05, 0.03, top * 0.45, 0.04, "#d98ba0")  # tie-back bows
    close(it, ["kids", "playroom", "bedroom", "nursery", "garden"], ["teepee", "tipi", "play tent", "wigwam", "den", "reading nook", "fairy lights", "canvas", "kids tent", "playroom"],
          electric=True, slots=[{"id": "lights", "kind": "glow", "name": {"en": "Fairy lights"}}])
    BEDROOM.append(it)


# ================================================================================================ bedroom
def dressing_table() -> None:
    it = T("dressing_table_mirror_stool", "Dressing table with mirror and stool", (1.0, 0.65, 1.42), "table")
    zt, dt = -0.115, 0.42  # the table's centre in depth and its depth (back against the wall)
    leg = [[0, 0], [0.6, 0], [0.7, 0.05], [0.75, 0.72], [1, 0.8], [1, 1], [0, 1]]
    for sx in (-1, 1):
        for sz in (-1, 1):
            it.lathe(sx * 0.46, zt + sz * 0.17, 0.045, 0.045, 0.0, 0.6, "white", leg)
    it.box(0, zt, 0.97, dt - 0.02, 0.6, 0.13, "white")  # apron with the drawers
    it.rbox(0, zt, 1.0, dt, 0.73, 0.03, "white", 0.15, top="#f7f5f0")  # top
    zf = zt + dt / 2 - 0.004
    for x, w in ((-0.33, 0.27), (0.0, 0.34), (0.33, 0.27)):
        it.box(x, zf, w, 0.012, 0.612, 0.106, "front", edges="faint")
        it.p("sphere", x, zf + 0.012, 0.022, 0.016, 0.655, 0.022, GOLD)
    # tri-fold mirror: centre panel and two wings turned in by 25 degrees
    zb = -0.29
    it.rbox(0, zb, 0.46, 0.026, 0.76, 0.62, "white", 0.1)
    it.box(0, zb + 0.015, 0.4, 0.004, 0.79, 0.56, "#c3d0d6")
    for side in (-1, 1):
        ang = math.radians(25)
        hx = side * 0.235
        cx, cz = hx + side * 0.11 * math.cos(ang), zb + 0.11 * math.sin(ang)
        rot = side * 25
        nx, nz = -math.sin(math.radians(rot)), math.cos(math.radians(rot))  # the wing's front normal
        it.box(cx, cz, 0.22, 0.024, 0.8, 0.5, "white", rot=rot)
        it.box(cx + nx * 0.014, cz + nz * 0.014, 0.18, 0.004, 0.83, 0.44, "#c3d0d6", rot=rot)
    it.box(0, zb, 0.3, 0.07, 0.745, 0.015, "white")  # mirror foot
    # things on the top: a perfume bottle and a jewellery box
    it.lathe(-0.36, zt + 0.05, 0.06, 0.06, 0.745, 0.09, "#e8b8c0", [[0, 0], [0.9, 0], [1, 0.5], [0.6, 0.75], [0.3, 0.8], [0.35, 1], [0, 1]])
    it.rbox(0.36, zt + 0.04, 0.16, 0.1, 0.745, 0.07, "#6b4a7a", 0.2)
    # stool tucked half under the apron
    zs = 0.14
    it.rbox(0, zs, 0.48, 0.32, 0.36, 0.09, "#d8b7b9", 0.4)
    for sx in (-1, 1):
        for sz in (-1, 1):
            it.lathe(sx * 0.2, zs + sz * 0.12, 0.034, 0.034, 0.0, 0.37, GOLD, [[0, 0], [0.55, 0], [0.7, 0.6], [1, 0.95], [1, 1], [0, 1]])
    close(it, ["bedroom", "dressing", "ensuite"], ["dressing table", "vanity table", "make up table", "makeup desk", "triple mirror", "trifold mirror", "stool", "drawers", "dresser"],
          "dressing_table", "White, tri-fold mirror")
    BEDROOM.append(it)


def vanity_mirror() -> None:
    it = T("vanity_mirror_hollywood", "Illuminated vanity mirror", (0.5, 0.2, 0.44), "deco")
    zf = 0.02
    it.rbox(0, zf, 0.5, 0.035, 0.02, 0.42, WHITE, 0.08)  # frame
    it.box(0, zf + 0.019, 0.4, 0.004, 0.08, 0.3, "#c3d0d6")  # mirror
    xs = [-0.21, -0.07, 0.07, 0.21]
    for x in xs:  # bulbs along the top and the bottom
        for y in (0.04, 0.4):
            it.p("sphere", x, zf + 0.026, 0.034, 0.03, y - 0.017, 0.034, "white", glow=True)
    for side in (-1, 1):  # and up the sides
        for y in (0.16, 0.28):
            it.p("sphere", side * 0.225, zf + 0.026, 0.034, 0.03, y - 0.017, 0.034, "white", glow=True)
    it.box(0, -0.06, 0.14, 0.08, 0.0, 0.02, WHITE)  # foot
    it.bar((0, 0.02, -0.075), (0, 0.3, zf - 0.02), 0.04, WHITE)  # kick stand
    it.box(0.0, zf + 0.0195, 0.03, 0.004, 0.025, 0.012, "#9aa3a8")  # touch button
    close(it, ["bedroom", "dressing", "bath", "ensuite"], ["vanity mirror", "hollywood mirror", "make up mirror", "makeup mirror", "illuminated mirror", "led mirror", "dressing table", "bulbs", "light up mirror"],
          mount="surface", light="table", electric=True, watts=12)
    DECOR.append(it)


# ================================================================================================ plants
BUSH = [[0.1, 0], [0.55, 0.05], [0.88, 0.22], [1, 0.45], [0.94, 0.65], [0.72, 0.84], [0.4, 0.96], [0, 1]]  # a round bush


def grow_tent(size_cm: int) -> None:
    s = size_cm / 100
    H = 1.6 if size_cm < 100 else 2.0
    it = T(f"grow_tent_{size_cm}", "Grow tent", (s, s, H), "plant")
    hs, t = s / 2, 0.012
    mylar = "#d7dde2"
    # the tent: black canvas walls lined with silver, a floor tray and a roof
    it.box(0, -hs + t / 2, s, t, 0.0, H, BLACK)
    for sx in (-1, 1):
        it.box(sx * (hs - t / 2), 0, t, s, 0.0, H, BLACK)
    it.box(0, 0, s, s, H - t, t, BLACK)
    # the back lining takes the grow light's glow: pale pink while the light is on, plain silver-grey while it is off
    it.lit("box", 0, -hs + t + 0.002, s - 2 * t, 0.004, 0.03, H - t - 0.03, "#f3d2ea")
    for sx in (-1, 1):
        it.box(sx * (hs - t - 0.002), 0.0, 0.004, s - 2 * t, 0.0, H - t, mylar)
    it.box(0, 0, s - 2 * t, s - 2 * t, 0.0, 0.03, "#3a3d40")  # floor tray
    # the front: frame strips round the door opening, a low sill, the door rolled up and strapped at the top
    fw, sill = 0.07, 0.3
    for sx in (-1, 1):
        it.box(sx * (hs - fw / 2), hs - t / 2, fw, t, 0.0, H, BLACK)
        it.box(sx * (hs - fw - 0.004), hs - 0.002, 0.008, 0.004, sill, H - sill - 0.16, "#9aa0a6")  # zips
    it.box(0, hs - t / 2, s - 2 * fw, t, 0.0, sill, BLACK)
    it.box(0, hs - 0.002, s - 2 * fw, 0.004, sill - 0.004, 0.008, "#9aa0a6")
    it.box(0, hs - t / 2, s - 2 * fw, t, H - 0.16, 0.16, BLACK)
    it.cylx(0, hs - 0.045, s - 2 * fw - 0.02, 0.08, H - 0.2, BLACK)  # rolled-up door
    for sx in (-1, 1):
        it.box(sx * (s * 0.22), hs - 0.045, 0.03, 0.088, H - 0.245, 0.09, "#3a3d40")  # straps
    it.box(-hs + fw / 2 + 0.002, hs - 0.001, 0.04, 0.002, H * 0.5, 0.12, "#c9cdd1")  # label
    # grow light: an LED board on two ratchet hangers, its diodes glowing pink
    ly = H - 0.36
    bw = s * 0.62
    for sx in (-1, 1):
        it.box(sx * bw * 0.4, 0, 0.006, 0.006, ly + 0.03, H - t - ly - 0.03, "#5a5e63")
    it.box(0, 0, bw, bw, ly + 0.012, 0.022, "#26292d")
    it.lit("box", 0, 0, bw - 0.03, bw - 0.03, ly, 0.014, "#ff5fd2")
    # carbon filter and the clip fan
    it.cylx(0, -hs + 0.12, s * 0.5, 0.15, H - 0.12, "#2f3236")
    it.cylz(hs - 0.13, 0.0, 0.06, 0.16, H * 0.45, "#4a4e54")
    # plants in fabric pots
    n = 2 if size_cm < 100 else 3
    pitch = (s - 0.12) / n
    pot = min(0.24, pitch * 0.68)
    greens = ["plant", "#3f8f3a", "#2f7a3c", "#5aa046"]
    for i in range(n):
        for j in range(n):
            x = -hs + 0.06 + pitch * (i + 0.5)
            z = -hs + 0.06 + pitch * (j + 0.5)
            it.post(x, z, pot, 0.03, pot * 0.85, "#2b2b2b")
            ph = (0.46 if n == 2 else 0.56) + 0.05 * ((i + j) % 2)
            col = greens[(i * n + j) % 4]
            y0 = 0.03 + pot * 0.7
            it.lathe(x, z, pitch * 1.0, pitch * 1.0, y0, ph, col, BUSH)  # a leafy bush
            ox = pitch * 0.2 * (1 if (i + j) % 2 else -1)
            it.p("sphere", x + ox, z + pitch * 0.12, pitch * 0.5, pitch * 0.5, y0 + ph * 0.45, ph * 0.42, greens[(i * n + j + 1) % 4])  # a side shoot
    close(it, ["utility", "garage", "loft", "cellar", "shed", "conservatory", "plantroom"],
          ["grow tent", "grow box", "grow room", "hydroponics", "indoor garden", "grow light", "led grow light", "mylar", "carbon filter", "seedlings", "tomatoes", "chillies"],
          "grow_tent", f"{size_cm} x {size_cm} x {int(H * 100)} cm", electric=True, slots=[LIGHT_SLOT])
    DECOR.append(it)


def propagator() -> None:
    it = T("propagator_heated", "Heated propagator", (0.40, 0.26, 0.22), "plant")
    it.rbox(0, 0, 0.4, 0.25, 0.0, 0.05, "#26292d", 0.15)  # heated base
    it.box(0, 0, 0.36, 0.21, 0.05, 0.035, "#3a2c22")  # seed tray with compost
    for i in range(5):  # seedlings in a 5 x 3 grid of cells
        for j in range(3):
            x, z = -0.144 + i * 0.072, -0.066 + j * 0.066
            big = (i + j) % 3
            it.p("sphere", x, z, 0.04 + 0.01 * big, 0.04 + 0.01 * big, 0.08, 0.03 + 0.012 * big, "plant" if big else "#7dbb4a")
    it.rbox(0, 0, 0.39, 0.24, 0.05, 0.16, "glass", 0.35)  # clear dome
    for sx in (-1, 1):
        it.post(sx * 0.1, 0.0, 0.05, 0.208, 0.012, "#5a5e63")  # vents
    it.box(0.17, 0.127, 0.04, 0.004, 0.018, 0.016, "#3a3d40")  # switch
    it.lit("sphere", 0.12, 0.127, 0.012, 0.006, 0.02, 0.012, "#ff4d3a", slot="heater")
    close(it, ["kitchen", "conservatory", "utility", "greenhouse", "plantroom", "garage"],
          ["propagator", "heated propagator", "seed tray", "seedlings", "germination", "heat mat", "windowsill", "sowing", "cuttings"],
          electric=True, mount="surface", slots=[{"id": "heater", "kind": "power", "name": {"en": "Heater"}}])
    DECOR.append(it)


def herb_garden() -> None:
    it = T("herb_garden_smart_light", "Indoor herb garden with light", (0.42, 0.17, 0.46), "plant")
    it.rbox(0, 0.0, 0.42, 0.16, 0.0, 0.12, WHITE, 0.45)  # water tank base
    it.box(-0.12, 0.08, 0.06, 0.004, 0.03, 0.06, "#9cc7e0")  # water level window
    herbs = [("#3f8f3a", 0.15), ("#5aa046", 0.12), ("#2f7a3c", 0.17)]
    for k, (col, h) in enumerate(herbs):
        x = -0.12 + k * 0.12
        it.post(x, 0.01, 0.06, 0.12, 0.012, "#7c8288")  # pod lid
        it.p("sphere", x, 0.01, 0.11, 0.1, 0.125, h, col)
        it.p("sphere", x + 0.02, 0.025, 0.06, 0.06, 0.13 + h * 0.6, h * 0.45, col)
    it.post(0, -0.065, 0.022, 0.12, 0.31, "#d9d9d4")  # telescopic arm
    it.rbox(0, -0.01, 0.4, 0.09, 0.425, 0.03, WHITE, 0.4)  # lamp head over the pods
    it.lit("box", 0, -0.005, 0.34, 0.05, 0.42, 0.007, "#f4e6ff")
    it.post(0.17, 0.02, 0.012, 0.118, 0.006, "#4a4d52")  # button
    close(it, ["kitchen", "dining", "living", "conservatory", "office"],
          ["herb garden", "smart garden", "indoor garden", "hydroponic", "grow light", "basil", "herbs", "kitchen herbs", "countertop garden"],
          electric=True, mount="surface", slots=[LIGHT_SLOT])
    DECOR.append(it)


# ================================================================================================ lights
DROP = [[0, 0], [0.6, 0.1], [1, 0.35], [0.7, 0.7], [0.2, 0.95], [0, 1]]  # a hanging crystal: pointed below, thin at its hook


def chandelier_crystal() -> None:
    it = T("chandelier_crystal_6", "Crystal chandelier", (0.66, 0.66, 0.95), "lamp")
    H = 0.95
    it.lathe(0, 0, 0.13, 0.13, H - 0.035, 0.035, GOLD, [[0, 0], [0.5, 0], [0.9, 0.4], [1, 1], [0, 1]], fix="wdh")  # ceiling rose
    it.post(0, 0, 0.012, 0.6, H - 0.635, GOLD, fix="wd")  # rod
    it.lathe(0, 0, 0.17, 0.17, 0.57, 0.05, "glass", [[0, 0], [0.4, 0], [1, 0.6], [0.95, 1], [0, 1]])  # crystal crown
    it.lathe(0, 0, 0.07, 0.07, 0.36, 0.22, GOLD, [[0, 0], [0.8, 0], [1, 0.15], [0.45, 0.4], [0.6, 0.7], [0.35, 0.85], [0.55, 1], [0, 1]])  # stem
    it.lathe(0, 0, 0.22, 0.22, 0.2, 0.17, "glass", [[0, 0], [0.35, 0.05], [0.85, 0.5], [1, 0.85], [0.9, 1], [0, 1]])  # crystal bowl
    it.lathe(0, 0, 0.11, 0.11, 0.34, 0.04, GOLD, [[0, 0], [1, 0.3], [1, 0.7], [0, 1]])  # arm hub
    it.lathe(0, 0, 0.055, 0.055, 0.02, 0.18, "glass", [[0, 0], [0.5, 0.06], [1, 0.3], [0.55, 0.75], [0.25, 1], [0, 1]])  # finial drop
    R = 0.27
    for k in range(6):
        a = 2 * math.pi * k / 6 + math.pi / 6
        ca, sa = math.cos(a), math.sin(a)
        p0 = (0.05 * ca, 0.36, 0.05 * sa)
        p1 = (0.17 * ca, 0.23, 0.17 * sa)
        p2 = (R * ca, 0.37, R * sa)
        it.bar(p0, p1, 0.014, GOLD)  # swan-neck arm: down and out, then up to the candle cup
        it.bar(p1, p2, 0.014, GOLD)
        x, z = R * ca, R * sa
        it.lathe(x, z, 0.07, 0.07, 0.37, 0.025, "glass", [[0, 0], [0.4, 0], [1, 0.7], [0.9, 1], [0, 1]])  # crystal cup
        it.post(x, z, 0.022, 0.395, 0.075, WHITE)  # candle sleeve
        it.lathe(x, z, 0.03, 0.03, 0.47, 0.055, "white", [[0, 0], [0.6, 0], [1, 0.3], [0.7, 0.75], [0, 1]], glow=True)  # candle bulb
        it.lathe(x * 1.08, z * 1.08, 0.022, 0.022, 0.29, 0.075, "glass", DROP)  # drop under the cup
        b = a + math.pi / 6  # drops hang from the bowl between the arms
        it.lathe(0.115 * math.cos(b), 0.115 * math.sin(b), 0.024, 0.024, 0.115, 0.09, "glass", DROP)
    close(it, ["living", "dining", "hall", "bedroom", "landing"], ["chandelier", "crystal chandelier", "ceiling light", "candle bulbs", "pendant", "classic", "traditional", "glass drops", "6 arm"],
          "chandelier", "Classic crystal, 6 arms", mount="ceiling", light="pendant", electric=True, watts=24)
    LIVING.append(it)


def chandelier_rings() -> None:
    it = T("chandelier_rings_3", "Ring chandelier", (0.8, 0.8, 0.9), "lamp")
    H = 0.9
    it.post(0, 0, 0.2, H - 0.025, 0.025, BLACK, fix="wdh")  # canopy
    rings = [(0.375, 20, 0.36), (0.27, 16, 0.2), (0.165, 12, 0.06)]
    for R, n, y in rings:
        it.ring(R, n, y, 0.022, 0.018, "white", glow=True)  # an LED ring
        for k in range(3 if R > 0.2 else 2):  # fine wires up to the canopy
            a = 2 * math.pi * k / (3 if R > 0.2 else 2) + R * 3
            it.bar((R * math.cos(a), y + 0.016, R * math.sin(a)), (0.06 * math.cos(a), H - 0.025, 0.06 * math.sin(a)), 0.003, "#6b7076", fix="wd")
    close(it, ["living", "dining", "hall", "landing", "bedroom"], ["chandelier", "ring light", "led rings", "halo", "orbit", "modern", "ceiling light", "pendant", "contemporary"],
          "chandelier", "Modern, three LED rings", mount="ceiling", light="pendant", electric=True, watts=40)
    LIVING.append(it)


# ================================================================================================ media and office
def party_speaker() -> None:
    it = T("party_speaker_karaoke", "Party speaker with karaoke microphone", (0.38, 0.36, 0.86), "media")
    zb = -0.01
    it.rbox(0, zb, 0.36, 0.32, 0.045, 0.68, "#1b1c1f", 0.12)  # cabinet
    zf = zb + 0.16
    for yc in (0.2, 0.5):
        it.cylz(0, zf + 0.004, 0.008, 0.29, yc, "white", glow=True)  # light ring round the woofer
        it.cylz(0, zf + 0.008, 0.01, 0.25, yc, "#2a2c30")
        it.cylz(0, zf + 0.012, 0.008, 0.09, yc, "#3b3e43")  # dust cap
    it.box(0, zf + 0.006, 0.2, 0.012, 0.65, 0.035, "#2a2c30")  # tweeter horn
    it.box(0, zf + 0.004, 0.3, 0.008, 0.698, 0.012, "white", glow=True)  # LED strip over the controls
    it.box(0, 0.0, 0.3, 0.2, 0.725, 0.006, "#33363b")  # control panel on top
    for k in range(4):
        it.post(-0.1 + k * 0.05, 0.05, 0.022, 0.73, 0.012, "#5a5e63")  # knobs
    it.box(0, -0.12, 0.26, 0.05, 0.7, 0.03, "#2a2c30")  # carry handle base
    it.bar((-0.11, 0.725, -0.12), (-0.09, 0.79, -0.12), 0.024, "#2a2c30")
    it.bar((0.11, 0.725, -0.12), (0.09, 0.79, -0.12), 0.024, "#2a2c30")
    it.box(0, -0.12, 0.2, 0.024, 0.79, 0.022, "#2a2c30")
    for sx in (-1, 1):
        it.cylx(sx * 0.17, zb - 0.12, 0.04, 0.09, 0.045, "#2a2c30")  # wheels at the back
        it.box(sx * 0.16, zb + 0.12, 0.04, 0.04, 0.0, 0.045, "#2a2c30")  # front feet
    it.post(0.12, 0.06, 0.05, 0.731, 0.03, "#2a2c30")  # microphone holder
    it.lathe(0.12, 0.06, 0.045, 0.045, 0.74, 0.12, "#2b2d31", [[0.35, 0], [0.55, 0.1], [0.75, 0.62], [1, 0.7], [1, 0.9], [0.7, 1], [0, 1]])  # microphone
    it.p("sphere", 0.12, 0.06, 0.048, 0.048, 0.812, 0.048, "#9aa1a8")  # its grille
    close(it, ["living", "games", "garden", "playroom", "kids", "terrace"], ["party speaker", "karaoke", "karaoke machine", "bluetooth speaker", "microphone", "boombox", "disco lights", "portable speaker", "trolley speaker"],
          electric=True)
    LIVING.append(it)


def shredder() -> None:
    it = T("paper_shredder", "Paper shredder", (0.36, 0.28, 0.66), "office")
    it.rbox(0, -0.005, 0.34, 0.26, 0.03, 0.47, "#2a2c30", 0.08)  # bin
    it.box(0, 0.126, 0.22, 0.004, 0.1, 0.25, "#3c4a55")  # smoked window
    it.box(0, 0.129, 0.2, 0.002, 0.11, 0.12, "#e9e9e4")  # shreds behind it
    it.box(0, 0.127, 0.12, 0.004, 0.43, 0.025, "#1b1c1f")  # hand grip
    for sx in (-1, 1):
        for sz in (-1, 1):
            it.cylx(sx * 0.13, sz * 0.09, 0.02, 0.03, 0.015, "#1b1c1f")  # castors
    it.rbox(0, 0.0, 0.36, 0.28, 0.5, 0.09, "#3a3d42", 0.2)  # cutting head
    it.box(0, -0.02, 0.24, 0.008, 0.589, 0.003, "#0e0f11")  # paper slot
    it.box(0, 0.06, 0.1, 0.006, 0.589, 0.003, "#0e0f11")  # card slot
    it.box(0, -0.02, 0.21, 0.002, 0.585, 0.075, WHITE)  # a sheet going in
    it.post(0.13, 0.09, 0.028, 0.59, 0.006, "#5a5e63")  # switch
    it.lit("sphere", 0.13, 0.05, 0.012, 0.012, 0.59, 0.008, "#45d46a", slot="power")
    close(it, ["office", "study", "hall", "utility"], ["shredder", "paper shredder", "cross cut", "micro cut", "office", "documents", "bin", "gdpr", "confidential"],
          electric=True, slots=[{"id": "power", "kind": "power", "name": {"en": "Running"}}])
    OFFICE.append(it)


# ================================================================================================ garage and garden
COVER = "#b7bcc2"


def car_cover() -> None:
    it = T("car_cover_hatchback", "Car under a fitted cover", (1.84, 4.36, 1.5), "outdoor")
    L, W, H = 4.36, 1.84, 1.5
    for sx in (-1, 1):
        for zc in (1.42, -1.3):
            it.cylx(sx * 0.79, zc, 0.22, 0.64, 0.32, "dark")  # tyres under the hem
            it.cylx(sx * 0.9, zc, 0.012, 0.42, 0.32, "metal")
    # the body under the cover: lower body over the wheels and a narrower cabin on it, the fabric hem round the sills
    side = [[0.0, 0.2, 0.8], [0.04, 0.06, 0.92], [0.12, 0.0, 0.97], [0.5, 0.0, 0.98], [0.86, 0.0, 0.95], [0.96, 0.06, 0.85], [1.0, 0.2, 0.65]]
    plan = [[0.0, 0.86], [0.06, 0.97], [0.3, 1.0], [0.75, 1.0], [0.94, 0.95], [1.0, 0.82]]
    it.p("shell", 0, 0, W - 0.02, L, 0.24, 0.62, COVER, side=side, plan=plan, round=0.3, taper=0.94)
    cabin_side = [[0.0, 0.0, 0.12], [0.18, 0.0, 0.92], [0.3, 0.0, 1.0], [0.7, 0.0, 0.98], [0.86, 0.0, 0.5], [1.0, 0.0, 0.04]]
    it.p("shell", 0, -0.14, W * 0.84, L * 0.66, 0.78, H - 0.78, COVER, side=cabin_side, plan=[[0.0, 0.88], [0.15, 1.0], [0.8, 1.0], [1.0, 0.92]], round=0.38, taper=0.8)
    it.p("shell", 0, 0, W, L - 0.02, 0.235, 0.06, "#8f959c", side=[[0.0, 0.0, 1.0], [1.0, 0.0, 1.0]], plan=plan, round=0.3, taper=1.0)  # elastic hem
    for sx in (-1, 1):
        it.rbox(sx * (W / 2 - 0.06), 0.62, 0.12, 0.2, 0.92, 0.12, COVER, 0.45)  # mirror pockets
    it.box(0, 0.05, W - 0.06, 0.04, 0.2, 0.03, "#2d3136")  # under-body strap
    close(it, ["garage", "carport", "garden"], ["car cover", "covered car", "car", "dust cover", "waterproof cover", "storage", "classic car", "parking", "driveway"],
          "car_cover", "Hatchback", vehicle=True)
    OUTDOOR.append(it)


def boat_trailer() -> None:
    it = T("boat_on_trailer_4m", "Boat on a trailer", (1.86, 5.0, 1.58), "outdoor")
    # trailer: central spine, cross members, axle and wheels with mudguards, jockey wheel, winch post, light board
    it.box(0, 0.25, 0.1, 4.4, 0.36, 0.1, GREY)
    for z in (-1.9, -0.9, 0.3, 1.2):
        it.box(0, z, 1.3, 0.07, 0.38, 0.07, GREY)
    it.box(0, 2.42, 0.12, 0.16, 0.4, 0.1, BLACK)  # coupling head
    it.cylx(0, -0.4, 1.56, 0.06, 0.25, GREY)  # axle
    for sx in (-1, 1):
        it.box(sx * 0.45, -0.4, 0.06, 1.1, 0.25, 0.13, GREY)  # leaf spring: the frame on the axle (#611: it hung above it)
    for sx in (-1, 1):
        it.cylx(sx * 0.82, -0.4, 0.17, 0.52, 0.26, "dark")
        it.cylx(sx * 0.9, -0.4, 0.012, 0.3, 0.26, "metal")
        it.rbox(sx * 0.82, -0.4, 0.22, 0.72, 0.52, 0.05, GREY, 0.3)  # mudguard
        it.box(sx * 0.32, -0.2, 0.12, 3.2, 0.46, 0.06, "#3b5d8a")  # carpeted bunks
    it.post(0.1, 2.0, 0.05, 0.12, 0.42, GREY)  # jockey wheel
    it.cylx(0.1, 2.0, 0.07, 0.18, 0.09, "dark")
    it.box(0, 1.9, 0.07, 0.07, 0.42, 0.52, GREY)  # winch post
    it.cylx(0, 1.94, 0.12, 0.08, 0.78, BLACK)  # winch
    it.box(0, -2.2, 1.5, 0.05, 0.42, 0.1, "#2d3136")  # light board
    for sx in (-1, 1):
        it.box(sx * 0.62, -2.228, 0.18, 0.006, 0.43, 0.07, "#c0392b")
    # the boat: a white hull with a blue stripe, a deck, a console with a windscreen, a bench and the outboard motor
    side = [[0.0, 0.14, 0.9], [0.1, 0.03, 0.91], [0.5, 0.0, 0.93], [0.78, 0.08, 0.97], [0.92, 0.3, 1.0], [1.0, 0.62, 1.0]]
    plan = [[0.0, 0.84], [0.35, 1.0], [0.65, 0.95], [0.88, 0.62], [1.0, 0.08]]
    hy, hh, hz, hd = 0.5, 0.72, -0.08, 3.86
    it.p("shell", 0, hz, 1.62, hd, hy, hh, "#f2f2ee", side=side, plan=plan, round=0.35, taper=1.3, top="#d9d2c0")
    it.p("shell", 0, hz, 1.64, hd + 0.02, hy + hh * 0.78, hh * 0.12, "#2a4f82", side=[[s[0], 0.0, 1.0] for s in side], plan=plan, round=0.2, taper=1.06)
    deck = hy + hh * 0.92
    it.box(0.25, 0.2, 0.46, 0.5, deck, 0.24, "#f2f2ee")  # console
    it.p("loft", 0.25, 0.48, 0.5, 0.03, deck + 0.24, 0.17, "glass", tx=0.25, tz=0.42, tw=0.48, td=0.02)  # windscreen
    it.cylz(0.25, 0.465, 0.03, 0.16, deck + 0.17, BLACK)  # wheel
    it.rbox(0, -0.7, 1.3, 0.4, deck, 0.14, "#d9d2c0", 0.2)  # bench
    it.rbox(0, -2.12, 0.34, 0.36, 1.04, 0.5, "#3a3f46", 0.35)  # outboard cowl
    it.box(0, -2.12, 0.1, 0.12, 0.62, 0.43, "#3a3f46")  # leg
    it.cylz(0, -2.12, 0.16, 0.26, 0.66, BLACK)  # propeller
    close(it, ["garage", "garden", "carport"], ["boat", "boat trailer", "dinghy", "fishing boat", "outboard", "motor boat", "trailer", "towing", "launch", "driveway"],
          vehicle=True)
    OUTDOOR.append(it)


def kayak(it: T, cx: float, cz: float, y: float, length: float, beam: float, color: str) -> None:
    """A sit-on-top kayak along x from y up: a full hull, a pointed outline at the gunwale and a keel outline with
    rocker that carry the hull out to its pointed ends, a cockpit, a seat back, a hatch and the deck lines."""
    half = length / 2
    n = 10
    upper = [(-half + length * i / n, beam / 2 * (1 - (2 * i / n - 1) ** 2) ** 0.6) for i in range(1, n)]
    outline = [(-half, 0.0)] + upper + [(half, 0.0)] + [(x, -w) for x, w in reversed(upper)]
    it.p("poly", cx, cz, length, beam, y + 0.13, 0.04, color, axis="y", pts=[[round(x / length, 4), round(z / beam, 4)] for x, z in outline])
    keel = [(-half, y + 0.17), (-half * 0.8, y + 0.04), (0.0, y), (half * 0.8, y + 0.04), (half, y + 0.2), (half * 0.9, y + 0.17), (-half * 0.9, y + 0.16)]
    it.poly(keel, cz, beam * 0.45, color)
    it.p("sphere", cx, cz, length * 0.86, beam, y, 0.3, color)
    it.p("sphere", cx + 0.05, cz, 0.86, beam * 0.6, y + 0.26, 0.06, "#1d1f22")  # cockpit
    it.box(cx - 0.3, cz, 0.05, beam * 0.5, y + 0.27, 0.11, "#2d3136")  # seat back
    it.post(cx - half * 0.58, cz, 0.16, y + 0.255, 0.02, "#2d3136")  # rear hatch
    for x in (half * 0.45, half * 0.6):
        it.box(cx + x, cz, 0.008, beam * 0.4, y + 0.272, 0.006, "#2d3136")  # deck lines
    for sx in (-1, 1):
        it.box(cx + sx * (half - 0.08), cz, 0.08, 0.03, y + 0.16, 0.025, "#2d3136")  # carry toggles


def wall_arms(it: T, xs: list[float], ys: list[float], reach: float, color: str = "#2d3136") -> None:
    """Wall rack brackets: a wall plate and padded arms with up-turned tips at each height."""
    zb = -it.D / 2
    top = max(ys) + 0.1
    for x in xs:
        it.box(x, zb + 0.015, 0.06, 0.03, 0.0, top, color)
        for y in ys:
            it.box(x, zb + 0.03 + reach / 2, 0.05, reach, y, 0.04, color)
            it.box(x, zb + 0.03 + reach - 0.02, 0.05, 0.04, y, 0.1, color)
            it.box(x, zb + 0.03 + reach / 2 - 0.02, 0.07, reach - 0.06, y + 0.04, 0.012, "#4a5a3a")  # padding


def kayak_rack() -> None:
    it = T("kayak_wall_rack", "Kayak on a wall rack", (3.1, 0.66, 0.86), "sport")
    wall_arms(it, [-0.8, 0.8], [0.0], 0.6)
    kayak(it, 0.0, 0.03, 0.052, 3.0, 0.6, "#e8742a")
    it.cylx(0, -0.2, 2.2, 0.03, 0.78, "#2d3136")  # paddle on two hooks above
    for sx in (-1, 1):
        it.box(sx * 1.2, -0.2, 0.36, 0.01, 0.72, 0.13, "#e8742a")
        it.box(sx * 0.6, -0.27, 0.04, 0.08, 0.74, 0.04, "#2d3136")
    close(it, ["garage", "shed", "garden", "carport"], ["kayak", "kayak rack", "wall rack", "canoe", "paddle", "sit on top", "watersports", "storage", "j arms"],
          "watersports_wall_rack", "Kayak", mount="wall", wall_y=1.1)
    OUTDOOR.append(it)


def sup_board(it: T, y: float, length: float, width: float, thick: float, color: str, stripe: str) -> None:
    half = length / 2
    n = 9
    pts: list[tuple[float, float]] = []
    for i in range(n + 1):  # a square tail at -x rounding to a pointed nose at +x
        x = -half + length * i / n
        u = (x + half) / length
        w = width / 2 * (0.78 + 0.22 * math.sin(math.pi * min(u, 0.6) / 1.2)) if u < 0.6 else width / 2 * math.sqrt(max(0.0, 1 - ((u - 0.6) / 0.4) ** 2))
        pts.append((x, max(w, 0.0)))
    outline = [(x, w) for x, w in pts[:-1]] + [(half, 0.0)] + [(x, -w) for x, w in reversed(pts[:-1])]
    it.p("poly", 0, 0.03, length, width, y, thick, color, axis="y", pts=[[round(x / length, 4), round(z / width, 4)] for x, z in outline])
    it.rbox(-0.1, 0.03, 1.1, width * 0.7, y + thick, 0.006, "#3a3d40", 0.3)  # deck pad
    it.box(half * 0.55, 0.03, 0.7, 0.04, y + thick, 0.003, stripe)


def sup_rack() -> None:
    it = T("paddleboard_wall_rack", "Paddleboards on a wall rack", (3.1, 0.9, 0.62), "sport")
    wall_arms(it, [-0.75, 0.75], [0.0, 0.26], 0.84)
    sup_board(it, 0.052, 3.05, 0.8, 0.12, "#2a9fb8", WHITE)
    sup_board(it, 0.312, 3.05, 0.8, 0.12, "#f2f2ee", "#ef6f5a")
    close(it, ["garage", "shed", "garden", "carport"], ["paddleboard", "sup", "stand up paddle", "sup rack", "wall rack", "watersports", "surfboard", "storage", "inflatable sup"],
          "watersports_wall_rack", "Two paddleboards", mount="wall", wall_y=1.2)
    OUTDOOR.append(it)


def rod_rack() -> None:
    it = T("fishing_rod_rack_6", "Fishing rod rack", (0.7, 0.22, 1.95), "sport")
    wood = "#9a6a3e"
    it.box(0, 0.0, 0.7, 0.2, 0.0, 0.05, wood)  # base with butt cups
    for sx in (-1, 1):
        it.box(sx * 0.33, -0.09, 0.04, 0.03, 0.0, 1.62, wood)  # uprights
    it.box(0, -0.04, 0.7, 0.1, 1.5, 0.04, wood)  # top bar with clips
    it.box(0, 0.012, 0.62, 0.006, 1.505, 0.03, "#2d3136")
    blanks = ["#1b2a3a", "#3a2a1b", "#22302a", "#1b2a3a", "#4a1f24", "#22302a"]
    for k in range(6):
        x = -0.25 + k * 0.1
        it.post(x, 0.0, 0.05, 0.03, 0.03, "#2d3136")  # cup
        it.lathe(x, 0.0, 0.016, 0.016, 0.05, 1.9, blanks[k], [[0, 0], [1, 0], [0.8, 0.3], [0.3, 1], [0, 1]])  # rod blank
        it.post(x, 0.0, 0.026, 0.05, 0.36, "#c49a6c")  # cork handle
        it.box(x, 0.032, 0.012, 0.04, 0.42, 0.012, "#5a5e63")  # reel stem
        it.post(x, 0.072, 0.05, 0.395, 0.055, "#7c8288" if k % 2 else "#2d3136")  # reel
    close(it, ["garage", "shed", "bootroom", "hall", "utility"], ["fishing rod rack", "rod holder", "fishing", "angling", "rods", "reels", "tackle", "storage", "carp", "coarse fishing"])
    OUTDOOR.append(it)


def build() -> None:
    dolls_house()
    dolls_house_open()
    teepee()
    dressing_table()
    vanity_mirror()
    grow_tent(80)
    grow_tent(120)
    propagator()
    herb_garden()
    chandelier_crystal()
    chandelier_rings()
    party_speaker()
    shredder()
    car_cover()
    boat_trailer()
    kayak_rack()
    sup_rack()
    rod_rack()


def main() -> None:
    build()
    if BAD:
        raise SystemExit("\n".join(BAD))
    add_items("amluto.bedroom", BEDROOM, 8, "Release 8: the stair gate's posts down to the floor (#611).")  # 7 was #610's
    add_items("amluto.decor", DECOR, 6, "Release 6: grow tents, heated propagator, herb garden with grow light, illuminated vanity mirror (#610).")
    add_items("amluto.living", LIVING, 7, "Release 7: crystal and ring chandeliers, party speaker with karaoke microphone (#610).")
    add_items("amluto.office", OFFICE, 7, "Release 7: paper shredder (#610).")
    add_items("amluto.outdoor", OUTDOOR, 12, "Release 12: run 25 review (#611): the bike stores hollow behind their doors, the swing seat's legs on the ground, the boat trailer's frame on its axle.")  # 11 was #610's


if __name__ == "__main__":
    main()
