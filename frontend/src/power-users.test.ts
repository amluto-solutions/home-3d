import assert from "node:assert/strict";
import { test } from "node:test";
import { energySummary, type Consumer, type EnergySummary } from "./energy.ts";
import "./i18n.ts";
import { emptyBuilding, newFloor } from "./model.ts";
import { batteryNow, batteryWord, powerSentence, powerUsers } from "./power-users.ts";
import type { HomeAssistant } from "./types.ts";

const hass = (names: Record<string, string>, watts: Record<string, number> = {}): HomeAssistant =>
  ({ language: "en", entities: {}, devices: {}, areas: {}, states: Object.fromEntries(Object.entries(names).map(([id, n]) => [id, { entity_id: id, state: String(watts[id] ?? "on"), attributes: { friendly_name: n, unit_of_measurement: "W" } }])) }) as unknown as HomeAssistant;
const use = (id: string, power: number, more: Partial<Consumer> = {}): Consumer => ({ id, powerEntity: more.powerEntity ?? `${id}_power`, floorId: "g", x: 1, z: 1, power, ...more });
const sum = (e: Partial<EnergySummary>): EnergySummary => ({ grid: null, solar: null, battery: null, soc: null, tariff: null, consumption: null, ...e });
const plan = () => {
  const b = emptyBuilding();
  b.floors = [newFloor("g", "Ground floor", 0)];
  return b;
};
const w = (x: number) => `${Math.round(x)} W`;

test("the five largest and the rest add up to the house", () => {
  const names = Object.fromEntries(["Kettle", "Fridge", "Desk", "Pump", "Oven", "Radio", "Clock"].map((n) => [`switch.${n.toLowerCase()}`, n]));
  const now = powerUsers(hass(names), plan(), Object.keys(names).map((id, i) => use(id, 100 * (i + 1))), sum({ consumption: 3000 }));
  assert.deepEqual(now.users.map((u) => u.name), ["Clock", "Radio", "Oven", "Pump", "Desk"]);
  assert.equal(now.users.reduce((n, u) => n + u.watts, 0) + now.rest!, 3000);
});

test("a plug behind a measured circuit counts once, also when the circuit is not in the plan", () => {
  const h = hass({ "switch.heater": "Heater", "sensor.sockets": "Upstairs sockets" }, { "sensor.sockets": 900 });
  for (const placed of [true, false]) {
    const now = powerUsers(h, plan(), [use("switch.heater", 700, { circuit: "sensor.sockets" }), ...(placed ? [use("sensor.sockets", 900, { powerEntity: "sensor.sockets" })] : [])], sum({ consumption: 1000 }));
    assert.deepEqual(now.users.map((u) => [u.name, u.watts]), [["Heater", 700], ["Upstairs sockets, other", 200]], `placed: ${placed}`);
    assert.equal(now.rest, 100);
  }
});

test("the car and the battery are not the house", () => {
  const h = hass({ "sensor.box": "Wallbox", "switch.kettle": "Kettle", "sensor.home_battery": "Home battery" });
  const list = [use("sensor.box", 7000, { wallbox: true }), use("switch.kettle", 2000), use("sensor.home_battery", 500)];
  const now = powerUsers(h, plan(), list, sum({ grid: 9300, consumption: 9300 }));
  assert.equal(now.car, 7000);
  assert.equal(now.house, 2300);
  assert.deepEqual(now.users.map((u) => u.name), ["Kettle"]);
  assert.equal(now.rest, 300);
});

test("an inverted grid sensor and a home without a battery sensor say the right words", () => {
  const b = plan();
  Object.assign(b.energy, { grid: "sensor.grid", grid_invert: true, solar: "sensor.sun", consumption: "sensor.house", battery_soc: "sensor.soc" });
  const at = (grid: number, solar: number, house: number, soc: number) => {
    const h = hass({ "sensor.grid": "Grid", "sensor.sun": "Sun", "sensor.house": "House", "sensor.soc": "Charge" }, { "sensor.grid": grid, "sensor.sun": solar, "sensor.house": house, "sensor.soc": soc });
    const e = energySummary(h, b, []);
    const battery = batteryNow(e, true);
    return [powerSentence(h, e, battery), batteryWord(h, battery, w)];
  };
  // this meter counts what the house buys as a minus
  assert.deepEqual(at(-1200, 0, 1158, 4), ["All of it comes from the grid, the battery is empty", ""]);
  assert.deepEqual(at(0, 0, 600, 60), ["The house runs on the battery", "gives 600 W"]);
  assert.deepEqual(at(0, 3000, 500, 60), ["The house runs on the sun", "takes 2500 W"]);
  assert.deepEqual(at(-700, 500, 1200, 5), ["The grid gives what the sun does not", ""]);
  assert.deepEqual(at(-900, 0, 1500, 50), ["The battery helps, the rest comes from the grid", "gives 600 W"]);
  assert.deepEqual(at(2000, 2500, 500, 99), ["The battery is full, the rest goes to the grid", ""]);
});

test("without any reading there is nothing to say", () => {
  const now = powerUsers(hass({}), plan(), [], null);
  assert.deepEqual([now.house, now.users.length, now.rest, now.car], [null, 0, null, 0]);
  assert.equal(batteryNow(sum({ soc: 50 }), false), null);
});

/** A garage circuit with the battery, a charger and a plug on it; the battery's sensor counts the cells, the circuit the cable. */
function garage(v: { garage: number; house: number; battery: number; grid: number; pump?: number; car?: number }, cable: string | null) {
  const names = { "sensor.garage": "Garage", "sensor.house_power": "House", "sensor.cells": "Cells", "sensor.net": "Net", "sensor.pump": "Heat pump", "sensor.box_charge": "Charge rate", "sensor.zappi_ct_grid": "Zappi CT grid", "sensor.zappi_status": "Zappi status" };
  const h = hass(names, { "sensor.garage": v.garage, "sensor.house_power": v.house, "sensor.cells": v.battery, "sensor.net": v.grid, "sensor.pump": v.pump ?? 0, "sensor.box_charge": v.car ?? 0, "sensor.zappi_ct_grid": 6714 });
  const b = plan();
  Object.assign(b.energy, { grid: "sensor.net", grid_invert: true, battery: "sensor.cells", consumption: "sensor.house_power" });
  b.floors[0]!.furniture = [{ id: "cells", type: "home_battery", x: 1, z: 1, w: 1, d: 1, h: 1, rotation: 0, power: "sensor.cells", circuit: cable } as unknown as (typeof b.floors)[number]["furniture"][number]];
  const list = [
    use("sensor.garage", Math.max(0, v.garage), { powerEntity: "sensor.garage" }),
    use("sensor.pump", v.pump ?? 0, { powerEntity: "sensor.pump" }),
    use("sensor.box_charge", v.car ?? 0, { powerEntity: "sensor.box_charge", wallbox: true, circuit: "sensor.garage" }),
    use("sensor.zappi_status", 6714, { powerEntity: "sensor.zappi_ct_grid" }),
  ];
  const now = powerUsers(h, b, list, energySummary(h, b, list));
  return { ...now, garage: now.users.find((u) => u.name.startsWith("Garage"))?.watts ?? 0, all: now.users.reduce((n, u) => n + u.watts, 0) + (now.rest ?? 0) };
}

test("the battery's charge is not the garage's use, with its circuit named or found; the charger's grid clamp is no car", () => {
  for (const cable of ["sensor.garage", null]) {
    const now = garage({ garage: 3859, house: 2894, battery: -3435, grid: -6610, pump: 1402 }, cable);
    assert.equal(now.car, 0);
    assert.ok(now.garage >= 100 && now.garage <= 400, `garage ${now.garage}`);
    assert.deepEqual(now.users.map((u) => u.name), ["Heat pump", "Garage, other"]);
    assert.equal(Math.round(now.all), 2894);
  }
});

test("a car that charges beside the battery is taken off the circuit too", () => {
  const now = garage({ garage: 10859, house: 2894, battery: -3435, grid: -13610, pump: 1402, car: 7000 }, "sensor.garage");
  assert.equal(now.car, 7000);
  assert.ok(now.garage >= 100 && now.garage <= 400, `garage ${now.garage}`);
});

test("a battery that gives into the circuit does not hide what the circuit uses", () => {
  // 105 W in the garage, 2180 W from the cells, 2000 W on the cable: a clamp with a sign, then one without
  for (const reads of [-1895, 1895]) assert.equal(Math.round(garage({ garage: reads, house: 1900, battery: 2180, grid: 100, pump: 1402 }, "sensor.garage").garage), 105, String(reads));
  assert.equal(Math.round(garage({ garage: -1895, house: 1900, battery: 2180, grid: 100, pump: 1402 }, null).garage), 105, "without a named circuit");
});

test("no row is more than the house, and a circuit without the battery stays as it is", () => {
  assert.ok(garage({ garage: 3859, house: 2894, battery: 0, grid: -2894 }, null).garage <= 2894);
  assert.equal(garage({ garage: 900, house: 2894, battery: -3435, grid: -6610, pump: 1402 }, null).garage, 900);
});

test("what a machine tells of its processor is not a second user beside the plug that feeds it", () => {
  const h = hass({ "switch.server": "Server", "sensor.server_cpu_power": "Server CPU power", "sensor.box_package_0_power": "Box package 0 power", "switch.gpu": "GPU bench", "sensor.cellar_power": "Cellar" });
  const own = (id: string, watts: number) => use(id, watts, { powerEntity: id });
  const now = powerUsers(h, plan(), [use("switch.server", 90), own("sensor.server_cpu_power", 63), own("sensor.box_package_0_power", 40), use("switch.gpu", 30), own("sensor.cellar_power", 20)], sum({ consumption: 200 }));
  assert.deepEqual(now.users.map((u) => u.id), ["switch.server", "switch.gpu", "sensor.cellar_power"]);
  assert.equal(now.rest, 60);
});

test("a plug that is only a number has the name that the Energy dashboard gives it, below the plan's own (#854)", () => {
  const h = hass({ "switch.plug_7": "Plug 7", "sensor.plug_7_power": "Plug 7 Power", "sensor.pump_a_power": "Pump A Power", "sensor.pump_b_power": "Pump B Power" });
  for (const [id, device_id] of [["switch.plug_7", "p"], ["sensor.plug_7_power", "p"], ["sensor.plug_7_total", "p"], ["sensor.pump_a_power", "m"], ["sensor.pump_b_power", "m"], ["sensor.pump_a_energy", "m"]] as const) h.entities![id] = { entity_id: id, device_id } as never;
  for (const id of ["sensor.plug_7_power", "sensor.pump_a_power", "sensor.pump_b_power"]) h.states[id]!.attributes.device_class = "power";
  const list = [use("switch.plug_7", 90, { powerEntity: "sensor.plug_7_power" }), use("sensor.pump_a_power", 60, { powerEntity: "sensor.pump_a_power" }), use("sensor.pump_b_power", 50, { powerEntity: "sensor.pump_b_power" })];
  const names = (b: ReturnType<typeof plan>, dashboard: Parameters<typeof powerUsers>[5]) => powerUsers(h, b, list, sum({ consumption: 200 }), undefined, dashboard).users.map((u) => u.name);
  const plain = names(plan(), null);
  const said = [{ stat_consumption: "sensor.plug_7_total", name: "Fridge" }, { stat_consumption: "sensor.pump_a_energy", name: "Cellar" }];
  assert.deepEqual(names(plan(), []), plain, "a home without the dashboard");
  assert.deepEqual(names(plan(), said), ["Fridge", plain[1], plain[2]], "a meter with two circuits is not guessed");
  assert.equal(names(plan(), [{ stat_consumption: "sensor.pump_a_energy", stat_rate: "sensor.pump_b_power", name: "Cellar" }])[2], "Cellar", "the same sensor says it");
  assert.equal(names(plan(), [{ stat_consumption: "sensor.plug_7_total" }])[0], plain[0], "no name given there");
  const b = plan();
  b.floors[0]!.placements = [{ entity_id: "switch.plug_7", name: "Freezer", x: 1, z: 1, y: 0.3 }] as never;
  assert.equal(names(b, said)[0], "Freezer");
});
