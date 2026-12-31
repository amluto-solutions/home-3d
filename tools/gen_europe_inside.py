"""Heating, kitchen and bathroom things that are normal on the European mainland, for the pack amluto.european-home.

`heating_items()`: tiled, pellet and soapstone stoves, a hanging fire, a bread oven, boiler room gear and fuel.
`kitchen_items()`: pots and machines for coffee, cheese, pasta and bread, bottle crates and waste sorting.
`bath_items()`: toilets, a wet corner, washing machines in the bathroom, drying gear and water heaters.

Our own designs at true sizes. Fires glow with a light or a switch, and machines have a power light that follows their
switch or power sensor.
"""

from __future__ import annotations

from collections.abc import Iterator
from contextlib import contextmanager
import math

from gen_garden_living import FIRE, X, done
from gen_outdoor_living import arc

# colours
SOOT = "#17181b"
IRON = "#2b2d30"
IRON_LIGHT = "#44484d"
STEEL = "#b8bdc3"
STEEL_DARK = "#7d848b"
BRASS = "#c79a45"
COPPER = "#c0703f"
RED_COPPER = "#a85a30"
WHITE = "#f1f1ed"
CREAM = "#ece3cd"
PLASTER = "#e9e1d2"
GROUT = "#b9b3a4"
TILE_GREEN = "#4b7a5f"
TILE_GREEN_DARK = "#2f5240"
TILE_BLUE = "#3f6b95"
STONE = "#8b9091"
STONE_DARK = "#6b7071"
STONE_LIGHT = "#a4a9a8"
BRICK = "#b0654a"
BRICK_DARK = "#8d4b36"
OAK = "#b98a57"
OAK_DARK = "#8f6539"
BEECH = "#d9b483"
BARK = "#6d5644"
BIRCH = "#dcd5c7"
CUT = "#e3c493"
EMBER = "#ff5a1a"
FLAME = "#ffa63d"
FLAME_HOT = "#ffd879"
GAS_BLUE = "#4d9dff"
LCD = "#9fd0c4"
GREEN_LIGHT = "#4fd06a"
RUBBER = "#1f2023"
RED = "#b8352e"
BLUE = "#2f6fb0"
COFFEE = "#3b2216"
TILE_FLOOR = "#c9c6bd"
WATER = "#8fc6dc"
TERRACOTTA = "#bd6238"
GLASS = "glass"
METAL = "metal"

ON = {"id": "on", "kind": "power", "name": {"en": "Power light"}}
LIVING = ["living", "dining", "hall"]
PLANT = ["plantroom", "utility", "cellar"]
KITCHEN = ["kitchen", "dining"]
BATH = ["bath", "ensuite"]
WASH = ["bath", "laundry", "utility"]


class E(X):
    """An item in metres, with turned bodies from a profile in metres and a frame that turns a group of parts."""

    def __init__(self, item_id: str, name: str, group: str) -> None:
        super().__init__(item_id, name, group)
        self._frame: tuple[float, float, float] | None = None

    @contextmanager
    def at(self, x: float, z: float, turn: float) -> Iterator[None]:
        """Parts inside are placed from the point (x, z) with their front turned (no lofts)."""
        self._frame = (x, z, turn)
        yield
        self._frame = None

    def p(self, shape, cx, cz, w, d, y, h, color, **kw):  # type: ignore[override]
        if self._frame:
            ox, oz, turn = self._frame
            a = math.radians(turn)
            cx, cz = ox + cx * math.cos(a) - cz * math.sin(a), oz + cx * math.sin(a) + cz * math.cos(a)
            kw["rot"] = kw.get("rot", 0) + turn
        if "rot" in kw:
            kw["rot"] = round((kw["rot"] + 180) % 360 - 180, 2)
        super().p(shape, cx, cz, w, d, y, h, color, **kw)

    def rev(self, x: float, z: float, pts: list[tuple[float, float]], color: str, deep: float = 1, **kw) -> None:
        """A turned body: `pts` are (radius, height) in metres from the bottom up the outside; `deep` squashes it in depth."""
        r = max(q[0] for q in pts)
        low, high = min(q[1] for q in pts), max(q[1] for q in pts)
        self.lathe(x, z, 2 * r, 2 * r * deep, low, high - low, color, [[round(a / r, 4), round((b - low) / (high - low), 4)] for a, b in pts], **kw)

    def ring(self, x: float, z: float, r_out: float, r_in: float, y: float, h: float, color: str, **kw) -> None:
        for a in (0, 180):
            self.poly("y", arc(x, z, r_out, r_in, a, a + 180, 10), y, h, color, **kw)

    def lamp(self, x: float, z: float, y: float, dia: float = 0.009, slot: str = "on") -> None:
        """A status light in a front face at depth z."""
        self.cylz(x, z, 0.006, dia, y, GREEN_LIGHT, bind={"slot": slot, "kind": "blink"})

    def fin(self, tags: list[str], roles: dict[str, set[str]], names: dict[str, str] | None = None, room: list[str] | None = None, **meta) -> E:
        return done(self, tags, roles, names, room, **meta)  # type: ignore[return-value]

    # ---- shared pieces

    def flat_flame(self, x: float, z: float, w: float, y: float, h: float, color: str, lean: float = 0.0, thick: float = 0.008) -> None:
        pts = [(-0.3, 0), (0.3, 0), (0.5, 0.25), (0.34, 0.52), (0.12 + lean, 0.78), (lean, 1), (-0.16 + lean / 2, 0.72), (-0.42, 0.48), (-0.5, 0.22)]
        self.poly("z", [(x + a * w, y + c * h) for a, c in pts], z, thick, color, bind={"slot": "fire", "kind": "glow", "flicker": True})

    def fire_door(self, x: float, z: float, w: float, h: float, y: float, frame: str = IRON, handle: str | None = STEEL, side: int = 1, rim: float = 0.028) -> None:
        """A glazed stove door on the face at depth z: a dark firebox with logs and flames and a frame (a pane would wash the fire out)."""
        iw, ih = w - 2 * rim, h - 2 * rim
        self.box(x, z, w - 0.004, 0.01, y + 0.002, h - 0.004, SOOT)
        base = y + rim
        self.box(x, z + 0.018, iw, 0.024, base - 0.002, ih * 0.09, EMBER, bind={"slot": "fire", "kind": "glow", "flicker": True})
        log = min(0.05, ih * 0.16)
        self.cylx(x, z + 0.018, iw * 0.8, min(log, 0.026), base + ih * 0.12, BARK)
        self.flat_flame(x - iw * 0.2, z + 0.022, iw * 0.42, base + ih * 0.1, ih * 0.52, FLAME, -0.1)
        self.flat_flame(x + iw * 0.21, z + 0.022, iw * 0.4, base + ih * 0.1, ih * 0.6, FLAME, 0.12)
        self.flat_flame(x + iw * 0.01, z + 0.03, iw * 0.36, base + ih * 0.08, ih * 0.44, FLAME_HOT)
        for sx in (-1, 1):
            self.box(x + sx * (w - rim) / 2, z + 0.022, rim, 0.05, y, h, frame)
        for yy in (y, y + h - rim):
            self.box(x, z + 0.022, iw, 0.046, yy, rim, frame)
        if handle:
            self.box(x + side * (w / 2 - rim / 2), z + 0.06, 0.014, 0.03, y + h * 0.4, h * 0.22, handle)

    def tiled(self, x: float, z: float, w: float, d: float, y: float, h: float, rows: int, nx: int, nz: int, tile: str, grout: str = GROUT) -> None:
        """A block clad in tiles: rows with a joint between them and upright joints on all sides."""
        self.box(x, z, w - 0.012, d - 0.012, y, h, grout)
        step = h / rows
        for i in range(rows):
            self.box(x, z, w, d, y + i * step + 0.003, step - 0.006, tile)
        for i in range(1, nx):
            self.box(x - w / 2 + w * i / nx, z, 0.006, d + 0.005, y + 0.003, h - 0.006, grout)
        for i in range(1, nz):
            self.box(x, z - d / 2 + d * i / nz, w + 0.005, 0.006, y + 0.003, h - 0.006, grout)

    def cup(self, x: float, z: float, y: float, r: float, h: float, color: str, fill: str | None = COFFEE, saucer: str | None = None, turn: int = 1) -> None:
        if saucer:
            self.rev(x, z, [(0, y), (r * 0.9, y), (r * 1.75, y + 0.009), (r * 1.7, y + 0.012), (0, y + 0.006)], saucer)
            y += 0.007
        self.rev(x, z, [(0, y), (r * 0.62, y), (r * 0.95, y + h * 0.5), (r, y + h), (r * 0.86, y + h), (r * 0.8, y + h * 0.55), (0, y + h * 0.5)], color)
        if fill:
            self.post(x, z, r * 1.72, y + h * 0.5, h * 0.3, fill)
        a0 = -80 if turn > 0 else 100
        self.poly("z", arc(x + turn * r * 0.9, y + h * 0.55, h * 0.32, h * 0.2, a0, a0 + 160, 7), z, 0.005, color)


# ------------------------------------------------------------------------------------------------- heating


def tiled_stove_bench() -> E:
    it = E("tiled_stove_bench", "Tiled stove with a bench", "heating")
    x = -0.5
    it.box(x, 0, 1.0, 0.8, 0, 0.1, STONE_DARK)
    it.tiled(x, 0, 0.96, 0.76, 0.1, 0.88, 4, 4, 3, TILE_GREEN, TILE_GREEN_DARK)
    it.box(x, 0, 1.02, 0.82, 0.98, 0.05, TILE_GREEN_DARK)
    it.tiled(x, -0.03, 0.74, 0.62, 1.03, 0.84, 4, 3, 2, TILE_GREEN, TILE_GREEN_DARK)
    it.box(x, -0.03, 0.8, 0.68, 1.87, 0.05, TILE_GREEN_DARK)
    it.box(x, -0.03, 0.72, 0.6, 1.92, 0.05, TILE_GREEN)
    it.fire_door(x, 0.384, 0.42, 0.42, 0.3)
    it.box(x, 0.39, 0.3, 0.02, 0.18, 0.06, IRON)
    it.cylz(x, 0.408, 0.02, 0.022, 0.21, BRASS)
    # the bench on its warm base
    it.box(0.5, -0.05, 1.0, 0.6, 0, 0.1, STONE_DARK)
    it.tiled(0.49, -0.05, 0.96, 0.56, 0.1, 0.3, 1, 4, 2, TILE_GREEN, TILE_GREEN_DARK)
    for i in range(4):
        it.rbox(0.51, -0.275 + 0.15 * i, 1.02, 0.142, 0.4, 0.045, OAK, 0.2)
    it.rbox(0.8, -0.03, 0.36, 0.38, 0.445, 0.06, RED, 0.45)
    it.plan = [("rect", x, 0, 1.0, 0.8, True), ("rect", 0.5, -0.05, 1.0, 0.6, False), ("rect", x, -0.03, 0.74, 0.62, False)]
    return it.fin(["kachelofen", "masonry heater", "wood fire", "alpine"], {"body": {TILE_GREEN}, "accent": {TILE_GREEN_DARK}, "wood": {OAK}, "cushion": {RED}}, {"body": "main", "accent": "trim"}, LIVING, slots=[FIRE])


def round_stove() -> E:
    it = E("tiled_stove_round_swedish", "Swedish round tiled stove", "heating")
    r = 0.33
    it.post(0, 0, 0.8, 0, 0.06, STONE_DARK)
    it.post(0, 0, 0.74, 0.06, 0.1, CREAM)
    it.post(0, 0, 2 * r - 0.012, 0.16, 2.0, GROUT)
    for y in (0.16, 0.42, 0.68):
        it.post(0, 0, 2 * r, y + 0.003, 0.254, CREAM)
    it.post(0, 0, 0.73, 0.94, 0.06, TILE_BLUE)
    for y in (1.0, 1.28, 1.56, 1.84):
        it.post(0, 0, 2 * r, y + 0.003, 0.274, CREAM)
    it.post(0, 0, 0.72, 2.12, 0.05, CREAM)
    it.post(0, 0, 0.78, 2.17, 0.05, TILE_BLUE)
    it.rev(0, 0, [(0.35, 2.22), (0.33, 2.27), (0.2, 2.31), (0, 2.33)], CREAM)
    for a in (22.5, 67.5, 112.5, 157.5):  # the upright joints
        it.box(0, 0, 2 * r + 0.004, 0.006, 0.163, 0.774, GROUT, rot=a)
        it.box(0, 0, 2 * r + 0.004, 0.006, 1.0, 1.12, GROUT, rot=a)
    # a painted flower on the front tiles
    for y in (1.14, 1.42, 1.7, 1.98):
        it.poly("z", [(0, y - 0.075), (0.022, y - 0.02), (0.06, y), (0.022, y + 0.02), (0, y + 0.075), (-0.022, y + 0.02), (-0.06, y), (-0.022, y - 0.02)], r - 0.001, 0.012, TILE_BLUE)
    # the fireplace with its two brass doors open
    y, h, z = 0.42, 0.4, 0.31
    it.box(0, z - 0.02, 0.3, 0.05, y, h, SOOT)
    it.box(0, z + 0.013, 0.26, 0.02, y + 0.02, 0.03, EMBER, bind={"slot": "fire", "kind": "glow", "flicker": True})
    it.cylx(0, z + 0.022, 0.23, 0.032, y + 0.06, BARK)
    it.flat_flame(-0.05, z + 0.02, 0.12, y + 0.05, 0.2, FLAME, -0.1)
    it.flat_flame(0.055, z + 0.02, 0.12, y + 0.05, 0.24, FLAME, 0.1)
    it.flat_flame(0, z + 0.028, 0.1, y + 0.05, 0.16, FLAME_HOT)
    for sx in (-1, 1):
        it.box(sx * 0.158, z, 0.02, 0.07, y - 0.02, h + 0.04, BRASS)
        it.box(sx * 0.172, z + 0.11, 0.01, 0.15, y, h, BRASS)
        it.sphere(sx * 0.158, z + 0.165, 0.022, 0.022, y + 0.19, 0.022, BRASS)
    for yy in (y - 0.02, y + h):
        it.box(0, z, 0.3, 0.07, yy, 0.02, BRASS)
    it.plan = [("circle", 0, 0, 0.4), ("circle", 0, 0, 0.33)]
    return it.fin(["kakelugn", "scandinavian", "masonry heater", "gustavian"], {"body": {CREAM}, "accent": {TILE_BLUE}, "metal": {BRASS}}, {"body": "main", "accent": "second"}, LIVING, slots=[FIRE])


def corner_stove() -> E:
    it = E("tiled_stove_corner", "Corner tiled stove", "heating")

    def block(size: float, cut: float, y: float, h: float, color: str) -> None:
        """A square of `size` in the corner with its front corner cut off at 45 degrees."""
        s = size - 0.5
        it.poly("y", [(-0.5, -0.5), (s, -0.5), (s, s - cut), (s - cut, s), (-0.5, s)], y, h, color)

    sand, dark = "#c98f55", "#8a5a30"
    block(1.0, 0.62, 0, 0.1, STONE_DARK)
    block(0.948, 0.6, 0.1, 0.96, dark)
    for i in range(4):
        block(0.96, 0.6, 0.103 + 0.24 * i, 0.234, sand)
    block(1.02, 0.63, 1.06, 0.05, dark)
    block(0.768, 0.48, 1.11, 0.96, dark)
    for i in range(4):
        block(0.78, 0.48, 1.113 + 0.24 * i, 0.234, sand)
    block(0.84, 0.51, 2.07, 0.05, dark)
    block(0.76, 0.46, 2.12, 0.04, sand)
    for size, y in ((0.96, 0.103), (0.78, 1.113)):  # upright joints on the two short sides
        s = size - 0.5
        n = 0.18 if size > 0.9 else 0.15
        it.box(-0.5 + n, s, 0.006, 0.008, y, 0.954, dark)
        it.box(s, -0.5 + n, 0.008, 0.006, y, 0.954, dark)
    with it.at(0.16, 0.16, -45):
        it.fire_door(0, 0.0, 0.44, 0.46, 0.36)
        for sx in (-1, 1):
            it.box(sx * 0.295, 0, 0.006, 0.008, 0.103, 0.954, dark)
        it.box(0, 0.004, 0.3, 0.02, 0.19, 0.07, IRON)
        it.cylz(0, 0.022, 0.02, 0.022, 0.225, BRASS)
    with it.at(0.04, 0.04, -45):  # the warming niche above
        for sx in (-1, 1):
            it.box(sx * 0.195, 0, 0.006, 0.008, 1.113, 0.954, dark)
        it.box(0, 0, 0.3, 0.012, 1.36, 0.22, SOOT)
        for sx in (-1, 1):
            it.box(sx * 0.158, 0.008, 0.016, 0.03, 1.344, 0.252, BRASS)
        for yy in (1.344, 1.58):
            it.box(0, 0.008, 0.3, 0.03, yy, 0.016, BRASS)
        for k in range(-3, 4):
            it.box(k * 0.042, 0.01, 0.012, 0.012, 1.36, 0.22, BRASS)
    it.plan = [("rect", 0, 0, 1.0, 1.0, False), ("line", -0.12, 0.5, 0.5, -0.12)]
    return it.fin(["kachelofen", "masonry heater", "wood fire", "alpine"], {"body": {sand}, "accent": {dark}, "metal": {BRASS}}, {"body": "main", "accent": "trim"}, LIVING, slots=[FIRE])


def pellet_stove() -> E:
    it = E("pellet_stove", "Pellet stove", "heating")
    body = "#8e2f2b"
    it.box(0, 0, 0.44, 0.44, 0, 0.03, IRON)
    it.box(0, 0, 0.42, 0.46, 0.03, 1.0, IRON)
    for sx in (-1, 1):
        it.rbox(sx * 0.24, -0.005, 0.07, 0.47, 0.05, 0.97, body, 0.45)
    it.rbox(0, 0, 0.56, 0.52, 1.02, 0.035, IRON_LIGHT, 0.4)
    it.fire_door(0, 0.23, 0.4, 0.46, 0.4, IRON, STEEL)
    it.box(0, 0.232, 0.4, 0.02, 0.06, 0.3, IRON_LIGHT)
    for i in range(6):  # warm air grille above the door
        it.box(0, 0.236, 0.36, 0.02, 0.89 + 0.02 * i, 0.009, STEEL_DARK)
    it.box(0, -0.09, 0.36, 0.24, 1.055, 0.014, IRON)  # hopper lid
    it.cylx(0, 0.015, 0.16, 0.014, 1.074, STEEL)
    it.box(0.1, 0.12, 0.2, 0.09, 1.053, 0.018, SOOT)
    it.box(0.07, 0.12, 0.1, 0.05, 1.069, 0.005, LCD)
    it.post(0.165, 0.12, 0.012, 1.069, 0.005, GREEN_LIGHT, bind={"slot": "on", "kind": "blink"})
    it.cylz(0.1, -0.27, 0.09, 0.08, 0.2, IRON)
    it.post(0.1, -0.33, 0.082, 0.14, 1.36, IRON)
    it.plan = [("rect", 0, 0, 0.56, 0.52, True), ("circle", 0.1, -0.33, 0.041)]
    return it.fin(["biomass", "wood pellets", "room heater", "italian"], {"body": {body}, "dark": {IRON}}, {"body": "main", "dark": "case"}, LIVING, slots=[FIRE, ON], electric=True)


def pellet_boiler() -> E:
    it = E("pellet_boiler_hopper", "Pellet boiler with a hopper", "heating")
    case, red = "#d9dcdd", "#c4472f"
    x = -0.42
    it.box(x, 0, 0.62, 0.74, 0, 0.06, IRON)
    it.rbox(x, 0, 0.66, 0.78, 0.06, 1.22, case, 0.05)
    it.box(x, 0.388, 0.6, 0.03, 0.12, 0.74, red)
    it.cylx(x, 0.425, 0.3, 0.022, 0.78, IRON)
    for sx in (-1, 1):
        it.box(x + sx * 0.12, 0.413, 0.016, 0.03, 0.77, 0.02, IRON)
    it.box(x, 0.39, 0.6, 0.02, 0.89, 0.34, IRON)
    it.box(x - 0.1, 0.402, 0.2, 0.01, 0.99, 0.14, LCD)
    it.cylz(x + 0.14, 0.408, 0.03, 0.06, 1.06, STEEL)
    it.lamp(x + 0.24, 0.402, 1.06, 0.016)
    it.cylz(x, -0.42, 0.12, 0.15, 1.1, STEEL)
    it.post(x, -0.5, 0.152, 1.02, 0.98, STEEL)
    for i, c in enumerate((RED, BLUE)):  # flow and return
        it.post(x - 0.2 + 0.1 * i, -0.22, 0.035, 1.28, 0.62, COPPER)
        it.post(x - 0.2 + 0.1 * i, -0.22, 0.05, 1.4, 0.05, c)
    # the hopper with a sloping bottom, its lid and the feed screw to the burner
    hx = 0.42
    it.box(hx, 0, 0.72, 0.72, 0.72, 0.62, case)
    it.loft(hx, 0, 0.2, 0.26, 0.24, 0.48, STEEL, tw=0.72, td=0.72)
    for sx in (-1, 1):
        for sz in (-1, 1):
            it.box(hx + sx * 0.345, sz * 0.345, 0.04, 0.04, 0, 0.74, IRON)
    it.loft(hx, 0, 0.78, 0.78, 1.34, 0.07, red, tw=0.66, td=0.66)
    it.cylx(hx, 0.3, 0.2, 0.02, 1.42, IRON)
    it.box(hx, 0.36, 0.14, 0.016, 0.82, 0.42, IRON)
    it.box(hx, 0.367, 0.1, 0.008, 0.84, 0.38, "#c99b62")
    it.box(hx, 0, 0.18, 0.24, 0.17, 0.08, IRON)
    it.beam((hx, 0.2, 0), (x + 0.31, 0.42, 0), 0.09, STEEL_DARK)
    it.plan = [("rect", x, 0, 0.66, 0.78, True), ("rect", hx, 0, 0.72, 0.72, False), ("circle", x, -0.5, 0.076)]
    return it.fin(["biomass", "central heating", "wood pellets", "auger"], {"body": {case}, "accent": {red}}, {"body": "case", "accent": "second"}, PLANT, slots=[ON], electric=True)


def soapstone_stove() -> E:
    it = E("soapstone_stove", "Soapstone stove", "heating")
    it.box(0, 0, 0.78, 0.56, 0, 0.08, STONE_DARK)
    y = 0.08
    for k, h in enumerate((0.26, 0.26, 0.26, 0.24, 0.24, 0.24)):  # split blocks in a bond
        it.box(0, 0, 0.71, 0.49, y, h, STONE_DARK)
        a = 0.28 if k % 2 else 0.44
        it.rbox(-0.36 + a / 2, 0, a - 0.005, 0.5, y + 0.003, h - 0.006, STONE if k % 3 else STONE_LIGHT, 0.03)
        it.rbox(-0.36 + a + (0.72 - a) / 2, 0, 0.72 - a - 0.005, 0.5, y + 0.003, h - 0.006, STONE_LIGHT if k % 3 == 1 else STONE, 0.03)
        y += h
    it.rbox(0, 0, 0.8, 0.57, y, 0.06, STONE_LIGHT, 0.2)
    it.fire_door(0, 0.252, 0.46, 0.52, 0.34, IRON, STEEL)
    it.box(0, 0.255, 0.4, 0.02, 0.2, 0.08, IRON)
    it.cylz(0, 0.272, 0.02, 0.024, 0.24, STEEL)
    # the bake oven above it
    it.box(0, 0.256, 0.4, 0.024, 1.06, 0.26, IRON)
    it.box(0, 0.271, 0.26, 0.008, 1.12, 0.14, SOOT)
    it.cylx(0, 0.298, 0.24, 0.016, 1.285, STEEL)
    for sx in (-1, 1):
        it.box(sx * 0.1, 0.283, 0.012, 0.032, 1.279, 0.012, STEEL)
    it.post(0, -0.08, 0.15, y + 0.06, 0.7, IRON)
    it.post(0, -0.08, 0.18, y + 0.06, 0.03, IRON_LIGHT)
    it.plan = [("rect", 0, 0, 0.8, 0.57, True), ("circle", 0, -0.08, 0.075)]
    return it.fin(["finnish", "masonry heater", "wood fire", "natural stone"], {"body": {STONE, STONE_LIGHT, STONE_DARK}, "dark": {IRON}}, {"body": "main", "dark": "frame"}, LIVING, slots=[FIRE])


def hanging_fireplace() -> E:
    it = E("hanging_fireplace", "Hanging fireplace", "heating")
    it.rev(0, 0, [(0, 0), (0.16, 0.012), (0.34, 0.08), (0.45, 0.2), (0.45, 0.22), (0.42, 0.22), (0.3, 0.12), (0, 0.1)], IRON)
    for a in (150, 270):  # the wall round the back; the front is open
        it.poly("y", arc(0, 0, 0.45, 0.43, a, a + 120, 10), 0.218, 0.26, IRON)
    it.rev(0, 0, [(0.45, 0.476), (0.43, 0.56), (0.32, 0.7), (0.16, 0.8), (0.1, 0.86), (0, 0.86)], IRON)
    it.post(0, 0, 0.18, 0.84, 1.13, IRON)
    it.post(0, 0, 0.34, 1.97, 0.03, IRON_LIGHT)
    it.post(0, 0, 0.21, 0.9, 0.03, IRON_LIGHT)
    it.poly("y", arc(0, 0, 0.462, 0.42, 24, 156, 11), 0.212, 0.02, STEEL_DARK)
    # the fire
    it.post(0, 0.02, 0.5, 0.1, 0.035, "#5a5552")
    it.post(0, 0.04, 0.32, 0.133, 0.02, EMBER, bind={"slot": "fire", "kind": "glow", "flicker": True})
    it.beam((-0.2, 0.17, 0.1), (0.18, 0.19, -0.04), 0.06, BARK)
    it.beam((-0.16, 0.19, -0.1), (0.2, 0.17, 0.14), 0.06, BARK)
    it.beam((-0.04, 0.23, 0.16), (0.04, 0.23, -0.12), 0.055, BARK)
    for x, z, w, h, c in ((-0.08, 0.0, 0.14, 0.26, FLAME), (0.09, 0.0, 0.13, 0.22, FLAME), (0.01, 0.07, 0.12, 0.19, FLAME_HOT)):
        it.flame(x, z, w, 0.2, h, c)
    it.plan = [("circle", 0, 0, 0.45), ("circle", 0, 0, 0.09)]
    return it.fin(["suspended stove", "open fire", "seventies", "designer"], {"body": {IRON}}, {"body": "main"}, ["living", "conservatory"], mount="ceiling", slots=[FIRE])


def bread_oven() -> E:
    it = E("bread_oven_masonry", "Masonry bread oven", "heating")
    w, d = 1.5, 1.05
    f = d / 2
    # the base: two piers and a low arch over the log store
    for sx in (-1, 1):
        it.box(sx * 0.58, 0, 0.34, d, 0, 0.86, PLASTER)
    it.box(0, -0.42, 0.82, 0.2, 0, 0.86, "#a89c89")
    arch = [(0.42, 0.858), (-0.42, 0.858), *[(-0.412 * math.cos(math.radians(a)), 0.5 + 0.27 * math.sin(math.radians(a))) for a in range(0, 181, 18)]]
    it.poly("z", arch, 0.02, d - 0.04, PLASTER)
    for i in range(4):
        it.cylz(-0.27 + 0.18 * i, 0.05, 0.7, 0.16, 0.08, BARK, top=CUT)
    for i in range(3):
        it.cylz(-0.18 + 0.18 * i, 0.03, 0.7, 0.15, 0.225, BARK)
    it.box(0, 0.05, w + 0.08, d + 0.14, 0.86, 0.07, STONE_LIGHT)
    # the oven block with its brick mouth
    it.box(0, -0.03, w - 0.04, d - 0.06, 0.93, 0.74, PLASTER)
    z = f - 0.06
    it.poly("z", [(-0.27, 0.935), (0.27, 0.935), *[(0.27 * math.cos(math.radians(a)), 1.17 + 0.25 * math.sin(math.radians(a))) for a in range(0, 181, 15)]], z, 0.012, SOOT)
    for k in range(9):
        a = 20 * k
        it.poly("z", arc(0, 1.17, 0.37, 0.265, a + 0.8, a + 19.2, 2), z + 0.01, 0.05, BRICK if k % 2 else BRICK_DARK)
    for sx in (-1, 1):
        for k in range(3):
            it.box(sx * 0.318, z + 0.01, 0.105, 0.05, 0.932 + 0.08 * k, 0.074, BRICK_DARK if k % 2 else BRICK)
    it.box(0, z + 0.012, 0.44, 0.02, 0.932, 0.03, EMBER, bind={"slot": "fire", "kind": "glow", "flicker": True})
    it.flat_flame(-0.1, z + 0.012, 0.18, 0.95, 0.2, FLAME, -0.1)
    it.flat_flame(0.09, z + 0.012, 0.2, 0.95, 0.25, FLAME, 0.1)
    it.flat_flame(0, z + 0.02, 0.15, 0.95, 0.15, FLAME_HOT)
    it.box(0, 0.03, w + 0.02, d + 0.0, 1.67, 0.07, OAK_DARK)
    it.loft(0, -0.03, w - 0.08, d - 0.1, 1.74, 0.66, PLASTER, tz=-0.25, tw=0.5, td=0.42)
    # a loaf on the stone shelf, and the peel
    it.sphere(0.56, 0.52, 0.22, 0.15, 0.92, 0.1, "#b9793b")
    it.beam((-0.68, 0.002, 0.62), (-0.68, 1.5, 0.565), 0.03, BEECH)
    it.poly("z", [(-0.77, 1.5), (-0.59, 1.5), (-0.58, 1.75), (-0.62, 1.86), (-0.74, 1.86), (-0.78, 1.75)], 0.575, 0.014, BEECH)
    it.plan = [("rect", 0, 0, w, d, False), ("rect", 0, -0.25, 0.5, 0.42, True), ("rect", 0, 0.05, w + 0.08, d + 0.14, False)]
    return it.fin(["wood-fired", "farmhouse", "baking", "tuscan"], {"body": {PLASTER}, "accent": {BRICK, BRICK_DARK}, "wood": {OAK_DARK, BEECH}}, {"body": "main", "accent": "second"}, ["kitchen", "dining", "terrace"], slots=[FIRE])


def trench_heater() -> E:
    it = E("trench_heater_floor", "Trench heater under a big window", "heating")
    w, d = 1.6, 0.28
    for sz in (-1, 1):
        it.box(0, sz * (d / 2 - 0.01), w, 0.02, 0, 0.022, STEEL)
    for sx in (-1, 1):
        it.box(sx * (w / 2 - 0.01), 0, 0.02, d - 0.04, 0, 0.022, STEEL)
    it.box(0, 0, w - 0.04, d - 0.04, 0, 0.002, SOOT)
    n = 34
    for i in range(n):  # the roll-up grille
        it.box(-w / 2 + 0.035 + 0.0345 * i, 0, 0.017, d - 0.044, 0.01, 0.01, OAK)
    # its end is rolled back: copper pipes with fins show in the trench
    x0 = -w / 2 + 0.035 + 0.0345 * n
    it.cylz(x0 + 0.03, 0, d - 0.044, 0.075, 0.048, OAK)
    it.cylz(x0 + 0.03, 0, d - 0.036, 0.045, 0.048, OAK_DARK)
    for z in (-0.045, 0.045):
        it.cylx(0.6, z, 0.36, 0.014, 0.009, COPPER)
    for i in range(12):
        it.box(x0 + 0.085 + 0.022 * i, 0, 0.005, 0.17, 0.001, 0.017, STEEL)
    it.plan = [("rect", 0, 0, w, d, False)] + [("line", -w / 2 + 0.1 * i, -d / 2, -w / 2 + 0.1 * i, d / 2) for i in range(1, 16)]
    return it.fin(["floor convector", "underfloor grille", "patio door", "radiator"], {"wood": {OAK}, "metal": {STEEL}}, {"wood": "grille", "metal": "frame"}, ["living", "dining", "conservatory", "office"])


def ufh_cabinet() -> E:
    it = E("ufh_manifold_cabinet", "Underfloor heating manifold cabinet", "heating")
    w, h, d = 0.8, 0.72, 0.13
    it.box(0, -d / 2 + 0.004, w, 0.008, 0, h, WHITE)
    for sx in (-1, 1):
        it.box(sx * (w / 2 - 0.01), 0.004, 0.02, d - 0.008, 0, h, WHITE)
    for y in (0, h - 0.02):
        it.box(0, 0.004, w - 0.04, d - 0.008, y, 0.02, WHITE)
    it.box(-w / 2 - 0.004, d / 2 + 0.36, 0.016, 0.72, 0.01, h - 0.02, WHITE)  # the door stands open
    it.box(-w / 2 + 0.008, d / 2 + 0.68, 0.012, 0.02, h / 2 - 0.04, 0.08, IRON)
    for y, c in ((0.5, RED), (0.3, BLUE)):
        it.cylx(0.02, -0.01, 0.6, 0.036, y, BRASS)
        it.box(0.2, -0.04, 0.03, 0.044, y - 0.035, 0.07, STEEL_DARK)
        it.cylx(-0.31, -0.01, 0.07, 0.05, y, STEEL)
        it.box(-0.31, 0.026, 0.02, 0.03, y - 0.012, 0.07, c)
    for i in range(6):
        x = -0.2 + 0.085 * i
        it.post(x, -0.01, 0.026, 0.516, 0.07, GLASS)
        it.post(x, -0.01, 0.012, 0.516, 0.03 + 0.006 * (i % 3), RED)
        it.post(x, -0.01, 0.036, 0.316, 0.05, WHITE)
        it.post(x, -0.01, 0.016, 0.02, 0.265, "#d9793a" if i % 2 else "#e2dfd8")
        it.post(x + 0.028, -0.035, 0.016, 0.02, 0.465, "#d9793a")
    it.box(0.1, -0.036, 0.34, 0.044, 0.615, 0.055, IRON)
    it.lamp(0.24, -0.013, 0.642, 0.012)
    it.plan = [("rect", 0, 0, w, d, True)]
    return it.fin(["heating circuits", "flow meters", "wall box", "actuators"], {"body": {WHITE}}, {"body": "case"}, ["hall", "utility", "plantroom", "bath"], mount="wall", wall_y=0.35, electric=True, slots=[{"id": "on", "kind": "power", "name": {"en": "Heating control"}}])


def district_heating() -> E:
    it = E("district_heating_station", "District heating station", "heating")
    w, h = 0.5, 0.78
    grey = "#3b4045"
    it.box(0, -0.13, w, 0.04, 0.1, h, grey)  # back shell of insulation
    for sx in (-1, 1):
        it.box(sx * (w / 2 - 0.015), 0.0, 0.03, 0.22, 0.1, h, grey)
    it.box(0, 0, w - 0.06, 0.22, 0.1 + h - 0.03, 0.03, grey)
    # the plate heat exchanger
    for i in range(7):
        it.box(-0.12, -0.1 + 0.022 * i, 0.13 - 0.006 * (i % 2), 0.0222, 0.4 + 0.003 * (i % 2), 0.36 - 0.006 * (i % 2), STEEL_DARK if i % 2 else STEEL)
    it.box(-0.12, 0.048, 0.14, 0.014, 0.39, 0.38, STEEL)
    for sx in (-1, 1):
        for y in (0.43, 0.72):
            it.cylz(-0.12 + sx * 0.042, 0.063, 0.02, 0.034, y, BRASS)
    # pump, meter and the pipes to five valves
    it.cylz(0.1, 0.0, 0.13, 0.12, 0.5, IRON)
    it.cylz(0.1, 0.07, 0.05, 0.1, 0.5, RED)
    it.cylz(0.1, 0.097, 0.008, 0.05, 0.5, STEEL)
    it.box(0.1, -0.025, 0.17, 0.17, 0.66, 0.12, WHITE)
    it.box(0.1, 0.063, 0.1, 0.01, 0.7, 0.05, LCD)
    it.lamp(0.17, 0.062, 0.68, 0.01)
    for i, c in enumerate((RED, BLUE, RED, BLUE, "#4c9a5a")):
        x = -0.18 + 0.09 * i
        it.post(x, -0.018, 0.022, 0.0, (0.45, 0.45, 0.45, 0.52, 0.6)[i], COPPER)
        it.cylz(x, -0.01, 0.05, 0.036, 0.14, BRASS)
        it.box(x, 0.022, 0.018, 0.014, 0.115, 0.06, c)
    it.beam((-0.18, 0.447, 0.0), (0.2, 0.447, 0.0), 0.022, COPPER)
    it.post(0.18, 0.02, 0.022, 0.44, 0.23, COPPER)
    it.plan = [("rect", 0, 0, w, 0.3, True), ("line", -0.25, -0.15, 0.25, 0.15), ("line", -0.25, 0.15, 0.25, -0.15)]
    return it.fin(["heat interface unit", "hiu", "heat network", "heat exchanger"], {"body": {grey}}, {"body": "case"}, PLANT + ["hall"], mount="wall", wall_y=0.75, electric=True, slots=[ON])


def gas_wall_heater() -> E:
    it = E("gas_wall_heater_italian", "Gas wall heater, Italian style", "heating")
    ivory, brown = "#e8dcc0", "#7b5a3d"
    w, h, d = 0.72, 0.62, 0.22
    it.box(0, -0.02, w - 0.04, d - 0.04, 0, h - 0.02, IRON)
    it.rbox(0, 0.03, w, d - 0.06, 0.05, h - 0.12, ivory, 0.12)
    it.rbox(0, 0.0, w + 0.02, d, h - 0.06, 0.05, brown, 0.3)
    for i in range(13):
        it.box(-0.3 + 0.05 * i, 0.105, 0.022, 0.02, h - 0.2, 0.11, SOOT)
    it.box(0, 0.106, w - 0.03, 0.018, 0.36, 0.014, BRASS)
    # the flame window
    it.box(0, 0.108, 0.24, 0.012, 0.14, 0.13, SOOT)
    for i in range(5):
        it.flat_flame(-0.08 + 0.04 * i, 0.117, 0.034, 0.145, 0.07 + 0.012 * (i % 2), GAS_BLUE, thick=0.006)
    for sx in (-1, 1):
        it.box(sx * 0.126, 0.114, 0.012, 0.026, 0.128, 0.154, BRASS)
    for y in (0.128, 0.27):
        it.box(0, 0.114, 0.24, 0.026, y, 0.012, BRASS)
    it.cylz(0.27, 0.122, 0.03, 0.05, 0.2, brown)
    it.box(0.27, 0.14, 0.008, 0.008, 0.2, 0.022, WHITE)
    it.cylz(-0.27, 0.115, 0.02, 0.024, 0.2, RED)
    it.plan = [("rect", 0, 0, w, d, True)]
    return it.fin(["stufa a gas", "convector", "retro", "flued"], {"body": {ivory}, "accent": {brown}, "metal": {BRASS}}, {"body": "main", "accent": "second"}, ["living", "kitchen", "hall"], mount="wall", wall_y=0.12, electric=True, slots=[FIRE])


def pellet_sacks() -> E:
    it = E("pellet_sack_stack", "Pellet sack stack", "heating")
    sack, print_c = "#e9e6da", "#3d7a45"
    for x in (-0.37, 0, 0.37):
        it.box(x, 0, 0.1, 0.6, 0, 0.09, OAK_DARK)
    for i in range(5):
        it.box(0, -0.25 + 0.125 * i, 0.86, 0.09, 0.09, 0.02, OAK)
    y = 0.11
    for k in range(5):
        for sx in (-1, 1):
            x = sx * 0.212 + (0.012 if k % 2 else -0.008)
            it.rbox(x, 0.006 * (k % 3 - 1), 0.415, 0.61, y, 0.122, sack, 0.42)
            it.rbox(x, 0.006 * (k % 3 - 1), 0.3, 0.618, y + 0.03, 0.062, print_c, 0.4)
        y += 0.112
    for sx in (-1, 1):
        x = sx * 0.212 - 0.008
        it.box(x, 0, 0.27, 0.36, y + 0.008, 0.005, print_c)
        it.poly("y", [(x + 0.07 * math.cos(math.radians(a)) * (1 if i % 2 else 0.45), 0.06 + 0.09 * math.sin(math.radians(a)) * (1 if i % 2 else 0.45)) for i, a in enumerate(range(0, 360, 36))], y + 0.012, 0.004, "#f2c14b")
        it.box(x, -0.1, 0.2, 0.05, y + 0.012, 0.004, sack)
    it.plan = [("rect", 0, 0, 0.86, 0.62, False), ("rect", -0.21, 0, 0.4, 0.6, False), ("rect", 0.21, 0, 0.4, 0.6, False)]
    return it.fin(["fuel bags", "wood pellets", "pallet", "biomass"], {"body": {sack}, "accent": {print_c}, "wood": {OAK, OAK_DARK}}, {"body": "main", "accent": "second"}, PLANT + ["garage"], surface=True)


def firewood_basket() -> E:
    it = E("firewood_basket_tools", "Firewood basket and tools", "heating")
    wick, wick2 = "#a97c48", "#8a6236"
    x = -0.2
    for k in range(6):  # woven courses
        r = 0.2 + 0.008 * k
        it.rev(x, 0, [(0, 0.05 * k), (r, 0.05 * k), (r + 0.008, 0.05 * k + 0.025), (r + 0.004, 0.05 * k + 0.05), (0, 0.05 * k + 0.05)], wick2 if k % 2 else wick)
    it.ring(x, 0, 0.262, 0.215, 0.3, 0.028, wick)
    it.poly("z", arc(x, 0.3, 0.255, 0.232, 0, 180, 11), 0, 0.024, wick2)
    for i, (dx, dz, y) in enumerate(((-0.12, 0, 0.34), (0, 0.0, 0.34), (0.12, 0, 0.34), (-0.06, 0.01, 0.435), (0.06, -0.01, 0.435))):
        c = BIRCH if i % 2 else BARK
        it.cylz(x + dx, dz, 0.36, 0.11, y, c)
        it.cylz(x + dx, dz, 0.366, 0.09, y, CUT)
    # the stand with a poker, a brush, a shovel and tongs
    tx = 0.27
    it.post(tx, 0, 0.24, 0, 0.018, IRON)
    it.post(tx, 0, 0.018, 0.018, 0.68, IRON)
    it.sphere(tx, 0, 0.036, 0.036, 0.69, 0.036, BRASS)
    for a in (45, 135):
        it.box(tx, 0, 0.2, 0.012, 0.56, 0.012, IRON, rot=a)
    for sx, sz, kind in ((-1, 1, "brush"), (1, 1, "shovel"), (-1, -1, "poker"), (1, -1, "tongs")):
        px, pz = tx + sx * 0.068, sz * 0.068
        it.post(px, pz, 0.01, 0.16, 0.42, IRON)
        it.rev(px, pz, [(0, 0.555), (0.008, 0.555), (0.012, 0.6), (0.007, 0.635), (0.012, 0.65), (0, 0.66)], BRASS)
        if kind == "brush":
            it.loft(px, pz, 0.075, 0.034, 0.05, 0.09, "#3b2c20", tw=0.05, td=0.024)
            it.box(px, pz, 0.056, 0.03, 0.14, 0.03, OAK_DARK)
        elif kind == "shovel":
            it.loft(px, pz, 0.09, 0.012, 0.04, 0.13, IRON_LIGHT, tw=0.07)
        elif kind == "poker":
            it.post(px, pz, 0.012, 0.05, 0.12, IRON)
            it.beam((px, 0.08, pz), (px - 0.035, 0.105, pz), 0.012, IRON)
        else:
            for s in (-1, 1):
                it.beam((px + s * 0.004, 0.18, pz), (px + s * 0.022, 0.05, pz), 0.01, IRON)
    it.plan = [("circle", x, 0, 0.262), ("circle", tx, 0, 0.12), ("line", x - 0.1, -0.17, x - 0.1, 0.17), ("line", x + 0.1, -0.17, x + 0.1, 0.17)]
    return it.fin(["logs", "fireside", "poker", "companion set"], {"wood": {wick, wick2}, "metal": {BRASS}}, None, LIVING)


def heating_items() -> list:
    return [tiled_stove_bench(), round_stove(), corner_stove(), pellet_stove(), pellet_boiler(), soapstone_stove(), hanging_fireplace(), bread_oven(), trench_heater(),
            ufh_cabinet(), district_heating(), gas_wall_heater(), pellet_sacks(), firewood_basket()]


# ------------------------------------------------------------------------------------------------- kitchen


def fork(it: E, x: float, z: float, y: float, tx: float, tz: float, h: float, color: str) -> None:
    """A long fork that leans out of a pot, its coloured handle up."""
    it.loft(x, z, 0.005, 0.005, y, h * 0.6, STEEL, tx=x + (tx - x) * 0.6, tz=z + (tz - z) * 0.6, tw=0.005, td=0.005)
    it.loft(x + (tx - x) * 0.6, z + (tz - z) * 0.6, 0.009, 0.009, y + h * 0.6, h * 0.4, color, tx=tx, tz=tz, tw=0.011, td=0.011)


def moka_pot() -> E:
    it = E("moka_pot", "Moka pot", "kitchen")
    it.rev(0, 0, [(0, 0), (0.048, 0), (0.05, 0.004), (0.04, 0.075), (0, 0.075)], METAL)
    it.rev(0, 0, [(0, 0.074), (0.044, 0.074), (0.044, 0.09), (0, 0.09)], STEEL_DARK)
    it.rev(0, 0, [(0, 0.089), (0.036, 0.089), (0.05, 0.172), (0, 0.172)], METAL)
    it.rev(0, 0, [(0.051, 0.171), (0.05, 0.177), (0.012, 0.196), (0, 0.196)], METAL)
    it.rev(0, 0, [(0, 0.194), (0.006, 0.194), (0.012, 0.21), (0.009, 0.218), (0, 0.22)], RUBBER)
    it.poly("z", [(-0.043, 0.135), (-0.066, 0.178), (-0.045, 0.172)], 0, 0.028, METAL)  # spout
    it.poly("z", [(0.044, 0.172), (0.044, 0.158), (0.078, 0.152), (0.072, 0.07), (0.084, 0.066), (0.097, 0.16), (0.085, 0.172)], 0, 0.018, RUBBER)
    it.cylz(0, 0.045, 0.012, 0.011, 0.045, BRASS)  # safety valve
    it.cup(-0.115, 0.05, 0, 0.032, 0.05, WHITE, COFFEE, WHITE, -1)
    it.plan = [("circle", 0, 0, 0.05), ("rect", 0.07, 0, 0.05, 0.018, True), ("circle", -0.115, 0.05, 0.05)]
    return it.fin(["caffettiera", "stovetop espresso", "coffee maker", "italian"], {"dark": {RUBBER}, "accent": {WHITE}}, {"dark": "handles", "accent": "second"}, KITCHEN, mount="surface")


def lever_espresso() -> E:
    it = E("espresso_machine_lever", "Lever espresso machine", "appliance")
    it.rbox(0, 0, 0.26, 0.34, 0.012, 0.055, METAL, 0.25)
    for sx in (-1, 1):
        for sz in (-1, 1):
            it.post(sx * 0.1, sz * 0.13, 0.026, 0, 0.014, RUBBER)
    it.box(0, 0.09, 0.2, 0.13, 0.066, 0.006, SOOT)
    for i in range(6):
        it.box(-0.08 + 0.032 * i, 0.09, 0.012, 0.12, 0.071, 0.004, STEEL)
    it.rev(0, -0.07, [(0, 0.066), (0.058, 0.066), (0.058, 0.08), (0.05, 0.085), (0.05, 0.27), (0.058, 0.275), (0.058, 0.288), (0.045, 0.31), (0, 0.322)], COPPER)
    it.rev(0, -0.07, [(0, 0.318), (0.016, 0.318), (0.02, 0.335), (0.014, 0.35), (0, 0.352)], RUBBER)
    it.cylz(0, 0.0, 0.1, 0.034, 0.24, METAL)
    it.rev(0, 0.075, [(0, 0.175), (0.036, 0.175), (0.036, 0.205), (0.026, 0.21), (0.026, 0.33), (0.03, 0.335), (0.03, 0.35), (0, 0.35)], METAL)
    it.post(0, 0.075, 0.012, 0.35, 0.03, STEEL)
    # the lever stands up and forward
    it.beam((0, 0.375, 0.055), (0, 0.41, 0.09), 0.014, METAL, 0.02)
    it.beam((0, 0.4, 0.08), (0, 0.55, 0.19), 0.012, METAL)
    it.beam((0, 0.54, 0.182), (0, 0.63, 0.249), 0.028, OAK_DARK)
    # portafilter, cup, gauge and steam pipe
    it.post(0, 0.075, 0.066, 0.152, 0.026, METAL)
    it.beam((0, 0.163, 0.1), (0, 0.152, 0.145), 0.014, METAL)
    it.beam((0, 0.153, 0.142), (0, 0.13, 0.24), 0.021, OAK_DARK)
    it.post(0, 0.075, 0.016, 0.135, 0.02, METAL)
    it.cup(0, 0.075, 0.075, 0.03, 0.05, WHITE, COFFEE)
    it.cylz(-0.055, -0.02, 0.03, 0.052, 0.245, BRASS)
    it.cylz(-0.055, -0.003, 0.004, 0.042, 0.245, WHITE)
    it.cylx(0.07, -0.05, 0.06, 0.014, 0.29, METAL)
    it.cylx(0.108, -0.05, 0.02, 0.036, 0.29, OAK_DARK)
    it.beam((0.085, 0.29, -0.05), (0.095, 0.12, 0.02), 0.008, METAL)
    it.lamp(0.1, 0.17, 0.04, 0.012)
    it.plan = [("rect", 0, 0, 0.26, 0.34, False), ("circle", 0, -0.07, 0.058), ("line", 0, 0.05, 0, 0.17)]
    return it.fin(["barista", "coffee machine", "piston", "italian"], {"body": {COPPER}, "wood": {OAK_DARK}}, {"body": "second", "metal": "main", "wood": "handles"}, KITCHEN, mount="surface", electric=True, slots=[ON])


def french_press_set() -> E:
    it = E("french_press_set", "French press set", "kitchen")
    it.rbox(0.03, 0, 0.42, 0.25, 0, 0.014, OAK, 0.3)
    y, x = 0.014, -0.06
    it.post(x, 0, 0.108, y, 0.012, METAL)
    it.post(x, 0, 0.101, y + 0.012, 0.1, COFFEE)
    it.post(x, 0, 0.1, y + 0.011, 0.165, GLASS)
    for k in (0.03, 0.15):
        it.ring(x, 0, 0.054, 0.049, y + k, 0.01, METAL)
    for a in (45, 135, 225, 315):
        c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
        it.post(x + 0.052 * c, 0.052 * s, 0.007, y, 0.16, METAL)
    it.rev(x, 0, [(0, y + 0.174), (0.055, y + 0.174), (0.055, y + 0.184), (0.03, y + 0.2), (0, y + 0.203)], METAL)
    it.post(x, 0, 0.006, y + 0.112, 0.14, STEEL)
    it.post(x, 0, 0.092, y + 0.112, 0.006, STEEL)
    it.sphere(x, 0, 0.026, 0.026, y + 0.245, 0.026, RUBBER)
    it.poly("z", [(x - 0.052, y + 0.16), (x - 0.052, y + 0.145), (x - 0.085, y + 0.14), (x - 0.085, y + 0.045), (x - 0.052, y + 0.04), (x - 0.052, y + 0.028), (x - 0.1, y + 0.034), (x - 0.1, y + 0.152)], 0, 0.02, RUBBER)
    for z in (-0.06, 0.06):
        it.cup(0.12, z, y, 0.038, 0.07, WHITE, COFFEE, WHITE)
    it.plan = [("rect", 0.03, 0, 0.42, 0.25, False), ("circle", x, 0, 0.054), ("circle", 0.12, -0.06, 0.05), ("circle", 0.12, 0.06, 0.05)]
    return it.fin(["cafetiere", "coffee maker", "plunger", "breakfast"], {"wood": {OAK}, "dark": {RUBBER}, "accent": {WHITE}}, {"dark": "handles", "accent": "second", "metal": "frame"}, KITCHEN, mount="surface")


def turkish_coffee() -> E:
    it = E("turkish_coffee_set", "Turkish coffee set", "kitchen")
    it.rev(0, 0, [(0, 0), (0.15, 0), (0.17, 0.014), (0.166, 0.014), (0.148, 0.005), (0, 0.005)], BRASS)
    it.ring(0, 0, 0.12, 0.112, 0.004, 0.003, RED_COPPER)
    y, x, z = 0.005, -0.03, -0.045
    it.rev(x, z, [(0, y), (0.044, y), (0.05, y + 0.02), (0.046, y + 0.045), (0.033, y + 0.068), (0.04, y + 0.09), (0.036, y + 0.09), (0.03, y + 0.074), (0, y + 0.074)], COPPER)
    it.post(x, z, 0.062, y + 0.074, 0.006, "#5b3a22")
    it.ring(x, z, 0.052, 0.046, y + 0.02, 0.008, BRASS)
    it.beam((x + 0.036, y + 0.08, z), (x + 0.22, y + 0.135, z), 0.011, BRASS)
    it.beam((x + 0.2, y + 0.129, z), (x + 0.235, y + 0.14, z), 0.018, OAK_DARK)
    for cx, cz in ((-0.09, 0.055), (0.03, 0.09)):
        it.cup(cx, cz, y, 0.026, 0.042, WHITE, COFFEE, TILE_BLUE)
        it.ring(cx, cz, 0.0267, 0.022, y + 0.038, 0.006, BRASS)
    # sugar bowl with cubes of lokum
    bx, bz = 0.105, 0.025
    it.rev(bx, bz, [(0, y), (0.018, y), (0.032, y + 0.024), (0.029, y + 0.024), (0.016, y + 0.008), (0, y + 0.008)], COPPER)
    for i, (dx, dz) in enumerate(((-0.01, -0.008), (0.011, -0.004), (0, 0.011))):
        it.rbox(bx + dx, bz + dz, 0.017, 0.017, y + 0.012, 0.018, ("#e7a3a8", "#f0dfb8", "#b9cf98")[i], 0.15, rot=20 * i)
    it.plan = [("circle", 0, 0, 0.17), ("circle", x, z, 0.05), ("line", x, z, x + 0.23, z), ("circle", -0.09, 0.055, 0.04), ("circle", 0.03, 0.09, 0.04)]
    return it.fin(["cezve", "ibrik", "copper pot", "mocha"], {"metal": {BRASS}, "body": {COPPER}, "accent": {TILE_BLUE}}, {"metal": "details", "body": "main", "accent": "second"}, KITCHEN, mount="surface")


def raclette_grill() -> E:
    it = E("raclette_grill", "Raclette grill", "appliance")
    it.rbox(0, 0, 0.44, 0.22, 0.012, 0.025, IRON, 0.4)
    for sx in (-1, 1):
        for sz in (-1, 1):
            it.post(sx * 0.17, sz * 0.075, 0.024, 0, 0.014, RUBBER)
        it.box(sx * 0.2, 0, 0.022, 0.12, 0.03, 0.08, IRON)
        it.box(sx * 0.232, 0, 0.026, 0.1, 0.112, 0.016, IRON)
    it.box(0, 0, 0.39, 0.03, 0.085, 0.01, EMBER, bind={"slot": "on", "kind": "glow"})
    it.rbox(0, 0, 0.46, 0.24, 0.105, 0.022, IRON_LIGHT, 0.4)
    it.box(0, 0, 0.42, 0.2, 0.125, 0.004, SOOT)
    # four pans on each long side under the hot plate, handles in four colours
    hues = ("#c8402f", "#e0a52c", "#3f7f58", "#2f6fa0")
    for i, c in enumerate(hues):
        for sz in (-1, 1):
            x = -0.135 + 0.09 * i
            it.box(x, sz * 0.09, 0.076, 0.085, 0.037, 0.01, SOOT)
            it.box(x, sz * 0.09, 0.066, 0.075, 0.045, 0.007, "#f3cf6a")
            it.box(x, sz * 0.165, 0.016, 0.07, 0.04, 0.012, c)
    for i, (x, z) in enumerate(((-0.16, -0.05), (-0.16, 0.05), (-0.09, 0.0))):
        it.cylz(x, z, 0.06, 0.02, 0.138, ("#b0523a", "#a4482f", "#b9603f")[i])
    for x, z in ((0.0, -0.045), (0.04, 0.03), (-0.02, 0.05)):
        it.post(x, z, 0.042, 0.128, 0.012, "#c9a06a")
    for x, z, c in ((0.12, -0.04, "#c23b2c"), (0.16, 0.02, "#4f8a3c"), (0.11, 0.045, "#e3b53a")):
        it.rbox(x, z, 0.05, 0.026, 0.128, 0.01, c, 0.4, rot=25 if z > 0 else -20)
    it.lamp(0.0, 0.112, 0.024, 0.01, "power")
    it.plan = [("rect", 0, 0, 0.46, 0.24, False)] + [("line", -0.135 + 0.09 * i, sz * 0.12, -0.135 + 0.09 * i, sz * 0.2) for i in range(4) for sz in (-1, 1)]
    return it.fin(["cheese", "table grill", "swiss", "party"], {"body": {IRON}, "accent": {IRON_LIGHT}}, {"body": "main", "accent": "top"}, KITCHEN, mount="surface", electric=True, slots=[{"id": "power", "kind": "power", "name": {"en": "Power light"}}, {"id": "on", "kind": "glow", "name": {"en": "Heating element"}}])


def cheese_fondue() -> E:
    it = E("fondue_set_cheese", "Cheese fondue set", "kitchen")
    it.post(0, 0, 0.26, 0, 0.012, OAK_DARK)
    for a in (90, 210, 330):
        c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
        it.loft(0.1 * c, 0.1 * s, 0.01, 0.01, 0.012, 0.09, IRON, tx=0.082 * c, tz=0.082 * s)
    it.ring(0, 0, 0.09, 0.074, 0.1, 0.008, IRON)
    it.rev(0, 0, [(0, 0.012), (0.036, 0.012), (0.036, 0.04), (0.02, 0.046), (0, 0.046)], STEEL)
    for dx, h in ((-0.01, 0.026), (0.011, 0.03), (0, 0.038)):
        it.rev(dx, 0.004, [(0, 0.045), (0.008, 0.052), (0.003, 0.045 + h * 0.7), (0, 0.045 + h)], GAS_BLUE)
    it.rev(0, 0, [(0, 0.108), (0.085, 0.108), (0.11, 0.135), (0.112, 0.18), (0.118, 0.186), (0.106, 0.186), (0.1, 0.165), (0, 0.165)], RED)
    it.post(0, 0, 0.206, 0.165, 0.008, "#f4d06f")
    it.beam((0.1, 0.168, 0), (0.24, 0.188, 0), 0.026, RED)
    for i, (a, c) in enumerate(((20, "#2f6fa0"), (75, "#e0a52c"), (140, "#3f7f58"), (215, "#c8402f"))):
        ca, sa = math.cos(math.radians(a)), math.sin(math.radians(a))
        fork(it, 0.05 * ca, 0.05 * sa, 0.168, 0.17 * ca, 0.17 * sa, 0.15 + 0.008 * i, c)
    # a basket of bread cubes beside it
    bx, bz = -0.19, 0.1
    it.rev(bx, bz, [(0, 0), (0.05, 0), (0.07, 0.045), (0.064, 0.045), (0.046, 0.012), (0, 0.012)], "#a97c48")
    for i in range(7):
        a = 60 * i
        r = 0.032 if i < 6 else 0
        it.rbox(bx + r * math.cos(math.radians(a)), bz + r * math.sin(math.radians(a)), 0.03, 0.03, 0.011, 0.04 if i == 6 else 0.032, "#e6bf7f" if i % 2 else "#cf9550", 0.12, rot=a)
    it.plan = [("circle", 0, 0, 0.13), ("circle", 0, 0, 0.1), ("line", 0.1, 0, 0.24, 0), ("circle", bx, bz, 0.07)]
    return it.fin(["caquelon", "swiss", "bread cubes", "party"], {"body": {RED}, "wood": {OAK_DARK}, "dark": {IRON}}, {"body": "main", "dark": "frame"}, KITCHEN, mount="surface")


def paella_burner() -> E:
    it = E("paella_burner_pan", "Paella burner with a pan", "kitchen")
    top = 0.72
    for a in (90, 210, 330):
        c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
        it.loft(0.36 * c, 0.36 * s, 0.03, 0.03, 0, top, IRON, tx=0.25 * c, tz=0.25 * s)
        it.beam((0.335 * c, 0.2, 0.335 * s), (0, 0.24, 0), 0.016, IRON)
        it.box(0.15 * c, 0.15 * s, 0.24, 0.016, top - 0.03, 0.018, IRON, rot=a)
    for r in (0.21, 0.12):
        it.ring(0, 0, r + 0.012, r - 0.012, top - 0.012, 0.024, IRON_LIGHT)
        for i in range(8):
            a = math.radians(45 * i + (0 if r > 0.2 else 20))
            it.rev(r * math.cos(a), r * math.sin(a), [(0, top + 0.008), (0.012, top + 0.014), (0.006, top + 0.034), (0, top + 0.044)], GAS_BLUE, bind={"slot": "fire", "kind": "glow", "flicker": True})
    p = top + 0.044
    for a in (30, 150, 270):  # pan rests
        c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
        it.box(0.23 * c, 0.23 * s, 0.05, 0.012, top - 0.005, 0.052, IRON, rot=a)
    it.rev(0, 0, [(0, p), (0.27, p), (0.32, p + 0.055), (0.312, p + 0.055), (0.268, p + 0.012), (0, p + 0.012)], "#6d7277")
    it.rev(0, 0, [(0, p + 0.01), (0.264, p + 0.01), (0.28, p + 0.031), (0, p + 0.032)], "#e8b23c")
    for sx in (-1, 1):
        it.poly("y", arc(sx * 0.302, 0, 0.06, 0.044, -90 if sx > 0 else 90, 90 if sx > 0 else 270, 8), p + 0.04, 0.012, RED)
    y = p + 0.031
    for i in range(6):
        a = 60 * i + 10
        c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
        it.poly("y", arc(0.17 * c, 0.17 * s, 0.038, 0.018, a, a + 230, 6), y, 0.016, "#e2703f")
    for i in range(5):
        a = math.radians(72 * i + 40)
        it.sphere(0.235 * math.cos(a), 0.235 * math.sin(a), 0.05, 0.03, y - 0.004, 0.022, "#2b2a33")
    for i in range(3):
        a = 120 * i + 90
        it.poly("y", [(0.07 * math.cos(math.radians(a + d)) * k, 0.07 * math.sin(math.radians(a + d)) * k) for d, k in ((-24, 1.2), (24, 1.2), (0, 0.35))], y, 0.022, "#f4dc52")
    # the gas bottle and its hose
    bx, bz = 0.52, -0.12
    it.rev(bx, bz, [(0, 0), (0.12, 0), (0.15, 0.03), (0.15, 0.36), (0.11, 0.44), (0.03, 0.46), (0, 0.46)], "#d9702c")
    it.post(bx, bz, 0.05, 0.455, 0.05, BRASS)
    it.ring(bx, bz, 0.09, 0.076, 0.5, 0.02, "#d9702c")
    for a in (0, 180):
        it.box(bx + 0.083 * math.cos(math.radians(a)), bz, 0.014, 0.03, 0.42, 0.09, "#d9702c")
    mid = (0.36, 0.4, -0.06)
    it.beam((bx, 0.49, bz), mid, 0.014, "#e0572c")
    it.beam(mid, (0.2, top - 0.005, 0.0), 0.014, "#e0572c")
    it.plan = [("circle", 0, 0, 0.32), ("circle", 0, 0, 0.27), ("circle", bx, bz, 0.15)]
    return it.fin(["spanish", "outdoor cooking", "gas ring", "party"], {"accent": {"#d9702c"}, "dark": {IRON}}, {"accent": "second", "dark": "frame"}, ["garden", "terrace", "kitchen"], slots=[FIRE])


def ham_stand() -> E:
    it = E("ham_stand", "Ham stand", "kitchen")
    skin, fat, meat = "#a5673a", "#efd9b4", "#a8392f"
    it.rbox(0, 0, 0.19, 0.46, 0.012, 0.028, OAK_DARK, 0.25)
    for sx in (-1, 1):
        for sz in (-1, 1):
            it.post(sx * 0.07, sz * 0.19, 0.024, 0, 0.014, RUBBER)
    # the front spike rest and the tall arm that holds the hoof
    it.post(0, 0.12, 0.014, 0.04, 0.05, METAL)
    it.box(0, 0.12, 0.1, 0.012, 0.085, 0.01, METAL)
    it.poly("x", [(-0.2, 0.038), (-0.176, 0.038), (-0.176, 0.24), (-0.2, 0.3), (-0.23, 0.33), (-0.246, 0.314), (-0.216, 0.286), (-0.2, 0.24)], 0, 0.022, METAL)
    it.poly("x", arc(-0.255, 0.355, 0.045, 0.032, 0, 180, 8), 0, 0.02, METAL)
    it.poly("x", arc(-0.255, 0.355, 0.045, 0.032, 180, 360, 8), 0, 0.02, METAL)
    it.cylx(0.026, -0.21, 0.05, 0.012, 0.36, OAK_DARK)
    # the leg: a thick ham that thins to the shank and the black hoof
    it.p("shell", 0, -0.025, 0.17, 0.51, 0.09, 0.3, skin, round=0.5, side=[[0, 0.8, 1], [0.14, 0.7, 0.92], [0.34, 0.42, 0.8], [0.55, 0.16, 0.66], [0.78, 0.0, 0.52], [0.93, 0.03, 0.4], [1, 0.1, 0.28]], plan=[[0, 0.32], [0.2, 0.36], [0.4, 0.62], [0.62, 0.96], [0.8, 1], [0.94, 0.72], [1, 0.35]])
    it.p("shell", 0, -0.335, 0.06, 0.13, 0.32, 0.1, "#231f1f", round=0.4, side=[[0, 0.45, 0.95], [0.4, 0.2, 1], [1, 0.05, 0.55]], plan=[[0, 0.7], [0.4, 1], [1, 0.8]])
    # the carved face: a rim of fat round the red meat
    it.poly("x", [(-0.03, 0.31), (0.05, 0.283), (0.13, 0.25), (0.2, 0.205), (0.2, 0.19), (0.12, 0.2), (0.04, 0.23), (-0.03, 0.27)], 0, 0.112, fat)
    it.poly("x", [(-0.012, 0.309), (0.05, 0.288), (0.128, 0.2555), (0.186, 0.219), (0.186, 0.2), (0.12, 0.21), (0.04, 0.24), (-0.012, 0.28)], 0, 0.084, meat)
    it.poly("x", [(0.03, 0.3), (0.1, 0.273), (0.1, 0.26), (0.03, 0.28)], 0.014, 0.008, fat)
    # the long knife on the board
    it.poly("y", [(0.074, 0.2), (0.086, 0.2), (0.086, -0.04), (0.08, -0.06), (0.074, -0.04)], 0.041, 0.003, STEEL)
    it.box(0.08, 0.2, 0.018, 0.1, 0.04, 0.014, RUBBER)
    it.plan = [("rect", 0, 0, 0.19, 0.46, False), ("circle", 0, 0.1, 0.08), ("line", 0, 0.05, 0, -0.38)]
    return it.fin(["jamonero", "cured ham", "spanish", "tapas"], {"wood": {OAK_DARK}}, None, KITCHEN, mount="surface")


def pasta_machine() -> E:
    it = E("pasta_machine", "Pasta machine", "kitchen")
    dough = "#edcf86"
    for sx in (-1, 1):
        it.poly("x", [(-0.08, 0.004), (0.08, 0.004), (0.08, 0.02), (0.05, 0.035), (0.05, 0.12), (0.025, 0.15), (-0.035, 0.15), (-0.055, 0.12), (-0.055, 0.035), (-0.08, 0.02)], sx * 0.1, 0.014, METAL)
    it.box(0, 0, 0.19, 0.15, 0, 0.012, METAL)
    it.box(0, -0.03, 0.188, 0.036, 0.05, 0.085, METAL)
    it.poly("x", [(-0.05, 0.13), (-0.02, 0.148), (0.016, 0.148), (0.02, 0.14), (0.02, 0.12), (-0.05, 0.12)], 0, 0.188, METAL)
    for z, y in ((0.0, 0.1), (0.036, 0.1)):
        it.cylx(0, z, 0.188, 0.03, y, STEEL)
    it.cylx(0, 0.03, 0.188, 0.03, 0.056, STEEL_DARK)
    # the crank on the right and the setting knob on the left
    it.cylx(0.125, 0.018, 0.05, 0.014, 0.1, STEEL)
    it.beam((0.146, 0.1, 0.018), (0.146, 0.05, 0.1), 0.01, METAL)
    it.cylx(0.178, 0.1, 0.062, 0.024, 0.05, OAK_DARK)
    it.cylx(-0.12, 0.018, 0.03, 0.036, 0.1, RUBBER)
    # a sheet of dough goes in at the back, tagliatelle come out in front
    it.poly("x", [(-0.17, 0.004), (-0.16, 0.0), (-0.12, 0.08), (-0.06, 0.15), (-0.01, 0.157), (0.012, 0.13), (0.016, 0.115), (0.02, 0.13), (0.0, 0.163), (-0.065, 0.158), (-0.126, 0.086)], 0, 0.15, dough)
    for i in range(12):
        x = -0.077 + 0.014 * i
        r = 0.004 * (i % 3)
        it.poly("x", [(0.04, 0.066), (0.046, 0.06), (0.078, 0.052), (0.098 + r, 0.026), (0.12 + r, 0.004), (0.16 + r, 0.004), (0.16 + r, 0.0), (0.116 + r, 0.0), (0.092 + r, 0.024), (0.074, 0.046), (0.04, 0.054)], x, 0.008, dough)
    # the clamp
    it.box(-0.05, 0.088, 0.024, 0.02, 0, 0.018, STEEL_DARK)
    it.plan = [("rect", 0, 0, 0.21, 0.16, False), ("line", 0.146, 0.018, 0.146, 0.1), ("line", -0.09, 0.018, 0.09, 0.018)]
    return it.fin(["tagliatelle", "dough roller", "crank", "italian"], {"wood": {OAK_DARK}}, {"metal": "main", "wood": "handles"}, KITCHEN, mount="surface")


def polenta_pot() -> E:
    it = E("polenta_pot_copper", "Polenta pot", "kitchen")
    for a in (90, 210, 330):
        c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
        it.loft(0.13 * c, 0.13 * s, 0.014, 0.014, 0, 0.06, IRON, tx=0.1 * c, tz=0.1 * s)
    it.ring(0, 0, 0.115, 0.066, 0.055, 0.01, IRON)
    it.rev(0, 0, [(0, 0.055), (0.06, 0.055), (0.1, 0.075), (0.125, 0.12), (0.142, 0.24), (0.15, 0.246), (0.15, 0.252), (0.136, 0.252), (0.118, 0.19), (0, 0.19)], COPPER)
    it.post(0, 0, 0.25, 0.19, 0.022, "#f0bd3a")
    it.sphere(0.03, 0.03, 0.1, 0.08, 0.2, 0.025, "#f5c94e")
    for sx in (-1, 1):
        it.box(sx * 0.146, 0, 0.014, 0.04, 0.2, 0.075, IRON)
    it.poly("z", arc(0, 0.262, 0.15, 0.139, 0, 180, 11), 0, 0.012, IRON)
    it.beam((-0.03, 0.18, 0.02), (0.13, 0.5, 0.09), 0.024, BEECH)
    # the turned-out polenta on its board, cut with a string
    bx, bz = 0.31, 0.03
    it.post(bx, bz, 0.26, 0, 0.016, BEECH)
    it.rev(bx, bz, [(0, 0.016), (0.1, 0.016), (0.1, 0.035), (0.082, 0.056), (0, 0.062)], "#f0bd3a")
    it.box(bx, bz, 0.005, 0.202, 0.018, 0.046, "#c58f22")
    it.box(bx, bz, 0.202, 0.005, 0.018, 0.0455, "#c58f22")
    it.plan = [("circle", 0, 0, 0.15), ("circle", bx, bz, 0.13), ("circle", bx, bz, 0.1)]
    return it.fin(["paiolo", "copper cauldron", "italian", "maize"], {"body": {COPPER}, "wood": {BEECH}}, {"body": "main"}, KITCHEN, mount="surface")


def tagine() -> E:
    it = E("tagine_pot", "Tagine", "kitchen")
    y = 0.016
    it.post(0, 0, 0.27, 0, y, OAK_DARK)
    it.rev(0, 0, [(0, y), (0.09, y), (0.13, y + 0.035), (0.145, y + 0.055), (0.145, y + 0.062), (0, y + 0.062)], TERRACOTTA)
    prof = [(0.128, 0.076), (0.126, 0.09), (0.09, 0.125), (0.06, 0.17), (0.038, 0.22), (0.026, 0.255)]
    it.rev(0, 0, [*prof, (0, 0.255)], TERRACOTTA)
    it.rev(0, 0, [(0, 0.25), (0.024, 0.25), (0.036, 0.272), (0.032, 0.288), (0.018, 0.282), (0, 0.276)], TILE_BLUE)
    for r0, r1, y0, y1, c in ((0.1287, 0.1275, 0.082, 0.091, TILE_BLUE), (0.0765, 0.067, 0.148, 0.163, TILE_BLUE)):
        it.rev(0, 0, [(0, y0), (r0, y0), (r1, y1), (0, y1)], c)
    for i in range(12):  # painted lozenges round the lid
        a = 30 * i + 15
        c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
        it.loft(0.107 * c, 0.107 * s, 0.014, 0.014, 0.106, 0.022, CREAM, tx=0.086 * c, tz=0.086 * s, tw=0.003, td=0.003)
    it.plan = [("circle", 0, 0, 0.145), ("circle", 0, 0, 0.036), ("circle", 0, 0, 0.09)]
    return it.fin(["moroccan", "clay pot", "stew", "conical lid"], {"body": {TERRACOTTA}, "accent": {TILE_BLUE}, "wood": {OAK_DARK}}, {"body": "main", "accent": "second"}, KITCHEN, mount="surface")


def crepe_maker() -> E:
    it = E("crepe_maker", "Crêpe maker", "appliance")
    it.rev(0, 0, [(0, 0.012), (0.17, 0.012), (0.185, 0.03), (0.18, 0.06), (0, 0.06)], STEEL)
    for a in (45, 135, 225, 315):
        it.post(0.14 * math.cos(math.radians(a)), 0.14 * math.sin(math.radians(a)), 0.03, 0, 0.014, RUBBER)
    it.post(0, 0, 0.4, 0.062, 0.016, SOOT)
    it.post(0, 0, 0.35, 0.058, 0.006, SOOT)
    it.post(0, 0, 0.35, 0.077, 0.004, "#e8bd72")
    for x, z, r in ((0.05, 0.06, 0.03), (-0.07, 0.03, 0.024), (0.02, -0.08, 0.034), (0.1, -0.03, 0.02), (-0.05, -0.05, 0.018), (-0.03, 0.11, 0.022)):
        it.post(x, z, 2 * r, 0.08, 0.0025, "#c98d44")
    # the wooden spreader lies on the plate, the spatula beside it
    it.cylx(0.05, 0.02, 0.16, 0.016, 0.09, BEECH)
    it.beam((0.05, 0.092, 0.02), (0.05, 0.12, 0.23), 0.014, BEECH)
    it.poly("y", [(-0.225, 0.14), (-0.25, 0.14), (-0.256, -0.12), (-0.24, -0.15), (-0.225, -0.12)], 0.0, 0.004, STEEL)
    it.box(-0.238, 0.17, 0.024, 0.09, 0, 0.014, BEECH)
    it.box(0, 0.178, 0.12, 0.024, 0.02, 0.034, IRON)
    it.cylz(0.02, 0.196, 0.016, 0.026, 0.037, STEEL)
    it.lamp(-0.03, 0.191, 0.037, 0.01)
    it.plan = [("circle", 0, 0, 0.2), ("circle", 0, 0, 0.175), ("line", -0.03, 0.02, 0.13, 0.02), ("line", 0.05, 0.02, 0.05, 0.2)]
    return it.fin(["pancake", "galette", "hot plate", "breton"], {"body": {STEEL}, "wood": {BEECH}}, {"body": "case"}, KITCHEN, mount="surface", electric=True, slots=[ON])


def heart_waffle() -> E:
    it = E("waffle_iron_heart", "Waffle iron, heart shape", "appliance")
    gold, gold2 = "#e2a748", "#b97a2c"
    it.rev(0, 0, [(0, 0.01), (0.115, 0.01), (0.125, 0.03), (0.122, 0.05), (0, 0.05)], METAL)
    for a in (45, 135, 225, 315):
        it.post(0.09 * math.cos(math.radians(a)), 0.09 * math.sin(math.radians(a)), 0.022, 0, 0.012, RUBBER)
    it.post(0, 0, 0.225, 0.049, 0.006, SOOT)

    def heart(a: float, k: float, turn: bool, off: float, thick: float, color: str) -> None:
        """One of the five hearts, its tip at the middle; `turn` puts it on the upright lid."""
        shape = [(0, 0.012), (0.034, 0.05), (0.04, 0.072), (0.032, 0.092), (0.016, 0.096), (0, 0.084), (-0.016, 0.096), (-0.032, 0.092), (-0.04, 0.072), (-0.034, 0.05)]
        r = math.radians(a)
        pts = []
        for u, v in shape:
            u, v = u * k, 0.055 + (v - 0.055) * k
            pts.append((v * math.cos(r) - u * math.sin(r), v * math.sin(r) + u * math.cos(r)))
        if turn:
            it.poly("z", [(p, 0.185 + q) for p, q in pts], off, thick, color)
        else:
            it.poly("y", pts, off, thick, color)

    for i in range(5):
        a = 90 + 72 * i
        heart(a, 1, False, 0.054, 0.012, gold2)
        heart(a, 0.78, False, 0.065, 0.004, gold)
        heart(a, 0.95, True, -0.117, 0.006, STEEL_DARK)
        c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
        it.box(0.062 * c, 0.062 * s, 0.055, 0.004, 0.066, 0.006, gold2, rot=a)
        it.box(0.066 * c, 0.066 * s, 0.004, 0.05, 0.066, 0.0055, gold2, rot=a)
    # the lid stands open at the back
    it.cylz(0, -0.137, 0.034, 0.245, 0.185, METAL)
    it.cylz(0, -0.122, 0.008, 0.225, 0.185, SOOT)
    it.box(0, -0.135, 0.07, 0.03, 0.03, 0.06, RUBBER)
    it.box(0, -0.137, 0.05, 0.022, 0.3, 0.06, RUBBER)
    it.box(0, 0.15, 0.05, 0.07, 0.022, 0.02, RUBBER)
    it.box(0.045, 0.108, 0.022, 0.02, 0.022, 0.016, RUBBER)
    it.lamp(0.045, 0.119, 0.03, 0.01)
    it.plan = [("circle", 0, 0, 0.125), ("rect", 0, 0.15, 0.05, 0.07, True)] + [("line", 0, 0, 0.11 * math.cos(math.radians(54 + 72 * i)), 0.11 * math.sin(math.radians(54 + 72 * i))) for i in range(5)]
    return it.fin(["scandinavian", "norwegian", "breakfast", "batter"], {"dark": {RUBBER}}, {"metal": "case", "dark": "handles"}, KITCHEN, mount="surface", electric=True, slots=[ON])


def bread_slicer() -> E:
    it = E("bread_slicer_electric", "Bread slicer", "appliance")
    it.rbox(0, 0, 0.36, 0.24, 0.008, 0.026, WHITE, 0.3)
    for sx in (-1, 1):
        for sz in (-1, 1):
            it.post(sx * 0.15, sz * 0.095, 0.024, 0, 0.01, RUBBER)
    it.rbox(-0.09, -0.07, 0.15, 0.085, 0.03, 0.2, WHITE, 0.2)  # motor housing behind the blade
    it.cylz(-0.03, -0.018, 0.004, 0.18, 0.13, STEEL)
    it.cylz(-0.03, -0.014, 0.006, 0.12, 0.13, STEEL_DARK)
    it.cylz(-0.03, -0.01, 0.01, 0.03, 0.13, RUBBER)
    it.cylz(-0.03, -0.025, 0.012, 0.1, 0.13, IRON)
    it.box(0.095, -0.04, 0.16, 0.014, 0.032, 0.17, METAL)  # the thickness fence
    it.box(0.0, 0.05, 0.3, 0.12, 0.033, 0.01, METAL)  # the sliding table
    it.box(0.142, 0.05, 0.012, 0.12, 0.043, 0.12, GLASS)
    it.box(0.156, 0.05, 0.02, 0.06, 0.1, 0.03, RUBBER)
    # a loaf against the fence and two slices
    loaf = [(0.012, 0.044), (0.108, 0.044), (0.108, 0.1), (0.118, 0.108), (0.116, 0.126), (0.098, 0.14), (0.06, 0.146), (0.022, 0.14), (0.004, 0.126), (0.002, 0.108), (0.012, 0.1)]
    it.poly("z", loaf, 0.05, 0.12, "#a9683a")
    it.poly("z", [(0.06 + (x - 0.06) * 0.86, 0.093 + (y - 0.093) * 0.86) for x, y in loaf], 0.05, 0.126, "#ecd2a0")
    it.cylz(-0.12, -0.024, 0.014, 0.04, 0.2, RUBBER)
    it.box(-0.12, -0.014, 0.008, 0.01, 0.19, 0.022, WHITE)
    for i in range(2):
        it.poly("y", [(-0.06 + 0.03 * i, 0.09), (-0.15 + 0.03 * i, 0.09), (-0.156 + 0.03 * i, 0.02), (-0.13 + 0.03 * i, 0.004), (-0.08 + 0.03 * i, 0.004), (-0.054 + 0.03 * i, 0.02)], 0.0425 + 0.011 * i, 0.011, "#a9683a", top="#ecd2a0")
    it.lamp(-0.145, -0.026, 0.155, 0.01)
    it.plan = [("rect", 0, 0, 0.36, 0.24, False), ("line", -0.12, -0.018, 0.06, -0.018), ("rect", 0, 0.05, 0.3, 0.12, False)]
    return it.fin(["all-purpose slicer", "ham slicer", "loaf", "german"], {"body": {WHITE}}, {"body": "main"}, KITCHEN, mount="surface", electric=True, slots=[ON])


def egg_boiler() -> E:
    it = E("egg_boiler", "Egg boiler", "appliance")
    it.rev(0, 0, [(0, 0.006), (0.085, 0.006), (0.098, 0.02), (0.098, 0.05), (0.09, 0.058), (0, 0.058)], WHITE)
    it.post(0, 0, 0.15, 0, 0.008, RUBBER)
    it.post(0, 0, 0.168, 0.058, 0.004, STEEL)
    it.post(0, 0, 0.155, 0.071, 0.004, IRON)
    it.post(0, 0, 0.03, 0.06, 0.013, IRON)
    egg = [(0, 0), (0.012, 0.004), (0.0205, 0.02), (0.0195, 0.034), (0.011, 0.05), (0, 0.055)]
    for i in range(7):
        a = math.radians(60 * i)
        r = 0.05 if i < 6 else 0
        it.rev(r * math.cos(a), r * math.sin(a), [(u, v + 0.071) for u, v in egg], "#d9a06f" if i % 2 else "#f0e2cd")
    it.rev(0, 0, [(0.088, 0.058), (0.088, 0.1), (0.074, 0.135), (0.04, 0.156), (0, 0.16)], GLASS)
    it.rev(0, 0, [(0, 0.156), (0.012, 0.158), (0.02, 0.172), (0.012, 0.18), (0, 0.181)], RUBBER)
    for sx in (-1, 1):
        it.box(sx * 0.103, 0, 0.022, 0.05, 0.036, 0.013, RUBBER)
    it.box(0, 0.095, 0.032, 0.014, 0.024, 0.02, RUBBER)
    it.box(0.03, 0.09, 0.02, 0.014, 0.026, 0.016, WHITE)
    it.lamp(0.03, 0.098, 0.034, 0.01)
    it.plan = [("circle", 0, 0, 0.098), ("circle", 0, 0, 0.02)] + [("circle", 0.05 * math.cos(math.radians(60 * i)), 0.05 * math.sin(math.radians(60 * i)), 0.02) for i in range(6)]
    return it.fin(["egg cooker", "breakfast", "steamer", "german"], {"body": {WHITE}, "dark": {RUBBER}}, {"body": "main", "dark": "handles"}, KITCHEN, mount="surface", electric=True, slots=[ON])


def soda_maker() -> E:
    it = E("soda_maker", "Soda maker", "kitchen")
    body = "#2f5f6e"
    it.rbox(0, 0, 0.13, 0.2, 0, 0.024, body, 0.3)
    it.rbox(0, -0.055, 0.125, 0.085, 0.02, 0.38, body, 0.35)
    it.rbox(0, 0.005, 0.127, 0.2, 0.32, 0.095, body, 0.35)
    it.box(0, 0.05, 0.1, 0.09, 0.024, 0.004, STEEL)
    it.rbox(0, 0.06, 0.06, 0.09, 0.414, 0.018, METAL, 0.4)
    it.post(0, 0.05, 0.036, 0.29, 0.035, RUBBER)
    x, z, y = 0, 0.05, 0.028
    it.rev(x, z, [(0, y), (0.038, y), (0.041, y + 0.012), (0.041, y + 0.17), (0.03, y + 0.215), (0.015, y + 0.24), (0.015, y + 0.264), (0, y + 0.264)], GLASS)
    it.post(x, z, 0.076, y + 0.004, 0.15, WATER)
    it.post(x, z, 0.084, y, 0.012, METAL)
    # a second bottle and a glass
    it.rev(0.13, 0.02, [(0, 0), (0.038, 0), (0.041, 0.012), (0.041, 0.17), (0.03, 0.215), (0.016, 0.24), (0, 0.24)], GLASS)
    it.post(0.13, 0.02, 0.076, 0.004, 0.16, WATER)
    it.post(0.13, 0.02, 0.036, 0.238, 0.026, body)
    it.plan = [("rect", 0, 0, 0.13, 0.2, False), ("circle", 0, 0.05, 0.041), ("circle", 0.13, 0.02, 0.041)]
    return it.fin(["sparkling water", "carbonator", "fizzy", "bottle"], {"body": {body}}, {"body": "main"}, KITCHEN, mount="surface")


def yoghurt_maker() -> E:
    it = E("yoghurt_maker", "Yoghurt maker", "appliance")
    it.rev(0, 0, [(0, 0.006), (0.115, 0.006), (0.125, 0.02), (0.125, 0.06), (0.118, 0.06), (0.112, 0.045), (0, 0.045)], WHITE)
    it.post(0, 0, 0.2, 0, 0.008, RUBBER)
    hues = ("#d9576a", "#6d5aa8", "#e6a93a", "#d9576a", "#6d5aa8", "#e6a93a", "#4f8f6a")
    for i in range(7):
        a = math.radians(60 * i)
        r = 0.073 if i < 6 else 0
        x, z = r * math.cos(a), r * math.sin(a)
        it.post(x, z, 0.06, 0.044, 0.062, "#f7f4ea")
        it.post(x, z, 0.0605, 0.05, 0.016, hues[i])
        it.post(x, z, 0.064, 0.104, 0.014, hues[i])
    # the clear lid stands beside it
    it.rev(0.25, 0.01, [(0.118, 0), (0.116, 0.057), (0.098, 0.084), (0, 0.092)], GLASS)
    it.rev(0.25, 0.01, [(0, 0.09), (0.018, 0.09), (0.022, 0.102), (0.014, 0.112), (0, 0.113)], WHITE)
    it.box(0, 0.12, 0.09, 0.016, 0.016, 0.034, "#dfe3e4")
    it.box(-0.012, 0.127, 0.036, 0.006, 0.024, 0.018, LCD)
    it.lamp(0.026, 0.128, 0.033, 0.01)
    it.plan = [("circle", 0, 0, 0.125)] + [("circle", 0.073 * math.cos(math.radians(60 * i)), 0.073 * math.sin(math.radians(60 * i)), 0.032) for i in range(6)] + [("circle", 0, 0, 0.032)]
    return it.fin(["yogurt", "jars", "fermenting", "breakfast"], {"body": {WHITE}}, {"body": "main"}, KITCHEN, mount="surface", electric=True, slots=[ON])


def dish_cupboard() -> E:
    it = E("dish_draining_cupboard", "Dish draining cupboard above the sink", "kitchen")
    w, h, d = 0.8, 0.72, 0.33
    t = 0.018
    it.box(0, -d / 2 + 0.004, w - 2 * t, 0.008, 0, h - t, "#dfe2e0")
    for sx in (-1, 1):
        it.box(sx * (w / 2 - t / 2), 0, t, d, 0, h, "white")
    it.box(0, 0, w - 2 * t, d - 0.002, h - t, t, "white")
    for y in (0.05, 0.4):  # two wire racks; the cupboard has no bottom, so it drips into the sink
        for z in (-0.12, 0.0, 0.12):
            it.cylx(0, z, w - 2 * t, 0.008, y, METAL)
        it.cylx(0, 0.135, w - 2 * t, 0.008, y + 0.05, METAL)
    for i in range(8):
        it.cylz(-0.34 + 0.043 * i, 0, 0.012, 0.23, 0.17, WHITE)
        it.cylz(-0.34 + 0.043 * i, 0.007, 0.004, 0.15, 0.17, "#d8dfe6")
    for i in range(3):
        for z in (-0.088, 0.088):
            it.rev(-0.31 + 0.095 * i, z, [(0, 0.404), (0.036, 0.404), (0.03, 0.51), (0, 0.51)], GLASS)
    for i in range(2):
        it.rev(0.1 + 0.16 * i, 0, [(0.07, 0.054), (0.07, 0.066), (0.045, 0.11), (0.024, 0.118), (0, 0.118)], TILE_BLUE)
        it.rev(0.1 + 0.16 * i, 0, [(0.07, 0.404), (0.07, 0.416), (0.045, 0.46), (0.024, 0.468), (0, 0.468)], CREAM)
    # one sliding door on the right half; the left half shows the plates
    b = {"slot": "door", "kind": "slide", "to": "left", "amount": 0.48}
    it.box(0.2, d / 2 + 0.008, 0.39, 0.016, 0.004, h - 0.008, "front", bind=b)
    it.box(0.2, d / 2 + 0.018, 0.29, 0.006, 0.06, h - 0.12, "#dfe2e0", bind=b)
    it.box(0.03, d / 2 + 0.024, 0.012, 0.02, 0.06, 0.12, IRON, bind=b)
    for y in (0.0, h - 0.012):
        it.box(0, d / 2 + 0.004, w, 0.01, y, 0.006, STEEL_DARK)
    it.plan = [("rect", 0, 0, w, d, False), ("line", -0.4, -0.165, 0.4, 0.165)]
    return it.fin(["scolapiatti", "plate rack", "finnish", "wall unit"], {"dark": {IRON}}, {"dark": "handles", "front": "fronts", "white": "carcass"}, ["kitchen", "pantry"], mount="wall", wall_y=1.45, slots=[{"id": "door", "kind": "contact"}])


def downdraft_hob() -> E:
    it = E("induction_hob_downdraft_800", "Induction hob with a downdraft", "appliance")
    w, d = 0.8, 0.52
    it.rbox(0, 0, w, d, 0, 0.008, SOOT, 0.3)
    it.box(0, 0, w + 0.004, d + 0.004, 0, 0.004, STEEL_DARK)
    for i, sx in enumerate((-1, 1)):
        for j, sz in enumerate((-1, 1)):
            x, z = sx * 0.245, sz * 0.112 - 0.02
            it.ring(x, z, 0.098, 0.095, 0.008, 0.0015, "#c9ced3")
            for a in (0, 90):
                it.box(x, z, 0.03, 0.003, 0.008, 0.0015, "#c9ced3", rot=a)
            it.box(x, z + 0.075, 0.05, 0.005, 0.008, 0.002, EMBER, bind={"slot": f"zone_{1 + i * 2 + j}", "kind": "glow"})
    # the intake in the middle: a grille over a dark well
    it.rbox(0, -0.02, 0.16, 0.36, 0.0075, 0.004, IRON, 0.4)
    it.box(0, -0.02, 0.12, 0.32, 0.011, 0.0012, "#050506")
    for i in range(11):
        it.box(0, -0.165 + 0.029 * i, 0.12, 0.01, 0.0115, 0.0035, IRON_LIGHT)
    it.box(0, -0.02, 0.008, 0.32, 0.0115, 0.0045, IRON_LIGHT)
    # touch controls along the front edge
    for i in range(9):
        it.box(-0.16 + 0.04 * i, 0.215, 0.022 if i % 2 else 0.01, 0.004 if i % 2 else 0.01, 0.008, 0.0015, "#c9ced3")
    it.plan = [("rect", 0, 0, w, d, False), ("rect", 0, -0.02, 0.16, 0.36, True)] + [("circle", sx * 0.245, sz * 0.112 - 0.02, 0.098) for sx in (-1, 1) for sz in (-1, 1)]
    names = ("Back left zone", "Front left zone", "Back right zone", "Front right zone")
    return it.fin(["cooktop", "extractor hob", "venting", "flush"], {"dark": {IRON, IRON_LIGHT}}, {"dark": "grille"}, ["kitchen"], mount="surface", electric=True, slots=[{"id": f"zone_{k + 1}", "kind": "glow", "name": {"en": n}} for k, n in enumerate(names)])


def microwave_shelf() -> E:
    it = E("microwave_wall_shelf", "Microwave shelf", "kitchen")
    w, d = 0.6, 0.4
    it.rbox(0, 0, w, d, 0.24, 0.026, OAK, 0.2)
    for sx in (-1, 1):
        it.box(sx * 0.22, -d / 2 + 0.006, 0.03, 0.012, 0.0, 0.239, IRON)
        it.box(sx * 0.22, 0, 0.03, d - 0.06, 0.23, 0.0108, IRON)
        it.beam((sx * 0.22, 0.04, -d / 2 + 0.008), (sx * 0.22, 0.234, 0.12), 0.012, IRON, 0.026)
    # the rail under it with two mugs and a cloth
    y = 0.05
    it.cylx(0, -d / 2 + 0.05, 0.56, 0.012, y + 0.02, IRON)
    for sx in (-1, 1):
        it.box(sx * 0.22, -d / 2 + 0.03, 0.014, 0.05, y + 0.014, 0.012, IRON)
    it.box(0.05, -d / 2 + 0.05, 0.13, 0.02, -0.16, 0.24, "#d8c7a6")
    it.box(0.05, -d / 2 + 0.05, 0.132, 0.022, -0.12, 0.02, RED)
    for x in (-0.12, -0.03):
        it.rev(x, -d / 2 + 0.086, [(0, -0.075), (0.036, -0.075), (0.04, -0.065), (0.04, 0.015), (0.035, 0.015), (0.033, -0.06), (0, -0.06)], TILE_BLUE if x < -0.1 else CREAM)
        it.poly("x", arc(-d / 2 + 0.055, 0.04, 0.026, 0.018, -100, 190, 9), x, 0.006, IRON)
    # the microwave
    m = 0.268
    it.rbox(0, 0.0, 0.48, 0.34, m + 0.008, 0.27, "#d9dcde", 0.08)
    for sx in (-1, 1):
        it.box(sx * 0.2, 0, 0.03, 0.28, m - 0.004, 0.014, RUBBER)
    it.box(-0.065, 0.166, 0.3, 0.01, m + 0.04, 0.206, SOOT)
    it.box(-0.065, 0.169, 0.26, 0.007, m + 0.06, 0.166, IRON_LIGHT)
    it.post(-0.065, 0.12, 0.112, m + 0.07, 0.006, "#cfe0e4")
    b = {"slot": "door", "kind": "open", "hinge": "left", "amount": 100}
    it.box(-0.065, 0.182, 0.34, 0.016, m + 0.016, 0.254, SOOT, bind=b)
    it.box(-0.075, 0.191, 0.25, 0.006, m + 0.05, 0.186, "#33383d", bind=b)
    it.box(0.088, 0.199, 0.014, 0.024, m + 0.05, 0.186, METAL, bind=b)
    it.box(0.172, 0.174, 0.118, 0.012, m + 0.016, 0.254, SOOT)
    it.box(0.172, 0.181, 0.08, 0.004, m + 0.215, 0.03, LCD)
    for y in (0.17, 0.1):
        it.cylz(0.172, 0.187, 0.018, 0.04, m + y, STEEL)
    it.lamp(0.172, 0.181, m + 0.045, 0.01)
    it.plan = [("rect", 0, 0, w, d, False), ("rect", 0, 0, 0.48, 0.34, True)]
    return it.fin(["wall bracket", "space saver", "worktop", "oven shelf"], {"wood": {OAK}, "dark": {IRON}}, {"dark": "frame"}, ["kitchen", "pantry", "utility"], mount="wall", wall_y=1.2, electric=True, slots=[{"id": "door", "kind": "contact"}, ON])


def crate(it: E, y: float, color: str, light: str, w: float = 0.4, d: float = 0.3, h: float = 0.24) -> None:
    """An open plastic bottle crate with grips and ribs (12 parts)."""
    it.box(0, 0, w - 0.02, d - 0.02, y + 0.002, 0.014, color)
    for sz in (-1, 1):
        it.box(0, sz * (d / 2 - 0.007), w - 0.028, 0.014, y, h * 0.62, color)
        it.box(0, sz * (d / 2 - 0.007), w - 0.028, 0.018, y + h * 0.78, h * 0.22, color)
        it.box(0, sz * (d / 2 + 0.001), w * 0.62, 0.004, y + h * 0.16, h * 0.34, light)
    for sx in (-1, 1):
        it.box(sx * (w / 2 - 0.007), 0, 0.018, d, y, h * 0.62, color)
        it.box(sx * (w / 2 - 0.007), 0, 0.022, d + 0.004, y + h * 0.8, h * 0.2, color)
        for sz in (-1, 1):
            it.box(sx * (w / 2 - 0.007), sz * (d / 2 - 0.03), 0.019, 0.059, y + h * 0.5, h * 0.4, color)


def bottle_crate() -> E:
    it = E("bottle_crate_20", "Crate of bottles", "kitchen")
    crate(it, 0, "#c93a2e", CREAM)
    glass = "#6b3d1c"
    for i in range(5):
        for j in range(4):
            x, z = -0.146 + 0.073 * i, -0.105 + 0.07 * j
            it.rev(x, z, [(0, 0.014), (0.03, 0.014), (0.031, 0.02), (0.031, 0.165), (0.024, 0.19), (0.013, 0.225), (0.012, 0.262), (0, 0.262)], glass)
            it.post(x, z, 0.03, 0.258, 0.008, "#d8b24a" if (i + j) % 7 else STEEL)
    it.plan = [("rect", 0, 0, 0.4, 0.3, False)] + [("circle", -0.146 + 0.073 * i, -0.105 + 0.07 * j, 0.03) for i in range(5) for j in range(4)]
    return it.fin(["beer crate", "mineral water", "drinks", "deposit"], {"body": {"#c93a2e"}, "accent": {glass}}, {"body": "main", "accent": "glass"}, ["pantry", "utility", "cellar", "garage"])


def crate_stack() -> E:
    it = E("bottle_crate_stack_returns", "Crate stack for bottle returns", "kitchen")
    y = 0.0
    for color in ("#2f6f4f", "#2f5f9e", "#d2a02c"):
        crate(it, y, color, CREAM)
        y += 0.243
    y -= 0.243
    for i, (x, z, h) in enumerate(((-0.13, -0.08, 0.3), (-0.05, -0.08, 0.25), (0.13, -0.08, 0.3), (-0.13, 0.0, 0.25), (0.04, -0.01, 0.3), (0.13, 0.07, 0.25), (-0.06, 0.07, 0.3))):
        r = 0.036 if h > 0.27 else 0.031
        c = ("#3e7a4a", "#6b3d1c", "#8fc0d2", "#3e7a4a")[i % 4]
        it.rev(x, z, [(0, y + 0.014), (r, y + 0.016), (r, y + h * 0.6), (0.022, y + h * 0.76), (0.013, y + h * 0.84), (0.013, y + h), (0, y + h)], c)
    # a bag of cans and bottles leans beside it
    bx = 0.36
    it.rev(bx, 0.02, [(0, 0), (0.12, 0), (0.15, 0.06), (0.15, 0.22), (0.13, 0.34), (0.122, 0.34), (0.12, 0.25), (0, 0.25)], "#cdbb97", 0.8)
    for sz in (-1, 1):
        it.poly("z", arc(bx, 0.33, 0.07, 0.058, 0, 180, 8), 0.02 + sz * 0.092, 0.006, OAK_DARK)
    for i, (dx, dz) in enumerate(((-0.06, 0.02), (0.05, 0.04), (0.0, -0.04), (0.07, -0.02))):
        if i % 2:
            it.rev(bx + dx, 0.02 + dz, [(0, 0.2), (0.031, 0.2), (0.031, 0.35), (0.013, 0.4), (0.013, 0.43), (0, 0.43)], "#3e7a4a" if i == 1 else "#8fc0d2")
        else:
            it.post(bx + dx, 0.02 + dz, 0.062, 0.22, 0.13, (RED, "#c9ced3", "#e2a63a")[i // 2], top=STEEL)
    it.plan = [("rect", 0, 0, 0.4, 0.3, False), ("circle", bx, 0.02, 0.12), ("line", -0.2, 0, 0.2, 0), ("line", 0, -0.15, 0, 0.15)]
    return it.fin(["pfand", "deposit bottles", "empties", "recycling"], {"body": {"#2f6f4f"}, "accent": {"#2f5f9e"}, "fabric": {"#cdbb97"}}, {"body": "main", "accent": "second"}, ["pantry", "utility", "cellar", "garage"])


def waste_sorter() -> E:
    it = E("waste_sorter_4_bins", "Four-bin waste sorter", "kitchen")
    hues = ("#3f7d4e", "#2f6aa8", "#e0b02e", "#6d6f73")
    w, d, h = 0.25, 0.36, 0.56
    it.box(0, -0.0, 4 * w + 0.05, d, 0.0, 0.03, IRON)
    for i, c in enumerate(hues):
        x = (i - 1.5) * w
        it.loft(x, -0.01, w - 0.045, d - 0.07, 0.03, h - 0.06, "#e8eae8", tw=w - 0.014, td=d - 0.02)
        it.rbox(x, -0.01, w - 0.008, d - 0.01, h - 0.032, 0.022, c, 0.4)
        it.loft(x, -0.01, w - 0.02, d - 0.024, h - 0.012, 0.035, c, tw=w - 0.09, td=d - 0.12)
        it.box(x, d / 2 - 0.008, 0.07, 0.02, h - 0.028, 0.012, IRON)
        it.box(x, d / 2 + 0.022, 0.09, 0.06, 0.012, 0.014, STEEL)
        z = d / 2 - 0.018
        if i == 0:  # food waste: a leaf
            it.poly("z", [(x, 0.24), (x + 0.036, 0.27), (x + 0.04, 0.31), (x, 0.36), (x - 0.04, 0.31), (x - 0.036, 0.27)], z, 0.016, c)
            it.box(x, z, 0.005, 0.02, 0.215, 0.11, "#e8eae8")
        elif i == 1:  # paper: a sheet with lines
            it.box(x, z, 0.075, 0.016, 0.24, 0.1, c)
            for k in range(3):
                it.box(x, z, 0.05, 0.02, 0.262 + 0.024 * k, 0.007, "#e8eae8")
        elif i == 2:  # packaging: a bottle
            it.poly("z", [(x - 0.026, 0.23), (x + 0.026, 0.23), (x + 0.026, 0.3), (x + 0.011, 0.33), (x + 0.011, 0.352), (x - 0.011, 0.352), (x - 0.011, 0.33), (x - 0.026, 0.3)], z, 0.016, c)
        else:  # the rest: a bin
            it.poly("z", [(x - 0.026, 0.235), (x + 0.026, 0.235), (x + 0.034, 0.315), (x - 0.034, 0.315)], z, 0.016, c)
            it.box(x, z, 0.082, 0.016, 0.322, 0.01, c)
    it.plan = [("rect", (i - 1.5) * w, 0, w - 0.01, d, i % 2 == 1) for i in range(4)]
    return it.fin(["recycling", "kitchen bin", "rubbish", "pedal"], {"dark": {IRON}, "body": {"#e8eae8"}}, {"dark": "base", "body": "main"}, ["kitchen", "utility", "pantry", "garage"])


def yellow_sack() -> E:
    it = E("recycling_sack_stand_yellow", "Yellow recycling sack on a stand", "kitchen")
    yellow, pale = "#f0c419", "#f7da58"
    it.poly("y", arc(0, 0, 0.215, 0.2, 0, 180, 11), 0.03, 0.016, IRON)
    it.poly("y", arc(0, 0, 0.215, 0.2, 180, 360, 11), 0.03, 0.016, IRON)
    for a in (45, 135):
        it.box(0, 0, 0.41, 0.014, 0.031, 0.014, IRON, rot=a)
    for sx in (-1, 1):
        it.post(sx * 0.2, -0.06, 0.018, 0.03, 0.86, IRON)
        it.cylx(sx * 0.2, -0.18, 0.024, 0.07, 0.035, RUBBER)
        it.box(sx * 0.2, -0.13, 0.016, 0.1, 0.031, 0.014, IRON)
        it.box(sx * 0.15, 0.14, 0.03, 0.03, 0, 0.032, RUBBER)
    # the sack: full and lumpy, folded over the ring
    it.rev(0.006, 0.008, [(0, 0.05), (0.13, 0.05), (0.175, 0.1), (0.188, 0.2), (0.178, 0.3), (0.166, 0.34), (0, 0.34)], yellow, 0.96)
    it.rev(-0.008, 0.0, [(0, 0.3), (0.165, 0.31), (0.186, 0.4), (0.182, 0.5), (0.164, 0.56), (0, 0.57)], yellow)
    it.rev(0.004, 0.004, [(0, 0.54), (0.162, 0.55), (0.178, 0.63), (0.174, 0.7), (0.188, 0.78), (0, 0.79)], yellow)
    for i in range(9):  # folds under the ring
        a = math.radians(-20 + 27 * i)
        it.loft(0.168 * math.cos(a), 0.168 * math.sin(a), 0.008, 0.008, 0.58 + 0.03 * (i % 3), 0.17 - 0.03 * (i % 3), pale, tx=0.186 * math.cos(a), tz=0.186 * math.sin(a), tw=0.03, td=0.02)
    it.rev(0, 0, [(0.196, 0.74), (0.2, 0.75), (0.2, 0.83), (0, 0.835)], pale)
    it.ring(0, 0, 0.21, 0.19, 0.815, 0.018, IRON)
    # the lid, hinged at the back, open
    it.poly("x", [(-0.2, 0.83), (-0.18, 0.83), (0.09, 1.1), (0.088, 1.122), (0.07, 1.125), (-0.2, 0.855)], 0, 0.38, IRON)
    it.box(0, -0.185, 0.18, 0.03, 0.82, 0.03, IRON_LIGHT)
    it.box(0, 0.095, 0.09, 0.03, 1.098, 0.014, IRON_LIGHT)
    it.plan = [("circle", 0, 0, 0.21), ("circle", 0, 0, 0.18)]
    return it.fin(["gelber sack", "packaging", "bin bag", "plastic waste"], {"body": {yellow, pale}, "dark": {IRON}}, {"body": "main", "dark": "frame"}, ["utility", "pantry", "garage", "cellar"])


def samovar() -> E:
    it = E("samovar", "Samovar", "appliance")
    it.box(0, 0, 0.2, 0.2, 0.018, 0.02, METAL)
    for sx in (-1, 1):
        for sz in (-1, 1):
            it.sphere(sx * 0.08, sz * 0.08, 0.03, 0.03, 0, 0.026, METAL)
    it.rev(0, 0, [(0, 0.037), (0.085, 0.037), (0.075, 0.055), (0.045, 0.075), (0.045, 0.09), (0.06, 0.1), (0, 0.1)], METAL)
    it.rev(0, 0, [(0, 0.098), (0.06, 0.098), (0.1, 0.14), (0.122, 0.21), (0.126, 0.28), (0.112, 0.33), (0.128, 0.338), (0.128, 0.348), (0, 0.352)], METAL)
    it.rev(0, 0, [(0, 0.348), (0.105, 0.348), (0.08, 0.375), (0.05, 0.385), (0.046, 0.42), (0.062, 0.43), (0.062, 0.438), (0, 0.438)], METAL)
    for sx in (-1, 1):
        it.poly("z", arc(sx * 0.125, 0.265, 0.05, 0.039, -90 if sx > 0 else 90, 90 if sx > 0 else 270, 9), 0, 0.014, METAL)
        it.cylz(sx * 0.169, 0, 0.06, 0.02, 0.265, OAK_DARK)
    # the tap
    it.cylz(0, 0.135, 0.07, 0.016, 0.15, METAL)
    it.post(0, 0.163, 0.02, 0.125, 0.045, METAL)
    it.post(0, 0.163, 0.01, 0.17, 0.02, METAL)
    it.box(0, 0.163, 0.052, 0.008, 0.19, 0.01, METAL)
    for sx in (-1, 1):
        it.sphere(sx * 0.026, 0.163, 0.018, 0.012, 0.186, 0.018, METAL)
    # the teapot keeps warm on top
    y = 0.438
    it.rev(0, 0, [(0, y), (0.036, y), (0.056, y + 0.03), (0.05, y + 0.06), (0.028, y + 0.075), (0, y + 0.08)], WHITE)
    it.sphere(0, 0, 0.018, 0.018, y + 0.076, 0.018, RED)
    it.beam((-0.045, y + 0.03, 0), (-0.088, y + 0.066, 0), 0.015, WHITE)
    it.poly("z", arc(0.052, y + 0.038, 0.03, 0.022, -90, 90, 7), 0, 0.009, WHITE)
    it.ring(0, 0, 0.0565, 0.045, y + 0.026, 0.009, RED)
    # a glass of tea in its holder
    x, z = 0.13, 0.14
    it.post(x, z, 0.0628, 0.006, 0.074, "#b5561e")
    it.post(x, z, 0.062, 0.004, 0.1, GLASS)
    it.rev(x, z, [(0, 0), (0.034, 0), (0.033, 0.045), (0, 0.045)], METAL)
    it.poly("z", arc(x + 0.034, 0.028, 0.022, 0.015, -90, 90, 7), z, 0.007, METAL)
    it.lamp(0.06, 0.102, 0.028, 0.01)
    it.plan = [("circle", 0, 0, 0.128), ("circle", 0, 0, 0.056), ("line", 0, 0.12, 0, 0.17), ("circle", x, z, 0.034)]
    return it.fin(["tea urn", "russian", "hot water", "brass"], {"wood": {OAK_DARK}, "accent": {RED}}, {"metal": "main", "wood": "handles", "accent": "second"}, KITCHEN, mount="surface", electric=True, slots=[ON], colors={"metal": "#c9a045"})


def enamel_kettle() -> E:
    it = E("kettle_enamel_stovetop", "Stovetop kettle, enamel", "kitchen")
    teal = "#2f7f86"
    it.rev(0, 0, [(0, 0), (0.095, 0), (0.108, 0.012), (0.105, 0.06), (0.085, 0.11), (0.05, 0.135), (0, 0.137)], teal)
    it.post(0, 0, 0.19, 0, 0.007, SOOT)
    it.rev(0, 0, [(0, 0.132), (0.052, 0.132), (0.052, 0.139), (0.036, 0.15), (0, 0.153)], teal)
    it.ring(0, 0, 0.055, 0.045, 0.131, 0.005, SOOT)
    it.sphere(0, 0, 0.026, 0.026, 0.15, 0.026, OAK_DARK)
    it.poly("z", [(-0.088, 0.03), (-0.092, 0.07), (-0.135, 0.128), (-0.16, 0.14), (-0.168, 0.128), (-0.145, 0.112), (-0.115, 0.05)], 0, 0.026, teal)
    it.box(-0.163, 0, 0.02, 0.03, 0.132, 0.008, SOOT)
    for sx in (-1, 1):
        it.beam((sx * 0.078, 0.112, 0), (sx * 0.06, 0.2, 0), 0.007, METAL, 0.012)
    it.poly("z", arc(0, 0.17, 0.08, 0.055, 22, 158, 9), 0, 0.022, OAK_DARK)
    # white daisies on the enamel
    for sx in (-1, 0, 1):
        x, z = sx * 0.056, math.sqrt(0.1035**2 - (sx * 0.056) ** 2) + 0.001
        pts = [(x + (0.018 if i % 2 else 0.007) * math.cos(math.pi * i / 6), 0.05 + (0.018 if i % 2 else 0.007) * math.sin(math.pi * i / 6)) for i in range(12)]
        it.poly("z", pts, z if sx == 0 else z - 0.002, 0.008 if sx == 0 else 0.018, WHITE)
        it.cylz(x, z, 0.014 if sx == 0 else 0.018, 0.01, 0.05, "#e8b32e")
    it.plan = [("circle", 0, 0, 0.108), ("circle", 0, 0, 0.05), ("line", -0.1, 0, -0.165, 0)]
    return it.fin(["tea kettle", "whistling", "farmhouse", "hob"], {"body": {teal}, "accent": {WHITE}, "wood": {OAK_DARK}}, {"body": "main", "accent": "second", "wood": "handles"}, KITCHEN, mount="surface")


def spice_mill_board() -> E:
    it = E("spice_mill_board", "Spice mill board", "kitchen")
    it.rbox(0, 0, 0.36, 0.2, 0, 0.018, OAK, 0.3)
    it.rbox(0.195, 0, 0.1, 0.05, 0.002, 0.0142, OAK, 0.3)
    it.post(0.213, 0, 0.018, 0.012, 0.0045, OAK_DARK)
    y = 0.018
    for x, c, k in ((-0.13, OAK_DARK, 1.0), (-0.065, BEECH, 0.86)):
        it.rev(x, -0.035, [(0, y), (0.027, y), (0.028, y + 0.012), (0.018, y + 0.045 * k), (0.017, y + 0.09 * k), (0.025, y + 0.125 * k), (0.022, y + 0.136 * k), (0, y + 0.136 * k)], c)
        it.rev(x, -0.035, [(0, y + 0.138 * k), (0.022, y + 0.138 * k), (0.026, y + 0.155 * k), (0.017, y + 0.185 * k), (0, y + 0.192 * k)], c)
        it.post(x, -0.035, 0.04, y + 0.135 * k, 0.006, STEEL)
        it.sphere(x, -0.035, 0.014, 0.014, y + 0.189 * k, 0.014, STEEL)
    # granite mortar with its pestle
    mx, mz = 0.065, -0.02
    it.rev(mx, mz, [(0, y), (0.036, y), (0.034, y + 0.012), (0.056, y + 0.05), (0.056, y + 0.075), (0.044, y + 0.075), (0.034, y + 0.035), (0, y + 0.03)], STONE)
    it.beam((mx - 0.01, y + 0.034, mz), (mx + 0.055, y + 0.12, mz), 0.022, STONE_DARK)
    # three pinch bowls
    for x, c in ((-0.125, "#b8432e"), (-0.06, "#e0a52c"), (0.005, "#3a3230")):
        it.rev(x, 0.055, [(0, y), (0.015, y), (0.028, y + 0.02), (0.025, y + 0.02), (0.02, y + 0.012), (0, y + 0.012)], WHITE)
        it.rev(x, 0.055, [(0.023, y + 0.011), (0.022, y + 0.016), (0, y + 0.025)], c)
    for i in range(3):  # cinnamon sticks
        it.cylx(0.105, 0.05 + 0.013 * i, 0.09, 0.012, y + 0.006, "#8d5228")
    it.plan = [("rect", 0, 0, 0.36, 0.2, False), ("circle", mx, mz, 0.056), ("circle", -0.13, -0.035, 0.028), ("circle", -0.065, -0.035, 0.028), ("circle", -0.06, 0.055, 0.028)]
    return it.fin(["salt and pepper", "mortar and pestle", "grinder", "seasoning"], {"wood": {OAK}, "body": {OAK_DARK}, "accent": {STONE, STONE_DARK}}, {"body": "main", "accent": "second"}, KITCHEN, mount="surface")


def oil_vinegar() -> E:
    it = E("oil_vinegar_set", "Oil and vinegar set", "kitchen")
    it.rbox(0, 0, 0.19, 0.11, 0, 0.014, OAK, 0.3)
    it.post(0, 0, 0.008, 0.014, 0.225, METAL)
    it.poly("z", arc(0, 0.252, 0.024, 0.017, 0, 180, 8), 0, 0.008, METAL)
    it.poly("z", arc(0, 0.252, 0.024, 0.017, 180, 360, 8), 0, 0.008, METAL)
    y = 0.014
    for sx, c in ((-1, "#c9b22e"), (1, "#6a2320")):
        x = sx * 0.05
        it.ring(x, -0.012, 0.037, 0.0335, 0.07, 0.007, METAL)
        it.rev(x, -0.012, [(0, y), (0.0342, y), (0.0342, y + 0.1 - 0.02 * (sx > 0)), (0, y + 0.1 - 0.02 * (sx > 0))], c)
        it.rev(x, -0.012, [(0, y), (0.0335, y), (0.0335, y + 0.11), (0.013, y + 0.15), (0.013, y + 0.185), (0, y + 0.185)], GLASS)
        it.post(x, -0.012, 0.02, y + 0.183, 0.016, "#c99b68")
        it.beam((x, y + 0.195, -0.012), (x + sx * 0.022, y + 0.222, -0.012), 0.007, METAL)
    for sx, c in ((-1, WHITE), (1, "#3a3230")):
        x = sx * 0.022
        it.rev(x, 0.035, [(0, y), (0.017, y), (0.013, y + 0.045), (0, y + 0.045)], c)
        it.rev(x, 0.035, [(0, y + 0.044), (0.0145, y + 0.044), (0.012, y + 0.056), (0, y + 0.06)], STEEL)
    it.plan = [("rect", 0, 0, 0.19, 0.11, False), ("circle", -0.05, -0.012, 0.034), ("circle", 0.05, -0.012, 0.034)]
    return it.fin(["cruet", "salad dressing", "condiments", "menage"], {"wood": {OAK}}, {"metal": "frame"}, KITCHEN, mount="surface")


def aperitivo_tray() -> E:
    it = E("aperitivo_tray", "Aperitivo tray", "kitchen")
    it.rev(0, 0, [(0, 0), (0.19, 0), (0.2, 0.026), (0.194, 0.026), (0.186, 0.008), (0, 0.008)], METAL)
    y = 0.008
    spritz = "#f0641e"
    for x, z in ((-0.08, -0.06), (0.03, -0.095)):
        it.rev(x, z, [(0, y), (0.032, y), (0.03, y + 0.004), (0.004, y + 0.008), (0.004, y + 0.07), (0, y + 0.07)], "#dfe9ee")
        it.rev(x, z, [(0, y + 0.071), (0.0248, y + 0.076), (0.0428, y + 0.11), (0.0443, y + 0.138), (0, y + 0.138)], spritz)
        it.rev(x, z, [(0, y + 0.069), (0.024, y + 0.076), (0.042, y + 0.11), (0.0435, y + 0.14), (0.039, y + 0.172), (0.037, y + 0.172), (0.041, y + 0.141), (0, y + 0.1375)], GLASS)
        it.rbox(x - 0.012, z + 0.01, 0.024, 0.024, y + 0.124, 0.022, "#e6f1f5", 0.2, rot=30)
        it.cylz(x + 0.036, z, 0.006, 0.05, y + 0.165, "#f2902c")  # a slice of orange on the rim
        it.cylz(x + 0.036, z, 0.008, 0.036, y + 0.165, "#f9b95c")
        it.beam((x - 0.01, y + 0.12, z - 0.008), (x - 0.04, y + 0.21, z - 0.008), 0.005, "#2f7f56")
    # olives, crisps and little toasts
    ox, oz = -0.09, 0.075
    it.rev(ox, oz, [(0, y), (0.03, y), (0.05, y + 0.03), (0.046, y + 0.03), (0.028, y + 0.01), (0, y + 0.01)], TILE_BLUE)
    for i in range(7):
        a, r = math.radians(60 * i), 0.024 if i < 6 else 0
        it.sphere(ox + r * math.cos(a), oz + r * math.sin(a), 0.021, 0.021, y + 0.012, 0.018 + (0.004 if i == 6 else 0), "#76863a" if i % 3 else "#4a2f3a")
    cx, cz = 0.02, 0.1
    it.rev(cx, cz, [(0, y), (0.03, y), (0.055, y + 0.035), (0.051, y + 0.035), (0.028, y + 0.012), (0, y + 0.012)], WHITE)
    for i in range(6):
        a, r = math.radians(60 * i + 20), 0.026 if i < 5 else 0
        it.sphere(cx + r * math.cos(a), cz + r * math.sin(a), 0.042, 0.03, y + 0.016 + 0.005 * (i % 3), 0.014, "#edc060", rot=50 * i)
    for i in range(3):
        x, z = 0.115 + 0.015 * (i % 2), -0.03 + 0.05 * i
        it.rbox(x, z, 0.062, 0.04, y, 0.013, "#d8a256", 0.3)
        it.rbox(x, z, 0.044, 0.028, y + 0.012, 0.009, "#c23b2c", 0.4)
        it.box(x, z, 0.016, 0.01, y + 0.019, 0.005, "#3f7f3c", rot=30)
    it.plan = [("circle", 0, 0, 0.2), ("circle", -0.08, -0.06, 0.043), ("circle", 0.03, -0.095, 0.043), ("circle", ox, oz, 0.05), ("circle", cx, cz, 0.055)]
    return it.fin(["spritz", "olives", "crisps", "italian drinks"], {"accent": {spritz}}, {"metal": "main", "accent": "second"}, KITCHEN + ["living", "terrace"], mount="surface")


def kitchen_items() -> list:
    return [moka_pot(), lever_espresso(), french_press_set(), turkish_coffee(), raclette_grill(), cheese_fondue(), paella_burner(), ham_stand(), pasta_machine(), polenta_pot(), tagine(),
            crepe_maker(), heart_waffle(), bread_slicer(), egg_boiler(), soda_maker(), yoghurt_maker(), dish_cupboard(), downdraft_hob(), microwave_shelf(), bottle_crate(), crate_stack(),
            waste_sorter(), yellow_sack(), samovar(), enamel_kettle(), spice_mill_board(), oil_vinegar(), aperitivo_tray()]


# ------------------------------------------------------------------------------------------------- bathroom and laundry


def seat_form(w: float, back: float, front: float, n: int = 12) -> list[tuple[float, float]]:
    """The outline of a toilet seat seen from above: straight at the back, round in front."""
    r = w / 2
    long = min(front - back - 0.06, r * 1.25)
    mid = front - long
    return [(-r * 0.86, back), (r * 0.86, back), *[(r * math.cos(math.pi * i / n), mid + long * math.sin(math.pi * i / n)) for i in range(n + 1)]]


def bidet_shower() -> E:
    it = E("bidet_shower_hand_spray", "Bidet shower beside the toilet", "bath")
    # the wall outlet with its valve
    it.cylz(0, -0.034, 0.012, 0.06, 0.32, METAL)
    it.cylz(0, -0.005, 0.05, 0.03, 0.32, METAL)
    it.cylz(0, 0.022, 0.022, 0.04, 0.32, METAL)
    it.box(0.024, 0.024, 0.05, 0.012, 0.314, 0.012, METAL)
    it.post(0, 0.0, 0.017, 0.27, 0.045, METAL)
    # the holder and the hand spray that hangs in it
    x = 0.13
    it.cylz(x, -0.034, 0.012, 0.05, 0.4, METAL)
    it.box(x, -0.015, 0.018, 0.04, 0.39, 0.02, METAL)
    it.ring(x, 0.015, 0.02, 0.0115, 0.388, 0.024, METAL)
    it.rev(x, 0.015, [(0, 0.29), (0.008, 0.29), (0.0115, 0.33), (0.0125, 0.4), (0.0165, 0.42), (0.013, 0.45), (0, 0.455)], "white")
    it.beam((x, 0.442, 0.012), (x, 0.468, 0.05), 0.022, "white")
    it.beam((x, 0.462, 0.041), (x, 0.4715, 0.055), 0.03, METAL)
    it.poly("x", [(-0.004, 0.452), (0.0, 0.46), (-0.012, 0.445), (-0.02, 0.38), (-0.015, 0.378), (-0.007, 0.44)], x, 0.012, METAL)
    # the hose hangs down in a loop
    it.poly("z", arc(0.065, 0.12, 0.0705, 0.0595, 180, 360, 10), 0.005, 0.011, STEEL)
    it.post(0, 0.005, 0.011, 0.12, 0.16, STEEL)
    it.post(x, 0.01, 0.011, 0.12, 0.175, STEEL)
    it.plan = [("rect", 0.065, 0, 0.2, 0.06, False), ("circle", 0, 0, 0.02), ("circle", x, 0.015, 0.016)]
    return it.fin(["shattaf", "hygienic shower", "handheld spray", "douche"], {}, {"metal": "main", "white": "handles"}, BATH + ["cloakroom"], mount="wall", wall_y=0.4)


def wall_pan(it: E, back: float, top: float = 0.4) -> None:
    """A wall-hung toilet pan whose flange stands at depth `back`."""
    it.p("shell", 0, back + 0.27, 0.36, 0.54, top - 0.32, 0.32, "white", round=0.4, side=[[0, 0.12, 1], [0.25, 0, 1], [0.6, 0.16, 1], [0.88, 0.5, 1], [1, 0.72, 0.98]], plan=[[0, 0.9], [0.35, 1], [0.7, 0.94], [0.9, 0.66], [1, 0.34]], taper=1.1)


def shower_toilet() -> E:
    it = E("shower_toilet_seat_panel", "Shower toilet with a seat panel", "bath")
    b = -0.2
    it.box(0, -0.28, 0.6, 0.15, 0, 1.08, "#d6d2ca")
    it.box(0, -0.274, 0.62, 0.166, 1.08, 0.02, "#e9e6e0")
    it.rbox(0, -0.202, 0.24, 0.012, 0.86, 0.16, SOOT, 0.2)
    for sx in (-1, 1):
        it.cylz(sx * 0.048, -0.195, 0.006, 0.07 if sx < 0 else 0.05, 0.94, STEEL)
    wall_pan(it, b)
    it.poly("y", seat_form(0.39, b + 0.03, b + 0.555), 0.398, 0.032, "white")  # a thick seat with the shower unit
    it.poly("y", seat_form(0.375, b + 0.12, b + 0.55), 0.432, 0.018, "white")
    it.rbox(0, b + 0.07, 0.385, 0.13, 0.428, 0.06, "white", 0.4)
    # the control panel on the right of the seat
    it.rbox(0.235, b + 0.2, 0.09, 0.27, 0.402, 0.034, "#dfe3e6", 0.3)
    it.box(0.235, b + 0.2, 0.07, 0.245, 0.4355, 0.0025, IRON)
    for i, c in enumerate(("#5fb0dd", "#5fb0dd", "#e08a5a", STEEL)):
        it.post(0.235, b + 0.115 + 0.055 * i, 0.034, 0.437, 0.004, c)
    it.post(0.255, b + 0.305, 0.01, 0.4375, 0.004, GREEN_LIGHT, bind={"slot": "on", "kind": "blink"})
    # night light under the seat and a remote on the wall
    it.box(0.2, -0.2, 0.05, 0.012, 0.62, 0.15, WHITE)
    for i in range(4):
        it.cylz(0.2, -0.193, 0.005, 0.02, 0.65 + 0.03 * i, "#5fb0dd" if i % 2 else STEEL_DARK)
    it.plan = [("rect", 0, -0.28, 0.6, 0.15, True), ("circle", 0, b + 0.34, 0.185), ("rect", 0.235, b + 0.2, 0.09, 0.27, False)]
    return it.fin(["washlet", "bidet seat", "japanese", "smart toilet"], {}, {"white": "main"}, BATH + ["cloakroom"], electric=True, slots=[ON])


def shelf_toilet() -> E:
    it = E("toilet_shelf_bowl", "Toilet with an inspection shelf", "bath")
    # foot and an open bowl: a flat shelf at the back, the drain in front
    it.p("shell", 0, 0.02, 0.24, 0.46, 0, 0.3, "white", round=0.35, side=[[0, 0, 1], [0.5, 0, 1], [0.85, 0, 1], [1, 0, 0.9]], plan=[[0, 0.9], [0.5, 1], [0.85, 0.8], [1, 0.5]])
    bz = 0.09
    it.rev(0, bz, [(0, 0.2), (0.1, 0.2), (0.165, 0.3), (0.183, 0.385), (0.183, 0.4), (0.145, 0.4), (0.138, 0.36), (0.125, 0.335), (0, 0.335)], "white", 1.32)
    it.rbox(0, -0.17, 0.35, 0.14, 0.3, 0.1, "white", 0.3)
    it.rev(0, bz + 0.05, [(0.062, 0.334), (0.06, 0.338), (0, 0.338)], "#7f8d94")
    it.rev(0, bz + 0.053, [(0.05, 0.334), (0.048, 0.3405), (0, 0.3405)], WATER)
    it.rbox(0, bz - 0.075, 0.21, 0.13, 0.333, 0.014, "#dde4e6", 0.4)  # the shelf
    # seat and lid stand up against the cistern
    ring_out = [(x, 0.41 + (z - 0.0)) for x, z in seat_form(0.37, 0.0, 0.43)]
    it.poly("z", ring_out, -0.205, 0.016, "white")
    lean = -0.186
    for a in (0, 180):
        it.poly("z", [(x, 0.64 + (y - 0.64) * 1.18) for x, y in arc(0, 0.64, 0.172, 0.118, a, a + 180, 10)], lean, 0.018, WHITE)
    for sx in (-1, 1):
        it.cylx(sx * 0.08, -0.19, 0.05, 0.026, 0.41, STEEL)
    # the cistern and its button
    it.rbox(0, -0.305, 0.38, 0.17, 0.4, 0.4, "white", 0.15)
    it.rbox(0, -0.303, 0.4, 0.182, 0.8, 0.03, "white", 0.4)
    it.box(0, -0.29, 0.2, 0.16, 0.28, 0.13, "white")
    it.post(0, -0.3, 0.05, 0.829, 0.008, METAL)
    it.plan = [("rect", 0, -0.305, 0.4, 0.18, True), ("circle", 0, bz, 0.183), ("circle", 0, bz + 0.05, 0.05)]
    return it.fin(["flachspuler", "washout", "german", "wc"], {}, {"white": "main"}, BATH + ["cloakroom"])


def squat_toilet() -> E:
    it = E("squat_toilet", "Toilet, squat type with foot plates", "bath")
    h = 0.12
    it.box(0, 0.05, 0.9, 1.0, 0, h - 0.004, GROUT)
    for i in range(4):  # the tiled step round the pan
        for sx in (-1, 1):
            it.box(sx * 0.3795, -0.325 + 0.25 * i, 0.145, 0.244, 0.0, h, "#cfd8d6")
    for z, d in ((-0.38, 0.134), (0.475, 0.144)):
        for sx in (-1, 1):
            it.box(sx * 0.152, z, 0.3, d, 0.0, h, "#cfd8d6")
    y = h - 0.002
    # the pan: a rim, a sunken trough and two ribbed treads
    it.rbox(0, 0.045, 0.6, 0.7, 0.02, y - 0.018, "white", 0.1)
    for sx in (-1, 1):
        it.rbox(sx * 0.285, 0.045, 0.03, 0.7, y - 0.01, 0.03, "white", 0.4)
        it.rbox(sx * 0.185, 0.08, 0.13, 0.32, y - 0.005, 0.034, "white", 0.3)
        for k in range(7):
            it.box(sx * 0.185, -0.035 + 0.038 * k, 0.1, 0.014, y + 0.027, 0.006, "#d5dadb")
    for z in (-0.29, 0.38):
        it.rbox(0, z, 0.6, 0.03, y - 0.01, 0.03, "white", 0.4)
    it.poly("y", [(-0.085, 0.3), (0.085, 0.3), (0.1, 0.1), (0.085, -0.16), (0.05, -0.23), (-0.05, -0.23), (-0.085, -0.16), (-0.1, 0.1)], y - 0.002, 0.004, "#cbd4d8")
    it.poly("y", [(-0.066, 0.28), (0.066, 0.28), (0.08, 0.1), (0.066, -0.14), (0.04, -0.2), (-0.04, -0.2), (-0.066, -0.14), (-0.08, 0.1)], y + 0.001, 0.003, "#aebbc2")
    it.post(0, -0.13, 0.13, y + 0.002, 0.004, "#6e7a80")
    it.post(0, -0.13, 0.1, y + 0.003, 0.005, SOOT)
    # high cistern on its flush pipe, with a pull chain
    it.post(0, -0.42, 0.036, h, 1.5, WHITE)
    it.poly("x", [(-0.438, h + 0.09), (-0.402, h + 0.09), (-0.28, h + 0.03), (-0.28, h + 0.002), (-0.402, h + 0.05)], 0, 0.034, WHITE)
    it.rbox(0, -0.37, 0.42, 0.16, 1.6, 0.3, "white", 0.15)
    it.rbox(0, -0.37, 0.44, 0.175, 1.9, 0.026, "white", 0.4)
    it.box(0.2, -0.33, 0.06, 0.012, 1.86, 0.012, STEEL)
    it.post(0.222, -0.33, 0.006, 1.2, 0.665, STEEL)
    it.rev(0.222, -0.33, [(0, 1.1), (0.012, 1.105), (0.014, 1.15), (0.007, 1.2), (0, 1.205)], OAK_DARK)
    it.plan = [("rect", 0, 0.05, 0.9, 1.0, False), ("rect", 0, 0.045, 0.6, 0.7, False), ("rect", 0, 0.035, 0.18, 0.5, True), ("rect", 0, -0.37, 0.42, 0.16, False)]
    return it.fin(["turkish toilet", "floor toilet", "pan", "camp site"], {"body": {"#cfd8d6"}, "wood": {OAK_DARK}}, {"body": "second", "white": "main"}, ["bath", "cloakroom", "cellar"])


def wet_corner() -> E:
    it = E("wet_corner_drain_channel", "Walk-in wet corner with a drain channel", "bath")
    w, d = 1.3, 1.0
    tile = "#8fa39e"
    it.box(0, 0, w, d, 0, 0.012, GROUT)
    for i in range(4):  # the floor falls to the channel
        for j in range(3):
            it.box(-w / 2 + (i + 0.5) * w / 4, -0.31 + (j + 0.5) * 0.27, w / 4 - 0.006, 0.264, 0.006, 0.01, TILE_FLOOR)
    it.box(0, -0.38, 1.1, 0.09, 0.006, 0.012, STEEL)
    for i in range(12):
        it.box(-0.495 + 0.09 * i, -0.38, 0.07, 0.014, 0.0165, 0.003, SOOT)
    # the tiled wall at the back
    it.box(0, -d / 2 + 0.01, w, 0.02, 0.0, 2.2, GROUT)
    for k in range(4):
        it.box(0, -d / 2 + 0.018, w, 0.012, 0.018 + 0.5475 * k, 0.541, tile)
    for i in range(1, 4):
        it.box(-w / 2 + i * w / 4, -d / 2 + 0.019, 0.006, 0.0145, 0.018, 2.18, GROUT)
    z = -d / 2 + 0.024
    # the glass screen on the left with its brace
    it.box(-w / 2 + 0.012, 0.0, 0.01, d - 0.06, 0.016, 2.0, GLASS)
    it.box(-w / 2 + 0.012, z + 0.012, 0.024, 0.024, 0.016, 2.0, IRON)
    it.box(-w / 2 + 0.012, 0.475, 0.014, 0.014, 0.014, 2.012, IRON)
    it.box(-w / 2 + 0.012, 0, 0.018, d - 0.05, 2.014, 0.016, IRON)
    it.box(-w / 2 + 0.012, 0, 0.018, d - 0.05, 0.012, 0.014, IRON)
    # rain head, rail, hand shower and mixer
    x = 0.12
    it.post(x, z + 0.04, 0.022, 1.0, 1.08, METAL)
    it.cylz(x, z + 0.2, 0.36, 0.022, 2.07, METAL)
    it.post(x, z + 0.37, 0.03, 2.03, 0.04, METAL)
    it.post(x, z + 0.37, 0.25, 2.015, 0.018, METAL)
    it.cylz(x, z + 0.02, 0.04, 0.05, 1.95, METAL)
    it.cylx(x, z + 0.045, 0.3, 0.045, 1.0, METAL)
    for sx in (-1, 1):
        it.cylx(x + sx * 0.155, z + 0.045, 0.045, 0.052, 1.0, STEEL_DARK)
        it.cylz(x + sx * 0.08, z + 0.015, 0.04, 0.05, 1.0, METAL)
    it.box(x + 0.0, z + 0.065, 0.03, 0.05, 1.5, 0.03, METAL)
    it.beam((x, 1.45, z + 0.09), (x, 1.62, z + 0.12), 0.02, METAL)
    it.cylz(x, z + 0.13, 0.025, 0.09, 1.63, METAL)
    # a niche with bottles
    it.box(0.44, z + 0.002, 0.26, 0.006, 1.2, 0.3, STEEL_DARK)
    it.box(0.44, z + 0.04, 0.27, 0.09, 1.19, 0.014, STEEL)
    for dx, c, bh in ((-0.07, "#e4ddcf", 0.17), (0.0, TILE_BLUE, 0.2), (0.075, "#d98a5b", 0.14)):
        it.rbox(0.44 + dx, z + 0.04, 0.055, 0.04, 1.203, bh, c, 0.3)
    it.plan = [("rect", 0, 0, w, d, False), ("rect", 0, -0.38, 1.1, 0.09, True), ("line", -w / 2 + 0.01, -0.45, -w / 2 + 0.01, 0.48), ("circle", x, z + 0.37, 0.125)]
    return it.fin(["wet room", "shower", "rain head", "level access"], {"body": {tile}, "accent": {TILE_FLOOR}, "dark": {IRON}}, {"body": "main", "accent": "base", "dark": "frame"}, BATH)


def sitting_bath() -> E:
    it = E("sitting_bath_tub", "Sitting bath", "bath")
    w, k = 0.76, 1.42
    # an oval tub on four feet, hollow, with the seat in its back half
    it.rev(0, 0, [(0, 0.1), (0.24, 0.1), (0.31, 0.16), (0.355, 0.59), (0.38, 0.61), (0.38, 0.635), (0.33, 0.635), (0.325, 0.59), (0.285, 0.22), (0.2, 0.17), (0, 0.17)], "white", k)
    for sx in (-1, 1):
        for sz in (-1, 1):
            it.rev(sx * 0.19, sz * 0.27, [(0, 0), (0.028, 0), (0.034, 0.02), (0.022, 0.05), (0.045, 0.12), (0, 0.14)], METAL)

    def half(rx: float, front: float) -> list[tuple[float, float]]:
        """The back part of the oval, cut off straight at z = front."""
        a = math.degrees(math.asin(front / (rx * k)))
        return [(rx * math.cos(math.radians(t)), rx * k * math.sin(math.radians(t))) for t in [a - (180 + 2 * a) * i / 12 for i in range(13)]]

    it.poly("y", half(0.3, 0.0), 0.18, 0.24, "white")
    it.poly("y", half(0.309, -0.015), 0.418, 0.014, "#cfdadd")
    it.poly("y", half(0.288, 0.1), 0.17, 0.1, "white")
    it.post(0, 0.24, 0.06, 0.168, 0.006, METAL)
    it.cylz(0, 0.44, 0.02, 0.06, 0.5, METAL)
    # a mixer on two pipes from the floor
    x = 0.43
    for sz, c in ((-1, RED), (1, BLUE)):
        it.post(x, 0.12 + sz * 0.075, 0.05, 0, 0.012, METAL)
        it.post(x, 0.12 + sz * 0.075, 0.024, 0.01, 0.8, METAL)
        it.cylx(x + 0.035, 0.12 + sz * 0.075, 0.07, 0.03, 0.8, METAL)
        it.cylx(x + 0.075, 0.12 + sz * 0.075, 0.014, 0.05, 0.8, c)
    it.cylz(x, 0.12, 0.2, 0.034, 0.8, METAL)
    it.cylx(x - 0.09, 0.12, 0.2, 0.024, 0.8, METAL)
    it.post(x - 0.18, 0.12, 0.024, 0.755, 0.045, METAL)
    it.plan = [("rect", 0, 0, w, w * k, False), ("circle", 0, 0, 0.3), ("line", -0.29, -0.03, 0.29, -0.03), ("line", 0.25, 0.12, x, 0.12)]
    return it.fin(["hip bath", "short tub", "seat step", "small bathroom"], {}, {"white": "main", "metal": "details"}, BATH)


def top_loader() -> E:
    it = E("washing_machine_top_loader", "Washing machine, top loader", "appliance")
    w, d, h = 0.4, 0.6, 0.86
    it.box(0, 0, w - 0.03, d - 0.03, 0.0, 0.03, IRON)
    it.rbox(0, 0, w, d, 0.02, h - 0.02, "white", 0.06)
    it.box(0, d / 2 - 0.001, w - 0.05, 0.008, 0.05, 0.11, "#dfe3e6")
    it.box(0.12, d / 2 + 0.002, 0.07, 0.006, 0.07, 0.07, "#cbd1d5")
    it.box(0, d / 2 - 0.001, w - 0.05, 0.006, 0.175, 0.006, STEEL)
    # the tub under the lid
    it.box(0, 0.06, w - 0.08, 0.36, h - 0.002, 0.004, STEEL_DARK)
    it.rbox(0, 0.06, 0.25, 0.27, h, 0.006, STEEL, 0.3)
    it.box(0, 0.06, 0.2, 0.2, h + 0.003, 0.005, SOOT)
    b = {"slot": "door", "kind": "open", "hinge": "back", "amount": 80}
    it.rbox(0, 0.075, w - 0.02, 0.43, h + 0.009, 0.026, "white", 0.3, bind=b)
    it.box(0, 0.292, 0.12, 0.016, h + 0.014, 0.014, STEEL, bind=b)
    # the sloping panel at the back
    it.poly("x", [(-0.3, h - 0.01), (-0.145, h - 0.01), (-0.15, h + 0.035), (-0.27, h + 0.1), (-0.3, h + 0.1)], 0, w - 0.004, "white")
    a = math.atan2(0.065, -0.12)
    for i, (x, r) in enumerate(((-0.12, 0.028), (0.02, 0.009), (0.055, 0.009), (0.09, 0.009))):
        z, y = -0.21, h + 0.0675
        nz, ny = math.sin(a), -math.cos(a)
        it.beam((x, y - 0.004 * ny, z - 0.004 * nz), (x, y + (0.018 if i == 0 else 0.007) * ny, z + (0.018 if i == 0 else 0.007) * nz), 2 * r, STEEL if i == 0 else STEEL_DARK)
    it.beam((-0.04, h + 0.0675 + 0.0195, -0.21 - 0.036), (-0.04, h + 0.0675 - 0.0185, -0.21 + 0.034), 0.006, LCD, 0.05)
    it.post(0.14, -0.21, 0.011, h + 0.06, 0.012, GREEN_LIGHT, bind={"slot": "on", "kind": "blink"})
    it.plan = [("rect", 0, 0, w, d, False), ("rect", 0, 0.075, w - 0.04, 0.42, False), ("circle", -0.12, -0.21, 0.028)]
    return it.fin(["narrow", "lid on top", "french", "laundry"], {}, {"white": "main"}, WASH, electric=True, slots=[{"id": "door", "kind": "contact", "name": {"en": "Lid contact"}}, ON])


def front_loader(it: E, x: float, y: float, zf: float, slot: str, dryer: bool = False, w: float = 0.59, h: float = 0.84) -> None:
    """The front of a washing machine or dryer; its case ends at depth zf."""
    it.box(x, zf + 0.002, w - 0.02, 0.008, y + h - 0.12, 0.1, "#e4e7e9")
    it.box(x - w / 2 + 0.095, zf + 0.007, 0.15, 0.006, y + h - 0.11, 0.08, "white")
    it.cylz(x + 0.02, zf + 0.012, 0.026, 0.06, y + h - 0.07, STEEL)
    it.box(x + 0.145, zf + 0.006, 0.12, 0.006, y + h - 0.095, 0.05, SOOT)
    it.lamp(x + 0.24, zf + 0.007, y + h - 0.07, 0.012, slot)
    yc = y + 0.42
    it.cylz(x, zf + 0.008, 0.024, 0.43, yc, "white" if dryer else STEEL)
    it.cylz(x, zf + 0.018, 0.012, 0.34, yc, SOOT)
    it.cylz(x, zf + 0.0235, 0.004, 0.3, yc, "#39434b" if dryer else "#54707f")
    it.box(x + 0.185, zf + 0.022, 0.02, 0.02, yc - 0.04, 0.08, STEEL_DARK)
    it.box(x + 0.19, zf + 0.002, 0.11, 0.006, y + 0.03, 0.09, "#e4e7e9")


def washing_cupboard() -> E:
    it = E("washing_machine_cupboard", "Washing machine cupboard", "appliance")
    w, d, h, t = 0.72, 0.68, 2.05, 0.02
    for sx in (-1, 1):
        it.box(sx * (w / 2 - t / 2), 0, t, d, 0, h, "white")
    it.box(0, -d / 2 + 0.005, w - 2 * t, 0.01, 0, h - t, "white")
    for y in (0.96, 1.3, h - t):
        it.box(0, 0, w - 2 * t, d - 0.004, y, t, "white")
    it.rbox(0, 0.01, 0.6, 0.58, 0.02, 0.84, "white", 0.03)
    it.box(0, 0.01, 0.54, 0.52, 0, 0.022, IRON)
    front_loader(it, 0, 0.02, 0.3, "on")
    # the open shelf: detergent, softener, a basket with pegs
    y = 0.98
    it.rbox(-0.22, 0.16, 0.14, 0.09, y, 0.2, "#3f86b8", 0.25)
    it.post(-0.22, 0.16, 0.05, y + 0.198, 0.035, WHITE)
    it.box(-0.22, 0.207, 0.09, 0.004, y + 0.05, 0.09, WHITE)
    it.rbox(-0.08, 0.17, 0.09, 0.07, y, 0.22, "#d98aa5", 0.35)
    it.post(-0.08, 0.17, 0.045, y + 0.218, 0.03, WHITE)
    it.rev(0.16, 0.12, [(0, y), (0.1, y), (0.125, y + 0.14), (0.117, y + 0.14), (0.1, y + 0.09), (0, y + 0.09)], "#a97c48")
    it.sphere(0.12, 0.13, 0.13, 0.12, y + 0.07, 0.11, "#e6d9c4")
    it.sphere(0.2, 0.12, 0.12, 0.12, y + 0.07, 0.1, "#89a8b8")
    # two doors above, and the folding doors of the machine pushed open
    for sx, hinge in ((-1, "left"), (1, "right")):
        b = {"slot": "door", "kind": "open", "hinge": hinge, "amount": 100}
        it.box(sx * 0.179, d / 2 + 0.01, 0.354, 0.018, 1.3, h - 1.302, "front", bind=b)
        it.box(sx * 0.02, d / 2 + 0.026, 0.012, 0.016, 1.36, 0.14, IRON, bind=b)
        it.box(sx * (w / 2 - 0.01), d / 2 + 0.172, 0.018, 0.34, 0.03, 1.262, "front")
        it.box(sx * (w / 2 - 0.032), d / 2 + 0.172, 0.018, 0.336, 0.034, 1.254, "front")
        it.box(sx * (w / 2 - 0.047), d / 2 + 0.32, 0.014, 0.012, 0.8, 0.14, IRON)
    it.plan = [("rect", 0, 0, w, d, False), ("rect", 0, 0.01, 0.6, 0.58, False), *[("line", sx * 0.35, 0.34, sx * 0.35, 0.68) for sx in (-1, 1)]]
    return it.fin(["laundry cabinet", "utility cabinet", "folding doors", "tall unit"], {"dark": {IRON}}, {"white": "carcass", "front": "fronts", "dark": "handles"}, WASH + ["hall"], electric=True, slots=[{"id": "door", "kind": "contact"}, ON])


def washer_dryer_stack() -> E:
    it = E("washer_dryer_stack_bathroom", "Washer and dryer stack in the bathroom", "appliance")
    w, d = 0.68, 0.64
    for sx in (-1, 1):
        it.box(sx * (w / 2 - 0.0125), 0, 0.025, d, 0, 2.2, OAK)
    it.box(0, 0, w - 0.05, d - 0.004, 2.175, 0.0248, OAK)
    it.box(0, -d / 2 + 0.006, w - 0.05, 0.012, 0, 2.175, OAK)
    zf = 0.29
    for y, dry in ((0.02, False), (0.93, True)):
        it.rbox(0, -0.01, 0.6, 0.6, y, 0.85, "white", 0.03)
        front_loader(it, 0, y, zf, "dryer" if dry else "washer", dry, 0.6, 0.85)
    it.box(0, -0.01, 0.54, 0.54, 0, 0.022, IRON)
    # between them a shelf that pulls out, with folded towels
    it.box(0, 0.0, 0.625, 0.6, 0.868, 0.064, "#dfe3e6")
    it.box(0, 0.17, 0.58, 0.56, 0.9, 0.018, OAK)
    it.box(0, 0.448, 0.58, 0.014, 0.88, 0.04, OAK)
    for i, c in enumerate((TILE_BLUE, CREAM, "#c98b75")):
        it.rbox(-0.13, 0.375, 0.24, 0.13, 0.918 + 0.032 * i, 0.034, c, 0.45)
    # the shelf on top with a basket
    it.box(0, 0, w - 0.05, d - 0.01, 1.84, 0.02, OAK)
    it.rbox(-0.14, 0.1, 0.28, 0.34, 1.86, 0.2, "#a97c48", 0.15)
    it.box(-0.14, 0.272, 0.1, 0.006, 1.98, 0.03, SOOT)
    for i, c in enumerate((WHITE, "#a9c2c6", WHITE, "#a9c2c6")):
        it.rbox(0.17, 0.12, 0.24, 0.3, 1.86 + 0.05 * i, 0.052, c, 0.4)
    it.plan = [("rect", 0, 0, w, d, False), ("rect", 0, -0.01, 0.6, 0.6, False), ("line", -0.3, -0.31, 0.3, 0.29)]
    return it.fin(["laundry tower", "laundry column", "stacked", "tall unit"], {"wood": {OAK}}, {"white": "main"}, WASH, electric=True, slots=[{"id": "washer", "kind": "power", "name": {"en": "Washing machine"}}, {"id": "dryer", "kind": "power", "name": {"en": "Tumble dryer"}}])


def balcony_rack() -> E:
    it = E("balcony_drying_rack", "Balcony drying rack", "household")
    w, d = 1.0, 0.52
    y = 0.42
    for z in (-d / 2 + 0.03, d / 2 - 0.009):
        it.cylx(0, z, w, 0.018, y, WHITE)
    for sx in (-1, 1):
        it.cylz(sx * (w / 2 - 0.009), 0.01, d - 0.02, 0.018, y, WHITE)
        # the hook over the rail and the strut that rests against the bars
        it.poly("x", [(-0.26, y - 0.1), (-0.246, y - 0.1), (-0.246, y + 0.056), (-0.2, y + 0.056), (-0.2, y - 0.01), (-0.186, y - 0.01), (-0.186, y + 0.07), (-0.26, y + 0.07)], sx * 0.36, 0.024, WHITE)
        it.beam((sx * 0.36, y - 0.006, 0.12), (sx * 0.36, y - 0.32, -0.245), 0.014, WHITE)
        it.box(sx * 0.36, -0.252, 0.05, 0.016, y - 0.35, 0.06, RUBBER)
    for i in range(6):
        it.cylx(0, -0.16 + 0.07 * i, w - 0.02, 0.006, y, STEEL)
    # a towel, a shirt and socks with their pegs
    def hung(x: float, z: float, cw: float, drop: float, color: str) -> None:
        it.poly("x", [(z - 0.022, y - drop), (z - 0.014, y - drop), (z - 0.006, y + 0.004), (z + 0.006, y + 0.004), (z + 0.014, y - drop * 0.86), (z + 0.022, y - drop * 0.86), (z + 0.008, y + 0.012), (z - 0.008, y + 0.012)], x, cw, color)

    hung(-0.2, 0.19, 0.42, 0.34, "#5f93ab")
    hung(-0.2, 0.19, 0.424, 0.05, CREAM)
    for i, c in enumerate(("#e2b23f", "#e2b23f", "#4f8a6a", "#4f8a6a")):
        x = 0.12 + 0.08 * i
        it.box(x, 0.19, 0.045, 0.012, y - 0.15, 0.156, c)
        it.box(x + 0.016, 0.19, 0.075, 0.0125, y - 0.19, 0.045, c)
        it.box(x, 0.19, 0.012, 0.024, y - 0.02, 0.05, OAK)
    for x in (-0.36, -0.04):
        it.box(x, 0.19, 0.012, 0.05, y - 0.012, 0.05, OAK)
    it.plan = [("rect", 0, 0.01, w, d, False)] + [("line", -w / 2, -0.16 + 0.07 * i, w / 2, -0.16 + 0.07 * i) for i in range(6)]
    return it.fin(["clothes airer", "railing", "washing line", "laundry"], {"metal": {WHITE}, "fabric": {"#5f93ab"}, "accent": {"#e2b23f"}}, {"metal": "frame", "accent": "second"}, ["balcony", "terrace", "laundry"], mount="wall", wall_y=0.55)


def rotary_iron() -> E:
    it = E("rotary_iron_mangle", "Rotary iron", "appliance")
    linen = "#e9e4d6"
    # legs on two feet, joined by a bar
    for sx in (-1, 1):
        it.box(sx * 0.4, 0.02, 0.05, 0.5, 0.02, 0.03, IRON)
        it.box(sx * 0.4, -0.02, 0.045, 0.06, 0.04, 0.72, IRON)
        for sz in (-1, 1):
            it.cylx(sx * 0.4, 0.02 + sz * 0.22, 0.03, 0.05, 0.025, RUBBER)
    it.box(0, -0.02, 0.77, 0.03, 0.22, 0.04, IRON)
    it.box(0, 0.0, 0.98, 0.3, 0.75, 0.04, "white")
    # the drive head on the right and the bearing on the left
    it.rbox(0.44, 0.0, 0.14, 0.32, 0.78, 0.3, "white", 0.2)
    it.rbox(-0.46, 0.0, 0.05, 0.2, 0.78, 0.2, "white", 0.3)
    it.cylx(-0.035, 0.05, 0.82, 0.15, 0.89, linen)
    it.cylx(-0.035, 0.05, 0.84, 0.06, 0.89, STEEL)
    # the heated shoe behind the roller, its cover above
    it.poly("x", arc(0.05, 0.89, 0.096, 0.078, 70, 205, 9), -0.035, 0.8, METAL)
    it.poly("x", [(-0.12, 0.79), (-0.055, 0.79), (-0.05, 0.93), (0.0, 0.985), (0.06, 0.995), (0.05, 1.03), (-0.03, 1.03), (-0.11, 0.96)], -0.035, 0.79, "white")
    it.box(-0.035, 0.0, 0.4, 0.02, 1.026, 0.012, IRON)
    # a sheet runs over the roller and down in front
    it.poly("x", [(0.128, 0.93), (0.136, 0.93), (0.142, 0.88), (0.15, 0.6), (0.17, 0.42), (0.162, 0.42), (0.142, 0.6), (0.132, 0.88)], -0.12, 0.56, "#7fa6bd")
    it.poly("x", arc(0.05, 0.89, 0.083, 0.075, 0, 80, 8), -0.12, 0.56, "#7fa6bd")
    for i in range(4):
        it.poly("x", [(0.142, 0.88), (0.144, 0.88), (0.152, 0.6), (0.172, 0.42), (0.17, 0.42), (0.15, 0.6)], -0.33 + 0.14 * i, 0.02, CREAM)
    # controls and the foot bar
    it.cylz(0.44, 0.165, 0.02, 0.06, 0.98, STEEL)
    it.box(0.44, 0.173, 0.006, 0.008, 0.98, 0.028, RED)
    it.cylz(0.41, 0.162, 0.01, 0.026, 0.88, RED)
    it.lamp(0.47, 0.161, 0.88, 0.014)
    it.cylx(0, 0.3, 0.7, 0.024, 0.07, STEEL)
    for sx in (-1, 1):
        it.beam((sx * 0.34, 0.07, 0.3), (sx * 0.385, 0.055, 0.2), 0.016, STEEL)
    it.plan = [("rect", 0, 0, 1.0, 0.32, False), ("line", -0.44, 0.05, 0.37, 0.05), ("rect", 0.44, 0, 0.14, 0.32, True)]
    return it.fin(["mangle", "ironer", "ironing machine", "bed linen"], {"fabric": {linen}, "accent": {"#7fa6bd"}, "dark": {IRON}}, {"white": "main", "accent": "second", "dark": "frame"}, ["laundry", "utility"], electric=True, slots=[ON])


def rail_radiator() -> E:
    it = E("bathroom_radiator_towel_bar", "Bathroom radiator with a rail", "heating")
    w, h = 0.6, 0.9
    it.box(0, -0.045, 0.4, 0.05, 0.2, 0.05, STEEL_DARK)
    it.box(0, -0.045, 0.4, 0.05, 0.66, 0.05, STEEL_DARK)
    it.rbox(0, -0.005, w, 0.045, 0.04, h, "white", 0.2)
    for i in range(9):  # upright ribs
        it.rbox(-0.256 + 0.064 * i, 0.02, 0.046, 0.022, 0.08, h - 0.08, "white", 0.45)
    # the rail in front, a towel over it
    ry = 0.7
    it.cylx(0, 0.085, w + 0.02, 0.022, ry, METAL)
    for sx in (-1, 1):
        it.cylz(sx * 0.29, 0.05, 0.08, 0.018, ry, METAL)
        it.sphere(sx * 0.312, 0.085, 0.026, 0.026, ry - 0.013, 0.026, METAL)
    it.poly("x", [(0.062, 0.34), (0.07, 0.34), (0.074, ry), (0.085, ry + 0.012), (0.096, ry), (0.104, 0.24), (0.114, 0.24), (0.108, ry + 0.004), (0.09, ry + 0.024), (0.078, ry + 0.024), (0.064, ry + 0.004)], -0.04, 0.36, TILE_BLUE)
    for y in (0.27, 0.31):
        it.box(-0.04, 0.1095, 0.362, 0.0135, y, 0.016, CREAM)
    # valve and pipes to the wall
    for sx in (-1, 1):
        it.post(sx * 0.24, -0.005, 0.022, -0.01, 0.055, METAL)
        it.cylz(sx * 0.24, -0.037, 0.066, 0.02, 0.0, METAL)
    it.cylx(0.3, -0.005, 0.1, 0.022, 0.012, METAL)
    it.cylx(0.375, -0.005, 0.07, 0.044, 0.012, WHITE)
    it.plan = [("rect", 0, -0.02, w, 0.1, True), ("line", -0.31, 0.085, 0.31, 0.085)]
    return it.fin(["towel warmer", "panel heater", "trv", "column"], {"fabric": {TILE_BLUE}}, {"white": "main", "metal": "details"}, BATH, mount="wall", wall_y=0.3)


def socket_mirror_cabinet() -> E:
    it = E("mirror_cabinet_socket", "Mirror cabinet with a socket", "bath")
    w, h, d = 0.8, 0.66, 0.15
    z = d / 2
    it.box(0, -z + 0.005, w - 0.036, 0.01, 0.004, h - 0.008, "#e6eaea")
    for sx in (-1, 1):
        it.box(sx * (w / 2 - 0.009), 0, 0.018, d, 0, h, "white")
    it.box(0, 0, 0.016, d - 0.01, 0.02, h - 0.03, "white")
    for y in (0, 0.1, 0.38, h - 0.016):
        it.box(0, 0, w - 0.036, d - 0.004, y, 0.016, "white")
    # the fascia under the doors with a round-pin socket and the light switch
    it.box(0, z - 0.008, w - 0.036, 0.016, 0.004, 0.108, "white")
    f = z + 0.001
    it.rbox(0.29, f, 0.152, 0.01, 0.018, 0.082, WHITE, 0.2)
    it.cylz(0.254, f + 0.006, 0.006, 0.058, 0.059, "#d3d8d9")
    it.cylz(0.254, f + 0.008, 0.004, 0.045, 0.059, "#aeb5b7")
    for sx in (-1, 1):
        it.cylz(0.254 + sx * 0.0095, f + 0.0095, 0.003, 0.0065, 0.059, SOOT)
        it.box(0.254, f + 0.0095, 0.007, 0.004, 0.059 + sx * 0.0205 - 0.002, 0.004, STEEL)
    it.box(0.326, f + 0.006, 0.05, 0.008, 0.032, 0.054, "#e4e7e7")
    it.lamp(0.326, f + 0.01, 0.075, 0.007, "socket")
    # what the open doors show: a cup with brushes, cream and bottles
    it.rev(-0.28, 0.0, [(0, 0.116), (0.03, 0.116), (0.034, 0.19), (0.03, 0.19), (0.028, 0.13), (0, 0.13)], TILE_BLUE)
    for dx, c in ((-0.012, RED), (0.012, "#3f7f58")):
        it.beam((-0.28 + dx * 0.5, 0.128, 0.0), (-0.28 + dx * 1.6, 0.26, 0.0), 0.007, c)
    it.post(-0.18, 0.0, 0.055, 0.116, 0.05, CREAM)
    it.rbox(0.12, 0.0, 0.055, 0.04, 0.116, 0.16, "#d98a5b", 0.35)
    it.rbox(0.2, 0.0, 0.05, 0.04, 0.116, 0.12, "#7fa88f", 0.35)
    it.rbox(-0.2, 0.0, 0.22, 0.1, 0.396, 0.07, CREAM, 0.45)
    it.post(0.25, 0.0, 0.06, 0.396, 0.1, TILE_BLUE)
    # two mirror doors
    for sx, hinge in ((-1, "left"), (1, "right")):
        bd = {"slot": "door", "kind": "open", "hinge": hinge, "amount": 95 + sx}
        it.box(sx * 0.2005, z + 0.009, 0.397, 0.014, 0.116, h - 0.118, STEEL_DARK, bind=bd)
        it.box(sx * 0.2005, z + 0.017, 0.389, 0.004, 0.12, h - 0.126, "#c3d6de", bind=bd)
    # the light on top
    it.rbox(0, 0.02, 0.66, 0.1, h + 0.012, 0.024, METAL, 0.3)
    it.box(0, 0.0, 0.2, 0.06, h - 0.002, 0.016, METAL)
    it.box(0, 0.045, 0.62, 0.04, h + 0.006, 0.008, "#fff3d6", glow=True)
    it.plan = [("rect", 0, 0, w, d, False), ("line", 0, 0, 0, d / 2), ("rect", 0, 0.02, 0.66, 0.1, False)]
    return it.fin(["bathroom cabinet", "shaver point", "medicine cabinet", "lit mirror"], {}, {"white": "carcass", "metal": "details"}, BATH, mount="wall", wall_y=1.1, electric=True, light="wall", slots=[{"id": "door", "kind": "contact"}, {"id": "socket", "kind": "power", "name": {"en": "Socket"}}])


def electric_boiler() -> E:
    it = E("electric_boiler_80l", "Electric boiler, 80 litres", "heating")
    y0 = 0.16
    it.rev(0, 0, [(0, y0), (0.13, y0 + 0.01), (0.205, y0 + 0.05), (0.225, y0 + 0.1), (0.225, y0 + 0.68), (0.205, y0 + 0.73), (0.13, y0 + 0.77), (0, y0 + 0.78)], "white")
    for y in (y0 + 0.14, y0 + 0.62):
        it.box(0, -0.225, 0.34, 0.03, y, 0.045, STEEL_DARK)
        it.box(0, -0.2, 0.2, 0.05, y + 0.006, 0.033, STEEL_DARK)
        it.post(0, 0, 0.454, y + 0.0, 0.004, "#d8dcde")
    # gauge, dial and light at the front
    it.cylz(0, 0.22, 0.02, 0.09, y0 + 0.5, STEEL)
    it.cylz(0, 0.231, 0.004, 0.076, y0 + 0.5, WHITE)
    it.poly("z", arc(0, y0 + 0.5, 0.033, 0.026, -30, 60, 6), 0.2335, 0.002, RED)
    it.poly("z", arc(0, y0 + 0.5, 0.033, 0.026, 110, 210, 6), 0.2335, 0.002, BLUE)
    it.poly("z", [(-0.004, y0 + 0.494), (0.004, y0 + 0.494), (0.018, y0 + 0.524)], 0.2345, 0.002, SOOT)
    it.rbox(0, 0.207, 0.16, 0.05, y0 + 0.1, 0.09, "#dfe3e6", 0.3)
    it.cylz(-0.03, 0.237, 0.02, 0.05, y0 + 0.145, STEEL_DARK)
    it.box(-0.03, 0.248, 0.006, 0.004, y0 + 0.146, 0.022, WHITE)
    it.lamp(0.045, 0.233, y0 + 0.145, 0.014)
    # cold and hot pipes with the safety valve
    for sx, c in ((-1, RED), (1, BLUE)):
        it.post(sx * 0.07, 0.0, 0.03, y0 - 0.03, 0.05, c)
        it.post(sx * 0.07, 0.0, 0.02, 0.0, y0 - 0.02, COPPER)
        it.cylz(sx * 0.07, -0.12, 0.24, 0.02, 0.012, COPPER)
    it.post(0.07, 0, 0.042, 0.06, 0.055, BRASS)
    it.cylx(0.105, 0, 0.05, 0.022, 0.088, BRASS)
    it.cylx(0.135, 0, 0.02, 0.03, 0.088, RED)
    it.plan = [("circle", 0, 0, 0.225), ("circle", -0.07, 0, 0.02), ("circle", 0.07, 0, 0.02)]
    return it.fin(["water heater", "hot water tank", "immersion", "scaldabagno"], {}, {"white": "case"}, BATH + ["kitchen", "utility"], mount="wall", wall_y=1.15, electric=True, slots=[ON])


def undersink_heater() -> E:
    it = E("water_heater_under_sink", "Under-sink water heater", "heating")
    it.box(0, -0.118, 0.2, 0.014, 0.1, 0.2, STEEL_DARK)
    it.rbox(0, 0.0, 0.29, 0.235, 0, 0.41, "white", 0.22)
    it.rbox(0, 0.105, 0.21, 0.03, 0.05, 0.1, "#dfe3e6", 0.3)
    it.cylz(-0.04, 0.128, 0.022, 0.056, 0.1, STEEL_DARK)
    it.box(-0.04, 0.14, 0.006, 0.004, 0.102, 0.024, WHITE)
    for i in range(5):  # heat steps round the dial
        a = math.radians(210 - 60 * i)
        it.box(-0.04 + 0.037 * math.cos(a), 0.1205, 0.006, 0.003, 0.0975 + 0.037 * math.sin(a), 0.005, (BLUE, BLUE, "#e2a63a", RED, RED)[i])
    it.lamp(0.05, 0.121, 0.1, 0.014)
    # the two flexible hoses run up to the tap
    for sx, c in ((-1, RED), (1, BLUE)):
        x = sx * 0.05
        it.post(x, 0, 0.026, 0.4, 0.035, BRASS)
        it.post(x, 0, 0.032, 0.412, 0.012, c)
        it.post(x, 0, 0.016, 0.43, 0.05, STEEL)
        it.beam((x, 0.475, 0), (sx * 0.07, 0.58, -0.085), 0.014, STEEL)
        it.cylz(sx * 0.07, -0.1, 0.05, 0.026, 0.585, METAL)
        it.cylz(sx * 0.07, -0.121, 0.008, 0.05, 0.585, METAL)
        it.cylz(sx * 0.07, -0.07, 0.02, 0.034, 0.585, c)
    # the cable to a wall plug
    it.box(0.2, -0.1185, 0.08, 0.013, 0.3, 0.08, WHITE)
    it.cylz(0.2, -0.1, 0.034, 0.042, 0.34, WHITE)
    it.beam((0.2, 0.33, -0.095), (0.17, 0.12, -0.095), 0.008, WHITE)
    it.beam((0.17, 0.124, -0.095), (0.12, 0.1, -0.08), 0.008, WHITE)
    it.plan = [("rect", 0, 0, 0.29, 0.235, True), ("circle", -0.05, 0, 0.016), ("circle", 0.05, 0, 0.016)]
    return it.fin(["small boiler", "hot water", "10 litres", "untertisch"], {}, {"white": "case"}, ["kitchen", "bath", "cloakroom", "utility"], mount="wall", wall_y=0.12, electric=True, slots=[ON])


def bath_items() -> list:
    return [bidet_shower(), shower_toilet(), shelf_toilet(), squat_toilet(), wet_corner(), sitting_bath(), top_loader(), washing_cupboard(), washer_dryer_stack(), balcony_rack(), rotary_iron(),
            rail_radiator(), socket_mirror_cabinet(), electric_boiler(), undersink_heater()]
