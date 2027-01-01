// The room a bathroom is fitted into (#614): the kitchen kit's room reading (kitchen/room.ts: each wall's inner face
// with its doors and windows) with a bathroom's own pick (a bathroom, an en-suite or a cloakroom by its name), the
// stretches of each wall between its doors, the corners where walls meet, and each door's swing into the room. Pure
// geometry, no DOM.

import type { Floor, Room, Vec2 } from "../../model.ts";
import { isHole, opensSideways, pointInPolygon } from "../../model.ts";
import type { KitContext } from "../kit.ts";
import { clearStretches, readRoom, type KRoom, type KWall } from "../kitchen/room.ts";

export type { KRoom, KWall };

/** Room names that mean a bathroom (any language the panel has), an en-suite or shower room, and a cloakroom or WC. */
export const BATH_NAMES = /bath|en.?suite|shower|wash|\bwc\b|toilet|cloak|loo|lavatory|bad|dusch|toilette|salle d.eau|salle de bain|badkamer|baño|aseo|bagno|kylpy|łazienk|toaleta|koupel|banheiro|fürdő/i;
export const ENSUITE_NAMES = /en.?suite|shower|dusch|douche|ducha|doccia|suihku|prysznic|sprch/i;
export const CLOAK_NAMES = /\bwc\b|toilet|cloak|loo|lavatory|toilette|gäste|aseo/i;

/** A door's swing into the room: its hinge and the way it opens, as a ring in plan (a quarter circle). */
export interface DoorSwing {
  wall: number;
  /** Along its wall (m), from the wall's left end. */
  s0: number;
  s1: number;
  ring: Vec2[];
}

export interface BRoom extends KRoom {
  /** Each wall's stretches between its doors (m along the wall), in order; the same index as `walls`. */
  stretches: [number, number][][];
  /** The neighbouring wall at each wall's left and right end, when the two meet square (a corner). */
  corners: { left: number | null; right: number | null }[];
  /** The doors that open into the room. */
  swings: DoorSwing[];
  area: number;
}

function polyArea(pts: readonly Vec2[]): number {
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    const q = pts[(i + 1) % pts.length];
    a += p[0] * q[1] - q[0] * p[1];
  }
  return Math.abs(a) / 2;
}

/**
 * The room a new bathroom goes into: the room open in the editor when it is named like a bathroom, else the first room
 * named like one, else the room open in the editor, else the smallest room.
 */
export function bathroomRoom(floor: Floor | undefined, roomId: string | null | undefined): Room | undefined {
  const rooms = (floor?.rooms ?? []).filter((r) => r.points.length >= 3 && !r.outdoor);
  const open = rooms.find((r) => r.id === roomId);
  if (open && BATH_NAMES.test(open.name)) return open;
  return rooms.find((r) => BATH_NAMES.test(r.name)) ?? open ?? [...rooms].sort((a, b) => polyArea(a.points) - polyArea(b.points))[0];
}

/** A bathroom of the usual size (2.4 × 2.0 m, a window in its back wall, the door opposite) when the plan has none. */
export function assumedBathroom(ceiling = 2.4): KRoom {
  const pts: Vec2[] = [
    [0, 0],
    [2.4, 0],
    [2.4, 2.0],
    [0, 2.0],
  ];
  const walls: KWall[] = [
    { index: 0, p0: [0, 0], ex: [1, 0], n: [0, 1], length: 2.4, openings: [{ s0: 0.8, s1: 1.4, y0: 1.2, y1: 2.0, kind: "window" }] },
    { index: 1, p0: [2.4, 0], ex: [0, 1], n: [-1, 0], length: 2.0, openings: [] },
    { index: 2, p0: [2.4, 2.0], ex: [-1, 0], n: [0, -1], length: 2.4, openings: [{ s0: 0.2, s1: 0.96, y0: 0, y1: 2.0, kind: "door" }] },
    { index: 3, p0: [0, 2.0], ex: [0, -1], n: [1, 0], length: 2.0, openings: [] },
  ];
  return { id: "", name: "", walls, outline: pts, ceiling, assumed: true };
}

const add = (p: Vec2, v: Vec2, k: number): Vec2 => [p[0] + v[0] * k, p[1] + v[1] * k];
const dot = (a: Vec2, b: Vec2): number => a[0] * b[0] + a[1] * b[1];
const near = (a: Vec2, b: Vec2, tol = 0.06): boolean => Math.hypot(a[0] - b[0], a[1] - b[1]) < tol;

/** A wall's own point (x along it, z into the room) in the plan. */
export function wallPoint(w: Pick<KWall, "p0" | "ex" | "n">, x: number, z: number): Vec2 {
  return [w.p0[0] + w.ex[0] * x + w.n[0] * z, w.p0[1] + w.ex[1] * x + w.n[1] * z];
}

/** The room `id` (or the room a bathroom would go into) with its walls, stretches, corners and door swings. */
export function readBathroom(ctx: KitContext, id: string): BRoom {
  const floor = ctx.floor;
  const pick = (id && floor?.rooms.find((r) => r.id === id && r.points.length >= 3)) || bathroomRoom(floor, ctx.roomId);
  const base = floor && pick ? readRoom(ctx, pick.id) : assumedBathroom(Math.max(2, ctx.ceiling ?? 2.4));
  const room: KRoom = base.assumed ? assumedBathroom(base.ceiling) : base;
  const stretches = room.walls.map((w) => clearStretches(w).sort((a, b) => a[0] - b[0]));
  const end = (w: KWall, right: boolean) => add(w.p0, w.ex, right ? w.length : 0);
  const corners = room.walls.map((w) => {
    const at = (right: boolean) => {
      const p = end(w, right);
      // the wall that meets this end square, at its other end (seen from the room the corner is its right end, or left)
      const o = room.walls.find((x) => x !== w && Math.abs(dot(x.ex, w.ex)) < 0.2 && near(end(x, !right), p));
      return o ? o.index : null;
    };
    return { left: at(false), right: at(true) };
  });
  return { ...room, stretches, corners, swings: floor && pick && !room.assumed ? doorSwings(floor, pick, room) : assumedSwings(room), area: polyArea(room.outline) };
}

/** A quarter circle in plan: from the hinge, the leaf's width, from along the wall (towards the latch) to into the room. */
function swingRing(w: KWall, hinge: number, latch: number, width: number): Vec2[] {
  const h = wallPoint(w, hinge, 0);
  const dir = Math.sign(latch - hinge) || 1;
  const pts: Vec2[] = [h];
  for (let k = 0; k <= 6; k++) {
    const a = (k / 6) * (Math.PI / 2);
    pts.push(add(add(h, w.ex, dir * Math.cos(a) * width), w.n, Math.sin(a) * width));
  }
  return pts;
}

/** The doors of the plan that open into this room, with their swing. */
function doorSwings(floor: Floor, room: Room, r: KRoom): DoorSwing[] {
  const out: DoorSwing[] = [];
  for (const o of floor.openings) {
    if (o.wall || o.type === "window" || o.sill >= 0.8 || isHole(o) || opensSideways(o)) continue;
    const host = floor.rooms.find((x) => x.id === o.room_id);
    if (!host || o.edge >= host.points.length) continue;
    // it swings into this room when it belongs to it and swings in, or belongs to the room next door and swings out
    const own = o.room_id === room.id;
    if (own !== (o.swing === "in")) continue;
    const a = host.points[o.edge];
    const b = host.points[(o.edge + 1) % host.points.length];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const c: Vec2 = [a[0] + ((b[0] - a[0]) / len) * o.offset, a[1] + ((b[1] - a[1]) / len) * o.offset];
    for (const w of r.walls) {
      const s = dot([c[0] - w.p0[0], c[1] - w.p0[1]], w.ex);
      const d = dot([c[0] - w.p0[0], c[1] - w.p0[1]], w.n);
      if (Math.abs(d) > 0.4 || s < -0.05 || s > w.length + 0.05) continue;
      const s0 = s - o.width / 2;
      const s1 = s + o.width / 2;
      // the hinge as seen from this room: the opening's own room sees it the other way round from next door
      const left = (o.hinge === "left") === own;
      if (o.leaves === 2) {
        out.push({ wall: w.index, s0, s1: s, ring: swingRing(w, s0, s, o.width / 2) }, { wall: w.index, s0: s, s1, ring: swingRing(w, s1, s, o.width / 2) });
      } else out.push({ wall: w.index, s0, s1, ring: left ? swingRing(w, s0, s1, o.width) : swingRing(w, s1, s0, o.width) });
      break;
    }
  }
  return out;
}

/** The assumed room's door: hinged at its left, opening in. */
function assumedSwings(r: KRoom): DoorSwing[] {
  return r.walls.flatMap((w) => w.openings.filter((o) => o.kind === "door").map((o) => ({ wall: w.index, s0: o.s0, s1: o.s1, ring: swingRing(w, o.s0, o.s1, o.s1 - o.s0) })));
}

/** Is the plan point inside the room's inner outline? */
export function inBathroom(room: KRoom, p: Vec2): boolean {
  return pointInPolygon(p, room.outline);
}
