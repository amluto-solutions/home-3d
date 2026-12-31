"""Trees, hedges, topiary and the orchard: our own low-poly designs.

`tree_items()` gives the garden trees, living screens and statement shapes for amluto.outdoor-plants (group "plant"),
`orchard_items()` the fruit and nut trees, row equipment, sensors and harvest gear for amluto.garden-kitchen.

A tree is a tapered trunk, limbs cut as curved outlines (`limb`) and a crown of overlapping leaf masses (`crown`), dark
below and light on top. `skin` finds the crown's surface, so that fruit and flowers sit on it and never float.
"""

from __future__ import annotations

import math
import random

from pack_builder import Item

TAU = 2 * math.pi
BARK, BARK_D, BARK_GREY = "#6a5140", "#54402f", "#8b857a"
G1, G2, G3 = "#2f6632", "#3f7f3b", "#58994a"
GREENS = (G1, G2, G3)
STEEL, STEEL_D, BLACK, TIMBER, TIMBER_D = "#b9bdc2", "#8b9198", "#2c2f33", "#a5814f", "#86663c"
SOIL, MULCH = "#4a3626", "#5b4029"
BLOSSOM = "#fbf4f3"


def spread(n: int, r: float, off: float = 0.0):
    for i in range(n):
        a = off + TAU * i / n
        yield a, r * math.cos(a), r * math.sin(a)


class T(Item):
    """An item measured in metres that grows to hold its parts, turned ones by their turned reach."""

    fit = True

    def __init__(self, item_id: str, name: str, group: str, tags: list[str], rooms: tuple[str, ...] = ("garden",), **meta) -> None:
        super().__init__(item_id, name, (0.01, 0.01, 0.01), group)
        self.meta = {"room": list(rooms), "tags": tags, **meta}
        self.r = random.Random(item_id)
        self.blobs: list[tuple[float, ...]] = []

    def _refit(self) -> None:
        half_w = half_d = top = 0.0
        for part, _s, cx, cz, w, d, y, h, tx, tz, tw, td in self._raw:
            if y < -1e-6:
                raise SystemExit(f"{self.id}: a part reaches below the floor")
            a = math.radians(part.get("rot", 0))
            ca, sa = abs(math.cos(a)), abs(math.sin(a))
            ew, ed = w * ca + d * sa, w * sa + d * ca
            half_w, half_d, top = max(half_w, abs(cx) + ew / 2, w / 2), max(half_d, abs(cz) + ed / 2, d / 2), max(top, y + h)
            if tx is not None:
                half_w, half_d = max(half_w, abs(tx) + (tw or w) / 2), max(half_d, abs(tz) + (td or d) / 2)
        self.W, self.D, self.H = (max(self.meta.get("_w", 0), round(2 * half_w, 3)), round(2 * half_d, 3), round(top, 3))
        self.meta.pop("_w", None)
        W, D, H = self.W, self.D, self.H

        def f(v: float) -> float:
            return round(v, 5)

        for part, shape, cx, cz, w, d, y, h, tx, tz, tw, td in self._raw:
            part.update(x=f(cx / W), z=f(cz / D), w=f(min(1, max(0.001, w / W))), d=f(min(1, max(0.001, d / D))), y=f(y / H), h=f(min(1, max(0.001, h / H))))
            if shape == "loft":
                part.update(tx=f((cx if tx is None else tx) / W), tz=f((cz if tz is None else tz) / D),
                            tw=f(min(1, max(0.001, (w if tw is None else tw) / W))), td=f(min(1, max(0.001, (d if td is None else td) / D))))

    # ---- plain shapes
    def ball(self, x: float, y: float, z: float, w: float, h: float, c: str, d: float | None = None, **k) -> None:
        """A ball with its centre at (x, y, z)."""
        self.sphere(x, z, w, d or w, y - h / 2, h, c, **k)

    def post(self, x: float, z: float, dia: float, y: float, h: float, c: str, **k) -> None:
        self.cyl(x, z, dia, dia, y, h, c, **k)

    def rod_x(self, x: float, y: float, z: float, length: float, dia: float, c: str, **k) -> None:
        self.cyl(x, z, length, dia, y - dia / 2, dia, c, axis="x", **k)

    def rod_z(self, x: float, y: float, z: float, length: float, dia: float, c: str, **k) -> None:
        self.cyl(x, z, dia, length, y - dia / 2, dia, c, axis="z", **k)

    def lathe(self, x: float, z: float, w: float, y: float, h: float, c: str, profile: list, d: float | None = None, **k) -> None:
        self.p("lathe", x, z, w, d or w, y, h, c, profile=[[round(a, 3), round(b, 3)] for a, b in profile], **k)

    def rib(self, a: tuple[float, float, float], b: tuple[float, float, float], t0: float, t1: float, c: str) -> None:
        """A straight slanted bar between two points (x, y, z) of different height."""
        (x0, y0, z0), (x1, y1, z1) = sorted((a, b), key=lambda q: q[1])
        if a[1] > b[1]:
            t0, t1 = t1, t0
        self.p("loft", x0, z0, t0, t0, y0, y1 - y0, c, tx=x1, tz=z1, tw=t1, td=t1)

    # ---- outlines
    def plate(self, x: float, z: float, phi: float, pts: list[tuple[float, float]], across: float, c: str, **k) -> None:
        """An upright outline of (r, y) points, r along the direction `phi` from (x, z), `across` thick."""
        rs, ys = [q[0] for q in pts], [q[1] for q in pts]
        r0, r1, y0, y1 = min(rs), max(rs), min(ys), max(ys)
        sr, sy, mr, my = r1 - r0, y1 - y0, (r0 + r1) / 2, (y0 + y1) / 2
        fr = [[round((r - mr) / sr, 4), round((y - my) / sy, 4)] for r, y in pts]
        deg = round((math.degrees(phi) + 180) % 360 - 180, 2)
        if deg:
            k["rot"] = deg
        self.p("poly", x + mr * math.cos(phi), z + mr * math.sin(phi), sr, across, y0, sy, c, axis="z", pts=fr, **k)

    def flat(self, pts: list[tuple[float, float]], y: float, thick: float, c: str, **k) -> None:
        """A lying outline of (x, z) points."""
        xs, zs = [q[0] for q in pts], [q[1] for q in pts]
        x0, x1, z0, z1 = min(xs), max(xs), min(zs), max(zs)
        fr = [[round((x - (x0 + x1) / 2) / (x1 - x0), 4), round((z - (z0 + z1) / 2) / (z1 - z0), 4)] for x, z in pts]
        self.p("poly", (x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0, y, thick, c, axis="y", pts=fr, **k)

    def limb(self, x: float, z: float, phi: float, line: list[tuple[float, float]], t0: float, t1: float, c: str, across: float | None = None, **k) -> None:
        """A branch along the (r, y) points of `line`, `t0` thick at its start and `t1` at its end."""
        up, down, n = [], [], len(line)
        for i, (r, y) in enumerate(line):
            a, b = line[max(i - 1, 0)], line[min(i + 1, n - 1)]
            dr, dy = b[0] - a[0], b[1] - a[1]
            ln, t = math.hypot(dr, dy) or 1, (t0 + (t1 - t0) * i / (n - 1)) / 2
            up.append((r - dy / ln * t, y + dr / ln * t))
            down.append((r + dy / ln * t, y - dr / ln * t))
        self.plate(x, z, phi, [(r, max(0.0, y)) for r, y in up + down[::-1]], across or (t0 * 0.7 + t1 * 0.3), c, **k)

    def trunk(self, dia: float, h: float, c: str = BARK, x: float = 0, z: float = 0, flare: float = 1.5, top: float = 0.75) -> None:
        self.lathe(x, z, dia * flare, 0, h, c, [[1, 0], [0.8, 0.05], [1 / flare, 0.2], [(1 + top) / 2 / flare, 0.65], [top / flare, 1], [0, 1]])

    # ---- crowns
    def blob(self, x: float, y: float, z: float, w: float, h: float, c: str, d: float | None = None, rot: float = 0) -> None:
        self.blobs.append((x, y, z, w / 2, h / 2, (d or w) / 2, math.radians(rot)))
        self.ball(x, y, z, w, h, c, d, **({"rot": round(rot, 1)} if rot else {}))

    def crown(self, at: tuple[float, float, float], r: tuple[float, float, float], n: int, s: float, cols: tuple[str, str, str] = GREENS,
              low: float = -0.75, flat: float = 0.8, core: float = 0.72, off: float = 0.4) -> None:
        """`n` leaf masses about `s` wide over an ellipsoid (centre `at`, half axes `r` = across, up, deep)."""
        x, y, z = at
        if core:
            self.blob(x, y, z, 2 * r[0] * core, 2 * r[1] * core, cols[0], 2 * r[2] * core)
        for i in range(n):
            e = low + (0.97 - low) * (i + 0.5) / n
            a = off + i * 2.39996
            q, w = math.sqrt(1 - e * e), s * self.r.uniform(0.78, 1.25)
            shade = 0 if e < -0.25 else 1 if e < 0.45 else 2
            if self.r.random() < 0.28:
                shade = 1
            self.blob(x + (r[0] - w * 0.42) * q * math.cos(a), y + (r[1] - w * flat * 0.42) * e, z + (r[2] - w * 0.42) * q * math.sin(a), w * self.r.uniform(1.0, 1.2),
                      w * flat * self.r.uniform(0.9, 1.15), cols[shade], w * self.r.uniform(0.8, 1.0), self.r.uniform(0, 180))

    def skin(self, at: tuple[float, float, float], v: tuple[float, float, float], sink: float = 0.0) -> tuple[float, float, float]:
        """Where the crown ends on the way from `at` in the direction `v`, `sink` metres back inside."""
        ln = math.sqrt(sum(q * q for q in v))
        v = tuple(q / ln for q in v)
        far = 0.0
        for bx, by, bz, rx, ry, rz, t in self.blobs:
            ct, st, ox, oz = math.cos(t), math.sin(t), at[0] - bx, at[2] - bz
            o = ((ox * ct + oz * st) / rx, (at[1] - by) / ry, (oz * ct - ox * st) / rz)
            u = ((v[0] * ct + v[2] * st) / rx, v[1] / ry, (v[2] * ct - v[0] * st) / rz)
            a, b, c = sum(q * q for q in u), sum(p * q for p, q in zip(o, u, strict=True)), sum(q * q for q in o) - 1
            if b * b - a * c > 0:
                far = max(far, (-b + math.sqrt(b * b - a * c)) / a)
        far -= sink
        return at[0] + v[0] * far, at[1] + v[1] * far, at[2] + v[2] * far

    def under(self, x: float, z: float) -> float | None:
        """The crown's underside above the point (x, z)."""
        low = None
        for bx, by, bz, rx, ry, rz, t in self.blobs:
            ox, oz = x - bx, z - bz
            s = ((ox * math.cos(t) + oz * math.sin(t)) / rx) ** 2 + ((oz * math.cos(t) - ox * math.sin(t)) / rz) ** 2
            if s < 0.92:
                y = by - ry * math.sqrt(1 - s)
                low = y if low is None else min(low, y)
        return low

    def frond(self, x: float, z: float, phi: float, line: list[tuple[float, float]], wide: float, thick: float, c: str, plan: list | None = None) -> None:
        """A thin leaf that arches along the (r, y) points of `line` (r grows), widest behind its middle."""
        r0, r1 = line[0][0], line[-1][0]
        y0, y1 = min(q[1] for q in line) - thick / 2, max(q[1] for q in line) + thick / 2
        side = [[round((r - r0) / (r1 - r0), 4), round((y - thick / 2 - y0) / (y1 - y0), 4), round((y + thick / 2 - y0) / (y1 - y0), 4)] for r, y in line]
        m = (r0 + r1) / 2
        self.p("shell", x + m * math.cos(phi), z + m * math.sin(phi), wide, r1 - r0, y0, y1 - y0, c, side=side,
               plan=plan or [[0, 0.25], [0.3, 1], [0.6, 0.85], [1, 0.1]], round=0.3, rot=round((math.degrees(phi) - 90 + 180) % 360 - 180, 1))

    def curtain(self, x: float, z: float, phi: float, w: float, top: float, end: float, teeth: int, thick: float, c: str) -> None:
        """Hanging twigs side by side: a strip whose lower half is cut into `teeth` long points."""
        pts = [(-w * 0.28, top), (w * 0.28, top), (w * 0.5, top - (top - end) * 0.25)]
        for k in range(teeth):
            pts.append((w * (0.5 - (k + 0.5) / teeth), end + (top - end) * self.r.uniform(0, 0.16)))
            if k < teeth - 1:
                pts.append((w * (0.5 - (k + 1) / teeth), end + (top - end) * self.r.uniform(0.42, 0.65)))
        pts.append((-w * 0.5, top - (top - end) * 0.25))
        self.plate(x, z, phi, pts, thick, c)

    def spots(self, at: tuple[float, float, float], n: int, low: float = -0.5, high: float = 0.7, sink: float = 0.0, off: float = 0.9):
        """`n` places spread over the crown's surface."""
        for i in range(n):
            e = low + (high - low) * ((i * 0.618) % 1)
            a = off + i * TAU / n + self.r.uniform(-0.12, 0.12)
            q = math.sqrt(1 - e * e)
            yield self.skin(at, (q * math.cos(a), e, q * math.sin(a)), sink)

    def tree_symbol(self, trunk: float = 0.06) -> None:
        """A wavy crown from above and its trunk."""
        s = [{"shape": "circle", "x": round(0.27 * math.cos(a), 3), "z": round(0.27 * math.sin(a), 3), "r": 0.22} for a, _x, _z in spread(6, 1)]
        self.symbol = [{"shape": "circle", "x": 0, "z": 0, "r": 0.49}, *s, {"shape": "circle", "x": 0, "z": 0, "r": trunk}]

    def row_symbol(self, posts: int = 4) -> None:
        self.symbol = [{"shape": "rect", "x": 0, "z": 0, "w": 1, "d": 1, "fill": True},
                       *({"shape": "circle", "x": round(-0.5 + (i + 0.5) / posts, 3), "z": 0, "r": 0.28} for i in range(posts))]


def plant(item_id: str, name: str, tags: list[str], rooms: tuple[str, ...] = ("garden",), **meta) -> T:
    return T(item_id, name, "plant", tags, rooms, **meta)


def finish(it: T, roles: dict[str, tuple[tuple[str, ...], str]]) -> T:
    """Colour rows for the item panel: role -> (its colours, the row's name)."""
    for part in it.parts:
        for role, (cols, _n) in roles.items():
            if part["color"] in cols:
                part["finish"] = role
    it.meta["role_names"] = {role: n for role, (_c, n) in roles.items()}
    return it


def limbs(it: T, n: int, y: float, reach: float, rise: float, t: float, c: str, off: float = 0.3, bow: float = 0.25) -> None:
    """`n` limbs that leave the trunk at `y`, go out by `reach` and up by `rise`."""
    for i in range(n):
        a = off + TAU * i / n + it.r.uniform(-0.15, 0.15)
        q = it.r.uniform(0.88, 1.12)
        it.limb(0, 0, a, [(0, y - t * 0.6), (reach * 0.35 * q, y + rise * (0.35 - bow * 0.3)), (reach * 0.7 * q, y + rise * (0.7 - bow * 0.2)), (reach * q, y + rise)], t, t * 0.45, c)


# =============================================================================================== 151-160 garden trees

def rowan() -> T:
    it = plant("rowan_tree", "Rowan with berry clusters", ["mountain ash", "sorbus", "tree", "autumn", "birds"])
    it.trunk(0.17, 2.6, "#857b70")
    limbs(it, 5, 1.75, 0.9, 1.3, 0.09, "#857b70")
    c = (0, 3.75, 0)
    it.crown(c, (1.55, 1.75, 1.55), 24, 1.05, ("#3d6b33", "#54853b", "#7a9c45"))
    for i, (x, y, z) in enumerate(it.spots(c, 24, -0.6, 0.75, 0.03)):
        it.lathe(x, z, 0.4, y - 0.18, 0.3, "#d8341c" if i % 3 else "#ee5a22", [[0, 0], [0.55, 0.05], [0.5, 0.22], [0.95, 0.3], [0.8, 0.52], [1, 0.62], [0.6, 0.85], [0, 1]])
    it.tree_symbol(0.03)
    return it


def weeping_willow() -> T:
    it = plant("weeping_willow", "Weeping willow with a low canopy", ["salix", "tree", "pond", "waterside", "drooping"])
    it.trunk(0.5, 2.9, "#7a6a53", flare=1.6)
    for i in range(6):
        a = 0.2 + TAU * i / 6
        it.limb(0, 0, a, [(0, 2.1), (0.6, 3.3), (1.35, 4.1), (2.1, 4.25)], 0.26, 0.09, "#7a6a53")
    c = (0, 4.3, 0)
    cols = ("#6f8f35", "#87a63f", "#a3bd4f")
    it.crown(c, (2.5, 1.25, 2.5), 13, 1.75, cols, low=0.02, flat=0.62, core=0.8)
    for n, r0, lo in ((27, 2.72, 0.3), (11, 1.9, 0.9)):
        for i in range(n):
            a = 0.05 + TAU * i / n
            q = r0 + it.r.uniform(-0.3, 0.25)
            front = abs(math.atan2(math.sin(a - 1.2), math.cos(a - 1.2)))
            end = max(lo + it.r.uniform(0, 0.7), 2.5 - 2.2 * front)  # open in front, so that the trunk shows
            while (it.under(q * math.cos(a), q * math.sin(a)) or 9) > 4.35 - 0.12:
                q *= 0.97
            it.curtain(q * math.cos(a), q * math.sin(a), a + math.pi / 2 + it.r.uniform(-0.25, 0.25), TAU * r0 / n * 1.12, 4.35, end, 3, 0.08, cols[(i * 2 + i // 3) % 3])
    it.tree_symbol(0.05)
    return it


def oak() -> T:
    it = plant("english_oak", "Mature English oak with a forked trunk", ["quercus", "tree", "acorn", "woodland", "large"])
    b = "#6b5a48"
    it.trunk(0.85, 2.0, b, flare=1.7, top=0.95)
    for a, reach, top in ((0.35, 1.5, 4.6), (math.pi + 0.15, 1.6, 4.4)):
        it.limb(0, 0, a, [(0.05, 1.5), (0.5, 2.5), (0.95, 3.4), (reach, top)], 0.62, 0.3, b)
    for a, r0, y0, r1, y1 in ((0.95, 0.4, 2.4, 2.9, 3.9), (2.3, 0.4, 2.3, 2.9, 4.1), (3.7, 0.4, 2.4, 2.8, 3.9), (5.4, 0.4, 2.3, 2.9, 4.0), (1.65, 0.1, 2.0, 2.2, 4.4)):
        it.limb(0, 0, a, [(r0 * 0.3, y0 - 0.5), (r0 + 0.5, y0 + 0.35), ((r0 + r1) / 2 + 0.2, (y0 + y1) / 2 - 0.05), (r1, y1)], 0.3, 0.12, b)
    c = (0, 5.4, 0)
    it.crown(c, (4.1, 2.75, 4.1), 40, 2.3, ("#35602b", "#4a7a33", "#66923f"), low=-0.5, flat=0.72, core=0.75)
    it.tree_symbol(0.07)
    return it


def copper_beech() -> T:
    it = plant("copper_beech", "Copper beech tree", ["fagus", "purple", "large", "dark red"])
    b = "#8d8a86"
    it.trunk(0.6, 3.2, b, flare=1.6)
    limbs(it, 6, 1.7, 2.1, 1.9, 0.24, b)
    c = (0, 5.0, 0)
    cols = ("#47202b", "#5d2a34", "#763739")
    it.crown(c, (3.2, 3.4, 3.2), 42, 1.95, cols, low=-0.85, flat=0.85, core=0.8)
    it.blob(0.1, 7.7, 0.1, 2.3, 1.9, cols[1])
    it.tree_symbol(0.06)
    return finish(it, {"plant": (cols, "plant")})


def london_plane() -> T:
    it = plant("london_plane", "London plane with mottled bark", ["platanus", "street tree", "park", "seed balls", "peeling bark"])
    b = "#8a8468"
    it.trunk(0.62, 3.9, b, flare=1.35, top=0.8)
    limbs(it, 5, 3.3, 1.8, 2.0, 0.28, b)
    tones = ("#d9d0a4", "#6d6a50", "#b9b184", "#efe8c4")
    for i in range(20):
        y = 0.45 + 2.75 * i / 19
        a = i * 2.39996 + 0.5
        rad = 0.31 * (1 - 0.1 * y / 3.9) * (1.12 if y < 0.6 else 1.0) - 0.035
        w = it.r.uniform(0.22, 0.34)
        it.sphere(rad * math.cos(a), rad * math.sin(a), 0.12, w, y - 0.17, it.r.uniform(0.3, 0.48), tones[i % 4], rot=round(math.degrees(a) % 360, 1))
    c = (0, 6.3, 0)
    it.crown(c, (3.1, 2.7, 3.1), 23, 2.05, ("#48752f", "#5f8f3a", "#7fae4a"), low=-0.7, flat=0.8, core=0.8)
    for x, y, z in it.spots(c, 8, -0.62, -0.25, 0.1):
        it.lathe(x, z, 0.17, y - 0.5, 0.55, "#9a8147", [[0, 0], [0.7, 0.05], [1, 0.16], [0.7, 0.28], [0.12, 0.32], [0.12, 1], [0, 1]])
    it.tree_symbol(0.05)
    return it


def eucalyptus() -> T:
    it = plant("eucalyptus_tree", "Eucalyptus with blue-grey foliage", ["gum tree", "cider gum", "evergreen", "silver", "tree"])
    b, tan = "#d6cdbd", "#a98a68"
    it.trunk(0.26, 4.2, b, flare=1.4, top=0.7)
    for i, (y, a) in enumerate(((0.5, 0.8), (1.0, 2.6), (1.6, 0.2), (2.2, 1.6), (2.8, 3.4))):
        rad = 0.115 - 0.008 * i
        it.sphere(rad * math.cos(a), rad * math.sin(a), 0.07, 0.17, y, 0.6, tan, rot=round(math.degrees(a), 1))
    cols = ("#6f9296", "#86a9ab", "#a5c1bf")
    ends = [(0.5, 0.95, 3.2), (2.2, 1.05, 3.6), (4.0, 1.1, 3.3), (5.4, 1.0, 4.1), (1.3, 0.75, 4.9), (3.1, 0.8, 5.1), (4.8, 0.7, 5.4)]
    for i, (a, reach, y) in enumerate(ends):
        y0 = 1.9 + 0.3 * i
        it.limb(0, 0, a, [(0, y0), (reach * 0.4, y0 + (y - y0) * 0.45), (reach, y)], 0.11, 0.05, b)
        x, z = reach * math.cos(a), reach * math.sin(a)
        it.blob(x, y + 0.1, z, 1.15, 0.95, cols[i % 2])
        it.blob(x * 1.35, y - 0.3, z * 1.35, 0.7, 0.75, cols[(i + 1) % 3])
        t = a + 1.0
        for k in range(2):  # long hanging leaves
            q = t + k * 1.4
            it.plate(x * 1.3 + 0.2 * math.cos(q), z * 1.3 + 0.2 * math.sin(q), q, [(-0.3, y - 0.2), (0.3, y - 0.2), (0.38, y - 0.85), (0.2, y - 0.5), (0.1, y - 1.0), (-0.02, y - 0.5), (-0.14, y - 0.95), (-0.24, y - 0.5), (-0.4, y - 0.8)], 0.03, cols[k])
    it.limb(0, 0, 0.4, [(0, 4.0), (0.05, 4.8), (0.0, 5.7)], 0.17, 0.05, b)
    it.blob(0.0, 5.9, 0.0, 1.2, 1.3, cols[1])
    it.blob(0.2, 6.5, 0.1, 0.75, 0.85, cols[2])
    it.tree_symbol(0.03)
    return it


def laburnum() -> T:
    it = plant("laburnum_tree", "Laburnum with hanging flower chains", ["golden rain", "golden chain", "yellow", "tree", "spring"])
    b = "#6f6a50"
    it.trunk(0.16, 2.1, b)
    limbs(it, 5, 1.4, 1.1, 1.1, 0.09, b)
    c = (0, 2.95, 0)
    it.crown(c, (1.7, 1.05, 1.7), 15, 1.1, ("#4f8238", "#669a42", "#83b150"), low=-0.45, flat=0.7)
    chain = [[0, 0], [0.18, 0.05], [0.5, 0.3], [0.42, 0.36], [0.8, 0.58], [0.66, 0.64], [1, 0.86], [0.6, 0.97], [0, 1]]
    for i in range(35):
        q = 1.72 * math.sqrt((i + 0.7) / 35)
        a = i * 2.39996
        x, z = q * math.cos(a), q * math.sin(a)
        ln = it.r.uniform(0.5, 0.78)
        y = it.under(x, z)
        if y is None:
            continue
        it.lathe(x, z, 0.21, y + 0.12 - ln, ln, "#f4c91f" if i % 3 else "#fbe05a", chain)
    it.tree_symbol(0.03)
    return it


def serviceberry() -> T:
    it = plant("serviceberry_multistem", "Multi-stem serviceberry", ["amelanchier", "juneberry", "snowy mespilus", "white blossom", "tree"])
    b = "#7d736b"
    for i, (a, x, z) in enumerate(spread(7, 0.13, 0.3)):
        q = 0.75 + 0.35 * (i % 2)
        it.limb(x, z, a, [(0, 0), (0.12 * q, 0.8), (0.4 * q, 1.7), (0.85 * q, 2.7 + 0.3 * (i % 2))], 0.085, 0.035, b)
    it.lathe(0, 0, 0.55, 0, 0.1, b, [[1, 0], [0.8, 0.6], [0.5, 1], [0, 1]])
    c = (0, 2.95, 0)
    it.crown(c, (1.4, 1.1, 1.4), 13, 1.05, ("#64883f", "#789a49", "#8fae57"), low=-0.5, flat=0.7, core=0.76)
    lace = [[0, 0.25], [0.12, 0.8], [0.27, 0.5], [0.42, 1], [0.58, 0.55], [0.74, 0.95], [0.88, 0.5], [1, 0.3]]
    n = 60 - len(it.parts)
    for i in range(n):  # sprays of small white flowers that lie on the fresh leaves
        t0 = math.asin(-0.5 + 1.42 * (i + 0.5) / n)
        a, col = i * 2.39996, ("#fdfcf8", "#f6f1ec", "#ffffff")[i % 3]
        line = []
        for k in range(4):  # down over the crown
            t = t0 + 0.12 - 0.08 * k
            x, y, z = it.skin(c, (math.cos(t) * math.cos(a), math.sin(t), math.cos(t) * math.sin(a)))
            line.append((math.hypot(x, z), y))
        w = it.r.uniform(0.26, 0.38)
        if all(q[0] - p[0] > 0.012 and p[1] - q[1] < 0.2 for p, q in zip(line, line[1:], strict=False)):
            it.frond(0, 0, a, line, w, 0.045, col, lace)
        else:
            r, y = line[1]
            it.plate(r * math.cos(a), r * math.sin(a), a + math.pi / 2, [(u, y + v) for u, v in lobes(w, 5, i)], 0.05, col)
    it.tree_symbol(0.06)
    return it


def scots_pine() -> T:
    it = plant("scots_pine", "Scots pine with a high open crown", ["pinus", "evergreen", "conifer", "tree", "caledonian"])
    low, high = "#75604f", "#c0774a"
    it.lathe(0, 0, 0.62, 0, 4.2, low, [[1, 0], [0.76, 0.05], [0.66, 0.2], [0.56, 1], [0, 1]])
    it.limb(0, 0, 0.3, [(0, 4.0), (0.05, 5.4), (0.32, 6.8), (0.25, 8.3)], 0.35, 0.12, high, across=0.32)
    for a, y, ln in ((1.2, 3.1, 0.5), (3.6, 3.7, 0.6), (5.2, 2.5, 0.4)):  # dead stubs
        it.limb(0, 0, a, [(0.1, y), (0.1 + ln * 0.6, y + 0.12), (0.1 + ln, y + 0.1)], 0.08, 0.03, low)
    cols = ("#2f5a4a", "#3f7159", "#5b8d6b")
    pads = [(0.7, 1.75, 6.2), (2.5, 1.6, 5.7), (4.1, 1.85, 6.5), (5.5, 1.5, 7.0), (1.6, 1.15, 7.5), (3.3, 1.1, 7.7)]
    for a, reach, y in pads:
        x0, z0 = 0.2 * math.cos(0.3), 0.2 * math.sin(0.3)
        it.limb(x0, z0, a, [(0, y - 0.75), (reach * 0.5, y - 0.45), (reach, y - 0.05)], 0.17, 0.07, high)
        x, z = x0 + reach * math.cos(a), z0 + reach * math.sin(a)
        it.blob(x, y, z, 1.8, 0.7, cols[0])
        it.blob(x + 0.35, y + 0.3, z - 0.1, 1.25, 0.72, cols[1], 1.0, 30)
        it.blob(x - 0.4, y + 0.26, z + 0.25, 1.05, 0.68, cols[2], 0.85, 70)
        it.blob(x * 0.6, y + 0.08, z * 0.6, 1.0, 0.45, cols[1])
        it.blob(x + 0.15, y - 0.08, z + 0.55, 0.9, 0.4, cols[1])
    for x, y, z, w, h, k in ((0.25, 8.3, 0.05, 1.9, 0.8, 0), (0.6, 8.6, 0.2, 1.2, 0.7, 1), (-0.15, 8.75, -0.1, 1.2, 0.7, 2), (0.25, 8.35, 0.65, 1.0, 0.5, 1)):
        it.blob(x, y, z, w, h, cols[k])
    it.tree_symbol(0.05)
    return it


def monkey_puzzle() -> T:
    it = plant("monkey_puzzle_tree", "Monkey puzzle tree", ["araucaria", "chile pine", "evergreen", "conifer", "spiky"])
    b, cols = "#5f5a52", ("#23502f", "#2f6538", "#417a41")
    prof = [[1, 0], [0.75, 0.04]]
    prof += [[0.62 - 0.05 * i + (0.05 if i % 2 else 0), 0.12 + 0.105 * i] for i in range(8)] + [[0.18, 1], [0, 1]]
    it.lathe(0, 0, 0.5, 0, 6.9, b, prof)
    levels = [(1.75, 2.15, 9), (2.75, 2.1, 9), (3.7, 1.85, 9), (4.6, 1.55, 8), (5.4, 1.2, 7), (6.1, 0.85, 6)]
    for j, (y, reach, n) in enumerate(levels):
        for i in range(n):
            a = j * 0.37 + TAU * i / n
            up, down = [], []
            for k in range(7):  # a rope of stiff leaves: down from the trunk, then up at its tip
                s = k / 6
                r = 0.05 + reach * s
                yy = y - 0.42 * reach * 0.6 * math.sin(s * math.pi * 0.78) + 0.38 * s**3
                fat = 0.15 * (1 - 0.45 * s)
                up += [(r, yy + fat * 0.62), (r + reach / 12, yy + fat * 1.25)] if k < 6 else [(r + 0.12, yy + 0.22)]
                if k < 6:
                    down += [(r, yy - fat * 0.9)] if k % 2 else [(r + 0.02, yy - fat * 0.6)]
            it.plate(0, 0, a, up + down[::-1], 0.17 - 0.05 * (j > 3), cols[(i + j) % 3])
    for y, w, h, k in ((6.75, 0.75, 0.6, 0), (7.05, 0.62, 0.7, 2)):
        it.lathe(0, 0, w, y - 0.3, h, cols[k], [[0.2, 0], [0.9, 0.2], [0.7, 0.34], [1, 0.48], [0.6, 0.62], [0.7, 0.72], [0.2, 0.9], [0, 1]])
    it.tree_symbol(0.05)
    return it


TREES = [rowan, weeping_willow, oak, copper_beech, london_plane, eucalyptus, laburnum, serviceberry, scots_pine, monkey_puzzle]


# =============================================================================================== 161-170 screens

def hedge_ends(it: T, w: float, y: float, h: float, half: float, reach: float, c: str) -> None:
    """Half a leaf mass at each end of a hedge, cut flat: with the next piece's half it makes a whole one over the joint."""
    t = (0, 0.06, 0.2, 0.42, 0.7, 1)
    bow = [math.sqrt(1 - (1 - q) ** 2) for q in t]
    for s in (1, -1):
        it.p("shell", s * (w - reach) / 2, 0, 2 * half, reach, y - h / 2, h, c, side=[[q, round(0.5 - b / 2, 3), round(0.5 + b / 2, 3)] for q, b in zip(t, bow, strict=True)],
             plan=[[q, round(max(0.05, b), 3)] for q, b in zip(t, bow, strict=True)], round=0.45, rot=-90 * s)
        it.blobs.append((s * w / 2, y, 0, reach, h / 2, half, 0))


def hedge(it: T, w: float, h: float, d: float, y0: float, cols: tuple[str, str, str], nx: int, ny: int, bump: float = 0.07, tall: float = 1.0,
          top: float = 0.8) -> list[tuple[float, float]]:
    """A hedge whose flat ends meet the next piece: a body `y0` above the ground and leaf masses on its faces and top.

    The masses keep an even step along the hedge, so the pattern runs on from piece to piece. Returns their front points.
    """
    b = d / 2 - bump
    it.plate(0, 0, math.pi / 2, [(-b * 0.93, y0), (b * 0.93, y0), (b, y0 + 0.12 * h), (b * top, h - bump - 0.05), (b * top * 0.75, h - bump),
                                 (-b * top * 0.75, h - bump), (-b * top, h - bump - 0.05), (-b, y0 + 0.12 * h)], w, cols[0])
    step, sy = w / nx, (h - bump - y0) / ny
    front = []
    for j in range(ny):
        y = y0 + (j + 0.5) * sy
        lean = b * (1 - (1 - top) * (y - y0) / (h - y0))
        reach = step * (0.75 if j % 2 else 0.42)  # every other row is moved, so that no joint runs up through the hedge
        n, x0 = (nx - 1, -w / 2 + step) if j % 2 else (nx, -w / 2 + step / 2)
        eh = min(sy * 1.5, 2 * (h - 0.015 - y))
        hedge_ends(it, w, max(y, y0 + eh / 2), eh, lean + bump * 0.75, reach, cols[1 + j % 2])
        for side in (1, -1):
            for i in range(n):
                x, bw = x0 + i * step, step * it.r.uniform(1.15, 1.4)
                x = max(-w / 2 + bw * 0.36, min(w / 2 - bw * 0.36, x))
                room = 2 * (w / 2 - abs(x))
                c = cols[it.r.choice((0, 1, 1, 2, 2))]
                bh = sy * it.r.uniform(1.25, 1.65) * tall
                yy = max(y0 + bh / 2, y + it.r.uniform(-0.12, 0.12) * sy)
                it.blob(x, yy, side * (lean - bump * 0.7), min(bw, room), min(bh, 2 * (h - yy - 0.01)), c, bump * it.r.uniform(2.8, 3.6))
                if side > 0 and abs(x) < w / 2 - 0.12:
                    front.append((x, y))
    for i in range(nx + 1):
        bw = step * (1.25 if 0 < i < nx else 0.72)
        x = max(-w / 2 + bw / 2, min(w / 2 - bw / 2, -w / 2 + i * step))
        it.sphere(x, 0, bw, 2 * b * top * 0.98, h - bump * 3, bump * 3 * it.r.uniform(0.8, 1.0), cols[1 + i % 2])
    return front


def face(it: T, x: float, y: float, side: int, body: float, sink: float = 0.0) -> float:
    """How far a hedge's face reaches at (x, y), not less than its `body`."""
    return side * (max(body, abs(it.skin((x, y, 0), (0, 0, side))[2])) - sink)


def lobes(size: float, n: int, turn: float = 0.0, per: int = 4, dip: float = 0.62) -> list[tuple[float, float]]:
    """A rounded outline of `n` lobes, `size` wide: a spray of small flowers, or berries side by side."""
    out = []
    for i in range(n * per):
        a = turn + TAU * i / (n * per)
        out.append((size / 2 * (dip + (1 - dip) * abs(math.sin(n * (a - turn) / 2)) ** 0.7) * math.cos(a), size / 2 * (dip + (1 - dip) * abs(math.sin(n * (a - turn) / 2)) ** 0.7) * math.sin(a)))
    return out


def on_face(it: T, x: float, y: float, side: int, body: float, pts: list[tuple[float, float]], thick: float, c: str, sink: float = 0.018) -> None:
    """An outline laid on a hedge's face, clear of every leaf mass behind it."""
    z = max(abs(face(it, x + u * q, y + v * q, side, body)) for u, v in pts for q in (0.0, 0.5, 0.95))
    it.plate(x, side * (z - sink + thick / 2), 0, [(u, y + v) for u, v in pts], thick, c)


def berries(it: T, x: float, y: float, side: int, body: float, c: str, turn: float = 0.0, size: float = 0.115) -> None:
    """Three small berries together, clear of the leaves."""
    on_face(it, x, y, side, body, lobes(size, 3, turn, 7, 0.38), 0.05, c, 0.015)


def pleached_hornbeam() -> T:
    it = plant("pleached_hornbeam_screen", "Pleached hornbeam screen on clear trunks", ["carpinus", "privacy", "hedge on stilts", "raised hedge", "boundary"])
    b, cols = "#8a8071", ("#3b6b33", "#4c8039", "#659a47")
    for x in (-1, 0, 1):
        it.trunk(0.1, 2.2, b, x=x)
        it.limb(x, 0, 0, [(0, 1.62), (0.28, 1.86), (0.46, 1.9)], 0.045, 0.025, b)
        it.limb(x, 0, math.pi, [(0, 1.62), (0.28, 1.86), (0.46, 1.9)], 0.045, 0.025, b)
    it.rod_x(0, 1.86, 0, 3.0, 0.03, "#b79a63")
    hedge(it, 3.0, 3.25, 0.5, 1.9, cols, 6, 3, 0.05, top=1.0)
    it.row_symbol(3)
    return finish(it, {"plant": (cols, "plant")})


def trained_lime() -> T:
    it = plant("trained_lime_trees", "Trained lime trees on a timber frame", ["tilia", "espalier", "pleached", "linden", "privacy"])
    b, cols = "#7b6b58", ("#5b8a34", "#77a640", "#97bf56")
    for x in (-1.45, 0, 1.45):
        it.box(x, -0.07, 0.09, 0.07, 0, 2.75, TIMBER)
    tiers = (1.0, 1.5, 2.0, 2.5)
    for y in tiers:
        it.box(0, -0.02, 3.0, 0.03, y - 0.03, 0.06, TIMBER_D)
    for x in (-0.75, 0.75):
        it.trunk(0.1, 2.62, b, x=x, z=0.045)
        for j, y in enumerate(tiers):
            it.plate(x, 0.045, 0, [(-0.74, y + 0.02), (-0.3, y + 0.01), (0, y - 0.1), (0.3, y + 0.01), (0.74, y + 0.02), (0.74, y + 0.05), (0.3, y + 0.06), (0, y - 0.03), (-0.3, y + 0.06), (-0.74, y + 0.05)], 0.05, b)
            for i, dx in enumerate((-0.6, -0.33, 0, 0.32, 0.6)):
                w = 0.3 if abs(dx) > 0.5 else 0.42
                it.ball(x + dx, y + 0.07 + 0.04 * ((i + j) % 2), 0.06, w, it.r.uniform(0.28, 0.38), cols[(i + 2 * j + i // 2) % 3], it.r.uniform(0.24, 0.34))
    it.row_symbol(4)
    return it


def native_hedgerow() -> T:
    it = plant("native_hedgerow", "Mixed native hedgerow with berry clusters", ["wildlife hedge", "rosehip", "sloe", "blackthorn", "country hedge"])
    b = "#64513f"
    w, cols = 2.0, ("#2f5f31", "#477d38", "#6c9a42", "#86963f", "#3c7050")
    for i, x in enumerate((-0.8, -0.45, -0.1, 0.25, 0.6, 0.85)):
        it.limb(x, 0.05 * (-1) ** i, 0.2 * (-1) ** i, [(0, 0), (0.04, 0.25), (-0.05, 0.6)], 0.06, 0.04, b)
    it.plate(0, 0, math.pi / 2, [(-0.26, 0.26), (0.26, 0.26), (0.34, 0.6), (0.3, 1.2), (0.1, 1.42), (-0.1, 1.42), (-0.3, 1.2), (-0.34, 0.6)], w, cols[0])
    front = []
    hedge_ends(it, w, 0.72, 0.78, 0.42, 0.2, cols[1])
    hedge_ends(it, w, 1.24, 0.6, 0.37, 0.3, cols[2])
    for j, (y, n, dz, h) in enumerate(((0.5, 4, 0.27, 0.6), (0.98, 4, 0.25, 0.66), (1.42, 4, 0.1, 0.55))):
        for side in (1, -1):
            for i in range(n):
                x = max(-w / 2 + 0.25, min(w / 2 - 0.25, -w / 2 + (i + 0.5) * w / n + (0.17 if j == 1 else -0.05)))
                bw = w / n * (1.0 if i in (0, n - 1) else it.r.uniform(1.05, 1.3))
                yy = y + it.r.uniform(-0.05, 0.13)
                it.blob(x, yy, side * dz, bw, h * it.r.uniform(0.9, 1.15), cols[(i * 2 + j * 3 + (side < 0)) % 5], it.r.uniform(0.38, 0.5))
                if side > 0:
                    front.append((x, yy))
    ragged = [(0.5 * (1 if i % 2 else 0.6) * math.cos(TAU * i / 18), 0.5 * (1 if i % 2 else 0.6) * math.sin(TAU * i / 18)) for i in range(18)]
    tones = ("#c8251f", "#2f3260", "#d9481f")
    for i, (x, y) in enumerate(front):  # ragged leaf sprays and small berries between them
        for side in (1, -1):
            xx = max(-0.84, min(0.84, x + (0.13, -0.15, 0.2)[i % 3]))
            if (i + (side < 0)) % 2:
                q = it.r.uniform(0.36, 0.46)
                on_face(it, max(-0.77, min(0.77, xx)), y + 0.03, side, 0.3, [(q * u, q * v) for u, v in ragged], 0.05, ("#5f9440", "#3f7d3a", "#7da64a")[(i * 2 + (side < 0)) % 3], 0.05)
            else:
                berries(it, xx, y - 0.04, side, 0.3, tones[(i // 2 + (side < 0)) % 3], i)
    it.row_symbol(4)
    return it


def yew_arch() -> T:
    it = plant("yew_hedge_arch", "Clipped yew hedge with an arched opening", ["taxus", "topiary arch", "gateway", "formal", "evergreen"])
    cols = ("#234a2a", "#2d5b33", "#37693b")
    w, h, r, spring = 3.0, 2.25, 0.6, 1.5
    arch = [(r * math.cos(math.pi * k / 8), spring + r * math.sin(math.pi * k / 8)) for k in range(9)]
    it.plate(0, 0, 0, [(r, 0), *arch, (-r, 0), (-w / 2, 0), (-w / 2, h), (w / 2, h), (w / 2, 0)], 0.62, cols[1])
    crest = [(1.05 * math.cos(math.pi * k / 10), h - 0.03 + 0.4 * math.sin(math.pi * k / 10)) for k in range(11)]
    it.plate(0, 0, 0, crest, 0.56, cols[2])
    for x in (-1, 1):  # clipped piers beside the opening, each with a ball on top
        it.p("loft", x * 0.86, 0, 0.42, 0.82, 0, 2.12, cols[0], tw=0.38, td=0.74)
        it.p("loft", x * 0.86, 0, 0.46, 0.88, 2.12, 0.1, cols[2], tw=0.42, td=0.82)
        it.p("loft", x * 0.86, 0, 0.4, 0.5, 2.22, 0.12, cols[1], tw=0.16, td=0.16)
        it.ball(x * 0.86, 2.55, 0, 0.44, 0.44, cols[2])
        it.box(x * (w / 2 - 0.21), 0, 0.42, 0.7, 0, 0.16, cols[0])  # the foot and the rounded head of the hedge
        it.plate(x * (w / 2 - 0.21), 0, math.pi / 2, [(-0.33, h - 0.16), (0.33, h - 0.16), (0.3, h - 0.02), (0.2, h + 0.06), (-0.2, h + 0.06), (-0.3, h - 0.02)], 0.42, cols[2])
    it.symbol = [{"shape": "rect", "x": -0.35, "z": 0, "w": 0.3, "d": 1, "fill": True}, {"shape": "rect", "x": 0.35, "z": 0, "w": 0.3, "d": 1, "fill": True},
                 {"shape": "line", "x1": -0.2, "z1": -0.4, "x2": 0.2, "z2": -0.4}, {"shape": "line", "x1": -0.2, "z1": 0.4, "x2": 0.2, "z2": 0.4}]
    return finish(it, {"plant": (cols, "plant")})


def red_dogwood() -> T:
    it = plant("red_dogwood", "Red dogwood winter stems", ["cornus", "shrub", "winter interest", "red twigs", "bare stems"])
    cols = ("#a3141f", "#c4202a", "#d93a2f")
    it.lathe(0, 0, 0.5, 0, 0.1, "#5a2a24", [[1, 0], [0.9, 0.5], [0.5, 1], [0, 1]])
    for i in range(34):
        ring_i = i % 3
        a = i * 2.39996
        r0, lean = 0.05 + 0.06 * ring_i, 0.12 + 0.2 * ring_i + it.r.uniform(0, 0.1)
        h = it.r.uniform(1.25, 1.75) - 0.14 * ring_i
        line = [(0, 0.03), (lean * 0.22, h * 0.35), (lean * 0.6, h * 0.7), (lean, h)]
        x, z = r0 * math.cos(a), r0 * math.sin(a)
        it.limb(x, z, a, line, 0.03, 0.012, cols[i % 3])
        if i % 2:
            it.limb(x + lean * 0.42 * math.cos(a), z + lean * 0.42 * math.sin(a), a + (0.7 if i % 4 == 1 else -0.7), [(0, h * 0.52), (0.09, h * 0.66), (0.13, h * 0.86)], 0.016, 0.008, cols[(i + 1) % 3])
    it.symbol = [{"shape": "circle", "x": 0, "z": 0, "r": 0.48}, *({"shape": "line", "x1": 0, "z1": 0, "x2": round(0.46 * math.cos(a), 3), "z2": round(0.46 * math.sin(a), 3)} for a, _x, _z in spread(11, 1))]
    return finish(it, {"accent": (cols, "main")})


def willow_tunnel() -> T:
    it = plant("willow_tunnel", "Living willow tunnel", ["salix", "den", "children", "play", "arch", "archway"], ("garden",))
    b, cols = ("#8c7446", "#77663c"), ("#6f9636", "#8bb047", "#a9c763")
    half, top, length = 0.75, 1.95, 2.4

    def at(t: float) -> tuple[float, float]:  # the arch: t from 0 (left foot) to 1 (right foot)
        a = math.pi * (1 - t)
        return half * math.copysign(abs(math.cos(a)) ** 0.7, math.cos(a)), top * math.sin(a) ** 0.75
    for i in range(6):
        z = -length / 2 + 0.03 + i * (length - 0.06) / 5
        it.limb(0, z, 0, [at(k / 11) for k in range(12)], 0.05, 0.05, b[0], across=0.045)
    ts = (0.14, 0.27, 0.41, 0.59, 0.73, 0.86)
    for k, t in enumerate(ts):  # bands along the tunnel
        x, y = at(t)
        it.rod_z(x, y, 0, length, 0.032, b[k % 2])
    n = 0
    for i in range(5):  # a lattice of slanted rods on both sides
        z0, z1 = -length / 2 + 0.03 + i * (length - 0.06) / 5, -length / 2 + 0.03 + (i + 1) * (length - 0.06) / 5
        for t0, t1 in ((0.005, 0.27), (0.995, 0.73)):
            (x0, y0), (x1, y1) = at(t0), at(t1)
            za, zb = (z0, z1) if i % 2 else (z1, z0)
            it.rib((x0, max(0, y0), za), (x1, y1, zb), 0.028, 0.024, b[1])
    for i in range(34):  # the leaves
        t = 0.06 + 0.88 * ((i * 0.618) % 1)
        z = -length / 2 + 0.24 + (length - 0.48) * i / 33
        x, y = at(t)
        n = 1 if x > 0 else -1
        it.ball(x + 0.03 * n, y + 0.02, z, 0.24 + 0.2 * (0.3 < t < 0.7), 0.2 + 0.2 * (not 0.3 < t < 0.7), cols[i % 3], 0.46)
    it.symbol = [{"shape": "rect", "x": 0, "z": 0, "w": 1, "d": 1}, *({"shape": "line", "x1": -0.5, "z1": round(-0.48 + 0.192 * i, 3), "x2": 0.5, "z2": round(-0.48 + 0.192 * i, 3)} for i in range(6))]
    return it


def portuguese_laurel() -> T:
    it = plant("portuguese_laurel_screen", "Portuguese laurel screen", ["prunus lusitanica", "evergreen", "hedge", "privacy", "boundary"])
    b, cols = "#7a3b34", ("#1f4a2f", "#2a5b37", "#3a7043")
    for x in (-0.75, -0.25, 0.25, 0.75):
        it.limb(x, 0, 0, [(-0.06, 0), (0, 0.25), (0.03, 0.5)], 0.05, 0.04, b)
    front = hedge(it, 2.0, 2.2, 0.72, 0.32, cols, 3, 4, 0.075, top=0.92)
    leaf = [(0, 0.0), (0.075, 0.09), (0.095, 0.2), (0.06, 0.31), (0, 0.4), (-0.06, 0.31), (-0.095, 0.2), (-0.075, 0.09)]
    for k in range(22):  # long glossy leaves
        x, y = front[(k // 2 * 3) % len(front)]
        x, y = max(-0.78, min(0.78, x + 0.18 * (-1) ** (k // 2))), y + 0.12 * (k // 2 % 3 - 1)
        side, t = 1 if k % 2 else -1, (0.9, -0.7, 0.3, -1.2, 1.5)[k // 2 % 5]
        pts = [(u * math.cos(t) - v * math.sin(t), y + u * math.sin(t) + v * math.cos(t)) for u, v in leaf]
        x = max(-0.98 - min(q[0] for q in pts), min(0.98 - max(q[0] for q in pts), x))
        it.plate(x, face(it, x - 0.15 * math.sin(t), y + 0.15, side, 0.26, 0.005), 0, pts, 0.05, ("#4a8450", "#5b9459", "#3b7344")[k // 2 % 3])
    it.row_symbol(4)
    return it


def hawthorn_hedge() -> T:
    it = plant("hawthorn_hedge", "Hawthorn hedge in flower", ["crataegus", "may blossom", "native", "boundary", "spring"])
    cols = ("#3d6f31", "#558a3a", "#6fa349")
    for i, x in enumerate((-0.8, -0.4, 0, 0.4, 0.8)):
        it.limb(x, 0, 0, [(-0.05, 0), (0.04, 0.2), (-0.03 * (-1) ** i, 0.4)], 0.055, 0.04, "#5f564b")
    hedge(it, 2.0, 1.5, 0.75, 0.24, cols, 3, 2, 0.08, top=0.85)
    for i in range(36):  # sprays of small flowers, spread evenly over both faces
        k, side = i // 2, 1 if i % 2 else -1
        x = -0.82 + 0.328 * (k % 6) + it.r.uniform(-0.07, 0.07) + (0.06 if k // 6 % 2 else -0.05)
        y = 0.46 + 0.36 * (k // 6) + it.r.uniform(-0.08, 0.08)
        on_face(it, max(-0.88, min(0.88, x)), y, side, 0.25, lobes(it.r.uniform(0.15, 0.21), 5, it.r.uniform(0, 1.2)), 0.04, ("#fdfaf4", "#f7efe9", "#fdfaf4", "#f3cdd4", "#fbf6f0")[(k * 3 + side) % 5])
    it.row_symbol(4)
    return it


def holly_hedge() -> T:
    it = plant("holly_hedge", "Holly hedge with red berries", ["ilex", "evergreen", "prickly", "winter", "boundary"])
    cols = ("#17412a", "#1f5434", "#2b6840")
    for i, x in enumerate((-0.75, -0.25, 0.25, 0.75)):
        it.limb(x, 0, 0, [(-0.04, 0), (0.02, 0.2), (0.03 * (-1) ** i, 0.4)], 0.06, 0.045, "#66625a")
    hedge(it, 2.0, 1.6, 0.7, 0.2, cols, 3, 3, 0.07, top=0.88)
    # prickly leaves: a wavy outline with sharp points
    spine = [(0, -0.5), (0.1, -0.3), (0.34, -0.34), (0.2, -0.12), (0.42, 0.0), (0.2, 0.14), (0.3, 0.32), (0.09, 0.3), (0, 0.5)]
    shape = spine + [(-x, y) for x, y in spine[-2:0:-1]]
    left = (60 - len(it.parts)) // 2
    for k in range(left):  # leaves that stand clear of the hedge, and small berries between them
        x = -0.78 + 1.56 * ((k * 0.618 + 0.1) % 1)
        y = 0.36 + 1.06 * (k + 0.5) / left
        for side in (1, -1):
            if k % 5 in (1, 3):
                berries(it, side * x, y, side, 0.26, "#d31f26", k)
            else:
                t, q = (0.5, -0.6, 0.15, -0.95)[k % 4], 0.3
                pts = [(q * (u * math.cos(t) - v * math.sin(t)), q * 1.15 * (u * math.sin(t) + v * math.cos(t))) for u, v in shape]
                on_face(it, side * x, y, side, 0.26, pts, 0.03, ("#4a9159", "#3a7d4a")[k % 2])
    it.row_symbol(4)
    return it


def willow_fence() -> T:
    it = plant("living_willow_fence", "Woven living willow fence", ["fedge", "salix", "lattice", "boundary", "screen"])
    w, h, b, cols = 2.0, 1.35, ("#94794a", "#7c6a40"), ("#6f9636", "#8bb047", "#a9c763")
    n = 6
    for s in (1, -1):  # rods that lean both ways, cut at the ends so that the next piece takes them over
        for i in range(-2, n + 1):
            x0 = -w / 2 + (i + 0.5) * w / n * s + (w if s < 0 else 0)
            x1 = x0 + s * h * 0.62
            a, c = (x0, 0.0), (x1, h)
            pts = []
            for p, q in ((a, c), (c, a)):
                lim = max(-w / 2 + 0.016, min(w / 2 - 0.016, p[0]))
                pts.append((lim, p[1] + (lim - p[0]) * (q[1] - p[1]) / (q[0] - p[0])))
            if abs(pts[0][0] - pts[1][0]) < 0.08:
                continue
            it.limb(0, 0.011 * s, 0, pts, 0.032, 0.022, b[s < 0], across=0.024)
    for y, z in ((h - 0.05, 0.026), (h - 0.02, -0.026)):
        it.rod_x(0, y, z, w, 0.034, b[z < 0])
    it.rod_x(0, 0.04, 0.03, w, 0.03, b[1])
    for s in (1, -1):  # half an upright at each end: two pieces side by side make a whole one
        it.box(s * (w / 2 - 0.011), 0, 0.022, 0.05, 0, h + 0.03, b[1])
    for i in range(12):  # the living shoots on top
        x = -w / 2 + (i + 0.5) * w / 12
        up = it.r.uniform(0.3, 0.5)
        it.rib((x, h - 0.03, 0), (x + it.r.uniform(-0.04, 0.04), h + up, 0.05 * (-1) ** i), 0.016, 0.008, "#8d9a45")
        it.ball(x, h + up * 0.62, 0.02 * (-1) ** i, 0.155, up * 0.95, cols[i % 3], 0.13)
    for i in range(10):
        x, y = -0.9 + 0.2 * i, 0.3 + 0.75 * ((i * 0.618) % 1)
        it.ball(x, y, 0.03 * (-1) ** i, 0.09, 0.24, cols[(i + 1) % 3], 0.09)
    it.symbol = [{"shape": "rect", "x": 0, "z": 0, "w": 1, "d": 0.3, "fill": True}, *({"shape": "circle", "x": round(-0.42 + 0.168 * i, 3), "z": 0, "r": 0.4} for i in range(6))]
    return it


SCREENS = [pleached_hornbeam, trained_lime, native_hedgerow, yew_arch, red_dogwood, willow_tunnel, portuguese_laurel, hawthorn_hedge, willow_fence, holly_hedge]


# =============================================================================================== 171-180 statement shapes

STONE = ("#b9b2a3", "#a59d8d")


def spiral_topiary() -> T:
    it = plant("spiral_topiary_urn", "Spiral topiary in a stone urn", ["buxus", "clipped", "formal", "entrance", "juniper"], ("garden", "terrace", "porch"))
    it.box(0, 0, 0.42, 0.42, 0, 0.07, STONE[1])
    it.lathe(0, 0, 0.62, 0.068, 0.5, STONE[0], [[0.55, 0], [0.5, 0.06], [0.3, 0.16], [0.26, 0.28], [0.62, 0.4], [0.82, 0.62], [0.84, 0.84], [1, 0.9], [1, 1], [0.84, 1], [0.8, 0.9], [0, 0.9]])
    it.lathe(0, 0, 0.5, 0.48, 0.055, SOIL, [[1, 0], [1, 0.6], [0, 1]])
    cols = ("#27572f", "#33693a", "#437d45")
    it.post(0, 0, 0.05, 0.5, 1.5, BARK)
    n, turns, y0, y1 = 46, 4.0, 0.68, 2.0
    for i in range(n):
        s = i / (n - 1)
        q = 0.235 * (1 - s) ** 0.85 + 0.01
        a = -TAU * turns * s
        w = 0.33 * (1 - 0.68 * s)
        it.ball(q * math.cos(a), y0 + (y1 - y0) * s ** 0.92, q * math.sin(a), w, w * 0.72, cols[1 + (i % 2)] if i % 5 else cols[0])
    it.lathe(0, 0, 0.09, 1.99, 0.16, cols[2], [[0.6, 0], [1, 0.2], [0, 1]])
    it.circle_symbol(0.49)
    it.symbol += [{"shape": "circle", "x": 0, "z": 0, "r": r} for r in (0.34, 0.2, 0.08)]
    return it


def cloud_pine() -> T:
    it = plant("cloud_pruned_pine", "Cloud-pruned pine", ["niwaki", "japanese garden", "bonsai", "topiary", "zen"])
    b, cols = "#6d5442", ("#2b5a3a", "#3a7048", "#54895a")
    it.lathe(0, 0, 0.36, 0, 0.12, b, [[1, 0], [0.7, 0.4], [0.5, 1], [0, 1]])
    line = [(0, 0.02), (0.1, 0.3), (0.26, 0.58), (0.2, 0.86), (-0.02, 1.08), (-0.12, 1.32), (0.0, 1.6), (0.06, 1.85)]
    it.limb(0, 0, 0.25, line, 0.17, 0.05, b, across=0.12)
    pad = [[0, 0], [0.55, 0], [0.95, 0.22], [1, 0.42], [0.85, 0.7], [0.5, 0.93], [0, 1]]
    arms = [(0.2, 0.55, 0.2, 0.62, 0.72), (2.7, 0.8, 0.2, 0.62, 0.95), (4.4, 0.95, 0.05, 0.6, 1.12), (1.2, 1.1, -0.02, 0.62, 1.2), (5.6, 1.3, -0.1, 0.55, 1.45), (2.9, 1.4, -0.08, 0.45, 1.6)]
    for i, (a, y0, r0, reach, y1) in enumerate(arms):
        x0, z0 = r0 * math.cos(0.25), r0 * math.sin(0.25)
        it.limb(x0, z0, a, [(0, y0), (reach * 0.4, y0 + 0.02), (reach * 0.75, (y0 + y1) / 2 + 0.03), (reach, y1 + 0.02)], 0.065, 0.04, b)
        x, z = x0 + reach * math.cos(a), z0 + reach * math.sin(a)
        s = 0.62 - 0.03 * i
        it.lathe(x, z, s, y1, s * 0.4, cols[i % 2], pad, d=s * 0.85)
        it.lathe(x + s * 0.3 * math.cos(a + 1.3), z + s * 0.3 * math.sin(a + 1.3), s * 0.6, y1 - 0.02, s * 0.33, cols[1], pad)
        it.lathe(x - s * 0.3 * math.cos(a + 0.8), z - s * 0.3 * math.sin(a + 0.8), s * 0.55, y1 - 0.012, s * 0.32, cols[2], pad)
        it.lathe(x + s * 0.05, z - s * 0.05, s * 0.5, y1 + s * 0.2, s * 0.28, cols[2], pad)
    x, z = 0.06 * math.cos(0.25), 0.06 * math.sin(0.25)
    for dx, dz, w, y, c in ((0, 0, 0.62, 1.8, 0), (0.17, 0.08, 0.36, 1.79, 1), (-0.17, 0.05, 0.36, 1.785, 2), (0.0, -0.02, 0.34, 1.95, 2)):
        it.lathe(x + dx, z + dz, w, y, w * 0.44, cols[c], pad)
    it.symbol = [{"shape": "circle", "x": round(0.33 * math.cos(a), 3), "z": round(0.33 * math.sin(a), 3), "r": 0.17} for a, *_ in arms] + [{"shape": "circle", "x": 0, "z": 0, "r": 0.18}]
    return it


def pompom_topiary() -> T:
    it = plant("pompom_topiary", "Tiered pom-pom topiary", ["buxus", "triple ball", "clipped", "patio", "entrance"], ("garden", "terrace", "porch"))
    pot = "#4d5357"
    it.lathe(0, 0, 0.46, 0, 0.42, pot, [[0.68, 0], [0.7, 0.02], [0.92, 0.86], [1, 0.87], [1, 1], [0.88, 1], [0.86, 0.9], [0, 0.9]])
    it.lathe(0, 0, 0.4, 0.36, 0.045, SOIL, [[0.95, 0], [0.95, 0.6], [0, 1]])
    cols = ("#2b6032", "#397539", "#4c8b46")
    it.post(0, 0, 0.045, 0.38, 1.5, BARK)
    for j, (y, w) in enumerate(((0.8, 0.6), (1.34, 0.46), (1.77, 0.34))):
        it.ball(0, y, 0, w, w * 0.96, cols[1])
        n = (14, 12, 10)[j]
        for i in range(n):  # tufts, so that it reads as clipped leaf
            e = -0.7 + 1.55 * (i + 0.5) / n
            a, q = i * 2.39996 + j, math.sqrt(1 - e * e)
            s = w * 0.42
            it.ball(q * math.cos(a) * (w - s * 0.72) / 2, y + e * (w - s * 0.72) / 2, q * math.sin(a) * (w - s * 0.72) / 2, s, s * 0.85, cols[(i + j) % 3])
    it.circle_symbol(0.49)
    it.symbol += [{"shape": "circle", "x": 0, "z": 0, "r": 0.37}, {"shape": "circle", "x": 0, "z": 0, "r": 0.26}]
    return finish(it, {"pot": ((pot,), "pot"), "plant": (cols, "plant")})


def topiary_peacock() -> T:
    it = plant("topiary_peacock", "Topiary peacock with a fan-shaped tail", ["bird", "yew", "clipped", "sculpture", "figure"])
    cols = ("#28562f", "#346a39", "#488247", "#62994f")
    it.lathe(0, 0, 1.0, 0, 0.42, cols[0], [[0.9, 0], [1, 0.12], [1, 0.8], [0.9, 1], [0, 1]], d=0.9)
    cy = 0.7
    fan = []
    for i in range(10):  # scallops round the fan
        for k in (0, 1):
            t = math.radians(-14 + 208 * (i + 0.5 * k) / 9.5)
            q = 1.22 if k == 0 else 1.1
            fan.append((q * math.cos(t), cy + q * math.sin(t) * 1.0))
    fan += [(-0.25, 0.38), (0.25, 0.38)]
    it.plate(0, -0.2, 0, fan, 0.16, cols[1])
    for q, n, w in ((1.0, 10, 0.21), (0.7, 7, 0.17)):  # the eyes of the feathers
        for i in range(n):
            t = math.radians(-14 + 208 * (i + 0.0) / 9.5) if n == 10 else math.radians(2 + 176 * i / (n - 1))
            x, y = q * math.cos(t), cy + q * math.sin(t)
            it.ball(x, y, -0.115, w, w * 1.15, cols[3], 0.1)
            it.ball(x, y - 0.012, -0.07, w * 0.5, w * 0.55, cols[0], 0.06)
    for i in range(6):  # ribs from the body
        t = math.radians(15 + 30 * i)
        it.plate(0, -0.115, 0, [(0.2 * math.cos(t - 0.1), cy + 0.2 * math.sin(t - 0.1)), (0.58 * math.cos(t), cy + 0.58 * math.sin(t)), (0.2 * math.cos(t + 0.1), cy + 0.2 * math.sin(t + 0.1))], 0.04, cols[2])
    it.ball(0, 0.72, 0.1, 0.46, 0.5, cols[2], 0.66)
    it.ball(0, 0.78, 0.3, 0.34, 0.4, cols[1], 0.34)
    it.limb(0, 0.3, math.pi / 2, [(-0.05, 0.78), (0.09, 0.95), (0.1, 1.15), (0.07, 1.34), (0.12, 1.42)], 0.24, 0.13, cols[2], across=0.17)
    it.ball(0, 1.43, 0.43, 0.17, 0.17, cols[3], 0.21)
    it.p("loft", 0, 0.545, 0.05, 0.08, 1.385, 0.05, "#a58b4c", tx=0, tz=0.52, tw=0.03, td=0.05)
    for x in (-0.05, 0, 0.05):
        it.rib((x * 0.4, 1.48, 0.42), (x, 1.62, 0.4), 0.014, 0.014, cols[0])
        it.ball(x, 1.63, 0.4, 0.04, 0.045, cols[3])
    for x in (-0.21, 0.21):
        it.ball(x, 0.72, 0.06, 0.12, 0.32, cols[1], 0.5)
    it.symbol = [{"shape": "circle", "x": 0, "z": 0.05, "r": 0.4}, {"shape": "rect", "x": 0, "z": -0.22, "w": 1, "d": 0.16, "fill": True}, {"shape": "circle", "x": 0, "z": 0.36, "r": 0.1}]
    return it


def pollarded_willow() -> T:
    it = plant("pollarded_willow", "Pollarded willow with new shoots", ["salix", "tree", "riverbank", "withies"])
    b = "#77664f"
    it.lathe(0, 0, 0.95, 0, 2.15, b, [[1, 0], [0.8, 0.07], [0.66, 0.2], [0.6, 0.5], [0.66, 0.75], [0.86, 0.9], [0.7, 1], [0, 1]])
    for i, (_a, x, z) in enumerate(spread(6, 0.33, 0.3)):  # knuckles
        it.ball(x, 2.05 + 0.07 * (i % 2), z, 0.42, 0.36, "#83715a" if i % 2 else "#6b5a45")
    it.ball(0, 2.2, 0, 0.5, 0.36, b)
    for a, y in ((0.7, 0.9), (2.4, 1.3), (4.4, 0.7)):
        it.ball(0.27 * math.cos(a), y, 0.27 * math.sin(a), 0.2, 0.3, "#5f503d")
    shoots, cols = ("#b7a13f", "#c98f35"), ("#86a83c", "#a2bf50")
    for i in range(24):
        a, ring_i = i * 2.39996, i % 3
        r0 = (0.1, 0.27, 0.38)[ring_i]
        lean, h = (0.14, 0.42, 0.78)[ring_i] * it.r.uniform(0.85, 1.15), it.r.uniform(1.25, 1.7) - 0.2 * ring_i
        x, z = r0 * math.cos(a), r0 * math.sin(a)
        it.limb(x, z, a, [(0, 2.12), (lean * 0.45, 2.15 + h * 0.4), (lean, 2.15 + h)], 0.05, 0.016, shoots[i % 2])
        up, down = [], []
        for k in range(9):  # narrow leaves up both sides of the shoot
            v = 0.42 + 0.075 * k
            r, y = lean * (0.45 + (v - 0.4) * 0.917) if v > 0.4 else lean * v, 2.15 + h * v
            out = 0.02 if k % 2 == 0 else 0.15 - 0.008 * k
            up.append((r + out, y + 0.05 * (k % 2)))
            down.append((r - out, y + 0.05 * (k % 2)))
        it.plate(x, z, a, up + [(lean, 2.2 + h)] + down[::-1], 0.03, cols[i % 5 % 2])
    it.tree_symbol(0.16)
    return it


def tree_fern() -> T:
    it = plant("tree_fern", "Tree fern with a fibrous trunk", ["dicksonia", "antarctica", "jungle", "exotic", "tropical", "fronds"])
    b = ("#5a3d28", "#6f4d31", "#46301f")
    it.lathe(0, 0, 0.5, 0, 1.45, b[0], [[1, 0], [0.82, 0.08], [0.9, 0.12], [0.74, 0.28], [0.84, 0.33], [0.7, 0.5], [0.8, 0.56], [0.72, 0.74], [0.84, 0.8], [0.78, 1], [0, 1]])
    for i in range(12):  # old frond stubs in the fibre
        a, y = i * 2.39996, 0.15 + 0.095 * i
        it.p("loft", 0.17 * math.cos(a), 0.17 * math.sin(a), 0.08, 0.08, y, 0.17, b[1 + i % 2], tx=0.24 * math.cos(a), tz=0.24 * math.sin(a), tw=0.025, td=0.025)
    cols = ("#3f7f35", "#569743", "#2f6a30")
    lace = [[0, 0.1], *([round(0.06 + 0.067 * k, 3), round((0.95 if k % 2 else 0.42) * (math.sin(math.pi * (0.12 + 0.063 * k)) ** 0.7), 3)] for k in range(14)), [1, 0.04]]
    for i in range(14):
        a = TAU * i / 14
        q, up = it.r.uniform(0.95, 1.1), 0.38 + 0.2 * (i % 2)
        line = [(0.05, 1.42), (0.25 * q, 1.42 + up * 0.85), (0.55 * q, 1.45 + up), (0.9 * q, 1.42 + up * 0.8), (1.2 * q, 1.4 + up * 0.3), (1.4 * q, 1.3)]
        it.frond(0, 0, a, line, 0.46, 0.025, cols[i % 2], lace)
        it.limb(0, 0, a, [(r, y + 0.012) for r, y in line], 0.035, 0.012, "#7a6b35", across=0.022)
    for i in range(8):  # young upright fronds
        a = 0.3 + TAU * i / 8
        it.frond(0, 0, a, [(0.03, 1.42), (0.13, 1.95), (0.3, 2.3), (0.55, 2.38), (0.8, 2.2)], 0.34, 0.025, "#7fb357", lace)
    for a in (0.8, 2.9, 5.0):  # croziers
        it.limb(0, 0, a, [(0.03, 1.42), (0.05, 1.62), (0.09, 1.78), (0.16, 1.84), (0.21, 1.79), (0.19, 1.73), (0.15, 1.75)], 0.035, 0.028, "#8a7a3a")
    it.symbol = [{"shape": "circle", "x": 0, "z": 0, "r": 0.1}, *({"shape": "line", "x1": 0, "z1": 0, "x2": round(0.48 * math.cos(a), 3), "z2": round(0.48 * math.sin(a), 3)} for a, _x, _z in spread(12, 1)), {"shape": "circle", "x": 0, "z": 0, "r": 0.49}]
    return it


def staghorn_sumac() -> T:
    it = plant("staghorn_sumac", "Staghorn sumac with upright seed heads", ["rhus typhina", "autumn colour", "small tree", "red cones", "velvet"])
    b, cols = "#7a5a45", ("#c4471f", "#dd7426", "#a62f22", "#e09a2e")
    it.lathe(0, 0, 0.3, 0, 0.18, b, [[1, 0], [0.7, 0.4], [0.5, 1], [0, 1]])
    tips = []
    feather = [[0, 0.1], *([round(0.08 + 0.076 * k, 3), round((1 if k % 2 else 0.4) * (math.sin(math.pi * (0.16 + 0.066 * k)) ** 0.6), 3)] for k in range(12)), [1, 0.05]]
    for i, (a, r, y) in enumerate(((0.4, 0.95, 2.3), (1.7, 0.7, 2.7), (2.9, 1.0, 2.2), (4.0, 0.75, 2.6), (5.2, 0.95, 2.4))):
        fork = (r * 0.45, y * 0.55)
        it.limb(0, 0, a, [(0, 0.05), (r * 0.12, y * 0.25), fork, (r * 0.75, y * 0.78), (r, y)], 0.11, 0.055, b)
        fx, fz = fork[0] * math.cos(a), fork[0] * math.sin(a)
        a2 = a + (0.9 if i % 2 else -0.9)
        it.limb(fx, fz, a2, [(0, fork[1]), (0.22, fork[1] + 0.25), (0.36, fork[1] + 0.68)], 0.065, 0.045, b)
        tips += [(r * math.cos(a), y, r * math.sin(a), a), (fx + 0.36 * math.cos(a2), fork[1] + 0.68, fz + 0.36 * math.sin(a2), a2)]
    cone = [[0.2, 0], [0.75, 0.08], [1, 0.25], [0.8, 0.4], [0.86, 0.5], [0.6, 0.66], [0.62, 0.74], [0.25, 0.94], [0, 1]]
    for i, (x, y, z, a) in enumerate(tips):
        it.lathe(x, z, 0.2, y - 0.02, 0.42, "#8f1a22" if i % 2 else "#a8252a", cone)
        for k in range(3 + (i % 4 != 0)):  # long leaves that droop from the tip
            t = a + 0.5 + TAU * k / (3 + (i % 4 != 0))
            it.frond(x, z, t, [(0.0, y - 0.05), (0.2, y + 0.1), (0.42, y + 0.05), (0.66, y - 0.25)], 0.32, 0.025, cols[(i + k) % 4], feather)
    it.tree_symbol(0.05)
    return it


def corkscrew_hazel() -> T:
    it = plant("corkscrew_hazel", "Corkscrew hazel with bare twisted branches", ["corylus contorta", "catkins", "winter", "shrub", "curly"])
    cols = ("#7b5c42", "#8f6d4c", "#694c37")
    it.lathe(0, 0, 0.34, 0, 0.12, cols[2], [[1, 0], [0.75, 0.5], [0.4, 1], [0, 1]])
    ends = []
    for i in range(11):
        a = i * 2.39996
        reach, h = it.r.uniform(0.35, 0.85), it.r.uniform(1.35, 2.05)
        reach = reach if i % 3 else 0.2
        line, amp, ph = [], it.r.uniform(0.09, 0.13), it.r.uniform(0, 3)
        for k in range(12):
            s = k / 11
            line.append((reach * s + amp * math.sin(ph + s * 13) * min(1, 3 * s) * (1 - 0.3 * s) - (amp * 0.0), 0.04 + h * (s ** 0.9) + 0.05 * math.cos(ph + s * 13) * min(1, 4 * s) * (1 if k < 11 else 0)))
        it.limb(0.05 * math.cos(a), 0.05 * math.sin(a), a, line, 0.06, 0.018, cols[i % 3])
        for j, k in enumerate((5, 8)):  # a curl off the branch, in another plane
            r, y = line[k]
            t = a + (1.3 if (i + j) % 2 else -1.4)
            x, z = (0.05 + r) * math.cos(a), (0.05 + r) * math.sin(a)
            curl = [(0, y), (0.09, y + 0.08), (0.2, y + 0.06), (0.25, y + 0.17), (0.17, y + 0.27), (0.21, y + 0.37), (0.33, y + 0.4), (0.38, y + 0.33)]
            it.limb(x, z, t, curl, 0.028, 0.012, cols[(i + j + 1) % 3])
            ends.append((x + 0.36 * math.cos(t), y + 0.35, z + 0.36 * math.sin(t)))
    for i, (x, y, z) in enumerate(ends[:22]):
        it.lathe(x, z, 0.045, y - 0.17, 0.18, "#d9c25a" if i % 2 else "#c9ad48", [[0, 0], [0.8, 0.08], [1, 0.4], [0.8, 0.9], [0, 1]])
    it.symbol = [{"shape": "circle", "x": 0, "z": 0, "r": 0.48}, *({"shape": "line", "x1": round(0.1 * math.cos(a + 0.6), 3), "z1": round(0.1 * math.sin(a + 0.6), 3), "x2": round(0.45 * math.cos(a), 3), "z2": round(0.45 * math.sin(a), 3)} for a, _x, _z in spread(9, 1))]
    return it


def weeping_pear() -> T:
    it = plant("weeping_silver_pear", "Weeping pear with silver foliage", ["pyrus salicifolia", "pendula", "small tree", "grey leaves", "drooping"])
    b, cols = "#6b6157", ("#8fa394", "#a9bbab", "#c3d0c0")
    it.trunk(0.17, 2.1, b)
    for i in range(5):
        a = 0.2 + TAU * i / 5
        it.limb(0, 0, a, [(0, 1.5), (0.3, 2.1), (0.65, 2.3), (0.95, 2.05)], 0.09, 0.04, b)
    c = (0, 2.25, 0)
    it.crown(c, (1.15, 0.75, 1.15), 13, 0.85, cols, low=-0.05, flat=0.68, core=0.82)
    for n, r0, lo in ((22, 1.13, 0.45), (13, 0.8, 0.75)):
        for i in range(n):
            a = 0.1 + TAU * i / n
            q = r0 + it.r.uniform(-0.12, 0.14)
            front = abs(math.atan2(math.sin(a - 1.2), math.cos(a - 1.2)))
            end = max(lo + it.r.uniform(0, 0.5), 1.35 - 1.1 * front)
            while (it.under(q * math.cos(a), q * math.sin(a)) or 9) > 2.25 - 0.06:
                q *= 0.97
            it.curtain(q * math.cos(a), q * math.sin(a), a + math.pi / 2 + it.r.uniform(-0.3, 0.3), TAU * r0 / n * 1.15, 2.25, end, 3, 0.06, cols[(i * 2 + i // 3) % 3])
    it.tree_symbol(0.05)
    return it


def birch_grove() -> T:
    it = plant("himalayan_birch_grove", "Multi-stem Himalayan birch grove", ["betula jacquemontii", "white bark", "silver birch", "tree", "copse"])
    b, mark, cols = "#f4f1ea", "#55504a", ("#4f8238", "#6c9d45", "#8db95a")
    stems = [(0.35, 0.28, 0.75, 5.0), (1.6, 0.34, 0.7, 5.2), (2.9, 0.3, 0.8, 4.8), (4.1, 0.34, 0.75, 5.1), (5.3, 0.3, 0.7, 5.3)]
    for i, (a, r0, r1, h) in enumerate(stems):
        x0, z0, x1, z1 = r0 * math.cos(a), r0 * math.sin(a), r1 * math.cos(a), r1 * math.sin(a)
        it.p("loft", x0, z0, 0.15, 0.15, 0, h, b, tx=x1, tz=z1, tw=0.05, td=0.05)
        for k in range(3):  # dark bands in the bark
            y = 0.45 + 0.75 * k + 0.13 * i
            q = y / h
            w = 0.15 - 0.1 * q
            it.box(x0 + (x1 - x0) * q, z0 + (z1 - z0) * q, w + 0.012, w + 0.012, y, 0.035 + 0.02 * (k % 2), mark)
        it.blob(x1, h, z1, 0.75, 0.8, cols[2 - i % 2], 0.65, 40 * i)
        it.blob(x0 + (x1 - x0) * 0.9, h * 0.86, z0 + (z1 - z0) * 0.9, 1.15, 0.95, cols[i % 3], 0.95, 70 * i)
    it.crown((0, 4.2, 0), (1.45, 1.6, 1.45), 27, 0.92, cols, low=-0.75, flat=0.78, core=0.62)
    it.symbol = [{"shape": "circle", "x": 0, "z": 0, "r": 0.49}, *({"shape": "circle", "x": round(0.27 * math.cos(a), 3), "z": round(0.27 * math.sin(a), 3), "r": 0.05} for a, *_ in stems)]
    return it


SHAPES = [spiral_topiary, cloud_pine, pompom_topiary, topiary_peacock, pollarded_willow, tree_fern, staghorn_sumac, corkscrew_hazel, weeping_pear, birch_grove]


# =============================================================================================== 361-370 orchard trees

LEAF = ("#3d6f31", "#4f8639", "#6da04a")


def orchard(item_id: str, name: str, tags: list[str], group: str = "plant", rooms: tuple[str, ...] = ("garden",), **meta) -> T:
    return T(item_id, name, group, tags, rooms, **meta)


def fruit(it: T, at: tuple[float, float, float], n: int, w: float, h: float, cols: tuple[str, ...], low: float = -0.6, high: float = 0.6, off: float = 0.5,
          profile: list | None = None, sink: float = 0.08) -> None:
    """`n` fruits that sit in the crown's surface; `profile` turns them into another shape than a ball."""
    for i, (x, y, z) in enumerate(it.spots(at, n, low, high, w * sink, off)):
        c = cols[i % len(cols)]
        if profile:
            it.lathe(x, z, w, y - h * 0.65, h, c, profile)
        else:
            it.ball(x, y, z, w, h, c)


APPLES = ("#c9252b", "#d8412f", "#b81f2a")


def apple_tree() -> T:
    it = orchard("orchard_apple_tree", "Free-standing apple tree with a spreading crown and fruit", ["malus", "fruit tree", "orchard", "red apples", "cooking apple"])
    b = "#75634f"
    it.trunk(0.27, 1.35, b, top=0.95)
    for i, (a, q) in enumerate(((0.3, 1.0), (1.5, 0.95), (2.75, 1.05), (4.0, 0.95), (5.2, 1.0))):
        it.limb(0, 0, a, [(0, 1.0), (0.4 * q, 1.42), (0.95 * q, 1.7 + 0.05 * (i % 2)), (1.6 * q, 1.95)], 0.17, 0.06, b)
    c = (0, 2.4, 0)
    it.crown(c, (2.15, 1.1, 2.15), 26, 1.15, LEAF, low=-0.5, flat=0.72, core=0.72)
    fruit(it, c, 27, 0.21, 0.2, APPLES, -0.55, 0.5)
    it.tree_symbol(0.05)
    return it


def pear_tree() -> T:
    it = orchard("orchard_pear_tree", "Upright orchard pear tree with hanging fruit", ["pyrus", "fruit tree", "conference pear", "dessert pear"])
    b = "#6b5c4c"
    it.trunk(0.2, 3.4, b, top=0.5)
    limbs(it, 5, 1.2, 0.6, 1.0, 0.09, b)
    limbs(it, 4, 2.0, 0.5, 1.2, 0.07, b, off=0.9)
    cols = ("#3a6a35", "#4b7f3c", "#6a9c4b")
    for y, r, h, n, s in ((2.05, 0.98, 0.7, 11, 0.8), (3.05, 0.85, 0.75, 9, 0.75), (3.95, 0.5, 0.7, 5, 0.6)):
        it.crown((0, y, 0), (r, h, r), n, s, cols, low=-0.7, flat=0.85, core=0.75, off=y)
    pear = [[0, 0], [0.6, 0.04], [1, 0.28], [0.85, 0.5], [0.45, 0.72], [0.36, 0.86], [0.08, 0.9], [0.08, 1], [0, 1]]
    k = 0
    for y, n, lo, hi in ((2.05, 9, -0.6, 0.3), (3.05, 7, -0.2, 0.4), (3.9, 3, -0.1, 0.4)):
        for x, yy, z in it.spots((0, y, 0), n, lo, hi, -0.04, 0.6 + y):
            it.lathe(x, z, 0.2, yy - 0.26, 0.36, "#c3bb3c" if k % 3 else "#a9ad3f", pear)
            k += 1
    it.tree_symbol(0.05)
    return it


def damson_tree() -> T:
    it = orchard("orchard_damson_tree", "Damson tree with clusters of dark fruit", ["prunus insititia", "plum", "fruit tree", "orchard", "hedgerow fruit"])
    b = "#4f4440"
    it.trunk(0.16, 1.5, b)
    limbs(it, 5, 1.0, 0.95, 1.1, 0.09, b)
    c = (0, 2.35, 0)
    it.crown(c, (1.4, 1.15, 1.4), 19, 0.95, ("#49702f", "#5f8a3a", "#7ea64c"), low=-0.6, core=0.72)
    for i, (x, y, z) in enumerate(it.spots(c, 11, -0.5, 0.5, 0.0)):  # three plums on a spur
        ln = math.hypot(x, z)
        tx, tz = -z / ln * 0.07, x / ln * 0.07
        for dx, dy, col in ((1, 0.02, "#2f2350"), (-1, 0.0, "#3a2b63"), (0.1, -0.13, "#463a78")):
            it.ball(x + tx * dx, y + dy + 0.02 * (i % 2), z + tz * dx, 0.14, 0.17, col)
    it.tree_symbol(0.05)
    return it


def cherry_tree() -> T:
    it = orchard("orchard_cherry_tree", "Fruiting sweet cherry tree with paired cherries", ["prunus avium", "fruit tree", "orchard", "red cherries", "summer"])
    b = "#7a4c3e"
    it.trunk(0.22, 1.9, b)
    limbs(it, 5, 1.35, 1.1, 1.3, 0.11, b)
    c = (0, 2.95, 0)
    it.crown(c, (1.65, 1.3, 1.65), 17, 1.15, ("#376b32", "#4a823a", "#67a04a"), low=-0.55, flat=0.78, core=0.76)
    for i, (x, y, z) in enumerate(it.spots(c, 12, -0.68, 0.15, 0.07)):  # two cherries on their stalks
        phi = math.atan2(z, x)
        out = 0.05
        x, z = x + out * math.cos(phi), z + out * math.sin(phi)
        h = 0.34
        it.plate(x, z, phi + math.pi / 2, [(-0.012, y + 0.1), (0.012, y + 0.1), (0.11, y - h + 0.08), (0.09, y - h + 0.08), (0, y - 0.03), (-0.09, y - h + 0.08), (-0.11, y - h + 0.08)], 0.022, "#6f9440")
        for s in (1, -1):
            it.ball(x - s * 0.1 * math.sin(phi), y - h + 0.04 + 0.02 * (i % 2) * s, z + s * 0.1 * math.cos(phi), 0.15, 0.14, "#b3122a" if s > 0 else "#d02338")
    it.tree_symbol(0.05)
    return it


def apricot_tree() -> T:
    it = orchard("orchard_apricot_tree", "Apricot tree with a low open crown", ["prunus armeniaca", "stone fruit", "fruit tree", "orchard", "orange fruit"])
    b = "#7d5a45"
    it.trunk(0.2, 0.75, b, top=1.0)
    cols = ("#55873a", "#6c9f45", "#8bb85a")
    k = 0
    for i in range(6):
        a = 0.35 + TAU * i / 6
        reach, y = (1.35, 1.6) if i % 2 else (1.15, 1.95)
        it.limb(0, 0, a, [(0, 0.6), (reach * 0.3, 0.95), (reach * 0.65, y - 0.3), (reach, y - 0.08)], 0.12, 0.05, b)
        x, z = reach * math.cos(a), reach * math.sin(a)
        it.blob(x, y, z, 1.0, 0.62, cols[i % 2], 0.9, 40 * i)
        it.blob(x * 0.68 - z * 0.2, y + 0.14, z * 0.68 + x * 0.2, 0.75, 0.5, cols[1 + i % 2], 0.65, 70 * i)
        it.blob(x * 1.18 + z * 0.22, y - 0.12, z * 1.18 - x * 0.22, 0.6, 0.42, cols[(i + 1) % 3], 0.55, 20 * i)
        for j in range(4):
            t = a + (0.9, -0.8, 0.15, 2.4)[j]
            px, py, pz = it.skin((x, y - 0.02, z), (math.cos(t), (-0.35, -0.15, 0.4, -0.2)[j], math.sin(t)), 0.05)
            it.ball(px, py, pz, 0.15, 0.145, ("#f0953a", "#f3a94c", "#e97f35")[k % 3])
            k += 1
    it.tree_symbol(0.05)
    return it


def peach_tree() -> T:
    it = orchard("orchard_peach_tree", "Peach tree trained to an open vase shape", ["prunus persica", "nectarine", "goblet", "fruit tree", "orchard", "stone fruit"])
    b = "#7b5746"
    it.trunk(0.2, 0.7, b, top=1.05)
    cols = ("#4c8037", "#639942", "#83b356")
    k = 0
    for i in range(6):  # six scaffold limbs that leave the middle open
        a = 0.2 + TAU * i / 6
        it.limb(0, 0, a, [(0, 0.55), (0.35, 0.9), (0.75, 1.5), (0.98, 2.2), (1.12, 2.75)], 0.12, 0.045, b)
        for r, y, w, h, c in ((0.95, 1.75, 0.62, 0.55, 0), (1.1, 2.2, 0.72, 0.68, 1), (1.2, 2.72, 0.6, 0.66, 2)):
            it.blob(r * math.cos(a), y, r * math.sin(a), w, h, cols[(c + i % 2) % 3], w * 0.85, 40 * i + 30 * c)
        for j, (r, y, t) in enumerate(((0.95, 1.72, 0.5), (1.1, 2.15, -0.7), (1.1, 2.2, 0.8), (1.2, 2.68, 0.0))):
            px, py, pz = it.skin((r * math.cos(a), y, r * math.sin(a)), (math.cos(a + t), -0.1 + 0.15 * (j % 2), math.sin(a + t)), 0.05)
            it.ball(px, py, pz, 0.17, 0.165, ("#f2a071", "#e6765a", "#f4b27e")[k % 3])
            k += 1
    it.symbol = [{"shape": "circle", "x": 0, "z": 0, "r": 0.49}, {"shape": "circle", "x": 0, "z": 0, "r": 0.24}, {"shape": "circle", "x": 0, "z": 0, "r": 0.05}]
    return it


def quince_tree() -> T:
    it = orchard("orchard_quince_tree", "Quince tree with yellow fruit", ["cydonia", "fruit tree", "orchard", "golden", "jelly"])
    b = "#5f5145"
    it.limb(0, 0, 0.5, [(0, 0), (0.05, 0.5), (-0.04, 1.0), (0.0, 1.5)], 0.24, 0.16, b, across=0.2)
    it.lathe(0, 0, 0.36, 0, 0.16, b, [[1, 0], [0.8, 0.4], [0.6, 1], [0, 1]])
    for i in range(6):
        a = 0.2 + TAU * i / 6
        it.limb(0, 0, a, [(0, 1.1), (0.4, 1.3 + 0.1 * (i % 2)), (0.75, 1.75), (1.15, 1.85)], 0.11, 0.05, b)
    c = (0, 2.2, 0)
    it.crown(c, (1.6, 0.95, 1.6), 20, 0.95, ("#5f7a52", "#77926a", "#94ab84"), low=-0.5, flat=0.74, core=0.72)
    quince = [[0, 0], [0.45, 0.02], [0.95, 0.25], [1, 0.45], [0.75, 0.72], [0.42, 0.86], [0.4, 0.97], [0.1, 1], [0, 1]]
    fruit(it, c, 24, 0.25, 0.29, ("#f0cf2f", "#e6bd28", "#f5dc55"), -0.55, 0.45, profile=quince)
    it.tree_symbol(0.05)
    return it


def walnut_tree() -> T:
    it = orchard("orchard_walnut_tree", "Mature walnut tree with a broad canopy", ["juglans", "nut tree", "orchard", "large", "shade tree"])
    b = "#8f887d"
    it.trunk(0.62, 2.6, b, flare=1.5, top=0.9)
    for i in range(6):
        a, q = 0.25 + TAU * i / 6, 0.95 + 0.1 * (i % 2)
        it.limb(0, 0, a, [(0, 1.8), (0.7 * q, 2.7), (1.6 * q, 3.4), (2.8 * q, 3.9)], 0.34, 0.12, b)
    c = (0, 4.7, 0)
    it.crown(c, (3.7, 1.95, 3.7), 32, 2.0, ("#3f6c2c", "#528235", "#6c9d43"), low=-0.42, flat=0.68, core=0.75)
    for i, (x, y, z) in enumerate(it.spots(c, 10, -0.5, 0.35, 0.0)):  # green husks in pairs
        ln = math.hypot(x, z)
        for s in (1, -1):
            it.ball(x - s * z / ln * 0.07, y - 0.02 * (i % 2) * s, z + s * x / ln * 0.07, 0.16, 0.18, "#d3e07a" if s > 0 else "#c2d160")
    it.tree_symbol(0.06)
    return it


def hazel_stool() -> T:
    it = orchard("orchard_hazel_stool", "Multi-stem hazel stool with nut clusters", ["corylus", "cobnut", "coppice", "hazelnut", "nuttery", "orchard"])
    b = ("#8a6d53", "#7a5f48")
    it.lathe(0, 0, 0.62, 0, 0.2, b[1], [[1, 0], [0.9, 0.5], [0.7, 0.9], [0, 1]])
    for i in range(10):
        a = i * 2.39996
        r0, reach = 0.12 + 0.1 * (i % 2), 0.55 + 0.35 * (i % 3) / 2
        it.limb(r0 * math.cos(a), r0 * math.sin(a), a, [(0, 0.05), (reach * 0.15, 0.9), (reach * 0.5, 1.7), (reach, 2.35)], 0.085, 0.035, b[i % 2])
    c = (0, 2.35, 0)
    it.crown(c, (1.45, 0.95, 1.45), 19, 0.9, ("#4d7c36", "#648f42", "#86ad57"), low=-0.55, flat=0.75, core=0.7)
    for i, (x, y, z) in enumerate(it.spots(c, 14, -0.6, 0.35, -0.01)):  # a nut in its frilled husk
        it.lathe(x, z, 0.13, y - 0.05, 0.09, "#c6d97a", [[0, 0.3], [0.6, 0.25], [1, 0.0], [0.65, 0.4], [0.6, 0.85], [0.2, 1]])
        it.ball(x, y - 0.07, z, 0.095, 0.115, "#8f4f20" if i % 2 else "#a5622b")
    it.symbol = [{"shape": "circle", "x": 0, "z": 0, "r": 0.49}, *({"shape": "circle", "x": round(0.13 * math.cos(a), 3), "z": round(0.13 * math.sin(a), 3), "r": 0.035} for a, _x, _z in spread(8, 1))]
    return it


def medlar_tree() -> T:
    it = orchard("orchard_medlar_tree", "Medlar tree with russet fruit", ["mespilus", "heritage fruit", "fruit tree", "orchard", "brown fruit"])
    b = "#6d5f50"
    it.lathe(0, 0, 0.36, 0, 0.2, b, [[1, 0], [0.8, 0.4], [0.6, 1], [0, 1]])
    it.limb(0, 0, 0.1, [(0, 0), (0.1, 0.45), (0.02, 0.85), (-0.06, 1.25)], 0.22, 0.15, b, across=0.19)
    for i in range(6):
        a = 0.3 + TAU * i / 6
        it.limb(0, 0, a, [(0, 0.95), (0.45, 1.15), (0.9, 1.5), (1.35, 1.35)], 0.11, 0.045, b)
    c = (0, 1.75, 0)
    it.crown(c, (1.7, 0.85, 1.7), 21, 0.95, ("#4a6d33", "#61853c", "#7f9c48"), low=-0.4, flat=0.7, core=0.74)
    medlar = [[0, 0.12], [0.35, 0.12], [0.75, 0], [0.8, 0.08], [1, 0.42], [0.85, 0.78], [0.4, 0.95], [0, 1]]  # open at its end, like a crown
    fruit(it, c, 28, 0.12, 0.11, ("#8a4a20", "#9c5a2a", "#74401d"), -0.5, 0.55, profile=medlar)
    it.tree_symbol(0.05)
    return it


# =============================================================================================== 371-380 rows and care

def ring_pts(r1: float, r0: float, n: int = 11) -> list[tuple[float, float]]:
    """A flat ring as one outline with a hair-thin slit at the back."""
    a0, a1 = -math.pi / 2 + 0.004, 1.5 * math.pi - 0.004
    arc = [a0 + (a1 - a0) * i / n for i in range(n + 1)]
    return [(r1 * math.cos(a), r1 * math.sin(a)) for a in arc] + [(r0 * math.cos(a), r0 * math.sin(a)) for a in arc[::-1]]


def mulch(it: T, w: float, h: float = 0.06, c: str = MULCH, chips: int = 9) -> None:
    it.lathe(0, 0, w, 0, h, c, [[1, 0], [0.96, 0.5], [0.8, 1], [0, 1]])
    for i in range(chips):
        a, q = i * 2.39996, w * 0.42 * math.sqrt((i + 1.5) / (chips + 1.5))
        it.box(q * math.cos(a), q * math.sin(a), 0.11, 0.045, h - 0.012, 0.028, ("#7b5a3d", "#8c6a49")[i % 2], rot=round(i * 47 % 180, 1))


def young_tree(it: T, h: float, cols: tuple[str, str, str] = LEAF, n: int = 10, r: float = 0.5, trunk: float = 0.06, start: float = 0.5, b: str = "#7a6450", fruits: int = 0) -> tuple[float, float, float]:
    """A young fruit tree `h` high whose crown starts at `start` of its height. Returns the crown's middle."""
    it.trunk(trunk, h * 0.85, b, flare=1.35, top=0.5)
    cy, ry = h * (1 + start) / 2, h * (1 - start) / 2
    for i in range(4):
        a = 0.4 + TAU * i / 4
        it.limb(0, 0, a, [(0, h * start * 0.95), (r * 0.4, h * start + ry * 0.3), (r * 0.7, h * start + ry * 0.75)], trunk * 0.55, trunk * 0.28, b)
    it.crown((0, cy, 0), (r, ry, r), n, r * 0.95, cols, low=-0.75, core=0.7)
    if fruits:
        fruit(it, (0, cy, 0), fruits, 0.1, 0.095, APPLES, -0.5, 0.5)
    return 0, cy, 0


def drip_ring() -> T:
    it = orchard("tree_drip_ring", "Tree drip ring with a feed pipe and visible emitters", ["irrigation", "watering", "dripper", "fruit tree", "orchard"], "outdoor")
    mulch(it, 1.5, 0.06, chips=6)
    young_tree(it, 2.3, n=10, r=0.52, trunk=0.08, fruits=6)
    it.flat(ring_pts(0.53, 0.485), 0.062, 0.042, "#25282b")
    for i in range(8):
        a = 0.2 + TAU * i / 8
        x, z = 0.507 * math.cos(a), 0.507 * math.sin(a)
        it.post(x, z, 0.075, 0.056, 0.075, "#c8322b" if i % 2 else "#d84a35")
        it.lathe(0.6 * math.cos(a), 0.6 * math.sin(a), 0.17, 0.05, 0.016, "#33271e", [[1, 0], [0.9, 0.7], [0.6, 1], [0, 1]])
    it.box(0, -0.507, 0.12, 0.075, 0.052, 0.068, "#3f454a")
    it.limb(0, 0, -math.pi / 2, [(0.52, 0.083), (0.7, 0.083), (0.8, 0.025), (1.25, 0.025)], 0.045, 0.045, "#25282b", across=0.045)
    it.rod_z(0, 0.045, -1.14, 0.12, 0.085, "#3f454a")
    it.symbol = [{"shape": "circle", "x": 0, "z": 0.1, "r": 0.4}, {"shape": "circle", "x": 0, "z": 0.1, "r": 0.28}, {"shape": "circle", "x": 0, "z": 0.1, "r": 0.04}, {"shape": "line", "x1": 0, "z1": -0.5, "x2": 0, "z2": -0.15}]
    return it


def staked_tree() -> T:
    it = orchard("young_fruit_tree_twin_stakes", "Young fruit tree between twin stakes with cross ties", ["sapling", "support", "planting", "orchard", "tree tie"])
    mulch(it, 0.95)
    young_tree(it, 2.5, n=12, r=0.55, trunk=0.06, start=0.56, fruits=7)
    for x in (-0.36, 0.36):
        it.post(x, 0, 0.075, 0, 1.42, TIMBER)
        it.lathe(x, 0, 0.075, 1.42, 0.03, TIMBER_D, [[1, 0], [0.5, 1], [0, 1]])
    it.box(0, -0.052, 0.86, 0.028, 0.5, 0.075, TIMBER_D)
    for y in (0.86, 1.2):  # rubber ties that cross between the stake and the trunk
        for s in (1, -1):
            it.plate(0, 0.012 * s, 0, [(-0.36, y + 0.045 * s - 0.02), (0.36, y - 0.045 * s - 0.02), (0.36, y - 0.045 * s + 0.02), (-0.36, y + 0.045 * s + 0.02)], 0.018, BLACK)
        for x in (-0.36, 0.36):
            it.post(x, 0, 0.09, y - 0.07, 0.14, BLACK)
        it.post(0, 0, 0.085, y - 0.035, 0.07, BLACK)
    it.tree_symbol(0.05)
    it.symbol += [{"shape": "circle", "x": s * 0.3, "z": 0, "r": 0.04} for s in (-1, 1)]
    return it


def trunk_guard() -> T:
    it = orchard("wire_trunk_guard", "Wire mesh trunk guard on a mulch circle", ["tree protection", "rabbit guard", "deer", "fruit tree", "orchard", "cage"], "outdoor")
    mulch(it, 1.15, 0.07)
    young_tree(it, 2.4, n=11, r=0.55, trunk=0.08, start=0.57, fruits=6)
    r = 0.19
    for i in range(12):
        a = TAU * i / 12
        it.post(r * math.cos(a), r * math.sin(a), 0.011, 0.05, 1.05, STEEL)
    for k in range(9):
        it.flat(ring_pts(r + 0.009, r - 0.009), 0.09 + 0.125 * k, 0.011, STEEL_D if k % 8 else STEEL)
    it.tree_symbol(0.12)
    return it


DIGITS = {  # drawn on a grid of 2 x 4
    "2": [(0, 4), (2, 4), (2, 1.65), (0.6, 1.65), (0.6, 0.6), (2, 0.6), (2, 0), (0, 0), (0, 2.25), (1.4, 2.25), (1.4, 3.4), (0, 3.4)],
    "1": [(0.6, 0), (1.3, 0), (1.3, 4), (0.8, 4), (0.1, 3.3), (0.1, 2.7), (0.6, 3.1)],
}


def end_post() -> T:
    it = orchard("orchard_row_end_post", "Orchard row end post with a numbered sign", ["row marker", "number 12", "vineyard", "trellis", "wires"], "outdoor")
    g, cream = "#2f5d3c", "#f2ecd8"
    it.lathe(-0.75, 0, 0.3, 0, 0.05, SOIL, [[1, 0], [0.8, 0.7], [0.5, 1], [0, 1]])
    it.lathe(-0.75, 0, 0.13, 0, 1.95, TIMBER, [[1, 0], [1, 0.975], [0.55, 1], [0, 1]])
    it.box(-0.75, 0.075, 0.5, 0.025, 1.28, 0.4, g)
    for x, y, w, h in ((-0.75, 1.27, 0.52, 0.02), (-0.75, 1.67, 0.52, 0.02), (-1.0, 1.28, 0.02, 0.4), (-0.5, 1.28, 0.02, 0.4)):
        it.box(x, 0.077, w, 0.034, y, h, cream)
    for d, x in (("1", -0.885), ("2", -0.735)):
        it.plate(x, 0.093, 0, [(u * 0.065, 1.35 + v * 0.065) for u, v in DIGITS[d]], 0.014, cream)
    for x in (-0.95, -0.55):
        it.rod_z(x, 1.635, 0.09, 0.02, 0.022, STEEL)
    for y in (0.55, 0.95, 1.76):  # wires that start here, each wound round the post
        it.post(-0.75, 0, 0.142, y - 0.018, 0.036, STEEL_D)
        it.rod_x(0.03, y, -0.066, 1.6, 0.012, STEEL)
        it.rod_x(-0.42, y, -0.066, 0.1, 0.04, STEEL_D)
        it.post(0.8, 0, 0.082, y - 0.014, 0.028, STEEL_D)
    it.post(0.8, 0, 0.07, 0, 1.9, TIMBER_D)
    it.lathe(0.8, 0, 0.22, 0, 0.045, SOIL, [[1, 0], [0.8, 0.7], [0.5, 1], [0, 1]])
    it.limb(-0.75, -0.0, math.pi, [(0.03, 1.5), (0.32, 0.75), (0.6, 0.02)], 0.085, 0.085, TIMBER_D, across=0.07)
    # a young cordon on the wires
    it.trunk(0.05, 1.85, "#7a6450", x=0.2, flare=1.3)
    for i in range(7):
        y = 0.5 + 0.21 * i
        it.ball(0.2 + 0.05 * (-1) ** i, y, 0.02 * (-1) ** (i // 2), 0.46 - 0.025 * i, 0.36, LEAF[(i * 2) % 3], 0.32)
    for i in range(6):
        it.ball(0.2 + (0.18, -0.14, 0.12, -0.17, 0.03, 0.1)[i], 0.55 + 0.2 * i, 0.13, 0.11, 0.105, APPLES[i % 3])
    it.symbol = [{"shape": "circle", "x": -0.27, "z": 0, "r": 0.2}, {"shape": "line", "x1": -0.3, "z1": 0, "x2": 0.48, "z2": 0}, {"shape": "circle", "x": 0.37, "z": 0, "r": 0.12}, {"shape": "circle", "x": 0.1, "z": 0, "r": 0.4}]
    return it


def support_wires() -> T:
    it = orchard("orchard_support_wires", "Tensioned support wires with an angled end brace", ["trellis", "strainer post", "espalier wires", "vineyard", "raspberry"], "outdoor")
    for x, d, h in ((-1.5, 0.14, 1.95), (1.5, 0.1, 1.85)):
        it.lathe(x, 0, d * 2.2, 0, 0.05, SOIL, [[1, 0], [0.8, 0.7], [0.5, 1], [0, 1]])
        it.lathe(x, 0, d, 0, h, TIMBER, [[1, 0], [1, 0.975], [0.55, 1], [0, 1]])
    it.limb(-1.5, 0, 0, [(0.05, 1.42), (0.5, 0.75), (0.98, 0.05)], 0.1, 0.1, TIMBER_D, across=0.09)  # the brace
    it.box(-0.52, 0, 0.2, 0.2, 0, 0.09, "#9b958a")
    it.rib((-2.02, 0.02, 0), (-1.54, 1.7, 0), 0.014, 0.014, STEEL_D)  # the ground anchor
    it.lathe(-2.02, 0, 0.09, 0, 0.07, STEEL_D, [[1, 0], [0.6, 0.4], [0.5, 1], [0, 1]])
    for i, y in enumerate((0.5, 0.9, 1.3, 1.7)):
        it.rod_x(0, y, 0.078, 3.0, 0.013, STEEL)
        it.post(-1.5, 0, 0.152, y - 0.016, 0.032, STEEL_D)
        it.post(1.5, 0, 0.112, y - 0.013, 0.026, STEEL_D)
        x = -0.98 + 0.12 * (i % 2)  # a turnbuckle with its two eyes
        it.rod_x(x, y, 0.078, 0.2, 0.045, "#d08a2e")
        for s in (-1, 1):
            it.rod_x(x + s * 0.125, y, 0.078, 0.055, 0.03, STEEL_D)
    for x in (0.2, 0.95):  # two young trees tied to the wires
        it.trunk(0.045, 1.8, "#7a6450", x=x, z=0.045, flare=1.3)
        for i in range(8):
            y = 0.55 + 0.17 * i
            it.ball(x + 0.045 * (-1) ** i, y, 0.05 + 0.015 * (-1) ** (i // 2), 0.42 - 0.02 * i, 0.3, LEAF[(i * 2 + (x > 0.5)) % 3], 0.24)
    it.symbol = [{"shape": "line", "x1": -0.45, "z1": 0, "x2": 0.48, "z2": 0}, *({"shape": "circle", "x": x, "z": 0, "r": 0.28} for x in (-0.36, 0.48)), {"shape": "line", "x1": -0.36, "z1": 0, "x2": -0.13, "z2": 0.2}]
    return it


def netted_tree() -> T:
    it = orchard("fruit_tree_netted", "Individual tree wrapped in fruit protection netting", ["bird net", "cherry", "crop protection", "orchard", "mesh"])
    c = young_tree(it, 2.2, n=12, r=0.62, trunk=0.09, start=0.45)
    fruit(it, c, 12, 0.11, 0.105, APPLES, -0.5, 0.5)
    prof = [(0.1, 0.62), (0.13, 0.7), (0.5, 0.85), (0.86, 1.15), (0.93, 1.6), (0.82, 2.05), (0.5, 2.42), (0.14, 2.56), (0.0, 2.57)]
    y0, y1 = 0.42, 2.57
    it.lathe(0, 0, 1.86, y0, y1 - y0, "glass", [[0.25, 0.0], [0.11, 0.08], *([r / 0.93, (y - y0) / (y1 - y0)] for r, y in prof[1:])])
    net = "#e9efe9"
    for i in range(11):
        it.limb(0, 0, TAU * i / 11, [(0.235, y0), (0.11, 0.6), *((r + 0.008, y) for r, y in prof[1:-1]), (0.03, 2.58)], 0.013, 0.013, net, across=0.012)
    for r, y in ((0.52, 0.86), (0.87, 1.15), (0.945, 1.45), (0.93, 1.75), (0.83, 2.05), (0.52, 2.42), (0.24, 0.43)):
        it.flat(ring_pts(r + 0.014, r - 0.006), y - 0.006, 0.012, net)
    it.post(0, 0, 0.21, 0.58, 0.05, "#d9862f")  # the cord that closes it round the trunk
    it.ball(0.1, 0.6, 0.06, 0.08, 0.07, "#d9862f")
    it.tree_symbol(0.05)
    it.symbol += [{"shape": "line", "x1": -0.35, "z1": -0.35, "x2": 0.35, "z2": 0.35}, {"shape": "line", "x1": -0.35, "z1": 0.35, "x2": 0.35, "z2": -0.35}]
    return it


def branch_prop() -> T:
    it = orchard("fruit_tree_branch_prop", "Low branch prop supporting a laden limb", ["crutch", "apple tree", "orchard", "heavy crop"])
    b = "#75634f"
    it.trunk(0.24, 1.7, b, x=-0.75, top=0.85)
    for a, reach, y in ((2.4, 0.85, 2.2), (4.2, 0.8, 2.25), (1.0, 0.7, 2.4), (5.6, 0.6, 2.5)):
        it.limb(-0.75, 0, a, [(0, 1.3), (reach * 0.45, 1.75), (reach, y)], 0.12, 0.05, b)
    c = (-0.8, 2.45, 0)
    it.crown(c, (1.15, 0.75, 1.15), 15, 0.8, LEAF, low=-0.4, flat=0.75, core=0.74)
    line = [(0, 1.0), (0.5, 1.24), (1.1, 1.3), (1.7, 1.24), (2.25, 1.02)]  # the low limb
    it.limb(-0.75, 0, 0, line, 0.15, 0.05, b)
    for x, y, z, w in ((0.75, 1.42, -0.1, 0.62), (1.15, 1.3, 0.1, 0.62), (1.5, 1.12, -0.03, 0.55), (0.35, 1.45, 0.05, 0.5)):
        it.blob(x, y, z, w, w * 0.6, LEAF[1 + (x > 1)], w * 0.85, x * 60)
    for i, (x, y, z) in enumerate(((0.45, 1.24, 0.13), (0.62, 1.2, -0.12), (0.95, 1.1, 0.13), (1.12, 1.08, -0.12), (1.3, 1.02, 0.12), (1.5, 0.92, 0.05), (1.62, 0.96, -0.1), (0.8, 1.42, 0.17), (1.2, 1.24, 0.37), (1.58, 1.16, 0.2), (0.3, 1.4, 0.24))):
        it.ball(x, y, z, 0.15, 0.145, APPLES[i % 3])
    fruit(it, c, 8, 0.15, 0.145, APPLES, -0.35, 0.45)
    # a forked prop: a post with two horns, the limb lies between them
    px = 0.2
    it.plate(px, 0, math.pi / 2, [(-0.035, 0), (0.035, 0), (0.035, 0.98), (0.17, 1.3), (0.115, 1.34), (0.0, 1.17), (-0.115, 1.34), (-0.17, 1.3), (-0.035, 0.98)], 0.075, "#c39a5f")
    it.box(px, 0, 0.09, 0.14, 1.155, 0.045, BLACK)
    it.box(px, 0, 0.2, 0.3, 0, 0.05, "#c39a5f")
    it.symbol = [{"shape": "circle", "x": -0.2, "z": 0, "r": 0.48}, {"shape": "circle", "x": -0.2, "z": 0, "r": 0.06}, {"shape": "circle", "x": 0.35, "z": 0, "r": 0.2}, {"shape": "line", "x1": -0.2, "z1": 0, "x2": 0.48, "z2": 0}]
    return it


def fleece_hood() -> T:
    it = orchard("sapling_frost_hood", "Frost fleece hood tied around a sapling", ["winter protection", "plant cover", "fruit tree", "horticultural fleece", "orchard"], "outdoor")
    fleece = ("#eef0ec", "#dfe3df")
    mulch(it, 0.8)
    it.trunk(0.05, 0.9, "#7a6450")
    it.post(0.13, -0.03, 0.045, 0, 1.0, TIMBER)
    it.post(0.065, -0.015, 0.09, 0.42, 0.035, BLACK)
    prof = [[0.2, 0], [0.24, 0.02], [0.7, 0.13], [0.95, 0.3], [1, 0.45], [0.92, 0.62], [0.66, 0.8], [0.25, 0.92], [0.12, 0.955], [0.24, 1], [0, 0.99]]
    it.lathe(0, 0, 0.86, 0.68, 1.42, fleece[0], prof)
    for i in range(12):  # folds
        a = TAU * i / 12 + 0.13
        pts = [(0.43 * p[0] + 0.028 * math.sin(math.pi * min(1, p[1])) ** 0.5 + 0.004, 0.68 + 1.42 * p[1]) for p in prof[1:9]]
        it.plate(0, 0, a, [(0.05, 0.75), *pts, (0.03, 2.0)], 0.035, fleece[1])
    it.lathe(0, 0, 0.44, 0.52, 0.17, fleece[1], [[1, 0], [0.8, 0.3], [0.45, 0.85], [0.44, 1], [0, 1]])  # the skirt below the cord
    it.lathe(0, 0, 0.25, 0.655, 0.045, "#3f7f4a", [[0.9, 0], [1, 0.5], [0.9, 1], [0, 1]])
    it.lathe(0, 0, 0.15, 2.015, 0.03, "#3f7f4a", [[0.9, 0], [1, 0.5], [0.9, 1], [0, 1]])
    for s in (1, -1):  # the bow
        it.plate(0, 0.13, 0, [(0, 0.67), (s * 0.05, 0.72), (s * 0.12, 0.72), (s * 0.12, 0.65), (s * 0.05, 0.64)], 0.025, "#4d9459")
        it.plate(0, 0.135, 0, [(0, 0.68), (s * 0.02, 0.67), (s * 0.075, 0.5), (s * 0.04, 0.49)], 0.016, "#4d9459")
    it.circle_symbol(0.49)
    it.symbol += [{"shape": "line", "x1": 0, "z1": 0, "x2": round(0.4 * math.cos(a), 3), "z2": round(0.4 * math.sin(a), 3)} for a, _x, _z in spread(8, 1)]
    return finish(it, {"fabric": (fleece, "fabric")})


def pest_trap() -> T:
    it = orchard("fruit_tree_pest_trap", "Fruit tree branch with a hanging pest trap", ["codling moth", "pheromone", "delta trap", "plum moth", "orchard"])
    b = "#75634f"
    it.trunk(0.14, 1.75, b, x=-0.45)
    for a, reach, y in ((2.3, 0.55, 2.15), (4.1, 0.55, 2.2), (1.1, 0.5, 2.35)):
        it.limb(-0.45, 0, a, [(0, 1.35), (reach * 0.4, 1.75), (reach, y)], 0.08, 0.035, b)
    c = (-0.5, 2.3, 0)
    it.crown(c, (0.75, 0.6, 0.75), 13, 0.6, LEAF, low=-0.6, core=0.74)
    fruit(it, c, 7, 0.12, 0.115, APPLES, -0.3, 0.4)
    it.limb(-0.45, 0, 0.25, [(0, 1.3), (0.35, 1.62), (0.8, 1.76), (1.3, 1.74)], 0.09, 0.035, b)  # the branch in front
    ca, sa = math.cos(0.25), math.sin(0.25)
    for r, dz, y, w in ((0.6, 0.12, 1.82, 0.36), (0.72, -0.16, 1.78, 0.34), (1.12, 0.05, 1.84, 0.4), (1.3, -0.04, 1.75, 0.36)):
        it.blob(-0.45 + r * ca - dz * sa, y, r * sa + dz * ca, w, w * 0.55, LEAF[1 + (r > 1)], w * 0.75, r * 70)
    for r, dz, y in ((0.52, 0.13, 1.7), (1.22, 0.12, 1.68), (1.36, -0.05, 1.63)):
        it.ball(-0.45 + r * ca - dz * sa, y, r * sa + dz * ca, 0.12, 0.115, APPLES[0])
    tx, tz = -0.45 + 0.88 * ca, 0.88 * sa  # the trap: an open three-sided tunnel on a wire
    it.post(tx, tz, 0.012, 1.3, 0.46, STEEL_D)
    w, h, y = 0.19, 0.27, 1.03
    hull = "#f3d43a"
    it.plate(tx, tz, 0, [(-w, y), (0, y + h), (w, y), (w - 0.022, y), (0, y + h - 0.034), (-w + 0.022, y)], 0.36, hull)
    it.box(tx, tz, 2 * w - 0.006, 0.352, y - 0.012, 0.016, "#f7f4e6")
    for s in (1, -1):  # turned-up lips at both ends
        it.box(tx, tz + s * 0.17, 2 * w - 0.07, 0.012, y + 0.002, 0.035, "#e6b92c")
    it.box(tx, tz, 0.05, 0.05, y + 0.003, 0.03, "#c8402f")
    for i in range(5):  # moths on the sticky floor
        it.ball(tx + (-0.1, 0.08, 0.02, -0.05, 0.11)[i], y + 0.01, tz + (0.1, 0.12, 0.07, -0.08, -0.05)[i], 0.035, 0.014, "#4b3d33", 0.02)
    it.box(tx, tz, 0.05, 0.04, y + h - 0.012, 0.035, STEEL_D)
    it.symbol = [{"shape": "circle", "x": -0.2, "z": 0, "r": 0.44}, {"shape": "circle", "x": -0.2, "z": 0, "r": 0.05}, {"shape": "line", "x1": -0.2, "z1": 0, "x2": 0.48, "z2": 0.18}, {"shape": "rect", "x": 0.25, "z": 0.13, "w": 0.2, "d": 0.2, "fill": True}]
    return it


def access_strip() -> T:
    it = orchard("orchard_access_strip", "Grass access strip with twin tractor wheel ruts between orchard rows", ["track", "lane", "mown grass", "path", "farm"], "outdoor")
    w, d, g, earth = 3.0, 4.0, ("#5a8f3e", "#6ba049", "#4b7d35"), "#6b4d34"
    it.box(0, 0, w, d, 0, 0.022, earth)
    for x, ww, c in ((-1.24, 0.52, g[1]), (0, 1.16, g[0]), (1.24, 0.52, g[1])):
        it.p("loft", x, 0, ww, d, 0.02, 0.05, c, tw=ww - 0.07, td=d)
    for x in (-0.78, 0.78):  # the tread of the tyres: chevrons in the earth
        for i in range(8):
            z = -d / 2 + 0.25 + i * 0.5
            it.flat([(x - 0.16, z - 0.08), (x, z + 0.05), (x + 0.16, z - 0.08), (x + 0.16, z + 0.0), (x, z + 0.13), (x - 0.16, z + 0.0)], 0.02, 0.014, "#543a26")
    for i in range(30):  # tufts and daisies
        x = (-1.3, -0.35, 0.05, 0.4, 1.28)[i % 5] + it.r.uniform(-0.12, 0.12)
        z = -1.85 + 3.7 * ((i * 0.618) % 1)
        if i % 3 == 2:
            it.ball(x, 0.085, z, 0.07, 0.035, "#fbfaf2" if i % 2 else "#f2d13c")
        else:
            it.p("loft", x, z, 0.1, 0.07, 0.06, it.r.uniform(0.07, 0.12), ("#7db356", "#8cc063")[i % 2], tx=x + 0.03, tz=z + 0.02, tw=0.13, td=0.03)
    it.symbol = [{"shape": "rect", "x": 0, "z": 0, "w": 1, "d": 1}, *({"shape": "rect", "x": s * 0.26, "z": 0, "w": 0.12, "d": 1, "fill": True} for s in (-1, 1))]
    return it


# =============================================================================================== 381-390 sensors and harvest

CASE = "#e9ebe8"


def sensor(item_id: str, name: str, tags: list[str], slot: str, label: str) -> T:
    return orchard(item_id, name, tags, "outdoor", ("garden", "greenhouse"), family="sensor", electric=True,
                   slots=[{"id": slot, "kind": "status", "name": {"en": label}}])


def field_post(it: T, h: float, x: float = 0, z: float = 0, d: float = 0.05) -> None:
    it.lathe(x, z, d * 5, 0, 0.035, "#8f8a80", [[1, 0], [0.95, 0.7], [0.6, 1], [0, 1]])
    it.post(x, z, d, 0.02, h - 0.02, STEEL)
    it.lathe(x, z, d * 1.15, h - 0.004, 0.02, BLACK, [[1, 0], [1, 0.5], [0.6, 1], [0, 1]])


def small_solar(it: T, x: float, y: float, z: float, w: float, d: float) -> None:
    """A solar panel that leans to the front: a side view pushed across."""
    rise = d * 0.55
    for grow, up, c in ((0.0, 0.0, STEEL_D), (-0.02, 0.008, "#1d2b4a")):
        a, b = d / 2 + grow, rise / 2 * (1 + grow / d * 2)
        it.plate(x, z, math.pi / 2, [(-a, y + b + up), (a, y - b + up), (a, y - b + up + 0.02), (-a, y + b + up + 0.02)], w + 2 * grow, c)
    for i in range(1, 4):
        it.plate(x - w / 2 + w * i / 4, z, math.pi / 2, [(-d / 2 + 0.03, y + rise * 0.44 + 0.02), (d / 2 - 0.03, y - rise * 0.44 + 0.02), (d / 2 - 0.03, y - rise * 0.44 + 0.032), (-d / 2 + 0.03, y + rise * 0.44 + 0.032)], 0.007, "#8fa3c4")
    it.rib((x, y - 0.1, z - 0.02), (x, y + 0.005, z), 0.03, 0.03, STEEL_D)


def led(it: T, x: float, y: float, z: float, slot: str, d: float = 0.022) -> None:
    it.rod_z(x, y, z, 0.012, d, "#3fae5a", bind={"slot": slot, "kind": "blink"})


def sensor_post() -> T:
    it = sensor("orchard_blossom_sensor_post", "Orchard sensor post with a shielded thermometer at blossom height", ["frost alarm", "weather", "radiation shield", "temperature", "smart orchard"], "frost", "Frost warning")
    field_post(it, 1.95, -0.25)
    it.rod_x(-0.02, 1.5, 0, 0.5, 0.028, STEEL_D)  # the arm and the shield: a stack of white louvres
    it.box(-0.25, 0, 0.075, 0.075, 1.465, 0.07, BLACK)
    for k in range(7):
        it.lathe(0.22, 0, 0.23, 1.29 + 0.042 * k, 0.034, "#f6f7f4" if k % 2 else "#e6e9e5", [[1, 0], [0.98, 0.25], [0.62, 1], [0, 1]])
    it.post(0.22, 0, 0.12, 1.28, 0.3, "#c9cec9")
    it.lathe(0.22, 0, 0.23, 1.584, 0.045, "#f6f7f4", [[1, 0], [0.95, 0.4], [0.5, 0.9], [0, 1]])
    it.post(0.22, 0, 0.02, 1.2, 0.1, STEEL)
    it.box(-0.25, 0.055, 0.16, 0.08, 1.02, 0.22, CASE)
    it.box(-0.25, 0.098, 0.1, 0.008, 1.12, 0.07, "#22303a")
    led(it, -0.2, 1.065, 0.1, "frost")
    it.limb(-0.25, 0.03, 0, [(0.05, 1.03), (0.12, 0.98), (0.2, 1.08), (0.42, 1.22), (0.47, 1.3)], 0.012, 0.012, BLACK)
    small_solar(it, -0.25, 1.98, 0.02, 0.3, 0.22)
    # a flowering twig beside it shows the height
    it.limb(0.1, -0.34, 0.1, [(0.0, 0), (0.03, 0.7), (0.12, 1.2), (0.3, 1.62)], 0.05, 0.02, "#6d5847")
    it.limb(0.12, -0.33, 2.6, [(0, 0.85), (0.15, 1.15), (0.24, 1.5)], 0.028, 0.014, "#6d5847")
    it.lathe(0.1, -0.34, 0.2, 0, 0.035, SOIL, [[1, 0], [0.7, 0.7], [0, 1]])
    pts = [(0.4, 1.62, -0.3), (0.33, 1.5, -0.33), (0.25, 1.34, -0.3), (0.2, 1.2, -0.35), (-0.07, 1.48, -0.22), (0.0, 1.27, -0.27), (0.06, 1.12, -0.3), (0.32, 1.67, -0.33), (0.15, 1.02, -0.29)]
    for i, (x, y, z) in enumerate(pts):
        it.ball(x, y, z, 0.13, 0.09, BLOSSOM if i % 2 else "#f6cfd8", 0.12)
        if i < 5:
            it.ball(x + 0.06, y - 0.05, z - 0.03, 0.1, 0.05, "#8dba58")
    it.symbol = [{"shape": "circle", "x": -0.3, "z": 0.15, "r": 0.1}, {"shape": "line", "x1": -0.3, "z1": 0.15, "x2": 0.25, "z2": 0.15}, {"shape": "circle", "x": 0.25, "z": 0.15, "r": 0.2}]
    return it


def leaf_wetness() -> T:
    it = sensor("leaf_wetness_sensor", "Leaf wetness sensor on an angled bracket", ["scab warning", "mildew", "dew", "plant disease", "smart orchard"], "wet", "Leaves wet")
    field_post(it, 1.25, -0.16, -0.05, 0.045)
    it.box(-0.16, -0.05, 0.075, 0.075, 1.0, 0.07, BLACK)
    it.limb(-0.16, 0.0, 0, [(0.02, 1.035), (0.12, 1.04), (0.26, 1.12)], 0.028, 0.024, STEEL_D, across=0.028)
    it.box(-0.12, -0.02, 0.05, 0.07, 1.012, 0.045, STEEL_D)
    # the sensor: a leaf-shaped white board that leans to the front, with a gold comb on it
    lean = [(-0.17, 1.235), (0.17, 1.015), (0.176, 1.027), (-0.164, 1.247)]
    it.plate(0.13, 0.03, math.pi / 2, lean, 0.2, "#f7f8f4")
    it.plate(0.13, 0.03, math.pi / 2, [(0.165, 1.018), (0.215, 0.986), (0.221, 0.998), (0.171, 1.03)], 0.11, "#f7f8f4")
    it.plate(0.13, 0.03, math.pi / 2, [(-0.215, 1.265), (-0.165, 1.232), (-0.159, 1.244), (-0.209, 1.277)], 0.11, "#f7f8f4")

    def on(z0: float, z1: float, up: float = 0.012) -> list[tuple[float, float]]:
        def y(z: float) -> float:
            return 1.235 - (z + 0.17) * 0.22 / 0.34 + up
        return [(z0, y(z0)), (z1, y(z1)), (z1, y(z1) + 0.007), (z0, y(z0) + 0.007)]
    for i in range(9):
        z = -0.135 + 0.034 * i
        it.plate(0.13 + (0.012 if i % 2 else -0.012), 0.03, math.pi / 2, on(z, z + 0.013), 0.15, "#c99a34")
    for s in (-1, 1):
        it.plate(0.13 + s * 0.083, 0.03, math.pi / 2, on(-0.145, 0.155), 0.012, "#c99a34")
    for i in range(6):  # dew
        z = (-0.1, -0.03, 0.04, 0.1, 0.0, 0.13)[i]
        it.ball(0.13 + (0.045, -0.05, 0.03, -0.03, 0.07, 0.05)[i], 1.235 - (z + 0.17) * 0.647 + 0.019, 0.03 + z, 0.026, 0.02, "#8fd0ee")
    it.box(-0.16, -0.005, 0.12, 0.06, 0.62, 0.17, CASE)
    it.box(-0.16, 0.026, 0.07, 0.006, 0.7, 0.05, "#22303a")
    led(it, -0.125, 0.655, 0.03, "wet", 0.018)
    it.limb(-0.16, 0.01, 0, [(0.04, 0.63), (0.1, 0.6), (0.2, 0.78), (0.24, 0.98), (0.27, 1.1)], 0.011, 0.011, BLACK)
    it.symbol = [{"shape": "circle", "x": -0.3, "z": -0.1, "r": 0.12}, {"shape": "rect", "x": 0.2, "z": 0.05, "w": 0.45, "d": 0.7, "fill": True}]
    return it


def trunk_sensor() -> T:
    it = sensor("fruit_tree_trunk_growth_sensor", "Fruit tree trunk growth sensor with a measuring band", ["dendrometer", "girth", "water stress", "apple tree", "smart orchard"], "stress", "Tree is dry")
    b = "#7d6a56"
    it.lathe(0, 0, 0.34, 0, 1.5, b, [[1, 0], [0.8, 0.06], [0.68, 0.18], [0.64, 0.6], [0.7, 1], [0, 1]])
    for i in range(5):
        a = 0.5 + TAU * i / 5
        it.limb(0, 0, a, [(0, 1.2), (0.3, 1.55), (0.62, 1.9)], 0.12, 0.05, b)
    c = (0, 2.1, 0)
    it.crown(c, (1.0, 0.7, 1.0), 14, 0.75, LEAF, low=-0.5, flat=0.76, core=0.74)
    fruit(it, c, 9, 0.13, 0.125, APPLES, -0.45, 0.4)
    y = 0.72
    it.lathe(0, 0, 0.245, y, 0.05, "#d9dde0", [[1, 0], [1, 1], [0, 1]])  # the steel band with its scale
    for i in range(7):
        t = math.radians(20 + 15 * i)
        it.box(0.121 * math.cos(t), 0.121 * math.sin(t), 0.012, 0.005, y + 0.006, 0.022 + 0.014 * (i % 2), BLACK, rot=round(math.degrees(t) - 90, 1))
    it.rod_x(0.0, y + 0.075, 0.128, 0.11, 0.024, STEEL)  # the spring and its two lugs
    for s in (-1, 1):
        it.box(s * 0.062, 0.122, 0.018, 0.03, y + 0.02, 0.075, STEEL_D)
    it.box(0.0, 0.155, 0.13, 0.075, y + 0.13, 0.17, CASE)
    it.box(0, 0.12, 0.05, 0.05, y + 0.085, 0.05, STEEL_D)
    it.box(0.0, 0.195, 0.085, 0.007, y + 0.2, 0.06, "#22303a")
    led(it, 0.04, y + 0.16, 0.196, "stress", 0.02)
    it.limb(0, 0.15, math.pi, [(0.05, y + 0.14), (0.1, y + 0.02), (0.13, 0.35), (0.2, 0.03), (0.3, 0.01)], 0.014, 0.014, BLACK)
    it.tree_symbol(0.07)
    return it


def soil_station() -> T:
    it = sensor("soil_probe_station_two_depths", "Soil probe station with cables to two depths", ["moisture", "tensiometer", "irrigation", "root zone", "smart orchard"], "dry", "Soil too dry")
    # a low bank of soil, cut open in front, so that both depths are seen
    it.box(0.12, 0, 0.86, 0.36, 0, 0.16, "#5d4230")
    it.box(0.12, 0, 0.866, 0.366, 0.16, 0.16, "#4a3324")
    it.box(0.12, 0, 0.872, 0.372, 0.32, 0.035, "#5f9440")
    for i in range(7):
        x = -0.25 + 0.125 * i
        it.p("loft", x, 0.1 * (-1) ** i, 0.07, 0.05, 0.35, 0.07, "#74a84f", tx=x + 0.02, tz=0.1 * (-1) ** i, tw=0.11, td=0.012)
    for x, y, w in ((-0.1, 0.06, 0.06), (0.3, 0.09, 0.05), (0.46, 0.24, 0.045), (0.02, 0.25, 0.04)):
        it.ball(x, y, 0.182, w, w * 0.7, "#8d7a66", 0.03)
    px = -0.19
    it.post(px, -0.05, 0.05, 0.02, 1.13, STEEL)
    it.box(px, 0.0, 0.2, 0.09, 0.78, 0.26, CASE)
    it.box(px, 0.048, 0.13, 0.008, 0.9, 0.09, "#22303a")
    led(it, px + 0.06, 0.83, 0.049, "dry", 0.022)
    small_solar(it, px, 1.2, -0.03, 0.26, 0.2)
    for i, (x, y, c) in enumerate(((0.17, 0.24, "#2f86c9"), (0.43, 0.08, "#d9762b"))):  # a probe with its three pins at each depth
        it.box(x, 0.19, 0.1, 0.035, y - 0.03, 0.075, c)
        for k in (-1, 0, 1):
            it.post(x + 0.03 * k, 0.195, 0.012, y - 0.085 + (0.02 if i else 0), 0.065, STEEL)
        ex = x - px
        it.limb(px, 0.16, 0, [(0.05 + 0.06 * i, 0.79 - 0.0 * i), (0.08 + 0.07 * i, 0.55), (ex * 0.62, 0.4 + 0.03 * i), (ex * 0.93, 0.38), (ex, 0.28), (ex, y + 0.04)], 0.018, 0.018, c, across=0.018)
        it.rod_x(px + (0.02 + 0.06 * i), 0.8, 0.1 + 0.01, 0.03, 0.03, BLACK)
        it.rod_z(px + 0.05 + 0.06 * i if i == 0 else px + 0.09, 0.8, 0.1, 0.13, 0.026, BLACK)
        it.box(x + 0.105, 0.187, 0.06, 0.012, y - 0.01, 0.035, "#f3efe2")
    it.symbol = [{"shape": "rect", "x": 0.03, "z": 0, "w": 0.9, "d": 0.8}, {"shape": "circle", "x": -0.35, "z": -0.1, "r": 0.14}, {"shape": "circle", "x": 0.1, "z": 0.3, "r": 0.1}, {"shape": "circle", "x": 0.4, "z": 0.3, "r": 0.1}]
    return it


def flow_meter() -> T:
    it = sensor("orchard_row_flow_meter", "Orchard row flow meter with a dial and pipe unions", ["water meter", "irrigation", "litres", "leak", "smart orchard"], "flow", "Water flows")
    y, pipe, brass, brass_d = 0.34, "#2b2f33", "#c79a3f", "#a57c2e"
    for s in (-1, 1):
        it.rod_x(s * 0.34, y, 0, 0.36, 0.06, pipe)
        it.rod_x(s * 0.345, y, 0, 0.012, 0.0665, "#3b7fc4")
        it.rod_x(s * 0.4, y, 0, 0.03, 0.0665, "#3b7fc4")
        x = s * 0.17  # a union: a six-sided nut between two collars
        it.plate(x, 0, math.pi / 2, [(0.056 * math.cos(TAU * k / 6), y + 0.056 * math.sin(TAU * k / 6)) for k in range(6)], 0.055, brass_d)
        it.rod_x(x - s * 0.04, y, 0, 0.03, 0.084, brass)
        it.rod_x(x + s * 0.04, y, 0, 0.03, 0.084, brass)
        it.box(s * 0.44, 0, 0.05, 0.05, 0, y - 0.02, TIMBER)
        it.box(s * 0.44, 0, 0.055, 0.082, y - 0.05, 0.03, STEEL_D)
        it.box(s * 0.44, 0, 0.055, 0.076, y + 0.029, 0.01, STEEL_D)
        it.lathe(s * 0.44, 0, 0.16, 0, 0.03, SOIL, [[1, 0], [0.7, 0.7], [0, 1]])
    it.rod_x(0, y, 0, 0.28, 0.095, brass)
    it.lathe(0, 0, 0.17, y - 0.065, 0.13, brass, [[0.6, 0], [0.9, 0.2], [1, 0.45], [1, 1], [0, 1]])
    it.lathe(0, 0, 0.185, y + 0.06, 0.055, "#2f6fb0", [[0.95, 0], [1, 0.15], [1, 1], [0.86, 1], [0.86, 0.8], [0, 0.8]])
    it.post(0, 0, 0.156, y + 0.1, 0.006, "#f8f8f4")
    top = y + 0.106
    for i in range(10):
        a = TAU * i / 10
        it.box(0.064 * math.cos(a), 0.064 * math.sin(a), 0.014, 0.005, top - 0.001, 0.003, BLACK, rot=round(math.degrees(a), 1))
    it.flat([(-0.008, 0.014), (0.008, 0.014), (0.042, -0.04), (0.036, -0.044)], top - 0.001, 0.005, "#d1302a")
    it.box(0, 0.03, 0.06, 0.018, top - 0.001, 0.003, BLACK)
    for i in range(4):
        it.box(-0.021 + 0.014 * i, 0.03, 0.009, 0.011, top + 0.001, 0.003, "#f8f8f4")
    it.plate(0, -0.08, math.pi / 2, [(0.0, top - 0.012), (-0.012, top - 0.012), (-0.062, top + 0.13), (-0.05, top + 0.134)], 0.165, "#2f6fb0")  # the lid, open
    it.box(0, 0.105, 0.075, 0.05, y - 0.05, 0.08, CASE)
    led(it, 0.02, y - 0.02, 0.131, "flow", 0.018)
    it.limb(0, 0.11, 0, [(-0.02, y - 0.045), (-0.05, y - 0.15), (-0.13, 0.05), (-0.3, 0.008)], 0.012, 0.012, BLACK)
    it.symbol = [{"shape": "rect", "x": 0, "z": 0, "w": 1, "d": 0.3, "fill": True}, {"shape": "circle", "x": 0, "z": 0, "r": 0.45}, {"shape": "circle", "x": 0, "z": 0, "r": 0.3}]
    return it


def flushing_post() -> T:
    it = orchard("drip_line_flushing_post", "Drip line end post with a flushing valve", ["irrigation", "drain cock", "watering", "orchard"], "outdoor", ("garden", "greenhouse"))
    pipe, x0 = "#26292c", 0.55
    it.lathe(x0, 0, 0.26, 0, 0.05, SOIL, [[1, 0], [0.8, 0.7], [0.5, 1], [0, 1]])
    it.lathe(x0, 0, 0.09, 0, 0.85, TIMBER, [[1, 0], [1, 0.95], [0.5, 1], [0, 1]])
    it.limb(x0, 0.068, 0, [(-1.35, 0.028), (-0.3, 0.028), (-0.1, 0.05), (-0.01, 0.16), (0.0, 0.3), (0.0, 0.52)], 0.045, 0.045, pipe, across=0.045)
    for i in range(4):  # drippers with the wet earth below them
        x = -0.65 + 0.27 * i
        it.box(x, 0.068, 0.07, 0.06, 0.008, 0.055, "#4b545b")
        it.post(x, 0.068, 0.034, 0.05, 0.03, "#c8322b")
        it.lathe(x, 0.1, 0.22, 0, 0.012, "#3a2b20", [[1, 0], [0.8, 0.8], [0, 1]])
        it.ball(x, 0.022, 0.108, 0.022, 0.03, "#7cc3e6")
    for y in (0.22, 0.44):
        it.box(x0, 0.035, 0.105, 0.115, y, 0.028, STEEL_D)
    vy = 0.57  # the ball valve with its red lever, and an elbow that lets the water out
    it.post(x0, 0.068, 0.062, 0.5, 0.035, "#3f474d")
    it.box(x0, 0.068, 0.075, 0.075, vy - 0.035, 0.08, "#e8e9e6")
    it.post(x0, 0.068, 0.062, vy + 0.045, 0.035, "#3f474d")
    it.rod_z(x0, vy + 0.005, 0.117, 0.03, 0.035, BLACK)
    it.plate(x0, 0.138, 0, [(-0.02, vy - 0.015), (0.02, vy - 0.015), (0.04, vy + 0.02), (0.16, vy + 0.05), (0.155, vy + 0.08), (0.02, vy + 0.04), (-0.02, vy + 0.03)], 0.014, "#cf2f28")
    it.limb(x0, 0.068, math.pi / 2, [(0, vy + 0.07), (0.005, vy + 0.12), (0.05, vy + 0.15), (0.1, vy + 0.13), (0.115, vy + 0.07)], 0.045, 0.045, pipe, across=0.045)
    it.lathe(x0, 0.183, 0.06, vy + 0.035, 0.04, "#3f474d", [[1, 0], [0.85, 1], [0, 1]])
    it.post(x0, 0.183, 0.022, 0.045, vy, "#8fd0ee")
    it.lathe(x0, 0.19, 0.24, 0.03, 0.02, "#6fb7dc", [[1, 0], [0.7, 0.8], [0, 1]])
    it.lathe(x0, 0.19, 0.34, 0, 0.034, "#3a2b20", [[1, 0], [0.8, 0.8], [0, 1]])
    it.symbol = [{"shape": "line", "x1": -0.5, "z1": 0, "x2": 0.35, "z2": 0}, {"shape": "circle", "x": 0.33, "z": 0, "r": 0.3}, *({"shape": "circle", "x": round(-0.43 + 0.19 * i, 3), "z": 0, "r": 0.07} for i in range(4))]
    return it


def gateway_post() -> T:
    it = sensor("solar_sensor_gateway_post", "Solar-powered sensor gateway on a post", ["lora", "zigbee", "antenna", "repeater", "smart orchard", "hub"], "online", "Connected")
    field_post(it, 2.15, d=0.06)
    small_solar(it, 0, 2.27, 0.03, 0.62, 0.46)
    it.box(0, 0.0, 0.09, 0.09, 2.1, 0.08, STEEL_D)
    it.box(0, 0.085, 0.3, 0.13, 1.25, 0.4, CASE)  # the case with a hood, a door and cable glands
    it.p("loft", 0, 0.09, 0.34, 0.18, 1.65, 0.035, "#c9cdc8", tz=0.075, tw=0.3, td=0.12)
    it.box(0, 0.154, 0.25, 0.012, 1.29, 0.32, "#f4f5f2")
    it.box(0.105, 0.162, 0.016, 0.014, 1.42, 0.06, BLACK)
    for i, x in enumerate((-0.07, -0.035, 0.0)):
        if i == 0:
            led(it, x, 1.55, 0.163, "online", 0.022)
        else:
            it.rod_z(x, 1.55, 0.163, 0.01, 0.018, "#e0a63a" if i == 1 else "#4a93d6")
    for r in (0.03, 0.055, 0.08):  # radio waves on the door
        arc = [(r * math.cos(math.radians(45 + 18 * k)), 1.36 + r * math.sin(math.radians(45 + 18 * k))) for k in range(6)]
        it.plate(-0.02, 0.163, 0, arc + [(q * (r - 0.012) / r, 1.36 + (y - 1.36) * (r - 0.012) / r) for q, y in arc[::-1]], 0.008, "#3a6f8f")
    it.rod_z(-0.02, 1.36, 0.163, 0.008, 0.022, "#3a6f8f")
    for s in (-1, 1):
        it.box(s * 0.19, 0.06, 0.1, 0.035, 1.56, 0.03, STEEL_D)
        it.post(s * 0.225, 0.06, 0.036, 1.585, 0.06, BLACK)
        it.post(s * 0.225, 0.06, 0.02, 1.64, 0.36, "#f2f2ee" if s > 0 else BLACK)
        it.post(s * 0.09, 0.085, 0.03, 1.21, 0.045, BLACK)
    for y in (1.32, 1.56):
        it.box(0, 0.0, 0.1, 0.085, y, 0.025, STEEL_D)
    it.limb(0.09, 0.085, 0, [(0, 1.22), (0.005, 1.1), (-0.05, 1.02), (-0.09, 0.9), (-0.055, 0.03)], 0.014, 0.014, BLACK)
    it.limb(-0.09, 0.03, math.pi / 2, [(0.055, 1.22), (0.05, 1.12), (-0.05, 1.2), (-0.075, 1.7), (-0.03, 2.12)], 0.012, 0.012, BLACK)
    it.symbol = [{"shape": "rect", "x": 0, "z": 0, "w": 1, "d": 1}, {"shape": "circle", "x": 0, "z": 0, "r": 0.12}, *({"shape": "line", "x1": x, "z1": -0.5, "x2": x, "z2": 0.5} for x in (-0.25, 0, 0.25))]
    return it


def catching_sheets() -> T:
    it = orchard("harvest_catching_sheets", "Harvest catching sheets split around a tree trunk", ["plum", "olive", "shaker", "nut", "windfall", "net", "orchard"], "outdoor")
    b, cloth = "#75634f", ("#3f8f6b", "#4c9f79")
    it.trunk(0.18, 1.75, b)
    for i in range(5):
        a = 0.5 + TAU * i / 5
        it.limb(0, 0, a, [(0, 1.3), (0.35, 1.7), (0.7, 2.1)], 0.1, 0.045, b)
    c = (0, 2.35, 0)
    it.crown(c, (1.05, 0.7, 1.05), 13, 0.8, LEAF, low=-0.5, flat=0.76, core=0.74)
    fruit(it, c, 7, 0.13, 0.125, APPLES, -0.4, 0.4)
    q, n = 1.65, 9
    for s, col in ((-1, cloth[0]), (1, cloth[1])):  # two half circles, each with a notch for the trunk
        out = [(s * (0.025 + q * math.sin(math.pi * k / n)), -q * math.cos(math.pi * k / n)) for k in range(n + 1)]
        notch = [(s * 0.025, 0.2), (s * 0.13, 0.12), (s * 0.15, 0), (s * 0.13, -0.12), (s * 0.025, -0.2)]
        it.flat(out + notch, 0.34, 0.012, col)
        rim = out + [(s * (0.025 + (q - 0.05) * math.sin(math.pi * k / n)), -(q - 0.05) * math.cos(math.pi * k / n)) for k in range(n, -1, -1)]
        it.flat(rim, 0.33, 0.06, STEEL_D)
        it.rod_z(s * 0.05, 0.345, 0.92, 1.42, 0.035, STEEL_D)
        it.rod_z(s * 0.05, 0.345, -0.92, 1.42, 0.035, STEEL_D)
        for k in (1, 4.5, 8):
            x, z = s * (0.0 + (q - 0.03) * math.sin(math.pi * k / n)), -(q - 0.03) * math.cos(math.pi * k / n)
            it.rib((x * 1.02, 0, z * 1.02), (x, 0.35, z), 0.035, 0.035, STEEL_D)
    for z in (-1.3, -0.6, 0.6, 1.3):  # straps over the gap
        it.box(0, z, 0.2, 0.05, 0.355, 0.014, "#e0932f")
    for i in range(12):
        a, r = 0.2 + i * 1.1, 0.75 + 0.62 * ((i * 0.618) % 1)
        it.ball(r * math.cos(a), 0.4, r * math.sin(a), 0.115, 0.11, APPLES[i % 3])
    it.symbol = [{"shape": "circle", "x": 0, "z": 0, "r": 0.49}, {"shape": "line", "x1": 0, "z1": -0.49, "x2": 0, "z2": -0.06}, {"shape": "line", "x1": 0, "z1": 0.06, "x2": 0, "z2": 0.49}, {"shape": "circle", "x": 0, "z": 0, "r": 0.06}, {"shape": "circle", "x": 0, "z": 0, "r": 0.3}]
    return finish(it, {"fabric": (cloth, "fabric")})


def orchard_bins() -> T:
    it = orchard("orchard_bins_stacked", "Stackable vented orchard bins filled with apples", ["apple crate", "bulk bin", "pallet box", "harvest", "fruit box"], "outdoor", ("garden", "shed", "garage"))
    w, d, h, wood, dark = 1.2, 1.0, 0.706, "#b98e58", "#97703f"
    for b in range(2):
        y = b * h
        for x in (-0.5, 0, 0.5):
            it.box(x, 0, 0.1, d - 0.012, y, 0.1, dark)
        it.box(0, 0, w - 0.05, d - 0.05, y + 0.1, 0.03, dark)
        for k in range(3):  # boards with air gaps
            yy = y + 0.115 + 0.205 * k
            for s in (-1, 1):
                it.box(0, s * (d / 2 - 0.0125), w, 0.025, yy, 0.165 if k < 2 else 0.18, wood)
                it.box(s * (w / 2 - 0.013), 0, 0.022, d - 0.054, yy + 0.002, 0.161 if k < 2 else 0.176, wood)
        for sx in (-1, 1):
            for sz in (-1, 1):
                it.box(sx * (w / 2 - 0.06), sz * (d / 2 - 0.05), 0.065, 0.05, y + 0.12, 0.575, dark)
    it.box(0, 0, w - 0.056, d - 0.06, 0.13, 0.58, "#8f2527")  # the apples behind the gaps
    it.box(0, 0, w - 0.056, d - 0.06, h + 0.134, 0.47, "#8f2527")
    top = 2 * h - 0.115
    for i in range(16):
        x, z = -0.42 + 0.28 * (i % 4) + 0.03 * (-1) ** (i // 4), -0.33 + 0.22 * (i // 4)
        it.ball(x, top + 0.02 * ((i * 7) % 3), z, 0.27, 0.23, (*APPLES, "#d9a63a")[(i * 3 + i // 4) % 4], 0.24)
    it.rect_symbol(False)
    it.symbol += [{"shape": "circle", "x": round(-0.36 + 0.24 * (i % 4), 3), "z": round(-0.3 + 0.3 * (i // 4), 3), "r": 0.12} for i in range(12)]
    return finish(it, {"wood": ((wood,), "wood")})


def fruit_press() -> T:
    it = orchard("fruit_press_crank", "Hand-cranked fruit press with a slatted basket", ["cider press", "apple juice", "wine", "grape", "harvest"], "outdoor", ("garden", "shed", "kitchen"))
    iron, wood = "#8f2f2a", "#b98a55"
    for i in range(3):  # splayed legs
        a = math.pi / 2 + 0.52 + TAU * i / 3
        it.rib((0.33 * math.cos(a), 0, 0.33 * math.sin(a)), (0.24 * math.cos(a), 0.4, 0.24 * math.sin(a)), 0.055, 0.055, iron)
        it.box(0.33 * math.cos(a), 0.33 * math.sin(a), 0.09, 0.09, 0, 0.02, iron)
    it.lathe(0, 0, 0.62, 0.38, 0.09, iron, [[0.86, 0], [1, 0.3], [1, 1], [0.93, 1], [0.92, 0.5], [0, 0.5]])  # the tray and its lip
    it.p("loft", 0, 0.33, 0.1, 0.14, 0.385, 0.05, iron, tz=0.32, tw=0.13, td=0.16)
    it.box(0, 0.41, 0.06, 0.1, 0.4, 0.02, "#d79b33")
    n = 16
    it.post(0, 0, 0.4, 0.42, 0.32, "#8c5a2b")  # pulp behind the slats
    for i in range(n):
        a = TAU * i / n + 0.1
        it.box(0.215 * math.cos(a), 0.215 * math.sin(a), 0.02, 0.066, 0.43, 0.44, wood, rot=round(math.degrees(a), 1))
    for y in (0.5, 0.77):
        it.lathe(0, 0, 0.462, y, 0.03, STEEL_D, [[0.93, 0], [1, 0], [1, 1], [0.93, 1], [0.93, 0]])
    for i in range(7):
        a = TAU * i / 7
        it.ball(0.12 * math.cos(a), 0.74, 0.12 * math.sin(a), 0.12, 0.1, APPLES[i % 3])
    for s in (-1, 1):  # the frame
        it.box(s * 0.285, 0, 0.045, 0.06, 0.4, 0.92, iron)
    it.plate(0, 0, 0, [(-0.31, 1.27), (0.31, 1.27), (0.31, 1.33), (0.1, 1.4), (-0.1, 1.4), (-0.31, 1.33)], 0.075, iron)
    it.post(0, 0, 0.05, 0.86, 0.78, STEEL)  # the screw with its thread
    for k in range(5):
        it.lathe(0, 0, 0.066, 0.97 + 0.058 * k, 0.026, STEEL_D, [[0.7, 0], [1, 0.5], [0.7, 1], [0, 1]])
    it.lathe(0, 0, 0.37, 0.82, 0.07, wood, [[1, 0], [1, 0.6], [0.4, 0.65], [0.36, 1], [0, 1]])
    it.post(0, 0, 0.1, 1.6, 0.07, iron)  # the crank and its grip
    it.rod_x(0.13, 1.635, 0, 0.42, 0.035, STEEL_D)
    it.post(0.32, 0, 0.045, 1.625, 0.15, wood)
    it.ball(-0.08, 1.635, 0, 0.075, 0.075, iron)
    it.lathe(0, 0.44, 0.24, 0, 0.24, "#dfe3e6", [[0.75, 0], [1, 1], [0.93, 1], [0.86, 0.75], [0, 0.75]])  # the pail with juice
    it.post(0, 0.44, 0.2, 0.178, 0.008, "#d79b33")
    it.post(0, 0.445, 0.022, 0.18, 0.225, "#d79b33")
    it.symbol = [{"shape": "circle", "x": 0, "z": -0.12, "r": 0.4}, {"shape": "circle", "x": 0, "z": -0.12, "r": 0.28}, {"shape": "circle", "x": 0, "z": 0.35, "r": 0.14}, {"shape": "line", "x1": -0.4, "z1": -0.12, "x2": 0.4, "z2": -0.12}]
    return finish(it, {"metal": ((iron,), "frame"), "wood": ((wood,), "wood")})


ORCHARD = [apple_tree, pear_tree, damson_tree, cherry_tree, apricot_tree, peach_tree, quince_tree, walnut_tree, hazel_stool, medlar_tree,
           drip_ring, staked_tree, trunk_guard, end_post, support_wires, netted_tree, branch_prop, fleece_hood, pest_trap, access_strip,
           sensor_post, leaf_wetness, trunk_sensor, soil_station, flow_meter, flushing_post, gateway_post, catching_sheets, orchard_bins, fruit_press]


def tree_items() -> list[Item]:
    """The garden trees, screens and statement shapes (ideas 151-180)."""
    return [make() for make in (*TREES, *SCREENS, *SHAPES)]


def orchard_items() -> list[Item]:
    """The orchard (ideas 361-390)."""
    return [make() for make in ORCHARD]
