// A wall of a room pulled in parallel (#834): the room gets wider or narrower, the rooms on the other side of that wall
// follow, doors and windows go with their wall, and those in the walls beside it stay where they are. Where the room
// across is longer than the wall, it gets a step there instead of a slanting wall.

import type { Floor, Opening, Room, Vec2 } from "../model.ts";
import { insertCorner } from "./room-corners.ts";

const EPS = 0.006;
/** The least a wall beside the pulled one keeps (m). */
const LEAST = 0.2;

const sub = (p: Vec2, q: Vec2): Vec2 => [p[0] - q[0], p[1] - q[1]];
const dot = (p: Vec2, q: Vec2) => p[0] * q[0] + p[1] * q[1];
const cross = (p: Vec2, q: Vec2) => p[0] * q[1] - p[1] * q[0];
const unit = (p: Vec2): Vec2 => {
  const l = Math.hypot(p[0], p[1]) || 1;
  return [p[0] / l, p[1] / l];
};
const mm = (v: number) => Math.round(v * 1000) / 1000;

type Parts = Pick<Floor, "rooms" | "openings" | "walls">;

export interface WallPull {
  /** The direction the wall moves in, and its place along it now. */
  normal: Vec2;
  at: number;
  /** The rooms that change with it. */
  rooms: readonly string[];
  /** The floor's rooms, openings and free walls with the wall `s` metres along `normal`, or as far as it goes; null: it cannot move. */
  step(s: number): (Parts & { s: number }) | null;
  /** `s` on the grid, or in line with another room's wall within `tolerance` metres. */
  snap(s: number, grid: number, tolerance: number): number;
}

/** Gets wall `edge` of a room ready to be pulled; null when there is no such wall. The floor given is not changed. */
export function pullWall(source: Floor, roomId: string, edge: number): WallPull | null {
  const own = source.rooms.find((r) => r.id === roomId);
  if (!own || own.points.length < 3 || !own.points[edge]) return null;
  // corners are added to a copy; nothing else of the floor is needed
  const floor: Floor = { ...source, rooms: structuredClone(source.rooms), openings: structuredClone(source.openings), walls: structuredClone(source.walls ?? []) };
  const a = own.points[edge];
  const d = unit(sub(own.points[(edge + 1) % own.points.length], a));
  const normal: Vec2 = [-d[1], d[0]];
  const along = (p: Vec2) => dot(sub(p, a), d);
  const off = (p: Vec2) => Math.abs(dot(sub(p, a), normal));
  const onLine = (r: Room, i: number) => off(r.points[i]) <= EPS && off(r.points[(i + 1) % r.points.length]) <= EPS;

  // the whole straight wall: its edges in line with the one pulled
  const room = floor.rooms.find((r) => r.id === roomId)!;
  let [t0, t1] = [0, along(own.points[(edge + 1) % own.points.length])];
  const n = room.points.length;
  for (let i = (edge + 1) % n; i !== edge && onLine(room, i); i = (i + 1) % n) t1 = along(room.points[(i + 1) % n]);
  for (let i = (edge - 1 + n) % n; i !== edge && onLine(room, i); i = (i - 1 + n) % n) t0 = along(room.points[i]);
  const point = (t: number): Vec2 => [mm(a[0] + d[0] * t), mm(a[1] + d[1] * t)];

  /** Per room: the corners that move with the wall. */
  const moving = new Map<string, Set<number>>();
  for (const r of floor.rooms) {
    if (r.points.length < 3) continue;
    const touches = (i: number) => {
      if (!onLine(r, i)) return false;
      const [p, q] = [along(r.points[i]), along(r.points[(i + 1) % r.points.length])];
      return Math.min(Math.max(p, q), t1) - Math.max(Math.min(p, q), t0) > 0.02;
    };
    // cut where the wall ends inside a longer one of this room
    for (const t of [t0, t1])
      for (let i = 0; i < r.points.length; i++) {
        if (!touches(i)) continue;
        const [p, q] = [along(r.points[i]), along(r.points[(i + 1) % r.points.length])];
        if (t > Math.min(p, q) + 0.02 && t < Math.max(p, q) - 0.02) {
          insertCorner(floor, r.id, i, point(t));
          break;
        }
      }
    if (!r.points.some((_, i) => touches(i))) continue;
    // where the room's wall goes on in line beyond the part that moves, a second corner makes the step
    for (let i = 0; i < r.points.length; i++) {
      const next = (i + 1) % r.points.length;
      if (touches(i) !== touches(next) && onLine(r, i) && onLine(r, next)) {
        const twin: Vec2 = [...r.points[next]];
        insertCorner(floor, r.id, i, twin);
        i++;
      }
    }
    const set = new Set<number>();
    r.points.forEach((_, i) => {
      if (touches(i)) set.add(i).add((i + 1) % r.points.length);
    });
    moving.set(r.id, set);
  }

  const moveRoom = (r: Room, set: ReadonlySet<number>, s: number): { room: Room; openings: Map<string, Opening> } | null => {
    const m = r.points.length;
    const pts = r.points.map((p, i): Vec2 => {
      if (!set.has(i)) return p;
      const to: Vec2 = [p[0] + normal[0] * s, p[1] + normal[1] * s];
      // the wall beside it keeps its direction: the corner slides along it
      const beside = !set.has((i + 1) % m) ? r.points[(i + 1) % m] : !set.has((i - 1 + m) % m) ? r.points[(i - 1 + m) % m] : null;
      const u = beside && unit(sub(p, beside));
      const c = u ? cross(d, u) : 0;
      if (!u || Math.abs(c) < 0.2 || Math.hypot(p[0] - beside[0], p[1] - beside[1]) < EPS) return [mm(to[0]), mm(to[1])];
      const k = dot(normal, u);
      return [mm(p[0] + (u[0] * s) / k), mm(p[1] + (u[1] * s) / k)];
    });
    const openings = new Map<string, Opening>();
    let splits = r.wall_splits;
    for (let i = 0; i < m; i++) {
      const j = (i + 1) % m;
      if (!set.has(i) && !set.has(j)) continue;
      const wall = set.has(i) && set.has(j) && onLine(r, i);
      const [u0, u1] = [unit(sub(r.points[j], r.points[i])), unit(sub(pts[j], pts[i]))];
      const length = Math.hypot(pts[j][0] - pts[i][0], pts[j][1] - pts[i][1]);
      const step = Math.hypot(r.points[j][0] - r.points[i][0], r.points[j][1] - r.points[i][1]) < EPS;
      // a wall beside it never turns round or closes; the step of a longer room is new and may be any size
      if (!step && (length < LEAST || dot(u0, u1) < 0.9)) return null;
      const place = (at: number) => {
        const p: Vec2 = [r.points[i][0] + u0[0] * at + (wall ? normal[0] * s : 0), r.points[i][1] + u0[1] * at + (wall ? normal[1] * s : 0)];
        return mm(dot(sub(p, pts[i]), u1));
      };
      for (const o of floor.openings) {
        if (o.room_id !== r.id || o.wall || o.edge !== i) continue;
        const offset = place(o.offset);
        if (offset - o.width / 2 < -EPS || offset + o.width / 2 > length + EPS) return null;
        openings.set(o.id, { ...o, offset });
      }
      if (splits?.[i]?.length) splits = splits.map((l, e) => (e === i && l ? l.map(place).filter((t) => t > EPS && t < length - EPS) : l));
    }
    return { room: { ...r, points: pts, ...(splits ? { wall_splits: splits } : {}) }, openings };
  };

  const at = (s: number): (Parts & { s: number }) | null => {
    const openings = new Map<string, Opening>();
    const rooms: Room[] = [];
    for (const r of floor.rooms) {
      const set = moving.get(r.id);
      const next = set ? moveRoom(r, set, s) : null;
      if (set && !next) return null;
      rooms.push(next ? next.room : r);
      next?.openings.forEach((o, id) => openings.set(id, o));
    }
    // a free wall that ends at the wall goes on doing so
    const walls = (floor.walls ?? []).map((w) => {
      const ends = [w.a, w.b].map((p): Vec2 => (off(p) <= EPS && along(p) > t0 - EPS && along(p) < t1 + EPS ? [mm(p[0] + normal[0] * s), mm(p[1] + normal[1] * s)] : p));
      return ends[0] === w.a && ends[1] === w.b ? w : { ...w, a: ends[0], b: ends[1] };
    });
    return { rooms, openings: floor.openings.map((o) => openings.get(o.id) ?? o), walls, s };
  };

  const lines = source.rooms.flatMap((r) => r.points.filter((p) => off(p) > EPS).map((p) => dot(sub(p, a), normal)));
  const level = Math.abs(normal[0]) < EPS || Math.abs(normal[1]) < EPS;
  const place = dot(a, normal);
  return {
    normal,
    at: place,
    rooms: [...moving.keys()],
    step(s) {
      const there = at(s);
      if (there) return there;
      // too far: as far as it goes
      let [ok, no] = [0, s];
      for (let i = 0; i < 8; i++) {
        const mid = (ok + no) / 2;
        if (at(mid)) ok = mid;
        else no = mid;
      }
      return at(mm(Math.trunc(ok * 100) / 100));
    },
    snap(s, grid, tolerance) {
      const line = lines.reduce<number | null>((best, l) => (Math.abs(l - s) <= tolerance && (best === null || Math.abs(l - s) < Math.abs(best - s)) ? l : best), null);
      if (line !== null) return mm(line);
      return mm(level ? Math.round((place + s) / grid) * grid - place : Math.round(s / grid) * grid);
    },
  };
}
