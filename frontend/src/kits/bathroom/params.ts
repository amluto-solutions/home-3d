// The bathroom kit's parameters (#614): the form, the defaults and their ranges. Besides the form's fields a bathroom
// keeps its room, each wall's fittings as short texts (fittings.ts: `f<i>` on the floor, `w<i>` on the wall; empty
// means "the proposal") and each wall's tiling, so it starts from the kit's own layout until a fitting is changed by hand.

import { readParams, type KitContext, type KitParams, type KitSection } from "../kit.ts";

export const WASH = ["auto", "bath", "shower", "both", "none"] as const;
export type Wash = (typeof WASH)[number];
export const BATHS = ["straight", "p", "free", "corner"] as const;
export const SHOWERS = ["quad", "square", "rect", "walkin"] as const;
export const BASINS = ["ped", "semi", "vanity", "vanity_hung", "double", "counter", "combo"] as const;
export const WCS = ["cc", "btw", "hung"] as const;
export const MIRRORS = ["none", "plain", "lit", "cabinet"] as const;
/** Tiling on a wall (texts `kit_bathroom_tiles_<id>`): auto follows the fittings. */
export const TILINGS = ["auto", "none", "splash", "half", "full"] as const;
export type Tiling = (typeof TILINGS)[number];

/** The most walls a bathroom keeps fittings on (a room with more keeps the proposal on the rest). */
export const MAX_WALLS = 8;
export const FLOOR_ROWS = Array.from({ length: MAX_WALLS }, (_, i) => `f${i}`);
export const WALL_ROWS = Array.from({ length: MAX_WALLS }, (_, i) => `w${i}`);
const ROWS = [...FLOOR_ROWS, ...WALL_ROWS];

export interface BathroomParams {
  wash: Wash;
  bath: (typeof BATHS)[number];
  shower: (typeof SHOWERS)[number];
  basin: (typeof BASINS)[number];
  wc: (typeof WCS)[number];
  rail: boolean;
  mirror: (typeof MIRRORS)[number];
  storage: boolean;
  tiling: Tiling;
  tileColour: string;
  sanitaryColour: string;
  frontColour: string;
  topColour: string;
  tapColour: string;
  live: boolean;
  fan: boolean;
  leds: boolean;
  ufh: boolean;
  leak: boolean;
  /** The plan room it is fitted into ("": the kit picks one). */
  room: string;
  /** Each wall's tiling: `level[:rrggbb]` per wall, comma separated ("full,half:ffffff,,none"); empty: the form's. */
  tiles: string;
  [row: string]: string | boolean;
}

/** The form, by section (texts kit_bathroom_<key>, kit_bathroom_sec_<section>). */
export const BATHROOM_SECTIONS: KitSection[] = [
  {
    key: "layout",
    fields: [
      { key: "wash", type: "choice", options: WASH, buttons: true, hint: true },
      { key: "bath", type: "choice", options: BATHS, buttons: true, show: (p) => p.wash !== "shower" && p.wash !== "none" },
      { key: "shower", type: "choice", options: SHOWERS, buttons: true, show: (p) => p.wash !== "bath" && p.wash !== "none" },
      { key: "wc", type: "choice", options: WCS, buttons: true, show: (p) => p.basin !== "combo" },
      { key: "basin", type: "choice", options: BASINS },
      { key: "rail", type: "toggle" },
      { key: "mirror", type: "choice", options: MIRRORS, buttons: true },
      { key: "storage", type: "toggle", hint: true },
    ],
  },
  {
    key: "style",
    fields: [
      { key: "tiling", type: "choice", options: TILINGS, buttons: true, hint: true },
      { key: "tileColour", type: "colour" },
      { key: "sanitaryColour", type: "colour" },
      { key: "frontColour", type: "colour" },
      { key: "topColour", type: "colour" },
      { key: "tapColour", type: "colour" },
    ],
  },
  {
    key: "live",
    fields: [
      { key: "live", type: "toggle", hint: true },
      { key: "fan", type: "toggle", hint: true },
      { key: "leds", type: "toggle", hint: true },
      { key: "ufh", type: "toggle", hint: true },
      { key: "leak", type: "toggle", hint: true },
    ],
  },
];

/**
 * The default white sanitaryware and furniture and chrome taps. While a colour is its default the item leaves that role
 * to the look's own palette (build.ts itemFields): the theme's white and chrome read as white and chrome in every look,
 * where an own light colour turns warm in the realistic one.
 */
export const SANITARY_WHITE = "#f7f7f4";
export const FRONT_WHITE = "#f4f3f0";
export const CHROME = "#d4d8dc";
export const TOP_WHITE = "#efede9";

export function bathroomDefaults(ctx: KitContext): BathroomParams {
  void ctx;
  const p: BathroomParams = {
    wash: "auto",
    bath: "straight",
    shower: "rect",
    basin: "vanity_hung",
    wc: "btw",
    rail: true,
    mirror: "lit",
    storage: false,
    tiling: "auto",
    tileColour: "#e9e6df",
    sanitaryColour: SANITARY_WHITE,
    frontColour: FRONT_WHITE,
    topColour: TOP_WHITE,
    tapColour: CHROME,
    live: true,
    fan: true,
    leds: true,
    ufh: false,
    leak: false,
    room: "",
    tiles: "",
  };
  for (const k of ROWS) p[k] = "";
  return p;
}

const ROW_TEXT = /^[a-z0-9_:,|]{0,400}$/;
const TILES_TEXT = /^[a-z0-9:,]{0,200}$/;

/** The most characters the bathroom's parameters take as JSON (the item's limit is 4000). */
export const MAX_TEXT = 3900;

/** Stored or typed parameters, whole and in range. */
export function readBathroomParams(raw: Record<string, unknown>, ctx: KitContext): BathroomParams {
  const d = bathroomDefaults(ctx);
  const p = readParams({ sections: BATHROOM_SECTIONS }, raw, d as unknown as KitParams) as unknown as BathroomParams;
  p.room = typeof raw.room === "string" && raw.room.length <= 40 ? raw.room : "";
  p.tiles = typeof raw.tiles === "string" && TILES_TEXT.test(raw.tiles) ? raw.tiles : "";
  for (const k of ROWS) p[k] = typeof raw[k] === "string" && ROW_TEXT.test(raw[k] as string) ? (raw[k] as string) : "";
  // under the item's limit: the fittings' own colours go first, longest row first
  for (const k of [...ROWS].sort((a, b) => String(p[b]).length - String(p[a]).length)) {
    if (JSON.stringify(p).length <= MAX_TEXT) break;
    p[k] = String(p[k]).replace(/(:\d*):[0-9a-f]{6}/g, "$1:");
  }
  return p;
}

/** Fields whose change lays the bathroom out again (its rows go back to the proposal). */
const RESETS = new Set(["wash", "bath", "shower", "basin", "wc", "rail", "mirror", "storage", "fan", "room"]);

/** A field changed by hand: the rows follow the proposal again; another room also takes each wall's own tiling back. */
export function bathroomChanged(p: KitParams, key: string): KitParams {
  const out: KitParams = { ...p };
  if (RESETS.has(key)) for (const k of ROWS) out[k] = "";
  if (key === "room") out.tiles = "";
  return out;
}

/** A wall's tiling as stored: its level (auto: the form's) and its own colour. */
export function wallTiles(p: Pick<BathroomParams, "tiles" | "tiling">, wall: number): { level: Tiling; colour: string | null; own: boolean } {
  const [level, colour] = (p.tiles.split(",")[wall] ?? "").split(":");
  const own = (TILINGS as readonly string[]).includes(level) && level !== "auto";
  return { level: own ? (level as Tiling) : p.tiling, colour: /^[0-9a-f]{6}$/.test(colour ?? "") ? `#${colour}` : null, own };
}

/** The tiles text with one wall's tiling changed. */
export function setWallTiles(tiles: string, wall: number, level: Tiling | null, colour: string | null): string {
  const list = tiles ? tiles.split(",") : [];
  while (list.length <= wall) list.push("");
  list[wall] = [level && level !== "auto" ? level : colour ? "auto" : "", colour ? colour.slice(1).toLowerCase() : ""].filter((x, i) => x || i === 0).join(":").replace(/^:$/, "");
  while (list.length && !list[list.length - 1]) list.pop();
  return list.join(",");
}
