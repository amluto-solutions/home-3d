// Which lights are on, each counted one time (#808): a lamp that two rooms list is one lamp, and a group whose lamps are
// counted already adds nothing. The state of the house, the first screen's tile, the list of rooms and the text for screen
// readers all count with this, so the rooms always add up to the sentence.

import { entityAreaId, isUnavailable } from "./devices.ts";
import type { Building } from "./model.ts";
import { roomTiles, type RoomTile } from "./room-tiles.ts";
import type { HomeAssistant } from "./types.ts";

export interface LitRoom {
  floorId: string;
  roomId: string;
  name: string;
  /** Its lights that answer, and those of them that are on; none of them is in another room's list. */
  lights: string[];
  on: string[];
}

/** A light that stands for several: a Hue room or zone says so itself, or its device does (model "Room", "Zone"). */
export function isGroup(hass: HomeAssistant, id: string): boolean {
  const a = hass.states[id]?.attributes ?? {};
  if (a.is_hue_group || Array.isArray(a.entity_id)) return true;
  const device = hass.entities?.[id]?.device_id;
  return !!device && /^(room|zone)$/i.test(hass.devices?.[device]?.model ?? "");
}

/** The lamps a light group switches: by entity (a group helper), or by the names a Hue room or zone tells. */
function members(hass: HomeAssistant, id: string, among: readonly string[]): string[] {
  const a = hass.states[id]?.attributes ?? {};
  if (Array.isArray(a.entity_id)) return (a.entity_id as unknown[]).filter((m): m is string => typeof m === "string" && m !== id);
  const group = isGroup(hass, id);
  if (!group) return [];
  if (Array.isArray(a.lights)) {
    const names = new Set((a.lights as unknown[]).map(String));
    return among.filter((m) => m !== id && names.has(String(hass.states[m]?.attributes.friendly_name ?? "")));
  }
  // a Hue room that names no lamps: those of its area
  const area = entityAreaId(hass, id);
  return area ? among.filter((m) => m !== id && !isGroup(hass, m) && entityAreaId(hass, m) === area) : [];
}

/** The lights without the groups whose own lamps are among them. A group whose lamps nobody lists stays: it is the lamp one sees. */
export function lightsOnce(hass: HomeAssistant, ids: readonly string[]): string[] {
  const all = [...new Set(ids)];
  const here = new Set(all);
  return all.filter((id) => !members(hass, id, all).some((m) => here.has(m)));
}

/** Every room's lights, each light once in the whole house (in the first room that has it, from the lowest floor up). */
export function litRooms(hass: HomeAssistant, b: Building, tiles: readonly RoomTile[] = roomTiles(hass, b, null)): LitRoom[] {
  const once = new Set(lightsOnce(hass, tiles.flatMap((r) => r.lights)));
  return tiles.map((r) => {
    const lights = r.lights.filter((id) => once.delete(id) && !isUnavailable(hass.states[id]));
    return { floorId: r.floorId, roomId: r.roomId, name: r.name, lights, on: lights.filter((id) => hass.states[id]?.state === "on") };
  });
}
