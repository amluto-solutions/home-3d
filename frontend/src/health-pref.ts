// Device health (#619): the layer's preferences on this device (kept as "home3d.<key>"). Tiny and free of other code,
// so the panel and the settings rows read them without the health layer's chunk (health.ts, components/health-panel.ts).

/** The battery threshold (%) and the minutes a device must be unavailable before it counts, by default. */
export const HEALTH_BATTERY_DEFAULT = 20;
export const HEALTH_MINUTES_DEFAULT = 5;
export const HEALTH_KEY = "health";
export const HEALTH_BATTERY_KEY = "health_battery";
export const HEALTH_MINUTES_KEY = "health_minutes";

export interface HealthLimits {
  /** Below this % a battery is low. */
  battery: number;
  /** Unavailable or unknown for at least this many minutes. */
  minutes: number;
}

const clampNumber = (v: string | null | undefined, lo: number, hi: number, def: number): number => {
  const n = typeof v === "string" && v.trim() ? Number(v) : Number.NaN;
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : def;
};

/** The battery threshold from its stored text (1-99 %); anything unreadable is the default. */
export const healthBattery = (v: string | null | undefined): number => clampNumber(v, 1, 99, HEALTH_BATTERY_DEFAULT);
/** The minutes from their stored text (0-1440); anything unreadable is the default. */
export const healthMinutes = (v: string | null | undefined): number => clampNumber(v, 0, 1440, HEALTH_MINUTES_DEFAULT);
