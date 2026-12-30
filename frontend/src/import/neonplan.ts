// A plan of NeonPlan 3D (#947): from its backup or export file, or from the NeonPlan 3D of the same Home Assistant (its
// own "backup/export" answer; nothing there is changed). Home 3D began as a copy of it, so rooms, walls, openings,
// furniture, devices, outdoor areas, the roof and the energy links read as they are. This file turns what has another name here
// into ours, and drops values our check would refuse: one odd value never refuses the whole plan.
// Things from NeonPlan's packs are licensed to their buyer: their models are not copied. The dialog looks for the
// nearest thing in our library (matchPackItems), at the same place, in the same size, with the same links.

import { FURNITURE_SIZE, type Building, type Furniture } from "../model.ts";
import type { Found, RawFurniture, Warning } from "./builder.ts";
import { furnitureType } from "./furniture-map.ts";

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
const list = (v: unknown): Obj[] => (Array.isArray(v) ? v.filter(isObj) : []);
const HEX = /^#[0-9a-fA-F]{6}$/;
const CLOCK = /^([01][0-9]|2[0-3]):[0-5][0-9]$/;
/** The household's own items here (packs.py CUSTOM_PACK_ID), and as many parts as one may have. */
const OWN = "household.custom";
const MAX_PARTS = 60;

export interface NeonPlan {
  id: string;
  name: string;
  building: Building;
  /** English names of the pack items it uses, by type. */
  names: Record<string, string>;
  warnings: Warning[];
}

export interface NeonFile {
  plans: NeonPlan[];
  /** The stored pictures that came with the file, by id. */
  images: Record<string, string>;
}

/** A backup ("neonplan3d-backup") or a plan export ("neonplan3d") of NeonPlan 3D. */
export function isNeonPlan(data: unknown): boolean {
  return isObj(data) && (data.format === "neonplan3d-backup" || data.format === "neonplan3d") && isObj(data.building);
}

export function readNeonPlan(data: unknown): NeonFile {
  if (!isNeonPlan(data)) throw new Error("not_plan");
  const file = data as Obj;
  const names = packNames(file.packs);
  const main = { ...(isObj(file.main) ? file.main : {}), id: "main", building: file.building } as Obj;
  const plans = [main, ...list(file.plans)].filter((p) => isObj(p.building) && Array.isArray(p.building.floors) && isObj(p.building.settings));
  if (!plans.length) throw new Error("not_plan");
  const images: Record<string, string> = {};
  if (isObj(file.images)) for (const [id, v] of Object.entries(file.images)) if (typeof v === "string" && v.startsWith("data:image/")) images[id] = v;
  return {
    plans: plans.map((p, i) => ({ id: String(p.id ?? i), name: typeof p.name === "string" && p.name ? p.name : i ? `NeonPlan 3D ${i + 1}` : "NeonPlan 3D", ...convert(p.building as Obj, names) })),
    images,
  };
}

/** The names only: the packs' models stay in NeonPlan 3D. */
function packNames(packs: unknown): Record<string, string> {
  const names: Record<string, string> = {};
  for (const raw of list(packs)) {
    const p = isObj(raw.payload) ? raw.payload : raw;
    for (const item of list(p.items)) {
      const n = isObj(item.name) ? (item.name.en ?? Object.values(item.name)[0]) : item.name;
      if (typeof n === "string") names[`pack:${String(p.id)}:${String(item.id)}`] = n;
    }
  }
  return names;
}

/** Leaves out the keys whose value is no colour. */
function colours(o: Obj, ...keys: string[]): void {
  for (const k of keys) if (o[k] != null && !(typeof o[k] === "string" && HEX.test(o[k] as string))) delete o[k];
}

const GARAGE: Record<string, string> = { sectional: "sectional", tilt: "up_and_over" };
const KNOWN_STYLES = new Set(["neon", "day", "blueprint", "realistic"]);

function convert(input: Obj, packNamesByType: Record<string, string>): Pick<NeonPlan, "building" | "names" | "warnings"> {
  const b = structuredClone(input);
  const names = { ...packNamesByType };
  const left = new Map<string, number>();
  const miss = (what: string) => left.set(what, (left.get(what) ?? 0) + 1);
  const settings = b.settings as Obj;
  const recipes: Record<string, unknown> = {};

  // things made in the plan itself are the household's own: they come over with their shape
  for (const [id, item] of Object.entries(isObj(settings.items) ? settings.items : {})) {
    if (!isObj(item)) continue;
    const n = isObj(item.name) ? (item.name.en ?? Object.values(item.name)[0]) : "";
    names[`pack:plan:${id}`] = String(n ?? "");
    const parts = list(item.parts);
    if (id.length > 40 || !parts.length || parts.length > MAX_PARTS || parts.some((p) => p.shape === "mesh" || p.mesh)) continue;
    const { holes: _h, fixed_size: _f, ...recipe } = item;
    recipes[`pack:${OWN}:${id}`] = { pack: OWN, item: id, release: 1, recipe };
  }
  delete settings.items;
  b.recipes = recipes;

  for (const f of list(b.floors)) {
    for (const r of list(f.rooms)) {
      colours(r, "wall_color", "floor_color");
      if (Array.isArray(r.wall_colors)) r.wall_colors = r.wall_colors.map((c) => (typeof c === "string" && HEX.test(c) ? c : null));
      delete r.mods;
      delete r.cleaning;
    }
    for (const o of list(f.openings)) {
      if (o.style === "slide") o.style = "sliding";
      if (o.garage_kind) o.style = GARAGE[String(o.garage_kind)] ?? null;
      if (o.top_hung) miss("top_hung");
      for (const k of ["garage_kind", "top_hung", "well_depth", "mods"]) delete o[k];
    }
    for (const w of list(f.walls)) {
      if (Array.isArray(w.slope)) {
        const tops = w.slope.filter((v): v is number => typeof v === "number");
        if (tops.length) w.height = Math.max(...tops);
        miss("wall_slope");
      }
      delete w.slope;
      colours(w, "color");
    }
    for (const a of list(f.outdoor)) {
      for (const _ of list(a.gates)) miss("gates");
      delete a.gates;
      delete a.mods;
    }
    for (const p of list(f.placements)) {
      if (p.marker === "active") p.marker = null;
      delete p.detect_popup;
      delete p.mods;
    }
    for (const m of list(f.furniture)) thing(m, recipes, miss);
  }

  look(settings, miss);
  if (isObj(b.energy)) delete b.energy.hub_point;
  const warnings: Warning[] = [...left].map(([what, n]) => ({ code: `neon_${what}`, n }));
  return { building: b as unknown as Building, names, warnings };
}

function thing(m: Obj, recipes: Record<string, unknown>, miss: (what: string) => void): void {
  const own = /^pack:plan:(.+)$/.exec(String(m.type));
  if (own && `pack:${OWN}:${own[1]}` in recipes) m.type = `pack:${OWN}:${own[1]}`;
  if (m.marker === "active") m.marker = null;
  if (typeof m.mount_y === "number" && m.mount_y < 0) m.mount_y = 0;
  colours(m, "bin_color");
  if (isObj(m.finish)) {
    const own = Object.fromEntries(Object.entries(m.finish).filter(([, c]) => typeof c === "string" && HEX.test(c)));
    if (Object.keys(own).length) m.colors = own;
  }
  if (isObj(m.show_if) && typeof m.show_if.entity === "string" && m.show_if.entity) {
    const state = m.show_if.state;
    m.show_when = { entity: m.show_if.entity, ...(typeof state === "string" && state ? { when: "state", state } : { when: "on" }) };
  }
  // a digital picture frame: its photos and live contents are a module's
  if (m.frame_kind || m.frame_source) miss("frames");
  for (const k of ["finish", "show_if", "glow_color", "cable_to", "frame_kind", "frame_source", "frame_trigger", "frame_remind", "frame_interval", "mods"]) delete m[k];
}

/** The house's settings: its looks, and what only NeonPlan's modules read. */
function look(s: Obj, miss: (what: string) => void): void {
  colours(s, "facade_color", "roof_color");
  if (isObj(s.roof)) {
    if (s.roof_color && !s.roof.color) s.roof.color = s.roof_color;
    for (const sec of list(s.roof.sections)) {
      colours(sec, "color");
      delete sec.overhang_sides;
    }
  }
  for (const k of ["style_morning_at", "style_evening_at", "style_night_at"]) if (s[k] != null && !CLOCK.test(String(s[k]))) delete s[k];
  let styles = 0;
  for (const k of ["style_day", "style_evening", "style_night"])
    if (s[k] != null && !KNOWN_STYLES.has(String(s[k]))) {
      delete s[k];
      styles++;
    }
  if (styles || list(s.styles_custom).length) miss("styles");
  if (isObj(s.winter)) delete s.winter.firework;
  if (isObj(s.surroundings)) {
    const { y: _y, ...map } = s.surroundings;
    const near = (p: unknown) => Array.isArray(p) && p.every((q) => Array.isArray(q) && q.length === 2 && q.every((v) => typeof v === "number" && Math.abs(v) <= 1000));
    // hide, show and own count the buildings: a map with one too far away is fetched again instead
    const fits = ["buildings", "ways", "areas"].every((k) => list(map[k]).every((x) => near(x.p))) && near(map.trees);
    if (fits) s.surroundings = map;
    else {
      delete s.surroundings;
      miss("map");
    }
  }
  for (const k of ["roof_color", "styles_custom", "sun_arc", "tap_in_room", "right_click_back", "mods"]) delete s[k];
}

/** A pack item that is not here becomes the nearest thing of ours: same place, size and links. How many did. */
export function matchPackItems(b: Building, names: Record<string, string>, find: ((m: RawFurniture) => Found | null) | null): number {
  let n = 0;
  const own = (b as Building & { recipes?: Obj }).recipes ?? {};
  for (const f of b.floors)
    for (const m of f.furniture) {
      if (!m.type.startsWith("pack:") || m.type in own) continue;
      const words = names[m.type] || m.type.split(":").pop()!.replace(/_/g, " ");
      const { x, z, rotation, w, d, h } = m;
      const type = find?.({ name: words, find: words, x, z, rotation, w, d, h } as RawFurniture)?.type ?? furnitureType(words);
      m.type = (type ?? "sideboard") as Furniture["type"];
      if (!type && !m.name) m.name = words.slice(0, 60);
      m.variant = null;
      // the entity of a live part it had, unless it has one of its own
      const bound = Object.values((m as { binds?: Record<string, string> | null }).binds ?? {})[0];
      if (bound && !m.entity) m.entity = bound;
      delete (m as { binds?: unknown }).binds;
      const size = FURNITURE_SIZE[m.type as keyof typeof FURNITURE_SIZE];
      if (size) [m.w, m.d, m.h] = [m.w || size[0], m.d || size[1], m.h || size[2]];
      n++;
    }
  return n;
}
