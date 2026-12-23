// Test homes made in code (#754, #756): the Sample Home's walls with a home's worth of devices on them, and a home with
// many floors and rooms with long names. Nothing here comes from a real house. Used by the tests and by
// scripts/render-view.mjs.

import type { Building, Floor, Placement, Room } from "./model.ts";

/** A state as Home Assistant hands it out. */
export interface FakeState {
  entity_id: string;
  state: string;
  attributes: Record<string, unknown>;
  last_changed: string;
  last_updated: string;
}

/** What a room gets, in turn: the usual mix of a smart home. `on` says which of them are in use. */
const MIX: [kind: string, domain: string, name: string, attributes: Record<string, unknown>, idle: string, busy: string][] = [
  ["light", "light", "Ceiling light", { supported_color_modes: ["brightness"], color_mode: "brightness" }, "off", "on"],
  ["temp", "sensor", "Temperature", { device_class: "temperature", unit_of_measurement: "°C", state_class: "measurement" }, "20.4", "21.6"],
  ["window", "binary_sensor", "Window", { device_class: "window" }, "off", "on"],
  ["plug", "switch", "Socket", { device_class: "outlet" }, "off", "on"],
  ["motion", "binary_sensor", "Motion", { device_class: "motion" }, "off", "on"],
  ["lamp", "light", "Lamp", { supported_color_modes: ["onoff"], color_mode: "onoff" }, "off", "on"],
  ["humidity", "sensor", "Humidity", { device_class: "humidity", unit_of_measurement: "%", state_class: "measurement" }, "48", "61"],
  ["cover", "cover", "Blind", { device_class: "blind", current_position: 0 }, "closed", "open"],
  ["speaker", "media_player", "Speaker", { device_class: "speaker" }, "off", "playing"],
  ["heat", "climate", "Radiator", { current_temperature: 20.1, temperature: 20, hvac_modes: ["off", "heat"], hvac_action: "idle" }, "heat", "heat"],
  ["co2", "sensor", "CO2", { device_class: "carbon_dioxide", unit_of_measurement: "ppm", state_class: "measurement" }, "640", "910"],
  ["strip", "light", "Shelf light", { supported_color_modes: ["brightness"], color_mode: "brightness" }, "off", "on"],
  ["power", "sensor", "Power", { device_class: "power", unit_of_measurement: "W", state_class: "measurement" }, "4", "180"],
  ["smoke", "binary_sensor", "Smoke detector", { device_class: "smoke" }, "off", "off"],
  ["lock", "lock", "Lock", {}, "locked", "unlocked"],
];

const box = (r: Room) => {
  const xs = r.points.map((p) => p[0]);
  const zs = r.points.map((p) => p[1]);
  return { x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) };
};
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "_");

/**
 * The Sample Home (`plan`, demo/plan.json) with `count` devices of its own spread over its rooms by their size, and the
 * states they have: about one in six is on, open or unlocked.
 */
export function bigHome(plan: Building, count = 150): { plan: Building; states: Record<string, FakeState> } {
  const b = structuredClone(plan);
  const states: Record<string, FakeState> = {};
  const at = new Date(Date.UTC(2026, 11, 22, 18)).toISOString();
  const rooms = b.floors.flatMap((f) => f.rooms.map((r) => ({ f, r, m2: (box(r).x1 - box(r).x0) * (box(r).z1 - box(r).z0) })));
  for (const f of b.floors) f.placements = [];
  const all = rooms.reduce((s, x) => s + x.m2, 0);
  let area = 0;
  let given = 0;
  rooms.forEach(({ f, r, m2 }, i) => {
    area += m2;
    const n = Math.round((area / all) * count) - given;
    given += n;
    const q = box(r);
    const cols = Math.max(1, Math.ceil(Math.sqrt((n * (q.x1 - q.x0)) / (q.z1 - q.z0))));
    const rows = Math.ceil(n / cols);
    for (let k = 0; k < n; k++) {
      const [, domain, name, attributes, idle, busy] = MIX[k % MIX.length]!;
      const id = `${domain}.big_${slug(r.name)}_${i}_${slug(name)}_${k}`;
      const on = (k * 7 + i * 3) % 6 === 0;
      states[id] = { entity_id: id, state: on ? busy : idle, attributes: { friendly_name: `${r.name} ${name}`, ...attributes }, last_changed: at, last_updated: at };
      const x = q.x0 + ((k % cols) + 0.5) * ((q.x1 - q.x0) / cols);
      const z = q.z0 + (Math.floor(k / cols) + 0.5) * ((q.z1 - q.z0) / rows);
      f.placements.push({ entity_id: id, x: Math.round(x * 100) / 100, z: Math.round(z * 100) / 100, y: 1.4 } as Placement);
    }
  });
  return { plan: b, states };
}

const LONG = ["Wohnzimmer mit Essecke", "Hauswirtschaftsraum", "Arbeitszimmer im Erdgeschoss", "Kinderzimmer von Annika", "Gästebadezimmer", "Vorratskammer", "Treppenhaus"];

/** Many floors (`floors`), and `rooms` rooms on the lowest: long names, and more than any screen is wide. */
export function wideHome(plan: Building, floors = 6, rooms = 30): Building {
  const b = structuredClone(plan);
  const base = b.floors[0]!;
  const bare = (id: string, name: string, elevation: number): Floor => ({ ...structuredClone(base), id, name, elevation, rooms: [], openings: [], furniture: [], placements: [], outdoor: [], walls: [] });
  const names = ["Kellergeschoss", "Erdgeschoss mit Terrasse", "Erstes Obergeschoss", "Zweites Obergeschoss", "Dachgeschoss", "Spitzboden", "Dachterrasse"];
  b.floors = Array.from({ length: floors }, (_, i) => {
    const f = bare(`wide_${i}`, names[i % names.length]!, i * 2.75);
    const n = i ? 3 : rooms;
    const cols = Math.ceil(Math.sqrt(n));
    f.rooms = Array.from({ length: n }, (_, k) => {
      const x = (k % cols) * 3;
      const z = Math.floor(k / cols) * 3;
      return { ...structuredClone(base.rooms[0]!), id: `wide_${i}_${k}`, name: `${LONG[k % LONG.length]}${k < LONG.length ? "" : ` ${Math.floor(k / LONG.length) + 1}`}`, area_id: null, live: undefined, points: [[x, z], [x + 3, z], [x + 3, z + 3], [x, z + 3]] } as Room;
    });
    return f;
  });
  return b;
}

/** One floor only (`rooms` false: without any room). */
export function oneFloorHome(plan: Building, rooms = true): Building {
  const b = structuredClone(plan);
  b.floors = [{ ...b.floors[0]!, rooms: rooms ? b.floors[0]!.rooms : [] }];
  return b;
}

/**
 * The Sample Home with a card of every kind in it (#758-#763): the solar card and its TVs, a printer at work with a
 * camera, two devices whose cards hang close together, a car, a rack, a bin that goes out tomorrow and a dry plant.
 */
export function cardsHome(plan: Building): { plan: Building; states: Record<string, FakeState> } {
  const b = structuredClone(plan);
  const floor = b.floors[0]!;
  const at = new Date(Date.UTC(2026, 11, 22, 18)).toISOString();
  const states: Record<string, FakeState> = {};
  const has = (id: string, state: string, attributes: Record<string, unknown> = {}) => (states[id] = { entity_id: id, state, attributes: { friendly_name: id.split(".")[1]!.replace(/_/g, " "), ...attributes }, last_changed: at, last_updated: at });
  const power = { device_class: "power", unit_of_measurement: "W", state_class: "measurement" };
  const picture = (color: string) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 180"><rect width="320" height="180" fill="${color}"/><circle cx="160" cy="90" r="46" fill="#fff8"/></svg>`)}`;
  has("sensor.cards_washer_power", "412", power);
  has("sensor.cards_dryer_power", "1840", power);
  has("sensor.cards_bin_days", "1", { daysTo: 1 });
  has("sensor.cards_plant_moisture", "8", { device_class: "moisture", unit_of_measurement: "%" });
  has("sensor.cards_car_battery", "71", { device_class: "battery", unit_of_measurement: "%" });
  has("sensor.cards_car_range", "212", { unit_of_measurement: "km" });
  has("lock.cards_car", "locked");
  has("sensor.sample_printer_print_status", "running", { friendly_name: "3D printer" });
  has("sensor.cards_print_progress", "42", { unit_of_measurement: "%" });
  has("sensor.cards_print_remaining", "96", { unit_of_measurement: "min", device_class: "duration" });
  has("sensor.cards_print_job", "Bracket for the shelf");
  has("camera.cards_printer", "idle", { entity_picture: picture("#234a5c") });
  has("image.cards_print", "2026-12-22T17:00:00", { entity_picture: picture("#6b4a2f") });
  has("binary_sensor.cards_switch", "on", { device_class: "connectivity" });
  has("sensor.cards_switch_temperature", "44", { device_class: "temperature", unit_of_measurement: "°C" });
  has("sensor.cards_ups_load", "23", { unit_of_measurement: "%" });
  has("sensor.cards_ups_battery", "100", { device_class: "battery", unit_of_measurement: "%" });
  const item = (test: (f: Building["floors"][number]["furniture"][number]) => boolean, patch: object) => Object.assign(floor.furniture.find(test) ?? {}, patch);
  item((f) => f.type.endsWith(":washing_machine"), { holo: true, name: "Washing machine", power: "sensor.cards_washer_power" });
  item((f) => f.type === "dryer", { holo: true, name: "Dryer", power: "sensor.cards_dryer_power" });
  item((f) => f.type.endsWith("3d_printer_ams"), { binds: { print_progress: "sensor.cards_print_progress", print_remaining: "sensor.cards_print_remaining", print_job: "sensor.cards_print_job", print_camera: "camera.cards_printer", print_picture: "image.cards_print" } });
  const like = floor.furniture.find((f) => f.type === "plant")!;
  const add = (id: string, type: string, x: number, z: number, w: number, d: number, h: number, more: object) => floor.furniture.push({ ...structuredClone(like), id, type, x, z, w, d, h, ...more } as typeof like);
  add("cards_car", "parking", 15, 3, 2.5, 5, 0.02, { name: "Car", vehicle: "pack:amluto.outdoor:nissan_leaf", car: { soc: "sensor.cards_car_battery", range: "sensor.cards_car_range", lock: "lock.cards_car" } });
  add("cards_bin", "waste_bin", 13, 7.2, 0.6, 0.7, 1.05, { name: "Paper bin", bin_kind: "paper", bin_source: "sensor.cards_bin_days" });
  add("cards_plant", "plant", 8.4, 0.6, 0.4, 0.4, 0.9, { name: "Fig tree", moisture: "sensor.cards_plant_moisture" });
  add("cards_rack", "rack", 2.6, 7.6, 0.6, 0.6, 1.2, {
    name: "Rack",
    rack: {
      units: 12,
      slots: [
        { id: "cards_slot_1", type: "pack:amluto.it:router", u: 1, name: "Switch", entity: "binary_sensor.cards_switch", links: ["sensor.cards_switch_temperature"] },
        { id: "cards_slot_2", type: "pack:amluto.it:router", u: 3, name: "UPS", entity: null, links: ["sensor.cards_ups_load", "sensor.cards_ups_battery"] },
      ],
    },
  });
  // the devices' cards in their room, too
  const roof = b.settings.roof as { hologram?: object };
  roof.hologram = { field: null, size: 1, right: 0, up: 0, ...roof.hologram, device_room: true };
  return { plan: b, states };
}

/** The Sample Home of someone who runs Home Assistant in Hebrew (#770): Hebrew and mixed names, our texts in English. */
export function hebrewHome(plan: Building): { plan: Building; states: Record<string, { attributes: { friendly_name: string } }> } {
  const b = structuredClone(plan);
  const rooms = ["סלון", "מטבח", "חדר שינה (הורים)", "חדר עבודה 2", "אמבטיה", "מרפסת", "כניסה", "חדר LEGO של נועה"];
  const kinds: Record<string, string> = { light: "מנורה LED", climate: "מזגן LG", switch: "שקע (מטבח)", sensor: "טמפרטורה", camera: "מצלמה G5", media_player: "טלוויזיה 55\"", binary_sensor: "חיישן דלת", cover: "תריס" };
  const states: Record<string, { attributes: { friendly_name: string } }> = {};
  let n = 0;
  b.floors.forEach((f, i) => {
    f.name = ["קומת קרקע", "קומה 1", "עליית גג"][i] ?? `קומה ${i}`;
    for (const r of f.rooms) r.name = rooms[n++ % rooms.length]!;
  });
  const ids = new Set(JSON.stringify(b).match(/\b(?:light|climate|switch|sensor|camera|media_player|binary_sensor|cover)\.\w+/g));
  [...ids].forEach((id, k) => (states[id] = { attributes: { friendly_name: `${kinds[id.split(".")[0]!]} ${k + 1}` } }));
  return { plan: b, states };
}

/**
 * The Sample Home with a TV that Home Assistant knows four times (#774 #775 #776): its own player, two of a music server
 * and an old cast device, all placed at a TV item that has no entity itself. In the lounge a soundbar hangs under the TV.
 */
export function tvHome(plan: Building): { plan: Building; states: Record<string, FakeState>; entities: Record<string, object> } {
  const b = structuredClone(plan);
  const at = new Date(Date.UTC(2026, 11, 22, 18)).toISOString();
  const states: Record<string, FakeState> = {};
  const entities: Record<string, object> = {};
  const player = (name: string, platform: string, state: string, attributes: Record<string, unknown>, floor: number, x: number, z: number, y: number, more = {}) => {
    const id = `media_player.${name}`;
    states[id] = { entity_id: id, state, attributes: { friendly_name: name.replace(/_/g, " "), supported_features: 21949, ...attributes }, last_changed: at, last_updated: at };
    entities[id] = { entity_id: id, platform, name: null, device_id: `dev_${name}`, area_id: null };
    b.floors[floor]!.placements.push({ entity_id: id, x, z, y, ...more } as Placement);
  };
  // no demo states in the place of what does not answer
  b.settings.demo = false;
  const item = b.floors[1]!.furniture.find((f) => f.type.endsWith(":frame_tv_43"))!;
  Object.assign(item, { entity: "none", name: "Bedroom TV" });
  player("bedroom_screen", "samsungtv_smart", "on", { device_class: "tv", source: "TV/HDMI" }, 1, item.x - 0.3, item.z, 1.2);
  player("bedroom_queue", "music_assistant", "idle", { device_class: "speaker", source: "Music Assistant Queue" }, 1, item.x - 0.3, item.z + 0.15, 1.2, { marker: "never" });
  player("frame_43", "music_assistant", "unavailable", { device_class: "speaker" }, 1, item.x - 0.3, item.z - 0.15, 1.2);
  player("old_stick", "cast", "unavailable", {}, 1, item.x - 0.2, item.z - 0.25, 1.2, { marker: "never" });
  player("lounge_soundbar", "sonos", "playing", { device_class: "speaker", media_title: "Evening mix", volume_level: 0.3 }, 0, 10, 0.3, 0.8);
  return { plan: b, states, entities };
}
