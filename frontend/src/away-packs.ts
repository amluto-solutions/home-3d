// The library's search in our packs that are not installed (#726): Home Assistant has a list of their items' names
// (custom_components/home_3d/pack_names.py), read when somebody searches. They are found and ranked by the same rules as
// the installed items (library-index.ts) and shown by pack, as a pack is added as a whole. Pure logic, no DOM.

import { buildIndex, cardsOf, isShortQuery, queryScorer, searchLibrary, KINDS, type Kind, type LibraryEntry, type LibraryFilter } from "./library-index.ts";
import type { PackItemInfo } from "./packs.ts";

/** A pack of the names list: its items without sizes and recipes. */
export interface NamedPack {
  id: string;
  name: string;
  items: Omit<PackItemInfo, "size">[];
}

/** What a search finds in one pack that is not installed. */
export interface AwayPack {
  id: string;
  name: string;
  /** The names of its items that match, the best match first; the sizes of one thing are one name. */
  names: string[];
}

export interface AwayHits {
  packs: AwayPack[];
  /** The names in all of them. */
  count: number;
}

const NONE: AwayHits = { packs: [], count: 0 };

/** The search entries of the named packs; they are never placed, so they have no size. */
export function awayIndex(packs: readonly NamedPack[], language: string, kindName: (kind: Kind) => string): LibraryEntry[] {
  const listed = packs.map((p) => ({ id: p.id, name: p.name, publisher: "", items: p.items.map((it) => ({ ...it, size: [0, 0, 0] as [number, number, number] })) }));
  // (a twin for the other side is the same item here)
  return buildIndex({ packs: listed, basics: [], language, basicName: String, basicNameEn: String, kindName, size: () => [0, 0, 0] }).filter((e) => !e.mirror);
}

/**
 * The hits worth adding a pack for. The library shows weak matches last; here they would name a pack each: a "street
 * lamp" for "tree", a kind's or pack's name, a guessed spelling. They stay only while nothing matches better, in the
 * library (`found`) or here. Levels as in library-index.ts wordScore, a shade more or less for a plural.
 */
function worthwhile(hits: LibraryEntry[], found: readonly LibraryEntry[], query: string): LibraryEntry[] {
  const score = queryScorer(query, true);
  const level = (e: LibraryEntry | undefined) => (e && score?.(e)) || 0;
  const best = Math.max(level(hits[0]), level(found[0]));
  const inside = (l: number) => l > 4.75 && l < 5.5;
  return best < 3.8 ? hits : hits.filter((e) => level(e) >= 3.8 && !(best > 5.5 && inside(level(e))));
}

/**
 * What a query finds in the packs that are not installed, the pack with the most matches first; `found`: what it finds
 * in the library. Nothing without a query,
 * for one or two letters (they match most items), and while a chip narrows the library: the names list does not say what
 * lights up or stands outdoors.
 */
export function searchAway(entries: readonly LibraryEntry[], filter: LibraryFilter, installed: ReadonlySet<string>, found: readonly LibraryEntry[] = []): AwayHits {
  if (!entries.length || !filter.query.trim() || isShortQuery(filter.query) || filter.electric || filter.light || filter.outdoor || filter.live || filter.pack) return NONE;
  const away = installed.size ? entries.filter((e) => !installed.has(e.pack!)) : entries;
  const byPack = new Map<string, LibraryEntry[]>();
  for (const e of worthwhile(searchLibrary(away, { ...filter, room: null }).hits, found, filter.query)) {
    const list = byPack.get(e.pack!);
    if (list) list.push(e);
    else byPack.set(e.pack!, [e]);
  }
  const packs = [...byPack].map(([id, hits]) => {
    const rank = new Map(hits.map((e, i) => [e.key, i]));
    const cards = KINDS.flatMap((kind) => cardsOf(hits, kind)).sort((a, b) => rank.get(a.entries[0].key)! - rank.get(b.entries[0].key)!);
    return { id, name: hits[0].packLabel ?? id, names: [...new Set(cards.map((c) => c.label))] };
  });
  packs.sort((a, b) => b.names.length - a.names.length);
  return { packs, count: packs.reduce((n, p) => n + p.names.length, 0) };
}
