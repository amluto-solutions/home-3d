// After the import of an AI's plan (#732): which of its items a pack that is not installed has a better match for. The
// plan is complete without it. "Add pack" and "Use them" are two taps later (components/editor/better-items.ts).

import type { Building, Furniture } from "../model.ts";
import { queryScorer, searchLibrary, type LibraryEntry } from "../library-index.ts";
import type { RawFurniture } from "./builder.ts";
import { queries } from "./find-item.ts";

/** A better item for a placed one. */
export interface Better {
  /** The pack item type ("pack:<pack>:<item>"). */
  type: string;
  pack: string;
  packName: string;
}

/** From here a word is in an item's name or names what it is (library-index.ts wordScore). */
const GOOD = 3.8;
/** So much better the match must be: "a word of its name" beats "somewhere in its tags", never another word of a name. */
const MARGIN = 1.9;

/** `entries`: the library; `away`: the items of packs that are not installed (away-packs.ts awayIndex). */
export function betterAway(entries: readonly LibraryEntry[], away: readonly LibraryEntry[]): (m: Pick<RawFurniture, "item" | "find">) => Better | null {
  const byType = new Map(away.map((e) => [e.type, e]));
  const have = new Set(entries.map((e) => e.type));
  const answer = (e: LibraryEntry | undefined): Better | null => (e?.pack ? { type: e.type, pack: e.pack, packName: e.packLabel ?? e.pack } : null);
  const seen = new Map<string, Better | null>();
  const look = (find: string): Better | null => {
    // not once a word that says what the thing is was dropped (tail): a guess is no reason to add a pack
    const tries = queries(find).flatMap(({ query, tail }) => {
      const score = tail ? null : queryScorer(query, true);
      return score ? [{ query, score, here: entries.reduce((best, e) => Math.max(best, score(e) ?? 0), 0) }] : [];
    });
    // the thing itself is here, only not in that colour: "grey corner sofa"
    if (tries.some((t) => t.here >= GOOD)) return null;
    for (const { query, score, here } of tries) {
      const there = searchLibrary(away, { query, room: null, electric: false, light: false, outdoor: false }).hits[0];
      const level = (there && score(there)) || 0;
      if (level >= GOOD && level - here >= MARGIN) return answer(there);
    }
    return null;
  };
  return (m) => {
    if (m.item && !have.has(m.item) && byType.has(m.item)) return answer(byType.get(m.item));
    if (!m.find || (m.item && have.has(m.item))) return null;
    if (!seen.has(m.find)) seen.set(m.find, look(m.find));
    return seen.get(m.find)!;
  };
}

/** A placed item that has one. */
export type BetterItem = Better & { id: string };

type Marked = Furniture & { better?: Better };

/** The builder notes it on the item itself, which gets new ids on its way into the plan … */
export function markBetter(f: Furniture, better: Better | null | undefined): void {
  if (better) (f as Marked).better = better;
}

/** What an item was in the program it came from (#951), noted on it the same way. */
export interface SwapItem {
  id: string;
  from: string;
}
type Swapped = Furniture & { was?: string };
export function markSwaps(b: Building, swaps: readonly SwapItem[]): void {
  const was = new Map(swaps.map((s) => [s.id, s.from]));
  for (const f of b.floors) for (const m of f.furniture as Swapped[]) if (was.has(m.id)) m.was = was.get(m.id);
}
export function takeSwaps(b: Building): SwapItem[] {
  return b.floors.flatMap((floor) =>
    (floor.furniture as Swapped[]).flatMap((f) => {
      const from = f.was;
      delete f.was;
      return from ? [{ id: f.id, from }] : [];
    }),
  );
}

/** … and here the notes come off again, before the plan is stored. */
export function takeBetter(b: Building): BetterItem[] {
  return b.floors.flatMap((floor) =>
    (floor.furniture as Marked[]).flatMap((f) => {
      const better = f.better;
      delete f.better;
      return better ? [{ ...better, id: f.id }] : [];
    }),
  );
}
