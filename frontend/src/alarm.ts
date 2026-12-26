// The alarm map (#626): what an alarm panel's state means for the house. Its colour (the same as the alarm keypad's
// in the hallway pack: green disarmed, amber armed home / night / vacation and while arming, red armed away, red and
// pulsing when triggered), the arm modes it offers, when it asks for a code, the admin's alarm zones (groups of rooms
// mapped to the arm modes that arm them), the door, window and motion sensors that would block arming or are open,
// and the sensor that set it off. Works with Home Assistant's manual alarm, Alarmo and other panels: Alarmo's own
// attributes (open_sensors, bypassed_sensors, arm_mode) are used when they are there, never needed. No three.js here:
// part of the layer's chunk (components/alarm-panel.ts) and tested on its own.

import type { HassEntity, HomeAssistant } from "./types.ts";

export type ArmMode = "home" | "away" | "night" | "vacation" | "custom_bypass";
export const ARM_MODES: readonly ArmMode[] = ["home", "away", "night", "vacation", "custom_bypass"];
/** Home Assistant's AlarmControlPanelEntityFeature bits for each arm mode. */
export const ARM_FEATURE: Readonly<Record<ArmMode, number>> = { home: 1, away: 2, night: 4, custom_bypass: 16, vacation: 32 };

/** What the panel is doing, in a few phases the map draws differently. */
export type AlarmPhase = "disarmed" | "armed" | "arming" | "pending" | "triggered" | "disarming" | "unknown";

export type RGB = [number, number, number];
const hex = (n: number): RGB => [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
/** The keypad's colours (hallway pack): one meaning in the whole app. */
export const ALARM_GREEN = hex(0x3dff8a);
export const ALARM_AMBER = hex(0xffb02e);
export const ALARM_RED = hex(0xff3b4f);
export const ALARM_GREY = hex(0x8a94a6);

/** An alarm zone (Settings: the alarm map's list): rooms, the arm modes that arm them, which of their sensors count. */
export interface AlarmZone {
  id: string;
  name: string;
  rooms: string[];
  modes: ArmMode[];
  /** "contacts": only the doors and windows (a perimeter); missing or "all": the motion sensors too. */
  sensors?: "all" | "contacts" | null;
  /** An alarm panel of its own (an Alarmo area): its state arms this zone; missing = the house's panel. */
  panel?: string | null;
}

/** The alarm map's part of the home settings (`settings.alarm`); every key optional. */
export interface AlarmSettings {
  /** The alarm panel the map shows and arms; missing = found (placed on the plan first, else Alarmo's, else the first). */
  panel?: string | null;
  zones?: AlarmZone[] | null;
}

export function alarmPhase(state: string | undefined): AlarmPhase {
  if (!state) return "unknown";
  if (state === "disarmed") return "disarmed";
  if (state.startsWith("armed_")) return "armed";
  if (state === "arming" || state === "pending" || state === "triggered" || state === "disarming") return state;
  return "unknown";
}

const modeOfText = (v: unknown): ArmMode | null => {
  if (typeof v !== "string") return null;
  const m = v.startsWith("armed_") ? v.slice(6) : v;
  return (ARM_MODES as readonly string[]).includes(m) ? (m as ArmMode) : null;
};

/**
 * The arm mode the panel is in or on its way to: its state while armed; while arming, pending or triggered the mode
 * from Alarmo's `arm_mode`, the manual alarm's `next_state` (arming) or `previous_state` (pending, triggered).
 */
export function armModeOf(st: HassEntity | undefined): ArmMode | null {
  if (!st) return null;
  const own = st.state.startsWith("armed_") ? modeOfText(st.state) : null;
  if (own) return own;
  const a = st.attributes ?? {};
  return modeOfText(a.arm_mode) ?? modeOfText(a.next_state) ?? modeOfText(a.previous_state);
}

/** The colour of a state: the house outline and the zones' rooms. */
export function alarmColour(state: string | undefined): RGB {
  switch (alarmPhase(state)) {
    case "disarmed":
      return ALARM_GREEN;
    case "armed":
      return state === "armed_away" ? ALARM_RED : ALARM_AMBER;
    case "arming":
    case "pending":
    case "disarming":
      return ALARM_AMBER;
    case "triggered":
      return ALARM_RED;
    default:
      return ALARM_GREY;
  }
}

/** The states that pulse: counting down to armed or to the alarm, and the alarm itself. */
export const alarmPulses = (state: string | undefined): boolean => state === "arming" || state === "pending" || state === "triggered";

/** The arm modes a panel offers (its supported_features; a panel without them offers home and away). */
export function supportedModes(st: HassEntity | undefined): ArmMode[] {
  if (!st) return [];
  const f = st.attributes?.supported_features;
  if (typeof f !== "number") return ["home", "away"];
  return ARM_MODES.filter((m) => (f & ARM_FEATURE[m]) !== 0);
}

/** The kind of code the panel takes: digits (a pad), text (a field) or none. */
export function codeKind(st: HassEntity | undefined): "number" | "text" | null {
  const f = st?.attributes?.code_format;
  return f === "number" ? "number" : f === "text" ? "text" : null;
}

/** A code is asked for: always to disarm when the panel has a code, to arm unless code_arm_required is false. */
export function codeNeeded(st: HassEntity | undefined, action: "arm" | "disarm"): boolean {
  if (!codeKind(st)) return false;
  return action === "disarm" || st?.attributes?.code_arm_required !== false;
}

/** The service for an arm mode (alarm_control_panel.alarm_arm_away …) or disarming. */
export const alarmService = (mode: ArmMode | "disarm"): string => (mode === "disarm" ? "alarm_disarm" : `alarm_arm_${mode}`);

/** The service call's data: the code only when one was typed (never kept anywhere else). */
export function alarmCallData(panel: string, code: string | null): Record<string, string> {
  return code ? { entity_id: panel, code } : { entity_id: panel };
}

/**
 * The panel the map shows: the chosen one while it exists; else the first placed on the plan; else Alarmo's (its
 * registry platform); else the first by id.
 */
export function pickPanel(hass: HomeAssistant, chosen: string | null | undefined, placed: readonly string[]): string | null {
  const all = Object.keys(hass.states).filter((id) => id.startsWith("alarm_control_panel.")).sort();
  if (chosen && hass.states[chosen]) return chosen;
  const onPlan = placed.find((id) => id.startsWith("alarm_control_panel.") && hass.states[id]);
  if (onPlan) return onPlan;
  return all.find((id) => hass.entities?.[id]?.platform === "alarmo" && !hass.entities?.[id]?.area_id) ?? all.find((id) => hass.entities?.[id]?.platform === "alarmo") ?? all[0] ?? null;
}

// ---------------------------------------------------------------------------------------------------- the sensors

export type SensorKind = "contact" | "motion";
const CONTACT = new Set(["door", "window", "opening", "garage_door"]);
const MOTION = new Set(["motion", "occupancy", "presence", "moving"]);

/** A door, window or motion sensor (binary_sensor by its device class); null for anything else. */
export function sensorKind(st: HassEntity | undefined): SensorKind | null {
  if (!st || !st.entity_id.startsWith("binary_sensor.")) return null;
  const dc = st.attributes?.device_class;
  if (typeof dc !== "string") return null;
  return CONTACT.has(dc) ? "contact" : MOTION.has(dc) ? "motion" : null;
}

/** A sensor of the plan: placed as a pin, or the contact of a door or window. */
export interface AlarmSpot {
  entity: string;
  floorId: string;
  roomId: string | null;
  x: number;
  y: number;
  z: number;
}

export type SensorStatus = "triggered" | "open" | "active" | "unavailable" | "ok";

export interface AlarmSensor {
  entity: string;
  kind: SensorKind;
  status: SensorStatus;
  /** Where it is on the plan (null: Alarmo names it, it is not on the plan). */
  spot: AlarmSpot | null;
  /** It counts in the mode shown (the armed or arming mode; disarmed: any mode). */
  counts: boolean;
}

/** The modes a zone-less house arms its sensors in: doors and windows always, motion only while away. */
const MOTION_MODES: readonly ArmMode[] = ["away", "vacation", "custom_bypass"];

/**
 * Whether a sensor counts in an arm mode. Without zones: doors and windows in every mode, motion only away, on
 * vacation and with custom bypass. With zones: a zone holding its room arms in that mode (a "contacts" zone only its
 * doors and windows); rooms in no zone are not watched.
 */
export function sensorCounts(kind: SensorKind, roomId: string | null, mode: ArmMode, zones: readonly AlarmZone[] | null | undefined): boolean {
  if (!zones?.length) return kind === "contact" || MOTION_MODES.includes(mode);
  return zones.some((z) => z.modes.includes(mode) && !!roomId && z.rooms.includes(roomId) && (z.sensors !== "contacts" || kind === "contact"));
}

/** The rooms a mode arms (the zones that arm in it; a "contacts" zone guards only its doors, so its rooms are left out). */
export function armedRooms(zones: readonly AlarmZone[] | null | undefined, mode: ArmMode | null): Set<string> {
  const out = new Set<string>();
  if (!mode) return out;
  for (const z of zones ?? []) if (z.modes.includes(mode) && z.sensors !== "contacts") for (const r of z.rooms) out.add(r);
  return out;
}

/** Alarmo's sensor lists (`open_sensors`, `bypassed_sensors`: entity → state), as entity ids; empty without Alarmo. */
export function alarmoList(st: HassEntity | undefined, attr: "open_sensors" | "bypassed_sensors"): string[] {
  const v = st?.attributes?.[attr];
  if (Array.isArray(v)) return v.filter((x): x is string => typeof x === "string");
  if (v && typeof v === "object") return Object.keys(v);
  return [];
}

const UNAVAILABLE = new Set(["unavailable", "unknown"]);

/**
 * The sensor that set the alarm off: Alarmo's open_sensors, the panel's changed_by when it names a sensor (its id or
 * its name), else the sensor that opened last before the alarm went off, else the first open one. Null when nothing
 * is known (a panic button).
 */
export function triggerSensor(hass: HomeAssistant, panel: HassEntity | undefined, sensors: readonly string[]): string | null {
  if (!panel || panel.state !== "triggered") return null;
  const listed = alarmoList(panel, "open_sensors").find((id) => hass.states[id]);
  if (listed) return listed;
  const by = panel.attributes?.changed_by;
  if (typeof by === "string" && by) {
    if (hass.states[by]?.entity_id.startsWith("binary_sensor.")) return by;
    const named = sensors.find((id) => hass.states[id]?.attributes?.friendly_name === by);
    if (named) return named;
  }
  const on = sensors.filter((id) => hass.states[id]?.state === "on");
  if (!on.length) return null;
  const at = Date.parse(panel.last_changed ?? "") || Infinity;
  const when = (id: string) => Date.parse(hass.states[id]?.last_changed ?? "") || 0;
  const before = on.filter((id) => when(id) <= at + 500).sort((a, b) => when(b) - when(a));
  return before[0] ?? on[0];
}

/** What the alarm map shows right now. */
export interface AlarmReport {
  panel: string | null;
  state: string;
  phase: AlarmPhase;
  mode: ArmMode | null;
  sensors: AlarmSensor[];
  /** Per arm mode, the sensors that would stop it (open, or a contact without a state, and counting in it); for the arm buttons. */
  blocking: Partial<Record<ArmMode, string[]>>;
  /** The sensor that set it off (triggered only). */
  trigger: string | null;
  /** The entities the report read: the 3D view watches them. */
  watched: string[];
}

/**
 * The report for a panel and the sensors of the plan. Alarmo's open_sensors are open (and blocking) even when they are
 * not on the plan; its bypassed sensors never block.
 */
export function alarmReport(hass: HomeAssistant, panelId: string | null, spots: readonly AlarmSpot[], zones: readonly AlarmZone[] | null | undefined): AlarmReport {
  const panel = panelId ? hass.states[panelId] : undefined;
  const state = panel?.state ?? "unavailable";
  const phase = alarmPhase(panel?.state);
  const mode = phase === "disarmed" ? null : armModeOf(panel);
  const bypassed = new Set(alarmoList(panel, "bypassed_sensors"));
  const alarmoOpen = new Set(alarmoList(panel, "open_sensors"));
  const seen = new Set<string>();
  const found: { entity: string; kind: SensorKind; spot: AlarmSpot | null }[] = [];
  for (const s of spots) {
    const kind = sensorKind(hass.states[s.entity]);
    if (!kind || seen.has(s.entity)) continue;
    seen.add(s.entity);
    found.push({ entity: s.entity, kind, spot: s });
  }
  for (const id of alarmoOpen) {
    const kind = sensorKind(hass.states[id]) ?? "contact";
    if (!seen.has(id) && hass.states[id]) found.push({ entity: id, kind, spot: null }), seen.add(id);
  }
  const trigger = triggerSensor(
    hass,
    panel,
    found.map((f) => f.entity),
  );
  const counts = (f: (typeof found)[number], m: ArmMode) => !bypassed.has(f.entity) && (alarmoOpen.has(f.entity) || sensorCounts(f.kind, f.spot?.roomId ?? null, m, zonesFor(zones, panelId)));
  const sensors: AlarmSensor[] = found.map((f) => {
    const st = hass.states[f.entity];
    const status: SensorStatus =
      f.entity === trigger ? "triggered" : !st || UNAVAILABLE.has(st.state) ? "unavailable" : st.state === "on" || alarmoOpen.has(f.entity) ? (f.kind === "contact" ? "open" : "active") : "ok";
    return { entity: f.entity, kind: f.kind, status, spot: f.spot, counts: mode ? counts(f, mode) : ARM_MODES.some((m) => counts(f, m)) };
  });
  const blocking: Partial<Record<ArmMode, string[]>> = {};
  for (const m of supportedModes(panel)) {
    // what looks for motion stops nothing: neither while it sees somebody nor while it is switched off (#864)
    blocking[m] = sensors.filter((s) => s.status !== "ok" && s.status !== "triggered" && s.kind !== "motion" && counts(found.find((f) => f.entity === s.entity)!, m)).map((s) => s.entity);
  }
  return { panel: panelId, state, phase, mode, sensors, blocking, trigger, watched: [...(panelId ? [panelId] : []), ...zonePanels(zones), ...found.map((f) => f.entity)] };
}

/** The zones a panel arms: the zones without a panel of their own belong to the house's panel. */
export function zonesFor(zones: readonly AlarmZone[] | null | undefined, panel: string | null): AlarmZone[] {
  return (zones ?? []).filter((z) => (z.panel ? z.panel === panel : true));
}

/** The panels of zones with one of their own. */
export const zonePanels = (zones: readonly AlarmZone[] | null | undefined): string[] => [...new Set((zones ?? []).map((z) => z.panel).filter((p): p is string => !!p))];

/**
 * The colour of each zone's rooms: rooms of zones armed by their panel's mode get that panel's colour (a zone with a
 * panel of its own follows it: an Alarmo area); a triggered panel's rooms pulse.
 */
export function zoneRooms(hass: HomeAssistant, house: string | null, zones: readonly AlarmZone[] | null | undefined): Map<string, { colour: RGB; pulse: boolean }> {
  const out = new Map<string, { colour: RGB; pulse: boolean }>();
  for (const z of zones ?? []) {
    if (z.sensors === "contacts") continue;
    const st = hass.states[z.panel || house || ""];
    const phase = alarmPhase(st?.state);
    if (phase === "disarmed" || phase === "unknown") continue;
    const mode = armModeOf(st);
    if (phase !== "triggered" && (!mode || !z.modes.includes(mode))) continue;
    for (const r of z.rooms) out.set(r, { colour: alarmColour(st?.state), pulse: alarmPulses(st?.state) });
  }
  return out;
}

// ---------------------------------------------------------------------------------------------------- zone presets

export type ZonePreset = "perimeter" | "downstairs" | "upstairs";

/**
 * A new zone from a preset: the perimeter (every room's doors and windows, armed in every mode), downstairs (the
 * lowest floor's rooms, armed away, at night and on holiday) and upstairs (the other floors, armed away and on
 * holiday).
 */
export function presetZone(preset: ZonePreset, floors: readonly { id: string; elevation?: number; rooms: readonly { id: string }[] }[], id: string, name: string): AlarmZone {
  const sorted = [...floors].sort((a, b) => (a.elevation ?? 0) - (b.elevation ?? 0));
  const roomsOf = (fs: typeof sorted) => fs.flatMap((f) => f.rooms.map((r) => r.id));
  if (preset === "perimeter") return { id, name, rooms: roomsOf(sorted), modes: ["home", "away", "night", "vacation"], sensors: "contacts" };
  if (preset === "downstairs") return { id, name, rooms: roomsOf(sorted.slice(0, 1)), modes: ["away", "night", "vacation"], sensors: "all" };
  return { id, name, rooms: roomsOf(sorted.slice(1)), modes: ["away", "vacation"], sensors: "all" };
}

/** A tidy copy of the zones for saving: known modes only, no empty names, at most 12 zones. */
export function cleanZones(zones: readonly AlarmZone[]): AlarmZone[] {
  return zones.slice(0, 12).map((z) => {
    const out: AlarmZone = { id: z.id, name: z.name.trim().slice(0, 40) || z.id, rooms: [...new Set(z.rooms)].slice(0, 200), modes: ARM_MODES.filter((m) => z.modes.includes(m)) };
    if (z.sensors === "contacts") out.sensors = "contacts";
    if (z.panel) out.panel = z.panel;
    return out;
  });
}
