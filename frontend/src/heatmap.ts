// Heatmap: the floors take colours from the values of the room sensors (temperature, humidity, CO₂, PM2.5, VOC,
// light and noise), spread smoothly between the sensors (heat-field.ts, #623).

import { areaEntities, climateReading, isRoomClimateSensor, roomClimateSensors, type ClimateKey } from "./devices.ts";
import { inZone, labelPoint, type Building, type Floor, type Room } from "./model.ts";
import type { HeatSample } from "./heat-field.ts";
import type { HomeAssistant } from "./types.ts";

import { HEAT_CLASSES, HEAT_COLOR_MODES, HEAT_MODES, heatModeOf, type HeatColorMode, type HeatMode } from "./heat-modes.ts";

export { HEAT_COLOR_MODES, HEAT_MODES, heatModeOf, type HeatColorMode, type HeatMode };

type Rgb = [number, number, number];

interface HeatScale {
  /** The unit the values are coloured and shown in (temperatures: shown in Home Assistant's unit). */
  unit: string;
  /** Colour stops: value and colour; the legend shows them evenly spaced. */
  stops: [number, Rgb][];
}

const GOOD: Rgb = [0.3, 0.9, 0.5];
const FAIR: Rgb = [1, 0.85, 0.3];
const POOR: Rgb = [1, 0.5, 0.2];
const BAD: Rgb = [1, 0.25, 0.25];
const VERY_BAD: Rgb = [0.75, 0.3, 0.95];

/**
 * Colour stops per mode. Air quality goes from green (good) through yellow and orange to red (and purple where it is
 * hazardous): CO₂ by the usual ventilation guidance, PM2.5 by the WHO guideline (15 µg/m³ a day) and the UK bands,
 * VOC (total, µg/m³) by the German Umweltbundesamt's TVOC levels (300 / 1000 / 3000 / 10000). Light goes from dark blue
 * through warm to white (50 lx dim, 300-500 lx for reading and work), noise from calm blue-green to red (85 dB).
 */
export const HEAT_SCALES: Record<HeatColorMode, HeatScale> = {
  temperature: {
    unit: "°C",
    stops: [
      [17, [0.24, 0.48, 1]],
      [20.5, [0.2, 0.9, 0.7]],
      [23, [1, 0.75, 0.25]],
      [25.5, [1, 0.32, 0.2]],
    ],
  },
  humidity: {
    unit: "%",
    stops: [
      [30, [1, 0.6, 0.2]],
      [45, [0.3, 0.9, 0.5]],
      [60, [0.2, 0.8, 1]],
      [75, [0.3, 0.4, 1]],
    ],
  },
  co2: {
    unit: "ppm",
    stops: [
      [450, GOOD],
      [800, FAIR],
      [1200, POOR],
      [1600, BAD],
    ],
  },
  pm25: {
    unit: "µg/m³",
    stops: [
      [5, GOOD],
      [15, FAIR],
      [35, POOR],
      [55, BAD],
      [150, VERY_BAD],
    ],
  },
  voc: {
    unit: "µg/m³",
    stops: [
      [100, GOOD],
      [300, FAIR],
      [1000, POOR],
      [3000, BAD],
      [10000, VERY_BAD],
    ],
  },
  illuminance: {
    unit: "lx",
    stops: [
      [0, [0.14, 0.18, 0.5]],
      [50, [0.45, 0.35, 0.85]],
      [200, [0.95, 0.6, 0.3]],
      [500, [1, 0.87, 0.4]],
      [1000, [1, 1, 0.85]],
    ],
  },
  noise: {
    unit: "dB",
    stops: [
      [30, [0.25, 0.7, 0.95]],
      [40, GOOD],
      [55, FAIR],
      [70, POOR],
      [85, BAD],
    ],
  },
};

const CLIMATE_MODES: ReadonlySet<string> = new Set<ClimateKey>(["temperature", "humidity", "co2"]);

/** Colour of a value on a scale (clamped to the first and last stop). */
export function heatColor(mode: HeatColorMode, value: number): Rgb {
  const stops = HEAT_SCALES[mode].stops;
  if (value <= stops[0][0]) return stops[0][1];
  for (let i = 1; i < stops.length; i++) {
    const [v1, c1] = stops[i];
    const [v0, c0] = stops[i - 1];
    if (value <= v1) {
      const t = (value - v0) / (v1 - v0);
      return [c0[0] + (c1[0] - c0[0]) * t, c0[1] + (c1[1] - c0[1]) * t, c0[2] + (c1[2] - c0[2]) * t];
    }
  }
  return stops[stops.length - 1][1];
}

/**
 * A sensor's value in the scale's unit; NaN when it reports none. VOC as parts (ppb, ppm) or mg/m³ is turned into
 * µg/m³ with the usual TVOC factor (1 ppb ≈ 4.5 µg/m³).
 */
export function heatReading(hass: HomeAssistant, id: string, mode: HeatColorMode): number {
  if (CLIMATE_MODES.has(mode)) return climateReading(hass, id, mode as ClimateKey);
  const st = hass.states[id];
  const raw = typeof st?.state === "string" && st.state.trim() !== "" ? Number(st.state) : Number.NaN;
  if (mode !== "voc" || !Number.isFinite(raw)) return raw;
  const unit = String(st?.attributes.unit_of_measurement ?? "").toLowerCase();
  if (unit === "ppb") return raw * 4.5;
  if (unit === "ppm") return raw * 4500;
  if (unit === "mg/m³" || unit === "mg/m3") return raw * 1000;
  return raw;
}

/**
 * The sensors a room's value is read from. Temperature, humidity and CO₂ follow the room's own choice and the
 * area's primary sensors (roomClimateSensors); the other kinds take the room sensors of that device class in the
 * room's area and those placed in the room (an area sensor placed in another room counts there).
 */
export function heatSensors(hass: HomeAssistant, floor: Floor | null, room: Room, mode: HeatColorMode): string[] {
  if (CLIMATE_MODES.has(mode)) return roomClimateSensors(hass, floor, room, mode as ClimateKey);
  const classes = HEAT_CLASSES[mode];
  const inRoom = inZone(floor, room);
  const placed = floor?.placements.filter((p) => p.entity_id.startsWith("sensor.")) ?? [];
  const here = placed.filter((p) => inRoom(p.x, p.z)).map((p) => p.entity_id);
  const elsewhere = new Set(placed.filter((p) => !inRoom(p.x, p.z)).map((p) => p.entity_id));
  const ids = [...new Set([...areaEntities(hass, room.area_id).filter((id) => !elsewhere.has(id)), ...here])];
  return ids.filter((id) => id.startsWith("sensor.") && classes.includes(String(hass.states[id]?.attributes.device_class)) && (room.outdoor || isRoomClimateSensor(hass, id)));
}

/** Average value of a room's sensors of a kind; null when none reports one. */
export function roomHeatValue(hass: HomeAssistant, floor: Floor | null, room: Room, mode: HeatColorMode): number | null {
  const values = heatSensors(hass, floor, room, mode)
    .map((id) => heatReading(hass, id, mode))
    .filter((v) => Number.isFinite(v));
  return values.length ? values.reduce((a, b) => a + b, 0) / values.length : null;
}

/** Average sensor value per room (rooms without a matching sensor are left out). */
export function roomValues(hass: HomeAssistant, building: Building, mode: HeatColorMode): Map<string, number> {
  const out = new Map<string, number>();
  for (const floor of building.floors) {
    for (const room of floor.rooms) {
      const value = roomHeatValue(hass, floor, room, mode);
      if (value !== null) out.set(room.id, value);
    }
  }
  return out;
}

/**
 * The samples of a floor's rooms for the smooth heatmap: each sensor placed in its room at its pin; the sensors of
 * a room that are not placed there together (their mean) at the room's middle, where its name stands.
 */
export function floorSamples(hass: HomeAssistant, floor: Floor, mode: HeatColorMode): Map<string, HeatSample[]> {
  const out = new Map<string, HeatSample[]>();
  for (const room of floor.rooms) {
    if (room.points.length < 3) continue;
    const ids = heatSensors(hass, floor, room, mode);
    if (!ids.length) continue;
    const inRoom = inZone(floor, room);
    const list: HeatSample[] = [];
    const loose: number[] = [];
    for (const id of ids) {
      const v = heatReading(hass, id, mode);
      if (!Number.isFinite(v)) continue;
      const pin = floor.placements.find((p) => p.entity_id === id && inRoom(p.x, p.z));
      if (pin) list.push({ x: pin.x, z: pin.z, value: v });
      else loose.push(v);
    }
    if (loose.length) {
      const [x, z] = labelPoint(room);
      list.push({ x, z, value: loose.reduce((a, b) => a + b, 0) / loose.length });
    }
    if (list.length) out.set(room.id, list);
  }
  return out;
}

/** CSS gradient of a scale, for the legend: the stops evenly spaced, as the legend writes their values. */
export function heatGradient(mode: HeatColorMode): string {
  const stops = HEAT_SCALES[mode].stops;
  return `linear-gradient(90deg, ${stops.map(([, c], i) => `rgb(${c.map((x) => Math.round(x * 255)).join(",")}) ${Math.round((i / (stops.length - 1)) * 100)}%`).join(", ")})`;
}
