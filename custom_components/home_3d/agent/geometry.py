"""Plane geometry for the checks of a draft (#695). Plan metres, x to the right, z down the plan."""

from __future__ import annotations

from collections.abc import Iterable, Iterator, Sequence
from itertools import pairwise
import math

from .clean import DraftError

Point = tuple[float, float]
Box = tuple[float, float, float, float]
EPS = 1e-6

# what one check or drawing may cost, in steps of about a microsecond: a real house needs a few thousand, so this only
# stops a draft made to keep Home Assistant busy
MAX_WORK = 3_000_000


class Work:
    """Counts the steps of a check and stops one that would take too long."""

    def __init__(self, limit: int = MAX_WORK) -> None:
        self.left = limit

    def add(self, steps: int) -> None:
        self.left -= steps
        if self.left < 0:
            raise DraftError(
                "The draft has too many corners, doors, windows or items to check. List only the corners of each room "
                "and leave out small things."
            )

    def spare(self, steps: int) -> bool:
        """Take steps for work that has a cheaper way out: False (and nothing taken) when they are not left."""
        if steps > self.left:
            return False
        self.left -= steps
        return True


def distance(a: Point, b: Point) -> float:
    return math.hypot(b[0] - a[0], b[1] - a[1])


def area(points: Sequence[Point]) -> float:
    """The signed area of an outline."""
    total = 0.0
    for i, a in enumerate(points):
        b = points[(i + 1) % len(points)]
        total += a[0] * b[1] - b[0] * a[1]
    return total / 2


def edges(points: Sequence[Point]) -> list[tuple[Point, Point]]:
    return [(a, points[(i + 1) % len(points)]) for i, a in enumerate(points)]


def box_of(points: Iterable[Point]) -> Box:
    xs, zs = zip(*points, strict=True)
    return min(xs), min(zs), max(xs), max(zs)


def clean_outline(points: Iterable[Point], tol: float = 0.01) -> list[Point]:
    """An outline without double corners and without corners on a straight line, as the importer tidies it; its area
    is positive."""
    pts: list[Point] = []
    for p in points:
        if not pts or distance(pts[-1], p) > tol:
            pts.append(p)
    while len(pts) > 1 and distance(pts[0], pts[-1]) <= tol:
        pts.pop()
    i = 0
    unchanged = 0
    while len(pts) > 3 and unchanged < len(pts):
        a, b, c = pts[i - 1], pts[i], pts[(i + 1) % len(pts)]
        l1, l2 = distance(a, b), distance(b, c)
        cross = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0])
        dot = (b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1])
        if abs(cross) < tol * l1 * l2 and dot > 0:
            pts.pop(i)
            i %= len(pts)
            unchanged = 0
        else:
            i = (i + 1) % len(pts)
            unchanged += 1
    return pts[::-1] if len(pts) >= 3 and area(pts) < 0 else pts


def to_segment(p: Point, a: Point, b: Point) -> tuple[float, float, float]:
    """How far a point is from a segment, how far along it its foot lies, and the segment's length."""
    length = distance(a, b)
    if length < EPS:
        return distance(p, a), 0.0, length
    along = ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / length
    t = min(max(along, 0.0), length) / length
    foot = (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)
    return distance(p, foot), along, length


def _side(a: Point, b: Point, p: Point) -> float:
    return (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])


def crossing(a: Point, b: Point, c: Point, d: Point) -> Point | None:
    """Where two segments cross in their insides; None when they only touch, or not at all."""
    s1, s2 = _side(a, b, c), _side(a, b, d)
    s3, s4 = _side(c, d, a), _side(c, d, b)
    if s1 * s2 >= -EPS * EPS or s3 * s4 >= -EPS * EPS:
        return None
    t = s3 / (s3 - s4)
    return a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t


def self_crossing(points: Sequence[Point], work: Work) -> Point | None:
    """Where an outline crosses itself."""
    sides = edges(points)
    work.add(len(sides) ** 2 // 2)
    for i, (a, b) in enumerate(sides):
        for c, d in sides[i + 2 :]:
            if (found := crossing(a, b, c, d)) is not None:
                return found
    return None


def inside(p: Point, points: Sequence[Point], tol: float = 0.0) -> bool:
    """Whether a point lies in an outline, or within `tol` of its edge."""
    hit = False
    for a, b in edges(points):
        if tol and to_segment(p, a, b)[0] <= tol:
            return True
        if (a[1] > p[1]) != (b[1] > p[1]) and p[0] < a[0] + (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]):
            hit = not hit
    return hit


def middle(points: Sequence[Point], work: Work | None = None) -> Point:
    """A point inside an outline to write its name at: the centre of its area, else the middle of its widest part."""
    total = area(points)
    if abs(total) > EPS:
        x = z = 0.0
        for a, b in edges(points):
            cross = a[0] * b[1] - b[0] * a[1]
            x += (a[0] + b[0]) * cross
            z += (a[1] + b[1]) * cross
        centre = (x / (6 * total), z / (6 * total))
        if inside(centre, points):
            return centre
    _x0, z0, _x1, z1 = box_of(points)
    best = (0.0, points[0])
    for step in range(1, 16):
        level = z0 + (z1 - z0) * step / 16 + 1e-5
        for start, end in _spans(points, level):
            if end - start > best[0]:
                best = (end - start, ((start + end) / 2, level))
    return best[1]


def _spans(points: Sequence[Point], z: float) -> list[tuple[float, float]]:
    """The parts of the line at height `z` that lie in an outline."""
    xs = sorted(a[0] + (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) for a, b in edges(points) if (a[1] > z) != (b[1] > z))
    return list(zip(xs[::2], xs[1::2], strict=False))


def overlap_area(one: Sequence[Point], other: Sequence[Point], work: Work) -> float:
    """The area two simple outlines share: cut into level strips at every corner and crossing, in each of which the
    shared width changes evenly, so its middle gives the strip's exact area."""
    a, b = box_of(one), box_of(other)
    low, high = max(a[1], b[1]), min(a[3], b[3])
    if high - low < EPS or min(a[2], b[2]) - max(a[0], b[0]) < EPS:
        return 0.0
    work.add(len(one) * len(other) + 20)
    levels = {low, high} | {p[1] for p in (*one, *other) if low < p[1] < high}
    for p, q in edges(one):
        for r, s in edges(other):
            if (found := crossing(p, q, r, s)) is not None and low < found[1] < high:
                levels.add(found[1])
    work.add(len(levels) * (len(one) + len(other)))
    cuts = sorted(levels)
    total = 0.0
    for top, bottom in pairwise(cuts):
        if bottom - top < EPS:
            continue
        z = (top + bottom) / 2
        spans = _spans(other, z)
        width = sum(max(0.0, min(e, f) - max(s, g)) for s, e in _spans(one, z) for g, f in spans)
        total += width * (bottom - top)
    return total


def near_pairs(boxes: Sequence[Box], work: Work, margin: float = 0.0) -> Iterator[tuple[int, int]]:
    """The pairs of boxes that meet (or lie within `margin`), each once with the lower index first."""
    order = sorted(range(len(boxes)), key=lambda i: boxes[i][0])
    for at, i in enumerate(order):
        one = boxes[i]
        for j in order[at + 1 :]:
            other = boxes[j]
            work.add(1)
            if other[0] > one[2] + margin:
                break
            if other[1] <= one[3] + margin and one[1] <= other[3] + margin:
                yield (i, j) if i < j else (j, i)


def turned_rect(centre: Point, width: float, depth: float, rotation: float) -> list[Point]:
    """The corners of an item seen from above: back left, back right, front right, front left. Degrees clockwise in
    the plan; 0 has its front down the plan."""
    angle = math.radians(rotation)
    cos, sin = math.cos(angle), math.sin(angle)
    corners = ((-width / 2, -depth / 2), (width / 2, -depth / 2), (width / 2, depth / 2), (-width / 2, depth / 2))
    return [(centre[0] + x * cos - z * sin, centre[1] + x * sin + z * cos) for x, z in corners]
