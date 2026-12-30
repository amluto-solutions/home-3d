// "Lamp off · Undo" (#809): what puts a device back as it was, one message at a time, and its event for other parts.
import assert from "node:assert/strict";
import { mock, test } from "node:test";
import type { HomeAssistant } from "./types.ts";

const events: { id: number; open: boolean; undone: boolean; ids: string[] }[] = [];
(globalThis as Record<string, unknown>).window = { dispatchEvent: (e: CustomEvent) => (events.push(e.detail), true) };
const { clearRow, offerUndo, restoreAll, restoreCalls, switchUndo, UNDO_MS, undoNow, undoPlace } = await import("./undo-bar.ts");
const { setFailureSink } = await import("./failure.ts");

const st = (entity_id: string, state: string, attributes: Record<string, unknown> = {}) => ({ entity_id, state, attributes });
function home(...states: ReturnType<typeof st>[]) {
  const sent: string[] = [];
  const hass = {
    language: "en",
    states: Object.fromEntries(states.map((s) => [s.entity_id, s])),
    callService: async (d: string, s: string, data: unknown) => void sent.push(`${d}.${s} ${JSON.stringify(data)}`),
  } as unknown as HomeAssistant;
  return { hass, sent };
}

test("a lamp gets its brightness and its colour back, by the way it makes it", () => {
  const back = (a: Record<string, unknown>) => restoreCalls(st("light.a", "on", a))[0].data;
  assert.deepEqual(back({ brightness: 120, color_mode: "color_temp", color_temp_kelvin: 2700, hs_color: [28, 60] }), { entity_id: "light.a", brightness: 120, color_temp_kelvin: 2700 });
  assert.deepEqual(back({ brightness: 90, color_mode: "hs", hs_color: [200, 80], rgb_color: [1, 2, 3] }), { entity_id: "light.a", brightness: 90, hs_color: [200, 80] });
  assert.deepEqual(back({ brightness: 90, color_mode: "rgbw", rgbw_color: [1, 2, 3, 4] }), { entity_id: "light.a", brightness: 90, rgbw_color: [1, 2, 3, 4] });
  assert.equal(restoreCalls(st("light.a", "off"))[0].service, "turn_off");
});

test("blinds, heating and fans go back to their place; a lock is never opened by Undo; what is not there stays", () => {
  assert.deepEqual(restoreCalls(st("cover.b", "open", { current_position: 40, supported_features: 15 }))[0], { domain: "cover", service: "set_cover_position", data: { entity_id: "cover.b", position: 40 } });
  assert.equal(restoreCalls(st("cover.b", "closed", { supported_features: 3 }))[0].service, "close_cover");
  assert.deepEqual(
    restoreCalls(st("climate.c", "heat", { temperature: 20.5, preset_mode: "none" })).map((c) => c.service),
    ["set_hvac_mode", "set_temperature"],
  );
  assert.equal(restoreCalls(st("fan.f", "on", { percentage: 33 }))[0].data.percentage, 33);
  assert.deepEqual(restoreCalls(st("lock.d", "unlocked")), []);
  assert.equal(restoreCalls(st("lock.d", "locked"))[0].service, "lock");
  assert.deepEqual(restoreCalls(st("light.gone", "unavailable")), []);
  assert.deepEqual(restoreCalls(undefined), []);
});

test("a group goes back lamp by lamp, and equal calls go out once", () => {
  const { hass } = home(
    st("light.all", "on", { entity_id: ["light.a", "light.b", "light.c", "light.d"] }),
    st("light.a", "on", { brightness: 50 }),
    st("light.b", "off"),
    st("light.c", "off"),
    st("light.d", "on", { brightness: 200 }),
  );
  assert.deepEqual(
    restoreAll(hass, ["light.all"]).map((c) => [c.service, c.data.entity_id, c.data.brightness]),
    [
      ["turn_on", "light.a", 50],
      ["turn_off", ["light.b", "light.c"], undefined],
      ["turn_on", "light.d", 200],
    ],
  );
});

test("switching offers Undo; Undo sends the old state once and tells the others", async () => {
  events.length = 0;
  const { hass, sent } = home(st("switch.washer", "on", { friendly_name: "Washing machine" }));
  assert.equal(await switchUndo(hass, ["switch.washer"], "off"), true);
  assert.deepEqual(sent, ['switch.turn_off {"entity_id":"switch.washer"}']);
  assert.deepEqual([events.at(-1)?.open, events.at(-1)?.ids], [true, ["switch.washer"]]);
  assert.equal(undoNow(), true);
  assert.equal(undoNow(), false, "once");
  await Promise.resolve();
  assert.deepEqual(sent.slice(1), ['switch.turn_on {"entity_id":"switch.washer"}']);
  assert.deepEqual([events.at(-1)?.open, events.at(-1)?.undone], [false, true]);
});

test("quiet: the same offer, announcement, event and Undo, and nothing drawn", async () => {
  events.length = 0;
  const made: { className?: string; textContent?: string }[] = [];
  (globalThis as Record<string, unknown>).document = {
    fullscreenElement: null,
    body: { appendChild: () => undefined },
    createElement: () => (made.push({}), Object.assign(made.at(-1)!, { setAttribute: () => undefined })),
  };
  const { hass, sent } = home(st("light.a", "on", { brightness: 80, friendly_name: "Lamp" }));
  assert.equal(await switchUndo(hass, ["light.a"], "off", { quiet: true }), true);
  await new Promise((r) => setTimeout(r, 90));
  assert.deepEqual(made.map((e) => [e.className, e.textContent]), [[undefined, "Lamp off"]], "only the announcer's own place");
  assert.equal(events.at(-1)?.open, true);
  assert.equal(undoNow(), true);
  await Promise.resolve();
  assert.equal(sent.length, 2);
  delete (globalThis as Record<string, unknown>).document;
});

test("a refused switch offers nothing", async () => {
  const failed: string[] = [];
  setFailureSink((t) => failed.push(t));
  const { hass } = home(st("switch.a", "on"));
  hass.callService = async () => Promise.reject(new Error("no"));
  assert.equal(await switchUndo(hass, ["switch.a"], "off"), false);
  assert.equal(failed.length, 1);
  assert.equal(undoNow(), false);
  setFailureSink(null);
});

test("the message goes after 6 seconds, and a new one takes its place", () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  events.length = 0;
  let undone = "";
  const first = offerUndo({ text: "a", undo: () => (undone += "a") });
  mock.timers.tick(UNDO_MS - 100);
  const second = offerUndo({ text: "b", undo: () => (undone += "b") });
  assert.deepEqual(events.map((e) => [e.id, e.open]), [[first, true], [first, false], [second, true]]);
  mock.timers.tick(UNDO_MS - 100);
  assert.equal(events.length, 3, "its own 6 seconds");
  mock.timers.tick(200);
  assert.deepEqual([events.at(-1)?.id, events.at(-1)?.open, events.at(-1)?.undone], [second, false, false]);
  assert.equal(undoNow(), false);
  assert.equal(undone, "");
  mock.timers.reset();
});

test("a changed setting stays longer than a switch (#835)", () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  offerUndo({ text: "a", ms: 10_000, undo: () => undefined });
  mock.timers.tick(9_900);
  assert.equal((globalThis as unknown as { __home3dUndo: { now: unknown } }).__home3dUndo.now !== null, true);
  mock.timers.tick(200);
  assert.equal(undoNow(), false);
  mock.timers.reset();
});

test("the message stands above the bar and above a sheet, not beside them or off the screen", () => {
  const bar = { left: 0, right: 412, top: 760, bottom: 839 };
  const at = (boxes: (typeof bar)[]) => undoPlace(boxes, 412, 839, 360, 52).bottom;
  assert.equal(at([]), 12);
  assert.equal(at([bar]), 91);
  assert.equal(at([bar, { left: 0, right: 412, top: 380, bottom: 760 }]), 471);
  assert.equal(at([bar, { left: 0, right: 412, top: 60, bottom: 760 }]), 91, "no room above a full page");
});

test("the message never stands on the system's buttons, on a short bar it only touches, or on a panel beside it (#820)", () => {
  const at = (boxes: { left: number; right: number; top: number; bottom: number }[]) => undoPlace(boxes, 750, 832, 400, 52, 48);
  assert.equal(at([]).bottom, 60, "above the three buttons of Android");
  assert.equal(at([{ left: 12, right: 325, top: 706, bottom: 770 }]).bottom, 138, "a bar that ends before the middle");
  assert.equal(at([{ left: 12, right: 120, top: 706, bottom: 770 }]).bottom, 60, "one it does not touch");
  // one above the other: the bar, the room's row
  assert.equal(at([{ left: 12, right: 738, top: 706, bottom: 770 }, { left: 300, right: 500, top: 640, bottom: 694 }]).bottom, 204);
  // the list of floors at the side: beside it, not above it
  assert.deepEqual(at([{ left: 12, right: 738, top: 640, bottom: 770 }, { left: 12, right: 180, top: 300, bottom: 600 }]), { left: 180, right: 0, bottom: 204 });
  assert.deepEqual(at([{ left: 362, right: 736, top: 52, bottom: 700 }]), { left: 0, right: 388, bottom: 60 }, "the room's panel at the right: beside it");
  assert.deepEqual(at([{ left: 14, right: 388, top: 52, bottom: 700 }]), { left: 388, right: 0, bottom: 60 }, "right to left");
  assert.deepEqual(undoPlace([{ left: 100, right: 412, top: 52, bottom: 700 }], 412, 900, 380, 52, 48), { left: 0, right: 0, bottom: 60 }, "no room beside it: over it");
});

test("the message finds its place at once, whatever fractions of a pixel the rows stand on (#820)", () => {
  let seed = 7;
  const next = (n: number) => ((seed = (seed * 16807) % 2147483647) / 2147483647) * n;
  for (let i = 0; i < 20000; i++) {
    const top = 200 + next(500);
    const { bottom } = undoPlace([{ left: 12.3, right: 700.7, top, bottom: top + 60 }, { left: 0, right: 750, top: 760 + next(20), bottom: 832 }], 750, 832 + next(1), 400.5, 52.4, 48);
    assert.ok(bottom >= 60 && bottom < 832);
  }
});

test("the row a change is about never lies under its message: the page gets room at its foot and gives it back (#835)", () => {
  const box = (top: number, bottom: number) => () => ({ left: 100, right: 500, top, bottom });
  const page = { style: { paddingBottom: "" }, scrollTop: 40, getBoundingClientRect: box(60, 700), parentNode: null, flow: "auto" };
  const row = { isConnected: true, parentNode: page, getBoundingClientRect: box(640, 684), flow: "visible" };
  const word = { isConnected: true, parentNode: row, getBoundingClientRect: box(650, 670), flow: "visible", closest: () => row };
  const g = globalThis as Record<string, unknown>;
  const had = g.getComputedStyle;
  g.getComputedStyle = (e: typeof page) => ({ overflowY: e.flow, paddingBottom: "16px" });
  try {
    const pill = { left: 150, right: 450, top: 636, bottom: 688 };
    const back = clearRow(word as never, pill);
    assert.equal(page.style.paddingBottom, "80px");
    assert.equal(page.scrollTop, 40 + 684 + 12 - 636);
    back!();
    assert.equal(page.style.paddingBottom, "");
    // beside the page there is nothing to do, and a row that is clear stays where it is
    assert.equal(clearRow(row as never, { ...pill, left: 520, right: 800 }), null);
    page.scrollTop = 0;
    row.getBoundingClientRect = box(200, 244);
    clearRow(row as never, pill);
    assert.equal(page.scrollTop, 0);
  } finally {
    g.getComputedStyle = had;
  }
});

test("a place that is no element, the row above the eye, is an obstacle and no error (#825)", async () => {
  const { onTop } = await import("./undo-bar.ts");
  const g = globalThis as Record<string, unknown>;
  const had = g.Element;
  g.Element = class {};
  try {
    assert.equal(onTop({ getBoundingClientRect: () => ({}) } as Element, {} as Element), true);
  } finally {
    if (had === undefined) delete g.Element;
    else g.Element = had;
  }
});
