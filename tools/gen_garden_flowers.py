"""Flowers, shrubs, climbers and ground cover for the pack amluto.outdoor-plants, each in one natural mature size.

Where gen_plants.py draws plants from balls and spikes in many sizes and colours, these are drawn leaf by leaf: a leaf, a
petal or an arching stem is a thin shell (its side view gives the curve, its plan the outline), a flower or a lobed leaf
is a thin polygon, and a fan of stems is one polygon. Our own designs. All measures are in metres; the item's box is
measured from the parts when they are all there.
"""

from __future__ import annotations

import math
import random

from pack_builder import Item

TAU = 2 * math.pi
GROW = ("#3f7d3a", "#4e9147", "#64a552")   # fresh green: dark, middle, light
DEEP = ("#2b6234", "#37733b", "#4a8748")   # deep green
GREY = ("#7c9684", "#90aa96", "#a9beab")   # grey green
STEM = "#5f8a3c"
WOOD = "#6b4c33"
SOIL = "#4a3626"
Pt = tuple[float, float]


# ----------------------------------------------------------------- outlines

def star(n: int, r: float, inner: float = 0.4, off: float = 0.0) -> list[Pt]:
    """Pointed petals or leaves, two points each."""
    out = []
    for i in range(n):
        for k, q in ((0, inner), (0.5, 1.0)):
            a = off + TAU * (i + k) / n
            out.append((q * r * math.cos(a), q * r * math.sin(a)))
    return out


def petals(n: int, r: float, inner: float = 0.3, wide: float = 0.62, off: float = 0.0, notch: float = 1.0) -> list[Pt]:
    """Round petals, four points each (at most six). `notch` below 1 gives a primrose's heart-shaped petal."""
    out = []
    for i in range(n):
        for k, q in ((-0.5, inner), (-0.5 * wide, 0.86 if notch == 1 else 1.0), (0, notch), (0.5 * wide, 0.86 if notch == 1 else 1.0)):
            a = off + TAU * (i + 0.5 + k) / n
            out.append((q * r * math.cos(a), q * r * math.sin(a)))
    return out


def blunt(n: int, r: float, inner: float = 0.45, wide: float = 0.5, off: float = 0.0) -> list[Pt]:
    """Square-ended petals, three points each (at most eight)."""
    out = []
    for i in range(n):
        for k, q in ((-0.5, inner), (-0.5 * wide, 1.0), (0.5 * wide, 1.0)):
            a = off + TAU * (i + 0.5 + k) / n
            out.append((q * r * math.cos(a), q * r * math.sin(a)))
    return out


def rays(lobes: list[tuple[float, float]], width: float, hub: float) -> list[Pt]:
    """A lobed leaf: leaflets (angle in degrees, length), four points each: valley, shoulder, tip, shoulder."""
    out = []
    n = len(lobes)
    for i, (deg, length) in enumerate(lobes):
        a = math.radians(deg)
        prev = math.radians(lobes[i - 1][0]) if i else math.radians(lobes[-1][0]) - TAU
        v = (a + prev) / 2
        out.append((hub * math.cos(v), hub * math.sin(v)))
        for side in (-1, 0, 1):
            along = length if side == 0 else length * 0.58
            out.append((along * math.cos(a) - side * width / 2 * math.sin(a), along * math.sin(a) + side * width / 2 * math.cos(a)))
    assert n <= 6
    return out


def heart(r: float) -> list[Pt]:
    """A heart that points along +x, its notch at the stalk."""
    return [(x * r, z * r) for x, z in (
        (-0.45, 0), (-0.75, 0.3), (-0.72, 0.66), (-0.35, 0.86), (0.1, 0.78), (0.6, 0.42), (1, 0), (0.6, -0.42), (0.1, -0.78), (-0.35, -0.86), (-0.72, -0.66), (-0.75, -0.3))]


# plans of a leaf: (share of its length, share of its width)
STRAP = [(0, 0.6), (0.2, 1), (0.65, 0.9), (0.9, 0.45), (1, 0.05)]
OVATE = [(0, 0.12), (0.18, 0.16), (0.32, 0.8), (0.48, 1), (0.72, 0.72), (0.9, 0.3), (1, 0.03)]
LANCE = [(0, 0.2), (0.25, 0.8), (0.45, 1), (0.75, 0.6), (1, 0.03)]
SPOON = [(0, 0.2), (0.3, 0.35), (0.55, 0.85), (0.75, 1), (0.92, 0.7), (1, 0.15)]


def shoot(pairs: int = 7, bare: float = 0.0, thin: float = 0.18, tip: float = 0.55) -> list[Pt]:
    """The plan of a twig with pairs of leaves (at most seven); `bare` is the share of bare stem at its foot."""
    out: list[Pt] = [(0.0, thin)]
    if bare:
        out.append((round(bare, 3), thin))
        pairs = min(pairs, 6)
    step = (1 - bare) / pairs
    for i in range(pairs):
        size = 1 - (1 - tip) * i / max(1, pairs - 1)
        out.append((round(bare + step * (i + 0.66), 3), round(size, 3)))
        out.append((round(bare + step * (i + 1), 3), thin if i < pairs - 1 else 0.04))
    return out


# ----------------------------------------------------------------- the builder

class Plant(Item):
    """An item built from parts in metres; its size is measured from what the parts really cover."""

    def __init__(self, item_id: str, name: str, tags: list[str], *, group: str = "plant", room: tuple[str, ...] = ("garden",), **meta) -> None:
        super().__init__(item_id, name, (1, 1, 1), group)
        self.meta = {"room": list(room), "tags": tags, **meta}
        self.r = random.Random(item_id)
        self.m: list[dict] = []
        self.plates = 0  # 3: two of three leaves are flat plates
        self.blades = 0
        self.reach: list[tuple[float, float, float]] = []
        self.fronts: list[tuple[float, float, float, float]] = []
        self.flowers: set[str] = set()
        self.leaves: set[str] = set()
        self.timber: set[str] = set()
        self.box_symbol = False

    # -- raw parts

    def add(self, shape: str, x: float, z: float, w: float, d: float, y: float, h: float, color: str, hull: list[tuple[float, float, float]], **kw) -> None:
        """A part in metres with the points (x, y, z from its middle, before its turn) that its outline reaches."""
        if "rot" in kw:
            kw["rot"] = round((kw["rot"] + 180) % 360 - 180, 1)
        if y < -1e-6 and self.meta.get("mount") != "wall":
            raise SystemExit(f"{self.id}: a part reaches below the floor")
        rot = kw.get("rot", 0)
        c, s = math.cos(math.radians(rot)), math.sin(math.radians(rot))
        for px, py, pz in hull:
            self.reach.append((x + px * c - pz * s, py, z + px * s + pz * c))
        self.m.append({"shape": shape, "x": x, "z": z, "w": w, "d": d, "y": y, "h": h, "color": color, **kw})

    @staticmethod
    def _box(w: float, d: float, y: float, h: float) -> list[tuple[float, float, float]]:
        return [(sx * w / 2, yy, sz * d / 2) for sx in (-1, 1) for sz in (-1, 1) for yy in (y, y + h)]

    @staticmethod
    def _round(w: float, d: float, y: float, h: float) -> list[tuple[float, float, float]]:
        return [(math.cos(i * TAU / 12) * w / 2, yy, math.sin(i * TAU / 12) * d / 2) for i in range(12) for yy in (y, y + h)]

    def block(self, x, z, w, d, y, h, color, shape="box", **kw) -> None:
        self.add(shape, x, z, w, d, y, h, color, self._box(w, d, y, h), **kw)

    def rod(self, x, z, dia, y, h, color) -> None:
        self.add("cyl", x, z, dia, dia, y, h, color, self._round(dia, dia, y, h))

    def bar(self, x, z, length, dia, y, color, axis="x") -> None:
        w, d = (length, dia) if axis == "x" else (dia, length)
        self.add("cyl", x, z, w, d, y - dia / 2, dia, color, self._box(w, d, y - dia / 2, dia), axis=axis)

    def ball(self, x, z, dia, y, h, color, d=None, **kw) -> None:
        self.add("sphere", x, z, dia, d or dia, y, h, color, self._round(dia, d or dia, y, h), **kw)

    def turned(self, x, z, dia, y, h, color, profile, d=None) -> None:
        self.add("lathe", x, z, dia, d or dia, y, h, color, self._round(dia, d or dia, y, h), profile=[[round(a, 3), round(b, 3)] for a, b in profile])

    def slant(self, x0, z0, y0, x1, z1, y1, w0, w1, color, d0=None, d1=None) -> None:
        """A straight stick from one point up to another."""
        d0, d1 = d0 or w0, d1 or w1
        self.add("loft", x0, z0, w0, d0, y0, y1 - y0, color,
                 self._box(w0, d0, y0, 0) + [(x1 - x0 + sx * w1 / 2, y1, z1 - z0 + sz * d1 / 2) for sx in (-1, 1) for sz in (-1, 1)],
                 tx=x1, tz=z1, tw=w1, td=d1)

    def flat(self, x, z, y, h, pts, color, rot=0.0) -> None:
        """A level plate with an outline: an open flower, a lobed leaf."""
        w = 2 * max(abs(a) for a, _ in pts)
        d = 2 * max(abs(c) for _, c in pts)
        self.add("poly", x, z, w, d, y, h, color, [(a, yy, c) for a, c in pts for yy in (y, y + h)], pts=[[round(a / w, 4), round(c / d, 4)] for a, c in pts], rot=round(rot, 1))

    def upright(self, x, z, y, t, pts, color, rot=0.0) -> None:
        """A standing plate `t` thick whose outline (across, up) is measured from (x, y, z)."""
        w = 2 * max(abs(a) for a, _ in pts)
        lo, hi = min(c for _, c in pts), max(c for _, c in pts)
        h = hi - lo
        self.add("poly", x, z, w, t, y + lo, h, color, [(a, y + c, s * t / 2) for a, c in pts for s in (-1, 1)],
                 axis="z", pts=[[round(a / w, 4), round((c - lo) / h - 0.5, 4)] for a, c in pts], rot=round(rot, 1))

    def facing(self, x, z, y, t, pts, color, a: float) -> None:
        """A flower that looks outward in the direction `a` (radians, 0 = +x, a quarter turn = +z)."""
        self.upright(x, z, y, t, pts, color, math.degrees(a) - 90)

    def leaf(self, a: float, path: list[Pt], width: float, color: str, plan: list[Pt] | None = None, t: float = 0.005, cx: float = 0.0, cz: float = 0.0,
             d_top: float | None = None) -> None:
        """A leaf, petal or stem that runs outward in the direction `a` along `path` (distance, height)."""
        if path[-1][0] < path[0][0]:  # inward: the same thing seen from the other side
            path, a = [(-r, y) for r, y in path], a + math.pi
        r0, r1 = path[0][0], path[-1][0]
        length = r1 - r0
        side = []
        for i, (r, y) in enumerate(path):
            p, q = path[max(0, i - 1)], path[min(len(path) - 1, i + 1)]
            slope = (q[1] - p[1]) / max(1e-4, q[0] - p[0])
            v = min(t / 2 * math.sqrt(1 + slope * slope), max(t, 0.3 * abs(q[1] - p[1])))
            side.append(((r - r0) / length, max(0.0, y - v), max(0.0, y - v) + 2 * v))
        lo, hi = min(s[1] for s in side), max(s[2] for s in side)
        h = hi - lo
        mid = (r0 + r1) / 2
        x, z = cx + mid * math.cos(a), cz + mid * math.sin(a)
        self.blades += 1
        if self.plates and self.blades % self.plates:  # a narrow blade as a flat plate: a tenth of the triangles
            edge = [(r0 + s * length - mid, b) for s, b, _ in side] + [(r0 + s * length - mid, e) for s, _, e in reversed(side)]
            self.upright(x, z, 0, width * 0.6, edge, color, math.degrees(a))
            return
        plan = plan or [(0, 1), (1, 1)]
        pts = [(sx * width / 2 * w, yy, (s - 0.5) * length) for s, w in plan for sx in (-1, 1) for yy in (lo, hi)]
        kw = {"side": [[round(s, 4), round((b - lo) / h, 4), round((e - lo) / h, 4)] for s, b, e in side], "round": 0.5,
              "rot": round((math.degrees(a) - 90 + 180) % 360 - 180, 1)}
        if len(plan) > 2 or plan[0][1] != 1 or plan[1][1] != 1:
            kw["plan"] = [[round(s, 3), round(w, 3)] for s, w in plan]
        self.add("shell", x, z, width, length, lo, h, color, pts, **kw)

    # -- groups of parts

    def stems(self, tips: list[Pt], w: float, color: str = STEM, cx: float = 0.0, cz: float = 0.0, rot: float = 0.0, foot: float = 0.0) -> list[tuple[float, float, float]]:
        """Up to seven straight stems out of one foot in one upright plane; gives each tip as (x, z, y)."""
        tips = sorted(tips, key=lambda p: math.atan2(p[0], p[1] - foot))
        n = len(tips)
        gap = 2.6 * w if n <= 6 else w  # stems stand apart at the foot while the outline has points for it
        pts: list[Pt] = [(-(n - 1) / 2 * gap - w / 2, 0)]
        for i, (a, y) in enumerate(tips):
            pts += [(a - w / 2, y - foot), (a + w / 2, y - foot)]
            if i < n - 1:
                mid = (i + 1 - n / 2) * gap
                pts += [(mid - (gap - w) / 2, 0.005), (mid + (gap - w) / 2, 0.005)] if n <= 6 else [(mid, 0.012)]
        pts.append(((n - 1) / 2 * gap + w / 2, 0))
        self.upright(cx, cz, foot, w, pts, color, rot)
        c, s = math.cos(math.radians(rot)), math.sin(math.radians(rot))
        return [(cx + a * c, cz + a * s, y) for a, y in tips]

    def spray(self, planes: list[int], radius: float, low: float, high: float, w: float, color: str = STEM, squash: float = 1.0, off: float = 10.0) -> list[tuple[float, float, float]]:
        """Flower stems in fans turned round the middle: the outer ones lower. `squash` flattens the ring in depth."""
        out = []
        for k, n in enumerate(planes):
            rot = off + 180 * k / len(planes)
            wide = radius * math.hypot(math.cos(math.radians(rot)), squash * math.sin(math.radians(rot)))
            tips = []
            for i in range(n):
                q = (i + 0.5) / n * 2 - 1 + self.r.uniform(-0.12, 0.12) + (0.25 / n if k % 2 else -0.25 / n)
                y = high - (high - low) * min(1, abs(q)) ** 1.6 - self.r.uniform(0, 0.3) * (high - low)
                tips.append((q * wide, y))
            out += self.stems(tips, w, color, rot=rot)
        return out

    def row(self, z: float, xs: list[float], ys: list[float], w: float, color: str = STEM, rot: float = 0.0, cx: float = 0.0) -> list[tuple[float, float, float]]:
        """Up to seven thin stems that stand on one strip on the ground: a carpet's runner."""
        n = len(xs)
        pts: list[Pt] = [(xs[0] - 2 * w, 0), (xs[0] - 2 * w, 0.004)]
        for x, y in zip(xs, ys, strict=True):
            pts += [(x - w / 2, 0.005), (x, y), (x + w / 2, 0.005)]
        pts = pts[: 2 + 3 * n - 1] + [(xs[-1] + w / 2, 0)]
        self.upright(cx, z, 0, w, pts, color, rot)
        c, s = math.cos(math.radians(rot)), math.sin(math.radians(rot))
        return [(cx + x * c, z + x * s, y) for x, y in zip(xs, ys, strict=True)]

    def carpet(self, rows: int, per: int, W: float, D: float, low: float, high: float, w: float = 0.004, color: str = STEM) -> list[tuple[float, float, float]]:
        """Stems over a whole patch, in rows that are not quite straight, inside an oval."""
        out = []
        for k in range(rows):
            z = D * ((k + 0.5) / rows - 0.5) * 0.9
            half = W / 2 * math.sqrt(max(0.1, 1 - (2 * z / D) ** 2 * 0.8)) * 0.92
            xs = [half * ((i + 0.5) / per * 2 - 1) + self.r.uniform(-0.25, 0.25) * half / per + (0.35 if k % 2 else -0.35) * half / per for i in range(per)]
            ys = [self.r.uniform(low, high) for _ in range(per)]
            out += self.row(z, xs, ys, w, color, rot=self.r.uniform(-7, 7))
        return out

    def rosette(self, n: int, length: float, up: float, width: float, colors, plan=OVATE, t: float = 0.005, r0: float = 0.01, droop: float = 0.55,
                off: float = 0.0, jitter: float = 0.15, cx: float = 0.0, cz: float = 0.0, y0: float = 0.0) -> None:
        """Leaves from one foot: up to `up`, then over to `droop` of it at their tips."""
        for i in range(n):
            a = off + TAU * i / n + self.r.uniform(-jitter, jitter)
            f = self.r.uniform(0.82, 1.0)
            le, u = length * f, up * self.r.uniform(0.85, 1.0)
            path = [(r0, y0), (r0 + le * 0.22, y0 + u * 0.62), (r0 + le * 0.55, y0 + u), (r0 + le * 0.85, y0 + u * (0.45 + droop / 2)), (r0 + le, y0 + u * droop)]
            self.leaf(a, path, width * f, colors[i % len(colors)], plan, t, cx, cz)

    def bloom(self, x, z, y, pts, color, t=0.004, a: float | None = None) -> None:
        """One layer of a flower: level, or looking outward in the direction `a`."""
        if a is None:
            self.flat(x, z, y, t, pts, color)
        else:
            self.facing(x, z, y, t, pts, color, a)

    def mat(self, W: float, D: float, h: float, color: str, n: int = 12) -> None:
        """Low ragged ground under a patch."""
        pts = []
        for i in range(2 * n):
            q = (0.97 if i % 2 else 0.89) + self.r.uniform(-0.03, 0.03)
            pts.append((q * W / 2 * math.cos(TAU * i / 2 / n), q * D / 2 * math.sin(TAU * i / 2 / n)))
        self.flat(0, 0, 0, h, pts, color)

    def bush(self, rings: list[tuple[int, float]], rx: float, y: float, ry: float, width: float, colors, plan: list[Pt], t: float = 0.012, core: str | None = None,
             inner: float = 0.45, droop: float = 0.06, fill: float = 0.78) -> None:
        """A leafy crown round the point `y` up: leafy twigs in rings (how many, degrees up) that spring from a darker core."""
        if core:
            self.turned(0, 0, 2 * rx * fill, y - ry * fill, 2 * ry * fill, core, [(0.4, 0.02), (0.8, 0.18), (1, 0.45), (0.9, 0.7), (0.55, 0.93), (0, 1)])
        for k, (n, up) in enumerate(rings):
            for i in range(n):
                a = TAU * (i + 0.5 * (k % 2)) / n + 0.2 + self.r.uniform(-0.12, 0.12)
                e = math.radians(up + self.r.uniform(-6, 6))
                f = self.r.uniform(0.9, 1.0)
                c, s = max(0.06, math.cos(e)), math.sin(e)
                path = [(rx * f * c * q, y + ry * f * s * q + d) for q, d in ((inner, 0), ((inner + 1) / 2, droop * 0.7), (0.85, droop * 0.6), (1.0, 0))]
                self.leaf(a, path, width * f, colors[(i + k) % len(colors)], plan, t)

    def tiers(self, n: int, rx: float, y: float, ry: float, colors, core: str, low: float = -0.86, high: float = 0.93, leaves: int = 12, edge: str | None = None) -> None:
        """A dense leafy crown: ragged plates of leaves one over the other round a darker core. `edge` gives each leaf a rim."""
        foot = max(0.0, y - 0.76 * ry)
        self.turned(0, 0, 1.4 * rx, foot, y + 0.89 * ry - foot, core, [(0.45, 0), (0.85, 0.2), (1, 0.45), (0.8, 0.66), (0.4, 0.84), (0.22, 1), (0, 1)])
        gap = (high - low) * ry / n
        for i in range(n):
            q = low + (high - low) * (i + 0.5) / n
            r = rx * (1 - abs(q) ** 2.3) ** 0.5
            turn = self.r.uniform(0, TAU)
            ox, oz = self.r.uniform(-0.05, 0.05) * rx, self.r.uniform(-0.05, 0.05) * rx
            pts = []
            for k in range(2 * leaves):
                f = r * (self.r.uniform(0.92, 1.06) if k % 2 else self.r.uniform(0.7, 0.76))
                a = turn + TAU * k / (2 * leaves)
                pts.append((f * math.cos(a), f * math.sin(a)))
            yy = y + q * ry - gap / 2
            if edge:
                self.flat(ox, oz, yy, gap * 0.34, pts, edge)
                self.flat(ox, oz, yy + gap * 0.3, gap * 0.12, [(u * 0.86, v * 0.86) for u, v in pts], colors[i % len(colors)])
            else:
                self.flat(ox, oz, yy, gap * 0.42, pts, colors[i % len(colors)])

    @staticmethod
    def skin(rx: float, y: float, ry: float, lo: float, hi: float) -> float:
        """How far the leaf tips of a `tiers` crown reach at most between two heights."""
        q = max(0.0, (lo - y) / ry, (y - hi) / ry)
        return 1.1 * rx * math.sqrt(max(0.0, 1 - q ** 2.3))

    @staticmethod
    def on_dome(n: int, rx: float, y: float, ry: float, low: float, high: float, turn: float = 0.4) -> list[tuple[float, float, float, float]]:
        """`n` even places on a crown between two heights in degrees: (direction, x, z, y)."""
        out = []
        s0, s1 = math.sin(math.radians(low)), math.sin(math.radians(high))
        for i in range(n):
            s = s1 - (s1 - s0) * (i + 0.5) / n
            a = turn + i * 2.39996
            r = rx * math.sqrt(1 - s * s)
            out.append((a, r * math.cos(a), r * math.sin(a), y + ry * s))
        return out

    def clear(self, x: float, y: float, r: float, low: float, over: bool = False) -> float:
        """The depth for the front of a leaf on a wall, from `low` up, that no neighbour within reach shares; `over`: in front of them all."""
        near = [f for u, v, q, f in self.fronts if math.hypot(x - u, y - v) < r + q]
        front = max([low, *(f + 0.004 for f in near)]) if over else low
        while any(abs(front - f) < 0.0033 for f in near):
            front += 0.004
        self.fronts.append((x, y, r, front))
        return front

    def along(self, pts: list[Pt], w: float, front: float) -> None:
        """Tell `clear` about a stem."""
        for (x0, y0), (x1, y1) in zip(pts, pts[1:], strict=False):
            self.fronts += [(x0 + (x1 - x0) * j / 12, y0 + (y1 - y0) * j / 12, w, front) for j in range(13)]

    def vine(self, pts: list[Pt], w: float, z: float, t: float, color: str) -> None:
        """A stem on a wall or fence: a band of even width along up to twelve points (across, up)."""
        left, right = [], []
        for i, (x, y) in enumerate(pts):
            (x0, y0), (x1, y1) = pts[max(0, i - 1)], pts[min(len(pts) - 1, i + 1)]
            le = math.hypot(x1 - x0, y1 - y0)
            nx, ny = -(y1 - y0) / le * w / 2, (x1 - x0) / le * w / 2
            left.append((x + nx, max(0.0, y + ny)))
            right.append((x - nx, max(0.0, y - ny)))
        self.upright(0, z, 0, t, left + right[::-1], color)

    # -- the end

    def data(self) -> dict:
        wall = self.meta.get("mount") == "wall"
        xs, ys, zs = zip(*self.reach, strict=True)
        x_mid, z_mid = (min(xs) + max(xs)) / 2, (min(zs) + max(zs)) / 2
        y_low = min(ys) if wall else 0.0
        self.W, self.D, self.H = (math.ceil(v * 1000 - 1e-6) / 1000 for v in (max(xs) - min(xs), max(zs) - min(zs), max(ys) - y_low))
        if not wall:
            # a turned part's own box may be longer than the item is deep
            self.W, self.D = (math.ceil(max(v, *(p[k] for p in self.m)) * 1000 - 1e-6) / 1000 for v, k in ((self.W, "w"), (self.D, "d")))
        W, D, H = self.W, self.D, self.H
        self.parts = []
        for p in self.m:
            q = {**p, "x": round((p["x"] - x_mid) / W, 4), "z": round((p["z"] - z_mid) / D, 4), "w": round(min(1, max(0.001, p["w"] / W)), 4),
                 "d": round(min(1, max(0.001, p["d"] / D)), 4), "y": round(max(0, (p["y"] - y_low) / H), 4), "h": round(min(1, max(0.001, p["h"] / H)), 4)}
            if p["shape"] == "loft":
                q.update(tx=round((p["tx"] - x_mid) / W, 4), tz=round((p["tz"] - z_mid) / D, 4), tw=round(max(0.001, p["tw"] / W), 4), td=round(max(0.001, p["td"] / D), 4))
            if q.get("rot") == 0:
                del q["rot"]
            for colours, role in ((self.flowers, "accent"), (self.leaves, "plant"), (self.timber, "wood")):
                if p["color"] in colours:
                    q["finish"] = role
            self.parts.append(q)
        names = {}
        used = {p.get("finish") for p in self.parts}
        for role, word in (("accent", "main"), ("plant", "plant"), ("wood", "wood")):
            if role in used:
                names[role] = word
        self.meta["role_names"] = names
        if not self.symbol:
            if self.box_symbol:
                self.symbol = [{"shape": "rect", "x": 0, "z": 0, "w": 1, "d": 1, "fill": True}]
            else:
                self.symbol = [{"shape": "circle", "x": 0, "z": 0, "r": 0.5}]
            s = min(W, D)
            for i in range(5):
                a = 0.4 + TAU * i / 5
                self.symbol.append({"shape": "circle", "x": round(0.27 * math.cos(a), 3), "z": round(0.27 * math.sin(a), 3), "r": round(0.13 if W / s < 3 and D / s < 3 else 0.2, 3)})
        return super().data()


# ----------------------------------------------------------------- 91-100: spring and woodland

BELL = [(0.3, 1), (0.72, 0.82), (0.7, 0.35), (1, 0)]


def bluebell() -> Plant:
    it = Plant("bluebell_drift", "English bluebell drift", ["bulb", "spring", "hyacinthoides", "woodland", "wildflower"])
    feet = [(-0.3, 0.02), (-0.13, -0.12), (-0.08, 0.13), (0.1, -0.02), (0.27, -0.11), (0.3, 0.12), (0.12, 0.17)]
    for i, (x, z) in enumerate(feet):
        a = 0.2 + it.r.uniform(-0.6, 0.6) + (math.pi if i in (0, 1, 4) else 0)
        top = it.r.uniform(0.27, 0.34)
        path = [(0, 0), (0.015, top * 0.6), (0.045, top * 0.92), (0.085, top), (0.125, top * 0.9)]
        it.leaf(a, path, 0.007, "#6a7f4a", t=0.007, cx=x, cz=z)
        for k, (r, y) in enumerate(((0.034, top * 0.84), (0.06, top * 0.96), (0.092, top * 0.99), (0.122, top * 0.92))):
            side = 0.007 if k % 2 else -0.007
            it.turned(x + r * math.cos(a) - side * math.sin(a), z + r * math.sin(a) + side * math.cos(a), 0.04 - 0.003 * k, y - 0.047, 0.046, "#5a5fc8" if k % 2 else "#6e74d8", BELL)
        for j in range(3):
            b = a + 1.2 + j * 2.0 + it.r.uniform(-0.3, 0.3)
            le = it.r.uniform(0.13, 0.19)
            it.leaf(b, [(0.004, 0), (le * 0.25, 0.09), (le * 0.6, 0.125), (le, 0.05)], 0.017, GROW[j % 3], STRAP, 0.004, x, z)
    it.flowers, it.leaves = {"#5a5fc8", "#6e74d8"}, set(GROW)
    return it


def snowdrop() -> Plant:
    it = Plant("snowdrop_clump", "Snowdrop clump", ["bulb", "winter", "galanthus", "woodland", "white flower"])
    for i in range(9):
        a = 0.35 + TAU * i / 9 + it.r.uniform(-0.2, 0.2)
        r0 = 0.012 if i % 2 else 0.035
        top = it.r.uniform(0.125, 0.16)
        x, z = r0 * math.cos(a), r0 * math.sin(a)
        it.leaf(a, [(0, 0), (0.008, top * 0.7), (0.02, top * 0.98), (0.032, top), (0.042, top * 0.9)], 0.0035, "#6f9a5c", t=0.0035, cx=x, cz=z)
        fx, fz = x + 0.042 * math.cos(a), z + 0.042 * math.sin(a)
        it.turned(fx, fz, 0.011, top * 0.9 - 0.009, 0.012, "#5b8f3f", [(0.7, 0), (1, 0.35), (0.6, 0.9), (0, 1)])
        it.turned(fx, fz, 0.03, top * 0.9 - 0.037, 0.03, "#fbfbf6", [(0.3, 0.1), (0.8, 0), (1, 0.28), (0.62, 0.75), (0.25, 1)])
    for i in range(17):
        a = TAU * i / 17 + it.r.uniform(-0.15, 0.15)
        le = it.r.uniform(0.05, 0.095)
        r0 = 0.012 + 0.03 * (i % 3) / 2
        it.leaf(a, [(r0, 0), (r0 + le * 0.3, 0.06), (r0 + le * 0.65, 0.085), (r0 + le, 0.06)], 0.009, ("#5f8a68", "#74a07c", "#4d7a58")[i % 3], STRAP, 0.0025)
    it.flowers, it.leaves = {"#fbfbf6"}, {"#5f8a68", "#74a07c", "#4d7a58"}
    return it


def grape_hyacinth() -> Plant:
    it = Plant("grape_hyacinth_cluster", "Grape hyacinth cluster", ["bulb", "spring", "muscari", "blue flower"])
    prof = [(0.35, 0), (0.95, 0.06), (0.8, 0.17), (1, 0.27), (0.76, 0.38), (0.92, 0.48), (0.66, 0.59), (0.78, 0.68), (0.5, 0.79), (0.58, 0.87), (0, 1)]
    tips = it.spray([3, 4, 4], 0.085, 0.12, 0.165, 0.006, "#6f9a4c", off=20)
    for i, (x, z, y) in enumerate(tips):
        s = it.r.uniform(0.9, 1.1)
        it.turned(x, z, 0.034 * s, y - 0.04, 0.058 * s, "#3b4fb8" if i % 2 else "#4a62cc", prof)
        it.ball(x, z, 0.014 * s, y - 0.044 + 0.054 * s, 0.013, "#9fb4ea")
    for i in range(18):
        a = TAU * i / 18 + it.r.uniform(-0.15, 0.15)
        le = it.r.uniform(0.09, 0.14)
        it.leaf(a, [(0.01, 0), (0.01 + le * 0.3, 0.075), (0.01 + le * 0.6, 0.085), (0.01 + le, 0.012)], 0.009, GROW[i % 3], STRAP, 0.003)
    it.flowers, it.leaves = {"#3b4fb8", "#4a62cc"}, set(GROW)
    return it


def wood_anemone() -> Plant:
    it = Plant("wood_anemone_carpet", "Wood anemone carpet", ["spring", "windflower", "nemorosa", "woodland", "ground cover", "white flower"])
    it.mat(0.62, 0.55, 0.007, "#4f6e38")
    leaf = rays([(20, 0.042), (62, 0.05), (140, 0.046), (182, 0.05), (262, 0.046), (305, 0.05)], 0.022, 0.012)
    tips = it.carpet(6, 5, 0.58, 0.52, 0.06, 0.085)
    for i, (x, z, y) in enumerate(tips):
        if i % 2 == 0:
            it.flat(x, z, y + 0.028, 0.004, petals(6, 0.032, 0.3, 0.6, it.r.uniform(0, 1)), "#fbfaf6" if i % 4 else "#f7e9f0")
            it.turned(x, z, 0.017, y - 0.012, 0.047, "#f0c93a", [(0.15, 0), (0.15, 0.82), (1, 0.88), (0.7, 1), (0, 1)])
            it.flat(x, z, y - 0.012, 0.004, leaf, GROW[i % 3], it.r.uniform(0, 90))
        elif i % 4 == 1:
            it.flat(x, z, y - 0.004, 0.004, leaf, GROW[i % 3], it.r.uniform(0, 90))
    it.flowers, it.leaves = {"#fbfaf6", "#f7e9f0"}, set(GROW)
    return it


def hellebore() -> Plant:
    it = Plant("hellebore_nodding", "Hellebore with nodding blooms", ["lenten rose", "christmas rose", "winter", "evergreen perennial", "woodland"])
    leaf = rays([(-78, 0.1), (-42, 0.13), (-12, 0.15), (18, 0.15), (48, 0.13), (84, 0.1)], 0.042, 0.02)
    for i in range(9):
        a = TAU * i / 9 + it.r.uniform(-0.15, 0.15)
        r, y = (0.12, 0.2) if i % 2 else (0.15, 0.13)
        y += it.r.uniform(-0.015, 0.015)
        it.leaf(a, [(0.01, 0), (0.05, y * 0.7), (r + 0.01, y + 0.003)], 0.008, "#7d8f4a", t=0.008)
        it.flat(r * math.cos(a), r * math.sin(a), y, 0.005, leaf, DEEP[i % 3], math.degrees(a))
    for i in range(8):
        a = 0.25 + TAU * i / 8 + it.r.uniform(-0.2, 0.2)
        top = it.r.uniform(0.31, 0.4) if i % 2 else it.r.uniform(0.25, 0.3)
        r = 0.1 if i % 2 else 0.17
        it.leaf(a, [(0.005, 0), (r * 0.4, top * 0.75), (r * 0.8, top), (r, top - 0.012)], 0.008, "#8a6a55", t=0.008)
        x, z = r * math.cos(a), r * math.sin(a)
        c = ("#8e3a63", "#b4688c", "#e7d3dc")[i % 3]
        it.turned(x, z, 0.082, top - 0.052, 0.045, c, [(0.5, 0.2), (0.92, 0), (1, 0.1), (0.78, 0.62), (0.3, 1), (0, 1)])
        it.facing(x + 0.032 * math.cos(a), z + 0.032 * math.sin(a), top - 0.036, 0.005, petals(5, 0.045, 0.45, 0.7, 0.31), c, a)
        it.facing(x + 0.036 * math.cos(a), z + 0.036 * math.sin(a), top - 0.036, 0.008, star(8, 0.017, 0.6), "#e9e3a0", a)
    it.flowers, it.leaves = {"#8e3a63", "#b4688c", "#e7d3dc"}, set(DEEP)
    return it


def primrose() -> Plant:
    it = Plant("primrose_rosette", "Primrose rosette", ["spring", "primula vulgaris", "wildflower", "yellow flower"])
    wavy = [(0, 0.3), (0.2, 0.5), (0.3, 0.72), (0.38, 0.66), (0.5, 0.92), (0.58, 0.84), (0.7, 1), (0.78, 0.88), (0.9, 0.72), (1, 0.15)]
    it.rosette(8, 0.13, 0.03, 0.05, ("#5c9a45", "#6fae52"), wavy, 0.004, droop=0.35)
    it.rosette(6, 0.095, 0.055, 0.045, ("#79b85a", "#69a84e"), wavy, 0.004, off=0.35, droop=0.7)
    for i, (x, z, y) in enumerate(it.spray([5, 4, 4], 0.075, 0.07, 0.105, 0.004, "#a8b878", off=15)):
        off = it.r.uniform(0, 1)
        it.flat(x, z, y, 0.003, petals(5, 0.021, 0.35, 0.62, off, 0.82), "#f7eda0" if i % 3 else "#fbf5c4")
        it.flat(x, z, y + 0.0015, 0.0035, star(5, 0.0095, 0.5, off), "#eec22c")
    it.flowers, it.leaves = {"#f7eda0", "#fbf5c4"}, {"#5c9a45", "#6fae52", "#79b85a", "#69a84e"}
    return it


def fritillary() -> Plant:
    it = Plant("snakeshead_fritillary_patch", "Snakeshead fritillary patch", ["bulb", "spring", "chequered bells", "meadow", "wildflower"])
    feet = [(-0.09, 0.03, 0.26), (-0.04, -0.05, 0.3), (0.02, 0.06, 0.24), (0.05, -0.03, 0.29), (0.11, 0.04, 0.26), (-0.03, 0.01, 0.2)]
    for i, (x, z, top) in enumerate(feet):
        a = (2.6, 0.5, 1.4, 0.2, 0.9, 1.9)[i]
        it.leaf(a, [(0, 0), (0.008, top * 0.7), (0.022, top * 0.98), (0.034, top), (0.045, top * 0.93)], 0.005, "#7f8f62", t=0.005, cx=x, cz=z)
        fx, fz, y = x + 0.045 * math.cos(a), z + 0.045 * math.sin(a), top * 0.93 - 0.05
        dark, pale = ("#6d2a55", "#c89ab8") if i != 3 else ("#e9ecd8", "#b9c79a")
        it.turned(fx, fz, 0.044, y, 0.052, dark, [(0.6, 0.12), (0.88, 0), (1, 0.25), (0.98, 0.7), (0.6, 0.94), (0.2, 1)])
        for k, q in enumerate((0.93, 1.03, 1.04)):
            pts = []
            for j in range(6):
                for u, f in ((-0.25, 0.55), (-0.23, 1), (0.23, 1), (0.25, 0.55)):
                    b = TAU * (j + u + k * 0.5) / 6
                    pts.append((f * q * 0.0222 * math.cos(b), f * q * 0.0222 * math.sin(b)))
            it.flat(fx, fz, y + 0.0045 + 0.0105 * k, 0.0098, pts, pale)
        for j in range(3):
            b = a + 1.4 + j * 1.9
            lo = top * (0.12 + 0.2 * j)
            lean = 0.008 * lo / (0.7 * top)
            it.leaf(b, [(-0.003, lo), (0.03, lo + 0.055), (0.065, lo + 0.06)], 0.009, ("#6d8f6a", "#7fa27a")[j % 2], STRAP, 0.003, x + lean * math.cos(a), z + lean * math.sin(a))
    it.flowers, it.leaves = {"#6d2a55"}, {"#6d8f6a", "#7fa27a"}
    return it


def bleeding_heart() -> Plant:
    it = Plant("bleeding_heart_arching", "Bleeding heart with arching flower stems", ["dicentra", "lamprocapnos", "spring", "perennial", "pink hearts", "shade"])
    hp = [(0, 0.004), (0.008, 0.012), (0.017, 0.01), (0.021, -0.001), (0.016, -0.014), (0.005, -0.026), (-0.005, -0.026), (-0.016, -0.014), (-0.021, -0.001), (-0.017, 0.01), (-0.008, 0.012)]
    drop = [(-0.0045, 0.002), (0.0045, 0.002), (0.0085, -0.009), (0, -0.016), (-0.0085, -0.009)]
    for deg, reach, top in ((12, 0.36, 0.5), (165, 0.38, 0.54), (62, 0.3, 0.42), (118, 0.3, 0.46)):
        a = math.radians(deg)
        path = [(0.01, 0), (reach * 0.2, top * 0.66), (reach * 0.5, top * 0.97), (reach * 0.72, top), (reach, top * 0.82)]
        it.leaf(a, path, 0.008, "#a5605a", t=0.008)
        for k in range(5):
            q = 0.46 + 0.13 * k
            r = reach * q
            y = top * (0.945 if k == 0 else 0.99 if k == 1 else 1.0 if k == 2 else 0.955 if k == 3 else 0.845)
            s = 1.15 - 0.1 * k
            x, z = r * math.cos(a), r * math.sin(a)
            turn = deg if k % 2 else deg + 40
            it.upright(x, z, y - 0.016 * s, 0.014 * s, [(u * s, v * s) for u, v in hp], "#e2417f" if k % 2 else "#ea5b93", turn)
            it.upright(x, z, y - 0.042 * s, 0.009 * s, [(u * s, v * s) for u, v in drop], "#fdf3f6", turn)
    for i in range(14):
        a = TAU * i / 14 + it.r.uniform(-0.2, 0.2)
        le = it.r.uniform(0.17, 0.26)
        up = (0.3, 0.2, 0.25)[i % 3]
        it.leaf(a, [(0.01, 0), (le * 0.3, up * 0.75), (le * 0.65, up), (le, up * 0.8)], 0.115, ("#5f9f5a", "#76b36c", "#4f8d4e")[i % 3], shoot(4, 0.3, 0.12, 0.75), 0.005)
    it.flowers, it.leaves = {"#e2417f", "#ea5b93"}, {"#5f9f5a", "#76b36c", "#4f8d4e"}
    return it


def lily_of_the_valley() -> Plant:
    it = Plant("lily_of_the_valley_patch", "Lily of the valley patch", ["convallaria", "scented", "white bells", "spring", "ground cover", "shade"])
    feet = [(-0.12, 0.02), (-0.05, -0.07), (-0.02, 0.07), (0.05, -0.02), (0.13, -0.06), (0.13, 0.06)]
    for i, (x, z) in enumerate(feet):
        a = (0.4, 2.7, 0.9, 1.2, 0.2, 2.2)[i]
        top = it.r.uniform(0.17, 0.21)
        it.leaf(a, [(0, 0), (0.01, top * 0.6), (0.03, top * 0.92), (0.055, top), (0.085, top * 0.88)], 0.0045, "#8fb868", t=0.0045, cx=x, cz=z)
        for k, (r, q) in enumerate(((0.02, 0.8), (0.037, 0.955), (0.055, 0.995), (0.071, 0.965), (0.085, 0.885))):
            s = 0.006 if k % 2 else -0.006
            it.turned(x + r * math.cos(a) - s * math.sin(a), z + r * math.sin(a) + s * math.cos(a), 0.021 - 0.0012 * k, top * q - 0.021, 0.02, "#fbfbf4", [(0.95, 0), (0.75, 0.15), (1, 0.45), (0.75, 0.85), (0.2, 1)])
        for j in range(3 if i % 2 else 2):
            b = a + 1.6 + 2.6 * j + it.r.uniform(-0.3, 0.3)
            up = it.r.uniform(0.14, 0.18)
            it.leaf(b, [(0.003, 0), (0.02, up * 0.5), (0.05, up * 0.95), (0.085, up)], 0.052, DEEP[(i + j) % 3] if j else GROW[1], LANCE, 0.004, x, z)
    it.flowers, it.leaves = {"#fbfbf4"}, {*DEEP, GROW[1]}
    return it


def winter_aconite() -> Plant:
    it = Plant("winter_aconite_carpet", "Winter aconite carpet", ["eranthis", "bulb", "yellow flower", "early spring", "woodland", "ground cover"])
    it.mat(0.5, 0.46, 0.007, "#5f7a3c")
    for i, (x, z, y) in enumerate(it.carpet(5, 3, 0.46, 0.42, 0.045, 0.07, 0.006, "#8a9a58")):
        s = it.r.uniform(0.95, 1.2)
        off = it.r.uniform(0, 60)
        it.flat(x, z, y - 0.006, 0.003, blunt(8, 0.036 * s, 0.4, 0.42), ("#4f9a3c", "#62ad48")[i % 2], off)
        it.turned(x, z, 0.044 * s, y - 0.004, 0.024 * s, "#f6cf1c", [(0.25, 0), (0.8, 0.3), (1, 0.85), (0.92, 1), (0.6, 0.4), (0, 0.35)])
        it.flat(x, z, y + 0.003, 0.012, petals(6, 0.0225 * s, 0.7, 0.7), "#fbdf3e", off)
    it.flowers, it.leaves = {"#f6cf1c", "#fbdf3e"}, {"#4f9a3c", "#62ad48"}
    return it


# ----------------------------------------------------------------- 101-110: summer borders

def sweet_pea() -> Plant:
    it = Plant("sweet_pea_wigwam", "Sweet peas on a cane wigwam", ["lathyrus", "climber", "scented", "cut flower", "annual", "tepee"])
    H, R = 2.0, 0.33
    for i in range(6):
        a = 0.26 + TAU * i / 6
        it.slant(R * math.cos(a), R * math.sin(a), 0, -0.045 * math.cos(a), -0.045 * math.sin(a), H, 0.014, 0.012, "#c9a566")
    it.rod(0, 0, 0.05, H * 0.87, 0.03, "#8a6b3f")

    def on(y: float) -> float:
        return R - (R + 0.045) * y / H

    it.turned(0, 0, 0.5, 0, 0.3, "#5a8f56", [(0.8, 0), (1, 0.4), (0.6, 0.9), (0, 1)])
    greens = ("#6a9f63", "#7db274", "#5a8f56")
    for i in range(6):
        a = 0.26 + TAU * i / 6
        spans = ((0.0, 0.95, 0.27), (0.75, 1.68, 0.19))
        for lo, hi, wide in spans:
            m = (lo + hi) / 2
            it.leaf(a, [(on(lo) + 0.008, lo), (on(m) + 0.02, m), (on(hi) + 0.006, hi)], wide, greens[(i + (lo > 0)) % 3], shoot(7 if hi > 1 else 6, 0, 0.35, 0.7), 0.008)
    wing = [(0, -0.026), (0.018, -0.02), (0.038, 0.002), (0.036, 0.026), (0.018, 0.034), (0, 0.026), (-0.018, 0.034), (-0.036, 0.026), (-0.038, 0.002), (-0.018, -0.02)]
    keel = [(0, -0.022), (0.013, -0.008), (0.011, 0.008), (0, 0.015), (-0.011, 0.008), (-0.013, -0.008)]
    tones = (("#e87fb4", "#f9dbe8"), ("#9b6cc8", "#d8c4ee"), ("#fbf4f2", "#f6d9e4"), ("#c22a5a", "#ea7f9f"), ("#f2a5b8", "#fdeef0"))
    for i in range(20):
        a = 0.26 + TAU * (i % 6) / 6
        y = 0.42 + 0.36 * (i // 6) + 0.12 * (i * 2 % 3)
        r = on(y) + 0.03
        big, small = tones[i % 5]
        x, z = r * math.cos(a), r * math.sin(a)
        s = 1.85
        it.facing(x, z, y, 0.02, [(u * s, v * s) for u, v in wing], big, a)
        it.facing(x + 0.012 * math.cos(a), z + 0.012 * math.sin(a), y - 0.006, 0.018, [(u * s, v * s) for u, v in keel], small, a)
    it.leaves = {"#6a9f63", "#7db274", "#5a8f56"}
    return it


def snapdragon() -> Plant:
    it = Plant("snapdragon_spires", "Snapdragon spires", ["antirrhinum", "bedding", "cottage garden", "cut flower", "annual"])
    pairs = (("#e0457c", "#f7a8bf"), ("#f4c22e", "#fbe487"), ("#c8263a", "#ee6a5e"), ("#f7efe6", "#fbe9a6"), ("#ef7f3c", "#fbc46a"))
    for i, (x, z, y) in enumerate(it.spray([3, 3, 2], 0.17, 0.5, 0.7, 0.012, off=12)):
        c, c2 = pairs[i % 5]
        s = it.r.uniform(0.9, 1.05)
        h = 0.27 * s
        it.turned(x, z, 0.066 * s, y - h, h, c, [(0.3, 0), (1, 0.05), (0.62, 0.17), (0.95, 0.24), (0.55, 0.37), (0.82, 0.44), (0.45, 0.57), (0.66, 0.64), (0.34, 0.76), (0.46, 0.82), (0.15, 1)])
        it.turned(x, z, 0.022, y - 0.02, 0.055, "#8fb04e", [(0.8, 0), (1, 0.25), (0.6, 0.6), (0, 1)])
        for k, (q, r) in enumerate(((0.09, 0.05), (0.28, 0.046), (0.48, 0.038))):
            it.flat(x, z, y - h + h * q - 0.004, 0.012, petals(5, r * s, 0.5, 0.66, k * 0.6 + i), c2 if k % 2 == 0 else c)
    for i in range(17):
        a = TAU * i / 17 + it.r.uniform(-0.15, 0.15)
        up, le = ((0.12, 0.17), (0.24, 0.16), (0.34, 0.15), (0.2, 0.19))[i % 4]
        it.leaf(a, [(0.012, 0), (le * 0.35, up * 0.75), (le * 0.7, up), (le, up * 0.9)], 0.034, GROW[i % 3], LANCE, 0.005)
    it.leaves = set(GROW)
    return it


def sweet_william() -> Plant:
    it = Plant("sweet_william_cushion", "Sweet William flower cushion", ["dianthus barbatus", "biennial", "cottage garden", "scented", "cut flower"])
    heads = [(0.0, 0.0, 0.235), (-0.108, 0.03, 0.19), (0.105, 0.045, 0.195), (-0.05, -0.1, 0.205), (0.065, -0.095, 0.205), (-0.01, 0.112, 0.185)]
    for i, (x, z, y) in enumerate(heads):
        it.leaf(math.atan2(z, x), [(0.0, 0), (math.hypot(x, z) * 0.6 + 0.004, y * 0.55), (math.hypot(x, z) + 0.008, y - 0.02)], 0.011, STEM, t=0.011)
        it.turned(x, z, 0.12, y - 0.045, 0.052, "#4e7f3e" if i % 2 else "#5b8f48", [(0.12, 0), (0.75, 0.5), (1, 0.8), (0.7, 0.95), (0, 1)])
        rim, eye = (("#f6dfe6", "#b0143c"), ("#d92a5c", "#fbeef0"), ("#f29ab8", "#8f0f34"))[i % 3]
        for k in range(4 if i in (0, 3) else 3):
            b = 0.5 + i + TAU * k / 3
            r = 0.0 if k == 3 else 0.041
            fy = y + (0.012 if k == 3 else 0.0015 + 0.002 * k)
            fx, fz = x + r * math.cos(b), z + r * math.sin(b)
            it.flat(fx, fz, fy, 0.005, blunt(5, 0.037, 0.42, 0.72, b), rim)
            it.flat(fx, fz, fy + 0.003, 0.004, star(5, 0.018, 0.6, b), eye)
    for i in range(8):
        a = TAU * i / 8 + it.r.uniform(-0.15, 0.15)
        up = 0.15 if i % 2 else 0.1
        it.leaf(a, [(0.01, 0), (0.06, up * 0.8), (0.13, up), (0.215, up * 0.6)], 0.06, DEEP[i % 3], LANCE, 0.005)
    it.leaves = set(DEEP)
    return it


def scabious() -> Plant:
    it = Plant("scabious_pincushion", "Scabious pincushion flowers", ["scabiosa", "perennial", "butterflies", "bees", "blue flower", "wildflower"])
    for i, (x, z, y) in enumerate(it.spray([4, 3, 4], 0.17, 0.3, 0.5, 0.006, off=8)):
        s = it.r.uniform(0.9, 1.1)
        it.flat(x, z, y, 0.005, blunt(8, 0.04 * s, 0.6, 0.72, i), "#8f8fd8" if i % 2 else "#a3a0e2")
        it.flat(x, z, y + 0.0045, 0.006, star(10, 0.027 * s, 0.7, i), "#b9b6ec")
        it.turned(x, z, 0.036 * s, y - 0.01, 0.028 * s, "#e3e0f4", [(0.3, 0), (0.5, 0.35), (1, 0.62), (0.8, 0.85), (0.35, 1), (0, 1)])
    it.rosette(10, 0.18, 0.11, 0.075, GREY[:2] + ("#6f9468",), shoot(4, 0.2, 0.2, 0.9), 0.005, droop=0.6)
    it.rosette(6, 0.11, 0.17, 0.06, ("#7fa276", "#6f9468"), shoot(3, 0.2, 0.2, 0.8), 0.005, off=0.4, droop=0.8)
    it.flowers, it.leaves = {"#8f8fd8", "#a3a0e2", "#b9b6ec"}, {*GREY[:2], "#6f9468", "#7fa276"}
    return it


def cornflower() -> Plant:
    it = Plant("cornflower_clump", "Cornflower clump", ["centaurea cyanus", "bachelor's button", "annual", "blue flower", "meadow", "wildflower"])
    for i, (x, z, y) in enumerate(it.spray([4, 4, 3], 0.17, 0.42, 0.66, 0.007, "#8aa287", off=8)):
        it.turned(x, z, 0.024, y - 0.026, 0.03, "#6d8557", [(0.3, 0), (1, 0.35), (0.7, 0.9), (0.5, 1)])
        it.flat(x, z, y, 0.004, [(q * 0.042 * math.cos(b), q * 0.042 * math.sin(b)) for j in range(8) for u, q in ((-0.5, 0.3), (-0.22, 1), (0.22, 0.94)) for b in [i + TAU * (j + u) / 8]], "#3f63d8" if i % 3 else "#5a7ce6")
        it.flat(x, z, y + 0.0035, 0.007, star(8, 0.023, 0.5, i), "#2f4bb8")
        it.turned(x, z, 0.018, y + 0.006, 0.014, "#6a3fa0", [(0.6, 0), (1, 0.6), (0.6, 1), (0, 0.9)])
    for i in range(12):
        a = TAU * i / 12 + it.r.uniform(-0.2, 0.2)
        up = (0.42, 0.24, 0.33)[i % 3]
        le = (0.13, 0.17, 0.15)[i % 3]
        it.leaf(a, [(0.01, 0), (le * 0.35, up * 0.7), (le * 0.75, up), (le, up * 0.95)], 0.016, GREY[i % 3], STRAP, 0.004)
    it.flowers, it.leaves = {"#3f63d8", "#5a7ce6", "#2f4bb8"}, set(GREY)
    return it


def zinnia() -> Plant:
    it = Plant("zinnia_patch", "Zinnia patch", ["annual", "cut flower", "summer", "bright", "double flowers"])
    tones = (("#e8367a", "#f27aa6"), ("#f2742a", "#f9a45a"), ("#d42434", "#ea5a58"), ("#f3b82a", "#fad66a"), ("#c63aa0", "#e07cc4"))
    for i, (x, z, y) in enumerate(it.spray([4, 4], 0.23, 0.36, 0.52, 0.011, off=14)):
        c, c2 = tones[i % 5]
        s = it.r.uniform(0.9, 1.1)
        it.flat(x, z, y, 0.006, blunt(8, 0.056 * s, 0.6, 0.72, i), c)
        it.flat(x, z, y + 0.007, 0.006, blunt(8, 0.041 * s, 0.6, 0.72, i + 0.4), c2)
        it.turned(x, z, 0.044 * s, y - 0.014, 0.036, c, [(0.3, 0), (0.5, 0.4), (1, 0.7), (0.75, 0.88), (0, 0.9)])
        it.flat(x, z, y + 0.0185, 0.008, star(9, 0.0125 * s, 0.6), "#f6d13a")
    for i in range(22):
        a = TAU * i / 22 + it.r.uniform(-0.12, 0.12)
        up, le = ((0.1, 0.19), (0.2, 0.21), (0.31, 0.19), (0.25, 0.15))[i % 4]
        it.leaf(a, [(0.012, 0), (le * 0.35, up * 0.75), (le * 0.7, up), (le, up * 0.9)], 0.06, GROW[i % 3], OVATE, 0.005)
    it.leaves = set(GROW)
    return it


def sea_holly() -> Plant:
    it = Plant("sea_holly_spiny", "Holly-leaved sea holly", ["eryngium", "thistle", "steel blue", "perennial", "dry garden", "spiky"])
    for i, (x, z, y) in enumerate(it.spray([4, 4, 3], 0.2, 0.42, 0.66, 0.009, "#6f86a8", off=8)):
        s = it.r.uniform(0.85, 1.1)
        it.flat(x, z, y - 0.004, 0.004, star(8, 0.07 * s, 0.24, i), "#8fa8cc" if i % 2 else "#7a94c0")
        it.flat(x, z, y + 0.003, 0.004, star(6, 0.05 * s, 0.3, i + 0.5), "#a9bcd8")
        it.turned(x, z, 0.036 * s, y - 0.006, 0.058 * s, "#4f69a8", [(0.6, 0), (1, 0.15), (0.88, 0.3), (0.98, 0.42), (0.74, 0.58), (0.78, 0.7), (0.4, 0.88), (0, 1)])
    holly = [(0, 0.2), (0.14, 0.35), (0.24, 0.95), (0.33, 0.5), (0.45, 1), (0.54, 0.5), (0.66, 0.9), (0.74, 0.4), (0.86, 0.6), (0.92, 0.2), (1, 0.02)]
    it.rosette(9, 0.24, 0.09, 0.12, ("#6b8f86", "#86a79c", "#587c74"), holly, 0.006, droop=0.6)
    it.rosette(6, 0.17, 0.2, 0.09, ("#7d9fa0", "#8fb0b4"), holly, 0.006, off=0.3, droop=0.9)
    it.flowers, it.leaves = {"#8fa8cc", "#7a94c0", "#a9bcd8", "#4f69a8"}, {"#6b8f86", "#86a79c", "#587c74", "#7d9fa0", "#8fb0b4"}
    return it


def phlox() -> Plant:
    it = Plant("garden_phlox_clump", "Garden phlox clump", ["paniculata", "perennial", "scented", "border", "tall", "pink flower"])
    dome = [(0.12, 0), (0.7, 0.12), (1, 0.38), (0.88, 0.66), (0.5, 0.92), (0, 1)]
    cross = [(q * math.cos(b), q * math.sin(b)) for j in range(4) for u, q in ((-0.5, 0.01), (-0.17, 0.05), (0, 0.095), (0.17, 0.05)) for b in [TAU * (j + u) / 4]]
    pinks = ("#f3a3cb", "#ea86ba", "#f7bcd9")
    for i, (x, z, y) in enumerate(it.spray([3, 2], 0.27, 0.66, 0.9, 0.012, off=28)):
        s = it.r.uniform(0.95, 1.08)
        it.turned(x, z, 0.125 * s, y - 0.04, 0.125 * s, "#dd78ae", dome)
        for k in range(8):  # five round the side, two on the shoulder, one on top
            b = i * 1.1 + 0.9 + TAU * k / 5
            if k < 5:
                r = 0.061 * s
                it.facing(x + r * math.cos(b), z + r * math.sin(b), y + (0.006 + 0.02 * (k % 2)) * s, 0.014, petals(5, 0.047 * s, 0.35, 0.78, 0.3), pinks[k % 3], b)
            else:
                b = 1.2 + i + math.pi * k
                r, up = (0.0, 0.083) if k == 7 else (0.042 * s, 0.058 + 0.005 * (k - 5))
                it.flat(x + r * math.cos(b), z + r * math.sin(b), y + up * s, 0.009, petals(5, 0.047 * s, 0.35, 0.78, b), pinks[k % 3])
        for k, lv in enumerate((0.35, 0.68)):
            it.flat(x * lv, z * lv, lv * y, 0.005, [(u * (1.15 - 0.3 * lv), v * (1.15 - 0.3 * lv)) for u, v in cross], DEEP[(i + k) % 3], i * 33 + k * 45)
    it.flowers, it.leaves = {"#dd78ae", *pinks}, set(DEEP)
    return it


def black_eyed_susan() -> Plant:
    it = Plant("black_eyed_susan_drift", "Black-eyed Susan drift", ["rudbeckia", "yellow daisy", "perennial", "prairie planting", "late summer"])
    out = []
    for cx, cz, n in ((-0.24, 0.03, 5), (0.02, -0.08, 5), (0.05, 0.1, 4), (0.27, 0.0, 5)):
        tips = [((k + 0.5) / n * 0.44 - 0.22 + it.r.uniform(-0.02, 0.02), it.r.uniform(0.4, 0.6) - 0.05 * abs(k - (n - 1) / 2)) for k in range(n)]
        out += it.stems(tips, 0.008, cx=cx, cz=cz, rot=it.r.uniform(-30, 30))
        for j in range(4):
            a = 0.6 + TAU * j / 4 + it.r.uniform(-0.3, 0.3)
            up = (0.13, 0.22)[j % 2]
            it.leaf(a, [(0.008, 0), (0.05, up * 0.8), (0.11, up), (0.19, up * 0.7)], 0.06, GROW[j % 3], LANCE, 0.005, cx, cz)
    for i, (x, z, y) in enumerate(out):
        s = it.r.uniform(0.85, 1.1)
        it.flat(x, z, y, 0.005, blunt(8, 0.05 * s, 0.4, 0.62, i), "#f4b81c" if i % 3 else "#f8c93e")
        it.turned(x, z, 0.03 * s, y - 0.006, 0.026 * s, "#3b2418", [(0.6, 0), (1, 0.4), (0.7, 0.85), (0, 1)])
    it.flowers, it.leaves = {"#f4b81c", "#f8c93e"}, set(GROW)
    return it


def red_hot_poker() -> Plant:
    it = Plant("red_hot_poker_spikes", "Red-hot poker flower spikes", ["kniphofia", "torch lily", "perennial", "exotic", "orange", "architectural plant"])
    for i in range(6):
        a = 0.5 + TAU * i / 6
        r = 0.05 if i % 2 else 0.17
        x, z = r * math.cos(a), r * math.sin(a)
        y = it.r.uniform(0.98, 1.1) if i % 2 else it.r.uniform(0.78, 0.92)
        it.slant(x * 0.4, z * 0.4, 0, x, z, y, 0.022, 0.016, "#7d8f4a")
        it.turned(x, z, 0.075, y - 0.2, 0.09, "#f6d24a", [(0.3, 0.15), (1, 0), (0.62, 0.35), (0.98, 0.32), (0.6, 0.66), (0.92, 0.64), (0.6, 1)])
        it.turned(x, z, 0.07, y - 0.125, 0.09, "#f08a2a", [(0.6, 0.1), (1, 0), (0.62, 0.36), (0.95, 0.33), (0.55, 0.68), (0.85, 0.66), (0.5, 1)])
        it.turned(x, z, 0.06, y - 0.05, 0.1, "#dd3b22", [(0.6, 0.08), (1, 0), (0.62, 0.3), (0.9, 0.28), (0.48, 0.58), (0.68, 0.56), (0.25, 0.86), (0, 1)])
    for i in range(24):
        a = TAU * i / 24 + it.r.uniform(-0.1, 0.1)
        up, le = ((0.52, 0.34), (0.36, 0.42), (0.6, 0.24))[i % 3]
        it.leaf(a, [(0.02, 0), (0.02 + le * 0.25, up * 0.72), (0.02 + le * 0.5, up), (0.02 + le * 0.78, up * 0.82), (0.02 + le, up * 0.38)], 0.03, ("#5b8a56", "#6d9c64", "#4b7a4a")[i % 3], STRAP, 0.006)
    it.leaves = {"#5b8a56", "#6d9c64", "#4b7a4a"}
    return it


# ----------------------------------------------------------------- 111-120: long-season colour

def petunia() -> Plant:
    it = Plant("trailing_petunia_trough", "Trailing petunias spilling over a rim", ["surfinia", "trough", "planter", "bedding", "patio", "summer"], room=("garden", "terrace", "balcony"))
    W, D, H = 0.8, 0.26, 0.3
    stone = "#b9b1a2"
    it.block(0, 0, W - 0.05, D - 0.05, 0, H - 0.055, stone)
    for sz in (-1, 1):
        it.block(0, sz * (D / 2 - 0.0175), W, 0.035, H - 0.055, 0.055, "#c9c2b4")
    for sx in (-1, 1):
        it.block(sx * (W / 2 - 0.0175), 0, 0.035, D - 0.07, H - 0.055, 0.055, "#c9c2b4")
    it.block(0, 0, W - 0.07, D - 0.07, H - 0.056, 0.035, SOIL)
    tones = (("#a8328f", "#5e1a58"), ("#e85a9a", "#a01c58"), ("#f8eef4", "#c9a0c8"), ("#6a3fae", "#371a6a"))
    for i in range(11):
        x = -0.33 + 0.066 * i
        a = math.pi / 2 + (i - 5) * -0.09 + it.r.uniform(-0.1, 0.1)
        fall = it.r.uniform(0.06, 0.16)
        it.leaf(a, [(0, H - 0.03), (0.05, H + 0.06), (0.12, H + 0.05), (0.165, H - 0.06), (0.195, fall)], 0.11, GROW[i % 3], shoot(6, 0, 0.3, 0.7), 0.006, x, 0.0)
    for i in range(6):
        x = -0.3 + 0.12 * i
        a = -math.pi / 2 + (i - 2.5) * 0.2
        it.leaf(a, [(0, H - 0.03), (0.05, H + 0.08), (0.12, H + 0.09), (0.18, H + 0.03)], 0.12, GROW[(i + 1) % 3], shoot(5, 0, 0.3, 0.7), 0.006, x, 0.0)
    for i in range(18):
        c, c2 = tones[(i * 3 + i // 4) % 4]
        s = it.r.uniform(0.038, 0.047)
        if i < 11:
            k = i % 11
            x = -0.36 + 0.072 * k
            low = (0.02, -0.11, -0.05)[k % 3]
            z = (0.158, 0.178, 0.168)[k % 3]
            a = math.pi / 2 + it.r.uniform(-0.35, 0.35)
            y = H + low
            it.facing(x, z, y, 0.024, petals(5, s, 0.6, 0.72, 0.3), c, a)
            it.facing(x + 0.0105 * math.cos(a), z + 0.0105 * math.sin(a), y, 0.009, star(5, s * 0.45, 0.45, 0.3), c2, a)
        else:
            k = i - 11
            x, z = -0.33 + 0.11 * k, (0.05, -0.05)[k % 2]
            it.flat(x, z, H + 0.083, 0.006, petals(5, s, 0.6, 0.72, k), c)
            it.turned(x, z, s * 0.8, H + 0.02, 0.071, c2, [(0.2, 0), (0.3, 0.6), (1, 1)])
    it.leaves = set(GROW)
    it.box_symbol = True
    return it


def busy_lizzie() -> Plant:
    it = Plant("busy_lizzie_mound", "Busy Lizzie mound", ["impatiens", "bedding", "shade", "annual", "summer"])
    greens = ("#4f9145", "#3f7d3a", "#66a857")
    it.tiers(7, 0.23, 0.06, 0.2, greens, "#356d32", low=-0.27, high=0.95, leaves=11)
    tones = ("#e8497f", "#f7f0f2", "#ee6a4a", "#f29ac0", "#c9387f")
    for i, (a, x, z, y) in enumerate(it.on_dome(46, 0.212, 0.06, 0.182, 2, 88)):
        c = tones[(i * 2 + i // 5) % 5]
        if y < 0.15:
            it.facing(x, z, y, 0.028, petals(5, 0.034, 0.3, 0.8, 0.3), c, a)
        else:
            it.flat(x, z, y - 0.007, 0.017, petals(5, 0.034, 0.3, 0.8, i), c)
    it.leaves = {*greens, "#356d32"}
    return it


def begonia() -> Plant:
    it = Plant("wax_begonia_bedding", "Wax begonia bedding patch", ["semperflorens", "bedding", "bronze leaf", "annual", "pink flower", "border"])
    it.mat(0.54, 0.38, 0.007, SOIL)
    greens = ("#5b8c3a", "#74a349", "#4b7c34")
    disc = [(0, 0.3), (0.1, 0.72), (0.28, 0.98), (0.5, 1), (0.75, 0.84), (0.92, 0.5), (1, 0.15)]
    for i, (x, z) in enumerate(((-0.155, -0.065), (0.0, -0.08), (0.16, -0.06), (-0.085, 0.075), (0.085, 0.08))):
        it.turned(x, z, 0.036, 0, 0.085, greens[2], [(1, 0), (0.8, 0.8), (0, 1)])
        for j in range(5):
            a = i * 0.7 + TAU * j / 5
            y0 = (0.034, 0.07)[j % 2]
            it.leaf(a, [(0.004, y0), (0.04, y0 + 0.018), (0.075, y0 + 0.018), (0.108, y0)], 0.094, greens[(i + j) % 3], disc, 0.007, x, z)
        tips = [(-0.045, 0.125), (0.0, 0.155), (0.045, 0.135)] if i in (1, 4) else [(-0.03, 0.145), (0.03, 0.128)]
        for k, (fx, fz, y) in enumerate(it.stems(tips, 0.006, "#6f9a45", x, z, rot=20 + 50 * i)):
            it.flat(fx, fz, y - 0.004, 0.007, blunt(4, 0.036, 0.4, 0.66, k + i), "#f0688f" if k % 2 else "#f796b4")
            it.turned(fx, fz, 0.017, y + 0.001, 0.009, "#f3c535", [(1, 0), (0.8, 0.7), (0, 1)])
    it.flowers, it.leaves = {"#f0688f", "#f796b4"}, set(greens)
    return it


def lobelia() -> Plant:
    it = Plant("trailing_lobelia_cascade", "Trailing lobelia cascade", ["bedding", "urn", "planter", "blue flower", "patio", "summer"], room=("garden", "terrace", "balcony"))
    clay = "#c0714a"
    it.turned(0, 0, 0.34, 0, 0.5, clay, [(0.7, 0), (0.7, 0.07), (0.35, 0.14), (0.27, 0.42), (0.4, 0.52), (0.85, 0.74), (0.92, 0.92), (1, 0.93), (1, 1), (0.86, 1), (0.84, 0.94), (0, 0.93)])
    it.turned(0, 0, 0.26, 0.45, 0.09, "#4b7f42", [(0.95, 0), (1, 0.4), (0.7, 0.85), (0, 1)])
    strands = []
    for i in range(14):
        a = TAU * i / 14 + it.r.uniform(-0.1, 0.1)
        fall = it.r.uniform(0.08, 0.26)
        out = it.r.uniform(0.255, 0.285)
        path = [(0.05, 0.5), (0.11, 0.56), (0.185, 0.535), (0.235, 0.42), (out, fall)]
        strands.append((a, path))
        it.leaf(a, path, 0.075, ("#5a9450", "#4b8444", "#6fa562")[i % 3], shoot(7, 0, 0.25, 0.6), 0.005)
    face = [(0, 0.25), (0.28, 0.95), (0.5, 0.75), (0.3, 0.2), (0.95, 0.25), (0.95, -0.3), (0.35, -0.2), (0.42, -1), (0, -0.95), (-0.42, -1), (-0.35, -0.2), (-0.95, -0.3), (-0.95, 0.25), (-0.3, 0.2), (-0.5, 0.75), (-0.28, 0.95)]
    tones = ("#3a4fc8", "#5a6ee0", "#2f3da6", "#8a94ee")
    for i in range(44):
        q = i / 43
        a = i * 2.39996 + 0.3
        s = 0.027
        pts = [(u * s, v * s) for u, v in face]
        c = tones[i % 4]
        if q < 0.3:
            r = 0.15 * math.sqrt(q / 0.3)
            it.flat(r * math.cos(a), r * math.sin(a), 0.537 - 0.02 * (r / 0.15) ** 2, 0.03, pts, c, math.degrees(a))
        else:
            u = (q - 0.3) / 0.7
            b, path = strands[i * 5 % 14]
            y = 0.5 - 0.27 * u
            (r0, y0), (r1, y1) = path[2:4] if y > 0.42 else path[3:5]
            r = r0 + (r1 - r0) * (y0 - y) / (y0 - y1) + 0.008
            y = max(y, path[4][1] + 0.02)
            it.facing(r * math.cos(b), r * math.sin(b), y, 0.018, pts, c, b)
    it.flowers, it.leaves = set(tones), {"#5a9450", "#4b8444", "#6fa562"}
    return it


def verbascum() -> Plant:
    it = Plant("verbascum_candles", "Verbascum with tall candle-like flower spikes", ["mullein", "yellow flower", "tall", "gravel garden", "biennial", "architectural plant"])
    felt = ("#9fb39a", "#b3c4ab", "#8aa187")
    it.rosette(9, 0.36, 0.1, 0.15, felt, LANCE, 0.01, droop=0.35)
    it.rosette(6, 0.26, 0.22, 0.12, felt, LANCE, 0.01, off=0.3, droop=0.8)
    it.slant(0, 0, 0, 0, 0, 1.0, 0.04, 0.026, "#93a684")
    spikes = [(0, 0, 1.8, 0.85)] + [(0.13 * math.cos(a), 0.13 * math.sin(a), h, 0.42) for a, h in ((0.5, 1.3), (1.9, 1.38), (3.3, 1.26), (4.7, 1.34))]
    lumps = [(0.5, 0), (1, 0.05), (0.7, 0.14), (0.95, 0.22), (0.66, 0.32), (0.85, 0.41), (0.58, 0.52), (0.72, 0.6), (0.45, 0.72), (0.5, 0.8), (0, 1)]
    for i, (x, z, top, h) in enumerate(spikes):
        w = 0.085 if i == 0 else 0.066
        if i:
            it.leaf(math.atan2(z, x), [(0, 0.66), (0.08, 0.76), (0.12, 0.86), (0.132, top - h + 0.05)], 0.016, "#93a684", t=0.016)
        it.turned(x, z, w, top - h, h, "#b9bf6a", lumps)
        n = 11 if i == 0 else 5
        for k in range(n):
            b = i + k * 2.39996
            y = top - h + h * (0.05 + 0.66 * k / n)
            r = w * (0.5 - 0.22 * k / n)
            it.facing(x + r * math.cos(b), z + r * math.sin(b), y + 0.02, 0.02, petals(5, (0.036 if i == 0 else 0.031) * (1 - 0.25 * k / n), 0.4, 0.78, 0.3), "#f8d93a" if k % 2 else "#fbe56a", b)
    it.flowers, it.leaves = {"#f8d93a", "#fbe56a"}, set(felt)
    return it


def forget_me_not() -> Plant:
    it = Plant("forget_me_not_carpet", "Forget-me-not carpet", ["myosotis", "spring", "blue flower", "biennial", "cottage garden", "ground cover"])
    it.mat(0.6, 0.5, 0.007, "#4f7a3c")
    tips = it.carpet(5, 5, 0.58, 0.48, 0.07, 0.115, 0.005)
    for i, (x, z, y) in enumerate(tips[: 25]):
        s = it.r.uniform(0.9, 1.15)
        it.flat(x, z, y - 0.003, 0.005, petals(5, 0.047 * s, 0.4, 0.82, i), ("#6fa8ea", "#86baf2", "#5b93de")[i % 3])
        if i % 5 != 4:
            it.flat(x, z, y + 0.001, 0.004, star(5, 0.0125 * s, 0.6), "#f8dc4a")
    for i in range(8):
        a = TAU * i / 8 + 0.2
        r = 0.15 if i % 2 else 0.07
        x, z = r * 1.2 * math.cos(a), r * math.sin(a)
        it.leaf(a * 3, [(0, 0), (0.02, 0.05), (0.05, 0.07), (0.1, 0.05)], 0.045, GROW[i % 3], LANCE, 0.004, x, z)
    it.flowers, it.leaves = {"#6fa8ea", "#86baf2", "#5b93de"}, set(GROW)
    return it


def japanese_anemone() -> Plant:
    it = Plant("japanese_anemone_clump", "Japanese anemone clump", ["windflower", "perennial", "autumn", "pink flower", "tall", "border"])
    tips = it.spray([4, 4, 3], 0.36, 0.6, 1.08, 0.009, "#7a7a4e", off=10)
    for i, (x, z, y) in enumerate(tips):
        s = it.r.uniform(0.92, 1.1)
        if i % 4 == 3:
            it.ball(x, z, 0.03, y - 0.008, 0.032, "#c97aa0")
            continue
        out = math.atan2(z, x)
        c = "#eeb0cc" if i % 2 else "#f6cfde"
        if i % 3 == 0 and z > -0.05:
            fx, fz = x + 0.004 * math.cos(1.4), z + 0.004
            it.facing(fx, fz, y, 0.012, petals(6, 0.056 * s, 0.45, 0.85, 0.2), c, 1.4)
            it.facing(fx + 0.008 * math.cos(1.4), fz + 0.008, y, 0.01, star(10, 0.02, 0.62), "#efb92e", 1.4)
            it.ball(fx, fz + 0.015, 0.014, y - 0.007, 0.014, "#8fae4a")
        else:
            it.flat(x, z, y - 0.003, 0.007, petals(6, 0.056 * s, 0.45, 0.85, out), c)
            it.flat(x, z, y + 0.003, 0.006, star(10, 0.02, 0.62), "#efb92e")
            it.ball(x, z, 0.014, y + 0.003, 0.014, "#8fae4a")
    leaf = rays([(-100, 0.07), (-52, 0.1), (0, 0.13), (52, 0.1), (100, 0.07)], 0.075, 0.03)
    for i in range(10):
        a = TAU * i / 10 + it.r.uniform(-0.15, 0.15)
        r, y = ((0.21, 0.17), (0.12, 0.33), (0.19, 0.25))[i % 3]
        it.leaf(a, [(0.01, 0), (r * 0.4, y * 0.75), (r + 0.01, y + 0.003)], 0.009, STEM, t=0.009)
        it.flat(r * math.cos(a), r * math.sin(a), y, 0.006, leaf, DEEP[i % 3], math.degrees(a))
    it.flowers, it.leaves = {"#eeb0cc", "#f6cfde", "#c97aa0"}, set(DEEP)
    return it


def cyclamen() -> Plant:
    it = Plant("hardy_cyclamen_patch", "Hardy cyclamen patch", ["sowbread", "autumn", "winter", "marbled leaves", "woodland", "pink flower"])
    for i in range(10):
        a = i * 2.39996
        r = 0.045 + 0.135 * math.sqrt((i + 0.3) / 10)
        x, z, y = r * 1.15 * math.cos(a), r * math.sin(a), 0.03 + 0.022 * ((i * 2) % 3)
        size = it.r.uniform(0.052, 0.066)
        turn = a + it.r.uniform(-0.5, 0.5)
        it.leaf(a, [(0.0, 0), (r * 0.6, y * 0.7), (math.hypot(x, z), y + 0.002)], 0.005, "#8a5a5a", t=0.005)
        it.flat(x, z, y, 0.005, heart(size), DEEP[i % 3], math.degrees(turn))
        it.flat(x + 0.004 * math.cos(turn), z + 0.004 * math.sin(turn), y + 0.003, 0.0045, [(u * 0.72, v * 0.72) for u, v in heart(size)], "#b4c9b4", math.degrees(turn))
        it.flat(x + 0.004 * math.cos(turn), z + 0.004 * math.sin(turn), y + 0.005, 0.0045, star(5, size * 0.52, 0.35, 0), DEEP[1], math.degrees(turn))
    crown = [(-0.35, 0), (-0.55, 0.45), (-0.95, 1.1), (-0.42, 1.45), (-0.2, 0.7), (-0.32, 1.35), (0.02, 1.75), (0.32, 1.35), (0.2, 0.7), (0.42, 1.45), (0.95, 1.1), (0.55, 0.45), (0.35, 0)]
    for i, (x, z, y) in enumerate(it.spray([3, 3], 0.15, 0.1, 0.15, 0.005, "#9a5a5e", off=20)):
        c = "#e673ab" if i % 2 else "#f09ac4"
        pts = [(u * 0.026, v * 0.03) for u, v in crown]
        it.upright(x, z, y - 0.006, 0.006, pts, c, 15 + i * 40)
        it.upright(x, z, y - 0.0055, 0.006, pts, c, 105 + i * 40)
        it.turned(x, z, 0.025, y - 0.016, 0.017, "#a81f62", [(0.6, 0), (1, 0.5), (0.8, 1), (0, 1)])
    it.flowers = {"#e673ab", "#f09ac4"}
    return it


def michaelmas_daisy() -> Plant:
    it = Plant("michaelmas_daisy_clump", "Michaelmas daisy clump", ["aster", "autumn", "perennial", "lilac flower", "border", "bees"])
    tips = it.spray([6, 5, 6, 5], 0.31, 0.44, 0.72, 0.008, "#6d7f46", off=6)
    for i, (x, z, y) in enumerate(tips):
        s = it.r.uniform(0.9, 1.12)
        it.flat(x, z, y - 0.003, 0.006, star(12, 0.056 * s, 0.6, i), ("#9a80d6", "#b19ae4", "#8468c4")[i % 3])
        it.turned(x, z, 0.03 * s, y - 0.004, 0.017, "#f1c02e", [(0.8, 0), (1, 0.5), (0.7, 1), (0, 1)])
    for i in range(11):
        a = TAU * i / 11 + it.r.uniform(-0.15, 0.15)
        up, le = ((0.5, 0.2), (0.32, 0.25), (0.42, 0.14), (0.2, 0.23))[i % 4]
        it.leaf(a, [(0.015, 0), (le * 0.35, up * 0.7), (le * 0.75, up), (le, up * 0.97)], 0.11, GROW[i % 3], shoot(6, 0.15, 0.12, 0.7), 0.006)
    it.flowers, it.leaves = {"#9a80d6", "#b19ae4", "#8468c4"}, set(GROW)
    return it


def chrysanthemum() -> Plant:
    it = Plant("chrysanthemum_dome", "Chrysanthemum dome", ["mum", "autumn", "bedding", "bronze flower", "button flowers"])
    it.turned(0, 0, 0.4, 0, 0.33, "#3c6636", [(0.35, 0), (0.92, 0.3), (1, 0.45), (0.84, 0.72), (0.5, 0.94), (0, 1)])
    lobed = [(0, 0.25), (0.2, 0.45), (0.38, 0.9), (0.46, 0.55), (0.62, 1), (0.72, 0.55), (0.86, 0.6), (1, 0.05)]
    for i in range(12):
        a = TAU * i / 12 + it.r.uniform(-0.1, 0.1)
        y0 = 0.06 if i % 2 else 0.12
        it.leaf(a, [(0.1, y0), (0.19, y0 + 0.03), (0.265, y0 - 0.02)], 0.125, DEEP[i % 3], lobed, 0.006)
    n = 23
    for i in range(n):
        q = (i + 0.4) / n
        b = i * 2.39996
        e = math.acos(1 - 0.86 * q)  # from the crown downwards
        r, y = 0.2 * math.sin(e), 0.15 + 0.185 * math.cos(e)
        x, z = r * math.cos(b), r * math.sin(b)
        c, c2 = (("#d9742a", "#f0a63e"), ("#c65a24", "#e98f34"))[i % 2]
        if e > 0.95:
            it.facing(x, z, y, 0.026, star(12, 0.052, 0.75, i), c, b)
            it.facing(x + 0.012 * math.cos(b), z + 0.012 * math.sin(b), y, 0.014, star(10, 0.032, 0.68, i), c2, b)
        else:
            it.flat(x, z, y - 0.012, 0.024, star(12, 0.052, 0.75, i), c)
            it.flat(x, z, y + 0.006, 0.014, star(10, 0.032, 0.68, i), c2)
    it.flowers, it.leaves = {"#d9742a", "#f0a63e", "#c65a24", "#e98f34"}, set(DEEP)
    return it


def flower_items() -> list[Item]:
    """Ideas 91-120."""
    return [f() for f in (
        bluebell, snowdrop, grape_hyacinth, wood_anemone, hellebore, primrose, fritillary, bleeding_heart, lily_of_the_valley, winter_aconite,
        sweet_pea, snapdragon, sweet_william, scabious, cornflower, zinnia, sea_holly, phlox, black_eyed_susan, red_hot_poker,
        petunia, busy_lizzie, begonia, lobelia, verbascum, forget_me_not, japanese_anemone, cyclamen, michaelmas_daisy, chrysanthemum,
    )]


# ----------------------------------------------------------------- 121-130: flowering and evergreen shrubs

LUMPS = [(0.45, 0), (0.95, 0.08), (0.78, 0.2), (1, 0.3), (0.7, 0.42), (0.84, 0.52), (0.52, 0.64), (0.62, 0.72), (0.3, 0.86), (0.34, 0.9), (0, 1)]


def turned_pts(pts: list[Pt], deg: float, k: float = 1.0) -> list[Pt]:
    c, s = math.cos(math.radians(deg)), math.sin(math.radians(deg))
    return [((x * c - y * s) * k, (x * s + y * c) * k) for x, y in pts]


def whorl(n: int, r: float, wide: float, off: float = 0.0) -> list[Pt]:
    """Long leaves in a ring, three points each (at most eight)."""
    out = []
    for i in range(n):
        a = off + TAU * i / n
        v = a - TAU / n / 2
        out.append((0.16 * r * math.cos(v), 0.16 * r * math.sin(v)))
        for side, q in ((-1, 0.62), (1, 0.62)):
            out.append((r * (q * math.cos(a) - side * wide * math.sin(a)), r * (q * math.sin(a) + side * wide * math.cos(a))))
        out.insert(-1, (r * math.cos(a), r * math.sin(a)))
    return out


def lilac() -> Plant:
    it = Plant("lilac_bush", "Lilac bush with conical flower clusters", ["syringa", "shrub", "scented", "spring", "purple flower", "small tree"])
    for i in range(4):
        a = 0.5 + TAU * i / 4
        it.slant(0.1 * math.cos(a), 0.1 * math.sin(a), 0, 0.36 * math.cos(a), 0.36 * math.sin(a), 1.0, 0.065, 0.045, "#7a6652")
    it.tiers(13, 0.9, 1.35, 0.92, GROW, "#2f6330")
    leafy = [(0, 0.1), (0.1, 0.12), (0.3, 0.95), (0.42, 0.35), (0.5, 0.3), (0.68, 1), (0.8, 0.5), (0.88, 0.3), (0.94, 0.4), (1, 0.03)]
    it.bush([(8, -15), (8, 22)], 1.0, 1.35, 0.95, 0.36, GROW, leafy, 0.012, None, 0.55, 0.07)
    for i, (_a, x, z, y) in enumerate(it.on_dome(24, 0.84, 1.35, 0.86, -2, 82)):
        s = it.r.uniform(0.9, 1.12)
        it.turned(x, z, 0.21 * s, y - 0.07, 0.38 * s, ("#a77fd0", "#9468c4", "#b996dc")[i % 3], LUMPS)
    it.flowers, it.leaves = {"#a77fd0", "#9468c4", "#b996dc"}, {*GROW, "#2f6330"}
    return it


def rhododendron() -> Plant:
    it = Plant("rhododendron_bush", "Rhododendron with clustered blooms", ["shrub", "evergreen", "ericaceous", "spring", "woodland", "pink flower"])
    for i in range(3):
        a = 0.3 + TAU * i / 3
        it.slant(0.05 * math.cos(a), 0.05 * math.sin(a), 0, 0.25 * math.cos(a), 0.25 * math.sin(a), 0.5, 0.06, 0.045, WOOD)
    it.tiers(9, 0.68, 0.66, 0.58, DEEP, "#234f2b", leaves=11)
    for i, (_a, x, z, y) in enumerate(it.on_dome(9, 0.62, 0.66, 0.56, 6, 88)):
        it.flat(x, z, y - 0.045, 0.012, whorl(6, 0.25, 0.17, i), DEEP[i % 3])
        it.turned(x, z, 0.22, y - 0.04, 0.15, "#c43f86", [(0.4, 0), (0.95, 0.3), (0.85, 0.65), (0.45, 0.95), (0, 1)])
        it.flat(x, z, y + 0.1, 0.018, petals(5, 0.075, 0.45, 0.8, i), "#f29cc8")
        b = math.atan2(z, x) if math.hypot(x, z) > 0.2 else 1.2
        for d in (-0.7, 0.7):
            it.facing(x + 0.1 * math.cos(b + d), z + 0.1 * math.sin(b + d), y + 0.025, 0.022, petals(5, 0.075, 0.45, 0.8, 0.3), "#e873b2", b + d)
    it.flowers, it.leaves = {"#c43f86", "#f29cc8", "#e873b2"}, {*DEEP, "#234f2b"}
    return it


def magnolia() -> Plant:
    it = Plant("magnolia_spreading", "Magnolia with a spreading crown", ["tree", "saucer magnolia", "soulangeana", "spring", "pink blossom", "goblet flowers"])
    bark = "#84786c"
    it.turned(0, 0, 0.2, 0, 0.72, bark, [(1, 0), (0.72, 0.15), (0.6, 0.7), (0.66, 1), (0, 1)])
    tips = []
    for i in range(8):
        a = 0.3 + TAU * i / 8 + it.r.uniform(-0.12, 0.12)
        reach, top = ((1.4, 1.75), (0.95, 2.45))[i % 2]
        path = [(0.0, 0.62), (reach * 0.3, 0.62 + (top - 0.62) * 0.42), (reach * 0.7, 0.62 + (top - 0.62) * 0.75), (reach, top)]
        it.leaf(a, path, 0.055, bark, [(0, 1), (0.5, 0.7), (1, 0.4)], 0.045)
        tips.append((reach * math.cos(a), reach * math.sin(a), top))
        x0, z0, y0 = path[2][0] * math.cos(a), path[2][0] * math.sin(a), path[2][1]
        x1, z1, y1 = path[1][0] * math.cos(a), path[1][0] * math.sin(a), path[1][1]
        b = a + (0.75 if i % 4 < 2 else -0.75)
        it.leaf(b, [(0, y0), (0.16, y0 + 0.2), (0.36, y0 + 0.4)], 0.03, bark, t=0.026, cx=x0, cz=z0)
        tips.append((x0 + 0.36 * math.cos(b), z0 + 0.36 * math.sin(b), y0 + 0.4))
        if i % 2:
            it.leaf(b + 1.7, [(0, y1), (0.14, y1 + 0.35), (0.26, y1 + 0.8)], 0.032, bark, t=0.028, cx=x1, cz=z1)
            tips.append((x1 + 0.26 * math.cos(b + 1.7), z1 + 0.26 * math.sin(b + 1.7), y1 + 0.8))
    for i, (x, z, y) in enumerate(tips[:19]):
        s = it.r.uniform(0.9, 1.15)
        it.turned(x, z, 0.17 * s, y - 0.02, 0.17 * s, "#d9709f" if i % 2 else "#e288b0", [(0.2, 0), (0.75, 0.22), (0.9, 0.5), (0.78, 0.72), (0.5, 0.72), (0, 0.4)])
        it.turned(x, z, 0.21 * s, y + 0.04 * s, 0.15 * s, "#fbeaf0", [(0.55, 0), (0.86, 0.3), (1, 0.75), (0.86, 1), (0.72, 0.6), (0.4, 0.2), (0, 0.2)])
    it.flowers = {"#d9709f", "#e288b0", "#fbeaf0"}
    it.timber = {bark}
    return it


def forsythia() -> Plant:
    it = Plant("forsythia_arching", "Forsythia with arching yellow stems", ["shrub", "spring", "yellow flower", "golden bell", "hedging"])
    yellow = ("#f7cf1e", "#fbdc48", "#eebd12")
    n = 0
    for k, (count, reach, top) in enumerate(((5, 0.92, 1.05), (3, 0.62, 1.42), (2, 0.28, 1.66))):
        for i in range(count):
            a = TAU * (i + 0.37 * k) / count + it.r.uniform(-0.12, 0.12)
            r1, y1 = reach * it.r.uniform(0.9, 1.04), top * it.r.uniform(0.94, 1.0)
            path = [(0.03, 0), (r1 * 0.2, y1 * 0.6), (r1 * 0.48, y1 * 0.94), (r1 * 0.7, y1), (r1, y1 * (0.68, 0.82, 0.97)[k])]
            it.leaf(a, path, 0.016, "#8a6238", t=0.014)
            # places along the branch, evenly from a third of its length
            line = [(r0 + (r2 - r0) * j / 24, y0 + (y2 - y0) * j / 24) for (r0, y0), (r2, y2) in zip(path, path[1:], strict=False) for j in range(24)] + [path[-1]]
            run = [0.0]
            for p, q in zip(line, line[1:], strict=False):
                run.append(run[-1] + math.dist(p, q))

            def at(d: float, line=line, run=run) -> Pt:
                j = min(range(1, len(run) - 1), key=lambda j: abs(run[j] - d))
                return line[j]

            many = (5, 5, 4)[k]
            for j in range(many):  # flowers along the outer part, turned every way
                r, y = at(run[-1] * (0.36 + 0.6 * (j + 0.25 + 0.5 * (n % 2)) / many))
                x, z = r * math.cos(a), r * math.sin(a)
                four = petals(4, 0.062, 0.26, 0.5, 0.3 * n + 0.7 * j)
                if j % 3 == 1:
                    it.flat(x, z, y + 0.002, 0.013, four, yellow[(n + j) % 3])
                else:
                    it.facing(x, z, y, 0.026, four, yellow[(n + j) % 3], a + (0.5 if j % 3 else -0.6))
            n += 1
    it.flowers, it.timber = set(yellow), {"#8a6238"}
    return it


def photinia() -> Plant:
    it = Plant("photinia_red_tips", "Red-tipped photinia", ["shrub", "evergreen", "red robin", "hedging", "red leaves", "screening"])
    it.rod(0, 0, 0.07, 0, 0.4, WOOD)
    red = ("#c4372f", "#a82a30", "#dc5840")
    it.tiers(15, 0.56, 0.86, 0.74, [*DEEP, *DEEP, *DEEP, DEEP[0], red[1], DEEP[1], red[0], red[1], red[2]], "#28572f", leaves=11)
    for i, (a, x, z, y) in enumerate(it.on_dome(43, 0.5, 0.86, 0.7, -25, 88)):
        r = math.hypot(x, z)
        le = it.r.uniform(0.17, 0.24) * (0.85 if y < 0.8 else 1)
        k = 0.25 + 0.55 * r / 0.5
        it.leaf(a, [(r * 0.76, y - 0.05), (r + le * k * 0.45, y + le * 0.55), (r + le * k, y + le * 0.9)], 0.15, red[i % 3], [(0, 0.2), (0.22, 1), (0.36, 0.4), (0.62, 0.95), (0.74, 0.35), (1, 0.05)], 0.012)
    it.flowers, it.leaves = set(red), {*DEEP, "#28572f"}
    return it


def pieris() -> Plant:
    it = Plant("pieris_hanging_clusters", "Pieris with hanging flower clusters", ["shrub", "evergreen", "lily of the valley shrub", "ericaceous", "white flower", "red new leaves"])
    rx, cy, ry = 0.5, 0.56, 0.48
    it.rod(0, 0, 0.07, 0, 0.35, WOOD)
    it.tiers(9, rx, cy, ry, DEEP, "#2a5a30", leaves=11)
    for a, r, y in ((0.3, 0.12, 1.02), (2.5, 0.16, 1.0), (4.5, 0.14, 1.01)):  # young red leaves on the crown
        x, z = r * math.cos(a), r * math.sin(a)
        it.turned(x, z, 0.05, y - 0.08, 0.09, "#c8432f", [(0.6, 0), (1, 0.7), (0, 1)])
        it.flat(x, z, y, 0.014, whorl(6, 0.14, 0.17, a), "#c8432f")
    bells = [(0, 0), (0.55, 0.02), (0.3, 0.2), (0.75, 0.24), (0.38, 0.44), (0.9, 0.48), (0.45, 0.7), (1, 0.75), (0.5, 0.95), (0, 1)]
    for i in range(8):
        a = 0.35 + TAU * i / 8
        y = (0.905, 0.66)[i % 2]
        r = it.skin(rx, cy, ry, y - 0.13, y)
        it.flat((r - 0.11) * math.cos(a), (r - 0.11) * math.sin(a), y - 0.006, 0.016, whorl(6, 0.2, 0.19, a), DEEP[i % 3])
        for k in range(4):  # tassels of small bells under the leaves
            b = a + (k - 1.5) * 0.72
            q = 0.075 if k % 2 else 0.055
            le = (0.13, 0.17, 0.15, 0.12)[k]
            it.turned((r - 0.055) * math.cos(a) + q * math.cos(b), (r - 0.055) * math.sin(a) + q * math.sin(b), 0.044, y - le, le + 0.002, "#fbf8ef" if k % 2 else "#efe6d2", bells)
    it.flowers, it.leaves = {"#fbf8ef", "#efe6d2"}, {*DEEP, "#2a5a30"}
    return it


def flowering_currant() -> Plant:
    it = Plant("flowering_currant_bush", "Flowering currant bush", ["ribes", "shrub", "spring", "pink flower", "hedging", "bees"])
    # a stalk, then three rounded lobes
    lobed = [(0, 0.07), (0.2, 0.09), (0.27, 0.6), (0.38, 0.98), (0.47, 1), (0.55, 0.62), (0.66, 0.74), (0.78, 0.66), (0.9, 0.36), (1, 0.06)]
    for i in range(12):
        a = i * 2.39996 + 0.2
        reach = 0.52 * math.sqrt((i + 0.6) / 12)
        top = 1.5 - 0.6 * (reach / 0.52) ** 2 + it.r.uniform(-0.05, 0.05)
        path = [(0.03, 0), (reach * 0.35, top * 0.55), (reach * 0.7, top * 0.88), (reach, top)]
        it.leaf(a, path, 0.02, "#7d5b45", t=0.02)
        x, z = reach * math.cos(a), reach * math.sin(a)
        for k, turn in enumerate((0.9, -1.0, 2.9)):
            le = it.r.uniform(0.21, 0.26)
            if k < 2:
                it.leaf(a + turn, [(-0.01, top - 0.005), (le * 0.3, top + 0.05), (le * 0.6, top + 0.045), (le, top - 0.045)], 0.21, GROW[(i + k) % 3], lobed, 0.01, x, z)
            else:
                r, y = path[2]
                it.leaf(a + (1.3 if i % 2 else -1.3), [(-0.01, y), (le * 0.3, y + 0.04), (le * 0.6, y + 0.03), (le, y - 0.06)], 0.21, GROW[(i + k) % 3], lobed, 0.01, r * math.cos(a), r * math.sin(a))
        s = it.r.uniform(0.95, 1.15)
        it.turned(x + 0.02 * math.cos(a), z + 0.02 * math.sin(a), 0.1 * s, top - 0.21 * s, 0.215 * s, ("#e0527f", "#d23a6a", "#ee7f9f")[i % 3],
                  [(0, 0), (0.3, 0.08), (0.62, 0.2), (0.5, 0.28), (0.86, 0.42), (0.66, 0.5), (1, 0.66), (0.72, 0.74), (0.85, 0.86), (0.3, 1)])
    it.flowers, it.leaves = {"#e0527f", "#d23a6a", "#ee7f9f"}, set(GROW)
    return it


def mock_orange() -> Plant:
    it = Plant("mock_orange_shrub", "Mock orange shrub", ["philadelphus", "scented", "white flower", "summer", "deciduous"])
    greens = ("#548f45", "#63a04e", "#4a853d")
    rx, cy, ry = 0.66, 0.82, 0.74
    it.tiers(10, rx, cy, ry, greens, "#3f7536")
    for i in range(3):
        a = TAU * i / 3
        it.slant(0.05 * math.cos(a), 0.05 * math.sin(a), 0, 0.2 * math.cos(a), 0.2 * math.sin(a), 0.45, 0.04, 0.03, "#8a6b4a")
    whites = ("#fdfcf5", "#f5f2e2")
    for i in range(3):  # on the crown
        a = 0.9 + TAU * i / 3
        x, z = 0.17 * math.cos(a), 0.17 * math.sin(a)
        it.flat(x, z, 1.462 + 0.006 * i, 0.014, petals(4, 0.1, 0.3, 0.8, 0.4), whites[i % 2], i * 31)
        it.turned(x, z, 0.056, 1.38, 0.108 + 0.006 * i, "#f0c63a", [(0.3, 0), (0.4, 0.7), (1, 0.86), (0.6, 1), (0, 1)])
    for i in range(8):  # pairs of flowers, each pair on a leafy tip that stands out of the bush
        a = 0.75 + i * 2.39996
        y = (1.12, 0.84, 0.58)[i % 3]
        r = it.skin(rx, cy, ry, y - 0.1, y + 0.1)
        ux, uz = math.cos(a), math.sin(a)
        it.facing((r - 0.08) * ux, (r - 0.08) * uz, y, 0.16, whorl(6, 0.17, 0.2, i), greens[i % 3], a)
        for k, side in enumerate((-1, 1)):
            off, lift, out = side * 0.082, side * (0.035 if i % 2 else -0.035), r + 0.006 + 0.005 * k
            x, z = out * ux - off * uz, out * uz + off * ux
            it.facing(x, z, y + lift, 0.014, petals(4, 0.1, 0.3, 0.8, 0.3 + 0.35 * k + i), whites[(i + k) % 2], a)
            it.facing(x + 0.004 * ux, z + 0.004 * uz, y + lift, 0.018, star(7, 0.028, 0.6), "#f0c63a", a)
    it.flowers, it.leaves = {"#fdfcf5", "#f5f2e2"}, {*greens, "#3f7536"}
    return it


def euonymus() -> Plant:
    it = Plant("golden_euonymus_mound", "Golden euonymus mound", ["fortunei", "variegated", "evergreen", "shrub", "gold and green leaves", "ground cover"])
    gold = ("#f2d43c", "#e6c02c", "#f8e264")
    greens = ("#4f8f3a", "#3f7f38", "#5f9f44")
    it.tiers(9, 0.4, 0.12, 0.36, greens, "#4d8038", low=-0.32, high=0.98, edge="#ecca34")
    for i, (_a, x, z, y) in enumerate(it.on_dome(20, 0.37, 0.12, 0.332, 8, 88)):
        off = it.r.uniform(0, 1)
        it.flat(x, z, y - 0.004, 0.018, whorl(6, 0.095, 0.27, off), gold[i % 3])
        it.flat(x, z, y + 0.01, 0.012, whorl(6, 0.066, 0.2, off), greens[i % 3])
    it.leaves, it.flowers = {"#4d8038", *greens}, {*gold, "#ecca34"}
    return it


def mahonia() -> Plant:
    it = Plant("mahonia_winter_flowering", "Winter-flowering mahonia", ["oregon grape", "shrub", "evergreen", "yellow flower", "scented", "spiny leaves"])
    spiny = shoot(7, 0.06, 0.12, 0.7)
    for k, (deg, r, top) in enumerate(((20, 0.16, 1.45), (140, 0.24, 1.15), (255, 0.22, 0.9))):
        a = math.radians(deg)
        x, z = r * math.cos(a), r * math.sin(a)
        it.slant(x * 0.3, z * 0.3, 0, x, z, top, 0.05, 0.04, "#8a6f4e")
        for i in range(11):
            b = TAU * i / 11 + k
            up = 0.17 if i % 2 else 0.05
            le = it.r.uniform(0.4, 0.47)
            y0 = top - 0.05 - 0.05 * (i % 2 == 0)
            it.leaf(b, [(0.01, y0), (le * 0.35, y0 + up), (le * 0.7, y0 + up * 0.95), (le, y0 + up * 0.2 - 0.03)], 0.17, DEEP[(i + k) % 3], spiny, 0.01, x, z)
        for i in range(6):
            b = TAU * i / 6 + k + 0.3
            it.leaf(b, [(0.01, top - 0.02), (0.05, top + 0.14), (0.1, top + 0.21), (0.19, top + 0.24)], 0.05, "#f6d22a" if i % 2 else "#fae05a", shoot(7, 0, 0.5, 0.5), 0.035, x, z)
    it.flowers, it.leaves = {"#f6d22a", "#fae05a"}, set(DEEP)
    return it


# ----------------------------------------------------------------- 131-140: climbers and wall planting

def ivy_leaf(r: float) -> list[Pt]:
    """A five-lobed ivy leaf that hangs: its tip points down."""
    return [(x * r, y * r) for x, y in ((0, 0.35), (0.3, 0.62), (0.55, 0.42), (0.92, 0.3), (0.55, -0.08), (0.5, -0.35), (0, -1), (-0.5, -0.35), (-0.55, -0.08), (-0.92, 0.3), (-0.55, 0.42), (-0.3, 0.62))]


def hand(r: float, n: int = 5, wide: float = 0.36) -> list[Pt]:
    """A leaf of five leaflets that hangs, four points a leaflet."""
    out = []
    for i in range(n):
        d = -90 + (i - (n - 1) / 2) * 62
        le = r * (1 - 0.16 * abs(i - (n - 1) / 2))
        a = math.radians(d)
        v = math.radians(d - 31)
        out.append((0.14 * r * math.cos(v), 0.14 * r * math.sin(v)))
        for side, q in ((-1, 0.6), (0, 1), (1, 0.6)):
            out.append((q * le * math.cos(a) - side * wide / 2 * r * math.sin(a), q * le * math.sin(a) + side * wide / 2 * r * math.cos(a)))
    return out


def wisteria() -> Plant:
    it = Plant("wisteria_pergola_beam", "Wisteria trained over a pergola beam", ["climber", "lilac flower", "hanging racemes", "scented", "arch", "spring"])
    W, H = 2.6, 2.3
    oak = "#9a7650"
    for sx in (-1, 1):
        it.block(sx * (W / 2 - 0.2), 0, 0.12, 0.12, 0, H - 0.16, oak)
        it.slant(sx * (W / 2 - 0.265), 0, H - 0.6, sx * (W / 2 - 0.6), 0, H - 0.155, 0.07, 0.07, oak, 0.06, 0.06)
    it.block(0, 0, W, 0.09, H - 0.162, 0.16, oak)
    for i in range(4):
        it.block(-0.9 + 0.6 * i, 0, 0.06, 0.62, H - 0.06, 0.12, "#a9845c")
    bark = "#8b7b68"
    turns = [(-1.18, 0.12, 0), (-1.0, 0.1, 0.5), (-1.2, 0.085, 1.0), (-1.02, 0.095, 1.5), (-1.14, 0.085, 2.0), (-0.9, 0.05, H + 0.02)]
    for (x0, z0, y0), (x1, z1, y1) in zip(turns, turns[1:], strict=False):
        it.slant(x0, z0, y0, x1, z1, y1 + 0.012, 0.06, 0.055, bark)
    it.bar(0.05, 0.05, 2.0, 0.045, H + 0.02, bark)
    for i in range(16):
        x = -1.1 + 2.2 * (i + 0.5) / 16
        a = (math.pi / 2 if i % 2 else -math.pi / 2) + it.r.uniform(-0.6, 0.6)
        it.leaf(a, [(-0.04, H + 0.0), (0.1, H + 0.14), (0.26, H + 0.13), (0.42, H - 0.04)], 0.3, ("#7fb055", "#6a9e48", "#93c067")[i % 3], shoot(6, 0.06, 0.15, 0.75), 0.012, x, 0)
    for i in range(19):
        x = -1.12 + 2.24 * (i + 0.5) / 19
        z = (0.09, -0.11, 0.14)[i % 3]
        le = it.r.uniform(0.38, 0.6)
        top = H + 0.1
        it.turned(x, z, 0.15, top - le - 0.1, le + 0.05, ("#a88fdc", "#9478cf", "#bfa9e8")[i % 3],
                  [(0, 0), (0.2, 0.08), (0.42, 0.2), (0.36, 0.25), (0.66, 0.4), (0.54, 0.46), (0.88, 0.62), (0.7, 0.68), (1, 0.82), (0.6, 0.93), (0, 1)])
    it.flowers, it.leaves, it.timber = {"#a88fdc", "#9478cf", "#bfa9e8"}, {"#7fb055", "#6a9e48", "#93c067"}, {oak, "#a9845c"}
    it.box_symbol = True
    return it


def honeysuckle() -> Plant:
    it = Plant("honeysuckle_timber_panel", "Honeysuckle climbing a timber panel", ["lonicera", "woodbine", "climber", "scented", "fence", "cream and pink flower"])
    W, H = 1.3, 1.75
    tan, dark = "#b08a5c", "#8a6844"
    for sx in (-1, 1):
        it.block(sx * (W / 2 - 0.035), 0, 0.07, 0.07, 0, H, dark)
    for i in range(8):
        it.block(0, 0, W - 0.13, 0.024, 0.09 + 0.205 * i, 0.165, tan)
    z = 0.024
    vines = ([(-0.12, 0), (-0.2, 0.25), (-0.05, 0.5), (-0.22, 0.75), (-0.08, 1.0), (-0.3, 1.25), (-0.2, 1.5), (-0.42, 1.72)],
             [(-0.05, 0), (0.08, 0.25), (-0.02, 0.5), (0.2, 0.72), (0.12, 1.0), (0.34, 1.2), (0.24, 1.45), (0.4, 1.7)],
             [(0.02, 0), (0.2, 0.2), (0.32, 0.45), (0.48, 0.62), (0.42, 0.85), (0.5, 1.1)],
             [(-0.18, 0), (-0.3, 0.3), (-0.45, 0.5), (-0.4, 0.8), (-0.52, 1.05)])
    for k, v in enumerate(vines):
        it.vine(v, 0.026, z + 0.003 * k, 0.024, "#7a5c40")
    pair = [(0, 0.02), (0.04, 0.05), (0.11, 0.045), (0.16, 0), (0.11, -0.045), (0.04, -0.05), (0, -0.02), (-0.04, -0.05), (-0.11, -0.045), (-0.16, 0), (-0.11, 0.045), (-0.04, 0.05)]
    spots = [(v, i) for v in vines for i in range(1, len(v))]
    for n, (v, i) in enumerate(spots):
        x, y = v[i]
        it.upright(x, z + 0.02 + 0.004 * (n % 3), y, 0.012, turned_pts(pair, (25, -35, 70, -10)[n % 4], 1.0), ("#4f8f48", "#3f7d3a", "#68a85a")[n % 3], it.r.uniform(-8, 8))
    tube = [(q * math.cos(b), q * math.sin(b)) for j in range(6) for u, q in ((-0.5, 0.025), (-0.09, 0.09), (0, 0.1), (0.09, 0.09)) for b in [TAU * (j + u) / 6]]
    for n in range(11):
        v, i = spots[n * 2]
        (x0, y0), (x1, y1) = v[i - 1], v[i]
        q = 0.62 if n % 2 else 0.9
        x, y = x0 + (x1 - x0) * q, y0 + (y1 - y0) * q
        it.upright(x, z + 0.04, y, 0.02, turned_pts(tube, n * 17), "#fbeecb" if n % 3 else "#f7dfa2")
        it.upright(x, z + 0.052, y, 0.02, turned_pts(tube, n * 17 + 30, 0.68), "#e2688e")
    it.flowers, it.leaves, it.timber = {"#e2688e"}, {"#4f8f48", "#3f7d3a", "#68a85a"}, {tan, dark}
    it.box_symbol = True
    return it


def ivy_curtain() -> Plant:
    it = Plant("ivy_wall_curtain", "Ivy curtain for the top of a wall", ["hedera", "climber", "evergreen", "trailing", "hanging greenery"], mount="wall", wall_y=1.0)
    tops = 0.95
    ends = []
    for k in range(9):
        x = -0.68 + 0.17 * k
        low = (0.12, 0.42, 0.0, 0.3, 0.5, 0.08, 0.36, 0.2, 0.48)[k] + 0.05
        pts = [(x + 0.025 * (-1) ** i, tops - (tops - low) * i / 4) for i in range(5)]
        it.vine(pts, 0.014, 0.008, 0.016, "#5f5a38")
        ends.append((x, low))
    n = 0
    greens = ("#2f6b34", "#3a7a3d", "#4d8f48", "#285c2e")
    placed: list[tuple[float, float, float, int]] = []

    def hang(x: float, y: float, r: float, turn: float, color: str) -> None:
        taken = {k for u, v, q, k in placed if math.hypot(x - u, y - v) < r + q}
        k = next(k for k in range(20) if k not in taken)
        placed.append((x, y, r, k))
        it.upright(x, 0.019 + 0.004 * k, y, 0.014, turned_pts(ivy_leaf(r), turn), color)

    for k, (x, low) in enumerate(ends):
        count = max(3, round((tops - low) / 0.16))
        for i in range(count):
            y = tops - 0.06 - (tops - low - 0.04) * i / max(1, count - 1)
            hang(x + 0.035 * (-1) ** (i + k), y, it.r.uniform(0.115, 0.14), it.r.uniform(-28, 28), greens[n % 4])
            n += 1
    for i in range(60 - len(it.m)):
        x = -0.7 + 1.4 * (i + 0.5) / (60 - len(it.m) + i)
        hang(x, tops + 0.01, 0.115, it.r.uniform(-30, 30), greens[(i + 2) % 4])
    it.leaves = set(greens)
    it.box_symbol = True
    return it


def star_jasmine() -> Plant:
    it = Plant("star_jasmine_wires", "Star jasmine on tension wires", ["trachelospermum", "climber", "evergreen", "scented", "white flower", "wall trellis"], mount="wall", wall_y=0.0)
    steel = "#b9bdc2"
    for i in range(5):
        it.bar(0, 0.05, 1.5, 0.008, 0.35 + 0.36 * i, steel)
    for sx in (-1, 1):
        for y in (0.35, 1.07, 1.79):
            it.bar(sx * 0.72, 0.03, 0.06, 0.018, y, steel, "z")
    vines = ([(-0.05, 0), (-0.1, 0.35), (-0.3, 0.55), (-0.5, 0.71), (-0.4, 1.07), (-0.58, 1.43), (-0.45, 1.82)],
             [(0.0, 0), (0.06, 0.35), (-0.08, 0.71), (0.04, 1.07), (-0.12, 1.43), (0.02, 1.86)],
             [(0.05, 0), (0.12, 0.35), (0.34, 0.55), (0.5, 0.71), (0.4, 1.07), (0.6, 1.43), (0.46, 1.82)])
    for k, v in enumerate(vines):
        it.vine(v, 0.022, 0.052 + 0.004 * k, 0.018, "#6a5238")
        it.along(v, 0.022, 0.061 + 0.004 * k)
    sprig = whorl(6, 0.125, 0.2)
    n = 0
    spots = []
    for v in vines:
        for (x0, y0), (x1, y1) in zip(v, v[1:], strict=False):
            for q in (0.5, 1.0):
                if y0 + (y1 - y0) * q > 0.3:
                    spots.append((x0 + (x1 - x0) * q, y0 + (y1 - y0) * q))
    for x, y in spots[:34]:
        it.upright(x, it.clear(x, y, 0.125, 0.065) - 0.006, y, 0.012, turned_pts(sprig, n * 23), DEEP[n % 3])
        n += 1
    wheel = [(q * math.cos(b), q * math.sin(b)) for j in range(5) for u, q in ((0, 0.018), (0.06, 0.05), (0.36, 0.056), (0.44, 0.036)) for b in [TAU * (j + u) / 5]]
    for i in range(60 - len(it.m)):
        x, y = spots[(i * 7 + 1) % len(spots)]
        x, y = x + 0.05 * (-1) ** i, y + 0.045 * (-1) ** (i // 2)
        it.upright(x, it.clear(x, y, 0.065, 0.07, over=True) - 0.007, y, 0.014, turned_pts(wheel, i * 40, 1.15), "#fdfcf6")
    it.flowers, it.leaves = {"#fdfcf6"}, set(DEEP)
    it.box_symbol = True
    return it


def virginia_creeper() -> Plant:
    it = Plant("virginia_creeper_wall", "Virginia creeper covering a wall", ["parthenocissus", "climber", "autumn colour", "red leaves", "facade"], mount="wall", wall_y=0.0)
    vines = ([(-0.1, 0), (-0.2, 0.4), (-0.5, 0.8), (-0.6, 1.3), (-0.75, 1.8)], [(0, 0), (0.05, 0.5), (-0.1, 1.0), (0.1, 1.5), (0.0, 2.05)], [(0.1, 0), (0.3, 0.4), (0.5, 0.9), (0.6, 1.4), (0.8, 1.75)])
    for k, v in enumerate(vines):
        it.vine(v, 0.028, 0.008 + 0.004 * k, 0.014, "#6a4c3a")
        it.along(v, 0.028, 0.015 + 0.004 * k)
    reds = ("#b3262a", "#cf3f2c", "#8f1d2c", "#e0672e", "#c22f38")
    spots = []
    for j in range(8):
        n = (4, 6, 7, 8, 8, 8, 8, 6)[j]
        half = (0.32, 0.55, 0.75, 0.85, 0.9, 0.92, 0.88, 0.62)[j]
        for i in range(n):
            spots.append((half * ((i + 0.5) / n * 2 - 1) + it.r.uniform(-0.04, 0.04), 0.32 + 0.235 * j + it.r.uniform(-0.05, 0.05)))
    for i, (x, y) in enumerate(spots):
        size = it.r.uniform(0.16, 0.195)
        it.upright(x, it.clear(x, y + 0.04, size, 0.027) - 0.007, y + 0.04, 0.014, turned_pts(hand(size), it.r.uniform(-30, 30)), reds[(i * 3 + i // 7) % 5])
    it.leaves = set(reds)
    it.box_symbol = True
    return it


def passionflower() -> Plant:
    it = Plant("passionflower_fan", "Passionflower on a fan support", ["passiflora", "climber", "trellis", "exotic", "blue and white flower"])
    tan = "#a97f52"
    for i in range(5):
        q = i - 2
        it.slant(q * 0.035, -0.01, 0, q * 0.24, -0.01, 1.75 - 0.06 * abs(q), 0.028, 0.026, tan, 0.02, 0.02)
    for y, half in ((0.55, 0.2), (1.0, 0.33), (1.42, 0.45)):
        it.block(0, 0.008, half * 2, 0.018, y, 0.028, tan)
    vines = ([(-0.02, 0), (-0.08, 0.3), (-0.02, 0.6), (-0.22, 0.85), (-0.16, 1.15), (-0.36, 1.35), (-0.42, 1.65)], [(0.02, 0), (0.07, 0.35), (0.0, 0.7), (0.18, 0.95), (0.06, 1.25), (0.22, 1.5), (0.4, 1.62)])
    for k, v in enumerate(vines):
        it.vine(v, 0.018, 0.02 + 0.004 * k, 0.018, "#6d7f3e")
        it.along(v, 0.018, 0.029 + 0.004 * k)
    leaf = hand(0.17, 3, 0.42)
    spots = []
    for i in range(5):  # on the canes, higher ones further out
        q = i - 2
        for y in ((0.7, 1.1, 1.5) if i % 2 else (0.5, 0.88, 1.24, 1.54)):
            y += 0.04 * (i // 2)
            spots.append((q * 0.035 + q * 0.205 * y / (1.75 - 0.06 * abs(q)), y))
    for i, (x, y) in enumerate(spots):
        it.upright(x, it.clear(x, y, 0.12, 0.021) - 0.011, y, 0.022, turned_pts(leaf, it.r.uniform(-25, 25)), DEEP[i % 3])
    for i, k in enumerate((1, 4, 6, 8, 12, 14, 17)):
        x, y = spots[k]
        x += 0.02 * (-1) ** i
        front = it.clear(x, y, 0.085, 0.037, over=True)
        it.fronts += [(x, y, 0.06, front + up) for up in (0.004, 0.009, 0.018)]
        it.upright(x, front - 0.007, y, 0.014, turned_pts(blunt(8, 0.085, 0.42, 0.6), i * 20), "#f6f4ee")
        it.upright(x, front - 0.001, y, 0.01, turned_pts(star(12, 0.062, 0.62), i * 20), "#5566cc")
        it.upright(x, front + 0.004, y, 0.01, star(10, 0.034, 0.7), "#5a2468")
        it.upright(x, front + 0.01, y, 0.016, turned_pts(star(5, 0.026, 0.3), 90), "#d8dc6a")
    it.flowers, it.leaves, it.timber = {"#5566cc"}, set(DEEP), {tan}
    it.box_symbol = True
    return it


def climbing_hydrangea() -> Plant:
    it = Plant("climbing_hydrangea_brick", "Climbing hydrangea on brickwork", ["petiolaris", "climber", "lacecap", "white flower", "brick wall", "shade"])
    W, H, D = 1.5, 1.72, 0.215
    it.block(0, 0, W - 0.004, D - 0.012, 0, H - 0.05, "#cfc6b6")
    course = (H - 0.05) / 11
    for j in range(11):
        w, h = W, course - 0.02
        xs = [-0.6 + 0.3 * i for i in range(5)] if j % 2 else [-0.45 + 0.3 * i for i in range(4)]
        pts = [(-w / 2, 0), (-w / 2, h)]
        for x in xs:
            pts += [(x - 0.007, h), (x - 0.007, 0.003), (x + 0.007, 0.003), (x + 0.007, h)]
        pts += [(w / 2, h), (w / 2, 0)]
        it.upright(0, 0, course * j + 0.01, D, pts, ("#a4553c", "#96492f", "#b06248")[j * 2 % 3])
    it.block(0, 0, W + 0.03, D + 0.05, H - 0.05, 0.05, "#bdb5a6")
    z = D / 2
    vines = ([(-0.1, 0), (-0.16, 0.35), (-0.42, 0.7), (-0.4, 1.1), (-0.58, 1.5)], [(0, 0), (0.06, 0.4), (-0.08, 0.85), (0.06, 1.25), (-0.04, 1.6)], [(0.1, 0), (0.22, 0.35), (0.42, 0.65), (0.4, 1.05), (0.6, 1.4)])
    for k, v in enumerate(vines):
        it.vine(v, 0.034, z + 0.007 + 0.004 * k, 0.018, "#8a5f42")
        it.along(v, 0.034, z + 0.016 + 0.004 * k)
    hanging = [(-y, x) for x, y in heart(1.0)]
    hanging = [(x, -y) for x, y in hanging]
    spots = [p for v in vines for p in v[1:]] + [(-0.3, 0.5), (0.3, 0.5), (-0.24, 1.3), (0.24, 1.2), (-0.24, 0.95), (0.2, 0.85), (-0.62, 1.2), (0.62, 1.1), (0.26, 1.52), (-0.46, 1.54)]
    for i, (x, y) in enumerate(spots):
        x += 0.04 * (-1) ** i
        it.upright(x, it.clear(x, y, 0.15, z + 0.028) - 0.009, y, 0.018, turned_pts(hanging, it.r.uniform(-40, 40), 0.125), GROW[i % 3])
    for i, (x, y) in enumerate(((-0.36, 0.86), (0.05, 0.6), (0.38, 0.84), (-0.12, 1.12), (0.3, 1.32), (-0.5, 1.36), (0.03, 1.5), (0.55, 1.22))):
        front = it.clear(x, y, 0.135, z + 0.03, over=True)
        it.fronts.append((x, y, 0.085, front + 0.005))
        it.upright(x, front - 0.005, y, 0.02, turned_pts(star(12, 0.085, 0.75), i * 20), "#dfe3b4")
        it.upright(x, front - 0.009, y, 0.018, turned_pts(blunt(8, 0.135, 0.5, 0.66), i * 20), "#fbfaf2")
    it.flowers, it.leaves = {"#fbfaf2"}, set(GROW)
    it.box_symbol = True
    return it


def winter_jasmine() -> Plant:
    it = Plant("winter_jasmine_bank", "Winter jasmine spilling down a bank", ["jasminum nudiflorum", "yellow flower", "slope", "trailing shrub", "ground cover"])
    W, D, H = 1.6, 0.95, 0.62
    it.slant(0, 0, 0, 0, -D / 2 + 0.17, H, W, W - 0.1, "#6a5038", D, 0.34)
    it.block(0, -D / 2 + 0.16, W - 0.16, 0.3, H - 0.004, 0.024, "#5f9147")

    def slope(z: float) -> float:
        edge = -D / 2 + 0.34
        return H if z < edge else H * (D / 2 - z) / (D / 2 - edge)

    greens = ("#5a9648", "#4a853d", "#6faa58")
    lines = []
    for i in range(17):
        x = -0.7 + 1.4 * (i + 0.5) / 17
        a = math.pi / 2 + it.r.uniform(-0.28, 0.28)
        end = it.r.uniform(0.62, 0.8) if i % 2 else it.r.uniform(0.38, 0.56)
        z0 = -0.27
        path = [(0, H - 0.01), (0.1, H + 0.12), *((r, max(0.03, slope(z0 + r) + lift)) for r, lift in ((end * 0.45, 0.09), (end * 0.72, 0.06), (end, 0.025)))]
        it.leaf(a, path, 0.06, greens[i % 3], shoot(7, 0, 0.4, 0.6), 0.016, x, z0)
        lines.append((x, z0, a, path))
    for i in range(40):
        x, z0, a, path = lines[i * 5 % 17]
        k = (1, 2, 3)[i % 3]
        (r0, y0), (r1, y1) = path[k], path[k + 1]
        q = it.r.uniform(0.05, 0.6)
        r, y = r0 + (r1 - r0) * q, y0 + (y1 - y0) * q
        fx, fz = x + r * math.cos(a), z0 + r * math.sin(a)
        if i % 3 == 1:
            it.facing(fx, fz + 0.015, y + 0.012, 0.024, petals(6, 0.056, 0.3, 0.72), "#fbdb30", math.pi / 2)
        else:
            it.flat(fx, fz, y + 0.004, 0.016, petals(6, 0.056, 0.3, 0.72, i), "#f7ce1c")
    it.flowers, it.leaves = {"#fbdb30", "#f7ce1c"}, set(greens)
    it.box_symbol = True
    return it


def trumpet_vine() -> Plant:
    it = Plant("trumpet_vine_post", "Trumpet vine on a post", ["campsis", "climber", "orange flower", "exotic", "hummingbird vine", "column"])
    H = 2.25
    it.block(0, 0, 0.11, 0.11, 0, H, "#94724e")
    it.block(0, 0, 0.15, 0.15, H, 0.03, "#7d5e3e")
    pts = [(0.085 * math.cos(0.4 + k * math.pi / 2), 0.085 * math.sin(0.4 + k * math.pi / 2), 0.27 * k) for k in range(9)]
    for (x0, z0, y0), (x1, z1, y1) in zip(pts, pts[1:], strict=False):
        it.slant(x0, z0, y0, x1, z1, y1 + 0.01, 0.036, 0.034, "#7b6148")
    for k in range(14):
        y = 0.75 + 1.45 * k / 13
        a = k * 2.39996
        le = 0.32 + 0.12 * (k / 13)
        it.leaf(a, [(0.05, y), (le * 0.45, y + 0.12), (le * 0.8, y + 0.07), (le + 0.05, y - 0.08)], 0.36, GROW[k % 3], shoot(5, 0.08, 0.2, 0.8), 0.01)
    for k in range(16):
        g = k // 4
        a = (1.1, 2.3, 0.2, 4.4)[g] + (k % 4 - 1.5) * 0.42
        y = (1.35, 1.75, 2.1, 1.95)[g] + 0.05 * (-1) ** k
        r0, le, dia = 0.045, 0.27, 0.095
        c = "#e8562a" if k % 2 else "#f07a34"
        x, z = (r0 + le / 2) * math.cos(a), (r0 + le / 2) * math.sin(a)
        it.add("shell", x, z, dia, le, y - 0.01, dia, c, it._box(dia, le, y - 0.01, dia), rot=math.degrees(a) - 90, round=0.5,
               side=[[0, 0.05, 0.28], [0.45, 0.1, 0.52], [0.8, 0.12, 0.8], [1, 0, 1]], plan=[[0, 0.24], [0.45, 0.42], [0.8, 0.68], [1, 1]])
        it.facing((r0 + le) * math.cos(a), (r0 + le) * math.sin(a), y - 0.01 + dia / 2, 0.012, petals(5, 0.075, 0.55, 0.78, 0.3), "#f59a4c", a)
    for k in range(4):
        a = 0.6 + TAU * k / 4
        it.leaf(a, [(0.0, H + 0.02), (0.12, H + 0.14), (0.26, H + 0.12), (0.42, H - 0.06)], 0.36, GROW[k % 3], shoot(5, 0.08, 0.2, 0.8), 0.01)
    it.flowers, it.leaves, it.timber = {"#e8562a", "#f07a34", "#f59a4c"}, set(GROW), {"#94724e", "#7d5e3e"}
    return it


def grape_vine() -> Plant:
    it = Plant("grape_vine_wire", "Grape vine trained along a horizontal wire", ["vitis", "vineyard", "fruit", "climber", "purple grapes", "espalier"])
    W = 2.4
    for sx in (-1, 1):
        it.rod(sx * (W / 2 - 0.05), 0, 0.075, 0, 1.55, "#94724e")
    for y in (0.85, 1.2, 1.48):
        it.bar(0, 0, W - 0.1, 0.009, y, "#8d9196")
    bark = "#6f5238"
    for (x0, y0), (x1, y1), w in (((0.03, 0), (-0.02, 0.3), 0.075), ((-0.02, 0.29), (0.03, 0.6), 0.066), ((0.03, 0.59), (0, 0.9), 0.06)):
        it.slant(x0, 0.0, y0, x1, 0.0, y1, w, w * 0.92, bark)
    it.bar(0, 0.012, 1.96, 0.04, 0.86, bark)
    for i, x in enumerate((-0.8, -0.4, 0.4, 0.8)):
        it.vine([(x, 0.85), (x + 0.05, 1.05), (x - 0.04, 1.25), (x + 0.06, 1.5)], 0.018, 0.004 + 0.001 * i, 0.018, "#8a6a45")
    lobed = [(-x, y) for x, y in ((0, 0.25), (0.35, 0.6), (0.62, 0.42), (1, 0.4), (0.66, 0.0), (0.82, -0.42), (0.36, -0.42), (0, -1), (-0.36, -0.42), (-0.82, -0.42), (-0.66, 0.0), (-1, 0.4), (-0.62, 0.42), (-0.35, 0.6))]
    greens = ("#6fa545", "#5a9139", "#86b956")
    spots = [(-0.98, 0.93), (-0.72, 1.0), (-0.5, 0.93), (-0.24, 0.95), (0.02, 0.98), (0.26, 0.94), (0.5, 1.0), (0.76, 0.93), (0.98, 0.96),
             (-0.86, 1.24), (-0.6, 1.2), (-0.36, 1.27), (-0.1, 1.22), (0.12, 1.24), (0.36, 1.2), (0.6, 1.26), (0.88, 1.2), (-0.8, 1.5), (-0.36, 1.52), (0.42, 1.5), (0.84, 1.5)]
    for i, (x, y) in enumerate(spots):
        it.upright(x, (0.03, -0.022, 0.024)[i % 3], y, 0.03, turned_pts(lobed, it.r.uniform(-25, 25), 0.135), greens[i % 3], it.r.uniform(-14, 14))
    for i, x in enumerate((-0.86, -0.6, -0.3, 0.16, 0.42, 0.68, 0.93)):
        le = it.r.uniform(0.21, 0.26)
        z = 0.045
        c = "#5a2f78" if i % 2 else "#4a2566"
        it.turned(x, z, 0.12, 0.86 - le, le, c, [(0, 0), (0.3, 0.08), (0.42, 0.18), (0.36, 0.25), (0.68, 0.4), (0.56, 0.48), (0.92, 0.62), (0.74, 0.7), (1, 0.82), (0.6, 0.94), (0.15, 1)])
        for k in range(2):
            b = 0.7 + 1.5 * k
            it.ball(x + 0.042 * math.cos(b), z + 0.042 * math.sin(b), 0.046, 0.86 - le * (0.35 + 0.16 * k) - 0.02, 0.046, "#7a4c9c")
    it.leaves, it.timber = set(greens), {"#94724e"}
    it.flowers = {"#5a2f78", "#4a2566", "#7a4c9c"}
    it.box_symbol = True
    return it


# ----------------------------------------------------------------- 141-150: texture and ground cover

def coral_bells() -> Plant:
    it = Plant("coral_bells_ruffled", "Coral bells with ruffled leaves", ["heuchera", "purple leaves", "evergreen perennial", "foliage", "shade"])
    tones = ("#7a2f4a", "#5e2440", "#92405a")
    for i, (x, z, y) in enumerate(it.spray([6, 5, 6], 0.2, 0.07, 0.2, 0.006, "#8a4a55", off=5)):
        s = it.r.uniform(0.062, 0.078)
        it.flat(x, z, y, 0.006, blunt(8, s, 0.78, 0.6, i), tones[i % 3])
        it.flat(x, z, y + 0.004, 0.005, star(7, s * 0.66, 0.2, i), "#b06a80")
    for i, (x, z, y) in enumerate(it.spray([4, 4], 0.1, 0.34, 0.46, 0.005, "#9a5560", off=50)):
        for k in range(2):
            d = 0.006 * (-1) ** (i + k)
            it.turned(x + d, z + d * 0.4, 0.024, y - 0.035 - 0.03 * k, 0.03, "#ee6f78" if k else "#f49a98", [(0.8, 0), (1, 0.3), (0.7, 0.8), (0, 1)])
    it.flowers, it.leaves = {"#ee6f78", "#f49a98"}, set(tones)
    return it


def lambs_ear() -> Plant:
    it = Plant("lambs_ear_edging", "Lamb's ear edging patch", ["stachys byzantina", "silver leaves", "woolly", "border edge", "perennial", "dry garden"])
    felt = ("#a9b8a8", "#bdc9ba", "#96a897")
    tongue = [(0, 0.35), (0.25, 0.75), (0.5, 1), (0.75, 0.85), (0.92, 0.5), (1, 0.15)]
    for k, (x, z) in enumerate(((-0.33, 0.02), (-0.17, -0.06), (0.0, 0.05), (0.17, -0.05), (0.33, 0.03))):
        it.rosette(9, 0.14, 0.05 if k % 2 else 0.065, 0.07, felt, tongue, 0.011, 0.006, 0.45, k * 0.3, 0.15, x, z)
        if k != 2:
            top = (0.34, 0.28, 0, 0.36, 0.26)[k]
            it.slant(x, z, 0, x + 0.01, z, top, 0.016, 0.012, "#a9b8a8")
            it.turned(x + 0.01, z, 0.044, top - 0.13, 0.15, "#b49ac0" if k % 2 else "#a88ab8", LUMPS)
    it.block(0, 0, 0.66, 0.05, 0, 0.012, "#96a897")
    it.flowers, it.leaves = {"#b49ac0", "#a88ab8"}, set(felt)
    it.box_symbol = True
    return it


def bergenia() -> Plant:
    it = Plant("bergenia_glossy", "Bergenia with broad glossy leaves", ["elephant's ears", "evergreen perennial", "pink flower", "ground cover", "spring"])
    paddle = [(0, 0.12), (0.26, 0.14), (0.38, 0.72), (0.55, 1), (0.75, 0.94), (0.92, 0.6), (1, 0.2)]
    tones = ("#3b7d3f", "#4d9150", "#2f6b36")
    it.rosette(4, 0.31, 0.085, 0.19, tones, paddle, 0.011, droop=0.4, jitter=0.05)
    it.rosette(4, 0.3, 0.145, 0.18, tones[1:], paddle, 0.011, off=TAU / 8, droop=0.6, jitter=0.05)
    it.rosette(5, 0.22, 0.22, 0.15, ("#5a9f58", "#4d9150", "#8a4a44"), paddle, 0.011, off=0.35, droop=0.85, jitter=0.05)
    for i, (a, r, top) in enumerate(((0.5, 0.05, 0.4), (1.9, 0.08, 0.35), (3.4, 0.06, 0.42), (4.9, 0.08, 0.36))):
        x, z = r * math.cos(a), r * math.sin(a)
        it.slant(x * 0.2, z * 0.2, 0, x, z, top, 0.02, 0.014, "#a8404e")
        it.turned(x, z, 0.09, top - 0.05, 0.08, "#c9437f", [(0.2, 0), (0.85, 0.3), (1, 0.55), (0.6, 0.9), (0, 1)])
        for k in range(6):
            b = i + TAU * k / 5
            q, up = (0.0, 0.03) if k == 5 else (0.04, -0.012 + 0.016 * (k % 2))
            it.flat(x + q * math.cos(b), z + q * math.sin(b), top + up, 0.012, petals(5, 0.028, 0.45, 0.8, b), "#ee7fae" if k % 2 else "#e4629b")
    it.flowers, it.leaves = {"#c9437f", "#ee7fae", "#e4629b"}, {*tones, "#5a9f58"}
    return it


def forest_grass() -> Plant:
    it = Plant("japanese_forest_grass_cascade", "Japanese forest grass cascade", ["hakonechloa", "ornamental grass", "golden", "shade", "mound"])
    it.plates = 3
    tones = ("#d8d352", "#a9bf45", "#e8e07a", "#86aa3c")
    for i in range(56):
        ring = i % 4
        a = i * 2.39996
        le = (0.38, 0.34, 0.27, 0.18)[ring] * it.r.uniform(0.88, 1.05) * (1 + 0.18 * math.sin(a))
        up = (0.17, 0.25, 0.31, 0.34)[ring] * it.r.uniform(0.92, 1.05)
        end = (0.012, 0.05, 0.12, 0.2)[ring]
        r0 = 0.015 + 0.02 * (ring % 2)
        it.leaf(a, [(r0, 0), (r0 + le * 0.18, up * 0.72), (r0 + le * 0.42, up), (r0 + le * 0.72, up * 0.72 + end * 0.2), (r0 + le, end)], 0.026, tones[(i + i // 4) % 4], [(0, 0.5), (0.3, 1), (0.6, 0.85), (1, 0.04)], 0.004)
    it.leaves = set(tones)
    return it


def feather_grass() -> Plant:
    it = Plant("mexican_feather_grass_tussock", "Mexican feather grass tussock", ["stipa tenuissima", "nassella", "ornamental grass", "ponytail grass", "gravel garden", "blonde"])
    it.plates = 3
    greens = ("#8fae5a", "#a5bd6c", "#7b9c4c")
    blonde = ("#e3cf94", "#d6bd7a", "#efe0b0")
    for i in range(20):
        a = i * 2.39996
        le = it.r.uniform(0.1, 0.24)
        up = it.r.uniform(0.28, 0.42)
        it.leaf(a, [(0.01, 0), (0.01 + le * 0.25, up * 0.7), (0.01 + le * 0.6, up), (0.01 + le, up * 0.88)], 0.009, greens[i % 3], [(0, 1), (0.6, 0.8), (1, 0.1)], 0.004)
    for i in range(40):
        a = i * 2.39996 + 0.4
        q = (i + 0.5) / 40
        le = 0.09 + 0.24 * q
        up = 0.62 - 0.2 * q ** 1.5 + it.r.uniform(-0.03, 0.03)
        it.leaf(a, [(0.008, 0), (0.008 + le * 0.2, up * 0.62), (0.008 + le * 0.38, up * 0.85), (0.008 + le * 0.55, up * 0.97), (0.008 + le * 0.7, up), (0.008 + le * 0.85, up * 0.95), (0.008 + le, up * 0.82)], 0.017, blonde[i % 3],
                [(0, 0.14), (0.25, 0.16), (0.45, 0.8), (0.7, 1), (0.9, 0.6), (1, 0.05)], 0.005)
    it.leaves, it.flowers = set(greens), set(blonde)
    return it


def corkscrew_rush() -> Plant:
    it = Plant("corkscrew_rush_clump", "Corkscrew rush clump", ["juncus effusus spiralis", "curly", "pond plant", "bog plant", "twisted stems", "architectural plant"])
    greens = ("#3f7d3a", "#57974a", "#2f6b34", "#6fae5c")
    for i in range(42):
        rot = i * 137.5
        lean = it.r.uniform(0.06, 0.2)
        up = it.r.uniform(0.26, 0.48) if i % 3 else it.r.uniform(0.14, 0.24)
        waves = it.r.uniform(1.25, 1.75)
        mid = []
        for k in range(12):
            u = k / 11
            wave = 0.036 * min(1, 2.5 * u) * math.sin(TAU * waves * u + i)
            mid.append((lean * u ** 1.4 + wave, up * u - 0.3 * abs(wave) * (k % 2)))
        lo = min(y for _, y in mid)
        mid = [(x, y - lo) for x, y in mid]
        left, right = [], []
        for k, (x, y) in enumerate(mid):
            (x0, y0), (x1, y1) = mid[max(0, k - 1)], mid[min(11, k + 1)]
            d = math.hypot(x1 - x0, y1 - y0)
            w = 0.0045 if k < 11 else 0.002
            left.append((x - (y1 - y0) / d * w, y + (x1 - x0) / d * w))
            right.append((x + (y1 - y0) / d * w, y - (x1 - x0) / d * w))
        lo = min(y for _, y in left + right)
        a = math.radians(rot)
        it.upright(0.012 * math.cos(a), 0.012 * math.sin(a), 0, 0.007, [(x, y - lo) for x, y in left + right[::-1]], greens[i % 4], rot)
    it.leaves = set(greens)
    return it


def lilyturf() -> Plant:
    it = Plant("lilyturf_spikes", "Lilyturf with flower spikes", ["liriope muscari", "evergreen perennial", "purple flower", "ground cover", "edging", "autumn"])
    it.plates = 3
    for i in range(38):
        a = i * 2.39996
        le = it.r.uniform(0.17, 0.26) if i % 2 else it.r.uniform(0.1, 0.16)
        up = it.r.uniform(0.19, 0.25)
        it.leaf(a, [(0.012, 0), (0.012 + le * 0.22, up * 0.7), (0.012 + le * 0.5, up), (0.012 + le * 0.78, up * 0.82), (0.012 + le, up * (0.4 if i % 2 else 0.7))], 0.017, DEEP[i % 3], STRAP, 0.004)
    beads = [(0.3, 0), (0.95, 0.06), (0.6, 0.14), (1, 0.22), (0.6, 0.32), (0.95, 0.4), (0.55, 0.5), (0.82, 0.58), (0.45, 0.68), (0.62, 0.76), (0.3, 0.88), (0, 1)]
    for i, (x, z, y) in enumerate(it.spray([4, 3, 4], 0.13, 0.27, 0.38, 0.006, "#7a5a86", off=15)):
        it.turned(x, z, 0.034, y - 0.12, 0.15, "#8a5fc4" if i % 2 else "#7a4cb4", beads)
    it.flowers, it.leaves = {"#8a5fc4", "#7a4cb4"}, set(DEEP)
    return it


def brunnera() -> Plant:
    it = Plant("brunnera_silver_veined", "Brunnera with silver-veined leaves", ["siberian bugloss", "macrophylla", "heart-shaped leaves", "blue flower", "shade", "perennial"])
    silver = "#cbd9cf"
    for i, (x, z, y) in enumerate(it.spray([5, 5, 4], 0.24, 0.1, 0.21, 0.007, "#6f8f5c", off=5)):
        a = math.atan2(z, x)
        s = it.r.uniform(0.085, 0.105)
        px, pz = x + s * 0.4 * math.cos(a), z + s * 0.4 * math.sin(a)
        it.flat(px, pz, y - 0.003, 0.006, heart(s), DEEP[i % 3], math.degrees(a))
        it.flat(px + 0.004 * math.cos(a), pz + 0.004 * math.sin(a), y + 0.001, 0.0045, heart(s * 0.84), silver, math.degrees(a))
        veins = [(math.cos(b) * q * s, math.sin(b) * q * s) for b, q in ((0, 0.8), (0.22, 0.2), (0.62, 0.68), (1.15, 0.16), (1.75, 0.6), (math.pi, 0.4), (-1.75, 0.6), (-1.15, 0.16), (-0.62, 0.68), (-0.22, 0.2))]
        it.flat(px, pz, y + 0.003, 0.0045, veins, DEEP[1], math.degrees(a))
    for i, (x, z, y) in enumerate(it.spray([5, 5], 0.15, 0.3, 0.38, 0.004, "#7f9a68", off=35)):
        it.flat(x, z, y - 0.002, 0.006, petals(5, 0.022, 0.4, 0.8, i), "#5f8fe4" if i % 2 else "#7ba6ee")
    it.flowers, it.leaves = {"#5f8fe4", "#7ba6ee"}, set(DEEP)
    return it


def bugle() -> Plant:
    it = Plant("bugle_ground_cover", "Bugle ground-cover mat", ["ajuga reptans", "bronze leaves", "blue flower", "carpet", "shade", "bees"])
    it.mat(0.62, 0.52, 0.007, "#4a4a34")
    tones = ("#6a3f4c", "#54505a", "#7a5548", "#4f6a45")
    spots = [(0, 0)] + [(0.13 * math.cos(a), 0.12 * math.sin(a)) for a in (0.3, 1.55, 2.8, 4.05, 5.3)] + [(0.235 * math.cos(a), 0.195 * math.sin(a)) for a in (0.1, 0.9, 1.7, 2.5, 3.3, 4.1, 4.9, 5.7)]
    for i, (x, z) in enumerate(spots):
        off = it.r.uniform(0, 1)
        it.flat(x, z, 0.006 + 0.002 * (i % 3), 0.013, blunt(6, 0.082, 0.3, 0.6, off), tones[i % 4])
        it.flat(x, z, 0.018 + 0.002 * (i % 3), 0.01, blunt(5, 0.052, 0.3, 0.6, off + 0.4), tones[(i + 1) % 4])
        if i in (0, 1, 3, 5, 6, 8, 10, 12, 13):
            h = it.r.uniform(0.11, 0.155)
            it.turned(x, z, 0.036, 0.02, h, "#4a55b8" if i % 2 else "#5d68cc", [(0.3, 0), (0.95, 0.12), (0.5, 0.2), (1, 0.32), (0.5, 0.42), (0.88, 0.52), (0.45, 0.62), (0.7, 0.72), (0.35, 0.82), (0, 1)])
            it.flat(x, z, 0.02 + h * 0.24, 0.005, blunt(4, 0.031, 0.3, 0.5, off), tones[0])
            it.flat(x, z, 0.02 + h * 0.58, 0.005, blunt(4, 0.024, 0.3, 0.5, off + 0.8), tones[0])
    it.flowers, it.leaves = {"#4a55b8", "#5d68cc"}, set(tones)
    return it


def creeping_thyme() -> Plant:
    it = Plant("creeping_thyme_paving", "Creeping thyme between paving stones", ["thymus serpyllum", "herb", "scented", "patio", "stepping stones", "pink flower"])
    W, D = 1.1, 0.9
    it.block(0, 0, W, D, 0, 0.018, "#5b4632")
    slabs = [
        [(-0.53, -0.43), (-0.12, -0.43), (-0.08, -0.05), (-0.3, 0.0), (-0.53, -0.04)],
        [(-0.03, -0.43), (0.53, -0.43), (0.53, -0.12), (0.3, -0.02), (0.02, -0.08)],
        [(-0.53, 0.06), (-0.28, 0.1), (-0.2, 0.43), (-0.53, 0.43)],
        [(-0.19, 0.08), (0.02, 0.02), (0.24, 0.08), (0.16, 0.43), (-0.1, 0.43)],
        [(0.34, 0.06), (0.53, -0.03), (0.53, 0.43), (0.25, 0.43)],
    ]
    for i, pts in enumerate(slabs):
        cx = (min(x for x, _ in pts) + max(x for x, _ in pts)) / 2
        cz = (min(z for _, z in pts) + max(z for _, z in pts)) / 2
        it.flat(cx, cz, 0.017, 0.028 + 0.002 * (i % 2), [(x - cx, z - cz) for x, z in pts], ("#b9b3a7", "#aaa498", "#c4beb2")[i % 3])
    greens = ("#5f8f4a", "#74a35a", "#4c7c3f")
    pads = [(-0.075, -0.26, 0.15, 0.2), (-0.05, -0.06, 0.2, 0.15), (-0.24, 0.05, 0.22, 0.14), (-0.42, 0.01, 0.18, 0.11), (0.13, -0.02, 0.24, 0.13), (0.31, 0.02, 0.2, 0.15), (0.45, -0.05, 0.16, 0.11), (0.255, 0.2, 0.14, 0.2), (0.2, 0.36, 0.13, 0.16), (-0.2, 0.22, 0.13, 0.2), (-0.15, 0.38, 0.13, 0.12), (-0.07, -0.4, 0.12, 0.1)]
    tops = []
    for i, (x, z, w, d) in enumerate(pads):
        h = 0.042 + 0.006 * (i % 3)
        pts = []
        for k in range(20):
            q = (1.0 if k % 2 else 0.84) + it.r.uniform(-0.06, 0.06)
            pts.append((q * w / 2 * math.cos(TAU * k / 20), q * d / 2 * math.sin(TAU * k / 20)))
        it.flat(x, z, 0.017, h - 0.004 * (i % 2), pts, greens[i % 3], 0)
        it.turned(x, z, w * 0.84, 0.03, h + 0.006, greens[(i + 1) % 3], [(0.8, 0), (1, 0.5), (0.72, 0.85), (0, 1)], d * 0.84)
        for k in range(3 if i < 7 else 2):
            b = i + k * 2.2
            tops.append((x + w * 0.24 * math.cos(b), z + d * 0.24 * math.sin(b), 0.03 + h))
    for i, (x, z, y) in enumerate(tops[: 60 - len(it.m)]):
        it.turned(x, z, 0.036, y - 0.006, 0.02, ("#d97ac0", "#c45fb0", "#e89ad0")[i % 3], [(0.7, 0), (1, 0.4), (0.6, 0.9), (0, 1)])
    it.flowers, it.leaves = {"#d97ac0", "#c45fb0", "#e89ad0"}, set(greens)
    it.box_symbol = True
    return it


def shrub_items() -> list[Item]:
    """Ideas 121-150."""
    return [f() for f in (
        lilac, rhododendron, magnolia, forsythia, photinia, pieris, flowering_currant, mock_orange, euonymus, mahonia,
        wisteria, honeysuckle, ivy_curtain, star_jasmine, virginia_creeper, passionflower, climbing_hydrangea, winter_jasmine, trumpet_vine, grape_vine,
        coral_bells, lambs_ear, bergenia, forest_grass, feather_grass, corkscrew_rush, lilyturf, brunnera, bugle, creeping_thyme,
    )]
