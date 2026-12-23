// Where a walk puts one, and which way one looks from there: at its start and after a change of floors without a stair
// (#769). On free floor, and into the room: not with the nose at a wall, a wardrobe or a lamp shade. Plain maths, no 3D.
import { pointInPolygon, type Furniture, type Room, type Vec2 } from "../model.ts";
import { mountBase } from "../packs.ts";
import { itemOf } from "../pet-place.ts";
import { stairSpot, type Line } from "./walk-stairs.ts";
import type { FloorMap, Obstacle } from "./walk.ts";

/** The body's size, how fine one looks for a place, and how far from the place asked for (m). */
const BODY = 0.25;
const GRID = 0.3;
const NEAR = 2;
/** The free view one wants, and how far a view counts (m). */
const VIEW = 1.5;
const FAR = 6;
/** What fills the picture at eye height: furniture that reaches into this band (m). */
const EYES: readonly [number, number] = [1, 2];
/** In how many directions one looks round. */
const WAYS = 24;

export interface Place {
  p: Vec2;
  yaw: number;
}

const box = (f: Furniture): Obstacle => {
  const a = (f.rotation * Math.PI) / 180;
  return { c: [f.x, f.z], u: [Math.cos(a), Math.sin(a)], hw: f.w / 2, hd: f.d / 2 };
};

/** What stands in the way of the eye (walls and tall furniture), and the furniture one would stand in. */
function boxes(map: FloorMap): { eye: Obstacle[]; body: Obstacle[] } {
  const { floor } = map;
  const eye: Obstacle[] = map.solids.map(({ a, u, len, left, right }) => {
    const over = (left - right) / 2;
    return { c: [a[0] + (u[0] * len) / 2 - u[1] * over, a[1] + (u[1] * len) / 2 + u[0] * over], u, hw: len / 2, hd: (left + right) / 2 };
  });
  const body: Obstacle[] = [];
  for (const f of floor.furniture) {
    const item = itemOf(f.type);
    if (/parking/.test(item)) continue;
    const y = mountBase(floor, f);
    const high = y < EYES[1] && y + f.h > EYES[0];
    if (high) eye.push(box(f));
    if (high || (f.h >= 0.25 && y < 0.3 && !/lamp|light|rug|carpet|(^|_)mat($|_)/.test(item))) body.push(box(f));
  }
  return { eye, body };
}

/** How far one sees from p in a direction (up to FAR) before one of the boxes or the outline of the room. */
function sight(p: Vec2, yaw: number, eye: readonly Obstacle[], outline: readonly Vec2[]): number {
  const dir = [Math.cos(yaw), Math.sin(yaw)];
  let free = FAR;
  for (const { c, u, hw, hd } of eye) {
    // in the box's own frame: where the look enters and leaves it
    const at = [p[0] - c[0], p[1] - c[1]];
    let [from, to] = [0, free];
    for (const [x, z, half] of [[u[0], u[1], hw], [-u[1], u[0], hd]]) {
      const o = at[0] * x + at[1] * z;
      const v = dir[0] * x + dir[1] * z || 1e-9;
      const [t0, t1] = [(-half - o) / v, (half - o) / v];
      from = Math.max(from, Math.min(t0, t1));
      to = Math.min(to, Math.max(t0, t1));
    }
    if (from < to) free = from;
  }
  outline.forEach((a, i) => {
    const b = outline[(i + 1) % outline.length];
    const [ex, ez, ax, az] = [b[0] - a[0], b[1] - a[1], a[0] - p[0], a[1] - p[1]];
    const n = dir[0] * ez - dir[1] * ex;
    const t = (ax * ez - az * ex) / n;
    const k = (ax * dir[1] - az * dir[0]) / n;
    if (t > 1e-6 && t < free && k >= 0 && k <= 1) free = t;
  });
  return free;
}

/** A look from a place: its direction, how far one sees straight ahead, and how much of the room is in the picture (m). */
interface Look {
  yaw: number;
  free: number;
  room: number;
}

/**
 * The best look from a place within its room, before a wall, a door or tall furniture: ahead at least VIEW when there is such
 * a direction, and of those the one with the most room across the whole picture (45 degrees to each side), so not along a
 * wall, through a slit or at a near corner. Of two alike, the one nearer to `wish`.
 */
function bestLook(eye: readonly Obstacle[], p: Vec2, room: Room, wish: number | null = null): Look {
  const at = (i: number) => (i / WAYS) * Math.PI * 2;
  const free = Array.from({ length: WAYS }, (_, i) => sight(p, at(i), eye, room.points));
  const enough = Math.min(VIEW, Math.max(...free));
  let best: Look | null = null;
  free.forEach((d, i) => {
    if (d < enough) return;
    const turn = wish === null ? 0 : Math.abs(Math.atan2(Math.sin(at(i) - wish), Math.cos(at(i) - wish)));
    const side = [-3, -2, -1, 1, 2, 3].reduce((sum, k) => sum + free[(i + k + WAYS) % WAYS], 0);
    const v = (d * 2 + side) / 8 - turn * 0.1;
    if (!best || v > best.room) best = { yaw: at(i), free: d, room: v };
  });
  return best!;
}

/**
 * Where one stands and how one looks on a floor: near `p` (`room`: anywhere in that room), where one sees the most of the
 * room, a step farther only for a view that is better by half of it, and not at a door. When there is no free floor near `p`, the nearest in the
 * room `p` lies in, else in any room. Not in a wall, in the furniture, or in the hole of a stair from below (`holes`: its
 * line).
 */
export function placeAt(map: FloorMap, p: Vec2, opts: { room?: Room | null; holes?: readonly Line[]; wish?: number | null } = {}): Place {
  const { eye, body } = boxes(map);
  const full = map.on(map.floor, body);
  const inside = (r: Room, q: Vec2) => pointInPolygon(q, r.points);
  const stands = (q: Vec2) => !map.blocked(q, BODY) && !(opts.holes ?? []).some((h) => stairSpot(h, q).dist < 0.7);
  const here = opts.room ?? map.rooms.find((r) => inside(r, p));
  // a floor full of furniture: between the walls at least
  for (const ok of [(q: Vec2) => stands(q) && !full.obstacleAt(q, BODY), stands])
    for (const rooms of here ? [[here], map.rooms] : [map.rooms]) {
      const spots: [d: number, q: Vec2, r: Room][] = [];
      for (const r of rooms) {
        if (inside(r, p)) spots.push([0, p, r]);
        const [xs, zs] = [r.points.map((q) => q[0]), r.points.map((q) => q[1])];
        for (let x = Math.min(...xs) + GRID; x < Math.max(...xs); x += GRID)
          for (let z = Math.min(...zs) + GRID; z < Math.max(...zs); z += GRID)
            if (inside(r, [x, z])) spots.push([Math.hypot(x - p[0], z - p[1]), [x, z], r]);
      }
      let best: Place | null = null;
      let most = -Infinity;
      for (const [d, q, r] of spots.sort((a, b) => a[0] - b[0])) {
        if (best && !opts.room && d > NEAR) break;
        if (!ok(q)) continue;
        const look = bestLook(eye, q, r, opts.wish);
        // a place with a free view is better than any without one; an open door's leaf would fill the picture beside it
        const door = map.doors.some((o) => Math.hypot(o.centre[0] - q[0], o.centre[1] - q[1]) < o.w + BODY);
        const v = look.room - d * (opts.room ? 0.1 : 0.5) - (look.free < VIEW ? FAR : 0) - (door ? FAR / 2 : 0);
        if (v > most) [best, most] = [{ p: q, yaw: look.yaw }, v];
      }
      if (best) return best;
    }
  return map.start();
}
