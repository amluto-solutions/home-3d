// The wardrobe kit's bays (#602): what a bay holds (hanging, shelves, drawers, shoe racks, a cupboard under open
// shelves, a TV space), the widths it comes in, its door, and the UK sizes every bay shares. A run of bays is stored as
// a short text, so a whole wardrobe fits the kit's parameters. Pure data and text, no DOM.

/** What a bay holds (texts `kit_wardrobe_c_<id>`), in the order the type list shows them. */
export const BAY_TYPES = ["hang", "hang2", "shelves", "drawers", "shoes", "cupboard", "tv", "filler"] as const;
export type BayType = (typeof BAY_TYPES)[number];

/** A bay's door (texts `kit_wardrobe_door_<id>`): none, or a front of its own; without one the wardrobe's front. */
export const BAY_DOORS = ["none", "slab", "shaker", "glass", "mirror"] as const;
export type BayDoor = (typeof BAY_DOORS)[number];

/** Fronts of the whole wardrobe (texts `kit_wardrobe_front_<id>`). */
export const FRONTS = ["slab", "shaker", "glass", "mirror"] as const;
export type Front = (typeof FRONTS)[number];

/** Handles (texts `kit_wardrobe_handle_<id>`): push-to-open has none to see. */
export const HANDLES = ["bar", "knob", "push", "none"] as const;
export type Handle = (typeof HANDLES)[number];

/** One bay as stored: what it holds, its width (mm), a count (shelves, drawers, racks; 0: the kit's), its own door. */
export interface Bay {
  type: BayType;
  w: number;
  n?: number;
  door?: BayDoor;
  /** Door leaves over it (hinged doors): 1 or 2; without it one up to 600 mm, two above. */
  leaves?: 1 | 2;
  /** "#rrggbb": its own front colour. */
  colour?: string;
}

/** The widths a bay may have (mm): a usual bay 300 to 1200 (400 to 1000 proposed), a TV space 600 to 2400, a filler any. */
export function widthRange(type: BayType): [number, number] {
  if (type === "filler") return [10, 3000];
  if (type === "tv") return [600, 2400];
  return [300, 1200];
}

/** The most bays one row keeps. */
export const MAX_ROW_BAYS = 12;

/** UK sizes (metres). */
export const SIZES = {
  /** Carcass boards and doors. */
  board: 0.018,
  back: 0.008,
  door: 0.018,
  gap: 0.003,
  /** A sliding door's track depth in front of the carcass. */
  track: 0.08,
  /** The hat shelf over a hanging rail: at most this high, so a rail is in reach (about 1.88 m). */
  hatShelf: 1.95,
  /** A hanger needs this much depth (inside the doors). */
  hangDepth: 0.55,
  /** One internal or external drawer. */
  drawer: 0.2,
  /** Shelves this far apart when the kit counts them. */
  shelfPitch: 0.35,
  /** A shoe rack's spacing. */
  shoePitch: 0.2,
  /** The lower cupboard of an alcove unit (top of its worktop), and the open shelves' depth above it. */
  cupboardTop: 0.86,
  upperDepth: 0.3,
  /** A TV unit's low cabinet, and the bridge over the TV. */
  tvBase: 0.45,
  bridge: 0.4,
  /** The widest hinged door leaf that hangs well. */
  maxLeaf: 0.6,
  /** A shelf of 18 mm board sags past this span. */
  maxShelfSpan: 0.9,
} as const;

/** A row as stored: `type:width[:count:door:leaves:colour]` per bay, comma separated ("hang:900,drawers:600:4"). */
export function rowText(bays: readonly Bay[]): string {
  return bays
    .slice(0, MAX_ROW_BAYS)
    .map((b) => {
      const extra = [b.n ? String(b.n) : "", b.door ?? "", b.leaves ? String(b.leaves) : "", b.colour ? b.colour.slice(1) : ""];
      while (extra.length && !extra[extra.length - 1]) extra.pop();
      return [b.type, String(Math.round(b.w)), ...extra].join(":");
    })
    .join(",");
}

/** A row from its text: unknown types, widths out of range and broken parts are left out. */
export function readRow(text: unknown): Bay[] {
  if (typeof text !== "string" || !text) return [];
  const out: Bay[] = [];
  for (const one of text.split(",")) {
    const [type, w, n, door, leaves, colour] = one.split(":");
    if (!(BAY_TYPES as readonly string[]).includes(type)) continue;
    const t = type as BayType;
    const width = Math.round(Number(w));
    const [lo, hi] = widthRange(t);
    if (!Number.isFinite(width) || width < lo || width > hi) continue;
    const b: Bay = { type: t, w: width };
    const count = Math.round(Number(n));
    if (count >= 1 && count <= 12) b.n = count;
    if ((BAY_DOORS as readonly string[]).includes(door)) b.door = door as BayDoor;
    if (leaves === "1" || leaves === "2") b.leaves = Number(leaves) as 1 | 2;
    if (/^[0-9a-f]{6}$/i.test(colour ?? "")) b.colour = `#${colour.toLowerCase()}`;
    out.push(b);
    if (out.length >= MAX_ROW_BAYS) break;
  }
  return out;
}

/** The total width of a row (mm). */
export function rowWidth(bays: readonly Pick<Bay, "w">[]): number {
  return bays.reduce((s, b) => s + b.w, 0);
}

/** The bays that hold a count of their own (shelves, drawers, racks), and its range. */
export function countRange(type: BayType): [number, number] | null {
  if (type === "shelves" || type === "cupboard") return [1, 10];
  if (type === "drawers") return [1, 6];
  if (type === "shoes") return [1, 6];
  return null;
}
