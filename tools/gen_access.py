"""Add the later living and access items of #607 to the bundled pack amluto.household.

    python tools/gen_access.py

Our own designs from boxes, cylinders, spheres, lathes, lofts, rounded boxes and poly parts, at true UK sizes. The items
go into the pack's library-section folders (stairs, household, bath, seating, bed, table, architecture); the pack's
other items stay as they are (`add_items` writes only these files, by id).

Live parts (see docs/packs.md):

* Stairlift: the carriage travels along the rail (bind kind `travel`, 1.11.0) from a position % (sensor, number, cover)
  or a binary (on = at the top); its seat, arms and footrest fold up while it is parked at either end.
* Through-floor lift: the car travels up one storey (`travel` straight up); the item cuts its aperture into the floor
  above (`hole` with an `opening`), like a stair.
* Riser recliner: the backrest leans back and the leg rest swings up (`open`) from a cover or a switch.
* Profiling bed: the backrest section lifts (`open`, hinged at its foot end) from a cover or a switch.
* Walk-in bath: the door opens with a door contact.
"""

from __future__ import annotations

from gen_festive import FI
from pack_builder import add_items

BAD: list[str] = []

WHITE = "white"
METAL = "metal"
DARK = "dark"
FABRIC = "fabric"
CUSHION = "cushion"
WOOD = "wood"
CHROME = "#c9d0d6"
RUBBER = "#2a2d31"
ACCENT_RED = "#c0392b"

# the domains an entity that says where a lift is may come from: a position %, a cover, or on/off (top/bottom)
POSITION_DOMAINS = ["sensor", "number", "input_number", "cover", "binary_sensor", "input_boolean", "switch"]
MOTOR_DOMAINS = ["cover", "switch", "input_boolean", "binary_sensor", "number", "input_number"]


class A(FI):
    """An item that refuses a part sticking out of its box (the builder would clamp it quietly)."""

    def p(self, shape, cx, cz, w, d, y, h, color, **kw):  # type: ignore[override]
        eps = 0.0015
        if abs(cx) + w / 2 > self.W / 2 + eps or abs(cz) + d / 2 > self.D / 2 + eps or y < -eps or y + h > self.H + eps:
            BAD.append(f"{self.id}: part {shape} x={cx:.3f} z={cz:.3f} w={w:.3f} d={d:.3f} y={y:.3f} h={h:.3f} leaves the box ({self.W}x{self.D}x{self.H})")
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

    def wheel(self, cx, cz, dia, width, yc, tyre=RUBBER, hub=METAL, hub_share=0.55):
        """A wheel on an axle across the item (x): a tyre and a hub a little proud of it."""
        self.cylx(cx, cz, width, dia, yc, tyre)
        self.cylx(cx, cz, width * 1.15, dia * hub_share, yc, hub)

    def side_band(self, pts, x_c, thick, color, **kw):
        """A poly side view (z, y) pushed across x (centred on x_c)."""
        self.poly(pts, x_c, thick, color, axis="x", **kw)


def meta(it: A, rooms, tags, **extra) -> A:
    m: dict = {"room": rooms, "tags": [t for t in tags if len(t) <= 30][:12]}
    m.update(extra)
    it.meta = m
    return it


ITEMS: list[A] = []


# ------------------------------------------------------------------------------------------------------------ stairlift

STAIR = {
    "W": 3.6, "D": 0.74, "H": 3.0,
    "ext": 0.45,  # the rail runs this far onto the floor in front of the first riser
    "slope": 0.8,  # rise over going of the stair (38.7 degrees: 200 mm risers on 250 mm goings)
    "riser": 0.2, "going": 0.25,
    "rail_over": 0.16,  # the rail's underside above the stair's nosing line
    "rail_h": 0.11, "rail_d": 0.075,
    "car": -1.52,  # the carriage's middle at the bottom (parked)
    "travel": 3.1,  # how far it goes along the item's width to the top
}


def stairlift() -> None:
    S = STAIR
    W, D, H = S["W"], S["D"], S["H"]
    it = A("stairlift_straight", "Stairlift, straight stair", (W, D, H), "stairs")
    xl = -W / 2
    x0 = xl + S["ext"]  # the first nosing
    k = S["slope"]

    def nosing(x: float) -> float:
        return S["riser"] + k * (x - x0)

    def rail_u(x: float) -> float:
        return nosing(x) + S["rail_over"]

    def tread(x: float) -> float:
        return 0.0 if x < x0 else S["riser"] * (int((x - x0) / S["going"]) + 1)

    back = -D / 2
    rz0, rz1 = back + 0.03, back + 0.03 + S["rail_d"]
    xa, xb = xl + 0.01, W / 2 - 0.01
    # the rail: an aluminium extrusion along the pitch, a dark toothed rack on its top, end caps
    it.poly([(xa, rail_u(xa)), (xb, rail_u(xb)), (xb, rail_u(xb) + S["rail_h"]), (xa, rail_u(xa) + S["rail_h"])],
            (rz0 + rz1) / 2, rz1 - rz0, "white", axis="z", edges="faint")
    it.poly([(xa + 0.03, rail_u(xa + 0.03) + S["rail_h"]), (xb - 0.03, rail_u(xb - 0.03) + S["rail_h"]),
             (xb - 0.03, rail_u(xb - 0.03) + S["rail_h"] + 0.012), (xa + 0.03, rail_u(xa + 0.03) + S["rail_h"] + 0.012)],
            rz0 + 0.022, 0.03, DARK, axis="z")
    for x, y in ((xa, rail_u(xa)), (xb - 0.02, rail_u(xb - 0.02))):
        it.bx(x, x + 0.02, y, y + S["rail_h"] + 0.012, rz0 - 0.005, rz1 + 0.005, DARK)
    # brackets standing on the floor and the treads
    for x in (-1.6, -0.62, 0.36, 1.34):
        y0 = tread(x)
        it.post(x, (rz0 + rz1) / 2, 0.035, y0, rail_u(x) + 0.01, METAL)
        it.bx(x - 0.045, x + 0.045, y0, y0 + 0.012, rz0 - 0.01, rz1 + 0.01, DARK)
    # the charging strips the carriage parks on, at both ends
    for x in (S["car"], S["car"] + S["travel"]):
        it.bx(x - 0.12, x + 0.12, rail_u(x) - 0.012, rail_u(x), rz0 + 0.01, rz1 - 0.01, "#c49a2c")

    run = [round(S["travel"] / W, 5), round(S["travel"] * k / H, 5), 0]
    car = {"slot": "position", "kind": "travel", "run": run}
    seat = {**car, "fold": 85, "hinge": "back"}
    arms = {**car, "fold": 88, "hinge": "back"}
    foot = {**car, "fold": 80, "hinge": "back"}
    xc = S["car"]
    # the carriage: a drive housing round the rail, the seat bracket and the backrest on it
    it.rb(xc - 0.17, xc + 0.17, 0.20, 0.50, back + 0.01, back + 0.22, WHITE, 0.18, bind=car, edges="faint")
    it.bx(xc - 0.12, xc + 0.12, 0.27, 0.33, back + 0.215, back + 0.225, DARK, bind=car)  # the diagnostic display panel
    it.p("sphere", xc + 0.09, back + 0.222, 0.016, 0.008, 0.42, 0.016, "#2fa05a", bind=car)  # the power light
    it.bx(xc - 0.15, xc + 0.15, 0.48, 0.52, back + 0.2, back + 0.38, DARK, bind=car)  # the seat bracket
    it.post(xc, back + 0.3, 0.06, 0.40, 0.48, DARK, bind=car)  # the swivel
    it.bx(xc - 0.15, xc + 0.15, 0.47, 0.98, back + 0.185, back + 0.21, DARK, bind=car)  # the back frame
    it.rb(xc - 0.21, xc + 0.21, 0.54, 1.08, back + 0.20, back + 0.30, FABRIC, 0.35, bind=car)  # the backrest
    for s in (-1, 1):
        it.bx(xc + s * 0.21 - 0.015, xc + s * 0.21 + 0.015, 0.76, 0.84, back + 0.22, back + 0.30, DARK, bind=car)  # arm pivots
    # the seat: folds up in front of the backrest while parked
    it.bx(xc - 0.19, xc + 0.19, 0.52, 0.54, back + 0.30, back + 0.69, DARK, bind=seat)
    it.rb(xc - 0.21, xc + 0.21, 0.54, 0.62, back + 0.30, back + 0.71, FABRIC, 0.4, bind=seat)
    # the arms (a rocker switch on the right one) fold up beside the backrest
    for s in (-1, 1):
        it.rb(xc + s * 0.245 - 0.03, xc + s * 0.245 + 0.03, 0.78, 0.835, back + 0.30, back + 0.62, DARK, 0.35, bind=arms)
    it.post(xc + 0.245, back + 0.58, 0.022, 0.835, 0.865, ACCENT_RED, bind=arms)
    # the footrest: folds up against the carriage
    it.rb(xc - 0.15, xc + 0.15, 0.20, 0.23, back + 0.25, back + 0.49, DARK, 0.3, bind=foot)
    it.bx(xc - 0.15, xc + 0.15, 0.23, 0.245, back + 0.47, back + 0.49, DARK, bind=foot)
    it.symbol = [
        {"shape": "rect", "x": 0, "z": round((rz0 + rz1) / 2 / D, 4), "w": round((xb - xa) / W, 4), "d": round((rz1 - rz0) / D, 4), "fill": True},
        {"shape": "rect", "x": round(xc / W, 4), "z": round((back + 0.37) / D, 4), "w": round(0.46 / W, 4), "d": round(0.72 / D, 4)},
        {"shape": "line", "x1": round(xc / W, 4), "z1": round((back + 0.40) / D, 4), "x2": round((xc + S["travel"]) / W, 4), "z2": round((back + 0.40) / D, 4)},
    ]
    meta(it, ["hall", "landing"], ["stair lift", "chair lift", "stairs", "mobility", "access", "later living", "accessible", "rail", "disability"],
         slots=[{"id": "position", "name": {"en": "Stairlift position"}, "domains": POSITION_DOMAINS}],
         role_names={"white": "case", "fabric": "seat", "dark": "frame"})
    ITEMS.append(it)


# ------------------------------------------------------------------------------------------------- through-floor lift

def through_floor_lift() -> None:
    W, D, H = 1.05, 1.0, 2.6
    it = A("through_floor_lift", "Through-floor lift", (W, D, H), "architecture")
    car = {"slot": "floor", "kind": "travel", "run": [0, 1, 0]}
    # two guide rails at the back, wall-fixed, floor to ceiling
    for s in (-1, 1):
        it.bx(s * 0.47 - 0.035, s * 0.47 + 0.035, 0, H, -0.5, -0.44, METAL, edges="faint")
    it.bx(-0.44, 0.44, 0, 0.012, -0.44, 0.47, DARK)  # the floor plate it parks on
    # the car: floor, roof (it fills the aperture upstairs), glass sides and door, a solid back, corner posts
    x0, x1, z0, z1 = -0.43, 0.43, -0.42, 0.46
    it.bx(x0, x1, 0.012, 0.08, z0, z1, DARK, bind=car)
    it.bx(x0, x1, 1.94, 2.0, z0, z1, WHITE, bind=car, edges="faint")
    it.bx(x0, x1, 0.08, 1.94, z0, z0 + 0.03, WHITE, bind=car)
    for a, b in ((x0, x0 + 0.04), (x1 - 0.04, x1)):
        # a glass side between corner posts
        it.bx(a + 0.014, b - 0.014, 0.08, 1.94, z0 + 0.03, z1 - 0.04, "glass", bind=car)
        it.bx(a, b, 0.08, 1.94, z1 - 0.04, z1, WHITE, bind=car)
        it.bx(a, b, 0.08, 1.94, z0, z0 + 0.04, WHITE, bind=car)
    it.bx(x0 + 0.04, x1 - 0.04, 0.08, 1.94, z1 - 0.025, z1 - 0.01, "glass", bind=car)  # the door
    it.bx(x1 - 0.12, x1 - 0.09, 0.95, 1.12, z1 - 0.008, z1, DARK, bind=car)  # the door handle
    it.bx(x0 + 0.015, x0 + 0.03, 0.90, 0.93, z0 + 0.10, z1 - 0.12, METAL, bind=car)  # the grab rail inside
    it.bx(x1 - 0.03, x1 - 0.015, 0.95, 1.20, z0 + 0.15, z0 + 0.27, DARK, bind=car)  # the control panel
    it.p("sphere", x1 - 0.035, z0 + 0.21, 0.015, 0.03, 1.10, 0.03, "#2fa05a", bind=car)
    it.symbol = [
        {"shape": "rect", "x": 0, "z": 0.02, "w": round(0.86 / W, 4), "d": round(0.88 / D, 4)},
        {"shape": "line", "x1": round(-0.43 / W, 4), "z1": round(-0.42 / D, 4), "x2": round(0.43 / W, 4), "z2": round(0.46 / D, 4)},
        {"shape": "line", "x1": round(0.43 / W, 4), "z1": round(-0.42 / D, 4), "x2": round(-0.43 / W, 4), "z2": round(0.46 / D, 4)},
    ]
    g = 0.012
    ring = [[(x0 - g) / W, (z0 - g) / D], [(x1 + g) / W, (z0 - g) / D], [(x1 + g) / W, (z1 + g) / D], [(x0 - g) / W, (z1 + g) / D]]
    meta(it, ["hall", "living", "landing", "bedroom"], ["home lift", "lift", "elevator", "through floor", "access", "mobility", "later living", "wheelchair"],
         hole=True, opening=[[[round(a, 4), round(b, 4)] for a, b in ring]],
         slots=[{"id": "floor", "name": {"en": "Lift position"}, "domains": POSITION_DOMAINS}],
         role_names={"white": "case", "glass": "windows", "metal": "frame"})
    ITEMS.append(it)


# ---------------------------------------------------------------------------------------------------------- grab rails

def grab_rail(length_mm: int) -> None:
    L = length_mm / 1000
    W, D, H = L + 0.04, 0.085, 0.08
    it = A(f"grab_rail_{length_mm}", f"Grab rail {length_mm} mm", (W, D, H), "household")
    half = W / 2
    it.cylx(0, 0.01, L - 0.03, 0.035, 0.04, WHITE)
    for s in (-1, 1):
        x = s * (half - 0.04)
        it.cylz(x, -D / 2 + 0.008, 0.016, 0.075, 0.04, WHITE)  # wall flange
        it.cylz(x, -0.015, 0.05, 0.03, 0.04, WHITE)  # stand-off
        it.cylx(s * (half - 0.0275), 0.01, 0.025, 0.035, 0.04, WHITE)  # the bend round the end
    meta(it, ["bath", "ensuite", "cloakroom", "hall"], ["grab bar", "support rail", "bathroom", "access", "mobility", "later living", "assisted"],
         mount="wall", wall_y=0.9, family="grab_rail", variant={"en": f"{length_mm} mm"})
    ITEMS.append(it)


def grab_rail_angled() -> None:
    W, D, H = 0.62, 0.085, 0.36
    it = A("grab_rail_angled", "Grab rail, angled 135°", (W, D, H), "household")
    t = 0.035
    xa, xb = -0.27, -0.01  # the level leg
    # the level leg, then the leg rising at 45 degrees
    it.cylx((xa + xb) / 2, 0.01, xb - xa, t, 0.04, WHITE)
    rise = H - 0.08
    it.poly([(xb - 0.012, 0.0225), (xb + rise, 0.0225 + rise), (xb + rise, 0.0225 + rise + 0.035 * 1.414), (xb - 0.012, 0.0225 + 0.035 * 1.414)], 0.01, t, WHITE, axis="z")
    for x, y in ((xa, 0.04), (xb + rise - 0.02, 0.04 + rise - 0.02)):
        it.cylz(x, -D / 2 + 0.008, 0.016, 0.075, y, WHITE)
        it.cylz(x, -0.015, 0.05, 0.03, y, WHITE)
    it.cylx(xa - 0.0125, 0.01, 0.025, t, 0.04, WHITE)
    meta(it, ["bath", "ensuite"], ["grab bar", "angled", "135", "shower rail", "bathroom", "access", "mobility", "later living"],
         mount="wall", wall_y=0.75)
    ITEMS.append(it)


def grab_rail_fold_down() -> None:
    W, D, H = 0.1, 0.76, 0.26
    it = A("grab_rail_fold_down", "Fold-down support rail", (W, D, H), "household")
    back = -D / 2
    it.rb(-0.045, 0.045, 0.0, H, back, back + 0.02, WHITE, 0.2)  # wall plate
    it.rb(-0.035, 0.035, 0.07, 0.24, back + 0.02, back + 0.1, WHITE, 0.3)  # hinge block
    # one bent tube: an upper and a lower arm joined at the front
    it.cylz(0, (back + 0.1 + D / 2 - 0.035) / 2, D / 2 - 0.035 - back - 0.1, 0.032, 0.225, WHITE)
    it.cylz(0, (back + 0.1 + D / 2 - 0.035) / 2, D / 2 - 0.035 - back - 0.1, 0.032, 0.085, WHITE)
    it.p("cyl", 0, D / 2 - 0.035, 0.032, 0.07, 0.069, 0.172, WHITE)
    it.cylz(0, D / 2 - 0.25, 0.14, 0.036, 0.225, "#8a9097")  # the grip
    meta(it, ["bath", "ensuite", "cloakroom"], ["drop down rail", "hinged rail", "toilet", "support arm", "doc m", "access", "later living"],
         mount="wall", wall_y=0.68)
    ITEMS.append(it)


# ----------------------------------------------------------------------------------------------------- bathroom aids

def toilet_frame() -> None:
    W, D, H = 0.62, 0.5, 0.76
    it = A("toilet_frame", "Toilet frame", (W, D, H), "bath")
    for s in (-1, 1):
        x = s * 0.27
        it.post(x, 0.2, 0.025, 0.02, 0.72, METAL)  # front leg
        it.post(x, -0.18, 0.025, 0.02, 0.72, METAL)  # back leg
        it.post(x, 0.2, 0.035, 0.0, 0.03, RUBBER)
        it.post(x, -0.18, 0.035, 0.0, 0.03, RUBBER)
        it.cylz(x, 0.01, 0.4, 0.025, 0.71, METAL)
        it.rb(x - 0.03, x + 0.03, 0.715, 0.76, -0.2, 0.23, DARK, 0.4)  # arm pad
        it.cylz(x, 0.01, 0.38, 0.02, 0.25, METAL)  # low side bar
    it.cylx(0, -0.18, 0.54, 0.022, 0.52, METAL)  # the bar across the back, above the pan
    meta(it, ["bath", "ensuite", "cloakroom"], ["toilet surround", "commode frame", "toilet aid", "arms", "access", "mobility", "later living"])
    ITEMS.append(it)


def raised_toilet_seat() -> None:
    W, D, H = 0.4, 0.44, 0.15
    it = A("raised_toilet_seat", "Raised toilet seat", (W, D, H), "bath")
    it.lathe(0, 0.01, 0.38, 0.42, 0.02, 0.13, WHITE, [[0.55, 0], [0.92, 0], [1, 0.75], [0.96, 1], [0.66, 1], [0.58, 0.8], [0.55, 0.1]])
    it.lathe(0, 0.01, 0.3, 0.33, 0.0, 0.03, WHITE, [[0.7, 0], [1, 0], [1, 1], [0.7, 1]])  # spigot into the pan
    for s in (-1, 1):
        it.bx(s * 0.17 - 0.015, s * 0.17 + 0.015, 0.03, 0.09, -0.2, -0.15, "#9aa1a8")  # clamp brackets
    meta(it, ["bath", "ensuite", "cloakroom"], ["toilet raiser", "raised seat", "toilet aid", "access", "mobility", "later living"], mount="surface")
    ITEMS.append(it)


def shower_seat_fold() -> None:
    W, D, H = 0.42, 0.4, 0.33
    it = A("shower_seat_fold", "Shower seat, wall fold-down", (W, D, H), "bath")
    back = -D / 2
    it.rb(-0.2, 0.2, 0.02, 0.33, back, back + 0.02, WHITE, 0.2)  # wall plate
    # slatted seat
    for i in range(5):
        z0 = back + 0.03 + i * 0.074
        it.rb(-0.2, 0.2, 0.28, 0.31, z0, z0 + 0.062, WHITE, 0.4)
    it.bx(-0.19, 0.19, 0.265, 0.28, back + 0.02, D / 2 - 0.01, "#9aa1a8")  # seat frame
    # two folding legs: struts from the wall plate up to the seat's front
    for s in (-1, 1):
        x = s * 0.17
        it.p("loft", x, back + 0.03, 0.02, 0.02, 0.02, 0.245, "#9aa1a8", tx=x, tz=D / 2 - 0.05)
    meta(it, ["bath", "ensuite"], ["shower chair", "fold down seat", "wall seat", "access", "mobility", "later living"], mount="wall", wall_y=0.2)
    ITEMS.append(it)


def walk_in_bath() -> None:
    W, D, H = 1.21, 0.66, 1.0
    it = A("walk_in_bath", "Walk-in bath", (W, D, H), "bath")
    t = 0.06
    x0, x1, z0, z1 = -W / 2, W / 2, -D / 2, D / 2
    door = {"slot": "door", "kind": "open", "hinge": "left", "amount": 90}
    it.bx(x0, x1, 0, 0.08, z0, z1, WHITE)  # plinth
    it.bx(x0, x1, 0.08, H - 0.07, z0, z0 + t, WHITE)  # back wall
    it.bx(x0, x0 + t, 0.08, H - 0.07, z0 + t, z1, WHITE)  # left end
    it.bx(x1 - t, x1, 0.08, H - 0.07, z0 + t, z1, WHITE)  # right end
    # the front: a fixed panel at the right, the door on the left, a sill below it
    dx0, dx1 = x0 + t, x0 + 0.58
    it.bx(dx1, x1 - t, 0.08, H - 0.07, z1 - t, z1, WHITE)
    it.bx(dx0, dx1, 0.08, 0.14, z1 - t, z1, WHITE)
    it.bx(dx0 + 0.004, dx1 - 0.004, 0.14, H - 0.09, z1 - 0.05, z1 - 0.004, WHITE, bind=door, edges="faint")
    it.bx(dx1 - 0.07, dx1 - 0.03, 0.55, 0.75, z1 - 0.004, z1, CHROME, bind=door)  # door lever
    it.bx(dx0 + 0.02, dx1 - 0.02, 0.14, H - 0.11, z1 - t, z1 - 0.05, "#9aa1a8", bind=door)  # door seal
    # the rim round the top, open over the tub
    r = 0.09
    it.rb(x0, x1, H - 0.08, H - 0.04, z0, z0 + r, WHITE, 0.4)
    it.rb(x0, x1, H - 0.08, H - 0.04, z1 - r, z1, WHITE, 0.4)
    it.rb(x0, x0 + r, H - 0.08, H - 0.04, z0 + r - 0.01, z1 - r + 0.01, WHITE, 0.4)
    it.rb(x1 - 0.16, x1, H - 0.08, H - 0.04, z0 + r - 0.01, z1 - r + 0.01, WHITE, 0.4)
    # inside: the tub floor, a moulded seat across the back half, the water
    it.bx(x0 + t, x1 - t, 0.08, 0.14, z0 + t, z1 - t, "#e9ecef")
    it.rb(x0 + t, x1 - t, 0.14, 0.48, z0 + t, z0 + t + 0.26, "#f4f5f2", 0.2)
    # taps and a hand shower on the right end
    for z in (-0.06, 0.06):
        it.post(x1 - 0.08, z, 0.035, H - 0.04, H, CHROME)
    it.p("lathe", x1 - 0.04, 0.0, 0.03, 0.03, H - 0.27, 0.18, CHROME, profile=[[0, 0], [1, 0], [0.7, 0.3], [0.5, 1], [0, 1]])
    meta(it, ["bath", "ensuite"], ["walk in tub", "door bath", "step in bath", "seated bath", "access", "mobility", "later living"],
         slots=[{"id": "door", "kind": "contact"}])
    ITEMS.append(it)


def perching_stool() -> None:
    W, D, H = 0.46, 0.46, 0.8
    it = A("perching_stool", "Perching stool", (W, D, H), "seating")
    # the seat tips forward a little so you lean rather than sit
    it.side_band([(-0.17, 0.66), (0.17, 0.60), (0.17, 0.65), (-0.17, 0.715)], 0, 0.4, CUSHION)
    it.bx(-0.16, 0.16, 0.595, 0.62, -0.15, 0.13, DARK)
    # four splayed legs with rubber ferrules
    for sx in (-1, 1):
        for sz in (-1, 1):
            it.p("loft", sx * 0.2, sz * 0.2, 0.024, 0.024, 0.02, 0.58, METAL, tx=sx * 0.14, tz=sz * 0.13)
            it.post(sx * 0.2, sz * 0.2, 0.035, 0.0, 0.03, RUBBER)
        it.cylz(sx * 0.18, 0.0, 0.36, 0.02, 0.25, METAL)
    # a low back and arms
    it.rb(-0.17, 0.17, 0.72, 0.8, -0.2, -0.17, CUSHION, 0.4)
    for sx in (-1, 1):
        it.post(sx * 0.14, -0.185, 0.02, 0.64, 0.74, METAL)
        it.rb(sx * 0.2 - 0.025, sx * 0.2 + 0.025, 0.76, 0.79, -0.18, 0.08, DARK, 0.4)
        it.post(sx * 0.2, 0.05, 0.02, 0.64, 0.76, METAL)
    meta(it, ["kitchen", "bath", "utility"], ["perch stool", "high stool", "kitchen stool", "sloping seat", "access", "mobility", "later living"])
    ITEMS.append(it)


# ------------------------------------------------------------------------------------------------- recliner, bed, table

def riser_recliner() -> None:
    W, D, H = 0.8, 0.92, 1.06
    it = A("riser_recliner", "Riser recliner chair", (W, D, H), "seating")
    back = {"slot": "recline", "kind": "open", "hinge": "back", "amount": 32}
    legs = {"slot": "recline", "kind": "open", "hinge": "top", "amount": 82}
    z0, z1 = -D / 2, D / 2
    it.bx(-0.33, 0.33, 0.0, 0.1, z0 + 0.12, z1 - 0.08, DARK)  # the lifting base
    it.rb(-0.3, 0.3, 0.1, 0.37, z0 + 0.12, z1 - 0.07, FABRIC, 0.15)  # seat box
    it.rb(-0.29, 0.29, 0.37, 0.5, z0 + 0.2, z1 - 0.03, CUSHION, 0.35)  # seat cushion
    for s in (-1, 1):
        it.rb(s * 0.34 - 0.06, s * 0.34 + 0.06, 0.06, 0.66, z0 + 0.12, z1 - 0.04, FABRIC, 0.3)  # arms
    it.bx(0.4 - 0.004, 0.4, 0.45, 0.58, 0.1, 0.24, DARK)  # the handset on the right arm
    it.bx(0.4 - 0.012, 0.4 - 0.004, 0.53, 0.55, 0.15, 0.19, "#2fa05a")
    # the backrest leans back and the leg rest swings up with the motor
    it.rb(-0.3, 0.3, 0.42, 1.06, z0 + 0.02, z0 + 0.2, FABRIC, 0.25, bind=back)
    it.rb(-0.27, 0.27, 0.58, 0.98, z0 + 0.17, z0 + 0.3, CUSHION, 0.4, bind=back)  # waterfall back cushion
    it.rb(-0.27, 0.27, 0.12, 0.44, z1 - 0.075, z1, FABRIC, 0.3, bind=legs)
    meta(it, ["living", "bedroom"], ["rise and recline", "riser chair", "lift chair", "recliner", "electric chair", "armchair", "later living", "mobility"],
         slots=[{"id": "recline", "name": {"en": "Recline motor"}, "domains": MOTOR_DOMAINS}],
         role_names={"fabric": "fabric", "cushion": "cushion", "dark": "base"})
    ITEMS.append(it)


def profiling_bed() -> None:
    W, D, H = 1.02, 2.16, 0.95
    it = A("profiling_bed", "Profiling bed", (W, D, H), "bed")
    head = {"slot": "head", "kind": "open", "hinge": "bottom", "amount": 55}
    z0, z1 = -D / 2, D / 2
    # castors and the frame
    for sx in (-1, 1):
        for sz in (-1, 1):
            it.cylx(sx * 0.42, sz * 0.95, 0.03, 0.1, 0.05, RUBBER)
            it.post(sx * 0.42, sz * 0.95, 0.03, 0.1, 0.3, METAL)
    it.bx(-0.45, 0.45, 0.28, 0.36, z0 + 0.07, z1 - 0.07, DARK)
    it.bx(-0.44, 0.44, 0.36, 0.42, z0 + 0.07, z1 - 0.07, METAL)
    # head and foot boards in wood
    it.rb(-W / 2, W / 2, 0.1, 0.95, z0, z0 + 0.05, WOOD, 0.2)
    it.rb(-W / 2, W / 2, 0.1, 0.8, z1 - 0.05, z1, WOOD, 0.2)
    # the mattress: a backrest section that lifts, the rest flat
    it.bx(-0.44, 0.44, 0.42, 0.44, z0 + 0.08, z0 + 0.82, METAL, bind=head)
    it.rb(-0.44, 0.44, 0.44, 0.6, z0 + 0.08, z0 + 0.82, WHITE, 0.3, bind=head)
    it.rb(-0.44, 0.44, 0.44, 0.6, z0 + 0.83, z1 - 0.07, WHITE, 0.3)
    it.rb(-0.3, 0.3, 0.6, 0.69, z0 + 0.1, z0 + 0.42, CUSHION, 0.45, bind=head)  # pillow
    # half-length side rails (cot sides), the handset hung on the right one
    for s in (-1, 1):
        x = s * (W / 2 - 0.03)
        for y in (0.68, 0.82):
            it.cylz(x, z0 + 0.6, 0.9, 0.025, y, METAL)
        for z in (z0 + 0.2, z0 + 1.0):
            it.post(x, z, 0.025, 0.4, 0.83, METAL)
    it.rb(W / 2 - 0.02, W / 2, 0.5, 0.68, z0 + 0.7, z0 + 0.77, DARK, 0.4)
    meta(it, ["bedroom"], ["hospital bed", "adjustable bed", "care bed", "electric bed", "single", "later living", "mobility", "nursing"],
         slots=[{"id": "head", "name": {"en": "Backrest motor"}, "domains": MOTOR_DOMAINS}],
         role_names={"wood": "frame", "white": "fabric", "metal": "metal"})
    ITEMS.append(it)


def over_bed_table() -> None:
    W, D, H = 0.82, 0.44, 0.82
    it = A("over_bed_table", "Over-bed table", (W, D, H), "table")
    cx = -0.33
    # a U base on castors under one end, the column, the top reaching over the bed
    for z in (-0.17, 0.17):
        it.cylx(-0.02, z, 0.66, 0.035, 0.07, METAL)
        for x in (-0.33, 0.28):
            it.cylx(x, z, 0.025, 0.06, 0.03, RUBBER)
    it.cylz(cx, 0, 0.34, 0.035, 0.07, METAL)
    it.bx(cx - 0.035, cx + 0.035, 0.09, 0.5, -0.03, 0.03, METAL)
    it.bx(cx - 0.025, cx + 0.025, 0.5, 0.77, -0.02, 0.02, "#d7dbdf")
    it.rb(cx - 0.05, cx + 0.05, 0.42, 0.5, -0.045, 0.045, DARK, 0.3)  # height lever housing
    it.bx(-W / 2 + 0.03, W / 2, 0.77, 0.79, -D / 2, D / 2, DARK)
    it.rb(-W / 2 + 0.03, W / 2, 0.79, 0.81, -D / 2, D / 2, WOOD, 0.3)
    it.bx(-W / 2 + 0.03, W / 2, 0.81, 0.82, D / 2 - 0.015, D / 2, WOOD)  # the lip that stops a cup sliding off
    meta(it, ["bedroom", "living"], ["overbed table", "bed table", "tray table", "adjustable", "later living", "mobility", "care"])
    ITEMS.append(it)


# ------------------------------------------------------------------------------------------------------------ mobility

def wheelchair_manual() -> None:
    W, D, H = 0.66, 0.98, 0.92
    it = A("wheelchair_manual", "Wheelchair, self-propelled", (W, D, H), "household")
    zw = -0.16  # rear axle
    for s in (-1, 1):
        x = s * 0.285
        it.cylx(x, zw, 0.03, 0.6, 0.3, RUBBER)
        it.cylx(x, zw, 0.032, 0.52, 0.3, "#d7dbdf")
        it.cylx(x, zw, 0.06, 0.08, 0.3, DARK)
        it.cylx(s * 0.318, zw, 0.012, 0.54, 0.3, METAL)  # push rim
        # castor and fork at the front
        it.cylx(s * 0.22, 0.25, 0.03, 0.15, 0.075, RUBBER)
        it.post(s * 0.22, 0.25, 0.022, 0.12, 0.25, METAL)
        # side frame: seat rail, front post, back post with push handle
        it.cylz(s * 0.225, 0.02, 0.48, 0.025, 0.47, METAL)
        it.post(s * 0.225, 0.24, 0.025, 0.25, 0.47, METAL)
        it.p("loft", s * 0.225, -0.23, 0.025, 0.025, 0.24, 0.66, METAL, tz=-0.27)
        it.cylz(s * 0.225, -0.335, 0.13, 0.03, 0.89, RUBBER)
        # armrest on two posts
        it.rb(s * 0.245 - 0.03, s * 0.245 + 0.03, 0.68, 0.72, -0.2, 0.12, DARK, 0.4)
        for z in (-0.17, 0.08):
            it.post(s * 0.245, z, 0.02, 0.47, 0.68, METAL)
        # footrest hanger down to the footplate
        it.p("loft", s * 0.17, 0.25, 0.022, 0.022, 0.1, 0.37, METAL, tx=s * 0.17, tz=0.22)
        it.bx(s * 0.09 - 0.08, s * 0.09 + 0.08, 0.08, 0.1, 0.33, 0.48, DARK)  # footplate
    it.bx(-0.22, 0.22, 0.465, 0.495, -0.22, 0.22, FABRIC)  # seat sling
    it.rb(-0.21, 0.21, 0.495, 0.55, -0.2, 0.21, CUSHION, 0.4)  # cushion
    it.p("loft", 0, -0.25, 0.44, 0.025, 0.55, 0.33, FABRIC, tz=-0.28)  # back sling
    meta(it, ["hall", "living", "bedroom"], ["wheel chair", "self propelled", "manual", "folding", "mobility", "access", "disability"],
         family="wheelchair", variant={"en": "Self-propelled"})
    ITEMS.append(it)


def wheelchair_powered() -> None:
    W, D, H = 0.62, 1.06, 1.12
    it = A("wheelchair_powered", "Wheelchair, powered", (W, D, H), "household")
    for s in (-1, 1):
        it.wheel(s * 0.26, 0.0, 0.34, 0.08, 0.17, hub=DARK)  # mid-wheel drive
        it.wheel(s * 0.22, 0.38, 0.15, 0.05, 0.075)
        it.wheel(s * 0.22, -0.4, 0.15, 0.05, 0.075)
    it.rb(-0.2, 0.2, 0.08, 0.4, -0.45, 0.43, DARK, 0.15)  # battery base
    it.rb(-0.21, 0.21, 0.2, 0.36, -0.43, 0.41, "#3c6e91", 0.3)  # shroud
    it.post(0, 0.0, 0.08, 0.4, 0.48, METAL)
    it.rb(-0.24, 0.24, 0.48, 0.6, -0.22, 0.25, CUSHION, 0.35)  # captain's seat
    it.rb(-0.24, 0.24, 0.58, 1.02, -0.3, -0.18, CUSHION, 0.3)
    it.rb(-0.13, 0.13, 1.0, 1.12, -0.29, -0.2, CUSHION, 0.4)  # headrest
    for s in (-1, 1):
        it.rb(s * 0.275 - 0.035, s * 0.275 + 0.035, 0.74, 0.79, -0.18, 0.14, DARK, 0.4)
        it.post(s * 0.275, -0.12, 0.025, 0.6, 0.74, METAL)
    it.rb(0.25, 0.3, 0.79, 0.84, 0.1, 0.2, DARK, 0.3)  # joystick box
    it.post(0.275, 0.16, 0.012, 0.84, 0.9, METAL)
    it.p("sphere", 0.275, 0.16, 0.03, 0.03, 0.89, 0.03, RUBBER)
    it.p("loft", 0, 0.3, 0.06, 0.04, 0.12, 0.36, METAL, tz=0.4)  # footrest hanger
    it.rb(-0.17, 0.17, 0.1, 0.13, 0.38, 0.53, DARK, 0.3)
    meta(it, ["hall", "living", "bedroom"], ["electric wheelchair", "power chair", "powerchair", "motorised", "mobility", "access", "disability"],
         family="wheelchair", variant={"en": "Powered"}, electric=True)
    ITEMS.append(it)


def rollator() -> None:
    W, D, H = 0.6, 0.68, 0.92
    it = A("rollator", "Rollator, four-wheel", (W, D, H), "household")
    for s in (-1, 1):
        x = s * 0.25
        it.wheel(x, 0.24, 0.2, 0.04, 0.1)
        it.wheel(x, -0.24, 0.2, 0.04, 0.1)
        it.p("loft", x, 0.23, 0.025, 0.025, 0.17, 0.72, ACCENT_RED, tz=-0.13)  # front leg up to the handle
        it.p("loft", x, -0.24, 0.025, 0.025, 0.17, 0.42, ACCENT_RED, tz=-0.1)  # rear leg up to the seat
        it.cylz(x, -0.2, 0.16, 0.035, 0.89, RUBBER)  # grip
        it.bx(x - 0.01, x + 0.01, 0.84, 0.87, -0.28, -0.16, DARK)  # brake lever
        it.cylz(x, 0.02, 0.32, 0.022, 0.57, ACCENT_RED)  # seat rail
    it.bx(-0.22, 0.22, 0.575, 0.6, -0.12, 0.18, DARK)  # seat
    it.cylx(0, -0.15, 0.5, 0.06, 0.72, DARK)  # back strap
    it.bx(-0.18, 0.18, 0.36, 0.54, -0.08, 0.16, "#4a4f55")  # bag under the seat
    meta(it, ["hall", "living"], ["walker", "wheeled walker", "walking aid", "seat walker", "mobility", "access", "later living"])
    ITEMS.append(it)


def walking_frame() -> None:
    W, D, H = 0.56, 0.46, 0.84
    it = A("walking_frame", "Walking frame with wheels", (W, D, H), "household")
    for s in (-1, 1):
        x = s * 0.25
        it.post(x, 0.17, 0.025, 0.12, 0.78, METAL)
        it.post(x, -0.17, 0.025, 0.04, 0.82, METAL)
        it.post(x, -0.17, 0.035, 0.0, 0.05, RUBBER)  # ferrule
        it.wheel(x, 0.17, 0.12, 0.03, 0.06)
        it.cylz(x, -0.03, 0.3, 0.025, 0.8, METAL)  # side top bar
        it.cylz(x, -0.08, 0.16, 0.034, 0.82, RUBBER)  # grip
        it.cylz(x, 0.0, 0.34, 0.02, 0.4, METAL)  # side low bar
    it.cylx(0, 0.17, 0.5, 0.025, 0.76, METAL)
    it.cylx(0, 0.17, 0.5, 0.02, 0.42, METAL)
    meta(it, ["hall", "living", "bedroom"], ["zimmer frame", "walker", "walking aid", "mobility", "access", "later living"])
    ITEMS.append(it)


def ceiling_hoist() -> None:
    W, D, H = 0.5, 3.0, 0.92
    it = A("ceiling_track_hoist", "Ceiling track hoist", (W, D, H), "household")
    it.bx(-0.04, 0.04, H - 0.1, H, -D / 2, D / 2, WHITE, edges="faint")  # the track
    for z in (-D / 2 + 0.01, D / 2 - 0.01):
        it.bx(-0.05, 0.05, H - 0.12, H - 0.08, z - 0.01, z + 0.01, DARK)  # end stops
    for z in (-1.2, 0.0, 1.2):
        it.bx(-0.06, 0.06, H - 0.012, H, z - 0.04, z + 0.04, WHITE)  # ceiling brackets
    zc = -0.6
    it.rb(-0.09, 0.09, H - 0.37, H - 0.1, zc - 0.17, zc + 0.17, WHITE, 0.25)  # motor unit
    it.bx(-0.09, 0.09, H - 0.3, H - 0.2, zc + 0.17, zc + 0.175, DARK)
    it.bx(-0.02, 0.02, 0.1, H - 0.37, zc - 0.02, zc + 0.02, "#3c6e91")  # strap
    it.cylx(0, zc, 0.48, 0.03, 0.09, METAL)  # spreader bar
    it.post(0, zc, 0.04, 0.07, 0.12, DARK)
    for s in (-1, 1):
        it.p("sphere", s * 0.22, zc, 0.045, 0.045, 0.0, 0.07, DARK)  # strap hooks
    it.rb(0.05, 0.09, 0.3, 0.45, zc + 0.12, zc + 0.15, DARK, 0.3)  # hand control on its cable
    meta(it, ["bedroom", "bath", "ensuite"], ["hoist", "patient hoist", "track hoist", "overhead hoist", "care", "transfer", "mobility", "later living"],
         mount="ceiling")
    ITEMS.append(it)


def ramp_threshold() -> None:
    W, D, H = 0.9, 0.3, 0.05
    it = A("ramp_threshold", "Threshold ramp", (W, D, H), "household")
    it.side_band([(-0.15, 0.0), (0.15, 0.0), (0.15, 0.004), (-0.13, 0.05), (-0.15, 0.05)], 0, W, RUBBER)
    for i in range(1, 6):
        z = -0.13 + i * 0.045
        y = 0.05 - (z + 0.13) * (0.046 / 0.28)
        it.bx(-0.44, 0.44, max(0.0, y - 0.004), y + 0.002, z - 0.004, z + 0.004, "#4a4f55")
    meta(it, ["hall", "porch", "garden"], ["door ramp", "rubber ramp", "wedge", "step", "wheelchair", "access", "mobility"])
    ITEMS.append(it)


def ramp_modular() -> None:
    W, D, H = 1.0, 3.3, 1.2
    it = A("ramp_modular", "Modular access ramp", (W, D, H), "household")
    rise = 0.25
    zf, zt, zb = D / 2, -D / 2 + 0.3, -D / 2  # foot, top of the slope, back of the platform

    def deck(z: float) -> float:
        return rise if z <= zt else rise * (zf - z) / (zf - zt)

    it.side_band([(zf, 0.0), (zf, 0.012), (zt, rise + 0.012), (zb, rise + 0.012), (zb, rise - 0.04), (zt, rise - 0.04), (zf - 0.5, 0.0)], 0, 0.9, METAL, edges="faint")
    it.side_band([(zf - 0.02, 0.012), (zt, rise + 0.012), (zt, rise + 0.016), (zf - 0.02, 0.016)], 0, 0.86, "#4a4f55")  # grip surface
    for s in (-1, 1):
        x = s * 0.475
        it.side_band([(zf, 0.0), (zb, rise), (zb, rise + 0.06), (zf, 0.06)], x, 0.05, METAL)  # kerb upstand
        for z in (zf - 0.2, 0.0, zt, zb + 0.05):
            it.post(x, z, 0.04, deck(z), deck(z) + 0.9, METAL)
        it.side_band([(zf - 0.2, deck(zf - 0.2) + 0.88), (zt, rise + 0.88), (zb + 0.05, rise + 0.88), (zb + 0.05, rise + 0.93), (zt, rise + 0.93), (zf - 0.2, deck(zf - 0.2) + 0.93)], x, 0.045, DARK)
    for z in (zb + 0.05, zt, -0.6):
        for s in (-1, 1):
            it.post(s * 0.4, z, 0.04, 0.0, deck(z) - 0.03, METAL)
    meta(it, ["hall", "porch", "garden"], ["wheelchair ramp", "access ramp", "aluminium ramp", "handrails", "1:12", "access", "mobility"])
    ITEMS.append(it)


def build() -> None:
    stairlift()
    through_floor_lift()
    for mm in (300, 450, 600):
        grab_rail(mm)
    grab_rail_angled()
    grab_rail_fold_down()
    toilet_frame()
    raised_toilet_seat()
    shower_seat_fold()
    walk_in_bath()
    perching_stool()
    riser_recliner()
    profiling_bed()
    over_bed_table()
    wheelchair_manual()
    wheelchair_powered()
    rollator()
    walking_frame()
    ceiling_hoist()
    ramp_threshold()
    ramp_modular()


def main() -> None:
    build()
    if BAD:
        raise SystemExit("\n".join(BAD))
    add_items("amluto.household", ITEMS, 8, "Release 8: run 25 review fixes (#611): gate posts down to the floor, the bird cage bowl on its floor, a shelf under the shoe bench's upper baskets, the outdoor siren under a 2.5 m ceiling, the wall drying rack's front bar on links. Release 7: later living and access items (#607).")  # 7 was #607's


if __name__ == "__main__":
    main()
