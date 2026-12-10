// The bathroom kit (#614): a fitted bathroom, en-suite or cloakroom for a room of the plan. A first layout by the
// clearances a fitter keeps (UK guidance), UK-size baths, showers, WCs, basins and furniture, each wall's fittings and
// tiles in an elevation view, linked devices (shower, extractor fan, lit mirror, LED strips, towel rail, underfloor
// heating, leak sensor); one item per wall, each placed along its wall.

import type { Kit, KitParams } from "../kit.ts";
import { buildBathroom } from "./build.ts";
import { BATHROOM_SECTIONS, bathroomChanged, bathroomDefaults, readBathroomParams, type BathroomParams } from "./params.ts";
import { bathroomWorkspace } from "./workspace.ts";

export const bathroomKit: Kit = {
  id: "bathroom",
  icon: "🛁",
  sections: BATHROOM_SECTIONS,
  newName: "kit_bathroom_new_name",
  rooms: ["bath"],
  tags: ["bathroom", "en-suite", "cloakroom", "shower", "bath", "basin", "toilet", "tiles"],
  defaults: (ctx) => bathroomDefaults(ctx) as unknown as KitParams,
  normalize: (raw, ctx) => readBathroomParams(raw, ctx) as unknown as KitParams,
  generate: (p, ctx) => buildBathroom(p as unknown as BathroomParams, ctx),
  changed: bathroomChanged,
  workspace: bathroomWorkspace,
};
