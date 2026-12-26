// A text equivalent of the scene (#195, A11Y-3): per room its name, how many lights are on, the temperature and the
// warnings about it. The 3D canvas and the 2D plan show this only as pixels; a screen reader or a keyboard reaches it here.

import { alertText, type Alert } from "./alerts.ts";
import { fromCelsius, roomClimateValue, tempUnit } from "./devices.ts";
import { litRooms, type LitRoom } from "./lights-once.ts";
import { formatNumber, translate } from "./i18n.ts";
import type { Building, Floor } from "./model.ts";
import { zonesOf } from "./model.ts";
import type { HomeAssistant } from "./types.ts";

export interface RoomSummary {
  floorId: string;
  roomId: string;
  name: string;
  lights: number;
  lightsOn: number;
  /** The room's temperature in the user's unit, with the unit; null without a sensor. */
  temperature: string | null;
  /** The texts of the warnings that concern this room (or the whole house or floor). */
  alerts: string[];
}

export interface FloorSummary {
  floorId: string;
  name: string;
  rooms: RoomSummary[];
}

/** The rooms of one floor (null: every floor) with their state. */
export function sceneSummary(hass: HomeAssistant, building: Building, alerts: readonly Alert[], floorId: string | null): FloorSummary[] {
  const out: FloorSummary[] = [];
  // counted as everywhere else: each lamp once, those that answer (#808)
  const lit = new Map(litRooms(hass, building).map((r) => [r.roomId, r]));
  for (const floor of building.floors) {
    if (floorId && floor.id !== floorId) continue;
    const rooms = zonesOf(floor).map((room) => roomSummary(hass, building, floor, room.id, alerts, lit.get(room.id)));
    if (rooms.length) out.push({ floorId: floor.id, name: floor.name, rooms });
  }
  return out;
}

function roomSummary(hass: HomeAssistant, building: Building, floor: Floor, roomId: string, alerts: readonly Alert[], lit: LitRoom | undefined): RoomSummary {
  const room = zonesOf(floor).find((r) => r.id === roomId)!;
  const t = roomClimateValue(hass, floor, room, "temperature");
  const concerning = alerts.filter((a) => !a.quiet && (a.roomId === room.id || (!a.roomId && (!a.floorId || a.floorId === floor.id))));
  return {
    floorId: floor.id,
    roomId: room.id,
    name: room.name,
    lights: lit?.lights.length ?? 0,
    lightsOn: lit?.on.length ?? 0,
    temperature: t === null ? null : `${formatNumber(hass, fromCelsius(hass, t), 1)} ${tempUnit(hass)}`,
    alerts: concerning.map((a) => alertText(hass, building, a)),
  };
}

/** One room as a sentence for a screen reader: "Lounge: 2 of 3 lights on, 21.5 °C, Smoke detected". */
export function roomSentence(hass: HomeAssistant | undefined, r: RoomSummary): string {
  const parts: string[] = [];
  if (r.lights) parts.push(r.lightsOn ? translate(hass, "sr_lights_on", { on: r.lightsOn, total: r.lights }) : translate(hass, "sr_lights_off"));
  if (r.temperature) parts.push(r.temperature);
  parts.push(...r.alerts);
  return parts.length ? `${r.name}: ${parts.join(", ")}` : r.name;
}
