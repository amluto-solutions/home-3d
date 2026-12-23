"""Find parts that float or stick through something while an item's moving parts move (tools/check_loose.py: closed).

    python tools/check_loose_open.py [PACKS] --before REF_OR_DIR [--item pack/id] [--json FILE]

A moving group (live-parts.ts liveGroups: doors, drawers, lids, fan blades and heads, tanks, reels, travelling parts,
curtains, screens, blinds, a robot that leaves its dock) is moved to several points of its way as viewer/live-view.ts
moves it. There, every part must still be held: by what stands still, by the rest of its group, by the floor, wall or
ceiling, or, for a door or lid, by its hinge. The same item as it was in REF (or DIR) tells a new fault from an old one.
"Sticks through" is how much more of a moving part is inside another part than before, measured with sample points.

Needs Python 3.11+, numpy, and git when --before is a revision.
"""

from __future__ import annotations

import argparse
from itertools import combinations
import json
from pathlib import Path
import subprocess
import sys

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
import check_loose as cl

DEG = np.pi / 180
STILL = ("glow", "blink")  # they only light up


def bind_of(p: dict) -> dict | None:
    if "bind" in p:
        return p["bind"]
    if p.get("spin") in ("y", "z"):
        return {"slot": "~fan", "kind": "spin", "axis": p["spin"]}
    if isinstance(p.get("sweep"), (int, float)):
        return {"slot": "~fan", "kind": "sweep", "amount": p["sweep"]}
    if p.get("reel"):
        return {
            "slot": "~ams",
            "kind": "reel",
            "axis": p.get("axis", "y"),
            "piece": p["reel"],
            **({"amount": 0} if p.get("rim") else {}),
        }
    return None


def motion_of(item: dict) -> str | None:
    """Items Home 3D moves by their id (packs.ts packMotion, isDockedRobot)."""
    i = item["id"]
    if i in ("curtain_motor", "screen_roll"):
        return {"curtain_motor": "curtain", "screen_roll": "screen"}[i]
    if i.startswith("roof_window") and i.endswith("_blind"):
        return "blind"
    if i in ("robot_vacuum", "robot_mower"):
        return "robot"
    return None


def moving_part(motion: str, p: dict) -> bool:
    if motion == "curtain":
        return p.get("color") == "fabric"
    if motion == "blind":
        return p.get("color") == "fabric" and p["shape"] != "cyl"
    if motion == "screen":
        return p["shape"] != "cyl"
    return p["z"] > 0.05  # the robot in front of its dock


def groups_of(item: dict) -> dict[str, tuple[dict, list[int]]]:
    out: dict[str, tuple[dict, list[int]]] = {}
    for i, p in enumerate(item["parts"]):
        b = bind_of(p)
        if b and b["kind"] not in STILL:
            out.setdefault(json.dumps(b, sort_keys=True), (b, []))[1].append(i)
    motion = motion_of(item)
    if motion:
        idx = [i for i, p in enumerate(item["parts"]) if moving_part(motion, p)]
        if idx:
            out[motion] = ({"slot": motion, "kind": motion}, idx)
    return out


def box_of(item: dict, idx: list[int]) -> tuple[np.ndarray, np.ndarray]:
    W, D, H = item["size"]
    ps = [item["parts"][i] for i in idx]
    low = [
        min((p["x"] - p["w"] / 2) * W for p in ps),
        min(p["y"] * H for p in ps),
        min((p["z"] - p["d"] / 2) * D for p in ps),
    ]
    high = [
        max((p["x"] + p["w"] / 2) * W for p in ps),
        max(min(1, p["y"] + p["h"]) * H for p in ps),
        max((p["z"] + p["d"] / 2) * D for p in ps),
    ]
    return np.array(low), np.array(high)


def pivot_of(item: dict, b: dict, idx: list[int]) -> np.ndarray:
    """furniture.ts pushPackLive."""
    (x0, y0, z0), (x1, y1, z1) = box_of(item, idx)
    cx, cy, cz = (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2
    if b["kind"] == "open":
        return np.array(
            {"left": (x0, cy, z1), "right": (x1, cy, z1), "top": (cx, y1, z1), "back": (cx, y0, z0)}.get(
                b.get("hinge", "left"), (cx, y0, z1)
            )
        )
    if b["kind"] == "travel" and b.get("fold"):
        return np.array({"left": (x0, y1, cz), "right": (x1, y1, cz)}.get(b.get("hinge"), (cx, y1, z0)))
    if b["kind"] == "level":
        return np.array((cx, y0, cz))
    if b["slot"] == "~fan":
        W, D, H = item["size"]
        ps = [item["parts"][i] for i in idx]
        return np.array(
            (
                np.mean([p["x"] for p in ps]) * W,
                np.mean([p["y"] + p["h"] / 2 for p in ps]) * H,
                np.mean([p["z"] for p in ps]) * D,
            )
        )
    return np.array((cx, cy, cz))


def turn(axis: str, a: float) -> np.ndarray:
    """three.js rotation about one axis."""
    c, s = np.cos(a), np.sin(a)
    return np.array(
        {
            "x": [[1, 0, 0], [0, c, -s], [0, s, c]],
            "y": [[c, 0, s], [0, 1, 0], [-s, 0, c]],
            "z": [[c, -s, 0], [s, c, 0], [0, 0, 1]],
        }[axis]
    )


def about(m: np.ndarray, pivot: np.ndarray, shift: np.ndarray | None = None):
    return lambda pts: (pts - pivot) @ m.T + pivot + (0 if shift is None else shift)


def states_of(item: dict, b: dict, idx: list[int]) -> list[tuple[str, object]]:
    """(name, transform of points) along a group's way; None as a transform: the group is gone."""
    W, D, H = item["size"]
    kind = b["kind"]
    same = np.eye(3)
    zero = np.zeros(3)
    if kind in ("curtain", "screen", "blind"):
        return [(f"{int(t * 100)}%", ("parts", t)) for t in (0, 0.5, 1)]
    if kind == "robot":
        return [("docked", about(same, zero)), ("away", None)]
    pivot = pivot_of(item, b, idx)
    out = []
    if kind == "sweep":
        axle = np.array((0, 0, (b.get("amount") or 0) * D))
        return [(f"{a:+d} deg", about(turn("y", a * DEG), axle)) for a in (0, -40, -20, 20, 40)]
    if kind == "spin":
        return [(f"{a} deg", about(turn(b.get("axis", "y"), -a * DEG), pivot)) for a in (0, 45, 90, 135)]
    for t in (0, 0.5, 1):
        name = f"{int(t * 100)}%"
        if kind == "open":
            a = b.get("amount", 95) * DEG * t
            hinge = b.get("hinge", "left")
            m = (
                turn("y", -a)
                if hinge == "left"
                else turn("y", a)
                if hinge == "right"
                else turn("x", -a)
                if hinge in ("top", "back")
                else turn("x", a)
            )
            out.append((name, about(m, pivot)))
        elif kind == "slide":
            run = t * b.get("amount", 0.45)
            to = b.get("to")
            out.append(
                (
                    name,
                    about(
                        same, zero, np.array((run * W * (-1 if to == "left" else 1), 0, 0) if to else (0, 0, run * D))
                    ),
                )
            )
        elif kind == "travel":
            path = b.get("path")
            fold = b.get("fold", 0) * DEG * max(0, min(1, 1 - min(t, 1 - t) / 0.08))
            hinge = b.get("hinge")
            m = turn("z", fold) if hinge == "left" else turn("z", -fold) if hinge == "right" else turn("x", -fold)
            if path:
                pts = np.array([[x * W, y * H, z * D] for x, y, z, _ in path])
                heads = np.array([h for *_, h in path]) * DEG
                at = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))])
                here = np.array([np.interp(t * at[-1], at, pts[:, k]) for k in range(3)])
                yaw = turn("y", np.interp(t * at[-1], at, heads) - heads[0])
                out.append(
                    (
                        name,
                        lambda q, m=m, yaw=yaw, here=here, p0=pts[0]: ((q - pivot) @ m.T + pivot - p0) @ yaw.T + here,
                    )
                )
            else:
                run = np.array(b.get("run", (0, 0, 0))) * t * np.array((W, H, D))
                out.append((name, about(m, pivot, run)))
        elif kind == "tilt":
            a = b.get("amount", 90) * DEG * t
            out.append((name, about(turn("z", -a) if b.get("axis") == "z" else turn("x", -a), pivot)))
        elif kind in ("level", "reel"):
            s = max(0.02 if kind == "level" else 0.01, t)
            axis = "y" if kind == "level" else None
            if b.get("amount") == 0 and kind == "reel":
                s = 1
            scale = np.ones(3)
            if axis == "y":
                scale[1] = s
            else:
                scale[:] = s
                scale["xyz".index(b.get("axis", "y"))] = 1
            if kind == "level":
                out.append((name, about(np.diag(scale), pivot)))
            else:  # 0 %: the slot is empty and the reel is not drawn
                out.append(({0: "empty", 0.5: "50%", 1: "100%"}[t], None if t == 0 else about(np.diag(scale), pivot)))
    return out


def body(tris: np.ndarray) -> cl.Body:
    return cl.Body(tris)


def motion_parts(item: dict, motion: str, t: float, idx: list[int]) -> dict[int, dict]:
    """furniture.ts packMotionParts (both sides)."""
    parts = {i: item["parts"][i] for i in idx}
    if motion == "curtain":
        return {
            i: {**p, "x": (e := np.sign(p["x"] or 1) * 0.5) - (e - p["x"]) * (1 - 0.8 * t)} for i, p in parts.items()
        }
    if motion == "blind":
        down = max(0.02, 1 - t)
        up = 1 - down

        def along(a: float, b: float | None) -> float:
            return a + ((a if b is None else b) - a) * up

        return {
            i: {
                **p,
                "y": p["y"] + p["h"] * up,
                "h": p["h"] * down,
                **{k: along(p[k], p.get("t" + k)) for k in ("x", "z", "w", "d") if k in p},
            }
            for i, p in parts.items()
        }
    top = max(p["y"] + p["h"] for p in parts.values())
    down = max(0.02, 1 - t)
    return {i: {**p, "y": top - (top - p["y"]) * down, "h": p["h"] * down} for i, p in parts.items()}


class Item:
    def __init__(self, item: dict) -> None:
        self.item = item
        self.tol = cl.tolerance(item)
        self.still = {i: body(t) for i, p in enumerate(item["parts"]) if len(t := cl.triangles(p, item["size"]))}
        self.cache: dict[tuple[int, int], bool] = {}

    def moved(self, b: dict, idx: list[int], state: object) -> dict[int, cl.Body]:
        """All bodies with the group at a state."""
        out = dict(self.still)
        if state is None:
            for i in idx:
                out.pop(i, None)
        elif isinstance(state, dict):  # travelling parts, each about its own fold
            for i, f in state.items():
                if i in out:
                    out[i] = body(f(self.still[i].tris.reshape(-1, 3)).reshape(-1, 3, 3))
        elif isinstance(state, tuple):
            for i, p in motion_parts(self.item, b["kind"], state[1], idx).items():
                t = cl.triangles(p, self.item["size"])
                out.pop(i, None)
                if len(t):
                    out[i] = body(t)
        else:
            for i in idx:
                if i in out:
                    out[i] = body(state(self.still[i].tris.reshape(-1, 3)).reshape(-1, 3, 3))
        return out

    def joined(self, bodies: dict[int, cl.Body], i: int, j: int, moving: set[int]) -> bool:
        # two parts that both stand still, or move together rigidly, keep their answer
        keep = (i in moving) == (j in moving) and bodies.get(i) is self.still.get(i)
        if keep and (i, j) in self.cache:
            return self.cache[i, j]
        a, b = bodies[i], bodies[j]
        hit = a.box_gap(b) <= self.tol and (
            cl.gap(a, b, self.tol) <= self.tol
            or cl._inside(self.item, bodies, i, j)
            or cl._inside(self.item, bodies, j, i)
        )
        if keep:
            self.cache[i, j] = hit
        return hit

    def clusters(self, bodies: dict[int, cl.Body], only: list[int], moving: set[int]) -> list[list[int]]:
        root = {i: i for i in only}

        def top(i: int) -> int:
            while root[i] != i:
                i = root[i]
            return i

        for i, j in combinations(only, 2):
            if top(i) != top(j) and self.joined(bodies, i, j, moving):
                root[top(i)] = top(j)
        out: dict[int, list[int]] = {}
        for i in only:
            out.setdefault(top(i), []).append(i)
        return list(out.values())

    def hinged(self, b: dict, idx: list[int]) -> set[int]:
        """The parts of a door or lid group that its hinge holds: closed, their cluster and something that stands still
        both reach the hinge line (within the thickness of the leaf)."""
        if b["kind"] != "open":
            return set()
        hinge = b.get("hinge", "left")
        low, high = box_of(self.item, idx)
        pivot = pivot_of(self.item, b, idx)
        along = 1 if hinge in ("left", "right") else 0
        thick = (high - low)[1 if hinge == "back" else 2]
        reach = min(thick, 0.08) + max(self.tol, 0.025)

        def near(i: int) -> bool:
            body_ = self.still[i]
            if body_.low[along] > high[along] + self.tol or body_.high[along] < low[along] - self.tol:
                return False
            d = np.maximum(0, np.maximum(body_.low - pivot, pivot - body_.high))
            d[along] = 0
            return float(np.linalg.norm(d)) <= reach

        mine = [i for i in idx if i in self.still]
        if not any(near(i) for i in self.still if i not in idx):
            return set()
        return {i for c in self.clusters(self.still, mine, set(idx)) if any(near(i) for i in c) for i in c}

    def loose(self, bodies: dict[int, cl.Body], moving: set[int], held: set[int]) -> set[int]:
        w, d, h = self.item["size"]
        mount = self.item.get("mount", "floor")
        groups = self.clusters(bodies, list(bodies), moving)
        if not groups:
            return set()
        main = max(
            groups,
            key=lambda g: float(
                np.prod(np.max([bodies[i].high for i in g], 0) - np.min([bodies[i].low for i in g], 0) + 1e-4)
            ),
        )
        out: set[int] = set()
        for g in groups:
            low, high = np.min([bodies[i].low for i in g], 0), np.max([bodies[i].high for i in g], 0)
            if (
                (mount in ("floor", "surface") and low[1] <= self.tol)
                or (mount == "wall" and low[2] <= -d / 2 + (max(self.tol, cl.HOOK) if g is main else self.tol))
                or (mount == "ceiling" and high[1] >= h - self.tol)
                or held & set(g)
            ):
                continue
            out |= set(g)
        return out


def samples(b: cl.Body) -> np.ndarray:
    """Points well inside a body."""
    size = b.high - b.low
    margin = np.minimum(0.002, size / 4)
    axes = [np.linspace(b.low[k] + margin[k], b.high[k] - margin[k], 6) + 1.3e-5 * (k + 1) for k in range(3)]
    pts = np.stack(np.meshgrid(*axes, indexing="ij"), -1).reshape(-1, 3)
    return pts[inside(b, pts)]


def inside(b: cl.Body, pts: np.ndarray) -> np.ndarray:
    """cl.Body.holds for many points."""
    box = ((pts >= b.low) & (pts <= b.high)).all(1)
    out = np.zeros(len(pts), bool)
    if not box.any():
        return out
    p_ = pts[box]
    way = np.array([0.5377, 0.7071, 0.4591])
    a, u, v = b.tris[:, 0], b.tris[:, 1] - b.tris[:, 0], b.tris[:, 2] - b.tris[:, 0]
    p = np.cross(way, v)
    det = (u * p).sum(1)
    ok = np.abs(det) > 1e-15
    with np.errstate(all="ignore"):
        t = p_[:, None] - a[None]
        s = (t * p).sum(-1) / det
        q = np.cross(t, u[None])
        r = (q @ way) / det
        far = (v[None] * q).sum(-1) / det
        hit = ok & (s >= 0) & (r >= 0) & (s + r <= 1) & (far > 0)
    far = np.where(hit, np.round(far, 7), np.inf)
    far.sort(1)
    new = np.isfinite(far) & np.concatenate([np.ones((len(far), 1), bool), far[:, 1:] != far[:, :-1]], 1)
    out[box] = new.sum(1) % 2 == 1
    return out


def check(item: dict) -> dict:
    """Per group and state: the loose parts, and per (moving, other) pair the cm3 of the moving part inside the other."""
    it = Item(item)
    out: dict[tuple[str, str], tuple[set[int], dict[tuple[int, int], float]]] = {}
    groups = groups_of(item)
    marks = {i: samples(it.still[i]) for _, idx in groups.values() for i in idx if i in it.still}
    heads = [i for b, idx in groups.values() if b["kind"] == "sweep" or b["slot"] == "~fan" for i in idx]
    jobs = []
    for key, (b, idx) in groups.items():
        if b["kind"] == "sweep":
            idx = heads  # the blades swing with the head
        if b["kind"] == "travel":
            continue
        jobs.append((key, b, idx, states_of(item, b, idx)))
    # parts with one way (a stairlift's carriage, its seat and footrest) travel together, each with its own fold
    ways: dict[str, list[tuple[dict, list[int]]]] = {}
    for b, idx in groups.values():
        if b["kind"] == "travel":
            ways.setdefault(json.dumps([b["slot"], b.get("run"), b.get("path")]), []).append((b, idx))
    for key, members in ways.items():
        every = [i for _, ix in members for i in ix]
        each = [(ix, states_of(item, b, ix)) for b, ix in members]
        states = [(name, {i: s[n][1] for ix, s in each for i in ix}) for n, (name, _) in enumerate(each[0][1])]
        jobs.append((f"travel {key}", members[0][0], every, states))
    for piece in {b.get("piece") for b, _ in groups.values() if b["kind"] == "reel"}:
        idx = [i for b, ix in groups.values() if b["kind"] == "reel" and b.get("piece") == piece for i in ix]
        jobs.append((f"reel {piece} empty", {"kind": "reel", "slot": "~ams"}, idx, [("empty", None)]))
    for key, b, idx, states in jobs:
        held = it.hinged(b, idx)
        for name, state in states:
            if name == "empty" and not key.endswith("empty"):
                continue  # covered with its rim
            bodies = it.moved(b, idx, state)
            loose = it.loose(bodies, set(idx), held)
            stuck: dict[tuple[int, int], float] = {}
            if state is not None:
                for i in idx:
                    if i not in bodies or i not in it.still or not len(marks.get(i, ())):
                        continue
                    if isinstance(state, tuple):
                        pts = samples(bodies[i])
                    else:
                        pts = (state[i] if isinstance(state, dict) else state)(marks[i])
                    if not len(pts):
                        continue
                    at = bodies[i] if b["kind"] in ("level", "reel") else it.still[i]
                    size = at.high - at.low
                    volume = float(np.prod(size)) * 1e6
                    for j, other in bodies.items():
                        if j in idx or (other.low > bodies[i].high).any() or (other.high < bodies[i].low).any():
                            continue
                        share = float(inside(other, pts).mean())
                        if share:
                            stuck[i, j] = share * volume
            out[key, name] = (loose, stuck)
    return out


def read_before(before: str, names: list[str]) -> dict[str, dict]:
    if Path(before).is_dir():
        return {
            n: json.loads(p.read_text(encoding="utf-8")) for n in names if (p := Path(before) / f"{n}.json").is_file()
        }
    root = Path(__file__).resolve().parent.parent
    ask = "".join(f"{before}:packs/{n}.json\n" for n in names)
    raw = subprocess.run(
        ["git", "-C", str(root), "cat-file", "--batch"], input=ask.encode(), capture_output=True, check=True
    ).stdout
    out = {}
    for n in names:
        head, raw = raw.split(b"\n", 1)
        if head.endswith(b"missing"):
            continue
        size = int(head.split()[-1])
        out[n] = json.loads(raw[:size])
        raw = raw[size + 1 :]
    return out


def compare(now: dict, was: dict) -> dict:
    a, b = check(now), check(was)
    new_loose, old_loose, new_stuck = {}, {}, {}
    for key, (loose, stuck) in a.items():
        was_loose, was_stuck = b.get(key, (set(), {}))
        label = f"{key[0]} @ {key[1]}"
        if loose - was_loose:
            new_loose[label] = sorted(loose - was_loose)
        if loose & was_loose:
            old_loose[label] = sorted(loose & was_loose)
        for pair, cm3 in stuck.items():
            before = was_stuck.get(pair, 0)
            if cm3 - before > max(2.0, 0.2 * before):
                new_stuck.setdefault(label, []).append([*pair, round(before, 1), round(cm3, 1)])
    floating = {i for g in cl.loose_groups(was) for i in g["parts"]}
    half = {label: sorted(floating & set(parts)) for label, parts in old_loose.items() if floating & set(parts)}
    return {"loose": new_loose, "stuck": new_stuck, "older": old_loose, "half": half}


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("root", nargs="?", type=Path, default=Path(__file__).resolve().parent.parent / "packs")
    parser.add_argument("--before", required=True, help="a git revision, or a folder of packs")
    parser.add_argument("--item", action="append", help="pack/id (more than once)")
    parser.add_argument("--changed", action="store_true", help="only items that differ from --before")
    parser.add_argument("--json", type=Path)
    args = parser.parse_args()
    now = {}
    for name, file, item in cl.items(args.root):
        rel = file.relative_to(args.root).with_suffix("").as_posix()
        if (not args.item or name in args.item or rel in args.item) and groups_of(item):
            now[rel] = item
    was = read_before(args.before, list(now))
    found, checked, older, faults = {}, 0, 0, 0
    for rel, item in now.items():
        if rel not in was or (args.changed and was[rel] == item):
            continue
        checked += 1
        r = compare(item, was[rel])
        older += bool(r["older"])
        faults += bool(r["loose"] or r["stuck"])
        if r["half"]:
            print(f"{rel}: loose closed before and still loose on the way: {r['half']}")
        if any(r.values()):
            found[rel] = r
        for kind in ("loose", "stuck"):
            for label, what in r[kind].items():
                print(f"{rel}: {kind} {label}: {what}", flush=True)
    if args.json:
        args.json.write_text(json.dumps(found, indent=1), encoding="utf-8")
    print(f"{checked} items with moving parts, {faults} with new faults, {older} with parts that were loose before")
    return 1 if faults else 0


if __name__ == "__main__":
    sys.exit(main())
