// The ground of the open room (#831): which spots of the floor belong to it. A room is its outline and the walls that
// stand round it, each one in its own thickness and with square corners, and nothing beyond: so the picture of the room
// ends where its walls end, not at a round distance from it that cut the corners off and left stubs of the walls next door.
//
// Which of these walls hide the room is settled here as well, for a whole wall at once: a wall with the camera on its
// far side goes down to its kerb from end to end. Asked for each pixel by itself, a wall seen nearly edge-on was half
// there, with a slanted, ragged end in the middle of the room.
import type { Vec2 } from "../model.ts";
import type { Wall } from "../geometry/walls.ts";

/** One wall of the room: from `a` to `b` on the room's outline, `n` away from the room, `out` thick beyond the outline and `inn` within it. */
export interface RoomWall {
  a: Vec2;
  b: Vec2;
  n: Vec2;
  out: number;
  inn: number;
  /** How far it goes on past `a` and past `b` until the wall round the corner ends (less than nothing at an inner corner). */
  pastA: number;
  pastB: number;
  /** Its place in the floor's list of walls. */
  index: number;
}

export interface RoomGround {
  /** The room's outlines (a garden has several). */
  parts: readonly (readonly Vec2[])[];
  walls: readonly RoomWall[];
}

const near = (p: Vec2, q: Vec2) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 1e-3;

/** The walls of the room `id` among the walls of its floor; one that stands free in it is a thing of the room. */
export function wallsOf(id: string, walls: readonly Wall[]): RoomWall[] {
  const own = walls.flatMap((w, index): RoomWall[] => {
    const left = w.roomLeft === id;
    if (w.free || left === (w.roomRight === id)) return [];
    const dx = w.b[0] - w.a[0], dz = w.b[1] - w.a[1];
    const l = Math.hypot(dx, dz);
    if (l < 1e-6) return [];
    const k = left ? 1 / l : -1 / l;
    return [{ a: w.a, b: w.b, n: [dz * k, -dx * k], out: left ? w.right : w.left, inn: left ? w.left : w.right, pastA: 0, pastB: 0, index }];
  });
  // up to where the outer faces of two walls meet
  const past = (w: RoomWall, at: Vec2, away: Vec2): number => {
    for (const o of own) {
      if (o === w || !(near(o.a, at) || near(o.b, at))) continue;
      const side = away[0] * o.n[0] + away[1] * o.n[1];
      if (Math.abs(side) < 0.05) continue;
      const e = (o.out - w.out * (w.n[0] * o.n[0] + w.n[1] * o.n[1])) / side;
      const most = 1.5 * (w.out + o.out);
      return Math.min(most, Math.max(-most, e));
    }
    return 0;
  };
  for (const w of own) {
    const l = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]);
    const d: Vec2 = [(w.b[0] - w.a[0]) / l, (w.b[1] - w.a[1]) / l];
    w.pastA = past(w, w.a, [-d[0], -d[1]]);
    w.pastB = past(w, w.b, d);
  }
  return own;
}

/** Distance from a spot to a wall's outline from `n0` to `n1` across it and as far along as it goes; negative in it. `square`: its ends are straight across, else they are cut to the corner. */
function across(w: RoomWall, n0: number, n1: number, square: boolean, x: number, z: number): number {
  const dx = w.b[0] - w.a[0], dz = w.b[1] - w.a[1];
  const l = Math.hypot(dx, dz);
  const px = x - w.a[0], pz = z - w.a[1];
  const u = (px * dx + pz * dz) / l;
  const v = px * w.n[0] + pz * w.n[1];
  // cut to the corner: the end moves with the way across the wall
  const k = square ? 1 : w.out > 0 ? Math.min(1, Math.max(0, v / w.out)) : 0;
  // (on the room's side a little past the corner is the room or the next wall)
  const more = square ? 0 : Math.min(0.05, Math.max(0, -2 * v));
  const du = Math.max(-u - w.pastA * k, u - l - w.pastB * k) - more, dv = Math.max(n0 - v, v - n1);
  return du > 0 && dv > 0 ? Math.hypot(du, dv) : Math.max(du, dv);
}

/** Distance from a spot to the room's outline (metres), negative inside it. */
export function roomDistance(points: readonly Vec2[], x: number, z: number): number {
  let inside = false;
  let best = Infinity;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [ax, az] = points[j]!, [bx, bz] = points[i]!;
    if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) inside = !inside;
    const ex = bx - ax, ez = bz - az;
    const t = Math.min(1, Math.max(0, ((x - ax) * ex + (z - az) * ez) / Math.max(1e-9, ex * ex + ez * ez)));
    const dx = x - ax - ex * t, dz = z - az - ez * t;
    best = Math.min(best, dx * dx + dz * dz);
  }
  return Math.sqrt(best) * (inside ? -1 : 1);
}

/** Distance to a place of several parts (a garden's lawn and path). */
export const placeDistance = (parts: readonly (readonly Vec2[])[], x: number, z: number): number => Math.min(...parts.map((p) => roomDistance(p, x, z)));

const SEAM = 0.15;

/** How far a spot is from the room with its walls (metres; negative: it belongs to it). */
export function groundDistance(g: RoomGround, x: number, z: number): number {
  let d = placeDistance(g.parts, x, z);
  // well into the room, so that no seam runs along its outline: what stands against a wall is clear of the edge
  for (const w of g.walls) if (d > -SEAM) d = Math.min(d, across(w, -SEAM, w.out, false, x, z));
  return d;
}

/** How far a spot is from the walls in front of the room (`front`: one bit each); negative: it goes with one of them. */
export function frontDistance(g: RoomGround, front: number, x: number, z: number): number {
  let d = Infinity;
  // beyond its outer face all is outside anyway
  g.walls.forEach((w, i) => {
    if (front & (1 << i)) d = Math.min(d, across(w, -w.inn, w.out + 0.3, true, x, z));
  });
  return d;
}

/** How far beyond a wall's outer face the camera stands before the wall counts as in front, and how far back until it no longer does (metres). */
const COMES = 0.3;
const GOES = 0.1;

/** The walls the camera looks over from outside, one bit each. `had`: the ones before: a turn that ends on the edge does not flicker. */
export function frontWalls(g: RoomGround, x: number, z: number, had = 0): number {
  let bits = 0;
  g.walls.forEach((w, i) => {
    const v = (x - w.a[0]) * w.n[0] + (z - w.a[1]) * w.n[1] - w.out;
    if (i < 31 && v > (had & (1 << i) ? GOES : COMES)) bits |= 1 << i;
  });
  return bits;
}
