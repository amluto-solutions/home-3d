// The Type cards of a door, window or garage door (#417, MANY-5, ORDER-6): one card per kind and style, so the
// opening panel needs no separate kind chips, Style select or "Cellar window" button. Plain data and small functions
// (which card an opening shows, what a card changes), so tests can hold them.

import type { I18nKey } from "./i18n.ts";
import { windowShape, type WindowShape } from "./geometry/window-shape.ts";
import { isHole, isFrontDoor, OPENING_PRESETS, openingAction, type Opening, type OpeningAction, type OpeningPreset, type OpeningStyle, type OpeningType } from "./model.ts";

export interface OpeningCard {
  /** "door", "front_glass", "window_bars", "cellar" … */
  id: string;
  /** The heading the card sits under. */
  group: OpeningType;
  name: I18nKey;
  /** The kind it starts from: type, leaves, size and whether it reaches the floor. */
  preset: OpeningPreset;
  /** Its look; null = automatic (a plain door: a room door inside, a front door in an outer wall). */
  style: OpeningStyle | null;
  /** A window with a sloped top, a triangle or a gable peak (#663): its shape and low side (null = half its height). */
  shaped?: { shape: WindowShape; shape_low: number | null };
  /** A window hinged at the bottom only (public #7). */
  tilts?: boolean;
  /** How its leaves move (model.ts OPENING_ACTIONS). */
  action?: OpeningAction;
  /** What else it starts with. */
  more?: Partial<Opening>;
}

const card = (id: string, group: OpeningType, name: string, preset: OpeningPreset, style: OpeningStyle | null, shaped?: OpeningCard["shaped"]): OpeningCard => ({ id, group, name: name as I18nKey, preset, style, ...(shaped ? { shaped } : {}) });

const moves = (id: string, group: OpeningType, name: string, preset: OpeningPreset, action: OpeningAction, more?: Partial<Opening>): OpeningCard => ({ ...card(id, group, name, preset, null), action, ...(more ? { more } : {}) });
const ARCH = { shape: "arch", shape_low: null } as const;

/** Every card, in the order the panel shows them. Every door, window and garage style has one (tested). */
export const OPENING_CARDS: readonly OpeningCard[] = [
  card("door", "door", "preset_door", "door", null),
  card("interior", "door", "style_interior", "door", "interior"),
  card("door_double", "door", "preset_door_double", "door_double", null),
  card("front", "door", "style_front", "front", "front"),
  card("front_double", "door", "ocard_front_double", "door_double", "front"),
  card("front_glass", "door", "style_front_glass", "front", "front_glass"),
  card("sidelight", "door", "style_sidelight", "front", "sidelight"),
  card("sidelights", "door", "style_sidelights", "front", "sidelights"),
  card("glass", "door", "style_glass", "door", "glass"),
  card("door_double_glass", "door", "ocard_door_double_glass", "door_double", "glass"),
  card("sliding", "door", "style_sliding", "door", "sliding"),
  moves("pocket", "door", "ocard_pocket", "door", "pocket"),
  moves("barn", "door", "ocard_barn", "door", "barn", { leaf_finish: "wood" }),
  moves("fold", "door", "ocard_fold", "door", "fold"),
  moves("stable", "door", "ocard_stable", "door", "stable"),
  card("door_arch", "door", "ocard_door_arch", "door", null, ARCH),
  card("door_arch_double", "door", "ocard_door_arch_double", "door_double", null, ARCH),
  card("door_arch_glass", "door", "ocard_door_arch_glass", "door", "glass", ARCH),
  card("door_arch_double_glass", "door", "ocard_door_arch_double_glass", "door_double", "glass", ARCH),
  card("passage", "door", "style_passage", "door", "passage"),
  card("passage_arch", "door", "ocard_passage_arch", "door", "passage", ARCH),
  moves("sliding_glass", "window", "preset_sliding_glass", "sliding_glass", "slide"),
  moves("bifold_glass", "window", "preset_bifold_glass", "bifold_glass", "fold", { swing: "out" }),
  card("terrace", "window", "preset_terrace", "terrace", null),
  card("terrace_double", "window", "preset_terrace_double", "terrace_double", null),
  card("glass_wall", "window", "preset_glass_wall", "glass_wall", "glass_wall"),
  card("window", "window", "preset_window", "window", null),
  card("window_double", "window", "preset_window_double", "window_double", null),
  { ...card("window_tilt", "window", "ocard_window_tilt", "window", null), tilts: true },
  moves("window_sash", "window", "ocard_window_sash", "window", "sash"),
  moves("window_slide", "window", "ocard_window_slide", "window", "slide"),
  moves("window_awning", "window", "ocard_window_awning", "window", "awning"),
  moves("window_fixed", "window", "ocard_window_fixed", "window", "fixed"),
  moves("window_louvre", "window", "ocard_window_louvre", "window", "louvre"),
  moves("window_fold", "window", "ocard_window_fold", "window", "fold", { swing: "out" }),
  card("window_bars", "window", "ocard_window_bars", "window", "bars"),
  card("window_arch", "window", "ocard_window_arch", "window", null, ARCH),
  card("window_round", "window", "ocard_window_round", "window", null, { shape: "round", shape_low: null }),
  card("window_slope", "window", "ocard_window_slope", "window", null, { shape: "slope_left", shape_low: null }),
  card("window_triangle", "window", "ocard_window_triangle", "window", null, { shape: "slope_left", shape_low: 0 }),
  card("window_peak", "window", "ocard_window_peak", "window", null, { shape: "peak", shape_low: null }),
  // (a door without a leaf that stands above the floor: its size is a window's)
  card("hole", "window", "ocard_hole", "door", "passage"),
  card("cellar", "window", "cellar_window", "window", null),
  card("garage", "garage", "style_sectional", "garage", null),
  card("up_and_over", "garage", "style_up_and_over", "garage", "up_and_over"),
  card("roller", "garage", "style_roller", "garage", "roller"),
  moves("side_hinged", "garage", "ocard_side_hinged", "garage", "side_hinged"),
  moves("side_slide", "garage", "ocard_side_slide", "garage", "side_slide"),
];

/** Where a card stands in the panel: glass down to the floor is a group of its own, for nobody looks for a door among the windows. */
export type OpeningCardGroup = OpeningType | "glass";
export const cardGroup = (c: OpeningCard): OpeningCardGroup => (c.group === "window" && c.id !== "hole" && OPENING_PRESETS[c.preset].sill < 0.1 ? "glass" : c.group);

/** The card groups in their order, with their heading. */
export const OPENING_CARD_GROUPS: readonly { group: OpeningCardGroup; name: I18nKey }[] = [
  { group: "door", name: "ocard_doors" as I18nKey },
  { group: "glass", name: "ocard_glass" as I18nKey },
  { group: "window", name: "ocard_windows" as I18nKey },
  { group: "garage", name: "ocard_garage" as I18nKey },
];

/** A cellar window: small, high up in the wall (1.0 × 0.5 m, its top 25 cm under the ceiling). */
export function isCellarWindow(o: Pick<Opening, "type" | "leaves" | "height" | "sill" | "style">): boolean {
  return o.type === "window" && o.leaves !== 2 && o.height <= 0.6 && o.sill >= 0.1 && o.style !== "glass_wall" && o.style !== "bars";
}

/** The card an opening shows as its type. */
export function openingCardOf(o: Pick<Opening, "type" | "leaves" | "sill" | "height" | "style" | "shape" | "shape_low" | "tilt_only"> & Partial<Pick<Opening, "action">>): OpeningCard {
  const by = (id: string) => OPENING_CARDS.find((c) => c.id === id)!;
  const two = o.leaves === 2;
  const action = openingAction(o);
  if (action) return OPENING_CARDS.find((c) => c.group === o.type && c.action === action && (o.type !== "window" || OPENING_PRESETS[c.preset].sill < 0.1 === o.sill < 0.1)) ?? OPENING_CARDS.find((c) => c.group === o.type && c.action === action)!;
  if (o.type === "garage") return by(o.style === "up_and_over" || o.style === "roller" ? o.style : "garage");
  if (o.type === "door") {
    if (isHole(o) && !windowShape(o)) return by("hole");
    if (windowShape(o)) return by(o.style === "passage" ? "passage_arch" : `door_arch${two ? "_double" : ""}${o.style === "glass" ? "_glass" : ""}`);
    if (two && o.style !== "sliding") return by(o.style === "glass" ? "door_double_glass" : o.style && isFrontDoor(o.style) ? "front_double" : "door_double");
    const own = o.style ? OPENING_CARDS.find((c) => c.group === "door" && c.style === o.style && c.preset !== "door_double" && !c.shaped) : undefined;
    return own ?? by("door");
  }
  if (o.style === "glass_wall") return by("glass_wall");
  if (o.tilt_only) return by("window_tilt");
  const shape = windowShape(o);
  if (shape) return by(shape === "arch" ? "window_arch" : shape === "round" ? "window_round" : shape === "peak" ? "window_peak" : o.shape_low === 0 ? "window_triangle" : "window_slope");
  if (o.sill < 0.1) return by(two ? "terrace_double" : "terrace");
  if (two) return by("window_double");
  if (o.style === "bars") return by("window_bars");
  return by(isCellarWindow(o) ? "cellar" : "window");
}

/** The size a window takes when it is made round: a circle about its own middle, as large as fits and at most 80 cm. */
export function roundSize(o: Pick<Opening, "width" | "height" | "sill">): Pick<Opening, "width" | "height" | "sill"> {
  const d = Math.min(0.8, o.width, o.height);
  return { width: d, height: d, sill: Math.max(0, Math.round((o.sill + (o.height - d) / 2) * 1000) / 1000) };
}

/** A double window narrower than this has no room for two sashes: only then it takes the kind's usual width (#920). */
const TWO_SASHES = 0.8;

/** How the card's leaves move, and what the kind before left behind: only what changes. */
function moved(o: Partial<Pick<Opening, "action" | "leaf_count" | "leaf_finish" | "swing">>, c: OpeningCard): Partial<Opening> {
  if ((o.action ?? null) === (c.action ?? null)) return {};
  return { action: c.action ?? null, ...(o.leaf_count ? { leaf_count: null } : {}), ...(o.action === "barn" && o.leaf_finish ? { leaf_finish: null } : {}), ...(o.action === "fold" && o.swing === "out" ? { swing: "in" as const } : {}), ...c.more };
}

/**
 * What picking a card changes on an opening: its type, leaves and look; the size of the card's kind only when the
 * shape changes (another type, number of leaves, or to / from the floor), so a sliding door stays as wide as the room
 * door it was. A window made double or single keeps the size that was set (#920), as long as two sashes fit in it.
 * A cellar window always takes its own size. `ceiling`: the floor's height. Sidelight widths and the
 * hinge stay as they are. A shaped window's card sets the shape (a slope keeps the side it falls to), any other card
 * takes it away.
 */
export function openingCardPatch(o: Parameters<typeof cardPatch>[0], c: OpeningCard, ceiling: number): Partial<Opening> {
  const patch = cardPatch(o, c, ceiling);
  return c.id === "window_round" && o.shape !== "round" ? { ...patch, ...roundSize({ ...o, ...patch }) } : patch;
}

function cardPatch(o: Pick<Opening, "type" | "leaves" | "sill" | "height" | "width" | "style" | "shape" | "tilt_only"> & Partial<Pick<Opening, "action" | "leaf_count" | "leaf_finish" | "swing">>, c: OpeningCard, ceiling: number): Partial<Opening> {
  // a hole has a window's size: from one to the other it stays
  if (c.id === "hole") {
    const { width, height, sill } = OPENING_PRESETS.window;
    const look = cardPatch({ ...o, sill: 0 }, OPENING_CARDS.find((x) => x.id === "passage")!, ceiling);
    const stays = o.sill >= 0.1 && (o.type === "window" || isHole(o));
    return { ...look, width: stays ? o.width : width, height: stays ? o.height : height, sill: stays ? o.sill : sill };
  }
  const d = OPENING_PRESETS[c.preset];
  if (isHole(o) && d.type === "window") o = { ...o, type: "window" };
  const same = o.type === d.type && (o.leaves === 2) === (d.leaves === 2) && o.sill < 0.1 === d.sill < 0.1;
  const shaped = c.shaped ? { ...c.shaped, ...(c.shaped.shape !== "peak" && c.shaped.shape !== "arch" && c.shaped.shape !== "round" && o.shape === "slope_right" ? { shape: o.shape } : {}) } : o.shape && c.style !== "glass_wall" ? { shape: null, shape_low: null } : {};
  const look = { type: d.type, leaves: d.leaves, style: c.style, ...shaped, ...(c.tilts ? { tilt_only: true } : o.tilt_only ? { tilt_only: null } : {}), ...(o.leaf_count && !same ? { leaf_count: null } : {}), ...moved(o, c) } as Partial<Opening>;
  if (c.id === "cellar") return { ...look, width: 1, height: 0.5, sill: Math.max(0, Math.round((ceiling - 0.75) * 100) / 100) };
  // panels that slide or fold need some width: a narrow terrace door takes the kind's own
  const wide = (c.id === "sliding_glass" || c.id === "bifold_glass") && o.width < 1.5 ? { width: d.width } : {};
  const kept = o.type === "window" && d.type === "window" && o.sill < 0.1 === d.sill < 0.1 && !isCellarWindow({ ...o, style: null });
  if (kept && !same) return d.leaves === 2 && o.width < TWO_SASHES ? { ...look, width: d.width } : { ...look, ...wide };
  // a small window that only tilts keeps its size, whichever way round
  if (same && (c.tilts || o.tilt_only)) return look;
  // from a cellar window back to a plain window: its usual size again
  if (same && !(isCellarWindow({ ...o, style: null }) && c.id !== "cellar" && o.type === "window")) return { ...look, ...wide };
  return { ...look, width: d.width, sill: d.sill, height: d.height };
}
