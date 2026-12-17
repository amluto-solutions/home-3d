// The import format as a person, a script or an AI writes it (docs/plan-format.md): its limits and the readers both the
// importer (simple.ts) and the checks (plan-check.ts) use. A draft is untrusted: every value may be missing, of the wrong
// type or far too large, so nothing of it is read past these functions.

import type { Vec2 } from "../model.ts";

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
/** What `opens_into` may say for the side away from every room. */
export const OUTSIDE_WORDS = /^(?:outside|out|exterior|garden|yard|terrace|patio|street|balcony)$/i;
