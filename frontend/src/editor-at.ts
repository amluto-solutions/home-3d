// Where the search of Settings leads to in the editor (#862): a tool, or the first TV or robot vacuum of the plan, whose
// panel has its settings. A chunk of its own: panel.ts loads it with the editor.

import { isTvItemType } from "./devices.ts";
import type { Building } from "./model.ts";
import type { HomeAssistant } from "./types.ts";

/** What of the editor it uses. */
export type EditorAt = HTMLElement & {
  updateComplete: Promise<unknown>;
  setTool(tool: string): void;
  goToFurniture(id: string): boolean;
  goToRoom(floor: string, room: null): boolean;
  selectItem(kind: "device", id: string): void;
};

const THINGS: Record<string, { type: (type: string) => boolean; entity: (id: string, hass: HomeAssistant | null | undefined) => boolean }> = {
  tv: { type: isTvItemType, entity: (id, hass) => id.startsWith("media_player.") && hass?.states[id]?.attributes.device_class === "tv" },
  vacuum: { type: (t) => t.includes("vacuum"), entity: (id) => id.startsWith("vacuum.") },
};

export function editorAt(ed: EditorAt, what: string, plan: Building | null | undefined, hass: HomeAssistant | null | undefined): void {
  const kind = THINGS[what];
  if (!kind) return ed.setTool(what);
  const floors = plan?.floors ?? [];
  // the device itself has the panel with the links; the item that stands for it comes next
  for (const f of floors)
    for (const p of f.placements)
      if (kind.entity(p.entity_id, hass)) {
        ed.goToRoom(f.id, null);
        return ed.selectItem("device", p.entity_id);
      }
  const item = floors.flatMap((f) => f.furniture).find((m) => kind.type(m.type));
  if (item) ed.goToFurniture(item.id);
}
