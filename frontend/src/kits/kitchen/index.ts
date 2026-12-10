// The kitchen kit (#597): a fitted kitchen for a room of the plan. Single run, galley, L or U, with an island or a
// peninsula; a first layout by the rules a fitter keeps; each run's units in an elevation view; UK sizes; one item
// per run and one for the island, each placed along its wall.

import type { Kit, KitParams } from "../kit.ts";
import { buildKitchen } from "./build.ts";
import { KITCHEN_SECTIONS, kitchenChanged, kitchenDefaults, readKitchenParams, type KitchenParams } from "./params.ts";
import { kitchenWorkspace } from "./workspace.ts";

export const kitchenKit: Kit = {
  id: "kitchen",
  icon: "🍳",
  sections: KITCHEN_SECTIONS,
  newName: "kit_kitchen_new_name",
  rooms: ["kitchen"],
  tags: ["kitchen", "cabinets", "cupboards", "units", "worktop"],
  defaults: (ctx) => kitchenDefaults(ctx) as unknown as KitParams,
  normalize: (raw, ctx) => readKitchenParams(raw, ctx) as unknown as KitParams,
  generate: (p, ctx) => buildKitchen(p as unknown as KitchenParams, ctx),
  changed: kitchenChanged,
  workspace: kitchenWorkspace,
};
