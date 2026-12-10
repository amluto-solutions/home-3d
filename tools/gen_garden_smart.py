"""Add the smart garden items (#605) to the bundled pack amluto.outdoor.

    python tools/gen_garden_smart.py

Our own designs from boxes, cylinders, spheres, lathes, lofts and flat outlines (`poly`), at true UK sizes: a robot
mower with its charging dock, irrigation (pop-up and oscillating sprinklers, a drip line, a smart water timer), a pond
with edge stones, a pond pump with a fountain, a bird bath, a water butt on its stand, a hammock on a frame, a swing
seat, a beehive, a dog kennel, bike, bin and log stores, a smart parcel box, a garden tap, festoon lights and a kit of
three spike spots.

Linkable items:
- The robot mower drives over the lawn by its dock from a `lawn_mower` entity like the robot vacuums do (its id ends in
  `robot_mower`; the dock's parts lie at the back, the mower's own parts in front of it, z > 0.05, see packs.ts).
- Sprinklers, the drip line and the fountain: a "level" live part on a valve or switch slot, so the water shows while
  the valve is open (or the pump runs) and is gone while it is closed.
- The water timer: a status light on its valve. The parcel box's lid opens with its lock or contact. The bike store's
  doors open with a door contact. Festoon lights and spike spots are lamps (`light`), linked to a light or a switch.

Hose reels, bollards, a spike light and the wood burner's log store were already in the packs; a chicken coop comes
with the pets work (#603). The items are added to the pack folder (the rest of the pack is kept).
"""

from __future__ import annotations

import math

from gen_festive import FI, arc_band, bar
from pack_builder import add_items

PACK = "amluto.outdoor"
RELEASE = 12  # 10 was #605's, 11 #610's
NOTE = "Release 12: run 25 review (#611): the bike stores hollow behind their doors, the swing seat's legs on the ground, the boat trailer's frame on its axle."  # 10 was #605's

WATER = "#9fd6f5"
SLATE = "#3c4045"
GALV = "#a9adb0"
BRASS = "#c8a04a"

ITEMS: list[FI] = []


def done(it: FI, tags: list[str], *, rooms: list[str] | None = None, family: str | None = None, variant: str | None = None, **extra) -> FI:
    meta: dict = {"room": rooms or ["garden"], "tags": tags[:12]}
    if family:
        meta["family"] = family
        meta["variant"] = {"en": variant or ""}
    meta.update(extra)
    it.meta = meta
    ITEMS.append(it)
    return it


def water_slot(name: str = "Water valve", domains: list[str] | None = None, slot: str = "water") -> dict:
    return {"slots": [{"id": slot, "kind": "level", "name": {"en": name}, "domains": domains or ["valve", "switch", "input_boolean"]}]}


def flows(slot: str = "water") -> dict:
    """A water part: shown while its valve is open (or its pump runs), gone while it is closed."""
    return {"bind": {"slot": slot, "kind": "level"}}


# ----------------------------------------------------------------------------- robot mower


def robot_mower() -> None:
    """The dock at the back (z < 0), the mower in front of it: the viewer drives the mower's parts (z > 0.05 of the
    depth) as the robot. Its blade disc is its largest disc, so the robot turns about the middle of the mower."""
    W, D, H = 0.56, 0.98, 0.28
    it = FI("robot_mower", "Robot mower with charging dock", (W, D, H), "outdoor")
    # dock: a ribbed charging plate the mower drives onto and the charging post behind it
    it.p("loft", 0, -0.24, 0.5, 0.48, 0, 0.025, "#3a3d42", tx=0, tz=-0.25, tw=0.48, td=0.46)
    for i in range(4):
        it.box(0, -0.4 + i * 0.1, 0.44, 0.015, 0.025, 0.006, "#2e3135")
    it.p("rbox", 0, -0.42, 0.3, 0.1, 0.025, 0.2, "#2c2f33", round=0.3)
    it.box(0, -0.42, 0.32, 0.12, 0.225, 0.02, "#e08a2c")
    it.box(-0.06, -0.36, 0.03, 0.03, 0.07, 0.03, GALV)
    it.box(0.06, -0.36, 0.03, 0.03, 0.07, 0.03, GALV)
    it.box(0, -0.367, 0.04, 0.005, 0.18, 0.02, "#41c46b")
    # mower: chassis, shell, lid, stop button, wheels, front castors, blade disc, bumper and handle
    it.cyl(0, 0.27, 0.24, 0.24, 0.03, 0.012, "#8a8d91")
    it.p("rbox", 0, 0.26, 0.4, 0.46, 0.05, 0.09, "#2c2f33", round=0.3)
    it.p("rbox", 0, 0.26, 0.38, 0.46, 0.11, 0.14, "#d6d9d2", round=0.4)
    it.box(0, 0.2, 0.18, 0.13, 0.25, 0.008, "#2c2f33")
    it.cyl(0, 0.33, 0.07, 0.07, 0.25, 0.022, "#d8342c")
    for sx in (-1, 1):
        it.cyl(sx * 0.235, 0.13, 0.05, 0.22, 0, 0.22, "#25262a", axis="x")
        it.cyl(sx * 0.235, 0.13, 0.055, 0.1, 0.06, 0.1, "#6b6e72", axis="x")
        it.cyl(sx * 0.12, 0.44, 0.04, 0.07, 0, 0.07, "#25262a", axis="x")
    it.box(0, 0.47, 0.32, 0.02, 0.07, 0.05, "#2c2f33")
    it.box(0, 0.07, 0.16, 0.03, 0.22, 0.03, "#2c2f33")
    done(it, ["robot mower", "robotic mower", "automower", "lawn", "grass", "charging dock", "lawn mower", "autonomous", "smart garden"],
         family="lawn_mower", variant="Robotic with charging dock", electric=True)


# ----------------------------------------------------------------------------- irrigation


def sprinkler_popup() -> None:
    it = FI("sprinkler_popup", "Pop-up sprinkler", (0.8, 0.8, 0.45), "outdoor")
    it.cyl(0, 0, 0.07, 0.07, 0, 0.02, "#2a2c2e")
    it.cyl(0, 0, 0.03, 0.03, 0.02, 0.08, "#5a5d61")
    it.cyl(0, 0, 0.04, 0.04, 0.1, 0.02, "#2a2c2e")
    # a ring of spray rising and falling away from the head
    it.lathe(0, 0, 0.8, 0.8, 0.12, 0.33, WATER, [[0.04, 0], [0.35, 0.55], [0.7, 0.9], [0.9, 1], [1, 0.7], [0.75, 0.75], [0.3, 0.45], [0, 0.3]], **flows())
    done(it, ["sprinkler", "pop-up", "irrigation", "lawn", "watering", "smart garden", "valve"], family="sprinkler", variant="Pop-up", **water_slot())


def sprinkler_oscillating() -> None:
    it = FI("sprinkler_oscillating", "Oscillating sprinkler", (1.4, 0.5, 1.0), "outdoor")
    it.p("rbox", 0, 0, 0.46, 0.17, 0, 0.05, "#3f8f4a", round=0.4)
    it.box(-0.2, 0, 0.04, 0.12, 0.05, 0.05, "#3f8f4a")
    it.box(0.2, 0, 0.04, 0.12, 0.05, 0.05, "#3f8f4a")
    it.cyl(0, 0, 0.4, 0.035, 0.07, 0.035, GALV, axis="x")
    it.cyl(-0.25, 0, 0.06, 0.05, 0.06, 0.05, "#e0e0dc", axis="x")
    it.cyl(-0.29, 0.06, 0.03, 0.07, 0.02, 0.03, "#2f6b39", axis="z")
    # the curtain of water: an arch of jets across the lawn
    it.poly(arc_band(0, 0.1, 0.7, 0.62, 10, 170, 10), 0, 0.3, WATER, **flows())
    done(it, ["sprinkler", "oscillating", "irrigation", "lawn", "watering", "hose", "smart garden"], family="sprinkler", variant="Oscillating", **water_slot())


def drip_line() -> None:
    L = 5.0
    it = FI("drip_line_5m", "Drip irrigation line, 5 m", (L, 0.08, 0.02), "outdoor")
    it.cyl(0, 0, L, 0.016, 0, 0.016, "#2b2724", axis="x")
    n = 14
    for i in range(n):
        x = -L / 2 + 0.2 + i * (L - 0.4) / (n - 1)
        it.box(x, 0, 0.03, 0.022, 0.0, 0.02, "#3a3532")
        it.cyl(x, 0.022, 0.06, 0.035, 0, 0.002, "#6fb3d9", **flows())
    done(it, ["drip line", "drip irrigation", "soaker hose", "irrigation", "watering", "border", "smart garden"], **water_slot())


def water_timer() -> None:
    it = FI("smart_water_timer", "Smart water timer on an outside tap", (0.12, 0.15, 0.3), "outdoor")
    it.box(0, -0.065, 0.09, 0.02, 0.18, 0.12, "#8c8f93")
    it.cyl(0, -0.03, 0.026, 0.05, 0.23, 0.026, BRASS, axis="z")
    it.cyl(0, 0.0, 0.03, 0.03, 0.2, 0.05, BRASS)
    it.p("loft", 0, 0.0, 0.03, 0.06, 0.255, 0.02, "#a3171e", tx=0, tz=0.0, tw=0.06, td=0.02)
    it.p("rbox", 0, 0.01, 0.1, 0.08, 0.05, 0.15, "#2f3237", round=0.35)
    it.box(0, 0.052, 0.06, 0.004, 0.12, 0.04, "#1b1d20")
    it.sphere(0.025, 0.054, 0.012, 0.006, 0.17, 0.012, "#41c46b", bind={"slot": "valve", "kind": "blink"})
    it.cyl(0, 0.01, 0.035, 0.035, 0.0, 0.05, "#3f8f4a")
    done(it, ["water timer", "tap timer", "smart valve", "irrigation", "outside tap", "garden tap", "watering", "smart garden"],
         rooms=["garden", "terrace"], mount="wall", wall_y=0.3, electric=True,
         slots=[{"id": "valve", "kind": "status", "name": {"en": "Water valve"}, "domains": ["valve", "switch", "binary_sensor"]}])


def garden_tap() -> None:
    it = FI("garden_tap", "Outside garden tap", (0.08, 0.13, 0.14), "outdoor")
    it.box(0, -0.055, 0.08, 0.02, 0, 0.1, "#8c8f93")
    it.cyl(0, -0.02, 0.026, 0.05, 0.03, 0.026, BRASS, axis="z")
    it.cyl(0, 0.015, 0.03, 0.03, 0.0, 0.07, BRASS)
    it.p("loft", 0, 0.015, 0.03, 0.07, 0.085, 0.02, "#a3171e", tx=0, tz=0.015, tw=0.07, td=0.02)
    it.cyl(0, 0.04, 0.018, 0.03, 0.015, 0.018, BRASS, axis="z")
    done(it, ["outside tap", "garden tap", "bib tap", "hose tap", "water", "wall tap"], rooms=["garden", "terrace", "garage"], mount="wall", wall_y=0.45)


# ----------------------------------------------------------------------------- water


def pond(item_id: str, name: str, W: float, D: float, variant: str) -> None:
    it = FI(item_id, name, (W, D, 0.14), "outdoor")
    it.lathe(0, 0, W - 0.14, D - 0.14, 0, 0.04, "#2b2f2a", [[1, 0], [1, 1], [0, 1]])
    it.lathe(0, 0, W - 0.2, D - 0.2, 0.04, 0.012, "#3f7f9a", [[1, 0], [1, 1], [0, 1]], top="#5fa6c4")
    # edge stones round the liner
    n = 20
    for i in range(n):
        a = 2 * math.pi * i / n
        x = math.cos(a) * (W / 2 - 0.09)
        z = math.sin(a) * (D / 2 - 0.09)
        s = 0.17 if i % 2 else 0.14
        it.sphere(x, z, s, s * 0.85, 0, 0.07 + 0.02 * (i % 3), ["#8d8a82", "#a19c91", "#77746d"][i % 3])
    # lily pads, a flower and a clump of reeds at one end
    for (x, z, r) in ((-0.2 * W, 0.05 * D, 0.2), (0.05 * W, -0.15 * D, 0.16), (0.12 * W, 0.12 * D, 0.13)):
        it.cyl(x, z, r, r, 0.052, 0.006, "#3f7a3a")
    it.sphere(0.12 * W, 0.12 * D, 0.06, 0.06, 0.055, 0.04, "#f2c6d8")
    for k in range(5):
        it.cyl(0.32 * W + 0.03 * k, -0.06 * D + 0.02 * (k % 2), 0.015, 0.015, 0.04, 0.1, "#4f7a32")
    done(it, ["pond", "garden pond", "liner", "water feature", "edge stones", "lily", "wildlife pond"], family="garden_pond", variant=variant)


def pond_pump() -> None:
    it = FI("pond_pump_fountain", "Pond pump with fountain", (0.6, 0.6, 0.9), "outdoor")
    it.p("rbox", 0, 0, 0.2, 0.16, 0, 0.1, "#1f2124", round=0.3)
    it.box(0, 0, 0.16, 0.12, 0.1, 0.01, "#3a3d42")
    it.cyl(0, 0, 0.025, 0.025, 0.11, 0.08, "#2b2d30")
    it.cyl(0, 0, 0.05, 0.05, 0.19, 0.02, GALV)
    it.cyl(0.13, 0.05, 0.012, 0.25, 0.02, 0.012, "#1f2124", axis="z")
    # the fountain: a tall jet and its bell of spray
    it.lathe(0, 0, 0.06, 0.06, 0.21, 0.66, WATER, [[1, 0], [0.5, 0.6], [0.2, 1], [0, 1]], **flows("pump"))
    it.lathe(0, 0, 0.6, 0.6, 0.21, 0.6, WATER, [[0.08, 0], [0.35, 0.9], [0.6, 1], [1, 0.25], [0.85, 0.2], [0.5, 0.75], [0.1, 0.3], [0, 0.2]], **flows("pump"))
    done(it, ["pond pump", "fountain", "water feature", "pump", "pond", "filter", "smart garden"], electric=True,
         slots=[{"id": "pump", "kind": "level", "name": {"en": "Pump"}, "domains": ["switch", "input_boolean", "valve"]}])


def bird_bath() -> None:
    it = FI("bird_bath", "Stone bird bath", (0.5, 0.5, 0.78), "outdoor")
    it.lathe(0, 0, 0.32, 0.32, 0, 0.08, "#b9b2a4", [[1, 0], [1, 0.4], [0.6, 1], [0, 1]])
    it.lathe(0, 0, 0.18, 0.18, 0.08, 0.52, "#c3bcae", [[0.7, 0], [0.45, 0.3], [0.5, 0.7], [0.8, 1], [0, 1]])
    it.lathe(0, 0, 0.5, 0.5, 0.6, 0.12, "#c9c2b4", [[0.3, 0], [0.8, 0.4], [1, 0.85], [0.96, 1], [0, 1]])
    it.cyl(0, 0, 0.42, 0.42, 0.7, 0.008, "#6fa6c0")
    it.sphere(0.12, 0.05, 0.06, 0.09, 0.71, 0.06, "#6b5844")
    done(it, ["bird bath", "birdbath", "wildlife", "stone", "garden ornament", "birds"])


def water_butt() -> None:
    it = FI("water_butt_stand_210", "Water butt on a stand, 210 l", (0.7, 0.7, 1.33), "outdoor")
    it.lathe(0, 0, 0.5, 0.5, 0, 0.36, "#2f4a2c", [[1, 0], [0.92, 0.15], [0.85, 0.9], [1, 1], [0, 1]])
    it.lathe(0, 0, 0.62, 0.62, 0.36, 0.92, "#2f4a2c", [[0.92, 0], [1, 0.1], [1, 0.9], [0.95, 1], [0, 1]])
    for y in (0.55, 0.8, 1.05):
        it.cyl(0, 0, 0.63, 0.63, y, 0.025, "#29402a")
    it.cyl(0, 0, 0.58, 0.58, 1.28, 0.04, "#22331f")
    it.cyl(0, 0.31, 0.035, 0.06, 0.46, 0.035, "#1c1d1f", axis="z")
    it.box(0, 0.33, 0.03, 0.03, 0.42, 0.04, "#1c1d1f")
    it.cyl(0.18, -0.2, 0.05, 0.05, 1.32, 0.01, "#1c1d1f")
    done(it, ["water butt", "rain barrel", "rainwater", "water tank", "stand", "downpipe", "tap"], family="water_butt", variant="210 l on a stand")


# ----------------------------------------------------------------------------- relaxing and animals


def hammock() -> None:
    W, D, H = 3.2, 1.2, 1.2
    it = FI("hammock_frame", "Hammock on a steel frame", (W, D, H), "outdoor")
    it.box(0, 0, 2.9, 0.06, 0, 0.06, "#2c2f33")
    for sx in (-1, 1):
        it.box(sx * 1.3, 0, 0.06, 1.1, 0, 0.05, "#2c2f33")
        it.poly(bar(sx * 1.25, 0.03, sx * 1.55, 1.15, 0.06), 0, 0.06, "#2c2f33")
        it.cyl(sx * 1.42, 0, 0.01, 0.01, 0.85, 0.3, "#9a9ea2")
    # the fabric: a sagging band seen from the side, as deep as the hammock is wide
    band = [(x, 0.85 - 0.33 * (1 - (x / 1.3) ** 2)) for x in [-1.3 + 0.26 * i for i in range(11)]]
    pts = band + [(x, y - 0.04) for x, y in reversed(band)]
    it.poly(pts, 0, 0.85, "fabric")
    it.poly([(x, y + 0.005) for x, y in band] + [(x, y - 0.01) for x, y in reversed(band)], 0.25, 0.08, "#d9cfa8")
    it.poly([(x, y + 0.005) for x, y in band] + [(x, y - 0.01) for x, y in reversed(band)], -0.25, 0.08, "#d9cfa8")
    it.p("rbox", -1.05, 0, 0.3, 0.45, 0.62, 0.1, "cushion", round=0.5)
    done(it, ["hammock", "hammock stand", "frame", "relax", "lounger", "garden seating"], rooms=["garden", "terrace", "balcony"],
         colors={"fabric": "#c4573a"})


def swing_seat() -> None:
    W, D, H = 2.05, 1.25, 1.72
    it = FI("swing_seat_3", "Garden swing seat, 3 seater", (W, D, H), "outdoor")
    for sx in (-1, 1):
        x = sx * 0.97
        # the legs start 1 cm up: a slanted bar's corner would reach below the floor (#611)
        it.poly(bar(-0.58, 0.01, -0.02, 1.6, 0.05), x, 0.05, "#3a3d42", axis="x")
        it.poly(bar(0.58, 0.01, 0.02, 1.6, 0.05), x, 0.05, "#3a3d42", axis="x")
        it.box(x, 0, 0.05, 1.2, 0.0, 0.04, "#3a3d42")
        it.cyl(sx * 0.7, 0, 0.012, 0.012, 0.75, 0.85, "#9a9ea2")
    it.cyl(0, 0, 1.96, 0.05, 1.58, 0.05, "#3a3d42", axis="x")
    # canopy
    it.p("loft", 0, 0, 2.0, 1.2, 1.62, 0.1, "fabric", tx=0, tz=-0.05, tw=1.9, td=0.6)
    # seat and back with cushions
    it.box(0, 0.08, 1.55, 0.55, 0.48, 0.04, "#3a3d42")
    it.p("rbox", 0, 0.1, 1.5, 0.5, 0.52, 0.09, "cushion", round=0.5)
    it.p("loft", 0, -0.2, 1.55, 0.06, 0.5, 0.55, "#3a3d42", tx=0, tz=-0.28, tw=1.55, td=0.06)
    it.p("loft", 0, -0.15, 1.5, 0.1, 0.6, 0.45, "cushion", tx=0, tz=-0.22, tw=1.5, td=0.1)
    for sx in (-1, 1):
        it.box(sx * 0.78, 0.08, 0.04, 0.5, 0.52, 0.2, "#3a3d42")
    done(it, ["swing seat", "garden swing", "hammock swing", "canopy", "3 seater", "garden seating"], rooms=["garden", "terrace"],
         colors={"fabric": "#d9d2c0", "cushion": "#8a9a7a"})


def beehive() -> None:
    it = FI("beehive_national", "National beehive on a stand", (0.52, 0.52, 1.08), "outdoor")
    for sx in (-1, 1):
        for sz in (-1, 1):
            it.box(sx * 0.2, sz * 0.2, 0.05, 0.05, 0, 0.4, "#6b5236")
    it.box(0, 0, 0.5, 0.5, 0.4, 0.03, "#6b5236")
    it.box(0, 0.23, 0.32, 0.06, 0.42, 0.015, "#8a6a44")
    it.box(0, 0, 0.46, 0.46, 0.43, 0.225, "#d1a465")
    it.box(0, 0.231, 0.16, 0.004, 0.435, 0.012, "#2a1f16")
    it.box(0, 0, 0.46, 0.46, 0.655, 0.005, GALV)
    it.box(0, 0, 0.46, 0.46, 0.66, 0.15, "#c99a5b")
    it.box(0, 0, 0.46, 0.46, 0.81, 0.15, "#d1a465")
    it.box(0, 0, 0.46, 0.46, 0.96, 0.02, "#b3864c")
    it.box(0, 0, 0.52, 0.52, 0.98, 0.1, "#b3864c", top=GALV)
    for y in (0.73, 0.88):
        for sx in (-1, 1):
            it.box(sx * 0.235, 0, 0.012, 0.14, y, 0.02, "#a37a45")
    done(it, ["beehive", "bee hive", "national hive", "bees", "honey", "apiary", "wildlife"])


def kennel() -> None:
    W, D, H = 1.08, 0.82, 0.92
    it = FI("dog_kennel_large", "Dog kennel, large", (W, D, H), "pets")
    for sx in (-1, 1):
        for sz in (-1, 1):
            it.box(sx * 0.42, sz * 0.32, 0.05, 0.05, 0, 0.06, "#5b4330")
    # the house: walls and gable as one outline, seen from the front
    it.poly([(-0.45, 0.06), (0.45, 0.06), (0.45, 0.6), (0.0, 0.86), (-0.45, 0.6)], 0, 0.72, "#b88a55")
    for i in range(1, 6):
        it.box(0, 0.361, 0.9, 0.004, 0.06 + i * 0.09, 0.006, "#9c7244")
    # roof felt on both slopes, overhanging
    it.poly(bar(-0.52, 0.56, 0.0, 0.9, 0.035), 0, 0.82, "#3b3f44")
    it.poly(bar(0.52, 0.56, 0.0, 0.9, 0.035), 0, 0.82, "#3b3f44")
    # arched doorway
    pts = [(-0.17, 0.08), (0.17, 0.08), (0.17, 0.4)] + [(0.17 * math.cos(math.radians(a)), 0.4 + 0.17 * math.sin(math.radians(a))) for a in range(30, 151, 30)] + [(-0.17, 0.4)]
    it.poly(pts, 0.363, 0.004, "#1e1a17")
    done(it, ["dog kennel", "kennel", "dog house", "dog", "pet house", "wooden kennel"], rooms=["garden"])


# ----------------------------------------------------------------------------- stores


def bike_store(bikes: int) -> None:
    W, D = 2.0, 0.95 if bikes == 2 else 1.4
    Hf, Hb = 1.38, 1.24
    it = FI(f"bike_store_{bikes}", f"Metal bike store, {bikes} bikes", (W, D, Hf), "outdoor")
    # the body: a pent shape seen from the side (front high, back low), hollow behind its doors (#611: a solid block
    # stood behind them when they opened): two side walls, a back, a floor and a post between the doors
    side = [(-D / 2 + 0.02, 0.0), (D / 2 - 0.05, 0.0), (D / 2 - 0.05, Hf - 0.05), (-D / 2 + 0.02, Hb - 0.05)]
    for sx in (-1, 1):
        it.poly(side, sx * (W / 2 - 0.01), 0.02, SLATE, axis="x")
    it.box(0, -D / 2 + 0.03, W - 0.04, 0.02, 0.0, Hb - 0.05, SLATE)  # back
    it.box(0, -D / 2 + 0.045, W - 0.04, 0.01, 0.02, Hb - 0.08, "#1f2327")  # back, inside
    it.box(0, -0.01, W - 0.04, D - 0.08, 0.0, 0.02, "#2e3236")  # floor
    it.box(0, D / 2 - 0.06, 0.04, 0.03, 0.0, Hf - 0.05, SLATE)  # post between the doors
    it.poly(bar(-D / 2, Hb - 0.04, D / 2, Hf - 0.04, 0.04), 0, W + 0.0, "#2e3236", axis="x")
    for sx in (-1, 1):
        x = sx * W / 4
        it.box(x, D / 2 - 0.042, W / 2 - 0.04, 0.012, 0.05, Hf - 0.12, "#474c52",
               bind={"slot": "door", "kind": "open", "hinge": "left" if sx < 0 else "right", "amount": 100})
        for k in range(6):
            it.box(x, D / 2 - 0.033, W / 2 - 0.1, 0.006, 0.15 + k * 0.2, 0.025, "#3c4045",
                   bind={"slot": "door", "kind": "open", "hinge": "left" if sx < 0 else "right", "amount": 100})
        it.box(sx * 0.06, D / 2 - 0.022, 0.025, 0.02, 0.7, 0.14, GALV,
               bind={"slot": "door", "kind": "open", "hinge": "left" if sx < 0 else "right", "amount": 100})
    done(it, ["bike store", "bike shed", "cycle store", "bicycle storage", "metal shed", "garden storage", "lockable"],
         family="bike_store", variant=f"{bikes} bikes", slots=[{"id": "door", "kind": "contact"}])


def bin_store(bins: int) -> None:
    bay = 0.74
    W, D, H = bins * bay + 0.06, 0.86, 1.28
    it = FI(f"bin_store_{bins}", f"Wooden bin store, {bins} wheelie bins", (W, D, H), "outdoor")
    wood, dark = "#9c7a52", "#7d6140"
    for i in range(bins + 1):
        x = -W / 2 + 0.03 + i * bay
        it.box(x, -0.38, 0.06, 0.06, 0, 1.2, dark)
        it.box(x, 0.38, 0.06, 0.06, 0, 1.12, dark)
        it.box(x, 0, 0.025, 0.7, 0.05, 1.05, wood)
    for k in range(9):
        it.box(0, -0.405, W, 0.02, 0.06 + k * 0.125, 0.1, wood)
    for i in range(bins):
        x = -W / 2 + 0.03 + bay * (i + 0.5)
        # a slatted door at the front and a lid sloping to the front
        it.box(x, 0.4, bay - 0.08, 0.025, 0.06, 1.0, wood)
        for k in range(6):
            it.box(x, 0.415, bay - 0.12, 0.008, 0.12 + k * 0.16, 0.012, dark)
        it.p("loft", x, 0, bay - 0.02, 0.84, 1.12, 0.1, wood, tx=x, tz=-0.02, tw=bay - 0.02, td=0.8)
        it.box(x, 0.418, 0.12, 0.016, 0.95, 0.02, "#2b2b2b")
    done(it, ["bin store", "wheelie bin store", "bin shed", "bin storage", "recycling", "garden storage", "240 litre"],
         rooms=["garden", "porch", "carport"], family="bin_store", variant=f"{bins} bins")


def log_store() -> None:
    W, D, H = 1.5, 0.7, 1.6
    it = FI("log_store_150", "Log store, 1.5 m", (W, D, H), "outdoor")
    wood, dark = "#a07a4e", "#7d5d3a"
    for sx in (-1, 1):
        for sz in (-1, 1):
            it.box(sx * 0.72, sz * 0.32, 0.06, 0.06, 0, 1.5 if sz < 0 else 1.6, dark)
        it.box(sx * 0.72, 0, 0.02, 0.6, 0.05, 1.4, wood)
    it.p("loft", 0, 0, W, D - 0.04, 1.5, 0.08, "#3b3f44", tx=0, tz=0.02, tw=W, td=D - 0.04)
    for k in range(7):
        it.box(0, -0.335, 1.4, 0.015, 0.1 + k * 0.2, 0.1, wood)
    it.box(0, 0, 1.4, 0.6, 0.08, 0.03, dark)
    it.box(0, 0, 1.4, 0.6, 0.78, 0.03, dark)
    ends = ["#c79a62", "#b8895a", "#d3a873", "#a97c4c"]
    for row, y0 in enumerate((0.11, 0.81)):
        for k in range(2):
            n = 8 - k
            for j in range(n):
                x = -0.595 + 0.17 * j + (0.085 if k else 0)
                it.cyl(x, 0, 0.16, 0.56, y0 + k * 0.15, 0.16, ends[(j + k + row) % 4], axis="z")
    done(it, ["log store", "firewood", "log shed", "wood store", "logs", "garden storage"], rooms=["garden", "terrace"])


def parcel_box() -> None:
    it = FI("smart_parcel_box", "Smart parcel box", (0.45, 0.4, 0.78), "outdoor")
    lid = {"bind": {"slot": "lid", "kind": "open", "hinge": "back", "amount": 75}}
    it.box(0, 0, 0.45, 0.4, 0, 0.03, "#2a2c2e")
    it.p("rbox", 0, -0.01, 0.44, 0.37, 0.02, 0.68, SLATE, round=0.12)
    it.box(0, 0.178, 0.36, 0.006, 0.08, 0.4, "#33373c")
    it.box(0, 0, 0.45, 0.39, 0.7, 0.07, "#2e3236", **lid)
    it.box(0, 0.196, 0.24, 0.006, 0.72, 0.035, "#1e2023", **lid)
    it.box(0.12, 0.179, 0.08, 0.008, 0.52, 0.12, "#1b1d20")
    it.box(-0.11, 0.178, 0.1, 0.006, 0.6, 0.03, GALV)
    it.box(0, 0.178, 0.1, 0.006, 0.2, 0.06, "#c9ccc4")
    done(it, ["parcel box", "parcel drop box", "delivery box", "smart lock", "post box", "letter box", "keypad"],
         rooms=["garden", "porch", "hall"], electric=True,
         slots=[{"id": "lid", "kind": "contact", "name": {"en": "Lid lock or contact"}}])


# ----------------------------------------------------------------------------- lights


def festoon(L: float) -> None:
    H = 2.4
    it = FI(f"festoon_lights_{int(L)}m", f"Festoon lights on posts, {L:g} m", (L, 0.12, H), "outdoor")
    for sx in (-1, 1):
        x = sx * (L / 2 - 0.04)
        it.box(x, 0, 0.07, 0.07, 0, H - 0.04, "#5b4a3a")
        it.box(x, 0, 0.08, 0.08, H - 0.04, 0.04, "#4a3b2e")
    # the cable sags between the posts
    span = L - 0.08
    sag = 0.25 + 0.03 * L
    curve = [(-span / 2 + span * i / 11, H - 0.12 - sag * (1 - (2 * i / 11 - 1) ** 2)) for i in range(12)]
    it.poly(curve + [(x, y - 0.015) for x, y in reversed(curve)], 0, 0.012, "#1e1f21")
    n = int(round(L / 0.5))
    for i in range(n):
        t = (i + 0.5) / n
        x = -span / 2 + span * t
        y = H - 0.12 - sag * (1 - (2 * t - 1) ** 2)
        it.cyl(x, 0, 0.025, 0.025, y - 0.04, 0.035, "#1e1f21")
        it.sphere(x, 0, 0.055, 0.055, y - 0.11, 0.075, "#ffe2a8", glow=True)
    done(it, ["festoon lights", "string lights", "garden lights", "party lights", "outdoor lighting", "patio lights", "lighting"],
         rooms=["garden", "terrace", "balcony"], family="festoon_lights", variant=f"{L:g} m on posts", electric=True, light="garden")


def spike_kit() -> None:
    it = FI("garden_spike_spots_3", "Garden spike spotlights, kit of 3", (1.6, 0.16, 0.32), "outdoor")
    for k, x in enumerate((-0.7, 0.0, 0.7)):
        it.p("loft", x, 0, 0.03, 0.03, 0, 0.14, "#2b2d30", tx=x, tz=0, tw=0.012, td=0.012)
        it.cyl(x, 0, 0.025, 0.025, 0.14, 0.08, "#2b2d30")
        it.cyl(x, 0.03, 0.07, 0.09, 0.2, 0.07, "#2b2d30", axis="z")
        it.cyl(x, 0.075, 0.06, 0.01, 0.205, 0.06, "#f5f2e8", axis="z", glow=True)
    it.box(0, -0.02, 1.4, 0.01, 0.0, 0.01, "#1e1f21")
    it.box(-0.78, -0.02, 0.04, 0.04, 0.0, 0.05, "#1e1f21")
    done(it, ["spike light", "spotlight", "garden spot", "uplighter", "ground spot", "outdoor lighting", "smart light", "lighting"],
         family="garden_spike", variant="Kit of 3 on one cable", electric=True, light="garden")


def build() -> list[FI]:
    robot_mower()
    sprinkler_popup()
    sprinkler_oscillating()
    drip_line()
    water_timer()
    garden_tap()
    pond("garden_pond_200x150", "Garden pond with edge stones, 2 × 1.5 m", 2.0, 1.5, "2 × 1.5 m")
    pond("garden_pond_300x200", "Garden pond with edge stones, 3 × 2 m", 3.0, 2.0, "3 × 2 m")
    pond_pump()
    bird_bath()
    water_butt()
    hammock()
    swing_seat()
    beehive()
    kennel()
    bike_store(2)
    bike_store(3)
    bin_store(2)
    bin_store(3)
    log_store()
    parcel_box()
    festoon(5)
    festoon(10)
    spike_kit()
    return ITEMS


def main() -> None:
    add_items(PACK, build(), RELEASE, NOTE)


if __name__ == "__main__":
    main()
