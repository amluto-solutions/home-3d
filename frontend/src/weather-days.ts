// The forecast of a weather entity, made ready for the page "Weather" (#846): Home Assistant's weather.get_forecasts in all
// its kinds as one list of hours and one list of days, the sentence about the rain, and the shape of the curve. Pure code;
// what an integration does not give is left out, never guessed.

export type ForecastKind = "hourly" | "daily" | "twice_daily";

export interface ForecastEntry {
  datetime: string;
  condition?: string;
  temperature?: number;
  templow?: number;
  precipitation?: number;
  precipitation_probability?: number;
  wind_speed?: number;
  wind_bearing?: number | string;
  is_daytime?: boolean;
}

export interface WeatherDay {
  /** YYYY-MM-DD in the home's time zone. */
  key: string;
  condition?: string;
  high?: number;
  low?: number;
  /** How much falls on the whole day, in the entity's unit. */
  rain?: number;
  /** The chance of it, %. */
  chance?: number;
  /** The hours of that day that are still to come. */
  hours: ForecastEntry[];
}

const HOUR = 3600_000;

/** The entries of a get_forecasts answer for one entity (an answer without the entity or the list gives none). */
export function forecastOf(answer: unknown, entity: string): ForecastEntry[] {
  const list = (answer as { response?: Record<string, { forecast?: unknown }> } | null)?.response?.[entity]?.forecast;
  return Array.isArray(list) ? (list as ForecastEntry[]).filter((e) => e && typeof e.datetime === "string") : [];
}

/** The kinds an entity has, by its supported_features; one that does not say is asked for all. */
export function kindsOf(features: unknown): ForecastKind[] {
  const all: [number, ForecastKind][] = [[2, "hourly"], [1, "daily"], [4, "twice_daily"]];
  return all.filter(([bit]) => typeof features !== "number" || features & bit).map(([, kind]) => kind);
}

/** The calendar day (YYYY-MM-DD) of a moment in a time zone (the browser's when the zone is missing or unknown). */
export function dayOf(ms: number, timeZone?: string): string {
  try {
    return new Date(ms).toLocaleDateString("en-CA", timeZone ? { timeZone } : undefined);
  } catch {
    return new Date(ms).toLocaleDateString("en-CA");
  }
}

/** The day an entry belongs to; a date without a time zone is the home's own. */
const dayKey = (iso: string, timeZone?: string): string => (/(?:Z|[+-]\d\d:?\d\d)$/.test(iso) && iso.length > 12 ? dayOf(Date.parse(iso), timeZone) : iso.slice(0, 10));

/** The hours from now on, the present one first. */
export function hoursAhead(list: readonly ForecastEntry[], now: number, max = 48): ForecastEntry[] {
  return list.filter((e) => Date.parse(e.datetime) > now - HOUR).slice(0, max);
}

const num = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const pick = (list: (number | undefined)[], f: (...v: number[]) => number): number | undefined => {
  const v = list.filter(num);
  return v.length ? f(...v) : undefined;
};
const sum = (...v: number[]): number => v.reduce((a, b) => a + b, 0);

/** The weather of a day made of its hours: what most of them have, by day. */
function mostOf(hours: readonly ForecastEntry[], night: (e: ForecastEntry) => boolean): string | undefined {
  const light = hours.filter((e) => !night(e));
  const count = new Map<string, number>();
  for (const e of light.length ? light : hours) if (e.condition) count.set(e.condition, (count.get(e.condition) ?? 0) + 1);
  return [...count].sort((a, b) => b[1] - a[1])[0]?.[0];
}

/** The days from today on: of the daily list, else of the two halves of a day, else of the hours. */
export function daysAhead(lists: Partial<Record<ForecastKind, readonly ForecastEntry[]>>, now: number, timeZone?: string, night: (e: ForecastEntry) => boolean = () => false): WeatherDay[] {
  const today = dayOf(now, timeZone);
  const byDay = (list: readonly ForecastEntry[] | undefined) => {
    const days = new Map<string, ForecastEntry[]>();
    for (const e of list ?? []) {
      const key = dayKey(e.datetime, timeZone);
      if (key >= today) days.set(key, [...(days.get(key) ?? []), e]);
    }
    return days;
  };
  const hours = byDay(hoursAhead(lists.hourly ?? [], now, Infinity));
  const of = (key: string) => hours.get(key) ?? [];
  let days: WeatherDay[];
  if (lists.daily?.length)
    days = [...byDay(lists.daily)].map(([key, [e]]) => ({ key, condition: e!.condition, high: e!.temperature, low: e!.templow, rain: e!.precipitation, chance: e!.precipitation_probability, hours: of(key) }));
  else if (lists.twice_daily?.length)
    days = [...byDay(lists.twice_daily)].map(([key, list]) => {
      const day = list.find((e) => e.is_daytime !== false);
      const dark = list.find((e) => e.is_daytime === false);
      return {
        key,
        condition: (day ?? dark)!.condition,
        high: day?.temperature,
        low: dark?.temperature ?? day?.templow,
        rain: pick(list.map((e) => e.precipitation), sum),
        chance: pick(list.map((e) => e.precipitation_probability), Math.max),
        hours: of(key),
      };
    });
  // the last hours of a list are no day
  else
    days = [...hours]
      .filter(([key, list]) => key === today || list.length >= 12)
      .map(([key, list]) => ({
        key,
        condition: mostOf(list, night),
        high: pick(list.map((e) => e.temperature), Math.max),
        low: pick(list.map((e) => e.temperature), Math.min),
        rain: pick(list.map((e) => e.precipitation), sum),
        chance: pick(list.map((e) => e.precipitation_probability), Math.max),
        hours: list,
      }));
  return days.sort((a, b) => a.key.localeCompare(b.key));
}

/** The lowest and the highest of all days: every bar stands on this one scale. */
export function daysScale(days: readonly WeatherDay[], now?: number | null): { min: number; max: number } {
  const all = [...days.flatMap((d) => [d.low, d.high]), now ?? undefined];
  const min = pick(all, Math.min) ?? 0;
  const max = pick(all, Math.max) ?? 0;
  return { min, max: max > min ? max : min + 1 };
}

const SNOW = new Set(["snowy", "snowy-rainy", "hail"]);
const WET = new Set([...SNOW, "rainy", "pouring", "lightning-rainy"]);

/** Something falls in this hour: by the amount, else by the chance, else by the word. */
export function isWet(e: ForecastEntry): boolean {
  if (num(e.precipitation)) return e.precipitation >= 0.1;
  if (num(e.precipitation_probability)) return e.precipitation_probability >= 50;
  return WET.has(e.condition ?? "");
}

export type RainNews = { kind: "dry"; hours: number } | { kind: "from" | "until"; at: number; snow: boolean };

/** What one wants to know first: when it begins to rain, when it stops, or that it stays dry. */
export function rainNews(list: readonly ForecastEntry[], max = 24): RainNews | null {
  const hours = list.slice(0, max);
  if (hours.length < 2) return null;
  const wet = hours.map(isWet);
  const now = wet[0]!;
  const turn = wet.findIndex((w) => w !== now);
  if (turn < 0) return now ? null : { kind: "dry", hours: hours.length };
  const first = hours[now ? 0 : turn]!;
  return { kind: now ? "until" : "from", at: Date.parse(hours[turn]!.datetime), snow: SNOW.has(first.condition ?? "") };
}

const POINTS = ["n", "ne", "e", "se", "s", "sw", "w", "nw"] as const;
const SIXTEEN = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"];

/** Where the wind comes from, in degrees; some integrations give the letters. */
export function bearingOf(v: unknown): number | null {
  if (num(v)) return ((v % 360) + 360) % 360;
  const at = typeof v === "string" ? SIXTEEN.indexOf(v.trim().toUpperCase()) : -1;
  return at < 0 ? null : at * 22.5;
}
export const compassPoint = (deg: number): (typeof POINTS)[number] => POINTS[Math.round(deg / 45) % 8]!;

/** Low, moderate, high, very high, extreme (the World Health Organization's steps). */
export const uvStep = (v: number): 1 | 2 | 3 | 4 | 5 => (v < 2.5 ? 1 : v < 5.5 ? 2 : v < 7.5 ? 3 : v < 10.5 ? 4 : 5);

/**
 * A soft line through points one step apart that never goes higher or lower than its points (monotone cubic): x in steps
 * from half a step on, y as given.
 */
export function curvePath(y: readonly number[]): string {
  const n = y.length;
  if (!n) return "";
  const d = y.slice(1).map((v, i) => v - y[i]!);
  const m = y.map((_, i) => {
    const [a, b] = [d[i - 1], d[i]];
    if (a === undefined || b === undefined) return a ?? b ?? 0;
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
  });
  const r = (v: number) => Math.round(v * 100) / 100;
  let s = `M0.5 ${r(y[0]!)}`;
  for (let i = 1; i < n; i++) s += `C${r(i - 0.5 + 1 / 3)} ${r(y[i - 1]! + m[i - 1]! / 3)} ${r(i + 0.5 - 1 / 3)} ${r(y[i]! - m[i]! / 3)} ${i + 0.5} ${r(y[i]!)}`;
  return s;
}
