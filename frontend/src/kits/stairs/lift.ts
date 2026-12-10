// The stair kit's stairlift (#607, #613): a rail along the chosen side of the stair, over the nosings, from a short
// overrun in front of the first riser up every flight and round every turn (a curve round winders and round the newel,
// a bend at the outer corner of a landing) to a short overrun at the top, and a carriage parked at the foot with its
// seat folded. The carriage is a live part of kind "travel": along a straight `run` on a straight stair (as #607 drew
// it), along a `path` of the rail's points with their headings on any other, so its seat stays level and turns with
// the rail. Pure maths and recipe parts; build.ts calls it.

import { RecipeBuilder, type P2, type PartLook } from "../recipe.ts";
import type { Flight, StairLayout, Turn, Turtle } from "./layout.ts";
import type { StairParams } from "./params.ts";

/** The stairlift's slot: where the carriage is, a position % or on/off (at the top), as the pack's stairlift. */
export const STAIRLIFT_SLOT = "position";
export const STAIRLIFT_DOMAINS = ["sensor", "number", "input_number", "cover", "binary_sensor", "input_boolean", "switch"] as const;

/** The shapes a stairlift goes on: every stair with flights (not a spiral, a space saver or floating treads). */
export const STAIRLIFT_SHAPES: readonly string[] = ["straight", "landing", "l", "u", "foot"];

const LIFT_CASE: PartLook = { color: "#e8e6e0", edges: "faint" };
const LIFT_DARK: PartLook = { color: "#2d3136" };
const LIFT_SEAT: PartLook = { color: "fabric" };
const RAIL_LOOK: PartLook = { color: "#d9dcd8", edges: "faint" };

/** The rail's height over the nosing line (m) and its section. */
const LIFT_Y = 0.16;
const RAIL_W = 0.075;
const RAIL_T = 0.11;
/** How far the rail runs on in front of the first riser and past the top nosing (m), and how much it rises there. */
const OVER_FOOT = 0.35;
const OVER_TOP = 0.12;
/** The bend of the rail round the outer corner of a landing (m). */
const LANDING_BEND = 0.25;
/** Where the carriage parks: this far along the rail from its foot, and this far short of its top end (m). */
const PARK_FOOT = 0.18;
const PARK_TOP = 0.19;

const add = (a: P2, b: P2, k = 1): P2 => [a[0] + b[0] * k, a[1] + b[1] * k];
const sub = (a: P2, b: P2): P2 => [a[0] - b[0], a[1] - b[1]];
const dot = (a: P2, b: P2): number => a[0] * b[0] + a[1] * b[1];
const len = (a: P2): number => Math.hypot(a[0], a[1]);
const unit = (a: P2): P2 => {
  const l = len(a) || 1;
  return [a[0] / l, a[1] / l];
};

/** A point of the rail: in plan, its height, the way it heads (plan unit vector) and how far along it is in plan. */
export interface RailPoint {
  p: P2;
  y: number;
  dir: P2;
  s: number;
}

/** The rail: its points foot to top, the plan length, where the carriage parks at either end (`s`) and its offset in. */
export interface Rail {
  pts: RailPoint[];
  length: number;
  park: [number, number];
  /** How far in from the stair's edge it runs (m). */
  inset: number;
}

/** A node of the rail before its corners are rounded: a known height (`y`, a flight's end) or a corner (`r`, its bend). */
interface Node {
  p: P2;
  y?: number;
  r?: number;
}

/** The heading of a plan direction in degrees, counter-clockwise seen from above, 0 climbing the first flight (-z). */
export function headingOf(d: P2): number {
  return (Math.atan2(-d[0], -d[1]) * 180) / Math.PI || 0;
}

/**
 * The rail of a stair's stairlift on `side` (the climber's left or right): the flights and turns in the order they are
 * climbed, each flight on its pitch line, each turn rounded (a curve about the newel on the inside, about the turn's
 * corner round winders on the outside, a bend at a landing's outer corner) and rising evenly from one flight to the
 * next. Null for a stair without flights (a spiral).
 */
export function stairliftRail(p: Pick<StairParams, "shape" | "width" | "landing">, L: StairLayout, side: "left" | "right"): Rail | null {
  if (!STAIRLIFT_SHAPES.includes(p.shape) || (!L.flights.length && !L.turns.length)) return null;
  const W = p.width;
  const inset = p.shape === "straight" ? 0.07 : 0.1;
  const across = side === "left" ? inset : W - inset;
  const on = (t: Turtle): P2 => add(t.at, t.right, across);
  const R = L.riser;
  // the pieces as climbed: flights and turns by their first step
  const pieces: ({ f: Flight } | { t: Turn })[] = [...L.flights.map((f) => ({ f, at: f.first })), ...L.turns.map((t) => ({ t, at: t.first }))]
    .sort((a, b) => a.at - b.at)
    .map((x) => ("f" in x ? { f: x.f } : { t: x.t }));
  const nodes: Node[] = [];
  const push = (n: Node) => {
    const last = nodes[nodes.length - 1];
    if (last && len(sub(n.p, last.p)) < 1e-6) {
      if (n.y !== undefined) last.y = n.y;
      return;
    }
    nodes.push(n);
  };
  let firstDir: P2 | null = null;
  let slope = R / 0.25;
  let lastDir: P2 = [0, -1];
  for (const piece of pieces) {
    if ("f" in piece) {
      const f = piece.f;
      const a = add(f.start, f.right, across);
      if (!firstDir && f.count > 0) slope = f.rise / f.going;
      firstDir ??= f.dir;
      push({ p: a, y: f.base + f.rise + LIFT_Y });
      push({ p: add(a, f.dir, f.count * f.going), y: f.base + f.rise * (f.count + 1) + LIFT_Y });
      lastDir = f.dir;
      continue;
    }
    const t = piece.t;
    const n = t.kind === "winders" ? 3 : 1;
    const E = on(t.enter);
    const X = on(t.leave);
    firstDir ??= t.enter.dir;
    push({ p: E, y: L.steps[t.first].top + LIFT_Y });
    const inside = t.side === side;
    if (t.kind === "quarter" || t.kind === "winders") {
      const d = inside ? inset : W - inset;
      push({ p: add(E, t.enter.dir, d), r: inside ? inset : t.kind === "winders" ? W - inset : Math.min(LANDING_BEND, W - inset) });
    } else if (t.kind === "half") {
      const depth = len(sub(t.ring[3], t.ring[0])) || W;
      const d = inside ? inset : depth - inset;
      const r = inside ? inset : Math.min(LANDING_BEND, depth - inset);
      push({ p: add(E, t.enter.dir, d), r });
      push({ p: add(X, t.enter.dir, d), r });
    }
    push({ p: X, y: L.steps[t.first + n - 1].top + R + LIFT_Y });
    lastDir = t.leave.dir;
  }
  if (nodes.length < 2 || !firstDir) return null;
  // the overruns: in front of the first riser (down the pitch, not below the floor) and past the top nosing
  const foot = nodes[0];
  nodes.unshift({ p: add(foot.p, firstDir, -OVER_FOOT), y: Math.max(0.06, (foot.y ?? LIFT_Y) - OVER_FOOT * slope) });
  const top = nodes[nodes.length - 1];
  nodes.push({ p: add(top.p, lastDir, OVER_TOP), y: (top.y ?? 0) + 0.02 });
  const pts = roundCorners(nodes);
  const length = pts[pts.length - 1].s;
  return { pts, length, park: [PARK_FOOT, Math.max(PARK_FOOT + 0.1, length - PARK_TOP)], inset };
}

/**
 * The rail's points with every corner node replaced by an arc of its bend (tangent to both its straights, the bend
 * cut down where a straight is too short), the heights of the corners' stretches rising evenly by plan length between
 * the known heights either side.
 */
function roundCorners(nodes: Node[]): RailPoint[] {
  const out: { p: P2; y?: number; dir: P2 }[] = [];
  const dirAt = (i: number): P2 => unit(sub(nodes[Math.min(nodes.length - 1, i + 1)].p, nodes[Math.max(0, i)].p));
  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i];
    const prev = nodes[i - 1];
    const next = nodes[i + 1];
    if (n.r === undefined || !prev || !next) {
      out.push({ p: n.p, ...(n.y !== undefined ? { y: n.y } : {}), dir: next ? dirAt(i) : dirAt(i - 1) });
      continue;
    }
    const u = unit(sub(n.p, prev.p));
    const v = unit(sub(next.p, n.p));
    const turn = Math.acos(Math.max(-1, Math.min(1, dot(u, v))));
    if (turn < 1e-4) continue;
    // the tangent length, kept within the straights either side (half of one shared with another corner)
    const room = (a: Node, c: Node) => len(sub(c.p, a.p)) * (a.r !== undefined && c.r !== undefined ? 0.5 : 1);
    const tan = Math.min(n.r * Math.tan(turn / 2), room(prev, n), room(n, next));
    const r = tan / Math.tan(turn / 2);
    const t0 = add(n.p, u, -tan);
    // the centre: from the first tangent point square to u, towards the way it turns
    const cross = u[0] * v[1] - u[1] * v[0];
    const nrm: P2 = cross > 0 ? [-u[1], u[0]] : [u[1], -u[0]];
    const c = add(t0, nrm, r);
    const a0 = Math.atan2(t0[1] - c[1], t0[0] - c[0]);
    const sweep = cross > 0 ? turn : -turn;
    const steps = Math.max(2, Math.ceil(turn / (Math.PI / 12)));
    for (let k = 0; k <= steps; k++) {
      const a = a0 + (sweep * k) / steps;
      const q: P2 = [c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)];
      // the tangent there: square to the radius, the way it turns
      const tdir: P2 = cross > 0 ? [-Math.sin(a), Math.cos(a)] : [Math.sin(a), -Math.cos(a)];
      out.push({ p: q, dir: tdir });
    }
  }
  // drop points on top of one another (a tangent point on a flight's end): the known height wins
  const pts: { p: P2; y?: number; dir: P2 }[] = [];
  for (const q of out) {
    const last = pts[pts.length - 1];
    if (last && len(sub(q.p, last.p)) < 1e-6) {
      if (q.y !== undefined) last.y = q.y;
      last.dir = q.dir;
      continue;
    }
    pts.push({ ...q });
  }
  const s: number[] = [0];
  for (let i = 1; i < pts.length; i++) s.push(s[i - 1] + len(sub(pts[i].p, pts[i - 1].p)));
  // heights between known ones: evenly by plan length
  const known = pts.map((q, i) => (q.y !== undefined ? i : -1)).filter((i) => i >= 0);
  return pts.map((q, i) => {
    let y = q.y;
    if (y === undefined) {
      const a = [...known].reverse().find((k) => k < i) ?? known[0];
      const b = known.find((k) => k > i) ?? known[known.length - 1];
      const span = s[b] - s[a];
      y = span > 1e-9 ? pts[a].y! + ((pts[b].y! - pts[a].y!) * (s[i] - s[a])) / span : pts[a].y!;
    }
    return { p: q.p, y, dir: q.dir, s: s[i] };
  });
}

/** The rail's point at a plan distance `s` along it (between its points, straight). */
export function railAt(rail: Rail, s: number): RailPoint {
  const pts = rail.pts;
  if (s <= 0) return pts[0];
  for (let i = 1; i < pts.length; i++) {
    if (pts[i].s >= s) {
      const [a, b] = [pts[i - 1], pts[i]];
      const k = b.s - a.s > 1e-9 ? (s - a.s) / (b.s - a.s) : 0;
      const dir = k < 0.5 ? a.dir : b.dir;
      return { p: [a.p[0] + (b.p[0] - a.p[0]) * k, a.p[1] + (b.p[1] - a.p[1]) * k], y: a.y + (b.y - a.y) * k, dir, s };
    }
  }
  return pts[pts.length - 1];
}

/** The carriage's way: the rail's points from where it parks at the foot to where it parks at the top, with headings. */
export function carriagePath(rail: Rail): [number, number, number, number][] {
  const [s0, s1] = rail.park;
  const inner = rail.pts.filter((q) => q.s > s0 + 1e-4 && q.s < s1 - 1e-4);
  const pts = [railAt(rail, s0), ...inner, railAt(rail, s1)];
  // headings unwound, so a U stair's half turn is 180 degrees, not a jump back
  let last = headingOf(pts[0].dir);
  return pts.map((q) => {
    let h = headingOf(q.dir);
    while (h - last > 180) h -= 360;
    while (h - last < -180) h += 360;
    last = h;
    return [q.p[0], q.y, q.p[1], Math.round(h * 10) / 10];
  });
}

/**
 * The stairlift's parts: the rail (short bars along its points, on posts) and the carriage parked at its foot (case,
 * seat, backrest, arms and footrest), the carriage travelling the rail with the slot's position. False when the stair
 * cannot carry one.
 */
export function stairliftParts(b: RecipeBuilder, p: StairParams, L: StairLayout): boolean {
  if (p.stairlift === "none") return false;
  const rail = stairliftRail(p, L, p.stairlift);
  if (!rail) return false;
  const bar = (a: RailPoint, c: RailPoint) => b.bar([a.p[0], a.y + 0.055, a.p[1]], [c.p[0], c.y + 0.055, c.p[1]], RAIL_W, RAIL_T, RAIL_LOOK);
  // the rail: one bar per straight stretch (points in line merged), short ones round the bends
  let from = rail.pts[0];
  for (let i = 1; i < rail.pts.length; i++) {
    const q = rail.pts[i];
    const next = rail.pts[i + 1];
    const straight = next && dot(q.dir, from.dir) > 0.9999 && dot(next.dir, q.dir) > 0.9999 && Math.abs((next.y - q.y) / Math.max(1e-6, next.s - q.s) - (q.y - from.y) / Math.max(1e-6, q.s - from.s)) < 1e-4;
    if (straight) continue;
    bar(from, q);
    from = q;
  }
  // its posts: at the foot, half way up each flight of two treads or more, at each landing and near the top
  const posts: { s: number; floor: number }[] = [{ s: 0.1, floor: 0 }];
  for (const f of L.flights) {
    if (f.count < 2) continue;
    const u = (f.count * f.going) / 2;
    const at = add(add(f.start, f.right, p.stairlift === "left" ? rail.inset : p.width - rail.inset), f.dir, u);
    const near = nearestS(rail, at);
    posts.push({ s: near, floor: f.base + (Math.floor(u / f.going) + 1) * f.rise });
  }
  for (const t of L.turns) {
    if (t.kind === "winders") continue;
    const centre = t.ring.reduce<P2>((m, q) => [m[0] + q[0] / t.ring.length, m[1] + q[1] / t.ring.length], [0, 0]);
    posts.push({ s: nearestS(rail, centre), floor: t.top });
  }
  for (const { s, floor } of posts) {
    const q = railAt(rail, s);
    if (q.y - floor > 0.05) b.post(q.p, 0.035, 0.035, floor, q.y, LIFT_DARK);
  }
  // the carriage parked at the foot, heading up the first flight (-z), as the pack item: `u` along the rail from where
  // it parks, `a` across from the stair's edge (the rail at 0.07 m on a straight stair) into the stair
  const park = railAt(rail, rail.park[0]);
  const fwd = park.dir;
  const right: P2 = [-fwd[1], fwd[0]];
  const into: P2 = p.stairlift === "left" ? right : [-right[0], -right[1]];
  const at = (u: number, a: number): P2 => add(add(park.p, fwd, u), into, a - 0.07);
  const yo = park.y - 0.224;
  const straight = p.shape === "straight";
  const top = railAt(rail, rail.park[1]);
  const car: PartLook["bind"] = straight
    ? { slot: STAIRLIFT_SLOT, kind: "travel", run: [top.p[0] - park.p[0], top.y - park.y, top.p[1] - park.p[1]] }
    : { slot: STAIRLIFT_SLOT, kind: "travel", path: carriagePath(rail) };
  // the item's x edge on the rail side: the seat, arms and footrest fold up about it
  const hinge = at(0, 0)[0] < at(0, 1)[0] ? "left" : "right";
  const fold = (deg: number): PartLook["bind"] => ({ ...car!, fold: deg, hinge });
  const box = (u0: number, u1: number, a0: number, a1: number, y0: number, y1: number, look: PartLook) => {
    const [x0, z0] = at(u0, a0);
    const [x1, z1] = at(u1, a1);
    b.box(x0, x1, y0, y1, z0, z1, look);
  };
  box(-0.17, 0.17, 0.01, 0.22, yo + 0.2, yo + 0.5, { ...LIFT_CASE, bind: car });
  box(-0.15, 0.15, 0.2, 0.36, yo + 0.48, yo + 0.52, { ...LIFT_DARK, bind: car });
  box(-0.15, 0.15, 0.185, 0.21, yo + 0.47, yo + 0.98, { ...LIFT_DARK, bind: car });
  box(-0.21, 0.21, 0.2, 0.3, yo + 0.54, yo + 1.08, { ...LIFT_SEAT, bind: car });
  box(-0.19, 0.19, 0.3, 0.69, yo + 0.52, yo + 0.54, { ...LIFT_DARK, bind: fold(85) });
  box(-0.21, 0.21, 0.3, 0.71, yo + 0.54, yo + 0.62, { ...LIFT_SEAT, bind: fold(85) });
  for (const s of [-1, 1]) box(s * 0.245 - 0.03, s * 0.245 + 0.03, 0.3, 0.62, yo + 0.78, yo + 0.835, { ...LIFT_DARK, bind: fold(88) });
  box(-0.15, 0.15, 0.25, 0.49, yo + 0.2, yo + 0.23, { ...LIFT_DARK, bind: fold(80) });
  return true;
}

/** The plan distance along the rail of its point nearest to `q`. */
function nearestS(rail: Rail, q: P2): number {
  let best = 0;
  let bestD = Infinity;
  for (let i = 1; i < rail.pts.length; i++) {
    const [a, c] = [rail.pts[i - 1], rail.pts[i]];
    const ab = sub(c.p, a.p);
    const l2 = dot(ab, ab);
    const k = l2 > 1e-12 ? Math.max(0, Math.min(1, dot(sub(q, a.p), ab) / l2)) : 0;
    const d = len(sub(add(a.p, ab, k), q));
    if (d < bestD) {
      bestD = d;
      best = a.s + (c.s - a.s) * k;
    }
  }
  return best;
}
