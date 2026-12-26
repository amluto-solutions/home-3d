import assert from "node:assert/strict";
import { test } from "node:test";
import { bearingOf, compassPoint, curvePath, daysAhead, daysScale, dayOf, forecastOf, hoursAhead, isWet, kindsOf, rainNews, uvStep, type ForecastEntry } from "./weather-days.ts";

const NOW = Date.parse("2026-11-03T13:20:00+00:00");
/** Hours from the full hour before NOW on. */
const hourly = (n: number, f: (i: number) => Partial<ForecastEntry> = () => ({}), from = Date.parse("2026-11-03T13:00:00Z")): ForecastEntry[] =>
  Array.from({ length: n }, (_, i) => ({ datetime: new Date(from + i * 3600_000).toISOString(), condition: "cloudy", temperature: 10, ...f(i) }));

test("get_forecasts answers: the entity's list; the hours from the present one on (#333)", () => {
  const answer = { response: { "weather.sample_home": { forecast: [{ datetime: "2026-11-03T08:00:00+00:00", temperature: 9 }, ...hourly(3), { temperature: 1 }] } } };
  const list = forecastOf(answer, "weather.sample_home");
  assert.equal(list.length, 4, "an entry without a datetime is dropped");
  assert.deepEqual(forecastOf(answer, "weather.other"), []);
  assert.deepEqual(forecastOf(null, "weather.sample_home"), []);
  assert.deepEqual(hoursAhead(list, NOW).map((e) => e.datetime.slice(11, 13)), ["13", "14", "15"]);
  assert.equal(hoursAhead(hourly(60), NOW).length, 48);
  // the day is the home's, not the browser's
  assert.equal(dayOf(Date.parse("2026-11-03T23:30:00+00:00"), "Pacific/Auckland"), "2026-11-04");
});

test("only the kinds of forecast an entity has are asked for", () => {
  assert.deepEqual(kindsOf(3), ["hourly", "daily"]);
  assert.deepEqual(kindsOf(4), ["twice_daily"]);
  assert.deepEqual(kindsOf(0), []);
  assert.deepEqual(kindsOf(undefined), ["hourly", "daily", "twice_daily"]);
});

test("days of a daily list: from today on, each with the hours there are", () => {
  const daily = ["2026-11-02", "2026-11-03", "2026-11-04", "2026-11-05"].map((d, i) => ({ datetime: `${d}T11:00:00+00:00`, condition: "rainy", temperature: 10 + i, templow: i, precipitation: i }));
  const days = daysAhead({ daily, hourly: hourly(20) }, NOW, "UTC");
  assert.deepEqual(days.map((d) => [d.key, d.high, d.low, d.rain, d.hours.length]), [["2026-11-03", 11, 1, 1, 11], ["2026-11-04", 12, 2, 2, 9], ["2026-11-05", 13, 3, 3, 0]]);
  // a date alone is the home's day, whatever the zone
  assert.deepEqual(daysAhead({ daily: [{ datetime: "2026-11-03", temperature: 8 }] }, NOW, "America/Los_Angeles").map((d) => d.key), ["2026-11-03"]);
  assert.deepEqual(daysAhead({ daily: [{ datetime: "2026-11-03T00:00:00", temperature: 8 }] }, NOW, "America/Los_Angeles").map((d) => [d.key, d.low]), [["2026-11-03", undefined]]);
});

test("days of two halves, and days made of the hours", () => {
  const twice = [
    { datetime: "2026-11-03T18:00:00Z", is_daytime: false, temperature: 4, condition: "cloudy", precipitation_probability: 20 },
    { datetime: "2026-11-04T06:00:00Z", is_daytime: true, temperature: 12, condition: "sunny", precipitation_probability: 10 },
    { datetime: "2026-11-04T18:00:00Z", is_daytime: false, temperature: 5, condition: "rainy", precipitation_probability: 70 },
  ];
  assert.deepEqual(daysAhead({ twice_daily: twice }, NOW, "UTC").map((d) => [d.high, d.low, d.condition, d.chance]), [[undefined, 4, "cloudy", 20], [12, 5, "sunny", 70]]);
  // 11 hours of today, all of tomorrow, 3 of the day after: these are no day
  const days = daysAhead({ hourly: hourly(38, (i) => ({ temperature: i, precipitation: 0.5 })) }, NOW, "UTC");
  assert.deepEqual(days.map((d) => [d.key, d.low, d.high, d.rain]), [["2026-11-03", 0, 10, 5.5], ["2026-11-04", 11, 34, 12]]);
  assert.deepEqual(daysAhead({}, NOW, "UTC"), []);
});

test("every bar stands on one scale, the present temperature in it", () => {
  const days = [{ key: "a", low: 3, high: 9, hours: [] }, { key: "b", low: -2, high: 6, hours: [] }];
  assert.deepEqual(daysScale(days, 11), { min: -2, max: 11 });
  assert.deepEqual(daysScale([{ key: "a", high: 5, hours: [] }]), { min: 5, max: 6 });
});

test("the sentence about the rain: when it begins, when it stops, or dry", () => {
  const wet = (from: number, to: number, condition = "rainy") => hourly(30, (i) => (i >= from && i < to ? { precipitation: 0.4, condition } : { precipitation: 0 }));
  assert.deepEqual(rainNews(wet(3, 6)), { kind: "from", at: Date.parse("2026-11-03T16:00:00Z"), snow: false });
  assert.deepEqual(rainNews(wet(0, 2, "snowy")), { kind: "until", at: Date.parse("2026-11-03T15:00:00Z"), snow: true });
  assert.deepEqual(rainNews(wet(26, 28)), { kind: "dry", hours: 24 });
  assert.equal(rainNews(wet(0, 30)), null, "no end in sight: nothing is promised");
  assert.equal(rainNews([]), null);
  assert.deepEqual([{ precipitation: 0.05 }, { precipitation_probability: 60 }, { condition: "pouring" }, { condition: "cloudy" }].map((e) => isWet({ datetime: "", ...e })), [false, true, true, false]);
});

test("wind in degrees or letters, the steps of the UV index", () => {
  assert.deepEqual([bearingOf(-90), bearingOf("SW"), bearingOf("sse"), bearingOf("?"), bearingOf(undefined)], [270, 225, 157.5, null, null]);
  assert.deepEqual([0, 225, 350].map(compassPoint), ["n", "sw", "n"]);
  assert.deepEqual([0, 3, 6, 8, 11].map(uvStep), [1, 2, 3, 4, 5]);
});

test("the curve goes through every hour and never beyond its neighbours", () => {
  const y = [10, 40, 40, 20, 60];
  const path = curvePath(y);
  const all = path.match(/-?[\d.]+/g)!.map(Number);
  const ends = [all.slice(0, 2), ...y.slice(1).map((_, i) => all.slice(2 + i * 6 + 4, 2 + i * 6 + 6))];
  assert.deepEqual(ends, y.map((v, i) => [i + 0.5, v]));
  for (let i = 1; i < y.length; i++) for (const k of [1, 3]) {
    const c = all[2 + (i - 1) * 6 + k]!;
    assert.ok(c >= Math.min(y[i - 1]!, y[i]!) - 0.01 && c <= Math.max(y[i - 1]!, y[i]!) + 0.01, `step ${i}: ${c}`);
  }
  assert.equal(curvePath([]), "");
});
