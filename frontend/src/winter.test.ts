// Festive roof (#594): the seasons of the fairy lights and the Christmas snow, the lights' entity and the snow from the
// weather. Ported in part from NeonPlan 3D 4.0.2 (MIT, Mastershort), frontend/src/winter.test.ts.
import assert from "node:assert/strict";
import { test } from "node:test";
import { emptyBuilding, newFloor, type Building } from "./model.ts";
import { christmasDays, lawnSnow, lightSeason, roofLightsMode, roofSnowLevel, snowLevel } from "./winter.ts";
import type { HomeAssistant } from "./types.ts";

const plan = (winter: Building["settings"]["winter"] = {}): Building => {
  const b = emptyBuilding();
  b.settings.winter = winter;
  b.floors = [{ ...newFloor("eg", "EG", 0), outdoor: [{ id: "lawn", type: "lawn", points: [[0, 0], [5, 0], [5, 5], [0, 5]] }] } as never];
  return b;
};
const hass = (states: Record<string, { state: string; attributes?: Record<string, unknown> }>) => ({ states }) as unknown as HomeAssistant;
const memory = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
};

test("winter: the fairy lights' season runs from 1 December to 6 January, over the turn of the year", () => {
  const days = (y: number, m: number, d: number) => lightSeason(new Date(y, m, d, 12));
  assert.equal(days(2026, 10, 30), false, "30 November");
  assert.equal(days(2026, 11, 1), true, "1 December");
  assert.equal(days(2026, 11, 31), true, "31 December");
  assert.equal(days(2027, 0, 1), true, "1 January");
  assert.equal(days(2027, 0, 6), true, "6 January (Twelfth Night)");
  assert.equal(days(2027, 0, 7), false, "7 January");
  assert.equal(lightSeason(new Date(2027, 0, 6, 23, 59)), true, "to the end of the day");
  assert.equal(days(2026, 6, 1), false, "July");
});

test("winter: Christmas snow lies from Christmas Eve to Boxing Day", () => {
  assert.deepEqual(
    [23, 24, 25, 26, 27].map((d) => christmasDays(new Date(2026, 11, d, 0, 1))),
    [false, true, true, true, false],
  );
  assert.equal(christmasDays(new Date(2026, 10, 25)), false, "25 November");
  assert.equal(roofSnowLevel(plan(), 0, new Date(2026, 11, 25)), 1);
  assert.equal(roofSnowLevel(plan(), 0, new Date(2026, 11, 27)), 0);
  assert.equal(roofSnowLevel(plan({ christmas_snow: false }), 0, new Date(2026, 11, 25)), 0, "switched off");
  assert.equal(roofSnowLevel(plan({ christmas_snow: false }), 0.5, new Date(2026, 11, 25)), 0.5, "the weather's snow stays");
  const noEggs = plan();
  noEggs.settings.easter_eggs = false;
  assert.equal(roofSnowLevel(noEggs, 0, new Date(2026, 11, 25)), 0, "no surprises: no Christmas snow");
});

test("winter: the fairy lights shine in their season (warm or colourful), or with their own switch", () => {
  const none = hass({});
  assert.equal(roofLightsMode(none, plan(), new Date(2026, 10, 28, 20)), "off", "before December");
  assert.equal(roofLightsMode(none, plan(), new Date(2026, 11, 2, 12)), "warm", "by day too (faint)");
  assert.equal(roofLightsMode(none, plan({ roof_color: true }), new Date(2027, 0, 3, 20)), "color");
  assert.equal(roofLightsMode(none, plan({ roof_lights: false }), new Date(2026, 11, 2, 20)), "off");
  // with a switch of their own: whenever it is on, also in July
  assert.equal(roofLightsMode(hass({ "light.outside": { state: "on" } }), plan({ roof_entity: "light.outside" }), new Date(2026, 6, 1)), "warm");
  assert.equal(roofLightsMode(hass({ "switch.tree": { state: "off" } }), plan({ roof_entity: "switch.tree" }), new Date(2026, 11, 24, 20)), "off");
  assert.equal(roofLightsMode(hass({}), plan({ roof_entity: "switch.gone" }), new Date(2026, 11, 24, 20)), "off", "a missing entity is off");
  const noEggs = plan();
  noEggs.settings.easter_eggs = false;
  assert.equal(roofLightsMode(none, noEggs, new Date(2026, 11, 2, 20)), "off", "no surprises: no lights");
});

test("winter: snow lies while it snows, stays while it freezes and melts within six hours of a thaw", () => {
  const store = memory();
  const t0 = new Date(2026, 11, 10, 8).getTime();
  const w = (state: string, temperature: number) => hass({ "weather.home": { state, attributes: { temperature } } });
  assert.equal(snowLevel(w("cloudy", -3), plan(), "weather.home", null, t0, store), 0, "never snowed");
  assert.equal(snowLevel(w("snowy", -1), plan(), "weather.home", null, t0, store), 1);
  assert.equal(snowLevel(w("cloudy", -3), plan(), "weather.home", null, t0 + 20 * 3600_000, store), 1, "frozen the next day");
  assert.equal(snowLevel(w("sunny", 5), plan(), "weather.home", null, t0 + 3 * 3600_000, store), 0.5, "half gone after three warm hours");
  assert.equal(snowLevel(w("sunny", 5), plan(), "weather.home", null, t0 + 7 * 3600_000, store), 0);
  assert.equal(snowLevel(w("cloudy", -3), plan(), "weather.home", null, t0 + 4 * 24 * 3600_000, store), 0, "gone after three days");
  assert.equal(snowLevel(w("snowy", -1), plan({ snow: false }), "weather.home", null, t0, store), 0, "switched off");
  assert.equal(snowLevel(w("snowy", -1), plan(), "weather.home", ["rain", "fog"], t0, store), 0, "no snow among the weather effects");
  assert.equal(snowLevel(w("snowy", -1), plan(), null, null, t0, store), 0, "no weather entity");
  assert.equal(lawnSnow(plan(), 1).length, 1);
  assert.equal(lawnSnow(plan(), 0).length, 0);
});
