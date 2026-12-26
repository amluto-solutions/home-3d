// Line icons (24 × 24, stroke = currentColor) of what a sensor reads (#805): each reading has its own, so a list of them
// can be told apart. A class without one here keeps its kind's icon (icons.ts).

const DROP = "M12 3.5s-5.5 6-5.5 10.2a5.5 5.5 0 0 0 11 0C17.5 9.5 12 3.5 12 3.5z";
const BOLT = "M13 3L5.5 13.5H11L10 21l8-11h-5.5z";
const DOOR = "M6 21V4h12v17M4 21h16M14.5 12.5h.01";
const PERSON = "M12 4a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM5.5 20.5c0-4 2.6-7 6.5-7s6.5 3 6.5 7";

const READINGS: Record<string, string> = {
  temperature: "M14 14.2V5.5a2.5 2.5 0 0 0-5 0v8.7a4.3 4.3 0 1 0 5 0zM11.5 9v8M17.5 6H20M17.5 9.5H20",
  humidity: `${DROP}M9.5 14.2a2.6 2.6 0 0 0 2.5 2.6`,
  moisture: "M8.5 4S4.5 8.6 4.5 11.4a4 4 0 0 0 8 0C12.5 8.6 8.5 4 8.5 4zM17 11s-2.6 3-2.6 4.9a2.6 2.6 0 0 0 5.2 0C19.6 14 17 11 17 11zM4 20.5h8",
  power: BOLT,
  energy: "M4.5 17a8 8 0 1 1 15 0zM12 14l3.5-4.5M7.5 13.5h.01M12 9h.01",
  current: BOLT,
  voltage: BOLT,
  battery: "M4 8h14v8H4zM18 10.5h2.5v3H18M7 10.8v2.4M10 10.8v2.4M13 10.8v2.4",
  illuminance: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6L7 7M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4",
  carbon_dioxide: "M7 16.5a4 4 0 0 1 .4-8A5 5 0 0 1 17 9.6a3.5 3.5 0 0 1 0 6.9zM9.5 20h.01M13 20.5h.01",
  pressure: "M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 12l3.5-3M8 15.5h8",
  motion: "M13 4.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3zM12 9.5l-3.5 2-1 3M12 9.5l1.5 4.5 3 2.5.5 4M12 9.5l3 2.5h3M12.5 14.5L9 20.5",
  occupancy: PERSON,
  presence: PERSON,
  door: DOOR,
  garage_door: "M4 20V9l8-5 8 5v11M7 20v-8h10v8M7 14.5h10M7 17h10",
  opening: DOOR,
  window: "M5 4h14v16H5zM12 4v16M5 12h14",
  smoke: "M12 20.5a5.5 5.5 0 0 0 5.5-5.5c0-4-4-5.5-3.5-10-3 1.5-4.5 4-4.3 6.5-1-.5-1.6-1.4-1.7-2.5C6.8 11 6.5 13 6.5 15a5.5 5.5 0 0 0 5.5 5.5z",
  sound: "M4 10v4M8 7v10M12 4v16M16 7v10M20 10v4",
  vibration: "M9 5h6v14H9zM5 9v6M19 9v6M2.5 11v2M21.5 11v2",
  duration: "M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 7.5V12l3 2",
};
const ALIAS: Record<string, string> = {
  gas: "smoke",
  carbon_monoxide: "smoke",
  heat: "smoke",
  sound_pressure: "sound",
  moving: "motion",
  running: "motion",
  water: "humidity",
  absolute_humidity: "humidity",
  timestamp: "duration",
  atmospheric_pressure: "pressure",
  volatile_organic_compounds: "carbon_dioxide",
  pm25: "carbon_dioxide",
  pm10: "carbon_dioxide",
  aqi: "carbon_dioxide",
  apparent_power: "power",
};

/** The path of a reading's icon; null: this class has none. */
export function readingIcon(deviceClass: unknown): string | null {
  const c = String(deviceClass ?? "");
  return READINGS[c] ?? READINGS[ALIAS[c] ?? ""] ?? null;
}
