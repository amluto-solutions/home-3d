"""Generate the bundled pack amluto.workshop (#599): garage and workshop machines, storage, lifts and lights.

    python tools/gen_workshop.py

Our own designs from boxes, cylinders, spheres, lathes, lofts, polygons and rounded boxes, at true UK sizes. Items that
plug in are `electric`; machines with a motor take a `power` slot (the wheel or blade turns while it runs); lockers and
cabinets open with a door contact; the parking traffic light shows red, amber and green from linked entities.
Everything is cheap to draw: 5 to 40 parts per item.
"""

from __future__ import annotations

import math

from pack_builder import Item, write_pack

PACK = "amluto.workshop"

STEEL = "#8d969e"
STEEL_DARK = "#5b646d"
BLUE = "#1f4e9c"
ORANGE = "#e8751a"
RED = "#c0392b"
YELLOW = "#f2c200"
GREEN = "#2f8f4e"
LOCKER = "#6f7f8f"
CHARCOAL = "#34383d"
RUBBER = "#1d1f22"


BAD: list[str] = []


class W(Item):
    """An item that refuses a part sticking out of its box (the builder would clamp it quietly)."""

    def p(self, shape, cx, cz, w, d, y, h, color, **kw):  # type: ignore[override]
        eps = 0.0015
        if abs(cx) + w / 2 > self.W / 2 + eps or abs(cz) + d / 2 > self.D / 2 + eps or y < -eps or y + h > self.H + eps:
            BAD.append(f"{self.id}: part {shape} at x={cx} z={cz} w={w} d={d} y={y} h={h} leaves the item box (item {self.W}x{self.D}x{self.H})")
        super().p(shape, cx, cz, w, d, y, h, color, **kw)

    # a cylinder lying along x / z; `yc` is its centre height
    def cylx(self, cx, cz, length, dia, yc, color, **kw):
        self.p("cyl", cx, cz, length, dia, yc - dia / 2, dia, color, axis="x", **kw)

    def cylz(self, cx, cz, length, dia, yc, color, **kw):
        self.p("cyl", cx, cz, dia, length, yc - dia / 2, dia, color, axis="z", **kw)

    def post(self, cx, cz, dia, y, h, color, **kw):
        self.p("cyl", cx, cz, dia, dia, y, h, color, **kw)

    def bar(self, x0, z0, x1, z1, y0, y1, thick, color, **kw):
        """A slanted bar from a foot (x0, z0, y0) up to (x1, z1, y1)."""
        self.p("loft", x0, z0, thick, thick, y0, y1 - y0, color, tx=x1, tz=z1, **kw)


def hollow(it: Item, cx: float, cz: float, w: float, d: float, y: float, h: float, color: str, t: float = 0.02, inside: str = "#1f2327") -> None:
    """A carcass open at the front: back, sides, top and bottom panels, with a dark lining on the back (#611: a solid
    block behind a glass or opening door showed a flat face and hid the shelves and bottles inside)."""
    z0 = cz - d / 2
    it.box(cx, z0 + t / 2, w, t, y, h, color)  # back
    for sx in (-1, 1):
        it.box(cx + sx * (w / 2 - t / 2), cz, t, d, y, h, color)  # sides
    it.box(cx, cz, w - 2 * t, d, y + h - t, t, color)  # top
    it.box(cx, cz, w - 2 * t, d, y, t, color)  # bottom
    it.box(cx, z0 + t + 0.002, w - 2 * t, 0.004, y + t, h - 2 * t, inside)  # lining


ITEMS: list[Item] = []


def add(it: Item, rooms: list[str], tags: list[str], family: str | None = None, variant: str | None = None, **extra) -> Item:
    meta: dict = {"room": rooms, "tags": [t for t in tags if len(t) <= 30][:12]}
    if family:
        meta["family"] = family
    if variant:
        meta["variant"] = {"en": variant}
    meta.update(extra)
    it.meta = meta
    ITEMS.append(it)
    return it


SHOP = ["workshop", "garage", "shed"]
GARAGE = ["garage", "workshop", "utility"]
POWER = [{"id": "running", "kind": "power", "name": {"en": "Running"}}]


def spin(axis: str, amount: int = 120) -> dict:
    return {"bind": {"slot": "running", "kind": "spin", "axis": axis, "amount": amount}}


def hex_pts(R: float, box_w: float, box_d: float) -> list[list[float]]:
    """A flat-topped hexagon of circumradius R as fractions of its part box."""
    return [[round(R * math.cos(math.radians(a)) / box_w, 4), round(R * math.sin(math.radians(a)) / box_d, 4)] for a in range(0, 360, 60)]


# ------------------------------------------------------------------------------------------------ machines
def table_saw() -> None:
    it = W("table_saw", "Table saw", (1.35, 0.75, 1.15), "appliance")
    it.box(-0.325, 0, 0.56, 0.56, 0, 0.1, CHARCOAL)  # plinth
    it.box(-0.325, 0, 0.6, 0.6, 0.1, 0.76, BLUE)  # cabinet
    it.box(-0.325, 0.301, 0.52, 0.004, 0.2, 0.5, STEEL_DARK)  # front panel line
    it.box(-0.325, 0, 0.7, 0.7, 0.86, 0.04, STEEL)  # cast-iron table
    it.box(0.35, 0, 0.65, 0.7, 0.86, 0.04, STEEL)  # extension table
    for z in (-0.3, 0.3):
        it.box(0.64, z, 0.04, 0.04, 0, 0.86, STEEL_DARK)  # extension legs
    it.box(0.0, 0.36, 1.3, 0.03, 0.84, 0.07, STEEL_DARK)  # front rail
    it.box(0.0, -0.36, 1.3, 0.03, 0.86, 0.04, STEEL_DARK)  # rear rail
    it.box(0.12, 0.0, 0.04, 0.66, 0.9, 0.07, STEEL, edges="faint")  # fence
    it.box(0.12, 0.34, 0.14, 0.06, 0.88, 0.1, CHARCOAL)  # fence head on the rail
    it.box(-0.325, 0, 0.06, 0.3, 0.9, 0.004, CHARCOAL)  # throat plate
    it.cylx(-0.325, 0, 0.004, 0.25, 0.855, "#d9dde0", **spin("x", 180))  # blade
    it.box(-0.325, -0.2, 0.03, 0.03, 0.9, 0.22, CHARCOAL)  # riving knife post
    it.box(-0.325, -0.0, 0.025, 0.4, 1.09, 0.02, STEEL_DARK)  # guard arm
    it.box(-0.325, 0.02, 0.09, 0.3, 0.985, 0.09, "glass", edges="faint")  # clear blade guard
    it.cylz(-0.325, 0.31, 0.04, 0.2, 0.52, CHARCOAL)  # height handwheel
    it.box(-0.12, 0.305, 0.09, 0.04, 0.6, 0.11, RED)  # emergency stop box
    it.cylz(-0.325, -0.33, 0.08, 0.1, 0.35, STEEL_DARK)  # dust port
    add(it, SHOP, ["saw", "circular saw", "woodworking", "rip saw", "cabinet saw", "power tool", "blade guard"], "table_saw", electric=True, slots=POWER)


def mitre_saw_stand() -> None:
    it = W("mitre_saw_stand", "Mitre saw on a stand", (1.9, 0.75, 1.35), "appliance")
    for sx in (-1, 1):
        for z in (-0.26, 0.26):
            it.box(sx * 0.4, z, 0.04, 0.04, 0, 0.8, STEEL_DARK)  # legs
        it.box(sx * 0.4, 0, 0.04, 0.5, 0.08, 0.03, STEEL_DARK)  # foot rail
        it.box(sx * 0.69, -0.26, 0.5, 0.04, 0.78, 0.04, STEEL)  # wing rails
        it.box(sx * 0.69, 0.26, 0.5, 0.04, 0.78, 0.04, STEEL)
        it.box(sx * 0.92, 0, 0.04, 0.56, 0.8, 0.04, STEEL_DARK)  # wing end bar
        it.box(sx * 0.9, 0, 0.05, 0.05, 0.84, 0.1, ORANGE)  # work stop
    it.box(0, -0.26, 0.9, 0.04, 0.78, 0.04, STEEL)  # top rails between the legs
    it.box(0, 0.26, 0.9, 0.04, 0.78, 0.04, STEEL)
    it.box(0, 0, 0.5, 0.45, 0.82, 0.05, CHARCOAL)  # saw base
    it.post(0, 0.02, 0.4, 0.87, 0.03, STEEL)  # turntable
    for sx in (-1, 1):
        it.box(sx * 0.27, -0.13, 0.32, 0.05, 0.9, 0.1, STEEL, edges="faint")  # fences
    it.box(0, -0.2, 0.22, 0.26, 0.9, 0.3, BLUE)  # motor housing
    it.box(0, -0.2, 0.08, 0.1, 1.2, 0.13, BLUE)  # pivot
    it.box(0, -0.02, 0.05, 0.35, 1.2, 0.04, BLUE)  # arm
    it.box(0, 0.0, 0.035, 0.34, 1.1, 0.17, CHARCOAL)  # upper blade guard
    it.cylx(0, 0.0, 0.006, 0.3, 1.05, "#d9dde0", **spin("x", 180))  # blade
    it.cylz(0, 0.24, 0.16, 0.035, 1.24, CHARCOAL)  # handle
    it.box(0, 0.16, 0.03, 0.14, 1.19, 0.05, CHARCOAL)
    it.cylz(0, -0.33, 0.08, 0.08, 1.0, ORANGE)  # dust port
    add(it, SHOP, ["mitre saw", "miter saw", "chop saw", "saw stand", "compound saw", "power tool"], "mitre_saw", electric=True, slots=POWER)


def bandsaw() -> None:
    it = W("bandsaw", "Bandsaw", (0.7, 0.6, 1.7), "appliance")
    it.box(0, 0.03, 0.46, 0.48, 0, 0.82, CHARCOAL)  # stand cabinet
    it.box(0, 0.03, 0.4, 0.4, 0.82, 0.03, STEEL_DARK)
    it.cylz(0.0, -0.1, 0.2, 0.42, 0.66, BLUE)  # lower wheel housing
    it.cylz(0.0, -0.1, 0.2, 0.42, 1.48, BLUE)  # upper wheel housing
    it.box(0.0, -0.1, 0.42, 0.2, 0.66, 0.82, BLUE)  # frame between the wheels
    it.cylz(0.0, 0.01, 0.03, 0.12, 1.07, ORANGE)  # tension knob
    it.cylz(0.0, 0.01, 0.025, 0.36, 0.66, STEEL_DARK, edges="faint")  # lower door
    it.cylz(0.0, 0.01, 0.025, 0.36, 1.48, STEEL_DARK, edges="faint")  # upper door
    it.box(-0.19, 0.12, 0.003, 0.02, 0.9, 0.7, "#cfd4d8")  # the cutting stretch of the blade
    it.box(-0.12, 0.05, 0.4, 0.42, 0.9, 0.035, STEEL)  # table
    it.box(-0.12, 0.05, 0.12, 0.12, 0.84, 0.06, STEEL_DARK)  # trunnion
    it.box(-0.19, 0.12, 0.025, 0.03, 0.935, 0.43, STEEL_DARK)  # guard post
    it.box(-0.19, 0.1, 0.055, 0.075, 1.35, 0.06, CHARCOAL)  # upper guide block
    it.box(0.2, 0.0, 0.1, 0.25, 0.4, 0.3, CHARCOAL)  # motor cover
    it.box(0.19, 0.25, 0.07, 0.03, 0.86, 0.09, RED)  # stop button
    add(it, SHOP, ["band saw", "bandsaw", "saw", "woodworking", "power tool", "metalworking"], "bandsaw", electric=True)


def bench_grinder() -> None:
    it = W("bench_grinder", "Bench grinder", (0.5, 0.24, 0.3), "appliance", )
    it.p("rbox", 0, 0, 0.3, 0.2, 0, 0.04, CHARCOAL, round=0.2)  # base
    it.cylx(0, 0, 0.3, 0.11, 0.15, BLUE)  # motor
    it.cylx(0, 0, 0.36, 0.05, 0.15, STEEL_DARK)  # spindle housing
    for sx in (-1, 1):
        it.cylx(sx * 0.2, 0, 0.04, 0.15, 0.15, "#b8946f", **spin("x", 180))  # wheel (grey stone / wire)
        it.box(sx * 0.16, 0.04, 0.11, 0.06, 0.04, 0.12, "glass", edges="faint")  # eye shield
        it.box(sx * 0.2, 0.055, 0.07, 0.04, 0.1, 0.03, STEEL)  # tool rest
    it.box(0, 0.1, 0.07, 0.025, 0.05, 0.05, RED)  # switch
    add(it, SHOP, ["grinder", "bench grinder", "sharpening", "power tool", "wire wheel"], "bench_grinder", electric=True, mount="surface", slots=POWER)


def welder_cart() -> None:
    it = W("welder_cart", "Welder on a cart", (0.56, 0.9, 1.0), "appliance")
    it.box(0, 0.05, 0.4, 0.8, 0.12, 0.03, CHARCOAL)  # lower deck
    it.box(0, 0.05, 0.4, 0.8, 0.5, 0.025, CHARCOAL)  # upper deck
    for sx in (-1, 1):
        it.box(sx * 0.19, -0.28, 0.025, 0.025, 0.12, 0.6, STEEL_DARK)  # uprights
        it.box(sx * 0.19, 0.3, 0.025, 0.025, 0.12, 0.4, STEEL_DARK)
        it.cylx(sx * 0.245, -0.3, 0.04, 0.3, 0.15, RUBBER)  # rear wheels
        it.cylx(sx * 0.2, 0.4, 0.03, 0.1, 0.05, RUBBER)  # front castors
    it.box(0, -0.34, 0.4, 0.03, 0.55, 0.45, STEEL_DARK)  # back bottle holder
    it.post(0, -0.3, 0.23, 0.14, 0.76, "#2f6f9f")  # gas cylinder
    it.p("sphere", 0, -0.3, 0.22, 0.22, 0.88, 0.1, "#2f6f9f")  # bottle shoulder
    it.post(0, -0.3, 0.05, 0.97, 0.03, STEEL)  # valve
    it.p("rbox", 0, 0.05, 0.36, 0.58, 0.53, 0.3, YELLOW, round=0.1)  # power source
    it.box(0, 0.345, 0.3, 0.01, 0.62, 0.15, CHARCOAL)  # control panel
    for sx in (-0.09, 0.09):
        it.cylz(sx, 0.355, 0.02, 0.06, 0.7, STEEL)  # knobs
    it.p("sphere", 0, 0.352, 0.025, 0.02, 0.77, 0.025, GREEN, bind={"slot": "status", "kind": "blink"})  # power lamp
    it.cylx(0.0, 0.1, 0.2, 0.18, 0.72, CHARCOAL)  # wire spool housing
    it.p("cyl", 0.24, 0.3, 0.03, 0.03, 0.55, 0.16, STEEL_DARK)  # torch hook
    it.cylz(0.17, 0.33, 0.1, 0.03, 0.78, ORANGE)  # torch lead
    add(it, SHOP, ["welder", "mig welder", "welding", "arc", "gas bottle", "metalworking"], "welder_cart", electric=True, slots=[{"id": "status", "kind": "status", "name": {"en": "Power lamp"}}])


def air_compressor() -> None:
    it = W("air_compressor", "Air compressor", (0.8, 0.34, 0.66), "appliance")
    it.cylx(0, 0, 0.62, 0.3, 0.22, RED)  # tank
    for sx in (-1, 1):
        it.p("sphere", sx * 0.31, 0, 0.18, 0.3, 0.07, 0.3, RED)  # rounded tank ends
    it.box(0.3, 0, 0.1, 0.26, 0, 0.07, CHARCOAL)  # foot
    it.cylx(-0.3, 0.0, 0.06, 0.16, 0.08, RUBBER)  # wheel
    it.box(0.0, 0, 0.5, 0.2, 0.37, 0.05, CHARCOAL)  # pump deck
    it.cylx(0.08, 0, 0.3, 0.14, 0.49, STEEL_DARK)  # motor
    it.box(-0.17, 0, 0.18, 0.18, 0.42, 0.14, STEEL)  # pump head
    it.cylx(-0.31, 0, 0.03, 0.12, 0.49, STEEL_DARK, **spin("x", 180))  # flywheel
    it.cylz(0.22, 0.12, 0.03, 0.08, 0.56, "#f4f4f2")  # pressure gauges
    it.cylz(0.12, 0.12, 0.03, 0.08, 0.56, "#f4f4f2")
    it.box(0.17, 0.08, 0.05, 0.05, 0.42, 0.09, RED)  # regulator block
    add(it, SHOP, ["compressor", "air compressor", "air tool", "tank", "pneumatic", "50 litre"], "air_compressor", electric=True, slots=POWER)


def workshop_vacuum() -> None:
    it = W("workshop_vacuum", "Workshop vacuum", (0.42, 0.42, 0.62), "appliance")
    it.p("lathe", 0, 0, 0.38, 0.38, 0.08, 0.34, YELLOW, profile=[[0.0, 0.0], [0.9, 0.0], [1, 0.1], [1, 1], [0.0, 1]])  # drum
    it.p("rbox", 0, 0, 0.4, 0.4, 0.42, 0.14, CHARCOAL, round=0.25)  # motor head
    it.box(0, 0, 0.2, 0.2, 0.56, 0.06, YELLOW)  # carry handle
    it.cylz(0.0, 0.13, 0.08, 0.06, 0.72 * 0.5 + 0.02, CHARCOAL)  # hose inlet (low front)
    it.cylx(0.17, 0.12, 0.06, 0.06, 0.3, STEEL_DARK)
    for sx, sz in ((-1, -1), (1, -1), (-1, 1), (1, 1)):
        it.post(sx * 0.11, sz * 0.11, 0.05, 0.0, 0.08, RUBBER)  # castors, under the drum (#611: they stood outside it)
    it.box(-0.1, 0.19, 0.06, 0.025, 0.46, 0.05, RED)  # switch
    add(it, SHOP, ["vacuum", "wet and dry", "shop vac", "dust extractor", "hoover", "cleaning"], "workshop_vacuum", electric=True)


def pressure_washer() -> None:
    it = W("pressure_washer", "Pressure washer", (0.4, 0.42, 0.65), "appliance")
    it.p("rbox", 0, 0, 0.3, 0.3, 0.1, 0.34, "#e0b400", round=0.2)  # body
    it.box(0, 0.0, 0.3, 0.3, 0.44, 0.03, CHARCOAL)  # top deck
    it.p("rbox", 0, 0.0, 0.2, 0.14, 0.47, 0.03, CHARCOAL, round=0.4)  # pump cap
    it.box(0, 0.16, 0.2, 0.02, 0.28, 0.12, CHARCOAL)  # control panel
    it.cylz(0.0, 0.17, 0.02, 0.05, 0.38, RED)  # switch
    it.bar(0, -0.15, 0, -0.18, 0.4, 0.62, 0.03, CHARCOAL)  # telescopic handle (two uprights)
    it.box(0, -0.18, 0.2, 0.03, 0.6, 0.03, CHARCOAL)
    it.cylx(-0.17, -0.1, 0.04, 0.18, 0.09, RUBBER)  # wheels
    it.cylx(0.17, -0.1, 0.04, 0.18, 0.09, RUBBER)
    it.post(0.0, 0.1, 0.1, 0.0, 0.1, CHARCOAL)  # front foot, up to the body (#611: it stood apart under it)
    it.cylz(0.12, 0.12, 0.08, 0.03, 0.2, STEEL)  # hose connector
    it.cylx(0.165, 0.04, 0.03, 0.2, 0.36, BLUE)  # hose coil on the side, against the body
    add(it, ["garage", "utility", "shed", "workshop"], ["pressure washer", "jet wash", "power washer", "cleaning", "karcher"], "pressure_washer", electric=True)


# ------------------------------------------------------------------------------------------------ storage
def workshop_cabinet() -> None:
    it = W("workshop_cabinet", "Workshop cabinet", (0.92, 0.52, 1.8), "storage")
    hollow(it, 0, -0.02, 0.92, 0.46, 0.05, 1.75, LOCKER)  # carcass, open behind the doors
    it.box(0, -0.02, 0.9, 0.42, 0.0, 0.05, CHARCOAL, fix="h")  # plinth
    for sx, hinge in ((-1, "left"), (1, "right")):
        b = {"slot": "doors", "kind": "open", "hinge": hinge, "amount": 100}
        it.box(sx * 0.2275, 0.22, 0.455, 0.02, 0.08, 1.65, "#7d8d9d", edges="faint", bind=b)  # door
        it.box(sx * 0.04, 0.24, 0.025, 0.02, 0.8, 0.22, STEEL, bind=b)  # handle
        for i in range(3):
            it.box(sx * 0.2275, 0.2325, 0.3, 0.005, 1.48 - i * 0.04, 0.015, CHARCOAL, bind=b)  # louvre slots
    it.box(0.0, -0.02, 0.84, 0.44, 0.45, 0.02, STEEL_DARK)  # shelves seen when open
    it.box(0.0, -0.02, 0.84, 0.44, 0.9, 0.02, STEEL_DARK)
    it.box(0.0, -0.02, 0.84, 0.44, 1.35, 0.02, STEEL_DARK)
    add(it, SHOP, ["steel cabinet", "tool cabinet", "storage cabinet", "garage cabinet", "double door", "cupboard"], "workshop_cabinet", slots=[{"id": "doors", "kind": "contact", "name": {"en": "Doors"}}])


def locker(n: int) -> None:
    width = 0.3 * n
    it = W(f"locker_{n}", f"Locker, {n} doors", (width, 0.5, 1.8), "storage")
    hollow(it, 0, -0.02, width, 0.46, 0.05, 1.75, "#59656f")  # carcass, open behind the doors
    it.box(0, -0.02, width - 0.02, 0.42, 0, 0.05, CHARCOAL, fix="h")  # plinth
    for col in range(n):
        cx = -width / 2 + 0.15 + 0.3 * col
        if col:
            it.box(-width / 2 + 0.3 * col, -0.02, 0.016, 0.44, 0.07, 1.71, "#59656f")  # divider between lockers
        it.box(cx, -0.02, 0.27, 0.42, 1.45, 0.015, "#59656f")  # hat shelf
        it.p("cyl", cx, 0.0, 0.284, 0.012, 1.38, 0.012, STEEL, axis="x")  # hanging rail, wall to wall
    pairs = [(i, i + 1) for i in range(0, n, 2)]
    slots = []
    for pi, (a, b) in enumerate(pairs):
        sid = "doors" if len(pairs) == 1 else f"doors_{pi + 1}"
        slots.append({"id": sid, "kind": "contact", "name": {"en": "Doors" if len(pairs) == 1 else f"Doors {pi + 1}"}})
        for col, hinge in ((a, "left"), (b, "right")):
            cx = -width / 2 + 0.15 + 0.3 * col
            bd = {"slot": sid, "kind": "open", "hinge": hinge, "amount": 105}
            it.box(cx, 0.22, 0.292, 0.02, 0.06, 1.68, LOCKER, edges="faint", bind=bd)  # door
            hx = cx + (0.1 if hinge == "left" else -0.1)
            it.box(hx, 0.24, 0.025, 0.02, 0.85, 0.12, STEEL, bind=bd)  # handle
            for k in range(4):
                it.box(cx, 0.2315, 0.18, 0.003, 1.5 - k * 0.04, 0.012, CHARCOAL, bind=bd)  # upper vents
            for k in range(3):
                it.box(cx, 0.2315, 0.18, 0.003, 0.18 + k * 0.04, 0.012, CHARCOAL, bind=bd)  # lower vents
            it.box(cx, 0.2315, 0.07, 0.003, 1.62, 0.03, "#e8edf0", bind=bd)  # number plate
    add(it, SHOP + ["bootroom", "cloakroom"], ["locker", "lockers", "steel locker", "staff locker", "vented", "changing room"], "locker", f"{n} doors", slots=slots)


def boltless_shelving(width: float) -> None:
    cm = round(width * 100)
    it = W(f"boltless_shelving_{cm}", f"Boltless shelving {cm} cm", (width, 0.4, 1.8), "storage")
    for sx in (-1, 1):
        for sz in (-1, 1):
            it.box(sx * (width / 2 - 0.02), sz * 0.18, 0.04, 0.04, 0, 1.8, BLUE)  # uprights
    levels = [0.2, 0.58, 0.96, 1.34, 1.72]
    for y in levels:
        it.box(0, 0, width - 0.02, 0.38, y + 0.04, 0.016, "#d9c8a4")  # chipboard deck
        for sz in (-1, 1):
            it.box(0, sz * 0.185, width - 0.04, 0.025, y, 0.04, ORANGE)  # box beams
    add(it, SHOP + ["cellar", "utility"], ["boltless", "rivet shelving", "garage shelving", "racking", "steel shelves", "heavy duty"], "boltless_shelving", f"{cm} cm")


def tyre_rack() -> None:
    it = W("tyre_rack", "Tyre rack", (1.45, 0.72, 1.35), "storage")
    for sx in (-1, 1):
        for sz in (-1, 1):
            it.box(sx * 0.7, sz * 0.33, 0.05, 0.05, 0, 1.35, STEEL_DARK)  # uprights
    for y in (0.1, 0.5, 0.9):
        for sz in (-1, 1):
            it.box(0, sz * 0.33, 1.4, 0.04, y, 0.04, YELLOW)  # beams along x
        for sx in (-1, 1):
            it.box(sx * 0.7, 0, 0.04, 0.62, y + 0.02, 0.02, YELLOW)  # side rails
        for tx in (-0.34, 0.34):
            it.p("lathe", tx, 0, 0.64, 0.64, y + 0.04, 0.2, RUBBER, profile=[[0.55, 0], [0.9, 0.05], [1, 0.25], [1, 0.75], [0.9, 0.95], [0.6, 1], [0.58, 0.7], [0.58, 0.3]])  # tyre
    it.box(0, 0, 1.4, 0.04, 1.31, 0.04, STEEL_DARK)  # top bar
    add(it, SHOP, ["tyre rack", "tire rack", "wheel rack", "tyre storage", "winter tyres"], "tyre_rack")


# ------------------------------------------------------------------------------------------------ bikes
def bike_repair_stand() -> None:
    it = W("bike_repair_stand", "Bike repair stand", (0.95, 0.95, 1.55), "household")
    for ang in (0, 120, 240):
        a = math.radians(ang)
        it.bar(0.42 * math.sin(a), 0.42 * math.cos(a), 0.03 * math.sin(a), 0.03 * math.cos(a), 0.0, 0.2, 0.04, STEEL_DARK)  # tripod legs
        it.post(0.42 * math.sin(a), 0.42 * math.cos(a), 0.06, 0.0, 0.02, RUBBER)  # feet
    it.post(0, 0, 0.07, 0.1, 0.85, STEEL)  # lower column
    it.post(0, 0, 0.05, 0.9, 0.5, "#c9ced2")  # telescopic upper column
    it.box(0, 0, 0.1, 0.1, 1.38, 0.06, CHARCOAL)  # clamp head
    it.box(0, 0.2, 0.05, 0.4, 1.4, 0.05, STEEL_DARK)  # boom
    it.box(0, 0.4, 0.09, 0.07, 1.31, 0.14, CHARCOAL)  # jaw block
    it.box(0, 0.43, 0.11, 0.03, 1.32, 0.12, RED)  # jaw
    it.box(0.0, -0.17, 0.05, 0.2, 1.38, 0.03, STEEL_DARK)  # counter-boom
    it.box(0.2, 0.0, 0.14, 0.14, 0.62, 0.02, CHARCOAL)  # tool tray
    it.box(0.27, 0.0, 0.02, 0.14, 0.62, 0.04, CHARCOAL)
    it.cylx(0.1, 0.0, 0.1, 0.03, 0.64, STEEL)  # tray arm
    add(it, SHOP + ["garage"], ["bike stand", "bicycle repair", "workstand", "maintenance", "cycling", "tripod base"], "bike_repair_stand")


def wall_bike_holder() -> None:
    it = W("wall_bike_holder_2", "Wall bike holder, 2 bikes", (0.9, 0.34, 0.24), "household")
    it.box(0, -0.16, 0.9, 0.02, 0.0, 0.24, "wood")  # backing board
    it.box(0, -0.145, 0.88, 0.012, 0.08, 0.08, STEEL_DARK)  # steel rail
    for sx in (-1, 1):
        x = sx * 0.2
        it.box(x, -0.04, 0.05, 0.24, 0.1, 0.045, STEEL_DARK)  # arm out
        it.box(x, 0.065, 0.05, 0.045, 0.1, 0.12, STEEL_DARK)  # hook up
        it.box(x, 0.08, 0.055, 0.03, 0.1, 0.1, RUBBER)  # rubber tip
        it.post(x, -0.12, 0.05, 0.1, 0.012, STEEL)  # screw head
    add(it, SHOP + ["bootroom", "hall"], ["bike hook", "bike rack", "cycle storage", "hanger", "bicycle holder"], "wall_bike_holder", "2 bikes", mount="wall", wall_y=1.7)


def ebike_charging_station() -> None:
    it = W("ebike_charging_station", "E-bike charging station", (0.5, 0.14, 0.34), "energy")
    it.box(0, -0.03, 0.5, 0.08, 0, 0.34, CHARCOAL)  # housing
    it.box(0, 0.02, 0.46, 0.01, 0.03, 0.28, STEEL_DARK, edges="faint")  # front plate
    for sx in (-1, 1):
        x = sx * 0.12
        it.cylz(x, 0.04, 0.03, 0.06, 0.14, STEEL)  # socket ring
        it.cylz(x, 0.06, 0.015, 0.04, 0.14, "#0e0f10")  # socket face
        it.p("sphere", x, 0.03, 0.028, 0.02, 0.24, 0.028, GREEN, bind={"slot": "status", "kind": "blink"} if sx < 0 else {"slot": "status2", "kind": "blink"})  # LED
    it.box(0, 0.025, 0.12, 0.01, 0.27, 0.04, "#e8edf0")  # label
    add(it, ["garage", "shed", "bootroom", "utility", "workshop"], ["e-bike", "ebike", "bike charger", "battery charging", "charging point", "socket"], "ebike_charging_station", electric=True, mount="wall", wall_y=1.0,
        slots=[{"id": "status", "kind": "status", "name": {"en": "Left socket"}}, {"id": "status2", "kind": "status", "name": {"en": "Right socket"}}])


# ------------------------------------------------------------------------------------------------ car park
def car_lift() -> None:
    it = W("car_lift_two_post", "Two-post car lift", (3.4, 1.3, 3.6), "household")
    it.box(0, 0, 3.0, 0.7, 0.0, 0.02, STEEL_DARK)  # floor plate with the cable cover
    for sx in (-1, 1):
        x = sx * 1.4
        it.box(x, 0, 0.5, 1.3, 0.0, 0.03, STEEL_DARK)  # base plate
        it.box(x, 0, 0.3, 0.6, 0.03, 3.55, BLUE)  # column
        it.box(x, 0, 0.26, 0.5, 3.55, 0.03, STEEL_DARK)  # top cap
        it.box(x - sx * 0.19, 0, 0.1, 0.5, 0.2, 0.45, ORANGE)  # carriage
        it.box(x - sx * 0.3, -0.34, 0.1, 0.6, 0.22, 0.12, STEEL_DARK)  # rear arm
        it.box(x - sx * 0.3, 0.34, 0.1, 0.6, 0.22, 0.12, STEEL_DARK)  # front arm
        it.post(x - sx * 0.3, -0.6, 0.09, 0.34, 0.04, RUBBER)  # rubber pads
        it.post(x - sx * 0.3, 0.6, 0.09, 0.34, 0.04, RUBBER)
    it.box(1.52, 0.27, 0.12, 0.13, 1.15, 0.5, CHARCOAL)  # control unit
    it.p("sphere", 1.52, 0.337, 0.025, 0.02, 1.52, 0.03, GREEN, bind={"slot": "status", "kind": "blink"})
    it.box(1.52, 0.335, 0.05, 0.015, 1.3, 0.08, RED)  # emergency stop
    add(it, ["garage", "workshop", "carport"], ["car lift", "garage hoist", "hoist", "mot", "garage equipment", "two post"], "car_lift", electric=True, slots=[{"id": "status", "kind": "status", "name": {"en": "Power lamp"}}])


def wheel_stops() -> None:
    it = W("wheel_stops_pair", "Wheel stops, pair", (2.0, 0.17, 0.12), "household")
    for sx in (-1, 1):
        x = sx * 0.7
        it.p("loft", x, 0, 0.6, 0.17, 0, 0.11, RUBBER, tx=x, tz=-0.025, tw=0.6, td=0.1)  # wedge: sloped front, flat top
        it.p("loft", x, 0, 0.12, 0.1705, 0.0, 0.1105, YELLOW, tx=x, tz=-0.025, tw=0.12, td=0.1005)  # reflective stripe
        for k in (-0.2, 0.2):
            it.post(x + k, -0.025, 0.03, 0.11, 0.008, STEEL)  # bolt heads
    add(it, ["garage", "carport", "garden"], ["wheel stop", "parking stop", "kerb", "car park", "parking block", "bay"], "wheel_stops", "pair")


def traffic_light() -> None:
    it = W("parking_traffic_light", "Parking traffic light", (0.17, 0.15, 0.5), "household")
    it.box(0, -0.025, 0.17, 0.1, 0.0, 0.5, CHARCOAL)  # housing
    for i, (col, slot, name) in enumerate(((RED, "stop", "Red"), (YELLOW, "wait", "Amber"), (GREEN, "go", "Green"))):
        yc = 0.4 - i * 0.15
        it.cylz(0, 0.03, 0.02, 0.11, yc, col, bind={"slot": slot, "kind": "glow"})  # lamp
        it.box(0, 0.045, 0.13, 0.03, yc + 0.055, 0.015, CHARCOAL)  # hood
    add(it, ["garage", "carport", "workshop"], ["traffic light", "parking sensor", "stop light", "park assist", "signal", "red green"], "parking_traffic_light", mount="wall", wall_y=1.2,
        electric=True, slots=[{"id": "stop", "kind": "glow", "name": {"en": "Red lamp"}}, {"id": "wait", "kind": "glow", "name": {"en": "Amber lamp"}}, {"id": "go", "kind": "glow", "name": {"en": "Green lamp"}}])


def parking_signal() -> None:
    it = W("parking_signal_light", "Parking signal light, red/green", (0.22, 0.12, 0.22), "household")
    it.box(0, -0.02, 0.22, 0.08, 0.0, 0.22, CHARCOAL)
    it.cylz(0, 0.03, 0.02, 0.16, 0.11, GREEN, bind={"slot": "signal", "kind": "blink"})  # one lamp: green fine, red a fault
    add(it, ["garage", "carport", "workshop"], ["parking sensor", "park assist", "distance light", "traffic light", "red green", "stop light"], "parking_signal_light", electric=True, mount="wall", wall_y=1.2,
        slots=[{"id": "signal", "kind": "status", "name": {"en": "Signal (green = free, red = stop)"}}])


# ------------------------------------------------------------------------------------------------ appliances and outdoor
def drinks_fridge() -> None:
    it = W("drinks_fridge", "Drinks fridge", (0.6, 0.64, 1.85), "appliance")
    it.box(0, 0, 0.6, 0.6, 0.0, 0.05, CHARCOAL, fix="h")
    hollow(it, 0, -0.015, 0.6, 0.57, 0.05, 1.8, "#2b2f33", t=0.03)  # carcass, open behind the glass door
    it.box(0, 0.285, 0.5, 0.03, 0.08, 1.5, "glass", edges="faint", bind={"slot": "door", "kind": "open", "hinge": "right", "amount": 100})  # glass door
    it.box(-0.265, 0.29, 0.02, 0.025, 0.6, 0.5, STEEL, bind={"slot": "door", "kind": "open", "hinge": "right", "amount": 100})  # handle
    for y in (0.4, 0.75, 1.1, 1.45):
        it.box(0, -0.01, 0.54, 0.5, y, 0.015, STEEL)  # shelves, side to side in the carcass
        for bx in (-0.19, -0.095, 0.0, 0.095, 0.19):
            it.post(bx, -0.02, 0.07, y + 0.015, 0.23, "#2d7a4a" if bx < 0 else "#a97b34") if y in (0.75, 1.1) else None
    it.box(0, 0.255, 0.54, 0.01, 1.76, 0.07, "#7fe3ff", edges="faint")  # light bar / lit sign
    add(it, GARAGE + ["kitchen", "games"], ["drinks fridge", "bottle cooler", "beer fridge", "display fridge", "glass door fridge", "garage fridge"], "drinks_fridge", electric=True,
        slots=[{"id": "door", "kind": "contact", "name": {"en": "Door"}}])


def snow_blower() -> None:
    it = W("snow_blower", "Snow blower", (0.72, 1.15, 1.05), "outdoor")
    # the auger housing open at the front, with the auger in it (#611: a closed grey front read as a box)
    it.box(0, 0.3, 0.7, 0.14, 0.12, 0.34, RED)  # housing back
    it.box(0, 0.44, 0.7, 0.14, 0.42, 0.04, RED)  # housing top
    for sx in (-1, 1):
        it.box(sx * 0.335, 0.44, 0.03, 0.14, 0.12, 0.3, RED)  # housing sides
    it.cylx(0, 0.42, 0.64, 0.2, 0.27, YELLOW)  # auger
    it.box(0, 0.53, 0.7, 0.04, 0.12, 0.04, STEEL_DARK)  # scraper bar
    it.p("rbox", 0, 0.0, 0.34, 0.45, 0.28, 0.32, RED, round=0.2)  # engine
    it.p("rbox", 0, -0.08, 0.2, 0.2, 0.6, 0.12, CHARCOAL, round=0.3)  # fuel tank
    it.post(0.0, 0.22, 0.13, 0.44, 0.38, RED)  # chute base
    it.post(0.0, 0.22, 0.17, 0.82, 0.07, CHARCOAL)  # chute swivel
    it.box(0.0, 0.26, 0.17, 0.2, 0.86, 0.12, YELLOW)  # chute deflector
    it.cylx(-0.31, 0.12, 0.1, 0.4, 0.2, RUBBER)  # wheels
    it.cylx(0.31, 0.12, 0.1, 0.4, 0.2, RUBBER)
    for sx in (-1, 1):
        it.bar(sx * 0.15, -0.1, sx * 0.19, -0.5, 0.45, 1.0, 0.03, CHARCOAL)  # handles
    it.box(0.0, -0.5, 0.42, 0.04, 0.98, 0.03, CHARCOAL)  # handle bar
    it.box(0.0, -0.46, 0.34, 0.06, 0.88, 0.08, YELLOW)  # control panel
    add(it, ["garage", "shed", "garden"], ["snow", "snow blower", "snow thrower", "winter", "petrol", "auger"], "snow_blower")


# ------------------------------------------------------------------------------------------------ lights
def hex_grid() -> None:
    R = 0.15
    gap = 0.012
    d = math.sqrt(3) * R + gap * 2
    centres = [(0.0, 0.0)] + [(d * math.cos(math.radians(30 + 60 * k)), d * math.sin(math.radians(30 + 60 * k))) for k in range(6)]
    W_ = 2 * max(abs(c[0]) for c in centres) + 2 * R
    D_ = 2 * max(abs(c[1]) for c in centres) + math.sqrt(3) * R
    it = W("hex_led_ceiling_grid", "Hexagon LED ceiling lights", (math.ceil((W_ + 0.02) * 1000) / 1000, math.ceil((D_ + 0.02) * 1000) / 1000, 0.04), "lamp")
    bw, bd = 2 * R, math.sqrt(3) * R
    for cx, cz in centres:
        it.p("poly", cx, cz, bw + 0.02, bd + 0.02, 0.0, 0.012, CHARCOAL, axis="y", pts=hex_pts(R + 0.01, bw + 0.02, bd + 0.02))  # frame
        it.p("poly", cx, cz, bw, bd, 0.012, 0.025, "white", axis="y", glow=True, pts=hex_pts(R * 0.93, bw, bd))  # diffuser
    add(it, ["garage", "workshop", "utility", "office", "hobby"], ["hexagon light", "honeycomb light", "led panel", "garage light", "ceiling light", "led grid"], "hex_led_ceiling_grid", electric=True, mount="ceiling", light="panel")


def tripod_work_light() -> None:
    it = W("tripod_work_light", "Work light on a tripod", (0.7, 0.7, 1.7), "lamp")
    for ang in (0, 120, 240):
        a = math.radians(ang)
        it.bar(0.32 * math.sin(a), 0.32 * math.cos(a), 0.0, 0.0, 0.0, 0.95, 0.03, YELLOW)  # splayed legs
        it.post(0.32 * math.sin(a), 0.32 * math.cos(a), 0.05, 0.0, 0.015, RUBBER)
    it.post(0, 0, 0.06, 0.8, 0.2, CHARCOAL)  # collar
    it.post(0, 0, 0.04, 0.95, 0.6, STEEL)  # mast
    it.box(0, 0, 0.08, 0.06, 1.5, 0.05, CHARCOAL)  # yoke block
    it.box(0, 0, 0.5, 0.04, 1.4, 0.03, STEEL_DARK)  # yoke bar
    it.p("rbox", 0, 0.0, 0.46, 0.09, 1.25, 0.38, YELLOW, round=0.12)  # lamp head
    it.box(0, 0.047, 0.42, 0.006, 1.28, 0.32, "white", glow=True)  # LED panel
    add(it, SHOP + ["garden", "hobby"], ["work light", "site light", "led floodlight", "tripod light", "builders light", "worklight"], "tripod_work_light", electric=True, light="floor")


def batten(length: float) -> None:
    cm = round(length * 100)
    it = W(f"workshop_batten_{cm}", f"Workshop batten light {cm} cm", (length, 0.075, 0.06), "lamp")
    it.box(0, 0, length, 0.075, 0.03, 0.03, "white")  # body
    it.box(0, 0, length - 0.04, 0.06, 0.0, 0.035, "white", glow=True)  # diffuser
    for sx in (-1, 1):
        it.box(sx * (length / 2 - 0.01), 0, 0.02, 0.075, 0.0, 0.06, STEEL_DARK)  # end caps
    add(it, GARAGE + ["shed", "cellar", "loft"], ["batten", "led batten", "strip light", "tube light", "garage light", "fluorescent"], "workshop_batten", f"{cm} cm", electric=True, mount="ceiling", light="strip")


def build() -> None:
    table_saw()
    mitre_saw_stand()
    bandsaw()
    bench_grinder()
    welder_cart()
    air_compressor()
    workshop_vacuum()
    pressure_washer()
    workshop_cabinet()
    locker(2)
    locker(4)
    boltless_shelving(0.9)
    boltless_shelving(1.2)
    tyre_rack()
    bike_repair_stand()
    wall_bike_holder()
    ebike_charging_station()
    car_lift()
    wheel_stops()
    traffic_light()
    parking_signal()
    drinks_fridge()
    snow_blower()
    hex_grid()
    tripod_work_light()
    batten(1.2)
    batten(1.5)


def main() -> None:
    build()
    if BAD:
        raise SystemExit(chr(10).join(BAD))
    write_pack(
        PACK,
        "Garage & workshop",
        "Workshop machines, garage storage, lockers, a two-post car lift, wheel stops, a parking traffic light, bike stands, an e-bike charging station and workshop lights at true UK sizes, modelled for Home 3D from simple shapes. Ships with the app and works offline.",
        ITEMS,
        release=2,
        release_note="Visual review (#611): lockers, cabinet and drinks fridge open onto their insides; castors, feet and the hose reel touch the body; the snow blower shows its auger.",
    )


if __name__ == "__main__":
    main()
