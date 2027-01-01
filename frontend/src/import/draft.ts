// The import format as a person, a script or an AI writes it (docs/plan-format.md): its limits and the readers both the
// importer (simple.ts) and the checks (plan-check.ts) use. A draft is untrusted: every value may be missing, of the wrong
// type or far too large, so nothing of it is read past these functions.

import { DOOR_STYLES, pointInPolygon, type OpeningType, type Vec2 } from "../model.ts";

export const SIMPLE_FORMAT = "home3d-import";

/** How much of a draft is read; the rest is left out. Far above any house, so a file made by hand never meets them. */
export const DRAFT_LIMITS = {
  floors: 50,
  rooms: 500,
  points: 500,
  walls: 2000,
  openings: 2000,
  furniture: 5000,
  outdoor: 500,
  roofSections: 40,
  unsure: 50,
  /** Characters of a floor's, room's or area's name (what a stored plan takes), an item's name, what `find` looks for, a doubt, an id. */
  name: 100,
  itemName: 60,
  find: 120,
  unsureText: 300,
  id: 255,
} as const;

export type Json = Record<string, unknown>;

export const isObject = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

/** The objects of a list, at most `max`; anything else in it (or no list at all) is left out. */
export function objects(v: unknown, max: number): Json[] {
  return Array.isArray(v) ? v.slice(0, max).filter(isObject) : [];
}

/** A number, also one written as text ("2.5"); else `d`. */
export const num = (v: unknown, d: number): number => (typeof v === "number" && Number.isFinite(v) ? v : typeof v === "string" && Number.isFinite(parseFloat(v)) ? parseFloat(v) : d);

const coord = (v: unknown): number => (typeof v === "number" || typeof v === "string" ? +v : NaN);

/** A point: [x, z], or an object with x and z (or y); null when it is none. */
export function point(v: unknown): Vec2 | null {
  const p: Vec2 | null = Array.isArray(v) && v.length >= 2 ? [coord(v[0]), coord(v[1])] : isObject(v) && "x" in v ? [num(v.x, NaN), num(v.z ?? v.y, NaN)] : null;
  return p && Number.isFinite(p[0]) && Number.isFinite(p[1]) ? p : null;
}

/** The points of an outline that can be read. */
export const outline = (v: unknown): Vec2[] => (Array.isArray(v) ? v.slice(0, DRAFT_LIMITS.points).map(point).filter((p): p is Vec2 => !!p) : []);

/** A text of at most `max` characters on one line; "" for anything that is no text or number. */
export function text(v: unknown, max: number): string {
  if (typeof v !== "string" && typeof v !== "number") return "";
  return String(v).slice(0, max * 4).replace(/[\p{Cc}\u2028\u2029]+/gu, " ").trim().slice(0, max);
}

/** An entity id ("light.kitchen"); null when the text has not that shape. */
export function entityId(v: unknown): string | null {
  const id = text(v, DRAFT_LIMITS.id).toLowerCase();
  return /^[a-z0-9_]+\.[a-z0-9_]+$/.test(id) ? id : null;
}

/** Metres per unit of the file. */
export const unitOf = (v: unknown): number => (v === "cm" ? 0.01 : v === "mm" ? 0.001 : 1);

/** What the AI could not read: shown as a hint and, with a place, marked in the preview. */
export interface Unsure {
  text: string;
  floor: string | null;
  /** In the file's units. */
  at: Vec2 | null;
}

export function readUnsure(v: unknown): Unsure[] {
  if (!Array.isArray(v)) return [];
  return v.slice(0, DRAFT_LIMITS.unsure).flatMap((u): Unsure[] => {
    // an AI may write the doubt as a plain text
    const o: Json = isObject(u) ? u : { text: u };
    const t = text(o.text, DRAFT_LIMITS.unsureText);
    return t ? [{ text: t, floor: text(o.floor, DRAFT_LIMITS.name) || null, at: point(o.at) }] : [];
  });
}

/** How far apart floors without an elevation stand, and the height of a floor that says none (m). */
export const STOREY = 2.8;
export const FLOOR_HEIGHT = 2.5;

export const floorName = (f: Json, i: number): string => text(f.name, DRAFT_LIMITS.name) || `Floor ${i + 1}`;
/** A floor's elevation in metres: its own, else one storey above the one before. */
export const floorElevation = (f: Json, i: number, unit: number): number => (f.elevation !== undefined && f.elevation !== null ? num(f.elevation, 0) * unit : i * STOREY);

/** The usual sizes of a door and a window (m): what one without a size gets. */
export const DOOR = { width: 0.9, height: 2.01, sill: 0 } as const;
export const WINDOW = { width: 1.2, height: 1.3, sill: 0.9 } as const;
/** A terrace door (`"kind": "patio"`): glass down to the floor, two leaves unless said. */
export const PATIO = { width: 1.8, height: 2.1, sill: 0, leaves: 2 } as const;
/** The kinds a door may say it is: "patio" is glass to the floor, "opening" a passage without a leaf. */
export const DOOR_KINDS = ["door", "garage", "patio", "opening"] as const;
/** A hole in the wall with wall under it, such as a serving hatch: an "opening" with a sill. */
export const HATCH_HEIGHT = 1;
export const LOW_SILL = 0.1;
/** What a door says it looks like: the plan format's styles without the passage, which is a kind here. */
export const LOOKS = DOOR_STYLES.filter((s) => s !== "passage");
/** What an opening is in the plan: it decides how it may move and which outline it may have. */
export const openingType = (list: "door" | "window", kind: string | undefined): OpeningType => (list === "window" || kind === "patio" ? "window" : kind === "garage" ? "garage" : "door");
/** A window in the slope of the roof (`"kind": "roof"`): the most common size on the maker's label. */
export const ROOF_WINDOW = { width: 0.78, height: 1.18 } as const;
/** What a window says it is when it lies in the roof; the first is the documented one. */
const ROOF_KINDS = new Set(["roof", "skylight", "roof_window", "roof window", "rooflight", "roof_light", "velux"]);
export const inRoof = (o: Json): boolean => ROOF_KINDS.has(text(o.kind, DRAFT_LIMITS.name).toLowerCase());

/** Roof windows written at the roof instead of on a floor. */
export const roofLights = (roof: unknown): Json[] => (isObject(roof) ? ["windows", "skylights", "roof_windows"].flatMap((k) => objects(roof[k], DRAFT_LIMITS.openings)) : []);

/** The low side walls of an attic that only says it lies under the roof, and the highest ones taken (m). */
export const KNEE_WALL = 1;
export const KNEE_MAX = 3;
/**
 * The height of a floor's low side walls in metres ("knee_wall"): null for an ordinary storey. `guessed`: the floor only says
 * that it lies under the roof. `odd`: a value that is no height.
 */
export function kneeWall(f: Json, unit: number): { knee: number | null; guessed?: boolean; odd?: boolean } {
  const v = [f.knee_wall, f.knee_wall_height, f.kneewall].find((x) => x !== undefined && x !== null && x !== "");
  if (v !== undefined) {
    const knee = num(v, NaN) * unit;
    if (knee >= 0 && knee <= KNEE_MAX + 1e-6) return { knee };
    return { knee: null, odd: true };
  }
  return f.under_roof === true || f.under_roof === "true" ? { knee: KNEE_WALL, guessed: true } : { knee: null };
}

/** The floor under a point of the roof: the highest one with a room there, else the highest. `rooms`: a floor's outlines. */
export function floorUnder<T extends { elevation: number }>(floors: readonly T[], at: Vec2, rooms: (f: T) => readonly Vec2[][]): T | undefined {
  const high = [...floors].sort((a, b) => b.elevation - a.elevation);
  return high.find((f) => rooms(f).some((p) => p.length >= 3 && pointInPolygon(at, p))) ?? high[0];
}

/** What `opens_into` may say for the side away from every room. */
export const OUTSIDE_WORDS = /^(?:outside|out|exterior|garden|yard|terrace|patio|street|balcony)$/i;
