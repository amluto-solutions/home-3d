import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

for (const k of ["VIEWER", "EDITOR", "LOCATE", "ITEMS", "LANG", "PLAN2D", "FUN", "VOICE", "TIMETRAVEL", "CARD_EDITOR"]) (globalThis as Record<string, unknown>)[`__FP3D_${k}_HASH__`] = "test";
(globalThis as Record<string, unknown>).__FP3D_VERSION__ = "test";
const { weatherReading } = await import("./weather-tile.ts");
const { Fp3dView3d } = (await import("./view3d.ts")) as unknown as { Fp3dView3d: { new (): Record<string, any> } };
const { nightAt, weatherIcon, weatherMark } = await import("../weather-icon.ts");
const { viewSetting, viewSections } = await import("../settings/view-settings.ts");

function flat(v: unknown): string {
  if (v == null || typeof v === "symbol" || typeof v === "function") return "";
  if (Array.isArray(v)) return v.map(flat).join("");
  if (typeof v === "object" && "strings" in (v as object)) {
    const t = v as { strings: readonly string[]; values: unknown[] };
    return t.strings.map((s, i) => s + (i < t.values.length ? flat(t.values[i]) : "")).join("");
  }
  return String(v);
}

const hass = (extra: Record<string, unknown> = {}) => ({
  language: "en",
  locale: { language: "en", time_format: "24" },
  states: { "weather.sample_home": { entity_id: "weather.sample_home", state: "partlycloudy", attributes: { temperature: 14.6, temperature_unit: "°C" } } },
  config: { unit_system: { temperature: "°C" }, time_zone: "UTC" },
  ...extra,
});

test("the tile reads the current temperature and condition of the weather entity (#333)", () => {
  const r = weatherReading(hass() as never, "weather.sample_home");
  assert.deepEqual({ ...r }, { temperature: 14.6, unit: "°C", condition: "partlycloudy", label: "partlycloudy" });
  assert.equal(weatherReading(hass() as never, "weather.gone"), null);
  assert.equal(weatherReading(hass({ states: { "weather.x": { entity_id: "weather.x", state: "unavailable", attributes: {} } } }) as never, "weather.x"), null);
  assert.equal(weatherIcon("rainy"), "🌦️");
  assert.equal(weatherIcon("something-new"), "🌡️");
});

test("at night no sign has a sun in it (#822)", () => {
  assert.equal(weatherIcon("partlycloudy"), "⛅");
  for (const c of ["sunny", "clear-night"]) assert.equal(weatherIcon(c, true), "🌙", c);
  assert.equal(weatherIcon("rainy", true), "🌧️");
  assert.match(flat(weatherMark("partlycloudy", true)), /🌙.*☁️/);
  assert.equal(weatherMark("partlycloudy"), "⛅");
  const sun = (state: string, next_setting: string, next_rising: string) => hass({ states: { "sun.sun": { entity_id: "sun.sun", state, attributes: { next_setting, next_rising } } } }) as never;
  const at = (h: number) => Date.parse(`2026-12-24T${h}:00:00Z`);
  const day = sun("above_horizon", "2026-12-24T16:00:00Z", "2026-12-25T08:00:00Z");
  assert.deepEqual([10, 15, 17, 23].map((h) => nightAt(day, at(h))), [false, false, true, true]);
  const night = sun("below_horizon", "2026-12-25T16:00:00Z", "2026-12-25T08:00:00Z");
  assert.deepEqual([18, 23].map((h) => nightAt(night, at(h))), [true, true]);
  assert.equal(nightAt(night, Date.parse("2026-12-25T12:00:00Z")), false);
  assert.equal(nightAt(hass() as never, at(23)), false, "no sun in Home Assistant");
});

test("the clock shows the tile only when the option is on and a weather entity exists, in a row with the clock (#333)", () => {
  const el = new Fp3dView3d();
  el.hass = hass();
  el.clock = "tr";
  el.now = () => Date.parse("2026-11-03T13:20:00Z");
  assert.equal(el.clockWeather, true, "on by default (#347)");
  el.clockWeather = false;
  assert.doesNotMatch(flat(el.renderClock()), /fp3d-weather-tile|fp3d-clockrow/, "off when switched off");
  el.clockWeather = true;
  const out = flat(el.renderClock());
  assert.match(out, /<div class="fp3d-clockrow fp3d-clock-tr">/);
  assert.match(out, /<div class="fp3d-clock fp3d-clock-tr"/);
  assert.match(out, /<fp3d-weather-tile/);
  el.hass = hass({ states: {} });
  assert.doesNotMatch(flat(el.renderClock()), /fp3d-weather-tile/, "no weather entity, no tile");
  el.hass = hass();
  el.clock = "off";
  assert.equal(flat(el.renderClock()), "", "no clock, no tile");
});

test("the weather switch: a View row under the clock, on by default (#347), kept on this device (#333)", () => {
  const s = viewSetting("clock_weather")!;
  assert.equal(s.default, true);
  assert.ok(viewSections({ floors: 1, floorOpen: false, roof: false, plan2d: false, kiosk: false }).find((x) => x.id === "clock")?.rows.some((r) => r.id === "clock_weather"));
  const store = new Map<string, string>();
  const env = { building: null, hass: undefined, prefs: { get: (k: string) => store.get(k) ?? null, set: (k: string, v: string | null) => void (v === null ? store.delete(k) : store.set(k, v)) } } as never;
  assert.equal(s.read(env), true);
  s.write!(env, false as never);
  assert.equal(store.get("clock_weather"), "0", "an explicit off is kept");
  assert.equal(s.read(env), false);
  s.write!(env, true as never);
  assert.equal(store.get("clock_weather"), "1");
  // it shows only while a clock does
  store.set("clock", "tr");
  assert.equal(s.visible!(env), true);
  store.set("clock", "off");
  assert.equal(s.visible!(env), false);
});

test("a tap on the tile opens the page, not a small list (#846)", () => {
  const src = readFileSync(new URL("./weather-tile.ts", import.meta.url), "utf8");
  assert.match(src, /aria-haspopup="dialog".*@click=\$\{\(\) => openWeather\(this, this\.entity, this\.look\)\}/);
  assert.doesNotMatch(src, /role="dialog"/);
});
