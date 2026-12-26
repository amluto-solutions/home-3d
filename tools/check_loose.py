"""Find parts that float in the air: a ghost's head 12 cm above its body.

    python tools/check_loose.py [ROOT] [--pack ID] [--item ID]      list the faults, exit 1 when there are any
    python tools/check_loose.py [ROOT] --all                        also what loose_ok.json says is by design
    python tools/check_loose.py [ROOT] --shapes [--pack ID]         also hidden parts and parts outside the item's size
    python tools/check_loose.py --test                              the self-check

Every part is built as the triangles Home 3D draws (furniture.ts packModel). Parts that touch, cross or are nearer than
a small tolerance (0.4 % of the item's diagonal, 1.5 mm to 10 mm) belong together. A group of parts is loose when it
also does not stand on the floor, hang on the wall plane or hang from the ceiling, as the item's `mount` says. A part
inside another one belongs to it, unless that one is glass: what floats in a glass case is seen.

tools/loose_ok.json names the items that are so by design (a flame above its wick, a balloon, glass left out), with the
number of loose groups and the reason: one more loose group is a fault again.

Needs Python 3.11+ and numpy.
"""

from __future__ import annotations

import argparse
from collections.abc import Iterable
from itertools import combinations
import json
from pathlib import Path
import sys
from typing import Any

import numpy as np

OK_FILE = Path(__file__).resolve().parent / "loose_ok.json"
Part = dict[str, Any]
TAU = 2 * np.pi

# ---------------------------------------------------------------------------- the shapes, as Home 3D draws them


def _fan(ring: np.ndarray) -> np.ndarray:
    n = len(ring)
    return np.stack([np.repeat(ring[:1], n - 2, 0), ring[1:-1], ring[2:]], 1)


def _quads(low: np.ndarray, high: np.ndarray) -> np.ndarray:
    """The side between two rings of equally many points."""
    a, b, c, d = low, np.roll(low, -1, 0), np.roll(high, -1, 0), high
    return np.concatenate([np.stack([a, d, c], 1), np.stack([a, c, b], 1)])


def _flat(ring: Iterable[tuple[float, float]], y: float) -> np.ndarray:
    return np.array([[x, y, z] for x, z in ring], float)


def _rings(rings: list[np.ndarray]) -> np.ndarray:
    out = [_quads(a, b) for a, b in zip(rings, rings[1:])]
    for end in (rings[0], rings[-1]):
        middle = np.repeat(end.mean(0)[None], len(end), 0)
        out.append(np.stack([middle, end, np.roll(end, -1, 0)], 1))
    return np.concatenate(out)


def _rectangle(x: float, z: float, w: float, d: float) -> list[tuple[float, float]]:
    return [(x + w / 2, z - d / 2), (x + w / 2, z + d / 2), (x - w / 2, z + d / 2), (x - w / 2, z - d / 2)]


def _ellipse(x: float, z: float, rx: float, rz: float, n: int) -> list[tuple[float, float]]:
    return [(x + np.cos(i / n * TAU) * rx, z + np.sin(i / n * TAU) * rz) for i in range(n)]


def _area(points: list[tuple[float, float]]) -> float:
    return sum(q[0] * p[1] - p[0] * q[1] for q, p in zip([points[-1], *points[:-1]], points))


def _ears(points: list[tuple[float, float]]) -> list[tuple[int, int, int]]:
    """A polygon that runs against the clock, cut into triangles."""
    left, out = list(range(len(points))), []

    def turn(a: int, b: int, c: int) -> float:
        (ax, ay), (bx, by), (cx, cy) = points[a], points[b], points[c]
        return (bx - ax) * (cy - ay) - (by - ay) * (cx - ax)

    while len(left) > 3:
        for k in range(len(left)):
            i, j, m = left[k - 1], left[k], left[(k + 1) % len(left)]
            others = (p for p in left if p not in (i, j, m) and points[p] not in (points[i], points[j], points[m]))
            if turn(i, j, m) > 0 and not any(turn(i, j, p) >= 0 and turn(j, m, p) >= 0 and turn(m, i, p) >= 0 for p in others):
                break
        else:
            k = min(range(len(left)), key=lambda q: abs(turn(left[q - 1], left[q], left[(q + 1) % len(left)])))
            i, j, m = left[k - 1], left[k], left[(k + 1) % len(left)]
        out.append((i, j, m))
        left.pop(k)
    return [*out, (left[0], left[1], left[2])]


def _curve(points: list[tuple[float, float]]):
    """A smooth line through points that never goes past them (a monotone cubic, Fritsch and Carlson)."""
    p: list[tuple[float, float]] = []
    for x, y in points:
        if p and x <= p[-1][0] + 1e-6:
            p[-1] = (max(x, p[-1][0]), y)
        else:
            p.append((x, y))
    if len(p) == 1:
        return lambda x: p[0][1]
    rise = [(b[1] - a[1]) / (b[0] - a[0]) for a, b in zip(p, p[1:])]
    slope = [rise[0], *(0 if a * b <= 0 else (a + b) / 2 for a, b in zip(rise, rise[1:])), rise[-1]]
    for i, r in enumerate(rise):
        if r == 0:
            slope[i] = slope[i + 1] = 0
            continue
        a, b = slope[i] / r, slope[i + 1] / r
        s = a * a + b * b
        if s > 9:
            slope[i], slope[i + 1] = 3 / s**0.5 * a * r, 3 / s**0.5 * b * r

    def at(x: float) -> float:
        if x <= p[0][0]:
            return p[0][1]
        if x >= p[-1][0]:
            return p[-1][1]
        i = 1
        while i + 1 < len(p) and x > p[i][0]:
            i += 1
        (x0, y0), (x1, y1) = p[i - 1], p[i]
        h = x1 - x0
        t = (x - x0) / h
        return (2 * t**3 - 3 * t * t + 1) * y0 + (t**3 - 2 * t * t + t) * h * slope[i - 1] + (3 * t * t - 2 * t**3) * y1 + (t**3 - t * t) * h * slope[i]

    return at


def _shell(part: Part, x: float, z: float, w: float, d: float, y0: float, h: float) -> np.ndarray:
    side = part.get("side") or [[0, 0, 1], [1, 0, 1]]
    plan = part.get("plan") or []
    bottom, top = _curve([(s[0], s[1]) for s in side]), _curve([(s[0], s[2]) for s in side])
    wide = _curve([tuple(p) for p in plan]) if plan else lambda _z: 1
    start, end = side[0][0], side[-1][0]
    cuts = sorted({start, end, *(s[0] for s in [*side, *plan] if start < s[0] < end)})
    fine = max(w, d, h) >= 0.3
    if fine:
        step = max((end - start) / 16, 0.15 / max(1e-6, d))
        every = []
        for a, b in zip(cuts, [*cuts[1:], cuts[-1]]):
            k = int(np.ceil((b - a) / step - 1e-6))
            every += [a, *(a + (b - a) * j / k for j in range(1, k))]
        cuts = every
    taper = part.get("taper", 1)
    low_w, high_w = (1 / taper, 1) if taper > 1 else (1, taper)
    share = lambda v: max(0, min(1, v))  # noqa: E731
    rings = []
    for cut in cuts:
        low, high = y0 + share(bottom(cut)) * h, y0 + share(max(bottom(cut), top(cut))) * h
        half = share(wide(cut)) * w / 2
        r = min(half, (high - low) / 2, max(0, min(0.5, part.get("round", 0.25))) * min(2 * half, high - low))
        ring = []
        for cx, cy, angle in ((half - r, low + r, -90), (half - r, high - r, 0), (r - half, high - r, 90), (r - half, low + r, 180)):
            for s in range(0, 91, 45 if fine else 90):
                a = np.radians(angle + s)
                y = cy + np.sin(a) * r
                t = (y - low) / (high - low) if high - low > 1e-9 else 0
                ring.append([x + (cx + np.cos(a) * r) * (low_w + (high_w - low_w) * t), y, z + (cut - 0.5) * d])
        rings.append(np.array(ring))
    return _rings(rings)


def triangles(part: Part, size: list[float], *, closed: bool = True) -> np.ndarray:
    """A part's triangles in metres (n, 3, 3). Home 3D leaves out undersides nobody sees; `closed` puts them in."""
    w, d, h = size
    x, z, pw, pd = part["x"] * w, part["z"] * d, part["w"] * w, part["d"] * d
    y0, y1 = part["y"] * h, min(h, (part["y"] + part["h"]) * h)
    shape, axis = part["shape"], part.get("axis", "y")
    none = np.zeros((0, 3, 3))
    n = 8 if max(pw, pd) / 2 < 0.05 else 12
    if "node" in part:
        return none
    if shape == "cyl" and axis != "y":
        length, thick = (pw, pd) if axis == "x" else (pd, pw)
        r, y = min(thick, y1 - y0) / 2, (y0 + y1) / 2
        if r < 1e-4 or length < 1e-4:
            return none
        ends = []
        for along in (-length / 2, length / 2):
            turn = [(np.sin(i / 14 * TAU) * r, y + np.cos(i / 14 * TAU) * r) for i in range(14)]
            ends.append(np.array([[x + along, v, z + u] if axis == "x" else [x + u, v, z + along] for u, v in turn]))
        out = _rings(ends)
    elif shape == "sphere":
        bands = 4 if n == 8 else 6
        rings = []
        for j in range(bands + 1):
            angle = -np.pi / 2 + j / bands * np.pi
            wide = 0 if j in (0, bands) else np.cos(angle)
            rings.append(_flat(_ellipse(x, z, pw / 2 * wide, pd / 2 * wide, n), (y0 + y1) / 2 + np.sin(angle) * (y1 - y0) / 2))
        out = _rings(rings)
    elif shape == "lathe":
        profile = part.get("profile", [[1, 0], [1, 1]])
        out = _rings([_flat(_ellipse(x, z, pw / 2 * r, pd / 2 * r, n), y0 + v * (y1 - y0)) for r, v in profile])
    elif shape == "rbox":
        rx, rz = pw / 2, pd / 2
        r = max(0, min(part.get("round", 0.2) * min(pw, pd, y1 - y0), rx, rz, (y1 - y0) / 2))
        rings = []
        for k, angle in enumerate((0, 45, 90, 90, 45, 0)):
            sin, cos = np.sin(np.radians(angle)), np.cos(np.radians(angle))
            ring = [
                (cx + np.cos(np.radians(a + s)) * r * sin, cz + np.sin(np.radians(a + s)) * r * sin)
                for cx, cz, a in ((x + rx - r, z - rz + r, -90), (x + rx - r, z + rz - r, 0), (x - rx + r, z + rz - r, 90), (x - rx + r, z - rz + r, 180))
                for s in range(0, 91, 30)
            ]
            rings.append(_flat(ring, y0 + r - r * cos if k < 3 else y1 - r + r * cos))
        out = _rings(rings)
    elif shape == "shell":
        out = _shell(part, x, z, pw, pd, y0, y1 - y0)
    elif shape == "poly":
        v = y1 - y0
        if {"x": pw, "y": v, "z": pd}[axis] < 1e-5:
            return none
        scale = {"x": (pd, v), "y": (pw, pd), "z": (pw, v)}[axis]
        flat = [(a * scale[0], c * scale[1]) for a, c in part["pts"]]
        if _area(flat) < 0:
            flat.reverse()
        mid = (y0 + y1) / 2
        near, far = (
            np.array([{"x": [x + s * pw / 2, mid + c, z + a], "y": [x + a, y1 if s > 0 else y0, z + c], "z": [x + a, mid + c, z + s * pd / 2]}[axis] for a, c in flat])
            for s in (-1, 1)
        )
        cut = np.array(_ears(flat))
        out = np.concatenate([near[cut], far[cut], _quads(near, far)])
    elif shape == "loft":
        if y1 - y0 < 1e-4:
            return none
        low = _flat(_rectangle(x, z, pw, pd), y0)
        top = (part.get("tx", part["x"]) * w, part.get("tz", part["z"]) * d, part.get("tw", part["w"]) * w, part.get("td", part["d"]) * d)
        high = _flat(_rectangle(*top), y1)
        out = np.concatenate([_quads(low, high), _fan(high), *([_fan(low)] if closed else [])])
    else:
        if shape == "box" and min(pw, pd, y1 - y0) < 1e-4:
            return none
        ring = _ellipse(x, z, min(pw, pd) / 2, min(pw, pd) / 2, 14) if shape == "cyl" else _rectangle(x, z, pw, pd)
        low, high = _flat(ring, y0), _flat(ring, y1)
        out = np.concatenate([_quads(low, high), _fan(high), *([_fan(low)] if closed or y0 > 0.05 else [])])
    if part.get("rot"):
        cos, sin = np.cos(np.radians(part["rot"])), np.sin(np.radians(part["rot"]))
        dx, dz = out[..., 0] - x, out[..., 2] - z
        out = np.stack([x + dx * cos - dz * sin, out[..., 1], z + dx * sin + dz * cos], -1)
    size2 = (np.cross(out[:, 1] - out[:, 0], out[:, 2] - out[:, 0]) ** 2).sum(1)
    return out[size2 > 1e-20]


# ---------------------------------------------------------------------------- how far bodies are apart


class Body:
    """A part's triangles with the box around it."""

    def __init__(self, tris: np.ndarray) -> None:
        self.tris = tris
        self.low, self.high = tris.min((0, 1)), tris.max((0, 1))

    def near(self, other: Body, reach: float) -> np.ndarray:
        """The triangles whose box comes so near to the other body's box."""
        low, high = self.tris.min(1), self.tris.max(1)
        return self.tris[((low <= other.high + reach) & (high >= other.low - reach)).all(1)]

    def box_gap(self, other: Body) -> float:
        return float(np.linalg.norm(np.maximum(0, np.maximum(self.low - other.high, other.low - self.high))))

    def holds(self, point: np.ndarray) -> bool:
        """Whether a point is inside: a line from it crosses the surface an odd number of times."""
        if (point < self.low).any() or (point > self.high).any():
            return False
        way = np.array([0.5377, 0.7071, 0.4591])
        a, u, v = self.tris[:, 0], self.tris[:, 1] - self.tris[:, 0], self.tris[:, 2] - self.tris[:, 0]
        p = np.cross(way, v)
        det = (u * p).sum(1)
        ok = np.abs(det) > 1e-15
        with np.errstate(all="ignore"):
            t = point - a
            s = (t * p).sum(1) / det
            q = np.cross(t, u)
            r = (q @ way) / det
            far = (v * q).sum(1) / det
            hit = ok & (s >= 0) & (r >= 0) & (s + r <= 1) & (far > 0)
        return bool(len(np.unique(np.round(far[hit], 7))) % 2)


def _edges(tris: np.ndarray) -> np.ndarray:
    return np.concatenate([tris[:, [0, 1]], tris[:, [1, 2]], tris[:, [2, 0]]])


def _edge_edge(p: np.ndarray, q: np.ndarray) -> float:
    """The shortest way between two sets of straight pieces."""
    d1, d2 = (p[:, 1] - p[:, 0])[:, None], (q[:, 1] - q[:, 0])[None]
    r = p[:, 0][:, None] - q[:, 0][None]
    a, e = (d1 * d1).sum(-1), (d2 * d2).sum(-1)
    b, c, f = (d1 * d2).sum(-1), (d1 * r).sum(-1), (d2 * r).sum(-1)
    den = a * e - b * b
    with np.errstate(all="ignore"):
        s = np.where(den > 1e-14 * a * e, np.clip((b * f - c * e) / den, 0, 1), 0)
        t = np.clip((b * s + f) / e, 0, 1)
        s = np.clip((b * t - c) / a, 0, 1)
    gap = r + d1 * s[..., None] - d2 * t[..., None]
    return float(np.sqrt((gap * gap).sum(-1).min()))


def _through(edges: np.ndarray, points: np.ndarray, tris: np.ndarray) -> float:
    """0 when an edge goes through a triangle, else the shortest way from a point straight onto a triangle."""
    a, u, v = tris[:, 0], tris[:, 1] - tris[:, 0], tris[:, 2] - tris[:, 0]
    normal = np.cross(u, v)
    normal /= np.linalg.norm(normal, axis=1)[:, None]
    # the place in the triangle: two directions that give its shares
    toward_u, toward_v = np.cross(v, normal), np.cross(normal, u)
    toward_u /= (u * toward_u).sum(1)[:, None]
    toward_v /= (v * toward_v).sum(1)[:, None]

    def inside(place: np.ndarray) -> np.ndarray:
        s, t = (place * toward_u).sum(-1), (place * toward_v).sum(-1)
        return (s >= 0) & (t >= 0) & (s + t <= 1)

    from_a = edges[:, 0][:, None] - a[None]
    way = (edges[:, 1] - edges[:, 0])[:, None]
    high, change = (from_a * normal).sum(-1), (way * normal).sum(-1)
    with np.errstate(all="ignore"):
        k = -high / change
        if (np.isfinite(k) & (k >= 0) & (k <= 1) & inside(from_a + way * np.nan_to_num(k)[..., None])).any():
            return 0.0
    from_a = points[:, None] - a[None]
    high = np.abs((from_a * normal).sum(-1))
    high[~inside(from_a)] = np.inf
    return float(high.min())


def gap(a: Body, b: Body, reach: float = np.inf) -> float:
    """How far two surfaces are apart; more than `reach` may come out as infinite."""
    if a.box_gap(b) > reach:
        return np.inf
    if reach == np.inf:
        pa, pb = a.tris.reshape(-1, 3), b.tris.reshape(-1, 3)
        reach = min(np.sqrt(((pa[i : i + 200, None] - pb[None]) ** 2).sum(-1).min()) for i in range(0, len(pa), 200)) + 1e-9
    ta, tb = a.near(b, reach), b.near(a, reach)
    if not len(ta) or not len(tb):
        return np.inf
    ea, eb = _edges(ta), _edges(tb)
    best = np.inf
    for i in range(0, len(ea), 300):
        best = min(best, _edge_edge(ea[i : i + 300], eb))
    if best > 0:
        best = min(best, _through(ea, ta.reshape(-1, 3), tb), _through(eb, tb.reshape(-1, 3), ta))
    return best


# ---------------------------------------------------------------------------- one item


def tolerance(item: dict[str, Any]) -> float:
    return float(np.clip(0.004 * np.linalg.norm(item["size"]), 0.0015, 0.01))


HOOK = 0.02


def loose_groups(item: dict[str, Any]) -> list[dict[str, Any]]:
    """The groups of parts that nothing holds: their part numbers, and how far they are from the nearest other part."""
    tol = tolerance(item)
    w, d, h = item["size"]
    bodies = {i: Body(t) for i, p in enumerate(item["parts"]) if len(t := triangles(p, item["size"]))}
    root = {i: i for i in bodies}

    def top(i: int) -> int:
        while root[i] != i:
            i = root[i]
        return i

    # the nearest boxes first: most parts are then together before the slow test
    pairs = sorted((bodies[i].box_gap(bodies[j]), i, j) for i, j in combinations(bodies, 2))
    for box_gap, i, j in pairs:
        if box_gap > tol:
            break
        if top(i) != top(j) and (gap(bodies[i], bodies[j], tol) <= tol or _inside(item, bodies, i, j) or _inside(item, bodies, j, i)):
            root[top(i)] = top(j)
    groups: dict[int, list[int]] = {}
    for i in bodies:
        groups.setdefault(top(i), []).append(i)
    mount = item.get("mount", "floor")
    # things on a wall hang on hooks and clips that are not drawn: the largest group may be a little off the wall
    main = max(groups.values(), key=lambda g: float(np.prod(np.max([bodies[i].high for i in g], 0) - np.min([bodies[i].low for i in g], 0) + 1e-4)))
    out = []
    for group in groups.values():
        low, high = np.min([bodies[i].low for i in group], 0), np.max([bodies[i].high for i in group], 0)
        if (
            (mount in ("floor", "surface") and low[1] <= tol)
            or (mount == "wall" and low[2] <= -d / 2 + (max(tol, HOOK) if group is main else tol))
            or (mount == "ceiling" and high[1] >= h - tol)
        ):
            continue
        others = [j for j in bodies if j not in group]
        best, to = np.inf, None
        for box_gap, i, j in sorted((bodies[i].box_gap(bodies[j]), i, j) for i in group for j in others):
            if box_gap >= best:
                break
            if (g := gap(bodies[i], bodies[j])) < best:
                best, to = g, j
        ground = {"wall": low[2] + d / 2, "ceiling": h - high[1]}.get(mount, low[1])
        out.append({"parts": group, "gap": float(min(best, ground)), "to": to, "size": float(np.linalg.norm(high - low)), "low": low, "high": high})
    return sorted(out, key=lambda g: -g["gap"])


def _inside(item: dict[str, Any], bodies: dict[int, Body], i: int, j: int) -> bool:
    """Whether part i is inside part j and cannot be seen floating there."""
    return item["parts"][j].get("color") != "glass" and bodies[j].holds(bodies[i].tris[0].mean(0))


def odd_shapes(item: dict[str, Any]) -> list[str]:
    """Parts nobody can see because another part is all around them, and parts that reach outside the item's size."""
    tol = tolerance(item)
    w, d, h = item["size"]
    out = []
    bodies = {i: Body(t) for i, p in enumerate(item["parts"]) if len(t := triangles(p, item["size"]))}
    for i, body in bodies.items():
        over = max((np.abs(np.stack([body.low, body.high])[:, [0, 2]]) - [w / 2, d / 2]).max(), body.high[1] - h, -body.low[1])
        if over > tol:
            out.append(f"part {i} is {over * 100:.1f} cm outside the size")
        for j, other in bodies.items():
            if i != j and (body.low >= other.low - 1e-6).all() and (body.high <= other.high + 1e-6).all() and not {"glass"} & {item["parts"][j].get("color")}:
                points = np.unique(np.round(body.tris.reshape(-1, 3), 7), axis=0)
                if all(other.holds(p) for p in points):
                    if gap(body, other, 1e-5) > 1e-5:
                        out.append(f"part {i} is hidden in part {j}")
                        break
    return out


# ---------------------------------------------------------------------------- all packs


def items(root: Path, pack: str | None = None, item: str | None = None) -> Iterable[tuple[str, Path, dict[str, Any]]]:
    for folder in sorted(p for p in root.iterdir() if (p / "pack.json").is_file() and pack in (None, p.name)):
        for file in sorted(folder.rglob("*.json")):
            # styles.json and strings.json: a pack of styles or a language has no items
            if file.name not in ("pack.json", "styles.json", "strings.json") and item in (None, file.stem):
                data = json.loads(file.read_text(encoding="utf-8"))
                yield f"{folder.name}/{data['id']}", file, data


def self_test() -> None:
    box = {"shape": "box", "x": 0, "z": 0, "w": 1, "d": 1, "y": 0, "h": 0.4}
    ball = {"shape": "sphere", "x": 0, "z": 0, "w": 0.5, "d": 0.5, "y": 0.4, "h": 0.5}
    item = {"size": [1, 1, 1], "parts": [box, ball]}
    assert not loose_groups(item), "a ball on a box"
    ball["y"] = 0.5
    [group] = loose_groups(item)
    assert group["parts"] == [1] and abs(group["gap"] - 0.1) < 1e-6, "a ball 10 cm above a box"
    assert not loose_groups({**item, "mount": "ceiling", "parts": [{**ball, "h": 0.5}]}), "a ball at the ceiling"
    picture = {**box, "z": -0.01, "d": 0.95}
    assert not loose_groups({"size": [1, 1, 1], "mount": "wall", "parts": [picture]}), "a picture on a nail"
    assert loose_groups({"size": [1, 1, 1], "mount": "wall", "parts": [{**picture, "z": 0.1}]}), "a picture 12 cm off the wall"
    # corners of two boxes cross though no corner is inside the other one
    cross = [{**box, "w": 0.1, "h": 1}, {**box, "d": 0.1, "y": 0.4, "h": 0.1}]
    assert not loose_groups({"size": [1, 1, 1], "parts": cross}), "a cross"
    # the boxes around them overlap, the turned bodies do not touch
    turned = [{**box, "w": 0.1, "h": 1, "rot": 45}, {**box, "x": 0.3, "z": 0.3, "w": 0.1, "d": 0.1, "y": 0.5, "h": 0.1}]
    assert loose_groups({"size": [1, 1, 1], "parts": turned}), "a small box beside a turned board"
    inner = {**ball, "w": 0.1, "d": 0.1, "y": 0.2, "h": 0.1}
    assert not loose_groups({"size": [1, 1, 1], "parts": [box, inner]}), "a ball in a box is not seen"
    assert loose_groups({"size": [1, 1, 1], "parts": [{**box, "color": "glass"}, inner]}), "a ball that floats in glass"
    assert odd_shapes({"size": [1, 1, 1], "parts": [box, inner]}) == ["part 1 is hidden in part 0"]
    assert odd_shapes({"size": [1, 1, 1], "parts": [{**box, "x": 0.1}]}) == ["part 0 is 10.0 cm outside the size"]
    for shape in ({"shape": "lathe", "profile": [[1, 0], [0.5, 1]]}, {"shape": "rbox"}, {"shape": "shell", "side": [[0, 0, 1], [1, 0, 1]]},
                  {"shape": "cyl", "axis": "x"}, {"shape": "loft", "tw": 0.5}, {"shape": "poly", "pts": [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]]}):
        body = Body(triangles({**box, "h": 1, **shape}, [1, 1, 1]))
        assert np.allclose([body.low, body.high], [[-0.5, 0, -0.5], [0.5, 1, 0.5]], atol=0.02), shape
        assert body.holds(np.array([0.01, 0.5, 0.02])) and not body.holds(np.array([0.01, 1.5, 0.02])), shape
    print("ok: the self-check passes")


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("root", nargs="?", type=Path, default=Path(__file__).resolve().parent.parent)
    parser.add_argument("--pack")
    parser.add_argument("--item")
    parser.add_argument("--all", action="store_true", help="also list what is by design")
    parser.add_argument("--shapes", action="store_true", help="also hidden parts and parts outside the size")
    parser.add_argument("--json", type=Path, help="write what was found to a file")
    parser.add_argument("--test", action="store_true", help="only the self-check")
    args = parser.parse_args()
    if args.test:
        self_test()
        return 0
    by_design = json.loads(OK_FILE.read_text(encoding="utf-8"))["items"] if OK_FILE.is_file() else {}
    faults, found, count, seen = 0, {}, 0, set()
    for name, _file, item in items(args.root, args.pack, args.item):
        count += 1
        groups = loose_groups(item)
        ok = by_design.get(name)
        if ok:
            seen.add(name)
        if ok and len(groups) != ok["loose"]:
            print(f"{name}: loose_ok.json says {ok['loose']} loose groups, there are {len(groups)}")
            faults += 1
        fault = bool(groups) and not ok
        faults += fault
        if groups:
            found[name] = groups
        if fault or (groups and (args.all or len(groups) != ok["loose"])):
            print(f"{name}{' (by design: ' + ok['why'] + ')' if ok else ''}")
            for g in groups:
                to = "" if g["to"] is None else f" (nearest: part {g['to']})"
                print(f"    parts {', '.join(map(str, g['parts']))}: {g['gap'] * 100:.1f} cm away{to}")
        if args.shapes and (odd := odd_shapes(item)):
            print(f"{name}: " + "; ".join(odd))
    if not args.pack and not args.item:
        for name in sorted(by_design.keys() - seen):
            print(f"{name}: in loose_ok.json but not in the packs")
            faults += 1
    if args.json:
        plain = {n: [{**g, "low": g["low"].tolist(), "high": g["high"].tolist()} for g in groups] for n, groups in found.items()}
        args.json.write_text(json.dumps(plain), encoding="utf-8")
    print(f"{count} items, {len(found)} with loose parts, {faults} faults")
    return 1 if faults else 0


if __name__ == "__main__":
    sys.exit(main())
