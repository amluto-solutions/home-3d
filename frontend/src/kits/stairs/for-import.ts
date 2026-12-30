// A stair of another program's pack as one of ours (#949): the import knows its shape by name, the stair kit builds that
// shape for this floor's height, in the same footprint. It turns the way the other one did, so it starts at the same
// corner of the room.

import type { CustomItem } from "../../custom-items.ts";
import type { Building } from "../../model.ts";
import { kitItem } from "../kit-items.ts";
import { kitContext } from "../kit-follow.ts";
import type { KitParams } from "../kit.ts";
import { stairKit } from "./index.ts";
import { shapeDefaults, type StairParams } from "./params.ts";

/** The shapes the kit builds for an import. */
export type ImportStair = "l" | "u_winders" | "corner" | "spiral" | "alternating";

export interface MadeStair {
  item: CustomItem;
  /** How far the kit's stair is turned against the other one, before it is mirrored (degrees). */
  turn: number;
  /** Its height with its rails (m). */
  h: number;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** `w`, `d`: the other stair's footprint as it lay in its own box (m). */
export function stairForImport(shape: ImportStair, w: number, d: number, building: Building, floorId: string, id: string, name: string): MadeStair {
  const ctx = kitContext(building, floorId);
  const base = stairKit.defaults(ctx) as unknown as StairParams;
  const turn = shape === "spiral" ? 90 : shape === "corner" ? -90 : 0;
  // the box as the kit sees it: across the first flight, and along it
  const [across, along] = turn ? [d, w] : [w, d];
  const risers = Math.max(3, Math.ceil(ctx.floorToFloor / 0.2 - 1e-9));
  const own = ((): Partial<StairParams> => {
    if (shape === "spiral") return { ...shapeDefaults("spiral"), shape: "spiral", turn: "right", diameter: clamp(Math.min(w, d), 1, 3) };
    if (shape === "alternating") return { ...shapeDefaults("alternating"), shape: "alternating", width: clamp(w, 0.5, 2), going: clamp((2 * d) / risers, 0.15, 0.4) };
    if (shape === "u_winders") {
      const width = clamp((across - 0.1) / 2, 0.5, 2);
      return { ...shapeDefaults("u"), shape: "u", turn: "left", turnWith: "winders", width, going: clamp((along - width) / Math.max(1, (risers - 8) / 2), 0.15, 0.4), openRisers: true };
    }
    // a quarter turn: the treads are shared out so that both flights are as long as they were
    const width = clamp(Math.min(1, across * 0.5, along * 0.5), 0.5, 2);
    const [first, second] = [Math.max(0.2, along - width), Math.max(0.2, across - width)];
    const treads = risers - 2;
    const before = clamp(Math.round((treads * first) / (first + second)), 1, treads - 1);
    return { shape: "l", turn: shape === "corner" ? "right" : "left", turnWith: "landing", width, before, going: clamp((first + second) / treads, 0.15, 0.4) };
  })();
  const params = stairKit.normalize({ ...base, ...own } as unknown as Record<string, unknown>, ctx) as KitParams;
  const build = stairKit.generate(params, ctx);
  return { item: kitItem(stairKit, params, build, { id, name }), turn, h: build.size[2] };
}
