// The names of the Energy dashboard (#854): people name their plugs and circuits there ("Fridge"), while the device is
// often still called after its plug. Pure code; the settings come from Home Assistant (`energy/get_prefs`).
//
//   dashboardName(hass, devices, id, powerEntity)   the name given there for this device, or null

import { isLivePower } from "./devices.ts";
import type { HomeAssistant } from "./types.ts";

/** One of the devices of the Energy dashboard, as far as its name needs it. */
export interface DashboardDevice {
  /** The energy meter's statistic: mostly an entity, else a source of its own ("sample:meter"). */
  stat_consumption?: string;
  /** The power sensor, when the owner gave one. */
  stat_rate?: string;
  name?: string | null;
}

/**
 * The same sensor says it for certain. Else the same device, but only one that measures one thing and stands there once:
 * a meter with several circuits has a name for each, and nothing tells which of them this is.
 */
export function dashboardName(hass: HomeAssistant, devices: readonly DashboardDevice[] | null | undefined, id: string, powerEntity: string): string | null {
  if (!devices?.length) return null;
  const said = (d: DashboardDevice | undefined) => d?.name?.trim() || null;
  const same = devices.find((d) => [d.stat_rate, d.stat_consumption].some((s) => !!s && (s === powerEntity || s === id)));
  if (same) return said(same);
  const deviceOf = (entity: string | undefined) => (entity ? hass.entities?.[entity]?.device_id : null) ?? null;
  const device = deviceOf(powerEntity) ?? deviceOf(id);
  if (!device) return null;
  const there = devices.filter((d) => deviceOf(d.stat_consumption) === device);
  if (there.length !== 1) return null;
  const measured = Object.entries(hass.entities ?? {}).filter(([entity, e]) => e.device_id === device && isLivePower(hass, entity));
  return measured.length <= 1 ? said(there[0]) : null;
}
