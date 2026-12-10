// Festive roof (#594): fairy lights along the roof's eaves and snow on the roof (and the lawns while it snows). When and
// how much is worked out here; the 3D view draws it (viewer/snow.ts, viewer/festive-roof.ts).
// Ported from NeonPlan 3D 4.0.2 (MIT, Mastershort), frontend/src/winter.ts, and adapted: a free built-in setting on the
// Seasonal themes card (no pack or feature gate), the lights' season is 1 December to 6 January, the lights show by day
// too (faint; the 3D view makes them bright after sunset), snow on the roof at Christmas, no firework.
import { released } from "./features.ts";
import { areaGround, OUTDOOR_TOP, type Building, type Vec2, type WeatherEffect } from "./model.ts";
import type { HomeAssistant } from "./types.ts";

export interface WinterSettings {
  /** The fairy lights along the eaves; off with false. */
  roof_lights?: boolean;
  /** A light or switch they follow (the real Christmas lights): shown only while it is on. */
  roof_entity?: string | null;
  /** Colourful bulbs instead of warm white. */
  roof_color?: boolean;
  /** Up the gable edges and along the ridge too, not only along the eaves (default off). */
  roof_outline?: boolean;
  /** Snow on the roof and the lawns while it snows; off with false. */
  snow?: boolean;
  /** Snow on the roof from Christmas Eve to Boxing Day, whatever the weather; off with false. */
  christmas_snow?: boolean;
}

export type RoofLightsMode = "off" | "warm" | "color";

export const winterOf = (b: Building | null | undefined): WinterSettings => b?.settings.winter ?? {};

/** The festive roof belongs to the seasonal themes: it follows the house's easter eggs switch, as their settings do. */
const festiveOn = (b: Building): boolean => released("fun_seasons") && b.settings.easter_eggs !== false;

/** The fairy lights' season: from 1 December to 6 January (Twelfth Night), both days included (local time). */
export function lightSeason(now: Date): boolean {
  const m = now.getMonth();
  return m === 11 || (m === 0 && now.getDate() <= 6);
}

/** Christmas Eve to Boxing Day (24 to 26 December, local time). */
export function christmasDays(now: Date): boolean {
  const d = now.getDate();
  return now.getMonth() === 11 && d >= 24 && d <= 26;
}

/**
 * How the fairy lights along the eaves show now: off, warm white or in colours. With an entity of their own they
 * follow it (on = shown, whatever the date); without one they show in their season. By day they are faint, after
 * sunset bright: that is up to the 3D view, which knows how high the sun is.
 */
export function roofLightsMode(hass: HomeAssistant, b: Building, now = new Date()): RoofLightsMode {
  const w = winterOf(b);
  if (!festiveOn(b) || w.roof_lights === false) return "off";
  const on = w.roof_entity ? hass.states[w.roof_entity]?.state === "on" : lightSeason(now);
  return on ? (w.roof_color ? "color" : "warm") : "off";
}

// ------------------------------------------------------------------ snow

const SNOWING = new Set(["snowy", "snowy-rainy"]);
const LAST_SNOW = "home3d.winter_last_snow";

/** The outside temperature in °C from a weather entity, null without one. */
function outsideC(hass: HomeAssistant, id: string | null): number | null {
  const st = id ? hass.states[id] : undefined;
  const v = st?.attributes.temperature;
  if (typeof v !== "number") return null;
  return String(st!.attributes.temperature_unit ?? "°C").includes("F") ? ((v - 32) * 5) / 9 : v;
}

/**
 * How much snow lies from the weather (0 … 1): all of it while it snows; afterwards it stays while it freezes (up to
 * three days) and melts away within six hours once it is warmer than 1 °C. When it last snowed is remembered on this
 * device. None when the house shows no snow in its weather effects or switched it off here.
 */
export function snowLevel(
  hass: HomeAssistant,
  b: Building,
  weatherId: string | null,
  effects: readonly WeatherEffect[] | null | undefined,
  now = Date.now(),
  store: Pick<Storage, "getItem" | "setItem"> | null = safeStorage(),
): number {
  if (winterOf(b).snow === false || !weatherId || (effects && !effects.includes("snow"))) return 0;
  const state = hass.states[weatherId]?.state ?? "";
  if (SNOWING.has(state)) {
    try {
      store?.setItem(LAST_SNOW, String(now));
    } catch {
      // not remembered: the snow goes when it stops
    }
    return 1;
  }
  let last = 0;
  try {
    last = Number(store?.getItem(LAST_SNOW) ?? 0);
  } catch {
    last = 0;
  }
  if (!last || now - last > 3 * 24 * 3600_000) return 0;
  const t = outsideC(hass, weatherId);
  if (t === null || t <= 1) return 1;
  // a thaw: it melts over six hours from the last snowfall on
  return Math.max(0, 1 - (now - last) / (6 * 3600_000));
}

/** Snow on the roof: the weather's, or all of it on the Christmas days while the house wants a white Christmas. */
export function roofSnowLevel(b: Building, weatherSnow: number, now = new Date()): number {
  const christmas = festiveOn(b) && winterOf(b).christmas_snow !== false && christmasDays(now);
  return Math.max(weatherSnow, christmas ? 1 : 0);
}

function safeStorage(): Storage | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}

export interface LawnSnow {
  floorId: string;
  points: Vec2[];
  y: number;
  color: [number, number, number];
  opacity: number;
}

/** The lawns under snow: a white patch on each flat lawn, a little above its surface (a sloping lawn gets none). */
export function lawnSnow(b: Building, level: number): LawnSnow[] {
  if (level <= 0) return [];
  const out: LawnSnow[] = [];
  for (const floor of b.floors)
    for (const a of floor.outdoor ?? [])
      if (a.type === "lawn" && a.points.length >= 3 && !a.slope) out.push({ floorId: floor.id, points: a.points, y: areaGround(floor, a) + OUTDOOR_TOP[a.type] + 0.025, color: [0.93, 0.96, 1], opacity: 0.78 * level });
  return out;
}
