"""Raised beds, planters, fruit, vegetables and herbs for amluto.garden-kitchen: our own designs, true sizes.

`bed_items()` gives the beds and planters, `crop_items()` the fruit, vegetables and herbs, `growing_items()` both.

How the plants are made: a leaf is never a ball. Broad leaves are thin curved shells that arch (one shell can be two
opposite leaves), leaf clusters are flat lobed outlines set level on the crown and upright round its sides, and stems
are bent bands. Every random number comes from a seed, so a new run gives the same files.
"""

from __future__ import annotations

import math
import random

from pack_builder import Item, let_recolour

SOIL = "#4a3626"
SOIL_TOP = "#5a4330"
BARK = "#6a5140"
CANE = "#c2a062"
TWINE = "#b59a63"
WIRE = "#8f979c"
TERRACOTTA = "#b9623d"
GREEN = ("#3f7d3a", "#52933f")
DEEP = ("#2f6533", "#3d7a3b")
FRESH = ("#5c9a3c", "#76b04c")
BLUE_GREEN = ("#5a8c78", "#70a08a")
GREY = ("#8ba18a", "#a3b59d")
CORE = "#29512b"
STALK = "#6f9a45"
ROOMS = ["garden", "greenhouse", "terrace"]

P2 = tuple[float, float]


def pol(r: float, a: float) -> P2:
    return r * math.cos(math.radians(a)), r * math.sin(math.radians(a))


def shade(c: str, f: float) -> str:
    return "#" + "".join(f"{max(0, min(255, round(int(c[i:i + 2], 16) * f))):02x}" for i in (1, 3, 5))


def band(pts: list[P2], t0: float, t1: float | None = None) -> list[P2]:
    """A bent line made into an outline, `t0` thick at its start and `t1` at its end (at most 12 points)."""
    t1 = t0 if t1 is None else t1
    up, down = [], []
    n = len(pts)
    for i, (a, c) in enumerate(pts):
        pa, pc = pts[max(i - 1, 0)]
        na, nc = pts[min(i + 1, n - 1)]
        ln = math.hypot(na - pa, nc - pc) or 1
        t = (t0 + (t1 - t0) * i / (n - 1)) / 2
        ox, oy = -(nc - pc) / ln * t, (na - pa) / ln * t
        up.append((a + ox, c + oy))
        down.append((a - ox, c - oy))
    return up + down[::-1]


def inset(pts: list[P2], t: float) -> list[P2]:
    """The outline moved inwards by `t` (outwards when negative)."""
    n = len(pts)
    area = sum(pts[i][0] * pts[(i + 1) % n][1] - pts[(i + 1) % n][0] * pts[i][1] for i in range(n))
    s = 1 if area > 0 else -1
    lines = []
    for i in range(n):
        (x0, y0), (x1, y1) = pts[i], pts[(i + 1) % n]
        ln = math.hypot(x1 - x0, y1 - y0)
        nx, ny = -(y1 - y0) / ln * s, (x1 - x0) / ln * s
        lines.append((x0 + nx * t, y0 + ny * t, x1 - x0, y1 - y0))
    out = []
    for i in range(n):
        ax, ay, adx, ady = lines[i - 1]
        bx, by, bdx, bdy = lines[i]
        det = adx * bdy - ady * bdx
        if abs(det) < 1e-9:
            out.append((bx, by))
            continue
        k = ((bx - ax) * bdy - (by - ay) * bdx) / det
        out.append((ax + adx * k, ay + ady * k))
    return out


def ngon(n: int, r: float, off: float = 0.0, x: float = 0.0, z: float = 0.0) -> list[P2]:
    return [(x + r * math.cos(math.radians(off + 360 * i / n)), z + r * math.sin(math.radians(off + 360 * i / n))) for i in range(n)]


def rect(w: float, d: float, x: float = 0.0, z: float = 0.0) -> list[P2]:
    return [(x - w / 2, z - d / 2), (x + w / 2, z - d / 2), (x + w / 2, z + d / 2), (x - w / 2, z + d / 2)]


def along(line: list[P2], f: float) -> P2:
    """The point at the share `f` of the way of a bent line (each piece counts the same)."""
    k = min(len(line) - 2, int(f * (len(line) - 1)))
    g = f * (len(line) - 1) - k
    return line[k][0] + (line[k + 1][0] - line[k][0]) * g, line[k][1] + (line[k + 1][1] - line[k][1]) * g


# half outlines of one leaf: (share of the length, share of the half width)
OVAL = [(0.22, 0.72), (0.5, 1.0), (0.8, 0.62)]
NARROW = [(0.3, 0.85), (0.62, 1.0)]
KITE = [(0.45, 1.0)]


def cluster(r: random.Random, n: int, length: float, wide: float, half: list[P2] | None = None, turn: float | None = None, core: float = 0.1) -> list[P2]:
    """`n` leaves round a point as one outline: each `length` long and `wide` (share of the length) broad."""
    half = half or (OVAL if n <= 3 else NARROW if n == 4 else KITE)
    turn = r.uniform(0, 360) if turn is None else turn
    out: list[P2] = []
    for i in range(n):
        a = turn + 360 * i / n + r.uniform(-9, 9)
        ln = length * r.uniform(0.84, 1.0)
        dx, dz = pol(1, a)
        out.append(pol(length * core, a - 180 / n))
        side = [(u * ln, v * wide * ln / 2) for u, v in half]
        for u, v in side:
            out.append((u * dx + v * dz, u * dz - v * dx))
        out.append((ln * dx, ln * dz))
        for u, v in side[::-1]:
            out.append((u * dx - v * dz, u * dz + v * dx))
    return out[:24]


def lobed(lobes: list[tuple[float, float]], notch: float = 0.5, turn: float = 0.0) -> list[P2]:
    """A hand-shaped leaf: lobes as (angle, length), the notches between them at `notch` of the shorter one.

    The leaf's stalk joins at the origin and its middle lobe points to `turn`; each lobe has a blunt tip.
    """
    out: list[P2] = [(0.0, 0.0)]
    for i, (a, ln) in enumerate(lobes):
        if i:
            pa, pl = lobes[i - 1]
            out.append(pol(notch * min(ln, pl), turn + (a + pa) / 2))
        out.append(pol(ln * 0.86, turn + a - 11))
        out.append(pol(ln, turn + a))
        out.append(pol(ln * 0.86, turn + a + 11))
    return out[:24]


class V(Item):
    """An item that grows to hold its parts, the turned ones too, with helpers for leaves and stems."""

    fit = True

    def __init__(self, item_id: str, name: str, size: tuple[float, float, float], group: str, rooms: list[str], tags: list[str], **meta) -> None:
        super().__init__(item_id, name, size, group)
        self.r = random.Random(item_id)
        self.meta = {"room": rooms, "tags": tags, **meta}

    def p(self, *a, **k) -> None:
        if "rot" in k:  # the format allows one turn at most
            k["rot"] = round((k["rot"] + 180) % 360 - 180, 1)
        super().p(*a, **k)

    def _refit(self) -> None:
        """As Item._refit, but a turned part counts with the space it takes up turned."""
        if min(r[6] for r in self._raw) < -1e-6:
            raise SystemExit(f"{self.id}: a part reaches below the floor")
        hw, hd, top = self.W / 2, self.D / 2, self.H
        for part, _shape, cx, cz, w, d, y, h, tx, tz, tw, td in self._raw:
            a = math.radians(part.get("rot", 0))
            c, s = math.cos(a), math.sin(a)
            for ox, oz, ww, dd in ((0, 0, w, d), ((tx if tx is not None else cx) - cx, (tz if tz is not None else cz) - cz, tw or w, td or d)):
                ex, ez = (abs(ww * c) + abs(dd * s)) / 2, (abs(ww * s) + abs(dd * c)) / 2
                hw = max(hw, abs(cx + ox * c - oz * s) + ex)
                hd = max(hd, abs(cz + ox * s + oz * c) + ez)
            hw, hd = max(hw, w / 2), max(hd, d / 2)
            top = max(top, y + h)
        self.W, self.D, self.H = round(2 * hw + 0.001, 3), round(2 * hd + 0.001, 3), round(top + 0.0005, 3)
        W, D, H = self.W, self.D, self.H

        def f(v: float) -> float:
            return round(v, 4)

        for part, shape, cx, cz, w, d, y, h, tx, tz, tw, td in self._raw:
            part.update(x=f(cx / W), z=f(cz / D), w=f(max(w / W, 0.001)), d=f(max(d / D, 0.001)), y=f(y / H), h=f(max(h / H, 0.001)))
            if shape == "loft":
                part.update(tx=f((cx if tx is None else tx) / W), tz=f((cz if tz is None else tz) / D),
                            tw=f(max((tw or w) / W, 0.001)), td=f(max((td or d) / D, 0.001)))

    def data(self) -> dict:
        out = super().data()
        for line in out.get("symbol", []):  # an outline on the very edge of the item stays within it
            for k in ("x1", "z1", "x2", "z2"):
                if k in line:
                    line[k] = max(-0.5, min(0.5, line[k]))
        return out

    # -- plain shapes
    def rb(self, x: float, z: float, w: float, d: float, y: float, h: float, c: str, r: float = 0.2, **k) -> None:
        self.p("rbox", x, z, w, d, y, h, c, round=r, **k)

    def lathe(self, x: float, z: float, dia: float, y: float, h: float, c: str, profile: list[P2], d: float | None = None, **k) -> None:
        self.p("lathe", x, z, dia, d or dia, y, h, c, profile=[list(q) for q in profile], **k)

    def rod(self, x: float, z: float, dia: float, y: float, h: float, c: str, **k) -> None:
        self.cyl(x, z, dia, dia, y, h, c, **k)

    def rodx(self, x: float, z: float, length: float, dia: float, y: float, c: str, **k) -> None:
        self.cyl(x, z, length, dia, y - dia / 2, dia, c, axis="x", **k)

    def rodz(self, x: float, z: float, length: float, dia: float, y: float, c: str, **k) -> None:
        self.cyl(x, z, dia, length, y - dia / 2, dia, c, axis="z", **k)

    # -- outlines in metres
    def plate(self, pts: list[P2], y: float, t: float, c: str, x: float = 0.0, z: float = 0.0, **k) -> None:
        """A level plate: `pts` are (x, z) round the point (x, z)."""
        self._out("y", [(a + x, b + z) for a, b in pts], y, t, c, 0.0, **k)

    def up(self, pts: list[P2], x: float, z: float, a: float, t: float, c: str, **k) -> None:
        """An upright plate: `pts` are (along, height); it stands on (x, z) and runs towards the angle `a`."""
        pts = [(u, max(0.0, v)) for u, v in pts]  # a slanted stem's foot stays on the floor
        us = [q[0] for q in pts]
        ys = [q[1] for q in pts]
        mu, w = (min(us) + max(us)) / 2, max(max(us) - min(us), 0.003)
        y0, h = min(ys), max(max(ys) - min(ys), 0.003)
        fr = [[round((u - mu) / w, 4), round((v - y0) / h - 0.5, 4)] for u, v in pts]
        dx, dz = pol(mu, a)
        if a % 360:
            k["rot"] = round(a, 1)
        self.p("poly", x + dx, z + dz, w, t, y0, h, c, axis="z", pts=fr, **k)

    def side(self, pts: list[P2], x: float, t: float, c: str, **k) -> None:
        """A plate seen from the side: `pts` are (z, height), pushed over `t` across x."""
        self._out("x", [(u, max(0.0, v)) for u, v in pts], x, t, c, 0.0, **k)

    def _out(self, axis: str, pts: list[P2], at: float, t: float, c: str, _off: float, **k) -> None:
        a = [q[0] for q in pts]
        b = [q[1] for q in pts]
        ma, mb = (min(a) + max(a)) / 2, (min(b) + max(b)) / 2
        sa, sb = max(max(a) - min(a), 0.003), max(max(b) - min(b), 0.003)
        fr = [[round((u - ma) / sa, 4), round((v - mb) / sb, 4)] for u, v in pts]
        if axis == "y":
            self.p("poly", ma, mb, sa, sb, at, t, c, pts=fr, **k)
        else:
            self.p("poly", at, ma, t, sa, mb - sb / 2, sb, c, axis="x", pts=fr, **k)

    # -- plants
    def stem(self, x: float, z: float, a: float, pts: list[P2], t0: float, t1: float, c: str, **k) -> None:
        """A stem or branch from (x, z) towards the angle `a` through (along, height) points."""
        self.up(band(pts, t0, t1), x, z, a, max(0.004, (t0 + t1) / 2), c, **k)

    def leaf(self, x: float, z: float, a: float, line: list[P2], wide: float, plan: list[P2], c: str, t: float = 0.006, **k) -> None:
        """A curved leaf along `line`, (along, height) points; `plan` gives (share of the way, share of the width)."""
        u0, u1 = line[0][0], line[-1][0]
        lo = min(q[1] for q in line)
        h = max(q[1] for q in line) + t - lo
        side = [[round((u - u0) / (u1 - u0), 4), round((v - lo) / h, 4), round((v + t - lo) / h, 4)] for u, v in line]
        dx, dz = pol((u0 + u1) / 2, a)
        self.p("shell", x + dx, z + dz, wide, u1 - u0, lo, h, c, side=side, plan=[list(q) for q in plan], round=0.4, rot=round((a - 90) % 360, 1), **k)

    def level(self, x: float, z: float, y: float, n: int, length: float, wide: float, c: str, **k) -> None:
        self.plate(cluster(self.r, n, length, wide, **k), y, 0.006, c, x, z)

    def upright(self, x: float, z: float, y: float, a: float, n: int, length: float, wide: float, c: str, **k) -> None:
        """A leaf cluster that stands and looks towards the angle `a`; (x, y, z) is its middle."""
        self.up([(u, y + v) for u, v in cluster(self.r, n, length, wide, **k)], x, z, a - 90, 0.006, c)

    def bush(self, x: float, z: float, y: float, rx: float, h: float, n: int, length: float, wide: float, cols: tuple[str, str], leaves: int = 3,
             core: float = 0.8, core_c: str = CORE, rz: float | None = None, low: float = -0.5) -> None:
        """A leafy crown: a dark middle with leaf clusters all round it, level on top and upright round the sides."""
        rz = rz or rx
        cy = y + h / 2
        if core:
            self.lathe(x, z, 2 * rx * core, cy - h / 2 * core, h * core, core_c, [(0.35, 0), (0.82, 0.18), (1, 0.48), (0.84, 0.78), (0.42, 0.96), (0, 1)], d=2 * rz * core)
        for i in range(n):
            e = low + (1 - low) * (i + 0.5) / n  # the height on a ball, -1 to 1
            a = 137.5 * i + self.r.uniform(-14, 14)
            k = math.sqrt(1 - e * e)
            px, pz = pol(1, a)
            c = cols[i % 2]
            if e > 0.62:
                self.level(x + px * rx * k * core, z + pz * rz * k * core, cy + h / 2 * core * min(0.985, e) + 0.004 * (i % 3), leaves, length, wide, c)
            else:
                f = core * 0.99 + 0.008 * (i % 2)
                self.upright(x + px * rx * k * f, z + pz * rz * k * f, cy + h / 2 * e * core, a, leaves, length, wide, c)

    def tuft(self, x: float, z: float, y: float, a: float, n: int, h: float, spread: float, c: str, blade: float = 0.012, t: float = 0.006, flop: float = 0.0) -> None:
        """A fan of narrow upright blades in one plane (at most 11)."""
        pts: list[P2] = [(-blade * n * 0.35, y)]
        for i in range(n):
            f = (i - (n - 1) / 2) / max(1, (n - 1) / 2)
            hh = h * (1 - 0.3 * f * f) * self.r.uniform(0.86, 1.0)
            pts.append((f * spread / 2, y + hh - flop * abs(f)))
            if i < n - 1:
                g = (i + 0.5 - (n - 1) / 2) / max(1, (n - 1) / 2)
                pts.append((g * (spread * 0.12 + blade * n * 0.25), y + h * 0.22))
        pts.append((blade * n * 0.35, y))
        self.up(pts, x, z, a, t, c)

    def pair(self, x: float, z: float, y: float, a: float, reach: float, line: list[P2], wide: float, plan: list[P2], c: str, t: float = 0.006, **k) -> None:
        """Two opposite leaves in one shell: `line` and `plan` go from the middle (0) to a tip (1), heights in metres."""
        ln = [(-u * reach, y + v) for u, v in line[::-1]] + [(u * reach, y + v) for u, v in line if u > 0]
        pl = [((1 - u) / 2, v) for u, v in plan[::-1]] + [((1 + u) / 2, v) for u, v in plan if u > 0]
        self.leaf(x, z, a, ln, wide, pl, c, t, **k)

    def flower(self, x: float, z: float, y: float, r: float, c: str, eye: str | None = None, n: int = 5, a: float | None = None, wide: float = 0.75) -> None:
        """An open flower, level or (with `a`) looking towards the angle `a`."""
        pts = cluster(self.r, n, r, wide, half=[(0.62, 1.0)] if n > 4 else [(0.4, 0.8), (0.8, 0.9)], core=0.3)
        if a is None:
            self.plate(pts, y, 0.006, c, x, z)
            if eye:
                self.rod(x, z, r * 0.5, y + 0.003, 0.008, eye)
        else:
            self.up([(u, y + v) for u, v in pts], x, z, a - 90, 0.006, c)
            if eye:
                dx, dz = pol(0.004, a)
                self.sphere(x + dx, z + dz, r * 0.5, r * 0.5, y - r * 0.25, r * 0.5, eye)

    # -- soil and pots
    def ridge(self, w: float, d: float, h: float, c: str = SOIL, top: str = SOIL_TOP) -> None:
        """A long low ridge of soil along x with sloped sides and ends."""
        self.p("loft", 0, 0, w, d, 0, h * 0.62, c, tx=0, tz=0, tw=w - 0.05, td=d * 0.78, top=top)
        self.p("loft", 0, 0, w - 0.052, d * 0.775, h * 0.62, h * 0.38, c, tx=0, tz=0, tw=w - 0.14, td=d * 0.42, top=top)

    def patch(self, rx: float, rz: float, h: float = 0.03) -> None:
        """A low patch of dug soil with an uneven edge."""
        for k, f in enumerate((1.0, 0.8)):
            pts = [(rx * f * self.r.uniform(0.9, 1) * math.cos(math.radians(i * 20)), rz * f * self.r.uniform(0.9, 1) * math.sin(math.radians(i * 20))) for i in range(18)]
            self.plate(pts, 0.0, h * (0.55 + 0.45 * k), SOIL, top=SOIL_TOP if k else SOIL)

    def pot(self, x: float, z: float, dia: float, h: float, c: str, y: float = 0.0, foot: float = 0.72) -> float:
        """A round pot with a rim and soil in it; gives the height of the soil."""
        self.lathe(x, z, dia, y, h, c, [(0, 0), (foot, 0), (0.93, 0.8), (1, 0.8), (1, 1), (0.88, 1), (0.84, 0.8), (0, 0.8)])
        self.rod(x, z, dia * 0.86, y + h * 0.79, h * 0.1, SOIL, top=SOIL_TOP)
        return y + h * 0.89

    def apple(self, x: float, z: float, y: float, dia: float, c: str, **k) -> None:
        self.lathe(x, z, dia, y, dia * 0.92, c, [(0.3, 0), (0.75, 0.12), (1, 0.52), (0.88, 0.85), (0.45, 1), (0, 0.88)], **k)


# ---------------------------------------------------------------- crops used in the beds: a few parts each

ROUND_PLAN = [(0, 0.35), (0.35, 0.8), (0.68, 1), (0.9, 0.8), (1, 0.4)]
LONG_PLAN = [(0, 0.35), (0.4, 0.95), (0.6, 1), (0.85, 0.6), (1, 0.12)]
FERN_PLAN = [(0, 0.12), (0.25, 0.2), (0.32, 0.85), (0.42, 0.3), (0.5, 1), (0.6, 0.3), (0.68, 0.8), (0.78, 0.22), (0.86, 0.5), (1, 0.08)]

FERN_PAIR = [(0, 0.14), (0.28, 0.85), (0.4, 0.3), (0.52, 1), (0.64, 0.3), (0.76, 0.75), (0.86, 0.22), (1, 0.08)]  # for a pair: 15 points in all


def lettuce(it: V, x: float, z: float, y: float, r: float, cols: tuple[str, str], pairs: int = 2, heart: bool = True) -> None:
    turn = it.r.uniform(0, 180)
    for i in range(pairs):
        q = r * (1 - 0.1 * i)
        it.pair(x, z, y + 0.004 + 0.006 * i, turn + 180 * i / pairs, q, [(0, 0), (0.45, q * 0.12), (0.8, q * 0.42), (1, q * (0.6 + 0.2 * (i % 2)))], q * 1.15, ROUND_PLAN, cols[i % 2], 0.008)
    if heart:
        it.lathe(x, z, r * 1.05, y, r * 0.95, cols[1], [(0.5, 0), (0.95, 0.3), (1, 0.55), (0.7, 0.88), (0.25, 1), (0, 0.97)])


def carrots(it: V, x: float, z: float, y: float, h: float, fronds: int = 2) -> None:
    it.lathe(x, z, 0.045, y - 0.01, 0.035, "#e8792a", [(0.9, 0), (1, 0.5), (0.7, 0.9), (0, 1)])
    turn = it.r.uniform(0, 180)
    for i in range(fronds):
        q = h * (0.62 + 0.1 * (i % 2))
        it.pair(x, z, y + 0.015, turn + 180 * i / fronds, q, [(0, 0), (0.25, h * 0.62), (0.6, h * 0.95), (1, h * 0.7)], h * 0.42, FERN_PAIR, FRESH[i % 2])


def onion(it: V, x: float, z: float, y: float, h: float) -> None:
    it.lathe(x, z, 0.06, y - 0.01, 0.055, "#c98b3f", [(0.6, 0), (1, 0.45), (0.6, 0.85), (0.2, 1), (0, 1)])
    turn = it.r.uniform(0, 180)
    for k in range(2):
        it.tuft(x, z, y + 0.03, turn + 90 * k, 4, h, h * 0.55, BLUE_GREEN[k], 0.012, 0.01)


def strawberry(it: V, x: float, z: float, y: float, s: float, a: float = 90, berries: int = 2, flower: bool = False, leaves: int = 4, caps: bool = False, fruit: float = 0) -> None:
    for i in range(leaves):
        dx, dz = pol(s * (0.32 if i else 0), 360 * i / max(1, leaves - 1) + a + 60)
        yy = y + s * (0.62 if i == 0 else 0.3 + 0.12 * (i % 2))
        it.level(x + dx, z + dz, yy, 3, s * 0.42, 0.85, GREEN[i % 2])
        it.stem(x, z, math.degrees(math.atan2(dz, dx)), [(0, y), (math.hypot(dx, dz), yy + 0.004)], 0.007, 0.006, STALK)
    for i in range(berries):
        dx, dz = pol(s * 0.52, a - 24 + 48 * i / max(1, berries - 1) if berries > 1 else a)
        if fruit:  # life-size berries, each on a stalk of its own
            u = s * 0.4
            dx, dz = pol(u, math.degrees(math.atan2(dz, dx)))
            it.lathe(x + dx, z + dz, fruit, y + 0.003, fruit * 1.25, "#d3202e", [(0, 0), (0.5, 0.16), (1, 0.7), (0.8, 0.95), (0, 1)])
            it.stem(x, z, math.degrees(math.atan2(dz, dx)), [(0, y), (u * 0.45, y + s * 0.3), (u * 0.85, y + s * 0.24), (u, y + fruit * 1.2)], 0.006, 0.005, STALK)
            continue
        it.lathe(x + dx, z + dz, s * 0.22, y + 0.003, s * 0.24, "#d3202e", [(0, 0), (0.5, 0.16), (1, 0.7), (0.8, 0.95), (0, 1)])
        if caps:
            it.level(x + dx, z + dz, y + s * 0.24, 5, s * 0.12, 0.5, "#6da348")
    if flower:
        dx, dz = pol(s * 0.5, a + 50)
        it.flower(x + dx, z + dz, y + s * 0.42, s * 0.14, "#fbf9f2", "#f1c62e")
        it.stem(x, z, a + 50, [(0, y), (s * 0.5, y + s * 0.42)], 0.005, 0.004, STALK)


def clump(it: V, x: float, z: float, y: float, r: float, h: float, cols: tuple[str, str], tiers: int = 3, leaves: int = 6, wide: float = 0.5) -> None:
    """A low bushy herb: upright leaf sprays round a leafy middle and a leaf star on its crown (1 + `tiers` parts)."""
    it.lathe(x, z, r * 1.15, y - 0.005, h * 0.86, shade(cols[0], 0.86), [(0.75, 0), (1, 0.35), (0.8, 0.75), (0.3, 1), (0, 1)])
    size = max(r * 0.8, h * 0.62)
    for i in range(tiers - 1):
        a = (68, 178, 300)[i]
        dx, dz = pol(r * 0.5, a)
        it.upright(x + dx, z + dz, y + h * 0.56, a, 4 + leaves % 2, size, wide + 0.12, cols[i % 2], half=NARROW if leaves % 2 == 0 else KITE)
    it.level(x, z, y + h * 0.84, 4, r * 0.95, wide + 0.12, cols[1], half=NARROW)


# ------------------------------------------------------------------------------------------- orchard and soft fruit


def espalier_apple() -> V:
    it = V("espalier_apple_tree", "Espalier apple tree with fruit", (2.4, 0.3, 1.95), "plant", ["garden", "terrace"],
           ["trained tree", "fruit tree", "orchard", "wall fruit", "wires", "kitchen garden"])
    for sx in (-1, 1):
        it.box(sx * 1.17, -0.03, 0.06, 0.06, 0, 1.95, "#8a6a48", finish="wood")
    tiers = (0.55, 1.1, 1.65)
    for y in tiers:
        it.rodx(0, -0.03, 2.3, 0.008, y - 0.03, WIRE)
        it.up(band([(-1.06, y + 0.05), (-0.6, y + 0.02), (-0.12, y), (0, y - 0.09), (0.12, y), (0.6, y + 0.02), (1.06, y + 0.05)], 0.035), 0, 0, 0, 0.035, BARK)
    it.stem(0, 0, 0, [(0.01, 0), (-0.012, 0.6), (0.008, 1.2), (0, 1.62)], 0.075, 0.04, BARK)
    for k, y in enumerate(tiers):
        for i in range(8):
            x = -1.02 + 2.04 * i / 7 + it.r.uniform(-0.03, 0.03)
            it.upright(x, 0.022 + 0.008 * (i % 2), y + 0.012 + 0.02 * ((i + k) % 2), 90 + it.r.uniform(-20, 20), 3 + (i % 2), 0.15, 0.5, GREEN[(i + k) % 2])
        for i in range(5):
            x = -0.86 + 0.43 * i + 0.1 * (k - 1)
            it.apple(x, 0.03, y - 0.082 + (0.03 if abs(x) > 0.8 else 0), 0.09, "#c4302b", top="#cf4a30")
    it.rect_symbol(False)
    return it


def fan_plum() -> V:
    it = V("fan_trained_plum_tree", "Fan-trained plum tree", (2.5, 0.3, 2.0), "plant", ["garden", "terrace"],
           ["trained tree", "fruit tree", "wall fruit", "orchard", "stone fruit", "kitchen garden"])
    for sx in (-1, 1):
        it.box(sx * 1.2, -0.035, 0.06, 0.06, 0, 1.9, "#8a6a48", finish="wood")
    for y in (0.5, 0.95, 1.4, 1.82):
        it.rodx(0, -0.035, 2.36, 0.008, y, WIRE)
    it.stem(0, 0, 0, [(0, 0), (0.01, 0.42)], 0.09, 0.07, BARK)
    arms: list[list[P2]] = []
    for i, (a, ln) in enumerate(((14, 1.15), (32, 1.25), (52, 1.45), (74, 1.52), (106, 1.52), (128, 1.45), (148, 1.25), (166, 1.15))):
        pts = [(0, 0.38)] + [(ln * f * math.cos(math.radians(a - (6 if a > 90 else -6) * (1 - f))), 0.4 + ln * f * math.sin(math.radians(a - (6 if a > 90 else -6) * (1 - f)))) for f in (0.35, 0.7, 1)]
        it.stem(0, 0.002 * (i % 2), 0, pts, 0.045, 0.015, BARK)
        arms.append(pts)
    n = 0
    for pts in arms:
        for f in (0.5, 0.74, 0.98):
            x, y = along(pts, f)
            it.upright(x, 0.02 + 0.008 * (n % 2), y, 90 + it.r.uniform(-18, 18), 3 + n % 2, 0.17, 0.44, DEEP[n % 2])
            n += 1
        for f in ((0.62, 0.88) if n % 2 else (0.86,)):
            x, y = along(pts, f)
            it.sphere(x + 0.012, 0.035, 0.062, 0.062, y - 0.075, 0.076, "#5d2a63" if n % 4 else "#7a3370")
    it.rect_symbol(False)
    return it


def dwarf_pear() -> V:
    it = V("dwarf_pear_tree_tub", "Dwarf pear tree in a tub", (0.95, 0.95, 1.75), "plant", ["terrace", "garden", "balcony"],
           ["patio fruit", "fruit tree", "potted tree", "container", "orchard", "half barrel"])
    c = "#8d6137"
    it.lathe(0, 0, 0.5, 0, 0.38, c, [(0, 0), (0.86, 0), (0.98, 0.6), (1, 1), (0.9, 1), (0.88, 0.85), (0, 0.85)], finish="wood")
    for y, d in ((0.05, 0.462), (0.27, 0.51)):
        it.lathe(0, 0, d, y, 0.035, "#4b4f52", [(0.97, 0), (1, 1), (0.9, 1)])
    it.rod(0, 0, 0.44, 0.32, 0.02, SOIL, top=SOIL_TOP)
    it.stem(0, 0, 20, [(0, 0.33), (0.02, 0.6), (-0.01, 1.0), (0, 1.55)], 0.05, 0.02, BARK)
    n = 0
    for i in range(9):
        a = 137.5 * i + 12
        f = i / 8
        y0, q = 0.62 + 0.72 * f, 0.4 - 0.2 * f
        line = [(0, y0), (q * 0.6, y0 + 0.1), (q, y0 + 0.24)]
        it.stem(0, 0, a, line, 0.022, 0.012, BARK)
        for g in (0.45, 0.72, 1.0):
            u, y = along(line, g)
            x, z = pol(u + 0.004, a)
            if g == 0.72:
                it.level(x, z, y + 0.01, 4, 0.17, 0.52, GREEN[n % 2])
            else:
                it.upright(x, z, y, a, 4, 0.17, 0.52, GREEN[n % 2])
            n += 1
        if i < 8:
            u, y = along(line, 0.84)
            x, z = pol(u, a)
            it.lathe(x, z, 0.085, y - 0.128, 0.13, "#c9bf3e", [(0.35, 0), (0.95, 0.18), (1, 0.38), (0.5, 0.75), (0.32, 0.95), (0, 1)])
    for k in range(2):
        it.level(0, 0, 1.52 + 0.035 * k, 4, 0.14 - 0.03 * k, 0.5, GREEN[k])
    it.circle_symbol()
    return let(it, {"wood": {c}}, {"wood": "pot"})


def let(it: V, roles: dict[str, set[str]], names: dict[str, str]) -> V:
    let_recolour(it, roles, names)
    return it


FIG = [(-118, 0.5), (-58, 0.86), (0, 1.0), (58, 0.86), (118, 0.5)]


def fig_tree() -> V:
    it = V("fig_tree", "Fig tree with lobed leaves", (1.6, 1.6, 1.9), "plant", ["garden", "terrace", "conservatory"],
           ["ficus carica", "fruit tree", "mediterranean", "large leaves", "wall shrub", "figs"])
    r = it.r
    bark = "#9a9184"
    tips: list[tuple[float, list[P2]]] = []
    for i in range(6):
        a = 60 * i + r.uniform(-12, 12)
        reach, h = (0.42, 1.35) if i % 2 else (0.52, 0.98)
        line = [(0, 0), (reach * 0.35, h * 0.35), (reach * 0.8, h * 0.72), (reach, h)]
        it.stem(0, 0, a, line, 0.055, 0.02, bark)
        tips.append((a, line))
    it.stem(0, 0, 10, [(0, 0), (0.04, 0.7), (0, 1.6)], 0.06, 0.022, bark)
    n = 0
    for a, line in tips:
        for f, da in ((0.56, -60), (0.74, 55), (0.9, -40), (1.0, 20)):
            u, y = along(line, f)
            x, z = pol(u, a)
            size = 0.3 * r.uniform(0.88, 1.05)
            c = DEEP[n % 2] if n % 3 else "#4b8a45"
            if 0.6 < f < 1:  # these hang and show their shape to the side
                dx, dz = pol(0.012, a)
                it.up([(u * size, y + v * size) for u, v in lobed(FIG, 0.5, -90 + da * 0.6)], x + dx, z + dz, a - 90 + da * 0.3, 0.007, c)
            else:
                it.plate([(u * size, v * size) for u, v in lobed(FIG, 0.5, a + da)], y - 0.004, 0.007, c, x, z)
            n += 1
        u, y = along(line, 0.82)
        x, z = pol(u + 0.02, a)
        it.lathe(x, z, 0.07, y - 0.07, 0.09, "#6b3b5c" if n % 8 else "#7b8a45", [(0.3, 0), (0.95, 0.25), (0.9, 0.5), (0.35, 0.88), (0.2, 1), (0, 1)])
    for i in range(6):
        it.plate([(u * 0.28, v * 0.28) for u, v in lobed(FIG, 0.5, 60 * i + 25)], 1.36 + 0.045 * i, 0.007, GREEN[i % 2])
    it.circle_symbol()
    return it


def lemon_tree() -> V:
    it = V("lemon_tree_potted", "Potted lemon tree with fruit", (0.75, 0.75, 1.45), "plant", ["conservatory", "terrace", "greenhouse", "garden"],
           ["citrus", "fruit tree", "mediterranean", "terracotta", "standard tree", "patio"])
    y = it.pot(0, 0, 0.42, 0.36, TERRACOTTA)
    it.stem(0, 0, 0, [(0, y - 0.02), (0.012, 0.55), (-0.006, 0.95)], 0.04, 0.032, BARK)
    it.bush(0, 0, 0.72, 0.29, 0.62, 28, 0.17, 0.46, ("#2f6a35", "#43843e"), leaves=4, core=0.84)
    for i in range(11):
        e = -0.72 + 1.3 * i / 10
        x, z = pol(0.244 * math.sqrt(1 - e * e) + 0.034, 137.5 * i + 62)
        it.lathe(x, z, 0.075, 0.98 + 0.26 * e, 0.105, "#f0cb1f", [(0, 0), (0.3, 0.08), (0.85, 0.28), (1, 0.52), (0.75, 0.84), (0.3, 0.97), (0, 1)])
    for i in range(4):
        x, z = pol(0.246, 90 * i + 30)
        it.flower(x, z, 1.04 + 0.03 * (i % 2), 0.032, "#fbf8f0", "#f1d35a", a=90 * i + 30)
    it.circle_symbol()
    return let(it, {"pot": {TERRACOTTA}}, {"pot": "pot"})


def raspberry_canes() -> V:
    it = V("raspberry_canes_wires", "Raspberry canes between wire supports", (2.2, 0.55, 1.75), "plant", ["garden"],
           ["soft fruit", "berries", "fruit cage", "allotment", "berry bush", "kitchen garden"])
    it.ridge(2.05, 0.42, 0.05)
    for sx in (-1, 1):
        it.box(sx * 1.05, 0, 0.07, 0.07, 0, 1.7, "#8a6a48", finish="wood")
        it.box(sx * 1.05, 0, 0.05, 0.34, 1.28, 0.05, "#7b5d3f", finish="wood")
    for y in (0.75, 1.305):
        for sz in (-1, 1):
            it.rodx(0, sz * (0.15 if y > 1 else 0.04), 2.1, 0.007, y, WIRE)
    n = 0
    for i in range(7):
        x = -0.84 + 0.28 * i
        s = 1 if i % 2 else -1
        h = 1.42 + 0.12 * (i % 3)
        line = [(0, 0.03), (0.02, 0.5), (0.04, 1.0), (0.06, h), (0.09, h + 0.07), (0.14, h + 0.1), (0.2, h + 0.08)]
        it.stem(x, 0.02 * s, 90 * s, line, 0.017, 0.009, "#8b6b3f")
        for f in (0.36, 0.64, 0.98):
            y = h * f
            z = s * (0.02 + 0.041 * y)
            front = n % 3 != 1
            it.upright(x, z + (0.01 if front else -0.01), y, 90 if front else 270, 3, 0.17, 0.66, GREEN[n % 2])
            n += 1
        for k in range(3):  # a small spray of berries
            f = (0.82, 0.76, 0.5)[k]
            it.lathe(x + (0.018, -0.018, 0.014)[k], s * (0.02 + 0.041 * h * f) + 0.016, 0.05, h * f - 0.03, 0.06, "#cf2450", [(0.3, 0), (0.85, 0.3), (1, 0.7), (0.7, 1), (0, 0.95)])
    it.rect_symbol(False)
    return it


def gooseberry_bush() -> V:
    it = V("gooseberry_bush", "Gooseberry bush", (1.0, 1.0, 0.85), "plant", ["garden"],
           ["soft fruit", "berries", "green berries", "fruit bush", "allotment", "goblet bush"])
    it.patch(0.3, 0.3)
    it.rod(0, 0, 0.05, 0.0, 0.24, BARK)
    n = 0
    small = [(-105, 0.75), (-48, 0.95), (0, 1.0), (48, 0.95), (105, 0.75)]
    for i in range(9):
        a = 40 * i + it.r.uniform(-8, 8)
        hi = i % 2
        reach, top = (0.36, 0.7) if hi else (0.42, 0.5)
        line = [(0, 0.2), (reach * 0.4, top * 0.82), (reach * 0.75, top), (reach, top * 0.86)]
        it.stem(0, 0, a, line, 0.02, 0.008, "#8c7355")
        for f, ln, y in ((0.4, 0.1, top * 0.84), (0.72, 0.115, top + 0.01), (1.0, 0.1, top * 0.88)):
            x, z = pol(reach * f, a)
            pts = [(u * ln, v * ln) for u, v in lobed(small, 0.6, a + 60 * (n % 3 - 1))]
            it.plate(pts, y, 0.006, FRESH[n % 2] if n % 3 else GREEN[1], x, z)
            n += 1
        for f in ((0.56,) if i % 3 else (0.5, 0.85)):
            x, z = pol(reach * f, a)
            yy = top * (0.92 if f < 0.7 else 0.94)
            it.lathe(x, z, 0.044, yy - 0.075, 0.075, "#b7c65a", [(0.12, 0), (0.6, 0.12), (1, 0.42), (0.75, 0.72), (0.12, 0.8), (0.08, 1)])
    it.circle_symbol()
    return it


def blueberry_bush() -> V:
    it = V("blueberry_bush_pot", "Blueberry bush in a pot", (0.7, 0.7, 1.0), "plant", ["terrace", "garden", "balcony"],
           ["soft fruit", "berries", "patio fruit", "ericaceous", "container", "fruit bush"])
    glaze = "#3f5f78"
    y = it.pot(0, 0, 0.42, 0.34, glaze, foot=0.78)
    for i in range(6):
        it.stem(0, 0, 60 * i + 10, [(0.02, y - 0.02), (0.08, y + 0.2), (0.16, y + 0.42)], 0.016, 0.01, "#8a5a3c")
    it.bush(0, 0, 0.44, 0.3, 0.52, 26, 0.16, 0.44, ("#3f7a4a", "#5b9455"), leaves=4, core=0.74)
    for i in range(5):
        a = 72 * i + 40
        x, z = pol(0.24, a)
        yy = 0.62 + 0.1 * (i % 2)
        for k, (u, v) in enumerate(((-0.022, 0.0), (0.022, 0.003), (0.0, -0.034), (0.002, 0.034))):
            dx, dz = pol(u, a + 90)
            it.sphere(x + dx, z + dz, 0.046, 0.046, yy + v, 0.042, "#3d4f8f" if k % 2 else "#5468a8", top="#6d80bd")
    it.circle_symbol()
    return let(it, {"pot": {glaze}}, {"pot": "pot"})


def strawberry_row() -> V:
    it = V("strawberry_row_straw", "Strawberry row on a straw bed", (1.8, 0.6, 0.28), "plant", ["garden", "greenhouse"],
           ["soft fruit", "berries", "allotment", "mulch", "kitchen garden", "summer fruit"])
    r = it.r
    it.ridge(1.78, 0.58, 0.06, "#d8bd72", "#e6cf8a")
    for i in range(5):  # loose straws, each a zigzag of stalks
        x, z = -0.6 + 0.3 * i, 0.16 * (-1 if i % 2 else 1)
        pts = [(x + (k - 2.5) * 0.045, z + (0.035 if k % 2 else -0.035) + r.uniform(-0.01, 0.01)) for k in range(6)]
        it.plate(band(pts, 0.009), 0.04, 0.02, ("#f0dc9a", "#c4a452")[i % 2])
    for x in (-0.66, -0.22, 0.22, 0.66):
        strawberry(it, x, -0.05, 0.045, 0.34, 90, 2, leaves=4, caps=True)
    it.rect_symbol(False)
    return it


def blackcurrant_bush() -> V:
    it = V("blackcurrant_bush", "Blackcurrant bush", (1.15, 1.15, 1.1), "plant", ["garden"],
           ["soft fruit", "berries", "fruit bush", "allotment", "cassis", "kitchen garden"])
    it.patch(0.34, 0.34)
    lobes = [(-95, 0.72), (-42, 0.95), (0, 1.0), (42, 0.95), (95, 0.72)]
    n = 0
    for i in range(8):
        a = 45 * i + it.r.uniform(-8, 8)
        reach, top = (0.4, 0.78) if i % 2 else (0.24, 1.0)
        it.stem(0, 0, a, [(0.03, 0.0), (reach * 0.5, top * 0.5), (reach, top)], 0.02, 0.009, "#7a5c44")
        for f, da, up in ((0.55, 50, 0.03), (0.78, -45, 0.03), (1.0, 10, 0.0)):
            x, z = pol(reach * f, a)
            ln = 0.17
            it.plate([(u * ln, v * ln) for u, v in lobed(lobes, 0.68, a + da)], top * f + up, 0.007, GREEN[n % 2] if n % 3 else DEEP[1], x, z)
            n += 1
        for f in ((0.72, 0.95) if i % 2 else (0.85,)):
            x, z = pol(reach * f + 0.03, a + 8)
            it.stem(0, 0, a + 8, [(reach * f - 0.01, top * f), (reach * f + 0.03, top * f - 0.02)], 0.006, 0.005, STALK)
            it.lathe(x, z, 0.036, top * f - 0.16, 0.145, "#232031", [(0.45, 0), (0.7, 0.1), (0.4, 0.2), (0.85, 0.32), (0.45, 0.44), (1, 0.57), (0.5, 0.7), (0.95, 0.82), (0.2, 0.95), (0.1, 1)], top="#3b3650")
    it.circle_symbol()
    return it


# ---------------------------------------------------------------------------------------------------- vegetables


def tomato_plants() -> V:
    it = V("tomato_plants_canes", "Tomato plants tied to canes with fruit trusses", (1.35, 0.5, 1.7), "plant", ["greenhouse", "garden", "terrace"],
           ["cordon", "vine tomatoes", "bamboo cane", "salad", "allotment", "kitchen garden"])
    it.ridge(1.35, 0.36, 0.06)
    for i, x in enumerate((-0.45, 0.0, 0.45)):
        h = 1.55 + 0.05 * (i % 2)
        it.rod(x, -0.02, 0.014, 0.0, h + 0.12, CANE)
        it.stem(x, 0.0, 0, [(0.0, 0.04), (0.018, 0.5), (-0.018, 1.0), (0.012, h)], 0.02, 0.01, STALK)
        for y in (0.6, 1.12) if i % 2 else (0.95,):
            it.rod(x, -0.01, 0.036, y, 0.016, TWINE)
        for k in range(8):
            y = 0.3 + (h - 0.3) * k / 7.4
            a = (20, 160, 250, 290, 200, 335, 110, 350)[k] + 14 * i
            ln = 0.33 * (1 - 0.35 * k / 7)
            it.leaf(x, 0, a, [(0.0, y), (ln * 0.3, y + 0.05), (ln * 0.65, y + 0.03), (ln, y - 0.05)], ln * 0.85, FERN_PLAN, GREEN[k % 2] if k < 6 else FRESH[0])
        for y, a, cols in ((0.4, 78, ("#cf2b20", "#d93a26", "#cf2b20")), (0.78, 104, ("#d93a26", "#cf2b20", "#e2832e"))):
            a += 10 * i - 10
            it.stem(x, 0, a, [(0, y + 0.1), (0.07, y + 0.1), (0.1, y + 0.03), (0.1, y - 0.06)], 0.008, 0.006, STALK)
            for k, c in enumerate(cols):
                dx, dz = pol(0.1, a)
                ex, ez = pol(0.031 * (1 if k % 2 else -1), a + 90)
                it.sphere(x + dx + ex, dz + ez, 0.074, 0.074, y + 0.022 - 0.046 * k, 0.064, c, top=shade(c, 1.12))
    it.rect_symbol(False)
    return it


def runner_beans() -> V:
    it = V("runner_beans_a_frame", "Runner beans on an A-frame", (1.7, 1.0, 2.05), "plant", ["garden"],
           ["climbing beans", "bean poles", "bamboo canes", "allotment", "vegetable", "scarlet flowers"])
    for sz in (-1, 1):
        it.box(0, sz * 0.42, 1.64, 0.16, 0, 0.035, SOIL, top=SOIL_TOP)
    xs = [-0.72, -0.36, 0.0, 0.36, 0.72]
    for x in xs:
        for sz in (-1, 1):
            it.stem(x + 0.012 * sz, sz * 0.42, -90 * sz, [(0, 0), (0.47, 2.0)], 0.016, 0.014, CANE)
    it.rodx(0, 0, 1.68, 0.018, 1.8, CANE)
    n = 0
    for i, x in enumerate(xs):
        for sz in (-1, 1):
            for f in ((0.2, 0.44, 0.68) if (i + (sz > 0)) % 2 else (0.32, 0.56, 0.8)):
                zz = sz * (0.42 - 0.47 * f + 0.014)
                it.upright(x + 0.012 * sz + 0.02 * (n % 3 - 1), zz + sz * 0.007 * (n % 2), 2.0 * f, 90 * sz, 3, 0.15, 0.9, GREEN[n % 2])
                n += 1
    for i in range(10):  # pods hang from the poles on the near side
        x = xs[i // 2] + 0.012
        f = (0.4, 0.66)[i % 2] + 0.05 * (i // 2 % 2)
        side = 0.02 if i % 4 < 2 else -0.02
        it.up(band([(0, 2 * f + 0.02), (side, 2 * f - 0.09), (side * 0.7, 2 * f - 0.24)], 0.024, 0.012), x, 0.42 - 0.47 * f + 0.016, 0, 0.014, FRESH[1])
    for i in range(5):
        f = (0.84, 0.26)[i % 2]
        it.upright(xs[i] + 0.012, 0.42 - 0.47 * f + 0.02, 2 * f, 90, 5, 0.05, 0.8, "#dc3b22")
    it.rect_symbol(False)
    return it


def peas() -> V:
    it = V("peas_climbing_netting", "Peas climbing netting", (1.6, 0.4, 1.35), "plant", ["garden"],
           ["garden peas", "mangetout", "pea pods", "allotment", "vegetable", "plant support"])
    it.ridge(1.6, 0.3, 0.05)
    for x in (-0.76, 0.0, 0.76):
        it.rod(x, 0, 0.025, 0, 1.35, "#9a7a50", finish="wood")
    net = "#d9d6c4"
    for y in (1.3, 0.12):
        it.rodx(0, 0, 1.54, 0.007, y, net)
    for k in range(3):  # the net: zigzags that cross into diamonds
        for s in (0, 1):
            pts = [(-0.76 + 0.152 * i, 0.12 + 0.393 * (k + ((i + s) % 2))) for i in range(11)]
            it.up(band(pts, 0.005), 0, 0.003 if s else -0.003, 0, 0.005, net)
    n = 0
    for i in range(6):
        x = -0.65 + 0.26 * i
        h = (1.05, 1.22, 0.95)[i % 3]
        it.stem(x, 0.015, 0, [(0, 0.03), (0.03, h * 0.3), (-0.025, h * 0.6), (0.02, h)], 0.01, 0.006, FRESH[1])
        for f in (0.2, 0.45, 0.7, 0.95):
            it.upright(x, 0.022 + 0.006 * (n % 2), h * f, 90, 4, 0.11, 0.68, ("#6aa35c", "#82b771")[n % 2])
            n += 1
    for i in range(9):  # plump pods
        x = -0.65 + 0.26 * (i % 6) + (0.02 if i % 2 else -0.02)
        y = (0.36, 0.52, 0.42)[i % 3] + 0.26 * (i // 6)
        it.lathe(x, 0.034, 0.03, y, 0.12, "#97cf59", [(0, 0), (0.6, 0.12), (1, 0.3), (0.8, 0.42), (1, 0.55), (0.75, 0.68), (0.9, 0.8), (0, 1)], d=0.02)
    for i in range(3):
        it.flower(-0.65 + 0.52 * i, 0.034, 0.9, 0.035, "#fbf8f4", None, 4, a=90)
    it.rect_symbol(False)
    return it


COURGETTE = [(-125, 0.62), (-66, 0.9), (0, 1.0), (66, 0.9), (125, 0.62)]


def big_leaf(it: V, x: float, z: float, a: float, y: float, reach: float, size: float, c: str, vein: str | None, lobes: list[tuple[float, float]] = COURGETTE, notch: float = 0.62, stalk: str = "#7fa653", thick: float = 0.02) -> None:
    """A large lobed leaf held up on its own stalk, its veins drawn in a paler green."""
    it.stem(x, z, a, [(0.02, 0.03), (reach * 0.55, y * 0.72), (reach, y + 0.004)], thick, thick * 0.6, stalk)
    dx, dz = pol(reach - 0.015, a)
    it.plate([(u * size, v * size) for u, v in lobed(lobes, notch, a)], y, 0.008, c, x + dx, z + dz)
    if vein:
        pts: list[P2] = []
        for ang, ln in lobes:
            pts += [pol(size * 0.05, a + ang - 30), pol(size * ln * 0.8, a + ang)]
        it.plate(pts, y + 0.005, 0.005, vein, x + dx, z + dz)


def courgette() -> V:
    it = V("courgette_plant", "Courgette with flowers and fruit", (1.15, 1.15, 0.5), "plant", ["garden"],
           ["zucchini", "summer squash", "vegetable", "allotment", "yellow flowers", "marrow"])
    it.patch(0.42, 0.42)
    for i in range(9):
        a = 40 * i + 12 + it.r.uniform(-6, 6)
        hi = i % 3
        if 60 < a < 120:
            hi = 2
        big_leaf(it, 0, 0, a, (0.2, 0.3, 0.41)[hi], (0.33, 0.25, 0.13)[hi], 0.24, ("#3f7a3a", "#4c8a43", "#5a9a4a")[hi], "#a9c48c")
    for a, ln in ((58, 0.27), (100, 0.31), (140, 0.24), (12, 0.25)):
        dx, dz = pol(0.13 + ln / 2, a)
        it.p("shell", dx, dz, 0.062, ln, 0.02, 0.06, "#2f5e2c", side=[[0, 0.25, 0.75], [0.12, 0.05, 0.95], [0.6, 0, 1], [0.93, 0.05, 0.95], [1, 0.25, 0.75]],
             plan=[[0, 0.45], [0.12, 0.8], [0.6, 1], [0.93, 0.85], [1, 0.4]], round=0.5, rot=round((a - 90) % 360, 1), top="#4a7f3c")
        fx, fz = pol(0.13 + ln + 0.003, a)
        it.flower(fx, fz, 0.05, 0.05, "#f3b51d", None, 5, a=a)
    for a, rr, h in ((75, 0.16, 0.34), (200, 0.2, 0.36), (320, 0.18, 0.38)):
        x, z = pol(rr, a)
        it.stem(0, 0, a, [(0.02, 0.03), (rr * 0.8, h * 0.6), (rr, h)], 0.012, 0.01, "#7fa653")
        it.lathe(x, z, 0.09, h, 0.09, "#f3a91c", [(0.18, 0), (0.42, 0.3), (0.55, 0.7), (1, 1), (0.5, 0.75), (0, 0.4)])
        it.flower(x, z, h + 0.082, 0.075, "#f7bf2c", "#e08a14", 5)
    it.circle_symbol()
    return it


def squash_fruit(it: V, x: float, z: float, dia: float, h: float, c: str, ribs: int = 4, y: float = 0.02) -> None:
    """A ribbed pumpkin: flattened balls that cross, each as wide as the fruit, and a bent stalk."""
    for k in range(ribs):
        it.p("sphere", x, z, dia, dia * 0.52, y, h * (1 - 0.012 * k), c if k % 2 else shade(c, 0.93), rot=round(180 * k / ribs + 8, 1))
    it.stem(x, z, 40, [(0, y + h * 0.93), (0.006, y + h + 0.035), (0.03, y + h + 0.06)], dia * 0.1, dia * 0.07, "#7c8a4a")


def pumpkin_vine() -> V:
    it = V("pumpkin_vine_ground", "Pumpkin vine spreading along the ground", (2.4, 1.7, 0.4), "plant", ["garden"],
           ["squash", "autumn", "harvest", "trailing", "allotment", "vegetable"])
    vine = "#6f9845"
    main = [(-1.05, -0.35), (-0.75, -0.2), (-0.4, -0.3), (0.0, -0.12), (0.35, -0.22), (0.7, -0.02), (1.05, -0.12)]
    it.plate(band(main, 0.026, 0.012), 0.0, 0.022, vine)
    it.plate(band([(-0.42, -0.3), (-0.5, 0.0), (-0.4, 0.3), (-0.62, 0.62)], 0.02, 0.01), 0.001, 0.018, vine)
    it.plate(band([(0.34, -0.22), (0.3, 0.1), (0.42, 0.38), (0.3, 0.66)], 0.02, 0.01), 0.001, 0.018, vine)
    it.plate(band([(1.03, -0.12), (1.12, -0.2), (1.16, -0.1), (1.08, -0.05), (1.07, -0.12)], 0.008, 0.006), 0.002, 0.012, FRESH[1])
    spots = [(-1.02, -0.36, 200), (-0.78, -0.22, 100), (-0.6, -0.26, -80), (-0.2, -0.2, -100), (0.05, -0.12, 80), (0.2, -0.18, -70), (0.6, -0.08, -95), (0.72, -0.02, 70),
             (1.0, -0.1, 20), (-0.46, 0.1, 175), (-0.42, 0.3, 20), (-0.6, 0.6, 120), (0.32, 0.1, 10), (0.4, 0.36, 160), (0.31, 0.62, 70)]
    round5 = [(-118, 0.75), (-58, 0.94), (0, 1.0), (58, 0.94), (118, 0.75)]
    for i, (x, z, a) in enumerate(spots):
        y = (0.14, 0.2, 0.17)[i % 3]
        it.stem(x, z, a, [(0, 0.008), (0.05, y + 0.004)], 0.014, 0.01, vine)
        dx, dz = pol(0.045, a)
        size = 0.2 if i % 4 else 0.17
        it.plate([(u * size, v * size) for u, v in lobed(round5, 0.74, a)], y, 0.008, GREEN[i % 2] if i % 3 else DEEP[1], x + dx, z + dz)
    squash_fruit(it, -0.12, 0.24, 0.4, 0.3, "#e2761f", 4, 0.0)
    squash_fruit(it, 0.76, 0.3, 0.32, 0.23, "#e88427", 4, 0.0)
    squash_fruit(it, -0.86, 0.22, 0.25, 0.18, "#d99a35", 3, 0.0)
    for x, z in ((0.5, -0.32), (-0.3, -0.42), (0.98, 0.08)):
        it.lathe(x, z, 0.13, 0.0, 0.1, "#f4a81a", [(0.12, 0), (0.3, 0.4), (0.5, 0.75), (1, 1), (0.4, 0.8), (0, 0.5)], top="#f8c23a")
    it.rect_symbol(False)
    return it


def sweetcorn_block() -> V:
    it = V("sweetcorn_block_tassels", "Sweetcorn block with tassels", (1.35, 1.1, 1.95), "plant", ["garden"],
           ["maize", "corn on the cob", "corn cobs", "allotment", "vegetable", "tall crop"])
    for k in range(3):
        it.box(0, -0.36 + 0.36 * k, 1.2, 0.22, 0, 0.03, SOIL, top=SOIL_TOP)
    plan = [(0, 0.35), (0.25, 0.9), (0.45, 1), (0.75, 0.7), (1, 0.05)]
    for j in range(3):
        for i in range(3):
            x, z = -0.42 + 0.42 * i + (0.05 if j % 2 else -0.03), -0.36 + 0.36 * j
            h = 1.6 + 0.06 * ((i * 2 + j) % 3)
            it.rod(x, z, 0.026, 0.0, h, "#7ea64a")
            for k in range(3):
                q = 0.36 - 0.05 * k
                it.pair(x, z, h * (0.24 + 0.24 * k), (25, 120, 65)[k] + 33 * (i + j), q, [(0, 0), (0.2, 0.17), (0.5, 0.25), (0.8, 0.12), (1, -0.05)], 0.075, plan, GREEN[k % 2] if k else DEEP[1], 0.006)
            if j == 2 or i % 2 == 0:
                a = 90 if j == 2 else 200
                dx, dz = pol(0.045, a)
                it.p("loft", x + dx * 0.7, z + dz * 0.7, 0.05, 0.05, h * 0.42, 0.2, "#93b85a", tx=x + dx * 1.7, tz=z + dz * 1.7, tw=0.03, td=0.03, top="#a8502c")
            it.up([(-0.012, h - 0.02), (-0.11, h + 0.14), (-0.03, h + 0.09), (-0.06, h + 0.24), (-0.012, h + 0.13), (0.0, h + 0.3), (0.014, h + 0.13), (0.065, h + 0.23), (0.03, h + 0.09), (0.11, h + 0.12), (0.012, h - 0.02)],
                  x, z, 50 * (i + j), 0.012, "#d9b863")
    it.rect_symbol(False)
    return it


def lettuce_rows() -> V:
    it = V("lettuce_rows_hearted", "Rows of hearted lettuce", (1.4, 0.75, 0.24), "plant", ["garden", "greenhouse"],
           ["salad", "butterhead", "leaf vegetable", "allotment", "greens", "kitchen garden"])
    for k in range(2):
        it.box(0, -0.18 + 0.36 * k, 1.36, 0.3, 0, 0.025 + 0.002 * k, SOIL, top=SOIL_TOP)
    for k in range(2):
        for i in range(4):
            x, z = -0.5 + 0.33 * i + (0.02 if k else -0.02), -0.18 + 0.36 * k
            cols = ("#6fae3f", "#8cc653") if (i + k) % 2 == 0 else ("#7fbb49", "#a3d265")
            lettuce(it, x, z, 0.024, 0.165, cols, 4)
            it.level(x, z, 0.172, 3, 0.06, 0.95, shade(cols[1], 1.08))
    it.rect_symbol(False)
    return it


def leek_row() -> V:
    it = V("leek_row", "Leek row with blue-green leaves", (1.5, 0.45, 0.72), "plant", ["garden"],
           ["alliums", "winter vegetable", "allotment", "kitchen garden", "vegetable", "strappy leaves"])
    it.ridge(1.5, 0.3, 0.06)
    for i in range(8):
        x = -0.63 + 0.18 * i
        it.rod(x, 0, 0.042, 0.03, 0.15, "#eef0dc")
        a = 90 + it.r.uniform(-35, 35)
        it.p("loft", x, 0, 0.044, 0.044, 0.17, 0.1, "#a9c796", tw=0.062, td=0.03, rot=round(a, 1))
        c = BLUE_GREEN if i % 2 else (shade(BLUE_GREEN[0], 0.92), shade(BLUE_GREEN[1], 0.94))
        it.tuft(x, 0, 0.255, a, 5, 0.42 * it.r.uniform(0.9, 1.05), 0.2, c[0], 0.016, 0.01)
        strap = [(0, 1), (0.3, 1), (0.7, 0.85), (1, 0.12)]
        it.pair(x, 0, 0.262, a, 0.2, [(0, 0), (0.12, 0.13), (0.4, 0.26), (0.65, 0.27), (1, 0.08)], 0.04, strap, c[1], 0.008)
        it.pair(x, 0, 0.258, a + 28, 0.17, [(0, 0), (0.12, 0.09), (0.4, 0.2), (0.7, 0.18), (1, 0.02)], 0.04, strap, c[0], 0.008)
    it.rect_symbol(False)
    return it


# a curly leaf is two blades, one on the other, whose small ruffles fall between each other's
KALE_LOW = [(0, 0.1), (0.2, 0.14), (0.27, 0.6), (0.33, 0.5), (0.41, 0.9), (0.47, 0.76), (0.55, 1.0), (0.61, 0.84), (0.69, 1.0), (0.75, 0.8), (0.83, 0.88), (0.88, 0.62), (0.95, 0.6), (1, 0.2)]
KALE_TOP = [(0, 0.1), (0.24, 0.16), (0.34, 0.76), (0.4, 0.64), (0.48, 0.98), (0.54, 0.8), (0.62, 1.0), (0.68, 0.8), (0.76, 0.96), (0.82, 0.68), (0.9, 0.72), (0.95, 0.42), (1, 0.12)]


def kale_patch() -> V:
    it = V("curly_kale_patch", "Curly kale patch", (1.25, 0.95, 0.62), "plant", ["garden"],
           ["borecole", "brassica", "winter greens", "leaf vegetable", "allotment", "frilly leaves"])
    it.patch(0.56, 0.42)
    for i, (x, z) in enumerate(((-0.36, -0.18), (0.02, -0.22), (0.38, -0.16), (-0.19, 0.18), (0.2, 0.19))):
        h = 0.3 + 0.03 * (i % 2)
        it.rod(x, z, 0.03, 0.0, h * 0.9, "#a9bf8e")
        cols = ("#3c7550", "#4f8c5f") if i % 2 else ("#467f4c", "#5c9a5c")
        for k in range(5):
            a = 144 * k + 25 * i + 20
            q, y, up = ((0.27, h * 0.4, 0.15), (0.25, h * 0.55, 0.19), (0.24, h * 0.66, 0.22), (0.17, h * 0.74, 0.25), (0.14, h * 0.8, 0.28))[k]
            wide = 0.2 - 0.012 * k
            for low in (True, False):
                lift = 0.0 if low else 0.009
                line = [(0.0, y + lift), (q * 0.3, y + up * 0.62 + lift), (q * 0.62, y + up + lift), (q * 0.85, y + up * 0.9 + lift * 1.6), (q, y + up * (0.62 if low else 0.7) + lift)]
                it.leaf(x, z, a, line, wide if low else wide * 0.93, KALE_LOW if low else KALE_TOP, cols[0] if low else shade(cols[1], 1 + 0.04 * k), 0.008)
    it.rect_symbol(False)
    return it


def rhubarb() -> V:
    it = V("rhubarb_crown", "Rhubarb crown with red stems", (1.1, 1.1, 0.68), "plant", ["garden"],
           ["pie plant", "perennial vegetable", "allotment", "kitchen garden", "large leaves", "red stalks"])
    it.patch(0.34, 0.34, 0.04)
    heart = [(0, 0.28), (0.08, 0.7), (0.2, 0.95), (0.35, 1), (0.5, 0.88), (0.6, 0.86), (0.75, 0.6), (0.88, 0.4), (1, 0.08)]
    for i in range(11):
        a = 32.7 * i * 3 + it.r.uniform(-5, 5)
        h, reach = ((0.4, 0.3), (0.5, 0.2), (0.3, 0.36))[i % 3]
        x, z = pol(0.03, a)
        it.stem(x, z, a, [(0, 0.02), (reach * 0.45, h * 0.62), (reach, h)], 0.034, 0.02, "#c0283c" if i % 2 else "#cf3a48", top="#d9606a")
        dx, dz = pol(reach - 0.05, a)
        it.leaf(x + dx, z + dz, a, [(0, h - 0.015), (0.05, h + 0.012), (0.1, h + 0.045), (0.15, h + 0.035), (0.2, h + 0.05), (0.26, h + 0.02), (0.31, h - 0.05)], 0.31, heart, GREEN[i % 2] if i % 3 else FRESH[0], 0.012)
        dx, dz = pol(reach - 0.045, a)
        it.leaf(x + dx, z + dz, a, [(0, h + 0.002), (0.045, h + 0.021), (0.095, h + 0.053), (0.145, h + 0.044), (0.2, h + 0.057)], 0.014, [(0, 1), (1, 0.3)], "#d5686c", 0.008)
    for i in range(3):
        x, z = pol(0.05, 120 * i)
        it.lathe(x, z, 0.055, 0.03, 0.06, "#d2495a", [(0.6, 0), (1, 0.4), (0.5, 0.9), (0, 1)])
    it.circle_symbol()
    return it


# ------------------------------------------------------------------------------------------- kitchen garden details


def chilli_plant() -> V:
    it = V("chilli_plant_pot", "Chilli plant heavy with hanging fruit", (0.5, 0.5, 0.68), "plant", ["greenhouse", "conservatory", "kitchen", "terrace"],
           ["chili pepper", "hot pepper", "capsicum", "potted", "windowsill", "red chillies"])
    y = it.pot(0, 0, 0.24, 0.21, TERRACOTTA)
    it.stem(0, 0, 0, [(0, y - 0.01), (0.006, y + 0.1), (0, y + 0.2)], 0.018, 0.014, "#6f8a45")
    n = 0
    for i in range(8):
        a = 137.5 * i
        lv = i / 7
        line = [(0, y + 0.1 + 0.08 * lv), (0.11 - 0.03 * lv, y + 0.21 + 0.11 * lv), (0.21 - 0.09 * lv, y + 0.25 + 0.15 * lv)]
        it.stem(0, 0, a, line, 0.011, 0.007, "#6f8a45")
        for f in (0.55, 1.0):
            u, v = along(line, f)
            x, z = pol(u, a)
            it.level(x, z, v + 0.002, 3, 0.1, 0.5, ("#3a7a38", "#4f9444")[n % 2], half=NARROW)
            n += 1
        for f in (0.66, 0.84, 0.97) if i < 7 else (0.8,):
            u, v = along(line, f)
            x, z = pol(u, a)
            ln = 0.11 if n % 3 else 0.09
            it.lathe(x, z, 0.03, v - ln, ln, ("#d0201c", "#e03524", "#d0201c", "#e07a1c", "#d0201c", "#4f9a3a")[(n + round(f * 9)) % 6], [(0, 0), (0.35, 0.2), (0.75, 0.55), (1, 0.84), (0.7, 0.93), (0.25, 1)])
    it.stem(0, 0, 0, [(0, y + 0.18), (0, y + 0.44)], 0.012, 0.007, "#6f8a45")
    for k in range(3):
        it.level(0, 0, y + 0.36 + 0.035 * k, 3, 0.1 - 0.02 * k, 0.5, "#5a9f4a")
    it.circle_symbol()
    return let(it, {"pot": {TERRACOTTA}}, {"pot": "pot"})


def cucumber() -> V:
    it = V("cucumber_greenhouse_string", "Cucumber climbing a greenhouse string", (1.0, 0.5, 2.0), "plant", ["greenhouse", "conservatory"],
           ["vine", "salad", "grow bag", "climber", "glasshouse", "vegetable"])
    alu = "#c4c9cc"
    for sx in (-1, 1):
        it.box(sx * 0.48, -0.1, 0.03, 0.04, 0, 1.97, alu)
        it.box(sx * 0.48, -0.03, 0.03, 0.3, 0.0, 0.02, shade(alu, 0.9))
    it.box(0, -0.1, 0.99, 0.04, 1.97, 0.03, alu)
    it.box(0, 0, 0.99, 0.02, 1.945, 0.022, shade(alu, 0.9))
    for sx in (-1, 1):
        it.box(sx * 0.48, -0.05, 0.02, 0.12, 1.945, 0.022, shade(alu, 0.92))
    it.rb(0, 0.02, 0.88, 0.32, 0.0, 0.13, "#3d8b4a", 0.4)
    five = [(-112, 0.6), (-56, 0.86), (0, 1.0), (56, 0.86), (112, 0.6)]
    for j, x in enumerate((-0.22, 0.22)):
        it.cyl(x, 0.02, 0.2, 0.2, 0.122, 0.012, SOIL, top=SOIL_TOP)
        it.rod(x, 0.0, 0.006, 0.13, 1.83, "#e6ddc0")
        it.up(band([(0.014 * (1 if k % 2 else -1), 0.125 + 0.152 * k) for k in range(12)], 0.013, 0.008), x, 0.008, 0, 0.012, STALK)
        for k in range(8):
            y = 0.36 + 0.205 * k
            a = (30, 150, 75, 200, 340, 110, 20, 160)[(k + 3 * j) % 8]
            size = 0.155 if k < 6 else 0.11
            it.stem(x, 0, a, [(0, y - 0.05), (0.07, y + 0.004)], 0.009, 0.007, STALK)
            dx, dz = pol(0.065, a)
            it.plate([(u * size, v * size) for u, v in lobed(five, 0.72, a)], y, 0.007, GREEN[k % 2] if k < 6 else FRESH[1], x + dx, dz)
        for k, (y, a, ln) in enumerate(((0.52, 80, 0.24), (0.86, 120, 0.27), (1.2, 65, 0.22))):
            dx, dz = pol(0.075, a)
            it.stem(x, 0, a, [(0, y + ln + 0.02), (0.05, y + ln + 0.03), (0.075, y + ln - 0.01)], 0.007, 0.007, STALK)
            it.lathe(x + dx, dz, 0.046, y, ln, "#2f6b30", [(0.2, 0), (0.75, 0.05), (1, 0.25), (0.95, 0.75), (0.7, 0.93), (0.25, 1), (0, 1)], top="#4c8a3f")
            if k == j == 0:
                it.flower(x + dx, dz + 0.02, y - 0.006, 0.026, "#f2c12c", None, 5, a=90)
    it.rect_symbol(False)
    return it


THISTLE_PLAN = [(0, 0.12), (0.12, 0.2), (0.2, 0.7), (0.27, 0.26), (0.36, 0.95), (0.44, 0.32), (0.53, 1.0), (0.61, 0.3), (0.7, 0.85), (0.78, 0.26), (0.87, 0.55), (1, 0.05)]


def artichoke_bud(it: V, x: float, z: float, y: float, d: float, c: str, flower: bool = False) -> None:
    it.lathe(x, z, d, y, d * 1.0, c, [(0.25, 0), (0.95, 0.2), (0.8, 0.27), (1, 0.45), (0.82, 0.5), (0.88, 0.68), (0.62, 0.72), (0.62, 0.88), (0.3, 0.92), (0, 1)])
    for k, (f, q) in enumerate(((0.24, 0.66), (0.48, 0.68), (0.7, 0.55))):
        it.plate(cluster(it.r, 8, d * q, 0.62, half=[(0.72, 1.0)], turn=22 * k, core=0.5)[:24], y + d * f, d * 0.05, shade(c, 1.08 + 0.05 * k), x, z)
    if flower:
        it.lathe(x, z, d * 0.95, y + d * 0.8, d * 0.42, "#8a55c4", [(0.35, 0), (0.7, 0.35), (1, 1), (0.8, 0.9), (0, 0.8)], top="#a678dc")


def artichoke() -> V:
    it = V("artichoke_plant", "Artichoke with large buds", (1.25, 1.25, 1.2), "plant", ["garden", "terrace"],
           ["globe artichoke", "cardoon", "thistle", "perennial vegetable", "silver leaves", "architectural plant"])
    it.patch(0.3, 0.3)
    cols = ("#7f9a80", "#97ae93")
    for i in range(17):
        a = 137.5 * i
        lv = i % 3
        q, h = ((0.6, 0.34), (0.5, 0.5), (0.36, 0.62))[lv]
        it.leaf(0, 0, a, [(0.01, 0.02), (q * 0.25, h * 0.68), (q * 0.55, h), (q * 0.8, h * 0.9), (q, h * 0.62)], 0.25 - 0.02 * lv, THISTLE_PLAN, cols[i % 2], 0.009)
    stem = "#8fa583"
    for i, (a, r, h, d) in enumerate(((60, 0.06, 0.98, 0.15), (175, 0.2, 0.8, 0.125), (300, 0.22, 0.74, 0.12), (35, 0.28, 0.66, 0.115))):
        it.stem(0, 0, a, [(0, 0.02), (r * 0.35, h * 0.55), (r, h + 0.01)], 0.032, 0.022, stem)
        x, z = pol(r, a)
        artichoke_bud(it, x, z, h, d, ("#6f8f5f", "#7a8f63", "#6f8f5f", "#7f8f6a")[i], flower=i == 1)
    for a, y in ((60, 0.6), (175, 0.43), (300, 0.4)):
        it.leaf(0, 0, a, [(0.03, y), (0.12, y + 0.09), (0.24, y + 0.06)], 0.09, THISTLE_PLAN, cols[1])
    it.circle_symbol()
    return it


def aubergine() -> V:
    it = V("aubergine_plant", "Aubergine plant with hanging fruit", (0.65, 0.65, 0.95), "plant", ["greenhouse", "garden", "terrace"],
           ["eggplant", "brinjal", "vegetable", "potted", "purple fruit", "kitchen garden"])
    pot = "#4a5259"
    y = it.pot(0, 0, 0.32, 0.27, pot, foot=0.8)
    it.rod(0.02, -0.03, 0.012, y - 0.02, 0.7, CANE)
    it.stem(0, 0, 0, [(0, y - 0.01), (0.012, y + 0.3), (0, y + 0.6)], 0.022, 0.014, "#6a5a6a")
    broad = [(0, 0.12), (0.18, 0.2), (0.3, 0.8), (0.42, 0.86), (0.52, 1), (0.66, 0.78), (0.78, 0.72), (0.9, 0.4), (1, 0.08)]
    for i in range(13):
        f = i / 12
        yy = y + 0.2 + 0.42 * f
        q = 0.31 - 0.14 * f
        it.leaf(0, 0, 137.5 * i + 20, [(0, yy), (q * 0.3, yy + 0.06), (q * 0.62, yy + 0.05), (q, yy - 0.045)], q * 0.6, broad, ("#5f8f5a", "#74a268", "#557f50")[i % 3], 0.008)
    for a, r, ty, ln in ((75, 0.17, 0.4, 0.17), (130, 0.2, 0.5, 0.15), (15, 0.19, 0.53, 0.14), (250, 0.18, 0.44, 0.16), (320, 0.17, 0.6, 0.12)):
        x, z = pol(r, a)
        top = y + ty - 0.02
        it.stem(0, 0, a, [(0, top + 0.03), (r * 0.7, top + 0.05), (r, top + 0.03), (r, top - 0.01)], 0.011, 0.011, "#6f8f4c")
        it.lathe(x, z, 0.082, top - ln, ln, "#3b1c48", [(0.25, 0), (0.8, 0.1), (1, 0.32), (0.75, 0.65), (0.5, 0.88), (0, 1)], top="#5a2d6b")
        it.p("lathe", x, z, 0.066, 0.066, top - 0.035, 0.04, "#6f9a4a", profile=[[1, 0], [0.6, 0.65], [0.2, 1], [0, 1]])
        it.plate(cluster(it.r, 5, 0.043, 0.55, turn=20), top - 0.034, 0.005, "#7fa656", x, z)
    for a, yy in ((95, 0.63), (200, 0.6), (350, 0.5)):
        x, z = pol(0.15, a)
        it.stem(0, 0, a, [(0, y + yy - 0.04), (0.15, y + yy)], 0.007, 0.006, "#6f8f4c")
        it.flower(x, z, y + yy, 0.036, "#a87cd0", "#f0c531", 5, a=a)
    it.circle_symbol()
    return let(it, {"pot": {pot}}, {"pot": "pot"})


def asparagus() -> V:
    it = V("asparagus_spears_ridge", "Asparagus spears in a ridge", (1.4, 0.55, 0.36), "plant", ["garden"],
           ["perennial vegetable", "spring vegetable", "allotment", "kitchen garden", "shoots", "crowns"])
    it.ridge(1.4, 0.5, 0.12)
    r = it.r
    for i in range(18):
        x = -0.6 + 1.2 * (i + 0.5) / 18 + r.uniform(-0.02, 0.02)
        z = (0.06, -0.05, 0.0)[i % 3] + r.uniform(-0.02, 0.02)
        h = (0.24, 0.15, 0.2, 0.1)[i % 4] * r.uniform(0.92, 1.08)
        d = 0.026
        it.lathe(x, z, d, 0.08, h + 0.03, "#79a04a" if i % 2 else "#86ab55",
                 [(0.8, 0), (0.82, 0.3), (1, 0.32), (0.78, 0.36), (0.78, 0.52), (0.98, 0.55), (0.74, 0.6), (0.74, 0.7), (1, 0.74), (0.7, 0.8), (0.7, 0.84)])
        it.lathe(x, z, d * 1.12, 0.08 + (h + 0.03) * 0.82, 0.05, "#7a5a86" if i % 3 else "#6d7f4f", [(0.6, 0), (1, 0.22), (0.72, 0.36), (0.86, 0.5), (0.5, 0.7), (0, 1)])
    for i in range(4):  # clods
        it.p("sphere", -0.5 + 0.33 * i, 0.17 * (1 if i % 2 else -1), 0.07, 0.05, 0.03, 0.045, SOIL, rot=35 * i)
    it.rect_symbol(False)
    return it


def carrot_row() -> V:
    it = V("carrot_row_shoulders", "Carrot tops in a row with exposed shoulders", (1.2, 0.5, 0.36), "plant", ["garden"],
           ["root vegetable", "carrots", "allotment", "feathery leaves", "kitchen garden", "seedlings"])
    it.ridge(1.2, 0.28, 0.07)
    for i in range(9):
        x = -0.51 + 0.1275 * i
        z = 0.03 + 0.012 * (1 if i % 2 else -1)
        it.lathe(x, z, 0.055, 0.045, 0.062, "#ea7a26" if i % 2 else "#f08a34", [(0.9, 0), (1, 0.45), (0.85, 0.8), (0.4, 0.95), (0, 1)], top="#c9782c")
        for k in range(3):
            h = 0.24 * it.r.uniform(0.85, 1.1)
            it.pair(x, z - 0.004, 0.1, 60 * k + 25 * i, 0.13, [(0, 0), (0.18, h * 0.62), (0.55, h), (1, h * 0.72)], 0.085, FERN_PAIR, (GREEN[1], FRESH[0], FRESH[1])[k], 0.005)
        it.tuft(x, z, 0.095, 0, 4, 0.2, 0.06, STALK, 0.006, 0.006)
    it.rect_symbol(False)
    return it


def spearmint() -> V:
    it = V("spearmint_sunken_pot", "Spearmint in a sunken pot", (0.62, 0.62, 0.48), "plant", ["garden", "terrace", "greenhouse"],
           ["herb", "herbs", "mojito", "mentha", "kitchen garden", "aromatic"])
    it.patch(0.31, 0.31, 0.05)
    it.lathe(0, 0, 0.32, 0.0, 0.1, TERRACOTTA, [(0.9, 0), (0.92, 0.45), (1, 0.45), (1, 1), (0.88, 1), (0.86, 0.75), (0, 0.75)])
    it.rod(0, 0, 0.275, 0.07, 0.012, SOIL, top=SOIL_TOP)
    cols = ("#3f9150", "#5fae66")
    for i in range(9):
        a = 137.5 * i
        r = 0.025 + 0.012 * i
        x, z = pol(r, a)
        h = 0.34 - 0.012 * i
        lean = 0.03 + 0.006 * i
        it.stem(x, z, a, [(0, 0.08), (lean * 0.4, 0.08 + h * 0.5), (lean, 0.08 + h)], 0.008, 0.006, "#7a8a4a")
        for k, f in enumerate((0.34, 0.58, 0.8, 1.0)):
            dx, dz = pol(lean * f, a)
            it.plate(cluster(it.r, 4, 0.072 * (1.1 - 0.42 * f), 0.62, half=NARROW, turn=45 * k + a), 0.08 + h * f, 0.005, cols[k % 2], x + dx, z + dz)
    for i in range(3):
        a = 137.5 * i
        x, z = pol(0.025 + 0.012 * i + 0.03 + 0.006 * i, a)
        h = 0.42 - 0.012 * i
        it.lathe(x, z, 0.02, h, 0.06, "#c3a5d6", [(0.8, 0), (1, 0.25), (0.6, 0.4), (0.85, 0.6), (0.4, 0.75), (0, 1)])
    it.circle_symbol()
    return let(it, {"pot": {TERRACOTTA}}, {"pot": "pot"})


def chives() -> V:
    it = V("chives_purple_heads", "Chives with purple flower heads", (0.36, 0.36, 0.4), "plant", ["garden", "terrace", "greenhouse", "kitchen"],
           ["herb", "herbs", "alliums", "onion grass", "kitchen garden", "edible flowers"])
    it.patch(0.15, 0.15, 0.025)
    r = it.r
    for i in range(11):
        x, z = pol(0.05 * math.sqrt(i / 11), 137.5 * i)
        it.tuft(x, z, 0.015, 16.4 * i, 9, 0.27 * r.uniform(0.85, 1.05), 0.2, ("#3f8248", "#569a56", "#2f6f40")[i % 3], 0.004, 0.005, flop=0.03)
    for i in range(12):
        a = 137.5 * i + 40
        r0 = 0.02 + 0.006 * (i % 4)
        out = 0.03 + 0.1 * math.sqrt(i / 11)
        h = 0.36 - 0.09 * (i / 11) + 0.015 * (i % 2)
        it.stem(0, 0, a, [(r0, 0.015), (r0 + out * 0.4, h * 0.55), (r0 + out, h)], 0.005, 0.004, "#5f9550")
        x, z = pol(r0 + out, a)
        c = ("#a368c8", "#b583d6", "#9558bd")[i % 3]
        it.lathe(x, z, 0.036, h - 0.012, 0.032, c, [(0.3, 0), (0.95, 0.3), (0.8, 0.42), (1, 0.6), (0.6, 0.8), (0.65, 0.95), (0, 1)], top=shade(c, 1.2))
        it.plate(cluster(r, 8, 0.025, 0.4, half=[(0.75, 1)], core=0.6)[:24], h + 0.002, 0.004, shade(c, 1.18), x, z)
    it.circle_symbol()
    return it


def sage_bush() -> V:
    it = V("sage_bush", "Sage bush with textured leaves", (0.65, 0.65, 0.5), "plant", ["garden", "terrace"],
           ["herb", "herbs", "salvia", "evergreen", "grey leaves", "kitchen garden"])
    it.patch(0.2, 0.2, 0.025)
    plan = [(0, 0.2), (0.12, 0.7), (0.2, 0.62), (0.34, 1), (0.42, 0.88), (0.56, 1), (0.64, 0.82), (0.78, 0.78), (0.88, 0.5), (1, 0.12)]
    for i in range(5):
        it.stem(0, 0, 72 * i + 15, [(0, 0.01), (0.05, 0.1), (0.09, 0.18)], 0.018, 0.012, "#7d6a55")
    cols = ("#8fa88c", "#a9bda2", "#7d9a80")
    it.bush(0, 0, 0.03, 0.17, 0.36, 26, 0.105, 0.42, (cols[0], cols[2]), leaves=4, core=0.8, core_c="#6d8770", low=-0.6)
    for i in range(14):
        e = 0.05 + 0.88 * (i + 0.5) / 14
        a = 137.5 * i
        x, z = pol(0.125 * math.sqrt(1 - e * e), a)
        y = 0.21 + 0.138 * e
        q = 0.16 * math.cos(math.radians(60 * e))
        rise = 0.05 + 0.07 * e
        w = 0.006
        it.leaf(x, z, a, [(0, y), (q * 0.17, y + rise * 0.4 + w), (q * 0.33, y + rise * 0.65), (q * 0.5, y + rise * 0.9 + w), (q * 0.67, y + rise * 0.92), (q * 0.83, y + rise + w), (q, y + rise * 0.8)],
                0.06, plan, cols[1] if i % 3 else "#b6c8af", 0.007)
    for i in range(6):
        a = 60 * i + 40
        x, z = pol(0.07 + 0.02 * (i % 2), a)
        h = 0.47 - 0.03 * (i % 3)
        it.rod(x, z, 0.007, 0.25, h - 0.3, "#7a8f6a")
        it.lathe(x, z, 0.036, h - 0.07, 0.1, "#7d68b8", [(0.5, 0), (1, 0.12), (0.4, 0.28), (0.9, 0.4), (0.35, 0.55), (0.7, 0.68), (0.25, 0.82), (0, 1)], top="#9a88d0")
    it.circle_symbol()
    return it


def dill_umbel(it: V, x: float, z: float, y: float, r: float) -> None:
    """An umbrella of rays, each ending in a small yellow head."""
    h = r * 0.62
    for k in range(3):
        pts: list[P2] = [(-0.003, y - 0.006)]
        for f in (-1, -0.45, 0.45, 1):
            pts += [(f * r - 0.003, y + h * (1.0 if abs(f) < 0.9 else 0.8)), (f * r + 0.003, y + h * (1.0 if abs(f) < 0.9 else 0.8)), (0.004 * f, y + 0.014)]
        pts[-1] = (0.003, y - 0.006)
        it.up(pts, x, z, 60 * k, 0.005, "#8fae4a")
    it.plate(cluster(it.r, 8, r * 1.12, 0.42, half=[(0.78, 1.0)], core=0.45, turn=0)[:24], y + h * 0.8, 0.008, "#e3cb2f", x, z)
    it.plate(cluster(it.r, 6, r * 0.62, 0.6, half=[(0.75, 1.0)], core=0.4, turn=30), y + h, 0.009, "#f0dc4a", x, z)


def dill() -> V:
    it = V("dill_umbrella_heads", "Dill with umbrella-shaped flower heads", (0.55, 0.55, 1.0), "plant", ["garden", "greenhouse", "terrace"],
           ["herb", "herbs", "dill weed", "umbellifer", "feathery leaves", "yellow flowers"])
    it.patch(0.2, 0.2, 0.025)
    thread = [(0, 0.08), (0.2, 0.12), (0.28, 0.8), (0.34, 0.14), (0.44, 1), (0.5, 0.14), (0.6, 0.95), (0.66, 0.12), (0.76, 0.7), (0.82, 0.1), (1, 0.06)]
    n = 0
    for a, r, h, u in ((90, 0.05, 0.86, 0.13), (215, 0.14, 0.72, 0.11), (330, 0.15, 0.66, 0.105), (30, 0.1, 0.78, 0.1), (150, 0.16, 0.56, 0.09)):
        it.stem(0, 0, a, [(0.01, 0.01), (r * 0.5, h * 0.5), (r, h)], 0.013, 0.007, "#6f9f55")
        x, z = pol(r, a)
        dill_umbel(it, x, z, h, u)
        for f in (0.22, 0.4, 0.58, 0.74):
            px, pz = pol(r * f, a)
            y = h * f
            q = 0.2 - 0.09 * f
            it.leaf(px, pz, a + 137 * n, [(0, y), (q * 0.35, y + 0.07), (q * 0.7, y + 0.085), (q, y + 0.05)], q * 0.8, thread, ("#5d9a55", "#79b069")[n % 2], 0.004)
            n += 1
    it.circle_symbol()
    return it


def crop_items() -> list[Item]:
    return [f() for f in (
        espalier_apple, fan_plum, dwarf_pear, fig_tree, lemon_tree, raspberry_canes, gooseberry_bush, blueberry_bush, strawberry_row, blackcurrant_bush,
        tomato_plants, runner_beans, peas, courgette, pumpkin_vine, sweetcorn_block, lettuce_rows, leek_row, kale_patch, rhubarb,
        chilli_plant, cucumber, artichoke, aubergine, asparagus, carrot_row, spearmint, chives, sage_bush, dill)]


BED_ROOMS = ["garden", "greenhouse", "terrace"]
WOOD = "#a5794c"
WOOD2 = "#96693f"
BRICK = "#a5533c"
BRICK2 = "#b8644a"
STONE = ("#a79d8c", "#8f8778", "#b5ac9b")
CORTEN = "#9a5530"
WOODS = {"wood": {WOOD, WOOD2, shade(WOOD, 0.85)}}


class B(V):
    """A bed: walls as closed rings, soil a little below the rim."""

    def wall(self, pts: list[P2], t: float, y: float, h: float, c: str, **k) -> None:
        """A wall `t` thick along the inside of a closed outline of at most 11 corners."""
        inner = inset(pts, t)
        self.plate([*pts, pts[0], inner[0], *inner[:0:-1], inner[0]], y, h, c, **k)

    def boards(self, pts: list[P2], t: float, h: float, n: int, cap: float = 0.0, cols: tuple[str, str] = (WOOD, WOOD2), **k) -> None:
        """Boards laid on edge, one on the other; every second one a little further in, so that the joints show."""
        k = k or {"finish": "wood"}
        for i in range(n):
            q = pts if i % 2 == 0 else inset(pts, 0.005)
            self.wall(q, t - (0.005 if i % 2 else 0), h * i / n, h / n, cols[i % 2], **k)
        if cap:
            self.wall(inset(pts, -0.015), cap, h, 0.028, cols[0], **k)

    def soil(self, pts: list[P2], y: float, t: float = 0.02, low: float = 0.01) -> None:
        self.plate(inset(pts, t), low, y - low, SOIL, top=SOIL_TOP)

    def furrow(self, x: float, z: float, w: float, y: float, a: float = 0.0, d: float = 0.09) -> None:
        """A raked ridge in the soil, `w` long, turned by `a`."""
        k = {"rot": a} if a else {}
        self.p("loft", x, z, w, d, y - 0.003, 0.018, SOIL, tx=x, tz=z, tw=w - 0.06, td=d * 0.35, top="#664d37", **k)

    def clods(self, spots: list[P2], y: float) -> None:
        for i, (x, z) in enumerate(spots):
            self.p("sphere", x, z, 0.06 + 0.02 * (i % 2), 0.045, y - 0.012, 0.03, SOIL, rot=40 * i + 5, top="#664d37")


def bed(it: B, tags_done: bool = True, roles: dict[str, set[str]] | None = None, names: dict[str, str] | None = None) -> B:
    return let(it, roles or WOODS, names or {"wood": "wood"}) if tags_done else it


def outline_symbol(it: V, pts: list[P2]) -> None:
    """The plan shows the bed's real outline."""
    it._refit()
    n = len(pts)
    it.symbol = [{"shape": "line", "x1": round(pts[i][0] / it.W, 4), "z1": round(pts[i][1] / it.D, 4), "x2": round(pts[(i + 1) % n][0] / it.W, 4), "z2": round(pts[(i + 1) % n][1] / it.D, 4)} for i in range(n)]


def cabbage(it: V, x: float, z: float, y: float, r: float) -> None:
    lettuce(it, x, z, y, r, ("#4f8a68", "#83b58a"), 2)


# ------------------------------------------------------------------------------------------------- new bed shapes


def bed_corner_l() -> V:
    it = B("raised_bed_corner_l", "L-shaped corner raised bed", (1.8, 1.8, 0.43), "outdoor", BED_ROOMS,
           ["vegetable bed", "corner planter", "sleepers", "grow bed", "timber", "patio"])
    o = [(-0.9, -0.9), (0.9, -0.9), (0.9, -0.3), (-0.3, -0.3), (-0.3, 0.9), (-0.9, 0.9)]
    it.boards(o, 0.045, 0.4, 3, cap=0.09)
    it.soil(o, 0.385)
    for x, z in ((0.83, -0.83), (0.83, -0.37), (-0.37, -0.37), (-0.37, 0.83), (-0.83, 0.83), (-0.83, -0.83)):
        it.box(x, z, 0.05, 0.05, 0, 0.398, WOOD2, finish="wood")
    for z in (-0.73, -0.6, -0.47):
        it.furrow(0.26, z, 0.95, 0.385)
    for x in (-0.73, -0.6, -0.47):
        it.furrow(x, 0.26, 0.95, 0.385, 90)
    it.clods([(-0.66, -0.6), (-0.5, -0.7), (-0.75, -0.45)], 0.385)
    outline_symbol(it, o)
    return bed(it)


def bed_u() -> V:
    it = B("raised_bed_u_walk_in", "U-shaped walk-in vegetable bed", (2.4, 1.9, 0.6), "outdoor", BED_ROOMS,
           ["raised bed", "walk in", "keyhole", "allotment", "potager", "timber"])
    o = [(-1.2, -0.95), (1.2, -0.95), (1.2, 0.95), (0.55, 0.95), (0.55, -0.3), (-0.55, -0.3), (-0.55, 0.95), (-1.2, 0.95)]
    it.boards(o, 0.045, 0.4, 3, cap=0.09)
    y = 0.375
    it.soil(o, y)
    for i in range(4):
        lettuce(it, -1.0 + 0.27 * (i % 2), 0.72 - 0.34 * (i // 2), y, 0.12, ("#6fae3f", "#8cc653") if i % 3 else ("#8a3f4d", "#a8525f"))
    for i in range(3):
        cabbage(it, -0.62 + 0.62 * i, -0.62, y, 0.18)
    for i in range(5):
        carrots(it, 0.76, 0.74 - 0.2 * i, y, 0.2)
    for i in range(4):
        onion(it, 1.0, 0.7 - 0.24 * i, y, 0.22)
    outline_symbol(it, o)
    return bed(it)


def bed_keyhole() -> V:
    it = B("raised_bed_keyhole_compost", "Keyhole bed with a central compost basket", (2.0, 2.0, 0.95), "outdoor", ["garden"],
           ["raised bed", "permaculture", "stone bed", "round bed", "drought garden", "composting"])
    r = 1.0
    n = 15
    for k in range(2):
        for i in range(n):  # stone blocks round the outside, leaving the notch at the front
            a = 90 + 21 + (318 - 0) * (i + 0.5) / n + (0 if k else 4) * (1 if i < n - 1 else 0)
            x, z = pol(r - 0.07 - 0.012 * k, a)
            it.box(x, z, 0.4 if k else 0.41, 0.13, 0.2 * k, 0.197, STONE[(i + k) % 3], rot=round((a - 90) % 360, 1))
    for sx in (-1, 1):  # the path's sides
        for k in range(2):
            x0, z0 = pol(0.3, 90 - sx * 35)
            x1, z1 = pol(0.93, 90 - sx * 18.5)
            it.p("box", (x0 + x1) / 2, (z0 + z1) / 2, 0.64, 0.12, 0.2 * k, 0.197 - 0.004, STONE[k + (sx > 0)], rot=round(math.degrees(math.atan2(z1 - z0, x1 - x0)), 1))
    arc = [pol(0.9, 90 + 20 + 320 * i / 18) for i in range(19)]
    it.plate([*arc, pol(0.24, 90 - 40), pol(0.24, 90 + 40)], 0.01, 0.35, SOIL, top=SOIL_TOP)
    # the basket: a wire drum of compost that rises out of the bed
    it.lathe(0, 0, 0.5, 0.0, 0.8, "#4b3a22", [(0.9, 0), (0.95, 0.85), (0.6, 0.97), (0, 1)], top="#6d5a30")
    for i in range(8):
        x, z = pol(0.255, 45 * i + 22)
        it.rod(x, z, 0.016, 0, 0.93, "#7c6a50")
    for y in (0.45, 0.68, 0.91):
        o = ngon(8, 0.268, 22)
        it.wall(o, 0.014, y, 0.016, "#7c6a50")
    it.level(0.06, 0.08, 0.785, 4, 0.1, 0.6, "#a3b045")
    for i, a in enumerate((172, 228, 312, 8)):
        x, z = pol(0.58, a)
        lettuce(it, x, z, 0.36, 0.17, ("#6fae3f", "#8cc653") if i % 2 else ("#8a3f4d", "#a8525f"))
    it.circle_symbol()
    return it


def bed_terraces() -> V:
    it = B("raised_bed_stepped_terraces", "Stepped hillside bed with three terraces", (1.8, 1.8, 0.9), "outdoor", ["garden"],
           ["raised bed", "tiered bed", "slope", "sleepers", "retaining", "tiered planter"])
    for k in range(3):
        h = 0.28 * (k + 1)
        z1 = 0.9 - 0.6 * k
        z0 = z1 - 0.6 if k < 2 else -0.9
        o = rect(1.8, z1 - z0, 0, (z0 + z1) / 2)
        lift = 0.28 * k
        for j in range(2 if k else 2):
            q = o if j == 0 else inset(o, 0.005)
            it.wall(q, 0.055 - 0.005 * j, lift + 0.14 * j, 0.14, (WOOD, WOOD2)[j], finish="wood")
        if k:  # the ground under the step
            it.box(0, (z0 + z1) / 2 - 0.002, 1.79, z1 - z0 - 0.006, 0, lift, shade(WOOD, 0.85) if k == 1 else WOOD2, finish="wood")
            it.box(0, (z0 + z1) / 2 - 0.001, 1.796, z1 - z0 - 0.003, lift - 0.146, 0.012, "#6b4c30")
        it.soil(o, h - 0.03, 0.03, lift + 0.005)
        for j in range(2):
            it.furrow(0, (z0 + z1) / 2 - 0.1 + 0.2 * j, 1.6, h - 0.03)
    for sx in (-1, 1):
        for k in range(3):
            it.box(sx * 0.8, 0.9 - 0.6 * k - 0.012, 0.07, 0.035, 0, 0.28 * (k + 1) + 0.025, "#7b5535", finish="wood")
    it.rect_symbol(False)
    it.symbol += [{"shape": "line", "x1": -0.5, "z1": v, "x2": 0.5, "z2": v} for v in (-0.1667, 0.1667)]
    return bed(it)


def bed_tree_ring() -> V:
    it = B("raised_bed_circular_tree", "Circular raised bed with a central tree opening", (1.9, 1.9, 0.42), "outdoor", ["garden", "terrace"],
           ["round bed", "tree surround", "tree ring", "round planter", "stone", "courtyard"])
    n = 14
    for k in range(2):
        for i in range(n):
            a = 360 * (i + 0.5 * k) / n
            x, z = pol(0.87, a)
            it.box(x, z, 0.405, 0.13, 0.18 * k, 0.178, STONE[(i + 2 * k) % 3], rot=round((a - 90) % 360, 1))
    for i in range(12):  # the coping
        a = 30 * i + 9
        x, z = pol(0.865, a)
        it.p("poly", x, z, 0.495, 0.19, 0.36, 0.045, "#c3bbab", pts=[[-0.41, -0.5], [0.41, -0.5], [0.5, 0.5], [-0.5, 0.5]], rot=round((a - 90) % 360, 1))
    it.wall(ngon(10, 0.33), 0.05, 0.0, 0.4, STONE[1])
    it.wall(ngon(10, 0.345), 0.08, 0.4, 0.03, "#c3bbab")
    for s in (0, 1):  # the soil, in two halves round the opening
        outer = [pol(0.83, 180 * s + 18 * i) for i in range(11)]
        inner = [pol(0.3, 180 * s + 180 - 18 * i) for i in range(11)]
        it.plate(outer + inner, 0.01, 0.35 + 0.0005 * s, SOIL, top=SOIL_TOP)
    it.circle_symbol(0.5)
    it.symbol.append({"shape": "circle", "x": 0, "z": 0, "r": 0.17})
    return it


def bed_triangle() -> V:
    it = B("raised_bed_triangular_corner", "Triangular bed for an awkward corner", (1.3, 1.3, 0.43), "outdoor", BED_ROOMS,
           ["raised bed", "corner planter", "small garden", "timber", "triangle", "patio"])
    o = [(-0.65, -0.65), (0.65, -0.65), (-0.65, 0.65)]
    clip = [(-0.65, -0.65), (0.62, -0.65), (0.65, -0.62), (0.65, -0.55), (-0.55, 0.65), (-0.62, 0.65), (-0.65, 0.62)]
    it.boards(clip, 0.045, 0.39, 3, cap=0.09)
    it.soil(clip, 0.365)
    for i, w in enumerate((0.78, 0.58, 0.38, 0.18)):
        q = -0.46 + 0.16 * i
        it.furrow(-0.52 + w / 2 + 0.02, q, w, 0.365)
    for x, z in ((-0.58, -0.58), (0.5, -0.585), (-0.585, 0.5)):
        it.box(x, z, 0.05, 0.05, 0, 0.388, WOOD2, finish="wood")
    outline_symbol(it, o)
    return bed(it)


def bed_semicircle() -> V:
    it = B("raised_bed_semicircular_wall", "Semi-circular bed against a wall", (1.9, 0.97, 0.45), "outdoor", ["garden", "terrace"],
           ["raised bed", "brick bed", "half round", "wall bed", "curved planter", "courtyard"])
    zc = -0.48
    n = 13
    for k in range(3):
        for i in range(n):
            a = 180 * (i + 0.5) / n
            x, z = pol(0.87, a)
            it.p("box", x, zc + z, 0.2, 0.1 - 0.004 * (k % 2), 0.128 * k, 0.124, (BRICK, BRICK2, "#93472f")[(i * 2 + k) % 3], rot=round((a - 90) % 360, 1))
    outer = [(0.935 * math.cos(math.radians(18 * i)), zc + 0.935 * math.sin(math.radians(18 * i))) for i in range(11)]
    inner = [(0.79 * math.cos(math.radians(180 - 18 * i)), zc + 0.79 * math.sin(math.radians(180 - 18 * i))) for i in range(11)]
    it.plate(outer + inner, 0.384, 0.045, "#c8bca6")
    for k in range(2):
        it.box(0, zc + 0.045, 1.66, 0.09, 0.192 * k, 0.189 if k == 0 else 0.2, (BRICK, BRICK2)[k])
    half = [(0.83 * math.cos(math.radians(12 * i)), zc + 0.03 + 0.8 * math.sin(math.radians(12 * i))) for i in range(16)]
    it.plate(half, 0.01, 0.355, SOIL, top=SOIL_TOP)
    for i, w in enumerate((1.3, 1.2, 0.95)):
        it.furrow(0, zc + 0.22 + 0.18 * i, w, 0.365)
    it._refit()
    it.symbol = [{"shape": "line", "x1": round(outer[i][0] / it.W, 4), "z1": round(outer[i][1] / it.D, 4), "x2": round(outer[(i + 1) % 11][0] / it.W, 4), "z2": round(outer[(i + 1) % 11][1] / it.D, 4)} for i in range(11)]
    return it


def bed_star() -> V:
    it = B("herb_bed_star_sections", "Star-shaped herb bed with divided sections", (1.7, 1.7, 0.45), "outdoor", ["garden", "terrace"],
           ["raised bed", "herb garden", "herb wheel", "kitchen garden", "potager", "culinary herbs"])
    pts = []
    for i in range(6):
        pts += [pol(0.84, 60 * i + 30), pol(0.46, 60 * i + 60)]
    # twelve sides are one corner too many for one ring: two halves
    inn = inset(pts, 0.035)
    for k in range(2):
        for s in (0, 1):
            idx = [(6 * s + i) % 12 for i in range(7)]
            it.plate([pts[i] for i in idx] + [inn[i] for i in idx[::-1]], 0.12 * k, 0.12 - 0.003 * (1 - k), (WOOD, WOOD2)[k], finish="wood")
    it.plate(inset(pts, 0.02), 0.01, 0.205, SOIL, top=SOIL_TOP)
    hub = ngon(6, 0.3, 0)
    it.wall(hub, 0.03, 0.1, 0.15, WOOD, finish="wood")
    for i in range(6):  # the dividers from the hub to the inner corners
        x, z = pol(0.355, 60 * i)
        it.box(x, z, 0.17, 0.028, 0.1, 0.144, WOOD2, rot=60 * i, finish="wood") if i % 6 else it.box(x, z, 0.17, 0.028, 0.1, 0.144, WOOD2, finish="wood")
    y = 0.215
    herbs = [("#3f9150", "#5fae66"), ("#7c9a7d", "#9db497"), ("#4d7f3d", "#69a052"), ("#6d3f63", "#85527a"), ("#5c9a3c", "#83bd58"), ("#a5b45a", "#c3cf7a")]
    for i in range(6):
        x, z = pol(0.5, 60 * i + 30)
        if i == 2:  # chives
            for k in range(3):
                it.tuft(x, z, y, 60 * k, 9, 0.24, 0.2, ("#3f8248", "#569a56", "#3f8248")[k], 0.005, 0.006)
            for k in range(3):
                hx, hz = pol(0.05, 120 * k)
                it.rod(x + hx, z + hz, 0.005, y, 0.25, "#5f9550")
                it.lathe(x + hx, z + hz, 0.04, y + 0.235, 0.035, "#a368c8", [(0.3, 0), (1, 0.4), (0.7, 0.9), (0, 1)])
        else:
            clump(it, x, z, y, 0.14, 0.12 + 0.03 * (i % 2), herbs[i], 3, 7 if i % 2 else 6, 0.5)
    clump(it, 0, 0, y, 0.2, 0.22, ("#4f7a55", "#6b9670"), 4, 8, 0.4)
    outline_symbol(it, pts)
    return bed(it)


def bed_curved() -> V:
    it = B("raised_bed_narrow_curved", "Narrow bed following a curved path", (3.2, 1.0, 0.5), "outdoor", ["garden"],
           ["raised bed", "border", "flower bed", "edging", "winding path", "corten steel"])

    def mid(u: float) -> P2:
        return -1.5 + 3.0 * u, 0.24 * math.sin(math.radians(360 * u + 20))

    line = [mid(i / 11) for i in range(12)]
    full = band(line, 0.42)
    slim = band(line, 0.40)
    up, low = full[:12], full[12:][::-1]
    iup, ilow = slim[:12], slim[12:][::-1]
    it.plate(up + iup[::-1], 0, 0.22, CORTEN)
    it.plate(low + ilow[::-1], 0, 0.22, CORTEN)
    for (a, b) in ((up[0], low[0]), (up[-1], low[-1])):
        x, z = (a[0] + b[0]) / 2, (a[1] + b[1]) / 2
        ang = math.degrees(math.atan2(b[1] - a[1], b[0] - a[0]))
        it.box(x, z, math.hypot(b[0] - a[0], b[1] - a[1]) + 0.004, 0.012, 0, 0.218, CORTEN, rot=round(ang, 1))
    it.plate(band(line, 0.405), 0.01, 0.185, SOIL, top=SOIL_TOP)
    y = 0.195
    for i in range(9):
        x, z = mid(0.06 + 0.11 * i)
        if i % 2 == 0:  # lavender
            for k in range(2):
                it.tuft(x, z, y, 90 * k + 20, 9, 0.24, 0.32, ("#7f9b86", "#94ad98")[k], 0.008, 0.008)
            for k in range(4):
                hx, hz = pol(0.045, 90 * k + 20)
                it.p("loft", x + hx, z + hz, 0.012, 0.012, y + 0.05, 0.26, "#7b5bb5", tx=x + hx * 1.5, tz=z + hz * 1.5, tw=0.026, td=0.026, top="#9a7fd0")
        else:  # yellow and white daisies
            clump(it, x, z, y, 0.19, 0.1, GREEN, 2, 6, 0.6)
            for k in range(3):
                hx, hz = pol(0.06, 120 * k + 50)
                it.plate(cluster(it.r, 6, 0.06, 0.7, half=[(0.7, 1.0)], core=0.3), y + 0.092 + 0.004 * k, 0.006, "#f6d23a" if i % 4 == 1 else "#fbf8f0", x + hx, z + hz)
    it._refit()
    it.symbol = [{"shape": "line", "x1": round(e[i][0] / it.W, 4), "z1": round(e[i][1] / it.D, 4), "x2": round(e[i + 1][0] / it.W, 4), "z2": round(e[i + 1][1] / it.D, 4)} for e in (up, low) for i in range(11)]
    return let(it, {"metal": {CORTEN}}, {"metal": "main"})


def bed_honeycomb() -> V:
    it = B("raised_bed_honeycomb_cluster", "Hexagonal honeycomb bed cluster", (1.9, 1.7, 0.55), "outdoor", ["garden", "terrace"],
           ["raised bed", "six-sided", "modular planter", "geometric", "timber", "herb bed"])
    r = 0.36
    dx, dz = r * 1.5, r * math.sqrt(3)
    cells = [(0, 0, 0.42), (-dx, dz / 2, 0.24), (dx, dz / 2, 0.3), (0, -dz, 0.52), (-dx, -dz / 2, 0.36), (dx, -dz / 2, 0.44), (0, dz, 0.2)]
    for i, (x, z, h) in enumerate(cells):
        o = ngon(6, r - 0.002, 0, x, z)
        n = 2 if h < 0.4 else 3
        it.boards(o, 0.036, h, n)
        it.soil(o, h - 0.04)
        y = h - 0.04
        if i == 0:
            clump(it, x, z, y, 0.24, 0.2, ("#4f7a55", "#6b9670"), 4, 8, 0.4)
        elif i == 1:
            lettuce(it, x, z, y, 0.2, ("#6fae3f", "#8cc653"), 3)
        elif i == 2:
            lettuce(it, x, z, y, 0.19, ("#8a3f4d", "#a8525f"), 3)
        elif i == 4:
            clump(it, x, z, y, 0.22, 0.15, ("#3f9150", "#5fae66"), 3, 6, 0.55)
    it.circle_symbol()
    it._refit()
    it.symbol = [{"shape": "line", "x1": round((x + a[0]) / it.W, 4), "z1": round((z + a[1]) / it.D, 4), "x2": round((x + b[0]) / it.W, 4), "z2": round((z + b[1]) / it.D, 4)}
                 for j, (x, z, _h) in enumerate(cells) for k, (a, b) in enumerate(zip(ngon(6, r), ngon(6, r, 60), strict=True)) if j < 6 or k < 4][:40]
    return bed(it)


# ----------------------------------------------------------------------------------------------- specialist raised beds


def arch(r: float, t: float, y: float, rise: float = 1.0, n: int = 11) -> list[P2]:
    """A hoop over the bed, seen from its end: (z, height)."""
    pts = [(-r * math.cos(math.pi * i / (n - 1)), y + rise * math.sin(math.pi * i / (n - 1))) for i in range(n)]
    return band(pts, t)


def bed_mesh_hoops() -> V:
    it = B("raised_bed_mesh_hoops", "Raised bed with removable mesh hoops", (1.8, 0.9, 0.85), "outdoor", BED_ROOMS,
           ["vegetable bed", "insect mesh", "netting", "crop cover", "butterfly net", "brassica cage"])
    o = rect(1.8, 0.9)
    it.boards(o, 0.045, 0.32, 2, cap=0.09)
    it.soil(o, 0.3)
    base = 0.348
    pipe = "#3c4348"
    for i in range(4):
        it.side(arch(0.4, 0.022, base - 0.02, 0.5), -0.84 + 0.56 * i, 0.022, pipe)
    net = "#e9ece6"
    for i in range(9):
        it.side(arch(0.405, 0.006, base, 0.497), -0.728 + 0.182 * i + (0.02 if i % 3 == 1 else 0), 0.006, net)
    for i in range(1, 12):
        a = math.pi * i / 12
        z, y = -0.41 * math.cos(a), base + 0.502 * math.sin(a)
        it.rodx(0, z, 1.7, 0.006, max(base + 0.004, y), net)
    for sz in (-1, 1):  # the lath that lifts the cover off, with its handles
        it.box(0, sz * 0.418, 1.72, 0.022, base - 0.02, 0.03, "#7b5535")
    it.box(0, 0.44, 0.16, 0.03, base + 0.005, 0.014, pipe)
    for i in range(5):
        cabbage(it, -0.68 + 0.34 * i, 0.0 + 0.12 * (1 if i % 2 else -1), 0.3, 0.17)
    it.rect_symbol(False)
    return bed(it)


def bed_accessible() -> V:
    it = B("raised_bed_wheelchair_accessible", "Wheelchair-accessible bed with knee space", (1.6, 0.85, 1.0), "outdoor", BED_ROOMS,
           ["raised planter", "standing height", "table planter", "disabled access", "inclusive garden", "trough"])
    # a trough: shallow over the knees at the front, deep at the back
    for sx in (-1, 1):
        it.side([(-0.42, 0.36), (-0.12, 0.36), (0.08, 0.62), (0.425, 0.62), (0.425, 0.8), (-0.42, 0.8)], sx * 0.775, 0.045, WOOD, finish="wood")
    it.side([(-0.4, 0.38), (-0.13, 0.38), (0.07, 0.64), (0.4, 0.64), (0.4, 0.775), (-0.4, 0.775)], 0, 1.506, SOIL, top=SOIL_TOP)
    for k in range(2):
        it.box(0, 0.4125 - 0.004 * k, 1.506, 0.03, 0.62 + 0.09 * k, 0.09, (WOOD, WOOD2)[k], finish="wood")
    for k in range(4):
        it.box(0, -0.4125 + 0.003 * (k % 2), 1.506, 0.03, 0.36 + 0.11 * k, 0.11, (WOOD, WOOD2)[k % 2], finish="wood")
    it.box(0, -0.27, 1.506, 0.27, 0.36, 0.019, WOOD2, finish="wood")
    it.side([(-0.135, 0.36), (0.075, 0.62), (0.075, 0.638), (-0.15, 0.372)], 0, 1.506, WOOD2, finish="wood")
    it.box(0, 0.24, 1.506, 0.33, 0.62, 0.019, WOOD2, finish="wood")
    it.wall(rect(1.63, 0.88), 0.075, 0.8, 0.028, WOOD, finish="wood")
    for sx in (-1, 1):
        for z in (-0.36, 0.36):
            it.box(sx * 0.72, z, 0.07, 0.07, 0, 0.62 if z > 0 else 0.36, "#7b5535", finish="wood")
        it.box(sx * 0.72, 0, 0.045, 0.65, 0.1, 0.05, "#7b5535", finish="wood")
    y = 0.775
    for i in range(3):
        lettuce(it, -0.56 + 0.26 * i, 0.16, y, 0.115, ("#6fae3f", "#8cc653") if i % 2 else ("#8a3f4d", "#a8525f"))
    for i in range(2):
        clump(it, -0.5 + 0.36 * i, -0.2, y, 0.16, 0.17, (("#3f9150", "#5fae66"), ("#7c9a7d", "#9db497"))[i], 3, 6)
    for i in range(3):
        strawberry(it, 0.34 + 0.18 * i, -0.02 - 0.04 * (i % 2), y, 0.2, 90, 1, leaves=2)
    it.rect_symbol(False)
    return bed(it)


def bed_wicking() -> V:
    it = B("raised_bed_wicking_fill_pipe", "Wicking bed with a visible fill pipe", (1.5, 0.8, 0.95), "outdoor", BED_ROOMS,
           ["raised bed", "self-watering", "reservoir", "water saving", "galvanised", "sub-irrigated"])
    steel = "#9fa8ac"
    o = [(-0.75, -0.3), (-0.65, -0.4), (0.65, -0.4), (0.75, -0.3), (0.75, 0.3), (0.65, 0.4), (-0.65, 0.4), (-0.75, 0.3)]
    for k in range(9):  # corrugated steel
        it.wall(o if k % 2 else inset(o, 0.012), 0.03 if k % 2 else 0.018, 0.06 * k, 0.06, steel if k % 2 else shade(steel, 0.9), finish="metal")
    it.wall(inset(o, -0.01), 0.05, 0.54, 0.025, "#6d777b")
    y = 0.52
    it.soil(o, y)
    # a window in the front shows the layers: water in gravel, felt, soil
    it.box(-0.3, 0.402, 0.5, 0.012, 0.06, 0.4, "#6d777b")
    it.box(-0.3, 0.406, 0.44, 0.012, 0.25, 0.18, SOIL)
    it.box(-0.3, 0.406, 0.44, 0.013, 0.235, 0.015, "#e6e2d6")
    it.box(-0.3, 0.406, 0.44, 0.012, 0.09, 0.145, "#4f9fc4")
    for i in range(9):
        it.sphere(-0.48 + 0.045 * i, 0.408, 0.05, 0.016, 0.095 + 0.035 * (i % 3), 0.04, STONE[i % 3])
    pipe = "#f1f1ec"
    it.rod(0.58, 0.22, 0.07, 0.3, 0.55, pipe)
    it.lathe(0.58, 0.22, 0.14, 0.84, 0.09, "#2f6f9f", [(0.42, 0), (0.55, 0.3), (1, 1), (0.86, 1), (0.4, 0.4), (0, 0.4)])
    it.rodx(0.79, 0.0, 0.11, 0.04, 0.22, pipe)  # overflow
    it.rod(0.835, 0.0, 0.042, 0.13, 0.1, pipe)
    for i in range(3):
        x = -0.5 + 0.36 * i
        it.rod(x, -0.15, 0.012, y - 0.02, 0.42, CANE)
        for k in range(3):
            it.leaf(x, -0.15, 120 * k + 40 * i, [(0, y + 0.12 + 0.09 * k), (0.06, y + 0.17 + 0.09 * k), (0.16, y + 0.12 + 0.09 * k)], 0.12, FERN_PLAN, GREEN[k % 2])
        it.sphere(x + 0.02, -0.115, 0.06, 0.06, y + 0.12, 0.055, "#cf2b20")
    for i in range(3):
        lettuce(it, -0.52 + 0.3 * i, 0.18, y, 0.11, ("#6fae3f", "#8cc653"), 2, heart=False)
    it.rect_symbol(False)
    return let(it, {"metal": {steel, shade(steel, 0.9)}}, {"metal": "metal"})


def bed_glazed_lid() -> V:
    it = B("raised_bed_hinged_glazed_lid", "Raised bed with a hinged glazed lid", (1.5, 0.85, 1.15), "outdoor", BED_ROOMS,
           ["cold frame", "seedlings", "mini greenhouse", "timber", "glass", "early crops"])
    zf, zb = 0.4, -0.4
    for sx in (-1, 1):
        it.side([(zb, 0), (zf, 0), (zf, 0.34), (zb, 0.5)], sx * 0.7275, 0.045, WOOD, finish="wood")
    for k in range(2):
        it.box(0, zf - 0.02 - 0.004 * k, 1.41, 0.04, 0.17 * k, 0.17, (WOOD2, WOOD)[k], finish="wood")
    for k in range(3):
        it.box(0, zb + 0.02 + 0.004 * (k % 2), 1.41, 0.04, 0.166 * k, 0.166, (WOOD2, WOOD)[k % 2], finish="wood")
    it.box(0, 0, 1.42, 0.74, 0.01, 0.26, SOIL, top=SOIL_TOP)
    # the lid stands open at the back
    a = 52
    c, s = math.cos(math.radians(a)), math.sin(math.radians(a))

    def lid(u: float, v: float) -> P2:
        return zb + u * c - v * s, 0.505 + u * s + v * c

    def slab(u0: float, u1: float, v0: float, v1: float) -> list[P2]:
        return [lid(u0, v0), lid(u1, v0), lid(u1, v1), lid(u0, v1)]

    for x in (-0.725, -0.245, 0.245, 0.725):
        it.side(slab(0, 0.84, 0, 0.04), x, 0.045, WOOD, finish="wood")
    for u in (0.0, 0.795):
        it.side(slab(u, u + 0.045, 0.002, 0.038), 0, 1.45, WOOD2, finish="wood")
    it.side(slab(0.03, 0.81, 0.016, 0.022), 0, 1.42, "glass")
    it.side(slab(0.4, 0.42, 0.006, 0.034), 0, 1.42, WOOD, finish="wood")
    for x in (-0.5, 0.5):
        it.rodx(x, zb - 0.012, 0.1, 0.024, 0.505, "#3b3f42")
    zt, yt = lid(0.62, 0)
    it.side(band([(0.18, 0.4), (zt, yt + 0.01)], 0.02), 0.7, 0.02, "#3b3f42")  # the stay
    zh, yh = lid(0.84, 0.02)
    it.rodx(0, zh + 0.012, 0.16, 0.02, yh, "#3b3f42")
    y = 0.27
    for i in range(4):
        lettuce(it, -0.51 + 0.34 * i, 0.17, y, 0.13, ("#6fae3f", "#8cc653") if i % 2 else ("#8a3f4d", "#a8525f"))
    for i in range(4):
        carrots(it, -0.48 + 0.32 * i, -0.17, y, 0.16)
    it.rect_symbol(False)
    return bed(it)


def bed_square_foot() -> V:
    it = B("raised_bed_square_foot_grid", "Square-foot growing bed with a grid", (1.26, 1.26, 0.5), "outdoor", BED_ROOMS,
           ["raised bed", "vegetable bed", "sixteen squares", "small space", "potager", "intensive planting"])
    o = rect(1.26, 1.26)
    it.boards(o, 0.035, 0.28, 2)
    y = 0.255
    it.soil(o, y)
    lath = "#e3d3ae"
    for k in (-1, 0, 1):
        it.box(0.3 * k, 0, 0.022, 1.2, y - 0.004, 0.022, lath)
        it.box(0, 0.3 * k, 1.2, 0.022, y + 0.008, 0.014, lath)
    plan = ["lcos", "olch", "clhr", "slor"]
    for j, row in enumerate(plan):
        for i, k in enumerate(row):
            x, z = -0.45 + 0.3 * i, 0.45 - 0.3 * j
            if k == "l":
                lettuce(it, x, z, y, 0.13, ("#6fae3f", "#8cc653") if (i + j) % 2 else ("#8a3f4d", "#a8525f"))
            elif k == "c":
                for dx in (-0.06, 0.06):
                    carrots(it, x + dx, z, y, 0.17, 1)
            elif k == "o":
                onion(it, x - 0.03, z, y, 0.2)
            elif k == "s":
                strawberry(it, x, z - 0.03, y, 0.24, 90, 1, leaves=1, fruit=0.034)
            elif k == "h":
                it.tuft(x, z, y, 20, 9, 0.2, 0.2, GREEN[0], 0.006, 0.01)
                it.tuft(x, z, y, 110, 9, 0.2, 0.2, GREEN[1], 0.006, 0.01)
            else:
                it.level(x, z, y + 0.1, 5, 0.13, 0.6, "#8a3f4d")
                it.lathe(x, z, 0.042, y - 0.01, 0.038, "#8e2247", [(0.6, 0), (1, 0.5), (0.4, 1), (0, 1)])
                it.rod(x, z, 0.012, y + 0.02, 0.084, "#b03058")
    it.rect_symbol(False)
    it.symbol += [{"shape": "line", "x1": v, "z1": -0.5, "x2": v, "z2": 0.5} for v in (-0.25, 0, 0.25)] + [{"shape": "line", "x1": -0.5, "z1": v, "x2": 0.5, "z2": v} for v in (-0.25, 0, 0.25)]
    return bed(it)


def bench_planters() -> V:
    it = B("bench_between_planters", "Bench seat between two raised planters", (2.3, 0.55, 0.9), "outdoor", ["garden", "terrace", "balcony"],
           ["garden bench", "planter bench", "seating", "patio", "slatted", "timber"])
    for sx in (-1, 1):
        o = rect(0.55, 0.55, sx * 0.875)
        it.boards(o, 0.04, 0.54, 4, cap=0.075)
        y = 0.52
        it.soil(o, y)
        x = sx * 0.875
        it.bush(x, 0, y - 0.03, 0.2, 0.3, 9, 0.17, 0.42, ("#5f8a6a", "#7ba383"), leaves=4, core=0.85, core_c="#3e6148", low=-0.2)
        for k in range(6):
            hx, hz = pol(0.13, 60 * k + 20)
            it.p("loft", x + hx * 0.7, hz * 0.7, 0.014, 0.014, y + 0.16, 0.24, "#7b5bb5", tx=x + hx, tz=hz, tw=0.03, td=0.03, top="#9a7fd0")
    for k in range(5):
        it.box(0, -0.2 + 0.1 * k, 1.21, 0.085, 0.42, 0.03, WOOD if k % 2 else shade(WOOD, 1.08), finish="wood")
    for sz in (-1, 1):
        it.box(0, sz * 0.2, 1.21, 0.035, 0.34, 0.08, WOOD2, finish="wood")
    it.box(0, 0, 0.06, 0.4, 0, 0.42, WOOD2, finish="wood")
    it.meta["surface"] = True
    it.symbol = [{"shape": "rect", "x": v, "z": 0, "w": 0.24, "d": 1, "fill": True} for v in (-0.38, 0.38)] + [{"shape": "rect", "x": 0, "z": 0, "w": 0.52, "d": 0.9}]
    return let(it, {"wood": {WOOD, WOOD2, shade(WOOD, 1.08)}}, {"wood": "wood"})


def bed_back_panel() -> V:
    it = B("raised_bed_climber_panel", "Raised bed with a back panel for climbers", (1.3, 0.5, 1.85), "outdoor", [*BED_ROOMS, "balcony"],
           ["trellis planter", "clematis", "privacy screen", "climbing plants", "lattice", "raised bed"])
    o = rect(1.3, 0.5)
    it.boards(o, 0.04, 0.42, 3, cap=0.07)
    y = 0.4
    it.soil(o, y)
    zp = -0.215
    for sx in (-1, 1):
        it.box(sx * 0.6, zp, 0.06, 0.05, 0.38, 1.44, WOOD2, finish="wood")
    it.box(0, zp, 1.14, 0.045, 1.76, 0.05, WOOD2, finish="wood")
    it.box(0, zp, 1.14, 0.045, 0.52, 0.04, WOOD2, finish="wood")
    for k in range(5):
        it.box(-0.4 + 0.2 * k, zp - 0.006, 0.028, 0.012, 0.54, 1.24, WOOD, finish="wood")
        it.box(0, zp + 0.006, 1.14, 0.012, 0.72 + 0.2 * k, 0.028, WOOD, finish="wood")
    for i, x in enumerate((-0.36, 0.34)):
        s = 1 if i else -1
        it.up(band([(0, y - 0.01), (0.06 * s, 0.75), (-0.1 * s, 1.1), (0.08 * s, 1.4), (-0.12 * s, 1.72)], 0.022, 0.01), x, zp + 0.022, 0, 0.018, "#6b5a3c")
        for k, (dx, yy) in enumerate(((0.03, 0.68), (0.0, 0.88), (-0.1, 1.08), (0.04, 1.27), (0.04, 1.45), (-0.09, 1.66))):
            it.upright(x + dx * s, zp + 0.036 + 0.007 * (k % 2), yy, 90, 4, 0.19, 0.5, GREEN[k % 2])
        for k, (dx, yy) in enumerate(((0.12, 0.8), (-0.08, 0.98), (0.02, 1.18), (-0.06, 1.36), (0.02, 1.56), (-0.13, 1.74))):
            it.flower(x + dx * s, zp + 0.05, yy, 0.075, ("#7a4fc0", "#9068cf")[k % 2], "#f0e08a", 6, a=90)
    it.furrow(0, 0.1, 1.1, y)
    it.rect_symbol(False)
    return bed(it)


def zigzag(w: float, h: float, n: int, up: bool, x0: float, y0: float, t: float) -> list[P2]:
    return band([(x0 + w * i / n, y0 + (h if (i % 2 == 0) == up else 0)) for i in range(n + 1)], t)


def bed_wire_cage() -> V:
    it = B("raised_bed_poultry_wire_cage", "Raised bed with a removable poultry-wire cage", (1.5, 0.85, 1.05), "outdoor", BED_ROOMS,
           ["raised bed", "fruit cage", "chicken wire", "pigeon proof", "rabbit proof", "crop protection"])
    o = rect(1.5, 0.85)
    it.boards(o, 0.045, 0.3, 2)
    y = 0.275
    it.soil(o, y)
    w, d, y0, y1 = 1.46, 0.81, 0.302, 1.0
    f = "#c8a873"
    for sx in (-1, 1):
        for sz in (-1, 1):
            it.box(sx * (w / 2 - 0.018), sz * (d / 2 - 0.018), 0.036, 0.036, y0, y1 - y0, f)
    for yy in (y0, y1 - 0.034):
        it.wall(rect(w + 0.004, d + 0.004), 0.034, yy, 0.034, f)
    wire = "#b3babd"
    iw, ih = w - 0.07, (y1 - y0 - 0.068) / 3
    for k in range(3):
        for s in (True, False):
            for z in (d / 2 - 0.015, -d / 2 + 0.015):
                if z < 0 and s:
                    continue
                it.up(zigzag(iw, ih, 11, s, -iw / 2, y0 + 0.034 + ih * k, 0.005), 0, z + (0.003 if s else -0.003), 0, 0.004, wire)
            for x in (w / 2 - 0.015, -w / 2 + 0.015):
                if x < 0 and s:
                    continue
                it.side([(q, v) for q, v in zigzag(d - 0.07, ih, 6, s, -(d - 0.07) / 2, y0 + 0.034 + ih * k, 0.005)], x + (0.003 if s else -0.003), 0.004, wire)
    for k in range(3):
        for s in (True, False):
            q = (d - 0.068) / 3
            it.plate(zigzag(iw, q, 11, s, -iw / 2, -(d - 0.068) / 2 + q * k, 0.005), y1 - 0.02 + (0.003 if s else -0.003), 0.004, wire)
    for sx in (-1, 1):
        it.box(sx * (w / 2 + 0.008), 0, 0.02, 0.16, 0.66, 0.035, "#3b3f42")  # handles to lift it off
        it.box(sx * (w / 2 - 0.005), 0, 0.02, 0.03, y0 + 0.02, y1 - y0 - 0.04, f)
    for i in range(3):
        strawberry(it, -0.48 + 0.48 * i, 0.02, y, 0.32, 90, 2 if i != 1 else 1, leaves=2, fruit=0.036)
    it.rect_symbol(False)
    return bed(it)


def bed_worm_tower() -> V:
    it = B("raised_bed_worm_tower", "Raised bed with a built-in worm tower", (1.2, 0.9, 0.85), "outdoor", BED_ROOMS,
           ["wormery", "composting", "vermicompost", "vegetable bed", "worms", "kitchen waste"])
    o = rect(1.2, 0.9)
    it.boards(o, 0.045, 0.34, 2, cap=0.09)
    y = 0.31
    it.soil(o, y)
    pipe = "#d9dcd6"
    px, pz = 0.12, 0.08
    it.cyl(px, pz, 0.2, 0.2, 0.05, 0.62, pipe)
    for k in range(3):  # the holes the worms use
        for i in range(8):
            a = 45 * i + 22 * (k % 2)
            if 200 < a % 360 < 340:
                continue
            x, z = pol(0.0985, a)
            it.cyl(px + x, pz + z, 0.006, 0.026, y + 0.07 + 0.075 * k, 0.026, "#2b2724", axis="x", rot=round(a, 1))
    it.lathe(px, pz, 0.26, 0.665, 0.07, "#4c7a45", [(0.94, 0), (1, 0.1), (1, 0.5), (0.8, 0.8), (0.25, 0.88), (0.22, 1), (0, 1)])
    for x, z, a in ((0.27, 0.24, 20), (0.0, 0.27, 150), (0.33, 0.05, 70)):  # worms on the soil
        dx, dz = 0.03, 0.014
        c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
        pts = [(x + u * c - v * s, z + u * s + v * c) for u, v in band([(-2 * dx, 0), (-dx, dz), (0, 0), (dx, -dz), (2 * dx, 0)], 0.013, 0.009)]
        it.plate(pts, y - 0.002, 0.012, "#d47f7a", top="#e39a92")
    for x, z in ((-0.4, 0.22), (-0.4, -0.18), (-0.12, -0.24)):
        cabbage(it, x, z, y, 0.16)
    for z in (-0.26, 0.02, 0.28):
        carrots(it, 0.45, z, y, 0.2)
    it.rect_symbol(False)
    it.symbol.append({"shape": "circle", "x": 0.1, "z": 0.089, "r": 0.11})
    return bed(it)


def planter_castors() -> V:
    it = B("raised_planter_castors_shelf", "Raised planter on castors with a tool shelf", (1.0, 0.5, 1.0), "outdoor", [*BED_ROOMS, "balcony"],
           ["mobile planter", "trolley planter", "wheels", "herb trolley", "elevated planter", "patio"])
    o = rect(1.0, 0.5)
    inn = inset(o, 0.03)
    for k in range(2):
        q = o if k == 0 else inset(o, 0.005)
        it.wall(q, 0.03, 0.56 + 0.12 * k, 0.12, (WOOD, WOOD2)[k], finish="wood")
    it.plate(inset(o, 0.02), 0.562, 0.02, WOOD2, finish="wood")
    y = 0.775
    it.plate(inset(inn, -0.008), 0.58, y - 0.58, SOIL, top=SOIL_TOP)
    for sx in (-1, 1):
        for sz in (-1, 1):
            x, z = sx * 0.45, sz * 0.2
            it.box(x, z, 0.05, 0.05, 0.1, 0.62, "#7b5535", finish="wood")
            it.box(x, z, 0.03, 0.045, 0.045, 0.057, "#8d9498")
            it.cyl(x, z + 0.012, 0.024, 0.075, 0, 0.075, "#2c2f33", axis="x")
        it.box(sx * 0.45, 0, 0.035, 0.36, 0.2, 0.045, "#7b5535", finish="wood")
    for k in range(4):
        it.box(0, -0.165 + 0.11 * k, 0.95, 0.085, 0.246, 0.018, WOOD if k % 2 else WOOD2, finish="wood")
    # on the shelf: a watering can, a pile of pots, a trowel
    can = "#3f7f86"
    it.lathe(-0.22, 0.02, 0.17, 0.264, 0.17, can, [(1, 0), (0.95, 0.9), (0.6, 1), (0.5, 0.9), (0, 0.9)])
    it.up(band([(0.07, 0.3), (0.15, 0.4), (0.19, 0.46)], 0.024, 0.016), -0.22, 0.02, 0, 0.02, can)
    it.p("loft", -0.024, 0.02, 0.022, 0.022, 0.45, 0.025, can, tx=-0.01, tz=0.02, tw=0.05, td=0.05)
    it.up(band([(-0.05, 0.43), (-0.07, 0.49), (-0.13, 0.48), (-0.14, 0.38), (-0.08, 0.31)], 0.014), -0.22, 0.02, 0, 0.018, can)
    for k in range(3):
        it.lathe(0.18, -0.02, 0.13, 0.264 + 0.035 * k, 0.1, TERRACOTTA if k % 2 else "#c57049", [(0, 0), (0.7, 0), (0.9, 0.75), (1, 0.75), (1, 1), (0.85, 1), (0.8, 0.8), (0, 0.8)])
    it.box(0.33, 0.09, 0.022, 0.12, 0.264, 0.022, "#c2a062")
    it.p("poly", 0.33, 0.185, 0.07, 0.09, 0.266, 0.012, "#aeb5b9", pts=[[-0.2, -0.5], [0.2, -0.5], [0.5, -0.1], [0.3, 0.35], [0, 0.5], [-0.3, 0.35], [-0.5, -0.1]])
    clump(it, -0.33, 0, y, 0.17, 0.2, ("#3f9150", "#5fae66"), 3, 6, 0.55)
    clump(it, 0.02, 0.02, y, 0.15, 0.14, ("#6d3f63", "#85527a"), 3, 6, 0.6)
    for k in range(2):
        it.tuft(0.33, 0, y, 90 * k + 30, 10, 0.24, 0.24, GREEN[k], 0.007, 0.01)
    for k in range(3):
        hx, hz = pol(0.06, 120 * k)
        it.rod(0.33 + hx, hz, 0.006, y, 0.22, "#5f9550")
        it.lathe(0.33 + hx, hz, 0.04, y + 0.21, 0.034, "#a368c8", [(0.3, 0), (1, 0.4), (0.7, 0.9), (0, 1)])
    it.rect_symbol(False)
    return bed(it)


# ------------------------------------------------------------------------------------------ small spaces and containers


def herb_spiral() -> V:
    it = B("herb_spiral_stone", "Spiral herb garden", (1.7, 1.7, 1.0), "outdoor", ["garden", "terrace"],
           ["herb spiral", "dry stone", "permaculture", "herb bed", "rockery", "culinary herbs"])
    n = 30
    turns = 1.75
    pts = []
    for i in range(n):  # equal steps along the spiral
        f = math.sqrt((i + 0.5) / n)
        a = 90 + 360 * turns * (1 - f) - 20
        rr = 0.13 + 0.66 * f
        pts.append((a, rr, 0.14 + 0.6 * (1 - f) ** 0.9))
    for i, (a, rr, h) in enumerate(pts):
        x, z = pol(rr, a)
        it.p("loft", x, z, 0.215, 0.13, 0, h, STONE[i % 3], tx=x, tz=z, tw=0.2, td=0.1, rot=round((a - 90 + 8) % 360, 1), top=shade(STONE[(i + 1) % 3], 1.1))
    # the soil winds up between the stones, a small step at a time
    def turn_at(f: float) -> tuple[float, float, float]:
        return 90 + 360 * turns * (1 - f) - 20, 0.13 + 0.66 * f, 0.14 + 0.6 * (1 - f) ** 0.9 - 0.035

    for k in range(10):
        f0, f1 = 1 - k * 0.085, 1 - (k + 1) * 0.085
        edge = [pol(turn_at(f0 + (f1 - f0) * j / 6)[1] - 0.02, turn_at(f0 + (f1 - f0) * j / 6)[0]) for j in range(7)]
        it.plate([*edge, (0.0, 0.0)], 0.005 + 0.001 * k, turn_at((f0 + f1) / 2)[2], SOIL, top=SOIL_TOP)
    it.rod(0, 0, 0.36, 0.005, 0.53, SOIL, top=SOIL_TOP)
    for k, f in enumerate((0.93, 0.79, 0.65, 0.52, 0.38)):
        a, rr, h = turn_at(f)
        x, z = pol(rr - 0.16, a)
        cols = (("#3f9150", "#5fae66"), ("#a5b45a", "#c3cf7a"), ("#6d3f63", "#85527a"), ("#4d7f3d", "#69a052"), ("#7c9a7d", "#9db497"))[k]
        clump(it, x, z, h, 0.12, 0.15, cols, 2, 6, 0.55)
    clump(it, 0, 0, 0.53, 0.17, 0.26, ("#4f7a55", "#6b9670"), 3, 6, 0.4)
    it.circle_symbol()
    it.symbol.append({"shape": "circle", "x": 0, "z": 0, "r": 0.28})
    return it


def strawberry_tower() -> V:
    it = B("strawberry_tower_stacking", "Stacking strawberry tower", (0.62, 0.62, 1.2), "outdoor", [*BED_ROOMS, "balcony"],
           ["vertical planter", "tiered pots", "small space", "patio fruit", "stacked pots", "strawberries"])
    c = TERRACOTTA
    it.rod(0, 0, 0.36, 0, 0.03, shade(c, 0.8))
    for k in range(4):
        y = 0.03 + 0.23 * k
        for i in range(4):
            a = 90 * i + (45 if k % 2 else 0) + 45
            x, z = pol(0.115, a)
            it.lathe(x, z, 0.19, y, 0.2, c, [(0, 0), (0.55, 0), (0.92, 0.8), (1, 0.82), (1, 1), (0.86, 1), (0.8, 0.88), (0, 0.88)], top=shade(c, 1.1))
        it.rod(0, 0, 0.2, y + 0.02, 0.21, shade(c, 0.86))
    n = 0
    for k in range(4):
        y = 0.03 + 0.23 * k + 0.178
        for i in range(4):
            a = 90 * i + (45 if k % 2 else 0) + 45
            if 180 < a % 360 < 360 and k < 3:  # the two at the back stay plain
                continue
            x, z = pol(0.15, a)
            it.level(x, z, y + 0.03, 3, 0.115, 0.85, GREEN[n % 2])
            it.lathe(x, z, 0.09, y - 0.005, 0.045, GREEN[0], [(0.7, 0), (1, 0.5), (0.3, 1), (0, 1)])
            n += 1
            for s in ((-1, 1) if n % 2 and n < 9 else (0,)):
                bx, bz = pol(0.222, a + 13 * s)
                it.lathe(bx, bz, 0.045, y - 0.038 - 0.006 * s, 0.056, "#d3202e", [(0, 0), (0.5, 0.16), (1, 0.65), (0.8, 0.95), (0, 1)])
    it.level(0, 0, 1.0, 3, 0.13, 0.85, GREEN[1])
    it.lathe(0, 0, 0.12, 0.92, 0.09, GREEN[0], [(0.7, 0), (1, 0.4), (0.3, 1), (0, 1)])
    it.circle_symbol()
    return let(it, {"pot": {c}}, {"pot": "pot"})


def petunias(it: V, x: float, z: float, y: float, r: float, cols: list[str], n: int, h: float = 0.06) -> None:
    """A mound of bedding flowers: leaf stars under open flowers."""
    it.lathe(x, z, r * 1.7, y - 0.01, h + 0.02, GREEN[0], [(0.8, 0), (1, 0.4), (0.6, 0.85), (0, 1)])
    it.level(x, z, y + h * 0.55, 6, r * 1.1, 0.5, GREEN[0], half=KITE)
    for i in range(n):
        f = math.sqrt((i + 0.4) / n)
        px, pz = pol(r * 0.78 * f, 137.5 * i)
        it.flower(x + px, z + pz, y + (h + 0.02) * (1.02 - 0.5 * f * f) - 0.01, r * 0.38, cols[i % len(cols)], None, 5, wide=0.95)


def trail(it: V, x: float, z: float, y: float, ln: float, wide: float, c: str) -> None:
    """A trailing shoot that hangs down in front: a stalk with leaves to both sides."""
    left: list[P2] = []
    right: list[P2] = []
    for i in range(5):
        v = y - ln * i / 5
        k = wide / 2 * (1 - 0.09 * i)
        left += [(-0.004, v), (-k, v - ln * 0.11)]
        right += [(0.004, v), (k, v - ln * 0.11)]
    it.up([*left, (0.0, y - ln), *right[::-1]], x, z, 0, 0.007, c)


def half_barrel() -> V:
    it = B("half_barrel_planter", "Half whisky barrel planter", (0.72, 0.72, 0.62), "outdoor", ["garden", "terrace", "balcony", "porch"],
           ["oak barrel", "wooden tub", "whiskey", "patio planter", "cask", "rustic"])
    n = 16
    h = 0.42
    for i in range(n):  # the staves, wider at the cut top (the barrel's belly)
        a = 360 * i / n
        x, z = pol(0.265, a)
        dx = 0.06  # outwards at the top
        c = (WOOD2, "#8a5f38", WOOD)[i % 3]
        it.p("loft", x, z, 0.03, 0.112, 0, h, c, tx=x + dx, tz=z, tw=0.03, td=0.135, finish="wood", **({"rot": round(a, 1)} if a else {}))
    for y, r in ((0.05, 0.312), (0.16, 0.327), (0.335, 0.352)):
        it.lathe(0, 0, 2 * r + 0.006, y, 0.04, "#4b4f52", [(0.965, 0), (1, 1), (0.9, 1), (0.88, 0)])
    it.lathe(0, 0, 0.63, 0.02, h - 0.035, SOIL, [(0, 0), (0.82, 0), (0.98, 1), (0, 1)], top=SOIL_TOP)
    y = h - 0.014
    it.bush(0, -0.02, y - 0.02, 0.14, 0.26, 9, 0.12, 0.5, GREEN, leaves=4, core=0.85, low=-0.1)
    for i in range(5):
        px, pz = pol(0.1, 72 * i + 20)
        it.flower(px, pz - 0.02, y + 0.22 - 0.01 * (i % 2), 0.05, "#f2c12c", "#b3541c", 8 if i > 9 else 6)
    for i in range(6):
        a = 60 * i + 30
        px, pz = pol(0.225, a)
        it.level(px, pz, y + 0.004 + 0.004 * (i % 2), 4, 0.12, 0.55, GREEN[i % 2])
        for s in (-1, 1):
            qx, qz = pol(0.24, a + 14 * s)
            it.flower(qx, qz, y + 0.011 + 0.003 * s, 0.052, "#d8437f" if i % 2 else "#8a55c4", None, 5, wide=0.95)
    it.circle_symbol()
    return let(it, {"wood": {WOOD, WOOD2, "#8a5f38"}}, {"wood": "wood"})


def rosette(it: V, x: float, z: float, y: float, r: float, cols: tuple[str, str]) -> None:
    for k in range(3):
        it.level(x, z, y + 0.0075 * k, 8 if k < 2 else 6, r * (1 - 0.27 * k), 0.75, cols[k % 2], half=[(0.55, 1.0)], turn=22 * k, core=0.4)


def belfast_sink() -> V:
    it = B("belfast_sink_planter", "Repurposed Belfast sink planter", (0.64, 0.5, 0.6), "outdoor", ["garden", "terrace", "porch"],
           ["butler sink", "ceramic trough", "alpine trough", "succulents", "upcycled", "reclaimed"])
    white = "#f3f2ec"
    w, d, y0, h = 0.61, 0.46, 0.24, 0.255
    for sx in (-1, 1):  # two piers of old bricks
        for k in range(3):
            for j in range(2):
                it.box(sx * 0.2 + 0.004 * ((k + j) % 2), -0.1125 + 0.225 * j, 0.105, 0.215, 0.08 * k, 0.076 if k < 2 else 0.08, (BRICK, BRICK2, "#93472f")[(k + 2 * j + (sx > 0)) % 3])
    it.rb(0, 0, w, d, y0, 0.05, white, 0.3)
    for sz in (-1, 1):
        it.rb(0, sz * (d / 2 - 0.018), w, 0.036, y0 + 0.01, h - 0.01 - (0.0 if sz > 0 else 0.002), white, 0.35)
    for sx in (-1, 1):
        it.rb(sx * (w / 2 - 0.018), 0, 0.036, d - 0.01, y0 + 0.01, h - 0.011, white, 0.35)
    it.box(0, d / 2 + 0.0005, 0.13, 0.003, y0 + h - 0.075, 0.022, "#4a4d50")  # the overflow slot in the front
    it.box(0, 0, w - 0.05, d - 0.05, y0 + 0.03, h - 0.06, SOIL, top="#b7ab97")
    y = y0 + h - 0.032
    for i, (x, z) in enumerate(((-0.13, 0.16), (0.05, 0.13), (0.22, 0.17), (-0.24, 0.05), (0.13, 0.0))):
        it.p("sphere", x, z, 0.05, 0.035, y - 0.008, 0.024, STONE[i % 3], rot=40 * i)
    it.rb(0.17, -0.1, 0.16, 0.1, y - 0.02, 0.085, STONE[0], 0.4)
    rosette(it, -0.18, 0.06, y + 0.004, 0.085, ("#6f9a5e", "#94bb7c"))
    rosette(it, -0.02, 0.05, y + 0.004, 0.07, ("#8c4a55", "#b06a72"))
    rosette(it, 0.18, 0.08, y + 0.004, 0.075, ("#7fa694", "#a3c4b2"))
    rosette(it, -0.08, -0.09, y + 0.004, 0.09, ("#7fa694", "#a9cbb8"))
    # a trailing sedum over the front rim and one in flower at the back
    it.level(-0.05, d / 2 - 0.045, y0 + h, 5, 0.075, 0.6, "#9dbb55")
    for i in range(2):
        trail(it, -0.09 + 0.07 * i, d / 2 + 0.005, y0 + h + 0.006, 0.2 - 0.05 * i, 0.07, ("#9dbb55", "#b6d06b")[i])
    clump(it, -0.22, -0.14, y, 0.09, 0.09, ("#6f9a5e", "#8cb876"), 2, 6)
    for i in range(4):
        px, pz = pol(0.045, 90 * i)
        it.flower(-0.22 + px, -0.14 + pz, y + 0.078 + 0.004 * (i % 2), 0.026, "#ef8bb4", None, 5)
    it.rect_symbol(False)
    return let(it, {"white": {white}}, {"white": "main"})


def felt_pockets() -> V:
    it = B("wall_felt_planting_pockets", "Wall of felt planting pockets", (1.0, 0.2, 1.25), "outdoor", ["garden", "terrace", "balcony", "kitchen"],
           ["vertical garden", "living wall", "green wall", "hanging planter", "small space", "herb wall"], mount="wall", wall_y=0.55)
    felt, dark = "#4b5157", "#3a3f44"
    zb = -0.1
    it.box(0, zb + 0.004, 0.98, 0.008, 0, 1.22, dark, finish="fabric")
    it.box(0, zb + 0.014, 1.0, 0.024, 1.2, 0.045, "#a5794c")
    n = 0
    kinds = ["hsfh", "fhhs", "lsfh"]
    for j in range(3):
        y = 0.06 + 0.39 * j
        for i in range(4):
            x = -0.36 + 0.24 * i
            z = zb + 0.008
            # a pouch: flat at its seam, open and bulging at its top, soil in its mouth
            it.p("loft", x, z + 0.012, 0.215, 0.02, y, 0.2, felt, tx=x, tz=z + 0.055, tw=0.2, td=0.11, finish="fabric", top=SOIL_TOP)
            k = kinds[j][i]
            top, zt = y + 0.2, z + 0.06
            if k == "h":
                cols = (("#3f9150", "#5fae66"), ("#7c9a7d", "#9db497"), ("#6d3f63", "#85527a"))[n % 3]
                it.level(x, zt + 0.012, top + 0.035, 6, 0.12, 0.5, cols[0], half=KITE)
                it.upright(x, zt + 0.02, top + 0.045, 90, 5, 0.11, 0.5, cols[1])
            elif k == "s":
                it.upright(x, zt + 0.006, top + 0.045, 90, 3, 0.11, 0.8, GREEN[1])
                it.upright(x, zt + 0.02, top + 0.012, 90, 3, 0.1, 0.8, GREEN[0])
                for s in (-1, 1):
                    it.lathe(x + 0.045 * s, zt + 0.055, 0.045, top - 0.052, 0.058, "#d3202e", [(0, 0), (0.5, 0.16), (1, 0.65), (0.8, 0.95), (0, 1)])
            elif k == "l":
                lettuce(it, x, zt, top - 0.004, 0.095, ("#6fae3f", "#8cc653"), 2, heart=True)
            else:
                it.upright(x, zt + 0.02, top + 0.03, 90, 5, 0.11, 0.5, GREEN[0])
                for u, v in ((-0.055, 0.05), (0.05, 0.07), (0.0, 0.012)):
                    it.flower(x + u, zt + 0.028, top + v, 0.042, ("#d8437f", "#f2c12c")[n % 2], "#f7efc4", 5, a=90)
            n += 1
    it.rect_symbol(True)
    return let(it, {"fabric": {felt, dark}}, {"fabric": "fabric"})


def ladder_boxes() -> V:
    it = B("planter_boxes_ladder_frame", "Three cascading planter boxes on a ladder frame", (0.8, 0.85, 1.35), "outdoor", [*BED_ROOMS, "balcony"],
           ["tiered planter", "vertical planter", "plant stand", "ladder shelf", "small space", "strawberries"])
    for sx in (-1, 1):
        it.side(band([(0.4, 0), (-0.32, 1.32)], 0.05), sx * 0.375, 0.035, WOOD2, finish="wood")
        it.side(band([(-0.4, 0), (-0.25, 1.24)], 0.04), sx * 0.342, 0.028, shade(WOOD, 0.85), finish="wood")
        it.side(band([(-0.36, 0.3), (0.21, 0.3)], 0.03), sx * 0.342, 0.024, shade(WOOD, 0.85), finish="wood")
    n = 0
    for k, (y, z) in enumerate(((0.12, 0.25), (0.5, 0.04), (0.88, -0.17))):
        o = rect(0.71, 0.24, 0, z + 0.02)
        it.wall(o, 0.022, y, 0.17, WOOD, finish="wood")
        it.box(0, z + 0.142, 0.71, 0.004, y + 0.082, 0.006, "#6b4c30")
        it.box(0, z + 0.02, 0.69, 0.22, y + 0.012, 0.138, SOIL, top=SOIL_TOP)
        top = y + 0.15
        if k == 0:
            for i in range(3):
                lettuce(it, -0.22 + 0.22 * i, z + 0.02, top, 0.105, ("#6fae3f", "#8cc653") if i % 2 else ("#8a3f4d", "#a8525f"))
        elif k == 1:
            for i in range(3):
                x = -0.22 + 0.22 * i
                strawberry(it, x, z, top, 0.2, 90, 0, leaves=2)
                for s in (-1, 1):
                    it.lathe(x + 0.015 * s, z + 0.16, 0.03, y + 0.112 - 0.012 * s, 0.038, "#d3202e", [(0, 0), (0.5, 0.16), (1, 0.65), (0.8, 0.95), (0, 1)])
                it.stem(x, z, 90, [(0, top), (0.1, top + 0.045), (0.155, top + 0.02), (0.158, y + 0.15)], 0.005, 0.005, STALK)
        else:  # trailing flowers
            for i in range(4):
                x = -0.255 + 0.17 * i
                it.level(x, z + 0.03, top + 0.035, 5, 0.11, 0.6, GREEN[i % 2])
                it.rod(x, z + 0.03, 0.06, top - 0.01, 0.045, CORE)
                it.flower(x, z + 0.04, top + 0.043, 0.045, "#f7f3ea" if i % 2 else "#d8437f", None, 5, wide=0.95)
                n += 1
            for i in range(3):
                trail(it, -0.2 + 0.2 * i, z + 0.147, top + 0.035, 0.2 - 0.04 * (i % 2), 0.08, GREEN[1])
    it.rect_symbol(False)
    return bed(it)


def potato_bag() -> V:
    it = B("potato_grow_bag_flap", "Potato grow bag with a harvest flap", (0.62, 0.62, 0.95), "outdoor", [*BED_ROOMS, "balcony"],
           ["planting bag", "fabric pot", "patio potatoes", "spuds", "small space", "container"])
    bag, trim = "#5e7253", "#3d4a37"
    h = 0.42
    it.lathe(0, 0, 0.46, 0, h, bag, [(0, 0), (0.95, 0), (1, 0.12), (0.98, 0.5), (1, 1), (0.93, 1), (0.92, 0.93), (0, 0.93)], finish="fabric")
    it.lathe(0, 0, 0.475, h - 0.035, 0.03, trim, [(0.95, 0), (1, 0.1), (1, 0.9), (0.95, 1)])
    it.rod(0, 0, 0.42, h - 0.05, 0.03, SOIL, top=SOIL_TOP)
    # the open window at the front: soil and potatoes behind it, the flap folded down
    zf = 0.217
    it.box(0, zf, 0.25, 0.02, 0.075, 0.245, trim)
    it.box(0, zf + 0.005, 0.205, 0.02, 0.1, 0.2, "#38281c")
    spots = [(-0.06, 0.125, 0.075), (0.03, 0.115, 0.085), (0.068, 0.18, 0.06), (-0.03, 0.185, 0.075), (0.02, 0.24, 0.06), (-0.075, 0.235, 0.05)]
    for i, (x, y, d) in enumerate(spots):
        it.p("sphere", x, zf + 0.014, d, 0.05, y - d * 0.36, d * 0.72, ("#d3ab6b", "#c79a58", "#dcb87c")[i % 3])
    it.side([(zf + 0.008, 0.085), (zf + 0.03, 0.09), (zf + 0.1, 0.012), (zf + 0.1, 0.0), (zf + 0.085, 0.0)], 0, 0.235, bag, finish="fabric")
    for i, (x, z, d) in enumerate(((0.1, 0.28, 0.075), (0.18, 0.24, 0.065), (0.2, 0.31, 0.06))):
        it.p("sphere", -x if i == 2 else x + 0.06, z, d, d * 0.8, 0, d * 0.7, ("#d3ab6b", "#c79a58", "#dcb87c")[i], rot=40 * i)
    for sx in (-1, 1):
        it.side(band([(-0.05, 0.37), (-0.05, 0.28), (0.0, 0.25), (0.05, 0.28), (0.05, 0.37)], 0.022), sx * 0.232, 0.012, trim)
    y = h - 0.03
    n = 0
    for i in range(6):
        a = 60 * i + 15
        x, z = pol(0.09 if i % 2 else 0.05, a)
        hh = 0.36 if i % 2 else 0.44
        it.stem(x, z, a, [(0, y), (0.02, y + hh * 0.5), (0.05, y + hh)], 0.013, 0.008, "#6f9a45")
        for k, f in enumerate((0.45, 0.72, 0.98)):
            sx, sz = pol(0.045 * f * f, a)
            it.leaf(x + sx, z + sz, a + (-55, 60, 5)[k], [(0.0, y + hh * f - 0.01), (0.07, y + hh * f + 0.03), (0.14, y + hh * f + 0.02), (0.19, y + hh * f - 0.03)], 0.15, [(0, 0.12), (0.18, 0.2), (0.28, 0.75), (0.36, 0.35), (0.48, 1), (0.58, 0.45), (0.68, 1), (0.88, 0.75), (1, 0.12)], ("#3f7a3c", "#548f46")[n % 2], 0.007)
            n += 1
        if i % 2 == 0:
            dx, dz = pol(0.05, a)
            it.flower(x + dx, z + dz, y + hh - 0.002, 0.052, "#f4effa", "#f1c62e", 5)
    it.circle_symbol()
    return let(it, {"fabric": {bag}}, {"fabric": "fabric"})


def saddle_planter() -> V:
    it = B("saddle_planter_low_wall", "Saddle planter that straddles a low wall", (0.9, 0.62, 0.95), "outdoor", ["garden", "terrace", "balcony"],
           ["wall planter", "straddle planter", "over-wall planter", "garden wall", "railing planter", "brick wall"])
    # a piece of brick wall under it
    for k in range(6):
        c = (BRICK, BRICK2)[k % 2]
        it.box(0, 0, 0.9 - 0.002 * (k % 2), 0.215 - 0.004 * (k % 2), 0.0775 * k, 0.0735, c)
        it.box(0, 0, 0.89, 0.205, 0.0775 * k + 0.0735, 0.004, "#cfc6b8")
        for i in range(4 if k in (0, 2, 4) else 0):
            it.box(-0.3375 + 0.225 * i, 0, 0.006, 0.2162, 0.0775 * k, 0.0735, "#cfc6b8")
    it.box(0, 0, 0.9, 0.25, 0.465, 0.04, "#b7ae9f")  # coping
    c = "#4f6f73"
    # the planter: a pouch on either side joined over the coping
    for sz in (-1, 1):
        it.side([(sz * 0.132, 0.3), (sz * 0.22, 0.3), (sz * 0.3, 0.65), (sz * 0.132, 0.65)], 0, 0.6, c)
        it.box(0, sz * 0.305, 0.63, 0.022, 0.635, 0.03, shade(c, 0.88))
    it.box(0, 0, 0.6, 0.266, 0.507, 0.143, c)
    for sx in (-1, 1):
        it.box(sx * 0.309, 0, 0.022, 0.632, 0.635, 0.03, shade(c, 0.88))
    it.box(0, 0, 0.592, 0.588, 0.646, 0.006, SOIL, top=SOIL_TOP)
    y = 0.65
    for i, (x, z) in enumerate(((-0.17, 0.17), (0.17, 0.17), (0.0, -0.16))):
        petunias(it, x, z, y, 0.15, (["#8a55c4", "#a678dc"], ["#d8437f", "#ef8bb4"], ["#f7f3ea"])[i], 4, 0.09)
    it.bush(0.0, 0.0, y - 0.02, 0.1, 0.24, 5, 0.12, 0.5, ("#7c9a7d", "#9db497"), leaves=4, core=0.85, core_c="#5a765c", low=0.0)
    for i in range(3):
        trail(it, -0.22 + 0.21 * i, 0.32, 0.68, 0.24 - 0.05 * (i % 2), 0.09, ("#6f9a5e", "#8cb876")[i % 2])
    it.rect_symbol(False)
    return let(it, {"pot": {c, shade(c, 0.88)}}, {"pot": "pot"})


def spilling_urn() -> V:
    it = B("terracotta_urn_spilling_flowers", "Spilling terracotta urn with trailing flowers", (1.5, 1.1, 0.5), "outdoor", ["garden", "terrace"],
           ["spilled flower pot", "tipped pot", "amphora", "flower bed", "mediterranean", "border feature"])
    c = TERRACOTTA
    a = 30  # the mouth looks this way
    ux, uz = pol(1, a)
    d, ln = 0.44, 0.62
    # the urn lies on its side, half its belly on the ground
    ox, oz = -0.4 + ux * 0.0, -0.22

    def on(u: float) -> P2:
        return ox + ux * u, oz + uz * u

    rot = round((a - 90) % 360, 1)
    prof = [(0, 0.34), (0.05, 0.4), (0.2, 0.78), (0.42, 1), (0.62, 0.9), (0.8, 0.58), (0.88, 0.52), (0.95, 0.66), (1, 0.7)]
    it.p("shell", *on(0), d, ln, 0, d, c, side=[[u, round(0.5 - v / 2, 3), round(0.5 + v / 2, 3)] for u, v in prof], plan=[[u, v] for u, v in prof], round=0.5, rot=rot)
    for u, v in ((0.3, 0.93), (0.56, 0.97)):  # raised bands
        it.p("shell", *on((u - 0.5) * ln), d * v + 0.012, 0.03, d / 2 * (1 - v) - 0.006, d * v + 0.012, shade(c, 0.88), side=[[0, 0, 1], [1, 0, 1]], round=0.5, rot=rot)
    mouth = d * 0.6
    it.p("shell", *on(ln / 2 - 0.004), mouth, 0.02, (d - mouth) / 2, mouth, SOIL, side=[[0, 0, 1], [1, 0, 1]], round=0.5, rot=rot)
    for s in (-1, 1):  # handles
        p0 = on(0.03)
        nx, nz = pol(1, a + 90 * s)
        it.plate([(p0[0] + ux * u + nx * v, p0[1] + uz * u + nz * v) for u, v in band([(0.0, 0.19), (0.06, 0.25), (0.15, 0.24), (0.2, 0.15), (0.215, 0.1)], 0.026)], d / 2 - 0.013, 0.026, shade(c, 0.92))
    # the flowers pour out of the mouth and spread over the ground
    m = on(ln / 2)
    it.p("shell", m[0] + ux * 0.1, m[1] + uz * 0.1, 0.26, 0.28, 0, 0.29, "#3a6f38", side=[[0, 0.3, 1], [0.3, 0.1, 0.85], [0.7, 0, 0.45], [1, 0, 0.12]], plan=[[0, 0.7], [0.5, 0.9], [1, 1]], round=0.45, rot=rot)
    flow = [(0.02, 0.1), (0.2, 0.17), (0.42, 0.25), (0.62, 0.3), (0.8, 0.24), (0.92, 0.12)]
    left = [(m[0] + ux * u - uz * w, m[1] + uz * u + ux * w) for u, w in flow]
    right = [(m[0] + ux * u + uz * w * 0.9, m[1] + uz * u - ux * w * 0.9) for u, w in flow]
    it.plate(left + right[::-1], 0, 0.035, "#3a6f38")
    r = it.r
    cols = ["#8a55c4", "#d8437f", "#a678dc", "#ef8bb4", "#f7f3ea"]
    for i in range(12):
        u = 0.16 + 0.72 * i / 11
        w = 0.24 * math.sin(math.pi * min(1, u * 0.95)) * (1 if i % 2 else -1) * r.uniform(0.5, 1)
        it.level(m[0] + ux * u - uz * w, m[1] + uz * u + ux * w, 0.034 + 0.003 * (i % 3) + max(0, 0.1 - u * 0.3), 5, 0.11, 0.6, GREEN[i % 2])
    for i in range(27):
        u = 0.0 + 0.92 * i / 26
        spread = 0.07 + 0.2 * math.sin(math.pi * min(1, u * 0.9))
        w = spread * ((i * 0.618) % 1 * 2 - 1)
        yy = 0.043 + max(0, 0.235 - u * 0.95)
        if u < 0.25:
            w *= 0.75
        it.flower(m[0] + ux * u - uz * w, m[1] + uz * u + ux * w, yy, 0.056, cols[i % 5], None, 5, wide=0.95)
    it.rect_symbol(False)
    return let(it, {"pot": {c, shade(c, 0.88), shade(c, 0.92)}}, {"pot": "pot"})


def balcony_corner() -> V:
    it = B("balcony_corner_planter_fan_trellis", "Balcony corner planter with a fan trellis", (0.6, 0.6, 1.6), "outdoor", ["balcony", "terrace", "garden", "porch"],
           ["climbing plants", "small space", "jasmine", "privacy", "patio", "climber"])
    o = [(-0.3, -0.3), (0.3, -0.3), (0.3, -0.02), (-0.02, 0.3), (-0.3, 0.3)]
    it.boards(o, 0.03, 0.4, 4, cap=0.055)
    y = 0.375
    it.soil(o, y, 0.015)
    # the fan stands across the corner, looking to the front right
    bx, bz = -0.13, -0.13
    k = -45
    dirs = pol(1, k)
    for i in range(5):
        s = (i - 2) / 2
        it.up(band([(0.045 * s, y - 0.1), (0.07 * s, 0.62), (0.32 * s, 1.56 - 0.1 * s * s)], 0.018), bx, bz, k, 0.014, WOOD, finish="wood")
    for yy, hw in ((0.62, 0.09), (0.95, 0.185), (1.28, 0.27)):
        it.up([(-hw, yy), (hw, yy), (hw, yy + 0.022), (-hw, yy + 0.022)], bx - dirs[1] * 0.011, bz + dirs[0] * 0.011, k, 0.012, WOOD2, finish="wood")
    fx, fz = pol(0.013, 45)
    n = 0
    for s in (-1, 1):
        line = [(0.03 * s, y - 0.01), (0.1 * s, 0.6), (0.02 * s, 0.82), (0.17 * s, 1.05), (0.08 * s, 1.25), (0.24 * s, 1.46)]
        it.up(band(line, 0.014, 0.008), bx + fx, bz + fz, k, 0.014, "#6b7a45")
        for f in (0.18, 0.34, 0.5, 0.64, 0.78, 0.92):
            u, v = along(line, f)
            x, z = pol(u, k)
            gx, gz = pol(0.017 + 0.006 * (n % 2), 45)
            it.upright(bx + x + gx, bz + z + gz, v, 45, 4, 0.12, 0.5, GREEN[n % 2])
            if n % 3 != 2:
                hx, hz = pol(0.028, 45)
                ox2, oz2 = pol(u + 0.038 * (1 if n % 2 else -1), k)
                it.flower(bx + ox2 + hx, bz + oz2 + hz, v + 0.03, 0.036, "#fbf8f0", "#f1d35a", 5, a=45)
            n += 1
    for i, (x, z) in enumerate(((0.16, -0.14), (-0.14, 0.16), (0.07, 0.07))):
        petunias(it, x, z, y, 0.085, (["#d8437f", "#ef8bb4"], ["#8a55c4", "#a678dc"], ["#f2c12c"])[i], 3, 0.05)
    outline_symbol(it, o)
    return bed(it)


def bed_items() -> list[Item]:
    return [f() for f in (
        bed_corner_l, bed_u, bed_keyhole, bed_terraces, bed_tree_ring, bed_triangle, bed_semicircle, bed_star, bed_curved, bed_honeycomb,
        bed_mesh_hoops, bed_accessible, bed_wicking, bed_glazed_lid, bed_square_foot, bench_planters, bed_back_panel, bed_wire_cage, bed_worm_tower, planter_castors,
        herb_spiral, strawberry_tower, half_barrel, belfast_sink, felt_pockets, ladder_boxes, potato_bag, saddle_planter, spilling_urn, balcony_corner)]


def growing_items() -> list[Item]:
    return bed_items() + crop_items()


if __name__ == "__main__":
    for item in growing_items():
        data = item.data()
        print(f"{len(data['parts']):3} {data['size']} {item.id}")
