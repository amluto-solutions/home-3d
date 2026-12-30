"""Build the four optional Lights packs. Run python tools/gen_lights.py to regenerate all four."""

from __future__ import annotations

from math import cos, pi, sin, tau

from pack_builder import PACKS, Item, write_pack

MEDIA = "living bedroom games cinema office"
HOME = "living bedroom hall dining"
GARDEN = "garden porch terrace balcony"
KITCHEN = "kitchen utility pantry"
BATH = "bath ensuite dressing"
FESTIVE = "living dining hall kids"
ROLES = {"white": "shade", "metal": "frame", "dark": "case", "wood": "base", "accent": "trim"}


class Light(Item):
    """A single linked lamp. Dimensions in metres, wall mounts measured from the floor to the bottom."""

    def __init__(self, key, name, size, spread, mount, rooms, tags, *, outdoor=False, variant=None):
        super().__init__(key, name, size, "outdoor" if outdoor else "lamp")
        # an underscore keeps two words together
        words = [t.replace("_", " ") for t in tags.split()]
        self.meta.update(room=rooms.split(), tags=["led", *words], electric=True, light=spread)
        if isinstance(mount, (int, float)):
            self.meta.update(mount="wall", wall_y=mount)
        else:
            self.meta["mount"] = mount
        if variant:
            family, label = variant
            self.meta.update(family=family, variant={"en": label})
        self.rect_symbol()

    def data(self):
        used = {p["color"] for p in self.parts}
        self.meta["role_names"] = {role: word for role, word in ROLES.items() if role in used}
        return super().data()

    def face(self, points, z, depth, colour="white", **kw):
        """Extrude a front outline defined in item coordinates."""
        xs, ys = zip(*points, strict=True)
        w, h = max(xs) - min(xs), max(ys) - min(ys)
        pts = [[round((x - min(xs)) / w - .5, 4), round((y - min(ys)) / h - .5, 4)] for x, y in points]
        self.p("poly", (min(xs) + max(xs)) / 2, z, w, depth, min(ys), h, colour, axis="z", pts=pts, **kw)

    def rail(self, x, z, w, d, y, h, **kw):
        self.p("rbox", x, z, w, d, y, h, "white", glow=True, round=.45, **kw)

    def plan_rect(self, x, z, w, d):
        self.symbol.append({"shape": "rect", "x": round(x / self.W, 4), "z": round(z / self.D, 4),
                            "w": round(w / self.W, 4), "d": round(d / self.D, 4)})


def ribbon(points, thickness):
    """A continuous strip with a vertical cut at each end, following an x-ordered path."""
    return points + [(x, y + thickness) for x, y in reversed(points)]


def strips():
    items = []
    for w in (1, 2, 5):
        it = Light(f"tape_channel_{w}m", f"LED strip in a wall channel, {w} m", (w, .018, .024),
                   "strip", 1.6, MEDIA, "led_strip strip_light rgb tape diffuser accent",
                   variant=("tape_channel", f"{w} m"))
        it.box(0, -.005, w, .008, 0, .024, "metal", fix="dh")
        it.rail(0, .004, w, .010, .003, .018, fix="dh")
        items.append(it)
    for h in (1, 2):
        it = Light(f"corner_strip_{h}m", f"Vertical corner LED strip, {h} m", (.036, .028, h),
                   "wall", .15, HOME, "led_strip strip_light rgb upright corner channel",
                   variant=("corner_strip", f"{h} m"))
        it.box(0, -.008, .036, .012, 0, h, "metal", fix="wd")
        it.rail(0, .006, .022, .016, 0, h, fix="wd")
        items.append(it)

    for key, name, w, mount, rooms, tags in (
        ("worktop", "Long worktop", 1.8, 1.42, KITCHEN, "led_strip under_cabinet kitchen task"),
        ("shelf", "Floating shelf", .9, 1.8, HOME, "bookshelf display"),
        ("tread", "Stair nosing", .8, .16, "hall landing", "staircase step"),
        ("plinth", "Kitchen plinth", 2.4, .09, KITCHEN, "kickboard cabinet"),
        ("cove", "Cornice", 3, 2.28, HOME, "cove ceiling uplight"),
        ("wardrobe", "Wardrobe hanging rail", 1, 1.75, "bedroom wardrobe dressing", "closet clothes"),
    ):
        up = key == "cove"
        it = Light(f"{key}_strip", f"{name} LED strip", (w, .055, .04), "strip", mount, rooms, tags)
        if key == "wardrobe":
            it.cyl(0, .007, w, .04, .004, .036, "metal", axis="x", fix="dh")
            for sign in (-1, 1):
                it.box(sign * (w / 2 - .012), 0, .024, .055, 0, .04, "dark", fix="wdh")
        else:
            it.p("loft", 0, -.01 if up else -.005, w, .035 if up else .045, 0, .04,
                 "wood" if key == "shelf" else "metal",
                 tz=-.005 if up else -.01, td=.045 if up else .035, fix="dh")
        it.rail(0, .012, w - .05, .031, .025 if up else 0, .015, fix="dh")
        items.append(it)

    for key, name, mount in (("inlay", "Floor inlay", "floor"), ("slot", "Ceiling slot", "ceiling")):
        it = Light(f"{key}_strip", f"{name} LED strip", (1.5, .045, .016), "strip", mount, HOME,
                   "led_strip strip_light linear recessed")
        it.box(0, 0, 1.5, .045, .006 if mount == "ceiling" else 0, .01, "metal", fix="dh")
        it.rail(0, 0, 1.49, .026, 0 if mount == "ceiling" else .01, .006, fix="dh")
        items.append(it)

    for inches in (27, 43, 55, 65):
        w, h = round(inches * .021, 3), round(inches * .0115, 3)
        label = f"{inches} in"
        screen = "Monitor" if inches == 27 else "TV"
        it = Light(f"screen_tape_{inches}", f"{screen} backlight strip, {label}", (w, .018, h),
                   "strip", .88, MEDIA, "led_strip bias_light rgb gaming screen", variant=("screen_tape", label))
        for sign in (-1, 1):
            it.rail(0, 0, w, .018, 0 if sign < 0 else h - .025, .025, fix="dh")
            it.rail(sign * (w - .025) / 2, 0, .025, .018, .025, h - .05, fix="wd")
        items.append(it)

    for key, label, n in (("return", "L-shaped", 2), ("alcove", "U-shaped", 3), ("tray", "Perimeter", 4)):
        it = Light(f"ceiling_strip_{key}", f"{label} ceiling LED strip", (2, 1.5, .026),
                   "ceiling", "ceiling", HOME, "led_strip strip_light cove corner tape")
        it.symbol = []
        for x, z, w, d in [(0, -.73, 2, .04), (-.98, 0, .04, 1.42 if n == 4 else 1.46),
                           (.98, 0, .04, 1.42 if n == 4 else 1.46), (0, .73, 2, .04)][:n]:
            if n < 4 and x:
                z = .02
            it.rail(x, z, w, d, 0, .026, fix="dh" if w > d else "wh")
            it.plan_rect(x, z, w, d)
        items.append(it)

    for key, name, levels in (
        ("wave", "Wave", [3, 5, 6, 5, 3, 1, 0, 1, 3, 5, 6, 5]),
        ("peaks", "Mountain peaks", [0, 4, 2, 7, 3, 5, 0]),
        ("pulse", "Heartbeat", [2, 2, 3, 1, 7, 0, 3, 2, 2]),
        ("steps", "Staircase", [0, 2, 4, 6]),
        ("zigzag", "Zigzag", [0, 4, 0, 4, 0, 4, 0]),
    ):
        it = Light(f"neon_rope_{key}", f"{name} neon rope light", (1.2, .022, max(levels) * .05 + .04),
                   "wall", 1.35, MEDIA, "rgb gaming neon strip wall")
        path = [(-.6 + i * 1.2 / (len(levels) - 1), v * .05) for i, v in enumerate(levels)]
        if key == "steps":
            it.face(treads(.04), -.006, .01, "metal")
            it.face(treads(.03), .005, .012, glow=True)
        else:
            it.face(ribbon(path, .04), -.006, .01, "metal")
            it.face(ribbon([(x, y + .005) for x, y in path], .03), .005, .012, glow=True)
        items.append(it)
    return items


def treads(thick, w=1.2, rise=.1, n=4):
    """A staircase of n steps as one line of even thickness: flat treads, upright risers."""
    run = w / n
    over, under = [], []
    for i in range(n):
        left, y = i * run - w / 2, i * rise
        over += [(left, y + thick), (left + run, y + thick)]
        under += [(left + (thick if i else 0), y), (left + run + (thick if i < n - 1 else 0), y)]
    return over + under[::-1]


def write_strips():
    write_pack("amluto.lights-strips", "LED strips & neon",
               "Fit LED strips to walls, ceilings, steps, shelving and screens, or draw a neon skyline above a desk.",
               strips(), root=PACKS)


def polygon(n, cx, cy, rx, ry, angle=0):
    return [(cx + rx * sin(angle + tau * i / n), cy + ry * cos(angle + tau * i / n)) for i in range(n)]


def row(n, spacing):
    return [(i - (n - 1) / 2) * spacing for i in range(n)]


def modern():
    items = []
    # Slim wall tiles with a narrow reveal between diffusers.
    for key, name, sides, centres in (
        ("hex", "Hexagonal", 6, [(0, 0)]),
        ("diamond", "Diamond", 4, [(0, 0)]),
        ("honeycomb", "Honeycomb", 6, [(x, 0) for x in row(3, .21)] + [(-.105, .182), (.105, .182)]),
        ("kite", "Four-diamond", 4, [(0, 0), (.12, .12), (-.12, .12), (0, .24)]),
        ("rising", "Rising", 4, [(-.12, 0), (0, .12), (.12, .24)]),
    ):
        w = 2 * max(x for x, _ in centres) + (.208 if sides == 6 else .24)
        h = max(y for _, y in centres) + .24
        it = Light(f"wall_tiles_{key}", f"{name} LED wall panel", (w, .028, h), "wall", 1.35, MEDIA,
                   "rgb gaming modular tiles geometric")
        for x, y in centres:
            it.face(polygon(sides, x, y + .12, .12, .12), -.005, .018, "metal")
            it.face(polygon(sides, x, y + .12, .11, .11), .009, .01, glow=True)
        items.append(it)

    for key, name, heights in (
        ("blade", "Corner blade", [1.5]),
        ("pair", "Twin blade", [1.6, 1.15]),
        ("organ", "Organ pipe", [.95, 1.45, 1.2]),
    ):
        it = Light(f"floor_{key}", f"{name} floor light", (.26, .26, max(heights)), "floor", "floor",
                   MEDIA, "rgb ambient corner tower")
        it.circle_symbol()
        it.cyl(0, 0, .26, .26, 0, .035, "metal", fix="h")
        it.cyl(0, 0, .20, .20, .035, .015, "wood", fix="h")
        for x, h in zip(row(len(heights), .06), heights, strict=True):
            it.box(x, -.01, .045, .03, .05, h - .05, "dark", fix="wd")
            it.rail(x, .012, .034, .014, .05, h - .06, fix="wd")
        items.append(it)

    it = Light("aurora_projector", "Aurora projector lamp", (.16, .16, .13), "uplight", "surface",
               MEDIA, "stars galaxy night sky")
    it.circle_symbol()
    it.cyl(0, 0, .14, .14, 0, .035, "metal", fix="h")
    it.sphere(0, 0, .16, .16, .02, .1, "dark")
    it.sphere(0, 0, .09, .09, .09, .04, "white", glow=True)
    items.append(it)

    it = Light("sound_columns", "Equaliser desk light", (.42, .08, .22), "table", "surface",
               MEDIA, "rgb music gaming sound bars")
    it.p("rbox", 0, 0, .42, .08, 0, .035, "wood", fix="h")
    for x, h in zip(row(7, .055), [.055, .12, .09, .185, .145, .06, .105], strict=True):
        it.rail(x, 0, .04, .04, .035, h, fix="wd")
    items.append(it)

    it = Light("bedside_capsule", "Bedside capsule lamp", (.124, .124, .22), "table", "surface",
               "bedroom kids nursery", "rgb night touch")
    it.circle_symbol()
    it.cyl(0, 0, .124, .124, 0, .05, "wood", fix="h")
    it.p("lathe", 0, 0, .124, .124, .05, .17, "white", glow=True,
         profile=[[1, 0], [1, .69], [.94, .82], [.78, .92], [.5, .98], [0, 1]])
    items.append(it)

    for n in (2, 3, 6):
        w = n * .35
        it = Light(f"spot_track_{n}", f"LED ceiling track with {n} spotlights", (w, .105, .19), "spot",
                   "ceiling", "living kitchen dining hall", "rail track directional",
                   variant=("spot_track", f"{n} spots"))
        it.box(0, 0, w, .048, .16, .03, "metal", fix="dh")
        it.symbol = []
        it.plan_rect(0, 0, w, .048)
        for x in row(n, .35):
            it.cyl(x, 0, .028, .028, .11, .05, "metal", fix="wd")
            it.cyl(x, 0, .105, .105, .012, .098, "dark", fix="wdh")
            it.cyl(x, 0, .09, .09, 0, .012, "white", fix="wdh", glow=True)
            it.symbol.append({"shape": "circle", "x": round(x / w, 4), "z": 0, "r": .5})
        items.append(it)

    for n in (1, 2, 3):
        w = n * .125
        it = Light(f"inset_bank_{n}", f"Recessed spotlight, {n} lens" + ("es" if n > 1 else ""),
                   (w, .125, .024), "downlight", "ceiling", "kitchen bath hall", "flush downlight inset",
                   variant=("inset_bank", str(n)))
        it.box(0, 0, w, .125, .013, .011, "metal", fix="h")
        for x in row(n, .125):
            it.cyl(x, 0, .105, .105, .005, .008, "dark", fix="wdh")
            it.cyl(x, 0, .079, .079, 0, .005, "white", fix="wdh", glow=True)
            it.symbol.append({"shape": "circle", "x": round(x / w, 4), "z": 0, "r": .38})
        items.append(it)

    for w, d in ((.3, .3), (.6, .6), (1.2, .3)):
        size = f"{round(w * 100)} x {round(d * 100)} cm"
        it = Light(f"sky_panel_{round(w * 100)}", f"Framed ceiling panel, {size}", (w, d, .045),
                   "panel", "ceiling", "office kitchen utility", "flush diffuser", variant=("sky_panel", size))
        it.box(0, 0, w, d, .016, .029, "metal", fix="h")
        it.rail(0, 0, w - .035, d - .035, 0, .016, fix="h")
        items.append(it)

    for w in (.9, 1.2, 1.8):
        label = f"{round(w * 100)} cm"
        it = Light(f"linear_drop_{round(w * 100)}", f"Linear pendant, {label}", (w, .075, .8),
                   "pendant", "ceiling", "dining kitchen office", "island table suspended",
                   variant=("linear_drop", label))
        it.box(0, 0, w * .68, .06, .765, .035, "metal", fix="dh")
        for sign in (-1, 1):
            it.cyl(sign * w * .29, 0, .009, .009, .07, .695, "dark", fix="wd")
        it.box(0, 0, w, .075, .028, .042, "wood", fix="dh")
        it.rail(0, 0, w - .016, .058, 0, .028, fix="dh")
        items.append(it)

    for w in (.4, .8):
        label = f"{round(w * 100)} cm"
        it = Light(f"art_bar_{round(w * 100)}", f"Picture light, {label}", (w, .19, .095), "wall",
                   1.92, HOME, "gallery painting frame", variant=("art_bar", label))
        it.box(0, -.082, .135, .026, 0, .095, "metal", fix="wdh")
        it.box(0, 0, .025, .15, .04, .02, "metal", fix="wh")
        it.cyl(0, .069, w, .052, .03, .052, "metal", axis="x", fix="dh")
        it.rail(0, .076, w - .02, .035, .018, .02, fix="dh")
        items.append(it)

    for vertical in (False, True):
        w, h = (.055, .55) if vertical else (.75, .055)
        it = Light("vanity_side" if vertical else "vanity_top",
                   "Bathroom mirror side light" if vertical else "Over-mirror bathroom light",
                   (w, .075, h), "wall", 1.27 if vertical else 1.9, BATH, "vanity shaving mirror")
        fixed = "wd" if vertical else "dh"
        it.box(0, -.018, w, .039, 0, h, "metal", fix=fixed)
        it.rail(0, .0195, w - .01, .036, .005, h - .01, fix=fixed)
        items.append(it)

    for key, name, count in (("solo", "Single", 1), ("twin", "Twin", 2), ("trio", "Triple", 3)):
        w = .18 * count
        it = Light(f"eclipse_{key}", f"{name} eclipse wall light", (w, .065, .18), "wall", 1.55,
                   HOME, "halo disc sconce", variant=("eclipse_wall", name))
        for x in row(count, .18):
            it.cyl(x, -.009, .18, .047, 0, .18, "white", axis="z", glow=True)
            it.cyl(x, .0235, .136, .018, .022, .136, "wood", axis="z", fix="d")
        items.append(it)
    return items


def write_modern():
    write_pack("amluto.lights-modern", "Modern indoor lights",
               "Mix geometric wall panels, corner lamps and desk lights with "
               "spot tracks, downlights, pendants and mirror lights.",
               modern(), root=PACKS)


def outdoor():
    items = []

    def garden(key, name, size, spread, mount, tags, variant=None):
        it = Light(key, name, size, spread, mount, GARDEN, f"outdoor {tags}", outdoor=True, variant=variant)
        items.append(it)
        return it

    for n in (3, 6, 10):
        w = .4 * n
        label = f"{n} pods"
        it = garden(f"eaves_pods_{n}", f"Permanent eaves lights, {label}", (w, .065, .06), "strip",
                    2.32, "soffit roofline rgb christmas", ("eaves_pods", label))
        it.box(0, -.026, w, .013, .035, .017, "metal", fix="dh")
        for x in row(n, .4):
            it.box(x, 0, .084, .065, .02, .04, "dark", fix="wdh")
            it.sphere(x, .006, .052, .052, 0, .036, "white", glow=True, fix="wdh")

    for w in (2, 5):
        it = garden(f"deck_rope_{w}m", f"Deck edge rope light, {w} m", (w, .035, .03), "strip",
                    "floor", "strip patio neon path", ("deck_rope", f"{w} m"))
        it.box(0, 0, w, .035, 0, .012, "metal", fix="dh")
        it.cyl(0, 0, w, .024, .008, .022, "white", axis="x", glow=True, fix="dh")

    for twin in (False, True):
        w = .38 if twin else .18
        it = garden("flood_pair" if twin else "flood_panel",
                    "Twin security floodlight" if twin else "Garden floodlight",
                    (w, .125, .16), "wall", 2.05, "security driveway")
        it.box(0, -.045, w * .7, .035, .03, .10, "metal", fix="dh")
        for x in row(2 if twin else 1, .20):
            it.box(x, -.016, .05, .04, .05, .06, "metal", fix="wh")
            it.p("rbox", x, .025, .18, .055, 0, .16, "dark", fix="d")
            it.rail(x, .0575, .15, .01, .018, .124, fix="d")

    for n in (2, 4):
        it = garden(f"porch_louvres_{n}", f"Porch wall light, {n} louvres", (.16, .095, .28), "wall",
                    1.58, "sconce entrance slats", ("porch_louvres", f"{n} louvres"))
        it.box(0, -.03, .16, .035, 0, .28, "metal", fix="d")
        it.rail(0, .01, .14, .045, .01, .26, fix="d")
        for y in row(n, .24 / n):
            it.box(0, .04, .16, .015, .13 + y, .02, "dark", fix="dh")

    for cm in (6, 12, 20):
        w = cm / 100
        it = garden(f"ground_well_{cm}", f"Recessed ground uplight, {cm} cm", (w, w, .025), "uplight",
                    "floor", "driveway deck well flush", ("ground_well", f"{cm} cm"))
        it.circle_symbol()
        it.cyl(0, 0, w, w, 0, .018, "metal", fix="h")
        it.cyl(0, 0, w * .74, w * .74, .018, .007, "white", glow=True, fix="h")
        for sign in (-1, 1):
            it.cyl(sign * w * .43, 0, .005, .005, .018, .002, "dark", fix="wdh")

    for key, name, w in (("step", "Step marker", .16), ("fence", "Fence wash", .45)):
        it = garden(f"{key}_hood", f"{name} light", (w, .07, .10), "wall",
                    .1 if key == "step" else 1.45, "hood shield path")
        it.box(0, -.025, w, .02, 0, .10, "metal", fix="dh")
        it.p("loft", 0, .01, w, .05, .045, .055, "dark", tz=-.01, td=.01, fix="dh")
        it.rail(0, .004, w - .025, .038, .02, .025, fix="dh")

    for cm in (10, 15):
        w = cm / 100
        it = garden(f"fence_cap_{cm}", f"Fence post cap light, {cm} cm", (w, w, .095), "garden",
                    "surface", "solar railing gate", ("fence_cap", f"{cm} cm"))
        it.box(0, 0, w * .9, w * .9, 0, .025, "metal", fix="h")
        it.box(0, 0, w * .8, w * .8, .025, .04, "white", glow=True)
        it.p("loft", 0, 0, w, w, .065, .03, "dark", tw=w * .48, td=w * .48, fix="h")

    for cm in (35, 70):
        h = cm / 100
        it = garden(f"path_arch_{cm}", f"Open arch path light, {cm} cm", (.18, .08, h), "bollard",
                    "floor", "driveway gate frame", ("path_arch", f"{cm} cm"))
        for sign in (-1, 1):
            it.box(sign * .076, 0, .028, .08, 0, h - .038, "metal", fix="wd")
        it.box(0, 0, .18, .08, h - .038, .038, "metal", fix="dh")
        it.rail(0, 0, .124, .064, h - .061, .023, fix="dh")

    for key, name, n in (("round", "Globe", 1), ("cluster", "Triple globe", 3)):
        it = garden(f"patio_{key}", f"{name} pergola pendant", (.42, .42, .65) if n == 3 else (.22, .22, .65),
                    "pendant", "ceiling", "terrace hanging lantern")
        it.circle_symbol()
        it.cyl(0, 0, it.W * .8, it.W * .8, .62, .03, "metal", fix="h")
        for i in range(n):
            x, z = (.12 * cos(i * tau / n), .12 * sin(i * tau / n)) if n == 3 else (0, 0)
            d, y = (.18, i * .135) if n == 3 else (.22, 0)
            it.cyl(x, z, .012, .012, y + d, .62 - y - d, "dark", fix="wd")
            it.cyl(x, z, .065, .065, y + d - .012, .036, "metal", fix="wdh")
            it.sphere(x, z, d, d, y, d, "white", glow=True)
    return items


def write_outdoor():
    write_pack("amluto.lights-outdoor", "Outdoor lights",
               "Light a roofline with permanent pods, edge the deck with rope lights or add "
               "floodlights, fence caps and path markers.",
               outdoor(), root=PACKS)


# Silhouettes share the same coordinates (centre at 0,0, height and width up to 1)
# on window plaques, strings and garden stakes.
def star(points, inner):
    return [(x * (inner if i % 2 else 1), y * (inner if i % 2 else 1))
            for i, (x, y) in enumerate(polygon(2 * points, 0, 0, .5, .5))]


TITLES = {"fir": "Fir tree"}
MOTIFS = {
    "bell": [(-.5, -.38), (-.33, -.14), (-.28, .22), (-.16, .37), (0, .42), (.16, .37),
             (.28, .22), (.33, -.14), (.5, -.38), (.1, -.38), (0, -.5), (-.1, -.38)],
    "fir": [(0, .5), (.32, .12), (.17, .12), (.4, -.14), (.23, -.14), (.5, -.4),
            (.08, -.4), (.08, -.5), (-.08, -.5), (-.08, -.4), (-.5, -.4), (-.23, -.14),
            (-.4, -.14), (-.17, -.14), (-.32, .12)],
    "starburst": star(8, .4),
    "stocking": [(-.46, .5), (.2, .5), (.2, .27), (.12, .27), (.12, -.08), (.36, -.08), (.5, -.2), (.5, -.38),
                 (.36, -.5), (-.22, -.5), (-.38, -.36), (-.38, .27), (-.46, .27)],
    "candle": [(-.32, -.5), (.32, -.5), (.32, .1), (.05, .1), (.14, .24), (.1, .35),
               (-.04, .5), (-.13, .26), (-.05, .1), (-.32, .1)],
    "mitten": [(-.32, -.5), (.24, -.5), (.24, -.25), (.5, .04), (.47, .2), (.34, .21), (.22, .1),
               (.22, .32), (.1, .47), (-.16, .5), (-.32, .42), (-.41, .2), (-.41, -.14), (-.32, -.25)],
}


def motif(it, key, x, y, size, z, depth, colour="white"):
    it.face([(x + a * size, y + b * size) for a, b in MOTIFS[key]], z, depth, colour, glow=colour == "white")


def christmas():
    items = []

    def festive(key, name, size, spread, mount, tags, *, outside=False, variant=None):
        it = Light(key, name, size, spread, mount, GARDEN if outside else FESTIVE,
                   f"christmas festive {tags}", outdoor=outside, variant=variant)
        items.append(it)
        return it

    for key in MOTIFS:
        it = festive(f"window_{key}_plaque", f"{TITLES.get(key, key.title())} window light", (.36, .034, .36),
                     "wall", 1.24, "silhouette plaque")
        motif(it, key, 0, .18, .36, -.007, .02, "wood")
        motif(it, key, 0, .18, .308, .01, .014)

    for key in ("starburst", "fir", "bell"):
        it = festive(f"{key}_garland", f"{TITLES.get(key, key.title())} fairy lights", (1.5, .022, .26),
                     "strip", 1.74, "string garland mantel")
        xs = row(7, .23)
        arc = [(x, .13 + .11 * (x / .75) ** 2) for x in [-.75, *xs, .75]]
        it.face(ribbon(arc, .02), -.006, .01, "metal")
        for x, y in arc[1:-1]:
            motif(it, key, x, y - .05, .13, .003, .016)

    for n in (5, 8, 12):
        w = n * .2
        label = f"{round(w * 100)} cm"
        it = festive(f"meteor_curtain_{n}", f"Meteor light curtain, {label}", (w, .035, 1.2), "strip",
                     1.02, "outdoor window hanging snowfall", variant=("meteor_curtain", label))
        it.box(0, 0, w, .035, 1.17, .03, "metal", fix="dh")
        for i, x in enumerate(row(n, .2)):
            y = [0, .52, .23, .74, .36][i % 5]
            it.cyl(x, 0, .008, .008, y + .31, .86 - y, "dark", fix="wd")
            it.rail(x, 0, .028, .028, y, .31, fix="wd")

    for n in (5, 9):
        w = .22 * n
        label = f"{n} drops"
        it = festive(f"ice_crystals_{n}", f"Crystal icicle lights, {label}", (w, .06, .46), "strip",
                     1.93, "gutter roofline drops", outside=True, variant=("ice_crystals", label))
        it.box(0, -.015, w, .03, .435, .025, "metal", fix="dh")
        for i, x in enumerate(row(n, .22)):
            y = [0, .21, .11, .24][i % 4]
            it.p("loft", x, 0, .005, .005, y, .435 - y, "white", tw=.06, td=.06, glow=True, fix="wd")

    for key in ("bell", "fir", "starburst"):
        it = festive(f"winter_stake_{key}", f"{TITLES.get(key, key.title())} path stake", (.26, .08, .64), "garden",
                     "floor", "lawn marker", outside=True)
        it.cyl(0, 0, .08, .08, 0, .02, "metal", fix="h")
        it.cyl(0, 0, .022, .022, .02, .49, "metal", fix="wd")
        motif(it, key, 0, .51, .26, .022, .022)

    for n in (3, 5):
        w = .13 * n
        it = festive(f"forest_lamp_{n}", f"Winter forest lamp, {n} trees", (w, .115, .245), "table", "surface",
                     "alpine mantel village", variant=("forest_lamp", f"{n} trees"))
        it.p("rbox", 0, 0, w, .115, 0, .035, "wood", fix="h")
        for i, x in enumerate(row(n, .13)):
            h = [.14, .21, .17, .12, .19][i]
            it.p("lathe", x, 0, .11, .11, .035, h, "white", glow=True,
                 profile=[[.2, 0], [.2, .12], [1, .12], [.55, .44], [.81, .44], [.31, .72], [.56, .72], [0, 1]])

    it = festive("comet_trails", "Shooting star window light", (.96, .034, .32), "wall", 1.5, "comet neon")
    for i in range(3):
        it.face(ribbon([(-.48 + .075 * i, .032 + i * .048), (-.19, .125 + .035 * i), (.32, .14 + .018 * i)], .018),
                -.008, .018, glow=True)
    motif(it, "starburst", .32, .16, .32, .009, .016)

    for cm in (120, 210):
        h = cm / 100
        w = h * .48
        it = festive(f"ribbon_cone_{cm}", f"Ribbon light tree, {cm} cm", (w, w, h), "garden", "floor",
                     "outdoor cone tree", outside=True, variant=("ribbon_cone", f"{cm} cm"))
        it.circle_symbol()
        it.cyl(0, 0, w, w, 0, .035, "metal", fix="h")
        it.cyl(0, 0, .035, .035, .035, h - .115, "metal", fix="wd")
        for i in range(6):
            a = tau * i / 6
            it.p("loft", .44 * w * sin(a), .44 * w * cos(a), .038, .038, .035, h - .135, "white",
                 tx=0, tz=0, tw=.018, td=.018, glow=True, fix="wd")
        motif(it, "starburst", 0, h - .09, .18, .023, .028)

    it = festive("snow_lantern", "Snowball lantern", (.21, .21, .315), "table", "surface", "winter lantern")
    it.circle_symbol()
    it.cyl(0, 0, .21, .21, 0, .035, "wood", fix="h")
    it.sphere(0, 0, .2, .2, .025, .2, "white", glow=True)
    it.cyl(0, 0, .12, .12, .21, .025, "metal", fix="h")
    for x in (-.039, .039):
        it.box(x, 0, .012, .012, .235, .068, "metal", fix="wd")
    it.box(0, 0, .09, .012, .303, .012, "metal", fix="dh")

    for w in (1.2, 1.8):
        label = f"{round(w * 100)} cm"
        it = festive(f"walkway_arch_{round(w * 100)}", f"Light tunnel arch, {label}", (w, .35, 2.25),
                     "garden", "floor", "entrance path archway", outside=True, variant=("walkway_arch", label))
        it.symbol = []
        for sign in (-1, 1):
            x = sign * (w / 2 - .08)
            it.box(x, 0, .16, .35, 0, .055, "metal", fix="wdh")
            it.plan_rect(x, 0, .16, .35)
        outer = w / 2 - .045
        inner = outer - .07

        def arch(r, centre=2.25 - outer):
            return [(-r, .055), *[(r * -cos(i * pi / 9), centre + r * sin(i * pi / 9)) for i in range(10)],
                    (r, .055)]

        it.face(arch(outer) + arch(inner)[::-1], 0, .065, glow=True)
        it.plan_rect(0, 0, 2 * outer, .065)
    return items


def write_christmas():
    write_pack("amluto.lights-christmas", "Christmas lights",
               "Hang a meteor curtain, trim the roof with crystals or line a winter path with "
               "glowing firs, ribbon trees and arches.",
               christmas(), root=PACKS)


if __name__ == "__main__":
    write_strips()
    write_modern()
    write_outdoor()
    write_christmas()
