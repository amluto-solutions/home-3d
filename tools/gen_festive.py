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
}
GREENS = ["#1f5a32", "#256b3a", "#1a4d2b"]
BAUBLES = ["#c1121f", "#d4a72c", "#c0c6cf", "#1d4e89"]


def bind(name: str) -> dict:
    group = LIT[name][1]
    b: dict = {"slot": "lights", "kind": "glow"}
    if group is not None:
        b["amount"] = group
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
    for row, (y, rad, count) in enumerate([(0.15, 0.43, 10), (0.32, 0.44, 10), (0.5, 0.38, 9), (0.64, 0.26, 7), (0.73, 0.12, 4)]):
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
        runner = [(-0.66, 0.12), (-0.6, 0.06), (0.5, 0.06), (0.62, 0.12), (0.7, 0.3), (0.66, 0.3), (0.58, 0.16), (-0.6, 0.16)]
        it.poly(runner, x, 0.03, "#ffd98a", axis="x", **bind("warm"))
        for z in (-0.4, 0.2):
            it.box(x, z, 0.03, 0.03, 0.14, 0.14, "#8a6a2e")
    # sack of toys and presents
    it.sphere(0, -0.3, 0.36, 0.36, 0.34, 0.34, "#7a5a36")
    it.box(0.0, 0.0, 0.22, 0.2, 0.37, 0.12, "#1f6b3c")
    it.box(0.0, 0.0, 0.04, 0.2, 0.37, 0.125, "#ffd98a", **bind("warm"))
    it.sphere(0, 0.12, 0.12, 0.12, 0.62, 0.12, "#f4f6f8")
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
    it.cyl(0, 0, 0.02, 0.02, 0.1, 0.1, "#4f7a2f")
    # green leaves below, two rings of bracts above
    for i in range(6):
        a = TAU * i / 6 + 0.2
        it.sphere(0.07 * math.cos(a), 0.07 * math.sin(a), 0.13, 0.06, 0.15, 0.03, "#2a6b3a", rot=-math.degrees(a))
    for i in range(7):
        a = TAU * i / 7
        it.sphere(0.1 * math.cos(a), 0.1 * math.sin(a), 0.17, 0.08, 0.2, 0.03, col, rot=-math.degrees(a))
    for i in range(6):
        a = TAU * i / 6 + 0.45
        it.sphere(0.06 * math.cos(a), 0.06 * math.sin(a), 0.13, 0.07, 0.25, 0.03, col2, rot=-math.degrees(a))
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
                y = h * 0.3 + 0.03 * math.sin(t * math.pi)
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
                y = h * 0.3 + 0.03 * math.sin(t * math.pi)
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
            it.sphere(x, 0.06, 0.09, 0.05, 0.3 * h + 0.02, 0.09, "#b3162a")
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


def main() -> None:
    items = []
    for it in ITEMS:
        if not it.meta:
            raise SystemExit(f"{it.id} has no finish()")
        items.append(it)
    write_pack(PACK, "Festive & Christmas",
               "Christmas trees with fairy lights, wreaths, an Advent wreath that lights its candles by the date, stockings, garlands, "
               "string and icicle lights, garden decorations, presents, poinsettias and a lit Christmas village. Own designs. "
               "Best shown from 1 December to 6 January.", items, release=2,
               release_note="Visual review (#611): the 45 cm table tree drawn whole, candle flames above the candles, outdoor lights under the eaves, a real sleigh silhouette, ribbons that no longer flicker.")


if __name__ == "__main__":
    main()
