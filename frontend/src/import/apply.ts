// Putting an imported plan into the home (#615): what the preview counts, a size check (a file read in the wrong
// unit), the scale fix, and the three ways in: a new home (the whole plan), new floors on top of this home, or the
// plan added to the floor being edited. Pure functions on plans; the editor stores the result as one undo step.

import { bounds, emptyBuilding, uid as newUid, type Building, type Floor, type Vec2 } from "../model.ts";
import { shiftBy, transformPlan } from "../plan-transform.ts";
import type { RawPlan } from "./builder.ts";

export type ImportMode = "home" | "floor" | "here";

export interface ImportStats {
  floors: number;
  rooms: number;
  walls: number;
  doors: number;
  windows: number;
  furniture: number;
}

export function importStats(b: Building): ImportStats {
  const f = b.floors;
  const sum = (count: (x: Floor) => number) => f.reduce((s, x) => s + count(x), 0);
  return {
    floors: f.length,
    rooms: sum((x) => x.rooms.length),
    walls: sum((x) => x.walls?.length ?? 0),
    doors: sum((x) => x.openings.filter((o) => o.type !== "window").length),
    windows: sum((x) => x.openings.filter((o) => o.type === "window").length) + (b.settings.roof?.windows?.length ?? 0),
    furniture: sum((x) => x.furniture.length),
  };
}

/** Every point of a floor that has a place in the plan (rooms, free walls, furniture, outdoor areas, devices). */
function floorPoints(f: Floor): Vec2[] {
  return [
    ...f.rooms.flatMap((r) => r.points),
    ...(f.walls ?? []).flatMap((w) => [w.a, w.b]),
    ...f.furniture.map((m) => [m.x, m.z] as Vec2),
    ...f.outdoor.flatMap((a) => a.points),
    ...f.placements.map((p) => [p.x, p.z] as Vec2),
  ];
}

/** The plan's width (x) and depth (z) in metres over all floors; null when it holds nothing. */
export function planExtent(b: Building, floors: readonly Floor[] = b.floors): { w: number; d: number } | null {
  const pts = floors.flatMap(floorPoints);
  if (!pts.length) return null;
  const r = bounds(pts);
  return { w: r.x1 - r.x0, d: r.z1 - r.z0 };
}

/** Smaller than this (longest side, metres) a home is likely read in too large a unit (metres for millimetres). */
export const SIZE_MIN = 2;
/** Larger than this a home is likely read in too small a unit (millimetres as metres). */
export const SIZE_MAX = 250;

export type SizeCheck = "ok" | "too_small" | "too_big";

export function sizeCheck(extent: { w: number; d: number } | null): SizeCheck {
  if (!extent) return "ok";
  const side = Math.max(extent.w, extent.d);
  return side < SIZE_MIN ? "too_small" : side > SIZE_MAX ? "too_big" : "ok";
}

/** The scale choices of the preview: what one unit of the plan as read is in metres. */
export const SCALES = [1, 0.001, 0.01, 0.1, 0.0254, 0.3048, 10, 100, 1000] as const;

/** The first scale that brings a plan of this size into the plausible range (1 when it is there already). */
export function suggestScale(extent: { w: number; d: number } | null): number {
  if (!extent || sizeCheck(extent) === "ok") return 1;
  const side = Math.max(extent.w, extent.d);
  // the metric steps first: most wrong units are millimetres or centimetres read as metres
  for (const k of [0.001, 0.01, 0.1, 10, 100, 1000]) if (sizeCheck({ w: side * k, d: 0 }) === "ok" && side * k >= 4) return k;
  return 1;
}

/** A copy of a plan as read with every length times `k` (the file's unit was not metres). */
export function scaleRaw(raw: RawPlan, k: number): RawPlan {
  if (k === 1) return raw;
  const p = (v: Vec2): Vec2 => [v[0] * k, v[1] * k];
  const n = (v: number | null | undefined) => (v == null ? v : v * k);
  return {
    ...raw,
    floors: raw.floors.map((f) => ({
      ...f,
      elevation: f.elevation * k,
      height: n(f.height),
      ...(f.knee_wall !== undefined ? { knee_wall: f.knee_wall * k } : {}),
      ...(f.roof_windows ? { roof_windows: f.roof_windows.map((w) => ({ ...w, at: p(w.at), width: w.width * k, height: w.height * k })) } : {}),
      rooms: f.rooms.map((r) => ({ ...r, points: r.points.map(p) })),
      walls: f.walls.map((w) => ({ ...w, a: p(w.a), b: p(w.b), thickness: n(w.thickness), height: n(w.height) })),
      openings: f.openings.map((o) => ({ ...o, at: p(o.at), ...(o.hinge ? { hinge: p(o.hinge) } : {}), width: o.width * k, height: o.height * k, sill: o.sill * k, ...(o.shape_low !== undefined ? { shape_low: o.shape_low * k } : {}) })),
      furniture: f.furniture.map((m) => ({ ...m, x: m.x * k, z: m.z * k, w: m.w * k, d: m.d * k, h: m.h * k, y: n(m.y) ?? undefined })),
      labels: f.labels?.map((l) => ({ ...l, at: p(l.at) })),
      ...(f.outdoor ? { outdoor: f.outdoor.map((a) => ({ ...a, points: a.points.map(p), height: n(a.height) ?? undefined })) } : {}),
    })),
    ...(raw.roof ? { roof: { ...raw.roof, overhang: n(raw.roof.overhang) ?? undefined, ...(raw.roof.eave !== undefined ? { eave: raw.roof.eave * k } : {}), sections: raw.roof.sections?.map((s) => ({ ...s, from: p(s.from), to: p(s.to), eave: n(s.eave) ?? undefined })) } } : {}),
    ...(raw.unsure ? { unsure: raw.unsure.map((u) => ({ ...u, at: u.at && p(u.at) })) } : {}),
  };
}

/** Does the floor hold anything (rooms, walls, items, devices, outdoor areas)? */
export function floorUsed(f: Floor): boolean {
  return f.rooms.length > 0 || (f.walls?.length ?? 0) > 0 || f.furniture.length > 0 || f.placements.length > 0 || f.outdoor.length > 0;
}

/**
 * A copy of a floor with new ids for the floor and everything on it that has one (rooms, openings, free walls,
 * furniture, outdoor areas), and every reference to them (an opening's room and wall …) changed to match: the same
 * file imported twice, or a plan exported from this home, never clashes with what is there.
 */
export function withNewIds(floor: Floor, uid: (prefix: string) => string = newUid): Floor {
  const ids = new Map<string, string>();
  const take = (id: string | undefined, prefix: string) => {
    if (id && !ids.has(id)) ids.set(id, uid(prefix));
  };
  take(floor.id, "floor");
  for (const r of floor.rooms) take(r.id, "room");
  for (const o of floor.openings) take(o.id, "opening");
  for (const w of floor.walls ?? []) take(w.id, "wall");
  for (const m of floor.furniture) take(m.id, "furniture");
  for (const a of floor.outdoor) take(a.id, "outdoor");
  const swap = (v: unknown): unknown => {
    if (typeof v === "string") return ids.get(v) ?? v;
    if (Array.isArray(v)) return v.map(swap);
    if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, swap(x)]));
    return v;
  };
  return swap(floor) as Floor;
}

/** The imported floors as the home's next floors; an imported floor is never linked to a Home Assistant floor here. */
function prepared(imported: readonly Floor[], uid: (prefix: string) => string): Floor[] {
  return imported.map((f) => ({ ...withNewIds(structuredClone(f), uid), ha_floor: null }));
}

/**
 * New floors from the import. An empty home (no floor, or only floors with nothing on them) takes the imported floors
 * as they are, in place of its empty ones; otherwise they go on top of the highest floor, keeping their spacing.
 */
export function addFloors(doc: Building, imported: readonly Floor[], uid: (prefix: string) => string = newUid, tag = ""): { building: Building; floorId: string | null } {
  const next = structuredClone(doc);
  const floors = prepared(imported, uid);
  if (!floors.length) return { building: next, floorId: null };
  if (!next.floors.some(floorUsed)) {
    // the empty first floor stands for a Home Assistant floor already: the lowest imported floor keeps that link
    const ha = next.floors.find((f) => f.ha_floor)?.ha_floor ?? null;
    const sorted = [...floors].sort((a, b) => a.elevation - b.elevation);
    if (ha) sorted[0].ha_floor = ha;
    next.floors = sorted;
    return { building: next, floorId: sorted[0].id };
  }
  // a name the home has already ("Ground floor" twice) takes the file's name, or a number, so the floor menu tells them apart
  const taken = new Set(next.floors.map((f) => f.name.trim().toLowerCase()));
  for (const f of floors) {
    let name = f.name;
    for (let i = 2; taken.has(name.trim().toLowerCase()); i++) name = `${f.name} (${tag && i === 2 ? tag : tag ? `${tag} ${i - 1}` : i})`;
    taken.add(name.trim().toLowerCase());
    f.name = name;
  }
  const top = next.floors.reduce((a, b) => (b.elevation > a.elevation ? b : a));
  const low = Math.min(...floors.map((f) => f.elevation));
  const lift = top.elevation + top.height - low;
  for (const f of floors) f.elevation = Math.round((f.elevation + lift) * 1000) / 1000;
  next.floors.push(...floors);
  next.floors.sort((a, b) => a.elevation - b.elevation);
  return { building: next, floorId: floors[0].id };
}

/** The gap between what a floor holds and a plan added beside it (metres). */
const BESIDE_GAP = 1;

/**
 * The imported floor added to a floor of the home. On a floor that holds something already it goes beside it (to the
 * right, top edges level), so nothing is drawn over; it can be moved from there with the selection. `shifted` tells.
 */
export function addToFloor(doc: Building, floorId: string, imported: Floor, uid: (prefix: string) => string = newUid): { building: Building; shifted: boolean } {
  const next = structuredClone(doc);
  const target = next.floors.find((f) => f.id === floorId);
  if (!target) return { building: next, shifted: false };
  const [floor] = prepared([imported], uid);
  const have = floorPoints(target);
  const add = floorPoints(floor);
  let shifted = false;
  if (have.length && add.length) {
    const a = bounds(have);
    const b = bounds(add);
    const dx = a.x1 + BESIDE_GAP - b.x0;
    const dz = a.z0 - b.z0;
    // a temporary home of that one floor: transformPlan moves everything on it, as the floor tools do
    const tmp = { ...emptyBuilding(), floors: [floor] };
    tmp.settings = { ...tmp.settings, roof: { ...tmp.settings.roof, type: "none" } };
    transformPlan(tmp, [floor.id], shiftBy(dx, dz));
    shifted = true;
  }
  target.rooms.push(...floor.rooms);
  target.openings.push(...floor.openings);
  target.furniture.push(...floor.furniture);
  target.placements.push(...floor.placements.filter((p) => !next.floors.some((f) => f.placements.some((q) => q.entity_id === p.entity_id))));
  target.outdoor.push(...floor.outdoor);
  if (floor.walls?.length) target.walls = [...(target.walls ?? []), ...floor.walls];
  return { building: next, shifted };
}

/** The whole imported plan as a home of its own: a copy with fresh ids. */
export function asNewHome(imported: Building, uid: (prefix: string) => string = newUid): Building {
  const next = structuredClone(imported);
  next.floors = next.floors.map((f) => withNewIds(f, uid));
  return next;
}

/** A home's name from the file's name: "Our flat.sh3d" -> "Our flat". */
export function homeNameOf(fileName: string): string {
  const base = fileName.replace(/\.[^.]+$/, "").replace(/[_]+/g, " ").trim();
  return base.slice(0, 60) || "Imported home";
}
