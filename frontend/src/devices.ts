// Devices of a room: which entities belong to an area, what kind they are, how they are placed and
// what their state looks like. Pure functions (no Lit, no three.js) so they can be tested directly.

import { stateCount } from "./hass-watch.ts";
import type { Building, Furniture, EntityRef, Floor, LampMount, Opening, Placement, RoofWindow, Room, Vec2 } from "./model.ts";
import { isHole, centroid, inZone, openingAction, outdoorZones, pointInPolygon, tiltsOnly } from "./model.ts";
import { isCameraItem, isPlainTowelRail, isRobotVacuum, isThermostatItem, packInfo, packMotion, packScreen } from "./packs.ts";
import { isLinkedCar } from "./item-kind.ts";
import { callServiceSafe } from "./failure.ts";
import { isPath } from "./item-actions.ts";
import { lockLook, type LockLook } from "./live-fx.ts";
import type { HassEntity, HomeAssistant } from "./types.ts";

export type DeviceKind =
  | "light"
  | "switch"
  | "fan"
  | "cover"
  | "climate"
  | "media"
  | "lock"
  | "sensor"
  | "binary"
  | "camera"
  | "scene"
  | "script"
  // #618: every other domain worth a pin on a home plan
  | "humidifier"
  | "valve"
  | "water_heater"
  | "vacuum"
  | "mower"
  | "alarm"
  | "siren"
  | "remote"
  | "button"
  | "number"
  | "select"
  | "text"
  | "update"
  | "event"
  | "todo"
  | "timer"
  | "weather"
  | "air"
  | "image"
  // #622: a voice satellite (Assist), its ring shows when it listens, thinks and answers
  | "assist";

const DOMAIN_KIND: Record<string, DeviceKind> = {
  light: "light",
  switch: "switch",
  input_boolean: "switch",
  fan: "fan",
  cover: "cover",
  climate: "climate",
  media_player: "media",
  lock: "lock",
  sensor: "sensor",
  binary_sensor: "binary",
  camera: "camera",
  scene: "scene",
  script: "script",
  humidifier: "humidifier",
  valve: "valve",
  water_heater: "water_heater",
  vacuum: "vacuum",
  lawn_mower: "mower",
  alarm_control_panel: "alarm",
  siren: "siren",
  remote: "remote",
  button: "button",
  input_button: "button",
  number: "number",
  input_number: "number",
  select: "select",
  input_select: "select",
  text: "text",
  input_text: "text",
  update: "update",
  event: "event",
  todo: "todo",
  timer: "timer",
  weather: "weather",
  air_quality: "air",
  image: "image",
  assist_satellite: "assist",
  // person and device_tracker stay out: people show as presence avatars in their rooms (presence.ts), and a tracker
  // moves with its owner (and a router reports hundreds of them) – a fixed pin would only repeat or mislead
};

/** Sensors worth showing: room climate, and power (consumers of the energy flow). */
/** Sensor classes worth a marker: room climate, air quality, power and energy, meters (gas, water), light. */
const SENSOR_CLASSES = new Set([
  "temperature",
  "humidity",
  "power",
  "carbon_dioxide",
  "energy",
  "gas",
  "water",
  "volume",
  "volume_storage",
  "volume_flow_rate",
  "illuminance",
  "pressure",
  "atmospheric_pressure",
  "pm1",
  "pm25",
  "pm10",
  "volatile_organic_compounds",
  "volatile_organic_compounds_parts",
  "carbon_monoxide",
  "nitrogen_dioxide",
  "moisture",
  "sound_pressure",
  // water values of a pool or a pond (D600): pH, and conductivity for salt
  "ph",
  "conductivity",
]);
/**
 * Sensors without a class still count when their unit is a meter's (e.g. older meter readers) or a water value's:
 * redox / ORP in mV, salt or chlorine in mg/L or ppm, conductivity in µS/cm (D600).
 */
const METER_UNITS = new Set(["m³", "m3", "L", "l", "kWh", "Wh", "MWh", "lx", "mV", "mg/L", "mg/l", "ppm", "µS/cm", "μS/cm", "mS/cm"]);
const BINARY_CLASSES = new Set(["door", "window", "opening", "garage_door", "motion", "occupancy", "presence", "smoke", "moisture", "gas", "carbon_monoxide"]);

/** Order in lists and panels. */
export const KIND_ORDER: DeviceKind[] = [
  "light",
  "cover",
  "climate",
  "media",
  "switch",
  "fan",
  "lock",
  "binary",
  "sensor",
  "camera",
  "scene",
  "script",
  // after the first twelve, so a device's main entity stays what it was (a TV's media player before its remote)
  "humidifier",
  "water_heater",
  "valve",
  "vacuum",
  "mower",
  "alarm",
  "siren",
  "remote",
  "weather",
  "air",
  "todo",
  "timer",
  "update",
  "event",
  "button",
  "number",
  "select",
  "text",
  "image",
  "assist",
];

/** Kinds that can be toggled with a tap in 3D. */
export const TOGGLE_KINDS = new Set<DeviceKind>(["light", "switch", "fan", "humidifier", "valve", "remote"]);

/** Kinds pressed with a tap in 3D (button, input_button); they can ask first, as the toggles can. */
export const PRESS_KINDS = new Set<DeviceKind>(["button"]);

/**
 * What a tap on a device pin does (#618): toggle it, press it, or open Home Assistant's details (more-info), where an
 * alarm panel is armed and disarmed with its code, a siren is sounded on purpose, a value or an option is set.
 * Covers, cameras and robot vacuums have menus and cards of their own (view3d.ts) before this applies.
 */
export type TapAction = "toggle" | "press" | "more_info";
export function tapAction(entityId: string): TapAction {
  const kind = kindOf(entityId);
  if (kind && TOGGLE_KINDS.has(kind)) return "toggle";
  if (kind && PRESS_KINDS.has(kind)) return "press";
  return "more_info";
}

/**
 * Kinds that "Place all" leaves out (#618): helpers and settings (a value, an option, a button, a text, a timer, a list,
 * an update, an event, a picture) are placed one by one where wanted, not dropped into every room at once.
 */
const QUIET_KINDS = new Set<DeviceKind>(["button", "number", "select", "text", "update", "event", "todo", "timer", "image"]);
export function autoPlaceable(kind: DeviceKind | null): boolean {
  return isPlaceable(kind) && !QUIET_KINDS.has(kind!);
}

export function domainOf(entityId: string): string {
  return entityId.slice(0, entityId.indexOf("."));
}

export function kindOf(entityId: string): DeviceKind | null {
  return DOMAIN_KIND[domainOf(entityId)] ?? null;
}

/** Scenes and scripts belong to the room panel, not to a spot in the room. */
export function isPlaceable(kind: DeviceKind | null): boolean {
  return kind !== null && kind !== "scene" && kind !== "script";
}

/** Covers that have no slats, whatever their features say (KNX reports tilt buttons for roller shutters, #704). */
const NO_SLATS = new Set(["shutter", "garage", "gate", "door", "curtain", "awning", "window", "shade"]);

/**
 * Open/close-tilt buttons for a cover: only when it has slats – it reports a tilt position, or it is no roller
 * shutter, garage door, curtain … (those never have slats, even when an integration announces the features).
 */
export function coverTiltButtons(st: HassEntity | undefined): boolean {
  if (!st) return false;
  const features = ((st.attributes.supported_features as number) ?? 0) | 0;
  if (!(features & 48)) return false;
  return typeof st.attributes.current_tilt_position === "number" || !NO_SLATS.has(String(st.attributes.device_class ?? ""));
}

/** The controls a cover's panel row offers, from its supported_features (#243): never a button it cannot do. */
export interface CoverControls {
  open: boolean;
  close: boolean;
  stop: boolean;
  /** A position slider (SET_POSITION, and it reports a position). */
  position: boolean;
  tiltOpen: boolean;
  tiltClose: boolean;
  tiltStop: boolean;
  /** A slats slider (SET_TILT_POSITION, and it reports a tilt position). */
  tiltPosition: boolean;
}

/**
 * What a cover can do, by Home Assistant's CoverEntityFeature bits: OPEN 1, CLOSE 2, SET_POSITION 4, STOP 8,
 * OPEN_TILT 16, CLOSE_TILT 32, STOP_TILT 64, SET_TILT_POSITION 128. Tilt buttons only for covers with slats
 * (coverTiltButtons); a cover with a slats slider and open/close keeps just the slider for its slats, as before, while a
 * tilt-only blind gets its tilt buttons next to the slider (they are its only buttons).
 */
export function coverControls(st: HassEntity | undefined): CoverControls {
  const f = (((st?.attributes.supported_features as number) ?? 0) | 0) as number;
  const position = !!(f & 4) && typeof st?.attributes.current_position === "number";
  const tiltPosition = !!(f & 128) && typeof st?.attributes.current_tilt_position === "number";
  const tiltOnly = !(f & 3);
  const tiltButtons = coverTiltButtons(st) && (tiltOnly || !tiltPosition);
  return {
    open: !!(f & 1),
    close: !!(f & 2),
    stop: !!(f & 8),
    position,
    tiltOpen: tiltButtons && !!(f & 16),
    tiltClose: tiltButtons && !!(f & 32),
    tiltStop: tiltButtons && !!(f & 64),
    tiltPosition,
  };
}

/** A blind that only turns its slats (a SwitchBot Blind Tilt): its up, stop and down are those of the slats. */
export const slatsOnly = (c: CoverControls): boolean => !c.open && !c.close && !c.position && (c.tiltOpen || c.tiltClose);

export function entityAreaId(hass: HomeAssistant, entityId: string): string | null {
  const entry = hass.entities?.[entityId];
  if (!entry) return null;
  if (entry.area_id) return entry.area_id;
  return (entry.device_id && hass.devices?.[entry.device_id]?.area_id) || null;
}

/**
 * Hidden or disabled in Home Assistant's entity registry: never picked or listed automatically – only where the plan
 * names it by hand (a placed device, a linked entity) it stays (#645).
 */
export function hiddenInHa(hass: HomeAssistant, entityId: string): boolean {
  const entry = hass.entities?.[entityId];
  return !!entry && (!!entry.hidden || !!entry.hidden_by || !!entry.disabled_by);
}

/** Whether an entity is shown at all: visible, no config/diagnostic entity, and a kind we handle. */
export function isRelevant(hass: HomeAssistant, entityId: string): boolean {
  const kind = kindOf(entityId);
  if (!kind) return false;
  const entry = hass.entities?.[entityId];
  if (hiddenInHa(hass, entityId) || entry?.entity_category) return false;
  const st = hass.states[entityId];
  if (!st) return false;
  const dc = st.attributes.device_class as string | undefined;
  const unit = String(st.attributes.unit_of_measurement ?? "");
  // a redox / ORP probe often reports as a voltage in mV (#814); a mains voltage in V stays out
  if (kind === "sensor") return dc ? SENSOR_CLASSES.has(dc) || (dc === "voltage" && unit === "mV") : METER_UNITS.has(unit);
  // a binary sensor without a class is mostly noise of an integration – unless its own entity was given an
  // area by hand (a "storm" flag of a home automation bus, #243): then it is meant to be seen
  if (kind === "binary") return dc ? BINARY_CLASSES.has(dc) : !!entry?.area_id;
  return true;
}

/**
 * Lookups over the whole entity registry (entities per area, power sensors per device). They are
 * built once per registry and reused: every state change would otherwise scan thousands of
 * entities per room. Home Assistant replaces `entities`, `devices` and `states` with new objects when
 * they change, so their identity is the cache key; a changed number of states (entities that appear
 * after the registry) rebuilds as well.
 */
interface Registry {
  entities: HomeAssistant["entities"];
  devices: HomeAssistant["devices"];
  states: HomeAssistant["states"];
  stateCount: number;
  areas: Map<string, string[]>;
  power: Map<string, string[]>;
  /** Entities without an area that can be placed (any numeric sensor with a unit counts here). */
  unassigned: string[];
  /** Domains of each device's visible, non-config entities (to tell a 3D printer from a thermometer). */
  domains: Map<string, Set<string>>;
  /** Devices whose entities lie in several areas (hubs). */
  hubs: Set<string>;
  /** The binary sensors of each device, whatever their use (to tell a leak sensor from a room's thermometer). */
  binaries: Map<string, string[]>;
}

/** Sensor classes that never make a marker, even without an area (diagnostics of the device itself). */
const NOISE_CLASSES = new Set(["battery", "signal_strength", "timestamp", "date", "duration", "data_rate", "data_size", "frequency", "enum"]);

/** A numeric sensor with a unit: offered for devices without an area even without a known class. */
function isLooseSensor(hass: HomeAssistant, entityId: string): boolean {
  if (kindOf(entityId) !== "sensor") return false;
  const entry = hass.entities?.[entityId];
  if (hiddenInHa(hass, entityId) || entry?.entity_category) return false;
  const st = hass.states[entityId];
  if (!st || !st.attributes.unit_of_measurement) return false;
  if (NOISE_CLASSES.has(String(st.attributes.device_class ?? ""))) return false;
  return Number.isFinite(Number(st.state)) || isUnavailable(st);
}

let registry: Registry | null = null;

function registryOf(hass: HomeAssistant): Registry {
  const reg = registry;
  if (reg && reg.entities === hass.entities && reg.devices === hass.devices) {
    if (reg.states === hass.states) return reg;
    reg.states = hass.states;
    if (stateCount(hass.states) === reg.stateCount) return reg;
  }
  const areas = new Map<string, string[]>();
  const power = new Map<string, string[]>();
  const unassigned: string[] = [];
  const domains = new Map<string, Set<string>>();
  const binaries = new Map<string, string[]>();
  // the areas a device's entities lie in: a hub (one MQTT or KNX device for a whole house) spans several
  const deviceAreas = new Map<string, Set<string>>();
  for (const id of Object.keys(hass.entities ?? {})) {
    const entry = hass.entities![id];
    const device = entry.device_id;
    if (device && entry.area_id) (deviceAreas.get(device) ?? deviceAreas.set(device, new Set()).get(device)!).add(entry.area_id);
    if (device && id.startsWith("binary_sensor.")) (binaries.get(device) ?? binaries.set(device, []).get(device)!).push(id);
    if (device && isLivePower(hass, id)) (power.get(device) ?? power.set(device, []).get(device)!).push(id);
    if (device && !hiddenInHa(hass, id) && !entry.entity_category) (domains.get(device) ?? domains.set(device, new Set()).get(device)!).add(domainOf(id));
    const relevant = isRelevant(hass, id);
    const area = entityAreaId(hass, id);
    if (!area) {
      if ((relevant || isLooseSensor(hass, id)) && isPlaceable(kindOf(id))) unassigned.push(id);
      continue;
    }
    if (relevant) (areas.get(area) ?? areas.set(area, []).get(area)!).push(id);
  }
  // entities without a registry entry (set up in YAML without a unique_id, e.g. a USB camera) have no area
  // and would never show up: they count as unassigned
  if (hass.entities) {
    for (const id of Object.keys(hass.states)) {
      if (hass.entities[id]) continue;
      if ((isRelevant(hass, id) || isLooseSensor(hass, id)) && isPlaceable(kindOf(id))) unassigned.push(id);
    }
  }
  unassigned.sort((a, b) => KIND_ORDER.indexOf(kindOf(a)!) - KIND_ORDER.indexOf(kindOf(b)!) || entityName(hass, a).localeCompare(entityName(hass, b)));
  for (const [areaId, ids] of areas) {
    const areaName = hass.areas?.[areaId]?.name;
    ids.sort((a, b) => {
      const ka = KIND_ORDER.indexOf(kindOf(a)!);
      const kb = KIND_ORDER.indexOf(kindOf(b)!);
      return ka - kb || entityName(hass, a, areaName).localeCompare(entityName(hass, b, areaName));
    });
  }
  const hubs = new Set([...deviceAreas].filter(([, set]) => set.size > 1).map(([device]) => device));
  registry = { entities: hass.entities, devices: hass.devices, states: hass.states, stateCount: stateCount(hass.states), areas, power, unassigned, domains, hubs, binaries };
  return registry;
}

/** Entities of an area, sorted by kind and name (a shared array: do not change it). */
export function areaEntities(hass: HomeAssistant, areaId: string | null): string[] {
  if (!areaId || !hass.entities) return [];
  return registryOf(hass).areas.get(areaId) ?? [];
}

/** Placeable entities of every other area, by area name (for placing a device from elsewhere). */
export function otherAreaEntities(hass: HomeAssistant, exceptArea: string | null): { areaId: string; name: string; ids: string[] }[] {
  if (!hass.entities) return [];
  return [...registryOf(hass).areas]
    .filter(([areaId]) => areaId !== exceptArea)
    .map(([areaId, ids]) => ({ areaId, name: hass.areas?.[areaId]?.name ?? areaId, ids: ids.filter((id) => isPlaceable(kindOf(id))) }))
    .filter((a) => a.ids.length)
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** Placeable entities without an area (templates, groups, helpers; any numeric sensor with a unit). */
export function unassignedEntities(hass: HomeAssistant): string[] {
  if (!hass.entities) return [];
  return registryOf(hass).unassigned;
}

/** Device classes of the room climate values. */
export const CLIMATE_CLASSES = { temperature: "temperature", humidity: "humidity", co2: "carbon_dioxide" } as const;
export type ClimateKey = keyof typeof CLIMATE_CLASSES;

/** Device domains that show a device is no room sensor (a heat pump, a 3D printer, a TV …). */
const NOT_A_ROOM_SENSOR = new Set(["climate", "water_heater", "switch", "button", "camera", "media_player", "vacuum", "light", "fan", "lawn_mower"]);
/** Names of temperatures that are not the room's (flow, nozzle, CPU, outside …). */
const NOT_ROOM_NAME =
  /(set[ _-]?point|soll|target|flow|return|nozzle|hotend|extruder|heatbed|(^|[^a-z])bed($|[^a-z])|chamber|cpu|gpu|chip|soc|akku|batter|water|boiler|outdoor|outside|exhaust|brine|evaporator|condens|compressor|motor|freezer|fridge)/i;

/** Names of things whose temperature is not the room's, though the sensor looks like a room sensor: a leak sensor lies on a cold floor (#817). */
const NOT_ROOM_THING = /(leak|flood|fridge|freezer|refrigerat|kühl|gefrier|wasserm|frigo|cong[eé]lat|koelkast|vriezer|smart[ _-]?plug|steckdose)/i;

/** Names of a limit a room's value is held against (the highest humidity before mould), not a reading of the room. */
const LIMIT_NAME = /\b(limit|threshold|critical|grenzwert|schwellwert|maximum|minimum|maximale?|minimale?|zulässige?)\b/i;
/** "Max" and "min" beside what they limit. Less sure (a room can be called Max): they only give way to another sensor. */
const MAX_MIN_NAME = /\b(max|min) (allowed |safe )?(temp\w*|humidity|feuchte|feuchtigkeit|luftfeuchte|luftfeuchtigkeit|co2)\b|\b(temp\w*|humidity|feuchte|feuchtigkeit|luftfeuchte|luftfeuchtigkeit|co2) (max|min)\b/i;

/** Whether a sensor belongs to a leak sensor (another entity of its device reports water). */
function onLeakSensor(hass: HomeAssistant, device: string): boolean {
  return (registryOf(hass).binaries.get(device) ?? []).some((id) => hass.states[id]?.attributes.device_class === "moisture");
}

/** Whether a sensor measures the room itself (not a device's inner temperature). */
export function isRoomClimateSensor(hass: HomeAssistant, entityId: string): boolean {
  const device = hass.entities?.[entityId]?.device_id;
  // a hub's entities are spread over the house: its lights and switches say nothing about this sensor (#243)
  const domains = device && !registryOf(hass).hubs.has(device) ? registryOf(hass).domains.get(device) : undefined;
  if (domains && [...domains].some((d) => NOT_A_ROOM_SENSOR.has(d))) return false;
  if (domains && onLeakSensor(hass, device!)) return false;
  const name = `${entityId} ${hass.states[entityId]?.attributes.friendly_name ?? ""}`;
  return !NOT_ROOM_NAME.test(name) && !NOT_ROOM_THING.test(name);
}

/** The area registry's primary sensors, read once per connection (the short hass.areas may leave them out). */
const areaSensorCache = new WeakMap<object, Record<string, { temperature_entity_id?: string | null; humidity_entity_id?: string | null }>>();
const areaSensorLoading = new WeakSet<object>();

/** Reads the area registry once per connection for the areas' primary sensors; later calls cost nothing. */
export function loadAreaSensors(hass: HomeAssistant): void {
  const key = hass.connection;
  if (!key || areaSensorCache.has(key) || areaSensorLoading.has(key) || typeof hass.callWS !== "function") return;
  areaSensorLoading.add(key);
  // a read-only Home Assistant (time travel) may refuse the command by throwing at once, not as a rejected promise
  Promise.resolve()
    .then(() => hass.callWS<{ area_id: string; temperature_entity_id?: string | null; humidity_entity_id?: string | null }[]>({ type: "config/area_registry/list" }))
    .then((list) => areaSensorCache.set(key, Object.fromEntries((Array.isArray(list) ? list : []).map((a) => [a.area_id, a]))))
    // an old Home Assistant or no right to read it: no primary sensors, today's choice stays
    .catch(() => areaSensorCache.set(key, {}))
    .finally(() => areaSensorLoading.delete(key));
}

/** The area's primary sensor for a climate key, when it reports a value (not unavailable, not unknown). */
function areaPrimarySensor(hass: HomeAssistant, areaId: string | null | undefined, key: ClimateKey): string | null {
  const field = key === "temperature" ? "temperature_entity_id" : key === "humidity" ? "humidity_entity_id" : null;
  if (!areaId || !field) return null;
  const id = hass.areas?.[areaId]?.[field] ?? (hass.connection ? areaSensorCache.get(hass.connection)?.[areaId]?.[field] : null);
  if (!id || !Number.isFinite(climateReading(hass, id, key))) return null;
  return id;
}

/** How far the sensors of one room may lie apart (°C, %, ppm) before their mean says nothing about the room (#817). */
export const SENSORS_APART: Record<ClimateKey, number> = { temperature: 3, humidity: 20, co2: 400 };

/**
 * The sensors whose mean is the room's value: all of them while they agree. Far apart, one of them measures something
 * else (a cold floor, the next room): then the room's own sensor counts alone, first one placed in the room, then one
 * whose device measures the air's humidity too, then the first. `ids`: every entity of the room.
 */
function agreeing(hass: HomeAssistant, sensors: string[], placed: readonly string[], ids: readonly string[], key: ClimateKey): string[] {
  const reads = sensors.map((id) => ({ id, v: climateReading(hass, id, key) })).filter((x) => Number.isFinite(x.v));
  const values = reads.map((x) => x.v);
  if (values.length < 2 || Math.max(...values) - Math.min(...values) <= SENSORS_APART[key]) return sensors;
  const here = reads.filter((x) => placed.includes(x.id));
  const pool = (here.length ? here : reads).map((x) => x.id);
  const other = CLIMATE_CLASSES[key === "humidity" ? "temperature" : "humidity"];
  const device = (id: string) => hass.entities?.[id]?.device_id ?? null;
  const air = new Set(ids.filter((id) => id.startsWith("sensor.") && hass.states[id]?.attributes.device_class === other).map(device));
  return [pool.find((id) => device(id) && air.has(device(id))) ?? pool[0]];
}

interface PlacedIn {
  /** The sensors placed in the room, and those placed in another one. */
  here: string[];
  elsewhere: Set<string>;
  /** Everything with an entity that stands in the room. */
  standing: string[];
}
const placedKept = new WeakMap<Room, PlacedIn & { by: readonly unknown[] }>();

/** What the plan puts into a room. Every list of rooms asks this of every room with every new state: worked out once per plan. */
function placedIn(floor: Floor | null, room: Room): PlacedIn {
  const by = floor ? [floor, floor.placements, floor.placements.length, floor.furniture, floor.furniture.length, floor.rooms, room.points] : [];
  const kept = placedKept.get(room);
  if (kept && kept.by.length === by.length && kept.by.every((x, i) => x === by[i])) return kept;
  const inRoom = inZone(floor, room);
  const out = { here: [] as string[], elsewhere: new Set<string>(), standing: [] as string[], by };
  for (const p of floor?.placements ?? []) {
    const inside = inRoom(p.x, p.z);
    if (inside) out.standing.push(p.entity_id);
    if (!p.entity_id.startsWith("sensor.")) continue;
    if (inside) out.here.push(p.entity_id);
    else out.elsewhere.add(p.entity_id);
  }
  for (const f of floor?.furniture ?? []) if (f.entity && inRoom(f.x, f.z)) out.standing.push(f.entity);
  placedKept.set(room, out);
  return out;
}

/**
 * Sensors a room's temperature, humidity or CO2 is read from: the chosen one, or automatically the
 * room sensors of its area plus the ones placed in the room (an area sensor placed in another room
 * counts there instead).
 */
export function roomClimateSensors(hass: HomeAssistant, floor: Floor | null, room: Room, key: ClimateKey): string[] {
  const chosen = room.climate?.[key];
  if (chosen === "none") return [];
  if (chosen) return hass.states[chosen] ? [chosen] : [];
  // the area's own primary sensor (Home Assistant's area settings) comes before the guess below (#617)
  const primary = areaPrimarySensor(hass, room.area_id, key);
  if (primary) return [primary];
  const dc = CLIMATE_CLASSES[key];
  const { here, elsewhere, standing } = placedIn(floor, room);
  const ids = [...new Set([...areaEntities(hass, room.area_id).filter((id) => !elsewhere.has(id)), ...here])];
  // outside (an outdoor area acting as a room, #100) the "outdoor" sensors are just the right ones
  const found = ids.filter((id) => id.startsWith("sensor.") && hass.states[id]?.attributes.device_class === dc && !LIMIT_NAME.test(spokenOf(hass, id)) && (room.outdoor || isRoomClimateSensor(hass, id)));
  const sure = found.filter((id) => !MAX_MIN_NAME.test(spokenOf(hass, id)));
  const sensors = sure.length ? sure : found;
  if (sensors.length) return agreeing(hass, sensors, here, ids, key);
  // no sensor of its own: a thermostat of the room tells its temperature (and humidity) too (#478)
  const attr = CLIMATE_ATTRS[key];
  // one that stands in the room on the plan, or is linked to a radiator there, counts without an area as well (#839)
  const all = new Set<string | null | undefined>(ids);
  for (const id of standing) all.add(id);
  return attr ? ([...all] as string[]).filter((id) => id?.startsWith("climate.") && typeof hass.states[id]?.attributes[attr] === "number") : [];
}

/** What a thermostat (climate entity) reports of a room's climate. */
export const CLIMATE_ATTRS: Partial<Record<ClimateKey, string>> = { temperature: "current_temperature", humidity: "current_humidity" };

/** A room climate value of a sensor (its state) or of a thermostat (its current_temperature / current_humidity). */
export function climateReading(hass: HomeAssistant, id: string, key: ClimateKey): number {
  const st = hass.states[id];
  if (id.startsWith("climate.")) {
    const attr = CLIMATE_ATTRS[key];
    // a thermostat without a reading reports null (Number(null) would be 0 degrees)
    const raw = attr ? st?.attributes[attr] : undefined;
    const v = typeof raw === "number" ? raw : Number.NaN;
    // a thermostat reports in Home Assistant's unit
    return key === "temperature" ? toCelsius(v, tempUnit(hass)) : v;
  }
  // an empty state is no reading (Number("") is 0)
  const v = typeof st?.state === "string" && st.state.trim() === "" ? Number.NaN : Number(st?.state);
  return key === "temperature" ? toCelsius(v, st?.attributes.unit_of_measurement) : v;
}

/** Average of a room climate value (null when no sensor reports one). */
/** The temperature unit Home Assistant shows ("°F" with US customary units, else "°C"). */
export function tempUnit(hass: HomeAssistant): "°C" | "°F" {
  return hass.config?.unit_system?.temperature === "°F" ? "°F" : "°C";
}

/** A temperature in °C, from a value in the given unit (°F, K, else taken as °C). */
export function toCelsius(value: number, unit: unknown): number {
  if (unit === "°F") return ((value - 32) * 5) / 9;
  if (unit === "K") return value - 273.15;
  return value;
}

/** A temperature in °C shown in Home Assistant's unit. */
export function fromCelsius(hass: HomeAssistant, celsius: number): number {
  return tempUnit(hass) === "°F" ? (celsius * 9) / 5 + 32 : celsius;
}

/** Average of the room's climate sensors; temperatures always in °C, whatever unit a sensor reports. */
export function roomClimateValue(hass: HomeAssistant, floor: Floor | null, room: Room, key: ClimateKey): number | null {
  const values = roomClimateSensors(hass, floor, room, key)
    .map((id) => climateReading(hass, id, key))
    .filter((v) => Number.isFinite(v));
  return values.length ? values.reduce((a, b) => a + b, 0) / values.length : null;
}

/** Power sensors of a device, in registry order (a shared array: do not change it). */
/** Whether a device is a hub whose entities lie in several areas (one MQTT/KNX device for a whole house). */
export function isHubDevice(hass: HomeAssistant, deviceId: string): boolean {
  return !!hass.entities && registryOf(hass).hubs.has(deviceId);
}

export function powerSensorsOf(hass: HomeAssistant, deviceId: string): string[] {
  if (!hass.entities) return [];
  return registryOf(hass).power.get(deviceId) ?? [];
}

/** Friendly name without a leading area name ("Living room ceiling light" in the Living room -> "ceiling light"). */
export function entityName(hass: HomeAssistant, entityId: string, areaName?: string, dropDevice = false): string {
  const st = hass.states[entityId];
  const entry = hass.entities?.[entityId];
  let name = (st?.attributes.friendly_name as string | undefined) ?? entry?.name ?? entityId;
  // Home Assistant 2026.11: friendly_name is the legacy "device + entity" name; where the device stands apart
  // (the room panel), show the entity's own name as Home Assistant's dialogs do ("Sample switch Ceiling light" -> "Ceiling light") (#484)
  if (dropDevice && entry?.name && entry.device_id) {
    const dev = hass.devices?.[entry.device_id];
    const devName = (dev?.name_by_user || dev?.name || "").trim();
    if (devName && name.toLowerCase() === `${devName} ${entry.name}`.toLowerCase()) name = entry.name;
  }
  if (areaName && name.length > areaName.length + 1 && name.toLowerCase().startsWith(areaName.toLowerCase() + " ")) {
    const rest = name.slice(areaName.length + 1);
    return rest.charAt(0).toUpperCase() + rest.slice(1);
  }
  return name;
}

/**
 * Whether a radiator heats by its own sensor (D637): a valve's work state ("opened", "heating", "on"), a binary
 * sensor, or an opening in percent (above 0); null when the sensor says nothing usable.
 */
export function heatSensorOn(hass: HomeAssistant, ref: EntityRef | undefined): boolean | null {
  if (!ref || ref === "none") return null;
  const st = hass.states[ref];
  if (!st || isUnavailable(st)) return null;
  const s = st.state.toLowerCase();
  if (["on", "open", "opened", "heating", "heat", "true", "active", "running"].includes(s)) return true;
  if (["off", "closed", "idle", "false", "inactive", "standby"].includes(s)) return false;
  const v = Number(s);
  return Number.isFinite(v) ? v > 0 : null;
}

/** An alarm that has gone off: a smoke or CO sensor on, or an alarm panel triggered (#289). */
export function alarmTriggered(st: HassEntity | undefined): boolean {
  if (!st) return false;
  if (st.entity_id.startsWith("alarm_control_panel.")) return st.state === "triggered";
  const cls = st.attributes.device_class;
  return st.entity_id.startsWith("binary_sensor.") && (cls === "smoke" || cls === "carbon_monoxide" || cls === "gas") && st.state === "on";
}

/**
 * A charger's status text read as charging and plugged in. Whole words only: "not_charging", "ready_to_charge" and
 * "charger_free" are no charging, "disconnected" and "unplugged" no car at the cable.
 */
export function chargerStatus(raw: string): { charging: boolean; plugged: boolean } {
  const s = raw.toLowerCase().trim().replace(/[\s-]+/g, "_");
  const not = /(^|_)(not|no|nicht|kein|keine|un|dis)_?(charging|charge|connected|plugged|verbunden|angesteckt)/.test(s);
  const free = /charger_free|^available$|^idle$|frei|abgesteckt|no_car|kein_fahrzeug/.test(s);
  const charging = !not && !/ready_to_charge|charger_|complete|finish|charged|fertig|beendet|voll$|full/.test(s) && /(^|_)(charging|charge|laden|lädt|ladend|lade)($|_)/.test(s);
  const plugged = charging || (!not && !free && /connect|plug|ready|insert|angesteckt|verbunden|wait|paused|suspend|preparing|complete|finish|charged|fertig|full|voll/.test(s));
  return { charging, plugged };
}

export function isUnavailable(st: HassEntity | undefined): boolean {
  return !st || st.state === "unavailable" || st.state === "unknown";
}

/** States of a status sensor (a 3D printer, a washing machine's programme) that mean "it is working". */
const WORKING_STATES = new Set(["run", "cooking", "running", "printing", "prepare", "preparing", "slicing", "heating", "busy", "working", "active", "washing", "rinsing", "spinning", "drying", "cleaning", "in_progress", "in progress", "on"]);

/** Whether a status text means "it is working" (printing, running, washing …). */
export function isWorkingState(state: string | undefined): boolean {
  return !!state && WORKING_STATES.has(state.toLowerCase());
}

/**
 * A smart plug (a switch or input boolean) with a power sensor: the plug is on all day, so the watts say whether the
 * thing behind it runs, not the plug's own state.
 */
export function isMeteredPlug(entity: string | null | undefined, power: number | null): boolean {
  return !!entity && /^(switch|input_boolean)\./.test(entity) && power !== null;
}

/**
 * Whether an item's own display or status light is lit by its linked entity: behind a metered smart plug by the watts
 * (`running`), otherwise while the entity is active. A built-in microwave, an AV receiver, a water pump or an integrated
 * dishwasher lit their display by the plug alone, while everything without a display already went by the watts.
 * Ported from NeonPlan 3D 4.1.0 (MIT, Mastershort).
 */
export function displayOn(st: HassEntity | undefined, metered: boolean, running: boolean): boolean {
  return metered ? running : isActive(st);
}

/**
 * A water heater heats by its own action, a switch that is on, or the power it draws; it is "on" (a faint glow) while
 * its entity is not off. Behind a metered smart plug only the watts count: the plug on alone is neither.
 */
export function waterHeating(st: HassEntity | undefined, watts: number | null, runW: number): { heating: boolean; on: boolean } {
  if (st && isMeteredPlug(st.entity_id, watts)) {
    const heating = (watts ?? 0) > runW;
    return { heating, on: heating };
  }
  const switched = !!st && kindOf(st.entity_id) === "switch" && st.state === "on";
  const heating = st?.attributes.hvac_action === "heating" || switched || (watts ?? 0) > runW;
  return { heating, on: heating || (!!st && !["off", "unavailable", "unknown"].includes(st.state)) };
}

/** Whether an entity is a status sensor (enum states such as running / idle / finish) that furniture can follow. */
export function isStatusSensor(st: HassEntity | undefined): boolean {
  return !!st && st.entity_id.startsWith("sensor.") && st.attributes.device_class === "enum";
}

/**
 * A robot vacuum at work: "cleaning", and the states some integrations report instead ("room_cleaning",
 * "segment_cleaning", "zone_cleaning", "sweeping", "mopping" …) (#470).
 */
export function vacuumCleaning(state: string | undefined): boolean {
  if (!state) return false;
  return state === "cleaning" || /clean|sweep|mop/.test(state.toLowerCase());
}

/** "Active" drives the glow of a device marker: light on, cover open, heating, playing, window open … */
export function isActive(st: HassEntity | undefined): boolean {
  if (!st) return false;
  // a robot vacuum (the pack's robot with its dock): busy while cleaning or on its way back
  if (st.entity_id.startsWith("vacuum.")) return vacuumCleaning(st.state) || st.state === "returning";
  // a robot mower (#605): busy while mowing or on its way back
  if (st.entity_id.startsWith("lawn_mower.")) return st.state === "mowing" || st.state === "returning";
  switch (kindOf(st.entity_id)) {
    case "light":
    case "switch":
    case "fan":
    case "binary":
      return st.state === "on";
    case "cover":
      return st.state === "open" || st.state === "opening";
    case "climate":
      return climateWorking(st);
    case "media":
      return st.state === "playing";
    case "lock":
      return st.state === "unlocked" || st.state === "open";
    case "sensor":
      // a status sensor: a 3D printer printing, a machine running
      return isStatusSensor(st) && isWorkingState(String(st.state));
    case "humidifier":
    case "siren":
    case "remote":
      return st.state === "on";
    case "valve":
      return st.state === "open" || st.state === "opening";
    case "water_heater":
      return st.state !== "off" && !isUnavailable(st);
    case "alarm":
      // armed (any mode), arming, pending or triggered: the panel watches the house
      return st.state !== "disarmed" && !isUnavailable(st);
    case "update":
      // an update waiting to be installed
      return st.state === "on";
    case "timer":
      return st.state === "active";
    case "assist":
      // a voice satellite at work: listening, thinking, answering (#622)
      return st.state === "listening" || st.state === "processing" || st.state === "responding";
    default:
      return false;
  }
}

/**
 * A thermostat heats or cools: by its hvac_action, or (many TRVs report none, #81) while it is in heat mode below its
 * target, in cool mode above it.
 */
export function climateWorking(st: HassEntity): boolean {
  const a = st.attributes;
  if (a.hvac_action !== undefined && a.hvac_action !== null) return a.hvac_action === "heating" || a.hvac_action === "cooling";
  if (typeof a.temperature !== "number" || typeof a.current_temperature !== "number") return false;
  if (st.state === "heat") return a.current_temperature < a.temperature;
  if (st.state === "cool") return a.current_temperature > a.temperature;
  return false;
}

/**
 * A cooktop's operating state (Home Connect and others: "run" cooking, "ready" switched on, "inactive" off):
 * the burners glow while it cooks, faintly while it is ready, not at all when it is off.
 */
export function cooktopLevel(st: HassEntity | undefined, running: boolean): number {
  if (!st || isUnavailable(st)) return running ? 1 : 0;
  const s = String(st.state).toLowerCase();
  if (running || s === "run" || s === "cooking" || s === "on") return 1;
  if (s === "ready" || s === "standby" || s === "pause" || s === "paused") return 0.3;
  return 0;
}

/**
 * An air conditioner by its mode: red heating, blue cooling, green automatic, yellow drying, white fan only –
 * bright while it works (hvac_action), dimmer while it only stands by in that mode; null when off.
 */
export function climateModeGlow(st: HassEntity | undefined): { color: [number, number, number]; level: number } | null {
  if (!st || isUnavailable(st)) return null;
  const mode = String(st.state).toLowerCase();
  if (mode === "off") return null;
  const action = String(st.attributes.hvac_action ?? "").toLowerCase();
  const color: [number, number, number] =
    mode === "heat" ? [1, 0.32, 0.12] : mode === "cool" ? [0.3, 0.65, 1] : mode === "dry" ? [1, 0.85, 0.3] : mode === "fan_only" ? [0.85, 0.92, 1] : [0.3, 1, 0.5];
  const working = ["heating", "cooling", "drying", "fan"].includes(action);
  return { color, level: working || !action ? 1 : 0.45 };
}

/**
 * A lamp that only shows one colour of its light (#mail 10.10.): the glow stays when the light's colour is close to
 * the chosen one (hue within 30°, both clearly coloured), else the lamp stays dark.
 */
export function onlyColor<T extends { color: [number, number, number] }>(glow: T | null, hex: string | null | undefined): T | null {
  if (!glow || !hex || !/^#[0-9a-f]{6}$/i.test(hex)) return glow;
  const want = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number];
  const hs = (c: readonly number[]): [number, number] => {
    const max = Math.max(...c);
    const min = Math.min(...c);
    const d = max - min;
    if (max <= 0 || d / max < 0.25) return [-1, 0];
    const h = max === c[0] ? ((c[1] - c[2]) / d + 6) % 6 : max === c[1] ? (c[2] - c[0]) / d + 2 : (c[0] - c[1]) / d + 4;
    return [h * 60, d / max];
  };
  const [hw] = hs(want);
  const [hl] = hs(glow.color);
  // a white (unsaturated) choice matches a white light, a colour only a colour
  if (hw < 0 || hl < 0) return hw < 0 && hl < 0 ? glow : null;
  const diff = Math.abs(hw - hl);
  return Math.min(diff, 360 - diff) <= 30 ? glow : null;
}

/**
 * How bright a lamp that is on is (1..255); null when it does not say. Some groups and lamps report 0 while they are on:
 * that is no brightness either, so nothing says "1 %" beside a lit lamp (#917).
 */
export const brightnessOf = (a: Record<string, unknown>): number | null => (typeof a.brightness === "number" && a.brightness > 0 ? a.brightness : null);

/** Colour (0..1 channels) and level (0..1) of a light that is on; null when off. */
export function lightGlow(st: HassEntity | undefined, colorFrom?: HassEntity | undefined): { color: [number, number, number]; level: number } | null {
  if (!st || st.state !== "on") return null;
  // a relay switches the light while the bulb itself knows its colour and brightness: read those there
  const a = colorFrom && !["unavailable", "unknown"].includes(colorFrom.state) ? colorFrom.attributes : st.attributes;
  // a perceptual curve: a lamp at 10 % still reads as "on" (0.45), full brightness stays 1
  const bright = brightnessOf(a);
  const level = bright === null ? 1 : 0.2 + 0.8 * Math.sqrt(Math.min(1, bright / 255));
  return { color: lightColor(a) ?? [1, 0.71, 0.28], level }; // no colour: warm neon amber (#ffb547)
}

/**
 * The colour (0..1 channels) a light's attributes report, or null when it reports none (an on/off or dimmer-only
 * light): its rgb colour (Home Assistant fills it for hs, xy and rgbw lights too; hs or xy alone are converted), else
 * its colour temperature in kelvin or mireds (a warm-white bulb, #616).
 */
export function lightColor(a: Record<string, unknown>): [number, number, number] | null {
  const mode = a.color_mode;
  const nums = (v: unknown, n: number): number[] | null => (Array.isArray(v) && v.length >= n && v.slice(0, n).every((x) => typeof x === "number" && Number.isFinite(x)) ? (v as number[]) : null);
  if (mode !== "color_temp" && mode !== "brightness" && mode !== "onoff") {
    const rgb = nums(a.rgb_color, 3);
    if (rgb) return rgb.slice(0, 3).map((c) => Math.min(1, Math.max(0, c / 255))) as [number, number, number];
    const hs = nums(a.hs_color, 2);
    if (hs) return hsToRgb(hs[0], hs[1] / 100);
    const xy = nums(a.xy_color, 2);
    if (xy) return xyToRgb(xy[0], xy[1]);
  }
  if (typeof a.color_temp_kelvin === "number" && a.color_temp_kelvin > 0) return kelvinToRgb(a.color_temp_kelvin);
  if (typeof a.color_temp === "number" && a.color_temp > 0) return kelvinToRgb(1e6 / a.color_temp);
  return null;
}

/** A hue (degrees) and saturation (0..1) at full value as rgb (0..1). */
export function hsToRgb(h: number, s: number): [number, number, number] {
  const sat = Math.min(1, Math.max(0, s));
  const hue = (((h % 360) + 360) % 360) / 60;
  const f = (n: number): number => {
    const k = (n + hue) % 6;
    return 1 - sat * Math.max(0, Math.min(k, 4 - k, 1));
  };
  return [f(5), f(3), f(1)];
}

/** A CIE xy colour at full brightness as rgb (0..1, sRGB, scaled so its brightest channel is 1). */
export function xyToRgb(x: number, y: number): [number, number, number] {
  if (!(y > 0)) return [1, 1, 1];
  const X = x / y;
  const Z = (1 - x - y) / y;
  const lin = [3.2406 * X - 1.5372 - 0.4986 * Z, -0.9689 * X + 1.8758 + 0.0415 * Z, 0.0557 * X - 0.204 + 1.057 * Z].map((c) => Math.max(0, c));
  const max = Math.max(...lin) || 1;
  return lin.map((c) => {
    const v = c / max;
    return v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055;
  }) as [number, number, number];
}

/**
 * What a pack item's glowing part shows for a linked light (#616): null for anything that is not a light that is on
 * (a switch, a sensor, a light that is off: the part keeps its own colour); else the light's level (lightGlow's
 * brightness curve) and its colour, or a null colour when the light reports none (on/off or dimmer only: the part's
 * own colour at the light's level).
 */
export function lightTint(st: HassEntity | undefined): { color: [number, number, number] | null; level: number } | null {
  if (!st || !String(st.entity_id ?? "").startsWith("light.")) return null;
  const g = lightGlow(st);
  return g ? { color: lightColor(st.attributes ?? {}), level: g.level } : null;
}

/** Rough black-body colour for 2000–6500 K, tuned to stay warm and readable on the dark floor. */
export function kelvinToRgb(k: number): [number, number, number] {
  const t = Math.min(1, Math.max(0, (k - 2200) / (6500 - 2200)));
  const warm: [number, number, number] = [1, 0.66, 0.26];
  const cool: [number, number, number] = [0.78, 0.9, 1];
  return [warm[0] + (cool[0] - warm[0]) * t, warm[1] + (cool[1] - warm[1]) * t, warm[2] + (cool[2] - warm[2]) * t];
}

/** Default mounting height of a device marker (metres above the floor). */
export function defaultHeight(kind: DeviceKind, floorHeight: number, mount: LampMount | null = null): number {
  // a wall camera hangs high on the wall, a ceiling camera under the ceiling
  if (kind === "camera") return mount === "ceiling" ? Math.max(0.5, floorHeight - 0.05) : 2.2;
  if (kind === "light" && mount) {
    // markers sit just above floor and table lamps and next to wall lamps
    if (mount === "floor") return 1.95;
    if (mount === "table") return 1.25;
    if (mount === "wall") return 1.95;
  }
  switch (kind) {
    case "light":
      return Math.max(0.5, floorHeight - 0.25);
    case "cover":
      return Math.min(2, floorHeight - 0.3);
    case "climate":
      return 0.6;
    case "media":
      return 0.9;
    case "binary":
    case "sensor":
    case "alarm":
      return 1.4;
    // a robot on the floor: its pin just above it
    case "vacuum":
    case "mower":
      return 0.35;
    case "siren":
      return 2.2;
    default:
      return 1.05;
  }
}

// ------------------------------------------------------------------ automatic placement

function distanceToEdges(p: Vec2, poly: readonly Vec2[]): number {
  let best = Infinity;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const l2 = dx * dx + dz * dz || 1;
    const t = Math.min(1, Math.max(0, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / l2));
    best = Math.min(best, Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dz * t));
  }
  return best;
}

/**
 * Places entities in a room without overlapping each other or the markers already there. Lights go
 * towards the middle, spread out; everything else goes along the walls. The room label at the
 * centroid is kept free. Deterministic, so the same room always gets the same layout.
 */
export function autoPlace(room: Room, entityIds: readonly string[], taken: readonly Vec2[] = []): Placement[] {
  if (room.points.length < 3 || !entityIds.length) return [];
  const poly = room.points;
  const xs = poly.map((p) => p[0]);
  const zs = poly.map((p) => p[1]);
  const x0 = Math.min(...xs);
  const z0 = Math.min(...zs);
  const x1 = Math.max(...xs);
  const z1 = Math.max(...zs);
  const size = Math.min(x1 - x0, z1 - z0);
  const step = Math.max(0.1, Math.min(0.25, size / 8));
  const margin = Math.min(0.35, size / 5);
  const label = centroid(poly);
  const candidates: { p: Vec2; wall: number }[] = [];
  for (let x = x0 + step / 2; x < x1; x += step) {
    for (let z = z0 + step / 2; z < z1; z += step) {
      const p: Vec2 = [x, z];
      if (!pointInPolygon(p, poly)) continue;
      const wall = distanceToEdges(p, poly);
      if (wall < margin) continue;
      candidates.push({ p, wall });
    }
  }
  if (!candidates.length) candidates.push({ p: label, wall: 0 });
  const used: Vec2[] = [...taken];
  const out: Placement[] = [];
  const labelFree = Math.min(0.7, size / 4);
  for (const entity_id of entityIds) {
    const light = kindOf(entity_id) === "light";
    let best = candidates[0].p;
    let bestScore = -Infinity;
    for (const { p, wall } of candidates) {
      const free = used.length ? Math.min(...used.map((q) => Math.hypot(p[0] - q[0], p[1] - q[1]))) : 3;
      const fromLabel = Math.hypot(p[0] - label[0], p[1] - label[1]);
      let score = Math.min(free, 3) * 2;
      if (fromLabel < labelFree && !light) score -= 10;
      // lights prefer the middle of the room, other devices a spot near a wall
      score -= light ? fromLabel * 0.35 : wall * 1.2;
      if (score > bestScore + 1e-9) {
        bestScore = score;
        best = p;
      }
    }
    const p: Vec2 = [Math.round(best[0] * 100) / 100, Math.round(best[1] * 100) / 100];
    used.push(p);
    out.push({ entity_id, x: p[0], z: p[1], y: null, mount: null });
  }
  return out;
}

// ------------------------------------------------------------------ doors and windows

const COVER_CLASSES = new Set([undefined, "shutter", "blind", "awning", "shade", "curtain", "window"]);
const GARAGE_COVERS = new Set(["garage", "gate"]);
const WINDOW_CONTACTS = new Set(["window", "opening"]);
/**
 * An "opening" that is no window: a heating valve or its actuator reports open the same way. Paired with a window, the
 * window stood open in 3D whenever the room heated (#559, NeonPlan 3D 4.0.3). Told by its name.
 */
const NO_WINDOW = /valve|ventil|actuator|aktor|stellantrieb|klep/i;
const A_WINDOW = /window|fenster|raam|fen[eê]tre|finestra|ventana/i;
/** Devices that drive about: what they report open is no door of the house (a vacuum's laser reports "opening", #817). */
const DRIVES = ["vacuum", "lawn_mower"];
/** Whether an entity belongs to a robot vacuum or mower. */
export function onRobot(hass: HomeAssistant, id: string): boolean {
  const device = hass.entities?.[id]?.device_id;
  const domains = device ? registryOf(hass).domains.get(device) : undefined;
  return !!domains && DRIVES.some((d) => domains.has(d));
}

function isWindowContact(hass: HomeAssistant, id: string): boolean {
  const st = hass.states[id];
  const cls = st?.attributes.device_class as string | undefined;
  if (!cls || !WINDOW_CONTACTS.has(cls)) return false;
  if (cls === "window") return true;
  const name = `${id} ${String(st?.attributes.friendly_name ?? "")}`;
  return !NO_WINDOW.test(name) || A_WINDOW.test(name);
}

export interface OpeningEntities {
  cover: string | null;
  contact: string | null;
  tilt: string | null;
  /** Contact and tilt sensor of the second leaf of a double door or window. */
  contact2?: string | null;
  tilt2?: string | null;
  /** A sensor with the blind's position while it moves (0–100 % or 0–1, open = high). */
  position?: string | null;
  positionInverted?: boolean;
  /** A window's motor (a cover, public #7): it moves the sash itself, not the blind; and whether it tilts it. */
  motor?: string | null;
  motorTilts?: boolean;
  /** A window hinged at the bottom only: whatever says it is open tilts it. */
  tiltOnly?: boolean;
  /** The cover reports its slats' tilt the other way round (0 = open). */
  slatInvert?: boolean;
  /** A sensor with the sash's tilt angle (degrees), with the angle that counts as fully tilted, an offset and the sign. */
  tiltAngle?: string | null;
  tiltMax?: number | null;
  tiltOffset?: number | null;
  tiltInvert?: boolean;
  /** A door without a sensor is drawn closed. */
  shut?: boolean;
  /** How far it stands open while no sensor says so (0–1); null or missing: as its kind does. */
  rest?: number | null;
  /** A door's smart lock. */
  lock?: string | null;
  /** The contacts report the other way round (on = closed). */
  contactInvert?: boolean;
}

/** Pairs openings with entities in order; with `shared`, a single entity serves all openings. */
function pair(openings: Opening[], ids: string[], shared = false): Map<string, string> {
  const out = new Map<string, string>();
  if (!ids.length) return out;
  openings.forEach((o, i) => {
    const id = shared && ids.length === 1 ? ids[0] : ids[i];
    if (id) out.set(o.id, id);
  });
  return out;
}

/**
 * What the contact sensors of every door, window and garage door used to be matched with automatically: the sensors
 * of the room's area, in the order the openings sit on the room outline. NOT used to draw any more (#203, linking a
 * sensor is manual); only the one-off migration (opening-links.ts) reads it, to save the pairs a home shows as
 * explicit links. Openings that already have a contact (or "none") are included: they still take their turn in the
 * order, as before.
 */
export function legacyContactPairs(hass: HomeAssistant, floors: readonly Floor[]): Map<string, string> {
  const out = new Map<string, string>();
  for (const floor of floors) {
    for (const room of floor.rooms) {
      const own = floor.openings.filter((o) => o.room_id === room.id).sort((a, b) => a.edge - b.edge || a.offset - b.offset);
      if (!own.length) continue;
      const ids = areaEntities(hass, room.area_id).filter((id) => !onRobot(hass, id));
      const cls = (id: string) => hass.states[id]?.attributes.device_class as string | undefined;
      const binary = (ok: (c: string | undefined) => boolean) => ids.filter((id) => kindOf(id) === "binary" && ok(cls(id)));
      const pairs = [
        pair(own.filter((o) => o.type === "window"), ids.filter((id) => kindOf(id) === "binary" && isWindowContact(hass, id))),
        pair(own.filter((o) => o.type === "door"), binary((c) => c === "door")),
        pair(own.filter((o) => o.type === "garage"), binary((c) => c === "garage_door")),
      ];
      for (const m of pairs) for (const [openingId, id] of m) out.set(openingId, id);
    }
  }
  return out;
}

/** The covers that are window motors (public #7): they open a window, so they are no blind and no "all down" moves them. */
export function windowMotors(floors: readonly Floor[], roofWindows: readonly RoofWindow[] = []): Set<string> {
  return new Set([...floors.flatMap((f) => f.openings), ...roofWindows].flatMap((o) => (o.window && o.window !== "none" ? [o.window] : [])));
}

/**
 * Entities of every door and window: set by hand, or (when null, covers only) matched automatically with the
 * covers of the room's area. Contact sensors are never matched automatically (#203).
 */
export function openingEntities(hass: HomeAssistant, floors: readonly Floor[]): Map<string, OpeningEntities> {
  const out = new Map<string, OpeningEntities>();
  const pick = (ref: string | null, auto: string | undefined) => (ref === "none" ? null : (ref ?? auto ?? null));
  const link = (o: Opening, autoC?: string): OpeningEntities => {
    const cover = pick(o.cover, autoC);
    // a fixed window never opens and panels that slide or fold never tilt: what the window before it had linked is silent
    const action = openingAction(o);
    const fixed = action === "fixed" || isHole(o);
    const level = !!action && action !== "awning";
    return {
      cover,
      contact: fixed ? null : pick(o.contact, undefined),
      tilt: o.tilt === "none" || level ? null : o.tilt,
      // (a stable door: its upper half)
      contact2: !fixed && (o.leaves === 2 || action === "stable") && o.contact2 && o.contact2 !== "none" ? o.contact2 : null,
      // a smart lock on a door, or on a terrace door (a window down to the floor, #645)
      lock: !fixed && (o.type === "door" || (o.type === "window" && o.sill <= 0.01)) && o.lock && o.lock !== "none" ? o.lock : null,
      tilt2: !level && o.leaves === 2 && o.tilt2 && o.tilt2 !== "none" ? o.tilt2 : null,
      // the blind's position sensor only counts with a blind: one left behind after the drive was set to "none" (or
      // from a window turned into a door) would otherwise lower a roller shutter over a plain door (#682)
      position: cover && kindOf(cover) === "cover" && o.position && o.position !== "none" ? o.position : null,
      positionInverted: !!o.position_inverted,
      ...(o.slat_invert ? { slatInvert: true } : {}),
      tiltAngle: !level && o.tilt_angle && o.tilt_angle !== "none" ? o.tilt_angle : null,
      tiltMax: o.tilt_max ?? null,
      tiltOffset: o.tilt_offset ?? null,
      tiltInvert: !!o.tilt_invert,
      shut: !!o.shut,
      ...(o.open_rest != null && restsOpen(o) ? { rest: Math.min(1, Math.max(0, o.open_rest / 100)) } : {}),
      ...(o.contact_invert ? { contactInvert: true } : {}),
      ...(!fixed && o.type === "window" && o.window && o.window !== "none" ? { motor: o.window, motorTilts: o.window_moves === "tilt" } : {}),
      ...(tiltsOnly(o) ? { tiltOnly: true } : {}),
    };
  };
  const motors = windowMotors(floors);
  for (const floor of floors) {
    for (const room of floor.rooms) {
      const own = floor.openings.filter((o) => o.room_id === room.id).sort((a, b) => a.edge - b.edge || a.offset - b.offset);
      if (!own.length) continue;
      const ids = areaEntities(hass, room.area_id);
      const cls = (id: string) => hass.states[id]?.attributes.device_class as string | undefined;
      const covers = ids.filter((id) => kindOf(id) === "cover" && COVER_CLASSES.has(cls(id)) && !motors.has(id));
      const windows = own.filter((o) => o.type === "window");
      const garages = own.filter((o) => o.type === "garage");
      // one blind for the whole room (e.g. a group) serves every window; a sensor belongs to one window
      const autoCover = pair(windows, covers, true);
      const autoGarageCover = pair(garages, ids.filter((id) => kindOf(id) === "cover" && GARAGE_COVERS.has(cls(id) ?? "")));
      for (const o of own) {
        const autoC = o.type === "window" ? autoCover : o.type === "garage" ? autoGarageCover : null;
        out.set(o.id, link(o, autoC?.get(o.id)));
      }
    }
    // an opening in a free wall that stands outside every room (outer walls drawn with the wall tool, rooms
    // without walls of their own) has no area to look in: only the entities chosen by hand drive it (#367)
    for (const o of floor.openings) if (!out.has(o.id)) out.set(o.id, link(o));
  }
  return out;
}

const POSITION_WORDS: [RegExp, "open" | "tilted" | "closed"][] = [
  [/^(tilted|tilt)/i, "tilted"],
  [/^(open|opened|on)$/i, "open"],
  [/^(closed|close|off)$/i, "closed"],
];

/**
 * Position of a window or door from its contact: plain contacts (on = open), handle sensors with
 * three states ("open" / "tilted" / "closed") and contacts that tell it in a
 * window_state attribute (HomematicIP). Null when the sensor gives no answer.
 */
export function windowPosition(st: HassEntity | undefined): "open" | "tilted" | "closed" | null {
  if (!st || isUnavailable(st)) return null;
  const attr = st.attributes.window_state;
  for (const value of [typeof attr === "string" ? attr : null, st.state]) {
    if (!value) continue;
    const hit = POSITION_WORDS.find(([re]) => re.test(value.trim()));
    if (hit) return hit[1];
  }
  return null;
}

/** Lock states that leave the door unlocked (Nuki's "open" is unlatched). */
const LOCK_OPEN_STATES = new Set(["unlocked", "unlocking", "open", "opening"]);

/**
 * A garage door's drive that only gives a pulse (#677): a switch the opener turns off again by itself, or a button.
 * It is pressed on a tap; the door's state comes from its contact.
 */
export function isPulseDrive(id: string | null | undefined): boolean {
  return !!id && /^(switch|button|input_button)\./.test(id);
}

/** Door leaves without a contact sensor stand half open, so the doorway stays readable. */
export const DOOR_DEFAULT_OPEN = 0.5;

/**
 * Visual state of an opening from its entities. Windows: sash open or tilted, blind closed fraction.
 * Doors: leaf open (contact) or half open. Garage doors: closed fraction from the cover or contact.
 */
export function openingState(
  hass: HomeAssistant,
  e: OpeningEntities,
  type: Opening["type"] = "window",
): { open: number; open2: number; tilt: number; tilt2: number; cover: number | null; slats?: number | null; sensed: boolean; unlocked?: boolean; lock?: LockLook } {
  const s = openingLeaves(hass, e, type);
  // the door's smart lock as the door shows it (#622): a badge on the leaf, its frame tinted; locked while the door
  // stands open (its contact says so) is a warning, as is a jammed lock
  const lockSt = e.lock ? hass.states[e.lock] : undefined;
  const look = lockSt ? lockLook(lockSt.state, s.sensed && (s.open > 0.05 || s.open2 > 0.05)) : null;
  return look ? { ...s, lock: look } : s;
}

/** How far a motor holds a window open, 0 to 1: its position, else fully or not at all; null while it does not answer. */
export function motorOpen(st: HassEntity | undefined): number | null {
  if (!st || isUnavailable(st)) return null;
  const pos = st.attributes.current_position;
  return typeof pos === "number" ? Math.min(1, Math.max(0, pos / 100)) : st.state === "open" || st.state === "opening" ? 1 : 0;
}

function openingLeaves(
  hass: HomeAssistant,
  e: OpeningEntities,
  type: Opening["type"],
): { open: number; open2: number; tilt: number; tilt2: number; cover: number | null; slats?: number | null; sensed: boolean; unlocked?: boolean } {
  // a drive that only gives a pulse (a switch, a button) reports nothing about the door: the contact does (#677)
  if (e.cover && isPulseDrive(e.cover)) e = { ...e, cover: null, position: null };
  // the door's smart lock: unlocked (or unlatched) gives the leaf a soft glow at its edge (#682)
  const lockSt = e.lock ? hass.states[e.lock] : undefined;
  const lockOpen = !!lockSt && LOCK_OPEN_STATES.has(lockSt.state) ? { unlocked: true } : {};
  const on = (id: string | null | undefined) => !!id && hass.states[id]?.state === "on";
  const known = (id: string | null | undefined) => !!id && !!hass.states[id] && !isUnavailable(hass.states[id]);
  const raw = (id: string | null | undefined) => (id ? windowPosition(hass.states[id]) : null);
  // "Kontakt umkehren": a contact that reports open as closed and the other way round (#329); tilted stays tilted
  const pos = (id: string | null | undefined) => {
    const p = raw(id);
    return e.contactInvert && id && id !== e.tilt && id !== e.tilt2 && p !== "tilted" && p ? (p === "open" ? "closed" : "open") : p;
  };
  // the second leaf of a double door or window stays closed without a sensor; it tilts like the first
  const tilted2 = on(e.tilt2) || pos(e.tilt2) === "tilted" || pos(e.contact2) === "tilted";
  const open2 = pos(e.contact2) === "open" && !tilted2 ? 1 : 0;
  // a separate tilt sensor, or a handle sensor that reports "tilted" itself
  let tilted = on(e.tilt) || pos(e.tilt) === "tilted" || pos(e.contact) === "tilted";
  // a tilt angle sensor tilts the sash as far as it reports (a share of the angle that counts as fully tilted)
  let tiltFrac = tilted ? 1 : 0;
  const angleRaw = e.tiltAngle ? Number(hass.states[e.tiltAngle]?.state) : NaN;
  if (Number.isFinite(angleRaw)) {
    const angle = (angleRaw - (e.tiltOffset ?? 0)) * (e.tiltInvert ? -1 : 1);
    tiltFrac = Math.min(1, Math.max(0, angle / (e.tiltMax || 15)));
    if (tiltFrac < 0.08) tiltFrac = 0;
    tilted = tiltFrac > 0;
  }
  const open = pos(e.contact) === "open" && !tilted ? 1 : 0;
  let cover: number | null = null;
  const c = e.cover ? hass.states[e.cover] : undefined;
  const live = livePosition(hass, e.position);
  if (live !== null) cover = e.positionInverted ? live : 1 - live;
  else if (c && !isUnavailable(c)) {
    const pos = c.attributes.current_position;
    if (typeof pos === "number") cover = 1 - Math.min(100, Math.max(0, pos)) / 100;
    else cover = c.state === "closed" ? 1 : c.state === "opening" || c.state === "closing" ? 0.5 : 0;
  } else if (e.cover) cover = 0;
  // a venetian blind or Raffstore: how far its slats stand open (1 = level, 0 = shut)
  const slatsOpen = c && !isUnavailable(c) ? slatTilt(c, !!e.slatInvert) : null;
  const slats = slatsOpen === null ? {} : { slats: slatsOpen / 100 };
  if (type === "door") {
    const p = pos(e.contact);
    // a cover that is a gate, garage door or door is the door itself (a sliding gate on a sliding door): it moves the
    // leaf – as far as its position says – and no blind is drawn (#544); the contact still wins when there is one
    if (cover !== null && c && DOOR_COVERS.has(String(c.attributes.device_class ?? ""))) {
      const leaf = p === null ? 1 - cover : p === "closed" ? 0 : 1;
      return { open: leaf, open2: pos(e.contact2) === "open" ? 1 : 0, tilt: 0, tilt2: 0, cover: null, sensed: true, ...lockOpen };
    }
    // a door with a roller shutter (front door, French window, sliding door): the blind comes down over it
    return { open: p === null ? (e.shut ? 0 : DOOR_DEFAULT_OPEN) : p === "closed" ? 0 : 1, open2: pos(e.contact2) === "open" ? 1 : 0, tilt: 0, tilt2: 0, cover, ...slats, sensed: p !== null || cover !== null, ...lockOpen };
  }
  if (type === "garage") {
    // a garage door without a cover shows its contact: open or closed (read like a door's, so text states and
    // a window_state attribute count too)
    const p = pos(e.contact);
    const sensed = cover !== null || p !== null;
    if (cover === null) cover = p === null || p === "closed" ? 1 : 0;
    return { open: 0, open2: 0, tilt: 0, tilt2: 0, cover, sensed };
  }
  const sash = { open, open2, tilt: tiltFrac, tilt2: tilted2 ? 1 : 0 };
  // the window's motor (public #7): the sash stands as far as it reports; opened by hand, its sensor still says so
  const motor = motorOpen(e.motor ? hass.states[e.motor] : undefined);
  if (motor) Object.assign(sash, e.motorTilts ? { open: 0, tilt: motor } : { open: motor, tilt: 0 });
  // hinged at the bottom only: open is tilted
  if (e.tiltOnly) Object.assign(sash, { tilt: Math.max(sash.tilt, sash.open), tilt2: Math.max(sash.tilt2, sash.open2), open: 0, open2: 0 });
  return { ...sash, cover, ...slats, sensed: motor !== null || known(e.contact) || known(e.tilt) || Number.isFinite(angleRaw), ...lockOpen };
}

/** The openings that can stand open without a sensor: doors, garage doors and glass down to the floor that opens. */
export function restsOpen(o: Opening): boolean {
  if (o.type !== "window") return !isHole(o) && o.style !== "passage";
  return o.sill < 0.1 && o.style !== "glass_wall" && openingAction(o) !== "fixed" && !tiltsOnly(o);
}

/**
 * The state as the 3D view draws it: while nothing says how the leaf stands, it stands as far open as its `rest` says
 * (2.14.1). Only drawn so: warnings, lists and answers go by openingState, which knows only what a sensor told.
 */
export function drawnOpening(hass: HomeAssistant, e: OpeningEntities, type: Opening["type"] = "window"): ReturnType<typeof openingState> & { rest?: boolean } {
  const s = openingState(hass, e, type);
  // a door's blind (its `cover`) says nothing about its leaf; its drive does, and then no blind is left
  const known = type === "door" ? (!!e.contact && windowPosition(hass.states[e.contact]) !== null) || (s.sensed && s.cover === null) : s.sensed;
  if (e.rest == null || known) return s;
  if (type === "garage") return { ...s, cover: 1 - e.rest, rest: true };
  return { ...s, open: e.rest, open2: e.contact2 ? s.open2 : e.rest, rest: true };
}

/**
 * Whether an opening stands open, as the 3D view draws it: a sash or leaf turned, a garage door up. A garage door's
 * `cover` says how far it is DOWN (1 = closed), so it stands open below 0.98 – read the other way round it counted
 * every closed garage door as open (#1261). Without a sensor a garage door is closed. A tilted window is not "open".
 */
export function openingOpen(s: ReturnType<typeof openingState>, type: Opening["type"]): boolean {
  if (type === "garage") return (s.cover ?? 1) < 0.98;
  return s.open > 0.02 || s.open2 > 0.02;
}

/**
 * How far the slats of a cover stand open (0–100, 100 = level), as it reports them – or turned round for an
 * integration that reports 0 for open slats. Null for a cover without slats.
 */
export function slatTilt(st: HassEntity | undefined, invert = false): number | null {
  const t = st?.attributes.current_tilt_position;
  if (typeof t !== "number" || !Number.isFinite(t)) return null;
  const v = Math.min(100, Math.max(0, t));
  return invert ? 100 - v : v;
}

/** Whether a window of the plan turns this cover's slats round ("Invert slats"). */
export function slatsInverted(building: Pick<Building, "floors"> | null | undefined, entityId: string): boolean {
  return !!building?.floors.some((f) => f.openings.some((o) => o.cover === entityId && !!o.slat_invert));
}

/**
 * Open fraction from a separate position sensor (Homematic "level" and the like): a percentage
 * (unit "%" or a value above 1) or a fraction 0–1; null when unknown.
 */
function livePosition(hass: HomeAssistant, id: string | null | undefined): number | null {
  const st = id ? hass.states[id] : undefined;
  if (!st || isUnavailable(st)) return null;
  const v = Number(st.state);
  if (!Number.isFinite(v)) return null;
  const percent = st.attributes.unit_of_measurement === "%" || v > 1;
  return Math.min(1, Math.max(0, percent ? v / 100 : v));
}

// ------------------------------------------------------------------ grouping by device

export interface DeviceGroup {
  /** The device's main entity (the one carrying the device name), or the entity itself. */
  primary: string;
  /** Further entities of the same device (indicators, effects, extra channels, …). */
  others: string[];
}

/**
 * Groups entities by device. The main entity is the one without a name of its own (Home Assistant's
 * convention for a device's main feature); otherwise the first in kind order. Groups keep the order
 * of their main entities in `ids`.
 */
export function groupByDevice(hass: HomeAssistant, ids: readonly string[]): DeviceGroup[] {
  const byDevice = new Map<string, string[]>();
  const order: string[] = [];
  for (const id of ids) {
    // a camera is never folded under another entity of its device: a UniFi camera names all its entities, so its
    // status light or motion sensor would become the main one and the camera land behind "+N more" (#517)
    const device = kindOf(id) === "camera" ? `camera:${id}` : (hass.entities?.[id]?.device_id ?? `entity:${id}`);
    let list = byDevice.get(device);
    if (!list) {
      byDevice.set(device, (list = []));
      order.push(device);
    }
    list.push(id);
  }
  const groups = order.map((device) => {
    const list = byDevice.get(device)!;
    const main = list.find((id) => !hass.entities?.[id]?.name) ?? list[0];
    return { primary: main, others: list.filter((id) => id !== main) };
  });
  const rank = new Map(ids.map((id, i) => [id, i]));
  return groups.sort((a, b) => rank.get(a.primary)! - rank.get(b.primary)!);
}

/** Main entities only (one per device). */
export function primaryEntities(hass: HomeAssistant, ids: readonly string[]): string[] {
  return groupByDevice(hass, ids).map((g) => g.primary);
}

// ------------------------------------------------------------------ furniture links

/** Name patterns of the entities that belong to electric furniture. */
/** A towel rail takes only a thermostat named for it: the room's own belongs to its radiator (#675). */
const TOWEL_RAIL_NAME = /(towel|handtuch)/i;
const FURNITURE_NAMES: Record<string, RegExp> = {
  robot_vacuum: /(vacuum|robo|roomba|roborock|dreame|ecovacs|deebot)/i,
  tv_board: /\b(tv|television|fire ?tv|apple ?tv|chromecast|shield)/i,
  tv_wall: /\b(tv|television|fire ?tv|apple ?tv|chromecast|shield)/i,
  desk: /\b(pc|computer|desktop|monitor|workstation)/i,
  fridge: /(fridge|freezer)/i,
  fridge_smart: /(fridge|freezer)/i,
  stove: /(cooktop|stove|induction|hob)/i,
  kitchen_tall: /(oven)/i,
  dishwasher: /(dishwasher)/i,
  washer: /(washer|washing)/i,
  dryer: /(dryer)/i,
  kitchen: /(coffee|kettle)/i,
  island: /(induction|cooktop|hob)/i,
  sink: /(dishwasher)/i,
  radiator: /(radiator|thermostat|climate|trv)/i,
  ac_unit: /(air ?con|aircon|airco|split|\bac\b|clim)/i,
  awning: /(awning|shade|store|zonnescherm)/i,
};
/** A camera item's camera among the room's (#81). */
const CAMERA_NAMES = /(cam|doorbell|door|entry|cctv)/i;
const MEDIA_FURNITURE = new Set(["tv_board", "tv_wall"]);

/** Whether a screen picture rule matches now: the state or attribute equals the value, or contains it (3+ chars); "*" always. */
export function pictureRuleMatches(hass: HomeAssistant, rule: { entity: string; attribute?: string | null; state: string }): boolean {
  const st = hass.states[rule.entity];
  if (!st) return false;
  const raw = rule.attribute ? st.attributes[rule.attribute] : st.state;
  if (raw === undefined || raw === null) return false;
  const value = String(raw).toLowerCase();
  const want = rule.state.trim().toLowerCase();
  return rule.state.trim() === "*" || value === want || (want.length >= 3 && value.includes(want));
}

/**
 * The rules in the order the editor shows them: grouped by entity and attribute, the groups by their first rule. A
 * value added to an earlier group was kept behind the later groups, so a later entity won (#948).
 */
export function rulesInOrder<T extends { entity: string; attribute?: string | null }>(rules: readonly T[]): T[] {
  const groups = new Map<string, T[]>();
  for (const r of rules) {
    const key = `${r.entity}\u0000${r.attribute ?? ""}`;
    groups.set(key, [...(groups.get(key) ?? []), r]);
  }
  return [...groups.values()].flat();
}

/** Furniture with a screen that shows a media player: the built-in TVs, or a pack item with a screen part. */
export function isMediaFurniture(type: string): boolean {
  return MEDIA_FURNITURE.has(type) || !!packScreen(type);
}
/**
 * Whether a furniture type is a television (#362): the built-in TV items, or a pack item with a screen whose family
 * or tags say TV / television (the Ambilight and Frame TVs). A monitor, projector screen or smart display is no TV.
 */
export function isTvItemType(type: string): boolean {
  if (type === "tv" || type === "tv_board" || type === "tv_wall") return true;
  if (!packScreen(type)) return false;
  const info = packInfo(type);
  return /(^|_)(tv|television)(_|$)/.test(info?.family ?? "") || (info?.tags ?? []).some((t) => /^(tv|television)$/i.test(t));
}
/** Furniture with a screen that can show a media player or a picture rule (media furniture and the desk's monitor). */
export function hasScreen(type: string): boolean {
  return isMediaFurniture(type) || type === "desk" || type === "fridge_smart";
}

/** A sensor that senses someone (motion, occupancy, presence): its pin sends out waves instead of glowing like a lamp (#648). */
export function sensesPresence(st: { entity_id: string; attributes?: Record<string, unknown> } | undefined): boolean {
  return !!st && st.entity_id.startsWith("binary_sensor.") && ["motion", "occupancy", "presence"].includes(String(st.attributes?.device_class));
}

/** Entities that ask before they are switched: placed devices, furniture links and roof window blinds marked "confirm". */
export function confirmEntities(hass: HomeAssistant, floors: readonly Floor[], roofWindows: readonly RoofWindow[] = []): Set<string> {
  const out = new Set<string>();
  // a roof window's blind marked "ask first" (#648)
  for (const w of roofWindows) if (w.confirm && w.cover && w.cover !== "none") out.add(w.cover);
  const links = furnitureEntities(hass, floors);
  const openings = floors.some((f) => f.openings.some((o) => o.confirm)) ? openingEntities(hass, floors) : null;
  for (const floor of floors) {
    for (const p of floor.placements) if (p.confirm) out.add(p.entity_id);
    // blinds and garage doors of openings marked "ask first"
    for (const o of floor.openings) {
      const cover = o.confirm ? openings?.get(o.id)?.cover : null;
      if (cover && cover !== "none") out.add(cover);
      if (o.confirm && o.window && o.window !== "none") out.add(o.window);
    }
    for (const f of floor.furniture) {
      const e = f.confirm ? links.get(f.id)?.entity : null;
      if (e && e !== "none") out.add(e);
      // a wall switch or socket asks before switching any of its gangs
      if (f.confirm) for (const g of f.gangs ?? []) if (g.entity && g.entity !== "none") out.add(g.entity);
    }
  }
  return out;
}

/** An awning's cover right now: how far it is out (0 … 1, when known) and whether it is running out or in. */
export interface AwningState {
  /** Position 0 (in) … 1 (fully out); null while only "opening"/"closing" is known. */
  out: number | null;
  /** Running: +1 out, -1 in, 0 standing. */
  moving: -1 | 0 | 1;
  /** Seconds for a full run (to move along while no position is reported). */
  time: number;
}

/**
 * Awnings: their cover's position (or that of a separate position sensor), and whether they run. A cover that only
 * reports open/closed and opening/closing moves along in 3D at its set run time.
 */
export function awningStates(hass: HomeAssistant, floors: readonly Floor[], links?: ReadonlyMap<string, { entity: string | null }>): Map<string, AwningState> {
  const out = new Map<string, AwningState>();
  for (const floor of floors)
    for (const f of floor.furniture) {
      // a motorised curtain or roll-down screen from a pack follows its cover the same way (#511)
      if (f.type !== "awning" && !packMotion(f.type)) continue;
      // `links`: the cover found by itself when the field is left on "Automatic" – the editor named it, a tap worked
      // it, but the awning in 3D never moved
      const picked = f.entity ?? links?.get(f.id)?.entity ?? null;
      const id = picked && picked !== "none" ? picked : null;
      const st = id ? hass.states[id] : undefined;
      const time = f.awning_time ?? 20;
      if (!st || isUnavailable(st)) {
        out.set(f.id, { out: 0, moving: 0, time });
        continue;
      }
      const flip = (v: number) => (f.awning_invert ? 1 - v : v);
      // a live position sensor (0–100 % or 0–1, like a blind's) wins over the cover's own position
      const live = livePosition(hass, f.awning_position && f.awning_position !== "none" ? f.awning_position : null);
      const raw = st.attributes.current_position;
      const moving: -1 | 0 | 1 = st.state === "opening" ? (f.awning_invert ? -1 : 1) : st.state === "closing" ? (f.awning_invert ? 1 : -1) : 0;
      if (live !== null) out.set(f.id, { out: flip(live), moving: 0, time });
      else if (typeof raw === "number" && Number.isFinite(raw)) out.set(f.id, { out: flip(Math.min(1, Math.max(0, raw / 100))), moving: 0, time });
      else if (moving) out.set(f.id, { out: null, moving, time });
      // without a position: open (a cover) or on (a switch that drives it) is fully out
      else out.set(f.id, { out: flip(st.state === "open" || st.state === "on" ? 1 : 0), moving: 0, time });
    }
  return out;
}

/** Smart fridges: which of their doors stand open now (a door sensor reporting "on" or "open"). */
export function fridgeDoors(hass: HomeAssistant, floors: readonly Floor[]): Map<string, { left: boolean; right: boolean }> {
  const open = (id: EntityRef | undefined) => {
    if (!id || id === "none") return false;
    const s = hass.states[id]?.state;
    return s === "on" || s === "open";
  };
  const out = new Map<string, { left: boolean; right: boolean }>();
  for (const floor of floors) for (const f of floor.furniture) if (f.type === "fridge_smart") out.set(f.id, { left: open(f.door_left), right: open(f.door_right) });
  return out;
}
/** Name hints for picking a lamp's light (a light that fits the name wins, otherwise any free one). */
const LAMP_NAMES: Record<string, RegExp> = {
  lamp_ceiling: /(ceiling|main)/i,
  lamp_downlight: /(spot|downlight|recessed)/i,
  lamp_spot: /(spot)/i,
  lamp_panel: /(panel|ceiling)/i,
  lamp_uplight: /(uplight|floor)/i,
  lamp_bollard: /(garden|path|bollard|outdoor)/i,
  lamp_garden: /(garden|spot|outdoor|tree)/i,
  lamp_pendant: /(pendant|dining)/i,
  lamp_fan: /(ventilator|fan|ceiling)/i,
  lamp_floor: /(floor)/i,
  lamp_table: /(table|bedside|reading)/i,
  lamp_wall: /(wall)/i,
  led_strip: /(led|strip|band)/i,
};

export interface FurnitureLinks {
  entity: string | null;
  power: string | null;
}

function isPower(hass: HomeAssistant, id: string): boolean {
  return id.startsWith("sensor.") && hass.states[id]?.attributes.device_class === "power";
}

/**
 * Names of a power that stands still: what a device is made for or may take at most ("Nominal real power" of a UPS,
 * "Rated power" and "Power limit" of an inverter). It is never what the device uses now.
 */
const RATED_POWER =
  /\b(nominal|rated|rating|nennleistung|(max(imum|imal\w*)?|min(imum|imal\w*)?)( (charg\w*|discharg\w*|output|input|ac|dc|active|apparent|real|pv|grid))? (power|leistung|watt\w*)|(power|leistung) (limit|max(imum)?|min(imum)?|threshold)|limit power)\b/i;

/** A power sensor that measures, and so may be taken without asking. One chosen by hand always counts. */
export function isLivePower(hass: HomeAssistant, id: string): boolean {
  return isPower(hass, id) && !RATED_POWER.test(spokenOf(hass, id));
}

const CHARGER = /\b(wall ?box|zappi|ohme|ev|car charg\w*|vehicle charg\w*|charge ?point)\b/i;
/** What a charger measures besides the car: the mains, the sun, one of its clamps. */
const CHARGER_CLAMP = /\b(grid|mains|import\w*|export\w*|generat\w*|internal load|ct ?\d*)\b/i;
const spokenOf = (hass: HomeAssistant, id: string) => `${hass.states[id]?.attributes.friendly_name ?? ""} ${id.replace(/[._]/g, " ")}`;
/** A car's charger by its name. */
export const isCharger = (hass: HomeAssistant, id: string): boolean => CHARGER.test(spokenOf(hass, id));
/** A power reading of a charger that is not the car: its grid clamp said 6.7 kW while the car took nothing (#810). */
export const isChargerClamp = (hass: HomeAssistant, id: string): boolean => isCharger(hass, id) && CHARGER_CLAMP.test(spokenOf(hass, id));

/**
 * Power sensor of an entity: the entity itself, or a power sensor of the same device. On a hub (one device for a
 * whole house, its entities in several areas) only a power sensor in the entity's own area counts, else every light
 * of the house would get the first meter of the hub (#243).
 */
export function powerSensorOf(hass: HomeAssistant, entityId: string): string | null {
  if (isPower(hass, entityId)) return entityId;
  // a motion, door or presence sensor uses no power worth a pin: the meter of its device (a wired presence sensor,
  // a hub) belongs to something else, and the pin said "3 W" at a motion sensor (#337)
  if (entityId.startsWith("binary_sensor.")) return null;
  const device = hass.entities?.[entityId]?.device_id;
  if (!device) return null;
  const hub = isHubDevice(hass, device);
  const area = entityAreaId(hass, entityId);
  const list = powerSensorsOf(hass, device).filter((e) => e !== entityId && !isChargerClamp(hass, e));
  if (!list.length) return null;
  // the entity's own meter first: PowerCalc names it after the entity (sensor.<light>_power) ...
  const own = `sensor.${entityId.slice(entityId.indexOf(".") + 1)}_power`;
  if (list.includes(own)) return own;
  // ... or after its name ("Licht Bad Decke power" for the light "Bad Decke"): each meter goes to the entity of the
  // device whose name it carries - the longest one, so "Kueche Insel power" is not the meter of "Kueche" (#527)
  const label = (id: string) => String(hass.states[id]?.attributes.friendly_name ?? "").trim().toLowerCase();
  const named = (meter: string, id: string): number => {
    const obj = id.slice(id.indexOf(".") + 1);
    const name = label(id);
    if (obj.length >= 4 && meter.slice(meter.indexOf(".") + 1).includes(obj)) return obj.length;
    return name.length >= 4 && label(meter).includes(name) ? name.length : 0;
  };
  const siblings = list.length > 1 || hub ? Object.values(hass.entities ?? {}).filter((e) => e.device_id === device && !e.entity_id.startsWith("sensor.")).map((e) => e.entity_id) : [entityId];
  const ownerOf = (meter: string): string | null => {
    let best: string | null = null;
    let score = 0;
    for (const id of siblings) {
      const n = named(meter, id);
      if (n > score) [best, score] = [id, n];
    }
    return best;
  };
  const owners = new Map(list.map((m) => [m, ownerOf(m)]));
  const mine = list.find((m) => owners.get(m) === entityId);
  if (mine) return mine;
  // then one in the same area; a meter filed under another room, or named after another entity of the device,
  // belongs to that one (#743)
  const free = list.filter((m) => owners.get(m) === null);
  const same = free.find((e) => area !== null && entityAreaId(hass, e) === area);
  if (same || hub) return same ?? null;
  return free.find((e) => area === null || entityAreaId(hass, e) === null || entityAreaId(hass, e) === area) ?? null;
}

/**
 * Entities of electric furniture: set by hand, or (when null) found in the area of the room the item
 * stands in: the TV's media player (a TV first), otherwise an entity whose name fits the item; the
 * power sensor comes from the same device or a sensor whose name fits. Each entity is used once.
 */
export function furnitureEntities(hass: HomeAssistant, floors: readonly Floor[]): Map<string, FurnitureLinks> {
  const out = new Map<string, FurnitureLinks>();
  for (const floor of floors) {
    // entities set by hand and devices placed in the plan (an Echo Show in the corner) are taken
    const used = new Set<string>([...floor.furniture.flatMap((f) => [f.entity, f.power]), ...floor.placements.map((p) => p.entity_id)].filter((v): v is string => !!v && v !== "none"));
    for (const f of floor.furniture) {
      const lamp = f.type in LAMP_NAMES;
      const heating = isThermostatItem(f.type);
      const camera = isCameraItem(f.type);
      const pattern = lamp
        ? LAMP_NAMES[f.type]
        : (FURNITURE_NAMES[f.type] ?? (isRobotVacuum(f.type) ? FURNITURE_NAMES.robot_vacuum : isPlainTowelRail(f.type) ? TOWEL_RAIL_NAME : heating ? FURNITURE_NAMES.radiator : camera ? CAMERA_NAMES : undefined));
      if (!pattern && f.entity == null && f.power == null) continue;
      // an awning hangs outside: the terrace or garden area it stands over counts as its room (#688)
      const room =
        floor.rooms.find((r) => r.points.length >= 3 && pointInPolygon([f.x, f.z], r.points)) ??
        (f.type === "awning" ? outdoorZones(floor).find((z) => pointInPolygon([f.x, f.z], z.points)) : undefined);
      const ids = room ? primaryEntities(hass, areaEntities(hass, room.area_id)) : [];
      const name = (id: string) => `${id} ${entityName(hass, id)}`;
      let entity: string | null = f.entity === "none" ? null : (f.entity ?? null);
      if (f.entity == null) {
        const free = ids.filter((id) => !used.has(id));
        if (lamp) {
          const lights = free.filter((id) => kindOf(id) === "light");
          entity = lights.find((id) => pattern.test(name(id))) ?? lights[0] ?? null;
        } else if (isRobotVacuum(f.type)) {
          // vacuums are no device kind of their own: look them up in the room's area directly
          const area = room?.area_id ?? null;
          entity = Object.keys(hass.entities ?? {}).find((id) => id.startsWith("vacuum.") && !used.has(id) && !hiddenInHa(hass, id) && entityAreaId(hass, id) === area) ?? null;
        } else if (camera) {
          // a camera item (#81): the room's camera whose name fits, else its only one
          const cams = free.filter((id) => kindOf(id) === "camera");
          entity = cams.find((id) => pattern.test(name(id))) ?? (cams.length === 1 ? cams[0] : null);
        } else if (heating || f.type === "ac_unit") {
          const climates = free.filter((id) => kindOf(id) === "climate");
          entity = climates.find((id) => pattern.test(name(id))) ?? (isPlainTowelRail(f.type) ? null : climates[0]) ?? null;
        } else if (isMediaFurniture(f.type)) {
          const media = free.filter((id) => kindOf(id) === "media");
          // a TV takes the TV (or any player of the room); a monitor or a smart speaker model only one whose name fits
          entity =
            media.find((id) => hass.states[id]?.attributes.device_class === "tv") ??
            media.find((id) => pattern?.test(name(id))) ??
            (MEDIA_FURNITURE.has(f.type) ? (media[0] ?? null) : null);
        } else if (f.type === "awning") {
          // an awning runs on a cover (#688): one whose name says awning, else none (a roller blind is no awning)
          entity = free.find((id) => id.startsWith("cover.") && (pattern?.test(name(id)) || hass.states[id]?.attributes.device_class === "awning")) ?? null;
        } else if (pattern) {
          entity = free.find((id) => ["switch", "media", "fan"].includes(kindOf(id) ?? "") && pattern.test(name(id))) ?? null;
        }
        if (entity) used.add(entity);
      }
      let power: string | null = f.power === "none" ? null : (f.power ?? null);
      if (f.power == null) {
        power = entity ? powerSensorOf(hass, entity) : null;
        if (!power && pattern && room && !lamp) {
          const all = areaEntities(hass, room.area_id);
          power = all.find((id) => isLivePower(hass, id) && !used.has(id) && pattern.test(name(id))) ?? null;
        }
        if (power) used.add(power);
      }
      if (entity || power) out.set(f.id, { entity, power });
    }
  }
  return out;
}

/** An access point's status (D582): online, offline, or null when nothing says (unknown). */
export function apOnline(st: HassEntity | undefined): boolean | null {
  if (!st) return null;
  const s = String(st.state).toLowerCase();
  if (s === "unavailable") return false;
  if (s === "unknown" || s === "") return null;
  return !["off", "disconnected", "offline", "not_home", "disabled", "down", "isolated"].includes(s);
}

/** How fast a ceiling fan's blades turn (0–1): its percentage while it is on, a middle speed when it reports none. */
export function fanSpeed(st: HassEntity | undefined): number {
  if (!st || st.state !== "on") return 0;
  const pct = st.attributes.percentage;
  return typeof pct === "number" && Number.isFinite(pct) ? Math.max(0, Math.min(1, pct / 100)) : 0.6;
}

/**
 * Whether a media player lights the screen of the furniture it is linked to (a TV, a smart display): while it plays,
 * is paused or buffers, and while it is "on" (many TV integrations never report more than that). "idle" is dark (a
 * Music Assistant player with nothing queued, a cast target waiting), except on a player that says it is a TV (Android
 * TV, Fire TV report "idle" on their home screen); off, standby, unavailable and unknown are dark (#584, ported from
 * NeonPlan 3D 4.0.8 / #1417).
 */
export function mediaScreenLit(st: HassEntity | undefined): boolean {
  if (!st) return false;
  if (st.state === "idle") return st.attributes.device_class === "tv";
  return ["playing", "paused", "buffering", "on"].includes(st.state);
}

/** Glow colour of a TV screen for the app that is running (brand colours of common apps). */
export function appColor(st: HassEntity | undefined): [number, number, number] | null {
  if (!st || st.state === "off" || st.state === "standby" || isUnavailable(st)) return null;
  const a = st.attributes;
  const text = `${a.app_name ?? ""} ${a.source ?? ""} ${a.app_id ?? ""}`.toLowerCase();
  if (text.includes("netflix")) return [0.9, 0.04, 0.08];
  if (text.includes("youtube")) return [1, 0.1, 0.15];
  if (text.includes("prime") || text.includes("amazon")) return [0.1, 0.6, 0.95];
  if (text.includes("disney")) return [0.2, 0.35, 1];
  if (text.includes("spotify")) return [0.12, 0.85, 0.4];
  if (text.includes("zdf") || text.includes("ard") || text.includes("mediathek")) return [1, 0.5, 0.1];
  return [0.22, 0.88, 1];
}

/** What the furniture and the openings of a floor are linked to: worked out once for whoever asks for all of its rooms. */
export type FloorLinks = { furniture: ReturnType<typeof furnitureEntities>; openings: ReturnType<typeof openingEntities> };
export const floorLinks = (hass: HomeAssistant, floor: Floor): FloorLinks => ({ furniture: furnitureEntities(hass, [floor]), openings: openingEntities(hass, [floor]) });

/**
 * Entities of a room's panel: what the plan shows in the room (placed devices, lamps and furniture
 * with their entities, blinds, contacts and locks of its doors and windows) plus the ones picked for the
 * panel. `more` are the other entities of the room's area, offered on request.
 */
export function roomPanelEntities(hass: HomeAssistant, floor: Floor, room: Room, roofWindows: readonly RoofWindow[] = [], links: FloorLinks = floorLinks(hass, floor)): { shown: string[]; more: string[] } {
  const inRoom = inZone(floor, room);
  const { furniture, openings } = links;
  const shown = [
    ...floor.placements.filter((p) => inRoom(p.x, p.z)).map((p) => p.entity_id),
    ...floor.furniture.filter((f) => inRoom(f.x, f.z)).flatMap((f) => [furniture.get(f.id)?.entity, furniture.get(f.id)?.power]),
    ...floor.openings.filter((o) => o.room_id === room.id).flatMap((o) => {
      const e = openings.get(o.id);
      return e ? [e.motor, e.cover, e.contact, e.tilt, e.contact2, e.tilt2, e.lock] : [];
    }),
    // the roof windows over the room (#482)
    ...roofWindows.flatMap((w) => [w.window, w.cover, w.contact, w.tilt]),
    ...(room.panel ?? []),
  ].filter((id): id is string => !!id && !!hass.states[id]);
  // entities the editor hid for this room stay out of the panel altogether
  const hidden = new Set(room.hidden ?? []);
  const unique = [...new Set(shown)].filter((id) => !hidden.has(id));
  const set = new Set(unique);
  return { shown: unique, more: areaEntities(hass, room.area_id).filter((id) => !set.has(id) && !hidden.has(id)) };
}

const ROOM_KEYS = /(^|_)(current_room|current_segment|current_area)($|_)/;

// ------------------------------------------------------------------ Cars: the car on a parking spot

/** The car's entities, every role resolved: the chosen one, else one found on the car's device. */
export interface CarEntities {
  soc: string | null;
  range: string | null;
  charging: string | null;
  plugged: string | null;
  lock: string | null;
  climate: string | null;
  tracker: string | null;
}

const CAR_ROLE_PATTERNS: Record<keyof CarEntities, RegExp> = {
  soc: /(^|_)(soc|state_of_charge|battery_level|battery|akku)($|_)/,
  range: /(^|_)(range|remaining_range)($|_)/,
  charging: /(charging|charge_power|charger_power)/,
  plugged: /(plug|cable|connected)/,
  lock: /(lock)/,
  climate: /(climat|preheat|precondition|hvac)/,
  tracker: /./,
};

/** The entities of the car's Home Assistant device: the chosen device entity's siblings, else the presence entity's. */
export function carEntities(hass: HomeAssistant, f: Pick<Furniture, "entity" | "car">): CarEntities {
  const c = f.car ?? {};
  const pick = (ref: string | null | undefined) => (ref && ref !== "none" ? ref : null);
  const seed = pick(c.device) ?? pick(f.entity);
  const device = seed ? hass.entities?.[seed]?.device_id : null;
  const siblings = device && hass.entities ? Object.values(hass.entities).filter((e) => e.device_id === device).map((e) => e.entity_id) : [];
  const key = (id: string) => `${id} ${(hass.states[id]?.attributes.friendly_name as string | undefined) ?? ""} ${hass.entities?.[id]?.translation_key ?? ""}`.toLowerCase().replace(/[\s-]+/g, "_");
  const find = (role: keyof CarEntities, domains: string[], extra?: (id: string) => boolean) =>
    siblings.find((id) => domains.includes(id.split(".")[0]) && CAR_ROLE_PATTERNS[role].test(key(id)) && (!extra || extra(id))) ?? null;
  const unit = (id: string) => String(hass.states[id]?.attributes.unit_of_measurement ?? "");
  const dc = (id: string) => String(hass.states[id]?.attributes.device_class ?? "");
  return {
    soc: pick(c.soc) ?? siblings.find((id) => id.startsWith("sensor.") && dc(id) === "battery") ?? find("soc", ["sensor"], (id) => unit(id) === "%"),
    range: pick(c.range) ?? find("range", ["sensor"], (id) => /km|mi/.test(unit(id))) ?? find("range", ["sensor"]),
    charging: pick(c.charging) ?? find("charging", ["sensor"], (id) => /^k?W$/.test(unit(id))) ?? find("charging", ["binary_sensor", "switch"]),
    plugged: pick(c.plugged) ?? siblings.find((id) => id.startsWith("binary_sensor.") && dc(id) === "plug") ?? find("plugged", ["binary_sensor"]),
    lock: pick(c.lock) ?? siblings.find((id) => id.startsWith("lock.")) ?? find("lock", ["binary_sensor"]),
    climate: pick(c.climate) ?? siblings.find((id) => id.startsWith("climate.")) ?? find("climate", ["switch", "binary_sensor"]),
    tracker: pick(c.tracker) ?? siblings.find((id) => id.startsWith("device_tracker.")) ?? null,
  };
}

/** What the car reports right now (null for anything it does not tell). */
export interface CarState {
  entities: CarEntities;
  soc: number | null;
  range: number | null;
  rangeUnit: string;
  /** Charging power in W when a power sensor reports it. */
  chargingW: number | null;
  charging: boolean;
  plugged: boolean | null;
  locked: boolean | null;
  climateOn: boolean | null;
  /** Where the car is when not at home (the tracker's zone), null at home or unknown. */
  away: string | null;
}

/**
 * Whether the car's lock entity says locked (null when it cannot tell): a lock, a binary_sensor of class lock
 * ("on" means unlocked, as in Home Assistant), a text sensor like BMW's door lock state ("LOCKED", "SECURED",
 * "UNLOCKED", "SELECTIVE_LOCKED", #369) or a switch or helper that is "on" while locked.
 */
export function carLocked(st: HassEntity): boolean | null {
  const id = st.entity_id;
  const state = String(st.state).toLowerCase().trim();
  if (id.startsWith("lock.")) return state === "locked";
  if (id.startsWith("binary_sensor.")) return st.attributes.device_class === "lock" ? state === "off" : state === "on";
  if (id.startsWith("sensor.")) {
    if (/^(locked|secured|double_locked)$/.test(state)) return true;
    if (/^(unlocked|unsecured|selective_locked|partially_locked|open)$/.test(state)) return false;
    return null;
  }
  return state === "on";
}

export function carState(hass: HomeAssistant, f: Pick<Furniture, "entity" | "car">): CarState {
  const e = carEntities(hass, f);
  const st = (id: string | null) => (id ? hass.states[id] : undefined);
  const num = (id: string | null) => {
    const v = Number(st(id)?.state);
    return id && Number.isFinite(v) ? v : null;
  };
  const soc = num(e.soc);
  const range = num(e.range);
  const chargeSt = st(e.charging);
  const chargeUnit = String(chargeSt?.attributes.unit_of_measurement ?? "");
  const chargingW = chargeSt && /^k?W$/.test(chargeUnit) ? (num(e.charging) ?? 0) * (chargeUnit === "kW" ? 1000 : 1) : null;
  const charging = chargingW !== null ? chargingW > 50 : !!chargeSt && ["on", "charging", "laden"].includes(chargeSt.state.toLowerCase());
  const plugSt = st(e.plugged);
  const lockSt = st(e.lock);
  const climSt = st(e.climate);
  const trackSt = st(e.tracker);
  const trackState = trackSt?.state.toLowerCase() ?? "";
  return {
    entities: e,
    soc: soc !== null ? Math.max(0, Math.min(100, soc)) : null,
    range,
    rangeUnit: String(st(e.range)?.attributes.unit_of_measurement ?? "km"),
    chargingW,
    charging,
    plugged: plugSt ? plugSt.state === "on" : null,
    locked: lockSt ? carLocked(lockSt) : null,
    climateOn: climSt ? (climSt.entity_id.startsWith("climate.") ? climSt.state !== "off" && climSt.state !== "unavailable" : climSt.state === "on") : null,
    away: trackSt && trackState !== "home" && !isUnavailable(trackSt) ? (trackState === "not_home" ? "" : trackSt.state) : null,
  };
}

/** Whether a car tells enough for a card of its own (a tracker alone does not). */
export const hasCarCard = (car: CarState): boolean => car.soc !== null || car.range !== null || car.locked !== null || car.climateOn !== null;

/** Every entity a car's state hangs on (to watch for changes). */
export function carWatched(hass: HomeAssistant, floors: readonly Floor[]): string[] {
  return floors.flatMap((fl) => fl.furniture.filter(isLinkedCar).flatMap((f) => Object.values(carEntities(hass, f)))).filter((id): id is string => !!id);
}

/** The sensor naming the room a robot vacuum cleans: the chosen one, else one of the vacuum's device. */
export function robotRoomSensor(hass: HomeAssistant, vacuum: string | null, chosen: string | null | undefined): string | null {
  if (chosen === "none") return null;
  if (chosen) return chosen;
  const device = vacuum ? hass.entities?.[vacuum]?.device_id : null;
  if (!device || !hass.entities) return null;
  for (const e of Object.values(hass.entities)) {
    if (e.device_id !== device || !e.entity_id.startsWith("sensor.")) continue;
    if (ROOM_KEYS.test(e.translation_key ?? "") || ROOM_KEYS.test(e.entity_id.split(".")[1])) return e.entity_id;
  }
  return null;
}

/** A name compared without case, accents, spaces or punctuation ("Salle à manger" = "salle_a_manger"). */
export function roomKey(name: string): string {
  return name
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ß/g, "ss")
    .replace(/[^a-z0-9]/g, "");
}

/** The room a robot reports (sensor state, else the vacuum's current_room attribute), matched by room or area name. */
export function robotRoom<R extends { name: string; area_id?: string | null }>(hass: HomeAssistant, rooms: readonly R[], vacuum: string | null, sensor: string | null): R | null {
  const attrs = vacuum ? hass.states[vacuum]?.attributes : undefined;
  // the sensor first; when it names no room of the plan, what the vacuum itself says (#470)
  for (const raw of [sensor ? hass.states[sensor]?.state : undefined, attrs?.current_room, attrs?.room, attrs?.current_segment]) {
    const room = roomNamed(hass, rooms, raw);
    if (room) return room;
  }
  return null;
}

/**
 * The room a robot's name for it means ("Kitchen", "kitchen", the area's id): the room named exactly so, else one whose
 * name holds it or is held by it. `match` asks for one of the two only.
 */
export function roomNamed<R extends { name: string; area_id?: string | null }>(hass: HomeAssistant, rooms: readonly R[], raw: unknown, match?: "exact" | "loose"): R | null {
  if (typeof raw !== "string" || !raw || raw === "unknown" || raw === "unavailable") return null;
  const want = roomKey(raw);
  if (!want) return null;
  const names = (r: R) => [r.name, r.area_id ?? "", (r.area_id && hass.areas?.[r.area_id]?.name) || ""].map(roomKey).filter(Boolean);
  return (
    (match !== "loose" ? rooms.find((r) => names(r).includes(want)) : undefined) ??
    (match !== "exact" ? rooms.find((r) => names(r).some((n) => n.length >= 3 && (n.includes(want) || want.includes(n)))) : undefined) ??
    null
  );
}

/**
 * The room a robot with maps of several floors reports, on whichever floor it lies (idea: akobza, upstream 1132):
 * one dock, and the robot is carried to another floor. The dock's floor comes first, then the others in the order
 * given - a room named exactly so anywhere before a room merely named alike, so "Bad" upstairs does not catch
 * "Bad unten". Floors in `skip` are left out: they have a dock of their own for this vacuum, which shows it there.
 */
export function robotRoomAcross<F extends { id: string; rooms: readonly { name: string; area_id?: string | null }[] }>(
  hass: HomeAssistant,
  floors: readonly F[],
  dockFloor: string,
  vacuum: string | null,
  sensor: string | null,
  skip: ReadonlySet<string> = new Set(),
): { floor: F; room: F["rooms"][number] } | null {
  const attrs = vacuum ? hass.states[vacuum]?.attributes : undefined;
  const order = [...floors.filter((f) => f.id === dockFloor), ...floors.filter((f) => f.id !== dockFloor && !skip.has(f.id))];
  for (const raw of [sensor ? hass.states[sensor]?.state : undefined, attrs?.current_room, attrs?.room, attrs?.current_segment]) {
    for (const match of ["exact", "loose"] as const) {
      for (const floor of order) {
        const room = roomNamed<F["rooms"][number]>(hass, floor.rooms, raw, match);
        if (room) return { floor, room };
      }
    }
  }
  return null;
}

/** Covers that are doors rather than blinds: a central "close all" leaves them alone. */
const DOOR_COVERS = new Set(["garage", "gate", "door"]);

/** The service a favourite runs when tapped: scenes and scripts start, buttons are pressed, the rest toggles. */
export function favoriteCall(entityId: string): [domain: string, service: string] {
  const domain = entityId.split(".")[0];
  if (domain === "scene" || domain === "script") return [domain, "turn_on"];
  if (domain === "automation") return [domain, "trigger"];
  if (domain === "button" || domain === "input_button") return [domain, "press"];
  return ["homeassistant", "toggle"];
}

/**
 * Opens a path inside Home Assistant without a reload, the way its own navigate() does: the new history entry
 * names the page it came from (`from`), so a subview's back arrow goes back here and not to the dashboard's first view (#484).
 */
export function haNavigate(path: string): void {
  if (path === location.pathname + location.search) return;
  history.pushState({ from: location.pathname }, "", path);
  window.dispatchEvent(new CustomEvent("location-changed", { bubbles: true, composed: true, detail: { replace: false } }));
}

/**
 * Run an own button (D143) from an element inside the dashboard: navigate, more-info, a service, or a
 * DOM event – "ll-custom" is what Home Assistant's fire-dom-event sends, and browser_mod listens for it.
 */
export function runButton(hass: HomeAssistant, from: HTMLElement, b: { action: string; target?: string | null; data?: Record<string, unknown> | null }, failed: (error: string) => string): void {
  const target = b.target?.trim() ?? "";
  if (b.action === "navigate") {
    if (isPath(target)) haNavigate(target);
  } else if (b.action === "more_info" && target) {
    from.dispatchEvent(new CustomEvent("hass-more-info", { detail: { entityId: target }, bubbles: true, composed: true }));
  } else if (b.action === "service" && target.includes(".")) {
    const [domain, service] = target.split(".", 2);
    // a refused service shows the notice of `failed` instead of failing silently (#208)
    callServiceSafe(hass, domain, service, b.data ?? {}, failed);
  } else if (b.action === "fire_dom_event") {
    from.dispatchEvent(new CustomEvent("ll-custom", { detail: b.data ?? {}, bubbles: true, composed: true }));
  }
}
