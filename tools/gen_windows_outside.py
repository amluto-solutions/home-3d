"""Shutters, roller shutters, awnings and insect screens for the optional pack amluto.windows: our own designs.

`shutter_items()`: plantation, solid, bay, round-top and sliding shutters for inside; French, Italian, Alpine, Dutch,
Greek and Swedish pairs, folding, sliding, top-hung and storm shutters for outside. `roller_items()`: roller shutters,
grilles and the strap winder. `sun_items()`: external blinds, awnings and insect screens.

Everything is drawn closed, in metres: z = 0 is the wall's face and y is measured from `sill`, the height of the
window's bottom edge above the floor. Live parts: hinged leaves swing 178 degrees until they lie on the wall beside the
window, louvres tilt, panels slide, folding leaves travel round their hinges, and the items whose id ends
`_roll_motor` or `_curtain_motor` roll up or draw aside with their cover.
"""

from __future__ import annotations

from collections.abc import Callable, Iterator
from contextlib import contextmanager
import math

from gen_garden_living import X
from gen_outdoor_living import arc, bar
from gen_windows_inside import forward
from pack_builder import let_recolour

WHITE = "#d9d6ce"
WHITE_SHADE = "#c3bfb5"
IRON = "#25262a"
STEEL = "#b4b9be"
ANTHRACITE = "#3a3f44"
ANTHRACITE_DARK = "#2e3236"
BRASS = "#c39a45"
SLATE_BLUE = "#7f9bab"
GREEN = "#3f6b4c"
OLIVE = "#65754f"
OLIVE_DARK = "#4f5d3c"
LARCH = "#b27f4e"
LARCH_DARK = "#8f6238"
FALU = "#8f3a2c"
LED = "#ffe2a6"
OK_GREEN = "#3fd06a"

W, H, SILL = 1.2, 1.35, 0.95  # the standard window
LIVING = ["living", "bedroom", "dining", "office", "kitchen"]
OUTSIDE = ["terrace", "garden", "balcony"]
SHUTTER = {"id": "cover", "name": {"en": "Shutter"}, "domains": ["cover", "binary_sensor", "input_boolean"]}


class S(X):
    """An item on a wall: z = 0 is the wall, y = 0 lies `sill` metres above the floor (None: it stands on the floor)."""

    def __init__(self, item_id: str, name: str, sill: float | None = SILL, group: str = "deco") -> None:
        super().__init__(item_id, name, group)
        self.sill = sill
        self.where = (0.0, 0.0, 0.0)
        self.also: dict = {}
        self.paths: list[tuple[dict, list[tuple[float, float, float, float]]]] = []

    def p(self, shape, cx, cz, w, d, y, h, color, *, tx=None, tz=None, tw=None, td=None, **kw):  # type: ignore[override]
        ox, oz, deg = self.where
        if ox or oz or deg:
            c, s = math.cos(math.radians(deg)), math.sin(math.radians(deg))
            if tx is not None or tz is not None:
                a, b = cx if tx is None else tx, cz if tz is None else tz
                tx, tz = ox + a * c - b * s, oz + a * s + b * c
            cx, cz = ox + cx * c - cz * s, oz + cx * s + cz * c
            if deg:
                kw["rot"] = kw.get("rot", 0) + deg
        super().p(shape, cx, cz, w, d, y, h, color, tx=tx, tz=tz, tw=tw, td=td, **{**self.also, **kw})

    @contextmanager
    def part(self, bind: dict | None = None, at: tuple[float, float, float] = (0.0, 0.0, 0.0)) -> Iterator[None]:
        """Everything drawn inside moves with `bind`; `at` is (x, z, degrees) of its own origin."""
        old = self.where, self.also
        self.where, self.also = at, {"bind": bind} if bind else {}
        yield
        self.where, self.also = old

    def travel(self, points: list[tuple[float, float, float, float]]) -> dict:
        """A bind along a path given in metres (x, y, z, heading): written as shares of the item once its size is known."""
        bind: dict = {"slot": "cover", "kind": "travel", "path": []}
        self.paths.append((bind, points))
        return bind

    def outline_plan(self) -> None:
        """The plan symbol of a thing that covers a window: its outline on the wall with a line along it."""
        x0 = min(r[2] - r[4] / 2 for r in self._raw)
        x1 = max(r[2] + r[4] / 2 for r in self._raw)
        z1 = max(r[3] + r[5] / 2 for r in self._raw)
        self.plan = [("rect", (x0 + x1) / 2, z1 / 2, x1 - x0, z1, False), ("line", x0, z1 * 0.5, x1, z1 * 0.5)]

    def _refit(self) -> None:
        low = min(r[6] for r in self._raw)
        back = min(r[3] - r[5] / 2 for r in self._raw if not r[0].get("rot"))
        if self.sill is not None:
            if abs(back) > 0.003:
                raise SystemExit(f"{self.id}: its back is {back:.3f} m from the wall")
            self.meta["mount"] = "wall"
            self.meta["wall_y"] = round(self.sill + low, 3)
        before = self._raw[0]
        z0, z1 = 1e9, -1e9
        for r in self._raw:
            a = math.radians(r[0].get("rot", 0))
            ez = abs(r[4] * math.sin(a)) + abs(r[5] * math.cos(a))
            far = r[3] if r[8] is None else r[8]
            z0, z1 = min(z0, r[3] - ez / 2, far - ez / 2), max(z1, r[3] + ez / 2, far + ez / 2)
        super()._refit()
        true = round(z1 - z0, 4)
        if self.D > true + 0.002:  # the builder measured a turned bar by its length: take the box back to the wall
            k = self.D / true
            for q in [r[0] for r in self._raw] + self.symbol:
                q.update({n: round(q[n] * k, 4) for n in ("z", "d", "tz", "td", "z1", "z2") if n in q})
            self.D = true
            for q in self.symbol:  # the plan drawing stays inside the box
                if q.get("d", 0) > 1:
                    q.update(z=0.0, d=1.0)
                q.update({n: max(-0.5, min(0.5, q[n])) for n in ("z1", "z2") if n in q})
        after = self._raw[0]
        dx, dz, dy = after[2] - before[2], after[3] - before[3], after[6] - before[6]
        for bind, points in self.paths:
            bind["path"] = [[round((x + dx) / self.W, 4), round((y + dy) / self.H, 4), round((z + dz) / self.D, 4), round(a, 2)] for x, y, z, a in points]
        self.paths = []


Paint = dict[str, set[str]]


def done(it: S, tags: list[str], paint: Paint | None = None, names: dict[str, str] | None = None, room: list[str] | None = None, out: float = 0, **meta) -> S:
    if out:
        forward(it, out)
        it.paths = [(bind, [(x, y, z + out, a) for x, y, z, a in points]) for bind, points in it.paths]
    it.meta = {"room": room or OUTSIDE, "tags": tags, **meta}
    if paint:
        let_recolour(it, paint, names)
    if names:
        it.meta["role_names"] = names
    if not it.plan:
        it.outline_plan()
    return it


# ------------------------------------------------------------------------------------------------- joinery


def slats(it: S, x: float, w: float, y0: float, y1: float, zb: float, zf: float, pitch: float, color: str, to: Callable[[float, float], tuple[float, float]] | None = None) -> None:
    """Fixed louvres between two stiles: slanting blades front and back, five to a piece (`to` leans the whole field)."""
    n = max(1, round((y1 - y0) / pitch))
    p = (y1 - y0) / n
    deep = (zf - zb) * 0.36  # the underside of each blade slopes back too, so its shadow line shows from above
    for a in range(0, n, 5):
        b = min(a + 5, n)
        front = [q for i in range(a, b) for q in ((zf - deep, y0 + i * p), (zf, y0 + (i + 0.36) * p))] + [(zf - deep, y0 + b * p)]
        back = [q for i in range(a, b) for q in ((zb + deep, y0 + i * p), (zb, y0 + (i + 0.64) * p))] + [(zb + deep, y0 + b * p)]
        pts = front + back[::-1]
        it.poly("x", [to(*q) for q in pts] if to else pts, x, w, color)


def frame(it: S, x: float, w: float, y0: float, y1: float, zb: float, zf: float, color: str, stile: float = 0.07, rails: tuple[float, ...] = (), top: float = 0.08, foot: float = 0.1) -> list[tuple[float, float]]:
    """A leaf's stiles and rails (its middle rails centred at `rails`); returns the open fields between them."""
    zc, d = (zb + zf) / 2, zf - zb
    for s in (-1, 1):
        it.box(x + s * (w - stile) / 2, zc, stile, d, y0, y1 - y0, color)
    marks = [(y0, y0 + foot), *((r - 0.035, r + 0.035) for r in rails), (y1 - top, y1)]
    for a, b in marks:
        it.box(x, zc, w - 2 * stile, d - 0.004, a, b - a, color)
    return [(marks[i][1], marks[i + 1][0]) for i in range(len(marks) - 1)]


def boards(it: S, x: float, w: float, y0: float, y1: float, zb: float, zf: float, color: str, n: int = 4) -> None:
    """Upright boards with a V groove at each joint, front and back."""
    g, deep = 0.006, 0.005
    x0 = x - w / 2
    joints = [x0 + w * i / n for i in range(1, n)]
    front = [q for j in joints for q in ((j - g, zf), (j, zf - deep), (j + g, zf))]
    back = [q for j in joints for q in ((j - g, zb), (j, zb + deep), (j + g, zb))]
    it.poly("y", [(x0, zf), *front, (x0 + w, zf), (x0 + w, zb), *back[::-1], (x0, zb)], y0, y1 - y0, color)


def strap(it: S, edge: float, side: int, y: float, z: float, length: float = 0.32, color: str = IRON) -> None:
    """A tapering strap hinge on a leaf, from its hinge edge inwards (`side` +1: towards +x)."""
    a, b = edge + side * 0.004, edge + side * length
    pts = [(a, y - 0.02), (b - side * 0.05, y - 0.011), (b - side * 0.03, y - 0.02), (b, y), (b - side * 0.03, y + 0.02), (b - side * 0.05, y + 0.011), (a, y + 0.02)]
    it.poly("z", pts, z + 0.003, 0.006, color)


def pintle(it: S, edge: float, side: int, y: float, z: float, color: str = IRON) -> None:
    """The fixed half of a hinge: a plate on the wall beside the leaf and the pin it turns on."""
    it.box(edge - side * 0.024, 0.004, 0.03, 0.008, y - 0.045, 0.09, color)
    it.box(edge - side * 0.013, z / 2, 0.012, z, y - 0.018, 0.012, color)
    it.post(edge - side * 0.009, z, 0.016, y - 0.024, 0.05, color)


LEFT = {"slot": "cover", "kind": "open", "hinge": "left", "amount": 178}
RIGHT = {"slot": "cover", "kind": "open", "hinge": "right", "amount": 178}
ZB, ZF = 0.006, 0.04  # a leaf's back and front
OVER = 0.02  # how far a leaf covers the wall round the window


def pair(it: S, leaf: Callable[[float, float, int], None], w: float = W, y0: float = -OVER, y1: float = H + OVER, hinges: tuple[float, ...] = (0.18, 1.17), strapped: float = 0.32, metal: str = IRON) -> None:
    """Two leaves hung left and right of the opening: `leaf(x, width, side)` draws one closed (`side` +1: the left one)."""
    lw = w / 2 + OVER - 0.003
    for side, bind in ((1, LEFT), (-1, RIGHT)):
        edge = -side * (w / 2 + OVER)
        with it.part(bind):
            leaf(edge + side * lw / 2, lw, side)
            for y in hinges:
                if strapped:
                    strap(it, edge, side, y, ZF, strapped, metal)
        for y in hinges:
            pintle(it, edge, side, y, ZF, metal)


def swinging(it: S, tags: list[str], paint: Paint, names: dict[str, str] | None = None, **meta) -> S:
    return done(it, tags, paint, names or {"body": "main"}, slots=[SHUTTER], **meta)


def rounded_blade(it: S, x: float, w: float, yc: float, zc: float, chord: float, thick: float, deg: float, color: str) -> None:
    """A louvre with a wing-shaped section, its top leaning back by `deg` from upright."""
    s, c = math.sin(math.radians(deg)), math.cos(math.radians(deg))
    form = [(-0.5, -0.45), (-0.35, 0.6), (0.3, 0.5), (0.5, 0), (0.3, -0.5)]  # a blunt nose below: its shadow parts the rows
    it.poly("x", [(zc - a * chord * s + b * thick * c, yc + a * chord * c + b * thick * s) for a, b in form], x, w, color)


PIVOT = 0.052  # the middle of a plantation panel, in front of the wall


def tilting(it: S, fields: list[tuple[float, float]], bays: list[tuple[float, float]], color: str, chord: float = 0.089, zc: float = PIVOT, first: int = 1, thick: float = 0.015) -> int:
    """Rows of louvres in the fields of panels side by side (`bays`: centre and width): each row tilts as one."""
    k = first
    lean = math.cos(math.radians(36))
    for a, b in fields:
        n = max(1, round((b - a) / (chord * lean)))
        p = (b - a) / n
        for i in range(n):
            with it.part({"slot": "cover", "kind": "tilt", "amount": 54, "piece": k}):
                for x, w in bays:
                    rounded_blade(it, x, w, a + p * (i + 0.5), zc, p / lean, thick, 36, color)
            k += 1
    return k


def surround(it: S, w: float, y0: float, y1: float, color: str, t: float = 0.05, d: float = 0.078, top: bool = True) -> None:
    """The frame a plantation shutter hangs in, on the wall round the window."""
    for s in (-1, 1):
        it.box(s * (w / 2 + t / 2), d / 2, t, d, y0 - t, y1 - y0 + (2 if top else 1) * t, color, fix="w")
    it.box(0, d / 2, w, d - 0.002, y0 - t, t, color, fix="h")
    if top:
        it.box(0, d / 2, w, d - 0.002, y1, t, color, fix="h")


def butts(it: S, w: float, ys: tuple[float, ...], z: float = 0.081) -> None:
    for s in (-1, 1):
        for y in ys:
            it.box(s * w / 2, z - 0.003, 0.03, 0.008, y - 0.03, 0.06, STEEL)


SHUT_IN = ["california", "wooden blinds", "louvre", "slats"]


# ------------------------------------------------------------------------------------------------- shutters inside


def plantation_full() -> S:
    it = S("plantation_shutter_full", "Plantation shutter, full height")
    surround(it, W, 0, H, WHITE)
    pw = W / 2
    fields: list[tuple[float, float]] = []
    for s in (-1, 1):
        fields = frame(it, s * pw / 2, pw - 0.004, 0.003, H - 0.003, PIVOT - 0.014, PIVOT + 0.014, WHITE, 0.05, (0.72,), 0.09, 0.1)
        it.cylz(s * 0.026, PIVOT + 0.021, 0.018, 0.018, 0.72, STEEL)
    tilting(it, fields, [(-pw / 2, pw - 0.106), (pw / 2, pw - 0.106)], WHITE)
    butts(it, W, (0.16, 1.2))
    return done(it, SHUT_IN, {"white": {WHITE}}, {"white": "main"}, LIVING, slots=[SHUTTER], family="plantation_shutter", variant={"en": "Full height"}, out=0.028)


def plantation_cafe() -> S:
    it = S("plantation_shutter_cafe", "Plantation shutter, café height")
    h = 0.76
    surround(it, W, 0, h, WHITE, top=False)
    it.box(0, 0.045, W + 0.12, 0.09, h, 0.022, WHITE)  # a slim shelf that ends the frame at half height
    n = 3
    pw = W / n
    fields: list[tuple[float, float]] = []
    for i in range(n):
        x = -W / 2 + pw * (i + 0.5)
        fields = frame(it, x, pw - 0.004, 0.003, h - 0.003, PIVOT - 0.014, PIVOT + 0.014, WHITE, 0.045, (), 0.08, 0.09)
        it.cylz(x + (pw / 2 - 0.024) * (-1 if i == 1 else 1), PIVOT + 0.021, 0.018, 0.018, h - 0.045, STEEL)
    tilting(it, fields, [(-W / 2 + pw * (i + 0.5), pw - 0.096) for i in range(n)], WHITE, 0.076)
    butts(it, W, (0.12, h - 0.12))
    return done(it, [*SHUT_IN, "half window"], {"white": {WHITE}}, {"white": "main"}, LIVING, slots=[SHUTTER], family="plantation_shutter", variant={"en": "Café height"}, out=0.028)


def inside_leaf(it: S, x: float, w: float, y0: float, y1: float, pitch: float = 0.07, stile: float = 0.05, rails: tuple[float, ...] = (), color: str = WHITE, zc: float = PIVOT, ends: float = 0.075) -> None:
    for a, b in frame(it, x, w, y0, y1, zc - 0.014, zc + 0.014, color, stile, rails, ends, ends):
        slats(it, x, w - 2 * stile + 0.004, a, b, zc - 0.026, zc + 0.026, pitch, color)


def plantation_tiers() -> S:
    it = S("plantation_shutter_tiers", "Plantation shutter, tier on tier")
    surround(it, W, 0, H, WHITE)
    mid = 0.66
    pw = W / 2
    for tier, y0, y1 in (("upper", mid + 0.003, H - 0.003), ("lower", 0.003, mid - 0.003)):
        for s, hinge in ((-1, "left"), (1, "right")):
            with it.part({"slot": tier, "kind": "open", "hinge": hinge, "amount": 150}):
                inside_leaf(it, s * pw / 2, pw - 0.005, y0, y1)
                it.cylz(s * 0.026, PIVOT + 0.019, 0.014, 0.018, (y0 + y1) / 2, STEEL)
    butts(it, W, (0.1, mid - 0.1, mid + 0.1, H - 0.1), 0.079)
    domains = SHUTTER["domains"]
    slots = [{"id": "upper", "name": {"en": "Upper shutters"}, "domains": domains}, {"id": "lower", "name": {"en": "Lower shutters"}, "domains": domains}]
    return done(it, [*SHUT_IN, "double hung"], {"white": {WHITE}}, {"white": "main"}, LIVING, slots=slots, family="plantation_shutter", variant={"en": "Tier on tier"}, out=0.014)


def solid_panels() -> S:
    it = S("shutter_solid_panels", "Solid panel shutters, raised and fielded")
    surround(it, W, 0, H, WHITE_SHADE, 0.06, 0.05)
    pw = W / 2
    zb, zf = 0.026, 0.054
    for s, hinge in ((-1, "left"), (1, "right")):
        x = s * pw / 2
        with it.part({"slot": "cover", "kind": "open", "hinge": hinge, "amount": 165}):
            for a, b in frame(it, x, pw - 0.005, 0.003, H - 0.003, zb, zf, WHITE, 0.075, (0.42, 0.95), 0.085, 0.1):
                it.box(x, (zb + zf) / 2, pw - 0.15, 0.012, a, b - a, WHITE_SHADE)
                w, h = pw - 0.185, b - a - 0.03
                it.box(x, 0.0475, w, 0.004, a + 0.015, h, WHITE)
                it.box(x, 0.0475, w - 0.06, 0.009, a + 0.045, h - 0.06, WHITE)
            it.cylz(s * 0.038, zf + 0.012, 0.024, 0.026, 0.68, BRASS)
        for y in (0.2, 1.15):
            it.box(s * W / 2, zf - 0.003, 0.034, 0.008, y - 0.04, 0.08, BRASS)
    return done(it, ["georgian", "victorian", "blackout", "box shutter"], {"white": {WHITE, WHITE_SHADE}}, {"white": "main"}, LIVING, slots=[SHUTTER], out=0.014)


def bay_set() -> S:
    it = S("shutter_bay_window_set", "Bay window shutter set")
    side, turn = 0.66, 50.0
    c, s = math.cos(math.radians(turn)), math.sin(math.radians(turn))
    half = W / 2 + 0.05
    y0, y1 = 0.0, H
    # the three straights of the bay: the middle one on the wall, the wings turned towards the room
    runs = [((0.0, 0.0, 0.0), W + 0.02, 2), ((-half - side / 2 * c, side / 2 * s, -turn), side - 0.04, 1), ((half + side / 2 * c, side / 2 * s, turn), side - 0.04, 1)]
    for (x, z, deg), w, n in runs:
        with it.part(at=(x, z, deg)):
            for y in (y0 - 0.045, y1):
                it.box(0, 0.047, w + 0.04, 0.094, y, 0.045, WHITE)
        lw = w / n
        for i in range(n):
            u = -w / 2 + lw * (i + 0.5)
            hinge = "right" if deg > 0 or (n == 2 and i) else "left"
            with it.part({"slot": "cover", "kind": "open", "hinge": hinge, "amount": 95 if n == 2 else 70}, (x, z, deg)):
                inside_leaf(it, u, lw - 0.006, y0 + 0.003, y1 - 0.003, 0.076, 0.048, zc=0.066)
                it.cylz(u + (lw / 2 - 0.028) * (-1 if hinge == "right" else 1), 0.085, 0.014, 0.018, 0.68, STEEL)
    for k in (-1, 1):  # the posts in the corners and at the ends
        it.box(k * half, 0.043, 0.075, 0.086, y0 - 0.05, y1 - y0 + 0.1, WHITE, rot=k * turn / 2)
        it.box(k * (half + (side - 0.01) * c), (side - 0.01) * s + 0.03, 0.05, 0.1, y0 - 0.05, y1 - y0 + 0.1, WHITE, rot=k * turn)
    it.plan = [("line", -half - side * c, side * s, -half, 0.03), ("line", -half, 0.03, half, 0.03), ("line", half, 0.03, half + side * c, side * s)]
    return done(it, [*SHUT_IN, "victorian"], {"white": {WHITE}}, {"white": "main"}, LIVING, slots=[SHUTTER])


def round_top() -> S:
    it = S("shutter_round_top_window", "Shutter for a round-top window")
    r, spring = 0.5, 0.92
    t, d = 0.05, 0.078
    for s in (-1, 1):
        it.box(s * (r + t / 2), d / 2, t, d, -t, spring + t, WHITE)
    it.box(0, d / 2, 2 * r, d - 0.002, -t, t, WHITE)
    it.box(0, d / 2, 2 * r, d - 0.004, spring - 0.02, 0.05, WHITE)
    it.poly("z", arc(0, spring, r + t, r - 0.002, 0, 180, 11), d / 2, d, WHITE)
    # the sunburst: blades that fan out of a half-round hub, every other one a little higher
    n = 11
    base = spring + 0.03
    it.poly("z", arc(0, base, 0.085, 0.001, 0, 180, 9), PIVOT + 0.004, 0.04, WHITE)
    for i in range(n):
        a0, a1 = math.radians(180 * i / n + 0.4), math.radians(180 * (i + 1) / n - 0.4)
        far = r + 0.005
        pts = [(0.07 * math.cos(a0), base + 0.07 * math.sin(a0)), (far * math.cos(a0), base + (far - 0.03) * math.sin(a0)), (far * math.cos(a1), base + (far - 0.03) * math.sin(a1)), (0.07 * math.cos(a1), base + 0.07 * math.sin(a1))]
        it.poly("z", pts, PIVOT - 0.006 + 0.009 * (i % 2), 0.012, WHITE if i % 2 else WHITE_SHADE)
    pw = r
    fields: list[tuple[float, float]] = []
    for s in (-1, 1):
        fields = frame(it, s * pw / 2, pw - 0.004, 0.003, spring - 0.023, PIVOT - 0.014, PIVOT + 0.014, WHITE, 0.046, (), 0.08, 0.09)
        it.cylz(s * 0.025, PIVOT + 0.021, 0.018, 0.018, 0.45, STEEL)
    tilting(it, fields, [(-pw / 2, pw - 0.098), (pw / 2, pw - 0.098)], WHITE)
    butts(it, 2 * r, (0.12, 0.76))
    return done(it, [*SHUT_IN, "arched", "sunburst"], {"white": {WHITE, WHITE_SHADE}}, {"white": "main"}, LIVING, slots=[SHUTTER], out=0.028)


def fold_pair(it: S, edge: float, side: int, w: float, zb: float, zf: float, leaf: Callable[[float, int], None]) -> None:
    """Two leaves hinged to each other that fold flat, back to back, beside the opening's edge (`side` +1: the left edge).

    Both travel with the joint between them, on its circle round the hinge at the edge, and turn opposite ways.
    """
    dz = zb - 0.0005 - zf
    points = []
    for i in range(13):
        a = math.radians(88 * i / 12)
        out = w * math.cos(a) - dz * math.sin(a)
        points.append((edge + side * out, 0.5, zf + w * math.sin(a) + dz * math.cos(a), 88 * i / 12))
    for k in (0, 1):
        turn = -side if k == 0 else side
        with it.part(it.travel([(x, y, z, turn * a) for x, y, z, a in points])):
            leaf(edge + side * w * (k + 0.5), k)


def patio_shutters() -> S:
    it = S("shutter_doors_patio", "Shutter doors for a patio", 0.0)
    w, h = 2.4, 2.1
    for s in (-1, 1):
        it.box(s * (w / 2 + 0.025), 0.039, 0.05, 0.078, 0, h, WHITE, fix="w")
    it.box(0, 0.076, w + 0.12, 0.152, h, 0.07, WHITE, fix="h")  # the pelmet over the folding track
    lw = w / 4
    for side in (1, -1):
        def leaf(x: float, k: int, side: int = side) -> None:
            inside_leaf(it, x, lw - 0.006, 0.012, h - 0.006, 0.089, 0.055, (0.95,), ends=0.11)
            if k:
                it.cylz(x + side * (lw / 2 - 0.03), PIVOT + 0.024, 0.024, 0.024, 1.03, STEEL)
        fold_pair(it, -side * (w / 2 - 0.002), side, lw - 0.002, PIVOT - 0.014, PIVOT + 0.014, leaf)
    return done(it, [*SHUT_IN, "folding", "french doors"], {"white": {WHITE}}, {"white": "main"}, LIVING, slots=[SHUTTER], out=0.014)


def track_shutters() -> S:
    it = S("shutters_sliding_track", "Sliding track shutters", 0.0)
    w, h, n = 2.1, 2.1, 3
    pw = w / n + 0.02
    gap = 0.056
    depth = 0.02 + gap * n
    it.box(0, depth / 2, w + 0.1, depth, h, 0.09, WHITE, fix="h")
    it.box(0, depth / 2, w + 0.1, depth, 0, 0.012, STEEL, fix="h")
    for i in range(n):
        zc = 0.016 + gap * i + gap / 2
        it.box(0, zc, w + 0.08, 0.008, 0.012, 0.012, WHITE_SHADE)
        x = -w / 2 + w / n * (i + 0.5)
        run = {"slot": "cover", "kind": "slide", "to": "right", "amount": round((n - 1 - i) * w / n / (w + 0.1), 3)}
        with it.part(run if i < n - 1 else None):
            for a, b in frame(it, x, pw, 0.022, h + 0.004, zc - 0.014, zc + 0.014, WHITE, 0.055, (0.98,), 0.09, 0.11):
                slats(it, x, pw - 0.106, a, b, zc - 0.022, zc + 0.022, 0.089, WHITE)
            it.box(x + (pw / 2 - 0.028) * (-1 if i == n - 1 else 1), zc + 0.015, 0.02, 0.005, 1.02, 0.14, STEEL)
    return done(it, [*SHUT_IN, "room divider", "patio door"], {"white": {WHITE}}, {"white": "main"}, LIVING, slots=[SHUTTER], out=0.018)


INSIDE = (plantation_full, plantation_cafe, plantation_tiers, solid_panels, bay_set, round_top, patio_shutters, track_shutters)


# ------------------------------------------------------------------------------------------------- shutters outside


def louvred_leaf(it: S, x: float, w: float, y0: float, y1: float, color: str, rails: tuple[float, ...] = (0.62,), pitch: float = 0.05, stile: float = 0.07) -> None:
    for a, b in frame(it, x, w, y0, y1, ZB, ZF, color, stile, rails):
        slats(it, x, w - 2 * stile + 0.004, a, b, ZB + 0.004, ZF - 0.003, pitch, color)


def bolt(it: S, x: float, y0: float, y1: float, z: float = ZF, color: str = IRON) -> None:
    """An espagnolette: the long rod down the closing edge with its flat handle."""
    it.box(x, z + 0.004, 0.012, 0.008, y0 + 0.04, y1 - y0 - 0.08, color)
    it.box(x + 0.035, z + 0.006, 0.1, 0.01, 0.6, 0.022, color)
    for y in (y0 + 0.12, 0.66, y1 - 0.14):
        it.box(x, z + 0.005, 0.03, 0.01, y, 0.025, color)


SHUT_OUT = ["volets", "exterior", "facade"]


def french_louvred() -> S:
    it = S("shutters_french_louvred", "French louvred shutters")

    def leaf(x: float, w: float, side: int) -> None:
        louvred_leaf(it, x, w, -OVER, H + OVER, SLATE_BLUE)

    pair(it, leaf, strapped=0.1)
    return swinging(it, [*SHUT_OUT, "persiennes", "provence"], {"body": {SLATE_BLUE}})


def french_z() -> S:
    it = S("shutters_french_z_brace", "French Z-brace shutters")

    def leaf(x: float, w: float, side: int) -> None:
        y0, y1 = -OVER, H + OVER
        boards(it, x, w, y0, y1, ZB + 0.01, ZF - 0.01, OLIVE)
        for z in (ZF - 0.006, ZB + 0.006):  # ledges and brace on the face and on the back, seen when open
            for y in (0.13, 1.12):
                it.box(x, z, w - 0.03, 0.012, y, 0.1, OLIVE_DARK)
            a, b = x - side * (w / 2 - 0.06), x + side * (w / 2 - 0.06)
            it.poly("z", [(a - 0.045, 0.23), (a + 0.045, 0.23), (b + 0.045, 1.12), (b - 0.045, 1.12)], z, 0.011, OLIVE_DARK)
        if side < 0:
            bolt(it, x - w / 2 + 0.03, y0, y1)

    pair(it, leaf)
    return swinging(it, [*SHUT_OUT, "battants", "farmhouse", "ledged and braced"], {"body": {OLIVE, OLIVE_DARK}})


def persiane() -> S:
    it = S("shutters_italian_persiane", "Italian persiane with a tilt panel")
    lw = W / 2 + OVER - 0.003
    y0, y1 = -OVER, H + OVER
    for side in (1, -1):
        edge = -side * (W / 2 + OVER)
        x = edge + side * lw / 2
        # the leaf turns about its hinge, behind the propped panel: a path round it, not the `open` of its front edge
        turn = [(edge + side * lw * math.cos(math.radians(a)), 0.5, ZF + lw * math.sin(math.radians(a)), -side * a) for a in range(0, 121, 10)]
        with it.part(it.travel(turn)):
            stile = 0.065
            fields = frame(it, x, lw, y0, y1, ZB, ZF, GREEN, stile, (0.68,))
            a, b = fields[1]
            slats(it, x, lw - 2 * stile + 0.004, a, b, ZB + 0.004, ZF - 0.003, 0.045, GREEN)
            # the lower panel, hung from the middle rail and propped open at its foot
            a, b = fields[0]
            h, deg = b - a - 0.012, 24.0
            s, c = math.sin(math.radians(deg)), math.cos(math.radians(deg))
            top = (ZF - 0.004, b - 0.004)

            def at(down: float, out: float, top: tuple[float, float] = top, s: float = s, c: float = c) -> tuple[float, float]:
                return top[0] + down * s + out * c, top[1] - down * c + out * s

            pw = lw - 2 * stile - 0.008
            for k in (-1, 1):
                it.poly("x", [at(0, -0.012), at(0, 0.012), at(h, 0.012), at(h, -0.012)], x + k * (pw / 2 - 0.02), 0.04, GREEN)
            for d0, d1 in ((0, 0.045), (h - 0.05, h)):
                it.poly("x", [at(d0, -0.011), at(d0, 0.011), at(d1, 0.011), at(d1, -0.011)], x, pw - 0.08, GREEN)
            slats(it, x, pw - 0.076, 0.05, h - 0.045, -0.014, 0.014, 0.045, GREEN, lambda out, up, at=at, h=h: at(h - up, out))
            it.poly("x", bar((ZF - 0.01, a + 0.02), at(h - 0.03, 0), 0.01), x + side * (pw / 2 - 0.005), 0.012, IRON)
            for y in (0.2, 1.18):
                strap(it, edge, side, y, ZF, 0.09)
        for y in (0.2, 1.18):
            pintle(it, edge, side, y, ZF)
    return swinging(it, [*SHUT_OUT, "sportello", "genovese", "tuscany"], {"body": {GREEN}})


def heart_half(xj: float, side: int, y: float, s: float) -> list[tuple[float, float]]:
    """The edge of a board along half a heart, from the bottom up; `side` -1 cuts the board left of the joint."""
    half = [(0, -0.62), (0.3, -0.3), (0.5, 0.0), (0.52, 0.24), (0.4, 0.42), (0.22, 0.45), (0.07, 0.36), (0, 0.22)]
    return [(xj + side * a * s, y + b * s) for a, b in half]


def plank_leaf(it: S, x: float, w: float, y0: float, y1: float, color: str, cut: Callable[[float, int], list[tuple[float, float]]], n: int = 4) -> None:
    """Separate boards, the middle joint cut out on both sides by `cut`."""
    bw = w / n
    zc = (ZB + ZF) / 2
    for i in range(n):
        a, b = x - w / 2 + bw * i + 0.0015, x - w / 2 + bw * (i + 1) - 0.0015
        if i == n // 2 - 1:
            it.poly("z", [(b, y0), *cut(b, -1), (b, y1), (a, y1), (a, y0)], zc, 0.017, color)
        elif i == n // 2:
            it.poly("z", [(a, y0), *cut(a, 1), (a, y1), (b, y1), (b, y0)], zc, 0.017, color)
        else:
            it.box((a + b) / 2, zc, b - a, 0.017, y0, y1 - y0, color)


def alpine() -> S:
    it = S("shutters_alpine_heart", "Alpine shutters with a heart cut-out")

    def leaf(x: float, w: float, side: int) -> None:
        y0, y1 = -OVER, H + OVER
        plank_leaf(it, x, w, y0, y1, LARCH, lambda j, s: heart_half(j, s, 0.98, 0.17))
        for y in (0.1, 0.62, 1.18):
            it.box(x, ZB + 0.006, w - 0.012, 0.012, y, 0.09, LARCH_DARK)
            it.box(x, ZF - 0.006, w - 0.012, 0.012, y, 0.09, LARCH_DARK)

    pair(it, leaf, hinges=(0.145, 1.225), strapped=0.4)
    return swinging(it, [*SHUT_OUT, "chalet", "bavarian", "tyrol"], {"wood": {LARCH}, "accent": {LARCH_DARK}}, {"wood": "wood", "accent": "second"})


def dutch() -> S:
    it = S("shutters_dutch_diamonds", "Dutch shutters with painted diamonds")
    red, white = "#b5352c", "#f1ede2"

    def leaf(x: float, w: float, side: int) -> None:
        y0, y1 = -OVER, H + OVER
        fields = frame(it, x, w, y0, y1, ZB, ZF, GREEN, 0.06, (0.675,), 0.07, 0.08)
        hw = w / 2 - 0.06
        for a, b in fields:
            it.box(x, (ZB + ZF) / 2, 2 * hw, 0.014, a, b - a, white)
            m = (a + b) / 2
            # the hourglass of old Dutch shutters, on both faces: two red triangles that meet in the middle
            for z in (ZF - 0.0085, ZB + 0.0085):
                it.poly("z", [(x - hw, a), (x + hw, a), (x, m)], z, 0.005, red)
                it.poly("z", [(x - hw, b), (x + hw, b), (x, m)], z, 0.005, red)
        if side < 0:
            it.box(x - w / 2 + 0.03, ZF + 0.004, 0.02, 0.008, 0.6, 0.15, IRON)

    pair(it, leaf, strapped=0.24)
    return swinging(it, ["luiken", "exterior", "canal house", "hourglass"], {"body": {GREEN}, "accent": {red}}, {"body": "frame", "accent": "second"})


def greek() -> S:
    it = S("shutters_greek_blue", "Greek blue shutters")
    blue, light = "#1f5a99", "#2f7ac6"

    def leaf(x: float, w: float, side: int) -> None:
        y0, y1 = -OVER, H + OVER
        fields = frame(it, x, w, y0, y1, ZB, ZF, blue, 0.075, (0.5,), 0.08, 0.1)
        a, b = fields[1]
        slats(it, x, w - 0.146, a, b, ZB + 0.004, ZF - 0.003, 0.058, light)
        a, b = fields[0]
        it.box(x, (ZB + ZF) / 2, w - 0.15, 0.014, a, b - a, light)
        for z in (ZF - 0.008, ZB + 0.008):
            it.box(x, z, w - 0.23, 0.008, a + 0.04, b - a - 0.08, blue)
        if side > 0:
            it.cylz(x + w / 2 - 0.035, ZF + 0.004, 0.008, 0.05, 0.72, IRON)
            it.box(x + w / 2 - 0.035, ZF + 0.009, 0.012, 0.004, 0.66, 0.06, IRON)

    pair(it, leaf, strapped=0.08)
    return swinging(it, ["exterior", "cyclades", "island", "mediterranean"], {"body": {blue}, "accent": {light}}, {"body": "frame", "accent": "panels"})


def swedish() -> S:
    it = S("shutters_swedish_plank", "Swedish plank shutters")
    trim = "#f0ece1"

    def leaf(x: float, w: float, side: int) -> None:
        y0, y1 = -OVER, H + OVER
        boards(it, x, w - 0.004, y0 + 0.002, y1 - 0.002, ZB + 0.009, ZF - 0.009, FALU)
        for z, out in ((ZF - 0.005, 1), (ZB + 0.005, -1)):
            for y in (y0, y1 - 0.09):
                it.box(x, z, w, 0.01, y, 0.09, trim)
            for k in (-1, 1):
                it.box(x + k * (w / 2 - 0.035), z, 0.07, 0.0098, y0 + 0.09, y1 - y0 - 0.18, trim)
            # a diamond of white paint in the middle of the boards
            it.poly("z", [(x - 0.075, 0.675), (x, 0.51), (x + 0.075, 0.675), (x, 0.84)], z - out * 0.003, 0.008, trim)

    pair(it, leaf, strapped=0.26)
    return swinging(it, ["falun red", "scandinavian", "exterior", "cottage"], {"body": {FALU}, "white": {trim}}, {"body": "main", "white": "trim"})


def balcony_folding() -> S:
    it = S("shutters_folding_balcony_door", "Folding balcony-door shutters", 0.05)
    w, h = 0.9, 2.1
    zb, zf = 0.026, 0.046
    grey = "#8b9a94"
    for s in (-1, 1):
        it.box(s * (w / 2 + 0.02), 0.026, 0.04, 0.052, -0.03, h + 0.03, grey, fix="w")
    it.box(0, 0.032, w + 0.1, 0.064, h, 0.045, grey, fix="h")
    it.box(0, 0.026, w, 0.05, -0.03, 0.025, grey, fix="h")
    lw = w / 4
    for side in (1, -1):
        def leaf(x: float, k: int, side: int = side) -> None:
            for a, b in frame(it, x, lw - 0.003, 0.004, h - 0.004, zb, zf, grey, 0.028, (0.78,), 0.05, 0.3):
                slats(it, x, lw - 0.053, a, b, zb + 0.001, zf - 0.001, 0.062, grey)
            if k and side > 0:
                it.box(x + lw / 2 - 0.012, zf + 0.004, 0.012, 0.008, 0.2, h - 0.4, IRON)
                it.box(x + lw / 2 - 0.05, zf + 0.009, 0.09, 0.008, 1.02, 0.02, IRON)
        fold_pair(it, -side * (w / 2 - 0.001), side, lw - 0.0005, zb, zf, leaf)
    return swinging(it, ["persiennes", "paris", "haussmann", "concertina"], {"body": {grey}}, room=["balcony", "terrace"])


def sliding_timber() -> S:
    it = S("shutter_sliding_timber_rail", "Sliding timber shutter on a rail")
    w, h = 1.3, 1.5
    y0 = -0.075
    total = 2 * w + 0.1
    x0 = -total / 2
    rail_y = y0 + h + 0.09
    it.box(0, 0.05, total, 0.026, rail_y, 0.05, IRON)
    for k in range(4):
        it.box(x0 + 0.15 + (total - 0.3) * k / 3, 0.0185, 0.05, 0.037, rail_y - 0.005, 0.06, IRON)
    for k in (-1, 1):
        it.box(k * (total / 2 - 0.015), 0.065, 0.03, 0.05, rail_y + 0.05, 0.03, IRON)
    it.box(0, 0.05, total, 0.018, y0 - 0.03, 0.016, IRON)  # the lower guide
    for k in (-1, 0, 1):
        it.box(k * (total / 2 - 0.1), 0.021, 0.04, 0.042, y0 - 0.034, 0.024, IRON)
    x = x0 + 0.05 + w / 2
    with it.part({"slot": "cover", "kind": "slide", "to": "right", "amount": round(w / total, 3)}):
        for k in (-1, 0, 1):
            it.box(x + k * (w / 2 - 0.05), 0.05, 0.06, 0.03, y0, h, LARCH_DARK)
        n = 22
        for i in range(n):
            it.box(x, 0.076, w, 0.022, y0 + (h - 0.045) * i / (n - 1), 0.045, LARCH)
        for k in (-1, 1):
            hx = x + k * (w / 2 - 0.2)
            it.box(hx, 0.092, 0.045, 0.01, y0 + h - 0.045, 0.24, IRON)
            it.cylz(hx, 0.066, 0.056, 0.07, rail_y + 0.084, IRON)
        it.box(x + w / 2 - 0.075, 0.093, 0.025, 0.014, 0.5, 0.24, IRON)
    return done(it, ["barn", "larch", "modern", "slatted"], {"wood": {LARCH, LARCH_DARK}}, {"wood": "wood"}, slots=[SHUTTER])


def aluminium_pair() -> S:
    it = S("shutters_aluminium_louvred", "Aluminium louvred shutters with a motor")

    def leaf(x: float, w: float, side: int) -> None:
        y0, y1 = -OVER, H + OVER
        stile = 0.05
        for a, b in frame(it, x, w, y0, y1, ZB, ZF, ANTHRACITE, stile, (), 0.055, 0.055):
            slats(it, x, w - 2 * stile + 0.004, a, b, ZB + 0.001, ZF - 0.001, 0.09, ANTHRACITE)

    pair(it, leaf, hinges=(0.1, 1.25), strapped=0, metal=STEEL)
    # the drive under the lintel, with its status light
    it.rbox(0, 0.032, W + 0.1, 0.064, H + OVER + 0.004, 0.07, ANTHRACITE_DARK, r=0.25)
    it.box(0, 0.066, 0.2, 0.006, H + OVER + 0.02, 0.038, STEEL)
    it.box(0.42, 0.0655, 0.012, 0.004, H + OVER + 0.034, 0.012, OK_GREEN, bind={"slot": "motor", "kind": "blink"})
    return done(it, ["volets", "metal", "modern", "electric"], {"body": {ANTHRACITE, ANTHRACITE_DARK}}, {"body": "main"}, electric=True, slots=[SHUTTER, {"id": "motor", "kind": "status", "name": {"en": "Motor status"}}])


def small_single() -> S:
    it = S("shutter_single_small", "Single shutter for a small window", 1.3)
    w = h = 0.6
    y0, y1 = -OVER, h + OVER
    lw = w + 2 * OVER
    with it.part(LEFT):
        plank_leaf(it, 0, lw, y0, y1, GREEN, lambda j, s: [(j, 0.24), (j + s * 0.05, 0.32), (j, 0.40)])
        for z in (ZF - 0.006, ZB + 0.006):
            for y in (0.07, 0.45):
                it.box(0, z, lw - 0.012, 0.012, y, 0.08, GREEN)
        for y in (0.11, 0.49):
            strap(it, -lw / 2, 1, y, ZF, 0.38)
        it.cylz(lw / 2 - 0.045, ZF - 0.004, 0.024, 0.045, 0.3, IRON)
    for y in (0.11, 0.49):
        pintle(it, -lw / 2, 1, y, ZF)
    it.box(lw / 2 + 0.022, 0.024, 0.018, 0.048, 0.292, 0.016, IRON)  # the hook that holds it shut
    it.box(lw / 2 - 0.01, 0.052, 0.082, 0.007, 0.294, 0.012, IRON)
    return swinging(it, ["cottage", "barn", "stable", "ledged"], {"body": {GREEN}})


BAHAMA = "#5f8f8b"


def bahama() -> S:
    it = S("shutter_bahama_top_hung", "Bahama shutter, top-hung")
    y1 = H + 0.05
    it.box(0, 0.016, W + 0.14, 0.032, y1 - 0.004, 0.035, STEEL)  # the hinge rail along the top
    with it.part({"slot": "cover", "kind": "open", "hinge": "top", "amount": 42}):
        a, b = frame(it, 0, W + 0.1, -0.03, y1 - 0.006, ZB, ZF, BAHAMA, 0.075)[0]
        it.box(0, (ZB + ZF) / 2, 0.06, ZF - ZB - 0.002, a, b - a, BAHAMA)
        n = 18
        p = (b - a) / n
        for i in range(n):  # blades with daylight between them
            y = b - p * i
            it.poly("x", [(ZB + 0.002, y), (ZB + 0.002, y - 0.014), (ZF - 0.003, y - p - 0.004), (ZF - 0.003, y - p + 0.01)], 0, W - 0.046, BAHAMA)
    for s in (-1, 1):  # the stays, folded up on the wall beside the panel
        x = s * (W / 2 + 0.068)
        it.box(x, 0.012, 0.03, 0.024, -0.03, 0.05, STEEL)
        with it.part({"slot": "cover", "kind": "open", "hinge": "bottom", "amount": 50}):
            it.box(x, 0.02, 0.014, 0.014, -0.01, 0.98, STEEL)
    return done(it, ["bermuda", "hurricane", "caribbean", "louvre"], {"body": {BAHAMA}}, {"body": "main"}, slots=[SHUTTER])


def bahama_open() -> S:
    it = S("shutter_bahama_propped", "Bahama shutter, propped open")
    y1 = H + 0.05
    w = W + 0.1
    s, c = math.sin(math.radians(35)), math.cos(math.radians(35))

    def at(down: float, out: float) -> tuple[float, float]:
        return 0.02 + down * s + out * c, y1 - 0.004 - down * c + out * s

    def slab(x: float, wide: float, d0: float, d1: float, t0: float, t1: float) -> None:
        it.poly("x", [at(d0, t0), at(d0, t1), at(d1, t1), at(d1, t0)], x, wide, BAHAMA)

    it.box(0, 0.016, W + 0.14, 0.032, y1 - 0.004, 0.035, STEEL)
    for k in (-1, 0, 1):
        slab(k * (w / 2 - 0.0375), 0.075, 0, y1, 0, 0.034)
    slab(0, w - 0.15, 0, 0.08, 0.001, 0.033)
    slab(0, w - 0.15, y1 - 0.1, y1, 0.001, 0.033)
    n = 18
    step = (y1 - 0.18) / n
    for i in range(n):  # blades with daylight between them
        d0 = 0.08 + step * i
        it.poly("x", [at(d0, 0.004), at(d0 + 0.014, 0.004), at(d0 + step + 0.006, 0.031), at(d0 + step - 0.008, 0.031)], 0, w - 0.146, BAHAMA)
    for k in (-1, 1):
        x = k * (w / 2 + 0.006)
        it.box(x, 0.01, 0.034, 0.02, 0.0, 0.08, STEEL)
        it.poly("x", bar((0.012, 0.04), at(H * 0.9, 0.01), 0.016), x, 0.014, STEEL)
    return done(it, ["bermuda", "hurricane", "caribbean", "louvre"], {"body": {BAHAMA}}, {"body": "main"})


def storm() -> S:
    it = S("shutter_storm_corrugated", "Storm shutter, corrugated")
    w, y0, y1 = W + 0.16, -0.06, H + 0.06
    galv, dark = "#aeb6bb", "#7c858b"
    it.box(0, 0.022, w + 0.06, 0.044, y1 - 0.02, 0.05, dark)  # the header the panels hang in
    it.box(0, 0.004, w + 0.06, 0.008, y0 - 0.02, 0.09, dark)  # the studded angle at the foot
    n = 4
    pw = w / n
    zb, zf, t = 0.0085, 0.036, 0.0035
    for i in range(n):  # trapezoid sheets, three waves each, the next one lapped over the last
        x = -w / 2 + pw * i
        u = pw / 3
        up = [q for k in range(3) for q in ((x + u * (k + 0.04), zb), (x + u * (k + 0.24), zf), (x + u * (k + 0.66), zf), (x + u * (k + 0.86), zb))]
        if i < n - 1:
            up[-1] = (x + pw + 0.004, zb)
        it.poly("y", [(a, b + t) for a, b in up] + [(a, b) for a, b in reversed(up)], y0, y1 - y0, galv)
    for i in range(n * 2 + 1):  # wing nuts along the foot
        x = -w / 2 + 0.018 + (w - 0.036) * i / (n * 2)
        it.cylz(x, 0.024, 0.048, 0.014, y0 + 0.03, IRON)
        it.box(x, 0.044, 0.044, 0.006, y0 + 0.022, 0.016, IRON)
    it.box(0, 0.042, w - 0.02, 0.006, 0.66, 0.045, dark)  # the stiffening bar across the middle
    return done(it, ["hurricane", "panel", "typhoon", "metal"], {"metal": {galv}, "body": {dark}}, {"metal": "panels", "body": "frame"})


def hardware_set() -> S:
    it = S("shutter_dogs_hinges_set", "Shutter dogs and hinges set", 1.2, "outdoor")
    # two strap hinges on their pins
    for y in (0.3, 0.12):
        it.box(-0.2, 0.004, 0.04, 0.008, y - 0.05, 0.1, IRON)
        for k in (-1, 1):
            it.cylz(-0.2, 0.009, 0.006, 0.012, y + k * 0.036, STEEL)
        it.box(-0.2, 0.014, 0.014, 0.028, y - 0.025, 0.012, IRON)
        it.post(-0.2, 0.026, 0.014, y - 0.03, 0.06, IRON)
        it.post(-0.2, 0.026, 0.024, y - 0.012, 0.034, IRON)
        a = -0.19
        it.poly("z", [(a, y - 0.012), (a + 0.27, y - 0.009), (a + 0.285, y - 0.024), (a + 0.31, y - 0.02), (a + 0.345, y + 0.005), (a + 0.31, y + 0.03), (a + 0.285, y + 0.034), (a + 0.27, y + 0.019), (a, y + 0.022)], 0.026, 0.006, IRON)
        for x in (a + 0.06, a + 0.15, a + 0.24):
            it.cylz(x, 0.03, 0.006, 0.012, y + 0.005, STEEL)
        it.box(a + 0.25, 0.0115, 0.02, 0.023, y - 0.005, 0.02, IRON)
    # two S-shaped shutter dogs that turn on their spikes
    for x in (-0.12, 0.06):
        y = -0.1
        it.cylz(x, 0.018, 0.036, 0.014, y, IRON)
        it.cylz(x, 0.004, 0.008, 0.036, y, IRON)
        it.poly("z", arc(x + 0.032, y + 0.06, 0.04, 0.026, 200, 20, 8), 0.034, 0.008, IRON)
        it.poly("z", arc(x - 0.032, y - 0.06, 0.04, 0.026, 20, -160, 8), 0.034, 0.008, IRON)
        it.poly("z", bar((x - 0.004, y + 0.052), (x + 0.004, y - 0.052), 0.017), 0.0345, 0.0085, IRON)
        for k in (-1, 1):
            t = math.radians(20)
            it.cylz(x + k * (0.032 + 0.033 * math.cos(t)), 0.034, 0.012, 0.024, y + k * (0.06 + 0.033 * math.sin(t)), IRON)
    return done(it, ["holdback", "ironmongery", "stay", "wrought iron"], {"metal": {IRON}}, {"metal": "metal"})


def louvred_open() -> S:
    it = S("shutters_louvred_held_open", "Louvred shutters, held open")
    lw = W / 2 + OVER
    y0, y1 = -OVER, H + OVER
    for s in (-1, 1):
        edge = s * (W / 2 + OVER)
        x = edge + s * (lw / 2 + 0.012)
        louvred_leaf(it, x, lw, y0, y1, SLATE_BLUE)
        for y in (0.18, 1.17):
            strap(it, edge + s * 0.012, s, y, ZF, 0.1)
            it.box(edge - s * 0.004, 0.004, 0.034, 0.008, y - 0.045, 0.09, IRON)
            it.box(edge + s * 0.002, ZF / 2, 0.012, ZF, y - 0.018, 0.012, IRON)
            it.post(edge + s * 0.002, ZF, 0.016, y - 0.024, 0.05, IRON)
        # the shutter dog at the foot that keeps the leaf on the wall
        dx = x + s * 0.12
        it.cylz(dx, 0.026, 0.052, 0.012, y0 - 0.02, IRON)
        it.poly("z", [(dx - 0.01, y0 + 0.03), (dx - 0.012, y0 - 0.06), (dx, y0 - 0.085), (dx + 0.012, y0 - 0.06), (dx + 0.01, y0 + 0.03), (dx, y0 + 0.045)], 0.05, 0.008, IRON)
    it.plan = [("rect", s * (W / 2 + OVER + lw / 2), 0.025, lw, 0.04, True) for s in (-1, 1)]
    return done(it, [*SHUT_OUT, "volets ouverts", "decorative"], {"body": {SLATE_BLUE}}, {"body": "main"})


OUT = (french_louvred, french_z, persiane, alpine, dutch, greek, swedish, balcony_folding, sliding_timber, aluminium_pair, small_single, bahama, storm, hardware_set, louvred_open, bahama_open)


def shutter_items() -> list[S]:
    return [make() for make in (*INSIDE, *OUT)]


# ------------------------------------------------------------------------------------------------- roller shutters

GREY = "#8d959b"
WOOD = "#b9874f"


def curtain(it: S, w: float, y0: float, y1: float, zb: float, zf: float, pitch: float, x: float = 0.0) -> None:
    """A roller shutter's slats: rounded fronts with a groove at each joint, five to a piece, all in `fabric`."""
    n = round((y1 - y0) / pitch)
    p = (y1 - y0) / n
    for a in range(0, n, 5):
        b = min(a + 5, n)
        front = [q for i in range(a, b) for q in ((zb + 0.002, y0 + i * p), (zf, y0 + (i + 0.3) * p), (zf - 0.001, y0 + (i + 0.8) * p))]
        it.poly("x", [*front, (zb + 0.002, y0 + b * p), (zb, y0 + b * p), (zb, y0 + a * p)], x, w, "fabric")


def end_bar(it: S, w: float, y: float, z: float, d: float = 0.02, h: float = 0.05, x: float = 0.0) -> None:
    """The stiff last slat with its rubber lip and two stops: it moves with the slats."""
    it.box(x, z, w, d, y, h, "fabric")
    for k in (-1, 1):
        it.box(x + k * (w / 2 - 0.18), z + d / 2 + 0.004, 0.05, 0.012, y + 0.008, 0.022, "fabric")


def rails(it: S, w: float, y0: float, y1: float, color: str, wide: float = 0.05, d: float = 0.045) -> None:
    """Guide rails at both sides: a channel, open towards the slats."""
    for s in (-1, 1):
        it.box(s * (w / 2 + wide / 2), d / 2, wide, d, y0, y1 - y0, color, fix="w")
        it.box(s * (w / 2 - 0.008), d - 0.004, 0.018, 0.008, y0, y1 - y0, color, fix="w")


def rolling(it: S, tags: list[str], colour: str, paint: Paint, names: dict[str, str], room: list[str] | None = None, **meta) -> S:
    return done(it, tags, paint, names, room, electric=True, colors={"fabric": colour}, **meta)


def box_side(y: float, h: float, d: float, cut: float) -> list[tuple[float, float]]:
    """A shutter box from the side: square at the wall, its lower front corner cut off."""
    return [(0, y), (d - cut, y), (d, y + cut), (d, y + h - 0.012), (d - 0.012, y + h), (0, y + h)]


def shutter_box(it: S, w: float, y: float, h: float, d: float, color: str, dark: str, cut: float = 0.07) -> None:
    it.poly("x", box_side(y, h, d, cut), 0, w - 0.024, color)
    for s in (-1, 1):  # the cast ends, a little proud
        it.poly("x", [(max(a, 0), b) for a, b in box_side(y - 0.004, h + 0.008, d + 0.004, cut)], s * (w / 2 - 0.006), 0.012, dark)
    it.box(0, d + 0.001, w - 0.03, 0.004, y + cut + 0.012, 0.004, dark)


RS = ["volet roulant", "rolladen", "persiana"]


def roller_window() -> S:
    it = S("roller_shutter_box_roll_motor", "Roller shutter with box, window")
    rails(it, W, -0.02, H + 0.02, WHITE)
    shutter_box(it, W + 0.12, H + 0.015, 0.18, 0.18, WHITE, WHITE_SHADE)
    curtain(it, W - 0.004, 0.045, H + 0.01, 0.014, 0.027, 0.045)
    end_bar(it, W - 0.004, -0.015, 0.02, 0.018, 0.059)
    return rolling(it, RS, "#a9afb3", {"white": {WHITE, WHITE_SHADE}}, {"fabric": "main", "white": "frame"}, out=0.028)


def roller_balcony() -> S:
    it = S("roller_shutter_balcony_roll_motor", "Roller shutter, balcony door", 0.0)
    w, h = 0.9, 2.1
    rails(it, w, 0, h + 0.02, "#6d5a49")
    # a half-round box
    y, r = h + 0.015, 0.095
    side = [(0, y), (0.09, y), *[(0.09 + r * math.cos(math.radians(a)), y + r + r * math.sin(math.radians(a))) for a in range(-90, 91, 22)], (0, y + 2 * r)]
    it.poly("x", side, 0, w + 0.1, "#7a6653")
    for s in (-1, 1):
        it.poly("x", [(max(a, 0) * 1.02, y + r + (b - y - r) * 1.03) for a, b in side], s * (w / 2 + 0.055), 0.012, "#6d5a49")
    curtain(it, w - 0.004, 0.06, h + 0.01, 0.014, 0.027, 0.045)
    end_bar(it, w - 0.004, 0.002, 0.02, 0.018, 0.058)
    it.box(0, 0.032, 0.09, 0.01, 0.022, 0.02, "fabric")
    return rolling(it, [*RS, "french window"], "#c9b79a", {"body": {"#6d5a49", "#7a6653"}}, {"fabric": "main", "body": "frame"}, ["balcony", "terrace"], out=0.028)


def roller_patio() -> S:
    it = S("roller_shutter_patio_roll_motor", "Roller shutter, wide patio", 0.0)
    w, h = 2.4, 2.1
    rails(it, w, 0, h + 0.02, ANTHRACITE_DARK, 0.06, 0.055)
    shutter_box(it, w + 0.14, h + 0.015, 0.25, 0.25, ANTHRACITE, ANTHRACITE_DARK, 0.1)
    curtain(it, w - 0.004, 0.068, h + 0.01, 0.016, 0.034, 0.055)
    end_bar(it, w - 0.004, 0.002, 0.025, 0.022, 0.066)
    it.box(w / 2 - 0.1, 0.2525, 0.012, 0.004, h + 0.21, 0.012, OK_GREEN, bind={"slot": "motor", "kind": "blink"})
    return rolling(it, [*RS, "sliding door", "motorised"], "#565c62", {"body": {ANTHRACITE, ANTHRACITE_DARK}}, {"fabric": "main", "body": "frame"}, slots=[{"id": "motor", "kind": "status", "name": {"en": "Motor status"}}], out=0.026)


def roller_brick() -> S:
    it = S("roller_shutter_brick_lintel_roll_motor", "Shutter in a brick lintel box")
    red, mortar = "#9a4f38", "#b9b0a2"
    top, h, d = H + 0.005, 0.225, 0.15
    n = 20
    w = n * 0.075
    # the lintel box: a course of bricks on end over a slot that swallows the slats
    it.box(0, d / 2 - 0.003, w - 0.006, d - 0.006, top + 0.004, h - 0.008, mortar)
    for i in range(n):
        it.box(-w / 2 + 0.075 * (i + 0.5), d / 2, 0.065, d, top, h, red if i % 3 else "#8a4431")
    it.box(0, 0.08, W + 0.02, 0.02, top - 0.012, 0.018, WHITE_SHADE)
    rails(it, W, -0.02, top, WHITE, 0.045)
    curtain(it, W - 0.004, 0.045, H, 0.014, 0.027, 0.045)
    end_bar(it, W - 0.004, -0.015, 0.02, 0.018, 0.059)
    return rolling(it, [*RS, "built-in", "masonry"], "#d9d4c6", {"body": {red, "#8a4431"}, "white": {WHITE, WHITE_SHADE}}, {"fabric": "main", "body": "case", "white": "frame"}, out=0.028)


def roller_spanish() -> S:
    it = S("roller_shutter_spanish_wood_roll_motor", "Spanish wooden roll-up persiana")
    w = W + 0.06
    top = H + 0.04
    it.box(0, 0.03, w + 0.04, 0.06, top, 0.045, "#8a5f35")  # the head board it hangs from
    for s in (-1, 1):
        it.box(s * (w / 2 - 0.12), 0.066, 0.03, 0.012, top - 0.005, 0.05, IRON)
    n, y0 = 34, -0.09
    p = (top - y0) / n
    for a in range(0, n, 4):  # rounded wooden slats, threaded on wires with a gap at each joint
        b = min(a + 4, n)
        front = [q for i in range(a, b) for q in ((0.018, y0 + (i + 0.02) * p), (0.034, y0 + (i + 0.3) * p), (0.034, y0 + (i + 0.62) * p), (0.018, y0 + (i + 0.94) * p))]
        it.poly("x", [*front, (0.01, y0 + (b - 0.06) * p), (0.01, y0 + (a + 0.02) * p)], 0, w - 0.02, "fabric")
    for x in (-w / 2 + 0.1, 0, w / 2 - 0.1):
        it.box(x, 0.022, 0.006, 0.027, y0 + 0.004, top - y0 - 0.006, "fabric")
    # the roll that waits at the foot, and the two cords that pull it up over their pulleys
    for k in range(3):
        a = k * 60
        it.poly("x", [(0.052 + 0.042 * math.cos(math.radians(a + q)), y0 - 0.02 + 0.042 * math.sin(math.radians(a + q))) for q in (0, 40, 140, 180, 220, 320)], 0, w - 0.02 - 0.006 * k, "fabric")
    cord = "#d8cbb0"
    for s in (-1, 1):
        x = s * (w / 2 - 0.12)
        it.cylx(x, 0.08, 0.012, 0.03, top + 0.005, IRON)
    x = w / 2 - 0.12
    it.box(x + 0.012, 0.1, 0.007, 0.007, 0.42, top - 0.42, cord)
    it.box(x - 0.012, 0.1, 0.007, 0.007, 0.36, top - 0.36, cord)
    it.box(0, 0.098, w - 0.24, 0.007, top + 0.012, 0.007, cord)
    it.lathe(x, 0.1, 0.034, 0.034, 0.34, 0.08, "#8a5f35", [[0.5, 0], [1, 0.3], [0.9, 0.7], [0.35, 1]])
    return rolling(it, ["alicantina", "wood slat blind", "cord", "mediterranean"], WOOD, {"wood": {"#8a5f35"}}, {"fabric": "main", "wood": "wood"}, out=0.032)


def roller_slots() -> S:
    it = S("roller_shutter_light_slots_roll_motor", "Shutter with light slots")
    rails(it, W, -0.02, H + 0.02, WHITE)
    shutter_box(it, W + 0.12, H + 0.015, 0.18, 0.18, WHITE, WHITE_SHADE)
    solid = 0.405
    curtain(it, W - 0.004, 0.045, solid, 0.014, 0.027, 0.045)
    end_bar(it, W - 0.004, -0.015, 0.02, 0.018, 0.059)
    # the upper slats stand apart: a row of slots in every joint, parted by the hooks that join them
    n = 14
    p = (H + 0.01 - solid) / n
    for i in range(n):
        y = solid + p * i
        it.poly("x", [(0.016, y + 0.014), (0.027, y + 0.022), (0.026, y + p - 0.006), (0.016, y + p), (0.014, y + p), (0.014, y + 0.014)], 0, W - 0.004, "fabric")
    m = 11
    for i in range(m + 1):
        it.box(-W / 2 + 0.03 + (W - 0.06) * i / m, 0.0175, 0.028, 0.0035, solid - 0.002, H + 0.01 - solid, "fabric")
    return rolling(it, [*RS, "ventilation", "perforated"], "#b7a68c", {"white": {WHITE, WHITE_SHADE}}, {"fabric": "main", "white": "frame"}, out=0.028)


def roller_crank() -> S:
    it = S("roller_shutter_crank_roll_motor", "Shutter with a crank handle")
    rails(it, W, -0.02, H + 0.02, "#8a5f3c")
    shutter_box(it, W + 0.12, H + 0.015, 0.17, 0.17, "#96693f", "#8a5f3c", 0.03)
    curtain(it, W - 0.004, 0.045, H + 0.01, 0.014, 0.027, 0.045)
    end_bar(it, W - 0.004, -0.015, 0.02, 0.018, 0.059)
    # the crank hangs from its joint under the box, beside the rail
    x, z = W / 2 + 0.1, 0.09
    it.rbox(x - 0.02, 0.075, 0.06, 0.15, H + 0.045, 0.06, "#8a5f3c", r=0.3)
    it.post(x, z, 0.024, H - 0.02, 0.07, STEEL)
    it.box(x, z, 0.02, 0.03, H - 0.05, 0.035, IRON)
    it.post(x, z, 0.014, 0.5, H - 0.545, WHITE_SHADE)
    it.beam((x, 0.505, z), (x + 0.12, 0.45, z + 0.04), 0.014, WHITE_SHADE)
    it.post(x + 0.12, z + 0.04, 0.026, 0.31, 0.15, WHITE)
    it.post(x, z, 0.03, 0.86, 0.16, WHITE)
    it.box(x, 0.0415, 0.03, 0.083, 0.93, 0.02, WHITE)  # the clip on the wall
    return rolling(it, [*RS, "winder", "manual"], "#c08a55", {"body": {"#8a5f3c", "#96693f"}, "white": {WHITE, WHITE_SHADE}}, {"fabric": "main", "body": "frame", "white": "handles"}, out=0.028)


def strap_winder() -> S:
    it = S("shutter_strap_winder", "Strap winder on the wall", 0.8, "tech")
    band, edge = "#a9a294", "#7b7468"
    # the case with the coiled strap showing at its side, buttons and a small display
    it.rbox(0, 0.026, 0.06, 0.052, 0, 0.22, "#eceae4", r=0.14)
    it.rbox(0, 0.054, 0.052, 0.008, 0.006, 0.208, "#dfddd6", r=0.3)
    it.box(0, 0.0585, 0.032, 0.003, 0.15, 0.03, "#22282c")
    it.box(0, 0.0605, 0.02, 0.001, 0.158, 0.012, "#a9c9b4")
    for y, up in ((0.108, 1), (0.066, -1)):
        it.rbox(0, 0.0595, 0.03, 0.006, y, 0.032, "#f6f5f1", r=0.3)
        m = y + 0.016
        it.poly("z", [(-0.007, m - 0.004 * up), (0.007, m - 0.004 * up), (0, m + 0.006 * up)], 0.063, 0.002, "#4a4d52")
    it.box(0, 0.0585, 0.006, 0.003, 0.03, 0.006, OK_GREEN, bind={"slot": "status", "kind": "blink"})
    it.box(0, 0.0245, 0.03, 0.02, 0.218, 0.008, "#2a2c30")
    # the strap up to its guide at the lintel
    it.box(0, 0.024, 0.022, 0.0025, 0.215, 1.17, band)
    for s in (-1, 1):
        it.box(s * 0.0085, 0.024, 0.0025, 0.0035, 0.22, 1.16, edge)
    top = 1.36
    it.rbox(0, 0.004, 0.046, 0.008, top, 0.1, "#eceae4", r=0.4)
    for s in (-1, 1):
        it.box(s * 0.016, 0.02, 0.004, 0.036, top + 0.025, 0.045, "#eceae4")
    it.cylx(0, 0.03, 0.03, 0.02, top + 0.032, "#4a4d52")
    it.box(0, 0.016, 0.022, 0.026, top + 0.05, 0.0025, band)
    for y in (top + 0.012, top + 0.086):
        it.cylz(0, 0.0085, 0.003, 0.008, y, STEEL)
    it.plan = [("rect", 0, 0.031, 0.06, 0.062, True)]
    return done(it, ["belt", "gurtwickler", "roller shutter", "motor"], {"white": {"#eceae4", "#dfddd6", "#f6f5f1"}, "fabric": {band}}, {"white": "case", "fabric": "fabric"}, LIVING, electric=True, slots=[{"id": "status", "kind": "status", "name": {"en": "Winder status"}}])


def folding_grille() -> S:
    it = S("security_grille_folding_curtain_motor", "Security grille, folding")
    y0, y1 = 0.0, H
    dark = "#4b5257"
    half = W / 2 + 0.106
    it.box(0, 0.03, 2 * half, 0.06, y1, 0.05, dark, fix="h")
    it.box(0, 0.03, 2 * half, 0.05, y0 - 0.03, 0.022, dark, fix="h")
    for s in (-1, 1):  # wide side posts: the folded grille goes into them
        it.box(s * (W / 2 + 0.054), 0.03, 0.1, 0.0585, y0 - 0.008, y1 - y0 + 0.008, dark, fix="w")
    # uprights in two halves that meet at the lock, with a lattice of flat bars that folds between them: narrow pieces,
    # as each keeps its own width when the grille is drawn aside
    n = 24
    gap = (W - 0.03) / n
    for i in range(n + 1):
        x = -W / 2 + 0.015 + gap * i
        if i == n // 2:
            for s in (-1, 1):
                it.box(x + s * 0.011, 0.03, 0.02, 0.026, y0 - 0.006, y1 - y0 + 0.004, "fabric")
        else:
            it.box(x, 0.03, 0.011, 0.022, y0 - 0.006, y1 - y0 + 0.004, "fabric")
    rows = 9
    t = 0.004
    for i in range(n):  # one zigzag to a gap, each the mirror of the next: together they draw the diamonds
        x, k = -W / 2 + 0.015 + gap * (i + 0.5), 1 if i % 2 else -1
        line = [(x + k * (gap / 2) * (1 if q % 2 else -1), y0 + 0.06 + (y1 - y0 - 0.12) * q / rows) for q in range(rows + 1)]
        it.poly("z", [(a - t, b) for a, b in line] + [(a + t, b) for a, b in reversed(line)], 0.0435, 0.004, "fabric")
    it.box(-0.02, 0.05, 0.034, 0.02, 0.62, 0.12, "fabric")
    it.box(0.02, 0.05, 0.034, 0.02, 0.62, 0.12, "fabric")
    return rolling(it, ["burglar bars", "scissor gate", "lattice", "concertina"], "#c3c8cb", {"body": {dark}}, {"fabric": "grille", "body": "frame"}, out=0.028)


def shop_grille() -> S:
    it = S("shop_front_grille_roll_motor", "Shop-front roller grille", 0.0)
    w, h = 3.0, 2.3
    rails(it, w, 0, h + 0.02, "#7c858b", 0.07, 0.06)
    shutter_box(it, w + 0.16, h + 0.01, 0.3, 0.3, "#9aa2a7", "#7c858b", 0.03)
    n = 21
    p = (h - 0.09) / n
    for i in range(1, n + 1):
        it.box(0, 0.028, w - 0.004, 0.012, 0.09 + p * i - 0.012, 0.012, "fabric")
    m = 20
    for i in range(m):
        it.box(-w / 2 + w * (i + 0.5) / m, 0.028, 0.018, 0.018, 0.05, h - 0.04, "fabric")
    it.box(0, 0.028, w - 0.004, 0.03, 0.004, 0.088, "fabric")
    it.box(0, 0.048, 0.12, 0.012, 0.03, 0.035, "fabric")
    it.box(w / 2 + 0.035, 0.0625, 0.03, 0.006, 1.2, 0.05, IRON)
    it.cylz(w / 2 + 0.035, 0.067, 0.004, 0.014, 1.225, BRASS)
    return rolling(it, ["store", "security", "kiosk", "roll-down gate"], "#b9c0c4", {"body": {"#9aa2a7", "#7c858b"}}, {"fabric": "grille", "body": "frame"}, out=0.022)


ROLLERS = (roller_window, roller_balcony, roller_patio, roller_brick, roller_spanish, roller_slots, roller_crank, strap_winder, folding_grille, shop_grille)


def roller_items() -> list[S]:
    return [make() for make in ROLLERS]


# ------------------------------------------------------------------------------------------------- sun and insects

STRIPE = "#c4573a"
PALE = "#f0e8d6"
SCREEN = "#565d63"
MESH = "#4a5257"


def cassette(it: S, w: float, y: float, h: float, d: float, color: str, dark: str, x: float = 0.0) -> None:
    """A slim square head box with its end caps."""
    it.box(x, d / 2, w - 0.016, d, y, h, color, fix="h")
    for s in (-1, 1):
        it.box(x + s * (w / 2 - 0.004), d / 2 + 0.001, 0.008, d + 0.002, y - 0.002, h + 0.004, dark)


def venetian() -> S:
    it = S("external_venetian_blind_roll_motor", "External venetian blind, 80 mm slats")
    d = 0.11
    cassette(it, W + 0.16, H + 0.02, 0.2, d + 0.02, ANTHRACITE, ANTHRACITE_DARK)
    for s in (-1, 1):
        it.box(s * (W / 2 + 0.03), 0.055, 0.022, 0.03, -0.04, H + 0.07, ANTHRACITE, fix="w")
        for y in (0.1, 0.7, 1.25):
            it.box(s * (W / 2 + 0.03), 0.021, 0.016, 0.042, y, 0.03, STEEL)
    n, lean = 20, math.radians(38)
    pitch = (H + 0.003) / (n - 1)
    c, s2 = math.cos(lean), math.sin(lean)
    for i in range(n):  # rolled edges and a slight bow: the section of a flanged slat
        y = 0.022 + pitch * i  # the lowest one meets the bottom rail
        form = [(-0.04, 0.004), (-0.036, 0.009), (-0.012, 0.0065), (0.012, 0.0065), (0.036, 0.009), (0.04, 0.004), (0.012, 0.0025), (-0.012, 0.0025)]
        it.poly("x", [(0.055 - a * s2 + b * c, y + a * c + b * s2) for a, b in form], 0, W + 0.034, "fabric")
    it.rbox(0, 0.055, W + 0.02, 0.08, -0.03, 0.022, "fabric", r=0.3)
    for x in (-0.38, 0.38):  # the lifting tapes
        it.box(x, 0.098, 0.01, 0.0015, -0.02, H + 0.04, "fabric")
        it.box(x, 0.012, 0.01, 0.0015, -0.02, H + 0.04, "fabric")
    for k in (-1, 1):
        it.cylx(k * (W / 2 + 0.014), 0.055, 0.02, 0.01, -0.019, "fabric")
    return rolling(it, ["raffstore", "brise soleil", "sunshade", "louvre"], "#aeb4b8", {"body": {ANTHRACITE, ANTHRACITE_DARK}}, {"fabric": "main", "body": "frame"}, out=0.012)


def zip_screen() -> S:
    it = S("external_zip_screen_roll_motor", "External screen with zip guides", 0.0)
    w, h = 1.8, 2.1
    cassette(it, w + 0.12, h + 0.01, 0.12, 0.12, "#e4e2dc", "#c9c6be")
    for s in (-1, 1):
        it.box(s * (w / 2 + 0.03), 0.024, 0.06, 0.048, 0, h + 0.012, "#e4e2dc", fix="w")
        it.box(s * (w / 2 + 0.003), 0.05, 0.008, 0.004, 0.02, h - 0.02, "#2c3033", fix="w")  # the slot the zip runs in
        it.box(s * (w / 2 - 0.006), 0.0275, 0.012, 0.007, 0.05, h - 0.045, "fabric")
    it.box(0, 0.027, w - 0.018, 0.004, 0.05, h - 0.045, "fabric")
    it.box(0, 0.029, w - 0.018, 0.0045, 1.05, 0.012, "fabric")  # the weld where two widths meet
    it.rbox(0, 0.027, w - 0.004, 0.028, 0.006, 0.05, "fabric", r=0.25)
    it.box(w / 2 - 0.1, 0.1215, 0.012, 0.004, h + 0.06, 0.012, OK_GREEN, bind={"slot": "motor", "kind": "blink"})
    return rolling(it, ["windproof", "sunscreen", "shade", "textile"], SCREEN, {"white": {"#e4e2dc", "#c9c6be"}}, {"white": "frame", "fabric": "fabric"}, slots=[{"id": "motor", "kind": "status", "name": {"en": "Motor status"}}], out=0.016)


def cloth(it: S, w: float, a: tuple[float, float], b: tuple[float, float], n: int, colours: tuple[str, ...], t: float = 0.006) -> None:
    """An awning's taut cloth from the roller `a` to the front bar `b` (z, y), in `n` strips across."""
    sw = w / n
    for i in range(n):
        x = -w / 2 + sw * (i + 0.5)
        it.poly("x", [a, (a[0], a[1] + t), (b[0], b[1] + t), b], x, sw, colours[i % len(colours)])


def valance(it: S, w: float, y: float, z: float, n: int, colours: tuple[str, ...], h: float = 0.18, round_: bool = True) -> None:
    """The cloth that hangs from the front bar, each strip with a rounded foot."""
    sw = w / n
    for i in range(n):
        x = -w / 2 + sw * (i + 0.5)
        r = sw / 2
        if round_:
            pts = [(x - r, y), (x - r, y - h + r * 0.7), *[(x - r * math.cos(math.radians(q)), y - h + r * 0.7 - r * 0.7 * math.sin(math.radians(q))) for q in (30, 60, 90, 120, 150)], (x + r, y - h + r * 0.7), (x + r, y)]
            it.poly("z", pts, z, 0.005, colours[i % len(colours)])
        else:
            it.box(x, z, sw, 0.005, y - h, h, colours[i % len(colours)])


def folding_arm(it: S, x: float, inward: float, top: tuple[float, float], bar_: tuple[float, float], color: str) -> None:
    """A folding arm: shoulder on the wall bar, elbow, and the end under the front bar ((z, y) both)."""
    (z0, y0), (z1, y1) = top, bar_
    zm, ym = z0 + (z1 - z0) * 0.5, y0 + (y1 - y0) * 0.5 - 0.02
    elbow = (x + inward, ym, zm)
    it.rbox(x, z0 - 0.01, 0.08, 0.1, y0 - 0.05, 0.09, color, r=0.25)
    it.beam((x, y0, z0), elbow, 0.045, color, 0.05)
    it.beam(elbow, (x, y1, z1), 0.036, color, 0.042)
    it.post(elbow[0], elbow[2], 0.07, ym - 0.035, 0.07, STEEL)
    it.box(x, z1, 0.06, 0.05, y1 - 0.03, 0.06, STEEL)


AWNING = ["sun shade", "patio cover", "canopy", "store"]


def awning(it: S, tags: list[str], paint: Paint, names: dict[str, str], **meta) -> S:
    x0 = min(r[2] - r[4] / 2 for r in it._raw)
    x1 = max(r[2] + r[4] / 2 for r in it._raw)
    z1 = max(r[3] + r[5] / 2 for r in it._raw)
    it.plan = [("rect", (x0 + x1) / 2, z1 / 2, x1 - x0, z1, False), *(("line", x0 + (x1 - x0) * k / 6, 0.0, x0 + (x1 - x0) * k / 6, z1) for k in range(1, 6))]
    return done(it, tags, paint, names, electric=True, **meta)


STRIPES = {"fabric": {STRIPE}, "cushion": {PALE}, "body": {WHITE, WHITE_SHADE}}
STRIPE_NAMES = {"fabric": "fabric", "cushion": "second", "body": "frame"}


def awning_3() -> S:
    it = S("awning_folding_arm_300", "Folding-arm awning, 3 m", 2.4)
    w, out = 3.0, 1.9
    it.box(0, 0.07, w + 0.02, 0.04, -0.09, 0.04, WHITE_SHADE)  # the square bar the arms sit on
    for x in (-1.2, 0, 1.2):
        it.box(x, 0.03, 0.12, 0.06, -0.13, 0.2, WHITE)
    it.cylx(0, 0.1, w, 0.085, 0.0, PALE)
    it.poly("x", [(0, 0.06), (0, 0.075), (0.12, 0.075), (0.19, 0.035), (0.19, 0.02), (0.115, 0.062)], 0, w + 0.06, WHITE)  # a little roof over the roll
    for s in (-1, 1):
        it.box(s * (w / 2 + 0.02), 0.09, 0.016, 0.14, -0.09, 0.15, WHITE_SHADE)
    cloth(it, w - 0.06, (0.13, 0.03), (out, -0.462), 12, (STRIPE, PALE))
    it.rbox(0, out + 0.01, w, 0.055, -0.53, 0.075, WHITE, r=0.3)
    valance(it, w - 0.06, -0.52, out + 0.034, 12, (STRIPE, PALE), 0.2)
    for s in (-1, 1):
        folding_arm(it, s * 1.18, -s * 0.42, (0.15, -0.075), (out, -0.555), WHITE)
    x = w / 2 - 0.16
    it.cylz(x, 0.165, 0.09, 0.02, -0.055, STEEL)  # the eye for the crank
    it.lathe(x, 0.215, 0.04, 0.04, -0.09, 0.05, STEEL, [[0.4, 0], [1, 0.2], [1, 0.8], [0.4, 1]])
    return awning(it, AWNING, STRIPES, STRIPE_NAMES, family="awning_folding_arm", variant={"en": "3 m"})


def awning_5() -> S:
    it = S("awning_folding_arm_500", "Folding-arm awning, 5 m", 2.6)
    w, out = 5.0, 2.8
    sand, brown, line = "#cfc0a0", "#8b7355", "#e6dcc4"
    it.box(0, 0.07, w + 0.02, 0.045, -0.1, 0.045, ANTHRACITE)
    for x in (-2.1, -0.7, 0.7, 2.1):
        it.box(x, 0.03, 0.14, 0.06, -0.15, 0.23, ANTHRACITE_DARK)
    it.cylx(0, 0.105, w, 0.1, 0.0, sand)
    it.poly("x", [(0, 0.068), (0, 0.084), (0.13, 0.084), (0.21, 0.04), (0.21, 0.024), (0.125, 0.07)], 0, w + 0.06, ANTHRACITE)
    for s in (-1, 1):
        it.box(s * (w / 2 + 0.022), 0.1, 0.018, 0.16, -0.1, 0.17, ANTHRACITE_DARK)
    # plain cloth with a band at each side
    band = 0.4
    a, b = (0.14, 0.034), (out, -0.672)
    for x, sw, c in ((0, w - 0.06 - 2 * band, sand), *((s * (w / 2 - 0.03 - band / 2 + d), t, c) for s in (-1, 1) for d, t, c in ((s * 0.14, 0.12, brown), (s * 0.05, 0.06, line), (-s * 0.09, 0.22, brown)))):
        it.poly("x", [a, (a[0], a[1] + 0.006), (b[0], b[1] + 0.006), b], x, sw, c)
    it.rbox(0, out + 0.01, w, 0.065, -0.745, 0.085, ANTHRACITE, r=0.3)
    valance(it, w - 0.06, -0.735, out + 0.039, 16, (sand,), 0.22, False)
    it.box(0, out + 0.039, w - 0.06, 0.007, -0.93, 0.03, brown)
    for x, inward in ((-2.05, 0.6), (0.1, 0.6), (2.05, -0.6)):
        folding_arm(it, x, inward, (0.16, -0.08), (out, -0.765), ANTHRACITE)
    # the sensor on the front bar that calls the awning in when the wind shakes it
    it.rbox(w / 2 - 0.3, out + 0.012, 0.13, 0.04, -0.662, 0.035, WHITE, r=0.3)
    it.box(w / 2 - 0.3, out + 0.034, 0.012, 0.003, -0.65, 0.008, OK_GREEN, bind={"slot": "wind", "kind": "blink"})
    return awning(it, AWNING, {"fabric": {sand}, "accent": {brown}, "body": {ANTHRACITE, ANTHRACITE_DARK}}, {"fabric": "fabric", "accent": "second", "body": "frame"},
                              family="awning_folding_arm", variant={"en": "5 m"}, slots=[{"id": "wind", "kind": "status", "name": {"en": "Wind sensor"}}])


def awning_cassette() -> S:
    it = S("awning_cassette_led", "Cassette awning with LED", 2.4)
    w, out = 3.6, 2.2
    grey = "#8f9aa0"
    light = {"slot": "light", "kind": "glow"}
    # the closed cassette: a smooth round-nosed case
    side = [(0, -0.11), (0.14, -0.13), (0.21, -0.1), (0.245, -0.03), (0.24, 0.05), (0.19, 0.105), (0.1, 0.125), (0, 0.12)]
    it.poly("x", side, 0, w, ANTHRACITE)
    for s in (-1, 1):
        it.poly("x", [(max(0, a * 1.02), b * 1.04) for a, b in side], s * (w / 2 + 0.008), 0.018, ANTHRACITE_DARK)
    cloth(it, w - 0.1, (0.22, -0.04), (out, -0.532), 6, (grey,))
    for k in range(1, 6):  # the seams
        x = -(w - 0.1) / 2 + (w - 0.1) * k / 6
        it.poly("x", [(0.22, -0.036), (0.22, -0.032), (out, -0.524), (out, -0.528)], x, 0.02, "#7b868c")
    front = [(out - 0.02, -0.61), (out + 0.05, -0.62), (out + 0.085, -0.58), (out + 0.075, -0.52), (out + 0.03, -0.495), (out - 0.02, -0.51)]
    it.poly("x", front, 0, w, ANTHRACITE)
    for s in (-1, 1):
        it.poly("x", [(a if a < out else a + 0.003, b * 1.004) for a, b in front], s * (w / 2 + 0.006), 0.014, ANTHRACITE_DARK)
        x, inward = s * (w / 2 - 0.3), -s * 0.5
        z0, y0, z1, y1 = 0.2, -0.13, out, -0.625
        zm, ym = (z0 + z1) / 2, (y0 + y1) / 2 - 0.02
        folding_arm(it, x, inward, (z0, y0), (z1, y1), ANTHRACITE)
        # light strips let into the underside of both arm halves
        for p, q, h in (((x, y0, z0), (x + inward, ym, zm), 0.0245), ((x + inward, ym, zm), (x, y1, z1), 0.02)):
            f = [tuple(p[i] + (q[i] - p[i]) * k for i in range(3)) for k in (0.08, 0.92)]
            it.beam((f[0][0], f[0][1] - h, f[0][2]), (f[1][0], f[1][1] - h, f[1][2]), 0.008, LED, 0.018, bind=light)
    it.box(0, 0.12, w - 0.2, 0.024, -0.135, 0.012, LED, bind=light)
    return awning(it, [*AWNING, "terrace light"], {"fabric": {grey}, "body": {ANTHRACITE, ANTHRACITE_DARK}}, {"fabric": "fabric", "body": "case"}, slots=[{"id": "light", "kind": "glow", "name": {"en": "LED strips"}}])


BLUE = "#3f6c93"


def awning_drop_arm() -> S:
    it = S("awning_drop_arm_window", "Drop-arm window awning")
    w = W + 0.2
    top = H + 0.12
    it.box(0, 0.055, w, 0.11, top - 0.06, 0.12, WHITE)
    for s in (-1, 1):
        it.box(s * (w / 2 + 0.005), 0.056, 0.014, 0.116, top - 0.064, 0.128, WHITE_SHADE)
    py, reach, fall = 0.62, 0.68, 0.16  # the arms' pivot, how far they reach out and drop
    front = (reach + 0.02, py - fall)
    cloth(it, w - 0.06, (0.1, top - 0.03), (front[0] + 0.004, front[1] + 0.02), 10, (BLUE, PALE))
    it.rbox(0, front[0], w - 0.02, 0.04, front[1] - 0.02, 0.045, WHITE, r=0.3)
    valance(it, w - 0.06, front[1] - 0.012, front[0] + 0.018, 10, (BLUE, PALE), 0.17)
    for s in (-1, 1):
        x = s * (w / 2 - 0.018)
        it.box(x, 0.012, 0.045, 0.024, py - 0.08, 0.16, WHITE_SHADE)
        it.cylx(x, 0.035, 0.034, 0.05, py, STEEL)
        it.beam((x, py, 0.035), (x, front[1], front[0]), 0.026, WHITE, 0.018)
    it.box(w / 2 - 0.14, 0.111, 0.012, 0.004, top - 0.02, 0.012, OK_GREEN, bind={"slot": "motor", "kind": "blink"})
    return awning(it, ["sun shade", "store", "markise", "shop window"], {"fabric": {BLUE}, "cushion": {PALE}, "body": {WHITE, WHITE_SHADE}}, STRIPE_NAMES, slots=[{"id": "motor", "kind": "status", "name": {"en": "Motor status"}}])


def awning_dutch() -> S:
    it = S("awning_dutch_canopy", "Dutch canopy awning", 1.65)
    w, r = 1.5, 0.75
    green = "#2f6b55"
    n = 6
    sw = w / n
    # the hood: a quarter round from the wall over to the front, ribbed and closed at both ends
    for i in range(n):
        it.poly("x", arc(0.012, 0, r, r - 0.008, 0, 90, 10), -w / 2 + sw * (i + 0.5), sw, green if i % 2 == 0 else PALE)
    for s in (-1, 1):
        x = s * (w / 2 + 0.003)
        it.poly("x", [(0.012, 0), *[(0.012 + (r - 0.003) * math.cos(math.radians(a)), (r - 0.003) * math.sin(math.radians(a))) for a in range(0, 91, 9)]], x, 0.006, green)
        for a in (0, 30, 60):  # the ribs that fan out of the hinge
            c, q = math.cos(math.radians(a)), math.sin(math.radians(a))
            it.poly("x", bar((0.03, 0.008), (0.012 + (r - 0.012) * c, 0.008 + (r - 0.012) * q), 0.016), x + s * 0.008, 0.012, PALE)
        it.cylx(x + s * 0.012, 0.035, 0.028, 0.06, 0.008, STEEL)
        it.box(x - s * 0.02, 0.01, 0.03, 0.02, -0.06, r + 0.06, WHITE_SHADE)
        valance_side = [(0.012, 0.0), (0.012, -0.13), (0.2, -0.17), (0.385, -0.13), (0.57, -0.17), (r + 0.01, -0.13), (r + 0.01, 0.0)]
        it.poly("x", valance_side, x, 0.005, PALE)
    it.box(0, 0.01, w, 0.02, r - 0.03, 0.03, WHITE_SHADE)
    it.box(0, r + 0.004, w, 0.018, -0.012, 0.022, WHITE_SHADE)
    valance(it, w, 0.0, r + 0.012, 6, (green, PALE), 0.17)
    return done(it, ["basket awning", "corbeille", "café", "shop front"], {"fabric": {green}, "cushion": {PALE}}, {"fabric": "fabric", "cushion": "second"})


def awning_clamp() -> S:
    it = S("awning_balcony_clamp", "Balcony clamp awning", None)
    w, h, out = 2.2, 2.45, 1.35
    yellow = "#d9a441"
    z = 0.05
    for s in (-1, 1):
        x = s * (w / 2 + 0.03)
        it.post(x, z, 0.1, 0, 0.018, IRON)
        it.post(x, z, 0.042, 0.018, 1.3, WHITE)
        it.post(x, z, 0.034, 1.3, h - 1.33, STEEL)  # the inner tube, screwed up against the ceiling
        it.post(x, z, 0.06, 1.27, 0.07, IRON)
        it.post(x, z, 0.1, h - 0.03, 0.02, IRON)
        it.box(x - s * 0.008, z + 0.02, 0.05, 0.08, 2.08, 0.12, WHITE_SHADE)
        # the side arm down to the front bar
        it.box(x, z + 0.025, 0.055, 0.07, 1.6, 0.07, IRON)
        it.beam((x, 1.635, z + 0.04), (x, 1.66, out), 0.026, WHITE, 0.022)
    it.cylx(0, z + 0.03, w, 0.075, 2.14, PALE)
    cloth(it, w - 0.08, (z + 0.055, 2.165), (out, 1.67), 10, (yellow, PALE))
    it.cylx(0, out, w + 0.082, 0.036, 1.66, WHITE)
    valance(it, w - 0.08, 1.655, out + 0.018, 10, (yellow, PALE), 0.18)
    x = w / 2 - 0.12  # the crank rod
    it.box(x, z + 0.075, 0.025, 0.05, 2.09, 0.025, IRON)
    it.post(x, z + 0.09, 0.014, 1.05, 1.05, STEEL)
    it.box(x + 0.05, z + 0.09, 0.114, 0.012, 1.04, 0.014, STEEL)
    it.post(x + 0.1, z + 0.09, 0.024, 0.93, 0.12, IRON)
    it.plan = [("rect", 0, out / 2, w, out, False), *(("line", -w / 2 + w * k / 5, 0.05, -w / 2 + w * k / 5, out) for k in range(1, 5))]
    return done(it, ["tension pole", "renter", "no drilling", "markise"], {"fabric": {yellow}, "cushion": {PALE}}, {"fabric": "fabric", "cushion": "second"}, ["balcony", "terrace"])


def awning_conservatory() -> S:
    it = S("roof_window_conservatory_awning_blind", "Conservatory roof awning", 2.1)
    w, out, rise = 3.0, 2.6, 0.62
    beige = "#d9ccb0"
    slope = rise / out

    def y(z: float, lift: float = 0.0) -> float:
        return rise * (1 - z / out) + lift

    # the glass roof it lies over: wall plate, bars and panes that reach out past the cloth
    it.box(0, 0.03, w + 0.5, 0.06, rise - 0.06, 0.09, WHITE)
    it.box(0, out + 0.12, w + 0.5, 0.07, y(out + 0.12) - 0.09, 0.09, WHITE)
    for k in range(6):
        x = -(w + 0.44) / 2 + (w + 0.44) * k / 5
        it.poly("x", [(0.03, y(0.03, -0.045)), (0.03, y(0.03, 0.012)), (out + 0.12, y(out + 0.12, 0.012)), (out + 0.12, y(out + 0.12, -0.045))], x, 0.05, WHITE)
    for k in range(5):
        x = -(w + 0.44) / 2 + (w + 0.44) * (k + 0.5) / 5
        it.poly("x", [(0.05, y(0.05, -0.01)), (0.05, y(0.05, 0)), (out + 0.1, y(out + 0.1, 0)), (out + 0.1, y(out + 0.1, -0.01))], x, (w + 0.44) / 5 - 0.052, "glass")
    # the awning: box at the wall, two rails on feet, the cloth between them down to its front bar
    lift = 0.13
    it.rbox(0, 0.1, w + 0.1, 0.17, y(0.1, lift - 0.06), 0.16, ANTHRACITE, r=0.3)
    for s in (-1, 1):
        x = s * (w / 2 + 0.01)
        it.poly("x", [(0.12, y(0.12, lift - 0.03)), (0.12, y(0.12, lift + 0.025)), (out, y(out, lift + 0.025)), (out, y(out, lift - 0.03))], x, 0.055, ANTHRACITE)
        for z in (0.5, 1.45, 2.4):
            it.box(x, z, 0.05, 0.05, y(z, 0.0) - 0.01, lift - 0.01, STEEL)
    it.rbox(0, out - 0.03, w + 0.06, 0.08, y(out - 0.03, lift - 0.035), 0.075, ANTHRACITE, r=0.35)
    n = 4
    pw = (w - 0.04) / n
    z0, z1, t = out - 0.05, 0.16, 0.018
    for k in range(n):
        x = -(w - 0.04) / 2 + pw * (k + 0.5)
        it.loft(x, z0, pw - 0.008, t, y(z0, lift + 0.012), y(z1) - y(z0), "fabric", tz=z1)
    assert slope < 0.3
    it.plan = [("rect", 0, out / 2 + 0.05, w + 0.5, out + 0.1, False), ("rect", 0, out / 2, w, out - 0.05, False), *(("line", -w / 2 + w * k / 4, 0.1, -w / 2 + w * k / 4, out) for k in range(1, 4))]
    return rolling(it, ["glasshouse", "orangery", "veranda", "sun shade"], beige, {"body": {ANTHRACITE}, "white": {WHITE}}, {"fabric": "fabric", "body": "case", "white": "frame"}, ["conservatory", "terrace", "garden"])


def pergola_screen() -> S:
    it = S("pergola_screen_vertical_roll_motor", "Vertical pergola screen", None)
    w, h = 2.8, 2.3
    for s in (-1, 1):
        x = s * (w / 2 + 0.05)
        it.box(x, 0.05, 0.16, 0.1 + 0.06, 0, 0.012, ANTHRACITE_DARK, fix="wd")
        it.box(x, 0.05, 0.1, 0.1, 0.012, h - 0.012, ANTHRACITE, fix="w")
        it.box(s * (w / 2 - 0.012), 0.05, 0.026, 0.04, 0.02, h - 0.13, ANTHRACITE_DARK, fix="w")
        for sz in (-1, 1):
            it.post(x + s * 0.064, 0.05 + sz * 0.06, 0.014, 0.012, 0.006, STEEL)
    it.box(0, 0.05, w + 0.2, 0.1, h, 0.14, ANTHRACITE, fix="h")
    it.box(0, 0.05, w, 0.09, h - 0.11, 0.11, ANTHRACITE_DARK, fix="h")
    y0, y1 = 0.2, h - 0.105  # drawn almost down, a hand above the ground
    it.box(0, 0.05, w - 0.03, 0.004, y0 + 0.03, y1 - y0 - 0.03, "fabric")
    for k in (-1, 1):
        it.box(k * w / 6, 0.05, 0.016, 0.0065, y0 + 0.03, y1 - y0 - 0.03, "fabric")
    it.rbox(0, 0.05, w - 0.03, 0.034, y0 - 0.02, 0.055, "fabric", r=0.3)
    it.box(w / 2 - 0.12, 0.0965, 0.012, 0.004, h - 0.06, 0.012, OK_GREEN, bind={"slot": "motor", "kind": "blink"})
    it.plan = [("rect", s * (w / 2 + 0.05), 0.05, 0.1, 0.1, True) for s in (-1, 1)] + [("line", -w / 2, 0.05, w / 2, 0.05)]
    return rolling(it, ["windbreak", "zip", "privacy", "patio blind"], "#b9b2a4", {"body": {ANTHRACITE, ANTHRACITE_DARK}}, {"fabric": "fabric", "body": "frame"}, slots=[{"id": "motor", "kind": "status", "name": {"en": "Motor status"}}])


def threads(it: S, a0: float, a1: float, b0: float, b1: float, n: int, z: float, color: str, across: bool = False, t: float = 0.002, foot: Callable[[float], float] | None = None) -> None:
    """`n` parallel threads, evenly from a0 to a1 and each as long as b0 to b1 (or from `foot`): six at a time in one winding thread."""
    step = (a1 - a0) / n
    for k in range(0, n, 6):
        m = min(6, n - k)
        line = [(a0 + step * (k + i + 0.5), b) for i in range(m) for b in ((b0, b1) if i % 2 == 0 else (b1, b0))]
        if foot:  # two threads that turn into each other share the middle of their feet
            line = [(a, foot(a0 + step * (k + min((i // 2 + 1) // 2 * 2, m - 0.5))) if b == b0 else b) for i, (a, b) in enumerate(line)]
        ways = [(math.copysign(1, q[0] - o[0]) if q[0] != o[0] else 0, math.copysign(1, q[1] - o[1]) if q[1] != o[1] else 0) for o, q in zip(line, line[1:], strict=False)]
        left, right = [], []
        for i, (a, b) in enumerate(line):  # each corner moves half a thread along the normals of both its sides
            near = {ways[max(i - 1, 0)], ways[min(i, len(ways) - 1)]}
            na, nb = -sum(w[1] for w in near) * t / 2, sum(w[0] for w in near) * t / 2
            left.append((a + na, b + nb))
            right.append((a - na, b - nb))
        pts = left + right[::-1]
        it.poly("z", [(b, a) for a, b in pts] if across else pts, z, 0.001, color)


def mesh(it: S, x: float, w: float, y0: float, y1: float, z: float, color: str, pitch: float = 0.024) -> None:
    """A woven screen: threads both ways, one set in front of the other."""
    threads(it, x - w / 2, x + w / 2, y0, y1, round(w / pitch), z, color)
    threads(it, y0, y1, x - w / 2, x + w / 2, round((y1 - y0) / pitch), z + 0.001, color, True)


def insect_window() -> S:
    it = S("insect_screen_window", "Insect screen, window")
    b, d = 0.03, 0.022
    for s in (-1, 1):
        it.box(s * (W / 2 - b / 2), 0.006 + d / 2, b, d, 0, H, WHITE, fix="w")
        it.box(s * (W / 2 - b / 2), 0.003, 0.012, 0.006, 0.02, H - 0.04, IRON, fix="w")  # the brush that seals it
    for y in (0, H - b):
        it.box(0, 0.006 + d / 2, W - 2 * b, d - 0.002, y, b, WHITE, fix="h")
        it.box(0, 0.003, W - 0.06, 0.006, y + 0.009, 0.012, IRON, fix="h")
    it.box(0, 0.006 + d / 2, W - 2 * b, 0.014, 0.66, 0.02, WHITE)  # the crossbar
    mesh(it, 0, W - 2 * b + 0.01, b - 0.005, H - b + 0.005, 0.0145, MESH)
    for s in (-1, 1):  # spring clips and a grip tab
        it.box(s * (W / 2 - 0.016), 0.0305, 0.024, 0.005, 0.25, 0.05, STEEL)
        it.box(s * 0.12, 0.031, 0.05, 0.006, 0.008, 0.014, IRON)
    return done(it, ["fly", "mosquito", "midge", "net"], {"white": {WHITE}}, {"white": "frame"}, [*LIVING, "bath"], out=0.027)


def insect_roll() -> S:
    it = S("insect_screen_roll_motor", "Insect screen, roll-up")
    cassette(it, W + 0.07, H - 0.01, 0.055, 0.052, WHITE, WHITE_SHADE)
    for s in (-1, 1):
        it.box(s * (W / 2 + 0.013), 0.015, 0.036, 0.03, -0.01, H, WHITE, fix="w")
        it.box(s * (W / 2 - 0.004), 0.031, 0.006, 0.003, 0, H - 0.01, IRON, fix="w")
    mesh(it, 0, W - 0.002, 0.03, H, 0.0145, "fabric")
    it.rbox(0, 0.016, W - 0.012, 0.026, 0.0, 0.034, "fabric", r=0.3)
    it.box(0, 0.032, 0.16, 0.01, 0.008, 0.018, "fabric")
    return rolling(it, ["fly", "mosquito", "midge", "retractable"], MESH, {"white": {WHITE, WHITE_SHADE}}, {"white": "case", "fabric": "main"}, [*LIVING, "bath"], out=0.027)


def insect_door() -> S:
    it = S("insect_door_cat_flap", "Insect door with a cat flap", 0.0)
    w, h = 0.92, 2.08
    brown = "#5a4634"
    for s in (-1, 1):
        it.box(s * (w / 2 + 0.02), 0.014, 0.036, 0.028, 0, h + 0.04, brown, fix="w")
    it.box(0, 0.014, w + 0.004, 0.026, h + 0.004, 0.036, brown, fix="h")
    zb, zf = 0.008, 0.036
    zc = (zb + zf) / 2
    with it.part({"slot": "door", "kind": "open", "hinge": "left", "amount": 95}):
        b = 0.055
        for s in (-1, 1):
            it.box(s * (w / 2 - b / 2), zc, b, zf - zb, 0.008, h - 0.008, brown)
        for y, t in ((0.008, 0.07), (0.44, 0.05), (1.08, 0.05), (h - b, b)):
            it.box(0, zc, w - 2 * b, zf - zb - 0.003, y, t, brown)
        it.box(0, zc, w - 2 * b + 0.004, 0.01, 0.076, 0.366, "#6d5844")  # the kick panel with the flap in it
        fw, fh, fy = 0.21, 0.23, 0.13
        for s in (-1, 1):
            it.box(s * (fw / 2 + 0.013), zc + 0.004, 0.026, 0.028, fy - 0.026, fh + 0.052, WHITE)
        for y in (fy - 0.026, fy + fh):
            it.box(0, zc + 0.004, fw, 0.027, y, 0.026, WHITE)
        it.box(0, zc + 0.008, fw - 0.006, 0.008, fy + 0.004, fh - 0.006, "#aebcc2")
        it.box(0, zc + 0.0125, 0.05, 0.004, fy + 0.012, 0.012, IRON)
        for a, c in ((0.485, 1.085), (1.125, h - b + 0.005)):
            mesh(it, 0, w - 2 * b + 0.01, a, c, zc, MESH)
        it.box(w / 2 - 0.028, zf + 0.004, 0.024, 0.008, 1.0, 0.12, STEEL)
        it.rbox(w / 2 - 0.05, zf + 0.018, 0.09, 0.02, 1.05, 0.018, STEEL, r=0.4)
    return done(it, ["fly", "mosquito", "pet door", "screen door"], {"wood": {brown, "#6d5844"}}, {"wood": "frame"}, ["kitchen", "terrace", "balcony", "conservatory"], slots=[{"id": "door", "kind": "contact"}], out=0.046)


def fly_curtain() -> S:
    it = S("magnetic_fly_curtain", "Magnetic fly screen for a door", 0.0)
    w, h = 0.94, 2.12
    tape = "#24272a"
    it.box(0, 0.004, w, 0.008, h - 0.05, 0.05, tape)
    for s in (-1, 1):
        it.box(s * (w / 2 - 0.02), 0.004, 0.04, 0.0078, 0.02, h - 0.07, tape)
        # one half of the net: straight at the top, parted at the foot where something just went through
        far = w / 2 - 0.035
        a0, a1 = sorted((s * 0.16, s * far))
        threads(it, a0, a1, 0.03, h - 0.045, 12, 0.0078, MESH)
        for i in range(6):  # beside the parting the threads end at the hem
            x = 0.019 + 0.0257 * i
            foot = 1.1 - 0.35 * (x - 0.006) / 0.039 if x < 0.045 else 0.75 - 0.4 * (x - 0.045) / 0.06 if x < 0.105 else 0.35 - 0.315 * (x - 0.105) / 0.045
            foot = max(foot, 0.03)
            it.box(s * x, 0.0078, 0.002, 0.001, foot, h - 0.045 - foot, MESH)

        def hem(y: float, s: int = s) -> float:
            inner = 0.012 if y > 1.1 else 0.012 + 0.039 * (1.1 - y) / 0.35 if y > 0.75 else 0.051 + 0.06 * (0.75 - y) / 0.4 if y > 0.35 else 0.111 + 0.045 * (0.35 - y) / 0.315
            return s * inner

        threads(it, 0.035, h - 0.045, 0.0, s * far, 78, 0.0088, MESH, True, foot=hem)
        # the hem down the middle with its magnets
        edge = [(0.0, h - 0.045), (0.024, h - 0.045), (0.03, 1.1), (0.069, 0.75), (0.129, 0.35), (0.174, 0.035), (0.15, 0.03), (0.105, 0.35), (0.045, 0.75), (0.004, 1.1)]
        it.poly("z", [(s * (a + 0.001), b) for a, b in edge], 0.0115, 0.0045, tape)
        for y, a in ((1.95, 0.0125), (1.6, 0.0145), (1.25, 0.016), (0.82, 0.046), (0.45, 0.103)):
            it.box(s * a, 0.0145, 0.014, 0.004, y - 0.022, 0.044, "#8d959b")
        it.box(s * (w / 2 - 0.035 + 0.151) / 2, 0.008, w / 2 - 0.035 - 0.151, 0.008, 0.018, 0.03, tape)
    return done(it, ["mosquito", "net", "screen door", "insect"], {"body": {tape}}, {"body": "frame"}, ["kitchen", "terrace", "balcony", "conservatory"], out=0.046)


def pollen_screen() -> S:
    it = S("pollen_screen_tilt_window", "Pollen screen for a tilt window", 1.0)
    w, h = 0.9, 1.2
    net, shade = "#a9c2ba", "#8ba79e"
    # the window it needs to be understood: a frame, and the sash tilted into the room
    for s in (-1, 1):
        it.box(s * (w / 2 - 0.03), 0.03, 0.06, 0.06, 0, h, WHITE_SHADE)
    for y in (0, h - 0.06):
        it.box(0, 0.03, w - 0.12, 0.058, y, 0.06, WHITE_SHADE)
    lean = math.radians(13)
    c, q = math.cos(lean), math.sin(lean)
    z0, y0 = 0.066, 0.045
    sw, sh, b, t = w - 0.05, h - 0.075, 0.065, 0.045

    def at(up: float, out: float) -> tuple[float, float]:
        return z0 + up * q + out * c, y0 + up * c - out * q

    def slab(x: float, wide: float, a: float, e: float, o0: float, o1: float, color: str) -> None:
        it.poly("x", [at(a, o0), at(a, o1), at(e, o1), at(e, o0)], x, wide, color)

    for s in (-1, 1):
        slab(s * (sw / 2 - b / 2), b, 0, sh, 0, t, WHITE)
    slab(0, sw - 2 * b, 0, b, 0.001, t - 0.001, WHITE)
    slab(0, sw - 2 * b, sh - b, sh, 0.001, t - 0.001, WHITE)
    slab(0, sw - 2 * b + 0.004, b - 0.002, sh - b + 0.002, 0.018, 0.026, "glass")
    slab(sw / 2 - b / 2, 0.028, 0.5, 0.57, t - 0.001, t + 0.01, STEEL)
    slab(sw / 2 - b / 2, 0.02, 0.535, 0.65, t + 0.01, t + 0.024, STEEL)
    # the fine net that closes the wedge between sash and frame: pleats at both sides and over the top
    n = 6
    for s in (-1, 1):
        for i in range(n):
            f0, f1 = i / n, (i + 1) / n
            top0, top1 = at(sh - 0.004, 0), (0.058, h - 0.012)
            foot = (0.058, y0 + 0.05)

            def mix(f: float, top0: tuple[float, float] = top0, top1: tuple[float, float] = top1) -> tuple[float, float]:
                return top1[0] + (top0[0] - top1[0]) * f, top1[1] + (top0[1] - top1[1]) * f

            it.poly("x", [foot, (foot[0] + 0.01, foot[1]), mix(f1), mix(f0)], s * (sw / 2 - 0.012 + 0.009 * (i % 2)), 0.004, net if i % 2 else shade)
    a, e = at(sh, 0.006), (0.052, h - 0.006)
    for i in range(5):
        p, r = i / 5, (i + 1) / 5
        z2, z3 = e[0] + (a[0] - e[0]) * p, e[0] + (a[0] - e[0]) * r
        y2, y3 = e[1] + (a[1] - e[1]) * p, e[1] + (a[1] - e[1]) * r
        up = 0.012 * (i % 2)
        it.poly("x", [(z2, y2), (z3, y3), (z3, y3 + 0.004 + 0.012 - up), (z2, y2 + 0.004 + up)], 0, sw - 0.01, net if i % 2 else shade)
    for s in (-1, 1):  # the self-adhesive tape that holds it on the frame
        it.box(s * (w / 2 - 0.012), 0.0615, 0.018, 0.004, 0.09, h - 0.1, "#b9beb8")
    it.box(0, 0.0615, w - 0.044, 0.004, h - 0.02, 0.016, "#b9beb8")
    return done(it, ["hay fever", "allergy", "insect net", "hopper"], {"fabric": {net, shade}, "white": {WHITE, WHITE_SHADE}}, {"fabric": "fabric", "white": "frame"}, LIVING)


SUN = (venetian, zip_screen, awning_3, awning_5, awning_cassette, awning_drop_arm, awning_dutch, awning_clamp, awning_conservatory, pergola_screen, insect_window, insect_roll, insect_door, fly_curtain, pollen_screen)


def sun_items() -> list[S]:
    """Without the side awning screen: amluto.garden-living has it (`side_screen_retractable`)."""
    return [make() for make in SUN]
