"""Generate the garden and outdoor play round of amluto.outdoor (#630): our own designs, true UK sizes.

    python tools/gen_garden26.py

Writes only its own item files (by id) into the section folders `outdoor/`, `kids/` and `sport/` of the bundled pack
amluto.outdoor and leaves the rest of the pack (and other agents' items) alone; it does not touch pack.json.

Garden furniture: a rattan corner sofa set with its coffee table, a round 6-seat dining set with a parasol hole, a
reclining aluminium sun lounger and an acacia one with its cushion, a striped folding deck chair, a 570 litre cushion
box whose lid opens with a contact, and two more lean-over parasols (round 3.5 m, rectangular 4 x 3 m) with LED ribs
that glow with a light or a plug.

Garden buildings: a garden office (glazed front, door on a contact, soffit and ceiling lights, an air conditioner
that glows while its climate entity heats or cools), a log cabin (double doors, lit windows and lantern), an apex and a
corner summerhouse (lights), a 10 x 8 ft apex shed with double doors, a metal shed with sliding doors, a plastic shed,
and a lean-to greenhouse with a sliding door and a roof vent.

Play and sport: a climbing frame with two swings and a slide, a wooden playhouse; football goals (6 x 4 and 8 x 4 ft),
a portable basketball hoop (rim at 3.05 m) and a swingball.

Wildlife and the rest: a slatted and a dalek compost bin, a bird table, a bird feeding station, a nest box with a
camera (links a camera entity), and decking platforms with a step and deck lights (timber and composite, 3 sizes).
"""

from __future__ import annotations

import math

import gen_outdoor_living as gol
from gen_outdoor_living import arc, bar
from pack_builder import BUNDLED, Item, dump_item

PACK = "amluto.outdoor"
BAD = gol.BAD
ITEMS: list[tuple[str, Item]] = []

# colours
PINE = "#b48a5a"
PINE_DARK = "#8b6440"
TREATED = "#a3875c"
ACACIA = "#9a6a3c"
CEDAR = "#a5683f"
RATTAN = "#5b5048"
RATTAN_DARK = "#463d36"
CUSHION = "#cfc8ba"
ANTHRACITE = "#3a3f44"
CHARCOAL = "#2b2e32"
ALU = "#c4c8cc"
ALU_DARK = "#8e959c"
BLACK = "#1b1d20"
WHITE = "#f2f2ef"
CREAM = "#efe8d8"
FELT = "#3b3f45"
SAGE = "#8fa58b"
GREEN = "#2f9e44"
LED = "#ffe2a6"
WARM = "#ffd9a0"
GLASS = "glass"

GARDEN = ["garden", "terrace"]


class G(gol.L):
    """gol.L (refuses parts outside the box) that also checks parts turned with `rot` by their turned footprint."""

    def p(self, shape, cx, cz, w, d, y, h, color, **kw):  # type: ignore[override]
        r = kw.get("rot")
        if not r:
            return super().p(shape, cx, cz, w, d, y, h, color, **kw)
        a = math.radians(r)
        ew = abs(w * math.cos(a)) + abs(d * math.sin(a))
        ed = abs(w * math.sin(a)) + abs(d * math.cos(a))
        eps = 0.003
        if abs(cx) + ew / 2 > self.W / 2 + eps or abs(cz) + ed / 2 > self.D / 2 + eps or y < -eps or y + h > self.H + eps:
            BAD.append(f"{self.id}: turned {shape} at x={cx:.3f} z={cz:.3f} leaves the box")
        Item.p(self, shape, cx, cz, w, d, y, h, color, **kw)

    def turned(self, shape, ox, oz, a_deg, u, v, w, d, y, h, color, **kw):
        """A part placed in a frame turned by `a_deg` about (ox, oz): (u, v) is its centre across and in depth there."""
        a = math.radians(a_deg)
        cx = ox + u * math.cos(a) - v * math.sin(a)
        cz = oz + u * math.sin(a) + v * math.cos(a)
        if a_deg % 360 == 0:
            self.p(shape, cx, cz, w, d, y, h, color, **kw)
        else:
            self.p(shape, cx, cz, w, d, y, h, color, rot=round(a_deg, 2), **kw)

    def rib(self, x0, z0, y0, x1, z1, y1, t, color, **kw):
        """A slanted bar from a low point to a high point (a loft whose top is moved), `t` thick."""
        self.p("loft", x0, z0, t, t, y0, y1 - y0, color, tx=x1, tz=z1, tw=t, td=t, **kw)


def band(pts: list[tuple[float, float]], t: float) -> list[tuple[float, float]]:
    """A polyline made into an outline `t` thick (a canvas sling, a slide's bed)."""
    up, down = [], []
    n = len(pts)
    for i, (a, c) in enumerate(pts):
        pa, pc = pts[max(i - 1, 0)]
        na, nc = pts[min(i + 1, n - 1)]
        da, dc = na - pa, nc - pc
        ln = math.hypot(da, dc) or 1
        oa, oc = -dc / ln * t / 2, da / ln * t / 2
        up.append((a + oa, c + oc))
        down.append((a - oa, c - oc))
    return up + down[::-1]


def bezier(p0, p1, p2, steps: int) -> list[tuple[float, float]]:
    return [((1 - s) ** 2 * p0[0] + 2 * (1 - s) * s * p1[0] + s * s * p2[0], (1 - s) ** 2 * p0[1] + 2 * (1 - s) * s * p1[1] + s * s * p2[1]) for s in (i / steps for i in range(steps + 1))]


def chevron(half: float, eave: float, ridge: float, thick: float, over: float = 0.0) -> list[tuple[float, float]]:
    """A pitched roof's cross-section: from eave to ridge and down again, `thick` deep, reaching `over` past `half`."""
    slope = (ridge - eave) / half
    e = eave - slope * over
    o = half + over
    return [(-o, e), (0, ridge), (o, e), (o, e + thick), (0, ridge + thick), (-o, e + thick)]


def add(folder: str, it: G, rooms: list[str], tags: list[str], family: str | None = None, variant: str | None = None, **extra) -> G:
    meta: dict = {"group": folder, "room": rooms, "tags": [t for t in tags if len(t) <= 30][:12]}
    if family:
        meta["family"] = family
    if variant:
        meta["variant"] = {"en": variant}
    meta.update(extra)
    it.meta = meta
    it.group = folder
    ITEMS.append((folder, it))
    return it


LIGHTS = {"id": "lights", "kind": "glow", "name": {"en": "Lights"}}

# ------------------------------------------------------------------------------------------------- garden furniture


def rattan_corner_set() -> None:
    it = G("rattan_corner_sofa_set", "Rattan corner sofa set with coffee table", (2.05, 2.05, 0.78), "outdoor")
    W, D = it.W, it.D
    sd, bk = 0.72, 0.14  # seat depth, back thickness
    x0, z0 = -W / 2, -D / 2
    for fx, fz in ((x0 + 0.05, z0 + 0.05), (W / 2 - 0.05, z0 + 0.05), (W / 2 - 0.05, z0 + sd - 0.05), (x0 + 0.05, D / 2 - 0.05), (x0 + sd - 0.05, D / 2 - 0.05), (x0 + sd - 0.05, z0 + sd - 0.05)):
        it.box(fx, fz, 0.05, 0.05, 0.0, 0.04, BLACK)  # feet
    it.box(0, z0 + sd / 2, W, sd, 0.04, 0.32, RATTAN)  # back run base
    it.box(x0 + sd / 2, (z0 + sd + D / 2) / 2, sd, D - sd, 0.04, 0.32, RATTAN)  # left run base
    it.box(0, z0 + bk / 2, W, bk, 0.36, 0.40, RATTAN)  # backrest along the back
    it.box(x0 + bk / 2, bk / 2, bk, D - bk, 0.36, 0.40, RATTAN)  # backrest along the left
    it.box(W / 2 - 0.07, z0 + bk + (sd - bk) / 2, 0.14, sd - bk, 0.36, 0.26, RATTAN)  # right arm
    it.box(x0 + bk + (sd - bk) / 2, D / 2 - 0.07, sd - bk, 0.14, 0.36, 0.26, RATTAN)  # front arm of the left run
    for y in (0.15, 0.27):  # the weave's bands on the fronts
        it.box((x0 + sd + W / 2) / 2, z0 + sd + 0.002, W / 2 - x0 - sd, 0.004, y, 0.012, RATTAN_DARK)
        it.box(x0 + sd + 0.002, (z0 + sd + D / 2 - 0.0) / 2, 0.004, D / 2 - z0 - sd, y, 0.012, RATTAN_DARK)
    # seat cushions: the corner, two along the back run, two along the left run
    inner = x0 + bk
    run = (W / 2 - 0.14) - (x0 + sd)
    seats = [(inner + (sd - bk) / 2, z0 + bk + (sd - bk) / 2, sd - bk, sd - bk)]
    seats += [(x0 + sd + run * (k + 0.5) / 2, z0 + bk + (sd - bk) / 2, run / 2 - 0.01, sd - bk) for k in range(2)]
    seats += [(inner + (sd - bk) / 2, z0 + sd + run * (k + 0.5) / 2, sd - bk, run / 2 - 0.01) for k in range(2)]
    for cx, cz, w, d in seats:
        it.rbox(cx, cz, w, d, 0.36, 0.13, CUSHION, r=0.3, finish="cushion")
    # back cushions against the backrests
    for cx, w in ((inner + (sd - bk) / 2, sd - bk), *((x0 + sd + run * (k + 0.5) / 2, run / 2 - 0.02) for k in range(2))):
        it.rbox(cx, z0 + bk + 0.08, w, 0.16, 0.49, 0.27, CUSHION, r=0.35, finish="cushion")
    for k in range(2):
        it.rbox(inner + 0.08, z0 + sd + run * (k + 0.5) / 2, 0.16, run / 2 - 0.02, 0.49, 0.27, CUSHION, r=0.35, finish="cushion")
    # scatter cushions against the back cushions
    for cx, col in ((0.05, "#2f5d6b"), (0.65, "#c8a24a")):
        it.rbox(cx, z0 + bk + 0.2, 0.4, 0.12, 0.46, 0.3, col, r=0.45)
    it.rbox(inner + 0.2, 0.5, 0.12, 0.4, 0.46, 0.3, "#2f5d6b", r=0.45)
    # the coffee table: a woven base under a glass top
    tx, tz = 0.42, 0.42
    it.box(tx, tz, 0.86, 0.56, 0.0, 0.36, RATTAN)
    it.box(tx, tz, 0.9, 0.6, 0.36, 0.012, GLASS)
    it.symbol = [
        {"shape": "rect", "x": 0, "z": round((z0 + sd / 2) / D, 4), "w": 1, "d": round(sd / D, 4), "fill": True},
        {"shape": "rect", "x": round((x0 + sd / 2) / W, 4), "z": round(sd / 2 / D, 4), "w": round(sd / W, 4), "d": round((D - sd) / D, 4), "fill": True},
        {"shape": "rect", "x": round(tx / W, 4), "z": round(tz / D, 4), "w": round(0.9 / W, 4), "d": round(0.6 / D, 4)},
    ]
    add("outdoor", it, [*GARDEN, "conservatory"], ["rattan", "corner sofa", "garden sofa", "lounge set", "garden furniture", "patio set", "outdoor sofa", "coffee table", "5 seater", "cushions"],
        "garden_lounge_set", "Rattan corner sofa set")


def patio_round_6() -> None:
    it = G("patio_set_round_6", "Patio table and chairs", (2.6, 2.6, 0.92), "outdoor")
    frame = "#4a4f55"
    # the table: a 150 cm round top with the parasol hole in its middle, four legs on a cross
    it.post(0, 0, 1.5, 0.71, 0.03, ACACIA, finish="wood")
    it.post(0, 0, 0.055, 0.737, 0.006, BLACK)  # parasol hole
    it.post(0, 0, 0.06, 0.3, 0.41, frame)  # parasol sleeve
    for a in (45, 135, 225, 315):
        r = math.radians(a)
        it.post(0.5 * math.cos(r), 0.5 * math.sin(r), 0.04, 0.0, 0.71, frame)
    for a in (45, -45):
        it.p("box", 0, 0, 1.42, 0.03, 0.3, 0.03, frame, rot=a)
    # six chairs round it, each facing the middle
    R = 1.0
    for k in range(6):
        a = 60 * k
        ox, oz = R * math.sin(math.radians(a)) * -1, -R * math.cos(math.radians(a))
        # the frame (u across the chair, v towards the table): seat, back, four legs
        it.turned("rbox", ox, oz, -a, 0, 0.02, 0.48, 0.46, 0.43, 0.06, "#3d4247", round=0.25, finish="fabric")
        it.turned("box", ox, oz, -a, 0, -0.22, 0.46, 0.035, 0.48, 0.42, "#3d4247", finish="fabric")
        for u, v, h in ((-0.22, 0.2, 0.43), (0.22, 0.2, 0.43), (-0.22, -0.22, 0.9), (0.22, -0.22, 0.9)):
            it.turned("box", ox, oz, -a, u, v, 0.03, 0.03, 0.0, h, frame)
    it.symbol = [{"shape": "circle", "x": 0, "z": 0, "r": round(0.75 / 2.6, 4)}] + [
        {"shape": "rect", "x": round(-math.sin(math.radians(60 * k)) * R / 2.6, 4), "z": round(-math.cos(math.radians(60 * k)) * R / 2.6, 4), "w": round(0.46 / 2.6, 4), "d": round(0.46 / 2.6, 4)} for k in range(6)
    ]
    add("outdoor", it, GARDEN, ["patio set", "garden furniture", "outdoor dining", "table and chairs", "6 seater", "round table", "parasol hole", "dining set", "alfresco"],
        "patio_set", "Round, 6 chairs")


def lounger_aluminium() -> None:
    it = G("sun_lounger_aluminium", "Sun lounger", (0.66, 1.95, 0.9), "outdoor")
    frame, sling = "#b9bec4", "#4b5157"
    for sx in (-1, 1):
        x = sx * 0.3
        it.cylz(x, 0.02, 1.86, 0.035, 0.3, frame)  # side rail
        it.poly("x", bar((-0.83, 0.07), (-0.78, 0.3), 0.035), x, 0.03, frame)  # head leg
        it.cylx(sx * 0.315, -0.84, 0.03, 0.13, 0.065, BLACK)  # wheel
        it.poly("x", bar((0.86, 0.02), (0.8, 0.3), 0.035), x, 0.03, frame)  # foot leg
        it.poly("x", bar((-0.2, 0.33), (-0.74, 0.84), 0.035), sx * 0.29, 0.03, frame)  # backrest frame, raised
        it.poly("x", bar((-0.62, 0.3), (-0.5, 0.6), 0.025), sx * 0.27, 0.02, frame)  # backrest prop
    it.box(0, 0.37, 0.56, 1.12, 0.305, 0.012, sling, finish="fabric")  # seat and leg sling
    it.poly("x", bar((-0.21, 0.335), (-0.73, 0.83), 0.012), 0, 0.56, sling, finish="fabric")  # back sling
    it.poly("x", bar((-0.62, 0.74), (-0.71, 0.82), 0.07), 0, 0.4, CUSHION, finish="cushion")  # head pillow
    it.rect_symbol(False)
    add("outdoor", it, [*GARDEN, "balcony"], ["sun lounger", "lounger", "sunbed", "recliner", "pool lounger", "reclining", "aluminium", "textilene", "wheels", "garden furniture"],
        "sun_lounger", "Aluminium, reclining")


def lounger_acacia() -> None:
    it = G("sun_lounger_acacia_cushion", "Sun lounger", (0.7, 2.0, 0.95), "outdoor")
    for sx in (-1, 1):
        x = sx * 0.32
        it.box(x, 0.02, 0.04, 1.94, 0.2, 0.12, ACACIA, finish="wood")  # side board
        it.box(x, 0.85, 0.05, 0.05, 0.0, 0.2, ACACIA, finish="wood")  # foot leg
        it.cylx(sx * 0.33, -0.86, 0.035, 0.16, 0.08, "#3a3a38")  # wheel at the head
        it.poly("x", bar((-0.2, 0.33), (-0.7, 0.88), 0.04), sx * 0.3, 0.035, ACACIA, finish="wood")  # backrest side
    for k in range(4):
        it.box(0, 0.05 + 0.26 * k, 0.6, 0.08, 0.3, 0.02, ACACIA, finish="wood")  # seat slats (under the cushion)
    it.rbox(0, 0.38, 0.58, 1.12, 0.32, 0.07, CUSHION, r=0.35, finish="cushion")
    it.poly("x", band([(-0.22, 0.38), (-0.71, 0.91)], 0.07), 0, 0.58, CUSHION, finish="cushion")  # back cushion
    it.poly("x", bar((-0.2, 0.31), (-0.68, 0.84), 0.025), 0, 0.6, ACACIA, finish="wood")  # back slats
    it.rect_symbol(False)
    add("outdoor", it, GARDEN, ["sun lounger", "lounger", "sunbed", "recliner", "acacia", "wooden lounger", "cushion", "reclining", "wheels", "garden furniture"],
        "sun_lounger", "Acacia, with cushion")


def deck_chair() -> None:
    it = G("deck_chair_striped", "Deck chair, folding", (0.6, 1.0, 0.88), "outdoor")
    beech = "#c49a64"
    for sx in (-1, 1):
        it.poly("x", bar((0.16, 0.015), (-0.42, 0.85), 0.03), sx * 0.28, 0.022, beech, finish="wood")  # back frame, outer
        it.poly("x", bar((-0.46, 0.02), (0.46, 0.42), 0.03), sx * 0.245, 0.022, beech, finish="wood")  # leg frame, inner
        it.poly("x", bar((-0.12, 0.03), (-0.24, 0.5), 0.025), sx * 0.215, 0.02, beech, finish="wood")  # rest bar in its notch
    it.cylx(0, -0.42, 0.6, 0.03, 0.85, beech, finish="wood")  # top rail
    it.cylx(0, 0.455, 0.51, 0.03, 0.42, beech, finish="wood")  # front rail
    it.cylx(0, 0.15, 0.6, 0.025, 0.02, beech, finish="wood")  # front foot rail
    it.cylx(0, -0.455, 0.51, 0.025, 0.02, beech, finish="wood")  # back foot rail
    # the canvas: hung from the top rail, sagging into a seat, over the front rail
    sling = band(bezier((-0.41, 0.84), (0.1, 0.05), (0.44, 0.43), 9), 0.008)
    stripes = ["#2f5d8a", "#f2efe6", "#c8423a", "#f2efe6", "#2f5d8a"]
    for k, c in enumerate(stripes):
        it.poly("x", sling, -0.2 + 0.1 * k, 0.1, c)
    add("outdoor", it, [*GARDEN, "balcony"], ["deck chair", "deckchair", "folding chair", "beach chair", "striped", "canvas", "sling chair", "seaside", "garden chair"],
        "deck_chair", "Striped canvas")


def cushion_box() -> None:
    it = G("garden_storage_box_570", "Garden storage box, 570 litres", (1.45, 0.72, 0.78), "outdoor")
    W, D = it.W, it.D
    body, groove = "#6b5d4f", "#4d4238"
    t = 0.03
    it.box(0, 0, W, D, 0.0, 0.03, body)  # floor
    it.box(0, D / 2 - t / 2 - 0.004, W, t, 0.0, 0.68, body)  # front
    it.box(0, -D / 2 + t / 2, W, t, 0.0, 0.68, body)  # back
    for sx in (-1, 1):
        it.box(sx * (W / 2 - t / 2), 0, t, D - 0.01, 0.0, 0.68, body)  # sides
        it.box(sx * (W / 2 - 0.004), 0, 0.008, 0.2, 0.5, 0.05, BLACK)  # handles
    for y in (0.17, 0.34, 0.51):
        it.box(0, D / 2 - 0.002, W - 0.06, 0.004, y, 0.006, groove)  # plank grooves on the front
    for k in range(2):
        it.rbox(-0.3 + 0.62 * k, 0, 0.58, 0.6, 0.03, 0.12, CUSHION, r=0.35, finish="cushion")  # cushions stored inside
    it.rbox(0.1, 0, 0.58, 0.6, 0.15, 0.12, "#2f5d6b", r=0.35)
    lid = {"slot": "lid", "kind": "open", "hinge": "back", "amount": 85}
    it.rbox(0, 0, W, D, 0.68, 0.1, body, r=0.25, bind=lid)
    it.box(0, D / 2 - 0.02, 0.3, 0.02, 0.7, 0.04, groove, bind=lid)  # lid grip
    it.rect_symbol(True)
    add("outdoor", it, [*GARDEN, "balcony"], ["cushion box", "deck box", "storage box", "garden storage", "outdoor storage", "570 litres", "wood effect", "lid", "seat box"],
        "garden_storage_box", "570 litres", slots=[{"id": "lid", "kind": "contact", "name": {"en": "Lid"}}])


def parasol_round() -> None:
    it = G("parasol_cantilever_3_5m_led", "Lean-over parasol", (4.2, 3.5, 2.75), "outdoor")
    W, D = it.W, it.D
    cx = W / 2 - 1.75  # canopy middle
    bx = -W / 2 + 0.5  # base middle
    _parasol_base(it, bx)
    it.post(bx, 0, 0.07, 0.06, 2.5, ANTHRACITE)  # pole
    it.box(bx + 0.05, 0, 0.06, 0.1, 1.15, 0.14, BLACK)  # crank
    it.poly("z", bar((bx, 2.5), (bx + 0.35, 2.7), 0.06), 0, 0.06, ANTHRACITE)  # arm, curving over
    it.box((bx + 0.33 + cx) / 2, 0, cx - bx - 0.3, 0.06, 2.67, 0.06, ANTHRACITE)
    it.post(cx, 0, 0.04, 2.45, 0.23, ANTHRACITE)  # hanger
    it.lathe(cx, 0, 3.5, 3.5, 2.15, 0.52, "#c9c0ae", profile=[[1, 0], [1, 0.1], [0.55, 0.62], [0.08, 0.95], [0, 1]], finish="fabric")
    glow = {"slot": "lights", "kind": "glow"}
    for k in range(8):
        a = math.radians(22.5 + 45 * k)
        ux, uz = math.cos(a), math.sin(a)
        it.rib(cx + 1.7 * ux, 1.7 * uz, 2.15, cx + 0.08 * ux, 0.08 * uz, 2.62, 0.02, ANTHRACITE)  # rib
        it.rib(cx + 1.5 * ux, 1.5 * uz, 2.17, cx + 0.3 * ux, 0.3 * uz, 2.52, 0.014, LED, bind=glow)  # LED strip under it
    it.symbol = [{"shape": "circle", "x": round(cx / W, 4), "z": 0, "r": 0.5}, {"shape": "rect", "x": round(bx / W, 4), "z": 0, "w": round(1.0 / W, 4), "d": round(1.0 / D, 4)}]
    add("outdoor", it, ["garden", "terrace"], ["parasol", "cantilever parasol", "banana parasol", "umbrella", "LED parasol", "lights", "shade", "patio", "round", "3.5 m"],
        "parasol", "Round, 3.5 m, LED", electric=True, slots=[LIGHTS])


def parasol_rect() -> None:
    it = G("parasol_cantilever_4x3_led", "Lean-over parasol", (4.75, 3.0, 2.75), "outdoor")
    W, D = it.W, it.D
    cx = W / 2 - 2.0
    bx = -W / 2 + 0.5
    _parasol_base(it, bx)
    it.post(bx, 0, 0.08, 0.06, 2.5, ANTHRACITE)
    it.box(bx + 0.055, 0, 0.06, 0.1, 1.15, 0.14, BLACK)
    it.poly("z", bar((bx, 2.5), (bx + 0.35, 2.7), 0.07), 0, 0.07, ANTHRACITE)
    it.box((bx + 0.33 + cx) / 2, 0, cx - bx - 0.3, 0.07, 2.66, 0.07, ANTHRACITE)
    it.post(cx, 0, 0.045, 2.42, 0.25, ANTHRACITE)
    it.loft(cx, 0, 4.0, 3.0, 2.2, 0.38, "#4d5257", tw=0.22, td=0.18, finish="fabric")
    it.box(cx, 0, 0.24, 0.2, 2.58, 0.04, "#4d5257", finish="fabric")  # vent cap
    glow = {"slot": "lights", "kind": "glow"}
    for ex, ez in ((2.0, 1.5), (-2.0, 1.5), (2.0, -1.5), (-2.0, -1.5), (2.0, 0.0), (-2.0, 0.0), (0.0, 1.5), (0.0, -1.5)):
        it.rib(cx + ex * 0.97, ez * 0.97, 2.19, cx + ex * 0.04, ez * 0.04, 2.57, 0.022, ANTHRACITE)
        it.rib(cx + ex * 0.85, ez * 0.85, 2.21, cx + ex * 0.2, ez * 0.2, 2.47, 0.014, LED, bind=glow)
    it.symbol = [{"shape": "rect", "x": round(cx / W, 4), "z": 0, "w": round(4.0 / W, 4), "d": 1}, {"shape": "rect", "x": round(bx / W, 4), "z": 0, "w": round(1.0 / W, 4), "d": round(1.0 / D, 4)}]
    add("outdoor", it, ["garden", "terrace"], ["parasol", "cantilever parasol", "banana parasol", "umbrella", "LED parasol", "lights", "shade", "patio", "rectangular", "4 x 3 m"],
        "parasol", "Rectangular, 4 × 3 m, LED", electric=True, slots=[LIGHTS])


def _parasol_base(it: G, bx: float) -> None:
    it.box(bx, 0, 1.0, 0.08, 0.0, 0.06, BLACK)  # cross base
    it.box(bx, 0, 0.08, 1.0, 0.0, 0.06, BLACK)
    for sx in (-1, 1):
        for sz in (-1, 1):
            it.box(bx + sx * 0.25, sz * 0.25, 0.42, 0.42, 0.0, 0.05, "#8a8c8f")  # weight slabs


# ------------------------------------------------------------------------------------------------- garden buildings


def garden_office() -> None:
    it = G("garden_office_3x2_5", "Garden office", (3.0, 2.5, 2.42), "outdoor")
    W, D = it.W, it.D
    bw, bd = 2.8, 2.2
    zc = -D / 2 + 0.05 + bd / 2  # the building's middle in depth; the roof overhangs the glazed front
    zf = zc + bd / 2  # its front
    clad, frame = ANTHRACITE, "#2b2e32"
    y0, ye = 0.15, 2.25
    it.box(0, zc, bw, bd, 0.0, y0, CHARCOAL)  # base on ground screws
    it.box(0, zc, bw - 0.2, bd - 0.2, y0, 0.02, "#b08a5e", finish="wood")  # oak floor
    it.box(0, zc - bd / 2 + 0.05, bw, 0.1, y0, ye - y0, clad)  # back wall
    for sx in (-1, 1):
        it.box(sx * (bw / 2 - 0.05), zc, 0.1, bd, y0, ye - y0, clad)  # side walls
        for k in range(4):
            it.box(sx * (bw / 2 + 0.002), zc, 0.004, bd - 0.02, y0 + 0.45 * (k + 1), 0.008, "#2e3236")  # cladding joints
    # the glazed front: sill, head, two fixed panes and a glass door on the right
    it.box(0, zf - 0.05, bw, 0.1, y0, 0.05, frame)
    it.box(0, zf - 0.05, bw, 0.1, 2.15, 0.1, frame)
    for x in (-0.5, 0.4):
        it.box(x, zf - 0.05, 0.06, 0.1, y0, 2.0, frame)
    it.box(-0.95, zf - 0.04, 0.8, 0.02, 0.2, 1.95, GLASS)
    it.box(-0.05, zf - 0.04, 0.84, 0.02, 0.2, 1.95, GLASS)
    door = {"slot": "door", "kind": "open", "hinge": "right", "amount": 100}
    dx0, dx1 = 0.43, bw / 2 - 0.1
    dcx, dw = (dx0 + dx1) / 2, dx1 - dx0
    it.box(dcx, zf - 0.03, dw - 0.1, 0.02, 0.25, 1.85, GLASS, bind=door)
    for x in (dx0 + 0.03, dx1 - 0.03):
        it.box(x, zf - 0.03, 0.06, 0.05, 0.2, 1.95, frame, bind=door)  # stiles
    for y in (0.2, 2.1):
        it.box(dcx, zf - 0.03, dw, 0.05, y, 0.05, frame, bind=door)  # rails
    it.box(dx0 + 0.09, zf - 0.0, 0.02, 0.02, 0.9, 0.3, ALU, bind=door)  # pull handle
    # the flat roof, its overhang and the soffit downlights; a ceiling panel inside
    it.box(0, 0, W, D, ye, 0.15, CHARCOAL)
    glow = {"slot": "lights", "kind": "glow"}
    for x in (-0.95, 0.0, 0.95):
        it.post(x, zf + 0.12, 0.07, ye - 0.012, 0.012, LED, bind=glow)
    it.box(0, zc - 0.2, 1.2, 0.3, ye - 0.015, 0.015, LED, bind=glow)
    # inside: a desk with a monitor and a chair, the air conditioner high on the right wall
    it.box(-0.4, zc - bd / 2 + 0.45, 1.4, 0.65, y0 + 0.72, 0.03, "#c8a57a", finish="wood")
    for sx in (-1, 1):
        it.box(-0.4 + sx * 0.66, zc - bd / 2 + 0.45, 0.04, 0.6, y0, 0.72, WHITE)
    it.box(-0.4, zc - bd / 2 + 0.25, 0.62, 0.03, y0 + 0.9, 0.36, BLACK)
    it.box(-0.4, zc - bd / 2 + 0.3, 0.08, 0.1, y0 + 0.75, 0.16, BLACK)
    it.rbox(-0.4, zc - bd / 2 + 1.05, 0.5, 0.5, y0 + 0.42, 0.08, BLACK, r=0.3)  # chair seat
    it.rbox(-0.4, zc - bd / 2 + 1.28, 0.48, 0.06, y0 + 0.55, 0.5, BLACK, r=0.3)  # chair back
    it.post(-0.4, zc - bd / 2 + 1.05, 0.55, y0, 0.08, "#4a4f55")  # chair base
    it.post(-0.4, zc - bd / 2 + 1.05, 0.05, y0 + 0.08, 0.34, "#4a4f55")  # its gas lift
    it.rbox(bw / 2 - 0.22, zc - 0.2, 0.22, 0.85, 1.85, 0.28, WHITE, r=0.3)  # air conditioner
    it.box(bw / 2 - 0.33, zc - 0.2, 0.004, 0.6, 1.92, 0.015, "#7fd0ff", bind={"slot": "climate", "kind": "glow"})  # its lamp
    it.symbol = [{"shape": "rect", "x": 0, "z": round(zc / D, 4), "w": round(bw / W, 4), "d": round(bd / D, 4)}, {"shape": "rect", "x": round(dcx / W, 4), "z": round((zf - 0.03) / D, 4), "w": round(dw / W, 4), "d": round(0.03 / D, 4), "fill": True}]
    add("outdoor", it, ["garden", "office", "summerhouse", "study"], ["garden office", "garden room", "home office", "office pod", "studio", "insulated", "outbuilding", "air conditioning", "lights", "garden building"],
        "garden_building", "Garden office, 3 × 2.5 m", electric=True,
        slots=[{"id": "door", "kind": "contact", "name": {"en": "Door"}}, LIGHTS,
               {"id": "climate", "name": {"en": "Air conditioner"}, "domains": ["climate", "switch", "fan", "input_boolean"]}])


def log_cabin() -> None:
    it = G("log_cabin_3_5x3", "Log cabin", (3.8, 3.3, 2.75), "outdoor")
    hw, hd = 1.75, 1.5
    t = 0.07
    ye, yr = 1.95, 2.62
    logs, groove = "#b98d5a", "#8d6a42"
    it.box(0, 0, 2 * hw, 2 * hd, 0.0, 0.08, CHARCOAL)  # base
    it.box(0, 0, 2 * hw - 0.2, 2 * hd - 0.2, 0.08, 0.02, "#9c7b55")  # floor
    it.box(0, -hd + t / 2, 2 * hw, t, 0.08, ye - 0.08, logs)  # back wall
    for sx in (-1, 1):
        it.box(sx * (hw - t / 2), 0, t, 2 * hd, 0.08, ye - 0.08, logs)  # side walls
        it.box(sx * (0.6 + hw) / 2, hd - t / 2, hw - 0.6, t, 0.08, ye - 0.08, logs)  # front either side of the doors
    it.box(0, hd - t / 2, 1.2, t, 1.88, ye - 1.88, logs)  # over the doors
    for z in (hd - t / 2, -hd + t / 2):
        it.poly("z", [(-hw, ye), (hw, ye), (0, yr)], z, t, logs)  # gables
    for sx in (-1, 1):
        for sz in (-1, 1):
            it.box(sx * (hw + 0.04), sz * (hd + 0.04), 0.12, 0.12, 0.08, ye - 0.08, groove)  # log ends at the corners
        for k in range(6):
            it.box(sx * (hw + 0.002), 0, 0.004, 2 * hd - 0.02, 0.08 + 0.27 * (k + 1), 0.01, groove)  # log joints, sides
        for k in range(5):
            it.box(sx * 1.175, hd + 0.002, hw - 0.62, 0.004, 0.08 + 0.33 * (k + 1), 0.01, groove)  # and on the front
    it.poly("z", chevron(hw, ye, yr, 0.08, 0.15), 0, 3.3, FELT)  # roof
    # double doors with glass, each on its own hinge; windows either side that glow while the lights are on
    for sx, hinge in ((-1, "left"), (1, "right")):
        door = {"slot": "door", "kind": "open", "hinge": hinge, "amount": 100}
        it.box(sx * 0.3, hd - 0.03, 0.59, 0.04, 0.08, 1.8, logs, bind=door)
        it.box(sx * 0.3, hd - 0.008, 0.42, 0.004, 1.0, 0.7, "#2a3138", bind=door)
        it.box(sx * 0.05, hd - 0.0, 0.02, 0.02, 0.95, 0.16, BLACK, bind=door)
    glow = {"slot": "lights", "kind": "glow"}
    for sx in (-1, 1):
        it.box(sx * 1.175, hd + 0.004, 0.7, 0.012, 0.85, 0.85, CREAM)  # window frame
        it.box(sx * 1.175, hd + 0.008, 0.6, 0.008, 0.9, 0.75, WARM, bind=glow)  # lit window
    it.box(0.78, hd + 0.04, 0.1, 0.06, 1.55, 0.2, BLACK)  # lantern by the doors
    it.box(0.78, hd + 0.072, 0.07, 0.004, 1.58, 0.13, LED, bind=glow)
    it.symbol = [{"shape": "rect", "x": 0, "z": 0, "w": round(2 * hw / 3.8, 4), "d": round(2 * hd / 3.3, 4)}, {"shape": "line", "x1": 0, "z1": -0.5, "x2": 0, "z2": 0.5}]
    add("outdoor", it, ["garden", "summerhouse", "office", "hobby"], ["log cabin", "garden building", "summerhouse", "garden room", "timber cabin", "apex", "double doors", "lights", "outbuilding", "chalet"],
        "garden_building", "Log cabin, 3.5 × 3 m", electric=True,
        slots=[{"id": "door", "kind": "contact", "name": {"en": "Doors"}}, LIGHTS])


def summerhouse_apex() -> None:
    it = G("summerhouse_apex_8x6", "Summerhouse", (2.6, 2.0, 2.45), "outdoor")
    hw, hd = 1.22, 0.915
    ye, yr = 1.85, 2.35
    paint, trim = SAGE, CREAM
    it.box(0, 0, 2 * hw, 2 * hd, 0.0, 0.1, CHARCOAL)
    it.box(0, 0, 2 * hw - 0.12, 2 * hd - 0.12, 0.1, 0.02, "#b9956a")  # floor
    it.box(0, -hd + 0.03, 2 * hw, 0.06, 0.1, ye - 0.1, paint)  # back wall
    for sx in (-1, 1):
        it.box(sx * (hw - 0.03), 0, 0.06, 2 * hd, 0.1, ye - 0.1, paint)  # sides
        it.poly("x", [(-hd, ye), (hd, ye), (0, yr)], sx * (hw - 0.03), 0.06, paint)  # gables
        for k in range(5):
            it.box(sx * (hw + 0.002), 0, 0.004, 2 * hd - 0.02, 0.1 + 0.3 * (k + 1), 0.008, "#7a8f76")  # shiplap joints
    it.poly("x", chevron(hd, ye, yr, 0.08, 0.085), 0, 2.6, FELT)  # roof
    # the glazed front: posts, sill, head, two fixed panes and double doors
    zf = hd - 0.03
    for x in (-hw + 0.03, -0.6, 0.6, hw - 0.03):
        it.box(x, zf, 0.06, 0.06, 0.1, ye - 0.1, trim)
    it.box(0, zf, 2 * hw, 0.06, 0.1, 0.06, trim)
    it.box(0, zf, 2 * hw, 0.06, ye - 0.08, 0.08, trim)
    for sx in (-1, 1):
        it.box(sx * 0.91, zf, 0.56, 0.012, 0.16, ye - 0.26, GLASS)
    for sx, hinge in ((-1, "left"), (1, "right")):
        door = {"slot": "doors", "kind": "open", "hinge": hinge, "amount": 100}
        cx = sx * 0.3
        it.box(cx, zf + 0.01, 0.5, 0.012, 0.22, 1.5, GLASS, bind=door)
        it.box(cx + sx * 0.27, zf + 0.01, 0.05, 0.045, 0.16, 1.62, trim, bind=door)  # outer stile
        it.box(cx - sx * 0.27, zf + 0.01, 0.05, 0.045, 0.16, 1.62, trim, bind=door)  # meeting stile
        it.box(cx, zf + 0.01, 0.59, 0.045, 0.16, 0.07, trim, bind=door)  # bottom rail
        it.box(cx, zf + 0.01, 0.59, 0.045, 1.71, 0.07, trim, bind=door)  # top rail
    # inside: a pendant, a small table and two chairs
    glow = {"slot": "lights", "kind": "glow"}
    it.post(0, 0, 0.01, 1.9, 0.4, BLACK)
    it.p("sphere", 0, 0, 0.2, 0.2, 1.72, 0.2, WARM, bind=glow)
    it.post(0, -0.35, 0.6, 0.12, 0.72, "#c8a57a", finish="wood")
    for sx in (-1, 1):
        it.rbox(sx * 0.62, -0.35, 0.5, 0.5, 0.12, 0.42, "#d8d0bd", r=0.3, finish="fabric")  # tub chairs: seat
        it.rbox(sx * 0.62 + sx * 0.2, -0.35, 0.1, 0.5, 0.42, 0.36, "#d8d0bd", r=0.4, finish="fabric")  # and back, to the wall
    it.rect_symbol(False)
    add("outdoor", it, ["garden", "summerhouse"], ["summerhouse", "summer house", "garden building", "garden room", "apex", "double doors", "glazed", "shiplap", "lights", "8 x 6 ft"],
        "garden_building", "Summerhouse, apex 8 × 6 ft", electric=True,
        slots=[{"id": "doors", "kind": "contact", "name": {"en": "Doors"}}, LIGHTS])


def summerhouse_corner() -> None:
    it = G("summerhouse_corner_8x8", "Summerhouse", (2.5, 2.5, 2.62), "outdoor")
    a, b = 1.2, 0.15  # half its side; where the corner is cut for the doors
    ye = 1.92
    paint, trim = "#d7d2c4", "#f4f1e8"
    plan = [(-a, -a), (a, -a), (a, b), (b, a), (-a, a)]
    it.poly("y", plan, 0.0, 0.1, CHARCOAL)  # base
    it.poly("y", [(x * 0.97, z * 0.97) for x, z in plan], 0.1, 0.02, "#b9956a")  # floor
    it.box(0, -a + 0.03, 2 * a, 0.06, 0.12, ye - 0.12, paint)  # back walls
    it.box(-a + 0.03, 0, 0.06, 2 * a, 0.12, ye - 0.12, paint)
    # the right and front walls: boarded below, glazed above
    for (cx, cz, w, d) in (((a - 0.03), (b - a) / 2, 0.06, a + b), ((b - a) / 2, (a - 0.03), a + b, 0.06)):
        it.box(cx, cz, w, d, 0.12, 0.8, paint)
        it.box(cx, cz, w * (0.2 if w < 0.1 else 0.98), d * (0.2 if d < 0.1 else 0.98), 0.92, 0.78, GLASS)
        it.box(cx, cz, w, d, 1.7, ye - 1.7, paint)
    # the doors across the cut corner, turned 45 degrees
    mx, mz = (a + b) / 2, (a + b) / 2
    face = (a - b) * math.sqrt(2)
    for u in (-face / 2 + 0.04, face / 2 - 0.04):
        it.turned("box", mx, mz, -45, u, -0.03, 0.08, 0.08, 0.12, ye - 0.12, trim)  # door posts
    it.turned("box", mx, mz, -45, 0, -0.03, face, 0.06, 1.9, ye - 1.9, trim)  # head
    for u in (-0.3, 0.3):
        it.turned("box", mx, mz, -45, u, -0.02, 0.5, 0.012, 0.22, 1.55, GLASS)  # glass doors
        it.turned("box", mx, mz, -45, u, -0.015, 0.6, 0.04, 0.12, 0.1, trim)
        it.turned("box", mx, mz, -45, u, -0.015, 0.6, 0.04, 1.77, 0.08, trim)
        it.turned("box", mx, mz, -45, u + (0.27 if u > 0 else -0.27), -0.015, 0.06, 0.04, 0.12, 1.75, trim)
    it.loft(0, 0, 2.5, 2.5, ye, 0.6, FELT, tw=0.14, td=0.14)  # pyramid roof
    it.post(0, 0, 0.08, ye + 0.6, 0.1, trim)  # finial
    glow = {"slot": "lights", "kind": "glow"}
    it.post(-0.2, -0.2, 0.01, 1.6, 0.35, BLACK)
    it.p("sphere", -0.2, -0.2, 0.22, 0.22, 1.42, 0.2, WARM, bind=glow)
    it.rbox(-0.65, -0.8, 1.0, 0.5, 0.12, 0.42, "#c9c0ae", r=0.3, finish="fabric")  # bench seat
    it.rbox(-0.65, -1.07, 1.0, 0.1, 0.5, 0.4, "#c9c0ae", r=0.3, finish="fabric")
    it.symbol = [{"shape": "rect", "x": 0, "z": 0, "w": 0.96, "d": 0.96}, {"shape": "line", "x1": round(a / 2.5, 4), "z1": round(b / 2.5, 4), "x2": round(b / 2.5, 4), "z2": round(a / 2.5, 4)}]
    add("outdoor", it, ["garden", "summerhouse"], ["summerhouse", "corner summerhouse", "summer house", "garden building", "garden room", "corner", "pyramid roof", "glazed", "lights", "8 x 8 ft"],
        "garden_building", "Summerhouse, corner 8 × 8 ft", electric=True, slots=[LIGHTS])


def _clad_lines(it: G, x: float | None, z: float | None, length: float, y0: float, y1: float, n: int, color: str, along: str) -> None:
    for k in range(n):
        y = y0 + (y1 - y0) * (k + 1) / (n + 1)
        if along == "z":
            it.box(x, 0, 0.004, length, y, 0.01, color)
        else:
            it.box(0 if x is None else x, z, length, 0.004, y, 0.01, color)


def shed_apex_10x8() -> None:
    it = G("shed_apex_10x8", "Shed", (2.45, 3.05, 2.45), "outdoor")
    hw, hd = 1.17, 1.47
    ye, yr = 1.85, 2.36
    wood, dark = "#a07c56", "#7d5f40"
    it.box(0, 0, 2 * hw, 2 * hd, 0.0, 0.06, CHARCOAL)  # bearers
    it.box(0, 0, 2 * hw - 0.08, 2 * hd - 0.08, 0.06, 0.02, "#c5a77e")  # floor
    it.box(0, -hd + 0.015, 2 * hw, 0.03, 0.06, ye - 0.06, wood)  # back
    for sx in (-1, 1):
        it.box(sx * (hw - 0.015), 0, 0.03, 2 * hd, 0.06, ye - 0.06, wood)  # sides
        _clad_lines(it, sx * (hw + 0.002), None, 2 * hd - 0.02, 0.06, ye, 5, dark, "z")
        it.box(sx * 0.885, hd - 0.015, 0.57, 0.03, 0.06, ye - 0.06, wood)  # front either side of the doors
        _clad_lines(it, sx * 0.885, hd + 0.002, 0.55, 0.06, ye, 5, dark, "x")
    for z in (hd - 0.015, -hd + 0.015):
        it.poly("z", [(-hw, ye), (hw, ye), (0, yr)], z, 0.03, wood)  # gables
    it.box(0, hd - 0.015, 1.2, 0.03, 1.81, ye - 1.81, wood)
    it.poly("z", chevron(hw, ye, yr, 0.06, 0.055), 0, 3.05, FELT)  # roof, felted
    # two windows on the right side
    for z in (-0.6, 0.5):
        it.box(hw + 0.006, z, 0.008, 0.7, 1.12, 0.52, CREAM)
        it.box(hw + 0.01, z, 0.006, 0.6, 1.16, 0.44, "#2a3138")
    # ledged and braced double doors on their own hinges
    for sx, hinge in ((-1, "left"), (1, "right")):
        door = {"slot": "doors", "kind": "open", "hinge": hinge, "amount": 100}
        cx = sx * 0.3
        it.box(cx, hd - 0.012, 0.59, 0.024, 0.08, 1.73, wood, bind=door)
        for y in (0.25, 1.62):
            it.box(cx, hd + 0.004, 0.53, 0.012, y, 0.09, dark, bind=door)  # ledges
        it.poly("z", bar((cx - sx * 0.22, 0.35), (cx + sx * 0.22, 1.6), 0.09), hd + 0.004, 0.012, dark, bind=door)  # brace
    it.box(-0.06, hd + 0.016, 0.12, 0.012, 1.0, 0.03, BLACK, bind={"slot": "doors", "kind": "open", "hinge": "left", "amount": 100})  # hasp
    it.symbol = [{"shape": "rect", "x": 0, "z": 0, "w": round(2 * hw / 2.45, 4), "d": round(2 * hd / 3.05, 4)}, {"shape": "rect", "x": 0, "z": round(hd / 3.05, 4), "w": round(1.2 / 2.45, 4), "d": 0.012, "fill": True}]
    add("outdoor", it, ["garden", "shed", "workshop"], ["shed", "garden shed", "storage", "workshop", "outbuilding", "timber", "tool shed", "apex", "double doors", "10x8"],
        "shed", "Apex 10 × 8 ft, double doors", slots=[{"id": "doors", "kind": "contact", "name": {"en": "Doors"}}])


def shed_metal() -> None:
    it = G("shed_metal_8x6", "Shed", (2.6, 1.95, 1.97), "outdoor")
    hw, hd = 1.25, 0.93
    ye, yr = 1.7, 1.9
    body, rib, trim = "#4f5d52", "#5f6f62", "#e6e0d0"
    it.box(0, 0, 2 * hw, 2 * hd, 0.0, 0.04, "#7c8084")  # base frame
    it.box(0, -hd + 0.01, 2 * hw, 0.02, 0.04, ye - 0.04, body)
    for sx in (-1, 1):
        it.box(sx * (hw - 0.01), 0, 0.02, 2 * hd, 0.04, ye - 0.04, body)
        it.poly("x", [(-hd, ye), (hd, ye), (0, yr)], sx * (hw - 0.01), 0.02, body)
        for k in range(6):
            it.box(sx * (hw + 0.004), -hd + 0.15 + 0.326 * k, 0.008, 0.03, 0.06, ye - 0.08, rib)  # corrugations
        it.box(sx * 0.93, hd - 0.01, 0.64, 0.02, 0.04, ye - 0.04, body)  # front either side of the doors
        for k in range(3):
            it.box(sx * (0.7 + 0.2 * k), hd + 0.004, 0.03, 0.008, 0.06, ye - 0.08, rib)
        it.box(sx * (hw - 0.01), hd - 0.01, 0.04, 0.04, 0.04, ye - 0.04, trim)  # corner trims
    it.poly("x", chevron(hd, ye, yr, 0.03, 0.045), 0, 2.6, body)  # roof
    it.box(0, 0, 2.6, 0.08, yr - 0.005, 0.03, trim)  # ridge cap
    it.box(0, hd + 0.025, 2 * hw, 0.03, 1.62, 0.06, trim)  # door track
    # twin sliding doors in front of the opening, each sliding to its own side
    for sx, to in ((-1, "left"), (1, "right")):
        door = {"slot": "doors", "kind": "slide", "to": to, "amount": 0.23}
        it.box(sx * 0.3, hd + 0.02, 0.61, 0.02, 0.05, 1.57, body, bind=door)
        for k in range(3):
            it.box(sx * (0.1 + 0.2 * k), hd + 0.034, 0.03, 0.008, 0.07, 1.53, rib, bind=door)
        it.box(sx * 0.05, hd + 0.036, 0.04, 0.012, 0.85, 0.14, BLACK, bind=door)  # handle
    it.rect_symbol(False)
    add("outdoor", it, ["garden", "shed"], ["shed", "metal shed", "steel shed", "garden shed", "storage", "sliding doors", "apex", "outbuilding", "8x6", "galvanised"],
        "shed", "Metal 8 × 6 ft, sliding doors", slots=[{"id": "doors", "kind": "contact", "name": {"en": "Doors"}}])


def shed_plastic() -> None:
    it = G("shed_plastic_8x6", "Shed", (2.6, 1.98, 2.38), "outdoor")
    hw, hd = 1.24, 0.92
    ye, yr = 1.85, 2.3
    body, groove, roof, trim = "#a3a8ad", "#868c92", "#4a4f55", "#4a4f55"
    it.box(0, 0, 2 * hw, 2 * hd, 0.0, 0.05, roof)  # floor
    it.box(0, -hd + 0.02, 2 * hw, 0.04, 0.05, ye - 0.05, body)
    for sx in (-1, 1):
        it.box(sx * (hw - 0.02), 0, 0.04, 2 * hd, 0.05, ye - 0.05, body)
        it.poly("x", [(-hd, ye), (hd, ye), (0, yr)], sx * (hw - 0.02), 0.04, body)
        for k in range(5):
            it.box(sx * (hw + 0.002), -hd + 0.3 * (k + 1), 0.004, 0.012, 0.08, ye - 0.12, groove)  # panel grooves
        it.box(sx * 0.93, hd - 0.02, 0.62, 0.04, 0.05, ye - 0.05, body)
        for k in range(3):
            it.box(sx * (0.7 + 0.2 * k), hd + 0.002, 0.012, 0.004, 0.08, ye - 0.12, groove)
        it.box(sx * (hw - 0.02), hd - 0.02, 0.06, 0.06, 0.05, ye - 0.05, trim)  # corner posts
    it.box(-hw - 0.006, 0, 0.012, 0.6, 1.1, 0.45, "#cfd6dc")  # side window
    it.poly("x", chevron(hd, ye, yr, 0.05, 0.06), 0, 2.6, roof)
    slope = (yr - ye) / hd
    top = yr + 0.05  # the roof's top at the ridge
    it.poly("x", chevron(0.3, top - slope * 0.3, top, 0.012), 0, 2 * hw - 0.4, "#dfe7ec")  # skylight over the ridge
    it.box(0, hd - 0.02, 1.24, 0.06, 1.8, 0.05, trim)
    for sx, hinge in ((-1, "left"), (1, "right")):
        door = {"slot": "doors", "kind": "open", "hinge": hinge, "amount": 100}
        it.box(sx * 0.3, hd - 0.01, 0.6, 0.03, 0.06, 1.73, body, bind=door)
        it.box(sx * 0.3, hd + 0.008, 0.4, 0.006, 1.2, 0.4, "#cfd6dc", bind=door)  # door window
        for k in range(2):
            it.box(sx * (0.15 + 0.3 * k), hd + 0.008, 0.012, 0.006, 0.1, 1.0, groove, bind=door)
    it.box(0.04, hd + 0.012, 0.03, 0.02, 0.85, 0.15, BLACK, bind={"slot": "doors", "kind": "open", "hinge": "right", "amount": 100})
    it.rect_symbol(False)
    add("outdoor", it, ["garden", "shed"], ["shed", "plastic shed", "resin shed", "garden shed", "storage", "double doors", "skylight", "apex", "maintenance free", "8x6"],
        "shed", "Plastic 8 × 6 ft, double doors", slots=[{"id": "doors", "kind": "contact", "name": {"en": "Doors"}}])


def greenhouse_lean_to() -> None:
    it = G("greenhouse_lean_to_6x4", "Greenhouse", (1.95, 1.32, 2.2), "outdoor")
    hw, hd = 0.965, 0.645
    yb, yf = 2.15, 1.45  # back (at the wall) and front heights
    frame = "#5e7d63"
    it.box(0, hd - 0.02, 2 * hw, 0.04, 0.0, 0.08, frame)  # sills
    for sx in (-1, 1):
        it.box(sx * (hw - 0.02), 0, 0.04, 2 * hd, 0.0, 0.08, frame)
        it.box(sx * (hw - 0.015), hd - 0.015, 0.03, 0.03, 0.08, yf - 0.08, frame)  # front corner posts
        it.box(sx * (hw - 0.015), -hd + 0.015, 0.03, 0.03, 0.08, yb - 0.08, frame)  # wall posts
        it.poly("x", [(-hd + 0.02, 0.08), (hd - 0.02, 0.08), (hd - 0.02, yf), (-hd + 0.02, yb)], sx * (hw - 0.012), 0.008, GLASS)  # side glass
    it.box(0, hd - 0.012, 2 * hw - 0.04, 0.008, 0.08, yf - 0.08, GLASS)  # front glass
    for x in (-0.32, 0.32):
        it.box(x, hd - 0.012, 0.025, 0.025, 0.08, yf - 0.08, frame)
    it.box(0, hd - 0.012, 2 * hw, 0.025, 0.75, 0.025, frame)  # front rail
    it.box(0, -hd + 0.03, 2 * hw, 0.06, yb - 0.08, 0.08, frame)  # wall plate
    roof = bar((-hd + 0.02, yb - 0.005), (hd, yf - 0.005), 0.01)
    it.poly("x", roof, 0, 2 * hw - 0.02, GLASS)
    for x in (-hw + 0.015, -0.32, 0.32, hw - 0.015):
        it.poly("x", bar((-hd + 0.02, yb + 0.01), (hd, yf + 0.01), 0.025), x, 0.025, frame)  # glazing bars
    vent = {"slot": "vent", "kind": "open", "hinge": "back", "amount": 35}
    z0, z1 = -hd + 0.06, -0.05
    s = (yf - yb) / (2 * hd)
    y0, y1 = yb + s * (z0 + hd) + 0.03, yb + s * (z1 + hd) + 0.03
    it.poly("x", bar((z0, y0), (z1, y1), 0.03), -0.0, 0.6, frame, bind=vent)  # roof vent, opened by its own arm
    it.poly("x", bar((z0, y0 + 0.01), (z1, y1 + 0.01), 0.008), 0.0, 0.56, GLASS, bind=vent)
    # a sliding door in the right side, sliding to the front
    door = {"slot": "door", "kind": "slide", "amount": 0.3}
    it.box(hw - 0.004, -0.05, 0.008, 0.62, 0.1, 1.68, GLASS, bind=door)
    for z in (-0.355, 0.255):
        it.box(hw - 0.004, z, 0.02, 0.025, 0.1, 1.68, frame, bind=door)
    it.box(hw - 0.004, -0.05, 0.02, 0.62, 1.76, 0.025, frame, bind=door)
    # staging along the wall with pots and plants, tomatoes in grow bags at the front
    it.box(0, -hd + 0.25, 1.6, 0.4, 0.75, 0.03, "#9a7a55")
    for sx in (-1, 1):
        it.box(sx * 0.75, -hd + 0.25, 0.03, 0.38, 0.0, 0.75, "#9a7a55")
    for k in range(4):
        x = -0.6 + 0.4 * k
        it.post(x, -hd + 0.25, 0.14, 0.78, 0.12, "#b5653a")
        it.p("sphere", x, -hd + 0.25, 0.22, 0.22, 0.88, 0.2, "#4f8a3c")
    for x in (-0.45, 0.45):
        it.box(x, hd - 0.25, 0.7, 0.3, 0.0, 0.1, "#3d6b35")  # grow bag
        it.lathe(x, hd - 0.25, 0.45, 0.3, 0.1, 1.05, "#3f7d34", profile=[[0.2, 0], [1, 0.4], [0.8, 0.8], [0.3, 1], [0, 1]])
    it.symbol = [{"shape": "rect", "x": 0, "z": 0, "w": 1, "d": 1}, {"shape": "line", "x1": -0.5, "z1": -0.46, "x2": 0.5, "z2": -0.46}]
    add("outdoor", it, ["garden", "greenhouse"], ["greenhouse", "lean-to greenhouse", "lean to", "wall greenhouse", "glasshouse", "aluminium", "roof vent", "sliding door", "tomatoes", "growing"],
        "greenhouse", "Lean-to 6 × 4 ft (1.9 × 1.3 m)",
        slots=[{"id": "door", "kind": "contact", "name": {"en": "Door"}}, {"id": "vent", "kind": "contact", "name": {"en": "Roof vent"}, "domains": ["cover", "binary_sensor", "switch", "input_boolean"]}])


# ------------------------------------------------------------------------------------------------- play and sport


def climbing_frame() -> None:
    it = G("climbing_frame_swings_slide", "Climbing frame with swings and slide", (3.6, 3.3, 2.62), "kids")
    W, D = it.W, it.D
    wood = TREATED
    tx0, tx1 = -1.75, -0.65  # tower post centres across
    tz0, tz1 = -1.55, -0.45  # and in depth
    tcx, tcz = (tx0 + tx1) / 2, (tz0 + tz1) / 2
    py = 1.2  # platform
    it.box(tcx, tcz, 1.2, 1.2, 0.0, 0.05, "#e3cf9b")  # sandpit under the tower
    for x in (tx0, tx1):
        for z in (tz0, tz1):
            it.box(x, z, 0.09, 0.09, 0.0, 2.1, wood)
    it.box(tcx, tcz, 1.19, 1.19, py, 0.04, wood)  # platform
    it.poly("z", [(x + tcx, y) for x, y in chevron(0.55, 2.05, 2.5, 0.04, 0.04)], tcz, 1.3, "#3f7d4e")  # canvas roof over the tower
    for x in (tx0, tx1):
        it.box(x, tcz, 0.025, 1.0, py + 0.04, 0.5, wood)  # side boards
    it.cylx(tcx, tz0, 1.0, 0.04, py + 0.55, wood)  # back hand rail
    for k in range(3):
        it.cylx(tcx, tz0, 1.0, 0.04, 0.3 + 0.3 * k, "#c8423a")  # ladder rungs
    # the slide from the platform's front
    sx, sw = tcx, 0.5
    bed = bezier((tz1 + 0.02, py + 0.04), (0.55, 0.55), (1.6, 0.26), 9)
    it.poly("x", band(bed, 0.04), sx, sw - 0.04, GREEN)
    for s in (-1, 1):
        it.poly("x", band([(z, y + 0.07) for z, y in bed], 0.14), sx + s * (sw / 2 - 0.012), 0.025, GREEN)
    it.box(sx, 1.5, 0.4, 0.06, 0.0, 0.24, wood)  # stand at its foot
    # the swing beam off the tower and its A-frame
    it.box((tx1 + W / 2) / 2, tcz, W / 2 - tx1, 0.1, 2.1, 0.1, wood)
    for s in (-1, 1):
        it.poly("x", bar((tcz + s * 0.59, 0.045), (tcz + s * 0.04, 2.12), 0.09), W / 2 - 0.05, 0.09, wood)
    it.box(W / 2 - 0.05, tcz, 0.06, 0.95, 0.9, 0.08, wood)  # brace
    for x, col in ((0.05, "#c8423a"), (1.0, "#2f5d8a")):
        for u in (-0.2, 0.2):
            it.box(x + u, tcz, 0.012, 0.012, 0.44, 1.66, "#c9c3b5")  # ropes
        it.box(x, tcz, 0.46, 0.17, 0.42, 0.03, col)  # seat
    it.symbol = [
        {"shape": "rect", "x": round(tcx / W, 4), "z": round(tcz / D, 4), "w": round(1.2 / W, 4), "d": round(1.2 / D, 4)},
        {"shape": "rect", "x": round(sx / W, 4), "z": round(((tz1 + 1.6) / 2) / D, 4), "w": round(sw / W, 4), "d": round((1.6 - tz1) / D, 4)},
        {"shape": "line", "x1": round(tx1 / W, 4), "z1": round(tcz / D, 4), "x2": 0.5, "z2": round(tcz / D, 4)},
    ]
    add("kids", it, ["garden", "kids"], ["climbing frame", "swing set", "slide", "swings", "play tower", "playground", "sandpit", "wooden", "kids", "garden play"],
        "climbing_frame", "Tower, two swings and slide")


def playhouse() -> None:
    it = G("playhouse_wooden", "Wooden playhouse", (1.9, 1.6, 1.84), "kids")
    hw = 0.9
    zb, zf = -0.8, 0.4  # its back and front walls; a porch in front
    paint, trim, red = SAGE, CREAM, "#c9584b"
    it.box(0, 0, 2 * hw, 1.6, 0.0, 0.1, TREATED)  # floor and porch deck
    it.box(0, zb + 0.03, 2 * hw, 0.06, 0.1, 1.05, paint)  # back wall
    for sx in (-1, 1):
        it.poly("x", [(zb, 0.1), (zf, 0.1), (zf, 1.45), (0.0, 1.74), (zb, 1.15)], sx * (hw - 0.03), 0.06, paint)  # side walls up to the roof
    # the front: a door on the left, a window on the right
    it.box(-0.72, zf - 0.03, 0.36, 0.06, 0.1, 1.35, paint)
    it.box(0.42, zf - 0.03, 0.96, 0.06, 0.1, 1.35, paint)
    it.box(-0.3, zf - 0.03, 0.48, 0.06, 1.15, 0.3, paint)
    it.box(-0.3, zf - 0.02, 0.46, 0.04, 0.1, 1.05, red)  # door
    it.p("sphere", -0.13, zf + 0.01, 0.04, 0.03, 0.6, 0.04, "#c9a24c")
    it.box(0.42, zf + 0.004, 0.5, 0.012, 0.6, 0.45, trim)  # window frame
    it.box(0.42, zf + 0.012, 0.42, 0.006, 0.64, 0.37, "#2a3138")
    it.box(0.42, zf + 0.016, 0.02, 0.004, 0.64, 0.37, trim)
    it.box(0.42, zf + 0.07, 0.5, 0.1, 0.44, 0.12, red)  # window box
    for k, c in enumerate(("#e05a8a", "#f2c84b", "#e05a8a", "#ffffff", "#f2c84b")):
        it.p("sphere", 0.24 + 0.09 * k, zf + 0.07, 0.07, 0.07, 0.56, 0.07, c)
    for sx in (-1, 1):
        it.box(sx * (hw - 0.04), 0.76, 0.06, 0.06, 0.1, 1.08, trim)  # porch posts
        it.box(sx * (hw - 0.22), 0.76, 0.36, 0.03, 0.45, 0.04, trim)  # porch rails
    it.poly("x", [(-0.8, 1.15), (0.0, 1.75), (0.8, 1.15), (0.8, 1.22), (0.0, 1.82), (-0.8, 1.22)], 0, 1.9, "#5b4a42")  # roof
    it.box(0, 0, 1.9, 0.06, 1.8, 0.04, trim)  # ridge board
    it.rect_symbol(False)
    add("kids", it, ["garden", "kids"], ["playhouse", "wendy house", "play house", "wooden playhouse", "den", "kids", "porch", "garden play", "cubby house"],
        "playhouse", "Wooden, with porch")


def football_goal(feet: tuple[int, int], width: float, depth: float) -> None:
    fw, fh = feet
    dia = 0.068
    W, H = width + dia, 1.22 + dia
    it = G(f"football_goal_{fw}x{fh}", "Football goal", (W, depth, H), "sport")
    D = it.D
    pz = D / 2 - dia / 2
    white, net = "#f4f4f2", "#e6e6e2"
    for sx in (-1, 1):
        it.post(sx * (W / 2 - dia / 2), pz, dia, 0.0, H - dia, white)  # posts
        it.cylz(sx * (W / 2 - dia / 2), 0, D - 0.02, 0.035, 0.018, white)  # ground bars, sides
        it.poly("x", bar((pz - 0.02, H - 0.06), (-D / 2 + 0.02, 0.02), 0.035), sx * (W / 2 - dia / 2), 0.035, white)  # back stanchions
        for k in (1, 2):
            z = pz - (pz + D / 2) * k / 3
            yt = (H - 0.06) * (z + D / 2) / (pz + D / 2)
            it.box(sx * (W / 2 - dia / 2), z, 0.005, 0.005, 0.0, max(yt, 0.02), net)  # side net cords
    it.cylx(0, pz, W, dia, H - dia / 2, white)  # crossbar
    it.cylx(0, -D / 2 + 0.02, W - dia, 0.035, 0.018, white)  # back ground bar
    n = 7
    for k in range(n):
        x = -W / 2 + dia + (W - 2 * dia) * (k + 0.5) / n
        it.poly("x", bar((pz - 0.03, H - 0.06), (-D / 2 + 0.03, 0.03), 0.006), x, 0.006, net)  # back net cords, down the slope
    for t in (0.25, 0.5, 0.75):
        z = pz - 0.03 - (pz + D / 2 - 0.06) * t
        y = (H - 0.06) * (1 - t) + 0.03 * t
        it.cylx(0, z, W - 2 * dia, 0.006, y, net)
    it.symbol = [{"shape": "line", "x1": -0.5, "z1": 0.46, "x2": 0.5, "z2": 0.46}, {"shape": "line", "x1": -0.48, "z1": 0.46, "x2": -0.48, "z2": -0.48},
                 {"shape": "line", "x1": 0.48, "z1": 0.46, "x2": 0.48, "z2": -0.48}, {"shape": "line", "x1": -0.48, "z1": -0.48, "x2": 0.48, "z2": -0.48}]
    add("sport", it, ["garden"], ["football goal", "goal", "football", "soccer", "goal posts", "net", "upvc", "kids", "garden play", f"{fw}x{fh}"],
        "football_goal", f"{fw} × {fh} ft")


def basketball_hoop() -> None:
    it = G("basketball_hoop_portable", "Basketball hoop on a stand", (1.12, 2.0, 3.68), "sport")
    W, D = it.W, it.D
    zb = D / 2 - 0.51  # the backboard's front
    it.rbox(0, -0.52, 0.66, 0.96, 0.0, 0.32, BLACK, r=0.25)  # water-filled base
    for sx in (-1, 1):
        it.cylx(sx * 0.36, -0.06, 0.05, 0.16, 0.08, "#3a3a38")  # wheels
    it.poly("x", bar((-0.18, 0.3), (0.12, 3.0), 0.09), 0, 0.09, ANTHRACITE)  # pole, leaning to the board
    it.poly("x", bar((0.1, 2.9), (zb - 0.03, 3.05), 0.05), 0, 0.05, ANTHRACITE)  # arm
    it.poly("x", bar((0.08, 2.6), (zb - 0.03, 2.95), 0.04), 0, 0.04, ANTHRACITE)
    it.box(0, zb - 0.015, W, 0.03, 2.9, 0.75, "#eef2f5")  # backboard
    for (x, y, w, h) in ((0, 3.05 + 0.0, 0.59, 0.05), (0, 3.45, 0.59, 0.05), (-0.27, 3.05, 0.05, 0.45), (0.27, 3.05, 0.05, 0.45)):
        it.box(x, zb + 0.002, w, 0.004, y, h, "#c8423a")  # shooter's square
    it.box(0, zb - 0.01, W, 0.05, 2.88, 0.05, BLACK)  # bottom pad
    it.box(0, zb + 0.06, 0.16, 0.12, 3.0, 0.06, "#e8692b")  # rim bracket
    rc = zb + 0.26
    ring = arc(0.0, rc, 0.235, 0.215, 0, 180, 8)
    it.poly("y", ring, 3.04, 0.018, "#e8692b")
    it.poly("y", arc(0.0, rc, 0.235, 0.215, 180, 360, 8), 3.04, 0.018, "#e8692b")
    for k in range(8):
        a = math.radians(22.5 + 45 * k)
        it.rib(0.15 * math.cos(a), rc + 0.15 * math.sin(a), 2.62, 0.22 * math.cos(a), rc + 0.22 * math.sin(a), 3.04, 0.008, WHITE)  # net
    it.p("sphere", 0.3, 0.45, 0.24, 0.24, 0.0, 0.24, "#d9662a")  # ball at its foot
    it.symbol = [{"shape": "rect", "x": 0, "z": round(-0.52 / D, 4), "w": round(0.66 / W, 4), "d": round(0.96 / D, 4)}, {"shape": "rect", "x": 0, "z": round(zb / D, 4), "w": 1, "d": 0.015, "fill": True}, {"shape": "circle", "x": 0, "z": round(rc / D, 4), "r": round(0.225 / W, 4)}]
    add("sport", it, ["garden"], ["basketball", "basketball hoop", "hoop", "net", "backboard", "portable", "driveway", "garden play", "kids", "10 ft"],
        "basketball_hoop", "Portable, rim 3.05 m")


def swingball() -> None:
    it = G("swingball", "Swingball", (0.8, 0.8, 1.66), "sport")
    it.lathe(0, 0, 0.4, 0.4, 0.0, 0.06, BLACK, profile=[[1, 0], [1, 0.5], [0.3, 1], [0, 1]])  # weighted base
    it.post(0, 0, 0.028, 0.06, 0.9, ALU)
    it.post(0, 0, 0.026, 0.96, 0.54, "#e8e8e8")
    for k in range(5):
        it.post(0, 0, 0.032, 1.08 + 0.08 * k, 0.03, "#2f5d8a")  # the spiral, in turns
    it.lathe(0, 0, 0.07, 0.07, 1.5, 0.1, "#f2c84b", profile=[[1, 0], [1, 0.4], [0.3, 1], [0, 1]])  # top spinner
    it.poly("z", bar((0.02, 1.55), (0.3, 0.86), 0.006), 0, 0.004, "#f4f4f2")  # tether
    it.p("sphere", 0.31, 0, 0.066, 0.066, 0.8, 0.066, "#d4e24b")  # ball
    for sx in (-1, 1):
        it.rbox(-0.2 * sx, 0.16 * sx, 0.2, 0.18, 0.0, 0.016, "#c8423a" if sx > 0 else "#2f5d8a", r=0.5)  # bats on the grass
        it.box(-0.2 * sx, 0.31 * sx, 0.03, 0.12, 0.0, 0.02, "#c49a64")
    it.circle_symbol(0.25)
    add("sport", it, ["garden"], ["swingball", "tetherball", "tennis", "garden game", "kids", "bats", "ball on a pole", "garden play"], "swingball", "Swingball set")


# ------------------------------------------------------------------------------------------------- wildlife, compost, decking


def compost_dalek() -> None:
    it = G("compost_bin_dalek_330", "Compost bin", (0.8, 0.8, 0.98), "outdoor")
    body = "#24272a"
    it.lathe(0, 0, 0.8, 0.8, 0.0, 0.88, body, profile=[[1, 0], [0.97, 0.06], [0.75, 0.97], [0.72, 1], [0, 1]])
    for k in range(3):
        it.lathe(0, 0, 0.8 - 0.06 * (k + 1), 0.8 - 0.06 * (k + 1), 0.2 + 0.22 * k, 0.025, "#303438", profile=[[1, 0], [1, 1], [0, 1]])  # ribs
    it.lathe(0, 0, 0.6, 0.6, 0.86, 0.1, body, profile=[[1, 0], [1, 0.3], [0.5, 0.9], [0, 1]])  # lid
    it.box(0, 0, 0.12, 0.03, 0.94, 0.04, body)  # lid handle
    it.box(0, 0.37, 0.3, 0.04, 0.05, 0.22, "#303438")  # hatch at the foot
    it.box(0, 0.392, 0.1, 0.012, 0.2, 0.03, "#45494d")
    it.circle_symbol(0.5)
    add("outdoor", it, ["garden"], ["compost bin", "dalek", "composter", "330 litres", "garden waste", "kitchen waste", "recycling", "council bin", "black plastic"],
        "compost_bin", "Dalek, 330 litres")


def compost_slatted() -> None:
    it = G("compost_bin_timber", "Compost bin", (1.0, 1.0, 0.9), "outdoor")
    W = it.W
    wood = TREATED
    p = W / 2 - 0.035
    for sx in (-1, 1):
        for sz in (-1, 1):
            it.box(sx * p, sz * p, 0.07, 0.07, 0.0, 0.9, PINE_DARK)
    for k in range(6):
        y = 0.02 + 0.145 * k
        it.box(0, -p, W - 0.14, 0.02, y, 0.1, wood)  # back slats
        it.box(0, p, W - 0.14, 0.02, y, 0.1, wood if k < 5 else PINE)  # front slats, they lift out
        for sx in (-1, 1):
            it.box(sx * p, 0, 0.02, W - 0.14, y, 0.1, wood)  # side slats
    it.lathe(0, 0, 0.84, 0.84, 0.0, 0.72, "#4a3a2a", profile=[[1, 0], [1, 0.55], [0.6, 0.9], [0, 1]])  # the heap inside
    it.rect_symbol(False)
    add("outdoor", it, ["garden"], ["compost bin", "composter", "timber compost bin", "slatted", "compost bay", "garden waste", "wooden", "allotment"],
        "compost_bin", "Timber slatted, 1 × 1 m")


def bird_table() -> None:
    it = G("bird_table", "Bird table", (0.6, 0.6, 1.7), "outdoor")
    wood = "#8e6b47"
    it.box(0, 0, 0.6, 0.07, 0.0, 0.05, wood)  # cross feet
    it.box(0, 0, 0.07, 0.6, 0.0, 0.05, wood)
    it.box(0, 0, 0.06, 0.06, 0.05, 1.27, wood)  # post
    it.box(0, 0, 0.45, 0.45, 1.32, 0.025, wood)  # tray
    for s in (-1, 1):
        it.box(s * 0.215, 0, 0.02, 0.45, 1.345, 0.02, wood)  # its lip
        it.box(0, s * 0.215, 0.41, 0.02, 1.345, 0.02, wood)
    for sx in (-1, 1):
        for sz in (-1, 1):
            it.box(sx * 0.2, sz * 0.2, 0.025, 0.025, 1.345, 0.17, wood)  # roof posts
    it.poly("z", chevron(0.28, 1.51, 1.64, 0.025, 0.02), 0, 0.55, "#5a3e2b")  # roof
    it.lathe(-0.08, 0.05, 0.16, 0.16, 1.345, 0.03, "#c9a86b", profile=[[1, 0], [0.4, 0.8], [0, 1]])  # seed
    it.p("sphere", 0.1, -0.05, 0.08, 0.06, 1.355, 0.065, "#7a5a3c")  # a robin
    it.p("sphere", 0.13, -0.05, 0.035, 0.04, 1.37, 0.045, "#e0672e")
    it.p("sphere", 0.135, -0.05, 0.04, 0.035, 1.405, 0.04, "#7a5a3c")
    it.rect_symbol(False)
    add("outdoor", it, ["garden"], ["bird table", "bird feeder", "birds", "wildlife", "feeding", "robin", "wooden", "garden birds"], "bird_feeder", "Bird table")


def bird_station() -> None:
    it = G("bird_feeding_station", "Bird feeding station", (0.6, 0.6, 2.3), "outdoor")
    pole = "#2f3b32"
    it.lathe(0, 0, 0.06, 0.06, 0.0, 0.1, pole, profile=[[1, 0], [1, 0.3], [0.5, 1], [0, 1]])  # ground spike collar
    it.post(0, 0, 0.022, 0.1, 2.1, pole)
    it.p("sphere", 0, 0, 0.05, 0.05, 2.18, 0.05, pole)  # finial
    for k in range(4):
        a = math.radians(45 + 90 * k)
        ux, uz = math.cos(a), math.sin(a)
        it.rib(0.02 * ux, 0.02 * uz, 2.02, 0.25 * ux, 0.25 * uz, 2.12, 0.012, pole)  # hook arm
        it.post(0.25 * ux, 0.25 * uz, 0.004, 1.85, 0.25, "#555b5f")  # hanger
    # seed tube, fat ball cage, peanut mesh and a nyjer tube
    pts = [(math.cos(math.radians(45 + 90 * k)) * 0.25, math.sin(math.radians(45 + 90 * k)) * 0.25) for k in range(4)]
    (ax, az), (bx, bz), (cx, cz), (dx, dz) = pts
    it.post(ax, az, 0.07, 1.55, 0.3, "#c9a86b")
    it.post(ax, az, 0.08, 1.52, 0.33, GLASS)
    it.post(ax, az, 0.09, 1.84, 0.03, pole)
    it.post(ax, az, 0.12, 1.5, 0.025, pole)
    it.post(bx, bz, 0.1, 1.6, 0.24, "#4f6a4f")
    it.p("sphere", bx, bz, 0.07, 0.07, 1.68, 0.07, "#d8c48f")
    it.post(cx, cz, 0.085, 1.58, 0.26, "#9aa0a6")
    it.post(dx, dz, 0.05, 1.6, 0.25, "#e8e1c8")
    it.lathe(0, 0, 0.32, 0.32, 1.15, 0.05, pole, profile=[[0.15, 0], [1, 0.6], [1, 1], [0.9, 1], [0.15, 0.3]])  # seed tray
    it.lathe(0.18, 0, 0.22, 0.22, 0.85, 0.04, "#7c8a8e", profile=[[0.3, 0], [1, 0.8], [1, 1], [0.92, 1], [0, 0.3]])  # water dish
    it.box(0.1, 0, 0.14, 0.012, 0.88, 0.012, pole)
    it.circle_symbol(0.45)
    add("outdoor", it, ["garden"], ["bird feeder", "feeding station", "bird station", "birds", "wildlife", "seed feeder", "fat balls", "peanuts", "water dish", "garden birds"],
        "bird_feeder", "Feeding station")


def nest_box_camera() -> None:
    it = G("nest_box_camera", "Nest box with camera", (0.17, 0.2, 0.32), "outdoor")
    D = it.D
    wood, cap = "#9c7650", "#6e5238"
    it.box(0, -D / 2 + 0.01, 0.15, 0.02, 0.0, 0.32, wood)  # back board, on the wall
    for sx in (-1, 1):
        it.poly("x", [(-D / 2 + 0.02, 0.02), (0.07, 0.02), (0.07, 0.24), (-D / 2 + 0.02, 0.275)], sx * 0.065, 0.02, wood)  # sides
    it.box(0, 0.06, 0.13, 0.02, 0.02, 0.22, wood)  # front
    it.box(0, -0.01, 0.13, 0.14, 0.02, 0.02, wood)  # floor
    it.post(0, 0.071, 0.032, 0.17, 0.032, BLACK, axis="z")  # entrance hole, 32 mm
    it.poly("x", bar((-D / 2 + 0.02, 0.29), (D / 2 - 0.012, 0.245), 0.022), 0, 0.17, cap)  # roof over it, lifting for the camera
    it.box(0, -D / 2 + 0.045, 0.05, 0.03, 0.255, 0.03, BLACK)  # camera housing under the roof
    it.box(0, -D / 2 + 0.024, 0.008, 0.006, 0.0, 0.26, BLACK)  # its cable down the back
    it.rect_symbol(True)
    add("outdoor", it, ["garden"], ["nest box", "bird box", "camera", "nest box camera", "wildlife camera", "bird camera", "birds", "wildlife", "blue tit", "wi-fi"],
        "nest_box_camera", "With camera", electric=True, mount="wall", wall_y=2.0)


def decking(item_id: str, variant: str, width: float, depth: float, board_a: str, board_b: str, fascia: str) -> None:
    step = 0.3
    it = G(item_id, "Decking with step and lights", (width, depth + step, 0.3), "outdoor")
    W, D = it.W, it.D
    zb, zf = -D / 2, -D / 2 + depth  # back and front of the deck; the step in front
    zc = (zb + zf) / 2
    it.box(0, zc, W - 0.05, depth - 0.05, 0.2, 0.06, "#2a2622")  # the joists' dark between the boards
    it.box(0, zf - 0.0125, W, 0.025, 0.0, 0.27, fascia)  # fascia boards
    it.box(0, zb + 0.0125, W, 0.025, 0.0, 0.27, fascia)
    for sx in (-1, 1):
        it.box(sx * (W / 2 - 0.0125), zc, 0.025, depth - 0.05, 0.0, 0.27, fascia)
    n = round(depth / 0.15)
    pitch = depth / n
    for k in range(n):
        it.box(0, zb + pitch * (k + 0.5), W, pitch - 0.006, 0.27, 0.03, board_a if k % 3 else board_b)
    sw = min(1.5, W * 0.5)
    it.box(0, zf + step / 2, sw, step, 0.12, 0.03, board_a)  # the step's tread
    it.box(0, D / 2 - 0.0125, sw, 0.025, 0.0, 0.12, fascia)  # its riser
    for sx in (-1, 1):
        it.box(sx * (sw / 2 - 0.0125), zf + step / 2, 0.025, step - 0.05, 0.0, 0.12, fascia)
    glow = {"slot": "lights", "kind": "glow"}
    m = max(4, round(W / 0.9))
    for k in range(m):
        x = -W / 2 + W * (k + 0.5) / m
        if abs(x) < sw / 2 + 0.05:
            x = math.copysign(sw / 2 + 0.15, x) if abs(x) > 0.01 else x
            if abs(x) < 0.01:
                continue
        it.p("cyl", x, zf + 0.004, 0.04, 0.01, 0.18, 0.04, LED, axis="z", bind=glow)  # deck lights in the fascia, either side of the step
    for x in (-sw / 4, sw / 4):
        it.p("cyl", x, D / 2 - 0.004, 0.04, 0.008, 0.04, 0.04, LED, axis="z", bind=glow)  # in the riser
    it.symbol = [{"shape": "rect", "x": 0, "z": round(zc / D, 4), "w": 1, "d": round(depth / D, 4), "fill": True},
                 {"shape": "rect", "x": 0, "z": round((zf + step / 2) / D, 4), "w": round(sw / W, 4), "d": round(step / D, 4)}]
    kind = "composite" if "composite" in item_id else "timber"
    add("outdoor", it, ["garden", "terrace"], ["decking", "deck", "patio", "raised deck", kind, "deck lights", "step", "boards", "platform", "lights"],
        "decking", variant, surface=True, electric=True, slots=[LIGHTS])


def build() -> None:
    rattan_corner_set()
    patio_round_6()
    lounger_aluminium()
    lounger_acacia()
    deck_chair()
    cushion_box()
    parasol_round()
    parasol_rect()
    garden_office()
    log_cabin()
    summerhouse_apex()
    summerhouse_corner()
    shed_apex_10x8()
    shed_metal()
    shed_plastic()
    greenhouse_lean_to()
    climbing_frame()
    playhouse()
    football_goal((6, 4), 1.83, 0.9)
    football_goal((8, 4), 2.44, 1.0)
    basketball_hoop()
    swingball()
    compost_dalek()
    compost_slatted()
    bird_table()
    bird_station()
    nest_box_camera()
    decking("decking_timber_2_4x2_4", "Timber, 2.4 × 2.4 m", 2.4, 2.4, "#a8814f", "#9c7646", "#8f6c41")
    decking("decking_timber_3_6x3_6", "Timber, 3.6 × 3.6 m", 3.6, 3.6, "#a8814f", "#9c7646", "#8f6c41")
    decking("decking_composite_3_6x3_6", "Composite, 3.6 × 3.6 m", 3.6, 3.6, "#6f6a64", "#65605a", "#57534e")
    decking("decking_composite_4_8x3_6", "Composite, 4.8 × 3.6 m", 4.8, 3.6, "#6f6a64", "#65605a", "#57534e")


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
        if len(it.parts) > 60:
            raise SystemExit(f"{it.id}: {len(it.parts)} parts")
        for other in folder.glob(f"*/{it.id}.json"):
            if other.parent.name != sub:
                raise SystemExit(f"{it.id} is already in {other.parent.name}/")
        (folder / sub).mkdir(parents=True, exist_ok=True)
        (folder / sub / f"{it.id}.json").write_bytes(dump_item(it.data()).encode("utf-8"))
    print(f"{PACK}: {len(ITEMS)} garden and play items")


if __name__ == "__main__":
    main()
