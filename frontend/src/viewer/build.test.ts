import assert from "node:assert/strict";
import { test } from "node:test";
import type { BufferGeometry } from "three";
import type { Floor, Furniture, Opening, Room, Vec2 } from "../model.ts";
import { newFloor, pointInPolygon, stairsULayout } from "../model.ts";
import type { PackItem } from "../packs.ts";
import { buildFloorGeometry, clipAlong, facingGroups, packStairHole, stairHoles, stairHoleParts } from "./build.ts";

const EXT = 0.24;
const INT = 0.12;

function rect(id: string, x0: number, z0: number, x1: number, z1: number): Room {
  return { id, name: id, area_id: null, points: [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], floor_material: "wood" };
}

function floorWith(rooms: Room[], openings: Opening[] = [], furniture: Furniture[] = []): Floor {
  return { ...newFloor("f", "Floor", 0), rooms, openings, furniture };
}

function opening(type: "door" | "window", room_id: string, edge: number, offset: number, width: number): Opening {
  return { id: `${type}${edge}`, room_id, edge, offset, width, type, sill: type === "door" ? 0 : 0.9, height: type === "door" ? 2.05 : 1.3, hinge: "left", leaves: 1, swing: "in", cover: null, contact: null, contact2: null, tilt: null };
}

const near = (a: number, b: number, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

/** Line segments as [x0, y0, z0, x1, y1, z1, fold]. */
function segments(g: BufferGeometry): number[][] {
  const p = g.getAttribute("position");
  const f = g.getAttribute("fold");
  const out: number[][] = [];
  for (let i = 0; i < p.count; i += 2) out.push([p.getX(i), p.getY(i), p.getZ(i), p.getX(i + 1), p.getY(i + 1), p.getZ(i + 1), f.getX(i)]);
  return out;
}

const vertical = (s: number[]) => Math.abs(s[0] - s[3]) < 1e-9 && Math.abs(s[2] - s[5]) < 1e-9;
const atY = (s: number[], y: number) => Math.abs(s[1] - y) < 1e-6 && Math.abs(s[4] - y) < 1e-6;
const length = (s: number[]) => Math.hypot(s[3] - s[0], s[4] - s[1], s[5] - s[2]);

/** Total area of a triangle soup in the x/z plane. */
function area(g: BufferGeometry): number {
  const p = g.getAttribute("position");
  let sum = 0;
  for (let i = 0; i < p.count; i += 3) {
    const ax = p.getX(i);
    const az = p.getZ(i);
    sum += Math.abs((p.getX(i + 1) - ax) * (p.getZ(i + 2) - az) - (p.getX(i + 2) - ax) * (p.getZ(i + 1) - az)) / 2;
  }
  return sum;
}

test("a single room has corner lines at its four inner and four outer corners", () => {
  const geo = buildFloorGeometry(floorWith([rect("a", 0, 0, 4, 3)]), EXT, INT);
  const segs = segments(geo.lines);
  // lower part of each corner line is always visible
  assert.equal(segs.filter((s) => vertical(s) && s[6] === -1).length, 8);
  // the base outline runs along both faces of the wall ring, without the mitre joints
  assert.equal(segs.filter((s) => atY(s, 0.004)).length, 8);
});

test("a straight outer face across a T-joint gets no corner line", () => {
  const geo = buildFloorGeometry(floorWith([rect("a", 0, 0, 4, 3), rect("b", 4, 0, 7, 3)]), EXT, INT);
  const corners = segments(geo.lines).filter((s) => vertical(s) && s[6] === -1);
  // 4 outer corners + 4 inner corners per room; the interior wall meets the outer walls in T-joints
  assert.equal(corners.length, 12);
  assert.ok(!corners.some((s) => Math.abs(s[0] - 4) < 1e-6 && (Math.abs(s[2] + EXT) < 1e-6 || Math.abs(s[2] - 3 - EXT) < 1e-6)));
});

test("baked wall shadows cover every wall face inside a room and nothing outside", () => {
  const geo = buildFloorGeometry(floorWith([rect("a", 0, 0, 4, 3), rect("b", 4, 0, 7, 3)]), EXT, INT);
  const half = INT / 2;
  const lengthA = 2 * (4 - half) + 3 + 3;
  const lengthB = 2 * (3 - half) + 3 + 3;
  near(area(geo.shadow), (lengthA + lengthB) * 0.42, 1e-4);
});

test("walls are grouped into fold buckets: one per exterior direction plus the interior walls", () => {
  const geo = buildFloorGeometry(floorWith([rect("a", 0, 0, 4, 3), rect("b", 4, 0, 7, 3)]), EXT, INT);
  assert.equal(geo.buckets.filter((b) => b).length, 4);
  assert.equal(geo.buckets.length, 5);
  const segs = segments(geo.lines);
  geo.buckets.forEach((_, b) => {
    // top edges stand with their bucket, cut edges show when it folds
    assert.ok(segs.some((s) => atY(s, 2.5) && s[6] === b));
    assert.ok(segs.some((s) => atY(s, 1.15) && s[6] === 16 + b));
  });
});

test("a door leaves the base line and the wall shadow out of the doorway", () => {
  const plain = buildFloorGeometry(floorWith([rect("a", 0, 0, 4, 3)]), EXT, INT);
  const geo = buildFloorGeometry(floorWith([rect("a", 0, 0, 4, 3)], [opening("door", "a", 0, 2, 0.9)]), EXT, INT);
  const base = (g: BufferGeometry) => segments(g).filter((s) => atY(s, 0.004)).reduce((sum, s) => sum + length(s), 0);
  near(base(plain.lines) - base(geo.lines), 2 * 0.9, 1e-6);
  near(area(plain.shadow) - area(geo.shadow), 0.9 * 0.42, 1e-6);
  const [info] = geo.openings;
  near(info.width, 0.9);
  near(info.start[0], 1.55);
  // the room lies at z > 0 of edge 0
  near(info.toRoom[1], 1);
  near(info.faceRoom, 0);
  near(info.faceOut, EXT);
});

test("the slab under a doorway stays below the floor, so no wall face lies on it (#290)", () => {
  const geo = buildFloorGeometry(floorWith([rect("a", 0, 0, 4, 3), rect("b", 4, 0, 7, 3)], [opening("door", "a", 1, 1.5, 0.9)]), EXT, INT);
  const p = geo.walls.getAttribute("position");
  for (let i = 0; i < p.count; i += 3) {
    const flat = Math.abs(p.getY(i) - p.getY(i + 1)) < 1e-9 && Math.abs(p.getY(i) - p.getY(i + 2)) < 1e-9;
    assert.ok(!(flat && Math.abs(p.getY(i)) < 0.005), `wall face at floor level near ${p.getX(i)}, ${p.getZ(i)}`);
  }
});

test("a window above the cut height keeps the cut line; one across it interrupts it", () => {
  const cutLength = (g: BufferGeometry) => segments(g).filter((s) => atY(s, 1.15) && s[6] >= 16 && !vertical(s)).reduce((sum, s) => sum + length(s), 0);
  const plain = buildFloorGeometry(floorWith([rect("a", 0, 0, 4, 3)]), EXT, INT);
  const win = buildFloorGeometry(floorWith([rect("a", 0, 0, 4, 3)], [opening("window", "a", 0, 2, 1.2)]), EXT, INT);
  // the window (0.9–2.2 m) crosses the cut: both faces lose 1.2 m, the jambs add four short edges across the wall
  near(cutLength(plain.lines) - cutLength(win.lines), 2 * 1.2 - 2 * EXT, 1e-6);
});

test("stairs cut a hole into the floor above", () => {
  const stair: Furniture = { id: "s", type: "stairs", x: 2, z: 1.5, rotation: 0, w: 1, d: 2, h: 2.75, variant: null };
  const lower = floorWith([rect("a", 0, 0, 4, 3)], [], [stair]);
  const upper = { ...floorWith([rect("b", 0, 0, 4, 3)]), id: "u", elevation: 2.75 };
  const holes = stairHoles([lower, upper], upper);
  assert.equal(holes.length, 1);
  const geo = buildFloorGeometry(upper, EXT, INT, holes);
  // the opening is cut 3 mm in from its outline
  near(area(geo.floor), 12 - 0.994 * 1.994, 1e-6);
  assert.deepEqual(stairHoles([lower, upper], lower), []);
});

test("a U-stair reaching the floor above cuts its opening there, like the straight stair", () => {
  const stair: Furniture = { id: "u", type: "stairs_u", x: 2, z: 1.5, rotation: 0, w: 2.1, d: 2.7, h: 2.75, variant: null };
  const lower = floorWith([rect("a", 0, 0, 5, 4)], [], [stair]);
  const upper = { ...floorWith([rect("b", 0, 0, 5, 4)]), id: "u", elevation: 2.75 };
  const holes = stairHoles([lower, upper], upper);
  assert.equal(holes.length, 1);
  near(Math.abs(area2(holes[0])), 2.1 * 2.7, 1e-6);
  // a U-stair that ends well below the next floor (a split level) cuts nothing
  const short = floorWith([rect("a", 0, 0, 5, 4)], [], [{ ...stair, h: 1.4 }]);
  assert.deepEqual(stairHoles([short, upper], upper), []);
});

test("a U-stair with an even number of risers: the opening ends at the top tread of the shorter second flight", () => {
  // 2.52 m: 14 risers, 7 treads up to the landing, 6 back: the second flight stops a tread short of the front
  const stair: Furniture = { id: "u", type: "stairs_u", x: 2, z: 1.5, rotation: 0, w: 2.1, d: 2.7, h: 2.52, variant: null };
  const lower = floorWith([rect("a", 0, 0, 5, 4)], [], [stair]);
  const upper = { ...floorWith([rect("b", 0, 0, 5, 4)]), id: "u", elevation: 2.52 };
  const holes = stairHoles([lower, upper], upper);
  assert.equal(holes.length, 1);
  const { fw, run } = stairsULayout(2.1, 2.7, 2.52);
  near(Math.abs(area2(holes[0])), 2.1 * 2.7 - fw * run, 1e-6);
  const keptInside = (x: number, z: number, mirror: boolean) => {
    const h = stairHoles([floorWith([rect("a", 0, 0, 5, 4)], [], [{ ...stair, mirror }]), upper], upper)[0];
    return pointInPolygon([x, z], h);
  };
  assert.equal(keptInside(2.8, 2.8, false), false);
  assert.equal(keptInside(1.2, 2.8, false), true);
  assert.equal(keptInside(1.2, 2.8, true), false);
  assert.equal(keptInside(2.8, 2.8, true), true);
});

test("a pack L-stair opens the floor above only where it stands, not in the empty corner of its box", () => {
  // first flight along the right half, the second along the back, the front left corner empty
  const box = (x: number, z: number, w: number, d: number) => ({ shape: "box" as const, x, z, w, d, y: 0, h: 0.5, color: "wood" });
  const item = { id: "l", name: { en: "L" }, size: [2, 2, 3], hole: true, parts: [box(0.25, 0.15, 0.5, 0.7), box(0, -0.35, 1, 0.3)] } as unknown as PackItem;
  const stair = { id: "s", type: "pack:l", x: 0, z: 0, w: 2, d: 2, h: 3, rotation: 0 } as unknown as Furniture;
  const inside = (p: Vec2, holes: Vec2[][]) => holes.some((ring) => pointInPolygon(p, ring));
  const holes = packStairHole(stair, item);
  assert.ok(inside([0.5, 0.5], holes), "the first flight is open");
  assert.ok(inside([-0.5, -0.7], holes), "the second flight is open");
  assert.ok(!inside([-0.5, 0.5], holes), "the empty corner keeps its floor");
  const mirrored = packStairHole({ ...stair, mirror: true }, item);
  assert.ok(inside([-0.5, 0.5], mirrored) && !inside([0.5, 0.5], mirrored));
  const turned = packStairHole({ ...stair, rotation: 90 }, item);
  assert.ok(!inside([-0.5, -0.5], turned) && inside([0.5, 0.5], turned));
});

function area2(poly: [number, number][]): number {
  let a = 0;
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i];
    const q = poly[(i + 1) % poly.length];
    a += p[0] * q[1] - q[0] * p[1];
  }
  return a / 2;
}

test("clipping a wall footprint along its axis", () => {
  const poly: [number, number][] = [
    [0, 0],
    [4, 0],
    [4, 0.2],
    [0, 0.2],
  ];
  const piece = clipAlong(poly, [0, 0], [1, 0], 1, 2.5);
  const xs = piece.map((p) => p[0]);
  near(Math.min(...xs), 1);
  near(Math.max(...xs), 2.5);
});

test("a stairwell opening cuts a hole into its own floor; stairs below reaching up do too", () => {
  const upper = floorWith([rect("a", 0, 0, 6, 4)]);
  upper.elevation = 3;
  upper.furniture.push({ id: "w", type: "stairwell", x: 3, z: 2, rotation: 0, w: 1, d: 2, h: 0.02, variant: null });
  const lower = floorWith([rect("b", 0, 0, 6, 4)]);
  lower.furniture.push({ id: "s", type: "stairs", x: 1, z: 2, rotation: 0, w: 1, d: 2.5, h: 3, variant: null });
  const holes = stairHoles([lower, upper], upper);
  assert.equal(holes.length, 2);
  // the floor loses the area of both holes
  const solid = area(buildFloorGeometry(upper, EXT, INT).floor);
  const cut = area(buildFloorGeometry(upper, EXT, INT, holes).floor);
  assert.ok(solid - cut > 4.4 && solid - cut < 4.6, `${solid - cut}`);
});

test("a stairwell joined with the stairs' own hole is cut even where the two reach past the room (#375)", () => {
  // two rooms upstairs; the stairwell lies in the first, the tall stairs below reach a little into the second
  const upper = floorWith([rect("a", 0, 0, 6, 4.5), rect("b", 0, 4.5, 6, 8)]);
  upper.elevation = 2.75;
  upper.furniture.push({ id: "w", type: "stairwell", x: 3, z: 3.65, rotation: 0, w: 2, d: 1, h: 0.005, variant: null });
  const lower = floorWith([rect("c", 0, 0, 6, 8)]);
  lower.furniture.push({ id: "s", type: "stairs", x: 3, z: 4.2, rotation: 0, w: 2, d: 1.95, h: 3.5, variant: null });
  const solid = area(buildFloorGeometry(upper, EXT, INT).floor);
  const cut = area(buildFloorGeometry(upper, EXT, INT, stairHoleParts([lower, upper], upper)).floor);
  // the union of both openings: x 2–4, z 3.15–5.175 (2 × 2.025 m), minus the 3 mm inset
  assert.ok(solid - cut > 3.9 && solid - cut < 4.06, `${solid - cut}`);
});

test("a sloping wall: its top runs from the height at its start to the one at its end (D569)", () => {
  // edge 0 of the room runs from (0,0) to (4,0): 1.0 m high at the start, 2.5 m at the end
  const room = { ...rect("r", 0, 0, 4, 3), wall_slopes: [[1.0, 2.5] as [number, number], null, null, null] };
  const floor = { ...floorWith([room]), height: 2.5 };
  const pos = buildFloorGeometry(floor, EXT, INT).walls.getAttribute("position");
  // the highest point of the wall's solid near each end of the edge (z < 0.05: the wall on edge 0)
  const top = (x0: number, x1: number) => {
    let hi = -Infinity;
    for (let i = 0; i < pos.count; i++) if (pos.getZ(i) < 0.05 && pos.getZ(i) > -0.5 && pos.getX(i) >= x0 && pos.getX(i) <= x1) hi = Math.max(hi, pos.getY(i));
    return hi;
  };
  assert.ok(top(0.05, 0.4) < 1.2, `start ${top(0.05, 0.4)}`);
  assert.ok(top(3.6, 3.95) > 2.2, `end ${top(3.6, 3.95)}`);
  // a window near the low end stays below the top
  const win = { ...opening("window", "r", 0, 0.8, 0.6), sill: 0.3, height: 1.5 };
  const geo = buildFloorGeometry({ ...floor, openings: [win] }, EXT, INT);
  // centred 0.8 m along the wall it starts at 0.5 m, where the top is 1.0 + 1.5 × 0.5 / 4 ≈ 1.19 m: it ends just below
  const info = geo.openings.find((o) => o.opening.id === win.id);
  assert.ok(info && info.top < 1.19 && info.top > 1.1, `window top ${info?.top}`);
});

test("where a tall wall meets a lower one, its top edge runs across the joint and comes down to the lower top (#417)", () => {
  // two rooms in a row, the right one with low walls (1.2 m) on its three free sides
  const low = { ...rect("b", 4, 0, 7, 3), wall_heights: [1.2, 1.2, 1.2, null] };
  const geo = buildFloorGeometry(floorWith([rect("a", 0, 0, 4, 3), low]), EXT, INT);
  const segs = segments(geo.lines);
  const H = newFloor("f", "Floor", 0).height;
  // the tall wall's free end above the outer joint at x = 4: a top edge across the wall thickness …
  const across = segs.filter((s) => atY(s, H) && Math.abs(s[0] - 4) < 1e-6 && Math.abs(s[3] - 4) < 1e-6 && Math.abs(Math.min(s[2], s[5]) + EXT) < 1e-6);
  assert.ok(across.length >= 1, "top edge across the joint");
  // … and a vertical edge from the low wall's top up to the tall wall's top on the outer face
  const step = segs.filter((s) => vertical(s) && Math.abs(s[0] - 4) < 1e-6 && Math.abs(s[2] + EXT) < 1e-6 && Math.min(s[1], s[4]) > 0.5);
  near(Math.max(...step.map((s) => Math.max(s[1], s[4]))), H);
  near(Math.min(...step.map((s) => Math.min(s[1], s[4]))), 1.2);
  // equal heights keep no extra lines at a joint
  const flat = segments(buildFloorGeometry(floorWith([rect("a", 0, 0, 4, 3), rect("b", 4, 0, 7, 3)]), EXT, INT).lines);
  assert.equal(flat.filter((s) => vertical(s) && Math.abs(s[0] - 4) < 1e-6 && Math.abs(s[2] + EXT) < 1e-6).length, 0);
});

test("a window across a transition without a wall cuts both outer walls, framed only at its own ends (#624)", () => {
  const cutLength = (g: BufferGeometry) => segments(g).filter((s) => atY(s, 1.15) && s[6] >= 16 && !vertical(s)).reduce((sum, s) => sum + length(s), 0);
  const a = rect("a", 0, 0, 4, 3);
  const b = { ...rect("b", 4, 0, 7, 3), wall_heights: [null, null, null, 0] };
  const plain = buildFloorGeometry(floorWith([a, b]), EXT, INT);
  // 1.2 m wide, centred 0.2 m before the transition at x = 4: 0.4 m of it lies in b's wall
  const win = buildFloorGeometry(floorWith([a, b], [opening("window", "a", 0, 3.8, 1.2)]), EXT, INT);
  near(cutLength(plain.lines) - cutLength(win.lines), 2 * 1.2 - 2 * EXT, 1e-6);
  // no jamb lines at the transition
  const segs = segments(win.lines);
  assert.ok(!segs.some((s) => vertical(s) && Math.abs(s[0] - 4) < 1e-6 && s[1] > 0.5 && s[4] > 0.5));
  // its far jambs stand in b's wall, 0.4 m past the transition
  const jambs = segs.filter((s) => vertical(s) && s[1] > 0.8 && s[4] > 0.8 && s[0] > 2 && s[0] < 6);
  near(Math.max(...jambs.map((s) => s[0])), 4.4, 1e-5);
  near(Math.min(...jambs.map((s) => s[0])), 3.2, 1e-5);
});

test("a flight starting from a raised landing still cuts the opening above (its mount height counts)", () => {
  const stair: Furniture = { id: "s", type: "stairs", x: 2, z: 1.5, rotation: 0, w: 1, d: 2, h: 2.2, variant: null, mount_y: 0.55 };
  const lower = floorWith([rect("a", 0, 0, 4, 3)], [], [stair]);
  const upper = { ...floorWith([rect("b", 0, 0, 4, 3)]), id: "u", elevation: 2.75 };
  assert.equal(stairHoles([lower, upper], upper).length, 1);
  stair.mount_y = null;
  assert.equal(stairHoles([lower, upper], upper).length, 0);
});

test("a loft ladder opens its hatch in the floor above", () => {
  // a 0.6 × 1.1 m hatch, turned 90°: it spans x 1.45 … 2.55, z 1.2 … 1.8
  const ladder: Furniture = { id: "l", type: "loft_ladder", x: 2, z: 1.5, rotation: 90, w: 0.6, d: 1.1, h: 2.5, variant: null };
  const lower = floorWith([rect("a", 0, 0, 4, 3)], [], [ladder]);
  const upper = { ...floorWith([rect("b", 0, 0, 4, 3)]), id: "u", elevation: 2.75 };
  const [hole] = stairHoleParts([lower, upper], upper);
  const xs = hole.map((p) => p[0]);
  const zs = hole.map((p) => p[1]);
  near(Math.min(...xs), 1.45, 1e-9);
  near(Math.max(...xs), 2.55, 1e-9);
  near(Math.min(...zs), 1.2, 1e-9);
  near(Math.max(...zs), 1.8, 1e-9);
});

test("a passage the whole length of a free wall leaves nothing standing at its ends (#1158)", () => {
  // a free wall 4 m long and 0.365 m thick, with a 2 m high passage over its full length
  const room = rect("r", 0, 0, 6, 6);
  const wall = { id: "fw", a: [1, 3] as Vec2, b: [5, 3] as Vec2, thickness: 0.365 };
  const pass: Opening = { ...opening("door", "r", 0, 2, 4), id: "p", wall: "fw", height: 2 };
  const floor = { ...floorWith([room], [pass]), walls: [wall] };
  const geo = buildFloorGeometry(floor, EXT, INT);
  const H = floor.height;
  // the wall's faces near its ends (x 1 and 5, z within the thickness): only the lintel above 2 m
  const pos = geo.walls.getAttribute("position");
  for (let i = 0; i < pos.count; i += 3) {
    const xs = [0, 1, 2].map((k) => pos.getX(i + k));
    const zs = [0, 1, 2].map((k) => pos.getZ(i + k));
    if (!zs.every((z) => Math.abs(z - 3) < 0.19) || !xs.every((x) => x > 0.9 && x < 5.1)) continue;
    // (the slab under the doorway stays below the floor, #290)
    if ([0, 1, 2].every((k) => pos.getY(i + k) <= 0)) continue;
    for (let k = 0; k < 3; k++) assert.ok(pos.getY(i + k) > 2 - 0.03, `wall face below the lintel at ${xs[k].toFixed(2)}, ${pos.getY(i + k).toFixed(2)}`);
  }
  // no lines in the passage at the wall's ends: no base or cut line across, no corner or jamb line below 2 m
  const segs = segments(geo.lines).filter((s) => [s[0], s[3]].every((x) => Math.abs(x - 1) < 1e-4 || Math.abs(x - 5) < 1e-4) && [s[2], s[5]].every((z) => Math.abs(z - 3) < 0.19));
  assert.ok(!segs.some((s) => Math.min(s[1], s[4]) < 2 - 0.03), "a line stands in the passage");
  // the lintel above keeps its corner lines up to the top
  assert.ok(segs.some((s) => vertical(s) && Math.abs(Math.max(s[1], s[4]) - H) < 1e-6), "the lintel's corner line");
  // no floor shadow across the passage at the wall's ends
  const sh = geo.shadow.getAttribute("position");
  for (let i = 0; i < sh.count; i++) assert.ok(!(Math.abs(sh.getZ(i) - 3) < 0.18 && sh.getX(i) > 1.01 && sh.getX(i) < 4.99), "a floor shadow in the passage");
});

test("a door across a transition leaves no plate across its doorway (#1158, #624)", () => {
  const a = rect("a", 0, 0, 4, 3);
  const b = { ...rect("b", 4, 0, 7, 3), wall_heights: [null, null, null, 0] };
  // a door 1 m wide from x = 3.3 to 4.3, across the transition at x = 4 in the front wall (z from -EXT to 0)
  const geo = buildFloorGeometry(floorWith([a, b], [opening("door", "a", 0, 3.8, 1)]), EXT, INT);
  const pos = geo.walls.getAttribute("position");
  for (let i = 0; i < pos.count; i += 3) {
    const v = [0, 1, 2].map((k) => [pos.getX(i + k), pos.getY(i + k), pos.getZ(i + k)]);
    const across = v.every((p) => Math.abs(p[0] - 4) < 1e-6 && p[2] < 1e-6) && Math.max(...v.map((p) => p[2])) - Math.min(...v.map((p) => p[2])) > 1e-6;
    assert.ok(!(across && Math.min(...v.map((p) => p[1])) < 1.9 && Math.max(...v.map((p) => p[1])) > 0.1), "a plate across the doorway at the transition");
  }
});

test("beside a window only the reveal is drawn: no wall face under the sill or over the lintel at its edge (#1182)", () => {
  // a room 6 × 4 m, a window in the front wall (z from -EXT to 0): centre 3 m, 1.2 m wide, sill 0.9 m, 1.3 m high
  const win: Opening = { ...opening("window", "a", 0, 3, 1.2), sill: 0.9, height: 1.3 };
  const geo = buildFloorGeometry(floorWith([rect("a", 0, 0, 6, 4)], [win]), EXT, INT);
  near(geo.openings[0].start[0], 2.4);
  const pos = geo.walls.getAttribute("position");
  let reveal = 0;
  for (let i = 0; i < pos.count; i += 3) {
    const v = [0, 1, 2].map((k) => [pos.getX(i + k), pos.getY(i + k), pos.getZ(i + k)]);
    // a face across the wall at the window's edge x = 2.4
    if (!v.every((p) => Math.abs(p[0] - 2.4) < 1e-6 && p[2] < 1e-6 && p[2] > -EXT - 1e-6)) continue;
    for (const p of v) assert.ok(p[1] > 0.9 - 1e-6 && p[1] < 2.2 + 1e-6, `wall face at the window's edge at y ${p[1].toFixed(3)}`);
    // the face's area in the y/z plane
    reveal += Math.abs((v[1][1] - v[0][1]) * (v[2][2] - v[0][2]) - (v[2][1] - v[0][1]) * (v[1][2] - v[0][2])) / 2;
  }
  // the reveal itself stays closed: 1.3 m high across the wall's thickness
  near(reveal, 1.3 * EXT, 1e-5);
});

test("a turned room's outer walls get buckets facing exactly their own way (#1189)", () => {
  // a 6 × 7 m room turned by 30° beside an axis-aligned one
  const c = Math.cos(Math.PI / 6);
  const s = Math.sin(Math.PI / 6);
  const turned: Room = { ...rect("g", 0, 0, 1, 1), points: ([[0, 0], [6, 0], [6, 7], [0, 7]] as Vec2[]).map(([x, z]) => [20 + x * c - z * s, x * s + z * c] as Vec2) };
  const geo = buildFloorGeometry(floorWith([rect("a", 0, 0, 4, 3), turned]), EXT, INT);
  const normals = geo.buckets.filter((b): b is Vec2 => !!b);
  assert.equal(normals.length, 8);
  for (const [x, z] of normals) {
    // every normal is a multiple of 30° (0°, 90° … for the house, 30°, 120° … for the turned room)
    const deg = ((((Math.atan2(z, x) * 180) / Math.PI) % 30) + 30) % 30;
    assert.ok(deg < 1e-6 || deg > 30 - 1e-6, `normal at ${(Math.atan2(z, x) * 180) / Math.PI}°`);
  }
});

test("more wall directions than buckets: the closest are merged, at most 16 buckets (#1189)", () => {
  const ring: Vec2[] = Array.from({ length: 24 }, (_, i) => [5 * Math.cos((i / 24) * 2 * Math.PI), 5 * Math.sin((i / 24) * 2 * Math.PI)]);
  const geo = buildFloorGeometry(floorWith([{ ...rect("r", 0, 0, 1, 1), points: ring }]), EXT, INT);
  assert.ok(geo.buckets.length <= 16);
  assert.equal(facingGroups([{ out: [1, 0], len: 2 }, { out: [Math.cos(0.01), Math.sin(0.01)], len: 2 }, { out: [0, 1], len: 1 }], 15).normals.length, 2);
  assert.equal(facingGroups(Array.from({ length: 24 }, (_, i) => ({ out: [Math.cos(i / 4), Math.sin(i / 4)] as Vec2, len: 1 })), 15).normals.length, 15);
});

test("a piece taller than the cut height is cut with the walls, unless it is set to stay whole", async () => {
  const { setPacks } = await import("../packs.ts");
  const tall = (extra: Partial<Furniture>): Furniture => ({ id: "t", type: "wardrobe", x: 2, z: 1.5, rotation: 0, w: 1, d: 0.6, h: 2.2, variant: null, ...extra });
  const folded = (f: Furniture) => {
    const g = buildFloorGeometry(floorWith([rect("a", 0, 0, 4, 3)], [], [f]), EXT, INT);
    const t = g.furnitureTris.find((x) => x.id === f.id)!;
    const fold = g.walls.getAttribute("fold");
    let n = 0;
    for (let v = t.start * 3; v < t.end * 3; v++) if (fold.getX(v) > 0) n++;
    return n;
  };
  assert.ok(folded(tall({})) > 0, "cut with the walls");
  assert.equal(folded(tall({ uncut: true })), 0, "whole");
  // a pack item the same way
  setPacks([{ id: "t", name: "T", items: [{ id: "tower", name: { en: "Tower" }, size: [1, 0.6, 2.2], parts: [{ shape: "box", x: 0, z: 0, w: 1, d: 0.6, y: 0, h: 2.2, color: "wood" }] }] } as never]);
  try {
    assert.ok(folded(tall({ type: "pack:t:tower" })) > 0, "pack cut");
    assert.equal(folded(tall({ type: "pack:t:tower", uncut: true })), 0, "pack whole");
  } finally {
    setPacks([]);
  }
});

test("a turned tread of a stretched pack stair opens the floor above inside the stair's box (NeonPlan 3D #1462)", () => {
  const item = { id: "w", name: { en: "W" }, size: [2.1, 2.12, 2.9], hole: true, parts: [{ shape: "box" as const, x: 0.2, z: 0.2, w: 0.58, d: 0.14, y: 0.3, h: 0.02, color: "wood", rot: 45 }] } as unknown as PackItem;
  const stair = (w: number, d: number) => ({ id: "s", type: "pack:w", x: 0, z: 0, w, d, h: 2.9, rotation: 0 }) as unknown as Furniture;
  const reach = (w: number, d: number): [number, number] => {
    const pts = packStairHole(stair(w, d), item).flat();
    return [Math.max(...pts.map((p) => Math.abs(p[0]))), Math.max(...pts.map((p) => Math.abs(p[1])))];
  };
  const [x0, z0] = reach(2.1, 2.12);
  const [x1, z1] = reach(2.54, 1.25);
  assert.ok(x1 <= 1.27 + 0.011 && z1 <= 0.625 + 0.011, `inside the box: ${x1}, ${z1}`);
  // stretched in x, squeezed in z, with the stair (turned as a rigid piece it stayed as wide as before in both)
  assert.ok(x1 > x0 * 1.1 && z1 < z0 * 0.7, `${x0},${z0} -> ${x1},${z1}`);
});

test("a resized stair's turned tread opens the floor above where the model draws it, inside its footprint (#1487)", () => {
  // a winder tread across the item at 45°: in the item's own 1 × 1 m it stays well inside the box
  const tread = { shape: "box" as const, x: 0, z: 0, w: 1, d: 0.2, y: 0, h: 0.05, rot: 45, color: "wood" };
  const item = { id: "w", name: { en: "W" }, size: [1, 1, 3], hole: true, parts: [tread] } as unknown as PackItem;
  // stretched to 3 m wide: turned in the stretched size it would reach far past the front and back
  const stair = { id: "s", type: "pack:w", x: 0, z: 0, w: 3, d: 1, h: 3, rotation: 0 } as unknown as Furniture;
  const [ring] = packStairHole(stair, item);
  for (const [x, z] of ring) {
    assert.ok(Math.abs(x) <= 1.5 + 0.02, `x ${x} stays in the footprint`);
    assert.ok(Math.abs(z) <= 0.5 + 0.02, `z ${z} stays in the footprint`);
  }
  // it still spans the stretched width, like the model's tread
  assert.ok(Math.max(...ring.map((p) => p[0])) > 1);
  // turned in its own size it keeps its depth (turned in the stretched size it would be cut off at 0.5 m)
  assert.ok(Math.max(...ring.map((p) => Math.abs(p[1]))) < 0.45);
  // at its own size the turn is unchanged
  const own = packStairHole({ ...stair, w: 1 }, item)[0];
  near(Math.max(...own.map((p) => p[1])), (0.5 + 0.01) * Math.SQRT1_2 + (0.1 + 0.01) * Math.SQRT1_2, 1e-9);
});

test("a winder's turned treads open the floor above as one outline inside the stair, without points and gaps (#1487)", () => {
  // three treads fanned around the back left corner of a 2 × 2 m stair, then a straight one along the right
  const tread = (rot: number) => ({ shape: "box" as const, x: -0.25, z: -0.25, w: 0.5, d: 0.08, y: 0, h: 0.05, rot, color: "wood" });
  const straight = { shape: "box" as const, x: 0.25, z: 0, w: 0.5, d: 0.2, y: 0, h: 0.05, color: "wood" };
  const item = { id: "w", name: { en: "W" }, size: [2, 2, 3], hole: true, parts: [tread(-20), tread(-45), tread(-70), straight] } as unknown as PackItem;
  const stair = { id: "s", type: "pack:w", x: 0, z: 0, w: 2, d: 2, h: 3, rotation: 0 } as unknown as Furniture;
  const inside = (p: Vec2, rings: Vec2[][]) => rings.some((ring) => pointInPolygon(p, ring));
  for (const f of [stair, { ...stair, rotation: 90 }, { ...stair, mirror: true }]) {
    const rings = packStairHole(f, item);
    // the fan is one outline, the straight tread its own
    assert.equal(rings.length, 2);
    const fan = rings[0];
    // between two treads, out at the edge of the fan: open, not a gap
    const between: Vec2 = [-0.5 + 0.48 * Math.cos((-32.5 * Math.PI) / 180), -0.5 + 0.48 * Math.sin((-32.5 * Math.PI) / 180)];
    const at = (p: Vec2): Vec2 => {
      const q: Vec2 = [f.mirror ? -p[0] : p[0], p[1]];
      const a = (f.rotation * Math.PI) / 180;
      return [q[0] * Math.cos(a) - q[1] * Math.sin(a), q[0] * Math.sin(a) + q[1] * Math.cos(a)];
    };
    assert.ok(inside(at(between), [fan]), "the gap between two winder treads is open");
    // no point of it sticks out of the stair
    for (const [x, z] of fan) assert.ok(Math.abs(x) <= 1 + 1e-9 && Math.abs(z) <= 1 + 1e-9, `${x}, ${z} inside the stair`);
    // the front left, where no tread is, keeps its floor
    assert.ok(!inside(at([-0.8, 0.8]), rings));
  }
});

test("a flat thing that hangs on a wall is marked as part of it, a cupboard and a device are not (#831)", async () => {
  const { setPacks } = await import("../packs.ts");
  const marks = (extra: Partial<Furniture>) => {
    const f: Furniture = { id: "t", type: "wardrobe", x: 2, z: 0.1, mount_y: 1, rotation: 0, w: 1, d: 0.05, h: 0.6, variant: null, ...extra } as Furniture;
    const g = buildFloorGeometry(floorWith([rect("a", 0, 0, 4, 3)], [], [f]), EXT, INT);
    const t = g.furnitureTris.find((x) => x.id === "t")!;
    const fold = g.walls.getAttribute("fold");
    const all = Array.from({ length: (t.end - t.start) * 3 }, (_, i) => fold.getX(t.start * 3 + i));
    assert.ok(all.length > 0);
    return [...new Set(all.map((v) => v - Math.floor(v)))];
  };
  assert.deepEqual(marks({}), [0.25], "every corner of it");
  assert.deepEqual(marks({ d: 0.4 }), [0], "a cupboard");
  assert.deepEqual(marks({ entity: "media_player.tv" }), [0], "a device");
  assert.deepEqual(marks({ mount_y: 0 }), [0], "it stands on the floor");
  setPacks([{ id: "t", name: "T", items: [{ id: "books", name: { en: "Books" }, size: [0.3, 0.15, 0.26], mount: "surface", parts: [{ shape: "box", x: 0, z: 0, w: 0.3, d: 0.15, y: 0, h: 0.26, color: "wood" }] }] } as never]);
  try {
    assert.deepEqual(marks({ type: "pack:t:books", w: 0.3, d: 0.15, h: 0.26 }), [0], "books on a low cabinet");
  } finally {
    setPacks([]);
  }
});
