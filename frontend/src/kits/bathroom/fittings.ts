// The bathroom kit's fittings (#614): every fitting type at UK sizes (mm), what it is (a bath, a shower, a WC, a basin,
// furniture, a towel rail; or a mirror, a cabinet, a shelf or a fan on the wall), its sizes, the taps it may have, and
// the space it takes in front of the wall. A wall's fittings are kept as a short text per stretch of wall, so a whole
// bathroom fits the kit's parameters. Pure data and text, no DOM.

/** The row a fitting is in: standing on the floor along the wall, or hung on the wall above. */
export type FitRow = "floor" | "wall";

/** What a fitting is, for the rules and the proposal. */
export type FitKind = "bath" | "shower" | "wc" | "basin" | "furniture" | "rail" | "mirror" | "shelf" | "fan" | "space";

/** Taps and controls (texts `kit_bathroom_tap_<id>`). */
export const TAPS = ["mixer", "pillar", "shower", "floor", "wall", "mono", "electric"] as const;
export type Tap = (typeof TAPS)[number];

export interface FitType {
  id: string;
  row: FitRow;
  kind: FitKind;
  /** The widths along the wall it comes in (mm); empty: any width from 10 to 6000 mm (a space). */
  widths: readonly number[];
  width: number;
  /** Its second size (mm): the depth of a bath or a shower, the height of a towel rail or a mirror; empty: fixed. */
  sizes?: readonly number[];
  size?: number;
  /** Its taps or controls, the first is a new one's. */
  taps?: readonly Tap[];
  /** It stands in a corner (a quadrant shower, a corner bath): as deep as it is wide. */
  corner?: boolean;
  /** It gives way to a fitting put in beside it. */
  flex?: boolean;
  /** Its colour is the furniture's (fronts), not the sanitaryware's. */
  furniture?: boolean;
}

const BATH_TAPS: readonly Tap[] = ["mixer", "pillar", "shower"];
const BASIN_TAPS: readonly Tap[] = ["mono", "pillar", "wall"];
const SHOWER_TAPS: readonly Tap[] = ["mixer", "electric"];
const VANITY = [400, 500, 600, 800, 1000, 1200] as const;

/** Every fitting (texts `kit_bathroom_f_<id>`), in the order the type list shows them. */
export const FIT_TYPES: readonly FitType[] = [
  // baths: 1500 to 1800 long, 700 to 800 wide; a P-shaped shower bath wider at its shower end
  { id: "bath", row: "floor", kind: "bath", widths: [1500, 1600, 1700, 1800], width: 1700, sizes: [700, 750, 800], size: 700, taps: BATH_TAPS },
  { id: "bath_p", row: "floor", kind: "bath", widths: [1500, 1600, 1700], width: 1700, sizes: [800, 850], size: 850, taps: ["shower", "mixer"] },
  { id: "bath_free", row: "floor", kind: "bath", widths: [1500, 1600, 1700, 1800], width: 1700, sizes: [700, 750, 800], size: 750, taps: ["floor", "mixer", "wall"] },
  { id: "bath_corner", row: "floor", kind: "bath", widths: [1200, 1350, 1500], width: 1350, taps: ["mixer", "pillar"], corner: true },
  // showers: a tray and its enclosure
  { id: "sh_quad", row: "floor", kind: "shower", widths: [800, 900, 1000], width: 900, taps: SHOWER_TAPS, corner: true },
  { id: "sh_square", row: "floor", kind: "shower", widths: [760, 800, 900, 1000], width: 900, taps: SHOWER_TAPS },
  { id: "sh_rect", row: "floor", kind: "shower", widths: [1000, 1100, 1200, 1400, 1600, 1700], width: 1200, sizes: [700, 760, 800, 900], size: 800, taps: SHOWER_TAPS },
  { id: "sh_walkin", row: "floor", kind: "shower", widths: [1200, 1400, 1500, 1600], width: 1400, sizes: [800, 900], size: 900, taps: SHOWER_TAPS },
  // WCs: close-coupled (its cistern on the pan), back-to-wall (a unit hides the cistern), wall-hung (a frame in a boxing)
  { id: "wc_cc", row: "floor", kind: "wc", widths: [380], width: 380 },
  { id: "wc_btw", row: "floor", kind: "wc", widths: [500, 600], width: 500, furniture: true },
  { id: "wc_hung", row: "floor", kind: "wc", widths: [500, 600], width: 500 },
  // basins
  { id: "basin_ped", row: "floor", kind: "basin", widths: [450, 500, 550, 600], width: 550, taps: BASIN_TAPS },
  { id: "basin_semi", row: "floor", kind: "basin", widths: [400, 450, 500, 550], width: 450, taps: BASIN_TAPS },
  { id: "basin_cloak", row: "floor", kind: "basin", widths: [350, 400, 450], width: 400, taps: ["mono", "pillar"] },
  { id: "vanity", row: "floor", kind: "basin", widths: VANITY, width: 600, taps: BASIN_TAPS, furniture: true },
  { id: "vanity_hung", row: "floor", kind: "basin", widths: VANITY, width: 600, taps: BASIN_TAPS, furniture: true },
  { id: "vanity2", row: "floor", kind: "basin", widths: [1000, 1200, 1400], width: 1200, taps: BASIN_TAPS, furniture: true },
  { id: "counter", row: "floor", kind: "basin", widths: [600, 800, 1000, 1200], width: 800, taps: ["mono", "wall"], furniture: true },
  // fitted furniture: a WC and vanity in one run, a cupboard, a tall unit
  { id: "combo", row: "floor", kind: "wc", widths: [1000, 1100, 1200], width: 1100, taps: BASIN_TAPS, furniture: true },
  { id: "unit", row: "floor", kind: "furniture", widths: [300, 400, 500, 600], width: 400, furniture: true },
  { id: "tall", row: "floor", kind: "furniture", widths: [300, 350, 400], width: 350, furniture: true },
  // a heated towel rail: its width and height
  { id: "rail", row: "floor", kind: "rail", widths: [400, 500, 600], width: 500, sizes: [700, 800, 1000, 1200], size: 1200 },
  { id: "space", row: "floor", kind: "space", widths: [], width: 300, flex: true },
  // on the wall
  { id: "mirror", row: "wall", kind: "mirror", widths: [400, 500, 600, 800, 1000, 1200], width: 600, sizes: [600, 700, 800, 900], size: 800 },
  { id: "mirror_lit", row: "wall", kind: "mirror", widths: [400, 500, 600, 800, 1000, 1200], width: 600, sizes: [600, 700, 800, 900], size: 800 },
  { id: "mirror_cab", row: "wall", kind: "mirror", widths: [400, 500, 600, 700, 800, 1000], width: 600, furniture: true },
  { id: "shelf", row: "wall", kind: "shelf", widths: [400, 500, 600, 800], width: 600 },
  { id: "wall_unit", row: "wall", kind: "furniture", widths: [300, 400, 600], width: 400, furniture: true },
  { id: "fan", row: "wall", kind: "fan", widths: [150], width: 150 },
  { id: "gap", row: "wall", kind: "space", widths: [], width: 300, flex: true },
];

const BY_ID = new Map(FIT_TYPES.map((t) => [t.id, t]));

export function fitType(id: string): FitType | undefined {
  return BY_ID.get(id);
}

/** One fitting as stored: its type and width, and its second size, colour and taps when not the type's own. */
export interface Fitting {
  type: string;
  /** Millimetres along the wall. */
  w: number;
  /** Millimetres: depth or height (see FitType.sizes). */
  s?: number;
  /** "#rrggbb". */
  colour?: string;
  taps?: Tap;
}

/** The most fittings one stretch of a row keeps. */
export const MAX_ROW_FITTINGS = 12;

/** UK sizes (metres) the fittings share. */
export const SIZES = {
  /** A bath's rim. */
  bathTop: 0.55,
  /** A basin's or a vanity's top. */
  basinTop: 0.85,
  /** A shower tray's top. */
  tray: 0.045,
  /** A shower enclosure's top. */
  screen: 1.95,
  /** A WC's seat. */
  seat: 0.42,
  /** A freestanding bath stands this far from the wall. */
  freeOff: 0.15,
  /** Furniture depth (a unit, a tall unit, a back-to-wall unit). */
  unitDepth: 0.33,
  tallHeight: 1.8,
  /** A mirror's underside, a cabinet's, a shelf's. */
  mirrorY: 1.1,
  cabinetY: 1.2,
  shelfY: 1.05,
  /** A wall cupboard's underside. */
  wallUnitY: 1.45,
} as const;

/** A fitting's second size (mm) as it stands: its own, else its type's (a corner fitting: its width). */
export function sizeOf(f: Pick<Fitting, "type" | "w" | "s">): number {
  const t = fitType(f.type);
  if (!t) return 0;
  if (t.corner || (!t.sizes && t.id.startsWith("sh_square"))) return f.w;
  return f.s && t.sizes?.includes(f.s) ? f.s : (t.size ?? 0);
}

/** How far a fitting reaches into the room from the wall (m): what stands in front of it is measured from here. */
export function depthOf(f: Pick<Fitting, "type" | "w" | "s">): number {
  const t = fitType(f.type);
  if (!t) return 0;
  switch (t.id) {
    case "bath":
    case "bath_p":
    case "sh_rect":
    case "sh_walkin":
      return sizeOf(f) / 1000;
    case "bath_free":
      return sizeOf(f) / 1000 + SIZES.freeOff;
    case "bath_corner":
    case "sh_quad":
    case "sh_square":
      return f.w / 1000;
    case "wc_cc":
      return 0.65;
    case "wc_btw":
    case "wc_hung":
    case "combo":
      return 0.72;
    case "basin_ped":
      return 0.45;
    case "basin_semi":
      return 0.42;
    case "basin_cloak":
      return 0.25;
    case "vanity":
    case "vanity_hung":
    case "vanity2":
    case "counter":
      return 0.46;
    case "unit":
    case "tall":
      return SIZES.unitDepth;
    case "rail":
      return 0.1;
    case "mirror":
    case "mirror_lit":
      return 0.03;
    case "mirror_cab":
      return 0.14;
    case "shelf":
      return 0.12;
    case "wall_unit":
      return 0.22;
    case "fan":
      return 0.04;
    default:
      return 0;
  }
}

/** How high a fitting stands (m): its top (on the floor) or its underside and top (on the wall). */
export function heightOf(f: Pick<Fitting, "type" | "w" | "s" | "taps">, ceiling = 2.4): [number, number] {
  const t = fitType(f.type);
  if (!t) return [0, 0];
  switch (t.kind) {
    case "bath":
      return [0, SIZES.bathTop + (f.taps === "shower" || t.id === "bath_p" ? 1.45 : 0)];
    case "shower":
      return [0, SIZES.tray + SIZES.screen];
    case "wc":
      return [0, t.id === "wc_hung" ? 1.0 : t.id === "wc_cc" ? 0.8 : SIZES.basinTop];
    case "basin":
      return [t.id === "vanity_hung" || t.id === "counter" || t.id === "basin_semi" || t.id === "basin_cloak" ? 0.35 : 0, SIZES.basinTop];
    case "furniture":
      return t.row === "wall" ? [SIZES.wallUnitY, SIZES.wallUnitY + 0.7] : [0, t.id === "tall" ? SIZES.tallHeight : SIZES.basinTop];
    case "rail":
      return [0.15, 0.15 + sizeOf(f) / 1000];
    case "mirror":
      return t.id === "mirror_cab" ? [SIZES.cabinetY, SIZES.cabinetY + 0.7] : [SIZES.mirrorY, SIZES.mirrorY + sizeOf(f) / 1000];
    case "shelf":
      return [SIZES.shelfY, SIZES.shelfY + 0.03];
    case "fan":
      return [ceiling - 0.3, ceiling - 0.15];
    default:
      return [0, 0];
  }
}

/** A fitting's taps as they stand: its own when the type has them, else the type's first. */
export function tapsOf(f: Pick<Fitting, "type" | "taps">): Tap | null {
  const t = fitType(f.type);
  if (!t?.taps?.length) return null;
  return f.taps && t.taps.includes(f.taps) ? f.taps : t.taps[0];
}

/** Does it take water at the wall (a fitting the rules and the tiles care about)? */
export const isWet = (f: Pick<Fitting, "type">): boolean => ["bath", "shower", "basin"].includes(fitType(f.type)?.kind ?? "") || f.type === "combo";

/**
 * A row as stored: `type:width[:size:colour:taps]` per fitting, comma separated; the stretches of a wall (between its
 * doors) separated by "|" ("space:200,wc_cc:380,space:420|basin_ped:550").
 */
export function rowText(stretches: readonly (readonly Fitting[])[]): string {
  return stretches.map((row) => row.slice(0, MAX_ROW_FITTINGS).map(oneText).join(",")).join("|");
}

function oneText(f: Fitting): string {
  const extra = [f.s ? String(Math.round(f.s)) : "", f.colour ? f.colour.slice(1) : "", f.taps ?? ""];
  while (extra.length && !extra[extra.length - 1]) extra.pop();
  return [f.type, String(Math.round(f.w)), ...extra].join(":");
}

/** A row's stretches from its text: unknown types, sizes out of range and broken parts are left out. */
export function readRow(text: unknown, row: FitRow): Fitting[][] {
  if (typeof text !== "string" || !text) return [];
  return text.split("|").map((part) => {
    const out: Fitting[] = [];
    for (const one of part ? part.split(",") : []) {
      const [type, w, s, colour, taps] = one.split(":");
      const t = fitType(type);
      const width = Math.round(Number(w));
      if (!t || t.row !== row || !Number.isFinite(width)) continue;
      if (t.widths.length ? !t.widths.includes(width) : width < 10 || width > 6000) continue;
      const f: Fitting = { type, w: width };
      const size = Math.round(Number(s));
      if (s && t.sizes?.includes(size)) f.s = size;
      if (/^[0-9a-f]{6}$/i.test(colour ?? "")) f.colour = `#${colour.toLowerCase()}`;
      if (t.taps?.includes(taps as Tap)) f.taps = taps as Tap;
      out.push(f);
      if (out.length >= MAX_ROW_FITTINGS) break;
    }
    return out;
  });
}

/** The types a row offers, in list order. */
export function rowTypes(row: FitRow): FitType[] {
  return FIT_TYPES.filter((t) => t.row === row);
}

/** The total width of a row (mm). */
export function rowWidth(row: readonly Pick<Fitting, "w">[]): number {
  return row.reduce((s, f) => s + f.w, 0);
}

/** The widths of a type that fit the room it has (mm). */
export function widthsThatFit(t: FitType, room: number): number[] {
  return t.widths.filter((w) => w <= room + 0.5);
}
