// People as dots at their real position (#637): the maths, free of three.js and of the view, so the lazy layer
// (person-dots-layer.ts), the Settings form and the tests share it.
//
// A person an admin opted in (settings.person_dots, off by default) is shown at a point when a source gives one:
// - an mmWave radar target (#624) that stands for them: the only target in the room their room sensor names, the one
//   nearest where they were (or where their BLE fix says) when the room holds more, or any target while they are the
//   only person home;
// - an entity whose attributes carry x and y in a tracker's own frame (ESPresense companion, a device_tracker with
//   in-house x/y), laid onto the plan by two point pairs (`align`, like the background picture's alignment);
// - distances to three or more receivers placed on the plan (Bermuda's "distance to" sensors): least squares.
// A point outside every room is pulled just inside the nearest one. Nothing is kept but the last point in memory.

import type { Building, Floor, PersonDotLink, Room, TrackerAlign, Vec2 } from "./model.ts";
import { innerPoint, pointInPolygon } from "./model.ts";
import type { HomeAssistant } from "./types.ts";

/** A person's dot walks at most this fast (m/s): brisk walking, never a teleport. */
export const PERSON_MAX_SPEED = 2;
/** A new point this far (m) from the dot is a jump: the dot fades out and comes back there. */
export const PERSON_JUMP = 3;
/** Moves under this (m) are noise: a radar target is sharp, a BLE fix wanders. */
export const RADAR_DEADBAND = 0.05;
export const BLE_DEADBAND = 0.25;
/** The accuracy ring's radius (m): never smaller nor larger than this. */
export const MIN_ACCURACY = 0.25;
export const MAX_ACCURACY = 4;
/** A radar target's accuracy (m). */
export const RADAR_ACCURACY = 0.25;
/** Distances above this (m) are no use for trilateration (a receiver far off, or "unknown" as 999). */
export const MAX_RANGE = 25;

/** The people opted in (only they are ever read or shown). */
export function dotLinks(b: Building | null | undefined): PersonDotLink[] {
  return (b?.settings.person_dots?.people ?? []).filter((l) => l.on === true && typeof l.person === "string" && l.person.startsWith("person."));
}

// ---------------------------------------------------------------- the tracker's frame on the plan

/** plan = c · u + t in complex numbers (u the tracker point, its y negated when mirrored): turn, scale and move. */
export interface Similarity {
  cr: number;
  ci: number;
  tx: number;
  tz: number;
  mirror: boolean;
}

/** The transform two point pairs give, or null (no alignment: identity, or two points on top of each other). */
export function alignOf(al: TrackerAlign | null | undefined): Similarity | null {
  if (!al || !Array.isArray(al.tracker) || !Array.isArray(al.plan) || al.tracker.length < 2 || al.plan.length < 2) return null;
  const mirror = al.mirror === true;
  const u0: Vec2 = [al.tracker[0][0], mirror ? -al.tracker[0][1] : al.tracker[0][1]];
  const u1: Vec2 = [al.tracker[1][0], mirror ? -al.tracker[1][1] : al.tracker[1][1]];
  const [p0, p1] = al.plan;
  const ur = u1[0] - u0[0];
  const ui = u1[1] - u0[1];
  const den = ur * ur + ui * ui;
  if (!(den > 1e-9) || ![p0[0], p0[1], p1[0], p1[1]].every(Number.isFinite)) return null;
  const pr = p1[0] - p0[0];
  const pi = p1[1] - p0[1];
  // c = (p1 - p0) / (u1 - u0)
  const cr = (pr * ur + pi * ui) / den;
  const ci = (pi * ur - pr * ui) / den;
  return { cr, ci, tx: p0[0] - (cr * u0[0] - ci * u0[1]), tz: p0[1] - (cr * u0[1] + ci * u0[0]), mirror };
}

/** A tracker point on the plan (no transform: as it is). */
export function trackerToPlan(s: Similarity | null, x: number, y: number): Vec2 {
  if (!s) return [x, y];
  const v = s.mirror ? -y : y;
  return [s.cr * x - s.ci * v + s.tx, s.cr * v + s.ci * x + s.tz];
}

/** How much the transform scales lengths (an accuracy in tracker metres → plan metres). */
export const alignScale = (s: Similarity | null): number => (s ? Math.hypot(s.cr, s.ci) : 1);

// ---------------------------------------------------------------- reading the sources

const num = (v: unknown): number | null => {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v) : NaN;
  return Number.isFinite(n) ? n : null;
};

const clampAcc = (a: number) => Math.min(MAX_ACCURACY, Math.max(MIN_ACCURACY, a));

export interface XyFix {
  p: Vec2;
  /** Height (m) the tracker gives (its z), for the floor; null without. */
  height: number | null;
  /** Radius (m) the person is likely within. */
  acc: number;
}

/**
 * A point from an entity whose attributes carry x and y (m, the tracker's frame): ESPresense companion's device
 * trackers, any device_tracker or sensor with in-house x/y. Accuracy from `accuracy` (m) or `confidence` (0-100).
 */
export function readXy(states: HomeAssistant["states"], id: string, align: Similarity | null): XyFix | null {
  const st = states[id];
  if (!st || st.state === "unavailable" || st.state === "not_home" || st.state === "away") return null;
  const a = st.attributes ?? {};
  const x = num(a.x);
  const y = num(a.y);
  if (x === null || y === null) return null;
  const conf = num(a.confidence);
  const own = num(a.accuracy);
  const acc = own !== null && own > 0 ? own : conf !== null ? 0.5 + 2.5 * (1 - Math.min(100, Math.max(0, conf)) / 100) : 1;
  return { p: trackerToPlan(align, x, y), height: num(a.z), acc: clampAcc(acc * alignScale(align)) };
}

/** A distance sensor's reading in metres (cm / mm / ft converted), or null. */
export function readDistance(states: HomeAssistant["states"], id: string): number | null {
  const st = states[id];
  const v = st ? num(st.state) : null;
  if (v === null || v <= 0) return null;
  const unit = String(st!.attributes?.unit_of_measurement ?? "m").toLowerCase();
  const m = unit === "cm" ? v / 100 : unit === "mm" ? v / 1000 : unit === "ft" ? v * 0.3048 : unit === "in" ? v * 0.0254 : v;
  return m <= MAX_RANGE ? m : null;
}

/** The floor a tracker's height puts a person on: the highest whose floor lies at or below it (with a little slack). */
export function floorAt(b: Building, height: number): Floor | null {
  let best: Floor | null = null;
  for (const f of b.floors) if (f.elevation <= height + 0.4 && (!best || f.elevation > best.elevation)) best = f;
  return best ?? b.floors[0] ?? null;
}

// ---------------------------------------------------------------- trilateration

export interface Range {
  x: number;
  z: number;
  /** Distance (m). */
  d: number;
}

/**
 * The point whose distances to the receivers fit best (weighted least squares, Gauss-Newton with a little damping;
 * near receivers count more, as BLE distances grow noisier with range). Null below three usable receivers or with all
 * of them on one line. The accuracy is the fit's weighted RMS error.
 */
export function trilaterate(ranges: readonly Range[]): { p: Vec2; acc: number } | null {
  const rs = ranges.filter((r) => Number.isFinite(r.x) && Number.isFinite(r.z) && Number.isFinite(r.d) && r.d > 0 && r.d <= MAX_RANGE);
  if (rs.length < 3) return null;
  // spread of the receivers: on one line the fit has two answers
  let mx = 0;
  let mz = 0;
  for (const r of rs) {
    mx += r.x / rs.length;
    mz += r.z / rs.length;
  }
  let sxx = 0;
  let szz = 0;
  let sxz = 0;
  for (const r of rs) {
    sxx += (r.x - mx) ** 2;
    szz += (r.z - mz) ** 2;
    sxz += (r.x - mx) * (r.z - mz);
  }
  const det = sxx * szz - sxz * sxz;
  if (det < 1e-3 * Math.max(1e-6, (sxx + szz) ** 2) || sxx + szz < 0.01) return null;
  const w = rs.map((r) => 1 / Math.max(0.5, r.d) ** 2);
  // start at the receivers' middle, pulled towards the near ones
  let x = 0;
  let z = 0;
  let sw = 0;
  for (let i = 0; i < rs.length; i++) {
    const k = 1 / (rs[i].d + 0.3) ** 2;
    x += rs[i].x * k;
    z += rs[i].z * k;
    sw += k;
  }
  x /= sw;
  z /= sw;
  for (let it = 0; it < 40; it++) {
    let a = 0;
    let bq = 0;
    let c = 0;
    let gx = 0;
    let gz = 0;
    for (let i = 0; i < rs.length; i++) {
      const dx = x - rs[i].x;
      const dz = z - rs[i].z;
      const dist = Math.hypot(dx, dz) || 1e-6;
      const res = dist - rs[i].d;
      const jx = dx / dist;
      const jz = dz / dist;
      a += w[i] * jx * jx;
      bq += w[i] * jx * jz;
      c += w[i] * jz * jz;
      gx += w[i] * jx * res;
      gz += w[i] * jz * res;
    }
    const lambda = 1e-3 * (a + c);
    a += lambda;
    c += lambda;
    const d = a * c - bq * bq;
    if (Math.abs(d) < 1e-12) break;
    const sx = -(c * gx - bq * gz) / d;
    const sz = -(a * gz - bq * gx) / d;
    x += sx;
    z += sz;
    if (Math.hypot(sx, sz) < 1e-5) break;
  }
  let e = 0;
  let ws = 0;
  for (let i = 0; i < rs.length; i++) {
    const res = Math.hypot(x - rs[i].x, z - rs[i].z) - rs[i].d;
    e += w[i] * res * res;
    ws += w[i];
  }
  if (!Number.isFinite(x) || !Number.isFinite(z)) return null;
  return { p: [x, z], acc: clampAcc(Math.max(0.5, Math.sqrt(e / ws))) };
}

// ---------------------------------------------------------------- rooms

/** The room a point lies in, on a floor (null: none). */
export function roomAt(floor: Floor, p: Vec2): Room | null {
  for (const r of floor.rooms) if (r.points.length >= 3 && pointInPolygon(p, r.points)) return r;
  return null;
}

/**
 * A point kept in the rooms: inside one, it stays; outside all (a fix through the outer wall), it goes to the nearest
 * point of the nearest room, a little inside. A floor without rooms keeps it as it is.
 */
export function clampToRooms(floor: Floor, p: Vec2, inset = 0.2): { p: Vec2; room: Room | null } {
  const room = roomAt(floor, p);
  if (room || !floor.rooms.length) return { p, room };
  let best: { q: Vec2; d: number; r: Room } | null = null;
  for (const r of floor.rooms) {
    const pts = r.points;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      const dx = b[0] - a[0];
      const dz = b[1] - a[1];
      const l2 = dx * dx + dz * dz || 1;
      const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / l2));
      const q: Vec2 = [a[0] + t * dx, a[1] + t * dz];
      const d = Math.hypot(q[0] - p[0], q[1] - p[1]);
      if (!best || d < best.d) best = { q, d, r };
    }
  }
  if (!best) return { p, room: null };
  // a step from the edge towards a point well inside the room
  const mid = innerPoint(best.r.points);
  const l = Math.hypot(mid[0] - best.q[0], mid[1] - best.q[1]) || 1;
  const k = Math.min(1, inset / l);
  const q: Vec2 = [best.q[0] + (mid[0] - best.q[0]) * k, best.q[1] + (mid[1] - best.q[1]) * k];
  return { p: pointInPolygon(q, best.r.points) ? q : mid, room: best.r };
}

// ---------------------------------------------------------------- radar targets → people

export interface SeenTarget {
  /** Stable while the radar's slot stays: "<radar entity>#<slot>". */
  key: string;
  floorId: string;
  roomId: string | null;
  p: Vec2;
}

export interface Claimant {
  id: string;
  /** Where the person's room sensor puts them (null: no room known). */
  floorId: string | null;
  roomId: string | null;
  /** Where they are thought to be (a BLE fix, else the last dot), to tell targets apart. */
  anchor: { floorId: string; p: Vec2 } | null;
  /** The target that stood for them last time. */
  prevKey: string | null;
  /** The only person home: any target is theirs when nothing better says otherwise. */
  alone: boolean;
}

/**
 * Which radar target stands for which person. A target is taken once. In order: the target that was theirs before
 * (still in their room); the only target in their room, or the one nearest their anchor when the room has several
 * (several people in a room: nearest first, someone without an anchor waits); the only person home takes the target
 * nearest their anchor, or the one target there is. A person nothing fits keeps their room-level place.
 */
export function assignTargets(targets: readonly SeenTarget[], people: readonly Claimant[]): Map<string, SeenTarget> {
  const out = new Map<string, SeenTarget>();
  const used = new Set<string>();
  const take = (c: Claimant, t: SeenTarget) => {
    out.set(c.id, t);
    used.add(t.key);
  };
  const dist = (c: Claimant, t: SeenTarget) => (c.anchor && c.anchor.floorId === t.floorId ? Math.hypot(c.anchor.p[0] - t.p[0], c.anchor.p[1] - t.p[1]) : Infinity);
  const sameRoom = (c: Claimant, t: SeenTarget) => !!c.roomId && t.floorId === c.floorId && t.roomId === c.roomId;
  // 1. continuity: the same slot, unless the person's room says they left it
  for (const c of people) {
    if (!c.prevKey) continue;
    const t = targets.find((x) => x.key === c.prevKey && !used.has(x.key));
    if (t && (!c.roomId || sameRoom(c, t) || (c.alone && !c.roomId))) take(c, t);
  }
  // 2. by room
  const rooms = new Map<string, Claimant[]>();
  for (const c of people) {
    if (out.has(c.id) || !c.roomId || !c.floorId) continue;
    const k = `${c.floorId}/${c.roomId}`;
    rooms.set(k, [...(rooms.get(k) ?? []), c]);
  }
  for (const list of rooms.values()) {
    const free = () => targets.filter((t) => !used.has(t.key) && sameRoom(list[0], t));
    if (list.length === 1) {
      const c = list[0];
      const cand = free();
      if (!cand.length) continue;
      const near = cand.reduce((a, b) => (dist(c, b) < dist(c, a) ? b : a));
      take(c, Number.isFinite(dist(c, near)) ? near : cand.length === 1 ? cand[0] : cand.sort((a, b) => a.key.localeCompare(b.key))[0]);
      continue;
    }
    // several people in the room: nearest pairs first, only those with an anchor
    const pairs: [number, Claimant, SeenTarget][] = [];
    for (const c of list) for (const t of free()) if (Number.isFinite(dist(c, t))) pairs.push([dist(c, t), c, t]);
    pairs.sort((a, b) => a[0] - b[0]);
    for (const [, c, t] of pairs) if (!out.has(c.id) && !used.has(t.key)) take(c, t);
  }
  // 3. the only person home, no room known
  for (const c of people) {
    if (out.has(c.id) || !c.alone || c.roomId) continue;
    const cand = targets.filter((t) => !used.has(t.key));
    if (!cand.length) continue;
    const near = cand.reduce((a, b) => (dist(c, b) < dist(c, a) ? b : a));
    if (Number.isFinite(dist(c, near))) take(c, near);
    else if (cand.length === 1) take(c, cand[0]);
  }
  return out;
}

/** People at home: person entities whose state is home (or on). */
export function peopleHome(states: HomeAssistant["states"]): string[] {
  const out: string[] = [];
  for (const id in states) if (id.startsWith("person.") && (states[id].state === "home" || states[id].state === "on")) out.push(id);
  return out;
}

// ---------------------------------------------------------------- finding the sources (Settings)

/** Entities whose attributes carry x and y: candidates for a person's x/y source (their own name first). */
export function xyCandidates(states: HomeAssistant["states"], person: string): string[] {
  const slug = person.slice("person.".length);
  const out: string[] = [];
  for (const id in states) {
    if (!/^(device_tracker|sensor)\./.test(id)) continue;
    const a = states[id].attributes ?? {};
    if (num(a.x) !== null && num(a.y) !== null) out.push(id);
  }
  return out.sort((a, b) => Number(!a.includes(slug)) - Number(!b.includes(slug)) || a.localeCompare(b));
}

const slugOf = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "");

/**
 * Distance sensors of a person's devices and the placed receivers they are measured to: Bermuda's
 * `sensor.<device>_distance_to_<scanner>` with the scanner a placed device whose entity id or name has that slug.
 * Only sensors whose id carries `hint` (the person's or their device's slug) are taken.
 */
export function findDistances(hass: Pick<HomeAssistant, "states">, b: Building, hint: string): { sensor: string; receiver: string }[] {
  const want = slugOf(hint);
  if (!want) return [];
  const placed: { id: string; slugs: string[] }[] = [];
  for (const f of b.floors)
    for (const pl of f.placements) {
      const name = hass.states[pl.entity_id]?.attributes?.friendly_name;
      placed.push({ id: pl.entity_id, slugs: [slugOf(pl.entity_id.split(".")[1] ?? ""), typeof name === "string" ? slugOf(name) : ""].filter(Boolean) });
    }
  const out: { sensor: string; receiver: string }[] = [];
  for (const id in hass.states) {
    const m = /^sensor\.(.+?)_distance_to_(.+)$/.exec(id);
    if (!m || !m[1].includes(want)) continue;
    const scanner = m[2];
    const hit = placed.find((p) => p.slugs.some((s) => s === scanner || s.startsWith(`${scanner}_`) || scanner.startsWith(`${s}_`)));
    if (hit && !out.some((o) => o.receiver === hit.id)) out.push({ sensor: id, receiver: hit.id });
  }
  return out;
}
