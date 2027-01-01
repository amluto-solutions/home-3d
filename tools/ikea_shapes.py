"""Shared primitives and UK storage, bedroom, dining and utility recipes.

Measurements are in tools/ikea_sizes.py. Geometry is our own. Recipe coordinates below
use fractions, with x and z centred and y measured upwards from the bottom.
"""

from math import cos, sin, tau

from pack_builder import Item

SIDES = (-1, 1)
ROOMS = {
    "storage": "living bedroom office hall",
    "household": "utility bath laundry",
    "office": "office study bedroom",
    "bed": "bedroom kids",
    "sofa": "living cinema",
    "seating": "living dining kitchen",
    "kitchen": "kitchen dining",
    "kids": "kids nursery playroom",
    "lamp": "living bedroom office",
    "bath": "bath ensuite",
    "outdoor": "garden terrace balcony",
    "media": "living cinema",
    "plant": "living conservatory",
    "deco": "living bedroom hall",
    "vase": "living dining",
    "candle": "living dining",
    "tech": "living office",
    "pets": "living kitchen",
    "cushion": "dining kitchen",
    "table": "living dining",
}


class Model(Item):
    fit = True

    def part(self, shape, x, z, w, d, y, h, colour, **kw):
        for key, scale in (("tx", self.W), ("tz", self.D), ("tw", self.W), ("td", self.D)):
            if key in kw:
                kw[key] *= scale
        self.p(shape, x * self.W, z * self.D, w * self.W, d * self.D, y * self.H, h * self.H, colour, **kw)

    def panel(self, *args, **kw):
        self.part("box", *args, **kw)

    def soft(self, *args, radius=0.22, **kw):
        self.part("rbox", *args, round=radius, **kw)

    def disc(self, width, y, h, colour, **kw):
        self.part("cyl", 0, 0, width, width, y, h, colour, **kw)

    def turn(self, profile, colour, width=1, y=0, h=1, **kw):
        self.part("lathe", 0, 0, width, width, y, h, colour, profile=profile, **kw)

    def tags(self, *words):
        self.meta["tags"] = list(dict.fromkeys([*words, *self.meta["tags"]]))[:12]

    def bind(self, key, hinge="left", angle=95):
        drawer = hinge == "drawer"
        slots = self.meta.setdefault("slots", [])
        if not any(s["id"] == key for s in slots):
            slot = {"id": key, "kind": "drawer" if drawer else "contact"}
            if drawer:
                slot["name"] = {"en": key.replace("_", " ").capitalize()}
            slots.append(slot)
        if drawer:
            return dict(slot=key, kind="slide")
        return dict(slot=key, kind="open", hinge=hinge, amount=angle)

    def legs(self, height, colour, w=0.05, d=0.06, x=0.43, z=0.41, y=0):
        for side in SIDES:
            for end in SIDES:
                self.panel(x * side, z * end, w, d, y, height, colour, fix="wd")

    def ribbed(self, low, high, colour, out=0.026):
        """A ribbed pot that stays open: a lathe closes at its ends, so a rib of its own would cover the mouth."""
        split = 0.4

        def side(count, a, b):
            points = []
            for j in range(count):
                base, top = a + (b - a) * j / count, a + (b - a) * (j + 1) / count
                points += [[round(base + 0.5 * (top - base) + out, 4), round((j + 0.5) / count * 0.97, 4)]]
                points += [[round(top, 4), round((j + 1) / count * 0.97, 4)]]
            return points

        mid = low + (high - low) * split
        self.turn([[0, 0], [low, 0], *side(4, low, mid), [mid, 1]], colour, h=split)
        inner = [[0.91, 1], [round(mid - 0.06, 4), 0.02], [0, 0.02]]
        self.turn([[0, 0], [mid, 0], *side(3, mid, high), [1, 1], *inner], colour, y=split, h=1 - split)

    def settle(self):
        """Two colours in one plane flicker. Of two such faces the larger one steps back by 1.5 mm."""
        names = ((2, 4), (6, 7), (3, 5))  # centre or bottom, and length, across, upwards and in depth
        raw = [list(r) for r in self._raw]

        def span(r, axis):
            at, size = names[axis]
            return (r[at], r[at] + r[size]) if axis == 1 else (r[at] - r[size] / 2, r[at] + r[size] / 2)

        def flat(r):
            return r[1] in ("box", "rbox", "cyl") and not r[0].get("rot") and r[0].get("axis", "y") == "y"

        for _ in range(6):
            for n, a in enumerate(raw):
                for b in raw[n + 1 :]:
                    if a[0]["color"] == b[0]["color"] or not (flat(a) and flat(b)):
                        continue
                    for axis, (at, size) in enumerate(names):
                        if axis != 1 and "cyl" in (a[1], b[1]):
                            continue
                        over = [
                            min(span(a, k)[1], span(b, k)[1]) - max(span(a, k)[0], span(b, k)[0])
                            for k in range(3)
                            if k != axis
                        ]
                        if min(over) < 0.003:
                            continue
                        for end in (0, 1):
                            if abs(span(a, axis)[end] - span(b, axis)[end]) > 0.0007:
                                continue
                            face = [r[names[(axis + 1) % 3][1]] * r[names[(axis + 2) % 3][1]] for r in (a, b)]
                            big = a if face[0] >= face[1] else b
                            step = min(0.0015, big[size] * 0.2)
                            big[size] -= step
                            if axis == 1:
                                big[at] += 0 if end else step
                            else:
                                big[at] += -step / 2 if end else step / 2
        self._raw = [tuple(r) for r in raw]

    def walls(self, colour, height=1, thick=0.035, bottom=0, width=1, depth=1):
        self.panel(0, 0, width, depth, bottom, thick, colour)
        for s in SIDES:
            self.panel(s * (width - thick) / 2, 0, thick, depth, bottom + thick, height - thick, colour)
            self.panel(0, s * (depth - thick) / 2, width - 2 * thick, thick, bottom + thick, height - thick, colour)


def storage(i, n):
    i.tags("storage", "organiser")
    if i.H < 0.38 and n not in ("SKUBB", "PÄRKLA", "PURRPINGLA"):
        i.meta["mount"] = "surface"
    if n in ("SKUBB", "PURRPINGLA", "PÄRKLA") and i.group == "storage":
        i.tags("underbed", "zip", "clothes", "white" if n != "PURRPINGLA" else "beige")
        i.soft(0, -0.02, 1, 0.96, 0, 0.86, "fabric", radius=0.08)
        i.soft(0, -0.02, 1, 0.96, 0.85, 0.045, "metal")
        i.soft(0, -0.02, 1, 0.96, 0.895, 0.105, "fabric", radius=0.1)
        for x in (-0.1, 0.1):
            i.panel(x, 0.473, 0.035, 0.035, 0.39, 0.15, "white")
        i.panel(0, 0.49, 0.23, 0.02, 0.39, 0.15, "white")
        if n == "SKUBB":
            for s in SIDES:
                i.panel(s * 0.432, 0.462, 0.09, 0.008, 0.15, 0.57, "cushion")
    elif n in ("DIMPA", "FRAKTA"):
        i.tags("carry bag", "zip", "moving" if n == "DIMPA" else "cooler")
        i.meta["colors"] = {
            "fabric": "#d4dadd" if n == "DIMPA" else "#1767b6",
            "accent": "#f6c640" if n == "FRAKTA" else "#e8e8df",
        }
        i.soft(0, 0, 1, 0.94, 0, 0.79, "fabric", radius=0.08)
        i.panel(0, 0, 0.98, 0.045, 0.78, 0.023, "metal")
        for s in SIDES:
            for x in (-0.22, 0.22):
                i.panel(x, s * 0.467, 0.064, 0.045, 0.32, 0.66, "accent")
            i.soft(0, s * 0.467, 0.504, 0.045, 0.967, 0.033, "accent")
    elif n in ("PÄRKLA", "KLUNKA", "FLÅDIS", "KÄLKEN"):
        i.tags("basket", "natural" if i.group == "storage" else "washing")
        i.circle_symbol()
        c = "wood" if i.group == "storage" else "fabric"
        fold = n == "FLÅDIS" and i.H < 0.2
        top = 1 if fold else 0.84
        waist = 0.74 if n == "FLÅDIS" else 0.96
        i.turn(
            [[0, 0], [0.76, 0], [1, 0.54], [waist, 1], [waist - 0.06, 1], [0.93, 0.54], [0.7, 0.07], [0, 0.07]],
            c,
            h=top,
        )
        if n == "KLUNKA":
            for j in range(5):
                y = 0.08 + j * 0.145
                r = min(1, 0.78 + y * 0.52) if y < 0.45 else 0.994
                i.turn([[r, 0], [min(1, r + 0.018), 1], [r - 0.03, 1], [r - 0.03, 0]], "dark", y=y, h=0.043)
        if not fold:
            for s in SIDES:
                x = s * (waist * 0.5 - 0.037)
                for z in (-0.085, 0.085):
                    i.panel(x, z, 0.04, 0.036, top - 0.05, 0.195, c)
                i.soft(x, 0, 0.04, 0.21, 0.96, 0.04, c)
    elif n == "TJABBA":
        i.tags("paper", "file holder")
        i.panel(0, 0, 1, 1, 0, 0.035, "white")
        for s in SIDES:
            i.part("loft", s * 0.465, 0, 0.07, 1, 0.035, 0.965, "white", tz=-0.39, td=0.22)
        i.panel(0, -0.48, 0.86, 0.04, 0.03, 0.97, "white")
        i.panel(0, 0.45, 0.86, 0.035, 0.03, 0.13, "white")
        i.panel(0, 0.472, 0.42, 0.012, 0.068, 0.047, "dark")
    elif n in ("NOJIG", "PLOGSVÄNG"):
        i.walls("white", thick=0.048, depth=0.972 if n == "PLOGSVÄNG" else 1)
        if n == "PLOGSVÄNG":
            for s in SIDES:
                for j in range(6):
                    i.panel((j - 2.5) * 0.144, s * 0.492, 0.083, 0.016, 0.66, 0.18, "metal")
    elif n in ("VATTENTRÅG", "PAPPIS", "DUNDERGUBBE"):
        cardboard = n != "VATTENTRÅG"
        c = "body" if cardboard else "white"
        if cardboard:
            i.meta["colors"] = {"body": "#ba9468"}
        i.panel(0, 0, 0.96, 0.96, 0, 0.865, c)
        i.panel(0, 0, 1, 1, 0.865, 0.135, c)
        if n == "DUNDERGUBBE":
            i.panel(0, 0, 1, 0.012, 0.994, 0.006, "dark")
            for x in (-0.31, 0.31):
                i.soft(x, 0.48, 0.22, 0.012, 0.64, 0.078, "dark")
        else:
            i.panel(0, 0.48, 0.38, 0.015, 0.39, 0.27, "metal")
            i.panel(0, 0.49, 0.35, 0.01, 0.41, 0.23, "white")
    elif n == "KNAGGLIG":
        i.tags("wood", "crate")
        i.panel(0, 0, 1, 1, 0, 0.06, "wood")
        i.legs(0.94, "wood", 0.06, 0.06, 0.425, 0.425, 0.06)
        for s in SIDES:
            for j in range(3):
                i.panel(s * 0.475, 0, 0.05, 1, 0.06 + j * 0.32, 0.29, "wood")
                i.panel(0, s * 0.475, 0.9, 0.05, 0.06 + j * 0.32, 0.29, "wood")
            i.soft(0, s * 0.498, 0.4, 0.004, 0.78, 0.1, "dark")
    elif n == "PURRPINGLA":
        i.walls("fabric", height=0.85, bottom=0.07, width=0.92, depth=0.87)
        for s in SIDES:
            for z in SIDES:
                i.part("loft", s * 0.47, z * 0.47, 0.044, 0.04, 0, 1, "metal", tz=-z * 0.47)
            i.panel(0, s * 0.47, 0.98, 0.048, 0.96, 0.04, "metal")
            i.panel(0, s * 0.444, 0.8, 0.065, 0.89, 0.105, "fabric")
    else:
        hamper = n == "BRANÄS"
        i.tags("woven", "rattan", "natural", "laundry" if hamper else "cube")
        bars = {"LABBSAL": 6, "KNIPSA": 9, "GNABBAS": 5, "LUSTIGKURRE": 8, "BEKNA": 4, "BYHOLMA": 7, "LJUNGAN": 5}.get(
            n, 10
        )
        c = "fabric" if n in ("GNABBAS", "BYHOLMA") else "wood"
        h = 0.91 if hamper else 1
        i.walls(c, h, width=0.95, depth=0.95)
        for s in SIDES:
            for j in range(bars):
                y = (j + 0.3) * h / bars
                tone = "fabric" if n in ("LUSTIGKURRE", "LJUNGAN") and j % 3 == 0 else c
                if n != "LABBSAL" or s < 0 or not 0.70 < y < 0.82:
                    i.panel(0, s * 0.485, 0.99, 0.03, y, 0.38 * h / bars, tone)
                i.panel(s * 0.485, 0, 0.03, 0.96, y, 0.38 * h / bars, tone)
        if hamper:
            i.panel(0, 0, 1, 1, h, 0.09, c, bind=i.bind("lid", "back", 75))
        else:
            i.soft(0, 0.486, 0.32, 0.028, 0.72, 0.094, "dark")


def accessory(i, n):
    i.meta["mount"] = "surface"
    if n in ("BLANDA", "IKEA 365+"):
        i.tags("bowl", "serving")
        i.turn(
            [
                [0, 0],
                [0.43, 0],
                [0.47, 0.09],
                [0.72, 0.3],
                [0.9, 0.61],
                [1, 1],
                [0.956, 1],
                [0.85, 0.62],
                [0.68, 0.35],
                [0.4, 0.13],
                [0, 0.13],
            ],
            "glass" if n == "BLANDA" else "white",
        )
    elif n == "KONCIS":
        i.walls("metal", thick=0.045)
        for j in range(11):
            i.panel((j - 5) * 0.085, 0, 0.008, 0.94, 0.57, 0.045, "metal")
        for s in SIDES:
            i.panel(0, s * 0.365, 0.87, 0.01, 0.53, 0.045, "metal")
    elif n == "DAGOTTO":
        i.meta.pop("mount")
        i.legs(0.68, "metal", 0.04, 0.055, 0.44, 0.4)
        i.soft(0, 0, 1, 1, 0.67, 0.28, "dark")
        for j in range(11):
            i.panel(0, (j - 5) * 0.08, 0.88, 0.033, 0.95, 0.05, "body")
    elif n == "VARIERA" and "rack" in i.meta["family"]:
        i.tags("extendable", "pan lids")
        for s in SIDES:
            for j in range(6):
                x = (j - 2.5) * 0.18
                i.part("cyl", x, 0.37 * s, 0.09, 0.07, 0, 1, "metal")
                if j < 5:
                    i.panel(x + 0.09, 0.37 * s, 0.2, 0.06, 0.05, 0.08, "metal")
        for x in (-0.45, 0, 0.45):
            i.panel(x, 0, 0.055, 0.78, 0.06, 0.07, "metal")
    elif n == "STENERIK":
        i.tags("bamboo", "laptop")
        for s in SIDES:
            i.part("loft", s * 0.414, 0, 0.07, 1, 0, 0.92, "wood", tz=-0.44, td=0.12)
            i.panel(s * 0.414, 0.46, 0.07, 0.08, 0.04, 0.14, "wood")
        i.panel(0, -0.44, 0.98, 0.12, 0.92, 0.08, "wood")
        i.panel(0, 0.37, 1, 0.12, 0, 0.09, "wood")
    elif n == "ORDNING":
        i.turn([[0, 0], [1, 0], [1, 1], [0.94, 1], [0.94, 0.04], [0, 0.04]], "metal")
        for a in range(12):
            for j in range(3):
                if a in (3, 9):
                    i.part("cyl", 0.47 * sin(tau * a / 12), 0, 0.06, 0.142, 0.22 + 0.23 * j, 0.13, "dark", axis="x")
                else:
                    i.part(
                        "cyl",
                        0.47 * sin(tau * a / 12),
                        0.47 * cos(tau * a / 12),
                        0.142,
                        0.06,
                        0.22 + 0.23 * j,
                        0.13,
                        "dark",
                        axis="z",
                        rot=30 * a,
                    )
    elif n == "SNURRAD":
        i.soft(0, 0, 0.9, 0.92, 0, 0.25, "metal")
        i.walls("glass", 0.75, 0.06, bottom=0.25)
    elif n == "SPARKA":
        i.tags("football", "soft toy")
        i.part("sphere", 0, 0, 0.975, 0.975, 0.0125, 0.975, "white")
        patch = [[0, 0.5], [0.475, 0.154], [0.294, -0.405], [-0.294, -0.405], [-0.475, 0.154]]
        for s in SIDES:
            i.part("poly", 0, 0.461 * s, 0.28, 0.068, 0.362, 0.275, "dark", axis="z", pts=patch)
            i.part("poly", 0.461 * s, 0, 0.068, 0.28, 0.362, 0.275, "dark", axis="x", pts=patch)
        for y in (0, 0.91):
            i.part("poly", 0, 0, 0.29, 0.29, y, 0.09, "dark", pts=patch)
    elif n in ("MALINDA", "JUSTINA"):
        i.soft(0, 0, 1, 1, 0, 1, "fabric", radius=0.45)
        for x in SIDES:
            for z in SIDES:
                i.part("sphere", 0.22 * x, 0.22 * z, 0.06, 0.06, 0.965, 0.035, "cushion")
    elif n == "VARIERA":
        i.meta["mount"] = "wall"
        i.tags("white", "recycling")
        i.soft(0, -0.025, 1, 0.95, 0, 1, "white")
        i.soft(0, 0.451, 0.58, 0.085, 0.03, 0.135, "dark")
        for a in range(3):
            for j in range(6):
                i.part("cyl", (a - 1) * 0.28, 0.464, 0.205, 0.06, 0.22 + j * 0.128, 0.073, "dark", axis="z")
    elif n == "FINSMAK":
        i.tags("tealight", "candle")
        i.turn([[0, 0], [0.67, 0], [0.9, 0.65], [1, 1], [0.88, 1], [0.61, 0.16], [0, 0.16]], "glass")
    elif n in ("FRIDFULL", "CHIAFRÖN", "RÅGKORN", "NYPON", "BROKSPIREA"):
        i.tags("flower pot", "planter")
        if i.H > 0.28:
            i.meta.pop("mount")
        r = {"FRIDFULL": 0.74, "CHIAFRÖN": 0.84, "RÅGKORN": 0.86, "NYPON": 0.7, "BROKSPIREA": 0.66}[n]
        if n in ("FRIDFULL", "RÅGKORN", "CHIAFRÖN"):
            i.meta["colors"] = {"pot": {"FRIDFULL": "#bb9561", "RÅGKORN": "#776454", "CHIAFRÖN": "#ebe6dc"}[n]}
            i.ribbed(r, 0.97, "pot")
        else:
            i.turn([[0, 0], [r, 0], [0.97, 0.94], [1, 0.955], [1, 1], [0.91, 1], [r - 0.06, 0.06], [0, 0.06]], "pot")
    elif n == "MURVEL":
        i.tags("footwear")
        i.soft(0, 0, 1, 1, 0, 0.07, "body")
        for s in SIDES:
            i.part("loft", s * 0.445, -0.36, 0.09, 0.22, 0.07, 0.89, "body", tz=-0.405, td=0.13)
        i.part(
            "poly",
            0,
            0,
            1,
            1,
            0.33,
            0.67,
            "body",
            axis="x",
            pts=[[-0.5, 0.5], [0.5, -0.38], [0.5, -0.5], [-0.5, 0.38]],
        )
        for j in range(8):
            i.panel(0, -0.38 + j * 0.11, 0.86, 0.025, 0.92 - j * 0.065, 0.025, "metal")
    elif n == "PÅDRAG":
        i.tags("clear glass", "flowers")
        i.turn(
            [
                [0, 0],
                [0.63, 0],
                [0.98, 0.22],
                [1, 0.44],
                [0.85, 0.61],
                [0.46, 0.79],
                [0.53, 1],
                [0.45, 1],
                [0.39, 0.79],
                [0.79, 0.59],
                [0.86, 0.25],
                [0, 0.09],
            ],
            "glass",
        )
    elif n == "DIRIGERA":
        i.tags("hub", "smart home", "zigbee")
        i.meta["electric"] = True
        i.disc(0.96, 0, 0.25, "metal")
        i.disc(1, 0.25, 0.73, "white")
        i.disc(0.085, 0.9, 0.1, "accent")
    elif n == "PELARBOJ":
        i.tags("pencil", "led")
        i.meta.update(electric=True, light="table")
        i.disc(1, 0, 0.07, "white")
        i.disc(0.96, 0.07, 0.69, "accent", glow=True)
        i.turn([[0.96, 0], [0.36, 1]], "wood", y=0.76, h=0.17)
        i.turn([[0.36, 0], [0.04, 1]], "dark", y=0.93, h=0.07)
    elif n == "UTSÅDD":
        i.meta.pop("mount")
        i.tags("pet", "rattan")
        i.soft(0, 0, 1, 1, 0, 0.2, "wood")
        i.soft(0, 0, 0.88, 0.82, 0.2, 0.36, "cushion", radius=0.42)
        for j in range(8):
            y = 0.2 + 0.1 * j
            for s in SIDES:
                i.soft(0.46 * s, 0, 0.08, 0.98, y, 0.1, "wood")
            i.soft(0, -0.44, 0.89, 0.12, y, 0.1, "wood")
            if j < 3:
                i.soft(0, 0.44, 0.89, 0.12, y, 0.1, "wood")
    elif n in ("LEDSJÖ", "MUSIK"):
        i.tags("mirror", "vanity")
        i.meta.update(mount="wall", electric=True, light="wall")
        i.panel(0, -0.37, 1, 0.26, 0, 1, "metal")
        count = 5 if n == "MUSIK" else 6
        for j in range(count):
            x = (j - (count - 1) / 2) * 0.86 / (count - 1)
            i.panel(x, -0.11, 0.053, 0.27, 0.2, 0.6, "metal")
            i.part("sphere", x, 0.19, 0.98 * i.H / i.W, 0.62, 0.01, 0.98, "white", glow=True)
    elif n == "HÅLLBAR":
        if i.H > 0.25:
            i.meta.pop("mount")
        i.tags("recycling", "waste")
        i.walls("white", 0.91, 0.035)
        i.panel(0, 0, 1, 1, 0.91, 0.09, "white", bind=i.bind("lid", "back", 80))


def case(i, shelves=0, base=0, colour="white", glazing=False, open_back=False, top=1):
    """Build the carcase behind the front plane, leaving room for working hardware."""
    t = min(0.055, 0.018 / i.W)
    h = min(0.055, 0.018 / i.H)
    for side in SIDES:
        i.panel(side * (0.5 - t / 2), -0.04, t, 0.92, base, top - base, "glass" if glazing else colour, fix="w")
    for j in range(shelves + 2):
        y = base + (top - base - h) * j / (shelves + 1)
        i.panel(0, -0.04, 1 - 2 * t, 0.92, y, h, "glass" if glazing and 0 < j <= shelves else colour, fix="h")
    if not open_back:
        i.panel(0, -0.493, 1 - 2 * t, 0.014, base + h, top - base - 2 * h, colour)
    if glazing:
        i.legs(top - base, colour, 0.026, 0.025, 0.48, 0.395, base)


def door(i, x, y, w, h, right=False, glass=False, framed=False, number=0):
    right = right or i.layout == "right hinge"
    b = i.bind("door", "right" if right else "left", 90 + number)
    c = "metal" if glass else "front"
    if framed or glass:
        t = min(0.08 * w, 0.027 / i.W)
        u = min(0.09 * h, 0.035 / i.H)
        for s in SIDES:
            i.panel(x + s * (w - t) / 2, 0.44, t, 0.04, y, h, c, bind=b)
        for v in (y, y + h - u):
            i.panel(x, 0.44, w - 2 * t, 0.04, v, u, c, bind=b)
        i.panel(x, 0.434, w - 2 * t, 0.026, y + u, h - 2 * u, "glass" if glass else c, bind=b)
    else:
        i.panel(x, 0.44, w, 0.04, y, h, c, bind=b)
    if i.meta["ikea"] == "EKET":  # push to open, no handles
        return
    handle = i.panel if i.meta["ikea"] == "GODMORGON" else i.soft
    handle(
        x + (-1 if right else 1) * w * 0.4,
        0.48,
        min(0.05, 0.1 * w),
        0.04,
        y + 0.46 * h,
        min(0.085 * h, 0.095 / i.H),
        "metal",
        bind=b,
    )


def drawer(i, x, y, w, h, number, knob=False):
    b = i.bind(f"drawer_{number}", "drawer")
    # Fixed runners keep the drawer supported through its full travel.
    for s in SIDES:
        i.panel(x + s * w * 0.36, -0.044, w * 0.086, 0.892, y + 0.065 * h, h * 0.035, "metal")
    i.panel(x, 0.44, w, 0.04, y, h, "front", bind=b)
    i.panel(x, 0.04, w * 0.86, 0.76, y + 0.1 * h, 0.075 * h, "white", bind=b)
    for s in SIDES:
        i.panel(x + s * w * 0.415, 0.04, w * 0.03, 0.76, y + 0.175 * h, 0.54 * h, "white", bind=b)
    if i.meta["ikea"] == "EKET":  # push to open, no handles
        return
    grip = i.panel if i.meta["ikea"] == "FRIIDROTT" else i.soft
    grip(x, 0.48, w * (0.064 if knob else 0.36), 0.04, y + 0.49 * h, h * 0.105, "metal", bind=b)


def cubes(i, inserts):
    upright = i.H > i.W
    cols, rows = (2, 4) if upright else (4, 2)
    base = 0 if inserts else 0.185
    if base:
        i.legs(base, "metal", 0.022, 0.065, 0.475, 0.445)
        i.panel(0, 0, 0.99, 0.96, base - 0.03, 0.03, "metal")
    dx, dy = 0.038 / i.W, 0.038 / i.H
    w, h = (1 - 2 * dx) / cols, (1 - base - 2 * dy) / rows
    for y in (base, 1 - dy):
        i.panel(0, 0, 1, 1, y, dy, "white", fix="h")
    for side in SIDES:
        i.panel(side * (1 - dx) / 2, 0, dx, 1, base + dy, rows * h, "white", fix="w")
    for j in range(1, cols):
        i.panel((j - cols / 2) * w, 0, dx * 0.43, 0.988, base + dy, rows * h, "white")
    for j in range(1, rows):
        i.panel(0, 0, 1 - 2 * dx, 0.988, base + dy + j * h - dy * 0.22, dy * 0.44, "white")
    if inserts:
        i.tags("cube", "drawer", "upright" if upright else "sideways", "black-brown")
        for j in range(4):
            x = ((j % cols) - (cols - 1) / 2) * w
            y = dy + (j // cols) * h
            i.panel(x, -0.47, w, 0.035, y, h, "white")
            if j in (0, 3):
                door(i, x, y + 0.03 * h, w * 0.94, 0.94 * h, j == 3)
            else:
                for r in range(2):
                    drawer(i, x, y + (0.03 + 0.48 * r) * h, w * 0.94, h * 0.46, 2 * j + r - 1, True)


def shelves(i, n):
    f = i.meta["family"]
    i.tags("shelving", "storage")
    if n == "KALLAX":
        cubes(i, "inserts" in f)
    elif n == "HYLLIS" or "mesh_side" in f:
        levels = 4 if i.H > 1.2 else 3
        c = "metal" if n == "HYLLIS" else "white"
        i.legs(1, c, 0.024, 0.052, 0.488, 0.474)
        for j in range(levels):
            i.panel(0, 0, 1, 1, 0.055 + j * 0.925 / (levels - 1), 0.02, c)
        if n == "BAGGEBO":
            for s in SIDES:
                for j in range(8):
                    i.panel(0.49 * s, (j - 3.5) * 0.11, 0.012, 0.02, 0.062, 0.92, c)
    elif n in ("FJÄLLBO", "FÄRGSÄTTARE", "SVENSHULT", "GULLHULT") or f == "eket_wall_cube":
        i.meta.update(mount="wall", wall_y=1.25, surface=True)
        if n == "EKET":
            case(i)
        elif n == "SVENSHULT":
            for s in SIDES:
                i.panel(s * 0.485, 0, 0.03, 1, 0, 1, "metal")
            for j in range(12):
                i.panel((j - 5.5) * 0.08, 0, 0.012, 1, 0, 0.025, "metal")
            for z in (-0.48, 0, 0.48):
                i.panel(0, z, 1, 0.027, 0, 0.035, "metal")
            for j in range(5):
                i.panel(0, -0.48, 1, 0.028, 0.18 * (j + 1), 0.032, "metal")
        else:
            c = "white" if n == "FÄRGSÄTTARE" else "dark"
            if n == "FÄRGSÄTTARE":
                i.meta["colors"] = {"white": "#789370"}
            # FJÄLLBO's board lies on its brackets, so they end below it.
            top = 0.87 if n == "FJÄLLBO" else 1
            i.legs(top, c, 0.025, 0.055, 0.47, 0.46)
            for s in SIDES:
                i.panel(0.47 * s, 0, 0.025, 0.96, top - 0.045, 0.045, c)
            levels = {"FJÄLLBO": [0.87], "FÄRGSÄTTARE": [0, 0.41, 0.82], "GULLHULT": [0]}[n]
            for y in levels:
                i.panel(0, 0, 1, 1, y, 0.05 if n != "FJÄLLBO" else 0.13, "wood" if c == "dark" else c)
            i.meta["surface"] = n == "FJÄLLBO"
    elif (
        n in ("BLÅLIDEN", "RUDSTA", "MILSBO", "FABRIKÖR")
        or "slim_glass" in f
        or "front_bookcase" in f
        or "two_door" in f
    ):
        i.tags("glass", "display cabinet")
        double = n in ("RUDSTA", "MILSBO", "BRIMNES") and i.W > 0.6
        i.legs(0.095, "metal")
        case(
            i,
            4 if n in ("MILSBO", "BRIMNES") and i.H > 1 else 2 if n in ("RUDSTA", "FABRIKÖR") or i.H < 1 else 3,
            0.095,
            "white" if n == "BRIMNES" else "metal",
            n != "BRIMNES",
            n in ("BLÅLIDEN", "BAGGEBO"),
        )
        for s in SIDES if double else [0]:
            door(i, 0.25 * s, 0.1, 0.491 if double else 0.99, 0.895, s == 1, True)
    elif n in ("HAVSTA", "BILLY / OXBERG", "IVAR") or f == "eket_door_cube_cabinet":
        i.tags("cabinet", "cupboard")
        if n == "IVAR":
            i.meta["colors"] = {"white": "#d9b583", "front": "#e0bb89"}
        case(i, 5 if i.H > 1.5 else 1 if n == "EKET" else 2)
        if i.W < 0.5:
            door(i, 0, 0.045, 0.985, 0.925, framed=True)
        else:
            for s in SIDES:
                door(i, 0.25 * s, 0.045, 0.49, 0.925, s == 1, framed=n in ("HAVSTA", "BILLY / OXBERG"))
    elif n == "EKET":
        case(i)
        for j in range(2):
            drawer(i, 0, 0.045 + 0.46 * j, 0.976, 0.448, 2 - j)
    elif n == "BRIMNES":
        case(i)
        for j in range(2):
            drawer(i, 0, 0.035 + 0.12 * j, 0.966, 0.113, 2 - j)
        for j in range(4):
            i.panel(0, -0.04, 0.958, 0.92, 0.28 + j * 0.177, 0.01, "white")
    else:
        case(i, 3 if n == "BAGGEBO" else 5, top=0.982 if n == "HEMNES" else 1)
        if n == "HEMNES":
            i.panel(0, 0, 1, 1, 0.982, 0.018, "wood")
            i.panel(0, 0.445, 0.98, 0.05, 0, 0.044, "white")


def bedroom(i, n):
    f = i.meta["family"]
    i.meta["room"] = ["bedroom", "kids", "dressing"]
    if "mattress" in f:
        sprung = n in ("VESTMARKA", "VANNAREID", "VÅGSTRANDA", "VADSÖ", "JÄTTETRÖTT")
        i.meta.update(surface=True)
        i.tags("mattress", "sprung" if sprung else "foam", "cot" if i.W < 0.8 else "bed")
        if "light blue" in i.meta["tags"]:
            i.meta["colors"] = {"fabric": "#a4b8cc"}
        i.soft(0, 0, 1, 1, 0, 0.88, "fabric", radius=0.14)
        quilted = n in ("VÅGSTRANDA", "ÅKREHAMN", "SKÖNAST")
        i.soft(0, 0, 0.998, 0.998, 0.84, 0.065 if quilted else 0.16, "white", radius=0.48)
        for y in (0.11, 0.78):
            i.soft(0, 0, 1, 1, y, 0.036, "white", radius=0.5)
        if sprung:
            for s in SIDES:
                for z in (-0.24, 0.24):
                    i.panel(s * 0.498, z, 0.004, 0.095, 0.35, 0.16, "cushion")
        if quilted:
            for j in range(8):
                i.soft(0, (j - 3.5) * 0.119, 0.96, 0.094, 0.905, 0.095, "white")
        return
    if "wardrobe" in f:
        case(i, 0)
        i.tags("wardrobe", "clothes")
        i.panel(0, -0.03, 0.96, 0.91, 0.8, 0.01, "white")
        i.panel(0, -0.03, 0.96, 0.91, 0.15, 0.01, "white")
        i.part("cyl", 0, 0, 0.96, 0.04, 0.742, 0.012, "metal", axis="x")
        for side in SIDES:
            door(i, side * 0.25, 0.03, 0.492, 0.95, side > 0, framed=True)
        return
    i.meta["surface"] = True
    if n in ("RÅDMANSÖ", "RAST", "TONSTAD"):
        col = {"RÅDMANSÖ": "#78523d", "RAST": "#dabe93", "TONSTAD": "#c19b68"}[n]
        i.meta["colors"] = {"front": col, "white": col, "metal": "#b99359"}
    if "chest" in f:
        i.tags("dresser", "drawers")
        base = 0.16 if n == "RÅDMANSÖ" else 0.06
        if n == "RÅDMANSÖ":
            i.legs(base, "dark", 0.022, 0.06)
        else:
            i.panel(0, -0.04, 0.91, 0.84, 0, base, "white")
        case(i, base=base)
        cols = 2 if n == "RÅDMANSÖ" else 1
        rows = 3 if n in ("RAST", "RÅDMANSÖ") else 4
        pitch = (0.965 - base) / rows
        for j in range(rows):
            for c in range(cols):
                x = (c - (cols - 1) / 2) / cols
                drawer(
                    i,
                    x,
                    base + j * pitch + 0.004,
                    0.982 / cols,
                    pitch - 0.009,
                    (rows - j - 1) * cols + c + 1,
                    n in ("RAST", "RÅDMANSÖ"),
                )
                if n == "BRIMNES" and j == rows - 1:
                    i.panel(
                        x,
                        0.462,
                        0.94,
                        0.004,
                        base + j * pitch + 0.03,
                        0.15,
                        "glass",
                        bind=i.bind("drawer_1", "drawer"),
                    )
        return
    i.tags("nightstand", "bedside")
    if n == "KNARREVIK":
        i.legs(0.964, "metal", 0.046, 0.054, 0.47, 0.46)
        i.panel(0, 0, 1, 1, 0.964, 0.036, "metal")
        i.panel(0, 0, 0.96, 0.94, 0.21, 0.04, "metal")
    else:
        high = n == "RÅDMANSÖ"
        base = 0.55 if high else 0.18 if n in ("TONSTAD", "VIKHAMMER", "GULLABERG") else 0
        if n == "GULLABERG":
            base = (0.19 if i.W < 0.4 else 0.20) / i.H
        if base:
            i.legs(base, "metal" if high or n == "VIKHAMMER" else "wood", 0.055, 0.06)
        case(i, base=base, top=0.9 if n == "HAUGA" else 1)
        if n == "HAUGA":
            i.panel(0, -0.47, 1, 0.06, 0.9, 0.1, "white")
            for s in SIDES:
                i.panel(0.47 * s, -0.04, 0.06, 0.9, 0.9, 0.1, "white")
        y = 0.615 if high else 0.54 if n == "HAUGA" else 0.66
        if not high:
            i.panel(0, -0.04, 0.94, 0.915, y - 0.038, 0.031, "white")
        if n == "GULLABERG" and i.W < 0.4:
            door(i, 0, 0.26, 0.972, 0.35, framed=True)
        drawer(i, 0, y, 0.974, 0.94 - y if n != "HAUGA" else 0.3, 1, n in ("RÅDMANSÖ", "GULLABERG"))


def slats(i, y, h, count, colour):
    for j in range(count):
        i.panel(0, (j + 0.5) / count - 0.5, 1, 0.94 / count, y, h, colour)


def utility(i, n):
    f = i.meta["family"]
    if i.group in ("storage", "seating"):
        i.meta["room"] = ["hall", "bootroom", "porch", "bedroom"]
    if n == "SKOGSTA":
        i.legs(0.89, "wood", 0.075, 0.18, 0.37, 0.34)
        slats(i, 0.89, 0.11, 2, "wood")
        i.panel(0, 0, 0.79, 0.08, 0.26, 0.115, "wood")
        for s in SIDES:
            i.panel(s * 0.37, 0, 0.064, 0.85, 0.25, 0.135, "wood")
    elif n == "NÄMMARÖ" and "screen" in f:
        i.tags("privacy", "divider")
        for s in SIDES:
            i.panel(0.47 * s, 0, 0.06, 1, 0, 0.03, "wood")
            i.panel(0.47 * s, 0, 0.06, 0.09, 0.03, 0.97, "wood")
        for j in range(21):
            i.panel(0, 0, 0.88, 0.055, 0.06 + j * 0.045, 0.04, "wood")
    elif n == "NÄMMARÖ":
        low = i.H < 0.5
        i.meta["surface"] = not low
        span = 0.304 if i.D == 1.3 else 0.422
        i.legs(0.935, "wood", 0.07 if low else 0.042, 0.054, span, span)
        if i.D == 1.3:
            i.disc(1, 0.935, 0.065, "wood")
            for j in range(-5, 6):
                i.panel(0, j * 0.08, 0.95 * (1 - (j * 0.16) ** 2) ** 0.5, 0.004, 0.996, 0.004, "dark")
        else:
            slats(i, 0.935, 0.065, 8, "wood")
        for s in SIDES:
            i.panel(0, span * s, 2 * span, 0.04, 0.829, 0.106, "wood")
            i.panel(span * s, 0, 0.04, 2 * span, 0.829, 0.106, "wood")
    elif n == "GRILLSKÄR":
        i.tags("garden kitchen", "shelves")
        i.legs(0.953, "dark", 0.043, 0.06)
        for y in (0.11, 0.52):
            i.panel(0, 0, 0.91, 0.92, y, 0.034, "dark")
        i.panel(0, 0, 1, 1, 0.953, 0.047, "metal")
        i.meta["surface"] = True
    elif n in ("GREJIG", "VASSKÄR", "ÄLGANÄS", "TJUSIG", "KALLSÖ", "NIPÅSEN") and "coat_tree" not in f:
        i.tags("shoe rack", "footwear")
        bench = i.group == "seating"
        c = "wood" if n == "VASSKÄR" else "metal"
        i.legs(0.93 if bench else 1, c, 0.035, 0.058, 0.466, 0.445)
        if bench:
            i.panel(0, 0, 1, 1, 0.93, 0.07, "wood" if n == "KALLSÖ" else "dark")
        rows = {"GREJIG": [0.91], "ÄLGANÄS": [0.09, 0.37, 0.65, 0.93]}.get(n, [0.17, 0.51] if bench else [0.23, 0.86])
        for y in rows:
            for s in SIDES:
                i.panel(s * 0.466, 0, 0.035, 0.97, y, 0.045, c)
            for j in range(7):
                i.panel(0, (j - 3) * 0.137, 0.934, 0.10 if c == "wood" else 0.045, y, 0.035, c)
        if n == "GREJIG":
            for j in range(14):
                i.panel((j - 6.5) * 0.07, 0, 0.01, 0.87, 0.934, 0.033, c)
    elif n in ("RIGGA", "GRÅFJÄLLET"):
        i.tags("coat rail", "clothes")
        wheeled = n == "RIGGA"
        for s in SIDES:
            i.panel(0.47 * s, 0, 0.027, 0.052, 0.067, 0.93, "metal")
            i.panel(0.47 * s, 0, 0.03, 1, 0.067 if wheeled else 0, 0.067 if not wheeled else 0.025, "metal")
            if wheeled:
                for z in SIDES:
                    i.part("cyl", 0.47 * s, z * 0.412, 0.04, 0.17, 0, 0.086 / i.H, "dark", axis="x")
                    i.panel(0.47 * s, z * 0.412, 0.016, 0.05, 0.04 / i.H, 0.069 - 0.04 / i.H, "metal")
        for j in range(6):
            i.panel(0, (j - 2.5) * 0.149, 0.96, 0.07, 0.074 if wheeled else 0.036, 0.02, "metal")
        i.panel(0, 0, 1, 0.057, 0.98, 0.02, "metal")
        if not wheeled:
            i.panel(0, 0, 1, 0.95, 0.2, 0.019, "dark")
    elif n == "NIPÅSEN":
        i.tags("hooks", "coat stand")
        i.disc(0.07, 0, 1, "metal")
        for j in range(3):
            angle = j * tau / 3
            i.part("loft", 0.45 * cos(angle), 0.45 * sin(angle), 0.06, 0.06, 0, 0.11, "metal", tx=0, tz=0)
            for y in (0.72, 0.90):
                i.part("loft", 0, 0, 0.046, 0.046, y, 0.08, "metal", tx=0.28 * cos(angle), tz=0.28 * sin(angle))
    elif n == "PERJOHAN":
        i.legs(0.96, "wood", 0.045, 0.13, 0.435, 0.425)
        for s in SIDES:
            i.panel(s * 0.46, 0, 0.038, 1, 0.6, 0.4, "wood")
        i.panel(0, 0, 0.92, 0.97, 0.56, 0.055, "wood")
        i.panel(0, 0, 1, 0.9, 0.95, 0.05, "wood")
        i.tags("bench", "pine")
    elif n == "JONAXEL":
        i.tags("wire", "drawers", "laundry")
        rows = 6 if i.H > 1 else 3 if i.H < 0.6 else 4
        i.legs(1, "white", 0.048, 0.048, 0.476, 0.476)
        for y in (0.975,):
            for z in SIDES:
                i.panel(0, 0.47 * z, 0.95, 0.04, y, 0.025, "white")
        for j in range(rows):
            y = 0.07 + j * 0.89 / rows
            h = 0.89 / rows - 0.023
            b = i.bind(f"drawer_{rows - j}", "drawer")
            i.panel(0, 0, 0.90, 0.93, y, 0.022, "white", bind=b)
            for s in SIDES:
                i.panel(0.438 * s, 0, 0.024, 0.93, y + 0.022, h - 0.022, "glass", bind=b)
                i.panel(0, 0.455 * s, 0.86, 0.02, y + 0.022, h - 0.022, "glass", bind=b)
                i.panel(s * 0.444, 0, 0.064, 0.945, y - 0.018, 0.018, "metal")
            i.panel(0, 0.455, 0.86, 0.024, y + h - 0.016, 0.016, "white", bind=b)
            i.panel(0, 0.47, 0.87, 0.014, y + h * 0.6, 0.012, "metal", bind=b)
    elif n == "ENHET":
        case(i, 4)
        door(i, 0, 0.016, 0.987, 0.965)
        i.meta.update(mount="wall", wall_y=0.2)
    elif n in ("STEGESUND", "FRÖSJÖN"):
        c = "wood" if n == "STEGESUND" else "metal"
        levels = 3 if i.H < 1 else 5 if n == "STEGESUND" else 4
        i.legs(1, c, 0.05, 0.062, 0.464, 0.452)
        for j in range(levels):
            y = 0.08 + j * 0.865 / (levels - 1)
            i.panel(0, 0, 0.99, 0.98, y, 0.024, c)
            if n == "STEGESUND":
                for z in range(5):
                    i.panel(0, (z - 2) * 0.19, 0.88, 0.015, y + 0.024, 0.002, "dark")
            else:
                i.panel(0, -0.47, 0.98, 0.033, y + 0.02, 0.031, c)
    elif n == "TISKEN":
        i.meta.update(mount="wall", wall_y=1.08)
        i.walls("white", 0.58, width=0.97, depth=0.86)
        for s in SIDES:
            i.part("cyl", 0.31 * s, -0.44, 0.25, 0.12, 0.59, 0.41, "white", axis="z")
            i.panel(0.31 * s, -0.412, 0.1, 0.06, 0.55, 0.27, "white")
    elif n == "ENUDDEN":
        i.tags("toilet", "brush")
        i.disc(0.96, 0, 0.42, "white")
        i.disc(1, 0.42, 0.025, "metal")
        i.disc(0.16, 0.445, 0.555, "white")
    elif n in ("EKOLN", "HÖLASS"):
        i.tags("bathroom bin", "bin", "bathroom")
        lid = i.bind("lid", "back", 70)
        if n == "EKOLN":
            i.turn([[0, 0], [0.94, 0], [0.94, 1], [0.827, 1], [0.827, 0.06], [0, 0.06]], "body", 1, 0, 0.92)
            i.panel(0, -0.452, 0.24, 0.096, 0.785, 0.134, "metal")
            i.disc(1, 0.92, 0.08, "metal", bind=lid)
            i.panel(0, 0.43, 0.25, 0.14, 0.025, 0.055, "metal")
        else:
            i.turn([[0, 0], [0.729, 0], [0.98, 1], [0.88, 1], [0.65, 0.05], [0, 0.05]], "dark", 1, 0, 0.88)
            i.disc(1, 0.88, 0.12, "dark", bind=lid)
    elif n == "SLIBB":
        i.walls("white", depth=0.98)
        for s in SIDES:
            for j in range(10):
                i.soft((j - 4.5) * 0.086, s * 0.492, 0.03, 0.016, 0.22, 0.49, "metal")
            i.soft(s * 0.49, 0, 0.02, 0.34, 0.8, 0.12, "dark")


def trolley(i, n):
    timber = n in ("BEKVÄM", "RÖNNINGE")
    c = "wood" if timber else "white"
    i.tags("trolley", "cart", "wheels")
    if n == "NISSAFORS":
        i.meta["colors"] = {"white": "#918578"}
    if n == "RÖNNINGE":
        i.meta["colors"] = {"white": "#d6b889", "front": "#d6b889"}
    for s in SIDES:
        for t in SIDES:
            start = 0.083 if n != "BEKVÄM" or s < 0 else 0
            i.panel(0.42 * s, 0.366 * t, 0.067, 0.08, start, 0.95 - start, c)
            if start:
                i.part("cyl", 0.42 * s, 0.366 * t, 0.033 / i.W, 0.05 / i.D, 0, 0.05 / i.H, "dark", axis="x")
                i.panel(0.42 * s, 0.366 * t, 0.033, 0.038, 0.02 / i.H, 0.075, "metal")
    if timber:
        i.meta["surface"] = True
        for y in (0.148, 0.49):
            for side in SIDES:
                i.panel(0.42 * side, 0, 0.048, 0.861, y - 0.044, 0.044, c)
            for j in range(6):
                i.panel(0, (j - 2.5) * 0.145, 0.94, 0.133, y, 0.031, c)
        i.panel(0, 0, 1, 1, 0.95, 0.05, c)
        if n == "RÖNNINGE":
            i.panel(0, -0.47, 0.94, 0.04, 0.73, 0.22, c)
            drawer(i, 0, 0.74, 0.795, 0.19, 1, True)
        else:
            for s in SIDES:
                i.panel(0, 0.416 * s, 0.936, 0.051, 0.82, 0.13, c)
    else:
        for y in (0.11, 0.504, 0.9):
            i.walls(c, 0.1, 0.024, y, 0.99, 0.99)
        if n == "ÖVNING":
            for s in SIDES:
                i.panel(s * 0.46, 0, 0.02, 0.856, 0.174, 0.728, "metal")
            for j in range(4):
                i.panel((j - 1.5) * 0.185, 0, 0.018, 0.92, 0.93, 0.07, c)


def dining_chair(i, n):
    i.tags("seat", "chair", "bar stool" if "counter" in i.meta["family"] else "dining")
    seat, width, depth = {
        "STEIN": (45, 40, 42),
        "HAUGA": (45, 40, 41),
        "SANDSBERG": (45, 39, 34),
        "TONSTAD": (47, 42, 38),
        "PINNTORP": (45, 42, 37),
        "STIG": (63, 36, 34),
        "SKOGSTA": (62, 41, 37),
        "ROSENTORP": (63, 40, 36),
    }[n]
    y = seat / 100 / i.H
    w = width / 100 / i.W
    d = depth / 100 / i.D
    c = {"STEIN": "glass", "HAUGA": "white", "ROSENTORP": "white", "STIG": "dark", "SANDSBERG": "white"}.get(n, "wood")
    t = 0.046 if n in ("STIG", "SANDSBERG") else 0.073
    z = 0.45 - d
    i.soft(0, 0.45 - d / 2, w, d, y - 0.06, 0.06, "fabric" if n == "TONSTAD" else c, radius=0.45)
    for s in SIDES:
        i.part("loft", s * 0.442, 0.417, t, t, 0, y - 0.05, c, tx=s * 0.365, tz=0.35)
        i.part("loft", s * 0.44, -0.435, t, t, 0, y - 0.05, c, tx=s * 0.365, tz=z + 0.024)
        i.part("loft", s * 0.365, z + 0.024, t, t, y - 0.05, 1.04 - y, c, tx=s * 0.398, tz=-0.454)
        i.panel(0.365 * s, z / 2 + 0.18, t, 0.39 - z, y - 0.12, 0.065, c)
        if seat > 50:
            i.panel(0.412 * s, 0, 0.042, 0.819, 0.286, 0.038, c)
    if seat > 50:
        i.panel(0, 0.392, 0.839, 0.048, 0.273, 0.044, c)
    if n in ("STEIN", "SANDSBERG", "STIG"):
        i.part("loft", 0, -0.381, 0.9, 0.07, 0.804, 0.196, c, tz=-0.462)
    elif n == "ROSENTORP":
        for s in SIDES:
            i.part("loft", s * 0.364, -0.349, 0.069, 0.049, 0.715, 0.238, c, tx=-s * 0.384, tz=-0.446)
        i.panel(0, -0.449, 0.856, 0.072, 0.932, 0.068, c)
    elif n == "PINNTORP":
        for j in range(-2, 3):
            i.part("loft", j * 0.126, z + 0.02, 0.037, 0.042, y - 0.015, 0.98 - y, c, tz=-0.451)
        i.panel(0, -0.454, 0.923, 0.083, 0.942, 0.058, c)
    else:
        for a in [0.966] if n == "SKOGSTA" else [0.782, 0.88, 0.968]:
            i.panel(
                0,
                z + 0.024 + (-0.478 - z) * (a - y + 0.05) / (1.04 - y),
                0.86,
                0.063,
                a - (0.101 if n == "SKOGSTA" else 0.032),
                0.129 if n == "SKOGSTA" else 0.064,
                c,
            )


def hoop(i, y, h):
    # A lathe caps the opening. Tangent sections leave the middle clear.
    for j in range(20):
        angle = j * tau / 20
        along_x = abs(cos(angle)) > abs(sin(angle)) + 1e-9
        w, d = (0.156, 0.034) if along_x else (0.034, 0.156)
        i.panel(0.476 * sin(angle), 0.476 * cos(angle), w, d, y, h, "metal", rot=(0 if along_x else 90) - j * 18)


def dining(i, n):
    f = i.meta["family"]
    if "trolley" in f:
        trolley(i, n)
    elif "worktop" in f:
        i.meta.update(mount="surface", surface=True)
        i.tags("countertop", "counter", "kitchen")
        c = "white" if n in ("JÄRSTORP", "MÖCKLERYD") else "wood"
        if n == "EKBACKEN":
            i.meta["colors"] = {"wood": "#87624b"}
        i.panel(0, 0, 1, 1, 0, 1, c)
    elif n == "JUSTINA":
        i.meta.update(mount="surface")
        i.tags("seat", "cushion", "tufted")
        i.soft(0, 0, 1, 1, 0, 0.952, "fabric", radius=0.5)
        for x in (-0.27, 0, 0.27):
            for z in (-0.27, 0, 0.27):
                i.part("cyl", x, z, 0.044, 0.044, 0.946, 0.054, "cushion")
    elif n == "DALFRED":
        i.tags("adjustable", "bar stool")
        base = 0.53 / i.H
        for s in SIDES:
            for t in SIDES:
                i.part("loft", s * 0.33, t * 0.33, 0.077, 0.077, 0, base, "dark", tx=s * 0.146, tz=t * 0.146)
        hoop(i, 0.18 / i.H, 0.032)
        for j in range(4):
            a = tau * (j + 0.5) / 4
            i.panel(0.421 * sin(a), 0.421 * cos(a), 0.034, 0.134, 0.18 / i.H, 0.029, "metal", rot=-45 - j * 90)
        i.disc(0.498, base - 0.054, 0.06, "dark")
        i.disc(0.127, base, 0.933 - base, "metal")
        i.disc(0.6, 0.933, 0.067, "dark")
    elif i.group == "seating":
        dining_chair(i, n)
    else:
        i.tags("dining", "kitchen")
        i.meta["surface"] = True
        top = "white" if n == "VIHALS" else "wood"
        c = "dark" if n == "ÅLHULT" and "extending" in f else "white"
        if c == "dark":
            i.meta["colors"] = {"wood": "#906548"}
        w = 0.46 / i.W if n == "HAUGA" else 0.9
        x = -0.135 / i.W if i.layout == "one leaf" else 0
        for s in SIDES:
            for t in SIDES:
                i.panel(x + s * w / 2, t * 0.414, 0.05 / i.W, 0.068, 0, 0.95, c)
            i.panel(x, s * 0.414, w, 0.042, 0.843, 0.107, c)
            i.panel(x + s * w / 2, 0, 0.043 / i.W, 0.84, 0.843, 0.107, c)
        i.panel(0, 0, 1, 1, 0.95, 0.05, top)
        for s in SIDES:
            if n == "HAUGA" and i.W < 1 and (s < 0 or i.W < 0.7):
                i.panel(x + s * 0.262 / i.W, 0, 0.026 / i.W, 0.996, 0.59, 0.36, top)
            elif n == "HAUGA" or i.layout == "extended":
                i.panel(x + s * 0.25 / i.W, 0, 0.003, 0.998, 0.997, 0.003, "metal")
