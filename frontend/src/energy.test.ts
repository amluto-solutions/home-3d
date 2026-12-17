import assert from "node:assert/strict";
import { test } from "node:test";
import { batteryCharge, deviceSensors, energySummary, pvWithStrings, stringsPower, fieldPowers, findConsumers, flowColor, FLOW_COLORS, flowDots, flowSegments, sourceMix, type EnergySummary, gridPoint, meterPosition, powerSensorFor, proposeEnergySensors, readPower, solarCurvePath, solarDayFromStats, wattsPerUnit, fetchSolarRows } from "./energy.ts";
import { proposeField, roofFaces } from "./solar.ts";
import type { Building, Room } from "./model.ts";
import { emptyBuilding, newFloor } from "./model.ts";
import type { HassEntity, HomeAssistant } from "./types.ts";

const st = (entity_id: string, state: string, attributes: Record<string, unknown> = {}): HassEntity => ({ entity_id, state, attributes });
const power = (id: string, w: string, unit = "W") => st(id, w, { device_class: "power", unit_of_measurement: unit });

function rect(id: string, x0: number, z0: number, x1: number, z1: number): Room {
  return { id, name: id, area_id: null, points: [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], floor_material: "wood" };
}

function hassWith(states: HassEntity[], entities: Record<string, { entity_id: string; device_id?: string; area_id?: string }> = {}): HomeAssistant {
  return {
    language: "en",
    connection: {} as HomeAssistant["connection"],
    callWS: async () => undefined as never,
    callService: async () => undefined,
    entities,
    states: Object.fromEntries(states.map((s) => [s.entity_id, s])),
  };
}

function house(): Building {
  const b = emptyBuilding();
  const groundFloor = { ...newFloor("ground", "Ground", 0), rooms: [rect("a", 0, 0, 4, 3), rect("b", 4, 0, 8, 3)] };
  groundFloor.placements = [
    { entity_id: "switch.tv", x: 7, z: 2, y: null },
    { entity_id: "sensor.fridge_power", x: 6, z: 0.5, y: null },
  ];
  const upperFloor = { ...newFloor("upper", "Upper", 2.75), rooms: [rect("c", 0, 0, 8, 3)] };
  upperFloor.placements = [{ entity_id: "sensor.pc_power", x: 1, z: 1, y: null }];
  b.floors = [groundFloor, upperFloor];
  b.energy = { ...b.energy, meter: { floor_id: "ground", x: 0.5, z: 1.5 }, grid: "sensor.grid", solar: "sensor.solar" };
  return b;
}

function hassForHouse(): HomeAssistant {
  return hassWith(
    [st("switch.tv", "on"), power("sensor.tv_power", "95"), power("sensor.fridge_power", "0.085", "kW"), power("sensor.pc_power", "70"), power("sensor.grid", "-300"), power("sensor.solar", "1200")],
    { "switch.tv": { entity_id: "switch.tv", device_id: "d1" }, "sensor.tv_power": { entity_id: "sensor.tv_power", device_id: "d1" } },
  );
}

test("power values in W and kW, inverted on request", () => {
  assert.equal(readPower(power("sensor.x", "1.5", "kW")), 1500);
  assert.equal(readPower(power("sensor.x", "-20")), -20);
  assert.equal(readPower(power("sensor.x", "20"), true), -20);
  assert.equal(readPower(st("sensor.x", "unavailable")), null);
});

test("a placed device reports power through a sensor of the same device", () => {
  const hass = hassForHouse();
  assert.equal(powerSensorFor(hass, "switch.tv"), "sensor.tv_power");
  assert.equal(powerSensorFor(hass, "sensor.fridge_power"), "sensor.fridge_power");
  const consumers = findConsumers(hass, house());
  assert.deepEqual(
    consumers.map((c) => [c.id, c.power]),
    [
      ["switch.tv", 95],
      ["sensor.fridge_power", 85],
      ["sensor.pc_power", 70],
    ],
  );
});

test("summary: exporting 300 W while the sun gives 1200 W means 900 W consumption", () => {
  const hass = hassForHouse();
  const b = house();
  const s = energySummary(hass, b, findConsumers(hass, b));
  assert.equal(s.grid, -300);
  assert.equal(s.solar, 1200);
  assert.equal(s.consumption, 900);
  // all consumption comes from the sun
  assert.deepEqual(flowColor("consumer", s), flowColor("solar", s));
});

test("cables run from the meter through the shared wall and add up where they share a path", () => {
  const hass = hassForHouse();
  const b = house();
  const consumers = findConsumers(hass, b);
  const segs = flowSegments({ building: b, consumers, summary: energySummary(hass, b, consumers) });
  const groundFloor = segs.filter((s) => s.floorId === "ground" && s.kind === "consumer");
  // a segment crosses the interior wall at x = 4
  assert.ok(groundFloor.some((s) => (s.a[0] - 4) * (s.b[0] - 4) < 0 && s.a[1] === s.b[1]), "crosses the wall");
  // the crossing carries both consumers in room b
  const crossing = groundFloor.find((s) => (s.a[0] - 4) * (s.b[0] - 4) < 0 && s.a[1] === s.b[1])!;
  assert.equal(crossing.power, 95 + 85);
  // the riser to the upper floor starts at the meter and carries the PC
  const up = groundFloor.find((s) => s.a[0] === 0.5 && s.a[2] === 1.5 && s.b[1] > 2)!;
  assert.equal(up.power, 70);
  assert.ok(segs.some((s) => s.floorId === "upper" && s.kind === "consumer"));
  // exporting: the grid cable flows from the meter through the west wall and on to the street
  const grid = segs.filter((s) => s.kind === "export");
  assert.deepEqual([grid[0].a[0], grid[0].a[2]], [0.5, 1.5]);
  assert.ok(grid[0].b[0] < 0 && grid[0].b[0] > -0.3, "leaves through the west wall");
  assert.ok(grid[grid.length - 1].b[0] < -2, "ends out at the street");
  assert.ok(grid.every((s) => s.power === 300));
  // the cable distance grows along the path
  const far = groundFloor.filter((s) => s.a[0] > 4).map((s) => s.dist);
  assert.ok(Math.min(...far) > 3);
});

test("without a meter there are no cables", () => {
  const hass = hassForHouse();
  const b = house();
  b.energy.meter = null;
  const consumers = findConsumers(hass, b);
  assert.deepEqual(flowSegments({ building: b, consumers, summary: energySummary(hass, b, consumers) }), []);
});

test("new power values re-weigh the cached cable routes", () => {
  const hass = hassForHouse();
  const b = house();
  const run = () => {
    const consumers = findConsumers(hass, b);
    return flowSegments({ building: b, consumers, summary: energySummary(hass, b, consumers) });
  };
  const crossing = (segs: ReturnType<typeof run>) => segs.find((s) => s.floorId === "ground" && s.kind === "consumer" && (s.a[0] - 4) * (s.b[0] - 4) < 0 && s.a[1] === s.b[1])!;
  const first = run();
  assert.equal(crossing(first).power, 95 + 85);
  hass.states["sensor.tv_power"] = power("sensor.tv_power", "300");
  const second = run();
  assert.equal(crossing(second).power, 300 + 85);
  // same routes: same pieces in the same order
  assert.deepEqual(
    second.map((s) => [s.a, s.b]),
    first.map((s) => [s.a, s.b]),
  );
});

test("the placed devices bring their sensors: meter = grid, inverters add up, battery with its charge", () => {
  const b = house();
  b.energy = { ...b.energy, meter: null, grid: null, solar: null };
  b.floors[0].furniture.push(
    { id: "m", type: "meter", x: 1, z: 0.2, rotation: 0, w: 0.55, d: 0.21, h: 1.1, variant: null, power: "sensor.grid" },
    { id: "i1", type: "inverter", x: 2, z: 0.2, rotation: 0, w: 0.5, d: 0.2, h: 0.65, variant: null, power: "sensor.pv1" },
    { id: "i2", type: "inverter", x: 3, z: 0.2, rotation: 0, w: 0.5, d: 0.2, h: 0.65, variant: null, power: "sensor.pv2" },
    { id: "bat", type: "home_battery", x: 3, z: 1, rotation: 0, w: 0.6, d: 0.25, h: 1.1, variant: null, power: "sensor.bat", soc: "sensor.soc" },
  );
  assert.deepEqual(deviceSensors(b), { grid: "sensor.grid", gridExport: null, solar: ["sensor.pv1", "sensor.pv2"], battery: ["sensor.bat"], charge: [], batteries: [{ power: "sensor.bat", charge: null }], soc: ["sensor.soc"] });
  assert.deepEqual(meterPosition(b), { floor_id: "ground", x: 1, z: 0.2 });
  const hass = hassWith([power("sensor.grid", "-300"), power("sensor.pv1", "800"), power("sensor.pv2", "400"), power("sensor.bat", "-250"), st("sensor.soc", "64", { device_class: "battery" }), power("sensor.house", "1000")]);
  const s = energySummary(hass, b, []);
  assert.equal(s.grid, -300);
  assert.equal(s.solar, 1200);
  assert.equal(s.battery, -250);
  assert.equal(s.soc, 64);
  // the balance: 1200 from the sun, 300 exported, 250 into the battery
  assert.equal(s.consumption, 650);
  // a house sensor beats the balance; the balance sensors beat the devices
  b.energy.consumption = "sensor.house";
  b.energy.solar = "sensor.pv1";
  const s2 = energySummary(hass, b, []);
  assert.equal(s2.consumption, 1000);
  assert.equal(s2.solar, 800);
});

test("the energy dashboard leads to power sensors of the same devices", () => {
  const hass = hassWith(
    [
      st("sensor.grid_energy", "1234", { device_class: "energy" }),
      power("sensor.grid_power", "500"),
      power("sensor.grid_power_l1", "200"),
      st("sensor.pv_energy_today", "12", { device_class: "energy" }),
      power("sensor.pv_power", "3000"),
      st("sensor.bat_energy_in", "5", { device_class: "energy" }),
      power("sensor.bat_power", "-100"),
      st("sensor.bat_soc", "55", { device_class: "battery" }),
    ],
    Object.fromEntries(
      (
        [
          ["sensor.grid_energy", "grid"],
          ["sensor.grid_power", "grid"],
          ["sensor.grid_power_l1", "grid"],
          ["sensor.pv_energy_today", "pv"],
          ["sensor.pv_power", "pv"],
          ["sensor.bat_energy_in", "bat"],
          ["sensor.bat_power", "bat"],
          ["sensor.bat_soc", "bat"],
        ] as const
      ).map(([id, device_id]) => [id, { entity_id: id, device_id }]),
    ),
  );
  const prefs = {
    energy_sources: [
      { type: "grid", flow_from: [{ stat_energy_from: "sensor.grid_energy" }], flow_to: [] },
      { type: "solar", stat_energy_from: "sensor.pv_energy_today" },
      { type: "battery", stat_energy_from: "sensor.bat_energy_in", stat_energy_to: "sensor.bat_energy_in" },
    ],
  };
  assert.deepEqual(proposeEnergySensors(hass, prefs), { grid: "sensor.grid_power", solar: "sensor.pv_power", battery: "sensor.bat_power", battery_soc: "sensor.bat_soc" });
  // nothing set up: nothing proposed
  assert.deepEqual(proposeEnergySensors(hass, {}), {});
});

test("Pro cables: roof field → inverter, inverter → meter and battery, meter → wallbox and grid", () => {
  const b = house();
  b.energy = { ...b.energy, meter: null, grid: null, solar: null };
  b.settings.roof = { type: "gable", pitch: 35, overhang: 0.4 };
  const face = roofFaces(b)[0];
  b.settings.roof.solar = [{ ...proposeField(face, "pv1"), entity: "sensor.pv1" }];
  const furn = (id: string, type: string, x: number, z: number, extra: Record<string, unknown> = {}) => ({ id, type, x, z, rotation: 0, w: 0.5, d: 0.2, h: 0.65, variant: null, ...extra }) as Building["floors"][0]["furniture"][0];
  b.floors[0].furniture.push(furn("m", "meter", 0.5, 0.3, { power: "sensor.grid" }), furn("inv", "inverter", 7, 0.3, { power: "sensor.pv1" }), furn("bat", "home_battery", 6, 0.3, { power: "sensor.bat" }), furn("wb", "wallbox", 5, 2.5, { power: "sensor.wb" }));
  const hass = hassWith([power("sensor.grid", "-300"), power("sensor.pv1", "1200"), power("sensor.bat", "-250"), power("sensor.wb", "400"), power("sensor.pc_power", "70"), power("sensor.fridge_power", "0.085", "kW")]);
  const consumers = findConsumers(hass, b);
  consumers.push({ id: "wb", powerEntity: "sensor.wb", floorId: "ground", x: 5, z: 2.5, power: 400, wallbox: true });
  const summary = energySummary(hass, b, consumers);
  const segs = flowSegments({ building: b, consumers, summary, battery: { floorId: "ground", x: 6, z: 0.3 }, fieldPower: fieldPowers(hass, b, summary.solar) });
  const kinds = new Set(segs.map((s) => s.kind));
  assert.deepEqual([...kinds].sort(), ["battery", "consumer", "export", "inverter", "solar", "wallbox"]);
  // the roof cable starts on the upper floor at the field and ends at the inverter's top on the ground floor
  const solar = segs.filter((s) => s.kind === "solar");
  assert.equal(solar[0].floorId, "upper");
  assert.equal(solar[0].power, 1200);
  const last = solar[solar.length - 1];
  assert.equal(last.floorId, "ground");
  assert.deepEqual(last.b, [7, 1.75, 0.3]);
  // the inverter feeds the meter with what the sun gives beyond charging the battery
  const feed = segs.filter((s) => s.kind === "inverter");
  assert.equal(feed[0].power, 950);
  assert.deepEqual(feed[0].a.slice(0, 1).concat(feed[0].a.slice(2)), [7, 0.3]);
  // the battery charges: its cable runs from the inverter to the battery
  const bat = segs.filter((s) => s.kind === "battery");
  assert.equal(bat[0].power, 250);
  assert.deepEqual([bat[0].a[0], bat[0].a[2]], [7, 0.3]);
  assert.deepEqual([bat[bat.length - 1].b[0], bat[bat.length - 1].b[2]], [6, 0.3]);
  // the wallbox hangs on the meter; 300 W go out to the grid
  assert.ok(segs.some((s) => s.kind === "wallbox" && s.power === 400));
  assert.equal(segs.find((s) => s.kind === "export")!.power, 300);
  // the sun covers everything: the car, the export and the charging battery all run on solar (#28)
  assert.deepEqual(flowColor("wallbox", summary), FLOW_COLORS.solar);
  assert.deepEqual(flowColor("export", summary), FLOW_COLORS.solar);
  assert.deepEqual(flowColor("battery", summary), FLOW_COLORS.solar);
});

test("field powers: own sensor first, then the string's shared by modules, the rest from the plant", () => {
  const b = house();
  b.settings.roof = { type: "gable", pitch: 35, overhang: 0.4 };
  const face = roofFaces(b)[0];
  b.settings.roof.strings = [{ id: "s1", name: "S1", entity: "sensor.s1", inverter: null }];
  b.settings.roof.solar = [
    { ...proposeField(face, "a"), rows: 1, cols: 2, entity: "sensor.a" },
    { ...proposeField(face, "b"), rows: 1, cols: 2, string: "s1" },
    { ...proposeField(face, "c"), rows: 1, cols: 6, string: "s1" },
    { ...proposeField(face, "d"), rows: 2, cols: 5 },
  ];
  const hass = hassWith([power("sensor.a", "500"), power("sensor.s1", "800")]);
  const p = fieldPowers(hass, b, 2300);
  assert.equal(p.get("a"), 500);
  assert.equal(p.get("b"), 200);
  assert.equal(p.get("c"), 600);
  // 2300 - 500 - 800 = 1000 left for the field without a sensor
  assert.equal(p.get("d"), 1000);
});

test("today's solar statistics add up over the sensors: energy, peak and the curve since midnight", () => {
  const now = new Date(2026, 9, 3, 12, 17);
  const midnight = new Date(2026, 9, 3, 0, 0).getTime();
  const slot = (i: number, mean: number) => ({ start: midnight + i * 300000, mean });
  // two inverters: one row as ISO text (older cores), the rest as epoch ms
  const rows = {
    "sensor.pv1": [{ start: new Date(midnight + 100 * 300000).toISOString(), mean: 1000 }, slot(101, 2000), slot(500, 9999)],
    "sensor.pv2": [slot(100, 500), slot(101, 500), slot(102, -5)],
  };
  const day = solarDayFromStats(rows, now);
  // up to now, less the last minutes the recorder has no mean for yet
  assert.equal(day.curve.length, 12 * 12 + 1);
  assert.equal(day.curve[100], 1500);
  assert.equal(day.curve[101], 2500);
  assert.equal(day.curve[102], 0);
  assert.equal(day.peak, 2500);
  // 1500 W and 2500 W for five minutes each
  assert.ok(Math.abs(day.kwh - (4000 * 5) / 60 / 1000) < 1e-9);
  const path = solarCurvePath(day.curve, day.peak);
  assert.ok(path.line.startsWith("M0.0 42.0"));
  assert.ok(path.area.endsWith("L0 44 Z"));
  assert.ok(path.endX > 108 && path.endX < 115);
});

test("a kilowatt solar sensor is charted in watts, not 1000 times too low (#168)", () => {
  const now = new Date(2026, 9, 3, 12, 17);
  const midnight = new Date(2026, 9, 3, 0, 0).getTime();
  const rows = {
    "sensor.pv_kw": [{ start: midnight + 100 * 300000, mean: 1.5 }],
    "sensor.pv_w": [{ start: midnight + 100 * 300000, mean: 500 }],
    "sensor.pv_mw": [{ start: midnight + 101 * 300000, mean: 0.002 }],
  };
  const units = { "sensor.pv_kw": "kW", "sensor.pv_w": "W", "sensor.pv_mw": "MW" };
  const day = solarDayFromStats(rows, now, units);
  assert.equal(day.curve[100], 2000);
  assert.equal(day.curve[101], 2000);
  assert.equal(day.peak, 2000);
  assert.ok(Math.abs(day.kwh - (4000 * 5) / 60 / 1000) < 1e-9);
  // no unit known: watts, as before
  assert.equal(solarDayFromStats({ a: rows["sensor.pv_kw"] }, now).curve[100], 1.5);
  assert.equal(wattsPerUnit("kW"), 1000);
  assert.equal(wattsPerUnit(undefined), 1);
});

test("a battery with separate charging and discharging sensors: the charging is taken off", () => {
  const b = house();
  b.energy = { ...b.energy, meter: null, grid: null, solar: null };
  b.floors[0].furniture.push({ id: "bat", type: "home_battery", x: 3, z: 1, rotation: 0, w: 0.6, d: 0.25, h: 1.1, variant: null, power: "sensor.discharge", charge: "sensor.charge", soc: "sensor.soc" });
  const hass = hassWith([power("sensor.discharge", "0"), power("sensor.charge", "800"), st("sensor.soc", "40", { device_class: "battery" })]);
  assert.deepEqual(deviceSensors(b).charge, ["sensor.charge"]);
  // charging with 800 W: negative battery power
  assert.equal(energySummary(hass, b, []).battery, -800);
  hass.states["sensor.charge"] = power("sensor.charge", "0");
  hass.states["sensor.discharge"] = power("sensor.discharge", "500");
  assert.equal(energySummary(hass, b, []).battery, 500);
});

test("a meter with separate import and export sensors: the export is taken off", () => {
  const b = house();
  b.energy = { ...b.energy, meter: null, grid: null, solar: null };
  b.floors[0].furniture.push({ id: "m", type: "meter", x: 1, z: 0.2, rotation: 0, w: 0.55, d: 0.21, h: 1.1, variant: null, power: "sensor.import", export: "sensor.export" });
  const hass = hassWith([power("sensor.import", "0"), power("sensor.export", "900")]);
  assert.equal(energySummary(hass, b, []).grid, -900);
  hass.states["sensor.export"] = power("sensor.export", "0");
  hass.states["sensor.import"] = power("sensor.import", "420");
  assert.equal(energySummary(hass, b, []).grid, 420);
});

test("a grid connection mounted on a wall: the grid cable starts at its height (#256)", () => {
  const b = house();
  const furn = (id: string, type: string, x: number, z: number, extra: Record<string, unknown> = {}) => ({ id, type, x, z, rotation: 0, w: 0.4, d: 0.2, h: 0.5, variant: null, ...extra }) as Building["floors"][0]["furniture"][0];
  b.floors[0].furniture.push(furn("m", "meter", 0.5, 0.3, { power: "sensor.grid" }), furn("gp", "grid_point", -2, 0.3, { mount_y: 2 }));
  assert.equal(gridPoint(b)?.height, 2);
  const hass = hassWith([power("sensor.grid", "500")]);
  const consumers = findConsumers(hass, b);
  const summary = energySummary(hass, b, consumers);
  const grid = flowSegments({ building: b, consumers, summary }).filter((s) => s.kind === "grid");
  const top = Math.max(...grid.flatMap((s) => [s.a[1], s.b[1]]));
  assert.ok(top >= 2 - 1e-6, `grid cable reaches ${top}`);
});

test("a consumer in a room's corner gets its cable square to the wall, not slant (#256)", () => {
  const hass = hassForHouse();
  const b = house();
  // the fridge right in the corner of room b, between the wall and the cable's ring
  b.floors[0].placements[1] = { entity_id: "sensor.fridge_power", x: 7.97, z: 0.02, y: null };
  const consumers = findConsumers(hass, b);
  const segs = flowSegments({ building: b, consumers, summary: energySummary(hass, b, consumers) }).filter((s) => s.floorId === "ground" && s.kind === "consumer");
  assert.ok(segs.length > 0);
  for (const s of segs) assert.ok(Math.abs(s.a[0] - s.b[0]) < 1e-6 || Math.abs(s.a[2] - s.b[2]) < 1e-6, `slant piece ${s.a} → ${s.b}`);
});

test("rooms drawn with a small gap between them still get their cables (#731)", () => {
  const hass = hassForHouse();
  const b = house();
  // the second room drawn 30 cm apart, no shared wall
  b.floors[0].rooms = [rect("a", 0, 0, 4, 3), rect("b", 4.3, 0, 8, 3)];
  b.floors = [b.floors[0]];
  const consumers = findConsumers(hass, b);
  const segs = flowSegments({ building: b, consumers, summary: energySummary(hass, b, consumers) });
  const inB = segs.filter((s) => s.floorId === "ground" && s.kind === "consumer" && Math.max(s.a[0], s.b[0]) > 4.3);
  assert.ok(inB.length > 0, "a cable reaches the devices in the second room");
  // rooms far apart (a detached garage) are not wired through the garden
  b.floors[0].rooms = [rect("a", 0, 0, 4, 3), rect("b", 8, 0, 12, 3)];
  b.floors[0].placements = [{ entity_id: "sensor.fridge_power", x: 10, z: 0.5, y: null }];
  const far = findConsumers(hass, b);
  const farSegs = flowSegments({ building: b, consumers: far, summary: energySummary(hass, b, far) });
  assert.equal(farSegs.filter((s) => s.kind === "consumer").length, 0);
});

test("two lights on one device each take their own meter: PowerCalc's by its name, else one of the light's room (#743)", () => {
  const hass = hassWith(
    [st("light.bath_ceiling", "on"), st("light.office", "on"), power("sensor.office_power_x", "9"), power("sensor.bath_ceiling_power", "12")],
    {
      "light.bath_ceiling": { entity_id: "light.bath_ceiling", device_id: "act", area_id: "bath" },
      "light.office": { entity_id: "light.office", device_id: "act", area_id: "office" },
      "sensor.office_power_x": { entity_id: "sensor.office_power_x", device_id: "act", area_id: "office" },
      "sensor.bath_ceiling_power": { entity_id: "sensor.bath_ceiling_power", device_id: "act", area_id: "bath" },
    },
  );
  assert.equal(powerSensorFor(hass, "light.bath_ceiling"), "sensor.bath_ceiling_power");
  assert.equal(powerSensorFor(hass, "light.office"), "sensor.office_power_x");
});

// ------------------------------------------------------------------ source mix (#28)

const at = (grid: number | null, solar: number | null, battery: number | null): EnergySummary => ({ grid, solar, battery, soc: null, tariff: null, consumption: null });

test("source mix: a load on solar only is all solar, on grid only all grid", () => {
  // the sun covers the house and 300 W go out
  assert.deepEqual(sourceMix("consumer", at(-300, 1200, null)), { solar: 1, battery: 0, grid: 0 });
  // night, no battery: everything comes from the grid
  assert.deepEqual(sourceMix("consumer", at(800, 0, null)), { solar: 0, battery: 0, grid: 1 });
  assert.deepEqual(flowColor("consumer", at(800, 0, null)), FLOW_COLORS.grid);
  assert.deepEqual(flowColor("consumer", at(-300, 1200, null)), FLOW_COLORS.solar);
});

test("source mix: a heat pump on part sun, part grid is a blend of both", () => {
  // 1.5 kW of sun and 500 W import: three quarters solar, a quarter grid
  const mix = sourceMix("consumer", at(500, 1500, 0));
  assert.deepEqual(mix, { solar: 0.75, battery: 0, grid: 0.25 });
  // the cable's colour lies between yellow and blue, its dots keep the pure colours in those shares
  const c = flowColor("consumer", at(500, 1500, 0));
  assert.notDeepEqual(c, FLOW_COLORS.solar);
  assert.notDeepEqual(c, FLOW_COLORS.grid);
  assert.deepEqual(flowDots(mix), [
    { color: FLOW_COLORS.solar, share: 0.75 },
    { color: FLOW_COLORS.grid, share: 0.25 },
  ]);
});

test("further inverter setups add up in the totals and keep their own readings (#285)", () => {
  const b = house();
  b.energy = {
    ...b.energy,
    battery: "sensor.bat1",
    battery_soc: "sensor.soc1",
    systems: [{ id: "s2", name: "Second", inverter: null, grid: null, grid_invert: false, solar: "sensor.solar2", battery: "sensor.bat2", battery_invert: true, battery_soc: "sensor.soc2" }],
  };
  const hass = hassWith([power("sensor.grid", "100"), power("sensor.solar", "1000"), power("sensor.solar2", "500"), power("sensor.bat1", "200"), power("sensor.bat2", "300"), st("sensor.soc1", "80"), st("sensor.soc2", "40")]);
  const s = energySummary(hass, b, []);
  assert.equal(s.solar, 1500);
  assert.equal(s.battery, 200 - 300); // the second setup's sign is inverted
  assert.equal(s.soc, 60);
  assert.equal(s.systems?.[0].soc, 40);
  assert.equal(s.systems?.[0].solar, 500);
});

test("a plan with one setup reads as before (#285)", () => {
  const b = house();
  const hass = hassWith([power("sensor.grid", "100"), power("sensor.solar", "1000")]);
  const s = energySummary(hass, b, []);
  assert.equal(s.solar, 1000);
  assert.equal(s.systems, undefined);
});

test("a battery shows its own charge, else its inverter's setup, else the house average (#282)", () => {
  const b = emptyBuilding();
  const fl = newFloor("g", "G", 0);
  const item = (id: string, type: string, x: number, extra: Record<string, unknown> = {}) => ({ id, type, x, z: 0, w: 1, d: 1, h: 1, rotation: 0, ...extra }) as unknown as Building["floors"][number]["furniture"][number];
  fl.furniture = [item("inv1", "inverter", 0), item("inv2", "inverter", 10), item("b1", "home_battery", 1, { soc: "sensor.own" }), item("b2", "home_battery", 9), item("b3", "home_battery", 1)];
  b.floors = [fl];
  b.energy = { ...b.energy, battery_soc: "sensor.soc1", systems: [{ id: "s2", name: "", inverter: "inv2", grid: null, grid_invert: false, solar: null, battery: null, battery_invert: false, battery_soc: "sensor.soc2" }] };
  const hass = hassWith([st("sensor.own", "77"), st("sensor.soc1", "80"), st("sensor.soc2", "30")]);
  const sum = energySummary(hass, b, []);
  const get = (id: string) => batteryCharge(hass, b, "g", fl.furniture.find((x) => x.id === id)!, sum);
  assert.deepEqual(get("b1"), { soc: 77, own: true });
  assert.deepEqual(get("b2"), { soc: 30, own: false });
  assert.deepEqual(get("b3"), { soc: 80, own: false });
});

test("PV from the strings when the plant's sensor tells nothing or reads 0 while they make power", () => {
  assert.equal(pvWithStrings(null, 1200), 1200);
  assert.equal(pvWithStrings(0, 1200), 1200);
  // a real reading wins; tiny string values (night, standby) do not override 0
  assert.equal(pvWithStrings(900, 1200), 900);
  assert.equal(pvWithStrings(0, 20), 0);
  assert.equal(pvWithStrings(450, null), 450);
  assert.equal(pvWithStrings(null, null), null);
});

test("the summary takes the strings' power when the plant's sensor reads 0, or when the plan has none", () => {
  const b = house();
  b.settings.roof.strings = [
    { id: "s1", name: "S1", entity: "sensor.s1", inverter: null },
    { id: "s2", name: "S2", entity: "sensor.s2", inverter: null },
    { id: "s3", name: "S3", entity: "none", inverter: null },
  ];
  // a plant sensor that reads 0 beside two strings making power
  let hass = hassWith([power("sensor.grid", "-300"), power("sensor.solar", "0"), power("sensor.s1", "0.4", "kW"), power("sensor.s2", "700")]);
  assert.equal(stringsPower(hass, b), 1100);
  assert.equal(energySummary(hass, b, []).solar, 1100);
  // a plant sensor with a real reading stays
  hass = hassWith([power("sensor.grid", "-300"), power("sensor.solar", "900"), power("sensor.s1", "400"), power("sensor.s2", "700")]);
  assert.equal(energySummary(hass, b, []).solar, 900);
  // no plant sensor at all: the strings count
  b.energy = { ...b.energy, solar: null };
  hass = hassWith([power("sensor.grid", "-300"), power("sensor.s1", "400"), power("sensor.s2", "700")]);
  assert.equal(energySummary(hass, b, []).solar, 1100);
  // strings whose sensors do not answer change nothing
  hass = hassWith([power("sensor.grid", "-300")]);
  assert.equal(stringsPower(hass, b), null);
  assert.equal(energySummary(hass, b, []).solar, null);
});

test("strings by inverter: one plant's strings, and none counted twice for a setup of its own", () => {
  const b = house();
  b.settings.roof.strings = [
    { id: "s1", name: "S1", entity: "sensor.s1", inverter: "inv1" },
    { id: "s2", name: "S2", entity: "sensor.s2", inverter: "inv2" },
  ];
  const hass = hassWith([power("sensor.solar", "0"), power("sensor.solar2", "500"), power("sensor.s1", "300"), power("sensor.s2", "500")]);
  assert.equal(stringsPower(hass, b, "inv1"), 300);
  assert.equal(stringsPower(hass, b, "inv2"), 500);
  assert.equal(stringsPower(hass, b, "inv3"), null);
  // inverter 2 has a setup with its own sensor: its 500 W is not taken from the strings as well
  b.energy = { ...b.energy, systems: [{ id: "sys", name: "Second", inverter: "inv2", grid: null, grid_invert: false, solar: "sensor.solar2", battery: null, battery_invert: false, battery_soc: null }] };
  assert.equal(energySummary(hass, b, []).solar, 800);
});

test("PowerCalc meters named after the lights' names go to their own light, a light without one gets none (#527)", () => {
  const named = (id: string, state: string, name: string) => ({ ...st(id, state), attributes: { ...st(id, state).attributes, friendly_name: name } });
  const meter = (id: string, name: string) => ({ ...power(id, "5"), attributes: { ...power(id, "5").attributes, friendly_name: name } });
  const reg = (id: string) => ({ entity_id: id, device_id: "act" });
  const ids = ["light.dg_bad_decke", "light.ug_flur_decke", "light.eg_flur_decke", "sensor.licht_dg_bad_decke_power", "sensor.pc_ug_flur"];
  const hass = hassWith(
    [
      named("light.dg_bad_decke", "on", "DG Bad Decke"),
      named("light.ug_flur_decke", "on", "UG Flur Decke"),
      named("light.eg_flur_decke", "on", "EG Flur Decke"),
      meter("sensor.licht_dg_bad_decke_power", "Licht DG Bad Decke power"),
      meter("sensor.pc_ug_flur", "Licht UG Flur Decke power"),
    ],
    Object.fromEntries(ids.map((id) => [id, reg(id)])),
  );
  // by the entity id inside the meter's id, and by the light's name inside the meter's name
  assert.equal(powerSensorFor(hass, "light.dg_bad_decke"), "sensor.licht_dg_bad_decke_power");
  assert.equal(powerSensorFor(hass, "light.ug_flur_decke"), "sensor.pc_ug_flur");
  // no meter of its own: not the bathroom's
  assert.equal(powerSensorFor(hass, "light.eg_flur_decke"), null);
});

test("today's solar statistics are asked for in watts: a plant measured in kW showed 0 kWh and a peak of 8 W (#574)", async () => {
  let asked: Record<string, unknown> = {};
  const hass = { callWS: async (m: Record<string, unknown>) => ((asked = m), { "sensor.pv": [] }) };
  await fetchSolarRows(hass as never, ["sensor.pv"]);
  assert.deepEqual(asked.units, { power: "W" });
  assert.equal(asked.period, "5minute");
});

test("the house's use is unknown, not 0 W, while the grid's own sensor tells nothing", () => {
  const b = house();
  b.energy = { ...b.energy, grid: "sensor.sample_grid", solar: "sensor.sample_solar", battery: null, consumption: null };
  const night = (grid: string) => energySummary(hassWith([power("sensor.sample_grid", grid), power("sensor.sample_solar", "0")]), b, [], { solar: [], battery: [], charge: [], soc: [], batteries: [], grid: null, gridExport: null } as never);
  assert.equal(night("760").consumption, 760);
  assert.equal(night("unavailable").grid, null);
  assert.equal(night("unavailable").consumption, null);
});
