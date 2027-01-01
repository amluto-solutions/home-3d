// A home that is a flat (public #7): which floor it is on and how many the building has (`settings.home_flat`). The other
// floors are one part of the building below and one above it; they are no floors of the plan, so no list shows them. With the
// neighbourhood from the map on, it takes the outline the map has for the building, and the street lies that many
// floors down. Pure code; the viewer draws it (viewer/flat-block.ts).

import { groundLevel, levelFloor, type Building, type Floor, type Vec2 } from "./model.ts";
import { boxMiddle, hull, mapToPlan, ownOutline } from "./surroundings.ts";

export interface FlatHome {
  /** The floor it is on; 0 = the ground floor. */
  floor: number;
  /** How many floors the building has. */
  floors: number;
}

export const FLAT_FLOORS_MAX = 60;

const inner = (f: Floor) => f.rooms.filter((r) => !r.outdoor && r.points.length >= 3);

/** How many floors the home itself has. */
export const ownFloors = (b: Pick<Building, "floors">): number => Math.max(1, b.floors.filter((f) => inner(f).length).length);

/** The flat's place in its building; null for a house. The building always has room for the home's own floors. */
export function flatOf(b: Building | null | undefined): FlatHome | null {
  const f = b?.settings.home_flat;
  if (!b || !f) return null;
  const whole = (v: unknown, least: number) => Math.min(FLAT_FLOORS_MAX, Math.max(least, Math.round(Number(v)) || 0));
  const floor = whole(f.floor, 0);
  return { floor, floors: whole(f.floors, floor + ownFloors(b)) };
}

/** The bottom and the top of the home's own floors, and how high one floor of the building is. */
function storeys(b: Building): { low: number; top: number; each: number } {
  const own = b.floors.filter((f) => inner(f).length);
  const list = own.length ? own : b.floors;
  const low = Math.min(...list.map((f) => f.elevation));
  const high = Math.max(...list.map((f) => f.elevation + f.height)) + 0.3;
  return { low, top: high, each: Math.min(6, Math.max(2.2, (high - low) / Math.max(1, list.length))) };
}

/** How far below the home's level the street lies (m); 0 for a house and a flat on the ground floor. */
export function flatDrop(b: Building | null | undefined): number {
  const f = flatOf(b);
  if (!b || !f?.floor || !b.floors.length) return 0;
  return f.floor * storeys(b).each;
}

export interface FlatBlock {
  p: Vec2[];
  /** The two blocks, from … to (m, in the plan's heights); null: there is no floor there. */
  below: [number, number] | null;
  above: [number, number] | null;
  /** The height of one floor. */
  each: number;
  /** The outline is the map's (true), or the one around the home itself. */
  map: boolean;
  /** How many floors the two blocks have. */
  count: { below: number; above: number };
  /** Where the home's own storey begins and ends. */
  own: [number, number];
  /** The middle of the wall with the entrance: the one nearest to a street of the map, else the longest. */
  door: Vec2;
}

/** What stands around the home: the building's outline and how far it goes down and up. Null for a house. */
export function flatBlock(b: Building | null | undefined): FlatBlock | null {
  const f = flatOf(b);
  if (!b || !f || !b.floors.some((x) => inner(x).length)) return null;
  const { low, top, each } = storeys(b);
  const gf = levelFloor(b);
  const street = low - f.floor * each + (gf ? Math.min(0, groundLevel(gf)) : 0);
  const over = f.floors - f.floor - ownFloors(b);
  const mapped = ownOutline(b);
  const p = mapped ?? around(b);
  if (p.length < 3 || (!f.floor && over <= 0)) return null;
  return { p, below: f.floor ? [street, low - 0.3] : null, above: over > 0 ? [top, top + over * each] : null, each, map: !!mapped, count: { below: f.floor, above: Math.max(0, over) }, own: [low - 0.3, top], door: doorSide(b, p, !!mapped) };
}

/** The wall the entrance is in, by its middle. */
function doorSide(b: Building, p: Vec2[], mapped: boolean): Vec2 {
  const sides = p.map((a, i) => {
    const c = p[(i + 1) % p.length];
    return { m: [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2] as Vec2, l: Math.hypot(c[0] - a[0], c[1] - a[1]) };
  });
  const longest = sides.reduce((a, s) => (s.l > a.l + 0.01 || (s.l > a.l - 0.01 && s.m[1] > a.m[1]) ? s : a));
  const s = b.settings.surroundings;
  const streets = mapped && s ? s.ways.filter((w) => w.k === "road").map((w) => w.p.map((q) => mapToPlan(s, b.settings.north ?? 0, q))) : [];
  // (a short piece of wall is no front, however near the street is)
  const fronts = sides.filter((x) => x.l > Math.min(4, longest.l * 0.6));
  let best = longest.m;
  let near = Infinity;
  for (const f of fronts)
    for (const w of streets)
      for (let i = 0; i + 1 < w.length; i++) {
        const [a, c] = [w[i], w[i + 1]];
        const [dx, dz] = [c[0] - a[0], c[1] - a[1]];
        const t = Math.max(0, Math.min(1, ((f.m[0] - a[0]) * dx + (f.m[1] - a[1]) * dz) / (dx * dx + dz * dz || 1)));
        const d = Math.hypot(a[0] + dx * t - f.m[0], a[1] + dz * t - f.m[1]);
        if (d < near) [near, best] = [d, f.m];
      }
  return best;
}

/** From how far away (m) one sees the whole building; 0 without one. */
export const flatReach = (f: FlatBlock | null): number => (f ? ((f.above?.[1] ?? f.below![1]) - (f.below?.[0] ?? f.above![0])) * 2 : 0);

/** Without a map: the outline around the home's rooms, out to the outer faces of its walls. */
function around(b: Building): Vec2[] {
  const ring = hull(b.floors.flatMap((f) => inner(f).flatMap((r) => r.points)));
  if (ring.length < 3) return [];
  const [cx, cz] = boxMiddle(ring);
  const wall = (b.settings.wall_exterior ?? 0.3) + 0.02;
  return ring.map(([x, z]): Vec2 => [x + Math.sign(x - cx) * wall, z + Math.sign(z - cz) * wall]);
}
