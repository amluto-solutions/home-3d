// "grey corner sofa" to an item of the library (#694): an AI does not know the ids of thousands of items, so it describes
// what it sees and how large it is. The library's own search finds and ranks; among the good hits the nearest in size
// wins. Words the search cannot use (a colour, "old", "with") are dropped step by step until something is found.

import { fold, searchLibrary, type LibraryEntry } from "../library-index.ts";
import type { Found, RawFurniture } from "./builder.ts";

/** How many of the best hits compete by size, and how much each place down the list counts against one (as a share of its size). */
const POOL = 24;
const RANK_COST = 0.025;
/** Words of a description that are read. */
const MAX_WORDS = 10;
/**
 * The choice by size and shape, the same as the server's (find-rule.md): how much a shape unlike the one asked for counts
 * beside the size; a round item (its name says "round" or "circular", width and depth within ROUND_SAME) is only chosen
 * for a width and depth within ROUND_ASKED of each other, or when nothing else is left.
 */
const SHAPE_WEIGHT = 1;
const ROUND_SAME = 0.02;
const ROUND_ASKED = 0.1;
const ROUND_WORDS = /\b(?:round|circular)\b/;

/** Round seen from above: never stretched to an oval. */
export const isRound = (e: Pick<LibraryEntry, "label" | "size">): boolean => ROUND_WORDS.test(fold(e.label)) && Math.abs(e.size[0] - e.size[1]) <= ROUND_SAME * Math.max(e.size[0], e.size[1]);
/** Whether a size leaves room for a round item: not both width and depth, or the two nearly the same. */
const roundAsked = (w: number, d: number): boolean => !(w > 0 && d > 0) || Math.abs(w - d) <= ROUND_ASKED * Math.max(w, d);

/** A hit this far off in size (the sum of the two sides' ratios, as logarithms) is no better than a built-in kind, which takes any size. */
const FAR = 1.1;

const COLOURS = new Set("white black grey gray silver brown beige cream ivory red blue green yellow orange pink purple navy teal gold golden brass copper chrome anthracite charcoal dark light pale natural coloured colored".split(" "));
const FILLER = new Set("a an the of in on at by to its it is and or very quite old new modern simple plain classic style styled looking small large big little tall low long short wide narrow standard free standing freestanding wooden wood metal fabric leather velvet glass plastic oak pine walnut beech birch marble stone steel one two three four five six".split(" "));
/** Other words for what the library calls something. */
const SAME: readonly [RegExp, string][] = [
  [/\b\d+(?:[.,]\d+)?\s*(?:inch(?:es)?|cm|mm|m)\b/g, " "],
  [/\bwall[- ]hung\b/g, " "],
  [/\bstair\s?cases?\b/g, "stairs"],
  [/\bstraight stairs\b/g, "stairs"],
  [/\bu[- ]shaped stairs\b/g, "u-stair"],
  [/\b(?:floating|wall) shel(?:f|ves)\b/g, "wall shelf"],
  [/\bbookshel(?:f|ves)\b/g, "bookcase"],
  [/\b(chair|stool|table|lamp|plant|cabinet|cupboard|sofa|shelf|bed)s\b/g, "$1"],
];
/** What follows these is an addition, not the thing ("bed with drawers"). */
const ADDITION = /\s+(?:with|without|for|under|over|above|next to|near|against|beside|behind|and)\s+.*$/;

/** The searches to try for a description, the most exact first; `tail`: a word that says what the thing is was dropped. */
export function queries(find: string): { query: string; tail: boolean }[] {
  const clean = (s: string) => SAME.reduce((t, [from, to]) => t.replace(from, to), fold(s)).replace(/[^\p{L}\p{N}\s-]+/gu, " ").replace(/\s+/g, " ").trim();
  const all = clean(find).split(" ").slice(0, MAX_WORDS).join(" ");
  const thing = all.replace(ADDITION, "");
  const without = (s: string, ...sets: Set<string>[]) => s.split(" ").filter((w) => !sets.some((x) => x.has(w))).join(" ");
  const out = [all, thing, without(all, COLOURS), without(thing, COLOURS), without(thing, COLOURS, FILLER)];
  // the thing itself stands last in English: "two-seat fabric garden sofa" -> "garden sofa" -> "sofa"
  let rest = out[out.length - 1].split(" ");
  const whole = new Set(out);
  while (rest.length > 1) out.push((rest = rest.slice(1)).join(" "));
  return [...new Set(out)].filter((q) => q.length > 1).map((query) => ({ query, tail: !whole.has(query) }));
}

/** How far two sizes are apart: 0 the same, about 0.7 for one side twice as long; a size not known counts as fitting. With a
 * width and a depth also how unlike the shapes are seen from above, either way round (a rug of 2 × 3 m is the shape of one of 3 × 2 m). */
function sizeCost(e: LibraryEntry, w: number, d: number): number {
  const part = (have: number, want: number) => (want > 0 && have > 0 ? Math.abs(Math.log(have / want)) : 0);
  let cost = part(e.size[0], w) + part(e.size[1], d);
  if (w > 0 && d > 0 && e.size[0] > 0 && e.size[1] > 0) {
    const [own, asked] = [Math.log(e.size[0] / e.size[1]), Math.log(w / d)];
    cost += SHAPE_WEIGHT * Math.min(Math.abs(own - asked), Math.abs(own + asked));
  }
  return cost;
}

/** An outdoor thing (a garden kitchen) only for a description that says so. */
const OUTSIDE = /outdoor|garden|patio|terrace|balcony/;

/** The best library entry for a description and a size (metres; NaN: not known); null when nothing fits the words. */
export function findEntry(entries: readonly LibraryEntry[], find: string, w = NaN, d = NaN): LibraryEntry | null {
  const outside = OUTSIDE.test(fold(find));
  let spare: LibraryEntry | null = null;
  for (const { query, tail } of queries(find)) {
    const { hits } = searchLibrary(entries, { query, room: null, electric: false, light: false, outdoor: false });
    const words = query.split(" ").filter((w) => w.length > 1);
    // in a longer search a hit with none of the words in its name was found by a tag ("wardrobe" on a coat hook): only
    // when nothing else is found, and never for what is left of a description ("stand" of "flugelhorn stand")
    const named = hits.filter((e) => (outside || !OUTSIDE.test(fold(e.label))) && ((words.length < 2 && !tail) || words.some((w) => ` ${fold(e.label)}`.includes(` ${w}`))));
    if (!named.length) {
      if (!tail) spare ??= hits[0] ?? null;
      continue;
    }
    // only things of the first hit's kind compete: a sofa table of the right size is no sofa; a round one only when asked
    const some = named.slice(0, POOL);
    const fits = roundAsked(w, d) ? some : some.filter((e) => !isRound(e));
    const pool = (fits.length ? fits : some).map((e, rank) => ({ e, cost: sizeCost(e, w, d) + rank * RANK_COST })).filter((x) => x.e.kind === named[0].kind);
    const best = pool.reduce((a, b) => (b.cost < a.cost ? b : a));
    // a built-in kind is drawn at any size: better than a pack item stretched out of shape
    const plain = sizeCost(best.e, w, d) > FAR ? pool.find((x) => !x.e.pack) : undefined;
    return (plain ?? best).e;
  }
  return spare;
}

/** Looks up the items of a draft: `item` when the library has it, else by `find`. */
export function finder(entries: readonly LibraryEntry[]): (m: RawFurniture) => Found | null {
  const byType = new Map<string, LibraryEntry>();
  for (const e of entries) if (!e.mirror) byType.set(e.type, e);
  const seen = new Map<string, LibraryEntry | null>();
  return (m) => {
    const exact = m.item ? byType.get(m.item) : undefined;
    if (exact) return { type: exact.type, size: exact.size, ...(isRound(exact) ? { round: true } : {}) };
    if (!m.find) return null;
    // the same chair six times is looked up once
    const key = `${m.find}|${m.w}|${m.d}`;
    if (!seen.has(key)) seen.set(key, findEntry(entries, m.find, m.w, m.d));
    const e = seen.get(key);
    return e ? { type: e.type, size: e.size, ...(e.mirror ? { mirror: true } : {}), ...(isRound(e) ? { round: true } : {}) } : null;
  };
}
