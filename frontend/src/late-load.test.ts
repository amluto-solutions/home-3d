import assert from "node:assert/strict";
import { test } from "node:test";
import { once } from "./lazy-part.ts";
import { LateLoad, PART_EVENT, SLOW_MS, STUCK_MS, watchPart, type LoadState } from "./late-load.ts";

const tick = () => new Promise((r) => setTimeout(r, 0));

/** A clock that only moves by hand. */
function clock() {
  let waiting: { fn: () => void; ms: number }[] = [];
  return {
    later: (fn: () => void, ms: number) => {
      const w = { fn, ms };
      waiting.push(w);
      return () => void (waiting = waiting.filter((x) => x !== w));
    },
    reach: (ms: number) => {
      const due = waiting.filter((w) => w.ms <= ms);
      waiting = waiting.filter((w) => w.ms > ms);
      for (const w of due) w.fn();
    },
    left: () => waiting.length,
  };
}

test("a page whose file fails once says why, and Try again brings it (#779)", async (t) => {
  t.mock.method(console, "error", () => undefined);
  let asked = 0;
  const load = once(async () => {
    if (++asked === 1) throw new TypeError("Failed to fetch dynamically imported module");
  });
  const states: LoadState[] = [];
  const page = new LateLoad(load, (s) => states.push(s), clock().later);
  page.start();
  page.start();
  await tick();
  assert.equal(page.state, "failed");
  assert.match(page.error, /Failed to fetch/);
  // drawing the page again does not hide the error or load by itself
  page.start();
  assert.equal(page.state, "failed");
  assert.equal(asked, 1);
  page.retry();
  assert.equal(page.state, "waiting");
  await tick();
  assert.equal(page.state, "ready");
  assert.equal(asked, 2);
  assert.deepEqual(states, ["failed", "waiting", "ready"]);
});

test("a page whose file waits says that the connection is slow, then offers a reload, and still comes", async () => {
  let arrive = () => {};
  const time = clock();
  const page = new LateLoad(() => new Promise<void>((r) => (arrive = r)), () => undefined, time.later);
  page.start();
  time.reach(SLOW_MS - 1);
  assert.equal(page.state, "waiting");
  time.reach(SLOW_MS);
  assert.equal(page.state, "slow");
  time.reach(STUCK_MS);
  assert.equal(page.state, "stuck");
  arrive();
  await tick();
  assert.equal(page.state, "ready");
  assert.equal(time.left(), 0);
});

test("a small part that does not come is told to the panel, without a loop of new tries", async (t) => {
  t.mock.method(console, "error", () => undefined);
  const events = new EventTarget();
  const had = globalThis.dispatchEvent;
  globalThis.dispatchEvent = (e) => events.dispatchEvent(e);
  try {
    let asked = 0;
    const load = once(async () => {
      if (++asked === 1) throw new Error("gone");
    });
    let told: LateLoad | null = null;
    const states: string[] = [];
    events.addEventListener(PART_EVENT, (e) => {
      told = (e as CustomEvent<LateLoad>).detail;
      states.push(told.state);
      // the panel draws again and asks for the part again
      watchPart(load);
    });
    watchPart(load);
    await tick();
    await tick();
    assert.deepEqual(states, ["failed"]);
    assert.equal(asked, 1);
    told!.retry();
    await tick();
    assert.equal(states.at(-1), "ready");
    // a part that comes as it should is not told at all
    states.length = 0;
    watchPart(once(async () => undefined));
    await tick();
    assert.deepEqual(states, []);
  } finally {
    globalThis.dispatchEvent = had;
  }
});
