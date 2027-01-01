"""UK recipes drawn one by one from the product itself, for shapes the shared recipes cannot give.

Measurements in these recipes are metres, x and z from the centre and y upwards from the floor, front at +z.
`PRODUCTS` names the recipe of a family; gen_ikea_next.py uses it before the shared recipe. Geometry is our own.
"""

# ruff: noqa: E501

from math import atan2, cos, degrees, hypot, pi, sin, tan, tau

from ikea_shapes import SIDES

CORNERS = [(s, t) for s in SIDES for t in SIDES]
WHITE = "#edebe7"


def rod(i, a, b, thick, colour, **kw):
    """A bar between two points: a leaning one is a loft, a level one a cylinder."""
    (x, y, z), (tx, ty, tz) = (a, b) if a[1] <= b[1] else (b, a)
    along = hypot(tx - x, tz - z)
    if ty - y > 0.25 * along:
        i.p("loft", x, z, thick, thick, y, ty - y, colour, tx=tx, tz=tz, **kw)
        return
    if abs(tz - z) < 1e-6:
        i.cyl(x / 2 + tx / 2, z, along, thick, (y + ty - thick) / 2, thick, colour, axis="x", **kw)
    elif abs(tx - x) < 1e-6:
        i.cyl(x, z / 2 + tz / 2, thick, along, (y + ty - thick) / 2, thick, colour, axis="z", **kw)
    else:
        # Along the nearer axis, so that the part's own box stays as near as can be to what is drawn.
        turn, flat = degrees(atan2(tz - z, tx - x)), abs(tx - x) >= abs(tz - z)
        w, d = (along, thick) if flat else (thick, along)
        kw.update(axis="x" if flat else "z", rot=round(turn if flat else turn - 90, 2))
        i.cyl((x + tx) / 2, (z + tz) / 2, w, d, (y + ty - thick) / 2, thick, colour, **kw)


def plate(i, axis, at, thick, points, colour, **kw):
    """A flat outline in metres. `at` is the middle on the axis, or the bottom when the axis is y."""
    us, vs = [p[0] for p in points], [p[1] for p in points]
    u, v, w, h = (max(us) + min(us)) / 2, (max(vs) + min(vs)) / 2, max(us) - min(us), max(vs) - min(vs)
    pts = [[round((a - u) / w, 4), round((b - v) / h, 4)] for a, b in points]
    if axis == "y":
        i.p("poly", u, v, w, h, at, thick, colour, axis=axis, pts=pts, **kw)
    elif axis == "z":
        i.p("poly", u, at, w, thick, v - h / 2, h, colour, axis=axis, pts=pts, **kw)
    else:
        i.p("poly", at, u, thick, w, v - h / 2, h, colour, axis=axis, pts=pts, **kw)


def pull_out(i, number, x, y, w, h, front, deep, slab=0.018):
    """A working drawer between two sides: fixed runners, a front and its tray. Returns the bind for its pull."""
    b = i.bind(f"drawer_{number}", "drawer")
    back = front - slab
    for s in SIDES:
        i.box(x + s * (w / 2 - 0.006), back - deep / 2, 0.0184, deep, y + 0.02, 0.01, "metal")
        i.box(x + s * (w / 2 - 0.02), back - deep / 2, 0.01, deep, y + 0.012, h * 0.6, "white", bind=b)
    i.box(x, front - slab / 2, w, slab, y, h, "front", bind=b)
    i.box(x, back - deep / 2, w - 0.05, deep, y + 0.012, 0.008, "white", bind=b)
    i.box(x, back - deep + 0.005, w - 0.05, 0.01, y + 0.02, h * 0.6 - 0.008, "white", bind=b)
    return b


def framed(i, x, y, w, h, front, edge, bind, fill="front", slab=0.018):
    """A door or drawer front: a frame with a panel set back in it."""
    z = front - slab / 2
    for s in SIDES:
        i.box(x + s * (w - edge) / 2, z, edge, slab, y, h, "front", bind=bind)
    for v in (y, y + h - edge):
        i.box(x, z, w - 2 * edge, slab, v, edge, "front", bind=bind)
    i.box(x, z - 0.003, w - 2 * edge, slab - 0.006, y + edge, h - 2 * edge, fill, bind=bind)


def knob(i, x, y, front, size, colour, bind):
    i.cyl(x, front + 0.006, size * 0.5, 0.012, y - size * 0.25, size * 0.5, colour, axis="z", bind=bind)
    i.cyl(x, front + 0.017, size, 0.01, y - size / 2, size, colour, axis="z", bind=bind)


def shell_case(i, w, back, front, low, high, slab, levels=(), colour="white", sides=True):
    """Two sides, a back and boards at the given heights (their undersides)."""
    deep, mid = front - back, (front + back) / 2
    if sides:
        for s in SIDES:
            i.box(s * (w - slab) / 2, mid, slab, deep, low, high - low, colour)
    i.box(0, back + 0.004, w - 2 * slab, 0.008, low, high - low, colour)
    for y in levels:
        i.box(0, mid + 0.004, w - 2 * slab, deep - 0.008, y, slab, colour)


def bedside(i, *more):
    i.meta.update(surface=True, room=["bedroom", "kids", "dressing"])
    i.tags("nightstand", "bedside", *more)


def brimnes_drawer_table(i):
    bedside(i, "drawer")
    i.meta["colors"] = {"accent": "#c3d3cd"}
    W, D, H = i.W, i.D, i.H
    front = D / 2 - 0.022
    i.box(0, 0, W, D, H - 0.018, 0.018, "white")
    shell_case(i, W - 0.01, -D / 2, front - 0.003, 0, H - 0.018, 0.016, (0.062, 0.335))
    i.box(0, front - 0.05, W - 0.042, 0.014, 0, 0.062, "white")
    b = pull_out(i, 1, 0, 0.082, W - 0.046, 0.25, front, 0.33)
    i.parts.pop(-3), i._raw.pop(-3)  # the plain front gives way to a framed one with frosted glass
    framed(i, 0, 0.082, W - 0.046, 0.25, front, 0.052, b, "accent")
    i.p("rbox", 0, front + 0.01, 0.12, 0.02, 0.298, 0.022, "white", round=0.3, bind=b)


def fagelfjallet_bedside_table(i):
    bedside(i, "door")
    i.meta["colors"] = {"white": "#e4e1da", "front": "#e4e1da", "metal": "#b6935a"}
    W, D, H = i.W, i.D, i.H
    w, front = W - 0.035, D / 2 - 0.028
    i.box(0, 0, W, D, H - 0.014, 0.014, "white")
    i.box(0, -0.004, W - 0.016, D - 0.016, H - 0.026, 0.012, "white")
    shell_case(i, w, -D / 2 + 0.003, front, 0.07, H - 0.026, 0.017, (0.07, 0.395))
    # A plinth with a shallow arch between its feet, round the front and the sides.
    arch = [(-0.5, 0), (-0.34, 0), (-0.31, 0.024), (0.31, 0.024), (0.34, 0), (0.5, 0), (0.5, 0.07), (-0.5, 0.07)]
    plate(i, "z", front - 0.002, 0.018, [(a * (w + 0.014), b) for a, b in arch], "white")
    for s in SIDES:
        plate(i, "x", s * w / 2, 0.014, [(a * (D - 0.04) - 0.012, b) for a, b in arch], "white")
    right = i.layout == "right hinge"
    b = i.bind("door", "right" if right else "left")
    framed(i, 0, 0.09, w - 0.04, 0.303, front + 0.001, 0.047, b)
    knob(i, (-1 if right else 1) * (w / 2 - 0.044), 0.245, front + 0.001, 0.022, "metal", b)


def gullaberg_bedside_cabinet(i):
    W, D, H = i.W, i.D, i.H
    door = W < 0.45
    bedside(i, "drawer", "door" if door else "open shelf")
    i.meta["colors"] = {"white": "#e9e9e6", "front": "#e9e9e6"}
    w, d = W - 0.05, D - 0.052
    low = 0.215 if door else H - 0.235
    i.box(0, 0, W, D, H - 0.018, 0.018, "white")
    for s, t in CORNERS:
        x, z = s * (w / 2 - 0.017), t * (d / 2 - 0.017)
        i.box(x, z, 0.034, 0.034, low, H - 0.018 - low, "white")
        i.p("loft", x + s * 0.004, z, 0.022, 0.022, 0, low, "white", tx=x, tz=z, tw=0.034, td=0.034)
    for s in SIDES:
        i.box(s * (w / 2 - 0.012), 0, 0.014, d - 0.068, low, H - 0.018 - low, "white")
    i.box(0, -d / 2 + 0.01, w - 0.068, 0.01, low, H - 0.018 - low, "white")
    i.box(0, 0, w - 0.036, d - 0.02, low, 0.016, "white")
    top, front = H - 0.03, d / 2 + 0.001
    inner = w - 0.072
    high = 0.118 if door else 0.178
    b = pull_out(i, 1, 0, top - high, inner, high, front, d - 0.06)
    knob(i, 0, top - high / 2, front, 0.03, "white", b)
    i.box(0, front - 0.012, inner, 0.02, H - 0.03, 0.012, "white")
    if door:
        i.box(0, 0, w - 0.036, d - 0.03, top - high - 0.02, 0.016, "white")
        b = i.bind("door", "left")
        y = low + 0.02
        framed(i, 0, y, inner, top - high - 0.024 - y, front, 0.045, b)
        knob(i, inner / 2 - 0.024, y + 0.19, front, 0.028, "white", b)
    else:
        i.box(0, 0, w - 0.02, d - 0.02, 0.2, 0.018, "white")


def radmanso_bedside_table(i):
    bedside(i, "drawer", "walnut")
    i.meta["colors"] = {"white": "#6f5340", "front": "#77593f", "metal": "#c9a45f", "dark": "#26272a"}
    W, D, H = i.W, i.D, i.H
    low, slab = 0.265, 0.018
    for s, t in CORNERS:
        i.cyl(s * (W / 2 - 0.045), t * (D / 2 - 0.045), 0.02, 0.02, 0.012, low - 0.012, "dark")
        i.cyl(s * (W / 2 - 0.045), t * (D / 2 - 0.045), 0.022, 0.022, 0, 0.012, "metal")
    for t in SIDES:
        i.box(0, t * (D / 2 - 0.045), W - 0.09, 0.018, low - 0.02, 0.02, "dark")
    shell_case(i, W, -D / 2, D / 2, low, H, slab, (low, 0.442))
    # The top board lies a little lower than the sides and stops short of the front.
    i.box(0, -0.032, W - 2 * slab, D - 0.072, H - 0.04, slab, "white")
    front = D / 2 - 0.006
    b = pull_out(i, 1, 0, low + 0.022, W - 2 * slab - 0.004, 0.151, front, D - 0.05)
    knob(i, 0, low + 0.1, front - 0.018, 0.018, "metal", b)


def tonstad_bedside_table(i):
    bedside(i, "drawer", "oak")
    oak = "#c89f6e"
    i.meta["colors"] = {"white": oak, "front": "#cda676", "wood": oak}
    W, D, H = i.W, i.D, i.H
    i.p("rbox", 0, 0, W, D, H - 0.022, 0.022, "wood", round=0.3)
    for s, t in CORNERS:
        i.cyl(s * (W / 2 - 0.022), t * (D / 2 - 0.022), 0.04, 0.04, 0, H - 0.022, "wood")
    low, w, d = H - 0.172, W - 0.06, D - 0.05
    for s in SIDES:
        i.box(s * (w / 2 - 0.006), 0, 0.014, d - 0.02, low, 0.15, "wood")
    i.box(0, -d / 2 + 0.008, w, 0.014, low, 0.15, "wood")
    i.box(0, -0.006, w, d - 0.03, low, 0.01, "wood")
    pull_out(i, 1, 0, low + 0.002, W - 0.084, 0.144, D / 2 - 0.012, D - 0.09)
    i.box(0, 0, W - 0.05, D - 0.05, 0.135, 0.018, "wood")


def vikhammer_drawer_table(i):
    bedside(i, "drawer", "black")
    black = "#29292b"
    i.meta["colors"] = {"white": black, "front": "#2f2f31", "metal": "#3b3b3e", "dark": "#232325"}
    W, D, H = i.W, i.D, i.H
    low, bar = 0.355, 0.018
    for s, t in CORNERS:
        i.box(s * (W - bar) / 2, t * (D - bar) / 2, bar, bar, 0, low, "dark")
    for y in (0, low - bar):
        for s in SIDES:
            i.box(0, s * (D - bar) / 2, W - 2 * bar, bar, y, bar, "dark")
            i.box(s * (W - bar) / 2, 0, bar, D - 2 * bar, y, bar, "dark")
    shell_case(i, W, -D / 2, D / 2, low, H - 0.014, 0.014, (low, 0.497))
    i.box(0, 0, W, D, H - 0.014, 0.014, "white")
    pull_out(i, 1, 0, 0.515, W - 0.034, 0.116, D / 2 - 0.002, D - 0.04)


def wheel(i, x, z, size, colour="dark"):
    i.cyl(x, z, size * 0.4, size, 0, size, colour, axis="x")


def ovning_activity_trolley(i):
    i.tags("trolley", "wheels", "craft", "storage", "green", "basket")
    i.meta["colors"] = {"accent": "#7d9f95", "metal": "#a9adb0", "body": "#94b3aa", "cushion": "#f2b91d"}
    W, D, H = i.W, i.D, i.H
    w, d, slab, low, high, tray = W - 0.03, D - 0.02, 0.014, 0.068, 0.57, 0.125
    for s, t in CORNERS:
        x, z = s * (w / 2 - 0.03), t * (d / 2 - 0.03)
        wheel(i, x, z, 0.058, "metal")
        i.box(x, z, 0.026, 0.03, 0.045, low - 0.045, "metal")
    shell_case(i, w, -d / 2, d / 2, low, high, slab, (low, high - slab))
    split = -0.016
    i.box(split, 0, slab, d - 0.01, low + slab, high - low - 2 * slab, "white")
    left, right = split + w / 2 - slab, w / 2 - split - slab
    for y in (0.225, 0.385):
        i.box(split - left / 2, 0.003, left - slab / 2, d - 0.02, y, slab, "white")
    i.box(split + right / 2, 0.003, right - slab / 2, d - 0.02, 0.385, slab, "white")
    # The upper left place has a perforated metal front; lighter rows stand for its holes.
    x = split - left / 2
    i.box(x, d / 2 - 0.002, left + 0.01, 0.01, 0.392, high - 0.392, "accent")
    for j in range(7):
        i.box(x, d / 2 + 0.0035, left - 0.02, 0.003, 0.409 + j * 0.022, 0.008, "body")
    # The basket on top
    i.box(0, 0, W - 0.02, D - 0.01, high, 0.01, "accent")
    for s in SIDES:
        i.box(0, s * (D / 2 - 0.008), W - 0.02, 0.008, high, tray - 0.008, "accent")
        i.box(s * (W / 2 - 0.014), 0, 0.008, D - 0.02, high, tray - 0.008, "accent")
        i.cyl(0, s * (D / 2 - 0.008), W, 0.014, H - 0.014, 0.014, "accent", axis="x")
        i.cyl(s * (W / 2 - 0.014), 0, 0.014, D - 0.016, H - 0.014, 0.014, "accent", axis="z")
        for j in range(4):
            i.box(0, s * (D / 2 - 0.004), W - 0.06, 0.004, high + 0.02 + j * 0.022, 0.008, "body")
            i.box(s * (W / 2 - 0.0095), 0, 0.003, D - 0.05, high + 0.02 + j * 0.022, 0.008, "body")
    i.p("rbox", -0.13, D / 2 - 0.004, 0.03, 0.008, high + 0.03, 0.04, "cushion", round=0.3)


def haddarp_four_way_stool(i):
    i.meta["colors"] = {"body": "#e8641f", "accent": "#d95a1a"}
    i.tags("steps", "stool", "metal")
    H = i.H
    foot, head, step = 0.196, 0.108, 0.215
    for s, t in CORNERS:
        a, b = (s * foot, 0.012, t * foot), (s * head, H - 0.04, t * head)
        i.p("loft", a[0], a[2], 0.027, 0.027, 0.0, b[1], "body", tx=b[0], tz=b[2])
        i.cyl(a[0], a[2], 0.04, 0.04, 0, 0.022, "body")
    # The wide lower step: a round plate with a skirt, cut in a little at the legs.
    edge = [(k * tau / 24, 0.212 if k % 6 in (0, 1, 5) else 0.214) for k in range(24)]
    ring = [(r * cos(a), r * sin(a)) for a, r in edge]
    plate(i, "y", step - 0.03, 0.03, ring, "body")
    plate(i, "y", step, 0.008, [(x * 0.96, z * 0.96) for x, z in ring], "body")
    for s, t in CORNERS:
        y = step - 0.015
        at = foot + (head - foot) * y / (H - 0.04)
        i.cyl(s * (at + 0.008), t * (at + 0.008), 0.03, 0.03, y - 0.012, 0.024, "accent")
    i.p("loft", 0, 0, 0.292, 0.292, H - 0.05, 0.042, "body", tw=0.262, td=0.262)
    i.p("rbox", 0, 0, 0.266, 0.266, H - 0.014, 0.014, "body", round=0.4)
    for j in range(5):  # the tread
        for v, y in ((0.222, H - 0.0015), (0.3, step + 0.0065)):
            i.box(0, (j - 2) * v / 5, v, 0.01, y, 0.0015 if v < 0.25 else 0.003, "accent")


def lockig_potty(i):
    i.tags("toilet", "toddler")
    i.meta["colors"] = {"accent": "#7fdcc9", "white": "#f3f4f3"}
    W, D, H = i.W, i.D, i.H
    i.p("lathe", 0, 0, W, D, 0, 0.012, "accent", profile=[[0, 0], [0.97, 0], [1, 0.5], [0.97, 1], [0, 1]])
    tub = [[0, 0], [0.96, 0], [0.9, 0.4], [0.83, 0.86], [0.79, 1], [0.7, 1], [0.66, 0.5], [0, 0.5]]
    i.p("lathe", 0, 0.0, W, D, 0.01, 0.135, "white", profile=tub)
    i.p(
        "shell", 0, -0.105, W * 0.9, 0.13, 0.05, H - 0.05, "white", taper=0.8, round=0.25,
        side=[[0, 0, 0.72], [0.12, 0, 0.95], [0.28, 0, 1], [0.45, 0, 0.98], [0.62, 0, 0.84], [0.8, 0, 0.6], [1, 0, 0.42]],
        plan=[[0, 0.72], [0.3, 0.93], [0.7, 1], [1, 1]],
    )  # fmt: skip
    cup = [[0, 0], [0.5, 0], [0.8, 0.7], [1, 0.86], [0.98, 1], [0.8, 1], [0.62, 0.72], [0.4, 0.16], [0, 0.16]]
    i.p("lathe", 0, 0.056, 0.19, 0.19, 0.078, 0.08, "accent", profile=cup)
    i.p(
        "shell", 0, 0.13, 0.1, 0.05, 0.12, 0.065, "accent", round=0.5,
        side=[[0, 0.2, 0.55], [0.35, 0.1, 1], [0.7, 0.05, 0.9], [1, 0.2, 0.5]], plan=[[0, 0.7], [0.5, 1], [1, 0.75]],
    )  # fmt: skip


def arch_end(half, low, shoulder, high, foot, clear):
    """The outline of a cot end: two feet, straight edges and a round top."""
    top = [(half * cos(k * pi / 14), shoulder + (high - shoulder) * sin(k * pi / 14)) for k in range(15)]
    return [(half, low), *top, (-half, low), (-half + foot, low), (-half + foot + 0.03, clear), (half - foot - 0.03, clear), (half - foot, low)]  # fmt: skip


def gonatt_cot(i):
    i.tags("nursery", "crib", "baby", "drawer")
    i.meta["colors"] = {"wood": "#d9b98d"}
    W, D, H = i.W, i.D, i.H
    slab = 0.03
    # The long side faces the room, so the drawer under the cot slides out to the front.
    for s in SIDES:
        plate(i, "x", s * (W - slab) / 2, slab, arch_end(D / 2, 0, H - 0.24, H, 0.09, 0.05), "white")
    w, z, rail, base = W - 2 * slab, D / 2 - 0.045, 0.875, 0.295
    for s in SIDES:
        i.box(0, s * z, w, 0.026, rail, 0.042, "white")
        i.box(0, s * z, w, 0.026, base - 0.03, 0.045, "white")
        for j in range(16):
            i.cyl((j - 7.5) * w / 16, s * z, 0.018, 0.018, base + 0.01, rail - base, "white")
    i.box(0, 0, w, 2 * z, base - 0.03, 0.016, "white")
    i.p("rbox", 0, 0, w - 0.01, 2 * z - 0.03, base - 0.014, 0.11, "white", round=0.25)
    i.box(0, -z, w, 0.016, 0.06, base - 0.09, "white")
    i.box(0, 0, w, 2 * z, 0.06, 0.012, "white")
    for s in SIDES:  # the rails the drawer runs on
        i.box(s * (w / 2 - 0.05), 0, 0.02, 2 * z - 0.04, 0.071, 0.006, "metal")
    b = i.bind("drawer_1", "drawer")
    front, y, h = z + 0.014, 0.076, base - 0.11
    i.box(0, front - 0.009, w - 0.006, 0.018, y, h, "front", bind=b)
    i.box(0, 0.01, w - 0.03, 2 * z - 0.028, y, 0.01, "white", bind=b)
    for s in SIDES:
        i.box(s * (w / 2 - 0.02), 0.01, 0.01, 2 * z - 0.028, y + 0.01, h * 0.6, "white", bind=b)
    i.box(0, -z + 0.03, w - 0.05, 0.01, y + 0.01, h * 0.6, "white", bind=b)
    for x in (-0.47, 0, 0.47):
        i.cyl(x, front + 0.012, 0.045, 0.024, y + h / 2 - 0.0225, 0.045, "wood", axis="z", bind=b)


def smagora_cot(i):
    i.tags("baby", "crib", "nursery")
    W, D, H = i.W, i.D, i.H
    side, low, post = H - 0.05, 0.165, 0.036
    # Solid ends: posts, a panel with a gentle arch on top and a curved apron below.
    half = W / 2 - post
    top = [(half * (1 - k / 5), side - 0.01 + (H - side + 0.01) * sin(k * pi / 10) ** 1.5) for k in range(10)]
    under = [(-half, 0.11), (-half * 0.72, 0.15), (-half * 0.4, 0.125), (0, 0.11), (half * 0.4, 0.125), (half * 0.72, 0.15), (half, 0.11)]  # fmt: skip
    for t in SIDES:
        z = t * (D / 2 - 0.018)
        plate(i, "z", z, 0.018, [*top, (-half, side - 0.01), *under], "white")
        for s in SIDES:
            i.box(s * (W - post) / 2, z, post, post, 0, side, "white")
        for y in (low, side - 0.07):
            i.box(0, z + t * 0.005, 2 * half, 0.018, y, 0.04, "white")
    x, run = W / 2 - 0.016, D - 2 * post
    for s in SIDES:
        i.box(s * x, 0, 0.024, run, side - 0.032, 0.032, "white")
        i.box(s * x, 0, 0.024, run, low, 0.032, "white")
        for j in range(18):
            i.cyl(s * x, (j - 8.5) * run / 18.4, 0.016, 0.016, low + 0.03, side - low - 0.06, "white")
    i.box(0, 0, W - 0.05, run, low + 0.005, 0.02, "white")
    i.p("rbox", 0, 0, W - 0.06, run - 0.01, low + 0.025, 0.115, "white", round=0.25)


def kritter_bed(i):
    i.tags("toddler", "childs bed", "guard rail")
    W, D, H = i.W, i.D, i.H
    slab, foot, x = 0.028, 0.47, W / 2 - 0.014
    head, tail = -D / 2 + 0.019, D / 2 - 0.019
    for s in SIDES:
        i.box(s * x, head, slab, 0.038, 0, H, "white")
        i.box(s * x, tail, slab, 0.038, 0, foot, "white")
        i.box(s * x, 0, 0.022, D - 0.076, 0.2, 0.135, "white")
    w = W - 2 * slab
    # The headboard: rails and slats, with a little sheep in each of its two openings.
    for y, h in ((0.2, 0.14), (0.41, 0.05), (H - 0.065, 0.045)):
        i.box(0, head, w, 0.02, y, h, "white")
    for at, wide in ((-w / 2 + 0.03, 0.06), (0, 0.07), (w / 2 - 0.03, 0.06)):
        i.box(at, head, wide, 0.018, 0.33, H - 0.38, "white")
    for s in SIDES:
        fleece = [(0.082 * (1 if k % 2 else 0.84) * cos(k * tau / 24), 0.05 * (1 if k % 2 else 0.84) * sin(k * tau / 24)) for k in range(24)]  # fmt: skip
        mid = s * 0.178
        plate(i, "z", head, 0.016, [(mid + a, 0.545 + b) for a, b in fleece], "white")
        i.p("rbox", mid - 0.085, head, 0.045, 0.016, 0.535, 0.036, "white", round=0.45)
        for leg in (-0.04, 0.035):
            i.box(mid + leg, head, 0.018, 0.016, 0.45, 0.06, "white")
        i.box(mid, head, 0.03, 0.016, 0.585, 0.035, "white")
    # The low foot end has a row of small windows.
    i.box(0, tail, w, 0.02, 0.2, 0.15, "white")
    i.box(0, tail, w, 0.02, foot - 0.055, 0.04, "white")
    for k in range(5):
        i.box((k - 2) * (w - 0.05) / 4, tail, 0.05 if k % 4 == 0 else 0.036, 0.02, 0.34, 0.085, "white")
    i.box(0, 0, w, D - 0.08, 0.245, 0.02, "wood")
    i.p("rbox", 0, 0, w - 0.01, D - 0.085, 0.265, 0.115, "white", round=0.25)
    # The guard rail on one side, held by two metal clips.
    i.box(x + 0.004, head + 0.48, 0.016, 0.86, 0.4, 0.085, "white")
    for z in (head + 0.15, head + 0.82):
        i.box(x + 0.0125, z, 0.003, 0.022, 0.3, 0.17, "metal")
        i.box(x + 0.0125, z, 0.003, 0.024, 0.275, 0.03, "dark")


def stegesund_bathroom_shelves(i):
    i.tags("bamboo", "shelving")
    i.meta["colors"] = {"wood": "#d3ab78", "dark": "#a47c4c"}
    W, D, H = i.W, i.D, i.H
    post, tall = 0.024, H > 1
    top = 0.965 if tall else H
    x, z = (W - post) / 2, (D - post) / 2
    for s, t in CORNERS:
        i.box(s * x, t * z, post, post, 0, top, "wood")

    def shelf(y, back, front, slatted):
        mid, deep = (back + front) / 2, front - back
        for s in SIDES:
            i.box(s * (W / 2 - 0.029), mid, 0.014, deep, y - 0.024, 0.024, "wood")
        if not slatted:
            i.box(0, mid, W - 0.05, deep, y - 0.018, 0.016, "wood")
            return
        for v in (back + 0.006, front - 0.006):
            i.box(0, v, W - 0.05, 0.012, y - 0.024, 0.024, "wood")
        count = 3 if tall else 6  # wide boards with narrow gaps, each with its joints drawn on
        for j in range(count):
            wide = (W - 0.072) / count
            i.box((j - (count - 1) / 2) * wide, mid, wide - 0.006, deep - 0.024, y - 0.014, 0.01, "wood")
            if tall:
                i.box((j - 1) * wide, mid, 0.004, deep - 0.024, y - 0.0045, 0.001, "dark")

    edge = D / 2 - 0.004
    if not tall:
        shelf(H - 0.025, -edge, edge, False)
        for y in (0.65, 0.465, 0.135):
            shelf(y, -edge, edge, True)
        return
    for y in (0.16, 0.465, 0.715):
        shelf(y, -edge, edge, True)
    shelf(top - 0.02, -edge, edge, False)
    # The upper half is less deep and stands at the back.
    fore = -0.005
    for s in SIDES:
        for at in (-z, fore):
            i.box(
                s * x, at, post, post, top - 0.02 if at == fore else top, H - top + (0.02 if at == fore else 0), "wood"
            )
    for y in (1.175, 1.385, 1.592):
        i.box(0, (fore - z) / 2, W - 0.03, fore + z + post - 0.004, y - 0.018, 0.018, "wood")


def frost_clothes_airer(i):
    i.tags("laundry", "drying rack", "clothes horse")
    W, D, H = i.W, i.D, i.H
    wire, thin = 0.011, 0.006
    z, foot, head, wing, low = D / 2 - 0.02, 0.29, 0.085, H - 0.085, 0.4

    def leg(y):  # the distance from the middle of a leg that starts at -foot and ends at +head
        return -foot + (foot + head) * y / (H - 0.01)

    for t in SIDES:
        for s in SIDES:
            rod(i, (s * -foot, 0, t * z), (s * head, H - 0.01, t * z), wire, "white")
            # The wing starts at the far leg and rests on a strut from the near one.
            rod(i, (s * leg(wing), wing, t * z), (s * (W / 2 - 0.006), wing, t * z), 0.009, "white")
            rod(i, (-s * leg(low), low, t * z), (s * 0.47, wing, t * z), 0.008, "white")
        rod(i, (leg(low), low, t * z), (-leg(low), low, t * z), thin, "white")
    for s in SIDES:
        for y in (0.012, 0.13, 0.26, low):
            rod(i, (s * leg(y), y, -z), (s * leg(y), y, z), thin if y > 0.02 else wire, "white")
        rod(i, (s * head * 0.97, H - 0.014, -z), (s * head * 0.97, H - 0.014, z), thin, "white")
        for j in range(7):
            x = s * (0.1 + j * (W / 2 - 0.106) / 6)
            rod(i, (x, wing, -z), (x, wing, z), thin if j < 6 else 0.009, "white")
        for k in (0.3, 0.6):
            x, y = -leg(low) + (0.47 + leg(low)) * k, low + (wing - low) * k
            rod(i, (s * x, y, -z), (s * x, y, z), thin, "white")
    for x in (-0.06, 0.06):
        rod(i, (x, low, -z), (x, low, z), thin, "white")


def hornavan_slim_trolley(i):
    i.tags("trolley", "cart", "wheels", "mesh")
    i.meta["colors"] = {"white": "#f4f4f2", "dark": "#1e1f21"}
    W, D, H = i.W, i.D, i.H
    tube = 0.018
    x, z = W / 2 - 0.014, D / 2 - 0.018
    bend = 0.07
    # The two posts of an end join in a round handle above the top tray: one band, bent over.
    band = []
    for r in (bend, bend - tube):
        side = [(x + tube / 2 - bend + r * cos(k * pi / 10), H - bend + r * sin(k * pi / 10)) for k in range(6)]
        arc = side + [(-u, v) for u, v in side[::-1]]
        band += arc if r == bend else arc[::-1]
    for t in SIDES:
        plate(i, "z", t * z, tube * 0.9, band, "white")
        for s in SIDES:
            wheel(i, s * x * 0.95, t * (D / 2 - 0.027), 0.052)
            i.cyl(s * x, t * z, tube, tube, 0.04, H - bend - 0.04, "white")
    w, d = W - 0.052, D - 0.07
    for y in (0.085, 0.36, 0.635):
        i.box(0, 0, w - 0.02, d - 0.03, y, 0.004, "white")
        for s in SIDES:
            i.p("loft", s * (w / 2 - 0.012), 0, 0.004, d - 0.03, y, 0.045, "white", tx=s * (w / 2 - 0.003), td=d)
            i.p("loft", 0, s * (d / 2 - 0.016), w - 0.02, 0.004, y, 0.045, "white", tz=s * (d / 2 - 0.003), tw=w)
            i.cyl(0, s * z, 2 * x, 0.007, y + 0.045, 0.007, "white", axis="x")
            i.cyl(s * x, 0, 0.007, 2 * z, y + 0.045, 0.007, "white", axis="z")
            i.box(0, s * (d / 2 + 0.006), 0.05, 0.03, y + 0.045, 0.005, "white")


def handle_arc(i, x, z, wide, low, high, colour, axis="z"):
    """A soft strap that stands up as an arch: a band in the plane along the axis."""
    points = []
    for r in (1, 0.72):
        arc = [(wide / 2 * r * cos(k * pi / 8), low + (high - low) * (sin(k * pi / 8) * (r + (1 - r) * 0.45))) for k in range(9)]  # fmt: skip
        points += arc if r == 1 else arc[::-1]
    at, mid = (x, z) if axis == "z" else (z, x)
    plate(i, "x" if axis == "z" else "z", at, 0.006, [(mid + a, b) for a, b in points], colour)


def klunka_laundry_sack(i):
    i.tags("basket", "washing", "laundry bag", "stripes")
    i.circle_symbol()
    i.meta["colors"] = {"fabric": "#f0efeb", "dark": "#3a3b3e"}
    W, H = i.W, i.H
    body, deep, r = 0.53, 0.455, W / 2 - 0.004
    i.p("lathe", 0, 0, 2 * r, 2 * r, 0, body, "fabric", profile=[[0, 0], [0.96, 0], [1, 0.03], [1, 1], [0.965, 1], [0.965, deep / body], [0, deep / body]])  # fmt: skip
    gap = 0.0205
    for j in range(22):
        i.p("lathe", 0, 0, 2 * r + 0.003, 2 * r + 0.003, 0.018 + j * gap, 0.006, "dark", profile=[[1, 0], [1, 1]])
    # Above the floor of the open mouth a ring would close it, so those stripes are bars on the twelve flats.
    flat, side = (r + 0.0007) * cos(pi / 12), 2 * r * sin(pi / 12)
    for j in (22, 23):
        for k in range(12):
            a = (k + 0.5) * tau / 12
            out = abs(cos(a)) > abs(sin(a)) + 1e-9
            w, d, turn = (0.0025, side, degrees(a)) if out else (side, 0.0025, degrees(a) - 90)
            i.box(flat * cos(a), flat * sin(a), w, d, 0.018 + j * gap, 0.006, "dark", rot=round(turn, 2))
    for s in SIDES:
        for z in (-0.06, 0.06):
            i.box(s * (r * 0.975), z, 0.012, 0.026, body - 0.06, 0.063, "fabric")
        handle_arc(i, s * r * 0.95, 0, 0.146, body, H, "fabric")


def parkla_laundry_bag(i):
    i.tags("washing", "laundry basket", "zip", "white")
    i.circle_symbol()
    i.meta["colors"] = {"fabric": "#f3f4f5", "accent": "#ee6a22"}
    W, H = i.W, i.H
    body = 0.5
    i.p("lathe", 0, 0, W - 0.01, W - 0.01, 0, body, "fabric", profile=[[0, 0], [0.76, 0], [0.8, 0.03], [0.9, 0.5], [1, 0.985], [0.97, 1], [0, 1]])  # fmt: skip
    # The zip runs across the closed top and round its near edge.
    i.box(0, 0, W - 0.012, 0.012, body - 0.002, 0.005, "accent")
    i.box(W / 2 - 0.012, 0.016, 0.01, 0.03, body - 0.004, 0.006, "accent")
    for s in SIDES:
        z = s * 0.06
        handle_arc(i, 0, z, 0.15, body - 0.002, H, "accent", "x")
        for x in (-0.063, 0.063):
            i.box(x, z, 0.024, 0.03, body - 0.002, 0.006, "accent")


def trogen_child_step_stool(i):
    i.meta["colors"] = {"body": "#f2b41b", "dark": "#5b4a24"}
    i.tags("handles", "children")
    W, D, H = i.W, i.D, i.H
    slab = 0.02
    b, f = -D / 2, D / 2
    hole = [(-0.03, 0), (-0.022, -0.011), (0.022, -0.011), (0.03, 0), (0.022, 0.011), (-0.022, 0.011)]
    at, up = b + 0.082, H - 0.04
    # Each side is one board: two feet, a low front step, a curve up and a round handle with a real hole. The outline
    # goes into the hole through a hairline cut, as an outline has no holes of its own.
    outline = [
        (b + 0.06, 0), (b + 0.095, 0.05), (b + 0.15, 0.075), (b + 0.24, 0.07), (f - 0.05, 0), (f, 0),
        (f - 0.018, 0.13), (f - 0.06, 0.17), (b + 0.17, 0.215), (b + 0.145, H - 0.04), (b + 0.115, H - 0.007), (at + 0.0003, H),
        *[(at + u if k else at + 0.0003, up + v) for k, (u, v) in enumerate([(0, 0.011), *hole[3:4], hole[2], hole[1], hole[0], (-0.0003, 0.011)])],
        (at - 0.0003, H), (b + 0.05, H - 0.007), (b + 0.024, H - 0.04), (b + 0.016, 0.2), (b, 0),
    ]  # fmt: skip
    for s in SIDES:
        plate(i, "x", s * (W - slab) / 2, slab, outline, "body")
        for z, y in ((f - 0.06, 0.105), (b + 0.05, 0.215), (b + 0.12, 0.215)):
            i.cyl(s * (W / 2 - 0.0005), z, 0.001, 0.009, y, 0.009, "dark", axis="x")
    w = W - 2 * slab
    i.box(0, b + 0.105, w, 0.17, 0.215, 0.02, "body")
    i.box(0, b + 0.175, w, 0.018, 0.175, 0.04, "body")
    i.box(0, f - 0.1, w, 0.18, 0.105, 0.02, "body")
    i.box(0, f - 0.028, w, 0.018, 0.068, 0.037, "body")


def parlband_tealight_holder(i):
    i.meta.update(mount="surface", colors={"metal": "#cfa04a"})
    i.tags("tealight", "candle", "gold", "glass", "geometric")
    H = i.H
    wire = 0.0026
    i.p("lathe", 0, 0, 0.056, 0.056, 0, 0.006, "metal", profile=[[0, 0], [1, 0], [1, 0.6], [0.9, 1], [0, 1]])
    i.p("lathe", 0, 0, 0.042, 0.042, 0.006, 0.026, "metal", profile=[[0, 0], [0.8, 0], [1, 0.25], [1, 1], [0.93, 1], [0.93, 0.5], [0, 0.5]])  # fmt: skip
    i.cyl(0, 0, 0.037, 0.037, 0.019, 0.007, "white")
    i.p("lathe", 0, 0, 0.054, 0.054, 0.016, 0.066, "glass", profile=[[0.78, 0], [1, 0], [1, 1], [0.96, 1], [0.96, 0.02], [0.78, 0.02]])  # fmt: skip

    def corner(k, r, y, n=6):
        a = (k + 0.5) * tau / n
        return r * cos(a), y, r * sin(a)

    low, mid, top = (0.027, 0.0155), (0.04, 0.044), (0.033, H - wire)
    for k in range(6):
        rod(i, corner(k, *low), corner(k, *mid), wire, "metal")
        rod(i, corner(k, *mid), corner(k, *top), wire, "metal")
        rod(i, corner(k, *mid), corner(k + 1, *mid), wire, "metal")
        rod(
            i,
            corner(k, *low),
            (0.02 * cos((k + 0.5) * tau / 6), low[1], 0.02 * sin((k + 0.5) * tau / 6)),
            wire,
            "metal",
        )
    for k in range(12):
        a, b = (((k + n) / 12 + 0.5 / 6) * tau for n in (0, 1))
        y, r = H - wire / 2 - 0.0005, top[0]
        rod(i, (r * cos(a), y, r * sin(a)), (r * cos(b), y, r * sin(b)), wire * 1.15, "metal")


def guldbraxen_lantern(i):
    big = i.H > 0.3
    i.meta.update(mount="surface", colors={"metal": "#efeeea" if big else "#b5c6b3", "dark": "#4a4f48"})
    i.tags("lantern", "candle", "white" if big else "green", "pierced metal")
    H, R = i.H, i.W / 2 - 0.0022
    body, neck = 0.6 * H, 0.82 * H  # the straight part, and where the cone ends
    i.p("lathe", 0, 0, 2 * R, 2 * R, 0, body, "metal", profile=[[0, 0], [0.86, 0], [0.97, 0.025], [1, 0.07], [1, 1], [0, 1]])  # fmt: skip
    i.p("lathe", 0, 0, 2 * R, 2 * R, body, neck - body, "metal", profile=[[0, 0], [1, 0], [0.97, 0.13], [0.84, 0.2], [0.84, 0.46], [0.9, 0.5], [0.8, 0.56], [0.3, 0.97], [0.12, 1], [0, 1]])  # fmt: skip
    i.cyl(0, 0, 0.11 * R * 2, 0.11 * R * 2, neck - 0.004, 0.03 * H, "metal")
    # The ring to carry it by: an outline that is open by a hair, at the knob.
    r = (H - neck - 0.014 * H) / 2
    ring = [(q * sin(a), q * cos(a)) for q, way in ((r, 1), (r * 0.8, -1)) for a in [(0.02 + k * 0.96 / 11) * tau for k in range(12)][::way]]  # fmt: skip
    plate(i, "z", 0, r * 0.16, [(a, H - r - b) for a, b in ring], "metal")

    def pierced(k, count, radius, points, y, lean=0.0):
        """A dark shape set in the round wall, turned to face outwards."""
        face = (int((k + lean) * 12 / count) + 0.5) * tau / 12  # a lathe has twelve flats
        aside = radius * cos(pi / 12) * tan((k + lean) * tau / count - face)
        us, vs = [p[0] for p in points], [p[1] for p in points]
        w, h = max(us) - min(us), max(vs) - min(vs)
        pts = [[round((u - min(us)) / w - 0.5, 4), round((v - min(vs)) / h - 0.5, 4)] for u, v in points]
        thick = 0.05 * R
        mid = radius * cos(pi / 12) - thick / 2 + 0.0008
        x, z = mid * cos(face) - aside * sin(face), mid * sin(face) + aside * cos(face)
        out = abs(cos(face)) > abs(sin(face)) + 1e-9
        wide, deep, turn = (thick, w, degrees(face)) if out else (w, thick, degrees(face) - 90)
        kw = dict(axis="x" if out else "z", pts=pts, rot=round(turn, 2))
        i.p("poly", x, z, wide, deep, y + min(vs), h, "dark", **kw)

    slot = [(-0.03 * R, 0), (0.03 * R, 0), (0.03 * R, 0.022 * H), (-0.03 * R, 0.022 * H)]
    for k in range(12):
        pierced(k, 12, 0.84 * R, slot, body + 0.27 * (neck - body), 0.5)
    for k in range(4):  # long cuts in the cone
        a = (k + 0.5) * tau / 4
        lo, hi = 0.68 * R, 0.42 * R
        y0 = body + (0.56 + 0.41 * (0.8 * R - lo) / (0.5 * R)) * (neck - body)
        y1 = body + (0.56 + 0.41 * (0.8 * R - hi) / (0.5 * R)) * (neck - body)
        i.p("loft", lo * cos(a), lo * sin(a), 0.07 * R, 0.07 * R, y0 - 0.003, y1 - y0, "dark", tx=hi * cos(a), tz=hi * sin(a))  # fmt: skip
    if big:
        # Columns of diamonds joined by hairlines, every other column half a step higher.
        step, half, n = 0.082 * H, 0.108 * R, 5
        for k in range(24):
            column = []
            for side in SIDES:
                line = []
                for j in range(n):
                    line += [(side * half * 0.06, j * step), (side * half, (j + 0.5) * step)]
                column += [*line, (side * half * 0.06, n * step)][::-side]
            pierced(k, 24, R, column, (0.06 if k % 2 else 0.06 + 0.041) * H, 0.5)
        return
    # Palm trees: a trunk and a crown in one outline. Diamonds and a dotted garland go round below and above.
    frond = [(0.0022, 0), (0.0019, 0.049), (0.0115, 0.041), (0.0055, 0.053), (0.0135, 0.053), (0.0055, 0.0575), (0.0095, 0.066), (0.002, 0.0605)]  # fmt: skip
    palm = [*frond, (0, 0.071), *[(-u, v) for u, v in frond[::-1]]]
    for k in range(12):
        tall = k % 2
        pierced(k, 12, R, [(u * (1 if tall else 0.8), v * (1 if tall else 0.72)) for u, v in palm], 0.034, 0.5)
    gem = [(0, 0), (0.0035, 0.005), (0, 0.01), (-0.0035, 0.005)]
    for k in range(12):
        pierced(k, 12, R, gem, 0.018, 0.25)
    for k in range(12):
        pierced(k, 12, R, [(u * 0.8, v * 0.7) for u, v in gem], 0.108 + 0.006 * (k % 2), 0.5)


PRODUCTS = {
    fn.__name__: fn
    for fn in (
        brimnes_drawer_table, fagelfjallet_bedside_table, gullaberg_bedside_cabinet, radmanso_bedside_table,
        tonstad_bedside_table, vikhammer_drawer_table, ovning_activity_trolley, haddarp_four_way_stool, lockig_potty,
        gonatt_cot, smagora_cot, kritter_bed, stegesund_bathroom_shelves, frost_clothes_airer, hornavan_slim_trolley,
        klunka_laundry_sack, parkla_laundry_bag, trogen_child_step_stool, parlband_tealight_holder, guldbraxen_lantern,
    )
}  # fmt: skip
