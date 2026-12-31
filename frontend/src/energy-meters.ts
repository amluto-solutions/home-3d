// The gas and water meters (public #9): today's use in words, for the house card, the energy page and the power flow. They
// count what goes through a pipe, so they never enter the balance of the electricity. Pure code.

import { formatNumber } from "./i18n.ts";
import type { Building } from "./model.ts";
import { packInfo } from "./packs.ts";
import type { HomeAssistant } from "./types.ts";

export const METERS = ["gas", "water"] as const;
export type MeterKind = (typeof METERS)[number];

/** How much each meter went up today, in its own unit (null: not chosen, or nothing recorded). */
export type MeterUse = Record<MeterKind, number | null>;

/** One meter as it is said: "3.2 m³", "210 l", "35 kWh". */
export interface MeterToday {
  kind: MeterKind;
  text: string;
  /** Something was used today. */
  on: boolean;
}

/** The unit a meter counts in (m³ when it does not say). */
function meterUnit(hass: HomeAssistant, id: string | null | undefined): string {
  return String((id && hass.states[id]?.attributes.unit_of_measurement) || "m³");
}

/** Today's use of one meter: water in litres while it is less than 10 m³ (a household's day), else in the meter's unit. */
function useText(hass: HomeAssistant, kind: MeterKind, v: number, unit: string): string {
  if (kind === "gas") return `${formatNumber(hass, v, v < 10 ? 2 : 1)} ${unit}`;
  if ((unit === "m³" || unit === "m3") && v < 10) return `${formatNumber(hass, v * 1000, 0)} l`;
  return `${formatNumber(hass, v, v < 10 ? 2 : 0)} ${unit}`;
}

/** The home's meters that say something today. */
export function metersToday(hass: HomeAssistant | undefined, b: Pick<Building, "energy"> | null | undefined, use: MeterUse | null): MeterToday[] {
  if (!hass || !b || !use) return [];
  return METERS.flatMap((kind) => {
    const v = use[kind];
    return v === null ? [] : [{ kind, text: useText(hass, kind, v, meterUnit(hass, b.energy[kind])), on: v > 0 }];
  });
}

/** What a meter from a pack counts: family "water_meter", or "meter" tagged gas or water; null for one that counts electricity. */
export function meterKind(type: string): MeterKind | null {
  const item = packInfo(type);
  if (item?.family === "water_meter") return "water";
  if (item?.family !== "meter") return null;
  return METERS.find((k) => (item.tags ?? []).some((t) => t.toLowerCase() === k)) ?? null;
}

/** Whether a sensor can be a gas or water meter: its device class, a volume, or for gas energy that is called gas. */
export function countsAs(hass: HomeAssistant | undefined, id: string, kind: MeterKind): boolean {
  const a = hass?.states[id]?.attributes;
  if (!a) return false;
  const unit = String(a.unit_of_measurement ?? "");
  if (a.device_class === kind || /^(m³|m3|L|l|ft³|gal|CCF)$/.test(unit)) return true;
  return kind === "gas" && /^[kM]?Wh$/.test(unit) && /gas|gaz/i.test(`${id} ${a.friendly_name ?? ""}`);
}
