// Saved views (#620): named views an admin keeps with the home – the camera, the floor, the room, the style and the
// layers – shown as buttons on the card or the panel, chosen as the view a screen opens with, and shown on the open
// screens by the action `home_3d.show` (which also takes a floor, a room or an entity). Pure helpers, no Lit and no
// three.js.

import { zonesOf, type Building, type StartView } from "./model.ts";
import { heatModeOf, type HeatMode } from "./heat-modes.ts";

/** What a saved view switches on or off; a layer left out (or null) stays as the screen has it. */
export interface ViewLayers {
  holograms?: boolean | null;
  flows?: boolean | null;
  heat?: HeatMode | null;
}

export interface SavedView {
  id: string;
  name: string;
  /** The camera; its target's height counts from the floor (as a floor's start view). */
  camera: StartView;
  /** The floor shown (null: the whole house). */
  floor_id: string | null;
  /** The room opened on that floor (null: none). */
  room_id: string | null;
  /** A style id shown with the view (null: the screen keeps its style). */
  style: string | null;
  layers: ViewLayers | null;
}

/** The heatmap a view switches to; null for none or a mode this version does not know. */
export function layerHeat(layers: ViewLayers | null | undefined): HeatMode | null {
  return heatModeOf(layers?.heat);
}

/** At most this many saved views per home (the server checks the same). */
export const MAX_VIEWS = 30;
export const MAX_VIEW_NAME = 40;

/** The action `home_3d.show` for the open screens. Exactly one of view, floor, room and entity is set. */
export interface ScreenShow {
  id: string;
  /** Only the views with these screen names (empty: every open view). */
  screens: string[];
  view?: string | null;
  floor?: string | null;
  room?: string | null;
  entity?: string | null;
  /** After this many minutes the screen goes back to where it was (null: it stays). */
  minutes?: number | null;
}

/** Where a show message goes on this home; null when the home knows no such view, floor or room. */
export type ShowTarget =
  | { kind: "view"; view: SavedView }
  | { kind: "floor"; floorId: string | null }
  | { kind: "room"; floorId: string; roomId: string }
  | { kind: "entity"; entity: string };

const key = (s: string | null | undefined): string => (s ?? "").trim().toLowerCase();

/** A view name as kept: trimmed, spaces folded, at most MAX_VIEW_NAME characters. */
export function cleanViewName(name: string): string {
  return name.replace(/\s+/g, " ").trim().slice(0, MAX_VIEW_NAME);
}

/** The home's saved views (none: an empty list). */
export function viewsOf(b: Pick<Building, "settings"> | null | undefined): SavedView[] {
  return b?.settings.views ?? [];
}

/** A saved view by its id or its name (without case). */
export function findView(views: readonly SavedView[], idOrName: string | null | undefined): SavedView | null {
  const k = key(idOrName);
  if (!k) return null;
  return views.find((v) => v.id === idOrName) ?? views.find((v) => key(v.name) === k) ?? null;
}

/** The views a button bar shows: all (true), the ones named in this order (a list), or none. */
export function viewButtons(views: readonly SavedView[], option: boolean | readonly string[] | null | undefined): SavedView[] {
  if (option === true) return [...views];
  if (!Array.isArray(option)) return [];
  const out: SavedView[] = [];
  for (const n of option) {
    const v = findView(views, n);
    if (v && !out.includes(v)) out.push(v);
  }
  return out;
}

/** A name not yet taken: "Kitchen", else "Kitchen 2", "Kitchen 3" … */
export function freeViewName(views: readonly SavedView[], name: string): string {
  const base = cleanViewName(name) || "View";
  const taken = new Set(views.map((v) => key(v.name)));
  if (!taken.has(key(base))) return base;
  for (let i = 2; ; i++) {
    const n = `${base.slice(0, MAX_VIEW_NAME - String(i).length - 1)} ${i}`;
    if (!taken.has(key(n))) return n;
  }
}

/** The camera rounded to what is worth keeping (mm, milliradians). */
function rounded(c: StartView): StartView {
  const r = (v: number, k: number) => Math.round(v * k) / k;
  return { theta: r(c.theta, 1000), phi: r(c.phi, 1000), radius: r(c.radius, 1000), ...(c.target ? { target: { x: r(c.target.x, 1000), y: r(c.target.y, 1000), z: r(c.target.z, 1000) } } : {}) };
}

/** A new saved view of what the screen shows now. */
export function newView(id: string, name: string, now: { camera: StartView; floorId: string | null; roomId: string | null; style: string | null; layers: ViewLayers | null }): SavedView {
  return { id, name: cleanViewName(name), camera: rounded(now.camera), floor_id: now.floorId, room_id: now.floorId ? now.roomId : null, style: now.style, layers: now.layers };
}

/** The views with one renamed (an empty name changes nothing). */
export function renameView(views: readonly SavedView[], id: string, name: string): SavedView[] {
  const n = cleanViewName(name);
  return n ? views.map((v) => (v.id === id ? { ...v, name: n } : v)) : [...views];
}

/** The views with one a place further up (-1) or down (1). */
export function moveView(views: readonly SavedView[], id: string, by: -1 | 1): SavedView[] {
  const out = [...views];
  const i = out.findIndex((v) => v.id === id);
  if (i < 0 || !out[i + by]) return out;
  [out[i], out[i + by]] = [out[i + by]!, out[i]!];
  return out;
}

/** The views without one. */
export function removeView(views: readonly SavedView[], id: string): SavedView[] {
  return views.filter((v) => v.id !== id);
}

/** Where a show message goes on this home: a saved view, a floor ("house": the whole house), a room or an entity. */
export function showTarget(b: Building, msg: Pick<ScreenShow, "view" | "floor" | "room" | "entity">): ShowTarget | null {
  if (msg.view) {
    const view = findView(viewsOf(b), msg.view);
    return view ? { kind: "view", view } : null;
  }
  if (msg.floor) {
    const k = key(msg.floor);
    if (k === "house") return { kind: "floor", floorId: null };
    const f = b.floors.find((f) => f.id === msg.floor) ?? b.floors.find((f) => key(f.name) === k || key(f.ha_floor) === k);
    return f ? { kind: "floor", floorId: f.id } : null;
  }
  if (msg.room) {
    const k = key(msg.room);
    const all = b.floors.flatMap((f) => zonesOf(f).map((r) => ({ f, r })));
    const hit =
      all.find(({ r }) => r.id === msg.room) ??
      all.find(({ r }) => key(r.name) === k) ??
      all.find(({ r }) => !!r.area_id && key(r.area_id) === k) ??
      all.find(({ r }) => (r.aliases ?? []).some((a) => key(a) === k));
    return hit ? { kind: "room", floorId: hit.f.id, roomId: hit.r.id } : null;
  }
  if (msg.entity) return { kind: "entity", entity: msg.entity.trim() };
  return null;
}

/** A saved view still fits the home: its floor and room are there (a removed room: the floor only). */
export function viewPlace(b: Building, v: SavedView): { floorId: string | null; roomId: string | null } {
  const floor = v.floor_id ? b.floors.find((f) => f.id === v.floor_id) : undefined;
  if (!floor) return { floorId: null, roomId: null };
  const room = v.room_id ? zonesOf(floor).find((r) => r.id === v.room_id) : undefined;
  return { floorId: floor.id, roomId: room?.id ?? null };
}
