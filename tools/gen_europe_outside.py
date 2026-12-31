"""Street, garden and feast things for the optional pack amluto.european-home: our own designs.

`outside_items()` gives bicycles, a moped, two small vehicles, huts, seats and garden things, `season_items()` the things
of Christmas, Easter and other feasts. All at true sizes in metres. Vehicles drive towards +z and wear the `paint` role.
"""

from __future__ import annotations

import math

from gen_europe_rooms import BRASS, GREEN, IRON, LEAF, LEAF_DARK, OAK, OAK_DARK, PINE, PINE_DARK, RED, STEEL, STEEL_DARK, STONE, STONE_DARK, WHITE, heart, ring, spoked_wheel, star
from gen_garden_living import EMBER, FIRE, X, arc, done
from pack_builder import Item

LOG = "#a06b3e"
LOG_DARK = "#74492a"
BARK = "#5f4735"
WATER = "#6fb2cf"
RUBBER = "#22242a"
WICKER = "#d9c7a3"
FELT = "#3a3d42"
LEAF_LIGHT = "#79a04f"

YARD = ["garden", "terrace"]
CYCLE = ["garage", "garden", "hall"]
LIGHTS = [{"id": "lights", "kind": "glow", "name": {"en": "Lights"}}]


class E(X):
    """A round part may be turned about its own axis without making the item's box larger."""

    def _refit(self) -> None:
        kept = [(r[0], r[0].pop("rot")) for r in self._raw if "rot" in r[0] and r[1] in ("lathe", "cyl", "sphere") and r[4] == r[5]]
        super()._refit()
        for part, turn in kept:
            part["rot"] = turn

    def tube(self, line: list[tuple[float, float]], t: float, x: float, wide: float, color: str, **kw) -> None:
        """A bent tube seen from the side: `line` holds its points (z, y)."""
        up, down = [], []
        for i, (z, y) in enumerate(line):
            a, b = line[max(i - 1, 0)], line[min(i + 1, len(line) - 1)]
            n = math.hypot(b[0] - a[0], b[1] - a[1])
            oz, oy = -(b[1] - a[1]) / n * t / 2, (b[0] - a[0]) / n * t / 2
            up.append((z + oz, y + oy))
            down.append((z - oz, y - oy))
        self.poly("x", up + down[::-1], x, wide, color, **kw)


# ------------------------------------------------------------------------------------------------- two wheels


def guard(it: E, z: float, r: float, a0: float, a1: float, wide: float, color: str) -> None:
    """A mudguard over a wheel (degrees, 0 = to the front, 90 = up)."""
    it.poly("x", arc(z, r, r + 0.028, r + 0.018, a0, a1, 10), 0, wide, color)


def cycle(it: E, zr: float, zf: float, rr: float, rf: float, bb: tuple[float, float], seat: tuple[float, float], low: tuple[float, float], top: tuple[float, float],
          tyre: float = 0.035, back: float = 0.24, frame: str = "paint", lift: float = 0.0, wide: float = 0.3) -> None:
    """The parts every bicycle has: wheels, fork, stays, seat tube, saddle, bars, cranks. Points are (z, y).

    `low` and `top` are the ends of the head tube, `back` is how far the grips come back."""
    spoked_wheel(it, 0, zr, rr, tyre)
    spoked_wheel(it, 0, zf, rf, tyre)
    dz, dy = top[0] - low[0], top[1] - low[1]
    for s in (-1, 1):
        it.beam((s * 0.045, rr, zr), (s * 0.03, bb[1], bb[0]), 0.018, frame)  # chain stay
        it.beam((s * 0.045, rr, zr), (s * 0.02, seat[1] - 0.12, seat[0] + 0.03), 0.015, frame)  # seat stay
        it.tube([(low[0], low[1]), (low[0] + (zf - low[0]) * 0.55, rf + (low[1] - rf) * 0.35), (zf, rf)], 0.022, s * 0.042, 0.016, frame)
    it.box(0, low[0], 0.1, 0.03, low[1] - 0.012, 0.024, frame)
    it.beam((0, low[1] - 0.01, low[0]), (0, top[1], top[0]), 0.04, frame)
    it.beam((0, bb[1], bb[0]), (0, seat[1] - 0.09, seat[0] + 0.022), 0.034, frame)
    it.beam((0, seat[1] - 0.1, seat[0] + 0.024), (0, seat[1], seat[0]), 0.026, STEEL)
    # saddle
    it.poly("y", [(-0.09, seat[0] - 0.12), (0.09, seat[0] - 0.12), (0.095, seat[0] - 0.05), (0.03, seat[0] + 0.04), (0.02, seat[0] + 0.15), (-0.02, seat[0] + 0.15), (-0.03, seat[0] + 0.04), (-0.095, seat[0] - 0.05)], seat[1], 0.045, "#3b2a20")
    # stem and bars
    k = 0.07 / math.hypot(dz, dy)
    sz, sy = top[0] + dz * k, top[1] + dy * k + lift
    it.beam((0, top[1] - 0.01, top[0]), (0, sy, sz), 0.026, STEEL)
    it.cylx(0, sz, 0.2, 0.024, sy, STEEL)
    for s in (-1, 1):
        it.beam((s * 0.09, sy, sz), (s * wide, sy + 0.02, sz - back * 0.35), 0.022, STEEL)
        it.beam((s * wide, sy + 0.02, sz - back * 0.33), (s * (wide + 0.01), sy, sz - back), 0.03, IRON)
    # cranks and pedals
    it.cylx(0.05, bb[0], 0.012, 0.17, bb[1], STEEL_DARK)
    it.cylx(0, bb[0], 0.16, 0.045, bb[1], STEEL_DARK)
    for s in (-1, 1):
        it.beam((s * 0.075, bb[1], bb[0]), (s * 0.075, bb[1] - s * 0.1, bb[0] + s * 0.13), 0.018, STEEL, 0.012)
        it.box(s * 0.12, bb[0] + s * 0.13, 0.09, 0.07, bb[1] - s * 0.1 - 0.011, 0.022, IRON)


def head_lamp(it: E, z: float, y: float) -> None:
    it.cylz(0, z, 0.07, 0.075, y, STEEL)
    it.cylz(0, z + 0.037, 0.01, 0.062, y, "#fff3cf")


def bike_done(it: E, tags: list[str], paint: str, roles: dict[str, set[str]], half: float, length: float, **meta) -> E:
    it.plan = [*it.plan, ("line", 0, -length / 2, 0, length / 2), ("line", -half, length * 0.2, half, length * 0.2), ("rect", 0, -length * 0.16, 0.15, 0.24, True)]
    return done(it, ["bike", *tags], roles, None, room=CYCLE, vehicle=True, colors={"paint": paint}, **meta)


def dutch_bike() -> E:
    it = E("bicycle_dutch_grandmother", "Dutch grandmother bicycle", "vehicle")
    zr, zf, r = -0.57, 0.6, 0.355
    bb, seat, low, top = (-0.1, 0.3), (-0.31, 0.9), (0.4, 0.76), (0.33, 0.98)
    cycle(it, zr, zf, r, r, bb, seat, low, top, tyre=0.042, back=0.34, lift=0.09, wide=0.28)
    # the two bent tubes of the low step-through frame
    it.tube([low, (0.3, 0.56), (0.14, 0.39), (0.0, 0.31), (-0.1, 0.3)], 0.036, 0, 0.034, "paint")
    it.tube([(0.38, 0.85), (0.27, 0.66), (0.11, 0.5), (-0.04, 0.44), (-0.15, 0.45)], 0.03, 0, 0.03, "paint")
    guard(it, zr, r, 8, 200, 0.06, "paint")
    guard(it, zf, r, 35, 200, 0.06, "paint")
    # closed chain case and the coat guard over the back wheel
    it.poly("x", arc(-0.1, 0.3, 0.1, 0, -90, 90, 8)[:9] + arc(zr, r, 0.065, 0, 90, 270, 8)[:9], 0.062, 0.03, "#1d2024")
    for s in (-1, 1):
        it.poly("x", [(zr + 0.02, r), *arc(zr, r, r + 0.012, 0, 20, 130, 8)[:9]], s * 0.034 + (0.006 if s > 0 else 0), 0.004, "#1d2024")
        it.beam((s * 0.06, r, zr), (s * 0.06, 0.79, zr - 0.06), 0.012, IRON)
    # carrier with a strap, lamps, lock, stand
    it.box(0, zr - 0.03, 0.15, 0.4, 0.785, 0.016, IRON)
    for s in (-1, 1):
        it.box(s * 0.082, zr - 0.03, 0.012, 0.43, 0.782, 0.024, IRON)
    it.box(0, zr - 0.02, 0.05, 0.36, 0.801, 0.006, "#7a4a2b")
    head_lamp(it, 0.47, 0.83)
    it.beam((0, 0.83, 0.38), (0, 0.83, 0.45), 0.016, STEEL)
    it.box(0, zr - r - 0.028, 0.045, 0.035, 0.42, 0.05, "#c0201f")
    it.beam((-0.02, 0.3, -0.12), (-0.1, 0.006, -0.2), 0.014, STEEL)
    return bike_done(it, ["omafiets", "step-through", "city bike", "holland", "upright"], "#23272c", {}, 0.3, 1.95)


def cargo_box() -> E:
    it = E("cargo_bike_box_front", "Cargo bike with a box", "vehicle")
    wood, edge = "#c08d57", "#8f6238"
    zr, rr, zf, rf = -0.98, 0.33, 1.02, 0.25
    bb, seat = (-0.56, 0.3), (-0.76, 0.9)
    # back half as on every bicycle; its fork ends in the steering rod under the box
    spoked_wheel(it, 0, zr, rr, 0.045)
    spoked_wheel(it, 0, zf, rf, 0.05)
    for s in (-1, 1):
        it.beam((s * 0.045, rr, zr), (s * 0.03, bb[1], bb[0]), 0.02, "paint")
        it.beam((s * 0.045, rr, zr), (s * 0.02, seat[1] - 0.12, seat[0] + 0.03), 0.016, "paint")
        it.beam((s * 0.05, 0.6, 0.9), (s * 0.05, rf, zf), 0.024, "paint")
        it.beam((s * 0.28, 1.08, -0.36), (s * 0.29, 1.06, -0.55), 0.032, IRON)
        it.beam((0, 1.06, -0.31), (s * 0.285, 1.08, -0.38), 0.022, STEEL)
        it.beam((s * 0.075, 0.3, -0.56), (s * 0.075, 0.3 - s * 0.1, -0.56 + s * 0.13), 0.018, STEEL, 0.012)
        it.box(s * 0.12, -0.56 + s * 0.13, 0.09, 0.07, 0.289 - s * 0.1, 0.022, IRON)
    it.box(0, 0.9, 0.12, 0.034, 0.585, 0.03, "paint")
    it.beam((0, bb[1], bb[0]), (0, 0.8, -0.738), 0.036, "paint")
    it.beam((0, 0.79, -0.735), (0, 0.9, -0.76), 0.026, STEEL)
    it.poly("y", [(-0.09, -0.88), (0.09, -0.88), (0.095, -0.81), (0.03, -0.72), (0.02, -0.61), (-0.02, -0.61), (-0.03, -0.72), (-0.095, -0.81)], 0.9, 0.05, "#3b2a20")
    it.tube([(-0.56, 0.3), (-0.4, 0.2), (0.3, 0.19), (0.72, 0.21), (0.8, 0.4), (0.87, 0.62)], 0.05, 0, 0.05, "paint")
    it.beam((0, 0.22, -0.2), (0, 1.0, -0.3), 0.036, "paint")
    it.beam((0, 0.42, -0.62), (0, 0.72, -0.265), 0.034, "paint")
    it.beam((0, 0.98, -0.297), (0, 1.075, -0.312), 0.026, STEEL)
    it.beam((0.05, 0.14, -0.2), (0.05, 0.24, 1.0), 0.014, STEEL)
    it.cylx(0.05, bb[0], 0.012, 0.18, bb[1], STEEL_DARK)
    it.cylx(0, bb[0], 0.16, 0.045, bb[1], STEEL_DARK)
    guard(it, zr, rr, 10, 190, 0.065, "paint")
    # the timber box: raked ends, a bench and two belts
    y0, y1 = 0.235, 0.72
    it.box(0, 0.29, 0.5, 0.8, y0 - 0.012, 0.022, edge)
    for s in (-1, 1):
        it.poly("x", [(-0.1, y0), (0.68, y0), (0.8, 0.64), (0.78, y1 - 0.06), (0.1, y1), (-0.14, y1 + 0.02)], s * 0.29, 0.018, wood)
        it.tube([(-0.145, y1 + 0.025), (0.1, y1 + 0.005), (0.785, y1 - 0.055)], 0.024, s * 0.29, 0.03, edge)
        it.box(s * 0.12, -0.075, 0.03, 0.02, 0.5, 0.2, IRON)
    it.beam((0, y0, 0.67), (0, y1 - 0.06, 0.785), 0.018, wood, 0.562)
    it.beam((0, y0, -0.095), (0, y1 + 0.02, -0.13), 0.018, wood, 0.562)
    it.box(0, 0.03, 0.56, 0.26, 0.45, 0.02, edge)
    it.rbox(0, 0.03, 0.52, 0.24, 0.47, 0.05, "#5b6f7a", r=0.4)
    head_lamp(it, 0.93, 0.68)
    it.box(0, 0.9, 0.02, 0.05, 0.6, 0.09, STEEL_DARK)
    for s in (-1, 1):  # the wide stand
        it.beam((s * 0.05, 0.19, 0.12), (s * 0.24, 0.012, 0.06), 0.022, STEEL_DARK)
    it.plan = [("rect", 0, 0.33, 0.6, 0.9, False)]
    return bike_done(it, ["bakfiets", "family bike", "kids in front", "freight", "school run"], "#2f5d73", {"wood": {wood, edge}, "cushion": {"#5b6f7a"}}, 0.3, 2.6)


def cargo_longtail() -> E:
    it = E("cargo_bike_longtail", "Cargo bike, long tail", "vehicle")
    zr, zf, r = -0.78, 0.66, 0.255
    cycle(it, zr, zf, r, r, (-0.05, 0.27), (-0.24, 0.88), (0.48, 0.66), (0.42, 0.88), tyre=0.055, back=0.2, lift=0.12)
    it.tube([(0.47, 0.72), (0.22, 0.5), (0.0, 0.36), (-0.05, 0.27)], 0.06, 0, 0.055, "paint")
    it.cylx(0, zr, 0.075, 0.14, r, IRON)  # hub motor
    # the long carrier: deck, two seat pads, hoop rail and foot boards
    deck = 0.66
    for s in (-1, 1):
        it.tube([(-0.2, 0.52), (-0.4, deck), (-1.12, deck)], 0.026, s * 0.09, 0.026, "paint")
        it.beam((s * 0.09, deck, -0.98), (s * 0.05, r, zr), 0.02, "paint")
        it.box(s * 0.165, -0.5, 0.16, 0.8, 0.25, 0.022, "#33373d")
        it.box(s * 0.115, -0.72, 0.012, 0.56, 0.262, 0.39, "#46525c")  # skirt that keeps feet off the wheel
        it.beam((s * 0.13, deck, -0.38), (s * 0.18, deck + 0.24, -0.4), 0.02, STEEL)
        it.beam((s * 0.13, deck, -1.1), (s * 0.18, deck + 0.24, -1.09), 0.02, STEEL)
        it.box(s * 0.18, -0.745, 0.022, 0.71, deck + 0.235, 0.022, STEEL)
    it.box(0, -1.09, 0.38, 0.022, deck + 0.235, 0.022, STEEL)
    it.box(0, -0.75, 0.24, 0.76, deck + 0.012, 0.018, IRON)
    for z in (-0.57, -0.92):
        it.rbox(0, z, 0.22, 0.31, deck + 0.03, 0.055, "#8a5a3c", r=0.4)
    head_lamp(it, 0.5, 0.77)
    guard(it, zf, r, 40, 170, 0.075, "paint")
    for s in (-1, 1):
        it.beam((s * 0.03, 0.27, -0.09), (s * 0.19, 0.01, -0.16), 0.02, STEEL_DARK)
    it.plan = [("rect", 0, -0.75, 0.36, 0.76, False)]
    return bike_done(it, ["e-bike", "family bike", "two kids behind", "mid tail", "electric"], "#c9622f", {"cushion": {"#8a5a3c"}}, 0.3, 2.05, electric=True)


def child_seat_bike() -> E:
    it = E("bicycle_child_seat", "Bicycle with child seat", "vehicle")
    zr, zf, r = -0.54, 0.56, 0.35
    seat_c, pad = "#46505a", "#d8a03c"
    bb, seat, low, top = (-0.1, 0.29), (-0.27, 0.92), (0.38, 0.75), (0.33, 0.93)
    cycle(it, zr, zf, r, r, bb, seat, low, top, tyre=0.038, back=0.16, lift=0.05)
    it.beam((0, 0.79, 0.37), (0, 0.62, -0.19), 0.034, "paint")
    it.beam((0, 0.74, 0.38), (0, 0.3, -0.09), 0.04, "paint")
    guard(it, zr, r, 20, 200, 0.055, IRON)
    guard(it, zf, r, 40, 170, 0.055, IRON)
    # the seat on its two spring bars: tub, high back with wings, belts and foot rests
    for s in (-1, 1):
        it.tube([(-0.2, 0.6), (-0.3, 0.8), (-0.5, 0.834), (-0.7, 0.834)], 0.014, s * 0.024, 0.014, STEEL)
        it.poly("x", [(-0.36, 0.86), (-0.34, 0.95), (-0.52, 1.02), (-0.6, 1.1), (-0.62, 1.42), (-0.7, 1.45), (-0.75, 1.36), (-0.7, 0.92), (-0.64, 0.84), (-0.4, 0.83)], s * 0.165, 0.022, seat_c)
        it.poly("x", [(-0.38, 0.92), (-0.31, 0.9), (-0.26, 0.6), (-0.2, 0.56), (-0.2, 0.52), (-0.34, 0.52), (-0.37, 0.62)], s * 0.19, 0.03, seat_c)
        it.beam((s * 0.05, 0.905, -0.46), (s * 0.055, 1.27, -0.668), 0.01, IRON, 0.028)
    it.box(0, -0.52, 0.31, 0.28, 0.838, 0.04, seat_c)
    it.beam((0, 0.86, -0.665), (0, 1.43, -0.725), 0.03, seat_c, 0.31)
    it.rbox(0, -0.5, 0.27, 0.27, 0.872, 0.035, pad, r=0.4)
    it.beam((0, 0.91, -0.638), (0, 1.38, -0.692), 0.03, pad, 0.25)
    it.box(0, -0.45, 0.05, 0.03, 0.9, 0.045, "#c0201f")
    head_lamp(it, 0.45, 0.82)
    it.beam((0, 0.82, 0.36), (0, 0.82, 0.43), 0.016, STEEL)
    it.box(0, zr - r - 0.025, 0.045, 0.02, 0.44, 0.05, "#c0201f")
    it.beam((-0.02, 0.29, -0.12), (-0.13, 0.007, -0.2), 0.014, STEEL)
    it.plan = [("rect", 0, -0.55, 0.33, 0.4, False)]
    return bike_done(it, ["toddler seat", "family", "kindergarten", "trekking bike", "baby seat"], "#3f7f74", {"accent": {seat_c}, "cushion": {pad}}, 0.3, 1.85)


def parking_arch() -> E:
    it = E("bicycle_parking_arch", "Bicycle parking arch", "outdoor")
    steel, half, h, k = "#a9afb5", 0.4, 0.82, 0.22
    for x in (-0.75, 0, 0.75):
        for s in (-1, 1):
            it.post(x, s * half, 0.05, 0.012, h - k - 0.01, steel)
            it.post(x, s * half, 0.15, 0, 0.014, STEEL_DARK)
            for a in (45, 225):
                it.post(x + 0.055 * math.cos(math.radians(a)), s * half + 0.055 * math.sin(math.radians(a)), 0.016, 0.013, 0.01, STEEL)
            it.poly("x", arc(s * (half - k + 0.0), h - k, k + 0.025, k - 0.025, 90 if s > 0 else 90, 0 if s > 0 else 180, 9), x, 0.049, steel)
            it.post(x, s * half, 0.054, 0.5, 0.05, "#e8c23a" if s > 0 else WHITE)
        it.cylz(x, 0, 2 * (half - k) + 0.01, 0.05, h, steel)
        it.cylz(x, 0, 2 * half, 0.036, 0.36, steel)
    # a round blue sign with a small bicycle on the first arch
    z = 0.44
    it.cylz(-0.75, z, 0.012, 0.24, 0.6, "#2b63b5")
    for s in (-1, 1):
        ring(it, "z", z + 0.008, -0.75 + s * 0.052, 0.575, 0.036, 0.028, 0.004, WHITE)
    it.poly("z", [(-0.806, 0.571), (-0.75, 0.571), (-0.71, 0.628), (-0.72, 0.64), (-0.7, 0.655), (-0.73, 0.655), (-0.725, 0.632), (-0.77, 0.632), (-0.765, 0.65), (-0.79, 0.65), (-0.782, 0.622)], z + 0.008, 0.004, WHITE)
    it.box(-0.75, 0.425, 0.05, 0.03, 0.55, 0.1, steel)
    it.plan = [("rect", x, 0, 0.05, 0.85, True) for x in (-0.75, 0, 0.75)]
    return done(it, ["cycle stand", "sheffield stand", "bike rack", "hoops", "street", "lock up"], {"metal": {steel}}, room=["garden", "porch", "garage"])


def moped() -> E:
    it = E("moped_pedal_classic", "Moped with pedals", "vehicle")
    zr, zf, r = -0.56, 0.6, 0.29
    seat_c, cream = "#26241f", "#efe6d0"
    for z in (zr, zf):
        spoked_wheel(it, 0, z, r, 0.058, hub=0.12)
        it.cylx(0, z, 0.08, 0.12, r, STEEL)
    guard(it, zr, r + 0.012, 20, 200, 0.1, "paint")
    guard(it, zf, r + 0.012, 30, 180, 0.1, "paint")
    for s in (-1, 1):
        it.beam((s * 0.065, r, zf), (s * 0.065, 0.92, 0.34), 0.036, cream)
        it.beam((s * 0.07, r, zr), (s * 0.07, 0.3, -0.05), 0.032, "paint")
        it.beam((s * 0.075, r + 0.02, zr), (s * 0.075, 0.68, zr + 0.06), 0.034, STEEL)
        it.beam((s * 0.1, 0.99, 0.32), (s * 0.31, 1.03, 0.24), 0.024, STEEL)
        it.cylx(s * 0.345, 0.232, 0.11, 0.036, 1.03, IRON)
        it.beam((s * 0.115, 0.24, -0.02), (s * 0.115, 0.24 - s * 0.09, -0.02 + s * 0.11), 0.02, STEEL, 0.012)
        it.box(s * 0.16, -0.02 + s * 0.11, 0.09, 0.07, 0.228 - s * 0.09, 0.024, IRON)
    it.box(0, 0.345, 0.17, 0.05, 0.87, 0.05, cream)
    it.cylx(0, 0.322, 0.22, 0.026, 0.99, STEEL)
    it.beam((0, 0.89, 0.345), (0, 1.0, 0.318), 0.04, STEEL)
    # the pressed frame with its tank, engine with fins and side covers
    it.p("shell", 0, 0.045, 0.17, 0.62, 0.5, 0.36, "paint", side=[[0, 0.1, 0.45], [0.2, 0.0, 0.5], [0.55, 0.15, 0.78], [0.85, 0.5, 1], [1, 0.7, 0.98]], plan=[[0, 0.8], [0.4, 1], [0.8, 0.8], [1, 0.4]], round=0.4)
    it.rbox(0, -0.38, 0.17, 0.4, 0.46, 0.21, "paint", r=0.35)
    for s in (-1, 1):
        it.rbox(s * 0.07, 0.06, 0.06, 0.24, 0.6, 0.1, cream, r=0.45)
    it.rbox(0, -0.02, 0.2, 0.24, 0.17, 0.16, STEEL_DARK, r=0.3)
    it.cylx(0, -0.02, 0.25, 0.05, 0.24, STEEL_DARK)
    for i in range(4):
        it.box(0, 0.075 + 0.0 * i, 0.15, 0.13, 0.33 + 0.035 * i, 0.018, STEEL)
    it.box(0, 0.075, 0.1, 0.09, 0.3, 0.24, STEEL_DARK)
    it.beam((0.1, 0.34, 0.14), (0.1, 0.2, 0.06), 0.03, STEEL)
    it.cylz(0.12, -0.36, 0.66, 0.05, 0.2, STEEL)
    # saddle, carrier, lamps
    it.rbox(0, -0.27, 0.24, 0.34, 0.72, 0.1, seat_c, r=0.45)
    it.post(0, -0.27, 0.05, 0.62, 0.11, STEEL)
    it.box(0, -0.64, 0.2, 0.34, 0.735, 0.016, STEEL)
    it.box(0, -0.72, 0.03, 0.03, 0.6, 0.14, STEEL)
    it.cylz(0, 0.43, 0.13, 0.15, 0.88, "paint")
    it.cylz(0, 0.498, 0.014, 0.13, 0.88, "#fff3cf")
    it.box(0, -0.845, 0.09, 0.03, 0.5, 0.06, "#c0201f")
    it.beam((-0.09, 0.2, -0.05), (-0.16, 0.01, -0.12), 0.02, STEEL_DARK)
    it.plan = [("line", -0.4, 0.23, 0.4, 0.23), ("rect", 0, -0.27, 0.24, 0.34, True), ("rect", 0, 0, 0.17, 1.7, False)]
    return done(it, ["mofa", "50cc", "vintage", "motorised bicycle", "brommer", "cyclomoteur"], {"cushion": {seat_c}, "accent": {cream}}, {"accent": "second", "cushion": "seat"}, room=CYCLE, vehicle=True, colors={"paint": "#7fa7a0"})


def microcar() -> E:
    it = E("microcar_two_seat", "Microcar", "vehicle")
    L, w = 2.44, 1.36
    r = 0.265
    for z in (-0.82, 0.82):
        for s in (-1, 1):
            it.cylx(s * 0.6, z, 0.15, 2 * r, r, RUBBER)
            it.cylx(s * 0.672, z, 0.014, 0.34, r, STEEL)
            it.cylx(s * 0.678, z, 0.014, 0.09, r, IRON)
    it.p("shell", 0, 0, w, L, 0.2, 0.7, "paint", side=[[0, 0.18, 0.86], [0.04, 0.02, 0.97], [0.3, 0, 1], [0.7, 0, 0.98], [0.93, 0.03, 0.78], [1, 0.2, 0.62]], plan=[[0, 0.86], [0.1, 1], [0.88, 1], [1, 0.84]], round=0.24)
    for z in (-0.82, 0.82):
        for s in (-1, 1):
            it.poly("x", arc(z, r, 0.34, 0.27, 0, 180, 10), s * 0.669, 0.03, "#2c2f33")
    # glasshouse with pillars and a flat roof
    it.p("shell", 0, -0.14, 1.27, 1.94, 0.84, 0.64, "glass", side=[[0, 0, 0.75], [0.07, 0, 0.98], [0.62, 0, 1], [0.8, 0, 0.6], [1, 0, 0.06]], plan=[[0, 0.92], [0.15, 1], [0.8, 0.97], [1, 0.88]], round=0.16, taper=0.84)
    it.p("shell", 0, -0.42, 1.12, 1.3, 1.43, 0.09, "paint", side=[[0, 0, 0.6], [0.1, 0.1, 0.95], [0.6, 0.15, 1], [1, 0.05, 0.6]], plan=[[0, 0.9], [0.15, 1], [0.85, 1], [1, 0.92]], round=0.4)
    for s in (-1, 1):
        it.loft(s * 0.6, 0.83, 0.05, 0.05, 0.86, 0.6, "paint", tx=s * 0.515, tz=0.22)
        it.loft(s * 0.632, -0.36, 0.022, 0.09, 0.86, 0.6, "paint", tx=s * 0.536, tz=-0.38)
        it.loft(s * 0.58, -1.05, 0.06, 0.09, 0.86, 0.6, "paint", tx=s * 0.505, tz=-0.97)
        # door line, handle, mirror, lamps
        it.box(s * 0.681, -0.36, 0.006, 0.012, 0.32, 0.54, "#2c2f33")
        it.box(s * 0.681, 0.46, 0.006, 0.012, 0.42, 0.46, "#2c2f33")
        it.box(s * 0.684, -0.25, 0.014, 0.12, 0.74, 0.028, IRON)
        it.rbox(s * 0.67, 0.62, 0.17, 0.07, 0.85, 0.09, "paint", r=0.4)
        it.cylz(s * 0.42, 1.18, 0.1, 0.18, 0.53, "#2c2f33")
        it.cylz(s * 0.42, 1.232, 0.014, 0.15, 0.53, "#fff3cf")
        it.box(s * 0.47, -1.216, 0.09, 0.03, 0.56, 0.14, "#b3141b")
        it.rbox(s * 0.27, -0.28, 0.4, 0.14, 0.62, 0.52, "#33373d", r=0.35)
    it.rbox(0, 1.17, 1.06, 0.12, 0.25, 0.14, "#2c2f33", r=0.4)
    it.rbox(0, -1.17, 1.08, 0.12, 0.25, 0.14, "#2c2f33", r=0.4)
    it.box(0, 1.226, 0.36, 0.012, 0.4, 0.09, WHITE)
    it.box(0, 1.224, 0.5, 0.012, 0.545, 0.022, "#2c2f33")
    it.cylz(0.3, 0.42, 0.03, 0.32, 0.92, IRON)
    it.plan = [("rect", 0, 0, w, L, False), ("rect", 0, -0.42, 1.12, 1.3, True), ("line", -0.6, 0.83, 0.6, 0.83)]
    return done(it, ["quadricycle", "city car", "small ev", "licence-free car", "voiturette", "two seats"], {}, None, room=["garage", "garden", "carport"], vehicle=True, electric=True, colors={"paint": "#8fb3a8"})


def camper_van() -> E:
    it = E("camper_van_compact", "Compact camper van", "vehicle")
    L, w, h, y0 = 4.9, 1.88, 1.9, 0.26
    r = 0.34
    second, dark = "#efeadd", "#22262b"
    for z in (-1.5, 1.52):
        for s in (-1, 1):
            it.cylx(s * 0.83, z, 0.22, 2 * r, r, RUBBER)
            it.cylx(s * 0.937, z, 0.016, 0.44, r, STEEL)
            it.poly("x", arc(z, r, 0.43, 0.345, 0, 180, 11), s * 0.932, 0.03, "#2c2f33")
    H = h - y0
    side = [(0.0, 0.06, 0.86), (0.02, 0.01, 0.97), (0.1, 0, 1.0), (0.69, 0, 1.0), (0.73, 0, 0.965), (0.8, 0, 0.75), (0.865, 0, 0.52), (0.95, 0.0, 0.43), (0.985, 0.03, 0.35), (1.0, 0.1, 0.26)]
    taper = 0.9

    def half(y: float) -> float:  # the body's half width at a height
        return w / 2 * (1 - (1 - taper) * (y - y0) / H)

    it.p("shell", 0, 0, w, L, y0, H, "paint", side=[list(p) for p in side], plan=[[0, 0.95], [0.04, 1], [0.9, 1], [0.97, 0.95], [1, 0.84]], round=0.1, taper=taper)
    # the light upper half as a band, and the windows proud of it
    b0, b1 = 1.06, 1.12
    it.p("shell", 0, -0.32, 2 * half(b0) + 0.012, 4.1, b0, b1 - b0, second, side=[[0, 0, 1], [1, 0, 1]], round=0.02, taper=0.995)
    y1, y2 = 1.15, 1.62
    for s in (-1, 1):
        for z0, z1 in ((-2.2, -1.28), (-1.2, -0.12), (-0.04, 0.86)):
            z, d = (z0 + z1) / 2, z1 - z0
            it.loft(s * (half(y1) + 0.002), z, 0.024, d, y1, y2 - y1, dark, tx=s * (half(y2) + 0.002), tz=z - (0.1 if z1 > 0.8 else 0), td=d - (0.2 if z1 > 0.8 else 0))
        it.box(s * (half(0.75) + 0.002), -0.08, 0.02, 0.012, 0.4, 0.66, "#2c2f33")
        it.box(s * (half(0.75) + 0.002), 1.0, 0.02, 0.012, 0.55, 0.5, "#2c2f33")
        it.box(s * (half(0.98) + 0.01), 0.06, 0.022, 0.17, 0.96, 0.035, IRON)
        it.rbox(s * (half(1.2) + 0.05), 1.02, 0.13, 0.1, 1.16, 0.2, "paint", r=0.4)
        it.cylz(s * 0.62, 2.4, 0.13, 0.19, 0.62, STEEL)
        it.cylz(s * 0.62, 2.467, 0.014, 0.16, 0.62, "#fff3cf")
        it.box(s * 0.8, -2.43, 0.12, 0.05, 0.75, 0.3, "#b3141b")
    it.beam((0, 1.14, 1.835), (0, 1.8, 1.17), 0.034, dark, 1.5)
    it.rbox(0, 2.38, 1.62, 0.16, 0.3, 0.17, "#2c2f33", r=0.3)
    it.rbox(0, -2.4, 1.7, 0.14, 0.32, 0.17, "#2c2f33", r=0.3)
    it.box(0, 2.45, 0.7, 0.012, 0.57, 0.05, "#2c2f33")
    it.box(0, 2.47, 0.46, 0.012, 0.35, 0.1, WHITE)
    # the lifted sleeping roof with its canvas
    it.poly("x", [(-1.95, h - 0.02), (0.78, h - 0.02), (0.8, h + 0.6), (-1.9, h + 0.12)], 0, 1.24, "#c9bb9a")
    it.beam((0, h + 0.13, -1.98), (0, h + 0.665, 0.93), 0.09, "paint", 1.42)
    for s in (-1, 1):
        it.poly("x", [(-0.5, h + 0.15), (0.45, h + 0.15), (0.45, h + 0.42), (-0.1, h + 0.32)], s * 0.622, 0.006, dark)
    # the awning on the side towards the door
    it.cylz(half(1.72) + 0.03, -0.55, 2.7, 0.1, 1.72, second)
    it.plan = [("rect", 0, 0, w, L, False), ("rect", 0, -0.52, 1.42, 2.9, False), ("line", -0.75, 1.75, 0.75, 1.75)]
    return done(it, ["motorhome", "pop-up roof", "holiday van", "campervan", "van life", "sleeping roof"], {"accent": {second}, "fabric": {"#c9bb9a"}}, {"accent": "second"}, room=["garage", "garden", "carport"], vehicle=True, colors={"paint": "#4d7c8a"})


# ------------------------------------------------------------------------------------------------- seats and tables


def beer_table() -> E:
    it = E("beer_table_benches", "Beer table and benches", "outdoor")
    wood, edge, green = "#d08a3e", "#a9692a", "#3c5a45"
    for z, wide, y in ((0, 0.5, 0.75), (-0.6, 0.25, 0.46), (0.6, 0.25, 0.46)):
        n = 3 if wide > 0.3 else 1
        for i in range(n):
            it.box(0, z + (i - (n - 1) / 2) * wide / n, 2.2, wide / n - 0.006, y, 0.028, wood)
        for s in (-1, 1):
            it.box(s * 0.85, z, 0.09, wide - 0.05, y - 0.022, 0.022, edge)
            # folding steel legs: a U with a cross bar and a brace to the middle
            x = s * 0.85
            for q in (-1, 1):
                it.beam((x, 0.003, z + q * (wide / 2 + 0.02)), (x, y - 0.02, z + q * (wide / 2 - 0.05)), 0.026, green)
            it.box(x, z, 0.022, wide - 0.04, y * 0.42, 0.024, green)
            it.beam((x, y * 0.42 + 0.01, z), (x - s * 0.3, y - 0.012, z), 0.018, green, 0.03)
    for x, z in ((-0.35, 0.08), (0.42, -0.1)):  # two mugs of beer
        it.post(x, z, 0.09, 0.778, 0.12, "#e2a02c")
        it.lathe(x, z, 0.1, 0.1, 0.895, 0.035, "#fbf6e6", [[0.9, 0], [1, 0.5], [0.7, 1], [0, 1]])
        it.poly("z", arc(x + 0.045, 0.838, 0.04, 0.028, -90, 90, 7), z, 0.014, "#e8c98a")
    it.plan = [("rect", 0, 0, 2.2, 0.5, True), ("rect", 0, -0.6, 2.2, 0.25, True), ("rect", 0, 0.6, 2.2, 0.25, True)]
    return done(it, ["beer garden", "folding table", "festival", "biergarten", "party", "trestle"], {"wood": {wood, edge}, "metal": {green}}, {"wood": "top", "metal": "legs"}, room=YARD)


def strandkorb() -> E:
    it = E("strandkorb_beach_chair", "Strandkorb beach chair", "outdoor")
    white, weave, blue, light = "#f1efe8", "#cdb78e", "#2f5f96", "#eef0ec"
    # base with drawers for the foot rests
    it.box(0, 0.03, 1.2, 0.74, 0.03, 0.36, white)
    for s in (-1, 1):
        it.box(s * 0.56, 0.02, 0.07, 0.8, 0, 0.04, OAK_DARK)
        it.box(s * 0.29, 0.402, 0.5, 0.014, 0.08, 0.2, weave)
        it.sphere(s * 0.29, 0.412, 0.04, 0.03, 0.17, 0.04, IRON)
    # one foot rest is pulled out
    it.box(0.29, 0.58, 0.46, 0.34, 0.22, 0.03, white)
    it.rbox(0.29, 0.58, 0.44, 0.33, 0.25, 0.06, blue, r=0.4)
    for s in (-1, 1):
        it.box(0.29 + s * 0.2, 0.72, 0.035, 0.035, 0, 0.23, white)
    # the wicker shell: side walls, back and hood, leaning back
    side = [(0.36, 0.38), (0.38, 0.75), (0.2, 0.85), (0.12, 1.1), (0.16, 1.45), (0.1, 1.58), (-0.1, 1.64), (-0.34, 1.56), (-0.44, 1.3), (-0.42, 0.8), (-0.33, 0.38)]
    for s in (-1, 1):
        it.poly("x", side, s * 0.585, 0.05, weave)
        it.poly("x", [(0.33, 0.44), (0.345, 0.72), (0.17, 0.8), (0.08, 1.1), (0.115, 1.42), (0.07, 1.53), (-0.1, 1.585), (-0.29, 1.52), (-0.385, 1.3), (-0.365, 0.8), (-0.29, 0.44)], s * 0.558, 0.012, blue)
        it.box(s * 0.62, 0.16, 0.03, 0.44, 0.74, 0.03, OAK_DARK)
        it.tube([(-0.12, 1.12), (-0.02, 1.18), (0.05, 1.12)], 0.022, s * 0.622, 0.02, IRON)
        for y in (0.55, 0.95, 1.25):
            it.box(s * 0.6125, -0.13 if y > 0.8 else -0.04, 0.012, 0.46 if y > 0.8 else 0.68, y, 0.02, white)
    it.tube([(-0.335, 0.38), (-0.43, 0.8), (-0.445, 1.3), (-0.34, 1.57), (-0.1, 1.65), (0.1, 1.59), (0.165, 1.45)], 0.035, 0, 1.13, weave)
    it.tube([(-0.30, 0.44), (-0.4, 0.8), (-0.415, 1.3), (-0.32, 1.54), (-0.1, 1.62), (0.09, 1.565), (0.14, 1.45)], 0.02, 0, 1.1, light)
    # striped cushions
    it.rbox(0, 0.06, 1.09, 0.6, 0.39, 0.12, light, r=0.3)
    it.beam((0, 0.5, -0.24), (0, 1.2, -0.35), 0.1, light, 1.08)
    for i in range(5):
        x = -0.44 + 0.22 * i
        it.box(x, 0.065, 0.09, 0.59, 0.415, 0.0975, blue)
        it.beam((x, 0.5, -0.237), (x, 1.197, -0.347), 0.104, blue, 0.09)
    # awning over the front edge
    it.beam((0, 1.47, 0.16), (0, 1.3, 0.33), 0.014, blue, 1.13)
    for i in range(3):
        it.beam((-0.38 + 0.38 * i, 1.474, 0.16), (-0.38 + 0.38 * i, 1.304, 0.33), 0.018, light, 0.19)
    it.plan = [("rect", 0, -0.02, 1.22, 0.82, False), ("rect", 0, 0.06, 1.09, 0.6, True), ("rect", 0.29, 0.58, 0.46, 0.34, False)]
    return done(it, ["wicker beach basket", "baltic", "north sea", "hooded seat", "two-seater", "striped"], {"wood": {weave}, "fabric": {blue}, "white": {white}}, {"wood": "second", "white": "main"}, room=YARD)


def cafe_set() -> E:
    it = E("cafe_table_rattan_chairs", "Café table and rattan chairs", "outdoor")
    green, cream, cane = "#2f6b52", "#efe8d6", "#c19a5f"
    it.lathe(0, 0, 0.62, 0.62, 0.715, 0.028, "#e6e4df", [[0.97, 0], [1, 0.4], [1, 0.8], [0.98, 1], [0, 1]])
    it.lathe(0, 0, 0.636, 0.636, 0.717, 0.018, BRASS, [[1, 0], [1, 1], [0.96, 1], [0.96, 0]])
    it.lathe(0, 0, 0.09, 0.09, 0.05, 0.67, IRON, [[1, 0], [0.7, 0.05], [0.5, 0.2], [0.7, 0.5], [0.5, 0.8], [1, 1], [0, 1]])
    for a in (45, 135, 225, 315):
        c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
        it.beam((0.02 * c, 0.1, 0.02 * s), (0.26 * c, 0.016, 0.26 * s), 0.032, IRON)
    it.lathe(0.12, 0.08, 0.075, 0.075, 0.743, 0.055, WHITE, [[0.6, 0], [1, 0.9], [0.95, 1], [0.8, 0.8], [0, 0.8]])
    it.post(0.12, 0.08, 0.12, 0.7425, 0.008, WHITE)
    for side in (-1, 1):  # both chairs look at the table
        m = lambda x, side=side: side * x  # noqa: E731
        x0 = 0.68
        it.lathe(m(x0), 0, 0.43, 0.43, 0.44, 0.03, cane, [[0.94, 0], [1, 0.5], [0.94, 1], [0, 1]])
        it.poly("y", star(m(x0), 0, 0.17, 0.1, 8), 0.469, 0.003, green)
        it.lathe(m(x0), 0, 0.12, 0.12, 0.4695, 0.004, cream, [[1, 0], [1, 1], [0, 1]])
        for s in (-1, 1):
            it.beam((m(x0 - 0.18), 0.003, s * 0.17), (m(x0 - 0.13), 0.445, s * 0.14), 0.026, cane)
            it.beam((m(x0 + 0.22), 0.003, s * 0.15), (m(x0 + 0.155), 0.45, s * 0.14), 0.026, cane)
            it.beam((m(x0 + 0.155), 0.44, s * 0.15), (m(x0 + 0.24), 0.82, s * 0.17), 0.026, cane)
        # the woven back: a leaning panel in checks under a round top rail
        it.beam((m(x0 + 0.178), 0.54, 0), (m(x0 + 0.235), 0.795, 0), 0.012, cream, 0.32)
        for k in range(3):
            t = 0.17 + 0.33 * k
            x, y = x0 + 0.178 + 0.057 * t, 0.54 + 0.255 * t
            it.beam((m(x - 0.0065), y - 0.03, 0), (m(x + 0.0065), y + 0.03, 0), 0.019, green, 0.318)
        it.beam((m(x0 + 0.232), 0.79, 0), (m(x0 + 0.244), 0.845, 0), 0.028, cane, 0.38)
        ring(it, "y", 0.2, m(x0 + 0.015), 0, 0.238, 0.218, 0.016, cane)
    it.plan = [("circle", 0, 0, 0.31), ("circle", -0.68, 0, 0.21), ("circle", 0.68, 0, 0.21), ("line", -0.92, -0.18, -0.92, 0.18), ("line", 0.92, -0.18, 0.92, 0.18)]
    return done(it, ["bistro", "paris", "terrace chairs", "woven", "coffee", "brasserie"], {"accent": {green}, "wood": {cane}, "white": {cream}}, {"accent": "second", "white": "fabric"}, room=["terrace", "balcony", "garden", "conservatory"])


# ------------------------------------------------------------------------------------------------- huts, tubs and fires


def gable(it: E, half: float, eave: float, top: float, z0: float, z1: float, color: str, t: float = 0.07, over: float = 0.18, ridge: str | None = None) -> None:
    """Two roof slabs with the ridge along the depth."""
    slope = (top - eave) / half
    for s in (-1, 1):
        it.beam((0, top + 0.05, (z0 + z1) / 2), (s * (half + over), eave - slope * over + 0.05, (z0 + z1) / 2), t, color, z1 - z0)
    it.box(0, (z0 + z1) / 2, 0.16, z1 - z0 + 0.02, top + 0.045, 0.06, ridge or color)


def grill_hut() -> E:
    it = E("grill_hut_round", "Grill hut", "outdoor")
    R = 1.55
    it.lathe(0, 0, 2 * R + 0.16, 2 * R + 0.16, 0, 0.1, STONE_DARK, [[1, 0], [1, 1], [0, 1]], rot=15)
    for i in range(6):  # courses of logs
        it.lathe(0, 0, 2 * R, 2 * R, 0.1 + 0.265 * i, 0.265, LOG if i % 2 else "#a87245", [[0.985, 0], [1, 0.3], [1, 0.7], [0.985, 1], [0, 1]], rot=15)
    y = 1.69
    roof = [[0.93, 0], [1, 0.0], [1, 0.03], [0.5, 0.52], [0.15, 0.88], [0, 0.88]]
    it.lathe(0, 0, 2 * R + 0.62, 2 * R + 0.62, y - 0.12, 1.36, FELT, roof, rot=15)
    for k, q in enumerate((0.82, 0.58, 0.34)):
        yy = y - 0.12 + 1.36 * (0.03 + (1 - q) * 0.98)
        it.lathe(0, 0, (2 * R + 0.62) * q + 0.05, (2 * R + 0.62) * q + 0.05, yy - 0.02 - 0.01 * k, 0.045, "#4d5157", [[1, 0], [0.98, 1], [0, 1]], rot=15)
    it.lathe(0, 0, 0.62, 0.62, 2.72, 0.24, FELT, [[0.7, 0], [0.7, 0.45], [1, 0.5], [0.35, 1], [0, 1]], rot=15)
    it.post(0, 0, 0.2, 2.9, 0.42, STEEL_DARK)
    it.lathe(0, 0, 0.36, 0.36, 3.3, 0.12, STEEL_DARK, [[1, 0], [0.2, 1], [0, 1]])
    # door in the front, a window beside it (turned on their own facets)
    f = R * math.cos(math.radians(15))
    it.box(0, f + 0.005, 0.76, 0.05, 0.1, 1.5, LOG_DARK)
    for i in range(4):
        it.box(-0.24 + 0.16 * i, f + 0.028, 0.15, 0.03, 0.14, 1.42, PINE)
    it.box(0, f + 0.046, 0.34, 0.012, 1.02, 0.36, LOG_DARK)
    it.box(0, f + 0.05, 0.28, 0.012, 1.05, 0.3, "#ffd68a", bind={"slot": "fire", "kind": "glow", "flicker": True})
    it.box(0, f + 0.056, 0.025, 0.012, 1.05, 0.3, LOG_DARK)
    for yy in (0.32, 1.42):
        it.box(-0.12, f + 0.046, 0.38, 0.012, yy, 0.04, IRON)
    it.box(0.26, f + 0.056, 0.03, 0.03, 0.74, 0.16, IRON)
    it.box(0, f + 0.25, 0.9, 0.42, 0, 0.09, STONE)
    for a in (30, 150):
        c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
        for d, wd, hh, y0, col, kw in ((0.012, 0.62, 0.56, 0.86, LOG_DARK, {}), (0.028, 0.5, 0.44, 0.92, "#ffd68a", {"bind": {"slot": "fire", "kind": "glow", "flicker": True}}), (0.04, 0.03, 0.44, 0.92, LOG_DARK, {}), (0.042, 0.5, 0.03, 1.125, LOG_DARK, {})):
            it.box((f + d) * c, (f + d) * s, 0.03, wd, y0, hh, col, rot=a, **kw)
    for i in range(7):  # firewood by the wall
        it.cylz(0.62 + 0.13 * (i % 4) + (0.065 if i > 3 else 0), 1.52, 0.34, 0.13, 0.066 + (0.112 if i > 3 else 0), BARK if i % 3 else LOG_DARK)
    it.plan = [("circle", 0, 0, R + 0.31), ("circle", 0, 0, R), ("circle", 0, 0, 0.3), ("line", -0.38, f, 0.38, f)]
    return done(it, ["kota", "barbecue hut", "finnish", "log cabin", "garden house", "bbq"], {"wood": {LOG, "#a87245", PINE}, "accent": {FELT}}, {"accent": "top"}, room=["garden"], light="garden", slots=[FIRE])


def timber_sauna() -> E:
    it = E("sauna_timber_stove", "Timber sauna with a stove", "outdoor")
    w, zb, zf, zp, eave, top = 2.4, -1.35, 0.75, 1.55, 2.0, 2.62
    hw = w / 2
    it.box(0, (zb + zp) / 2, w + 0.1, zp - zb, 0, 0.14, "#7d6a58")
    for i in range(4):
        it.box(0, zf + 0.12 + 0.2 * i, w + 0.06, 0.185, 0.14, 0.025, PINE_DARK)
    it.box(0, zb + 0.03, w, 0.06, 0.14, eave - 0.14, LOG)
    it.box(-hw + 0.03, (zb + zf) / 2, 0.06, zf - zb, 0.14, eave - 0.14, LOG)
    it.box(hw - 0.03, (zb + zf) / 2, 0.06, zf - zb, 0.14, eave - 0.14, LOG)
    # front: a wide glass door between log walls
    it.box(-0.86, zf - 0.03, 0.68, 0.06, 0.14, eave - 0.14, LOG)
    it.box(0.86, zf - 0.03, 0.68, 0.06, 0.14, eave - 0.14, LOG)
    for z in (zb + 0.03, zf - 0.03):
        it.poly("z", [(-hw, eave), (hw, eave), (0, top)], z, 0.06, LOG)
    for i in range(7):  # log courses
        y = 0.38 + 0.25 * i
        for s in (-1, 1):
            it.box(s * 0.86, zf + 0.003, 0.7, 0.014, y, 0.014, LOG_DARK)
        it.box(hw + 0.003, (zb + zf) / 2, 0.014, zf - zb - 0.02, y, 0.014, LOG_DARK)
    it.box(0, zf - 0.03, 1.04, 0.09, eave - 0.06, 0.07, LOG_DARK)
    for s in (-1, 1):
        it.box(s * 0.49, zf - 0.03, 0.07, 0.09, 0.14, eave - 0.2, LOG_DARK)
        it.box(s * (hw - 0.02), zp - 0.09, 0.1, 0.1, 0.165, eave - 0.18, LOG_DARK)
    it.box(0, zf - 0.03, 0.9, 0.016, 0.16, eave - 0.24, "glass")
    it.box(0.36, zf - 0.004, 0.035, 0.05, 0.95, 0.32, PINE)
    # inside: two benches and the stove with its stones
    it.box(0, zb + 0.34, w - 0.14, 0.55, 0.95, 0.05, PINE)
    it.box(0, zb + 0.82, w - 0.119, 0.45, 0.5, 0.05, PINE)
    it.box(0.16, 0.25, 0.48, 0.46, 0.14, 0.62, IRON)
    it.box(0.16, 0.484, 0.3, 0.014, 0.26, 0.24, EMBER, bind={"slot": "fire", "kind": "glow", "flicker": True})
    for x, z, r in ((0.05, 0.36, 0.17), (0.2, 0.4, 0.18), (0.31, 0.3, 0.16), (0.1, 0.2, 0.18)):
        it.sphere(x, z, r, r, 0.74, r * 0.75, STONE_DARK)
    it.post(0.16, 0.12, 0.13, 0.75, 2.35, IRON)
    it.lathe(0.16, 0.12, 0.3, 0.3, 3.06, 0.12, IRON, [[1, 0], [0.25, 1], [0, 1]])
    gable(it, hw, eave, top, zb - 0.15, zp + 0.12, FELT, 0.08, 0.2)
    for s in (-1, 1):  # barge boards
        it.beam((0, top + 0.03, zp + 0.13), (s * (hw + 0.2), eave - 0.055, zp + 0.13), 0.12, PINE, 0.024)
    # bucket and birch whisk on the porch
    it.lathe(-0.85, 1.2, 0.28, 0.28, 0.165, 0.26, PINE, [[0.8, 0], [1, 1], [0.9, 1], [0.8, 0.7], [0, 0.7]])
    it.poly("z", arc(-0.85, 0.41, 0.135, 0.12, 0, 180, 8), 1.2, 0.014, LOG_DARK)
    it.plan = [("rect", 0, (zb + zp) / 2, w, zp - zb, False), ("rect", 0, (zb + zf) / 2, w, zf - zb, True), ("line", 0, zb, 0, zp)]
    return done(it, ["finnish", "log cabin", "wellness", "wood-burning", "spa", "lakeside"], {"wood": {LOG, PINE}, "accent": {FELT}}, {"accent": "top"}, room=["garden"], slots=[{"id": "fire", "kind": "glow", "name": {"en": "Stove"}}])


def ice_bath() -> E:
    it = E("ice_bath_tub", "Ice bath tub", "outdoor")
    c, dark = "#d5dadd", "#3b4249"
    it.lathe(0, 0, 0.86, 0.86, 0, 0.76, "#a8744a", [[0.88, 0], [0.96, 0.4], [1, 1], [0.93, 1], [0.9, 0.85], [0, 0.85]])
    for y, k in ((0.1, 0.9), (0.62, 0.99)):
        it.lathe(0, 0, 0.86 * k + 0.02, 0.86 * k + 0.02, y, 0.05, dark, [[0.99, 0], [1, 1], [0.95, 1], [0.95, 0]])
    it.lathe(0, 0, 0.8, 0.8, 0.64, 0.05, "#9ed3e6", [[1, 0], [1, 1], [0, 1]])
    for i in range(9):  # floating ice
        a, r = 2.4 * i, 0.1 + 0.022 * i
        s = 0.075 + 0.02 * (i % 3)
        it.rbox(r * math.cos(a), r * math.sin(a), s, s * 0.85, 0.668, 0.045 + 0.012 * (i % 3), "#eef8fb", r=0.25, rot=37 * i % 90)
    # a thermometer over the rim, steps, and the chiller with its hoses
    it.box(0.12, 0.41, 0.045, 0.02, 0.62, 0.2, WHITE)
    it.box(0.12, 0.4215, 0.01, 0.004, 0.655, 0.11, "#d23a34")
    for y, z in ((0.2, 0.78), (0.4, 0.56)):
        it.box(-0.0, z, 0.5, 0.24, y, 0.035, PINE)
    for s in (-1, 1):
        it.poly("x", [(0.88, 0), (0.88, 0.2), (0.67, 0.2), (0.67, 0.4), (0.45, 0.4), (0.45, 0)], s * 0.23, 0.03, PINE_DARK)
    it.rbox(0.78, -0.05, 0.36, 0.42, 0.03, 0.44, c, r=0.12)
    for s in (-1, 1):
        it.box(0.78 + s * 0.13, -0.05, 0.05, 0.38, 0, 0.035, dark)
    ring(it, "z", 0.165, 0.78, 0.24, 0.13, 0.11, 0.014, dark)
    it.poly("z", star(0.78, 0.24, 0.115, 0.025, 6), 0.163, 0.01, dark)
    it.box(0.78, 0.1625, 0.13, 0.006, 0.4, 0.035, IRON)
    it.cylz(0.88, 0.162, 0.008, 0.016, 0.418, "#41c46b", bind={"slot": "chiller", "kind": "blink"})
    for y in (0.14, 0.3):
        it.cylx(0.51, -0.05, 0.22, 0.045, y, dark)
    ring(it, "y", 0.745, 0, 0, 0.44, 0.385, 0.022, dark)
    it.plan = [("circle", 0, 0, 0.43), ("rect", 0.78, -0.05, 0.36, 0.42, True), ("rect", 0, 0.67, 0.5, 0.45, False)]
    return done(it, ["cold plunge", "barrel", "chiller", "recovery", "cold water", "wellness"], {"wood": {"#a8744a", PINE}, "body": {c}}, {"body": "case"}, room=["garden", "terrace", "gym"], electric=True,
                slots=[{"id": "chiller", "kind": "status", "name": {"en": "Chiller"}}])


def fired_tub() -> E:
    it = E("hot_tub_wood_fired", "Wood-fired hot tub", "outdoor")
    stave, dark = "#b07c4c", "#8a5c35"
    R, h = 0.95, 1.0
    n = 16
    it.lathe(0, 0, 2 * R - 0.06, 2 * R - 0.06, 0.06, h - 0.16, dark, [[1, 0], [1, 1], [0, 1]])
    for i in range(n):  # staves
        a = 360 / n * i
        c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
        it.box((R - 0.025) * c, (R - 0.025) * s, 0.05, 2 * math.pi * R / n - 0.012, 0, h, stave if i % 2 else "#a97546", rot=a)
    for y in (0.16, 0.76):
        ring(it, "y", y, 0, 0, R + 0.022, R - 0.02, 0.04, STEEL_DARK)
    ring(it, "y", h, 0, 0, R + 0.05, R - 0.09, 0.035, dark)
    it.lathe(0, 0, 2 * R - 0.09, 2 * R - 0.09, h - 0.13, 0.055, WATER, [[1, 0], [1, 1], [0, 1]])
    # the stove stands beside it, its two pipes lead in
    x = 1.36
    it.cylz(x, 0.0, 0.8, 0.5, 0.42, IRON)
    it.cylz(x, 0.405, 0.03, 0.4, 0.42, STEEL_DARK)
    it.box(x, 0.424, 0.2, 0.012, 0.34, 0.12, EMBER, bind={"slot": "fire", "kind": "glow", "flicker": True})
    for i in range(3):
        it.box(x - 0.06 + 0.06 * i, 0.4275, 0.014, 0.012, 0.34, 0.12, IRON)
    it.box(x + 0.15, 0.44, 0.03, 0.03, 0.36, 0.1, STEEL)
    for z in (-0.28, 0.28):
        it.box(x, z, 0.4, 0.05, 0, 0.24, IRON)
    it.post(x, -0.22, 0.15, 0.62, 1.7, STEEL)
    it.lathe(x, -0.22, 0.3, 0.3, 2.3, 0.12, STEEL_DARK, [[1, 0], [0.25, 1], [0, 1]])
    for y in (0.3, 0.55):
        it.cylx(1.03, 0, 0.26, 0.09, y, STEEL_DARK)
    # steps with a rail
    for k, (y, z) in enumerate(((0.24, 1.42), (0.48, 1.18))):
        it.box(-0.25, z, 0.66, 0.26, y, 0.04, PINE_DARK if k else PINE)
    for s in (-1, 1):
        it.poly("x", [(1.54, 0), (1.54, 0.24), (1.3, 0.24), (1.3, 0.48), (1.0, 0.48), (1.0, 0)], -0.25 + s * 0.3, 0.035, dark)
    it.plan = [("circle", 0, 0, R), ("circle", 0, 0, R - 0.1), ("rect", x, 0, 0.5, 0.8, True), ("rect", -0.25, 1.28, 0.66, 0.5, False)]
    return done(it, ["badestamp", "bath barrel", "outdoor bath", "scandinavian", "stove", "spa"], {"wood": {stave, "#a97546", dark, PINE, PINE_DARK}, "metal": {STEEL_DARK}}, room=YARD, slots=[FIRE])


def torch_log() -> E:
    it = E("swedish_torch_log", "Swedish torch log", "outdoor")
    R, h = 0.15, 0.62
    n = 6
    for i in range(n):  # sawn wedges with a gap for the fire
        a0, a1 = 360 / n * i + 7, 360 / n * (i + 1) - 7
        m = math.radians((a0 + a1) / 2)
        px, pz = 0.035 * math.cos(m), 0.035 * math.sin(m)
        rim = [(R * math.cos(math.radians(a0 + (a1 - a0) * k / 4)), R * math.sin(math.radians(a0 + (a1 - a0) * k / 4))) for k in range(5)]
        rim2 = [(q * 0.88, s * 0.88) for q, s in rim]
        it.poly("y", [(px, pz), *rim], 0, h - 0.004, BARK)
        it.poly("y", [(px * 1.15, pz * 1.15), *rim2], h - 0.01, 0.014, "#2f2620" if i % 2 else "#4a372a")
    it.lathe(0, 0, 0.13, 0.13, 0.12, h - 0.16, EMBER, [[0.3, 0], [0.8, 0.3], [1, 1], [0, 1]], bind={"slot": "fire", "kind": "glow", "flicker": True})
    for a in range(0, 360, 60):  # the glow in the cuts
        c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
        it.box(0.075 * c, 0.075 * s, 0.13, 0.012, 0.2, h - 0.24, EMBER, rot=a, bind={"slot": "fire", "kind": "glow", "flicker": True})
    for x, z, w, fh, col in ((0, 0, 0.13, 0.36, "#ffb648"), (0.06, 0.03, 0.09, 0.24, "#ff8a2a"), (-0.055, 0.035, 0.09, 0.27, "#ff8a2a"), (0.0, -0.06, 0.09, 0.22, "#ffb648"), (0.0, 0.03, 0.06, 0.2, "#ffe39a")):
        it.flame(x, z, w, h - 0.02, fh, col)
    for a in (30, 200, 300):
        c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
        it.lathe(0.2 * c, 0.2 * s, 0.1, 0.08, 0, 0.05, STONE_DARK, [[0.8, 0], [1, 0.4], [0.6, 1], [0, 1]])
    it.plan = [("circle", 0, 0, R), *[("line", 0, 0, R * math.cos(math.radians(a)), R * math.sin(math.radians(a))) for a in range(0, 360, 60)]]
    return done(it, ["swedish candle", "tree torch", "fire log", "winter party", "campfire"], {}, None, room=YARD, light="garden", slots=[FIRE])


def hut_trough() -> E:
    it = E("mountain_hut_trough", "Mountain hut trough", "outdoor")
    wood, inner = "#8c6a4a", "#6b4d33"
    L = 2.0
    # a halved, hollowed log: half-round outside, its ends left whole
    line = arc(0, 0.62, 0.3, 0.225, 180, 360, 11)
    it.poly("x", [(z, y) for z, y in line], 0, L - 0.3, wood)
    for s in (-1, 1):
        it.poly("x", arc(0, 0.62, 0.3, 0, 180, 360, 11)[:12], s * (L / 2 - 0.09), 0.18, wood)
        it.poly("x", arc(0, 0.62, 0.255, 0, 184, 356, 11)[:12], s * (L / 2 + 0.004), 0.012, "#c7a377")
        it.poly("x", arc(0, 0.62, 0.12, 0, 184, 356, 9)[:10], s * (L / 2 + 0.01), 0.012, inner)
        for q in (-1, 1):  # crossed legs
            it.beam((s * 0.62, 0.006, q * 0.26), (s * 0.62, 0.5, q * 0.2), 0.08, inner)
        it.box(s * 0.62, 0, 0.085, 0.46, 0.27, 0.075, inner)
    it.box(0, 0, L - 0.35, 0.42, 0.54, 0.02, WATER)
    # the spring post with its spout and the running water
    it.post(-0.35, -0.42, 0.17, 0, 1.25, BARK)
    it.lathe(-0.35, -0.42, 0.2, 0.2, 1.24, 0.09, inner, [[1, 0], [0.9, 0.3], [0, 1]])
    it.beam((-0.35, 1.0, -0.4), (-0.35, 0.94, -0.02), 0.055, wood)
    it.beam((-0.35, 1.02, -0.36), (-0.35, 0.965, -0.02), 0.02, WATER, 0.026)
    it.tube([(-0.03, 0.96), (0.015, 0.93), (0.03, 0.86), (0.035, 0.55)], 0.022, -0.35, 0.024, "#a9d8ea")
    it.lathe(-0.35, 0.035, 0.22, 0.22, 0.558, 0.008, "#d8eef5", [[1, 0], [0.7, 1], [0, 1]])
    # an iron dipper on the post, stones and grass at the foot
    it.box(-0.262, -0.4, 0.012, 0.02, 0.55, 0.3, IRON)
    it.lathe(-0.225, -0.4, 0.1, 0.1, 0.52, 0.06, STEEL_DARK, [[0.6, 0], [1, 1], [0.9, 1], [0, 0.3]])
    for x, z, a, b in ((-0.62, -0.42, 0.24, 0.16), (-0.12, -0.5, 0.2, 0.13), (-0.4, -0.2, 0.22, 0.09), (0.25, 0.3, 0.16, 0.08)):
        it.lathe(x, z, a, a * 0.8, 0, b, STONE if a > 0.2 else STONE_DARK, [[0.85, 0], [1, 0.35], [0.7, 0.85], [0, 1]])
    it.leaves(0.05, -0.38, 0, 0.3, 0.14, 7, (LEAF, LEAF_LIGHT), "trough")
    it.plan = [("rect", 0, 0, L, 0.6, False), ("rect", 0, 0, L - 0.35, 0.42, True), ("circle", -0.35, -0.42, 0.085)]
    return done(it, ["alpine fountain", "log trough", "spring water", "cattle trough", "chalet", "spout"], {"wood": {wood, inner}}, room=["garden"])


def grit_box() -> E:
    it = E("snow_shovel_grit_box", "Snow shovel and grit box", "outdoor")
    yellow, dark = "#e2b52f", "#c2961f"
    it.loft(0, 0, 0.72, 0.44, 0.04, 0.5, yellow, tw=0.86, td=0.56)
    for s in (-1, 1):
        it.box(s * 0.28, 0, 0.1, 0.42, 0, 0.045, IRON)
        it.beam((s * 0.27, 0.1, 0.228), (s * 0.3, 0.5, 0.276), 0.012, dark, 0.012)
    it.box(0, 0.0, 0.9, 0.6, 0.53, 0.04, dark)
    it.loft(0, 0, 0.88, 0.58, 0.57, 0.12, yellow, tz=-0.1, tw=0.82, td=0.34)
    it.box(0, 0.302, 0.16, 0.02, 0.535, 0.045, IRON)
    it.poly("z", star(0, 0.33, 0.1, 0.022, 6), 0.262, 0.01, WHITE)
    it.poly("z", star(0, 0.33, 0.06, 0.03, 6, 60), 0.264, 0.012, WHITE)
    # the wide shovel leans on the right, a broom beside it
    x = 0.68
    it.beam((x, 0.38, 0.06), (x, 1.32, -0.22), 0.034, PINE)
    it.beam((x, 1.31, -0.217), (x, 1.36, -0.232), 0.04, IRON, 0.16)
    it.tube([(0.24, 0.012), (0.16, 0.03), (0.11, 0.14), (0.07, 0.4)], 0.014, x, 0.5, "#3c78b4")
    it.beam((x, 0.02, 0.24), (x, 0.012, 0.27), 0.012, STEEL, 0.5)
    for s in (-1, 1):
        it.tube([(0.25, 0.02), (0.19, 0.045), (0.14, 0.15), (0.09, 0.4)], 0.03, x + s * 0.245, 0.014, "#2f639a")
    for q in (-0.12, 0, 0.12):
        it.beam((x + q, 0.12, 0.128), (x + q, 0.38, 0.087), 0.02, "#2f639a", 0.016)
    it.box(x, -0.205, 0.5, 0.03, 1.2, 0.03, PINE_DARK)
    for s in (-1, 1):
        it.box(x + s * 0.24, -0.235, 0.035, 0.035, 0, 1.235, PINE_DARK)
    # heaped snow
    for px, pz, a, b in ((0.05, 0.42, 0.5, 0.1), (-0.32, 0.36, 0.4, 0.08), (0.98, 0.1, 0.3, 0.12)):
        it.lathe(px, pz, a, a * 0.6, 0, b, "#f4f8fb", [[1, 0], [0.8, 0.5], [0.35, 0.95], [0, 1]])
    it.plan = [("rect", 0, 0, 0.9, 0.6, True), ("rect", x, 0.0, 0.5, 0.5, False)]
    return done(it, ["salt bin", "winter", "road salt", "ice", "clearing", "gritting"], {"body": {yellow, dark}, "accent": {"#3c78b4", "#2f639a"}}, {"body": "main", "accent": "second"}, room=["garden", "porch", "garage"])


def snow_guards() -> E:
    it = E("snow_guards_roof_2m", "Snow guards for a roof", "outdoor")
    tile, tile2, steel = "#8c4a37", "#7c3f2f", "#5c4a42"
    L, a = 2.0, math.radians(35)
    c, s = math.cos(a), math.sin(a)

    def at(u: float, up: float) -> tuple[float, float]:  # u down the slope, `up` off it
        return u * c + up * s, 0.62 - u * s + up * c

    def slab(u0: float, u1: float, up: float, t: float, x: float, wide: float, col: str) -> None:
        (za, ya), (zb, yb) = at(u0, up), at(u1, up)
        it.beam((x, ya, za), (x, yb, zb), t, col, wide)

    slab(0.0, 0.9, -0.03, 0.03, 0, L, PINE_DARK)
    for row in range(3):  # tile courses, each over the one below
        slab(0.0 + 0.3 * row, 0.34 + 0.3 * row if row < 2 else 0.92, 0.012 - 0.004 * row, 0.024, 0, L, tile if row % 2 else tile2)
        for i in range(8):
            if row < 2 or i % 1 == 0:
                slab(0.012 + 0.3 * row, 0.33 + 0.3 * row if row < 2 else 0.915, 0.03 - 0.004 * row, 0.02, -0.875 + 0.25 * i, 0.09, tile2 if row % 2 else tile)
    # four brackets carry a lattice of round bars
    base = 0.62
    for x in (-0.85, -0.285, 0.285, 0.85):
        slab(0.2, base + 0.02, 0.05, 0.012, x + 0.0, 0.035, steel)
        (z0, y0), (z1, y1), (zh, yh) = at(base, 0.05), at(base, 0.3), at(0.36, 0.055)
        it.beam((x, y0, z0), (x, y1, z1), 0.022, steel, 0.02)
        z2, y2 = at(base, 0.2)
        it.beam((x, yh, zh), (x, y2, z2), 0.016, steel, 0.016)
    for up in (0.085, 0.165, 0.245, 0.295):
        z, y = at(base + 0.012, up)
        it.cylx(0, z, L - 0.06, 0.024, y, steel)
    it.plan = [("rect", 0, 0.371, L, 0.794, False), ("line", -0.97, 0.57, 0.97, 0.57), ("line", -0.97, 0.69, 0.97, 0.69)]
    return done(it, ["snow fence", "avalanche", "eaves", "alpine roof", "snow stop", "tiles"], {"metal": {steel}, "body": {tile, tile2}}, {"metal": "main", "body": "top"}, room=["garden"], mount="wall", wall_y=2.6)


def roof_antenna() -> E:
    it = E("roof_antenna_dish", "Roof antenna and dish", "outdoor")
    dishc = "#dfe2e3"
    it.box(0, 0, 0.34, 0.34, 0, 0.012, STEEL_DARK)
    for a in (0, 120, 240):
        c, s = math.cos(math.radians(a + 90)), math.sin(math.radians(a + 90))
        it.beam((0.14 * c, 0.014, 0.14 * s), (0.015 * c, 0.42, 0.015 * s), 0.02, STEEL_DARK)
    it.post(0, 0, 0.045, 0.01, 2.05, STEEL)
    it.lathe(0, 0, 0.055, 0.055, 2.05, 0.03, IRON, [[1, 0], [0.8, 0.8], [0, 1]])
    # the dish: a shallow bowl that looks up to the south, built from thin rings
    y, z, R = 0.98, 0.16, 0.4
    for k, (r, dz) in enumerate(((0.16, 0.0), (0.27, 0.016), (0.35, 0.034), (R, 0.056))):
        if k:
            inner = (0.0, 0.15, 0.255, 0.335)[k]
            ring(it, "z", z + dz, 0, y, r, inner, 0.022, dishc)
        else:
            it.cylz(0, z, 0.022, 2 * r, y, "#d3d7d8")
    ring(it, "z", z + 0.07, 0, y, R + 0.006, R - 0.012, 0.014, STEEL)
    it.box(0, 0.08, 0.12, 0.14, y - 0.07, 0.14, STEEL_DARK)
    it.beam((0, y - 0.38, z + 0.03), (0, y - 0.13, z + 0.46), 0.024, STEEL_DARK)
    for s in (-1, 1):
        it.beam((s * 0.33, y - 0.12, z + 0.06), (0, y - 0.13, z + 0.45), 0.01, STEEL_DARK)
    it.cylz(0, z + 0.47, 0.13, 0.07, y - 0.1, "#eceeee")
    it.cylz(0, z + 0.4, 0.02, 0.085, y - 0.1, IRON)
    # the comb-like antenna above it
    ya = 1.78
    it.box(0.12, 0.034, 1.2, 0.022, ya, 0.022, STEEL)
    it.box(0, 0.024, 0.07, 0.03, ya - 0.025, 0.07, IRON)
    for i in range(10):
        d = 0.52 - 0.022 * i
        it.cylz(-0.32 + 0.115 * i, 0.034, d, 0.009, ya + 0.027, STEEL)
    it.box(-0.2, 0.034, 0.07, 0.05, ya - 0.05, 0.045, IRON)
    for s in (-1, 1):  # reflector at the back
        for k in range(3):
            it.cylz(-0.46 + 0.02 * k, 0.034, 0.5, 0.008, ya + 0.011 + s * (0.05 + 0.055 * k), STEEL)
        it.beam((-0.46, ya + 0.011, 0.034), (-0.418, ya + 0.011 + s * 0.17, 0.034), 0.012, STEEL)
    it.tube([(-0.02, 1.72), (-0.034, 1.2), (-0.03, 0.4), (-0.06, 0.02)], 0.01, 0.018, 0.01, IRON)
    it.plan = [("circle", 0, 0, 0.17), ("line", -0.48, 0.034, 0.72, 0.034), *[("line", -0.32 + 0.23 * i, -0.22, -0.32 + 0.23 * i, 0.28) for i in range(5)], ("rect", 0, 0.2, 0.8, 0.1, True)]
    return done(it, ["satellite dish", "tv aerial", "yagi", "reception", "mast"], {"white": {dishc, "#d3d7d8"}, "metal": {STEEL}}, {"white": "main"}, room=["garden", "balcony"], electric=False, mount="surface")


def allotment_hut() -> E:
    it = E("allotment_hut", "Allotment hut", "outdoor")
    c, trim, dark, roof = "#5f8a6b", "#f2efe4", "#4c7258", "#8c4a37"
    w, zb, zf, zp, eave, top = 2.6, -1.3, 0.5, 1.4, 1.98, 2.6
    hw = w / 2
    it.box(0, 0.05, w + 0.1, zp - zb + 0.05, 0, 0.12, STONE)
    for i in range(4):
        it.box(0, zf + 0.12 + 0.225 * i, w + 0.02, 0.21, 0.12, 0.025, OAK_DARK)
    it.box(0, (zb + zf) / 2, w, zf - zb, 0.12, eave - 0.12, c)
    for z in (zf - 0.03, zb + 0.03):
        it.poly("z", [(-hw, eave), (hw, eave), (0, top)], z, 0.06, c)
    for i in range(6):
        it.box(-1.08 + 0.432 * i, zf + 0.004, 0.022, 0.014, 0.13, eave - 0.14, dark)
        it.box(hw + 0.004, zb + 0.15 + 0.3 * i, 0.014, 0.022, 0.13, eave - 0.14, dark)
    # door with a heart, window with shutters and a flower box
    it.box(-0.62, zf + 0.012, 0.86, 0.034, 0.145, 1.78, trim)
    it.box(-0.62, zf + 0.026, 0.74, 0.034, 0.15, 1.7, dark)
    it.poly("z", heart(-0.62, 1.5, 0.2, 0.19), zf + 0.046, 0.012, trim)
    it.box(-0.34, zf + 0.05, 0.025, 0.03, 0.95, 0.13, BRASS)
    it.box(0.55, zf + 0.012, 0.66, 0.034, 0.93, 0.72, trim)
    it.box(0.55, zf + 0.026, 0.56, 0.02, 0.98, 0.62, "#a9c3c9")
    it.box(0.55, zf + 0.034, 0.03, 0.02, 0.98, 0.62, trim)
    it.box(0.55, zf + 0.0345, 0.56, 0.018, 1.27, 0.03, trim)
    for s in (-1, 1):
        it.box(0.55 + s * 0.46, zf + 0.018, 0.25, 0.03, 0.93, 0.72, RED)
        it.poly("z", heart(0.55 + s * 0.46, 1.3, 0.1, 0.1), zf + 0.036, 0.01, trim)
        it.box(s * (hw - 0.05), zp - 0.08, 0.09, 0.09, 0.145, eave - 0.16, trim)
        it.box(s * (hw - 0.05), (zf + zp) / 2 - 0.05, 0.05, zp - zf - 0.12, 0.8, 0.05, trim)
        for i in range(3):
            it.box(s * (hw - 0.05), zf + 0.15 + 0.24 * i, 0.03, 0.04, 0.145, 0.66, trim)
    it.box(0.55, zf + 0.12, 0.7, 0.16, 0.76, 0.14, OAK_DARK)
    it.rbox(0.55, zf + 0.12, 0.7, 0.2, 0.87, 0.12, LEAF_DARK, r=0.5)
    for i in range(6):
        it.sphere(0.27 + 0.112 * i, zf + 0.17 + 0.03 * (i % 2), 0.075, 0.07, 0.93 + 0.03 * (i % 2), 0.07, ("#d5282f", "#f0c43c", "#e86b86")[i % 3])
    gable(it, hw, eave, top, zb - 0.12, zp + 0.12, roof, 0.07, 0.2, "#7c3f2f")
    for s in (-1, 1):
        it.beam((0, top + 0.03, zp + 0.13), (s * (hw + 0.2), eave - 0.055, zp + 0.13), 0.11, trim, 0.024)
    it.plan = [("rect", 0, 0.05, w, zp - zb, False), ("rect", 0, (zb + zf) / 2, w, zf - zb, True), ("line", 0, zb - 0.1, 0, zp + 0.1)]
    return done(it, ["summerhouse", "schrebergarten", "garden cabin", "shed with porch", "dacha", "kolonihave"], {"body": {c, dark}, "white": {trim}, "accent": {RED}}, {"body": "main", "white": "trim", "accent": "second"}, room=["garden"])


def oven_house() -> E:
    it = E("bread_pizza_oven_house", "Bread and pizza oven house", "outdoor")
    plaster, brick, tile = "#e6d9bf", "#b0603f", "#a5533a"
    w, d = 1.7, 1.7
    it.box(0, 0, w + 0.12, d + 0.12, 0, 0.08, STONE_DARK)
    # the base with an arch for the wood
    half = [(0.83, 0.08), (0.83, 0.92), (0, 0.92), *[(0.5 * math.sin(math.radians(a)), 0.45 + 0.32 * math.cos(math.radians(a))) for a in range(0, 91, 15)], (0.5, 0.08)]
    for s in (-1, 1):
        it.poly("z", [(s * a, b) for a, b in half], d / 2 - 0.1, 0.2, plaster)
        it.box(s * (w / 2 - 0.12), -0.1, 0.22, d - 0.22, 0.08, 0.84, plaster)
    it.box(0, -d / 2 + 0.06, w - 0.45, 0.1, 0.08, 0.84, plaster)
    for i in range(7):
        it.cylz(-0.36 + 0.18 * (i % 4 if i < 4 else i - 4) + (0.09 if i > 3 else 0) + 0.09, d / 2 - 0.42, 0.7, 0.17, 0.166 + (0.15 if i > 3 else 0), LOG if i % 2 else BARK)
    it.box(0, 0.06, w + 0.1, d + 0.1, 0.92, 0.07, STONE)
    # the chamber: brick front with the glowing mouth
    y0 = 0.99
    front = [(0.7, y0), (0.7, 1.86), (0, 1.86), *[(0.29 * math.sin(math.radians(a)), y0 + 0.14 + 0.24 * math.cos(math.radians(a))) for a in range(0, 91, 15)], (0.29, y0)]
    for s in (-1, 1):
        it.poly("z", [(s * a, b) for a, b in front], 0.52, 0.2, plaster)
    it.box(0, -0.18, 1.4, 1.2, y0, 0.87, plaster)
    for i in range(9):  # brick arch round the mouth
        a = 180 / 9 * (i + 0.5)
        a0, a1 = math.radians(a - 9.2), math.radians(a + 9.2)
        it.poly("z", [(q * math.cos(b), y0 + 0.14 + q * 0.83 * math.sin(b)) for q, b in ((0.285, a0), (0.41, a0), (0.41, a1), (0.285, a1))], 0.63, 0.05, brick if i % 2 else "#9d5236")
    for s in (-1, 1):
        it.box(s * 0.3475, 0.63, 0.125, 0.05, y0, 0.14, brick)
    it.box(0, 0.425, 0.6, 0.012, y0, 0.4, "#201512")
    it.lathe(-0.08, 0.5, 0.36, 0.1, y0 + 0.002, 0.07, EMBER, [[1, 0], [0.7, 0.8], [0, 1]], bind={"slot": "fire", "kind": "glow", "flicker": True})
    for x, fw, fh in ((-0.12, 0.13, 0.24), (0.0, 0.1, 0.17)):
        it.flame(x, 0.5, fw, y0 + 0.03, fh)
    # a tiled roof with the ridge from front to back, and the chimney
    for z in (0.55, -0.72):
        it.poly("z", [(-0.7, 1.86), (0.7, 1.86), (0, 2.26)], z, 0.12, plaster)
    gable(it, 0.7, 1.84, 2.24, -0.86, 0.92, tile, 0.06, 0.2, "#8c4431")
    for s in (-1, 1):
        for i in range(5):
            z = -0.7 + 0.355 * i
            it.beam((s * 0.03, 2.305, z), (s * 0.9, 1.808, z), 0.03, "#b8644a", 0.09)
        it.box(s * 0.66, 0.77, 0.09, 0.09, y0, 0.86, OAK_DARK)
    it.box(0, -0.3, 0.32, 0.32, 1.95, 0.85, plaster)
    it.box(0, -0.3, 0.42, 0.42, 2.8, 0.06, brick)
    it.plan = [("rect", 0, 0, w, d, False), ("rect", 0, 0, 1.8, 1.78, False), ("line", 0, -0.86, 0, 0.92), ("rect", 0, -0.3, 0.32, 0.32, True)]
    return done(it, ["bakehouse", "wood-fired", "masonry oven", "village oven", "forno", "backhaus"], {"body": {plaster}, "accent": {tile, "#b8644a"}}, {"body": "main", "accent": "top"}, room=YARD, light="garden", slots=[FIRE])


def vine_arbour() -> E:
    it = E("vine_arbour_table", "Vine arbour with a table", "outdoor")
    post = "#7a6248"
    for sx in (-1, 1):
        for sz in (-1, 1):
            it.box(sx * 1.25, sz * 0.85, 0.09, 0.09, 0, 2.2, post)
    for sz in (-1, 1):
        it.box(0, sz * 0.85, 2.9, 0.07, 2.2, 0.11, post)
    for i in range(6):
        it.box(-1.25 + 0.5 * i, 0, 0.055, 2.1, 2.311, 0.07, post)
    # two old stems and the roof of leaves
    for sx, z in ((-1, 0.85), (1, -0.85)):
        it.tube([(z * 0.93, 0.006), (z * 0.84, 0.7), (z * 0.92, 1.4), (z * 0.82, 2.3)], 0.07, sx * 1.16, 0.07, BARK)
    def leaf(x: float, z: float, r: float, turn: float) -> list[tuple[float, float]]:
        """A vine leaf: five points, a notch at the stalk."""
        form = ((1.0, 90), (0.55, 60), (0.95, 32), (0.6, 5), (0.8, -30), (0.5, -62), (0.25, -90), (0.5, -118), (0.8, -150), (0.6, 175), (0.95, 148), (0.55, 120))
        return [(x + r * q * math.cos(math.radians(a + turn)), z + r * q * math.sin(math.radians(a + turn))) for q, a in form]

    for k in range(15):
        ix, iz = k % 5, k // 5
        x, z = -1.12 + 0.56 * ix + 0.08 * math.sin(k * 2.3), -0.72 + 0.72 * iz + 0.08 * math.cos(k * 1.7)
        it.poly("y", leaf(x, z, 0.52 + 0.06 * math.sin(k * 3.1), 47 * k), 2.355 + 0.022 * (k * 2 % 5), 0.052, (LEAF, LEAF_DARK, LEAF_LIGHT, LEAF)[k * 3 % 4])
    for i in range(8):  # grapes hang from the rafters
        x, z = -1.25 + 0.5 * (i % 6), (0.93, 0.62, 0.95, 0.6, 0.94, 0.66, 0.1, -0.3)[i]
        if i > 5:
            x += 0.5
        it.lathe(x, z, 0.12, 0.12, 2.06, 0.27, "#5a2f63" if i % 3 else "#9db04a", [[0, 0], [0.45, 0.12], [0.85, 0.45], [1, 0.75], [0.4, 1], [0, 1]])
    for i, (sx, y) in enumerate(((1, 1.25), (1, 1.55), (1, 1.85), (1, 2.08), (-1, 1.7), (-1, 2.05))):  # shoots on the front posts
        it.poly("z", leaf(sx * 1.25 + 0.05 * (-1) ** i, y, 0.15, 180 + 25 * (-1) ** i), 0.899 + 0.002 * i, 0.014, LEAF if i % 2 else LEAF_LIGHT)
    # the table and its two benches
    for z, wd, y, n in ((0, 0.7, 0.72, 3), (-0.56, 0.28, 0.43, 1), (0.56, 0.28, 0.43, 1)):
        for i in range(n):
            it.box(0, z + (i - (n - 1) / 2) * wd / n, 1.7, wd / n - 0.01, y, 0.04, OAK)
        for s in (-1, 1):
            it.box(s * 0.62, z, 0.06, wd - 0.1, 0, y, OAK_DARK)
    it.lathe(-0.2, 0.0, 0.12, 0.12, 0.76, 0.24, "#b0603f", [[0.6, 0], [1, 0.35], [0.55, 0.75], [0.7, 1], [0, 1]])
    it.lathe(0.25, 0.02, 0.3, 0.3, 0.76, 0.08, WHITE, [[0.4, 0], [1, 1], [0.92, 1], [0.4, 0.3], [0, 0.3]])
    it.plan = [("rect", 0, 0, 2.9, 2.1, False), *[("line", -1.25 + 0.5 * i, -1.05, -1.25 + 0.5 * i, 1.05) for i in range(6)], ("rect", 0, 0, 1.7, 0.7, True), ("rect", 0, -0.56, 1.7, 0.28, False), ("rect", 0, 0.56, 1.7, 0.28, False)]
    return done(it, ["pergola", "grapes", "grapevine", "mediterranean", "shade", "long lunch", "trattoria"], {"wood": {post, OAK, OAK_DARK}, "plant": {LEAF, LEAF_DARK, LEAF_LIGHT}}, room=YARD)


OUTSIDE_ALL = (dutch_bike, cargo_box, cargo_longtail, child_seat_bike, parking_arch, beer_table, strandkorb, grill_hut, timber_sauna, ice_bath, fired_tub, torch_log, hut_trough, grit_box, snow_guards, roof_antenna,
               allotment_hut, oven_house, vine_arbour, cafe_set, moped, microcar, camper_van)


def outside_items() -> list[Item]:
    return [make() for make in OUTSIDE_ALL]


# ------------------------------------------------------------------------------------------------- feasts


def candle(it: E, x: float, z: float, y: float, w: float, h: float, color: str, flame: float = 0.032, **kw) -> None:
    it.post(x, z, w, y, h, color)
    it.lathe(x, z, w * 0.72, w * 0.72, y + h - 0.001, flame, "#ffc861", [[0.2, 0], [0.9, 0.25], [1, 0.42], [0.4, 0.78], [0, 1]], **kw)


LIT = {"bind": {"slot": "lights", "kind": "glow"}}
XMAS = ["living", "dining", "hall"]


def window_star() -> E:
    it = E("candle_star_window", "Candle star in a window", "deco")
    wood, dark = "#c79a63", "#9a7142"
    R, q, cy = 0.27, 0.118, 0.27
    outer, inner = star(0, cy, R, q, 5), star(0, cy, R - 0.052, q - 0.026, 5)
    for a, b in ((0, 5), (5, 10)):
        pick = [k % 10 for k in range(a, b + 1)]
        it.poly("z", [outer[k] for k in pick] + [inner[k] for k in pick[::-1]], 0.036, 0.022, wood)
        it.poly("z", [(c * 0.96, cy + (y - cy) * 0.96) for c, y in (outer[k] for k in pick)] + [(c * 1.07, cy + (y - cy) * 1.07) for c, y in (inner[k] for k in pick[::-1])], 0.045, 0.012, "#dcb47e")
    # the shelf inside with its candle, and one on each upper point
    it.box(0, 0.036, 0.19, 0.04, cy - 0.078, 0.012, dark)
    for x, y, h in ((0, cy - 0.066, 0.085), (-0.247, cy + 0.082, 0.05), (0.247, cy + 0.082, 0.05), (0, cy + R - 0.012, 0.05), (-0.058, cy - 0.066, 0.05), (0.058, cy - 0.066, 0.05)):
        it.post(x, 0.036, 0.032, y - 0.001, 0.011, BRASS)
        candle(it, x, 0.036, y + 0.009, 0.017, h, "#f6f1e2", 0.03, **LIT)
    # cord and hook on the glass
    for s in (-1, 1):
        it.beam((s * 0.108, cy + 0.085, 0.036), (0, 0.72, 0.03), 0.004, RED)
    it.cylz(0, 0.006, 0.012, 0.05, 0.72, "#d9e6ea")
    it.cylz(0, 0.022, 0.03, 0.01, 0.72, STEEL)
    it.plan = [("line", -0.27, 0.036, 0.27, 0.036), ("line", 0, 0, 0, 0.036)]
    return done(it, ["christmas", "advent", "window light", "wooden star", "erzgebirge", "xmas"], {"wood": {wood, "#dcb47e", dark}, "accent": {RED}}, {"accent": "second"}, room=XMAS, mount="wall", wall_y=1.2, electric=True, slots=LIGHTS)


def seven_arm() -> E:
    it = E("candle_stand_7_arm", "Seven-arm candle stand", "deco")
    c, dark = "#b8322c", "#8f231f"
    it.box(0, 0, 0.44, 0.075, 0, 0.022, c)
    it.box(0, 0, 0.36, 0.055, 0.022, 0.012, dark)
    for s in (-1, 1):
        it.beam((s * 0.195, 0.03, 0), (s * 0.0, 0.285, 0), 0.02, c, 0.03)
        it.beam((s * 0.075, 0.03, 0), (0, 0.127, 0), 0.014, dark, 0.024)
        it.poly("z", heart(s * 0.05, 0.062, 0.042, 0.042), 0.0155, 0.009, WHITE)
    it.box(0, 0, 0.02, 0.026, 0.03, 0.25, c)
    for i in range(-3, 4):
        x = i * 0.063
        y = 0.285 - abs(i) * 0.0824 + 0.004
        it.post(x, 0, 0.04, y - 0.01 * (i != 0), 0.012, dark)
        it.post(x, 0, 0.03, y + 0.002, 0.018, c)
        candle(it, x, 0, y + 0.018, 0.017, 0.078, "#f8f4e8", 0.034, **LIT)
    it.plan = [("rect", 0, 0, 0.44, 0.075, True), *[("circle", i * 0.063, 0, 0.012) for i in range(-3, 4)]]
    return done(it, ["advent", "christmas", "swedish", "window light", "electric candles", "candelabra"], {"body": {c}, "accent": {dark}}, {"body": "main", "accent": "second"}, room=[*XMAS, "bedroom"], mount="surface", electric=True, slots=LIGHTS)


def lucia_crown() -> E:
    it = E("lucia_crown_candles", "Lucia crown", "deco")
    it.rbox(0, 0, 0.27, 0.27, 0, 0.055, "#9c2b2b", r=0.48)
    R = 0.092
    ring(it, "y", 0.052, 0, 0, R, R - 0.008, 0.03, BRASS)
    for i in range(18):  # lingonberry leaves, up and out of the band
        a = math.radians(20 * i + 6)
        r = R + 0.004
        x, z = r * math.cos(a), r * math.sin(a)
        lean = 0.034 if i % 2 else 0.018
        it.loft(x, z, 0.03, 0.03, 0.056 + 0.006 * (i % 2), 0.05, (LEAF, LEAF_DARK, GREEN)[i % 3], tx=x + lean * math.cos(a), tz=z + lean * math.sin(a), tw=0.007, td=0.007)
    for i in range(7):
        a = math.radians(360 / 7 * i + 20)
        it.sphere((R + 0.024) * math.cos(a), (R + 0.024) * math.sin(a), 0.013, 0.013, 0.066, 0.013, "#cf2a2a")
    for i in range(6):
        a = math.radians(60 * i + 30)
        x, z = (R - 0.004) * math.cos(a), (R - 0.004) * math.sin(a)
        it.lathe(x, z, 0.034, 0.034, 0.078, 0.018, BRASS, [[0.5, 0], [1, 0.8], [1, 1], [0, 1]])
        candle(it, x, z, 0.095, 0.018, 0.085, "#faf6ea", 0.034, **LIT)
    # the red sash hangs over the cushion
    for s in (-1, 1):
        it.tube([(0.088, 0.066), (0.125, 0.058), (0.142, 0.03), (0.15, 0.004)], 0.004, s * 0.017, 0.024, "#d23a34")
    it.plan = [("circle", 0, 0, R), ("rect", 0, 0, 0.27, 0.27, False), *[("circle", 0.088 * math.cos(math.radians(60 * i + 30)), 0.088 * math.sin(math.radians(60 * i + 30)), 0.012) for i in range(6)]]
    return done(it, ["saint lucy", "swedish", "13 december", "candle crown", "christmas", "advent"], {"cushion": {"#9c2b2b"}, "accent": {"#d23a34"}}, {"accent": "second"}, room=XMAS, mount="surface", electric=True, slots=LIGHTS)


def smoking_figure() -> E:
    it = E("smoking_figure_wooden", "Smoking figure", "deco")
    coat, dark, skin, wood = "#3f6b45", "#2b4a30", "#e8bf95", "#b98d5c"
    it.lathe(0, 0, 0.1, 0.1, 0, 0.014, wood, [[0.95, 0], [1, 0.4], [0.93, 1], [0, 1]])
    for s in (-1, 1):
        it.post(s * 0.019, 0, 0.026, 0.014, 0.045, IRON)
        it.sphere(s * 0.019, 0.011, 0.028, 0.045, 0.012, 0.02, IRON)
    it.lathe(0, 0, 0.082, 0.078, 0.054, 0.088, coat, [[0.9, 0], [1, 0.12], [0.86, 0.5], [0.8, 0.8], [0.5, 1], [0, 1]])
    it.lathe(0, 0, 0.084, 0.08, 0.054, 0.01, "#e9dfca", [[0.92, 0], [1, 0.5], [0.95, 1], [0, 1]])
    it.lathe(0, 0, 0.078, 0.074, 0.09, 0.009, "#6b3f24", [[0.98, 0], [1, 0.5], [0.96, 1], [0, 1]])
    it.box(0, 0.0355, 0.012, 0.005, 0.0885, 0.012, BRASS)
    for y in (0.107, 0.122):
        it.sphere(0, 0.031, 0.006, 0.006, y, 0.006, BRASS)
    # head with an open round mouth, beard, nose and a pointed hat
    it.sphere(0, 0, 0.056, 0.056, 0.136, 0.054, skin)
    it.lathe(0, 0.008, 0.052, 0.05, 0.116, 0.034, "#f3efe4", [[0, 0], [0.6, 0.2], [1, 0.75], [0.9, 1], [0, 1]])
    it.cylz(0, 0.031, 0.007, 0.017, 0.153, "#d98b7a")
    it.cylz(0, 0.0325, 0.007, 0.011, 0.153, "#1b1210")
    it.sphere(0, 0.029, 0.011, 0.012, 0.162, 0.01, "#df9f7c")
    for s in (-1, 1):
        it.sphere(s * 0.0115, 0.0235, 0.006, 0.006, 0.17, 0.006, IRON)
    it.lathe(0, 0, 0.082, 0.082, 0.18, 0.008, dark, [[0.96, 0], [1, 0.5], [0.96, 1], [0, 1]])
    it.lathe(0, 0, 0.056, 0.056, 0.187, 0.036, dark, [[1, 0], [0.92, 0.55], [0.6, 0.95], [0, 1]])
    it.lathe(0, 0, 0.058, 0.058, 0.187, 0.007, "#c23b34", [[1, 0], [1, 1], [0, 1]])
    it.loft(0.026, 0.006, 0.006, 0.01, 0.188, 0.046, "#e9e4d6", tx=0.036, tz=-0.008, tw=0.003, td=0.006)
    # arms: the left holds the long pipe, the right a small tree
    for s in (-1, 1):
        it.beam((s * 0.036, 0.132, 0), (s * 0.052, 0.102, 0.012), 0.02, coat)
        it.beam((s * 0.052, 0.104, 0.008), (s * 0.044, 0.108, 0.046), 0.018, coat)
        it.sphere(s * 0.043, 0.052, 0.018, 0.018, 0.1, 0.018, skin)
    it.beam((-0.043, 0.108, 0.053), (-0.006, 0.151, 0.037), 0.005, "#5a3522")
    it.lathe(-0.047, 0.056, 0.02, 0.02, 0.094, 0.026, "#7a4a2b", [[0.5, 0], [1, 0.5], [0.95, 1], [0, 1]])
    it.post(0.043, 0.055, 0.005, 0.066, 0.05, "#5a3522")
    it.lathe(0.043, 0.055, 0.036, 0.036, 0.112, 0.055, LEAF_DARK, [[1, 0], [0.5, 0.42], [0.72, 0.42], [0, 1]])
    # a wisp of smoke from the bowl of the pipe
    it.tube([(0.056, 0.115), (0.061, 0.134), (0.054, 0.152), (0.061, 0.172), (0.057, 0.19)], 0.004, -0.047, 0.004, "#e3e6e8")
    it.plan = [("circle", 0, 0, 0.05), ("circle", 0, 0, 0.041)]
    return done(it, ["rauchermann", "incense", "erzgebirge", "wooden figure", "christmas", "xmas"], {"body": {coat}, "accent": {dark}}, {"body": "main", "accent": "second"}, room=XMAS, mount="surface")


def midsummer_wreath() -> E:
    it = E("wreath_midsummer_flowers", "Midsummer wreath", "deco")
    R, cy = 0.17, 0.3
    ring(it, "z", 0.018, 0, cy, R + 0.014, R - 0.014, 0.036, LEAF_DARK)
    for i in range(20):  # birch leaves, all swept one way round
        a = 18 * i
        m = math.radians(a)
        px, py = R * math.cos(m), cy + R * math.sin(m)
        side = 28 if i % 2 else -28
        t = math.radians(a + 90 + side)
        dx, dy = math.cos(t), math.sin(t)
        r = [(0, 0), (0.028, 0.02), (0.06, 0.017), (0.09, 0), (0.06, -0.017), (0.028, -0.02)]
        off = 0.006 if i % 2 else -0.006
        it.poly("z", [(px + off * math.cos(m) + u * dx - v * dy, py + off * math.sin(m) + u * dy + v * dx) for u, v in r], 0.03 + 0.004 * (i % 3), 0.008, (LEAF, LEAF_LIGHT, "#5f9448")[i % 3])
    k = 0
    for i in range(9):  # daisies
        m = math.radians(40 * i + 12)
        x, y = R * math.cos(m), cy + R * math.sin(m)
        it.poly("z", star(x, y, 0.03, 0.017, 9, 12 * i), 0.043, 0.018, "#faf8f0")
        it.cylz(x, 0.056, 0.01, 0.019, y, "#f0b92f")
    for i in range(9):  # cornflowers, clover and buttercups between them
        m = math.radians(40 * i + 32)
        x, y = (R + 0.012 * (-1) ** i) * math.cos(m), cy + (R + 0.012 * (-1) ** i) * math.sin(m)
        it.poly("z", star(x, y, 0.021, 0.011, 7, 17 * i), 0.0405, 0.019, ("#3f63c4", "#d8689a", "#f2cc3d")[i % 3])
        k += 1
    for s, x1, y1 in ((-1, -0.05, 0.02), (1, 0.035, 0.0), (-1, -0.015, 0.045)):
        it.beam((s * 0.004, cy - R - 0.004, 0.012), (x1, y1, 0.012), 0.016, ("#3f63c4", "#f2cc3d", "#faf8f0")[k % 3], 0.003)
        k += 1
    it.plan = [("rect", 0, 0, 0.4, 0.05, True)]
    return done(it, ["flower crown", "midsommar", "swedish", "wildflowers", "door wreath", "summer"], {"plant": {LEAF, LEAF_LIGHT, LEAF_DARK, "#5f9448"}}, None, room=["hall", "porch", "living"], mount="wall", wall_y=1.3)


def hanging_advent() -> E:
    it = E("advent_wreath_hanging", "Advent wreath, hanging", "deco")
    red = "#b8262b"
    R, y = 0.23, 0.02
    for layer, (dy, out, col) in enumerate(((0.0, 0.0, LEAF_DARK), (0.024, 0.012, "#3f6f38"), (0.048, -0.004, LEAF_DARK))):  # fir: jagged rings, turned against each other
        for h in (0, 180):
            pts = []
            for i in range(12):
                a = math.radians(h + 180 * i / 11 + 14 * layer)
                r = R + 0.045 + out + (0.022 if i % 2 else -0.004)
                pts.append((r * math.cos(a), r * math.sin(a)))
            for i in range(11, -1, -1):
                a = math.radians(h + 180 * i / 11 + 14 * layer)
                r = R - 0.045 - out - (0.018 if i % 2 else -0.004)
                pts.append((r * math.cos(a), r * math.sin(a)))
            it.poly("y", pts, y + dy, 0.03, col)
    for i in range(4):
        a = math.radians(90 * i + 45)
        c, s = math.cos(a), math.sin(a)
        x, z = R * c, R * s
        it.lathe(x, z, 0.07, 0.07, y + 0.07, 0.014, BRASS, [[0.6, 0], [1, 1], [0, 1]])
        it.post(x, z, 0.044, y + 0.08, 0.1, red)
        it.post(x, z, 0.004, y + 0.178, 0.014, IRON)
        it.lathe(x, z, 0.016, 0.016, y + 0.186, 0.032, "#ffb648", [[0.2, 0], [0.9, 0.25], [1, 0.42], [0.4, 0.78], [0, 1]], advent=i + 1)
        b = math.radians(90 * i)
        cb, sb = math.cos(b), math.sin(b)
        q = R
        it.beam((q * cb, y + 0.06, q * sb), (0.008 * cb, 0.8, 0.008 * sb), 0.005, red, 0.022)
        # the ribbon goes round the wreath and ends in a bow
        it.box(q * cb, q * sb, 0.15 if abs(cb) > 0.5 else 0.03, 0.03 if abs(cb) > 0.5 else 0.15, y - 0.004, 0.088, red)
        for t in (-1, 1):
            g = math.radians(90 * i + 14 * t + 22)
            it.sphere((R + 0.02 * t) * math.cos(g), (R + 0.02 * t) * math.sin(g), 0.026, 0.026, y + 0.068, 0.026, "#cf3a34" if t > 0 else "#8a5a38")
    it.sphere(0, 0, 0.034, 0.034, 0.785, 0.034, red)
    it.post(0, 0, 0.006, 0.81, 0.13, BRASS)
    it.lathe(0, 0, 0.05, 0.05, 0.935, 0.015, BRASS, [[0.6, 0], [1, 1], [0, 1]])
    it.plan = [("circle", 0, 0, R + 0.05), ("circle", 0, 0, R - 0.05), *[("circle", R * math.cos(math.radians(90 * i + 45)), R * math.sin(math.radians(90 * i + 45)), 0.025) for i in range(4)]]
    return done(it, ["advent candles", "christmas", "fir", "red ribbon", "ceiling", "xmas"], {"plant": {LEAF_DARK, "#3f6f38"}, "accent": {red}}, {"accent": "second"}, room=["dining", "living", "kitchen", "hall"], mount="ceiling")


def kings_cake() -> E:
    it = E("cake_three_kings", "Three Kings cake", "deco")
    crust, glaze, cream, gold = "#b9722f", "#d99a45", "#f0d79a", "#d9b03c"
    it.lathe(0, 0, 0.36, 0.36, 0, 0.012, WHITE, [[0.7, 0], [1, 0.8], [0.98, 1], [0, 0.7]])
    R = 0.145
    # a slice is out: from 40 to 85 degrees, to the front right
    a0, a1 = 82, 398

    def cut(r: float) -> list[tuple[float, float]]:
        return [(0.0, 0.0), *arc(0, 0, r, 0, a0, a1, 18)[:19]]

    it.poly("y", cut(R), 0.009, 0.014, crust)
    it.poly("y", cut(R - 0.004), 0.023, 0.01, cream)
    it.poly("y", cut(R), 0.033, 0.012, crust)
    it.poly("y", cut(R - 0.012), 0.045, 0.003, glaze)
    for i in range(9):  # scored curves in the glaze
        a = math.radians(100 + 34 * i)
        b = a + 0.5
        it.beam((0.066 * math.cos(a), 0.0482, 0.066 * math.sin(a)), (0.128 * math.cos(b), 0.0482, 0.128 * math.sin(b)), 0.003, "#9c5a22", 0.005)
    # the gold paper crown on top
    r = 0.062
    ring(it, "y", 0.047, 0, 0, r, r - 0.003, 0.034, gold)
    for i in range(10):
        a = 36 * i + 18
        c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
        it.loft(0.0605 * c, 0.0605 * s, 0.003, 0.037, 0.08, 0.034, gold, tw=0.003, td=0.003, rot=a)
        if i % 2 == 0:
            it.sphere(0.063 * c, 0.063 * s, 0.01, 0.01, 0.06, 0.011, ("#c23b34", "#2f63ad")[i // 2 % 2])
    # the slice on the plate's edge, the little king beside it
    m = math.radians(61)
    ox, oz = 0.062 * math.cos(m), 0.062 * math.sin(m)
    for y, h, q, col in ((0.0115, 0.013, 0.112, crust), (0.0245, 0.009, 0.109, cream), (0.0335, 0.011, 0.112, crust), (0.0445, 0.003, 0.104, glaze)):
        it.poly("y", [(ox, oz), *[(ox + q * math.cos(math.radians(b)), oz + q * math.sin(math.radians(b))) for b in (43, 52, 61, 70, 79)]], y, h, col)
    it.lathe(0.158, 0.03, 0.017, 0.017, 0.0105, 0.026, "#f7f4ea", [[1, 0], [0.8, 0.6], [0.4, 1], [0, 1]])
    it.sphere(0.158, 0.03, 0.012, 0.012, 0.034, 0.012, "#e8bf95")
    it.lathe(0.158, 0.03, 0.012, 0.012, 0.0435, 0.006, gold, [[0.9, 0], [1, 1], [0, 0.6]])
    it.plan = [("circle", 0, 0, 0.18), ("circle", 0, 0, 0.145), ("circle", 0, 0, 0.062), ("line", 0, 0, 0.02, 0.143), ("line", 0, 0, 0.114, 0.089)]
    return done(it, ["galette des rois", "epiphany", "king cake", "roscon", "paper crown", "january"], {"accent": {gold}}, {"accent": "details"}, room=["dining", "kitchen"], mount="surface")


def school_cone() -> E:
    it = E("school_cone_satchel", "School cone", "kids")
    blue, tulle, red, bag = "#2f6fb0", "#f2c23c", "#d23a34", "#3f8f7a"
    # the satchel it leans on
    it.rbox(-0.06, -0.12, 0.34, 0.17, 0.0, 0.38, bag, r=0.18)
    it.rbox(-0.06, -0.03, 0.3, 0.05, 0.02, 0.15, "#357a68", r=0.35)
    it.rbox(-0.06, -0.034, 0.345, 0.02, 0.19, 0.18, "#357a68", r=0.4)
    for s in (-1, 1):
        it.box(-0.06 + s * 0.11, -0.012, 0.035, 0.03, 0.14, 0.09, "#e8e3a0")
        it.box(-0.06 + s * 0.11, 0.0045, 0.022, 0.008, 0.155, 0.03, STEEL)
        it.tube([(-0.2, 0.34), (-0.25, 0.25), (-0.245, 0.12), (-0.2, 0.04)], 0.014, -0.06 + s * 0.09, 0.045, IRON)
    it.poly("z", star(-0.06, 0.28, 0.045, 0.02, 5), -0.022, 0.01, "#f2c23c")
    it.poly("z", arc(-0.06, 0.375, 0.05, 0.036, 0, 180, 8), -0.12, 0.024, IRON)
    # the cone, its point on the floor
    x, z, h, R = 0.07, 0.075, 0.6, 0.1
    it.lathe(x, z, 2 * R, 2 * R, 0, h, blue, [[0.05, 0], [1, 1], [0, 1]])
    for y in (0.13, 0.5):
        k = 2 * (R * (0.05 + 0.95 * (y + 0.02) / h) + 0.003)
        it.lathe(x, z, k, k, y, 0.02, "#f7f4ea", [[0.94, 0], [1, 1], [0, 1]])
    for a, y, r, c in ((90, 0.44, 0.032, "#f2c23c"), (90, 0.33, 0.026, red), (90, 0.23, 0.02, "#f2c23c"), (0, 0.44, 0.03, red), (0, 0.3, 0.024, "#f2c23c")):
        rr = R * (0.05 + 0.95 * y / h) * 0.97
        px, pz = x + rr * math.cos(math.radians(a)), z + rr * math.sin(math.radians(a))
        if a:
            it.poly("z", star(x, y, r, r * 0.45, 5), pz + 0.001, 0.016, c)
        else:
            it.poly("x", star(z, y, r, r * 0.45, 5), px + 0.001, 0.016, c)
    # crepe paper gathered by a ribbon with a bow
    it.lathe(x, z, 0.21, 0.21, h - 0.012, 0.024, red, [[0.95, 0], [1, 0.5], [0.95, 1], [0, 1]])
    it.lathe(x, z, 0.196, 0.196, h + 0.01, 0.1, tulle, [[1, 0], [0.92, 0.3], [0.32, 0.95], [0.3, 1], [0, 1]])
    it.lathe(x, z, 0.066, 0.066, h + 0.1, 0.02, red, [[1, 0], [1, 1], [0, 1]])
    it.lathe(x, z, 0.17, 0.17, h + 0.118, 0.085, tulle, [[0.34, 0], [0.62, 0.45], [1, 1], [0.86, 0.92], [0.3, 0.3], [0, 0.3]])
    for s in (-1, 1):
        it.poly("z", [(x, h + 0.11), (x + s * 0.055, h + 0.135), (x + s * 0.062, h + 0.11), (x + s * 0.055, h + 0.085)], z + 0.036, 0.012, red)
        it.poly("z", [(x, h + 0.105), (x + s * 0.02, h + 0.1), (x + s * 0.042, h + 0.035), (x + s * 0.022, h + 0.035)], z + 0.037, 0.009, red)
    it.sphere(x, z + 0.04, 0.018, 0.016, h + 0.1, 0.018, "#b22c27")
    # pencils that lie in front
    for i, c in enumerate(("#f2c23c", red)):
        it.cylx(-0.11, 0.09 + 0.02 * i, 0.15, 0.009, 0.0046, c)
        it.cylx(-0.029, 0.09 + 0.02 * i, 0.014, 0.006, 0.0046, PINE)
    it.plan = [("rect", -0.06, -0.12, 0.34, 0.17, True), ("circle", x, z, R)]
    return done(it, ["schultute", "first school day", "satchel", "sweets", "starting school", "paper cone"], {"body": {blue}, "accent": {tulle}, "fabric": {bag, "#357a68"}}, {"body": "main", "accent": "second"}, room=["kids", "hall", "playroom", "living"])


SEASON_ALL = (window_star, seven_arm, lucia_crown, smoking_figure, midsummer_wreath, hanging_advent, kings_cake, school_cone)


def season_items() -> list[Item]:
    return [make() for make in SEASON_ALL]
