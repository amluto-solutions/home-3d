// The library's search in our packs that are not installed (#726): Home Assistant has a list of their items' names
// (custom_components/home_3d/pack_names.py), read when somebody searches. They are found and ranked by the same rules as
// the installed items (library-index.ts) and shown by pack: one item can be added, or the pack (#777). The list also has
// the items that were left out of a pack that is here in part. Pure logic, no DOM.

import { buildIndex, cardsOf, groupOf, isShortQuery, queryScorer, searchLibrary, sortEntries, KINDS, type Kind, type LibraryEntry, type LibraryFilter, type LibraryGroup } from "./library-index.ts";
import type { PackItemInfo } from "./packs.ts";

/** A pack of the names list: its items without sizes and recipes. */
export interface NamedPack {
  id: string;
  name: string;
  items: Omit<PackItemInfo, "size">[];
  /** The pack is installed; these are the items that were left out of it (#777). */
  partial?: boolean;
  /** Nothing can be added here (the demo on the website): its items are links to the packs site. */
  see?: boolean;
}

/** One thing a search finds: its name, and the ids of its items (the sizes of one thing are one name). */
export interface AwayHit {
  name: string;
  ids: string[];
}

/** What a search finds in one pack that is not installed, or in what was left out of one. */
export interface AwayPack {
  id: string;
  name: string;
  /** Its items that match, the best match first. */
  hits: AwayHit[];
  /** How many items can be added of it in all. */
  items: number;
  /** It is installed in part. */
  partial: boolean;
}

export interface AwayHits {
  packs: AwayPack[];
  /** The names in all of them. */
  count: number;
}

export const NO_AWAY: AwayHits = { packs: [], count: 0 };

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
 * in the library. `installed`: the installed packs; `left` those of them in the list with the items they were left without,
 * of which `here` are in the library since. Nothing without a query,
 * for one or two letters (they match most items), and while a chip narrows the library: the names list does not say what
 * lights up or stands outdoors.
 */
export function searchAway(
  entries: readonly LibraryEntry[],
  filter: LibraryFilter,
  installed: ReadonlySet<string>,
  found: readonly LibraryEntry[] = [],
  left: ReadonlySet<string> = new Set(),
  here: ReadonlySet<string> = new Set(),
): AwayHits {
  if (!entries.length || !filter.query.trim() || isShortQuery(filter.query) || filter.electric || filter.light || filter.outdoor || filter.live || filter.pack) return NO_AWAY;
  const away = notHere(entries, installed, left, here);
  return byPacks(worthwhile(searchLibrary(away, { ...filter, room: null }).hits, found, filter.query), away, installed);
}

/** What the packs that are not installed have for one group of the library, by name: what its last card opens. */
export function groupAway(entries: readonly LibraryEntry[], group: LibraryGroup, language: string, installed: ReadonlySet<string>, left: ReadonlySet<string> = new Set(), here: ReadonlySet<string> = new Set()): AwayHits {
  const away = notHere(entries, installed, left, here);
  return byPacks(sortEntries(away.filter((e) => groupOf(e.kind) === group), "name", language), away, installed);
}

function notHere(entries: readonly LibraryEntry[], installed: ReadonlySet<string>, left: ReadonlySet<string>, here: ReadonlySet<string>): readonly LibraryEntry[] {
  return installed.size ? entries.filter((e) => !installed.has(e.pack!) || (left.has(e.pack!) && !here.has(e.type))) : entries;
}

/** The hits by pack, the pack with the most first; `away`: all that can be added. */
function byPacks(found: readonly LibraryEntry[], away: readonly LibraryEntry[], installed: ReadonlySet<string>): AwayHits {
  const byPack = new Map<string, LibraryEntry[]>();
  for (const e of found) {
    const list = byPack.get(e.pack!);
    if (list) list.push(e);
    else byPack.set(e.pack!, [e]);
  }
  const packs = [...byPack].map(([id, hits]) => {
    const rank = new Map(hits.map((e, i) => [e.key, i]));
    const cards = KINDS.flatMap((kind) => cardsOf(hits, kind)).sort((a, b) => rank.get(a.entries[0].key)! - rank.get(b.entries[0].key)!);
    const byName = new Map<string, string[]>();
    for (const { label, entries: sizes } of cards) byName.set(label, [...(byName.get(label) ?? []), ...sizes.map((e) => e.type.slice(`pack:${id}:`.length))]);
    const items = away.reduce((n, e) => n + (e.pack === id ? 1 : 0), 0);
    return { id, name: hits[0].packLabel ?? id, hits: [...byName].map(([name, ids]) => ({ name, ids })), items, partial: installed.has(id) };
  });
  packs.sort((a, b) => b.hits.length - a.hits.length);
  return { packs, count: packs.reduce((n, p) => n + p.hits.length, 0) };
}
