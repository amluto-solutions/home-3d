// What any entity says on a tile of the first screen (#860), in a word or two, and the sign and the colour it has there: a
// sensor its number with its unit, a timer what is left of it, a person where they are. Pure code.

import { isUnavailable } from "./devices.ts";
import { degrees } from "./home-state.ts";
import { translate } from "./i18n.ts";
import { deviceWords } from "./own-buttons.ts";
import { formatDateTime, formatTime, timeStyleOf } from "./time-text.ts";
import type { HassEntity, HomeAssistant } from "./types.ts";

interface Formatters {
  formatEntityState?(st: HassEntity): string;
  formatEntityAttributeValue?(st: HassEntity, attribute: string): string;
}

const domainOf = (id: string): string => id.slice(0, id.indexOf("."));
const capital = (s: string): string => s.charAt(0).toLocaleUpperCase() + s.slice(1);
const two = (n: number): string => String(n).padStart(2, "0");

/** "1:04:09" or "4:09". */
function length(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  const [h, m] = [Math.floor(s / 3600), Math.floor((s % 3600) / 60)];
  return h ? `${h}:${two(m)}:${two(s % 60)}` : `${m}:${two(s % 60)}`;
}

/** Its words change by themselves each second. */
export const ticks = (st: HassEntity | undefined): boolean => !!st && st.entity_id.startsWith("timer.") && st.state === "active";

/** How an entity is, or one of its attributes, as Home Assistant words it. */
export function stateWords(hass: HomeAssistant, id: string, attribute?: string | null, now = Date.now()): string {
  const st = hass.states[id];
  if (!st || st.state === "unavailable") return translate(hass, "home_no_answer");
  const f = hass as Formatters;
  if (attribute) {
    const v = st.attributes[attribute];
    if (v === undefined || v === null || v === "") return "–";
    return f.formatEntityAttributeValue?.(st, attribute) ?? (Array.isArray(v) ? v.join(", ") : String(v));
  }
  const a = st.attributes;
  const domain = domainOf(id);
  if (ticks(st) && typeof a.finishes_at === "string") return length((Date.parse(a.finishes_at) - now) / 1000);
  if (domain === "weather") {
    const word = capital(f.formatEntityState?.(st) ?? st.state.replace(/[-_]/g, " "));
    return typeof a.temperature === "number" ? `${degrees(hass, a.temperature, 0)} · ${word}` : word;
  }
  if (a.device_class === "timestamp" || ["button", "input_button", "scene", "event"].includes(domain)) {
    const at = Date.parse(st.state);
    if (Number.isFinite(at)) return new Date(at).toDateString() === new Date(now).toDateString() ? formatTime(at, timeStyleOf(hass)) : formatDateTime(at, timeStyleOf(hass));
  }
  // these say what their "on" means ("Wet", "Update available"), so not only On or Off
  if (["binary_sensor", "update", "sensor", "person", "device_tracker"].includes(domain)) return capital(f.formatEntityState?.(st) ?? st.state.replace(/_/g, " ") + (a.unit_of_measurement ? ` ${String(a.unit_of_measurement)}` : ""));
  return st.state === "unknown" ? "–" : deviceWords(hass, id);
}

/** A number is what one reads first; the name stands small beside it. */
export const isNumber = (st: HassEntity | undefined): boolean => !!st && (domainOf(st.entity_id) === "weather" || (/^(sensor|number|input_number|counter)\./.test(st.entity_id) && st.state.trim() !== "" && Number.isFinite(Number(st.state))));

/** Home Assistant's "problem" sensors: on is bad news. */
const BAD = new Set(["problem", "safety", "smoke", "gas", "carbon_monoxide", "moisture", "tamper", "battery", "heat", "cold"]);

/** Is it on (its sign has the colour), or does it ask for a look? */
export function tone(st: HassEntity | undefined): "lit" | "warn" | null {
  if (isUnavailable(st)) return null;
  const { state, entity_id: id, attributes: a } = st!;
  switch (domainOf(id)) {
    case "binary_sensor":
      return state === "on" ? (BAD.has(String(a.device_class)) ? "warn" : "lit") : null;
    case "person":
    case "device_tracker":
      return state === "home" ? "lit" : null;
    case "update":
    case "calendar":
      return state === "on" ? "lit" : null;
    case "timer":
      return state === "active" ? "lit" : null;
    default:
      return null;
  }
}

const BY_CLASS: Record<string, string> = {
  temperature: "thermometer",
  humidity: "water-percent",
  power: "flash",
  energy: "lightning-bolt",
  battery: "battery",
  illuminance: "brightness-5",
  carbon_dioxide: "molecule-co2",
  pressure: "gauge",
  timestamp: "clock-outline",
  duration: "progress-clock",
  monetary: "cash",
  gas: "meter-gas",
  water: "water",
  wind_speed: "weather-windy",
  precipitation: "weather-rainy",
  door: "door",
  garage_door: "garage",
  window: "window-closed",
  opening: "square-outline",
  motion: "motion-sensor",
  occupancy: "motion-sensor",
  presence: "motion-sensor",
  smoke: "smoke-detector",
  moisture: "water-alert",
  problem: "alert-circle-outline",
};
const BY_DOMAIN: Record<string, string> = {
  person: "account",
  device_tracker: "map-marker",
  number: "ray-vertex",
  input_number: "ray-vertex",
  counter: "counter",
  select: "format-list-bulleted",
  input_select: "format-list-bulleted",
  text: "form-textbox",
  input_text: "form-textbox",
  timer: "timer-outline",
  update: "package-up",
  calendar: "calendar",
  sun: "white-balance-sunny",
  vacuum: "robot-vacuum",
  lawn_mower: "robot-mower",
  fan: "fan",
  humidifier: "air-humidifier",
  water_heater: "water-boiler",
  valve: "pipe-valve",
  lock: "lock",
  alarm_control_panel: "shield-home",
  siren: "bullhorn",
  remote: "remote",
  todo: "clipboard-list",
  event: "eye-check",
  image: "image",
  zone: "map-marker-radius",
  date: "calendar",
  time: "clock-outline",
  datetime: "calendar-clock",
  input_datetime: "calendar-clock",
};
const SKY: Record<string, string> = { sunny: "sunny", "clear-night": "night", cloudy: "cloudy", fog: "fog", hail: "hail", lightning: "lightning", "lightning-rainy": "lightning-rainy", partlycloudy: "partly-cloudy", pouring: "pouring", rainy: "rainy", snowy: "snowy", "snowy-rainy": "snowy-rainy", windy: "windy", "windy-variant": "windy-variant" };

/** The sign (a Material Design name) of an entity: the one it was given, else that of its kind; null: the tile's own drawing does. */
export function signOf(st: HassEntity | undefined): string | null {
  if (!st) return null;
  const own = st.attributes.icon;
  if (typeof own === "string" && own.startsWith("mdi:")) return own.slice(4);
  const domain = domainOf(st.entity_id);
  if (domain === "weather") return `weather-${SKY[st.state] ?? "partly-cloudy"}`;
  if (domain === "sensor" || domain === "binary_sensor") return BY_CLASS[String(st.attributes.device_class)] ?? (isNumber(st) ? "gauge" : "eye");
  return BY_DOMAIN[domain] ?? null;
}
