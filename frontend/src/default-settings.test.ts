// What a new install starts with, and what an update leaves alone (#839): somebody who never chose gets the default of
// today, a choice somebody made stays, on the device (`home3d.*`) and in the plan.
import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { roomClimateSensors } from "./devices.ts";
import { DIRECTOR_DEFAULT, directorAny, directorOf } from "./director.ts";
import { heatModeOf } from "./heat-modes.ts";
import { homeHeat } from "./home-heat.ts";
import { newFloor, type Building, type Room } from "./model.ts";
import { settingById, type DevicePrefs, type SettingsEnv } from "./settings/registry.ts";
import { sampleBuilding, sampleHass } from "./settings/settings.fixture.ts";
import type { HomeAssistant } from "./types.ts";

const panel = readFileSync(new URL("./panel.ts", import.meta.url), "utf8");

function prefsOf(stored: Record<string, string> = {}): DevicePrefs {
  const map = new Map(Object.entries(stored));
  return { get: (k) => map.get(k) ?? null, set: (k, v) => void (v === null ? map.delete(k) : map.set(k, v)) };
}

/** A home of three rooms in a row, one area each; `warm`: the rooms with a temperature sensor. */
function home(warm: number[]): { hass: HomeAssistant; b: Building } {
  const rooms: Room[] = [0, 1, 2].map((i) => ({ id: `r${i}`, name: `Room ${i}`, area_id: `a${i}`, points: [[i * 4, 0], [i * 4 + 4, 0], [i * 4 + 4, 4], [i * 4, 4]] }) as unknown as Room);
  const b = { ...sampleBuilding(), floors: [{ ...newFloor("ground", "Ground floor", 0), rooms }] } as Building;
  const states: Record<string, unknown> = {};
  const entities: Record<string, unknown> = {};
  for (const i of warm) {
    const id = `sensor.sample_${i}_temperature`;
    states[id] = { entity_id: id, state: "20", attributes: { device_class: "temperature", unit_of_measurement: "°C", friendly_name: `Room ${i} temperature` } };
    entities[id] = { entity_id: id, area_id: `a${i}` };
  }
  return { hass: { ...sampleHass(), states, entities, devices: {} } as unknown as HomeAssistant, b };
}

/** What the panel hands the view. */
const shownHeat = (stored: string | null, h: ReturnType<typeof home>) => heatModeOf(stored) ?? homeHeat(h.hass, h.b);

test("a new install colours the floors by temperature where two rooms or more know theirs", () => {
  assert.equal(shownHeat(null, home([0, 1])), "temperature");
  assert.equal(shownHeat(null, home([0, 1, 2])), "temperature");
  assert.equal(shownHeat(null, home([0])), "none", "one coloured room compares with nothing");
  assert.equal(shownHeat(null, home([])), "none");
  const silent = home([0, 1]);
  for (const st of Object.values(silent.hass.states)) st.state = "unavailable";
  assert.equal(shownHeat(null, silent), "none", "no colour scale without a number, such as while Home Assistant starts");
  assert.equal(homeHeat(undefined, home([0, 1]).b), "none");
  assert.equal(homeHeat(home([0, 1]).hass, null), "none", "no plan yet");
});

test("the floor colours follow the plan and the registry, not the last home looked at", () => {
  const warm = home([0, 1]);
  assert.equal(homeHeat(warm.hass, warm.b), "temperature");
  const cold = home([]);
  assert.equal(homeHeat(cold.hass, cold.b), "none");
  assert.equal(homeHeat({ ...warm.hass, entities: {}, states: {} } as HomeAssistant, warm.b), "none");
  assert.equal(homeHeat(warm.hass, warm.b), "temperature");
});

test("floor colours chosen before the update stay, the old default too", () => {
  const h = home([0, 1, 2]);
  assert.equal(shownHeat("none", h), "none", "somebody chose Nothing");
  assert.equal(shownHeat("humidity", h), "humidity");
  assert.match(panel, /this\._heat = heatModeOf\(prefs\.get\("heat"\)\);/);
  assert.match(panel, /\.heatMode=\$\{this\.rest\.resting \? "none" : \(this\._heat \?\? homeHeat\(hass, b\)\)\}/);
  const row = settingById("heat")!;
  const env = (stored: Record<string, string>): SettingsEnv => ({ building: h.b, hass: h.hass, prefs: prefsOf(stored), remote: {} }) as SettingsEnv;
  assert.equal(row.read(env({})), "temperature");
  assert.equal(row.read(env({ heat: "none" })), "none");
  const e = env({});
  row.write!(e, "none" as never);
  assert.equal(e.prefs.get("heat"), "none", "Nothing is remembered as a choice, not as an empty key");
});

test("a thermostat that stands in the room on the plan, or is linked to its radiator, gives its temperature, without an area too", () => {
  const { b } = home([]);
  const id = "climate.sample_valve";
  const hass = { ...sampleHass(), states: { [id]: { entity_id: id, state: "heat", attributes: { current_temperature: 20.5 } } }, entities: {}, devices: {} } as unknown as HomeAssistant;
  const floor = { ...b.floors[0], placements: [{ entity_id: id, x: 1, z: 1, y: null }] } as Building["floors"][number];
  assert.deepEqual(roomClimateSensors(hass, floor, floor.rooms[0], "temperature"), [id]);
  assert.deepEqual(roomClimateSensors(hass, floor, floor.rooms[1], "temperature"), []);
  const linked = { ...b.floors[0], furniture: [{ id: "rad", type: "radiator", x: 5, z: 1, entity: id }] } as unknown as Building["floors"][number];
  assert.deepEqual(roomClimateSensors(hass, linked, linked.rooms[1], "temperature"), [id], "linked to the radiator, as the list of rooms reads it");
});

// ---- the live director ----

const envOf = (director: unknown): SettingsEnv => {
  const building = sampleBuilding();
  building.settings.director = director as Building["settings"]["director"];
  return { building, hass: sampleHass(), prefs: prefsOf(), remote: {} } as SettingsEnv;
};

test("a home that never set the live director's events shows the doorbell and warnings, once a screen switches it on", () => {
  for (const unset of [null, undefined]) {
    const e = envOf(unset);
    assert.ok(directorAny(directorOf(e.building)));
    assert.equal(settingById("director.doorbell")!.read(e), true);
    assert.equal(settingById("director.alerts")!.read(e), true);
    assert.equal(settingById("director.appliances")!.read(e), false);
    assert.equal(settingById("director.live")!.read(e), false);
    assert.equal(settingById("director.motion")!.read(e), "off", "movement at a camera stays a choice");
    assert.equal(settingById("director_here")!.read(e), false, "no screen moves by itself until somebody asks for it");
  }
});

test("the live director's events chosen before the update stay, all off too", () => {
  const off = { doorbell: false, alerts: false, appliances: false, live: false, motion: "off" };
  const e = envOf(off);
  assert.equal(directorAny(directorOf(e.building)), false);
  assert.equal(settingById("director.doorbell")!.read(e), false);
  assert.equal(directorOf(envOf({ appliances: true }).building).doorbell, undefined);
});

test("the first change of the live director writes what was on by default with it", () => {
  const next = settingById("director.hold")!.write!(envOf(null), 60 as never) as Building;
  assert.deepEqual(next.settings.director, { ...DIRECTOR_DEFAULT, hold: 60 }, "the server fills what is missing with off");
  const quiet = settingById("director.doorbell")!.write!(envOf(null), false as never) as Building;
  assert.deepEqual(quiet.settings.director, { doorbell: false, alerts: true });
  const kept = settingById("director.hold")!.write!(envOf({ doorbell: false }), 60 as never) as Building;
  assert.deepEqual(kept.settings.director, { doorbell: false, hold: 60 });
});

test("a room on its own is a row of the settings under the menu's own key", () => {
  const s = settingById("phone_solo")!;
  assert.deepEqual(s.prefKeys, ["phone_solo"]);
  assert.equal(s.default, true);
  const e = envOf(null);
  assert.equal(s.read(e), true);
  s.write!(e, false as never);
  assert.equal(e.prefs.get("phone_solo"), "0");
});
