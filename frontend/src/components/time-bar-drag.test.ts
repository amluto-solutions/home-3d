// The time travel bar's track under a finger: a drag may begin on an event's dot, and while the finger holds the playhead
// neither the replay's own ticks nor a re-render may move it or the clock back to the moment last sought.
import assert from "node:assert/strict";
import { test } from "node:test";

for (const k of ["VIEWER", "EDITOR", "LOCATE", "ITEMS", "LANG", "PLAN2D", "FUN", "VOICE", "TIMETRAVEL", "CARD_EDITOR"]) (globalThis as Record<string, unknown>)[`__FP3D_${k}_HASH__`] = "test";
(globalThis as Record<string, unknown>).__FP3D_VERSION__ = "test";
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const { Fp3dTimeBar } = (await import("./time-bar.ts")) as unknown as { Fp3dTimeBar: { new (): Record<string, any> } };

const HOUR = 3_600_000;
const START = Date.UTC(2026, 5, 1);

/** A bar 240 px wide over 24 hours (10 px an hour), with a day loaded and the playhead at 20:00. */
function bar() {
  const head = { style: { transform: "" } };
  const clock = { textContent: "" };
  const playback = { t: START + 20 * HOUR, start: START, end: START + 24 * HOUR, playing: false, speed: 60 };
  const sought: number[] = [];
  const session = {
    playback,
    start: START,
    end: START + 24 * HOUR,
    range: "24h",
    timeline: null,
    events: [],
    allEvents: [],
    nights: [],
    gaps: [],
    recorderStart: null,
    loadingDay: null,
    version: 1,
    opts: { live: { language: "en", locale: { language: "en" }, states: {} }, spec: { low: false }, quality: "high" },
    t: (k: string) => k,
    shownEvents: () => [],
    pause() {},
    seek(t: number) {
      sought.push(t);
      playback.t = t;
    },
  };
  const el = new Fp3dTimeBar();
  const track = { getBoundingClientRect: () => ({ left: 0 }) };
  Object.defineProperty(el, "renderRoot", { configurable: true, writable: true, value: { querySelector: (s: string) => ({ ".track": track, ".head": head, ".clock-time": clock })[s] ?? null } });
  el.requestUpdate = () => undefined;
  el.session = session;
  el._w = 240;
  const at = (x: number, onDot = false) => ({ clientX: x, pointerId: 1, target: { closest: (s: string) => (onDot && s === ".mark" ? {} : null) }, currentTarget: {} });
  return { el, at, head, clock, sought, playback };
}

/** Where the template puts the playhead (px). */
function renderedHead(el: ReturnType<typeof bar>["el"]): number {
  const t = el.renderTrack() as { strings: readonly string[]; values: unknown[] };
  const i = t.strings.findIndex((s) => s.includes('class="head"'));
  return Number(t.values[i]);
}

test("a drag that begins on an event's dot scrubs like one beside it", () => {
  const { el, at, sought } = bar();
  el.onDown(at(100, true));
  el.onMove(at(150, true));
  el.onUp(at(150, true));
  assert.equal(sought.at(-1), START + 15 * HOUR, "the playhead is where the finger let go");
});

test("a tap on an event's dot still jumps to the event, and the click after a drag does not", () => {
  const { el, at, sought } = bar();
  const dot = { x: 100, t: START + 9 * HOUR, events: [], top: {} };
  const press = (to: number) => {
    el.markDown(dot);
    el.onDown(at(100, true));
    el.onMove(at(to, true));
    el.markUp();
    el.onUp(at(to, true));
    el.markClick(dot);
    clearTimeout(el.labelTimer);
  };
  press(103);
  assert.deepEqual(sought, [START + 9 * HOUR]);
  press(150);
  assert.equal(sought.at(-1), START + 15 * HOUR);
});

test("while the finger drags, the replay's ticks and a re-render leave the playhead and the clock under it", () => {
  const { el, at, clock } = bar();
  el.onDown(at(100));
  // within the pause between two seeks: the playhead follows at once, the house a moment later
  el.onMove(at(150));
  const shown = clock.textContent;
  el.onTick();
  const ticked = clock.textContent;
  const head = renderedHead(el);
  clearTimeout(el.scrubTimer);
  assert.equal(ticked, shown, "the clock keeps the time under the finger");
  assert.equal(head, 150, "the playhead stays under the finger");
});
