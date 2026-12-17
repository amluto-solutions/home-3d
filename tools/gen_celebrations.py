"""Generate the bundled pack amluto.celebrations (#608): our own items for the year's other celebrations.

    python tools/gen_celebrations.py

Easter (an egg tree, a basket of eggs, bunnies, a wreath, bunting), Bonfire Night (a bonfire, a Guy, a sparkler bucket,
a firework rack, garden fire lanterns), birthdays (balloon bunches, balloon arches, number balloons 0-9, a banner, a cake
with candles, a party table, a gift table), Valentine's Day (heart balloons, roses, a heart light, candles), New Year
(champagne, a "Happy New Year" light sign, confetti cannons) and a home bar (bar cart, counter, stools, back shelves,
kegerator, wine fridge). Our own designs from boxes, cylinders, spheres, lathes, lofts and flat outlines (`poly`); true
UK sizes. Balloons float on strings that run down to a weight; the bonfire's logs stand in a cone round its flames.

Light-up items have a `glow` slot ("Lights"): link it to a light or a switch (a smart plug) and they glow while it is
on. Flames (the bonfire, candles, sparklers, lanterns) carry `flicker`: they waver while lit. The kegerator and the wine
fridge have a `power` slot ("Running") for their display and inside light.
"""

from __future__ import annotations

import math

from pack_builder import Item, write_pack

PACK = "amluto.celebrations"
TAU = 2 * math.pi

# lit colours: (colour, group number). Parts of one group light as one model in the colour of the group's first part,
# so each colour has a group of its own (the `amount` only tells the groups apart).
LIT = {
    "warm": ("#ffd98a", None),
    "white": ("#f4f8ff", 5),
    "red": ("#ff3b30", 10),
    "pink": ("#ff6fb5", 50),
    "orange": ("#ff8a1f", 60),
    "gold": ("#ffc94d", 70),
    "flame": ("#ffb648", 75),
    "yellow": ("#ffe066", 80),
    "ember": ("#ff5a1a", 85),
    "blue": ("#46b8ff", 90),
    "cool": ("#d7e8ff", 95),
}
PASTELS = ["#f7b2c4", "#b8dcf4", "#fbe38e", "#c5e5a5", "#d9c2f0", "#ffcfa8"]
RAINBOW = ["#e0303a", "#f28c1c", "#f5cf1d", "#33a852", "#2f6fd6", "#8a4fd1"]
GOLD_FOIL = "#d8ac3c"
STRING = "#eeeeea"
BRASS = "#c8a24a"


def bind(name: str, flicker: bool = False, slot: str = "lights") -> dict:
    group = LIT[name][1]
    b: dict = {"slot": slot, "kind": "glow"}
    if group is not None:
        b["amount"] = group
    if flicker:
        b["flicker"] = True
    return {"bind": b}


class CI(Item):
    """An item with helpers for lights, outlines and lathes, and a check that every part stays inside the item."""

    def __init__(self, item_id: str, name: str, size: tuple[float, float, float], group: str = "deco") -> None:
        super().__init__(item_id, name, size, group)
        self.slots: dict[str, str] = {}

    def p(self, shape: str, cx: float, cz: float, w: float, d: float, y: float, h: float, color: str, **kw) -> None:
        W, D, H = self.W, self.D, self.H
        e = 1e-3
        tx, tz = kw.get("tx"), kw.get("tz")
        tw, td = kw.get("tw"), kw.get("td")
        boxes = [(cx, cz, w, d)]
        if shape == "loft":
            boxes.append((cx if tx is None else tx, cz if tz is None else tz, w if tw is None else tw, d if td is None else td))
        for bx, bz, bw, bd in boxes:
            if abs(bx) + bw / 2 > W / 2 + e or abs(bz) + bd / 2 > D / 2 + e or y < -e or y + h > H + e:
                raise SystemExit(f"{self.id}: a {shape} part leaves the item ({bx:.3f}, {bz:.3f}, {bw:.3f}, {bd:.3f}, {y:.3f}, {h:.3f})")
        if "bind" in kw:
            self.slots.setdefault(kw["bind"]["slot"], "glow")
        super().p(shape, cx, cz, w, d, y, h, color, **kw)

    def lit(self, shape: str, name: str, cx: float, cz: float, w: float, d: float, y: float, h: float, flicker: bool = False,
            slot: str = "lights", **k) -> None:
        k.update(bind(name, flicker, slot))
        self.p(shape, cx, cz, w, d, y, h, LIT[name][0], **k)

    def bulb(self, cx: float, cz: float, cy: float, size: float, name: str = "warm") -> None:
        self.lit("sphere", name, cx, cz, size, size, cy - size / 2, size)

    def flame(self, cx: float, cz: float, y: float, w: float, h: float, name: str = "flame", flicker: bool = True) -> None:
        """A candle-like flame, a drop with its point up."""
        self.lit("lathe", name, cx, cz, w, w, y, h, flicker, profile=FLAME)

    def lathe(self, cx: float, cz: float, w: float, d: float, y: float, h: float, color: str, profile: list, **kw) -> None:
        self.p("lathe", cx, cz, w, d, y, h, color, profile=profile, **kw)

    def rbox(self, cx: float, cz: float, w: float, d: float, y: float, h: float, color: str, r: float = 0.2, **kw) -> None:
        self.p("rbox", cx, cz, w, d, y, h, color, round=r, **kw)

    def loft(self, x0: float, z0: float, y0: float, x1: float, z1: float, y1: float, t: float, color: str, t1: float | None = None) -> None:
        """A slanted bar (a stick, a string, a log) from (x0, y0, z0) at the bottom to (x1, y1, z1) at the top."""
        self.p("loft", x0, z0, t, t, y0, y1 - y0, color, tx=x1, tz=z1, tw=t if t1 is None else t1, td=t if t1 is None else t1)

    def poly(self, pts: list[tuple[float, float]], cz: float, d: float, color: str, axis: str = "z", **kw) -> None:
        """A flat outline pushed along `axis`. axis z: pts are (x, y) in metres (x from the centre, y from the floor),
        the part runs from cz - d/2 to cz + d/2 in depth. axis x: pts are (z, y), `cz` is then the x position. axis y: a
        plate, pts are (x, z), lying from `cz` (then the height) up by `d`."""
        assert_simple(pts)
        a_vals = [q[0] for q in pts]
        c_vals = [q[1] for q in pts]
        a0, a1 = min(a_vals), max(a_vals)
        c0, c1 = min(c_vals), max(c_vals)
        span_a = max(a1 - a0, 0.004)
        span_c = max(c1 - c0, 0.004)
        ca, cc = (a0 + a1) / 2, (c0 + c1) / 2
        fr = [[round((a - ca) / span_a, 4), round((c - cc) / span_c, 4)] for a, c in pts]
        if axis == "z":
            self.p("poly", ca, cz, span_a, d, c0, span_c, color, axis="z", pts=fr, **kw)
        elif axis == "x":
            self.p("poly", cz, ca, d, span_a, c0, span_c, color, axis="x", pts=fr, **kw)
        else:
            self.p("poly", ca, cc, span_a, span_c, cz, d, color, pts=fr, **kw)

    def finish(self, theme: str, tags: list[str], rooms: list[str], *, mount: str | None = None, wall_y: float | None = None,
               family: str | None = None, variant: str | None = None, electric: bool = False, slots: list[dict] | None = None,
               symbol: str | None = None, **extra) -> "CI":
        meta: dict = {"room": rooms[:12], "tags": [theme, *tags, "celebration"][:12]}
        if family:
            meta["family"] = family
            meta["variant"] = {"en": variant or ""}
        if mount:
            meta["mount"] = mount
        if wall_y is not None:
            meta["wall_y"] = wall_y
        if slots is None and self.slots:
            slots = [{"id": "lights", "kind": "glow", "name": {"en": "Lights"}}]
        if electric or slots:
            meta["electric"] = True
        if slots:
            meta["slots"] = slots
        meta.update(extra)
        self.meta = meta
        if symbol == "circle":
            self.circle_symbol(0.5)
        elif symbol == "rect":
            self.rect_symbol()
        return self


FLAME = [[0, 0], [0.75, 0.12], [1, 0.32], [0.8, 0.56], [0.36, 0.84], [0, 1]]
BALLOON = [[0.12, 0], [0.5, 0.07], [0.86, 0.28], [1, 0.52], [0.93, 0.76], [0.62, 0.94], [0, 1]]
WINE = [[1, 0], [1, 0.62], [0.86, 0.71], [0.36, 0.82], [0.33, 1], [0, 1]]
SPIRIT = [[1, 0], [1, 0.68], [0.7, 0.76], [0.34, 0.8], [0.34, 1], [0, 1]]
DECANTER = [[0.75, 0], [1, 0.12], [1, 0.52], [0.55, 0.68], [0.32, 0.75], [0.5, 0.82], [0.62, 0.93], [0, 1]]
TUMBLER = [[0.9, 0], [1, 1], [0.9, 1], [0.85, 0.12], [0, 0.12]]
CONE = [[1, 0], [0, 1]]


def assert_simple(pts: list[tuple[float, float]]) -> None:
    """A poly outline has 3 to 24 points and does not cross itself."""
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


def ell_band(cx: float, cy: float, rx: float, ry: float, t: float, a0: float, a1: float, steps: int = 10) -> list[tuple[float, float]]:
    """A curved band of width t along an ellipse (its outer radii rx, ry), from angle a0 to a1 in degrees (0 = +x, 90 = up)."""
    angs = [math.radians(a0 + (a1 - a0) * i / steps) for i in range(steps + 1)]
    outer = [(cx + rx * math.cos(a), cy + ry * math.sin(a)) for a in angs]
    inner = [(cx + (rx - t) * math.cos(a), cy + (ry - t) * math.sin(a)) for a in reversed(angs)]
    return outer + inner


def bar(x0: float, y0: float, x1: float, y1: float, t: float) -> list[tuple[float, float]]:
    """A straight bar of thickness t between two points, as an outline."""
    dx, dy = x1 - x0, y1 - y0
    ln = math.hypot(dx, dy)
    nx, ny = -dy / ln * t / 2, dx / ln * t / 2
    return [(x0 + nx, y0 + ny), (x1 + nx, y1 + ny), (x1 - nx, y1 - ny), (x0 - nx, y0 - ny)]


def rect(x0: float, y0: float, x1: float, y1: float) -> list[tuple[float, float]]:
    return [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]


def heart_pts(cx: float, cy: float, w: float, h: float, n: int = 22) -> list[tuple[float, float]]:
    """A heart seen from the front, its point down; (cx, cy) the middle of its box."""
    raw = []
    for i in range(n):
        t = TAU * i / n
        raw.append((16 * math.sin(t) ** 3, 13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t)))
    xs = [p[0] for p in raw]
    ys = [p[1] for p in raw]
    x0, x1, y0, y1 = min(xs), max(xs), min(ys), max(ys)
    return [(cx + (x - (x0 + x1) / 2) / (x1 - x0) * w, cy + (y - (y0 + y1) / 2) / (y1 - y0) * h) for x, y in raw]


def star_pts(cx: float, cy: float, r_out: float, r_in: float, n: int = 5, rot: float = 90.0) -> list[tuple[float, float]]:
    pts = []
    for i in range(2 * n):
        r = r_out if i % 2 == 0 else r_in
        a = math.radians(rot + 180.0 * i / n)
        pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return pts


def shade(hexcol: str, f: float) -> str:
    r, g, b = (int(hexcol[i : i + 2], 16) for i in (1, 3, 5))
    return "#%02x%02x%02x" % tuple(max(0, min(255, round(v * f))) for v in (r, g, b))


ITEMS: list[CI] = []


def keep(it: CI) -> CI:
    if not it.meta:
        raise SystemExit(f"{it.id} has no finish()")
    ITEMS.append(it)
    return it


# ----------------------------------------------------------------------------- shared pieces


def ribbon_bow(it: CI, cx: float, cy: float, cz: float, s: float, col: str) -> None:
    """A ribbon bow facing the front: two loops, a knot and two tails (s: its width)."""
    it.sphere(cx - s * 0.27, cz, s * 0.5, s * 0.2, cy - s * 0.12, s * 0.3, col)
    it.sphere(cx + s * 0.27, cz, s * 0.5, s * 0.2, cy - s * 0.12, s * 0.3, col)
    it.poly([(cx - s * 0.04, cy - s * 0.04), (cx - s * 0.3, cy - s * 0.5), (cx - s * 0.16, cy - s * 0.5), (cx + s * 0.02, cy - s * 0.1)], cz, s * 0.08, col)
    it.poly([(cx + s * 0.04, cy - s * 0.04), (cx + s * 0.3, cy - s * 0.5), (cx + s * 0.16, cy - s * 0.5), (cx - s * 0.02, cy - s * 0.1)], cz, s * 0.08, col)
    it.sphere(cx, cz + s * 0.02, s * 0.16, s * 0.2, cy - s * 0.08, s * 0.16, shade(col, 0.8))


def egg(it: CI, cx: float, cz: float, y: float, w: float, col: str, d: float | None = None) -> None:
    """An egg standing on its round end: a little taller than wide."""
    it.sphere(cx, cz, w, w if d is None else d, y, w * 1.3, col)


def balloon(it: CI, cx: float, cz: float, y: float, col: str, w: float = 0.28, h: float = 0.32) -> float:
    """A latex balloon (its bottom at y) with its knot under it; returns where the string ties on."""
    it.lathe(cx, cz, w, w, y, h, col, BALLOON)
    it.lathe(cx, cz, 0.026, 0.026, y - 0.018, 0.02, shade(col, 0.85), [[0.4, 0], [1, 0.4], [0.35, 1]])
    return y - 0.018


def weight(it: CI, cx: float, cz: float, col: str = "#c9ccd1") -> float:
    """A foil balloon weight on the floor; returns the height its strings leave from."""
    it.rbox(cx, cz, 0.075, 0.075, 0, 0.085, col, 0.35)
    it.lathe(cx, cz, 0.03, 0.03, 0.085, 0.025, col, [[1, 0], [0.4, 0.5], [0.8, 1], [0, 1]])
    return 0.1


def string(it: CI, x0: float, z0: float, y0: float, x1: float, z1: float, y1: float, col: str = STRING) -> None:
    it.loft(x0, z0, y0, x1, z1, y1, 0.004, col)


def bottle(it: CI, cx: float, cz: float, y: float, dia: float, h: float, col: str, kind: str = "wine", cap: str | None = None) -> None:
    profile = {"wine": WINE, "spirit": SPIRIT, "decanter": DECANTER}[kind]
    it.lathe(cx, cz, dia, dia, y, h, col, profile)
    if cap:
        top = {"wine": 0.33, "spirit": 0.34, "decanter": 0.5}[kind]
        it.cyl(cx, cz, dia * top * 1.1, dia * top * 1.1, y + h * 0.88, h * 0.12, cap)


def flute(it: CI, cx: float, cz: float, y: float, h: float = 0.22, fill: bool = True) -> None:
    """A champagne flute, filled two-thirds."""
    w = h * 0.32
    it.lathe(cx, cz, w, w, y, h, "glass", [[0.95, 0], [0.95, 0.03], [0.12, 0.06], [0.12, 0.45], [0.62, 0.52], [0.86, 0.75], [1, 1], [0, 1]])
    if fill:
        it.lathe(cx, cz, w * 0.82, w * 0.82, y + h * 0.49, h * 0.32, "#f1d27a", [[0.6, 0], [0.92, 0.5], [1, 1], [0, 1]])


def present(it: CI, cx: float, cz: float, y: float, w: float, d: float, h: float, col: str, rib: str) -> None:
    it.box(cx, cz, w, d, y, h, col)
    it.box(cx, cz, w * 0.14, d * 1.02, y, h * 1.005, rib)
    it.box(cx, cz, w * 1.02, d * 0.14, y, h * 1.005, rib)
    s = min(w, d) * 0.42
    it.sphere(cx - s * 0.3, cz, s * 0.55, s * 0.3, y + h, s * 0.4, rib)
    it.sphere(cx + s * 0.3, cz, s * 0.55, s * 0.3, y + h, s * 0.4, rib)


# ----------------------------------------------------------------------------- block letters

# Letters in a box 0.6 wide and 1 tall (x from the left, y up): the outline and the holes (counters) inside it. A hole
# is drawn as a second outline in the colour behind the letter, a little in front of it.
FONT: dict[str, tuple[list, list]] = {
    "H": ([(0, 0), (0.18, 0), (0.18, 0.42), (0.42, 0.42), (0.42, 0), (0.6, 0), (0.6, 1), (0.42, 1), (0.42, 0.58), (0.18, 0.58), (0.18, 1), (0, 1)], []),
    "A": ([(0, 0), (0.17, 0), (0.21, 0.2), (0.39, 0.2), (0.43, 0), (0.6, 0), (0.39, 1), (0.21, 1)], [[(0.245, 0.35), (0.355, 0.35), (0.3, 0.68)]]),
    "P": ([(0, 0), (0.18, 0), (0.18, 0.38), (0.45, 0.38), (0.6, 0.5), (0.6, 0.88), (0.45, 1), (0, 1)],
          [[(0.18, 0.53), (0.39, 0.53), (0.43, 0.58), (0.43, 0.8), (0.39, 0.85), (0.18, 0.85)]]),
    "Y": ([(0.21, 0), (0.39, 0), (0.39, 0.45), (0.6, 1), (0.41, 1), (0.3, 0.68), (0.19, 1), (0, 1), (0.21, 0.45)], []),
    "B": ([(0, 0), (0.45, 0), (0.6, 0.12), (0.6, 0.4), (0.5, 0.5), (0.58, 0.6), (0.58, 0.88), (0.45, 1), (0, 1)],
          [[(0.18, 0.58), (0.37, 0.58), (0.41, 0.62), (0.41, 0.82), (0.37, 0.86), (0.18, 0.86)],
           [(0.18, 0.14), (0.39, 0.14), (0.43, 0.18), (0.43, 0.38), (0.39, 0.42), (0.18, 0.42)]]),
    "I": ([(0.08, 0), (0.52, 0), (0.52, 0.15), (0.39, 0.15), (0.39, 0.85), (0.52, 0.85), (0.52, 1), (0.08, 1), (0.08, 0.85), (0.21, 0.85), (0.21, 0.15), (0.08, 0.15)], []),
    "R": ([(0, 0), (0.18, 0), (0.18, 0.38), (0.3, 0.38), (0.42, 0), (0.61, 0), (0.47, 0.42), (0.6, 0.52), (0.6, 0.88), (0.45, 1), (0, 1)],
          [[(0.18, 0.53), (0.39, 0.53), (0.43, 0.58), (0.43, 0.8), (0.39, 0.85), (0.18, 0.85)]]),
    "T": ([(0.21, 0), (0.39, 0), (0.39, 0.84), (0.6, 0.84), (0.6, 1), (0, 1), (0, 0.84), (0.21, 0.84)], []),
    "D": ([(0, 0), (0.4, 0), (0.6, 0.2), (0.6, 0.8), (0.4, 1), (0, 1)],
          [[(0.18, 0.16), (0.35, 0.16), (0.43, 0.27), (0.43, 0.73), (0.35, 0.84), (0.18, 0.84)]]),
    "N": ([(0, 0), (0.17, 0), (0.17, 0.62), (0.43, 0), (0.6, 0), (0.6, 1), (0.43, 1), (0.43, 0.38), (0.17, 1), (0, 1)], []),
    "E": ([(0, 0), (0.6, 0), (0.6, 0.16), (0.18, 0.16), (0.18, 0.42), (0.5, 0.42), (0.5, 0.58), (0.18, 0.58), (0.18, 0.84), (0.6, 0.84), (0.6, 1), (0, 1)], []),
    "W": ([(0, 1), (0.1, 0), (0.24, 0), (0.3, 0.42), (0.36, 0), (0.5, 0), (0.6, 1), (0.45, 1), (0.42, 0.4), (0.36, 0.76), (0.24, 0.76), (0.18, 0.4), (0.15, 1)], []),
}


def letter(it: CI, ch: str, x: float, y: float, w: float, h: float, cz: float, d: float, col: str, back: str, **kw) -> int:
    """A block letter with its bottom-left at (x, y), w wide and h tall; holes in `back`. Returns the parts used."""
    outline, holes = FONT[ch]
    sx, sy = w / 0.6, h
    it.poly([(x + a * sx, y + c * sy) for a, c in outline], cz, d, col, **kw)
    for hole in holes:
        it.poly([(x + a * sx, y + c * sy) for a, c in hole], cz + d * 0.75, d * 0.6, back)
    return 1 + len(holes)


# ----------------------------------------------------------------------------- Easter


def easter_egg_tree() -> CI:
    it = CI("easter_egg_tree", "Easter egg tree", (0.5, 0.5, 0.8))
    it.lathe(0, 0, 0.15, 0.15, 0, 0.2, "#ece6da", [[0.7, 0], [0.95, 0.2], [1, 0.55], [0.75, 0.85], [0.62, 1], [0, 1]])
    twig = "#6e5640"
    # birch twigs in two crossing planes (front-on and side-on), each with a side shoot
    front = [((0, 0.19), (-0.19, 0.72)), ((0, 0.19), (0.04, 0.79)), ((0, 0.19), (0.2, 0.66))]
    side = [((0, 0.19), (-0.17, 0.7)), ((0, 0.19), (0.17, 0.75))]
    shoots_f = [((-0.1, 0.47), (-0.2, 0.55)), ((0.1, 0.42), (0.21, 0.47))]
    shoots_s = [((-0.09, 0.46), (-0.2, 0.52)), ((0.09, 0.47), (0.2, 0.57))]
    for (a0, y0), (a1, y1) in front + shoots_f:
        it.poly(bar(a0, y0, a1, y1, 0.011), 0, 0.011, twig)
    for (a0, y0), (a1, y1) in side + shoots_s:
        it.poly(bar(a0, y0, a1, y1, 0.011), 0, 0.011, twig, axis="x")
    # painted eggs hang on threads: (plane, along, height of the hanging point)
    hangs = []
    for (a0, y0), (a1, y1) in front:
        for t in (0.62, 0.93):
            hangs.append(("z", a0 + (a1 - a0) * t, y0 + (y1 - y0) * t))
    for (a0, y0), (a1, y1) in shoots_f:
        hangs.append(("z", a1, y1))
    for (a0, y0), (a1, y1) in side:
        for t in (0.62, 0.93):
            hangs.append(("x", a0 + (a1 - a0) * t, y0 + (y1 - y0) * t))
    for (a0, y0), (a1, y1) in shoots_s:
        hangs.append(("x", a1, y1))
    for i, (plane, a, y) in enumerate(hangs):
        x, z = (a, 0.012) if plane == "z" else (0.012, a)
        drop = 0.045 + 0.02 * (i % 3)
        it.box(x, z, 0.003, 0.003, y - drop, drop, "#f2efe8")
        egg(it, x, z, y - drop - 0.052, 0.04, PASTELS[i % len(PASTELS)])
    it.finish("easter", ["egg tree", "easter tree", "painted eggs", "twigs", "spring"], ["living", "dining", "hall", "kitchen"],
              mount="surface", symbol="circle")
    return it


def easter_basket() -> CI:
    it = CI("easter_basket_eggs", "Easter basket with eggs", (0.32, 0.25, 0.3))
    wicker = "#b8894c"
    it.lathe(0, 0, 0.3, 0.22, 0, 0.12, wicker, [[0.78, 0], [0.95, 0.35], [1, 0.82], [1, 1], [0.92, 1], [0.86, 0.25], [0, 0.25]])
    it.lathe(0, 0, 0.305, 0.225, 0.1, 0.022, shade(wicker, 0.82), [[1, 0], [1, 1], [0.9, 1], [0.9, 0]])
    it.lathe(0, 0, 0.26, 0.18, 0.085, 0.05, "#97c45f", [[1, 0], [0.9, 0.55], [0.5, 0.9], [0, 1]])
    for x, z, col in [(-0.08, 0.02, 0), (-0.03, -0.04, 1), (0.03, 0.03, 2), (0.08, -0.02, 3), (0.0, 0.05, 4), (-0.06, -0.05, 5), (0.06, 0.06, 0)]:
        egg(it, x, z, 0.1 + 0.01 * ((x * 100) % 2), 0.05, PASTELS[col])
    # the handle: a wicker arch from rim to rim
    it.poly(ell_band(0, 0.115, 0.145, 0.17, 0.016, 0, 180, 10), 0, 0.022, wicker)
    ribbon_bow(it, -0.1, 0.24, 0.016, 0.08, "#f2a7c0")
    it.finish("easter", ["easter basket", "egg basket", "eggs", "wicker basket", "egg hunt"], ["living", "dining", "kitchen", "hall", "kids"],
              mount="surface")
    return it


def bunny(it: CI, cx: float, s: float, col: str, inner: str = "#f2b8c6") -> None:
    """A sitting rabbit facing the front, s times 30 cm tall."""
    it.sphere(cx, -0.015 * s, 0.12 * s, 0.15 * s, 0, 0.13 * s, col)
    for k in (-1, 1):
        it.sphere(cx + k * 0.045 * s, -0.03 * s, 0.06 * s, 0.1 * s, 0, 0.075 * s, shade(col, 0.96))
        it.sphere(cx + k * 0.025 * s, 0.05 * s, 0.03 * s, 0.045 * s, 0, 0.022 * s, shade(col, 0.96))
    it.sphere(cx, 0.035 * s, 0.085 * s, 0.08 * s, 0.11 * s, 0.08 * s, col)
    it.sphere(cx, 0.068 * s, 0.045 * s, 0.03 * s, 0.125 * s, 0.032 * s, shade(col, 1.03))
    it.sphere(cx, 0.083 * s, 0.012 * s, 0.008 * s, 0.148 * s, 0.01 * s, "#e58fa3")
    for k in (-1, 1):
        it.sphere(cx + k * 0.022 * s, 0.067 * s, 0.012 * s, 0.008 * s, 0.158 * s, 0.013 * s, "#2a2522")
        # an upright ear, tipped out a little, with its pink inside
        tilt = math.radians(8 * k)
        ear = [(0.018 * math.cos(math.radians(a)), 0.055 * math.sin(math.radians(a))) for a in range(0, 360, 30)]
        pts = [(cx + k * 0.022 * s + (ex * math.cos(tilt) + ey * math.sin(tilt)) * s, (0.24 + -ex * math.sin(tilt) + ey * math.cos(tilt)) * s) for ex, ey in ear]
        it.poly(pts, 0.03 * s, 0.012 * s, col)
        inside = [(cx + k * 0.022 * s + (ex * 0.55 * math.cos(tilt) + ey * 0.75 * math.sin(tilt)) * s, (0.24 + -ex * 0.55 * math.sin(tilt) + ey * 0.75 * math.cos(tilt)) * s) for ex, ey in ear]
        it.poly(inside, 0.037 * s, 0.004 * s, inner)
    it.sphere(cx, -0.085 * s, 0.04 * s, 0.035 * s, 0.03 * s, 0.04 * s, "#fbfaf6")


def easter_bunnies() -> CI:
    it = CI("easter_bunny_figures", "Easter bunny figures (pair)", (0.36, 0.22, 0.3))
    bunny(it, -0.08, 1.0, "#f3eee4")
    bunny(it, 0.11, 0.72, "#c9b8a3")
    it.finish("easter", ["easter bunny", "rabbit", "bunny figures", "ornament", "spring"], ["living", "hall", "dining", "kids", "garden"],
              mount="surface")
    return it


def easter_wreath() -> CI:
    it = CI("easter_wreath", "Easter wreath", (0.44, 0.1, 0.44))
    cy, R = 0.22, 0.155
    willow = ["#8a6a4a", "#76583b", "#9b7b58"]
    for i in range(18):
        a = TAU * i / 18
        it.sphere(R * math.cos(a), -0.005, 0.085, 0.05, cy + R * math.sin(a) - 0.035, 0.07, willow[i % 3])
    for i in range(8):
        a = TAU * i / 8 + 0.2
        egg(it, (R + 0.005) * math.cos(a), 0.022, cy + (R + 0.005) * math.sin(a) - 0.03, 0.045, PASTELS[i % len(PASTELS)], d=0.035)
    # little daffodils: a yellow flower with an orange trumpet, and a leaf
    for i in range(6):
        a = TAU * i / 6 + 0.6
        x, y = (R - 0.01) * math.cos(a), cy + (R - 0.01) * math.sin(a)
        it.sphere(x, 0.026, 0.045, 0.014, y - 0.022, 0.045, "#f7d23e")
        it.sphere(x, 0.035, 0.016, 0.012, y - 0.008, 0.016, "#f29a2e")
        it.sphere(x + 0.03 * math.cos(a + 1.2), 0.018, 0.05, 0.01, y + 0.03 * math.sin(a + 1.2) - 0.008, 0.016, "#6fa64a")
    ribbon_bow(it, 0, cy - R + 0.01, 0.03, 0.13, "#bfe0f2")
    it.finish("easter", ["easter wreath", "door wreath", "willow wreath", "eggs", "daffodils", "spring"], ["hall", "porch", "living", "kitchen"],
              mount="wall", wall_y=1.45)
    return it


def bunting(variant: str) -> CI:
    names = {"pastel": "Easter bunting, pastel, 3 m", "rainbow": "Party bunting, rainbow, 3 m", "union": "Party bunting, red, white and blue, 3 m",
             "hearts": "Heart garland, 3 m"}
    it = CI(f"bunting_{variant}", names[variant], (3.0, 0.03, 0.36))
    top, sag = 0.345, 0.09
    xs = [-1.48 + 2.96 * i / 10 for i in range(11)]

    def curve(x: float) -> float:
        return top - sag * (1 - (x / 1.48) ** 2)

    upper = [(x, curve(x) + 0.003) for x in xs]
    lower = [(x, curve(x) - 0.003) for x in reversed(xs)]
    it.poly(upper + lower, 0, 0.005, "#f4f1ea" if variant != "hearts" else "#c9b28a")
    n = 15 if variant != "hearts" else 17
    cols = {"pastel": PASTELS, "rainbow": RAINBOW, "union": ["#c8102e", "#f4f4f4", "#1d3e8a"], "hearts": ["#d81b3c", "#f06ba0", "#f7c6d4"]}[variant]
    for i in range(n):
        x = -1.38 + 2.76 * i / (n - 1)
        col = cols[i % len(cols)]
        if variant == "hearts":
            yc = curve(x) - 0.065
            it.poly(heart_pts(x, yc, 0.11, 0.1, 16), 0.004, 0.006, col)
        else:
            w, hgt = 0.17, 0.22
            it.poly([(x - w / 2, curve(x - w / 2)), (x + w / 2, curve(x + w / 2)), (x, curve(x) - hgt)], 0.004, 0.004, col)
    theme = {"pastel": "easter", "rainbow": "birthday", "union": "party", "hearts": "valentine's"}[variant]
    tags = {"pastel": ["bunting", "pastel", "spring", "flags"], "rainbow": ["bunting", "rainbow", "party", "flags"],
            "union": ["bunting", "street party", "jubilee", "flags"], "hearts": ["garland", "hearts", "bunting", "love"]}[variant]
    it.finish(theme, tags, ["living", "dining", "kitchen", "garden", "terrace", "kids", "hall"], mount="wall", wall_y=1.9,
              family="bunting", variant={"pastel": "Pastel", "rainbow": "Rainbow", "union": "Red, white and blue", "hearts": "Hearts"}[variant])
    return it


keep(easter_egg_tree())
keep(easter_basket())
keep(easter_bunnies())
keep(easter_wreath())
for v in ("pastel", "rainbow", "union", "hearts"):
    keep(bunting(v))


# ----------------------------------------------------------------------------- Bonfire Night


def bonfire() -> CI:
    it = CI("bonfire", "Bonfire", (1.5, 1.5, 1.9), "outdoor")
    # ash and embers under it, the flames inside a cone of logs, tongues licking out at the top
    it.lathe(0, 0, 1.46, 1.46, 0, 0.03, "#3b3632", [[1, 0], [0.9, 1], [0, 1]])
    it.lit("lathe", "ember", 0, 0, 1.1, 1.1, 0.01, 0.07, True, profile=[[1, 0], [0.7, 0.8], [0, 1]])
    it.lit("lathe", "orange", 0, 0, 0.86, 0.86, 0.04, 1.2, True, profile=FLAME)
    it.lit("lathe", "yellow", 0, 0, 0.5, 0.5, 0.05, 1.0, True, profile=FLAME)
    # narrow tongues of different heights lick out of the top of the cone
    for k, (x, z, w, y, h) in enumerate([(0.0, 0.0, 0.2, 1.05, 0.82), (0.09, 0.05, 0.15, 1.15, 0.6), (-0.09, -0.03, 0.14, 1.15, 0.55),
                                          (0.03, -0.1, 0.13, 1.2, 0.5), (-0.05, 0.09, 0.12, 1.2, 0.45), (0.1, -0.06, 0.1, 1.25, 0.36)]):
        it.lit("lathe", "yellow" if k == 0 else "orange", x, z, w, w, y, h, True, profile=FLAME)
    logs = ["#56483a", "#463b30", "#625140", "#3a3129"]
    n = 14
    for i in range(n):
        a = TAU * i / n + 0.1
        r0 = 0.62 + 0.04 * (i % 2)
        top = 1.32 + 0.08 * ((i * 7) % 3)
        it.loft(r0 * math.cos(a), r0 * math.sin(a), 0, 0.07 * math.cos(a + 0.4), 0.07 * math.sin(a + 0.4), top, 0.11, logs[i % 4], t1=0.08)
    for i in range(8):
        a = TAU * i / 8 + 0.3
        it.loft(0.5 * math.cos(a), 0.5 * math.sin(a), 0, 0.12 * math.cos(a), 0.12 * math.sin(a), 0.95, 0.08, logs[(i + 2) % 4], t1=0.06)
    # brushwood and a pallet board or two round the foot
    for i in range(7):
        a = TAU * i / 7 + 0.5
        it.sphere(0.6 * math.cos(a), 0.6 * math.sin(a), 0.26, 0.2, 0.0, 0.16, "#4b4030")
    it.finish("bonfire night", ["bonfire", "guy fawkes", "fire", "5th november", "flames"], ["garden"], symbol="circle")
    return it


def guy() -> CI:
    it = CI("guy_fawkes_guy", "Guy (stuffed figure for the bonfire)", (0.6, 0.8, 1.25), "outdoor")
    straw = "#e3c76a"
    trousers = "#3f4652"
    jacket = "#6b5844"
    # an old wooden crate to sit on
    it.box(0, -0.12, 0.5, 0.4, 0, 0.4, "#a07a4c")
    for y in (0.13, 0.27):
        it.box(0, 0.08 + 0.002, 0.5, 0.004, y, 0.012, "#6e5234")
    it.rbox(0, -0.15, 0.4, 0.24, 0.4, 0.44, jacket, 0.3)
    for k in (-1, 1):
        it.cyl(k * 0.1, 0.06, 0.15, 0.4, 0.4, 0.15, trousers, axis="z")
        it.cyl(k * 0.1, 0.24, 0.13, 0.13, 0.06, 0.4, trousers)
        it.rbox(k * 0.1, 0.28, 0.12, 0.22, 0, 0.08, "#2a2522", 0.3)
        it.sphere(k * 0.1, 0.24, 0.1, 0.1, 0.06, 0.05, straw)
        it.cyl(k * 0.235, -0.13, 0.1, 0.1, 0.56, 0.28, jacket)
        it.cyl(k * 0.235, 0.0, 0.09, 0.26, 0.53, 0.09, jacket, axis="z")
        it.sphere(k * 0.235, 0.15, 0.07, 0.06, 0.53, 0.07, straw)
    it.cyl(0, -0.14, 0.2, 0.16, 0.82, 0.06, "#a3262a")
    it.sphere(0, -0.13, 0.23, 0.22, 0.86, 0.24, "#e9dcc3")
    # the mask: rosy cheeks, eyes, a turned-up moustache and a pointed beard
    for k in (-1, 1):
        it.sphere(k * 0.045, -0.025, 0.03, 0.012, 1.0, 0.02, "#2a2522")
        it.sphere(k * 0.06, -0.03, 0.045, 0.01, 0.94, 0.035, "#e59a8f")
        it.poly([(0, 0.935), (k * 0.03, 0.945), (k * 0.075, 0.965), (k * 0.06, 0.94), (k * 0.03, 0.925), (0, 0.92)], -0.017, 0.008, "#2a2522")
    it.poly([(-0.022, 0.915), (0.022, 0.915), (0, 0.85)], -0.03, 0.01, "#2a2522")
    # a tall black hat with a buckle band
    it.lathe(0, -0.13, 0.36, 0.34, 1.06, 0.02, "#1e1d1c", [[1, 0], [1, 1], [0, 1]])
    it.lathe(0, -0.13, 0.2, 0.19, 1.07, 0.18, "#1e1d1c", [[1, 0], [0.82, 1], [0, 1]])
    it.lathe(0, -0.13, 0.205, 0.195, 1.08, 0.035, "#4a3a28", [[1, 0], [0.97, 1], [0, 1]])
    it.box(0, -0.035, 0.04, 0.006, 1.08, 0.035, "#c9a227")
    it.finish("bonfire night", ["guy", "guy fawkes", "bonfire", "5th november", "figure"], ["garden"])
    return it


def sparkler_bucket() -> CI:
    it = CI("sparkler_bucket", "Sparkler bucket with sand", (0.32, 0.3, 0.66), "outdoor")
    it.lathe(0, 0, 0.27, 0.27, 0, 0.26, "#a9b0b5", [[0.75, 0], [0.97, 0.95], [1, 1], [0.94, 1], [0.92, 0.94], [0.72, 0.06], [0, 0.06]])
    it.cyl(0, 0, 0.25, 0.25, 0.2, 0.03, "#d9c193")
    it.poly(ell_band(0, 0.25, 0.14, 0.11, 0.008, 0, 180, 8), 0, 0.008, "#7d8489")
    # sparklers stuck in the sand, three of them lit
    sticks = [(-0.05, -0.03, -0.11, -0.06, 0.55), (0.0, 0.03, 0.01, 0.09, 0.58), (0.05, -0.02, 0.12, -0.04, 0.54), (-0.02, 0.05, -0.08, 0.11, 0.5),
              (0.04, 0.05, 0.1, 0.1, 0.52), (-0.04, -0.06, -0.05, -0.12, 0.5), (0.02, -0.05, 0.06, -0.11, 0.56)]
    for i, (x0, z0, x1, z1, top) in enumerate(sticks):
        it.loft(x0, z0, 0.22, x1, z1, top, 0.005, "#7e8387")
        if i < 3:
            it.lit("sphere", "white", x1, z1, 0.05, 0.05, top - 0.02, 0.05, True)
            it.poly(star_pts(x1, top + 0.005, 0.045, 0.012, 6), z1, 0.004, LIT["gold"][0], **bind("gold", True))
    it.finish("bonfire night", ["sparklers", "sparkler bucket", "sand bucket", "fireworks", "5th november"], ["garden", "terrace", "porch"],
              symbol="circle")
    return it


def firework_rack() -> CI:
    it = CI("firework_launch_rack", "Firework launch rack with rockets", (1.0, 0.5, 0.95), "outdoor")
    wood = "#9c7a4e"
    it.box(0, -0.05, 0.9, 0.22, 0.3, 0.03, wood)
    for x in (-0.4, 0.4):
        it.box(x, -0.05, 0.05, 0.05, 0, 0.3, shade(wood, 0.85))
        it.box(x, -0.05, 0.05, 0.2, 0, 0.03, shade(wood, 0.85))
    tubes = [-0.3, -0.18, -0.06, 0.06, 0.18, 0.3]
    rockets = {0: "#c8102e", 2: "#2f6fd6", 4: "#f2b31b"}
    for i, x in enumerate(tubes):
        it.cyl(x, -0.05, 0.055, 0.055, 0.33, 0.33, "#3d4247")
        if i in rockets:
            it.cyl(x, -0.05, 0.042, 0.042, 0.66, 0.2, rockets[i])
            it.lathe(x, -0.05, 0.044, 0.044, 0.86, 0.08, "#e9e6df", CONE)
    # two firework cakes on the ground in front, their fuses out
    for x, col in ((-0.22, "#7b2fa0"), (0.2, "#1f8a5a")):
        it.box(x, 0.12, 0.25, 0.25, 0, 0.18, col, top="#2c2c2c")
        for dx in (-0.06, 0.06):
            for dz in (-0.06, 0.06):
                it.cyl(x + dx, 0.12 + dz, 0.045, 0.045, 0.17, 0.012, "#bdb5a6")
        it.box(x + 0.135, 0.12, 0.02, 0.005, 0.03, 0.005, "#3e7d3a")
    it.finish("bonfire night", ["fireworks", "rockets", "launch rack", "firework cakes", "5th november"], ["garden"])
    return it


def fire_lanterns() -> CI:
    it = CI("garden_fire_lanterns", "Garden fire lanterns on stakes (3)", (1.1, 0.25, 1.45), "outdoor")
    black = "#26282b"
    for k, (x, top) in enumerate([(-0.4, 1.05), (0.0, 1.15), (0.4, 0.95)]):
        it.cyl(x, 0, 0.022, 0.022, 0, top, black)
        it.box(x, 0, 0.17, 0.17, top, 0.015, black)
        for dx in (-0.075, 0.075):
            for dz in (-0.075, 0.075):
                it.box(x + dx, dz, 0.014, 0.014, top + 0.015, 0.19, black)
        it.cyl(x, 0, 0.06, 0.06, top + 0.015, 0.055, "#f1e9d6")
        it.flame(x, 0, top + 0.07, 0.035, 0.07)
        it.p("loft", x, 0, 0.2, 0.2, top + 0.205, 0.07, black, tx=x, tz=0, tw=0.03, td=0.03)
        it.poly(ell_band(x, top + 0.272, 0.024, 0.024, 0.006, 0, 180, 6), 0, 0.006, black)
    it.finish("bonfire night", ["fire lanterns", "garden torches", "lanterns", "flame", "stake lights"], ["garden", "terrace", "porch"])
    return it


keep(bonfire())
keep(guy())
keep(sparkler_bucket())
keep(firework_rack())
keep(fire_lanterns())


# ----------------------------------------------------------------------------- birthdays

BUNCHES = {
    "rainbow": ("Rainbow", ["#e0303a", "#f5cf1d", "#2f6fd6", "#33a852", "#8a4fd1"]),
    "pink_gold": ("Pink and gold", ["#f48fb1", GOLD_FOIL, "#fbe3ea", "#e86a98", GOLD_FOIL]),
    "blue_silver": ("Blue and silver", ["#2f6fd6", "#c9ced6", "#8cc4f2", "#1d4e89", "#c9ced6"]),
}


def balloon_bunch(key: str) -> CI:
    variant, cols = BUNCHES[key]
    it = CI(f"balloon_bunch_{key}", f"Balloon bunch, {variant.lower()}", (0.72, 0.66, 1.85))
    y0 = weight(it, 0, 0)
    for (x, z, y), col in zip([(0.0, 0.0, 1.5), (-0.2, 0.08, 1.33), (0.2, -0.06, 1.36), (-0.06, -0.18, 1.22), (0.12, 0.18, 1.2)], cols):
        knot = balloon(it, x, z, y, col)
        string(it, 0, 0, y0, x, z, knot)
    it.finish("birthday", ["balloons", "balloon bunch", "party", "helium balloons"], ["living", "dining", "kitchen", "kids", "garden", "hall"],
              family="balloon_bunch", variant=variant, symbol="circle")
    return it


def balloon_arch(key: str) -> CI:
    variant = {"rainbow": "Rainbow", "pink_white": "Pink, white and gold"}[key]
    cols = RAINBOW if key == "rainbow" else ["#f48fb1", "#fbfaf6", GOLD_FOIL, "#f8bcd0"]
    it = CI(f"balloon_arch_{key}", f"Balloon arch, {variant.lower()}", (2.7, 0.52, 2.62))
    a, b, base = 1.1, 2.05, 0.3
    for x in (-a, a):
        it.rbox(x, 0, 0.3, 0.3, 0, 0.16, "#f2f2ee", 0.15)
    # 14 clusters at even steps along the arch (an ellipse's angle steps bunch up at the top)
    fine = [(a * math.cos(math.pi * k / 400), base + b * math.sin(math.pi * k / 400)) for k in range(401)]
    run = [0.0]
    for (x0, y0), (x1, y1) in zip(fine, fine[1:]):
        run.append(run[-1] + math.hypot(x1 - x0, y1 - y0))
    stations = 14
    for i in range(stations):
        goal = run[-1] * i / (stations - 1)
        k = min(range(401), key=lambda j: abs(run[j] - goal))
        t = math.pi * k / 400
        px, py = fine[k]
        nx, ny = math.cos(t) / a, math.sin(t) / b
        ln = math.hypot(nx, ny)
        nx, ny = nx / ln, ny / ln
        col = cols[i % len(cols)]
        # four balloons round the arch's frame: two in its plane, two before and behind it
        for k, (dn, dz) in enumerate(((0.1, 0), (-0.1, 0), (0, 0.11), (0, -0.11))):
            s = 0.26 if k < 2 else 0.24
            it.sphere(px + nx * dn, dz, s, s, py + ny * dn - s / 2, s * 1.08, col if k < 2 else cols[(i + 1) % len(cols)])
    it.finish("birthday", ["balloon arch", "balloons", "party", "garland", "backdrop"], ["living", "dining", "garden", "hall", "kids"],
              family="balloon_arch", variant=variant)
    return it


def digit_polys(n: int) -> list[list[tuple[float, float]]]:
    """The pieces of a foil number balloon (a digit 0.56 wide and 0.86 tall, x from its middle, y from its bottom)."""
    t = 0.15
    ring = lambda cy, rx, ry: [ell_band(0, cy, rx, ry, t, -90, 90, 10), ell_band(0, cy, rx, ry, t, 90, 270, 10)]  # noqa: E731
    if n == 0:
        return ring(0.43, 0.28, 0.43)
    if n == 1:
        return [[(-0.17, 0), (0.25, 0), (0.25, 0.13), (0.12, 0.13), (0.12, 0.86), (-0.01, 0.86), (-0.2, 0.67), (-0.12, 0.58), (-0.03, 0.66),
                 (-0.03, 0.13), (-0.17, 0.13)]]
    if n == 2:
        x1, y1 = 0.26 * math.cos(math.radians(-38)), 0.6 + 0.26 * math.sin(math.radians(-38))
        return [ell_band(0, 0.6, 0.26, 0.26, t, 165, -38, 10), bar(x1 - 0.05, y1 + 0.03, -0.22, 0.1, t), rect(-0.28, 0, 0.28, 0.14)]
    if n == 3:
        return [ell_band(0, 0.64, 0.24, 0.22, t, 155, -90, 10), ell_band(0, 0.25, 0.27, 0.25, t, 90, -155, 10)]
    if n == 4:
        return [rect(0.07, 0, 0.21, 0.86), rect(-0.28, 0.2, 0.28, 0.34), bar(-0.22, 0.27, 0.12, 0.84, t)]
    if n == 5:
        return [rect(-0.21, 0.72, 0.26, 0.86), rect(-0.21, 0.44, -0.07, 0.86), ell_band(0, 0.27, 0.27, 0.27, t, 135, -150, 10)]
    if n == 6:
        return ring(0.25, 0.28, 0.25) + [ell_band(0.02, 0.43, 0.26, 0.43, t, 65, 190, 10)]
    if n == 7:
        return [[(-0.28, 0.86), (0.28, 0.86), (0.28, 0.75), (-0.01, 0), (-0.17, 0), (0.1, 0.72), (-0.28, 0.72)]]
    if n == 8:
        return ring(0.64, 0.24, 0.22) + ring(0.24, 0.28, 0.24)
    if n == 9:
        return [[(-x, 0.86 - y) for x, y in p] for p in digit_polys(6)]
    raise ValueError(n)


def number_balloon(n: int) -> CI:
    it = CI(f"number_balloon_{n}", f"Number balloon {n}, gold foil", (0.62, 0.2, 1.95))
    base = 1.07
    pieces = digit_polys(n)
    # the ribbon ties on at the bottom of the number nearest its middle and hangs straight down to the weight
    pts = [p for piece in pieces for p in piece]
    y_low = min(q[1] for q in pts)
    xs = [q[0] for q in pts if q[1] < y_low + 0.012]
    x = max(-0.2, min(0.2, (min(xs) + max(xs)) / 2))
    low = (x, y_low)
    y0 = weight(it, x, 0, "#d8ac3c")
    string(it, x, 0, y0, x, 0, base + max(0.02, low[1] + 0.02), "#d8ac3c")
    for piece in pieces:
        it.poly([(x, base + y) for x, y in piece], 0, 0.1, GOLD_FOIL)
    it.finish("birthday", ["number balloon", "foil balloon", "age", "party", "anniversary"], ["living", "dining", "kitchen", "kids", "garden", "hall"],
              family="number_balloon", variant=str(n))
    return it


def birthday_banner() -> CI:
    it = CI("birthday_banner", "Happy Birthday banner", (2.6, 0.03, 0.36))
    top, sag = 0.345, 0.05
    xs = [-1.28 + 2.56 * i / 10 for i in range(11)]

    def curve(x: float) -> float:
        return top - sag * (1 - (x / 1.28) ** 2)

    it.poly([(x, curve(x) + 0.003) for x in xs] + [(x, curve(x) - 0.003) for x in reversed(xs)], 0, 0.005, "#f4f1ea")
    cards = ["#e63b5a", "#2f6fd6", "#f4b62f", "#3fae6a", "#8a4fd1"]
    text = "HAPPY BIRTHDAY"
    step = 0.178
    x = -step * (len(text) - 1) / 2
    k = 0
    for ch in text:
        if ch != " ":
            col = cards[k % len(cards)]
            w, hgt = 0.155, 0.24
            yt = curve(x)
            it.poly([(x - w / 2, yt), (x + w / 2, yt), (x + w / 2, yt - hgt), (x, yt - hgt + 0.045), (x - w / 2, yt - hgt)], 0.004, 0.004, col)
            letter(it, ch, x - 0.05, yt - 0.165, 0.1, 0.12, 0.0075, 0.003, "#fbfaf6", col)
            k += 1
        x += step
    it.finish("birthday", ["banner", "happy birthday", "bunting", "party", "letters"], ["living", "dining", "kitchen", "kids", "garden", "hall"],
              mount="wall", wall_y=1.85)
    return it


def birthday_cake() -> CI:
    it = CI("birthday_cake_candles", "Birthday cake with candles", (0.32, 0.32, 0.4))
    it.lathe(0, 0, 0.12, 0.12, 0, 0.1, "#f4f2ee", [[1, 0], [0.9, 0.1], [0.2, 0.25], [0.2, 0.85], [0.5, 0.9], [1, 0.95], [1, 1], [0, 1]])
    it.cyl(0, 0, 0.32, 0.32, 0.095, 0.012, "#f4f2ee")
    it.cyl(0, 0, 0.24, 0.24, 0.107, 0.1, "#f7c6d4")
    it.lathe(0, 0, 0.245, 0.245, 0.17, 0.045, "#fbf6ef", [[1, 0], [1, 0.5], [0.95, 0.85], [0.8, 1], [0, 1]])
    for i in range(14):
        a = TAU * i / 14
        it.sphere(0.103 * math.cos(a), 0.103 * math.sin(a), 0.028, 0.028, 0.206, 0.024, "#fbf6ef" if i % 2 else "#f29bb6")
    for i in range(6):
        a = TAU * i / 6 + 0.3
        it.sphere(0.118 * math.cos(a), 0.118 * math.sin(a), 0.014, 0.014, 0.14, 0.012, ["#e0303a", "#2f6fd6", "#33a852"][i % 3])
    stripes = ["#5da9e9", "#f29bb6", "#f5cf1d", "#8bd17c", "#c39bd3"]
    for i in range(5):
        a = TAU * i / 5 + 0.4
        x, z = 0.055 * math.cos(a), 0.055 * math.sin(a)
        it.cyl(x, z, 0.009, 0.009, 0.215, 0.07, stripes[i])
        it.cyl(x, z, 0.0025, 0.0025, 0.285, 0.008, "#2b2b2b")
        it.flame(x, z, 0.29, 0.016, 0.034)
    it.lit("sphere", "flame", 0, 0, 0.012, 0.012, 0.39, 0.004)
    it.finish("birthday", ["birthday cake", "cake", "candles", "cake stand", "party"], ["dining", "kitchen", "living"], mount="surface",
              symbol="circle")
    return it


def party_table() -> CI:
    it = CI("party_table_set", "Party table, laid for six", (1.82, 0.78, 0.92), "table")
    it.box(0, 0, 1.78, 0.74, 0.715, 0.025, "#f4f4f2")
    it.box(0, 0, 1.82, 0.78, 0.56, 0.18, "#f7c6d4")
    for x in (-0.8, 0.8):
        for z in (-0.3, 0.3):
            it.box(x, z, 0.04, 0.04, 0, 0.56, "#d8d6d0")
    hats = ["#e0303a", "#2f6fd6", "#f5cf1d", "#33a852", "#8a4fd1", "#f28c1c"]
    k = 0
    for z in (-0.22, 0.22):
        for x in (-0.55, 0.0, 0.55):
            it.cyl(x, z, 0.23, 0.23, 0.74, 0.008, "#fbfaf6")
            it.lathe(x + 0.17, z * 0.6, 0.07, 0.07, 0.74, 0.1, hats[(k + 2) % 6], [[0.8, 0], [1, 1], [0.92, 1], [0.72, 0.08], [0, 0.08]])
            it.lathe(x, z, 0.11, 0.11, 0.748, 0.15, hats[k], CONE)
            it.sphere(x, z, 0.03, 0.03, 0.89, 0.03, "#fbfaf6")
            k += 1
    for x in (-0.28, 0.28):
        it.lathe(x, 0, 0.18, 0.18, 0.74, 0.07, "#fbfaf6", [[0.5, 0], [1, 0.8], [1, 1], [0.9, 1], [0.45, 0.15], [0, 0.15]])
        it.sphere(x, 0, 0.14, 0.14, 0.775, 0.045, "#e8b45a")
    it.lathe(0, 0.02, 0.1, 0.1, 0.74, 0.18, "glass", [[0.8, 0], [1, 0.1], [0.95, 0.8], [1, 1], [0, 1]])
    it.lathe(0, 0.02, 0.09, 0.09, 0.75, 0.11, "#f39a2a", [[0.85, 0], [1, 0.2], [0.95, 1], [0, 1]])
    it.finish("birthday", ["party table", "kids party", "paper plates", "party hats", "birthday"], ["dining", "kitchen", "garden", "kids", "living"],
              symbol="rect")
    return it


def gift_table() -> CI:
    it = CI("gift_table", "Gift table with presents and cards", (1.22, 0.56, 1.1), "table")
    it.box(0, 0, 1.2, 0.55, 0.71, 0.03, "#f4f4f2")
    it.box(0, 0, 1.22, 0.56, 0.48, 0.24, "#e9e4f2")
    for x in (-0.55, 0.55):
        for z in (-0.22, 0.22):
            it.box(x, z, 0.04, 0.04, 0, 0.48, "#7a5a3c")
    y = 0.74
    present(it, -0.36, -0.06, y, 0.3, 0.26, 0.2, "#2f6fd6", "#f5cf1d")
    present(it, -0.35, -0.06, y + 0.2, 0.18, 0.16, 0.12, "#e63b5a", "#fbfaf6")
    present(it, 0.02, -0.1, y, 0.24, 0.22, 0.16, "#3fae6a", "#f29bb6")
    present(it, 0.36, -0.05, y, 0.2, 0.2, 0.26, "#8a4fd1", GOLD_FOIL)
    # a gift bag with rope handles and tissue paper
    it.box(0.12, 0.13, 0.2, 0.1, y, 0.24, "#f5cf1d")
    it.poly(ell_band(0.12, y + 0.24, 0.06, 0.07, 0.008, 0, 180, 8), 0.13, 0.006, "#2b2b2b")
    it.p("loft", 0.12, 0.13, 0.16, 0.06, y + 0.24, 0.07, "#fbfaf6", tx=0.12, tz=0.13, tw=0.02, td=0.02)
    # birthday cards standing open
    for x, col in ((-0.12, "#fbfaf6"), (-0.02, "#f7c6d4"), (0.38, "#bfe0f2")):
        it.poly([(0.13, y), (0.21, y), (0.17, y + 0.15)], x, 0.11, col, axis="x")
    it.finish("birthday", ["gift table", "presents", "birthday cards", "gifts", "party"], ["living", "dining", "hall"], symbol="rect")
    return it


for key in BUNCHES:
    keep(balloon_bunch(key))
keep(balloon_arch("rainbow"))
keep(balloon_arch("pink_white"))
for n in range(10):
    keep(number_balloon(n))
keep(birthday_banner())
keep(birthday_cake())
keep(party_table())
keep(gift_table())


# ----------------------------------------------------------------------------- Valentine's Day


def heart_balloons() -> CI:
    it = CI("heart_balloons", "Heart balloons (3)", (0.86, 0.34, 1.78))
    y0 = weight(it, 0, 0, "#d81b3c")
    for x, z, y, col in [(0.0, -0.06, 1.34, "#d81b3c"), (-0.2, 0.07, 1.12, "#f06ba0"), (0.2, 0.03, 1.16, "#c2102f")]:
        it.poly(heart_pts(x, y + 0.21, 0.45, 0.42), z, 0.09, col)
        string(it, 0, 0, y0, x, z, y + 0.005)
    it.finish("valentine's", ["heart balloons", "foil balloons", "hearts", "love", "anniversary"], ["living", "bedroom", "dining", "hall"])
    return it


def rose_bouquet() -> CI:
    it = CI("rose_bouquet_vase", "Bouquet of red roses in a vase", (0.4, 0.4, 0.62), "vase")
    it.lathe(0, 0, 0.15, 0.15, 0, 0.24, "glass", [[0.7, 0], [1, 0.12], [0.88, 0.7], [0.62, 0.86], [0.75, 1], [0, 1]])
    it.lathe(0, 0, 0.125, 0.125, 0.01, 0.15, "#cfe3e8", [[0.72, 0], [0.98, 0.18], [0.9, 1], [0, 1]])
    it.cyl(0, 0, 0.1, 0.1, 0.195, 0.025, "#c8102e")
    stems = [(0.07, 0.0), (-0.06, 0.05), (0.0, -0.08), (-0.05, -0.05), (0.05, 0.07)]
    for x, z in stems:
        it.loft(0, 0, 0.05, x, z, 0.44, 0.008, "#3d6b2f")
    heads = [(0.0, 0.0, 0.52)] + [(0.055 * math.cos(TAU * i / 4), 0.055 * math.sin(TAU * i / 4), 0.495) for i in range(4)] + \
            [(0.105 * math.cos(TAU * i / 7 + 0.4), 0.105 * math.sin(TAU * i / 7 + 0.4), 0.45) for i in range(7)]
    for i, (x, z, y) in enumerate(heads):
        col = ["#b0102a", "#9e0c24", "#c0182f"][i % 3]
        it.sphere(x, z, 0.068, 0.068, y, 0.062, col)
        it.sphere(x, z, 0.036, 0.036, y + 0.045, 0.024, shade(col, 0.72))
    for i in range(6):
        a = TAU * i / 6 + 0.2
        it.sphere(0.13 * math.cos(a), 0.13 * math.sin(a), 0.09, 0.05, 0.4, 0.025, "#2f5d2a", rot=-math.degrees(a))
    for i in range(5):
        a = TAU * i / 5 + 0.9
        it.sphere(0.135 * math.cos(a), 0.135 * math.sin(a), 0.035, 0.035, 0.47, 0.03, "#f5f5f0")
    it.finish("valentine's", ["roses", "bouquet", "red roses", "flowers", "vase", "love"], ["living", "dining", "bedroom", "hall", "kitchen"],
              mount="surface", symbol="circle")
    return it


def heart_light() -> CI:
    it = CI("heart_marquee_light", "Heart marquee light", (0.46, 0.1, 0.45), "deco")
    it.box(0, -0.005, 0.16, 0.07, 0, 0.02, "#2b2b2b")
    it.poly(heart_pts(0, 0.235, 0.44, 0.41), -0.012, 0.05, "#c8102e")
    it.poly(heart_pts(0, 0.235, 0.38, 0.35), 0.014, 0.004, "#f4ece4")
    pts = heart_pts(0, 0.235, 0.38, 0.35, 16)
    for x, y in pts:
        it.bulb(x * 0.94, 0.03, 0.235 + (y - 0.235) * 0.92, 0.028, "warm")
    it.finish("valentine's", ["heart light", "marquee light", "hearts", "love", "lamp"], ["living", "bedroom", "dining", "kids"], mount="surface")
    return it


def valentine_candles() -> CI:
    it = CI("valentine_candles_petals", "Candles with rose petals on a slate tray", (0.46, 0.25, 0.26), "candle")
    it.rbox(0, 0, 0.46, 0.23, 0, 0.015, "#3a3d42", 0.3)
    for x, z, h in [(-0.13, -0.03, 0.2), (-0.04, -0.04, 0.15), (0.05, -0.03, 0.1)]:
        it.cyl(x, z, 0.075, 0.075, 0.015, h, "#f3ead8")
        it.cyl(x, z, 0.004, 0.004, 0.015 + h, 0.008, "#2b2b2b")
        it.flame(x, z, 0.02 + h, 0.022, 0.035)
    for x, z in [(0.14, 0.05), (0.05, 0.07), (0.17, -0.05)]:
        it.lathe(x, z, 0.055, 0.055, 0.015, 0.055, "#b3122e", [[0.85, 0], [1, 0.85], [0.95, 1], [0.85, 0.15], [0, 0.15]])
        it.flame(x, z, 0.04, 0.016, 0.025)
    for i in range(10):
        x = -0.19 + 0.042 * i
        z = 0.08 * math.sin(i * 2.3)
        if -0.18 < x < 0.08 or abs(z) > 0.04:
            it.sphere(x, z if abs(z) < 0.09 else 0.09 * (1 if z > 0 else -1), 0.026, 0.02, 0.015, 0.006, "#b3122e")
    it.finish("valentine's", ["candles", "rose petals", "led candles", "romantic", "slate tray"], ["dining", "bedroom", "living", "bath"],
              mount="surface")
    return it


keep(heart_balloons())
keep(rose_bouquet())
keep(heart_light())
keep(valentine_candles())


# ----------------------------------------------------------------------------- New Year


def champagne() -> CI:
    it = CI("champagne_bucket_glasses", "Champagne in an ice bucket with four flutes", (0.48, 0.42, 0.38))
    it.lathe(0, 0, 0.48, 0.42, 0, 0.02, "#c9ccd1", [[1, 0], [1, 1], [0.94, 1], [0.94, 0.3], [0, 0.3]])
    bx, bz = -0.1, -0.06
    it.lathe(bx, bz, 0.21, 0.21, 0.02, 0.22, "#b9bec4", [[0.75, 0], [1, 0.92], [1.0, 1], [0.94, 1], [0.7, 0.06], [0, 0.06]])
    for dx in (-1, 1):
        it.cyl(bx + dx * 0.108, bz, 0.012, 0.03, 0.19, 0.03, "#9aa0a6", axis="x")
    it.lathe(bx, bz, 0.085, 0.085, 0.04, 0.3, "#1d3b2a", WINE)
    it.lathe(bx, bz, 0.035, 0.035, 0.27, 0.075, "#c9a227", [[1, 0], [0.85, 0.8], [0.9, 1], [0, 1]])
    for i in range(6):
        a = TAU * i / 6 + 0.3
        it.p("box", bx + 0.065 * math.cos(a), bz + 0.065 * math.sin(a), 0.04, 0.04, 0.2, 0.04, "#dceef7", rot=math.degrees(a) * 0.7)
    for x, z in [(0.13, -0.1), (0.17, 0.05), (0.06, 0.13), (-0.08, 0.13)]:
        flute(it, x, z, 0.02, 0.22)
    it.finish("new year", ["champagne", "ice bucket", "flutes", "toast", "fizz", "party"], ["dining", "living", "kitchen", "terrace"],
              mount="surface", symbol="circle")
    return it


def new_year_sign() -> CI:
    it = CI("happy_new_year_sign_lit", "Happy New Year light sign", (0.92, 0.04, 0.52))
    board = "#15181c"
    it.rbox(0, -0.008, 0.92, 0.012, 0, 0.52, board, 0.25)
    for x in (-0.4, 0.4):
        it.cyl(x, 0.002, 0.018, 0.018, 0.47, 0.018, "#c9ccd1", axis="z")
    line = [("HAPPY", 0.29, 0.15), ("NEW YEAR", 0.07, 0.15)]
    for text, y, hgt in line:
        w = hgt * 0.6
        step = w + 0.022
        gap = 0.05
        total = sum(step if c != " " else gap for c in text) - 0.022
        x = -total / 2
        for ch in text:
            if ch == " ":
                x += gap
                continue
            letter(it, ch, x, y, w, hgt, 0.0035, 0.007, LIT["gold"][0], board, **bind("gold"))
            x += step
    for x, y in ((-0.36, 0.38), (0.36, 0.36), (-0.33, 0.13), (0.38, 0.12)):
        it.poly(star_pts(x, y, 0.035, 0.014), 0.003, 0.006, LIT["white"][0], **bind("white"))
    it.finish("new year", ["happy new year", "light sign", "led sign", "neon sign", "new year's eve", "hogmanay"],
              ["living", "dining", "kitchen", "hall"], mount="wall", wall_y=1.5)
    return it


def confetti_cannons() -> CI:
    it = CI("confetti_cannons", "Confetti cannons (3) in a crate", (0.32, 0.22, 0.6))
    it.box(0, -0.02, 0.28, 0.16, 0, 0.14, "#c9a87a")
    for y in (0.04, 0.09):
        it.box(0, 0.06 + 0.002, 0.28, 0.004, y, 0.012, "#9c7a4e")
    for x, h, col in [(-0.08, 0.56, GOLD_FOIL), (0.0, 0.5, "#e8a0b4"), (0.08, 0.45, "#c9ced6")]:
        it.cyl(x, -0.02, 0.06, 0.06, 0.02, h, col)
        it.cyl(x, -0.02, 0.064, 0.064, 0.02 + h * 0.62, 0.02, shade(col, 0.75))
        it.cyl(x, -0.02, 0.064, 0.064, 0.02 + h - 0.012, 0.012, "#fbfaf6")
    flecks = ["#e0303a", "#f5cf1d", "#2f6fd6", "#33a852", "#8a4fd1", GOLD_FOIL, "#f29bb6"]
    for i in range(10):
        x = -0.14 + 0.03 * i
        z = 0.07 + 0.03 * math.sin(i * 1.7)
        it.p("box", x, z, 0.014, 0.008, 0, 0.002, flecks[i % len(flecks)], rot=37 * i)
    it.finish("new year", ["confetti cannon", "party popper", "confetti", "new year's eve", "party"], ["living", "dining", "kitchen", "garden"],
              mount="surface")
    return it


keep(champagne())
keep(new_year_sign())
keep(confetti_cannons())


# ----------------------------------------------------------------------------- home bar

BOTTLES = ["#3c1f0e", "#cfe6e0", "#4a0f1a", "#b5651d", "#1d3b2a", "#e7d9a8", "#2d4a6e"]


def bar_cart() -> CI:
    it = CI("bar_cart", "Bar cart, brass and glass", (0.82, 0.46, 0.9), "table")
    for x in (-0.33, 0.33):
        for z in (-0.19, 0.19):
            it.cyl(x, z, 0.02, 0.02, 0.08, 0.77 if x > 0 else 0.8, BRASS)
    for y in (0.24, 0.62):
        it.box(0, 0, 0.68, 0.4, y, 0.01, "#2a2d31")
        for z in (-0.2, 0.2):
            it.box(0, z, 0.68, 0.012, y + 0.01, 0.035, BRASS)
        for x in (-0.34, 0.34):
            it.box(x, 0, 0.012, 0.4, y + 0.01, 0.035, BRASS)
    # the push handle at the back end, wheels at the front end, small feet at the back
    it.cyl(-0.39, 0, 0.025, 0.38, 0.85, 0.025, BRASS, axis="z")
    for z in (-0.19, 0.19):
        it.box(-0.365, z, 0.05, 0.012, 0.86, 0.012, BRASS)
        it.cyl(0.31, z * 1.12, 0.17, 0.025, 0.0, 0.17, "#2b2b2b", axis="z")
        it.cyl(0.31, z * 1.12, 0.05, 0.03, 0.06, 0.05, BRASS, axis="z")
        it.cyl(-0.33, z, 0.03, 0.03, 0, 0.08, BRASS)
    top = 0.63
    bottle(it, -0.22, -0.08, top, 0.08, 0.27, BOTTLES[1], "spirit", "#2b2b2b")
    bottle(it, -0.1, -0.1, top, 0.09, 0.24, BOTTLES[3], "decanter")
    bottle(it, 0.02, -0.08, top, 0.075, 0.27, BOTTLES[2], "wine", "#7a1f2b")
    bottle(it, -0.22, 0.08, top, 0.08, 0.26, BOTTLES[0], "spirit", "#c9a227")
    it.lathe(0.2, -0.08, 0.085, 0.085, top, 0.22, "#c9ccd1", [[0.85, 0], [1, 0.1], [1, 0.6], [0.6, 0.72], [0.55, 0.85], [0.3, 1], [0, 1]])
    for x, z in [(0.05, 0.1), (0.15, 0.08), (0.25, 0.1)]:
        it.lathe(x, z, 0.075, 0.075, top, 0.085, "glass", TUMBLER)
    low = 0.25
    it.lathe(-0.15, 0, 0.18, 0.18, low, 0.18, "#b9bec4", [[0.8, 0], [1, 0.9], [1, 1], [0.94, 1], [0.76, 0.08], [0, 0.08]])
    for z in (-0.06, 0.06):
        it.cyl(0.15, z, 0.3, 0.08, low + 0.002, 0.08, BOTTLES[4] if z < 0 else BOTTLES[2], axis="x")
    it.finish("home bar", ["bar cart", "drinks trolley", "bar trolley", "cocktails", "brass"], ["living", "dining", "kitchen", "games"],
              surface=True)
    return it


def counter_parts(it: CI, oz: float) -> None:
    """A home bar counter 1.9 m wide, 0.7 m deep and 1.08 m tall, its front (the guests' side) at +z, centred at oz."""
    wood, panel = "wood", "#3d332b"
    cz = oz - 0.05
    it.box(0, cz + 0.255, 1.8, 0.04, 0.1, 0.93, panel)
    for x in (-0.88, 0.88):
        it.box(x, cz, 0.04, 0.55, 0.1, 0.93, panel)
    it.box(0, cz, 1.8, 0.55, 0.1, 0.03, panel)
    it.box(0, cz + 0.02, 1.76, 0.5, 0.0, 0.1, "#2a2522")
    for y in (0.42, 0.72):
        it.box(0, cz - 0.02, 1.72, 0.44, y, 0.025, wood)
    for i in range(4):
        x = -0.66 + 0.44 * i
        it.box(x, cz + 0.28, 0.38, 0.012, 0.18, 0.76, shade(panel, 1.25))
    it.box(0, oz, 1.9, 0.7, 1.03, 0.05, "#2b2d30", top="#3a3d41")
    # a brass foot rail on brackets, and LED strips under the top and along the plinth
    it.cyl(0, cz + 0.36, 1.7, 0.05, 0.19, 0.05, BRASS, axis="x")
    for x in (-0.75, 0, 0.75):
        it.box(x, cz + 0.31, 0.03, 0.1, 0.2, 0.03, BRASS)
    it.lit("box", "warm", 0, cz + 0.27, 1.76, 0.012, 1.012, 0.012)
    it.lit("box", "warm", 0, cz + 0.255, 1.74, 0.01, 0.005, 0.01)
    for i, x in enumerate((-0.6, -0.48, 0.4, 0.52)):
        bottle(it, x, cz - 0.08, 0.445, 0.08, 0.26, BOTTLES[i + 1], "spirit" if i % 2 else "wine")
    for x in (-0.15, -0.05, 0.05):
        it.lathe(x, cz - 0.08, 0.075, 0.075, 0.745, 0.09, "glass", TUMBLER)


def stool_parts(it: CI, cx: float, cz: float) -> None:
    """A backless bar stool 0.42 m across with a 0.76 m seat, a footrest ring of rungs."""
    for sx in (-1, 1):
        for sz in (-1, 1):
            it.loft(cx + sx * 0.175, cz + sz * 0.175, 0, cx + sx * 0.11, cz + sz * 0.11, 0.69, 0.024, "dark", t1=0.022)
    r = 0.175 - 0.065 * 0.3 / 0.69
    for s in (-1, 1):
        it.box(cx, cz + s * r, 2 * r, 0.018, 0.29, 0.018, "metal")
        it.box(cx + s * r, cz, 0.018, 2 * r, 0.29, 0.018, "metal")
    it.cyl(cx, cz, 0.27, 0.27, 0.68, 0.02, "dark")
    it.lathe(cx, cz, 0.38, 0.38, 0.69, 0.07, "cushion", [[0.92, 0], [1, 0.35], [0.96, 0.8], [0.75, 1], [0, 1]])


def home_bar_counter() -> CI:
    it = CI("home_bar_counter", "Home bar counter with foot rail and LED strip", (1.9, 0.7, 1.08), "table")
    counter_parts(it, 0)
    it.finish("home bar", ["bar counter", "home bar", "breakfast bar", "led strip", "foot rail", "pub"], ["living", "games", "kitchen", "garden", "cellar"],
              surface=True, symbol="rect")
    return it


def bar_stool() -> CI:
    it = CI("bar_stool_round", "Bar stool, round seat", (0.42, 0.42, 0.76), "seating")
    stool_parts(it, 0, 0)
    it.finish("home bar", ["bar stool", "stool", "counter stool", "high stool"], ["kitchen", "living", "games", "dining"], symbol="circle")
    return it


def home_bar_set() -> CI:
    it = CI("home_bar_set", "Home bar counter with three stools", (1.9, 1.3, 1.08), "table")
    counter_parts(it, -0.3)
    for x in (-0.62, 0, 0.62):
        stool_parts(it, x, 0.43)
    it.finish("home bar", ["bar counter", "home bar", "bar stools", "led strip", "pub", "bar set"], ["living", "games", "kitchen", "garden", "cellar"],
              symbol="rect")
    return it


def back_bar_shelves() -> CI:
    it = CI("back_bar_shelves", "Back bar shelves with mirror and LED strips", (1.5, 0.26, 1.0), "storage")
    it.box(0, -0.12, 1.5, 0.02, 0, 1.0, "wood")
    it.box(0, -0.105, 1.36, 0.01, 0.04, 0.92, "glass")
    for x in (-0.74, 0.74):
        it.box(x, 0, 0.02, 0.26, 0, 1.0, "wood")
    for y in (0.0, 0.34, 0.68, 0.97):
        it.box(0, 0, 1.46, 0.24, y, 0.03, "wood")
    for y in (0.335, 0.675, 0.965):
        it.lit("box", "warm", 0, 0.1, 1.42, 0.012, y - 0.008, 0.008)
    k = 0
    for y in (0.03, 0.37):
        for i in range(5):
            x = -0.56 + 0.28 * i
            kind = ["spirit", "wine", "decanter", "spirit", "wine"][(i + k) % 5]
            bottle(it, x, 0.0, y, 0.08, 0.27 if kind != "decanter" else 0.24, BOTTLES[(i + 2 * k) % len(BOTTLES)], kind)
        k += 1
    for i in range(6):
        it.lathe(-0.4 + 0.16 * i, 0.0, 0.075, 0.075, 0.71, 0.1 if i % 2 else 0.085, "glass", TUMBLER)
    it.finish("home bar", ["back bar", "bar shelves", "bottle shelf", "mirror", "led strip", "pub"], ["living", "games", "kitchen", "cellar"],
              mount="wall", wall_y=1.1)
    return it


RUNNING = [{"id": "running", "kind": "power"}]


def kegerator() -> CI:
    it = CI("kegerator", "Kegerator, beer fridge with twin taps", (0.62, 0.66, 1.3), "appliance")
    it.box(0, -0.02, 0.6, 0.6, 0.06, 0.8, "metal")
    it.box(0, 0.295, 0.58, 0.03, 0.08, 0.76, "#1c1e21")
    it.cyl(0.24, 0.315, 0.025, 0.025, 0.35, 0.4, "metal")
    for x in (-0.24, 0.24):
        for z in (-0.26, 0.22):
            it.cyl(x, z, 0.05, 0.05, 0, 0.06, "#2b2b2b")
    it.box(0, 0.19, 0.32, 0.13, 0.86, 0.02, "#2b2d30")
    it.cyl(0, 0.02, 0.08, 0.08, 0.86, 0.34, "metal")
    it.lathe(0, 0.02, 0.09, 0.09, 1.2, 0.03, "metal", [[1, 0], [1, 0.5], [0.4, 1], [0, 1]])
    for x in (-0.045, 0.045):
        it.cyl(x, 0.085, 0.022, 0.07, 1.1, 0.022, "metal", axis="z")
        it.cyl(x, 0.11, 0.015, 0.015, 1.07, 0.035, "metal")
        it.lathe(x, 0.095, 0.026, 0.026, 1.12, 0.17, "#1c1c1c", [[0.6, 0], [1, 0.6], [0.8, 1], [0, 1]])
    it.lit("box", "blue", -0.17, 0.312, 0.09, 0.004, 0.72, 0.035, slot="running")
    it.finish("home bar", ["kegerator", "beer fridge", "beer tap", "draught beer", "keg", "pub"], ["kitchen", "games", "garage", "utility", "cellar"],
              slots=RUNNING)
    return it


def wine_fridge() -> CI:
    it = CI("wine_fridge_tall", "Wine fridge, tall freestanding, glass door", (0.6, 0.66, 1.7), "appliance")
    it.box(0, -0.05, 0.6, 0.56, 0.04, 1.66, "#1a1c1f")
    it.box(0, -0.05, 0.56, 0.5, 0.0, 0.04, "#111214")  # plinth (#611: the cabinet stood 4 cm off the floor)
    it.lit("box", "cool", 0, 0.232, 0.5, 0.006, 0.12, 1.48, slot="running")
    for i in range(7):
        y = 0.16 + 0.2 * i
        it.box(0, 0.245, 0.5, 0.03, y, 0.025, "#b58a5a")
        for j in range(4):
            x = -0.18 + 0.12 * j
            it.cyl(x, 0.25, 0.075, 0.02, y + 0.025, 0.075, BOTTLES[(i + j) % 3 * 2], axis="z")
    it.box(0, 0.3, 0.6, 0.06, 1.62, 0.08, "metal")
    it.box(0, 0.3, 0.6, 0.06, 0.04, 0.07, "metal")
    for x in (-0.28, 0.28):
        it.box(x, 0.3, 0.04, 0.06, 0.11, 1.51, "metal")
    # the glass door's pane: see-through in both looks, the lit racks show through it (#612)
    it.box(0, 0.3, 0.52, 0.01, 0.11, 1.51, "glass")
    it.box(0.245, 0.325, 0.02, 0.01, 0.4, 0.9, "metal")
    it.box(0, 0.28, 0.5, 0.01, 0.0, 0.04, "#2b2b2b")
    it.finish("home bar", ["wine fridge", "wine cooler", "wine cabinet", "dual zone", "freestanding"], ["kitchen", "dining", "living", "utility", "cellar"],
              slots=RUNNING)
    return it


keep(bar_cart())
keep(home_bar_counter())
keep(bar_stool())
keep(home_bar_set())
keep(back_bar_shelves())
keep(kegerator())
keep(wine_fridge())


def main() -> None:
    write_pack(PACK, "Celebrations & home bar",
               "Easter, Bonfire Night, birthdays, Valentine's Day and New Year: an egg tree, bunting, a bonfire with flickering "
               "flames, a Guy, fire lanterns, balloon bunches and arches, number balloons, a cake with candles, roses, a heart "
               "light, champagne and a Happy New Year sign; and a home bar with a bar cart, counter, stools, back shelves, "
               "kegerator and wine fridge. Own designs.", ITEMS,
               release=3, release_note="Release 3: the cloth of the party table takes a colour of your own (#677).")


if __name__ == "__main__":
    main()
