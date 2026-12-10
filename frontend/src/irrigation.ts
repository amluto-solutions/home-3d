// Irrigation zones on the lawn and beds (#636): the rules, without drawing. A zone covers an outdoor area (a lawn, a bed)
// or an outline of its own, and is linked to the valve or switch that waters it (Rachio, OpenSprinkler, Hunter Hydrawise,
// an ESPHome sprinkler controller, any valve.* or switch.*). Optional: a soil moisture sensor (dry and wet by thresholds)
// and a "next run" sensor. Imported by the irrigation chunk (drawing and list) and by the editor's form; the 3D view
// only asks `hasIrrigation`.

import { outdoorGround, outdoorTopAt, pointInPolygon, polygonArea, type Building, type Floor, type Furniture, type IrrigationSettings, type IrrigationZone, type OutdoorArea, type Vec2 } from "./model.ts";
import type { HassEntity, HomeAssistant } from "./types.ts";

/** Soil moisture (%) below which a zone shows dry, and above which it shows wet, unless set otherwise. */
export const DRY_DEFAULT = 25;
export const WET_DEFAULT = 60;
/** The longest run the list offers (minutes), as Hunter Hydrawise allows. */
export const MAX_RUN_MINUTES = 1440;

/** Whether a plan has any irrigation zone (the 3D view loads the chunk only then). */
export function hasIrrigation(b: Building | null | undefined): boolean {
  return !!b?.settings.irrigation?.zones?.length;
}

// ---- geometry ----

/** A zone's outline on the plan, its floor and the outdoor area it covers (if any). Null: nothing to draw. */
export interface ZoneShape {
  floor: Floor;
  points: Vec2[];
  area: OutdoorArea | null;
}

export function zoneShape(b: Building, zone: IrrigationZone): ZoneShape | null {
  const floor = b.floors.find((f) => f.id === zone.floor_id);
  if (!floor) return null;
  const area = zone.area ? ((floor.outdoor ?? []).find((a) => a.id === zone.area) ?? null) : null;
  const own = zone.points && zone.points.length >= 3 ? zone.points : null;
  const points = own ?? (area && area.points.length >= 3 ? area.points : null);
  if (!points || Math.abs(polygonArea(points)) < 0.01) return null;
  return { floor, points, area };
}

/** The outdoor areas a zone can cover: lawns, beds and wild patches (the others are not watered). */
export const WATERED_TYPES: readonly string[] = ["lawn", "bed", "wild"];

export function wateredAreas(floor: Floor): OutdoorArea[] {
  return (floor.outdoor ?? []).filter((a) => WATERED_TYPES.includes(a.type) && a.points.length >= 3);
}

/** The middle of an outline (the mean of its corners). */
export function middle(points: readonly Vec2[]): Vec2 {
  let x = 0;
  let z = 0;
  for (const p of points) {
    x += p[0];
    z += p[1];
  }
  return [x / points.length, z / points.length];
}

/**
 * The surface height (m, floor coordinates) of a zone at a point: the top of its area (a raised bed, a sloping lawn), or
 * the ground or the area there for an own outline. A corner on an area's edge is nudged a little inwards first.
 */
export function surfaceAt(shape: ZoneShape, x: number, z: number): number {
  if (shape.area) return outdoorTopAt(shape.floor, shape.area, x, z);
  const m = middle(shape.points);
  return outdoorGround(shape.floor, x + (m[0] - x) * 0.02, z + (m[1] - z) * 0.02);
}

/** A sprinkler head of the plan: where it stands, how it throws water and how far. */
export interface Head {
  id: string;
  x: number;
  z: number;
  /** Degrees, as the item's rotation (the oscillating bar's spray runs across it). */
  rotation: number;
  kind: "rotor" | "oscillating";
  /** How far the water lands (m). */
  reach: number;
}

/** Pack items that are sprinklers (amluto.outdoor's pop-up and oscillating sprinklers, and own ones named so). */
export const isSprinkler = (f: Furniture): boolean => /sprinkler/i.test(f.type);

/**
 * The sprinkler heads that belong to a zone: linked to its valve (the item's water slot or entity), or standing inside
 * its outline. The reach is that of the kind, at most as far as the outline goes from the head (so arcs stay on the lawn).
 */
export function zoneHeads(shape: ZoneShape, zone: IrrigationZone): Head[] {
  const out: Head[] = [];
  for (const f of shape.floor.furniture) {
    if (!isSprinkler(f)) continue;
    const linked = f.binds?.water === zone.entity || f.entity === zone.entity;
    const others = !!f.binds?.water && f.binds.water !== zone.entity;
    if (!linked && (others || !pointInPolygon([f.x, f.z], shape.points))) continue;
    const kind = /oscillat/i.test(f.type) ? "oscillating" : "rotor";
    const far = farthest(shape.points, f.x, f.z);
    out.push({ id: f.id, x: f.x, z: f.z, rotation: f.rotation ?? 0, kind, reach: Math.max(0.8, Math.min(kind === "rotor" ? 4.5 : 3.5, far)) });
  }
  return out;
}

/** The distance from a point to the farthest corner of an outline. */
function farthest(points: readonly Vec2[], x: number, z: number): number {
  let d = 0;
  for (const p of points) d = Math.max(d, Math.hypot(p[0] - x, p[1] - z));
  return d;
}

/** A small seeded random source (the same zone gets the same spray points each time). */
export function seeded(seed: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  let s = h >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return ((s >>> 0) % 1_000_000) / 1_000_000;
  };
}

/** `n` points inside an outline, spread at random but the same for the same seed (the soft spray without sprinklers). */
export function sprayPoints(points: readonly Vec2[], n: number, seed: string): Vec2[] {
  const rnd = seeded(seed);
  let [x0, z0, x1, z1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const p of points) {
    x0 = Math.min(x0, p[0]);
    z0 = Math.min(z0, p[1]);
    x1 = Math.max(x1, p[0]);
    z1 = Math.max(z1, p[1]);
  }
  const out: Vec2[] = [];
  for (let tries = 0; out.length < n && tries < n * 40; tries++) {
    const p: Vec2 = [x0 + rnd() * (x1 - x0), z0 + rnd() * (z1 - z0)];
    if (pointInPolygon(p, points)) out.push(p);
  }
  return out;
}

/** How many spray drops an outline gets: by its size, between 30 and 260. */
export const sprayCount = (points: readonly Vec2[]): number => Math.round(Math.max(30, Math.min(260, Math.abs(polygonArea(points)) * 5)));

/** Gravity (m/s²): the water's arcs are true throws. */
export const G = 9.81;

/** The speed (m/s) a jet leaves the nozzle with to land `reach` m away when thrown at `elevDeg` above level ground. */
export function launchSpeed(reach: number, elevDeg: number): number {
  const s2 = Math.sin((2 * elevDeg * Math.PI) / 180);
  return Math.sqrt((Math.max(0, reach) * G) / Math.max(0.05, Math.abs(s2)));
}

/** How long (s) a drop thrown at speed v and `elevDeg` from h0 m above the ground flies before it lands. */
export function flightTime(v: number, elevDeg: number, h0: number): number {
  const vy = v * Math.sin((elevDeg * Math.PI) / 180);
  return (vy + Math.sqrt(vy * vy + 2 * G * Math.max(0, h0))) / G;
}

/** Where a drop is `t` s after it left the nozzle: [distance along the ground, height], gravity's parabola. */
export function ballistic(v: number, elevDeg: number, h0: number, t: number): [number, number] {
  const e = (elevDeg * Math.PI) / 180;
  return [v * Math.cos(e) * t, h0 + v * Math.sin(e) * t - 0.5 * G * t * t];
}

/**
 * A mist drop falling from rest with air drag: it speeds up to its terminal speed `vt` (m/s) over about `tau` s. The
 * distance fallen after `t` s (the soft spray over a zone without sprinklers).
 */
export function dragFall(vt: number, tau: number, t: number): number {
  return vt * (t - tau * (1 - Math.exp(-t / tau)));
}

/** Ease in and out (the smoothstep), for sweeps and fades. */
export const smooth = (t: number): number => {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
};

// ---- state ----

export type Watering = "on" | "off" | "unknown";

/** Whether a valve or switch waters now: on, open or opening; closing and off do not; unavailable is not known. */
export function wateringOf(s: HassEntity | undefined): Watering {
  if (!s || s.state === "unavailable" || s.state === "unknown") return "unknown";
  return s.state === "on" || s.state === "open" || s.state === "opening" ? "on" : "off";
}

export type Band = "dry" | "ok" | "wet";

/** The thresholds of a zone: its own, else the plan's, else the defaults; dry always below wet. */
export function thresholds(settings: IrrigationSettings | null | undefined, zone: IrrigationZone): { dry: number; wet: number } {
  let dry = zone.dry ?? settings?.dry ?? DRY_DEFAULT;
  let wet = zone.wet ?? settings?.wet ?? WET_DEFAULT;
  if (dry > wet) [dry, wet] = [wet, dry];
  return { dry, wet };
}

/** A moisture value against the thresholds: below dry is dry, above wet is wet, else ok. */
export function bandOf(value: number, t: { dry: number; wet: number }): Band {
  return value < t.dry ? "dry" : value > t.wet ? "wet" : "ok";
}

/**
 * The zone's soil moisture: a number sensor (%) by the thresholds, or a moisture binary sensor (on = wet, off = dry).
 * Null: no sensor, or it has no reading.
 */
export function moistureOf(hass: HomeAssistant, settings: IrrigationSettings | null | undefined, zone: IrrigationZone): { value: number | null; band: Band } | null {
  const id = zone.moisture;
  const s = id ? hass.states[id] : undefined;
  if (!id || !s) return null;
  if (id.startsWith("binary_sensor.")) return s.state === "on" ? { value: null, band: "wet" } : s.state === "off" ? { value: null, band: "dry" } : null;
  const v = Number.parseFloat(s.state);
  if (!Number.isFinite(v)) return null;
  return { value: v, band: bandOf(v, thresholds(settings, zone)) };
}

/** What a zone shows: watering (water arcs), or dry, ok or wet by its moisture, or idle (no sensor), or not known. */
export type ZoneLook = "watering" | Band | "idle" | "unknown";

export function zoneLook(watering: Watering, moisture: { band: Band } | null): ZoneLook {
  if (watering === "on") return "watering";
  if (moisture) return moisture.band;
  return watering === "unknown" ? "unknown" : "idle";
}

type RGB = [number, number, number];

/** The tint of each look and how strongly it fills the zone (the outline is a little stronger). */
export const LOOK_TINT: Record<ZoneLook, { rgb: RGB; fill: number; edge: number }> = {
  watering: { rgb: [0.3, 0.68, 1], fill: 0.3, edge: 0.85 },
  wet: { rgb: [0.25, 0.55, 0.95], fill: 0.24, edge: 0.6 },
  ok: { rgb: [0.4, 0.85, 0.45], fill: 0.12, edge: 0.45 },
  dry: { rgb: [0.95, 0.62, 0.2], fill: 0.26, edge: 0.7 },
  idle: { rgb: [0.45, 0.75, 0.95], fill: 0.05, edge: 0.35 },
  unknown: { rgb: [0.6, 0.62, 0.66], fill: 0.04, edge: 0.25 },
};

// ---- control ----

const domainOf = (id: string) => id.split(".")[0];

/** Another entity of the same device in one of `domains` (a Hydrawise zone's valve beside its watering sensor). */
export function sibling(hass: HomeAssistant, id: string, domains: readonly string[], test: (e: string) => boolean = () => true): string | null {
  const dev = hass.entities?.[id]?.device_id;
  if (!dev) return null;
  for (const e of Object.values(hass.entities ?? {})) if (e.device_id === dev && e.entity_id !== id && domains.includes(domainOf(e.entity_id)) && hass.states[e.entity_id] && test(e.entity_id)) return e.entity_id;
  return null;
}

/** The entity that is switched: the zone's valve or switch; for a sensor that only reports, its device's valve or switch. */
export function controlOf(hass: HomeAssistant, zone: IrrigationZone): string | null {
  const d = domainOf(zone.entity);
  if (d === "valve" || d === "switch" || d === "input_boolean") return zone.entity;
  return sibling(hass, zone.entity, ["valve", "switch"]);
}

export interface ServiceCall {
  domain: string;
  service: string;
  data: Record<string, unknown>;
}

/**
 * A run for a set time, where the integration documents a service for it: Rachio's `rachio.start_watering` (its zone
 * switch, duration in minutes) and Hunter Hydrawise's `hydrawise.start_watering` (the zone's watering binary sensor,
 * duration in minutes). Null: the zone runs until stopped (plain on and off).
 */
export function timedRun(hass: HomeAssistant, zone: IrrigationZone, minutes: number): ServiceCall | null {
  const m = Math.round(minutes);
  if (!(m >= 1 && m <= MAX_RUN_MINUTES)) return null;
  const control = controlOf(hass, zone);
  const platform = (id: string | null) => (id ? (hass.entities?.[id]?.platform ?? null) : null);
  if (control && platform(control) === "rachio" && domainOf(control) === "switch") return { domain: "rachio", service: "start_watering", data: { entity_id: control, duration: m } };
  if (platform(zone.entity) === "hydrawise" || platform(control) === "hydrawise") {
    const running = (id: string) => hass.states[id]?.attributes.device_class === "running";
    const sensor = domainOf(zone.entity) === "binary_sensor" ? zone.entity : sibling(hass, zone.entity, ["binary_sensor"], running);
    if (sensor) return { domain: "hydrawise", service: "start_watering", data: { entity_id: sensor, duration: m } };
  }
  return null;
}

/** Whether the zone can run for a set time (see timedRun). */
export const runsTimed = (hass: HomeAssistant, zone: IrrigationZone): boolean => !!timedRun(hass, zone, 10);

/** Start watering: for a set time where supported and asked, else the valve opened or the switch turned on. */
export function startCall(hass: HomeAssistant, zone: IrrigationZone, minutes?: number | null): ServiceCall | null {
  const timed = minutes ? timedRun(hass, zone, minutes) : null;
  if (timed) return timed;
  const c = controlOf(hass, zone);
  if (!c) return null;
  return domainOf(c) === "valve" ? { domain: "valve", service: "open_valve", data: { entity_id: c } } : { domain: domainOf(c), service: "turn_on", data: { entity_id: c } };
}

/** Stop watering: the valve closed or the switch turned off. */
export function stopCall(hass: HomeAssistant, zone: IrrigationZone): ServiceCall | null {
  const c = controlOf(hass, zone);
  if (!c) return null;
  return domainOf(c) === "valve" ? { domain: "valve", service: "close_valve", data: { entity_id: c } } : { domain: domainOf(c), service: "turn_off", data: { entity_id: c } };
}

// ---- last and next run ----

/** Attributes controllers use for the next and the last run. */
export const NEXT_KEYS = ["next_run", "next_cycle", "next_start", "next_run_time", "next_watering", "next_scheduled_run"];
export const LAST_KEYS = ["last_run", "last_watered", "last_watering", "last_cycle", "last_run_time"];

/** A time from a state or attribute: an ISO date, or seconds (or milliseconds) since 1970. Null: not a time. */
export function timeOf(v: unknown): number | null {
  if (typeof v === "number" && Number.isFinite(v) && v > 1e9) return v > 1e12 ? v : v * 1000;
  if (typeof v !== "string" || !v || v === "unknown" || v === "unavailable") return null;
  if (/^\d{9,13}(\.\d+)?$/.test(v)) return timeOf(Number(v));
  if (!/\d{4}-\d{2}-\d{2}/.test(v)) return null;
  const t = Date.parse(v);
  return Number.isFinite(t) ? t : null;
}

const fromAttributes = (s: HassEntity | undefined, keys: readonly string[]): number | null => {
  for (const k of keys) {
    const t = timeOf(s?.attributes[k]);
    if (t !== null) return t;
  }
  return null;
};

/**
 * When the zone runs next: its "next run" entity (a timestamp sensor, or an entity with a next-run attribute), else the
 * valve's own attributes, else a "next cycle" sensor of the valve's device (Hunter Hydrawise). Only a time to come (a
 * minute's grace) counts.
 */
export function nextRun(hass: HomeAssistant, zone: IrrigationZone, now: number): number | null {
  const ok = (t: number | null) => (t !== null && t >= now - 60_000 ? t : null);
  if (zone.next_run) {
    const s = hass.states[zone.next_run];
    return ok(timeOf(s?.state) ?? fromAttributes(s, NEXT_KEYS));
  }
  const own = ok(fromAttributes(hass.states[zone.entity], NEXT_KEYS));
  if (own !== null) return own;
  const sensor = sibling(hass, zone.entity, ["sensor"], (id) => /next_(cycle|run)/.test(id));
  return sensor ? ok(timeOf(hass.states[sensor]?.state)) : null;
}

/** The last run: from the controller's attribute, else the moment the valve last closed. While watering: since when. */
export function lastRun(hass: HomeAssistant, zone: IrrigationZone): { at: number; running: boolean } | null {
  const s = hass.states[zone.entity];
  if (!s) return null;
  const changed = timeOf(s.last_changed);
  if (wateringOf(s) === "on") return changed !== null ? { at: changed, running: true } : null;
  const attr = fromAttributes(s, LAST_KEYS);
  if (attr !== null) return { at: attr, running: false };
  return wateringOf(s) === "off" && changed !== null ? { at: changed, running: false } : null;
}

/** Valves and switches a zone can be linked to (the editor's list): valves first, then switches and input booleans. */
export function valveCandidates(hass: HomeAssistant): string[] {
  const ids = Object.keys(hass.states).filter((id) => /^(valve|switch|input_boolean)\./.test(id));
  const rank = (id: string) => (id.startsWith("valve.") ? 0 : /sprinkl|irrigat|zone|water|lawn|garden|valve|station|rachio|hydrawise|opensprinkler/i.test(id) ? 1 : 2);
  return ids.sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));
}

/** Moisture sensors (the editor's list): moisture by device class or name. */
export function moistureCandidates(hass: HomeAssistant): string[] {
  return Object.values(hass.states)
    .filter((s) => /^(sensor|binary_sensor)\./.test(s.entity_id) && (s.attributes.device_class === "moisture" || /moisture|soil/i.test(s.entity_id)))
    .map((s) => s.entity_id)
    .sort();
}

/** An outline as typed ("1 2; 4 2; 4 5" or one corner per line), rounded to mm; null with fewer than three corners. */
export function parseOutline(text: string): Vec2[] | null {
  const out: Vec2[] = [];
  for (const part of text.split(/[;\n]+/)) {
    const v = part
      .trim()
      .split(/[\s,]+/)
      .filter(Boolean)
      .map(Number);
    if (!v.length) continue;
    if (v.length !== 2 || !v.every(Number.isFinite)) return null;
    out.push([Math.round(v[0] * 1000) / 1000, Math.round(v[1] * 1000) / 1000]);
  }
  return out.length >= 3 && out.length <= 64 && Math.abs(polygonArea(out)) >= 0.01 ? out : null;
}

/** An outline as the field shows it. */
export const outlineText = (points: readonly Vec2[] | null | undefined): string => (points ?? []).map((p) => `${p[0]} ${p[1]}`).join("; ");
