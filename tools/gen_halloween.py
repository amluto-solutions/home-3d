"""Generate the bundled pack amluto.halloween (#601): our own Halloween items.

    python tools/gen_halloween.py

Jack-o'-lanterns (small, medium, large and a stack of three) with carved faces that glow warm orange from inside while the
linked light or switch is on, plain pumpkins, gourds and a hay bale, spooky string lights, a bat garland, a cobweb corner, a
hanging ghost, gravestones, skeletons, a cauldron, a broom, inflatables, a wreath, a doormat, a lantern, a candelabra, lit
window silhouettes, a sweet bowl and a witch's hat on a stand. Our own designs from boxes, cylinders, spheres, lathes and
flat outlines (`poly`); true UK sizes. Nothing here is copied from another pack.

A carved face has no holes (a part is always a closed solid): each cut-out is a thin plate that lies on the pumpkin's skin
and is bound to the "Lights" slot, so it shows dim while off and glows while on, and a dark plate a little bigger behind it
forms the carved edge. Every light-up item has a `glow` slot ("Lights"): link it to a light or a switch (a smart plug).
Parts of one colour are one live group (the group's `amount` only tells the colours apart).
"""

from __future__ import annotations

import math

from gen_festive import FI, arc_band, assert_simple, bar, bow, shade  # noqa: F401 (our own helpers for flat outlines)
from pack_builder import write_pack

PACK = "amluto.halloween"
TAU = 2 * math.pi
SEASON = "seasonal 31 Oct"

# glow colours: (colour, group number). Parts of one group light as one model in the colour of the group's first part.
LIT = {
    "orange": ("#ff9a2e", 60),
    "purple": ("#a56bff", 80),
    "green": ("#7dff5a", 90),
    "white": ("#eef2ff", 100),
    "candle": ("#ffcf6a", 110),
    "lime": ("#d8ff3a", 120),
    "red": ("#ff3b30", 10),
}
STONE = "#8a8d91"
STONE_DARK = "#6f7378"
BONE = "#e8e0c8"
BONE_SHADE = "#cfc6a8"
IRON = "#26242a"
PUMPKIN = "#e8761c"
PUMPKIN_DARK = "#d9650f"
STEM = "#5f6b2d"
CARVE_DARK = "#1c0f06"
WEB = "#e6e6ee"
MOSS = "#5e7a45"
SOIL = "#4a3626"


def bind(name: str) -> dict:
    return {"bind": {"slot": "lights", "kind": "glow", "amount": LIT[name][1]}}


class HI(FI):
    """An item with helpers for glow parts, plates and a Halloween finish."""

    def glow(self, shape: str, name: str, cx: float, cz: float, w: float, d: float, y: float, h: float, **k) -> None:
        self.lit_used = True
        k.update(bind(name))
        self.p(shape, cx, cz, w, d, y, h, LIT[name][0], **k)

    def lamp(self, cx: float, cz: float, cy: float, size: float, name: str = "orange", squash: float = 1.0) -> None:
        """A small glowing ball centred at (cx, cy, cz)."""
        self.glow("sphere", name, cx, cz, size, size, cy - size * squash / 2, size * squash)

    def plate(self, pts: list[tuple[float, float]], y: float, h: float, color: str, **kw) -> None:
        """A flat outline lying on the floor (axis y): pts are (x, z) in metres from the centre, pushed up by h from y."""
        assert_simple(pts)
        xs = [p[0] for p in pts]
        zs = [p[1] for p in pts]
        x0, x1, z0, z1 = min(xs), max(xs), min(zs), max(zs)
        sx, sz = max(x1 - x0, 0.004), max(z1 - z0, 0.004)
        cx, cz = (x0 + x1) / 2, (z0 + z1) / 2
        fr = [[round((x - cx) / sx, 4), round((z - cz) / sz, 4)] for x, z in pts]
        self.p("poly", cx, cz, sx, sz, y, h, color, axis="y", pts=fr, **kw)

    def finish(self, tags: list[str], rooms: list[str], *, electric: bool = False, mount: str | None = None, wall_y: float | None = None,  # type: ignore[override]
               family: str | None = None, variant: str | None = None, **extra) -> "HI":
        meta: dict = {"room": rooms, "tags": ["halloween", "spooky", *tags, SEASON][:12]}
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


ITEMS: list[HI] = []


def keep(it: HI) -> HI:
    ITEMS.append(it)
    return it


def circle_pts(cx: float, cy: float, r: float, n: int = 10, squash: float = 1.0) -> list[tuple[float, float]]:
    return [(cx + r * math.cos(TAU * i / n), cy + r * squash * math.sin(TAU * i / n)) for i in range(n)]


def interp(profile: list[list[float]], f: float) -> float:
    for (r0, h0), (r1, h1) in zip(profile, profile[1:]):
        if h0 <= f <= h1 and h1 > h0:
            return r0 + (r1 - r0) * (f - h0) / (h1 - h0)
    return profile[-1][0]


# ----------------------------------------------------------------------------- pumpkins

# the skin of a pumpkin: radius (share of the half width) by height (share of the body height), bottom to top
SKIN = [[0.45, 0], [0.82, 0.07], [0.97, 0.2], [1.0, 0.42], [1.0, 0.6], [0.95, 0.8], [0.78, 0.93], [0.42, 1.0]]
RIB_ANGLES = {1: [0.0], 2: [0.0, 90.0], 3: [0.0, 60.0, 120.0]}
RIB_FLAT = 0.93  # the depth of a rib's oval as a share of its width


class Pumpkin:
    """A ribbed pumpkin of width D and height H standing on y0 at (cx, cz): its body, stem and, for a carved one, its face."""

    def __init__(self, it: HI, cx: float, cz: float, y0: float, D: float, H: float, *, ribs: int = 3, colour: str = PUMPKIN,
                 profile: list[list[float]] | None = None) -> None:
        self.it, self.cx, self.cz, self.y0, self.D, self.H = it, cx, cz, y0, D, H
        self.ribs = ribs
        self.colour = colour
        self.profile = profile or SKIN

    def radius(self, phi: float, y: float) -> float:
        """The skin's distance from the axis in the direction phi (radians from the front towards +x) at height y."""
        f = min(1.0, max(0.0, (y - self.y0) / self.H))
        rr = interp(self.profile, f) * self.D / 2
        if self.ribs == 1:
            return rr
        ux, uz = math.sin(phi), math.cos(phi)
        best = 0.0
        for ang in RIB_ANGLES[self.ribs]:
            c, s = math.cos(math.radians(ang)), math.sin(math.radians(ang))
            lx, lz = ux * c + uz * s, -ux * s + uz * c
            best = max(best, 1.0 / math.sqrt((lx / rr) ** 2 + (lz / (rr * RIB_FLAT)) ** 2))
        return best

    def body(self, bind_name: str | None = None, *, stem: bool = True, stem_colour: str = STEM) -> None:
        it, D, H = self.it, self.D, self.H
        extra = bind(bind_name) if bind_name else {}
        if bind_name:
            it.lit_used = True
        k = 1.0 if self.ribs == 1 else RIB_FLAT
        for i, ang in enumerate(RIB_ANGLES[self.ribs]):
            kw = dict(extra)
            if ang:
                kw["rot"] = ang
            it.lathe(self.cx, self.cz, D, D * k, self.y0, H, self.colour if i % 2 == 0 else shade(self.colour, 0.97), self.profile, **kw)
        if stem:
            sh = max(0.03, H * 0.2)
            it.lathe(self.cx, self.cz, D * 0.17, D * 0.17, self.y0 + H * 0.93, sh, stem_colour, [[1, 0], [0.8, 0.5], [0.6, 1]])
            it.box(self.cx + D * 0.05, self.cz, D * 0.1, D * 0.06, self.y0 + H * 0.93 + sh * 0.85, sh * 0.28, stem_colour)

    def inner_glow(self) -> None:
        self.it.glow("lathe", "orange", self.cx, self.cz, self.D * 0.62, self.D * 0.62, self.y0 + self.H * 0.18, self.H * 0.62,
                     profile=[[0.5, 0], [1, 0.3], [1, 0.7], [0.5, 1]])

    def carve(self, uv: list[tuple[float, float]], *, glow: bool = True, rim: bool = False, v0: float = 0.04) -> None:
        """One cut-out of the face. uv: points in units of the half width, u across and v up from the face's centre line.

        The plate turns to lie on the skin at its centre; a lit cut-out is a glow part, a dark one (an inflatable's face)
        is plain; `rim` adds a dark plate a little bigger behind it, the carved edge.
        """
        it, R = self.it, self.D / 2
        us = [p[0] for p in uv]
        vs = [p[1] for p in uv]
        uc, vc = (min(us) + max(us)) / 2, (min(vs) + max(vs)) / 2
        yw = self.y0 + self.H * 0.5 + (v0 + vc) * R
        xw = uc * R
        phi = 0.0
        for _ in range(3):
            r = self.radius(phi, yw)
            phi = math.asin(max(-0.9, min(0.9, xw / r)))
        r = self.radius(phi, yw)
        t = max(0.012, self.D * 0.045)
        nx, nz = math.sin(phi), math.cos(phi)
        for scale, colour, depth, lit in ([(1.22, CARVE_DARK, 0.0, False)] if rim else []) + [(1.0, LIT["orange"][0] if glow else CARVE_DARK, 0.002, glow)]:
            off = t / 2 - 0.004 - depth
            cx = self.cx + r * nx - nx * off
            cz = self.cz + r * nz - nz * off
            pts = [(cx + (u - uc) * scale * R, yw + (v - vc) * scale * R) for u, v in uv]
            kw: dict = {"rot": round(-math.degrees(phi), 2)} if abs(phi) > 0.01 else {}
            if lit:
                it.lit_used = True
                kw.update(bind("orange"))
            it.poly(pts, cz, t, colour, **kw)


def mirror_uv(pts: list[tuple[float, float]]) -> list[tuple[float, float]]:
    return [(-u, v) for u, v in reversed(pts)]


def teeth(u0: float, u1: float, n: int, yc, lower: float, upper, gap: float = 0.04) -> list[list[tuple[float, float]]]:
    """A row of mouth cut-outs between u0 and u1: each is a quad between the lower and upper edge of a band that follows yc(u)."""
    out = []
    w = (u1 - u0) / n
    for i in range(n):
        a, b = u0 + i * w + gap / 2, u0 + (i + 1) * w - gap / 2
        um = (a + b) / 2
        up = upper(i)
        out.append([(a, yc(a) - lower), (b, yc(b) - lower), (b, yc(b) + up), (um, yc(um) + up * 0.55), (a, yc(a) + up)])
    return out


def face(kind: str) -> list[list[tuple[float, float]]]:
    """The cut-outs of a carved face; the pieces are small so each lies flat on the curved skin."""
    if kind == "classic":
        eye = [(-0.62, 0.06), (-0.2, 0.06), (-0.41, 0.46)]
        nose = [(-0.09, -0.08), (0.09, -0.08), (0.0, 0.1)]
        mouth = teeth(-0.66, 0.66, 7, lambda u: -0.36 + 0.2 * (u / 0.66) ** 2, 0.09, lambda i: 0.17 if i % 2 == 0 else 0.08)
        return [eye, mirror_uv(eye), nose, *mouth]
    if kind == "scary":
        eye = [(-0.66, 0.5), (-0.12, 0.18), (-0.56, 0.12)]
        nose = [(-0.07, -0.02), (0.07, -0.02), (0.0, 0.14)]
        mouth = teeth(-0.7, 0.7, 9, lambda u: -0.4 + 0.12 * (u / 0.7) ** 2, 0.11, lambda i: 0.22 if i % 2 == 0 else 0.1, gap=0.05)
        return [eye, mirror_uv(eye), nose, *mouth]
    # happy: round eyes and a smile
    eye = circle_pts(-0.34, 0.24, 0.14, 8)
    nose = [(-0.07, 0.02), (0.07, 0.02), (0.0, 0.14)]
    mouth = teeth(-0.62, 0.62, 5, lambda u: -0.46 + 0.4 * (u / 0.62) ** 2, 0.08, lambda i: 0.13, gap=0.07)
    return [eye, mirror_uv(eye), nose, *mouth]


def jack(item_id: str, name: str, D: float, H: float, kind: str, variant: str, ribs: int = 3) -> HI:
    stem = max(0.03, H * 0.2) * 0.9
    it = HI(item_id, name, (D, round(D + 0.03, 3), round(H + stem * 0.9, 3)))
    pm = Pumpkin(it, 0, 0, 0, D, H, ribs=ribs)
    # the skin stays unlit: only the cut-outs (and the glow inside) light up, so the face stands out bright on the dark
    # skin at night (#611: a lit skin glowed in the face's colour and the face vanished but for its rims)
    pm.body()
    pm.inner_glow()
    for piece in face(kind):
        pm.carve(piece, rim=D >= 0.25)
    it.circle_symbol(0.5)
    it.finish(["jack-o'-lantern", "pumpkin", "carved pumpkin", "lantern", "glowing face", "light up", "porch"],
              ["porch", "garden", "hall", "living", "kids", "kitchen"], mount="surface", family="jack_o_lantern", variant=variant)
    return it


keep(jack("jack_o_lantern_small", "Jack-o'-lantern, small", 0.19, 0.16, "happy", "Small, 19 cm"))
keep(jack("jack_o_lantern_medium", "Jack-o'-lantern, medium", 0.29, 0.25, "classic", "Medium, 29 cm"))
keep(jack("jack_o_lantern_large", "Jack-o'-lantern, large", 0.42, 0.35, "scary", "Large, 42 cm"))


def jack_stack() -> HI:
    it = HI("jack_o_lantern_stack_3", "Jack-o'-lanterns, stack of three", (0.46, 0.5, 0.86))
    lay = [(0.0, 0.01, 0.0, 0.44, 0.33, "classic", 2), (0.015, -0.01, 0.31, 0.33, 0.25, "happy", 2), (-0.01, 0.0, 0.54, 0.23, 0.18, "scary", 1)]
    for cx, cz, y0, D, H, kind, ribs in lay:
        pm = Pumpkin(it, cx, cz, y0, D, H, ribs=ribs)
        pm.body(stem=kind == "scary")  # unlit skin, lit face (#611)
        pm.inner_glow()
        for piece in face(kind):
            pm.carve(piece)
    it.circle_symbol(0.5)
    it.finish(["jack-o'-lantern", "pumpkin stack", "pumpkin tower", "carved pumpkins", "glowing faces", "porch"],
              ["porch", "garden", "hall", "living"], family="jack_o_lantern", variant="Stack of three")
    return it


keep(jack_stack())


def gourd(it: HI, cx: float, cz: float, y0: float, W: float, H: float, colour: str, kind: str = "bottle") -> None:
    if kind == "bottle":
        prof = [[0.5, 0], [0.9, 0.1], [1.0, 0.25], [0.85, 0.4], [0.4, 0.55], [0.3, 0.75], [0.38, 0.88], [0.18, 1.0]]
    elif kind == "pear":
        prof = [[0.5, 0], [0.95, 0.12], [1.0, 0.3], [0.8, 0.5], [0.45, 0.75], [0.35, 0.95], [0.2, 1.0]]
    else:  # acorn squash
        prof = [[0.35, 0], [0.8, 0.12], [1.0, 0.4], [0.85, 0.7], [0.4, 0.95], [0.15, 1.0]]
    it.lathe(cx, cz, W, W, y0, H, colour, prof)
    if kind != "acorn":
        it.lathe(cx, cz, W * 0.25, W * 0.25, y0 + H * 0.9, H * 0.14, "#6b5a2a", [[1, 0], [0.7, 0.6], [0.5, 1]])
    else:
        it.lathe(cx, cz, W * 0.5, W * 0.5, y0 + H * 0.88, H * 0.14, shade(colour, 1.25), [[1, 0], [0.7, 0.6], [0.4, 1]])


def leaf(it: HI, x: float, z: float, ang: float, s: float, col: str) -> None:
    pts = [(0.0, 0.5), (0.3, 0.2), (0.5, 0.15), (0.28, -0.1), (0.38, -0.5), (0.0, -0.3), (-0.38, -0.5), (-0.28, -0.1), (-0.5, 0.15), (-0.3, 0.2)]
    c, sn = math.cos(math.radians(ang)), math.sin(math.radians(ang))
    it.plate([(x + (a * c - b * sn) * s, z + (a * sn + b * c) * s) for a, b in pts], 0.0, 0.006, col)


def pumpkin_pile() -> HI:
    it = HI("pumpkins_gourds_pile", "Pile of pumpkins and gourds", (1.0, 0.8, 0.52))
    for cx, cz, y0, D, H, col, ribs in [(-0.22, 0.06, 0.0, 0.36, 0.28, PUMPKIN, 3), (0.2, 0.0, 0.0, 0.3, 0.24, PUMPKIN_DARK, 3),
                                       (-0.04, -0.22, 0.0, 0.26, 0.2, "#efe9da", 3), (0.34, 0.24, 0.0, 0.16, 0.12, PUMPKIN, 2),
                                       (-0.02, 0.0, 0.2, 0.2, 0.16, "#eb8530", 3)]:
        Pumpkin(it, cx, cz, y0, D, H, ribs=ribs, colour=col).body()
    gourd(it, -0.4, 0.26, 0, 0.17, 0.32, "#c9b23a", "bottle")
    gourd(it, 0.05, 0.27, 0, 0.18, 0.2, "#5f7f2e", "acorn")
    gourd(it, 0.28, -0.24, 0, 0.16, 0.24, "#d8a230", "pear")
    for x, z, a, c in [(-0.38, -0.2, 20, "#b5481c"), (0.43, -0.05, 80, "#c98a1c"), (-0.15, 0.32, 140, "#8a3b17"), (0.18, 0.3, 10, "#d3751c"), (-0.44, 0.0, 200, "#a05a1e")]:
        leaf(it, x, z, a, 0.1, c)
    it.rect_symbol(False)
    it.finish(["pumpkins", "pumpkin pile", "gourds", "squash", "autumn", "harvest", "porch decoration"], ["porch", "garden", "hall", "kitchen", "dining"], family="pumpkins",
              variant="Pile with gourds")
    return it


keep(pumpkin_pile())


def hay_bale() -> HI:
    it = HI("hay_bale_pumpkins", "Hay bale with pumpkins", (0.96, 0.5, 0.72))
    it.p("rbox", 0, 0, 0.9, 0.46, 0.0, 0.4, "#d3b25a", round=0.1)
    for x in (-0.26, 0.26):
        it.box(x, 0, 0.018, 0.475, 0.0, 0.403, "#5b4426")
    for i in range(7):
        it.box(-0.36 + i * 0.12, 0.09 * (-1) ** i, 0.07, 0.3, 0.396, 0.012, "#b8923a")
    for z in (-0.2, 0.2):
        it.box(-0.45, z, 0.018, 0.04, 0.2, 0.15, "#e2c46f")
    for cx, cz, D, H, col in [(-0.22, 0.0, 0.3, 0.24, PUMPKIN), (0.14, 0.04, 0.24, 0.19, PUMPKIN_DARK), (0.36, -0.04, 0.16, 0.13, "#efe9da")]:
        Pumpkin(it, cx, cz, 0.385, D, H, colour=col).body()
    gourd(it, 0.02, -0.1, 0.385, 0.12, 0.2, "#c9b23a", "pear")
    it.rect_symbol()
    it.finish(["hay bale", "straw bale", "pumpkins", "harvest", "scarecrow", "autumn", "porch"], ["porch", "garden", "hall"], family="pumpkins", variant="Hay bale with pumpkins")
    return it


keep(hay_bale())

# ----------------------------------------------------------------------------- lights, garlands and webs


def bat_pts(cx: float, cy: float, s: float) -> list[tuple[float, float]]:
    half = [(0, 0.32), (0.07, 0.52), (0.13, 0.3), (0.22, 0.28), (1.0, 0.44), (0.8, 0.05), (0.68, 0.2), (0.52, -0.1), (0.4, 0.04), (0.26, -0.26), (0.12, -0.08), (0, -0.36)]
    left = [(-x, y) for x, y in reversed(half[1:-1])]
    return [(cx + x * s, cy + y * s) for x, y in half + left]


def swag_wire(it: HI, x0: float, x1: float, y_top: float, sag: float, cz: float, wire: str) -> None:
    steps = 7
    xs = [x0 + (x1 - x0) * i / steps for i in range(steps + 1)]
    ys = [y_top - sag * (1 - ((2 * i / steps - 1) ** 2)) for i in range(steps + 1)]
    upper = [(x, y + 0.004) for x, y in zip(xs, ys)]
    lower = [(x, y - 0.004) for x, y in reversed(list(zip(xs, ys)))]
    it.poly(upper + lower, cz, 0.008, wire)


def string_lights(colour: str) -> HI:
    orange = colour == "orange"
    it = HI(f"string_lights_{colour}", "Spooky string lights, 3 m, " + ("orange pumpkin bulbs" if orange else "purple with bats"), (3.0, 0.03, 0.34))
    for s in range(3):
        x0, x1 = -1.5 + s, -0.5 + s
        swag_wire(it, x0, x1, 0.33, 0.24, 0.0, "#1e1c22")
        n = 6 if orange else 7
        for j in range(n):
            t = (j + 0.5) / n
            x = x0 + (x1 - x0) * t
            y = 0.33 - 0.24 * (1 - (2 * t - 1) ** 2) - 0.03
            if orange:
                it.glow("sphere", "orange", x, 0, 0.05, 0.045, y - 0.045, 0.045)
                it.box(x, 0, 0.008, 0.008, y, 0.016, STEM)
            else:
                it.glow("sphere", "purple", x, 0, 0.036, 0.036, y - 0.027, 0.047)
                if j % 2 == 0 and j < n - 1:
                    xm = x + (x1 - x0) / n / 2
                    ym = 0.33 - 0.24 * (1 - (2 * ((j + 1) / n) - 1) ** 2) - 0.07
                    it.poly(bat_pts(xm, ym, 0.045), 0, 0.01, "#14121a")
    it.finish(["string lights", "pumpkin lights" if orange else "purple lights", "fairy lights", "wall lights", "festoon"],
              ["living", "hall", "porch", "garden", "terrace", "kids"], mount="wall", wall_y=1.9, family="halloween_string_lights",
              variant="Orange pumpkin bulbs" if orange else "Purple with bats")
    return it


keep(string_lights("orange"))
keep(string_lights("purple"))


def bat_garland() -> HI:
    it = HI("bat_garland", "Bat garland, 2.4 m", (2.4, 0.03, 0.5))
    pts = [(-1.2, 0.46), (-0.8, 0.36), (-0.4, 0.31), (0.0, 0.3), (0.4, 0.31), (0.8, 0.36), (1.2, 0.46)]
    for (xa, ya), (xb, yb) in zip(pts, pts[1:]):
        it.poly(bar(xa, ya, xb, yb, 0.008), 0, 0.008, "#1e1c22")
    for x, drop, s, col in [(-1.0, 0.13, 0.1, "#14121a"), (-0.65, 0.2, 0.08, "#1e1c22"), (-0.3, 0.16, 0.11, "#14121a"), (0.05, 0.22, 0.09, "#1e1c22"),
                            (0.4, 0.14, 0.1, "#14121a"), (0.72, 0.2, 0.08, "#1e1c22"), (1.02, 0.12, 0.1, "#14121a")]:
        ytop = 0.3 + (abs(x) / 1.2) ** 2 * 0.16
        it.box(x, 0, 0.004, 0.004, ytop - drop, drop, "#1e1c22")
        it.poly(bat_pts(x, ytop - drop - 0.03, s), 0, 0.012, col)
    it.finish(["bat garland", "bats", "garland", "wall decoration", "mantel"], ["living", "hall", "porch", "kids", "dining"], mount="wall", wall_y=1.9, family="halloween_garland",
              variant="Bats")
    return it


keep(bat_garland())


def cobweb_corner() -> HI:
    it = HI("cobweb_corner", "Cobweb corner with spider", (0.64, 0.04, 0.64))
    cx, cy = -0.3, 0.6  # the corner point (top left)
    n_rad = 5
    angs = [-90.0 * i / (n_rad - 1) for i in range(n_rad)]

    def at(r: float, a: float) -> tuple[float, float]:
        return cx + r * math.cos(math.radians(a)), cy + r * math.sin(math.radians(a))

    for a in angs:
        x1, y1 = at(0.58, a)
        it.poly(bar(cx, cy, x1, y1, 0.005), 0, 0.004, WEB)
    for r in (0.16, 0.3, 0.44, 0.57):
        for a0, a1 in zip(angs, angs[1:]):
            (xa, ya), (xb, yb) = at(r, a0), at(r, a1)
            am = (a0 + a1) / 2
            xm, ym = at(r * 0.93, am)
            it.poly(bar(xa, ya, xm, ym, 0.004), 0, 0.004, WEB)
            it.poly(bar(xm, ym, xb, yb, 0.004), 0, 0.004, WEB)
    # the spider hangs from the web on a thread
    sx, sy = at(0.3, -40.0)
    it.box(sx, 0, 0.003, 0.004, sy - 0.12, 0.12, WEB)
    it.sphere(sx, 0.006, 0.034, 0.03, sy - 0.15, 0.03, "#16141a")
    it.sphere(sx, 0.006, 0.022, 0.022, sy - 0.12, 0.02, "#16141a")
    for k in (-1, 1):
        for j, (dy, ex) in enumerate([(0.012, 0.045), (0.004, 0.05), (-0.006, 0.05), (-0.016, 0.04)]):
            it.poly(bar(sx, sy - 0.135 + dy * 0.5, sx + k * ex, sy - 0.135 + dy - 0.012 * (j % 2 + 1), 0.004), 0, 0.004, "#16141a")
    it.finish(["cobweb", "spider web", "spider", "corner web", "wall decoration"], ["living", "hall", "porch", "kids", "dining", "bedroom"], mount="wall", wall_y=1.86,  # up to a 2.5 m ceiling (#611: it stood 14 cm above it)
              family="halloween_web", variant="Corner web")
    return it


keep(cobweb_corner())


def hanging_ghost() -> HI:
    it = HI("hanging_ghost", "Hanging ghost", (0.38, 0.28, 0.72))
    it.cyl(0, 0, 0.006, 0.006, 0.54, 0.18, "#1e1c22")
    it.glow("lathe", "white", 0, 0, 0.3, 0.24, 0.0, 0.42, profile=[[0.9, 0], [1, 0.12], [0.88, 0.45], [0.7, 0.75], [0.5, 1]])
    it.glow("sphere", "white", 0, 0, 0.2, 0.18, 0.3, 0.24)
    for i in range(7):
        a = TAU * i / 7 + 0.2
        it.glow("lathe", "white", 0.11 * math.cos(a), 0.09 * math.sin(a), 0.07, 0.06, -0.0, 0.07, profile=[[0.0, 0], [1, 1]], rot=0)
    it.glow("sphere", "white", -0.14, 0.03, 0.08, 0.07, 0.2, 0.12)
    it.glow("sphere", "white", 0.14, 0.03, 0.08, 0.07, 0.2, 0.12)
    it.sphere(-0.036, 0.085, 0.034, 0.03, 0.41, 0.05, "#1a1a2a")
    it.sphere(0.036, 0.085, 0.034, 0.03, 0.41, 0.05, "#1a1a2a")
    it.sphere(0, 0.088, 0.04, 0.03, 0.34, 0.052, "#1a1a2a")
    it.finish(["ghost", "hanging ghost", "ceiling decoration", "spooky", "led ghost"], ["living", "hall", "porch", "kids", "dining", "kitchen"], mount="ceiling",
              family="halloween_ghost", variant="Hanging")
    return it


keep(hanging_ghost())

# ----------------------------------------------------------------------------- graveyard


def moss(it: HI, x: float, z: float, w: float, d: float, y: float, h: float = 0.02) -> None:
    it.sphere(x, z, w, d, y, h, MOSS)


def grave_mound(it: HI, cz: float, w: float, d: float) -> None:
    it.sphere(0, cz, w, d, 0.0, 0.09, SOIL)
    for dx in (-0.12, 0.05, 0.14):
        it.box(w * 0.3 * (dx / 0.14), cz + d * 0.1, 0.02, 0.012, 0.07, 0.03, "#4f6b2b")


def letter(it: HI, ch: str, x: float, y: float, s: float, z: float, col: str) -> None:
    """Carved capital letters R, I and P, s tall, as thin plates on the stone's face."""
    t, th = s * 0.16, 0.008
    if ch == "I":
        it.box(x, z, t, th, y, s, col)
        return
    it.box(x - s * 0.22, z, t, th, y, s, col)
    it.box(x, z, s * 0.5, th, y + s - t, t, col)
    it.box(x, z, s * 0.5, th, y + s * 0.45, t, col)
    it.box(x + s * 0.22, z, t, th, y + s * 0.45, s * 0.55, col)
    if ch == "R":
        it.poly(bar(x - s * 0.05, y + s * 0.45, x + s * 0.26, y, t), z, th, col)
    else:
        pass


def gravestone_round() -> HI:
    it = HI("gravestone_rip", "Gravestone, rounded with RIP", (0.6, 0.54, 0.8))
    zc, th = -0.17, 0.1
    pts = [(-0.25, 0.0), (-0.25, 0.5)] + [(0.25 * math.cos(math.radians(a)), 0.5 + 0.25 * math.sin(math.radians(a))) for a in (150, 120, 90, 60, 30)] + [(0.25, 0.5), (0.25, 0.0)]
    it.box(0, zc, 0.56, 0.2, 0.0, 0.06, STONE_DARK)
    it.poly([(x, y + 0.05) for x, y in pts], zc, th, STONE)
    for ch, x in (("R", -0.1), ("I", 0.0), ("P", 0.1)):
        letter(it, ch, x, 0.46, 0.1, zc + th / 2 + 0.003, "#3b3e42")
    it.box(0, zc + th / 2 + 0.003, 0.32, 0.006, 0.4, 0.012, "#3b3e42")
    it.box(0, zc + th / 2 + 0.003, 0.22, 0.006, 0.36, 0.012, "#3b3e42")
    moss(it, -0.18, zc + 0.06, 0.16, 0.08, 0.05, 0.05)
    moss(it, 0.2, zc + 0.02, 0.12, 0.12, 0.06, 0.07)
    grave_mound(it, 0.08, 0.44, 0.38)
    it.rect_symbol(False)
    it.finish(["gravestone", "tombstone", "headstone", "graveyard", "rip", "grave"], ["garden", "porch", "hall", "living"], family="gravestone", variant="Rounded, RIP")
    return it


def gravestone_cross() -> HI:
    it = HI("gravestone_cross", "Gravestone, stone cross", (0.5, 0.54, 0.9))
    zc, th = -0.14, 0.1
    it.box(0, zc, 0.46, 0.22, 0.0, 0.06, STONE_DARK)
    it.box(0, zc, 0.34, 0.16, 0.06, 0.06, STONE)
    cross = [(-0.06, 0.0), (-0.06, 0.45), (-0.22, 0.45), (-0.22, 0.58), (-0.06, 0.58), (-0.06, 0.78), (0.06, 0.78), (0.06, 0.58), (0.22, 0.58), (0.22, 0.45), (0.06, 0.45), (0.06, 0.0)]
    it.poly([(x, y + 0.12) for x, y in cross], zc, th, STONE)
    it.box(0, zc + th / 2 + 0.003, 0.012, 0.006, 0.2, 0.5, "#3b3e42")
    it.box(0, zc + th / 2 + 0.003, 0.3, 0.006, 0.6, 0.012, "#3b3e42")
    moss(it, -0.08, zc + 0.08, 0.14, 0.08, 0.06, 0.05)
    moss(it, 0.06, zc + th / 2, 0.06, 0.04, 0.5, 0.06)
    grave_mound(it, 0.1, 0.4, 0.34)
    it.rect_symbol(False)
    it.finish(["gravestone", "tombstone", "cross", "graveyard", "grave"], ["garden", "porch", "hall", "living"], family="gravestone", variant="Stone cross")
    return it


def gravestone_broken() -> HI:
    it = HI("gravestone_cracked_skull", "Gravestone, cracked slab with skull", (0.56, 0.54, 0.74))
    zc, th = -0.13, 0.11
    slab = [(-0.25, 0.0), (-0.25, 0.5), (-0.17, 0.58), (-0.1, 0.53), (-0.03, 0.62), (0.05, 0.56), (0.12, 0.64), (0.2, 0.53), (0.25, 0.48), (0.25, 0.0)]
    it.box(0, zc, 0.54, 0.22, 0.0, 0.07, STONE_DARK)
    it.poly([(x, y + 0.07) for x, y in slab], zc, th, "#7c8085")
    zf = zc + th / 2 + 0.004
    it.sphere(0, zf, 0.14, 0.02, 0.36, 0.15, "#c9c5b8")
    it.box(0, zf, 0.07, 0.02, 0.32, 0.04, "#c9c5b8")
    it.sphere(-0.034, zf + 0.008, 0.04, 0.012, 0.42, 0.05, "#2a2c30")
    it.sphere(0.034, zf + 0.008, 0.04, 0.012, 0.42, 0.05, "#2a2c30")
    it.poly([(-0.01, 0.395), (0.01, 0.395), (0.0, 0.41)], zf + 0.012, 0.006, "#2a2c30")
    it.poly(bar(-0.15, 0.25, 0.15, 0.31, 0.022), zf, 0.01, "#c9c5b8")
    it.poly(bar(-0.15, 0.31, 0.15, 0.25, 0.022), zf, 0.01, "#c9c5b8")
    for a, b in [((0.14, 0.64), (0.1, 0.57)), ((0.1, 0.57), (0.14, 0.51)), ((0.14, 0.51), (0.12, 0.45))]:
        it.poly(bar(a[0], a[1], b[0], b[1], 0.008), zf, 0.006, "#3b3e42")
    moss(it, -0.15, zc + 0.07, 0.16, 0.08, 0.07, 0.05)
    grave_mound(it, 0.09, 0.4, 0.34)
    it.rect_symbol(False)
    it.finish(["gravestone", "tombstone", "skull", "cracked", "graveyard", "grave"], ["garden", "porch", "hall", "living"], family="gravestone", variant="Cracked, skull")
    return it


keep(gravestone_round())
keep(gravestone_cross())
keep(gravestone_broken())

# ----------------------------------------------------------------------------- skeletons


def ribcage(it: HI, cx: float, cz: float, y0: float, step: float, scale: float = 1.0) -> None:
    widths = [0.2, 0.25, 0.28, 0.29, 0.28, 0.25, 0.2]
    for i, w in enumerate(widths):
        it.lathe(cx, cz, w * scale, 0.17 * scale, y0 + i * step, 0.016, BONE, [[1, 0], [1, 1], [0.78, 1], [0.78, 0]])
    it.box(cx, cz + 0.082 * scale, 0.03, 0.012, y0 + 0.01, step * 6, BONE_SHADE)


def skull(it: HI, cx: float, cz: float, y0: float, s: float = 1.0) -> None:
    it.sphere(cx, cz, 0.16 * s, 0.19 * s, y0 + 0.04 * s, 0.17 * s, BONE)
    it.box(cx, cz + 0.045 * s, 0.1 * s, 0.1 * s, y0, 0.05 * s, BONE_SHADE)
    for k in (-1, 1):
        it.sphere(cx + k * 0.035 * s, cz + 0.082 * s, 0.045 * s, 0.03 * s, y0 + 0.09 * s, 0.05 * s, "#1c1a1e")
    it.sphere(cx, cz + 0.092 * s, 0.02 * s, 0.02 * s, y0 + 0.065 * s, 0.03 * s, "#1c1a1e")
    it.box(cx, cz + 0.098 * s, 0.07 * s, 0.006 * s, y0 + 0.005 * s, 0.012 * s, "#1c1a1e")


def skeleton_standing() -> HI:
    it = HI("skeleton_standing", "Skeleton, standing", (0.54, 0.3, 1.78))
    for k in (-1, 1):
        x = k * 0.09
        it.box(x, 0.04, 0.07, 0.17, 0.0, 0.04, BONE)
        it.cyl(x, 0, 0.038, 0.038, 0.04, 0.46, BONE)
        it.sphere(x, 0, 0.06, 0.06, 0.47, 0.06, BONE_SHADE)
        it.cyl(x, 0, 0.044, 0.044, 0.52, 0.4, BONE)
    it.poly([(-0.14, 1.0), (-0.1, 1.04), (0.1, 1.04), (0.14, 1.0), (0.1, 0.9), (0.04, 0.86), (-0.04, 0.86), (-0.1, 0.9)], 0, 0.08, BONE_SHADE)
    it.cyl(0, 0, 0.035, 0.035, 1.03, 0.42, BONE)
    ribcage(it, 0, 0.0, 1.12, 0.047)
    it.box(0, 0, 0.3, 0.03, 1.44, 0.022, BONE)
    it.cyl(0, 0, 0.03, 0.03, 1.46, 0.1, BONE)
    skull(it, 0, 0.0, 1.55)
    # left arm hangs, right arm waves
    it.poly(bar(-0.16, 1.42, -0.2, 1.15, 0.032), 0, 0.03, BONE)
    it.poly(bar(-0.2, 1.15, -0.19, 0.9, 0.028), 0, 0.03, BONE)
    it.sphere(-0.19, 0, 0.055, 0.04, 0.84, 0.07, BONE_SHADE)
    it.poly(bar(0.16, 1.42, 0.22, 1.28, 0.032), 0, 0.03, BONE)
    it.poly(bar(0.22, 1.28, 0.23, 1.55, 0.028), 0, 0.03, BONE)
    it.sphere(0.23, 0, 0.055, 0.04, 1.54, 0.08, BONE_SHADE)
    it.circle_symbol(0.5)
    it.finish(["skeleton", "life size skeleton", "bones", "scary", "garden", "porch"], ["porch", "garden", "hall", "living", "kids"], family="skeleton", variant="Standing, 1.75 m")
    return it


def skeleton_sitting() -> HI:
    it = HI("skeleton_sitting", "Skeleton, sitting", (0.42, 0.64, 0.98))
    zo = -0.08
    ribcage(it, 0, -0.14 + zo, 0.36, 0.042, 0.95)
    it.box(0, -0.17 + zo, 0.26, 0.13, 0.03, 0.12, BONE_SHADE)
    it.cyl(0, -0.16 + zo, 0.035, 0.035, 0.15, 0.22, BONE)
    it.cyl(0, -0.15 + zo, 0.03, 0.03, 0.62, 0.08, BONE)
    skull(it, 0, -0.1 + zo, 0.68)
    for k in (-1, 1):
        x = k * 0.085
        # legs bent: thigh up and forward to the knee, shin down and forward to the foot
        it.poly(bar(-0.15 + zo, 0.1, 0.1 + zo, 0.4, 0.045), x, 0.045, BONE, axis="x")
        it.poly(bar(0.1 + zo, 0.4, 0.27 + zo, 0.07, 0.04), x, 0.04, BONE, axis="x")
        it.box(x, 0.3 + zo, 0.07, 0.15, 0.0, 0.04, BONE)
        it.sphere(x, 0.1 + zo, 0.06, 0.06, 0.37, 0.06, BONE_SHADE)
        xa = k * 0.19
        # arms: upper arm down from the shoulder, forearm forward onto the knee
        it.poly(bar(-0.15 + zo, 0.62, -0.1 + zo, 0.38, 0.03), xa, 0.028, BONE, axis="x")
        it.poly(bar(-0.1 + zo, 0.38, 0.1 + zo, 0.44, 0.026), xa * 0.9, 0.028, BONE, axis="x")
        it.sphere(xa * 0.9, 0.13 + zo, 0.04, 0.07, 0.4, 0.06, BONE_SHADE)
    it.rect_symbol(False)
    it.finish(["skeleton", "sitting skeleton", "bones", "scary", "garden", "porch"], ["porch", "garden", "hall", "living", "kids"], family="skeleton", variant="Sitting")
    return it


keep(skeleton_standing())
keep(skeleton_sitting())

# ----------------------------------------------------------------------------- cauldron and broom


def cauldron() -> HI:
    it = HI("witch_cauldron", "Witch's cauldron with glowing potion", (0.66, 0.62, 0.66))
    for i, ang in enumerate((0, 60, 120)):
        it.box(0, 0, 0.5, 0.07, 0.0, 0.06, "#4a3524" if i % 2 else "#3d2b1d", rot=ang)
    # flames lick up round the pot
    for x, z, ang, hgt, w in [(-0.14, 0.1, 20, 0.2, 0.09), (0.14, 0.08, -30, 0.18, 0.08), (0.0, 0.16, 5, 0.23, 0.1), (-0.1, -0.12, 70, 0.17, 0.08), (0.12, -0.12, 120, 0.19, 0.08),
                              (0.2, -0.02, 90, 0.15, 0.07), (-0.2, 0.0, 90, 0.16, 0.07)]:
        pts = [(-w / 2, 0.06), (-w * 0.3, 0.06 + hgt * 0.5), (-w * 0.05, 0.06 + hgt), (w * 0.1, 0.06 + hgt * 0.6), (w / 2, 0.06)]
        it.lit_used = True
        it.poly([(x + a, y) for a, y in pts], z, 0.012, LIT["orange"][0], rot=ang, **bind("orange"))
    for k in range(3):
        a = TAU * k / 3 + 0.5
        it.cyl(0.22 * math.cos(a), 0.22 * math.sin(a), 0.04, 0.04, 0.06, 0.18, IRON)
    prof = [[0.5, 0], [0.82, 0.1], [1.0, 0.4], [0.96, 0.78], [0.9, 0.96], [0.97, 1.0], [0.84, 1.0], [0.84, 0.8]]
    it.lathe(0, 0, 0.56, 0.56, 0.2, 0.34, IRON, prof)
    for k in (-1, 1):
        it.cyl(k * 0.29, 0, 0.05, 0.05, 0.44, 0.03, IRON)
    it.glow("cyl", "green", 0, 0, 0.47, 0.47, 0.5, 0.012)
    for x, z, s, y in [(-0.07, 0.04, 0.07, 0.5), (0.09, -0.05, 0.09, 0.5), (0.02, 0.1, 0.05, 0.52), (-0.1, -0.08, 0.04, 0.55), (0.12, 0.06, 0.035, 0.57)]:
        it.glow("sphere", "green", x, z, s, s, y, s * 0.9)
    it.circle_symbol(0.5)
    it.finish(["cauldron", "witch", "potion", "bubbling", "fire", "glowing cauldron", "prop"], ["porch", "garden", "hall", "living", "kids", "dining"], family="halloween_cauldron",
              variant="Glowing potion and fire")
    return it


keep(cauldron())


def broom() -> HI:
    it = HI("witch_broom", "Witch's broom", (0.3, 0.3, 1.45))
    it.cyl(0, 0, 0.028, 0.028, 0.28, 1.17, "#6b4a2a")
    it.lathe(0, 0, 0.3, 0.3, 0.0, 0.42, "#b08a3c", [[1, 0], [0.92, 0.2], [0.65, 0.65], [0.3, 1]])
    it.lathe(0, 0, 0.2, 0.2, 0.04, 0.36, "#8f6d2c", [[1, 0], [0.9, 0.3], [0.6, 0.8], [0.3, 1]])
    it.lathe(0, 0, 0.1, 0.1, 0.3, 0.07, "#4a3524", [[0.7, 0], [1, 0.4], [1, 1], [0.7, 1]])
    it.lathe(0, 0, 0.09, 0.09, 0.4, 0.04, "#4a3524", [[1, 0], [1, 1], [0.6, 1]])
    it.circle_symbol(0.3)
    it.finish(["broom", "witch broom", "besom", "witch", "prop"], ["porch", "garden", "hall", "living", "kids"], family="halloween_broom", variant="Standing")
    return it


keep(broom())

# ----------------------------------------------------------------------------- inflatables


def inflatable_pumpkin() -> HI:
    it = HI("inflatable_pumpkin", "Inflatable pumpkin", (1.2, 1.2, 1.35))
    D, H = 1.12, 1.15
    pm = Pumpkin(it, 0, 0, 0.04, D, H, ribs=3)
    pm.body("orange", stem=False)
    it.cyl(0, 0, 1.0, 1.0, 0.0, 0.04, "#1c1a1f")  # the base, up to the pumpkin (#611: a 1 cm gap)
    it.glow("lathe", "green", 0, 0, 0.2, 0.2, 1.16, 0.19, profile=[[1, 0], [0.8, 0.5], [0.6, 1]])
    it.glow("box", "green", 0.07, 0, 0.1, 0.07, 1.31, 0.04)
    for piece in face("classic"):
        pm.carve(piece, glow=False, v0=0.03)
    it.circle_symbol(0.5)
    it.finish(["inflatable", "pumpkin", "garden", "outdoor lights", "jack-o'-lantern", "air blown"], ["garden", "porch"], electric=True, family="halloween_inflatable", variant="Pumpkin")
    return it


def inflatable_ghost() -> HI:
    it = HI("inflatable_ghost", "Inflatable ghost", (1.05, 0.75, 1.8))
    it.glow("lathe", "white", 0, 0, 0.7, 0.55, 0.06, 1.02, profile=[[0.85, 0], [1, 0.12], [0.96, 0.4], [0.82, 0.68], [0.62, 0.9], [0.6, 1]])
    it.glow("sphere", "white", 0, 0, 0.58, 0.5, 1.2, 0.58)
    for i in range(8):
        a = TAU * i / 8 + 0.2
        it.glow("sphere", "white", 0.31 * math.cos(a), 0.24 * math.sin(a), 0.22, 0.19, 0.0, 0.2)
    for k in (-1, 1):
        it.glow("sphere", "white", k * 0.38, 0.02, 0.26, 0.2, 0.74, 0.16)
        it.glow("sphere", "white", k * 0.44, 0.02, 0.14, 0.14, 0.88, 0.2)
    it.sphere(-0.11, 0.225, 0.1, 0.05, 1.5, 0.2, "#1a1a2a")
    it.sphere(0.11, 0.225, 0.1, 0.05, 1.5, 0.2, "#1a1a2a")
    it.sphere(0.0, 0.235, 0.14, 0.05, 1.28, 0.18, "#1a1a2a")
    it.cyl(0, 0, 0.6, 0.5, 0.0, 0.03, "#1c1a1f")
    it.circle_symbol(0.5)
    it.finish(["inflatable", "ghost", "garden", "outdoor lights", "air blown"], ["garden", "porch"], electric=True, family="halloween_inflatable", variant="Ghost")
    return it


def inflatable_cat() -> HI:
    it = HI("inflatable_black_cat", "Inflatable black cat", (0.95, 0.9, 1.6))
    body = "#241d33"
    it.lit_used = True
    it.p("lathe", 0, -0.02, 0.72, 0.56, 0.0, 0.98, body, profile=[[0.7, 0], [1, 0.12], [0.95, 0.5], [0.62, 0.85], [0.46, 1]], **bind("purple"))
    for k in (-1, 1):
        it.p("sphere", k * 0.3, -0.12, 0.34, 0.4, 0.04, 0.5, body, **bind("purple"))
        it.p("cyl", k * 0.14, 0.22, 0.17, 0.17, 0.0, 0.62, body, **bind("purple"))
        it.p("sphere", k * 0.14, 0.27, 0.19, 0.2, 0.0, 0.1, body, **bind("purple"))
    it.p("sphere", 0, 0.05, 0.64, 0.52, 0.92, 0.52, body, **bind("purple"))
    for k in (-1, 1):
        it.poly([(k * 0.28, 1.36), (k * 0.17, 1.42), (k * 0.25, 1.59)], 0.05, 0.1, body, **bind("purple"))
        it.sphere(k * 0.14, 0.31, 0.13, 0.05, 1.2, 0.15, LIT["lime"][0], **bind("lime"))
        it.box(k * 0.14, 0.34, 0.025, 0.012, 1.22, 0.11, "#12100f")
        it.poly(bar(k * 0.1, 1.06, k * 0.4, 1.13, 0.012), 0.33, 0.01, "#eeeeee")
        it.poly(bar(k * 0.1, 1.04, k * 0.4, 1.02, 0.012), 0.33, 0.01, "#eeeeee")
    it.poly([(-0.03, 1.1), (0.03, 1.1), (0, 1.06)], 0.33, 0.014, "#e88aa0")
    # the tail curls up behind the cat
    for (z0, y0), (z1, y1) in [((-0.26, 0.1), (-0.37, 0.25)), ((-0.37, 0.25), (-0.36, 0.7)), ((-0.36, 0.7), (-0.27, 0.95)), ((-0.27, 0.95), (-0.17, 0.98))]:
        it.poly(bar(z0, y0, z1, y1, 0.12), 0.22, 0.12, body, axis="x", **bind("purple"))
    it.circle_symbol(0.5)
    it.finish(["inflatable", "black cat", "cat", "garden", "outdoor lights", "air blown"], ["garden", "porch"], electric=True, family="halloween_inflatable", variant="Black cat")
    return it


keep(inflatable_pumpkin())
keep(inflatable_ghost())
keep(inflatable_cat())

# ----------------------------------------------------------------------------- door and table pieces


def door_wreath() -> HI:
    it = HI("door_wreath_halloween", "Door wreath, Halloween", (0.5, 0.11, 0.62))
    cy, R = 0.31, 0.19
    cols = ["#241f2a", "#2d2433", "#1a1620", "#3a2b45"]
    for i in range(22):
        a = TAU * i / 22
        it.sphere(R * math.cos(a), -0.02, 0.12, 0.07, cy + R * math.sin(a) - 0.06, 0.12, cols[i % 4])
    for i in range(14):
        a = TAU * i / 14 + 0.2
        it.sphere(R * 0.97 * math.cos(a), -0.008, 0.09, 0.08, cy + R * 0.97 * math.sin(a) - 0.045, 0.09, cols[(i + 1) % 4])
    for a in (60, 175, 300):
        r = math.radians(a)
        px, py = R * math.cos(r), cy + R * math.sin(r)
        it.sphere(px, 0.02, 0.075, 0.05, py - 0.03, 0.06, PUMPKIN)
        it.box(px + 0.004, 0.02, 0.012, 0.012, py + 0.025, 0.02, STEM)
    for i in range(12):
        a = TAU * i / 12 + 0.1
        it.lamp((R + 0.004) * math.cos(a), 0.035, cy + (R + 0.004) * math.sin(a), 0.02, "orange")
    it.poly(bat_pts(R * math.cos(math.radians(235)), cy + R * math.sin(math.radians(235)) + 0.02, 0.05), 0.04, 0.008, "#0e0c12")
    bow(it, 0.0, cy - R, 0.015, 0.2, "#6f3fa8")
    it.finish(["door wreath", "wreath", "pumpkins", "lit wreath", "front door"], ["hall", "porch"], mount="wall", wall_y=1.45, family="halloween_wreath", variant="Halloween, lit")
    return it


keep(door_wreath())


def doormat() -> HI:
    it = HI("doormat_halloween", "Halloween doormat", (0.75, 0.45, 0.03))
    it.p("rbox", 0, 0, 0.75, 0.45, 0.0, 0.022, "#6b4f2e", round=0.2)
    for x in (-0.345, 0.345):
        it.box(x, 0, 0.03, 0.4, 0.019, 0.007, "#1c1a1f")
    for z in (-0.195, 0.195):
        it.box(0, z, 0.66, 0.03, 0.019, 0.007, "#1c1a1f")
    for x in (-0.31, 0.31):
        it.box(x, 0, 0.012, 0.37, 0.019, 0.007, PUMPKIN)
    for z in (-0.16, 0.16):
        it.box(0, z, 0.62, 0.012, 0.019, 0.007, PUMPKIN)
    # a pumpkin with a carved face, and a bat on each side
    pump = [(0.11 * math.cos(TAU * i / 14), 0.085 * math.sin(TAU * i / 14)) for i in range(14)]
    it.plate(pump, 0.02, 0.006, PUMPKIN)
    it.plate([(-0.012, -0.07), (0.02, -0.088), (0.012, -0.065)], 0.025, 0.004, STEM)
    it.plate([(-0.06, -0.015), (-0.02, -0.015), (-0.04, 0.025)], 0.0235, 0.004, "#14121a")
    it.plate([(0.02, -0.015), (0.06, -0.015), (0.04, 0.025)], 0.0235, 0.004, "#14121a")
    it.plate([(-0.05, 0.045), (0.05, 0.045), (0.035, 0.065), (-0.035, 0.065)], 0.0235, 0.004, "#14121a")
    for sx in (-1, 1):
        pts = [(sx * 0.24 + x * 0.06, y * 0.06) for x, y in bat_pts(0, 0, 1.0)]
        it.plate(pts, 0.02, 0.004, "#14121a")
    it.rect_symbol()
    it.finish(["doormat", "door mat", "welcome mat", "front door", "pumpkin", "bats"], ["hall", "porch"], family="halloween_mat", variant="Pumpkin and bats")
    return it


keep(doormat())


def lantern() -> HI:
    it = HI("lantern_candle_halloween", "Halloween lantern with candle", (0.18, 0.18, 0.36))
    it.box(0, 0, 0.17, 0.17, 0.0, 0.025, IRON)
    for sx in (-1, 1):
        for sz in (-1, 1):
            it.cyl(sx * 0.07, sz * 0.07, 0.014, 0.014, 0.025, 0.2, IRON)
    it.glow("box", "candle", 0, 0, 0.125, 0.125, 0.03, 0.19)
    it.cyl(0, 0, 0.04, 0.04, 0.03, 0.11, "#efe7d0")
    it.sphere(0, 0, 0.022, 0.022, 0.145, 0.04, "#ffe9a8", **bind("candle"))
    it.p("loft", 0, 0, 0.18, 0.18, 0.225, 0.045, IRON, tx=0.0, tz=0.0, tw=0.05, td=0.05)
    it.cyl(0, 0, 0.04, 0.04, 0.268, 0.012, IRON)
    it.poly(arc_band(0, 0.28, 0.07, 0.058, 0, 180, 7), 0, 0.01, IRON)
    it.circle_symbol(0.5)
    it.finish(["lantern", "candle", "led candle", "halloween lantern", "porch", "table"], ["porch", "garden", "hall", "living", "dining", "kids"], mount="surface",
              family="halloween_lantern", variant="Black metal, LED candle")
    return it


keep(lantern())


def candelabra() -> HI:
    it = HI("candelabra_halloween", "Gothic candelabra, five candles", (0.4, 0.12, 0.48))
    it.lathe(0, 0, 0.12, 0.12, 0.0, 0.04, IRON, [[1, 0], [1, 0.4], [0.5, 1], [0.2, 1]])
    it.lathe(0, 0, 0.04, 0.04, 0.03, 0.06, IRON, [[1, 0], [0.5, 0.5], [0.8, 1]])
    it.poly(arc_band(0, 0.25, 0.18, 0.165, 180, 360, 10), 0, 0.016, IRON)
    it.poly(arc_band(0, 0.25, 0.09, 0.075, 180, 360, 8), 0, 0.016, IRON)
    it.box(0, 0, 0.016, 0.016, 0.06, 0.2, IRON)
    for x, y, hgt in [(-0.173, 0.25, 0.14), (-0.083, 0.25, 0.17), (0.0, 0.26, 0.15), (0.083, 0.25, 0.17), (0.173, 0.25, 0.13)]:
        it.lathe(x, 0, 0.05, 0.05, y - 0.012, 0.02, IRON, [[0.5, 0], [1, 1]])
        it.cyl(x, 0, 0.026, 0.026, y + 0.008, hgt, "#e8e0cc")
        it.sphere(x + 0.008, 0.012, 0.012, 0.012, y + 0.008 + hgt * 0.45, 0.04, "#e8e0cc")
        it.glow("sphere", "candle", x, 0, 0.018, 0.018, y + 0.008 + hgt, 0.045)
    it.rect_symbol(False)
    it.finish(["candelabra", "candles", "gothic", "led candles", "table", "mantel"], ["living", "dining", "hall", "porch", "kids"], mount="surface", family="halloween_candles",
              variant="Candelabra, five candles")
    return it


keep(candelabra())

# ----------------------------------------------------------------------------- window silhouettes


def window_silhouette(kind: str) -> HI:
    it = HI(f"window_silhouette_{kind}", "Window silhouette, " + ("bats" if kind == "bats" else "witch on a broom"), (0.7, 0.04, 0.6))
    zf, black = 0.012, "#0f0d14"
    if kind == "bats":
        it.glow("cyl", "orange", 0.08, -0.005, 0.34, 0.012, 0.13, 0.34, axis="z")
        for x, y, s in [(-0.18, 0.38, 0.09), (0.02, 0.3, 0.075), (0.2, 0.42, 0.1), (-0.04, 0.47, 0.06), (0.24, 0.18, 0.06)]:
            it.poly(bat_pts(x, y, s), zf, 0.012, black)
    else:
        it.glow("cyl", "orange", 0.1, -0.005, 0.4, 0.012, 0.12, 0.4, axis="z")
        it.poly(bar(-0.3, 0.27, 0.22, 0.33, 0.016), zf, 0.012, black)
        it.poly([(-0.2, 0.265), (-0.33, 0.2), (-0.32, 0.28), (-0.335, 0.34), (-0.2, 0.285)], zf, 0.012, black)
        it.poly([(-0.04, 0.3), (-0.02, 0.4), (0.06, 0.44), (0.12, 0.4), (0.12, 0.32), (0.05, 0.29)], zf, 0.012, black)
        it.poly([(-0.03, 0.38), (-0.17, 0.27), (-0.04, 0.27), (0.03, 0.31)], zf, 0.012, black)
        it.poly([(0.1, 0.37), (0.2, 0.33), (0.21, 0.36), (0.12, 0.41)], zf, 0.012, black)
        it.poly([(0.04, 0.3), (0.1, 0.3), (0.1, 0.25), (0.07, 0.24)], zf, 0.012, black)
        it.poly(circle_pts(0.08, 0.485, 0.037, 9), zf, 0.012, black)
        it.poly([(0.0, 0.505), (0.17, 0.505), (0.17, 0.515), (0.0, 0.515)], zf, 0.012, black)
        it.poly([(0.03, 0.515), (0.14, 0.515), (0.105, 0.55), (-0.02, 0.585), (0.02, 0.545)], zf, 0.012, black)
        it.poly([(0.11, 0.49), (0.15, 0.475), (0.112, 0.468)], zf, 0.012, black)
        it.poly(bat_pts(-0.25, 0.47, 0.06), zf, 0.012, black)
    it.finish(["window silhouette", "light up window", "window decoration", "moon", "bats" if kind == "bats" else "witch"], ["living", "hall", "kids", "bedroom", "dining"], mount="wall", wall_y=1.0,
              family="halloween_window", variant="Bats and moon" if kind == "bats" else "Witch on a broom")
    return it


keep(window_silhouette("bats"))
keep(window_silhouette("witch"))

# ----------------------------------------------------------------------------- sweets and the hat


def sweet_bowl() -> HI:
    it = HI("sweet_bowl_halloween", "Sweet bowl, trick or treat", (0.3, 0.3, 0.16))
    it.lathe(0, 0, 0.3, 0.3, 0.0, 0.11, "#1c1a1f", [[0.5, 0], [0.8, 0.2], [1, 0.8], [1, 1], [0.9, 1], [0.78, 0.65]])
    it.lathe(0, 0, 0.3, 0.3, 0.095, 0.02, PUMPKIN, [[1, 0], [1, 1], [0.9, 1], [0.9, 0]])
    cols = ["#e8312a", "#f0b429", "#7a3fb0", "#2fa84f", "#ff7a1a", "#f4efe2", "#d62b8a"]
    n = 0
    for ring, (rad, y, count) in enumerate([(0.09, 0.075, 7), (0.05, 0.1, 5), (0.0, 0.12, 1), (0.12, 0.095, 5)]):
        for j in range(count):
            a = TAU * j / count + ring
            x, z = rad * math.cos(a), rad * math.sin(a)
            col = cols[n % len(cols)]
            n += 1
            if n % 3 == 0:
                it.sphere(x, z, 0.04, 0.03, y, 0.03, col)
                it.box(x, z, 0.012, 0.045, y + 0.007, 0.016, col, rot=round(math.degrees(a) % 180, 1))
            else:
                it.sphere(x, z, 0.038, 0.038, y, 0.036, col)
    it.circle_symbol(0.5)
    it.finish(["sweet bowl", "trick or treat", "candy bowl", "sweets", "treats", "doorstep"], ["porch", "hall", "living", "dining", "kitchen", "kids"], mount="surface",
              family="halloween_bowl", variant="Trick or treat")
    return it


keep(sweet_bowl())


def witch_hat_stand() -> HI:
    it = HI("witch_hat_stand", "Witch's hat on a stand", (0.34, 0.34, 0.6))
    it.lathe(0, 0, 0.2, 0.2, 0.0, 0.03, IRON, [[1, 0], [1, 0.5], [0.4, 1], [0.15, 1]])
    it.cyl(0, 0, 0.025, 0.025, 0.03, 0.24, IRON)
    it.sphere(0, 0, 0.12, 0.12, 0.2, 0.11, "#3a3340")
    it.lathe(0, 0, 0.34, 0.34, 0.22, 0.03, "#1a1620", [[1, 0.3], [1, 1], [0.9, 1], [0.5, 0.55], [0.5, 0]])
    it.lathe(0, 0, 0.2, 0.2, 0.235, 0.2, "#1a1620", [[1, 0], [0.95, 0.4], [0.7, 0.75], [0.5, 1]])
    it.lathe(0.02, -0.02, 0.12, 0.12, 0.42, 0.14, "#1a1620", [[1, 0], [0.7, 0.5], [0.35, 1]])
    it.lathe(0.06, -0.05, 0.05, 0.05, 0.54, 0.06, "#1a1620", [[1, 0], [0.5, 0.6], [0.0, 1]])
    it.lathe(0, 0, 0.205, 0.205, 0.255, 0.04, "#6f3fa8", [[1, 0], [1, 1], [0.95, 1], [0.95, 0]])
    it.box(0, 0.103, 0.05, 0.012, 0.26, 0.04, "#d4a72c")
    it.box(0, 0.108, 0.03, 0.01, 0.27, 0.02, "#1a1620")
    it.circle_symbol(0.5)
    it.finish(["witch hat", "hat", "witch", "hat stand", "costume", "mantel"], ["hall", "living", "porch", "kids", "bedroom"], mount="surface", family="halloween_hat", variant="Witch's hat on a stand")
    return it


keep(witch_hat_stand())


def main() -> None:
    items = []
    for it in ITEMS:
        if not it.meta:
            raise SystemExit(f"{it.id} has no finish()")
        items.append(it)
    write_pack(PACK, "Halloween", "Jack-o'-lanterns with carved faces that glow from inside, pumpkins, gourds and hay, spooky string lights, bat garland, "
               "cobwebs, a hanging ghost, gravestones, skeletons, a glowing cauldron, inflatables, a wreath, lanterns, window silhouettes and a witch's hat. "
               "Own designs. Best shown in October.", items,
               release=2, release_note="Release 2: the carved faces light up bright on an unlit skin, the cobweb under a 2.5 m ceiling, "
               "the inflatable pumpkin on its base (#611).")


if __name__ == "__main__":
    main()
