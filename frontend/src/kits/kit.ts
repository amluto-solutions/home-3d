// The kit framework (#595): what a kit is, and the registry of the kits there are. A kit builds furniture to measure:
// a form of parameters (sections of fields), defaults, and generate(), which turns the parameters into a pack item
// recipe (parts, plan symbol, opening) with recipe.ts. The Kits page (kit-editor.ts) draws any kit from this
// description; docs/kits.md says how to add one. Everything here is in the kits bundle (home-3d-kits.js) only: a placed
// kit item is drawn from its stored recipe, without the kit.

import type { Floor } from "../model.ts";
import type { PackItem } from "../packs.ts";
import type { BuiltRecipe } from "./recipe.ts";

/** What a kit knows of the house it builds for. */
export interface KitContext {
  /**
   * The height from this floor to the next one up (its elevation minus this floor's), or this floor's height plus a
   * slab when there is none above: what a stair climbs.
   */
  floorToFloor: number;
  /** The clear height of that floor (its floor to its ceiling), when known: where the floor above starts. */
  ceiling?: number;
  /** The floor the kit item is meant for, by name (for texts). */
  floorName?: string;
  /** That floor of the plan (#597): its rooms, walls, doors and windows, for a kit that fits a room (a kitchen). */
  floor?: Floor;
  /** The thickness of the plan's interior walls (an interior wall stands half of it into each room). */
  wallInterior?: number;
  /** The room open in the editor when the Kits page opened (a kitchen starts in it). */
  roomId?: string | null;
}

/** The parameters of a kit: plain JSON, stored with the item (`kit.params`). */
export type KitParams = Record<string, number | string | boolean>;

/** A form field. Its label is the text `kit_<kit>_<key>`, its help (when there is one) `kit_<kit>_<key>_hint`. */
export type KitField =
  | {
      key: string;
      type: "number";
      /** How it is shown and typed: millimetres, metres, degrees or a plain count. The parameter is stored in metres
       * for "mm" and "m", in degrees for "deg". */
      unit: "mm" | "m" | "deg" | "count";
      min: number;
      max: number;
      step: number;
      /** The field may be left to the kit ("Auto"): the parameter is then null-like (0) and the kit works it out. */
      auto?: boolean;
      hint?: boolean;
      show?: (p: KitParams) => boolean;
    }
  | {
      key: string;
      type: "choice";
      /** The choices; each one's text is `kit_<kit>_<key>_<option>`. */
      options: readonly string[];
      /** Shown as a row of buttons instead of a list (a few short choices). */
      buttons?: boolean;
      hint?: boolean;
      show?: (p: KitParams) => boolean;
    }
  | { key: string; type: "toggle"; hint?: boolean; show?: (p: KitParams) => boolean }
  | { key: string; type: "colour"; show?: (p: KitParams) => boolean };

/** A section of the form; its title is the text `kit_<kit>_sec_<key>`. */
export interface KitSection {
  key: string;
  fields: KitField[];
}

/** A rule a kit checks (a building regulation, a good practice): shown as a hint, never a block. */
export interface KitHint {
  /** ok: within the rule; warn: outside it; info: something to know. */
  level: "ok" | "warn" | "info";
  /** The text `kit_<kit>_rule_<key>`, filled in with `vars`. */
  key: string;
  vars?: Record<string, string | number>;
}

/**
 * One piece of a kit that makes several items (#597: a kitchen makes one item per run of units and one for the island):
 * saved as an item of its own (id `<id>_<key>`, name "<name> · <piece name>"), so each run is placed along its wall.
 */
export interface KitPiece extends BuiltRecipe {
  /** Lower-case letters and digits: the end of its item id, and its name `kit_<kit>_piece_<key>`. */
  key: string;
  item?: KitBuild["item"];
  /** Where it goes in the plan (the floor the kit is measured for): its middle and its turn, as a placed item takes them. */
  place?: { x: number; z: number; rotation: number };
}

/** What a kit makes of its parameters: the recipe, and a line or two that sums it up (texts `kit_<kit>_sum_<key>`). */
export interface KitBuild extends BuiltRecipe {
  /** Item fields besides the recipe (colours per role, role names, light, hole …). */
  item?: Partial<Omit<PackItem, "id" | "name" | "size" | "parts" | "symbol" | "kit" | "opening">>;
  summary?: KitHint[];
  /** The rules it checks (texts `kit_<kit>_rule_<key>`): shown as hints, never a block. */
  hints?: KitHint[];
  /**
   * A kit of several items (#597): the items it saves, one per piece. The build itself (size, parts) is then only the
   * picture of the whole on the Kits page and is not saved.
   */
  pieces?: KitPiece[];
}

/** What a kit's own part of the Kits page gets (#597: the kitchen's room, runs and elevation view). */
export interface KitWorkspace {
  params: KitParams;
  ctx: KitContext;
  build: KitBuild | null;
  /** The kit's own text `kit_<kit>_<rest>`. */
  kt: (rest: string, vars?: Record<string, string | number>) => string;
  /** Any text. */
  t: (key: string, vars?: Record<string, string | number>) => string;
  /** Change parameters (as typed in the form: normalised, marks the piece changed). */
  set: (patch: KitParams) => void;
  /** What the kit's part of the page remembers while the piece is open (the chosen run and unit), and a redraw. */
  ui: Record<string, unknown>;
  redraw: () => void;
}

export interface Kit {
  /** The kit's id: stored with every item it builds (`kit.id`), and the prefix of its texts (`kit_<id>_…`). */
  id: string;
  /** A symbol for its button. */
  icon: string;
  /** The form, by section. */
  sections: KitSection[];
  /** Parameters that already make a good piece, for this house. */
  defaults(ctx: KitContext): KitParams;
  /** Parameters as stored or typed, made whole and kept in their ranges (unknown keys dropped, missing ones default). */
  normalize(raw: Record<string, unknown>, ctx: KitContext): KitParams;
  /** The recipe. */
  generate(p: KitParams, ctx: KitContext): KitBuild;
  /** A field was changed by hand (`key`): the parameters with whatever goes with that change (a shape's own defaults). */
  changed?(p: KitParams, key: string): KitParams;
  /**
   * Optional (#613): the parameters once the floor-dependent ones were set for another floor (`fromFloor`), with what
   * goes with them (a stair's fixed riser count that would now give too high or too low a step goes back to Auto).
   */
  follow?(p: KitParams, ctx: KitContext): KitParams;
  /** The kit's own part of the page under the form and the picture (a Lit template), when it has one. */
  workspace?(w: KitWorkspace): unknown;
  /** What a new item of this kit is called (a text key), and the library section and rooms it goes into. */
  newName: string;
  rooms?: string[];
  tags?: string[];
}

const kits = new Map<string, Kit>();

/** Make a kit known to the Kits page. */
export function registerKit(kit: Kit): void {
  kits.set(kit.id, kit);
}

export function getKit(id: string): Kit | undefined {
  return kits.get(id);
}

export function allKits(): Kit[] {
  return [...kits.values()];
}

/**
 * Plain parameters from stored ones: every field of the kit's form from `raw` when it has the right type, else from
 * the defaults; numbers kept within their field's range. A kit's normalize() starts from this.
 */
export function readParams(kit: Pick<Kit, "sections">, raw: Record<string, unknown>, defaults: KitParams): KitParams {
  const out: KitParams = { ...defaults };
  for (const s of kit.sections) {
    for (const f of s.fields) {
      const v = raw[f.key];
      if (f.type === "number") {
        if (typeof v === "number" && Number.isFinite(v)) out[f.key] = f.auto && v === 0 ? 0 : Math.min(f.max, Math.max(f.min, v));
      } else if (f.type === "choice") {
        if (typeof v === "string" && f.options.includes(v)) out[f.key] = v;
      } else if (f.type === "toggle") {
        if (typeof v === "boolean") out[f.key] = v;
      } else if (typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v)) out[f.key] = v.toLowerCase();
    }
  }
  return out;
}

/** A field's value in the unit it is shown in (metres stored, millimetres shown). */
export function shownValue(f: Extract<KitField, { type: "number" }>, v: number): number {
  return f.unit === "mm" ? Math.round(v * 1000) : f.unit === "m" ? Math.round(v * 1000) / 1000 : Math.round(v * 10) / 10;
}

/** A typed value back in the unit it is stored in. */
export function storedValue(f: Extract<KitField, { type: "number" }>, v: number): number {
  return f.unit === "mm" ? v / 1000 : v;
}

/** The parameters a kit takes from the floor (#613): those whose defaults differ between two floor heights, as the floor of `ctx` gives them. */
export function fromFloor(kit: Pick<Kit, "defaults">, ctx: KitContext): KitParams {
  const fresh = kit.defaults(ctx);
  const other = kit.defaults({ ...ctx, floorToFloor: ctx.floorToFloor + 0.5 });
  const out: KitParams = {};
  for (const k of Object.keys(fresh)) if (fresh[k] !== other[k]) out[k] = fresh[k];
  return out;
}

/** A kit's parameters made for the floor of `ctx` (#613): what it takes from the floor set from it, kept whole and in range. */
export function followFloor(kit: Pick<Kit, "defaults" | "normalize" | "follow">, p: KitParams, ctx: KitContext): KitParams {
  const next = kit.normalize({ ...p, ...fromFloor(kit, ctx) }, ctx);
  return kit.follow ? kit.normalize(kit.follow(next, ctx), ctx) : next;
}
