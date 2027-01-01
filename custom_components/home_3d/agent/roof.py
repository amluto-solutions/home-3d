"""Where the windows in the slope of a stored roof lie, seen from above, and how high an attic's low side walls are: for
the export (export.py). The same geometry as the editor's (frontend solar.ts, roof-sections.ts, attic.ts)."""

from __future__ import annotations

from collections.abc import Callable, Iterator
from dataclasses import dataclass
from itertools import pairwise
import math
from typing import Any

from .geometry import Point, inside

# thickness of the roof: the walls under it end this far below its surface (m)
ROOF_THICK = 0.14
WINDOW_SIZE = (0.78, 1.18)
FLAT_SHAPES = frozenset({"flat", "parapet"})
# a mansard's row stays this far from the break between its two slopes (m)
BREAK_GAP = 0.02


@dataclass(slots=True)
class _Face:
    """A slope: points of it by (u along the eave, s up the slope) as plan points. `planes`: (length up the slope, its
    run in the plan) from the eave up; `length`: what s counts up to."""

    origin: Point
    along: Point
    up: Point
    length: float
    planes: list[tuple[float, float]]

    def middle(self, u: float, v: float, width: float, height: float) -> Point:
        real = sum(length for length, _ in self.planes)
        s = (v + height / 2) * real / self.length
        if len(self.planes) == 2:
            s += self._off_the_break(s - height / 2, height, real)
        run = 0.0
        for length, across in self.planes:
            part = min(s, length)
            run += across * part / length
            s -= part
        u += width / 2
        return (
            self.origin[0] + self.along[0] * u + self.up[0] * run,
            self.origin[1] + self.along[1] * u + self.up[1] * run,
        )

    def _off_the_break(self, start: float, height: float, real: float) -> float:
        low = self.planes[0][0]
        lift = max(0.0, low + BREAK_GAP - start)
        down = max(0.0, start + height - low + BREAK_GAP)
        ways = [lift] if start + lift + height <= real else []
        if start - down >= 0:
            ways.append(-down)
        return min(ways, key=abs, default=0.0)


def _usable(floor: dict[str, Any]) -> list[list[Point]]:
    return [[(p[0], p[1]) for p in room["points"]] for room in floor.get("rooms") or [] if len(room["points"]) >= 3]


def _high(building: dict[str, Any]) -> list[dict[str, Any]]:
    return sorted((f for f in building.get("floors", []) if _usable(f)), key=lambda f: f["elevation"], reverse=True)


def _tan(degrees: float) -> float:
    return math.tan(math.radians(min(80.0, max(0.0, degrees))))


def _unit(a: Point, b: Point) -> tuple[Point, float]:
    length = math.dist(a, b)
    return ((b[0] - a[0]) / length, (b[1] - a[1]) / length) if length else (0.0, 0.0), length


def _frame(section: dict[str, Any]) -> tuple[float, float, float, Callable[[float, float], Point]]:
    """The section's length (u0, u1) and width, and its points as plan points."""
    x0, x1 = sorted((section["x0"], section["x1"]))
    z0, z1 = sorted((section["z0"], section["z1"]))
    flip, lies = bool(section.get("flip")), section["axis"] == "x"
    turned = math.radians(section.get("rotation") or 0)
    pivot = section.get("pivot") or [(x0 + x1) / 2, (z0 + z1) / 2]
    cos, sin = math.cos(turned), math.sin(turned)

    def at(u: float, v: float) -> Point:
        x, z = (u, z1 - v if flip else z0 + v) if lies else (x1 - v if flip else x0 + v, u)
        dx, dz = x - pivot[0], z - pivot[1]
        return pivot[0] + dx * cos - dz * sin, pivot[1] + dx * sin + dz * cos

    return (x0, x1, z1 - z0, at) if lies else (z0, z1, x1 - x0, at)


@dataclass(slots=True)
class _Profile:
    """Across a section: where its ridge is and how high, and a mansard's breaks (across, height)."""

    ridge: float
    top: float
    breaks: tuple[Point, Point] | None = None


def _profile(section: dict[str, Any], width: float) -> _Profile:
    low_a, low_b = section["eave_a"], section["eave_b"]
    tan_a, tan_b = _tan(section["pitch_a"]), _tan(section["pitch_b"])
    if section["shape"] == "pent":
        return _Profile(width, low_a + width * tan_a)
    if section["shape"] == "mansard":
        upper = section.get("pitch_upper")
        slope = math.tan(math.radians(min(60.0, max(5.0, 30.0 if upper is None else upper))))
        in_a = min(width * 0.3, 2.4 / tan_a if tan_a > 1e-6 else width * 0.3)
        in_b = min(width * 0.3, 2.4 / tan_b if tan_b > 1e-6 else width * 0.3)
        high_a, high_b = low_a + in_a * tan_a, low_b + in_b * tan_b
        ridge = (high_b - high_a + slope * (width - in_b + in_a)) / (2 * slope)
        ridge = min(width - in_b, max(in_a, ridge))
        return _Profile(ridge, high_a + (ridge - in_a) * slope, ((in_a, high_a), (width - in_b, high_b)))
    ridge = width / 2
    if tan_a + tan_b > 1e-6:
        ridge = min(width, max(0.0, (low_b - low_a + width * tan_b) / (tan_a + tan_b)))
    return _Profile(ridge, low_a + ridge * tan_a)


def _overhang(building: dict[str, Any], section: dict[str, Any], overhang: float) -> tuple[float, float, float, float]:
    """The overhang at the sides a and b and at both ends: none where a taller part of the house stands."""
    u0, u1, width, at = _frame(section)
    taller = [
        outline
        for floor in building.get("floors", [])
        if floor["elevation"] + floor["height"] > section["base"] + 0.05
        for outline in _usable(floor)
    ]

    def free(points: Iterator[Point]) -> float:
        return 0.0 if any(inside(p, outline) for p in points for outline in taller) else overhang

    steps = (0.15, 0.5, 0.85)
    return (
        free(at(u0 + (u1 - u0) * t, -0.35) for t in steps),
        free(at(u0 + (u1 - u0) * t, width + 0.35) for t in steps),
        free(at(u0 - 0.35, width * t) for t in steps),
        free(at(u1 + 0.35, width * t) for t in steps),
    )


def _slope(start: Point, end: Point, ridge: Point, heights: list[tuple[float, float]]) -> _Face:
    """A slope from its eave (start to end) to the ridge. `heights`: (way in, height), from the eave on."""
    planes = [(math.hypot(b[0] - a[0], b[1] - a[1]), b[0] - a[0]) for a, b in pairwise(heights) if b[0] - a[0] > 1e-6]
    length = math.hypot(heights[-1][0] - heights[0][0], heights[-1][1] - heights[0][1])
    return _Face(start, _unit(start, end)[0], _unit(start, ridge)[0], length, planes)


def _section_face(building: dict[str, Any], section: dict[str, Any], side: str, overhang: float) -> _Face | None:
    own = section.get("overhang")
    over_a, over_b, over_0, over_1 = _overhang(building, section, overhang if own is None else own)
    u0, u1, width, at = _frame(section)
    profile = _profile(section, width)
    start, end = u0 - over_0, u1 + over_1
    low_a = section["eave_a"] - over_a * _tan(section["pitch_a"])
    low_b = section["eave_b"] - over_b * _tan(section["pitch_b"])
    breaks = profile.breaks
    if section["shape"] == "pent":
        far = width + over_b
        rise = [(0.0, low_a), (far + over_a, section["eave_a"] + far * _tan(section["pitch_a"]))]
        return _slope(at(start, -over_a), at(end, -over_a), at(start, far), rise) if side == "a" else None
    if side == "a" and profile.ridge > 0.3:
        bend = [(breaks[0][0] + over_a, breaks[0][1])] if breaks else []
        rise = [(0.0, low_a), *bend, (profile.ridge + over_a, profile.top)]
        return _slope(at(start, -over_a), at(end, -over_a), at(start, profile.ridge), rise)
    if side == "b" and width - profile.ridge > 0.3:
        eave = width + over_b
        bend = [(eave - breaks[1][0], breaks[1][1])] if breaks else []
        rise = [(0.0, low_b), *bend, (eave - profile.ridge, profile.top)]
        return _slope(at(end, eave), at(start, eave), at(end, profile.ridge), rise)
    if side not in ("c", "d"):
        return None
    return _hip_end(section, side, profile, (u0, u1, width, at), (start, end, over_a, over_b, low_a, low_b))


def _hip_end(
    section: dict[str, Any],
    side: str,
    profile: _Profile,
    frame: tuple[float, float, float, Callable[[float, float], Point]],
    eaves: tuple[float, float, float, float, float, float],
) -> _Face | None:
    """A hip end: a triangle with its eave across the section, measured square to that eave."""
    u0, u1, width, at = frame
    start, end, over_a, over_b, low_a, low_b = eaves
    ends = [section.get(key) or section["shape"] for key in ("end_u0", "end_u1")]
    if section["shape"] == "pyramid":
        run = (u1 - u0) / 2
    elif ends[0 if side == "c" else 1] == "hip":
        cap = (u1 - u0) / (2 if "gable" not in ends else 1)
        run = min(cap, min(profile.ridge, width - profile.ridge) or width / 2)
    else:
        return None
    a, b = (-over_a, low_a), (width + over_b, low_b)
    (v0, y0), (v1, y1) = (b, a) if side == "c" else (a, b)
    far, tip = (start, u0 + run) if side == "c" else (end, u1 - run)
    # as (x, z, height)
    first, last, apex = (*at(far, v0), y0), (*at(far, v1), y1), (*at(tip, profile.ridge), profile.top)
    size = math.dist(first, last)
    if size < 0.3:
        return None
    along = [(last[i] - first[i]) / size for i in range(3)]
    to_apex = [apex[i] - first[i] for i in range(3)]
    share = sum(p * q for p, q in zip(to_apex, along, strict=True))
    rise = [to_apex[i] - along[i] * share for i in range(3)]
    length = math.hypot(*rise)
    if length < 0.3:
        return None
    run_up = math.hypot(rise[0], rise[1])
    return _Face(
        (first[0], first[1]),
        (along[0], along[1]),
        (rise[0] / run_up, rise[1] / run_up) if run_up else (0.0, 0.0),
        length,
        [(length, run_up)],
    )


def _main_face(building: dict[str, Any], roof: dict[str, Any], side: str) -> _Face | None:
    """A slope of the single gable roof over the highest floor."""
    high = _high(building)
    if roof.get("type") != "gable" or not high or side not in ("a", "b"):
        return None
    points = [p for outline in _usable(high[0]) for p in outline]
    wider = building["settings"].get("wall_exterior", 0.24) + roof.get("overhang", 0.4)
    x0, x1 = min(p[0] for p in points) - wider, max(p[0] for p in points) + wider
    z0, z1 = min(p[1] for p in points) - wider, max(p[1] for p in points) + wider
    long = x1 - x0 >= z1 - z0
    lies = not long if roof.get("ridge") == "short" else long
    half = (z1 - z0 if lies else x1 - x0) / 2
    rise = [(0.0, 0.0), (half, half * _tan(roof.get("pitch", 35)))]
    if lies:
        z = z0 if side == "a" else z1
        return _slope((x0, z), (x1, z), (x0, (z0 + z1) / 2), rise)
    x = x0 if side == "a" else x1
    return _slope((x, z0), (x, z1), ((x0 + x1) / 2, z0), rise)


def roof_windows(building: dict[str, Any]) -> list[tuple[dict[str, Any], int, Point, float, float]]:
    """Every stored window on a slope: itself, the index of the floor under it, its middle, its width and height."""
    roof = (building.get("settings") or {}).get("roof") or {}
    sections = {s["id"]: s for s in roof.get("sections") or []} if roof.get("type") == "custom" else {}
    floors = building.get("floors", [])
    order = sorted(range(len(floors)), key=lambda i: floors[i]["elevation"], reverse=True)
    found = []
    for window in roof.get("windows") or []:
        name, _, side = str(window.get("face", "")).rpartition(":")
        if name == "main":
            face = _main_face(building, roof, side)
        elif (section := sections.get(name)) is not None and section["shape"] not in FLAT_SHAPES:
            face = _section_face(building, section, side, roof.get("overhang", 0.4))
        else:
            face = None
        if face is None or not face.length or not order:
            continue
        width, height = window.get("w") or WINDOW_SIZE[0], window.get("h") or WINDOW_SIZE[1]
        at = face.middle(window["u"], window["v"], width, height)
        under = next((i for i in order if any(inside(at, outline) for outline in _usable(floors[i]))), None)
        if under is None:
            under = next((i for i in order if _usable(floors[i])), order[0])
        found.append((window, under, at, width, height))
    return found


@dataclass(slots=True)
class Attic:
    """The highest floor with rooms, where it lies inside the roof."""

    floor: dict[str, Any]
    # the height of its low side walls, and the sections whose eaves that height says already
    knee_wall: float
    sections: list[str]
    # its ceiling is the roof itself: its height follows from the ridge
    open_to_ridge: bool


def attic(building: dict[str, Any]) -> Attic | None:
    """The attic of a stored plan; None when the highest floor is an ordinary storey."""
    settings = building.get("settings") or {}
    roof = settings.get("roof") or {}
    high = _high(building)
    if roof.get("type") != "custom" or not high:
        return None
    floor = high[0]
    outlines = _usable(floor)
    level, ceiling = floor["elevation"], floor["elevation"] + floor["height"]
    low: dict[str, tuple[float, float]] = {}
    ridge = level
    for section in roof.get("sections") or []:
        if section.get("dormer") or section.get("open") or section["shape"] in FLAT_SHAPES:
            continue
        u0, u1, width, at = _frame(section)
        if min(section["base"], section["eave_a"], section["eave_b"]) >= ceiling - 0.05:
            continue
        top = _profile(section, width).top - ROOF_THICK
        if top <= level + 0.01:
            continue
        probes = [at(u0 + (u1 - u0) * i / 8, width * k / 8) for i in range(1, 8) for k in range(1, 8)]
        if not any(inside(p, outline) for p in probes for outline in outlines):
            continue
        ridge = max(ridge, top)
        wall = settings.get("wall_exterior", 0.24)
        sides = [
            section[f"eave_{side}"] - level - ROOF_THICK + wall * _tan(section[f"pitch_{side}"])
            for side in ("a" if section["shape"] == "pent" else "ab")
        ]
        low[section["id"]] = (min(sides), max(sides))
    if not low:
        return None
    knee = min(3.0, max(0.0, min(first for first, _ in low.values())))
    same = [name for name, (first, last) in low.items() if abs(first - knee) < 0.005 and abs(last - knee) < 0.005]
    return Attic(floor, knee, same, ceiling >= ridge - 0.01)
