"""Add the utility, building-services and balcony items of #604 to the bundled packs.

    python tools/gen_utility_balcony.py

Our own designs from boxes, cylinders, spheres, lathes, lofts and rounded boxes, at true UK sizes. The items go into three
existing packs; the other items of those packs stay as they are (`add_items`):

* `amluto.devices`: MVHR units, water softeners, a whole-house water filter, a stopcock, a smart water valve, a leak
  sensor puck, underfloor heating manifolds, expansion vessels, unvented cylinders, a buffer tank, consumer unit and
  distribution board variants, a smart meter with its in-home display and a gas meter box.
* `amluto.household`: two drying racks (a wall concertina and a ceiling pulley airer).
* `amluto.outdoor`: balcony and small-space items (folding bistro sets, rail table and planters, privacy screens,
  storage boxes, mini plug-in solar modules, artificial grass tiles, string lights and compact parasols).

Live parts (see docs/packs.md): MVHR fan wheel (`spin`) and filter alert (`blink`); valve lever (`open`) and alert; pump
lamp (`glow`); doors and lids (`open`); string lights (`glow`).
"""

from __future__ import annotations

import math

from gen_festive import FI
from pack_builder import Item, add_items

BAD: list[str] = []

STEEL = "#aeb6bd"
STEEL_DARK = "#6b747c"
BRASS = "#b8893c"
WHITE = "#f1f2ee"
GREY = "#c9cdd1"
DARK = "#2d3136"
BLUE = "#2b6cb0"
RED = "#c0392b"
GREEN = "#2fa05a"
WOOD = "#a9753f"


class U(FI):
    """An item that refuses a part sticking out of its box (the builder would clamp it quietly)."""

    def p(self, shape, cx, cz, w, d, y, h, color, **kw):  # type: ignore[override]
        eps = 0.0015
        if abs(cx) + w / 2 > self.W / 2 + eps or abs(cz) + d / 2 > self.D / 2 + eps or y < -eps or y + h > self.H + eps:
            BAD.append(f"{self.id}: part {shape} x={cx} z={cz} w={w} d={d} y={y} h={h} leaves the item box ({self.W}x{self.D}x{self.H})")
        super().p(shape, cx, cz, w, d, y, h, color, **kw)

    def cylx(self, cx, cz, length, dia, yc, color, **kw):
        self.p("cyl", cx, cz, length, dia, yc - dia / 2, dia, color, axis="x", **kw)

    def cylz(self, cx, cz, length, dia, yc, color, **kw):
        self.p("cyl", cx, cz, dia, length, yc - dia / 2, dia, color, axis="z", **kw)

    def post(self, cx, cz, dia, y, h, color, **kw):
        self.p("cyl", cx, cz, dia, dia, y, h, color, **kw)

    def rbox(self, cx, cz, w, d, y, h, color, rnd=0.2, **kw):
        self.p("rbox", cx, cz, w, d, y, h, color, round=rnd, **kw)

    def bar(self, x0, z0, x1, z1, y0, y1, thick, color, **kw):
        """A slanted bar from a foot (x0, z0, y0) up to (x1, z1, y1)."""
        self.p("loft", x0, z0, thick, thick, y0, y1 - y0, color, tx=x1, tz=z1, **kw)

    def led(self, cx, cz, y, slot, size=0.012, color=GREEN, kind="blink"):
        self.p("sphere", cx, cz, size, size, y, size, color, bind={"slot": slot, "kind": kind})


def close(it: U, rooms, tags, family=None, variant=None, **extra) -> U:
    meta: dict = {"room": rooms, "tags": [t for t in tags if len(t) <= 30][:12]}
    if family:
        meta["family"] = family
    if variant:
        meta["variant"] = {"en": variant}
    meta.update(extra)
    it.meta = meta
    return it


DEVICES: list[U] = []
HOUSEHOLD: list[U] = []
OUTDOOR: list[U] = []

SPIN_FAN = {"slot": "fan", "kind": "spin", "axis": "z", "amount": 120}
FAN_SLOT = {"id": "fan", "kind": "fan", "name": {"en": "Fan"}}
FILTER_SLOT = {"id": "filter", "kind": "status", "name": {"en": "Filter alert"}}
DOOR_SLOT = {"id": "door", "kind": "contact", "name": {"en": "Door"}}
UTILITY = ["utility", "loft", "garage", "plantroom", "hall"]


# ------------------------------------------------------------------------------------------------ MVHR
def spigots(it: U, xs: list[float], z: float, y0: float, rise: float, d: float = 0.125) -> None:
    """Four duct spigots on top of the box: a collar (blue = supply, orange = extract) and an insulated stub."""
    for i, x in enumerate(xs):
        it.post(x, z, d + 0.01, y0, 0.016, "#2b7bd0" if i % 2 == 0 else "#d9632b")
        it.post(x, z, d, y0 + 0.016, rise - 0.016, "#b9c0c6")
        it.post(x, z, d - 0.016, y0 + rise - 0.004, 0.004, DARK)  # the open end of the stub


def fan_wheel(it: U, cx: float, cz: float, y: float, dia: float, depth: float) -> None:
    """The fan wheel behind the service window: a hub and two crossed blades, one live group."""
    it.p("cyl", cx, cz, dia * 0.28, dia * 0.28, y, depth, STEEL_DARK, axis="z", bind=SPIN_FAN)
    it.p("box", cx, cz, dia, depth, y, 0.012, STEEL_DARK, bind=SPIN_FAN)
    it.p("box", cx, cz, 0.012, depth, y, dia, STEEL_DARK, bind=SPIN_FAN)


def mvhr_loft() -> None:
    it = U("mvhr_unit_loft", "MVHR unit", (0.78, 0.62, 0.40), "heating")
    it.rbox(0, 0, 0.78, 0.6, 0.0, 0.28, WHITE, 0.08)
    it.box(0, 0.301, 0.7, 0.004, 0.03, 0.22, GREY)  # service panel
    it.box(-0.2, 0.304, 0.26, 0.004, 0.09, 0.1, "glass")  # window onto the fan wheel
    fan_wheel(it, -0.2, 0.25, 0.115, 0.08, 0.02)
    it.box(0.15, 0.305, 0.18, 0.004, 0.2, 0.05, DARK)  # control display
    it.led(0.3, 0.305, 0.2, "filter")
    it.box(0.0, -0.0, 0.76, 0.58, 0.28, 0.004, STEEL, edges="faint")  # lid seam
    spigots(it, [-0.27, -0.09, 0.09, 0.27], -0.12, 0.28, 0.12)
    close(it, ["loft", "utility", "garage", "plantroom"], ["mvhr", "heat recovery", "ventilation", "hrv", "whole house ventilation", "ducts", "nuaire", "zehnder", "vent-axia"],
          "mvhr", "Loft unit", electric=True, slots=[FAN_SLOT, FILTER_SLOT])
    DEVICES.append(it)


def mvhr_wall() -> None:
    it = U("mvhr_unit_wall", "MVHR unit", (0.60, 0.34, 0.80), "heating")
    it.rbox(0, 0, 0.6, 0.32, 0.0, 0.66, WHITE, 0.06)
    it.box(0, 0.0, 0.5, 0.16, 0.1, 0.4, GREY)  # filter drawer inside
    it.box(0, -0.12, 0.56, 0.04, 0.06, 0.5, "dark")  # filter media seen when the door is open
    fan_wheel(it, 0.0, 0.0, 0.38, 0.12, 0.02)
    door = {"slot": "door", "kind": "open", "hinge": "left", "amount": 100}
    it.box(0, 0.152, 0.58, 0.016, 0.04, 0.58, "#e6e8e4", edges="faint", bind=door)
    it.box(0.0, 0.162, 0.2, 0.004, 0.34, 0.12, "glass", bind=door)
    it.box(0.25, 0.164, 0.03, 0.004, 0.08, 0.1, DARK, bind=door)
    it.led(0.18, 0.162, 0.2, "filter")
    spigots(it, [-0.21, -0.07, 0.07, 0.21], 0.0, 0.66, 0.14)
    close(it, ["loft", "utility", "garage", "plantroom", "hall"], ["mvhr", "heat recovery", "ventilation", "hrv", "whole house ventilation", "ducts", "wall mounted"],
          "mvhr", "Wall unit", electric=True, mount="wall", wall_y=1.1, slots=[DOOR_SLOT, FAN_SLOT, FILTER_SLOT])
    DEVICES.append(it)


# ------------------------------------------------------------------------------------------------ water
def salt_tub(it: U, cx, cz, w, d, y0, y1, wall, color, salt_top, salt_color="#f4f6f7") -> None:
    """An open brine tank: walls round a block of salt, so an open lid shows the salt."""
    t = 0.014
    it.rbox(cx, cz, w, d, y0, 0.14, color, 0.06)
    for sx in (-1, 1):
        it.box(cx + sx * (w / 2 - t / 2), cz, t, d, y0 + 0.14, y1 - y0 - 0.14, color)
    for sz in (-1, 1):
        it.box(cx, cz + sz * (d / 2 - t / 2), w - 2 * t, t, y0 + 0.14, y1 - y0 - 0.14, color)
    it.box(cx, cz, w - 2 * t, d - 2 * t, y0 + 0.14, salt_top - y0 - 0.14, salt_color)


def softener_twin() -> None:
    it = U("water_softener_twin_tank", "Water softener", (0.70, 0.45, 0.80), "heating")
    xr = -0.22
    it.lathe(xr, 0.0, 0.25, 0.25, 0.0, 0.64, BLUE, profile=[[0, 0], [0.92, 0], [1, 0.05], [1, 0.82], [0.9, 0.94], [0.5, 1], [0, 1]])
    it.box(xr, 0.0, 0.17, 0.17, 0.64, 0.11, WHITE)  # control valve head
    it.box(xr, 0.088, 0.12, 0.012, 0.67, 0.05, "#1b2a3a")  # display
    it.led(xr + 0.06, 0.09, 0.735, "status")
    it.cylx(xr, -0.06, 0.26, 0.026, 0.72, BRASS)  # inlet and outlet pipes at the back
    for sx in (-1, 1):
        it.post(xr + sx * 0.11, -0.06, 0.026, 0.62, 0.1, BRASS)
    salt_tub(it, 0.17, 0.0, 0.36, 0.40, 0.0, 0.58, 0.014, "#dfe3e6", 0.5)
    it.post(0.17, -0.08, 0.1, 0.28, 0.22, GREY)  # brine well
    it.cylx(-0.05, 0.0, 0.1, 0.02, 0.12, "#5b6b78")  # brine line between the tanks
    it.box(0.17, 0.0, 0.36, 0.40, 0.58, 0.03, "#3c4a58", edges="faint", bind={"slot": "lid", "kind": "open", "hinge": "back", "amount": 80})
    close(it, ["utility", "garage", "kitchen", "plantroom", "cellar"], ["water softener", "softener", "hard water", "salt", "brine tank", "limescale", "resin", "harvey", "kinetico"],
          "water_softener", "Twin tank", electric=True,
          slots=[{"id": "lid", "kind": "contact", "name": {"en": "Salt lid"}}, {"id": "status", "kind": "status", "name": {"en": "Regeneration"}}])
    DEVICES.append(it)


def softener_block() -> None:
    it = U("water_softener_salt_block", "Water softener", (0.36, 0.50, 0.66), "heating")
    salt_tub(it, 0.0, 0.0, 0.36, 0.5, 0.0, 0.56, 0.014, "#e2e5e8", 0.46, "#f6f8f8")
    it.rbox(0.0, 0.0, 0.2, 0.2, 0.2, 0.28, "#f4f6f7", 0.1)  # a salt block stands in the tub
    it.box(0.0, 0.0, 0.34, 0.48, 0.56, 0.1, "#e8ecef", edges="faint")  # control head under the lid
    it.box(0.0, 0.241, 0.2, 0.012, 0.585, 0.04, "#1b2a3a")  # display
    it.led(0.11, 0.243, 0.6, "status")
    it.cylx(0.0, -0.22, 0.3, 0.024, 0.52, BRASS)
    close(it, ["utility", "kitchen", "garage", "cellar", "plantroom"], ["water softener", "softener", "salt block", "block salt", "compact softener", "hard water", "limescale", "under counter"],
          "water_softener", "Compact, salt block", electric=True,
          slots=[{"id": "status", "kind": "status", "name": {"en": "Regeneration"}}])
    DEVICES.append(it)


def water_filter() -> None:
    it = U("water_filter_whole_house", "Whole-house water filter", (0.24, 0.17, 0.42), "heating")
    it.box(0, -0.072, 0.2, 0.016, 0.1, 0.3, STEEL_DARK)  # wall plate
    it.box(0, 0.0, 0.2, 0.12, 0.3, 0.08, BLUE)  # head
    it.cylx(0, 0.0, 0.24, 0.028, 0.345, BRASS)  # in and out pipes
    it.post(0, 0.0, 0.12, 0.04, 0.26, "#8fc3e8")  # clear sump with the cartridge in it
    it.post(0, 0.0, 0.07, 0.06, 0.22, WHITE)
    it.post(0, 0.0, 0.126, 0.0, 0.04, BLUE)  # sump base ring
    it.cylz(0.04, 0.07, 0.03, 0.05, 0.37, WHITE)  # pressure gauge
    it.p("sphere", -0.05, 0.0, 0.03, 0.03, 0.38, 0.03, RED)  # pressure release button
    close(it, ["utility", "garage", "kitchen", "cellar", "plantroom"], ["water filter", "whole house filter", "sediment filter", "big blue", "cartridge", "water treatment", "10 inch"],
          "water_filter", "Whole house", mount="wall", wall_y=0.9)
    DEVICES.append(it)


def stopcock() -> None:
    it = U("stopcock_brass", "Stopcock", (0.14, 0.06, 0.12), "heating")
    it.cylx(0, 0, 0.14, 0.022, 0.03, "#b6b9bb")  # copper pipe
    it.cylx(0, 0, 0.07, 0.036, 0.03, BRASS)  # body
    it.post(0, 0, 0.03, 0.03, 0.045, BRASS)  # bonnet
    it.rbox(0, 0, 0.06, 0.016, 0.075, 0.036, RED, 0.3)  # crutch handle
    close(it, ["utility", "kitchen", "bath", "cellar", "hall"], ["stopcock", "stop tap", "mains water", "isolation valve", "water supply", "22mm"],
          "stopcock", "Brass, 22 mm", mount="wall", wall_y=0.3)
    DEVICES.append(it)


def smart_valve() -> None:
    it = U("smart_water_valve", "Smart water shut-off valve", (0.22, 0.10, 0.19), "heating")
    it.cylx(0, 0, 0.22, 0.024, 0.04, "#b6b9bb")
    it.p("sphere", 0, 0, 0.06, 0.06, 0.01, 0.06, BRASS)  # ball valve body
    it.post(0, 0, 0.034, 0.06, 0.03, BRASS)
    it.rbox(0, 0, 0.08, 0.08, 0.09, 0.07, WHITE, 0.2)  # actuator
    it.led(0.0, 0.041, 0.115, "status", 0.014)
    it.box(0, 0.0, 0.012, 0.07, 0.165, 0.012, "#f08a24", bind={"slot": "valve", "kind": "open", "hinge": "left", "amount": 90})  # position flag
    it.cylz(-0.07, -0.02, 0.06, 0.012, 0.125, DARK)  # cable
    close(it, ["utility", "kitchen", "cellar", "hall", "garage"], ["smart valve", "water shut off", "leak protection", "motorised valve", "zigbee", "wifi", "mains water", "flo", "valve state"],
          "smart_water_valve", "Motorised ball valve", electric=True,
          slots=[{"id": "valve", "kind": "contact", "name": {"en": "Valve"}, "domains": ["valve", "switch", "cover", "binary_sensor", "input_boolean"]},
                 {"id": "status", "kind": "status", "name": {"en": "Leak alert"}}], mount="wall", wall_y=0.3)
    DEVICES.append(it)


def leak_puck() -> None:
    it = U("leak_sensor_puck", "Water leak sensor", (0.07, 0.07, 0.022), "tech")
    it.lathe(0, 0, 0.07, 0.07, 0.004, 0.018, WHITE, profile=[[0, 0], [1, 0], [1, 0.4], [0.9, 0.8], [0.6, 1], [0, 1]])
    for sx in (-1, 1):
        it.post(sx * 0.02, 0.0, 0.007, 0.0, 0.005, STEEL)  # the two probes under the puck
    it.led(0, 0.0, 0.014, "status", 0.008, "#3a8dde")
    it.post(0.0, 0.0, 0.034, 0.0185, 0.0035, GREY)
    close(it, ["utility", "kitchen", "bath", "cellar", "laundry"], ["leak sensor", "water leak", "flood sensor", "flood detector", "puck", "zigbee", "aqara", "moisture", "water sensor"],
          "sensor", "Puck", electric=True, slots=[{"id": "status", "kind": "status", "name": {"en": "Leak alert"}}])
    DEVICES.append(it)


# ------------------------------------------------------------------------------------------------ heating plant
def ufh_manifold(loops: int) -> None:
    pitch = 0.05
    bars = loops * pitch + 0.07
    W = round(0.30 + bars + 0.08, 2)
    it = U(f"ufh_manifold_{loops}", "Underfloor heating manifold", (W, 0.20, 0.52), "heating")
    x0 = -W / 2
    xs = x0 + 0.30  # the bars start here
    xe = xs + bars
    # mounting rails
    for y in (0.24, 0.42):
        it.box((xs + xe) / 2 - 0.02, -0.085, xe - xs + 0.06, 0.02, y + 0.0, 0.03, STEEL_DARK)
    # return bar (top, actuators) and flow bar (lower, flow meters)
    it.cylx((xs + xe) / 2, -0.04, bars, 0.036, 0.45, STEEL)
    it.cylx((xs + xe) / 2, -0.04, bars, 0.036, 0.28, STEEL)
    for i in range(loops):
        x = xs + 0.045 + i * pitch
        it.post(x, -0.04, 0.032, 0.468, 0.045, WHITE)  # actuator
        it.post(x, -0.04, 0.036, 0.505, 0.012, BLUE)
        it.post(x, -0.04, 0.026, 0.14, 0.12, "glass")  # flow meter tube
        it.p("sphere", x, -0.04, 0.014, 0.014, 0.18 + (i % 3) * 0.02, 0.014, "#f08a24")
    # end valves
    it.cylx(xe + 0.03, -0.04, 0.06, 0.03, 0.45, BRASS)
    it.cylx(xe + 0.03, -0.04, 0.06, 0.03, 0.28, BRASS)
    it.box(xe + 0.04, -0.04, 0.012, 0.05, 0.45, 0.07, RED)
    it.box(xe + 0.04, -0.04, 0.012, 0.05, 0.24, 0.07, BLUE)
    # pump group: pipes, pump head (volute and motor), mixing valve
    px = x0 + 0.12
    it.post(x0 + 0.03, -0.04, 0.024, 0.28, 0.2, STEEL)
    it.cylx(x0 + 0.15, -0.04, 0.24, 0.028, 0.28, STEEL)
    it.cylx(x0 + 0.15, -0.04, 0.24, 0.028, 0.45, STEEL)
    it.post(px, -0.04, 0.026, 0.28, 0.17, STEEL)
    it.p("rbox", px, 0.0, 0.1, 0.09, 0.3, 0.1, "#7d8791", round=0.3)  # pump volute
    it.cylz(px, 0.04, 0.09, 0.09, 0.35, "#2f5aa5")  # motor
    it.p("cyl", px, 0.09, 0.07, 0.008, 0.315, 0.07, DARK, axis="z")
    it.p("sphere", px + 0.035, 0.092, 0.012, 0.012, 0.395, 0.012, GREEN, bind={"slot": "pump", "kind": "glow"})
    it.cylz(x0 + 0.21, 0.0, 0.1, 0.05, 0.45, RED)  # mixing valve head
    close(it, ["utility", "hall", "kitchen", "plantroom", "garage"], ["underfloor heating", "ufh", "manifold", "flow meters", "actuators", "pump group", "heating loops", "wet system"],
          "ufh_manifold", f"{loops} loops", electric=True, mount="wall", wall_y=0.9,
          slots=[{"id": "pump", "kind": "power", "name": {"en": "Pump"}}])
    DEVICES.append(it)


def expansion_vessel(kind: str) -> None:
    if kind == "heating":
        it = U("expansion_vessel_heating_24", "Expansion vessel", (0.30, 0.30, 0.45), "heating")
        col, tag, var, wy = RED, "heating", "Heating, 24 litres", 0.5
    else:
        it = U("expansion_vessel_potable_18", "Expansion vessel", (0.27, 0.27, 0.40), "heating")
        col, tag, var, wy = "#e9eef2", "potable", "Drinking water, 18 litres", 0.5
    D, H = it.W, it.H
    prof = [[0, 0], [0.62, 0], [0.95, 0.06], [1, 0.2], [1, 0.8], [0.95, 0.94], [0.62, 1], [0, 1]]
    it.lathe(0, 0, D, D, 0.06, H - 0.06, col, profile=prof)
    it.post(0, 0, 0.04, 0.0, 0.07, BRASS)  # connection
    if kind != "heating":
        it.post(0, 0, D * 0.5, 0.06, 0.03, "#2b6cb0")  # blue ring of a potable vessel
    it.box(0, -D / 2 + 0.012, 0.18, 0.024, 0.12, 0.22, STEEL_DARK)  # wall bracket
    close(it, ["utility", "loft", "garage", "plantroom", "cellar"], ["expansion vessel", "expansion tank", tag, "unvented", "pressure vessel", "boiler", "cylinder"],
          "expansion_vessel", var, mount="wall", wall_y=wy)
    DEVICES.append(it)


def cylinder_unvented(litres: int, dia: float, h: float) -> None:
    it = U(f"hot_water_cylinder_unvented_{litres}", "Hot-water cylinder", (dia, dia, h), "heating")
    jacket = [[0, 0], [0.97, 0], [1, 0.012], [1, 0.968], [0.92, 0.988], [0.5, 1], [0, 1]]
    it.cyl(0, 0, dia * 0.88, dia * 0.88, 0, 0.02, DARK)
    it.lathe(0, 0, dia, dia, 0.02, h - 0.02, "#e6e9ec", profile=jacket)
    it.box(0, 0, 0.2, 0.16, h - 0.06, 0.06, BRASS)  # inlet group on top
    it.post(-dia * 0.2, -dia * 0.1, 0.03, h - 0.14, 0.08, BRASS)  # pressure relief valve
    it.post(dia * 0.2, dia * 0.0, 0.028, h - 0.18, 0.12, BRASS)  # temperature and pressure relief
    it.box(0, dia / 2 - 0.005, 0.14, 0.01, h * 0.72, 0.16, DARK)  # thermostat cover
    it.led(0.04, dia / 2 + 0.0 - 0.01, h * 0.72 + 0.12, "status", 0.014, "#ff9d3a")
    it.post(dia * 0.35, dia * 0.28, 0.022, 0.06, h * 0.3, "#c9ced2")  # tundish pipe
    close(it, ["utility", "loft", "garage", "plantroom", "hall"], ["hot water tank", "unvented", "megaflo", "pressurised cylinder", "mains pressure", "immersion", "tundish", f"{litres} litre", "airing cupboard"],
          "hot_water_cylinder", f"Unvented {litres} L", electric=True, slots=[{"id": "status", "kind": "status", "name": {"en": "Heating"}}])
    DEVICES.append(it)


def buffer_tank() -> None:
    it = U("buffer_tank", "Buffer tank", (0.50, 0.50, 0.95), "heating")
    jacket = [[0, 0], [0.94, 0], [1, 0.02], [1, 0.97], [0.9, 0.99], [0.4, 1], [0, 1]]
    it.lathe(0, 0, 0.5, 0.5, 0.04, 0.91, "#d9dde0", profile=jacket)
    for i in range(3):
        it.post(0, 0, 0.5 - 0.01 * i, 0.3 + i * 0.28, 0.012, STEEL_DARK)  # lagging straps
    for k, y in enumerate((0.16, 0.38, 0.62, 0.84)):  # four side connections
        it.cylx(0.2, 0.08 * (1 if k % 2 else -1), 0.1, 0.032, y, BRASS)
    it.cylz(-0.08, 0.23, 0.03, 0.06, 0.65, WHITE)  # temperature gauge
    it.post(0.0, 0.0, 0.46, 0.0, 0.04, DARK)  # base ring
    close(it, ["utility", "plantroom", "garage", "loft"], ["buffer tank", "buffer vessel", "heat pump", "thermal store", "hydraulic", "100 litre", "heating buffer"],
          "buffer_tank", "100 litres")
    DEVICES.append(it)


# ------------------------------------------------------------------------------------------------ electrics
def mcbs(it: U, x0: float, x1: float, n: int, y: float, h: float, z: float, d: float, main_w: float | None = None) -> None:
    """A row of breakers between x0 and x1 (a wider main switch at the left when `main_w` is given)."""
    if main_w:
        it.box(x0 + main_w / 2, z, main_w * 0.9, d, y, h, RED)
        x0 += main_w
    pitch = (x1 - x0) / n
    for i in range(n):
        it.box(x0 + pitch * (i + 0.5), z, pitch * 0.82, d, y, h, DARK)


def cu_metal() -> None:
    it = U("consumer_unit_metal_12", "Consumer unit", (0.36, 0.11, 0.36), "energy")
    it.box(0, -0.01, 0.36, 0.09, 0.0, 0.36, "#8f979e")  # steel enclosure
    it.box(0, 0.0, 0.3, 0.07, 0.03, 0.3, "#3c4248")  # inside
    mcbs(it, -0.14, 0.14, 12, 0.14, 0.12, 0.02, 0.05, 0.06)
    it.box(0, 0.0, 0.3, 0.03, 0.04, 0.04, "#c8cdd1")  # busbar cover
    door = {"slot": "door", "kind": "open", "hinge": "left", "amount": 100}
    it.box(0, 0.042, 0.356, 0.012, 0.004, 0.352, "#aab2b9", edges="faint", bind=door)
    it.box(0, 0.047, 0.2, 0.004, 0.16, 0.1, "glass", bind=door)
    it.box(0.14, 0.047, 0.03, 0.006, 0.17, 0.03, "#1e88e5", bind=door)
    close(it, ["hall", "garage", "utility", "kitchen", "cellar"], ["fuse box", "fuse board", "consumer unit", "metal clad", "steel", "rcbo", "rcd", "distribution board", "meter cupboard"],
          "consumer_unit", "Metal-clad 12-way", electric=True, mount="wall", wall_y=1.4, slots=[DOOR_SLOT])
    DEVICES.append(it)


def board_garage() -> None:
    it = U("distribution_board_garage_4", "Garage sub-board", (0.22, 0.11, 0.24), "energy")
    it.rbox(0, -0.0, 0.22, 0.11, 0.0, 0.24, "#cfd4d8", 0.12)
    it.box(0, 0.0, 0.17, 0.06, 0.03, 0.17, "#3c4248")
    mcbs(it, -0.07, 0.07, 4, 0.11, 0.09, 0.03, 0.05, 0.03)
    it.box(0, 0.052, 0.2, 0.006, 0.02, 0.2, "glass", edges="faint")  # clear weatherproof cover
    for sx in (-1, 1):
        it.cylz(sx * 0.095, 0.049, 0.01, 0.014, 0.215, STEEL)
    close(it, ["garage", "workshop", "shed", "utility", "carport"], ["garage unit", "sub board", "outbuilding", "ip65", "fuse box", "distribution board", "small consumer unit", "rcbo"],
          "distribution_board", "4-way, weatherproof", electric=True, mount="wall", wall_y=1.4)
    DEVICES.append(it)


def smart_meter() -> None:
    it = U("smart_meter_electricity", "Smart electricity meter", (0.17, 0.11, 0.26), "energy")
    it.rbox(0, -0.005, 0.17, 0.1, 0.07, 0.19, WHITE, 0.1)
    it.box(0, -0.005, 0.17, 0.1, 0.0, 0.08, "#d3d6d9")  # terminal cover
    it.box(0, 0.0475, 0.11, 0.004, 0.17, 0.05, "#16251c")  # display
    it.cylz(-0.05, 0.0485, 0.004, 0.012, 0.13, "#bbbfc4")
    it.cylz(0.05, 0.0485, 0.004, 0.012, 0.13, "#bbbfc4")
    it.p("sphere", 0.05, 0.0475, 0.012, 0.004, 0.235, 0.012, RED, glow=True)  # pulse LED
    it.box(0, 0.0475, 0.14, 0.004, 0.035, 0.024, GREY)
    close(it, ["hall", "utility", "garage", "cellar", "kitchen"], ["smart meter", "electricity meter", "electric meter", "meter", "energy meter", "smets2", "import export", "pulse"],
          "meter", "Smart electricity", electric=True, mount="wall", wall_y=1.2)
    DEVICES.append(it)


def ihd() -> None:
    it = U("smart_meter_ihd", "In-home display", (0.14, 0.07, 0.12), "energy")
    it.rbox(0, -0.005, 0.12, 0.04, 0.012, 0.108, "#2b2f34", 0.15)
    it.box(0, 0.017, 0.105, 0.004, 0.03, 0.07, "#0e2b1a", glow=True)  # lit screen
    it.box(0, 0.0, 0.07, 0.05, 0.0, 0.014, "#2b2f34")  # foot
    it.box(0, 0.017, 0.018, 0.004, 0.02, 0.018, "#7fe0a5")  # status bar
    close(it, ["kitchen", "living", "hall", "dining", "office"], ["ihd", "in home display", "smart meter display", "energy display", "smart meter", "energy monitor", "consumption"],
          "energy_display", "Smart meter display", electric=True, mount="surface")
    DEVICES.append(it)


def gas_meter_box() -> None:
    it = U("gas_meter_box", "Gas meter box", (0.60, 0.33, 0.68), "energy")
    t = 0.02
    it.box(0, -0.15, 0.6, t, 0.0, 0.68, "#cfd3d6")  # back
    it.box(-0.29, 0.0, t, 0.32, 0.0, 0.68, "#e6e9eb")
    it.box(0.29, 0.0, t, 0.32, 0.0, 0.68, "#e6e9eb")
    it.box(0, 0.0, 0.6, 0.32, 0.66, 0.02, "#e6e9eb")  # roof
    it.box(0, 0.0, 0.6, 0.32, 0.0, 0.02, "#e6e9eb")  # floor
    it.box(0, -0.02, 0.32, 0.16, 0.14, 0.34, "#8d96a0")  # the meter
    it.box(0, 0.063, 0.12, 0.004, 0.36, 0.06, "#cdd9c9")  # dial window
    it.box(0, 0.063, 0.09, 0.004, 0.45, 0.028, "#1b2a22")
    it.post(-0.1, -0.02, 0.028, 0.48, 0.18, "#d8b020")  # yellow gas pipes
    it.post(0.1, -0.02, 0.028, 0.48, 0.18, "#d8b020")
    it.box(0, -0.02, 0.3, 0.05, 0.62, 0.028, "#d8b020")
    it.box(0.0, -0.02, 0.14, 0.12, 0.05, 0.09, "#4a525a")  # regulator
    door = {"slot": "door", "kind": "open", "hinge": "left", "amount": 105}
    it.box(0, 0.15, 0.58, 0.02, 0.03, 0.62, "#f2f3f0", edges="faint", bind=door)
    it.box(0.2, 0.162, 0.03, 0.006, 0.3, 0.07, STEEL_DARK, bind=door)
    it.box(0, 0.162, 0.16, 0.004, 0.5, 0.06, "#f2c200", bind=door)  # gas label
    close(it, ["garden", "porch", "garage", "hall", "utility"], ["gas meter", "meter box", "gas supply", "utility meter", "external meter box", "smart meter", "gas"],
          "meter", "Surface box with door", slots=[DOOR_SLOT], mount="floor")
    DEVICES.append(it)


# ------------------------------------------------------------------------------------------------ laundry
def drying_rack_wall() -> None:
    it = U("drying_rack_wall_concertina_70", "Wall drying rack", (0.70, 0.55, 0.14), "household")
    it.box(0, -0.265, 0.7, 0.02, 0.0, 0.14, STEEL_DARK)  # wall rail
    for sx in (-1, 1):
        x = sx * 0.325
        it.bar(x, -0.26, x, 0.0, 0.0, 0.13, 0.014, STEEL)  # scissor arms, crossed
        it.bar(x, -0.26, x, 0.0, 0.13, 0.0, 0.014, STEEL)
        it.bar(x, 0.0, x, 0.26, 0.0, 0.13, 0.014, STEEL)
        it.bar(x, 0.0, x, 0.26, 0.13, 0.0, 0.014, STEEL)
        it.box(x, 0.26, 0.014, 0.014, 0.0, 0.13, STEEL)  # the front link the scissors end on
    for z in (-0.2, -0.1, 0.0, 0.1, 0.2):
        it.cylx(0, z, 0.66, 0.014, 0.126, WHITE)
    it.cylx(0, 0.265, 0.664, 0.02, 0.07, "#8a9299")  # the front bar, between the links (#611: it hung loose)
    close(it, ["laundry", "utility", "bath", "kitchen", "balcony"], ["drying rack", "clothes airer", "concertina", "retractable", "wall mounted airer", "laundry", "fold away", "washing"],
          "drying_rack", "Wall concertina, 70 cm", mount="wall", wall_y=1.7)
    HOUSEHOLD.append(it)


def drying_rack_ceiling() -> None:
    it = U("drying_rack_ceiling_pulley_180", "Pulley clothes airer", (1.80, 0.40, 0.55), "household")
    for sx in (-1, 1):
        x = sx * 0.85
        it.box(x, 0, 0.04, 0.4, 0.04, 0.03, "#3b3f44")  # cast iron end
        for sz in (-1, 1):
            it.box(x, sz * 0.17, 0.006, 0.006, 0.07, 0.48, "#d8cdb0")  # ropes
        it.box(x, 0, 0.08, 0.04, 0.52, 0.03, "#3b3f44")  # ceiling bracket
    for i in range(6):
        it.cylx(0, -0.175 + i * 0.07, 1.78, 0.032, 0.055, WOOD)
    close(it, ["laundry", "utility", "kitchen", "bath"], ["pulley airer", "kitchen maid", "sheila maid", "ceiling airer", "drying rack", "clothes airer", "victorian", "laundry"],
          "drying_rack", "Ceiling pulley, 180 cm", mount="ceiling")
    HOUSEHOLD.append(it)


# ------------------------------------------------------------------------------------------------ balcony
BAL = ["balcony", "terrace", "garden"]


def folding_chair_round(it: U, cx: float, side: int, col: str, seat: str) -> None:
    """A round folding bistro chair beside the table; `side` is -1 (left) or 1 (right); it faces the table."""
    it.post(cx, 0, 0.38, 0.44, 0.022, seat)
    for sx, sz in ((-1, -1), (-1, 1), (1, -1), (1, 1)):
        it.post(cx + sx * 0.13 + side * 0.01, sz * 0.13, 0.018, 0.0, 0.44, col)
    bx = cx + side * 0.19
    it.box(bx, 0, 0.016, 0.34, 0.46, 0.04, col)  # back rail
    it.box(bx, 0, 0.012, 0.3, 0.62, 0.04, col)
    for sz in (-1, 1):
        it.post(bx, sz * 0.16, 0.018, 0.44, 0.48, col)


def bistro_round_metal() -> None:
    it = U("bistro_set_folding_metal_round", "Folding bistro set", (1.45, 0.60, 0.92), "outdoor")
    it.post(0, 0, 0.60, 0.70, 0.028, "#3a4a58", top="#2f8f9d")  # mosaic top
    it.post(0, 0, 0.6, 0.7, 0.01, "#262c33")
    it.post(0, 0, 0.04, 0.03, 0.67, "#262c33")
    for a in (90, 210, 330):
        r = math.radians(a)
        it.bar(math.cos(r) * 0.25, math.sin(r) * 0.25, 0.0, 0.0, 0.0, 0.68, 0.02, "#262c33")
    for side in (-1, 1):
        folding_chair_round(it, side * 0.51, side, "#262c33", "#3a4a58")
    close(it, BAL, ["bistro set", "folding", "balcony furniture", "patio set", "2 seater", "metal", "small space", "round table", "mosaic"],
          "bistro_set_folding", "Metal, round")
    OUTDOOR.append(it)


def bistro_square_acacia() -> None:
    it = U("bistro_set_folding_acacia_square", "Folding bistro set", (1.45, 0.60, 0.92), "outdoor")
    for i in range(5):  # slatted top
        it.box(0, -0.24 + i * 0.12, 0.6, 0.11, 0.72, 0.026, WOOD)
    for sx in (-1, 1):
        it.box(sx * 0.27, 0, 0.03, 0.5, 0.69, 0.03, "#7a5330")
        it.bar(sx * 0.27, -0.24, sx * 0.27, 0.24, 0.0, 0.69, 0.028, "#7a5330")
        it.bar(sx * 0.27, 0.24, sx * 0.27, -0.24, 0.0, 0.69, 0.028, "#7a5330")
    for side in (-1, 1):
        cx = side * 0.52
        for i in range(4):
            it.box(cx, -0.15 + i * 0.1, 0.34, 0.07, 0.44, 0.02, WOOD)
        for sx, sz in ((-1, -1), (-1, 1), (1, -1), (1, 1)):
            it.post(cx + sx * 0.15, sz * 0.15, 0.025, 0.0, 0.44, "#7a5330")
        for i in range(3):
            it.box(cx + side * 0.17, 0, 0.018, 0.34, 0.5 + i * 0.12, 0.07, WOOD)
        for sz in (-1, 1):
            it.post(cx + side * 0.17, sz * 0.17, 0.025, 0.44, 0.46, "#7a5330")
    close(it, BAL, ["bistro set", "folding", "balcony furniture", "acacia", "wooden", "2 seater", "square table", "slatted", "small space"],
          "bistro_set_folding", "Acacia, square")
    OUTDOOR.append(it)


def bistro_folded() -> None:
    it = U("bistro_set_folded_flat", "Folding bistro set, folded", (0.62, 0.14, 0.95), "outdoor")
    it.box(0, -0.04, 0.6, 0.035, 0.0, 0.72, "#3a4a58")  # folded table top
    it.box(0, -0.015, 0.54, 0.016, 0.02, 0.68, "#262c33")
    for sx in (-1, 1):
        it.box(sx * 0.17, 0.02, 0.28, 0.03, 0.0, 0.92, "#262c33")  # two folded chairs
        it.box(sx * 0.17, 0.05, 0.24, 0.025, 0.0, 0.46, "#3a4a58")
    close(it, BAL, ["bistro set", "folded", "stored flat", "balcony furniture", "folding chairs", "small space", "stacked"],
          "bistro_set_folding", "Folded flat")
    OUTDOOR.append(it)


def rail_table(w: float) -> None:
    cm = int(round(w * 100))
    it = U(f"balcony_rail_table_{cm}", "Balcony rail table", (w, 0.35, 0.30), "outdoor")
    for i in range(3):
        it.box(0, -0.115 + i * 0.115, w, 0.108, 0.27, 0.03, WOOD)  # slatted top
    for sx in (-1, 1):
        x = sx * (w / 2 - 0.08)
        it.box(x, -0.165, 0.03, 0.012, 0.0, 0.28, "#262c33")  # hooks over the rail
        it.box(x, -0.13, 0.03, 0.07, 0.262, 0.012, "#262c33")
        it.bar(x, -0.165, x, 0.14, 0.0, 0.27, 0.02, "#262c33")  # folding support arm
    close(it, BAL, ["rail table", "balcony table", "hanging table", "railing table", "bar table", "clip on table", "small space", "folding"],
          "balcony_rail_table", f"{cm} cm", mount="wall", wall_y=0.8)
    OUTDOOR.append(it)


def rail_planter(w: float) -> None:
    cm = int(round(w * 100))
    it = U(f"balcony_rail_planter_{cm}", "Balcony rail planter", (w, 0.20, 0.34), "outdoor")
    it.rbox(0, 0.0, w, 0.18, 0.0, 0.17, "#6e5a48", 0.1)
    it.box(0, 0.0, w - 0.04, 0.15, 0.165, 0.01, "#3b2d22")  # soil
    n = max(4, int(w / 0.12))
    for i in range(n):
        x = -w / 2 + 0.07 + i * (w - 0.14) / (n - 1)
        it.p("sphere", x, (-0.02 if i % 2 else 0.02), 0.13, 0.11, 0.16, 0.15, "plant")
        if i % 2 == 0:
            it.p("sphere", x, 0.04, 0.05, 0.05, 0.27, 0.05, "#e85d8c" if (i // 2) % 2 == 0 else "#f6f0e0")
    for sx in (-1, 1):  # hooks over the rail
        x = sx * (w / 2 - 0.08)
        it.box(x, -0.093, 0.025, 0.014, 0.0, 0.3, "#262c33")
    close(it, BAL, ["rail planter", "balcony planter", "railing planter", "hanging planter", "window box", "flower box", "trough", "small space", "geraniums"],
          "balcony_rail_planter", f"{cm} cm", mount="wall", wall_y=0.78)
    OUTDOOR.append(it)


def privacy_hdpe() -> None:
    it = U("balcony_screen_hdpe_300", "Balcony privacy screen", (3.0, 0.03, 0.90), "outdoor")
    it.box(0, 0, 3.0, 0.012, 0.0, 0.9, "#4b5258")  # woven screen
    it.box(0, 0.0, 3.0, 0.03, 0.0, 0.03, "#2a2e32")  # hems
    it.box(0, 0.0, 3.0, 0.03, 0.87, 0.03, "#2a2e32")
    for i in range(16):
        x = -1.47 + i * 0.196
        it.box(x, 0.0, 0.02, 0.02, 0.84, 0.025, "#d9dcdf")  # cable ties along the top
    for i in range(6):
        it.box(0, 0.007, 3.0, 0.002, 0.14 + i * 0.12, 0.004, "#575f66")  # weave lines
    close(it, BAL, ["privacy screen", "balcony screen", "windbreak", "screening", "hdpe", "fence screen", "rail cover", "small space"],
          "balcony_privacy_screen", "Woven, grey")
    OUTDOOR.append(it)


def privacy_reed() -> None:
    it = U("balcony_screen_reed_300", "Balcony privacy screen", (3.0, 0.05, 1.0), "outdoor")
    for i in range(24):
        it.post(-1.4375 + i * 0.125, 0.0, 0.05, 0.0, 1.0, "#b99552" if i % 2 else "#a98342")  # split canes
    for y in (0.08, 0.5, 0.92):
        it.box(0, 0.0, 3.0, 0.012, y, 0.012, "#4a4a46")  # binding wire
    close(it, BAL, ["privacy screen", "balcony screen", "reed", "bamboo", "willow", "natural", "fence screen", "rail cover", "small space"],
          "balcony_privacy_screen", "Reed, natural")
    OUTDOOR.append(it)


def storage_box(w: float) -> None:
    cm = int(round(w * 100))
    it = U(f"balcony_storage_box_{cm}", "Balcony storage box", (w, 0.462 if w < 1 else 0.512, 0.55 if w < 1 else 0.58), "outdoor")
    d, h = it.D - 0.012, it.H
    it.rbox(0, 0, w, d, 0.0, h - 0.07, "#4a4642", 0.08)
    for i in range(4):
        it.box(0, d / 2 - 0.001, w - 0.08, 0.006, 0.07 + i * 0.1, 0.02, "#3b3835")  # woven ridges
    lid = {"slot": "lid", "kind": "open", "hinge": "back", "amount": 75}
    it.rbox(0, 0.0, w + 0.0, d, h - 0.07, 0.07, "#59544f", 0.2, bind=lid)
    it.box(0, d / 2 - 0.0, 0.12, 0.008, h - 0.045, 0.018, STEEL, bind=lid)  # handle
    close(it, BAL, ["storage box", "deck box", "balcony storage", "cushion box", "rattan", "outdoor storage", "seat box", "lid", "small space"],
          "balcony_storage_box", f"{cm} cm", slots=[{"id": "lid", "kind": "contact", "name": {"en": "Lid"}}])
    OUTDOOR.append(it)


def solar_mini_stand() -> None:
    it = U("balcony_solar_mini_stand_200", "Mini balcony solar module", (1.00, 0.66, 0.50), "outdoor")
    # panel: bottom edge at the front low, top edge at the back high
    it.p("loft", 0, 0.27, 1.0, 0.04, 0.06, 0.38, "#aab2b8", tx=0, tz=-0.27, tw=1.0, td=0.04)  # frame
    it.p("loft", 0, 0.282, 0.94, 0.03, 0.075, 0.355, "#1d2b4f", tx=0, tz=-0.255, tw=0.94, td=0.03, edges="faint")  # cells
    for sx in (-1, 1):
        it.bar(sx * 0.4, -0.25, sx * 0.4, -0.3, 0.0, 0.42, 0.025, "#aab2b8")  # rear legs
        it.box(sx * 0.4, 0.0, 0.03, 0.62, 0.0, 0.02, "#aab2b8")  # floor feet
        it.bar(sx * 0.4, 0.26, sx * 0.4, 0.27, 0.02, 0.075, 0.025, "#aab2b8")  # front stays
    it.box(0.2, -0.3, 0.16, 0.04, 0.2, 0.1, "#e6e8e8")  # micro-inverter behind the panel
    it.cylz(0.42, 0.0, 0.35, 0.008, 0.01, DARK)  # lead
    it.box(0.42, 0.28, 0.035, 0.05, 0.0, 0.035, WHITE)  # plug
    close(it, BAL, ["balcony solar", "plug in solar", "mini solar", "balkonkraftwerk", "solar panel", "micro inverter", "200w", "small space", "pv"],
          "solar_panel", "Mini balcony module, floor stand", electric=True)
    OUTDOOR.append(it)


def solar_mini_rail() -> None:
    it = U("balcony_solar_mini_rail_200", "Mini balcony solar module", (1.00, 0.36, 0.72), "outdoor")
    it.p("loft", 0, 0.14, 1.0, 0.04, 0.02, 0.66, "#aab2b8", tx=0, tz=-0.14, tw=1.0, td=0.04)  # frame, tilted out at the foot
    it.p("loft", 0, 0.152, 0.94, 0.03, 0.05, 0.6, "#1d2b4f", tx=0, tz=-0.125, tw=0.94, td=0.03, edges="faint")
    for sx in (-1, 1):
        it.box(sx * 0.4, -0.155, 0.03, 0.03, 0.62, 0.05, "#262c33")  # hooks over the rail
    it.box(0.2, -0.16, 0.16, 0.03, 0.24, 0.1, "#e6e8e8")
    it.cylz(0.42, 0.0, 0.3, 0.008, 0.02, DARK)
    close(it, BAL, ["balcony solar", "plug in solar", "mini solar", "railing mount", "solar panel", "micro inverter", "200w", "small space", "pv"],
          "solar_panel", "Mini balcony module, rail mount", electric=True, mount="wall", wall_y=0.3)
    OUTDOOR.append(it)


def grass_tile(size: float) -> None:
    cm = int(round(size * 100))
    it = U(f"artificial_grass_tile_{cm}", "Artificial grass tile", (size, size, 0.03), "outdoor")
    it.box(0, 0, size, size, 0.0, 0.008, "#3a3a38")
    it.box(0, 0, size - 0.004, size - 0.004, 0.008, 0.022, "#4f9a3c", top="#62b04a")
    for sx in (-1, 1):
        it.box(sx * (size / 2 - 0.004), 0, 0.008, size - 0.004, 0.0, 0.03, "#2e2e2c")  # interlocking edge
    close(it, BAL + ["terrace"], ["artificial grass", "fake grass", "grass tile", "turf", "interlocking tile", "balcony flooring", "decking tile", "astroturf", "small space"],
          "artificial_grass_tile", f"{cm} x {cm} cm", mount="floor")
    OUTDOOR.append(it)


def string_lights(kind: str) -> None:
    glob = kind == "festoon"
    it = U("balcony_festoon_lights_5m" if glob else "balcony_string_lights_warm_5m",
           "Balcony festoon lights, 5 m" if glob else "Balcony string lights, 5 m", (5.0, 0.08 if glob else 0.04, 0.45), "outdoor")
    n_span = 5
    span = 5.0 / n_span
    for s in range(n_span):
        x0 = -2.5 + s * span
        x1 = x0 + span
        steps = 6
        xs = [x0 + (x1 - x0) * i / steps for i in range(steps + 1)]
        ys = [0.43 - 0.3 * (1 - ((2 * i / steps - 1) ** 2)) for i in range(steps + 1)]
        upper = [(x, y + 0.004) for x, y in zip(xs, ys)]
        lower = [(x, y - 0.004) for x, y in reversed(list(zip(xs, ys)))]
        it.poly(upper + lower, 0.0, 0.008, "#2f3b2f")
        nb = 3 if glob else 4
        for j in range(nb):
            t = (j + 0.5) / nb
            x = x0 + span * t
            y = 0.43 - 0.3 * (1 - ((2 * t - 1) ** 2)) - (0.05 if glob else 0.03)
            it.bulb(x, 0.0, y, 0.07 if glob else 0.038, "warm", squash=1.0 if glob else 1.3)
    close(it, ["balcony", "terrace", "garden", "porch"], ["string lights", "fairy lights", "festoon", "balcony lights", "outdoor lights", "globe bulbs" if glob else "led", "warm white", "small space"],
          "balcony_string_lights", "Festoon, globe bulbs" if glob else "Fairy, warm white", electric=True, mount="wall", wall_y=1.9,
          slots=[{"id": "lights", "kind": "glow", "name": {"en": "Lights"}}])
    OUTDOOR.append(it)


def parasol_round() -> None:
    it = U("parasol_compact_round_200", "Compact parasol", (2.0, 2.0, 2.3), "outdoor")
    it.post(0, 0, 0.5, 0.0, 0.05, "#7b8288")  # weighted base
    it.post(0, 0, 0.04, 0.05, 2.1, STEEL)
    it.lathe(0, 0, 2.0, 2.0, 1.85, 0.4, "#e8dfc9", profile=[[1, 0], [0.97, 0.05], [0.6, 0.6], [0.25, 0.9], [0.05, 1], [0, 1]])
    it.p("sphere", 0, 0, 0.06, 0.06, 2.24, 0.06, STEEL)
    it.box(0.06, 0.0, 0.05, 0.03, 1.2, 0.12, DARK)  # crank
    close(it, BAL, ["parasol", "sunshade", "umbrella", "patio umbrella", "balcony parasol", "crank", "compact", "2 m", "small space"],
          "parasol_compact", "Round, 2 m")
    OUTDOOR.append(it)


def parasol_square() -> None:
    it = U("parasol_compact_square_180", "Compact parasol", (1.8, 1.8, 2.3), "outdoor")
    it.post(0, 0, 0.5, 0.0, 0.05, "#7b8288")
    it.post(0, 0, 0.04, 0.05, 2.1, STEEL)
    it.p("loft", 0, 0, 1.8, 1.8, 1.9, 0.34, "#c9d3c6", tx=0, tz=0, tw=0.12, td=0.12)
    it.p("sphere", 0, 0, 0.06, 0.06, 2.24, 0.06, STEEL)
    it.box(0.06, 0.0, 0.05, 0.03, 1.2, 0.12, DARK)
    close(it, BAL, ["parasol", "sunshade", "umbrella", "patio umbrella", "balcony parasol", "square", "compact", "1.8 m", "small space"],
          "parasol_compact", "Square, 1.8 m")
    OUTDOOR.append(it)


def build() -> None:
    mvhr_loft()
    mvhr_wall()
    softener_twin()
    softener_block()
    water_filter()
    stopcock()
    smart_valve()
    leak_puck()
    ufh_manifold(6)
    ufh_manifold(10)
    expansion_vessel("heating")
    expansion_vessel("potable")
    cylinder_unvented(150, 0.50, 1.20)
    cylinder_unvented(210, 0.55, 1.45)
    cylinder_unvented(300, 0.60, 1.80)
    buffer_tank()
    cu_metal()
    board_garage()
    smart_meter()
    ihd()
    gas_meter_box()
    drying_rack_wall()
    drying_rack_ceiling()
    bistro_round_metal()
    bistro_square_acacia()
    bistro_folded()
    rail_table(0.60)
    rail_table(0.90)
    rail_planter(0.60)
    rail_planter(1.00)
    privacy_hdpe()
    privacy_reed()
    storage_box(0.90)
    storage_box(1.20)
    solar_mini_stand()
    solar_mini_rail()
    grass_tile(1.0)
    grass_tile(0.5)
    string_lights("fairy")
    string_lights("festoon")
    parasol_round()
    parasol_square()


def main() -> None:
    build()
    if BAD:
        raise SystemExit(chr(10).join(BAD))
    add_items("amluto.devices", DEVICES, 7, "Release 7: MVHR, water softeners, filter, valves, leak puck, UFH manifolds, vessels, cylinders, meters (#604).")
    add_items("amluto.household", HOUSEHOLD, 8, "Release 8: run 25 review fixes (#611): gate posts down to the floor, the bird cage bowl on its floor, a shelf under the shoe bench's upper baskets, the outdoor siren under a 2.5 m ceiling, the wall drying rack's front bar on links. Release 7: later living and access items (#607).")  # 6 was #604's
    add_items("amluto.outdoor", OUTDOOR, 10, "Release 10: balcony items: bistro sets, rail table, planters, screens, solar, lights, parasols (#604).")


if __name__ == "__main__":
    main()
