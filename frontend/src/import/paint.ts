// The main colour a draft gives an item (#694): which of the item's parts it goes on. A recipe has to be loaded first
// (pack-recipes.ts ensureRecipes), so this runs at the import, not while the preview is drawn.

import { itemColourRoles, setRoleColour, type ColourRole } from "../colour-roles.ts";
import type { Building } from "../model.ts";

/** The part that gives an item its colour, the first of these it has: a car's paint, a sofa's fabric, a cupboard's fronts … */
const MAIN_ROLES: readonly ColourRole[] = ["paint", "fabric", "front", "body", "wood", "white", "metal", "cushion", "accent", "dark", "glass", "pot", "plant"];

export function mainRole(type: string): ColourRole | null {
  const roles = itemColourRoles(type);
  return MAIN_ROLES.find((r) => roles.includes(r)) ?? roles[0] ?? null;
}

/** The building with the colours (by item id) on their items' main parts. */
export function paintItems(b: Building, colours: ReadonlyMap<string, string>): Building {
  if (!colours.size) return b;
  const next = structuredClone(b);
  for (const f of next.floors)
    for (const m of f.furniture) {
      const hex = colours.get(m.id);
      const role = hex ? mainRole(m.type) : null;
      if (!hex || !role) continue;
      const colors = setRoleColour(m.colors, role, hex);
      if (colors) m.colors = colors;
    }
  return next;
}
