import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";

const { Fp3dWeatherPage, STALE_MS, forgetForecasts } = await import("./weather-page.ts");
const { weatherHost } = await import("../weather-open.ts");

const NOW = Date.parse("2026-11-03T13:20:00Z");
const ID = "weather.sample_home";
type Any = Record<string, any>;

function flat(v: unknown): string {
  if (v == null || typeof v === "symbol" || typeof v === "function") return "";
  if (Array.isArray(v)) return v.map(flat).join("");
  if (typeof v === "object" && "strings" in (v as object)) {
    const t = v as { strings: readonly string[]; values: unknown[] };
    return t.strings.map((s, i) => s + (i < t.values.length ? flat(t.values[i]) : "")).join("");
  }
  return typeof v === "object" ? "" : String(v);
}
// (numbers in our texts stand between marks for the writing direction)
const said = (el: Any) => flat(el.render()).replace(/[\u2066-\u2069]/g, "").replace(/\s+/g, " ");

const FULL = { temperature: 8.4, temperature_unit: "°C", humidity: 81, dew_point: 5.2, cloud_coverage: 60, uv_index: 1.2, pressure: 1012, pressure_unit: "hPa", wind_speed: 12, wind_speed_unit: "mph", wind_bearing: 225, precipitation_unit: "mm", supported_features: 3 };
const hours = Array.from({ length: 48 }, (_, i) => ({ datetime: new Date(Date.parse("2026-11-03T13:00:00Z") + i * 3600_000).toISOString(), condition: "cloudy", temperature: 8 + (i % 5), precipitation: i === 4 ? 0.6 : 0, wind_speed: 10, wind_bearing: 200 }));
const days = ["03", "04", "05", "06"].map((d, i) => ({ datetime: `2026-11-${d}T12:00:00Z`, condition: "rainy", temperature: 10 + i, templow: 2 + i, precipitation: i }));

function make(attributes: Any = FULL, lists: Any = { hourly: hours, daily: days }, state = "cloudy") {
  const asked: string[] = [];
  const hass: Any = {
    language: "en",
    locale: { language: "en", time_format: "24" },
    config: { time_zone: "UTC", unit_system: { temperature: "°C" } },
    states: { [ID]: { entity_id: ID, state, attributes } },
    callWS: async (m: Any) => {
      asked.push(m.service_data.type);
      if (!lists[m.service_data.type]) throw new Error("not supported");
      return { response: { [ID]: { forecast: lists[m.service_data.type] } } };
    },
  };
  const el = new Fp3dWeatherPage() as Any;
  el.entity = ID;
  el._now = NOW;
  const host: Any = { tagName: "HOME-3D-PANEL", hass };
  Object.defineProperty(el, "host", { value: host });
  return { el, host, hass, asked, lists };
}
const done = () => new Promise((r) => setTimeout(r, 5));
beforeEach(() => forgetForecasts());

test("the page: now with its values, the hours as a curve, the days, and a day opens its hours (#846)", async () => {
  const { el, asked } = make();
  el.follow(NOW);
  assert.match(said(el), /Loading the forecast/);
  await done();
  assert.deepEqual(asked, ["hourly", "daily"], "only what the entity has");
  const page = said(el);
  assert.match(page, /role="dialog" aria-modal="true"/);
  for (const text of ["Humidity", "Dew point 5°", "Pressure", "1,012", "Clouds", "UV index", "Low", "SW", "Rain from 17:00", "Hour by hour", "The days ahead"]) assert.ok(page.includes(text), text);
  assert.doesNotMatch(page, /Visibility|gusts|Feels like|Sunrise/, "what is not given is not there");
  assert.match(page, /aria-label=Hour by hour\. Temperature 8° to 12°\. Rain from 17:00/, "the curve in words");
  assert.match(page, /17:00, cloudy, 12°, Rain 0\.6 mm, Wind 10 mph S/);
  assert.match(page, /aria-label=Today, November 3, rainy, 2° to 10°/);
  // the days whose hours are known are buttons, the last one is a line
  assert.equal(page.match(/<button class="row"/g)?.length, 3);
  assert.doesNotMatch(page, /class="inside"/);
  el._day = "2026-11-04";
  assert.match(said(el), /class="inside" id="hours-2026-11-04"/);
});

test("a dry forecast has no empty place for rain", async () => {
  const { el } = make(FULL, { hourly: hours.map((h) => ({ ...h, precipitation: 0 })) });
  el.follow(NOW);
  await done();
  assert.match(said(el), /No rain in the next 24 hours/);
  assert.doesNotMatch(said(el), /class="rain"|class="r"/);
});

test("an entity with little: only the days, or no forecast at all", async () => {
  const a = make({ temperature: 60, temperature_unit: "°F" }, { daily: days });
  a.el.follow(NOW);
  await done();
  assert.deepEqual(a.asked, ["hourly", "daily", "twice_daily"]);
  const page = said(a.el);
  assert.doesNotMatch(page, /Hour by hour|Humidity|Wind/);
  assert.match(page, /The days ahead/);
  forgetForecasts();
  const b = make({ temperature: 60, supported_features: 0 }, {});
  b.el.follow(NOW);
  await done();
  assert.deepEqual(b.asked, []);
  assert.match(said(b.el), /This weather entity has no forecast/);
});

test("the forecast comes again after ten minutes, not before; an old one stays when nothing comes", async () => {
  const { el, asked, lists } = make();
  el.follow(NOW);
  await done();
  el.follow(NOW + STALE_MS - 1000);
  await done();
  assert.equal(asked.length, 2);
  delete lists.hourly;
  delete lists.daily;
  el.follow(NOW + STALE_MS);
  await done();
  assert.equal(asked.length, 4);
  assert.match(said(el), /The days ahead/);
  // opened again: at once what was there
  const next = make();
  next.el.follow(NOW + STALE_MS + 1000);
  assert.match(said(next.el), /The days ahead/);
  assert.equal(next.asked.length, 0);
});

test("the page follows the weather of Home Assistant, and nothing else", async () => {
  const { el, host, hass } = make();
  el.follow(NOW);
  await done();
  const first = el.hass;
  host.hass = { ...hass, states: { ...hass.states, "light.sample": { state: "on" } } };
  el.follow(NOW);
  assert.equal(el.hass, first, "a lamp draws nothing");
  host.hass = { ...hass, states: { [ID]: { ...hass.states[ID], state: "rainy", attributes: { ...FULL, temperature: 3 } } } };
  el.follow(NOW);
  assert.match(said(el), /rainy/);
});

test("the wheel moves the hours, at their end the page", () => {
  const { el } = make();
  (globalThis as Any).getComputedStyle = () => ({ direction: "ltr" });
  const strip = { left: 0, get scrollLeft() { return this.left; }, set scrollLeft(v: number) { this.left = Math.max(0, Math.min(100, v)); } };
  const turn = (deltaY: number) => {
    let kept = false;
    el.onWheel({ currentTarget: strip, deltaX: 0, deltaY, deltaMode: 0, preventDefault: () => (kept = true) });
    return [strip.left, kept];
  };
  assert.deepEqual([turn(60), turn(60), turn(60), turn(-20)], [[60, true], [100, true], [100, false], [80, true]]);
});

test("it opens in the outermost element of ours: the panel, or the card on a dashboard", () => {
  const el = (tagName: string, host?: Any): Any => ({ tagName, shadowRoot: {}, parentNode: host ? { host } : null });
  const panel = el("HOME-3D-PANEL", el("HA-PANEL"));
  assert.equal(weatherHost(el("FP3D-WEATHER-TILE", el("FP3D-VIEW3D", panel)) as never), panel);
  const card = el("HOME-3D-CARD", el("HUI-CARD"));
  assert.equal(weatherHost(el("FP3D-WEATHER-TILE", el("FP3D-VIEW3D", card)) as never), card);
});

test("the present hour says what the large number says, in the strip and in the opened day; no unit leaves no comma", async () => {
  const { el } = make({ temperature: 15, temperature_unit: "°C" }, undefined, "sunny");
  el.follow(NOW);
  await done();
  el._day = "2026-11-03";
  const page = said(el);
  assert.equal(page.match(/Now, sunny, 15°/g)?.length, 2);
  assert.doesNotMatch(page, /(Rain|Wind),\s*</);
});
