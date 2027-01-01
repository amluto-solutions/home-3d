// What is wrong with a plan in the import format (#695): rooms that overlap, doors on no wall, items in no room and so
// on, each with its place. An AI cannot see the preview, so every finding has an English `text` that names the place and
// the numbers; the window shows its own words by `code` with `vars`. The codes are the same as the server's (the AI agent
// part): tests/fixtures/agent-plans/*.json holds plans with the codes both must find. Pure logic on the draft as written.

import { ROOF_SHAPES, centroid, FURNITURE_SIZE, pointInPolygon, polygonArea, type FurnitureType, type Vec2 } from "../model.ts";
import { DOOR, DRAFT_LIMITS, entityId, floorElevation, floorName, floorUnder, FLOOR_HEIGHT, inRoof, isObject, kneeWall, num, objects, outline, point, readUnsure, roofLights, text, unitOf, WINDOW, type Json } from "./draft.ts";
import { cleanPolygon } from "./geom.ts";

/** Every threshold of the checks, in metres and square metres. */
export const CHECK = {
  /** Two rooms overlap from this area on, when it is also more than this share of the smaller one. */
  overlapArea: 0.1,
  overlapShare: 0.02,
  /** A door or window belongs to a wall at most this far away. */
  wallReach: 0.35,
  /** Slack for "wider than its wall". */
  widthSlack: 0.01,
  /** A room smaller than this needs no door (a shaft, a cupboard). */
  smallRoom: 1,
  /** An opening also belongs to the rooms whose edge is at most this much farther away than the nearest (measured at the walls' inner faces: `wallReach`). */
  sharedWall: 0.05,
  /** Two rooms' parallel edges this far apart are meant to be one wall; they run along each other for at least `gapRun`. */
  gapMin: 0.02,
  gapMax: 0.35,
  gapRun: 0.3,
  /** Sine of the largest angle between "parallel" edges (about 2 degrees). */
  parallel: 0.035,
  /** Plausible sizes: a floor's longer side, a room's area. */
  floorMin: 2,
  floorMax: 250,
  roomMax: 200,
  /** Two doors or windows in one wall share more than this, across and up. */
  openingSlack: 0.02,
  openingRise: 0.05,
  /** An item whose middle is this close to a room still counts as inside (a radiator on the wall line). */
  itemSlack: 0.05,
  /** Two items overlap when they share more than this part of the smaller one. */
  itemShare: 0.25,
  /** An item this far above the floor hangs on a wall or stands on something. */
  lifted: 0.05,
  /** A floor may start this much below the top of the one under it (a split level). */
  levelSlack: 0.5,
  /** How far to both sides of a door to look for a room: an outer wall has one on one side only. */
  outerProbe: 0.25,
  outerProbeInner: 0.6,
  /** An item reaches this far past the outline of the room its middle stands in. */
  throughWall: 0.15,
  /** In front of a door: this deep from the wall line, covering more than this share of its width. */
  doorClear: 0.5,
  doorShare: 0.25,
  /** What stands in front of a door: from the floor up to this, and taller than this. */
  doorFloor: 0.3,
  doorTall: 0.3,
  /** A passage wider than this is no door anything can block. */
  wideOpening: 1.5,
  /** More findings than this are not listed. */
  max: 300,
} as const;

export type Level = "error" | "warning" | "hint";

/** The level of every code; also the order they are listed in. */
export const CHECK_LEVELS = {
  no_floors: "error",
  no_rooms: "error",
  room_bad_outline: "error",
  rooms_overlap: "error",
  opening_off_wall: "error",
  opening_too_wide: "error",
  roof_window_off_roof: "error",
  room_no_door: "warning",
  room_gap: "warning",
  size_odd: "warning",
  openings_overlap: "warning",
  item_outside: "warning",
  items_overlap: "warning",
  item_through_wall: "warning",
  door_blocked: "warning",
  item_unknown: "warning",
  entity_unknown: "warning",
  floor_levels: "warning",
  room_no_window: "hint",
  no_entrance: "hint",
  no_roof: "hint",
  attic_in_roof: "hint",
  unsure: "hint",
} as const satisfies Record<string, Level>;
export type CheckCode = keyof typeof CHECK_LEVELS;

export interface Finding {
  code: CheckCode;
  level: Level;
  /** The floor's name ("" for the whole plan) and its place in the file's list (-1). */
  floor: string;
  floor_index: number;
  room?: string;
  /** Where, in the file's own units and coordinates. */
  at?: Vec2;
  /** Plain English for the AI. */
  text: string;
  /** For the window's own words: names as written, lengths in metres (`m`, `m2`), an area in square metres. */
  vars: { name?: string; other?: string; m?: number; m2?: number; area?: number; text?: string; kind?: "door" | "window"; side?: Side };
}

export interface CheckOptions {
  /** Whether the library has an item type ("pack:<pack>:<item>" or a built-in kind); left out: not checked. */
  knownItem?: (type: string) => boolean;
  /** The library's own name for an item type, for the window's words (the AI keeps the type it wrote). */
  itemName?: (type: string) => string | null;
  /** Whether the library has something for a description; left out: not checked. */
  knownFind?: (find: string) => boolean;
  /** The usual size of an item type, for items without a size. */
  itemSize?: (type: string) => readonly [number, number, number] | null;
  /** The size of what the library finds for a description, for items without a size (`w`, `d`: the size written, NaN when none). */
  findSize?: (find: string, w: number, d: number) => readonly [number, number, number] | null;
  /** Whether Home Assistant has an entity; left out: not checked. */
  knownEntity?: (id: string) => boolean;
  /** Whether Home Assistant has an area, by its id or name; left out: not checked. */
  knownArea?: (area: string) => boolean;
}

/** Rooms that need no window: bathrooms, halls and storage, by the start of a word in their name. */
export const NO_WINDOW_WORDS = [
  "bath", "wc", "toilet", "shower", "ensuite", "en-suite", "en suite", "cloak", "powder", "hall", "corridor", "landing", "lobby", "entrance", "entry", "foyer", "porch", "vestibule", "passage", "stair",
  "storage", "store", "closet", "cupboard", "wardrobe", "dressing", "pantry", "larder", "utility", "laundry", "garage", "cellar", "basement", "loft", "attic", "plant room", "boiler", "technical", "shaft", "void",
] as const;
const NO_WINDOW = new RegExp(`(?:^|[^\\p{L}])(?:${NO_WINDOW_WORDS.join("|")})`, "iu");

/** What a storey in the roof is called, by the start of a word in the floor's or a room's name. */
export const ATTIC_WORDS = [
  "attic", "loft", "garret", "dachgescho", "dachboden", "dachstudio", "dachzimmer", "dachraum", "dachstuhl", "zolder", "vliering", "combles", "grenier", "mansard", "buhardilla", "desván", "desvan", "ático", "atico", "sottotetto", "solaio", "soffitta",
  "sótão", "sotao", "vindsv", "ullakko", "poddasze", "strych", "podkroví", "půda", "tetőtér", "padlás", "podstreš", "tagetage", "kvist",
] as const;
const ATTIC = new RegExp(`(?:^|[^\\p{L}])(?:${ATTIC_WORDS.join("|")})`, "iu");

/** Kinds that lie under, hang over or sit on the wall beside others, so they never "overlap". */
const FREE_KINDS = /^(rug|lamp_.*|led_strip|kitchen_wall|tv_wall|neon_sign|wall_switch|wall_socket|wifi_ap|ac_unit|radiator|stairwell|loft_ladder|awning|parking)$/;
const FREE_WORDS = /\b(rug|carpet|mat|lamp|light|pendant|chandelier|picture|painting|poster|frame|mirror|curtain|blind|clock|wall[- ]mounted|wall (?:cabinet|unit|shelf))\b/i;
/** Things that stand outside: no finding when they are in no room. */
const OUTDOOR_KINDS = /^(lamp_bollard|lamp_garden|lamp_wall|awning|parking|waste_bin|mailbox|wallbox|meter|grid_point|pool_.*)$/;
const OUTDOOR_WORDS = /\b(outdoor|garden|patio|terrace|balcony|parasol|barbecue|bbq|grill|lounger|hot tub|trampoline|swing|shed|greenhouse|tree|hedge|shrub|car|bike|bin|heat pump)\b/i;
/** Stairs reach through the floor and past their room by nature. */
const STAIRS = /^(stairs.*|stairwell|loft_ladder)$|\bstair(s|case|way)?\b/i;
/** The four sides of the plan as the window and the AI name them: x to the right, z down the page. */
export type Side = "right" | "left" | "lower" | "upper";
/** A seat belongs under its table: the two share their place. */
const SEATS = /\b(chairs?|stools?|bench)\b/i;
const TABLES = /\b(table|desk|island|counter|bar|worktop)\b/i;

interface Edge {
  a: Vec2;
  b: Vec2;
  len: number;
}
interface Room {
  name: string;
  points: Vec2[];
  edges: Edge[];
  area: number;
  mid: Vec2;
}
interface Hole {
  kind: "door" | "window";
  at: Vec2;
  width: number;
  bottom: number;
  top: number;
  edge: Edge | null;
  /** A passage without a leaf ("opening"). */
  open: boolean;
}

const dist = (p: Vec2, q: Vec2) => Math.hypot(p[0] - q[0], p[1] - q[1]);
const edgesOf = (pts: readonly Vec2[]): Edge[] => pts.map((a, i) => ({ a, b: pts[(i + 1) % pts.length], len: dist(a, pts[(i + 1) % pts.length]) })).filter((e) => e.len > 1e-6);

/** Distance of a point to an edge. */
function toEdge(p: Vec2, e: Edge): number {
  const ux = (e.b[0] - e.a[0]) / e.len;
  const uz = (e.b[1] - e.a[1]) / e.len;
  const t = Math.min(e.len, Math.max(0, (p[0] - e.a[0]) * ux + (p[1] - e.a[1]) * uz));
  return Math.hypot(p[0] - e.a[0] - ux * t, p[1] - e.a[1] - uz * t);
}

const side = (a: Vec2, b: Vec2, c: Vec2) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);

/** Whether an outline crosses itself (edges that only touch do not count). */
export function crossesItself(pts: readonly Vec2[]): boolean {
  const n = pts.length;
  for (let i = 0; i < n; i++)
    for (let j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) continue;
      const [a, b, c, d] = [pts[i], pts[i + 1], pts[j], pts[(j + 1) % n]];
      if (side(a, b, c) * side(a, b, d) < -1e-12 && side(c, d, a) * side(c, d, b) < -1e-12) return true;
    }
  return false;
}

const boxOf = (pts: readonly Vec2[]): [number, number, number, number] => {
  const b: [number, number, number, number] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [x, z] of pts) [b[0], b[1], b[2], b[3]] = [Math.min(b[0], x), Math.min(b[1], z), Math.max(b[2], x), Math.max(b[3], z)];
  return b;
};

/** Where a line across at height z is inside an outline: pairs of x. */
function spans(edges: readonly Edge[], z: number): [number, number][] {
  const xs = edges.filter((e) => e.a[1] > z !== e.b[1] > z).map((e) => e.a[0] + ((e.b[0] - e.a[0]) * (z - e.a[1])) / (e.b[1] - e.a[1]));
  xs.sort((x, y) => x - y);
  const out: [number, number][] = [];
  for (let i = 0; i + 1 < xs.length; i += 2) out.push([xs[i], xs[i + 1]]);
  return out;
}

/** The area two outlines share: cut into strips between all corners and crossings, where every edge is a straight line. */
export function sharedArea(p: readonly Vec2[], q: readonly Vec2[]): number {
  const [a, b] = [boxOf(p), boxOf(q)];
  if (a[0] >= b[2] || b[0] >= a[2] || a[1] >= b[3] || b[1] >= a[3]) return 0;
  const [ep, eq] = [edgesOf(p), edgesOf(q)];
  const zs = [...p, ...q].map((v) => v[1]);
  for (const e of ep)
    for (const f of eq) {
      const den = (e.b[0] - e.a[0]) * (f.b[1] - f.a[1]) - (e.b[1] - e.a[1]) * (f.b[0] - f.a[0]);
      if (Math.abs(den) < 1e-12) continue;
      const t = ((f.a[0] - e.a[0]) * (f.b[1] - f.a[1]) - (f.a[1] - e.a[1]) * (f.b[0] - f.a[0])) / den;
      if (t > 0 && t < 1) zs.push(e.a[1] + (e.b[1] - e.a[1]) * t);
    }
  zs.sort((x, y) => x - y);
  let sum = 0;
  for (let i = 0; i + 1 < zs.length; i++) {
    const h = zs[i + 1] - zs[i];
    if (h < 1e-9) continue;
    const z = (zs[i] + zs[i + 1]) / 2;
    const other = spans(eq, z);
    for (const [x0, x1] of spans(ep, z)) for (const [y0, y1] of other) sum += Math.max(0, Math.min(x1, y1) - Math.max(x0, y0)) * h;
  }
  return sum;
}

/** Two edges that run along each other: how far apart, and the middle between them; null when they do not. */
function gapBetween(e: Edge, f: Edge): { gap: number; at: Vec2 } | null {
  const ux = (e.b[0] - e.a[0]) / e.len;
  const uz = (e.b[1] - e.a[1]) / e.len;
  if (Math.abs((ux * (f.b[1] - f.a[1]) - uz * (f.b[0] - f.a[0])) / f.len) > CHECK.parallel) return null;
  const along = (p: Vec2) => (p[0] - e.a[0]) * ux + (p[1] - e.a[1]) * uz;
  const across = (p: Vec2) => -(p[0] - e.a[0]) * uz + (p[1] - e.a[1]) * ux;
  const [s0, s1] = [along(f.a), along(f.b)].sort((x, y) => x - y);
  const [lo, hi] = [Math.max(0, s0), Math.min(e.len, s1)];
  if (hi - lo < CHECK.gapRun) return null;
  const off = (across(f.a) + across(f.b)) / 2;
  const s = (lo + hi) / 2;
  return { gap: Math.abs(off), at: [e.a[0] + ux * s - (uz * off) / 2, e.a[1] + uz * s + (ux * off) / 2] };
}

/** Two openings lie in one wall: their edges run the same way and the second's middle lies on the first's line. */
function sameWall(p: Hole, q: Hole): boolean {
  const [e, f] = [p.edge!, q.edge!];
  const ux = (e.b[0] - e.a[0]) / e.len;
  const uz = (e.b[1] - e.a[1]) / e.len;
  const sin = (ux * (f.b[1] - f.a[1]) - uz * (f.b[0] - f.a[0])) / f.len;
  return Math.abs(sin) <= CHECK.parallel && Math.abs(-(q.at[0] - p.at[0]) * uz + (q.at[1] - p.at[1]) * ux) <= CHECK.wallReach;
}

/** An item's outline: its box turned clockwise (as the plan shows it) about its middle. */
function itemOutline([x, z]: Vec2, w: number, d: number, deg: number): Vec2[] {
  const a = (deg * Math.PI) / 180;
  const [c, s] = [Math.cos(a), Math.sin(a)];
  const corners: Vec2[] = [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]];
  return corners.map(([u, v]) => [x + u * c - v * s, z + u * s + v * c]);
}

/** A point inside an outline to mark the room at: its centroid, or for an L-shape the middle of the widest part beside it. */
function insidePoint(pts: Vec2[]): Vec2 {
  const c = centroid(pts);
  if (pointInPolygon(c, pts)) return c;
  const z = c[1] + 1e-4;
  const best = spans(edgesOf(pts), z).reduce<[number, number] | null>((a, b) => (!a || b[1] - b[0] > a[1] - a[0] ? b : a), null);
  return best ? [(best[0] + best[1]) / 2, z] : pts[0];
}

/** The middle of the box two rooms share. */
function overlapMiddle(p: Room, q: Room): Vec2 {
  const [a, b] = [boxOf(p.points), boxOf(q.points)];
  return [(Math.max(a[0], b[0]) + Math.min(a[2], b[2])) / 2, (Math.max(a[1], b[1]) + Math.min(a[3], b[3])) / 2];
}

/** The building blocks of one run of the checks: how lengths read in the file's units, and where findings go. */
interface Run {
  unit: number;
  /** A length, a place and an area in words. */
  L: (m: number) => string;
  P: (p: Vec2) => string;
  A: (m2: number) => string;
  place: (v: unknown) => Vec2 | null;
  shape: (v: unknown) => Vec2[];
  add: (code: CheckCode, floor: string, index: number, message: string, more?: More) => void;
}
interface More {
  room?: string;
  at?: Vec2 | null;
  vars?: Finding["vars"];
}
type Say = (code: CheckCode, message: string, more?: More) => void;

/** Checks a draft; the worst findings first, each with its place. Never throws, whatever the draft holds. */
export function checkPlan(data: unknown, options: CheckOptions = {}): Finding[] {
  const d: Json = isObject(data) ? data : {};
  const unit = unitOf(d.units);
  const unitName = unit === 1 ? "m" : unit === 0.01 ? "cm" : "mm";
  // lengths and places for the AI in the file's own units, so it can compare them with what it wrote
  const own = (m: number) => String(unit === 1 ? +m.toFixed(2) : Math.round(m / unit));
  const out: Finding[] = [];
  const scaled = (p: Vec2): Vec2 => [p[0] * unit, p[1] * unit];
  const run: Run = {
    unit,
    L: (m) => `${own(m)} ${unitName}`,
    P: (p) => `[${own(p[0])}, ${own(p[1])}]`,
    A: (m2) => `${+m2.toFixed(m2 < 10 ? 2 : 1)} m2`,
    place: (v) => {
      const p = point(v);
      return p && scaled(p);
    },
    shape: (v) => outline(v).map(scaled),
    add: (code, floor, floor_index, message, { room, at, vars } = {}) =>
      void out.push({
        code,
        level: CHECK_LEVELS[code],
        floor,
        floor_index,
        ...(room !== undefined ? { room } : {}),
        ...(at ? { at: [+(at[0] / unit).toFixed(4), +(at[1] / unit).toFixed(4)] as Vec2 } : {}),
        text: floor ? `${floor}: ${message}` : message,
        vars: { ...(room !== undefined ? { name: room } : {}), ...vars },
      }),
  };
  const floors = objects(d.floors, DRAFT_LIMITS.floors);
  if (!floors.length) {
    run.add("no_floors", "", -1, `The plan has no floors. Write one entry in "floors" for each storey.`);
    return out;
  }
  const inner = d.rooms_at === "inner";
  const levels = floors.map((f, i) => ({ name: floorName(f, i), i, y: floorElevation(f, i, unit), h: num(f.height, FLOOR_HEIGHT / unit) * unit }));
  // the floor people enter on: the one closest to the ground
  const ground = levels.reduce((a, b) => (Math.abs(b.y) < Math.abs(a.y) ? b : a)).i;
  // windows in the slope of the roof, each with the floor under it: written on that floor, or at the roof
  const outlines = floors.map((f) => objects(f.rooms, DRAFT_LIMITS.rooms).map((r) => run.shape(r.points)));
  const lights: { at: Vec2; floor: number; o?: Json }[] = floors.flatMap((f, i) => objects(f.windows, DRAFT_LIMITS.openings).filter(inRoof).flatMap((o) => (run.place(o.at) ? [{ at: run.place(o.at)!, floor: i }] : [])));
  for (const o of roofLights(d.roof)) {
    const at = run.place(o.at);
    const under = at && floorUnder(levels.map((l) => ({ i: l.i, elevation: l.y })), at, (l) => outlines[l.i]);
    if (at && under) lights.push({ at, floor: under.i, o });
  }
  const used: Room[][] = [];
  floors.forEach((f, i) => {
    const say: Say = (code, message, more) => run.add(code, levels[i].name, i, message, more);
    const rooms = checkRooms(run, f, say, inner);
    used.push(rooms);
    const holes = checkOpenings(run, f, say, rooms, inner, lights.filter((l) => l.floor === i).map((l) => l.at));
    checkItems(run, f, say, rooms, holes, options);
    checkLinks(run, f, say, options, lights.flatMap((l) => (l.o && l.floor === i ? [l.o] : [])));
    if (i === ground && rooms.length && !holes.some((o) => o.kind === "door" && inOuterWall(o, rooms, inner))) say("no_entrance", "no door lies on an outer wall. Add the front door.");
  });

  // one floor above the other
  const order = [...levels].sort((a, b) => a.y - b.y || a.i - b.i);
  for (let i = 1; i < order.length; i++) {
    const [low, high] = [order[i - 1], order[i]];
    const top = low.y + low.h;
    if (high.y < top - CHECK.levelSlack) run.add("floor_levels", high.name, high.i, `this floor starts at ${run.L(high.y)}, but "${low.name}" below it reaches up to ${run.L(top)}. Correct "elevation" or "height".`, { vars: { other: low.name, m: high.y, m2: top } });
  }
  if (!isObject(d.roof)) run.add("no_roof", "", -1, `The plan has no "roof". Add it, or write { "type": "none" } for a flat in a larger building.`);
  checkRoof(run, d, floors, levels, used, lights);
  for (const u of readUnsure(d.unsure)) {
    const named = levels.findIndex((l) => l.name.toLowerCase() === u.floor?.toLowerCase());
    const i = named < 0 && floors.length === 1 ? 0 : named;
    run.add("unsure", i >= 0 ? levels[i].name : (u.floor ?? ""), i, `you were not sure: ${u.text}`, { at: i >= 0 && u.at ? scaled(u.at) : null, vars: { text: u.text } });
  }
  const rank = Object.keys(CHECK_LEVELS);
  const rankOf = new Map(rank.map((c, i) => [c, i]));
  // sort keeps the order within a code (floors as listed)
  return out.sort((a, b) => rankOf.get(a.code)! - rankOf.get(b.code)!).slice(0, CHECK.max);
}

/** Roof windows without a sloping roof over them, and a storey called attic that is no attic in the file. */
function checkRoof(run: Run, d: Json, floors: readonly Json[], levels: readonly { name: string; i: number; y: number; h: number }[], rooms: readonly Room[][], lights: readonly { at: Vec2; floor: number }[]): void {
  const roof = isObject(d.roof) ? d.roof : {};
  const word = (v: unknown) => text(v, DRAFT_LIMITS.name).toLowerCase();
  const height = (v: unknown) => num(v, NaN) * run.unit;
  const high = levels.filter((l) => rooms[l.i].length).sort((a, b) => b.y - a.y || b.i - a.i);
  const top = high[0];
  const knee = top ? kneeWall(floors[top.i], run.unit).knee : null;
  // what the sloping roof covers: its sections, or the top floor (over an attic also the floor below it)
  const sections = objects(roof.sections, DRAFT_LIMITS.roofSections).flatMap((s) => {
    const [a, b] = [run.place(s.from), run.place(s.to)];
    return a && b && (ROOF_SHAPES as readonly string[]).includes(word(s.shape)) ? [{ box: boxOf([a, b]), sloped: word(s.shape) !== "flat" && word(s.shape) !== "parapet", eave: height(s.eave) }] : [];
  });
  const whole = !sections.length && (word(roof.type) === "gable" || word(roof.type) === "hip");
  const under = whole ? high.slice(0, knee === null ? 1 : 2).flatMap((l) => rooms[l.i].flatMap((r) => r.points)) : [];
  const covered = whole ? (under.length ? [boxOf(under)] : []) : sections.filter((s) => s.sloped).map((s) => s.box);
  const m = CHECK.wallReach;
  for (const { at, floor } of lights)
    if (!covered.some((b) => at[0] >= b[0] - m && at[0] <= b[2] + m && at[1] >= b[1] - m && at[1] <= b[3] + m))
      run.add("roof_window_off_roof", levels[floor].name, floor, `the roof window at ${run.P(at)} is not under a sloping roof. Give the attic "knee_wall" and the roof a "pitch", or correct "at".`, { at });
  if (!top || knee !== null || !covered.length) return;
  const low = (whole ? [height(roof.eave)] : sections.filter((s) => s.sloped).map((s) => s.eave)).some((e) => e < top.y + top.h - 0.05);
  if (!low && (ATTIC.test(top.name) || rooms[top.i].some((r) => ATTIC.test(r.name))))
    run.add("attic_in_roof", top.name, top.i, `this floor has full-height walls and the roof on top. If its ceiling slopes, add "knee_wall": the height of its low side walls.`);
}

/** Outlines, overlaps, gaps and sizes; the rooms that can be used. */
function checkRooms({ L, P, A, shape }: Run, f: Json, say: Say, inner: boolean): Room[] {
  const raw = objects(f.rooms, DRAFT_LIMITS.rooms);
  if (!raw.length) say("no_rooms", `this floor has no rooms. Write each room's outline in "rooms".`);
  const rooms: Room[] = [];
  raw.forEach((r, i) => {
    const name = text(r.name, DRAFT_LIMITS.name) || `Room ${i + 1}`;
    const points = cleanPolygon(shape(r.points));
    const few = points.length < 3;
    if (few || crossesItself(points)) {
      say("room_bad_outline", few ? `"${name}" has fewer than 3 usable corners. List every corner as [x, z].` : `the outline of "${name}" crosses itself. List its corners in order around the room.`, { room: name, at: points[0] });
      return;
    }
    rooms.push({ name, points, edges: edgesOf(points), area: Math.abs(polygonArea(points)), mid: insidePoint(points) });
  });
  for (let i = 0; i < rooms.length; i++)
    for (let j = i + 1; j < rooms.length; j++) {
      const [p, q] = [rooms[i], rooms[j]];
      const area = sharedArea(p.points, q.points);
      if (area > CHECK.overlapArea && area > CHECK.overlapShare * Math.min(p.area, q.area)) {
        const at = overlapMiddle(p, q);
        say("rooms_overlap", `"${p.name}" and "${q.name}" overlap by ${A(area)} around ${P(at)}. Move the corners so the two rooms share one edge.`, { room: p.name, at, vars: { other: q.name, area } });
      }
      const gap = inner ? null : roomGap(p, q, rooms);
      if (gap) say("room_gap", `"${p.name}" and "${q.name}" are ${L(gap.gap)} apart at ${P(gap.at)}. Rooms that share a wall use the same corner coordinates (the middle of the wall).`, { room: p.name, at: gap.at, vars: { other: q.name, m: gap.gap } });
    }
  if (rooms.length) {
    const [x0, z0, x1, z1] = boxOf(rooms.flatMap((r) => r.points));
    const long = Math.max(x1 - x0, z1 - z0);
    if (long < CHECK.floorMin || long > CHECK.floorMax) say("size_odd", `the floor is ${L(x1 - x0)} by ${L(z1 - z0)}. Check the measurements and "units".`, { vars: { m: x1 - x0, m2: z1 - z0 } });
  }
  for (const r of rooms) if (r.area > CHECK.roomMax) say("size_odd", `"${r.name}" has ${A(r.area)}. Check its measurements.`, { room: r.name, at: r.mid, vars: { area: r.area } });
  return rooms;
}

/** The narrowest strip between two rooms that nothing fills, when it is as wide as a wall. */
function roomGap(p: Room, q: Room, rooms: readonly Room[]): { gap: number; at: Vec2 } | null {
  const [a, b] = [boxOf(p.points), boxOf(q.points)];
  const m = CHECK.gapMax;
  if (a[0] > b[2] + m || b[0] > a[2] + m || a[1] > b[3] + m || b[1] > a[3] + m) return null;
  let best: { gap: number; at: Vec2 } | null = null;
  for (const e of p.edges)
    for (const f of q.edges) {
      const r = gapBetween(e, f);
      // something between the two edges: they overlap, or another room lies there
      if (r && r.gap >= CHECK.gapMin && r.gap <= CHECK.gapMax && (!best || r.gap < best.gap) && !rooms.some((x) => pointInPolygon(r.at, x.points))) best = r;
    }
  return best;
}

/** Doors and windows on their walls, and the rooms without one. */
function checkOpenings({ unit, L, P, place }: Run, f: Json, say: Say, rooms: readonly Room[], inner: boolean, lights: readonly Vec2[]): Hole[] {
  const walls = objects(f.walls, DRAFT_LIMITS.walls).flatMap((w): Edge[] => {
    const [a, b] = [place(w.from), place(w.to)];
    return a && b && dist(a, b) > 1e-6 ? [{ a, b, len: dist(a, b) }] : [];
  });
  const edges = [...rooms.flatMap((r) => r.edges), ...walls];
  const holes: Hole[] = [];
  for (const kind of ["door", "window"] as const) {
    const size = kind === "door" ? DOOR : WINDOW;
    for (const o of objects(f[`${kind}s`], DRAFT_LIMITS.openings)) {
      // one in the slope of the roof needs no wall (checkRoof)
      if (kind === "window" && inRoof(o)) continue;
      const at = place(o.at);
      // one without a place is left out with a note as the plan is read (simple.ts)
      if (!at) continue;
      const width = num(o.width, size.width / unit) * unit;
      const bottom = kind === "door" ? 0 : num(o.sill, size.sill / unit) * unit;
      const far = edges.map((e) => toEdge(at, e));
      const near = far.reduce((a, b) => Math.min(a, b), Infinity);
      // the nearest wall; where two rooms share it, the longer of their edges
      const edge = near <= CHECK.wallReach ? edges.filter((_, k) => far[k] <= near + CHECK.widthSlack).reduce((a, b) => (b.len > a.len ? b : a)) : null;
      if (!edge) say("opening_off_wall", `the ${kind} at ${P(at)} is ${Number.isFinite(near) ? `${L(near)} from the nearest wall` : "on no wall"}. Put its middle on a room's edge.${kind === "window" ? ` A window in the roof slope has "kind": "roof".` : ""}`, { at, vars: { kind } });
      else if (width > edge.len + CHECK.widthSlack) say("opening_too_wide", `the ${kind} at ${P(at)} is ${L(width)} wide, but its wall is only ${L(edge.len)} long.`, { at, vars: { kind, m: width, m2: edge.len } });
      holes.push({ kind, at, width, bottom, top: bottom + num(o.height, size.height / unit) * unit, edge, open: kind === "door" && String(o.kind).toLowerCase() === "opening" });
    }
  }
  for (let i = 0; i < holes.length; i++)
    for (let j = i + 1; j < holes.length; j++) {
      const [p, q] = [holes[i], holes[j]];
      if (!p.edge || !q.edge) continue;
      const across = (p.width + q.width) / 2 - dist(p.at, q.at);
      const up = Math.min(p.top, q.top) - Math.max(p.bottom, q.bottom);
      if (across > CHECK.openingSlack && up > CHECK.openingRise && sameWall(p, q)) say("openings_overlap", `the ${p.kind} at ${P(p.at)} and the ${q.kind} at ${P(q.at)} overlap in the same wall. List each one once, with its own place.`, { at: p.at });
    }
  const near = (r: Room, o: Hole) => r.edges.reduce((d, e) => Math.min(d, toEdge(o.at, e)), Infinity);
  const reach = holes.map((o) => Math.min(CHECK.wallReach, rooms.reduce((d, r) => Math.min(d, near(r, o)), Infinity) + (inner ? CHECK.wallReach : CHECK.sharedWall)));
  const has = (r: Room, kind: Hole["kind"]) => holes.some((o, i) => o.kind === kind && near(r, o) <= reach[i]);
  for (const r of rooms) {
    if (r.area >= CHECK.smallRoom && !has(r, "door")) say("room_no_door", `"${r.name}" has no door. Find it in the plan or the photos and add it on one of the room's walls.`, { room: r.name, at: r.mid });
    if (!NO_WINDOW.test(r.name) && !has(r, "window") && !lights.some((p) => pointInPolygon(p, r.points))) say("room_no_window", `"${r.name}" has no window. Check the plan and the photos.`, { room: r.name, at: r.mid });
  }
  return holes;
}

/** A door leads outside when a room lies on one side of it only. */
function inOuterWall(o: Hole, rooms: readonly Room[], inner: boolean): boolean {
  if (!o.edge) return false;
  const probe = (inner ? CHECK.outerProbeInner : CHECK.outerProbe) / o.edge.len;
  const [nx, nz] = [-(o.edge.b[1] - o.edge.a[1]) * probe, (o.edge.b[0] - o.edge.a[0]) * probe];
  const held = (p: Vec2) => rooms.some((r) => pointInPolygon(p, r.points));
  return held([o.at[0] + nx, o.at[1] + nz]) !== held([o.at[0] - nx, o.at[1] - nz]);
}

/** How far each corner of an item reaches past a room's outline, and which way: the largest to each side. */
function pastRoom(box: readonly Vec2[], room: Room): Record<Side, number> & { far: number } {
  const past = { right: 0, left: 0, lower: 0, upper: 0, far: 0 };
  for (const p of box) {
    if (pointInPolygon(p, room.points)) continue;
    // the nearest point of the outline, and the way from it to the corner
    let near: Vec2 = p;
    let best = Infinity;
    for (const e of room.edges) {
      const ux = (e.b[0] - e.a[0]) / e.len;
      const uz = (e.b[1] - e.a[1]) / e.len;
      const t = Math.min(e.len, Math.max(0, (p[0] - e.a[0]) * ux + (p[1] - e.a[1]) * uz));
      const q: Vec2 = [e.a[0] + ux * t, e.a[1] + uz * t];
      if (dist(p, q) < best) [best, near] = [dist(p, q), q];
    }
    const [dx, dz] = [p[0] - near[0], p[1] - near[1]];
    past.far = Math.max(past.far, best);
    past.right = Math.max(past.right, dx);
    past.left = Math.max(past.left, -dx);
    past.lower = Math.max(past.lower, dz);
    past.upper = Math.max(past.upper, -dz);
  }
  return past;
}

/** The part of a convex outline on the inner side of the line through `a` with normal `n` (`n·p <= limit`). */
function clip(pts: readonly Vec2[], a: Vec2, n: Vec2, limit: number): Vec2[] {
  const out: Vec2[] = [];
  const v = (p: Vec2) => (p[0] - a[0]) * n[0] + (p[1] - a[1]) * n[1] - limit;
  pts.forEach((p, i) => {
    const q = pts[(i + 1) % pts.length];
    const [vp, vq] = [v(p), v(q)];
    if (vp <= 0) out.push(p);
    if (vp * vq < 0) out.push([p[0] + ((q[0] - p[0]) * vp) / (vp - vq), p[1] + ((q[1] - p[1]) * vp) / (vp - vq)]);
  });
  return out;
}

/** What of an item lies in front of a door, on one side (`k`: 1 or -1 along the wall's normal): its share of the door's width and how far it stands from the wall line. */
function inFront(box: readonly Vec2[], o: Hole, k: number): { share: number; clear: number } | null {
  const e = o.edge!;
  const [ux, uz] = [(e.b[0] - e.a[0]) / e.len, (e.b[1] - e.a[1]) / e.len];
  const n: Vec2 = [-uz * k, ux * k];
  // the door's middle on its wall line
  const t = (o.at[0] - e.a[0]) * ux + (o.at[1] - e.a[1]) * uz;
  const base: Vec2 = [e.a[0] + ux * t, e.a[1] + uz * t];
  let part = clip(box, base, [-n[0], -n[1]], 0);
  part = clip(part, base, n, CHECK.doorClear);
  part = clip(part, base, [ux, uz], o.width / 2);
  part = clip(part, base, [-ux, -uz], o.width / 2);
  if (part.length < 3 || Math.abs(polygonArea(part)) < 1e-6) return null;
  const along = part.map((p) => (p[0] - base[0]) * ux + (p[1] - base[1]) * uz);
  return { share: (Math.max(...along) - Math.min(...along)) / o.width, clear: Math.min(...part.map((p) => (p[0] - base[0]) * n[0] + (p[1] - base[1]) * n[1])) };
}

/** Items in no room, in each other, through a wall, in front of a door, or of a type the library has not. */
function checkItems({ unit, L, P, place, shape }: Run, f: Json, say: Say, rooms: readonly Room[], holes: readonly Hole[], options: CheckOptions): void {
  const areas = objects(f.outdoor, DRAFT_LIMITS.outdoor).map((a) => shape(a.points)).filter((p) => p.length >= 3);
  const inside = (at: Vec2, pts: readonly Vec2[]) => pointInPolygon(at, pts) || edgesOf(pts).some((e) => toEdge(at, e) <= CHECK.itemSlack);
  const solid: { name: string; shown: string; at: Vec2; words: string; box: Vec2[]; area: number }[] = [];
  const low: { name: string; shown: string; box: Vec2[] }[] = [];
  for (const m of objects(f.furniture, DRAFT_LIMITS.furniture)) {
    const item = text(m.item, DRAFT_LIMITS.id);
    const kind = text(m.type, DRAFT_LIMITS.name);
    const type = item || kind;
    const name = text(m.name, DRAFT_LIMITS.itemName) || text(m.find, DRAFT_LIMITS.itemName) || type || "item";
    const shown = text(m.name, DRAFT_LIMITS.itemName) || text(m.find, DRAFT_LIMITS.itemName) || (type && options.itemName?.(type)) || name;
    const at = place(m.at);
    if (item && options.knownItem && !options.knownItem(item)) say("item_unknown", `the library has no item "${item}". Describe it in "find" instead.`, { at, vars: { name: item } });
    const find = text(m.find, DRAFT_LIMITS.find);
    if (find && !(item && options.knownItem?.(item)) && !(kind in FURNITURE_SIZE) && options.knownFind && !options.knownFind(find)) say("item_unknown", `the library has nothing like "${find}". Describe it with simpler words, or use a "type" from the list.`, { at, vars: { name: find } });
    if (!at) continue;
    const words = [kind, type.split(":").pop()!].map((s) => s.replace(/_/g, " ")).concat(find, name).join(" | ");
    if (rooms.length && !OUTDOOR_KINDS.test(type) && !OUTDOOR_WORDS.test(words) && !rooms.some((r) => inside(at, r.points)) && !areas.some((a) => inside(at, a)))
      say("item_outside", `"${name}" at ${P(at)} stands in no room. Move it into its room, or add the garden or terrace it stands on to "outdoor".`, { at, vars: { name } });
    if (FREE_KINDS.test(type) || FREE_WORDS.test(words)) continue;
    const said = [m.width, m.depth, m.height].map((v) => (v !== undefined ? num(v, NaN) * unit : NaN));
    // the size as written, else that of what the library finds, else the usual one of its kind
    const usual = (find && !(item && options.knownItem?.(item)) ? options.findSize?.(find, said[0], said[1]) : null) ?? options.itemSize?.(type) ?? FURNITURE_SIZE[type as FurnitureType] ?? null;
    const [w, d, h] = said.map((v, i) => (Number.isFinite(v) ? v : (usual?.[i] ?? NaN)));
    if (!(w > 0 && d > 0)) continue;
    const box = itemOutline(at, w, d, num(m.rotation, 0));
    const bottom = num(m.elevation, 0) * unit;
    if (STAIRS.test(type) || STAIRS.test(words)) continue;
    // a tall thing on the floor stands in the way of a door; an unknown height counts as tall
    if (bottom < CHECK.doorFloor && !(h <= CHECK.doorTall)) low.push({ name, shown, box });
    if (bottom > CHECK.lifted) continue;
    solid.push({ name, shown, at, words, box, area: w * d });
    const room = rooms.find((r) => pointInPolygon(at, r.points));
    const past = room && pastRoom(box, room);
    if (room && past && past.far > CHECK.throughWall) {
      const sides = (["right", "left", "lower", "upper"] as const).filter((s) => past[s] > CHECK.throughWall);
      const side = sides.reduce((a, b) => (past[b] > past[a] ? b : a), sides[0] ?? "right");
      // past both opposite walls it is too large for the room; else its middle moves back in
      const both = (past.right > CHECK.throughWall && past.left > CHECK.throughWall) || (past.lower > CHECK.throughWall && past.upper > CHECK.throughWall);
      const to: Vec2 = [at[0] - past.right + past.left, at[1] - past.lower + past.upper];
      say(
        "item_through_wall",
        `"${name}" at ${P(at)} reaches ${L(past[side])} through the ${side} wall of "${room.name}". ${both ? "It is larger than the room: check its size and rotation." : `Move its middle to ${P(to)}, or check its size and rotation.`}`,
        { at, room: room.name, vars: { name: shown, other: room.name, m: past[side], side } },
      );
    }
  }
  for (const o of holes) {
    if (o.kind !== "door" || !o.edge || (o.open && o.width > CHECK.wideOpening)) continue;
    const e = o.edge;
    const probe = CHECK.outerProbe / e.len;
    for (const k of [1, -1]) {
      // only the sides that are a room: outside the front door the garden may hold anything
      const [nx, nz] = [-(e.b[1] - e.a[1]) * probe * k, (e.b[0] - e.a[0]) * probe * k];
      if (!rooms.some((r) => pointInPolygon([o.at[0] + nx, o.at[1] + nz], r.points))) continue;
      for (const it of low) {
        const hit = inFront(it.box, o, k);
        if (hit && hit.share > CHECK.doorShare)
          say("door_blocked", `"${it.name}" stands ${L(Math.max(0, hit.clear))} in front of the door at ${P(o.at)} and covers ${Math.round(Math.min(1, hit.share) * 100)} % of its width. Move it at least ${L(CHECK.doorClear)} away from the door, or move the door.`, { at: o.at, vars: { name: it.shown, m: Math.max(0, hit.clear) } });
      }
    }
  }
  for (let i = 0; i < solid.length; i++)
    for (let j = i + 1; j < solid.length; j++) {
      const [p, q] = [solid[i], solid[j]];
      if ((SEATS.test(p.words) && TABLES.test(q.words)) || (SEATS.test(q.words) && TABLES.test(p.words))) continue;
      if (sharedArea(p.box, q.box) > CHECK.itemShare * Math.min(p.area, q.area)) say("items_overlap", `"${p.name}" at ${P(p.at)} and "${q.name}" at ${P(q.at)} stand in the same place. Move one, or give "elevation" if it stands on the other.`, { at: p.at, vars: { name: p.shown, other: q.shown } });
    }
}

/** Links to entities and areas Home Assistant does not have. */
function checkLinks({ place }: Run, f: Json, say: Say, { knownEntity: known, knownArea }: CheckOptions, lights: readonly Json[]): void {
  if (knownArea)
    for (const r of objects(f.rooms, DRAFT_LIMITS.rooms)) {
      const name = text(r.area, DRAFT_LIMITS.name);
      if (name && !knownArea(name)) say("entity_unknown", `Home Assistant has no area "${name}". Use an area from the list of devices, or leave it out.`, { vars: { name } });
    }
  if (!known) return;
  const links = [
    ...objects(f.doors, DRAFT_LIMITS.openings).flatMap((o) => [o.contact, o.lock, o.cover].map((v) => ({ v, at: o.at }))),
    ...[...objects(f.windows, DRAFT_LIMITS.openings), ...lights].flatMap((o) => [o.contact, o.cover].map((v) => ({ v, at: o.at }))),
    ...objects(f.furniture, DRAFT_LIMITS.furniture).map((m) => ({ v: m.entity, at: m.at })),
  ];
  for (const { v, at } of links) {
    const name = text(v, DRAFT_LIMITS.id);
    const id = entityId(v);
    if (name && !(id && known(id))) say("entity_unknown", `Home Assistant has no entity "${name}". Use an id from the list of devices, or leave it out.`, { at: place(at), vars: { name } });
  }
}
