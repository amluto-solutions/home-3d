"""Extension leads, boards, meters, cable runs and controls for the optional pack amluto.electrical: our own designs.

`lead_items()` gives 21 leads, strips, reels, adapters and chargers, `board_items()` 24 boards, meters and supply parts,
`cable_items()` 24 ducts, conduits, wall plates, thermostats and an electrician's tools. All at true sizes.

Live parts: neon rockers and lamps light with a switch, status lights follow a sensor, an old meter's disc turns while
power flows and the doors of cabinets open with a contact. The main boards have the family `consumer_unit` and the house
meters the family `meter`, so they take part in the energy flow.
"""

from __future__ import annotations

import math

from gen_garden_living import X
from gen_outdoor_living import arc, bar
from pack_builder import let_recolour

# colours
WHITE = "#eef0ef"
OFF = "#dfe2e1"
SHADE = "#c3c8ca"
PALE = "#cfd4d6"
GREY = "#8d959b"
MID = "#666d73"
DARK = "#34383d"
BLACK = "#1f2124"
HOLE = "#17181a"
CHROME = "#b9bdc2"
STEEL = "#a9b0b5"
BRASS = "#c39a45"
COPPER = "#b8693c"
GOLD = "#d0a94e"
RED = "#d23a30"
NEON = "#ff4a35"
AMBER = "#ffb02e"
GREEN = "#3fbf5f"
LED = "#4fd16f"
BLUE = "#2b66b1"
ORANGE = "#e8702a"
YELLOW = "#efbf1d"
EARTH = "#8bb52e"
BROWN = "#7a4a2c"
OAK = "#b98d5c"
OAK_DARK = "#8a6238"
LCD = "#a9bda4"
MODULE = "#c2c9cd"  # a breaker's case
PAPER = "#ddd3b4"
GLASS = "glass"

HOME = ["living", "office", "bedroom", "kitchen"]
WORK = ["garage", "workshop", "shed", "utility"]
SUPPLY = ["hall", "utility", "garage", "cellar"]
ON_OFF = ["switch", "input_boolean", "light", "binary_sensor"]
HEAT = ["climate", "switch", "binary_sensor", "input_boolean"]


def lamp(slot: str = "power", **kw) -> dict:
    return {"bind": {"slot": slot, "kind": "glow", **kw}}


def light(slot: str = "status") -> dict:
    return {"bind": {"slot": slot, "kind": "blink"}}


def on_slot(name: str = "Switch", slot: str = "power", domains: list[str] | None = None) -> dict:
    return {"id": slot, "kind": "glow", "name": {"en": name}, "domains": domains or ON_OFF}


def status_slot(name: str = "Status light", slot: str = "status") -> dict:
    return {"id": slot, "kind": "status", "name": {"en": name}}


Points = list[tuple[float, float]]


def smooth(pts: Points, count: int) -> Points:
    """`count` evenly spaced points on a smooth curve through `pts`."""
    p = [(2 * pts[0][0] - pts[1][0], 2 * pts[0][1] - pts[1][1]), *pts, (2 * pts[-1][0] - pts[-2][0], 2 * pts[-1][1] - pts[-2][1])]
    fine: Points = []
    for i in range(1, len(p) - 2):
        a, b, c, d = p[i - 1 : i + 3]
        for k in range(40):
            t = k / 40
            fine.append(tuple(0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t**3) for j in (0, 1)))  # type: ignore[arg-type]
    fine.append(pts[-1])
    along = [0.0]
    for a, b in zip(fine, fine[1:], strict=False):
        along.append(along[-1] + math.dist(a, b))
    out: Points = []
    k = 0
    for i in range(count):
        want = along[-1] * i / (count - 1)
        while k < len(along) - 2 and along[k + 1] < want:
            k += 1
        f = (want - along[k]) / max(along[k + 1] - along[k], 1e-9)
        out.append((fine[k][0] + f * (fine[k + 1][0] - fine[k][0]), fine[k][1] + f * (fine[k + 1][1] - fine[k][1])))
    return out


def ribbons(line: Points, wide: float) -> list[Points]:
    """The line as a band `wide` across, in outlines of at most 24 points that share their ends."""
    left, right = [], []
    for i, (x, y) in enumerate(line):
        a, b = line[max(i - 1, 0)], line[min(i + 1, len(line) - 1)]
        n = math.dist(a, b)
        ox, oy = -(b[1] - a[1]) / n * wide / 2, (b[0] - a[0]) / n * wide / 2
        left.append((x + ox, y + oy))
        right.append((x - ox, y - oy))
    out = []
    for i in range(0, len(line) - 1, 11):
        out.append(left[i : i + 12] + right[i : i + 12][::-1])
    return out


def ngon(r: float, n: int = 20, cx: float = 0, cy: float = 0, start: float = 0) -> Points:
    return [(cx + r * math.cos(start + 2 * math.pi * i / n), cy + r * math.sin(start + 2 * math.pi * i / n)) for i in range(n)]


def soft(w: float, h: float, r: float, n: int = 4) -> Points:
    """A rectangle with round corners, round its middle."""
    out: Points = []
    for sx, sy, a0 in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)):
        for k in range(n + 1):
            a = math.radians(a0 + 90 * k / n)
            out.append((sx * (w / 2 - r) + r * math.cos(a), sy * (h / 2 - r) + r * math.sin(a)))
    return out


class Face:
    """One side of a thing to draw on: u across, v up and `o` out of it, in metres. `turn` in quarter turns or degrees."""

    def __init__(self, it: "E", side: str, x: float, y: float, z: float, turn: float = 0) -> None:
        self.it, self.side, self.at, self.turn = it, side, (x, y, z), turn

    def move(self, u: float, v: float, o: float = 0, turn: float = 0) -> "Face":
        x, y, z = self._at(u, v, o)
        return Face(self.it, self.side, x, y, z, self.turn + turn)

    def _rot(self, u: float, v: float) -> tuple[float, float]:
        a = math.radians(self.turn)
        return u * math.cos(a) - v * math.sin(a), u * math.sin(a) + v * math.cos(a)

    def _at(self, u: float, v: float, o: float) -> tuple[float, float, float]:
        u, v = self._rot(u, v)
        x, y, z = self.at
        return {"front": (x + u, y + v, z + o), "up": (x + u, y + o, z - v), "right": (x + o, y + v, z - u), "left": (x - o, y + v, z + u)}[self.side]

    def rect(self, u: float, v: float, w: float, h: float, o: float, t: float, color: str, r: float = 0, **kw) -> None:
        if round(self.turn) % 90:
            return self.poly([(u - w / 2, v - h / 2), (u + w / 2, v - h / 2), (u + w / 2, v + h / 2), (u - w / 2, v + h / 2)], o, t, color, **kw)
        if round(self.turn) % 180:
            x, y, z = self._at(u, v, o + t / 2)
            w, h = h, w
        else:
            x, y, z = self._at(u, v, o + t / 2)
        size = {"front": (w, t, h), "up": (w, h, t)}.get(self.side, (t, w, h))
        if r:
            self.it.rbox(x, z, size[0], size[1], y - size[2] / 2, size[2], color, r, **kw)
        else:
            self.it.box(x, z, size[0], size[1], y - size[2] / 2, size[2], color, **kw)

    def poly(self, pts: Points, o: float, t: float, color: str, **kw) -> None:
        put = [self._at(u, v, o + (0 if self.side == "up" else t / 2)) for u, v in pts]
        if self.side == "front":
            self.it.poly("z", [(p[0], p[1]) for p in put], put[0][2], t, color, **kw)
        elif self.side == "up":
            self.it.poly("y", [(p[0], p[2]) for p in put], put[0][1], t, color, **kw)
        else:
            self.it.poly("x", [(p[2], p[1]) for p in put], put[0][0], t, color, **kw)

    def disc(self, u: float, v: float, dia: float, o: float, t: float, color: str, **kw) -> None:
        if dia >= 0.016:
            return self.poly(ngon(dia / 2, 20, u, v), o, t, color, **kw)
        x, y, z = self._at(u, v, o + t / 2)
        if self.side == "front":
            self.it.cylz(x, z, t, dia, y, color, **kw)
        elif self.side == "up":
            self.it.post(x, z, dia, y - t / 2, t, color, **kw)
        else:
            self.it.cylx(x, z, t, dia, y, color, **kw)

    def ring(self, u: float, v: float, r_out: float, r_in: float, o: float, t: float, color: str, **kw) -> None:
        for a in (0, 180):
            self.poly(arc(u, v, r_out, r_in, a, a + 180, 11), o, t, color, **kw)

    def bar(self, u0: float, v0: float, u1: float, v1: float, wide: float, o: float, t: float, color: str, **kw) -> None:
        self.poly(bar((u0, v0), (u1, v1), wide), o, t, color, **kw)

    def cable(self, pts: Points, dia: float, o: float, color: str, pieces: int = 1, layers: int = 2, **kw) -> None:
        """A cable along a smooth line on this face, its lowest side at `o`."""
        line = smooth(pts, 11 * pieces + 1)
        steps = {1: ((1, 0, 1),), 2: ((1, 0, 0.62), (0.62, 0.62, 0.38)), 3: ((0.62, 0, 0.25), (1, 0.25, 0.5), (0.62, 0.75, 0.25))}[layers]
        for wide, low, high in steps:
            for band in ribbons(line, dia * wide):
                self.poly(band, o + low * dia, high * dia, color, **kw)
        if self.side == "up":
            put = [self._at(u, v, 0) for u, v in line[:: 2 * pieces]] + [self._at(*line[-1], 0)]
            self.it.plan += [("line", a[0], a[2], b[0], b[2]) for a, b in zip(put, put[1:], strict=False) if math.dist(a, b) > 1e-6]

    # ---- sockets, ports and small things

    def screw(self, u: float, v: float, o: float, dia: float = 0.007, **kw) -> None:
        self.disc(u, v, dia, o, 0.0012, CHROME, **kw)

    def uk(self, u: float, v: float, o: float = 0, turn: float = 0) -> None:
        f = self.move(u, v, o, turn)
        f.rect(0, 0.012, 0.0045, 0.0085, 0, 0.001, HOLE)
        for s in (-1, 1):
            f.rect(s * 0.0111, -0.0095, 0.0072, 0.0045, 0, 0.001, HOLE)

    def round_eu(self, u: float, v: float, o: float = 0, turn: float = 0, rim: str = WHITE, well: str = SHADE, pin: bool = False) -> None:
        """A round socket: a rim, the shaded well, two holes and its earth (two clips, or the French pin)."""
        f = self.move(u, v, o, turn)
        f.disc(0, 0, 0.045, 0, 0.0025, rim)
        f.disc(0, 0, 0.039, 0.0025, 0.0012, well)
        for s in (-1, 1):
            f.disc(s * 0.0095, 0, 0.0058, 0.0037, 0.001, HOLE)
        if pin:
            f.disc(0, 0.0105, 0.005, 0.0037, 0.009, CHROME)
        else:
            for s in (-1, 1):
                f.rect(0, s * 0.0168, 0.006, 0.004, 0.0037, 0.002, CHROME)

    def us(self, u: float, v: float, o: float = 0, turn: float = 0, face: str | None = None) -> None:
        f = self.move(u, v, o, turn)
        if face:
            f.poly(soft(0.035, 0.029, 0.011), 0, 0.0015, face)
            f = f.move(0, 0, 0.0015)
        f.rect(-0.0064, 0.003, 0.0024, 0.009, 0, 0.001, HOLE)
        f.rect(0.0064, 0.003, 0.0024, 0.0072, 0, 0.001, HOLE)
        f.disc(0, -0.0075, 0.0052, 0, 0.001, HOLE)

    def usb_a(self, u: float, v: float, o: float = 0, turn: float = 0) -> None:
        f = self.move(u, v, o, turn)
        f.rect(0, 0, 0.0135, 0.006, 0, 0.001, HOLE)
        f.rect(0, 0.001, 0.011, 0.002, 0.001, 0.0006, "#4a86c8")

    def usb_c(self, u: float, v: float, o: float = 0, turn: float = 0) -> None:
        self.move(u, v, o, turn).poly(soft(0.0095, 0.0038, 0.0018, 3), 0, 0.001, HOLE)

    def rocker(self, u: float, v: float, w: float, h: float, o: float, color: str = NEON, frame: str = DARK, **kw) -> None:
        self.rect(u, v, w + 0.004, h + 0.004, o, 0.0015, frame)
        self.rect(u, v, w, h, o + 0.0015, 0.0025, color, **kw)

    def breaker(self, u: float, v: float, o: float, wide: float = 0.0178, high: float = 0.046, body: str = MODULE, lever: str = DARK, up: bool = True) -> None:
        self.rect(u, v, wide - 0.0014, high, o, 0.006, body)
        self.rect(u, v + (0.003 if up else -0.004), wide * 0.55, 0.013, o + 0.006, 0.008, lever)

    # ---- plugs that lie on this (up) face; the cord leaves at v < 0

    def plug_uk(self, u: float, v: float, turn: float = 0, color: str = WHITE) -> None:
        f = self.move(u, v, 0, turn)
        f.poly([(-0.024, 0.012), (-0.018, 0.024), (0.018, 0.024), (0.024, 0.012), (0.024, -0.008), (0.012, -0.026), (-0.012, -0.026), (-0.024, -0.008)], 0, 0.016, color)
        f.rect(0, 0.0, 0.034, 0.032, 0.016, 0.0015, SHADE if color != SHADE else GREY)
        f.rect(0, 0.0115, 0.004, 0.008, 0.0175, 0.021, BRASS)
        for s in (-1, 1):
            f.rect(s * 0.0111, -0.0095, 0.0064, 0.004, 0.0175, 0.017, BRASS)

    def plug_eu(self, u: float, v: float, turn: float = 0, color: str = WHITE) -> None:
        """A round plug on its side: the tapered grip, the wide front and two pins."""
        f = self.move(u, v, 0, turn)
        f.long(0, -0.03, 0.022, 0.014, color, 0.007)
        f.long(0, -0.012, 0.02, 0.026, color, 0.013)
        f.long(0, 0.006, 0.018, 0.036, color, 0.018)
        for s in (-1, 1):
            f.long(s * 0.0095, 0.0245, 0.019, 0.0048, CHROME, 0.018)

    def plug_us(self, u: float, v: float, turn: float = 0, color: str = WHITE) -> None:
        f = self.move(u, v, 0, turn)
        f.rect(0, -0.004, 0.026, 0.03, 0, 0.024, color, 0.25)
        f.rect(0, -0.024, 0.014, 0.014, 0.004, 0.012, color)
        for s in (-1, 1):
            f.rect(s * 0.0064, 0.0185, 0.0018, 0.017, 0.011, 0.0065, CHROME)
        f.long(0, 0.02, 0.02, 0.0048, CHROME, 0.007)

    def long(self, u: float, v: float, length: float, dia: float, color: str, high: float) -> None:
        """A cylinder that lies along v with its axis `high` above this (up) face."""
        x, y, z = self._at(u, v, high)
        if round(self.turn) % 180:
            self.it.cylx(x, z, length, dia, y, color)
        else:
            self.it.cylz(x, z, length, dia, y, color)


class E(X):
    """An item with faces to draw on. The wall is at z = 0, the floor at y = 0."""

    def up(self, x: float = 0, z: float = 0, y: float = 0, turn: float = 0) -> Face:
        return Face(self, "up", x, y, z, turn)

    def front(self, x: float = 0, y: float = 0, z: float = 0, turn: float = 0) -> Face:
        return Face(self, "front", x, y, z, turn)

    def side(self, which: str, x: float, y: float, z: float = 0) -> Face:
        return Face(self, which, x, y, z)


def done(it: E, tags: list[str], roles: dict[str, set[str]], names: dict[str, str], room: list[str], slots: list[dict] | None = None, **meta) -> E:
    it.meta = {"room": room, "tags": tags, **meta}
    if slots:
        it.meta["slots"] = slots
    let_recolour(it, roles, names)
    return it


def on_wall(y: float) -> dict:
    return {"mount": "wall", "wall_y": y}


MAIN = {"body": "main"}


# ------------------------------------------------------------------------------------------------- leads and strips


def strip(it: E, length: float, wide: float, high: float, color: str, top: str, x: float = 0, z: float = 0) -> Face:
    """A strip on small feet with an inset top; gives its top face."""
    it.rbox(x, z, length, wide, 0.002, high - 0.004, color, 0.22)
    it.up(x, z).poly(soft(length - 0.012, wide - 0.012, 0.008), high - 0.004, 0.004, top)
    for s in (-1, 1):
        it.box(x + s * (length / 2 - 0.02), z, 0.012, wide - 0.016, 0, 0.004, DARK)
    it.plan.append(("rect", x, z, length, wide, True))
    return it.up(x, z, high)


def lead_2way() -> E:
    it = E("extension_lead_2way_uk", "Extension lead, two-way", "energy")
    f = strip(it, 0.155, 0.075, 0.036, OFF, WHITE, 0.02, -0.07)
    for x in (-0.034, 0.026):
        f.uk(x, 0)
    f.disc(0.0615, 0.0, 0.007, 0, 0.0025, NEON, **lamp())
    g = it.up()
    it.cylx(-0.062, -0.07, 0.018, 0.012, 0.012, SHADE)
    g.cable([(-0.068, 0.07), (-0.12, 0.066), (-0.158, 0.02), (-0.13, -0.036), (-0.06, -0.05), (0.0, -0.024), (0.056, -0.022), (0.092, -0.04)], 0.0075, 0, WHITE, 2)
    g.plug_uk(0.116, -0.04, -90)
    return done(it, ["trailing socket", "power strip", "multi socket", "mains lead"], {"body": {WHITE, OFF}}, MAIN, HOME, [on_slot()], electric=True)


def lead_4way() -> E:
    it = E("extension_lead_4way_uk", "Extension lead, four-way UK", "energy")
    f = strip(it, 0.30, 0.062, 0.036, MID, PALE, 0.0, -0.11)
    for i in range(4):
        f.uk(-0.103 + i * 0.063, 0)
    f.disc(0.131, 0, 0.008, 0, 0.0025, NEON, **lamp())
    g = it.up()
    it.cylx(-0.156, -0.11, 0.02, 0.012, 0.012, MID)
    g.cable([(-0.164, 0.11), (-0.225, 0.1), (-0.25, 0.03), (-0.2, -0.03), (-0.1, -0.03), (-0.03, 0.01), (0.03, 0.045), (0.1, 0.035), (0.125, -0.02), (0.09, -0.06), (0.02, -0.06), (-0.04, -0.075), (-0.06, -0.1)], 0.0075, 0, MID, 3)
    g.plug_uk(-0.065, -0.127, 0, PALE)
    return done(it, ["trailing socket", "power strip", "multi socket", "mains lead"], {"body": {PALE}, "accent": {MID}}, {"body": "main", "accent": "second"}, HOME, [on_slot()], electric=True)


def lead_6way() -> E:
    it = E("extension_lead_6way_uk_switched", "Extension lead, six-way UK switched", "energy")
    f = strip(it, 0.44, 0.082, 0.038, BLACK, DARK, 0.0, -0.10)
    for i in range(6):
        x = -0.1775 + i * 0.066
        f.rect(x, -0.009, 0.052, 0.05, 0, 0.002, "#55595e")
        f.uk(x, -0.008, 0.002)
        f.rect(x, 0.0275, 0.02, 0.0105, 0, 0.0045, NEON, **lamp())
    g = it.up()
    it.cylx(-0.226, -0.10, 0.02, 0.012, 0.012, BLACK)
    g.cable([(-0.234, 0.10), (-0.29, 0.085), (-0.305, 0.02), (-0.25, -0.02), (-0.15, 0.0), (-0.05, 0.015), (0.05, -0.01), (0.12, -0.03)], 0.008, 0, BLACK, 2)
    g.plug_uk(0.145, -0.03, -90, DARK)
    return done(it, ["trailing socket", "power strip", "individually switched", "mains lead"], {"body": {BLACK, DARK}}, MAIN, HOME, [on_slot("Switches")], electric=True)


def lead_tower() -> E:
    it = E("extension_tower_uk", "Tower extension", "energy")
    it.up().disc(0, 0, 0.165, 0, 0.012, DARK)
    it.up().disc(0, 0, 0.15, 0.012, 0.008, MID)
    slots = []
    names = ("Bottom level", "Middle level", "Top level")
    s = 0.092
    for i in range(3):
        y = 0.02 + i * 0.09
        it.box(0, 0, s - 0.012, s - 0.012, y, 0.006, DARK)
        it.up().poly(soft(s, s, 0.014), y + 0.006, 0.084, WHITE)
        for side, x, z in (("right", s / 2, 0), ("left", -s / 2, 0)):
            it.side(side, x, y + 0.05, z).uk(0, 0)
        f = it.front(0, y + 0.05, s / 2)
        f.uk(-0.012, 0)
        slots.append(on_slot(names[i], f"level_{i + 1}"))
        f.rocker(0.028, 0, 0.009, 0.019, 0, NEON, DARK, **lamp(f"level_{i + 1}"))
    top = 0.02 + 3 * 0.09
    it.up().poly(soft(s - 0.012, s - 0.012, 0.012), top, 0.012, MID)
    f = it.front(0, top + 0.006, s / 2 - 0.006)
    for x in (-0.02, 0.0):
        f.rect(x, 0, 0.0135, 0.006, 0, 0.001, HOLE)
    f.usb_c(0.02, 0)
    it.up(0, 0, top + 0.012).ring(0, 0, 0.026, 0.018, 0, 0.004, DARK)
    g = it.up()
    g.cable([(-0.078, -0.02), (-0.125, -0.03), (-0.13, -0.09), (-0.08, -0.12), (0.0, -0.105), (0.05, -0.118)], 0.0085, 0, DARK, 2)
    g.plug_uk(0.075, -0.118, -90, DARK)
    it.plan += [("circle", 0, 0, 0.0825), ("rect", 0, 0, s, s, False)]
    return done(it, ["power tower", "socket tower", "multi socket", "usb"], {"body": {WHITE}, "accent": {MID}}, {"body": "main", "accent": "second"}, HOME, slots, electric=True)


def lead_cube() -> E:
    it = E("extension_cube_eu", "Cube extension", "energy")
    s, cloth = 0.088, "#2f7f86"
    it.box(0, 0, s - 0.014, s - 0.014, 0, 0.004, DARK)
    it.rbox(0, 0, s, s, 0.004, s, WHITE, 0.13)
    c = 0.004 + s / 2
    it.front(0, c, s / 2).round_eu(0, 0, 0, 0, OFF)
    it.side("right", s / 2, c).round_eu(0, 0, 0, 0, OFF)
    it.up(0, 0, 0.004 + s).round_eu(0, 0, 0, 45, OFF)
    f = it.side("left", -s / 2, c)
    f.usb_a(-0.012, 0.01)
    f.usb_a(0.012, 0.01)
    f.usb_c(0, -0.012)
    it.front(0, 0.013, s / 2).disc(0.032, 0.0, 0.005, 0, 0.0015, LED, **light("power"))
    it.plan.append(("rect", 0, 0, s, s, True))
    it.cylz(-0.02, -s / 2 - 0.006, 0.014, 0.012, 0.014, cloth)
    g = it.up()
    g.cable([(-0.02, 0.054), (-0.03, 0.09), (-0.09, 0.09), (-0.125, 0.04), (-0.115, -0.03), (-0.07, -0.082), (0.0, -0.09), (0.05, -0.082)], 0.0075, 0, cloth, 2)
    g.plug_eu(0.09, -0.082, -90)
    return done(it, ["socket cube", "power cube", "desk socket", "usb"], {"body": {WHITE, OFF}, "fabric": {cloth}}, {"body": "main", "fabric": "second"}, HOME, [on_slot("Status light")], electric=True)


def strip_schuko() -> E:
    it = E("extension_strip_schuko", "Extension strip, Schuko", "energy")
    f = strip(it, 0.36, 0.058, 0.04, OFF, WHITE, 0.0, -0.10)
    for i in range(5):
        f.round_eu(-0.142 + i * 0.056, 0, 0, 45)
    f.rocker(0.146, 0, 0.022, 0.013, 0, NEON, BLACK, **lamp())
    g = it.up()
    it.cylx(-0.186, -0.10, 0.02, 0.012, 0.012, SHADE)
    g.cable([(-0.194, 0.10), (-0.25, 0.085), (-0.26, 0.02), (-0.2, -0.03), (-0.11, -0.015), (-0.03, 0.02), (0.06, 0.01), (0.1, -0.015)], 0.0085, 0, WHITE, 2)
    g.plug_eu(0.14, -0.015, -90)
    return done(it, ["power strip", "multi socket", "german", "european"], {"body": {WHITE, OFF}}, MAIN, HOME, [on_slot()], electric=True)


def strip_french() -> E:
    it = E("extension_strip_french", "Extension strip, French", "energy")
    f = strip(it, 0.27, 0.06, 0.04, BLACK, DARK, 0.0, -0.10)
    for i in range(4):
        f.round_eu(-0.095 + i * 0.054, 0, 0, 0, BLACK, "#5b6066", True)
    f.disc(0.112, 0, 0.018, 0, 0.004, SHADE)
    f.disc(0.112, 0, 0.012, 0.004, 0.0015, NEON, **lamp())
    g = it.up()
    it.cylx(-0.141, -0.10, 0.02, 0.012, 0.012, BLACK)
    g.cable([(-0.149, 0.10), (-0.2, 0.09), (-0.215, 0.03), (-0.17, -0.02), (-0.09, -0.02), (-0.01, 0.015), (0.06, -0.01)], 0.0085, 0, BLACK, 2)
    g.plug_eu(0.1, -0.01, -90, DARK)
    return done(it, ["power strip", "multi socket", "earth pin", "european"], {"body": {BLACK, DARK}}, MAIN, HOME, [on_slot()], electric=True)


def strip_us() -> E:
    it = E("extension_strip_us", "Extension strip, US", "energy")
    putty = "#d9d2c0"
    f = strip(it, 0.33, 0.05, 0.038, putty, "#e6e0d1", 0.0, -0.09)
    for i in range(6):
        f.us(-0.105 + i * 0.045, 0, 0, 90, WHITE)
    f.rocker(-0.146, 0, 0.012, 0.022, 0, NEON, BLACK, **lamp())
    for s in (-1, 1):
        it.up(s * 0.172, -0.09).poly(soft(0.022, 0.022, 0.006), 0.002, 0.004, putty)
        it.up(s * 0.176, -0.09).disc(0, 0, 0.007, 0.006, 0.001, HOLE)
    g = it.up()
    it.cylz(-0.13, -0.06, 0.016, 0.012, 0.012, putty)
    g.cable([(-0.13, 0.054), (-0.134, 0.02), (-0.1, -0.02), (-0.04, -0.01), (0.02, 0.025), (0.09, 0.02), (0.13, -0.02), (0.1, -0.055), (0.05, -0.06)], 0.0085, 0, putty, 2)
    g.plug_us(0.02, -0.06, 90, "#e6e0d1")
    return done(it, ["power strip", "american", "outlet strip", "multi socket"], {"body": {putty, "#e6e0d1"}}, MAIN, HOME, [on_slot()], electric=True)


def strip_smart() -> E:
    it = E("smart_strip_single_switches", "Smart strip with single switches", "energy")
    f = strip(it, 0.34, 0.07, 0.036, SHADE, WHITE, 0.0, -0.10)
    slots = []
    for i in range(4):
        x, slot = -0.132 + i * 0.066, f"outlet_{i + 1}"
        slots.append(on_slot(f"Outlet {i + 1}", slot))
        f.round_eu(x, -0.007, 0, 45, OFF, SHADE)
        f.disc(x, 0.0255, 0.0115, 0, 0.002, SHADE)
        f.disc(x, 0.0255, 0.0075, 0.002, 0.001, LED, **lamp(slot))
    f.rect(0.133, -0.004, 0.034, 0.042, 0, 0.0015, BLACK)
    for k, h in enumerate((0.006, 0.011, 0.016)):
        f.rect(0.125 + k * 0.008, -0.014 + h / 2, 0.0045, h, 0.0015, 0.0008, "#5bb7e8")
    g = it.up()
    it.cylx(-0.176, -0.10, 0.02, 0.012, 0.012, SHADE)
    g.cable([(-0.184, 0.10), (-0.235, 0.085), (-0.245, 0.02), (-0.18, -0.02), (-0.09, 0.0), (0.0, 0.01), (0.08, -0.015)], 0.0085, 0, WHITE, 2)
    g.plug_eu(0.12, -0.015, -90)
    return done(it, ["smart power strip", "outlets switched one by one", "energy monitoring", "zigbee"], {"body": {WHITE, OFF}}, MAIN, HOME, slots, electric=True)


def strip_surge() -> E:
    it = E("surge_strip_usb_uk", "Surge strip with USB", "energy")
    f = strip(it, 0.29, 0.135, 0.04, DARK, WHITE, 0.0, -0.09)
    for i in range(3):
        for k in (-1, 1):
            f.uk(-0.104 + i * 0.062, k * 0.029 - 0.001)
    f.rect(0.099, 0, 0.066, 0.106, 0, 0.002, DARK)
    for k in (0.036, 0.022):
        f.usb_a(0.088, k, 0.002)
        f.usb_c(0.112, k, 0.002)
    f.poly([(0.0855, -0.004), (0.099, 0.002), (0.1125, -0.004), (0.110, -0.018), (0.099, -0.026), (0.088, -0.018)], 0.002, 0.0015, GREEN, **light())
    f.rocker(0.099, -0.039, 0.026, 0.012, 0.002, NEON, BLACK, **lamp())
    g = it.up()
    it.cylx(-0.151, -0.10, 0.02, 0.012, 0.012, DARK)
    g.cable([(-0.159, 0.10), (-0.215, 0.085), (-0.225, 0.02), (-0.18, -0.03), (-0.1, -0.025), (-0.02, 0.0), (0.05, -0.02)], 0.0085, 0, DARK, 2)
    g.plug_uk(0.075, -0.02, -90, WHITE)
    return done(it, ["surge protector", "power strip", "lightning protection", "charging"], {"body": {WHITE}, "accent": {DARK}}, {"body": "main", "accent": "second"}, HOME, [on_slot(), status_slot("Protection")], electric=True)


def strip_coiled() -> E:
    it = E("extension_strip_coiled_cable", "Strip with a coiled cable", "energy")
    col = ORANGE
    f = strip(it, 0.24, 0.06, 0.038, DARK, WHITE, 0.0, -0.085)
    for i in range(3):
        f.uk(-0.076 + i * 0.06, 0)
    f.disc(0.098, 0, 0.008, 0, 0.0025, NEON, **lamp())
    g = it.up()
    it.cylx(-0.126, -0.085, 0.02, 0.012, 0.012, DARK)
    g.cable([(-0.134, 0.085), (-0.185, 0.075), (-0.2, 0.025), (-0.17, -0.01), (-0.13, -0.012)], 0.0065, 0, col, 1)
    n = 20
    for i in range(n):
        it.cylx(-0.128 + i * 0.0112, 0.012, 0.0085, 0.024, 0.012, col, rot=14)
    it.cylx(-0.022, 0.012, 0.215, 0.012, 0.012, col)
    g.cable([(0.084, -0.012), (0.115, -0.014), (0.13, -0.04), (0.105, -0.065), (0.06, -0.066)], 0.0065, 0, col, 1)
    g.plug_uk(0.036, -0.066, 90, WHITE)
    return done(it, ["curly cord", "spiral cable", "power strip", "stretch lead"], {"body": {WHITE}, "accent": {col}}, {"body": "main", "accent": "second"}, [*HOME, "workshop"], [on_slot()], electric=True)


def drum(it: E, y: float, z0: float, z1: float, r: float, core: float, flange: str, cord: str, turns: int = 6, thick: float = 0.007) -> None:
    """A cable drum from z0 (back) to z1 (front): two flanges and the wound cable between them."""
    for z in (z0, z1 - thick):
        it.front(0, y, z).poly(ngon(r, 24), 0, thick, flange)
    a, w = z0 + thick, (z1 - z0 - 2 * thick) / turns
    for i in range(turns):
        it.front(0, y, a + i * w).poly(ngon(core - (0.0035 if i % 2 else 0), 20), 0, w, cord)


def reel_25() -> E:
    it = E("cable_reel_25m", "Cable reel, 25 m", "energy")
    y, r = 0.163, 0.135
    drum(it, y, -0.05, 0.06, r, 0.105, BLACK, ORANGE)
    b = it.front(0, 0, -0.068)
    b.cable([(-0.11, 0.008), (-0.108, 0.1), (-0.1, 0.22), (-0.07, 0.315), (0.0, 0.335), (0.07, 0.315), (0.1, 0.22), (0.108, 0.1), (0.11, 0.008)], 0.016, -0.004, STEEL, 2, 3)
    it.cylz(0, -0.055, 0.03, 0.03, y, DARK)
    it.cylx(0, -0.064, 0.09, 0.027, 0.333, BLACK)
    it.front(0, 0, 0).cable([(0.103, y), (0.107, 0.075), (0.122, 0.033), (0.158, 0.005)], 0.0095, -0.005, ORANGE)
    it.box(0, -0.06, 0.216, 0.008, y - 0.012, 0.024, STEEL)
    for s in (-1, 1):
        it.cylz(s * 0.11, 0.0, 0.15, 0.016, 0.008, STEEL)
    it.cylx(0, 0.075, 0.22, 0.016, 0.008, STEEL)
    f = it.front(0, y, 0.06)
    f.disc(0, 0, 0.196, 0, 0.012, DARK)
    for u, v in ((-0.043, 0.04), (0.043, 0.04), (-0.043, -0.04), (0.043, -0.04)):
        f.rect(u, v, 0.056, 0.054, 0.012, 0.002, "#5b6066")
        f.uk(u, v, 0.014)
    f.disc(0, 0.0, 0.011, 0.012, 0.007, RED)
    f.disc(0, 0.082, 0.009, 0.012, 0.003, NEON, **lamp())
    f.disc(0.112, 0.0, 0.026, 0, 0.022, BLACK)
    it.plan.append(("rect", 0, 0, 0.27, 0.12, True))
    g = it.up()
    g.cable([(0.155, 0.0), (0.18, -0.006), (0.195, -0.04), (0.175, -0.09), (0.13, -0.12), (0.075, -0.115)], 0.0095, 0, ORANGE, 1)
    g.plug_uk(0.05, -0.115, 90, BLACK)
    return done(it, ["extension reel", "cable drum", "long lead", "mains lead"], {"body": {BLACK, DARK}, "accent": {ORANGE}}, {"body": "main", "accent": "second"}, WORK, [on_slot("Power light")], electric=True)


def lidded(f: Face, u: float, v: float, o: float, lid: str, s: float = 0.058) -> None:
    """A splash-proof socket: a square surround with a sprung lid."""
    f.rect(u, v, s, s, o, 0.006, DARK)
    f.poly([(u + a, v + b) for a, b in soft(s - 0.008, s - 0.01, 0.012)], o + 0.006, 0.009, lid)
    f.rect(u, v + s / 2 - 0.003, s * 0.5, 0.007, o + 0.006, 0.007, BLACK)
    f.rect(u, v - s / 2 + 0.008, s * 0.3, 0.005, o + 0.015, 0.003, lid)


def reel_50() -> E:
    it = E("cable_reel_50m_stand", "Cable reel, 50 m on a stand", "energy")
    y, r = 0.275, 0.19
    drum(it, y, -0.085, 0.075, r, 0.155, "#d9a51c", BLACK, 8, 0.009)
    for z in (-0.112, 0.112):
        b = it.front(0, 0, z)
        if z < 0:
            b.cable([(-0.19, 0.01), (-0.17, 0.2), (-0.15, 0.42), (-0.1, 0.53), (0.0, 0.55), (0.1, 0.53), (0.15, 0.42), (0.17, 0.2), (0.19, 0.01)], 0.022, -0.011, STEEL, 2, 3)
            it.box(0, z + 0.004, 0.33, 0.012, y - 0.014, 0.028, STEEL)
        else:
            it.cylx(0, z, 0.38, 0.022, 0.011, STEEL)
    for s in (-1, 1):
        it.cylz(s * 0.19, 0, 0.246, 0.022, 0.011, STEEL)
    it.cylz(0, -0.09, 0.04, 0.034, y, MID)
    it.front(0, 0, 0).cable([(0.152, y), (0.162, 0.12), (0.185, 0.055), (0.24, 0.006)], 0.012, -0.006, BLACK)
    it.cylx(0, -0.112, 0.13, 0.034, 0.549, BLACK)
    f = it.front(0, y, 0.075)
    f.disc(0, 0, 0.27, 0, 0.012, BLACK)
    for u, v in ((-0.052, 0.045), (0.052, 0.045), (-0.052, -0.05), (0.052, -0.05)):
        lidded(f, u, v, 0.012, BLUE, 0.07)
    f.disc(0, 0.104, 0.011, 0.012, 0.004, NEON, **lamp())
    f.disc(0, -0.106, 0.014, 0.012, 0.006, RED)
    f.disc(0.158, 0.0, 0.03, 0, 0.012, MID)
    f.disc(0.158, 0.0, 0.026, 0.012, 0.06, BLACK)
    it.plan.append(("rect", 0, 0, 0.38, 0.17, True))
    g = it.up()
    g.cable([(0.236, 0.0), (0.268, -0.01), (0.283, -0.06), (0.25, -0.15), (0.16, -0.19), (0.08, -0.18)], 0.012, 0, BLACK, 2)
    g.plug_eu(0.04, -0.18, 90, BLACK)
    return done(it, ["cable drum", "site reel", "heavy duty", "extension reel"], {"accent": {BLACK}, "body": {"#d9a51c"}}, {"body": "main", "accent": "second"}, WORK, [on_slot("Power light")], electric=True)


def reel_garden() -> E:
    it = E("garden_cable_reel_wheels", "Garden cable reel with wheels", "energy")
    leaf, y, r = "#4f8a3c", 0.27, 0.165
    drum(it, y, -0.075, 0.075, r, 0.135, leaf, ORANGE, 7, 0.01)
    # two side frames of tube, joined by the handle at the top and the foot at the front
    for s in (-1, 1):
        x = s * 0.2
        it.beam((x, 0.11, -0.12), (x, y, 0.0), 0.022, DARK)
        it.beam((x, y, 0.0), (x, 0.012, 0.137), 0.022, DARK)
        it.beam((x, y - 0.01, -0.005), (x, 0.8, -0.19), 0.022, DARK)
        it.side("right" if s > 0 else "left", s * 0.212, 0.11, -0.12).disc(0, 0, 0.22, 0, 0.036, BLACK)
        it.side("right" if s > 0 else "left", s * 0.248, 0.11, -0.12).disc(0, 0, 0.13, 0, 0.004, leaf)
        it.side("right" if s > 0 else "left", s * 0.252, 0.11, -0.12).disc(0, 0, 0.03, 0, 0.006, DARK)
    it.cylx(0, -0.12, 0.424, 0.016, 0.11, STEEL)
    it.cylx(0, 0.14, 0.42, 0.022, 0.011, DARK)
    it.cylx(0, -0.189, 0.43, 0.03, 0.8, BLACK)
    it.cylx(0, -0.003, 0.4, 0.016, y, STEEL)
    f = it.front(0, y, 0.075)
    f.disc(0, 0, 0.2, 0, 0.012, DARK)
    for u, v in ((-0.04, 0.0), (0.04, 0.0)):
        lidded(f, u, v, 0.012, leaf, 0.066)
    f.disc(0, 0.066, 0.011, 0.012, 0.004, NEON, **lamp())
    f.disc(0, -0.13, 0.03, 0, 0.012, DARK)
    f.disc(0, -0.13, 0.024, 0.012, 0.045, BLACK)
    it.plan += [("rect", 0, 0, 0.33, 0.15, True), ("rect", 0.232, -0.12, 0.04, 0.22, True), ("rect", -0.232, -0.12, 0.04, 0.22, True), ("line", -0.2, -0.19, 0.2, -0.19)]
    return done(it, ["cable trolley", "mower lead", "outdoor extension", "cable drum"], {"body": {leaf}, "accent": {ORANGE}}, {"body": "main", "accent": "second"}, ["garden", "shed", "garage", "terrace"], [on_slot("Power light")], electric=True)


def transformer_site() -> E:
    it = E("site_transformer_110v", "Site transformer, yellow", "energy")
    w, d, h = 0.26, 0.2, 0.25
    for x in (-0.09, 0.09):
        it.box(x, 0, 0.035, d - 0.02, 0, 0.014, BLACK)
    it.rbox(0, 0, w, d, 0.012, h, YELLOW, 0.12)
    for i in range(4):  # ribs of the moulded case
        it.box(0, -0.075 + i * 0.05, w + 0.008, 0.012, 0.04, h - 0.06, YELLOW)
    top = 0.012 + h
    b = it.front(0, top - 0.004, 0)
    b.cable([(-0.085, 0), (-0.083, 0.035), (-0.055, 0.055), (0.0, 0.058), (0.055, 0.055), (0.083, 0.035), (0.085, 0)], 0.018, -0.009, STEEL, 1, 3)
    it.cylx(0, 0, 0.1, 0.03, top + 0.054, BLACK)
    f = it.front(0, 0.012 + h / 2, d / 2)
    f.rect(0, 0, w - 0.05, h - 0.06, 0, 0.004, BLACK)
    for s in (-1, 1):
        u, v = s * 0.05, 0.012
        f.disc(u, v, 0.076, 0.004, 0.012, YELLOW)
        f.disc(u, v, 0.062, 0.016, 0.03, YELLOW)
        f.disc(u, v, 0.05, 0.046, 0.002, DARK)
        for a in (90, 210, 330):
            f.disc(u + 0.014 * math.cos(math.radians(a)), v + 0.014 * math.sin(math.radians(a)), 0.007, 0.048, 0.001, HOLE)
        f.rect(u, v + 0.036, 0.03, 0.012, 0.016, 0.034, DARK)
        f.poly([(u - 0.03, v + 0.042), (u + 0.03, v + 0.042), (u + 0.026, v + 0.05), (u - 0.026, v + 0.05)], 0.016, 0.055, YELLOW)
    f.disc(0, -0.063, 0.014, 0.004, 0.008, RED)
    f.disc(0.05, -0.063, 0.01, 0.004, 0.003, NEON, **lamp())
    it.plan.append(("rect", 0, 0, w, d, True))
    g = it.up()
    g.cable([(0.12, 0.05), (0.18, 0.045), (0.205, -0.02), (0.19, -0.1), (0.13, -0.15), (0.05, -0.15)], 0.011, 0, BLACK, 1)
    g.plug_uk(0.025, -0.15, 90, BLACK)
    return done(it, ["110 volt", "building site", "power tools", "isolating transformer"], {"body": {YELLOW}}, MAIN, WORK, [on_slot("Power light")], electric=True)


def travel_adapter() -> E:
    it = E("travel_adapter_world", "Travel adapter", "energy")
    col = "#2f7f86"
    w, d, h = 0.054, 0.046, 0.068
    it.rbox(0, 0, w, d, 0, h, DARK, 0.18)
    it.box(0, -0.004, w + 0.002, 0.012, 0.004, h - 0.008, col)
    f = it.front(0, h / 2, d / 2)
    f.rect(0, -0.002, 0.042, 0.05, 0, 0.0015, "#5b6066")
    g = f.move(0, 0, 0.0015)
    g.rect(0, 0.0125, 0.0045, 0.0085, 0, 0.001, HOLE)
    for s in (-1, 1):
        g.rect(s * 0.0105, -0.007, 0.008, 0.0045, 0, 0.001, HOLE)
        g.disc(s * 0.0105, 0.003, 0.0055, 0, 0.001, HOLE)
        g.bar(s * 0.0045, -0.0145, s * 0.0085, -0.0205, 0.0022, 0, 0.001, HOLE)
    t = it.up(0, 0, h)
    for s in (-1, 1):
        t.usb_a(s * 0.0115, -0.008)
    t.usb_c(0, -0.008)
    t.disc(0.02, 0.0125, 0.004, 0, 0.001, LED, **light("power"))
    r = it.side("right", w / 2, h / 2)
    for k, c in enumerate((OFF, YELLOW, RED)):
        r.rect(0.008, 0.018 - k * 0.018, 0.018, 0.007, 0, 0.001, HOLE)
        r.rect(0.011 if k else 0.004, 0.018 - k * 0.018, 0.007, 0.0085, 0.001, 0.0035, c)
    for s in (-1, 1):
        it.cylz(s * 0.0095, -d / 2 - 0.0095, 0.02, 0.0048, 0.036, CHROME)
    return done(it, ["world plug", "holiday", "plug converter", "usb"], {"body": {DARK}, "accent": {col}}, {"body": "main", "accent": "second"}, ["bedroom", "office", "hall"], [on_slot("Status light")], electric=True, mount="surface")


def usb_charger() -> E:
    it = E("usb_charger_multi_port", "USB charger, multi-port", "energy")
    w, d, h = 0.105, 0.075, 0.032
    it.box(0, 0, w - 0.02, d - 0.02, 0, 0.004, DARK)
    it.rbox(0, 0, w, d, 0.002, h, WHITE, 0.25)
    f = it.front(0, 0.002 + h / 2, d / 2)
    f.poly(soft(w - 0.014, h - 0.01, 0.006), 0, 0.002, DARK)
    g = f.move(0, 0, 0.002)
    g.usb_c(-0.016, 0)  # the other two ports have a lead in them
    g.usb_a(0.003, 0)
    g.disc(0.039, 0, 0.005, 0, 0.001, LED, **light("power"))
    # two leads plugged in, their other ends ready for a phone
    u = it.up()
    for x, c, pts in (
        (-0.034, WHITE, [(-0.034, -0.05), (-0.036, -0.085), (-0.058, -0.108), (-0.1, -0.1), (-0.125, -0.06), (-0.12, -0.01), (-0.1, 0.03)]),
        (0.022, ORANGE, [(0.022, -0.05), (0.026, -0.09), (0.054, -0.112), (0.1, -0.103), (0.125, -0.06), (0.12, -0.01), (0.105, 0.03)]),
    ):
        it.box(x, d / 2 + 0.011, 0.0125, 0.018, 0.0145, 0.007, c)
        it.poly("x", [(0.0565, 0.0205), (0.0565, 0.0165), (0.066, 0.0), (0.072, 0.0), (0.072, 0.0036)], x, 0.0035, c)
        u.cable([(x, -0.068), *pts[1:]], 0.0036, 0, c, 1, 1)
        ex, ev = pts[-1]
        e = it.up(ex, -ev, 0, -20 if ex < 0 else 14)
        e.rect(0, 0.009, 0.011, 0.02, 0, 0.006, c)
        e.rect(0, 0.022, 0.0082, 0.007, 0.0018, 0.0025, CHROME)
    it.plan.append(("rect", 0, 0, w, d, True))
    return done(it, ["charging station", "phone charger", "usb-c hub charger", "desk"], {"body": {WHITE}, "accent": {ORANGE}}, {"body": "main", "accent": "second"}, HOME, [on_slot("Status light")], electric=True, mount="surface")


def laptop_charger() -> E:
    it = E("laptop_charger_brick", "Laptop charger", "energy")
    it.rbox(0, 0, 0.125, 0.055, 0, 0.03, BLACK, 0.2)
    t = it.up(0, 0, 0.03)
    t.poly(soft(0.075, 0.032, 0.004), 0, 0.0008, "#4c5157")
    for k in range(3):
        t.rect(-0.008, 0.008 - k * 0.007, 0.044 - k * 0.008, 0.002, 0.0008, 0.0006, SHADE)
    t.disc(0.049, 0, 0.0055, 0, 0.0014, LED, **light("power"))
    it.plan.append(("rect", 0, 0, 0.125, 0.055, True))
    u = it.up()
    it.cylx(0.069, 0, 0.016, 0.009, 0.011, DARK)
    u.cable([(0.074, 0), (0.115, 0.0), (0.145, -0.03), (0.13, -0.075), (0.08, -0.09), (0.03, -0.07), (-0.02, -0.055), (-0.055, -0.07)], 0.0045, 0, BLACK, 2, 1)
    e = it.up(-0.055, 0.07)
    e.rect(-0.011, 0, 0.024, 0.01, 0, 0.0085, DARK)
    it.cylx(-0.0835, 0.07, 0.012, 0.0055, 0.0045, CHROME)
    it.box(-0.068, 0, 0.014, 0.022, 0.004, 0.02, DARK)
    u.cable([(-0.074, 0), (-0.12, 0.0), (-0.15, 0.03), (-0.14, 0.075), (-0.09, 0.09), (-0.03, 0.075), (0.02, 0.068)], 0.007, 0, BLACK, 2)
    u.plug_uk(0.045, 0.068, -90, DARK)
    return done(it, ["power brick", "power supply", "notebook", "adaptor"], {"body": {BLACK, DARK}}, MAIN, ["office", "study", "living", "bedroom"], [on_slot("Status light")], electric=True)


def charging_pad() -> E:
    it = E("wireless_charging_pad", "Wireless charging pad", "energy")
    u = it.up()
    u.disc(0, 0, 0.09, 0, 0.003, DARK)
    u.poly(ngon(0.052, 24), 0.003, 0.007, CHROME)
    u.poly(ngon(0.0495, 24), 0.01, 0.0015, DARK)
    u.ring(0, 0, 0.031, 0.029, 0.0115, 0.0008, "#8f979d")
    u.poly([(0.004, 0.019), (-0.011, -0.003), (-0.001, -0.003), (-0.005, -0.019), (0.011, 0.004), (0.001, 0.004)], 0.0115, 0.0008, OFF)
    it.front(0, 0.0065, 0.0512).rect(0, 0, 0.012, 0.0025, 0, 0.0014, LED, **light("power"))
    it.box(0, -0.056, 0.012, 0.014, 0.002, 0.007, DARK)
    u.cable([(0, 0.061), (0.004, 0.085), (0.04, 0.1), (0.08, 0.08), (0.092, 0.03), (0.088, -0.02)], 0.0038, 0, DARK, 1, 1)
    e = it.up(0.088, 0.02, 0, 180)
    e.rect(0, 0.009, 0.0145, 0.022, 0, 0.0075, DARK)
    e.rect(0, 0.0255, 0.012, 0.012, 0.0015, 0.0045, CHROME)
    it.plan.append(("circle", 0, 0, 0.052))
    return done(it, ["qi", "phone charger", "bedside", "induction"], {"body": {DARK}, "accent": {CHROME}}, {"body": "main", "accent": "second"}, ["bedroom", "office", "living"], [on_slot("Status light")], electric=True, mount="surface")


def timer_plug() -> E:
    it = E("timer_plug_mechanical", "Timer plug, mechanical", "energy")
    f = it.front(0, 0.06)
    f.rect(0, 0, 0.074, 0.12, 0, 0.026, WHITE, 0.2)
    f.disc(0, 0.021, 0.07, 0.026, 0.004, SHADE)
    for k, r in enumerate((0.0335, 0.0335)):  # the ring of little pegs, one for every quarter hour
        pts = [((r if i % 2 else 0.0295) * math.cos(2 * math.pi * (i + k) / 24 + 0.1 * k), 0.021 + (r if i % 2 else 0.0295) * math.sin(2 * math.pi * (i + k) / 24 + 0.1 * k)) for i in range(24)]
        f.poly(pts, 0.03, 0.006 - k * 0.0012, BLUE)
    f.disc(0, 0.021, 0.055, 0.03, 0.007, OFF)
    for i in range(12):
        a = math.radians(30 * i)
        b0, b1 = (0.0195 if i % 3 else 0.0165), 0.025
        f.bar(b0 * math.cos(a), 0.021 + b0 * math.sin(a), b1 * math.cos(a), 0.021 + b1 * math.sin(a), 0.0016, 0.037, 0.0008, DARK)
    f.disc(0, 0.021, 0.022, 0.037, 0.006, WHITE)
    f.poly([(-0.003, 0.0245), (0.003, 0.0245), (0, 0.0305)], 0.043, 0.0008, RED)
    f.uk(0, -0.036, 0.026)
    r = it.side("right", 0.037, 0.078, 0.013)
    r.rect(0, 0, 0.007, 0.016, 0, 0.003, NEON, **lamp())
    return done(it, ["time switch", "24 hour timer", "segment timer", "plug-in"], {"body": {WHITE, OFF}, "accent": {BLUE}}, {"body": "main", "accent": "second"}, [*HOME, "hall"], [on_slot()], electric=True, **on_wall(0.28))


def rcd_plug() -> E:
    it = E("rcd_adapter_plug_in", "Plug-in RCD adapter", "energy")
    f = it.front(0, 0.058)
    f.poly([(-0.034, -0.044), (-0.022, -0.058), (0.022, -0.058), (0.034, -0.044), (0.034, 0.05), (0.026, 0.058), (-0.026, 0.058), (-0.034, 0.05)], 0, 0.03, ORANGE)
    f.poly([(-0.029, -0.041), (-0.02, -0.052), (0.02, -0.052), (0.029, -0.041), (0.029, 0.046), (0.022, 0.052), (-0.022, 0.052), (-0.029, 0.046)], 0.03, 0.005, "#5b6066")
    f.uk(0, -0.022, 0.035)
    f.rect(-0.0135, 0.034, 0.019, 0.014, 0.035, 0.004, BLUE)
    f.rect(0.0135, 0.034, 0.019, 0.014, 0.035, 0.004, YELLOW)
    f.rect(-0.0135, 0.034, 0.002, 0.007, 0.039, 0.0006, WHITE)
    f.rect(-0.0135, 0.0365, 0.008, 0.002, 0.039, 0.0009, WHITE)
    f.poly([(0.0095, 0.031), (0.0175, 0.031), (0.0135, 0.038)], 0.039, 0.0006, BLACK)
    f.rect(0, 0.0135, 0.022, 0.0075, 0.035, 0.001, WHITE)
    f.rect(0, 0.0135, 0.018, 0.0045, 0.036, 0.0012, NEON, **lamp())
    for s in (-1, 1):
        r = it.side("right" if s > 0 else "left", s * 0.034, 0.058, 0.015)
        for k in range(3):
            r.rect(0, -0.012 + k * 0.012, 0.02, 0.005, 0, 0.0015, BLACK)
    return done(it, ["safety breaker", "residual current", "mower safety plug", "power breaker"], {"body": {ORANGE}, "accent": {"#5b6066"}}, {"body": "main", "accent": "second"}, ["garage", "utility", "kitchen", "workshop"], [on_slot("Power light")], electric=True, **on_wall(0.28))


def lead_items() -> list[E]:
    return [
        lead_2way(), lead_4way(), lead_6way(), lead_tower(), lead_cube(), strip_schuko(), strip_french(), strip_us(), strip_smart(), strip_surge(), strip_coiled(),
        reel_25(), reel_50(), reel_garden(), transformer_site(), travel_adapter(), usb_charger(), laptop_charger(), charging_pad(), timer_plug(), rcd_plug(),
    ]


# ------------------------------------------------------------------------------------------------- boards and supply

BOARD_TAGS = ["fuse box", "breakers", "distribution board"]
UNIT = {"family": "consumer_unit"}


def rail(f: Face, u: float, v: float, wide: float, o: float = 0) -> None:
    """The dark opening of a board behind its breakers."""
    f.rect(u, v, wide + 0.006, 0.05, o, 0.002, DARK)


def main_switch(f: Face, u: float, v: float, o: float, wide: float = 0.0356, color: str = RED) -> None:
    f.rect(u, v, wide - 0.0014, 0.046, o, 0.006, MODULE)
    f.rect(u, v + 0.002, wide * 0.72, 0.016, o + 0.006, 0.011, color)


def rcd(f: Face, u: float, v: float, o: float, test: str = BLUE) -> None:
    f.rect(u, v, 0.0342, 0.046, o, 0.006, MODULE)
    f.rect(u - 0.005, v + 0.004, 0.02, 0.013, o + 0.006, 0.008, DARK)
    f.rect(u + 0.011, v - 0.012, 0.007, 0.007, o + 0.006, 0.0025, test)


def surge(f: Face, u: float, v: float, o: float, ways: int = 2) -> None:
    """A surge protector: plug-in cartridges with a green window each."""
    for k in range(ways):
        x = u + (k - (ways - 1) / 2) * 0.0178
        f.rect(x, v, 0.0164, 0.046, o, 0.009, MID)
        f.rect(x, v + 0.012, 0.008, 0.005, o + 0.009, 0.0012, LED, **light())


def metal_unit(it: E, w: float, h: float, d: float) -> Face:
    """A UK metal enclosure with its lid folded up; gives the front."""
    it.box(0, d / 2, w, d, 0, h, OFF)
    f = it.front(0, h / 2, d)
    f.rect(0, 0, w - 0.012, h - 0.012, 0, 0.003, WHITE)
    # the lid stands up from its hinge at the top edge and leans back to the wall
    lid = h * 0.72
    it.poly("x", bar((d - 0.003, h + 0.002), (d - 0.05, h + lid), 0.004), 0, w, WHITE)
    it.cylx(0, d - 0.003, w - 0.02, 0.008, h + 0.002, GREY)
    for s in (-1, 1):
        it.poly("x", bar((d - 0.0095, h + 0.006), (d - 0.0565, h + lid), 0.014), s * (w / 2 - 0.002), 0.004, OFF)
        f.screw(s * (w / 2 - 0.018), -h / 2 + 0.02, 0.003)
    # the list of circuits, stuck inside the lid
    def on_lid(a: float) -> tuple[float, float]:
        return (d - 0.003 - 0.047 * a + 0.0025, h + 0.002 + (lid - 0.002) * a)

    it.poly("x", bar(on_lid(0.28), on_lid(0.82), 0.003), -w * 0.12, w * 0.55, PAPER)
    it.poly("x", bar(on_lid(0.42), on_lid(0.68), 0.003), w * 0.33, w * 0.16, YELLOW)
    return f


def uk_unit_6() -> E:
    it = E("consumer_unit_metal_open_6", "UK consumer unit, metal, 6 way", "energy")
    w, h, d = 0.26, 0.24, 0.1
    f = metal_unit(it, w, h, d)
    f = f.move(0, 0.012, 0.003)
    n = 10
    x0 = -n * 0.0178 / 2
    rail(f, 0, 0, n * 0.0178)
    main_switch(f, x0 + 0.0178, 0, 0.002)
    surge(f, x0 + 3 * 0.0178, 0, 0.002)
    for i in range(6):
        x = x0 + (4.5 + i) * 0.0178
        f.breaker(x, 0, 0.002, lever=BLUE if i < 2 else DARK)
        f.rect(x, -0.014, 0.006, 0.005, 0.008, 0.002, YELLOW)
    f.rect(0, -0.045, n * 0.0178, 0.015, 0, 0.001, OFF)
    for i in range(6):
        f.rect(x0 + (4.5 + i) * 0.0178, -0.045, 0.012, 0.009, 0.001, 0.0008, PAPER)
    for x in (-0.07, -0.02, 0.03):
        it.post(x, 0.045, 0.014, h, 0.03, OFF)
    return done(it, BOARD_TAGS, {"body": {WHITE, OFF}}, {"body": "case"}, SUPPLY, [status_slot("Surge protection")], electric=True, variant={"en": "Metal, open, 6-way"}, **UNIT, **on_wall(1.5))


def uk_unit_18() -> E:
    it = E("consumer_unit_metal_open_18", "UK consumer unit, metal, 18 way", "energy")
    w, h, d = 0.54, 0.26, 0.11
    f = metal_unit(it, w, h, d)
    f = f.move(0, 0.012, 0.003)
    m = 0.0178
    n = 26
    x0 = -n * m / 2
    rail(f, 0, 0, n * m)
    main_switch(f, x0 + m, 0, 0.002)
    surge(f, x0 + 3 * m, 0, 0.002)
    for k in (0, 1):
        a = x0 + (4 + 11 * k) * m
        rcd(f, a + m, 0, 0.002)
        for i in range(9):
            f.rect(a + (2.5 + i) * m, 0, m - 0.0014, 0.046, 0.002, 0.006, MODULE)
            f.rect(a + (2.5 + i) * m, 0.003, 0.0098, 0.013, 0.008, 0.008, (RED, BLUE, DARK)[0 if i < 2 else 1 if i < 5 else 2] if k == 0 else (BLUE if i < 4 else DARK))
    f.rect(0, -0.046, n * m, 0.014, 0, 0.001, PAPER)
    return done(it, BOARD_TAGS, {"body": {WHITE, OFF}}, {"body": "case"}, SUPPLY, [status_slot("Surge protection")], electric=True, variant={"en": "Metal, open, 18-way"}, **UNIT, **on_wall(1.5))


def fuse_box_old() -> E:
    it = E("fuse_box_wooden_old", "Old fuse box, wooden", "energy")
    w, h, d = 0.38, 0.5, 0.13
    porcelain, bake = "#efe9dc", "#33241d"
    it.box(0, 0.008, w, 0.016, 0, h, OAK_DARK)
    for s in (-1, 1):
        it.box(s * (w / 2 - 0.009), d / 2 + 0.004, 0.018, d - 0.008, 0, h, OAK)
    it.box(0, d / 2 + 0.004, w - 0.036, d - 0.008, 0, 0.018, OAK)
    it.box(0, d / 2 + 0.012, w + 0.04, d + 0.024, h, 0.02, OAK)
    it.box(0, d / 2 + 0.006, w + 0.02, d + 0.008, h - 0.018, 0.018, OAK_DARK)
    b = it.front(0, 0, 0.016)
    # the knife switch at the top
    b.rect(0, 0.4, 0.15, 0.1, 0, 0.016, bake)
    for s in (-1, 1):
        b.rect(s * 0.035, 0.4, 0.012, 0.08, 0.016, 0.014, BRASS)
        b.rect(s * 0.035, 0.4, 0.006, 0.062, 0.03, 0.02, COPPER)
    b.rect(0, 0.425, 0.095, 0.012, 0.05, 0.012, bake)
    b.disc(0, 0.425, 0.024, 0.062, 0.03, bake)
    for r in range(2):
        for i in range(3):
            u, v = (i - 1) * 0.1, 0.24 - r * 0.115
            b.disc(u, v, 0.078, 0, 0.018, porcelain)
            b.disc(u, v, 0.052, 0.018, 0.034, porcelain)
            b.disc(u, v, 0.022, 0.052, 0.003, (RED, YELLOW, GREEN, BLUE, RED, GREEN)[r * 3 + i])
            b.bar(u, v + 0.036, u, v + 0.062, 0.006, 0.002, 0.006, BROWN)
    for s in (-1, 1):
        b.bar(s * 0.035, 0.31, s * 0.035, 0.352, 0.008, 0.002, 0.007, BROWN)
    b.rect(0, 0.307, 0.21, 0.008, 0.002, 0.008, BROWN)
    b.rect(0, 0.19, 0.21, 0.008, 0.002, 0.008, BROWN)
    b.rect(0, 0.045, 0.14, 0.022, 0, 0.003, BRASS)
    return done(it, ["fuses", "porcelain", "vintage", "antique"], {"wood": {OAK, OAK_DARK}, "accent": {porcelain}}, {"wood": "wood", "accent": "second"}, SUPPLY, electric=True, variant={"en": "Old, wooden"}, **UNIT, **on_wall(1.5))


def german_cabinet() -> E:
    it = E("meter_cabinet_german", "German meter cabinet", "energy")
    w, h, d, t = 0.8, 1.1, 0.205, 0.012
    it.box(0, t / 2, w, t, 0, h, OFF)
    for s in (-1, 1):
        it.box(s * (w - t) / 2, d / 2, t, d - 0.008, 0, h, OFF)
        it.box(0, d / 2, w - 2 * t, d - 0.008, 0 if s < 0 else h - t, t, OFF)
    it.box(0, 0.085, 0.01, 0.15, t, h - 2 * t, OFF)
    b = it.front(0, 0, t)
    # left: the meter on its board, the main switch over it, the terminals under it
    b.rect(0, h / 2, w - 0.05, h - 0.05, 0, 0.05, WHITE)
    g = b.move(-0.2, 0, 0.05)
    g.rect(0, 0.6, 0.18, 0.27, 0, 0.055, "#3f454b", 0.1)
    g.rect(0, 0.67, 0.11, 0.045, 0.055, 0.003, LCD)
    g.rect(0, 0.672, 0.075, 0.018, 0.058, 0.0008, BLACK)
    g.disc(0.05, 0.585, 0.026, 0.055, 0.004, CHROME)
    g.disc(-0.05, 0.585, 0.008, 0.055, 0.003, RED, **light())
    g.rect(0, 0.51, 0.16, 0.05, 0.055, 0.006, MID)
    rail(g, 0, 0.86, 0.11)
    g.rect(0, 0.86, 0.108, 0.046, 0.002, 0.01, SHADE)
    g.rect(0, 0.864, 0.07, 0.015, 0.012, 0.012, BLACK)
    rail(g, 0, 0.24, 0.2)
    for k, c in enumerate((BROWN, BLACK, GREY, BLUE, EARTH)):
        g.rect(-0.08 + k * 0.04, 0.24, 0.032, 0.044, 0.002, 0.012, c)
    # right: rows of breakers behind a white cover
    g = b.move(0.2, 0, 0.05)
    m = 0.0178
    for r in range(3):
        v = 0.86 - r * 0.2
        rail(g, 0, v, 14 * m)
        rcd(g, -6 * m, v, 0.002, YELLOW)
        g.rect(m if r < 2 else -m, v, 12 * m if r < 2 else 8 * m, 0.046, 0.002, 0.006, MODULE)
        for i in range(3 if r < 2 else 2):  # the levers in groups of three circuits
            g.rect((-3 + 4 * i) * m, v + 0.003, 0.06, 0.012, 0.008, 0.008, DARK if r else MID)
    g.rect(0, 0.17, 0.3, 0.12, 0, 0.004, OFF)
    # two glazed doors
    for s in (-1, 1):
        k = {"bind": {"slot": "door", "kind": "open", "hinge": "left" if s < 0 else "right", "amount": 105 if s < 0 else 104}}
        x, dw, z = s * w / 4, w / 2 - 0.004, d + 0.004
        for e in (-1, 1):
            it.box(x + e * (dw / 2 - 0.02), z, 0.04, 0.014, 0.004, h - 0.008, WHITE, **k)
            it.box(x, z, dw - 0.08, 0.014, 0.004 if e < 0 else h - 0.044, 0.04, WHITE, **k)
        it.box(x, z, dw - 0.078, 0.004, 0.043, h - 0.086, GLASS, **k)
    it.box(-0.022, d + 0.0145, 0.014, 0.008, h / 2 - 0.05, 0.1, MID, bind={"slot": "door", "kind": "open", "hinge": "left", "amount": 105})
    return done(it, ["zählerschrank", "electricity meter", "fuse box", "breakers"], {"body": {WHITE, OFF}}, {"body": "case"}, SUPPLY, [{"id": "door", "kind": "contact"}, status_slot("Meter light")], electric=True, family="meter", variant={"en": "German cabinet"}, **on_wall(0.7))


def flat_door(it: E, x: float, y: float, w: float, h: float, z: float, color: str, sheet: str = PAPER, lines: int = 4) -> None:
    """A door opened flat against the wall, its list of circuits inside."""
    f = it.front(x, y, 0.004)
    f.rect(0, 0, w, h, 0, 0.012, color)
    f.rect(0, 0.01, w * 0.68, h * 0.6, 0.012, 0.001, sheet)
    for k in range(lines):
        f.rect(-w * 0.03, 0.01 + h * (0.2 - 0.4 * k / max(lines - 1, 1)), w * 0.5, 0.003, 0.013, 0.0006, GREY)


def german_sub() -> E:
    it = E("sub_board_german_flush", "German sub-board, flush", "energy")
    w, h, m = 0.36, 0.52, 0.0178
    f = it.front(0, h / 2)
    f.rect(0, 0, w, h, 0, 0.012, WHITE, 0.3)
    f.rect(0, 0, w - 0.05, h - 0.05, 0.012, 0.01, OFF)
    g = f.move(0, 0, 0.022)
    for r in range(3):
        v = 0.15 - r * 0.145
        rail(g, 0, v, 12 * m)
        if r < 2:
            rcd(g, -5 * m, v, 0.002, YELLOW)
        n = (10, 9, 7)[r]
        first = -3.5 if r < 2 else -5.5
        g.rect((first + (n - 1) / 2) * m, v, n * m - 0.0014, 0.046, 0.002, 0.006, MODULE)
        for i in range(n):
            u = (first + i) * m
            if r == 2 and i > 4:
                g.disc(u, v + 0.012, 0.005, 0.008, 0.001, LED, **light())
            else:
                g.rect(u, v + 0.003, 0.0098, 0.012, 0.008, 0.007, MID)
        g.rect(0, v - 0.041, 12 * m, 0.013, 0, 0.001, PAPER)
    # the smoked door, open to the left
    k = 0.012
    it.box(-w / 2 + 0.008, 0.012 + 0.15, 0.005, 0.29, 0.02, h - 0.04, GLASS)
    it.box(-w / 2 + 0.008, 0.012 + 0.302, 0.008, k, 0.02, h - 0.04, WHITE)
    it.box(-w / 2 + 0.008, 0.012 + 0.006, 0.008, k, 0.02, h - 0.04, WHITE)
    for y in (0.02, h - 0.032):
        it.box(-w / 2 + 0.008, 0.012 + 0.154, 0.008, 0.29, y, k, WHITE)
    return done(it, [*BOARD_TAGS, "flat"], {"body": {WHITE, OFF}}, {"body": "case"}, ["hall", "utility", "wardrobe", "cellar"], [status_slot("Relay lights")], electric=True, variant={"en": "German, flush"}, **UNIT, **on_wall(1.2))


def french_board() -> E:
    it = E("board_french_main_breaker", "French board with a main breaker", "energy")
    w, h, m = 0.27, 0.86, 0.0178
    it.box(0, 0.02, w, 0.04, 0, h, OFF)
    for s in (-1, 1):
        it.box(s * (w / 2 + 0.004), 0.024, 0.008, 0.048, 0, h, WHITE)
    # the board above
    f = it.front(0, 0, 0.04)
    f.rect(0, 0.6, 0.25, 0.44, 0, 0.045, WHITE, 0.15)
    g = f.move(0, 0, 0.045)
    for r in range(3):
        v = 0.745 - r * 0.135
        rail(g, 0, v, 12 * m)
        rcd(g, -5 * m, v, 0.002, YELLOW)
        n = 8 if r < 2 else 5
        g.rect((-3.5 + (n - 1) / 2) * m, v, n * m - 0.0014, 0.046, 0.002, 0.006, MODULE)
        for i in range(n):
            g.rect((-3.5 + i) * m, v + 0.003, 0.0098, 0.013, 0.008, 0.008, BLUE if r == 0 else DARK)
        g.rect(0, v - 0.036, 12 * m, 0.012, 0, 0.001, PAPER)
    # the main breaker below, on its own plate
    f.rect(0, 0.2, 0.24, 0.3, 0, 0.006, WHITE)
    f.rect(0, 0.2, 0.11, 0.2, 0.006, 0.07, "#4a5056", 0.12)
    b = f.move(0, 0.2, 0.076)
    b.rect(0, 0.035, 0.07, 0.05, 0, 0.004, SHADE)
    b.rect(0, 0.037, 0.022, 0.026, 0.004, 0.018, BLACK)
    b.disc(-0.028, -0.03, 0.019, 0, 0.008, RED)
    b.disc(0.0, -0.03, 0.019, 0, 0.008, GREEN)
    b.disc(0.028, -0.03, 0.011, 0, 0.005, YELLOW)
    b.rect(0, -0.066, 0.07, 0.018, 0, 0.001, OFF)
    return done(it, [*BOARD_TAGS, "disjoncteur"], {"body": {WHITE, OFF}}, {"body": "case"}, SUPPLY, electric=True, variant={"en": "French"}, **UNIT, **on_wall(0.9))


def italian_board() -> E:
    it = E("board_italian_flush", "Italian flush board", "energy")
    w, h, m = 0.33, 0.235, 0.0178
    f = it.front(0, h / 2)
    f.poly(soft(w, h, 0.045), 0, 0.012, WHITE)
    f.poly(soft(w - 0.03, h - 0.03, 0.034), 0.012, 0.01, OFF)
    g = f.move(0, -0.012, 0.022)
    rail(g, 0, 0, 12 * m)
    main_switch(g, -5 * m, 0, 0.002, color=DARK)
    rcd(g, -3 * m, 0, 0.002)
    for i in range(8):
        g.breaker((-1.5 + i) * m, 0, 0.002, lever=(ORANGE if i % 4 == 0 else MID))
    g.rect(0, -0.045, 12 * m, 0.013, 0, 0.001, PAPER)
    # the smoked lid, lifted up on its hinges
    top = h - 0.022
    it.poly("x", bar((0.026, top), (0.13, top + 0.085), 0.005), 0, w - 0.05, "#5c7f88")
    it.poly("x", bar((0.121, top + 0.0775), (0.133, top + 0.0875), 0.012), 0, w - 0.05, WHITE)
    it.cylx(0, 0.026, w - 0.09, 0.009, top - 0.001, WHITE)
    return done(it, [*BOARD_TAGS, "centralino"], {"body": {WHITE, OFF}}, {"body": "case"}, SUPPLY, electric=True, variant={"en": "Italian, flush"}, **UNIT, **on_wall(1.45))


def us_panel() -> E:
    it = E("breaker_panel_us", "US breaker panel", "energy")
    w, h, steel = 0.37, 0.76, "#8f979c"
    f = it.front(0, h / 2)
    f.rect(0, 0, w, h, 0, 0.012, steel)
    f.rect(0, 0, w - 0.05, h - 0.06, 0.012, 0.004, "#a7aeb2")
    g = f.move(0, 0, 0.016)
    g.rect(0, -0.03, 0.17, 0.57, 0, 0.002, DARK)
    g.rect(0, 0.29, 0.1, 0.06, 0, 0.012, BLACK)
    g.rect(0, 0.29, 0.026, 0.034, 0.012, 0.014, SHADE)
    for r in range(10):
        for s in (-1, 1):
            v = 0.215 - r * 0.0535
            two = r in (0, 1) and s < 0
            g.rect(s * 0.041, v, 0.078, 0.049, 0.002, 0.01, BLACK)
            g.rect(s * 0.022, v, 0.02, 0.03 if two else 0.015, 0.012, 0.009, SHADE if two else "#d8dcdd")
    for s in (-1, 1):
        g.rect(s * 0.108, -0.03, 0.03, 0.56, 0, 0.001, PAPER)
    flat_door(it, -w / 2 - 0.166, h / 2, w - 0.05, h - 0.06, 0, steel, lines=6)
    for y in (0.17, h - 0.17):
        it.post(-w / 2 - 0.003, 0.012, 0.01, y - 0.03, 0.06, MID)
    f = it.front(-w / 2 - 0.166, h / 2, 0.016)
    f.rect(-0.14, 0, 0.018, 0.05, 0, 0.004, DARK)
    return done(it, [*BOARD_TAGS, "american"], {"metal": {steel, "#a7aeb2"}}, {"metal": "case"}, SUPPLY, electric=True, variant={"en": "US"}, **UNIT, **on_wall(1.0))


def spanish_board() -> E:
    it = E("board_spanish_small", "Spanish small board", "energy")
    w, h, m = 0.27, 0.2, 0.0178
    f = it.front(0, h / 2)
    f.rect(0, 0, w, h, 0, 0.014, WHITE, 0.2)
    f.rect(0, 0, w - 0.03, h - 0.03, 0.014, 0.004, OFF)
    g = f.move(0, 0.008, 0.018)
    n = 11
    rail(g, 0, 0, n * m)
    x0 = -n * m / 2
    main_switch(g, x0 + m, 0, 0.002, color=DARK)
    rcd(g, x0 + 3 * m, 0, 0.002)
    for i in range(7):
        g.breaker(x0 + (4.5 + i) * m, 0, 0.002, lever=(MID, MID, ORANGE, BLUE, BLUE, GREEN, GREEN)[i])
    for i in range(3):
        g.rect(x0 + (4.7 + i * 2.6) * m, -0.045, 0.036, 0.014, 0, 0.001, PAPER)
    # the solid door, open flat to the right
    d = it.front(w / 2 + 0.128, h / 2, 0.002)
    d.rect(0, 0, 0.24, h - 0.03, 0, 0.013, WHITE)
    d.rect(-0.01, 0, 0.16, 0.12, 0.013, 0.001, PAPER)
    for k in range(4):
        d.rect(-0.02, 0.036 - k * 0.024, 0.11, 0.003, 0.014, 0.0006, GREY)
        d.rect(-0.076, 0.036 - k * 0.024, 0.006, 0.006, 0.014, 0.0006, (ORANGE, BLUE, GREEN, MID)[k])
    d.rect(0.106, 0, 0.009, 0.05, 0.013, 0.004, OFF)
    for v in (-0.05, 0.05):
        it.post(w / 2 + 0.003, 0.016, 0.009, h / 2 + v - 0.015, 0.03, SHADE)
    return done(it, [*BOARD_TAGS, "flat"], {"body": {WHITE, OFF}}, {"body": "case"}, ["hall", "utility", "kitchen"], electric=True, variant={"en": "Spanish, small"}, **UNIT, **on_wall(1.55))


def garage_board() -> E:
    it = E("garage_board_2way", "Garage board, two way", "energy")
    w, h, d, m = 0.15, 0.2, 0.09, 0.0178
    it.box(0, d / 2, w, d, 0, h, SHADE)
    f = it.front(0, h / 2, d)
    f.rect(0, 0, w - 0.01, h - 0.01, 0, 0.004, PALE)
    g = f.move(0, 0.006, 0.004)
    rail(g, 0, 0, 5 * m)
    rcd(g, -1.5 * m, 0, 0.002)
    for i in range(2):
        g.breaker((0.0 + i) * m, 0, 0.002, lever=RED if i else BLUE)
    g.disc(2 * m, 0, 0.011, 0.002, 0.008, LED, **light())
    g.rect(-0.018, -0.045, 0.05, 0.013, 0, 0.001, PAPER)
    g.rect(0.032, -0.045, 0.03, 0.013, 0, 0.001, YELLOW)
    it.poly("x", bar((d + 0.004, h - 0.03), (d + 0.075, h + 0.025), 0.004), 0, w - 0.03, "#7f9aa3")
    it.cylx(0, d + 0.004, w - 0.05, 0.008, h - 0.031, MID)
    it.post(-0.03, 0.04, 0.03, h - 0.001, 0.012, DARK)
    it.post(-0.03, 0.04, 0.016, h, 0.13, BLACK)
    for x in (-0.035, 0.035):
        it.post(x, 0.04, 0.028, -0.012, 0.014, SHADE)
        it.post(x, 0.04, 0.02, -0.16, 0.15, WHITE)
    return done(it, [*BOARD_TAGS, "sub board"], {"body": {SHADE, PALE}}, {"body": "case"}, ["garage", "shed", "workshop", "summerhouse"], [status_slot("Power light")], electric=True, family="distribution_board", variant={"en": "2-way"}, **on_wall(1.25))


def isolator() -> E:
    it = E("isolator_switch_main", "Isolator switch", "energy")
    w, h, d = 0.09, 0.13, 0.065
    it.rbox(0, d / 2, w, d, 0, h, WHITE, 0.1)
    f = it.front(0, h / 2, d)
    f.rect(0, 0.004, 0.056, 0.062, 0, 0.0025, SHADE)
    f.rect(0, 0.004, 0.046, 0.05, 0.0025, 0.004, OFF)
    f.rect(0, 0.007, 0.034, 0.018, 0.0065, 0.014, RED)
    f.rect(0, -0.0135, 0.018, 0.005, 0.0065, 0.0008, RED)
    f.rect(0, 0.0245, 0.018, 0.005, 0.0065, 0.0008, GREEN)
    f.rect(0, -0.045, 0.05, 0.013, 0, 0.001, YELLOW)
    for v in (-0.045, 0.052):
        for s in (-1, 1):
            f.screw(s * 0.036, v, 0)
    for s in (-1, 1):
        for k, c in ((-1, GREY), (1, GREY)):
            it.post(s * 0.018, 0.03, 0.02, -0.006 if k < 0 else h - 0.006, 0.012, DARK)
            it.post(s * 0.018, 0.03, 0.0125, -0.12 if k < 0 else h + 0.002, 0.118, c)
        it.post(s * 0.018, 0.03, 0.009, -0.15, 0.032, BROWN if s < 0 else BLUE)
    return done(it, ["main switch", "double pole", "cut off", "tails"], {"body": {WHITE}, "accent": {RED}}, {"body": "case", "accent": "buttons"}, SUPPLY, electric=True, **on_wall(1.3))


def isolator_rotary() -> E:
    it = E("rotary_isolator_heat_pump", "Rotary isolator for a heat pump", "energy")
    w, h, d = 0.1, 0.145, 0.07
    it.rbox(0, d / 2, w, d, 0, h, PALE, 0.12)
    f = it.front(0, h / 2, d)
    f.rect(0, 0, w - 0.02, h - 0.022, 0, 0.006, OFF)
    f.poly(soft(0.068, 0.068, 0.008), 0.006, 0.005, YELLOW)
    f.disc(0, 0, 0.054, 0.011, 0.008, RED)
    f.rect(0, 0, 0.017, 0.056, 0.019, 0.02, RED)
    f.rect(0, 0.018, 0.003, 0.016, 0.039, 0.001, WHITE)
    f.rect(0, 0.0445, 0.012, 0.007, 0.006, 0.001, BLACK)
    f.rect(-0.031, -0.045, 0.012, 0.007, 0.006, 0.001, BLACK)
    for s in (-1, 1):
        for v in (-0.0525, 0.0525):
            f.screw(s * 0.032, v, 0.006, 0.008)
    # the supply comes up from below, the flexible conduit goes round to the unit
    it.post(-0.024, 0.035, 0.03, -0.014, 0.016, DARK)
    it.post(-0.024, 0.035, 0.016, -0.2, 0.188, BLACK)
    it.post(0.024, 0.035, 0.034, -0.016, 0.018, DARK)
    b = it.front(0, 0, 0.024)
    b.cable([(0.024, -0.012), (0.026, -0.07), (0.055, -0.125), (0.12, -0.142), (0.2, -0.142)], 0.022, 0, MID, 2, 3)
    for k in range(9):
        it.cylx(0.105 + k * 0.011, 0.035, 0.005, 0.026, -0.1415, MID)
    return done(it, ["switch disconnector", "outdoor", "air conditioning", "cut off"], {"body": {PALE, OFF}, "accent": {RED}}, {"body": "case", "accent": "buttons"}, ["garden", "utility", "plantroom", "terrace"], electric=True, **on_wall(0.9))


def meter_eu() -> E:
    it = E("smart_meter_european", "Smart meter, European", "energy")
    w, h, d = 0.17, 0.27, 0.07
    it.rbox(0, d / 2, w, d, 0.075, h - 0.075, WHITE, 0.12)
    it.rbox(0, d / 2 - 0.006, w - 0.006, d - 0.012, 0, 0.082, SHADE, 0.1)
    f = it.front(0, 0, d)
    f.rect(0, 0.205, 0.14, 0.09, 0, 0.003, "#3f454b")
    f.rect(0, 0.222, 0.115, 0.042, 0.003, 0.0015, LCD)
    for k, u in enumerate((-0.04, -0.024, -0.008, 0.008, 0.024)):
        f.rect(u, 0.222, 0.009, 0.019, 0.0045, 0.0007, BLACK)
        f.rect(u, 0.2225, 0.0045, 0.0055 if k % 2 else 0.013, 0.0052, 0.0004, LCD)
    f.rect(0.045, 0.217, 0.012, 0.007, 0.0045, 0.0007, BLACK)
    f.disc(-0.045, 0.18, 0.02, 0.003, 0.003, CHROME)
    f.disc(-0.045, 0.18, 0.009, 0.006, 0.001, BLACK)
    f.disc(0.0, 0.18, 0.0065, 0.003, 0.0018, RED, **light())
    f.disc(0.045, 0.18, 0.016, 0.003, 0.004, BLUE)
    f.rect(-0.02, 0.125, 0.085, 0.032, 0, 0.001, PAPER)
    for k in range(12):
        f.rect(-0.053 + k * 0.006, 0.128, 0.002 + 0.0015 * (k % 3 == 0), 0.018, 0.001, 0.0005, BLACK)
    f.rect(0.055, 0.125, 0.026, 0.026, 0, 0.001, GREEN)
    for s in (-1, 1):
        it.front(0, 0, d - 0.012).disc(s * 0.06, 0.035, 0.013, 0, 0.004, BRASS)
    for k, c in enumerate((BROWN, BLACK, GREY, BLUE)):
        it.post(-0.045 + k * 0.03, 0.03, 0.011, -0.07, 0.075, c)
    return done(it, ["three-phase", "electricity meter", "digital", "import export"], {"body": {WHITE}, "accent": {SHADE}}, {"body": "case", "accent": "second"}, SUPPLY, [status_slot("Meter light")], electric=True, family="meter", variant={"en": "European, three-phase"}, **on_wall(1.3))


def meter_disc() -> E:
    it = E("electricity_meter_disc_old", "Old disc meter", "energy")
    case = "#2b2725"
    y = 0.17
    it.box(0, 0.009, 0.2, 0.018, 0, 0.31, OAK_DARK)
    f = it.front(0, y, 0.018)
    f.disc(0, 0, 0.172, 0, 0.05, case)
    f.disc(0, 0, 0.16, 0.05, 0.02, case)
    f.rect(0, -0.1, 0.12, 0.055, 0, 0.055, case, 0.15)
    g = f.move(0, 0, 0.07)
    g.poly(ngon(0.071, 24), 0, 0.003, "#efe9dc")
    # the counter: black drums with white figures, the last one red
    g.rect(0, 0.03, 0.084, 0.02, 0.003, 0.002, BLACK)
    for k in range(6):
        g.rect(-0.033 + k * 0.0132, 0.03, 0.0112, 0.016, 0.005, 0.0012, RED if k == 5 else "#34383d")
        g.rect(-0.033 + k * 0.0132, 0.03, (0.002, 0.005, 0.0045, 0.002, 0.005, 0.0045)[k], 0.0105, 0.0062, 0.0006, WHITE)
    # the window with the turning disc
    g.rect(0, -0.014, 0.1, 0.018, 0.003, 0.0012, BLACK)
    turn = {"bind": {"slot": "running", "kind": "spin", "axis": "y", "amount": 16}}
    zc = 0.018 + 0.07 - 0.03
    it.post(0, zc, 0.084, y - 0.0155, 0.003, CHROME, **turn)
    it.box(0, zc + 0.0395, 0.012, 0.006, y - 0.0162, 0.0044, RED, **turn)
    g.rect(0, -0.043, 0.075, 0.013, 0.003, 0.001, "#cfc6b3")
    g.rect(0, -0.041, 0.05, 0.002, 0.004, 0.0006, BLACK)
    g.rect(0, -0.045, 0.036, 0.002, 0.004, 0.0006, BLACK)
    f.ring(0, 0, 0.08, 0.071, 0.07, 0.012, BRASS)
    for a in (45, 135, 225, 315):
        f.disc(0.0755 * math.cos(math.radians(a)), 0.0755 * math.sin(math.radians(a)), 0.009, 0.082, 0.003, CHROME)
    for s in (-1, 1):
        f.disc(s * 0.04, -0.1, 0.011, 0.055, 0.004, BRASS)
        it.post(s * 0.022, 0.035, 0.013, -0.05, 0.1, "#4a3b31")
    return done(it, ["ferraris meter", "electricity meter", "vintage", "spinning wheel"], {"body": {case}, "wood": {OAK_DARK}}, {"body": "case", "wood": "wood"}, SUPPLY, [{"id": "running", "kind": "power", "name": {"en": "Power in use"}}], electric=True, family="meter", variant={"en": "Old, with a disc"}, **on_wall(1.4))


def meter_box() -> E:
    it = E("meter_box_outside_white", "Outside meter box, white", "energy")
    w, h, d, t = 0.4, 0.56, 0.17, 0.008
    it.box(0, t / 2, w, t, 0, h, WHITE)
    for s in (-1, 1):
        it.box(s * (w - t) / 2, d / 2, t, d - 0.004, 0, h, WHITE)
    it.box(0, d / 2, w - 2 * t, d - 0.004, 0, t, WHITE)
    it.poly("x", [(0, h - 0.004), (d + 0.03, h - 0.004), (d + 0.03, h + 0.006), (0, h + 0.03)], 0, w + 0.03, WHITE)
    # behind the door: a board with the meter, the cut-out and the tails
    b = it.front(0, 0, t)
    b.rect(0, h / 2, w - 0.05, h - 0.06, 0, 0.016, OAK)
    b.rect(-0.05, 0.36, 0.14, 0.21, 0.016, 0.06, "#4a5056", 0.1)
    b.rect(-0.05, 0.405, 0.09, 0.035, 0.076, 0.002, LCD)
    b.disc(-0.05, 0.345, 0.008, 0.076, 0.002, RED, **light())
    b.rect(0.09, 0.15, 0.075, 0.13, 0.016, 0.05, BLACK, 0.12)
    b.rect(0.09, 0.17, 0.04, 0.05, 0.066, 0.012, MID)
    b.cable([(-0.06, 0.262), (-0.058, 0.215), (-0.035, 0.175), (0.01, 0.16), (0.058, 0.158)], 0.012, 0.02, GREY, 1)
    b.cable([(0.09, 0.09), (0.09, 0.05), (0.088, 0.006)], 0.022, 0.02, BLACK, 1)
    k = {"bind": {"slot": "door", "kind": "open", "hinge": "left", "amount": 110}}
    f = it.front(0, h / 2, d)
    f.rect(0, -0.002, w - 0.006, h - 0.012, 0, 0.01, WHITE, **k)
    f.rect(0, -0.002, w - 0.07, h - 0.076, 0.01, 0.005, OFF, **k)
    f.disc(w / 2 - 0.02, 0.0, 0.017, 0.01, 0.003, MID, **k)
    f.poly([(w / 2 - 0.0245, -0.0025), (w / 2 - 0.0155, -0.0025), (w / 2 - 0.02, 0.005)], 0.013, 0.001, BLACK, **k)
    f.poly([(-0.038, 0.12), (0.038, 0.12), (0, 0.186)], 0.015, 0.0012, BLACK, **k)
    f.poly([(-0.0315, 0.1238), (0.0315, 0.1238), (0, 0.1785)], 0.0162, 0.0008, YELLOW, **k)
    f.poly([(0.004, 0.16), (-0.009, 0.143), (-0.001, 0.143), (-0.005, 0.128), (0.009, 0.147), (0.001, 0.147)], 0.017, 0.0006, BLACK, **k)
    for v in (-0.17, 0.17):
        f.rect(-w / 2 + 0.006, v, 0.008, 0.05, 0.01, 0.004, SHADE, **k)
    return done(it, ["electricity meter", "meter cupboard", "outdoor cabinet", "grp"], {"body": {WHITE, OFF}}, {"body": "case"}, ["garden", "porch", "garage", "carport"], [{"id": "door", "kind": "contact"}, status_slot("Meter light")], electric=True, family="meter", variant={"en": "Outside, in a box"}, **on_wall(0.6))


def meter_display() -> E:
    it = E("energy_display_table", "Smart meter display", "energy")
    a = math.radians(14)

    # a slab that leans back: every layer is a side view pushed across x
    def slab(x: float, w: float, y0: float, y1: float, o: float, t: float, color: str, **kw) -> None:
        def at(y: float, out: float) -> tuple[float, float]:
            return (0.03 - math.sin(a) * y + math.cos(a) * out, 0.006 + math.cos(a) * y + math.sin(a) * out)

        it.poly("x", [at(y0, o), at(y1, o), at(y1, o + t), at(y0, o + t)], x, w, color, **kw)

    slab(0, 0.15, 0, 0.1, -0.016, 0.016, WHITE)
    slab(0, 0.136, 0.02, 0.092, 0, 0.002, BLACK)
    # the dial: coloured blocks that rise from green to red, the cost in figures and the bars of the day
    for i in range(9):
        c = GREEN if i < 4 else AMBER if i < 7 else RED
        k = 0.004 + 0.0022 * i
        slab(-0.052 + i * 0.0066, 0.005, 0.05, 0.05 + k + 0.008, 0.002, 0.0008, c)
    for k, x in enumerate((-0.05, -0.04, -0.026, -0.016)):
        slab(x, 0.007, 0.028, 0.041, 0.002, 0.0008, WHITE)
        slab(x, 0.0034, 0.0315 if k % 2 else 0.0305, 0.0345 if k % 2 else 0.0385, 0.0028, 0.0005, BLACK)
    for i, v in enumerate((0.012, 0.02, 0.015, 0.03, 0.038, 0.026, 0.018)):
        slab(0.017 + i * 0.0072, 0.005, 0.03, 0.03 + v, 0.002, 0.0008, "#5bb7e8")
    slab(0, 0.05, 0.008, 0.0115, 0, 0.002, GREEN, **light("power"))
    for i in range(3):
        slab(0.043 + i * 0.012, 0.007, 0.0065, 0.0125, 0, 0.002, SHADE)
    it.poly("x", [(-0.045, 0), (0.048, 0), (0.048, 0.007), (0.02, 0.012), (-0.045, 0.006)], 0, 0.09, OFF)
    it.poly("x", bar((-0.04, 0.003), (0.002, 0.07), 0.006), 0, 0.05, OFF)
    return done(it, ["in-home display", "energy monitor", "ihd", "consumption"], {"body": {WHITE, OFF}}, {"body": "case"}, ["kitchen", "living", "hall"], [on_slot("Status light")], electric=True, mount="surface", family="energy_display", variant={"en": "Colour screen"})


def surge_box() -> E:
    it = E("surge_arrester_box", "Surge arrester box", "energy")
    w, h, m = 0.17, 0.2, 0.0178
    it.box(0, 0.03, w, 0.06, 0, h, PALE)
    f = it.front(0, h / 2, 0.06)
    rail(f, 0, 0.01, 7 * m)
    f.rect(0, 0.01, 7 * m, 0.034, 0.002, 0.004, CHROME)
    for i, c in enumerate((RED, RED, RED, "#3f8fc4")):
        u = (-2.25 + i * 1.5) * m
        f.rect(u, 0.01, 0.024, 0.075, 0.002, 0.012, OFF)
        f.rect(u, 0.012, 0.021, 0.044, 0.014, 0.014, c)
        f.rect(u, 0.024, 0.01, 0.006, 0.028, 0.0015, LED, **light())
    for i, c in enumerate((BROWN, BLACK, GREY, BLUE)):
        u = (-2.25 + i * 1.5) * m
        f.bar(u, 0.045, u, h / 2 - 0.004, 0.0065, 0.004, 0.006, c)
    f.rect(0, -0.045, 0.115, 0.008, 0.002, 0.006, COPPER)
    for s in (-1, 1):
        it.box(s * (w / 2 - 0.003), 0.078, 0.006, 0.036, 0.0, h, GLASS)
        it.box(0, 0.078, w - 0.012, 0.036, 0 if s < 0 else h - 0.006, 0.006, GLASS)
        for v in (0.012, h - 0.012):
            it.cylz(s * (w / 2 - 0.013), 0.079, 0.04, 0.014, v, GREY)
    it.box(0, 0.0975, w, 0.004, 0, h, GLASS)
    f.bar(0.03, -0.045, 0.03, -h / 2 + 0.002, 0.009, 0.004, 0.008, EARTH)
    it.post(0.03, 0.04, 0.028, -0.012, 0.014, DARK)
    it.post(0.03, 0.04, 0.012, -0.12, 0.11, EARTH)
    it.post(-0.03, 0.04, 0.03, h - 0.002, 0.012, DARK)
    it.post(-0.03, 0.04, 0.018, h, 0.1, BLACK)
    return done(it, ["lightning protection", "spd", "overvoltage", "lightning"], {"body": {PALE}}, {"body": "case"}, SUPPLY, [status_slot("Protection")], electric=True, **on_wall(1.3))


def generator_inlet() -> E:
    it = E("generator_inlet_box", "Generator inlet", "energy")
    w, h, d = 0.14, 0.2, 0.1
    it.poly("x", [(0, 0), (d - 0.025, 0), (d, 0.03), (d, h - 0.03), (d - 0.012, h), (0, h)], 0, w, PALE)
    f = it.front(0, 0, d)
    c = 0.085
    f.disc(0, c, 0.09, 0, 0.008, "#2d6fb8")
    # the collar with the pins in it: a tube seen from the front
    f.ring(0, c, 0.038, 0.032, 0.008, 0.04, "#2d6fb8")
    f.disc(0, c, 0.064, 0.008, 0.004, DARK)
    for a in (90, 210, 330):
        f.disc(0.017 * math.cos(math.radians(a)), c + 0.017 * math.sin(math.radians(a)), 0.0075 if a != 90 else 0.0095, 0.012, 0.028, CHROME)
    # the sprung lid, lifted
    y = c + 0.041
    it.poly("x", bar((d + 0.01, y), (d + 0.07, y + 0.045), 0.007), 0, 0.078, "#2d6fb8")
    it.cylx(0, d + 0.01, 0.05, 0.012, y, DARK)
    f.poly([(-0.012, 0.166), (0.004, 0.166), (0.0, 0.178), (0.012, 0.178), (-0.004, 0.194), (-0.001, 0.182), (-0.012, 0.182)], 0, 0.001, YELLOW)
    f.disc(0.045, 0.165, 0.009, 0, 0.003, LED, **lamp())
    f.screw(-0.055, 0.165, 0, 0.009)
    f.screw(-0.055, 0.035, 0, 0.009)
    f.screw(0.055, 0.035, 0, 0.009)
    it.post(0, 0.05, 0.034, h - 0.002, 0.014, DARK)
    it.post(0, 0.05, 0.022, h, 0.12, GREY)
    return done(it, ["backup power", "power cut", "inlet socket", "emergency supply"], {"body": {PALE}, "accent": {"#2d6fb8"}}, {"body": "case", "accent": "second"}, ["garage", "garden", "utility", "shed"], [on_slot("Generator power")], electric=True, **on_wall(1.0))


def changeover() -> E:
    it = E("changeover_switch_generator", "Changeover switch", "energy")
    w, h, d = 0.22, 0.3, 0.13
    it.box(0, d / 2, w, d, 0, h, PALE)
    f = it.front(0, h / 2, d)
    f.rect(0, 0, w - 0.014, h - 0.014, 0, 0.004, OFF)
    c = -0.03
    f.disc(0, c, 0.12, 0.004, 0.004, "#3f454b")
    # I - 0 - II round the dial
    for u, v, n in ((-0.047, c + 0.0, 1), (0.047, c + 0.0, 2)):
        for k in range(n):
            f.rect(u + (k - (n - 1) / 2) * 0.006, v, 0.0028, 0.015, 0.008, 0.001, WHITE)
    f.ring(0, c + 0.048, 0.0065, 0.004, 0.008, 0.001, WHITE)
    f.disc(0, c, 0.056, 0.008, 0.012, BLACK)
    f.bar(0.022, c, -0.037, c, 0.018, 0.02, 0.026, RED)
    f.rect(-0.026, c, 0.014, 0.003, 0.046, 0.001, WHITE)
    for u, color, slot in ((-0.05, LED, "mains"), (0.05, AMBER, "generator")):
        f.disc(u, 0.085, 0.026, 0.004, 0.005, CHROME)
        f.disc(u, 0.085, 0.019, 0.009, 0.006, color, **lamp(slot))
        f.rect(u, 0.062, 0.044, 0.01, 0.004, 0.001, PAPER)
        f.rect(u, 0.062, 0.028 if u < 0 else 0.034, 0.003, 0.005, 0.0006, BLACK)
    for s in (-1, 1):
        for v in (-0.128, 0.128):
            f.screw(s * 0.09, v, 0.004, 0.009)
    for x, col in ((-0.06, BLACK), (0.0, GREY), (0.06, ORANGE)):
        it.post(x, 0.06, 0.034, -0.014, 0.016, DARK)
        it.post(x, 0.06, 0.018, -0.13, 0.12, col)
    slots = [on_slot("Mains", "mains"), on_slot("Generator", "generator")]
    return done(it, ["transfer switch", "backup power", "power cut", "mains or generator"], {"body": {PALE, OFF}, "accent": {RED}}, {"body": "case", "accent": "handles"}, SUPPLY, slots, electric=True, **on_wall(1.2))


def junction_open() -> E:
    it = E("junction_box_open", "Junction box, open", "energy")
    s, d, t = 0.11, 0.05, 0.004
    it.box(0, t / 2, s, t, 0, s, PALE)
    for k in (-1, 1):
        it.box(k * (s - t) / 2, d / 2 + t / 2, t, d - t, 0, s, PALE)
        it.box(0, d / 2 + t / 2, s - 2 * t, d - t, 0 if k < 0 else s - t, t, PALE)
        for y in (0.011, s - 0.011):
            it.cylz(k * (s / 2 - 0.011), d / 2, d - 0.006, 0.012, y, PALE)
    # one cable from each of three sides, with its gland
    for x, y in ((-1, 0.055), (1, 0.055)):
        it.cylx(x * (s / 2 + 0.005), 0.026, 0.014, 0.024, y, MID)
        it.cylx(x * (s / 2 + 0.05), 0.026, 0.085, 0.011, y, WHITE)
    it.post(0, 0.026, 0.024, s - 0.002, 0.014, MID)
    it.post(0, 0.026, 0.011, s + 0.01, 0.085, WHITE)
    f = it.front(0, s / 2, 0.014)
    # wires in smooth bends to three clear connectors with orange levers
    for i, c in enumerate((BROWN, BLUE, EARTH)):
        o = 0.002 + i * 0.0045
        u = (-0.022, 0.0, 0.022)[i]
        f.cable([(-0.053, -0.004 + i * 0.004), (-0.036, 0.004 + i * 0.005), (u - 0.006, 0.008), (u - 0.004, -0.014)], 0.0036, o, c, 1, 1)
        f.cable([(0.053, -0.004 + i * 0.004), (0.038, 0.012 + i * 0.004), (u + 0.007, 0.012), (u + 0.004, -0.014)], 0.0036, o + 0.0005, c, 1, 1)
        f.cable([(-0.004 + i * 0.004, 0.053), (-0.004 + i * 0.004, 0.036), (u, 0.015), (u, -0.014)], 0.0036, o + 0.001, c, 1, 1)
        f.rect(u, -0.024, 0.0185, 0.022, 0, 0.0145, "#dfe6e4")
        for k in range(3):
            f.rect(u + (k - 1) * 0.0058, -0.023, 0.0045, 0.013, 0.0145, 0.003, ORANGE)
    # the lid hangs open from its strap
    it.box(0, d - 0.002, 0.014, 0.003, -0.014, 0.02, PALE)
    g = it.front(0, -0.014 - s / 2, d - 0.0035)
    g.rect(0, 0, s, s, 0, 0.006, OFF)
    g.rect(0, 0, s - 0.014, s - 0.014, 0.006, 0.003, SHADE)
    it.box(0, 0.024, 0.014, 0.05, -0.0105, 0.004, PALE)
    return done(it, ["connector box", "wiring", "splice", "lever connectors"], {"body": {PALE, OFF, SHADE}}, {"body": "case"}, ["garage", "utility", "loft", "cellar"], **on_wall(1.9))


def junction_round() -> E:
    it = E("junction_box_round", "Junction box, round", "energy")
    y, col = 0.045, WHITE
    f = it.front(0, y)
    f.poly(ngon(0.045, 24), 0, 0.024, col)
    f.poly(ngon(0.0465, 24), 0.024, 0.006, OFF)
    f.poly(ngon(0.04, 24), 0.03, 0.004, col)
    for s in (-1, 1):
        f.disc(s * 0.028, 0, 0.0085, 0.034, 0.0016, BRASS)
        f.rect(s * 0.028, 0, 0.0065, 0.0012, 0.0356, 0.0005, BLACK)
        it.box(s * 0.048, 0.011, 0.016, 0.014, y - 0.009, 0.018, col)
        it.box(s * 0.105, 0.01, 0.12, 0.0065, y - 0.0055, 0.011, SHADE)
        for x in (0.095, 0.145):
            it.box(s * x, 0.0098, 0.005, 0.0105, y - 0.0068, 0.0148, WHITE)
            it.cylz(s * x, 0.0065, 0.013, 0.005, y + 0.0095, STEEL)
    it.box(0, 0.011, 0.018, 0.014, y - 0.056, 0.016, col)
    it.box(0, 0.01, 0.011, 0.0065, y - 0.165, 0.12, SHADE)
    for v in (0.095, 0.145):
        it.box(0, 0.0098, 0.0148, 0.0105, y - v, 0.005, WHITE)
        it.cylz(0.0095, 0.0065, 0.013, 0.005, y - v + 0.0025, STEEL)
    return done(it, ["connector box", "wiring", "20 amp", "lighting circuit"], {"body": {WHITE, OFF}}, {"body": "case"}, ["loft", "garage", "utility", "cellar"], **on_wall(2.1))


def service_head() -> E:
    it = E("service_head_main_fuse", "Main fuse and cable head", "energy")
    b = it.front(0, 0, 0.018)
    it.box(0, 0.009, 0.32, 0.018, 0.12, 0.42, OAK)
    # the armoured cable comes up out of the floor into the head
    it.post(-0.05, 0.055, 0.036, 0, 0.2, BLACK)
    it.post(-0.05, 0.055, 0.05, 0.17, 0.05, MID)
    b.rect(-0.05, 0.29, 0.1, 0.15, 0, 0.075, BLACK, 0.12)
    b.rect(-0.05, 0.315, 0.05, 0.08, 0.075, 0.022, DARK, 0.15)
    b.rect(-0.05, 0.315, 0.034, 0.018, 0.097, 0.003, YELLOW)
    b.rect(-0.05, 0.255, 0.06, 0.016, 0.075, 0.001, PAPER)
    b.disc(-0.015, 0.288, 0.011, 0.075, 0.004, RED)
    for s in (-1, 1):
        x = -0.05 + s * 0.022
        b.cable([(x, 0.355), (x, 0.42), (x + 0.012, 0.47), (x + 0.02, 0.54), (x + 0.02, 0.62)], 0.014, 0.012, GREY, 1)
    # the earth block and its cables
    b.rect(0.085, 0.27, 0.05, 0.1, 0, 0.012, OFF)
    b.rect(0.085, 0.27, 0.018, 0.09, 0.012, 0.014, BRASS)
    for k in range(4):
        b.disc(0.085, 0.24 + k * 0.02, 0.009, 0.026, 0.003, CHROME)
    b.cable([(-0.05, 0.196), (-0.01, 0.18), (0.035, 0.205), (0.055, 0.24), (0.078, 0.24)], 0.008, 0.03, EARTH, 1)
    b.cable([(0.09, 0.3), (0.125, 0.32), (0.135, 0.4), (0.13, 0.5), (0.13, 0.62)], 0.009, 0.004, EARTH, 1)
    it.box(-0.05, 0.03, 0.05, 0.03, 0.185, 0.012, STEEL)
    return done(it, ["cut-out", "supply fuse", "incoming mains", "tails"], {"wood": {OAK}, "body": {BLACK, DARK}}, {"wood": "wood", "body": "case"}, SUPPLY, electric=True, **on_wall(0.0))


def earth_rod() -> E:
    it = E("earth_rod_clamp", "Earth rod and clamp", "energy")
    s = 0.24
    pit = "#5c6266"
    for k in (-1, 1):
        it.box(k * (s / 2 - 0.012), 0, 0.024, s, 0, 0.07, pit)
        it.box(0, k * (s / 2 - 0.012), s - 0.048, 0.024, 0, 0.07, pit)
    it.box(0, 0, s - 0.048, s - 0.048, 0, 0.018, "#5a4431")
    for x, z, r in ((-0.06, 0.05, 0.03), (0.055, 0.06, 0.026), (0.06, -0.045, 0.034), (-0.055, -0.06, 0.028)):
        it.sphere(x, z, r, r * 0.8, 0.012, 0.016, GREY)
    it.post(0, 0, 0.016, 0.01, 0.2, COPPER)
    it.lathe(0, 0, 0.016, 0.016, 0.21, 0.008, COPPER, [[0, 0], [1, 0], [0, 1]])
    y = 0.135
    it.rbox(0, 0.002, 0.036, 0.034, y, 0.026, BRASS, 0.15)
    it.cylz(0, 0.027, 0.02, 0.012, y + 0.013, STEEL)
    it.front(0, y + 0.013, 0.037).poly(ngon(0.0095, 6), 0, 0.007, STEEL)
    f = it.front(0, 0, -0.006)
    f.cable([(0.014, y + 0.016), (0.065, y + 0.03), (0.125, y - 0.012), (0.158, 0.06), (0.2, 0.0125), (0.29, 0.0068)], 0.011, 0, EARTH, 2)
    f.cable([(0.014, y + 0.016), (0.065, y + 0.03), (0.125, y - 0.012), (0.158, 0.06), (0.2, 0.0125), (0.29, 0.0068)], 0.0035, 0.009, YELLOW, 2, 1)
    # the lid leans against the pit
    it.poly("x", bar((s / 2 + 0.03, 0.006), (s / 2 - 0.025, 0.15), 0.01), -0.02, 0.2, pit)
    it.poly("x", bar((s / 2 + 0.0134, 0.056), (s / 2 + 0.0058, 0.076), 0.013), -0.02, 0.07, YELLOW)
    it.poly("x", bar((s / 2 + 0.0008, 0.089), (s / 2 - 0.0049, 0.104), 0.013), -0.02, 0.1, BLACK)
    it.plan += [("rect", 0, 0, s, s, False), ("circle", 0, 0, 0.018), ("line", 0.01, 0, 0.29, 0)]
    return done(it, ["ground rod", "earthing", "grounding", "inspection pit"], {"body": {pit}}, {"body": "case"}, ["garden", "terrace", "garage"])


def small_ups() -> E:
    it = E("ups_block_sockets", "Small UPS", "energy")
    w, d, h = 0.3, 0.17, 0.09
    for x in (-0.11, 0.11):
        it.box(x, 0, 0.03, d - 0.03, 0, 0.006, BLACK)
    it.rbox(0, 0, w, d, 0.004, h, DARK, 0.16)
    t = it.up(0, 0, h + 0.004)
    t.poly(soft(w - 0.036, d - 0.036, 0.01), 0, 0.003, "#4a5056")
    for r, v in enumerate((0.031, -0.031)):
        for i in range(3):
            t.round_eu(-0.095 + i * 0.056, v, 0.003, 45, "#5b6066" if r else "#a8463b", SHADE)
    t.rect(0.092, 0, 0.056, 0.106, 0.003, 0.002, BLACK)
    g = t.move(0.092, 0, 0.005)
    g.rect(0, 0.026, 0.042, 0.03, 0, 0.0012, "#6fb7d6")
    g.rect(-0.002, 0.026, 0.026, 0.012, 0.0012, 0.0008, WHITE)
    g.disc(0, -0.012, 0.02, 0, 0.004, SHADE)
    g.disc(0, -0.012, 0.0125, 0.004, 0.0012, LED, **lamp())
    g.disc(-0.012, -0.037, 0.006, 0, 0.0014, AMBER, **lamp("battery"))
    g.disc(0.012, -0.037, 0.006, 0, 0.0014, LED, **light("power"))
    f = it.front(0, 0.004 + h / 2, d / 2)
    f.rect(0, 0, w * 0.6, 0.004, 0, 0.001, BLACK)
    it.plan.append(("rect", 0, 0, w, d, True))
    u = it.up()
    it.cylx(-w / 2 - 0.006, -0.03, 0.016, 0.014, 0.018, BLACK)
    u.cable([(-w / 2 - 0.012, 0.03), (-0.2, 0.02), (-0.215, -0.04), (-0.18, -0.1), (-0.1, -0.12), (-0.02, -0.11)], 0.009, 0, BLACK, 2)
    u.plug_eu(0.02, -0.11, -90, DARK)
    return done(it, ["battery backup", "uninterruptible", "power cut", "surge"], {"body": {DARK}, "accent": {"#a8463b"}}, {"body": "case", "accent": "second"}, ["office", "study", "living", "utility"], [on_slot(), on_slot("Running on battery", "battery", ["binary_sensor", "input_boolean", "switch"])], electric=True)


def board_items() -> list[E]:
    return [
        uk_unit_6(), uk_unit_18(), fuse_box_old(), german_cabinet(), german_sub(), french_board(), italian_board(), us_panel(), spanish_board(), garage_board(),
        isolator(), isolator_rotary(), meter_eu(), meter_disc(), meter_box(), meter_display(), surge_box(), generator_inlet(), changeover(), junction_open(),
        junction_round(), service_head(), earth_rod(), small_ups(),
    ]


# ------------------------------------------------------------------------------------------------- cable and control

PASSIVE = ["hall", "office", "living", "utility"]


def duct_wall() -> E:
    it = E("cable_duct_wall_1m", "Cable duct, wall", "architecture")
    y, h, d = 0.02, 0.04, 0.025
    # the channel, one metre long, and its cover, which stops short to show the cables
    it.box(0, 0.0015, 1.0, 0.003, 0, h, OFF)
    for k in (0.0, h - 0.003):
        it.box(0, 0.011, 0.998, 0.018, k, 0.003, OFF)
    it.poly("x", [(0.004, -0.0015), (d - 0.007, -0.0015), (d - 0.002, 0.0015), (d, 0.007), (d, h - 0.007), (d - 0.002, h - 0.0015), (d - 0.007, h + 0.0015), (0.004, h + 0.0015)], -0.12, 0.76, WHITE)
    it.poly("x", [(0.003, -0.003), (d - 0.006, -0.003), (d, 0.0), (d + 0.0015, 0.007), (d + 0.0015, h - 0.007), (d, h), (d - 0.006, h + 0.003), (0.003, h + 0.003)], -0.2, 0.03, OFF)
    for k, (c, z) in enumerate(((BLACK, 0.0085), (GREY, 0.0085), (BLUE, 0.0085), (WHITE, 0.0085))):
        it.cylx(0.335, z, 0.41, 0.0075, y - 0.0125 + k * 0.0083, c)
    for x in (0.32, 0.45):
        it.box(x, 0.0165, 0.012, 0.003, 0.001, h - 0.002, SHADE)
    return done(it, ["trunking", "cable channel", "conceal cables", "raceway"], {"body": {WHITE, OFF}}, MAIN, PASSIVE, **on_wall(0.3))


def duct_floor() -> E:
    it = E("cable_duct_floor_1m", "Cable duct, floor", "architecture")
    w, h = 0.05, 0.016
    it.poly("x", [(-w, 0), (w, 0), (w, 0.002), (0.022, h), (-0.022, h), (-w, 0.002)], 0, 0.9, DARK)
    for s in (-1, 1):  # yellow warning bands on the two slopes
        a, b = (s * 0.044, 0.005), (s * 0.03, 0.0121)
        it.poly("x", [a, b, (b[0] + s * 0.0008, b[1] + 0.0014), (a[0] + s * 0.0008, a[1] + 0.0014)], 0, 0.896, YELLOW)
    for i in range(3):
        it.box(0, (i - 1) * 0.011, 0.88, 0.004, h, 0.0015, MID)
    g = it.up()
    for i, (c, pts) in enumerate((
        (BLACK, [(0.44, 0.012), (0.49, 0.014), (0.54, 0.045), (0.6, 0.055)]),
        (WHITE, [(0.44, 0.0), (0.5, 0.0), (0.55, 0.01), (0.61, 0.012)]),
        (BLUE, [(0.44, -0.012), (0.49, -0.014), (0.54, -0.04), (0.6, -0.045)]),
    )):
        g.cable(pts, 0.0075, 0, c)
        g.cable([(-u, v * (0.8 + 0.2 * i)) for u, v in pts], 0.0075, 0, c)
    it.plan.append(("rect", 0, 0, 0.9, 2 * w, True))
    return done(it, ["cable protector", "trip hazard", "cable cover", "floor trunking"], {"body": {DARK}, "accent": {YELLOW}}, {"body": "main", "accent": "second"}, ["office", "living", "workshop", "garage"])


def skirting() -> E:
    it = E("skirting_trunking_sockets_1m", "Skirting trunking", "architecture")
    prof = [(0, 0), (0.05, 0), (0.05, 0.098), (0.046, 0.106), (0.034, 0.11), (0.03, 0.118), (0.024, 0.122), (0, 0.122)]
    it.poly("x", prof, 0, 1.0, WHITE)
    for y in (0.008, 0.094):
        it.box(0, 0.0505, 0.998, 0.003, y, 0.003, SHADE)
    f = it.front(0, 0.053, 0.05)
    f.rect(-0.2, 0, 0.146, 0.078, 0, 0.009, OFF, 0.2)
    for s in (-1, 1):
        g = f.move(-0.2 + s * 0.036, 0, 0.009)
        g.uk(0, -0.008)
        g.rect(-s * 0.022, 0.026, 0.011, 0.017, 0, 0.003, WHITE)
        g.rect(-s * 0.022, 0.0315, 0.006, 0.0022, 0.003, 0.0006, RED)
    f.rect(0.17, 0, 0.078, 0.078, 0, 0.009, OFF, 0.2)
    for s in (-1, 1):
        rj45(f.move(0.17 + s * 0.016, 0, 0.009))
    it.poly("x", [(a * 1.03 if a else 0, b * 1.012) for a, b in prof], 0.36, 0.02, OFF)
    it.plan.append(("rect", 0, 0.025, 1.0, 0.05, True))
    return done(it, ["dado trunking", "perimeter trunking", "cable channel", "office sockets"], {"body": {WHITE, OFF}}, MAIN, ["office", "study", "workshop"], electric=True, **on_wall(0))


def rj45(f: Face) -> None:
    f.rect(0, 0, 0.02, 0.022, 0, 0.0015, WHITE)
    f.poly([(-0.0062, 0.0055), (-0.0062, -0.0035), (-0.003, -0.0035), (-0.003, -0.0065), (0.003, -0.0065), (0.003, -0.0035), (0.0062, -0.0035), (0.0062, 0.0055)], 0.0015, 0.001, HOLE)
    f.rect(0, 0.0045, 0.009, 0.0015, 0.0025, 0.0005, GOLD)


def cable_tray() -> E:
    it = E("cable_tray_steel_1m", "Cable tray, 1 m", "architecture")
    wide, z0 = 0.2, 0.03
    zc = z0 + wide / 2
    y = 0.075
    for s in (-1, 1):
        z = zc + s * wide / 2
        it.box(0, z, 1.0, 0.003, y, 0.05, STEEL)
        it.box(0, z - s * 0.005, 1.0, 0.012, y + 0.05, 0.003, STEEL)
        for i in range(6):
            it.box(-0.415 + i * 0.166, z + s * 0.0002, 0.09, 0.0046, y + 0.02, 0.009, DARK)
    for i in range(10):
        it.box(-0.468 + i * 0.104, zc, 0.066, wide, y, 0.003, CHROME)
    for i, (c, dia) in enumerate(((BLACK, 0.022), (ORANGE, 0.014), (GREY, 0.017), (BLUE, 0.01), (WHITE, 0.012), (EARTH, 0.01))):
        it.cylx(0.0, z0 + 0.03 + i * 0.027, 1.06, dia, y + 0.003 + dia / 2, c)
    for x in (-0.3, 0.3):  # cantilever arms on the wall
        it.box(x, 0.004, 0.045, 0.008, 0, 0.14, MID)
        it.poly("x", [(0.006, 0.008), (0.03, 0.02), (0.235, 0.06), (0.235, y), (0.006, y)], x, 0.008, MID)
        it.box(x, 0.12, 0.04, 0.23, y - 0.004, 0.0042, MID)
    return done(it, ["cable management", "perforated tray", "basket", "galvanised"], {"metal": {STEEL, CHROME}}, {"metal": "metal"}, ["garage", "workshop", "utility", "cellar"], **on_wall(2.2))


def cable_box() -> E:
    it = E("cable_box_desk", "Cable box for a desk", "household")
    w, d, h = 0.38, 0.15, 0.115
    for x in (-0.16, 0.16):
        it.box(x, 0, 0.02, d - 0.03, 0, 0.005, DARK)
    it.rbox(0, 0, w, d, 0.004, h, WHITE, 0.14)
    for s in (-1, 1):
        f = it.side("right" if s > 0 else "left", s * w / 2, 0)
        f.poly([(u, 0.035 + v) for u, v in soft(0.07, 0.03, 0.0145)], 0, 0.0015, HOLE)
    it.rbox(0, 0, w + 0.012, d + 0.012, h - 0.003, 0.019, OAK, 0.25)
    t = it.up(0, 0, h + 0.016)
    t.rect(0.02, 0.01, 0.24, 0.013, 0, 0.0012, "#6d4a2a")
    # a phone in the groove of the lid
    it.poly("x", bar((-0.0065, h + 0.017), (-0.036, h + 0.145), 0.009), 0.06, 0.07, BLACK)
    it.poly("x", bar((-0.0045, h + 0.026), (-0.03, h + 0.137), 0.0068), 0.06, 0.063, "#4d8fb5")
    g = it.up()
    for k, (c, pts) in enumerate((
        (WHITE, [(0.188, 0.012), (0.23, 0.01), (0.26, -0.02), (0.3, -0.05), (0.35, -0.05)]),
        (BLACK, [(0.188, -0.004), (0.225, -0.006), (0.25, -0.045), (0.29, -0.08), (0.34, -0.085)]),
        (DARK, [(-0.188, 0.0), (-0.23, 0.0), (-0.27, 0.02), (-0.32, 0.02), (-0.36, 0.02)]),
    )):
        g.cable(pts, 0.007, 0, c)
        s = 1 if pts[0][0] > 0 else -1  # it drops out of the slot
        z = -pts[0][1]
        it.poly("z", bar((s * 0.186, 0.032 + 0.002 * k), (s * 0.203, 0.0045), 0.006), z, 0.007, c)
    it.plan.append(("rect", 0, 0, w, d, True))
    return done(it, ["cable tidy", "hide power strip", "cable management", "organiser"], {"body": {WHITE}, "wood": {OAK}}, {"body": "case", "wood": "wood"}, ["office", "study", "living", "bedroom"])


def saddle(it: E, x: float, y: float, dia: float, along: str = "x", color: str = MID) -> None:
    """A clip that holds a pipe to the wall."""
    a, b = (0.016, dia + 0.03) if along == "x" else (dia + 0.03, 0.016)
    it.front(x, y).rect(0, 0, a, b, 0, 0.004, color)
    a, b = (0.014, dia + 0.004) if along == "x" else (dia + 0.004, 0.014)
    it.front(x, y).rect(0, 0, a, b, 0.004, dia + 0.004, color)
    for s in (-1, 1):
        o = s * (dia / 2 + 0.009)
        it.front(x, y).screw(0 if along == "x" else o, o if along == "x" else 0, 0.004)


def conduit() -> E:
    it = E("conduit_run_steel_1m", "Conduit run, steel", "architecture")
    dia, z, y = 0.025, 0.0185, 0.36
    it.cylx(0, z, 1.0, dia, y, STEEL)
    f = it.front(0, y)
    f.disc(0, 0, 0.066, 0, 0.034, STEEL)
    f.disc(0, 0, 0.07, 0.034, 0.004, CHROME)
    for s in (-1, 1):
        f.screw(s * 0.0255, 0, 0.038)
        it.cylx(s * 0.044, z, 0.026, 0.032, y, STEEL)
        saddle(it, s * 0.2, y, dia)
        saddle(it, s * 0.42, y, dia)
    it.cylx(0.31, z, 0.055, 0.032, y, CHROME)
    it.post(0, z, 0.032, y - 0.056, 0.026, STEEL)
    it.post(0, z, dia, 0.1, y - 0.14, STEEL)
    saddle(it, 0, 0.21, dia, "y")
    it.post(0, z, 0.032, 0.088, 0.022, CHROME)
    # a metal box with a toggle at the end of the drop
    b = it.front(0, 0.046)
    b.rect(0, 0, 0.09, 0.09, 0, 0.045, STEEL, 0.12)
    b.rect(0, 0, 0.082, 0.082, 0.045, 0.003, CHROME)
    b.disc(0, 0, 0.022, 0.048, 0.004, MID)
    b.rect(0, 0.004, 0.008, 0.012, 0.052, 0.014, CHROME)
    for s in (-1, 1):
        b.screw(s * 0.03, 0, 0.048)
    return done(it, ["industrial", "metal pipe", "surface wiring", "galvanised"], {"metal": {STEEL, CHROME}}, {"metal": "metal"}, ["garage", "workshop", "loft", "kitchen"], **on_wall(1.1))


def conduit_bends() -> E:
    it = E("conduit_run_bends", "Conduit run with bends", "architecture")
    dia = 0.02
    tube = OFF
    f = it.front()
    # two pipes side by side that turn from upright to level, one round the other
    for k, c in enumerate((tube, tube)):
        o = k * 0.05
        x, y = -0.35 - o, 0.42 + o
        bend = arc(x + 0.09 + o, y - 0.09 - o, 0.09 + o, 0.09 + o, 180, 90, 11)[:12]
        for wide, low, high in ((0.62, 0, 0.25), (1, 0.25, 0.5), (0.62, 0.75, 0.25)):
            for band in ribbons(bend, dia * wide):
                f.poly(band, 0.006 + low * dia, high * dia, c)
        it.post(x, 0.016, dia, 0, y - 0.09 - o + 0.001, c)
        it.cylx((x + 0.09 + o + 0.45) / 2, 0.016, 0.45 - x - 0.09 - o + 0.002, dia, y, c)
        it.post(x, 0.016, dia + 0.006, 0.23, 0.035, PALE)
        it.cylx(0.1, 0.016, 0.035, dia + 0.006, y, PALE)
    for y in (0.08, 0.17):
        for k in (0, 1):
            saddle(it, -0.35 - k * 0.05, y, dia, "y", GREY)
    for x in (-0.08, 0.28):
        for k in (0, 1):
            saddle(it, x, 0.42 + k * 0.05, dia, "x", GREY)
    b = it.front(0.5, 0.445)
    b.rect(0, 0, 0.13, 0.15, 0, 0.055, PALE, 0.12)
    b.rect(0, 0, 0.118, 0.138, 0.055, 0.003, OFF)
    for s in (-1, 1):
        b.screw(s * 0.046, 0.055, 0.058, 0.009)
        b.screw(s * 0.046, -0.055, 0.058, 0.009)
    return done(it, ["pvc pipe", "surface wiring", "elbow", "cable pipe"], {"body": {OFF, PALE}}, MAIN, ["garage", "utility", "cellar", "workshop"], **on_wall(1.2))


def plate(it: E, w: float = 0.086, h: float = 0.086, screws: bool = True) -> Face:
    f = it.front(0, h / 2)
    f.rect(0, 0, w, h, 0, 0.009, WHITE, 0.25)
    if screws:
        for s in (-1, 1):
            f.screw(s * (w / 2 - 0.0125), 0, 0.009, 0.0065)
            f.rect(s * (w / 2 - 0.0125), 0, 0.005, 0.001, 0.0102, 0.0004, MID)
    return f.move(0, 0, 0.009)


def tv_socket() -> E:
    it = E("tv_aerial_socket", "TV and aerial socket", "media")
    f = plate(it)
    f.rect(0, 0, 0.042, 0.066, 0, 0.0018, OFF)
    g = f.move(0, 0, 0.0018)
    for u, v, inner in ((-0.0105, 0.017, HOLE), (0.0105, 0.017, CHROME)):
        g.disc(u, v, 0.0145, 0, 0.005, CHROME)
        g.disc(u, v, 0.0105, 0.005, 0.0008, HOLE)
        g.disc(u, v, 0.004, 0.0058, 0.002 if inner == CHROME else 0.0004, inner)
    # the threaded satellite sockets below
    for u in (-0.0105, 0.0105):
        g.disc(u, -0.015, 0.0125, 0, 0.0025, GOLD)
        g.disc(u, -0.015, 0.0095, 0.0025, 0.0075, GOLD)
        g.disc(u, -0.015, 0.0058, 0.01, 0.0006, HOLE)
        g.rect(u, 0.0005, 0.008, 0.0028, 0, 0.0006, MID)
        g.rect(u, -0.0275, 0.008, 0.0028, 0, 0.0006, MID)
    return done(it, ["antenna", "coax", "satellite", "wall outlet"], {"body": {WHITE, OFF}}, MAIN, ["living", "bedroom", "cinema"], **on_wall(0.3))


def network_socket() -> E:
    it = E("network_socket_double", "Network socket, double", "network")
    f = plate(it)
    f.rect(0, 0, 0.052, 0.036, 0, 0.0015, OFF)
    for s, c in ((-1, BLUE), (1, ORANGE)):
        rj45(f.move(s * 0.0125, -0.002, 0.0015))
        f.rect(s * 0.0125, 0.0135, 0.012, 0.0035, 0.0015, 0.0006, c)
    f.rect(0, 0.027, 0.045, 0.008, 0, 0.0008, PAPER)
    return done(it, ["rj45", "ethernet", "lan", "wall outlet"], {"body": {WHITE, OFF}}, MAIN, ["office", "living", "bedroom", "study"], **on_wall(0.3))


def fibre_socket() -> E:
    it = E("fibre_socket_wall", "Fibre socket", "network")
    w, h = 0.085, 0.115
    f = it.front(0, 0.05 + h / 2)
    f.rect(0, 0, w, h, 0, 0.024, WHITE, 0.2)
    f.rect(0, 0.006, w - 0.016, 0.062, 0.024, 0.002, OFF)
    # a ray of light in a ring: the mark for fibre
    f.ring(0, 0.01, 0.0155, 0.0135, 0.026, 0.0008, "#3f8fc4")
    for a in (90, 210, 330):
        c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
        f.bar(0.003 * c, 0.01 + 0.003 * s, 0.0105 * c, 0.01 + 0.0105 * s, 0.0022, 0.026, 0.0008, "#3f8fc4")
    f.rect(0, -0.04, 0.03, 0.012, 0.024, 0.0015, PAPER)
    # two green couplers in the bottom, one with its thin yellow lead that loops back into the side
    green = "#3fa65a"
    for u in (-0.018, 0.018):
        it.box(u, 0.013, 0.013, 0.012, 0.042, 0.012, green)
    it.box(-0.018, 0.013, 0.009, 0.009, 0.022, 0.021, green)
    it.box(-0.018, 0.013, 0.005, 0.005, 0.01, 0.013, WHITE)
    b = it.front(0, 0, 0.011)
    b.cable([(-0.018, 0.012), (-0.012, -0.018), (0.02, -0.032), (0.06, -0.01), (0.073, 0.035), (0.064, 0.075), (0.04, 0.085)], 0.0032, 0, YELLOW, 2, 1)
    it.cylx(0.046, 0.0125, 0.01, 0.007, 0.0845, MID)
    return done(it, ["ftth", "optical", "broadband", "internet"], {"body": {WHITE, OFF}}, MAIN, ["hall", "office", "living", "utility"], **on_wall(0.35))


def phone_socket() -> E:
    it = E("telephone_socket", "Telephone socket", "network")
    f = plate(it, screws=False)
    f.rect(0, 0.012, 0.082, 0.0012, 0, 0.0008, SHADE)
    f.rect(0, -0.0165, 0.068, 0.04, 0, 0.003, OFF)
    g = f.move(0, -0.0165, 0.003)
    # the offset opening of a telephone jack with its shutter
    g.rect(0.0, 0.0, 0.023, 0.0135, 0, 0.0014, WHITE)
    g.poly([(-0.0075, -0.004), (0.0075, -0.004), (0.0075, 0.004), (-0.003, 0.004), (-0.003, 0.0022), (-0.0075, 0.0022)], 0.0014, 0.0008, HOLE)
    for s in (-1, 1):
        g.screw(s * 0.026, 0, 0, 0.0065)
        g.rect(s * 0.026, 0, 0.005, 0.001, 0.0012, 0.0004, MID)
    # a handset, drawn as a small badge
    pts = [(-0.012, 0.024), (-0.012, 0.030), (-0.0055, 0.034), (0.0055, 0.034), (0.012, 0.030), (0.012, 0.024), (0.0065, 0.024), (0.0055, 0.0285), (-0.0055, 0.0285), (-0.0065, 0.024)]
    f.poly(pts, 0, 0.001, GREY)
    return done(it, ["phone jack", "landline", "master socket"], {"body": {WHITE, OFF}}, MAIN, ["hall", "living", "office"], **on_wall(0.3))


def speaker_plate() -> E:
    it = E("speaker_wall_plate", "Speaker wall plate", "media")
    f = plate(it)
    for u in (-0.0145, 0.0145):
        for v, c in ((0.017, RED), (-0.017, BLACK)):
            f.disc(u, v, 0.017, 0, 0.0025, GOLD)
            f.disc(u, v, 0.0125, 0.0025, 0.0135, c)
            f.disc(u, v, 0.0095, 0.016, 0.0012, GOLD)
            f.disc(u, v, 0.0042, 0.0172, 0.0004, HOLE)
        f.rect(u, 0.034, 0.012, 0.003, 0, 0.0006, MID)
    return done(it, ["binding post", "banana plug", "surround sound", "hi-fi"], {"body": {WHITE}}, MAIN, ["living", "cinema", "bedroom"], **on_wall(0.3))


def hdmi_plate() -> E:
    it = E("hdmi_wall_plate", "HDMI wall plate", "media")
    f = plate(it)
    f.rect(0, 0, 0.044, 0.06, 0, 0.0018, OFF)
    for v in (0.0165, -0.0025):
        g = f.move(0, v, 0.0018)
        g.poly([(-0.0098, 0.0042), (-0.0098, -0.0012), (-0.0068, -0.0048), (0.0068, -0.0048), (0.0098, -0.0012), (0.0098, 0.0042)], 0, 0.0022, CHROME)
        g.poly([(-0.0082, 0.003), (-0.0082, -0.0008), (-0.006, -0.0034), (0.006, -0.0034), (0.0082, -0.0008), (0.0082, 0.003)], 0.0022, 0.0006, HOLE)
        g.rect(0, 0.0002, 0.0115, 0.0014, 0.0028, 0.0005, GOLD)
    f.usb_a(0, -0.02, 0.0018)
    f.rect(0, 0.0255, 0.018, 0.0028, 0.0018, 0.0005, MID)
    return done(it, ["video socket", "projector", "tv connection", "wall outlet"], {"body": {WHITE, OFF}}, MAIN, ["living", "cinema", "office"], **on_wall(0.9))


def heating() -> list[dict]:
    return [on_slot("Heating", "heating", HEAT)]


def stat_round() -> E:
    it = E("thermostat_dial_classic", "Thermostat, round dial", "tech")
    y, gold = 0.055, "#c7a566"
    f = it.front(0, y)
    f.poly(ngon(0.055, 24), 0, 0.007, WHITE)
    f.poly(ngon(0.044, 24), 0.007, 0.016, gold)
    f.poly(ngon(0.0405, 24), 0.023, 0.003, OFF)
    for i in range(11):  # the scale, from 5 to 30 degrees
        a = math.radians(215 - 25 * i)
        r = 0.0295 if i % 2 else 0.027
        f.bar(r * math.cos(a), r * math.sin(a), 0.036 * math.cos(a), 0.036 * math.sin(a), 0.0016, 0.026, 0.0008, BLUE if i < 2 else RED if i > 8 else DARK)
    f.disc(0, 0, 0.042, 0.026, 0.008, gold)
    f.disc(0, 0, 0.035, 0.034, 0.0015, WHITE)
    a = math.radians(65)
    f.bar(0.0, 0.0, 0.0165 * math.cos(a), 0.0165 * math.sin(a), 0.003, 0.0355, 0.0012, RED)
    f.bar(0.021 * math.cos(a), 0.021 * math.sin(a), 0.0255 * math.cos(a), 0.0255 * math.sin(a), 0.003, 0.026, 0.005, RED)
    f.disc(0, -0.031, 0.0055, 0.026, 0.0014, ORANGE, **lamp("heating"))
    return done(it, ["room temperature", "heating control", "classic", "brass"], {"body": {WHITE, OFF}, "metal": {gold}}, {"body": "main", "metal": "metal"}, ["hall", "living", "bedroom"], heating(), electric=True, family="thermostat", variant={"en": "Classic dial"}, **on_wall(1.4))


def stat_square() -> E:
    it = E("thermostat_square_european", "Thermostat, European square", "tech")
    f = it.front(0, 0.041)
    f.rect(0, 0, 0.082, 0.082, 0, 0.011, WHITE, 0.2)
    f.rect(0, 0, 0.058, 0.058, 0.011, 0.014, OFF, 0.1)
    g = f.move(0, 0, 0.025)
    g.disc(-0.004, 0.003, 0.04, 0, 0.001, SHADE)
    for i in range(9):
        a = math.radians(210 - 30 * i)
        g.bar(-0.004 + 0.0205 * math.cos(a), 0.003 + 0.0205 * math.sin(a), -0.004 + 0.0235 * math.cos(a), 0.003 + 0.0235 * math.sin(a), 0.0014, 0, 0.0008, DARK if i < 7 else RED)
    g.disc(-0.004, 0.003, 0.034, 0.001, 0.011, WHITE)
    a = math.radians(75)
    g.bar(-0.004 + 0.007 * math.cos(a), 0.003 + 0.007 * math.sin(a), -0.004 + 0.0155 * math.cos(a), 0.003 + 0.0155 * math.sin(a), 0.0022, 0.012, 0.0006, DARK)
    g.rect(0.0245, 0.004, 0.005, 0.016, 0, 0.0008, HOLE)
    g.rect(0.0245, 0.008, 0.005, 0.007, 0.0008, 0.0028, GREY)
    g.disc(0.0245, -0.0115, 0.0042, 0, 0.0012, ORANGE, **lamp("heating"))
    g.rect(-0.008, -0.0248, 0.022, 0.0025, 0, 0.0005, SHADE)
    return done(it, ["room temperature", "heating control", "rotary knob", "switch frame"], {"body": {WHITE, OFF}}, MAIN, ["hall", "living", "bedroom"], heating(), electric=True, family="thermostat", variant={"en": "European, with a knob"}, **on_wall(1.4))


def stat_floor() -> E:
    it = E("thermostat_floor_heating", "Floor heating thermostat", "tech")
    f = it.front(0, 0.044)
    f.rect(0, 0, 0.088, 0.088, 0, 0.009, CHROME, 0.2)
    f.rect(0, 0, 0.082, 0.082, 0.009, 0.005, BLACK, 0.2)
    g = f.move(0, 0, 0.014)
    for u in (-0.017, 0.002):  # two dashes, no fixed temperature
        g.rect(u, 0.013, 0.0125, 0.0032, 0, 0.0008, WHITE)
    g.ring(0.0145, 0.0225, 0.0028, 0.0015, 0, 0.0008, WHITE)
    # warm waves that rise from a floor
    g.rect(-0.004, -0.0265, 0.032, 0.0022, 0, 0.0008, ORANGE, **lamp("heating"))
    for k in range(3):
        x = -0.014 + k * 0.01
        wave = [(x + 0.0022 * math.sin(2 * math.pi * i / 10), -0.0225 + i * 0.0013) for i in range(11)]
        for band in ribbons(wave, 0.0018):
            g.poly(band, 0, 0.0008, ORANGE, **lamp("heating"))
    for v, up in ((0.017, 1), (0.003, -1)):
        g.poly([(0.0245, v - 0.0025 * up), (0.0335, v - 0.0025 * up), (0.029, v + 0.0035 * up)], 0, 0.0008, OFF)
    g.disc(0.029, -0.021, 0.0065, 0, 0.0008, GREY)
    return done(it, ["underfloor heating", "touch screen", "heating mat", "bathroom floor"], {"body": {BLACK}, "metal": {CHROME}}, {"body": "main", "metal": "frame"}, ["bath", "ensuite", "kitchen", "hall"], heating(), electric=True, family="thermostat", variant={"en": "Floor heating"}, **on_wall(1.3))


def stat_radiator() -> E:
    it = E("radiator_valve_head_grips", "Radiator thermostat head", "heating")
    y, z = 0.16, 0.05
    # pipe from the floor side, the angled valve, its tail to the radiator on the left and the head on the right
    it.post(0, z, 0.015, 0, y - 0.018, CHROME)
    it.post(0, z, 0.027, y - 0.036, 0.022, CHROME)
    it.post(0, z, 0.024, y - 0.014, 0.028, CHROME)
    it.cylx(-0.022, z, 0.034, 0.02, y, CHROME)
    it.side("left", -0.03, y, z).poly(ngon(0.0165, 6), 0, 0.014, CHROME)
    it.cylx(-0.052, z, 0.022, 0.017, y, CHROME)
    it.cylx(0.018, z, 0.018, 0.022, y, CHROME)
    f = it.side("right", 0.024, y, z)
    f.disc(0, 0, 0.036, 0, 0.012, SHADE)
    f.disc(0, 0, 0.047, 0.012, 0.016, WHITE)
    # the ring of grips
    grip = [((0.0255 if i % 2 else 0.0222) * math.cos(2 * math.pi * i / 24), (0.0255 if i % 2 else 0.0222) * math.sin(2 * math.pi * i / 24)) for i in range(24)]
    f.poly(grip, 0.028, 0.036, WHITE)
    f.disc(0, 0, 0.043, 0.064, 0.006, WHITE)
    f.disc(0, 0, 0.034, 0.07, 0.0015, OFF)
    f.disc(0, 0, 0.012, 0.0715, 0.001, ORANGE, **lamp("heating"))
    # the scale on the collar and its red mark on top
    top = it.up(0.0, z, y)
    for k in range(5):
        a = math.radians(30 + 30 * k)
        yy, zz = y + 0.0237 * math.sin(a), z + 0.0237 * math.cos(a)
        it.box(0.044, zz, 0.007, 0.003, yy - 0.0015, 0.003, DARK if k != 2 else RED)
    top.rect(0.031, 0, 0.008, 0.004, 0.0175, 0.0015, RED)
    it.box(-0.046, z / 2, 0.014, z, y - 0.005, 0.01, STEEL)
    return done(it, ["trv", "radiator valve", "heating control", "valve head"], {"body": {WHITE}, "metal": {CHROME}}, {"body": "main", "metal": "valves"}, ["living", "bedroom", "bath", "office"], heating(), electric=True, family="radiator_valve", variant={"en": "Head with grips"}, **on_wall(0))


def tablet_frame() -> E:
    it = E("wall_tablet_oak_frame", "Wall tablet frame", "tech")
    w, h, t = 0.31, 0.225, 0.028
    for s in (-1, 1):
        it.front(0, h / 2 + s * (h - t) / 2).rect(0, 0, w, t, 0, 0.024, OAK)
        it.front(s * (w - t) / 2, h / 2).rect(0, 0, t, h - 2 * t, 0, 0.0235, OAK)
    f = it.front(0, h / 2, 0.0)
    f.rect(0, 0, w - 2 * t, h - 2 * t, 0, 0.015, BLACK)
    g = f.move(0, 0, 0.015)
    g.rect(0, 0, w - 2 * t - 0.018, h - 2 * t - 0.016, 0, 0.001, "#22303c")
    g = g.move(0, 0, 0.001)
    for k, long in enumerate((0.034, 0.022)):  # two lines of text
        g.rect(-0.1065 + long / 2, 0.054 - k * 0.0085, long, 0.0036, 0, 0.0008, WHITE)
    g.disc(0.098, 0.05, 0.016, 0, 0.0008, YELLOW)
    for r in range(2):
        for i in range(4):
            c = ("#3f8fc4", AMBER, "#46525e", GREEN, "#46525e", "#46525e", AMBER, "#3f8fc4")[r * 4 + i]
            on = c == AMBER  # parts of one live group share a colour
            g.rect(-0.0855 + i * 0.057, 0.013 - r * 0.05, 0.05, 0.043, 0, 0.0008, c, **(lamp() if on else {}))
            g.rect(-0.0935 + i * 0.057, 0.003 - r * 0.05, 0.026, 0.003, 0.0008, 0.0006, WHITE)
    return done(it, ["control panel", "dashboard", "touch screen", "oak"], {"wood": {OAK}}, {"wood": "frame"}, ["hall", "kitchen", "living"], [on_slot("Lit buttons")], electric=True, family="wall_tablet", variant={"en": "In an oak frame"}, **on_wall(1.3))


def door_contact() -> E:
    it = E("alarm_door_contact_wired", "Alarm door contact", "tech")
    y = 0.02
    f = it.front(0, y)
    f.rect(-0.02, 0, 0.064, 0.019, 0, 0.014, WHITE, 0.2)
    f.rect(-0.02, 0, 0.034, 0.012, 0.014, 0.001, OFF)
    for x in (-0.044, 0.004):
        f.screw(x, 0, 0.014, 0.0065)
        f.rect(x, 0, 0.005, 0.0011, 0.0152, 0.0004, MID)
    f.disc(-0.02, 0.0, 0.0042, 0.015, 0.001, RED, **light("door"))
    k = {"bind": {"slot": "door", "kind": "slide", "to": "right", "amount": 0.25}}
    f.rect(0.049, 0, 0.064, 0.019, 0, 0.014, OFF, 0.2, **k)
    for x in (0.025, 0.073):
        f.screw(x, 0, 0.014, 0.0065, **k)
        f.rect(x, 0, 0.005, 0.0011, 0.0152, 0.0004, MID, **k)
    # its thin wire, held by three clips
    b = it.front(0, y, 0.001)
    b.cable([(-0.05, 0.0), (-0.066, 0.001), (-0.08, 0.012), (-0.083, 0.035), (-0.083, 0.13)], 0.0042, 0, OFF, 1)
    for v in (0.045, 0.085, 0.122):
        it.front(-0.0815, y + v).rect(0, 0, 0.0095, 0.0055, 0, 0.0065, SHADE)
    slots = [{"id": "door", "kind": "contact", "name": {"en": "Door or window"}, "domains": ["binary_sensor", "input_boolean", "cover"]}]
    return done(it, ["magnetic contact", "burglar alarm", "reed switch", "wired sensor"], {"body": {WHITE, OFF}}, MAIN, ["hall", "porch", "garage", "kitchen"], slots, electric=True, family="contact_sensor", variant={"en": "Wired, screwed on"}, **on_wall(1.98))


def bell_transformer() -> E:
    it = E("bell_transformer_wall", "Doorbell transformer", "tech")
    w, h, d = 0.075, 0.105, 0.06
    f = it.front(0, h / 2, 0)
    f.rect(0, 0, w + 0.02, h * 0.4, 0, 0.004, OFF)
    for s in (-1, 1):
        f.screw(s * (w / 2 + 0.0055), 0, 0.004, 0.0065)
    f.rect(0, 0, w, h, 0, d, WHITE, 0.14)
    g = f.move(0, 0, d)
    g.rect(0, 0.031, w - 0.016, 0.019, 0, 0.001, PAPER)
    # a small bell
    g.poly([(-0.0105, -0.003), (-0.0075, 0.0005), (-0.0065, 0.0085), (-0.0035, 0.0125), (0.0035, 0.0125), (0.0065, 0.0085), (0.0075, 0.0005), (0.0105, -0.003)], 0, 0.0012, DARK)
    g.disc(0, -0.0055, 0.005, 0, 0.0012, DARK)
    for k in range(4):
        g.rect(-0.012, -0.018 - k * 0.006, 0.032, 0.0025, 0, 0.0008, MID)
    g.disc(0.0215, -0.027, 0.006, 0, 0.0015, LED, **lamp())
    it.post(0, 0.03, 0.022, h - 0.003, 0.013, SHADE)
    it.post(0, 0.03, 0.0095, h, 0.1, WHITE)
    # the bell wire: a red and a white core from two brass terminals
    for s, c in ((-1, RED), (1, OFF)):
        it.post(s * 0.012, 0.012, 0.009, -0.006, 0.01, BRASS)
        it.front(0, 0, 0.0102).cable([(s * 0.012, -0.004), (s * 0.011, -0.022), (s * 0.0022, -0.042), (s * 0.0022, -0.13)], 0.0036, 0, c, 1, 1)
    it.front(0, -0.085).rect(0, 0, 0.014, 0.008, 0, 0.016, SHADE)
    it.front(0, -0.122).rect(0, 0, 0.014, 0.008, 0, 0.016, SHADE)
    return done(it, ["bell wire", "chime power", "8 volt", "low voltage"], {"body": {WHITE, OFF}}, MAIN, ["hall", "utility", "garage"], [on_slot("Power light")], electric=True, **on_wall(1.9))


def festoon() -> E:
    it = E("festoon_cable_bulbs_wall", "Festoon cable with bulbs", "lamp")
    z, top = 0.05, 0.42
    span = 1.5
    f = it.front(0, 0, z - 0.004)
    for s in (-1, 1):  # two swags between three hooks
        def dip(x: float) -> float:
            return top - 0.26 * (1 - ((x - s * span / 2) / (span / 2)) ** 2)  # noqa: B023

        pts = [(s * span / 2 + span / 2 * (i / 6 - 1), dip(s * span / 2 + span / 2 * (i / 6 - 1))) for i in range(13)]
        f.cable(pts, 0.009, 0, BLACK, 2, 1)
        for i in range(6):
            x = s * span / 2 + span * ((i + 0.5) / 6 - 0.5)
            y = dip(x)
            it.post(x, z, 0.031, y - 0.05, 0.056, BLACK)
            it.lathe(x, z, 0.058, 0.058, y - 0.128, 0.082, "#ffe2a8", [[0, 0], [0.55, 0.05], [0.92, 0.2], [1, 0.38], [0.86, 0.6], [0.55, 0.82], [0.46, 1], [0, 1]], glow=True)
    for x in (-span, 0, span):
        it.front(x, top).disc(0, 0.012, 0.034, 0, 0.005, STEEL)
        it.cylz(x, z / 2 + 0.004, z + 0.004, 0.008, top - 0.004, STEEL)
        it.box(x, z + 0.008, 0.008, 0.006, top - 0.007, 0.022, STEEL)
    it.plan = [("line", -span, z, span, z), *[("circle", (i - 5.5) * span / 6, z, 0.03) for i in range(12)]]
    return done(it, ["party lights", "string lights", "fairground", "hanging lamps"], {"dark": {BLACK}}, {"dark": "details"}, ["terrace", "garden", "balcony", "games"], electric=True, light="garden", **on_wall(1.95))


def multimeter() -> E:
    it = E("multimeter_probes", "Multimeter", "household")
    it.rbox(0, 0, 0.086, 0.172, 0, 0.036, YELLOW, 0.22)
    t = it.up(0, 0, 0.036)
    t.poly(soft(0.07, 0.154, 0.01), 0, 0.003, DARK)
    g = t.move(0, 0, 0.003)
    g.rect(0, 0.05, 0.058, 0.036, 0, 0.0015, MID)
    g.rect(0, 0.05, 0.05, 0.028, 0.0015, 0.0008, LCD)
    for k in range(3):  # dashes and a V: nothing is measured
        g.rect(-0.0175 + k * 0.0115, 0.05, 0.0085, 0.0026, 0.0023, 0.0008, BLACK)
    g.poly([(0.0125, 0.0565), (0.0149, 0.0565), (0.0175, 0.0478), (0.0201, 0.0565), (0.0225, 0.0565), (0.0188, 0.0435), (0.0162, 0.0435)], 0.0023, 0.0008, BLACK)
    for k, c in enumerate((OFF, OFF, AMBER)):
        g.rect(-0.02 + k * 0.02, 0.0235, 0.012, 0.006, 0, 0.002, c)
    g.disc(0, -0.016, 0.04, 0, 0.004, BLACK)
    g.disc(0, -0.016, 0.034, 0.004, 0.005, MID)
    a = math.radians(125)
    g.bar(-0.014 * math.cos(a), -0.016 - 0.014 * math.sin(a), 0.015 * math.cos(a), -0.016 + 0.015 * math.sin(a), 0.007, 0.009, 0.004, BLACK)
    for i in range(9):
        b = math.radians(205 - 28.75 * i)
        g.disc(0.0255 * math.cos(b), -0.016 + 0.0255 * math.sin(b), 0.0034, 0, 0.001, (WHITE, WHITE, YELLOW, YELLOW, RED, RED, GREEN, WHITE, WHITE)[i])
    for u, c in ((-0.02, YELLOW), (0.0, BLACK), (0.02, RED)):
        g.disc(u, -0.06, 0.012, 0, 0.0018, c)
        g.disc(u, -0.06, 0.006, 0.0018, 0.0006, HOLE)
    # two leads from the sockets in smooth loops to their probes
    it.plan.append(("rect", 0, 0, 0.086, 0.172, True))
    for s, c in ((-1, BLACK), (1, RED)):
        x = 0.0 if s < 0 else 0.02
        it.box(x, 0.0665, 0.009, 0.022, 0.0408, 0.008, c)
        it.poly("x", [(0.0765, 0.0485), (0.0765, 0.0425), (0.0915, 0.0), (0.097, 0.0), (0.097, 0.0045), (0.083, 0.0485)], x, 0.0045, c)
        u = it.up()
        if s < 0:
            u.cable([(x, -0.093), (x - 0.006, -0.112), (-0.04, -0.128), (-0.085, -0.1), (-0.1, -0.04), (-0.085, 0.0)], 0.0046, 0, c, 2, 1)
            p = it.up(-0.085, 0.0)
        else:
            u.cable([(x, -0.093), (x + 0.006, -0.112), (0.055, -0.128), (0.1, -0.1), (0.108, -0.04), (0.09, 0.0)], 0.0046, 0, c, 2, 1)
            p = it.up(0.09, 0.0)
        p.long(0, 0.036, 0.076, 0.0105, c, 0.0053)
        p.long(0, 0.05, 0.003, 0.0165, c, 0.0083)
        p.long(0, 0.083, 0.02, 0.0032, CHROME, 0.0053)
    return done(it, ["voltmeter", "test meter", "measuring", "electrician"], {"body": {YELLOW}, "accent": {DARK}}, {"body": "case", "accent": "second"}, WORK, mount="surface")


def socket_tester() -> E:
    it = E("socket_tester_uk", "Socket tester", "household")
    w, h, d = 0.056, 0.066, 0.03
    f = it.front(0, 0)
    f.poly([(-w / 2, 0.0), (w / 2, 0.0), (w / 2, 0.044), (w / 2 - 0.012, h), (-w / 2 + 0.012, h), (-w / 2, 0.044)], 0, d, ORANGE)
    g = it.front(0, 0, d)
    g.poly([(-0.024, 0.004), (0.024, 0.004), (0.024, 0.042), (0.0135, 0.0615), (-0.0135, 0.0615), (-0.024, 0.042)], 0, 0.002, BLACK)
    for u, c in ((-0.013, LED), (0.0, LED), (0.013, RED)):
        g.disc(u, 0.045, 0.0095, 0.002, 0.0025, SHADE)
        g.disc(u, 0.045, 0.007, 0.0045, 0.002, c)
    # the table that says what the lamps mean
    g.rect(0, 0.0215, 0.04, 0.026, 0.002, 0.0008, PAPER)
    for r in range(4):
        v = 0.0305 - r * 0.006
        for k in range(3):
            c = (GREEN, GREEN, SHADE) if r == 0 else [(GREEN, SHADE, SHADE), (SHADE, GREEN, SHADE), (RED, RED, RED)][r - 1]
            g.disc(-0.0155 + k * 0.0055, v, 0.0036, 0.0028, 0.0004, c[k])
        g.rect(0.0095, v, 0.0165, 0.0014, 0.0028, 0.0004, DARK)
    it.box(0, -0.009, 0.004, 0.02, 0.043, 0.008, BRASS)
    for s in (-1, 1):
        it.box(s * 0.0111, -0.008, 0.0064, 0.018, 0.0225, 0.004, BRASS)
    for s in (-1, 1):
        r = it.side("right" if s > 0 else "left", s * w / 2, 0.022, d / 2)
        for k in range(3):
            r.rect(0, -0.01 + k * 0.01, 0.018, 0.004, 0, 0.0012, BLACK)
    return done(it, ["plug tester", "earth check", "test lamps", "electrician"], {"body": {ORANGE}, "accent": {BLACK}}, {"body": "case", "accent": "second"}, WORK, mount="surface")


def tool_pouch() -> E:
    it = E("electrician_tool_pouch", "Tool pouch of an electrician", "household")
    hide, hide2, stitch = "#a5683a", "#7f4c28", "#dcb98a"
    # the pouch leans on nothing: a deep back pocket, a lower front pocket and a small one
    it.poly("z", [(-0.1, 0.0), (0.1, 0.0), (0.12, 0.03), (0.12, 0.2), (-0.12, 0.2), (-0.12, 0.03)], 0, 0.06, hide2)
    f = it.front(0, 0, 0.03)
    f.poly([(-0.092, 0.0), (0.092, 0.0), (0.11, 0.025), (0.11, 0.145), (-0.11, 0.145), (-0.11, 0.025)], 0, 0.045, hide)
    f.poly([(0.0, 0.0), (0.08, 0.0), (0.095, 0.02), (0.095, 0.095), (-0.012, 0.095), (-0.012, 0.02)], 0.045, 0.03, hide)
    f.rect(0, 0.137, 0.21, 0.0025, 0.045, 0.0012, stitch)
    f.rect(0.0415, 0.0885, 0.1, 0.0025, 0.075, 0.0012, stitch)
    for u, v in ((-0.1, 0.13), (0.1, 0.13)):
        f.disc(u, v, 0.009, 0.045, 0.002, BRASS)
    # back flap with the belt through it
    it.box(0, -0.034, 0.2, 0.008, 0.1, 0.15, hide2)
    for band in ribbons(smooth([(-0.19, 0.135), (-0.165, 0.075), (-0.1, 0.0445), (0.0, 0.0425), (0.1, 0.0445), (0.165, 0.075), (0.19, 0.135)], 23), 0.007):
        it.up(0, 0, 0.198).poly(band, 0, 0.045, BLACK)
    for x in (-0.07, 0.07):
        it.box(x, -0.0425, 0.03, 0.017, 0.185, 0.07, hide)
    # screwdrivers: blade in the pocket, two-colour insulated handles
    form = [[0, 0], [0.55, 0], [0.75, 0.12], [0.6, 0.24], [1, 0.4], [0.95, 0.85], [0.6, 1], [0, 1]]
    for x, c, y in ((-0.092, RED, 0.21), (-0.06, YELLOW, 0.224), (-0.03, RED, 0.206)):
        it.post(x, 0.004, 0.008, y - 0.03, 0.032, CHROME)
        it.lathe(x, 0.004, 0.027, 0.027, y, 0.095, c, form)
        it.post(x, 0.004, 0.019, y + 0.09, 0.009, BLACK)
    # pliers: two bowed handles, the joint in the pocket
    p = it.front(0.052, 0.19, 0.0)
    for s in (-1, 1):
        p.cable([(s * 0.004, 0.0), (s * 0.019, 0.035), (s * 0.024, 0.075), (s * 0.018, 0.112)], 0.014, -0.004, BLUE)
    p.rect(0, 0.003, 0.03, 0.02, -0.002, 0.01, STEEL)
    # a wire stripper in the front pocket and a voltage pen
    q = it.front(-0.066, 0.135, 0.046)
    for s in (-1, 1):
        q.cable([(s * 0.004, 0.0), (s * 0.014, 0.025), (s * 0.016, 0.055), (s * 0.011, 0.08)], 0.011, 0, ORANGE)
    it.post(0.02, 0.09, 0.014, 0.085, 0.07, YELLOW)
    it.post(0.02, 0.09, 0.008, 0.155, 0.014, OFF)
    it.box(0.026, 0.0985, 0.004, 0.004, 0.105, 0.045, BLACK)
    # a roll of tape on the side
    it.side("right", 0.12, 0.12, 0.0).ring(0, 0, 0.034, 0.019, 0, 0.019, BLUE)
    it.side("right", 0.12, 0.12, 0.0).rect(0, 0.0, 0.013, 0.085, 0, 0.0225, hide)
    return done(it, ["tool belt", "leather", "screwdriver", "pliers"], {"fabric": {hide, hide2}}, {"fabric": "main"}, WORK, mount="surface")


def cable_items() -> list[E]:
    return [
        duct_wall(), duct_floor(), skirting(), cable_tray(), cable_box(), conduit(), conduit_bends(), tv_socket(), network_socket(), fibre_socket(), phone_socket(),
        speaker_plate(), hdmi_plate(), stat_round(), stat_square(), stat_floor(), stat_radiator(), tablet_frame(), door_contact(), bell_transformer(), festoon(),
        multimeter(), socket_tester(), tool_pouch(),
    ]
