"""Curtains, inside blinds and what works them for the optional pack amluto.windows: our own designs.

`curtain_items()`, `blind_items()` and `window_extra_items()` give 46 items at true sizes. All are drawn closed. Curtains
whose id ends in `_curtain_motor` and blinds whose id ends in `_roll_motor` follow their cover (docs/packs.md); the
others that move carry `bind` fields: slats tilt, panels slide, and folds travel along a bent or one-sided track.

Measures are metres in the room: x across, z out from the wall (0 is the wall), y up from the floor.
"""

from __future__ import annotations

from collections.abc import Callable
import math
import random

from gen_garden_living import X
from gen_outdoor_living import arc, bar
from pack_builder import Item, let_recolour

BRASS = "#b8924a"
BLACK = "#2c2f33"
STEEL = "#b9bdc2"
OAK = "#b98d5c"
WALNUT = "#6d4a32"
LED = "#3fd06a"
CORD = "#e9e5da"
CREAM = "#e9e0cc"

ROOMS = ["living", "bedroom", "dining", "office", "study", "conservatory"]
COVER = ["cover", "binary_sensor", "input_boolean"]
CURTAIN = {"id": "cover", "name": {"en": "Curtain"}, "domains": COVER}
BLIND = {"id": "cover", "name": {"en": "Blind"}, "domains": COVER}
MOTOR = {"id": "status", "name": {"en": "Motor status"}, "kind": "status"}


class W(X):
    """A thing on the wall (or the ceiling) in the room's metres: its height on the wall comes from its lowest part.

    A `bind` may give its `run` or its `path` in metres; they are written as shares of the item's size.
    """

    def _refit(self) -> None:
        low = min(r[6] for r in self._raw)
        x0 = z0 = 1e9
        x1 = z1 = -1e9
        for part, shape, cx, cz, w, d, _y, _h, tx, tz, tw, td in self._raw:
            a = math.radians(part.get("rot", 0))
            spans = [(cx, cz, abs(w * math.cos(a)) + abs(d * math.sin(a)), abs(w * math.sin(a)) + abs(d * math.cos(a)))]
            if shape == "loft":
                spans.append((cx if tx is None else tx, cz if tz is None else tz, w if tw is None else tw, d if td is None else td))
            for px, pz, pw, pd in spans:
                x0, x1, z0, z1 = min(x0, px - pw / 2), max(x1, px + pw / 2), min(z0, pz - pd / 2), max(z1, pz + pd / 2)
        mx, mz = (x0 + x1) / 2, (z0 + z1) / 2
        if self.meta.get("mount") == "wall":
            self.meta["wall_y"] = round(max(low, 0), 3)
        super()._refit()
        for part in self.parts:
            b = part.get("bind")
            if not b:
                continue
            b = dict(b)
            if "run" in b:
                b["run"] = [round(v / s, 4) for v, s in zip(b["run"], (self.W, self.H, self.D), strict=True)]
            if "path" in b:
                b["path"] = [[round((x - mx) / self.W, 4), round((y - low) / self.H, 4), round((z - mz) / self.D, 4), h] for x, y, z, h in b["path"]]
            part["bind"] = b

    # ---- cloth

    def fold(self, x: float, z: float, w: float, d: float, y0: float, y1: float, color: str = "fabric", form: str = "plain", **kw) -> None:
        """One soft fold from the hem to the heading: a little wider at the hem."""
        n = y1 - y0
        forms = {
            "plain": [[0, 0], [0.97, 0], [1, 0.012], [0.93, 0.5], [0.86, 1], [0, 1]],
            "pinch": [[0, 0], [0.97, 0], [1, 0.012], [0.95, 0.5], [0.84, 1 - 0.3 / n], [0.55, 1 - 0.13 / n], [0.34, 1 - 0.085 / n], [0.55, 1 - 0.03 / n], [0.74, 1], [0, 1]],
        }
        self.lathe(x, z, w, d, y0, n, color, forms[form], **kw)

    def folds(self, a: float, b: float, n: int, y0: float, y1: float, z: float, seed: str, *, deep: float = 0.05, form: str = "plain", back: str = "plain", color: str = "fabric",
              drop: float = 0.0, bind: Callable[[float, int], dict | None] | None = None) -> list[float]:
        """`n` folds between x = a and b, in turn in front and behind; their middles come back."""
        r = random.Random(seed)
        step = (b - a) / n
        xs = [a + step * (i + 0.5) for i in range(n)]
        for i, x in enumerate(xs):
            front = i % 2 == 0
            w = step * (1.5 if front else 1.3) * r.uniform(0.95, 1.05)
            w = min(w, 2 * (x - min(a, b)) + step * 0.3, 2 * (max(a, b) - x) + step * 0.3)
            kw = {"bind": bind(x, i)} if bind else {}
            self.fold(x, z + (deep * 0.32 if front else -deep * 0.3) + r.uniform(-0.003, 0.003), w, deep * (1.25 if front else 1.1), y0 + (0 if front else 0.006), y1 - (0 if front else drop), color, form if front else back, **kw)
        return xs

    # ---- what it hangs from

    def pole(self, half: float, y: float, z: float, dia: float, color: str, finial: str = "ball", feet: tuple[float, ...] | None = None, **kw) -> None:
        self.cylx(0, z, 2 * half, dia, y, color, **kw)
        for s in (-1, 1):
            if finial == "ball":
                self.sphere(s * (half + dia * 0.8), z, dia * 2.1, dia * 2.1, y - dia * 1.05, dia * 2.1, color, **kw)
                self.cylx(s * (half + 0.004), z, 0.012, dia * 1.4, y, color, **kw)
            elif finial == "cap":
                self.cylx(s * (half + 0.018), z, 0.04, dia * 1.45, y, color, **kw)
        for x in feet if feet is not None else (-half + 0.03, half - 0.03):
            self.cylz(x, 0.005, 0.01, dia * 2.2, y, color, **kw)
            self.cylz(x, z / 2, z, dia * 0.55, y, color, **kw)
            self.cylx(x, z, 0.016, dia * 1.35, y, color, **kw)

    def led(self, x: float, z: float, y: float, slot: str = "status", dia: float = 0.009) -> None:
        self.sphere(x, z, dia, dia, y - dia / 2, dia, LED, bind={"slot": slot, "kind": "blink"})

    def track(self, half: float, y: float, z: float, slot: str = "status", feet: tuple[float, ...] = ()) -> None:
        """A slim motor track, its motor at the right end, on angle brackets."""
        self.box(-0.03, z, 2 * half - 0.06, 0.026, y, 0.02, "white")
        self.rbox(half - 0.035, z, 0.07, 0.056, y - 0.032, 0.056, "white", 0.25)
        self.led(half - 0.035, z + 0.028, y - 0.004, slot)
        for x in feet or (-half + 0.1, 0, half - 0.12):
            self.box(x, (z + 0.013) / 2, 0.03, z + 0.013, y + 0.0205, 0.004, "white")
            self.box(x, 0.003, 0.03, 0.006, y - 0.012, 0.0325, "white")

    def wave(self, half: float, z: float, d: float, split: bool = True) -> None:
        """The plan sign: the pole and the cloth as a zigzag."""
        self.plan.append(("rect", 0, z, 2 * half, 0.02, True))
        n = 24
        for i in range(n):
            if split and i == n // 2:
                continue
            xa, xb = -half + 2 * half * i / n, -half + 2 * half * (i + 1) / n
            s = 1 if i % 2 else -1
            self.plan.append(("line", xa, z - s * d / 2, xb, z + s * d / 2))


def forward(it: X, by: float, feet: tuple[float, float, float, float, str] | None = None, stay: Callable[[float], bool] = lambda x: False) -> None:
    """Move what covers the window `by` metres from the wall: a shut sash stands up to 35 mm proud of a thin wall.

    What touches the wall (rails, boxes, brackets) keeps its back there and grows deeper; small plates and whatever is
    at an x for which `stay` is true do not move. `feet` = (x, y, height, z, colour) puts two blocks behind a head rail.
    """
    raw = []
    for r in it._raw:
        part, shape, x, z, w, d, y, h, tx, tz, tw, td = r
        back = z - d / 2 < 0.0035
        axis = part.get("axis", "y")
        if stay(x) or (back and d < 0.0105 and w * h < 0.01):
            pass
        elif shape == "poly" and back and axis != "z":
            k = 0 if axis == "x" else 1  # only the outline's points off the wall move
            pts = [list(q) for q in part["pts"]]
            for q in pts:
                at = z + q[k] * d
                q[k] = round(((at if at < 0.0035 else at + by) - z - by / 2) / (d + by), 4)
            part["pts"] = pts
            z, d = z + by / 2, d + by
        elif back and shape != "loft" and not part.get("rot"):
            z, d = z + by / 2, d + by
        else:
            z, tz = z + by, None if tz is None else tz + by
        raw.append((part, shape, x, z, w, d, y, h, tx, tz, tw, td))
    it._raw = raw
    for part in it.parts:
        if part.get("bind", {}).get("path"):
            part["bind"] = {**part["bind"], "path": [(x, y, z + by, a) for x, y, z, a in part["bind"]["path"]]}
    plan = []
    for q in it.plan:
        if q[0] == "rect" and q[2] - q[4] / 2 < 0.0035:
            plan.append(("rect", q[1], q[2] + by / 2, q[3], q[4] + by, *q[5:]))
        elif q[0] == "line":
            plan.append(("line", q[1], q[2] + by, q[3], q[4] + by, *q[5:]))
        else:
            plan.append((q[0], q[1], q[2] + by, *q[3:]))
    it.plan = plan
    if feet:
        x, y, h, z, color = feet
        for s in (-1, 1):
            it.box(s * x, z / 2, 0.03, z, y, h, color)


def wall(it: W, tags: list[str], *, out: float = 0, feet: tuple[float, float, float, float, str] | None = None, stay: Callable[[float], bool] = lambda x: False, room: list[str] | None = None, roles: dict[str, set[str]] | None = None, names: dict[str, str] | None = None, mount: str | None = "wall", **meta) -> W:
    if out:
        forward(it, out, feet, stay)
    it.meta = {"room": room or ROOMS, "tags": tags[:4], **meta}
    if mount:
        it.meta["mount"] = mount
    if roles is not None:
        let_recolour(it, roles, None)
    if names:
        it.meta["role_names"] = names
    return it


def aside(half: float, k: float = 0.8) -> Callable[[float], float]:
    """How far a fold at x goes when a pair opens to both sides."""
    return lambda x: (half - abs(x)) * k * (1 if x >= 0 else -1)


# ------------------------------------------------------------------------------------------------------------- curtains


def pencil_pleat() -> W:
    it = W("pencil_pleat_curtain_motor", "Pencil pleat curtains, pair", "deco")
    half, top, y0, z = 0.8, 2.42, 0.82, 0.075
    it.track(half, top, z)
    for s in (-1, 1):
        a, b = (-half + 0.01, -0.004) if s < 0 else (0.004, half - 0.075)
        it.folds(a, b, 9, y0, top - 0.09, z + 0.008, f"pencil{s}", deep=0.062)
        n = 14
        for i in range(n):  # the narrow pleats of the heading tape
            x = a + (b - a) * (i + 0.5) / n
            it.rbox(x, z + 0.012, (b - a) / n * 0.86, 0.05, top - 0.105, 0.1, "fabric", 0.45)
    it.wave(half, z, 0.06)
    return wall(it, ["drapes", "tape top", "gathered", "living room"], electric=True, slots=[MOTOR], colors={"fabric": "#8fa08c"}, names={"fabric": "fabric", "white": "frame"}, out=0.014)


def pinch_pleat() -> W:
    it = W("pinch_pleat_long_curtain_motor", "Pinch pleat curtains, pair, floor length", "deco")
    half, py, z = 1.0, 2.44, 0.09
    top = py - 0.03
    it.pole(half, py, z, 0.028, BRASS, "ball", (-half + 0.02, 0, half - 0.02))
    for s in (-1, 1):
        a, b = (-half + 0.03, -0.004) if s < 0 else (0.004, half - 0.03)
        xs = it.folds(a, b, 13, 0.015, top, z, f"pinch{s}", deep=0.075, form="pinch", drop=0.012)
        for x in xs[::2]:
            it.cylx(x, z, 0.008, 0.052, py - 0.008, BRASS)
    it.led(half + 0.022, z + 0.029, py)
    it.wave(half, z, 0.07)
    return wall(it, ["drapes", "french pleat", "triple pleat", "full length"], electric=True, slots=[MOTOR], colors={"fabric": "#56708a"}, roles={"metal": {BRASS}}, names={"fabric": "fabric", "metal": "metal"}, out=0.018)


def eyelet() -> W:
    it = W("eyelet_curtain_motor", "Eyelet curtains, pair", "deco")
    half, py, z = 0.84, 2.4, 0.085
    it.pole(half, py, z, 0.028, STEEL, "cap", (-half + 0.012, half - 0.012))
    for s in (-1, 1):
        a, b = (-half + 0.03, -0.004) if s < 0 else (0.004, half - 0.03)
        n = 6
        step = (b - a) / n
        for i in range(n):  # one deep wave each; the pole goes through it twice
            it.poly("y", ribbon(a + step * i, a + step * (i + 1), z, 0.052, 0.009), 0.8, py + 0.045 - 0.8, "fabric")
            it.cylx(a + step * (i + 0.5), z, 0.014, 0.06, py, STEEL)
            if i:
                it.cylx(a + step * i, z, 0.014, 0.06, py, STEEL)
    it.led(half + 0.018, z + 0.02, py)
    it.wave(half, z, 0.08)
    return wall(it, ["ring top", "grommet", "drapes", "chrome pole"], electric=True, slots=[MOTOR], colors={"fabric": "#c9785a"}, roles={"metal": {STEEL}}, names={"fabric": "fabric", "metal": "metal"}, out=0.012)


def tab_top() -> W:
    it = W("tab_top_curtain_motor", "Tab top curtains, pair", "deco")
    half, py, z = 0.84, 2.4, 0.085
    it.pole(half, py, z, 0.032, OAK, "ball", (-half + 0.012, half - 0.012))
    for s in (-1, 1):
        a, b = (-half + 0.035, -0.006) if s < 0 else (0.006, half - 0.035)
        xs = it.folds(a, b, 11, 0.8, py - 0.075, z, f"tab{s}", deep=0.055)
        for x in xs[::2]:  # a loop of cloth over the pole
            it.poly("x", [(z - 0.026, py - 0.1), (z - 0.026, py + 0.008), (z - 0.013, py + 0.024), (z + 0.013, py + 0.024), (z + 0.026, py + 0.008), (z + 0.026, py - 0.1)], x, 0.05, "fabric")
    it.led(half + 0.026, z + 0.033, py)
    it.wave(half, z, 0.06)
    return wall(it, ["loop top", "linen", "country style", "wooden pole", "drapes"], electric=True, slots=[MOTOR], colors={"fabric": "#d8ccb4"}, roles={"wood": {OAK}}, names={"fabric": "fabric", "wood": "wood"}, out=0.006)


def ribbon(x0: float, x1: float, z: float, amp: float, t: float, steps: int = 11) -> list[tuple[float, float]]:
    """One wave of cloth seen from above."""
    line = [(x0 + (x1 - x0) * i / steps, z + amp * math.sin(2 * math.pi * i / steps)) for i in range(steps + 1)]
    up, down = [], []
    for i, (x, y) in enumerate(line):
        a, b = line[max(i - 1, 0)], line[min(i + 1, steps)]
        n = math.hypot(b[0] - a[0], b[1] - a[1])
        ox, oy = -(b[1] - a[1]) / n * t / 2, (b[0] - a[0]) / n * t / 2
        up.append((x + ox, y + oy))
        down.append((x - ox, y - oy))
    return up + down[::-1]


def wave_ceiling() -> W:
    it = W("wave_ceiling_curtain_motor", "Wave curtains on a ceiling track", "deco")
    half, top, z = 1.2, 2.4, 0.11
    it.box(-0.04, z, 2 * half - 0.08, 0.034, top - 0.022, 0.022, "white")
    it.rbox(half - 0.04, z, 0.08, 0.06, top - 0.05, 0.05, "white", 0.25)
    it.led(half - 0.04, z + 0.03, top - 0.025)
    it.box(0, 0.003, 0.05, 0.006, top - 0.022, 0.022, "white")
    it.box(0, z / 2, 0.05, z, top - 0.012, 0.0115, "white")
    for s in (-1, 1):
        a, b = (-half + 0.01, -0.004) if s < 0 else (0.004, half - 0.085)
        n = 11
        for i in range(n):
            u, v = a + (b - a) * i / n, a + (b - a) * (i + 1) / n
            it.poly("y", ribbon(u, v, z, 0.045, 0.01), 0.015, top - 0.045, "fabric")
    it.wave(half, z, 0.09)
    return wall(it, ["s-fold", "ripple fold", "hotel style", "full length", "drapes"], electric=True, slots=[MOTOR], colors={"fabric": "#cfcac0"}, names={"fabric": "fabric", "white": "frame"})


def velvet() -> W:
    it = W("velvet_curtains_tie_backs", "Velvet curtains with tie-backs, pair", "deco")
    red, red_dark = "#7c2435", "#691c2c"
    half, py, z, tie = 0.95, 2.44, 0.095, 0.98
    it.pole(half, py, z, 0.035, BRASS, "ball", (-half + 0.015, half - 0.015))
    n = 9
    for s in (-1, 1):
        for i in range(n):  # from the pole in a sweep to the tie-back, then down to the floor
            front = i % 2 == 0
            c = red if front else red_dark
            dz = 0.016 if front else -0.014
            xt = s * (half - 0.05 - (half - 0.08) * i / (n - 1))
            xm = s * (half - 0.045 - 0.15 * i / (n - 1))
            xb = s * (half - 0.02 - 0.32 * i / (n - 1))
            wide = (half - 0.05) / n
            it.loft(xm, z + dz, 0.03, 0.05, tie, py - 0.03 - tie, c, tx=xt, tz=z + dz, tw=wide * 1.12, td=0.055)
            it.loft(xb, z + dz * 1.4, 0.052, 0.07, 0.012 if front else 0.016, tie - 0.01, c, tx=xm, tz=z + dz, tw=0.03, td=0.05)
        it.rbox(s * (half - 0.12), z, 0.235, 0.105, tie - 0.03, 0.055, BRASS, 0.45)
        it.box(s * (half + 0.0), 0.05, 0.02, 0.1, tie - 0.012, 0.02, BRASS)
        it.lathe(s * (half - 0.215), z + 0.065, 0.045, 0.045, tie - 0.21, 0.2, BRASS, [[0, 0], [1, 0], [0.75, 0.55], [0.45, 0.62], [0.75, 0.72], [0.55, 0.82], [0.2, 0.86], [0.2, 1], [0, 1]])
    it.plan = [("rect", 0, z, 2 * half, 0.03, True)] + [("rect", s * (half - 0.16), z, 0.32, 0.09, False) for s in (-1, 1)]
    return wall(it, ["drapes", "theatre", "tassel", "period style"], roles={"fabric": {red, red_dark}, "metal": {BRASS}}, names={"fabric": "fabric", "metal": "metal"})


def single() -> W:
    it = W("single_curtain_one_side", "Single curtain that draws to one side", "deco")
    half, py, z = 0.75, 2.4, 0.08
    it.pole(half, py, z, 0.025, BLACK, "cap", (-half + 0.012, half - 0.012))
    end, right, n = -half + 0.03, 0.56, 16
    step = (right - end) / n

    def go(x: float, i: int) -> dict:
        x = end + step * (2 * (i // 2) + 1)  # two folds go together
        return {"slot": "cover", "kind": "travel", "run": [-(x - end) * 0.74, 0, 0]}

    xs = it.folds(end, right, n, 0.02, py - 0.04, z, "single", deep=0.07, bind=go)
    for i, x in enumerate(xs[::2]):
        it.cylx(x, z, 0.008, 0.05, py - 0.009, BLACK, bind=go(x, 2 * i))
    it.cyl(xs[-2], z + 0.066, 0.01, 0.01, 1.05, py - 0.06 - 1.05, STEEL, bind=go(0, n - 2))  # the draw rod
    it.led(half + 0.018, z + 0.018, py, "cover")
    it.plan = [("rect", 0, z, 2 * half, 0.02, True)] + [("line", end + 0.08 * i, z - 0.04 * (-1) ** i, end + 0.08 * (i + 1), z + 0.04 * (-1) ** i) for i in range(16)]
    return wall(it, ["one-way draw", "asymmetric", "drape", "narrow window"], electric=True, slots=[CURTAIN], colors={"fabric": "#6c7f77"}, roles={"metal": {BLACK}}, names={"fabric": "fabric", "metal": "metal"}, out=0.024)


def door_curtain() -> W:
    it = W("door_draught_curtain", "Door curtain against draughts", "deco")
    c, dark, band = "#5b4a5e", "#4d3e50", "#b79a6a"
    py, z = 2.14, 0.085
    it.cylx(0.0, z, 1.06, 0.022, py, BRASS)
    it.sphere(0.55, z, 0.05, 0.05, py - 0.025, 0.05, BRASS)
    it.box(-0.52, 0.005, 0.045, 0.01, py - 0.09, 0.14, BRASS)  # the hinged bracket of a door rod
    it.cyl(-0.52, z * 0.5, 0.02, 0.02, py - 0.07, 0.1, BRASS)
    it.box(-0.52, z * 0.5, 0.014, z, py - 0.008, 0.016, BRASS)
    it.box(0.42, 0.005, 0.03, 0.01, py - 0.03, 0.06, BRASS)
    it.box(0.42, z * 0.5, 0.012, z, py - 0.006, 0.012, BRASS)
    n = 13
    step = 0.98 / n
    for i in range(n):
        x, front = -0.49 + step * (i + 0.5), i % 2 == 0
        it.fold(x, z + (0.02 if front else -0.018), step * 1.35, 0.07, 0.07, py - 0.035, c if front else dark, "pinch" if front else "plain")
        if front:
            it.cylx(x, z, 0.007, 0.042, py - 0.007, BRASS)
            it.lathe(x, z + 0.02, step * 1.4, 0.073, 0.26, 0.05, band, [[0, 0], [1, 0], [1, 1], [0, 1]])
        else:
            it.lathe(x, z - 0.018, step * 1.4, 0.073, 0.262, 0.046, band, [[0, 0], [1, 0], [1, 1], [0, 1]])
    it.p("rbox", 0, z, 1.04, 0.13, 0, 0.1, c, round=0.48)  # the padded roll that seals the gap
    it.plan = [("rect", 0, z, 1.04, 0.12, False), ("rect", 0, z, 1.06, 0.02, True)]
    return wall(it, ["portiere", "draft excluder", "thermal", "front door", "insulating"], room=["hall", "porch", "living"], roles={"fabric": {c, dark}, "accent": {band}, "metal": {BRASS}}, names={"fabric": "fabric", "metal": "metal", "accent": "second"}, out=0.024)


def voile() -> W:
    it = W("voile_panels_sheer", "Sheer voile panels, pair", "deco")
    half, py, z = 1.0, 2.42, 0.075
    it.pole(half, py, z, 0.016, STEEL, "cap", (-half + 0.01, 0, half - 0.01))
    for s in (-1, 1):
        a, b = (-half + 0.02, -0.012) if s < 0 else (0.012, half - 0.02)
        n = 7
        step = (b - a) / n
        for i in range(n):
            u = a + step * i
            mid = u + step / 2
            bind = {"slot": "cover", "kind": "travel", "run": [s * (half - 0.03 - abs(mid)) * 0.76, 0, 0]}
            it.poly("y", ribbon(u, u + step, z, 0.03, 0.006), 0.05, py + 0.02 - 0.05, "glass", bind=bind)
            it.poly("y", ribbon(u, u + step, z, 0.03, 0.0085), 0.045, 0.05, "fabric", bind=bind)  # the hem and the rod pocket are double cloth
            it.poly("y", ribbon(u, u + step, z, 0.03, 0.0085), py - 0.022, 0.044, "fabric", bind=bind)
    it.led(half + 0.018, z + 0.012, py, "cover", 0.007)
    it.wave(half, z, 0.05)
    return wall(it, ["net curtain", "see-through", "day curtain", "light", "drapes"], electric=True, slots=[CURTAIN], colors={"glass": "#fbfaf5", "fabric": "#f6f4ee"}, roles={"metal": {STEEL}}, names={"glass": "main", "fabric": "fabric", "metal": "metal"})


def net_half() -> W:
    it = W("net_curtain_half", "Net curtain, half height", "deco")
    lace = "#fffef9"
    top, y0, z = 1.62, 0.99, 0.035
    it.cylx(0, z, 1.2, 0.008, top, "white")
    for s in (-1, 1):
        it.cylz(s * 0.597, z / 2 + 0.002, z + 0.004, 0.012, top, "white")
    n = 15
    step = 1.18 / n
    for i in range(n):
        u = -0.59 + step * i
        x = u + step / 2
        it.poly("y", ribbon(u, u + step, z, 0.013, 0.004), y0 + 0.13, top + 0.012 - y0 - 0.13, "glass")
        it.box(x, z, step, 0.031, top - 0.014, 0.03, lace)
        # the lace border: a scallop with a hole under each wave
        r = step / 2
        it.poly("z", [(x - r, y0 + 0.15), (x - r, y0 + 0.04)] + [(x - r * math.cos(math.radians(a)), y0 + 0.04 - 0.035 * math.sin(math.radians(a))) for a in range(20, 180, 20)] + [(x + r, y0 + 0.04), (x + r, y0 + 0.15)], z + (0.004 if i % 2 else -0.004), 0.006, lace)
    it.plan = [("rect", 0, z, 1.2, 0.03, False), ("line", -0.6, z, 0.6, z)]
    return wall(it, ["lace", "privacy", "scalloped", "sheer", "kitchen window", "brise-bise"], room=["kitchen", "bath", "dining", "living"], colors={"glass": "#fbfaf6"}, roles={"fabric": {lace}}, names={"glass": "main", "fabric": "fabric"}, out=0.022)


def cafe() -> W:
    it = W("cafe_curtain_rod", "Café curtain on a small rod", "deco")
    red, white = "#b8433c", "#f1ece0"
    py, y0, z = 1.64, 0.96, 0.05
    it.pole(0.6, py, z, 0.013, BRASS, "ball", (-0.57, 0.57))
    for s in (-1, 1):
        n = 7
        a, b = (-0.55, -0.004) if s < 0 else (0.004, 0.55)
        step = (b - a) / n
        for i in range(n):
            x, front = a + step * (i + 0.5), i % 2 == 0
            zz = z + (0.009 if front else -0.009)
            it.fold(x, zz, step * 1.3, 0.036, y0, py - 0.03, white)
            for y, h in ((y0 + 0.035, 0.05), (y0 + 0.11, 0.014))[: 2 if front else 1]:  # woven bands above the hem
                it.lathe(x, zz, step * 1.34, 0.039, y, h, red, [[0, 0], [1, 0], [1, 1], [0, 1]])
            if front:
                it.cylx(x, z, 0.005, 0.032, py - 0.01, BRASS)
    it.plan = [("rect", 0, z, 1.2, 0.014, True), ("rect", -0.28, z, 0.54, 0.05, False), ("rect", 0.28, z, 0.54, 0.05, False)]
    return wall(it, ["bistro", "half curtain", "kitchen window", "short"], room=["kitchen", "dining", "bath"], roles={"fabric": {white}, "accent": {red}, "metal": {BRASS}}, names={"fabric": "fabric", "accent": "second", "metal": "metal"}, out=0.018)


def pelmet() -> W:
    it = W("pelmet_box_curtain_motor", "Curtains under a pelmet box", "deco")
    half, top, z = 0.9, 2.5, 0.1
    y = top - 0.24
    p = "#e6dfd1"
    lower = [(-half, y), (-half, top - 0.02), (half, top - 0.02), (half, y), (half - 0.2, y), (half - 0.26, y + 0.035), (-half + 0.26, y + 0.035), (-half + 0.2, y)]
    it.poly("z", lower, 0.19, 0.018, p)
    for s in (-1, 1):
        it.box(s * (half - 0.009), 0.0905, 0.018, 0.181, y + 0.001, top - 0.021 - y, p)
    it.box(0, 0.104, 2 * half + 0.04, 0.208, top - 0.02, 0.02, p)
    edge = [(-half + 0.012, y + 0.02), (-half + 0.195, y + 0.02), (-half + 0.255, y + 0.055), (half - 0.255, y + 0.055), (half - 0.195, y + 0.02), (half - 0.012, y + 0.02)]
    it.poly("z", edge + [(q[0], q[1] + 0.014) for q in reversed(edge)], 0.2, 0.006, "#a5895a")
    it.box(0, 0.2, 2 * half - 0.03, 0.006, top - 0.05, 0.014, "#a5895a")
    it.box(0, z, 2 * half - 0.05, 0.024, top - 0.06, 0.02, "white")
    for s in (-1, 1):
        a, b = (-half + 0.03, -0.004) if s < 0 else (0.004, half - 0.03)
        it.folds(a, b, 13, 0.02, top - 0.055, z, f"pelmet{s}", deep=0.08)
    it.led(half - 0.05, 0.2, y + 0.06, "status")
    it.wave(half, z, 0.09)
    it.plan.append(("rect", 0, 0.1, 2 * half, 0.2, False))
    return wall(it, ["valance", "cornice", "drapes", "formal", "lambrequin"], electric=True, slots=[MOTOR], colors={"fabric": "#7f8f6d"}, roles={"body": {p}, "accent": {"#a5895a"}}, names={"fabric": "fabric", "body": "case", "accent": "trim"}, out=0.012)


def swag() -> W:
    it = W("swag_tail_valance", "Swag and tail valance", "deco")
    c, light, fringe = "#94765a", "#c4a684", "#7a2f35"
    top, half, z = 2.46, 0.8, 0.08
    it.pole(half + 0.02, top, z, 0.03, WALNUT, "ball", (-half, half))
    # three swags: each a stack of hanging crescents, the lowest nearest the wall
    for k, cx in enumerate((-0.45, 0.45, 0.0)):
        r = 0.38
        front = 0.03 if k == 2 else 0
        t = [i / 10 for i in range(11)]

        def hang(sag: float, w: float, cx: float = cx, t: list[float] = t) -> list[tuple[float, float]]:
            return [(cx - w + 2 * w * u, top + 0.012 - sag * (1 - (2 * u - 1) ** 2)) for u in t]

        for j in range(6):  # each fold is a crescent, in turn proud and set back
            sag, w = 0.41 - 0.068 * j, r - 0.012 * j
            it.poly("z", hang(sag, w) + hang(sag - 0.074, w - 0.012)[::-1], z + 0.024 + front + (0.013 if j % 2 else 0), 0.018, light if j % 2 else c)
        low = hang(0.412, r)
        it.poly("z", low + [(x, y - 0.03 * (1 - abs(2 * i / 10 - 1) ** 4) - 0.002) for i, (x, y) in reversed(list(enumerate(low)))], z + 0.024 + front, 0.012, fringe)
    for s in (-1, 1):  # the tails: folds that end in steps
        for i in range(5):
            x = s * (half - 0.02 - 0.047 * i)
            y0 = top - 0.95 + 0.13 * i
            pts = [(x - s * 0.028, top + 0.018), (x + s * 0.028, top + 0.018), (x + s * 0.028, y0), (x - s * 0.028, y0 + 0.075)]
            zz = z + 0.05 + (0.02 if i % 2 else 0)
            it.poly("z", pts, zz, 0.024, light if i % 2 else c)
            it.poly("z", [(x + s * 0.028, y0 + 0.002), (x - s * 0.028, y0 + 0.077), (x - s * 0.028, y0 + 0.05), (x + s * 0.028, y0 - 0.025)], zz, 0.018, fringe)
    it.plan = [("rect", 0, z, 2 * half, 0.03, True)] + [("rect", x, z + 0.02, 0.5, 0.06, False) for x in (-0.5, 0, 0.5)]
    return wall(it, ["swags and tails", "drapery", "period style", "formal", "pelmet"], roles={"fabric": {c, light}, "accent": {fringe}, "wood": {WALNUT}}, names={"fabric": "fabric", "accent": "second", "wood": "wood"})


def bay() -> W:
    """A pair on a bent track; every two folds follow the track round the corner."""
    it = W("bay_window_curtains", "Curtains for a bay window", "deco")
    top, y0 = 2.36, 0.02
    # the track seen from above: the bay goes back from the wall line at the front
    line = [(-1.12, 0.66), (-0.62, 0.09), (0.62, 0.09), (1.12, 0.66)]
    for (xa, za), (xb, zb) in zip(line, line[1:], strict=False):
        it.poly("y", bar((xa, za), (xb, zb), 0.026), top, 0.022, "white")
    for x, zz in line[1:3]:
        it.cyl(x, zz, 0.034, 0.034, top - 0.001, 0.024, "white")
    for x in (-0.4, 0.4):
        it.box(x, 0.045, 0.03, 0.09, top + 0.0225, 0.004, "white")
        it.box(x, 0.003, 0.03, 0.006, top - 0.02, 0.0425, "white")
    it.rbox(1.12, 0.66, 0.06, 0.06, top - 0.035, 0.06, "white", 0.25)
    it.led(1.12, 0.691, top, "cover")
    side = math.dist(line[0], line[1])
    total = side + 0.62

    def at(s: float) -> tuple[float, float]:
        if s >= side:
            return s - side - 0.62, 0.09
        k = s / side
        return line[0][0] + (line[1][0] - line[0][0]) * k, line[0][1] + (line[1][1] - line[0][1]) * k

    r = random.Random("bay")
    n = 16
    for sx in (-1, 1):
        for g in range(n // 2):
            here = total * (g + 0.5) / (n / 2)
            away = 0.03 + here * 0.2
            stops = [here, *([side] if here > side > away else []), away]
            path = [[sx * at(q)[0], y0, at(q)[1], 0] for q in stops]
            for k in (0, 1):
                s = total * (2 * g + k + 0.5) / n
                x, zz = at(s)
                off = 0.018 if k else -0.016
                turned = s < side
                nx, nz = (0.752, 0.659) if turned else (0, 1)
                it.fold(sx * (x + nx * off), zz + nz * off, 0.105 * r.uniform(0.95, 1.05), 0.105 if turned else 0.075, y0, top + 0.002, "fabric", bind={"slot": "cover", "kind": "travel", "path": path})
    it.plan = [("line", sx * a[0], a[1], sx * b[0], b[1]) for a, b in zip(line, line[1:], strict=False) for sx in (1,)] + [("circle", sx * at(total * (i + 0.5) / n)[0], at(total * (i + 0.5) / n)[1], 0.045) for sx in (-1, 1) for i in range(n)]
    return wall(it, ["bent track", "curved rail", "victorian house", "drapes", "splayed bay"], electric=True, slots=[CURTAIN], colors={"fabric": "#9a8fa5"}, names={"fabric": "fabric", "white": "frame"})


def star(cx: float, cy: float, r: float, turn: float = 0) -> list[tuple[float, float]]:
    return [(cx + (r if i % 2 == 0 else r * 0.45) * math.sin(math.radians(36 * i + turn)), cy + (r if i % 2 == 0 else r * 0.45) * math.cos(math.radians(36 * i + turn))) for i in range(10)]


def stars() -> W:
    """Folds and stars travel together, so every star stays on its fold."""
    it = W("stars_children_curtains", "Children's curtains with stars", "kids")
    half, py, z = 0.84, 2.4, 0.08
    yellow = "#f4cf5d"
    it.pole(half, py, z, 0.03, "white", "none", (-half + 0.012, half - 0.012))
    for s in (-1, 1):  # a star at each end of the pole
        it.poly("z", star(s * (half + 0.045), py, 0.075), z, 0.022, yellow)
    r = random.Random("stars")
    go = aside(half - 0.03)
    rows = [(1.02, 1.9), (1.45,), (1.72, 2.2), (1.2, 2.02), (1.6,), (0.95, 2.14)]
    for s in (-1, 1):
        n = 12
        step = (half - 0.039) / n
        for i in range(n):
            x, front = s * (half - 0.035 - step * (i + 0.5)), i % 2 == 0
            bind = {"slot": "cover", "kind": "travel", "run": [go(s * (half - 0.035 - step * (2 * (i // 2) + 1))), 0, 0]}
            it.fold(x, z + (0.018 if front else -0.018), step * (1.5 if front else 1.3), 0.05, 0.8, py + 0.022, bind=bind)
            if front:
                for y in rows[(i // 2 + (3 if s > 0 else 0)) % 6]:
                    it.poly("z", star(x, y, 0.05, r.uniform(-14, 14)), z + 0.04, 0.012, yellow, bind=bind)
    it.led(half - 0.012, z + 0.022, py, "cover")
    it.wave(half, z, 0.06)
    return wall(it, ["nursery", "bedroom", "night sky", "blackout", "drapes"], room=["kids", "nursery", "playroom"], electric=True, slots=[CURTAIN], colors={"fabric": "#4f6fa8"}, roles={"accent": {yellow}}, names={"fabric": "fabric", "accent": "second", "white": "frame"}, out=0.004)


def beads() -> W:
    it = W("bead_door_curtain", "Bead curtain for a doorway", "deco")
    c1, c2, c3 = "#c08a52", "#8a5a34", "#e3cfa4"
    top, z = 2.06, 0.02
    it.box(0, z, 0.9, 0.04, top, 0.035, WALNUT)
    n = 19
    r = random.Random("beads")
    tube = [[0, 0], [1, 0.02], [1, 0.17], [0.3, 0.2], [1, 0.23], [1, 0.45], [0.3, 0.48], [1, 0.51], [1, 0.73], [0.3, 0.76], [1, 0.79], [0.6, 1]]
    for i in range(n):
        x = -0.425 + 0.85 * i / (n - 1)
        k = abs(i - (n - 1) / 2)
        cut = [0.05 + 0.012 * r.random(), 0.62 + 0.035 * k, 1.30 + 0.035 * (9 - k), top + 0.002]
        for (a, b), c in zip(zip(cut, cut[1:], strict=False), (c1, c3, c2), strict=True):
            it.lathe(x, z, 0.026, 0.026, a, b - a + 0.004, c, tube)
    it.plan = [("rect", 0, z, 0.9, 0.04, False)] + [("circle", -0.425 + 0.85 * i / (n - 1), z, 0.013) for i in range(n)]
    return wall(it, ["string curtain", "bamboo", "fly curtain", "boho", "retro", "strands"], room=["kitchen", "hall", "kids", "living", "terrace"], roles={"wood": {c1, c2, WALNUT}, "accent": {c3}}, names={"wood": "wood", "accent": "second"}, out=0.047)


def pole_only() -> W:
    it = W("curtain_pole_bare", "Curtain pole with rings", "deco")
    py, z, half = 2.4, 0.09, 0.9
    it.cylx(0, z, 2 * half, 0.028, py, OAK)
    for s in (-1, 1):  # turned ends, built from slices as a lathe stands upright
        for u, v, d in ((0, 0.012, 0.042), (0.012, 0.022, 0.03)):
            it.cylx(s * (half + (u + v) / 2), z, v - u + 0.001, d, py, OAK)
        it.sphere(s * (half + 0.05), z, 0.075, 0.062, py - 0.031, 0.062, OAK)
        it.sphere(s * (half + 0.09), z, 0.024, 0.024, py - 0.012, 0.024, OAK)
        x = s * (half - 0.1)
        it.cylz(x, 0.006, 0.012, 0.075, py - 0.015, OAK)
        it.cylz(x, 0.045, 0.09, 0.022, py - 0.022, OAK)
        it.poly("z", arc(x, py, 0.026, 0.0142, 170, 370, 9), z, 0.026, OAK)
    for i in range(14):
        s = -1 if i < 7 else 1
        x = s * (half - 0.15 - 0.03 * (i % 7) - (0.004 * ((i * 5) % 3)))
        it.poly("x", arc(z, py - 0.0105, 0.029, 0.0225, 90, 442, 11), x, 0.007, OAK)
        it.box(x, z, 0.004, 0.008, py - 0.053, 0.0145, BRASS)
    it.plan = [("rect", 0, z, 2 * half, 0.028, True), ("circle", -half - 0.05, z, 0.035), ("circle", half + 0.05, z, 0.035)]
    return wall(it, ["rod", "rail", "finial", "wooden", "drapery rod"], roles={"wood": {OAK}, "metal": {BRASS}}, names={"wood": "wood", "metal": "metal"})


def track_only() -> W:
    it = W("ceiling_curtain_track", "Ceiling track for curtains, with a curved end", "deco")
    y = 2.378
    half = 1.2
    bend = 0.18
    it.box(-bend / 2, 0.02, 2 * half - bend, 0.028, y, 0.022, "white")
    it.poly("y", arc(half - bend, 0.02 + bend, bend + 0.014, bend - 0.014, 270, 360, 8), y, 0.022, "white")
    it.box(half, 0.02 + bend + 0.15, 0.028, 0.3, y, 0.022, "white")
    it.box(-bend / 2, 0.02, 2 * half - bend, 0.007, y - 0.0012, 0.004, BLACK)
    it.poly("y", arc(half - bend, 0.02 + bend, bend + 0.0035, bend - 0.0035, 270, 360, 8), y - 0.0012, 0.004, BLACK)
    it.box(half, 0.02 + bend + 0.15, 0.007, 0.3, y - 0.0012, 0.004, BLACK)
    it.rbox(-half - 0.006, 0.02, 0.022, 0.034, y - 0.006, 0.028, "white", 0.3)
    it.rbox(half, 0.02 + bend + 0.306, 0.034, 0.022, y - 0.006, 0.028, "white", 0.3)
    spots = [(-half + 0.05 + 0.035 * i, 0.02) for i in range(9)] + [(-0.45 + 0.17 * i, 0.02) for i in range(7)] + [(half, 0.02 + bend + 0.03 + 0.05 * i) for i in range(6)]
    for x, zz in spots:  # gliders with their eyes
        it.box(x, zz, 0.006, 0.006, y - 0.012, 0.0135, "white")
        if abs(x - half) < 1e-6:
            it.poly("x", arc(zz, y - 0.017, 0.0075, 0.0035, 90, 440, 8), x, 0.004, "white")
        else:
            it.poly("z", arc(x, y - 0.017, 0.0075, 0.0035, 90, 440, 8), zz, 0.004, "white")
    it.plan = [("line", -half, 0.02, half - bend, 0.02), ("line", half - bend, 0.02, half - 0.05, 0.02 + 0.05), ("line", half - 0.05, 0.07, half, 0.02 + bend), ("line", half, 0.02 + bend, half, 0.5)]
    return wall(it, ["rail", "gliders", "bendable", "corner", "ripple"], names={"white": "frame"}, mount="ceiling")


def curtain_items() -> list[Item]:
    return [f() for f in (pencil_pleat, pinch_pleat, eyelet, tab_top, wave_ceiling, velvet, single, door_curtain, voile, net_half, cafe, pelmet, swag, bay, stars, beads, pole_only, track_only)]


# -------------------------------------------------------------------------------------------------------- blinds inside

TOP, SILL, HALF = 2.32, 0.94, 0.62  # a blind that covers a window of 1.2 x 1.35 m


def blind(it: W, tags: list[str], motor: bool = True, **k) -> W:
    if motor:
        k = {"electric": True, "slots": [MOTOR], **k}
    if not it.plan:
        w = max(abs(r[2]) + r[4] / 2 for r in it._raw)
        d = max(r[3] + r[5] / 2 for r in it._raw)
        it.plan = [("rect", 0, d / 2, 2 * w, d, False), ("line", -w, d * 0.6, w, d * 0.6)]
    return wall(it, tags, **k)


def pleats(it: W, half: float, y0: float, y1: float, z: float, deep: float, n: int, per: int = 5, color: str = "fabric", t: float = 0.005) -> None:
    """Cloth in sharp folds, `n` pleats high, a few of them in one part."""
    pitch = (y1 - y0) / n
    for g in range(0, n, per):
        k = min(per, n - g)
        out = [(z + (deep / 2 if i % 2 else -deep / 2), y0 + pitch * (g + i / 2)) for i in range(2 * k + 1)]
        it.poly("x", out + [(q[0] - t, q[1]) for q in reversed(out)], 0, 2 * half, color)


def roman_plain() -> W:
    it = W("roman_plain_roll_motor", "Roman blind, plain", "deco")
    it.box(0, 0.024, 2 * HALF, 0.048, TOP - 0.035, 0.035, "white")
    n = 6
    pitch = (TOP - 0.03 - SILL) / n
    for i in range(n):  # soft cascading folds, each hanging a little over the next
        y = SILL + pitch * i
        side = [(0.03, y + pitch + 0.012), (0.044, y + pitch + 0.01), (0.052, y + pitch * 0.72), (0.068, y + pitch * 0.3), (0.08, y + 0.03), (0.077, y + 0.004), (0.064, y - 0.008), (0.048, y - 0.002), (0.036, y + 0.03)]
        it.poly("x", side if i else [(a, max(b, SILL)) for a, b in side if b > SILL - 0.003] + [(0.036, SILL)], 0, 2 * HALF - 0.01 - 0.003 * (i % 2), "fabric")
    it.box(0, 0.0535, 2 * HALF + 0.004, 0.011, TOP - 0.062, 0.062, "fabric")
    it.rbox(HALF - 0.045, 0.0655, 0.05, 0.014, TOP - 0.05, 0.03, "white", 0.3)
    it.led(HALF - 0.045, 0.073, TOP - 0.035)
    return blind(it, ["hobbled", "soft fold", "cascade", "linen", "shade"], colors={"fabric": "#b7a88f"}, names={"fabric": "fabric", "white": "frame"}, out=0.012)


def roman_striped() -> W:
    """Its folds travel up one behind the other, stripes and all."""
    it = W("roman_blind_striped", "Roman blind, striped", "deco")
    cream, blue = "#eee7d8", "#3f5f86"
    it.box(0, 0.02, 2 * HALF, 0.04, TOP - 0.04, 0.04, "white")
    n = 6
    pitch = (TOP - 0.02 - SILL) / n
    for i in range(n):
        y = SILL + pitch * i
        z = 0.052 - 0.004 * i
        go = {"slot": "cover", "kind": "travel", "run": [0, TOP - 0.035 - pitch - y, 0]}
        it.poly("x", [(z - 0.006, y + pitch), (z + 0.002, y + pitch), (z + 0.012, y + 0.02), (z + 0.01, y - 0.004 if i else y), (z - 0.002, y - 0.004 if i else y), (z - 0.006, y + 0.02)], 0, 2 * HALF - 0.01, cream, bind=go)
        for k, (a, h) in enumerate(((0.045, 0.05), (0.118, 0.016), (0.15, 0.05))):
            zz = z + 0.012 - 0.01 * (a + h / 2 - 0.02) / (pitch - 0.02)
            it.box(0, zz - 0.001 + 0.0003 * k, 2 * HALF - 0.007, 0.005, y + a, h, blue, bind=go)
        it.cylx(0, z + 0.008, 2 * HALF - 0.006, 0.009, y + 0.012, cream, bind=go)
    it.rbox(HALF - 0.045, 0.047, 0.05, 0.02, TOP - 0.034, 0.028, "white", 0.3)
    it.led(HALF - 0.045, 0.0575, TOP - 0.02, "cover")
    return blind(it, ["ticking stripe", "nautical", "coastal", "fold-up", "shade"], slots=[BLIND], roles={"fabric": {cream}, "accent": {blue}}, names={"fabric": "fabric", "accent": "second", "white": "frame"}, out=0.014)


def cassette(it: W, half: float, top: float, h: float, d: float, color: str, slot: str = "status", ends: str | None = None, **kw) -> None:
    """A rounded box for the roller, with end caps and the motor's light."""
    side = [(0.0, top - h), (0.0, top), (d * 0.62, top), (d * 0.85, top - h * 0.1), (d, top - h * 0.32), (d, top - h * 0.86), (d * 0.9, top - h)]
    it.poly("x", side, 0, 2 * half - 0.024, color, **kw)
    big = [(a if a < 0.001 else a + 0.002, b + (0.002 if b > top - h / 2 else -0.002)) for a, b in side]
    for s in (-1, 1):
        it.poly("x", big, s * (half - 0.006), 0.0125, ends or color, **kw)
    it.led(half - 0.05, d, top - h * 0.6, slot)


def day_night() -> W:
    """Dense and sheer bands in turn; each pair of bands travels up into the box."""
    it = W("day_night_blind_banded", "Day-and-night blind with sheer and dense bands", "deco")
    dense = "#5f676e"
    cassette(it, HALF, TOP, 0.095, 0.085, "white", "cover")
    y1, n = TOP - 0.09, 11
    pitch = (y1 - SILL - 0.02) / n
    for i in range(n):
        y = SILL + 0.02 + pitch * i
        go = {"slot": "cover", "kind": "travel", "run": [0, TOP - 0.004 - pitch - y, -0.0012 * i]}
        it.box(0, 0.056, 2 * HALF - 0.05, 0.006, y, pitch * 0.56, dense, bind=go)
        it.box(0, 0.055, 2 * HALF - 0.052, 0.003, y + pitch * 0.55, pitch * 0.46, "glass", bind=go)
        if not i:
            it.rbox(0, 0.056, 2 * HALF - 0.045, 0.022, y - 0.022, 0.026, "white", 0.45, bind=go)
    return blind(it, ["zebra blind", "vision blind", "duo roller", "double roller", "shade"], slots=[BLIND], colors={"glass": "#f4f3ee"}, roles={"fabric": {dense}}, names={"fabric": "fabric", "white": "frame", "glass": "second"})


def side_channels() -> W:
    it = W("roller_side_channels_roll_motor", "Roller blind with side channels", "deco")
    grey, cloth = "#5b6168", "#c4b49a"
    for s in (-1, 1):
        x = s * (HALF - 0.004)
        it.box(x, 0.006, 0.05, 0.012, SILL, TOP - 0.1 - SILL, grey)
        it.box(x, 0.05, 0.05, 0.012, SILL, TOP - 0.1 - SILL, grey)
        it.box(x + s * 0.019, 0.028, 0.012, 0.034, SILL, TOP - 0.1 - SILL, grey)
        it.rbox(s * (HALF + 0.012), 0.045, 0.014, 0.09, TOP - 0.105, 0.105, grey, 0.2)
        it.cylx(s * (HALF + 0.0215), 0.047, 0.006, 0.04, TOP - 0.052, STEEL)
    it.cylx(0, 0.047, 2 * HALF + 0.012, 0.074, TOP - 0.052, cloth)
    it.cylx(HALF - 0.006, 0.047, 0.02, 0.079, TOP - 0.052, grey)
    it.cylx(-HALF + 0.006, 0.047, 0.02, 0.079, TOP - 0.052, grey)
    it.box(0, 0.028, 2 * HALF - 0.02, 0.005, SILL + 0.01, TOP - 0.05 - SILL, "fabric")
    it.rbox(0, 0.028, 2 * HALF - 0.062, 0.02, SILL + 0.002, 0.034, "fabric", 0.4)
    it.box(0, 0.028, 2 * HALF - 0.056, 0.03, SILL - 0.014, 0.014, grey)  # the sill channel
    it.led(HALF + 0.012, 0.091, TOP - 0.05)
    return blind(it, ["guided", "blackout", "bedroom", "u-channel", "shade"], colors={"fabric": cloth}, roles={"metal": {grey}, "fabric": {cloth}}, names={"fabric": "fabric", "metal": "frame"}, out=0.016)


def blackout_cassette() -> W:
    it = W("blackout_cassette_roll_motor", "Blackout blind in a cassette", "deco")
    cassette(it, HALF, TOP, 0.11, 0.1, "white")
    it.box(0, 0.1005, 2 * HALF - 0.12, 0.005, TOP - 0.052, 0.006, STEEL)
    it.box(0, 0.05, 2 * HALF - 0.05, 0.006, SILL + 0.02, TOP - 0.1 - SILL - 0.02, "fabric")
    it.rbox(0, 0.05, 2 * HALF - 0.044, 0.026, SILL, 0.04, "fabric", 0.45)
    for s in (-1, 1):  # guide wires with their feet on the sill
        it.cyl(s * (HALF - 0.012), 0.05, 0.004, 0.004, SILL + 0.004, TOP - 0.105 - SILL, STEEL)
        it.rbox(s * (HALF - 0.012), 0.029, 0.02, 0.058, SILL - 0.008, 0.016, "white", 0.3)
    return blind(it, ["dark", "bedroom", "night", "guide wires", "shade"], room=["bedroom", "nursery", "kids", "cinema"], colors={"fabric": "#2f3e57"}, roles={"metal": {STEEL}}, names={"fabric": "fabric", "white": "case", "metal": "metal"})


def vertical(item_id: str, name: str, half: float, top: float, y0: float, n: int, turn: float, wide: float, curved: bool, colour: str, tags: list[str]) -> W:
    it = W(item_id, name, "deco")
    z = 0.075
    it.rbox(0, z, 2 * half, 0.046, top - 0.036, 0.036, "white", 0.2)
    for x in (-half * 0.7, 0, half * 0.7):
        it.box(x, 0.028, 0.03, 0.056, top - 0.03, 0.006, "white")
        it.box(x, 0.003, 0.03, 0.006, top - 0.05, 0.044, "white")
    it.rbox(half + 0.018, z, 0.04, 0.052, top - 0.044, 0.048, "white", 0.25)
    it.led(half + 0.018, z + 0.027, top - 0.02)
    step = (2 * half - 0.03) / n
    for i in range(n):
        x = -half + 0.015 + step * (i + 0.5)
        if curved:
            c, s = math.cos(math.radians(turn)), math.sin(math.radians(turn))
            line = [(wide * (k / 6 - 0.5), 0.011 * (1 - (k / 3 - 1) ** 2)) for k in range(7)]
            pts = [(a, b) for a, b in line] + [(a, b - 0.004) for a, b in reversed(line)]
            it.poly("y", [(x + a * c + b * s, z - a * s + b * c) for a, b in pts], y0, top - 0.06 - y0, "fabric")
        else:
            it.box(x, z, wide, 0.003, y0, top - 0.06 - y0, "fabric", rot=turn)
            it.box(x, z, wide * 0.94, 0.0075, y0 + 0.004, 0.036, "fabric", rot=turn)  # the weight in the hem
        it.box(x, z, 0.018, 0.012, top - 0.066, 0.034, "fabric")
    it.plan = [("rect", 0, z, 2 * half, 0.045, False)]
    for i in range(min(n, 38)):
        x = -half + 0.015 + step * (i + 0.5)
        a = math.radians(turn)
        it.plan.append(("line", x - wide / 2 * math.cos(a), z + wide / 2 * math.sin(a), x + wide / 2 * math.cos(a), z - wide / 2 * math.sin(a)))
    return blind(it, tags, room=["living", "office", "conservatory", "study"], colors={"fabric": colour}, names={"fabric": "fabric", "white": "frame"})


def vertical_wide() -> W:
    return vertical("vertical_wide_curtain_motor", "Vertical blind, wide", 0.95, 2.36, 0.86, 17, 24, 0.127, False, "#a9b7bd", ["louvre", "vane", "office", "slats", "shade"])


def vertical_patio() -> W:
    return vertical("vertical_patio_curtain_motor", "Vertical blind for a patio door", 1.22, 2.3, 0.02, 25, 38, 0.108, True, "#e2dccf", ["louvre", "vane", "sliding door", "french doors", "slats"])


def tilted(z: float, y: float, wide: float, angle: float, t: float, bulge: float = 0.0) -> list[tuple[float, float]]:
    """A slat from the side, its front edge down."""
    c, s = math.cos(math.radians(angle)), math.sin(math.radians(angle))
    line = [(-0.5, 0.0), (0.0, bulge), (0.5, 0.0)] if bulge else [(-0.5, 0.0), (0.5, 0.0)]
    pts = [(wide * a, b + t / 2) for a, b in line] + [(wide * a, b - t / 2) for a, b in reversed(line)]
    return [(z + a * c + b * s, y - a * s + b * c) for a, b in pts]


def venetian_wood() -> W:
    """Every slat turns with the blind's cover."""
    it = W("venetian_blind_wood_tapes", "Wooden venetian blind with tapes", "deco")
    wood, dark, tape = "#a87447", "#8f5f38", "#e6dcc8"
    z, n = 0.045, 23
    it.box(0, 0.036, 2 * HALF - 0.03, 0.068, TOP - 0.058, 0.05, "white")
    it.rbox(0, 0.078, 2 * HALF + 0.01, 0.014, TOP - 0.078, 0.078, dark, 0.2)
    for s in (-1, 1):
        it.box(s * (HALF - 0.002), 0.0365, 0.012, 0.07, TOP - 0.077, 0.075, dark)
    y1 = TOP - 0.1
    pitch = (y1 - SILL - 0.03) / (n - 1) - 0.0008
    for i in range(n):
        it.poly("x", tilted(z, y1 - pitch * i, 0.05, 52, 0.0035), 0, 2 * HALF - 0.03, wood, bind={"slot": "cover", "kind": "tilt", "piece": i + 1, "amount": 52})
    it.rbox(0, z, 2 * HALF - 0.03, 0.05, SILL, 0.02, dark, 0.25)
    for x in (-0.4, 0, 0.4):
        for zz in (z - 0.0275, z + 0.0275):
            it.box(x, zz, 0.038, 0.002, SILL + 0.002, TOP - 0.06 - SILL, tape)
        it.cyl(x, z, 0.004, 0.004, SILL + 0.01, TOP - 0.06 - SILL, tape)
    it.led(HALF - 0.04, 0.086, TOP - 0.04, "cover")
    return blind(it, ["slatted", "louvre", "50 mm slats", "ladder tape", "shutter look"], slots=[{"id": "cover", "name": {"en": "Slats"}, "domains": COVER}], roles={"wood": {wood, dark}, "fabric": {tape}}, names={"wood": "wood", "fabric": "fabric", "white": "frame"}, out=0.015)


def venetian_slim() -> W:
    it = W("venetian_slim_roll_motor", "Aluminium venetian blind, slim", "deco")
    z, n = 0.022, 47
    it.rbox(0, z, 2 * HALF, 0.034, TOP - 0.03, 0.03, "white", 0.15)
    pitch = (TOP - 0.05 - SILL - 0.02) / n
    for i in range(n):
        it.poly("x", tilted(z, SILL + 0.03 + pitch * (i + 0.4), 0.032, 44, 0.0022, 0.003), 0, 2 * HALF - 0.012, "fabric")
    it.rbox(0, z, 2 * HALF - 0.01, 0.024, SILL, 0.018, "fabric", 0.3)
    for x in (-0.45, 0, 0.45):
        it.box(x, z + 0.0128, 0.0035, 0.004, SILL + 0.008, TOP - 0.025 - SILL, "fabric")
    it.cyl(-HALF + 0.07, z + 0.024, 0.008, 0.008, 1.55, TOP - 0.028 - 1.55, "glass")  # the turning wand
    it.box(-HALF + 0.07, z + 0.019, 0.01, 0.014, TOP - 0.034, 0.01, "white")
    it.led(HALF - 0.05, z + 0.017, TOP - 0.015)
    return blind(it, ["slatted", "metal blind", "25 mm slats", "office", "kitchen"], room=["office", "kitchen", "bath", "living", "study"], colors={"fabric": "#b4bcc2"}, names={"fabric": "main", "white": "frame"}, out=0.036, feet=(HALF - 0.12, TOP - 0.026, 0.02, 0.044, "white"))


def pleated_free() -> W:
    it = W("pleated_top_down_roll_motor", "Pleated blind, top-down bottom-up", "deco")
    z, mid = 0.03, TOP - 0.054
    it.rbox(0, z, 2 * HALF, 0.04, TOP - 0.03, 0.03, "white", 0.2)
    pleats(it, HALF - 0.008, SILL + 0.022, mid, z, 0.042, 40)
    it.rbox(0, z, 2 * HALF - 0.004, 0.038, mid - 0.002, 0.0225, "white", 0.3)
    it.rbox(0, z, 2 * HALF - 0.004, 0.038, SILL, 0.024, "fabric", 0.3)
    for x in (-0.09, 0.09):
        it.rbox(x, z + 0.0215, 0.05, 0.008, mid + 0.003, 0.011, STEEL, 0.4)
    it.led(HALF - 0.05, z + 0.02, TOP - 0.015)
    return blind(it, ["plisse", "privacy", "two-way", "accordion", "shade"], room=["bath", "bedroom", "living", "kitchen", "office"], colors={"fabric": "#8fa9ad"}, names={"fabric": "fabric", "white": "frame"}, out=0.036, feet=(HALF - 0.12, TOP - 0.026, 0.02, 0.05, "white"))


def honeycomb() -> W:
    it = W("honeycomb_roll_motor", "Honeycomb blind", "deco")
    z, n = 0.034, 26
    it.rbox(0, z, 2 * HALF, 0.056, TOP - 0.045, 0.045, "white", 0.25)
    y0, y1 = SILL + 0.024, TOP - 0.043
    p = (y1 - y0) / n
    for i in range(n):  # one cell each, open at the ends in the real thing
        y = y0 + p * i
        it.poly("x", [(z - 0.007, y), (z + 0.007, y), (z + 0.024, y + p * 0.32), (z + 0.024, y + p * 0.68), (z + 0.007, y + p), (z - 0.007, y + p), (z - 0.024, y + p * 0.68), (z - 0.024, y + p * 0.32)], 0, 2 * HALF - 0.016, "fabric")
    it.rbox(0, z, 2 * HALF - 0.01, 0.05, SILL, 0.026, "fabric", 0.35)
    it.led(HALF - 0.05, z + 0.028, TOP - 0.022)
    it.rbox(HALF - 0.11, z + 0.027, 0.05, 0.006, TOP - 0.028, 0.012, STEEL, 0.4)
    return blind(it, ["cellular", "insulating", "energy saving", "shade"], colors={"fabric": "#d9cdb8"}, names={"fabric": "fabric", "white": "frame"}, out=0.032, feet=(HALF - 0.12, TOP - 0.026, 0.02, 0.042, "white"))


def bamboo() -> W:
    it = W("bamboo_roll_up_roll_motor", "Bamboo roll-up blind", "deco")
    z, low = 0.05, 1.42
    it.box(0, 0.026, 2 * HALF, 0.052, TOP - 0.03, 0.03, "#8b6a3f")
    r = random.Random("bamboo")
    n = 27
    p = (TOP - 0.028 - low) / n
    for i in range(n):  # split canes
        it.rbox(r.uniform(-0.004, 0.004), z + r.uniform(-0.0015, 0.0015), 2 * HALF - 0.02 - r.uniform(0, 0.012), 0.008, low + p * i, p * r.uniform(0.82, 0.93), "fabric", 0.4)
    for x in (-0.5, -0.18, 0.18, 0.5):
        for dz in (-0.0042, 0.0042):
            it.box(x, z + dz, 0.007, 0.0035, low - 0.03, TOP - 0.02 - low + 0.02, "fabric")
    ring = [(z + (0.05 - 0.004 * k / 20) * math.cos(math.radians(18 * k)), low - 0.036 + (0.05 - 0.004 * k / 20) * math.sin(math.radians(18 * k))) for k in range(20)]
    it.poly("x", ring, 0, 2 * HALF - 0.026, "fabric")
    ring = [(z + 0.028 * math.cos(math.radians(30 * k)), low - 0.034 + 0.028 * math.sin(math.radians(30 * k))) for k in range(12)]
    it.poly("x", ring, 0, 2 * HALF - 0.012, "fabric")
    ring = [(z + 0.012 * math.cos(math.radians(45 * k)), low - 0.034 + 0.012 * math.sin(math.radians(45 * k))) for k in range(8)]
    it.poly("x", ring, 0, 2 * HALF - 0.002, "fabric")
    for x in (HALF - 0.075, HALF - 0.06):  # the cord down to its cleat
        it.cyl(x, 0.062, 0.004, 0.004, 1.2, TOP - 0.02 - 1.2, CORD)
    it.lathe(HALF - 0.0675, 0.062, 0.024, 0.024, 1.15, 0.055, "#8b6a3f", [[0, 0], [0.8, 0], [1, 0.3], [0.5, 1], [0, 1]])
    it.led(-HALF + 0.05, 0.053, TOP - 0.015)
    return blind(it, ["cane", "natural", "tropical", "boho", "reed"], room=["conservatory", "living", "terrace", "kitchen", "balcony"], colors={"fabric": "#c79d5e"}, roles={"wood": {"#8b6a3f"}}, names={"fabric": "main", "wood": "wood"})


def paper() -> W:
    it = W("paper_blind_pleated", "Pleated paper blind with clips", "deco")
    white, peg = "#f7f5ee", "#4f86a8"
    z, low = 0.028, 1.42
    it.box(0, 0.006, 1.2, 0.012, TOP - 0.03, 0.03, "#e4e0d4")  # the sticky strip along the top
    n = 18
    r = random.Random("paper")
    out = []
    p = (TOP - 0.008 - low) / n
    for i in range(2 * n + 1):
        out.append((z + (0.02 if i % 2 else -0.018), low + p * i / 2))
    for g in range(0, 2 * n, 10):
        part = out[g : g + 11]
        it.poly("x", part + [(a - 0.003, b) for a, b in reversed(part)], 0, 1.18, white)
    for i in range(7):  # the pleats gathered below, held up by two clips
        it.poly("x", [(z - 0.02, low - 0.008 * i), (z + 0.024 + r.uniform(-0.003, 0.003), low - 0.008 * i - 0.003), (z + 0.024, low - 0.008 * i - 0.006), (z - 0.02, low - 0.008 * i - 0.0075)], r.uniform(-0.002, 0.002), 1.18, white)
    for x in (-0.33, 0.33):
        it.rbox(x, z + 0.027, 0.03, 0.012, low - 0.075, 0.12, peg, 0.3)
        it.rbox(x, z + 0.012, 0.03, 0.03, low - 0.069, 0.014, peg, 0.3)
        it.cylx(x, z + 0.035, 0.034, 0.012, low - 0.012, STEEL)
    return blind(it, ["temporary", "accordion", "stick-on", "no drill", "moving in"], motor=False, roles={"fabric": {white}, "accent": {peg}}, names={"fabric": "main", "accent": "second"}, out=0.034)


def japanese() -> W:
    """Flat panels that slide one behind the other to the left."""
    it = W("japanese_panel_screens", "Japanese panel screens", "deco")
    plain, reed, rail = "#ece5d6", "#7f7a5c", "#4a3b30"
    half, top, z0 = 1.15, 2.36, 0.03
    it.box(0, z0 + 0.027, 2 * half, 0.09, top, 0.028, "white")
    for i in range(3):
        it.box(0, z0 + 0.0005 + 0.018 * i + 0.009, 2 * half - 0.01, 0.003, top - 0.001, 0.004, BLACK)
    for x in (-0.8, 0.8):
        it.box(x, 0.006, 0.04, 0.012, top, 0.0285, "white")
    n, w = 4, 0.6
    gap = (2 * half - w) / (n - 1)
    for i in range(n):
        x, z = -half + w / 2 + gap * i, z0 + 0.018 * i
        go = {"slot": "cover", "kind": "slide", "to": "left", "amount": round(gap * i / (2 * half), 4)} if i else None
        kw = {"bind": go} if go else {}
        it.box(x, z, w, 0.004, 0.05, top - 0.06, reed if i % 2 else plain, **kw)
        it.box(x, z, w + 0.002, 0.009, top - 0.034, 0.036, rail, **kw)
        it.box(x, z, w + 0.002, 0.009, 0.03, 0.026, rail, **kw)
        for y in ((0.55, 0.62, 1.7) if i % 2 == 0 else (0.35, 1.2, 1.27, 1.34, 2.0)):  # woven lines
            it.box(x, z + 0.0005, w + 0.001, 0.005, y, 0.012, reed if i % 2 == 0 else plain, **kw)
    it.cyl(half - 0.03, z0 + 0.062, 0.008, 0.008, 1.1, top - 1.1, STEEL, bind={"slot": "cover", "kind": "slide", "to": "left", "amount": round(gap * 3 / (2 * half), 4)})
    it.led(half - 0.05, z0 + 0.072, top + 0.014, "cover")
    it.plan = [("rect", 0, z0 + 0.027, 2 * half, 0.09, False)] + [("line", -half + gap * i, z0 + 0.018 * i, -half + gap * i + w, z0 + 0.018 * i) for i in range(n)]
    return blind(it, ["sliding panels", "panel track", "shoji", "room divider", "patio"], slots=[{"id": "cover", "name": {"en": "Panels"}, "domains": COVER}], roles={"fabric": {plain}, "accent": {reed}, "wood": {rail}}, names={"fabric": "fabric", "accent": "second", "wood": "wood", "white": "frame"}, out=0.014)


def woven_wood() -> W:
    """Reeds and flat slats in two browns; the sections travel up one behind the other."""
    it = W("woven_wood_blind", "Woven wood blind", "deco")
    base, reed, slat, thread = "#7a5736", "#c09a66", "#94693f", "#4a3526"
    it.box(0, 0.018, 2 * HALF, 0.036, TOP - 0.03, 0.03, "#5d4430")
    n = 5
    p = (TOP - 0.03 - SILL) / n
    for i in range(n):
        y, z = SILL + p * i, 0.05 - 0.0035 * i
        go = {"slot": "cover", "kind": "travel", "run": [0, TOP - 0.02 - p - y, 0]}
        it.poly("x", [(z - 0.004, y + p + 0.004), (z + 0.003, y + p + 0.004), (z + 0.013, y + 0.018), (z + 0.009, y), (z, y), (z - 0.004, y + 0.02)], 0, 2 * HALF - 0.014, base, bind=go)
        for u, h, c, deep in ((0.022, 0.016, reed, 0.012), (0.05, 0.05, slat, 0.006), (0.112, 0.012, reed, 0.012), (0.136, 0.012, reed, 0.012), (0.162, 0.05, slat, 0.006), (0.224, 0.016, reed, 0.012)):
            zz = z + 0.013 - 0.01 * (u + h / 2 - 0.018) / (p - 0.018)
            it.rbox(0, zz, 2 * HALF - 0.01, deep, y + u, h, c, 0.4, bind=go)
        for x in (-0.42, 0, 0.42):
            it.poly("x", [(z + 0.004, y + p), (z + 0.0105, y + p), (z + 0.0205, y + 0.012), (z + 0.01, y + 0.012)], x, 0.014, thread, bind=go)
    it.box(0, 0.069, 2 * HALF + 0.004, 0.008, TOP - 0.15, 0.15, base)  # the valance
    for s in (-1, 1):
        it.box(s * (HALF - 0.006), 0.05, 0.016, 0.031, TOP - 0.14, 0.139, base)
    for u, h, c in ((0.012, 0.012, reed), (0.036, 0.04, slat), (0.088, 0.012, reed), (0.112, 0.026, slat)):
        it.rbox(0, 0.074, 2 * HALF + 0.006, 0.01, TOP - 0.15 + u, h, c, 0.4)
    it.led(HALF - 0.05, 0.079, TOP - 0.026, "cover")
    return blind(it, ["bamboo shade", "natural weave", "matchstick", "grasscloth", "rattan"], room=["living", "bedroom", "dining", "conservatory"], slots=[BLIND], roles={"wood": {base, slat, "#5d4430"}, "accent": {reed}}, names={"wood": "wood", "accent": "second"}, out=0.01)


def clip_on() -> W:
    it = W("clip_on_tilt_window_roll_motor", "Pleated blind clipped to a tilt window", "deco")
    half, y0, y1, f = 0.45, 0.95, 2.2, 0.075
    for s in (-1, 1):
        it.box(s * (half - f / 2), 0.03, f, 0.06, y0, y1 - y0, "white")
        it.box(s * (half - f - 0.004), 0.034, 0.012, 0.04, y0 + f, y1 - y0 - 2 * f, "#d3d5d4")
    for y in (y0, y1 - f):
        it.box(0, 0.03, 2 * (half - f), 0.0595, y, f, "white")
    it.box(0, 0.02, 2 * (half - f), 0.008, y0 + f - 0.002, y1 - y0 - 2 * f + 0.004, "glass")
    it.rbox(half - f / 2, 0.063, 0.03, 0.008, 1.5, 0.07, STEEL, 0.3)  # the window handle
    it.cylz(half - f / 2, 0.078, 0.03, 0.017, 1.535, STEEL)
    it.rbox(half - f / 2, 0.094, 0.02, 0.012, 1.41, 0.135, STEEL, 0.4)
    z, w = 0.082, half - 0.055
    it.rbox(-0.03, z, 2 * w - 0.03, 0.026, y1 - 0.055, 0.024, "#e9e9e6", 0.25)
    pleats(it, w - 0.02, 1.27, y1 - 0.054, z, 0.022, 35, 5)
    it.p("rbox", 0, z, 2 * w - 0.036, 0.026, 1.25, 0.022, "fabric", round=0.3)
    for s in (-1, 1):  # hooks over the top and the bottom of the sash, with the cords between them
        x = s * (w - 0.06)
        it.box(x, 0.0345, 0.024, 0.073, y1, 0.003, STEEL)
        it.box(x, 0.0695, 0.024, 0.003, y1 - 0.035, 0.0375, STEEL)
        it.box(x, -0.0005, 0.024, 0.003, y1 - 0.02, 0.0225, STEEL)
        it.rbox(x, z - 0.004, 0.03, 0.028, y1 - 0.034, 0.012, STEEL, 0.3)
        it.cyl(x, z, 0.003, 0.003, y0 + 0.03, 1.26 - y0 - 0.03, STEEL)
        it.rbox(x, 0.074, 0.028, 0.032, y0 + 0.012, 0.022, STEEL, 0.3)
    it.led(w - 0.09, z + 0.013, y1 - 0.043)
    return blind(it, ["no drill", "tilt and turn", "plisse", "rental", "clamp"], room=["bedroom", "kitchen", "bath", "office", "living"], colors={"fabric": "#c98f6b"}, roles={"metal": {STEEL}, "white": {"#e9e9e6", "#d3d5d4"}}, names={"fabric": "fabric", "white": "frame", "metal": "metal", "glass": "windows"}, out=0.022)


def skylight() -> W:
    """A cloth between rails on a slope: its bottom edge is by the wall, its box hangs up in the room."""
    it = W("roof_window_rails_blind", "Roof window blind with side rails", "deco")
    half, a, b = 0.45, (0.03, 1.0), (0.93, 1.9)  # (z, y) of the slope's low and high end
    k = math.sqrt(0.5)

    def at(s: float, up: float) -> tuple[float, float]:  # along the slope, off it towards the room
        return a[0] + s * k + up * k, a[1] + s * k - up * k

    n = math.dist(a, b)
    alu = "#c6cacd"
    for s in (-1, 1):
        x = s * (half + 0.012)
        it.poly("x", [at(0, -0.012), at(n, -0.012), at(n, 0.03), at(0, 0.03)], x + s * 0.012, 0.012, alu)
        it.poly("x", [at(0, 0.02), at(n, 0.02), at(n, 0.0305), at(0, 0.0305)], x - s * 0.006, 0.036, alu)
        it.poly("x", [at(0, -0.0125), at(n, -0.0125), at(n, -0.002), at(0, -0.002)], x - s * 0.006, 0.036, alu)
    it.poly("x", [at(n - 0.02, -0.013), at(n - 0.02, 0.05), at(n, 0.064), at(n + 0.06, 0.064), at(n + 0.075, 0.05), at(n + 0.075, -0.013)], 0, 2 * half + 0.05, alu)
    it.poly("x", [at(-0.02, -0.013), at(-0.02, 0.026), at(0.012, 0.026), at(0.012, -0.013)], 0, 2 * half + 0.049, alu)
    p, q = at(0.0, 0.009), at(n - 0.01, 0.009)
    it.loft(0, p[0], 2 * half, 0.008, p[1], q[1] - p[1], "fabric", tx=0, tz=q[0], tw=2 * half, td=0.008)
    for e in (0.045, 0.06):  # the hand grip on the lower edge
        g, h = at(e, 0.021), at(e + 0.008, 0.021)
        it.poly("x", [at(e, 0.012), at(e + 0.01, 0.012), h, g], 0, 0.3 if e < 0.05 else 0.26, "#aab0b4")
    c = at(n + 0.03, 0.064)
    it.led(half - 0.06, c[0], c[1], "status", 0.012)
    it.plan = [("rect", 0, 0.5, 2 * half + 0.06, 1.0, False)] + [("line", -half, 0.1 + 0.2 * i, half, 0.1 + 0.2 * i) for i in range(5)]
    return blind(it, ["roof window", "loft", "attic", "blackout", "sloped ceiling"], room=["loft", "bedroom", "bath", "office", "kids"], colors={"fabric": "#40577a"}, roles={"metal": {alu, "#aab0b4"}}, names={"fabric": "fabric", "metal": "frame"})


def sunburst() -> W:
    it = W("arched_sunburst_blind", "Sunburst blind for an arched window", "deco")
    c, shade = "#efe6d3", "#d8cbb2"
    r, y0, z = 0.6, 1.75, 0.03
    n = 30
    for i in range(n):  # pleats that fan out from the middle of the sill
        a, b = (math.radians(180 * (i + e) / n) for e in (-0.02, 1.02))
        a, b = max(a, 0), min(b, math.pi)
        it.poly("z", [(0.05 * math.cos(a), y0 + 0.012 + 0.05 * math.sin(a)), (r * math.cos(a), y0 + 0.012 + r * math.sin(a)), (r * math.cos(b), y0 + 0.012 + r * math.sin(b)), (0.05 * math.cos(b), y0 + 0.012 + 0.05 * math.sin(b))], z + (0.009 if i % 2 else 0), 0.014, c if i % 2 else shade)
    for a0 in (0, 90):
        it.poly("z", arc(0, y0 + 0.012, r + 0.026, r - 0.006, a0, a0 + 90, 11), 0.028, 0.056, "white")
    it.box(0, 0.0275, 2 * r + 0.052, 0.055, y0 - 0.012, 0.026, "white")
    it.poly("z", arc(0, y0 + 0.012, 0.085, 0.001, 0, 180, 10), z + 0.0165, 0.018, "white")
    it.cylz(0, z + 0.027, 0.01, 0.03, y0 + 0.042, STEEL)
    it.plan = [("rect", 0, 0.028, 2 * r + 0.05, 0.056, False), ("line", -r, 0.035, r, 0.035)]
    return blind(it, ["fan", "half-moon", "half round", "pleated", "round top"], motor=False, room=["living", "hall", "landing", "bedroom"], roles={"fabric": {c, shade}}, names={"fabric": "fabric", "white": "frame"}, out=0.018)


def projector_room() -> W:
    it = W("cinema_blackout_roll_motor", "Projector-room blackout blind, wide", "deco")
    half, top, y0 = 1.25, 2.36, 0.02
    black = "#26282c"
    cassette(it, half, top, 0.15, 0.14, black)
    it.box(0, 0.1405, 2 * half - 0.2, 0.005, top - 0.075, 0.005, "#8a6d3b")
    for s in (-1, 1):  # deep channels with a brush edge
        it.box(s * (half - 0.045), 0.045, 0.09, 0.09, y0, top - 0.151 - y0, black)
        it.box(s * (half - 0.0935), 0.045, 0.007, 0.03, y0 + 0.006, top - 0.158 - y0, "#4a4d52")
    it.box(0, 0.045, 2 * half - 0.16, 0.007, y0 + 0.03, top - 0.15 - y0 - 0.03 + 0.004, "fabric")
    for y in (0.75, 1.45):  # welded seams
        it.box(0, 0.045, 2 * half - 0.17, 0.01, y, 0.018, "fabric")
    it.rbox(0, 0.045, 2 * half - 0.19, 0.036, y0, 0.055, "fabric", 0.35)
    for s in (-1, 1):
        it.cylz(s * (half - 0.03), 0.0915, 0.004, 0.012, top - 0.3, STEEL)
        it.cylz(s * (half - 0.03), 0.0915, 0.004, 0.012, y0 + 0.2, STEEL)
    return blind(it, ["home cinema", "theatre", "light-tight", "media room", "dark"], room=["cinema", "living", "games", "loft"], colors={"fabric": "#4b2f3a"}, roles={"body": {black}, "accent": {"#8a6d3b"}}, names={"fabric": "fabric", "body": "case", "accent": "trim"})


def solar_blind() -> W:
    it = W("solar_battery_roll_motor", "Battery motor blind with a solar strip", "deco")
    cells, line = "#1d2f52", "#8fa3c0"
    z, y = 0.04, TOP - 0.045
    for s in (-1, 1):
        it.rbox(s * (HALF + 0.004), 0.036, 0.012, 0.072, y - 0.04, 0.08, "white", 0.2)
    it.cylx(-0.008, z, 2 * HALF - 0.006, 0.058, y, "#e4ded0")
    it.cylx(HALF - 0.04, z, 0.075, 0.064, y, "white")  # the motor's head with its socket and light
    it.led(HALF - 0.055, z + 0.031, y + 0.006)
    it.rbox(HALF - 0.032, z + 0.0315, 0.012, 0.004, y - 0.004, 0.006, BLACK, 0.4)
    it.box(0, 0.015, 2 * HALF - 0.05, 0.005, SILL + 0.015, y - 0.0 - SILL, "fabric")
    it.rbox(0, 0.015, 2 * HALF - 0.044, 0.02, SILL, 0.03, "fabric", 0.4)
    # the strip of solar cells stands beside the blind and feeds the battery
    x = HALF + 0.075
    it.rbox(x, 0.008, 0.062, 0.012, 1.48, 0.66, "#e9ebec", 0.3)
    for i in range(6):
        it.box(x, 0.0142, 0.05, 0.003, 1.49 + 0.107 * i, 0.103, cells)
    for i in range(6):
        it.box(x, 0.0149, 0.002, 0.0026, 1.49 + 0.107 * i, 0.103, line)
    it.cyl(x, 0.012, 0.005, 0.005, 2.135, y - 2.135, BLACK)
    it.cylx((x + HALF + 0.008) / 2, 0.012, x - HALF - 0.005, 0.005, y, BLACK)
    return blind(it, ["cordless", "rechargeable", "roller", "usb-c", "solar panel"], colors={"fabric": "#e4ded0"}, roles={"fabric": {"#e4ded0"}}, names={"fabric": "fabric", "white": "frame"}, out=0.028, stay=lambda x: x > HALF + 0.02)


def blind_items() -> list[Item]:
    return [f() for f in (roman_plain, roman_striped, day_night, side_channels, blackout_cassette, vertical_wide, vertical_patio, venetian_wood, venetian_slim, pleated_free, honeycomb, bamboo, paper, japanese, woven_wood, clip_on, skylight, sunburst, projector_room, solar_blind)]


# --------------------------------------------------------------------------------------------------- controls and film


def cord_motor() -> W:
    it = W("pull_cord_motor", "Pull-cord motor for a curtain track", "tech")
    y0, top, case = 1.0, 1.9, "#eceeed"
    it.rbox(0, 0.03, 0.075, 0.06, y0, 0.17, case, 0.18)
    it.box(0, 0.0605, 0.055, 0.003, y0 + 0.012, 0.06, "#d5d9da")
    for i, sign in enumerate((1, -1)):  # open and close keys
        yy = y0 + 0.056 - 0.028 * i
        it.poly("z", [(-0.008, yy - 0.004 * sign), (0.008, yy - 0.004 * sign), (0, yy + 0.006 * sign)], 0.0625, 0.004, BLACK)
    it.led(0.0, 0.0605, y0 + 0.088, "motor")
    turn = {"slot": "motor", "kind": "spin", "axis": "z", "amount": 40}
    it.poly("z", arc(0, y0 + 0.135, 0.031, 0.024, 90, 442, 11), 0.0605, 0.004, "#c2c7c9")  # the wheel behind its guard
    it.cylz(0, 0.063, 0.008, 0.044, y0 + 0.135, STEEL, bind=turn)
    for a in (0, 60, 120):
        it.box(0, 0.068, 0.038, 0.003, y0 + 0.133, 0.004, BLACK, bind=turn) if a == 0 else it.poly("z", bar((-0.019 * math.cos(math.radians(a)), y0 + 0.135 - 0.019 * math.sin(math.radians(a))), (0.019 * math.cos(math.radians(a)), y0 + 0.135 + 0.019 * math.sin(math.radians(a))), 0.004), 0.0676 + a / 1e5, 0.003, BLACK, bind=turn)
    for s in (-1, 1):
        it.cyl(s * 0.02, 0.045, 0.0045, 0.0045, y0 + 0.16, top - y0 - 0.16, CORD)
        it.rbox(s * 0.02, 0.045, 0.012, 0.012, y0 + 0.165, 0.012, "#c2c7c9", 0.3)
    # the end of the track above it, with the two pulleys of the cord
    it.box(-0.12, 0.045, 0.36, 0.03, top + 0.012, 0.022, "white")
    it.rbox(0.03, 0.045, 0.09, 0.04, top - 0.006, 0.045, "white", 0.25)
    it.box(-0.2, 0.0225, 0.025, 0.045, top + 0.0345, 0.004, "white")
    it.box(-0.2, 0.003, 0.025, 0.006, top + 0.004, 0.0345, "white")
    it.box(0.0, 0.0225, 0.025, 0.045, top + 0.0395, 0.004, "white")
    it.box(0.0, 0.003, 0.025, 0.006, top + 0.009, 0.0345, "white")
    for x in (-0.26, -0.21, -0.16, -0.11):
        it.box(x, 0.045, 0.006, 0.006, top - 0.002, 0.0145, "white")
    it.plan = [("rect", 0, 0.03, 0.075, 0.06, True), ("rect", -0.12, 0.045, 0.36, 0.03, False)]
    return wall(it, ["curtain motor", "cord loop", "retrofit", "drapery"], electric=True, slots=[{"id": "motor", "name": {"en": "Motor"}, "domains": ["cover", "switch", "binary_sensor", "input_boolean"]}], roles={"body": {case}}, names={"body": "case", "white": "frame"})


def curtain_robot() -> W:
    it = W("curtain_robot_rod", "Curtain robot on a rod", "tech")
    py, z, half = 2.3, 0.085, 0.5
    case, cloth = "#eef0ef", "#7d8fa0"
    it.pole(half, py, z, 0.025, BLACK, "ball", (-half + 0.03, half - 0.03))
    # the curtain it pushes, gathered to its left; everything goes along the rod together
    go = {"slot": "cover", "kind": "travel", "run": [-0.17, 0, 0]}
    end = -half + 0.06
    for i in range(7):
        x = end + 0.022 + 0.052 * i
        pack = {"slot": "cover", "kind": "travel", "run": [-(x - end) * 0.45, 0, 0]}
        front = i % 2 == 0
        it.fold(x, z + (0.016 if front else -0.016), 0.074, 0.055, 1.72, py - 0.035, cloth, "pinch" if front else "plain", bind=pack)
        if front:
            it.poly("x", arc(z, py - 0.009, 0.027, 0.0215, 90, 442, 11), x, 0.005, BLACK, bind=pack)
    x = end + 0.42
    it.rbox(x, z, 0.05, 0.052, py - 0.155, 0.13, case, 0.3, bind=go)
    it.rbox(x, z, 0.036, 0.06, py - 0.04, 0.02, "#cfd4d6", 0.3, bind=go)
    for s in (-1, 1):  # two arms hook over the rod, a wheel in each
        xx = x + s * 0.017
        it.poly("x", arc(z, py, 0.026, 0.0175, -40, 220, 10), xx, 0.011, case, bind=go)
        it.box(xx, z + 0.019, 0.011, 0.007, py - 0.034, 0.024, case, bind=go)
        it.box(xx, z - 0.019, 0.011, 0.007, py - 0.034, 0.024, case, bind=go)
        it.cylx(xx, z, 0.013, 0.014, py - 0.0185, BLACK, bind=go)
    it.rbox(x, z + 0.0265, 0.02, 0.004, py - 0.09, 0.02, "#cfd4d6", 0.4, bind=go)
    it.rbox(x, z + 0.0255, 0.014, 0.004, py - 0.142, 0.005, BLACK, 0.4, bind=go)
    it.led(x, z + 0.0265, py - 0.055, "status", 0.006)
    it.plan = [("rect", 0, z, 2 * half, 0.025, True), ("rect", x, z, 0.05, 0.052, False), ("rect", end + 0.18, z, 0.36, 0.06, False)]
    return wall(it, ["curtain motor", "retrofit", "battery", "drapery bot", "curtain opener"], electric=True, slots=[CURTAIN, MOTOR], roles={"body": {case}, "fabric": {cloth}, "metal": {BLACK}}, names={"body": "case", "fabric": "fabric", "metal": "metal"})


def chain_motor() -> W:
    it = W("blind_chain_motor", "Motor for a blind's bead chain", "tech")
    y0, top, case = 1.05, 1.85, "#f0f1ef"
    it.rbox(0, 0.028, 0.055, 0.056, y0, 0.19, case, 0.22)
    it.rbox(0, 0.057, 0.04, 0.004, y0 + 0.02, 0.1, "#dfe3e4", 0.4)
    for i, sign in enumerate((1, -1)):
        yy = y0 + 0.094 - 0.045 * i
        it.poly("z", [(-0.007, yy - 0.004 * sign), (0.007, yy - 0.004 * sign), (0, yy + 0.005 * sign)], 0.0595, 0.003, "#7d868b")
    it.led(0, 0.0592, y0 + 0.071, "motor", 0.007)
    it.poly("z", arc(0, y0 + 0.148, 0.024, 0.0185, 90, 442, 11), 0.0565, 0.005, "#cfd4d6")
    turn = {"slot": "motor", "kind": "spin", "axis": "z", "amount": 40}
    gear = [((0.018 if i % 2 else 0.0135) * math.cos(math.radians(18 * i)), y0 + 0.148 + (0.018 if i % 2 else 0.0135) * math.sin(math.radians(18 * i))) for i in range(20)]
    it.poly("z", gear, 0.058, 0.007, "#7d868b", bind=turn)
    # bead chain: five beads to a part
    form = [[0, 0], *[q for k in range(5) for q in ([1, 0.1 + 0.2 * k], [0.4, 0.2 + 0.2 * k])], [0, 1]]
    a, b = y0 + 0.18, top + 0.03
    n = 11
    for s in (-1, 1):
        for i in range(n):
            h = (b - a) / n
            it.lathe(s * 0.0165, 0.036, 0.0066, 0.0066, a + h * i, h + 0.0006, STEEL, form)
    # the end of the roller it drives
    it.rbox(0.028, 0.036, 0.008, 0.072, top - 0.01, 0.085, "white", 0.2)
    it.cylx(0.004, 0.036, 0.042, 0.04, top + 0.032, "#dfe3e4")
    it.cylx(-0.02, 0.036, 0.006, 0.06, top + 0.032, "white")
    it.cylx(-0.14, 0.036, 0.236, 0.05, top + 0.032, "#8a98a5")
    it.rbox(-0.262, 0.036, 0.008, 0.072, top - 0.01, 0.085, "white", 0.2)
    it.box(-0.14, 0.013, 0.225, 0.004, top - 0.13, 0.165, "#8a98a5")
    it.rbox(-0.14, 0.013, 0.229, 0.014, top - 0.145, 0.02, "white", 0.4)
    it.plan = [("rect", 0, 0.028, 0.055, 0.056, True), ("rect", -0.12, 0.036, 0.29, 0.07, False)]
    return wall(it, ["roller blind motor", "retrofit", "ball chain", "blind opener"], electric=True, slots=[{"id": "motor", "name": {"en": "Motor"}, "domains": ["cover", "switch", "binary_sensor", "input_boolean"]}], roles={"body": {case}, "fabric": {"#8a98a5"}}, names={"body": "case", "fabric": "fabric", "white": "frame"})


def wind_sun() -> W:
    it = W("wind_sun_sensor", "Wind and sun sensor for awnings", "tech")
    case, grey = "#e9ebea", "#c3c8ca"
    y = 2.5
    it.rbox(0, 0.006, 0.07, 0.012, y - 0.06, 0.12, grey, 0.3)
    for s in (-1, 1):
        it.cylz(0, 0.0125, 0.004, 0.01, y + s * 0.046, STEEL)
    it.cylz(0, 0.05, 0.08, 0.026, y, grey)
    it.sphere(0, 0.09, 0.034, 0.034, y - 0.017, 0.034, grey)
    it.rbox(0, 0.145, 0.07, 0.12, y - 0.024, 0.052, case, 0.35)
    # the sun sensor under its clear dome, on the front
    it.cyl(0, 0.17, 0.042, 0.042, y + 0.026, 0.006, BLACK)
    it.box(0, 0.17, 0.018, 0.018, y + 0.031, 0.003, "#33518c")
    it.lathe(0, 0.17, 0.038, 0.038, y + 0.031, 0.019, "glass", [[0, 0], [1, 0], [0.92, 0.45], [0.6, 0.85], [0, 1]])
    # wind cups below it
    it.cyl(0, 0.145, 0.03, 0.03, y - 0.038, 0.016, grey)
    it.cyl(0, 0.145, 0.009, 0.009, y - 0.09, 0.054, STEEL)
    turn = {"slot": "wind", "kind": "spin", "axis": "y", "amount": 50}
    it.lathe(0, 0.145, 0.03, 0.03, y - 0.108, 0.034, BLACK, [[0, 0], [0.7, 0.05], [1, 0.3], [1, 0.7], [0.6, 1], [0, 1]], bind=turn)
    for i in range(3):
        a = 120 * i + 20
        c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
        it.beam((0.01 * c, y - 0.091, 0.145 + 0.01 * s), (0.07 * c, y - 0.091, 0.145 + 0.07 * s), 0.006, BLACK, bind=turn)
        # a hollow half ball that faces along the circle
        cx, cz = 0.072 * c, 0.145 + 0.072 * s
        for k, (d, back) in enumerate(((0.046, 0.0), (0.041, 0.0055), (0.03, 0.0105), (0.014, 0.0145))):
            tx, tz = cx - s * back, cz + c * back
            it.p("cyl", tx, tz, d, 0.006, y - 0.091 - d / 2, d, BLACK if k else "#17181b", axis="z", rot=a, bind=turn)
    it.led(0, 0.2055, y + 0.004, "status", 0.007)
    it.plan = [("rect", 0, 0.1, 0.06, 0.2, True), ("circle", 0, 0.145, 0.095)]
    return wall(it, ["anemometer", "awning protection", "weather", "storm", "light sensor"], room=["terrace", "garden", "balcony", "conservatory"], electric=True, family="sensor", slots=[{"id": "wind", "name": {"en": "Wind"}, "domains": ["sensor", "binary_sensor", "input_boolean"]}, {"id": "status", "kind": "status", "name": {"en": "Sensor status"}}], roles={"body": {case, grey}}, names={"body": "case"})


def frosted() -> W:
    """Milky film with etched grasses, one corner not stuck down yet."""
    it = W("frosted_window_film", "Frosted window film with etched grasses", "deco")
    y0, h, w, white = 0.95, 1.35, 1.2, "#ffffff"
    it.box(0, 0.002, w, 0.004, y0, h, "glass")
    it.box(0, 0.006, w - 0.012, 0.003, y0 + 0.006, h - 0.012, "glass")
    for s in (-1, 1):  # a fine etched border
        it.box(s * (w / 2 - 0.045), 0.008, 0.01, 0.003, y0 + 0.04, h - 0.08, white)
    it.box(0, 0.008, w - 0.1, 0.003, y0 + h - 0.05, 0.01, white)
    it.box(0, 0.008, w - 0.1, 0.003, y0 + 0.04, 0.01, white)
    r = random.Random("grass")
    for i in range(15):  # blades that bend to one side
        x = -0.5 + 0.067 * i + r.uniform(-0.015, 0.015)
        tall = r.uniform(0.35, 0.95) * (1.1 - 0.35 * abs(i - 5) / 10)
        lean = r.uniform(0.03, 0.12) * (1 if i > 4 else -1)
        if abs(x + lean) > 0.53:
            lean = -lean
        b = 0.013
        side = [(x + lean * t * t, y0 + 0.048 + tall * t, b * (1 - t) ** 0.6) for t in (0, 0.25, 0.5, 0.75, 0.93)]
        tip = (x + lean, y0 + 0.048 + tall)
        z = 0.0085 + 0.0008 * (i % 3)
        it.poly("z", [(a - q, c) for a, c, q in side] + [tip] + [(a + q, c) for a, c, q in reversed(side)], z, 0.003, white)
        if i % 2:  # a seed head: an ear of grain
            a, c = tip
            it.poly("z", [(a, c - 0.02), (a - 0.013, c + 0.02), (a - 0.01, c + 0.07), (a + 0.004, c + 0.11), (a + 0.013, c + 0.06), (a + 0.012, c + 0.015)], z + 0.0004, 0.004, white)
    it.poly("z", [(w / 2 - 0.004, y0 + 0.094), (w / 2 - 0.094, y0 + 0.004), (w / 2 - 0.075, y0 + 0.082)], 0.013, 0.007, white)
    it.plan = [("rect", 0, 0.006, w, 0.012, True)]
    return wall(it, ["privacy film", "opaque", "self-adhesive", "sticker", "milky"], room=["bath", "ensuite", "cloakroom", "hall", "office"], colors={"glass": "#fdffff"}, roles={"white": {white}}, names={"white": "second", "glass": "main"})


def stained_glass() -> W:
    it = W("stained_glass_film", "Stained-glass film panel", "deco")
    lead = "#2a2c30"
    w, h, y0 = 0.6, 1.0, 1.1
    red, pink, green, dgreen, gold, blue, sky = "#c23a3f", "#e07a7c", "#4f9a5b", "#2f7446", "#e8b64a", "#3a68a8", "#bcd8e6"
    it.box(0, 0.003, w, 0.006, y0, h, lead)
    g = 0.005

    def pane(pts: list[tuple[float, float]], color: str, z: float = 0.0065) -> None:
        """A piece of colour, a little smaller than its outline so that the lead shows."""
        cx, cy = sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts)
        size = max(math.dist(p, (cx, cy)) for p in pts)
        k = 1 - g / size
        it.poly("z", [(cx + (a - cx) * k, y0 + cy + (b - cy) * k) for a, b in pts], z, 0.005, color)

    b = 0.055  # the border: blue bars and gold corners
    for sx in (-1, 1):
        for i in range(3):
            u = b + (h - 2 * b) / 3 * i
            v = u + (h - 2 * b) / 3
            pane([(sx * w / 2, u), (sx * w / 2, v), (sx * (w / 2 - b), v), (sx * (w / 2 - b), u)], blue)
        for u in (0, h - b):
            pane([(sx * w / 2, u), (sx * w / 2, u + b), (sx * (w / 2 - b), u + b), (sx * (w / 2 - b), u)], gold)
    for u in (0, h - b):
        for sx in (-1, 1):
            pane([(0, u), (0, u + b), (sx * (w / 2 - b), u + b), (sx * (w / 2 - b), u)], blue)
    m = w / 2 - b
    for sx in (-1, 1):  # sky in four panes behind the flower
        pane([(0, b), (sx * m, b), (sx * m, 0.34), (0, 0.34)], sky)
        pane([(0, 0.34), (sx * m, 0.34), (sx * m, 0.62), (0, 0.62)], "#d5e7ee")
        pane([(0, 0.62), (sx * m, 0.62), (sx * m, h - b), (0, h - b)], sky)

    def piece(pts: list[tuple[float, float]], color: str, z: float) -> None:
        cx, cy = sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts)
        size = max(math.dist(p, (cx, cy)) for p in pts)
        it.poly("z", [(cx + (a - cx) * (1 + 0.006 / size), y0 + cy + (q - cy) * (1 + 0.006 / size)) for a, q in pts], z, 0.004, lead)
        it.poly("z", [(a, y0 + q) for a, q in pts], z + 0.0015, 0.004, color)

    piece([(-0.011, b + 0.01), (0.011, b + 0.01), (0.011, 0.6), (-0.011, 0.6)], dgreen, 0.010)
    for s in (-1, 1):
        piece([(0, 0.1), (s * 0.06, 0.16), (s * 0.13, 0.28), (s * 0.165, 0.43), (s * 0.1, 0.37), (s * 0.035, 0.26)], green if s > 0 else dgreen, 0.0115)
    piece([(0, 0.55), (-0.085, 0.59), (-0.125, 0.68), (-0.115, 0.8), (-0.06, 0.74), (0, 0.66)], red, 0.0115)
    piece([(0, 0.55), (0.085, 0.59), (0.125, 0.68), (0.115, 0.8), (0.06, 0.74), (0, 0.66)], red, 0.0115)
    piece([(0, 0.565), (-0.052, 0.64), (-0.055, 0.73), (0, 0.845), (0.055, 0.73), (0.052, 0.64)], pink, 0.0135)
    it.plan = [("rect", 0, 0.008, w, 0.016, True)]
    return wall(it, ["window sticker", "leaded light", "tulip", "leaded glass", "colourful", "privacy"], room=["hall", "bath", "landing", "living", "porch"], roles={"accent": {red}, "body": {blue}}, names={"accent": "second", "body": "main"})


def bed_canopy() -> W:
    """A sheer net from a hoop on the ceiling, open at the foot of the bed."""
    it = W("bed_canopy_net", "Bed canopy net on a hoop", "deco")
    white = "#fffdf6"
    top, ring, ground = 2.4, 2.02, 0.04
    it.lathe(0, 0, 0.09, 0.09, top - 0.025, 0.025, "white", [[0, 0], [0.7, 0], [1, 0.5], [1, 1], [0, 1]])
    it.cyl(0, 0, 0.008, 0.008, top - 0.14, 0.12, CORD)
    r0, half_w, half_d = 0.3, 0.98, 1.1
    n = 20
    for i in range(n):
        a = math.radians(90 + 27 + (360 - 54) * i / (n - 1))  # the gap is at the front
        c, s = math.cos(a), math.sin(a)
        k = 1 / max(abs(c), abs(s)) ** 0.45  # between an oval and a rectangle below
        x, z = half_w * c * min(k, 1.14) * 0.88, half_d * s * min(k, 1.14) * 0.88
        w, d = 0.05 + 0.44 * abs(s), 0.05 + 0.5 * abs(c) + (0.012 if i % 2 else 0)
        it.loft(x, z, w, d, ground, ring - ground, "glass", tx=r0 * c, tz=r0 * s, tw=0.03 + 0.075 * abs(s), td=0.02 + 0.075 * abs(c))
        if i % 2 == 0:
            it.beam((r0 * c, ring + 0.005, r0 * s), (0.012 * c, top - 0.135, 0.012 * s), 0.012, white)
    for a0 in (90, 180, 270, 360):
        it.poly("y", arc(0, 0, r0 + 0.013, r0 - 0.013, a0, a0 + 90, 8), ring - 0.012, 0.024, white)
    it.sphere(0, 0, 0.045, 0.045, top - 0.165, 0.045, white)
    for s in (-1, 1):  # the front edges, held aside with a bow
        a = math.radians(90 + s * 24)
        x, z = 0.42 * math.cos(a) * 1.35, half_d * 0.93
        it.loft(x, z, 0.12, 0.06, ground, ring - ground, "glass", tx=r0 * math.cos(a), tz=r0 * math.sin(a), tw=0.04, td=0.03)
    it.plan = [("circle", 0, 0, r0), ("rect", 0, 0, 2 * half_w * 0.95, 2 * half_d * 0.95, False)]
    return wall(it, ["mosquito net", "four poster", "princess", "tropical", "sheer"], room=["bedroom", "kids", "nursery"], colors={"glass": "#fbfaf5"}, roles={"fabric": {white}}, names={"glass": "main", "fabric": "frame", "white": "base"}, mount="ceiling")


def divider() -> W:
    it = W("room_divider_curtain_motor", "Room divider curtain, floor to ceiling", "deco")
    half, top, z = 1.5, 2.4, 0.05
    it.box(-0.04, z, 2 * half - 0.08, 0.034, top - 0.024, 0.024, BLACK)
    it.rbox(half - 0.045, z, 0.09, 0.06, top - 0.055, 0.055, BLACK, 0.25)
    it.led(half - 0.045, z + 0.03, top - 0.028)
    for s in (-1, 1):
        a, b = (-half + 0.01, -0.004) if s < 0 else (0.004, half - 0.095)
        n = 12
        for i in range(n):
            u, v = a + (b - a) * i / n, a + (b - a) * (i + 1) / n
            it.poly("y", ribbon(u, v, z, 0.046, 0.011), 0, top - 0.022, "fabric")
            it.poly("y", ribbon(u, v, z, 0.046, 0.016), 0.002, 0.09, "fabric")  # the deep hem
    it.wave(half, z, 0.09)
    return wall(it, ["partition", "studio flat", "privacy", "zoning", "drapes"], room=["living", "bedroom", "office", "loft", "kids"], electric=True, slots=[MOTOR], colors={"fabric": "#8c6f66"}, roles={"metal": {BLACK}}, names={"fabric": "fabric", "metal": "frame"}, mount=None)


def window_extra_items() -> list[Item]:
    return [f() for f in (cord_motor, curtain_robot, chain_motor, wind_sun, frosted, stained_glass, bed_canopy, divider)]
