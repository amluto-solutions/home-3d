// The room a kitchen is fitted into (#597): its walls as seen from inside (the inner face of each wall, interior walls
// standing half their thickness into the room), with the doors and windows in each. Pure geometry, no DOM.

import type { Floor, Room, Vec2 } from "../../model.ts";
import { pointInPolygon } from "../../model.ts";
import { sharedEdge } from "../../geometry/snap.ts";
import { openingsOnWall, roomEdgeFrame } from "../../geometry/wall-frame.ts";
import type { KitContext } from "../kit.ts";

/** A door or window in a wall, along the wall from its left end (seen from the room) and its height. */
export interface WallGap {
  s0: number;
  s1: number;
  y0: number;
  y1: number;
  kind: "door" | "window";
}

/** A wall seen from inside the room: from its left end `p0` to the right along `ex`, the room in front along `n`. */
export interface KWall {
  index: number;
  p0: Vec2;
  ex: Vec2;
  n: Vec2;
  length: number;
  openings: WallGap[];
}

export interface KRoom {
  id: string;
  name: string;
  walls: KWall[];
  /** The inner outline (plan points). */
  outline: Vec2[];
  ceiling: number;
  /** No room in the plan: a room of the usual size is assumed. */
  assumed: boolean;
}

/** A window lower than this (its sill) is a door for the units: nothing stands in front of it. */
export const LOW_SILL = 0.8;

const KITCHEN = /kitchen|küche|kueche|cuisine|keuken|cocina|cucina|kök|kjøkken|køkken|keittiö|kuchnia|kuchyň|cozinha|konyha/i;

/** The room a new kitchen goes into: the room open in the editor, else a kitchen by its name, else the largest. */
export function kitchenRoom(floor: Floor | undefined, roomId: string | null | undefined): Room | undefined {
  const rooms = (floor?.rooms ?? []).filter((r) => r.points.length >= 3 && !r.outdoor);
  return rooms.find((r) => r.id === roomId) ?? rooms.find((r) => KITCHEN.test(r.name)) ?? [...rooms].sort((a, b) => polyArea(b.points) - polyArea(a.points))[0];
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

/** Where two lines meet (point and direction each); null when they run parallel. */
function meet(p: Vec2, u: Vec2, q: Vec2, v: Vec2): Vec2 | null {
  const det = u[0] * v[1] - u[1] * v[0];
  if (Math.abs(det) < 1e-6) return null;
  const t = ((q[0] - p[0]) * v[1] - (q[1] - p[1]) * v[0]) / det;
  return [p[0] + u[0] * t, p[1] + u[1] * t];
}

/** The room `id` of the context's floor (or the room a kitchen would go into) with its walls, else an assumed room. */
export function readRoom(ctx: KitContext, id: string): KRoom {
  const floor = ctx.floor;
  const room = (id && floor?.rooms.find((r) => r.id === id && r.points.length >= 3)) || kitchenRoom(floor, ctx.roomId);
  const ceiling = Math.max(2, ctx.ceiling ?? 2.4);
  if (!floor || !room) return assumedRoom(ceiling);
  const pts = room.points;
  const half = (ctx.wallInterior ?? 0.12) / 2;
  const frames = pts.map((_, i) => roomEdgeFrame(room, i));
  // each edge's inner face: an interior wall (shared with a room next door) stands half its thickness into the room
  const lines = frames.map((f) => {
    const face = sharedEdge(floor, room.id, f.a, f.b) ? half : 0;
    return { p: [f.a[0] + f.n[0] * face, f.a[1] + f.n[1] * face] as Vec2, u: f.u, face };
  });
  const n = pts.length;
  const inner: Vec2[] = lines.map((l, i) => meet(lines[(i - 1 + n) % n].p, lines[(i - 1 + n) % n].u, l.p, l.u) ?? l.p);
  const walls: KWall[] = frames.map((f, i) => {
    const a = inner[i];
    const b = inner[(i + 1) % n];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    // the inner face's start along the edge, from the edge's own start (where its openings are measured from)
    const t0 = (a[0] - f.a[0]) * f.u[0] + (a[1] - f.a[1]) * f.u[1];
    const rightward = f.rightward;
    const p0 = rightward ? a : b;
    const ex: Vec2 = rightward ? f.u : [-f.u[0], -f.u[1]];
    const openings: WallGap[] = openingsOnWall(f, floor)
      .map((o) => {
        const s0 = o.s0 - t0;
        const s1 = o.s1 - t0;
        const [a0, a1] = rightward ? [s0, s1] : [length - s1, length - s0];
        return { s0: a0, s1: a1, y0: o.y0, y1: o.y1, kind: o.y0 < LOW_SILL ? ("door" as const) : ("window" as const) };
      })
      .filter((o) => o.s1 > 0.01 && o.s0 < length - 0.01)
      .sort((p, q) => p.s0 - q.s0);
    return { index: i, p0, ex, n: f.n, length, openings };
  });
  return { id: room.id, name: room.name, walls, outline: inner, ceiling: Math.min(ceiling, room.ceiling_height || ceiling), assumed: false };
}

/** A room of the usual size (4.2 by 3.6 m, a window in its back wall) for a kitchen with no plan room. */
export function assumedRoom(ceiling = 2.4): KRoom {
  const pts: Vec2[] = [
    [0, 0],
    [4.2, 0],
    [4.2, 3.6],
    [0, 3.6],
  ];
  // seen from inside, the back wall (z = 0) runs to the right along +x and the room lies at +z
  const walls: KWall[] = [
    { index: 0, p0: [0, 0], ex: [1, 0], n: [0, 1], length: 4.2, openings: [{ s0: 1.4, s1: 2.6, y0: 1.05, y1: 2.1, kind: "window" }] },
    { index: 1, p0: [4.2, 0], ex: [0, 1], n: [-1, 0], length: 3.6, openings: [] },
    { index: 2, p0: [4.2, 3.6], ex: [-1, 0], n: [0, -1], length: 4.2, openings: [{ s0: 2.9, s1: 3.8, y0: 0, y1: 2.05, kind: "door" }] },
    { index: 3, p0: [0, 3.6], ex: [0, -1], n: [1, 0], length: 3.6, openings: [] },
  ];
  return { id: "", name: "", walls, outline: pts, ceiling, assumed: true };
}

/** The stretches of a wall where base units may stand: between doors (and windows down to the floor), longest first. */
export function clearStretches(w: KWall): [number, number][] {
  const out: [number, number][] = [];
  let at = 0;
  for (const o of w.openings.filter((o) => o.kind === "door")) {
    // a door keeps its frame and architrave clear: 50 mm each side
    const s0 = o.s0 - 0.05;
    if (s0 - at >= 0.3) out.push([at, s0]);
    at = Math.max(at, o.s1 + 0.05);
  }
  if (w.length - at >= 0.3) out.push([at, w.length]);
  return out.sort((a, b) => b[1] - b[0] - (a[1] - a[0]));
}

/** Is the plan point inside the room's inner outline? */
export function inRoom(room: KRoom, p: Vec2): boolean {
  return pointInPolygon(p, room.outline);
}

/** How far the room reaches from a point straight along a direction (to its inner outline); Infinity outside it. */
export function reach(room: KRoom, p: Vec2, dir: Vec2): number {
  let best = Infinity;
  const pts = room.outline;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    const e: Vec2 = [b[0] - a[0], b[1] - a[1]];
    const det = dir[0] * e[1] - dir[1] * e[0];
    if (Math.abs(det) < 1e-9) continue;
    const t = ((a[0] - p[0]) * e[1] - (a[1] - p[1]) * e[0]) / det;
    const s = ((a[0] - p[0]) * dir[1] - (a[1] - p[1]) * dir[0]) / det;
    if (t > 1e-6 && s >= -1e-6 && s <= 1 + 1e-6) best = Math.min(best, t);
  }
  return best;
}
