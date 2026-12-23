import assert from "node:assert/strict";
import { test } from "node:test";
import { PerspectiveCamera } from "three";
import { OrbitControls, type Push } from "./controls.ts";
import { FakeHid, FakeMouse, fakePage, settle } from "./spacemouse.fixture.ts";
import { curve, isSpaceMouse, pushOf, readReport, steer, type Axes } from "./spacemouse.ts";

// #766: a SpaceMouse moves the house. All with a made-up device; nobody has tried a real one yet.

const REST: Axes = { tx: 0, ty: 0, tz: 0, rx: 0, ry: 0, rz: 0 };
const bytes = (...n: number[]) => new DataView(Int16Array.from(n).buffer);

/** A view that notes every push it gets. */
function view(shown = true) {
  const pushes: (Push | null)[] = [];
  const el = Object.assign(new EventTarget(), { isConnected: true, shown, checkVisibility: () => el.shown }) as EventTarget & { shown: boolean };
  const uses: string[] = [];
  el.addEventListener("wheel", () => uses.push("wheel"));
  return { el: el as unknown as HTMLElement & { shown: boolean }, pushes, uses, viewer: () => ({ steer: (p: Push | null) => void pushes.push(p) }) };
}

test("both forms of a report are read, short and other ones are left out", () => {
  assert.deepEqual(readReport(1, bytes(350, -350, 175)), { tx: 1, ty: -1, tz: 0.5 });
  assert.deepEqual(readReport(1, bytes(0, 0, 0, 350, 0, -175)), { tx: 0, ty: 0, tz: 0, rx: 1, ry: 0, rz: -0.5 });
  assert.deepEqual(readReport(2, bytes(35, 0, 700)), { rx: 0.1, ry: 0, rz: 1 }, "never over the full travel");
  assert.equal(readReport(1, bytes(350, 1)), null);
  assert.equal(readReport(2, bytes(1)), null);
  assert.equal(readReport(3, bytes(1, 1, 1)), null, "the keys");
});

test("a hand that rests on the cap moves nothing; small pushes are small", () => {
  assert.equal(curve(0.06), 0);
  assert.equal(curve(-0.05), 0);
  assert.equal(curve(1), 1);
  assert.equal(curve(-1), -1);
  assert.ok(curve(0.5) < 0.5 && curve(0.5) > 0);
  assert.equal(pushOf({ ...REST, tx: 0.05, rz: -0.06 }), null);
  const push = pushOf({ ...REST, rz: 1, rx: 1, tx: 1 })!;
  const other = pushOf({ ...REST, rz: 1, rx: 1, tx: 1 }, true)!;
  assert.deepEqual([other.turn, other.tilt, other.x], [-push.turn, -push.tilt, push.x], "the other way: turn and tilt, not the moves");
});

test("only a multi-axis controller is opened, not another device of the same maker", async () => {
  assert.equal(isSpaceMouse(new FakeMouse()), true);
  const mouse = new FakeMouse(2);
  const space = new FakeMouse();
  const hid = new FakeHid([mouse, space]);
  fakePage(hid);
  const v = view();
  const stop = steer(v.el, v.viewer);
  await settle();
  const keyboard = new FakeMouse(6);
  hid.plug(keyboard);
  await settle();
  assert.deepEqual([mouse.opens, keyboard.opens, space.opens], [0, 0, 1]);
  stop();
  await settle();
  assert.equal(space.opened, false, "the last view gives it back");
});

test("a push moves the view, letting go ends it, and at rest nothing is drawn", async () => {
  const d = new FakeMouse();
  fakePage(new FakeHid([d]));
  const v = view();
  const stop = steer(v.el, v.viewer);
  await settle();
  d.report(1, 0, 0, 0, 0, 0, 0);
  d.report(1, 5, -5, 5, 0, 0, 0);
  assert.equal(v.pushes.length, 0, "a resting cap asks for no frame");
  d.report(1, 350, 0, 0);
  d.report(2, 0, 0, 350);
  assert.ok(v.pushes[1]!.x > 0 && v.pushes[1]!.turn > 0, "two reports add up to one push");
  assert.equal(v.uses.length, 1, "it counts as use, once a second");
  d.report(1, 0, 0, 0);
  d.report(2, 0, 0, 0);
  assert.equal(v.pushes.at(-1), null);
  const n = v.pushes.length;
  d.report(1, 0, 0, 0);
  assert.equal(v.pushes.length, n);
  stop();
});

test("no word from a held cap for a moment: it stops", async () => {
  const d = new FakeMouse();
  fakePage(new FakeHid([d]));
  const v = view();
  const stop = steer(v.el, v.viewer);
  await settle();
  d.report(1, 350, 0, 0);
  await settle(320);
  assert.equal(v.pushes.at(-1), null);
  stop();
});

test("unplugged it stops, plugged in again it works", async () => {
  const d = new FakeMouse();
  const hid = new FakeHid([d]);
  fakePage(hid);
  const v = view();
  const stop = steer(v.el, v.viewer);
  await settle();
  d.report(1, 350, 0, 0);
  hid.unplug(d);
  assert.equal(v.pushes.at(-1), null);
  const again = new FakeMouse();
  hid.plug(again);
  await settle();
  again.report(1, 0, 350, 0);
  assert.ok(v.pushes.at(-1)!.y < 0);
  stop();
});

test("only the view that was used last moves", async () => {
  const d = new FakeMouse();
  fakePage(new FakeHid([d]));
  const a = view();
  const b = view();
  const stops = [steer(a.el, a.viewer), steer(b.el, b.viewer)];
  await settle();
  assert.equal(d.opens, 1);
  b.el.dispatchEvent(new Event("pointerdown"));
  d.report(1, 350, 0, 0);
  assert.deepEqual([a.pushes.length, b.pushes.length], [0, 1]);
  a.el.dispatchEvent(new Event("pointerdown"));
  d.report(1, 350, 0, 0);
  assert.equal(b.pushes.at(-1), null, "the other one stops");
  assert.ok(a.pushes.at(-1));
  // it is hidden now: the one that shows
  a.el.shown = false;
  d.report(1, 350, 0, 0);
  assert.equal(a.pushes.at(-1), null);
  assert.ok(b.pushes.at(-1));
  stops[1]();
  assert.equal(b.pushes.at(-1), null, "a view that goes is let go");
  stops[0]();
});

test("a hidden page and a window without the focus stay still", async () => {
  const d = new FakeMouse();
  const { doc, win } = fakePage(new FakeHid([d]));
  const v = view();
  const stop = steer(v.el, v.viewer);
  await settle();
  doc.focus = false;
  d.report(1, 350, 0, 0);
  assert.equal(v.pushes.length, 0);
  doc.focus = true;
  d.report(1, 350, 0, 0);
  win.dispatchEvent(new Event("blur"));
  assert.equal(v.pushes.at(-1), null);
  d.report(1, 350, 0, 0);
  doc.hidden = true;
  doc.dispatchEvent(new Event("visibilitychange"));
  assert.equal(v.pushes.at(-1), null);
  const n = v.pushes.length;
  d.report(1, 350, 0, 0);
  assert.equal(v.pushes.length, n);
  stop();
});

test("the driver's turns of the wheel are left out while the cap is pushed", async () => {
  const d = new FakeMouse();
  fakePage(new FakeHid([d]));
  const v = view();
  const stop = steer(v.el, v.viewer);
  await settle();
  const turn = () => {
    // Node's own events are not trusted: this one says it is
    const e = new Event("wheel", { cancelable: true });
    Object.defineProperty(e, "isTrusted", { value: true });
    v.el.dispatchEvent(e);
    return e.defaultPrevented;
  };
  assert.equal(turn(), false);
  d.report(1, 0, 0, 350);
  assert.equal(turn(), true);
  d.report(1, 0, 0, 0);
  assert.equal(turn(), false);
  stop();
});

test("a device the browser will not open is not used, and the next one is", async () => {
  const bad = new FakeMouse();
  bad.open = () => Promise.reject(new Error("no access"));
  const good = new FakeMouse();
  fakePage(new FakeHid([bad, good]));
  const said = console.warn;
  console.warn = () => undefined;
  const v = view();
  const stop = steer(v.el, v.viewer);
  await settle();
  console.warn = said;
  good.report(1, 350, 0, 0);
  assert.ok(v.pushes.at(-1));
  stop();
});

// ---- what a push does to the view (controls.ts)

function controls() {
  const el = { addEventListener() {}, removeEventListener() {}, clientHeight: 100 };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return new OrbitControls(el as any, new PerspectiveCamera(), { change() {} } as any);
}
const NONE: Push = { turn: 0, tilt: 0, x: 0, y: 0, zoom: 0 };
/** Held for `seconds` at 60 frames a second. */
function hold(c: OrbitControls, push: Partial<Push>, seconds: number): void {
  c.push = { ...NONE, ...push };
  for (let i = 0; i < seconds * 60; i++) assert.equal(c.update(1000 + (i * 1000) / 60), true);
  c.push = null;
}

test("a push turns the view by time, and ends a flight", () => {
  const c = controls();
  const from = c.view.theta;
  (globalThis as { matchMedia?: unknown }).matchMedia = () => ({ matches: false });
  c.flyTo({ theta: from + 3, radius: 40 }, 5000);
  hold(c, { turn: 1 }, 1);
  assert.ok(Math.abs(c.view.theta - from - 1) < 0.02, `${c.view.theta - from}`);
  assert.ok(c.view.radius < 17, "the flight is over");
  assert.equal(c.busy, false);
  assert.equal(c.update(9000), false, "at rest no more frames");
});

test("a slow page moves no further than a tenth of a second at once", () => {
  const c = controls();
  const from = c.view.theta;
  c.push = { ...NONE, turn: 1 };
  c.update(1000);
  c.update(6000);
  assert.ok(c.view.theta - from < 0.12);
});

test("the limits of the angle and the distance hold", () => {
  const c = controls();
  hold(c, { tilt: 5, zoom: 5 }, 3);
  assert.deepEqual([c.view.phi, c.view.radius], [1.35, c.maxRadius]);
  hold(c, { tilt: -5, zoom: -5 }, 3);
  assert.deepEqual([c.view.phi, c.view.radius], [0.12, c.minRadius]);
});

test("under the 3D lock the angle stays; moving and zooming work", () => {
  const c = controls();
  c.angleLock = true;
  const { theta, phi, radius } = c.view;
  const at = c.view.target.clone();
  hold(c, { turn: 2, tilt: 1, x: 1, zoom: 1 }, 0.5);
  assert.deepEqual([c.view.theta, c.view.phi], [theta, phi]);
  assert.ok(c.view.radius > radius && c.view.target.distanceTo(at) > 1);
});
