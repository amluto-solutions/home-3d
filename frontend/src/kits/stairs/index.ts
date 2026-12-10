// The stair kit (#596): stairs built to measure, from the floor-to-floor height of the plan.

import type { Kit, KitParams } from "../kit.ts";
import { buildStairs } from "./build.ts";
import { readStairParams, shapeDefaults, STAIR_SECTIONS, stairDefaults, type StairParams } from "./params.ts";

export const stairKit: Kit = {
  id: "stairs",
  icon: "🪜",
  sections: STAIR_SECTIONS,
  newName: "kit_stairs_new_name",
  rooms: ["hall", "landing"],
  tags: ["stairs", "staircase", "steps"],
  defaults: (ctx) => stairDefaults(ctx) as unknown as KitParams,
  normalize: (raw, ctx) => readStairParams(raw, ctx) as unknown as KitParams,
  generate: (p, ctx) => buildStairs(p as unknown as StairParams, ctx),
  // a new shape brings the fields that suit it (a space saver is narrow, a spiral is metal with bars)
  changed: (p, key) => (key === "shape" ? ({ ...p, ...shapeDefaults(p.shape as StairParams["shape"]) } as KitParams) : p),
  // a new rise (#613): a fixed riser count stays while each riser stays between 150 and 220 mm, else it goes back to Auto
  follow: (p) => {
    const risers = Number(p.risers);
    const r = risers >= 2 ? Number(p.rise) / risers : 0;
    return risers >= 2 && (r > 0.2205 || r < 0.15) ? { ...p, risers: 0 } : p;
  },
};
