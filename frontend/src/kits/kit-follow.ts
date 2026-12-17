// Kit items that follow the floor height (#613). A kit stair is built for one rise; the floor it stands on may later get
// another floor-to-floor height (a floor's elevation changed, the one above moved). The built-in stairs follow the floor
// at once (stairsFollow); a kit item is a shared recipe that several placed copies draw, maybe on floors of different heights, so it
// is never rebuilt behind the user's back: the item panel says the copy no longer fits and offers one tap to rebuild
// it. The rebuild changes the item itself only when every placed copy stands on a floor of the new height; otherwise
// it makes a copy of the item for the copies on floors of that height and leaves the others as they are. Pure logic,
// no DOM: the editor (main bundle) finds the copies that no longer fit, the kits bundle does the rebuild.

import { CUSTOM_PACK_ID } from "../custom-items.ts";
import { STAIR_TYPES, stairOptionPatch, type Building } from "../model.ts";
import { packType, type KitRef } from "../packs.ts";
import type { KitContext } from "./kit.ts";
import { KIT_LIST } from "./kit-list.ts";

/** Within this (m), a kit item fits its floor's height. */
export const FOLLOW_TOLERANCE = 0.005;

/**
 * The context a kit builds for (#596): the floor's height to the next floor up (or its own height plus a slab when it
 * is the top one, as the built-in stairs take it), and its clear height.
 */
export function kitContext(building: (Pick<Building, "floors"> & { settings?: Partial<Building["settings"]> }) | null | undefined, floorId: string | null | undefined, roomId?: string | null): KitContext {
  const floors = building?.floors ?? [];
  const floor = floors.find((f) => f.id === floorId) ?? floors[0];
  if (!floor) return { floorToFloor: 2.65, ceiling: 2.4 };
  const above = floors.filter((f) => f.elevation > floor.elevation).sort((a, b) => a.elevation - b.elevation)[0];
  const floorToFloor = above ? above.elevation - floor.elevation : floor.height + 0.25;
  const ctx: KitContext = { floorToFloor: Math.round(floorToFloor * 1000) / 1000, ceiling: Math.min(floor.height, floorToFloor), floorName: floor.name };
  // a kit that fits a room (#597) reads the floor's rooms, walls and openings; kept off the object when the plan has none
  if (Array.isArray(floor.rooms)) {
    ctx.floor = floor;
    ctx.wallInterior = building?.settings?.wall_interior ?? 0.12;
    if (roomId) ctx.roomId = roomId;
  }
  return ctx;
}

/** A kit item built for another floor height than the floor it stands on: what it was built for and what the floor is (m). */
export interface HeightOff {
  built: number;
  floor: number;
}

/**
 * Whether a kit item (its `kit`) stands on a floor of another height than it was built for: null when it fits, when
 * its kit takes nothing from the floor height (KIT_LIST `follows`), or when it is no kit item.
 */
export function kitHeightOff(building: Pick<Building, "floors"> | null | undefined, floorId: string | null | undefined, kit: KitRef | null | undefined): HeightOff | null {
  const param = kit && KIT_LIST.find((k) => k.id === kit.id)?.follows;
  const built = param ? kit.params[param] : undefined;
  if (typeof built !== "number" || !Number.isFinite(built)) return null;
  const floor = kitContext(building, floorId).floorToFloor;
  return Math.abs(built - floor) > FOLLOW_TOLERANCE ? { built, floor } : null;
}

/**
 * The stairs that are no kit item (the built-in ones and the packs' that open the floor above) and reach exactly to the
 * next floor up, with the floor height they were placed for: called before a floor's height changes, the function it
 * gives makes those stairs as high as the floors now lie apart. A stair of another height stays as it is.
 */
export function stairsFollow(building: Pick<Building, "floors">, isStair: (type: string) => boolean): (after: Pick<Building, "floors">) => void {
  const rise = (b: Pick<Building, "floors">, floorId: string, mount: number | null | undefined) => Math.round((kitContext({ floors: b.floors }, floorId).floorToFloor - (mount ?? 0)) * 1000) / 1000;
  const fits = new Set(building.floors.flatMap((f) => f.furniture.filter((s) => isStair(s.type) && Math.abs(s.h - rise(building, f.id, s.mount_y)) < 0.02).map((s) => s.id)));
  return (after) => {
    for (const f of after.floors)
      for (const s of f.furniture) {
        const h = fits.has(s.id) ? rise(after, f.id, s.mount_y) : 0;
        if (h > 0 && h !== s.h) Object.assign(s, { h }, STAIR_TYPES.has(s.type) ? stairOptionPatch({ ...s, h }, {}) : {});
      }
  };
}

/** A placed copy of an item: on which floor, which furniture, and that floor's floor-to-floor height. */
export interface PlacedCopy {
  floorId: string;
  furnitureId: string;
  floorToFloor: number;
}

/** Every placed copy of a custom item `itemId`, on every floor. */
export function placedCopies(building: Pick<Building, "floors"> | null | undefined, itemId: string): PlacedCopy[] {
  const type = packType(CUSTOM_PACK_ID, itemId);
  const floors = building?.floors ?? [];
  return floors.flatMap((fl) => {
    const h = kitContext(building, fl.id).floorToFloor;
    return fl.furniture.filter((f) => f.type === type).map((f) => ({ floorId: fl.id, furnitureId: f.id, floorToFloor: h }));
  });
}

/**
 * How to rebuild a kit item for the floor `floorId` (#613): in place when every placed copy stands on a floor of that
 * height (they all fit afterwards), else as a new item for `copies`, the placed copies on floors of that height (the
 * others keep the item as it is: they fit their own floors, or are told so on theirs).
 */
export function followPlan(building: Pick<Building, "floors"> | null | undefined, itemId: string, floorId: string): { floorToFloor: number; inPlace: boolean; copies: PlacedCopy[] } {
  const floorToFloor = kitContext(building, floorId).floorToFloor;
  const all = placedCopies(building, itemId);
  const copies = all.filter((c) => Math.abs(c.floorToFloor - floorToFloor) <= FOLLOW_TOLERANCE);
  return { floorToFloor, inPlace: copies.length === all.length, copies };
}

/** How many placed kit items in the plan no longer fit their floor's height (the editor's notice after a floor change). */
export function kitItemsOff(building: Pick<Building, "floors"> | null | undefined, kitOf: (type: string) => KitRef | null | undefined): number {
  let n = 0;
  for (const fl of building?.floors ?? []) for (const f of fl.furniture) if (f.type.startsWith("pack:") && kitHeightOff(building, fl.id, kitOf(f.type))) n++;
  return n;
}
