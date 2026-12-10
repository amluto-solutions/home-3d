// The wardrobe and shelf kit (#602): fitted furniture built to measure for a wall, an alcove or the space under the
// stairs or the eaves. Fitted and freestanding wardrobes, shelving, alcove units, sideboards and TV wall units; bays of
// hanging, shelves, drawers and shoe racks; hinged, sliding, glass or mirror doors; an elevation view to edit the bays;
// UK sizes; one item per run (and one for a return round a corner), each placed against its wall.

import type { Kit, KitParams } from "../kit.ts";
import { buildWardrobe } from "./build.ts";
import { readWardrobeParams, WARDROBE_SECTIONS, wardrobeChanged, wardrobeDefaults, type WardrobeParams } from "./params.ts";
import { wardrobeWorkspace } from "./workspace.ts";

export const wardrobeKit: Kit = {
  id: "wardrobe",
  icon: "🚪",
  sections: WARDROBE_SECTIONS,
  newName: "kit_wardrobe_new_name",
  rooms: ["bedroom"],
  tags: ["wardrobe", "fitted", "shelves", "bookcase", "storage", "cupboard", "alcove", "sideboard"],
  defaults: (ctx) => wardrobeDefaults(ctx) as unknown as KitParams,
  normalize: (raw, ctx) => readWardrobeParams(raw, ctx) as unknown as KitParams,
  generate: (p, ctx) => buildWardrobe(p as unknown as WardrobeParams, ctx),
  changed: wardrobeChanged,
  workspace: wardrobeWorkspace,
};
