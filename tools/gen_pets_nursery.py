"""Add pet and nursery items (#603) to the bundled packs amluto.household (group `pets`) and amluto.bedroom (group `kids`).

    python tools/gen_pets_nursery.py

Our own designs from boxes, cylinders, spheres, lathes, lofts, rounded boxes and a few polygon outlines, in true UK
sizes. Parts are written in metres from the item's centre on the floor (x across, z in depth with the front at +z, y up
from the floor); `pack_builder.Item` turns them into the fractions the pack format wants. The other items of both packs
stay as they are (`add_items`).

Live: the stair gate and the dog gate have a door that opens with a door contact; the baby monitor camera links a camera;
the night lights link a light (the dome or window glows); the water fountains, the automatic feeder and the monitor are
`electric` (switch and power sensor).
"""

from __future__ import annotations

import math

from pack_builder import Item, add_items

REVIEW_NOTE = "Release 8: run 25 review fixes (#611): gate posts down to the floor, the bird cage bowl on its floor, a shelf under the shoe bench's upper baskets, the outdoor siren under a 2.5 m ceiling, the wall drying rack's front bar on links. Release 7: later living and access items (#607)."

ROOMS_PET = ["kitchen", "utility", "hall", "living", "conservatory"]
WOOD = "#b98a55"
DARK_WOOD = "#6a4a2e"
WIRE = "#2b2d31"
WIRE_METAL = "#8e949b"
FELT = "#3d4a3f"

PETS: list[Item] = []
KIDS: list[Item] = []


def reg(it: Item, bucket: list[Item], rooms: list[str], tags: list[str], family: str | None = None, variant: str | None = None, **extra) -> Item:
    meta: dict = {"room": rooms, "tags": [t for t in tags if len(t) <= 30][:12]}
    if family:
        meta["family"] = family
        meta["variant"] = {"en": variant or ""}
    meta.update(extra)
    it.meta = meta
    bucket.append(it)
    return it


def cylv(it: Item, x: float, z: float, dia: float, y: float, h: float, c: str, **k) -> None:
    it.p("cyl", x, z, dia, dia, y, h, c, **k)


def cylx(it: Item, x: float, z: float, length: float, dia: float, y: float, c: str, **k) -> None:
    """A cylinder lying along x; `y` is its bottom."""
    it.p("cyl", x, z, length, dia, y, dia, c, axis="x", **k)


def cylz(it: Item, x: float, z: float, length: float, dia: float, y: float, c: str, **k) -> None:
    """A cylinder lying along z; `y` is its bottom."""
    it.p("cyl", x, z, dia, length, y, dia, c, axis="z", **k)


def rbox(it: Item, x: float, z: float, w: float, d: float, y: float, h: float, c: str, r: float = 0.3, **k) -> None:
    it.p("rbox", x, z, w, d, y, h, c, round=r, **k)


def sph(it: Item, x: float, z: float, dia: float, y: float, c: str, dh: float | None = None, **k) -> None:
    it.p("sphere", x, z, dia, dia, y, dia if dh is None else dh, c, **k)


def lathe(it: Item, x: float, z: float, dia: float, y: float, h: float, c: str, profile: list[list[float]], **k) -> None:
    it.p("lathe", x, z, dia, dia, y, h, c, profile=profile, **k)


def slab(it: Item, x: float, z0: float, z1: float, y: float, t: float, w: float, c: str, **k) -> None:
    """A slanted board: its bottom starts at depth z0 and its top at z1 (a backrest, a ramp). `t` is its height."""
    it.p("loft", x, z0, w, 0.02, y, t, c, tx=x, tz=z1, tw=w, td=0.02, **k)


def ellipse_band(rx: float, ry: float, t: float, steps: int = 8) -> list[tuple[float, float]]:
    """A half-ellipse arch as one outline: (x from the centre, y from the floor)."""
    outer = [(rx * math.cos(math.pi * i / steps), ry * math.sin(math.pi * i / steps)) for i in range(steps + 1)]
    inner = [((rx - t) * math.cos(math.pi * i / steps), (ry - t) * math.sin(math.pi * i / steps)) for i in reversed(range(steps + 1))]
    return outer + inner


def poly(it: Item, pts: list[tuple[float, float]], pos: float, thick: float, color: str, axis: str = "z", **kw) -> None:
    """A flat outline pushed along `axis`. axis z: pts are (x, y) and the part is centred on depth `pos`, `thick` deep.
    axis x: pts are (z, y) and the part is centred on x = `pos`, `thick` wide."""
    a = [p[0] for p in pts]
    ys = [p[1] for p in pts]
    a0, a1, y0, y1 = min(a), max(a), min(ys), max(ys)
    span_a, span_y = max(a1 - a0, 0.004), max(y1 - y0, 0.004)
    centre = (a0 + a1) / 2
    fr = [[round((v - centre) / span_a, 4), round((y - y0) / span_y - 0.5, 4)] for v, y in pts]
    if axis == "z":
        it.p("poly", centre, pos, span_a, thick, y0, span_y, color, axis="z", pts=fr, **kw)
    else:
        it.p("poly", pos, centre, thick, span_a, y0, span_y, color, axis="x", pts=fr, **kw)


def spread(lo: float, hi: float, gap: float) -> list[float]:
    """Evenly spaced positions strictly inside (lo, hi), no further apart than `gap`."""
    n = max(1, math.ceil((hi - lo) / gap) - 1)
    return [lo + (hi - lo) * (i + 1) / (n + 1) for i in range(n)]


# =========================================================================================== pets: dog beds


def dog_bed(size: str, W: float, D: float, bolster: bool) -> None:
    kind = "bolster" if bolster else "cushion"
    it = Item(f"dog_bed_{kind}_{size.lower()}", f"Dog bed, {kind}", (W, D, 0.2 if bolster else 0.13 + 0.02 * "SML".index(size)), "pets")
    H = it.H
    if bolster:
        rim = H
        base_h = 0.07
        rbox(it, 0, 0, W, D, 0.0, base_h, "#5c6670", 0.35)
        rbox(it, 0, 0, W - 0.2, D - 0.2, base_h * 0.6, base_h + 0.03, "#8fa0ad", 0.4)
        rbox(it, 0, -D / 2 + 0.09, W, 0.18, 0.0, rim, "#6b7782", 0.5)
        rbox(it, -W / 2 + 0.09, 0.06, 0.18, D - 0.12, 0.0, rim * 0.92, "#6b7782", 0.5)
        rbox(it, W / 2 - 0.09, 0.06, 0.18, D - 0.12, 0.0, rim * 0.92, "#6b7782", 0.5)
    else:
        rbox(it, 0, 0, W, D, 0.0, H, "#6d7a86", 0.45)
        rbox(it, 0, 0.0, W - 0.08, D - 0.08, H * 0.7, H * 0.3, "#8fa0ad", 0.4, top="#9fb0bd")
    reg(it, PETS, ROOMS_PET + ["bedroom"], ["dog bed", "dog", "pet bed", f"{kind} bed", "basket", "puppy"], "dog_bed", f"{size}, {kind}")
    it.symbol = [{"shape": "rect", "x": 0, "z": 0, "w": 1, "d": 1, "fill": True}]


def dog_beds() -> None:
    for size, w, d in (("S", 0.6, 0.45), ("M", 0.8, 0.6), ("L", 1.0, 0.7)):
        dog_bed(size, w, d, False)
    for size, w, d in (("S", 0.55, 0.45), ("M", 0.75, 0.55), ("L", 0.95, 0.7)):
        dog_bed(size, w, d, True)
    # a nicer name: add the size word to the readable name
    names = {"S": "small", "M": "medium", "L": "large"}
    for it in PETS:
        if it.id.startswith("dog_bed_"):
            kind, size = it.id.split("_")[2], it.id.split("_")[3].upper()
            it.name = f"Dog bed, {kind}, {names[size]}"


# =========================================================================================== pets: dog crates


def dog_crate(size: str, L: float, W: float, H: float, covered: bool) -> None:
    names = {"S": "small", "M": "medium", "L": "large"}
    it = Item(f"dog_crate_{'covered_' if covered else ''}{size.lower()}", f"Dog crate{' with cover' if covered else ''}, {names[size]}", (W, L, H), "pets")
    # W across, L deep (the crate's long side runs front to back)
    tray = 0.06
    it.box(0, 0, W, L, 0.0, tray, "#2a2d31")
    p = 0.014
    for sx in (-1, 1):
        for sz in (-1, 1):
            it.box(sx * (W / 2 - p / 2), sz * (L / 2 - p / 2), p, p, tray, H - tray, WIRE_METAL, fix="wd")
    # top frame
    it.box(0, L / 2 - p / 2, W, p, H - p, p, WIRE_METAL, fix="h")
    it.box(0, -L / 2 + p / 2, W, p, H - p, p, WIRE_METAL, fix="h")
    it.box(-W / 2 + p / 2, 0, p, L, H - p, p, WIRE_METAL, fix="h")
    it.box(W / 2 - p / 2, 0, p, L, H - p, p, WIRE_METAL, fix="h")
    gap = 0.11 if size != "S" else 0.1
    # the front: bars, a latch, the door's mid rail
    for x in spread(-W / 2, W / 2, gap):
        it.box(x, L / 2 - p / 2, 0.006, 0.006, tray, H - tray - p, WIRE)
    it.box(0, L / 2 - p / 2, W, 0.008, H * 0.5, 0.008, WIRE)
    it.box(W * 0.3, L / 2 + 0.0 - 0.013, 0.04, 0.01, H * 0.5 - 0.02, 0.05, "#c9ced3")
    if covered:
        # fabric cover over the back, both sides and the top; the front stays open (a flap rolls up over the door)
        c = "#3d4552"
        it.box(0, -L / 2 + 0.004, W, 0.008, tray, H - tray, c)
        it.box(-W / 2 + 0.004, 0, 0.008, L, tray, H - tray, c)
        it.box(W / 2 - 0.004, 0, 0.008, L, tray, H - tray, c)
        it.box(0, 0, W, L, H - 0.008, 0.008, c)
        it.box(0, L / 2 - 0.05, W, 0.04, H * 0.8, H * 0.2 - 0.008, c)
    else:
        for z in spread(-L / 2, L / 2, gap * 1.0):
            for sx in (-1, 1):
                it.box(sx * (W / 2 - p / 2), z, 0.006, 0.006, tray, H - tray - p, WIRE)
        for x in spread(-W / 2, W / 2, gap):
            it.box(x, -L / 2 + p / 2, 0.006, 0.006, tray, H - tray - p, WIRE)
        for z in spread(-L / 2, L / 2, 0.25):
            it.box(0, z, W - 0.03, 0.006, H - p / 2 - 0.004, 0.006, WIRE)
    reg(it, PETS, ROOMS_PET + ["bedroom"], ["dog crate", "dog cage", "puppy crate", "kennel", "pet crate", "covered crate" if covered else "wire crate", "training"], "dog_crate", f"{names[size].title()}{', covered' if covered else ''}")
    it.symbol = [{"shape": "rect", "x": 0, "z": 0, "w": 1, "d": 1, "fill": False}]


def dog_crates() -> None:
    for covered in (False, True):
        dog_crate("S", 0.61, 0.43, 0.48, covered)
        dog_crate("M", 0.91, 0.58, 0.64, covered)
        dog_crate("L", 1.07, 0.71, 0.77, covered)


# =========================================================================================== pets: gates


def gate(item_id: str, name: str, W: float, H: float, *, wood: bool, rooms: list[str], tags: list[str], family: str, variant: str, bar_gap: float, bottom: float) -> None:
    """A pressure-fit gate: a fixed panel on the left and a door that swings out on the right (door contact)."""
    D = 0.05
    it = Item(item_id, name, (W, D, H), "pets" if family.startswith("dog") else "kids")
    frame = WOOD if wood else "#e9ebee"
    barc = WOOD if wood else "#d4d7db"
    t = 0.035
    split = -W / 2 + W * 0.36  # the fixed panel's right edge
    # feet / posts: left and right
    it.box(-W / 2 + t / 2, 0, t, D, 0.0, H, frame, fix="wd")  # down to the floor (#611: it stood `bottom` above it)
    # fixed panel
    it.box(split, 0, t * 0.8, D * 0.8, bottom, H - bottom, frame)
    it.box((-W / 2 + split) / 2, 0, split + W / 2 - t, 0.025, bottom, 0.03, frame)
    it.box((-W / 2 + split) / 2, 0, split + W / 2 - t, 0.025, H - 0.03, 0.03, frame)
    for x in spread(-W / 2 + t, split - t * 0.4, bar_gap):
        it.box(x, 0, 0.012, 0.016, bottom + 0.03, H - bottom - 0.06, barc)
    # door
    dx0, dx1 = split + t * 0.4, W / 2 - t
    dw = dx1 - dx0
    door = {"slot": "door", "kind": "open", "hinge": "right", "amount": 100}
    it.box(W / 2 - t / 2, 0, t, D, 0.0, H, frame, fix="wd")
    it.box((dx0 + dx1) / 2, 0.005, dw, 0.025, bottom + 0.02, 0.03, frame, bind=dict(door))
    it.box((dx0 + dx1) / 2, 0.005, dw, 0.025, H - 0.05, 0.03, frame, bind=dict(door))
    for x in spread(dx0, dx1, bar_gap):
        it.box(x, 0.005, 0.012, 0.016, bottom + 0.05, H - bottom - 0.1, barc, bind=dict(door))
    it.box(dx0 + 0.015, 0.005, 0.03, 0.025, bottom + 0.02, H - bottom - 0.04, frame, bind=dict(door))
    it.box(dx1 - 0.015, 0.005, 0.03, 0.025, bottom + 0.02, H - bottom - 0.04, frame, bind=dict(door))
    it.box(dx0 + 0.03, 0.025, 0.04, 0.02, H * 0.55, 0.04, "#2b2d31", bind=dict(door))  # latch
    reg(it, KIDS if family != "dog_gate" else PETS, rooms, tags, family, variant, slots=[{"id": "door", "kind": "contact", "name": {"en": "Gate"}}])
    it.symbol = [{"shape": "rect", "x": 0, "z": 0, "w": 1, "d": 1, "fill": True}]


# =========================================================================================== pets: small animals


def dog_fountain() -> None:
    it = Item("dog_water_fountain", "Dog water fountain", (0.4, 0.34, 0.32), "pets")
    lathe(it, 0, 0.0, 0.34, 0, 0.1, "#cdd2d8", [[0.0, 0.0], [0.7, 0.0], [1, 0.9], [0.92, 1], [0.78, 0.35], [0.0, 0.3]])
    it.box(0, 0, 0.34, 0.28, 0.03, 0.03, "#9cc7e6", top="#b8dcf2")  # the water
    rbox(it, 0.0, -0.09, 0.18, 0.12, 0.0, 0.24, "#e9ebee", 0.3)
    rbox(it, 0.0, -0.05, 0.12, 0.08, 0.24, 0.08, "#e9ebee", 0.4)
    it.box(0, 0.0, 0.05, 0.12, 0.27, 0.025, "#e9ebee")  # the spout
    cylv(it, 0, 0.06, 0.04, 0.12, 0.15, "glass")  # a falling stream
    cylv(it, 0.0, -0.09, 0.07, 0.22, 0.04, "glass")
    it.box(0.12, -0.13, 0.04, 0.02, 0.04, 0.012, "#2f9e5b", glow=True)
    it.meta = {}
    reg(it, PETS, ROOMS_PET, ["dog bowl fountain", "water fountain", "pet fountain", "water bowl", "dog water", "drinking fountain", "dog", "automatic"], "pet_fountain", "Dog bowl", electric=True, watts=3)
    it.symbol = [{"shape": "circle", "x": 0, "z": 0.1, "r": 0.5}]
    it.symbol = []


def cat_fountain() -> None:
    it = Item("cat_water_fountain", "Cat and small dog water fountain", (0.2, 0.2, 0.2), "pets")
    lathe(it, 0, 0, 0.2, 0, 0.09, "#e9ebee", [[0.0, 0.0], [0.75, 0.0], [1, 0.8], [0.92, 1], [0.8, 0.4], [0.0, 0.35]])
    lathe(it, 0, 0, 0.12, 0.05, 0.11, "#e9ebee", [[0.0, 0.0], [0.9, 0.0], [0.7, 0.3], [0.5, 0.6], [0.5, 0.85], [0.2, 1], [0.0, 1]])
    cylv(it, 0, 0.0, 0.03, 0.15, 0.04, "glass")
    cylv(it, 0, 0, 0.11, 0.0, 0.012, "#cfd6dc")
    sph(it, 0.075, 0.07, 0.012, 0.03, "#2f9e5b", glow=True)
    reg(it, PETS, ROOMS_PET, ["water fountain", "cat fountain", "pet fountain", "cat water", "drinking fountain", "water bowl", "flower fountain", "automatic"], "pet_fountain", "Cat", electric=True, watts=2)
    it.symbol = [{"shape": "circle", "x": 0, "z": 0, "r": 0.5}]


def auto_feeder() -> None:
    it = Item("automatic_pet_feeder", "Automatic pet feeder", (0.25, 0.4, 0.4), "pets")
    rbox(it, 0, -0.02, 0.24, 0.26, 0.0, 0.14, "#e9ebee", 0.2)
    lathe(it, 0, 0.1, 0.17, 0.0, 0.05, "#c9ced3", [[0.0, 0.0], [0.8, 0.0], [1, 1], [0.88, 1], [0.72, 0.3], [0.0, 0.3]])
    cylv(it, 0, -0.07, 0.2, 0.14, 0.22, "glass", edges="faint")
    cylv(it, 0, -0.07, 0.17, 0.14, 0.11, "#d9a441")  # kibble
    cylv(it, 0, -0.07, 0.21, 0.36, 0.04, "#e9ebee")
    it.box(0, 0.115, 0.1, 0.012, 0.075, 0.04, "#1f2a36", glow=True)
    reg(it, PETS, ROOMS_PET, ["pet feeder", "automatic feeder", "timed feeder", "cat feeder", "dog feeder", "kibble", "hopper", "smart feeder"], "pet_feeder", "Hopper", electric=True, watts=4)
    it.symbol = [{"shape": "rect", "x": 0, "z": 0, "w": 1, "d": 1, "fill": True}]


def rabbit_hutch() -> None:
    it = Item("rabbit_hutch_run", "Rabbit hutch with run", (1.5, 1.5, 1.05), "pets")
    W = 1.5
    hz0, hz1 = -0.75, -0.15  # the hutch's depth range at the back
    hc = (hz0 + hz1) / 2
    for sx in (-1, 1):
        for sz in (hz0 + 0.04, hz1 - 0.04):
            it.box(sx * (W / 2 - 0.04), sz, 0.06, 0.06, 0.0, 0.45, WOOD, fix="wd")
    # hutch body: floor, back, ends, a mesh door and a solid door
    it.box(0, hc, W, 0.6, 0.45, 0.04, DARK_WOOD)
    it.box(0, hz0 + 0.015, W, 0.03, 0.49, 0.46, WOOD)
    for sx in (-1, 1):
        it.box(sx * (W / 2 - 0.015), hc, 0.03, 0.6, 0.49, 0.46, WOOD)
    it.box(0.3, hz1 - 0.015, 0.85, 0.02, 0.49, 0.46, "glass", edges="faint")
    it.box(0.3, hz1 - 0.012, 0.85, 0.03, 0.49, 0.03, WOOD)
    it.box(0.3, hz1 - 0.012, 0.85, 0.03, 0.92, 0.03, WOOD)
    it.box(-0.4, hz1 - 0.015, 0.6, 0.03, 0.49, 0.46, WOOD, edges="faint")  # sleeping box door
    it.box(-0.2, hz1, 0.03, 0.02, 0.7, 0.05, WIRE)
    it.p("loft", 0, hc, W, 0.6, 0.95, 0.1, FELT, tx=0.0, tz=hc - 0.1, tw=W, td=0.4)
    # ramp down to the run
    slab(it, 0.3, hz1 + 0.5, hz1, 0.02, 0.43, 0.22, "#a87a47")
    # the run: a wooden frame with mesh sides and roof, in front of the hutch
    rail = 0.04
    z0, z1 = hz1 + 0.04, 0.75
    zc = (z0 + z1) / 2
    for sx in (-1, 1):
        for z in (z0 + rail / 2, z1 - rail / 2):
            it.box(sx * (W / 2 - rail / 2), z, rail, rail, 0.0, 0.58, WOOD, fix="wd")
        it.box(sx * (W / 2 - rail / 2), zc, rail, z1 - z0, 0.0, rail, WOOD)
        it.box(sx * (W / 2 - rail / 2), zc, rail, z1 - z0, 0.58 - rail, rail, WOOD)
        it.box(sx * (W / 2 - 0.01), zc, 0.012, z1 - z0 - 0.08, rail, 0.5, "glass")
    it.box(0, z1 - rail / 2, W, rail, 0.0, rail, WOOD)
    it.box(0, z1 - rail / 2, W, rail, 0.58 - rail, rail, WOOD)
    it.box(0, z1 - 0.008, W - 0.08, 0.012, rail, 0.5, "glass", edges="faint")
    it.box(0, zc, W - 0.08, z1 - z0 - 0.04, 0.58, 0.012, "glass")
    it.box(-0.35, zc + 0.1, 0.38, 0.3, 0.0, 0.14, "#9b6b3c")  # a hide in the run
    it.box(0.4, zc + 0.15, 0.3, 0.22, 0.0, 0.03, "#6a8a45")  # a grass patch
    reg(it, PETS, ["garden", "conservatory", "utility", "summerhouse"], ["rabbit hutch", "rabbit run", "guinea pig hutch", "hutch", "rabbit", "outdoor pet", "small animal", "bunny"], "small_animal_home", "Hutch and run")
    it.symbol = [{"shape": "rect", "x": 0, "z": 0, "w": 1, "d": 1, "fill": False}]


def guinea_pig_cage() -> None:
    it = Item("guinea_pig_cage", "Guinea pig cage", (1.2, 0.6, 0.55), "pets")
    W, D = 1.2, 0.6
    rbox(it, 0, 0, W, D, 0.0, 0.2, "#e9ebee", 0.12)  # deep tray
    it.box(0, 0, W - 0.04, D - 0.04, 0.2, 0.005, "#d8c79a")
    it.box(0, 0, W - 0.04, D - 0.04, 0.2, 0.02, "#d8c79a")  # hay and bedding
    t = 0.012
    for sx in (-1, 1):
        it.box(sx * (W / 2 - t / 2), 0, t, D, 0.2, 0.33, WIRE)
    it.box(0, -D / 2 + t / 2, W, t, 0.2, 0.33, WIRE)
    for x in spread(-W / 2, W / 2, 0.15):
        it.box(x, D / 2 - t / 2, 0.006, 0.006, 0.2, 0.33, WIRE_METAL)
    it.box(0, D / 2 - t / 2, W, 0.008, 0.2, 0.008, WIRE_METAL)
    it.box(0, D / 2 - t / 2, W, 0.008, 0.52, 0.018, WIRE_METAL)
    for sx in (-1, 1):
        it.box(sx * (W / 2 - 0.006), 0, 0.012, D, 0.52, 0.018, WIRE_METAL)
    it.box(0, -D / 2 + 0.006, W, 0.012, 0.52, 0.018, WIRE_METAL)
    it.box(-0.2, 0, 0.5, 0.58, 0.54, 0.01, WIRE, edges="faint")  # the lid, left half
    it.box(0.4, 0.0, 0.4, 0.58, 0.54, 0.01, WIRE_METAL)
    # a house and a bowl, a bottle
    it.box(-0.35, -0.12, 0.28, 0.22, 0.22, 0.15, "#b98a55")
    it.p("loft", -0.35, -0.12, 0.3, 0.24, 0.37, 0.07, "#8d5a2b", tx=-0.35, tz=-0.12, tw=0.1, td=0.24)
    cylv(it, 0.25, 0.15, 0.13, 0.22, 0.045, "#c8573c")
    cylz(it, 0.5, -0.1, 0.14, 0.04, 0.36, "glass")
    reg(it, PETS, ["living", "kids", "bedroom", "utility", "conservatory"], ["guinea pig", "guinea pig cage", "small animal cage", "pet cage", "cavy", "rabbit cage", "indoor cage"], "small_animal_home", "Guinea pig cage")
    it.symbol = [{"shape": "rect", "x": 0, "z": 0, "w": 1, "d": 1, "fill": False}]


def chicken_coop() -> None:
    it = Item("chicken_coop_run", "Chicken coop with run", (2.4, 1.0, 1.4), "pets")
    W, D = 2.4, 1.0
    cx = -0.55  # the house is the left half
    for sx in (-1, 1):
        for sz in (-1, 1):
            it.box(cx + sx * 0.45, sz * 0.4, 0.06, 0.06, 0.0, 0.45, WOOD, fix="wd")
    it.box(cx, 0, 1.1, 0.95, 0.45, 0.04, DARK_WOOD)
    it.box(cx, -0.46, 1.1, 0.03, 0.49, 0.66, "#a8442f", edges="faint")
    it.box(cx, 0.46, 1.1, 0.03, 0.49, 0.66, "#a8442f", edges="faint")
    for sx in (-1, 1):
        it.box(cx + sx * 0.535, 0, 0.03, 0.95, 0.49, 0.66, "#a8442f")
    it.box(cx - 0.3, 0.475, 0.35, 0.01, 0.62, 0.26, "#f0e6cf")  # window panel
    it.box(cx + 0.2, 0.475, 0.2, 0.01, 0.49, 0.32, "#6a4a2e")  # pop hole door
    it.p("loft", cx, 0, 1.2, 1.1, 1.15, 0.24, FELT, tx=cx, tz=0.0, tw=1.2, td=0.2)
    # nest box on the left end
    it.box(cx - 0.55, 0.0, 0.2, 0.45, 0.62, 0.26, "#b98a55")
    it.p("loft", cx - 0.55, 0.0, 0.22, 0.5, 0.88, 0.06, FELT, tx=cx - 0.55 - 0.04, tz=0.0, tw=0.14, td=0.5)
    # ramp
    slab(it, cx + 0.2, 0.95, 0.5, 0.0, 0.47, 0.22, "#a87a47")
    # the run: low frame with mesh, on the right half
    rx0, rx1 = 0.0, W / 2
    rail = 0.04
    for x in (0.02 + 0.0, rx1 - 0.02):
        for z in (-D / 2 + 0.02, D / 2 - 0.02):
            it.box(x, z, rail, rail, 0.0, 0.95, WOOD, fix="wd")
    for z in (-D / 2 + 0.02, D / 2 - 0.02):
        it.box((rx0 + rx1) / 2, z, rx1 - rx0 - 0.02, rail, 0.0, rail, WOOD)
        it.box((rx0 + rx1) / 2, z, rx1 - rx0 - 0.02, rail, 0.91, rail, WOOD)
        it.box((rx0 + rx1) / 2, z, rx1 - rx0 - 0.04, 0.012, rail, 0.87, "glass", edges="faint")
    it.box(rx1 - 0.02, 0, rail, D - 0.04, 0.0, rail, WOOD)
    it.box(rx1 - 0.02, 0, rail, D - 0.04, 0.91, rail, WOOD)
    it.box(rx1 - 0.008, 0, 0.012, D - 0.04, rail, 0.87, "glass")
    it.box((rx0 + rx1) / 2, 0, rx1 - rx0 - 0.04, D - 0.04, 0.945, 0.01, "glass")  # roof mesh
    cylx(it, 0.55, -0.1, 0.8, 0.04, 0.5, "#8d5a2b")  # a perch
    it.box(0.5, 0.3, 0.45, 0.3, 0.0, 0.04, "#d8c79a")  # straw
    reg(it, PETS, ["garden", "summerhouse", "greenhouse"], ["chicken coop", "hen house", "chickens", "hens", "poultry", "chicken run", "coop", "outdoor pet"], "poultry_coop", "Coop and run")
    it.symbol = [{"shape": "rect", "x": 0, "z": 0, "w": 1, "d": 1, "fill": False}]


def bird_cage() -> None:
    it = Item("bird_cage_stand", "Bird cage on a stand", (0.55, 0.45, 1.4), "pets")
    W, D = 0.52, 0.42
    # stand: tripod base, pole
    for rot in (0, 60, 120):
        it.box(0, 0, 0.5, 0.045, 0.0, 0.03, "#2b2d31", rot=rot)
    cylv(it, 0, 0, 0.045, 0.03, 0.68, "#2b2d31")
    it.box(0, 0, 0.5, 0.4, 0.71, 0.025, "#2b2d31")
    # cage tray and frame
    it.box(0, 0, W, D, 0.735, 0.06, "#e9ebee", edges="faint")
    for sx in (-1, 1):
        for sz in (-1, 1):
            it.box(sx * (W / 2 - 0.01), sz * (D / 2 - 0.01), 0.02, 0.02, 0.795, 0.52, "#2b2d31")
    it.box(0, D / 2 - 0.01, W, 0.015, 1.3, 0.02, "#2b2d31")
    it.box(0, -D / 2 + 0.01, W, 0.015, 1.3, 0.02, "#2b2d31")
    for sx in (-1, 1):
        it.box(sx * (W / 2 - 0.01), 0, 0.015, D, 1.3, 0.02, "#2b2d31")
    for x in spread(-W / 2 + 0.02, W / 2 - 0.02, 0.055):
        it.box(x, D / 2 - 0.01, 0.006, 0.006, 0.795, 0.505, WIRE_METAL)
    for z in spread(-D / 2 + 0.02, D / 2 - 0.02, 0.07):
        for sx in (-1, 1):
            it.box(sx * (W / 2 - 0.01), z, 0.006, 0.006, 0.795, 0.505, WIRE_METAL)
    it.box(0, -D / 2 + 0.01, W - 0.04, 0.006, 0.8, 0.5, WIRE_METAL, edges="faint")
    # roof, ring handle
    it.p("loft", 0, 0, W, D, 1.32, 0.06, "#2b2d31", tx=0, tz=0, tw=0.2, td=0.16)
    cylv(it, 0, 0, 0.03, 1.38, 0.02, "#2b2d31")
    # perches (from side bars to side bars, #611: they stopped short of them), bowl, seed cup
    cylx(it, 0, -0.05, W - 0.02, 0.014, 1.0, WOOD)
    cylx(it, 0, 0.127, W - 0.02, 0.014, 1.14, WOOD)
    cylv(it, -0.16, 0.14, 0.07, 0.795, 0.04, "#c8573c")  # on the cage floor (#611: 2.5 cm above it)
    sph(it, 0.02, -0.05, 0.05, 1.014, "#f2c94c", dh=0.05)
    reg(it, PETS, ["living", "conservatory", "kids", "bedroom"], ["bird cage", "budgie", "parrot", "canary", "cockatiel", "aviary", "bird", "cage on stand"], "small_animal_home", "Bird cage")
    it.symbol = [{"shape": "circle", "x": 0, "z": 0, "r": 0.5}]


def hamster_cage() -> None:
    it = Item("hamster_cage", "Hamster cage", (0.6, 0.4, 0.4), "pets")
    W, D = 0.6, 0.4
    rbox(it, 0, 0, W, D, 0.0, 0.12, "#c9d6e2", 0.15, edges="faint")
    it.box(0, 0, W - 0.03, D - 0.03, 0.12, 0.025, "#d8c79a")
    t = 0.01
    for sx in (-1, 1):
        for sz in (-1, 1):
            it.box(sx * (W / 2 - t / 2), sz * (D / 2 - t / 2), t, t, 0.12, 0.26, WIRE)
    for x in spread(-W / 2, W / 2, 0.09):
        it.box(x, D / 2 - t / 2, 0.005, 0.005, 0.12, 0.26, WIRE_METAL)
        it.box(x, -D / 2 + t / 2, 0.005, 0.005, 0.12, 0.26, WIRE_METAL)
    for z in spread(-D / 2, D / 2, 0.09):
        for sx in (-1, 1):
            it.box(sx * (W / 2 - t / 2), z, 0.005, 0.005, 0.12, 0.26, WIRE_METAL)
    it.box(0, 0, W, D, 0.38, 0.012, WIRE)
    it.box(-0.12, -0.1, 0.22, 0.18, 0.22, 0.012, "#b98a55")  # a shelf
    cylx(it, 0.17, -0.05, 0.03, 0.2, 0.13, "#e8702a")
    cylx(it, 0.17, -0.05, 0.035, 0.015, 0.215, "#2b2d31")
    rbox(it, -0.2, -0.04, 0.16, 0.14, 0.145, 0.1, "#c8573c", 0.3)  # a house
    cylv(it, 0.15, 0.13, 0.07, 0.145, 0.03, "#c8573c")
    cylz(it, -0.27, 0.1, 0.1, 0.035, 0.28, "glass")
    reg(it, PETS, ["living", "kids", "bedroom", "playroom"], ["hamster cage", "hamster", "gerbil", "mouse cage", "small pet", "rodent", "wheel", "pet cage"], "small_animal_home", "Hamster cage")
    it.symbol = [{"shape": "rect", "x": 0, "z": 0, "w": 1, "d": 1, "fill": False}]


# =========================================================================================== pets: cats


def cat_window_perch() -> None:
    it = Item("cat_window_perch", "Cat window perch", (0.55, 0.28, 0.22), "pets")
    W, D = 0.55, 0.28
    rbox(it, 0, 0, W, D, 0.1, 0.03, "#6a4a2e", 0.2)
    rbox(it, 0, 0, W - 0.04, D - 0.04, 0.13, 0.05, "#9aa7b2", 0.4, top="#aab6c0")  # the cushion
    for sx in (-1, 1):
        poly(it, [(-D / 2 + 0.01, 0.1), (D / 2 - 0.01, 0.1), (-D / 2 + 0.01, 0.0)], sx * (W / 2 - 0.05), 0.02, "#2b2d31", axis="x")
    it.box(0, -D / 2 + 0.01, 0.1, 0.02, 0.0, 0.1, "#2b2d31")
    reg(it, PETS, ["living", "kids", "bedroom", "hall", "conservatory"], ["window perch", "cat perch", "cat window seat", "cat bed", "window seat", "sill", "cat hammock", "cat"], mount="wall", wall_y=0.8)
    it.symbol = [{"shape": "rect", "x": 0, "z": 0, "w": 1, "d": 1, "fill": True}]


def cat_wall_shelves() -> None:
    it = Item("cat_wall_shelves", "Cat wall shelves", (1.05, 0.28, 0.9), "pets")
    D = 0.28
    carpet = "#b8a07a"
    for x, y in ((-0.34, 0.0), (0.0, 0.3), (0.34, 0.6)):
        rbox(it, x, 0, 0.34, D, y, 0.035, WOOD, 0.1, top=carpet)
        it.box(x, -D / 2 + 0.01, 0.2, 0.02, y + 0.035, 0.06, "#2b2d31")  # wall bracket
    cylv(it, 0.17, 0.0, 0.075, 0.335, 0.265, "#c8b47a")  # sisal post between steps 2 and 3
    cylv(it, -0.17, 0.0, 0.075, 0.035, 0.265, "#c8b47a")  # sisal post between steps 1 and 2
    rbox(it, 0.34, 0.0, 0.3, 0.24, 0.635, 0.06, "#8a97a3", 0.5)  # a bed on the top step
    rbox(it, 0.34, -0.1, 0.3, 0.06, 0.635, 0.16, "#7d8a96", 0.5)
    reg(it, PETS, ["living", "kids", "bedroom", "hall", "playroom"], ["cat shelf", "cat wall shelves", "cat steps", "cat climbing wall", "wall steps", "cat furniture", "sisal", "cat"], mount="wall", wall_y=0.6)
    it.symbol = [{"shape": "rect", "x": 0, "z": 0, "w": 1, "d": 1, "fill": True}]


# =========================================================================================== nursery


def high_chair() -> None:
    it = Item("high_chair", "High chair", (0.55, 0.62, 0.92), "kids")
    W, D = 0.55, 0.62
    leg = 0.035
    # splayed legs: lofts whose top sits closer to the middle
    for sx in (-1, 1):
        it.p("loft", sx * 0.25, 0.25, leg, leg, 0.0, 0.5, WOOD, tx=sx * 0.2, tz=0.2, tw=leg, td=leg)
        it.p("loft", sx * 0.25, -0.27, leg, leg, 0.0, 0.5, WOOD, tx=sx * 0.2, tz=-0.2, tw=leg, td=leg)
    it.box(0, 0.22, 0.4, 0.025, 0.2, 0.025, WOOD)
    it.box(0, -0.23, 0.4, 0.025, 0.2, 0.025, WOOD)
    rbox(it, 0, 0, 0.4, 0.34, 0.47, 0.06, "#e8dfd0", 0.3)  # seat
    for sx in (-1, 1):
        it.box(sx * 0.2, 0.0, 0.03, 0.34, 0.5, 0.12, WOOD)  # arms
        it.box(sx * 0.2, 0.17, 0.03, 0.03, 0.5, 0.16, WOOD)
    it.p("loft", 0, -0.15, 0.4, 0.04, 0.52, 0.4, "#e8dfd0", tx=0, tz=-0.22, tw=0.4, td=0.04)  # back
    it.box(0, -0.2, 0.4, 0.04, 0.8, 0.04, WOOD)
    it.box(0.0, 0.24, 0.44, 0.03, 0.46, 0.03, WOOD)  # footrest bar front (leg rail)
    it.box(0, 0.16, 0.54, 0.3, 0.59, 0.03, "#f2f0ec", top="#ffffff")  # tray
    it.box(0, 0.3, 0.54, 0.02, 0.59, 0.05, "#f2f0ec")
    it.box(0, 0.02, 0.54, 0.02, 0.59, 0.05, "#f2f0ec")
    for sx in (-1, 1):
        it.box(sx * 0.27, 0.16, 0.02, 0.3, 0.59, 0.05, "#f2f0ec")
    reg(it, KIDS, ["kitchen", "dining", "kids", "living"], ["high chair", "highchair", "baby chair", "feeding chair", "weaning", "baby", "toddler", "tray"], )
    it.symbol = [{"shape": "rect", "x": 0, "z": 0, "w": 1, "d": 1, "fill": True}]


def changing_unit() -> None:
    it = Item("changing_unit_mat", "Baby changing unit with mat", (0.95, 0.65, 1.0), "kids")
    W, D = 0.95, 0.65
    it.box(0, 0, W, D, 0.0, 0.05, "#e9ebee", fix="h")  # plinth
    it.box(0, 0, W, D, 0.05, 0.8, "#f3f1ec", edges="faint")
    for i, y in enumerate((0.07, 0.31, 0.55)):
        it.box(0, D / 2 + 0.0 - 0.01, W - 0.04, 0.02, y, 0.22, "#ffffff", edges="faint")
        it.box(0, D / 2 + 0.0 - 0.0, 0.18, 0.02, y + 0.09, 0.025, "#8d6a4a")  # handle
    it.box(0, 0, W, D, 0.85, 0.04, "#f3f1ec")
    # raised sides and back: the changing tray
    it.box(0, -D / 2 + 0.02, W, 0.04, 0.89, 0.11, "#f3f1ec", edges="faint")
    for sx in (-1, 1):
        it.box(sx * (W / 2 - 0.02), 0, 0.04, D, 0.89, 0.11, "#f3f1ec", edges="faint")
    rbox(it, 0, 0.0, W - 0.1, D - 0.1, 0.89, 0.05, "#8fb8c9", 0.4, top="#a3c9d8")  # the mat
    rbox(it, 0, -D / 2 + 0.1, W - 0.12, 0.08, 0.89, 0.08, "#8fb8c9", 0.5)  # its raised head end
    reg(it, KIDS, ["kids", "bedroom", "nursery"], ["changing unit", "changing table", "nappy", "diaper", "baby changing", "changing mat", "nursery", "baby"], "changing_unit", "With mat")
    it.symbol = [{"shape": "rect", "x": 0, "z": 0, "w": 1, "d": 1, "fill": True}]


def nursing_chair() -> None:
    it = Item("nursing_glider_chair", "Nursing glider chair", (0.7, 0.85, 1.05), "kids")
    W, D = 0.7, 0.85
    # glider base: two curved runners (outline) and a plinth
    for sx in (-1, 1):
        poly(it, [(-0.38, 0.03), (-0.3, 0.0), (0.3, 0.0), (0.38, 0.03), (0.3, 0.05), (-0.3, 0.05)], sx * 0.3, 0.04, "#6a4a2e", axis="x")
    it.box(0, 0, 0.55, 0.45, 0.05, 0.05, "#6a4a2e")
    for sx in (-1, 1):
        it.box(sx * 0.3, 0.0, 0.05, 0.52, 0.05, 0.22, "#6a4a2e")  # arm supports
    rbox(it, 0, 0.0, 0.58, 0.6, 0.27, 0.16, "#a9b5b0", 0.3)  # seat cushion
    it.p("loft", 0, -0.28, 0.58, 0.18, 0.4, 0.62, "#a9b5b0", tx=0.0, tz=-0.36, tw=0.5, td=0.14)  # back
    for sx in (-1, 1):
        rbox(it, sx * (W / 2 - 0.06), -0.02, 0.12, 0.62, 0.27, 0.24, "#8e9b96", 0.4)  # armrests
    rbox(it, 0, -0.3, 0.46, 0.15, 0.65, 0.24, "#a9b5b0", 0.5)  # head pillow
    it.box(0, 0.38, 0.5, 0.06, 0.12, 0.12, "#6a4a2e")
    reg(it, KIDS, ["kids", "bedroom", "nursery", "living"], ["nursing chair", "glider", "gliding chair", "feeding chair", "rocking chair", "breastfeeding", "nursery", "baby"], "nursing_chair", "Glider")
    it.symbol = [{"shape": "rect", "x": 0, "z": 0, "w": 1, "d": 1, "fill": True}]


def baby_monitor() -> None:
    it = Item("baby_monitor_camera", "Baby monitor camera on a stand", (0.1, 0.1, 0.22), "kids")
    cylv(it, 0, 0, 0.1, 0.0, 0.015, "#e9ebee")
    cylv(it, 0, 0, 0.028, 0.015, 0.1, "#e9ebee")
    rbox(it, 0, 0.0, 0.08, 0.065, 0.115, 0.075, "#f3f1ec", 0.4)
    cylz(it, 0, 0.035, 0.012, 0.042, 0.13, "#1a1d22")  # the lens
    sph(it, 0.03, 0.034, 0.008, 0.172, "#ff5a4a", glow=True)  # a status light
    reg(it, KIDS, ["kids", "bedroom", "nursery"], ["baby monitor", "baby camera", "nursery camera", "camera", "video monitor", "baby", "nursery", "stand"], "baby_monitor_camera", "On a stand", electric=True, watts=3, mount="surface")
    it.symbol = [{"shape": "circle", "x": 0, "z": 0, "r": 0.5}]


def night_light() -> None:
    it = Item("night_light", "Baby night light", (0.12, 0.12, 0.17), "kids")
    cylv(it, 0, 0, 0.12, 0.0, 0.03, "#e9ebee")
    lathe(it, 0, 0, 0.11, 0.03, 0.14, "#ffd9a0", [[0.0, 0.0], [0.7, 0.0], [1.0, 0.3], [0.9, 0.7], [0.55, 0.95], [0.0, 1.0]], glow=True)
    reg(it, KIDS, ["kids", "bedroom", "nursery"], ["night light", "nightlight", "baby light", "lamp", "nursery", "baby", "bedside", "glow"], "night_light", "Table", mount="surface", light="table", electric=True, watts=2)
    it.symbol = [{"shape": "circle", "x": 0, "z": 0, "r": 0.5}]


def night_light_plug() -> None:
    it = Item("night_light_plug", "Plug-in night light", (0.07, 0.05, 0.1), "kids")
    it.box(0, -0.0, 0.07, 0.03, 0.0, 0.1, "#e9ebee", fix="h")
    rbox(it, 0, 0.0125, 0.055, 0.025, 0.015, 0.07, "#ffd9a0", 0.4, glow=True)
    reg(it, KIDS, ["kids", "bedroom", "nursery", "landing", "hall"], ["night light", "plug in night light", "socket light", "baby light", "nursery", "landing light", "sensor light", "glow"], "night_light", "Plug-in", mount="wall", wall_y=0.3, light="wall", electric=True, watts=1)
    it.symbol = [{"shape": "rect", "x": 0, "z": 0, "w": 1, "d": 1, "fill": True}]


def moses_basket() -> None:
    it = Item("moses_basket_stand", "Moses basket on a stand", (0.85, 0.45, 0.8), "kids")
    W, D = 0.85, 0.45
    # stand: two A-frame ends joined by a bar
    for sx in (-1, 1):
        it.p("loft", sx * 0.36, 0.17, 0.035, 0.035, 0.0, 0.52, WOOD, tx=sx * 0.34, tz=0.1, tw=0.035, td=0.035)
        it.p("loft", sx * 0.36, -0.17, 0.035, 0.035, 0.0, 0.52, WOOD, tx=sx * 0.34, tz=-0.1, tw=0.035, td=0.035)
        it.box(sx * 0.345, 0.0, 0.035, 0.22, 0.52, 0.03, WOOD)
        it.box(sx * 0.35, 0, 0.03, 0.3, 0.18, 0.025, WOOD)
    it.box(0, 0.0, 0.7, 0.03, 0.18, 0.03, WOOD)
    # the basket
    rbox(it, 0, 0, 0.8, 0.36, 0.55, 0.2, "#c8a36a", 0.35)
    rbox(it, 0, 0, 0.74, 0.3, 0.7, 0.04, "#f3f1ec", 0.4)  # mattress
    # handles on each end
    for sx in (-1, 1):
        it.box(sx * 0.405, 0.0, 0.025, 0.2, 0.66, 0.06, "#9a7a45")
    reg(it, KIDS, ["kids", "bedroom", "nursery"], ["moses basket", "bassinet", "baby basket", "crib", "newborn", "baby bed", "nursery", "baby"], "baby_bed", "Moses basket")
    it.symbol = [{"shape": "rect", "x": 0, "z": 0, "w": 1, "d": 1, "fill": True}]


def play_mat() -> None:
    it = Item("play_mat_arch", "Baby play mat with arch", (0.9, 0.8, 0.55), "kids")
    rbox(it, 0, 0, 0.9, 0.8, 0.0, 0.03, "#8fc4a8", 0.3, top="#a5d3bb")
    poly(it, ellipse_band(0.42, 0.52, 0.035), 0.0, 0.035, "#5a7fb5", axis="z")
    poly(it, ellipse_band(0.36, 0.5, 0.035), 0.0, 0.035, "#c8573c", axis="x")
    cylv(it, 0.0, 0.0, 0.005, 0.36, 0.16, "#8a8f96")
    sph(it, 0.0, 0.0, 0.07, 0.3, "#f2d06b")
    cylv(it, 0.2, 0.0, 0.005, 0.33, 0.1, "#8a8f96")
    sph(it, 0.2, 0.0, 0.06, 0.26, "#c8573c")
    cylv(it, -0.2, 0.0, 0.005, 0.33, 0.1, "#8a8f96")
    sph(it, -0.2, 0.0, 0.06, 0.26, "#8fb8c9")
    rbox(it, -0.25, 0.28, 0.14, 0.12, 0.03, 0.04, "#f2d06b", 0.4)  # a play ring
    rbox(it, 0.25, -0.26, 0.16, 0.1, 0.03, 0.05, "#c8573c", 0.4)  # a rattle rest
    reg(it, KIDS, ["kids", "bedroom", "nursery", "living", "playroom"], ["play mat", "baby gym", "activity gym", "play arch", "playmat", "baby", "nursery", "tummy time"], "baby_play", "Play mat with arch")
    it.symbol = [{"shape": "rect", "x": 0, "z": 0, "w": 1, "d": 1, "fill": True}]


def baby_bouncer() -> None:
    it = Item("baby_bouncer", "Baby bouncer", (0.46, 0.64, 0.5), "kids")
    W, D = 0.46, 0.64
    # wire frame: skids along z, with rear and front crossbars
    for sx in (-1, 1):
        cylz(it, sx * 0.2, 0.0, 0.6, 0.016, 0.0, WIRE_METAL)
        it.p("loft", sx * 0.2, 0.18, 0.016, 0.016, 0.0, 0.22, WIRE_METAL, tx=sx * 0.17, tz=0.14, tw=0.016, td=0.016)
        it.p("loft", sx * 0.2, -0.26, 0.016, 0.016, 0.0, 0.3, WIRE_METAL, tx=sx * 0.17, tz=-0.22, tw=0.016, td=0.016)
    cylx(it, 0, 0.28, 0.4, 0.016, 0.0, WIRE_METAL)
    cylx(it, 0, -0.28, 0.4, 0.016, 0.0, WIRE_METAL)
    # seat and back (the seat leans back)
    rbox(it, 0, 0.1, 0.36, 0.3, 0.22, 0.06, "#8fb8c9", 0.4)
    it.p("loft", 0, -0.08, 0.36, 0.08, 0.26, 0.2, "#8fb8c9", tx=0, tz=-0.2, tw=0.36, td=0.08)
    rbox(it, 0, -0.24, 0.34, 0.08, 0.4, 0.07, "#6b8fa3", 0.5)  # head rest
    # toy arch over the front
    for sx in (-1, 1):
        it.p("loft", sx * 0.17, 0.13, 0.014, 0.014, 0.28, 0.2, "#e9ebee", tx=sx * 0.14, tz=0.1, tw=0.014, td=0.014)
    cylx(it, 0, 0.1, 0.3, 0.016, 0.47, "#e9ebee")
    sph(it, 0.0, 0.1, 0.05, 0.41, "#f2d06b")
    sph(it, 0.1, 0.1, 0.045, 0.415, "#c8573c")
    sph(it, -0.1, 0.1, 0.045, 0.415, "#5a7fb5")
    reg(it, KIDS, ["kids", "bedroom", "nursery", "living"], ["baby bouncer", "bouncer", "baby rocker", "bouncy chair", "rocker", "baby seat", "baby", "nursery"], "baby_seat", "Bouncer")
    it.symbol = [{"shape": "rect", "x": 0, "z": 0, "w": 1, "d": 1, "fill": True}]


def pushchair() -> None:
    it = Item("pushchair", "Pushchair", (0.55, 0.9, 1.05), "kids")
    W, D = 0.55, 0.9
    # wheels: small front pair, big rear pair
    for sx in (-1, 1):
        cylx(it, sx * 0.255, 0.33, 0.04, 0.2, 0.0, "#1f2124")
        cylx(it, sx * 0.255, -0.33, 0.04, 0.26, 0.0, "#1f2124")
        cylz(it, sx * 0.2, 0.0, 0.6, 0.02, 0.18, "#2b2d31")  # chassis rail
        it.p("loft", sx * 0.22, 0.33, 0.02, 0.02, 0.1, 0.18, "#2b2d31", tx=sx * 0.2, tz=0.3, tw=0.02, td=0.02)
        it.p("loft", sx * 0.22, -0.33, 0.02, 0.02, 0.13, 0.12, "#2b2d31", tx=sx * 0.2, tz=-0.3, tw=0.02, td=0.02)
        # push handle bars rising to the back
        it.p("loft", sx * 0.2, -0.32, 0.025, 0.025, 0.28, 0.76, "#2b2d31", tx=sx * 0.2, tz=-0.42, tw=0.025, td=0.025)
    cylx(it, 0, -0.42, 0.42, 0.03, 1.02, "#1f2124")
    # seat, back (leaning), footrest, bumper
    rbox(it, 0, 0.0, 0.38, 0.32, 0.4, 0.07, "#4a5560", 0.4)
    it.p("loft", 0, -0.2, 0.38, 0.06, 0.44, 0.5, "#4a5560", tx=0, tz=-0.32, tw=0.38, td=0.06)
    it.box(0, 0.24, 0.36, 0.2, 0.28, 0.025, "#4a5560")
    cylx(it, 0, 0.32, 0.4, 0.02, 0.5, "#2b2d31")
    # the hood
    it.p("loft", 0, -0.28, 0.4, 0.2, 0.8, 0.14, "#3a4450", tx=0, tz=-0.0, tw=0.4, td=0.2)
    reg(it, KIDS, ["hall", "porch", "kids", "bedroom", "nursery", "carport"], ["pushchair", "stroller", "buggy", "pram", "baby", "toddler", "travel", "nursery"], "pram", "Pushchair")
    it.symbol = [{"shape": "rect", "x": 0, "z": 0, "w": 1, "d": 1, "fill": True}]


def pram() -> None:
    it = Item("pram_carrycot", "Pram with carrycot", (0.6, 1.05, 1.05), "kids")
    W, D = 0.6, 1.05
    for sx in (-1, 1):
        cylx(it, sx * 0.275, 0.35, 0.04, 0.3, 0.0, "#1f2124")
        cylx(it, sx * 0.275, -0.32, 0.04, 0.3, 0.0, "#1f2124")
        cylz(it, sx * 0.2, 0.01, 0.7, 0.025, 0.28, "#b9bdc2")  # chassis rail
        it.p("loft", sx * 0.2, 0.35, 0.02, 0.02, 0.15, 0.15, "#b9bdc2", tx=sx * 0.2, tz=0.35, tw=0.02, td=0.02)
        it.p("loft", sx * 0.2, -0.32, 0.02, 0.02, 0.15, 0.15, "#b9bdc2", tx=sx * 0.2, tz=-0.32, tw=0.02, td=0.02)
        it.p("loft", sx * 0.2, -0.38, 0.025, 0.025, 0.4, 0.65, "#b9bdc2", tx=sx * 0.2, tz=-0.5, tw=0.025, td=0.025)
    cylx(it, 0, -0.5, 0.44, 0.03, 1.03, "#1f2124")
    # carrycot body
    rbox(it, 0, 0.02, 0.5, 0.92, 0.38, 0.25, "#3f5a78", 0.25)
    rbox(it, 0, 0.02, 0.44, 0.86, 0.6, 0.04, "#f3f1ec", 0.4)  # mattress / apron edge
    it.p("loft", 0, -0.28, 0.5, 0.36, 0.62, 0.34, "#3f5a78", tx=0, tz=-0.34, tw=0.46, td=0.14)  # hood
    reg(it, KIDS, ["hall", "porch", "kids", "bedroom", "nursery", "carport"], ["pram", "carrycot", "baby carriage", "coach built pram", "newborn", "baby", "pushchair", "nursery"], "pram", "Pram")
    it.symbol = [{"shape": "rect", "x": 0, "z": 0, "w": 1, "d": 1, "fill": True}]


def build() -> None:
    dog_beds()
    dog_crates()
    gate("dog_gate", "Dog gate", 0.84, 0.76, wood=True, rooms=["hall", "kitchen", "utility", "landing", "living"], tags=["dog gate", "pet gate", "puppy gate", "barrier", "pressure fit", "door gate", "pet barrier"], family="dog_gate", variant="Pressure fit", bar_gap=0.085, bottom=0.04)
    gate("stair_gate", "Baby stair gate", 0.8, 0.76, wood=False, rooms=["landing", "hall", "kitchen", "kids", "nursery"], tags=["stair gate", "baby gate", "safety gate", "child gate", "toddler", "pressure fit", "door gate", "baby"], family="stair_gate", variant="Pressure fit", bar_gap=0.06, bottom=0.03)
    dog_fountain()
    cat_fountain()
    auto_feeder()
    rabbit_hutch()
    guinea_pig_cage()
    chicken_coop()
    bird_cage()
    hamster_cage()
    cat_window_perch()
    cat_wall_shelves()
    high_chair()
    changing_unit()
    nursing_chair()
    baby_monitor()
    night_light()
    night_light_plug()
    moses_basket()
    play_mat()
    baby_bouncer()
    pushchair()
    pram()


def main() -> None:
    build()
    for it in PETS + KIDS:
        it.meta.setdefault("room", [])
    add_items("amluto.household", PETS, 8, REVIEW_NOTE)  # 6 was #603's, 7 #607's, 8 the #611 review
    add_items("amluto.bedroom", KIDS, 8, "Release 8: the stair gate's posts down to the floor (#611).")  # 6 was #603's, 7 #610's


if __name__ == "__main__":
    main()
