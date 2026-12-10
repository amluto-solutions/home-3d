"""Add the ceiling-mounted garage door opener (#632) to the bundled pack amluto.devices.

    python tools/gen_opener.py

Our own design from boxes and rounded boxes: a motor unit with a lamp lens, a rail with a drive belt, ceiling hangers, a
header bracket at the door end, and a trolley with a door arm and an emergency release cord. The trolley is a live part:
it travels along the rail (bind kind `travel`, 1.11.0) with a cover's position % (0 = door closed, the trolley at the door
end; 100 = open, the trolley run to the motor end). The lamp lens glows with a linked light.
"""

from __future__ import annotations

from gen_access import A, BAD, DARK, METAL, WHITE, meta
from pack_builder import add_items

POSITION_DOMAINS = ["cover", "sensor", "number", "input_number", "binary_sensor", "input_boolean", "switch"]


def opener() -> A:
    W, D, H = 0.24, 3.3, 0.30
    it = A("garage_door_opener", "Garage door opener, ceiling-mounted", (W, D, H), "tech")
    z0, z1 = -D / 2, D / 2
    # the rail: an aluminium C-section along the ceiling, the drive belt under it
    rail_z0, rail_z1 = z0 + 0.1, z1 - 0.5
    it.bx(-0.025, 0.025, 0.17, 0.23, rail_z0, rail_z1, METAL, edges="faint")
    it.bx(-0.008, 0.008, 0.155, 0.17, rail_z0 + 0.02, rail_z1 - 0.02, DARK)
    # hangers: a flat bar up to a ceiling plate at three places
    for z in (rail_z0 + 0.35, (rail_z0 + rail_z1) / 2, rail_z1 - 0.35):
        it.bx(-0.03, 0.03, 0.23, 0.30, z - 0.015, z + 0.015, METAL)
        it.bx(-0.05, 0.05, 0.29, 0.30, z - 0.03, z + 0.03, DARK)
    # the header bracket at the door end, with the belt's idler wheel
    it.bx(-0.045, 0.045, 0.10, 0.30, z0 + 0.02, z0 + 0.05, METAL)
    it.cylx(0, z0 + 0.085, 0.03, 0.06, 0.165, DARK)
    # the motor unit at the far end, its lamp lens under it
    it.rb(-0.11, 0.11, 0.06, 0.30, z1 - 0.56, z1 - 0.02, WHITE, 0.2, edges="faint")
    it.bx(-0.06, 0.06, 0.18, 0.20, z1 - 0.58, z1 - 0.56, DARK)  # the rail's connection plate
    it.rb(-0.07, 0.07, 0.045, 0.06, z1 - 0.46, z1 - 0.12, "#f6f1e0", 0.3, glow=True, bind={"slot": "lights", "kind": "glow"})
    it.bx(-0.09, 0.09, 0.125, 0.14, z1 - 0.05, z1 - 0.025, DARK)  # the control panel
    it.p("sphere", 0.07, z1 - 0.04, 0.014, 0.014, 0.12, 0.014, "#2fa05a")  # the power light
    # the trolley, its door arm and the release cord; it travels with the cover's position
    travel = 2.0
    car = {"slot": "position", "kind": "travel", "run": [0, 0, round(travel / D, 5)]}
    zc = z0 + 0.45
    it.rb(-0.032, 0.032, 0.115, 0.205, zc - 0.07, zc + 0.07, DARK, 0.3, bind=car)
    it.bx(-0.012, 0.012, 0.215, 0.23, zc - 0.05, zc + 0.05, METAL, bind=car)  # carries the belt
    it.bx(-0.012, 0.012, 0.075, 0.095, zc - 0.34, zc + 0.04, METAL, bind=car)  # the door arm, towards the door
    it.bx(-0.012, 0.012, 0.075, 0.18, zc - 0.34, zc - 0.32, METAL, bind=car)
    it.post(0, zc + 0.12, 0.008, 0.0, 0.115, DARK, bind=car)  # the emergency release cord
    it.p("sphere", 0, zc + 0.12, 0.035, 0.035, 0.0, 0.035, "#c0392b", bind=car)  # its red handle
    it.symbol = [
        {"shape": "rect", "x": 0, "z": round((rail_z0 + rail_z1) / 2 / D, 4), "w": round(0.05 / W, 4), "d": round((rail_z1 - rail_z0) / D, 4), "fill": True},
        {"shape": "rect", "x": 0, "z": round((z1 - 0.29) / D, 4), "w": round(0.22 / W, 4), "d": round(0.54 / D, 4)},
    ]
    meta(it, ["garage"], ["garage door opener", "garage", "opener", "door motor", "roller door", "sectional door", "rail", "belt drive"],
         mount="ceiling", electric=True, watts=120,
         slots=[{"id": "position", "name": {"en": "Door position"}, "domains": POSITION_DOMAINS},
                {"id": "lights", "kind": "glow", "name": {"en": "Lamp"}}],
         role_names={"white": "case", "metal": "frame", "dark": "trim"})
    return it


def main() -> None:
    items = [opener()]
    if BAD:
        raise SystemExit("\n".join(BAD))
    add_items("amluto.devices", items, 9, "Release 9: ceiling-mounted garage door opener (#632), its trolley runs along the rail with a cover's position. Release 8: boilers, heaters, tanks, sensors (#631, #629).")


if __name__ == "__main__":
    main()
