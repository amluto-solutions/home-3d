import test from "node:test";
import assert from "node:assert/strict";
import { bulbsOf, camerasOf, dimTargets, drawOf, firstScenes, joinNumbered, lampsOf, lightLevel, MAX_TILES, playersOf, roomSheet, warmSteps, type SheetInput } from "./room-sheet.ts";
import { readingIcon } from "./reading-icons.ts";
import type { HassEntity, HomeAssistant } from "./types.ts";

type Row = [id: string, state: string, attributes?: Record<string, unknown>, entry?: Record<string, unknown>];

function house(rows: Row[], devices: Record<string, unknown> = {}): HomeAssistant {
  const states: Record<string, HassEntity> = {};
  const entities: Record<string, unknown> = {};
  for (const [entity_id, state, attributes = {}, entry = {}] of rows) {
    states[entity_id] = { entity_id, state, attributes: { friendly_name: entity_id.split(".")[1], ...attributes } } as unknown as HassEntity;
    entities[entity_id] = { entity_id, area_id: "den", ...entry };
  }
  return { states, entities, devices, areas: { den: { area_id: "den", name: "Den" }, loft: { area_id: "loft", name: "Loft" } }, language: "en" } as unknown as HomeAssistant;
}
const sheet = (rows: Row[], more: Partial<SheetInput> = {}, devices = {}) => {
  const hass = house(rows, devices);
  return roomSheet({ hass, ids: rows.map((r) => r[0]), places: ["Den"], area: "den", ...more });
};
const dim = { supported_color_modes: ["brightness"], color_mode: "brightness" };

test("a group and its bulbs are one lamp; the bulbs are inside", () => {
  const hass = house([
    ["light.shelf", "on", { entity_id: ["light.a", "light.b"] }],
    ["light.a", "on"],
    ["light.b", "off"],
    ["light.floor", "off"],
  ]);
  const { lamps, whole } = lampsOf(hass, Object.keys(hass.states), ["Den"], "den");
  assert.deepEqual(lamps, [{ id: "light.shelf", bulbs: ["light.a", "light.b"] }, { id: "light.floor", bulbs: [] }]);
  assert.deepEqual(whole, []);
  assert.deepEqual(bulbsOf(lamps[0]!), ["light.a", "light.b"]);
});

test("a group of every lamp of the room is the dimmer, not a lamp of its own", () => {
  const all = house([["light.all", "on", { entity_id: ["light.a", "light.b"] }], ["light.a", "on"], ["light.b", "off"]]);
  assert.deepEqual(lampsOf(all, Object.keys(all.states)).whole, ["light.all"]);
  // a Hue room is called like the room and does not say what it has inside
  const hue = house([["light.den", "on", { friendly_name: "Den" }, { device_id: "r" }], ["light.a", "on"], ["light.b", "off"]], { r: { id: "r", model: "Room" } });
  const got = lampsOf(hue, Object.keys(hue.states), ["Den"], "den");
  assert.deepEqual(got.whole, ["light.den"]);
  assert.deepEqual(got.lamps.map((l) => l.id), ["light.a", "light.b"]);
  // a plain lamp of that name stays a lamp
  const lamp = house([["light.den", "on", { friendly_name: "Den" }], ["light.a", "on"], ["light.b", "off"]]);
  assert.equal(lampsOf(lamp, Object.keys(lamp.states), ["Den"], "den").lamps.length, 3);
});

test("a group that reaches into another room is never the whole room", () => {
  const hass = house([["light.house", "on", { entity_id: ["light.a", "light.b", "light.up"] }], ["light.a", "on"], ["light.b", "off"], ["light.up", "on", {}, { area_id: "loft" }]]);
  const got = lampsOf(hass, ["light.house", "light.a", "light.b"], ["Den"], "den");
  assert.deepEqual(got.whole, []);
  assert.ok(!got.lamps.some((l) => bulbsOf(l).includes("light.up")), "the lamp upstairs is not switched from here");
});

test("lamps numbered through are one entry", () => {
  const names: Record<string, string> = { "light.1": "Ceiling 1", "light.2": "Ceiling 2", "light.3": "Desk", "light.4": "Ceiling 3" };
  const got = joinNumbered(Object.keys(names).map((id) => ({ id, bulbs: [] })), (id) => names[id]!);
  assert.deepEqual(got, [{ id: "light.1", name: "Ceiling", bulbs: ["light.1", "light.2", "light.4"] }, { id: "light.3", bulbs: [] }]);
});

test("lamps that are on come first; while the room is open they keep their places", () => {
  const rows: Row[] = [["light.a", "off"], ["light.b", "on"], ["light.c", "off"]];
  const first = sheet(rows);
  assert.deepEqual(first.lamps.map((l) => l.id), ["light.b", "light.a", "light.c"]);
  rows[1]![1] = "off";
  rows[2]![1] = "on";
  assert.deepEqual(sheet(rows, { stay: { tiles: [], lamps: first.lamps.map((l) => l.id) } }).lamps.map((l) => l.id), ["light.b", "light.a", "light.c"]);
  // the order an editor chose counts before both
  assert.deepEqual(sheet(rows, { layout: { order: ["light.a", "light.b", "light.c"] } }).lamps.map((l) => l.id), ["light.a", "light.b", "light.c"]);
});

test("what cannot be reached is last, once a device, and never a tile or a lamp", () => {
  const got = sheet([
    ["light.a", "unavailable"],
    ["climate.valve", "unavailable", {}, { device_id: "v" }],
    ["sensor.valve_battery", "unavailable", {}, { device_id: "v" }],
    ["light.b", "on"],
  ]);
  assert.deepEqual(got.away, ["light.a", "climate.valve"]);
  assert.deepEqual(got.tiles, []);
  assert.deepEqual(got.lamps.map((l) => l.id), ["light.b"]);
});

test("a tile for what is on or can be set; switches, speakers and sensors at rest wait behind the last line", () => {
  const got = sheet([
    ["sensor.t", "21", { device_class: "temperature" }],
    ["switch.pump", "off"],
    ["switch.fan", "on"],
    ["media_player.radio", "idle"],
    ["media_player.box", "playing"],
    ["climate.valve", "heat"],
    ["camera.door", "idle"],
  ]);
  assert.deepEqual(got.tiles.map((t) => t.id), ["media_player.box", "climate.valve", "switch.fan"]);
  assert.deepEqual(got.rest.others.map((t) => t.id).sort(), ["media_player.radio", "switch.pump"]);
  assert.deepEqual(got.rest.sensors, ["sensor.t"]);
  assert.deepEqual(got.rest.cameras, ["camera.door"]);
});

test("water on the floor stands before everything", () => {
  const got = sheet([["climate.valve", "heat"], ["binary_sensor.leak", "on", { device_class: "moisture" }]], { tvs: [{ id: "media_player.tv", on: true }] });
  assert.equal(got.tiles[0]!.id, "binary_sensor.leak");
});

test("a tile stays while the room is open, also when what it shows ends", () => {
  const got = sheet([["media_player.box", "idle"], ["climate.valve", "heat"]], { stay: { tiles: ["media_player.box", "climate.valve"], lamps: [] } });
  assert.deepEqual(got.tiles.map((t) => t.id), ["media_player.box", "climate.valve"]);
});

test("not more tiles than a look takes in; nothing is lost", () => {
  const rows: Row[] = Array.from({ length: 9 }, (_, i) => [`switch.s${i}`, "on"]);
  const got = sheet(rows);
  assert.equal(got.tiles.length, MAX_TILES);
  assert.equal(got.tiles.length + got.rest.others.length, 9);
});

test("two blinds are one tile, a garage door has its own", () => {
  const f = { supported_features: 15, current_position: 50 };
  const got = sheet([["cover.left", "open", f], ["cover.right", "closed", f], ["cover.garage", "closed", { ...f, device_class: "garage" }]]);
  assert.deepEqual(got.tiles.map((t) => [t.kind, t.ids]).sort(), [["cover", ["cover.garage"]], ["covers", ["cover.left", "cover.right"]]]);
});

test("the owner's list still counts: pinned on top, a group moved above the lights is above them", () => {
  const rows: Row[] = [["light.a", "on"], ["switch.pump", "off"], ["climate.valve", "heat"], ["sensor.t", "20"]];
  const pinned = sheet(rows, { layout: { pinned: ["switch.pump", "sensor.t"] } });
  assert.deepEqual(pinned.top.map((t) => t.id), ["switch.pump", "sensor.t"]);
  assert.deepEqual(pinned.rest.sensors, []);
  const moved = sheet(rows, { layout: { groups: ["climate", "lights"] } });
  assert.deepEqual(moved.top.map((t) => t.id), ["climate.valve"]);
  assert.ok(!moved.tiles.some((t) => t.id === "climate.valve"));
});

test("everything of a printer is behind its one tile", () => {
  const got = sheet([["sensor.p_status", "idle"], ["light.p_chamber", "on"], ["sensor.p_nozzle", "200"], ["light.a", "off"]], { printers: [{ id: "sensor.p_status", ids: ["sensor.p_status", "light.p_chamber", "sensor.p_nozzle"], on: false }] });
  assert.deepEqual(got.tiles.map((t) => [t.kind, t.id]), [["printer", "sensor.p_status"]]);
  assert.deepEqual(got.lamps.map((l) => l.id), ["light.a"]);
  assert.deepEqual(got.rest.sensors, []);
});

test("a washing machine is a tile while it runs, by what it draws", () => {
  const rows: Row[] = [["switch.w", "on"], ["sensor.w_power", "430", { device_class: "power", unit_of_measurement: "W" }]];
  const machines = new Map([["switch.w", { power: "sensor.w_power" }]]);
  assert.equal(drawOf(house(rows), "switch.w", machines), 430);
  assert.equal(sheet(rows, { machines }).tiles[0]!.id, "switch.w");
});

test("one speaker reached in two ways is one entry, the way that plays speaks for it", () => {
  const hass = house([["media_player.cast", "off", { friendly_name: "Nook" }], ["media_player.assist", "playing", { friendly_name: "Nook" }], ["media_player.other", "idle"]]);
  assert.deepEqual(playersOf(hass, Object.keys(hass.states)), [["media_player.assist", "media_player.cast"], ["media_player.other"]]);
});

test("the dimmer: the mean of the lamps that are on, and it moves only those", () => {
  const hass = house([["light.a", "on", { ...dim, brightness: 255 }], ["light.b", "on", { ...dim, brightness: 128 }], ["light.c", "off", dim], ["light.plug", "on", { supported_color_modes: ["onoff"] }]]);
  const ids = Object.keys(hass.states);
  assert.equal(lightLevel(hass, ids), 75);
  assert.deepEqual(dimTargets(hass, ids), ["light.a", "light.b"]);
  // with none on it is the way to turn them on
  assert.deepEqual(dimTargets(house([["light.c", "off", dim], ["light.d", "off", dim]]), ["light.c", "light.d"]), ["light.c", "light.d"]);
  assert.equal(lightLevel(house([["light.plug", "on", { supported_color_modes: ["onoff"] }]]), ["light.plug"]), null);
});

test("degrees to choose are the same ones always, within what the valve takes", () => {
  assert.deepEqual(warmSteps("°C", 5, 30), [18, 19, 20, 21, 22]);
  assert.deepEqual(warmSteps("°C", 5, 20), [18, 19, 20]);
  assert.deepEqual(warmSteps("°F", 45, 86), [64, 66, 68, 70, 72]);
});

test("scenes: the ones used last, at places that do not change; an editor's order counts first", () => {
  const hass = house([["scene.a", "2026-01-01T10:00:00Z"], ["scene.b", "unknown"], ["scene.c", "2026-01-03T10:00:00Z"], ["scene.d", "2026-01-02T10:00:00Z"]]);
  const ids = Object.keys(hass.states);
  assert.deepEqual(firstScenes(hass, ids, 3), ["scene.a", "scene.c", "scene.d"]);
  assert.deepEqual(firstScenes(hass, ids, 3, { order: ["scene.b"] }).slice(0, 1), ["scene.b"]);
});

test("readings have icons of their own", () => {
  assert.ok(readingIcon("temperature") && readingIcon("humidity") && readingIcon("temperature") !== readingIcon("humidity"));
  assert.equal(readingIcon("gas"), readingIcon("smoke"));
  assert.equal(readingIcon("nothing_known"), null);
});

test("the streams of a camera are one picture, and its motion sensor belongs to it", () => {
  const rows: Row[] = [
    ["camera.yard_medium", "idle", { friendly_name: "Yard Medium resolution channel" }, { device_id: "c" }],
    ["camera.yard_high", "idle", { friendly_name: "Yard High resolution channel" }, { device_id: "c" }],
    ["binary_sensor.yard_motion", "on", { device_class: "motion", friendly_name: "Yard Motion" }, { device_id: "c" }],
  ];
  const got = sheet(rows);
  assert.deepEqual(got.rest.cameras, ["camera.yard_high"]);
  assert.deepEqual(got.sees.get("camera.yard_high"), ["binary_sensor.yard_motion"]);
  assert.deepEqual([...got.rest.sensors, ...got.tiles], []);
  assert.deepEqual(camerasOf(house(rows), ["camera.yard_medium", "camera.yard_high"], new Set(["camera.yard_medium"])), ["camera.yard_medium"]);
});
