// Festive roof (#594): its settings on the Seasonal themes card read and write the plan's settings.winter, with the
// season settings' visibility.
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Building } from "../model.ts";
import { settingById, settingsIn, shown, type SettingsEnv } from "./registry.ts";
import { sampleBuilding, sampleHass } from "./settings.fixture.ts";

const env = (building: Building = sampleBuilding()): SettingsEnv => ({ building, hass: sampleHass(), prefs: { get: () => null, set: () => undefined }, lastView: null, remote: {} }) as unknown as SettingsEnv;
const IDS = ["winter.roof_lights", "winter.roof_color", "winter.roof_entity", "winter.roof_outline", "winter.christmas_snow", "winter.snow"];

test("festive roof: the settings sit on the Seasonal themes card with their defaults", () => {
  const e = env();
  for (const id of IDS) {
    const s = settingById(id);
    assert.ok(s, id);
    assert.equal(s!.card, "seasons", id);
    assert.equal(shown(s!, e), true, id);
  }
  assert.deepEqual(IDS.map((id) => settingById(id)!.read(e)), [true, "warm", null, false, true, true]);
  assert.ok(settingsIn("fun", e).some((s) => s.id === "winter.roof_lights"));
});

test("festive roof: each setting writes settings.winter and reads back what it wrote", () => {
  let b = sampleBuilding();
  const write = (id: string, v: unknown) => (b = settingById(id)!.write!(env(b), v as never) as Building);
  write("winter.roof_lights", false);
  assert.deepEqual(b.settings.winter, { roof_lights: false });
  assert.equal(settingById("winter.roof_lights")!.read(env(b)), false);
  // the lights' own rows hide while the lights are off
  assert.equal(shown(settingById("winter.roof_color")!, env(b)), false);
  assert.equal(shown(settingById("winter.roof_entity")!, env(b)), false);
  write("winter.roof_lights", true);
  write("winter.roof_color", "multi");
  write("winter.roof_entity", "switch.sample_tree");
  write("winter.roof_outline", true);
  write("winter.christmas_snow", false);
  write("winter.snow", false);
  assert.deepEqual(b.settings.winter, { roof_lights: true, roof_color: true, roof_entity: "switch.sample_tree", roof_outline: true, christmas_snow: false, snow: false });
  assert.deepEqual(IDS.map((id) => settingById(id)!.read(env(b))), [true, "multi", "switch.sample_tree", true, false, false]);
  write("winter.roof_color", "warm");
  assert.equal(b.settings.winter?.roof_color, false);
  // only lights and switches can be followed
  const c = settingById("winter.roof_entity")!.control;
  assert.ok(c.kind === "entity" && c.filter("light.porch", env(b)) && c.filter("switch.plug", env(b)) && !c.filter("sensor.power", env(b)));
});

test("festive roof: hidden with the easter eggs, like the holidays", () => {
  const b = sampleBuilding();
  b.settings.easter_eggs = false;
  for (const id of IDS) assert.equal(shown(settingById(id)!, env(b)), false, id);
});
