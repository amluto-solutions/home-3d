// Kit items (#595): custom items (custom-items.ts) built with a kit. The item keeps its kit id and parameters, so the
// Kits page opens it again, and the recipe the kit made, so the plan draws it without the kit. Pure logic, no DOM.

import { CUSTOM_PACK_ID, freeId, idFromName, type CustomItem } from "../custom-items.ts";
import type { Building } from "../model.ts";
import { packType } from "../packs.ts";
import type { Kit, KitBuild, KitParams } from "./kit.ts";
import { kitContext } from "./kit-follow.ts";

/** The custom items built with a kit. */
export function kitItems(items: readonly CustomItem[]): CustomItem[] {
  return items.filter((i) => !!i.kit);
}

export { kitContext };

/** The id of a kit piece's item (#597): the kit item's id and the piece's key. */
export function pieceId(base: string, key: string): string {
  // the piece's key always stays whole at the end, so pieceBase finds the kit item again
  return `${base.slice(0, 40 - key.length - 1)}_${key}`;
}

/** The kit item a saved piece belongs to: its own id without the piece's key (or the id itself for a single item). */
export function pieceBase(item: Pick<CustomItem, "id" | "kit">): string {
  const key = item.kit?.params?.piece;
  return typeof key === "string" && item.id.endsWith(`_${key}`) ? item.id.slice(0, -key.length - 1) : item.id;
}

/** How often an item is placed in a plan (on every floor). */
export function placedCount(building: Pick<Building, "floors"> | null | undefined, itemId: string): number {
  const type = packType(CUSTOM_PACK_ID, itemId);
  return (building?.floors ?? []).reduce((n, f) => n + f.furniture.filter((x) => x.type === type).length, 0);
}

/** The item a kit build makes: the recipe, the kit and its parameters, the name and library words. */
export function kitItem(kit: Pick<Kit, "id" | "rooms" | "tags">, params: KitParams, build: KitBuild, base: { id: string; name: string; tags?: string[] }): CustomItem {
  const item: CustomItem = {
    id: base.id,
    name: { en: base.name.trim().slice(0, 80) || kit.id },
    size: build.size,
    ...(build.item ?? {}),
    parts: build.parts,
    ...(build.symbol.length ? { symbol: build.symbol } : {}),
    ...(build.opening?.length ? { opening: build.opening } : {}),
    kit: { id: kit.id, params: { ...params } },
  };
  const tags = [...new Set([...(kit.tags ?? []), ...(base.tags ?? [])])].slice(0, 12);
  if (tags.length) item.tags = tags;
  if (kit.rooms?.length) item.room = [...kit.rooms];
  return item;
}

/** A free id for a new kit item named `name`. */
export function newKitId(name: string, taken: Iterable<string>): string {
  return freeId(idFromName(name), taken);
}

/** A copy's name: "Oak stairs" -> "Oak stairs (2)", "Oak stairs (2)" -> "Oak stairs (3)", free among `names`. */
export function copyName(name: string, names: Iterable<string>): string {
  const used = new Set(names);
  const base = name.replace(/\s*\(\d+\)$/, "");
  for (let n = 2; ; n++) {
    const next = `${base} (${n})`;
    if (!used.has(next)) return next;
  }
}
