// The colours the house is built with (#436, ported from NeonPlan 3D 3.1, MIT, (c) 2026 Mastershort): the neon ones,
// which every look and palette style recolours in the shader, or natural materials for the homely styles (wood floors,
// light walls, fabric and wood furniture, white window frames, a grey roof). Switching between them builds the house
// once; nothing is added per frame. Several views on a page share this module: each sets its own palette (and the
// light look, furniture.ts) before it models anything (viewer3d.ts `usePalette`).

import { hasDressedShell } from "../surface-materials.ts";

let natural = false;
let cutTop: number | null = null;
let tints = false;
let facade: number | null = null;

/** Every colour table: the object the models read, and its two sets of colours. */
const tables: { live: object; neon: object; nat: object }[] = [];

/** Natural materials on or off, with the colour of the cut wall tops (null: light like the walls). Whether anything changed. */
export function setNaturalPalette(on: boolean, top: number | null = null): boolean {
  const t = on ? top : null;
  const changed = on !== natural || t !== cutTop;
  natural = on;
  cutTop = t;
  // the tables take the colours in place: the models read plain properties (modelling reads them very often)
  if (changed) for (const tb of tables) Object.assign(tb.live, natural ? tb.nat : tb.neon);
  return changed;
}

export function naturalPalette(): boolean {
  return natural;
}

let trueColours = false;

/**
 * Items' own role colours as they are (#602): in Realistic and the natural styles a placed item's colour for a role (a
 * kitchen's dark green fronts, a navy wardrobe) is built in with the wall colours' mark and shown as it is. The other
 * looks draw it lifted to full colour and keep it only while it is bright and strong (#609). Whether anything changed.
 */
export function setTrueColours(on: boolean): boolean {
  const changed = on !== trueColours;
  trueColours = on;
  return changed;
}

/** Items' own role colours are built in as they are now. */
export function trueColouring(): boolean {
  return trueColours;
}

/** What the models are built from now: a part of every cache key of modelled pieces. */
export function paletteKey(): string {
  return (natural ? `nat${cutTop ?? ""}` : "") + (tints ? `w${facade ?? ""}` : "");
}

/**
 * The mark of a wall colour in the geometry (#437): its vertex colour is stored this much too high on each channel
 * (a colour never reaches it otherwise), the themed shader takes it off and lets the colour through as it is (the
 * styles and Realistic turn the neon colours grey otherwise; floors have their exact tints for this).
 */
export const WALL_TINT = 2;

/**
 * An own floor colour (#644) carries its material's structure in the mark: so many times WALL_TINT too high. 1: none of
 * the shader's (a pattern of its own lies on it, surface-fx.ts), 2 planks, 3 tile joints, 4 a fine grain. The shader reads
 * it back, so a dark colour does not turn planks into carpet.
 */
export const FLOOR_MARK = { own: 1, planks: 2, joints: 3, grain: 4 } as const;

/**
 * The mark of a sign (S5 of the style packs, #783): a warning's floor, a door's padlock. A palette or natural materials
 * show it exactly as it is, whatever the style says of signal colours, so no style can hide a leak or a jammed lock. The
 * four looks that ship map it as before. Counts on from FLOOR_MARK.
 */
export const SIGN_MARK = 5;

/** A colour with the mark of a sign. */
export const signColor = <C extends { r: number; g: number; b: number; setRGB(r: number, g: number, b: number): C }>(c: C): C => c.setRGB(c.r + SIGN_MARK * WALL_TINT, c.g + SIGN_MARK * WALL_TINT, c.b + SIGN_MARK * WALL_TINT);

/** How many times WALL_TINT a stored red channel carries (0: no own colour); the shader's `own` in theme.ts. */
export const markOf = (r: number): number => Math.floor(r / WALL_TINT + 0.25);

/** "#rrggbb" as a colour number, null for anything else (a wall colour, the facade colour: #437). */
export function hexColor(hex: string | null | undefined): number | null {
  return typeof hex === "string" && /^#[0-9a-fA-F]{6}$/.test(hex) ? parseInt(hex.slice(1), 16) : null;
}

/** The parts of a building whose wall colours matter here (a Building, without importing it). */
interface Tinted {
  settings?: { facade_color?: string | null; roof?: { material?: string | null; color?: string | null; sections?: { material?: string | null; color?: string | null }[] } | null };
  floors: { rooms: { floor_color?: string | null; wall_color?: string | null; wall_colors?: (string | null)[] | null; facades?: (string | null)[] | null }[]; walls?: { color?: string | null }[] }[];
}

/** Whether a building has a wall, floor or facade colour at all. */
export function hasWallColours(b: Tinted | null | undefined): boolean {
  // a roof covering or colour and a facade finish show the same way (#635)
  return !!b && (hasDressedShell(b) || hexColor(b.settings?.facade_color) !== null || b.floors.some((f) => f.rooms.some((r) => hexColor(r.wall_color) !== null || hexColor(r.floor_color) !== null || !!r.wall_colors?.some((c) => hexColor(c) !== null)) || !!f.walls?.some((w) => hexColor(w.color) !== null)));
}

/**
 * Wall colours on or off (#437): they are built into the walls only where they show (the Homely styles and Realistic;
 * Neon and the other looks keep their own wall colour), with the facade colour (null: the outer sides stay like the
 * walls). Whether anything changed.
 */
export function setWallTints(on: boolean, facadeHex: string | null | undefined = null): boolean {
  const f = on ? hexColor(facadeHex) : null;
  const changed = on !== tints || f !== facade;
  tints = on;
  facade = f;
  return changed;
}

/** Wall colours are built into the walls now. */
export function wallTinting(): boolean {
  return tints;
}

/** The colour of the outer sides of the walls (null: like the walls). */
export function facadeColor(): number | null {
  return facade;
}

/** The colour of cut wall tops in the natural palette (null = light, like the walls). */
export function cutTopColor(): number | null {
  return cutTop;
}

/**
 * A colour table that holds its natural twin's colours while natural materials are on (a getter in the twin is read
 * each time the palette changes).
 */
export function palette<T extends object>(neon: T, nat: T): T {
  const live = { ...neon };
  tables.push({ live, neon: { ...neon }, nat });
  if (natural) Object.assign(live, nat);
  return live;
}
