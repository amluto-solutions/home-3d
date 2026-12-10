// The one-tap rebuild of a kit item for a new floor height (#613; kit-follow.ts says when and why). The kit makes the
// item again with what it takes from the floor (a stair's rise, its risers recalculated), keeps each placed copy's
// foot where it was (a stair grows or shrinks away from its first riser) and gives the copies the new size. In the
// kits bundle: the editor calls it through entry.ts, saves nothing of the plan itself and applies the moves it returns.

import { CUSTOM_PACK_ID, type CustomItem } from "../custom-items.ts";
import type { Building } from "../model.ts";
import { packType } from "../packs.ts";
import { followFloor, getKit } from "./kit.ts";
import { followPlan, kitContext } from "./kit-follow.ts";
import { copyName, kitItem, newKitId } from "./kit-items.ts";
import { KIT_LIST } from "./kit-list.ts";

/** A placed copy after the rebuild: its (new) type, place and size. */
export interface CopyMove {
  floorId: string;
  furnitureId: string;
  type: string;
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
}

export interface Rebuilt {
  /** The item to save: the same id (in place) or a new one (a copy for the copies on floors of the new height). */
  item: CustomItem;
  inPlace: boolean;
  /** What the item was built for and what it is built for now (m). */
  built: number;
  floor: number;
  moves: CopyMove[];
}

const round = (v: number): number => Math.round(v * 1e4) / 1e4;

/**
 * A kit item rebuilt for the floor `floorId` (followPlan says in place or as a copy): null when the item is no kit item
 * of a known kit. `taken`: the custom item ids there are (a copy gets a free one); `name`: the item's shown name.
 */
export function rebuildForFloor(item: CustomItem, building: Building, floorId: string, taken: readonly string[], names: readonly string[], name: string): Rebuilt | null {
  const kit = item.kit ? getKit(item.kit.id) : undefined;
  if (!kit || !item.kit) return null;
  // only a kit that takes a parameter from the floor height (the stairs), and only a whole item: a saved piece of a
  // kit of several pieces (#597, a kitchen's run, `<id>_<key>`) is rebuilt with its kit in Kits, never one piece alone
  if (!KIT_LIST.find((k) => k.id === kit.id)?.follows || typeof item.kit.params.piece === "string") return null;
  const ctx = kitContext(building, floorId);
  const old = kit.normalize(item.kit.params, ctx);
  const params = followFloor(kit, old, ctx);
  const before = kit.generate(old, ctx);
  const after = kit.generate(params, ctx);
  if (after.pieces?.length) return null;
  const plan = followPlan(building, item.id, floorId);
  const id = plan.inPlace ? item.id : newKitId(copyName(name, names), taken);
  const shown = plan.inPlace ? name : copyName(name, names);
  const next = kitItem(kit, params, after, { id, name: shown, ...(item.tags ? { tags: item.tags } : {}) });
  if (item.room && !next.room) next.room = [...item.room];
  const type = packType(CUSTOM_PACK_ID, id);
  // the foot stays put: the kit's (0, 0) moves from its old place in the item to its new one
  const [ox, oz] = before.origin ?? [0, 0];
  const [nx, nz] = after.origin ?? [0, 0];
  const lx = ox - nx;
  const lz = oz - nz;
  const moves: CopyMove[] = [];
  for (const c of plan.copies) {
    const f = building.floors.find((fl) => fl.id === c.floorId)?.furniture.find((x) => x.id === c.furnitureId);
    if (!f) continue;
    const a = (f.rotation * Math.PI) / 180;
    const mx = f.mirror ? -1 : 1;
    moves.push({
      floorId: c.floorId,
      furnitureId: f.id,
      type,
      x: round(f.x + mx * lx * Math.cos(a) - lz * Math.sin(a)),
      z: round(f.z + mx * lx * Math.sin(a) + lz * Math.cos(a)),
      w: after.size[0],
      d: after.size[1],
      h: after.size[2],
    });
  }
  const follows = KIT_LIST.find((k) => k.id === kit.id)?.follows;
  return { item: next, inPlace: plan.inPlace, built: follows ? Number(old[follows]) : 0, floor: plan.floorToFloor, moves };
}
