// Room outlines as sides on lines (#716): an outline traced from pixels becomes straight sides, sides of two rooms that
// face each other across a wall meet on the wall's middle, and the corners are where the lines cross. Because rooms
// share the line itself, neighbours cannot leave a sliver or overlap. Metres; y (z of the plan) grows downwards.

import type { Vec2 } from "../model.ts";
import { simplify } from "../import/geom.ts";

export interface Side {
  /** Unit normal pointing out of the room, and the line's place along it: n · p = d. */
  n: Vec2;
  d: number;
  /** From where to where the side runs along (−n[1], n[0]). */
  t0: number;
  t1: number;
  /** A room drawn already: its line never moves, others come to it. */
  fixed?: boolean;
}

const dot = (a: Vec2, b: Vec2) => a[0] * b[0] + a[1] * b[1];
const along = (n: Vec2): Vec2 => [-n[1], n[0]];
const length = (s: Side) => Math.abs(s.t1 - s.t0);

export function areaOf(pts: readonly Vec2[]): number {
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const q = pts[(i + 1) % pts.length];
    a += pts[i][0] * q[1] - q[0] * pts[i][1];
  }
  return a / 2;
}

function middle(values: { v: number; w: number }[]): number {
  values.sort((a, b) => a.v - b.v);
  const half = values.reduce((s, x) => s + x.w, 0) / 2;
  let n = 0;
  for (const x of values) {
    n += x.w;
    if (n >= half) return x.v;
  }
  return values[values.length - 1]?.v ?? 0;
}

/** Sides nearer to an axis than this (degrees) are meant straight. */
const STRAIGHT = 7;
/** Bumps and steps smaller than this are the drawing's, not the house's (a door leaf's stub, a pen's width). */
const STEP = 0.14;

/** The straight sides of a traced outline (clockwise as seen, as `outline` walks it). */
export function sidesOf(raw: readonly Vec2[], tol = 0.07): Side[] {
  const ring = simplify(raw, tol);
  const at = (p: Vec2) => raw.findIndex((q) => q[0] === p[0] && q[1] === p[1]);
  let out: Side[] = [];
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i];
    const b = ring[(i + 1) % ring.length];
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
    const len = Math.hypot(dx, dy);
    if (len < 1e-9) continue;
    const off = (Math.atan2(Math.min(Math.abs(dx), Math.abs(dy)), Math.max(Math.abs(dx), Math.abs(dy))) * 180) / Math.PI;
    const straight = off < STRAIGHT || (len < 0.4 && off < 25);
    // walking clockwise (y down) the room lies on the right, its outside on the left: (dy, −dx)
    let n: Vec2 = [dy / len, -dx / len];
    let d = dot(n, a);
    const from = at(a);
    const to = at(b);
    if (straight) {
      n = Math.abs(dx) > Math.abs(dy) ? [0, -Math.sign(dx)] : [Math.sign(dy), 0];
      // the line most of the traced edge lies on, not its two ends
      const axis = n[0] ? 0 : 1;
      const values: { v: number; w: number }[] = [];
      for (let k = from; k !== to; k = (k + 1) % raw.length) {
        const p = raw[k];
        const q = raw[(k + 1) % raw.length];
        if (Math.abs(q[axis] - p[axis]) < 1e-9) values.push({ v: p[axis], w: Math.abs(q[1 - axis] - p[1 - axis]) });
      }
      d = n[axis] * (values.length ? middle(values) : (a[axis] + b[axis]) / 2);
    } else {
      // a slanted wall: through the middles of the traced steps
      const mids: Vec2[] = [];
      for (let k = from; k !== to; k = (k + 1) % raw.length) {
        const q = raw[(k + 1) % raw.length];
        mids.push([(raw[k][0] + q[0]) / 2, (raw[k][1] + q[1]) / 2]);
      }
      if (mids.length > 3) d = mids.reduce((s, p) => s + dot(n, p), 0) / mids.length;
    }
    const u = along(n);
    out.push({ n, d, t0: dot(u, a), t1: dot(u, b) });
  }
  out = tidy(out);
  return out;
}

const parallel = (a: Side, b: Side) => a.n[0] * b.n[0] + a.n[1] * b.n[1] > 0.995;
const against = (a: Side, b: Side) => a.n[0] * b.n[0] + a.n[1] * b.n[1] < -0.995;

/** Small steps and bumps taken out, two sides on one line made one. */
export function tidy(input: readonly Side[], step = STEP): Side[] {
  const out = input.map((s) => ({ ...s }));
  for (let guard = 0; guard < 500 && out.length > 3; guard++) {
    const n = out.length;
    // two sides in a row on (nearly) the same line
    let i = out.findIndex((s, k) => parallel(s, out[(k + 1) % n]) && Math.abs(s.d - out[(k + 1) % n].d) < step);
    if (i >= 0) {
      const [a, b] = [out[i], out[(i + 1) % n]];
      const long = length(a) >= length(b) ? a : b;
      const joined = { ...long, t0: a.t0, t1: b.t1 };
      out[i] = joined;
      out.splice((i + 1) % n, 1);
      continue;
    }
    // the shortest side, when it is only a step
    i = -1;
    for (let k = 0; k < n; k++) if (reach(out, k) < step && (i < 0 || reach(out, k) < reach(out, i))) i = k;
    if (i < 0) break;
    const before = out[(i + n - 1) % n];
    const after = out[(i + 1) % n];
    if (parallel(before, after)) {
      // a step: the shorter of the two goes onto the longer one's line, where all pieces of the line count (a window's
      // niche can be longer than the wall on either side of it, not than both)
      const line = (s: Side) => out.reduce((sum, q) => sum + (Math.abs(q.d - s.d) < 0.03 && parallel(q, s) ? length(q) : 0), 0);
      if (line(before) >= line(after)) after.d = before.d;
      else before.d = after.d;
    } else if (against(before, after)) {
      // the narrow end of a slit or a spike: all three go, what is left meets
      if (n < 7) break;
      const alike = Math.abs(reach(out, (i + n - 1) % n) - reach(out, (i + 1) % n)) < step;
      const gone = new Set(alike ? [out[i], before, after] : [out[i], length(before) < length(after) ? before : after]);
      for (const g of gone) out.splice(out.indexOf(g), 1);
      continue;
    }
    out.splice(i, 1);
  }
  return out;
}

/** How long a side is once it ends where its neighbours' lines cross it. */
function reach(sides: readonly Side[], i: number): number {
  const n = sides.length;
  const s = sides[i];
  const p = cross(sides[(i + n - 1) % n], s);
  const q = cross(s, sides[(i + 1) % n]);
  return p && q ? Math.hypot(q[0] - p[0], q[1] - p[1]) : length(s);
}

function cross(a: Side, b: Side): Vec2 | null {
  const det = a.n[0] * b.n[1] - a.n[1] * b.n[0];
  if (Math.abs(det) < 0.05) return null;
  return [(a.d * b.n[1] - b.d * a.n[1]) / det, (a.n[0] * b.d - b.n[0] * a.d) / det];
}

/** The corners of a room: where its sides' lines cross. Null when the sides close no sound outline. */
export function cornersOf(sides: readonly Side[]): Vec2[] | null {
  const n = sides.length;
  if (n < 3) return null;
  const pts: Vec2[] = [];
  for (let i = 0; i < n; i++) {
    const a = sides[(i + n - 1) % n];
    const b = sides[i];
    const p = cross(a, b);
    if (p) pts.push(p);
    // two sides nearly the same way: the traced corner between them
    else {
      const u = along(b.n);
      pts.push([b.n[0] * b.d + u[0] * b.t0, b.n[1] * b.d + u[1] * b.t0]);
    }
  }
  const out = pts.filter((p, i) => Math.hypot(p[0] - pts[(i + 1) % n][0], p[1] - pts[(i + 1) % n][1]) > 0.004);
  if (out.length < 3 || crossesItself(out)) return null;
  return out;
}

export function crossesItself(pts: readonly Vec2[]): boolean {
  const n = pts.length;
  const side = (a: Vec2, b: Vec2, c: Vec2) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  for (let i = 0; i < n; i++)
    for (let j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) continue;
      const [a, b, c, d] = [pts[i], pts[(i + 1) % n], pts[j], pts[(j + 1) % n]];
      if (side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0) return true;
    }
  return false;
}

/** The sides of a room already in the plan: they never move. */
export function fixedSides(points: readonly Vec2[]): Side[] {
  const pts = areaOf(points) >= 0 ? points : [...points].reverse();
  return pts.map((a, i) => {
    const b = pts[(i + 1) % pts.length];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const n: Vec2 = [(b[1] - a[1]) / len, -(b[0] - a[0]) / len];
    const u = along(n);
    return { n, d: dot(n, a), t0: dot(u, a), t1: dot(u, b), fixed: true };
  });
}

/** Two sides of one group on opposite sides of a wall may differ by this much on one side of it (a door frame, a pen's width). */
const SPREAD = 0.1;
/** Sides of rooms next to each other that lie on one line of the house, a little apart in the picture. */
const ALIGN = 0.05;

/**
 * Sides that face each other across a wall of at most `wall` metres come onto one line in the wall's middle, as the
 * plan stores rooms (docs: outer walls grow outwards from the outline, inner walls stand on the shared line), and sides
 * that go on from one room to the next come onto one line too. Changes the sides; returns the walls' thicknesses.
 */
export function joinSides(rooms: readonly Side[][], wall: number): { thick: number; length: number }[] {
  interface Member {
    s: Side;
    room: number;
    /** The line seen from a fixed direction, and on which side of it the room's outside is. */
    d: number;
    out: 1 | -1;
    lo: number;
    hi: number;
  }
  const all: Member[] = rooms.flatMap((r, room) =>
    r.map((s) => {
      const flip = s.n[0] < -1e-9 || (Math.abs(s.n[0]) <= 1e-9 && s.n[1] < 0);
      const lo = Math.min(s.t0, s.t1);
      const hi = Math.max(s.t0, s.t1);
      return { s, room, d: flip ? -s.d : s.d, out: flip ? -1 : 1, lo: flip ? -hi : lo, hi: flip ? -lo : hi };
    }),
  );
  const pairs: { i: number; j: number; gap: number; over: number; facing: boolean }[] = [];
  for (let i = 0; i < all.length; i++)
    for (let j = i + 1; j < all.length; j++) {
      const [a, b] = [all[i], all[j]];
      if (Math.abs(a.s.n[0] * b.s.n[1] - a.s.n[1] * b.s.n[0]) > 0.05) continue;
      const over = Math.min(a.hi, b.hi) - Math.max(a.lo, b.lo);
      if (a.out !== b.out) {
        const gap = (b.d - a.d) * a.out;
        if (a.room !== b.room && gap > -0.06 && gap <= wall && over >= 0.2) pairs.push({ i, j, gap: Math.abs(gap), over, facing: true });
      } else if (Math.abs(a.d - b.d) <= ALIGN && over > -wall - 0.1) pairs.push({ i, j, gap: Math.abs(a.d - b.d), over, facing: false });
    }
  // the nearest first, so a chimney breast or a recess does not pull a whole wall to it
  pairs.sort((a, b) => Number(b.facing) - Number(a.facing) || a.gap - b.gap);
  const parent = all.map((_, i) => i);
  const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  const groups = new Map<number, number[]>(all.map((_, i) => [i, [i]]));
  const spread = (list: number[], out: number) => {
    const ds = list.filter((i) => all[i].out === out && !all[i].s.fixed).map((i) => all[i].d);
    return ds.length ? Math.max(...ds) - Math.min(...ds) : 0;
  };
  const thick: { thick: number; length: number }[] = [];
  for (const p of pairs) {
    const [a, b] = [find(p.i), find(p.j)];
    if (a !== b) {
      const list = [...groups.get(a)!, ...groups.get(b)!];
      if (spread(list, 1) > SPREAD || spread(list, -1) > SPREAD) continue;
      // two lines of rooms that stand already are never made one
      const kept = list.filter((i) => all[i].s.fixed).map((i) => all[i].d);
      if (kept.length && Math.max(...kept) - Math.min(...kept) > 0.02) continue;
      parent[a] = b;
      groups.set(b, list);
      groups.delete(a);
    }
    if (p.facing && !all[p.i].s.fixed && !all[p.j].s.fixed) thick.push({ thick: p.gap, length: p.over });
  }
  const mean = (list: Member[]) => list.reduce((s, m) => s + m.d * (m.hi - m.lo + 1e-6), 0) / list.reduce((s, m) => s + m.hi - m.lo + 1e-6, 0);
  for (const list of groups.values()) {
    if (list.length < 2) continue;
    const members = list.map((i) => all[i]);
    const fixed = members.find((m) => m.s.fixed);
    const [one, two] = [members.filter((m) => m.out === 1), members.filter((m) => m.out === -1)];
    const d = fixed ? fixed.d : one.length && two.length ? (mean(one) + mean(two)) / 2 : mean(members);
    // one direction for all: the fixed side's, or that of an exactly straight side, or the longest one's
    const lead = fixed ?? members.find((m) => m.s.n[0] === 0 || m.s.n[1] === 0) ?? members.reduce((a, b) => (b.hi - b.lo > a.hi - a.lo ? b : a));
    for (const m of members) {
      if (m.s.fixed) continue;
      m.s.n = m.out === lead.out ? [lead.s.n[0], lead.s.n[1]] : [-lead.s.n[0], -lead.s.n[1]];
      m.s.d = m.out * d;
    }
  }
  return thick;
}

export function insideOf([x, y]: Vec2, pts: readonly Vec2[]): boolean {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [a, b] = [pts[i], pts[j]];
    if (a[1] > y !== b[1] > y && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) inside = !inside;
  }
  return inside;
}

/** How much of room `a` lies inside room `b` (0..1), looked at on a grid of points. */
export function shareInside(a: readonly Vec2[], b: readonly Vec2[], grid = 24): number {
  const xs = a.map((p) => p[0]);
  const ys = a.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  let n = 0;
  let hit = 0;
  for (let i = 0; i < grid; i++)
    for (let j = 0; j < grid; j++) {
      const p: Vec2 = [x0 + ((i + 0.5) / grid) * (x1 - x0), y0 + ((j + 0.5) / grid) * (y1 - y0)];
      if (!insideOf(p, a)) continue;
      n++;
      if (insideOf(p, b)) hit++;
    }
  return n ? hit / n : 0;
}
