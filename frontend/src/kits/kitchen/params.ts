// The kitchen kit's parameters (#597): the form, the defaults and their ranges. Lengths in metres. Besides the form's
// fields a kitchen keeps its room and main wall, and the units of each run as short texts (units.ts): empty means
// "the proposal", so a kitchen starts from the kit's own layout until a unit is changed by hand.

import { readParams, type KitContext, type KitParams, type KitSection } from "../kit.ts";
import { EXTRAS, LAYOUTS, type Extra, type Layout } from "./layout.ts";
import { FRONTS, HANDLES, type FrontStyle, type HandleStyle } from "./units.ts";

export const WORKTOPS = ["laminate", "wood", "quartz"] as const;
export type Worktop = (typeof WORKTOPS)[number];

/** The rows of units a kitchen keeps (parameter names): base and wall units of runs a, b and c, and the island's. */
export const ROWS = ["ab", "aw", "bb", "bw", "cb", "cw", "ib"] as const;
export type RowKey = (typeof ROWS)[number];

export interface KitchenParams {
  layout: Layout;
  turn: "left" | "right";
  extra: Extra;
  islandLength: number;
  aisle: number;
  oven: "under" | "tall";
  hood: "chimney" | "integrated";
  wallUnits: boolean;
  dishwasher: boolean;
  washer: boolean;
  wallY: number;
  wallDeep: "300" | "350";
  front: FrontStyle;
  frontColour: string;
  carcassColour: string;
  handle: HandleStyle;
  handleColour: string;
  worktop: Worktop;
  worktopColour: string;
  upstand: boolean;
  splashback: boolean;
  splashColour: string;
  live: boolean;
  leds: boolean;
  /** The hob on the island or peninsula. */
  islandHob: boolean;
  /** Over an island or peninsula hob: a chimney hood hanging from the ceiling, a flush ceiling extractor, or none. */
  islandHood: "chimney" | "ceiling" | "none";
  /** The plan room it is fitted into ("": the kit picks one). */
  room: string;
  /** The main run's wall in that room (-1: the kit picks one). */
  wall: number;
  ab: string;
  aw: string;
  bb: string;
  bw: string;
  cb: string;
  cw: string;
  ib: string;
}

const hasExtra = (p: KitParams) => p.extra !== "none";

/** The form, by section (texts kit_kitchen_<key>, kit_kitchen_sec_<section>). */
export const KITCHEN_SECTIONS: KitSection[] = [
  {
    key: "layout",
    fields: [
      { key: "layout", type: "choice", options: LAYOUTS, buttons: true, hint: true },
      { key: "turn", type: "choice", options: ["left", "right"], buttons: true, show: (p) => p.layout === "l" || (p.layout === "single" && p.extra === "peninsula") },
      { key: "extra", type: "choice", options: EXTRAS, buttons: true },
      { key: "islandLength", type: "number", unit: "mm", min: 1.2, max: 3.6, step: 0.05, show: hasExtra },
      { key: "aisle", type: "number", unit: "mm", min: 0.9, max: 1.6, step: 0.05, hint: true, show: (p) => p.extra === "island" },
      { key: "islandHob", type: "toggle", show: hasExtra },
      { key: "islandHood", type: "choice", options: ["chimney", "ceiling", "none"], buttons: true, hint: true, show: hasExtra },
    ],
  },
  {
    key: "units",
    fields: [
      { key: "oven", type: "choice", options: ["under", "tall"], buttons: true },
      { key: "hood", type: "choice", options: ["chimney", "integrated"], buttons: true },
      { key: "dishwasher", type: "toggle" },
      { key: "washer", type: "toggle" },
      { key: "wallUnits", type: "toggle" },
      { key: "wallY", type: "number", unit: "mm", min: 1.4, max: 1.6, step: 0.01, hint: true },
      { key: "wallDeep", type: "choice", options: ["300", "350"], buttons: true },
    ],
  },
  {
    key: "style",
    fields: [
      { key: "front", type: "choice", options: FRONTS, buttons: true },
      { key: "frontColour", type: "colour" },
      { key: "carcassColour", type: "colour" },
      { key: "handle", type: "choice", options: HANDLES, buttons: true, show: (p) => p.front !== "handleless" },
      { key: "handleColour", type: "colour", show: (p) => p.front === "handleless" || p.handle !== "none" },
      { key: "worktop", type: "choice", options: WORKTOPS, buttons: true },
      { key: "worktopColour", type: "colour" },
      { key: "upstand", type: "toggle" },
      { key: "splashback", type: "toggle" },
      { key: "splashColour", type: "colour", show: (p) => p.splashback === true },
    ],
  },
  {
    key: "live",
    fields: [
      { key: "live", type: "toggle", hint: true },
      { key: "leds", type: "toggle", hint: true },
    ],
  },
];

/** A worktop's usual colour. */
export const WORKTOP_COLOURS: Record<Worktop, string> = { laminate: "#d9d3c7", wood: "#b07a47", quartz: "#ebe9e4" };

export function kitchenDefaults(ctx: KitContext): KitchenParams {
  void ctx;
  return {
    layout: "l",
    turn: "right",
    extra: "none",
    islandLength: 1.8,
    aisle: 1.1,
    oven: "tall",
    hood: "chimney",
    wallUnits: true,
    dishwasher: true,
    washer: false,
    wallY: 1.45,
    wallDeep: "300",
    front: "shaker",
    frontColour: "#5d7263",
    carcassColour: "#f1eee8",
    handle: "bar",
    handleColour: "#b39a62",
    worktop: "quartz",
    worktopColour: WORKTOP_COLOURS.quartz,
    upstand: true,
    splashback: true,
    splashColour: "#e8e4dc",
    live: false,
    leds: true,
    islandHob: false,
    islandHood: "chimney",
    room: "",
    wall: -1,
    ab: "",
    aw: "",
    bb: "",
    bw: "",
    cb: "",
    cw: "",
    ib: "",
  };
}

const ROW_TEXT = /^[a-z0-9_:,]{0,700}$/;

/** Stored or typed parameters, whole and in range. */
export function readKitchenParams(raw: Record<string, unknown>, ctx: KitContext): KitchenParams {
  const d = kitchenDefaults(ctx);
  const p = readParams({ sections: KITCHEN_SECTIONS }, raw, d as unknown as KitParams) as unknown as KitchenParams;
  p.room = typeof raw.room === "string" && raw.room.length <= 40 ? raw.room : "";
  p.wall = typeof raw.wall === "number" && Number.isInteger(raw.wall) && raw.wall >= -1 && raw.wall < 64 ? raw.wall : -1;
  for (const k of ROWS) p[k] = typeof raw[k] === "string" && ROW_TEXT.test(raw[k] as string) ? (raw[k] as string) : "";
  // the stored parameters stay under the item's limit (4000 characters): units' own colours go first, longest row first
  for (const k of [...ROWS].sort((a, b) => p[b].length - p[a].length)) {
    if (JSON.stringify(p).length <= MAX_TEXT) break;
    p[k] = p[k].replace(/:([a-z]*):[0-9a-f]{6}/g, ":$1:");
  }
  // then their own fronts and handles
  for (const k of [...ROWS].sort((a, b) => p[b].length - p[a].length)) {
    if (JSON.stringify(p).length <= MAX_TEXT) break;
    p[k] = p[k].replace(/(^|,)([a-z0-9_]+:\d+)[^,]*/g, "$1$2");
  }
  return p;
}

/** The most characters the kitchen's parameters take as JSON (the item's limit is 4000). */
export const MAX_TEXT = 3900;

/** Fields whose change lays the kitchen out again (its rows go back to the proposal), and the rows each one resets. */
const RESETS: Record<string, readonly RowKey[]> = {
  layout: ROWS,
  turn: ROWS,
  extra: ROWS,
  oven: ROWS,
  dishwasher: ROWS,
  washer: ROWS,
  islandLength: ROWS,
  islandHob: ROWS,
  aisle: ["ib"],
  hood: ["aw", "bw", "cw"],
  wallUnits: ["aw", "bw", "cw"],
  wallY: ["aw", "bw", "cw"],
  wallDeep: ROWS,
  room: ROWS,
  wall: ROWS,
};

/** A field changed by hand: the rows it affects follow the proposal again; a new worktop brings its colour. */
export function kitchenChanged(p: KitParams, key: string): KitParams {
  const out: KitParams = { ...p };
  for (const k of RESETS[key] ?? []) out[k] = "";
  if (key === "worktop") out.worktopColour = WORKTOP_COLOURS[p.worktop as Worktop] ?? WORKTOP_COLOURS.quartz;
  if (key === "room") out.wall = -1;
  return out;
}
