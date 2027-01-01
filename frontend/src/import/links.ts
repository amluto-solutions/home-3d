// The Home Assistant links a draft suggests (#697): which exist and fit, and which the person ticked. Every link starts
// unticked (#698), nothing is linked that was not ticked, and an entity that is not there, or of a kind the thing cannot
// use, cannot be ticked.

import { linkField, mainLinkAccepts } from "../furniture-links.ts";
import type { Building } from "../model.ts";
import type { HomeAssistant } from "../types.ts";
import type { PlanLink, RawLink } from "./builder.ts";

/** "ok": can be ticked (it starts unticked); "unknown": Home Assistant has no such entity or area; "kind": the thing takes other entities. */
export type LinkState = "ok" | "unknown" | "kind";

export interface LinkChoice extends PlanLink {
  state: LinkState;
  /** The entity's or area's name in Home Assistant; what the draft wrote when it is unknown. */
  label: string;
  /** What is linked: the entity id, or the area's id. */
  id_to: string;
}

const DOMAINS: Partial<Record<RawLink["field"], string>> = { contact: "binary_sensor.", lock: "lock.", cover: "cover." };

/** The area a draft means by an id or a name; null when there is none. */
export function areaOf(hass: HomeAssistant, value: string): { id: string; name: string } | null {
  const areas = hass.areas ?? {};
  const want = value.trim().toLowerCase();
  const found = areas[value] ?? Object.values(areas).find((a) => a.area_id.toLowerCase() === want || a.name.trim().toLowerCase() === want);
  return found ? { id: found.area_id, name: found.name } : null;
}

export function linkChoices(links: readonly PlanLink[], hass: HomeAssistant | undefined): LinkChoice[] {
  // an area belongs to one room: the first that asks for it
  const taken = new Set<string>();
  return links.map((l): LinkChoice => {
    const none = { ...l, label: l.value, id_to: l.value };
    if (!hass) return { ...none, state: "unknown" };
    if (l.field === "area") {
      const area = areaOf(hass, l.value);
      if (!area) return { ...none, state: "unknown" };
      const again = taken.has(`${l.floor}|${area.id}`);
      taken.add(`${l.floor}|${area.id}`);
      return { ...l, label: area.name, id_to: area.id, state: again ? "kind" : "ok" };
    }
    const state = hass.states[l.value];
    if (!state) return { ...none, state: "unknown" };
    const label = typeof state.attributes?.friendly_name === "string" ? state.attributes.friendly_name : l.value;
    const domain = DOMAINS[l.field];
    const fits = domain ? l.value.startsWith(domain) : linkField(l.type).domains.includes(l.value.split(".")[0]) || mainLinkAccepts(hass, l.type, l.value);
    return { ...l, label, id_to: l.value, state: fits ? "ok" : "kind" };
  });
}

/** How many links are ticked: only links that can be ticked count. */
export function tickedCount(choices: readonly LinkChoice[], ticked: ReadonlySet<string>): number {
  return choices.filter((c) => c.state === "ok" && ticked.has(c.key)).length;
}

/** The building with the ticked links set; `ticked` holds the keys the person ticked. Links that do not fit are never set. */
export function withLinks(b: Building, choices: readonly LinkChoice[], ticked: ReadonlySet<string>): Building {
  const on = choices.filter((c) => c.state === "ok" && ticked.has(c.key));
  if (!on.length) return b;
  const next = structuredClone(b);
  for (const c of on) {
    const f = next.floors[c.floor];
    if (c.target === "room") {
      const room = f?.rooms.find((r) => r.id === c.id);
      if (room) room.area_id = c.id_to;
    } else if (c.target === "roof_window") {
      const w = next.settings.roof.windows?.find((x) => x.id === c.id);
      if (w && (c.field === "contact" || c.field === "cover")) w[c.field] = c.id_to;
    } else if (c.target === "opening") {
      const o = f?.openings.find((x) => x.id === c.id);
      if (o && (c.field === "contact" || c.field === "lock" || c.field === "cover")) o[c.field] = c.id_to;
    } else {
      const m = f?.furniture.find((x) => x.id === c.id);
      if (m) m.entity = c.id_to;
    }
  }
  return next;
}
