// Which pictures Share offers (#829), and from where they are taken. The first is what was on the screen; then the home
// from outside with everything closed, by day and at night; the open floor from a good side; and the rooms that have most
// to show. Pure choices from the private copy of the plan (private-plan.ts), tested in node.

import { isHole, pointInPolygon, type Building, type Floor, type OutdoorArea, type Room, type Vec2 } from "../model.ts";
import { frame, spread, type Framing, type Point } from "./turn.ts";

/** By day, at night with the lamps on, or as it was on the screen. */
export type Light = "day" | "evening" | "now";

export interface Shot {
  id: string;
  kind: "now" | "outside" | "floor" | "room";
  light: Light;
  floorId: string | null;
  roomId: string | null;
  /** The floors pulled apart. */
  explode: boolean;
  roof: boolean;
  /** Every wall stands, also those on the camera's side: the home as one sees it from the street. */
  closed: boolean;
}

/** What the 3D view showed when Share was pressed. */
export interface Seen {
  floorId: string | null;
  roomId: string | null;
  explode: boolean;
  roof: boolean;
}

// ---------------------------------------------------------------------------------------------- rooms worth a picture

// What a room is for shows in its furniture, never in its name (names stay out of the picture and are in any language).
// The ids of the packs' items are English: "pack:amluto.living:fabric_sofa_3_seater" -> "fabric_sofa_3_seater".
const PURPOSE: readonly RegExp[] = [
  /sofa|armchair|recliner|chaise|fireplace|log_burner|piano|pool_table|cinema/,
  /(^|_)(bed|cot|bunk|crib)(_|$)/,
  /kitchen|(^|_)(island|hob|stove|oven|cooker)(_|$)|base_unit|sink_unit/,
  /dining|^table(_round)?$|conference/,
  /desk|office_chair|gaming_chair|monitor/,
  /treadmill|weight_bench|exercise|arcade|drum_kit|guitar/,
];
/** (a bed's table, its throw and its lamp are no bed) */
const NOT_BED = /bedside|throw|rug|bench|tray|cat_|dog_|pet_/;
const TOILET = /(^|_)(wc|toilet|bidet|urinal)(_|$)/;
/** Things that are put away: a room full of them is a store. */
const STORED = /shelving|crate|wheelie|storage_box|bicycle|(^|_)bike(_|$)|ladder|mower|toolbox|tool_|boiler|cylinder|laundry|washing_machine|dryer|ironing|vacuum/;
const LAMP = /lamp|led_strip|pendant|chandelier|lantern|spot/;

const bare = (type: string) => type.slice(type.lastIndexOf(":") + 1);

const area = (p: readonly Vec2[]) => Math.abs(p.reduce((s, [x, z], i) => s + x * p[(i + 1) % p.length]![1] - p[(i + 1) % p.length]![0] * z, 0)) / 2;

const narrow = (p: readonly Vec2[]) => {
  const side = (k: 0 | 1) => Math.max(...p.map((q) => q[k])) - Math.min(...p.map((q) => q[k]));
  // the mean width of a bent corridor, not the box round it
  return Math.min(side(0), side(1), area(p) / Math.max(side(0), side(1)));
};

/** The fewest different things a room must hold: less looks empty. */
const FEW = 5;

/**
 * How much a room has to show; 0: it is no picture (a cupboard, a hall, a toilet, a store, an empty room).
 * The rule: a room of 6 m² or more, at least 1.9 m wide, without a toilet, with something people sit, sleep, cook, eat or
 * work at and five different things or more. Then every different thing counts one, a lamp two (they make the light),
 * a colour of its own one, a purpose three (a kitchen with a dining table shows more than a kitchen); what is stored counts against it.
 */
export function roomWorth(room: Pick<Room, "points">, furniture: Floor["furniture"]): { worth: number; purpose: number } {
  const none = { worth: 0, purpose: -1 };
  if (room.points.length < 3) return none;
  const size = area(room.points);
  if (size < 6 || narrow(room.points) < 1.9) return none;
  const things = furniture.filter((f) => pointInPolygon([f.x, f.z], room.points));
  const types = [...new Set(things.map((f) => bare(f.type)))];
  if (types.length < FEW || types.some((t) => TOILET.test(t))) return none;
  const purposes = PURPOSE.map((p, i) => things.filter((f) => p.test(bare(f.type)) && !(i === 1 && NOT_BED.test(bare(f.type)))).length);
  const kinds = purposes.filter(Boolean).length;
  if (!kinds) return none;
  const stored = things.filter((f) => STORED.test(bare(f.type))).length;
  if (stored > things.length / 3) return none;
  const lamps = things.filter((f) => LAMP.test(bare(f.type))).length;
  const colours = new Set(things.flatMap((f) => Object.values(f.colors ?? {}))).size;
  const worth = (Math.min(24, types.length) + 2 * Math.min(6, lamps) + Math.min(5, colours) + 3 * Math.min(3, kinds) - 1.5 * stored) * Math.min(1, size / 12);
  return { worth: Math.max(0, worth), purpose: PURPOSE.findIndex((_, i) => purposes[i]) };
}

/** The rooms to show, best first: up to `most`, of different purposes where the home has them, none far behind the best. */
export function bestRooms(floors: readonly Floor[], most: number, not: string | null = null): { floorId: string; roomId: string }[] {
  const all = floors.flatMap((fl) => fl.rooms.filter((r) => r.id !== not).map((r) => ({ floorId: fl.id, roomId: r.id, ...roomWorth(r, fl.furniture) }))).filter((r) => r.worth > 0);
  const top = Math.max(0, ...all.map((r) => r.worth));
  const out: typeof all = [];
  while (out.length < most) {
    const left = all.filter((r) => !out.includes(r)).map((r) => ({ r, w: r.worth * (out.some((o) => o.purpose === r.purpose) ? 0.6 : 1) }));
    const next = left.reduce<(typeof left)[number] | null>((a, b) => (a && a.w >= b.w ? a : b), null);
    if (!next || next.w < top * 0.35) break;
    out.push(next.r);
  }
  return out.map(({ floorId, roomId }) => ({ floorId, roomId }));
}

/** The floor with the most to show. */
export function bestFloor(floors: readonly Floor[]): string | null {
  const worth = (fl: Floor) => fl.rooms.reduce((s, r) => s + roomWorth(r, fl.furniture).worth, 0);
  return floors.reduce<Floor | null>((a, b) => (a && worth(a) >= worth(b) ? a : b), null)?.id ?? null;
}

/** The pictures of a home, in the order they are offered: 4 to 7, never the same one twice. */
export function shotsOf(floors: readonly Floor[], seen: Seen, dark: boolean): Shot[] {
  const real = floors.filter((f) => f.rooms.some((r) => r.points.length >= 3));
  const base = { roomId: null, explode: false, roof: false, closed: false };
  const out: Shot[] = [{ id: "now", kind: "now", light: "now", ...seen, closed: false }];
  for (const light of ["day", "evening"] as const) out.push({ ...base, id: `outside|${light}`, kind: "outside", light, floorId: null, roof: true, closed: true });
  const floorId = seen.floorId ?? bestFloor(real);
  // (a floor that was on the screen comes in the other light)
  if (floorId) out.push({ ...base, id: `floor|${floorId}`, kind: "floor", light: seen.floorId && !seen.roomId ? "day" : "evening", floorId });
  for (const r of bestRooms(real, 3, seen.roomId)) out.push({ ...base, id: `room|${r.roomId}`, kind: "room", light: dark ? "evening" : "day", ...r });
  return out;
}

/** What a person may choose by hand (#849): a floor or the whole house, its roof, and the light. */
export interface Wish {
  floorId?: string | null;
  roof?: boolean;
  light?: "day" | "evening";
}

/** The picture before, changed as wished. A room stays the subject until a floor or the house is chosen. */
export function wished(from: Shot, w: Wish, dark: boolean): Shot {
  const light = w.light ?? (from.light === "now" ? (dark ? "evening" : "day") : from.light);
  const roomId = w.floorId === undefined && w.roof === undefined ? from.roomId : null;
  const floorId = w.floorId === undefined ? (w.roof === undefined ? from.floorId : null) : w.floorId;
  const whole = !floorId;
  // the whole house comes with its roof, unless it was taken off
  const roof = whole && (w.roof ?? (from.floorId || from.kind === "now" ? true : from.roof));
  const kind = roomId ? "room" : roof ? "outside" : "floor";
  // the names of shotsOf: a picture that is offered already is that picture
  const id = kind === "outside" ? `outside|${light}` : `own|${roomId ?? floorId ?? "open"}|${light}`;
  return { id, kind, light, floorId, roomId, explode: false, roof, closed: roof };
}

/** The same picture among those offered, or null. */
export const sameShot = (shots: readonly Shot[], s: Shot): Shot | null => shots.find((o) => o.light === s.light && o.kind === s.kind && o.floorId === s.floorId && o.roomId === s.roomId && o.roof === s.roof && o.explode === s.explode) ?? null;

// ---------------------------------------------------------------------------------------------- where the camera stands

/** The front of the home, as the angle a camera before it stands at: its outer door nearest to a path or a drive. */
export function frontOf(b: Pick<Building, "floors">): number | null {
  const ground = [...b.floors].sort((p, q) => p.elevation - q.elevation).find((f) => f.elevation > -1 && f.openings.length);
  if (!ground) return null;
  const ways = (ground.outdoor ?? []).filter((a: OutdoorArea) => (a.type === "path" || a.type === "driveway") && a.points.length > 2);
  const drive = (a: OutdoorArea) => (a.type === "driveway" ? 0.6 : 0);
  const away = (p: Vec2) =>
    Math.min(
      6,
      ...ways.map((w) => drive(w) + (pointInPolygon(p, w.points) ? 0 : Math.min(...w.points.map((a, i) => {
        const c = w.points[(i + 1) % w.points.length]!;
        const [ex, ez] = [c[0] - a[0], c[1] - a[1]];
        const t = Math.min(1, Math.max(0, ((p[0] - a[0]) * ex + (p[1] - a[1]) * ez) / (ex * ex + ez * ez || 1)));
        return Math.hypot(a[0] + ex * t - p[0], a[1] + ez * t - p[1]);
      })))),
    );
  let best: { cost: number; theta: number } | null = null;
  for (const o of ground.openings) {
    if (o.type === "window" || o.wall || isHole(o)) continue;
    const pts = ground.rooms.find((r) => r.id === o.room_id)?.points;
    const a = pts?.[o.edge];
    if (!pts || !a) continue;
    const c = pts[(o.edge + 1) % pts.length]!;
    const len = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1;
    const [ux, uz] = [(c[0] - a[0]) / len, (c[1] - a[1]) / len];
    const mid: Vec2 = [a[0] + ux * o.offset, a[1] + uz * o.offset];
    const side = pointInPolygon([mid[0] + uz * 0.1, mid[1] - ux * 0.1], pts) ? -1 : 1;
    const n: Vec2 = [uz * side, -ux * side];
    const before: Vec2 = [mid[0] + n[0] * 0.8, mid[1] + n[1] * 0.8];
    if (ground.rooms.some((r) => r.points.length > 2 && pointInPolygon(before, r.points))) continue;
    // a garage door, a glazed or wide garden door and a side door on the drive are no front door; one with a lock may be
    const cost = away(before) + (o.type === "garage" ? 3 : 0) + (o.width > 1.6 || o.style === "glass" || o.style === "sliding" ? 1.5 : 0) + (o.style?.startsWith("front") || o.style?.startsWith("sidelight") ? -0.6 : 0) + (o.lock ? -0.5 : 0) + (o.width < 0.85 ? 0.2 : 0);
    if (!best || cost < best.cost - 1e-6) best = { cost, theta: Math.atan2(n[0], n[1]) };
  }
  return best?.theta ?? null;
}

/**
 * How much of what stands between the camera and a room are walls to other rooms (0 to 1). An outer wall is cut low for
 * the picture; a wall inside the house keeps its top edge and its doors, and they lie across the room.
 */
export function walledIn(floor: Pick<Floor, "rooms">, roomId: string): (theta: number) => number {
  const room = floor.rooms.find((r) => r.id === roomId);
  const pts = room?.points ?? [];
  const walls = pts.map((a, i) => {
    const b = pts[(i + 1) % pts.length]!;
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const [nx, nz] = [(b[1] - a[1]) / len, -(b[0] - a[0]) / len];
    const mid: Vec2 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const side = pointInPolygon([mid[0] + nx * 0.05, mid[1] + nz * 0.05], pts) ? -1 : 1;
    const beyond: Vec2 = [mid[0] + nx * side * 0.5, mid[1] + nz * side * 0.5];
    return { len, n: [nx * side, nz * side] as const, inner: floor.rooms.some((r) => r !== room && r.points.length > 2 && pointInPolygon(beyond, r.points)) };
  });
  return (theta) => {
    let [all, inner] = [0, 0];
    for (const w of walls) {
      const near = w.len * Math.max(0, w.n[0] * Math.sin(theta) + w.n[1] * Math.cos(theta) - 0.1);
      all += near;
      if (w.inner) inner += near;
    }
    return all ? inner / all : 0;
  };
}

export interface Side {
  theta: number;
  phi: number;
}

const turnOf = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

/** The sides a picture may be taken from, with what each costs (a share of its size): the format chooses the one that shows most. */
export function sidesOf(shot: Pick<Shot, "kind">, live: Side, front: number | null, aspect: number, walled: (theta: number) => number = () => 0): (Side & { cost: number })[] {
  const tall = aspect < 0.8;
  const wide = aspect > 1.25;
  if (shot.kind === "now") {
    // the same direction as on the screen; how steep may give way to the format
    const steps = tall ? [0, -0.1, -0.2, -0.3] : wide ? [0, 0.1, 0.2, 0.3] : [0];
    return steps.map((s) => ({ theta: live.theta, phi: Math.min(1.25, Math.max(0.42, live.phi + s)), cost: Math.abs(s) * 0.25 }));
  }
  const round = (n: number) => Array.from({ length: n }, (_, i) => (2 * Math.PI * i) / n);
  if (shot.kind === "outside") {
    const to = front ?? live.theta;
    // low enough for the sky over the roof, from a corner of the front
    const best = tall ? 1.34 : 1.3;
    return [-0.75, -0.6, -0.45, -0.3, 0.3, 0.45, 0.6, 0.75].flatMap((t) => [best - 0.08, best].map((phi) => ({ theta: to + t, phi, cost: 0.5 * Math.abs(Math.abs(t) - 0.5) + 0.5 * (best - phi) })));
  }
  if (shot.kind === "floor") return round(24).flatMap((theta) => [0.5, 0.65, 0.8].map((phi) => ({ theta, phi, cost: 0.06 * turnOf(theta, live.theta) + 0.3 * Math.abs(phi - 0.65) })));
  return round(24).flatMap((theta) => [0.66, 0.8, 0.92].map((phi) => ({ theta, phi, cost: 0.03 * turnOf(theta, live.theta) + 0.3 * Math.abs(phi - 0.8) + 0.1 * walled(theta) })));
}

/** The side of those offered from which the subject covers most of the picture. */
export function bestSide(points: (theta: number) => readonly Point[], sides: readonly (Side & { cost: number })[], o: { aspect: number; fov: number }): Side & { framing: Framing } {
  let best: (Side & { framing: Framing }) | null = null;
  let most = -Infinity;
  for (const { theta, phi, cost } of sides) {
    const pts = points(theta);
    const framing = frame(pts, { ...o, theta, phi });
    const [w, h] = spread(pts, framing, { ...o, theta, phi });
    const v = Math.sqrt(w * h) * (1 - cost);
    if (v > most) [most, best] = [v, { theta, phi, framing }];
  }
  return best ?? { theta: 0, phi: 1, framing: { target: [0, 1, 0], radius: 12 } };
}
