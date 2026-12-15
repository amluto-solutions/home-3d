// A printer's filament units (#657): the AMS units and the external spool of a 3D printer, with what each slot holds –
// whether a reel is there, its colours, type, name, how much is left. Bambu Lab's integration (ha-bambulab) makes one
// Home Assistant device per unit, joined to the printer's by `via_device_id`; the slots are found by that tie and by
// what their sensors report, never by an entity's name, so renamed entities work. An AMS model placed on its own links
// to any entity of its unit. Part of the printers' lazy chunk (printer-live.ts); reads only.
// A reel without a Bambu tag has no amount: the integration says -1 (with `remain_enabled` true all the same), so it is
// unknown, never 0 %. The reels' tag ids are never read.

import { isUnavailable } from "./devices.ts";
import type { HassEntity, HomeAssistant } from "./types.ts";

export interface AmsSlot {
  id: string;
  /** Its number on the unit (1 …). */
  number: number;
  /** "offline": the printer is away, so nobody knows what is in it. */
  state: "loaded" | "empty" | "offline";
  /** "#rrggbb", one or (a multi-colour filament) several; empty when the printer does not know. */
  colors: string[];
  type: string;
  name: string;
  colorName: string;
  /** Per cent left; null when unknown. */
  remain: number | null;
  grams: number | null;
  /** The slot the printer prints from. */
  active: boolean;
  /** Its filament is in the extruder. */
  loaded: boolean;
  nozzle: [number, number] | null;
  dry: { temp: number; hours: number } | null;
  k: number | null;
  diameter: number | null;
}

export interface AmsUnit {
  device: string;
  /** The external spool holder, no AMS. */
  external: boolean;
  /** 1 … among the printer's AMS units. */
  number: number;
  model: string;
  slots: AmsSlot[];
  humidity: string | null;
  /** Bambu's own scale, 1 (dry) to 5 (wet), for units that report no per cent. */
  humidityIndex: string | null;
  temperature: string | null;
  drying: string | null;
  dryingLeft: string | null;
}

/** The key in the printer item's `binds` that leaves its filament units out: "off". */
export const PRINTER_AMS_BIND = "print_ams";

/** A reel whose colour the printer does not know. */
const NEUTRAL = "#b9bdc2";

const num = (v: unknown): number | null => {
  if (v === null || v === undefined || v === "" || typeof v === "boolean") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};
/** A positive number: the integration reports 0 for "not known". */
const pos = (v: unknown): number | null => {
  const n = num(v);
  return n !== null && n > 0 ? n : null;
};
const word = (v: unknown): string => {
  const s = typeof v === "string" ? v.trim() : "";
  return /^(none|null|empty|unknown|unavailable|-)$/i.test(s) ? "" : s;
};
/** "#rrggbbaa" as "#rrggbb"; null for a fully transparent one (the integration's "no colour"). */
const hex = (v: unknown): string | null => {
  const m = typeof v === "string" ? /^#?([0-9a-f]{6})([0-9a-f]{2})?$/i.exec(v.trim()) : null;
  return m && m[2] !== "00" ? `#${m[1].toLowerCase()}` : null;
};

/** Whether an entity is a filament slot: the integration's key, or what a slot reports. */
function isSlot(hass: HomeAssistant, id: string): boolean {
  if (!id.startsWith("sensor.")) return false;
  const key = hass.entities?.[id]?.translation_key;
  if (key === "tray" || key === "external_spool") return true;
  const a = hass.states[id]?.attributes;
  return !!a && typeof a.empty === "boolean" && "color" in a && "type" in a;
}

/** The number in an entity's id ("…_tray_3"), for a slot that reports none (the printer is away). */
const lastNumber = (id: string): number | null => num(/(\d+)$/.exec(id)?.[1]);

export function readSlot(st: HassEntity | undefined, id: string, at: number): AmsSlot {
  const a = st?.attributes ?? {};
  // a state without any of a slot's attributes says nothing about its reel either
  const offline = !st || isUnavailable(st) || !("empty" in a || "color" in a || "type" in a);
  const empty = !offline && (a.empty === true || /^empty$/i.test(st.state));
  const loaded = !offline && !empty;
  const several = (Array.isArray(a.cols) ? a.cols : []).map(hex).filter((c): c is string => !!c);
  const one = hex(a.color);
  const remain = loaded ? num(a.remain) : null;
  const share = remain !== null && remain >= 0 && a.remain_enabled !== false ? Math.min(100, Math.round(remain)) : null;
  const weight = pos(a.tray_weight);
  const grams = loaded ? num(a.remaining_weight_g) : null;
  const min = pos(a.nozzle_temp_min);
  const max = pos(a.nozzle_temp_max);
  const temp = pos(a.dry_temp);
  const hours = pos(a.dry_time);
  return {
    id,
    number: pos(a.slot) ?? lastNumber(id) ?? at + 1,
    state: offline ? "offline" : empty ? "empty" : "loaded",
    colors: !loaded ? [] : several.length ? several : one ? [one] : [],
    type: loaded ? word(a.type) : "",
    name: loaded ? word(a.name) || word(st.state) : "",
    colorName: loaded ? word(a.color_name) : "",
    remain: share,
    grams: grams !== null && grams >= 0 ? Math.round(grams) : share !== null && weight !== null ? Math.round((weight * share) / 100) : null,
    active: loaded && a.active === true,
    loaded: loaded && a.in_extruder === true,
    nozzle: loaded && min !== null && max !== null ? [min, max] : null,
    dry: loaded && temp !== null && hours !== null ? { temp, hours } : null,
    k: loaded ? pos(a.k_value) : null,
    diameter: loaded ? pos(a.filament_diameter) : null,
  };
}

/** The filament units of the printer (or the one unit) the linked entity belongs to: its AMS units, then external spools. */
export function amsUnits(hass: HomeAssistant, linked: string | null | undefined, binds?: Record<string, string> | null): AmsUnit[] {
  const reg = hass.entities;
  const device = linked && linked !== "none" ? reg?.[linked]?.device_id : null;
  if (!reg || !device || binds?.[PRINTER_AMS_BIND] === "off") return [];
  const own = new Map<string, string[]>();
  const mine = (id: string) => id === device || hass.devices?.[id]?.via_device_id === device;
  for (const e of Object.values(reg)) {
    if (!e.device_id || e.disabled_by || !mine(e.device_id)) continue;
    const l = own.get(e.device_id);
    if (l) l.push(e.entity_id);
    else own.set(e.device_id, [e.entity_id]);
  }
  const units: AmsUnit[] = [];
  for (const [id, ids] of own) {
    const slots = ids.filter((x) => isSlot(hass, x));
    if (!slots.length) continue;
    const by = (keys: string[], cls?: string) => ids.find((x) => keys.includes(reg[x].translation_key ?? "")) ?? (cls ? ids.find((x) => x.startsWith("sensor.") && hass.states[x]?.attributes.device_class === cls) : undefined) ?? null;
    units.push({
      device: id,
      external: slots.some((x) => reg[x].translation_key === "external_spool") || (slots.length === 1 && /external/i.test(hass.devices?.[id]?.model ?? "")),
      number: 0,
      model: hass.devices?.[id]?.model ?? "",
      slots: slots.map((x, i) => readSlot(hass.states[x], x, i)).sort((a, b) => a.number - b.number),
      humidity: by(["humidity"], "humidity"),
      humidityIndex: by(["humidity_index"]),
      temperature: by(["ams_temp"], "temperature"),
      drying: by(["drying"]),
      dryingLeft: by(["remaining_drying_time"]),
    });
  }
  // "AMS 1" before "AMS 2" before "AMS 10", by the integration's own device names; external spools last
  const name = (u: AmsUnit) => hass.devices?.[u.device]?.name ?? "";
  units.sort((a, b) => Number(a.external) - Number(b.external) || name(a).localeCompare(name(b), "en", { numeric: true }) || a.device.localeCompare(b.device));
  let n = 0;
  for (const u of units) u.number = u.external ? 0 : ++n;
  // a unit linked on its own keeps its number on its printer
  const parent = hass.devices?.[device]?.via_device_id;
  if (units.length === 1 && !units[0].external && parent) {
    const slots = new Set(Object.values(reg).filter((e) => e.translation_key === "tray").map((e) => e.device_id));
    const all = Object.values(hass.devices ?? {}).filter((d) => d.via_device_id === parent && slots.has(d.id));
    all.sort((a, b) => (a.name ?? "").localeCompare(b.name ?? "", "en", { numeric: true }) || a.id.localeCompare(b.id));
    units[0].number = Math.max(1, all.findIndex((d) => d.id === device) + 1);
  }
  return units;
}

/** Every entity the units show, for the watch list and the card. */
export function amsEntities(units: readonly AmsUnit[]): string[] {
  return units.flatMap((u) => [...u.slots.map((s) => s.id), u.humidity, u.humidityIndex, u.temperature, u.drying, u.dryingLeft]).filter((id): id is string => !!id);
}

/** How a reel of a 3D model looks: how full it is (0: no reel) and its colour. */
export interface ReelLook {
  fill: number;
  color: string | null;
}

/** The reels of a model in slot order: the AMS units' slots one after the other (an external spool is on no AMS model). */
export function reelLooks(units: readonly AmsUnit[]): (ReelLook | null)[] {
  return units
    .filter((u) => !u.external)
    .flatMap((u) => u.slots)
    .map((s) => (s.state === "offline" ? null : s.state === "empty" ? { fill: 0, color: null } : { fill: s.remain === null ? 1 : reelFill(s.remain), color: s.colors[0] ?? NEUTRAL }));
}

/** The wound filament's radius as a share of a full reel's, from the per cent left: the area shrinks evenly down to the core. */
export function reelFill(remain: number): number {
  const core = 0.42;
  return Math.round(Math.sqrt(core * core + (1 - core * core) * Math.min(1, Math.max(0, remain / 100))) * 1000) / 1000;
}

/** The slot in use: the one that prints, else the one whose filament is in the extruder. */
export function activeSlot(units: readonly AmsUnit[]): { unit: AmsUnit; slot: AmsSlot } | null {
  for (const want of ["active", "loaded"] as const) for (const unit of units) for (const slot of unit.slots) if (slot[want]) return { unit, slot };
  return null;
}
