"""Boxing, gym and climbing items of the pack amluto.hobby (#673). gen_hobby.py calls build() and writes the pack.

Our own designs in true sizes, without a maker's name. The front is +z.
"""

from __future__ import annotations

import math

from pack_builder import let_recolour


def build(h) -> None:  # noqa: PLR0915 - one list of items
    """`h` is the gen_hobby module that runs: its helpers and its item list."""
    Item, reg, before = h.Item, h.reg, len(h.ITEMS)
    cylv, cylx, cylz, sph, rbox, lathe, slant, slant_x, outline = h.cylv, h.cylx, h.cylz, h.sph, h.rbox, h.lathe, h.slant, h.slant_x, h.outline
    BLACK, DARK, GREY, CHROME, RED, BLUE, RUBBER = h.BLACK, h.DARK, h.GREY, h.CHROME, h.RED, h.BLUE, h.RUBBER
    WHITE, WOOD, YELLOW = "#f1efe8", "#c99a5b", "#e0b83a"
    GYM = ["gym", "hobby", "garage", "utility", "loft"]
    BOX = ["punching bag", "punch bag", "boxing bag", "boxing", "gym", "mma", "fitness"]

    def straps(it, r: float, y: float, top: float, n: int = 4) -> None:
        """Four chains from the bag's rim to one ring."""
        for i in range(n):
            a = 2 * math.pi * (i + 0.5) / n
            it.p("loft", r * math.cos(a), r * math.sin(a), 0.012, 0.012, y, top - y, CHROME, tx=0, tz=0, tw=0.012, td=0.012)

    # ---- boxing
    it = Item("punch_bag_heavy_black", "Heavy punch bag, 150 cm", (0.4, 0.4, 2.0), "sport")
    cylv(it, 0, 0, 0.36, 0, 1.5, BLACK)
    for y in (0.0, 0.3, 1.2, 1.47):
        cylv(it, 0, 0, 0.368, y, 0.03, RED if y in (0.3, 1.2) else GREY)
    straps(it, 0.16, 1.5, 1.9)
    cylv(it, 0, 0, 0.014, 1.9, 0.07, CHROME)
    cylv(it, 0, 0, 0.16, 1.97, 0.03, DARK)
    it.box(0, 0.181, 0.16, 0.006, 0.7, 0.3, WHITE)
    reg(it, GYM, [*BOX, "heavy bag", "hanging", "muay thai"], "punching_bag", "Hanging, 150 cm, black", mount="ceiling")

    it = Item("punch_bag_teardrop", "Punch bag, teardrop", (0.45, 0.45, 1.3), "sport")
    lathe(it, 0, 0, 0.44, 0, 0.75, "#8a4a22", [[0, 0], [0.5, 0.03], [0.85, 0.15], [1, 0.33], [0.88, 0.58], [0.5, 0.86], [0.28, 1]])
    cylv(it, 0, 0, 0.14, 0.74, 0.03, BLACK)
    straps(it, 0.05, 0.77, 1.15)
    cylv(it, 0, 0, 0.014, 1.15, 0.12, CHROME)
    cylv(it, 0, 0, 0.14, 1.27, 0.03, DARK)
    reg(it, GYM, [*BOX, "teardrop", "hanging", "leather"], "punching_bag", "Teardrop, brown", mount="ceiling")

    it = Item("punch_bag_wall_bracket", "Punch bag on a wall bracket", (0.5, 0.95, 2.1), "sport")
    b = -0.475
    it.box(0, b + 0.02, 0.4, 0.04, 1.35, 0.7, DARK, edges="faint")
    it.box(0, b + 0.4, 0.05, 0.76, 1.97, 0.06, DARK)
    for s in (-1, 1):
        outline(it, [(b + 0.04, 1.42), (b + 0.04, 1.47), (b + 0.6, 1.98), (b + 0.65, 1.98)], "x", s * 0.1, 0.03, DARK)
    z = b + 0.7
    cylv(it, 0, z, 0.35, 0.15, 1.3, RED)
    for y in (0.15, 0.4, 1.2, 1.42):
        cylv(it, 0, z, 0.358, y, 0.03, BLACK)
    for i in range(4):
        a = math.pi / 2 * (i + 0.5)
        it.p("loft", 0.16 * math.cos(a), z + 0.16 * math.sin(a), 0.012, 0.012, 1.45, 0.5, CHROME, tx=0, tz=z, tw=0.012, td=0.012)
    reg(it, GYM, [*BOX, "wall bracket", "wall mounted", "garage"], "punching_bag", "On a wall bracket, red", mount="wall", wall_y=0.3)

    it = Item("punch_bag_stand", "Punch bag and speed ball stand", (1.5, 1.3, 2.3), "sport")
    for s in (-1, 1):
        it.box(s * 0.6, 0, 0.07, 1.3, 0, 0.07, DARK)
        for e in (-1, 1):
            it.box(s * 0.6, e * 0.55, 0.3, 0.2, 0.07, 0.05, RUBBER)
    it.box(0, -0.5, 1.2, 0.07, 0, 0.07, DARK)
    it.box(0, -0.5, 0.09, 0.09, 0, 2.2, DARK, edges="faint")
    it.box(0.0, -0.5, 1.3, 0.08, 2.2, 0.08, DARK, edges="faint")
    for s in (-1, 1):
        it.box(s * 0.6, -0.1, 0.07, 0.8, 2.2, 0.07, DARK)
    cylv(it, -0.6, 0.15, 0.34, 0.5, 1.15, BLACK)
    for y in (0.5, 1.62):
        cylv(it, -0.6, 0.15, 0.35, y, 0.03, RED)
    for i in range(4):
        a = math.pi / 2 * (i + 0.5)
        it.p("loft", -0.6 + 0.15 * math.cos(a), 0.15 + 0.15 * math.sin(a), 0.012, 0.012, 1.65, 0.55, CHROME, tx=-0.6, tz=0.15, tw=0.012, td=0.012)
    cylv(it, 0.55, 0.1, 0.6, 1.95, 0.04, WOOD, edges="faint")
    cylv(it, 0.55, 0.1, 0.05, 1.99, 0.22, DARK)
    lathe(it, 0.55, 0.1, 0.19, 1.63, 0.3, RED, [[0, 0], [0.6, 0.05], [1, 0.3], [0.85, 0.6], [0.35, 0.9], [0.2, 1]])
    reg(it, GYM, [*BOX, "speed ball", "stand", "boxing station"], "punching_bag", "Stand with bag and speed ball")

    it = Item("speed_ball_wall", "Speed ball platform, wall", (0.62, 0.68, 0.62), "sport")
    b = -0.34
    it.box(0, b + 0.02, 0.4, 0.04, 0.2, 0.42, DARK)
    for s in (-1, 1):
        it.box(s * 0.16, b + 0.28, 0.04, 0.5, 0.38, 0.04, DARK)
        outline(it, [(b + 0.04, 0.2), (b + 0.04, 0.24), (b + 0.45, 0.38), (b + 0.5, 0.38)], "x", s * 0.16, 0.03, DARK)
    cylv(it, 0, 0.03, 0.6, 0.33, 0.05, WOOD, edges="faint")
    cylv(it, 0, 0.03, 0.08, 0.31, 0.02, CHROME)
    lathe(it, 0, 0.03, 0.19, 0, 0.31, RED, [[0, 0], [0.6, 0.05], [1, 0.3], [0.85, 0.6], [0.35, 0.9], [0.2, 1]])
    reg(it, GYM, ["speed ball", "speed bag", "boxing", "punch bag", "gym", "wall mounted", "fitness"], "punching_bag", "Speed ball, on the wall", mount="wall", wall_y=1.5)

    it = Item("reflex_ball_stand", "Reflex punch ball", (0.55, 0.55, 1.65), "sport")
    lathe(it, 0, 0, 0.55, 0, 0.2, BLACK, [[0.95, 0], [1, 0.2], [0.8, 0.7], [0.3, 1], [0, 1]])
    cylv(it, 0, 0, 0.03, 0.18, 1.2, CHROME)
    cylv(it, 0, 0, 0.05, 0.75, 0.25, BLACK)
    sph(it, 0, 0, 0.26, 1.36, RED, dh=0.29)
    cylv(it, 0, 0, 0.08, 1.34, 0.04, BLACK)
    reg(it, GYM, [*BOX, "reflex ball", "punch ball", "freestanding"], "punching_bag", "Reflex ball on a spring")

    it = Item("punch_dummy", "Boxing dummy", (0.62, 0.62, 1.85), "sport")
    skin = "#b98a66"
    lathe(it, 0, 0, 0.6, 0, 0.45, BLACK, [[0.9, 0], [1, 0.1], [1, 0.75], [0.8, 0.95], [0.4, 1], [0, 1]])
    cylv(it, 0, 0, 0.16, 0.45, 0.45, GREY)
    it.p("loft", 0, 0, 0.34, 0.22, 0.85, 0.5, skin, tx=0, tz=0, tw=0.46, td=0.24)
    it.p("loft", 0, 0, 0.46, 0.24, 1.35, 0.14, skin, tx=0, tz=0, tw=0.18, td=0.14)
    cylv(it, 0, 0, 0.13, 1.46, 0.12, skin)
    sph(it, 0, 0.01, 0.19, 1.55, skin, dh=0.26)
    for s in (-1, 1):
        sph(it, s * 0.22, 0, 0.16, 1.28, skin)
        it.box(s * 0.035, 0.1, 0.03, 0.01, 1.7, 0.012, BLACK)
    reg(it, GYM, [*BOX, "boxing dummy", "freestanding", "training dummy"], "punching_bag", "Freestanding figure")

    for size, item_id, variant in ((4.0, "boxing_ring_4m", "Training ring, 4 m"), (6.1, "boxing_ring_6m", "Full size, 6.1 m")):
        H = 0.3 if size < 5 else 0.9
        it = Item(item_id, f"Boxing ring, {size:g} m", (size, size, H + 1.4), "sport")
        it.box(0, 0, size, size, 0, H - 0.04, "#1b2350", edges="faint")
        it.box(0, 0, size, size, H - 0.04, 0.04, "#d8dde2", edges="faint")
        cylv(it, 0, 0, size * 0.22, H, 0.002, "#3a62b8")
        half = size / 2 - 0.3
        for i, (sx, sz) in enumerate(((-1, -1), (1, -1), (1, 1), (-1, 1))):
            cylv(it, sx * (half + 0.12), sz * (half + 0.12), 0.1, H, 1.35, DARK)
            rbox(it, sx * half, sz * half, 0.2, 0.2, H + 0.35, 0.95, (RED, WHITE, "#2a62c8", WHITE)[i], 0.3)
        for j, c in enumerate((RED, WHITE, "#2a62c8", RED)):
            y = H + 0.4 + 0.28 * j
            for s in (-1, 1):
                cylx(it, 0, s * half, 2 * half, 0.035, y, c)
                cylz(it, s * half, 0, 2 * half, 0.035, y, c)
        for k in range(2 if H > 0.5 else 0):
            it.box(-half, size / 2 + 0.15 + 0.25 * (1 - k), 0.7, 0.25, 0, H * (k + 1) / 3, GREY, edges="faint")
        reg(it, ["gym", "hobby", "garage"], ["boxing ring", "boxing", "ring", "mma", "gym", "fight", "ropes"], "boxing_ring", variant, surface=False)

    it = Item("boxing_gloves_hook", "Boxing gloves on a hook", (0.34, 0.16, 0.45), "deco")
    it.box(0, -0.07, 0.1, 0.02, 0.38, 0.07, WOOD)
    cylz(it, 0, -0.04, 0.06, 0.015, 0.4, CHROME)
    for s in (-1, 1):
        slant_x(it, -0.02, s * 0.07, 0, 0.28, 0.13, 0.008, 0.008, WHITE)
        rbox(it, s * 0.08, 0, 0.12, 0.13, 0.2, 0.1, WHITE, 0.3)
        rbox(it, s * 0.08, 0, 0.14, 0.16, 0.02, 0.19, RED, 0.5)
        rbox(it, s * 0.015, 0.03, 0.05, 0.09, 0.08, 0.1, RED, 0.5)
    reg(it, [*GYM, "bedroom", "kids"], ["boxing gloves", "gloves", "boxing", "wall decor", "gym", "hook"], "boxing_gloves", "Red pair", mount="wall", wall_y=1.4)

    # ---- cardio
    def console(it, z: float, y: float, w: float = 0.5, hgt: float = 0.3) -> None:
        rbox(it, 0, z, w + 0.06, 0.05, y, hgt + 0.05, BLACK, 0.2)
        it.box(0, z + 0.028, w, 0.006, y + 0.025, hgt, "glass", screen=True)

    it = Item("treadmill", "Treadmill", (0.9, 2.0, 1.55), "sport")
    b = -1.0
    rbox(it, 0, 0.12, 0.86, 1.72, 0.06, 0.16, DARK, 0.15)
    it.box(0, 0.12, 0.55, 1.6, 0.215, 0.012, "#17181b")
    for s in (-1, 1):
        it.box(s * 0.35, 0.12, 0.12, 1.6, 0.215, 0.018, GREY)
        slant(it, s * 0.38, b + 0.35, b + 0.16, 0.1, 1.15, 0.07, 0.1, DARK)
        cylz(it, s * 0.38, b + 0.42, 0.55, 0.04, 1.02, RUBBER)
        it.box(s * 0.33, 0.9, 0.06, 0.08, 0, 0.08, RUBBER)
        it.box(s * 0.33, b + 0.35, 0.06, 0.1, 0, 0.08, RUBBER)
    rbox(it, 0, b + 0.22, 0.86, 0.42, 0.08, 0.2, BLACK, 0.3)
    rbox(it, 0, b + 0.2, 0.82, 0.16, 1.08, 0.1, DARK, 0.3)
    console(it, b + 0.12, 1.18)
    it.box(0, b + 0.287, 0.08, 0.02, 1.11, 0.05, RED)
    reg(it, [*GYM, "bedroom", "living"], ["treadmill", "running machine", "running", "cardio", "gym", "home gym", "fitness", "screen"], "treadmill", "With screen, 200 cm", electric=True, watts=1500)

    it = Item("exercise_bike_upright", "Exercise bike", (0.55, 1.1, 1.4), "sport")
    for z in (-0.45, 0.42):
        it.box(0, z, 0.5, 0.08, 0.0, 0.06, DARK)
    it.box(0, 0, 0.1, 0.9, 0.05, 0.08, GREY)
    cylx(it, 0, -0.2, 0.14, 0.55, 0.1, DARK)
    cylx(it, 0, -0.2, 0.15, 0.3, 0.225, "#3a78d0")
    slant(it, 0, -0.25, -0.36, 0.55, 0.6, 0.08, 0.1, GREY)
    slant(it, 0, 0.2, 0.3, 0.12, 0.75, 0.07, 0.09, GREY)
    rbox(it, 0, 0.32, 0.26, 0.28, 0.87, 0.08, BLACK, 0.5)
    cylx(it, 0, 0.0, 0.36, 0.03, 0.31, CHROME)
    for s in (-1, 1):
        it.box(s * 0.2, s * 0.09, 0.09, 0.1, 0.3 - s * 0.06, 0.025, RUBBER)
        slant(it, s * 0.13, -0.36, -0.2, 1.08, 0.1, 0.03, 0.03, BLACK)
        cylz(it, s * 0.2, -0.16, 0.22, 0.03, 1.14, RUBBER)
    cylx(it, 0, -0.34, 0.42, 0.03, 1.08, BLACK)
    console(it, -0.42, 1.12, 0.26, 0.2)
    reg(it, [*GYM, "bedroom", "living"], ["exercise bike", "stationary bike", "cardio", "cycling", "gym", "home gym", "fitness"], "exercise_bike", "Upright", electric=True, watts=30)

    it = Item("spin_bike", "Spin bike with a screen", (0.6, 1.25, 1.5), "sport")
    for z in (-0.52, 0.5):
        it.box(0, z, 0.56, 0.08, 0, 0.07, BLACK)
    outline(it, [(-0.5, 0.07), (-0.42, 0.07), (0.1, 0.62), (0.45, 0.07), (0.53, 0.07), (0.16, 0.74), (0.06, 0.74)], "x", 0, 0.07, RED)
    cylx(it, 0, -0.32, 0.05, 0.5, 0.14, CHROME)
    cylx(it, 0, -0.32, 0.06, 0.36, 0.21, DARK)
    cylx(it, 0, 0.04, 0.08, 0.26, 0.24, BLACK)
    it.box(0, 0.16, 0.05, 0.06, 0.7, 0.28, CHROME)
    it.box(0, 0.2, 0.04, 0.22, 0.95, 0.03, BLACK)
    rbox(it, 0, 0.22, 0.17, 0.27, 0.98, 0.06, BLACK, 0.5)
    slant(it, 0, -0.05, -0.28, 0.66, 0.42, 0.06, 0.07, RED)
    it.box(0, -0.32, 0.05, 0.2, 1.06, 0.04, BLACK)
    cylx(it, 0, -0.34, 0.44, 0.032, 1.08, RUBBER)
    for s in (-1, 1):
        cylz(it, s * 0.2, -0.42, 0.2, 0.032, 1.08, RUBBER)
        it.box(s * 0.13, 0.04 + s * 0.06, 0.02, 0.15, 0.36, 0.025, CHROME)
        it.box(s * 0.19, 0.04 + s * 0.14, 0.1, 0.1, 0.35, 0.025, RUBBER)
    console(it, -0.5, 1.16, 0.46, 0.28)
    reg(it, [*GYM, "bedroom", "living"], ["spin bike", "exercise bike", "indoor cycling", "cycling", "cardio", "screen", "gym", "fitness"], "exercise_bike", "Spin bike, red", electric=True, watts=40)

    it = Item("rowing_machine", "Rowing machine", (0.6, 2.45, 1.05), "sport")
    b = -1.225
    it.box(0, 0.25, 0.08, 1.9, 0.32, 0.07, CHROME)
    for z, w in ((1.15, 0.45), (b + 0.2, 0.6)):
        it.box(0, z, w, 0.06, 0, 0.04, DARK)
        it.box(0, z, 0.07, 0.06, 0.04, 0.3, DARK)
    cylx(it, 0, b + 0.3, 0.2, 0.58, 0.12, DARK)
    cylx(it, 0, b + 0.3, 0.205, 0.48, 0.17, GREY)
    for s in (-1, 1):
        it.p("loft", s * 0.14, b + 0.78, 0.12, 0.05, 0.22, 0.26, RUBBER, tx=s * 0.14, tz=b + 0.62, tw=0.12, td=0.05)
    rbox(it, 0, 0.45, 0.32, 0.26, 0.43, 0.05, BLACK, 0.5)
    it.box(0, 0.45, 0.14, 0.2, 0.39, 0.04, GREY)
    cylx(it, 0, b + 0.72, 0.5, 0.03, 0.56, WOOD)
    slant(it, 0, b + 0.32, b + 0.5, 0.65, 0.22, 0.04, 0.04, DARK)
    rbox(it, 0, b + 0.5, 0.24, 0.04, 0.84, 0.2, BLACK, 0.2)
    it.box(0, b + 0.523, 0.2, 0.006, 0.86, 0.16, "glass", screen=True)
    reg(it, GYM, ["rowing machine", "rower", "rowing", "indoor rower", "cardio", "gym", "home gym", "fitness"], "rowing_machine", "Air rower, 245 cm", electric=True, watts=20)

    it = Item("rowing_machine_water", "Rowing machine, wood and water", (0.56, 2.1, 0.75), "sport")
    b = -1.05
    for s in (-1, 1):
        it.box(s * 0.1, 0.1, 0.04, 1.9, 0.28, 0.08, WOOD, edges="faint")
    for z in (0.98, b + 0.2):
        it.box(0, z, 0.5, 0.07, 0, 0.05, WOOD)
        it.box(0, z, 0.2, 0.06, 0.05, 0.24, WOOD)
    cylv(it, 0, b + 0.38, 0.52, 0.36, 0.2, "#7ab8d8")
    cylv(it, 0, b + 0.38, 0.54, 0.34, 0.025, WOOD)
    cylv(it, 0, b + 0.38, 0.54, 0.55, 0.025, WOOD)
    it.box(0, b + 0.75, 0.4, 0.3, 0.36, 0.03, WOOD)
    for s in (-1, 1):
        it.p("loft", s * 0.12, b + 0.82, 0.11, 0.04, 0.38, 0.2, BLACK, tx=s * 0.12, tz=b + 0.72, tw=0.11, td=0.04)
    rbox(it, 0, 0.35, 0.34, 0.26, 0.38, 0.06, BLACK, 0.5)
    cylx(it, 0, b + 0.68, 0.46, 0.03, 0.6, BLACK)
    it.box(0, b + 0.5, 0.14, 0.03, 0.58, 0.1, BLACK)
    reg(it, [*GYM, "living", "bedroom"], ["rowing machine", "water rower", "rower", "wood", "cardio", "gym", "fitness"], "rowing_machine", "Water tank, wood")

    it = Item("stair_climber", "Stair climber", (0.85, 1.45, 2.05), "sport")
    b = -0.725
    for s in (-1, 1):
        outline(it, [(b, 0), (b + 1.2, 0), (b + 1.2, 0.25), (b + 0.5, 1.0), (b, 1.0)], "x", s * 0.36, 0.1, DARK, edges="faint")
        outline(it, [(b + 0.12, 1.0), (b + 0.2, 1.0), (b + 0.2, 1.4), (b + 1.1, 0.95), (b + 1.1, 1.0), (b + 0.2, 1.48), (b + 0.12, 1.48)], "x", s * 0.36, 0.04, RUBBER)
    for i in range(4):
        it.box(0, b + 1.15 - 0.22 * i, 0.6, 0.24, 0.0 if i == 0 else 0.2 * i, 0.22, "#25262a", edges="faint")
    console(it, b + 0.1, 1.45, 0.46, 0.28)
    it.box(0, b + 0.08, 0.5, 0.08, 1.0, 0.45, DARK)
    reg(it, GYM, ["stair climber", "stepper", "stair machine", "step machine", "cardio", "gym", "fitness"], "stair_climber", "Moving stairs", electric=True, watts=300)

    it = Item("air_bike", "Air bike", (0.62, 1.3, 1.3), "sport")
    for z in (-0.52, 0.52):
        it.box(0, z, 0.55, 0.07, 0, 0.06, BLACK)
    it.box(0, 0, 0.08, 1.0, 0.06, 0.08, BLACK)
    cylx(it, 0, -0.3, 0.12, 0.68, 0.14, DARK)
    cylx(it, 0, -0.3, 0.125, 0.58, 0.19, GREY)
    cylx(it, 0, -0.3, 0.13, 0.2, 0.38, YELLOW)
    it.box(0, 0.28, 0.07, 0.08, 0.12, 0.66, BLACK)
    rbox(it, 0, 0.3, 0.25, 0.26, 0.78, 0.08, BLACK, 0.5)
    cylx(it, 0, 0.06, 0.36, 0.03, 0.3, CHROME)
    for s in (-1, 1):
        slant(it, s * 0.19, -0.02, -0.14 + s * 0.06, 0.3, 0.85, 0.035, 0.035, BLACK)
        cylz(it, s * 0.19, -0.1 + s * 0.06, 0.14, 0.035, 1.14, YELLOW)
        it.box(s * 0.24, 0.06 + s * 0.12, 0.1, 0.1, 0.3, 0.025, RUBBER)
    it.box(0, -0.2, 0.05, 0.05, 0.8, 0.28, BLACK)
    it.box(0, -0.18, 0.18, 0.04, 1.06, 0.14, BLACK)
    reg(it, GYM, ["air bike", "fan bike", "exercise bike", "crossfit", "cardio", "gym", "fitness"], "exercise_bike", "Fan bike")

    # ---- strength
    def bench(it, z0: float, z1: float, y: float, w: float = 0.3) -> None:
        rbox(it, 0, (z0 + z1) / 2, w, z1 - z0, y, 0.08, BLACK, 0.35)

    it = Item("weight_bench_flat", "Weight bench, flat", (0.6, 1.2, 0.45), "sport")
    bench(it, -0.6, 0.6, 0.37)
    it.box(0, 0, 0.07, 0.95, 0.3, 0.07, DARK)
    for s in (-1, 1):
        it.box(0, s * 0.46, 0.07, 0.07, 0.05, 0.27, DARK)
        it.box(0, s * 0.46, 0.55, 0.07, 0, 0.05, DARK)
    reg(it, GYM, ["weight bench", "flat bench", "bench press", "gym bench", "weights", "strength", "gym", "fitness"], "weight_bench", "Flat")

    it = Item("weight_bench_incline", "Weight bench, adjustable", (0.6, 1.45, 1.15), "sport")
    it.box(0, 0.0, 0.07, 1.25, 0.14, 0.07, DARK)
    for z, w in ((-0.6, 0.55), (0.58, 0.4)):
        it.box(0, z, w, 0.07, 0, 0.06, DARK)
        it.box(0, z, 0.07, 0.07, 0.05, 0.1, DARK)
    it.box(0, 0.25, 0.07, 0.07, 0.2, 0.2, DARK)
    outline(it, [(0.15, 0.4), (0.5, 0.45), (0.5, 0.53), (0.15, 0.48)], "x", 0, 0.28, BLACK)
    outline(it, [(0.1, 0.4), (0.14, 0.46), (-0.5, 1.13), (-0.56, 1.08)], "x", 0, 0.3, BLACK)
    outline(it, [(-0.4, 0.2), (-0.34, 0.2), (-0.2, 0.7), (-0.26, 0.74)], "x", 0, 0.05, CHROME)
    reg(it, GYM, ["weight bench", "incline bench", "adjustable bench", "bench press", "weights", "strength", "gym", "fitness"], "weight_bench", "Adjustable, raised")

    it = Item("bench_press_station", "Bench press with barbell", (2.2, 1.6, 1.35), "sport")
    bench(it, -0.55, 0.65, 0.38)
    it.box(0, 0.05, 0.07, 1.1, 0.3, 0.08, RED)
    it.box(0, 0.58, 0.5, 0.07, 0, 0.06, RED)
    it.box(0, 0.58, 0.07, 0.07, 0.06, 0.25, RED)
    for s in (-1, 1):
        it.box(s * 0.52, -0.5, 0.07, 0.07, 0, 1.2, RED, edges="faint")
        it.box(s * 0.52, -0.35, 0.07, 0.7, 0, 0.06, RED)
        it.box(s * 0.52, -0.44, 0.06, 0.1, 1.02, 0.03, CHROME)
        for dx, dia, c in ((0.79, 0.45, "#2a62c8"), (0.84, 0.45, RED), (0.885, 0.3, BLACK)):
            cylx(it, s * dx, -0.42, 0.04, dia, 1.075 - dia / 2, c)
        cylx(it, s * 0.92, -0.42, 0.36, 0.05, 1.05, CHROME)
    it.box(0, -0.5, 1.0, 0.06, 0.12, 0.07, RED)
    cylx(it, 0, -0.42, 1.5, 0.03, 1.06, CHROME)
    reg(it, GYM, ["bench press", "weight bench", "barbell", "weights", "strength", "gym", "home gym", "fitness"], "weight_bench", "Bench press, loaded bar")

    it = Item("power_rack", "Power rack with a pull-up bar", (2.2, 1.45, 2.2), "sport")
    for s in (-1, 1):
        for e in (-1, 1):
            it.box(s * 0.56, e * 0.6, 0.075, 0.075, 0, 2.2, DARK, edges="faint")
        it.box(s * 0.56, 0, 0.075, 1.15, 0, 0.07, DARK)
        it.box(s * 0.56, 0, 0.075, 1.15, 2.12, 0.07, DARK)
        it.box(s * 0.56, 0, 0.05, 1.15, 0.75, 0.05, RED)
        it.box(s * 0.56, 0.68, 0.06, 0.12, 1.38, 0.04, RED)
        for dx, dia, c in ((0.78, 0.45, BLACK), (0.83, 0.45, "#2a62c8"), (0.875, 0.35, YELLOW)):
            cylx(it, s * dx, 0.7, 0.045, dia, 1.445 - dia / 2, c)
        cylx(it, s * 0.92, 0.7, 0.36, 0.05, 1.42, CHROME)
    it.box(0, -0.6, 1.1, 0.07, 2.12, 0.07, DARK)
    it.box(0, -0.6, 1.1, 0.07, 0.0, 0.07, DARK)
    cylx(it, 0, 0.6, 1.1, 0.035, 2.13, CHROME)
    cylx(it, 0, 0.7, 1.5, 0.03, 1.43, CHROME)
    reg(it, GYM, ["power rack", "squat rack", "power cage", "pull up bar", "barbell", "weights", "gym", "fitness"], "power_rack", "Cage with loaded bar")

    it = Item("multi_gym", "Multi gym", (1.12, 1.9, 2.1), "sport")
    b = -0.95
    it.box(0, 0, 0.08, 1.8, 0, 0.07, DARK)
    for z in (b + 0.1, 0.5):
        it.box(0, z, 1.1, 0.08, 0, 0.06, DARK)
    for s in (-1, 1):
        it.box(s * 0.2, b + 0.2, 0.05, 0.06, 0.05, 2.0, CHROME)
    it.box(0, b + 0.2, 0.5, 0.1, 2.02, 0.07, DARK)
    for i in range(10):
        it.box(0, b + 0.2, 0.34, 0.14, 0.12 + 0.075 * i, 0.07, "#25262a" if i % 2 else "#33363b")
    it.box(0, b + 0.5, 0.08, 0.08, 0.05, 2.0, DARK, edges="faint")
    it.box(0, b + 0.6, 0.08, 0.9, 2.02, 0.07, DARK)
    rbox(it, 0, b + 0.58, 0.28, 0.08, 0.75, 0.75, BLACK, 0.3)
    rbox(it, 0, b + 0.85, 0.36, 0.42, 0.42, 0.08, BLACK, 0.3)
    it.box(0, b + 0.9, 0.07, 0.07, 0.07, 0.36, DARK)
    for s in (-1, 1):
        slant_x(it, b + 0.55, s * 0.08, s * 0.5, 1.5, 0.06, 0.06, 0.06, DARK)
        it.box(s * 0.5, b + 0.62, 0.06, 0.06, 0.95, 0.6, DARK)
        cylz(it, s * 0.5, b + 0.76, 0.25, 0.035, 1.05, RUBBER)
        rbox(it, s * 0.5, b + 0.7, 0.1, 0.1, 1.2, 0.32, BLACK, 0.4)
        cylx(it, s * 0.16, b + 1.12, 0.2, 0.1, 0.45, BLACK)
        cylx(it, s * 0.16, b + 1.16, 0.2, 0.1, 0.16, BLACK)
        slant_x(it, b + 1.0, s * 0.3, s * 0.52, 1.83, 0.04, 0.035, 0.035, CHROME)
    cylx(it, 0, b + 1.0, 0.64, 0.035, 1.86, CHROME)
    cylv(it, 0, b + 1.0, 0.01, 1.89, 0.14, BLACK)
    it.box(0, b + 1.12, 0.05, 0.05, 0.15, 0.35, DARK)
    reg(it, GYM, ["multi gym", "home gym", "weight machine", "lat pulldown", "chest press", "strength", "gym", "fitness"], "multi_gym", "One station, weight stack")

    it = Item("smith_machine", "Smith machine", (2.1, 1.3, 2.2), "sport")
    for s in (-1, 1):
        it.box(s * 0.62, 0, 0.1, 1.3, 0, 0.08, DARK)
        it.box(s * 0.62, -0.45, 0.09, 0.09, 0.08, 2.1, DARK, edges="faint")
        cylv(it, s * 0.62, 0.05, 0.035, 0.08, 2.05, CHROME)
        it.box(s * 0.62, -0.2, 0.08, 0.6, 2.12, 0.07, DARK)
        for i in range(6):
            cylz(it, s * 0.68, -0.38, 0.12, 0.022, 0.5 + 0.25 * i, CHROME)
        for dx, dia, c in ((0.8, 0.45, BLACK), (0.855, 0.45, BLACK)):
            cylx(it, s * dx, 0.05, 0.05, dia, 1.2 - dia / 2, c)
        cylx(it, s * 0.86, 0.05, 0.34, 0.05, 1.175, CHROME)
    it.box(0, -0.45, 1.24, 0.08, 2.1, 0.08, DARK)
    it.box(0, -0.45, 1.24, 0.08, 0, 0.08, DARK)
    cylx(it, 0, 0.05, 1.5, 0.03, 1.185, CHROME)
    reg(it, GYM, ["smith machine", "squat rack", "barbell", "weight machine", "weights", "strength", "gym", "fitness"], "power_rack", "Guided bar")

    it = Item("pull_up_bar_wall", "Pull-up bar, wall", (1.2, 0.62, 0.4), "sport")
    b = -0.31
    it.box(0, b + 0.015, 0.9, 0.03, 0.28, 0.08, DARK)
    it.box(0, b + 0.015, 0.9, 0.03, 0.0, 0.08, DARK)
    for s in (-1, 1):
        it.box(s * 0.38, b + 0.3, 0.04, 0.56, 0.3, 0.04, DARK)
        outline(it, [(b + 0.03, 0.02), (b + 0.03, 0.07), (b + 0.45, 0.3), (b + 0.52, 0.3)], "x", s * 0.38, 0.035, DARK)
        slant_x(it, b + 0.575, s * 0.5, s * 0.6, 0.31, 0.03, 0.05, 0.035, RUBBER)
        cylz(it, s * 0.2, b + 0.5, 0.2, 0.035, 0.34, RUBBER)
    cylx(it, 0, b + 0.58, 1.1, 0.035, 0.31, CHROME)
    reg(it, [*GYM, "bedroom", "garden"], ["pull up bar", "chin up bar", "wall mounted", "calisthenics", "strength", "gym", "fitness"], "pull_up_bar", "On the wall, 120 cm", mount="wall", wall_y=2.0)

    it = Item("dip_station", "Power tower with dip bars", (1.0, 1.2, 2.2), "sport")
    b = -0.6
    for s in (-1, 1):
        it.box(s * 0.42, 0, 0.07, 1.2, 0, 0.06, DARK)
        it.box(s * 0.32, b + 0.35, 0.07, 0.07, 0.06, 2.1, DARK, edges="faint")
        it.box(s * 0.32, b + 0.7, 0.06, 0.65, 1.1, 0.06, DARK)
        rbox(it, s * 0.32, b + 0.6, 0.11, 0.3, 1.16, 0.06, BLACK, 0.4)
        cylv(it, s * 0.32, b + 1.0, 0.035, 1.14, 0.13, RUBBER)
        it.box(s * 0.38, b + 0.35, 0.14, 0.06, 0.02, 0.05, DARK)
    it.box(0, b + 0.35, 0.64, 0.06, 0.5, 0.06, DARK)
    rbox(it, 0, b + 0.42, 0.28, 0.07, 1.1, 0.5, BLACK, 0.3)
    it.box(0, b + 0.35, 0.64, 0.05, 1.3, 0.06, DARK)
    cylx(it, 0, b + 0.35, 1.0, 0.035, 2.14, RUBBER)
    reg(it, GYM, ["dip station", "power tower", "pull up bar", "chin up", "calisthenics", "strength", "gym", "fitness"], "pull_up_bar", "Power tower")

    it = Item("barbell_floor", "Barbell on the floor", (2.2, 0.45, 0.45), "sport")
    cylx(it, 0, 0, 1.31, 0.028, 0.211, CHROME)
    for s in (-1, 1):
        cylx(it, s * 0.88, 0, 0.44, 0.05, 0.2, CHROME)
        for dx, dia, c in ((0.69, 0.45, RED), (0.745, 0.45, "#2a62c8"), (0.79, 0.45, YELLOW), (0.83, 0.28, BLACK)):
            cylx(it, s * dx, 0, 0.045, dia, 0.225 - dia / 2, c)
    reg(it, GYM, ["barbell", "deadlift", "olympic bar", "bumper plates", "weights", "strength", "gym", "fitness"], "barbell", "Loaded, coloured plates")

    it = Item("kettlebell_trio", "Three kettlebells", (0.75, 0.25, 0.3), "sport")
    for x, r, c in ((-0.25, 0.17, YELLOW), (0.0, 0.19, "#2a62c8"), (0.26, 0.22, RED)):
        sph(it, x, 0, r, 0.0, c, dh=r * 0.95)
        for s in (-1, 1):
            slant_x(it, 0, x + s * r * 0.36, x + s * r * 0.3, r * 0.72, r * 0.5, 0.026, 0.03, DARK)
        cylx(it, x, 0, r * 0.66, 0.032, r * 1.17, DARK)
    reg(it, [*GYM, "bedroom", "living"], ["kettlebell", "kettlebells", "weights", "strength", "crossfit", "gym", "fitness"], "kettlebell", "Three sizes")

    it = Item("dumbbell_pair_hex", "Pair of dumbbells", (0.32, 0.4, 0.13), "sport")
    for e in (-1, 1):
        cylx(it, 0, e * 0.11, 0.14, 0.032, 0.049, CHROME)
        for s in (-1, 1):
            hexa = [(e * 0.11 + 0.07 * math.cos(math.radians(60 * i)), 0.0607 + 0.07 * math.sin(math.radians(60 * i))) for i in range(6)]
            outline(it, hexa, "x", s * 0.11, 0.09, RUBBER)
    reg(it, [*GYM, "bedroom", "living"], ["dumbbell", "dumbbells", "hex dumbbell", "weights", "strength", "gym", "fitness"], "dumbbell", "Hex, pair")

    it = Item("adjustable_dumbbells_stand", "Adjustable dumbbells on a stand", (0.75, 0.5, 0.85), "sport")
    for s in (-1, 1):
        slant_x(it, 0, s * 0.3, s * 0.22, 0.04, 0.56, 0.05, 0.08, DARK)
        it.box(s * 0.3, 0, 0.06, 0.5, 0, 0.04, DARK)
        rbox(it, s * 0.19, 0, 0.22, 0.44, 0.63, 0.06, BLACK, 0.2)
        cylz(it, s * 0.19, 0, 0.14, 0.035, 0.75, CHROME)
        for e in (-1, 1):
            for i in range(4):
                cylz(it, s * 0.19, e * (0.09 + 0.03 * i), 0.022, 0.19 - 0.012 * i, 0.672 + 0.006 * i, RUBBER if i % 2 else GREY)
            cylz(it, s * 0.19, e * 0.205, 0.015, 0.08, 0.727, RED)
    it.box(0, 0, 0.5, 0.06, 0.58, 0.05, DARK)
    reg(it, [*GYM, "bedroom", "living"], ["adjustable dumbbells", "dumbbell", "dumbbells", "weights", "stand", "strength", "gym", "fitness"], "dumbbell", "On a stand")

    # ---- mats, boxes, climbing
    it = Item("plyo_box_set", "Plyo boxes, three sizes", (0.95, 1.5, 0.76), "sport")
    for z, y in ((-0.45, 0.76), (0.1, 0.51), (0.55, 0.31)):
        d = 0.5 if y > 0.6 else 0.45 if y > 0.4 else 0.38
        it.box(0, z, 0.9 if y > 0.6 else 0.76, d, 0, y, WOOD, edges="faint")
        it.box(0, z + d / 2, 0.14, 0.004, y * 0.62, 0.05, BLACK)
        it.box(0, z, (0.9 if y > 0.6 else 0.76) - 0.1, d - 0.1, y, 0.003, "#b8874a")
    reg(it, GYM, ["plyo box", "plyometric box", "jump box", "box jump", "crossfit", "gym", "fitness", "wood"], "plyo_box", "Set of three, wood")

    it = Item("medicine_ball_rack", "Medicine balls on a stand", (0.45, 0.4, 1.35), "sport")
    it.box(0, 0, 0.42, 0.4, 0, 0.04, DARK)
    it.box(0, -0.12, 0.06, 0.05, 0.04, 1.3, DARK)
    for i, c in enumerate((RED, "#2a62c8", YELLOW, "#3a9a4a", BLACK)):
        d = 0.27 - 0.012 * i
        y = 0.07 + 0.26 * i
        it.box(0, 0.02, 0.16, 0.28, y, 0.015, GREY)
        sph(it, 0, 0.04, d - 0.02, y + 0.013, c)
    reg(it, GYM, ["medicine ball", "slam ball", "weighted ball", "rack", "strength", "gym", "fitness"], "medicine_ball", "Five balls on a stand")

    it = Item("gym_floor_mats", "Gym floor tiles, 3 × 2 m", (3.0, 2.0, 0.02), "sport")
    for i in range(3):
        for j in range(2):
            it.box(i - 1.0, j - 0.5, 0.995, 0.995, 0, 0.02, "#2b2d31" if (i + j) % 2 else "#33363b", edges="faint")
    reg(it, GYM, ["gym flooring", "gym mat", "rubber mat", "floor tiles", "rubber floor", "gym", "fitness", "garage gym"], "gym_mat", "Rubber, six tiles", surface=False)

    it = Item("gymnastics_mat_folding", "Gymnastics mat", (1.2, 2.4, 0.05), "sport")
    for i in range(4):
        it.box(0, (i - 1.5) * 0.6, 1.2, 0.594, 0, 0.05, "#2a62c8" if i % 2 else "#e8504a", edges="faint")
    reg(it, [*GYM, "kids", "playroom"], ["gymnastics mat", "tumbling mat", "exercise mat", "folding mat", "gym mat", "kids", "yoga", "fitness"], "gym_mat", "Four panels, 240 cm", surface=False)

    it = Item("foam_rollers", "Foam rollers", (0.6, 0.35, 0.15), "sport")
    for z, d, c in ((-0.09, 0.15, "#2a9a9a"), (0.09, 0.13, BLACK)):
        cylx(it, 0, z, 0.6 if d > 0.14 else 0.45, d, 0, c)
        cylx(it, 0, z, 0.604 if d > 0.14 else 0.454, d * 0.5, d * 0.25, GREY)
    reg(it, [*GYM, "bedroom", "living"], ["foam roller", "massage roller", "stretching", "yoga", "pilates", "recovery", "gym", "fitness"], "foam_roller", "Two sizes")

    it = Item("step_platform", "Aerobic step", (1.1, 0.42, 0.2), "sport")
    rbox(it, 0, 0, 1.1, 0.4, 0.12, 0.08, "#2a9a9a", 0.3)
    it.box(0, 0, 0.95, 0.32, 0.199, 0.004, BLACK)
    for s in (-1, 1):
        for j in range(2):
            rbox(it, s * 0.4, 0, 0.28 + 0.02 * j, 0.42, 0.06 * (1 - j), 0.06, GREY, 0.2)
    reg(it, [*GYM, "bedroom", "living"], ["aerobic step", "step", "stepper", "aerobics", "cardio", "gym", "fitness"], "step_platform", "110 cm, raised")

    it = Item("resistance_bands_wall", "Resistance bands on a rail", (0.6, 0.1, 1.15), "sport")
    it.box(0, -0.035, 0.6, 0.03, 1.07, 0.08, WOOD, edges="faint")
    for i, c in enumerate((RED, YELLOW, "#3a9a4a", "#2a62c8", BLACK)):
        x = (i - 2) * 0.11
        cylz(it, x, 0.0, 0.06, 0.018, 1.09, CHROME)
        w = 0.012 + 0.006 * i
        for s in (-1, 1):
            it.box(x + s * 0.02, 0.01, 0.006 + w * 0.6, 0.008, 0.02 + 0.03 * i, 1.08 - 0.03 * i, c)
        it.box(x, 0.01, 0.045 + w * 0.6, 0.008, 0.02 + 0.03 * i, 0.012, c)
    reg(it, GYM, ["resistance bands", "exercise bands", "fitness bands", "stretching", "wall rail", "gym", "fitness"], "resistance_bands", "Five bands", mount="wall", wall_y=0.9)

    it = Item("gymnastic_rings", "Gymnastic rings", (0.73, 0.08, 1.4), "sport")
    for s in (-1, 1):
        it.box(s * 0.25, 0, 0.03, 0.004, 0.21, 1.15, YELLOW)
        it.box(s * 0.25, 0, 0.08, 0.08, 1.36, 0.04, DARK)
        pts = [(s * 0.25 + 0.117 * math.cos(math.radians(a)), 0.117 + 0.117 * math.sin(math.radians(a))) for a in range(90, 451, 40)]
        inner = [(s * 0.25 + 0.089 * math.cos(math.radians(a)), 0.117 + 0.089 * math.sin(math.radians(a))) for a in range(450, 89, -40)]
        outline(it, pts[:10] + inner[:10], "z", 0, 0.028, WOOD)
    reg(it, [*GYM, "garden"], ["gymnastic rings", "rings", "gymnastics", "calisthenics", "pull up", "gym", "fitness"], "gymnastic_rings", "Wooden, on straps", mount="ceiling")

    it = Item("climbing_rope", "Climbing rope", (0.12, 0.12, 2.3), "sport")
    cylv(it, 0, 0, 0.04, 0, 2.25, "#c9a66a")
    cylv(it, 0, 0, 0.06, 0.0, 0.1, BLACK)
    cylv(it, 0, 0, 0.12, 2.25, 0.05, DARK)
    reg(it, [*GYM, "kids", "playroom"], ["climbing rope", "gym rope", "rope", "climbing", "crossfit", "gym", "fitness"], "climbing_rope", "Hanging, 230 cm", mount="ceiling")

    it = Item("battle_ropes", "Battle ropes", (0.9, 3.0, 0.4), "sport")
    it.box(0, -1.4, 0.3, 0.2, 0, 0.04, DARK)
    cylv(it, 0, -1.4, 0.09, 0.04, 0.3, CHROME)
    for s in (-1, 1):
        x0, z0 = s * 0.05, -1.32
        for i in range(8):
            x1 = s * (0.1 + 0.035 * i) + 0.06 * math.sin(i * 1.6)
            z1 = z0 + 0.32
            cxs, czs = (x0 + x1) / 2, (z0 + z1) / 2
            L = math.hypot(x1 - x0, z1 - z0) + 0.02
            it.box(cxs, czs, 0.045, L, 0, 0.045, BLACK, rot=round(-math.degrees(math.atan2(x1 - x0, z1 - z0)), 1))
            x0, z0 = x1, z1
        cylz(it, x0, z0 + 0.1, 0.24, 0.05, 0, RED)
    reg(it, [*GYM, "garden"], ["battle ropes", "battle rope", "rope", "crossfit", "cardio", "gym", "fitness"], "battle_ropes", "Anchored, 3 m", surface=False)

    for item_id, name, W, H, variant in (("climbing_wall_kids", "Climbing wall, children's", 1.2, 1.8, "Children's, 120 × 180 cm"), ("climbing_wall_boulder", "Climbing wall, bouldering", 2.4, 2.5, "Bouldering, 240 × 250 cm")):
        it = Item(item_id, name, (W, 0.14, H), "sport")
        n = round(W / 1.2)
        for i in range(n):
            for j in range(2):
                it.box((i - (n - 1) / 2) * 1.2, -0.055, 1.195, 0.03, j * H / 2, H / 2 - 0.004, WOOD, edges="faint")
        cols = (RED, "#2a62c8", YELLOW, "#3a9a4a", "#d9692a", "#8a3ab0")
        rows = 7 if n == 1 else 8
        per = 3 if n == 1 else 5
        for j in range(rows):
            for i in range(per):
                x = (i + 0.5) / per * W - W / 2 + 0.11 * math.sin(i * 2.7 + j * 1.9)
                y = 0.12 + (H - 0.35) * j / (rows - 1) + 0.05 * math.sin(i * 4.1 + j)
                d = 0.1 + 0.035 * ((i * 5 + j * 3) % 3)
                it.p("sphere", x, 0.0, d * 1.2, 0.09, y, d * 0.8, cols[(i * 2 + j * 5) % 6])
        reg(it, [*GYM, "kids", "playroom", "garden"], ["climbing wall", "bouldering", "climbing", "climbing holds", "kids", "boulder", "gym", "fitness"], "climbing_wall", variant, mount="wall", wall_y=0.0)

    it = Item("hangboard", "Climbing hangboard", (0.62, 0.07, 0.18), "sport")
    rbox(it, 0, 0, 0.62, 0.06, 0, 0.18, WOOD, 0.2)
    for s in (-1, 1):
        for y in (0.03, 0.09):
            it.box(s * 0.2, 0.029, 0.12, 0.006, y, 0.028, DARK)
        it.box(s * 0.07, 0.029, 0.06, 0.006, 0.03, 0.024, DARK)
    reg(it, GYM, ["hangboard", "fingerboard", "climbing", "bouldering", "pull up", "training", "gym"], "climbing_wall", "Hangboard, above a door", mount="wall", wall_y=2.1)

    it = Item("ballet_barre", "Ballet barre", (1.5, 0.6, 1.1), "sport")
    for s in (-1, 1):
        it.box(s * 0.68, 0, 0.04, 0.6, 0, 0.04, WHITE)
        it.box(s * 0.68, 0, 0.04, 0.04, 0.04, 1.02, WHITE)
        it.box(s * 0.68, 0.06, 0.03, 0.12, 0.78, 0.03, WHITE)
    cylx(it, 0, 0, 1.5, 0.045, 1.05, WOOD)
    cylx(it, 0, 0.12, 1.5, 0.045, 0.78, WOOD)
    reg(it, [*GYM, "bedroom", "kids"], ["ballet barre", "ballet bar", "dance", "barre", "stretching", "studio", "fitness"], "ballet_barre", "Freestanding, 150 cm")

    it = Item("balance_beam", "Balance beam", (0.45, 2.4, 0.2), "sport")
    rbox(it, 0, 0, 0.1, 2.4, 0.1, 0.1, "#8a6ad0", 0.3)
    for s in (-1, 1):
        it.p("loft", 0, s * 0.95, 0.45, 0.14, 0, 0.1, WOOD, tx=0, tz=s * 0.95, tw=0.12, td=0.14)
    reg(it, [*GYM, "kids", "playroom"], ["balance beam", "gymnastics", "beam", "kids", "balance", "gym", "fitness"], "balance_beam", "Low, 240 cm")

    for it in h.ITEMS[before:]:
        let_recolour(it)
