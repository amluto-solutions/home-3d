import assert from "node:assert/strict";
import { test } from "node:test";
import { PerspectiveCamera } from "three";
import { OrbitControls } from "./controls.ts";

// #388: the wheel zooms in a quick ease-out towards where its notches lead, not in one jump per notch; a flight ends a
// wheel zoom on its way.
function setup() {
  const handlers: Record<string, (e: unknown) => void> = {};
  const el = {
    addEventListener: (t: string, fn: (e: unknown) => void) => (handlers[t] = fn),
    removeEventListener: () => {},
    setPointerCapture: () => {},
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 100, height: 100 }),
    clientHeight: 100,
  };
  const events = { tap() {}, doubleTap() {}, hold() {}, change() {} };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const c = new OrbitControls(el as any, new PerspectiveCamera(), events as any);
  const wheel = (deltaY: number) => handlers.wheel({ deltaY, deltaMode: 0, preventDefault() {}, timeStamp: performance.now() });
  return { c, wheel };
}

test("the wheel eases the distance to where its notches lead, and comes to rest there (#388)", () => {
  const { c, wheel } = setup();
  const r0 = c.view.radius;
  const t0 = performance.now();
  wheel(-100);
  wheel(-100);
  (c as unknown as { zt: number }).zt = t0;
  const goal = r0 * Math.exp(-0.3);
  assert.ok(Math.abs(c.goal.radius - goal) < 1e-9, "two notches lead twice as far as one (the same zoom as before)");
  assert.equal(c.view.radius, r0, "no jump on the notch itself");
  const seen: number[] = [];
  let frames = 0;
  while (c.update(t0 + (frames + 1) * (1000 / 60)) && frames < 200) {
    seen.push(c.view.radius);
    frames++;
  }
  // it moves every frame towards the goal, never past it, each step smaller than the one before (an ease-out)
  const steps = seen.map((r, i) => (i ? seen[i - 1] : r0) - r);
  // (the last step takes the invisible rest, under a ten-thousandth of the distance, at once)
  for (let i = 1; i < steps.length - 1; i++) assert.ok(steps[i] > 0 && steps[i] < steps[i - 1], `frame ${i}: a smaller step on`);
  assert.ok(seen.every((r) => r >= goal - 1e-9), "never past the goal");
  assert.ok(steps[0] < (r0 - goal) * 0.25, "no big jump in the first frame");
  assert.ok(frames <= 45, `it comes to rest (${frames} frames)`);
  assert.ok(Math.abs(seen.at(-1)! - goal) < goal * 2e-3, "at the goal");
});

test("a flight ends a wheel zoom on its way (#388)", () => {
  const { c, wheel } = setup();
  wheel(-200);
  c.flyTo({ radius: 5 }, 0);
  assert.equal(c.goal.radius, 5, "the flight's distance wins");
  c.update(performance.now());
  assert.equal(c.view.radius, 5);
});

test("the wheel ease goes by time: at 30 frames a second it is where it is at 60 (#388)", () => {
  const at = (fps: number, ms: number) => {
    const { c, wheel } = setup();
    const t0 = performance.now();
    wheel(-100);
    // the notch's own time stamp is the start; frames follow at the given rate
    (c as unknown as { zt: number }).zt = t0;
    for (let t = 1000 / fps; t <= ms + 1e-6; t += 1000 / fps) c.update(t0 + t);
    return c.view.radius;
  };
  for (const ms of [100, 200, 400]) {
    const r30 = at(30, ms);
    const r60 = at(60, ms);
    assert.ok(Math.abs(r30 - r60) < r60 * 1e-6, `after ${ms} ms: ${r30} at 30 fps, ${r60} at 60 fps`);
  }
  const { c } = setup();
  assert.ok(at(60, 100) < c.view.radius, "it moved");
});
