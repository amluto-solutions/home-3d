import { formatNumber } from "./i18n.ts";
import type { HomeAssistant } from "./types.ts";

export function formatPower(hass: HomeAssistant | undefined, w: number): string {
  return Math.abs(w) >= 1000 ? `${formatNumber(hass, w / 1000, 1)} kW` : `${Math.round(w)} W`;
}
