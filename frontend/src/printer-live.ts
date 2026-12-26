// A 3D printer's live state (#11, #425, #426): its entities found on the printer's Home Assistant device, whatever
// integration made it (Bambu Lab, PrusaLink, OctoPrint, Moonraker, Creality …) – by domain, device class, unit and
// words in the entity's id and name, never by one integration's exact names; each one can be set by hand in the item
// panel (the item's `binds`, printer.ts printerBind) or set to none. Its phase, progress, chamber light, camera and the
// picture of its job; the look of its ring and chamber in 3D, eased towards that state; the floating card's data.
// A lazy chunk of the 3D view (home-3d-printer-live-<hash>.js), loaded the first time a plan has a printer; the editor's
// printer section has its own copy. Monitoring only: nothing here starts, pauses or stops a print.

import { isStatusSensor, isUnavailable, isWorkingState, lightGlow } from "./devices.ts";
import { activeSlot, amsEntities, amsUnits, reelLooks, type AmsUnit, type ReelLook } from "./printer-ams.ts";
import { LOOK_ROLES, PRINTER_ROLES, printerBind, printerCardOn, type PrinterCardInfo, type PrinterEntities, type PrinterRole, type PrintPhase } from "./printer.ts";
import type { I18nKey } from "./i18n.ts";
import type { HassEntity, HomeAssistant } from "./types.ts";
import type { ScreenState } from "./viewer/viewer3d.ts";

export { isPrinter, printerCardOn, type PrinterCardInfo, type PrinterEntities, type PrintPhase } from "./printer.ts";

const NONE = Object.fromEntries(PRINTER_ROLES.map((r) => [r, null])) as PrinterEntities;

// words in an entity's id, name or translation key (lower case, spaces and dashes made "_")
const PROGRESS = /(progress|percent|completion|complete|fortschritt)/;
const NOT_PROGRESS = /(fan|speed|humid|battery|signal|wifi|rssi|flow|filament|spool|tray|ams|cpu|memory|disk|load|feed|light|bright|volume|nozzle|bed)/;
const STATUS = /(status|state|stage|printing)/;
const NOT_STATUS = /(error|fail|wifi|signal|online|connect|door|lid|runout|update|firmware|hms|nozzle|_type|speed|layer|time|eta|remaining|file|name|temp|fan|light|camera|ams|tray|spool|filament|sdcard|sd_card|lock)/;
const LIGHT = /(chamber|light|lamp|led)/;
const NOT_LIGHT = /(door|power|fan|heater|motor|auto|enable|camera|record|timelapse|buzzer|sound)/;
/** A camera entity that shows the job's picture (Moonraker's thumbnail, PrusaLink's preview), not a live camera. */
const JOB_PICTURE = /(thumbnail|preview|cover|plate|model_image|job_image|print_image|current_print|pick_image)/;

const domainOf = (id: string): string => id.slice(0, id.indexOf("."));

/** The words of an entity: its id, friendly name and translation key, lower case, "_" between words. */
function words(hass: HomeAssistant, id: string): string {
  const name = String(hass.states[id]?.attributes.friendly_name ?? "");
  const key = hass.entities?.[id]?.translation_key ?? "";
  return `${id} ${name} ${key}`.toLowerCase().replace(/[\s-]+/g, "_");
}

/** Whether a state reads as a number (a temperature, a per cent), not a word. */
const numeric = (st: HassEntity | undefined): boolean => !!st && st.state.trim() !== "" && Number.isFinite(Number(st.state));

/** How well an entity serves as the printer's status (0: not at all). */
function statusScore(hass: HomeAssistant, id: string): number {
  const d = domainOf(id);
  const st = hass.states[id];
  const w = words(hass, id);
  if (d === "binary_sensor") return /(printing|print_running|is_printing|busy)/.test(w) && !/(error|fail)/.test(w) ? 1 : 0;
  if (d !== "sensor" || numeric(st) || (st && st.attributes.unit_of_measurement)) return 0;
  const enumerated = isStatusSensor(st);
  if (!STATUS.test(w) && !enumerated) return 0;
  if (NOT_STATUS.test(w.replace(/print_status|print_state/g, ""))) return 0;
  let score = 2;
  if (/(print_status|print_state|current_print_state|job_state|job_status|printer_status)/.test(w)) score += 3;
  else if (/print|job/.test(w) && /status|state/.test(w)) score += 2;
  if (enumerated) score += 1;
  // Bambu's "current stage" and Moonraker's "printer state" (Klipper ready / shutdown) say less than the print's status
  if (/stage/.test(w)) score -= 1;
  if (/printer_state/.test(w)) score -= 2;
  return Math.max(1, score);
}

/** How well an entity serves as the print's progress in per cent (0: not at all). */
function progressScore(hass: HomeAssistant, id: string): number {
  if (!/^(sensor|number|input_number)\./.test(id)) return 0;
  const st = hass.states[id];
  const w = words(hass, id);
  if (st?.attributes.unit_of_measurement !== "%" || st.attributes.device_class || !PROGRESS.test(w) || NOT_PROGRESS.test(w)) return 0;
  return /print|job/.test(w) ? 2 : 1;
}

function lightScore(hass: HomeAssistant, id: string): number {
  const w = words(hass, id);
  if (id.startsWith("light.")) return /chamber/.test(w) ? 4 : LIGHT.test(w) ? 3 : 2;
  if (/^(switch|input_boolean)\./.test(id) && LIGHT.test(w) && !NOT_LIGHT.test(w)) return /chamber/.test(w) ? 1.5 : 1;
  return 0;
}

function cameraScore(hass: HomeAssistant, id: string): number {
  if (!id.startsWith("camera.")) return 0;
  const w = words(hass, id);
  if (JOB_PICTURE.test(w)) return 0;
  return /(camera|webcam|chamber|_cam\b|cam$)/.test(w) ? 2 : 1;
}

function pictureScore(hass: HomeAssistant, id: string): number {
  const w = words(hass, id);
  const pic = hass.states[id]?.attributes.entity_picture;
  if (id.startsWith("image.")) return /(cover|preview|thumbnail|model|job|print)/.test(w) ? 3 : 2;
  if (id.startsWith("camera.")) return JOB_PICTURE.test(w) ? 2 : 0;
  // a sensor of the job (its file, its task) that carries a picture of it
  if (typeof pic === "string" && pic && /^sensor\./.test(id) && /(file|job|print|task|model|thumbnail)/.test(w)) return 1;
  return 0;
}

// The card's values (#426), each one by its kind (a duration, a timestamp, a temperature) and the words of its name.
const DURATION_UNITS: Record<string, number> = { ms: 0.001, s: 1, sec: 1, min: 60, m: 60, h: 3600, hr: 3600, d: 86400 };
const isDuration = (st: HassEntity | undefined): boolean => !!st && (st.attributes.device_class === "duration" || String(st.attributes.unit_of_measurement ?? "") in DURATION_UNITS);
const isTimestamp = (st: HassEntity | undefined): boolean => !!st && st.attributes.device_class === "timestamp";
const isTemperature = (st: HassEntity | undefined): boolean => !!st && (st.attributes.device_class === "temperature" || /^°?[CFK]$|^°[CF]$/.test(String(st.attributes.unit_of_measurement ?? "")));
/** A temperature that is not the heater's own: what it should reach, a limit, the electronics, the room. */
const NOT_HEATER = /(target|_set|setpoint|wanted|max_temp|min_temp|maximum|minimum|limit|cpu|mcu|host|raspberry|rpi|ambient|room|board|stepper|driver|motor|soc|chip)/;
const sensorOnly = (id: string): boolean => id.startsWith("sensor.");

function remainingScore(hass: HomeAssistant, id: string): number {
  const st = hass.states[id];
  const w = words(hass, id);
  if (!sensorOnly(id) || !isDuration(st) || !/(remain|time_left|_left|to_go|eta)/.test(w) || /(total|elapsed|filament|used)/.test(w)) return 0;
  return /print|job/.test(w) ? 2 : 1;
}

function finishScore(hass: HomeAssistant, id: string): number {
  const w = words(hass, id);
  if (!sensorOnly(id) || !isTimestamp(hass.states[id]) || !/(end|finish|eta|complet|done)/.test(w) || /start/.test(w)) return 0;
  return /print|job/.test(w) ? 2 : 1;
}

function elapsedScore(hass: HomeAssistant, id: string): number {
  const st = hass.states[id];
  const w = words(hass, id);
  if (!sensorOnly(id) || /(left|remain|projected|estimat|eta|total|filament|end|finish)/.test(w)) return 0;
  if (isDuration(st) && /(elapsed|duration|print_time|job_time|printing_time|time_printing)/.test(w)) return 3;
  // the start's timestamp (OctoPrint, PrusaLink): the time printed is now less the start
  if (isTimestamp(st) && /(start|began|begin)/.test(w)) return 2;
  return 0;
}

function layerScore(hass: HomeAssistant, id: string): number {
  const w = words(hass, id);
  if (!sensorOnly(id) || !numeric(hass.states[id]) || !/layer/.test(w) || /(total|count|max_layer|layers|height|thick)/.test(w)) return 0;
  return /(current|working|now)/.test(w) ? 2 : 1;
}

function layersScore(hass: HomeAssistant, id: string): number {
  const w = words(hass, id);
  if (!sensorOnly(id) || !numeric(hass.states[id]) || !/layer/.test(w) || !/(total|count|max_layer|layers)/.test(w) || /height|thick/.test(w)) return 0;
  return 2;
}

function jobScore(hass: HomeAssistant, id: string): number {
  const st = hass.states[id];
  const w = words(hass, id);
  if (!sensorOnly(id) || numeric(st) || (st && (st.attributes.unit_of_measurement || isTimestamp(st)))) return 0;
  if (!/(file|job_name|task_name|gcode|print_name|current_print|job)/.test(w)) return 0;
  if (/(size|progress|status|state|time|eta|percent|count|layer|weight|length|type|stage|_id\b|thumbnail|preview|image)/.test(w.replace(/file_?name/g, ""))) return 0;
  return /(task_name|job_name|print_name|subtask)/.test(w) ? 3 : 2;
}

const temperatureScore = (place: RegExp, not?: RegExp) => (hass: HomeAssistant, id: string): number => {
  const w = words(hass, id);
  if (!sensorOnly(id) || !isTemperature(hass.states[id]) || NOT_HEATER.test(w) || !place.test(w) || not?.test(w)) return 0;
  return 2;
};
const NOZZLE = /(nozzle|hotend|hot_end|extruder|tool\d?|_e0)/;
const BED = /(bed|heatbed|plate)/;

function filamentScore(hass: HomeAssistant, id: string): number {
  const st = hass.states[id];
  const w = words(hass, id);
  if (!sensorOnly(id) || numeric(st) || (st && st.attributes.unit_of_measurement)) return 0;
  if (!/(active_tray|current_tray|tray_now|active_filament|active_spool|current_filament|filament|material|spool)/.test(w)) return 0;
  if (/(used|weight|length|consum|runout|remain|cost|count|detect|_sensor|motion|switch|backup|_type$)/.test(w)) return 0;
  return (/(active|current|now)/.test(w) ? 2 : 1) + (filamentColor(st) ? 1 : 0);
}

const SCORES: Record<PrinterRole, (hass: HomeAssistant, id: string) => number> = {
  status: statusScore,
  progress: progressScore,
  light: lightScore,
  camera: cameraScore,
  picture: pictureScore,
  remaining: remainingScore,
  finish: finishScore,
  elapsed: elapsedScore,
  layer: layerScore,
  layers: layersScore,
  job: jobScore,
  nozzle: temperatureScore(NOZZLE),
  bed: temperatureScore(BED, NOZZLE),
  chamber_temp: temperatureScore(/(chamber|enclosure|box|cavity)/, /(nozzle|hotend|extruder|bed)/),
  filament: filamentScore,
};

/** The best of `ids` for a role (the first of the best on a tie); null when none fits. */
function best(hass: HomeAssistant, ids: string[], role: PrinterRole): string | null {
  let top: string | null = null;
  let topScore = 0;
  for (const id of ids) {
    const s = SCORES[role](hass, id);
    if (s > topScore) {
      top = id;
      topScore = s;
    }
  }
  return top;
}

/**
 * The printer's entities found on the device of the linked entity, without the ones set by hand (the item panel's
 * "automatic" choice). The linked entity itself is the status when it is as good a one as any; a printer without a device (an
 * entity made in YAML) has only the linked entity.
 */
export function printerFound(hass: HomeAssistant, linked: string | null | undefined): PrinterEntities {
  if (!linked || linked === "none") return { ...NONE };
  const reg = hass.entities;
  const device = reg?.[linked]?.device_id;
  const all = device && reg ? Object.values(reg).filter((e) => e.device_id === device && !e.disabled_by) : [];
  // hidden entities only when nothing visible fits
  const visible = all.filter((e) => !e.hidden && !e.hidden_by).map((e) => e.entity_id);
  const siblings = all.length ? all.map((e) => e.entity_id) : [linked];
  const pick = (role: PrinterRole) => (visible.length ? best(hass, visible, role) : null) ?? best(hass, siblings, role);
  // the linked entity is the status when none of its siblings says more (Moonraker's Klipper state says less)
  const found = pick("status");
  const own = statusScore(hass, linked);
  const out = Object.fromEntries(PRINTER_ROLES.map((r) => [r, r === "status" ? null : pick(r)])) as PrinterEntities;
  out.status = own > 0 && own >= (found ? statusScore(hass, found) : 0) ? linked : found;
  return out;
}

/** The printer's entities: each one set by hand in `binds` ("none": no such entity), else found on the device. */
export function printerEntities(hass: HomeAssistant, linked: string | null | undefined, binds?: Record<string, string> | null): PrinterEntities {
  const found = printerFound(hass, linked);
  const out = { ...NONE };
  for (const role of PRINTER_ROLES) {
    const own = binds?.[printerBind(role)];
    out[role] = own === "none" ? null : own || found[role];
  }
  return out;
}


/** The phase of a status entity's state, in any integration's words (Bambu "running", OctoPrint "Printing" …). */
export function printPhase(st: HassEntity | undefined): PrintPhase {
  return knownPhase(st) ?? "idle";
}

/** The phase a state names, or null for a word none of the phases knows (it counts as idle). */
function knownPhase(st: HassEntity | undefined): PrintPhase | null {
  if (!st || isUnavailable(st)) return "offline";
  const s = String(st.state).toLowerCase().trim().replace(/[\s-]+/g, "_");
  if (st.entity_id.startsWith("binary_sensor.")) return s === "on" ? "printing" : "idle";
  if (/^(not|no)_/.test(s)) return "idle";
  if (/paus/.test(s)) return "paused";
  if (/cancel/.test(s)) return "idle";
  if (/(error|fail|fault|abort|stopped|halt|shutdown)/.test(s)) return "error";
  if (/(finish|complete|done|success)/.test(s)) return "finished";
  if (/(offline|disconnect)/.test(s)) return "offline";
  if (isWorkingState(s) || /(print|run|prepar|heat|busy|resum|start|slic|level|calibrat|homing|clean|purg|load)/.test(s)) return "printing";
  if (/(idle|ready|standby|operational|wait|^off$)/.test(s)) return "idle";
  return null;
}

/** The text keys of the phases (English in i18n.ts; the printer chunk is handed the view's translate). */
const PHASE_KEYS: Record<PrintPhase, I18nKey> = {
  printing: "printer_printing",
  paused: "printer_paused",
  finished: "printer_finished",
  error: "printer_error",
  idle: "printer_idle",
  offline: "printer_offline",
};

/**
 * What the pin and the card say a printer does (#425): its phase in the user's language ("Printing", "Paused" …) the
 * same for every integration; a state none of the phases knows as the integration wrote it, capitalised. Empty
 * without a status entity.
 */
export function printerStatusText(st: HassEntity | undefined, t: (key: I18nKey) => string): string {
  if (!st) return "";
  const phase = knownPhase(st);
  if (phase) return t(PHASE_KEYS[phase]);
  const raw = String(st.state).trim().replace(/_/g, " ");
  return raw.charAt(0).toUpperCase() + raw.slice(1);
}

/** The progress of a print as a share (0 … 1) from its entity: per cent, or a share without a unit; null when none. */
export function progressShare(st: HassEntity | undefined): number | null {
  if (!st || isUnavailable(st)) return null;
  const v = Number(st.state);
  if (st.state.trim() === "" || !Number.isFinite(v)) return null;
  const share = st.attributes.unit_of_measurement === "%" || v > 1 ? v / 100 : v;
  return Math.min(1, Math.max(0, share));
}

/** What the printer shows: a ring filled to `progress` (0 … 1) while it prints, its chamber light, its camera. */
export interface PrinterState {
  phase: PrintPhase;
  /** Printing or paused: the ring is there. */
  printing: boolean;
  paused: boolean;
  /** 0 … 1 while printing or paused; null when it does not print or says nothing. */
  progress: number | null;
  /** The chamber light's colour and level while it is on. */
  light: { color: [number, number, number]; level: number } | null;
  /** The live camera, when it is there and available. */
  camera: string | null;
  /** The entity with the picture of the job (#426), when it has one now. */
  picture: string | null;
}

/** The picture an entity shows (Home Assistant's own, signed address: no password leaves the house); null without one. */
export function entityPicture(st: HassEntity | undefined): string | null {
  if (!st || isUnavailable(st)) return null;
  const pic = st.attributes.entity_picture;
  return typeof pic === "string" && pic ? pic : null;
}

/** The printer's state now, from its entities (`binds`: the ones set by hand). */
export function printerState(hass: HomeAssistant, linked: string | null | undefined, binds?: Record<string, string> | null): PrinterState {
  return printerStateOf(hass, printerEntities(hass, linked, binds));
}

/** The printer's state now, from entities found already (printerEntities). */
export function printerStateOf(hass: HomeAssistant, e: PrinterEntities): PrinterState {
  const st = (id: string | null) => (id ? hass.states[id] : undefined);
  const phase = e.status ? printPhase(st(e.status)) : "offline";
  const printing = phase === "printing" || phase === "paused";
  return {
    phase,
    printing,
    paused: phase === "paused",
    progress: printing ? progressShare(st(e.progress)) : null,
    light: lightGlow(st(e.light)),
    camera: e.camera && !isUnavailable(st(e.camera)) ? e.camera : null,
    picture: e.picture && entityPicture(st(e.picture)) ? e.picture : null,
  };
}

/** The ring's colour: neon green, like a machine that runs; amber while the print is paused. */
// sRGB, as they show: a clear green while printing, amber while paused
const RING: [number, number, number] = [0.2, 0.9, 0.4];
const RING_PAUSED: [number, number, number] = [1, 0.6, 0.05];

/**
 * What the printer looks like in 3D at one moment: the ring's presence (0 … 1), how far it is filled, how far it has
 * turned amber (paused), and the chamber light's presence, colour and level. The 3D view eases the look it shows
 * towards the printer's state (easeLook), so the ring fills and the light fades instead of jumping.
 */
export interface PrinterLook {
  ring: number;
  fill: number;
  paused: number;
  light: number;
  color: [number, number, number];
  level: number;
}

/** The look of a printer's state, as it ends up once eased. */
export function printerLook(s: PrinterState): PrinterLook {
  return {
    ring: s.printing ? 1 : 0,
    // whole per cents: the ring is drawn anew only when it grows visibly
    fill: s.printing ? Math.round((s.progress ?? 0) * 100) / 100 : 0,
    paused: s.paused ? 1 : 0,
    light: s.light ? 1 : 0,
    color: s.light?.color ?? [1, 0.71, 0.28],
    level: s.light?.level ?? 1,
  };
}

/** Time constants of the easing (s): the ring fills a little slower than it comes and goes. */
const EASE_S = { ring: 0.28, fill: 0.45, paused: 0.35, light: 0.3 };

/**
 * One step of the eased look towards `to` after `dt` seconds: each value goes a share of the way that grows with time
 * (fast at first, gently at the end, never past the target), and snaps once it is close. A going ring keeps its fill
 * while it fades; a going light keeps its colour; a ring that comes back fills from empty.
 */
export function easeLook(from: PrinterLook, to: PrinterLook, dt: number): PrinterLook {
  const step = (a: number, b: number, tau: number) => {
    const v = b + (a - b) * Math.exp(-Math.max(0, dt) / tau);
    return Math.abs(v - b) < 0.004 ? b : v;
  };
  const lightGoing = to.light === 0;
  const ringGoing = to.ring === 0;
  const ring = step(from.ring, to.ring, EASE_S.ring);
  return {
    ring,
    fill: ringGoing ? (ring === 0 ? 0 : from.fill) : step(from.ring === 0 ? 0 : from.fill, to.fill, EASE_S.fill),
    paused: step(from.paused, to.paused, EASE_S.paused),
    light: step(from.light, to.light, EASE_S.light),
    color: lightGoing || from.light === 0 ? (lightGoing ? from.color : to.color) : (from.color.map((c, i) => step(c, to.color[i], EASE_S.light)) as [number, number, number]),
    level: lightGoing ? from.level : from.light === 0 ? to.level : step(from.level, to.level, EASE_S.light),
  };
}

/** Whether a look has arrived at its target. */
export function lookSettled(a: PrinterLook, b: PrinterLook): boolean {
  const ringDone = a.ring === b.ring && (b.ring === 0 ? a.fill === 0 : a.fill === b.fill);
  const lightDone = a.light === b.light && (b.light === 0 || (a.level === b.level && a.color.every((c, i) => c === b.color[i])));
  return ringDone && lightDone && a.paused === b.paused;
}

/** What lights up on the printer in 3D for a look: its progress ring, its chamber. */
export function lookFaces(l: PrinterLook): NonNullable<ScreenState["faces"]> {
  const faces: NonNullable<ScreenState["faces"]> = [];
  const r3 = (v: number) => Math.round(v * 1000) / 1000;
  if (l.ring > 0) {
    // the ring covers the printer's top in its own colour; it comes and goes by its width (a ring faded to black
    // would show as a dark ring on a light printer)
    const c = RING.map((v, i) => r3(v + (RING_PAUSED[i] - v) * l.paused)) as [number, number, number];
    faces.push({ part: "progress", color: c, level: r3(1 - 0.25 * l.paused), fill: r3(l.fill), width: r3(l.ring) });
  }
  if (l.light > 0) faces.push({ part: "chamber", color: l.color.map((v) => r3(v * l.light)) as [number, number, number], level: r3(l.level) });
  return faces;
}

/** What lights up on the printer in 3D: its progress ring while it prints, its chamber while the light is on. */
export function printerFaces(s: PrinterState): NonNullable<ScreenState["faces"]> {
  return lookFaces(printerLook(s));
}

/** The card's data for a printer item from its entities (`t`: the view's translate). */
export function printerCardInfo(hass: HomeAssistant, id: string, e: PrinterEntities, t: (key: I18nKey) => string): PrinterCardInfo {
  const s = printerStateOf(hass, e);
  const st = (x: string | null) => (x ? hass.states[x] : undefined);
  const status = st(e.status);
  const lightSt = st(e.light);
  return {
    id,
    phase: s.phase,
    status: printerStatusText(status, t),
    progress: s.progress === null ? null : Math.round(s.progress * 100),
    light: lightSt && !isUnavailable(lightSt) ? (lightSt.state === "on" ? "on" : "off") : null,
    camera: s.camera,
    cameraPicture: s.camera ? entityPicture(st(s.camera)) : null,
    picture: s.picture,
    pictureUrl: s.picture ? entityPicture(st(s.picture)) : null,
    entities: e,
    linked: null,
    binds: null,
    ams: [],
    unit: false,
  };
}

/** A duration entity in seconds (its unit: ms, s, min, h, d; "1:02:03" without one; a bare number counts as minutes). */
export function durationSeconds(st: HassEntity | undefined): number | null {
  if (!st || isUnavailable(st)) return null;
  const raw = String(st.state).trim();
  const clock = /^(\d+):(\d{1,2})(?::(\d{1,2}))?$/.exec(raw);
  if (clock) return clock[3] !== undefined ? +clock[1] * 3600 + +clock[2] * 60 + +clock[3] : +clock[1] * 3600 + +clock[2] * 60;
  const v = Number(raw);
  if (raw === "" || !Number.isFinite(v)) return null;
  const unit = String(st.attributes.unit_of_measurement ?? "");
  return Math.max(0, v * (DURATION_UNITS[unit] ?? 60));
}

/** A timestamp entity as milliseconds since 1970; null when it says none. */
export function timestampOf(st: HassEntity | undefined): number | null {
  if (!st || isUnavailable(st)) return null;
  const t = Date.parse(String(st.state));
  return Number.isFinite(t) ? t : null;
}

/** The filament's colour from its entity: an attribute (color, colour, hex …) or the state itself; "#rrggbb" or null. */
export function filamentColor(st: HassEntity | undefined): string | null {
  if (!st) return null;
  const a = st.attributes;
  for (const v of [a.color, a.colour, a.color_hex, a.hex, a.filament_color, a.tray_color, st.state]) {
    if (Array.isArray(v) && v.length >= 3 && v.slice(0, 3).every((x) => typeof x === "number")) return `#${(v as number[]).slice(0, 3).map((x) => Math.round(Math.min(255, Math.max(0, x))).toString(16).padStart(2, "0")).join("")}`;
    const m = typeof v === "string" ? /^#?([0-9a-f]{6})(?:[0-9a-f]{2})?$/i.exec(v.trim()) : null;
    if (m) return `#${m[1].toLowerCase()}`;
  }
  return null;
}

/** What the printer card's rows show (#426); null where its entity is missing, unavailable or says nothing. */
export interface PrinterDetails {
  /** Seconds left, and when it finishes (ms): from their own entities, else one from the other. Printing only. */
  remaining: number | null;
  finishAt: number | null;
  /** Seconds printed so far (a duration, or now less the start). Printing only. */
  elapsed: number | null;
  layer: number | null;
  layers: number | null;
  /** The job's name: its file without the folders and the ".gcode" / ".3mf". */
  job: string | null;
  /** Temperatures as Home Assistant has them, with their unit. */
  nozzle: { value: number; unit: string } | null;
  bed: { value: number; unit: string } | null;
  chamber: { value: number; unit: string } | null;
  filament: { name: string; color: string | null } | null;
}

export function printerDetails(hass: HomeAssistant, e: PrinterEntities, phase: PrintPhase, now = Date.now()): PrinterDetails {
  const st = (id: string | null) => {
    const x = id ? hass.states[id] : undefined;
    return x && !isUnavailable(x) ? x : undefined;
  };
  const busy = phase === "printing" || phase === "paused";
  const num = (id: string | null) => {
    const x = st(id);
    const v = x ? Number(x.state) : NaN;
    return x && x.state.trim() !== "" && Number.isFinite(v) ? v : null;
  };
  const temp = (id: string | null) => {
    const v = num(id);
    return v === null ? null : { value: v, unit: String(st(id)!.attributes.unit_of_measurement ?? "°C") };
  };
  // a "remaining" that is a timestamp is the finish; a "finish" that is a duration is the time left
  const remSt = st(e.remaining);
  const finSt = st(e.finish);
  let remaining = remSt && !isTimestamp(remSt) ? durationSeconds(remSt) : finSt && isDuration(finSt) ? durationSeconds(finSt) : null;
  let finishAt = finSt && !isDuration(finSt) ? timestampOf(finSt) : remSt && isTimestamp(remSt) ? timestampOf(remSt) : null;
  if (finishAt !== null && finishAt < now - 60_000) finishAt = null;
  if (remaining === null && finishAt !== null) remaining = Math.max(0, (finishAt - now) / 1000);
  if (finishAt === null && remaining !== null) finishAt = now + remaining * 1000;
  const elSt = st(e.elapsed);
  const start = elSt && isTimestamp(elSt) ? timestampOf(elSt) : null;
  const elapsed = elSt ? (start !== null ? (start <= now ? (now - start) / 1000 : null) : durationSeconds(elSt)) : null;
  const jobSt = st(e.job);
  const jobRaw = jobSt ? String(jobSt.state).trim() : "";
  const job = jobRaw && !/^(none|null|n\/a|-|unknown)$/i.test(jobRaw) ? (jobRaw.split(/[\\/]/).pop() ?? jobRaw).replace(/\.(gcode|bgcode|gco|g|3mf|ufp)$/i, "") : null;
  const filSt = st(e.filament);
  const filName = filSt ? String(filSt.attributes.name ?? filSt.attributes.type ?? filSt.state).trim() : "";
  const color = filamentColor(filSt);
  return {
    remaining: busy ? remaining : null,
    finishAt: busy ? finishAt : null,
    elapsed: busy ? elapsed : null,
    layer: busy ? num(e.layer) : null,
    layers: busy ? num(e.layers) : null,
    job: busy || phase === "finished" ? job : null,
    nozzle: temp(e.nozzle),
    bed: temp(e.bed),
    chamber: temp(e.chamber_temp),
    filament: filSt && (color || (filName && !/^(none|empty|unknown|-)$/i.test(filName))) ? { name: /^#?[0-9a-f]{6,8}$/i.test(filName) ? "" : filName, color } : null,
  };
}

/** "1 h 5 min", "42 min", "30 s". */
export function durationShort(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  if (s < 60) return `${s} s`;
  const m = Math.round(s / 60);
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ""}`;
}

/** What a printer item's pin says (its status and per cents) and whether it prints (then the pin always shows). */
export interface PrinterPin {
  text: string;
  printing: boolean;
}

/**
 * The 3D view's printers: what each one lights, what a tap on it does and what its card shows, found anew at every
 * sync (begin, item for each printer, end). Their rings and chamber lights ease towards their state, frame by frame
 * until they arrive, so a ring fills and a light fades in or out instead of jumping; while every printer is still, no
 * frames run at all.
 */
export class PrinterLive {
  private looks = new Map<string, { shown: PrinterLook; target: PrinterLook; base: ScreenState | undefined }>();
  /** What a tap does, by the id the tap reports: bring back its hidden card, else show its camera. */
  readonly taps = new Map<string, { item: string; camera: string | null; card: boolean }>();
  /** The cards' data of the printers that have one (on unless switched off, with a status), by item id. */
  readonly cards = new Map<string, PrinterCardInfo>();
  /** How the reels of each printer's or AMS's model look (#658), by item id; the last known ones while it is away. */
  readonly reels = new Map<string, (ReelLook | null)[]>();
  private seen = new Set<string>();
  private raf = 0;
  private screens: Map<string, ScreenState> | null = null;
  private show: ((screens: Map<string, ScreenState>) => void) | null = null;

  /** The entities a printer's look and pin follow (the 3D view watches them; the card reads the others itself). */
  entities(hass: HomeAssistant, linked: string | null, binds: Record<string, string> | null | undefined): Partial<PrinterEntities> {
    const e = printerEntities(hass, linked, binds);
    return Object.fromEntries(LOOK_ROLES.map((r) => [r, e[r]]));
  }

  /** What a printer's sheet says about the job (#809). */
  details(hass: HomeAssistant, info: PrinterCardInfo): PrinterDetails {
    return printerDetails(hass, info.entities, info.phase);
  }

  /** Every entity the view watches for an item: the printer's look and its filament slots (#657). */
  watched(hass: HomeAssistant, linked: string | null, binds: Record<string, string> | null | undefined): (string | null)[] {
    // not the units' temperatures and humidity: the card follows those itself
    return [...Object.values(this.entities(hass, linked, binds)), ...amsUnits(hass, linked, binds).flatMap((u) => u.slots.map((s) => s.id))];
  }

  /** The model's reels from its units; what is unknown (the printer is away) keeps its last look. */
  private setReels(id: string, units: readonly AmsUnit[]): void {
    if (!units.length) return void this.reels.delete(id);
    const was = this.reels.get(id);
    this.reels.set(id, reelLooks(units).map((r, i) => r ?? was?.[i] ?? null));
  }

  /**
   * A filament unit placed on its own (#660) in the sync: its reels and card are noted; its pin names the filament in
   * use, else how many of its slots hold a reel.
   */
  unit(hass: HomeAssistant, tap: string, f: { id: string; binds?: Record<string, string> | null }, linked: string | null, t: (key: I18nKey) => string): PrinterPin {
    const units = amsUnits(hass, linked, f.binds);
    this.seen.add(f.id);
    this.setReels(f.id, units);
    if (!units.length) return { text: "", printing: false };
    const slots = units.flatMap((u) => u.slots);
    const away = slots.every((s) => s.state === "offline");
    const now = activeSlot(units);
    const text = away ? t("printer_offline") : now ? `${now.slot.number} · ${now.slot.type || now.slot.name || t("ams_unknown")}` : `${slots.filter((s) => s.state === "loaded").length} / ${slots.length}`;
    if (printerCardOn(f.binds)) {
      this.taps.set(tap, { item: f.id, camera: null, card: true });
      this.cards.set(f.id, { ...printerCardInfo(hass, f.id, NONE, t), phase: away ? "offline" : "idle", status: text, linked, binds: f.binds ?? null, ams: amsEntities(units), unit: true });
    }
    return { text, printing: false };
  }

  /** A sync starts. */
  begin(): void {
    this.taps.clear();
    this.cards.clear();
    this.seen.clear();
  }

  /**
   * A printer item in the sync (`tap`: the id a tap on it reports): its ring and chamber as they look now go into
   * `screens`, its tap and card are noted; returns what its pin says.
   */
  item(hass: HomeAssistant, tap: string, f: { id: string; binds?: Record<string, string> | null }, linked: string | null, screens: Map<string, ScreenState>, t: (key: I18nKey) => string): PrinterPin {
    const e = printerEntities(hass, linked, f.binds);
    const s = printerStateOf(hass, e);
    this.seen.add(f.id);
    const units = amsUnits(hass, linked, f.binds);
    this.setReels(f.id, units);
    const target = printerLook(s);
    // a printer seen first shows its state at once (no fade on the first paint); later changes ease
    const look = { shown: this.looks.get(f.id)?.shown ?? target, target, base: screens.get(f.id) };
    this.looks.set(f.id, look);
    const faces = lookFaces(look.shown);
    if (faces.length) screens.set(f.id, { color: faces[0].color, level: faces[0].level, faces });
    // the card (#426) is there for a printer with a status to tell, unless its item switched it off
    const card = printerCardOn(f.binds) && !!e.status;
    if (s.camera || card) this.taps.set(tap, { item: f.id, camera: s.camera, card });
    if (card) this.cards.set(f.id, { ...printerCardInfo(hass, f.id, e, t), linked, binds: f.binds ?? null, ams: amsEntities(units) });
    const st = e.status ? hass.states[e.status] : undefined;
    return { text: [printerStatusText(st, t), s.progress !== null ? `${Math.round(s.progress * 100)} %` : ""].filter(Boolean).join(" · "), printing: s.printing };
  }

  /** The sync ends: printers that went leave; the ones still on their way ease on the screens the viewer was given. */
  end(screens: Map<string, ScreenState>, show: (screens: Map<string, ScreenState>) => void): void {
    for (const id of this.looks.keys()) if (!this.seen.has(id)) this.looks.delete(id);
    for (const id of this.reels.keys()) if (!this.seen.has(id)) this.reels.delete(id);
    this.screens = screens;
    this.show = show;
    if (this.raf || [...this.looks.values()].every((l) => lookSettled(l.shown, l.target))) return;
    if (typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches) {
      for (const l of this.looks.values()) l.shown = l.target;
      return this.apply();
    }
    let last = performance.now();
    const frame = (now: number) => {
      // a frame after a pause (a hidden tab) takes a short step, not a jump
      const dt = Math.min(0.1, Math.max(0, now - last) / 1000);
      last = now;
      let moving = false;
      for (const l of this.looks.values()) {
        if (lookSettled(l.shown, l.target)) continue;
        l.shown = easeLook(l.shown, l.target, dt);
        moving ||= !lookSettled(l.shown, l.target);
      }
      this.apply();
      this.raf = moving ? requestAnimationFrame(frame) : 0;
    };
    this.raf = requestAnimationFrame(frame);
  }

  /** The eased looks onto the screens (an unlit printer gets back what the sync lit without it). */
  private apply(): void {
    const screens = this.screens;
    if (!screens || !this.show) return;
    for (const [id, l] of this.looks) {
      const faces = lookFaces(l.shown);
      if (faces.length) screens.set(id, { color: faces[0].color, level: faces[0].level, faces });
      else if (l.base) screens.set(id, l.base);
      else screens.delete(id);
    }
    this.show(screens);
  }

  /** The view goes: no more frames. */
  stop(): void {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
  }
}
