import assert from "node:assert/strict";
import { test } from "node:test";
import "./walk.fixture.ts";
import { MouseLook } from "./walk-mouse.ts";

const doc = document as unknown as EventTarget & { exitPointerLock(): void; hidden: boolean };
let clock = 10_000;
performance.now = () => clock;

/** A page whose browser lends the mouse as told: "yes", "no" or "later" (then `grant`). */
function page(answer: "yes" | "no" | "later" = "yes") {
  const root = Object.assign(new EventTarget(), { pointerLockElement: null as unknown });
  const calls = { asked: 0, exits: 0, log: [] as string[] };
  const set = (el: unknown) => {
    if (root.pointerLockElement === el) return;
    root.pointerLockElement = el;
    doc.dispatchEvent(new Event("pointerlockchange"));
  };
  const surface = Object.assign(new EventTarget(), {
    getRootNode: () => root,
    requestPointerLock: () => {
      calls.asked++;
      if (answer === "yes") set(surface);
      if (answer !== "no") return Promise.resolve();
      doc.dispatchEvent(new Event("pointerlockerror"));
      return Promise.reject(new Error("no"));
    },
  });
  doc.exitPointerLock = () => (calls.exits++, set(null));
  const view = new EventTarget();
  const mouse = new MouseLook(surface as never, view as never, { look: (x, y) => calls.log.push(`${x},${y}`), caught: (on) => calls.log.push(on ? "caught" : "free"), refused: () => calls.log.push("refused") });
  return { mouse, calls, view, surface, root, grant: () => set(surface), take: () => set(null), move: (movementX: number, movementY: number) => surface.dispatchEvent(Object.assign(new Event("mousemove"), { movementX, movementY })) };
}

test("the mouse is caught on request only, and then its moves look (#768)", () => {
  const p = page();
  p.move(5, 5);
  assert.deepEqual([p.calls.asked, p.calls.log], [0, []]);
  p.mouse.catch();
  p.move(5, -3);
  p.move(4000, 1); // a jump the browser made up
  assert.deepEqual(p.calls.log, ["caught", "5,-3", "0,1"]);
  p.mouse.free();
  p.move(9, 9);
  assert.deepEqual(p.calls.log.slice(3), ["free"]);
  p.mouse.dispose();
});

test("a refusal is said once, whether by an event or a promise, and one may ask again (#768)", async () => {
  const p = page("no");
  p.mouse.catch();
  await Promise.resolve();
  assert.deepEqual(p.calls.log, ["refused"]);
  p.mouse.catch();
  await Promise.resolve();
  assert.deepEqual([p.calls.asked, p.calls.log], [2, ["refused", "refused"]]);
  p.mouse.dispose();
});

test("Escape frees the mouse; the press with which the browser freed it counts as that one (#768)", () => {
  const p = page();
  p.mouse.catch();
  assert.equal(p.mouse.escape(), true);
  assert.equal(p.mouse.caught, false);
  assert.equal(p.mouse.escape(), false, "the next one is for the walk");
  p.mouse.catch();
  p.take();
  assert.equal(p.calls.log.at(-1), "free");
  clock += 100;
  assert.equal(p.mouse.escape(), true);
  clock += 1000;
  assert.equal(p.mouse.escape(), false);
  p.mouse.dispose();
});

test("right after the browser's Escape the next question waits until the browser hears it (#768)", async () => {
  const p = page();
  p.mouse.catch();
  p.take();
  clock += 1290;
  p.mouse.catch();
  assert.equal(p.calls.asked, 1);
  await new Promise((ok) => setTimeout(ok, 30));
  assert.equal(p.calls.asked, 2);
  // and one that is taken back while it waits is not asked at all
  p.take();
  p.mouse.catch();
  p.mouse.free();
  await new Promise((ok) => setTimeout(ok, 30));
  assert.equal(p.calls.asked, 2);
  p.mouse.dispose();
});

test("whatever comes over the walk gives the mouse back (#768)", () => {
  const over: [string, (p: ReturnType<typeof page>) => void][] = [
    ["a window of ours", (p) => p.view.dispatchEvent(new Event("window-open"))],
    ["Home Assistant's details", () => window.dispatchEvent(new Event("hass-more-info"))],
    ["its own dialog", () => window.dispatchEvent(new Event("show-dialog"))],
    ["focus elsewhere", () => doc.dispatchEvent(new Event("focusin"))],
    ["another program", () => window.dispatchEvent(new Event("blur"))],
    ["a hidden page", () => ((doc.hidden = true), doc.dispatchEvent(new Event("visibilitychange")), (doc.hidden = false))],
    ["a lost picture", (p) => p.root.dispatchEvent(new Event("webglcontextlost"))],
    ["the end of the walk", (p) => p.mouse.dispose()],
  ];
  for (const [name, happens] of over) {
    const p = page();
    p.mouse.catch();
    happens(p);
    assert.deepEqual([p.mouse.caught, p.root.pointerLockElement, p.calls.log.at(-1)], [false, null, "free"], name);
    p.mouse.dispose();
  }
});

test("a mouse handed over too late goes straight back (#768)", () => {
  const p = page("later");
  p.mouse.catch();
  p.view.dispatchEvent(new Event("window-open"));
  p.grant();
  assert.deepEqual([p.mouse.caught, p.root.pointerLockElement, p.calls.log], [false, null, []]);
  p.mouse.dispose();
});
