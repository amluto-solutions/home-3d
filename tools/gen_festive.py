"""Generate the bundled pack amluto.festive (#598): our own Christmas items.

    python tools/gen_festive.py

Trees with fairy lights and baubles, wreaths, an Advent wreath that lights one more candle each Sunday of Advent
(`advent` on a flame part, see frontend/src/advent.ts), stockings, garlands, string, icicle and net lights, garden and
wall decorations, inflatables, presents, poinsettias, a nativity and a Christmas village. Our own designs from boxes,
cylinders, spheres, lathes and flat outlines (`poly`); true UK sizes.

Every light-up item has a `glow` slot ("Light"): link it to a light or a switch (a smart plug) and its bulbs glow while
it is on. Bulbs of one colour are one live group (the group's `amount` only tells the colours apart).
"""

from __future__ import annotations

import math

from gen_celebrations import FONT as CARD_FONT
from pack_builder import Item, write_pack

PACK = "amluto.festive"
TAU = 2 * math.pi
SEASON = "seasonal 1 Dec - 6 Jan"

# bulb colours: (colour, group number). Parts of one group light as one model in the colour of the group's first part.
LIT = {
    "warm": ("#ffd98a", None),
    "cool": ("#e3f3ff", 5),
    "red": ("#ff3b30", 10),
    "green": ("#34d058", 20),
    "blue": ("#3d7bff", 30),
    "yellow": ("#ffe14d", 40),
    "pink": ("#ff6fb5", 50),
    "orange": ("#ff9d3a", 60),
    "gold": ("#ffc94d", 70),
    # a real flame: it flickers while lit
    "flame": ("#ffb648", 80),
}
GREENS = ["#1f5a32", "#256b3a", "#1a4d2b"]
BAUBLES = ["#c1121f", "#d4a72c", "#c0c6cf", "#1d4e89"]


def bind(name: str) -> dict:
    group = LIT[name][1]
    b: dict = {"slot": "lights", "kind": "glow"}
    if group is not None:
        b["amount"] = group
    if name == "flame":
        b["flicker"] = True
    return {"bind": b}


class FI(Item):
    """An item with helpers for lights and outlines."""

    # a part past the box grows the box instead of being clamped into it (#611: candle flames sank into the candles)
    fit = True

    def __init__(self, item_id: str, name: str, size: tuple[float, float, float], group: str = "deco") -> None:
        super().__init__(item_id, name, size, group)
        self.lit_used = False

    def bulb(self, cx: float, cz: float, cy: float, size: float, name: str = "warm", squash: float = 1.0) -> None:
        """A lit bulb centred at (cx, cy, cz); it glows while the linked light or switch is on."""
        self.lit_used = True
        self.sphere(cx, cz, size, size, cy - size * squash / 2, size * squash, LIT[name][0], **bind(name))

    def lit_part(self, shape: str, name: str, cx: float, cz: float, w: float, d: float, y: float, h: float, **k) -> None:
        self.lit_used = True
        k.update(bind(name))
        self.p(shape, cx, cz, w, d, y, h, LIT[name][0], **k)

    def poly(self, pts: list[tuple[float, float]], cz: float, d: float, color: str, axis: str = "z", **kw) -> None:
        """A flat outline pushed along `axis`. axis z: pts are (x, y) in metres (x from the centre, y from the floor),
        the part runs from cz - d/2 to cz + d/2 in depth. axis x: pts are (z, y) and `d` is the thickness along x
        (centred on `cz`, which then means the x position)."""
        assert_simple(pts)
        a_vals = [p[0] for p in pts]
        y_vals = [p[1] for p in pts]
        a0, a1 = min(a_vals), max(a_vals)
        y0, y1 = min(y_vals), max(y_vals)
        span_a = max(a1 - a0, 0.004)
        span_y = max(y1 - y0, 0.004)
        centre = (a0 + a1) / 2
        fr = [[round((a - centre) / span_a, 4), round((y - y0) / span_y - 0.5, 4)] for a, y in pts]
        if axis == "z":
            self.p("poly", centre, cz, span_a, d, y0, span_y, color, axis="z", pts=fr, **kw)
        else:
            self.p("poly", cz, centre, d, span_a, y0, span_y, color, axis="x", pts=fr, **kw)

    def lathe(self, cx: float, cz: float, w: float, d: float, y: float, h: float, color: str, profile: list, **kw) -> None:
        self.p("lathe", cx, cz, w, d, y, h, color, profile=profile, **kw)

    def finish(self, tags: list[str], rooms: list[str], *, electric: bool = False, mount: str | None = None, wall_y: float | None = None,
               family: str | None = None, variant: str | None = None, **extra) -> "FI":
        meta: dict = {"room": rooms, "tags": ["christmas", "xmas", "festive", *tags, SEASON][:12]}
        if family:
            meta["family"] = family
            meta["variant"] = {"en": variant or ""}
        if mount:
            meta["mount"] = mount
        if wall_y is not None:
            meta["wall_y"] = wall_y
        if electric or self.lit_used:
            meta["electric"] = True
            meta["slots"] = [{"id": "lights", "kind": "glow", "name": {"en": "Lights"}}]
        meta.update(extra)
        self.meta = meta
        return self


def assert_simple(pts: list[tuple[float, float]]) -> None:
    """A poly outline must not cross itself."""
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


def arc_band(cx: float, cy: float, r_out: float, r_in: float, a0: float, a1: float, steps: int) -> list[tuple[float, float]]:
    """A curved band as one outline (angles in degrees, 0 = +x, 90 = up)."""
    outer = [(cx + r_out * math.cos(math.radians(a0 + (a1 - a0) * i / steps)), cy + r_out * math.sin(math.radians(a0 + (a1 - a0) * i / steps))) for i in range(steps + 1)]
    inner = [(cx + r_in * math.cos(math.radians(a0 + (a1 - a0) * i / steps)), cy + r_in * math.sin(math.radians(a0 + (a1 - a0) * i / steps))) for i in reversed(range(steps + 1))]
    return outer + inner


def star_pts(cx: float, cy: float, r_out: float, r_in: float, n: int = 5, rot: float = 90.0) -> list[tuple[float, float]]:
    pts = []
    for i in range(2 * n):
        r = r_out if i % 2 == 0 else r_in
        a = math.radians(rot + 180.0 * i / n)
        pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return pts


def bar(x0: float, y0: float, x1: float, y1: float, t: float) -> list[tuple[float, float]]:
    """A straight bar of thickness t between two points, as an outline."""
    dx, dy = x1 - x0, y1 - y0
    ln = math.hypot(dx, dy)
    nx, ny = -dy / ln * t / 2, dx / ln * t / 2
    return [(x0 + nx, y0 + ny), (x1 + nx, y1 + ny), (x1 - nx, y1 - ny), (x0 - nx, y0 - ny)]


def interp(profile: list[list[float]], f: float) -> float:
    """The radius fraction of a lathe profile (bottom to top) at height fraction f."""
    for (r0, h0), (r1, h1) in zip(profile, profile[1:]):
        if h0 <= f <= h1 and h1 > h0:
            return r0 + (r1 - r0) * (f - h0) / (h1 - h0)
    return profile[-1][0]


ITEMS: list[FI] = []


def keep(it: FI) -> FI:
    ITEMS.append(it)
    return it


# ----------------------------------------------------------------------------- trees

TIER = [[1, 0], [0.92, 0.1], [0.5, 0.55], [0.0, 1]]
TIER_DROOP = [[1, 0], [0.86, 0.06], [0.45, 0.5], [0.1, 0.92], [0, 1]]


def topper(it: FI, kind: str, y: float, white: bool = False, scale: float = 1.0) -> None:
    """A star or an angel on the tip of a tree; the top of the item is y + about 0.2 (times `scale`)."""
    if kind == "star":
        s = scale
        it.poly(star_pts(0, y + 0.072 * s, 0.085 * s, 0.036 * s), 0, 0.03 * s, LIT["gold"][0], **bind("warm"))
        it.lit_used = True
    elif kind == "angel":
        it.lathe(0, 0, 0.1, 0.1, y, 0.13, "#f7f3ea", [[1, 0], [0.9, 0.1], [0.3, 0.8], [0.25, 1]])
        it.sphere(0, 0, 0.045, 0.045, y + 0.13, 0.045, "#f3d9bd")
        it.poly([(0.0, y + 0.07), (0.1, y + 0.2), (0.14, y + 0.12), (0.08, y + 0.05), (0.03, y + 0.045)], 0.0, 0.012, "#f7f3ea")
        it.poly([(0.0, y + 0.07), (-0.1, y + 0.2), (-0.14, y + 0.12), (-0.08, y + 0.05), (-0.03, y + 0.045)], 0.0, 0.012, "#f7f3ea")
        it.lit_part("cyl", "warm", 0, 0, 0.07, 0.07, y + 0.175, 0.006)


def tree(item_id: str, name: str, H: float, W: float, n: int, *, green: list[str] | None = None, profile: list | None = None,
         bulbs: int = 22, baubles: int = 12, top: str = "star", stand: str = "stand", family: str | None = None,
         variant: str | None = None, bauble_cols: list[str] | None = None, tags: list[str] | None = None, rooms: list[str] | None = None,
         bulb_name: str = "warm", skirt: str = "#f3f1ec", pot: str = "#5a5f66") -> FI:
    it = FI(item_id, name, (W, W, H))
    green = green or GREENS
    profile = profile or TIER
    bauble_cols = bauble_cols or BAUBLES
    # a table-top tree has a smaller pot, trunk and topper, so its branches keep most of the height (#611)
    small = min(1.0, H / 1.2)
    topper_h = 0.2 * small if top else 0.0
    stand_h = (0.14 if stand == "pot" else 0.1) * small
    y0 = stand_h + 0.08 * small
    foliage = H - topper_h - y0
    R = W / 2
    # base: a stand with the skirt round it, or a pot; the trunk ends inside the lowest tiers
    it.cyl(0, 0, 0.08 * small, 0.08 * small, 0, y0 + min(0.25, foliage * 0.3), "#4a3524")
    if stand == "stand":
        it.lathe(0, 0, 0.34, 0.34, 0, 0.09, "#9d1f2b", [[1, 0], [1, 0.3], [0.7, 0.6], [0.3, 1], [0, 1]])
        it.lathe(0, 0, W * 0.62, W * 0.62, 0, 0.07, skirt, [[1, 0], [0.92, 0.3], [0.45, 0.75], [0.12, 1], [0, 1]])
    else:
        pw = min(0.3, W * 0.62)
        it.lathe(0, 0, pw, pw, 0, stand_h, pot, [[0.78, 0], [1, 0.1], [1, 1], [0.9, 1], [0.9, 0.2], [0.78, 0.1]])
        it.lathe(0, 0, min(0.5, W * 0.9), min(0.5, W * 0.9), stand_h - 0.01 * small, 0.04 * small, skirt, [[1, 0], [0.8, 0.5], [0.3, 1], [0, 1]])
    step = foliage / (n + 1)
    tiers = []
    for i in range(n):
        b = y0 + i * step
        r = R * (1 - i * step / foliage) * 0.98
        tiers.append((b, 2 * step, r))
        it.lathe(0, 0, 2 * r, 2 * r, b, 2 * step, green[i % len(green)], profile)
    # fairy lights: a few bulbs round each tier's edge, staggered
    per = [max(2, round(bulbs * (r / sum(t[2] for t in tiers)))) for _, _, r in tiers]
    k = 0
    for i, (b, h, r) in enumerate(tiers):
        f = 0.2
        rad = r * interp(profile, f) + 0.008
        for j in range(per[i]):
            if k >= bulbs:
                break
            a = TAU * (j / per[i]) + i * 1.3
            it.bulb(rad * math.cos(a), rad * math.sin(a), b + h * f, 0.04 if W > 0.4 else 0.03, bulb_name)
            k += 1
    # baubles hang a little higher on the front of the tiers
    k = 0
    for i, (b, h, r) in enumerate(tiers):
        f = 0.12 + 0.1 * (i % 2)
        rad = r * interp(profile, f) + 0.018
        count = max(1, round(baubles * (r / sum(t[2] for t in tiers))))
        for j in range(count):
            if k >= baubles:
                break
            a = TAU * (j / count) + i * 2.1 + 0.6
            s = 0.07 if r > 0.25 else 0.055
            it.sphere(rad * math.cos(a), rad * math.sin(a), s, s, b + h * f - s / 2, s, bauble_cols[(i + j) % len(bauble_cols)])
            k += 1
    if top:
        topper(it, top, H - topper_h, scale=small)
    it.circle_symbol(0.5)
    it.finish(tags or ["christmas tree", "tree", "fairy lights", "baubles"], rooms or ["living", "hall", "dining"], family=family, variant=variant)
    return it


for h, w, n, b, bb in [(1.5, 0.85, 5, 18, 10), (1.8, 1.0, 6, 22, 14), (2.1, 1.15, 7, 26, 16)]:
    tag = f"{int(h * 100)}"
    keep(tree(f"christmas_tree_{tag}", f"Christmas tree {h:g} m with fairy lights", h, w, n, bulbs=b, baubles=bb,
              family="christmas_tree", variant=f"{h:g} m"))
keep(tree("christmas_tree_angel_180", "Christmas tree 1.8 m with angel", 1.8, 1.0, 6, bulbs=22, baubles=14, top="angel",
          family="christmas_tree", variant="1.8 m, angel", tags=["christmas tree", "angel", "fairy lights", "baubles"]))
keep(tree("spruce_tree_potted_180", "Norway spruce in a pot with tree skirt", 1.8, 0.8, 8, green=["#17402a", "#1d4d30", "#143a25"],
          profile=TIER_DROOP, bulbs=20, baubles=10, stand="pot", skirt="#9c1c28", family="spruce_tree", variant="1.8 m",
          tags=["spruce", "norway spruce", "potted tree", "tree skirt", "baubles"], bauble_cols=["#c1121f", "#d4a72c", "#f1efe6"]))
keep(tree("pencil_tree_180", "Slim pencil Christmas tree", 1.8, 0.5, 6, green=["#22603a", "#1d5232"], bulbs=16, baubles=10,
          profile=[[1, 0], [0.88, 0.08], [0.55, 0.55], [0.18, 0.92], [0, 1]], stand="stand", skirt="#f3f1ec",
          tags=["pencil tree", "slim tree", "christmas tree", "baubles"], bauble_cols=["#d4a72c", "#c1121f"]))
keep(tree("white_tree_180", "White Christmas tree", 1.8, 1.0, 6, green=["#f4f6f9", "#e9eef4"], bulbs=22, baubles=14, bulb_name="warm",
          bauble_cols=["#c0c6cf", "#9ec5e8", "#d9dde3", "#d4a72c"], skirt="#c0c6cf",
          tags=["white tree", "frosted tree", "christmas tree", "silver baubles"]))
for h, w, n, b, bb in [(0.45, 0.32, 4, 8, 5), (0.75, 0.45, 5, 12, 7)]:
    t = tree(f"table_tree_{int(h * 100)}", f"Table-top Christmas tree {h * 100:.0f} cm", h, w, n, bulbs=b, baubles=bb, top="star",
             stand="pot", family="table_tree", variant=f"{h * 100:.0f} cm", pot="#b3262f", skirt="#f3f1ec",
             tags=["table top tree", "mini tree", "window sill", "christmas tree"], rooms=["living", "dining", "hall", "kitchen", "office"])
    t.meta["mount"] = "surface"
    keep(t)


# ----------------------------------------------------------------------------- wreaths and rings


def wreath_ring_wall(it: FI, cy: float, R: float, n: int, size: float, cols: list[str], thick: float, cz: float = 0.0, phase: float = 0.0) -> None:
    for i in range(n):
        a = TAU * i / n + phase
        it.sphere(R * math.cos(a), cz, size * 1.05, thick, cy + R * math.sin(a) - size / 2, size, cols[i % len(cols)])


def bow(it: FI, cx: float, cy: float, cz: float, s: float, col: str) -> None:
    """A ribbon bow facing the front: two loops, a knot and two tails."""
    it.sphere(cx - s * 0.5, cz, s * 0.9, s * 0.35, cy - s * 0.2, s * 0.55, col)
    it.sphere(cx + s * 0.5, cz, s * 0.9, s * 0.35, cy - s * 0.2, s * 0.55, col)
    it.poly([(cx - s * 0.1, cy - s * 0.1), (cx - s * 0.55, cy - s * 0.95), (cx - s * 0.3, cy - s * 0.9), (cx + 0.0, cy - s * 0.2)], cz, s * 0.18, col)
    it.poly([(cx + s * 0.1, cy - s * 0.1), (cx + s * 0.55, cy - s * 0.95), (cx + s * 0.3, cy - s * 0.9), (cx + 0.0, cy - s * 0.2)], cz, s * 0.18, col)
    it.sphere(cx, cz + s * 0.02, s * 0.3, s * 0.34, cy - s * 0.15, s * 0.3, shade(col, 0.8))


def shade(hexcol: str, f: float) -> str:
    r, g, b = (int(hexcol[i : i + 2], 16) for i in (1, 3, 5))
    return "#%02x%02x%02x" % tuple(max(0, min(255, round(v * f))) for v in (r, g, b))


def cone_on_wall(it: FI, cx: float, cy: float, cz: float, s: float) -> None:
    it.sphere(cx, cz, s * 0.55, s * 0.55, cy - s / 2, s, "#6b4a2e")
    it.sphere(cx, cz, s * 0.7, s * 0.7, cy - s * 0.2, s * 0.45, "#7d5a38")


def door_wreath_evergreen() -> FI:
    it = FI("door_wreath_evergreen", "Door wreath, evergreen with bow", (0.5, 0.09, 0.62))
    cy, R = 0.31, 0.19
    wreath_ring_wall(it, cy, R, 20, 0.12, ["#1f5a32", "#2a6b3a", "#1a4d2b"], 0.07)
    wreath_ring_wall(it, cy, R * 0.97, 14, 0.09, ["#2f7a45", "#256b3a"], 0.08, cz=0.012, phase=0.2)
    for i in range(10):
        a = TAU * i / 10 + 0.3
        it.sphere((R + 0.03) * math.cos(a), 0.035, 0.028, 0.028, cy + (R + 0.03) * math.sin(a) - 0.014, 0.028, "#c1121f")
    for a in (200, 330, 100):
        r = math.radians(a)
        cone_on_wall(it, R * math.cos(r), cy + R * math.sin(r), 0.04, 0.06)
    bow(it, 0.0, cy - R, 0.045, 0.2, "#b3162a")
    it.finish(["door wreath", "wreath", "pine cones", "berries", "bow"], ["hall", "porch"], mount="wall", wall_y=1.45,
              family="door_wreath", variant="Evergreen")
    return it


def door_wreath_frosted() -> FI:
    it = FI("door_wreath_frosted", "Door wreath, frosted with lights", (0.5, 0.09, 0.62))
    cy, R = 0.31, 0.19
    wreath_ring_wall(it, cy, R, 20, 0.12, ["#dfe8ec", "#cfdde3", "#e9f0f3"], 0.07)
    wreath_ring_wall(it, cy, R * 0.97, 14, 0.09, ["#bcd1d8", "#d6e3e8"], 0.08, cz=0.012, phase=0.2)
    for i in range(16):
        a = TAU * i / 16 + 0.15
        it.bulb((R + 0.005) * math.cos(a), 0.045, cy + (R + 0.005) * math.sin(a), 0.022, "warm")
    for a in (210, 320):
        r = math.radians(a)
        cone_on_wall(it, R * math.cos(r), cy + R * math.sin(r), 0.04, 0.06)
    bow(it, 0.0, cy - R, 0.045, 0.2, "#aab4bd")
    it.finish(["door wreath", "wreath", "frosted", "fairy lights", "lit wreath"], ["hall", "porch"], mount="wall", wall_y=1.45,
              family="door_wreath", variant="Frosted, lit")
    return it


def window_wreath() -> FI:
    it = FI("window_wreath_small", "Small window wreath", (0.3, 0.07, 0.36))
    cy, R = 0.18, 0.11
    wreath_ring_wall(it, cy, R, 14, 0.08, ["#1f5a32", "#2a6b3a"], 0.055)
    for i in range(6):
        a = TAU * i / 6 + 0.4
        it.sphere((R + 0.02) * math.cos(a), 0.03, 0.02, 0.02, cy + (R + 0.02) * math.sin(a) - 0.01, 0.02, "#c1121f")
    bow(it, 0.0, cy - R + 0.01, 0.04, 0.13, "#b3162a")
    it.finish(["window wreath", "wreath", "bow", "berries"], ["living", "hall", "kitchen", "dining"], mount="wall", wall_y=1.2)
    return it


keep(door_wreath_evergreen())
keep(door_wreath_frosted())
keep(window_wreath())


def advent_wreath() -> FI:
    it = FI("advent_wreath", "Advent wreath with four candles", (0.36, 0.36, 0.2))
    R = 0.135
    # a ring of foliage in two layers, a berry here and there
    for i in range(18):
        a = TAU * i / 18
        it.sphere(R * math.cos(a), R * math.sin(a), 0.1, 0.1, 0.0, 0.065, ["#1f5a32", "#2a6b3a", "#1a4d2b"][i % 3])
    for i in range(12):
        a = TAU * i / 12 + 0.25
        rr = R + (0.03 if i % 2 else -0.03)
        it.sphere(rr * math.cos(a), rr * math.sin(a), 0.07, 0.07, 0.04, 0.05, ["#2f7a45", "#256b3a"][i % 2])
    for i in range(8):
        a = TAU * i / 8 + 0.4
        it.sphere((R + 0.045) * math.cos(a), (R + 0.045) * math.sin(a), 0.018, 0.018, 0.06, 0.018, "#c1121f")
    for a in (30, 150, 270):
        r = math.radians(a)
        it.sphere(R * math.cos(r), R * math.sin(r), 0.04, 0.04, 0.075, 0.05, "#7d5a38")
    # four candles (three purple and a rose one, as in the Advent tradition) with a flame each from its Sunday on
    cols = ["#6a2c91", "#6a2c91", "#d88aa8", "#6a2c91"]
    for k in range(4):
        a = TAU * k / 4 + math.pi / 4
        cx, cz = R * math.cos(a), R * math.sin(a)
        it.cyl(cx, cz, 0.026, 0.026, 0.05, 0.11, cols[k])
        it.cyl(cx, cz, 0.004, 0.004, 0.158, 0.012, "#2b2b2b")
        it.p("sphere", cx, cz, 0.016, 0.016, 0.168, 0.026, "#ffb648", advent=k + 1)
    it.circle_symbol(0.5)
    it.finish(["advent wreath", "advent candles", "candles", "wreath", "centrepiece"], ["living", "dining", "kitchen", "hall"], mount="surface")
    return it


keep(advent_wreath())


# ----------------------------------------------------------------------------- lights, stars and silhouettes


def window_star() -> FI:
    it = FI("window_star_lit", "Window star light", (0.45, 0.04, 0.45))
    it.poly(star_pts(0, 0.225, 0.225, 0.095), -0.005, 0.03, "#ffd98a", **bind("warm"))
    it.lit_used = True
    it.cyl(0, -0.017, 0.03, 0.03, 0.2, 0.05, "#e9e4d8", axis="z")
    it.finish(["window star", "star light", "moravian star", "window light"], ["living", "hall", "bedroom", "kids", "dining"], mount="wall", wall_y=1.1)
    return it


def candle_arch() -> FI:
    it = FI("candle_arch", "Candle arch with 7 lights", (0.42, 0.1, 0.32), "deco")
    it.box(0, 0, 0.42, 0.1, 0, 0.022, "#f3efe6")
    it.poly(arc_band(0, 0.022, 0.2, 0.185, 0, 180, 10), 0, 0.025, "#f3efe6")
    for i in range(7):
        ang = 180 * i / 6
        x = 0.19 * math.cos(math.radians(ang))
        y = 0.022 + 0.19 * math.sin(math.radians(ang))
        it.cyl(x, 0, 0.026, 0.026, y - 0.004, 0.032, "#f3efe6")
        it.bulb(x, 0, y + 0.052, 0.024, "warm", squash=1.6)
    it.finish(["candle arch", "candle bridge", "swedish candle arch", "window lights", "candles"], ["living", "dining", "hall", "bedroom"],
              mount="surface")
    return it


def tree_outline() -> FI:
    it = FI("light_up_tree_outline", "Light-up Christmas tree outline", (0.8, 0.12, 1.2), "outdoor")
    pts = [(-0.4, 0.2), (-0.2, 0.2), (-0.3, 0.52), (-0.16, 0.52), (-0.25, 0.8), (-0.1, 0.8), (0, 1.12), (0.1, 0.8), (0.25, 0.8), (0.16, 0.52), (0.3, 0.52), (0.2, 0.2), (0.4, 0.2),
           (0.4, 0.17), (-0.4, 0.17)]
    # a solid acrylic-look tree outline lit from within, on two legs
    it.poly(pts, 0, 0.03, "#ffd98a", **bind("warm"), edges="glow")
    it.lit_used = True
    it.box(0, 0, 0.7, 0.12, 0, 0.04, "#2b2f33")
    it.box(-0.2, 0, 0.05, 0.1, 0.04, 0.14, "#2b2f33")
    it.box(0.2, 0, 0.05, 0.1, 0.04, 0.14, "#2b2f33")
    it.finish(["light up tree", "tree outline", "garden light", "acrylic tree", "outdoor lights"], ["garden", "porch", "terrace"])
    return it


def reindeer() -> FI:
    it = FI("light_up_reindeer", "Light-up reindeer", (0.28, 1.0, 1.1), "outdoor")
    # side view (z forward, y up), a solid lit body with legs and antlers
    body = [(-0.40, 0.50), (-0.41, 0.70), (-0.33, 0.77), (0.12, 0.77), (0.22, 0.88), (0.26, 0.97), (0.36, 0.99), (0.47, 0.92), (0.46, 0.87),
            (0.37, 0.88), (0.33, 0.78), (0.30, 0.55), (0.22, 0.46), (-0.30, 0.46)]
    it.poly(body, 0, 0.1, "#ffd98a", axis="x", **bind("warm"))
    it.lit_used = True
    for lz in (-0.33, -0.22, 0.14, 0.25):
        it.box(0, lz, 0.045, 0.05, 0, 0.5, "#ffd98a", **bind("warm"))
    ant = [(0.26, 0.97), (0.20, 1.08), (0.23, 1.09), (0.29, 1.0), (0.33, 1.1), (0.36, 1.1), (0.33, 0.99)]
    it.poly(ant, 0, 0.03, "#ffd98a", axis="x", **bind("warm"))
    it.sphere(0, 0.47, 0.05, 0.05, 0.88, 0.05, "#ff3b30", **bind("red"))
    it.poly([(-0.41, 0.68), (-0.48, 0.73), (-0.44, 0.62)], 0, 0.04, "#ffd98a", axis="x", **bind("warm"))
    it.finish(["reindeer", "light up reindeer", "garden", "outdoor lights", "rudolph"], ["garden", "porch", "terrace"])
    return it


def snowman() -> FI:
    it = FI("snowman", "Snowman", (0.9, 0.5, 1.2), "outdoor")
    it.sphere(0, 0, 0.5, 0.5, 0, 0.45, "#f4f7fa")
    it.sphere(0, 0, 0.38, 0.38, 0.38, 0.36, "#f7f9fb")
    it.sphere(0, 0, 0.27, 0.27, 0.68, 0.27, "#fafcfd")
    # hat, scarf, nose, eyes, buttons, arms
    it.lathe(0, 0, 0.3, 0.3, 0.93, 0.02, "#26282b", [[1, 0], [1, 1], [0, 1]])
    it.cyl(0, 0, 0.19, 0.19, 0.94, 0.2, "#26282b")
    it.cyl(0, 0, 0.195, 0.195, 0.955, 0.035, "#b3162a")
    it.lathe(0, 0, 0.3, 0.3, 0.655, 0.05, "#b3162a", [[1, 0], [1, 1], [0.7, 1], [0.7, 0]])
    it.poly([(0.0, 0.8), (0.17, 0.78), (0.0, 0.76)], 0, 0.03, "#ee7a1b", axis="x")
    it.sphere(-0.04, 0.115, 0.025, 0.025, 0.84, 0.025, "#1f1f1f")
    it.sphere(0.04, 0.115, 0.025, 0.025, 0.84, 0.025, "#1f1f1f")
    for k, y in enumerate((0.5, 0.58, 0.46)):
        it.sphere(0, 0.18 + 0.01 * k, 0.03, 0.03, y, 0.03, "#1f1f1f")
    it.poly(bar(0.16, 0.56, 0.42, 0.8, 0.018), 0, 0.02, "#5b3d22")
    it.poly(bar(-0.16, 0.56, -0.42, 0.8, 0.018), 0, 0.02, "#5b3d22")
    it.circle_symbol(0.5)
    it.finish(["snowman", "garden", "snow", "winter"], ["garden", "porch", "living", "kids"])
    return it


keep(window_star())
keep(candle_arch())
keep(tree_outline())
keep(reindeer())
keep(snowman())


# ----------------------------------------------------------------------------- presents


def present(it: FI, cx: float, cz: float, y: float, w: float, d: float, h: float, col: str, rib: str, bow_on: bool = True) -> None:
    it.box(cx, cz, w, d, y, h, col)
    it.box(cx, cz, w * 0.16, d + 0.006, y, h + 0.003, rib)
    it.box(cx, cz, w + 0.006, d * 0.16, y, h + 0.003, rib)
    if bow_on:
        s = min(w, d) * 0.42
        it.sphere(cx - s * 0.3, cz, s * 0.55, s * 0.3, y + h, s * 0.4, rib)
        it.sphere(cx + s * 0.3, cz, s * 0.55, s * 0.3, y + h, s * 0.4, rib)
        it.sphere(cx, cz, s * 0.22, s * 0.22, y + h, s * 0.22, shade(rib, 0.8))


def presents() -> None:
    for pid, nm, (w, d, h), col, rib in [
        ("present_small", "Present, small", (0.15, 0.15, 0.1), "#c1121f", "#e8d37a"),
        ("present_medium", "Present, medium", (0.28, 0.22, 0.2), "#1d4e89", "#f1efe6"),
        ("present_large", "Present, large", (0.45, 0.35, 0.3), "#1f6b3c", "#d4a72c"),
    ]:
        it = FI(pid, nm, (w, d, h + min(w, d) * 0.25))
        present(it, 0, 0, 0, w, d, h, col, rib)
        it.rect_symbol()
        it.finish(["present", "gift", "wrapped present", "parcel"], ["living", "hall", "kids", "bedroom", "dining"], mount="floor",
                  family="present", variant={"present_small": "Small", "present_medium": "Medium", "present_large": "Large"}[pid])
        keep(it)
    it = FI("presents_pile", "Pile of presents", (0.8, 0.6, 0.5))
    present(it, -0.2, 0.0, 0, 0.36, 0.3, 0.26, "#c1121f", "#e8d37a")
    present(it, 0.2, -0.08, 0, 0.3, 0.3, 0.2, "#1f6b3c", "#f1efe6")
    present(it, 0.02, 0.2, 0, 0.22, 0.2, 0.14, "#d4a72c", "#c1121f")
    present(it, 0.26, 0.2, 0, 0.16, 0.16, 0.12, "#7a3b8f", "#f1efe6")
    present(it, -0.16, 0.0, 0.26, 0.24, 0.2, 0.15, "#1d4e89", "#d4a72c")
    it.rect_symbol()
    it.finish(["presents", "pile of presents", "gifts", "under the tree"], ["living", "hall", "kids", "dining"], mount="floor")
    keep(it)


presents()


# ----------------------------------------------------------------------------- string, icicle and net lights


def swag(it: FI, x0: float, x1: float, y_top: float, sag: float, cz: float, n_bulbs: int, cols: list[str], wire: str = "#2f3b2f") -> None:
    """A wire that hangs in a catenary-like curve between two points at y_top, with bulbs hanging under it."""
    steps = 7
    xs = [x0 + (x1 - x0) * i / steps for i in range(steps + 1)]
    ys = [y_top - sag * (1 - ((2 * i / steps - 1) ** 2)) for i in range(steps + 1)]
    upper = [(x, y + 0.004) for x, y in zip(xs, ys)]
    lower = [(x, y - 0.004) for x, y in reversed(list(zip(xs, ys)))]
    it.poly(upper + lower, cz, 0.008, wire)
    for j in range(n_bulbs):
        t = (j + 0.5) / n_bulbs
        x = x0 + (x1 - x0) * t
        y = y_top - sag * (1 - ((2 * t - 1) ** 2)) - 0.03
        it.bulb(x, cz, y, 0.036, cols[j % len(cols)], squash=1.3)


def string_lights(kind: str, colourful: bool) -> FI:
    cols = ["red", "green", "blue", "yellow"] if colourful else ["warm"]
    nm = {"wall": "String lights for a wall, 3 m", "fence": "String lights for a fence, 3 m", "window": "Curtain lights for a window, 1.2 m"}[kind]
    nm += ", colourful" if colourful else ", warm white"
    if kind == "window":
        it = FI(f"curtain_lights_window_{'colour' if colourful else 'warm'}", nm, (1.2, 0.03, 1.0))
        for s in range(7):
            x = -0.55 + s * 0.183
            it.box(x, 0, 0.004, 0.006, 0.0 if s % 2 == 0 else 0.15, 1.0 if s % 2 == 0 else 0.85, "#2f3b2f")
            for k in range(5):
                y = (0.1 if s % 2 == 0 else 0.25) + k * 0.17
                it.bulb(x, 0.004, y, 0.034, cols[(s + k) % len(cols)], squash=1.2)
        it.finish(["curtain lights", "window lights", "fairy lights", "string lights"], ["living", "bedroom", "kids", "dining", "hall"], mount="wall", wall_y=0.9,
                  family="curtain_lights", variant="Colourful" if colourful else "Warm white")
        return it
    it = FI(f"string_lights_{kind}_{'colour' if colourful else 'warm'}", nm, (3.0, 0.03, 0.3), "deco")
    third = 1.0
    for s in range(3):
        swag(it, -1.5 + s * third, -1.5 + (s + 1) * third, 0.29, 0.22, 0.0, 7 if colourful else 8, cols)
    it.finish(["string lights", "fairy lights", f"{kind} lights", "festoon", "garden lights" if kind == "fence" else "wall lights"],
              ["garden", "terrace", "living", "porch"] if kind != "wall" else ["living", "bedroom", "hall", "garden", "terrace"],
              mount="wall", wall_y=1.2 if kind == "fence" else 2.0,
              family=f"string_lights_{kind}", variant="Colourful" if colourful else "Warm white")
    return it


for kind in ("wall", "fence", "window"):
    for colourful in (False, True):
        keep(string_lights(kind, colourful))


def icicle_lights(cool: bool) -> FI:
    it = FI("icicle_lights_cool" if cool else "icicle_lights_warm", "Icicle lights for eaves, 3 m" + (", cool white" if cool else ", warm white"),
            (3.0, 0.03, 0.7), "outdoor")
    name = "cool" if cool else "warm"
    it.box(0, 0, 3.0, 0.02, 0.68, 0.012, "#e8ecef")
    drops = [0.55, 0.3, 0.45, 0.18, 0.5, 0.26, 0.4]
    n = 15
    for i in range(n):
        x = -1.4 + i * (2.8 / (n - 1))
        L = drops[i % len(drops)]
        it.box(x, 0, 0.004, 0.006, 0.68 - L, L, "#e8ecef")
        it.bulb(x, 0, 0.68 - L, 0.04, name, squash=1.4)
    it.finish(["icicle lights", "eaves lights", "fascia lights", "outdoor lights", "christmas lights"],
              ["garden", "porch", "terrace"], mount="wall", wall_y=1.75,
              family="icicle_lights", variant="Cool white" if cool else "Warm white")
    return it


keep(icicle_lights(True))
keep(icicle_lights(False))


def net_lights() -> FI:
    it = FI("net_lights_bush", "Net lights over a bush", (0.9, 0.9, 0.8), "outdoor")
    it.sphere(0, 0, 0.88, 0.88, 0.0, 0.78, "#1c4a2a")
    k = 0
    for row, (y, rad, count) in enumerate([(0.15, 0.335, 10), (0.32, 0.43, 10), (0.5, 0.41, 9), (0.64, 0.31, 7), (0.73, 0.17, 4)]):
        for j in range(count):
            a = TAU * j / count + row * 0.31
            it.bulb(rad * math.cos(a), rad * math.sin(a), y, 0.03, "warm")
            k += 1
    it.circle_symbol(0.5)
    it.finish(["net lights", "bush lights", "outdoor lights", "garden lights", "shrub"], ["garden", "porch"], family="net_lights", variant="Warm white")
    return it


keep(net_lights())


def path_stakes() -> FI:
    it = FI("path_stakes_candy_cane", "Light-up candy cane path stakes (3)", (0.9, 0.12, 0.55), "outdoor")
    for s in range(3):
        x = -0.3 + 0.3 * s
        it.box(x, 0, 0.012, 0.012, 0, 0.1, "#2b2f33")
        for k in range(6):
            col = "red" if k % 2 == 0 else "warm"
            it.lit_part("cyl", col, x, 0, 0.026, 0.026, 0.1 + k * 0.05, 0.05)
        # the crook
        it.poly(arc_band(x + 0.04, 0.4, 0.062, 0.037, 0, 180, 6), 0, 0.026, LIT["warm"][0], **bind("warm"))
        it.lit_used = True
    it.finish(["path lights", "candy cane", "garden stakes", "path stakes", "outdoor lights"], ["garden", "porch"], family="path_stakes", variant="Candy cane")
    return it


keep(path_stakes())


def wall_star() -> FI:
    it = FI("wall_star_lit", "Light-up wall star", (0.8, 0.05, 0.8), "outdoor")
    it.poly(star_pts(0, 0.4, 0.4, 0.17), 0, 0.03, "#ffd98a", **bind("warm"), edges="glow")
    it.lit_used = True
    it.poly(star_pts(0, 0.4, 0.2, 0.085), 0.02, 0.012, "#fff3cf", **bind("warm"))
    it.finish(["wall star", "star light", "outdoor lights", "christmas star", "house lights"], ["garden", "porch", "terrace"], mount="wall", wall_y=1.6,
              family="wall_light_up", variant="Star")
    return it


def wall_snowflake() -> FI:
    it = FI("wall_snowflake_lit", "Light-up wall snowflake", (0.8, 0.05, 0.8), "outdoor")
    c = (0.0, 0.4)
    for k in range(3):
        ang = math.radians(90 + 60 * k)
        x1, y1 = c[0] + 0.4 * math.cos(ang), c[1] + 0.4 * math.sin(ang)
        x0, y0 = c[0] - 0.4 * math.cos(ang), c[1] - 0.4 * math.sin(ang)
        it.poly(bar(x0, y0, x1, y1, 0.035), 0, 0.03, LIT["cool"][0], **bind("cool"))
    it.lit_used = True
    for k in range(6):
        ang = math.radians(90 + 60 * k)
        for r in (0.26,):
            bx, by = c[0] + r * math.cos(ang), c[1] + r * math.sin(ang)
            for s in (-1, 1):
                a2 = ang + s * math.radians(55)
                it.poly(bar(bx, by, bx + 0.11 * math.cos(a2), by + 0.11 * math.sin(a2), 0.025), 0, 0.03, LIT["cool"][0], **bind("cool"))
    it.sphere(0, 0, 0.07, 0.04, 0.365, 0.07, "#ffffff", **bind("cool"))
    it.finish(["snowflake", "wall snowflake", "outdoor lights", "christmas lights", "house lights"], ["garden", "porch", "terrace"], mount="wall", wall_y=1.6,
              family="wall_light_up", variant="Snowflake")
    return it


keep(wall_star())
keep(wall_snowflake())


def sleigh() -> FI:
    it = FI("light_up_sleigh", "Light-up Santa's sleigh", (0.5, 1.4, 0.75), "outdoor")
    side = [(-0.62, 0.22), (-0.62, 0.55), (-0.5, 0.5), (-0.42, 0.34), (0.3, 0.34), (0.42, 0.5), (0.58, 0.6), (0.62, 0.52), (0.52, 0.36), (0.45, 0.26)]
    side_pts = [(z, y) for z, y in side]
    for x in (-0.22, 0.22):
        it.poly(side_pts, x, 0.05, "#e0262d", axis="x", **bind("red"))
    it.lit_used = True
    it.box(0, -0.15, 0.4, 0.8, 0.26, 0.05, "#b3162a", **bind("red"))
    it.box(0, 0.3, 0.4, 0.12, 0.3, 0.16, "#b3162a", **bind("red"))
    # runners
    for x in (-0.21, 0.21):
        runner = [(-0.66, 0.06), (-0.6, 0), (0.5, 0), (0.62, 0.06), (0.7, 0.24), (0.66, 0.24), (0.58, 0.1), (-0.6, 0.1)]
        it.poly(runner, x, 0.03, "#ffd98a", axis="x", **bind("warm"))
        for z in (-0.4, 0.2):
            it.box(x, z, 0.024, 0.03, 0.08, 0.18, "#8a6a2e")
    # sack of toys and presents
    it.sphere(0, -0.3, 0.36, 0.36, 0.3, 0.34, "#7a5a36")
    it.box(0.0, 0.0, 0.22, 0.2, 0.31, 0.12, "#1f6b3c")
    it.box(0.0, 0.0, 0.04, 0.204, 0.31, 0.125, "#ffd98a", **bind("warm"))
    it.sphere(0, 0, 0.12, 0.12, 0.42, 0.1, "#f4f6f8")
    it.finish(["sleigh", "santa sleigh", "light up sleigh", "garden", "outdoor lights"], ["garden", "porch", "terrace"])
    return it


keep(sleigh())


def inflatable_snowman() -> FI:
    it = FI("inflatable_snowman", "Inflatable snowman", (1.3, 0.8, 1.8), "outdoor")
    w = "warm"
    it.sphere(0, 0, 0.88, 0.76, 0, 0.8, "#f6f8fa", **bind(w))
    it.sphere(0, 0, 0.62, 0.56, 0.7, 0.62, "#f8fafc", **bind(w))
    it.sphere(0, 0, 0.44, 0.42, 1.24, 0.42, "#fafcfd", **bind(w))
    it.lathe(0, 0, 0.5, 0.5, 1.6, 0.02, "#2d2f33", [[1, 0], [1, 1], [0, 1]])
    it.cyl(0, 0, 0.3, 0.3, 1.62, 0.18, "#2d2f33")
    it.lit_part("cyl", "red", 0, 0, 0.31, 0.31, 1.64, 0.035)
    it.lathe(0, 0, 0.56, 0.56, 1.18, 0.09, "#d12a2a", [[1, 0], [1, 1], [0.7, 1], [0.7, 0]], **bind("red"))
    it.poly([(0.2, 1.46), (0.44, 1.41), (0.2, 1.37)], 0, 0.06, "#ee7a1b", axis="x", **bind("orange"))
    for x in (-0.07, 0.07):
        it.sphere(x, 0.19, 0.045, 0.03, 1.46, 0.045, "#1f1f1f")
    for y in (0.95, 0.82, 0.69):
        it.sphere(0, 0.29, 0.06, 0.05, y, 0.06, "#1f1f1f")
    for s in (-1, 1):
        it.poly(bar(s * 0.34, 0.95, s * 0.62, 1.18, 0.1), 0, 0.12, "#f6f8fa", **bind(w))
    it.circle_symbol(0.5)
    it.finish(["inflatable", "snowman", "inflatable snowman", "garden", "outdoor lights"], ["garden", "porch"], family="inflatable", variant="Snowman")
    return it


def inflatable_santa() -> FI:
    it = FI("inflatable_santa", "Inflatable Santa", (1.3, 0.8, 1.8), "outdoor")
    # boots, body, belt, head, hat and beard, lit from within in red and white
    for x in (-0.18, 0.18):
        it.box(x, 0.02, 0.22, 0.34, 0, 0.2, "#26282b")
    it.lathe(0, 0, 0.8, 0.7, 0.18, 0.9, "#d12a2a", [[0.85, 0], [1, 0.3], [0.9, 0.7], [0.55, 1], [0, 1]], **bind("red"))
    it.lit_used = True
    it.cyl(0, 0, 0.78, 0.68, 0.55, 0.12, "#26282b")
    it.box(0, 0.35, 0.14, 0.03, 0.56, 0.1, "#d4a72c")
    it.sphere(0, 0.05, 0.42, 0.4, 1.0, 0.42, "#f1c9a5", **bind("pink"))
    it.lathe(0, 0.04, 0.48, 0.46, 1.38, 0.34, "#d12a2a", [[1, 0], [0.9, 0.35], [0.5, 0.8], [0.25, 1], [0, 1]], **bind("red"))
    it.cyl(0, 0.04, 0.5, 0.48, 1.34, 0.08, "#f6f8fa", **bind("warm"))
    it.sphere(0.0, 0.04, 0.12, 0.12, 1.65, 0.12, "#ffffff", **bind("warm"))
    it.sphere(0, 0.18, 0.36, 0.2, 0.9, 0.2, "#f6f8fa", **bind("warm"))
    it.sphere(0, 0.04, 0.4, 0.2, 1.1, 0.08, "#f6f8fa", **bind("warm"))
    for s in (-1, 1):
        it.poly(bar(s * 0.4, 1.0, s * 0.55, 0.62, 0.2), 0, 0.2, "#d12a2a", **bind("red"))
        it.sphere(s * 0.56, 0.0, 0.18, 0.18, 0.5, 0.18, "#f6f8fa", **bind("warm"))
    it.sphere(-0.07, 0.24, 0.04, 0.03, 1.2, 0.04, "#1f1f1f")
    it.sphere(0.07, 0.24, 0.04, 0.03, 1.2, 0.04, "#1f1f1f")
    it.circle_symbol(0.5)
    it.finish(["inflatable", "santa", "father christmas", "inflatable santa", "garden", "outdoor lights"], ["garden", "porch"], family="inflatable", variant="Santa")
    return it


keep(inflatable_snowman())
keep(inflatable_santa())


# ----------------------------------------------------------------------------- plants


def poinsettia(item_id: str, name: str, col: str, col2: str, variant: str) -> FI:
    it = FI(item_id, name, (0.34, 0.34, 0.36), "plant")
    it.lathe(0, 0, 0.14, 0.14, 0, 0.12, "#c9a227" if col != "#f2f2ee" else "#c0c6cf", [[0.7, 0], [1, 0.2], [1, 1], [0.9, 1], [0.9, 0.3], [0.7, 0.2]])
    it.cyl(0, 0, 0.125, 0.125, 0.105, 0.012, "#3b2a1d")
    it.cyl(0, 0, 0.02, 0.02, 0.1, 0.19, "#4f7a2f")
    # green leaves below, two rings of bracts above
    for i in range(6):
        a = TAU * i / 6 + 0.2
        it.sphere(0.07 * math.cos(a), 0.07 * math.sin(a), 0.13, 0.06, 0.15, 0.03, "#2a6b3a", rot=math.degrees(a))
    for i in range(7):
        a = TAU * i / 7
        it.sphere(0.1 * math.cos(a), 0.1 * math.sin(a), 0.17, 0.08, 0.2, 0.03, col, rot=math.degrees(a))
    for i in range(6):
        a = TAU * i / 6 + 0.45
        it.sphere(0.06 * math.cos(a), 0.06 * math.sin(a), 0.13, 0.07, 0.25, 0.03, col2, rot=math.degrees(a))
    for i in range(5):
        a = TAU * i / 5
        it.sphere(0.012 * math.cos(a), 0.012 * math.sin(a), 0.015, 0.015, 0.285, 0.015, "#e8c13a")
    it.circle_symbol(0.5)
    it.finish(["poinsettia", "christmas plant", "pot plant", "flower"], ["living", "hall", "dining", "kitchen", "office"], mount="surface",
              family="poinsettia", variant=variant)
    return it


keep(poinsettia("poinsettia_red", "Poinsettia", "#b3121f", "#c9202e", "Red"))
keep(poinsettia("poinsettia_white", "White poinsettia", "#f2f2ee", "#e4e7e0", "White"))


def christmas_cactus() -> FI:
    it = FI("christmas_cactus", "Christmas cactus", (0.3, 0.3, 0.3), "plant")
    it.lathe(0, 0, 0.14, 0.14, 0, 0.1, "#e8e2d4", [[0.75, 0], [1, 0.15], [1, 1], [0.9, 1], [0.9, 0.3], [0.75, 0.2]])
    it.cyl(0, 0, 0.125, 0.125, 0.09, 0.012, "#3b2a1d")
    for i in range(7):
        a = TAU * i / 7 + 0.3
        for k in range(4):
            r = 0.03 + k * 0.032
            h = 0.1 + k * 0.045 - (k * k) * 0.006
            it.sphere(r * math.cos(a), r * math.sin(a), 0.06 - k * 0.006, 0.05, h, 0.045, "#2f7a45")
        r = 0.03 + 3 * 0.032 + 0.01
        it.sphere(r * math.cos(a), r * math.sin(a), 0.04, 0.04, 0.11 + 3 * 0.045 - 0.054, 0.04, "#e0458f" if i % 2 else "#ef6aa8")
    it.circle_symbol(0.5)
    it.finish(["christmas cactus", "schlumbergera", "pot plant", "flower"], ["living", "hall", "dining", "kitchen", "bedroom"], mount="surface")
    return it


keep(christmas_cactus())


# ----------------------------------------------------------------------------- stockings and garlands


def stocking_pts(cx: float, ytop: float, s: float = 1.0) -> list[tuple[float, float]]:
    """A stocking seen from the front: the leg, the heel and the foot pointing to the right."""
    pts = [(-0.04, 0.0), (0.04, 0.0), (0.04, -0.18), (0.12, -0.22), (0.14, -0.28), (0.06, -0.31), (-0.03, -0.27), (-0.04, -0.1)]
    return [(cx + x * s, ytop + y * s) for x, y in pts]


def stocking_parts(it: FI, cx: float, ytop: float, s: float, col: str, cuff: str, cz: float = 0.0) -> None:
    it.poly(stocking_pts(cx, ytop, s), cz, 0.04, col)
    it.box(cx, cz, 0.1 * s, 0.05, ytop, 0.04 * s, cuff)
    it.sphere(cx + 0.115 * s, cz, 0.05 * s, 0.045, ytop - 0.3 * s, 0.045 * s, cuff)
    it.sphere(cx - 0.02 * s, cz, 0.05 * s, 0.045, ytop - 0.255 * s, 0.045 * s, cuff)


def stocking_single() -> FI:
    it = FI("stocking", "Christmas stocking", (0.32, 0.06, 0.5))
    stocking_parts(it, -0.07, 0.46, 1.4, "#b3162a", "#f6f3ec")
    it.cyl(-0.07, 0.0, 0.01, 0.01, 0.485, 0.02, "#d4a72c", axis="z")
    it.finish(["stocking", "christmas stocking", "mantel", "fireplace"], ["living", "dining", "hall", "bedroom", "kids"], mount="wall", wall_y=1.1,
              family="stocking", variant="Single")
    return it


def stockings_set(n: int) -> FI:
    wd = 0.32 * n + 0.1
    it = FI(f"stockings_mantel_set_{n}", f"{n} stockings on a mantel hook rail", (wd, 0.07, 0.55))
    it.box(0, 0.0, wd, 0.05, 0.48, 0.045, "#5b3d22")
    palette = [("#b3162a", "#f6f3ec"), ("#1f6b3c", "#f6f3ec"), ("#f1efe6", "#b3162a"), ("#1d4e89", "#f6f3ec")]
    for i in range(n):
        x = -wd / 2 + 0.21 + i * 0.32
        col, cuff = palette[i % len(palette)]
        it.box(x, 0.0, 0.012, 0.03, 0.42, 0.07, "#d4a72c")
        stocking_parts(it, x - 0.02, 0.43, 1.1, col, cuff, cz=0.012)
    it.finish(["stockings", "mantel stockings", "hook rail", "fireplace", "christmas stockings"], ["living", "dining", "hall"], mount="wall", wall_y=1.0,
              family="stocking", variant=f"Set of {n}")
    return it


keep(stocking_single())
keep(stockings_set(3))
keep(stockings_set(4))


def garland(item_id: str, name: str, L: float, lit: bool, swags: int, h: float, mount: str, wall_y: float | None, banister: bool = False) -> FI:
    it = FI(item_id, name, (L, 0.14, h), "deco")
    n = 16 if not banister else 14
    seg = (L - 0.2) / swags
    for s in range(swags):
        x0 = -L / 2 + 0.1 + s * seg
        for i in range(n // swags + 1):
            t = i / (n // swags)
            x = x0 + seg * t
            y = h * 0.8 - (h * 0.65 if mount == "wall" else 0) * (1 - (2 * t - 1) ** 2) + (0.0 if mount == "wall" else -h * 0.35)
            if mount != "wall":
                y = h * 0.25 + 0.01 * math.sin(t * math.pi)
            it.sphere(x, 0, 0.17, 0.12, y - 0.045, 0.1, GREENS[(i + s) % 3])
    k = 0
    for s in range(swags):
        x0 = -L / 2 + 0.1 + s * seg
        for i in range(1, 8 if lit else 4):
            t = i / (8 if lit else 4)
            x = x0 + seg * t
            if mount == "wall":
                y = h * 0.8 - h * 0.65 * (1 - (2 * t - 1) ** 2)
            else:
                y = h * 0.25 + 0.01 * math.sin(t * math.pi)
            if lit:
                it.bulb(x, 0.07, y + 0.01, 0.028, "warm")
            else:
                it.sphere(x, 0.07, 0.03, 0.03, y - 0.015, 0.03, "#c1121f")
            k += 1
    if mount == "wall":
        for s in range(swags + 1):
            x = -L / 2 + 0.1 + s * seg
            y = h * 0.8
            it.sphere(x, 0.06, 0.1, 0.05, y - 0.04, 0.1, "#b3162a")
    else:
        for x in (-L / 2 + 0.08, L / 2 - 0.08):
            it.sphere(x, 0.06, 0.09, 0.05, 0.25 * h + 0.02, 0.09, "#b3162a")
    it.finish(["garland", "mantel garland" if not banister else "banister garland", "greenery", "fairy lights" if lit else "berries"],
              ["living", "dining", "hall"] if not banister else ["hall", "landing"], mount=mount, wall_y=wall_y)
    return it


keep(garland("mantel_garland_lit_150", "Mantel garland with lights, 1.5 m", 1.5, True, 3, 0.18, "surface", None))
keep(garland("mantel_garland_lit_180", "Mantel garland with lights, 1.8 m", 1.8, True, 3, 0.18, "surface", None))
keep(garland("banister_garland_lit_200", "Banister garland with lights, 2 m", 2.0, True, 2, 0.35, "wall", 0.75, banister=True))
ITEMS[-3].meta.update({"family": "mantel_garland", "variant": {"en": "1.5 m"}})
ITEMS[-2].meta.update({"family": "mantel_garland", "variant": {"en": "1.8 m"}})


# ----------------------------------------------------------------------------- scenes


def nativity() -> FI:
    it = FI("nativity_scene", "Nativity scene", (0.4, 0.22, 0.3))
    it.box(0, 0, 0.4, 0.22, 0, 0.02, "#7a5a36")
    for x in (-0.17, 0.17):
        it.box(x, -0.07, 0.025, 0.025, 0.02, 0.24, "#6b4a2e")
        it.box(x, 0.08, 0.025, 0.025, 0.02, 0.2, "#6b4a2e")
    it.box(0, -0.1, 0.38, 0.015, 0.02, 0.22, "#8a6a42")
    it.p("loft", 0, 0, 0.42, 0.26, 0.22, 0.08, "#9b7a48", tx=0, tz=-0.03, tw=0.42, td=0.08)
    it.poly([(0, 0.285), (0.01, 0.3), (0.02, 0.285), (0.03, 0.28), (0.01, 0.27)], 0.0, 0.01, "#ffd98a", **bind("warm"))
    it.lit_used = True
    figs = [(-0.1, 0.02, "#2f5d8a", 0.13), (0.1, 0.0, "#8a5a2f", 0.14)]
    for x, z, col, hgt in figs:
        it.lathe(x, z, 0.07, 0.07, 0.02, hgt, col, [[1, 0], [0.9, 0.2], [0.4, 0.9], [0.3, 1]])
        it.sphere(x, z, 0.04, 0.04, 0.02 + hgt, 0.04, "#f1c9a5")
    it.lathe(0.0, 0.05, 0.075, 0.075, 0.02, 0.11, "#c9d6e8", [[1, 0], [0.9, 0.25], [0.4, 0.9], [0.3, 1]])
    it.sphere(0.0, 0.05, 0.04, 0.04, 0.13, 0.04, "#f1c9a5")
    it.box(0, 0.075, 0.1, 0.05, 0.02, 0.04, "#8a6a42")
    it.box(0, 0.075, 0.085, 0.04, 0.06, 0.012, "#f1e8d0")
    it.sphere(-0.15, 0.0, 0.07, 0.04, 0.02, 0.05, "#e8e2d4")
    it.sphere(0.15, 0.06, 0.06, 0.04, 0.02, 0.045, "#c7b08a")
    it.finish(["nativity", "nativity scene", "crib", "manger", "christmas scene"], ["living", "dining", "hall"], mount="surface")
    return it


def house(it: FI, cx: float, cz: float, w: float, d: float, h: float, wall: str, roof: str, windows: int = 2, lit_name: str = "warm") -> None:
    it.box(cx, cz, w, d, 0, h, wall)
    it.p("loft", cx, cz, w + 0.012, d + 0.012, h, h * 0.55, roof, tx=cx, tz=cz, tw=w + 0.012, td=0.01)
    it.box(cx, cz + d / 2 + 0.002, w * 0.2, 0.004, 0, h * 0.5, "#4a3524")
    for k in range(windows):
        wx = cx + (k - (windows - 1) / 2) * w * 0.4 + (0 if windows > 1 else w * 0.28)
        it.lit_part("box", lit_name, wx, cz + d / 2 + 0.003, w * 0.17, 0.004, h * 0.45, h * 0.28)


def village() -> FI:
    it = FI("christmas_village_lit", "Christmas village with lit houses", (0.8, 0.35, 0.35))
    it.box(0, 0, 0.8, 0.35, 0, 0.012, "#f1f4f7")
    house(it, -0.28, 0.0, 0.2, 0.18, 0.11, "#c9a37a", "#8a3b2e", 2)
    house(it, -0.02, 0.05, 0.19, 0.16, 0.14, "#d9c7a3", "#4f5d6b", 2)
    house(it, 0.25, -0.02, 0.2, 0.17, 0.1, "#b78d68", "#7a3b2e", 2)
    # church with a tower and a spire
    it.box(0.0, -0.1, 0.12, 0.1, 0.012, 0.2, "#e4dccb")
    it.p("loft", 0.0, -0.1, 0.13, 0.11, 0.212, 0.12, "#5b3b2a", tx=0.0, tz=-0.1, tw=0.01, td=0.01)
    it.lit_part("box", "warm", 0.0, -0.047, 0.03, 0.004, 0.1, 0.05)
    for x, z, hh in [(-0.36, 0.13, 0.13), (-0.16, 0.14, 0.1), (0.14, 0.14, 0.12), (0.36, 0.12, 0.09), (0.34, -0.12, 0.1)]:
        it.lathe(x, z, 0.07, 0.07, 0.012, hh, "#2d5a3a", [[1, 0], [0.8, 0.3], [0.5, 0.55], [0.3, 0.8], [0, 1]])
        it.cyl(x, z, 0.01, 0.01, 0.012, 0.02, "#5b3d22")
    it.finish(["christmas village", "village", "lit houses", "snow scene", "winter village"], ["living", "dining", "hall"], mount="surface", family="christmas_village", variant="Lit")
    it.meta["group"] = "deco"
    return it


def gingerbread() -> FI:
    it = FI("gingerbread_house", "Gingerbread house", (0.25, 0.2, 0.22))
    it.box(0, 0, 0.2, 0.15, 0, 0.1, "#9a5b2c")
    it.p("loft", 0, 0, 0.23, 0.17, 0.1, 0.09, "#f4f1ea", tx=0, tz=0, tw=0.23, td=0.01)
    for k in range(5):
        it.sphere(-0.08 + k * 0.04, 0.085, 0.022, 0.02, 0.095 + 0.005 * (k % 2), 0.025, ["#c1121f", "#2e8b57", "#d4a72c"][k % 3])
    it.box(0, 0.076, 0.045, 0.01, 0, 0.07, "#f4f1ea")
    it.box(-0.06, 0.077, 0.04, 0.008, 0.04, 0.04, "#f4d57a")
    it.box(0.06, 0.077, 0.04, 0.008, 0.04, 0.04, "#f4d57a")
    it.cyl(0.07, -0.02, 0.025, 0.025, 0.12, 0.08, "#9a5b2c")
    it.sphere(0.07, -0.02, 0.03, 0.03, 0.2, 0.02, "#f4f1ea")
    it.box(0, 0, 0.26, 0.2, 0, 0.008, "#f4f1ea")
    for x, z in [(-0.11, 0.09), (0.11, 0.09), (0.11, -0.08)]:
        it.sphere(x, z, 0.018, 0.018, 0.008, 0.02, "#c1121f")
    it.rect_symbol()
    it.finish(["gingerbread house", "gingerbread", "sweets", "christmas baking"], ["kitchen", "dining", "living", "kids"], mount="surface")
    return it


def centrepiece() -> FI:
    it = FI("table_centrepiece_candles", "Table centrepiece with candles", (0.6, 0.2, 0.22))
    it.box(0, 0, 0.6, 0.18, 0, 0.03, "#4a3524")
    for i in range(10):
        x = -0.27 + i * 0.06
        it.sphere(x, 0, 0.12, 0.14, 0.015, 0.07, GREENS[i % 3])
    for x, hgt in [(-0.15, 0.16), (0, 0.19), (0.15, 0.14)]:
        it.cyl(x, 0, 0.05, 0.05, 0.04, hgt, "#b3162a")
        it.lit_part("sphere", "orange", x, 0, 0.022, 0.022, 0.04 + hgt, 0.04)
    for x in (-0.24, -0.08, 0.08, 0.24):
        it.sphere(x, 0.05, 0.04, 0.04, 0.04, 0.04, "#c1121f")
    it.sphere(-0.07, -0.04, 0.05, 0.04, 0.06, 0.06, "#7d5a38")
    it.sphere(0.21, -0.03, 0.05, 0.04, 0.06, 0.06, "#7d5a38")
    it.finish(["centrepiece", "table decoration", "led candles", "candles", "dining table"], ["dining", "living", "kitchen"], mount="surface")
    it.meta["group"] = "deco"
    return it


def window_silhouette(variant: str) -> FI:
    it = FI(f"window_silhouette_{variant}", {"trees": "Light-up window silhouette, pine forest", "sleigh": "Light-up window silhouette, sleigh and moon"}[variant],
            (0.45, 0.03, 0.35))
    it.p("rbox", 0, 0, 0.45, 0.02, 0, 0.35, "#ffe9b0", round=0.1, **bind("warm"))
    it.lit_used = True
    if variant == "trees":
        for x, hgt, w in [(-0.15, 0.2, 0.11), (-0.02, 0.27, 0.13), (0.14, 0.22, 0.12), (0.07, 0.15, 0.08)]:
            it.poly([(x - w / 2, 0.02), (x, 0.02 + hgt), (x + w / 2, 0.02)], 0.012, 0.012, "#26282b")
        it.sphere(0.16, 0.012, 0.06, 0.012, 0.26, 0.06, "#fff3cf", **bind("warm"))
        it.box(0, 0.012, 0.42, 0.012, 0.0, 0.025, "#26282b")
    else:
        it.sphere(-0.1, 0.012, 0.12, 0.012, 0.2, 0.12, "#fff3cf", **bind("warm"))
        ink = "#26282b"
        # the sleigh: a body with a high back and a scrolled front, Santa and his sack, and a runner with a curl
        it.poly([(-0.185, 0.225), (-0.175, 0.16), (-0.07, 0.16), (-0.045, 0.19), (-0.055, 0.205), (-0.075, 0.183), (-0.15, 0.183), (-0.16, 0.225)], 0.012, 0.012, ink)
        it.poly([(-0.15, 0.182), (-0.148, 0.226), (-0.138, 0.236), (-0.126, 0.234), (-0.118, 0.222), (-0.115, 0.182)], 0.012, 0.012, ink)
        it.poly([(-0.112, 0.182), (-0.112, 0.205), (-0.1, 0.214), (-0.085, 0.206), (-0.082, 0.182)], 0.012, 0.012, ink)
        it.poly([(-0.18, 0.138), (-0.045, 0.138), (-0.025, 0.152), (-0.03, 0.162), (-0.042, 0.15), (-0.18, 0.15)], 0.012, 0.012, ink)
        for x in (-0.15, -0.085):
            it.poly(bar(x, 0.146, x, 0.164, 0.006), 0.012, 0.012, ink)
        it.poly(bar(-0.05, 0.19, 0.025, 0.205, 0.004), 0.012, 0.012, ink)  # the reins
        for x0 in (0.02, 0.105):
            # a reindeer leaping to the right: body, two legs out, neck and head, antlers
            it.poly([(x0, 0.198), (x0 + 0.06, 0.198), (x0 + 0.066, 0.212), (x0 + 0.004, 0.217)], 0.012, 0.012, ink)
            it.poly(bar(x0 + 0.008, 0.2, x0 - 0.01, 0.168, 0.008), 0.012, 0.012, ink)
            it.poly(bar(x0 + 0.055, 0.2, x0 + 0.075, 0.17, 0.008), 0.012, 0.012, ink)
            it.poly([(x0 + 0.052, 0.21), (x0 + 0.068, 0.24), (x0 + 0.088, 0.236), (x0 + 0.09, 0.228), (x0 + 0.074, 0.228), (x0 + 0.065, 0.203)], 0.012, 0.012, ink)
            it.poly(bar(x0 + 0.072, 0.236, x0 + 0.064, 0.266, 0.005), 0.012, 0.012, ink)
            it.poly(bar(x0 + 0.067, 0.253, x0 + 0.08, 0.266, 0.004), 0.012, 0.012, ink)
        it.box(0, 0.012, 0.42, 0.012, 0.0, 0.025, ink)
        it.poly([(-0.2, 0.025), (-0.12, 0.06), (-0.03, 0.025)], 0.012, 0.012, ink)
    it.finish(["window silhouette", "light up window", "window decoration", "led scene"], ["living", "hall", "kids", "bedroom"], mount="wall", wall_y=1.0,
              family="window_silhouette", variant="Pine forest" if variant == "trees" else "Sleigh and moon")
    return it


keep(nativity())
keep(village())
keep(gingerbread())
keep(centrepiece())
keep(window_silhouette("trees"))
keep(window_silhouette("sleigh"))


# ============================================================================= the larger collection (#427)
#
# The items below are placed snug: `snug` sets their box to what their parts really reach, so a wall item lies against
# the wall, a hanging one touches the ceiling and the sizes in the library are true.

SNOW = "#f4f7fa"
CREAM = "#f3ecdc"
RED = "#b3162a"
GOLD = "#d4a72c"
BRASS = "#c79a3a"
BARK = "#5b3d22"
PINE = ["#1f5a32", "#2a6b3a", "#1a4d2b"]
BRIGHT = ["#d7263d", "#f2a541", "#2f80c9", "#2e9e5b", "#8e4bb5", "#e8618c"]


def extent(r: tuple) -> tuple[float, float, float, float]:
    """How far a raw part reaches: x0, x1, z0, z1 in metres (a turned part by its turned box, a loft with its top)."""
    part, shape, cx, cz, w, d, _y, _h, tx, tz, tw, td = r
    if shape == "cyl" and part.get("axis") not in ("x", "z"):
        w = d = min(w, d)
    hw, hd = w / 2, d / 2
    if part.get("rot"):
        a = math.radians(part["rot"])
        c, s = abs(math.cos(a)), abs(math.sin(a))
        hw, hd = hw * c + hd * s, hw * s + hd * c
    x0, x1, z0, z1 = cx - hw, cx + hw, cz - hd, cz + hd
    if shape == "loft":
        ux, uz = cx if tx is None else tx, cz if tz is None else tz
        uw, ud = w if tw is None else tw, d if td is None else td
        x0, x1 = min(x0, ux - uw / 2), max(x1, ux + uw / 2)
        z0, z1 = min(z0, uz - ud / 2), max(z1, uz + ud / 2)
    return x0, x1, z0, z1


def snug(it: FI, only_depth: bool = False) -> FI:
    """Move the parts so the item's box is exactly what they reach: no gap to the wall, the ceiling or the floor."""
    e = [extent(r) for r in it._raw]
    mx = 0.0 if only_depth else (min(x[0] for x in e) + max(x[1] for x in e)) / 2
    mz = (min(x[2] for x in e) + max(x[3] for x in e)) / 2
    low = 0.0 if only_depth else min(r[6] for r in it._raw)
    it._raw = [
        (r[0], r[1], r[2] - mx, r[3] - mz, r[4], r[5], r[6] - low, r[7],
         None if r[8] is None else r[8] - mx, None if r[9] is None else r[9] - mz, r[10], r[11])
        for r in it._raw
    ]
    it.D = round(max(x[3] for x in e) - min(x[2] for x in e), 3)
    if not only_depth:
        it.W = round(max(x[1] for x in e) - min(x[0] for x in e), 3)
        it.H = round(max(0.01, *(r[6] + r[7] for r in it._raw)), 3)  # a pack item is at least 1 cm high
    return it


def add(it: FI) -> FI:
    return keep(snug(it))


def rbox(it: FI, cx: float, cz: float, w: float, d: float, y: float, h: float, col: str, r: float = 0.3, **kw) -> None:
    it.p("rbox", cx, cz, w, d, y, h, col, round=r, **kw)


def rod(it: FI, x0: float, z0: float, y0: float, x1: float, z1: float, y1: float, t: float, col: str, t1: float | None = None, **kw) -> None:
    """A slanted bar from a lower end to a higher one (y0 < y1)."""
    u = t if t1 is None else t1
    it.p("loft", x0, z0, t, t, y0, y1 - y0, col, tx=x1, tz=z1, tw=u, td=u, **kw)


def plate(it: FI, pts: list[tuple[float, float]], y: float, h: float, col: str, **kw) -> None:
    """A flat outline lying down: pts are (x, z) in metres, h thick from y up."""
    assert_simple(pts)
    xs, zs = [p[0] for p in pts], [p[1] for p in pts]
    x0, x1, z0, z1 = min(xs), max(xs), min(zs), max(zs)
    cx, cz, w, d = (x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0
    it.p("poly", cx, cz, w, d, y, h, col, axis="y", pts=[[round((a - cx) / w, 4), round((b - cz) / d, 4)] for a, b in pts], **kw)


def grow(pts: list[tuple[float, float]], k: float) -> list[tuple[float, float]]:
    cx, cy = sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts)
    return [(cx + (x - cx) * k, cy + (y - cy) * k) for x, y in pts]


def clip(pts: list[tuple[float, float]], axis: int, lo: float, hi: float) -> list[tuple[float, float]]:
    """The slice of an outline between two lines (axis 0: x, 1: y)."""
    for limit, sign in ((lo, 1), (hi, -1)):
        out: list[tuple[float, float]] = []
        for a, b in zip(pts, pts[1:] + pts[:1]):
            ia, ib = (a[axis] - limit) * sign >= 0, (b[axis] - limit) * sign >= 0
            if ia:
                out.append(a)
            if ia != ib:
                t = (limit - a[axis]) / (b[axis] - a[axis])
                out.append((a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t))
        pts = out
    return pts


def flat_bow(it: FI, cx: float, cy: float, z: float, s: float, col: str) -> None:
    """A ribbon bow lying against something behind it at depth z (its back): loops, tails and a knot, s wide in all."""
    t = s * 0.16
    for k in (-1, 1):
        it.poly([(cx + k * s * 0.05, cy - s * 0.02), (cx + k * s * 0.34, cy - s * 0.5), (cx + k * s * 0.2, cy - s * 0.56), (cx - k * s * 0.03, cy - s * 0.04)],
                z + t * 0.25, t * 0.5, shade(col, 0.88))
        it.poly([(cx, cy + s * 0.05), (cx + k * s * 0.34, cy + s * 0.2), (cx + k * s * 0.48, cy + s * 0.14), (cx + k * s * 0.5, cy - s * 0.04), (cx + k * s * 0.4, cy - s * 0.15), (cx, cy - s * 0.05)],
                z + t * 0.55, t, col)
    it.sphere(cx, z + t * 0.8, s * 0.17, t * 1.3, cy - s * 0.09, s * 0.18, shade(col, 0.78))


def holly(it: FI, cx: float, cy: float, z: float, s: float) -> None:
    """Two holly leaves and three berries on a front face at depth z."""
    for k in (-1, 1):
        pts = [(0.02, 0.0), (0.14, 0.1), (0.2, 0.04), (0.3, 0.13), (0.38, 0.07), (0.52, 0.1), (0.4, -0.02), (0.36, -0.09), (0.26, -0.04), (0.18, -0.11), (0.12, -0.04)]
        it.poly([(cx + k * a * s, cy + (b + 0.12 * a) * s) for a, b in pts], z + 0.004, 0.008, "#1f6b3c")
    for a, b in ((-0.06, -0.02), (0.06, -0.02), (0.0, 0.07)):
        it.sphere(cx + a * s, z + 0.008, 0.12 * s, 0.1 * s, cy + (b - 0.06) * s, 0.12 * s, "#d7263d")


def flake(it: FI, cx: float, cy: float, cz: float, R: float, d: float, col: str, *, arms: bool = True, t: float = 0.09, rot: float = 90, **kw) -> None:
    """A six-pointed snowflake standing up: three bars, and with `arms` a pair of twigs on each of the six ends. The bars
    differ a little in depth, so no two faces lie in one plane."""
    for k in range(3):
        a = math.radians(rot + 60 * k)
        it.poly(bar(cx - R * math.cos(a), cy - R * math.sin(a), cx + R * math.cos(a), cy + R * math.sin(a), R * t), cz, d * (1 - 0.12 * k), col, **kw)
    if arms:
        for k in range(6):
            a = math.radians(rot + 60 * k)
            # the twig pair as one chevron
            bx, by = cx + R * 0.5 * math.cos(a), cy + R * 0.5 * math.sin(a)
            tips = [(bx + R * 0.34 * math.cos(a + q), by + R * 0.34 * math.sin(a + q)) for q in (0.95, -0.95)]
            f = R * t * 1.15
            ux, uy = math.cos(a) * f, math.sin(a) * f
            it.poly([tips[0], (bx, by), tips[1], (tips[1][0] + ux, tips[1][1] + uy), (bx + ux, by + uy), (tips[0][0] + ux, tips[0][1] + uy)], cz, d * 0.7, col, **kw)


FONT = {
    **CARD_FONT,
    "M": ([(0, 0), (0.15, 0), (0.15, 0.6), (0.24, 0.3), (0.36, 0.3), (0.45, 0.6), (0.45, 0), (0.6, 0), (0.6, 1), (0.43, 1), (0.3, 0.56), (0.17, 1), (0, 1)], []),
    "C": ([(0.15, 0), (0.45, 0), (0.6, 0.14), (0.6, 0.34), (0.42, 0.34), (0.42, 0.22), (0.38, 0.17), (0.22, 0.17), (0.18, 0.22), (0.18, 0.78), (0.22, 0.83), (0.38, 0.83),
           (0.42, 0.78), (0.42, 0.66), (0.6, 0.66), (0.6, 0.86), (0.45, 1), (0.15, 1), (0, 0.86), (0, 0.14)], []),
    "S": ([(0.15, 0), (0.45, 0), (0.6, 0.13), (0.6, 0.45), (0.46, 0.58), (0.18, 0.62), (0.18, 0.84), (0.42, 0.84), (0.42, 0.72), (0.6, 0.72), (0.6, 0.87), (0.45, 1), (0.15, 1),
           (0, 0.87), (0, 0.56), (0.14, 0.44), (0.42, 0.4), (0.42, 0.16), (0.18, 0.16), (0.18, 0.28), (0, 0.28), (0, 0.13)], []),
    "O": ([(0.16, 0), (0.44, 0), (0.6, 0.15), (0.6, 0.85), (0.44, 1), (0.16, 1), (0, 0.85), (0, 0.15)],
          [[(0.22, 0.17), (0.38, 0.17), (0.42, 0.22), (0.42, 0.78), (0.38, 0.83), (0.22, 0.83), (0.18, 0.78), (0.18, 0.22)]]),
    "L": ([(0, 0), (0.58, 0), (0.58, 0.16), (0.18, 0.16), (0.18, 1), (0, 1)], []),
    "J": ([(0.15, 0), (0.42, 0), (0.58, 0.14), (0.58, 1), (0.4, 1), (0.4, 0.22), (0.35, 0.17), (0.22, 0.17), (0.18, 0.22), (0.18, 0.34), (0, 0.34), (0, 0.14)], []),
}


def words(it: FI, text: str, cx: float, y: float, h: float, z: float, d: float, col: str, back: str, gap: float = 0.14, lying: bool = False) -> None:
    """A line of block letters h tall about cx, their backs at depth z (standing) or their feet at z and y the floor (lying)."""
    w = 0.6 * h
    step = w + gap * h
    total = len(text) * step - gap * h
    for i, ch in enumerate(text):
        if ch == " ":
            continue
        x = cx - total / 2 + i * step
        outline, holes = FONT[ch]
        for n, shape in enumerate([outline, *holes]):
            pts = [(x + a * h, b * h) for a, b in shape]
            c = col if n == 0 else back
            dd = d if n == 0 else d * 1.4
            if lying:
                plate(it, [(a, z - b) for a, b in pts], y, dd, c)
            else:
                it.poly([(a, y + b) for a, b in pts], z + dd / 2, dd, c)


# ----------------------------------------------------------------------------- trees of other shapes

GOLDEN = math.pi * (3 - math.sqrt(5))
CONE = [[1, 0], [0.94, 0.1], [0.52, 0.55], [0.14, 0.94], [0, 1]]
SWEEP = [[1, 0], [0.8, 0.08], [0.42, 0.45], [0.16, 0.85], [0, 1]]
PUFF = [[0.55, 0], [0.9, 0.14], [1, 0.36], [0.86, 0.66], [0.45, 0.92], [0, 1]]


class Crown:
    """The branches of a tree as stacked tiers, with the outline that ornaments and bulbs sit on."""

    def __init__(self, it: FI) -> None:
        self.it = it
        self.tiers: list[tuple[float, float, float, list]] = []

    def tier(self, y: float, h: float, r: float, col: str, profile: list) -> None:
        self.tiers.append((y, h, r, profile))
        self.it.lathe(0, 0, 2 * r, 2 * r, y, h, col, profile)

    def edge(self, y: float) -> float:
        return max((r * interp(p, (y - b) / h) for b, h, r, p in self.tiers if b <= y <= b + h), default=0.0)

    def spread(self, n: int, y0: float, y1: float, put, phase: float = 0.0, sink: float = 0.985) -> None:
        """n points evenly over the crown between two heights (a golden-angle spiral, denser where it is wide):
        put(x, z, y, i)."""
        ys = [y0 + (y1 - y0) * (k + 0.5) / 400 for k in range(400)]
        area = [self.edge(y) + 0.01 for y in ys]
        total = sum(area)
        done, k = 0.0, 0
        for i in range(n):
            want = total * (i + 0.5) / n
            while k < 399 and done + area[k] < want:
                done += area[k]
                k += 1
            r = self.edge(ys[k]) * sink
            a = i * GOLDEN + phase
            put(r * math.cos(a), r * math.sin(a), ys[k], i)

    def bulbs(self, n: int, y0: float, y1: float, size: float, names: list[str], phase: float = 0.0) -> None:
        self.spread(n, y0, y1, lambda x, z, y, i: self.it.bulb(x, z, y, size, names[i % len(names)]), phase, 1.0)

    def balls(self, n: int, y0: float, y1: float, size: float, cols: list[str], phase: float = 1.1) -> None:
        self.spread(n, y0, y1, lambda x, z, y, i: self.it.sphere(x, z, size, size, y - size / 2, size, cols[i % len(cols)]), phase, 1.0)

    def ring(self, y: float, t: float, col: str, out: float = 0.012) -> None:
        """A garland or a bead chain round the crown at a height."""
        r = self.edge(y) + out
        self.it.lathe(0, 0, 2 * r, 2 * r, y - t / 2, t, col, [[0.8, 0.2], [0.97, 0], [1, 0.5], [0.97, 1], [0.8, 0.8]])


def spikes(it: FI, y: float, r: float, n: int, inner: float, h: float, col: str, phase: float = 0.0) -> None:
    """A whorl of pointed branches as one lying star."""
    pts = []
    for i in range(2 * n):
        a = math.pi * i / n + phase
        q = r if i % 2 == 0 else r * inner
        pts.append((q * math.cos(a), q * math.sin(a)))
    plate(it, pts, y, h, col)


def foot(it: FI, kind: str, s: float, y1: float, trunk: float = 0.08, bark: str = "#4a3524") -> None:
    """What a tree stands in (s: how wide), and its trunk up to y1."""
    it.cyl(0, 0, trunk, trunk, 0.01, y1 - 0.01, bark)
    if kind == "basket":
        it.lathe(0, 0, s, s, 0, s * 0.62, "#a9794a", [[0.76, 0], [0.9, 0.35], [1, 0.9], [1, 1], [0.9, 1], [0.86, 0.8], [0, 0.8]])
        for k in (0.2, 0.46, 0.72):
            q = s * (0.76 + 0.24 * k ** 0.8) * 1.035
            it.lathe(0, 0, q, q, s * 0.62 * k, s * 0.07, "#835a33", [[0.9, 0], [1, 0.2], [1, 0.8], [0.9, 1]])
    elif kind == "bucket":
        it.lathe(0, 0, s, s, 0, s * 0.85, "#9aa3a9", [[0.72, 0], [0.97, 0.92], [1, 0.93], [1, 1], [0.9, 1], [0.88, 0.88], [0, 0.88]])
        it.lathe(0, 0, s * 0.91, s * 0.91, s * 0.45, s * 0.05, "#7d868c", [[0.9, 0], [1, 0.2], [1, 0.8], [0.9, 1]])
    elif kind == "crate":
        for k in range(3):
            it.box(0, 0, s, s, s * (0.02 + 0.2 * k), s * 0.17, ["#b98d57", "#a87c49"][k % 2])
        for a in (-1, 1):
            for b in (-1, 1):
                it.box(a * (s / 2 - 0.016), b * (s / 2 - 0.016), 0.04, 0.04, 0, s * 0.62, "#8a6238")
        it.box(0, 0, s - 0.05, s - 0.05, s * 0.04, s * 0.52, "#4b3a2a")
    elif kind == "cross":
        it.box(0, 0, s, 0.06, 0, 0.05, "#a87c49")
        it.box(0, 0, 0.06, s, 0.003, 0.053, "#b98d57")
    elif kind == "log":
        it.cyl(0, 0, s, s, 0, 0.09, "#6b4a2e", top="#c9a06a")
    elif kind == "tripod":
        for k in range(3):
            a = TAU * k / 3 + 0.5
            rod(it, s / 2 * math.cos(a), s / 2 * math.sin(a), 0, 0, 0, 0.16, 0.026, bark)
    elif kind == "pot":
        it.lathe(0, 0, s, s, 0, s * 0.8, "#1c1d21", [[0.6, 0], [0.92, 0.5], [1, 1], [0.9, 1], [0.84, 0.86], [0, 0.86]])
        it.lathe(0, 0, s * 0.97, s * 0.97, s * 0.6, s * 0.06, "#b87a45", [[0.9, 0], [1, 0.2], [1, 0.8], [0.9, 1]])


def star_top(it: FI, y: float, r: float, name: str = "warm", n: int = 5, inner: float = 0.42, t: float = 0.03) -> None:
    """A lit star on the tip: its lowest point is y."""
    it.lit_used = True
    it.poly(star_pts(0, y + r, r, r * inner, n, -90 if n % 2 == 0 else 90), 0, t, LIT[name][0], **bind(name))


def done(it: FI, tags: list[str], rooms: list[str] | None = None, **kw) -> FI:
    it.circle_symbol(0.5)
    it.finish(["christmas tree", *tags], rooms or ["living", "hall", "dining"], **kw)
    return add(it)


def flocked_full() -> None:
    it = FI("flocked_tree_full_210", "Flocked Christmas tree, full, 2.1 m", (1.4, 1.4, 2.1))
    foot(it, "log", 0.46, 0.5, 0.11)
    c = Crown(it)
    top, y0, n = 2.04, 0.24, 6
    for i in range(n):
        b = y0 + (top - y0) * i / (n + 0.6)
        r = 0.7 * (1 - i / (n + 0.7))
        h = 0.5 - 0.02 * i
        # a green tier with its needle tips showing under a thick cap of snow
        c.tier(b, h, r, "#5d7f6b", CONE)
        spikes(it, b + 0.012, r * 1.0, 12, 0.84, 0.03, "#49705a", 0.26 * (i % 2))
        c.tier(b + 0.045, h, r * 0.965, SNOW if i % 2 else "#e6edf2", [[1, 0], [0.97, 0.12], [0.6, 0.5], [0.2, 0.92], [0, 1]])
    c.bulbs(20, 0.34, 1.85, 0.035, ["warm"])
    for a, i in ((0.7, 0), (2.4, 1), (4.1, 2), (5.4, 1), (1.6, 3), (3.4, 3), (0.2, 2)):
        b = y0 + (top - y0) * i / (n + 0.6) + 0.14
        r = c.edge(b)
        it.sphere(r * math.cos(a), r * math.sin(a), 0.065, 0.065, b - 0.06, 0.11, "#7d5a38")
    done(it, ["flocked tree", "snowy tree", "frosted tree", "pine cones", "fairy lights", "full tree"])


def flocked_slim() -> None:
    it = FI("flocked_tree_slim_180", "Flocked Christmas tree, slim, 1.8 m", (0.62, 0.62, 1.8))
    foot(it, "basket", 0.36, 0.5, 0.06)
    c = Crown(it)
    y0, n = 0.27, 9
    for i in range(n):
        b = y0 + 0.152 * i
        r = 0.31 * (1 - i / (n + 1.2)) * (1.0 if i % 2 else 0.9)
        c.tier(b, 0.26, r, "#6b8a78", SWEEP)
        c.tier(b + 0.022, 0.26, r * 0.95, SNOW, SWEEP)
    c.bulbs(14, 0.4, 1.6, 0.026, ["warm"])
    c.balls(9, 0.36, 1.45, 0.05, ["#c8ccd2", "#e9d9b4"], 2.0)
    done(it, ["flocked tree", "slim tree", "snowy tree", "narrow tree", "fairy lights"])


def flocked_lit() -> None:
    it = FI("flocked_tree_lit_180", "Flocked Christmas tree with lights, 1.8 m", (1.1, 1.1, 1.8))
    # a snowy cone in five soft puffs on a visible trunk, thick with lights
    foot(it, "crate", 0.4, 0.62, 0.09, "#6d5138")
    c = Crown(it)
    for b, h, r in ((0.4, 0.46, 0.54), (0.68, 0.42, 0.44), (0.93, 0.38, 0.345), (1.16, 0.32, 0.25), (1.35, 0.27, 0.16)):
        c.tier(b, h, r, "#e3eaef", PUFF)
        it.lathe(0, 0, r * 1.9, r * 1.9, b - 0.012, 0.1, "#4d735e", [[0.4, 0], [0.97, 0.5], [0.97, 1]])
    c.bulbs(34, 0.5, 1.55, 0.036, ["warm", "warm", "cool"])
    star_top(it, 1.6, 0.095, "warm")
    done(it, ["flocked tree", "pre-lit tree", "snowy tree", "lit tree", "fairy lights"])


def blue_spruce() -> None:
    it = FI("blue_spruce_tree_180", "Blue spruce in a zinc bucket, 1.8 m", (1.05, 1.05, 1.8))
    foot(it, "bucket", 0.34, 0.6, 0.07, "#5b4636")
    c = Crown(it)
    n = 9
    for i in range(n):
        b = 0.36 + 0.148 * i
        r = 0.51 * (1 - i / (n + 0.6))
        spikes(it, b, r, 11, 0.62, 0.032, ["#6f95a3", "#5d8593"][i % 2], i * 0.29)
        c.tier(b + 0.016, 0.24, r * 0.74, ["#4b7280", "#557d8b"][i % 2], SWEEP)
    c.bulbs(18, 0.45, 1.6, 0.03, ["warm"])
    c.balls(10, 0.42, 1.45, 0.065, ["#dfe4e8", "#c77b4a"], 2.2)
    star_top(it, 1.69, 0.06, "warm")
    done(it, ["blue spruce", "spruce", "silver baubles", "potted tree", "fairy lights"])


def alpine() -> None:
    it = FI("alpine_tree_sparse_200", "Alpine Christmas tree, sparse, 2 m", (0.95, 0.95, 2.0))
    it.lathe(0, 0, 0.07, 0.07, 0.03, 1.93, "#5f4530", [[1, 0], [0.72, 0.5], [0.3, 0.96], [0, 1]])
    it.lathe(0, 0, 0.3, 0.3, 0, 0.24, "#b79a6a", [[0.8, 0], [1, 0.3], [0.95, 0.75], [0.62, 0.9], [0.75, 1], [0.3, 1], [0, 0.9]])
    it.lathe(0, 0, 0.215, 0.215, 0.2, 0.025, "#8a3a2c", [[0.8, 0], [1, 0.2], [1, 0.8], [0.8, 1]])
    n = 11
    for i in range(n):
        t = i / n
        r = 0.47 * (1 - t) ** 0.85 * (1.0 if i % 2 == 0 else 0.84) + 0.02
        y = 0.4 + 1.48 * t ** 0.94
        # each whorl: branches and, a little above, their shorter upper twigs
        spikes(it, y, r, 7 if i < 7 else 5, 0.2, 0.034, ["#2f6141", "#3b6f4c"][i % 2], i * 0.61)
        if i < 9:
            spikes(it, y + 0.034, r * 0.62, 7 if i < 7 else 5, 0.34, 0.03, "#447a56", i * 0.61 + 0.45)
            for k in range(2):
                m = 7 if i < 7 else 5
                a = i * 0.61 + TAU * ((2 * i + 3 * k) % m) / m
                q = r * 0.84
                it.bulb(q * math.cos(a), q * math.sin(a), y + 0.044, 0.03, "warm")
    done(it, ["alpine tree", "sparse tree", "nordic tree", "natural tree", "burlap", "fairy lights"])


def slat_tree() -> None:
    it = FI("slat_tree_scandi_150", "Scandinavian slatted wood tree, 1.5 m", (0.8, 0.3, 1.5))
    it.box(0, 0, 0.36, 0.28, 0, 0.035, "#c79d67")
    it.box(0, -0.018, 0.05, 0.03, 0.035, 1.3, "#b98d57")
    n = 10
    for i in range(n):
        w = 0.78 - 0.07 * i
        y = 0.18 + 0.112 * i
        it.box(0, 0.009, w, 0.024, y, 0.052, ["#d9b27c", "#d1a76e"][i % 2])
        for k in (-1, 1):
            it.bulb(k * (w / 2 - 0.02), 0.027, y + 0.026, 0.022, "warm")
    for i, x, col in ((1, -0.2, "#f3ecdc"), (2, 0.16, "#b3433a"), (4, -0.1, "#b3433a"), (5, 0.12, "#f3ecdc"), (7, -0.04, "#8d9a86")):
        y = 0.18 + 0.112 * i
        it.box(x, 0.0255, 0.004, 0.009, y - 0.03, 0.05, "#8a7a5c")
        it.sphere(x, 0.034, 0.052, 0.052, y - 0.078, 0.052, col)
    it.poly(star_pts(0, 1.395, 0.085, 0.036), 0.0, 0.02, "#d9b27c")
    it.rect_symbol()
    it.finish(["christmas tree", "wooden tree", "scandi", "scandinavian", "slat tree", "minimalist", "small space"], ["living", "hall", "dining", "kids", "office"])
    add(it)


def tinsel_silver() -> None:
    it = FI("tinsel_tree_silver_180", "Vintage silver tinsel tree, 1.8 m", (1.0, 1.0, 1.8))
    foot(it, "tripod", 0.5, 1.72, 0.028, "#8c949b")
    # bare foil branches in whorls, each tip a burst of tinsel
    for i, (y, r, m) in enumerate(((0.38, 0.44, 8), (0.66, 0.36, 7), (0.93, 0.28, 6), (1.18, 0.2, 5), (1.4, 0.125, 4))):
        spikes(it, y, r * 0.98, m, 0.14, 0.022, "#b9c1c8", i * 0.4)
        for k in range(m):
            a = TAU * k / m + i * 0.4
            s = 0.13 - 0.012 * i
            it.lathe(r * math.cos(a), r * math.sin(a), s, s, y + 0.011 - s * 0.42, s * 0.84, ["#e3e8ec", "#cfd6dc"][k % 2], [[0.25, 0], [0.75, 0.2], [1, 0.5], [0.75, 0.8], [0.25, 1]])
    it.sphere(0, 0, 0.12, 0.12, 1.6, 0.16, "#e3e8ec")
    for i, (y, r, m) in enumerate(((0.38, 0.27, 5), (0.66, 0.21, 4), (0.93, 0.15, 3), (1.18, 0.1, 3))):
        for k in range(m):
            a = TAU * (k + 0.5) / m + i * 0.9
            name = ["blue", "pink"][(i + k) % 2]
            it.bulb(r * math.cos(a) * 0.6, r * math.sin(a) * 0.6, y + 0.03, 0.04, name)
    done(it, ["tinsel tree", "silver tree", "vintage", "retro", "aluminium tree", "1960s"])


def tinsel_gold() -> None:
    it = FI("tinsel_tree_gold_150", "Gold tinsel tree, 1.5 m", (0.6, 0.6, 1.5))
    # fringed skirts of foil one over the other on a gold pole
    foot(it, "tripod", 0.4, 1.36, 0.03, "#9c7327")
    c = Crown(it)
    n = 8
    for i in range(n):
        b = 0.2 + 0.142 * i
        r = 0.3 * (1 - i / (n + 1.4))
        c.tier(b + 0.02, 0.165, r * 0.95, ["#d9ab35", "#c2922a"][i % 2], [[1, 0], [0.9, 0.2], [0.55, 0.7], [0.2, 1], [0, 1]])
        spikes(it, b, r, 12, 0.82, 0.03, "#ecc95f", 0.26 * (i % 2))
    c.bulbs(18, 0.28, 1.28, 0.026, ["warm"])
    star_top(it, 1.31, 0.1, "gold", 8, 0.4, 0.024)
    done(it, ["tinsel tree", "gold tree", "foil tree", "retro", "party"])


def red_baubles() -> None:
    it = FI("red_bauble_tree_210", "Christmas tree with red baubles, 2.1 m", (1.3, 1.3, 2.1))
    foot(it, "none", 0, 0.45, 0.1)
    it.lathe(0, 0, 1.0, 1.0, 0, 0.1, "#8f1420", [[1, 0], [0.96, 0.25], [0.5, 0.7], [0.14, 1], [0, 1]])
    it.lathe(0, 0, 1.02, 1.02, 0, 0.035, CREAM, [[1, 0], [1, 0.6], [0.95, 1], [0.9, 0.9]])
    c = Crown(it)
    n = 6
    for i in range(n):
        b = 0.18 + 0.275 * i
        r = 0.65 * (1 - i / (n + 0.5))
        c.tier(b, 0.5, r, PINE[i % 3], CONE)
        c.ring(b + 0.035, 0.036, "#c1121f")
    c.balls(22, 0.28, 1.7, 0.085, ["#c1121f", "#9d0f1a", "#d7263d"])
    c.bulbs(17, 0.3, 1.75, 0.034, ["warm"], 2.5)
    # a ribbon bow on the tip
    flat_bow(it, 0, 1.97, -0.02, 0.3, "#c1121f")
    done(it, ["red baubles", "traditional", "ribbon", "bow", "fairy lights"])


def gold_baubles() -> None:
    it = FI("gold_bauble_tree_240", "Tall Christmas tree with gold baubles, 2.4 m", (1.05, 1.05, 2.4))
    foot(it, "pot", 0.4, 0.7, 0.08)
    c = Crown(it)
    n = 9
    for i in range(n):
        b = 0.42 + 0.19 * i
        r = 0.52 * (1 - i / (n + 0.4)) ** 0.92
        c.tier(b, 0.36, r, ["#1c4a33", "#235a3d"][i % 2], TIER_DROOP)
    c.balls(22, 0.5, 1.95, 0.085, ["#d4a72c", "#ecd078", "#b8862a"])
    c.bulbs(14, 0.5, 2.0, 0.032, ["warm"], 2.4)
    # ribbon streamers that run from the tip over the edges of the tiers
    for k in range(7):
        a = TAU * k / 7 + 0.2
        rod(it, 0.475 * math.cos(a), 0.475 * math.sin(a), 0.5, 0.035 * math.cos(a), 0.035 * math.sin(a), 2.14, 0.045, "#e9d39a", 0.03)
    star_top(it, 2.16, 0.12, "gold", 8, 0.36)
    done(it, ["gold baubles", "tall tree", "ribbon", "elegant", "star"])


def multi_baubles() -> None:
    it = FI("multicolour_bauble_tree_150", "Round Christmas tree with multicolour baubles, 1.5 m", (1.15, 1.15, 1.5))
    foot(it, "none", 0, 0.4, 0.1)
    it.lathe(0, 0, 0.42, 0.42, 0, 0.2, "#d7263d", [[0.8, 0], [1, 0.9], [1, 1], [0.9, 1], [0.88, 0.85], [0, 0.85]])
    it.lathe(0, 0, 0.4, 0.4, 0.07, 0.04, "#f4f1ea", [[0.8, 0], [1, 0.2], [1, 0.8], [0.8, 1]])
    c = Crown(it)
    for i, (b, h, r) in enumerate(((0.22, 0.5, 0.55), (0.5, 0.48, 0.47), (0.78, 0.42, 0.35), (1.0, 0.36, 0.21))):
        c.tier(b, h, r, ["#2f7a45", "#256b3a"][i % 2], PUFF)
    c.balls(30, 0.3, 1.24, 0.095, BRIGHT)
    c.bulbs(14, 0.36, 1.26, 0.034, ["yellow"], 2.6)
    star_top(it, 1.31, 0.1, "yellow")
    done(it, ["multicolour baubles", "colourful", "kids tree", "round tree", "retro"], ["living", "kids", "playroom", "hall"])


def warm_lights() -> None:
    it = FI("warm_light_tree_200", "Nordmann fir with warm white lights, 2 m", (1.35, 1.35, 2.0))
    foot(it, "basket", 0.5, 0.6, 0.1)
    c = Crown(it)
    n = 7
    for i in range(n):
        b = 0.34 + 0.205 * i
        r = 0.66 * (1 - i / (n + 0.35))
        spikes(it, b, r, 12, 0.76, 0.04, ["#2b6a44", "#235a39"][i % 2], 0.26 * (i % 2))
        c.tier(b + 0.02, 0.4 if i < 5 else 0.29, r * 0.86, ["#1f5236", "#276341"][i % 2], SWEEP)
    c.bulbs(38, 0.42, 1.8, 0.036, ["warm"])
    star_top(it, 1.83, 0.095, "warm")
    done(it, ["nordmann fir", "real tree", "warm white lights", "lit tree", "wicker basket"])


def cool_lights() -> None:
    it = FI("cool_light_tree_210", "Slender fir with cool white lights, 2.1 m", (0.85, 0.85, 2.1))
    foot(it, "cross", 0.5, 0.5, 0.07)
    c = Crown(it)
    n = 11
    for i in range(n):
        b = 0.24 + 0.15 * i
        r = 0.42 * (1 - i / (n + 0.5)) ** 0.9
        c.tier(b, 0.24, r, ["#1d4b3d", "#24594a"][i % 2], [[1, 0], [0.7, 0.16], [0.34, 0.6], [0, 1]])
        it.lathe(0, 0, 2 * r * 1.01, 2 * r * 1.01, b - 0.004, 0.02, "#dfeaf0", [[0.82, 0], [1, 0.3], [0.97, 1], [0.82, 1]])
    c.bulbs(24, 0.3, 1.8, 0.042, ["cool"])
    it.lit_used = True
    flake(it, 0, 1.99, 0, 0.11, 0.02, LIT["cool"][0], arms=False, t=0.17, **bind("cool"))
    done(it, ["cool white lights", "lit tree", "slender tree", "frosted tips", "snowflake"])


def red_green_lights() -> None:
    it = FI("red_green_light_tree_180", "Christmas tree with red and green lights, 1.8 m", (1.2, 1.2, 1.8))
    # a bell-shaped tree over a tartan skirt
    foot(it, "none", 0, 0.4, 0.09)
    it.lathe(0, 0, 0.86, 0.86, 0, 0.09, "#1f6b3c", [[1, 0], [0.95, 0.25], [0.5, 0.7], [0.14, 1], [0, 1]])
    for q, col in ((0.84, "#b3162a"), (0.62, "#d4a72c")):
        it.lathe(0, 0, 0.86 * q, 0.86 * q, 0.02, 0.055 + 0.028 * (1 - q), col, [[1, 0.2], [1, 0.75], [0.93, 1], [0.85, 0.5]])
    c = Crown(it)
    bell = [[1, 0], [0.9, 0.04], [0.6, 0.2], [0.42, 0.42], [0.28, 0.68], [0.12, 0.93], [0, 1]]
    c.tier(0.16, 1.48, 0.6, "#235f38", bell)
    for i, (b, r) in enumerate(((0.16, 0.6), (0.34, 0.45), (0.54, 0.345), (0.75, 0.285), (0.97, 0.225), (1.2, 0.16))):
        spikes(it, b - 0.012, r * 1.13, 12, 0.78, 0.045, ["#1c4f2f", "#2c7043"][i % 2], 0.26 * (i % 2))
    c.tiers = [(b - 0.01, 0.24, r * 0.97, [[1, 0], [0.97, 0.15], [0.7, 1]]) for b, r in ((0.16, 0.6), (0.34, 0.45), (0.54, 0.345), (0.75, 0.285), (0.97, 0.225), (1.2, 0.16))]
    for i, (b, r) in enumerate(((0.16, 0.57), (0.34, 0.425), (0.54, 0.325), (0.75, 0.265), (0.97, 0.205), (1.2, 0.145))):
        m = (9, 8, 6, 5, 4, 3)[i]
        for k in range(m):
            a = TAU * k / m + 0.5 * i
            it.bulb(r * math.cos(a), r * math.sin(a), b + 0.045, 0.05, ["red", "green"][(k + i) % 2], 1.3)
    star_top(it, 1.6, 0.1, "red")
    done(it, ["red and green lights", "lit tree", "tartan", "traditional"])


def white_colour() -> None:
    it = FI("white_tree_colourful_180", "White Christmas tree with coloured ornaments, 1.8 m", (1.0, 1.0, 1.8))
    # a feathery white tree in open tiers on a white pole, hung with bright balls and drops
    foot(it, "tripod", 0.5, 1.6, 0.034, "#e4e8ec")
    c = Crown(it)
    n = 6
    for i in range(n):
        b = 0.28 + 0.222 * i
        r = 0.5 * (1 - i / (n + 0.6))
        spikes(it, b, r, 12, 0.7, 0.04, "#e3e9ee", 0.26 * (i % 2))
        c.tier(b + 0.02, 0.2, r * 0.82, "#f6f8fa", [[1, 0], [0.75, 0.25], [0.3, 0.75], [0.06, 1], [0, 1]])
        # ornaments hang under the tips
        m = (9, 8, 6, 5, 3, 2)[i]
        for k in range(m):
            a = TAU * k / m + 0.26 * (i % 2)
            q = r * 0.86
            col = BRIGHT[(k * 2 + i) % 6]
            if k % 3 == 2:
                it.lathe(q * math.cos(a), q * math.sin(a), 0.06, 0.06, b - 0.1, 0.11, col, [[0, 0], [0.6, 0.4], [1, 0.7], [0.5, 0.94], [0.2, 1]])
            else:
                it.sphere(q * math.cos(a), q * math.sin(a), 0.072, 0.072, b - 0.064, 0.072, col)
    for i, m in ((0, 4), (1, 3), (2, 2)):
        for k in range(m):
            a = TAU * k / m + 0.6 * i + 0.4
            q = 0.5 * (1 - i / (n + 0.6)) * 0.45
            it.bulb(q * math.cos(a), q * math.sin(a), 0.28 + 0.222 * i + 0.12, 0.04, "pink")
    it.lit_used = True
    it.poly(star_pts(0, 1.68, 0.1, 0.045), 0, 0.03, LIT["pink"][0], **bind("pink"))
    done(it, ["white tree", "colourful ornaments", "rainbow", "modern tree", "kids tree"], ["living", "kids", "hall", "dining"])


def dark_tree() -> None:
    it = FI("dark_tree_dramatic_210", "Dark Christmas tree with burgundy and copper, 2.1 m", (1.2, 1.2, 2.1))
    foot(it, "pot", 0.44, 0.7, 0.09, "#1b1512")
    c = Crown(it)
    n = 7
    for i in range(n):
        b = 0.42 + 0.2 * i
        r = 0.6 * (1 - i / (n + 0.3)) ** 1.1
        spikes(it, b, r, 10, 0.55, 0.036, ["#1a2a26", "#22352f"][i % 2], i * 0.33)
        c.tier(b + 0.018, 0.36, r * 0.74, ["#101b19", "#172522"][i % 2], SWEEP)
    c.balls(16, 0.5, 1.6, 0.1, ["#7a1030", "#b87a45", "#5b1230", "#d29a68"])
    c.bulbs(16, 0.5, 1.72, 0.028, ["orange"], 2.7)
    # long copper drops on the front of the lower tiers
    for i, a in ((0, 0.9), (0, 2.1), (1, 1.5), (0, 4.4), (1, 5.4), (1, 3.4)):
        r = 0.6 * (1 - i / (n + 0.3)) ** 1.1 * 0.62
        it.lathe(r * math.cos(a), r * math.sin(a), 0.05, 0.05, 0.42 + 0.2 * i - 0.14, 0.16, "#c98a55", [[0, 0], [0.5, 0.45], [1, 0.75], [0.4, 0.95], [0.15, 1]])
    it.poly(star_pts(0, 1.93, 0.17, 0.05, 12), 0, 0.018, "#c98a55")
    it.bulb(0, 0.012, 1.93, 0.05, "orange")
    done(it, ["black tree", "dark tree", "burgundy", "copper", "dramatic", "gothic"])


def outdoor_pine() -> None:
    it = FI("outdoor_pine_lit_400", "Outdoor pine with lights, 4 m", (2.5, 2.5, 4.0), "outdoor")
    it.lathe(0, 0, 0.22, 0.22, 0, 1.6, "#5a4230", [[1, 0], [0.8, 0.1], [0.6, 1], [0, 1]])
    c = Crown(it)
    # uneven whorls, as a grown pine has them
    for i, (b, h, r) in enumerate(((0.55, 0.9, 1.22), (1.02, 0.86, 1.06), (1.46, 0.82, 0.95), (1.9, 0.76, 0.74), (2.3, 0.7, 0.62), (2.7, 0.64, 0.42), (3.05, 0.72, 0.26))):
        spikes(it, b, r, 11, 0.7, 0.09, ["#24543a", "#2f6646"][i % 2], i * 0.37)
        c.tier(b + 0.05, h, r * 0.82, ["#1b4630", "#22543a"][i % 2], SWEEP)
    c.bulbs(40, 0.72, 3.5, 0.075, ["warm"])
    star_top(it, 3.68, 0.18, "warm", t=0.05)
    done(it, ["outdoor tree", "garden tree", "pine", "tall tree", "outdoor lights", "lit tree"], ["garden", "terrace", "porch"])


def ring_tree() -> None:
    it = FI("ring_light_tree_160", "Light tree of rings, 1.6 m", (0.8, 0.8, 1.6))
    # rings of light on a slim steel pole, each held by a cross bar
    it.lathe(0, 0, 0.36, 0.36, 0, 0.025, "#2b2f33", [[1, 0], [1, 0.7], [0.96, 1], [0, 1]])
    it.cyl(0, 0, 0.022, 0.022, 0.02, 1.42, "#2b2f33")
    n = 9
    for i in range(n):
        r = 0.39 - 0.041 * i
        y = 0.16 + 0.145 * i
        a = 38 * i
        it.box(0, 0, 2 * r - 0.02, 0.012, y + 0.002, 0.014, "#3a3f44", rot=a)
        for h in (0, 180):
            plate(it, arc_band(0, 0, r, r - 0.018, h, h + 180, 11), y - 0.006, 0.03, LIT["warm"][0], **bind("warm"))
    star_top(it, 1.42, 0.085, "warm")
    done(it, ["ring tree", "light tree", "modern tree", "metal tree", "scandi", "led tree"], ["living", "hall", "dining", "terrace", "porch"])


def branch_tree() -> None:
    it = FI("wall_branch_tree_lit", "Wall-hung branch tree with lights", (0.9, 0.06, 1.3))
    # driftwood sticks on two cords, the longest at the bottom
    widths = [0.2, 0.34, 0.48, 0.61, 0.74, 0.86]
    ys = [1.02 - 0.18 * i for i in range(6)]
    for k in (-1, 1):
        it.poly(bar(k * 0.005, 1.2, k * (widths[-1] / 2 - 0.05), ys[-1] + 0.01, 0.007), -0.02, 0.007, "#cdbb95")
    it.cyl(0, -0.016, 0.02, 0.02, 1.19, 0.02, BRASS, axis="z")
    for i, (w, y) in enumerate(zip(widths, ys)):
        it.cyl(0.012 * (-1) ** i, 0, w, 0.032, y - 0.016, 0.032, ["#a48a68", "#8f7553", "#b39a78"][i % 3], axis="x")
        m = 2 + i
        for j in range(m):
            it.bulb(-w / 2 + w * (j + 0.5) / m, 0.02, y + 0.004 * (-1) ** j, 0.024, "warm")
    for i, x, col in ((1, 0.02, RED), (2, -0.13, CREAM), (3, 0.2, RED), (3, -0.06, GOLD), (4, -0.27, GOLD), (4, 0.06, CREAM), (5, -0.14, RED), (5, 0.3, GOLD)):
        y = ys[i]
        it.box(x, 0.012, 0.003, 0.003, y - 0.06, 0.06, "#8a7a5c")
        it.sphere(x, 0.012, 0.05, 0.05, y - 0.108, 0.05, col)
    it.poly(star_pts(0, 1.12, 0.075, 0.032), 0.0, 0.016, LIT["warm"][0], **bind("warm"))
    it.finish(["christmas tree", "branch tree", "driftwood tree", "wall tree", "small space", "fairy lights"], ["living", "hall", "bedroom", "kids", "dining"], mount="wall", wall_y=0.75)
    add(it)


def feather_tree() -> None:
    it = FI("candle_tree_heritage_120", "Feather tree with clip candles, 1.2 m", (0.7, 0.7, 1.2))
    it.box(0, 0, 0.2, 0.2, 0, 0.12, "#f1ece0")
    it.box(0, 0, 0.206, 0.206, 0.045, 0.03, "#8f1420")
    it.lathe(0, 0, 0.03, 0.03, 0.1, 1.06, "#6b5138", [[1, 0], [0.7, 0.6], [0.35, 1], [0, 1]])
    for i, (y, r, m) in enumerate(((0.28, 0.33, 7), (0.48, 0.27, 6), (0.67, 0.2, 5), (0.85, 0.135, 4), (1.0, 0.075, 4))):
        ph = i * 0.5
        spikes(it, y, r, m, 0.17, 0.02, ["#3f6b4a", "#4d7a57"][i % 2], ph)
        for k in range(m):
            a = TAU * k / m + ph
            if i < 4:
                # a candle clipped on every other branch, a glass berry on the tips between
                q = r * 0.8
                x, z = q * math.cos(a), q * math.sin(a)
                if k % 2 == 0:
                    it.cyl(x, z, 0.034, 0.034, y + 0.018, 0.006, BRASS)
                    it.cyl(x, z, 0.013, 0.013, y + 0.022, 0.07, CREAM)
                    it.lit_part("sphere", "flame", x, z, 0.015, 0.015, y + 0.09, 0.028)
                else:
                    it.sphere(x, z, 0.034, 0.034, y - 0.028, 0.034, "#b3162a")
    it.poly(star_pts(0, 1.185, 0.05, 0.021), 0, 0.012, GOLD)
    done(it, ["feather tree", "candle clips", "candles", "vintage", "heritage", "small tree"])


for make in (flocked_full, flocked_slim, flocked_lit, blue_spruce, alpine, slat_tree, tinsel_silver, tinsel_gold, red_baubles, gold_baubles, multi_baubles,
             warm_lights, cool_lights, red_green_lights, white_colour, dark_tree, outdoor_pine, ring_tree, branch_tree, feather_tree):
    make()


# ----------------------------------------------------------------------------- stockings, each its own make

SOCK = [(-0.17, 0), (0.17, 0), (0.16, -0.3), (0.175, -0.5), (0.23, -0.6), (0.37, -0.66), (0.47, -0.74), (0.5, -0.84), (0.46, -0.94), (0.36, -0.99), (0.1, -1.0),
        (-0.07, -0.97), (-0.16, -0.88), (-0.195, -0.74), (-0.17, -0.5), (-0.16, -0.3)]
SOCK_D = 0.045


def sock(it: FI, cx: float, top: float, s: float, col: str, patch: str | None = None, cz: float = 0.0, flip: int = 1, d: float = SOCK_D) -> list[tuple[float, float]]:
    """The body of a stocking s tall, its toe to the right (flip -1: left), with heel and toe in another colour. Returns
    the outline in metres."""
    pts = [(cx + flip * x * s, top + y * s) for x, y in SOCK]
    it.poly(pts, cz, d, col)
    if patch:
        toe = [(0.37, -0.66), (0.47, -0.74), (0.5, -0.84), (0.46, -0.94), (0.36, -0.99), (0.31, -0.84)]
        heel = [(0.0, -0.985), (-0.07, -0.97), (-0.16, -0.88), (-0.195, -0.74), (-0.188, -0.68), (-0.03, -0.8)]
        for q in (toe, heel):
            it.poly(grow([(cx + flip * x * s, top + y * s) for x, y in q], 1.04), cz, d + 0.006, patch)
    return pts


def cuff(it: FI, cx: float, top: float, s: float, col: str, h: float = 0.17, cz: float = 0.0, d: float = SOCK_D) -> None:
    rbox(it, cx, cz, 0.42 * s, d + 0.018, top - h * s * 0.75, h * s, col, 0.3)


def loop(it: FI, cx: float, top: float, s: float, col: str, cz: float = 0.0) -> None:
    """The hanging loop at the back corner of the cuff and the brass hook in the wall that holds it."""
    x = cx - 0.12 * s
    it.poly(arc_band(x, top + 0.03, 0.02, 0.013, -50, 230, 8), cz, 0.012, col)
    it.cyl(x, cz, 0.012, SOCK_D, top + 0.036, 0.012, BRASS, axis="z")


def stocking_item(it: FI, tags: list[str], **kw) -> FI:
    it.finish(["stocking", "christmas stocking", "mantel", "fireplace", *tags], ["living", "dining", "hall", "bedroom", "kids"], **{"mount": "wall", "wall_y": 0.95, **kw})
    return add(it)


def stockings_more() -> None:
    top, s = 0.46, 0.44

    it = FI("stocking_green_velvet", "Green velvet stocking with gold trim", (0.3, 0.07, 0.52))
    sock(it, 0, top, s, "#17563a")
    cuff(it, 0, top, s, "#f1e4c4", 0.2)
    rbox(it, 0, 0, 0.425 * s, SOCK_D + 0.022, top - 0.165 * s, 0.018, GOLD, 0.4)
    # a gold cord with two tassels, and a gold piping round the foot
    for x, y in ((0.02, -0.34), (0.1, -0.42)):
        it.poly(bar(x * s - 0.01, top - 0.15 * s, x * s, top + y * s, 0.005), 0.028, 0.006, GOLD)
        it.lathe(x * s, 0.03, 0.026, 0.02, top + (y - 0.1) * s, 0.05, "#e2bf5a", [[1, 0], [0.8, 0.6], [0.5, 0.75], [0.7, 0.9], [0, 1]])
    it.poly(grow(clip([(x * s, top + y * s) for x, y in SOCK], 0, 0.28 * s, 0.31 * s), 1.05), 0, SOCK_D + 0.006, GOLD)
    loop(it, 0, top, s, GOLD)
    stocking_item(it, ["green stocking", "velvet", "gold tassel"])

    it = FI("stocking_cable_knit", "Cream cable-knit stocking", (0.3, 0.07, 0.52))
    sock(it, 0, top, s, "#e9dfc9", "#dccfb2")
    cuff(it, 0, top, s, "#f5eedd", 0.2)
    for k in range(6):
        it.box((-0.17 + 0.068 * k) * s, 0.033, 0.018 * s, 0.006, top - 0.135 * s, 0.17 * s, "#dccfb2")
    # two plaits of slanted stitches down the leg
    for x in (-0.085, 0.075):
        for k in range(7):
            y = top + (-0.235 - 0.062 * k) * s
            for q in (-1, 1):
                it.poly(bar((x + q * 0.034) * s, y + 0.016 * s, x * s, y - 0.02 * s, 0.036 * s), 0.0245, 0.012, "#fffaf0" if q > 0 else "#cbbb95")
    for x, y in ((-0.03, -0.46), (0.035, -0.5)):
        it.poly(bar(-0.1 * s, top - 0.05 * s, (x - 0.02) * s, top + (y + 0.02) * s + 0.02, 0.005), 0.036, 0.005, "#f5eedd")
        it.sphere((x - 0.02) * s, 0.04, 0.042, 0.034, top + y * s, 0.042, "#f7f1e3")
    loop(it, 0, top, s, "#f5eedd")
    stocking_item(it, ["cream stocking", "cable knit", "knitted", "pom pom"])

    it = FI("stocking_nordic", "Nordic-pattern stocking", (0.3, 0.07, 0.52))
    pts = sock(it, 0, top, s, "#24405e", "#b3162a")
    cuff(it, 0, top, s, CREAM)
    for y0, y1, col in ((-0.22, -0.17, "#b3162a"), (-0.58, -0.54, "#b3162a")):
        it.poly(grow(clip(pts, 1, top + y0 * s, top + y1 * s), 1.03), 0, SOCK_D + 0.006, col)
    # rows of peaks above and below a snowflake
    for y, up in ((-0.27, -1), (-0.53, 1)):
        w = 0.155 * s
        n = 5
        zig = [(-w, top + y * s)] + [(-w + 2 * w * (k + 0.5) / n + (0 if j == 0 else w / n), top + (y + (0.045 * up if j == 0 else 0)) * s) for k in range(n) for j in range(2)]
        zig += [(w, top + (y - 0.018 * up) * s), (-w, top + (y - 0.018 * up) * s)]
        it.poly(zig, 0.024, 0.006, CREAM)
    flake(it, 0, top - 0.4 * s, 0.025, 0.085 * s, 0.008, CREAM, t=0.16)
    for x in (0.14, 0.22, 0.3):
        it.poly(star_pts(x * s, top - 0.83 * s, 0.03 * s, 0.014 * s, 4, 90), 0.024, 0.006, CREAM)
    loop(it, 0, top, s, CREAM)
    stocking_item(it, ["nordic", "fair isle", "scandi", "knitted", "snowflake"])

    it = FI("stocking_striped", "Red-and-white striped stocking", (0.3, 0.07, 0.52))
    pts = sock(it, 0, top, s, "#f6f1e7", "#c1121f")
    cuff(it, 0, top, s, "#c1121f", 0.13)
    for k in range(4):
        y = -0.2 - 0.11 * k
        it.poly(grow(clip(pts, 1, top + (y - 0.06) * s, top + y * s), 1.025), 0, SOCK_D + 0.005, "#c1121f")
    for x0, x1 in ((0.035, 0.085), (0.16, 0.215), (0.28, 0.32)):
        foot_only = clip([(x * s, top + y * s) for x, y in SOCK], 1, top - s, top - 0.66 * s)
        it.poly(grow(clip(foot_only, 0, x0 * s, x1 * s), 1.02), 0, SOCK_D + 0.004, "#c1121f")
    loop(it, 0, top, s, "#f6f1e7")
    stocking_item(it, ["striped stocking", "candy stripe", "red and white"])

    it = FI("stocking_name", "Stocking with a blank name label", (0.3, 0.07, 0.52))
    sock(it, 0, top, s, RED, "#8f1120")
    cuff(it, 0, top, s, "#f7f2e8", 0.27)
    # the label to write a name on, in a stitched border
    it.box(0, 0.0325, 0.36 * s, 0.004, top - 0.165 * s, 0.17 * s, "#8f1120")
    it.box(0, 0.0345, 0.33 * s, 0.004, top - 0.15 * s, 0.14 * s, "#fffdf6")
    holly(it, 0.0, top - 0.42 * s, 0.0225, 0.12)
    loop(it, 0, top, s, "#f7f2e8")
    stocking_item(it, ["name stocking", "personalised", "name tag", "label", "holly"])

    it = FI("stocking_mini_mantel", "Mini stocking on a mantel stand", (0.16, 0.1, 0.27))
    it.box(0, 0, 0.14, 0.09, 0, 0.012, "#7a5a36")
    it.cyl(-0.055, 0, 0.008, 0.008, 0.012, 0.232, BRASS)
    it.poly(arc_band(-0.03, 0.244, 0.029, 0.021, 0, 180, 8), 0, 0.008, BRASS)
    it.box(-0.005, 0, 0.008, 0.008, 0.214, 0.032, BRASS)
    sock(it, 0.013, 0.222, 0.17, "#1f6b3c", "#b3162a", d=0.026)
    rbox(it, 0.013, 0, 0.076, 0.038, 0.2, 0.034, "#f7f2e8", 0.35)
    it.sphere(0.013, 0.022, 0.014, 0.01, 0.209, 0.014, "#d7263d")
    it.finish(["mini stocking", "stocking", "mantelpiece", "stocking holder"], ["living", "dining", "hall", "kids", "office"], mount="surface")
    add(it)

    it = FI("stockings_pair", "Matching pair of stockings", (0.7, 0.07, 0.6))
    it.cyl(0, 0, 0.66, 0.022, 0.545, 0.022, "#9a7a52", axis="x")
    for x in (-0.29, 0.29):
        it.box(x, -0.006, 0.02, 0.035, 0.535, 0.045, BRASS)
    for k in (-1, 1):
        cx = k * 0.155 - 0.03
        pts = sock(it, cx, 0.5, 0.42, "#b3162a" if k < 0 else "#f3ecdc", "#f3ecdc" if k < 0 else "#b3162a")
        cuff(it, cx, 0.5, 0.42, "#f7f2e8" if k < 0 else "#b3162a")
        it.poly(grow(clip(pts, 1, 0.5 - 0.5 * 0.42, 0.5 - 0.44 * 0.42), 1.03), 0, SOCK_D + 0.006, "#f3ecdc" if k < 0 else "#b3162a")
        # a heart on each
        it.poly([(cx + a * 0.1, 0.5 - 0.33 * 0.42 + b * 0.1) for a, b in ((0, -0.4), (0.4, 0.05), (0.42, 0.28), (0.25, 0.4), (0.08, 0.33), (0, 0.2), (-0.08, 0.33), (-0.25, 0.4), (-0.42, 0.28), (-0.4, 0.05))],
                0.0245, 0.008, "#f3ecdc" if k < 0 else "#b3162a")
        it.poly(bar(cx - 0.045, 0.5, cx - 0.045, 0.575, 0.012), 0.0145, 0.004, "#d8c9a5")
    stocking_item(it, ["pair of stockings", "his and hers", "couple"], wall_y=0.9)

    it = FI("stocking_elf_boot", "Elf-boot stocking with a bell", (0.34, 0.07, 0.5))
    boot = [(-0.17, 0), (0.17, 0), (0.15, -0.35), (0.18, -0.54), (0.32, -0.6), (0.48, -0.6), (0.6, -0.52), (0.62, -0.4), (0.54, -0.34), (0.5, -0.4), (0.44, -0.36), (0.5, -0.25),
            (0.64, -0.25), (0.74, -0.38), (0.74, -0.58), (0.62, -0.78), (0.42, -0.9), (0.05, -0.92), (-0.12, -0.88), (-0.2, -0.74)]
    it.poly([(x * s, top + y * s) for x, y in boot], 0, SOCK_D, "#2f8a46")
    it.sphere(0.5 * s, 0, 0.04, 0.04, top - 0.43 * s, 0.04, GOLD)
    # a jagged red collar and a band of patches round the sole
    w = 0.21 * s
    it.poly([(-w, top + 0.04 * s), (-w, top - 0.12 * s), (-w * 0.75, top - 0.24 * s), (-w * 0.5, top - 0.12 * s), (-w * 0.25, top - 0.24 * s), (0, top - 0.12 * s), (w * 0.25, top - 0.24 * s),
             (w * 0.5, top - 0.12 * s), (w * 0.75, top - 0.24 * s), (w, top - 0.12 * s), (w, top + 0.04 * s)], 0, SOCK_D + 0.012, "#c1121f")
    for k in range(4):
        it.sphere(w * (-0.75 + 0.5 * k), 0.03, 0.02, 0.014, top - 0.27 * s, 0.02, GOLD)
    it.poly(grow([(0.6 * s, top - 0.8 * s), (0.42 * s, top - 0.9 * s), (0.05 * s, top - 0.92 * s), (-0.12 * s, top - 0.88 * s), (-0.1 * s, top - 0.82 * s), (0.4 * s, top - 0.82 * s)], 1.02), 0, SOCK_D + 0.006, "#c1121f")
    loop(it, 0, top + 0.004, s, "#c1121f")
    stocking_item(it, ["elf boot", "elf", "curly toe", "bell"])

    it = FI("stocking_pet_paw", "Pet stocking with a paw print", (0.3, 0.07, 0.52))
    sock(it, 0, top, s, "#8a5f3c", "#6d472b")
    cuff(it, 0, top, s, "#f1e8d6")
    y = top - 0.5 * s
    it.sphere(0.0, 0.022, 0.2 * s, 0.018, y - 0.1 * s, 0.16 * s, "#f1e8d6")
    for x, q in ((-0.115, 0.06), (-0.045, 0.12), (0.045, 0.12), (0.115, 0.06)):
        it.sphere(x * s, 0.022, 0.075 * s, 0.016, y + q * s - 0.03 * s, 0.1 * s, "#f1e8d6")
    # a bone peeks out of the top
    it.poly(bar(0.04 * s, top - 0.02, 0.07 * s, top + 0.055, 0.018), 0, 0.016, "#f7efdc")
    for q in (-0.012, 0.012):
        it.sphere(0.07 * s + q, 0, 0.026, 0.022, top + 0.045 - q * 0.3, 0.026, "#f7efdc")
    loop(it, 0, top, s, "#f1e8d6")
    stocking_item(it, ["pet stocking", "dog", "cat", "paw print"])


stockings_more()


# ----------------------------------------------------------------------------- wreaths and garlands


def ring_pts(R: float, n: int, phase: float = 0.0):
    for i in range(n):
        a = TAU * i / n + phase
        yield i, a, R * math.cos(a), R * math.sin(a)


def wreath_item(it: FI, tags: list[str], **kw) -> FI:
    it.finish(["wreath", "door wreath", *tags], ["hall", "porch", "living"], mount="wall", wall_y=1.35, **kw)
    return add(it)


def twig_ring(it: FI, cy: float, R: float, t: float, col: str, z: float, d: float) -> None:
    """The bound twig ring a wreath is made on, as two half hoops."""
    for k in (0, 180):
        it.poly(arc_band(0, cy, R + t / 2, R - t / 2, k, k + 180, 11), z + d / 2, d, col)


def needle_ring(it: FI, cy: float, r_out: float, r_in: float, z: float, d: float, col: str, turn: float = 0.0) -> None:
    """A ragged ring of needle tips, as two half rings."""
    pts = star_pts(0, cy, r_out, r_out * 0.845, 12, 90 + turn)
    for half in (0, 1):
        outer = pts[0:13] if half == 0 else pts[12:] + pts[:1]
        q = math.radians(90 + turn + 180 * half)
        inner = [(r_in * math.cos(q + math.pi * (1 - j / 8)), cy + r_in * math.sin(q + math.pi * (1 - j / 8))) for j in range(9)]
        it.poly(outer + inner, z + d / 2, d, col)


def wreaths_more() -> None:
    it = FI("wreath_berry", "Red berry wreath", (0.48, 0.08, 0.48))
    twig_ring(it, 0.24, 0.175, 0.035, "#4a3222", 0, 0.03)
    for i, a, x, y in ring_pts(0.175, 34):
        q = 0.175 + (0.036, -0.034, 0.004)[i % 3]
        s = (0.056, 0.05, 0.062)[i % 3]
        it.sphere(q * math.cos(a), 0.036 + 0.008 * (i % 2), s, s, 0.24 + q * math.sin(a) - s / 2, s, ["#c1121f", "#9d0f1a", "#d7263d"][(i * 2) % 3])
    for i, a, x, y in ring_pts(0.205, 9, 0.2):
        u, v = math.cos(a + 0.9), math.sin(a + 0.9)
        it.poly([(x, 0.24 + y), (x + 0.03 * u - 0.012 * v, 0.24 + y + 0.03 * v + 0.012 * u), (x + 0.062 * u, 0.24 + y + 0.062 * v), (x + 0.03 * u + 0.012 * v, 0.24 + y + 0.03 * v - 0.012 * u)], 0.026, 0.01, "#2a6b3a")
    wreath_item(it, ["berry wreath", "red berries", "ilex"])

    it = FI("wreath_pinecone", "Pinecone wreath", (0.46, 0.09, 0.46))
    needle_ring(it, 0.23, 0.232, 0.1, 0, 0.02, "#33553a")
    needle_ring(it, 0.23, 0.22, 0.108, 0.012, 0.022, "#47704c", 14)
    for i, a, x, y in ring_pts(0.165, 13):
        # cones that face the front: a wide scale ring with a lighter heart
        s = 0.082 if i % 2 else 0.07
        it.lathe(x, 0.042, s, 0.052, 0.23 + y - s / 2, s, ["#6b4a2e", "#7d5a38"][i % 2], [[0.2, 0], [0.8, 0.2], [1, 0.5], [0.8, 0.8], [0.2, 1]])
        it.sphere(x, 0.06, s * 0.6, 0.034, 0.23 + y - s * 0.3, s * 0.6, ["#8d6a45", "#9a7650"][i % 2])
        it.sphere(x, 0.074, s * 0.28, 0.02, 0.23 + y - s * 0.14, s * 0.28, "#c7a87e")
    for i, a, x, y in ring_pts(0.215, 9, 0.35):
        it.sphere(x * 0.99, 0.04, 0.03, 0.026, 0.23 + y * 0.99 - 0.015, 0.03, ["#f3ecdc", "#a8b89a"][i % 2])
    wreath_item(it, ["pinecone wreath", "pine cones", "natural", "rustic"])

    it = FI("wreath_gold_bow", "Full pine wreath with a gold bow", (0.62, 0.12, 0.66))
    cy, R = 0.33, 0.22
    for k in range(3):
        # whorls of needle tips, one over the other, give it a ragged edge
        needle_ring(it, cy, 0.31 - 0.016 * k, 0.15, 0.001 + 0.016 * k, 0.026, ["#1a4d2b", "#256b3a", "#2f7a45"][k], 10 * k)
    for i, a, x, y in ring_pts(R, 14, 0.1):
        it.sphere(x, 0.05, 0.1, 0.06, cy + y - 0.045, 0.09, PINE[i % 3])
    for i, a, x, y in ring_pts(R + 0.02, 10, 0.4):
        if -0.35 < math.cos(a) < 0.35 and y < 0:
            continue
        it.sphere(x, 0.078, 0.046, 0.046, cy + y - 0.023, 0.046, ["#d4a72c", "#f0e2bb"][i % 2])
    flat_bow(it, 0, cy - R + 0.02, 0.07, 0.32, "#d4a72c")
    wreath_item(it, ["pine wreath", "gold bow", "large wreath", "gold baubles"])

    it = FI("wreath_eucalyptus", "Eucalyptus hoop wreath", (0.5, 0.06, 0.5))
    # a thin brass hoop, leaves on its lower left two thirds
    for k in (0, 180):
        it.poly(arc_band(0, 0.25, 0.215, 0.207, k, k + 180, 11), 0.012, 0.008, BRASS)
    for i in range(19):
        a = math.radians(95 + 12.4 * i)
        q = 0.211
        x, y = q * math.cos(a), 0.25 + q * math.sin(a)
        for k in (-1, 1):
            b = a + math.pi / 2 + k * 0.85
            L, w = (0.07 + 0.008 * (i % 3)) * (1 if 2 < i < 16 else 0.75), 0.02
            u, v = math.cos(b), math.sin(b)
            it.poly([(x, y), (x + L * 0.35 * u - w * v, y + L * 0.35 * v + w * u), (x + L * 0.75 * u - w * 0.8 * v, y + L * 0.75 * v + w * 0.8 * u), (x + L * u, y + L * v),
                     (x + L * 0.75 * u + w * 0.8 * v, y + L * 0.75 * v - w * 0.8 * u), (x + L * 0.35 * u + w * v, y + L * 0.35 * v - w * u)],
                    0.0175 + 0.006 * (i % 2) + 0.003 * k, 0.006, ["#8fae9d", "#7d9f8e", "#a3bfae"][(i + (k > 0)) % 3])
    for x, y in ((-0.2, 0.17), (-0.13, 0.085), (-0.03, 0.035), (0.075, 0.05)):
        it.sphere(x, 0.034, 0.026, 0.026, y, 0.026, "#f3ecdc")
    wreath_item(it, ["eucalyptus", "hoop wreath", "modern wreath", "greenery", "brass"])


wreaths_more()


def swag_garland(item_id: str, name: str, L: float, tags: list[str], cols: list[str], thick: float, trim, swags: int = 2, sag: float = 0.2, n: int = 11) -> None:
    """A wall garland in hanging curves, thickest in the middle of each, tied up with bows; `trim(it, x, y, k)` adds what
    sits on its front."""
    it = FI(item_id, name, (L, 0.12, 0.4))
    top = sag + 0.16
    seg = (L - 0.1) / swags
    k = 0
    for s in range(swags):
        x0 = -(L - 0.1) / 2 + s * seg
        for i in range(n):
            t = (i + 0.5) / n
            x = x0 + seg * t
            y = top - 0.06 - sag * (1 - (2 * t - 1) ** 2)
            q = thick * (0.78 + 0.32 * (1 - (2 * t - 1) ** 2))
            it.sphere(x, 0.03, seg / n * (1.9 if n > 10 else 2.3), 0.075, y - q / 2, q, cols[(i + s) % len(cols)])
            trim(it, x, y, k, q)
            k += 1
    for s in range(swags + 1):
        x = -(L - 0.1) / 2 + s * seg
        it.cyl(x, 0.024, 0.018, 0.048, top - 0.05, 0.018, BRASS, axis="z")
    for s in range(swags + 1):
        flat_bow(it, -(L - 0.1) / 2 + s * seg, top - 0.05, 0.045, 0.17, trim.bow)
    it.finish(["garland", *tags], ["living", "dining", "hall", "landing"], mount="wall", wall_y=1.05)
    add(it)


def pine_trim(it: FI, x: float, y: float, k: int, q: float) -> None:
    if k % 3 == 1:
        it.lathe(x, 0.066, 0.05, 0.046, y - 0.06, 0.07, "#7d5a38", [[0, 0], [0.7, 0.15], [1, 0.5], [0.8, 0.8], [0.3, 1]])


pine_trim.bow = RED


def frost_trim(it: FI, x: float, y: float, k: int, q: float) -> None:
    it.sphere(x + 0.015, 0.037, 0.13, 0.07, y + q * 0.12, q * 0.42, "#f2f6f9")
    if k % 4 == 1:
        it.sphere(x, 0.07, 0.042, 0.042, y - 0.04, 0.042, "#b9c7d3")


frost_trim.bow = "#c3ccd4"


def berry_trim(it: FI, x: float, y: float, k: int, q: float) -> None:
    for a, b in ((-0.03, 0.2), (0.028, -0.22))[: 2 if k % 3 == 0 else 1]:
        it.sphere(x + a, 0.064, 0.036, 0.03, y + b * q - 0.018, 0.036, ["#c1121f", "#d7263d"][k % 2])


berry_trim.bow = "#f3ecdc"

swag_garland("garland_pine_180", "Pine garland with cones, 1.8 m", 1.8, ["pine garland", "pine cones", "greenery", "mantel garland"], PINE, 0.12, pine_trim)
swag_garland("garland_frosted_180", "Frosted garland, 1.8 m", 1.8, ["frosted garland", "snowy", "silver", "greenery"], ["#7c9a8a", "#8ba798", "#6f8e7e"], 0.125, frost_trim, 2, 0.15, 9)
swag_garland("garland_berry_240", "Berry garland, 2.4 m", 2.4, ["berry garland", "red berries", "holly", "greenery"], ["#2f5a33", "#3a6a3c", "#4b5a2c"], 0.12, berry_trim, 2, 0.17, 9)


# ----------------------------------------------------------------------------- ornaments large enough to hang on their own

BALL = [(math.sin(math.pi * k / 10), 0.5 - 0.5 * math.cos(math.pi * k / 10)) for k in range(11)]


def belt(it: FI, cx: float, cz: float, y: float, s: float, lo: float, hi: float, col: str | None, name: str | None = None) -> None:
    """A painted belt round a ball s across that stands on y, from lo to hi of its height (lit when a light name is given)."""
    hs = [lo + (hi - lo) * k / 3 for k in range(4)]
    prof = [[round(math.sqrt(max(0.0, 1 - (2 * h - 1) ** 2)), 4), round((h - lo) / (hi - lo), 4)] for h in hs]
    if name:
        it.lit_part("lathe", name, cx, cz, s * 1.03, s * 1.03, y + lo * s, (hi - lo) * s, profile=prof)
    else:
        it.lathe(cx, cz, s * 1.03, s * 1.03, y + lo * s, (hi - lo) * s, col or "#ffffff", prof)


def ball(it: FI, cx: float, cz: float, y: float, s: float, col: str, bands: list[tuple[float, float, str]] | None = None, cap: str = BRASS) -> None:
    """A glass bauble s across, standing on y, with its cap on top and painted belts (from, to, colour)."""
    it.lathe(cx, cz, s, s, y, s, col, [[round(r, 4), round(h, 4)] for r, h in BALL])
    for lo, hi, c in bands or []:
        belt(it, cx, cz, y, s, lo, hi, c)
    it.cyl(cx, cz, s * 0.22, s * 0.22, y + s * 0.97, s * 0.11, cap)


def cord(it: FI, x: float, z: float, y: float, top: float, col: str, t: float = 0.006) -> None:
    """A cord from y up to a small rose on the ceiling at `top`."""
    it.cyl(x, z, 0.06, 0.06, top - 0.012, 0.012, BRASS)
    it.box(x, z, t, t, y, top - y - 0.01, col)


ORNAMENT_ROOMS = ["living", "hall", "dining", "kids", "conservatory"]


def robin(it: FI, cx: float, y: float, cz: float, s: float) -> None:
    """A plump robin s long, seen from its side with the head to the right, its feet at y."""
    for x in (-0.06, 0.06):
        it.box(cx + x * s, cz, 0.025 * s, 0.025 * s, y, 0.2 * s, "#4a3524")
        it.box(cx + (x + 0.03) * s, cz, 0.12 * s, 0.05 * s, y, 0.02 * s, "#4a3524")
    it.sphere(cx, cz, 0.6 * s, 0.46 * s, y + 0.13 * s, 0.5 * s, "#8a6a48")
    it.sphere(cx + 0.06 * s, cz, 0.46 * s, 0.4 * s, y + 0.115 * s, 0.3 * s, "#efe6d4")
    it.sphere(cx + 0.13 * s, cz, 0.4 * s, 0.4 * s, y + 0.26 * s, 0.42 * s, "#d9541e")
    it.sphere(cx + 0.13 * s, cz, 0.34 * s, 0.34 * s, y + 0.5 * s, 0.32 * s, "#7a5c3d")
    it.sphere(cx + 0.185 * s, cz, 0.27 * s, 0.31 * s, y + 0.49 * s, 0.24 * s, "#d9541e")
    it.poly([(cx + 0.28 * s, y + 0.66 * s), (cx + 0.42 * s, y + 0.62 * s), (cx + 0.28 * s, y + 0.58 * s)], cz, 0.07 * s, "#3a332b")
    for k in (-1, 1):
        it.sphere(cx + 0.2 * s, cz + k * 0.14 * s, 0.05 * s, 0.05 * s, y + 0.67 * s, 0.05 * s, "#17130f")
        # the wing lies along the flank
        it.poly([(cx + 0.06 * s, y + 0.5 * s), (cx + 0.04 * s, y + 0.28 * s), (cx - 0.16 * s, y + 0.22 * s), (cx - 0.4 * s, y + 0.3 * s), (cx - 0.18 * s, y + 0.5 * s)],
                cz + k * 0.215 * s, 0.04 * s, "#6a4d32")
    it.poly([(cx - 0.2 * s, y + 0.46 * s), (cx - 0.56 * s, y + 0.5 * s), (cx - 0.58 * s, y + 0.4 * s), (cx - 0.2 * s, y + 0.28 * s)], cz, 0.14 * s, "#6a4d32")


def ornaments() -> None:
    for key, nm, col, line, ribbon in (("red", "Red", "#c1121f", "#e8a0a0", "#f3ecdc"), ("gold", "Gold", "#d4a72c", "#f0dc9c", "#b3162a"),
                                       ("silver", "Silver", "#c3cad2", "#eef2f5", "#1d4e89"), ("blue", "Blue", "#1d4e89", "#9ec5e8", "#c3cad2")):
        # one shape in four colours: a large bauble on a ribbon, with a bow on its cap
        it = FI(f"bauble_hanging_{key}", f"Large hanging bauble, {nm.lower()}", (0.25, 0.25, 0.75))
        ball(it, 0, 0, 0, 0.25, col, [(0.45, 0.55, line)], BRASS)
        cord(it, 0, 0, 0.26, 0.75, ribbon, 0.01)
        flat_bow(it, 0, 0.305, -0.01, 0.16, ribbon)
        it.circle_symbol(0.5)
        it.finish(["bauble", "ornament", "hanging bauble", f"{key} bauble"], ORNAMENT_ROOMS, mount="ceiling", family="bauble_hanging", variant=nm)
        add(it)

    it = FI("bauble_hanging_striped", "Large hanging bauble, striped drop", (0.2, 0.2, 0.85))
    # an onion-shaped ornament in candy stripes, coming to a point
    prof = [[0, 0], [0.1, 0.12], [0.26, 0.26], [0.7, 0.42], [1, 0.6], [0.92, 0.78], [0.5, 0.93], [0.16, 1]]
    it.lathe(0, 0, 0.22, 0.22, 0, 0.34, "#f6f1e7", prof)
    for lo, hi in ((0.12, 0.2), (0.28, 0.36), (0.44, 0.52), (0.6, 0.68), (0.76, 0.84)):
        q = [[round(interp(prof, h), 4), round((h - lo) / (hi - lo), 4)] for h in (lo, (lo + hi) / 2, hi)]
        it.lathe(0, 0, 0.228, 0.228, lo * 0.34, (hi - lo) * 0.34, "#c1121f", q)
    it.cyl(0, 0, 0.05, 0.05, 0.335, 0.03, BRASS)
    cord(it, 0, 0, 0.36, 0.85, "#f3ecdc", 0.008)
    it.circle_symbol(0.5)
    it.finish(["bauble", "ornament", "striped bauble", "finial", "candy stripe"], ORNAMENT_ROOMS, mount="ceiling")
    add(it)

    it = FI("bauble_cluster_hanging", "Cluster of hanging baubles", (0.6, 0.5, 0.9))
    it.lathe(0, 0, 0.3, 0.3, 0.97, 0.03, "#8a6238", [[0.9, 0], [1, 0.4], [1, 1], [0, 1]])
    for x, z, y, s, col, band in ((-0.17, 0.02, 0.28, 0.2, "#c1121f", None), (0.14, 0.09, 0.14, 0.17, "#d4a72c", "#f0e2bb"), (0.02, -0.1, 0.5, 0.14, "#f3ecdc", "#c1121f"),
                                  (0.2, -0.08, 0.46, 0.12, "#1f6b3c", None), (-0.06, 0.12, 0.0, 0.15, "#1f6b3c", "#d4a72c"), (-0.09, -0.14, 0.12, 0.1, "#d4a72c", None),
                                  (0.04, 0.13, 0.4, 0.09, "#c1121f", None)):
        ball(it, x, z, y, s, col, [(0.4, 0.6, band)] if band else None)
        # each cord runs to the wooden ring
        q = min(1, 0.13 / math.hypot(x, z))
        rod(it, x, z, y + s * 1.05, x * q, z * q, 0.975, 0.005, "#d8c9a5")
    it.circle_symbol(0.5)
    it.finish(["bauble cluster", "baubles", "hanging ornaments", "ceiling decoration"], ORNAMENT_ROOMS, mount="ceiling")
    add(it)

    it = FI("bauble_bowl", "Bowl of baubles", (0.34, 0.34, 0.2))
    it.lathe(0, 0, 0.34, 0.34, 0, 0.11, "#c9d3da", [[0.35, 0], [0.4, 0.08], [0.75, 0.35], [1, 1], [0.95, 1], [0.7, 0.45], [0, 0.35]])
    cols = ["#c1121f", "#d4a72c", "#c3cad2", "#1f6b3c"]
    for i, _a, x, z in ring_pts(0.098, 6):
        s = 0.088 if i % 2 else 0.08
        it.sphere(x, z, s, s, 0.052, s, cols[i % 4])
        it.cyl(x, z, 0.02, 0.02, 0.05 + s * 0.97, 0.012, BRASS)
    it.sphere(0, 0, 0.1, 0.1, 0.095, 0.1, "#c1121f")
    it.cyl(0, 0, 0.022, 0.022, 0.192, 0.012, BRASS)
    for i, _a, x, z in ring_pts(0.075, 3, 0.5):
        it.sphere(x, z, 0.05, 0.05, 0.115, 0.05, cols[(i + 1) % 4])
    it.circle_symbol(0.5)
    it.finish(["bauble bowl", "baubles", "ornaments", "table decoration", "glass bowl"], ["living", "dining", "hall", "kitchen"], mount="surface")
    add(it)

    it = FI("garden_bauble_lit", "Giant light-up garden bauble, 60 cm", (0.6, 0.6, 0.7), "outdoor")
    it.lathe(0, 0, 0.34, 0.34, 0, 0.05, "#2b2f33", [[1, 0], [1, 0.5], [0.8, 1], [0, 1]])
    it.lit_part("lathe", "red", 0, 0, 0.6, 0.6, 0.02, 0.6, profile=[[round(r, 4), round(h, 4)] for r, h in BALL])
    belt(it, 0, 0, 0.02, 0.6, 0.28, 0.35, None, "warm")
    belt(it, 0, 0, 0.02, 0.6, 0.65, 0.72, None, "warm")
    for _i, _a, x, z in ring_pts(0.295, 9, 0.2):
        it.lit_part("sphere", "warm", x, z, 0.08, 0.08, 0.28, 0.08)
    it.cyl(0, 0, 0.15, 0.15, 0.605, 0.075, GOLD)
    for k in (-1, 1):
        it.box(k * 0.03, 0, 0.014, 0.014, 0.68, 0.042, GOLD)
    it.box(0, 0, 0.074, 0.014, 0.722, 0.014, GOLD)
    it.circle_symbol(0.5)
    it.finish(["giant bauble", "garden bauble", "outdoor lights", "light up bauble"], ["garden", "porch", "terrace"])
    add(it)

    it = FI("glass_icicles_window", "Glass icicles on a branch", (0.7, 0.05, 0.45))
    it.cyl(0, 0, 0.7, 0.026, 0.4, 0.026, "#7a6248", axis="x")
    it.poly(bar(0.12, 0.415, 0.3, 0.47, 0.012), 0, 0.012, "#7a6248")
    for x in (-0.26, 0.26):
        it.poly(bar(x, 0.42, 0, 0.56, 0.005), 0, 0.005, "#d8c9a5")
    it.cyl(0, 0, 0.018, 0.026, 0.552, 0.018, BRASS, axis="z")
    for i, (x, L) in enumerate(((-0.29, 0.2), (-0.2, 0.3), (-0.1, 0.17), (-0.01, 0.35), (0.09, 0.24), (0.18, 0.31), (0.28, 0.19))):
        it.box(x, 0, 0.003, 0.003, 0.36, 0.045, "#d8c9a5")
        it.lathe(x, 0, 0.034, 0.034, 0.365 - L, L, ["#cfe6f2", "#e4f1f8", "#b9d8ea"][i % 3], [[0, 0], [0.3, 0.2], [0.42, 0.45], [0.7, 0.6], [0.66, 0.75], [1, 0.9], [0.4, 1]])
    it.finish(["glass icicle", "icicle", "window decoration", "ornament"], ["living", "hall", "dining", "kitchen", "bedroom"], mount="wall", wall_y=1.3)
    add(it)

    it = FI("snowflakes_hanging", "Paper snowflakes hanging, set of 3", (0.7, 0.04, 0.9))
    for x, y, R, col in ((-0.2, 0.42, 0.17, "#f4f7fa"), (0.08, 0.16, 0.14, "#dbe8f2"), (0.25, 0.6, 0.11, "#f4f7fa")):
        flake(it, x, y, 0, R, 0.012, col, t=0.12)
        it.poly([(x + 0.26 * R * math.cos(TAU * k / 6), y + 0.26 * R * math.sin(TAU * k / 6)) for k in range(6)], 0, 0.016, col)
        cord(it, x, 0, y + R * 0.98, 0.95, "#c9d3da", 0.004)
    it.rect_symbol()
    it.finish(["snowflake", "paper snowflake", "ornament", "ceiling decoration"], [*ORNAMENT_ROOMS, "bedroom"], mount="ceiling")
    add(it)

    it = FI("bells_hanging", "Pair of brass bells with a bow", (0.3, 0.1, 0.4))
    bell = [[0.9, 0], [1, 0.06], [0.8, 0.22], [0.62, 0.55], [0.52, 0.8], [0.3, 0.96], [0.12, 1]]
    for k, (x, y) in enumerate(((-0.075, 0.05), (0.08, 0.0))):
        it.poly(bar(x, y + 0.16, 0.0, 0.31, 0.01), 0.03 + 0.01 * k, 0.005, RED)
        it.sphere(x, 0.06, 0.032, 0.032, y - 0.012, 0.032, "#8a6420")
        it.lathe(x, 0.06, 0.14, 0.12, y, 0.16, [GOLD, "#c2922a"][k], bell)
        it.lathe(x, 0.06, 0.135, 0.116, y + 0.02, 0.014, "#f0dc9c", [[0.86, 0], [1, 0.5], [0.8, 1]])
        it.cyl(x, 0.034 + 0.01 * k, 0.012, 0.05, y + 0.152, 0.012, GOLD, axis="z")
    it.box(0, 0.012, 0.02, 0.024, 0.28, 0.06, BRASS)
    holly(it, 0, 0.36, 0.03, 0.2)
    flat_bow(it, 0, 0.3, 0.034, 0.24, RED)
    it.finish(["bells", "jingle bells", "door bells", "brass bell", "bow"], ["hall", "porch", "living", "dining"], mount="wall", wall_y=1.4)
    add(it)

    it = FI("candy_canes_crossed", "Crossed candy canes with a bow", (0.42, 0.06, 0.55))
    for n, k in enumerate((1, -1)):
        z = 0.012 + 0.024 * n
        ang = math.radians(90 - 20 * k)
        u, v = math.cos(ang), math.sin(ang)
        x0, y0 = -k * 0.13, 0.0
        L, m = 0.38, 8
        for i in range(m):
            a0, a1 = L * i / m, L * (i + 1) / m
            it.poly(bar(x0 + u * a0, y0 + v * a0, x0 + u * a1, y0 + v * a1, 0.042), z, 0.024, ["#c1121f", "#fbf7ef"][i % 2])
        # the crook bends outwards from the end of the stick
        cx, cy = x0 + u * L + k * v * 0.062, y0 + v * L - k * u * 0.062
        base = math.degrees(math.atan2(y0 + v * L - cy, x0 + u * L - cx))
        for i in range(5):
            b0 = base - k * 40 * i
            it.poly(arc_band(cx, cy, 0.083, 0.041, b0, b0 - k * 40, 3), z, 0.024, ["#c1121f", "#fbf7ef"][i % 2])
    flat_bow(it, 0, 0.36, 0.046, 0.22, "#1f6b3c")
    it.finish(["candy cane", "ornament", "sweets", "door decoration"], ["hall", "kitchen", "kids", "living", "porch"], mount="wall", wall_y=1.3)
    add(it)

    it = FI("gingerbread_men_garland", "Gingerbread men on a string", (0.9, 0.04, 0.32))

    def line(x: float) -> float:
        return 0.2 + 0.5 * x * x

    pts = [(x, line(x)) for x in (-0.46, -0.33, -0.22, -0.11, 0, 0.11, 0.22, 0.33, 0.46)]
    it.poly([(x, y + 0.003) for x, y in pts] + [(x, y - 0.003) for x, y in reversed(pts)], 0.006, 0.006, "#d8c9a5")
    for x in (-0.46, 0.46):
        it.cyl(x, 0.008, 0.014, 0.016, line(x) - 0.007, 0.014, BRASS, axis="z")
    for i, x in enumerate((-0.33, -0.11, 0.11, 0.33)):
        c = line(x) - 0.035
        body = [(0.02, -0.04), (0.066, -0.028), (0.08, -0.05), (0.064, -0.072), (0.032, -0.072), (0.036, -0.11), (0.058, -0.15), (0.04, -0.17), (0.014, -0.16), (0, -0.125)]
        it.poly([(x + a, c + b) for a, b in body] + [(x - a, c + b) for a, b in reversed(body[:-1])], 0.016, 0.014, "#a9662f")
        it.cyl(x, 0.016, 0.084, 0.0165, c - 0.046, 0.084, "#b26c33", axis="z")
        it.box(x, 0.0255, 0.028, 0.005, c - 0.03, 0.006, "#fbf7ef")
        for q in (-0.014, 0.014):
            it.sphere(x + q, 0.0245, 0.01, 0.007, c + 0.003, 0.01, "#fbf7ef")
        for k in (0, 1):
            it.sphere(x, 0.0235, 0.013, 0.008, c - 0.085 - 0.026 * k, 0.013, ["#c1121f", "#1f8a4c"][(i + k) % 2])
        flat_bow(it, x, c - 0.05, 0.0235, 0.05, ["#c1121f", "#1f8a4c"][i % 2])
    it.finish(["gingerbread man", "gingerbread", "ornament", "bunting", "kitchen decoration"], ["kitchen", "kids", "dining", "living"], mount="wall", wall_y=1.5)
    add(it)

    it = FI("robin_hanging", "Robin in a twig ring", (0.32, 0.06, 0.5))
    twig_ring(it, 0.16, 0.14, 0.022, "#6b4a2e", 0.014, 0.022)
    twig_ring(it, 0.163, 0.146, 0.012, "#8a6a42", 0.026, 0.02)
    it.poly(bar(0, 0.3, 0, 0.47, 0.006), 0.02, 0.005, RED)
    it.cyl(0, 0.016, 0.016, 0.032, 0.462, 0.016, BRASS, axis="z")
    robin(it, -0.01, 0.03, 0.035, 0.2)
    holly(it, 0.085, 0.05, 0.05, 0.13)
    it.finish(["robin", "ornament", "bird", "twig ring", "window decoration"], ["living", "hall", "kitchen", "porch"], mount="wall", wall_y=1.3)
    add(it)

    it = FI("wooden_star_hanging", "Slatted wooden star, 60 cm", (0.6, 0.04, 0.62))
    # five laths cross into the five points, with a smaller star inside
    R = 0.31
    P = [(R * math.cos(math.radians(90 + 72 * k)), 0.31 + R * math.sin(math.radians(90 + 72 * k))) for k in range(5)]
    for k in range(5):
        a, b = P[k], P[(k + 2) % 5]
        it.poly(bar(*a, *b, 0.034), 0.006 + 0.0035 * k, 0.012, ["#b98d57", "#a87c49", "#c79d67", "#9c7342", "#d1a76e"][k])
    it.poly(star_pts(0, 0.31, 0.115, 0.05), 0.026, 0.02, "#8f1420")
    it.cyl(0, 0.038, 0.02, 0.012, 0.3, 0.02, GOLD, axis="z")
    it.finish(["wooden star", "star", "rustic", "ornament", "wall star"], ["living", "hall", "dining", "porch", "bedroom"], mount="wall", wall_y=1.3)
    add(it)


ornaments()


# ----------------------------------------------------------------------------- gifts and sacks

GIFT_ROOMS = ["living", "hall", "kids", "bedroom", "dining"]


def tall_bow(it: FI, cx: float, cz: float, y: float, s: float, col: str) -> None:
    """A full bow of six loops on top of a box."""
    for k in range(6):
        a = TAU * k / 6 + 0.2
        it.sphere(cx + s * 0.27 * math.cos(a), cz + s * 0.27 * math.sin(a), s * 0.5, s * 0.22, y - 0.002, s * 0.34, col, rot=math.degrees(a))
    it.sphere(cx, cz, s * 0.32, s * 0.32, y + s * 0.12, s * 0.3, shade(col, 0.85))


def wrapped(it: FI, cx: float, cz: float, y: float, w: float, d: float, h: float, col: str, rib: str, lid: str | None = None) -> None:
    it.box(cx, cz, w, d, y, h, col)
    e = 0.004
    it.box(cx, cz, w * 0.14, d + 2 * e, y, h + e, rib)
    it.box(cx, cz, w + 2 * e, d * 0.14, y, h + e * 1.5, rib)
    if lid:
        it.box(cx, cz, w + 0.016, d + 0.016, y + h * 0.78, h * 0.22 + 0.008, lid)
        it.box(cx, cz, w * 0.14, d + 0.024, y + h * 0.775, h * 0.225 + 0.013, rib)
        it.box(cx, cz, w + 0.024, d * 0.14, y + h * 0.775, h * 0.225 + 0.015, rib)


def gifts_more() -> None:
    it = FI("gift_box_red_large", "Large red gift box with lid and bow", (0.6, 0.6, 0.7))
    wrapped(it, 0, 0, 0, 0.58, 0.58, 0.5, "#b3121f", "#f3ecdc", "#c9202e")
    tall_bow(it, 0, 0, 0.515, 0.4, "#f3ecdc")
    it.rect_symbol()
    it.finish(["gift box", "present", "red gift box", "large present", "bow"], GIFT_ROOMS)
    add(it)

    it = FI("gift_box_gold_round", "Round gold gift box", (0.34, 0.34, 0.3))
    it.lathe(0, 0, 0.32, 0.32, 0, 0.19, "#c2922a", [[0.97, 0], [1, 0.04], [1, 1], [0, 1]])
    it.lathe(0, 0, 0.34, 0.34, 0.165, 0.06, "#e2bf5a", [[1, 0], [1, 0.92], [0.97, 1], [0, 1]])
    for k in (0, 1):
        it.box(0, 0, 0.35, 0.036, 0, 0.228 + 0.0015 * k, "#8f1420", rot=90 * k + 15)
    tall_bow(it, 0, 0, 0.228, 0.2, "#b3162a")
    it.circle_symbol(0.5)
    it.finish(["gift box", "hat box", "gold gift box", "present", "round box"], GIFT_ROOMS)
    add(it)

    it = FI("gift_box_striped", "Striped gift box", (0.42, 0.3, 0.35))
    w, d, h = 0.4, 0.28, 0.24
    it.box(0, 0, w, d, 0, h, "#f6f1e7")
    for k in range(5):
        if k != 2:
            it.box(-w / 2 + w * (k + 0.5) / 5, 0, w / 10, d + 0.004, 0, h + 0.002, "#1f6b3c")
    it.box(0, 0, 0.05, d + 0.012, 0, h + 0.005, "#c1121f")
    it.box(0, 0, w + 0.01, 0.044, 0, h + 0.007, "#c1121f")
    tall_bow(it, 0, 0, h + 0.005, 0.26, "#c1121f")
    it.poly([(0.06, h - 0.02), (0.13, h - 0.035), (0.11, h - 0.1), (0.04, h - 0.085)], d / 2 + 0.006, 0.006, "#e8d3a2")
    it.rect_symbol()
    it.finish(["gift box", "striped present", "candy stripe", "gift tag"], GIFT_ROOMS)
    add(it)

    it = FI("santa_sack", "Santa's gift sack", (0.6, 0.55, 0.85))
    it.lathe(0, 0, 0.58, 0.52, 0, 0.62, "#a8151f", [[0.72, 0], [0.96, 0.1], [1, 0.32], [0.86, 0.62], [0.56, 0.86], [0.6, 0.96], [0.72, 1], [0.6, 0.99], [0, 0.9]])
    it.lathe(0, 0, 0.36, 0.325, 0.515, 0.035, GOLD, [[0.9, 0], [1, 0.5], [0.9, 1]])
    it.lathe(0, 0, 0.44, 0.4, 0.585, 0.045, "#f4efe4", [[0.86, 0], [1, 0.5], [0.94, 1], [0.8, 1], [0.7, 0.5]])
    # toys and parcels that look out of it
    it.box(-0.08, -0.02, 0.15, 0.14, 0.5, 0.22, "#1f6b3c")
    it.box(-0.08, -0.02, 0.156, 0.03, 0.5, 0.223, "#f3ecdc")
    it.box(0.09, 0.05, 0.12, 0.1, 0.5, 0.17, "#1d4e89")
    it.box(0.09, 0.05, 0.026, 0.106, 0.5, 0.173, GOLD)
    x, z, s = 0.03, -0.09, 0.15
    it.sphere(x, z, s, s * 0.9, 0.55, s, "#8f6138")
    it.sphere(x, z, s, s * 0.9, 0.68, s * 0.95, "#a97445")
    for k in (-1, 1):
        it.sphere(x + k * 0.055, z, 0.055, 0.04, 0.79, 0.055, "#a97445")
        it.sphere(x + k * 0.028, z + 0.06, 0.018, 0.014, 0.765, 0.018, "#1f1a15")
    it.sphere(x, z + 0.06, 0.06, 0.05, 0.71, 0.05, "#d8b48a")
    it.poly(star_pts(0.0, 0.26, 0.11, 0.048), 0.252, 0.03, "#f4efe4")
    it.circle_symbol(0.5)
    it.finish(["santa sack", "gift sack", "sack", "presents", "toys", "teddy"], GIFT_ROOMS)
    add(it)

    it = FI("presents_stack", "Tower of presents", (0.46, 0.46, 0.95))
    y = 0.0
    for k, (w, d, h, col, rib) in enumerate(((0.44, 0.44, 0.28, "#1f6b3c", "#d4a72c"), (0.35, 0.35, 0.22, "#f3ecdc", "#c1121f"), (0.27, 0.27, 0.18, "#c1121f", "#f3ecdc"),
                                            (0.18, 0.18, 0.12, "#d4a72c", "#1f6b3c"))):
        wrapped(it, 0.008 * (-1) ** k, 0, y, w, d, h, col, rib)
        y += h + 0.006
    tall_bow(it, -0.008, 0, y - 0.002, 0.16, "#c1121f")
    it.rect_symbol()
    it.finish(["presents", "stack of presents", "gift tower", "gift boxes"], [*GIFT_ROOMS, "porch"])
    add(it)


gifts_more()


# ----------------------------------------------------------------------------- the table and the mantelpiece


def fir(it: FI, x: float, z: float, y: float, h: float, r: float, col: str, snow: bool = False) -> None:
    """A small model fir in three tiers, with a white tip when `snow`."""
    it.lathe(x, z, 2 * r, 2 * r, y, h, col, [[1, 0], [0.62, 0.36], [0.78, 0.37], [0.4, 0.68], [0.52, 0.69], [0, 1]])
    if snow:
        it.lathe(x, z, r * 1.1, r * 1.1, y + h * 0.7, h * 0.31, SNOW, [[1, 0], [0, 1]])


def nutcracker() -> None:
    it = FI("nutcracker", "Nutcracker, 40 cm", (0.14, 0.12, 0.42))
    it.box(0, 0, 0.13, 0.12, 0, 0.025, "#1f6b3c")
    for k in (-1, 1):
        it.box(k * 0.024, 0.006, 0.036, 0.056, 0.025, 0.02, "#1f1d1c")
        it.cyl(k * 0.024, 0, 0.034, 0.034, 0.045, 0.05, "#1f1d1c")
        it.cyl(k * 0.024, 0, 0.033, 0.033, 0.095, 0.05, "#f3ecdc")
        # arms with cuffs, hands and shoulder pieces
        it.cyl(k * 0.057, 0, 0.026, 0.026, 0.165, 0.092, "#b3162a")
        it.cyl(k * 0.057, 0, 0.028, 0.028, 0.168, 0.016, GOLD)
        it.sphere(k * 0.057, 0, 0.024, 0.024, 0.148, 0.024, "#e8bd96")
        it.lathe(k * 0.054, 0, 0.044, 0.044, 0.245, 0.018, GOLD, [[0.8, 0], [1, 0.3], [0.5, 1], [0, 1]])
    it.lathe(0, 0, 0.088, 0.07, 0.14, 0.115, "#b3162a", [[1, 0], [0.86, 0.3], [0.96, 0.8], [0.8, 1], [0, 1]])
    it.lathe(0, 0, 0.09, 0.072, 0.155, 0.014, "#f3ecdc", [[0.95, 0], [1, 0.5], [0.95, 1]])
    for y in (0.185, 0.205, 0.225):
        it.box(0, 0.0335, 0.042, 0.006, y, 0.005, GOLD)
    # the white hair behind the head, the jaw with its teeth, the beard and the moustache, the tall hat
    it.lathe(0, -0.008, 0.074, 0.066, 0.256, 0.064, "#f7f4ee", [[0.9, 0], [1, 0.5], [0.96, 1]])
    it.cyl(0, 0.003, 0.064, 0.064, 0.254, 0.07, "#e8bd96")
    it.box(0, 0.031, 0.026, 0.012, 0.262, 0.02, "#f7f4ee")
    it.poly([(-0.016, 0.262), (0.016, 0.262), (0.012, 0.215), (0, 0.2), (-0.012, 0.215)], 0.04, 0.01, "#f7f4ee")
    it.poly([(0, 0.288), (0.026, 0.283), (0.032, 0.291), (0.012, 0.297), (-0.012, 0.297), (-0.032, 0.291), (-0.026, 0.283)], 0.037, 0.01, "#2a2320")
    it.sphere(0, 0.037, 0.012, 0.016, 0.295, 0.014, "#d99c74")
    for k in (-1, 1):
        it.sphere(k * 0.013, 0.032, 0.01, 0.008, 0.305, 0.011, "#1d2b4a")
    it.cyl(0, 0, 0.076, 0.076, 0.32, 0.012, GOLD)
    it.lathe(0, 0, 0.076, 0.076, 0.332, 0.072, "#1f1d1c", [[0.9, 0], [1, 1], [0, 1]])
    it.box(0, 0.034, 0.02, 0.014, 0.345, 0.026, GOLD)
    it.lathe(0, 0.032, 0.016, 0.014, 0.37, 0.05, "#c1121f", [[0.4, 0], [1, 0.5], [0, 1]])
    it.finish(["nutcracker", "toy soldier", "mantel decoration", "figurine"], ["living", "dining", "hall", "kids"], mount="surface")
    add(it)


def snow_globe() -> None:
    it = FI("snow_globe", "Snow globe with a cabin", (0.14, 0.14, 0.17))
    it.lathe(0, 0, 0.13, 0.13, 0, 0.042, "#7a3b24", [[1, 0], [1, 0.22], [0.84, 0.36], [0.8, 0.8], [0.88, 1], [0, 1]])
    it.lathe(0, 0, 0.118, 0.118, 0.014, 0.01, GOLD, [[0.9, 0], [1, 0.5], [0.9, 1]])
    it.lathe(0, 0, 0.098, 0.098, 0.04, 0.026, SNOW, [[1, 0], [1, 0.3], [0.7, 0.8], [0.3, 1], [0, 1]])
    it.box(-0.012, 0.004, 0.034, 0.028, 0.058, 0.024, "#8a5a34")
    it.p("loft", -0.012, 0.004, 0.044, 0.036, 0.082, 0.02, SNOW, tx=-0.012, tz=0.004, tw=0.044, td=0.003)
    it.box(-0.012, 0.0185, 0.009, 0.002, 0.058, 0.016, "#4a2f1c")
    fir(it, 0.024, -0.004, 0.056, 0.058, 0.014, "#1f5a32", True)
    fir(it, -0.032, -0.016, 0.054, 0.046, 0.012, "#2a6b3a", True)
    # the glass is drawn by its outline (two upright hoops and one round its widest line), so the scene stays in sight
    for k in range(2):
        for h in (0, 180):
            it.poly(arc_band(0, 0.1, 0.062, 0.0597, -90 + h, 90 + h, 11), 0, 0.0024 + 0.0004 * k, "#bfe0ee", axis="xz"[1 - k])
    for h in (0, 180):
        plate(it, arc_band(0, 0, 0.0624, 0.06, h, h + 180, 11), 0.099, 0.0024, "#bfe0ee")
    for x, y, z in ((0.02, 0.135, 0.02), (-0.025, 0.125, 0.01), (0.0, 0.145, -0.02), (0.035, 0.105, 0.01), (-0.038, 0.098, 0.018), (0.008, 0.118, 0.03)):
        it.sphere(x, z, 0.005, 0.005, y, 0.005, "#ffffff")
    it.circle_symbol(0.5)
    it.finish(["snow globe", "snowglobe", "cabin", "mantel decoration"], ["living", "kids", "bedroom", "hall", "office"], mount="surface")
    add(it)


def ceramic_house() -> None:
    it = FI("ceramic_house_lit", "Ceramic town house tealight holder", (0.12, 0.1, 0.24))
    it.box(0, 0, 0.122, 0.104, 0, 0.008, "#d9d4c8")
    it.box(0, 0, 0.11, 0.09, 0.008, 0.142, "#f2efe8")
    # a stepped gable front and back, and the roof between them
    gable = [(-0.056, 0.14), (0.056, 0.14), (0.056, 0.17), (0.04, 0.17), (0.04, 0.192), (0.026, 0.192), (0.026, 0.212), (0.012, 0.212), (0.012, 0.23), (-0.012, 0.23), (-0.012, 0.212),
             (-0.026, 0.212), (-0.026, 0.192), (-0.04, 0.192), (-0.04, 0.17), (-0.056, 0.17)]
    for z in (-0.041, 0.041):
        it.poly(gable, z, 0.012, "#fbf9f4")
    it.poly([(-0.05, 0.148), (0.05, 0.148), (0, 0.205)], 0, 0.072, "#a9a497")
    it.box(0.026, -0.012, 0.018, 0.018, 0.165, 0.052, "#f2efe8")
    # the windows show the tealight that burns inside
    for x, y, w, h in ((-0.03, 0.095, 0.022, 0.034), (0, 0.095, 0.022, 0.034), (0.03, 0.095, 0.022, 0.034), (-0.034, 0.04, 0.022, 0.036), (0.034, 0.04, 0.022, 0.036), (0, 0.16, 0.018, 0.026)):
        it.lit_part("box", "flame", x, 0.0455 if y < 0.15 else 0.0475, w, 0.004, y, h)
    for x in (-0.0555, 0.0555):
        for y in (0.04, 0.095):
            it.lit_part("box", "flame", x, 0, 0.004, 0.026, y, 0.034)
    it.box(0, 0.046, 0.026, 0.006, 0.008, 0.05, "#8d867a")
    it.finish(["ceramic house", "village house", "tealight holder", "lit house", "candle house"], ["living", "dining", "hall", "kitchen", "bedroom"], mount="surface")
    add(it)


def train_set() -> None:
    it = FI("train_set", "Christmas train on an oval track", (1.2, 0.75, 0.16))

    # a track of two straights and two half circles
    def along(s: float, off: float = 0.0) -> tuple[float, float, float]:
        """The point at s (0 to 1) round the track, `off` outside its middle line, and its heading in degrees."""
        L, r = 0.5, 0.31
        total = 2 * L + TAU * r
        q = (s % 1) * total
        if q < L:
            return L / 2 - q, r + off, 0.0
        q -= L
        if q < math.pi * r:
            a = math.pi / 2 + q / r
            return -L / 2 + (r + off) * math.cos(a), (r + off) * math.sin(a), math.degrees(a) - 90
        q -= math.pi * r
        if q < L:
            return -L / 2 + q, -r - off, 180.0
        q -= L
        a = 1.5 * math.pi + q / r
        return L / 2 + (r + off) * math.cos(a), (r + off) * math.sin(a), math.degrees(a) - 90

    L, r = 0.5, 0.31
    for off in (-0.02, 0.02):
        for k in (-1, 1):
            it.box(0, k * (r + off), L, 0.005, 0.008, 0.008, "#9aa3a9")
            a0 = 90 if k < 0 else -90
            plate(it, arc_band(k * L / 2, 0, r + off + 0.0025, r + off - 0.0025, a0, a0 + 180, 11), 0.008, 0.008, "#9aa3a9")
    for k in range(22):
        x, z, h = along((k + 0.5) / 22)
        it.box(x, z, 0.02, 0.066, 0, 0.0082, "#7a5536", rot=h)
    # the engine and two wagons stand on the front straight
    z, y = r, 0.016
    it.box(0.16, z, 0.15, 0.05, y + 0.012, 0.012, "#26282b")
    it.cyl(0.185, z, 0.1, 0.048, y + 0.024, 0.048, "#b3162a", axis="x")
    it.box(0.112, z, 0.05, 0.054, y + 0.024, 0.066, "#1f6b3c")
    it.box(0.112, z, 0.062, 0.066, y + 0.09, 0.008, GOLD)
    it.lathe(0.212, z, 0.024, 0.024, y + 0.068, 0.036, "#26282b", [[0.6, 0], [0.6, 0.6], [1, 1], [0, 1]])
    it.sphere(0.18, z, 0.024, 0.024, y + 0.062, 0.022, GOLD)
    for x in (0.105, 0.16, 0.21):
        it.cyl(x, z, 0.028, 0.058, y, 0.028, "#3a3f44", axis="z")
    for x, col in ((0.015, "#1d4e89"), (-0.12, "#c1121f")):
        it.box(x, z, 0.11, 0.05, y + 0.012, 0.034, col)
        it.box(x + 0.068, z, 0.034, 0.008, y + 0.018, 0.006, "#26282b")
        for q in (-0.034, 0.034):
            it.cyl(x + q, z, 0.024, 0.056, y, 0.024, "#3a3f44", axis="z")
    it.box(-0.008, z, 0.036, 0.034, y + 0.04, 0.036, GOLD)
    it.box(0.036, z, 0.03, 0.038, y + 0.04, 0.028, "#f3ecdc")
    for i, q in enumerate((-0.032, 0.0, 0.032)):
        it.sphere(-0.12 + q, z, 0.036, 0.036, y + 0.034, 0.036, ["#1f6b3c", "#f3ecdc", GOLD][i])
    it.symbol = [{"shape": "rect", "x": 0, "z": 0, "w": 1, "d": 1, "fill": False}]
    it.finish(["train set", "toy train", "under the tree", "model railway"], ["living", "kids", "playroom", "hall"])
    add(it)


def table_runner() -> None:
    it = FI("christmas_table_runner", "Christmas table runner", (0.36, 1.6, 0.006))
    it.box(0, 0, 0.36, 1.6, 0, 0.003, "#a8151f")
    for k in (-1, 1):
        it.box(k * 0.158, 0, 0.014, 1.56, 0.001, 0.0035, GOLD)
        it.box(0, k * 0.7, 0.359, 0.05, 0.001, 0.0042, "#f3ecdc")
        for j in range(6):
            it.box(-0.15 + 0.06 * j, k * 0.812, 0.02, 0.026, 0, 0.003, GOLD)
        # a fir at each end, its tip to the middle
        pts = [(0, -0.13), (0.05, -0.06), (0.028, -0.06), (0.075, 0.01), (0.04, 0.01), (0.095, 0.08), (0.015, 0.08), (0.015, 0.11), (-0.015, 0.11), (-0.015, 0.08), (-0.095, 0.08),
               (-0.04, 0.01), (-0.075, 0.01), (-0.028, -0.06), (-0.05, -0.06)]
        plate(it, [(x, k * (0.52 + z)) for x, z in pts], 0.001, 0.0045, "#f3ecdc")
    for k in range(5):
        plate(it, [(x, -0.28 + 0.14 * k + z) for x, z in star_pts(0, 0, 0.046, 0.02, 8 if k % 2 == 0 else 5)], 0.001, 0.0045, "#f3ecdc" if k % 2 == 0 else GOLD)
    it.rect_symbol()
    it.finish(["table runner", "christmas table", "tablecloth", "table decoration"], ["dining", "living", "kitchen"], mount="surface")
    add(it)


def mantel_clock() -> None:
    it = FI("christmas_mantel_clock", "Christmas mantel clock", (0.3, 0.12, 0.28))
    wood = "#6b3a24"
    it.box(0, 0, 0.33, 0.115, 0, 0.012, SNOW)
    it.box(0, 0, 0.28, 0.1, 0.012, 0.018, shade(wood, 0.8))
    it.box(0, 0, 0.24, 0.08, 0.03, 0.12, wood)
    it.poly([(0.12 * math.cos(math.pi * k / 12), 0.148 + 0.11 * math.sin(math.pi * k / 12)) for k in range(13)], 0, 0.078, wood)
    it.cyl(0, 0.037, 0.16, 0.014, 0.075, 0.16, GOLD, axis="z")
    it.cyl(0, 0.04, 0.14, 0.014, 0.085, 0.14, "#faf5e8", axis="z")
    for k in range(12):
        a = TAU * k / 12
        q = 0.012 if k % 3 == 0 else 0.008
        it.box(0.058 * math.sin(a), 0.0475, q, 0.004, 0.155 + 0.058 * math.cos(a) - q / 2, q, "#2a2320" if k % 3 else "#b3162a")
    it.poly(bar(0, 0.155, -0.024, 0.181, 0.007), 0.049, 0.004, "#2a2320")
    it.poly(bar(0, 0.155, 0.02, 0.202, 0.004), 0.053, 0.004, "#2a2320")
    it.cyl(0, 0.053, 0.012, 0.008, 0.149, 0.012, GOLD, axis="z")
    # fir and berries over the arch, a small fir on each side
    for i in range(9):
        a = math.radians(15 + 150 * i / 8)
        x, y = 0.118 * math.cos(a), 0.148 + 0.112 * math.sin(a)
        it.sphere(x, 0.004, 0.056, 0.066, y - 0.014, 0.034, PINE[i % 3])
        if i % 2 == 0:
            it.sphere(x, 0.036, 0.018, 0.018, y, 0.018, "#d7263d")
    for k in (-1, 1):
        fir(it, k * 0.14, 0.025, 0.028, 0.095, 0.027, "#2a6b3a", True)
    it.finish(["mantel clock", "clock", "christmas clock", "mantelpiece"], ["living", "dining", "hall"], mount="surface")
    add(it)


nutcracker()
snow_globe()
ceramic_house()
train_set()
table_runner()
mantel_clock()


# ----------------------------------------------------------------------------- more lights


def wall_string(item_id: str, name: str, cols: list[str], variant: str, tags: list[str]) -> None:
    """More colours of the 3 m wall string (the same shape, so the same library card)."""
    it = FI(item_id, name, (3.0, 0.03, 0.3))
    for s in range(3):
        swag(it, -1.5 + s, -0.5 + s, 0.29, 0.22, 0.0, 8, cols)
    it.finish(["string lights", "fairy lights", "wall lights", *tags], ["living", "bedroom", "hall", "garden", "terrace"], mount="wall", wall_y=2.0,
              family="string_lights_wall", variant=variant)
    add(it)


def lights_more() -> None:
    wall_string("string_lights_wall_cool", "String lights for a wall, 3 m, cool white", ["cool"], "Cool white", ["cool white lights"])
    wall_string("string_lights_wall_red_green", "String lights for a wall, 3 m, red and green", ["red", "green"], "Red and green", ["red and green lights"])

    it = FI("micro_lights_copper_wall", "Copper-wire micro lights on a wall, 1.5 m", (1.5, 0.03, 0.5))
    # one thin wire laid to and fro in soft waves between small clips, with many tiny lights
    def wave(x: float) -> float:
        return 0.25 + 0.17 * math.sin(x * 6.6) + 0.045 * math.sin(x * 17 + 1)

    n = 30
    pts = [(-0.75 + 1.5 * k / n, wave(-0.75 + 1.5 * k / n)) for k in range(n + 1)]
    for k in range(0, n, 10):
        seg = pts[k:k + 11]
        it.poly([(x, y + 0.002) for x, y in seg] + [(x, y - 0.002) for x, y in reversed(seg)], 0, 0.004, "#b8703a")
    for k in range(1, n, 1):
        x, y = pts[k]
        it.bulb(x, 0.002, y, 0.016, "warm")
    for k in (0, 6, 13, 19, 25, 30):
        x, y = pts[k]
        it.cyl(x, -0.002, 0.014, 0.012, y - 0.007, 0.014, "#e7dccb", axis="z")
    it.finish(["micro lights", "copper wire lights", "fairy lights", "wire lights", "seed lights"], ["bedroom", "living", "kids", "hall", "office"], mount="wall", wall_y=1.6)
    add(it)

    it = FI("bottle_micro_lights", "Micro lights in bottles, set of 3", (0.36, 0.14, 0.34))
    # the glass stays open to the eye: foot, neck and a few staves of it, the lit wire winds inside
    it.box(0, 0, 0.36, 0.13, 0, 0.018, "#8a6238")
    for x, h, r in ((-0.115, 0.27, 0.036), (0, 0.32, 0.04), (0.115, 0.23, 0.036)):
        it.cyl(x, 0, 2 * r, 2 * r, 0.018, 0.008, "#a9cfc4")
        for k in range(4):
            a = TAU * k / 4 + math.pi / 4
            it.box(x + r * 0.95 * math.cos(a), r * 0.95 * math.sin(a), 0.0035, 0.0035, 0.02, h * 0.6, "#a9cfc4")
        it.lathe(x, 0, 2 * r, 2 * r, 0.018 + h * 0.6, h * 0.4, "#a9cfc4", [[1, 0], [0.8, 0.22], [0.42, 0.4], [0.38, 0.92], [0.46, 0.94], [0.46, 1], [0, 1]])
        it.cyl(x, 0, 0.026, 0.026, 0.018 + h, 0.016, "#b98d57")
        for k in range(8):
            a = 2.1 * k
            it.bulb(x + 0.0085 * math.cos(a), 0.0085 * math.sin(a), 0.036 + h * 0.56 * k / 8, 0.015, "warm")
        it.box(x, 0, 0.003, 0.003, 0.02, h * 0.6, "#b8703a")
    it.finish(["bottle lights", "micro lights", "copper wire lights", "fairy lights", "table lights"], ["living", "dining", "bedroom", "kitchen", "terrace"], mount="surface")
    add(it)

    it = FI("candle_clip_lights", "Candle clip lights on a fir branch", (0.9, 0.16, 0.22))
    # the lights that clip on a tree, here on a branch laid on the mantelpiece
    it.cyl(0, 0, 0.84, 0.024, 0.02, 0.024, "#5b3d22", axis="x")
    for i in range(15):
        x = -0.41 + 0.0586 * i
        k = 1 if i % 2 else -1
        it.sphere(x, 0.028 * k, 0.15, 0.07, 0.004 * (i % 3), 0.05, PINE[i % 3], rot=k * 35)
    for i, x in enumerate((-0.33, -0.165, 0, 0.165, 0.33)):
        it.box(x, 0, 0.018, 0.03, 0.03, 0.03, BRASS)
        it.lathe(x, 0, 0.044, 0.044, 0.056, 0.01, BRASS, [[0.5, 0], [1, 1], [0, 0.6]])
        it.cyl(x, 0, 0.017, 0.017, 0.062, 0.085, "#f7f2e6")
        it.bulb(x, 0, 0.162, 0.017, "warm", squash=1.9)
    it.finish(["candle clips", "tree candles", "led candles", "fir branch", "clip lights"], ["living", "dining", "hall"], mount="surface")
    add(it)

    it = FI("bulb_string_outdoor_500", "Outdoor string of large coloured bulbs, 5 m", (5.0, 0.07, 0.35), "outdoor")
    for s in range(3):
        x0, x1 = -2.5 + 5 / 3 * s, -2.5 + 5 / 3 * (s + 1)
        steps = 10
        xs = [x0 + (x1 - x0) * i / steps for i in range(steps + 1)]

        def y(x: float, a: float = x0, b: float = x1) -> float:
            t = (x - a) / (b - a)
            return 0.34 - 0.17 * (1 - (2 * t - 1) ** 2)

        it.poly([(x, y(x) + 0.005) for x in xs] + [(x, y(x) - 0.005) for x in reversed(xs)], 0, 0.01, "#1f3a28")
        for j in range(7):
            x = x0 + (x1 - x0) * (j + 0.5) / 7
            it.cyl(x, 0, 0.026, 0.026, y(x) - 0.034, 0.036, "#1f3a28")
            it.lit_part("lathe", ["red", "green", "yellow", "blue", "orange"][(j + 7 * s) % 5], x, 0, 0.05, 0.05, y(x) - 0.104, 0.074,
                        profile=[[0, 0], [0.45, 0.1], [0.85, 0.38], [1, 0.64], [0.6, 1], [0, 1]])
    for s in range(4):
        it.cyl(-2.49 + 4.98 / 3 * s, 0, 0.02, 0.03, 0.33, 0.02, "#8b9298", axis="z")
    it.finish(["outdoor lights", "bulb string", "christmas lights", "eaves lights", "colourful lights"], ["garden", "porch", "terrace", "balcony"], mount="wall", wall_y=2.05)
    add(it)

    it = FI("gift_boxes_lit", "Light-up gift boxes, set of 3", (0.9, 0.5, 0.65), "outdoor")
    # wire frames with a lit net cloth, the edges and the ribbon a little brighter than the sides
    for x, z, s, name, edge in ((-0.26, -0.04, 0.4, "warm", "red"), (0.17, -0.06, 0.32, "cool", "warm"), (0.0, 0.2, 0.22, "red", "warm")):
        it.lit_part("box", name, x, z, s * 0.97, s * 0.97, 0.01, s * 0.97)
        for a in (-1, 1):
            for b in (-1, 1):
                it.box(x + a * s / 2, z + b * s / 2, 0.012, 0.012, 0, s, "#e7ebee")
        it.lit_part("box", edge, x, z, s * 0.16, s + 0.004, 0.008, s * 0.988)
        it.lit_part("box", edge, x, z, s + 0.006, s * 0.16, 0.008, s * 0.998)
        for k in range(4):
            a = TAU * k / 4 + 0.5
            it.lit_part("sphere", edge, x + s * 0.15 * math.cos(a), z + s * 0.15 * math.sin(a), s * 0.3, s * 0.14, s * 0.97, s * 0.2, rot=math.degrees(a))
    it.rect_symbol()
    it.finish(["light up presents", "gift boxes", "outdoor lights", "garden lights", "lit parcels"], ["garden", "porch", "terrace", "hall"])
    add(it)

    it = FI("birch_twigs_lit_150", "Lit birch twigs, 1.5 m", (0.8, 0.8, 1.5))
    it.box(0, 0, 0.26, 0.26, 0, 0.03, "#e8ebed")
    it.lathe(0, 0, 0.06, 0.06, 0.03, 0.62, "#eef0ee", [[1, 0], [0.8, 1], [0, 1]])
    for y in (0.14, 0.27, 0.44, 0.55):
        it.lathe(0, 0, 0.058, 0.058, y, 0.014, "#4b4d4c", [[0.8, 0], [1, 0.5], [0.8, 1]])
    i = 0
    for y0, n, r, rise in ((0.4, 4, 0.26, 0.42), (0.56, 5, 0.36, 0.66), (0.62, 4, 0.17, 0.8)):
        for k in range(n):
            a = TAU * k / n + y0 * 7
            x1, z1, y1 = r * math.cos(a), r * math.sin(a), y0 + rise
            rod(it, 0, 0, y0, x1, z1, y1, 0.022, "#e9ebe8", 0.009)
            it.bulb(x1, z1, y1, 0.026, "warm")
            # a side shoot from the middle, bent the other way
            b = a + (0.75 if k % 2 else -0.75)
            x2, z2, y2 = x1 * 0.55 + 0.15 * math.cos(b), z1 * 0.55 + 0.15 * math.sin(b), y0 + rise * 0.55 + 0.17
            rod(it, x1 * 0.55, z1 * 0.55, y0 + rise * 0.55, x2, z2, y2, 0.012, "#dfe2de", 0.006)
            it.bulb(x2, z2, y2, 0.026, "warm")
            i += 1
    it.circle_symbol(0.5)
    it.finish(["birch tree", "twig lights", "light up tree", "birch", "led twigs"], ["living", "hall", "dining", "porch", "bedroom"])
    add(it)

    it = FI("paper_star_lamp", "Paper star lamp, hanging", (0.6, 0.2, 1.0))
    it.lit_used = True
    # a folded seven-pointed star: a thin outline with a thicker heart, the folds on its front
    pts = star_pts(0, 0.31, 0.3, 0.13, 7)
    it.poly(pts, 0, 0.04, LIT["warm"][0], **bind("warm"))
    it.poly(star_pts(0, 0.31, 0.215, 0.1, 7), 0, 0.085, LIT["warm"][0], **bind("warm"))
    it.poly(star_pts(0, 0.31, 0.13, 0.066, 7), 0, 0.12, LIT["warm"][0], **bind("warm"))
    for k in range(7):
        a = math.radians(90 + 360 * k / 7)
        for q in (-1, 1):
            it.poly(bar(0.14 * math.cos(a), 0.31 + 0.14 * math.sin(a), 0.27 * math.cos(a), 0.31 + 0.27 * math.sin(a), 0.008), q * 0.0215, 0.006 if k else 0.0065, "#c8782c")
    it.box(0, 0, 0.005, 0.005, 0.59, 0.4, "#f3ecdc")
    it.lathe(0, 0, 0.1, 0.1, 0.96, 0.04, "#f3ecdc", [[0.5, 0], [1, 0.8], [1, 1], [0, 1]])
    it.finish(["paper star", "star lamp", "advent star", "window star", "hanging star"], ["living", "hall", "dining", "kids", "bedroom"], mount="ceiling")
    add(it)


lights_more()


# ----------------------------------------------------------------------------- the porch and the garden

GARDEN = ["garden", "porch", "terrace"]


def outdoor_more() -> None:
    it = FI("log_reindeer", "Log reindeer with a scarf", (0.95, 0.4, 1.05), "outdoor")
    # sawn logs: a body, four legs, a neck and a head, twigs for antlers; it stands side on, looking right
    it.cyl(0, 0, 0.5, 0.24, 0.42, 0.24, "#8a6238", axis="x")
    for x in (-0.251, 0.251):
        it.cyl(x, 0, 0.006, 0.2, 0.44, 0.2, "#d9b27c", axis="x")
    for x in (-0.18, 0.18):
        for z in (-0.07, 0.07):
            rod(it, x * 1.12, z * 1.25, 0, x, z, 0.48, 0.05, "#7a5536")
    rod(it, 0.19, 0, 0.56, 0.29, 0, 0.84, 0.09, "#8a6238")
    it.cyl(0.35, 0, 0.27, 0.14, 0.76, 0.14, "#8a6238", axis="x")
    it.cyl(0.4865, 0, 0.006, 0.116, 0.772, 0.116, "#d9b27c", axis="x")
    it.sphere(0.51, 0, 0.075, 0.075, 0.8, 0.075, "#c1121f")
    for k in (-1, 1):
        it.sphere(0.42, k * 0.06, 0.026, 0.026, 0.86, 0.026, "#1f1a15")
        rod(it, 0.27, k * 0.04, 0.87, 0.2, k * 0.14, 1.12, 0.02, "#5b3d22", 0.012)
        rod(it, 0.24, k * 0.083, 0.975, 0.33, k * 0.12, 1.07, 0.014, "#5b3d22", 0.008)
        rod(it, 0.222, k * 0.11, 1.04, 0.15, k * 0.17, 1.1, 0.012, "#5b3d22", 0.008)
        it.poly([(0.25, 0.86), (0.2, 0.92), (0.185, 0.87), (0.23, 0.82)], k * 0.07, 0.02, "#7a5536")
    # the scarf: a collar round the neck and one end down the side
    it.box(0.236, 0, 0.135, 0.13, 0.655, 0.06, "#b3162a")
    it.poly([(0.2, 0.67), (0.27, 0.67), (0.25, 0.44), (0.18, 0.45)], 0.132, 0.02, "#b3162a")
    it.poly([(0.185, 0.5), (0.2575, 0.5), (0.2545, 0.47), (0.182, 0.47)], 0.132, 0.026, "#f3ecdc")
    it.sphere(-0.27, 0, 0.06, 0.06, 0.58, 0.09, "#7a5536")
    it.finish(["reindeer", "wooden reindeer", "log reindeer", "rudolph", "rustic"], [*GARDEN, "hall"])
    add(it)

    it = FI("wooden_sledge", "Wooden sledge with fir and presents", (0.42, 1.1, 0.5), "outdoor")
    side = [(-0.5, 0.02), (0.36, 0.0), (0.46, 0.04), (0.53, 0.13), (0.55, 0.25), (0.515, 0.25), (0.49, 0.15), (0.43, 0.075), (0.35, 0.04), (-0.5, 0.055)]
    for x in (-0.16, 0.16):
        it.poly(side, x, 0.026, "#9c6b3a", axis="x")
        for z in (-0.36, 0.0, 0.3):
            it.box(x, z, 0.022, 0.03, 0.04, 0.1, "#b98d57")
    for z in (-0.36, 0.0, 0.3):
        it.box(0, z, 0.36, 0.034, 0.13, 0.024, "#9c6b3a")
    for k in range(5):
        it.box(-0.144 + 0.072 * k, -0.03, 0.054, 0.86, 0.153, 0.016, ["#c79d67", "#b98d57"][k % 2])
    it.cyl(0, 0.532, 0.35, 0.022, 0.235, 0.022, "#9c6b3a", axis="x")
    # the load: fir branches at the back, two presents and a lantern-red bow
    for i, (x, z, w) in enumerate(((-0.07, -0.33, 0.3), (0.08, -0.28, 0.28), (0.0, -0.38, 0.32), (0.0, -0.24, 0.3))):
        it.sphere(x, z, w, 0.16, 0.16, 0.13, PINE[i % 3])
    for i, (x, z) in enumerate(((-0.1, -0.22), (0.11, -0.27), (0.02, -0.4), (0.0, -0.2))):
        it.sphere(x, z, 0.045, 0.045, 0.262 - 0.02 * (i == 3), 0.045, ["#c1121f", "#d4a72c"][i % 2])
    present(it, -0.03, 0.02, 0.169, 0.24, 0.2, 0.17, "#b3162a", "#f3ecdc")
    present(it, 0.03, 0.24, 0.169, 0.2, 0.15, 0.11, "#1f6b3c", "#d4a72c")
    it.finish(["sledge", "sled", "wooden sledge", "sleigh", "decorative sleigh", "presents"], [*GARDEN, "hall", "living"])
    add(it)

    it = FI("porch_lantern_festive", "Porch lantern with fir and candle", (0.34, 0.3, 0.62), "outdoor")
    black = "#26282b"
    it.box(0, 0, 0.24, 0.24, 0, 0.03, black)
    it.box(0, 0, 0.21, 0.21, 0.03, 0.012, "#3a3f44")
    for a in (-1, 1):
        for b in (-1, 1):
            it.box(a * 0.1, b * 0.1, 0.016, 0.016, 0.03, 0.33, black)
    it.box(0, 0, 0.24, 0.24, 0.36, 0.02, black)
    it.p("loft", 0, 0, 0.26, 0.26, 0.38, 0.09, black, tx=0, tz=0, tw=0.09, td=0.09)
    it.box(0, 0, 0.08, 0.08, 0.465, 0.03, "#3a3f44")
    it.poly(arc_band(0, 0.49, 0.06, 0.045, 0, 180, 10), 0, 0.012, black)
    it.cyl(0, 0, 0.09, 0.09, 0.042, 0.15, CREAM)
    it.cyl(0, 0, 0.005, 0.005, 0.19, 0.014, "#2b2b2b")
    it.lit_part("sphere", "flame", 0, 0, 0.03, 0.03, 0.198, 0.052)
    # fir and berries lie over the roof's front edge, under a red bow
    for i, (x, y) in enumerate(((-0.1, 0.355), (-0.05, 0.375), (0.0, 0.385), (0.05, 0.375), (0.1, 0.355))):
        it.sphere(x, 0.125, 0.1, 0.07, y, 0.055, PINE[i % 3])
    for x in (-0.085, 0.085):
        it.sphere(x, 0.155, 0.024, 0.024, 0.385, 0.024, "#d7263d")
    flat_bow(it, 0, 0.415, 0.15, 0.18, RED)
    it.rect_symbol()
    it.finish(["porch lantern", "lantern", "candle", "fir", "outdoor lantern"], [*GARDEN, "hall", "living"])
    add(it)

    it = FI("snowflake_stake_lit", "Light-up snowflake lawn stake", (0.5, 0.06, 1.0), "outdoor")
    it.box(0, 0, 0.016, 0.016, 0, 0.56, "#c9d0d6")
    it.lathe(0, 0, 0.12, 0.12, 0, 0.012, "#8b9298", [[1, 0], [1, 0.6], [0.3, 1], [0, 1]])
    it.lit_used = True
    flake(it, 0, 0.76, 0, 0.24, 0.022, LIT["cool"][0], t=0.1, **bind("cool"))
    it.poly([(0.068 * math.cos(TAU * k / 6), 0.76 + 0.068 * math.sin(TAU * k / 6)) for k in range(6)], 0, 0.032, LIT["blue"][0], **bind("blue"))
    for k in range(6):
        a = math.radians(90 + 60 * k)
        it.bulb(0.24 * math.cos(a), 0, 0.76 + 0.24 * math.sin(a), 0.036, "blue")
    it.finish(["snowflake", "lawn stake", "garden stake", "path light", "outdoor lights"], GARDEN)
    add(it)

    it = FI("winter_doormat", "Winter doormat", (0.75, 0.45, 0.02), "outdoor")
    it.box(0, 0, 0.75, 0.45, 0, 0.013, "#a98457")
    for k in (-1, 1):
        it.box(0, k * 0.2, 0.71, 0.012, 0.005, 0.0105, "#8f1420")
        it.box(k * 0.349, 0, 0.012, 0.388, 0.005, 0.0102, "#8f1420")
    words(it, "HO HO HO", 0, 0.013, 0.11, 0.11, 0.0028, "#8f1420", "#a98457", lying=True)
    for x in (-0.2, 0, 0.2):
        # a row of small firs above the words
        plate(it, [(x + a, -0.05 - b) for a, b in ((-0.045, 0), (-0.02, 0.04), (-0.034, 0.04), (0, 0.1), (0.034, 0.04), (0.02, 0.04), (0.045, 0))], 0.013, 0.0028, "#1f5a32")
    for x in (-0.1, 0.1):
        plate(it, [(x + a, -0.095 + b) for a, b in star_pts(0, 0, 0.026, 0.011, 6)], 0.013, 0.0028, "#f3ecdc")
    it.rect_symbol()
    it.finish(["doormat", "door mat", "ho ho ho", "entrance mat", "coir mat"], ["porch", "hall", "garden"])
    add(it)

    it = FI("letterbox_christmas", "Letterbox with a Christmas garland", (0.5, 0.5, 1.3), "outdoor")
    it.box(0, -0.03, 0.09, 0.09, 0, 0.98, "#6b4a2e")
    it.box(0, 0.03, 0.08, 0.36, 0.94, 0.04, "#5b3d22")
    body = "#2d3f52"
    it.box(0, 0.03, 0.22, 0.44, 0.98, 0.13, body)
    it.cyl(0, 0.03, 0.22, 0.44, 1.0, 0.22, body, axis="z")
    it.box(0, 0.2515, 0.14, 0.006, 1.02, 0.012, "#c9d0d6")
    it.box(0, 0.254, 0.03, 0.012, 1.13, 0.02, "#c9d0d6")
    it.poly([(0.0, 1.06), (0.05, 1.06), (0.05, 1.24), (-0.05, 1.24), (-0.05, 1.18), (0.0, 1.18)], 0.117, 0.01, "#c1121f", axis="x")
    # snow on the round top, letters in front, the garland winds down the post
    it.poly(arc_band(0, 1.11, 0.122, 0.104, 32, 148, 10), 0.03, 0.43, SNOW)
    for k in range(13):
        a = 1.15 * k
        it.sphere(0.062 * math.cos(a), -0.03 + 0.062 * math.sin(a), 0.1, 0.1, 0.14 + 0.057 * k, 0.085, PINE[k % 3])
        if k % 2 == 0:
            it.sphere(0.112 * math.cos(a), -0.03 + 0.112 * math.sin(a), 0.032, 0.032, 0.165 + 0.057 * k, 0.032, ["#c1121f", "#d4a72c"][(k // 2) % 2])
    flat_bow(it, 0, 0.93, 0.05, 0.24, RED)
    it.lathe(0, -0.03, 0.4, 0.4, 0, 0.07, SNOW, [[1, 0], [0.7, 0.6], [0.35, 1], [0, 1]])
    it.finish(["letterbox", "mailbox", "post box", "garland", "letters"], GARDEN)
    add(it)

    it = FI("santa_post_box", "Letters to Santa post box", (0.42, 0.42, 1.25), "outdoor")
    red = "#b3121f"
    it.lathe(0, 0, 0.4, 0.4, 0, 0.1, "#26282b", [[1, 0], [1, 0.8], [0.92, 1], [0, 1]])
    it.cyl(0, 0, 0.35, 0.35, 0.1, 0.88, red)
    it.lathe(0, 0, 0.4, 0.4, 0.96, 0.18, "#c9202e", [[0.88, 0], [1, 0.1], [1, 0.3], [0.8, 0.55], [0.35, 0.8], [0, 0.86]])
    it.lathe(0, 0, 0.36, 0.36, 1.03, 0.14, SNOW, [[0.98, 0], [1, 0.18], [0.84, 0.5], [0.4, 0.86], [0, 1]])
    it.box(0, 0.168, 0.2, 0.03, 0.84, 0.075, red)
    it.box(0, 0.1835, 0.16, 0.004, 0.86, 0.026, "#1a1a1c")
    it.poly([(-0.06, 0.865), (0.05, 0.875), (0.045, 0.93), (-0.065, 0.92)], 0.187, 0.004, "#fbf7ef")
    it.box(0, 0.174, 0.23, 0.012, 0.52, 0.2, "#f7f2e6")
    words(it, "SANTA", 0, 0.585, 0.062, 0.18, 0.004, "#1f6b3c", "#f7f2e6", 0.12)
    it.box(0, 0.181, 0.19, 0.003, 0.69, 0.008, red)
    it.box(0, 0.181, 0.19, 0.003, 0.545, 0.008, red)
    it.lathe(0, 0, 0.385, 0.385, 0.42, 0.028, GOLD, [[0.9, 0], [1, 0.5], [0.9, 1]])
    holly(it, 0, 0.79, 0.174, 0.22)
    it.circle_symbol(0.5)
    it.finish(["post box", "letters to santa", "pillar box", "letterbox", "kids"], [*GARDEN, "hall", "kids"])
    add(it)

    it = FI("porch_sign_joy", "Tall porch sign, Joy", (0.34, 0.16, 1.3), "outdoor")
    # a plank leaning back on its own foot; the wreath stands for the letter O
    for k in (-1, 0, 1):
        it.box(k * 0.1, 0.0, 0.098, 0.024, 0, 1.2 + 0.012 * (k == 0), ["#f1ebdd", "#e6dfcf", "#f1ebdd"][k + 1])
    for y in (0.1, 1.08):
        it.box(0, -0.02, 0.28, 0.018, y, 0.05, "#a87c49")
    it.box(0, -0.06, 0.04, 0.1, 0, 0.03, "#a87c49")
    for k in (0, 1):
        outline, _ = FONT["JY"[k]]
        y = 0.86 if k == 0 else 0.16
        it.poly([(-0.084 + a * 0.28, y + b * 0.28) for a, b in outline], 0.02, 0.018, "#b3162a")
    twig_ring(it, 0.65, 0.085, 0.03, "#4a3222", 0.0115, 0.016)
    for i, a, x, y in ring_pts(0.085, 12):
        it.sphere(x, 0.034, 0.066, 0.04, 0.65 + y - 0.03, 0.06, PINE[i % 3])
    for i, a, x, y in ring_pts(0.09, 5, 0.5):
        it.sphere(x, 0.054, 0.022, 0.022, 0.65 + y - 0.011, 0.022, "#d7263d")
    flat_bow(it, 0, 0.57, 0.05, 0.13, RED)
    it.finish(["porch sign", "welcome sign", "joy sign", "wooden sign", "leaning sign"], ["porch", "hall", "garden", "terrace"])
    add(it)


outdoor_more()


# ----------------------------------------------------------------------------- figures

SKIN = "#eec19a"


def face(it: FI, cx: float, y: float, z: float, s: float, nose: str = "#d98f6a") -> None:
    """Two eyes and a nose on the front of a head s across whose middle is at y and whose front is at z."""
    for k in (-1, 1):
        it.sphere(cx + k * 0.17 * s, z - 0.05 * s, 0.1 * s, 0.1 * s, y + 0.03 * s, 0.12 * s, "#1f1a15")
    it.sphere(cx, z, 0.17 * s, 0.18 * s, y - 0.12 * s, 0.16 * s, nose)


def limb(it: FI, x0: float, z0: float, y0: float, x1: float, z1: float, y1: float, t: float, col: str, t1: float | None = None) -> None:
    """A sleeve or a leg between two points, whichever is lower."""
    if y0 > y1:
        x0, z0, y0, x1, z1, y1 = x1, z1, y1, x0, z0, y0
        t, t1 = (t1 or t), t
    rod(it, x0, z0, y0, x1, z1, y1, t, col, t1)


def figures() -> None:
    it = FI("santa_figure_120", "Santa Claus figure, 1.2 m", (0.65, 0.5, 1.2))
    red, white = "#b3121f", "#f7f4ee"
    it.lathe(0, 0, 0.5, 0.46, 0, 0.03, SNOW, [[1, 0], [0.94, 1], [0, 1]])
    for k in (-1, 1):
        rbox(it, k * 0.085, 0.035, 0.13, 0.23, 0.028, 0.13, "#1f1d1c", 0.35)
        it.cyl(k * 0.085, 0, 0.13, 0.13, 0.1, 0.17, "#1f1d1c")
        it.cyl(k * 0.085, 0, 0.142, 0.142, 0.235, 0.045, white)
    # the long coat: fur hem, belt with a buckle, fur down the front
    it.lathe(0, 0, 0.46, 0.4, 0.255, 0.56, red, [[0.86, 0], [1, 0.12], [0.95, 0.4], [0.78, 0.75], [0.5, 0.97], [0, 1]])
    it.lathe(0, 0, 0.46, 0.4, 0.25, 0.06, white, [[0.86, 0], [1.0, 0.4], [0.98, 1], [0.85, 1]])
    it.lathe(0, 0, 0.452, 0.396, 0.45, 0.055, "#1f1d1c", [[0.98, 0], [0.97, 1]])
    it.box(0, 0.196, 0.085, 0.014, 0.442, 0.07, GOLD)
    it.box(0, 0.203, 0.05, 0.006, 0.458, 0.038, "#1f1d1c")
    it.p("loft", 0, 0.192, 0.05, 0.02, 0.51, 0.22, white, tx=0, tz=0.13, tw=0.05, td=0.02)
    # one arm waves, the other hangs at the side
    limb(it, -0.16, 0, 0.71, -0.29, 0.06, 0.5, 0.12, red, 0.1)
    it.sphere(-0.295, 0.065, 0.115, 0.115, 0.45, 0.06, white)
    it.sphere(-0.297, 0.07, 0.09, 0.09, 0.395, 0.08, "#1f6b3c")
    limb(it, 0.16, 0, 0.66, 0.3, 0.05, 0.83, 0.12, red, 0.1)
    it.sphere(0.303, 0.05, 0.115, 0.115, 0.81, 0.06, white)
    it.sphere(0.308, 0.05, 0.09, 0.09, 0.855, 0.1, "#1f6b3c")
    # head, beard, moustache, hat
    it.sphere(0, 0.01, 0.21, 0.2, 0.79, 0.22, SKIN)
    it.lathe(0, 0.035, 0.24, 0.2, 0.67, 0.24, white, [[0, 0], [0.45, 0.2], [0.85, 0.55], [1, 0.8], [0.9, 1], [0, 1]])
    it.sphere(0, 0.055, 0.17, 0.15, 0.865, 0.1, SKIN)
    for k in (-1, 1):
        it.sphere(k * 0.042, 0.135, 0.095, 0.04, 0.85, 0.036, white, rot=-k * 18)
    face(it, 0, 0.925, 0.128, 0.19)
    it.lathe(0, 0.005, 0.245, 0.235, 0.965, 0.055, white, [[0.85, 0], [1, 0.3], [1, 0.7], [0.85, 1]])
    it.lathe(0, 0.005, 0.21, 0.2, 0.975, 0.14, red, [[1, 0], [0.92, 0.4], [0.62, 0.85], [0.3, 1], [0, 1]])
    limb(it, 0.02, 0.005, 1.09, 0.12, 0.01, 1.04, 0.1, red, 0.045)
    it.sphere(0.135, 0.01, 0.075, 0.075, 0.99, 0.075, white)
    it.circle_symbol(0.5)
    it.finish(["santa", "father christmas", "santa claus", "figure", "statue"], ["hall", "living", "porch", "kids", "garden"])
    add(it)

    it = FI("elf_figure_60", "Christmas elf figure, 60 cm", (0.3, 0.26, 0.62))
    green = "#2f8a46"
    # it sits on a present, its striped legs over the edge
    wrapped(it, 0, -0.02, 0, 0.22, 0.18, 0.17, "#b3162a", "#f3ecdc")
    for k in (-1, 1):
        for j in range(3):
            it.cyl(k * 0.045, 0.092, 0.036, 0.036, 0.055 + 0.04 * j, 0.0405, ["#f3ecdc", "#c1121f", "#f3ecdc"][j])
        it.cyl(k * 0.045, 0.045, 0.036, 0.11, 0.165, 0.036, "#c1121f", axis="z")
        it.poly([(0.065, 0.05), (0.065, 0.012), (0.15, 0.012), (0.185, 0.035), (0.19, 0.075), (0.172, 0.075), (0.165, 0.05), (0.13, 0.062)], k * 0.045, 0.046, green, axis="x")
        it.sphere(k * 0.045, 0.181, 0.022, 0.022, 0.07, 0.022, GOLD)
    it.lathe(0, 0, 0.15, 0.13, 0.172, 0.17, green, [[0.95, 0], [1, 0.15], [0.8, 0.7], [0.55, 1], [0, 1]])
    it.lathe(0, 0, 0.146, 0.128, 0.215, 0.022, "#1f1d1c", [[0.98, 0], [0.96, 1]])
    it.box(0, 0.065, 0.028, 0.008, 0.212, 0.028, GOLD)
    it.lathe(0, 0, 0.15, 0.13, 0.325, 0.022, "#c1121f", [[1, 0], [0.5, 1], [0, 1]])
    for k in (-1, 1):
        limb(it, k * 0.05, 0.0, 0.315, k * 0.1, 0.045, 0.225, 0.042, green, 0.036)
        it.sphere(k * 0.1, 0.05, 0.038, 0.038, 0.195, 0.038, SKIN)
    it.sphere(0, 0.005, 0.135, 0.125, 0.338, 0.13, SKIN)
    for k in (-1, 1):
        it.poly([(k * 0.055, 0.385), (k * 0.11, 0.425), (k * 0.1, 0.39), (k * 0.06, 0.365)], 0.0, 0.016, SKIN)
        it.sphere(k * 0.035, 0.055, 0.026, 0.016, 0.372, 0.02, "#e59a86")
    face(it, 0, 0.405, 0.066, 0.13)
    it.lathe(0, 0, 0.15, 0.14, 0.435, 0.028, "#c1121f", [[0.9, 0], [1, 0.5], [0.9, 1]])
    it.lathe(0, 0, 0.13, 0.12, 0.445, 0.15, green, [[1, 0], [0.75, 0.4], [0.35, 0.85], [0, 1]])
    it.sphere(0, 0, 0.035, 0.035, 0.582, 0.035, GOLD)
    it.finish(["elf", "christmas elf", "figure", "shelf elf"], ["living", "kids", "hall", "bedroom", "porch"])
    add(it)

    it = FI("angel_figure_lit", "Angel figure with a lit halo", (0.26, 0.16, 0.4))
    gown = "#f4f0e6"
    it.lathe(0, 0, 0.17, 0.15, 0, 0.25, gown, [[0.94, 0], [1, 0.03], [0.82, 0.3], [0.56, 0.65], [0.44, 0.88], [0.3, 1], [0, 1]])
    it.lathe(0, 0, 0.172, 0.152, 0.012, 0.014, GOLD, [[0.98, 0], [0.97, 1]])
    it.lathe(0, 0, 0.102, 0.09, 0.15, 0.012, GOLD, [[0.96, 0], [0.94, 1]])
    for k in (-1, 1):
        # wings in two layers of feathers, behind the shoulders
        it.poly([(k * 0.015, 0.14), (k * 0.05, 0.1), (k * 0.085, 0.115), (k * 0.1, 0.15), (k * 0.125, 0.18), (k * 0.14, 0.24), (k * 0.13, 0.31), (k * 0.09, 0.29), (k * 0.05, 0.25), (k * 0.015, 0.23)],
                -0.05, 0.012, "#e4e0d4")
        it.poly([(k * 0.015, 0.16), (k * 0.05, 0.14), (k * 0.08, 0.17), (k * 0.105, 0.22), (k * 0.11, 0.275), (k * 0.07, 0.25), (k * 0.015, 0.22)], -0.042, 0.012, "#fbf9f2")
        limb(it, k * 0.042, 0, 0.23, k * 0.012, 0.06, 0.185, 0.032, gown, 0.026)
    it.box(0, -0.036, 0.034, 0.03, 0.17, 0.05, gown)
    it.sphere(0, 0.064, 0.03, 0.026, 0.178, 0.034, SKIN)
    it.lit_part("sphere", "warm", 0, 0.07, 0.04, 0.034, 0.205, 0.04)
    it.sphere(0, 0, 0.074, 0.072, 0.245, 0.078, SKIN)
    it.lathe(0, -0.016, 0.086, 0.074, 0.236, 0.094, "#b98439", [[0.8, 0], [1, 0.4], [0.9, 0.75], [0.5, 1], [0, 1]])
    it.sphere(0, 0.01, 0.07, 0.072, 0.244, 0.074, SKIN)
    it.sphere(0, 0.004, 0.072, 0.07, 0.3, 0.032, "#b98439")
    face(it, 0, 0.278, 0.045, 0.07, "#e0a680")
    for k in (0, 180):
        plate(it, arc_band(0, -0.004, 0.046, 0.037, k, k + 180, 11), 0.352, 0.007, LIT["warm"][0], **bind("warm"))
    it.box(0, -0.042, 0.004, 0.004, 0.3, 0.054, GOLD)
    it.circle_symbol(0.5)
    it.finish(["angel", "figurine", "halo", "lit angel", "mantel decoration"], ["living", "dining", "hall", "bedroom"], mount="surface")
    add(it)

    it = FI("polar_bear_lit", "Light-up polar bear with a scarf", (1.15, 0.45, 0.75), "outdoor")
    # side on, walking to the right
    it.lit_part("sphere", "cool", -0.06, 0, 0.8, 0.4, 0.22, 0.4)
    it.lit_part("sphere", "cool", -0.2, 0, 0.5, 0.42, 0.22, 0.44)
    for x, z, dx in ((-0.3, -0.11, -0.05), (-0.22, 0.11, 0.06), (0.13, -0.1, 0.07), (0.2, 0.1, -0.04)):
        it.lit_part("loft", "cool", x + dx, z, 0.14, 0.14, 0.0, 0.36, tx=x, tz=z, tw=0.17, td=0.15)
        it.lit_part("box", "cool", x + dx + 0.03, z, 0.18, 0.142, 0.001, 0.055)
    it.lit_part("sphere", "cool", 0.25, 0, 0.34, 0.28, 0.35, 0.3)
    it.lit_part("sphere", "cool", 0.4, 0, 0.27, 0.25, 0.43, 0.25)
    it.lit_part("sphere", "cool", 0.51, 0, 0.2, 0.14, 0.455, 0.13)
    it.sphere(0.602, 0, 0.045, 0.06, 0.52, 0.045, "#1f1d1c")
    for k in (-1, 1):
        it.sphere(0.485, k * 0.085, 0.03, 0.03, 0.575, 0.03, "#1f1d1c")
        it.lit_part("sphere", "cool", 0.345, k * 0.095, 0.07, 0.05, 0.635, 0.075)
    it.lit_part("sphere", "cool", -0.455, 0, 0.09, 0.09, 0.42, 0.09)
    # the scarf goes round the neck, with one end down the near side
    it.cyl(0.275, 0, 0.085, 0.315, 0.345, 0.315, "#c1121f", axis="x")
    it.poly([(0.25, 0.4), (0.33, 0.4), (0.3, 0.14), (0.22, 0.15)], 0.163, 0.024, "#c1121f")
    for y in (0.17, 0.22):
        it.poly([(0.219 + (y - 0.15) * 0.12, y), (0.308 + (y - 0.15) * 0.12, y), (0.311 + (y - 0.15) * 0.12, y + 0.022), (0.222 + (y - 0.15) * 0.12, y + 0.022)], 0.163, 0.03, "#f3ecdc")
    it.finish(["polar bear", "light up bear", "garden lights", "outdoor lights", "winter animal"], ["garden", "porch", "terrace"])
    add(it)

    it = FI("penguin_pair", "Pair of penguins with hat and scarf", (0.7, 0.4, 0.75), "outdoor")
    for cx, cz, s, hat in ((-0.17, 0, 0.62, True), (0.2, 0.05, 0.44, False)):
        dark, pale = "#23303f", "#f4f7fa"
        for k in (-1, 1):
            rbox(it, cx + k * 0.13 * s, cz + 0.1 * s, 0.2 * s, 0.3 * s, 0, 0.06 * s, "#ee9a2e", 0.4)
        it.lathe(cx, cz, 0.6 * s, 0.52 * s, 0.03 * s, 0.72 * s, dark, [[0.6, 0], [0.92, 0.12], [1, 0.35], [0.85, 0.7], [0.6, 0.95], [0, 1]])
        it.lathe(cx, cz + 0.055 * s, 0.48 * s, 0.46 * s, 0.05 * s, 0.6 * s, pale, [[0.5, 0], [0.9, 0.12], [1, 0.38], [0.8, 0.75], [0.4, 0.97], [0, 1]])
        it.sphere(cx, cz, 0.42 * s, 0.4 * s, 0.66 * s, 0.36 * s, dark)
        for k in (-1, 1):
            it.sphere(cx + k * 0.08 * s, cz + 0.1 * s, 0.17 * s, 0.2 * s, 0.73 * s, 0.2 * s, pale)
            it.sphere(cx + k * 0.08 * s, cz + 0.19 * s, 0.05 * s, 0.05 * s, 0.83 * s, 0.06 * s, "#14181d")
            # flippers, held a little away from the body
            it.poly([(cx + k * 0.24 * s, 0.6 * s), (cx + k * 0.4 * s, 0.34 * s), (cx + k * 0.39 * s, 0.26 * s), (cx + k * 0.3 * s, 0.28 * s), (cx + k * 0.22 * s, 0.44 * s)], cz, 0.12 * s, dark)
        it.p("loft", cx, cz + 0.19 * s, 0.1 * s, 0.1 * s, 0.75 * s, 0.07 * s, "#ee9a2e", tx=cx, tz=cz + 0.24 * s, tw=0.03 * s, td=0.14 * s)
        col = "#c1121f" if hat else "#1f8a4c"
        it.lathe(cx, cz, 0.46 * s, 0.44 * s, 0.62 * s, 0.1 * s, col, [[0.9, 0], [1, 0.5], [0.86, 1]])
        it.poly([(cx + 0.06 * s, 0.68 * s), (cx + 0.18 * s, 0.68 * s), (cx + 0.2 * s, 0.4 * s), (cx + 0.08 * s, 0.4 * s)], cz + 0.265 * s, 0.05 * s, col)
        if hat:
            it.lathe(cx, cz, 0.46 * s, 0.44 * s, 0.94 * s, 0.07 * s, "#f7f4ee", [[0.9, 0], [1, 0.5], [0.9, 1]])
            it.lathe(cx, cz, 0.4 * s, 0.38 * s, 0.96 * s, 0.22 * s, col, [[1, 0], [0.85, 0.45], [0.3, 0.95], [0, 1]])
            it.sphere(cx, cz, 0.11 * s, 0.11 * s, 1.14 * s, 0.11 * s, "#f7f4ee")
        else:
            # earmuffs
            it.poly([(x, y + 0.83 * s) for x, y in arc_band(cx, 0, 0.235 * s, 0.205 * s, 0, 180, 9)], cz, 0.04 * s, "#1f8a4c")
            for k in (-1, 1):
                it.sphere(cx + k * 0.22 * s, cz, 0.08 * s, 0.14 * s, 0.76 * s, 0.14 * s, "#1f8a4c")
    it.finish(["penguin", "penguins", "winter animal", "garden figure"], ["garden", "porch", "kids", "hall", "terrace"])
    add(it)

    it = FI("robin_on_log", "Robin on a snowy log", (0.36, 0.2, 0.28), "outdoor")
    it.cyl(0, 0, 0.34, 0.1, 0, 0.1, "#6b4a2e", axis="x")
    for x in (-0.171, 0.171):
        it.cyl(x, 0, 0.004, 0.084, 0.008, 0.084, "#c9a06a", axis="x")
    for x, w in ((-0.09, 0.15), (0.05, 0.2)):
        it.sphere(x, 0, w, 0.09, 0.075, 0.04, SNOW)
    rod(it, 0.12, 0.0, 0.07, 0.15, 0.03, 0.17, 0.02, "#6b4a2e", 0.012)
    robin(it, -0.02, 0.1, 0, 0.2)
    it.sphere(0.12, 0.05, 0.1, 0.06, 0.06, 0.03, "#1f6b3c", rot=20)
    it.sphere(0.09, 0.05, 0.08, 0.05, 0.065, 0.028, "#2a6b3a", rot=-35)
    for x, z in ((0.1, 0.07), (0.12, 0.078), (0.135, 0.062)):
        it.sphere(x, z, 0.02, 0.02, 0.08, 0.02, "#d7263d")
    it.finish(["robin", "bird", "garden figure", "log", "snow"], ["garden", "porch", "living", "hall", "kitchen"], mount="surface")
    add(it)

    it = FI("carol_singers", "Carol singers with a lantern", (0.5, 0.24, 0.36))
    it.lathe(0, 0, 0.5, 0.24, 0, 0.018, SNOW, [[1, 0], [0.96, 1], [0, 1]])
    for n, (cx, h, coat, trim, hat) in enumerate(((-0.13, 0.27, "#1f5a3c", "#f3ecdc", "top"), (0.0, 0.25, "#8f1420", "#f7f4ee", "bonnet"), (0.115, 0.19, "#1d4e89", "#c1121f", "wool"))):
        s = h / 0.27
        z = -0.01 if n != 2 else 0.03
        it.lathe(cx, z, 0.115 * s, 0.1 * s, 0.014, 0.165 * s, coat, [[1, 0], [0.94, 0.1], [0.66, 0.7], [0.6, 0.9], [0.4, 1], [0, 1]])
        it.lathe(cx, z, 0.118 * s, 0.103 * s, 0.014, 0.014, trim, [[1, 0], [0.98, 1]])
        it.lathe(cx, z, 0.078 * s, 0.072 * s, 0.014 + 0.145 * s, 0.026 * s, trim, [[0.9, 0], [1, 0.5], [0.8, 1]])
        hy = 0.014 + 0.165 * s
        it.sphere(cx, z, 0.068 * s, 0.066 * s, hy, 0.074 * s, SKIN)
        it.sphere(cx, z + 0.029 * s, 0.018 * s, 0.014 * s, hy + 0.016 * s, 0.018 * s, "#7a2a22")
        for k in (-1, 1):
            it.sphere(cx + k * 0.014 * s, z + 0.029 * s, 0.008 * s, 0.008 * s, hy + 0.042 * s, 0.009 * s, "#1f1a15")
            limb(it, cx + k * 0.036 * s, z, 0.014 + 0.135 * s, cx + k * 0.02 * s, z + 0.058 * s, 0.014 + 0.1 * s, 0.026 * s, coat)
        # the song sheet
        it.p("loft", cx, z + 0.07 * s, 0.062 * s, 0.006, 0.014 + 0.085 * s, 0.045 * s, "#fbf7ef", tx=cx, tz=z + 0.082 * s, tw=0.062 * s, td=0.006)
        if hat == "top":
            it.cyl(cx, z, 0.092 * s, 0.092 * s, hy + 0.06 * s, 0.006, "#1f1d1c")
            it.cyl(cx, z, 0.062 * s, 0.062 * s, hy + 0.062 * s, 0.052 * s, "#1f1d1c")
        elif hat == "bonnet":
            it.lathe(cx, z - 0.008, 0.086 * s, 0.076 * s, hy + 0.006, 0.084 * s, "#8f1420", [[0.5, 0], [0.95, 0.35], [1, 0.6], [0.7, 0.92], [0, 1]])
            it.sphere(cx, z + 0.008, 0.062 * s, 0.062 * s, hy + 0.005 * s, 0.064 * s, SKIN)
        else:
            it.lathe(cx, z, 0.076 * s, 0.074 * s, hy + 0.05 * s, 0.04 * s, "#c1121f", [[0.96, 0], [1, 0.3], [0.7, 0.85], [0, 1]])
            it.sphere(cx, z, 0.026 * s, 0.026 * s, hy + 0.084 * s, 0.026 * s, "#f7f4ee")
    # a street lantern beside them
    it.cyl(0.2, -0.02, 0.012, 0.012, 0.014, 0.25, "#26282b")
    it.lathe(0.2, -0.02, 0.04, 0.04, 0.014, 0.02, "#26282b", [[1, 0], [0.4, 1], [0, 1]])
    it.lit_part("loft", "warm", 0.2, -0.02, 0.024, 0.024, 0.264, 0.044, tx=0.2, tz=-0.02, tw=0.04, td=0.04)
    it.p("loft", 0.2, -0.02, 0.05, 0.05, 0.308, 0.022, "#26282b", tx=0.2, tz=-0.02, tw=0.01, td=0.01)
    it.finish(["carollers", "carol singers", "choir", "figurine", "lantern"], ["living", "dining", "hall"], mount="surface")
    add(it)

    it = FI("gonk_pair", "Pair of Christmas gonks", (0.36, 0.18, 0.42))
    for cx, h, hat, body, beard in ((-0.085, 0.4, "#b3162a", "#8d949b", "#f4f1ea"), (0.09, 0.33, "#6f7a83", "#8f1420", "#d9cbb0")):
        s = h / 0.4
        for k in (-1, 1):
            it.sphere(cx + k * 0.032 * s, 0.045 * s, 0.056 * s, 0.085 * s, 0, 0.04 * s, "#4a3a2c")
        it.lathe(cx, 0, 0.16 * s, 0.14 * s, 0.01, 0.15 * s, body, [[0.8, 0], [1, 0.2], [0.94, 0.7], [0.7, 1], [0, 1]])
        it.lathe(cx, 0.018 * s, 0.136 * s, 0.135 * s, 0.03 * s, 0.135 * s, beard, [[0, 0], [0.4, 0.2], [0.85, 0.6], [1, 0.88], [0.8, 1], [0, 1]])
        it.lathe(cx, 0, 0.19 * s, 0.175 * s, 0.14 * s, 0.032 * s, shade(hat, 0.82), [[0.86, 0], [1, 0.4], [0.9, 1]])
        it.lathe(cx, 0, 0.164 * s, 0.15 * s, 0.16 * s, 0.24 * s, hat, [[1, 0], [0.82, 0.2], [0.5, 0.55], [0.2, 0.92], [0, 1]])
        it.sphere(cx, 0.082 * s, 0.04 * s, 0.04 * s, 0.122 * s, 0.038 * s, SKIN)
        for k in (-1, 1):
            it.sphere(cx + k * 0.078 * s, 0.02 * s, 0.04 * s, 0.05 * s, 0.05 * s, 0.085 * s, shade(body, 0.85))
        it.poly(star_pts(cx, 0.235 * s, 0.022 * s, 0.01 * s), 0.056 * s, 0.01, "#f4f1ea")
    it.finish(["gonk", "gnome", "tomte", "nordic gnome", "figurine"], ["living", "hall", "kids", "dining", "kitchen"], mount="surface")
    add(it)


figures()


# ----------------------------------------------------------------------------- around the house


def accents() -> None:
    it = FI("christmas_cushion", "Christmas cushion with a reindeer", (0.45, 0.15, 0.45), "cushion")
    rbox(it, 0, 0, 0.45, 0.13, 0, 0.45, "#a8151f", 0.45)
    # a knitted panel on its front with the head of a reindeer
    rbox(it, 0, 0.052, 0.35, 0.034, 0.05, 0.35, "#f3ecdc", 0.3)
    brown = "#7a4a2a"
    z = 0.0705
    it.poly([(-0.035, 0.205), (-0.05, 0.16), (-0.028, 0.105), (0.028, 0.105), (0.05, 0.16), (0.035, 0.205)], z, 0.008, brown)
    for k in (-1, 1):
        it.poly([(k * 0.035, 0.2), (k * 0.085, 0.215), (k * 0.09, 0.195), (k * 0.045, 0.175)], z, 0.0095, brown)
        it.poly([(k * 0.012, 0.2), (k * 0.045, 0.255), (k * 0.03, 0.3), (k * 0.043, 0.303), (k * 0.055, 0.268), (k * 0.085, 0.312), (k * 0.098, 0.305), (k * 0.07, 0.25), (k * 0.108, 0.262),
                 (k * 0.112, 0.25), (k * 0.06, 0.235), (k * 0.028, 0.2)], z, 0.007, "#5b3d22")
        it.sphere(k * 0.02, z + 0.004, 0.012, 0.008, 0.165, 0.014, "#1f1a15")
    it.sphere(0, z + 0.004, 0.036, 0.02, 0.112, 0.032, "#d7263d")
    for x, y in ((-0.125, 0.12), (0.125, 0.12), (-0.135, 0.22), (0.135, 0.22), (0, 0.345)):
        it.poly(star_pts(x, y, 0.018, 0.007, 6), z, 0.005, "#a8151f")
    it.finish(["cushion", "throw cushion", "reindeer", "christmas cushion", "pillow"], ["living", "bedroom", "kids"], mount="surface")
    add(it)

    it = FI("christmas_wall_sign", "Let it snow wall sign", (0.8, 0.04, 0.4))
    blue = "#24405e"
    for k in range(3):
        it.box(0.012 * (-1) ** k, 0.01, 0.78, 0.018, 0.118 * k, 0.115, [blue, "#2a4a6b", "#213a55"][k])
    for x in (-0.3, 0.3):
        it.box(x, 0.0, 0.03, 0.012, 0.0, 0.35, "#5b3d22")
        it.poly(bar(x, 0.34, 0, 0.45, 0.006), 0.004, 0.005, "#d8c9a5")
    it.cyl(0, 0.005, 0.016, 0.018, 0.443, 0.016, BRASS, axis="z")
    words(it, "LET IT", -0.07, 0.195, 0.105, 0.019, 0.01, "#f4f7fa", "#2a4a6b")
    words(it, "SNOW", 0.07, 0.04, 0.12, 0.019, 0.01, "#f4f7fa", blue)
    flake(it, 0.285, 0.245, 0.025, 0.075, 0.012, "#cfe6f2", t=0.13)
    flake(it, -0.275, 0.1, 0.025, 0.065, 0.012, "#cfe6f2", t=0.13)
    for x, y in ((0.17, 0.31), (-0.35, 0.32), (0.36, 0.06), (-0.17, 0.035)):
        it.cyl(x, 0.022, 0.016, 0.008, y - 0.008, 0.016, "#f4f7fa", axis="z")
    it.finish(["wall sign", "let it snow", "wooden sign", "wall art", "winter"], ["living", "hall", "kitchen", "dining", "kids"], mount="wall", wall_y=1.4)
    add(it)

    it = FI("merry_christmas_door_sign", "Merry Christmas door sign", (0.5, 0.06, 0.6))
    green = "#17563a"
    it.cyl(0, 0.008, 0.46, 0.016, 0, 0.46, "#f1ebdd", axis="z")
    it.cyl(0, 0.011, 0.43, 0.016, 0.015, 0.43, green, axis="z")
    words(it, "MERRY", 0, 0.225, 0.085, 0.019, 0.009, "#f7f2e6", green, 0.12)
    words(it, "CHRISTMAS", 0, 0.14, 0.056, 0.019, 0.009, "#f7f2e6", green, 0.1)
    it.poly(star_pts(0, 0.085, 0.028, 0.012), 0.022, 0.008, GOLD)
    for x in (-0.07, 0.07):
        it.poly(star_pts(x, 0.095, 0.016, 0.007), 0.022, 0.008, GOLD)
    for i in range(9):
        a = math.radians(40 + 100 * i / 8)
        it.sphere(0.2 * math.cos(a), 0.03, 0.095, 0.045, 0.23 + 0.2 * math.sin(a) - 0.03, 0.06, PINE[i % 3])
    for i in (1, 3, 5, 7):
        a = math.radians(40 + 100 * i / 8)
        it.sphere(0.2 * math.cos(a), 0.052, 0.024, 0.024, 0.23 + 0.2 * math.sin(a) - 0.01, 0.024, "#d7263d")
    flat_bow(it, 0, 0.43, 0.05, 0.2, RED)
    for k in (-1, 1):
        it.poly(bar(k * 0.1, 0.42, 0, 0.56, 0.008), 0.008, 0.005, RED)
    it.cyl(0, 0.008, 0.018, 0.016, 0.552, 0.018, BRASS, axis="z")
    it.finish(["door sign", "merry christmas", "round sign", "front door"], ["porch", "hall", "kitchen", "living"], mount="wall", wall_y=1.35)
    add(it)

    it = FI("christmas_mugs", "Christmas mugs with hot chocolate, set of 2", (0.3, 0.14, 0.14))
    for cx, cz, col, trim, k in ((-0.07, 0.0, "#b3162a", "#f7f2e6", -1), (0.06, 0.015, "#f7f2e6", "#1f6b3c", 1)):
        it.lathe(cx, cz, 0.088, 0.088, 0, 0.1, col, [[0.8, 0], [0.96, 0.06], [1, 0.2], [1, 1], [0.9, 1], [0.9, 0.86], [0, 0.86]])
        it.lathe(cx, cz, 0.0905, 0.0905, 0.016, 0.01, trim, [[0.98, 0], [1, 0.5], [0.98, 1]])
        it.lathe(cx, cz, 0.0905, 0.0905, 0.078, 0.01, trim, [[0.98, 0], [1, 0.5], [0.98, 1]])
        it.cyl(cx, cz, 0.079, 0.079, 0.084, 0.006, "#5a3420")
        # the handle on the outer side
        it.poly([(cx + k * 0.04 + a, b) for a, b in arc_band(0, 0.052, 0.034, 0.023, -90 if k > 0 else 90, 90 if k > 0 else 270, 9)], cz, 0.012, col)
        for j in range(4):
            a = 1.7 * j + cx * 20
            q = 0.02
            it.box(cx + q * math.cos(a), cz + q * math.sin(a), 0.015, 0.015, 0.084, 0.015, ["#fbf7ef", "#f6d9dd"][j % 2], rot=30 * j)
        if k < 0:
            it.poly(star_pts(cx, 0.052, 0.017, 0.008), cz + 0.0445, 0.005, trim)
        else:
            it.poly([(cx + a, 0.034 + b) for a, b in ((-0.018, 0), (0.018, 0), (0.008, 0.014), (0.014, 0.014), (0, 0.036), (-0.014, 0.014), (-0.008, 0.014))], cz + 0.0445, 0.005, trim)
        # a small candy cane on the rim
        x, z = cx + 0.024, cz - 0.03
        for j in range(4):
            it.box(x, z, 0.007, 0.007, 0.08 + 0.014 * j, 0.0142, ["#c1121f", "#fbf7ef"][j % 2])
        it.poly(arc_band(x - 0.011, 0.136, 0.0145, 0.0075, 0, 180, 6), z, 0.007, "#c1121f")
    it.finish(["mug", "ceramic mug", "hot chocolate", "marshmallows", "cup"], ["kitchen", "dining", "living"], mount="surface")
    add(it)

    it = FI("winter_rug_120x170", "Winter rug with firs and snowflakes, 120 x 170 cm", (1.2, 1.7, 0.012))
    it.box(0, 0, 1.2, 1.7, 0, 0.008, "#2a4a6b")
    it.box(0, 0, 1.12, 1.62, 0.001, 0.0085, "#f1ebdd")
    it.box(0, 0, 1.06, 1.56, 0.002, 0.0085, "#2a4a6b")
    for k in (-1, 1):
        # a hill of snow at each end with firs on it; the two halves face each other
        hill = [(-0.53, 0.78), (-0.53, 0.5), (-0.4, 0.45), (-0.25, 0.47), (-0.1, 0.53), (0.08, 0.51), (0.25, 0.44), (0.4, 0.43), (0.53, 0.48), (0.53, 0.78)]
        plate(it, [(k * x, k * z) for x, z in hill], 0.005, 0.0065, "#f1ebdd")
        for x, z, s in ((-0.34, 0.62, 1.0), (0.02, 0.68, 1.15), (0.35, 0.6, 0.9)):
            pts = [(-0.1, 0), (-0.045, -0.1), (-0.075, -0.1), (-0.03, -0.18), (-0.055, -0.18), (0, -0.29), (0.055, -0.18), (0.03, -0.18), (0.075, -0.1), (0.045, -0.1), (0.1, 0), (0.016, 0), (0.016, 0.05), (-0.016, 0.05), (-0.016, 0)]
            plate(it, [(k * (x + a * s), k * (z + b * s)) for a, b in pts], 0.006, 0.0062, ["#1f5a32", "#2a6b3a"][int(x > 0)])
    for x, z, s in ((0, 0, 0.17), (-0.33, 0.13, 0.1), (0.33, -0.13, 0.1), (0.3, 0.2, 0.07), (-0.3, -0.2, 0.07)):
        for j in range(3):
            a = math.radians(90 + 60 * j)
            plate(it, [(x + p, z + q) for p, q in bar(-s * math.cos(a), -s * math.sin(a), s * math.cos(a), s * math.sin(a), s * 0.13)], 0.006, 0.005 + 0.0004 * j, "#f1ebdd")
        if s > 0.15:
            plate(it, [(x + p, z + q) for p, q in star_pts(0, 0, s * 0.52, s * 0.28, 6, 60)], 0.006, 0.0064, "#f1ebdd")
    it.rect_symbol()
    it.finish(["rug", "winter rug", "carpet", "snowflake", "fir trees"], ["living", "kids", "bedroom", "hall"])
    add(it)

    it = FI("mistletoe_hanging", "Mistletoe bunch with a ribbon", (0.3, 0.26, 0.5))
    cord(it, 0, 0, 0.3, 0.52, RED, 0.008)
    for i in range(6):
        a = TAU * i / 6 + 0.3
        q = 0.11 if i % 2 else 0.075
        y0 = 0.07 if i % 2 else 0.02
        rod(it, q * math.cos(a), q * math.sin(a), y0 + 0.02, 0, 0, 0.31, 0.008, "#7d9a4e")
        for j in range(3):
            # paired leaves on each stem
            f = 1 - 0.3 * j
            x, z, y = q * f * math.cos(a), q * f * math.sin(a), y0 + (0.31 - y0) * (1 - f)
            it.sphere(x, z, 0.1, 0.03, y, 0.02, ["#6f9440", "#83a852"][j % 2], rot=(math.degrees(a) + (55 if j % 2 else -55)) % 360)
            if j < 2:
                it.sphere(x * 1.02, z * 1.02, 0.026, 0.026, y - 0.016, 0.026, "#fbfaf2")
    flat_bow(it, 0, 0.31, -0.006, 0.2, RED)
    it.circle_symbol(0.5)
    it.finish(["mistletoe", "kissing bunch", "berries", "greenery"], ["hall", "living", "porch", "dining"], mount="ceiling")
    add(it)

    it = FI("advent_calendar_house", "Wooden advent calendar house with 24 drawers", (0.4, 0.14, 0.5))
    it.box(0, 0, 0.38, 0.12, 0, 0.36, "#8f1420")
    it.poly([(-0.19, 0.36), (0.19, 0.36), (0, 0.49)], 0, 0.116, "#8f1420")
    for k in (-1, 1):
        it.poly(bar(k * 0.215, 0.345, -k * 0.008, 0.498, 0.022), 0, 0.14, SNOW)
    for row in range(5):
        for col in range(5):
            n = row * 5 + col
            if n == 22:
                continue
            x, y = -0.142 + 0.071 * col, 0.018 + 0.068 * row
            it.box(x, 0.062, 0.062, 0.012, y, 0.058, ["#f3ecdc", "#1f6b3c", "#d9b27c"][(row + 2 * col) % 3])
            it.box(x, 0.069, 0.009, 0.008, y + 0.025, 0.009, BRASS)
    it.box(0, 0.062, 0.062, 0.014, 0.29, 0.065, "#4a2f1c")
    it.poly(star_pts(0, 0.41, 0.04, 0.017), 0.06, 0.014, GOLD)
    it.box(0.11, -0.01, 0.04, 0.05, 0.4, 0.09, "#6b4a2e")
    it.box(0.11, -0.01, 0.048, 0.058, 0.485, 0.014, SNOW)
    it.finish(["advent calendar", "advent house", "24 drawers", "countdown", "wooden house"], ["living", "kids", "hall", "kitchen", "dining"], mount="surface")
    add(it)

    it = FI("christmas_pyramid", "Wooden Christmas pyramid with candles", (0.34, 0.34, 0.48))
    wood, light = "#b98d57", "#d9b27c"
    it.lathe(0, 0, 0.32, 0.32, 0, 0.022, wood, [[1, 0], [1, 1], [0, 1]])
    it.cyl(0, 0, 0.012, 0.012, 0.022, 0.425, wood)
    for k in range(4):
        a = TAU * k / 4 + math.pi / 4
        x, z = 0.125 * math.cos(a), 0.125 * math.sin(a)
        rod(it, x * 0.9, z * 0.9, 0.02, x * 0.16, z * 0.16, 0.4, 0.012, wood)
        # a candle in its holder at each corner; their warmth turns the paddles
        b = TAU * k / 4
        x, z = 0.135 * math.cos(b), 0.135 * math.sin(b)
        it.lathe(x, z, 0.036, 0.036, 0.022, 0.022, light, [[1, 0], [0.6, 0.5], [0.9, 1], [0, 1]])
        it.cyl(x, z, 0.015, 0.015, 0.04, 0.075, "#c1121f")
        it.lit_part("sphere", "flame", x, z, 0.015, 0.015, 0.113, 0.028)
    for y, r in ((0.06, 0.085), (0.2, 0.06)):
        it.lathe(0, 0, 2 * r, 2 * r, y, 0.008, light, [[1, 0], [1, 1], [0, 1]])
        m = 5 if r > 0.07 else 3
        for j in range(m):
            a = TAU * j / m + y * 5
            x, z = r * 0.72 * math.cos(a), r * 0.72 * math.sin(a)
            if j % 2 == 0:
                fir(it, x, z, y + 0.008, 0.07 if r > 0.07 else 0.055, 0.015, "#1f6b3c")
            else:
                it.lathe(x, z, 0.026, 0.026, y + 0.008, 0.044, "#b3162a", [[1, 0], [0.4, 0.9], [0, 1]])
                it.sphere(x, z, 0.017, 0.017, y + 0.048, 0.017, SKIN)
    it.lathe(0, 0, 0.05, 0.05, 0.43, 0.026, wood, [[0.5, 0], [1, 0.4], [0.6, 0.9], [0, 1]])
    for k in range(8):
        a = TAU * k / 8 + 0.2
        it.box(0.085 * math.cos(a), 0.085 * math.sin(a), 0.13, 0.034, 0.438 + 0.001 * (k % 2), 0.004, light, rot=math.degrees(a))
    it.circle_symbol(0.5)
    it.finish(["christmas pyramid", "candle carousel", "wooden pyramid", "candles", "tealights"], ["living", "dining", "hall"], mount="surface")
    add(it)

    it = FI("christmas_crackers", "Christmas crackers, set of 4", (0.34, 0.3, 0.05))
    for n in range(4):
        z = -0.105 + 0.07 * n
        col, trim = (("#b3162a", GOLD), ("#1f6b3c", "#f3ecdc"), (GOLD, "#b3162a"), ("#f3ecdc", "#1f6b3c"))[n]
        it.cyl(0, z, 0.13, 0.046, 0, 0.046, col, axis="x")
        it.cyl(0, z, 0.03, 0.0485, 0, 0.0485, trim, axis="x")
        for k in (-1, 1):
            # pinched with a ribbon, then flared
            it.cyl(k * 0.073, z, 0.02, 0.02, 0.013, 0.02, trim, axis="x")
            it.cyl(k * 0.1, z, 0.036, 0.034, 0.006, 0.034, col, axis="x")
            it.cyl(k * 0.127, z, 0.02, 0.044, 0.001, 0.044, shade(col, 0.86), axis="x")
    it.rect_symbol()
    it.finish(["christmas cracker", "crackers", "table decoration", "christmas dinner"], ["dining", "kitchen", "living"], mount="surface")
    add(it)


accents()


def main() -> None:
    items = []
    for it in ITEMS:
        if not it.meta:
            raise SystemExit(f"{it.id} has no finish()")
        items.append(it)
    write_pack(PACK, "Festive & Christmas",
               "148 items for Christmas: 29 trees from slim pencil to snowy fir and a 4 m outdoor pine, baubles, stockings, wreaths, an Advent "
               "wreath that lights by the date, garlands, string lights, presents, table pieces, figures, garden and porch decorations, signs and "
               "a lit village. Lights follow a linked light or switch. Own designs.", items, release=3,
               release_note="96 new items (#427): 20 more trees, baubles, stockings, wreaths, gifts, lights, figures, porch and table pieces. Fixed: floating net lights, sleigh and mantel garlands, poinsettia petals.")


if __name__ == "__main__":
    main()
