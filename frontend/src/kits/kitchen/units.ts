// The kitchen kit's units (#597): every unit type, the widths it comes in (UK sizes, mm), the row it stands in and the
// UK heights every unit shares. A run of units is stored as a short text (one unit after another), so a whole kitchen
// fits the kit's parameters. Pure data and text, no DOM.

/** The row a unit stands in: on the plinth under the worktop, floor to wall-unit top, or hung on the wall. */
export type UnitRow = "base" | "tall" | "wall";

/** What a unit holds that Home Assistant can show (a linked appliance, #597). */
export type Appliance = "sink" | "hob" | "oven" | "dishwasher" | "washer" | "fridge";

export interface UnitType {
  id: string;
  row: UnitRow;
  /** The widths it comes in (mm), smallest first; empty: any width from 10 to 3000 mm (a filler, a gap). */
  widths: readonly number[];
  /** The width a new one gets (mm). */
  width: number;
  appliances?: readonly Appliance[];
  /** It may stand on an island or a peninsula (no tall units, no appliances that need a wall behind them). */
  island?: boolean;
  /** It gives way to a unit put in beside it (a filler, a gap in the wall units). */
  flex?: boolean;
  /** It has fronts in the kitchen's style. */
  fronts?: boolean;
}

const STD = [300, 400, 450, 500, 600, 800, 1000] as const;

/** Every unit (texts `kit_kitchen_u_<id>`), in the order the type list shows them. */
export const UNIT_TYPES: readonly UnitType[] = [
  // base units: 720 carcass on a 150 plinth under a 40 worktop
  { id: "base", row: "base", widths: STD, width: 600, island: true, fronts: true },
  { id: "drawers2", row: "base", widths: STD, width: 600, island: true, fronts: true },
  { id: "drawers3", row: "base", widths: STD, width: 500, island: true, fronts: true },
  { id: "sink", row: "base", widths: [500, 600, 800, 1000], width: 600, appliances: ["sink"], island: true, fronts: true },
  { id: "sink15", row: "base", widths: [800, 1000], width: 1000, appliances: ["sink"], island: true, fronts: true },
  { id: "hob", row: "base", widths: [600, 800, 1000], width: 600, appliances: ["hob"], island: true, fronts: true },
  { id: "hob_oven", row: "base", widths: [600], width: 600, appliances: ["hob", "oven"], island: true, fronts: true },
  { id: "oven_under", row: "base", widths: [600], width: 600, appliances: ["oven"], island: true, fronts: true },
  { id: "dishwasher", row: "base", widths: [450, 600], width: 600, appliances: ["dishwasher"], island: true, fronts: true },
  { id: "washer", row: "base", widths: [600], width: 600, appliances: ["washer"], fronts: true },
  { id: "fridge_under", row: "base", widths: [600], width: 600, appliances: ["fridge"], island: true, fronts: true },
  { id: "bin", row: "base", widths: [300, 400, 450, 500, 600], width: 400, island: true, fronts: true },
  { id: "wine", row: "base", widths: [150, 300], width: 300, island: true },
  { id: "open_base", row: "base", widths: [150, 300, 400, 500, 600], width: 300, island: true },
  { id: "corner_blind", row: "base", widths: [900, 1000, 1200], width: 1000, island: true, fronts: true },
  { id: "corner_l", row: "base", widths: [900], width: 900, fronts: true },
  { id: "bar", row: "base", widths: [600, 800, 1000, 1200], width: 800, island: true },
  { id: "end_panel", row: "base", widths: [20, 40], width: 20, island: true, fronts: true },
  { id: "filler", row: "base", widths: [], width: 50, island: true, flex: true, fronts: true },
  // tall units: plinth to the top of the wall units (2170)
  { id: "tall_fridge", row: "tall", widths: [600], width: 600, appliances: ["fridge"], fronts: true },
  { id: "tall_oven", row: "tall", widths: [600], width: 600, appliances: ["oven"], fronts: true },
  { id: "tall_double", row: "tall", widths: [600], width: 600, appliances: ["oven"], fronts: true },
  { id: "larder", row: "tall", widths: [300, 400, 500, 600], width: 600, fronts: true },
  // wall units: 720 high, their underside 1450 to 1500 above the floor
  { id: "wall", row: "wall", widths: STD, width: 600, fronts: true },
  { id: "wall_glass", row: "wall", widths: [300, 400, 500, 600], width: 500 },
  { id: "wall_open", row: "wall", widths: [300, 400, 500, 600, 800, 1000], width: 600 },
  { id: "wall_rack", row: "wall", widths: [500, 600], width: 600 },
  { id: "wall_micro", row: "wall", widths: [600], width: 600, fronts: true },
  { id: "hood", row: "wall", widths: [600, 700, 900], width: 600 },
  { id: "hood_unit", row: "wall", widths: [600], width: 600, fronts: true },
  { id: "gap", row: "wall", widths: [], width: 300, flex: true },
];

const BY_ID = new Map(UNIT_TYPES.map((u) => [u.id, u]));

export function unitType(id: string): UnitType | undefined {
  return BY_ID.get(id);
}

/** Fronts a unit may have (texts `kit_kitchen_front_<id>`): the kitchen's style, or a style of its own. */
export const FRONTS = ["slab", "shaker", "handleless", "glass"] as const;
export type FrontStyle = (typeof FRONTS)[number];
/** Handles (texts `kit_kitchen_handle_<id>`). */
export const HANDLES = ["bar", "knob", "jpull", "none"] as const;
export type HandleStyle = (typeof HANDLES)[number];

/** One unit as stored: its type and width, and the front, colour and handle it has of its own (else the kitchen's). */
export interface Unit {
  type: string;
  /** Millimetres. */
  w: number;
  front?: FrontStyle;
  /** "#rrggbb". */
  colour?: string;
  handle?: HandleStyle;
}

/** The most units one row keeps. */
export const MAX_ROW_UNITS = 24;

/** UK sizes (metres): what every unit shares. */
export const SIZES = {
  plinth: 0.15,
  carcass: 0.72,
  /** The worktop's height to its top: 150 + 720 + 40. */
  worktop: 0.91,
  /** Base unit depth to the face of the doors, and the worktop's depth. */
  baseDepth: 0.58,
  top: 0.62,
  /** A front's thickness and the gap between fronts. */
  front: 0.019,
  gap: 0.003,
  /** Wall units are 720 high; their tops line up with the tall units. */
  wallHeight: 0.72,
  /** The plinth stands back from the fronts. */
  plinthBack: 0.05,
  /** The overhang behind an island's or a peninsula's units, where stools go. */
  overhang: 0.3,
} as const;

/** A row as stored: `type:width[:front:colour:handle]` per unit, comma separated ("sink:600,dishwasher:600"). */
export function rowText(units: readonly Unit[]): string {
  return units
    .slice(0, MAX_ROW_UNITS)
    .map((u) => {
      const extra = [u.front ?? "", u.colour ? u.colour.slice(1) : "", u.handle ?? ""];
      while (extra.length && !extra[extra.length - 1]) extra.pop();
      return [u.type, String(Math.round(u.w)), ...extra].join(":");
    })
    .join(",");
}

/** A row from its text: unknown types, widths out of range and broken parts are left out. */
export function readRow(text: unknown, row: "base" | "wall" | "island"): Unit[] {
  if (typeof text !== "string" || !text) return [];
  const out: Unit[] = [];
  for (const one of text.split(",")) {
    const [type, w, front, colour, handle] = one.split(":");
    const t = unitType(type);
    const width = Math.round(Number(w));
    if (!t || !fitsRow(t, row) || !Number.isFinite(width)) continue;
    const ok = t.widths.length ? t.widths.includes(width) : width >= 10 && width <= 3000;
    if (!ok) continue;
    const u: Unit = { type, w: width };
    if ((FRONTS as readonly string[]).includes(front)) u.front = front as FrontStyle;
    if (/^[0-9a-f]{6}$/i.test(colour ?? "")) u.colour = `#${colour.toLowerCase()}`;
    if ((HANDLES as readonly string[]).includes(handle)) u.handle = handle as HandleStyle;
    out.push(u);
    if (out.length >= MAX_ROW_UNITS) break;
  }
  return out;
}

/** May a unit of this type stand in this row? A wall run's base row takes base and tall units, an island base units. */
export function fitsRow(t: UnitType, row: "base" | "wall" | "island"): boolean {
  if (row === "wall") return t.row === "wall";
  if (row === "island") return t.row === "base" && !!t.island;
  return t.row !== "wall";
}

/** The types a row offers, in list order. */
export function rowTypes(row: "base" | "wall" | "island"): UnitType[] {
  return UNIT_TYPES.filter((t) => fitsRow(t, row));
}

/** The widths a unit of this type could take where it stands: its own widths up to the room it has (mm). */
export function widthsThatFit(t: UnitType, room: number): number[] {
  if (!t.widths.length) return [];
  return t.widths.filter((w) => w <= room + 0.5);
}

/** The total width of a row (mm). */
export function rowWidth(units: readonly Pick<Unit, "w">[]): number {
  return units.reduce((s, u) => s + u.w, 0);
}
