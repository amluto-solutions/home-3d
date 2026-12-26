import assert from "node:assert/strict";
import { test } from "node:test";
import type { NowInput } from "./now.ts";
import { isTablet, restNight, restPrefs, RestMode, WAKE_FADE_MS, type RestHost } from "./rest-state.ts";
import { clockAlone, isLate, nightLevel, restBrightness, restLines, wander } from "./rest-words.ts";
import { freePart } from "./viewer/fit.ts";
import { DRIFT_TILT, DRIFT_TURN, driftAt, REST_FRAME_MS, REST_SETTLE_MS, restFree, RestPace } from "./viewer/rest-pace.ts";

const IPAD = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605";
const store = (o: Record<string, string>) => (k: string) => o[k] ?? null;

test("only a tablet rests by itself (#815)", () => {
  const s = (o: object) => isTablet({ touchOnly: true, width: 1280, height: 800, ua: IPAD, ...o });
  assert.ok(s({}));
  assert.ok(s({ width: 800, height: 1280 }));
  assert.ok(s({ width: 1024, height: 600 }));
  assert.ok(!s({ touchOnly: false }), "a PC");
  assert.ok(!s({ width: 412, height: 915 }), "a phone");
  assert.ok(!s({ width: 820, height: 900 }), "an unfolded phone");
  assert.ok(!s({ ua: "Mozilla/5.0 (Linux; Android 16; X) AppleWebKit Chrome/160 Mobile Safari" }));
});

test("this device's choices: on by itself on a tablet, elsewhere by hand; the address speaks for a locked tablet", () => {
  assert.equal(restPrefs(store({}), true).on, true);
  assert.equal(restPrefs(store({}), false).on, false);
  assert.equal(restPrefs(store({ rest: "0" }), true).on, false);
  assert.equal(restPrefs(store({ rest: "1" }), false).on, true);
  assert.deepEqual(restPrefs(store({}), true), { on: true, after: 300, night: 0.3, dark: true, words: true, drift: true });
  assert.equal(restPrefs(store({ rest_after: "2" }), true).after, 120);
  assert.equal(restPrefs(store({ rest_after: "7" }), true).after, 300);
  assert.equal(restPrefs(store({ rest: "0" }), true, "90").after, 90);
  assert.equal(restPrefs(store({ rest: "0" }), true, "90").on, true);
  assert.equal(restPrefs(store({}), true, "0").on, false);
  assert.equal(restPrefs(store({}), true, "x").on, true);
  assert.equal(restNight("1"), 5);
  assert.equal(restNight("400"), 100);
  assert.equal(restNight("zz"), 30);
});

test("the night: bright by day, a little darker after sunset, darkest from 23:00 to 6:00, by the clock where the sun is unknown", () => {
  assert.equal(nightLevel(true, 14), 0);
  assert.equal(nightLevel(true, 4.5), 0, "a summer morning");
  assert.equal(nightLevel(false, 18), 0.25);
  assert.equal(nightLevel(false, 22.5), 0.5);
  assert.equal(nightLevel(false, 23), 1);
  assert.equal(nightLevel(false, 3), 1);
  assert.equal(nightLevel(false, 6.5), 0.5);
  assert.equal(nightLevel(false, 8), 0.25);
  assert.equal(nightLevel(null, 12), 0);
  assert.equal(nightLevel(null, 23.5), 1);
  assert.equal(restBrightness(1, 0.3).toFixed(2), "0.30");
  assert.equal(restBrightness(1, 1), 1);
  assert.equal(restBrightness(0, 0.05), 1);
});

test("the clock alone: late, wanted and dark in the tablet's room (or in the house)", () => {
  const lit = [{ room: "Hall", roomId: "h", count: 1 }, { room: "Study", roomId: "s", count: 0 }];
  assert.equal(clockAlone({ dark: true }, 1, [], null), true);
  assert.equal(clockAlone({ dark: true }, 1, lit, null), false);
  assert.equal(clockAlone({ dark: true }, 1, lit, "s"), true);
  assert.equal(clockAlone({ dark: true }, 1, lit, "h"), false);
  assert.equal(clockAlone({ dark: false }, 1, [], null), false);
  assert.equal(clockAlone({ dark: true }, 0.9, [], null), false);
});

test("against burn-in the words go round their place, never far in one minute", () => {
  let far = 0;
  for (let m = 0; m < 1440; m++) {
    const [a, b] = [wander(m), wander(m + 1)];
    assert.ok(Math.abs(a.x - b.x) <= 4 && Math.abs(a.y - b.y) <= 4);
    far = Math.max(far, Math.abs(a.x), Math.abs(a.y));
  }
  assert.ok(far >= 12 && far <= 14);
});

// ---------------------------------------------------------------------------------------------------- sentences

const quiet: NowInput = { alerts: [], openings: [], unlocked: [], people: [], household: [], lights: [], energy: null, cars: [], away: false };
const words = { t: (k: string, v?: Record<string, string | number>) => `${k}${v ? ` ${Object.values(v).join("|")}` : ""}` };
const facts = { items: [], bins: [] };
const day = { late: false, nobody: false };
const say = (i: Partial<NowInput>, h: Partial<Parameters<typeof restLines>[1]> = {}, when = day) => restLines({ ...quiet, ...i }, { ...facts, ...h }, when, words as never).map((l) => `${l.tone}: ${l.text}`);
const win = (id: string, o: object = {}) => ({ id, kind: "window" as const, room: "Study", open: true, tilted: false, entity: `binary_sensor.${id}`, ...o });

test("no sentence when nothing matters", () => {
  assert.deepEqual(say({}), []);
  assert.deepEqual(say({ openings: [win("a", { open: false })], lights: [{ room: "Hall", count: 3 }] }), [], "lights by day are no news");
});

test("what is open: one by its room, several by their number, each opening once", () => {
  assert.deepEqual(say({ openings: [win("a")] }), ["on: rest_at Study|rest_open_window"]);
  assert.deepEqual(say({ openings: [win("a"), win("a", { entity: "cover.a" })] }), ["on: rest_at Study|rest_open_window"]);
  assert.deepEqual(say({ openings: [win("a"), win("b", { open: false, tilted: true })] }), ["on: rest_open_windows 2"]);
  assert.deepEqual(say({ openings: [win("a"), win("b", { kind: "door" })] }), ["on: now_open 2"]);
  assert.deepEqual(say({ openings: [win("a", { kind: "garage", room: "" })] }), ["on: rest_open_garage"]);
});

test("lights and locks only late or with nobody home", () => {
  const i = { lights: [{ room: "Kitchen", count: 2 }, { room: "Hall", count: 0 }], unlocked: [{ name: "Front door" }] };
  assert.deepEqual(say(i), []);
  assert.deepEqual(say(i, {}, { late: true, nobody: false }), ["on: rest_unlocked Front door", "on: rest_at Kitchen|now_lights 2"]);
  assert.deepEqual(say({ lights: [{ room: "Kitchen", count: 2 }, { room: "Hall", count: 1 }] }, {}, { late: false, nobody: true }), ["on: now_lights 3"]);
  assert.ok(isLate(22) && isLate(2) && !isLate(21) && !isLate(7));
});

test("a warning comes first, and its window is not named twice; two sentences at most", () => {
  assert.deepEqual(say({ alerts: [{ text: "Window open in the rain", entity: "binary_sensor.a" }], openings: [win("a")] }), ["warn: Window open in the rain"]);
  assert.equal(say({ alerts: [{ text: "x" }, { text: "y" }], openings: [win("a")] }).length, 2);
});

test("bins that wait to go out, a machine that is done; a bin that stands out is no machine", () => {
  const bins = [{ name: "Paper", days: 1 }, { name: "Glass", days: 1 }, { name: "Rest", days: 5 }];
  const hot = (name: string) => ({ icon: "trash-can-outline", text: `${name}: Tomorrow`, entity: null, hot: true });
  assert.deepEqual(say({}, { bins, items: [{ ...hot("Paper"), hot: false }] }), [], "not yet the hour");
  assert.deepEqual(say({}, { bins, items: [hot("Paper"), hot("Glass")] }), ["plain: rest_bins Paper, Glass"]);
  const done = { icon: "check-circle-outline", text: "Dryer is done", entity: null };
  assert.deepEqual(say({}, { bins: [{ name: "Paper", days: 1, out: true }], items: [{ icon: "check-circle-outline", text: "Paper: Tomorrow", entity: null }, done] }), ["plain: Dryer is done"]);
  assert.deepEqual(say({ lights: [{ room: "Hall", count: 1 }] }, { items: [done] }, { late: true, nobody: false }), ["on: rest_at Hall|now_lights_one 1", "plain: Dryer is done"]);
});

// ---------------------------------------------------------------------------------------------------- when

const wait = () => new Promise((r) => setImmediate(r));
function mode(over: Partial<RestHost> = {}) {
  const log: string[] = [];
  const urgent: string[] = [];
  const m = new RestMode({ requestUpdate: () => log.push("draw"), load: async () => undefined, canRest: () => true, toRest: () => (log.push("home"), (touched) => log.push(touched ? "back" : "stay")), urgent: () => urgent, ...over });
  return { m, log, urgent };
}
const prefs = restPrefs(store({ rest_after: "1" }), true);

test("it rests after the quiet time and a touch wakes it; the layer stays until the finger is gone and a moment more", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const { m, log } = mode();
  m.follow(prefs);
  t.mock.timers.tick(59_000);
  await wait();
  assert.equal(m.phase, "awake");
  t.mock.timers.tick(1000);
  await wait();
  assert.equal(m.phase, "rest");
  assert.ok(log.includes("home"));
  m.wake(true);
  m.finger(1, true);
  assert.equal(m.phase, "waking");
  assert.ok(m.guarded && log.includes("back"));
  t.mock.timers.tick(3000);
  assert.equal(m.phase, "waking", "the finger is still down");
  m.finger(1, false);
  t.mock.timers.tick(WAKE_FADE_MS - 1);
  assert.equal(m.phase, "waking", "a double tap's second one");
  t.mock.timers.tick(1);
  assert.equal(m.phase, "awake");
  t.mock.timers.tick(60_000);
  await wait();
  assert.equal(m.phase, "rest", "and it rests again");
  m.stop();
});

test("a warning about life and property wakes it at once and keeps it awake; the house's own view is not taken back", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const { m, log, urgent } = mode();
  m.follow(prefs);
  t.mock.timers.tick(60_000);
  await wait();
  m.look();
  assert.equal(m.phase, "rest");
  urgent.push("water:binary_sensor.leak");
  m.look();
  assert.equal(m.phase, "waking");
  assert.ok(!m.guarded && log.includes("stay"));
  t.mock.timers.tick(WAKE_FADE_MS);
  t.mock.timers.tick(60_000);
  await wait();
  assert.equal(m.phase, "awake");
  m.stop();
});

test("someone in the middle of something, or the setting switched off: no rest", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const { m } = mode({ canRest: () => false });
  m.follow(prefs);
  t.mock.timers.tick(60_000);
  await wait();
  assert.equal(m.phase, "awake");
  m.stop();
  const b = mode();
  b.m.follow(prefs);
  t.mock.timers.tick(60_000);
  await wait();
  b.m.follow({ ...prefs, on: false });
  assert.equal(b.m.phase, "awake");
  t.mock.timers.tick(600_000);
  await wait();
  assert.equal(b.m.phase, "awake");
  b.m.stop();
});

// ---------------------------------------------------------------------------------------------------- the picture

test("frames at rest: one a second at most, a slow turn there and back", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  let now = 0;
  let draws = 0;
  const turns: { theta: number; phi: number }[] = [];
  const pace: RestPace = new RestPace({ draw: () => { if (!pace.hold()) (draws++, pace.drawn()); }, turn: (by) => turns.push(by), low: () => false }, true, () => now);
  assert.equal(pace.hold(), false, "the house comes together first");
  const run = (ms: number, step = 100) => { for (let i = 0; i < ms; i += step) (now += step), t.mock.timers.tick(step); };
  run(REST_SETTLE_MS + 100);
  draws = 0;
  run(60_000);
  assert.ok(draws >= 11 && draws <= 13, `${draws} a minute`);
  assert.ok(turns.every((p) => Math.abs(p.theta) <= DRIFT_TURN && Math.abs(p.phi) <= DRIFT_TILT));
  pace.drawn();
  assert.equal(pace.hold(), true);
  now += REST_FRAME_MS;
  assert.equal(pace.hold(), false);
  pace.stop();
  assert.deepEqual(driftAt(0), { theta: 0, phi: 0 });
});

test("the words leave the larger part of a screen to the house", () => {
  for (const [w, h] of [[1280, 800], [800, 1280], [1024, 600]]) {
    const part = freePart({ w, h }, restFree(w, h));
    assert.ok(part.w * part.h >= 0.6 * w * h, `${w}x${h}`);
    assert.ok(w < h || part.x > w * 0.2);
  }
});

test("a panel that leaves the page waits for nothing, also when the picture's words were still on their way", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  let here = () => {};
  let loads = 0;
  const { m } = mode({ load: () => (loads++, new Promise<void>((r) => (here = r))) });
  m.follow(prefs);
  t.mock.timers.tick(60_000);
  assert.equal(loads, 1);
  m.stop();
  here();
  await wait();
  t.mock.timers.tick(600_000);
  await wait();
  assert.equal(m.phase, "awake");
  assert.equal(loads, 1, "no clock runs on");
});
