// Some items of a pack instead of the whole pack (#777): what a preview lets an editor choose, and what the install then
// asks for. Home Assistant checks and keeps the whole pack; the choice only says what the library shows of it.

import type { PackPreview, PreviewItem } from "./pack-updates.ts";

/** The items an editor can choose from in a preview (#777): those of a furniture pack that are not in the library yet. None
 * when there is no choice to make: the pack is here whole, or it has one item. */
export function itemChoices(p: PackPreview): PreviewItem[] {
  return p.pack.kind === "language" || p.pack.items < 2 || (p.installed && p.installed.whole !== false) ? [] : p.changes.added;
}

/** What is ticked at first: a new pack is wanted whole; of one that is here in part an update brings no new item. */
export function firstPicks(p: PackPreview): ReadonlySet<string> {
  return new Set(p.installed ? [] : itemChoices(p).map((i) => i.id));
}

/** The `items` of an install: undefined for the whole pack, else those that join the ones that are here. */
export function pickedItems(p: PackPreview, picks: ReadonlySet<string>): string[] | undefined {
  const open = itemChoices(p);
  // here in part, and nothing else to take: its items stay the chosen ones
  if (!open.length) return p.installed?.whole === false ? [] : undefined;
  const ids = open.filter((i) => picks.has(i.id)).map((i) => i.id);
  return ids.length === open.length ? undefined : ids;
}
