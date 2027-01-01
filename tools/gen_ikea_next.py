"""Generate the UK expansion. Run from the root, then run tools/build_bundled.py."""

from math import cos, sin, tau
from ikea_shapes import (
    Model,
    SIDES,
    ROOMS,
    case,
    door,
    drawer,
    slats,
    hoop,
    storage,
    accessory,
    shelves,
    bedroom,
    utility,
    dining,
)
import ikea_looks_a
import ikea_looks_b
import ikea_looks_c
import ikea_looks_d
import ikea_looks_e
from ikea_product_shapes import PRODUCTS, WHITE
from ikea_sizes import MODELS
from pack_builder import add_items


def console(i, n):
    i.meta["surface"] = True
    if n == "KALLAX":
        base = 0.184 / i.H if i.H > 0.7 else 0
        if base:
            i.legs(base, "metal", 0.016, 0.06, 0.48, 0.44)
            i.panel(0, 0, 0.984, 0.964, base - 0.032, 0.032, "metal")
        t = 0.038 / i.H
        for y in (base, 1 - t):
            i.panel(0, 0, 1, 1, y, t, "white")
        for s in SIDES:
            i.panel(s * 0.487, 0, 0.026, 1, base + t, 1 - base - 2 * t, "white")
        shelf = base + 0.38 / i.H
        i.panel(0, 0, 0.95, 1, shelf, 0.017 / i.H, "white")
        for x in (-0.237, 0, 0.237):
            i.panel(x, 0, 0.012, 1, base + t, shelf - base - t, "white")
        i.panel(0, 0, 0.012, 1, shelf, 1 - t - shelf, "white")
        return
    sideboard = n in ("HEMNES", "SKRUVBY")
    mesh = n == "FJÄLLBO"
    cols = 3 if sideboard else round(i.W / (0.5 if mesh else 0.6))
    base = 0.16 if sideboard or mesh else 0.072
    if mesh or sideboard:
        i.legs(base, "dark" if mesh else "white", 0.022, 0.076, 0.469, 0.39)
    else:
        i.panel(0, -0.036, 0.94, 0.86, 0, base, "dark")
    if mesh or n in ("BRIMNES", "SKRUVBY"):
        c = "#324357" if n == "SKRUVBY" else "#3d3b39"
        i.meta["colors"] = {"white": c, "front": c}
    case(i, base=base, open_back=mesh, top=0.96)
    i.panel(0, 0, 1, 1, 0.96, 0.04, "white" if n == "BRIMNES" else "wood")
    for j in range(cols):
        x = (j + 0.5) / cols - 0.5
        if j:
            i.panel(j / cols - 0.5, -0.037, 0.012, 0.9, base, 0.96 - base, "white")
        if (sideboard and j == 1 and n == "HEMNES") or n == "BRIMNES":
            count = 3 if sideboard else 1
            pitch = (0.94 - base) / 3 if sideboard else 0.525
            for k in range(count):
                drawer(i, x, base + 0.01 + k * pitch, 0.965 / cols, pitch - 0.016, j * count + count - k, sideboard)
            if not sideboard:
                i.panel(x, -0.04, 1 / cols, 0.91, 0.606, 0.035, "white")
        else:
            i.panel(x, -0.04, 1 / cols, 0.91, 0.557 if sideboard else 0.585, 0.031, "white")
            if n == "SKRUVBY" and j == 1:
                continue
            door(i, x, base + 0.018, 0.966 / cols, (0.926 if sideboard else 0.58) - base, j == cols - 1, mesh, True, j)
            if mesh:
                for k in range(-2, 3):
                    b = i.bind("door", "right" if j == cols - 1 else "left", 90 + j)
                    i.panel(
                        x + k * 0.145 / cols, 0.45, 0.004, 0.007, base + 0.094, 0.58 - base - 0.155, "dark", bind=b
                    )


def couch(i, n):
    seat, arm, sw, sd, gap = {
        "LANDSKRONA": (44, 64, 24, 61, 15),
        "SALTMYRAN": (43, 47, 29, 52, 14),
        "GULLVALLA": (42, 41, 22, 48, 15),
        "HYLTARP": (48, 63, 22, 60, 14),
        "VALNÄS": (49, 55, 46, 72, 14),
    }[n]
    y = seat / 100 / i.H
    d = sd / 100 / i.D
    a = sw / 200 / i.W
    h = gap / 100 / i.H
    i.tags("sofa", "couch", "settee")
    colour = {
        "LANDSKRONA": "#646775",
        "SALTMYRAN": "#798ba5",
        "GULLVALLA": "#929e90",
        "HYLTARP": "#e1d8c6",
        "VALNÄS": "#c5b39a",
    }[n]
    i.meta["colors"] = {"fabric": colour}
    i.legs(h + 0.02, "wood", 0.026, 0.052, 0.437, 0.402)
    i.soft(0, 0, 1, 1, h, y - h - 0.144, "fabric")
    if n == "HYLTARP":
        i.soft(0, 0, 0.998, 0.999, 0.012, h, "fabric", radius=0.04)
    for s in SIDES:
        i.soft(s * (0.5 - a / 2), 0, a, 0.994, y - 0.145, arm / 100 / i.H - y + 0.145, "fabric", radius=0.41)
    i.soft(0, -0.44, 1 - 2 * a, 0.12, y - 0.145, 0.99 - y, "fabric", radius=0.3)  # the back behind the loose cushions
    count = 3 if i.W > 1.8 and n not in ("VALNÄS", "HYLTARP") else 2
    w = (1 - 2 * a) / count
    for j in range(count):
        x = (j - (count - 1) / 2) * w
        i.soft(x, 0.5 - d / 2, w - 0.004, d, y - 0.145, 0.145, "fabric", radius=0.44)
        i.soft(x, 0.045 - d / 2, w - 0.004, 0.91 - d, y - 0.145, 1.145 - y, "fabric", radius=0.34)
        if n == "LANDSKRONA":
            for k in (-1, 1):
                for z in (0.5 - 0.29 * d, 0.5 - 0.7 * d):
                    i.part("cyl", x + k * w * 0.2, z, 0.012, 0.024, y - 0.013, 0.017, "cushion")
                i.part("cyl", x + k * w * 0.2, 0.5 - d, 0.012, 0.02, 0.748, 0.024, "cushion", axis="z")
    if n in ("HYLTARP", "VALNÄS"):
        for s in SIDES:
            i.soft(s * (0.453 - a), -0.046, 0.099, 0.39, y, 0.245, "cushion", radius=0.5)


def star(i, y, wheels):
    for k in range(5):
        a = k * tau / 5
        x, z = 0.435 * cos(a), 0.435 * sin(a)
        bottom = 0.027 / i.H if wheels else 0
        if wheels:
            i.part("cyl", x, z, 0.067, 0.092, 0, 0.06 / i.H, "dark", axis="x")
        i.part("loft", x, z, 0.071, 0.071, bottom, 0.083, "dark", tx=0, tz=0)
    i.disc(0.12, 0.06, y - 0.06, "metal")


def living(i, n):
    if i.group in ("storage", "media"):
        i.tags("sideboard" if i.group == "storage" else "tv unit", "cabinet")
        console(i, n)
    elif i.group == "sofa":
        couch(i, n)
    elif i.group in ("office", "table"):
        i.meta["surface"] = True
        i.tags("table")
        if n == "TORSJÖ":
            i.meta["colors"] = {"metal": "#ba935b"}
            for y in (0.12 / i.H, 0.96):
                i.disc(0.93, y + 0.004, 0.032, "glass")
                hoop(i, y, 0.04)
            i.legs(0.975, "metal", 0.033, 0.033, 0.334, 0.334)
        elif n == "HOLMERUD":
            i.legs(0.07 / i.H, "wood", 0.045, 0.093, 0.345, 0.384)
            for y in (0.07 / i.H, 0.548, 0.936):
                i.panel(0, 0, 1, 1, y, 0.064, "wood")
            for s in SIDES:
                i.panel(s * 0.356, 0, 0.036, 1, 0.169, 0.77, "wood")
            i.panel(0.058, 0, 0.034, 1, 0.609, 0.327, "wood")
        elif n == "ÄMMARYD":
            i.legs(0.934, "white", 0.049, 0.086)
            i.panel(0, 0, 0.889, 0.88, 0.268, 0.041, "white")
            i.panel(0, 0, 1, 1, 0.934, 0.066, "white")
        else:
            c = "dark" if n == "OLSERÖD" else "white"
            for s in SIDES:
                i.panel(0.414 * s, 0, 0.053, 0.985, 0, 0.04, c)
            i.panel(0, -0.403, 0.866, 0.081, 0, 0.04, c)
            if n == "OLSERÖD":
                for s in SIDES:
                    i.panel(s * 0.414, -0.402, 0.053, 0.061, 0.039, 0.911, c)
                i.soft(0, -0.403, 0.79, 0.112, 0.32, 0.381, "fabric")
            else:
                i.panel(0, -0.403, 0.143, 0.13, 0.04, 0.49, c)
                i.panel(0, -0.403, 0.092, 0.092, 0.53, 0.42, "metal")
            i.soft(0, 0, 1, 1, 0.95, 0.05, "wood" if n == "OLSERÖD" else c)
    elif n == "DYVLINGE":
        star(i, 0.28, False)
        i.meta["colors"] = {"fabric": "#db7036", "cushion": "#ac552e"}
        i.soft(0, 0.135, 1, 0.73, 0.28, 0.332, "fabric", radius=0.5)
        i.soft(0, -0.331, 0.964, 0.338, 0.327, 0.673, "fabric", radius=0.5)
        for s in SIDES:
            for z in (0.018, 0.244):
                i.part("cyl", s * 0.162, z, 0.048, 0.04, 0.6, 0.017, "cushion")
            i.part("cyl", s * 0.162, -0.165, 0.041, 0.026, 0.762, 0.042, "cushion", axis="z")
    elif n in ("STRANDMON", "GLOSTAD", "KIVIK"):
        h = {"STRANDMON": 0.3, "KIVIK": 0.07, "GLOSTAD": 0.36}[n]
        i.legs(h + 0.04 if n == "GLOSTAD" else h, "wood" if n == "STRANDMON" else "dark", 0.055, 0.082, 0.383, 0.36)
        if n == "GLOSTAD":
            i.soft(0, 0, 1, 1, h, 1 - h, "fabric", radius=0.45)
        else:
            i.tags("storage", "footrest")
            i.walls("fabric", 0.748 - h, 0.067, h, 0.98, 0.98)
            i.soft(0, 0, 1, 1, 0.748, 0.252, "fabric", bind=i.bind("lid", "back", 73), radius=0.46)
    elif n == "ALSEDA":
        for j in range(6):
            i.disc(1 - 0.025 * abs(2 - j), j / 6, 1 / 6, "wood")
    elif n == "LILLESÄTER":
        i.turn([[0, 0], [0.8, 0], [0.95, 0.05], [1, 0.22], [1, 0.78], [0.95, 0.92], [0.8, 1], [0, 1]], "fabric")
    else:
        c = "wood" if n == "TOLKNING" else "fabric"
        i.tags("storage", "pouffe")
        i.turn([[0, 0], [0.798, 0], [0.971, 0.22], [0.98, 0.85], [0.88, 0.85], [0.78, 0.1], [0, 0.1]], c)
        i.disc(1, 0.85, 0.15, c, bind=i.bind("lid", "back", 74))


def office_chair(i, n):
    y = 0.56 / i.H
    tall = n == "JÄRVFJÄLLET"
    i.tags("swivel", "office", "chair")
    i.meta["colors"] = {"fabric": "#373636" if tall else "#ac7954" if n == "ALEFJÄLL" else "#cec1b2"}
    star(i, y - 0.063, True)
    i.soft(0, 0.052, 0.805, 0.72, y - 0.075, 0.075, "fabric", radius=0.48)
    i.panel(0, -0.347, 0.147, 0.218, y - 0.082, 0.047, "dark")
    i.panel(0, -0.444, 0.147, 0.076, y - 0.066, 0.307, "dark")
    i.soft(0, -0.369, 0.72, 0.147, y + 0.035, (0.844 if tall else 1) - y - 0.035, "fabric", radius=0.49)
    if tall:
        i.panel(0, -0.414, 0.148, 0.052, 0.8, 0.16, "dark")
        i.soft(0, -0.36, 0.48, 0.154, 0.883, 0.117, "fabric", radius=0.48)
    for s in SIDES:
        i.panel(0.424 * s, 0, 0.065, 0.065, y - 0.053, 0.19, "metal")
        i.soft(0.424 * s, 0, 0.092, 0.473, y + 0.137, 0.035, "dark")


def bunk_bed(i):
    i.legs(1, "white", 0.054, 0.033, 0.473, 0.483)
    for y in (0.188, 0.743):
        i.panel(0, 0, 0.965, 0.968, y, 0.042, "white")
        i.soft(0, 0, 0.917, 0.955, y + 0.042, 0.074, "white")
        for s in SIDES:
            for j in range(3):
                i.panel(0, 0.481 * s, 0.975, 0.018, y + 0.045 + j * 0.081, 0.045, "white")
            i.panel(s * 0.469, 0, 0.038, 0.969, y, 0.085, "white")
    for j in range(2):
        i.panel(-0.474, 0, 0.033, 0.976, 0.874 + 0.075 * j, 0.051, "white")
        i.panel(0.474, -0.095, 0.033, 0.746, 0.874 + 0.075 * j, 0.051, "white")
    for z in (0.28, 0.464):
        i.panel(0.466, z, 0.068, 0.031, 0, 1, "white")
    for j in range(5):
        i.panel(0.468, 0.37, 0.057, 0.184, 0.113 + j * 0.159, 0.033, "white")


def portable(i, n):
    chair = "chair" in i.meta["family"]
    y = 0.45 / i.H if chair else 1
    c = "white" if n == "FEJAN" else "wood"
    for side in SIDES:
        x = 0.407 * side
        for s in SIDES:
            i.part("loft", x, 0.434 * s, 0.052, 0.055, 0, y - 0.046, "dark", tz=-0.295 * s)
        if chair:
            i.part("loft", x, -0.235, 0.052, 0.058, y - 0.055, 1.045 - y, "dark", tz=-0.459)
        i.panel(x, 0.052 if chair else 0, 0.044, 0.84 if chair else 0.96, y - 0.114, 0.061, c)
    if chair:
        for j in range(4):
            i.panel(0, 0.406 - j * 0.184, 1, 0.162, y - 0.053, 0.053, c)
        for j in range(2):
            i.panel(0, -0.391 - j * 0.062, 1, 0.071, 0.779 + j * 0.119, 0.102, c)
    elif n == "FEJAN":
        i.panel(0, 0, 1, 1, 0.951, 0.049, "white")
    else:
        slats(i, 0.947, 0.053, 6, c)
    if not chair:
        i.meta["surface"] = True


def luminaire(i, n):
    desk = n in ("STORSEGEL", "TOKABO")
    i.meta.update(light="table" if desk else "floor", electric=True)
    if desk:
        i.meta.update(mount="surface")
    i.tags("lamp", "light")
    if n == "TOKABO":
        i.turn(
            [
                [0, 0],
                [0.6, 0],
                [0.548, 0.35],
                [0.82, 0.355],
                [1, 0.51],
                [0.99, 0.72],
                [0.85, 0.884],
                [0.63, 0.966],
                [0.34, 1],
                [0, 1],
            ],
            "white",
            glow=True,
        )
        return
    if n == "ÅRSTID":
        i.meta["colors"] = {"metal": "#b89a64"}
        i.disc(0.777, 0, 0.023, "metal")
        i.disc(0.064, 0.023, 0.822, "metal")
        for j in range(18):
            a = tau * j / 18
            i.part(
                "loft",
                0.481 * cos(a),
                0.481 * sin(a),
                0.023,
                0.023,
                0.803,
                0.184,
                "white",
                tx=0.379 * cos(a),
                tz=0.379 * sin(a),
                glow=True,
            )
        y = 0.8
    else:
        speaker = n == "SYMFONISK"
        y = 0.805 if speaker else 0.442
        for j in range(3):
            a = tau * j / 3
            i.part(
                "loft",
                0.457 * cos(a),
                0.457 * sin(a),
                0.052,
                0.052,
                0,
                y + 0.04,
                "dark" if speaker else "wood",
                tx=0.074 * cos(a),
                tz=0.074 * sin(a),
            )
        if speaker:
            i.tags("wifi", "speaker", "Sonos", "bamboo")
            i.disc(0.52, 0.619, 0.202, "dark")
            i.disc(0.56, 0.634, 0.012, "metal")
            for k in range(16):
                a = k * tau / 16
                i.part(
                    "loft",
                    0.477 * cos(a),
                    0.477 * sin(a),
                    0.029,
                    0.029,
                    y,
                    1 - y,
                    "wood",
                    tx=0.376 * cos(a),
                    tz=0.376 * sin(a),
                )
    i.turn([[0, 0], [1, 0], [0.775, 1], [0, 1]], "white", 1, y, 1 - y, glow=True)


def study(i, n):
    if i.group == "lamp":
        luminaire(i, n)
    elif n == "SYMFONISK":
        i.tags("Sonos", "wifi", "speaker", "picture")
        i.meta.update(mount="wall", wall_y=1.17, electric=True)
        i.soft(0, -0.042, 1, 0.916, 0, 1, "dark")
        i.panel(0, 0.439, 0.96, 0.05, 0.017, 0.962, "fabric")
        for j in range(8):
            i.part("loft", -0.41 + j * 0.059, 0.478, 0.022, 0.019, 0.092, 0.834, "dark", tx=0.416 - j * 0.072)
        i.panel(0.425, 0.481, 0.035, 0.038, 0.038, 0.008, "white", glow=True)
    elif i.group == "deco":
        i.tags("mat", "rug", "entrance")
        c = "dark" if n == "ÖSTERILD" else "wood"
        i.panel(0, 0, 1, 1, 0, 0.72, c)
        i.panel(0, 0, 0.965, 0.967, 0.72, 0.28, "fabric" if c == "dark" else c)
        if c == "dark":
            i.meta["colors"] = {"fabric": "#54565a"}
    elif i.group == "plant":
        i.meta.update(mount="surface")
        i.tags("plant", "pot", "planter")
        if n == "BROKSPIREA":
            i.meta["colors"] = {"body": "#b2bfaa"}
        i.turn([[0, 0], [0.735, 0], [0.78, 0.07], [1, 0.91], [1, 1], [0.916, 1], [0.68, 0.09], [0, 0.09]], "body")
    elif n == "MYDAL":
        bunk_bed(i)
    elif n == "TÄRNÖ":
        portable(i, n)
    elif n == "TROFAST":
        i.meta.update(mount="surface")
        i.tags("toys", "bin")
        i.walls("white", 0.91, 0.042, width=0.932, depth=0.942)
        for s in SIDES:
            i.panel(0.465 * s, 0, 0.07, 1, 0.91, 0.09, "white")
            i.panel(0, 0.469 * s, 0.906, 0.062, 0.91, 0.09, "white")
    elif n == "RESÖ":
        for s in SIDES:
            i.panel(s * 0.356, 0, 0.061, 1, 0.394, 0.099, "wood")
            for t in SIDES:
                i.part("loft", s * 0.356, 0.389 * t, 0.056, 0.061, 0, 0.946, "wood", tz=0.13 * t)
            i.panel(0, s * 0.412, 1, 0.172, 0.493, 0.057, "wood")
        for j in range(4):
            i.panel(0, (j - 1.5) * 0.131, 1, 0.118, 0.944, 0.056, "wood")
    elif n in ("MAMMUT", "SUNDVIK"):
        i.meta["surface"] = True
        if n == "MAMMUT":
            for s in SIDES:
                for t in SIDES:
                    i.part("cyl", 0.376 * s, 0.336 * t, 0.126, 0.17, 0, 0.892, "white")
            i.soft(0, 0, 1, 1, 0.881, 0.119, "white", radius=0.5)
        else:
            i.legs(0.948, "white", 0.052, 0.079)
            i.meta["colors"] = {"white": "#7c9cb3"}
            i.panel(0, 0, 1, 1, 0.948, 0.052, "white")
            for s in SIDES:
                i.panel(0, s * 0.41, 0.875, 0.05, 0.814, 0.134, "white")
    elif n in ("ALEFJÄLL", "JÄRVFJÄLLET"):
        office_chair(i, n)
    elif n == "ALEX":
        case(i, 1)
        door(i, 0, 0.027, 0.966, 0.927)
        i.meta["surface"] = True
    elif n == "LENNART":
        utility(i, "JONAXEL")
    elif n == "FRIIDROTT":
        i.legs(0.11, "dark", 0.083, 0.074)
        case(i, base=0.11)
        for j in range(4):
            drawer(i, 0, 0.145 + j * 0.2, 0.956, 0.19, 4 - j)
        i.meta["surface"] = True
    else:
        i.meta["surface"] = True
        i.tags("desk", "workstation")
        for s in SIDES:
            i.panel(0.478 * s, 0, 0.044, 1, 0, 0.934, "white")
        i.panel(0, 0, 1, 1, 0.934, 0.066, "white")
        i.panel(0, -0.448, 0.92, 0.06, 0.681, 0.253, "white")
        if n == "TORALD":
            i.panel(0, -0.166, 0.93, 0.664, 0.861, 0.029, "white")


def tray_drawer(i, x, y, w, h, number, knob=False):
    """An open U section on a single fixed slide, with the front and pull on the moving tray."""
    b = i.bind(f"drawer_{number}", "drawer")
    i.panel(x, -0.044, w * 0.36, 0.892, y + 0.065 * h, h * 0.035, "metal")
    i.panel(x, 0.44, w, 0.04, y, h, "front", bind=b)
    i.part(
        "poly",
        x,
        0.04,
        w * 0.86,
        0.76,
        y + 0.1 * h,
        0.615 * h,
        "white",
        axis="z",
        bind=b,
        pts=[
            [-0.5, -0.5],
            [0.5, -0.5],
            [0.5, 0.5],
            [0.465, 0.5],
            [0.465, -0.378],
            [-0.465, -0.378],
            [-0.465, 0.5],
            [-0.5, 0.5],
        ],
    )
    i.panel(x, 0.48, w * (0.064 if knob else 0.36), 0.04, y + 0.49 * h, h * 0.105, "metal", bind=b)


def vintage_sofa(i, n):
    i.tags("sofa", "couch", "settee")
    if n == "BEDDINGE":
        i.legs(0.224, "metal", 0.027, 0.046)
        i.panel(0, 0, 0.941, 0.89, 0.224, 0.061, "metal")
        i.soft(0, 0.13, 1, 0.74, 0.272, 0.213, "fabric", radius=0.46)
        i.part("loft", 0, -0.186, 1, 0.222, 0.276, 0.724, "fabric", tz=-0.389)
        i.meta["colors"] = {"fabric": "#a6514d"}
        return
    pocket = n == "NORSBORG"
    a = (0.148 if pocket else 0.088) / i.W
    low = 0.2 if pocket else 0.178  # the underside of the frame
    rear = 0.88 / i.D if i.layout else 1
    count = 1 if i.W < 1.2 else 2 if i.W < 2.1 else 3 if i.W < 2.6 else 4
    w = (1 - 2 * a) / count

    def foot(x, z):
        if pocket:
            i.part("cyl", x, z, 0.055 / i.W, 0.055 / i.D, 0, low + 0.016, "wood")
        else:
            i.panel(x, z, 0.044 / i.W, 0.046 / i.D, 0, 0.194, "wood")

    i.soft(0, -0.5 + 0.045 * rear, 1 - 2 * a, 0.09 * rear, low, 0.858 - low, "fabric", radius=0.3)
    for s in SIDES:
        i.soft(s * (0.5 - a / 2), -0.5 + rear / 2, a - 0.006, rear, low, 0.738 - low, "fabric")
        if pocket:
            i.soft(s * 0.494, -0.5 + rear * 0.42, 0.012, rear * 0.45, 0.241, 0.257, "cushion")
    for j in range(count):
        long = (j == 0 and i.layout in ("left", "double")) or (j == count - 1 and i.layout in ("right", "double"))
        depth = 1 if long else rear
        x = w * (j - (count - 1) / 2)
        # One frame spans the seats. Only a chaise needs a further pair of feet.
        if j == 0:
            i.soft(0, -0.5 + rear / 2, 1 - 2 * a, rear, low, 0.341 - low, "fabric")
            for z in (-0.5 + 0.097 * rear, -0.5 + 0.903 * rear):
                for s in SIDES:
                    foot(s * (0.475 - a), z)
        if long:
            i.panel(x, rear / 2, w, 1 - rear, low, 0.341 - low, "fabric")
            for s in SIDES:
                foot(x + w * 0.406 * s, 0.425)
        i.soft(
            x, -0.5 + (depth + 0.24 * rear) / 2, w - 0.004, depth - 0.24 * rear, 0.341, 0.179, "fabric", radius=0.49
        )
        i.soft(x, -0.5 + 0.15 * rear, w - 0.004, 0.18 * rear, 0.34, 0.66, "fabric", radius=0.46)


def washbasin(i, n):
    i.tags("sink", "basin", "vanity")
    i.meta.update(mount="surface")
    if n in ("HÖRVIK", "KATTEVIK", "TÖRNVIKEN"):
        foot = 0.92 if n == "TÖRNVIKEN" else 0.61
        i.turn(
            [[0, 0], [foot, 0], [0.97, 0.71], [1, 1], [0.917, 1], [0.782, 0.373], [0.54, 0.218], [0, 0.218]], "white"
        )
        i.disc(0.1, 0.218, 0.056, "metal")
        return
    count = 2 if i.layout else 1
    margin = 0.08 if n == "ODENSVIK" else 0.147
    i.panel(0, 0, 1, 1, 0, 0.24, "white")
    i.panel(0, -0.391, 1, 0.218, 0.24, 0.76, "white")
    i.panel(0, 0.456, 1, 0.088, 0.24, 0.76, "white")
    for j in range(count):
        x = (j + 0.5) / count - 0.5
        for s in SIDES:
            i.panel(x + s * (0.5 - margin / 2) / count, 0.065, margin / count, 0.694, 0.24, 0.76, "white")
        i.part("cyl", x, -0.141, 0.045 / i.W, 0.09, 0.24, 0.086, "metal")
        i.part("cyl", x, -0.39, 0.033 / i.W, 0.07, 0.99, 0.01, "dark")


def vanity(i, n):
    f = i.meta["family"]
    if n == "TOLKEN":
        i.tags("worktop", "bathroom")
        i.meta.update(mount="surface", surface=True)
        i.panel(0, 0, 1, 1, 0, 1, "wood" if i.W > 1 else "white")
        return
    if n != "GODMORGON":
        washbasin(i, n)
        return
    i.meta.update(mount="wall", wall_y=0.12 if i.H > 1.5 else 1.045 if i.H > 0.8 else 0.8 - i.H)
    if "washstand" in f:
        i.meta["surface"] = True
        case(i)
        count = 1 if i.H < 0.4 else 2
        for j in range(count):
            tray_drawer(i, 0, 0.07 + j * 0.86 / count, 0.97, 0.849 / count, count - j)
    elif "open" in f:
        case(i, 1 if i.H > 0.4 else 0, colour="wood")
    else:
        mirror = "mirror" in f
        if mirror:
            i.tags("mirror", "medicine")
            # White has to be named: a front colour alone would also colour the cupboard behind it.
            i.meta["colors"] = {"front": "#aebfc9", "white": WHITE}
        case(i, 5 if i.H > 1.5 else 3)
        for s in SIDES if i.W > 0.4 else [0]:
            if not mirror:
                door(i, s * 0.25, 0.014, 0.49 if s else 0.977, 0.97, s > 0)
                continue
            b = i.bind("door", "right" if s > 0 or i.layout == "right hinge" else "left")
            w = 0.494 if s else 0.99
            i.panel(s * 0.25, 0.45, w, 0.06, 0.006, 0.988, "white", bind=b)
            i.panel(s * 0.25, 0.488, w, 0.024, 0.006, 0.988, "front", bind=b)


def archive(i, n):
    f = i.meta["family"]
    i.tags("archive")
    if i.group == "sofa":
        vintage_sofa(i, n)
    elif i.group == "bath":
        vanity(i, n)
    elif n == "SYMFONISK":
        i.tags("Sonos", "wifi", "music", "bookshelf")
        i.meta.update(mount="surface", electric=True)
        i.soft(0, -0.041, 1, 0.918, 0, 1, "white")
        i.soft(0, 0.459, 0.94, 0.082, 0.03, 0.94, "fabric")
        for j in (-1, 0, 1):
            i.panel(j * 0.114, 0.497, 0.053, 0.006, 0.07, 0.024, "metal")
        i.panel(0, 0.495, 0.039, 0.01, 0.101, 0.017, "white", glow=True)
    elif n == "DETOLF":
        i.tags("display case", "collector", "glass")
        for y in (0, 0.978):
            i.panel(0, 0, 1, 1, y, 0.022, "dark")
        i.legs(0.956, "metal", 0.024, 0.029, 0.396, 0.34, 0.022)
        for s in SIDES:
            i.panel(s * 0.463, -0.025, 0.015, 0.87, 0.022, 0.956, "glass")
        i.panel(0, -0.455, 0.92, 0.019, 0.022, 0.956, "glass")
        for j in range(1, 4):
            i.panel(0, 0, 0.874, 0.795, j * 0.245, 0.006, "glass")
        right = i.layout == "right hinge"
        b = i.bind("door", "right" if right else "left")
        i.panel(0, 0.429, 0.928, 0.024, 0.022, 0.956, "glass", bind=b)
        i.panel(-0.397 if right else 0.397, 0.47, 0.071, 0.06, 0.47, 0.05, "metal", bind=b)
    elif n == "GNEDBY":
        i.tags("cd", "dvd", "media")
        case(i, 10, base=0.035)
        i.panel(0, 0, 0.926, 0.868, 0, 0.035, "white")
    elif n == "HEMMAHOS":
        i.meta.update(mount="surface")
        i.soft(0, 0, 1, 1, 0, 0.95, "fabric")
        for j in range(7):
            i.panel((j - 3) * 0.131, 0, 0.066, 0.926, 0.95, 0.05, "dark")
    elif n == "ALGOT":
        i.meta.update(mount="surface")
        i.walls("glass")
        for s in SIDES:
            i.panel(s * 0.47, 0, 0.06, 0.984, 0.89, 0.11, "white")
            i.panel(0, s * 0.471, 0.975, 0.058, 0.89, 0.11, "white")
            for j in range(5):
                i.panel((j - 2) * 0.194, s * 0.481, 0.013, 0.022, 0.022, 0.931, "white")
    elif n == "STUVA":
        i.tags("toy storage", "nursery")
        if "wardrobe" in f:
            case(i)
            for s in SIDES:
                door(i, s * 0.25, 0.023, 0.487, 0.955, s > 0)
            for y in [0.1, 0.25, 0.856] if i.H > 1.5 else [0.166]:
                i.panel(0, 0, 0.95, 0.816, y, 0.014, "white")
            i.part("cyl", 0, 0, 0.95, 0.045, 0.768, 0.012, "metal", axis="x")
        elif "bench" in f:
            i.meta["surface"] = True
            for s in SIDES:
                i.panel(0.478 * s, 0, 0.044, 1, 0, 0.92, "white")
            i.panel(0, 0, 1, 1, 0.92, 0.08, "white")
            if "toy" in f:
                i.panel(0, -0.49, 0.965, 0.02, 0, 0.92, "white")
                tray_drawer(i, 0, 0.078, 0.88, 0.804, 1)
        else:
            if i.layout == "wall":
                i.meta.update(mount="wall", wall_y=1.12)
            case(i)


def moulded_chair(i, n):
    bar = "counter" in i.meta["family"] or "bar_chair" in i.meta["family"]
    padded = n == "BERGMUND"
    c = "fabric" if padded else "white"
    timber = "white" if n == "NORDVIKEN" else "dark" if padded else "wood"
    seat = 0.64 if n == "GRÖNSTA" and bar else 0.62 if bar else 0.45
    y = seat / i.H
    i.tags("bar stool" if bar else "garden chair")
    for s in SIDES:
        for t in SIDES:
            i.part("loft", s * 0.425, t * 0.42, 0.076, 0.076, 0, y - 0.04, timber, tx=s * 0.314, tz=t * 0.282)
        if bar:
            i.panel(s * 0.378, 0, 0.05, 0.765, 0.243, 0.041, timber)
            i.panel(0, s * 0.372, 0.773, 0.057, 0.243, 0.041, timber)
    i.soft(0, 0.03, 0.92, 0.862, y - 0.077, 0.077, c, radius=0.44)
    if n == "NORDVIKEN":
        for s in SIDES:
            i.part("loft", s * 0.327, -0.314, 0.066, 0.069, y - 0.075, 1.07 - y, c, tz=-0.436)
        i.soft(0, -0.426, 0.866, 0.147, 0.858, 0.142, c)
    else:
        i.soft(0, -0.399, 0.912, 0.195, y - 0.06, 1.06 - y, c, radius=0.5)
        if "armchair" in i.meta["family"]:
            for s in SIDES:
                i.soft(0.421 * s, -0.087, 0.153, 0.684, y - 0.06, 0.321, c, radius=0.5)


def furniture(i, n):
    f = i.meta["family"]
    if n == "LOMMARP":
        tall = i.H > 1.5
        i.meta["colors"] = {"front": "#385055", "white": "#385055", "metal": "#ba995d"}
        i.legs(0.107, "white", 0.055, 0.085)
        case(i, base=0.107, top=0.968)
        i.panel(0, 0, 1, 1, 0.968, 0.032, "white")
        for s in SIDES:
            door(i, s * 0.25, 0.129, 0.485, 0.258 if tall else 0.631, s > 0, framed=True)
            if tall:
                door(i, s * 0.25, 0.398, 0.485, 0.546, s > 0, True, True, 1)
        for y in (0.243, 0.388, 0.536, 0.67, 0.804) if tall else (0.43, 0.759):
            i.panel(0, -0.04, 0.962, 0.904, y, 0.019, "white")
        if not tall:
            tray_drawer(i, 0, 0.779, 0.984, 0.167, 1, True)
    elif n == "KOLON":
        i.tags("office", "chair mat")
        i.panel(0, 0, 1, 1, 0, 1, "glass")
    elif n in ("SINDAL", "TRAMPA"):
        i.tags("mat", "entrance")
        i.panel(0, 0, 1, 1, 0, 0.844, "wood")
        i.panel(0, 0, 0.962, 0.946, 0.844, 0.156, "wood")
    elif n in ("BROGRUND", "FLORSJÖN"):
        i.tags("bathroom bin", "bin", "bathroom")
        c = "metal" if n == "BROGRUND" else "body"
        i.walls(c, 0.883, 0.053)
        i.soft(0, 0, 1, 1, 0.883, 0.117, c, bind=i.bind("lid", "back", 84))
    elif n == "TÅNEBRO":
        i.meta["surface"] = True
        i.legs(0.956, "white", 0.041, 0.041, 0.306, 0.306)
        i.turn([[0, 0], [1, 0], [1, 1], [0.948, 1], [0.948, 0.28], [0, 0.28]], "white", 1, 0.94, 0.06)
    elif n == "FEJAN":
        portable(i, n)
    elif n in ("GRÖNSTA", "NORDVIKEN", "BERGMUND"):
        moulded_chair(i, n)
    elif n == "JÄTTEBO":
        i.tags("modular", "sofa", "storage")
        i.meta["colors"] = {"fabric": "#918c53"}
        i.walls("fabric", 0.394, 0.074, 0, 0.994, 0.966)
        i.soft(0, -0.379, 1, 0.242, 0.357, 0.643, "fabric", radius=0.28)
        i.panel(0, -0.166, 0.978, 0.188, 0.309, 0.085, "fabric")
        i.soft(0, 0.205, 1, 0.59, 0.394, 0.254, "fabric", radius=0.45, bind=i.bind("lid", "back", 49))
    elif n == "HATTEFJÄLL":
        office_chair(i, n)
    elif n == "LAGKAPTEN":
        i.meta.update(mount="surface", surface=True)
        i.tags("desktop", "table top")
        i.panel(0, 0, 1, 1, 0, 1, "white")
    elif n == "KRITTER":
        i.legs(0.952, "white")
        i.panel(0, 0, 1, 1, 0.952, 0.048, "white")
        i.meta["surface"] = True
    elif n == "MOPPE":
        i.meta.update(
            mount="surface", surface=True, colors={"white": "#d8be95", "front": "#d8be95", "metal": "#886440"}
        )
        case(i)
        num = 1
        for j, count in enumerate((3, 2, 1) if i.W > 0.4 else (2, 2, 2)):
            for k in range(count):
                tray_drawer(
                    i, 0.89 * ((k + 0.5) / count - 0.5), 0.063 + 0.291 * (2 - j), 0.883 / count, 0.285, num, True
                )
                num += 1
    elif n == "VATTENKAR":
        i.meta.update(mount="surface", surface=True)
        stand = i.D > 0.2
        c = "wood" if stand else "white"
        for s in SIDES:
            i.panel(0.472 * s, 0, 0.043, 0.975, 0, 0.95, c)
        for y in (0.465 if stand else 0.066, 0.946):
            i.panel(0, 0, 1, 1, y, 0.054, c)
    elif n == "SATSUMAS":
        i.meta["surface"] = True
        i.legs(0.961, "wood", 0.038, 0.096)
        i.panel(0, 0, 1, 1, 0.961, 0.039, "white")
        for s in SIDES:
            i.panel(0, 0.406 * s, 0.893, 0.086, 0.166, 0.042, "wood")
        for j in range(12):
            i.panel((j - 5.5) * 0.077, 0, 0.047, 0.829, 0.208, 0.022, "wood")


def planter(i, n):
    i.tags("planter", "plant", "flower pot")
    if n == "CHILISTRÅN":
        i.meta.update(mount="ceiling", colors={"pot": "#f8f7f0", "metal": "#f8f7f0"})
        i.turn([[0, 0], [0.91, 0], [1, 1], [0.924, 1], [0.844, 0.09], [0, 0.09]], "pot", 1, 0, 0.175)
        for s in SIDES:
            i.panel(s * 0.465, 0, 0.065, 0.065, 0.104, 0.313, "metal")
            i.part("loft", s * 0.465, 0, 0.065, 0.065, 0.417, 0.098, "metal", tx=0)
        i.disc(0.065, 0.514, 0.486, "metal")
        return
    if n in ("LÅNGNÄBB", "DAKSJUS"):
        i.meta["surface"] = True
        i.tags("stand")
        c = "wood" if n == "DAKSJUS" else "white"
        if i.H > 0.5:
            i.disc(0.084, 0, 1, c)
            for j in range(3):
                a = j * tau / 3
                x, z = 0.225 * cos(a), 0.225 * sin(a)
                i.part("cyl", x, z, 0.539, 0.539, 0.356 + 0.293 * j, 0.058, c)
                i.part("cyl", x, z, 0.06, 0.06, 0, 0.358 + 0.293 * j, c)
        else:
            i.legs(0.924, c, 0.067, 0.067, 0.285, 0.285)
            i.disc(1, 0.92, 0.08, c)
            if n == "DAKSJUS":
                for s in SIDES:
                    i.panel(0, s * 0.283, 0.602, 0.07, 0.115, 0.063, c)
        return
    i.meta.update(mount="surface")
    c = "metal" if n in ("BINTJE", "DAIDAI") else "pot"
    tones = {
        "DAIDAI": "#c5a369",
        "SANDKÖRSBÄR": "#d4c5ab",
        "HONUNGSPALM": "#42634b",
        "GLACIÄRBJÖRN": "#e7e3df",
        "KVASTSPIREA": "#e5dfd3",
        "GRADVIS": "#caa5a4" if i.H < 0.13 else "#424242",
        "BROKTRAST": "#62615d",
    }
    if n in tones:
        i.meta["colors"] = {c: tones[n]}
    fluted = n in ("GRADVIS", "HONUNGSPALM")
    foot = 0.72 if n in ("BROKTRAST", "KVASTSPIREA") else 0.87
    if n == "GLACIÄRBJÖRN":
        i.ribbed(foot, 0.975, c, 0.022)
        return
    i.turn(
        [
            [0, 0],
            [foot, 0],
            [0.948, 0.184],
            [0.987, 0.843],
            [1, 0.948],
            [1, 1],
            [0.907, 1],
            [0.869, 0.121],
            [0, 0.121],
        ],
        c,
        0.953 if fluted else 1,
    )
    if fluted:
        for j in range(10):
            a = j * tau / 10
            i.part("cyl", 0.465 * cos(a), 0.465 * sin(a), 0.053, 0.053, 0.19, 0.775, c)


def vessel(i, n):
    i.meta.update(mount="surface")
    i.tags("vase", "flowers")
    if n == "FRÖVÄXT":
        i.meta["colors"] = {"body": "#edc7bd" if i.H < 0.15 else "#e6e4da"}
        i.turn([[0, 0], [0.78, 0], [1, 0.167], [1, 1], [0.865, 1], [0.861, 0.172], [0, 0.172]], "body", 0.95)
        for s in SIDES:
            i.part("sphere", s * 0.145, 0.451, 0.086, 0.074, 0.659, 0.049, "dark")
            i.part("loft", 0, 0.463, 0.062, 0.048, 0.451, 0.051, "dark", tx=s * 0.173, tz=0.442)
        i.part("sphere", 0, 0.456, 0.12, 0.087, 0.536, 0.117, "body")
    elif n == "KÄLLARHALS":
        i.meta["colors"] = {"body": "#dd7844"}
        i.turn(
            [
                [0, 0],
                [0.563, 0],
                [1, 0.186],
                [0.923, 0.329],
                [0.583, 0.436],
                [0.885, 0.542],
                [0.97, 0.677],
                [0.746, 0.817],
                [0.526, 0.864],
                [0.526, 1],
                [0.431, 1],
                [0.431, 0.734],
            ],
            "body",
        )
    elif n == "KARAFF":
        i.turn(
            [
                [0, 0],
                [1, 0],
                [0.97, 0.396],
                [0.502, 0.72],
                [0.61, 1],
                [0.556, 1],
                [0.441, 0.721],
                [0.9, 0.39],
                [0.929, 0.06],
                [0, 0.06],
            ],
            "glass",
        )
    elif n == "GRÅSPARV":
        i.turn(
            [
                [0, 0],
                [0.697, 0],
                [0.939, 0.195],
                [1, 0.469],
                [0.838, 0.706],
                [0.346, 0.885],
                [0.346, 1],
                [0.26, 1],
                [0.26, 0.79],
            ],
            "glass",
        )
    else:
        i.turn([[0, 0], [0.853, 0], [0.868, 0.084], [1, 0.948], [1, 1], [0.934, 1], [0.806, 0.11], [0, 0.11]], "glass")


def fitting(i, n):
    i.tags("lamp", "light")
    i.meta.update(electric=True)
    if n == "TÄRNABY":
        i.meta.update(light="table", mount="surface")
        i.turn([[0, 0], [1, 0], [1, 0.39], [0.788, 0.704], [0.417, 0.916], [0.417, 1], [0, 1]], "dark", 1, 0, 0.32)
        i.turn(
            [
                [0.663, 0],
                [0.911, 0.136],
                [1, 0.312],
                [0.96, 0.435],
                [0.717, 0.635],
                [0.713, 1],
                [0.661, 1],
                [0.659, 0.616],
                [0.915, 0.427],
                [0.918, 0.251],
                [0.61, 0],
            ],
            "glass",
            0.665,
            0.32,
            0.68,
        )
        i.part("sphere", 0, 0, 0.256, 0.256, 0.302, 0.33, "white", glow=True)
        i.part("cyl", 0, 0.421, 0.142, 0.153, 0.125, 0.092, "metal", axis="z")
    elif n == "VIDJA":
        i.meta.update(light="floor")
        i.disc(1, 0, 0.038, "metal")
        for j in range(6):
            i.disc(0.983, 0.038 + j * 0.16, 0.16, "white", glow=True)
            i.disc(1, 0.193 + j * 0.16, 0.007, "metal")
    else:
        wall = i.layout == "wall"
        if wall:
            i.meta.update(mount="wall", light="wall", wall_y=1.68)
        else:
            i.meta.update(mount="ceiling", light="ceiling")
        if n == "FRIHULT":
            if wall:
                i.part("cyl", 0, -0.406, 0.66, 0.188, 0.17, 0.66, "metal", axis="z")
                i.part("sphere", 0, 0.078, 1, 0.844, 0, 1, "white", glow=True)
            else:
                i.disc(0.66, 0.811, 0.189, "metal")
                i.part("sphere", 0, 0, 1, 1, 0, 0.844, "white", glow=True)
        elif wall:
            i.part("cyl", 0, -0.363, 0.977, 0.274, 0.012, 0.976, "white", axis="z")
            i.part("cyl", 0, 0.137, 1, 0.726, 0, 1, "white", axis="z", glow=True)
        elif n == "TRUBBRUFSE":
            i.disc(1, 0.116, 0.884, "wood")
            i.disc(0.886, 0, 0.129, "white", glow=True)
        elif n == "KÄRRNOCKA":
            i.disc(0.654, 0.781, 0.219, "white")
            i.turn(
                [[0, 0], [0.442, 0.048], [0.79, 0.228], [1, 0.595], [0.925, 1], [0, 1]],
                "white",
                1,
                0,
                0.789,
                glow=True,
            )
        else:
            i.disc(0.95, 0.8, 0.2, "metal")
            i.disc(1, 0, 0.8, "white", glow=True)


def decor(i, n):
    if i.group == "lamp":
        fitting(i, n)
    elif i.group == "plant":
        planter(i, n)
    elif i.group == "vase":
        vessel(i, n)


RECIPES = {
    fn.__name__: fn
    for fn in (storage, accessory, shelves, bedroom, utility, dining, living, study, archive, furniture, decor)
}


LOOKS = ikea_looks_b, ikea_looks_a, ikea_looks_c, ikea_looks_d, ikea_looks_e
for looks in LOOKS:
    PRODUCTS.update(looks.PRODUCTS)
COLOURS = {k: v for looks in LOOKS for k, v in looks.COLOURS.items()}


def billy(i):
    """The 80x30x202 cm one has panel doors at the bottom only, the others to the top."""
    half = i.meta["variant"]["en"] == "80x30x202 cm"
    (ikea_looks_c if half else ikea_looks_d).PRODUCTS["billy_with_panel_doors"](i)


PRODUCTS["billy_with_panel_doors"] = billy


def build():
    items = []
    for family, ikea, name, group, tags, recipe, sizes in MODELS:
        for article, w, d, h, layout in sizes:
            size = f"{w:g}x{d:g}x{h:g}"
            variant = f"{size} cm" + (f" · {layout}" if layout else "")
            key = f"{family}_{article}" + (f"_{layout[0]}" if layout else "")
            i = Model(key, f"{name} {variant}", (w / 100, d / 100, h / 100), group)
            i.meta.update(ikea=ikea, family=family, variant={"en": variant}, room=ROOMS[group].split(), tags=tags)
            i.layout = layout
            if family in PRODUCTS:
                PRODUCTS[family](i)
            else:
                RECIPES[recipe](i, ikea)
            if colours := COLOURS.get(key) or COLOURS.get(family):
                i.meta["colors"] = {**i.meta.get("colors", {}), **colours}
            if not i.meta["tags"]:
                i.tags(name.lower())
            if not i.parts or len(key) > 40:
                raise ValueError(key)
            # The pack needs a 10 mm box. Keep thinner mats at their real height inside it.
            i.H = max(i.H, 0.01)
            i.settle()
            for part in i.parts:
                if abs(part.get("rot", 0)) > 360:
                    part["rot"] = round(part["rot"] % 360, 4)
            original = i.W, i.D, i.H
            if tuple(i.data()["size"]) != original:
                raise ValueError(f"{key} grew beyond {original}")
            items.append(i)
    return items


if __name__ == "__main__":
    add_items(
        "amluto.ikea-uk",
        build(),
        15,
        "Release 15: More IKEA UK furniture and accessories, including upright and horizontal cube storage, working drawers and lamps.",
    )
