// The wardrobe kit's parameters (#602): the form, the defaults of each type of unit and their ranges. Lengths in
// metres. Besides the form's fields a wardrobe keeps its room and wall, and the bays of its run (and of its return
// round a corner) as short texts (bays.ts): empty means "the proposal", so a wardrobe follows the kit's own split until
// a bay is changed by hand.

import { readParams, type KitContext, type KitParams, type KitSection } from "../kit.ts";
import { FRONTS, HANDLES, type Front, type Handle } from "./bays.ts";

/** The units the kit builds (texts `kit_wardrobe_type_<id>`). */
export const TYPES = ["fitted", "freestanding", "shelving", "alcove", "sideboard", "tv", "understairs"] as const;
export type UnitKind = (typeof TYPES)[number];

/** The rows a wardrobe keeps: its run along the wall, and its return along the wall round the corner. */
export const ROWS = ["m", "r"] as const;
export type RowKey = (typeof ROWS)[number];

export interface WardrobeParams {
  type: UnitKind;
  /** Its width along the wall (0: the whole free stretch of the wall), and where a narrower one stands on it. */
  width: number;
  align: "left" | "centre" | "right";
  /** Its height (0: up to the ceiling). */
  height: number;
  /** The carcass depth: 350 mm (shelves, alcoves), 580 mm (hanging), or `depth`. */
  depthPreset: "350" | "580" | "custom";
  depth: number;
  /** A sloping top (under the stairs, under the eaves): the side it is low at, and its height there. */
  slope: "none" | "left" | "right";
  lowHeight: number;
  /** A return along the wall round the corner at its left or right end, and its length (0: the free wall). */
  corner: "none" | "left" | "right";
  returnLength: number;
  plinth: number;
  cornice: boolean;
  sidePanels: boolean;
  /** The filler scribed to a wall at an end that meets one. */
  scribe: number;
  carcassColour: string;
  /** Clothes, folded piles, books and shoes inside, to see it in use. */
  contents: boolean;
  doors: "hinged" | "sliding" | "none";
  /** Sliding door panels (0: by the width). */
  panels: number;
  front: Front;
  frontColour: string;
  handle: Handle;
  handleColour: string;
  /** LED strips inside: none, in glass-fronted and open bays, or in every bay. */
  lights: "none" | "glass" | "all";
  /** A door contact per door: the doors open in 3D. */
  contacts: boolean;
  room: string;
  /** The wall it stands against (-1: the kit picks one). */
  wall: number;
  m: string;
  r: string;
}

const tall = (p: KitParams) => p.type !== "sideboard" && p.type !== "tv";

/** The form, by section (texts kit_wardrobe_<key>, kit_wardrobe_sec_<section>). */
export const WARDROBE_SECTIONS: KitSection[] = [
  {
    key: "fit",
    fields: [
      { key: "type", type: "choice", options: TYPES, hint: true },
      { key: "width", type: "number", unit: "mm", min: 0.3, max: 6, step: 0.01, auto: true, hint: true },
      { key: "align", type: "choice", options: ["left", "centre", "right"], buttons: true, show: (p) => p.width !== 0 },
      { key: "height", type: "number", unit: "mm", min: 0.5, max: 3.2, step: 0.01, auto: true, hint: true },
      { key: "depthPreset", type: "choice", options: ["350", "580", "custom"], buttons: true },
      { key: "depth", type: "number", unit: "mm", min: 0.25, max: 0.8, step: 0.01, show: (p) => p.depthPreset === "custom" },
      { key: "slope", type: "choice", options: ["none", "left", "right"], buttons: true, hint: true, show: tall },
      { key: "lowHeight", type: "number", unit: "mm", min: 0.3, max: 2.4, step: 0.01, show: (p) => tall(p) && p.slope !== "none" },
      { key: "corner", type: "choice", options: ["none", "left", "right"], buttons: true, hint: true, show: (p) => p.type === "fitted" || p.type === "freestanding" || p.type === "shelving" },
      { key: "returnLength", type: "number", unit: "mm", min: 0.6, max: 5, step: 0.01, auto: true, show: (p) => p.corner !== "none" },
    ],
  },
  {
    key: "carcass",
    fields: [
      { key: "plinth", type: "number", unit: "mm", min: 0, max: 0.15, step: 0.005 },
      { key: "cornice", type: "toggle" },
      { key: "sidePanels", type: "toggle", hint: true },
      { key: "scribe", type: "number", unit: "mm", min: 0, max: 0.1, step: 0.005, hint: true },
      { key: "carcassColour", type: "colour" },
      { key: "contents", type: "toggle" },
    ],
  },
  {
    key: "doors",
    fields: [
      { key: "doors", type: "choice", options: ["hinged", "sliding", "none"], buttons: true, hint: true },
      { key: "panels", type: "number", unit: "count", min: 2, max: 6, step: 1, auto: true, show: (p) => p.doors === "sliding" },
      { key: "front", type: "choice", options: FRONTS, buttons: true, show: (p) => p.doors !== "none" },
      { key: "frontColour", type: "colour" },
      { key: "handle", type: "choice", options: HANDLES, buttons: true, show: (p) => p.doors !== "sliding" },
      { key: "handleColour", type: "colour" },
    ],
  },
  {
    key: "live",
    fields: [
      { key: "lights", type: "choice", options: ["none", "glass", "all"], buttons: true, hint: true },
      { key: "contacts", type: "toggle", hint: true, show: (p) => p.doors !== "none" },
    ],
  },
];

/** What each type of unit starts with. */
export function typeDefaults(type: UnitKind): Partial<WardrobeParams> {
  const common = { slope: "none" as const, corner: "none" as const, returnLength: 0, align: "centre" as const };
  switch (type) {
    case "freestanding":
      return { ...common, width: 1.0, height: 2.0, depthPreset: "580", plinth: 0.07, cornice: true, sidePanels: true, scribe: 0, doors: "hinged", front: "shaker", handle: "knob" };
    case "shelving":
      return { ...common, width: 1.2, height: 2.0, depthPreset: "350", plinth: 0.07, cornice: false, sidePanels: true, scribe: 0, doors: "none", front: "slab", handle: "bar" };
    case "alcove":
      return { ...common, width: 0, height: 0, depthPreset: "350", plinth: 0.1, cornice: true, sidePanels: false, scribe: 0.02, doors: "hinged", front: "shaker", handle: "knob" };
    case "sideboard":
      return { ...common, width: 1.6, height: 0.8, depthPreset: "custom", depth: 0.45, plinth: 0.08, cornice: false, sidePanels: true, scribe: 0, doors: "hinged", front: "slab", handle: "bar" };
    case "tv":
      return { ...common, width: 2.6, height: 2.1, depthPreset: "custom", depth: 0.4, plinth: 0.08, cornice: false, sidePanels: true, scribe: 0, doors: "hinged", front: "slab", handle: "push" };
    case "understairs":
      return { ...common, width: 0, height: 0, slope: "right", lowHeight: 0.6, depthPreset: "580", plinth: 0.05, cornice: false, sidePanels: false, scribe: 0.02, doors: "hinged", front: "slab", handle: "knob" };
    default:
      return { ...common, width: 0, height: 0, depthPreset: "580", plinth: 0.1, cornice: false, sidePanels: false, scribe: 0.03, doors: "hinged", front: "slab", handle: "bar" };
  }
}

export function wardrobeDefaults(ctx: KitContext): WardrobeParams {
  void ctx;
  return {
    type: "fitted",
    width: 0,
    align: "centre",
    height: 0,
    depthPreset: "580",
    depth: 0.58,
    slope: "none",
    lowHeight: 1.0,
    corner: "none",
    returnLength: 0,
    plinth: 0.1,
    cornice: false,
    sidePanels: false,
    scribe: 0.03,
    carcassColour: "#f2efe9",
    contents: true,
    doors: "hinged",
    panels: 0,
    front: "slab",
    frontColour: "#e9e4da",
    handle: "bar",
    handleColour: "#3b3b3b",
    lights: "glass",
    contacts: false,
    room: "",
    wall: -1,
    m: "",
    r: "",
  };
}

const ROW_TEXT = /^[a-z0-9_:,]{0,500}$/;

/** Stored or typed parameters, whole and in range. */
export function readWardrobeParams(raw: Record<string, unknown>, ctx: KitContext): WardrobeParams {
  const d = wardrobeDefaults(ctx);
  const p = readParams({ sections: WARDROBE_SECTIONS }, raw, d as unknown as KitParams) as unknown as WardrobeParams;
  p.room = typeof raw.room === "string" && raw.room.length <= 40 ? raw.room : "";
  p.wall = typeof raw.wall === "number" && Number.isInteger(raw.wall) && raw.wall >= -1 && raw.wall < 64 ? raw.wall : -1;
  for (const k of ROWS) p[k] = typeof raw[k] === "string" && ROW_TEXT.test(raw[k] as string) ? (raw[k] as string) : "";
  if (p.panels !== 0) p.panels = Math.round(p.panels);
  return p;
}

/** The carcass depth (m). */
export function carcassDepth(p: Pick<WardrobeParams, "depthPreset" | "depth">): number {
  return p.depthPreset === "custom" ? p.depth : Number(p.depthPreset) / 1000;
}

/** Fields whose change lays the bays out again (the rows go back to the proposal). */
const RESETS = new Set(["type", "width", "align", "corner", "returnLength", "scribe", "sidePanels", "doors", "panels", "slope", "lowHeight", "room", "wall"]);

/** A field changed by hand: a new type brings its own defaults; a change of the fit lays the bays out again. */
export function wardrobeChanged(p: KitParams, key: string): KitParams {
  let out: KitParams = { ...p };
  if (key === "type") out = { ...out, ...(typeDefaults(p.type as UnitKind) as KitParams) };
  if (RESETS.has(key)) for (const k of ROWS) out[k] = "";
  if (key === "room") out.wall = -1;
  // a sliding door has a profile for a handle, and sliding under a sloping top does not work: hinged doors there
  if (key === "slope" && p.slope !== "none" && p.doors === "sliding") out.doors = "hinged";
  return out;
}
