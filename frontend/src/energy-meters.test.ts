import assert from "node:assert/strict";
import { test } from "node:test";
import { countsAs, meterKind, metersToday } from "./energy-meters.ts";
import { meterCost } from "./energy-rates.ts";
import { meterRows } from "./flow-view.ts";
import type { HomeAssistant } from "./types.ts";

const st = (unit: string, more: object = {}) => ({ state: "1", attributes: { unit_of_measurement: unit, ...more } });
const hass = {
  language: "en",
  states: { "sensor.gas": st("m³", { device_class: "gas" }), "sensor.water": st("m³"), "sensor.gas_energy": st("kWh", { device_class: "energy" }), "sensor.house": st("kWh", { device_class: "energy" }) },
} as unknown as HomeAssistant;
const plan = (gas: string | null, water: string | null) => ({ energy: { gas, water } }) as never;

test("gas and water today: in the meter's unit, a household's water in litres; a meter with nothing recorded is left out", () => {
  assert.deepEqual(metersToday(hass, plan("sensor.gas", "sensor.water"), { gas: 3.21, water: 0.21 }), [
    { kind: "gas", text: "3.21 m³", on: true },
    { kind: "water", text: "210 l", on: true },
  ]);
  assert.deepEqual(metersToday(hass, plan("sensor.gas_energy", null), { gas: 34.52, water: null }), [{ kind: "gas", text: "34.5 kWh", on: true }]);
  assert.deepEqual(metersToday(hass, plan("sensor.gas", null), null), []);
});

test("a gas meter may count kWh when it is called gas; an electricity meter is never offered", () => {
  assert.ok(countsAs(hass, "sensor.gas", "gas"));
  assert.ok(countsAs(hass, "sensor.gas_energy", "gas"));
  assert.ok(!countsAs(hass, "sensor.house", "gas"));
  assert.ok(!countsAs(hass, "sensor.gas_energy", "water"));
  assert.equal(meterKind("sofa"), null);
});

test("the cost comes from the energy dashboard's source of that meter: its own, or the one Home Assistant made", () => {
  const prefs = { energy_sources: [{ type: "grid" }, { type: "gas", stat_energy_from: "sensor.gas", stat_cost: null }, { type: "water", stat_energy_from: "sensor.water", stat_cost: "sensor.water_cost" }] } as never;
  const info = { cost_sensors: { "sensor.gas": "sensor.gas_cost" } } as never;
  assert.equal(meterCost(prefs, info, "gas", "sensor.gas"), "sensor.gas_cost");
  assert.equal(meterCost(prefs, info, "water", "sensor.water"), "sensor.water_cost");
  assert.equal(meterCost(prefs, info, "gas", "sensor.other"), null);
  assert.equal(meterCost(null, null, "gas", "sensor.gas"), null);
});

test("in the key they carry words and no watts, so they are in no sum", () => {
  const [gas] = meterRows(hass, [{ kind: "gas", text: "3.21 m³", on: true }]);
  assert.deepEqual([gas.source, gas.watts, gas.soc, gas.text, gas.takes], ["gas", null, null, "3.21 m³", false]);
});
