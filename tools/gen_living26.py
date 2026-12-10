"""Add the furniture round of #629 (group C of the 9 Dec 2026 research) to the bundled packs, each item in the pack
where its kind lives.

    python tools/gen_living26.py

Our own designs from boxes, cylinders, spheres, lathes, lofts, rounded boxes and flat outlines (`poly`), at true UK
sizes. Only the files of these items are written; every other item of the packs stays as it is (`add_items`):

* `amluto.living`: fire surrounds with mantel and hearth and an inset fire (gas, electric, open grate; the flames
  flicker with a climate, switch or light), a DAB radio and a clock radio (a media player lights the display).
* `amluto.decor`: curtains on a pole and on a track in the UK ready-made drops (137, 183, 229 cm), and motorised
  curtains (`curtain_motor`: the pleats draw back with a cover, like the built-in motorised curtain).
* `amluto.office`: inkjet and laser all-in-one printers (status light, ink or toner levels), a laptop open, closed and
  on a riser stand, filing cabinets with 2, 3 and 4 drawers (each drawer slides out with its contact).
* `amluto.kitchen-bath`: electric showers 8.5, 9.5 and 10.5 kW, a smart bathroom scale, a boiling-water tap and its
  tank under the sink.
* `amluto.devices`: night storage heaters 1.7, 2.55 and 3.4 kW, a fan heater and a convector heater (2 kW), a nursery
  humidifier, radiator covers in three widths, the parts of a vented system (loft cold water tank, feed and expansion
  tank; the boilers come with #631), bunded heating oil tanks and a pair of LPG cylinders (their levels fill), an
  mmWave presence sensor, a temperature and humidity display, a smart button and a CO2 monitor.
* `amluto.bedroom`: a blanket box and an upholstered ottoman bench whose lids lift with a contact.
* `amluto.household`: mobility aids, second round: commode, bed lever, bath lift, chair raisers and a careline alarm.

The heated clothes airer the ticket lists is already in `amluto.household` (`clothes_airer_heated`).
"""

from __future__ import annotations

import math

from gen_festive import FI
from pack_builder import add_items

BAD: list[str] = []

WHITE = "white"
METAL = "metal"
DARK = "dark"
WOOD = "wood"
FABRIC = "fabric"
CUSHION = "cushion"
GLASS = "glass"
CHROME = "#c9d0d6"
BRASS = "#b8923a"
COPPER = "#b87333"
RUBBER = "#2a2d31"
OFFWHITE = "#f0ede6"
GREEN_LED = "#3fd06a"
FLAME = [[0, 0], [0.75, 0.12], [1, 0.32], [0.8, 0.56], [0.36, 0.84], [0, 1]]


class L(FI):
    """An item that refuses a part sticking out of its box (the builder would clamp it quietly)."""

    def p(self, shape, cx, cz, w, d, y, h, color, **kw):  # type: ignore[override]
        eps = 0.0015
        boxes = [(cx, cz, w, d)]
        if shape == "loft":
            boxes.append((kw.get("tx", cx), kw.get("tz", cz), kw.get("tw", w), kw.get("td", d)))
        for bx_, bz, bw, bd in boxes:
            if abs(bx_) + bw / 2 > self.W / 2 + eps or abs(bz) + bd / 2 > self.D / 2 + eps:
                BAD.append(f"{self.id}: part {shape} x={bx_:.3f} z={bz:.3f} w={bw:.3f} d={bd:.3f} leaves the item box ({self.W}x{self.D}x{self.H})")
        if y < -eps or y + h > self.H + eps or h <= 0:
            BAD.append(f"{self.id}: part {shape} y={y:.3f} h={h:.3f} leaves the item box in height ({self.H})")
        super().p(shape, cx, cz, w, d, y, h, color, **kw)

    def bx(self, x0, x1, y0, y1, z0, z1, color, **kw):
        """A box between two corners."""
        self.p("box", (x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0, y0, y1 - y0, color, **kw)

    def rb(self, x0, x1, y0, y1, z0, z1, color, rnd=0.25, **kw):
        """A rounded box between two corners."""
        self.p("rbox", (x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0, y0, y1 - y0, color, round=rnd, **kw)

    def cylx(self, cx, cz, length, dia, yc, color, **kw):
        self.p("cyl", cx, cz, length, dia, yc - dia / 2, dia, color, axis="x", **kw)

    def cylz(self, cx, cz, length, dia, yc, color, **kw):
        self.p("cyl", cx, cz, dia, length, yc - dia / 2, dia, color, axis="z", **kw)

    def post(self, cx, cz, dia, y0, y1, color, **kw):
        self.p("cyl", cx, cz, dia, dia, y0, y1 - y0, color, **kw)

    def ball(self, cx, cz, dia, yc, color, **kw):
        self.p("sphere", cx, cz, dia, dia, yc - dia / 2, dia, color, **kw)

    def flame(self, cx, cz, y, w, h, color, amount, slot="fire", d=None):
        """A flame that wavers while its slot is on."""
        self.lathe(cx, cz, w, d or w * 0.6, y, h, color, FLAME, bind={"slot": slot, "kind": "glow", "amount": amount, "flicker": True})

    def lit(self, shape, cx, cz, w, d, y, h, color, slot, amount=None, **kw):
        """A part that glows in its own colour while the slot's entity is on."""
        b: dict = {"slot": slot, "kind": "glow"}
        if amount is not None:
            b["amount"] = amount
        self.p(shape, cx, cz, w, d, y, h, color, bind=b, **kw)


def meta(it: L, rooms, tags, **extra) -> L:
    m: dict = {"room": rooms, "tags": [t for t in tags if len(t) <= 30][:12]}
    m.update(extra)
    it.meta = m
    return it


PACKS: dict[str, list[L]] = {}


def add(pack: str, it: L) -> None:
    PACKS.setdefault(pack, []).append(it)


def rect_symbol(it: L, rects) -> None:
    """Plan symbol from (x0, x1, z0, z1, fill) rectangles in metres."""
    it.symbol = [{"shape": "rect", "x": round((a + b) / 2 / it.W, 4), "z": round((c + d) / 2 / it.D, 4), "w": round((b - a) / it.W, 4),
                  "d": round((d - c) / it.D, 4), **({"fill": True} if f else {})} for a, b, c, d, f in rects]


# ----------------------------------------------------------------------------------------------- fire surrounds (living)

FIRE_DOMAINS = ["climate", "switch", "light", "input_boolean", "binary_sensor", "water_heater"]


def fire_surround(kind: str) -> None:
    W, D, H = 1.37, 0.45, 1.12
    names = {
        "gas": ("fire_surround_gas", "Fire surround with inset gas fire", "Inset gas fire"),
        "electric": ("fire_surround_electric", "Fire surround with inset electric fire", "Inset electric fire"),
        "grate": ("fire_surround_open_grate", "Fire surround with cast-iron open grate", "Cast-iron open grate"),
    }
    fid, name, variant = names[kind]
    it = L(fid, name, (W, D, H), "heating")
    b = -D / 2
    surround = {"gas": WHITE, "electric": WOOD, "grate": WOOD}[kind]
    hearth = {"gas": "#e6e1d6", "electric": "#232325", "grate": "#3a3633"}[kind]
    panel = {"gas": "#ece7dc", "electric": "#1d1d1f", "grate": "#26282a"}[kind]
    # the hearth, the back panel and the surround: plinths, pilasters, frieze, a stepped cornice and the mantel shelf
    it.bx(-W / 2, W / 2, 0, 0.035, b, D / 2, hearth, edges="faint")
    it.bx(-0.515, 0.515, 0.035, 0.84, b, b + 0.02, panel)
    for x0, x1, x2, x3, x4, x5 in ((0.515, 0.685, 0.505, 0.685, 0.545, 0.655), (-0.685, -0.515, -0.685, -0.505, -0.655, -0.545)):
        it.bx(x0, x1, 0.035, 0.96, b, b + 0.12, surround, edges="faint")
        it.bx(x2, x3, 0.035, 0.14, b, b + 0.135, surround)
        it.bx(x4, x5, 0.2, 0.8, b + 0.12, b + 0.128, surround)  # fluted face
    it.bx(-0.515, 0.515, 0.84, 0.96, b, b + 0.11, surround)
    it.bx(-0.66, 0.66, 0.96, 1.04, b, b + 0.15, surround)
    it.bx(-0.68, 0.68, 1.04, 1.08, b, b + 0.17, surround)
    it.rb(-W / 2, W / 2, 1.08, 1.12, b, b + 0.21, surround, 0.3)
    z0 = b + 0.02
    if kind == "gas":
        # brass trim round the opening, a dark firebox, the fret, coals on a glowing bed and the flames
        it.bx(-0.24, 0.24, 0.625, 0.66, z0, z0 + 0.03, BRASS)
        for s in (-1, 1):
            it.bx(-0.24 if s < 0 else 0.205, -0.205 if s < 0 else 0.24, 0.06, 0.625, z0, z0 + 0.03, BRASS)
        it.bx(-0.205, 0.205, 0.06, 0.625, z0, z0 + 0.004, "#101010")
        it.bx(-0.19, 0.19, 0.11, 0.135, z0 + 0.005, z0 + 0.08, "#ff5a1a", bind={"slot": "fire", "kind": "glow", "amount": 1, "flicker": True})
        for i, x in enumerate((-0.15, -0.075, 0.0, 0.075, 0.15)):
            it.p("sphere", x, z0 + 0.045, 0.075, 0.06, 0.125 + (i % 2) * 0.012, 0.05, "#2b2724")
        for x, h, w in ((-0.13, 0.2, 0.08), (-0.045, 0.28, 0.09), (0.045, 0.25, 0.09), (0.13, 0.19, 0.08)):
            it.flame(x, z0 + 0.03, 0.15, w, h, "#ff8a1f", 2, d=0.04)
        for x, h in ((-0.085, 0.16), (0.0, 0.2), (0.085, 0.15)):
            it.flame(x, z0 + 0.035, 0.155, 0.045, h, "#ffd34d", 3, d=0.03)
        it.bx(-0.23, 0.23, 0.035, 0.11, z0 + 0.03, z0 + 0.09, BRASS)  # the fret
        it.cylz(0.19, z0 + 0.1, 0.02, 0.03, 0.072, DARK)  # the control knob
        slot_name, electric = "Fire", False
    elif kind == "electric":
        # the fascia: a black frame round the flame window, the dark firebox behind it
        it.bx(-0.27, 0.27, 0.6, 0.64, z0, z0 + 0.04, "#2b2b2d", edges="faint")
        it.bx(-0.27, 0.27, 0.05, 0.12, z0, z0 + 0.04, "#2b2b2d", edges="faint")
        it.bx(-0.27, -0.23, 0.12, 0.6, z0, z0 + 0.04, "#2b2b2d")
        it.bx(0.23, 0.27, 0.12, 0.6, z0, z0 + 0.04, "#2b2b2d")
        it.bx(-0.23, 0.23, 0.12, 0.6, z0, z0 + 0.006, "#0c0c0e")
        for x, rot in ((-0.08, 8), (0.08, -8)):
            it.p("cyl", x, z0 + 0.025, 0.2, 0.04, 0.125, 0.04, "#5a3b24", axis="x", rot=rot)  # logs
        it.bx(-0.2, 0.2, 0.12, 0.13, z0 + 0.01, z0 + 0.04, "#ff5a1a", bind={"slot": "fire", "kind": "glow", "amount": 1, "flicker": True})
        for x, h, w in ((-0.14, 0.24, 0.1), (-0.05, 0.33, 0.11), (0.05, 0.3, 0.11), (0.14, 0.22, 0.1)):
            it.flame(x, z0 + 0.022, 0.15, w, h, "#ff8a1f", 2, d=0.016)
        for x, h in ((-0.09, 0.2), (0.0, 0.25), (0.09, 0.18)):
            it.flame(x, z0 + 0.03, 0.15, 0.05, h, "#ffd34d", 3, d=0.012)
        it.bx(-0.23, 0.23, 0.06, 0.1, z0 + 0.04, z0 + 0.042, "#3a3a3d")  # the control strip on the lower rail
        it.p("sphere", 0.2, z0 + 0.043, 0.012, 0.006, 0.074, 0.012, GREEN_LED, bind={"slot": "fire", "kind": "glow", "amount": 4})
        slot_name, electric = "Fire", True
    else:
        # a cast-iron insert with an arched opening, tiled cheeks, a grate basket of coals and its flames
        it.bx(-0.42, 0.42, 0.035, 0.8, z0, z0 + 0.03, "#1e1f21", edges="faint")
        for s in (-1, 1):
            it.bx(-0.4 if s < 0 else 0.23, -0.23 if s < 0 else 0.4, 0.09, 0.74, z0 + 0.03, z0 + 0.036, "#2f5d6b")
        arch = [(-0.2, 0.08), (0.2, 0.08), (0.2, 0.44), (0.16, 0.53), (0.08, 0.58), (0.0, 0.59), (-0.08, 0.58), (-0.16, 0.53), (-0.2, 0.44)]
        it.poly(arch, z0 + 0.034, 0.008, "#0b0b0c")
        it.bx(-0.19, 0.19, 0.1, 0.125, z0 + 0.04, z0 + 0.12, "#ff5a1a", bind={"slot": "fire", "kind": "glow", "amount": 1, "flicker": True})
        for i, x in enumerate((-0.14, -0.07, 0.0, 0.07, 0.14)):
            it.p("sphere", x, z0 + 0.08, 0.07, 0.07, 0.115 + (i % 2) * 0.012, 0.06, "#2b2724")
        for x, h, w in ((-0.12, 0.2, 0.08), (-0.04, 0.27, 0.09), (0.05, 0.24, 0.09), (0.13, 0.18, 0.07)):
            it.flame(x, z0 + 0.075, 0.14, w, h, "#ff8a1f", 2, d=0.06)
        for x, h in ((-0.07, 0.16), (0.02, 0.2), (0.1, 0.14)):
            it.flame(x, z0 + 0.08, 0.145, 0.045, h, "#ffd34d", 3, d=0.04)
        for y in (0.11, 0.15, 0.19):
            it.cylx(0, z0 + 0.13, 0.4, 0.014, y, "#1a1a1a")  # the grate bars
        for s in (-1, 1):
            it.post(s * 0.2, z0 + 0.13, 0.025, 0.035, 0.2, "#1a1a1a")
        slot_name, electric = "Fire lit", False
    rect_symbol(it, [(-W / 2, W / 2, b, b + 0.21, True), (-W / 2, W / 2, b, D / 2, False)])
    extra: dict = {}
    if electric:
        extra.update(electric=True, watts=2000)
    domains = FIRE_DOMAINS if kind != "grate" else ["input_boolean", "binary_sensor", "switch", "climate"]
    meta(it, ["living", "dining", "bedroom"],
         ["fireplace", "fire surround", "mantelpiece", "mantel", "hearth", "chimney breast", {"gas": "gas fire", "electric": "inset electric", "grate": "open fire"}[kind],
          {"gas": "inset fire", "electric": "inset fire", "grate": "victorian"}[kind], "coal effect", "heater"],
         family="fire_surround", variant={"en": variant},
         slots=[{"id": "fire", "kind": "glow", "name": {"en": slot_name}, "domains": domains}],
         role_names={surround: "frame"}, **extra)
    add("amluto.living", it)


# ------------------------------------------------------------------------------------------------------- radios (living)

def dab_radio() -> None:
    W, D, H = 0.25, 0.12, 0.165
    it = L("dab_radio", "DAB radio", (W, D, H), "media")
    b = -D / 2
    it.rb(-W / 2, W / 2, 0, 0.15, b + 0.01, D / 2 - 0.004, WOOD, 0.15)
    it.rb(-0.115, 0.03, 0.02, 0.13, D / 2 - 0.006, D / 2, FABRIC, 0.2)  # the speaker cloth
    it.bx(0.045, 0.115, 0.085, 0.125, D / 2 - 0.006, D / 2, "#14161a")  # the display surround
    it.lit("box", 0.08, D / 2 - 0.002, 0.06, 0.004, 0.092, 0.026, "#8fd3ff", "radio")
    for x in (0.055, 0.08, 0.105):
        it.cylz(x, D / 2 - 0.003, 0.006, 0.012, 0.067, DARK)
    it.cylz(0.08, D / 2 - 0.004, 0.008, 0.032, 0.035, METAL)  # the tuning dial
    it.post(W / 2 - 0.02, b + 0.006, 0.006, 0.15, H, CHROME)  # the aerial, pushed down
    it.rb(-0.09, 0.09, 0.15, 0.16, b + 0.035, b + 0.075, DARK, 0.4)  # the carry handle
    meta(it, ["kitchen", "bedroom", "living", "office", "utility"], ["dab radio", "digital radio", "smart radio", "kitchen radio", "fm radio", "internet radio", "roberts", "pure"],
         family="radio", variant={"en": "DAB / smart radio"}, mount="surface", electric=True, watts=6,
         slots=[{"id": "radio", "kind": "glow", "name": {"en": "Radio"}, "domains": ["media_player", "switch", "input_boolean"]}])
    add("amluto.living", it)


def clock_radio() -> None:
    W, D, H = 0.2, 0.1, 0.085
    it = L("clock_radio", "Clock radio", (W, D, H), "media")
    it.p("loft", 0, -0.005, W, D - 0.01, 0, 0.08, DARK, tz=-0.012, td=D - 0.03)
    it.bx(-0.085, 0.085, 0.015, 0.068, D / 2 - 0.012, D / 2 - 0.006, "#0b0b0c")  # the display window
    for i, x in enumerate((-0.06, -0.025, 0.025, 0.06)):
        it.lit("box", x, D / 2 - 0.006, 0.026, 0.004, 0.025, 0.035, "#ff4a3a", "radio")
    it.lit("sphere", 0.0, D / 2 - 0.006, 0.006, 0.004, 0.035, 0.006, "#ff4a3a", "radio")
    for x in (-0.06, -0.02, 0.02, 0.06):
        it.bx(x - 0.015, x + 0.015, 0.08, 0.085, -0.03, -0.012, "#3a3d42")  # buttons on top
    meta(it, ["bedroom", "kids", "kitchen"], ["clock radio", "alarm clock", "bedside radio", "fm radio", "dab radio", "alarm"],
         family="radio", variant={"en": "Clock radio"}, mount="surface", electric=True, watts=4,
         slots=[{"id": "radio", "kind": "glow", "name": {"en": "Radio"}, "domains": ["media_player", "switch", "input_boolean"]}])
    add("amluto.living", it)


# ------------------------------------------------------------------------------------------------------- curtains (decor)

# UK ready-made pairs: the width of each curtain (fits a pole or track about that long) and the drop
CURTAINS = [(117, 137), (168, 183), (229, 229)]


def pleats(it: L, x0: float, x1: float, y0: float, y1: float, zc: float, dia: float, color: str = FABRIC, **kw) -> None:
    """Folds of a curtain between x0 and x1: cylinders side by side, every other one a little forward."""
    n = max(2, round((x1 - x0) / (dia * 0.9)))
    step = (x1 - x0 - dia) / (n - 1)
    for i in range(n):
        x = x0 + dia / 2 + i * step
        it.post(x, zc + (dia * 0.3 if i % 2 else -dia * 0.1), dia, y0, y1, color, **kw)


def curtains(mount: str, width_cm: int, drop_cm: int) -> None:
    pole = mount == "pole"
    w, drop = width_cm / 100, drop_cm / 100
    W = round(w + (0.16 if pole else 0.04), 3)
    D = 0.15 if pole else 0.14
    H = round(drop + (0.08 if pole else 0.04), 3)
    it = L(f"curtains_{mount}_{width_cm}x{drop_cm}", f"Curtains on a {mount}, pair {width_cm} × {drop_cm} cm", (W, D, H), "deco")
    b = -D / 2
    top = H - 0.04
    if pole:
        it.cylx(0, b + 0.08, w + 0.06, 0.028, top, WOOD)
        for s in (-1, 1):
            it.ball(s * (W / 2 - 0.045), b + 0.08, 0.07, top, WOOD)  # finials
            it.bx(s * (w / 2 - 0.03) - 0.015, s * (w / 2 - 0.03) + 0.015, top - 0.04, top + 0.015, b, b + 0.08, WOOD)  # brackets
        zc, y1 = b + 0.08, top - 0.02
    else:
        it.bx(-W / 2, W / 2, H - 0.03, H, b + 0.02, b + 0.05, WHITE, edges="faint")
        for x in (-w / 2 + 0.1, 0.0, w / 2 - 0.1):
            it.bx(x - 0.015, x + 0.015, H - 0.035, H, b, b + 0.02, WHITE)
        zc, y1 = b + 0.07, H - 0.03
    # each curtain drawn back to its side, its folds gathered into about a third of the width
    gather = w * 0.3
    dia = 0.075 if drop >= 1.8 else 0.065
    for s in (-1, 1):
        a, c = (-w / 2, -w / 2 + gather) if s < 0 else (w / 2 - gather, w / 2)
        pleats(it, a, c, 0.0, y1, zc, dia)
        if not pole:
            it.bx(a, c, y1 - 0.075, y1, zc - 0.03, zc + 0.03, FABRIC)  # pencil-pleat heading tape
    rect_symbol(it, [(-W / 2, W / 2, b + 0.06, b + 0.11, True)])
    wall_y = {137: 0.95, 183: 0.5, 229: 0.0}[drop_cm]
    meta(it, ["living", "bedroom", "dining", "kids", "office", "nursery"],
         ["curtains", "drapes", f"{mount}", "ready made", "pencil pleat" if not pole else "eyelet", "window dressing", "blackout", f"{drop_cm} cm drop"],
         family=f"curtains_{mount}", variant={"en": f"{width_cm} × {drop_cm} cm"}, mount="wall", wall_y=wall_y,
         colors={FABRIC: "#7b8ea6" if pole else "#b59a6a"}, role_names={FABRIC: "fabric"})
    add("amluto.decor", it)


def curtain_motor() -> None:
    """Motorised curtains on a track: drawn closed, the folds draw back to the ends as the cover opens."""
    W, D, H = 2.0, 0.14, 2.33
    it = L("curtain_motor", "Motorised curtains on a track", (W, D, H), "deco")
    b = -D / 2
    it.bx(-W / 2, W / 2 - 0.12, H - 0.035, H, b + 0.02, b + 0.055, WHITE, edges="faint")
    it.rb(W / 2 - 0.12, W / 2, H - 0.06, H, b + 0.012, b + 0.07, WHITE, 0.3)  # the motor at the right end
    it.p("sphere", W / 2 - 0.06, b + 0.07, 0.012, 0.006, H - 0.04, 0.012, GREEN_LED)
    for x in (-0.85, 0.0, 0.75):
        it.bx(x - 0.015, x + 0.015, H - 0.04, H, b, b + 0.02, WHITE)
    for s in (-1, 1):
        a, c = (-W / 2 + 0.01, -0.005) if s < 0 else (0.005, W / 2 - 0.01)
        pleats(it, a, c, 0.0, H - 0.035, b + 0.07, 0.075)
    rect_symbol(it, [(-W / 2, W / 2, b + 0.02, b + 0.055, True), (-W / 2, W / 2, b + 0.05, b + 0.11, False)])
    meta(it, ["living", "bedroom", "dining", "office", "nursery"],
         ["motorised curtains", "electric curtains", "curtain track", "smart curtains", "cover", "drapes", "somfy", "switchbot", "eve motionblinds"],
         mount="wall", wall_y=0.0, electric=True, colors={FABRIC: "#8a6f8f"}, role_names={FABRIC: "fabric", WHITE: "frame"})
    add("amluto.decor", it)


# ---------------------------------------------------------------------------------------------------- printers (office)

INKS = [("ink_black", "Black ink", "#1a1a1a"), ("ink_cyan", "Cyan ink", "#1fa3d6"), ("ink_magenta", "Magenta ink", "#d0287a"), ("ink_yellow", "Yellow ink", "#f2c81f")]
LEVEL_DOMAINS = ["sensor", "number", "input_number"]
STATUS_DOMAINS = ["sensor", "binary_sensor", "switch"]


def printer_inkjet() -> None:
    W, D, H = 0.45, 0.37, 0.2
    it = L("printer_inkjet_aio", "Inkjet printer, all-in-one", (W, D, H), "office")
    b = -D / 2
    it.rb(-W / 2, W / 2, 0, 0.15, b, D / 2 - 0.03, DARK, 0.1)
    it.rb(-W / 2 + 0.005, W / 2 - 0.005, 0.15, 0.19, b + 0.005, D / 2 - 0.05, "#2f3237", 0.15)  # the scanner lid
    it.bx(-0.2, 0.2, 0.19, 0.192, b + 0.02, D / 2 - 0.08, "#3a3e44")
    it.bx(-0.19, 0.19, 0.03, 0.06, D / 2 - 0.03, D / 2, "#26282c")  # the output tray, pulled out
    it.bx(-0.105, 0.105, 0.055, 0.06, D / 2 - 0.08, D / 2 - 0.005, WHITE)  # a printed sheet
    it.bx(-0.2, 0.2, 0.065, 0.075, D / 2 - 0.034, D / 2 - 0.03, "#111214")  # the paper slot
    # the control panel: screen, status light and the four ink gauges
    it.p("loft", 0.13, D / 2 - 0.045, 0.16, 0.03, 0.1, 0.045, "#26282c", tz=D / 2 - 0.05, td=0.02)
    it.bx(0.08, 0.15, 0.112, 0.138, D / 2 - 0.035, D / 2 - 0.031, "#6fb4ff", glow=True)
    it.p("sphere", 0.185, D / 2 - 0.033, 0.012, 0.006, 0.118, 0.012, GREEN_LED, bind={"slot": "status", "kind": "blink"})
    for i, (sid, _, col) in enumerate(INKS):
        it.bx(-0.19 + i * 0.022, -0.176 + i * 0.022, 0.085, 0.13, D / 2 - 0.031, D / 2 - 0.029, col, bind={"slot": sid, "kind": "level"})
    it.bx(-0.196, -0.104, 0.08, 0.135, D / 2 - 0.032, D / 2 - 0.031, "#1a1c20")
    meta(it, ["office", "study", "bedroom", "kids", "living"], ["printer", "inkjet", "all in one", "scanner", "copier", "ipp", "ink levels", "epson", "hp", "canon", "brother"],
         family="printer", variant={"en": "Inkjet all-in-one"}, mount="surface", electric=True, watts=15,
         slots=[{"id": "status", "kind": "status", "name": {"en": "Printer status"}, "domains": STATUS_DOMAINS},
                *({"id": sid, "kind": "level", "name": {"en": n}, "domains": LEVEL_DOMAINS} for sid, n, _ in INKS)])
    add("amluto.office", it)


def printer_laser() -> None:
    W, D, H = 0.42, 0.4, 0.36
    it = L("printer_laser_aio", "Laser printer, all-in-one", (W, D, H), "office")
    b = -D / 2
    it.rb(-W / 2, W / 2, 0, 0.27, b, D / 2 - 0.01, WHITE, 0.08)
    it.bx(-0.2, 0.2, 0.02, 0.1, D / 2 - 0.012, D / 2, "#e3e5e8", edges="faint")  # the paper cassette
    it.bx(-0.06, 0.06, 0.05, 0.065, D / 2 - 0.004, D / 2, DARK)
    it.bx(-0.19, 0.19, 0.2, 0.21, b + 0.06, D / 2 - 0.06, "#2f3237")  # the output bay
    it.bx(-0.1, 0.1, 0.21, 0.214, b + 0.1, D / 2 - 0.08, WHITE)
    it.rb(-W / 2 + 0.005, W / 2 - 0.005, 0.27, 0.31, b + 0.005, D / 2 - 0.03, "#dfe2e6", 0.15)  # the scanner
    it.p("loft", 0, b + 0.16, 0.38, 0.28, 0.31, 0.05, "#cfd3d8", tz=b + 0.15, td=0.24)  # the document feeder
    it.p("loft", 0.11, D / 2 - 0.03, 0.18, 0.04, 0.2, 0.06, "#2f3237", tz=D / 2 - 0.035, td=0.03)  # the control panel
    it.bx(0.05, 0.15, 0.225, 0.25, D / 2 - 0.02, D / 2 - 0.016, "#6fb4ff", glow=True)
    it.p("sphere", 0.18, D / 2 - 0.018, 0.012, 0.006, 0.232, 0.012, GREEN_LED, bind={"slot": "status", "kind": "blink"})
    it.bx(-0.19, -0.11, 0.135, 0.15, D / 2 - 0.012, D / 2 - 0.01, "#1a1c20")
    it.bx(-0.188, -0.112, 0.137, 0.148, D / 2 - 0.01, D / 2 - 0.006, "#1a1a1a", bind={"slot": "toner", "kind": "level"})
    meta(it, ["office", "study", "bedroom"], ["printer", "laser printer", "mono laser", "all in one", "scanner", "copier", "toner", "ipp", "brother", "hp"],
         family="printer", variant={"en": "Laser all-in-one"}, mount="surface", electric=True, watts=400,
         slots=[{"id": "status", "kind": "status", "name": {"en": "Printer status"}, "domains": STATUS_DOMAINS},
                {"id": "toner", "kind": "level", "name": {"en": "Toner"}, "domains": LEVEL_DOMAINS}])
    add("amluto.office", it)


# ------------------------------------------------------------------------------------------------------ laptops (office)

LAPTOP_DOMAINS = ["device_tracker", "binary_sensor", "switch", "input_boolean", "sensor"]
ALU = "#b9bec4"


def laptop_lid(it: L, hz: float, hy: float, tilt_deg: float, length: float = 0.21) -> None:
    """The lid hinged at (hz, hy), leaning back by tilt_deg from upright: the shell and its lit screen."""
    t = math.radians(tilt_deg)
    dz, dy = -length * math.sin(t), length * math.cos(t)
    nz, ny = 0.006 * math.cos(t), 0.006 * math.sin(t)  # the lid's thickness, towards the front
    it.side_band([(hz, hy), (hz + dz, hy + dy), (hz + dz + nz, hy + dy + ny), (hz + nz, hy + ny)], 0, 0.32, ALU)
    a, c = 0.012, length - 0.012
    p0 = (hz + nz + a * -math.sin(t), hy + ny + a * math.cos(t))
    p1 = (hz + nz + c * -math.sin(t), hy + ny + c * math.cos(t))
    it.side_band([p0, p1, (p1[0] + 0.0015 * math.cos(t), p1[1] + 0.0015 * math.sin(t)), (p0[0] + 0.0015 * math.cos(t), p0[1] + 0.0015 * math.sin(t))],
                 0, 0.29, "#7fb4ff", bind={"slot": "screen", "kind": "glow"})


class LL(L):
    def side_band(self, pts, x_c, thick, color, **kw):
        self.poly(pts, x_c, thick, color, axis="x", **kw)


def laptop(form: str) -> None:
    names = {"open": ("laptop_open", "Laptop, open", (0.33, 0.3, 0.225)), "closed": ("laptop_closed", "Laptop, closed", (0.33, 0.23, 0.018)),
             "stand": ("laptop_on_stand", "Laptop on a riser stand", (0.33, 0.3, 0.37))}
    lid, name, size = names[form]
    it = LL(lid, name, size, "office")
    W, D, H = size
    slots: list[dict]
    if form == "closed":
        it.rb(-W / 2, W / 2, 0.0, 0.017, -D / 2, D / 2, ALU, 0.3)
        it.bx(-W / 2 + 0.01, W / 2 - 0.01, 0.0085, 0.0095, -D / 2 + 0.005, D / 2 - 0.004, "#8e949a")  # the seam
        it.p("sphere", 0.0, D / 2 - 0.003, 0.004, 0.004, 0.004, 0.004, GREEN_LED, bind={"slot": "status", "kind": "blink"})
        slots = [{"id": "status", "kind": "status", "name": {"en": "Charging"}, "domains": LAPTOP_DOMAINS}]
    elif form == "open":
        z0, z1 = -0.095, 0.135
        it.rb(-W / 2, W / 2, 0.0, 0.016, z0, z1, ALU, 0.3)
        it.bx(-0.14, 0.14, 0.016, 0.0175, z0 + 0.015, z0 + 0.115, "#1d1f23")  # keyboard
        it.bx(-0.055, 0.055, 0.016, 0.017, z1 - 0.085, z1 - 0.012, "#a6abb1")  # trackpad
        laptop_lid(it, z0, 0.012, 15)
        slots = [{"id": "screen", "kind": "glow", "name": {"en": "Screen"}, "domains": LAPTOP_DOMAINS}]
    else:
        # an aluminium riser: two side plates and the sloping top, the laptop on it, lid open
        k = math.tan(math.radians(22))
        zf, zb = 0.135, -0.1
        y_at = lambda z: 0.03 + (zf - z) * k  # noqa: E731
        for s in (-1, 1):
            it.side_band([(zf, 0.0), (zb + 0.02, 0.0), (zb, y_at(zb)), (zf, y_at(zf) + 0.008)], s * 0.12, 0.006, METAL)
        it.side_band([(zf, y_at(zf)), (zb, y_at(zb)), (zb, y_at(zb) + 0.006), (zf, y_at(zf) + 0.006)], 0, 0.25, METAL)
        it.bx(-0.13, 0.13, 0.0, 0.006, zb + 0.02, zf, METAL)
        lo = 0.006
        it.side_band([(zf + 0.01, y_at(zf + 0.01) + lo), (zb - 0.015, y_at(zb - 0.015) + lo), (zb - 0.015, y_at(zb - 0.015) + lo + 0.016), (zf + 0.01, y_at(zf + 0.01) + lo + 0.016)], 0, 0.33, ALU)
        it.side_band([(zf - 0.03, y_at(zf - 0.03) + lo + 0.016), (zb + 0.02, y_at(zb + 0.02) + lo + 0.016), (zb + 0.02, y_at(zb + 0.02) + lo + 0.0175), (zf - 0.03, y_at(zf - 0.03) + lo + 0.0175)], 0, 0.28, "#1d1f23")
        laptop_lid(it, zb - 0.015, y_at(zb - 0.015) + lo + 0.012, 8, 0.21)
        slots = [{"id": "screen", "kind": "glow", "name": {"en": "Screen"}, "domains": LAPTOP_DOMAINS}]
    variant = {"open": "Open", "closed": "Closed", "stand": "On a riser stand"}[form]
    meta(it, ["office", "study", "bedroom", "kitchen", "living", "kids"], ["laptop", "notebook", "computer", "macbook", "chromebook", "pc", "device tracker", "work from home"],
         family="laptop", variant={"en": variant}, mount="surface", electric=True, watts=45, slots=slots)
    add("amluto.office", it)


# ------------------------------------------------------------------------------------------------ filing cabinets (office)

FILING_GREY = "#9aa0a6"


def filing_cabinet(n: int) -> None:
    W, D = 0.47, 0.62
    H = {2: 0.71, 3: 1.02, 4: 1.32}[n]
    it = L(f"filing_cabinet_{n}", f"Filing cabinet, {n} drawers", (W, D, H), "office")
    b, f = -D / 2, D / 2
    t = 0.012
    # the steel carcass, open at the front for the drawers
    it.bx(-W / 2, -W / 2 + t, 0.0, H, b, f - 0.022, METAL, edges="faint")
    it.bx(W / 2 - t, W / 2, 0.0, H, b, f - 0.022, METAL, edges="faint")
    it.bx(-W / 2, W / 2, H - t, H, b, f - 0.022, METAL)
    it.bx(-W / 2 + t, W / 2 - t, 0.0, 0.05, b, f - 0.022, METAL)  # plinth
    it.bx(-W / 2 + t, W / 2 - t, 0.05, H - t, b, b + t, "#5f656b")  # back
    pitch = (H - 0.05 - 0.02) / n
    slots = []
    labels = {0: "Top drawer", n - 1: "Bottom drawer"}
    for i in range(n):
        y1 = H - 0.02 - i * pitch
        y0 = y1 - pitch + 0.006
        sid = f"drawer_{i + 1}"
        bnd = {"slot": sid, "kind": "slide", "amount": 0.7}
        it.bx(-W / 2 + 0.003, W / 2 - 0.003, y0, y1, f - 0.022, f, METAL, bind=bnd, edges="faint")
        yc = y1 - 0.07
        it.bx(-0.09, 0.09, yc - 0.012, yc + 0.012, f - 0.004, f, "#3a3e44", bind=bnd)  # handle bar
        it.bx(-0.05, 0.05, yc + 0.03, yc + 0.06, f - 0.003, f, "#d8dbde", bind=bnd)  # label holder
        # the drawer's box behind its front: a bottom and two sides
        it.bx(-W / 2 + t + 0.01, W / 2 - t - 0.01, y0 + 0.02, y0 + 0.03, b + 0.04, f - 0.022, "#7c8288", bind=bnd)
        for s in (-1, 1):
            x = s * (W / 2 - t - 0.015)
            it.bx(x - 0.005, x + 0.005, y0 + 0.02, y1 - 0.04, b + 0.04, f - 0.022, "#7c8288", bind=bnd)
        name = labels.get(i, f"Drawer {i + 1}")
        slots.append({"id": sid, "kind": "drawer", "name": {"en": name}})
    it.cylz(0.17, f - 0.008, 0.016, 0.022, H - 0.045, CHROME)  # the lock
    rect_symbol(it, [(-W / 2, W / 2, b, f, True), (-W / 2, W / 2, f - 0.022, f, False)])
    meta(it, ["office", "study", "loft", "utility"], ["filing cabinet", "file cabinet", "foolscap", "steel cabinet", "paperwork", "office storage", "drawers", "lockable"],
         family="filing_cabinet", variant={"en": f"{n} drawers"}, slots=slots, role_names={METAL: "carcass"})
    add("amluto.office", it)


# -------------------------------------------------------------------------------------------- shower, scale, tap (k-b)

def electric_shower(kw_: float) -> None:
    W, D, H = 0.42, 0.14, 1.0
    label = f"{kw_:g}".replace(".", "_")
    it = L(f"electric_shower_{label}kw", f"Electric shower {kw_:g} kW", (W, D, H), "bath")
    b = -D / 2
    it.rb(-0.2, 0.03, 0.42, 0.76, b, b + 0.09, WHITE, 0.2, edges="faint")
    it.bx(-0.185, 0.015, 0.47, 0.73, b + 0.092, b + 0.098, "#dfe3e7")
    it.cylz(-0.085, b + 0.11, 0.03, 0.075, 0.58, CHROME)  # temperature knob
    it.cylz(-0.085, b + 0.127, 0.006, 0.05, 0.58, "#e9ecef")
    for x in (-0.15, -0.02):
        it.cylz(x, b + 0.1, 0.01, 0.026, 0.675, "#c8ccd1")  # power and eco buttons
    it.p("sphere", -0.085, b + 0.1, 0.012, 0.008, 0.668, 0.012, GREEN_LED, bind={"slot": "power", "kind": "blink"})  # the running light
    it.post(-0.085, b + 0.05, 0.03, 0.39, 0.42, CHROME)  # the outlet
    # riser rail with its brackets, the slider and the head
    it.post(0.15, b + 0.04, 0.025, 0.04, 0.96, CHROME)
    for y in (0.02, 0.94):
        it.bx(0.13, 0.17, y, y + 0.04, b, b + 0.055, WHITE)
    it.bx(0.13, 0.17, 0.74, 0.79, b + 0.025, b + 0.07, WHITE)
    it.p("loft", 0.15, b + 0.07, 0.03, 0.03, 0.62, 0.22, CHROME, tz=b + 0.095, tw=0.026, td=0.026)  # the handle
    it.cylz(0.15, b + 0.115, 0.03, 0.11, 0.88, CHROME)  # the head
    it.cylz(0.15, b + 0.131, 0.002, 0.09, 0.88, "#e3e7eb")  # its spray plate
    # the hose: from the outlet down in a loop and up into the handle
    it.p("loft", 0.0, b + 0.06, 0.018, 0.018, 0.1, 0.29, "#d7dbdf", tx=-0.085, tz=b + 0.05)
    it.p("loft", 0.0, b + 0.06, 0.018, 0.018, 0.1, 0.52, "#d7dbdf", tx=0.15, tz=b + 0.075)
    it.ball(0.0, b + 0.06, 0.022, 0.1, "#d7dbdf")
    meta(it, ["bath", "ensuite"], ["electric shower", "shower", "triton", "mira", "instant hot water", "shower unit", "riser rail", f"{kw_:g} kw"],
         family="electric_shower", variant={"en": f"{kw_:g} kW"}, mount="wall", wall_y=1.1, electric=True, watts=int(kw_ * 1000),
         slots=[{"id": "power", "kind": "power", "name": {"en": "Shower"}}], role_names={WHITE: "case"})
    add("amluto.kitchen-bath", it)


def smart_scale() -> None:
    W, D, H = 0.3, 0.3, 0.028
    it = L("smart_scale", "Smart bathroom scale", (W, D, H), "bath")
    it.rb(-W / 2, W / 2, 0, 0.02, -D / 2, D / 2, WHITE, 0.4)
    it.rb(-W / 2 + 0.003, W / 2 - 0.003, 0.02, 0.028, -D / 2 + 0.003, D / 2 - 0.003, "#1b1d20", 0.3)  # glass top
    for x in (-0.07, 0.07):
        for z in (-0.06, 0.08):
            it.bx(x - 0.035, x + 0.035, 0.0275, 0.028, z - 0.05, z + 0.05, "#8a9097")  # electrodes
    it.bx(-0.04, 0.04, 0.0275, 0.028, 0.1075, 0.1325, "#cfe6ff", glow=True)  # the display
    it.p("sphere", 0.06, 0.12, 0.008, 0.008, 0.0262, 0.0016, GREEN_LED, bind={"slot": "weight", "kind": "blink"})
    meta(it, ["bath", "ensuite", "bedroom"], ["bathroom scale", "weighing scale", "smart scale", "body fat", "withings", "xiaomi", "weight", "sensor"],
         family="bathroom_scale", variant={"en": "Smart"},
         slots=[{"id": "weight", "kind": "status", "name": {"en": "Weight sensor"}, "domains": ["sensor", "binary_sensor"]}])
    add("amluto.kitchen-bath", it)


def boiling_tap() -> None:
    W, D, H = 0.06, 0.24, 0.36
    it = L("boiling_water_tap", "Boiling-water tap", (W, D, H), "kitchen")
    it.lathe(0, -0.08, 0.06, 0.06, 0.0, 0.03, CHROME, [[1, 0], [1, 0.3], [0.85, 1], [0, 1]])
    it.post(0, -0.08, 0.034, 0.03, 0.3, CHROME)
    it.lit("cyl", 0, -0.08, 0.037, 0.037, 0.215, 0.006, "#ff6a3a", "heating")  # the hot-water ring light
    # the swan neck: up and over to the front, then down to the outlet
    it.p("loft", 0, -0.06, 0.028, 0.028, 0.29, 0.05, CHROME, tz=-0.02)
    it.cylz(0, 0.015, 0.09, 0.026, 0.34, CHROME)
    it.post(0, 0.06, 0.026, 0.26, 0.353, CHROME)
    it.lathe(0, 0.06, 0.032, 0.032, 0.235, 0.03, CHROME, [[0.6, 0], [1, 0.3], [1, 1], [0, 1]])
    it.rb(-0.012, 0.012, 0.16, 0.2, -0.06, -0.018, "#1d1f22", 0.4)  # the child-safe handle
    meta(it, ["kitchen"], ["boiling water tap", "instant boiling", "hot water tap", "quooker", "zip", "kettle tap", "3 in 1 tap", "mixer tap"],
         mount="surface", slots=[{"id": "heating", "kind": "glow", "name": {"en": "Heating"}, "domains": ["switch", "binary_sensor", "sensor", "water_heater", "input_boolean"]}])
    add("amluto.kitchen-bath", it)


def boiling_tank() -> None:
    W, D, H = 0.22, 0.22, 0.44
    it = L("boiling_water_tank", "Boiling-water tank (under sink)", (W, D, H), "kitchen")
    it.lathe(0, 0, 0.2, 0.2, 0.0, 0.36, "#e5e7ea", [[0.9, 0], [1, 0.05], [1, 0.92], [0.85, 1], [0, 1]])
    it.lathe(0, 0, 0.13, 0.13, 0.36, 0.04, "#2f3237", [[1, 0], [0.9, 1], [0, 1]])
    it.lit("sphere", 0, 0.09, 0.014, 0.01, 0.37, 0.014, "#ff6a3a", "power")
    for x, col in ((-0.035, COPPER), (0.0, "#3a7bd5"), (0.035, "#d2463a")):
        it.post(x, -0.03, 0.012, 0.4, H, col)
    it.post(0.08, 0.06, 0.06, 0.05, 0.32, "#cfd3d8")  # the filter cartridge
    meta(it, ["kitchen"], ["boiling water tank", "boiler tank", "quooker tank", "under sink", "instant boiling", "hot water", "2.2 kw"],
         electric=True, watts=2200, slots=[{"id": "power", "kind": "power", "name": {"en": "Heating"}}])
    add("amluto.kitchen-bath", it)


# ------------------------------------------------------------------------------------------------- heaters (devices)

HEAT_DOMAINS = ["climate", "switch", "sensor", "binary_sensor", "input_boolean"]


def storage_heater(watts: int) -> None:
    W = {1700: 0.7, 2550: 0.9, 3400: 1.1}[watts]
    D, H = 0.17, 0.73
    it = L(f"storage_heater_{watts}", f"Night storage heater {watts / 1000:g} kW", (W, D, H), "heating")
    b = -D / 2
    it.bx(-W / 2 + 0.06, W / 2 - 0.06, 0.0, 0.06, b + 0.02, b + 0.15, "#3a3d41")  # plinth recess
    for s in (-1, 1):
        it.bx(s * (W / 2 - 0.08) - 0.02, s * (W / 2 - 0.08) + 0.02, 0.0, 0.06, b, b + 0.17, "#3a3d41")  # feet
    it.rb(-W / 2, W / 2, 0.06, 0.62, b, b + 0.15, OFFWHITE, 0.08, edges="faint")
    it.p("loft", 0, b + 0.075, W, 0.15, 0.62, 0.11, OFFWHITE, tz=b + 0.06, td=0.12)  # the sloping top
    it.bx(-W / 2 + 0.05, W / 2 - 0.15, 0.55, 0.61, b + 0.15, b + 0.158, "#2a2c2f")  # the outlet grille
    for y in (0.565, 0.58, 0.595):
        it.lit("box", -0.05, b + 0.16, W - 0.22, 0.004, y - 0.003, 0.004, "#ff7a2a", "heat", 2)
    it.bx(W / 2 - 0.13, W / 2 - 0.02, 0.53, 0.61, b + 0.15, b + 0.153, "#dcd8cf")  # the control panel
    for x in (W / 2 - 0.105, W / 2 - 0.05):
        it.cylz(x, b + 0.158, 0.012, 0.035, 0.575, "#5b6066")  # input and output dials
    it.lit("sphere", W / 2 - 0.0775, b + 0.155, 0.01, 0.006, 0.596, 0.01, "#ffb02a", "heat", 1)
    it.bx(-W / 2 + 0.02, W / 2 - 0.02, 0.1, 0.104, b + 0.15, b + 0.152, "#d8d4cb")  # crease line
    meta(it, ["living", "hall", "bedroom", "dining", "landing"], ["storage heater", "night storage", "economy 7", "off peak", "dimplex", "quantum", "electric heater", f"{watts / 1000:g} kw"],
         family="storage_heater", variant={"en": f"{watts / 1000:g} kW"}, electric=True, watts=watts,
         slots=[{"id": "heat", "kind": "glow", "name": {"en": "Charging"}, "domains": HEAT_DOMAINS}])
    add("amluto.devices", it)


def fan_heater() -> None:
    W, D, H = 0.25, 0.15, 0.3
    it = L("fan_heater_2kw", "Fan heater 2 kW", (W, D, H), "heating")
    it.rb(-W / 2, W / 2, 0.02, 0.29, -D / 2, D / 2, WHITE, 0.25, edges="faint")
    for s in (-1, 1):
        it.bx(s * 0.08 - 0.03, s * 0.08 + 0.03, 0.0, 0.02, -0.06, 0.06, "#3a3d41")
    it.rb(-0.1, 0.1, 0.06, 0.24, D / 2 - 0.006, D / 2, "#26282b", 0.2)  # the outlet
    it.lit("box", 0, D / 2 - 0.007, 0.17, 0.004, 0.08, 0.14, "#ff6a2a", "heat")
    for i in range(6):
        y = 0.075 + i * 0.03
        it.bx(-0.1, 0.1, y, y + 0.006, D / 2 - 0.004, D / 2, "#3a3d41")  # grille bars
    for x in (-0.06, 0.06):
        it.post(x, -0.02, 0.03, 0.29, H, "#5b6066")  # thermostat and power knobs
    meta(it, ["living", "bedroom", "office", "bath", "garage", "hobby"], ["fan heater", "electric heater", "portable heater", "space heater", "2 kw", "smart plug", "heater"],
         family="portable_heater", variant={"en": "Fan heater 2 kW"}, electric=True, watts=2000,
         slots=[{"id": "heat", "kind": "glow", "name": {"en": "Heater"}, "domains": HEAT_DOMAINS}])
    add("amluto.devices", it)


def convector_heater() -> None:
    W, D, H = 0.62, 0.22, 0.46
    it = L("convector_heater_2kw", "Convector heater 2 kW", (W, D, H), "heating")
    for s in (-1, 1):
        it.rb(s * 0.24 - 0.03, s * 0.24 + 0.03, 0.0, 0.03, -D / 2, D / 2, "#3a3d41", 0.3)  # feet
        it.bx(s * 0.24 - 0.012, s * 0.24 + 0.012, 0.03, 0.07, -0.02, 0.02, "#3a3d41")
    it.rb(-W / 2, W / 2, 0.06, 0.46, -0.045, 0.045, WHITE, 0.15, edges="faint")
    it.bx(-0.28, 0.18, 0.42, 0.455, 0.045, 0.048, "#2a2c2f")  # top outlet
    for i in range(5):
        x = -0.26 + i * 0.1
        it.lit("box", x, 0.0, 0.06, 0.06, 0.459, 0.001, "#ff7a2a", "heat", None)
    it.bx(-0.28, 0.18, 0.08, 0.11, 0.045, 0.048, "#2a2c2f")  # bottom inlet
    it.bx(0.2, 0.29, 0.2, 0.42, 0.045, 0.05, "#e2e4e6")  # control panel
    it.cylz(0.245, 0.055, 0.012, 0.045, 0.37, "#5b6066")
    for y in (0.29, 0.25):
        it.bx(0.225, 0.265, y - 0.012, y + 0.012, 0.05, 0.056, "#3a3d41")  # rocker switches
    it.lit("sphere", 0.245, 0.052, 0.01, 0.006, 0.215, 0.01, "#ffb02a", "heat", 1)
    meta(it, ["living", "bedroom", "office", "conservatory", "garage", "hall"], ["convector heater", "electric heater", "portable heater", "panel heater", "turbo", "2 kw", "heater"],
         family="portable_heater", variant={"en": "Convector 2 kW"}, electric=True, watts=2000,
         slots=[{"id": "heat", "kind": "glow", "name": {"en": "Heater"}, "domains": HEAT_DOMAINS}])
    add("amluto.devices", it)


def humidifier() -> None:
    W, D, H = 0.22, 0.22, 0.36
    it = L("humidifier_nursery", "Nursery humidifier", (W, D, H), "heating")
    it.lathe(0, 0, 0.22, 0.22, 0.0, 0.08, WHITE, [[0.8, 0], [1, 0.4], [0.95, 1], [0, 1]])
    it.lit("cyl", 0, 0, 0.205, 0.205, 0.07, 0.012, "#ffd6a8", "light", 1)  # night light ring
    it.lathe(0, 0, 0.2, 0.2, 0.08, 0.2, GLASS, [[0.95, 0], [1, 0.5], [0.9, 1], [0, 1]])  # the tank
    it.lathe(0, 0, 0.17, 0.17, 0.085, 0.17, "#8fc7e8", [[1, 0], [1, 1], [0, 1]], bind={"slot": "tank", "kind": "level"})
    it.lathe(0, 0, 0.18, 0.18, 0.28, 0.04, WHITE, [[1, 0], [0.7, 1], [0, 1]])
    it.post(0, 0, 0.04, 0.3, 0.32, "#cfd8e0")  # mist nozzle
    it.lit("lathe", 0, 0, 0.07, 0.07, 0.32, 0.04, "#eef6ff", "running", 2, profile=[[0.4, 0], [1, 0.5], [0.6, 1], [0, 1]])
    it.cylz(0.0, 0.1, 0.01, 0.03, 0.04, "#9aa0a6")  # the dial
    meta(it, ["nursery", "kids", "bedroom"], ["humidifier", "cool mist", "ultrasonic", "baby", "nursery", "air quality", "night light"],
         electric=True, watts=25,
         slots=[{"id": "running", "kind": "power", "name": {"en": "Humidifier"}, "domains": ["humidifier", "switch", "fan", "input_boolean", "binary_sensor"]},
                {"id": "light", "kind": "glow", "name": {"en": "Night light"}},
                {"id": "tank", "kind": "level", "name": {"en": "Water level"}, "domains": ["sensor", "number", "input_number", "humidifier"]}])
    add("amluto.devices", it)


def radiator_cover(width_mm: int) -> None:
    W, D, H = width_mm / 1000, 0.19, 0.82
    it = L(f"radiator_cover_{width_mm}", f"Radiator cover {width_mm // 10} cm", (W, D, H), "heating")
    b, f = -D / 2, D / 2
    t = 0.018
    it.rb(-W / 2, W / 2, H - 0.02, H, b, f, WHITE, 0.3, edges="faint")  # the top shelf
    for x0, x1 in ((-W / 2, -W / 2 + t), (W / 2 - t, W / 2)):
        it.bx(x0, x1, 0.0, H - 0.02, b, f - 0.005, WHITE)
    for x0, x1 in ((-W / 2 + t, -W / 2 + t + 0.05), (W / 2 - t - 0.05, W / 2 - t)):
        it.bx(x0, x1, 0.1, H - 0.08, f - t, f - 0.005, WHITE)  # stiles
    it.bx(-W / 2 + t, W / 2 - t, 0.0, 0.1, f - t, f - 0.005, WHITE)  # the plinth rail
    it.bx(-W / 2 + t, W / 2 - t, H - 0.08, H - 0.02, f - t, f - 0.005, WHITE)  # the top rail
    # the square lattice
    gx0, gx1 = -W / 2 + t + 0.05, W / 2 - t - 0.05
    nx = max(3, round((gx1 - gx0) / 0.09))
    for i in range(1, nx):
        x = gx0 + (gx1 - gx0) * i / nx
        it.bx(x - 0.006, x + 0.006, 0.1, H - 0.08, f - 0.014, f - 0.008, WHITE)
    for j in range(1, 7):
        y = 0.1 + (H - 0.18) * j / 7
        it.bx(gx0, gx1, y - 0.006, y + 0.006, f - 0.014, f - 0.008, WHITE)
    rect_symbol(it, [(-W / 2, W / 2, b, f, False)])
    meta(it, ["living", "hall", "dining", "bedroom", "landing", "kids"], ["radiator cover", "radiator cabinet", "radiator shelf", "lattice", "grille", "mdf", "heating"],
         family="radiator_cover", variant={"en": f"{width_mm // 10} cm"}, surface=True)
    add("amluto.devices", it)


# ---------------------------------------------------------------------------------------- vented system (devices)

def cold_water_tank(kind: str) -> None:
    if kind == "cws":
        W, D, H = 0.86, 0.6, 0.62
        it = L("cold_water_tank_227", "Cold water storage tank", (W, D, H), "heating")
        variant, tags = "227 litres (loft)", ["cold water tank", "cws tank", "loft tank", "cistern", "storage cistern", "vented system", "header tank", "50 gallon"]
    else:
        W, D, H = 0.48, 0.34, 0.42
        it = L("feed_expansion_tank", "Feed and expansion tank", (W, D, H), "heating")
        variant, tags = "18 litres (loft)", ["feed and expansion", "f and e tank", "header tank", "expansion tank", "loft tank", "vented system", "open vent"]
    body_h = H - (0.06 if kind == "cws" else 0.12)
    it.p("loft", 0, 0, W - 0.08, D - 0.06, 0.0, body_h, "#1c1d1f", tw=W - 0.02, td=D - 0.02, edges="faint")
    it.rb(-W / 2, W / 2, body_h, body_h + 0.03, -D / 2, D / 2, "#26282b", 0.3)  # the lid
    # a level gauge on the front
    gx = -W / 2 + 0.14
    zf = (D - 0.02) / 2 + 0.004
    it.bx(gx - 0.02, gx + 0.02, 0.04, body_h - 0.05, zf - 0.004, zf + 0.004, GLASS)
    it.bx(gx - 0.014, gx + 0.014, 0.045, body_h - 0.09, zf + 0.004, zf + 0.006, "#3a8fd0", bind={"slot": "level", "kind": "level"})
    if kind == "cws":
        it.cylx(W / 2 - 0.15, -0.05, 0.3, 0.022, body_h - 0.08, "#e9e9e9")  # the overflow
        it.post(W / 2 - 0.05, 0.12, 0.022, body_h - 0.1, H, COPPER)  # mains in to the float valve
        it.cylx(-W / 2 + 0.1, 0.1, 0.2, 0.028, 0.06, COPPER)  # the cold feed out
        it.cylx(-W / 2 + 0.1, -0.1, 0.2, 0.022, 0.06, COPPER)
    else:
        # the open vent pipe hooks over the tank; the cold feed and overflow at the bottom
        it.post(W / 2 - 0.07, 0.0, 0.022, body_h + 0.03, H - 0.01, COPPER)
        it.cylx(W / 2 - 0.11, 0.0, 0.1, 0.022, H - 0.02, COPPER)
        it.post(W / 2 - 0.15, 0.0, 0.022, body_h - 0.05, H - 0.01, COPPER)
        it.post(W / 2 - 0.09, -0.08, 0.015, body_h - 0.03, H - 0.04, COPPER)  # the float valve feed
        it.cylx(-W / 2 + 0.06, 0.06, 0.12, 0.022, 0.05, COPPER)
    rect_symbol(it, [(-W / 2, W / 2, -D / 2, D / 2, False)])
    meta(it, ["loft", "utility", "plantroom"], tags + ["water level"], family=it.id, variant={"en": variant},
         slots=[{"id": "level", "kind": "level", "name": {"en": "Water level"}}])
    add("amluto.devices", it)


# ------------------------------------------------------------------------------------------------- oil and LPG (devices)

OIL_GREEN = "#2f5d3a"


def oil_tank(litres: int) -> None:
    W, D, H = {1000: (1.65, 0.95, 1.25), 1800: (2.0, 1.2, 1.45), 2500: (2.25, 1.35, 1.75)}[litres]
    it = L(f"oil_tank_bunded_{litres}", f"Heating oil tank, bunded {litres:,} l", (W, D, H), "energy")
    b, f = -D / 2, D / 2
    it.rb(-W / 2 + 0.02, W / 2 - 0.02, 0.0, H - 0.05, b + 0.02, f - 0.02, OIL_GREEN, 0.18, edges="faint")
    for y in (0.28, H * 0.52, H * 0.76):
        it.rb(-W / 2, W / 2, y, y + 0.05, b, f, "#2a5434", 0.4)  # moulded ribs round the tank
    it.post(-W / 4, 0, 0.42, H - 0.08, H - 0.02, "#244a2e")  # the manhole lid
    it.rb(W / 4 - 0.12, W / 4 + 0.12, H - 0.06, H, -0.1, 0.1, "#244a2e", 0.3)  # the fill point box
    it.post(W / 4 + 0.25, 0.0, 0.05, H - 0.06, H, "#1a1c1e")  # the vent
    it.rb(-W / 4 + 0.3, -W / 4 + 0.42, H - 0.05, H, -0.06, 0.06, "#e9e9e9", 0.3)  # the level sensor on top
    # a sight gauge on the front: the oil level fills it
    it.bx(W / 2 - 0.2, W / 2 - 0.12, 0.36, H - 0.4, f - 0.008, f - 0.003, GLASS)
    it.bx(W / 2 - 0.19, W / 2 - 0.13, 0.37, H - 0.41, f - 0.003, f, "#d6a32c", bind={"slot": "level", "kind": "level"})
    it.rb(-W / 2 + 0.1, -W / 2 + 0.3, 0.06, 0.24, f - 0.03, f, "#244a2e", 0.3)  # the outlet cabinet
    rect_symbol(it, [(-W / 2, W / 2, b, f, True)])
    meta(it, ["garden"], ["oil tank", "heating oil", "kerosene", "bunded tank", "off grid", "oilfox", "watchman", "apollo", "oil level", f"{litres} litres"],
         family="oil_tank", variant={"en": f"{litres:,} l"}, slots=[{"id": "level", "kind": "level", "name": {"en": "Oil level"}}])
    add("amluto.devices", it)


def lpg_pair() -> None:
    W, D, H = 0.95, 0.45, 1.32
    it = L("lpg_cylinders_47kg_pair", "LPG cylinders, pair (47 kg)", (W, D, H), "energy")
    b = -D / 2
    for s, sid in ((-1, "level_left"), (1, "level_right")):
        x = s * 0.26
        it.lathe(x, 0.02, 0.375, 0.375, 0.0, 1.17, "#c8342c", [[0.92, 0], [1, 0.03], [1, 0.85], [0.82, 0.95], [0.4, 1], [0, 1]])
        it.lathe(x, 0.02, 0.24, 0.24, 1.15, 0.13, "#c8342c", [[1, 0], [1, 1], [0.85, 1], [0.85, 0.15], [0, 0.15]])  # the collar
        it.post(x, 0.02, 0.05, 1.16, 1.23, "#c2a13a")  # the valve
        it.bx(x - 0.02, x + 0.02, 0.15, 0.95, 0.205, 0.208, "#3a3a3a")  # the level strip's backing
        it.bx(x - 0.015, x + 0.015, 0.16, 0.94, 0.208, 0.212, "#4ec27a", bind={"slot": sid, "kind": "level"})
        it.p("loft", x * 0.85, 0.0, 0.016, 0.016, 1.2, 0.08, "#2a2a2a", tx=s * 0.06, tz=b + 0.05)  # pigtail
    it.rb(-0.08, 0.08, 1.24, 1.32, b, b + 0.06, "#9aa0a6", 0.3)  # the automatic changeover valve
    it.bx(-0.45, 0.45, 0.75, 0.78, b, b + 0.01, METAL)  # the chain bracket rail
    for s in (-1, 1):
        it.cylx(s * 0.26, -0.18, 0.3, 0.012, 0.77, "#7a7f85")  # restraining chains
    rect_symbol(it, [(-0.45, -0.07, -0.17, 0.21, False), (0.07, 0.45, -0.17, 0.21, False)])
    meta(it, ["garden"], ["lpg", "propane", "gas bottle", "gas cylinder", "47 kg", "off grid", "calor", "flogas", "changeover", "gas level"],
         slots=[{"id": "level_left", "kind": "level", "name": {"en": "Left cylinder"}}, {"id": "level_right", "kind": "level", "name": {"en": "Right cylinder"}}])
    add("amluto.devices", it)


# ------------------------------------------------------------------------------------------------- sensors (devices)

def mmwave_sensor() -> None:
    W, D, H = 0.07, 0.035, 0.07
    it = L("mmwave_presence_sensor", "mmWave presence sensor", (W, D, H), "tech")
    it.rb(-W / 2, W / 2, 0, H, -D / 2, D / 2 - 0.004, WHITE, 0.3)
    it.rb(-0.025, 0.025, 0.012, 0.058, D / 2 - 0.006, D / 2, "#2a2c30", 0.3)  # the radar window
    it.lit("sphere", 0.0, D / 2 - 0.002, 0.006, 0.004, 0.05, 0.006, "#3a9bff", "presence")
    meta(it, ["living", "bedroom", "office", "bath", "kitchen", "hall", "landing"], ["presence sensor", "mmwave", "radar", "occupancy", "human presence", "aqara fp2", "everything presence", "zigbee", "sensor"],
         family="presence_sensor", variant={"en": "mmWave"}, mount="wall", wall_y=2.1, electric=True, watts=1,
         slots=[{"id": "presence", "kind": "glow", "name": {"en": "Presence"}, "domains": ["binary_sensor", "input_boolean", "sensor"]}])
    add("amluto.devices", it)


def temp_display() -> None:
    W, D, H = 0.065, 0.022, 0.065
    it = L("temperature_humidity_sensor", "Temperature and humidity sensor with display", (W, D, H), "tech")
    it.rb(-W / 2, W / 2, 0, H, -D / 2, D / 2 - 0.002, WHITE, 0.25)
    it.bx(-0.026, 0.026, 0.012, 0.055, D / 2 - 0.003, D / 2, "#d9dcd6")  # e-ink face
    for x in (-0.014, 0.0):
        it.bx(x - 0.005, x + 0.005, 0.032, 0.05, D / 2 - 0.002, D / 2, "#2b2d30")  # temperature digits
    it.bx(0.01, 0.018, 0.042, 0.05, D / 2 - 0.002, D / 2, "#2b2d30")
    for x in (-0.012, -0.004):
        it.bx(x - 0.003, x + 0.003, 0.016, 0.026, D / 2 - 0.002, D / 2, "#2b2d30")  # humidity digits
    meta(it, ["living", "bedroom", "kids", "nursery", "office", "bath", "kitchen", "loft"], ["temperature sensor", "humidity sensor", "thermometer", "hygrometer", "e ink", "zigbee", "aqara", "sensor"],
         family="climate_sensor", variant={"en": "With display"}, mount="wall", wall_y=1.5)
    add("amluto.devices", it)


def smart_button() -> None:
    W, D, H = 0.05, 0.05, 0.016
    it = L("smart_button", "Smart button", (W, D, H), "tech")
    it.lathe(0, 0, W, D, 0, H, WHITE, [[0.95, 0], [1, 0.4], [0.85, 1], [0, 1]])
    it.lathe(0, 0, 0.03, 0.03, 0.013, 0.003, "#e6e8ea", [[1, 0], [0.9, 1], [0, 1]])
    meta(it, ["living", "bedroom", "kitchen", "hall", "office", "kids"], ["smart button", "wireless switch", "scene button", "zigbee button", "ikea shortcut", "aqara", "sensor", "event"],
         family="smart_button", variant={"en": "Round"}, mount="surface")
    add("amluto.devices", it)


def co2_monitor() -> None:
    W, D, H = 0.11, 0.06, 0.085
    it = L("co2_monitor", "CO2 monitor", (W, D, H), "tech")
    it.p("loft", 0, -0.005, W, D - 0.01, 0, 0.08, WHITE, tz=-0.012, td=D - 0.03)
    it.bx(-0.045, 0.045, 0.022, 0.07, D / 2 - 0.014, D / 2 - 0.01, "#1c1e22")
    it.bx(-0.035, 0.02, 0.04, 0.062, D / 2 - 0.01, D / 2 - 0.008, "#e8f0e8", glow=True)  # the reading
    it.p("sphere", 0.032, D / 2 - 0.009, 0.01, 0.006, 0.045, 0.01, GREEN_LED, bind={"slot": "alert", "kind": "blink"})
    it.bx(-0.04, 0.04, 0.0, 0.006, -0.02, 0.02, "#d0d3d6")
    meta(it, ["office", "bedroom", "living", "kids", "nursery", "study"], ["co2 monitor", "carbon dioxide", "air quality", "ventilation", "aranet", "ndir", "sensor"],
         family="air_quality_monitor", variant={"en": "CO2"}, mount="surface", electric=True, watts=1,
         slots=[{"id": "alert", "kind": "status", "name": {"en": "CO2 alert"}, "domains": ["binary_sensor", "sensor"]}])
    add("amluto.devices", it)


# --------------------------------------------------------------------------------------------- blanket boxes (bedroom)

def blanket_box(kind: str) -> None:
    W, D, H = 1.0, 0.42, 0.46
    if kind == "wood":
        it = L("blanket_box", "Blanket box", (W, D, H), "storage")
        lid = {"slot": "lid", "kind": "open", "hinge": "back", "amount": 80}
        it.bx(-W / 2 + 0.01, W / 2 - 0.01, 0.06, 0.42, -D / 2 + 0.01, D / 2 - 0.01, WOOD, edges="faint")
        it.bx(-W / 2, W / 2, 0.0, 0.07, -D / 2, D / 2, WOOD)  # the plinth
        for x in (-0.25, 0.25):
            it.bx(x - 0.2, x + 0.2, 0.12, 0.37, D / 2 - 0.01, D / 2 - 0.002, "#a57b52")  # panels
        it.rb(-W / 2, W / 2, 0.42, H, -D / 2, D / 2, WOOD, 0.2, bind=lid)
        it.bx(-0.06, 0.06, 0.36, 0.4, D / 2 - 0.002, D / 2, BRASS)  # the escutcheon
        tags = ["blanket box", "storage chest", "linen chest", "end of bed", "trunk", "toy chest", "oak", "pine"]
        variant = "Wooden"
    else:
        it = L("ottoman_storage_bench", "Ottoman storage bench", (W, D, H), "storage")
        lid = {"slot": "lid", "kind": "open", "hinge": "back", "amount": 80}
        it.rb(-W / 2, W / 2, 0.04, 0.38, -D / 2, D / 2, FABRIC, 0.08, edges="faint")
        for sx in (-1, 1):
            for sz in (-1, 1):
                it.post(sx * (W / 2 - 0.05), sz * (D / 2 - 0.05), 0.035, 0.0, 0.045, WOOD)
        it.rb(-W / 2, W / 2, 0.38, H, -D / 2, D / 2, CUSHION, 0.35, bind=lid)
        for x in (-0.3, -0.1, 0.1, 0.3):
            it.ball(x, 0.0, 0.016, H - 0.008, CUSHION, bind=lid)  # buttons
        tags = ["ottoman", "storage bench", "blanket box", "end of bed", "footstool", "upholstered", "storage"]
        variant = "Upholstered"
    meta(it, ["bedroom", "living", "hall", "kids"], tags, family="blanket_box", variant={"en": variant},
         slots=[{"id": "lid", "kind": "contact", "name": {"en": "Lid"}}])
    add("amluto.bedroom", it)


# ---------------------------------------------------------------------------------------------- mobility (household)

def commode() -> None:
    W, D, H = 0.56, 0.54, 0.9
    it = L("commode_chair", "Commode chair", (W, D, H), "household")
    lid = {"slot": "lid", "kind": "open", "hinge": "back", "amount": 95}
    for sx in (-1, 1):
        for sz in (-1, 1):
            it.post(sx * 0.24, sz * 0.22, 0.025, 0.02, 0.48, METAL)
            it.post(sx * 0.24, sz * 0.22, 0.035, 0.0, 0.025, RUBBER)
        it.cylz(sx * 0.24, 0.0, 0.46, 0.022, 0.2, METAL)
        it.post(sx * 0.24, -0.22, 0.025, 0.48, 0.68, METAL)
        it.rb(sx * 0.255 - 0.025, sx * 0.255 + 0.025, 0.66, 0.7, -0.22, 0.2, "#3a3d41", 0.4)  # arms
        it.post(sx * 0.24, 0.17, 0.022, 0.48, 0.66, METAL)
    it.rb(-0.23, 0.23, 0.46, 0.5, -0.22, 0.22, "#3c6e91", 0.3)  # padded seat with an aperture
    it.lathe(0, 0.0, 0.32, 0.28, 0.33, 0.13, WHITE, [[0.8, 0], [1, 0.8], [1, 1], [0, 1]])  # the pan
    it.rb(-0.23, 0.23, 0.5, 0.53, -0.21, 0.22, "#3c6e91", 0.3, bind=lid)  # the lid seat
    it.rb(-0.22, 0.22, 0.6, 0.9, -0.27, -0.23, "#3c6e91", 0.3)  # backrest
    it.post(-0.24, -0.25, 0.022, 0.6, 0.88, METAL)
    it.post(0.24, -0.25, 0.022, 0.6, 0.88, METAL)
    meta(it, ["bedroom", "bath"], ["commode", "toilet chair", "bedside commode", "care", "mobility", "later living", "incontinence"],
         slots=[{"id": "lid", "kind": "contact", "name": {"en": "Lid"}}])
    add("amluto.household", it)


def bed_lever() -> None:
    W, D, H = 0.46, 0.7, 0.95
    it = L("bed_lever", "Bed lever (grab handle)", (W, D, H), "household")
    # a frame slides under the mattress (towards -z, into the bed); the handle loop stands at the bed's side
    zf = D / 2 - 0.04
    for x in (-0.2, 0.2):
        it.cylz(x, -0.02, D - 0.1, 0.025, 0.43, METAL)  # under the mattress
        it.post(x, zf, 0.028, 0.0, H - 0.02, METAL)  # the uprights, to the floor
        it.post(x, zf, 0.045, 0.0, 0.02, RUBBER)
    it.cylx(0, zf, 0.43, 0.028, H - 0.014, METAL)
    it.cylx(0, zf, 0.43, 0.028, 0.6, METAL)
    it.rb(-0.12, 0.12, H - 0.04, H, zf - 0.025, zf + 0.025, "#3a3d41", 0.5)  # the foam grip
    it.cylx(0, -D / 2 + 0.06, 0.43, 0.025, 0.43, METAL)
    it.cylx(0, 0.1, 0.43, 0.025, 0.43, METAL)
    meta(it, ["bedroom"], ["bed lever", "bed rail", "bed handle", "grab handle", "bed stick", "mobility", "later living", "care"])
    add("amluto.household", it)


def bath_lift() -> None:
    W, D, H = 0.62, 0.7, 0.75
    it = L("bath_lift", "Bath lift", (W, D, H), "bath")
    # the base on suction feet, the lifting scissors, the seat with its side flaps and the backrest
    it.rb(-0.18, 0.18, 0.0, 0.06, -0.3, 0.3, WHITE, 0.3)
    for sx in (-1, 1):
        for sz in (-1, 1):
            it.post(sx * 0.15, sz * 0.27, 0.05, 0.0, 0.012, "#8fb5c9")
        it.p("loft", sx * 0.1, -0.2, 0.04, 0.04, 0.06, 0.34, "#dfe3e7", tz=0.18)
        it.p("loft", sx * 0.1, 0.18, 0.04, 0.04, 0.06, 0.34, "#dfe3e7", tz=-0.2)
    it.rb(-0.2, 0.2, 0.4, 0.45, -0.3, 0.32, WHITE, 0.3, edges="faint")
    for s in (-1, 1):
        it.rb(s * 0.255 - 0.055, s * 0.255 + 0.055, 0.42, 0.44, -0.2, 0.25, "#8fb5c9", 0.4)  # side flaps
    it.p("loft", 0, -0.3, 0.38, 0.05, 0.45, 0.3, WHITE, tz=-0.32)
    it.rb(-0.07, 0.07, 0.62, 0.7, -0.35, -0.31, "#3c6e91", 0.3)  # the hand control in its holder
    meta(it, ["bath", "ensuite"], ["bath lift", "bath seat", "bathing aid", "lifter", "mangar", "mobility", "later living", "access"])
    add("amluto.household", it)


def chair_raisers() -> None:
    W, D, H = 0.56, 0.56, 0.11
    it = L("chair_raisers", "Chair raisers, set of four", (W, D, H), "household")
    for sx in (-1, 1):
        for sz in (-1, 1):
            it.lathe(sx * 0.23, sz * 0.23, 0.1, 0.1, 0.0, H, "#e8e6e1", [[1, 0], [0.75, 0.9], [0.75, 1], [0.55, 1], [0.55, 0.75], [0, 0.75]])
    meta(it, ["living", "bedroom", "dining"], ["chair raisers", "furniture raisers", "leg risers", "bed raisers", "mobility", "later living", "access"])
    add("amluto.household", it)


def careline_unit() -> None:
    W, D, H = 0.24, 0.17, 0.065
    it = L("careline_alarm", "Careline alarm unit with pendant", (W, D, H), "household")
    it.p("loft", -0.03, -0.005, 0.18, 0.16, 0.0, 0.06, WHITE, tz=-0.015, td=0.13)
    it.lathe(-0.03, 0.02, 0.07, 0.07, 0.035, 0.03, "#d32f2f", [[1, 0], [0.9, 1], [0, 1]])  # the big red button
    it.bx(-0.1, -0.06, 0.04, 0.05, 0.04, 0.06, "#2a8f4a")  # the green cancel button
    it.p("sphere", 0.035, 0.055, 0.01, 0.008, 0.04, 0.01, GREEN_LED, bind={"slot": "status", "kind": "blink"})
    it.lathe(0.09, 0.03, 0.045, 0.045, 0.0, 0.016, WHITE, [[1, 0], [1, 0.6], [0.8, 1], [0, 1]])  # the pendant
    it.lathe(0.09, 0.03, 0.03, 0.03, 0.016, 0.004, "#d32f2f", [[1, 0], [0.8, 1], [0, 1]])
    it.p("loft", 0.09, 0.0, 0.004, 0.004, 0.0, 0.006, "#3a3d41", tx=0.11, tz=-0.07)  # its lanyard
    meta(it, ["living", "hall", "bedroom"], ["careline", "telecare", "lifeline", "pendant alarm", "personal alarm", "community alarm", "later living", "safety"],
         mount="surface", electric=True, watts=3, slots=[{"id": "status", "kind": "status", "name": {"en": "Alarm"}, "domains": ["binary_sensor", "sensor", "switch"]}])
    add("amluto.household", it)


# --------------------------------------------------------------------------------------------------------------- build

RELEASE_NOTES = {
    "amluto.living": "Fire surrounds with mantel and hearth: inset gas, inset electric and open grate (flames flicker with a climate, switch or light); DAB radio and clock radio (#629).",
    "amluto.decor": "Curtains on a pole and on a track in UK drops 137, 183 and 229 cm; motorised curtains that draw back with a cover (#629).",
    "amluto.office": "Inkjet and laser printers with status and ink levels, laptop open, closed and on a stand, filing cabinets with 2, 3 and 4 live drawers (#629).",
    "amluto.kitchen-bath": "Electric showers 8.5, 9.5 and 10.5 kW, smart bathroom scale, boiling-water tap and its tank under the sink (#629).",
    "amluto.devices": "Storage heaters, fan and convector heaters, humidifier, radiator covers, vented system tanks, oil tanks, LPG, small sensors (#629).",
    "amluto.bedroom": "Blanket box and upholstered ottoman bench with lids that lift with a contact (#629).",
    "amluto.household": "Mobility aids, second round: commode, bed lever, bath lift, chair raisers, careline alarm unit (#629).",
}


def build() -> None:
    for k in ("gas", "electric", "grate"):
        fire_surround(k)
    dab_radio()
    clock_radio()
    for mount in ("pole", "track"):
        for w, d in CURTAINS:
            if mount == "track" and w == 117:
                continue
            curtains(mount, w, d)
    curtain_motor()
    printer_inkjet()
    printer_laser()
    for form in ("open", "closed", "stand"):
        laptop(form)
    for n in (2, 3, 4):
        filing_cabinet(n)
    for k in (8.5, 9.5, 10.5):
        electric_shower(k)
    smart_scale()
    boiling_tap()
    boiling_tank()
    for w in (1700, 2550, 3400):
        storage_heater(w)
    fan_heater()
    convector_heater()
    humidifier()
    for mm in (780, 1120, 1520):
        radiator_cover(mm)
    cold_water_tank("cws")
    cold_water_tank("fe")
    for litres in (1000, 1800, 2500):
        oil_tank(litres)
    lpg_pair()
    mmwave_sensor()
    temp_display()
    smart_button()
    co2_monitor()
    blanket_box("wood")
    blanket_box("ottoman")
    commode()
    bed_lever()
    bath_lift()
    chair_raisers()
    careline_unit()


# each touched pack's release before this ticket; the generator sets the next one, so a second run changes nothing
BASE_RELEASE = {"amluto.living": 7, "amluto.decor": 6, "amluto.office": 7, "amluto.kitchen-bath": 7, "amluto.devices": 7, "amluto.bedroom": 7, "amluto.household": 7}


def main() -> None:
    build()
    if BAD:
        raise SystemExit("\n".join(BAD))
    for pack, items in PACKS.items():
        note = f"Release {BASE_RELEASE[pack] + 1}: {RELEASE_NOTES[pack]}"
        if len(note) > 200:
            raise SystemExit(f"{pack}: release note is {len(note)} characters")
        add_items(pack, items, BASE_RELEASE[pack] + 1, note)


if __name__ == "__main__":
    main()
