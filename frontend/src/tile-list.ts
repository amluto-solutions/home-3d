// The list behind the tiles of the first screen (#860, settings.home_tiles): what stands in the plan, how it becomes pages,
// and every change one can make to it. Pure code: no states, no elements.
//
//   missing or null   Home 3D chooses the tiles (home-tiles.ts); the first change writes down those that show
//   a list            these tiles in this order; each a text (its ref) or, with choices of its own, a TileSpec
//
// The first lists (#813) were texts by place: "auto" left a place to Home 3D, and the favourites followed on pages of their
// own. They still mean that: a list with "auto" in it, or of exactly four texts. So a list of today is never written as four
// plain texts: its first tile is then written as {ref}.

import type { TileSpec } from "./model.ts";

/** Places on a page; a wide tile takes two. */
export const PAGE_PLACES = 4;
export const TILE_MAX = 24;
/** A place left to Home 3D, in the first lists. */
export const AUTO = "auto";

export type TileEntry = string | TileSpec;
export type TileList = readonly TileEntry[];

/** One of the first lists: texts by place, the rest is Home 3D's. */
export function isFirstList(list: TileList | null | undefined): list is readonly string[] {
  return !!list && list.every((x) => typeof x === "string") && (list.includes(AUTO) || list.length === PAGE_PLACES);
}

export const specOf = (e: TileEntry): TileSpec => (typeof e === "string" ? { ref: e } : e);

const isPlain = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);

/** Without what says nothing: an empty text, an empty group. */
function lean(spec: TileSpec): TileSpec {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(spec)) {
    if (v === undefined || v === null || v === "") continue;
    if (k === "data" && isPlain(v) && !Object.keys(v).length) continue;
    out[k] = isPlain(v) && k === "tap" ? lean(v as TileSpec) : v;
  }
  return out as TileSpec;
}

/** How the list is kept: as short as it can be, and never like one of the first lists. */
export function written(list: TileList): TileEntry[] {
  const out = list.slice(0, TILE_MAX).map((e): TileEntry => {
    const s = lean(specOf(e));
    return s.ref && Object.keys(s).length === 1 ? s.ref : s;
  });
  return isFirstList(out) ? [{ ref: out[0]! }, ...out.slice(1)] : out;
}

export interface Placed<T> {
  item: T;
  /** Its number in the list of what shows. */
  index: number;
  row: 0 | 1;
  col: 0 | 1;
  /** It has the row for itself: a wide one, or one with no neighbour. */
  full: boolean;
}

/** The pages: rows of two, two rows to a page. A wide tile has its row; one that is alone in its row fills it. */
export function pagesOf<T>(items: readonly T[], wide: (item: T) => boolean): Placed<T>[][] {
  const rows: number[][] = [];
  let open: number[] | null = null;
  items.forEach((item, i) => {
    if (wide(item)) {
      rows.push([i]);
      open = null;
    } else if (open) {
      open.push(i);
      open = null;
    } else rows.push((open = [i]));
  });
  const pages: Placed<T>[][] = [];
  rows.forEach((r, n) => {
    if (n % 2 === 0) pages.push([]);
    r.forEach((index, col) => pages[pages.length - 1]!.push({ item: items[index]!, index, row: (n % 2) as 0 | 1, col: col as 0 | 1, full: r.length === 1 }));
  });
  return pages;
}

/** A name for each tile that stays with it while others move; a second tile about the same thing has its own. */
export function keysOf(refs: readonly (string | undefined)[]): string[] {
  const seen = new Map<string, number>();
  return refs.map((ref) => {
    const r = ref ?? "";
    const n = (seen.get(r) ?? 0) + 1;
    seen.set(r, n);
    return n > 1 || !r ? `${r}~${n}` : r;
  });
}

// ---- the changes ----

export function moved<T>(list: readonly T[], from: number, to: number): T[] {
  const out = [...list];
  const [x] = out.splice(from, 1);
  if (x === undefined) return out;
  out.splice(Math.max(0, Math.min(out.length, to)), 0, x);
  return out;
}

export const without = <T>(list: readonly T[], at: number): T[] => list.filter((_, i) => i !== at);

/** With a change to one tile; `undefined` in it takes a choice away. */
export const changed = (list: TileList, at: number, change: Partial<Record<keyof TileSpec, unknown>>): TileEntry[] => list.map((e, i) => (i === at ? lean({ ...specOf(e), ...change } as TileSpec) : e));

/**
 * The tile is about something else now: what was said about the old thing goes with it. One that only did something keeps
 * all of it and has a device to show besides.
 */
export const about = (spec: TileSpec, ref: string): TileSpec => (spec.ref ? lean({ ref, wide: spec.wide }) : lean({ ...spec, ref }));
