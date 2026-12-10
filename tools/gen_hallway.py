"""Generate the hallway and security items of amluto.household (#606): our own designs, true UK sizes.

    python tools/gen_hallway.py

Writes its items into the section folders (household/, storage/, seating/, tech/) of the bundled pack amluto.household and leaves the
rest of the pack (and other agents' folders) alone. Key hooks, cabinets and a key safe, letter racks, a console with a
drawer, shoe benches, a hall tree, an umbrella stand, home safes, an alarm keypad that shows the alarm panel's state
(disarmed green, armed home or night amber, armed away red, triggered flashing red), an outdoor siren, a door and
window contact, doorbell chimes and a smart lock that shows locked (green), unlocked (amber) or jammed (red).
"""

from __future__ import annotations

import json
from pathlib import Path

from pack_builder import BUNDLED, Item, dump_item

PACK = "amluto.household"
RELEASE = 8  # 6 was #606's, 7 #607's
NOTE = "Release 8: pets (#603), drying racks (#604), hallway and safes (#606), later living with a stairlift and lift (#607), review fixes (#611)."

OAK = "#b9894f"
OAK_DARK = "#8a5f33"
WALNUT = "#5a3e2b"
WHITE = "#f1f0ea"
BRASS = "#c9a227"
STEEL = "#b8bcc2"
STEEL_DARK = "#6b737c"
CHARCOAL = "#2b2e33"
BLACK = "#14161a"
WICKER = "#b58b52"
GREY_CUSHION = "#5d6b78"
GREEN = "#3dff8a"
AMBER = "#ffb02e"

BAD: list[str] = []
ITEMS: list[tuple[str, Item]] = []


class H(Item):
    """An item that refuses a part sticking out of its box (the builder would clamp it quietly)."""

    def p(self, shape, cx, cz, w, d, y, h, color, **kw):  # type: ignore[override]
        eps = 0.0015
        if abs(cx) + w / 2 > self.W / 2 + eps or abs(cz) + d / 2 > self.D / 2 + eps or y < -eps or y + h > self.H + eps:
            BAD.append(f"{self.id}: {shape} x={cx} z={cz} w={w} d={d} y={y} h={h} leaves the box {self.W}x{self.D}x{self.H}")
        super().p(shape, cx, cz, w, d, y, h, color, **kw)

    def rbox(self, cx, cz, w, d, y, h, color, r=0.2, **kw):
        self.p("rbox", cx, cz, w, d, y, h, color, round=r, **kw)

    def cylz(self, cx, cz, length, dia, yc, color, **kw):
        self.p("cyl", cx, cz, dia, length, yc - dia / 2, dia, color, axis="z", **kw)

    def post(self, cx, cz, dia, y, h, color, **kw):
        self.p("cyl", cx, cz, dia, dia, y, h, color, **kw)


def add(folder: str, it: H, group: str, rooms: list[str], tags: list[str], family: str | None = None, variant: str | None = None, **extra) -> H:
    meta: dict = {"group": group, "room": rooms, "tags": [t for t in tags if len(t) <= 30][:12]}
    if family:
        meta["family"] = family
    if variant:
        meta["variant"] = {"en": variant}
    meta.update(extra)
    it.meta = meta
    it.group = group
    ITEMS.append((folder, it))
    return it


HALL = ["hall", "porch", "bootroom", "cloakroom"]


# ------------------------------------------------------------------------------------------------- hallway


def key_hook_rail() -> None:
    it = H("key_hook_rail_40", "Key hook rail, 40 cm", (0.40, 0.07, 0.12), "household")
    it.box(0, -0.0275, 0.40, 0.015, 0.02, 0.08, OAK)  # rail
    it.box(0, -0.0275, 0.36, 0.016, 0.03, 0.02, OAK_DARK)  # shelf lip above the hooks
    for i in range(5):
        x = -0.15 + 0.075 * i
        it.cylz(x, 0.0, 0.05, 0.008, 0.055, BRASS)  # hook stem
        it.post(x, 0.0275, 0.012, 0.055 - 0.006, 0.012, BRASS)  # hook tip
        if i != 2:
            it.rbox(x, 0.0275, 0.02, 0.004, 0.003, 0.045, "#c0c6cf", r=0.4)  # a key
    add("hallway", it, "household", HALL, ["key hooks", "key rack", "key holder", "key hanger", "hooks", "keys"], "key_rack", "Hook rail", mount="wall", wall_y=1.3)


def key_cabinet() -> None:
    it = H("key_cabinet_wall_30", "Key cabinet, wall mounted", (0.30, 0.08, 0.38), "household")
    it.box(0, -0.035, 0.30, 0.01, 0.0, 0.38, "#e9e6dd")  # back
    for sx in (-0.1425, 0.1425):
        it.box(sx, 0.0, 0.015, 0.08, 0.0, 0.38, WALNUT)  # sides
    it.box(0, 0.0, 0.27, 0.08, 0.0, 0.015, WALNUT)  # bottom
    it.box(0, 0.0, 0.27, 0.08, 0.365, 0.015, WALNUT)  # top
    for row in range(3):
        y = 0.07 + row * 0.1
        it.box(0, -0.0275, 0.25, 0.005, y - 0.012, 0.012, OAK_DARK)  # rail
        for i in range(5):
            x = -0.1 + 0.05 * i
            it.cylz(x, -0.015, 0.025, 0.007, y, BRASS)
            if (i + row) % 3 != 2:
                it.rbox(x, 0.0, 0.018, 0.004, y - 0.058, 0.05, "#c0c6cf", r=0.4)
    door = {"slot": "door", "kind": "open", "hinge": "left", "amount": 110}
    it.box(0, 0.0375, 0.30, 0.005, 0.0, 0.38, OAK, edges="faint", bind=door)  # door
    it.box(0, 0.0335, 0.26, 0.002, 0.02, 0.34, "#d9c7a5", bind=door)  # door panel
    it.cylz(0.115, 0.036, 0.008, 0.016, 0.19, BRASS, bind=door)  # knob
    add("hallway", it, "household", HALL, ["key cabinet", "key box", "key storage", "key hooks", "cupboard", "keys"], "key_rack", "Cabinet", mount="wall", wall_y=1.3,
        slots=[{"id": "door", "kind": "contact", "name": {"en": "Door"}}])


def key_safe_outdoor() -> None:
    it = H("key_safe_outdoor", "Outdoor key safe", (0.10, 0.06, 0.15), "household")
    it.rbox(0, -0.007, 0.10, 0.046, 0.0, 0.15, "#4b525a", r=0.12)  # body
    it.box(0, 0.0195, 0.082, 0.004, 0.065, 0.075, "#2a2f35")  # code panel
    for r in range(2):
        for c in range(3):
            it.box(-0.026 + c * 0.026, 0.0225, 0.02, 0.004, 0.113 - r * 0.032, 0.02, "#d8dce2")  # buttons
    flap = {"slot": "cover", "kind": "open", "hinge": "top", "amount": 70}
    it.rbox(0, 0.0255, 0.092, 0.005, 0.0, 0.06, "#3b4149", r=0.2, bind=flap)  # the cover over the key door
    it.rbox(0, 0.028, 0.03, 0.003, 0.022, 0.012, STEEL, r=0.4, bind=flap)  # pull
    add("hallway", it, "household", ["porch", "garden", "hall"], ["key safe", "lock box", "key lockbox", "code safe", "key storage", "outdoor"], "key_safe", "Outdoor",
        mount="wall", wall_y=1.1, slots=[{"id": "cover", "kind": "contact", "name": {"en": "Cover"}}])


def letter_rack() -> None:
    it = H("letter_rack_wall_26", "Letter rack, wall mounted", (0.26, 0.07, 0.24), "household")
    it.box(0, -0.0275, 0.26, 0.015, 0.0, 0.24, WHITE)  # back
    it.box(0, 0.0, 0.26, 0.012, 0.0, 0.07, WHITE)  # tray bottom
    for x in (-0.124, 0.124):
        it.box(x, 0.0, 0.012, 0.07, 0.0, 0.12, WHITE)  # sides
    for k in (-0.04, 0.04):
        it.box(k, 0.0, 0.01, 0.07, 0.0, 0.12, WHITE)  # dividers
    it.box(0, 0.0275, 0.26, 0.015, 0.0, 0.07, WHITE)  # front lip
    for i, (x, h) in enumerate([(-0.082, 0.1), (0.0, 0.09), (0.082, 0.105)]):
        it.box(x, 0.0, 0.05, 0.004, 0.012, h, "#f7f2e6" if i % 2 else "#e3d4bb")  # letters standing in the slots
    for x in (-0.07, 0.0, 0.07):
        it.cylz(x, 0.0, 0.04, 0.008, 0.2, BRASS)  # key hooks along the top
    add("hallway", it, "household", HALL, ["letter rack", "mail organiser", "post rack", "letter holder", "mail holder", "organiser", "key hooks"], "letter_rack", "Wall", mount="wall", wall_y=1.2)


def console_drawer() -> None:
    it = H("hall_console_drawer_90", "Hall console table with drawer, 90 cm", (0.90, 0.32, 0.80), "storage")
    it.box(0, 0.0, 0.90, 0.32, 0.76, 0.04, OAK)  # top
    for sx in (-1, 1):
        for sz in (-1, 1):
            it.post(sx * 0.41, sz * 0.13, 0.04, 0.0, 0.76, OAK_DARK)  # legs
    it.box(0, -0.13, 0.78, 0.02, 0.6, 0.15, OAK_DARK)  # back apron
    it.box(0, 0.0, 0.78, 0.26, 0.15, 0.02, OAK_DARK)  # lower shelf
    for sx in (-0.4, 0.4):
        it.box(sx, 0.0, 0.02, 0.24, 0.6, 0.15, OAK_DARK)  # side aprons
    it.box(0, 0.0, 0.78, 0.22, 0.6, 0.15, "#6a4a2c")  # drawer cavity
    d = {"slot": "drawer", "kind": "slide", "amount": 0.55}
    it.box(0, 0.14, 0.76, 0.016, 0.6, 0.15, OAK, edges="faint", bind=d)  # drawer front
    it.cylz(0, 0.15, 0.02, 0.028, 0.675, BRASS, bind=d)  # knob
    it.box(0, 0.015, 0.7, 0.24, 0.6, 0.006, "#d9c7a5", bind=d)  # drawer bottom
    it.box(-0.346, 0.015, 0.012, 0.24, 0.6, 0.1, "#d9c7a5", bind=d)  # drawer sides
    it.box(0.346, 0.015, 0.012, 0.24, 0.6, 0.1, "#d9c7a5", bind=d)
    add("hallway", it, "storage", HALL + ["living"], ["console table", "hall table", "hallway table", "entrance table", "narrow table", "drawer"], "hall_console", "With drawer",
        slots=[{"id": "drawer", "kind": "drawer", "name": {"en": "Drawer"}}])


def shoe_bench_cushion() -> None:
    it = H("shoe_bench_cushion_90", "Shoe bench with cushion, 90 cm", (0.90, 0.34, 0.48), "seating")
    it.box(0, 0.0, 0.90, 0.34, 0.39, 0.03, OAK)  # seat board
    for sx in (-0.4325, 0.4325):
        it.box(sx, 0.0, 0.035, 0.34, 0.0, 0.39, OAK_DARK)  # end panels
    it.box(0, 0.0, 0.83, 0.34, 0.1, 0.02, OAK)  # shoe shelf
    it.box(0, -0.16, 0.83, 0.015, 0.1, 0.29, OAK_DARK)  # back rail
    it.rbox(0, 0.0, 0.86, 0.32, 0.42, 0.06, GREY_CUSHION, r=0.25)  # cushion
    for i in range(2):  # shoes on the shelf
        x = -0.25 + i * 0.1
        it.rbox(x, 0.0, 0.09, 0.27, 0.12, 0.08, "#2f3a4a", r=0.35)
    it.rbox(0.28, 0.0, 0.1, 0.28, 0.12, 0.07, "#8a5a3a", r=0.35)
    add("hallway", it, "seating", HALL, ["shoe bench", "hall bench", "bench with cushion", "shoe storage", "boot bench", "shoe rack bench", "seat"], "shoe_bench", "With cushion")


def shoe_bench_baskets() -> None:
    it = H("shoe_bench_baskets_90", "Shoe bench with baskets, 90 cm", (0.90, 0.34, 0.48), "seating")
    it.box(0, 0.0, 0.90, 0.34, 0.45, 0.03, OAK)  # seat board
    for sx in (-0.4325, 0.4325):
        it.box(sx, 0.0, 0.035, 0.34, 0.0, 0.45, OAK_DARK)  # end panels
    it.box(0, 0.0, 0.83, 0.34, 0.0, 0.03, OAK_DARK)  # base
    it.box(0, 0.0, 0.015, 0.34, 0.03, 0.42, OAK_DARK)  # middle divider
    it.box(0, -0.16, 0.83, 0.015, 0.03, 0.42, "#6a4a2c")  # back
    for i, sx in enumerate((-0.2, 0.2)):
        # each basket stands on the base or the shelf (#611: both hung in the air, with no shelf under the upper one)
        it.rbox(sx, 0.02, 0.37, 0.29, 0.03, 0.19, WICKER, r=0.25)  # lower basket
        it.rbox(sx, 0.02, 0.37, 0.29, 0.25, 0.17, WICKER, r=0.25)  # upper basket
        it.box(sx, 0.168, 0.1, 0.006, 0.17, 0.02, WALNUT)  # label tab
    it.box(0, 0.0, 0.83, 0.32, 0.235, 0.015, OAK_DARK)  # shelf between the baskets
    add("hallway", it, "seating", HALL, ["shoe bench", "hall bench", "bench with baskets", "storage bench", "basket bench", "shoe storage", "seat"], "shoe_bench", "With baskets")


def hall_tree() -> None:
    it = H("hall_tree_80", "Hall tree with bench and coat hooks, 80 cm", (0.80, 0.38, 1.80), "storage")
    it.box(0, -0.18, 0.80, 0.02, 0.0, 1.80, OAK_DARK)  # back panel
    for sx in (-0.385, 0.385):
        it.box(sx, 0.0, 0.03, 0.34, 0.0, 1.8, OAK)  # side posts, full height
    it.box(0, 0.0, 0.76, 0.34, 0.45, 0.035, OAK)  # bench seat
    it.rbox(0, 0.0, 0.72, 0.3, 0.485, 0.045, "#7a8794", r=0.25)  # seat cushion
    it.box(0, 0.0, 0.76, 0.34, 0.14, 0.02, OAK)  # shoe shelf
    it.box(0, -0.05, 0.76, 0.28, 1.77, 0.03, OAK)  # top cap
    it.box(0, -0.06, 0.76, 0.24, 1.5, 0.025, OAK)  # hat shelf
    it.box(0, -0.16, 0.7, 0.02, 1.15, 0.09, OAK)  # hook board
    for i in range(6):
        x = -0.3 + i * 0.12
        it.cylz(x, -0.11, 0.1, 0.012, 1.2, BRASS)  # hooks
        it.post(x, -0.06, 0.016, 1.2 - 0.006, 0.022, BRASS)
    it.box(0, -0.17, 0.5, 0.012, 0.9, 0.2, "glass", edges="faint")  # a small mirror on the back panel
    for x, col in ((-0.25, "#6a4a2c"), (0.25, "#d8dce2")):
        it.rbox(x, 0.0, 0.1, 0.28, 0.16, 0.09, col, r=0.3)  # shoes on the shelf
    add("hallway", it, "storage", HALL, ["hall tree", "hat stand", "coat hooks", "hall bench", "coat rack bench", "hallway storage", "entryway bench"], "hall_tree", "With bench and hooks")


def umbrella_stand() -> None:
    it = H("umbrella_stand_round", "Umbrella stand", (0.26, 0.26, 0.78), "household")
    it.post(0, 0, 0.24, 0.0, 0.03, "#33373d")  # drip tray base
    it.post(0, 0, 0.23, 0.03, 0.47, "#3d4249")  # body
    it.post(0, 0, 0.25, 0.46, 0.04, STEEL_DARK)  # rim
    it.post(0, 0, 0.2, 0.495, 0.005, BLACK)  # dark opening
    for x, z, h, col in ((-0.05, 0.02, 0.76, "#1f2a44"), (0.04, -0.04, 0.72, "#8a1c2b"), (0.05, 0.05, 0.62, "#2f4a2f")):
        it.post(x, z, 0.02, 0.2, h - 0.2, col)  # shafts
        it.sphere(x, z, 0.04, 0.04, h - 0.04, 0.04, OAK_DARK)  # handles
    add("hallway", it, "household", HALL, ["umbrella stand", "umbrella holder", "brolly stand", "walking stick stand", "hallway"], "umbrella_stand", "Round")


def home_safe(small: bool) -> None:
    if small:
        it = H("home_safe_small", "Home safe, small", (0.35, 0.30, 0.25), "household")
    else:
        it = H("home_safe_large", "Home safe, large", (0.45, 0.40, 0.90), "household")
    W, D, Hh = it.W, it.D, it.H
    t = 0.045  # door depth
    it.box(0, -t / 2, W, D - t, 0.0, Hh, "#3a3f46")  # body
    it.box(0, D / 2 - t - 0.001, W - 0.07, 0.003, 0.035, Hh - 0.07, "#15171a")  # the dark inside, seen when the door opens
    it.box(0, D / 2 - t - 0.01 - 0.002, W - 0.1, 0.002, 0.05, Hh - 0.1, "#2a2e34")
    door = {"slot": "door", "kind": "open", "hinge": "left", "amount": 105}
    it.box(0, D / 2 - t / 2, W, t, 0.0, Hh, "#4a5059", edges="faint", bind=door)  # door
    it.box(0, D / 2 - t / 2 + 0.0, W - 0.04, t + 0.0, 0.02, Hh - 0.04, "#555c66", bind=door)
    kp_y = Hh * 0.55
    # keypad and handle on the door, flush with its face
    it.box(-W * 0.12, D / 2 - 0.0035, 0.09, 0.007, kp_y, 0.11, BLACK, bind=door)
    for r in range(4):
        for c in range(3):
            it.box(-W * 0.12 - 0.028 + c * 0.028, D / 2 - 0.0005, 0.02, 0.003, kp_y + 0.015 + (3 - r) * 0.021 - 0.01, 0.014, "#8e949c", bind=door)
    it.p("cyl", W * 0.22, D / 2 - 0.004, 0.07, 0.008, kp_y, 0.07, STEEL, axis="z", bind=door)  # handle wheel
    it.box(W * 0.22, D / 2 - 0.001, 0.05, 0.004, kp_y + 0.03, 0.01, "#2a2e34", bind=door)
    add("hallway", it, "household", ["hall", "bedroom", "study", "office", "wardrobe", "dressing"],
        ["safe", "home safe", "digital safe", "security safe", "valuables", "document safe", "fireproof"], "home_safe", "Small" if small else "Large",
        slots=[{"id": "door", "kind": "contact", "name": {"en": "Door"}}])


# ------------------------------------------------------------------------------------------------- security

ALARM_DOMAINS = ["alarm_control_panel", "binary_sensor", "input_boolean", "switch", "sensor"]


def alarm_keypad() -> None:
    it = H("alarm_keypad_wall", "Alarm keypad", (0.115, 0.04, 0.17), "tech")
    it.rbox(0, -0.002, 0.115, 0.036, 0.0, 0.17, WHITE, r=0.15)  # body
    it.rbox(0, 0.0155, 0.095, 0.004, 0.10, 0.055, BLACK, r=0.2)  # display
    for r in range(4):
        for c in range(3):
            it.rbox(-0.026 + c * 0.026, 0.0185, 0.02, 0.003, 0.008 + (3 - r) * 0.021 + 0.0, 0.016, "#c9ccd1" if r < 3 else "#9aa0a8", r=0.3)  # keys
    # one status light bar and a ring: green while disarmed, amber armed home / night, red armed away, flashing red triggered
    b = {"slot": "alarm", "kind": "blink"}
    it.rbox(0, 0.0175, 0.085, 0.005, 0.158, 0.007, GREEN, r=0.5, bind=b)
    it.p("sphere", 0.038, 0.0175, 0.012, 0.004, 0.112, 0.012, GREEN, bind=b)  # the armed dot on the display
    add("security", it, "tech", ["hall", "porch", "landing", "utility"], ["alarm keypad", "alarm panel", "keypad", "arm disarm", "intruder alarm", "burglar alarm", "home security", "alarm_control_panel"], "alarm_keypad", "Wall",
        electric=True, mount="wall", wall_y=1.3,
        slots=[{"id": "alarm", "kind": "status", "name": {"en": "Alarm panel"}, "domains": ["alarm_control_panel", "binary_sensor", "input_boolean", "switch"]}])


def siren_box() -> None:
    it = H("alarm_siren_outdoor", "Outdoor alarm siren and strobe", (0.30, 0.11, 0.20), "tech")
    it.rbox(0, -0.005, 0.30, 0.09, 0.0, 0.20, WHITE, r=0.1)  # cover
    it.box(0, 0.0405, 0.26, 0.004, 0.015, 0.03, "#2a2f35")  # speaker slot
    for i in range(5):
        it.box(-0.1 + 0.05 * i, 0.0425, 0.03, 0.002, 0.018, 0.024, "#0d0f12")
    b = {"slot": "siren", "kind": "blink"}
    it.p("sphere", 0, 0.0445, 0.1, 0.02, 0.07, 0.1, "#ff4a3a", bind=b)  # the strobe lens
    it.box(0, 0.046, 0.14, 0.006, 0.045, 0.01, "#c8ccd2")  # lens bracket
    it.cylz(-0.12, 0.0455, 0.008, 0.012, 0.185, "#ff4a3a")  # tamper dot
    add("security", it, "tech", ["porch", "garden", "hall", "garage"], ["siren", "alarm siren", "strobe", "bell box", "alarm sounder", "burglar alarm", "outdoor siren", "bell box alarm"], "alarm_siren", "Outdoor",
        electric=True, mount="wall", wall_y=2.25,  # its top at 2.45 m, under a 2.5 m ceiling (#611: 2.8 m)
        slots=[{"id": "siren", "kind": "status", "name": {"en": "Siren or alarm panel"}, "domains": ["alarm_control_panel", "siren", "binary_sensor", "switch", "input_boolean"]}])


def contact_sensor() -> None:
    it = H("door_window_contact_sensor", "Door and window contact sensor", (0.075, 0.016, 0.04), "tech")
    it.rbox(-0.0125, 0.0, 0.045, 0.016, 0.004, 0.032, WHITE, r=0.2)  # sensor
    it.p("sphere", -0.0285, 0.0075, 0.005, 0.003, 0.016, 0.005, "#ff4a3a", glow=True)  # led
    it.rbox(0.0295, 0.0, 0.016, 0.014, 0.008, 0.024, WHITE, r=0.2, bind={"slot": "door", "kind": "slide", "to": "right", "amount": 0.5})  # magnet
    add("security", it, "tech", ["hall", "porch", "bedroom", "kitchen", "living", "office"],
        ["contact sensor", "door sensor", "window sensor", "magnetic contact", "zigbee", "z-wave", "aqara", "binary sensor", "door contact"], "contact_sensor", "Door and window",
        electric=True, mount="wall", wall_y=2.0, slots=[{"id": "door", "kind": "contact", "name": {"en": "Door or window"}}])


def chime(wired: bool) -> None:
    if wired:
        it = H("doorbell_chime_wired", "Doorbell chime, wired", (0.22, 0.07, 0.13), "tech")
        it.rbox(0, 0.0, 0.22, 0.07, 0.0, 0.13, WHITE, r=0.12)
        for i in range(7):
            it.box(-0.075 + 0.025 * i, 0.0355, 0.008, 0.002, 0.02, 0.09, "#c9ccd1")  # grille slots
        lit = (0.09, 0.0345, 0.012, 0.004, 0.1, 0.012)
        slotname = "Chime lamp"
        var = "Wired"
        wy = 1.9
    else:
        it = H("doorbell_chime_plugin", "Doorbell chime, plug-in", (0.075, 0.05, 0.12), "tech")
        it.rbox(0, 0.0, 0.075, 0.05, 0.0, 0.12, WHITE, r=0.2)
        for i in range(4):
            it.box(0, 0.0255, 0.045, 0.002, 0.03 + i * 0.016, 0.006, "#c9ccd1")
        lit = (0.025, 0.0245, 0.01, 0.004, 0.1, 0.01)
        slotname = "Chime lamp"
        var = "Plug-in"
        wy = 0.3
    cx, cz, w, d, y, h = lit
    it.p("sphere", cx, cz, w, d, y, h, AMBER, bind={"slot": "ring", "kind": "glow"})
    add("security", it, "tech", ["hall", "porch", "landing", "kitchen"], ["doorbell chime", "door chime", "doorbell", "bell", "wireless chime", "door bell", "ding dong", "ring"], "doorbell_chime", var,
        electric=True, mount="wall", wall_y=wy, slots=[{"id": "ring", "kind": "glow", "name": {"en": slotname}}])


def smart_lock() -> None:
    it = H("smart_lock_deadbolt", "Smart lock with keypad", (0.065, 0.08, 0.17), "tech")
    it.rbox(0, -0.005, 0.065, 0.07, 0.0, 0.17, CHARCOAL, r=0.18)  # body
    it.rbox(0, 0.0315, 0.045, 0.004, 0.105, 0.055, BLACK, r=0.2)  # keypad panel
    for r in range(3):
        for c in range(3):
            it.box(-0.014 + c * 0.014, 0.0345, 0.009, 0.003, 0.108 + r * 0.0165 - 0.0, 0.011, "#8e949c")
    it.p("cyl", 0, 0.0335, 0.03, 0.012, 0.034, 0.03, STEEL_DARK, axis="z")  # key cylinder
    it.p("cyl", 0, 0.0335, 0.046, 0.013, 0.026, 0.046, GREEN, axis="z", bind={"slot": "lock", "kind": "blink"})  # state ring
    add("security", it, "tech", ["hall", "porch", "garage", "utility"], ["smart lock", "door lock", "deadbolt", "keypad lock", "yale", "nuki", "lock entity", "electronic lock"], "smart_lock", "Keypad deadbolt",
        electric=True, mount="wall", wall_y=0.95,
        slots=[{"id": "lock", "kind": "status", "name": {"en": "Lock"}, "domains": ["lock", "binary_sensor", "input_boolean"]}])


def build() -> None:
    key_hook_rail()
    key_cabinet()
    key_safe_outdoor()
    letter_rack()
    console_drawer()
    shoe_bench_cushion()
    shoe_bench_baskets()
    hall_tree()
    umbrella_stand()
    home_safe(True)
    home_safe(False)
    alarm_keypad()
    siren_box()
    contact_sensor()
    chime(True)
    chime(False)
    smart_lock()


def main() -> None:
    build()
    if BAD:
        raise SystemExit("\n".join(BAD))
    folder = BUNDLED / PACK
    seen: set[str] = set()
    for sub, it in ITEMS:
        if it.id in seen:
            raise SystemExit(f"duplicate {it.id}")
        seen.add(it.id)
        # the category folder is the item's library section (core-pack.test.ts), not the hallway/security grouping
        sub = it.group
        (folder / sub).mkdir(exist_ok=True)
        (folder / sub / f"{it.id}.json").write_bytes(dump_item(it.data()).encode("utf-8"))
    meta = json.loads((folder / "pack.json").read_text(encoding="utf-8"))
    meta["release"] = RELEASE
    meta["release_note"] = NOTE
    (folder / "pack.json").write_bytes((json.dumps(meta, indent=2, ensure_ascii=False) + "\n").encode("utf-8"))
    print(f"{PACK}: {len(ITEMS)} items, release {RELEASE}")


if __name__ == "__main__":
    main()
