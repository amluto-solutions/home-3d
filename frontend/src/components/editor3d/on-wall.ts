// What hangs on a wall, in the 3D house (#917): a card for a wall, or an item that hangs there, goes to the wall the
// pointer is on, flush and turned to the room, and slides along it. The floor under the pointer lies far behind that wall.

import type { Floor, Furniture, Vec2 } from "../../model.ts";
import { hangsOnWall } from "../../geometry/stands-on.ts";
import type { Fit } from "../../geometry/cover-fit.ts";
import { coverKit } from "../editor/lazy.ts";
import { nearestSide, onFace, OUTDOOR, poseOn, sidesOf, wallOf, type Side, type WallPose } from "../../geometry/wall-spot.ts";
import { furnitureSize, packInfo } from "../../packs.ts";
import type { PlaceTarget } from "../editor/helpers.ts";
import { bodiesOf } from "../editor/bodies.ts";
import { isSmallThing, topsUnder } from "../editor/settle.ts";
import { surfaceHeight } from "../../model.ts";
import type { Guide } from "../../geometry/snap-guides.ts";
import type { House } from "./house.ts";
import { wallAt } from "./pick.ts";

type At = { x: number; y: number };

/** A sill is this deep (m) at least, and what goes on one of a bay is no wider than this. */
const SILL = 0.15;
const SMALL = 0.5;

const wallsOf = (h: House, floor: Floor) => sidesOf(floor, h.ed._doc.settings.wall_interior, h.ed._doc.settings.wall_exterior);

const rayOf = (h: House, { x, y }: At): [[number, number, number], [number, number, number]] => {
  const { origin: o, direction: d } = h.viewer.rayAt(x, y).ray;
  return [[o.x, o.y - (h.floorDrawn?.group.position.y ?? 0), o.z], [d.x, d.y, d.z]];
};

/** The face of a wall the pointer is on, whatever stands before it. */
function faceAt(h: House, floor: Floor, sides: readonly Side[], q: At): { side: Side; s: number; t: number } | null {
  const fv = h.floorDrawn;
  const w = fv && wallAt(h.viewer, fv, floor, q.x, q.y, () => true);
  if (!w) return null;
  const off = (s: Side) => Math.abs((w.at[0] - s.a[0]) * s.n[0] + (w.at[1] - s.a[1]) * s.n[1] - s.face);
  const side = sides.filter((s) => s.roomId === w.roomId && s.edge === w.edge).sort((a, b) => off(a) - off(b))[0];
  const hit = side && onFace(side, ...rayOf(h, q));
  return hit ? { side, s: w.offset, t: hit.t } : null;
}

/** What a covering takes from the window the pointer is on or beside; null: it is none, or it keeps its own size there. */
export function aimCover(h: House, floor: Floor, f: Furniture, q: At): (Fit & WallPose) | null {
  const kit = coverKit();
  if (!kit?.coverOf(f.type)) return null;
  // a window behind a wall that is drawn is not meant
  return kit.aimCover(floor, h.ed._doc.settings, f, ...rayOf(h, q), (faceAt(h, floor, wallsOf(h, floor), q)?.t ?? Infinity) + 0.5);
}

/** What of a place on a wall an item keeps. */
export const poseOf = ({ roomId: _r, edge: _e, s: _s, ...pose }: WallPose & Partial<Fit>) => pose;

const isOutdoor = (f: Furniture) => OUTDOOR.test(f.type) || !!coverKit()?.coverOf(f.type)?.out;

const roomAt = (h: House, at: Vec2 | null) => at && h.ed.roomAt(at);

/** The place on a wall for a card of `type`; null: it is not for a wall, or none is near. */
function wallSpot(h: House, floor: Floor, f: Furniture, q: At, step: (s: number) => number): WallPose | null {
  const sides = wallsOf(h, floor);
  const on = onWall(h, floor, f, q, step, sides);
  if (on) return on;
  const at = h.floorPoint(q.x, q.y);
  const room = roomAt(h, at);
  const near = at && nearestSide(sides.filter((s) => (room ? !s.out && s.roomId === room : s.out)), at);
  return near && (room || near.m < 1.5) ? poseOn(near.side, f, step(near.s)) : null;
}

/** The place on the wall right under the pointer; null: it is on none. */
export function onWall(h: House, floor: Floor, f: Furniture, q: At, step = stepOf(h, false), sides = wallsOf(h, floor)): WallPose | null {
  const on = faceAt(h, floor, sides, q);
  if (!on) return null;
  // the outer face shows in front, and the picture is meant for the room behind it
  const side = on.side.out && !isOutdoor(f) ? sides.find((s) => !s.out && s.roomId === on.side.roomId && s.edge === on.side.edge)! : on.side;
  return poseOn(side, f, step(on.s));
}

/** On a shelf, a table or a deep sill under the pointer: the place there, and its height where the thing finds none itself. */
export function topSpot(h: House, floor: Floor, f: Furniture, q: At): { at: Vec2; y?: number } | null {
  // (a bay is seen through the window or the hole it stands behind)
  const hit = h.viewer.itemAt(q.x, q.y);
  const under = hit?.id && hit.fv === h.floorDrawn ? floor.furniture.find((m) => m.id === hit.id) : undefined;
  const y = under ? hit!.y - h.floorDrawn!.group.position.y : 0;
  const at = under && y > SILL ? h.floorPoint(q.x, q.y, y) : null;
  if (!under || !at) return null;
  const info = packInfo(f.type);
  const small = info?.mount === "surface" || f.type === "lamp_table";
  if (small && surfaceHeight(floor, at[0], at[1], f.h) > 0) return { at };
  if (isSmallThing(f)) {
    // the top, or the board of a shelf the pointer is on; its front is no place
    const tops = topsUnder(floor, { ...f, x: at[0], z: at[1] }).find((t) => t.on.id === under.id)?.tops ?? [];
    const board = tops.find((v) => Math.abs(v - y) < 0.03);
    if (board !== undefined) return { at, y: board };
  }
  if (packInfo(under.type)?.group !== "architecture" || (!small && Math.max(f.w, f.d) > SMALL)) return null;
  let best: { at: Vec2; y: number } | null = null;
  for (const b of bodiesOf(floor, under)) {
    const [p, r, s] = b.poly;
    const [w, d] = [Math.hypot(r[0] - p[0], r[1] - p[1]), Math.hypot(s[0] - r[0], s[1] - r[1])];
    if (Math.min(w, d) < SILL || b.y1 > y + 0.03 || (best && b.y1 <= best.y)) continue;
    const [u, v]: Vec2[] = [[(r[0] - p[0]) / w, (r[1] - p[1]) / w], [(s[0] - r[0]) / d, (s[1] - r[1]) / d]];
    const c: Vec2 = [(p[0] + s[0]) / 2, (p[1] + s[1]) / 2];
    const [i, k] = [u, v].map((e) => (at[0] - c[0]) * e[0] + (at[1] - c[1]) * e[1]);
    if (Math.abs(i) > w / 2 + 0.05 || Math.abs(k) > d / 2 + 0.05) continue;
    // whole on the board, not half through the pane behind it
    const half = Math.min(f.w, f.d) / 2;
    const hold = (n: number, size: number) => Math.max(-Math.max(0, size / 2 - half), Math.min(Math.max(0, size / 2 - half), n));
    const [a, e] = [hold(i, w), hold(k, d)];
    best = { at: [c[0] + u[0] * a + v[0] * e, c[1] + u[1] * a + v[1] * e], y: b.y1 };
  }
  return best && best.y > SILL ? best : null;
}

/** Where a card of the library goes for a point of the picture: on its wall, on what is under it, or on the floor there. */
export function cardSpot(h: House, type: string, q: At, free: boolean): (PlaceTarget & { guides: Guide[] }) | null {
  const { ed } = h;
  const floor = ed.floor;
  if (!floor) return null;
  const [w, d, high] = furnitureSize(type);
  const f: Furniture = { id: "", type, x: 0, z: 0, rotation: 0, w, d, h: high, variant: null };
  const window = free ? null : aimCover(h, floor, f, q);
  if (window) return { at: [window.x, window.z], rotation: window.rotation, roomId: ed.roomAt([window.x, window.z]), wall: null, fit: window, guides: [] };
  const wall = hangsOnWall(f) ? wallSpot(h, floor, f, q, stepOf(h, free)) : null;
  if (wall) return { at: [wall.x, wall.z], rotation: wall.rotation, roomId: wall.roomId, wall: { roomId: wall.roomId, edge: wall.edge }, guides: [] };
  const top = topSpot(h, floor, f, q);
  if (top) return { at: top.at, rotation: 0, roomId: ed.roomAt(top.at), wall: null, guides: [], ...(top.y === undefined ? {} : { y: Math.round(top.y * 1000) / 1000 }) };
  const at = before(h, floor, q, d) ?? h.floorPoint(q.x, q.y);
  return at && ed.spotFor(type, at, free, 1 / h.metresPerPixel(at));
}

/** The pointer is on a wall of a room (what stands before it does not matter), or on a window in it: the foot of that wall, not the lawn far behind it. */
function before(h: House, floor: Floor, q: At, deep: number): Vec2 | null {
  const sides = wallsOf(h, floor).filter((s) => !s.out);
  const hit = h.hitAt(q.x, q.y);
  const o = hit?.kind === "opening" ? floor.openings.find((m) => m.id === hit.id && m.sill >= 0.3) : undefined;
  const on = faceAt(h, floor, sides, q);
  const side = on?.side ?? (o && sides.find((s) => s.roomId === o.room_id && s.edge === o.edge));
  const s = on?.s ?? (side && onFace(side, ...rayOf(h, q))?.s);
  if (!side || s === undefined || s === null) return null;
  const off = side.face + deep / 2 + 0.02;
  return [side.a[0] + side.u[0] * s + side.n[0] * off, side.a[1] + side.u[1] * s + side.n[1] * off];
}

const stepOf = (h: House, free: boolean) => (s: number) => {
  const g = free ? 0.01 : h.ed._doc.settings.grid || 0.01;
  return Math.round(s / g) * g;
};

/** The place of an item that hangs, for a tap that says where to; null: it does not hang, or no wall is there. */
export const hangTo = (h: House, floor: Floor, f: Furniture, q: At, free: boolean): WallPose | null => (!free && aimCover(h, floor, f, q)) || (hangsOnWall(f) ? wallSpot(h, floor, f, q, stepOf(h, free)) : null);

/** How an item that hangs on a wall follows the pointer: along its wall, and to another one the pointer comes to. */
export function hangWay(h: House, floor: Floor, f: Furniture, p: At): ((q: At, free: boolean) => WallPose | null) | null {
  if (!hangsOnWall(f)) return null;
  const sides = wallsOf(h, floor);
  const from = wallOf(sides, f);
  if (!from) return null;
  let { side, s } = from;
  const grab = onFace(side, ...rayOf(h, p));
  // a thin thing in a cut wall's stead may be pressed from behind: its place under the pointer counts all the same
  let slip = grab ? s - grab.s : 0;
  const outdoor = isOutdoor(f);
  return (q, free) => {
    const window = free ? null : aimCover(h, floor, f, q);
    if (window) return window;
    const hit = onFace(side, ...rayOf(h, q));
    const here = hit && hit.y > 0 && hit.y < floor.height && hit.s > -0.3 && hit.s < side.len + 0.3 ? hit : null;
    const other = faceAt(h, floor, sides, q);
    // through its wall to the other face of the house only where nothing of its own wall is under the pointer
    const over = other && !!other.side.out !== !!side.out;
    if (other && other.side !== side && (!here || (!over && other.t < here.t - 0.05)) && !(over && outdoor && side.out)) [side, s, slip] = [other.side, other.s, 0];
    else if (here) s = here.s + slip;
    else {
      const at = h.floorPoint(q.x, q.y);
      const room = roomAt(h, at);
      // over a room to its nearest wall, over the garden to the house's outer face
      const near = at && (room ? !(outdoor && side.out) && (side.out || room !== side.roomId) : true) && nearestSide(sides.filter((w) => (room ? !w.out && w.roomId === room : w.out)), at);
      if (near && (room || near.m < 1)) {
        [side, s, slip] = [near.side, near.s, 0];
      } else if (at) s = (at[0] - side.a[0]) * side.u[0] + (at[1] - side.a[1]) * side.u[1] + slip;
    }
    return poseOn(side, f, s === from.s && side === from.side ? s : stepOf(h, free)(s));
  };
}
