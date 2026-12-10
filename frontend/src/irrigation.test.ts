// Irrigation zones (#636): geometry, state mapping, thresholds, the run and stop calls, last and next run, the jets.
import assert from "node:assert/strict";
import { test } from "node:test";
import { emptyBuilding, newFloor, type Building, type Furniture, type IrrigationZone } from "./model.ts";
import {
  ballistic,
  bandOf,
  controlOf,
  dragFall,
  flightTime,
  G,
  hasIrrigation,
  lastRun,
  launchSpeed,
  moistureOf,
  nextRun,
  outlineText,
  parseOutline,
  runsTimed,
  sprayCount,
  sprayPoints,
  startCall,
  stopCall,
  surfaceAt,
  thresholds,
  timeOf,
  wateredAreas,
  wateringOf,
  zoneHeads,
  zoneLook,
  zoneShape,
} from "./irrigation.ts";
import { aim, jetReach, jetsOf } from "./irrigation-draw.ts";
import type { HassEntity, HomeAssistant } from "./types.ts";

const near = (a: number, b: number, eps = 1e-6) => assert.ok(Math.abs(a - b) <= eps, `${a} ≈ ${b}`);

function plan(): Building {
  const b = emptyBuilding();
  const g = newFloor("g", "Ground", 0);
  g.outdoor.push({ id: "lawn", type: "lawn", points: [[0, 0], [10, 0], [10, 6], [0, 6]] });
  g.outdoor.push({ id: "bed", type: "bed", points: [[0, 7], [4, 7], [4, 8], [0, 8]] });
  g.outdoor.push({ id: "drive", type: "driveway", points: [[11, 0], [14, 0], [14, 6], [11, 6]] });
  const item = (id: string, type: string, x: number, z: number, extra: Partial<Furniture> = {}): Furniture => ({ id, type: `pack:amluto.outdoor:${type}`, x, z, rotation: 0, w: 0.8, d: 0.8, h: 0.45, variant: null, ...extra });
  g.furniture.push(item("pop", "sprinkler_popup", 5, 3), item("osc", "sprinkler_oscillating", 2, 2), item("far", "sprinkler_popup", 12, 3, { binds: { water: "valve.lawn" } }), item("other", "sprinkler_popup", 8, 3, { binds: { water: "valve.other" } }), item("chair", "garden_chair", 3, 3));
  b.floors = [g];
  return b;
}

const zone = (z: Partial<IrrigationZone> = {}): IrrigationZone => ({ id: "z1", entity: "valve.lawn", floor_id: "g", area: "lawn", ...z });

const st = (entity_id: string, state: string, attributes: Record<string, unknown> = {}, last_changed?: string): HassEntity => ({ entity_id, state, attributes, last_changed });

function hass(states: HassEntity[], entities: Record<string, { platform?: string; device_id?: string }> = {}): HomeAssistant {
  return {
    language: "en",
    states: Object.fromEntries(states.map((s) => [s.entity_id, s])),
    entities: Object.fromEntries(Object.entries(entities).map(([id, e]) => [id, { entity_id: id, ...e }])),
    connection: {} as never,
    callWS: async () => undefined as never,
    callService: async () => undefined,
  };
}

test("a plan without zones loads nothing (#636)", () => {
  const b = plan();
  assert.equal(hasIrrigation(b), false);
  b.settings.irrigation = { zones: [] };
  assert.equal(hasIrrigation(b), false);
  b.settings.irrigation = { zones: [zone()] };
  assert.equal(hasIrrigation(b), true);
});

test("a zone's outline: its area's, or its own; nothing for a missing floor or area", () => {
  const b = plan();
  assert.deepEqual(zoneShape(b, zone())!.points, b.floors[0].outdoor[0].points);
  const own = zoneShape(b, zone({ points: [[1, 1], [3, 1], [3, 2]] }))!;
  assert.deepEqual(own.points, [[1, 1], [3, 1], [3, 2]]);
  assert.equal(own.area?.id, "lawn", "an own outline on an area keeps the area's surface");
  assert.equal(zoneShape(b, zone({ area: "gone" })), null);
  assert.equal(zoneShape(b, zone({ floor_id: "x" })), null);
  assert.equal(zoneShape(b, zone({ area: null, points: [[0, 0], [1, 1], [2, 2]] })), null, "a flat outline is no zone");
  assert.deepEqual(wateredAreas(b.floors[0]).map((a) => a.id), ["lawn", "bed"], "lawns and beds, not the driveway");
});

test("the tint lies on the surface: a raised bed above the lawn", () => {
  const b = plan();
  const lawn = surfaceAt(zoneShape(b, zone())!, 5, 3);
  const bed = surfaceAt(zoneShape(b, zone({ area: "bed" }))!, 2, 7.5);
  assert.ok(bed > lawn + 0.1, `${bed} above ${lawn}`);
});

test("the heads of a zone: inside it or linked to its valve, not another valve's, not other items", () => {
  const b = plan();
  const heads = zoneHeads(zoneShape(b, zone())!, zone());
  assert.deepEqual(heads.map((h) => h.id).sort(), ["far", "osc", "pop"]);
  assert.equal(heads.find((h) => h.id === "osc")!.kind, "oscillating");
  assert.equal(heads.find((h) => h.id === "pop")!.kind, "rotor");
  for (const h of heads) assert.ok(h.reach >= 0.8 && h.reach <= 4.5);
});

test("spray points lie inside the zone and are the same each time", () => {
  const pts = [[0, 0], [6, 0], [0, 6]] as [number, number][];
  const a = sprayPoints(pts, 40, "z1");
  assert.equal(a.length, 40);
  assert.deepEqual(a, sprayPoints(pts, 40, "z1"));
  assert.notDeepEqual(a, sprayPoints(pts, 40, "z2"));
  for (const [x, z] of a) assert.ok(x >= 0 && z >= 0 && x + z <= 6);
  assert.equal(sprayCount(pts), 90);
  assert.equal(sprayCount([[0, 0], [1, 0], [1, 1]]), 30);
  assert.equal(sprayCount([[0, 0], [100, 0], [100, 100]]), 260);
});

test("water flies on gravity's parabola and lands at its reach", () => {
  const v = launchSpeed(4, 24);
  const T = flightTime(v, 24, 0);
  const [x, y] = ballistic(v, 24, 0, T);
  near(x, 4, 1e-9);
  near(y, 0, 1e-9);
  // the top of the arc halfway, at reach·tan(angle)/4
  const [, top] = ballistic(v, 24, 0, T / 2);
  near(top, (4 * Math.tan((24 * Math.PI) / 180)) / 4, 1e-9);
  // the height falls by g each second squared: a constant second difference
  const h = (t: number) => ballistic(v, 24, 0.25, t)[1];
  near(h(0.2) - 2 * h(0.3) + h(0.4), -G * 0.01, 1e-9);
  // from a nozzle above the ground it flies longer
  assert.ok(flightTime(v, 24, 0.25) > T);
  // mist speeds up towards its terminal speed and never beyond
  near(dragFall(1, 0.3, 0), 0);
  assert.ok(dragFall(1, 0.3, 2) < 2 && dragFall(1, 0.3, 2) > 1.6);
});

test("jets: a rotor turns at an even pace, an oscillating bar swings eased and throws further at its swing's end", () => {
  const b = plan();
  const heads = zoneHeads(zoneShape(b, zone())!, zone());
  const jets = jetsOf(heads);
  assert.equal(jets.filter((j) => j.head.kind === "rotor").length, 4, "two rotors, a long and a short stream each");
  assert.equal(jets.filter((j) => j.head.kind === "oscillating").length, 7);
  const rotor = jets.find((j) => j.head.id === "pop")!;
  const a0 = aim(rotor, 0, 0);
  const a1 = aim(rotor, 1, 0);
  const a2 = aim(rotor, 2, 0);
  const turn = (p: { dx: number; dz: number }, q: { dx: number; dz: number }) => Math.atan2(p.dx * q.dz - p.dz * q.dx, p.dx * q.dx + p.dz * q.dz);
  near(turn(a0, a1), turn(a1, a2), 1e-9);
  // a drop in flight keeps the direction it was thrown in: its aim is that of its launch
  assert.deepEqual(aim(rotor, 5, 2), aim(rotor, 3, 0));
  const osc = jets.find((j) => j.head.kind === "oscillating")!;
  const upright = jetReach(osc, { tilt: 0 }, 1)[0];
  const end = jetReach(osc, { tilt: 55 }, 1)[0];
  assert.ok(upright < 0.5 && end > osc.head.reach * 0.9, `${upright} … ${end}`);
  // the swing slows towards its ends (eased like the cam): a smaller change of tilt there than through the middle
  const tilt = (t: number) => aim(osc, t, 0).tilt;
  assert.ok(Math.abs(tilt(3.5) - tilt(3.4)) < Math.abs(tilt(0.1) - tilt(0)));
  // low pressure throws shorter
  assert.ok(jetReach(rotor, { tilt: 0 }, 0)[0] < jetReach(rotor, { tilt: 0 }, 1)[0] * 0.3);
});

test("state mapping: on, open and opening water; off, closed and closing do not; unavailable is not known", () => {
  for (const s of ["on", "open", "opening"]) assert.equal(wateringOf(st("valve.x", s)), "on");
  for (const s of ["off", "closed", "closing"]) assert.equal(wateringOf(st("valve.x", s)), "off");
  for (const s of ["unavailable", "unknown"]) assert.equal(wateringOf(st("valve.x", s)), "unknown");
  assert.equal(wateringOf(undefined), "unknown");
});

test("thresholds: the zone's own, else the plan's, else 25 and 60; dry always below wet", () => {
  assert.deepEqual(thresholds(null, zone()), { dry: 25, wet: 60 });
  assert.deepEqual(thresholds({ zones: [], dry: 30, wet: 70 }, zone()), { dry: 30, wet: 70 });
  assert.deepEqual(thresholds({ zones: [], dry: 30, wet: 70 }, zone({ dry: 15 })), { dry: 15, wet: 70 });
  assert.deepEqual(thresholds(null, zone({ dry: 80, wet: 40 })), { dry: 40, wet: 80 });
  const t = { dry: 25, wet: 60 };
  assert.equal(bandOf(24.9, t), "dry");
  assert.equal(bandOf(25, t), "ok");
  assert.equal(bandOf(60, t), "ok");
  assert.equal(bandOf(60.1, t), "wet");
});

test("moisture: a number sensor by the thresholds, a binary sensor on = wet; the look puts watering first", () => {
  const h = hass([st("sensor.soil", "18.5", { unit_of_measurement: "%" }), st("binary_sensor.bed_wet", "on"), st("sensor.broken", "unavailable")]);
  assert.deepEqual(moistureOf(h, null, zone({ moisture: "sensor.soil" })), { value: 18.5, band: "dry" });
  assert.deepEqual(moistureOf(h, { zones: [], dry: 10 }, zone({ moisture: "sensor.soil" })), { value: 18.5, band: "ok" });
  assert.deepEqual(moistureOf(h, null, zone({ moisture: "binary_sensor.bed_wet" })), { value: null, band: "wet" });
  assert.equal(moistureOf(h, null, zone({ moisture: "sensor.broken" })), null);
  assert.equal(moistureOf(h, null, zone()), null);
  assert.equal(zoneLook("on", { band: "dry" }), "watering");
  assert.equal(zoneLook("off", { band: "dry" }), "dry");
  assert.equal(zoneLook("off", null), "idle");
  assert.equal(zoneLook("unknown", null), "unknown");
});

test("run and stop: plain valve and switch services; a set time only where the integration documents it", () => {
  const h = hass(
    [st("valve.lawn", "closed"), st("switch.rachio_front", "off"), st("switch.esphome_bed", "off"), st("valve.hydra_lawn", "closed"), st("binary_sensor.hydra_lawn_watering", "off", { device_class: "running" }), st("binary_sensor.report_only", "off"), st("valve.report_valve", "closed")],
    {
      "switch.rachio_front": { platform: "rachio" },
      "switch.esphome_bed": { platform: "esphome" },
      "valve.hydra_lawn": { platform: "hydrawise", device_id: "d1" },
      "binary_sensor.hydra_lawn_watering": { platform: "hydrawise", device_id: "d1" },
      "binary_sensor.report_only": { platform: "x", device_id: "d2" },
      "valve.report_valve": { platform: "x", device_id: "d2" },
    },
  );
  assert.deepEqual(startCall(h, zone(), 15), { domain: "valve", service: "open_valve", data: { entity_id: "valve.lawn" } });
  assert.deepEqual(stopCall(h, zone()), { domain: "valve", service: "close_valve", data: { entity_id: "valve.lawn" } });
  const esp = zone({ entity: "switch.esphome_bed" });
  assert.equal(runsTimed(h, esp), false);
  assert.deepEqual(startCall(h, esp, 15), { domain: "switch", service: "turn_on", data: { entity_id: "switch.esphome_bed" } });
  assert.deepEqual(stopCall(h, esp), { domain: "switch", service: "turn_off", data: { entity_id: "switch.esphome_bed" } });
  const rachio = zone({ entity: "switch.rachio_front" });
  assert.equal(runsTimed(h, rachio), true);
  assert.deepEqual(startCall(h, rachio, 15), { domain: "rachio", service: "start_watering", data: { entity_id: "switch.rachio_front", duration: 15 } });
  assert.deepEqual(startCall(h, rachio, null), { domain: "switch", service: "turn_on", data: { entity_id: "switch.rachio_front" } });
  assert.deepEqual(startCall(h, rachio, 0), { domain: "switch", service: "turn_on", data: { entity_id: "switch.rachio_front" } }, "no time: until stopped");
  const hydra = zone({ entity: "valve.hydra_lawn" });
  assert.deepEqual(startCall(h, hydra, 20), { domain: "hydrawise", service: "start_watering", data: { entity_id: "binary_sensor.hydra_lawn_watering", duration: 20 } });
  assert.deepEqual(stopCall(h, hydra), { domain: "valve", service: "close_valve", data: { entity_id: "valve.hydra_lawn" } });
  // a sensor that only reports is switched through its device's valve
  assert.equal(controlOf(h, zone({ entity: "binary_sensor.report_only" })), "valve.report_valve");
  assert.equal(controlOf(h, zone({ entity: "binary_sensor.alone" })), null);
  assert.equal(startCall(h, zone({ entity: "binary_sensor.alone" })), null);
});

test("next run: the zone's sensor, the valve's attributes or its device's next-cycle sensor; only times to come", () => {
  const now = Date.parse("2026-12-10T12:00:00Z");
  const h = hass(
    [
      st("sensor.next", "2026-12-11T06:00:00+00:00"),
      st("sensor.old", "2026-12-09T06:00:00+00:00"),
      st("switch.attr", "off", { next_run: "2026-12-10T18:30:00Z" }),
      st("valve.hydra", "closed"),
      st("sensor.hydra_next_cycle", "2026-12-12T05:00:00Z"),
    ],
    { "valve.hydra": { device_id: "d" }, "sensor.hydra_next_cycle": { device_id: "d" } },
  );
  assert.equal(nextRun(h, zone({ next_run: "sensor.next" }), now), Date.parse("2026-12-11T06:00:00Z"));
  assert.equal(nextRun(h, zone({ next_run: "sensor.old" }), now), null);
  assert.equal(nextRun(h, zone({ entity: "switch.attr" }), now), Date.parse("2026-12-10T18:30:00Z"));
  assert.equal(nextRun(h, zone({ entity: "valve.hydra" }), now), Date.parse("2026-12-12T05:00:00Z"));
  assert.equal(nextRun(h, zone(), now), null);
  assert.equal(timeOf(1765346400), 1765346400000);
  assert.equal(timeOf("1765346400"), 1765346400000);
  assert.equal(timeOf("12"), null);
  assert.equal(timeOf("unknown"), null);
});

test("last run: the controller's attribute, else when the valve closed; while watering, since when", () => {
  const h = hass([st("valve.a", "open", {}, "2026-12-10T07:00:00Z"), st("valve.b", "closed", { last_run: "2026-12-09T06:00:00Z" }, "2026-12-10T09:00:00Z"), st("valve.c", "closed", {}, "2026-12-10T09:00:00Z"), st("valve.d", "unavailable")]);
  assert.deepEqual(lastRun(h, zone({ entity: "valve.a" })), { at: Date.parse("2026-12-10T07:00:00Z"), running: true });
  assert.deepEqual(lastRun(h, zone({ entity: "valve.b" })), { at: Date.parse("2026-12-09T06:00:00Z"), running: false });
  assert.deepEqual(lastRun(h, zone({ entity: "valve.c" })), { at: Date.parse("2026-12-10T09:00:00Z"), running: false });
  assert.equal(lastRun(h, zone({ entity: "valve.d" })), null);
});

test("an outline as typed: corners by ; or line, three or more, not flat", () => {
  assert.deepEqual(parseOutline("0 0; 3 0; 3 2"), [[0, 0], [3, 0], [3, 2]]);
  assert.deepEqual(parseOutline("0,0\n3,0\n3,2\n"), [[0, 0], [3, 0], [3, 2]]);
  assert.equal(parseOutline("0 0; 3 0"), null);
  assert.equal(parseOutline("0 0; 1 1; 2 2"), null);
  assert.equal(parseOutline("0 0; a 0; 3 2"), null);
  assert.equal(outlineText([[0, 0], [3, 0.5]]), "0 0; 3 0.5");
});
