"""Sockets, switches, outdoor connectors and smart modules for the pack amluto.electrical: our own designs, true sizes.

`socket_items()`, `heavy_items()`, `switch_items()`, `smart_items()` and `world_items()` give the models. Everything here is measured in
millimetres on a face: u to the right, v up, n out of it (the wall is n = 0). `done` turns that into the item's box.
"""

from __future__ import annotations

from collections.abc import Iterable
import math

from gen_electric_leads import ribbons, smooth
from pack_builder import Item, let_recolour

Pt = tuple[float, float]

WHITE = "white"
PALE, SHADE, GAP = "#f1f1eb", "#d9d9d2", "#b9bab4"  # inserts, the floor of a recess, the gap round a rocker
HOLE, BLACK, CHARCOAL, SLATE = "#26272a", "#1f2124", "#35383c", "#5a6067"
STEEL, CHROME, BRASS, COPPER = "#b4b8ba", "#c9ced2", "#c39a45", "#b8733a"
GREY, GREY2 = "#c3c8ca", "#9aa1a6"
RED, NEON, BLUE, GREEN, YELLOW, AMBER = "#cf2f27", "#ff4a35", "#1f5fae", "#3fbf5f", "#f0c020", "#ffb040"
WIRE_BROWN, WIRE_BLUE, WIRE_GREEN = "#7a4a2a", "#2f6fc4", "#4f9a3f"

SWITCHES = ["switch", "light", "input_boolean", "binary_sensor"]


# ------------------------------------------------------------------------------------------------- outlines


def arc(cx: float, cy: float, r: float, a0: float, a1: float, n: int) -> list[Pt]:
    return [
        (cx + r * math.cos(math.radians(a0 + (a1 - a0) * i / (n - 1))), cy + r * math.sin(math.radians(a0 + (a1 - a0) * i / (n - 1))))
        for i in range(n)
    ]


def rounded(u: float, v: float, w: float, h: float, r: float, n: int = 4) -> list[Pt]:
    a, b = w / 2 - r, h / 2 - r
    out: list[Pt] = []
    for sx, sy, start in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)):
        out += arc(u + sx * a, v + sy * b, r, start, start + 90, n)
    # an oval's straight sides have no length: drop the doubled points
    return [p for i, p in enumerate(out) if math.dist(p, out[i - 1]) > 1e-6]


def line(pts: list[Pt], t: float) -> list[Pt]:
    """A line of up to 12 points as an outline `t` thick, with proper corners."""
    up: list[Pt] = []
    down: list[Pt] = []
    for i, p in enumerate(pts):
        dirs = []
        for a, b in ((i - 1, i), (i, i + 1)):
            if a >= 0 and b < len(pts):
                d = math.dist(pts[a], pts[b])
                dirs.append(((pts[b][0] - pts[a][0]) / d, (pts[b][1] - pts[a][1]) / d))
        nx, ny = -sum(d[1] for d in dirs), sum(d[0] for d in dirs)
        ln = math.hypot(nx, ny) or 1
        nx, ny = nx / ln, ny / ln
        k = t / 2 / max(0.4, -dirs[0][1] * nx + dirs[0][0] * ny)
        up.append((p[0] + nx * k, p[1] + ny * k))
        down.append((p[0] - nx * k, p[1] - ny * k))
    return up + down[::-1]


def bow(p0: Pt, p1: Pt, p2: Pt, p3: Pt, n: int = 10) -> list[Pt]:
    """A soft curve through space for a cable."""
    out = []
    for i in range(n):
        t = i / (n - 1)
        a, b, c, d = (1 - t) ** 3, 3 * t * (1 - t) ** 2, 3 * t * t * (1 - t), t**3
        out.append((a * p0[0] + b * p1[0] + c * p2[0] + d * p3[0], a * p0[1] + b * p1[1] + c * p2[1] + d * p3[1]))
    return out


# ------------------------------------------------------------------------------------------------- the model


class E(Item):
    """An item drawn on faces, in millimetres. `on(...)` sets the face that the next parts lie on."""

    def __init__(self, item_id: str, name: str, group: str = "tech", mount: str = "wall", wall_y: float = 0.3) -> None:
        super().__init__(item_id, name, (0.01, 0.01, 0.01), group)
        self.rec: list[tuple] = []
        self.face, self.o = "front", (0.0, 0.0, 0.0)
        self.slots: list[dict] = []
        self.plug_at = 0.0  # where the plug of an extension strip lies
        self.mount, self.wall_y = mount, wall_y

    def on(self, face: str = "front", x: float = 0, y: float = 0, z: float = 0) -> None:
        """The face the parts lie on: "front" (+z), "up", "right" (+x) or "left" (-x), its middle at (x, y, z)."""
        self.face, self.o = face, (x, y, z)

    def raw(self, shape: str, x: float, y: float, z: float, w: float, h: float, d: float, color: str, **kw) -> None:
        """A part by the middle of its foot (x, z), its bottom y and its size."""
        assert min(w, h, d) > 0, f"{self.id}: {shape} {w} {h} {d}"
        self.rec.append((shape, x / 1000, z / 1000, w / 1000, d / 1000, y / 1000, h / 1000, color, kw))

    def _box(self, shape: str, u: float, v: float, w: float, h: float, n0: float, n1: float, color: str, **kw) -> None:
        (ox, oy, oz), t, m = self.o, n1 - n0, (n0 + n1) / 2
        if self.face == "front":
            self.raw(shape, ox + u, oy + v - h / 2, oz + m, w, h, t, color, **kw)
        elif self.face == "up":
            self.raw(shape, ox + u, oy + n0, oz - v, w, t, h, color, **kw)
        else:
            s = 1 if self.face == "right" else -1
            self.raw(shape, ox + s * m, oy + v - h / 2, oz - s * u, t, h, w, color, **kw)

    def _poly(self, axis: str, pts: list[Pt], at: float, thick: float, color: str, **kw) -> None:
        assert 3 <= len(pts) <= 24, f"{self.id}: {len(pts)} outline points"
        a, c = [q[0] for q in pts], [q[1] for q in pts]
        sa, sc = max(a) - min(a), max(c) - min(c)
        ma, mc = (max(a) + min(a)) / 2, (max(c) + min(c)) / 2
        fr = [[round((u - ma) / sa, 4), round((v - mc) / sc, 4)] for u, v in pts]
        if axis == "x":
            self.raw("poly", at, mc - sc / 2, ma, thick, sc, sa, color, axis="x", pts=fr, **kw)
        elif axis == "z":
            self.raw("poly", ma, mc - sc / 2, at, sa, sc, thick, color, axis="z", pts=fr, **kw)
        else:
            self.raw("poly", ma, at - thick / 2, mc, sa, thick, sc, color, pts=fr, **kw)

    # -- shapes on the face

    def bx(self, u, v, w, h, n0, n1, color, **kw):
        self._box("box", u, v, w, h, n0, n1, color, **kw)

    def rb(self, u, v, w, h, n0, n1, color, r=0.2, **kw):
        self._box("rbox", u, v, w, h, n0, n1, color, round=r, **kw)

    def dome(self, u, v, w, h, n0, n1, color, **kw):
        self._box("sphere", u, v, w, h, n0, n1, color, **kw)

    def out(self, pts: Iterable[Pt], n0: float, n1: float, color: str, **kw):
        """An outline on the face, from n0 to n1."""
        pts, (ox, oy, oz), t, m = list(pts), self.o, n1 - n0, (n0 + n1) / 2
        if self.face == "front":
            self._poly("z", [(ox + u, oy + v) for u, v in pts], oz + m, t, color, **kw)
        elif self.face == "up":
            self._poly("y", [(ox + u, oz - v) for u, v in pts], oy + m, t, color, **kw)
        else:
            s = 1 if self.face == "right" else -1
            self._poly("x", [(oz - s * u, oy + v) for u, v in pts], ox + s * m, t, color, **kw)

    def side(self, u: float, width: float, pts: Iterable[Pt], color: str, **kw):
        """A side view of (n, v) points, pushed across the face."""
        pts, (ox, oy, oz) = list(pts), self.o
        if self.face == "front":
            self._poly("x", [(oz + n, oy + v) for n, v in pts], ox + u, width, color, **kw)
        elif self.face == "up":
            self._poly("x", [(oz - v, oy + n) for n, v in pts], ox + u, width, color, **kw)
        else:
            s = 1 if self.face == "right" else -1
            self._poly("z", [(ox + s * n, oy + v) for n, v in pts], oz - s * u, width, color, **kw)

    def slab(self, u, v, w, h, n0, n1, color, r=3.0, n=4, **kw):
        self.out(rounded(u, v, w, h, r, n), n0, n1, color, **kw)

    def disc(self, u, v, dia, n0, n1, color, n=20, **kw):
        self.out(arc(u, v, dia / 2, 0, 360 - 360 / n, n), n0, n1, color, **kw)

    def cap(self, u, v, dia, n0, high, color, k=5, **kw):
        """A smooth dome of `k` steps."""
        for i in range(k):
            a = math.radians(90 * (i + 0.5) / k)
            self.disc(u, v, dia * math.cos(math.radians(90 * i / k)), n0 + high * i / k - (0.5 if i else 0), n0 + high * math.sin(a) + high * 0.5 / k, color, 24, **kw)

    def hoop(self, u, v, dia, inner, n0, n1, color, **kw):
        """A round ring in two halves, smooth enough for a large one."""
        for s in (0, 180):
            self.out(arc(u, v, dia / 2, s + 90, s + 270, 12) + arc(u, v, inner / 2, s + 270, s + 90, 12), n0, n1, color, **kw)

    def rim(self, u, v, w, h, t, n0, n1, color, r=3.0, n=3, **kw):
        """A rectangular frame with rounded outer corners, `t` wide."""
        o = rounded(u, v, w, h, r, n)
        a, b = w / 2 - t, h / 2 - t
        self.out([*o, o[0], (u + a, v), (u + a, v - b), (u - a, v - b), (u - a, v + b), (u + a, v + b), (u + a, v)], n0, n1, color, **kw)

    def holed(self, u, v, w, h, hole: list[Pt], n0, n1, color, r=0.0, **kw):
        """A plate with a hole that is the same left and right. `hole` is its left half, from the bottom to the top."""
        for s in (1, -1):
            corners = [(-w / 2, h / 2), (-w / 2, -h / 2)] if not r else [*arc(-w / 2 + r, h / 2 - r, r, 90, 180, 3), *arc(-w / 2 + r, -h / 2 + r, r, 180, 270, 3)]
            pts = [(0, h / 2), *corners, (0, -h / 2), *hole]
            self.out([(u + s * a, v + b) for a, b in pts], n0, n1, color, **kw)

    def slot(self, sid: str, name: str, kind: str = "glow", domains: list[str] | None = None) -> str:
        s: dict = {"id": sid, "kind": kind, "name": {"en": name}}
        if kind == "glow":
            s["domains"] = domains or SWITCHES
        self.slots.append(s)
        return sid

    def plan_part(self, v: float, height: float, pts: Iterable[Pt]) -> None:
        """A part of the second white seen from above: (u, n) points, `height` high (a rocker that leans to one side)."""
        ox, oy, oz = self.o
        self._poly("y", [(ox + u, oz + n) for u, n in pts], oy + v, height, PALE, finish="white")

    # -- the end

    def done(self, tags: list[str], rooms: list[str] | None = None, *, electric: bool = True, roles: dict | None = None,
             names: dict | None = None, auto: bool = False, **meta) -> E:
        lo = [1e9] * 3
        hi = [-1e9] * 3
        for _, x, z, w, d, y, h, _, kw in self.rec:
            if kw.get("rot"):
                c, s = abs(math.cos(math.radians(kw["rot"]))), abs(math.sin(math.radians(kw["rot"])))
                w, d = w * c + d * s, w * s + d * c
            spans = [((x - w / 2, x + w / 2), (y, y + h), (z - d / 2, z + d / 2))]
            if "tx" in kw:  # the top of a loft
                tx, tz, tw, td = kw["tx"], kw["tz"], kw["tw"], kw["td"]
                spans.append(((tx - tw / 2, tx + tw / 2), (y, y + h), (tz - td / 2, tz + td / 2)))
            for span in spans:
                for i, (a, b) in enumerate(span):
                    lo[i], hi[i] = min(lo[i], a), max(hi[i], b)
        if self.mount == "wall":
            assert abs(lo[2]) < 1e-6, f"{self.id}: its back is at {lo[2] * 1000:.2f} mm"
        elif self.mount != "ceiling":
            assert abs(lo[1]) < 1e-6, f"{self.id}: its foot is at {lo[1] * 1000:.2f} mm"
        self.W, self.H, self.D = (max(0.01, math.ceil((b - a) * 1000 - 1e-6) / 1000) for a, b in zip(lo, hi, strict=True))
        dx, dz = -(lo[0] + hi[0]) / 2, -lo[2] - self.D / 2 if self.mount == "wall" else -(lo[2] + hi[2]) / 2
        dy = self.H - hi[1] if self.mount == "ceiling" else -lo[1]
        for shape, x, z, w, d, y, h, color, kw in self.rec:
            if "tx" in kw:
                kw = {**kw, "tx": kw["tx"] + dx, "tz": kw["tz"] + dz}
            Item.p(self, shape, x + dx, z + dz, w, d, max(0.0, y + dy), h, color, **kw)
        self.meta = {"room": rooms or [], "tags": tags}
        if self.mount != "floor":
            self.meta["mount"] = self.mount
        if self.mount == "wall":
            self.meta["wall_y"] = self.wall_y
        if electric:
            self.meta["electric"] = True
        if self.slots:
            self.meta["slots"] = self.slots
        self.meta.update(meta)
        if roles or auto:
            let_recolour(self, roles, names)
        elif any(WHITE in (p["color"], p.get("finish")) for p in self.parts):
            self.meta["role_names"] = names or {"white": "main"}
        if not self.symbol:
            self.rect_symbol(False)
        return self


# ------------------------------------------------------------------------------------------------- faces of the world


def pale(it: E, shape: str, *a, **kw) -> None:
    """A part of the second white, which follows the main colour of the item."""
    getattr(it, shape)(*a, PALE, finish="white", **kw)


def screw(it: E, u: float, v: float, n: float, color: str = CHROME, d: float = 5.5) -> None:
    it.disc(u, v, d, n - 1, n + 0.9, color, 12)
    it.bx(u, v, d * 0.72, 1.0, n, n + 1.7, SLATE)


def uk(it: E, u: float, v: float, n: float, color: str = HOLE) -> None:
    """Three rectangular slots, the earth on top; (u, v) is the middle of the three."""
    it.bx(u, v + 11.1, 4.6, 8.6, n - 1, n + 1, color)
    for s in (-1, 1):
        it.bx(u + s * 11.1, v - 11.1, 7.2, 4.6, n - 1, n + 1, color)


def rocker(it: E, u: float, v: float, w: float, h: float, n: float, slot: str | None, color: str = PALE, neon: bool = True, gap: str = GAP) -> None:
    """A British rocker: its lower end is pressed in while it is on; a small neon above it lights."""
    it.bx(u, v, w + 1.8, h + 1.8, n - 1, n + 0.8, gap)
    bind = {"bind": {"slot": slot, "kind": "open", "hinge": "bottom", "amount": 9}} if slot else {}
    fin = {"finish": "white"} if color == PALE else {}
    it.side(u, w, [(n - 4, -h / 2 + v), (n + 3, -h / 2 + v), (n + 3.2, -h / 2 + v + 1.5), (n + 1.5, v + h / 2), (n - 4, v + h / 2)], color, **fin, **bind)
    if slot and neon:
        it.slab(u, v + h / 2 + 4, w * 0.62, 2.4, n - 1, n + 1.2, NEON, 1.1, 3, bind={"slot": slot, "kind": "glow"})


def well(it: E, u: float, v: float, w: float, h: float, n: float, kind: str = "de", deep: float = 10, dia: float = 41, color: str = PALE,
         floor: str = SHADE, r: float = 0.0, round_out: float = 0) -> None:
    """A Schuko, French, Danish or combined Italian outlet: a round recess with its contacts. `n` is the front, the insert is w by h."""
    b = n - deep
    fin = {"finish": "white"} if color == PALE else {}
    if round_out:
        it.hoop(u, v, round_out, dia, b, n, color, **fin)
    else:
        it.holed(u, v, w, h, arc(0, 0, dia / 2, 270, 90, 14), b, n, color, r, **fin)
    it.disc(u, v, dia + 2, b, b + 1.6, floor, 24)
    f = b + 1.6
    for s in (-1, 1):
        it.disc(u + s * 9.5, v, 5.6, f - 1, f + 1, HOLE, 12)
    if kind in ("de", "it"):
        for s in (-1, 1):
            it.bx(u, v + s * (dia / 2 - 1.6), 5, 3.6, f - 1, n - 1.6, STEEL)
    if kind == "fr":
        it.disc(u, v + 11.5, 5, f - 1, n + 1, CHROME, 12)
    if kind == "it":
        it.disc(u, v, 5.6, f - 1, f + 1, HOLE, 12)
    if kind == "dk":
        it.out([(u - 5.2, v - 9.5), (u + 5.2, v - 9.5), *arc(u, v - 9.5, 5.2, 0, -180, 8)[1:-1]], f - 1, f + 1, HOLE)


def euro_frame(it: E, gangs: int, n: float = 9, size: float = 81, cell: float = 55.6, color: str = WHITE, r: float = 4, vertical: bool = False) -> list[float]:
    """A frame with square openings, 71 mm apart; gives the middles of the openings."""
    pitch = 71
    long = size + pitch * (gangs - 1)
    t = (size - cell) / 2
    mids = [pitch * (i - (gangs - 1) / 2) for i in range(gangs)]

    def put(pts: list[Pt]) -> None:
        it.out([(-b, a) for a, b in pts] if vertical else pts, 0, n, color)

    a, b = long / 2, size / 2
    put([*arc(a - r, b - r, r, 0, 90, 4), *arc(-a + r, b - r, r, 90, 180, 4), (-a, b - t), (a, b - t)])
    put([*arc(-a + r, -b + r, r, 180, 270, 4), *arc(a - r, -b + r, r, 270, 360, 4), (a, -b + t), (-a, -b + t)])
    edges = [(-a, -a + t), (a - t, a)] + [(m + cell / 2, m + pitch - cell / 2) for m in mids[:-1]]
    for e0, e1 in edges:
        put([(e0, -b + t), (e1, -b + t), (e1, b - t), (e0, b - t)])
    return mids[::-1] if vertical else mids


def led(it: E, u: float, v: float, n: float, slot: str, color: str = GREEN, d: float = 2.6, kind: str = "blink") -> None:
    it.disc(u, v, d, n - 1, n + 0.9, color, 10, bind={"slot": slot, "kind": kind})


def usb_a(it: E, u: float, v: float, n: float) -> None:
    it.bx(u, v, 14.4, 7, n - 1, n + 0.8, STEEL)
    it.bx(u, v, 12.4, 5, n - 1, n + 1.5, HOLE)
    it.bx(u, v + 0.9, 10, 1.7, n - 1, n + 2.1, "#e8e8e4")


def usb_c(it: E, u: float, v: float, n: float) -> None:
    it.slab(u, v, 11, 5, n - 1, n + 0.8, STEEL, 2.4)
    it.slab(u, v, 9, 3.2, n - 1, n + 1.5, HOLE, 1.55)


def us_face(it: E, u: float, v: float, n: float) -> None:
    """Two upright blades, the left one longer, and the round earth below."""
    it.bx(u - 6.4, v + 3.6, 2.4, 9, n - 1, n + 1, HOLE)
    it.bx(u + 6.4, v + 3.6, 2.4, 7, n - 1, n + 1, HOLE)
    it.out([(u - 2.7, v - 9.6), (u + 2.7, v - 9.6), *arc(u, v - 7, 2.7, 0, 180, 8)], n - 1, n + 1, HOLE)


def au_face(it: E, u: float, v: float, n: float, earth_up: bool = False, high: float = 1, color: str = HOLE) -> None:
    """Two slanted blades and an upright earth below them, 120 degrees apart (AS/NZS 3112). China turns it upside down."""
    k = -1 if earth_up else 1
    v += 2 * k
    for s in (-1, 1):
        it.out(line([(u + s * 8.86, v + k * 0.5), (u + s * 4.86, v + k * 7.42)], 2.3), n - 1, n + high, color)
    it.bx(u, v - k * 10.3, 2.3, 8, n - 1, n + high * (1.12 if high > 2 else 1), color)


def it_face(it: E, u: float, v: float, n: float) -> None:
    """Three holes in a row, each made for the thin and the thick pin."""
    for k in (-1, 0, 1):
        it.slab(u, v + k * 11.2, 5.2, 8 if k else 7, n - 1, n + 1, HOLE, 2.5)


def swiss(it: E, u: float, v: float, w: float, h: float, n: float, deep: float = 7, hexa: tuple[float, float] = (18, 9)) -> None:
    """A six-sided recess with three holes, the middle one set lower."""
    a, b = hexa
    pale(it, "holed", u, v, w, h, [(0, -b), (-a * 0.6, -b), (-a, 0), (-a * 0.6, b), (0, b)], n - deep, n)
    f = n - deep + 1.6
    it.bx(u, v, 2 * a + 1, 2 * b + 1, n - deep, f, SHADE)
    for du, dv in ((-9.5, 1.6), (9.5, 1.6), (0, -3.4)):
        it.disc(u + du, v + dv, 5, f - 1, f + 1, HOLE, 12)


GLYPHS: dict[str, list[list[Pt]]] = {
    "1": [[(0.6, 0), (0.6, 2)]],
    "2": [[(0, 2), (1, 2), (1, 1), (0, 1), (0, 0), (1, 0)]],
    "h": [[(0, 2), (0, 0)], [(0.1, 1.1), (0.9, 1.1), (0.9, 0)]],
    "k": [[(0, 2), (0, 0)], [(0.85, 1.4), (0.12, 0.7), (0.9, 0)]],
    "W": [[(0, 2), (0.25, 0), (0.55, 1.3), (0.85, 0), (1.1, 2)]],
}


def bolt(it: E, u: float, v: float, h: float, n: float, color: str, **kw) -> None:
    """A lightning bolt, `h` high."""
    k = h / 2
    it.out([(u + a * k, v + b * k) for a, b in ((0.2, 1), (-0.55, -0.15), (-0.05, -0.15), (-0.2, -1), (0.55, 0.15), (0.05, 0.15))], n - 1, n + 0.8, color, **kw)


def bars(it: E, u: float, v: float, h: float, n: float, color: str, **kw) -> None:
    """Three rising bars, `h` high: a display that shows no figure of its own."""
    for i in range(3):
        k = h * (0.45 + 0.275 * i)
        it.bx(u + (i - 1) * h * 0.42, v - h / 2 + k / 2, h * 0.26, k, n - 1, n + 0.8, color, **kw)


def digits(it: E, text: str, u: float, v: float, h: float, n: float, color: str, **kw) -> None:
    """Letters on a display or a sign, centred at (u, v), `h` high."""
    k, step = h / 2, h / 2 * 1.65
    for i, ch in enumerate(text):
        x = u + (i - (len(text) - 1) / 2) * step - k / 2
        for g in GLYPHS.get(ch, []):
            it.out(line([(x + a * k, v - h / 2 + b * k) for a, b in g], h * 0.13), n - 1, n + 0.8, color, **kw)


# ------------------------------------------------------------------------------------------------- wall sockets

ROOMS = ["living", "bedroom", "kitchen", "office"]
OUT = ["outlet", "power point", "mains"]


def uk_double(item_id: str, name: str, plate: str, look: str, tags: list[str], usb: bool = False) -> E:
    it = E(item_id, name)
    n = 9 if look == "white" else 6
    rock = {"white": PALE, "steel": "#c8cccd", "black": "#2c2e31"}[look]
    hole = HOLE if look != "black" else "#0b0c0d"
    if look == "white":
        it.slab(0, 0, 146, 86, 0, 7, plate, 5)
        pale(it, "slab", 0, 0, 142, 82, 6, n, r=4)  # light in every look, so that the holes show
    else:
        it.slab(0, 0, 146, 86, 0, n - 2.5, plate, 3)
        it.slab(0, 0, 143.4, 83.4, n - 3, n, plate, 2.4)
    if look == "steel":  # black inserts in a metal plate
        for s in (-1, 1):
            it.slab(s * 40, -11, 41, 43, n - 1, n + 0.9, BLACK, 4)
    if look == "black":
        for s in (-1, 1):
            it.rim(s * 40, -11, 43, 45, 1.2, n - 1, n + 1, "#46494e", 4)
    f = n + (0.9 if look == "steel" else 0)
    for s, sid, label in ((-1, "left", "Left socket"), (1, "right", "Right socket")):
        slot = it.slot(sid, label)
        uk(it, s * 40, -11, f, hole if look != "steel" else "#54595e")
        rocker(it, s * 14, 23, 11, 18, n, slot, rock, gap={"white": GAP, "steel": BLACK, "black": "#54585e"}[look])
        screw(it, s * 60.3, 24 if look == "black" else 26, n, {"white": CHROME, "steel": "#d5d9db", "black": "#4c5055"}[look])
    if usb:
        usb_a(it, 0, -8, n)
        usb_c(it, 0, -21, n)
        it.slab(0, -31, 7, 2.4, n - 1, n + 1, "#58b7ff", 1.1, 3, bind={"slot": it.slot("usb", "USB ports"), "kind": "glow"})
    if look == "white":
        return it.done(tags, ROOMS)
    return it.done(tags, ROOMS, roles={"body": {plate}}, names={"body": "main"})


def schuko(item_id: str, name: str, gangs: int, kind: str, tags: list[str], vertical: bool = False) -> E:
    it = E(item_id, name)
    mids = euro_frame(it, gangs, vertical=vertical)
    labels = {1: [], 2: ["Left socket", "Right socket"], 3: ["Left socket", "Middle socket", "Right socket"]}[gangs]
    for i, m in enumerate(mids):
        u, v = (0, m) if vertical else (m, 0)
        well(it, u, v, 55, 55, 11, kind)
        if labels:
            led(it, u + 23.5, v - 23.5, 11, it.slot(f"socket_{i + 1}", labels[i], "status"))
    return it.done(tags, ROOMS)


def socket_items() -> list[E]:
    items: list[E] = []

    it = E("socket_uk_single", "UK single socket")
    it.slab(0, 0, 86, 86, 0, 7, WHITE, 5)
    pale(it, "slab", 0, 0, 82, 82, 6, 9, r=4)
    uk(it, 0, -13, 9)
    rocker(it, 19, 22, 11, 18, 9, it.slot("on", "Socket"))
    for s in (-1, 1):
        screw(it, s * 30.1, 0, 9)
    items.append(it.done([*OUT, "13 amp"], ROOMS))

    items.append(uk_double("socket_uk_double", "UK double socket", WHITE, "white", [*OUT, "twin"]))
    items.append(uk_double("socket_uk_double_usb", "UK double socket with USB", WHITE, "white", [*OUT, "phone charger"], usb=True))
    items.append(uk_double("socket_uk_double_steel", "UK double socket, brushed steel", STEEL, "steel", [*OUT, "metal"]))
    items.append(uk_double("socket_uk_double_black", "UK double socket, black", "#232528", "black", [*OUT, "matt"]))

    it = E("socket_uk_shaver", "UK shaver socket", wall_y=1.35)
    it.slab(0, 0, 146, 86, 0, 8, WHITE, 6)
    it.slab(0, 0, 141, 81, 7, 11, WHITE, 5)
    it.slab(0, -9, 118, 38, 10, 12.5, SHADE, 8)
    slot = it.slot("on", "Shaver socket")
    for s in (-1, 1):
        pale(it, "slab", s * 29, -9, 46, 30, 12, 15, r=6)
        for k in (-1, 1):  # a round pin or a flat blade
            it.disc(s * 29 + k * 7.6, -9, 6, 14, 16, HOLE, 12)
            it.bx(s * 29 + k * 7.6, -9, 2.4, 10, 14, 16.2, HOLE)
        screw(it, s * 60.3, 26, 11)
    # a razor: its handle and head
    it.out(line([(-9, 17), (5, 27)], 3), 10, 12, SLATE)
    it.out(line([(0, 34), (10, 20)], 3.6), 10, 12.4, SLATE)
    led(it, 28, 25, 11, slot, NEON, 4, "glow")
    items.append(it.done(["bathroom outlet", "razor", "toothbrush charger", "110 volt"], ["bath", "ensuite"]))

    it = E("socket_uk_cooker", "UK cooker switch with a socket", wall_y=1.1)
    it.slab(0, 0, 146, 86, 0, 8, WHITE, 5)
    pale(it, "slab", 0, 0, 142, 82, 7, 10, r=4)
    a, b = it.slot("cooker", "Cooker"), it.slot("socket", "Socket")
    it.slab(-38, -2, 34, 52, 9, 11.5, SHADE, 4)
    rocker(it, -38, -2, 25, 43, 11.5, a, RED, neon=False)
    it.bx(-38, 13, 3, 9, 11, 14.2, "#f4f4f0", bind={"slot": a, "kind": "open", "hinge": "bottom", "amount": 9})
    it.slab(-38, 32, 14, 4.4, 9, 11.5, NEON, 2, bind={"slot": a, "kind": "glow"})
    uk(it, 34, -13, 10)
    rocker(it, 17, 20, 11, 18, 10, b)
    for s in (-1, 1):
        screw(it, s * 60.3 + (4 if s > 0 else -4), 0, 10)
    items.append(it.done(["oven isolator", "45 amp", "hob", "outlet"], ["kitchen"]))

    it = E("socket_uk_fused_spur", "UK switched fused spur")
    it.slab(0, 0, 86, 86, 0, 7, WHITE, 5)
    it.slab(0, 0, 82, 82, 6, 9, WHITE, 4)
    rocker(it, 16, 13, 13, 24, 9, it.slot("on", "Connected appliance"))
    it.bx(-15, 12, 17, 31, 8, 10, GAP)
    pale(it, "slab", -15, 12, 15, 29, 9, 12.5, r=2)
    it.bx(-15, 12, 8, 2, 12, 13.4, SLATE)
    it.bx(-15, 21, 5, 1.6, 12, 13.2, SLATE)
    for s in (-1, 1):
        screw(it, s * 30.1, -8, 9)
    it.disc(0, -26, 13, 8, 11, SHADE)  # where the flex comes out
    it.disc(0, -26, 8, 10, 12, HOLE, 14)
    items.append(it.done(["fused connection unit", "fcu", "boiler", "towel rail"], ["kitchen", "bath", "utility"]))

    it = E("socket_uk_round_pin", "UK round-pin lamp socket")
    it.slab(0, 0, 86, 86, 0, 7, WHITE, 5)
    it.slab(0, 0, 82, 82, 6, 9, WHITE, 4)
    pale(it, "disc", 0, -2, 46, 8, 11, n=24)
    it.disc(0, 9, 7.4, 10, 12, HOLE, 14)
    for s in (-1, 1):
        it.disc(s * 9.5, -10, 6, 10, 12, HOLE, 14)
        screw(it, s * 30.1, 0, 9)
    items.append(it.done(["5 amp", "lighting circuit", "outlet", "table lamp"], ["living", "bedroom"]))

    items.append(schuko("socket_schuko_single", "Schuko socket, single", 1, "de", ["outlet", "german", "type f", "european"]))
    items.append(schuko("socket_schuko_double", "Schuko socket, double", 2, "de", ["outlet", "german", "type f", "european"]))
    items.append(schuko("socket_schuko_triple", "Schuko socket, triple frame", 3, "de", ["outlet", "german", "type f", "european"]))

    it = E("socket_schuko_lid", "Schuko socket with a lid")
    euro_frame(it, 1)
    well(it, 0, 0, 55, 55, 11)
    a = math.radians(24)  # the lid stands open
    top, z = 24, 11
    c, s = math.cos(a), math.sin(a)
    lid = [(z, top), (z + 52 * c, top + 52 * s), (z + 52 * c - 3 * s, top + 52 * s + 3 * c), (z - 3 * s, top + 3 * c)]
    it.side(0, 53, lid, PALE, finish="white")
    it.side(0, 40, [(z + 6 * c + 1.5 * s, top + 6 * s - 1.5 * c), (z + 46 * c + 1.5 * s, top + 46 * s - 1.5 * c), (z + 46 * c, top + 46 * s), (z + 6 * c, top + 6 * s)], SHADE)
    it.raw("cyl", 0, top - 1.5, z + 1, 50, 5, 5, WHITE, axis="x")
    items.append(it.done(["outlet", "german", "hinged cover", "splash proof"], ["bath", "utility", "kitchen"]))

    it = E("socket_schuko_usb", "Schuko socket with USB")
    euro_frame(it, 1)
    well(it, 0, 3, 55, 49, 11, dia=40)
    pale(it, "bx", 0, -24.5, 55, 6, 0, 11)
    slot = it.slot("usb", "USB ports", "status")
    for s in (-1, 1):
        usb_c(it, s * 13, -23.2, 11)
    led(it, 0, -23.2, 11, slot, d=2.4)
    items.append(it.done(["outlet", "german", "phone charger", "type f"], ROOMS))

    items.append(schuko("socket_french_single", "French socket, single", 1, "fr", ["outlet", "type e", "earth pin", "belgian"]))
    items.append(schuko("socket_french_double", "French socket, double", 2, "fr", ["outlet", "type e", "earth pin", "belgian"]))

    it = E("socket_italian_3", "Italian socket, three modules")
    it.slab(0, 0, 120, 80, 0, 6, WHITE, 8)
    it.slab(0, 0, 116, 76, 5, 8.5, WHITE, 7)
    it.slab(0, 0, 70.5, 47.5, 7, 9.3, GAP, 1.5)
    for m, sid, label in ((-23, "left", "Left socket"), (0, "middle", "Middle socket")):
        pale(it, "slab", m, 0, 22, 45, 8, 11, r=1.2)
        it_face(it, m, 0, 11)
        led(it, m + 7.6, -18.6, 11, it.slot(sid, label, "status"), d=2.2)
    slot = it.slot("switch", "Switch", "power")
    it.side(23, 22, [(5, -22.5), (10, -22.5), (12.5, 22.5), (5, 22.5)], PALE, finish="white", bind={"slot": slot, "kind": "tilt", "amount": 6})
    items.append(it.done(["outlet", "type l", "bipasso", "rocker"], ROOMS))

    it = E("socket_italian_wide", "Italian socket, wide combined plate")
    it.slab(0, 0, 184, 80, 0, 6, WHITE, 8)
    it.slab(0, 0, 180, 76, 5, 8, WHITE, 7)
    it.slab(0, 0, 140, 47.5, 7, 8.8, GAP, 1.5)
    well(it, -46, 0, 45.4, 45, 14, "it", 6, 38)
    led(it, -26.4, -19.4, 14, it.slot("round", "Round socket", "status"), d=2.2)
    for m, sid, label in ((-11.6, "left", "Left socket"), (11.4, "right", "Right socket")):
        pale(it, "slab", m, 0, 22, 45, 8, 11, r=1.2)
        it_face(it, m, 0, 11)
        led(it, m + 7.6, -18.6, 11, it.slot(sid, label, "status"), d=2.2)
    pale(it, "slab", 34.4, 0, 22, 45, 8, 11, r=1.2)
    usb_a(it, 34.4, 8, 11)
    usb_c(it, 34.4, -8, 11)
    it.side(57.4, 22, [(5, -22.5), (10, -22.5), (12.5, 22.5), (5, 22.5)], PALE, finish="white",
            bind={"slot": it.slot("switch", "Switch", "power"), "kind": "tilt", "amount": 6})
    items.append(it.done(["outlet", "type l", "schuko", "usb"], ROOMS))

    it = E("socket_swiss_single", "Swiss socket, single")
    it.rim(0, 0, 86, 86, 12, 0, 8, WHITE, 4)
    swiss(it, 0, 0, 61, 61, 10)
    items.append(it.done(["outlet", "type j", "switzerland", "liechtenstein"], ROOMS))

    it = E("socket_swiss_triple", "Swiss socket, triple")
    it.rim(0, 0, 86, 86, 10, 0, 8, WHITE, 4)
    for i, (v, label) in enumerate(((21.6, "Top socket"), (0, "Middle socket"), (-21.6, "Bottom socket"))):
        swiss(it, 0, v, 65, 21.6, 10, hexa=(17.5, 8.6))
        led(it, 27, v, 10, it.slot(f"socket_{i + 1}", label, "status"))
    items.append(it.done(["outlet", "type j", "switzerland", "three way"], ROOMS))

    it = E("socket_danish_single", "Danish socket, single")
    it.rim(0, 0, 80, 80, 13, 0, 9, WHITE, 9)
    well(it, 0, 0, 53.6, 53.6, 11, "dk", 5, 40)
    items.append(it.done(["outlet", "type k", "denmark", "half round earth"], ROOMS))

    it = E("socket_danish_double", "Danish socket, double with a switch")
    it.slab(0, 0, 80, 138, 0, 7, WHITE, 9)
    for v, sid, label in ((22, "top", "Top socket"), (-32, "bottom", "Bottom socket")):
        well(it, 0, v, 54, 52, 12, "dk", 6, 40)
        led(it, 22.5, v - 21.5, 12, it.slot(sid, label, "status"))
    it.bx(0, 57, 55, 15.6, 6, 8, GAP)
    slot = it.slot("switch", "Switch", "power")
    it.side(0, 53, [(4, 50), (10, 50), (12.5, 64), (4, 64)], PALE, finish="white", bind={"slot": slot, "kind": "tilt", "amount": 14})
    it.bx(-19, 53, 3, 1.4, 9, 11.4, NEON)
    items.append(it.done(["outlet", "type k", "denmark", "rocker"], ROOMS))

    it = E("socket_us_duplex", "US duplex socket")
    it.slab(0, 0, 70, 114, 0, 4, WHITE, 4)
    it.slab(0, 0, 66, 110, 3, 6, WHITE, 3)
    for v, sid, label in ((19.5, "top", "Top socket"), (-19.5, "bottom", "Bottom socket")):
        r = 17.2
        q = math.degrees(math.asin(14 / r))
        it.out([(a, b + v) for a, b in [*arc(0, 0, r, -q, q, 9), *arc(0, 0, r, 180 - q, 180 + q, 9)]], 5, 8.5, PALE, finish="white")
        us_face(it, 0, v, 8.5)
        led(it, 12.8, v - 6, 8.5, it.slot(sid, label, "status"), d=2)
    screw(it, 0, 0, 6)
    items.append(it.done(["outlet", "receptacle", "nema", "american"], ROOMS))

    it = E("socket_us_gfci", "US duplex socket with GFCI", wall_y=1.1)
    it.slab(0, 0, 70, 114, 0, 4, WHITE, 4)
    it.slab(0, 0, 66, 110, 3, 6, WHITE, 3)
    it.bx(0, 0, 35, 69, 5, 7, GAP)
    pale(it, "slab", 0, 0, 33, 67, 6, 9.5, r=1.5)
    for v in (20.5, -20.5):
        us_face(it, 0, v, 9.5)
    it.slab(-6.5, 0, 11, 7, 9, 12, BLACK, 1)
    it.slab(6.5, 0, 11, 7, 9, 12, RED, 1)
    led(it, 13.2, -8, 9.5, it.slot("on", "Socket", "status"), d=2.6)
    for v in (48, -48):
        screw(it, 0, v, 6)
    items.append(it.done(["outlet", "receptacle", "ground fault", "test and reset"], ["kitchen", "bath", "garage"]))

    it = E("socket_us_usb", "US duplex socket with USB")
    it.slab(0, 0, 70, 114, 0, 4, WHITE, 4)
    it.slab(0, 0, 66, 110, 3, 6, WHITE, 3)
    it.bx(0, 0, 35, 69, 5, 7, GAP)
    pale(it, "slab", 0, 0, 33, 67, 6, 9.5, r=1.5)
    for v in (21.5, -21.5):
        us_face(it, 0, v, 9.5)
    usb_a(it, 0, 4.4, 9.5)
    usb_c(it, 0, -4.6, 9.5)
    led(it, 12.2, 0, 9.5, it.slot("usb", "USB ports", "status"), "#58b7ff", 2.4)
    items.append(it.done(["outlet", "receptacle", "phone charger", "nema"], ROOMS))

    it = E("socket_australian_double", "Australian double socket")
    it.slab(0, 0, 116, 73, 0, 5, WHITE, 4)
    pale(it, "slab", 0, 0, 112, 69, 4, 8, r=3)
    for s, sid, label in ((-1, "left", "Left socket"), (1, "right", "Right socket")):
        au_face(it, s * 28, -8, 8)
        rocker(it, s * 44, 20, 9, 14, 8, it.slot(sid, label))
    items.append(it.done(["outlet", "type i", "new zealand", "power point"], ROOMS))

    it = E("socket_floor_box", "Floor box with four sockets", mount="floor")
    slot = it.slot("on", "Sockets", "status")
    it.on("up")
    for u, v, w, h in ((0, 116, 260, 28), (0, -116, 260, 28), (-116, 0, 28, 204), (116, 0, 28, 204)):
        it.bx(u, v, w, h, 0, 26, STEEL)
    it.bx(0, 0, 206, 206, 0, 5, CHARCOAL)
    for v in (48, -40):
        it.slab(0, v, 180, 74, 4, 16, "#eceae4", 4)
        for s in (-1, 1):
            uk(it, s * 42, v, 16)
    it.bx(0, 4, 180, 8, 4, 14, SLATE)
    led(it, 0, 48, 16, slot, d=5)
    # the lid with its carpet, open at the back
    it.on("front", 0, 27, -101)
    a = math.radians(72)
    c, s = -math.cos(a), math.sin(a)
    it.side(0, 200, [(0, 0), (190 * c, 190 * s), (190 * c - 5 * s, 190 * s + 5 * c), (-5 * s, 5 * c)], STEEL)
    it.side(0, 178, [(12 * c + 2 * s, 12 * s - 2 * c), (180 * c + 2 * s, 180 * s - 2 * c), (180 * c, 180 * s), (12 * c, 12 * s)], "#4a5058", finish="fabric")
    it.raw("cyl", 0, 21, -101, 196, 10, 10, GREY2, axis="x")
    items.append(it.done(["outlet", "in-floor", "cable exit", "13 amp"], ["office", "living", "study"], roles={"body": {STEEL}, "fabric": {"#4a5058"}}, names={"body": "main", "fabric": "fabric"}))

    it = E("socket_popup_worktop", "Pop-up worktop socket", mount="surface")
    slot = it.slot("on", "Sockets", "glow")
    it.on("up")
    it.disc(0, 0, 98, 0, 4, STEEL, 24)
    flat = 24
    q = math.degrees(math.acos(flat / 38))
    body = arc(0, 0, 38, -90 + q, 270 - q, 22)
    it.out(body, 3, 214, WHITE)
    it.disc(0, 0, 86, 213, 221, STEEL, 24)
    it.disc(0, 0, 78, 220, 223, CHARCOAL, 24)
    it.on("front", 0, 0, flat)
    for v in (52, 108):
        pale(it, "slab", 0, v, 50, 48, -1, 3, r=5)
        uk(it, 0, v, 3)
    it.slab(0, 157, 50, 26, -1, 3, CHARCOAL, 4)
    usb_a(it, -10, 157, 3)
    usb_c(it, 11, 157, 3)
    it.slab(0, 196, 40, 4, -1, 2, "#58b7ff", 1.8, bind={"slot": slot, "kind": "glow"})
    items.append(it.done(["outlet", "kitchen island", "retractable", "tower"], ["kitchen", "office"]))

    it = E("socket_desk_clamp", "Desk clamp socket", wall_y=0.65)
    slot = it.slot("on", "Sockets", "glow")
    it.on("front", 0, 0, 0)
    L = 300
    it.bx(0, 60, L, 58, 2, 40, CHARCOAL)
    for s in (-1, 1):
        it.slab(s * (L / 2 - 3), 60, 12, 62, 0, 53, BLACK, 5)
        # the clamp: round the back edge of the desk, with its screw
        it.side(s * 105, 26, [(0, 32), (0, -36), (52, -36), (52, -29), (7, -29), (7, 25), (52, 25), (52, 32)], STEEL)
        it.raw("cyl", s * 105, -52, 36, 9, 44, 9, GREY2)
        it.raw("cyl", s * 105, -10, 36, 22, 5, 22, BLACK)
        it.raw("cyl", s * 105, -60, 36, 26, 10, 26, BLACK)
    for u in (-101, -45):
        well(it, u, 60, 56, 58, 50, deep=11, color="#3f4348", floor="#2f3236", dia=41)
    it.bx(56, 60, 146, 58, 39, 50, "#3f4348")
    for u in (12, 38):
        usb_a(it, u, 60, 50)
    usb_c(it, 62, 60, 50)
    it.rim(101, 60, 30, 38, 3, 49, 52, SLATE, 4)
    it.side(101, 22, [(45, 45), (51, 45), (54.5, 75), (45, 75)], RED, bind={"slot": slot, "kind": "glow"})
    items.append(it.done(["outlet", "power bar", "home office", "schuko"], ["office", "study"], roles={"body": {CHARCOAL, "#3f4348"}}, names={"body": "main"}))

    it = E("socket_under_cabinet", "Under-cabinet socket strip", wall_y=1.32)
    slot = it.slot("on", "Sockets", "glow")
    it.side(0, 470, [(0, -32), (40, -32), (40, 32), (28, 42), (0, 42)], WHITE)
    for s in (-1, 1):
        it.side(s * 240, 12, [(0, -34), (49, -34), (53, -30), (53, 32), (31, 45), (0, 45)], GREY)
    for u in (-188, -118, -48):
        well(it, u, 0, 70, 64, 51, deep=12)
    pale(it, "bx", 111, 0, 248, 64, 39, 51)
    usb_a(it, 36, 0, 51)
    usb_c(it, 62, 0, 51)
    it.slab(108, 0, 34, 34, 50, 53, GAP, 5)
    it.disc(108, 0, 24, 52, 56, NEON, 20, bind={"slot": slot, "kind": "glow"})
    for u in (150, 160, 170, 180, 190, 200):
        it.bx(u, 0, 3.4, 34, 50, 52, GREY)
    items.append(it.done(["outlet", "worktop lighting", "schuko", "power bar"], ["kitchen", "utility"]))
    return items


# ------------------------------------------------------------------------------------------------- outdoor and heavy


def cee(it: E, u: float, v: float, n: float, dia: float, pins: int, color: str, deep: float = 34, lid: bool = True) -> None:
    """An industrial socket that looks out of the face at n: a coloured collar round a dark face, its lid standing open."""
    f = n + deep
    it.disc(u, v, dia + 14, n - 1, n + 6, color, 24)
    it.hoop(u, v, dia, dia - 9, n + 5, f, color)
    it.disc(u, v, dia - 8, n + 5, n + 13, CHARCOAL, 24)
    r = dia * 0.27
    for k in range(pins):
        a = math.radians(-90 + 360 / pins * k)
        it.disc(u + r * math.cos(a), v + r * math.sin(a), dia * (0.15 if k == 0 else 0.115), n + 12, n + 14.2, "#0e0f10", 12)
    it.bx(u, v - dia / 2 + 6.5, 6, 4, n + 12, f - 2, color)  # the key at the earth
    if lid:
        top = v + dia / 2
        it.bx(u, top + 4, dia * 0.5, 9, n + 4, f + 3, color)
        face, o = it.face, it.o
        assert face == "front"
        it.on("up", o[0] + u, o[1] + top + 7, o[2] + f + dia / 2 - 1)
        it.disc(0, 0, dia + 4, 0, 6, color, 24)
        it.on("up", o[0] + u, o[1] + top + 7, o[2] + f + dia / 2 - 1)
        it.disc(0, 0, dia - 10, -3, 1, SLATE, 24)
        it.bx(0, -dia / 2 - 3, dia * 0.3, 9, 0, 5, color)
        it.on(face, *o)


def corner_screws(it: E, w: float, h: float, n: float, color: str = SLATE, d: float = 7) -> None:
    for sx in (-1, 1):
        for sy in (-1, 1):
            it.disc(sx * w / 2, sy * h / 2, d, n - 1, n + 1, color, 12)


def flap(it: E, u: float, v: float, w: float, reach: float, n: float, up: float, color: str, thick: float = 4, lip: float = 9) -> None:
    """A lid hinged at (u, v), standing open by `up` degrees above the level, with a rim along its edge."""
    c, s = math.cos(math.radians(up)), math.sin(math.radians(up))
    pts = [(n, v), (n + reach * c, v + reach * s), (n + reach * c + lip * s, v + reach * s - lip * c)]
    pts += [(n + (reach - thick) * c + lip * s, v + (reach - thick) * s - lip * c), (n + (reach - thick) * c + thick * s, v + (reach - thick) * s - thick * c), (n + thick * s, v - thick * c)]
    it.side(u, w, pts, color)


def heavy_items() -> list[E]:
    items: list[E] = []
    out_rooms = ["garden", "terrace", "garage", "balcony"]

    it = E("socket_uk_outdoor", "UK outdoor double socket, IP66", wall_y=0.5)
    it.slab(0, 0, 206, 150, 0, 42, "#aab1b5", 10)
    it.slab(0, 0, 198, 142, 41, 46, "#8d959a", 8)
    corner_screws(it, 178, 124, 46)
    for s, sid, label in ((-1, "left", "Left socket"), (1, "right", "Right socket")):
        it.slab(s * 47, -4, 84, 92, 45, 48, "#e8e8e3", 5)
        uk(it, s * 47, -17, 48)
        rocker(it, s * 47 + 19, 25, 12, 19, 48, it.slot(sid, label), "#d8dad6")
        it.raw("cyl", s * 47, 48, 51, 82, 9, 9, SLATE, axis="x")
    # the left lid stands open, the right one is shut and clear
    flap(it, -47, 53, 84, 98, 52, 16, "#707a80", 3, 22)
    it.bx(47, -1, 86, 100, 60, 63, "glass")
    it.rim(47, -1, 88, 102, 4, 45, 64, "#707a80", 6)
    it.slab(47, -55, 30, 9, 45, 66, "#707a80", 3)
    for s in (-1, 1):  # cable glands
        it.raw("cyl", s * 47, -90, 22, 20, 16, 20, SLATE)
    items.append(it.done(["garden outlet", "weatherproof", "mains", "patio"], out_rooms, roles={"body": {"#aab1b5"}, "accent": {"#8d959a", "#707a80"}}, names={"body": "main", "accent": "second"}))

    it = E("socket_schuko_outdoor", "Schuko outdoor double socket", wall_y=0.5)
    it.slab(0, 0, 78, 152, 0, 38, "#6b7278", 7)
    for v, sid, label in ((36, "top", "Top socket"), (-36, "bottom", "Bottom socket")):
        led(it, 31, v - 31, 44, it.slot(sid, label, "status"), d=3)
    it.slab(31, 5, 8, 8, 37, 44, "#545b61", 2)
    it.slab(31, -67, 8, 8, 37, 44, "#545b61", 2)
    well(it, 0, 36, 66, 64, 50, deep=13, color="#7c848a", floor="#4a5056", r=5)
    it.raw("cyl", 0, 66, 46, 60, 9, 9, "#545b61", axis="x")
    flap(it, 0, 73, 66, 66, 46, 20, "#545b61", 4, 8)
    it.slab(0, -36, 66, 64, 37, 52, "#7c848a", 6)
    it.slab(0, -36, 62, 60, 51, 57, "#545b61", 8)
    it.slab(0, -62, 24, 8, 51, 61, "#7c848a", 3)
    it.disc(0, -34, 32, 56, 58.5, "#646b71", 24)
    it.raw("cyl", 0, -10, 52, 60, 8, 8, "#545b61", axis="x")
    it.raw("cyl", 0, -92, 19, 20, 18, 20, "#545b61")
    items.append(it.done(["garden outlet", "weatherproof", "german", "ip54"], out_rooms, roles={"body": {"#6b7278", "#7c848a"}, "accent": {"#545b61"}}, names={"body": "main", "accent": "second"}))

    it = E("socket_post_outdoor", "Outdoor socket post, round steel", "outdoor", mount="floor")
    it.on("up")
    it.disc(0, 0, 160, 0, 6, STEEL, 24)
    for a in (45, 135, 225, 315):
        it.disc(66 * math.cos(math.radians(a)), 66 * math.sin(math.radians(a)), 11, 5, 11, SLATE, 6)
    it.disc(0, 0, 104, 5, 392, STEEL, 24)
    it.disc(0, 0, 112, 391, 399, CHARCOAL, 24)
    it.disc(0, 0, 112, 412, 420, STEEL, 24)
    slot = it.slot("sockets", "Sockets")
    it.disc(0, 0, 92, 398, 413, "#ffe2b0", 24, bind={"slot": slot, "kind": "glow"})
    it.on("front", 0, 0, 40)
    for v in (315, 225):
        it.slab(0, v, 74, 78, 0, 22, CHARCOAL, 8)
    well(it, 0, 315, 66, 68, 34, deep=13, color=CHARCOAL, floor="#4a5056", r=5)
    it.raw("cyl", 0, 347, 70, 60, 8, 8, BLACK, axis="x")
    flap(it, 0, 354, 66, 64, 30, 22, "#4a4f54", 4, 8)
    it.slab(0, 225, 66, 68, 21, 34, "#4a4f54", 8)
    it.slab(0, 198, 24, 8, 33, 38, CHARCOAL, 3)
    it.disc(0, 228, 34, 33, 36, "#5a6066", 24)
    items.append(it.done(["garden outlet", "bollard", "pedestal", "schuko"], ["garden", "terrace"], roles={"body": {STEEL}}, names={"body": "main"}))

    it = E("socket_rock_garden", "Garden socket in a rock", "outdoor", mount="floor")
    rock, rock2, rock3 = "#8c8780", "#7a756e", "#9c978f"
    it.raw("shell", 12, 0, -10, 330, 190, 250, rock, side=[[0, 0, 0.4], [0.12, 0, 0.82], [0.4, 0, 1], [0.7, 0, 0.95], [0.92, 0, 0.82], [1, 0, 0.72]],
           plan=[[0, 0.6], [0.2, 0.92], [0.55, 1], [0.85, 0.88], [1, 0.78]], round=0.35, taper=0.7)
    it.raw("shell", -92, 0, -52, 220, 262, 210, rock2, rot=18, side=[[0, 0, 0.45], [0.2, 0, 0.9], [0.5, 0, 1], [0.8, 0, 0.8], [1, 0, 0.5]],
           plan=[[0, 0.55], [0.3, 1], [0.7, 0.95], [1, 0.6]], round=0.3, taper=0.5)
    it.raw("shell", 128, 0, -64, 190, 128, 200, rock3, rot=-24, side=[[0, 0, 0.4], [0.3, 0, 0.95], [0.6, 0, 1], [1, 0, 0.5]],
           plan=[[0, 0.5], [0.4, 1], [0.75, 0.9], [1, 0.5]], round=0.3, taper=0.6)
    slot = it.slot("sockets", "Sockets", "status")
    it.on("front", 0, 0, 100)
    it.slab(0, 72, 156, 92, -8, 17, CHARCOAL, 8)
    for u in (-36, 36):
        well(it, u, 69, 68, 70, 28, deep=12, color="#4a4f54", floor="#5a6066", r=5)
    it.slab(0, 110, 144, 12, 16, 26, "#4a4f54", 3)
    flap(it, 0, 122, 152, 84, 14, 26, rock2, 6, 12)
    led(it, 0, 110, 26, slot, d=5)
    items.append(it.done(["outlet", "stone", "hidden", "pond pump"], ["garden", "terrace"], roles={"body": {rock, rock2, rock3}}, names={"body": "main"}))

    it = E("camping_hookup_post", "Camping hook-up post", "outdoor", mount="floor")
    body, dark = "#3f6b52", "#2c4c3a"
    it.raw("box", 0, 0, 0, 260, 20, 220, "#a5a8a6")
    it.raw("box", 0, 19, 0, 210, 921, 160, body)
    it.on("front", 0, 0, 0)
    it.side(0, 236, [(-96, 939), (98, 939), (98, 962), (-96, 1010)], dark)
    it.on("front", 0, 0, 80)
    it.slab(0, 560, 184, 176, -1, 4, dark, 8)
    a, b = it.slot("left", "Left pitch"), it.slot("right", "Right pitch")
    for s in (-1, 1):
        cee(it, s * 46, 545, 4, 62, 3, BLUE, 30)
    # the breakers behind a clear flap and the two lamps
    it.slab(0, 730, 168, 90, -1, 5, "#e2e3df", 5)
    for i, u in enumerate((-54, -36, 36, 54)):
        it.bx(u, 728, 16, 52, 4, 14, "#f4f4f0")
        it.bx(u, 733, 7, 15, 13, 21, CHARCOAL if i % 2 else BLUE)
    it.bx(0, 730, 162, 84, 26, 28, "glass")
    it.rim(0, 730, 172, 94, 5, 4, 29, SLATE, 5)
    for s, slot in ((-1, a), (1, b)):
        it.disc(s * 46, 815, 17, -1, 3, SLATE, 16)
        it.dome(s * 46, 815, 13, 13, -2, 9, GREEN, bind={"slot": slot, "kind": "blink"})
    it.slab(0, 882, 70, 60, -1, 3, "#f3f2ea", 5)
    digits(it, "12", 0, 882, 34, 3, CHARCOAL)
    it.out([(5, 432), (-15, 398), (-2, 398), (-7, 372), (15, 408), (2, 408)], -1, 2.5, YELLOW)
    it.slab(0, 230, 150, 210, -1, 3, dark, 6)
    it.disc(56, 230, 14, 2, 6, CHROME, 16)
    items.append(it.done(["caravan", "motorhome", "pitch", "marina"], ["garden", "carport"], roles={"body": {body}, "accent": {dark}}, names={"body": "main", "accent": "second"}))

    def industrial(item_id: str, name: str, dia: float, pins: int, color: str, big: bool, tags: list[str]) -> None:
        it = E(item_id, name, "energy", wall_y=1.1)
        w, h = (150, 240) if big else (100, 128)
        slot = it.slot("on", "Socket", "status")
        it.slab(0, 0, w, h, 0, 56, GREY, 9)
        it.slab(0, 0, w - 10, h - 10, 55, 62, "#dfe2e2", 7)
        corner_screws(it, w - 24, h - 24, 62)
        v = -44 if big else -8
        cee(it, 0, v, 62, dia, pins, color)
        if big:  # the interlocked switch, turned on
            it.disc(0, 74, 62, 61, 66, YELLOW, 24)
            it.disc(0, 74, 48, 65, 74, RED, 24)
            it.slab(0, 74, 15, 56, 73, 88, RED, 5)
            it.bx(0, 94, 3, 10, 87, 89.5, "#f4f4f0")
            led(it, 52, 74, 62, slot, d=9)
        else:
            led(it, w / 2 - 14, h / 2 - 28, 62, slot, d=6)
        it.raw("cyl", 0, h / 2 - 1, 28, 27, 12, 27, SLATE)
        it.raw("cyl", 0, h / 2 + 10, 28, 20, 12, 20, SLATE)
        items.append(it.done([*tags, "industrial"] + (["cee"] if pins == 5 else []), ["garage", "workshop", "garden"], roles={"body": {GREY, "#dfe2e2"}}, names={"body": "case"}))

    industrial("socket_cee_blue_16", "Blue CEE socket, 16 A", 58, 3, BLUE, False, ["caravan", "single phase"])
    industrial("socket_cee_blue_32", "Blue CEE socket, 32 A", 74, 3, BLUE, True, ["car charging", "interlocked"])
    industrial("socket_cee_red_16", "Red three-phase socket, 16 A", 68, 5, RED, False, ["workshop machine", "400 volt"])
    industrial("socket_cee_red_32", "Red three-phase socket, 32 A", 82, 5, RED, True, ["car charging", "400 volt"])

    it = E("three_phase_wall_board", "Three-phase wall board", "energy", wall_y=1.0)
    it.slab(0, 0, 330, 470, 0, 90, CHARCOAL, 16)
    it.slab(0, 0, 306, 446, 89, 98, YELLOW, 12)
    it.slab(0, 148, 250, 96, 97, 101, BLACK, 5)
    for u, w in ((-60, 64), (8, 64), (69, 42)):
        it.bx(u, 144, w, 60, 100, 110, "#ecece8")
        it.bx(u, 150, w - 8, 11, 109, 117, SLATE)
    it.bx(0, 148, 240, 86, 124, 127, "glass")
    it.rim(0, 148, 254, 100, 8, 97, 128, BLACK, 6)
    for i, (u, label) in enumerate(((-78, "Left red socket"), (78, "Right red socket"))):
        cee(it, u, 22, 98, 64, 5, RED, 32)
        led(it, u, 82, 98, it.slot(f"red_{i + 1}", label, "status"), d=9)
    for u in (-76, 76):
        well(it, u, -110, 72, 72, 114, deep=17, color="#2b2d30", floor="#4a5056", r=5)
    led(it, 0, -165, 98, it.slot("schuko", "Schuko sockets", "status"), d=9)
    it.raw("cyl", 0, 234, 45, 44, 20, 44, BLACK)
    items.append(it.done(["cee", "distribution", "building site", "400 volt"], ["workshop", "garage", "shed"], roles={"body": {YELLOW}, "accent": {CHARCOAL}}, names={"body": "main", "accent": "second"}))

    it = E("cooker_connection_plate", "Cooker connection plate", wall_y=0.0)
    it.on("front", 0, 330, 0)
    it.slab(0, 0, 86, 86, 0, 8, WHITE, 5)
    pale(it, "slab", 0, 0, 82, 82, 7, 11, r=4)
    pale(it, "slab", 0, -21, 44, 28, 10, 22, r=8)
    for s in (-1, 1):
        screw(it, s * 30.1, 0, 11)
        screw(it, s * 13, -13, 22, d=4.4)
    it.out(line([(-11, 25), (11, 25)], 2.6), 10, 12, SLATE)  # a pan on a flame
    it.out([(-9, 8), (9, 8), (10, 19), (-10, 19)], 10, 12, SLATE)
    led(it, 27, 27, 11, it.slot("cooker", "Cooker"), NEON, 5, "glow")
    grey = "#d5d6d2"
    it.raw("cyl", 0, 24, 16, 13, 285, 13, grey)
    it.on("front")
    it.side(0, 13, line([(16, 26), (18, 16), (26, 8), (38, 6.6), (150, 6.6)], 13), grey)
    it.raw("box", 0, 0, 158, 30, 24, 34, SLATE)
    items.append(it.done(["oven", "hob", "45 amp", "outlet plate"], ["kitchen"]))

    it = E("switch_box_weatherproof", "Weatherproof switch box", wall_y=1.1)
    slot = it.slot("on", "Switch", "power")
    it.slab(0, 0, 72, 72, 0, 40, "#aab1b5", 8)
    it.slab(0, 0, 66, 66, 39, 46, "#c3c8ca", 6)
    it.rim(0, 0, 50, 54, 4, 45, 48, SLATE, 6)
    it.side(0, 41, [(40, -22.5), (49, -22.5), (54, 22.5), (40, 22.5)], "#8d959a", bind={"slot": slot, "kind": "tilt", "amount": 8})
    led(it, 0, -29.8, 46, it.slot("lamp", "Indicator light"), "#ffb040", 4, "glow")
    it.raw("cyl", 0, 35, 20, 25, 11, 25, SLATE)
    it.raw("cyl", 0, 45, 20, 18, 10, 18, SLATE)
    it.raw("cyl", 0, 54, 20, 12, 180, 12, "#c9cccb")
    for y in (90, 190):
        it.rb(0, y, 20, 14, 0, 28, "#8d959a", 0.25)
    items.append(it.done(["outdoor light", "ip55", "garage", "rocker"], ["garden", "garage", "shed", "cellar"], roles={"body": {"#aab1b5", "#c3c8ca"}, "accent": {"#8d959a"}}, names={"body": "main", "accent": "second"}))
    return items


# ------------------------------------------------------------------------------------------------- switches

LIGHT = ["light switch", "wall switch"]
LIVING = ["living", "bedroom", "hall", "kitchen"]


def tilting(it: E, u: float, v: float, w: float, h: float, n: float, slot: str, color: str = PALE, amount: float = 6, axis_gap: str | None = GAP) -> None:
    """A large rocker whose upper half goes in while it is on. `n` is its middle at rest."""
    if axis_gap:
        it.bx(u, v, w + 1.6, h + 1.6, n - 5, n - 2.4, axis_gap)
    k = h / 2 * math.tan(math.radians(amount / 2))
    fin = {"finish": "white"} if color == PALE else {}
    it.side(u, w, [(n - 5, v - h / 2), (n - k, v - h / 2), (n + 0.4, v), (n + k, v + h / 2), (n - 5, v + h / 2)], color, **fin,
            bind={"slot": slot, "kind": "tilt", "amount": amount, **({"piece": len(it.slots)} if len(it.slots) > 1 else {})})


def uk_plate(it: E, w: float = 86, h: float = 86, screws: bool = True) -> None:
    it.slab(0, 0, w, h, 0, 6, WHITE, 5)
    it.slab(0, 0, w - 4, h - 4, 5, 8, WHITE, 4)
    if screws:
        for s in (-1, 1):
            screw(it, s * 30.1, 0, 8)


def dial_marks(it: E, u: float, v: float, r: float, n: float, color: str, k: int = 9, a0: float = 225, a1: float = -45, size: float = 2) -> None:
    for i in range(k):
        a = math.radians(a0 + (a1 - a0) * i / (k - 1))
        it.disc(u + r * math.cos(a), v + r * math.sin(a), size, n - 1, n + 0.9, color, 8)


def switch_items() -> list[E]:
    items: list[E] = []

    gang = {1: [("on", "Light")], 2: [("left", "Left light"), ("right", "Right light")], 3: [("left", "Left light"), ("middle", "Middle light"), ("right", "Right light")]}
    for n, word in ((1, "one"), (2, "two"), (3, "three")):
        it = E(f"switch_uk_{n}_gang", f"UK light switch, {word} gang", wall_y=1.1)
        uk_plate(it)
        for i, (sid, label) in enumerate(gang[n]):
            rocker(it, (i - (n - 1) / 2) * 14.5, 0, 12.5, 25, 8, it.slot(sid, label, "power"), neon=False)
        items.append(it.done([*LIGHT, "rocker", "plate"], LIVING))

    it = E("switch_uk_toggle_brass", "UK toggle switch, brass", wall_y=1.1)
    it.slab(0, 0, 86, 86, 0, 3, BRASS, 5)
    it.rim(0, 0, 80, 80, 1.6, 2, 5.2, "#d8b366", 4)
    it.slab(0, 0, 76, 76, 2, 4.4, BRASS, 3)
    for s in (-1, 1):
        screw(it, s * 30.1, 0, 4.4, "#d8b366")
    it.disc(0, 0, 21, 3, 8, "#d8b366", 24)
    it.disc(0, 0, 16, 7, 11, BRASS, 6)
    it.disc(0, 0, 10, 10, 12.5, "#8a6a2c", 16)
    slot = it.slot("on", "Light", "power")
    # up when off, down when on: it turns about the front lower edge of its foot, which lies in the nut (a loft's foot
    # alone counts for the hinge, so the lever may reach past it)
    it.raw("loft", 0, -2.5, 8, 5, 15, 8, "#d8b366", tx=0.0, tz=0.0225, tw=0.0078, td=0.0105,
           bind={"slot": slot, "kind": "open", "hinge": "bottom", "amount": 84})
    items.append(it.done([*LIGHT, "dolly", "period"], LIVING, roles={"metal": {BRASS, "#d8b366"}}, names={"metal": "metal"}))

    it = E("switch_uk_dimmer", "UK rotary dimmer", wall_y=1.1)
    uk_plate(it)
    slot = it.slot("on", "Light")
    dial_marks(it, 0, 0, 23, 8, GREY2, 9)
    it.hoop(0, 0, 39, 34.5, 7, 9.6, AMBER, bind={"slot": slot, "kind": "glow"})
    pale(it, "disc", 0, 0, 34, 7, 13, n=24)
    pale(it, "disc", 0, 0, 30, 12, 25, n=24)
    it.disc(-7, 7, 4, 24, 26, SLATE, 12)
    items.append(it.done([*LIGHT, "knob", "brightness"], LIVING))

    it = E("switch_euro_single", "European rocker switch, single", wall_y=1.1)
    euro_frame(it, 1)
    tilting(it, 0, 0, 54, 54, 12.5, it.slot("on", "Light", "power"))
    items.append(it.done([*LIGHT, "german", "flat"], LIVING))

    it = E("switch_euro_double", "European rocker switch, double", wall_y=1.1)
    euro_frame(it, 1)
    a, b = it.slot("left", "Left light", "power"), it.slot("right", "Right light", "power")
    it.bx(0, 0, 55, 55, 6, 9.6, GAP)
    for s, slot in ((-1, a), (1, b)):
        k = 1.4
        it.side(s * 13.7, 26.6, [(7, -27), (12.5 - k, -27), (12.9, 0), (12.5 + k, 27), (7, 27)], PALE, finish="white",
                bind={"slot": slot, "kind": "tilt", "amount": 6})
        it.disc(s * 13.7, -20, 2.6, 10, 12.9, AMBER, 10, bind={"slot": slot, "kind": "tilt", "amount": 6})
    items.append(it.done([*LIGHT, "german", "series"], LIVING))

    it = E("switch_euro_four_way", "European rocker switches in a four-way frame", wall_y=1.1)
    mids = euro_frame(it, 4)
    for i, m in enumerate(mids[:3]):
        slot = it.slot(f"light_{i + 1}", ("First light", "Second light", "Third light")[i], "power")
        it.bx(m, 0, 55.4, 55.4, 6, 9.6, GAP)
        k = 1.4
        it.side(m, 54, [(7, -27), (12.5 - k, -27), (12.9, 0), (12.5 + k, 27), (7, 27)], PALE, finish="white",
                bind={"slot": slot, "kind": "tilt", "amount": 6})
    well(it, mids[3], 0, 55, 55, 11)
    led(it, mids[3] + 23.5, -23.5, 11, it.slot("socket", "Socket", "status"))
    items.append(it.done([*LIGHT, "german", "schuko"], LIVING))

    it = E("switch_bakelite_rotary", "Bakelite rotary switch", wall_y=1.2)
    bake, bake2 = "#3b2218", "#54321f"
    for d, a, b in ((74, 0, 12), (70, 11, 18), (62, 17, 24), (50, 23, 28.5)):
        it.disc(0, 0, d, a, b, bake, 24)
    it.hoop(0, 0, 58, 53, 23, 25.6, bake2)
    for s in (-1, 1):
        screw(it, s * 21, 0, 28.5, BRASS, 5)
    slot = it.slot("on", "Light", "power")
    it.disc(0, 0, 25, 27.5, 34, bake2, 24)
    it.disc(0, 0, 13, 33, 40, bake2, 16)
    # the wing knob, upright when off
    it.out([(-3.4, -15), (3.4, -15), (4.6, -8), (3.4, 0), (4.6, 8), (3.4, 15), (-3.4, 15), (-4.6, 8), (-3.4, 0), (-4.6, -8)], 36, 48, bake2)
    it.bx(0, 11, 1.8, 6, 47, 49.2, "#ece4d2")
    it.disc(0, 30, 5, 17, 25.4, "#c7402f", 12, bind={"slot": slot, "kind": "glow"})
    items.append(it.done([*LIGHT, "vintage", "turn switch"], ["hall", "living", "cellar"], roles={"body": {bake, bake2}}, names={"body": "main"}))

    def us_plate(it: E) -> None:
        it.slab(0, 0, 70, 114, 0, 4, WHITE, 4)
        it.slab(0, 0, 66, 110, 3, 6, WHITE, 3)

    it = E("switch_us_toggle", "US toggle switch", wall_y=1.1)
    us_plate(it)
    for v in (30, -30):
        screw(it, 0, v, 6)
    it.bx(0, 0, 11.6, 25.6, 5, 7, GAP)
    slot = it.slot("on", "Light", "power")
    pale(it, "slab", 0, 0, 9.8, 23.8, 6, 9, r=1.5)
    it.side(0, 7.6, line([(2.6, 5), (22.6, -5)], 6), PALE, finish="white", bind={"slot": slot, "kind": "tilt", "amount": 53})
    items.append(it.done([*LIGHT, "american", "lever"], LIVING))

    it = E("switch_us_paddle", "US paddle switch", wall_y=1.1)
    us_plate(it)
    for v in (48, -48):
        screw(it, 0, v, 6)
    it.bx(0, 0, 35, 69, 5, 7.4, GAP)
    pale(it, "rim", 0, 0, 33.4, 67.4, 2.2, 6, 9.4, r=1.5)
    slot = it.slot("on", "Light", "power")
    k = 2.2
    it.side(0, 28, [(4, -30.6), (10.6 - k, -30.6), (10.2, 0), (10.6 + k, 30.6), (4, 30.6)], PALE, finish="white", bind={"slot": slot, "kind": "tilt", "amount": 8})
    items.append(it.done([*LIGHT, "american", "decorator"], LIVING))

    it = E("switch_us_dimmer", "US dimmer with a slider", wall_y=1.1)
    us_plate(it)
    for v in (48, -48):
        screw(it, 0, v, 6)
    it.bx(0, 0, 35, 69, 5, 7.4, GAP)
    pale(it, "slab", 0, 0, 33, 67, 6, 9.6, r=1.5)
    slot = it.slot("on", "Light", "power")
    level = it.slot("level", "Brightness", "level")
    it.bx(-4.5, 0, 17, 58, 9, 10.4, GAP)
    it.side(-4.5, 15.4, [(8, -28), (10.4, -28), (12, 0), (13.4, 28), (8, 28)], PALE, finish="white", bind={"slot": slot, "kind": "tilt", "amount": 6})
    it.bx(10.6, 0, 3, 54, 9, 10.6, HOLE)
    it.bx(10.6, 0, 1.8, 52, 9.6, 11.4, AMBER, bind={"slot": level, "kind": "level"})
    pale(it, "slab", 10.6, 12, 8.4, 6, 9, 15.4, r=1)
    items.append(it.done([*LIGHT, "american", "brightness"], LIVING))

    it = E("switch_pull_cord", "Pull cord switch", mount="ceiling")
    slot = it.slot("on", "Light")
    it.on("up")
    it.raw("lathe", 0, 0, 0, 84, 34, 84, WHITE, profile=[[0, 0], [0.42, 0], [0.8, 0.22], [0.94, 0.5], [1, 0.9], [1, 1], [0, 1]])
    it.raw("lathe", 0, -11, 0, 22, 14, 22, SHADE, profile=[[0, 0], [0.35, 0], [0.7, 0.5], [1, 1], [0, 1]])
    it.disc(24, 0, 6, 3, 10, NEON, 12, bind={"slot": slot, "kind": "glow"})
    it.raw("cyl", 0, -700, 0, 2.6, 692, 2.6, "#e6e4da")
    for y in (-120, -330, -560):
        it.raw("sphere", 0, y, 0, 4.6, 4.6, 4.6, "#e6e4da")
    it.raw("lathe", 0, -745, 0, 21, 48, 21, WHITE, profile=[[0, 0], [0.6, 0], [0.95, 0.12], [1, 0.3], [0.62, 0.72], [0.3, 0.92], [0.22, 1], [0, 1]])
    it.raw("lathe", 0, -738, 0, 22, 5, 22, GREY2, profile=[[0, 0], [0.94, 0], [1, 0.5], [0.94, 1], [0, 1]])
    items.append(it.done(["light switch", "shower switch", "ceiling switch", "string"], ["bath", "ensuite", "cloakroom"]))

    it = E("switch_blind_up_down", "Blind switch, up and down", wall_y=1.1)
    euro_frame(it, 1)
    it.bx(0, 0, 55, 55, 6, 9.6, GAP)
    up, down = it.slot("up", "Blind goes up"), it.slot("down", "Blind goes down")
    for s, slot in ((1, up), (-1, down)):
        pale(it, "slab", 0, s * 13.8, 54, 26.4, 8, 13, r=1.5)
        it.out([(-7, s * 10.6), (7, s * 10.6), (0, s * 18.6)], 12, 14, SLATE)
        it.slab(20, s * 13.8, 2.6, 9, 12, 14, "#58b7ff", 1.2, 3, bind={"slot": slot, "kind": "glow"})
    items.append(it.done(["shutter", "curtain", "cover", "arrows"], LIVING))

    it = E("switch_fan_speed", "Fan speed switch", wall_y=1.1)
    uk_plate(it, screws=False)
    slot = it.slot("on", "Fan", "glow", ["fan", "switch", "input_boolean", "binary_sensor"])
    for i in range(4):  # the marks grow with the speed
        a = math.radians(205 - i * 76.7)
        it.disc(27 * math.cos(a), -5 + 27 * math.sin(a), 2.8 + i * 1.3, 7, 9, GREY2 if i == 0 else "#4c91c9", 12)
    pale(it, "disc", 0, -5, 40, 7, 12, n=24)
    pale(it, "disc", 0, -5, 33, 11, 22, n=24)
    it.out(line([(0, -5), (9.2, 8.2)], 3), 21, 23.4, "#4c91c9")
    for k in range(3):  # a small fan
        a = math.radians(90 + 120 * k)
        b = a + 0.95
        c, d = 28, 31
        it.out([(c, d), (c + 6.6 * math.cos(a), d + 6.6 * math.sin(a)), (c + 6.6 * math.cos(b), d + 6.6 * math.sin(b))], 7, 9, SLATE)
    it.disc(-29, 31, 4.6, 7, 9.2, "#58b7ff", 12, bind={"slot": slot, "kind": "glow"})
    items.append(it.done(["ventilator", "extractor", "rotary", "ceiling fan control"], ["bedroom", "bath", "living"]))

    it = E("switch_key_card", "Key card switch", wall_y=1.15)
    slot = it.slot("on", "Room power")
    uk_plate(it, screws=False)
    it.slab(0, -8, 66, 60, 7, 12, "#33373c", 5)
    it.slab(0, 9, 54, 72, 12, 14, "#2f6f9f", 4)  # the card
    it.bx(0, 32, 54, 9, 13, 14.8, "#e9c766")
    it.slab(-15, 20, 11, 9, 13, 14.8, "#d8b14c", 1.5)
    it.slab(0, -14, 66, 48, 13, 18, "#33373c", 5)
    it.out([(-8, 1), (8, 1), (0, -8)], 17, 19, "#c9ced2")
    it.slab(0, -27, 40, 4.4, 17, 19, "#58b7ff", 2, bind={"slot": slot, "kind": "glow"})
    items.append(it.done(["hotel", "holiday let", "energy saver", "room card"], ["hall", "bedroom"]))

    it = E("switch_touch_glass", "Touch glass switch, three gang", wall_y=1.1)
    it.slab(0, 0, 80, 80, 0, 7, "#c9ced2", 4)
    glass = "#1b1d21"
    it.slab(0, 0, 86, 86, 6, 11, glass, 5)
    for (u, v), (sid, label) in zip(((-21, 14), (21, 14), (0, -20)), gang[3], strict=True):
        slot = it.slot(sid, label if sid != "middle" else "Middle light")
        it.hoop(u, v, 19, 15.6, 10, 12, "#59c3ff", bind={"slot": slot, "kind": "glow"})
        it.disc(u, v, 5, 10, 12, "#aeb6bd", 12)
    items.append(it.done([*LIGHT, "sensor", "black"], LIVING, roles={"body": {glass}}, names={"body": "main"}))

    it = E("switch_battery_scene", "Battery scene button", wall_y=1.1)
    slot = it.slot("on", "Scene")
    it.slab(0, 0, 62, 62, 0, 3, GREY2, 16, 6)
    it.slab(0, 0, 58, 58, 2, 13, WHITE, 17, 6)
    it.slab(0, 0, 54, 54, 12, 16, WHITE, 16, 6)
    it.hoop(0, 0, 37, 33.4, 15, 17, "#ffb45a", bind={"slot": slot, "kind": "glow"})
    pale(it, "disc", 0, 0, 33, 15, 18, n=24)
    for k, c in enumerate(("#e8854a", "#e5bd4b", "#5f97c8")):  # three small marks: one, two or a long press
        it.disc((k - 1) * 7, 0, 3.6, 17, 19, c, 12)
    items.append(it.done(["wireless", "remote", "zigbee", "smart home"], LIVING))

    it = E("switch_scene_four", "Four-button scene controller", wall_y=1.1)
    it.slab(0, 0, 86, 86, 0, 8, "#3d4247", 5)
    names = ("Top left scene", "Top right scene", "Bottom left scene", "Bottom right scene")
    icons = []
    for i, label in enumerate(names):
        slot = it.slot(f"scene_{i + 1}", label)
        u, v = (-19.6, 19.6)[i % 2], (19.6, -19.6)[i // 2]
        pale(it, "slab", u, v, 37.6, 37.6, 7, 12, r=3)
        it.slab(u, v - 13, 12, 2.4, 11, 13, "#ffb45a", 1.1, 3, bind={"slot": slot, "kind": "glow"})
        icons.append((u, v + 3))
    (a, b), (c, d), (e, f), (g, h) = icons
    it.disc(a, b, 9, 11, 13, SLATE, 16)  # sun, moon, film, off
    for k in range(4):
        w = (3, 0) if k % 2 else (0, 3)
        s = 1 if k < 2 else -1
        it.bx(a + s * w[0] * 2.6, b + s * w[1] * 2.6, 3.4 if k % 2 else 1.5, 1.5 if k % 2 else 3.4, 11, 13, SLATE)
    it.out([*arc(c, d, 7, 100, 350, 10), *arc(c + 3, d + 3, 5.4, 320, 130, 8)], 11, 13, SLATE)
    it.rim(e, f, 16, 11, 1.6, 11, 13, SLATE, 1)
    it.out([(e - 2.4, f - 2.8), (e + 3, f), (e - 2.4, f + 2.8)], 11, 13, SLATE)
    it.out([*arc(g, h, 7, 120, 420, 12), *arc(g, h, 5.2, 420, 120, 12)], 11, 13, SLATE)
    it.bx(g, h + 4.5, 1.8, 7, 11, 13.4, SLATE)
    items.append(it.done(["keypad", "remote", "smart home", "wall panel"], LIVING))

    it = E("switch_smart_dial", "Rotary smart dial", wall_y=1.1)
    slot = it.slot("on", "Light")
    dark = "#2d3034"
    it.slab(0, 0, 80, 80, 0, 6, dark, 14, 6)
    it.disc(0, 0, 66, 5, 10, "#1d1f22", 24)
    it.hoop(0, 0, 63, 57, 9, 13, "#ffb45a", bind={"slot": slot, "kind": "glow"})
    it.disc(0, 0, 55, 9, 24, STEEL, 24)
    for k in range(16):
        a = math.radians(22.5 * k + 11)
        it.disc(27.2 * math.cos(a), 27.2 * math.sin(a), 3.4, 12, 22, GREY2, 6)
    it.disc(0, 0, 47, 23, 26, "#1d1f22", 24)
    it.out([(0, 13), (5.5, 6), (8.6, -1), (7.4, -8), (3, -12), (-3, -12), (-7.4, -8), (-8.6, -1), (-5.4, 4), (-2.6, 3)], 25, 27, "#ff9d45")  # a flame
    it.out([(0.4, 1), (3.6, -4), (3, -8.6), (0, -10.4), (-3, -8.6), (-3.6, -4)], 26, 28.2, "#ffe0a0")
    items.append(it.done(["knob", "brightness", "volume", "smart home"], LIVING, roles={"metal": {STEEL, GREY2}, "body": {dark}}, names={"metal": "metal", "body": "main"}))

    it = E("switch_motion", "Motion switch", wall_y=1.1)
    euro_frame(it, 1)
    pale(it, "slab", 0, 0, 55, 55, 6, 12, r=1.5)
    slot = it.slot("on", "Motion", "status")
    it.slab(0, 5, 42, 34, 11, 14, SHADE, 10)
    lens = [(12 + n, v) for n, v in arc(0, 5, 14, -90, 90, 14)]
    it.side(0, 35, lens, "#f6f7f4")
    for u in (-17.5, -8.75, 0, 8.75, 17.5):  # the facets of the lens
        it.side(u, 1, [(12 + n, v) for n, v in arc(0, 5, 14.6, -90, 90, 14)], "#c5cac9")
    led(it, 0, -19, 12, slot, d=3.6)
    it.slab(-16, -19, 9, 4, 11, 13.4, GREY2, 1.8)
    it.disc(16, -19, 5, 11, 13.4, GREY2, 12)
    items.append(it.done(["pir", "presence", "occupancy", "automatic light"], ["hall", "landing", "cloakroom", "utility"]))

    it = E("switch_twilight", "Twilight switch", "tech", wall_y=2.1)
    slot = it.slot("on", "Outdoor light", "status")
    it.slab(0, 0, 62, 88, 0, 30, "#aab1b5", 7)
    it.slab(0, 0, 56, 82, 29, 36, "#dfe2e2", 6)
    corner_screws(it, 42, 68, 36, d=6)
    it.disc(0, 12, 38, 35, 40, "#8d959a", 24)
    it.cap(0, 12, 32, 39, 17, "#b9d6e2")
    # half sun, half moon
    it.out(arc(0, -23, 7.5, 90, 270, 12), 35, 37.4, "#e9b53c")
    it.out(arc(0, -23, 7.5, -90, 90, 12), 35, 37.4, "#3e5470")
    led(it, 17, -12, 36, slot, d=4)
    it.raw("cyl", 0, -56, 16, 18, 13, 18, SLATE)
    items.append(it.done(["dusk sensor", "photocell", "light sensor", "dawn"], ["garden", "garage", "porch"], roles={"body": {"#aab1b5", "#dfe2e2"}}, names={"body": "main"}))

    it = E("door_bell_push", "Door bell push", wall_y=1.15)
    slot = it.slot("on", "Bell")
    it.slab(0, 0, 58, 104, 0, 4, BRASS, 28, 6)
    it.slab(0, 0, 52, 98, 3, 6.5, "#d8b366", 25, 6)
    it.disc(0, -10, 36, 5.5, 10, BRASS, 24)
    it.hoop(0, -10, 29, 23.5, 9, 11.4, "#ffd9a0", bind={"slot": slot, "kind": "glow"})
    it.disc(0, -10, 23, 9, 13, "#f3efe4", 24)
    it.cap(0, -10, 21, 13, 3, "#f3efe4", 3)
    # a small bell above the push
    it.out([(-8, 20), (8, 20), (5.6, 23.5), (5, 30), *arc(0, 30, 5, 20, 160, 6), (-5, 30), (-5.6, 23.5)], 5.5, 8.4, "#5b4520")
    it.disc(0, 18.4, 4, 5.5, 8.2, "#5b4520", 10)
    for v in (43, -40):
        screw(it, 0, v, 6.5, BRASS, 4.6)
    items.append(it.done(["front door", "chime", "ring", "entrance"], ["porch", "hall"], roles={"metal": {BRASS, "#d8b366"}}, names={"metal": "metal"}))

    it = E("emergency_stop", "Emergency stop button", wall_y=1.2)
    slot = it.slot("on", "Machine", "status")
    it.slab(0, 0, 76, 92, 0, 44, YELLOW, 8)
    it.slab(0, 0, 70, 86, 43, 50, "#f5cf45", 7)
    corner_screws(it, 56, 72, 50)
    it.disc(0, -3, 46, 49, 52, BLACK, 24)
    it.disc(0, -3, 26, 51, 62, CHROME, 20)
    it.disc(0, -3, 34, 60, 65, RED, 24)
    it.disc(0, -3, 42, 64, 71, RED, 24)
    it.disc(0, -3, 38, 70, 74, RED, 24)
    it.disc(0, -3, 32, 73, 76, RED, 24)
    for k in range(3):  # turn to release
        a = 90 + 120 * k
        it.out(line(arc(0, -3, 11.5, a - 28, a + 14, 4), 2.6), 75, 77.2, "#f4f1ea")
    led(it, 0, 35, 50, slot, d=6)
    it.raw("cyl", 0, -60, 22, 22, 15, 22, SLATE)
    items.append(it.done(["mushroom", "safety", "machine", "kill switch"], ["workshop", "garage"], roles={"body": {YELLOW, "#f5cf45"}}, names={"body": "main"}))

    it = E("switch_timer_boost", "Timer switch with boost", wall_y=1.1)
    uk_plate(it, 86, 146, screws=False)
    slot = it.slot("on", "Heater")
    it.slab(0, 34, 64, 40, 7, 10, "#2b3036", 4)
    it.bx(0, 34, 56, 31, 9, 11, "#a9c2ae")
    it.hoop(0, 34, 25, 21.4, 10, 12, "#26302a")  # a clock face
    it.out(line([(0, 42), (0, 34), (5.4, 30.6)], 2), 10, 12, "#26302a")
    for s in (-1, 1):
        it.disc(s * 20, 34, 3.4, 10, 12, "#26302a", 12)
    it.disc(0, -20, 46, 7, 10, SHADE, 24)
    it.hoop(0, -20, 45, 40, 9, 11.4, NEON, bind={"slot": slot, "kind": "glow"})
    pale(it, "disc", 0, -20, 39, 9, 14, n=24)
    it.out([(-6, -23), (6, -23), (0, -12)], 13, 15.4, NEON)
    it.bx(0, -27.4, 12, 2.6, 13, 15.4, NEON)
    for s in (-1, 1):
        pale(it, "slab", s * 20, -58, 26, 11, 7, 11.4, r=3)
        it.bx(s * 20, -58, 7, 1.6, 10, 12.4, SLATE)
        screw(it, 0, 64 if s > 0 else -67, 8, d=4.6)
    it.bx(20, -58, 1.6, 7, 10, 12.6, SLATE)
    items.append(it.done(["immersion heater", "countdown", "towel rail", "run back"], ["bath", "utility", "kitchen"]))
    return items


# ------------------------------------------------------------------------------------------------- smart plugs and modules

SMART = ["wifi", "zigbee", "remote control"]
ANY = ["living", "bedroom", "kitchen", "office"]


def rail(it: E, w: float) -> None:
    """A piece of 35 mm rail on the wall with two screws."""
    it.bx(0, 0, w, 27, 0, 2, STEEL)
    for s in (-1, 1):
        it.bx(0, s * 15.5, w, 4.4, 1.6, 8, STEEL)
        it.disc(s * (w / 2 - 9), 0, 8, 1, 4, GREY2, 12)
        it.bx(s * (w / 2 - 9), 0, 5.6, 1.2, 3, 4.8, SLATE)


def module(it: E, u: float, w: float, color: str = "#e9eae6", front: str = "#dfe1dd") -> None:
    """A rail-mounted case with its stepped front and its terminals above and below."""
    it.side(u, w, [(6, -45), (48, -45), (48, -24), (64, -22), (64, 22), (48, 24), (48, 45), (6, 45)], color)
    it.bx(u, 0, w - 3, 40, 63, 65, front)
    k = max(1, round(w / 18))
    for s in (-1, 1):
        for i in range(k):
            c = u + (i - (k - 1) / 2) * 17.6
            it.disc(c, s * 35, 7.6, 47, 49, STEEL, 12)
            it.bx(c, s * 35, 5.2, 1.2, 48, 50, SLATE)


def smart_items() -> list[E]:
    items: list[E] = []

    # UK: a tall soft shape with a bar of light under the socket and a button at the side
    it = E("smart_plug_uk_tall", "Smart plug, UK", "energy")
    slot = it.slot("on", "Plug")
    it.slab(0, 0, 58, 84, 0, 7, "#cfd2d0", 10, 5)
    it.slab(0, 0, 62, 90, 6, 38, WHITE, 14, 6)
    it.slab(0, 0, 57, 85, 37, 41, WHITE, 12, 6)
    pale(it, "slab", 0, 8, 47, 48, 40, 42.4, r=6)
    uk(it, 0, 8, 42.4)
    it.slab(0, -29, 30, 4.6, 40, 42.4, "#54d6a0", 2.2, bind={"slot": slot, "kind": "glow"})
    it.on("right", 31, 0, 22)
    it.slab(0, 20, 9, 18, -1, 2.4, GREY2, 4)
    items.append(it.done(["wifi", "energy monitoring", "13 amp"], ANY))

    # Schuko: a drum with a thin ring at its foot
    it = E("smart_plug_schuko_round", "Smart plug, round Schuko", "energy")
    slot = it.slot("on", "Plug", "status")
    it.disc(0, 0, 49, 0, 9, "#cfd2d0", 24)
    it.disc(0, 0, 54, 8, 40, WHITE, 24)
    it.disc(0, 0, 55.4, 14, 17, GREY2, 24)
    well(it, 0, 0, 0, 0, 57, "de", 17, 41, round_out=54, color=WHITE)
    it.on("front", 0, 0, 0)
    it.slab(0, 25.6, 9, 5, 24, 36, GREY2, 2)
    it.disc(0, 25.2, 3, 38, 57.8, GREEN, 10, bind={"slot": slot, "kind": "blink"})
    items.append(it.done([*SMART, "german"], ANY))

    # French: a soft square with its pin and a light in the corner
    it = E("smart_plug_french", "Smart plug, French", "energy")
    slot = it.slot("on", "Plug")
    it.disc(0, 0, 42, 0, 13, "#cfd2d0", 24)
    it.slab(0, 0, 60, 60, 12, 42, WHITE, 16, 5)
    it.slab(0, 0, 61.4, 61.4, 24, 26.4, "#6fa8c9", 16.6, 5)
    well(it, 0, 0, 58, 58, 57, "fr", 16, 41, color=WHITE, r=15)
    it.out(arc(0, 0, 25.6, 20, 70, 8) + arc(0, 0, 23.2, 70, 20, 8), 56, 58, "#58b7ff", bind={"slot": slot, "kind": "glow"})
    it.on("right", 30, 0, 34)
    it.slab(0, 0, 7, 16, -1, 2.4, GREY2, 3)
    items.append(it.done([*SMART, "belgian", "earth pin"], ANY))

    # Italian: slim, one module wide
    it = E("smart_plug_italian", "Smart plug, Italian", "energy")
    slot = it.slot("on", "Plug", "status")
    it.slab(0, 0, 18, 44, 0, 9, "#cfd2d0", 7)
    it.slab(0, 2, 36, 74, 8, 40, WHITE, 12, 5)
    it.slab(0, 2, 32, 70, 39, 43, WHITE, 11, 5)
    pale(it, "slab", 0, -6, 20, 46, 42, 45, r=9)
    for k in (-1, 0, 1):
        it.disc(0, -6 + k * 13, 6, 44, 46, HOLE, 14)
    it.disc(0, 27, 11, 42, 45, GREY, 20)
    led(it, 0, 27, 45, slot, d=5)
    items.append(it.done([*SMART, "type l"], ANY))

    # US: flat and wide, so that the second outlet stays free
    it = E("smart_plug_us_flat", "Smart plug, US", "energy")
    slot = it.slot("on", "Plug", "status")
    it.slab(0, 0, 62, 32, 0, 5, "#cfd2d0", 6)
    it.slab(0, 0, 68, 38, 4, 28, WHITE, 9, 5)
    it.slab(0, 0, 63, 33, 27, 31, WHITE, 7, 5)
    pale(it, "disc", -8, 0, 31, 30, 33, n=24)
    us_face(it, -8, 1.5, 33)
    it.slab(22, 0, 9, 20, 30, 33.4, GREY, 4)
    led(it, 22, 5, 33.4, slot, d=3.6)
    items.append(it.done([*SMART, "american", "outlet"], ANY))

    # outdoor: a block on a short lead, its own plug above it on the wall
    it = E("smart_plug_outdoor_twin", "Smart plug for outdoors, two sockets", "energy", wall_y=0.4)
    dark, mid = "#2a2d31", "#42474c"
    it.slab(0, 0, 124, 92, 0, 46, dark, 14)
    it.slab(0, 0, 116, 84, 45, 50, mid, 11)
    it.rim(0, 58, 40, 32, 7, 0, 10, dark, 9)  # its hanging eye
    a, b = it.slot("left", "Left outlet"), it.slot("right", "Right outlet")
    for s, slot in ((-1, a), (1, b)):
        it.slab(s * 28, -10, 50, 50, 49, 52, dark, 7)
        it.slab(s * 28, 28, 14, 7, 49, 52.4, GREY2, 3)
        it.disc(s * 28, 28, 3.6, 51, 53.4, "#58b7ff", 10, bind={"slot": slot, "kind": "glow"})
    it.disc(-28, -10, 40, 51, 57, mid, 24)
    for k in (-1, 1):
        it.disc(-28 + k * 9.5, -10, 5.6, 56, 58, "#0e0f10", 12)
        it.bx(-28, -10 + k * 17, 5, 4, 56, 59, STEEL)
    flap(it, -28, 17, 46, 46, 50, 18, dark, 4, 7)
    it.slab(28, -10, 44, 46, 51, 57, mid, 8)
    it.slab(28, -31, 16, 7, 52, 61, dark, 3)
    it.raw("cyl", -28, 13.5, 51, 48, 7, 7, mid, axis="x")
    it.raw("cyl", 28, 13.5, 51, 48, 7, 7, mid, axis="x")
    # the lead goes round to its plug
    it.out(line(bow((58, -28), (120, -46), (120, 60), (98, 96), 10), 9), 16, 25, dark)
    it.slab(98, 118, 44, 44, 0, 30, dark, 14)
    it.slab(98, 118, 30, 30, 29, 36, mid, 9)
    items.append(it.done(["weatherproof", "garden lights", "ip44", "wifi"], ["garden", "terrace", "balcony"], roles={"body": {dark}, "accent": {mid}}, names={"body": "main", "accent": "second"}))

    # a ring of eight lights that shows the power
    it = E("smart_plug_power_ring", "Smart plug with a power ring light", "energy")
    slot = it.slot("on", "Plug")
    it.disc(0, 0, 50, 0, 9, "#cfd2d0", 24)
    it.disc(0, 0, 66, 8, 44, WHITE, 24)
    it.disc(0, 0, 60, 43, 47, "#2d3135", 24)
    cols = ("#46c96b", "#46c96b", "#8bcf4a", "#c9cf3f", "#f0c23a", "#f39a34", "#ef6a30", "#e2402f")
    for i, c in enumerate(cols):
        a0 = 232 - i * 35.5
        it.out(arc(0, 0, 32.4, a0, a0 - 30, 6) + arc(0, 0, 27, a0 - 30, a0, 6), 43, 50, c, bind={"slot": slot, "kind": "glow", "piece": i + 1})
    well(it, 0, 0, 0, 0, 59, "de", 13, 41, round_out=50, color=WHITE)
    items.append(it.done([*SMART, "schuko", "consumption"], ANY))

    it = E("smart_plug_display", "Smart plug with a display", "energy")
    slot = it.slot("on", "Plug")
    it.slab(0, -4, 56, 70, 0, 7, "#cfd2d0", 8)
    it.slab(0, 0, 68, 104, 6, 40, WHITE, 8)
    it.slab(0, 0, 64, 100, 39, 43, WHITE, 6)
    it.slab(0, 30, 54, 30, 42, 45, "#15181c", 4)
    bolt(it, -11, 30, 20, 45, "#6fe3ff", bind={"slot": slot, "kind": "glow"})
    bars(it, 9, 30, 16, 45, "#6fe3ff", bind={"slot": slot, "kind": "glow"})
    pale(it, "slab", 0, -18, 48, 46, 42, 44.4, r=5)
    uk(it, 0, -18, 44.4)
    it.disc(24.5, -46, 4, 42, 44, GREEN, 10, bind={"slot": slot, "kind": "glow"})
    it.slab(0, -46, 20, 4.6, 42, 44.4, GREY, 2.2)
    items.append(it.done(["energy monitor", "watts", "wifi", "13 amp"], ANY))

    # a relay in an open wall box, its rocker plate hanging beside it on the wires
    it = E("smart_relay_open", "Smart relay behind a switch, shown open", "energy", wall_y=1.1)
    slot = it.slot("on", "Relay", "status")
    box = "#d9763a"
    it.disc(-48, 0, 68, 0, 3, "#b45e2b", 24)
    it.hoop(-48, 0, 74, 67, 0, 30, box)
    for s in (-1, 1):
        it.bx(-48 + s * 33, 0, 7, 10, 22, 29, box)
        it.disc(-48 + s * 32, 0, 3.6, 28, 30, SLATE, 10)
    blue = "#2f7fd0"
    it.slab(-48, 1, 42, 38, 2, 20, blue, 5)
    it.slab(-48, 6, 30, 18, 19, 21, "#eef2f4", 2)
    led(it, -37, 10, 21, slot, d=4)
    it.bx(-52, 8, 14, 2, 20, 22, SLATE)
    it.bx(-54, 3, 10, 2, 20, 22, SLATE)
    it.bx(-48, -13, 38, 9, 19, 24, "#3fae6a")
    for i in range(4):
        it.disc(-61.5 + i * 9, -13, 4.6, 23, 25, STEEL, 10)
    it.slab(48, 0, 82, 82, 0, 9, WHITE, 5)
    it.bx(48, 0, 57, 57, 8, 10, GAP)
    it.side(48, 54, [(8, -27), (11.6, -27), (13, 0), (14.4, 27), (8, 27)], PALE, finish="white")
    for i, c in enumerate((WIRE_BROWN, WIRE_BLUE, WIRE_GREEN)):
        u = -61.5 + i * 9
        it.out(line(bow((u, -16), (u + 2, -58 - 7 * i), (22 + 4 * i, -58 - 7 * i), (22 + 9 * i, -36), 11), 3.4), 3 + 0.5 * i, 7 + 0.5 * i, c)
    items.append(it.done(["module", "wifi", "retrofit", "back box"], ["hall", "living", "utility"]))

    it = E("smart_relay_din", "Smart relay on a DIN rail", "energy", wall_y=1.4)
    rail(it, 110)
    module(it, -9, 18)
    module(it, 9.6, 18)
    for i, (u, sid, label) in enumerate(((-9, "first", "First relay"), (9.6, "second", "Second relay"))):
        slot = it.slot(sid, label, "status")
        it.slab(u, -9, 9, 9, 64, 68, ("#3a8dde", "#e88a3a")[i], 2)
        it.bx(u, 3, 10, 3, 64, 66, SLATE)
        led(it, u, 13, 65, slot, d=5)
    items.append(it.done(["module", "consumer unit", "wifi", "fuse board"], ["utility", "garage", "plantroom"]))

    it = E("energy_meter_din", "Energy meter on a DIN rail", "energy", wall_y=1.4)
    rail(it, 130)
    module(it, 0, 72)
    slot = it.slot("on", "Circuit", "status")
    it.slab(-6, 6, 50, 20, 64, 67, SLATE, 3)
    it.bx(-6, 6, 45, 15.5, 66, 68, "#a9c2ae")
    bars(it, -20, 6, 10, 68, "#26302a")
    digits(it, "kWh", 2, 6, 9.6, 68, "#26302a")
    led(it, 28, 8, 65, slot, RED, 4)
    it.disc(28, -12, 8, 64, 68, "#3a8dde", 16)
    for i, w in enumerate((3, 1.4, 2.4, 1.4, 3, 2, 1.4)):
        it.bx(-26 + i * 4.8, -13, w, 6.5, 64, 66, SLATE)
    items.append(it.done(["kilowatt hours", "sub meter", "consumer unit", "modbus"], ["utility", "garage", "plantroom"]))

    # a split clamp round a cable that comes out of a gland and goes into another
    it = E("clamp_meter_cable", "Clamp meter on a cable", "energy", wall_y=1.2)
    slot = it.slot("on", "Circuit", "status")
    it.raw("cyl", -44, 0, 27, 15, 280, 15, "#d6d7d3")
    for y in (14, 246):
        it.rb(-44, y + 10, 30, 18, 0, 39, GREY2, 0.2)
    k = 27
    blue = "#2c6db3"
    it.on("up", -44, 128, k)
    for s in (-1, 1):
        pts = [(s * 26, 23), (s * 26, -20), (s * 20, -26), (0, -26), *arc(0, 0, 10, 270, 270 + s * 180, 9), (0, 26), (s * 23, 26)]
        it.out(pts, 0, 34, blue if s < 0 else "#4586cc")
    it.bx(0, -26.8, 14, 5, 6, 28, BLACK)
    it.on("front")
    it.bx(-44, 145, 9, 10, 0, 6, STEEL)
    it.bx(-44, 145, 9, 5, 0, 2, STEEL)
    # its lead and the transmitter
    it.out(line(bow((-20, 138), (14, 128), (-6, 70), (24, 78), 11), 4), 12, 17, BLACK)
    it.slab(54, 104, 66, 92, 0, 22, WHITE, 8)
    it.slab(54, 104, 61, 87, 21, 25, WHITE, 6)
    it.slab(54, 120, 48, 30, 24, 27, "#15181c", 3)
    bolt(it, 44, 120, 19, 27, "#6fe3ff")
    bars(it, 62, 120, 15, 27, "#6fe3ff")
    led(it, 54, 76, 25, slot, d=5)
    items.append(it.done(["current transformer", "energy monitor", "ct sensor", "solar"], ["utility", "garage", "cellar"]))

    it = E("contactor_box_heavy", "Heavy-load contactor box", "energy", wall_y=1.2)
    slot = it.slot("on", "Heavy appliance", "status")
    it.slab(0, 0, 170, 220, 0, 58, GREY, 9)
    it.slab(0, 0, 160, 210, 57, 60, "#e3e5e4", 7)
    it.bx(0, 8, 136, 6, 59, 63, STEEL)
    it.bx(0, -8, 136, 6, 59, 63, STEEL)
    # the contactor: terminals, the moving bridge and its mark
    it.bx(-22, 0, 76, 92, 60, 84, "#3a3e43")
    it.bx(-22, 0, 76, 50, 83, 98, "#4c5157")
    it.slab(-22, 0, 30, 26, 97, 101, "#e7e4d6", 3)
    it.bx(-22, 0, 14, 8, 100, 103, RED)
    for s in (-1, 1):
        for i in range(3):
            it.disc(-46 + i * 24, s * 36, 13, 83, 86, BRASS, 14)
            it.bx(-46 + i * 24, s * 36, 8, 1.6, 85, 87, SLATE)
            it.out(line([(-46 + i * 24, s * 42), (-46 + i * 24, s * 86)], 6), 62, 80, (WIRE_BROWN, "#3a3b3d", "#8b8f92")[i])
    # the smart module that drives it
    it.slab(46, 0, 34, 72, 60, 84, "#2f7fd0", 4)
    it.slab(46, 10, 24, 30, 83, 86, "#eef2f4", 2)
    led(it, 46, -20, 84, slot, d=7)
    it.slab(0, 0, 160, 210, 116, 119, "glass", 7)
    it.rim(0, 0, 170, 220, 7, 59, 120, GREY, 9)
    for s in (-1, 1):
        it.raw("cyl", s * 44, -124, 30, 28, 15, 28, SLATE)
        it.raw("cyl", s * 44, -134, 30, 20, 11, 20, SLATE)
    items.append(it.done(["immersion heater", "pool pump", "relay", "sauna"], ["utility", "garage", "plantroom"], roles={"body": {GREY, "#e3e5e4"}}, names={"body": "case"}))

    it = E("infra_red_blaster", "Infra-red blaster", "tech", mount="surface")
    slot = it.slot("on", "Remote control", "status")
    dark = "#232529"
    it.on("up")
    for d, a, b, c in ((64, 0, 5, dark), (72, 4, 16, "#6b2233"), (75, 15, 32, dark), (71, 31, 36, dark), (63, 35, 40, dark)):
        it.disc(0, 0, d, a, b, c, 24)
    it.hoop(0, 0, 46, 41, 39, 41.4, "#8f3fd1")
    it.disc(0, 0, 22, 39, 41.4, "#34373c", 24)
    for r in (5, 9, 13):  # the waves that go out
        it.out([(a, b - 6) for a, b in arc(0, 0, r, 45, 135, 6) + arc(0, 0, r - 1.9, 135, 45, 6)], 40, 43, "#e6e8ea")
    it.disc(0, -5.6, 3.6, 40, 43, "#e6e8ea", 10)
    it.on("front")
    it.on("front", 0, 10, 35.6)
    led(it, 0, 0, 0.6, slot, d=4)
    it.on("front", 0, 0, 0)
    it.raw("cyl", 0, 0.6, -52, 4.6, 4.6, 46, BLACK, axis="z")
    it.raw("rbox", 0, 0, -37, 11, 7, 14, BLACK, round=0.3)
    it.raw("rbox", 0, 0, -78, 14, 8, 22, BLACK, round=0.25)
    items.append(it.done(["remote control", "air conditioner", "tv", "ir hub"], ["living", "bedroom"], roles={"body": {dark}}, names={"body": "main"}))

    it = E("energy_meter_plug_in", "Plug-in energy meter", "energy")
    slot = it.slot("on", "Plug", "status")
    orange = "#e0702c"
    it.disc(0, -27, 44, 0, 12, "#cfd2d0", 24)
    it.slab(0, 0, 66, 128, 11, 38, WHITE, 13, 5)
    it.slab(0, 0, 60, 122, 37, 41, WHITE, 11, 5)
    it.slab(0, 37, 52, 38, 40, 43, orange, 5)
    it.bx(0, 39, 45, 27, 42, 44.4, "#a9c2ae")
    bars(it, -9, 39, 17, 44.4, "#26302a")
    digits(it, "W", 11, 39, 15, 44.4, "#26302a")
    for i, c in enumerate((GREY2, GREY2, orange)):
        it.slab(-16 + i * 16, 11, 11, 6, 40, 43.4, c, 2.6)
    led(it, 26, 11, 41, slot, d=3)
    well(it, 0, -26, 56, 58, 55, "de", 15, 41, color=WHITE, r=9)
    items.append(it.done(["watt meter", "consumption", "cost", "schuko"], ANY, roles=None))
    return items


# ------------------------------------------------------------------------------------------------- Asia, Australia, Brazil and South Africa

WARM = "#e9e9e3"


def tags_of(country: str, *more: str) -> list[str]:
    return [country, "socket", "outlet", "plug", *more]


def jp_face(it: E, u: float, v: float, n: float) -> None:
    """Two upright slots, the left one (neutral) longer."""
    it.bx(u - 6.35, v, 2.2, 9, n - 1, n + 1, HOLE)
    it.bx(u + 6.35, v, 2.2, 7, n - 1, n + 1, HOLE)


def cn_face(it: E, u: float, v: float, n: float) -> None:
    """Five holes: a two-pin outlet for flat and round pins above a three-pin one with its earth on top."""
    for s in (-1, 1):
        it.bx(u + s * 6.6, v + 16, 2.4, 8, n - 1, n + 1, HOLE)
        it.slab(u + s * 8.6, v + 16, 6, 4.8, n - 1, n + 1.1, HOLE, 2.2)
    au_face(it, u, v - 9, n, earth_up=True)


def round_pins(it: E, u: float, v: float, n: float, large: bool = False) -> None:
    """Three round holes, the large earth on top: 6 A (type D) or 16 A (type M). `v` is the line of the two lower ones."""
    apart, up, pin, earth = (12.7, 25.7, 7.6, 9.2) if large else (9.55, 20.4, 5.8, 7.8)
    for s in (-1, 1):
        it.disc(u + s * apart, v, pin, n - 1, n + 1, HOLE, 16)
    it.disc(u, v + up, earth, n - 1, n + 1, HOLE, 16)


def type_n(it: E, u: float, v: float, w: float, h: float, n: float, deep: float = 8) -> None:
    """A long six-sided recess with three round holes, the earth 3 mm above the other two."""
    pale(it, "holed", u, v, w, h, [(0, -8.5), (-10.5, -8.5), (-17.5, -2.5), (-17.5, 2.5), (-10.5, 8.5), (0, 8.5)], n - deep, n)
    f = n - deep + 1.6
    it.bx(u, v, 36, 18, n - deep, f, SHADE)
    for du, dv in ((-9.5, -1), (9.5, -1), (0, 2)):
        it.disc(u + du, v + dv, 5, f - 1, f + 1, HOLE, 12)


def cord(it: E, pts: list[Pt], dia: float, color: str, pieces: int = 2) -> None:
    """A cable on the floor (the face "up") along a smooth line."""
    way = smooth(pts, 11 * pieces + 1)
    for wide, a, b in ((1, 0, 0.62), (0.62, 0.6, 1)):
        for band in ribbons(way, dia * wide):
            it.out(band, a * dia, b * dia, color)


def lead(item_id: str, name: str, length: float, wide: float, color: str) -> tuple[E, float]:
    """A strip at the back with its cable in front of it, drawn from above; gives the height of its top face."""
    it = E(item_id, name, "energy", mount="floor")
    it.on("up", 0, 0, -70)
    it.rb(0, 0, length, wide, 2, 32, color, 0.22)
    for s in (-1, 1):
        it.bx(s * (length / 2 - 30), 0, 24, wide * 0.6, 0, 4, CHARCOAL)
    pale(it, "slab", 0, 0, length - 10, wide - 10, 31, 36, r=8)
    it.on("up")
    it.bx(-length / 2 - 8, 70, 22, 11, 4, 16, GREY2)
    x = -length / 2
    cord(it, [(x - 16, 70), (x - 62, 58), (x - 72, 0), (x - 20, -46), (x + 60, -34), (x + 130, -8), (x + 196, -26), (x + 232, -34)], 8.5, color)
    it.plug_at = x + 250
    return it, 36


def rings(it: E, n: int) -> list[str]:
    return [it.slot(f"outlet_{i + 1}", f"Socket {i + 1}") for i in range(n)]


def world_items() -> list[E]:
    items: list[E] = []
    asia = [*ROOMS, "hall"]

    # ---- Japan
    def jp_plate(it: E) -> None:
        it.slab(0, 0, 70, 120, 0, 5, WHITE, 6)
        it.slab(0, 0, 66, 116, 4, 7.5, WHITE, 5)
        it.bx(0, 0, 46.4, 70.4, 6, 8.4, GAP)

    it = E("socket_japan_double", "Japanese double socket")
    jp_plate(it)
    for v, sid, label in ((17.6, "top", "Top socket"), (-17.6, "bottom", "Bottom socket")):
        pale(it, "slab", 0, v, 45, 34, 7, 10.5, r=2)
        it.slab(0, v, 31, 23, 9.5, 11.2, SHADE, 6)
        pale(it, "slab", 0, v, 29.4, 21.4, 10, 12, r=5.2)
        jp_face(it, 0, v, 12)
        led(it, 18.6, v - 12.6, 10.5, it.slot(sid, label, "status"), d=2.2)
    items.append(it.done(tags_of("japan", "type a", "two pin"), asia))

    it = E("socket_japan_earth", "Japanese double socket with an earth terminal", wall_y=0.4)
    jp_plate(it)
    for v, sid, label in ((22.8, "top", "Top socket"), (-1, "bottom", "Bottom socket")):
        pale(it, "slab", 0, v, 45, 22.8, 7, 10.5, r=2)
        jp_face(it, 0, v, 10.5)
        led(it, 18.6, v - 7.4, 10.5, it.slot(sid, label, "status"), d=2.2)
    # the terminal under its little door, which stands open
    it.bx(0, -23.8, 45, 21.6, 7, 9, SHADE)
    for s in (-1, 1):
        it.bx(s * 9, -25, 12, 9, 8, 11, BRASS)
        it.disc(s * 9, -25, 6.4, 10, 13, CHROME, 16)
        it.bx(s * 9, -25, 4.6, 1.2, 12, 13.8, SLATE)
    a = math.radians(-24)
    c, s0 = math.cos(a), math.sin(a)

    def door(p0: float, p1: float, q0: float, q1: float) -> list[Pt]:
        """A piece of the door by its distances from the hinge and its thickness."""
        return [(8.6 + p * c - q * s0, -33.6 + p * s0 + q * c) for p, q in ((p0, q0), (p1, q0), (p1, q1), (p0, q1))]

    it.side(0, 44, door(0, 20, -1.1, 1.1), PALE, finish="white")
    it.side(0, 13, door(9, 14, 0.6, 1.9), "#4f9a3f")
    items.append(it.done(tags_of("japan", "type a", "ground terminal"), ["kitchen", "utility", "bath"]))

    it = E("switch_japan_three", "Japanese light switch, three wide rockers", wall_y=1.1)
    jp_plate(it)
    for i, label in enumerate(("Top light", "Middle light", "Bottom light")):
        v = 23.4 - i * 23.4
        slot = it.slot(f"light_{i + 1}", label)
        it.plan_part(v, 22.4, [(-22.4, 6), (-22.4, 10.6), (0, 11.4), (22.4, 13), (22.4, 6)])
        it.slab(-17.6, v, 2.8, 8, 9.6, 12, "#56c878", 1.3, 3, bind={"slot": slot, "kind": "glow"})
    items.append(it.done(["japan", "wall switch", "wide", "pilot light"], LIVING))

    it, n = lead("extension_strip_japanese", "Extension strip, Japanese", 300, 52, WARM)
    x = it.plug_at
    it.on("up", 0, 0, -70)
    for i, slot in enumerate(rings(it, 4)):
        u = -108 + i * 72
        jp_face(it, u - 9, 0, n)
        it.bx(u + 17, 0, 15, 26, n - 1, n + 1.4, CHARCOAL)
        it.bx(u + 17, 0, 11.4, 22, n, n + 4, NEON, bind={"slot": slot, "kind": "glow"})
    it.on("up", x, 0, 34)
    it.slab(0, 0, 32, 27, 0, 14, WARM, 7)
    for s in (-1, 1):
        it.bx(0, s * 6.35, 6.4, 1.8, 13, 30, BRASS)
    items.append(it.done(tags_of("japan", "type a", "table tap", "power strip"), ANY))

    # ---- China
    it = E("socket_china_five", "Chinese five-hole socket")
    it.slab(0, 0, 86, 86, 0, 5, WHITE, 4)
    it.slab(0, 0, 82, 82, 4, 8, WHITE, 3)
    it.slab(0, 0, 58, 64, 7, 8.8, SHADE, 8)
    pale(it, "slab", 0, 0, 56, 62, 8, 9.8, r=7)
    cn_face(it, 0, 0, 9.8)
    items.append(it.done(tags_of("china", "type i", "type a", "two and three pin"), asia))

    it = E("socket_china_switch_usb", "Chinese five-hole socket with a switch and USB")
    it.slab(0, 0, 86, 86, 0, 5, "#c9b38a", 4)
    pale(it, "slab", 0, 0, 83, 83, 4, 8, r=3)
    cn_face(it, -15, 1, 8)
    a, b = it.slot("on", "Socket"), it.slot("usb", "USB ports")
    rocker(it, 23, 19, 21, 34, 8, a, neon=False)
    it.slab(23, 39, 9, 2, 7, 9, NEON, 0.9, 3, bind={"slot": a, "kind": "glow"})
    usb_a(it, 23, -14, 8)
    usb_c(it, 23, -25, 8)
    it.slab(23, -33, 7, 2, 7, 9, "#58b7ff", 0.9, 3, bind={"slot": b, "kind": "glow"})
    items.append(it.done(tags_of("china", "type i", "phone charger", "rocker"), asia))

    it, n = lead("extension_strip_chinese", "Extension strip, Chinese", 330, 66, WARM)
    x = it.plug_at
    it.on("up", 0, 0, -70)
    for i in range(4):
        cn_face(it, -126 + i * 49, 0, n)
    it.slab(107, 0, 82, 50, n - 1, n + 2, CHARCOAL, 5)
    usb_a(it, 84, 11, n + 2)
    usb_a(it, 84, -1, n + 2)
    usb_c(it, 84, -13, n + 2)
    slot = it.slot("on", "Sockets")
    it.slab(124, 0, 25, 32, n + 1, n + 4, SLATE, 3)
    it.bx(124, 0, 19, 26, n + 3, n + 7, NEON, bind={"slot": slot, "kind": "glow"})
    it.on("up", x, 0, 34)
    it.disc(0, 0, 38, 0, 15, WARM, 20)
    au_face(it, 0, 0, 15, high=17, color=BRASS)
    items.append(it.done(tags_of("china", "type i", "power strip", "usb"), ANY))

    # ---- India
    it = E("socket_india_large", "Indian large socket with a switch, 6 A and 16 A")
    it.slab(0, 0, 134, 90, 0, 6, WHITE, 6)
    it.slab(0, 0, 129, 85, 5, 10, WHITE, 5)
    pale(it, "slab", -22, 0, 66, 68, 9, 12, r=6)
    round_pins(it, -22, -17, 12, large=True)
    round_pins(it, -22, -6, 12)
    slot = it.slot("on", "Socket")
    rocker(it, 39, -3, 24, 44, 10, slot, neon=False)
    it.slab(39, 27, 12, 4.4, 9, 12, NEON, 2, bind={"slot": slot, "kind": "glow"})
    items.append(it.done(tags_of("india", "type d", "type m", "heavy appliance"), ["living", "bedroom", "kitchen", "utility"]))

    it = E("socket_india_modular", "Indian modular plate, two sockets, fan dial and switches", wall_y=1.1)
    it.slab(0, 0, 244, 90, 0, 6, WHITE, 7)
    it.slab(0, 0, 239, 85, 5, 9, WHITE, 6)
    it.slab(0, 0, 223, 53, 8, 10, GAP, 2)
    for u in (-88, -42.6):
        pale(it, "slab", u, 0, 44.6, 51, 9, 12.5, r=2)
        round_pins(it, u, -10.5, 12.5)
    pale(it, "slab", 2.8, 0, 44.6, 51, 9, 12.5, r=2)
    slots = [it.slot("left", "Left socket"), it.slot("right", "Right socket"), it.slot("fan", "Fan", "glow", ["fan", "switch", "input_boolean", "binary_sensor"]), it.slot("light", "Light")]
    for i in range(5):  # the fan's speeds
        q = math.radians(215 - i * 62.5)
        it.disc(2.8 + 19 * math.cos(q), 19 * math.sin(q) - 1, 1.8 + i * 0.5, 11.5, 13.4, SLATE, 10)
    it.disc(2.8, -1, 28, 11.5, 15, SHADE, 24)
    pale(it, "disc", 2.8, -1, 24, 14, 24, n=24)
    it.out(line([(2.8, -1), (9.6, 7)], 2.4), 23, 25.2, SLATE)
    for i, slot in enumerate(slots):
        u = 36.6 + i * 21.6
        it.side(u, 20.6, [(8, -25.4), (14.6, -25.4), (12.2, 25.4), (8, 25.4)], PALE, finish="white", bind={"slot": slot, "kind": "open", "hinge": "bottom", "amount": 5})
        it.slab(u, 33.4, 6, 2, 8, 10, NEON, 0.9, 3, bind={"slot": slot, "kind": "glow"})
    items.append(it.done(tags_of("india", "type d", "fan regulator", "light switch"), ["living", "bedroom", "office"]))

    # ---- Korea and South-east Asia
    it = E("socket_korea_double", "Korean double socket")
    it.rim(0, 0, 134, 84, 11, 0, 10, WHITE, 15, 4)
    for s, sid, label in ((-1, "left", "Left socket"), (1, "right", "Right socket")):
        well(it, s * 28, 0, 56, 62, 12.5, deep=11.5)
        led(it, s * 28, 26.6, 12.5, it.slot(sid, label, "status"), d=2.4)
    items.append(it.done(tags_of("korea", "type f", "type c", "round recess"), asia))

    it = E("socket_universal_asia", "Universal socket with a switch, South-east Asian")
    it.slab(0, 0, 86, 86, 0, 5, WHITE, 5)
    it.slab(0, 0, 82, 82, 4, 9, WHITE, 4)
    pale(it, "slab", -10, -5, 50, 54, 8, 11, r=9)
    u, v = -10, -6
    it.disc(u, v + 12, 7.6, 10, 12, HOLE, 16)  # the earth takes a round, a square and a flat pin
    it.bx(u, v + 14, 4.6, 10, 10, 12.2, HOLE)
    for s in (-1, 1):
        it.bx(u + s * 10.8, v - 8.4, 8, 5, 10, 12, HOLE)
        it.out(line([(u + s * 8.4, v - 8), (u + s * 4.6, v - 1.2)], 2.6), 10, 12.2, HOLE)
    slot = it.slot("on", "Socket")
    rocker(it, 28, 6, 13, 26, 9, slot)
    items.append(it.done(tags_of("thailand", "indonesia", "vietnam", "multi-standard"), asia))

    # ---- Australia and New Zealand
    it = E("socket_australian_single", "Australian single socket")
    it.slab(0, 0, 116, 73, 0, 5, WHITE, 4)
    pale(it, "slab", 0, 0, 112, 69, 4, 8, r=3)
    au_face(it, 0, -3, 8)
    slot = it.slot("on", "Socket")
    rocker(it, 30, 17, 10, 16, 8, slot)
    for s in (-1, 1):
        screw(it, s * 42, 0, 8)
    items.append(it.done(tags_of("australia", "new zealand", "type i", "power point"), ROOMS))

    it = E("socket_australian_outdoor", "Australian outdoor double socket", wall_y=0.5)
    case, lid = "#c7cccc", "#8b959b"
    it.slab(0, 0, 176, 112, 0, 46, case, 12)
    it.slab(0, -3, 160, 88, 45, 50, WARM, 8)
    for s, sid, label in ((-1, "left", "Left socket"), (1, "right", "Right socket")):
        au_face(it, s * 38, -15, 50)
        rocker(it, s * 38, 21, 12, 17, 50, it.slot(sid, label), "#fafaf6")
    it.raw("cyl", 0, 45.5, 50, 164, 9, 9, SLATE, axis="x")
    flap(it, 0, 54, 168, 92, 50, 24, lid, 4, 18)
    for s in (-1, 1):
        it.raw("cyl", s * 46, -68, 22, 24, 14, 24, SLATE)
    items.append(it.done(tags_of("australia", "new zealand", "type i", "weatherproof"), ["garden", "terrace", "balcony", "garage"], roles={"body": {case}, "accent": {lid}}, names={"body": "main", "accent": "second"}))

    it, n = lead("extension_strip_australian", "Extension strip, Australian", 330, 62, WARM)
    x = it.plug_at
    it.on("up", 0, 0, -70)
    for i, slot in enumerate(rings(it, 4)):
        u = -124 + i * 68
        au_face(it, u, -7, n)
        it.bx(u + 21, 12, 13, 19, n - 1, n + 1.4, CHARCOAL)
        it.bx(u + 21, 12, 9.6, 15.6, n, n + 4, NEON, bind={"slot": slot, "kind": "glow"})
    it.disc(149, -10, 10, n - 1, n + 3, "#c8553a", 16)  # the overload button
    it.on("up", x, 0, 34)
    it.disc(0, 0, 38, 0, 15, WARM, 20)
    au_face(it, 0, 0, 15, high=17, color=BRASS)
    items.append(it.done(tags_of("australia", "new zealand", "type i", "power board"), ANY))

    it = E("smart_plug_australian", "Australian smart plug", "energy")
    slot = it.slot("on", "Plug")
    it.disc(0, 0, 42, 0, 7, "#cfd2d0", 24)
    it.slab(0, 0, 52, 66, 6, 34, WHITE, 24, 6)
    it.slab(0, 0, 48, 62, 33, 37, WHITE, 22, 6)
    pale(it, "disc", 0, -4, 38, 36, 39, n=24)
    au_face(it, 0, -4, 39)
    it.disc(0, 22.6, 9, 36, 39, GREY, 20)
    it.hoop(0, 22.6, 13, 9.6, 36, 38, "#54d6a0", bind={"slot": slot, "kind": "glow"})
    items.append(it.done(tags_of("australia", "new zealand", "type i", "wifi"), ANY))

    # ---- Brazil and South Africa
    it = E("socket_brazil_double", "Brazilian double socket")
    it.rim(0, 0, 76, 120, 12, 0, 8, WHITE, 8, 4)
    for v, sid, label in ((24, "top", "Top socket"), (-24, "bottom", "Bottom socket")):
        type_n(it, 0, v, 52, 47, 10.5)
        led(it, 20, v - 17, 10.5, it.slot(sid, label, "status"), d=2.4)
    it.bx(0, 0, 52, 1.4, 1, 9, GAP)
    items.append(it.done(tags_of("brazil", "type n", "three pin"), asia))

    it = E("socket_south_africa_double", "South African double socket with switches")
    it.rim(0, 0, 104, 104, 6, 0, 9, WHITE, 5, 4)
    type_n(it, -12, 28, 68, 36, 11, 9)
    pale(it, "bx", -12, -18, 68, 56, 0, 11)
    pale(it, "bx", 34, 0, 24, 92, 0, 11)
    round_pins(it, -12, -31, 11, large=True)
    rocker(it, 34, 26, 13, 21, 11, it.slot("top", "Top socket"))
    rocker(it, 34, -20, 13, 21, 11, it.slot("bottom", "Bottom socket"))
    items.append(it.done(tags_of("south africa", "type m", "type n", "namibia"), asia))
    return items
