"""Generate the bundled pack amluto.games (#673): pool and snooker, table games, arcade machines, floor games and sport.

    python tools/gen_games.py

Our own designs from simple shapes, in true sizes, with no maker's name on them. Parts are written in metres from the
item's centre on the floor (x across, z in depth with the front at +z, y up), with the helpers of gen_hobby.py. The
long side of a playing table runs along x.

Devices: arcade machines show a media player on their `screen`, and their lit signs are a `lights` slot that glows
with a light or a switch; the jukebox is a media player.
"""

from __future__ import annotations

import math

from gen_hobby import BAIZE, BLACK, BLUE, CHROME, DARK, GREY, RED, RUBBER, Item, cylv, cylx, cylz, lathe, outline, rbox, shade, slant, slant_x, sph
from pack_builder import let_recolour, write_pack

PACK = "amluto.games"
WALNUT = "#4a2e1c"
OAK = "#b58a55"
WHITE = "#f1efe8"
YELLOW = "#e0b83a"
ORANGE = "#d9692a"
NET = "#d9dde0"
CLOTHS = {BAIZE, "#8e1f2a", "#a3202a", "#5f666d", "#454b51"}  # playing cloths
BALLS = ["#d8c020", "#2a5db0", "#c1272d", "#6a2a8a", "#d6702c", "#1f7a45", "#7a1f1f", "#1b1c1f"]
GAMES = ["games", "hobby", "living", "garage", "cellar"]
PLAY = ["games", "hobby", "kids", "playroom", "garage"]
OUT = ["garden", "outdoor", "terrace"]

ITEMS: list[Item] = []
GLOW = {"slot": "lights", "kind": "glow"}
LIGHTS = [{"id": "lights", "kind": "glow"}]


def reg(it: Item, rooms: list[str], tags: list[str], family: str, variant: str, **extra) -> Item:
    assert len(tags) <= 12 and all(len(t) <= 30 for t in tags), it.id
    it.meta = {"room": rooms, "tags": tags, "family": family, "variant": {"en": variant}, **extra}
    ITEMS.append(it)
    return it


def corners(it: Item, dx: float, dz: float, w: float, h: float, c: str, y: float = 0.0, **k) -> None:
    for sx in (-1, 1):
        for sz in (-1, 1):
            it.box(sx * dx, sz * dz, w, w, y, h, c, **k)


def frame(it: Item, L: float, Wd: float, t: float, y: float, h: float, c: str, **k) -> None:
    """Four rails around a table top: the long ones over the whole length."""
    for s in (-1, 1):
        it.box(0, s * (Wd / 2 - t / 2), L, t, y, h, c, **k)
        it.box(s * (L / 2 - t / 2), 0, t, Wd - 2 * t, y, h, c, **k)


def net_xy(it: Item, x0: float, x1: float, y0: float, y1: float, z: float, nx: int, ny: int, c: str = NET, t: float = 0.012) -> None:
    """An upright net facing the front: thin cords."""
    for i in range(nx + 1):
        it.box(x0 + (x1 - x0) * i / nx, z, t, t, y0, y1 - y0, c)
    for j in range(ny + 1):
        it.box((x0 + x1) / 2, z, x1 - x0, t, y0 + (y1 - y0 - t) * j / ny, t, c)


# --------------------------------------------------------------------------- pool, snooker and billiards


def cue_table(item_id: str, name: str, L: float, Wd: float, H: float, cloth: str, body: str, variant: str, tags: list[str], *,
              legs: int = 4, pockets: bool = True, rack: str = "pool", modern: bool = False) -> None:
    it = Item(item_id, name, (L, Wd, H), "table")
    rail, bed = 0.12, H - 0.045
    if modern:
        for sx in (-1, 1):
            it.box(sx * L * 0.32, 0, 0.12, Wd * 0.7, 0, H - 0.22, body)
            it.box(sx * L * 0.32, 0, 0.3, Wd * 0.8, 0, 0.04, DARK)
    else:
        xs = [-L / 2 + 0.2, L / 2 - 0.2] + ([0.0] if legs == 6 else []) + ([-L / 6, L / 6] if legs == 8 else [])
        for x in xs:
            for sz in (-1, 1):
                lathe(it, x, sz * (Wd / 2 - 0.2), 0.17, 0, H - 0.2, body, [[0.55, 0], [0.7, 0.06], [0.5, 0.12], [0.75, 0.45], [1, 0.75], [0.6, 0.82], [1, 0.88], [1, 1]])
    rbox(it, 0, 0, L - 0.1, Wd - 0.1, H - 0.23, 0.17, body, 0.15)
    it.box(0, 0, L - 0.04, Wd - 0.04, H - 0.06, 0.012, shade(body, 0.8) if body.startswith("#") else body)
    it.box(0, 0, L - 2 * rail, Wd - 2 * rail, H - 0.05, 0.005, cloth)
    frame(it, L, Wd, rail, H - 0.05, 0.05, body, edges="faint")
    cushion = shade(cloth, 0.72)
    gap = 0.07 if pockets else 0.0
    for s in (-1, 1):
        it.box(s * (L / 2 - rail - 0.02), 0, 0.04, Wd - 2 * rail - 2 * gap, bed, 0.032, cushion)
        if pockets:
            half = (L - 2 * rail) / 2
            for sx in (-1, 1):
                it.box(sx * (half / 2 + 0.0), s * (Wd / 2 - rail - 0.02), half - 0.16, 0.04, bed, 0.032, cushion)
        else:
            it.box(0, s * (Wd / 2 - rail - 0.02), L - 2 * rail, 0.04, bed, 0.032, cushion)
    if pockets:
        for sx in (-1, 0, 1):
            for sz in (-1, 1):
                px, pz = sx * (L / 2 - rail + (0.005 if sx else 0)), sz * (Wd / 2 - rail + (-0.005 if sx else 0.02))
                cylv(it, px, pz, 0.13 if sx else 0.12, H - 0.052, 0.054, BLACK)
    r = 0.0286 if rack != "snooker" else 0.02625
    y = bed + 0.002
    rows = {"pool": 4, "snooker": 4}.get(rack, 0)
    bx = L * 0.2
    k = 0
    for row in range(rows):
        for j in range(row + 1):
            c = BALLS[k % 8] if rack == "pool" else "#b3161d"
            sph(it, bx + row * r * 1.76, (j - row / 2) * r * 2.02, r * 2, y, c)
            k += 1
    if rack == "snooker":
        for x, z, c in ((-0.29, 0, "#7a4a22"), (-0.29, 0.145, "#1f7a45"), (-0.29, -0.145, YELLOW), (0.0, 0, "#2a5db0"), (0.17, 0, "#e88aa0"), (0.36, 0, BLACK)):
            sph(it, x * L, z * Wd, r * 2, y, c)
        it.box(-0.29 * L, 0, 0.006, Wd - 2 * rail - 0.08, bed + 0.0005, 0.001, WHITE)
        sph(it, -0.36 * L, 0.06, r * 2, y, WHITE)
    elif rack == "pool":
        sph(it, -L * 0.24, 0.03, r * 2, y, WHITE)
    else:
        for x, z, c in ((-0.25, 0, WHITE), (0.22, 0, RED), (-0.25, 0.17, YELLOW)):
            sph(it, x * L, z, 0.0615, y, c)
    reg(it, GAMES, tags, "pool_table", variant, surface=False)
    let_recolour(it, {"fabric": {cloth, cushion}, "wood": {body, shade(body, 0.8)}}, {"fabric": "fabric", "wood": "frame"})


def pool_tables() -> None:
    def t(*more: str) -> list[str]:
        return ["pool table", "pool", "billiards", "cue sports", "pub", "games room", *more]

    cue_table("pool_table_6ft", "Pool table, 6 ft", 1.88, 1.02, 0.8, BAIZE, OAK, "6 ft, green cloth, oak", t("6ft", "6 foot", "small"))
    cue_table("pool_table_6ft_black", "Pool table, 6 ft, black", 1.88, 1.02, 0.8, "#2a5db0", BLACK, "6 ft, blue cloth, black", t("6ft", "6 foot", "small"), modern=True)
    cue_table("pool_table_7ft_blue", "Pool table, 7 ft, blue", 2.13, 1.19, 0.82, "#2a5db0", WALNUT, "7 ft, blue cloth, walnut", t("7ft", "7 foot", "pub size"))
    cue_table("pool_table_7ft_red", "Pool table, 7 ft, white and red", 2.13, 1.19, 0.82, "#a3202a", WHITE, "7 ft, red cloth, white", t("7ft", "7 foot", "modern"), modern=True)
    cue_table("pool_table_8ft_grey", "Pool table, 8 ft, grey", 2.46, 1.35, 0.82, "#5f666d", BLACK, "8 ft, grey cloth, black", t("8ft", "8 foot", "modern"), modern=True)
    cue_table("pool_table_9ft", "Pool table, 9 ft", 2.9, 1.63, 0.82, "#2f78a8", WALNUT, "9 ft, tournament blue", t("9ft", "9 foot", "american pool", "tournament"), legs=6)
    cue_table("snooker_table_9ft", "Snooker table, 9 ft", 2.95, 1.62, 0.86, BAIZE, "#5a2f1c", "9 ft", t("snooker table", "snooker", "9ft"), legs=6, rack="snooker")
    cue_table("snooker_table_10ft", "Snooker table, 10 ft", 3.25, 1.78, 0.86, BAIZE, "#5a2f1c", "10 ft", t("snooker table", "snooker", "10ft"), legs=6, rack="snooker")
    cue_table("snooker_table_12ft", "Snooker table, 12 ft", 3.88, 2.08, 0.86, BAIZE, "#5a2f1c", "12 ft, full size", t("snooker table", "snooker", "12ft", "full size"), legs=8, rack="snooker")
    cue_table("carom_table_10ft", "Carom billiard table", 3.1, 1.69, 0.8, "#2f78a8", WALNUT, "10 ft, no pockets", t("carom", "french billiards", "three cushion", "10ft"), legs=6, pockets=False, rack="carom")


def pool_dining() -> None:
    L, Wd, H = 2.2, 1.25, 0.8
    it = Item("pool_dining_table_7ft", "Pool dining table, 7 ft", (L, Wd, H), "table")
    corners(it, L / 2 - 0.1, Wd / 2 - 0.1, 0.1, H - 0.16, "#2f3236")
    it.box(0, 0, L - 0.06, Wd - 0.06, H - 0.17, 0.11, "#2f3236")
    it.box(0, 0, L - 0.2, Wd - 0.2, H - 0.06, 0.01, "#5f666d")
    frame(it, L, Wd, 0.1, H - 0.06, 0.035, "#2f3236", edges="faint")
    for s in (-1, 1):
        it.box(0.55, s * (Wd / 2 - 0.12), L / 2 - 0.35, 0.04, H - 0.05, 0.028, "#454b51")
    it.box(L / 2 - 0.12, 0, 0.04, Wd - 0.36, H - 0.05, 0.028, "#454b51")
    for x in (0.0, L / 2 - 0.11):
        for s in (-1, 1):
            cylv(it, x, s * (Wd / 2 - 0.11), 0.11, H - 0.058, 0.036, BLACK)
    for i in range(2):  # two of the three oak tops are on: dinner at one end, pool at the other
        it.box(-L / 2 + 0.36 + i * 0.7, 0, 0.695, Wd, H - 0.025, 0.025, OAK, edges="faint")
    for i, c in enumerate(BALLS[:5]):
        sph(it, 0.62 + 0.08 * i, (-1) ** i * 0.12 * (i % 3), 0.0572, H - 0.05, c)
    reg(it, ["dining", *GAMES], ["pool dining table", "pool table", "dining table", "convertible", "2 in 1", "7ft", "billiards", "games room"], "pool_table", "7 ft, dining top half on", surface=False)


def bumper_pool() -> None:
    it = Item("bumper_pool_table", "Bumper pool table", (1.38, 1.38, 0.8), "table")
    ring = [(round(0.5 * math.cos(math.radians(22.5 + 45 * i)) / math.cos(math.radians(22.5)), 4), round(0.5 * math.sin(math.radians(22.5 + 45 * i)) / math.cos(math.radians(22.5)), 4)) for i in range(8)]

    def octo(w: float, y: float, h: float, c: str, **k) -> None:
        it.p("poly", 0, 0, w, w, y, h, c, pts=[list(p) for p in ring], axis="y", **k)

    octo(0.5, 0.0, 0.1, WALNUT)
    octo(0.36, 0.1, 0.5, WALNUT)
    octo(1.2, 0.6, 0.12, WALNUT)
    octo(1.38, 0.72, 0.07, "#5a381f", edges="faint")
    octo(1.16, 0.785, 0.008, "#a3202a")
    for i in range(12):
        a = math.radians(30 * i)
        cylv(it, 0.2 * math.cos(a), 0.2 * math.sin(a), 0.045, 0.79, 0.03, WHITE if i % 2 else RED)
    for s in (-1, 1):
        cylv(it, s * 0.5, 0, 0.1, 0.788, 0.006, BLACK)
        for j in range(3):
            sph(it, s * 0.42, (j - 1) * 0.16 + 0.04, 0.054, 0.793, RED if s < 0 else WHITE)
    reg(it, GAMES, ["bumper pool", "pool table", "octagonal", "billiards", "pub", "games room", "cue sports"], "pool_table", "Eight sided, 138 cm", surface=False)


def cue_things() -> None:
    it = Item("cue_stand_floor", "Cue stand", (0.46, 0.46, 1.48), "storage")
    cylv(it, 0, 0, 0.46, 0, 0.05, WALNUT, edges="faint")
    cylv(it, 0, 0, 0.05, 0.05, 1.0, WALNUT)
    cylv(it, 0, 0, 0.38, 0.95, 0.03, WALNUT, edges="faint")
    for i in range(8):
        a = math.radians(45 * i)
        x, z = 0.17 * math.cos(a), 0.17 * math.sin(a)
        cylv(it, x, z, 0.026, 0.05, 0.4, BLACK if i % 2 else "#5a2f1c")
        cylv(it, x, z, 0.015, 0.45, 1.02, "#d8b678")
    for i, c in enumerate(BALLS[:6]):
        a = math.radians(60 * i)
        sph(it, 0.08 * math.cos(a), 0.08 * math.sin(a), 0.0572, 0.98, c)
    reg(it, GAMES, ["cue stand", "cue rack", "pool cues", "snooker cues", "billiards", "games room", "storage"], "cue_rack", "Floor stand, eight cues")

    it = Item("pool_balls_rack", "Pool balls in a triangle", (0.32, 0.3, 0.06), "deco")
    r = 0.0286
    k = 0
    for row in range(5):
        for j in range(row + 1):
            sph(it, (j - row / 2) * 2 * r, -0.1 + row * r * 1.74, 2 * r, 0, BALLS[(k * 3) % 8])
            k += 1
    for s in (-1, 1):
        slant_bar(it, s * 0.158, 0.135, s * 0.005, -0.145, 0.012, 0.0, 0.035, WALNUT)
    it.box(0, 0.14, 0.32, 0.012, 0, 0.035, WALNUT)
    reg(it, GAMES, ["pool balls", "billiard balls", "triangle", "rack", "pool", "table decor", "games room"], "pool_balls", "Fifteen balls", surface=False)


def slant_bar(it: Item, x0: float, z0: float, x1: float, z1: float, t: float, y: float, h: float, c: str, **k) -> None:
    """A flat bar on the floor plan from (x0, z0) to (x1, z1)."""
    nx, nz = z1 - z0, -(x1 - x0)
    n = math.hypot(nx, nz)
    nx, nz = nx / n * t / 2, nz / n * t / 2
    plan(it, [(x0 - nx, z0 - nz), (x1 - nx, z1 - nz), (x1 + nx, z1 + nz), (x0 + nx, z0 + nz)], y, h, c, **k)


def plan(it: Item, pts: list[tuple[float, float]], y: float, h: float, c: str, **k) -> None:
    """A flat outline seen from above, points (x, z) in metres."""
    xs, zs = [p[0] for p in pts], [p[1] for p in pts]
    x0, x1, z0, z1 = min(xs), max(xs), min(zs), max(zs)
    fr = [[round((p[0] - (x0 + x1) / 2) / (x1 - x0), 4), round((p[1] - (z0 + z1) / 2) / (z1 - z0), 4)] for p in pts]
    it.p("poly", (x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0, y, h, c, pts=fr, axis="y", **k)


# --------------------------------------------------------------------------- table football and air hockey


def football_table(item_id: str, name: str, L: float, Wd: float, H: float, body: str, legs: str, teams: tuple[str, str], variant: str, tags: list[str], rooms: list[str]) -> None:
    """Eight rods of 1-2-3-5-5-3-2-1 men; `Wd` is the cabinet's depth, the handles stand out at the front and back."""
    it = Item(item_id, name, (L, Wd, H), "table")
    top = H - 0.02
    deep = min(0.26, H * 0.3)
    base = top - deep
    if legs == "panel":
        for s in (-1, 1):
            it.box(s * (L / 2 - 0.12), 0, 0.14, Wd - 0.08, 0.02, base - 0.02, body, edges="faint")
            it.box(s * (L / 2 - 0.12), 0, 0.2, Wd, 0, 0.03, DARK)
    elif legs == "none":
        base = 0.0
    else:
        corners(it, L / 2 - 0.08, Wd / 2 - 0.07, 0.09, base, legs)
        for s in (-1, 1):
            it.box(s * (L / 2 - 0.08), 0, 0.04, Wd - 0.2, base * 0.3, 0.05, legs)
    pitch = top - min(0.1, deep * 0.5)
    it.box(0, 0, L - 0.02, Wd - 0.02, base, pitch - base, body, edges="faint")
    it.box(0, 0, L - 0.1, Wd - 0.08, pitch, 0.003, "#2f8a4a")
    it.box(0, 0, 0.006, Wd - 0.08, pitch + 0.003, 0.001, WHITE)
    cylv(it, 0, 0, Wd * 0.3, pitch + 0.0028, 0.001, "#58a86e")
    frame(it, L, Wd, 0.045, pitch, top - pitch, body, edges="faint")
    for s in (-1, 1):
        it.box(s * (L / 2 - 0.05), 0, 0.012, Wd * 0.3, pitch, (top - pitch) * 0.75, BLACK)
        for i in range(2):
            it.box(s * (L / 2 - 0.022), (i - 0.5) * 0.05, 0.02, 0.03, top, 0.02, teams[0 if s < 0 else 1])
    men = [(1, 0), (2, 0), (3, 1), (5, 0), (5, 1), (3, 0), (2, 1), (1, 1)]
    step = (L - 0.2) / 7
    man_h = top - pitch
    for i, (n, team) in enumerate(men):
        x = -L / 2 + 0.1 + i * step
        side = 1 if team == 0 else -1
        out = min(0.2, Wd * 0.26)  # how far a rod stands out on its team's side
        thick = min(0.032, Wd * 0.05)
        cylz(it, x, side * out * 0.35, Wd + out, thick * 0.45, top - 0.033 - thick * 0.22, CHROME)
        cylz(it, x, side * (Wd / 2 + out * 0.62), out * 0.46, thick, top - 0.033 - thick / 2, RUBBER)
        gap = {1: 0, 2: Wd * 0.34, 3: Wd * 0.26, 5: Wd * 0.165}[n]
        for j in range(n):
            it.box(x, (j - (n - 1) / 2) * gap, 0.03, 0.032, pitch + 0.008, man_h + 0.012, teams[team])
    sph(it, 0.05, 0.07, 0.034, pitch + 0.003, WHITE)
    reg(it, rooms, tags, "table_football", variant, surface=False)


def football_tables() -> None:
    tags = ["table football", "foosball", "fussball", "foosball table", "football table", "kicker", "babyfoot", "games room"]
    football_table("foosball_table_pub", "Table football, pub style", 1.5, 0.76, 0.92, "#23262b", "panel", (RED, "#3a78d0"), "Pub style, black", [*tags, "pub", "arcade"], GAMES)
    football_table("foosball_table_oak", "Table football, oak", 1.45, 0.74, 0.9, OAK, WALNUT, (WHITE, BLACK), "Oak, 145 cm", [*tags, "wood"], GAMES)
    football_table("foosball_table_compact", "Table football, compact", 1.21, 0.61, 0.81, "#e8e6e0", "#2f3236", (ORANGE, BLUE), "Compact, 121 cm", [*tags, "small", "family"], PLAY)
    football_table("foosball_tabletop", "Table football, tabletop", 0.69, 0.37, 0.23, OAK, "none", (RED, BLUE), "For a table, 69 cm", [*tags, "tabletop", "mini"], PLAY)


def air_hockey(item_id: str, name: str, L: float, Wd: float, H: float, body: str, rim: str, variant: str, sign: bool = False) -> None:
    it = Item(item_id, name, (L, Wd, H), "table")
    if sign:
        it.box(0, 0, L - 0.5, Wd - 0.35, 0, H - 0.2, DARK)
        for s in (-1, 1):
            it.box(s * (L / 2 - 0.4), 0, 0.25, Wd - 0.2, 0.0, H - 0.2, body, edges="faint")
    else:
        for s in (-1, 1):
            it.box(s * (L / 2 - 0.25), 0, 0.12, Wd - 0.2, 0.03, H - 0.2, body)
            it.box(s * (L / 2 - 0.25), 0, 0.22, Wd - 0.06, 0, 0.04, DARK)
        it.box(0, 0, L - 0.6, 0.06, 0.2, 0.08, body)
    it.box(0, 0, L - 0.04, Wd - 0.04, H - 0.22, 0.16, body, edges="faint")
    it.box(0, 0, L - 0.1, Wd - 0.1, H - 0.06, 0.005, "#eef4f8")
    frame(it, L, Wd, 0.06, H - 0.06, 0.06, rim, edges="faint")
    line = H - 0.0552
    it.box(0, 0, 0.012, Wd - 0.12, line, 0.001, RED)
    cylv(it, 0, 0, Wd * 0.34, line, 0.0006, "#8fb7e8")
    cylv(it, 0, 0, Wd * 0.31, line, 0.0009, "#eef4f8")
    for s in (-1, 1):
        it.box(s * L * 0.2, 0, 0.012, Wd - 0.12, line, 0.001, BLUE)
        it.box(s * (L / 2 - 0.045), 0, 0.034, Wd * 0.3, H - 0.055, 0.03, BLACK)
        cylv(it, s * L * 0.33, 0.05 * s, 0.1, line, 0.02, RED if s < 0 else BLUE)
        cylv(it, s * L * 0.33, 0.05 * s, 0.035, line + 0.02, 0.05, RED if s < 0 else BLUE)
    cylv(it, 0.1, -0.08, 0.07, line, 0.008, "#f2d13a")
    extra: dict = {"electric": True, "watts": 120, "surface": False}
    if sign:
        for s in (-1, 1):
            cylv(it, s * 0.5, -Wd / 2 + 0.03, 0.05, H, 1.0, CHROME)
        rbox(it, 0, -Wd / 2 + 0.05, 1.3, 0.1, H + 0.75, 0.32, DARK, 0.2)
        it.box(0, -Wd / 2 + 0.104, 1.2, 0.008, H + 0.79, 0.24, "#ff4fa0", glow=True, bind=GLOW)
        for s in (-1, 1):
            it.box(0, s * (Wd / 2 - 0.018), L - 0.3, 0.02, H, 0.012, "#4fd8ff", glow=True, bind=GLOW)
        extra.update(slots=LIGHTS, watts=300)
    reg(it, GAMES, ["air hockey", "air hockey table", "hockey table", "arcade", "puck", "games room", "family"], "air_hockey", variant, **extra)


# --------------------------------------------------------------------------- shuffleboard, table tennis


def shuffleboard(ft: int, L: float, Wd: float) -> None:
    it = Item(f"shuffleboard_{ft}ft", f"Shuffleboard table, {ft} ft", (L, Wd, 0.8), "table")
    n = 2 if ft < 15 else 4
    for i in range(n):
        x = -L / 2 + 0.45 + i * (L - 0.9) / (n - 1)
        it.box(x, 0, 0.16, Wd * 0.7, 0.05, 0.4, WALNUT, edges="faint")
        it.box(x, 0, 0.24, Wd * 0.86, 0, 0.06, WALNUT)
    it.box(0, 0, L, Wd, 0.45, 0.06, WALNUT)  # the cradle the pucks fall into
    for s in (-1, 1):
        it.box(0, s * (Wd / 2 - 0.02), L, 0.04, 0.45, 0.29, WALNUT, edges="faint")
        it.box(s * (L / 2 - 0.02), 0, 0.04, Wd, 0.45, 0.35, WALNUT, edges="faint")
    it.box(0, 0, L - 0.28, Wd - 0.22, 0.51, 0.23, "#d7ac6c", edges="faint")  # the maple board
    for s in (-1, 1):
        for d in (0.17, 0.34):
            it.box(s * (L / 2 - 0.14 - d), 0, 0.006, Wd - 0.22, 0.74, 0.001, BLACK)
        it.box(s * (L / 2 - 0.14 - L * 0.26), 0, 0.012, Wd - 0.22, 0.74, 0.001, RED)
    for i in range(8):
        c = RED if i % 2 else BLUE
        x = L / 2 - 0.3 - 0.09 * i if i < 5 else -L / 2 + 0.3 + 0.08 * (i - 5)
        z = (((i * 7) % 5) - 2) * 0.05
        cylv(it, x, z, 0.06, 0.74, 0.018, CHROME)
        cylv(it, x, z, 0.04, 0.758, 0.01, c)
    reg(it, GAMES, ["shuffleboard", "shuffle board", "shuffleboard table", "table shuffleboard", "pub", "pucks", "games room", f"{ft}ft"], "shuffleboard", f"{ft} ft, {round(L * 100)} cm", surface=False)


def shuffleboard_court() -> None:
    it = Item("shuffleboard_floor_court", "Floor shuffleboard court", (7.0, 1.8, 0.03), "sport")
    it.box(0, 0, 7.0, 1.8, 0, 0.006, "#2f6b5a")
    for s in (-1, 1):
        tri = [(s * 1.2, 0.0), (s * 3.2, -0.8), (s * 3.2, 0.8)]
        plan(it, tri, 0.006, 0.001, "#f0ead8")
        plan(it, [(s * 1.3, 0.0), (s * 3.15, -0.74), (s * 3.15, 0.74)], 0.0065, 0.001, "#3c8270")
        for x in (1.9, 2.5, 3.0):
            it.box(s * x, 0, 0.03, (x - 1.2) / 2.0 * 1.6, 0.0075, 0.0008, "#f0ead8")
        it.box(s * 2.5, 0, 0.5, 0.03, 0.0075, 0.0008, "#f0ead8")
        for j in range(3):
            cylv(it, s * (2.2 + 0.25 * j), -0.3 + 0.25 * j, 0.15, 0.0085, 0.02, YELLOW if s < 0 else BLACK)
    reg(it, [*OUT, "games", "hobby"], ["shuffleboard", "shuffle board", "floor shuffleboard", "deck game", "court", "cruise", "outdoor game"], "shuffleboard", "Floor court, 7 m", surface=False)


def tennis_tables() -> None:
    def table(item_id: str, name: str, L: float, Wd: float, H: float, top: str, legc: str, variant: str, tags: list[str], rooms: list[str], bats: bool = True, half_up: bool = False) -> None:
        it = Item(item_id, name, (L, Wd, H + 0.16), "table")
        y = H - 0.025
        for s in (-1, 1):
            up = half_up and s < 0
            if up:
                it.box(-0.04, 0, 0.025, Wd, y, L / 2, top, edges="faint")
                it.box(-0.026, 0, 0.004, 0.006, y + 0.02, L / 2 - 0.04, WHITE)
                for e in (-1, 1):
                    it.box(-0.026, e * (Wd / 2 - 0.01), 0.004, 0.02, y, L / 2, WHITE)
            else:
                it.box(s * (L / 4 + 0.003), 0, L / 2 - 0.006, Wd, y, 0.025, top, edges="faint")
                it.box(s * L / 4, 0, L / 2 - 0.02, 0.006, H, 0.001, WHITE)
                it.box(s * (L / 2 - 0.01), 0, 0.02, Wd, H, 0.001, WHITE)
                for e in (-1, 1):
                    it.box(s * L / 4, e * (Wd / 2 - 0.01), L / 2 - 0.02, 0.02, H, 0.001, WHITE)
            for e in (-1, 1):
                if not up:
                    it.box(s * L * 0.38, e * Wd * 0.38, 0.045, 0.045, 0, y, legc)
                it.box(s * 0.2, e * Wd * 0.38, 0.045, 0.045, 0.08, y - 0.08, legc)
                cylz(it, s * 0.2, e * Wd * 0.38, 0.04, 0.1, 0, RUBBER)
            it.box(s * 0.2, 0, 0.04, Wd * 0.76, 0.12, 0.04, legc)
        it.box(0, 0, 0.44, 0.04, 0.3, 0.04, legc)
        it.box(0, 0, 0.006, Wd + 0.2, H + 0.005, 0.135, "#33373d")
        it.box(0, 0, 0.012, Wd + 0.2, H + 0.138, 0.0145, WHITE)
        for e in (-1, 1):
            it.box(0, e * (Wd / 2 + 0.1), 0.025, 0.025, H - 0.02, 0.175, legc)
        if bats:
            for x, z, c in ((L * 0.3, 0.2, RED), (L * 0.18, -0.25, BLACK)):
                cylv(it, x, z, 0.155, H + 0.001, 0.012, c)
                it.box(x + 0.11, z, 0.1, 0.028, H + 0.001, 0.02, "#c99a5b")
            sph(it, L * 0.24, 0.02, 0.04, H + 0.001, WHITE)
        if half_up:  # the raised half stands over the net: the item is the other half and its wheels
            mid = L / 4 - 0.11
            it._raw = [(r[0], r[1], r[2] - mid, *r[3:]) for r in it._raw]
            it.W = L / 2 + 0.22
        reg(it, rooms, tags, "table_tennis", variant, surface=False)

    tags = ["table tennis", "ping pong", "ping pong table", "pingpong", "tennis table", "games room"]
    table("table_tennis_green", "Table tennis table, green", 2.74, 1.525, 0.76, "#1f6b48", DARK, "Full size, green, with bats", [*tags, "full size"], GAMES)
    table("table_tennis_outdoor", "Table tennis table, outdoor", 2.74, 1.525, 0.76, "#59636d", "#c9cdd1", "Outdoor, grey", [*tags, "outdoor", "weatherproof"], OUT)
    table("table_tennis_playback", "Table tennis table, one half up", 2.74, 1.525, 0.76, "#1c3f8f", DARK, "One half up, to play alone", [*tags, "playback", "solo", "training"], GAMES, half_up=True)
    table("table_tennis_midi", "Table tennis table, small", 1.8, 0.9, 0.72, "#1c3f8f", DARK, "Small, 180 cm", [*tags, "midi", "small", "compact"], PLAY)


# --------------------------------------------------------------------------- cards, casino and board games


def oval(it: Item, x: float, z: float, L: float, Wd: float, y: float, h: float, c: str, **k) -> None:
    """A stadium shape seen from above: straight sides with half-round ends."""
    r = Wd / 2
    pts = []
    for s, a0 in ((1, -90), (-1, 90)):
        for i in range(10):
            a = math.radians(a0 + 20 * i)
            pts.append((x + s * (L / 2 - r) + r * math.cos(a), z + r * math.sin(a)))
    plan(it, pts, y, h, c, **k)


def chips(it: Item, x: float, z: float, y: float, n: int = 4) -> None:
    for i in range(n):
        cylv(it, x + (i % 2) * 0.045, z + (i // 2) * 0.045, 0.04, y, 0.012 + 0.008 * ((i * 5) % 4), (RED, BLUE, BLACK, WHITE)[i % 4])


def card_tables() -> None:
    it = Item("poker_table_oval", "Poker table, ten seats", (2.13, 1.07, 0.78), "table")
    for s in (-1, 1):
        it.box(s * 0.55, 0, 0.14, 0.5, 0.05, 0.6, WALNUT)
        it.box(s * 0.55, 0, 0.24, 0.76, 0, 0.06, WALNUT)
    it.box(0, 0, 1.1, 0.06, 0.25, 0.1, WALNUT)
    oval(it, 0, 0, 1.95, 0.89, 0.64, 0.06, WALNUT)
    oval(it, 0, 0, 2.13, 1.07, 0.7, 0.07, "#1f2024", edges="faint")
    oval(it, 0, 0, 1.87, 0.81, 0.77, 0.004, BAIZE)
    oval(it, 0, 0, 1.35, 0.42, 0.774, 0.001, "#2f9a5c")
    oval(it, 0, 0, 1.32, 0.39, 0.7745, 0.001, BAIZE)
    for i in range(5):
        it.box(-0.18 + i * 0.09, 0, 0.063, 0.088, 0.7755, 0.001, WHITE)
        it.box(-0.18 + i * 0.09, 0, 0.02, 0.025, 0.7765, 0.0005, RED if i % 2 else BLACK)
    for x, z in ((-0.6, 0.22), (0.55, 0.22), (-0.5, -0.27), (0.5, -0.27), (0.75, 0.0)):
        chips(it, x, z, 0.774)
        it.box(x + 0.13, z, 0.063, 0.088, 0.774, 0.002, "#b3161d")
    reg(it, [*GAMES, "dining"], ["poker table", "poker", "card table", "casino", "texas holdem", "chips", "games room", "cards"], "card_table", "Oval, ten seats", surface=False)

    it = Item("poker_table_octagon", "Poker table, eight seats", (1.22, 1.22, 0.76), "table")
    ring = [(0.5 * math.cos(math.radians(22.5 + 45 * i)) / math.cos(math.radians(22.5)), 0.5 * math.sin(math.radians(22.5 + 45 * i)) / math.cos(math.radians(22.5))) for i in range(8)]
    lathe(it, 0, 0, 0.6, 0, 0.66, WALNUT, [[1, 0], [0.9, 0.06], [0.3, 0.14], [0.25, 0.5], [0.4, 0.8], [0.7, 1]])
    for w, y, h, c in ((1.22, 0.66, 0.08, WALNUT), (0.96, 0.738, 0.006, "#8e1f2a")):
        plan(it, [(a * w, b * w) for a, b in ring], y, h, c, edges="faint")
    for i in range(8):
        a = math.radians(45 * i)
        cylv(it, 0.55 * math.cos(a), 0.55 * math.sin(a), 0.085, 0.738, 0.004, BLACK)
        if i % 2 == 0:
            chips(it, 0.36 * math.cos(a) - 0.02, 0.36 * math.sin(a) - 0.02, 0.744)
    it.box(0, 0, 0.063, 0.088, 0.744, 0.016, "#2a5db0")
    reg(it, [*GAMES, "dining"], ["poker table", "poker", "card table", "octagonal", "cards", "chips", "games room", "cup holders"], "card_table", "Eight sided, red cloth", surface=False)

    it = Item("blackjack_table", "Blackjack table", (1.9, 1.05, 0.95), "table")

    def half(R: float, y: float, h: float, c: str, **k) -> None:
        plan(it, [(R * math.cos(math.radians(a)), -0.45 + R * 0.98 * math.sin(math.radians(a))) for a in range(0, 181, 12)], y, h, c, **k)

    for s in (-1, 1):
        it.box(s * 0.45, -0.1, 0.12, 0.6, 0, 0.82, WALNUT)
    half(0.88, 0.8, 0.07, WALNUT)
    half(0.95, 0.87, 0.06, "#1f2024", edges="faint")
    half(0.83, 0.93, 0.004, BAIZE)
    it.box(0, -0.38, 0.6, 0.12, 0.932, 0.02, DARK)
    for i, c in enumerate((RED, BLUE, WHITE, BLACK, "#1f7a45", YELLOW)):
        cylx(it, -0.235 + 0.094 * i, -0.38, 0.08, 0.04, 0.938, c)
    for i in range(7):
        a = math.radians(24 + 22 * i)
        x, z = 0.62 * math.cos(a), -0.45 + 0.62 * math.sin(a)
        it.box(x, z, 0.075, 0.1, 0.934, 0.001, "#e8d9a0", rot=0)
        if i % 2:
            it.box(x, z - 0.09, 0.063, 0.088, 0.935, 0.001, WHITE)
            cylv(it, x, z, 0.04, 0.935, 0.02, RED)
    it.box(0.42, -0.36, 0.1, 0.16, 0.932, 0.08, BLACK)
    reg(it, GAMES, ["blackjack", "blackjack table", "casino", "card table", "cards", "chips", "games room"], "card_table", "Blackjack, seven seats", surface=False)

    it = Item("roulette_table", "Roulette table", (2.4, 1.2, 0.92), "table")
    corners(it, 1.05, 0.45, 0.12, 0.7, WALNUT)
    it.box(0, 0, 2.3, 1.1, 0.68, 0.1, WALNUT)
    it.box(0, 0, 2.4, 1.2, 0.78, 0.05, "#5a381f", edges="faint")
    it.box(0, 0, 2.24, 1.04, 0.828, 0.004, BAIZE)
    lathe(it, -0.72, 0, 0.8, 0.83, 0.09, WALNUT, [[1, 0], [1, 1], [0.86, 0.95], [0.72, 0.3], [0, 0.3]], edges="faint")
    for i in range(12):
        a0 = 30 * i
        ring = [(-0.72 + r * math.cos(math.radians(a)), r * math.sin(math.radians(a))) for r, a in ((0.2, a0), (0.28, a0), (0.28, a0 + 15), (0.28, a0 + 30), (0.2, a0 + 30), (0.2, a0 + 15))]
        plan(it, ring, 0.858, 0.004, "#1f7a45" if i == 0 else RED if i % 2 else BLACK)
    lathe(it, -0.72, 0, 0.18, 0.857, 0.07, "#c9a24a", [[1, 0], [0.4, 0.4], [0.2, 0.6], [0.4, 0.85], [0, 1]])
    sph(it, -0.72 + 0.24, 0.02, 0.02, 0.862, WHITE)
    it.box(0.42, 0, 1.2, 0.5, 0.832, 0.001, WHITE)
    for i in range(12):
        for j in range(2):
            it.box(-0.13 + 0.1 * i, -0.12 + 0.24 * j, 0.092, 0.23, 0.8325, 0.001, RED if (i + j) % 2 else BLACK)
    chips(it, 0.3, -0.08, 0.8335)
    chips(it, 0.7, 0.1, 0.8335)
    reg(it, GAMES, ["roulette", "roulette table", "casino", "wheel", "chips", "games room", "gambling"], "roulette_table", "Wheel and layout, 240 cm", surface=False)


def board_games() -> None:
    it = Item("board_game_table", "Board game table", (1.6, 1.0, 0.76), "table")
    corners(it, 0.72, 0.42, 0.09, 0.64, WALNUT)
    it.box(0, 0, 1.56, 0.96, 0.6, 0.08, WALNUT)
    frame(it, 1.6, 1.0, 0.12, 0.68, 0.08, WALNUT, edges="faint")
    it.box(0, 0, 1.36, 0.76, 0.68, 0.006, "#2f4a6e")
    hexes = ["#5a9a4a", "#d8b84a", "#8a8f96", "#b0603a", "#3a7a3a", "#d8b84a", "#5a9a4a", "#c9b07a", "#3a7a3a", "#b0603a"]
    k = 0
    for row, n in enumerate((3, 4, 3)):
        for j in range(n):
            cx, cz = (j - (n - 1) / 2) * 0.112, (row - 1) * 0.097
            plan(it, [(cx + 0.062 * math.sin(math.radians(60 * i)), cz + 0.062 * math.cos(math.radians(60 * i))) for i in range(6)], 0.686, 0.005, hexes[k])
            k += 1
    for i, (x, z, c) in enumerate(((-0.1, 0.05, RED), (0.06, -0.04, BLUE), (0.17, 0.05, WHITE), (-0.05, -0.12, ORANGE), (0.1, 0.11, RED), (-0.16, -0.03, BLUE))):
        it.box(x, z, 0.018, 0.018, 0.691, 0.02 + 0.006 * (i % 2), c)
    for s in (-1, 1):
        it.box(s * 0.45, 0.12, 0.09, 0.13, 0.686, 0.02, "#b3161d")
        it.box(s * 0.45, -0.1, 0.16, 0.16, 0.686, 0.012, "#e8d9a0")
    for x in (0.02, 0.06):
        it.box(x, 0.27, 0.018, 0.018, 0.686, 0.018, WHITE)
    reg(it, ["dining", *GAMES], ["board game table", "board game", "gaming table", "tabletop", "recessed", "dice", "family", "games room"], "board_game_table", "Sunken play area, 160 cm", surface=False)

    it = Item("backgammon_board", "Backgammon board, open", (0.5, 0.48, 0.06), "deco")
    for s in (-1, 1):
        it.box(s * 0.125, 0, 0.245, 0.48, 0, 0.012, "#d9bd8a")
        for e in (-1, 1):
            it.box(s * 0.125, e * 0.233, 0.245, 0.014, 0, 0.045, WALNUT)
        it.box(s * 0.243, 0, 0.014, 0.48, 0, 0.045, WALNUT)
        it.box(s * 0.007, 0, 0.013, 0.48, 0, 0.045, WALNUT)
        for i in range(6):
            x = s * 0.125 + (i - 2.5) * 0.035
            for e in (-1, 1):
                plan(it, [(x - 0.016, e * 0.225), (x + 0.016, e * 0.225), (x, e * 0.06)], 0.012, 0.001, "#8e2a22" if (i + (e > 0)) % 2 else "#3a2418")
    for x, z, c in ((0.212, 0.205, WHITE), (0.212, 0.172, WHITE), (0.212, 0.139, WHITE), (0.037, -0.205, BLACK), (0.037, -0.172, BLACK), (-0.212, -0.205, WHITE), (-0.212, -0.172, WHITE), (-0.037, 0.205, BLACK), (-0.037, 0.172, BLACK), (-0.037, 0.139, BLACK)):
        cylv(it, x, z, 0.031, 0.013, 0.008, c)
    for x in (0.1, 0.14):
        it.box(x, 0.0, 0.013, 0.013, 0.013, 0.013, WHITE)
    reg(it, ["living", "games", "hobby", "dining"], ["backgammon", "board game", "wooden game", "checkers", "dice", "table decor", "games room"], "board_game", "Open, with pieces", surface=False)

    it = Item("chess_set_board", "Chess set on a board", (0.45, 0.45, 0.1), "deco")
    it.box(0, 0, 0.45, 0.45, 0, 0.015, WALNUT, edges="faint")
    it.box(0, 0, 0.4, 0.4, 0.015, 0.001, "#e8d3a2")
    for r in range(8):
        for q in range(4):
            it.box(-0.175 + (2 * q + (r % 2)) * 0.05, -0.175 + r * 0.05, 0.05, 0.05, 0.0155, 0.001, "#7a4a28")
    for s, c in ((-1, "#2a2320"), (1, "#f2e8d0")):
        for i in (0, 2, 3, 4, 7):
            h = {0: 0.045, 2: 0.055, 3: 0.07, 4: 0.078, 7: 0.045}[i]
            lathe(it, -0.175 + 0.05 * i, s * 0.175, 0.034, 0.0165, h, c, [[1, 0], [0.9, 0.12], [0.4, 0.3], [0.35, 0.65], [0.7, 0.75], [0.6, 0.95], [0, 1]])
        for i in (1, 3, 4, 6):
            lathe(it, -0.175 + 0.05 * i, s * (0.125 if i != 3 else 0.075), 0.028, 0.0165, 0.036, c, [[1, 0], [0.4, 0.3], [0.35, 0.6], [0.75, 0.75], [0.6, 0.95], [0, 1]])
    reg(it, ["living", "games", "hobby", "study"], ["chess", "chess set", "chessboard", "board game", "table decor", "games room"], "board_game", "Board with pieces", surface=False)

    it = Item("carrom_board_stand", "Carrom board on a stand", (0.89, 0.89, 0.78), "table")
    for s in (-1, 1):
        it.box(s * 0.28, 0.0, 0.05, 0.05, 0.0, 0.7, WALNUT)
        it.box(0, s * 0.28, 0.05, 0.05, 0.0, 0.7, WALNUT)
    it.box(0, 0, 0.6, 0.05, 0.3, 0.05, WALNUT)
    it.box(0, 0, 0.87, 0.87, 0.7, 0.03, WALNUT)
    it.box(0, 0, 0.75, 0.75, 0.73, 0.004, "#e3c08a")
    frame(it, 0.89, 0.89, 0.07, 0.72, 0.055, "#3a2418", edges="faint")
    for sx in (-1, 1):
        for sz in (-1, 1):
            cylv(it, sx * 0.348, sz * 0.348, 0.05, 0.734, 0.002, BLACK)
    for s in (-1, 1):
        it.box(0, s * 0.265, 0.47, 0.03, 0.734, 0.0008, "#8e2a22")
        it.box(s * 0.265, 0, 0.03, 0.47, 0.734, 0.0008, "#8e2a22")
    cylv(it, 0, 0, 0.17, 0.7342, 0.0006, "#8e2a22")
    cylv(it, 0, 0, 0.16, 0.7344, 0.0006, "#e3c08a")
    cylv(it, 0, 0, 0.032, 0.735, 0.008, RED)
    for i in range(12):
        a = math.radians(30 * i)
        R = 0.033 if i % 2 else 0.064
        cylv(it, R * math.cos(a), R * math.sin(a), 0.031, 0.735, 0.008, BLACK if i % 4 < 2 else "#efe2c0")
    cylv(it, 0.05, 0.265, 0.041, 0.735, 0.009, WHITE)
    reg(it, GAMES, ["carrom", "carrom board", "board game", "indian game", "games room", "family"], "board_game", "Carrom, on a stand", surface=False)


# --------------------------------------------------------------------------- arcade


def upright_shell(it: Item, W: float, D: float, H: float, c: str, trim: str) -> None:
    """The two side panels of an upright machine, with its control deck and hood in their outline, and the body between."""
    f, b = D / 2, -D / 2
    side = [(b, 0.0), (f - 0.12, 0.0), (f - 0.12, H * 0.44), (f, H * 0.5), (f, H * 0.56), (f - 0.22, H * 0.62), (f - 0.34, H * 0.86), (f - 0.1, H * 0.9), (f - 0.1, H), (b + 0.1, H), (b, H * 0.9)]
    for s in (-1, 1):
        outline(it, side, "x", s * (W / 2 - 0.012), 0.024, c, edges="faint")
        outline(it, [(z * 0.985, y * 0.992 + 0.005) for z, y in side], "x", s * (W / 2 + 0.001), 0.002, trim)
    body = [(b + 0.02, 0.02), (f - 0.15, 0.02), (f - 0.15, H * 0.44), (f - 0.03, H * 0.5), (f - 0.03, H * 0.54), (f - 0.25, H * 0.6), (f - 0.38, H * 0.86), (f - 0.14, H * 0.9), (f - 0.14, H - 0.01), (b + 0.1, H - 0.01), (b + 0.02, H * 0.9)]
    outline(it, body, "x", 0, W - 0.05, "#17181b")


def stick(it: Item, x: float, z: float, y: float, c: str) -> None:
    cylv(it, x, z, 0.012, y, 0.07, CHROME)
    sph(it, x, z, 0.035, y + 0.06, c)


def arcade_uprights() -> None:
    for item_id, name, c, trim, sign, variant in (
        ("arcade_upright_red", "Arcade machine, two players, red", "#b3202a", "#e0b83a", "#ffd24a", "Two players, red"),
        ("arcade_upright_blue", "Arcade machine, two players, blue", "#1d3f94", "#4fd8ff", "#4fd8ff", "Two players, blue"),
    ):
        W, D, H = 0.74, 0.85, 1.8
        it = Item(item_id, name, (W, D, H), "media")
        upright_shell(it, W, D, H, c, trim)
        f = D / 2
        for s in (-1, 1):
            stick(it, s * 0.24, f - 0.1, H * 0.545, RED if s < 0 else "#3a78d0")
            for i in range(4):
                cylv(it, s * 0.16 - s * 0.045 * (i % 2), f - 0.07 - 0.05 * (i // 2), 0.028, H * 0.545 + 0.012 * (i // 2), 0.012, (YELLOW, "#5ac86a", RED, WHITE)[i])
        it.box(0, f - 0.275, W - 0.1, 0.02, H * 0.61, 0.46, "#0c0d0f")
        it.box(0, f - 0.262, W - 0.18, 0.01, H * 0.625, 0.4, "glass", screen=True)
        it.box(0, f - 0.132, W - 0.06, 0.012, H * 0.905, H * 0.085, sign, glow=True, bind=GLOW, edges="glow")
        it.box(0, f - 0.145, 0.3, 0.012, 0.28, 0.32, "#2a2c30", edges="faint")
        for s in (-1, 1):
            it.box(s * 0.06, f - 0.137, 0.05, 0.008, 0.45, 0.07, "#d6453a")
        reg(it, GAMES, ["arcade", "arcade machine", "arcade cabinet", "retro", "gaming", "two player", "video game", "games room"], "arcade_cabinet", variant, electric=True, watts=150, slots=LIGHTS)

    it = Item("arcade_cocktail", "Arcade table, cocktail style", (0.86, 0.58, 0.74), "media")
    it.box(0, 0, 0.6, 0.5, 0.03, 0.62, "#1b1c1f", edges="faint")
    it.box(0, 0, 0.64, 0.54, 0, 0.04, DARK)
    rbox(it, 0, 0, 0.86, 0.58, 0.65, 0.06, WALNUT, 0.3)
    it.box(0, 0, 0.5, 0.4, 0.708, 0.006, "#0c0d0f")
    for i in range(5):
        for j in range(3):
            it.box(-0.16 + 0.08 * i, -0.12 + 0.06 * j, 0.04, 0.03, 0.7135, 0.001, ("#5ac86a", "#e0b83a", "#ff4fa0")[j], glow=True, bind=GLOW)
    it.box(0.02, 0.15, 0.06, 0.02, 0.7135, 0.001, "#4fd8ff", glow=True, bind=GLOW)
    rbox(it, 0, 0, 0.84, 0.56, 0.715, 0.008, "glass", 0.3)
    for s in (-1, 1):
        it.box(s * 0.36, 0, 0.12, 0.36, 0.57, 0.04, DARK)
        stick(it, s * 0.39, 0.08, 0.61, RED)
        for i in range(2):
            cylv(it, s * 0.39, -0.04 - 0.06 * i, 0.03, 0.61, 0.012, YELLOW)
    reg(it, [*GAMES, "dining"], ["arcade table", "cocktail cabinet", "arcade", "retro", "coffee table", "gaming", "video game", "games room"], "arcade_cabinet", "Table, two players", electric=True, watts=90, slots=LIGHTS, surface=False)

    it = Item("arcade_bartop", "Arcade machine, bartop", (0.52, 0.46, 0.62), "media")
    side = [(-0.2, 0), (0.23, 0), (0.23, 0.09), (0.04, 0.16), (-0.02, 0.5), (0.09, 0.54), (0.09, 0.62), (-0.2, 0.62)]
    for s in (-1, 1):
        outline(it, side, "x", s * 0.25, 0.02, "#e8e6e0", edges="faint")
    outline(it, [(-0.19, 0.005), (0.215, 0.005), (0.215, 0.08), (0.03, 0.15), (-0.04, 0.5), (0.07, 0.545), (0.07, 0.61), (-0.19, 0.61)], "x", 0, 0.48, "#1b1c1f")
    it.box(0, 0.035, 0.42, 0.012, 0.18, 0.3, "glass", screen=True)
    it.box(0, 0.075, 0.46, 0.012, 0.548, 0.06, "#ff4fa0", glow=True, bind=GLOW, edges="glow")
    for s in (-1, 1):
        stick(it, s * 0.17, 0.15, 0.1, RED if s < 0 else "#3a78d0")
        for i in range(3):
            cylv(it, s * 0.05 + (i - 1) * 0.034, 0.17, 0.024, 0.094, 0.014, YELLOW)
    reg(it, [*GAMES, "kids"], ["arcade", "bartop", "bartop arcade", "mini arcade", "retro", "gaming", "tabletop", "video game"], "arcade_cabinet", "Bartop, for a table", electric=True, watts=40, slots=LIGHTS, surface=False)


def racing(twin: bool) -> None:
    n = 2 if twin else 1
    W, D, H = (1.6 if twin else 0.8), 1.85, 2.0
    it = Item("arcade_racing_twin" if twin else "arcade_racing", "Racing arcade machine, twin" if twin else "Racing arcade machine", (W, D, H), "media")
    for i in range(n):
        x = (i - (n - 1) / 2) * 0.8
        c = RED if i == 0 else "#2a62c8"
        b = -D / 2
        outline(it, [(b, 0), (b + 0.7, 0), (b + 0.7, 0.62), (b + 0.45, 0.85), (b + 0.4, 1.6), (b + 0.5, 1.7), (b + 0.5, 2.0), (b, 2.0)], "x", x, 0.74, c, edges="faint")
        it.box(x, b + 0.465, 0.68, 0.02, 0.98, 0.5, "#0c0d0f")
        if i == 0:
            it.box(x, b + 0.48, 0.62, 0.012, 1.02, 0.42, "glass", screen=True)
        else:  # an item has one media screen: the second seat lights up with the signs
            it.box(x, b + 0.48, 0.62, 0.012, 1.02, 0.42, "#4fb8d8", glow=True, bind=GLOW)
        it.box(x, b + 0.505, 0.7, 0.012, 1.72, 0.24, YELLOW if i == 0 else "#4fd8ff", glow=True, bind=GLOW, edges="glow")
        outline(it, [(b + 0.44, 0.8), (b + 0.72, 0.62), (b + 0.76, 0.68), (b + 0.46, 0.9)], "x", x, 0.6, DARK)
        cylz(it, x, b + 0.76, 0.04, 0.32, 0.64, "#17181b")
        cylz(it, x, b + 0.775, 0.02, 0.24, 0.68, "#4a4d52")
        cylz(it, x, b + 0.79, 0.02, 0.09, 0.755, c)
        cylv(it, x + 0.27, b + 0.8, 0.02, 0.55, 0.2, CHROME)
        sph(it, x + 0.27, b + 0.8, 0.05, 0.72, BLACK)
        it.box(x, 0.28, 0.6, 1.2, 0, 0.12, DARK, edges="faint")
        for s in (-1, 1):
            it.box(x + s * 0.07, b + 0.74, 0.06, 0.03, 0.14, 0.14, CHROME)
        rbox(it, x, 0.5, 0.48, 0.5, 0.12, 0.26, c, 0.2)
        for s in (-1, 1):
            rbox(it, x + s * 0.2, 0.5, 0.09, 0.5, 0.34, 0.1, "#17181b", 0.4)
        it.p("loft", x, 0.72, 0.5, 0.14, 0.34, 0.66, c, tx=x, tz=0.83, tw=0.36, td=0.1)
        it.p("loft", x, 0.645, 0.28, 0.03, 0.38, 0.52, "#17181b", tx=x, tz=0.745, tw=0.22, td=0.03)
    tags = ["racing game", "arcade", "driving game", "arcade machine", "racing simulator", "racing seat", "steering wheel", "video game", "games room"]
    reg(it, GAMES, tags, "arcade_racing", "Two seats, side by side" if twin else "One seat", electric=True, watts=300 * n, slots=LIGHTS)


def pinball() -> None:
    for item_id, name, c, art, lit, variant in (
        ("pinball_machine", "Pinball machine", "#7a1f2a", "#ffb03a", "#ff5a3a", "Classic, red"),
        ("pinball_machine_space", "Pinball machine, space theme", "#1b2350", "#8a5cff", "#4fd8ff", "Space theme, blue"),
    ):
        W, D, H = 0.7, 1.4, 1.92
        it = Item(item_id, name, (W, D, H), "media")
        f, b = D / 2, -D / 2
        for sx in (-1, 1):
            it.box(sx * 0.28, f - 0.1, 0.045, 0.045, 0, 0.62, CHROME)
            it.box(sx * 0.28, b + 0.12, 0.045, 0.045, 0, 0.7, CHROME)
        outline(it, [(f - 0.02, 0.6), (f - 0.02, 0.86), (b + 0.05, 1.04), (b + 0.05, 0.66)], "x", 0, 0.56, c, edges="faint")
        # the playfield rises to the back: 0.86 at the front, 1.04 at the back

        def fy(z: float) -> float:
            return 0.865 + (f - 0.02 - z) / (D - 0.07) * 0.18

        outline(it, [(f - 0.08, fy(f - 0.08)), (f - 0.08, fy(f - 0.08) + 0.004), (b + 0.3, fy(b + 0.3) + 0.004), (b + 0.3, fy(b + 0.3))], "x", 0, 0.5, "#d9a65a")
        for s in (-1, 1):
            outline(it, [(f, 0.84), (f, 0.91), (b + 0.28, 1.075), (b + 0.28, 1.0)], "x", s * 0.27, 0.025, CHROME)
            it.box(s * 0.286, f - 0.12, 0.02, 0.04, 0.78, 0.04, lit)  # flipper button
        it.box(0, f - 0.012, 0.56, 0.025, 0.82, 0.09, CHROME)
        for x, z, r in ((-0.11, -0.12, 0.09), (0.09, -0.16, 0.09), (-0.02, 0.0, 0.09)):
            cylv(it, x, z, r, fy(z), 0.035, WHITE)
            cylv(it, x, z, r * 0.85, fy(z) + 0.035, 0.012, lit, glow=True, bind=GLOW)
        for s in (-1, 1):
            slant_bar(it, s * 0.15, 0.42, s * 0.03, 0.5, 0.022, fy(0.46), 0.02, RED)  # flippers
            slant_bar(it, s * 0.21, 0.22, s * 0.14, 0.36, 0.02, fy(0.3), 0.02, art)  # slingshots
        for i in range(5):
            it.box(-0.16 + 0.08 * i, -0.3, 0.05, 0.012, fy(-0.3), 0.035, art, glow=True, bind=GLOW)
        for i in range(4):
            cylv(it, -0.12 + 0.08 * i, 0.13, 0.025, fy(0.13), 0.006, (YELLOW, "#5ac86a", "#ff4fa0", "#4fd8ff")[i], glow=True, bind=GLOW)
        cylz(it, 0.22, f + 0.03, 0.06, 0.03, 0.78, CHROME)  # plunger
        sph(it, 0.21, 0.4, 0.027, fy(0.4), CHROME)
        it.box(0, b + 0.16, 0.7, 0.24, 1.04, 0.1, c)
        it.box(0, b + 0.14, 0.7, 0.2, 1.12, 0.8, c, edges="faint")  # backbox
        it.box(0, b + 0.245, 0.62, 0.012, 1.36, 0.5, art, glow=True, bind=GLOW, edges="glow")
        it.box(0, b + 0.245, 0.5, 0.012, 1.19, 0.11, "glass", screen=True)
        it.box(-0.12, b + 0.253, 0.2, 0.006, 1.44, 0.3, lit, glow=True, bind=GLOW)
        sph(it, 0.14, b + 0.25, 0.18, 1.52, WHITE)
        for s in (-1, 1):
            it.box(s * 0.08, f - 0.018, 0.06, 0.01, 0.66, 0.1, "#2a2c30")
        reg(it, GAMES, ["pinball", "pinball machine", "flipper", "arcade", "retro", "arcade machine", "games room"], "pinball", variant, electric=True, watts=250, slots=LIGHTS)


def arcade_big() -> None:
    it = Item("claw_machine", "Claw machine", (0.8, 0.85, 1.95), "media")
    it.box(0, 0, 0.8, 0.82, 0, 0.75, "#d6407a", edges="faint")
    it.box(0, 0.36, 0.72, 0.2, 0.72, 0.08, "#8a2a5a")
    corners(it, 0.38, 0.38, 0.04, 0.95, "#d6407a", y=0.75)
    it.box(0, -0.39, 0.72, 0.02, 0.75, 0.95, "#ffd0e4")
    for s in (-1, 1):
        it.box(s * 0.388, 0, 0.008, 0.72, 0.8, 0.88, "glass")
    it.box(0, 0.388, 0.72, 0.008, 0.82, 0.86, "glass")
    it.box(0, 0, 0.8, 0.82, 1.68, 0.06, "#8a2a5a")
    it.box(0, 0.0, 0.8, 0.82, 1.74, 0.21, "#d6407a", edges="faint")
    it.box(0, 0.414, 0.7, 0.01, 1.77, 0.15, "#ffe14a", glow=True, bind=GLOW, edges="glow")
    it.box(0, 0, 0.7, 0.04, 1.63, 0.03, CHROME)
    cylv(it, 0.08, 0, 0.1, 1.55, 0.08, GREY)
    cylv(it, 0.08, 0, 0.012, 1.3, 0.25, CHROME)
    cylv(it, 0.08, 0, 0.07, 1.24, 0.07, CHROME)
    for s in (-1, 1):
        slant_x(it, 0.0, 0.08 + s * 0.02, 0.08 + s * 0.08, 1.15, 0.1, 0.012, 0.012, CHROME)
    toys = ["#f2a33a", "#5ac86a", "#4f9ae8", "#f27aa8", "#f2d94a", "#b07ae0", "#e85a4a", "#7ad8d0"]
    k = 0
    for i in range(5):
        for j in range(4):
            if i == 0 and j == 3:
                continue
            sph(it, -0.28 + 0.14 * i, -0.28 + 0.16 * j, 0.17, 0.72 + 0.03 * ((i * 3 + j * 5) % 4), toys[k % 8])
            k += 1
    for i in range(3):  # a bear on top
        sph(it, (0.14, 0.09, 0.19)[i], (0.1, 0.1, 0.1)[i], (0.16, 0.06, 0.06)[i], (0.92, 1.05, 1.05)[i], "#b07a42")
    it.box(-0.26, 0.413, 0.2, 0.012, 0.15, 0.22, BLACK)
    stick(it, -0.1, 0.4, 0.8, RED)
    cylv(it, 0.12, 0.4, 0.06, 0.8, 0.02, YELLOW)
    reg(it, [*GAMES, "kids"], ["claw machine", "grabber machine", "crane game", "arcade", "soft toys", "prize", "arcade machine", "games room"], "claw_machine", "Pink, with soft toys", electric=True, watts=200, slots=LIGHTS)

    it = Item("arcade_basketball", "Basketball arcade machine", (1.0, 2.4, 2.4), "sport")
    b = -1.2
    for s in (-1, 1):
        outline(it, [(b, 0), (b + 2.3, 0), (b + 2.3, 0.8), (b + 1.2, 1.0), (b + 0.1, 2.3), (b, 2.3)], "x", s * 0.48, 0.03, "#2a2c30", edges="faint")
    outline(it, [(b + 2.3, 0.3), (b + 2.3, 0.62), (b + 0.2, 0.95), (b + 0.2, 0.6)], "x", 0, 0.93, "#1d3f94")  # sloping ball run
    it.box(0, b + 2.31, 0.96, 0.03, 0.0, 0.82, "#1d3f94", edges="faint")
    it.box(0, b + 0.12, 0.92, 0.03, 1.35, 0.65, "#f4f4f0", edges="faint")
    it.box(0, b + 0.14, 0.36, 0.008, 1.5, 0.26, ORANGE)
    it.box(0, b + 0.145, 0.3, 0.008, 1.53, 0.2, "#f4f4f0")
    ring(it, 0, b + 0.36, 0.4, 1.46, ORANGE)
    it.box(0, b + 0.15, 0.1, 0.06, 1.44, 0.05, ORANGE)
    hoop_net(it, 0, b + 0.36, 0.4, 1.46, 0.3, 8)
    it.box(0, b + 0.1, 1.0, 0.2, 2.06, 0.34, "#1b1c1f", edges="faint")
    it.box(0, b + 0.206, 0.9, 0.012, 2.1, 0.26, "#ff4a3a", glow=True, bind=GLOW, edges="glow")
    for s in (-1, 1):
        outline(it, [(b + 1.2, 1.0), (b + 1.2, 1.02), (b + 0.1, 2.32), (b + 0.1, 2.3)], "x", s * 0.48, 0.04, "#4fd8ff", glow=True, bind=GLOW)
    for i in range(4):
        sph(it, -0.33 + 0.22 * i, b + 2.1, 0.2, 0.655, "#d9692a")
    reg(it, GAMES, ["basketball arcade", "basketball", "arcade", "hoops", "basketball machine", "hoop", "arcade machine", "games room"], "arcade_basketball", "One lane, 240 cm", electric=True, watts=200, slots=LIGHTS)

    it = Item("alley_roller", "Alley roller", (0.82, 2.9, 2.0), "sport")
    b = -1.45
    for s in (-1, 1):
        outline(it, [(b, 0), (b + 2.9, 0), (b + 2.9, 0.62), (b + 1.0, 0.72), (b + 0.75, 1.0), (b + 0.2, 1.55), (b, 1.55)], "x", s * 0.395, 0.03, "#7a1f2a", edges="faint")
    outline(it, [(b + 0.9, 0.1), (b + 2.88, 0.1), (b + 2.88, 0.5), (b + 1.1, 0.56), (b + 0.95, 0.7), (b + 0.9, 0.66)], "x", 0, 0.76, OAK)
    outline(it, [(b + 0.86, 0.6), (b + 0.86, 0.66), (b + 0.15, 1.36), (b + 0.15, 1.3)], "x", 0, 0.76, "#1d3f94")  # target board, 45 degrees up

    def on(z: float) -> float:
        return 0.665 + (b + 0.86 - z) * (0.7 / 0.71)

    for z, dia in ((b + 0.72, 0.16), (b + 0.52, 0.14), (b + 0.38, 0.13), (b + 0.25, 0.12)):
        cylv(it, 0, z, dia, on(z) - 0.03, 0.06, WHITE)
        cylv(it, 0, z, dia * 0.8, on(z) - 0.02, 0.052, BLACK)
    for s in (-1, 1):
        cylv(it, s * 0.28, b + 0.25, 0.12, on(b + 0.25) - 0.03, 0.06, WHITE)
        cylv(it, s * 0.28, b + 0.25, 0.095, on(b + 0.25) - 0.02, 0.052, BLACK)
    it.box(0, b + 0.1, 0.82, 0.2, 1.5, 0.5, "#1b1c1f", edges="faint")
    it.box(0, b + 0.206, 0.74, 0.012, 1.7, 0.26, "#ffd24a", glow=True, bind=GLOW, edges="glow")
    it.box(0, b + 0.206, 0.3, 0.012, 1.54, 0.12, RED, glow=True, bind=GLOW)
    it.box(0.3, b + 2.6, 0.12, 0.5, 0.5, 0.08, "#7a1f2a")
    for i in range(4):
        sph(it, 0.3, b + 2.42 + 0.1 * i, 0.08, 0.57, "#8a5a2e")
    reg(it, GAMES, ["alley roller", "alley ball", "ball roll", "arcade", "fairground", "bowling", "arcade machine", "games room"], "alley_roller", "One lane, 290 cm", electric=True, watts=150, slots=LIGHTS)

    it = Item("jukebox", "Jukebox", (0.85, 0.6, 1.5), "media")
    arch = [(0.42 * math.cos(math.radians(a)), 1.06 + 0.42 * math.sin(math.radians(a))) for a in range(0, 181, 15)]
    outline(it, [(0.42, 0.0), *arch, (-0.42, 0.0)], "z", -0.05, 0.46, "#6a3418", edges="faint")
    a2 = [(0.385 * math.cos(math.radians(a)), 1.06 + 0.385 * math.sin(math.radians(a))) for a in range(0, 181, 20)]
    outline(it, [(0.385, 0.12), *a2, (-0.385, 0.12)], "z", 0.19, 0.03, "#ff9a2a", glow=True, bind=GLOW)
    a3 = [(0.31 * math.cos(math.radians(a)), 1.06 + 0.31 * math.sin(math.radians(a))) for a in range(0, 181, 20)]
    outline(it, [(0.31, 0.12), *a3, (-0.31, 0.12)], "z", 0.2, 0.03, CHROME)
    a4 = [(0.28 * math.cos(math.radians(a)), 1.06 + 0.28 * math.sin(math.radians(a))) for a in range(0, 181, 20)]
    outline(it, [(0.28, 0.9), *a4, (-0.28, 0.9)], "z", 0.205, 0.03, "#2a1410")
    for i in range(5):
        cylz(it, -0.16 + 0.08 * i, 0.215, 0.02, 0.2, 1.04, BLACK)
    cylz(it, 0.16, 0.226, 0.01, 0.07, 1.105, RED)
    it.box(0, 0.225, 0.5, 0.02, 0.76, 0.12, "glass", screen=True)
    it.box(0, 0.24, 0.56, 0.08, 0.68, 0.05, CHROME)
    for i in range(8):
        it.box(-0.21 + 0.06 * i, 0.262, 0.035, 0.03, 0.728, 0.012, WHITE if i % 2 else RED)
    it.box(0, 0.218, 0.52, 0.012, 0.16, 0.48, "#3a1a10")
    for i in range(7):
        it.box(-0.21 + 0.07 * i, 0.226, 0.02, 0.014, 0.16, 0.48, CHROME)
    for s in (-1, 1):
        cylv(it, s * 0.345, 0.215, 0.05, 0.12, 0.9, "#5ac8ff" if s < 0 else "#ff5aa0", glow=True, bind=GLOW)
    it.box(0, -0.02, 0.85, 0.52, 0, 0.1, "#3a1a10")
    reg(it, [*GAMES, "dining", "kitchen"], ["jukebox", "juke box", "retro", "music", "1950s", "diner", "speaker", "games room"], "jukebox", "Classic arch", electric=True, watts=120, slots=LIGHTS)

    it = Item("dance_machine", "Dance machine", (1.7, 2.1, 2.2), "media")
    b = -1.05
    it.box(0, b + 0.35, 1.2, 0.6, 0.0, 1.0, "#2a1a4a", edges="faint")
    it.box(0, b + 0.3, 1.1, 0.4, 1.0, 0.8, "#17181b")
    it.box(0, b + 0.507, 0.96, 0.012, 1.08, 0.6, "glass", screen=True)
    it.box(0, b + 0.3, 1.4, 0.44, 1.82, 0.34, "#2a1a4a", edges="faint")
    it.box(0, b + 0.526, 1.3, 0.012, 1.86, 0.26, "#ff4fa0", glow=True, bind=GLOW, edges="glow")
    for s in (-1, 1):
        cylz(it, s * 0.4, b + 0.655, 0.02, 0.36, 0.3, "#0c0d0f")
        cylz(it, s * 0.4, b + 0.662, 0.02, 0.4, 0.28, "#4fd8ff", glow=True, bind=GLOW)
        cylz(it, s * 0.4, b + 0.668, 0.02, 0.33, 0.315, "#0c0d0f")
        cylv(it, s * 0.66, b + 0.45, 0.08, 1.0, 0.8, "#ffd24a", glow=True, bind=GLOW)
    it.box(0, 0.42, 1.7, 1.24, 0, 0.14, "#4a4d52", edges="faint")
    arrows = ["#ff4fa0", "#4fd8ff"]
    for p in (-1, 1):
        cx = p * 0.42
        for i, (dx, dz) in enumerate(((0, -0.27), (-0.27, 0), (0.27, 0), (0, 0.27))):
            it.box(cx + dx, 0.42 + dz, 0.25, 0.25, 0.14, 0.004, arrows[i % 3 > 0], glow=True, bind=GLOW)
            t = [(0, -0.09), (0.09, 0.05), (-0.09, 0.05)]
            ang = (0, 90, -90, 180)[i]
            ca, sa = math.cos(math.radians(ang)), math.sin(math.radians(ang))
            plan(it, [(cx + dx + x * ca + z * sa, 0.42 + dz - x * sa + z * ca) for x, z in t], 0.144, 0.003, "#2a1a4a")
        it.box(cx, 0.42, 0.25, 0.25, 0.14, 0.004, "#8a8f96")
        for s in (-1, 1):
            cylv(it, cx + s * 0.3, 1.0, 0.045, 0.14, 0.85, RED)
        cylx(it, cx, 1.0, 0.645, 0.045, 0.97, RED)
    reg(it, [*GAMES, "kids"], ["dance machine", "dance mat", "arcade", "rhythm game", "music game", "arcade machine", "party", "games room"], "dance_machine", "Two players", electric=True, watts=400, slots=LIGHTS)

    it = Item("punch_machine", "Boxing punch machine", (0.75, 1.15, 2.2), "sport")
    b = -0.575
    it.box(0, b + 0.3, 0.75, 0.6, 0, 0.9, "#b3202a", edges="faint")
    it.box(0, b + 0.2, 0.7, 0.36, 0.9, 1.0, "#1b1c1f", edges="faint")
    it.box(0, b + 0.386, 0.6, 0.012, 0.98, 0.5, "#e8d9a0")
    it.box(0, b + 0.394, 0.36, 0.01, 1.2, 0.18, RED, glow=True, bind=GLOW)
    rbox(it, 0, b + 0.5, 0.75, 1.0, 1.88, 0.3, "#b3202a", 0.15)
    it.box(0, b + 1.005, 0.66, 0.012, 1.93, 0.2, "#ffd24a", glow=True, bind=GLOW, edges="glow")
    cylv(it, 0, b + 0.78, 0.05, 1.74, 0.15, CHROME)
    lathe(it, 0, b + 0.78, 0.26, 1.38, 0.38, RED, [[0, 0], [0.6, 0.06], [1, 0.3], [0.95, 0.55], [0.55, 0.9], [0.2, 1]])
    it.box(0, b + 0.78, 0.75, 0.8, 0, 0.06, DARK)
    for s in (-1, 1):
        it.box(s * 0.35, b + 0.62, 0.03, 0.08, 0.9, 1.0, CHROME)
    it.box(0.2, b + 0.606, 0.14, 0.012, 0.55, 0.2, "#2a2c30")
    reg(it, GAMES, ["punch machine", "boxing machine", "punching bag", "strength tester", "arcade", "boxing", "pub", "arcade machine"], "punch_machine", "With score display", electric=True, watts=150, slots=LIGHTS)

    it = Item("coin_pusher", "Coin pusher", (0.9, 0.85, 1.9), "media")
    it.box(0, 0, 0.9, 0.8, 0, 0.8, "#4a2a8a", edges="faint")
    corners(it, 0.43, 0.38, 0.04, 0.8, "#c9a24a", y=0.8)
    it.box(0, -0.38, 0.84, 0.02, 0.8, 0.8, "#2a1a4a")
    it.box(0, 0.05, 0.84, 0.62, 0.8, 0.04, GREY)
    it.box(0, -0.18, 0.84, 0.36, 0.84, 0.05, CHROME)
    for i in range(9):
        for j in range(4):
            z = 0.28 - 0.1 * j
            y = 0.84 if z > 0.01 else 0.89
            cylv(it, -0.36 + 0.09 * i + 0.03 * (j % 2), z - 0.04 * (j == 3), 0.085, y + 0.004 * ((i + j) % 3), 0.006, "#d8b04a" if (i + j) % 4 else "#c9cdd1")
    for s in (-1, 1):
        it.box(s * 0.44, 0, 0.008, 0.72, 0.84, 0.74, "glass")
    it.box(0, 0.392, 0.82, 0.008, 0.95, 0.64, "glass")
    it.box(0, 0, 0.9, 0.8, 1.6, 0.3, "#4a2a8a", edges="faint")
    it.box(0, 0.405, 0.8, 0.012, 1.64, 0.22, "#ffd24a", glow=True, bind=GLOW, edges="glow")
    it.box(0, 0.4, 0.5, 0.04, 0.5, 0.12, BLACK)
    reg(it, GAMES, ["coin pusher", "penny falls", "2p machine", "arcade", "seaside", "arcade machine", "coins", "games room"], "coin_pusher", "One player", electric=True, watts=150, slots=LIGHTS)

    it = Item("fruit_machine", "Fruit machine", (0.65, 0.62, 1.85), "media")
    it.box(0, -0.03, 0.65, 0.54, 0, 0.75, "#1b1c1f", edges="faint")
    outline(it, [(-0.3, 0.75), (0.28, 0.75), (0.28, 0.8), (0.16, 0.86), (0.1, 1.5), (0.2, 1.56), (0.2, 1.85), (-0.3, 1.85)], "x", 0, 0.65, "#b3202a", edges="faint")
    it.box(0, 0.155, 0.56, 0.012, 1.0, 0.3, "#ffd24a", glow=True, bind=GLOW)
    for i in range(3):
        it.box((i - 1) * 0.17, 0.165, 0.14, 0.012, 1.03, 0.24, WHITE)
        sph(it, (i - 1) * 0.17, 0.165, 0.08, 1.11, (RED, YELLOW, "#8a3ab0")[i])
    it.box(0, 0.206, 0.58, 0.012, 1.6, 0.2, "#ff4fa0", glow=True, bind=GLOW, edges="glow")
    for i in range(5):
        it.box((i - 2) * 0.11, 0.25, 0.08, 0.04, 0.81, 0.02, (RED, YELLOW, "#5ac86a", "#4fd8ff", WHITE)[i], glow=True, bind=GLOW)
    it.box(0, 0.246, 0.4, 0.03, 0.2, 0.12, CHROME)
    cylv(it, 0.35, 0.0, 0.02, 0.95, 0.35, CHROME)
    sph(it, 0.35, 0.0, 0.07, 1.28, RED)
    reg(it, GAMES, ["fruit machine", "slot machine", "one armed bandit", "casino", "pub", "arcade", "arcade machine", "games room"], "fruit_machine", "Three reels", electric=True, watts=150, slots=LIGHTS)


# --------------------------------------------------------------------------- darts, floor and garden games


def darts() -> None:
    it = Item("darts_mat_oche", "Darts mat with throw line", (0.6, 2.9, 0.04), "sport")
    it.box(0, 0, 0.6, 2.9, 0, 0.006, "#25262a")
    it.box(0, 1.0, 0.6, 0.05, 0.006, 0.03, "#c9a24a")
    for z in (0.65, 0.98):
        it.box(0, z, 0.5, 0.012, 0.006, 0.001, WHITE)
    cylv(it, 0, -0.5, 0.4, 0.0062, 0.001, RED)
    cylv(it, 0, -0.5, 0.34, 0.0066, 0.001, "#25262a")
    cylv(it, 0, -0.5, 0.12, 0.007, 0.001, RED)
    reg(it, GAMES, ["darts mat", "darts", "oche", "throw line", "dartboard", "pub", "games room"], "darts_mat", "290 cm, with oche", surface=False)

    it = Item("darts_machine", "Electronic darts machine", (0.65, 0.6, 2.1), "media")
    it.box(0, -0.1, 0.65, 0.4, 0, 2.1, "#1b1c1f", edges="faint")
    cylz(it, 0, 0.105, 0.02, 0.56, 1.45, "#2a2c30")
    for i in range(10):
        a0 = 81 + 36 * i
        pts = [(r * math.cos(math.radians(a)), 1.73 + r * math.sin(math.radians(a))) for r, a in ((0.04, a0), (0.22, a0), (0.22, a0 + 18), (0.04, a0 + 18))]
        outline(it, pts, "z", 0.119, 0.008, RED if i % 2 else "#e8e6e0")
    cylz(it, 0, 0.121, 0.012, 0.06, 1.7, "#2a5db0")
    it.box(0, 0.106, 0.46, 0.012, 1.1, 0.28, "glass", screen=True)
    it.box(0, 0.106, 0.56, 0.012, 2.03, 0.05, "#4fd8ff", glow=True, bind=GLOW)
    for s in (-1, 1):
        it.box(s * 0.315, 0.106, 0.015, 0.012, 0.3, 1.7, "#4fd8ff", glow=True, bind=GLOW)
    it.box(0, 0.13, 0.5, 0.06, 0.95, 0.06, DARK)
    for i in range(4):
        cylv(it, -0.15 + 0.1 * i, 0.14, 0.035, 1.01, 0.012, (RED, YELLOW, "#5ac86a", WHITE)[i])
    it.box(0, 0.05, 0.65, 0.5, 0, 0.05, DARK)
    reg(it, GAMES, ["electronic darts", "darts", "dartboard", "darts machine", "pub", "soft tip", "arcade", "games room"], "darts_machine", "Free-standing, with screen", electric=True, watts=100, slots=LIGHTS)


def floor_games() -> None:
    it = Item("giant_four_in_a_row", "Giant four in a row", (1.2, 0.5, 1.1), "sport")
    it.box(0, 0, 1.06, 0.07, 0.22, 0.84, "#2a5db0", edges="faint")
    cols = {(0, 0): RED, (1, 0): YELLOW, (2, 0): RED, (3, 0): RED, (4, 0): YELLOW, (3, 1): YELLOW, (2, 1): RED, (4, 1): RED, (3, 2): RED, (2, 2): YELLOW, (4, 2): YELLOW, (3, 3): YELLOW}
    for i in range(7):
        for j in range(6):
            cylz(it, (i - 3) * 0.145, 0, 0.076, 0.115, 0.245 + j * 0.135, cols.get((i, j), "#12264a"))
    for s in (-1, 1):
        it.box(s * 0.555, 0, 0.05, 0.08, 0.0, 1.1, "#2a5db0")
        it.box(s * 0.555, 0, 0.06, 0.5, 0.0, 0.05, "#2a5db0")
    reg(it, [*OUT, *PLAY], ["four in a row", "giant game", "garden game", "kids", "party", "wedding game", "outdoor game"], "garden_game", "Giant, 110 cm")

    it = Item("giant_tumbling_tower", "Giant tumbling tower", (0.3, 0.3, 1.08), "sport")
    miss = {(4, 0), (7, 2), (9, 1), (11, 0)}
    for j in range(18):
        for i in range(3):
            if (j, i) in miss or (j == 17 and i != 1):
                continue
            o = (i - 1) * 0.1
            c = "#d9b27a" if (i + j) % 2 else "#cfa468"
            if j % 2:
                it.box(o, 0, 0.096, 0.3, j * 0.06, 0.058, c)
            else:
                it.box(0, o, 0.3, 0.096, j * 0.06, 0.058, c)
    reg(it, [*OUT, *PLAY], ["tumbling tower", "giant tower", "wooden blocks", "stacking game", "garden game", "party", "giant game", "outdoor game"], "garden_game", "Wooden blocks, 108 cm")

    it = Item("cornhole_set", "Cornhole set", (0.62, 5.0, 0.32), "sport")
    for s in (-1, 1):
        z0, z1 = s * 1.3, s * 2.5
        c = "#2a5db0" if s < 0 else "#b3202a"
        outline(it, [(z0, 0.05), (z0, 0.07), (z1, 0.32), (z1, 0.3)], "x", 0, 0.61, c, edges="faint")
        for e in (-1, 1):
            outline(it, [(z0, 0.0), (z0, 0.06), (z1, 0.305), (z1, 0.22)], "x", e * 0.29, 0.02, OAK)
            it.box(e * 0.27, s * 2.42, 0.04, 0.04, 0, 0.26, OAK)
        cylv(it, 0, s * 2.27, 0.15, 0.262, 0.013, BLACK)
        for k, (x, z) in enumerate(((-0.12, 1.6), (0.14, 1.85), (0.02, 2.05))):
            yy = 0.07 + (z - 1.3) / 1.2 * 0.25
            rbox(it, x, s * z, 0.15, 0.15, yy - 0.01, 0.04, WHITE if k % 2 else c if s > 0 else YELLOW, 0.4)
    reg(it, [*OUT, "games", "hobby"], ["cornhole", "bean bag toss", "garden game", "bean bags", "party", "outdoor game", "lawn game"], "garden_game", "Two boards, five metres apart", surface=False)

    it = Item("quoits_set", "Quoits set", (0.6, 0.6, 0.3), "sport")
    for a, b2 in (((-0.3, 0), (0.3, 0)), ((0, -0.3), (0, 0.3))):
        slant_bar(it, *a, *b2, 0.06, 0, 0.03, OAK)
    for x, z in ((0, 0), (-0.25, 0), (0.25, 0), (0, -0.25), (0, 0.25)):
        cylv(it, x, z, 0.025, 0.03, 0.27 if x == z == 0 else 0.2, RED if x == z == 0 else OAK)
    for x, z, y, c in ((0, 0, 0.03, "#2a5db0"), (0.25, 0, 0.03, YELLOW), (0, 0.25, 0.03, RED)):
        ring(it, x, z, 0.15, y, c, n=8)
    reg(it, [*OUT, *PLAY], ["quoits", "ring toss", "hoopla", "garden game", "rope rings", "kids", "outdoor game"], "garden_game", "Five pegs, rope rings")

    it = Item("garden_chess_giant", "Giant garden chess", (2.9, 2.9, 0.64), "sport")
    it.box(0, 0, 2.9, 2.9, 0, 0.012, "#efe6cf")
    sq = 0.35
    for r in range(8):
        # the dark squares of a row as one strip each two fields: four boxes a row
        for q in range(4):
            it.box(-1.225 + (2 * q + (r % 2)) * sq, -1.225 + r * sq, sq, sq, 0.012, 0.002, "#2a2c30")
    prof = [[1, 0], [0.9, 0.1], [0.45, 0.25], [0.35, 0.65], [0.7, 0.72], [0.5, 0.82], [0.6, 0.93], [0, 1]]
    for s, c in ((-1, "#1b1c1f"), (1, "#f7f5ee")):
        for i, h in ((0, 0.42), (2, 0.52), (3, 0.58), (4, 0.64), (7, 0.42)):
            lathe(it, -1.225 + sq * i, s * 1.225, 0.27, 0.014, h, c, prof)
        for i in (1, 3, 5, 6):
            lathe(it, -1.225 + sq * i, s * (0.875 if i != 3 else 0.525), 0.22, 0.014, 0.32, c, prof)
    reg(it, OUT, ["giant chess", "garden chess", "chess", "garden game", "outdoor chess", "chess set", "outdoor game", "giant game"], "garden_game", "Board 2.9 m, part set", surface=False)

    it = Item("skittles_set", "Skittles with a ball", (0.56, 1.28, 0.32), "sport")
    for row in range(3):
        for j in range(3):
            x, z = (j - 1) * 0.22, -0.5 + row * 0.2
            lathe(it, x, z, 0.1, 0, 0.32, "#e3c08a", [[0.6, 0], [1, 0.25], [0.9, 0.45], [0.4, 0.7], [0.5, 0.85], [0.35, 0.97], [0, 1]])
            cylv(it, x, z, 0.046, 0.22, 0.015, RED)
    sph(it, 0.1, 0.55, 0.16, 0, "#8a5a2e")
    reg(it, [*OUT, *PLAY], ["skittles", "nine pins", "bowling", "garden game", "wooden", "pub game", "kids", "outdoor game"], "garden_game", "Nine pins")

    it = Item("bowling_lane_home", "Home bowling lane", (1.3, 7.0, 1.6), "sport")
    b = -3.5
    it.box(0, 0.2, 1.3, 6.6, 0, 0.12, "#2a2c30", edges="faint")
    it.box(0, 0.2, 0.86, 6.6, 0.12, 0.012, "#d9ac6c")
    for s in (-1, 1):
        it.box(s * 0.53, 0.2, 0.18, 6.6, 0.12, 0.002, "#4a4d52")
        it.box(s * 0.635, 0.2, 0.03, 6.6, 0.12, 0.06, "#1d3f94")
        for i in range(3):
            plan(it, [(s * (0.1 + 0.13 * i) - 0.03, 0.75 - 0.12 * (2 - i)), (s * (0.1 + 0.13 * i) + 0.03, 0.75 - 0.12 * (2 - i)), (s * (0.1 + 0.13 * i), 0.6 - 0.12 * (2 - i))], 0.132, 0.001, WALNUT)
    it.box(0, 2.3, 0.86, 0.02, 0.132, 0.001, BLACK)
    for row in range(4):
        for j in range(row + 1):
            x, z = (j - row / 2) * 0.2, b + 1.05 - row * 0.17
            lathe(it, x, z, 0.1, 0.132, 0.32, WHITE, [[0.5, 0], [0.95, 0.25], [1, 0.35], [0.4, 0.68], [0.42, 0.75], [0.55, 0.88], [0, 1]])
            cylv(it, x, z, 0.044, 0.348, 0.012, RED)
    for s in (-1, 1):
        it.box(s * 0.62, b + 0.65, 0.06, 1.3, 0.12, 1.1, "#1b1c1f")
    it.box(0, b + 0.7, 1.3, 1.3, 1.2, 0.4, "#1d3f94", edges="faint")
    it.box(0, b + 1.356, 1.2, 0.012, 1.24, 0.32, "#ff4fa0", glow=True, bind=GLOW, edges="glow")
    it.box(0, b + 0.08, 1.2, 0.06, 0.12, 1.1, BLACK)
    for i, c in enumerate((RED, "#2a62c8", "#5ac86a")):
        sph(it, -0.2 + 0.24 * i, 3.1, 0.216, 0.132, c)
    reg(it, GAMES, ["bowling lane", "bowling alley", "ten pin bowling", "bowling", "pins", "arcade", "games room"], "bowling", "One lane, 7 m", electric=True, watts=300, slots=LIGHTS, surface=False)

    it = Item("petanque_set", "Boules set", (0.75, 0.48, 0.08), "sport")
    for i, (x, z) in enumerate(((-0.3, 0.1), (-0.15, -0.2), (0.05, 0.15), (0.2, -0.05), (0.33, 0.2), (-0.05, -0.05))):
        sph(it, x, z, 0.074, 0, CHROME if i % 2 else "#8a8f96")
    sph(it, 0.08, 0.02, 0.03, 0, YELLOW)
    reg(it, OUT, ["boules", "petanque", "bocce", "garden game", "french game", "lawn game", "outdoor game"], "garden_game", "Six boules and a jack")

    it = Item("petanque_court", "Boules court", (3.0, 9.0, 0.12), "outdoor")
    it.box(0, 0, 2.8, 8.8, 0, 0.03, "#cdb98f")
    for s in (-1, 1):
        it.box(s * 1.45, 0, 0.1, 9.0, 0, 0.12, "#7a5a3a", edges="faint")
        it.box(0, s * 4.45, 2.8, 0.1, 0, 0.12, "#7a5a3a", edges="faint")
    for i, (x, z) in enumerate(((-0.3, -2.4), (-0.15, -2.8), (0.25, -2.5), (0.4, -2.9), (0.0, -3.1), (0.6, -2.2))):
        sph(it, x, z, 0.074, 0.03, CHROME if i % 2 else "#8a8f96")
    sph(it, 0.1, -2.65, 0.03, 0.03, YELLOW)
    ring(it, 0, 3.2, 0.5, 0.03, RED, n=12)
    reg(it, OUT, ["boules court", "petanque court", "bocce", "petanque", "boules", "garden game", "gravel"], "garden_game", "3 × 9 m, timber edge", surface=False)

    it = Item("croquet_set", "Croquet set on a trolley", (0.75, 0.35, 0.98), "sport")
    for s in (-1, 1):
        it.box(s * 0.34, 0, 0.04, 0.3, 0.06, 0.04, OAK)
        it.box(s * 0.34, 0, 0.04, 0.04, 0.06, 0.8, OAK)
        for e in (-1, 1):
            cylx(it, s * 0.34, e * 0.12, 0.03, 0.1, 0, RUBBER)
    it.box(0, 0, 0.7, 0.16, 0.1, 0.03, OAK)
    it.box(0, 0, 0.7, 0.05, 0.8, 0.04, OAK)
    for i, c in enumerate(("#2a5db0", RED, BLACK, YELLOW)):
        x = -0.225 + 0.15 * i
        cylv(it, x, 0, 0.024, 0.2, 0.78, "#d8b678")
        cylz(it, x, 0, 0.23, 0.075, 0.14, OAK)
        cylv(it, x, 0, 0.027, 0.7, 0.05, c)
        sph(it, x + 0.07, 0.04, 0.09, 0.13, c)
    reg(it, OUT, ["croquet", "croquet set", "mallets", "lawn game", "garden game", "trolley", "outdoor game"], "garden_game", "Four mallets on a trolley")

    it = Item("mini_golf_hole", "Mini golf hole with a windmill", (1.0, 4.0, 1.3), "sport")
    it.box(0, 0, 0.92, 3.92, 0, 0.05, "#3a9a4a")
    frame_z(it, 1.0, 4.0, 0.06, 0, 0.12, "#b3202a")
    cylv(it, 0, -1.6, 0.11, 0.05, 0.002, BLACK)
    cylv(it, 0, -1.6, 0.012, 0.05, 0.8, WHITE)
    it.box(0.11, -1.6, 0.2, 0.006, 0.7, 0.14, YELLOW)
    for s in (-1, 1):
        it.box(s * 0.2, -0.3, 0.2, 0.44, 0.05, 0.25, "#f4efe0")
    it.p("loft", 0, -0.3, 0.6, 0.44, 0.3, 0.6, "#f4efe0", tx=0, tz=-0.3, tw=0.38, td=0.3, edges="faint")
    it.p("loft", 0, -0.3, 0.44, 0.36, 0.9, 0.22, "#b3202a", tx=0, tz=-0.3, tw=0.02, td=0.02)
    cylz(it, 0, -0.06, 0.12, 0.05, 0.825, DARK)
    for k in range(4):
        a = math.radians(45 + 90 * k)
        ux, uy = math.cos(a), math.sin(a)
        px, py = -uy * 0.05, ux * 0.05
        outline(it, [(ux * 0.06, 0.85 + uy * 0.06), (ux * 0.44, 0.85 + uy * 0.44), (ux * 0.44 + px * 2, 0.85 + uy * 0.44 + py * 2), (ux * 0.06 + px * 2, 0.85 + uy * 0.06 + py * 2)], "z", -0.015, 0.012, WHITE)
    it.box(0, 1.6, 0.3, 0.2, 0.05, 0.006, "#25262a")
    sph(it, 0.02, 1.6, 0.043, 0.056, WHITE)
    reg(it, OUT, ["mini golf", "crazy golf", "minigolf", "windmill", "putting", "golf", "garden game", "kids"], "golf", "Windmill hole, 4 m", surface=False)

    it = Item("colour_spots_mat", "Colour spots game mat", (1.4, 1.7, 0.01), "sport")
    it.box(0, 0, 1.4, 1.7, 0, 0.004, WHITE)
    for i, c in enumerate(("#3aa84a", YELLOW, "#3a78d0", "#d6402a")):
        for j in range(6):
            cylv(it, (i - 1.5) * 0.31, (j - 2.5) * 0.26, 0.2, 0.004, 0.002, c)
    reg(it, [*PLAY, "living"], ["game mat", "colour spots", "party game", "floor game", "kids", "balance game", "family"], "game_mat", "140 × 170 cm", surface=False)

    it = Item("hopscotch_mat", "Hopscotch mat", (0.8, 2.6, 0.01), "kids")
    it.box(0, 0, 0.8, 2.6, 0, 0.004, "#4a9ac8")
    k = 0
    for j, n in enumerate((1, 1, 2, 1, 2, 1)):
        for i in range(n):
            it.box((i - (n - 1) / 2) * 0.36, 1.05 - 0.42 * j, 0.33, 0.38, 0.004, 0.002, (YELLOW, ORANGE, "#5ac86a", "#ff7ab0")[k % 4])
            k += 1
    reg(it, PLAY, ["hopscotch", "play mat", "kids", "floor game", "rug", "playroom", "jumping"], "game_mat", "80 × 260 cm", surface=False)


def frame_z(it: Item, Wd: float, L: float, t: float, y: float, h: float, c: str) -> None:
    for s in (-1, 1):
        it.box(s * (Wd / 2 - t / 2), 0, t, L, y, h, c, edges="faint")
        it.box(0, s * (L / 2 - t / 2), Wd - 2 * t, t, y, h, c, edges="faint")


# --------------------------------------------------------------------------- basketball


def ring(it: Item, x: float, z: float, dia: float, y: float, c: str, t: float = 0.018, n: int = 12) -> None:
    """A hoop lying flat: short straight bars."""
    r = dia / 2
    for i in range(n):
        a, b = 2 * math.pi * i / n, 2 * math.pi * (i + 1) / n
        slant_bar(it, x + r * math.cos(a), z + r * math.sin(a), x + r * math.cos(b), z + r * math.sin(b), t, y, t, c)


def hoop_net(it: Item, x: float, z: float, dia: float, y: float, h: float, n: int = 8) -> None:
    """A net under a hoop at height y: cords that lean in, and a ring of cords half way."""
    r = dia / 2
    for i in range(n):
        a = 2 * math.pi * i / n
        it.p("loft", x + r * 0.55 * math.cos(a), z + r * 0.55 * math.sin(a), 0.01, 0.01, y - h, h, "#f4f4f0", tx=x + r * math.cos(a), tz=z + r * math.sin(a), tw=0.01, td=0.01)
    ring(it, x, z, dia * 0.76, y - h * 0.52, "#f4f4f0", t=0.008, n=n)
    ring(it, x, z, dia * 0.55, y - h, "#f4f4f0", t=0.008, n=n)


def backboard(it: Item, z: float, y: float, W: float, H: float, glass: bool, c: str = RED) -> None:
    """A backboard whose front is at z, with the shooter's square; y is its bottom."""
    it.box(0, z - 0.015, W, 0.03, y, H, "glass" if glass else "#f4f4f0", edges="faint")
    for s in (-1, 1):
        it.box(s * (W / 2 - 0.015), z - 0.01, 0.03, 0.035, y, H, c)
        it.box(s * 0.295, z + 0.003, 0.03, 0.006, y + 0.15, min(0.45, H * 0.45), c)
        it.box(0, z - 0.01, W, 0.035, y + (H - 0.03 if s > 0 else 0), 0.03, c)
        it.box(0, z + 0.003, 0.59, 0.006, y + 0.15 + (min(0.45, H * 0.45) - 0.03 if s > 0 else 0), 0.03, c)


def basketball_hoops() -> None:
    tags = ["basketball hoop", "basketball", "hoop", "basketball net", "backboard", "net"]
    it = Item("basketball_hoop_wall", "Basketball hoop, wall", (1.1, 0.85, 1.1), "sport")
    it.box(0, -0.39, 0.3, 0.04, 0.2, 0.5, DARK)
    for s in (-1, 1):
        it.box(s * 0.12, -0.3, 0.04, 0.2, 0.25 + 0.3 * (s > 0), 0.04, DARK)
        it.box(s * 0.12, -0.3, 0.04, 0.2, 0.6, 0.04, DARK)
    backboard(it, -0.18, 0.2, 1.1, 0.75, False)
    ring(it, 0, 0.17, 0.45, 0.35, ORANGE)
    it.box(0, -0.12, 0.14, 0.12, 0.32, 0.05, ORANGE)
    hoop_net(it, 0, 0.17, 0.45, 0.35, 0.35)
    reg(it, ["garage", *OUT, "games", "hobby", "gym"], [*tags, "wall mounted", "garage"], "basketball_hoop", "Wall, ring at 3.05 m", mount="wall", wall_y=2.7)

    it = Item("basketball_hoop_in_ground", "Basketball hoop, in the ground", (1.83, 2.3, 3.95), "sport")
    b = -1.15
    it.box(0, b + 0.1, 0.15, 0.15, 0, 2.7, DARK, edges="faint")
    for y0, y1 in ((2.4, 3.25), (2.15, 3.0)):
        outline(it, [(b + 0.1, y0), (b + 0.1, y0 + 0.09), (b + 1.22, y1 + 0.09), (b + 1.22, y1)], "x", 0, 0.1, DARK)
    it.box(0, b + 1.24, 0.5, 0.06, 2.98, 0.5, DARK)
    backboard(it, b + 1.32, 2.9, 1.83, 1.05, True, WHITE)
    ring(it, 0, b + 1.7, 0.45, 3.05, ORANGE)
    it.box(0, b + 1.39, 0.16, 0.14, 3.02, 0.05, ORANGE)
    hoop_net(it, 0, b + 1.7, 0.45, 3.05, 0.4)
    it.box(0, b + 0.2, 0.24, 0.1, 0.1, 1.7, RUBBER)
    reg(it, [*OUT, "driveway"], [*tags, "in ground", "driveway", "full size", "court"], "basketball_hoop", "In the ground, ring at 3.05 m")

    it = Item("basketball_hoop_portable_glass", "Basketball hoop, portable, clear board", (1.37, 2.0, 3.8), "sport")
    b = -1.0
    it.p("loft", 0, b + 0.5, 0.85, 1.0, 0.05, 0.24, "#25262a", tx=0, tz=b + 0.46, tw=0.6, td=0.75)
    for s in (-1, 1):
        cylx(it, s * 0.25, b + 0.95, 0.05, 0.14, 0, RUBBER)
        outline(it, [(b + 0.15, 0.25), (b + 0.2, 0.22), (b + 0.65, 1.1), (b + 0.6, 1.13)], "x", s * 0.12, 0.03, DARK)
    outline(it, [(b + 0.6, 0.25), (b + 0.7, 0.25), (b + 0.76, 2.9), (b + 0.66, 2.9)], "x", 0, 0.1, DARK)
    for y0 in (2.45, 2.75):
        outline(it, [(b + 0.7, y0), (b + 0.7, y0 + 0.05), (b + 1.07, y0 + 0.5), (b + 1.07, y0 + 0.45)], "x", 0, 0.08, DARK)
    backboard(it, b + 1.12, 2.92, 1.37, 0.84, True, BLACK)
    ring(it, 0, b + 1.48, 0.45, 3.05, ORANGE)
    it.box(0, b + 1.19, 0.14, 0.14, 3.02, 0.05, ORANGE)
    hoop_net(it, 0, b + 1.48, 0.45, 3.05, 0.38)
    reg(it, [*OUT, "driveway", "garage"], [*tags, "portable", "adjustable", "wheels"], "basketball_hoop", "On a filled base, clear board")

    it = Item("basketball_hoop_door", "Basketball hoop, mini, for a door", (0.45, 0.3, 0.42), "sport")
    for s in (-1, 1):
        it.box(s * 0.14, -0.13, 0.03, 0.03, 0.3, 0.12, GREY)
    backboard_small(it, -0.115, 0.08, 0.45, 0.3)
    ring(it, 0, 0.03, 0.22, 0.13, ORANGE, t=0.01)
    it.box(0, -0.09, 0.06, 0.04, 0.12, 0.02, ORANGE)
    hoop_net(it, 0, 0.03, 0.22, 0.13, 0.13)
    reg(it, ["bedroom", "kids", "office", "games", "playroom"], [*tags, "mini", "over the door", "office", "kids"], "basketball_hoop", "Mini, 45 cm board", mount="wall", wall_y=1.7)

    it = Item("basketball_hoop_kids", "Basketball hoop, children's", (0.6, 0.75, 1.75), "sport")
    b = -0.375
    it.p("loft", 0, b + 0.25, 0.5, 0.5, 0, 0.16, "#2a62c8", tx=0, tz=b + 0.25, tw=0.36, td=0.36)
    cylv(it, 0, b + 0.2, 0.06, 0.16, 1.05, YELLOW)
    rbox(it, 0, b + 0.26, 0.6, 0.04, 1.1, 0.42, WHITE, 0.3)
    it.box(0, b + 0.283, 0.22, 0.006, 1.2, 0.16, RED)
    it.box(0, b + 0.286, 0.18, 0.006, 1.22, 0.12, WHITE)
    ring(it, 0, b + 0.46, 0.28, 1.17, RED, t=0.022)
    it.box(0, b + 0.3, 0.08, 0.06, 1.16, 0.04, RED)
    hoop_net(it, 0, b + 0.46, 0.28, 1.17, 0.2)
    sph(it, 0.2, 0.2, 0.16, 0, ORANGE)
    reg(it, [*PLAY, "garden"], [*tags, "kids", "toddler", "toy"], "basketball_hoop", "Children's, 120 cm ring")

    it = Item("basketball_half_court", "Basketball half court", (8.0, 7.0, 0.02), "outdoor")
    it.box(0, 0, 8.0, 7.0, 0, 0.008, "#2f5f8a")
    b = -3.5
    it.box(0, b + 2.9, 4.9, 5.8, 0.008, 0.001, "#b04a3a")
    y, c, t = 0.009, WHITE, 0.05
    for s in (-1, 1):
        it.box(s * 2.45, b + 2.9, t, 5.8, y, 0.001, c)
        it.box(s * 3.97, 0, t, 7.0, y, 0.001, c)
        it.box(0, s * 3.47, 8.0, t, y, 0.001, c)
    it.box(0, b + 5.8, 4.9, t, y, 0.001, c)
    for i in range(12):
        a, d = math.pi * i / 12, math.pi * (i + 1) / 12
        slant_bar(it, 1.8 * math.cos(a), b + 5.8 + 1.1 * math.sin(a), 1.8 * math.cos(d), b + 5.8 + 1.1 * math.sin(d), t, y, 0.001, c)
        slant_bar(it, 1.25 * math.cos(a), b + 1.575 + 1.25 * math.sin(a), 1.25 * math.cos(d), b + 1.575 + 1.25 * math.sin(d), t, y, 0.001, c)
    reg(it, OUT, ["basketball court", "basketball", "half court", "court", "driveway", "sports court", "floor markings"], "sports_court", "8 × 7 m", surface=False)


def backboard_small(it: Item, z: float, y: float, W: float, H: float) -> None:
    it.box(0, z - 0.008, W, 0.016, y, H, "glass", edges="faint")
    for s in (-1, 1):
        it.box(s * (W / 2 - 0.008), z - 0.005, 0.016, 0.018, y, H, RED)
        it.box(0, z - 0.005, W, 0.018, y + (H - 0.016 if s > 0 else 0), 0.016, RED)
        it.box(s * 0.08, z + 0.002, 0.01, 0.004, y + 0.07, 0.11, RED)
    it.box(0, z + 0.002, 0.17, 0.004, y + 0.17, 0.01, RED)


# --------------------------------------------------------------------------- other sport


def ball(item_id: str, name: str, dia: float, c: str, tags: list[str], seams: str | None, variant: str, rooms: list[str]) -> None:
    it = Item(item_id, name, (dia, dia, dia), "sport")
    foot = seams == "foot"  # its black patches stand a little out of a slightly smaller ball
    sph(it, 0, 0, dia * 0.96 if foot else dia, dia * 0.02 if foot else 0, c)
    t = dia * 0.02
    if seams == "basket":
        for k in (0, 1):
            (cylx if k else cylz)(it, 0, 0, t, dia * 1.004, 0, BLACK)
        cylv(it, 0, 0, dia * 1.004, dia / 2 - t / 2, t, BLACK)
    elif seams == "foot":
        for lat, count in ((90, 1), (26, 5), (-26, 5)):
            for i in range(count):
                a = math.radians(72 * i + (36 if lat < 0 else 0))
                la = math.radians(lat)
                x, z, y = math.cos(la) * math.cos(a), math.cos(la) * math.sin(a), math.sin(la)
                R = dia * 0.378
                sph(it, x * R, z * R, dia * 0.24, dia / 2 + y * R - dia * 0.12, BLACK)
    elif seams == "tennis":
        cylx(it, 0, 0, t * 1.5, dia * 1.004, 0, WHITE)
    reg(it, rooms, tags, "ball", variant)


def balls() -> None:
    rooms = [*PLAY, *OUT, "gym"]
    ball("basketball", "Basketball", 0.24, "#d0652a", ["basketball", "ball", "sport", "hoop", "kids"], "basket", "Basketball", rooms)
    ball("football_ball", "Football", 0.22, WHITE, ["football", "soccer ball", "ball", "sport", "kids"], "foot", "Football", rooms)
    ball("volleyball", "Volleyball", 0.21, "#f2e27a", ["volleyball", "ball", "sport", "beach"], "tennis", "Volleyball", rooms)
    ball("bowling_ball", "Bowling ball", 0.216, "#2a3a8a", ["bowling ball", "bowling", "ball", "ten pin"], None, "Bowling ball", GAMES)

    it = Item("rugby_ball", "Rugby ball", (0.29, 0.19, 0.19), "sport")
    it.p("sphere", 0, 0, 0.29, 0.19, 0, 0.19, "#8a4a22")
    for s in (-1, 1):
        cylx(it, s * 0.085, 0, 0.012, 0.155, 0.0175, WHITE)
    reg(it, rooms, ["rugby ball", "rugby", "american football", "ball", "sport"], "ball", "Rugby ball")

    it = Item("ball_rack", "Ball rack with balls", (1.0, 0.45, 1.05), "storage")
    for s in (-1, 1):
        for e in (-1, 1):
            it.box(s * 0.48, e * 0.18, 0.03, 0.03, 0.05, 1.0, DARK)
            cylx(it, s * 0.48, e * 0.18, 0.03, 0.06, 0, RUBBER)
    k = 0
    cols = ["#d0652a", WHITE, "#f2e27a", "#2a5db0", "#d0652a", "#5ac86a", WHITE, RED]
    for j, y in enumerate((0.12, 0.45, 0.78)):
        for e in (-1, 1):
            cylx(it, 0, e * 0.1, 0.96, 0.02, y, CHROME)
            cylx(it, 0, e * 0.18, 0.96, 0.02, y + 0.1, CHROME)
        for i in range(4):
            sph(it, (i - 1.5) * 0.235, 0, 0.23, y + 0.02, cols[(k * 3 + j) % 8])
            k += 1
    reg(it, ["garage", "gym", *PLAY], ["ball rack", "ball storage", "sports storage", "basketball", "football", "garage", "gym"], "ball_rack", "Three rows, twelve balls")


def goal(item_id: str, name: str, W: float, H: float, D: float, post: str, t: float, variant: str, tags: list[str], rooms: list[str]) -> None:
    it = Item(item_id, name, (W, D, H), "sport")
    f, b = D / 2, -D / 2
    for s in (-1, 1):
        cylv(it, s * (W / 2 - t / 2), f - t / 2, t, 0, H, post)
        cylz(it, s * (W / 2 - t / 2), 0, D, t * 0.7, 0, post)
        outline(it, [(b, 0.0), (b, t * 0.6), (b + D * 0.45, H), (b + D * 0.45, H - t * 0.8)], "x", s * (W / 2 - t / 2), t * 0.5, post)
        cylz(it, s * (W / 2 - t / 2), b + D * 0.72, D * 0.55, t * 0.6, H - t * 0.8, post)
        for i in range(1, 4):
            zz = b + D * 0.45 * i / 4
            it.box(s * (W / 2 - t / 2), (zz + f) / 2, 0.008, f - zz, H * i / 4, 0.008, NET)
            it.box(s * (W / 2 - t / 2), f - (D * 0.7) * i / 4, 0.008, 0.008, 0, H * (0.98 if i < 3 else 0.8), NET)
    cylx(it, 0, f - t / 2, W, t, H - t, post)
    cylx(it, 0, b + t * 0.35, W, t * 0.7, 0, post)
    for i in range(1, 12):
        x = -W / 2 + W * i / 12
        outline(it, [(b, 0.0), (b + 0.008, 0.0), (b + D * 0.45 + 0.004, H - t), (b + D * 0.45 - 0.004, H - t)], "x", x, 0.008, NET)
    for j in range(1, 6):
        it.box(0, b + D * 0.45 * j / 6, W - t, 0.008, (H - t) * j / 6, 0.008, NET)
    for j in range(3):
        it.box(0, b + D * 0.45 + (f - b - D * 0.45) * j / 3, W - t, 0.008, H - t * 0.7, 0.008, NET)
    reg(it, rooms, tags, "sports_goal", variant)


def goals_nets() -> None:
    goal("hockey_goal", "Street hockey goal", 1.83, 1.22, 0.8, RED, 0.055, "Hockey, 183 × 122 cm", ["hockey goal", "hockey", "ice hockey", "street hockey", "goal", "net", "sport"], [*OUT, "garage", "games"])
    goal("handball_goal", "Handball and futsal goal", 3.0, 2.0, 1.0, "#e8e6e0", 0.08, "Handball, 3 × 2 m", ["handball goal", "futsal", "football goal", "goal", "net", "sport"], [*OUT, "gym"])
    goal("mini_goal", "Mini football goal", 1.2, 0.8, 0.6, WHITE, 0.04, "Mini, 120 × 80 cm", ["mini goal", "football goal", "kids goal", "goal", "net", "soccer", "sport"], [*OUT, *PLAY])

    it = Item("volleyball_net", "Volleyball net", (6.7, 0.5, 2.43), "sport")
    for s in (-1, 1):
        cylv(it, s * 3.1, 0, 0.06, 0, 2.43, YELLOW)
        cylv(it, s * 3.1, 0, 0.5, 0, 0.05, RUBBER)
    net_xy(it, -3.05, 3.05, 1.43, 2.4, 0, 24, 5, c="#2a2c30", t=0.014)
    it.box(0, 0, 6.1, 0.02, 2.36, 0.07, WHITE)
    it.box(0, 0, 6.1, 0.02, 1.43, 0.05, WHITE)
    reg(it, OUT, ["volleyball net", "volleyball", "net", "beach", "garden game", "sport", "outdoor game"], "sports_net", "6 m, 243 cm high")

    it = Item("badminton_net", "Badminton net", (6.1, 0.6, 1.55), "sport")
    for s in (-1, 1):
        cylv(it, s * 3.02, 0, 0.04, 0, 1.55, "#d8dadc")
        it.box(s * 3.02, 0, 0.06, 0.6, 0, 0.04, DARK)
    net_xy(it, -3.0, 3.0, 0.79, 1.55, 0, 26, 4, c="#3a2418", t=0.01)
    it.box(0, 0, 6.0, 0.02, 1.48, 0.07, WHITE)
    reg(it, OUT, ["badminton net", "badminton", "net", "pickleball", "garden game", "sport", "outdoor game"], "sports_net", "6.1 m, 155 cm high")

    it = Item("tennis_net", "Tennis net", (10.0, 0.1, 1.07), "sport")  # an item is at most 10 m wide
    for s in (-1, 1):
        cylv(it, s * 4.955, 0, 0.09, 0, 1.07, "#1f5a3a")
    net_xy(it, -4.9, 4.9, 0.02, 0.98, 0, 34, 6, c="#2a2c30", t=0.014)
    it.box(0, 0, 9.8, 0.03, 0.93, 0.07, WHITE)
    it.box(0, 0.01, 0.05, 0.02, 0, 0.95, WHITE)
    reg(it, OUT, ["tennis net", "tennis", "tennis court", "net", "court", "sport"], "sports_net", "Singles, 10 m")

    it = Item("netball_post", "Netball post", (0.6, 0.8, 3.05), "sport")
    it.p("loft", 0, -0.2, 0.55, 0.4, 0, 0.14, DARK, tx=0, tz=-0.2, tw=0.4, td=0.3)
    cylv(it, 0, -0.15, 0.06, 0.14, 2.91, WHITE)
    ring(it, 0, 0.15, 0.38, 3.03, RED)
    it.box(0, -0.08, 0.03, 0.12, 3.02, 0.02, RED)
    hoop_net(it, 0, 0.15, 0.38, 3.03, 0.35)
    reg(it, OUT, ["netball post", "netball", "hoop", "net", "korfball", "sport"], "sports_net", "Ring at 3.05 m")

    it = Item("cricket_stumps", "Cricket stumps and bat", (0.6, 0.26, 0.9), "sport")
    it.box(-0.1, 0, 0.3, 0.12, 0, 0.04, OAK)
    for i in range(3):
        cylv(it, -0.1 + (i - 1) * 0.095, 0, 0.036, 0.04, 0.67, "#e0bd84")
    for s in (-1, 1):
        cylx(it, -0.1 + s * 0.05, 0, 0.09, 0.015, 0.71, OAK)
    slant_x(it, 0.02, 0.3, 0.16, 0, 0.56, 0.108, 0.05, "#e8d3a2")
    slant_x(it, 0.02, 0.16, 0.09, 0.56, 0.3, 0.035, 0.035, "#2a5db0")
    sph(it, 0.2, 0.09, 0.072, 0, "#8e1f22")
    reg(it, [*OUT, "kids"], ["cricket", "cricket stumps", "wicket", "cricket bat", "garden game", "sport", "kids"], "cricket", "With bat and ball")


def golf() -> None:
    it = Item("golf_putting_mat", "Golf putting green", (0.6, 3.0, 0.12), "sport")
    it.box(0, 0.15, 0.6, 2.7, 0, 0.012, "#3a9a4a")
    outline(it, [(-0.75, 0.012), (-1.45, 0.012), (-1.45, 0.07), (-1.2, 0.07)], "x", 0, 0.6, "#3a9a4a", edges="faint")
    it.box(0, -1.47, 0.6, 0.05, 0, 0.12, WALNUT)
    for x in (-0.17, 0.0, 0.17):
        cylv(it, x, -1.32, 0.1 if x == 0 else 0.08, 0.0705, 0.002, BLACK)
    it.box(0, 0.2, 0.01, 2.2, 0.012, 0.001, WHITE)
    for i in range(3):
        sph(it, -0.1 + 0.1 * i, 1.2, 0.043, 0.012, WHITE)
    reg(it, ["office", "living", *GAMES], ["putting green", "putting mat", "golf", "golf mat", "practice", "office", "games room"], "golf", "Putting mat, 3 m", surface=False)

    it = Item("golf_simulator", "Golf simulator", (3.6, 4.2, 2.8), "media")
    b = -2.1
    for s in (-1, 1):
        it.box(s * 1.77, b + 1.0, 0.04, 2.0, 0, 2.8, "#1b1c1f")
        it.box(s * 1.77, b + 2.0, 0.06, 0.06, 0, 2.8, DARK, edges="faint")
    it.box(0, b + 1.0, 3.5, 2.0, 2.75, 0.05, "#1b1c1f")
    it.box(0, b + 0.05, 3.5, 0.04, 0, 2.75, "#1b1c1f")
    it.box(0, b + 0.3, 3.3, 0.02, 0.2, 2.45, "#f4f4f0", screen=True)
    it.box(0, 0, 3.6, 4.2, 0, 0.012, "#2f7a3e")
    it.box(0, b + 3.2, 1.5, 1.5, 0.012, 0.02, "#3a9a4a", edges="faint")
    it.box(0.35, b + 3.2, 0.3, 0.6, 0.032, 0.006, "#25262a")
    sph(it, 0.35, b + 3.2, 0.043, 0.05, WHITE)
    cylv(it, 0.35, b + 3.2, 0.012, 0.038, 0.014, ORANGE)
    it.box(0.35, b + 2.5, 0.2, 0.12, 0.03, 0.12, DARK)
    rbox(it, 0, b + 2.3, 0.3, 0.3, 2.62, 0.12, WHITE, 0.2)
    reg(it, [*GAMES, "gym"], ["golf simulator", "golf", "impact screen", "projector", "launch monitor", "golf net", "games room"], "golf", "Bay with screen, 3.6 m", electric=True, watts=400, surface=False)

    it = Item("golf_practice_net", "Golf practice net", (2.4, 1.6, 2.2), "sport")
    for s in (-1, 1):
        cylv(it, s * 1.18, -0.7, 0.035, 0, 2.2, BLACK)
        cylz(it, s * 1.18, 0, 1.5, 0.03, 0, BLACK)
        outline(it, [(0.75, 0.0), (0.75, 0.03), (-0.7, 2.2), (-0.7, 2.17)], "x", s * 1.18, 0.025, BLACK)
    cylx(it, 0, -0.7, 2.4, 0.035, 2.165, BLACK)
    net_xy(it, -1.16, 1.16, 0.03, 2.17, -0.7, 16, 12, c="#3a3d42", t=0.008)
    cylz(it, 0, -0.67, 0.01, 0.6, 0.9, WHITE)
    cylz(it, 0, -0.662, 0.012, 0.4, 1.0, RED)
    cylz(it, 0, -0.655, 0.012, 0.2, 1.1, WHITE)
    it.box(0, 0.5, 1.0, 0.5, 0, 0.02, "#3a9a4a")
    sph(it, 0, 0.5, 0.043, 0.02, WHITE)
    reg(it, [*OUT, "garage"], ["golf net", "golf", "practice net", "driving net", "hitting net", "sport"], "golf", "Hitting net, 240 cm")

    it = Item("golf_bag_clubs", "Golf bag with clubs", (0.36, 0.45, 1.25), "sport")
    slant(it, 0, 0.08, -0.04, 0.02, 0.86, 0.26, 0.24, "#1d3f5f", edges="faint")
    it.p("loft", 0, 0.19, 0.2, 0.08, 0.12, 0.4, "#c9cdd1", tx=0, tz=0.14, tw=0.2, td=0.08)
    slant(it, 0, -0.04, -0.05, 0.86, 0.05, 0.28, 0.26, DARK)
    for i, (x, z, h) in enumerate(((-0.07, -0.09, 0.3), (0.0, -0.1, 0.33), (0.07, -0.08, 0.28), (-0.04, 0.01, 0.2), (0.04, 0.02, 0.22), (0.09, 0.0, 0.18))):
        slant(it, x, z, z - 0.03, 0.88, h, 0.012, 0.012, CHROME)
        if i < 3:
            it.p("sphere", x, z - 0.03, 0.1, 0.11, 0.86 + h, 0.06, BLACK if i % 2 else RED)
        else:
            it.box(x, z - 0.03, 0.02, 0.07, 0.87 + h, 0.05, CHROME)
    for s in (-1, 1):
        it.p("loft", s * 0.12, -0.2, 0.015, 0.015, 0, 0.75, CHROME, tx=s * 0.08, tz=-0.11, tw=0.015, td=0.015)
    reg(it, ["garage", "hall", "utility", "hobby"], ["golf bag", "golf clubs", "golf", "clubs", "sport", "storage"], "golf", "Stand bag with clubs")


def skating() -> None:
    it = Item("skate_quarter_pipe", "Skateboard quarter pipe", (2.4, 2.4, 1.25), "sport")
    R = 1.6
    curve = [(1.2 - 0.0, 0.0)] + [(1.2 - R * math.sin(math.radians(a)), R - R * math.cos(math.radians(a))) for a in (12, 24, 36, 48, 60, 70, 77)]
    top = curve[-1]
    outline(it, [(-1.2, 0.0), *curve, (top[0] - 0.01, 1.22), (-1.2, 1.22)], "x", 0, 2.4, OAK, edges="faint")
    cylx(it, 0, top[0] + 0.0, 2.4, 0.06, 1.19, CHROME)
    for s in (-1, 1):
        it.box(s * 1.17, -1.17, 0.05, 0.05, 1.22, 0.9, DARK)
        it.box(0, -1.17, 2.4, 0.05, 1.62 + 0.25 * s, 0.05, DARK)
    reg(it, OUT, ["skate ramp", "quarter pipe", "skateboard", "skatepark", "half pipe", "bmx", "ramp", "sport"], "skate", "Quarter pipe, 2.4 m wide")

    it = Item("skateboard", "Skateboard", (0.21, 0.8, 0.13), "sport")
    outline(it, [(-0.4, 0.125), (-0.4, 0.135), (-0.28, 0.1), (0.28, 0.1), (0.4, 0.135), (0.4, 0.125), (0.28, 0.088), (-0.28, 0.088)], "x", 0, 0.2, "#25262a")
    outline(it, [(-0.39, 0.12), (-0.28, 0.088), (0.28, 0.088), (0.39, 0.12), (0.28, 0.083), (-0.28, 0.083)], "x", 0, 0.2, ORANGE)
    for s in (-1, 1):
        it.box(0, s * 0.22, 0.12, 0.05, 0.035, 0.05, CHROME)
        for e in (-1, 1):
            cylx(it, e * 0.085, s * 0.22, 0.035, 0.054, 0, WHITE)
    reg(it, [*PLAY, "hall", "bedroom"], ["skateboard", "skating", "deck", "sport", "kids", "teenager"], "skate", "80 cm")

    it = Item("sports_rebounder", "Football rebounder net", (1.5, 0.9, 1.2), "sport")
    for s in (-1, 1):
        outline(it, [(0.42, 0.0), (0.45, 0.02), (-0.1, 1.2), (-0.14, 1.19)], "x", s * 0.73, 0.03, DARK)
        outline(it, [(-0.45, 0.0), (-0.42, 0.0), (-0.1, 1.0), (-0.13, 1.0)], "x", s * 0.73, 0.03, DARK)
        cylz(it, s * 0.73, 0, 0.88, 0.03, 0, DARK)
    cylx(it, 0, -0.12, 1.49, 0.03, 1.17, DARK)
    cylx(it, 0, 0.43, 1.49, 0.03, 0.0, DARK)
    for i in range(1, 14):
        outline(it, [(0.42, 0.02), (0.43, 0.02), (-0.11, 1.18), (-0.12, 1.18)], "x", -0.73 + 1.46 * i / 14, 0.008, YELLOW)
    for j in range(1, 11):
        it.box(0, 0.425 - 0.545 * j / 11, 1.46, 0.008, 0.02 + 1.16 * j / 11, 0.008, YELLOW)
    reg(it, OUT, ["rebounder", "football", "rebound net", "soccer", "training", "garden game", "sport"], "sports_goal", "150 × 120 cm")


def seating_extras() -> None:
    it = Item("games_spectator_stool_set", "Games room bar table with stools", (1.2, 0.6, 1.08), "table")
    cylv(it, 0, 0, 0.45, 0, 0.03, DARK)
    cylv(it, 0, 0, 0.07, 0.03, 1.0, CHROME)
    cylv(it, 0, 0, 0.6, 1.03, 0.04, WALNUT, edges="faint")
    for s in (-1, 1):
        cylv(it, s * 0.43, 0, 0.36, 0, 0.025, DARK)
        cylv(it, s * 0.43, 0, 0.05, 0.025, 0.7, CHROME)
        rbox(it, s * 0.43, 0, 0.34, 0.34, 0.72, 0.08, RED, 0.5)
        ring(it, s * 0.43, 0, 0.26, 0.28, CHROME, n=8)
    reg(it, GAMES, ["bar table", "bar stools", "poseur table", "pub table", "games room", "stools", "bar"], "bar_set", "Two red stools")


def build() -> None:
    pool_tables()
    pool_dining()
    bumper_pool()
    cue_things()
    football_tables()
    air_hockey("air_hockey_5ft", "Air hockey table, 5 ft", 1.52, 0.75, 0.79, "#1d3f94", "#25262a", "5 ft, blue")
    air_hockey("air_hockey_7ft", "Air hockey table, 7 ft", 2.14, 1.22, 0.8, "#25262a", "#b3202a", "7 ft, black")
    air_hockey("air_hockey_arcade", "Air hockey table, arcade", 2.5, 1.3, 0.82, "#2a1a4a", "#1b1c1f", "Arcade, with lights and score", sign=True)
    shuffleboard(9, 2.74, 0.6)
    shuffleboard(12, 3.66, 0.72)
    shuffleboard(22, 6.7, 0.76)
    shuffleboard_court()
    tennis_tables()
    card_tables()
    board_games()
    arcade_uprights()
    racing(False)
    racing(True)
    pinball()
    arcade_big()
    darts()
    floor_games()
    basketball_hoops()
    balls()
    goals_nets()
    golf()
    skating()
    seating_extras()
    for it in ITEMS:
        if "role_names" in it.meta:
            continue
        cloth = {p["color"] for p in it.parts} & CLOTHS
        if cloth and it.group == "table" and it.meta["family"] in ("card_table", "roulette_table", "pool_table"):
            let_recolour(it, {"fabric": cloth, "wood": {WALNUT, OAK, "#5a381f"}}, {"fabric": "fabric", "wood": "frame"})
        else:
            let_recolour(it)


def main() -> None:
    build()
    write_pack(
        PACK,
        "Games & sport",
        "Pool and snooker tables from 6 to 12 ft, table football, air hockey, shuffleboard, table tennis, card and casino tables, arcade machines, darts, garden games, basketball hoops, goals, nets and golf, in true sizes. Arcade machines show a media player and light up with a light or a switch. Ships with the app and works offline.",
        ITEMS,
        release=1,
    )


if __name__ == "__main__":
    main()
