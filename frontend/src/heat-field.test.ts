import assert from "node:assert/strict";
import { test } from "node:test";
import { floorGrid, heatPixels, heatValues, idw, roomAt, type HeatGrid, type HeatSample } from "./heat-field.ts";
import { HEAT_COLOR_MODES, HEAT_SCALES, floorSamples, heatColor, heatGradient, heatModeOf, heatReading, roomValues } from "./heatmap.ts";
import { heatModesOffered } from "./heat-modes.ts";
import { layerHeat } from "./saved-views.ts";
import { emptyBuilding, newFloor, type Floor, type Opening, type Room } from "./model.ts";
import type { HomeAssistant } from "./types.ts";

// two rooms of 4 × 4 m side by side: A (x 0-4) and B (x 4-8), their shared wall at x = 4
const room = (id: string, x0: number, extra: Partial<Room> = {}): Room => ({
  id,
  name: id,
  area_id: id,
  points: [[x0, 0], [x0 + 4, 0], [x0 + 4, 4], [x0, 4]],
  floor_material: "wood",
  ...extra,
});
const door = (offset: number): Opening =>
  ({ id: "d", room_id: "a", edge: 1, offset, width: 0.9, type: "door", sill: 0, height: 2, hinge: "left", leaves: 1, swing: "in", contact: null, contact2: null }) as unknown as Opening;
const floorOf = (rooms: Room[], openings: Opening[] = []): Floor => ({ ...newFloor("g", "Ground", 0), rooms, openings });
const at = (grid: HeatGrid, values: Float32Array, x: number, z: number) => {
  const col = Math.floor((x - grid.x0) / grid.cell);
  const row = Math.floor((z - grid.z0) / grid.cell);
  return values[row * grid.cols + col];
};
const samples = (m: Record<string, HeatSample[]>) => new Map(Object.entries(m));

test("inverse distance weighting: exact at a sensor, in between elsewhere, the nearer sensor counts more", () => {
  const s = [
    { x: 0, z: 0, value: 18 },
    { x: 4, z: 0, value: 22 },
  ];
  assert.equal(idw(s, 0, 0), 18);
  assert.equal(idw(s, 2, 0), 20);
  const near = idw(s, 1, 0);
  assert.ok(near > 18 && near < 20, `${near}`);
  assert.ok(Number.isNaN(idw([], 1, 1)));
});

test("the grid knows the room of every cell; walls and outside are none", () => {
  const grid = floorGrid(floorOf([room("a", 0), room("b", 4)]))!;
  assert.ok(grid.cell >= 0.1 && grid.cols <= 160 && grid.rows <= 160);
  assert.equal(grid.rooms[roomAt(grid, 1, 1)], "a");
  assert.equal(grid.rooms[roomAt(grid, 7, 3)], "b");
  assert.equal(roomAt(grid, -0.05, 2), -1);
  assert.equal(roomAt(grid, 50, 2), -1);
  // a large plan stays at most 160 cells a side (the cells grow)
  const big = floorGrid(floorOf([{ ...room("a", 0), points: [[0, 0], [60, 0], [60, 30], [0, 30]] }]))!;
  assert.ok(big.cols <= 160 && big.rows <= 160 && big.cell > 0.1);
  // the tablet level: coarser
  const low = floorGrid(floorOf([room("a", 0), room("b", 4)]), 0.2, 80)!;
  assert.ok(low.cols * low.rows < grid.cols * grid.rows / 3);
});

test("values spread smoothly within a room between its sensors", () => {
  const grid = floorGrid(floorOf([room("a", 0), room("b", 4)]))!;
  const v = heatValues(grid, samples({ a: [{ x: 1, z: 2, value: 18 }, { x: 3, z: 2, value: 22 }] }));
  const row = [1.05, 1.55, 2.05, 2.55, 2.95].map((x) => at(grid, v, x, 2.05));
  for (let i = 1; i < row.length; i++) assert.ok(row[i] > row[i - 1], `rises from the cool to the warm sensor: ${row.join(", ")}`);
  assert.ok(Math.abs(at(grid, v, 2.05, 2.05) - 20) < 0.3);
  // no sensors in B: no value there
  assert.ok(Number.isNaN(at(grid, v, 6, 2)));
});

test("a wall keeps each room's value: no bleeding through it", () => {
  const grid = floorGrid(floorOf([room("a", 0), room("b", 4)]))!;
  const v = heatValues(grid, samples({ a: [{ x: 2, z: 2, value: 18 }], b: [{ x: 6, z: 2, value: 26 }] }));
  // right beside the wall on both sides
  assert.ok(Math.abs(at(grid, v, 3.92, 1) - 18) < 1e-4);
  assert.ok(Math.abs(at(grid, v, 4.08, 1) - 26) < 1e-4);
});

test("a door blends the two rooms where they meet and nowhere else", () => {
  const grid = floorGrid(floorOf([room("a", 0), room("b", 4)], [door(1)]))!;
  assert.equal(grid.doors.length, 1);
  const v = heatValues(grid, samples({ a: [{ x: 2, z: 2, value: 18 }], b: [{ x: 6, z: 2, value: 26 }] }));
  const inA = at(grid, v, 3.95, 1.05);
  const inB = at(grid, v, 4.05, 1.05);
  // at the door both sides come close to the mean (22): the colours meet
  assert.ok(Math.abs(inA - 22) < 1, `${inA}`);
  assert.ok(Math.abs(inB - 22) < 1, `${inB}`);
  assert.ok(Math.abs(inA - inB) < 1.5);
  // along the same wall far from the door each room keeps its own value
  assert.ok(Math.abs(at(grid, v, 3.95, 3.6) - 18) < 1e-3);
  assert.ok(Math.abs(at(grid, v, 4.05, 3.6) - 26) < 1e-3);
  // a door to a room without a sensor changes nothing
  const one = heatValues(grid, samples({ a: [{ x: 2, z: 2, value: 18 }] }));
  assert.ok(Math.abs(at(grid, one, 3.95, 1.05) - 18) < 1e-4);
});

test("rooms joined by 'no wall' are one space: a sensor in one colours both", () => {
  const grid = floorGrid(floorOf([room("a", 0, { wall_heights: [null, 0, null, null] } as Partial<Room>), room("b", 4)]))!;
  assert.equal(grid.zones[0], grid.zones[1]);
  const v = heatValues(grid, samples({ a: [{ x: 2, z: 2, value: 18 }], b: [{ x: 6, z: 2, value: 26 }] }));
  const left = at(grid, v, 3.95, 2.05);
  const right = at(grid, v, 4.05, 2.05);
  assert.ok(left > 21 && left < 23 && right > 21 && right < 23, `${left} ${right}`);
  // only A has a sensor: B takes its value as well
  const one = heatValues(grid, samples({ a: [{ x: 2, z: 2, value: 18 }] }));
  assert.equal(at(grid, one, 7, 3), 18);
});

test("the picture: coloured where there are values, clear in rooms without, walls take a neighbour's colour", () => {
  const grid = floorGrid(floorOf([room("a", 0), room("b", 4)]))!;
  const v = heatValues(grid, samples({ a: [{ x: 2, z: 2, value: 18 }] }));
  const px = heatPixels(grid, v, (x) => heatColor("temperature", x));
  assert.equal(px.length, grid.cols * grid.rows * 4);
  const k = (x: number, z: number) => (Math.floor((z - grid.z0) / grid.cell) * grid.cols + Math.floor((x - grid.x0) / grid.cell)) * 4;
  const a = k(2, 2);
  const c = heatColor("temperature", 18).map((x) => Math.round(x * 255));
  assert.deepEqual([px[a], px[a + 1], px[a + 2], px[a + 3]], [...c, 255]);
  assert.equal(px[k(6, 2) + 3], 0, "B has no value: clear");
  // the margin cell left of A (outside every room) carries A's colour, so filtering shows no dark seam
  const edge = k(-0.05, 2);
  assert.equal(px[edge + 3], 255);
  assert.equal(px[edge], c[0]);
});

test("colour scales: every mode has rising stops, a unit and a legend gradient with evenly spaced stops", () => {
  for (const m of HEAT_COLOR_MODES) {
    const { stops, unit } = HEAT_SCALES[m];
    assert.ok(unit.length > 0, m);
    assert.ok(stops.length >= 4, m);
    for (let i = 1; i < stops.length; i++) assert.ok(stops[i][0] > stops[i - 1][0], `${m} rises`);
    // clamped at both ends, the stop colours exactly at the stops
    assert.deepEqual(heatColor(m, stops[0][0] - 1000), stops[0][1]);
    assert.deepEqual(heatColor(m, stops[stops.length - 1][0] * 10 + 1000), stops[stops.length - 1][1]);
    heatColor(m, stops[1][0]).forEach((x, i) => assert.ok(Math.abs(x - stops[1][1][i]) < 1e-9, m));
    const g = heatGradient(m);
    assert.match(g, /^linear-gradient\(90deg, rgb\(/);
    assert.match(g, / 0%, /);
    assert.match(g, / 100%\)$/);
  }
  // air quality: good is green, bad is red
  for (const [m, good, bad] of [["co2", 450, 1600], ["pm25", 4, 60], ["voc", 80, 4000], ["noise", 40, 85]] as const) {
    const g = heatColor(m, good);
    const b = heatColor(m, bad);
    assert.ok(g[1] > g[0], `${m} good is green`);
    assert.ok(b[0] > b[1] && b[0] > 0.9, `${m} bad is red`);
  }
  // light: dark is dark, bright is bright
  const sum = (c: readonly number[]) => c[0] + c[1] + c[2];
  assert.ok(sum(heatColor("illuminance", 0)) < sum(heatColor("illuminance", 300)) && sum(heatColor("illuminance", 300)) < sum(heatColor("illuminance", 2000)));
  assert.equal(heatGradient("voc").match(/%/g)?.length, 5);
  assert.match(heatGradient("voc"), / 25%, /);
});

test("modes by name: saved views keep working, unknown words are none; new sensor kinds are read and converted", () => {
  for (const m of ["none", "temperature", "humidity", "co2", "values", "pm25", "voc", "illuminance", "noise"]) assert.equal(heatModeOf(m), m);
  assert.equal(heatModeOf("radon"), null);
  assert.equal(layerHeat({ heat: "pm25" }), "pm25");
  assert.equal(layerHeat({ heat: "co2" }), "co2");
  const hass = {
    states: {
      "sensor.voc_ppb": { entity_id: "sensor.voc_ppb", state: "100", attributes: { device_class: "volatile_organic_compounds_parts", unit_of_measurement: "ppb" } },
      "sensor.voc_ug": { entity_id: "sensor.voc_ug", state: "250", attributes: { device_class: "volatile_organic_compounds", unit_of_measurement: "µg/m³" } },
      "sensor.voc_mg": { entity_id: "sensor.voc_mg", state: "0.3", attributes: { device_class: "volatile_organic_compounds", unit_of_measurement: "mg/m³" } },
      "sensor.lux": { entity_id: "sensor.lux", state: "unavailable", attributes: { device_class: "illuminance" } },
      "sensor.db": { entity_id: "sensor.db", state: "48.5", attributes: { device_class: "sound_pressure", unit_of_measurement: "dBA" } },
    },
  } as unknown as HomeAssistant;
  assert.equal(heatReading(hass, "sensor.voc_ppb", "voc"), 450);
  assert.equal(heatReading(hass, "sensor.voc_ug", "voc"), 250);
  assert.equal(heatReading(hass, "sensor.voc_mg", "voc"), 300);
  assert.ok(Number.isNaN(heatReading(hass, "sensor.lux", "illuminance")));
  assert.equal(heatReading(hass, "sensor.db", "noise"), 48.5);
  // a card with every switch: the first three always, the new ones where the home has such sensors
  assert.deepEqual(heatModesOffered(hass.states as never), ["temperature", "humidity", "co2", "voc", "illuminance", "noise"]);
  assert.deepEqual(heatModesOffered(undefined), ["temperature", "humidity", "co2"]);
});

test("samples: a placed sensor stands at its pin, the others together at the room's middle", () => {
  const b = emptyBuilding();
  const f = floorOf([room("a", 0), room("b", 4)]);
  f.placements = [{ entity_id: "sensor.pm_a", x: 1, z: 1, y: null }] as Floor["placements"];
  b.floors = [f];
  const st = (id: string, state: string, dc: string) => ({ entity_id: id, state, attributes: { device_class: dc } });
  const hass = {
    language: "en",
    entities: {
      "sensor.pm_a": { entity_id: "sensor.pm_a", area_id: "a" },
      "sensor.pm_b1": { entity_id: "sensor.pm_b1", area_id: "b" },
      "sensor.pm_b2": { entity_id: "sensor.pm_b2", area_id: "b" },
    },
    states: { "sensor.pm_a": st("sensor.pm_a", "8", "pm25"), "sensor.pm_b1": st("sensor.pm_b1", "20", "pm25"), "sensor.pm_b2": st("sensor.pm_b2", "30", "pm25") },
  } as unknown as HomeAssistant;
  const s = floorSamples(hass, f, "pm25");
  assert.deepEqual(s.get("a"), [{ x: 1, z: 1, value: 8 }]);
  assert.deepEqual(s.get("b"), [{ x: 6, z: 2, value: 25 }]);
  assert.equal(roomValues(hass, b, "pm25").get("b"), 25);
  assert.equal(floorSamples(hass, f, "noise").size, 0);
});
