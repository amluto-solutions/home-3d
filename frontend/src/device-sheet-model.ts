// What a device's sheet decides (#809), without a page: which kind of sheet an entity gets, a lamp's six colours, the
// three temperatures of a heating, a printer's buttons, and what the last 24 hours look like. The element that draws
// it is components/device-sheet.ts.

import { domainOf, kindOf, type DeviceKind } from "./devices.ts";
import { lightControls } from "./device-popup-model.ts";
import { outdoorZones, type Building, type Furniture } from "./model.ts";
import type { HassEntity, HomeAssistant } from "./types.ts";

export type SheetKind = "light" | "climate" | "cover" | "media" | "vacuum" | "camera" | "lock" | "switch" | "fan" | "humidifier" | "sensor" | "button" | "select" | "number" | "printer" | "car" | "other";

export function sheetKind(id: string, more: { car?: unknown; printer?: unknown } = {}): SheetKind {
  if (more.car) return "car";
  if (more.printer) return "printer";
  const domain = domainOf(id);
  switch (domain) {
    case "light":
    case "climate":
    case "cover":
    case "camera":
    case "lock":
    case "fan":
    case "humidifier":
      return domain;
    case "water_heater":
      return "climate";
    case "media_player":
      return "media";
    case "vacuum":
    case "lawn_mower":
      return "vacuum";
    case "switch":
    case "input_boolean":
    case "valve":
    case "siren":
    case "remote":
      return "switch";
    case "button":
    case "input_button":
    case "scene":
    case "script":
      return "button";
    case "select":
    case "input_select":
      return "select";
    case "number":
    case "input_number":
      return "number";
    case "sensor":
    case "binary_sensor":
      return "sensor";
    default:
      return kindOf(id) === "sensor" ? "sensor" : "other";
  }
}

/** What the plan says about a device: the owner's name for it, its room's name, the item it stands for. */
export function planOf(b: Building, id: string, at: { floorId: string; roomId: string | null } | null, items?: ReadonlyMap<string, string>): { own: string | null; room: string | null; item: Furniture | null } {
  let own: string | null = null;
  let item: Furniture | null = null;
  for (const f of b.floors) {
    own ??= f.placements.find((p) => p.entity_id === id)?.name || null;
    item ??= f.furniture.find((x) => x.entity === id || items?.get(x.id) === id) ?? null;
  }
  const floor = b.floors.find((f) => f.id === at?.floorId);
  const room = floor && at?.roomId ? ([...floor.rooms, ...outdoorZones(floor)].find((r) => r.id === at.roomId)?.name ?? null) : null;
  return { own: own ?? (item?.name || null), room: room || null, item };
}

/** The symbol of a device: what a sensor measures, a speaker's sound; the kind's own for the rest. */
export function symbolOf(st: HassEntity): DeviceKind {
  const c = String(st.attributes.device_class ?? "");
  const kind = kindOf(st.entity_id) ?? "sensor";
  if (kind === "media") return c === "tv" ? "media" : "siren";
  if (kind !== "sensor") return kind;
  return ({ temperature: "climate", humidity: "humidifier", moisture: "humidifier", power: "event", energy: "event", voltage: "event", current: "event", illuminance: "light", carbon_dioxide: "air", pm25: "air", aqi: "air" } as Record<string, DeviceKind>)[c] ?? "sensor";
}

// --- lamps ---

export interface Swatch {
  key: "amber" | "soft" | "white" | "cool" | "blue" | "red" | "day";
  css: string;
  data: Record<string, unknown>;
}

const WHITES: [Swatch["key"], number, [number, number, number]][] = [
  ["amber", 2200, [255, 177, 74]],
  ["soft", 2700, [255, 214, 160]],
  ["white", 4000, [255, 243, 224]],
  ["cool", 5000, [240, 246, 255]],
  ["day", 6500, [205, 224, 255]],
];

/** A lamp's colours in one row: three whites, blue and red for a coloured one (the wheel for the rest stands beside them), up to five whites for a white one. */
export function swatches(st: HassEntity): Swatch[] {
  const c = lightControls(st);
  const css = (rgb: readonly number[]) => `rgb(${rgb.join(",")})`;
  const range = c.temp;
  const white = ([key, k, rgb]: (typeof WHITES)[number]): Swatch => ({ key, css: css(rgb), data: range ? { color_temp_kelvin: Math.min(range.max, Math.max(range.min, k)) } : { rgb_color: rgb } });
  if (c.color) return [...WHITES.slice(0, 3).map(white), { key: "blue", css: "rgb(91,140,255)", data: { rgb_color: [60, 110, 255] } }, { key: "red", css: "rgb(255,77,106)", data: { rgb_color: [255, 50, 80] } }];
  if (!range) return [];
  // two whites that this lamp makes alike are one
  const seen = new Set<unknown>();
  return WHITES.map(white).filter((s) => !seen.has(s.data.color_temp_kelvin) && seen.add(s.data.color_temp_kelvin));
}

/** The colour a lit lamp shows now, when it is one of them. */
export function shownSwatch(st: HassEntity, list: readonly Swatch[]): Swatch | null {
  if (st.state !== "on") return null;
  const a = st.attributes;
  if (a.color_mode === "color_temp" && typeof a.color_temp_kelvin === "number") {
    const k = a.color_temp_kelvin;
    const near = list.filter((s) => typeof s.data.color_temp_kelvin === "number").sort((x, y) => Math.abs((x.data.color_temp_kelvin as number) - k) - Math.abs((y.data.color_temp_kelvin as number) - k))[0];
    return near && Math.abs((near.data.color_temp_kelvin as number) - k) <= k * 0.1 ? near : null;
  }
  const rgb = a.rgb_color;
  if (!Array.isArray(rgb)) return null;
  const far = (s: Swatch) => (Array.isArray(s.data.rgb_color) ? Math.hypot(...(s.data.rgb_color as number[]).map((v, i) => v - Number(rgb[i]))) : Infinity);
  const near = [...list].sort((x, y) => far(x) - far(y))[0];
  return near && far(near) < 50 ? near : null;
}

// --- heating ---

export interface Heat {
  on: boolean;
  target: number | null;
  /** The span of a heating that also cools. */
  low: number | null;
  high: number | null;
  now: number | null;
  min: number;
  max: number;
  step: number;
  /** heating, cooling … as Home Assistant says it. */
  action: string;
  presets: string[];
  preset: string | null;
  /** The three fixed temperatures where the device has no programmes of its own. */
  fixed: { key: "night" | "day" | "warm"; value: number }[];
  /** The mode that turns it on again; null: it cannot be turned off here. */
  mode: string | null;
  cools: boolean;
}

/** The programmes that Home Assistant names itself. What a device calls its own time tables ("Kitchen 1") says nothing here; they are under "All settings". */
const PROGRAMME = /^(eco|away|boost|comfort|home|sleep|activity|night|day|frost|anti_?frost|frost_protection|economy|high_demand|performance|electric|gas|heat_pump)$/i;

const HEATS = ["heat", "auto", "heat_cool", "cool", "dry", "fan_only"];

export function heatOf(st: HassEntity, unit: string): Heat {
  const a = st.attributes;
  const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);
  const f = unit === "°F";
  const water = domainOf(st.entity_id) === "water_heater";
  const min = num(a.min_temp) ?? (f ? 45 : 7);
  const max = num(a.max_temp) ?? (f ? 95 : 35);
  const all = Array.isArray(a.preset_modes) ? (a.preset_modes as unknown[]).filter((p): p is string => typeof p === "string" && PROGRAMME.test(p)) : [];
  const preset = typeof a.preset_mode === "string" && all.includes(a.preset_mode) ? a.preset_mode : null;
  // the one in use is always among the three
  const presets = preset && all.indexOf(preset) > 2 ? [...all.slice(0, 2), preset] : all.slice(0, 3);
  const modes = Array.isArray(a.hvac_modes) ? (a.hvac_modes as string[]) : [];
  const fixed = (f ? [["night", 63], ["day", 68], ["warm", 72]] : [["night", 17], ["day", 20], ["warm", 22]]) as [Heat["fixed"][number]["key"], number][];
  const canOff = water ? !!((a.supported_features as number) & 8) : modes.includes("off");
  const target = num(a.temperature);
  return {
    on: st.state !== "off",
    target,
    low: target === null ? num(a.target_temp_low) : null,
    high: target === null ? num(a.target_temp_high) : null,
    now: num(a.current_temperature),
    min,
    max,
    step: num(a.target_temp_step) ?? (f ? 1 : 0.5),
    action: typeof a.hvac_action === "string" ? a.hvac_action : "",
    presets,
    preset,
    fixed: presets.length || water || target === null ? [] : fixed.filter(([, v]) => v >= min && v <= max).map(([key, value]) => ({ key, value })),
    mode: canOff ? (water ? "on" : (HEATS.find((m) => modes.includes(m)) ?? null)) : null,
    cools: !water && modes.includes("cool") && !modes.includes("heat"),
  };
}

/** One step warmer or colder, inside what the device allows and without crumbs (20.0, not 20.000001). */
export function heatStep(value: number, by: number, h: Pick<Heat, "min" | "max" | "step">): number {
  const v = Math.round((value + by * h.step) / h.step) * h.step;
  return Number(Math.min(h.max, Math.max(h.min, v)).toFixed(2));
}

// --- printers ---

/** The buttons of a printer's own device: pause, resume, stop. */
export function printerButtons(hass: HomeAssistant, linked: string | null): { pause: string | null; resume: string | null; stop: string | null } {
  const device = linked ? hass.entities?.[linked]?.device_id : null;
  const out = { pause: null, resume: null, stop: null } as { pause: string | null; resume: string | null; stop: string | null };
  if (!device) return out;
  for (const e of Object.values(hass.entities ?? {})) {
    if (e.device_id !== device || !e.entity_id.startsWith("button.")) continue;
    // a button that nobody pressed yet says "unknown": it works
    if ((hass.states[e.entity_id]?.state ?? "unavailable") === "unavailable") continue;
    const word = `${e.translation_key ?? ""} ${e.entity_id}`;
    for (const k of ["pause", "resume", "stop"] as const) if (!out[k] && new RegExp(`(^|[ ._])${k}`).test(word)) out[k] = e.entity_id;
  }
  return out;
}

// --- the last 24 hours ---

export interface HistoryRow {
  s?: string;
  a?: Record<string, unknown>;
  lu?: number;
  lc?: number;
}

export const HOURS_MS = 24 * 3600_000;

export type Hours =
  /** A curve: one value per slot, null where nothing was known. */
  | { type: "line"; values: (number | null)[]; low: number; high: number }
  /** On and off: the spans it was on (share of the 24 hours), and how long in all. */
  | { type: "spans"; spans: [number, number][]; ms: number };

/** Words that mean "on" for a device that is on or off, open or shut, at work or not. */
const ON = /^(on|open|opening|closing|unlocked|unlocking|playing|cleaning|mowing|returning|home|detected|heat|heating|cool|cooling|printing|running)$/;
const SLOTS = 96;

/** What the rows of one entity look like over the 24 hours up to `now`; null when there is nothing to draw. */
export function hoursOf(id: string, rows: readonly HistoryRow[], now: number): Hours | null {
  const from = now - HOURS_MS;
  const heat = /^(climate|water_heater)\./.test(id);
  const points = rows
    .map((r) => ({ t: (r.lu ?? r.lc ?? 0) * 1000, s: heat ? String(r.a?.current_temperature ?? "") : String(r.s ?? "") }))
    .filter((p) => p.t > 0)
    .sort((a, b) => a.t - b.t);
  if (!points.length) return null;
  const known = points.filter((p) => p.s !== "" && p.s !== "unavailable" && p.s !== "unknown");
  if (!known.length) return null;
  const numbers = known.every((p) => Number.isFinite(Number(p.s)));
  if (numbers) {
    const values: (number | null)[] = [];
    let i = 0;
    let last: number | null = null;
    for (let slot = 0; slot < SLOTS; slot++) {
      const end = from + ((slot + 1) / SLOTS) * HOURS_MS;
      let sum = 0;
      let n = 0;
      for (; i < points.length && points[i].t <= end; i++) {
        const p = points[i];
        last = p.s === "" || p.s === "unavailable" || p.s === "unknown" ? null : Number(p.s);
        if (last !== null && p.t > from) (sum += last), n++;
      }
      values.push(n ? sum / n : last);
    }
    const real = known.map((p) => Number(p.s));
    return { type: "line", values, low: Math.min(...real), high: Math.max(...real) };
  }
  const spans: [number, number][] = [];
  let ms = 0;
  points.forEach((p, k) => {
    if (!ON.test(p.s)) return;
    const a = Math.max(from, p.t);
    const b = Math.min(now, points[k + 1]?.t ?? now);
    if (b <= a) return;
    ms += b - a;
    const span: [number, number] = [(a - from) / HOURS_MS, (b - from) / HOURS_MS];
    const before = spans[spans.length - 1];
    if (before && span[0] - before[1] < 1e-6) before[1] = span[1];
    else spans.push(span);
  });
  return { type: "spans", spans, ms };
}

/** The rows of the last 24 hours from Home Assistant. */
export async function loadHours(hass: HomeAssistant, id: string, now = Date.now()): Promise<Hours | null> {
  const heat = /^(climate|water_heater)\./.test(id);
  const rows = await hass.callWS<Record<string, HistoryRow[]> | null>({
    type: "history/history_during_period",
    start_time: new Date(now - HOURS_MS).toISOString(),
    entity_ids: [id],
    minimal_response: !heat,
    no_attributes: !heat,
    significant_changes_only: false,
  });
  return hoursOf(id, rows?.[id] ?? [], now);
}

/** The curve as an SVG path in a box of `w` x `h`, with a gap where nothing was known. A value that never moved runs through the middle. */
export function linePath(h: Extract<Hours, { type: "line" }>, w: number, height: number): string {
  const seen = h.values.filter((v): v is number => v !== null);
  if (!seen.length) return "";
  const low = Math.min(...seen);
  const span = Math.max(...seen) - low;
  let d = "";
  let pen = false;
  h.values.forEach((v, i) => {
    if (v === null) return void (pen = false);
    const x = ((i + 0.5) / h.values.length) * w;
    const y = span ? height - ((v - low) / span) * height : height / 2;
    d += `${pen ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`;
    pen = true;
  });
  return d;
}
