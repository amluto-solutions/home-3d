// The packs that came with Home 3D up to 1.x and no longer do (#729): which of them this home uses, for the message an
// editor gets once. The backend knows the plans and pins (custom_components/home_3d/packs_left.py); the favourites of the
// library are kept in this browser.

/** What building/get says to an editor who was not told yet. */
export interface PacksLeft {
  /** The packs that no longer come with Home 3D and are not installed: id -> name. */
  names: Record<string, string>;
  /** Those the homes use, the most used first. */
  used: string[];
  /** How many packs come with Home 3D now. */
  ships: number;
}

/** The pack of a pack item type ("pack:<pack>:<item>"), "" for a built-in type. */
export const packOf = (type: string): string => (type.startsWith("pack:") ? (type.split(":")[1] ?? "") : "");

/** The favourites of the library in this browser (components/library.ts). */
export function favouriteTypes(): string[] {
  try {
    const kept: unknown = JSON.parse(localStorage.getItem("home3d.lib.fav") ?? "[]");
    return Array.isArray(kept) ? kept.filter((t): t is string => typeof t === "string") : [];
  } catch {
    return [];
  }
}

/** The packs to name: those the homes use, then those with a favourite, without the ones that are installed by now. */
export function packsToAdd(left: PacksLeft | null, favourites: readonly string[], installed: readonly { id: string }[]): { id: string; name: string }[] {
  if (!left) return [];
  const here = new Set(installed.map((p) => p.id));
  const known = new Set(Object.keys(left.names));
  const ids = new Set([...left.used, ...favourites.map(packOf)]);
  return [...ids].filter((id) => known.has(id) && !here.has(id)).map((id) => ({ id, name: left.names[id]! }));
}
