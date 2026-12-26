// #828: two fingers, a pan and the wheel move the drawn plan by a transform; the plan is drawn anew when the hand rests,
// not on every move. Counts of drawings and of drawn items, not times: a large plan took a phone a second per drawing.
import assert from "node:assert/strict";
import { test } from "node:test";
import { nothing } from "lit";
import type { Furniture } from "../model.ts";
import { makeEditor, planEl, square, type TestEditor } from "./editor-harness.ts";
import { drawMargin, movesViewOnly, PICTURE_BYTES, showsEdge } from "./editor/live-view.ts";
import { sideFreeze } from "./editor/item-bar.ts";
import { LIFT_MS } from "./editor/touch.ts";

const item = (id: string, x: number, z: number): Furniture => ({ id, type: "box", x, z, rotation: 0, w: 0.5, d: 0.5, h: 0.5, variant: null });
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** The plan's element, and how often the editor was asked to draw. */
function watch(el: TestEditor) {
  const style: Record<string, any> = { removeProperty: (k: string) => delete style[k] };
  const plan = { style, getBoundingClientRect: () => ({ left: 0, top: 0, width: 800, height: 600 }), setPointerCapture() {} };
  Object.defineProperty(el, "renderRoot", { value: { querySelector: (s: string) => (s === "svg.fp3d-plan" ? plan : null), querySelectorAll: () => [], activeElement: null }, configurable: true });
  const seen = { drawings: 0 };
  let last = el._view;
  const was = el.requestUpdate;
  el.requestUpdate = function (this: TestEditor, ...a: unknown[]) {
    if (this._view !== last) {
      last = this._view;
      seen.drawings++;
    }
    return was.apply(this, a);
  };
  return { style, seen, plan };
}

/** A finger on the plan, as the browser sends it. */
function finger(el: TestEditor, plan: unknown, id: number) {
  const ev = (type: string, x: number, y: number, target: Element) => ({ type, clientX: x, clientY: y, button: 0, detail: 0, pointerId: id, pointerType: "touch", timeStamp: performance.now(), altKey: false, shiftKey: false, ctrlKey: false, metaKey: false, target, currentTarget: plan, preventDefault() {}, stopPropagation() {} });
  return {
    down: (x: number, y: number, target = planEl()) => el.onPointerDown(ev("pointerdown", x, y, target)),
    move: (x: number, y: number) => el.onPointerMove(ev("pointermove", x, y, planEl())),
    up: (x: number, y: number) => el.onPointerUp(ev("pointerup", x, y, planEl())),
  };
}

/** Nothing of the browser's timers in Node: the editor asks `window` for them. */
(globalThis as any).window ??= globalThis;

test("a zoom with two fingers draws the plan a few times, not once per move (#828)", async () => {
  const el = await makeEditor([square("a", 0, 0, 4, 4)]);
  const { style, seen, plan } = watch(el);
  const [a, b] = [finger(el, plan, 1), finger(el, plan, 2)];
  a.down(350, 300);
  b.down(450, 300);
  for (let i = 1; i <= 120; i++) {
    a.move(350 - i / 2, 300);
    b.move(450 + i / 2, 300);
  }
  assert.match(style.transform ?? "", /scale\(/, "the drawn plan is scaled under the fingers");
  assert.ok(seen.drawings <= 2, `drawn ${seen.drawings} times for 240 moves`);
  a.up(290, 300);
  b.up(510, 300);
  // 100 px between the fingers became 220: the point between them stays where it was
  assert.ok(Math.abs(el._view.scale - 220) < 0.5, `scale ${el._view.scale}`);
  assert.ok(Math.abs((400 - el._view.ox) / el._view.scale - 4) < 0.02);
  assert.equal(style.transform, undefined);
  assert.equal(el.panShift, null);
});

test("a slow device never draws a coarse picture anew while the fingers move, a quick one does (#828)", async () => {
  for (const [drawMs, most] of [[400, 0], [10, 1]] as const) {
    const el = await makeEditor([square("a", 0, 0, 4, 4)]);
    const { seen, plan } = watch(el);
    el.live.drawMs = drawMs;
    el.live.drawnAt = -1e6;
    const [a, b] = [finger(el, plan, 1), finger(el, plan, 2)];
    a.down(390, 300);
    b.down(410, 300);
    for (let i = 1; i <= 100; i++) b.move(410 + i, 300);
    assert.equal(seen.drawings, most, `a drawing of ${drawMs} ms`);
  }
});

test("the items stand in one group in metres: a pan or a zoom places the group, not every item (#828)", async () => {
  const el = await makeEditor([], [item("box", 2, 2)]);
  for (const scale of [100, 50]) {
    el._view = { scale, ox: 10, oy: 20 };
    const { strings, values } = el.renderFurniture(el.floor) as { strings: string[]; values: unknown[] };
    assert.match(strings.join("$"), /<g transform="translate\(\$ \$\) scale\(\$\)">/);
    assert.deepEqual(values.slice(1, 4), [10, 20, scale]);
  }
});

test("the wheel zooms the drawn plan too, and draws once when it rests (#828)", async () => {
  const el = await makeEditor([]);
  const { seen, plan } = watch(el);
  for (let i = 0; i < 30; i++) el.onWheel({ deltaY: -10, deltaMode: 0, clientX: 200, clientY: 100, currentTarget: plan, preventDefault() {} });
  assert.equal(seen.drawings, 0);
  await wait(260);
  assert.equal(seen.drawings, 1);
  assert.ok(Math.abs(el._view.scale - 100 * Math.exp(30 * 0.015)) < 0.01);
  assert.ok(Math.abs((200 - el._view.ox) / el._view.scale - 2) < 1e-6, "the point under the pointer stays");
});

test("the first finger of a zoom chooses nothing; a tap still does (#828)", async () => {
  const el = await makeEditor([square("r", 0, 0, 8, 6)], [item("box", 2, 2)]);
  el._tool = "select";
  const { plan } = watch(el);
  const [a, b] = [finger(el, plan, 1), finger(el, plan, 2)];
  const on = planEl({ "data-furniture": "box" });
  a.down(200, 200, on);
  b.down(400, 300);
  for (let i = 1; i < 10; i++) b.move(400 + i * 5, 300);
  a.up(200, 200);
  b.up(445, 300);
  assert.equal(el._furnitureId, null, "a quick second finger: nothing chosen");

  // a slow second finger: the first one has pressed already, what was chosen before comes back
  el._view = { scale: 100, ox: 0, oy: 0 };
  a.down(200, 200, on);
  await wait(LIFT_MS + 40);
  assert.equal(el._furnitureId, "box");
  b.down(400, 300);
  assert.equal(el._furnitureId, null);
  a.up(200, 200);
  b.up(400, 300);

  el._view = { scale: 100, ox: 0, oy: 0 };
  a.down(200, 200, on);
  a.up(200, 200);
  assert.equal(el._furnitureId, "box", "a tap chooses at once");
});

test("far in, only the items near the screen are drawn (#828)", async () => {
  const items: Furniture[] = [];
  for (let i = 0; i < 20; i++) for (let j = 0; j < 20; j++) items.push(item(`i${i}-${j}`, i + 0.5, j + 0.5));
  const el = await makeEditor([square("r", 0, 0, 20, 20)], items);
  const drawn = () => {
    const list = (el.renderFurniture(el.floor) as { values: unknown[] }).values.at(-1) as unknown[];
    assert.equal(list.length, 400, "each keeps its place, so none is drawn over for another");
    return list.filter((x) => x !== nothing).length;
  };
  el._view = { scale: 30, ox: 0, oy: 0 };
  assert.equal(drawn(), 400);
  el._view = { scale: 400, ox: -4000, oy: -4000 };
  assert.ok(drawn() <= 30, `${drawn()} items drawn`);
  el._furnitureId = "i0-0";
  assert.equal(drawn(), (el._furnitureId = null, drawn()) + 1, "the chosen one always");
});

test("a move of the view alone leaves the side panel as it is (#828)", async () => {
  assert.equal(movesViewOnly(new Map([["_view", 1]])), true);
  assert.equal(movesViewOnly(new Map([["_view", 1], ["_doc", 1]])), false);
  assert.equal(movesViewOnly(new Map()), false);
  const el = await makeEditor([]);
  const key = sideFreeze(el as never);
  el.live.viewOnly = true;
  assert.equal(sideFreeze(el as never), key);
  el.live.viewOnly = false;
  assert.notEqual(sideFreeze(el as never), key);
});

test("the drawn margin covers a pan of a third of the screen, less when shrunk (#828)", () => {
  const size = { w: 900, h: 600 };
  assert.equal(showsEdge(size, [0, 0], 1), false);
  assert.equal(showsEdge(size, [290, -190], 1), false);
  assert.equal(showsEdge(size, [310, 0], 1), true);
  assert.equal(showsEdge(size, [0, -210], 1), true);
  // shrunk to a half about the middle the picture no longer fills the screen
  assert.equal(showsEdge(size, [225, 150], 0.5), true);
  assert.equal(showsEdge(size, [-900, -600], 2), false);
  // a slow device waits until a quarter of the screen is empty
  assert.equal(showsEdge(size, [400, 0], 1, 0.25), false);
  assert.equal(showsEdge(size, [530, 0], 1, 0.25), true);
});

test("the picture of the plan keeps to its share of memory on every screen (#828)", () => {
  const bytes = (w: number, h: number, dpr: number) => w * h * dpr * dpr * 4 * (1 + 2 * drawMargin({ w, h }, dpr)) ** 2;
  assert.equal(drawMargin({ w: 412, h: 780 }, 2), 1 / 3, "a phone has the whole margin");
  for (const [w, h, dpr] of [[750, 760, 2.6], [884, 1000, 2.6], [1280, 750, 2], [1000, 1300, 2]]) assert.ok(bytes(w, h, dpr) <= PICTURE_BYTES * 1.01, `${w} x ${h} at ${dpr}: ${bytes(w, h, dpr)}`);
  assert.equal(drawMargin({ w: 3840, h: 2000 }, 2), 0.05, "never none at all");
});

test("the picture of the plan ends at its margin, however far the plan is zoomed (#828)", async () => {
  const { planStyles } = await import("./editor/styles/plan.ts");
  assert.match(planStyles.cssText, /svg\.fp3d-plan \{[^}]*clip-path: inset\(var\(--fp3d-margin/);
  const el = await makeEditor([]);
  const set: string[] = [];
  el.style = { setProperty: (name: string, value: string) => set.push(name, value) };
  el.sizePlan({ w: 600, h: 500 });
  assert.deepEqual(set, ["--fp3d-margin", `${-100 * drawMargin({ w: 600, h: 500 })}%`]);
});

test("an editor that closes or goes out of sight leaves no timer and gives the plan's picture up (#828)", async () => {
  const el = await makeEditor([]);
  const marks = new Map<string, boolean>();
  el.toggleAttribute = (name: string, on: boolean) => (marks.set(name, on), on);
  el.panLive(40, 0);
  el.live.held = { e: null, timer: setTimeout(() => assert.fail("the held finger went on"), 5) };
  el.sayChange("note_moved");
  el.restPlan(true);
  assert.equal(marks.get("data-away"), true);
  assert.deepEqual([el.panShift, el.live.held, el.live.note], [null, null, null]);
  assert.equal(el._view.ox, 40, "the move so far is kept");
  await new Promise((r) => setTimeout(r, 15));
  el.restPlan(false);
  assert.equal(marks.get("data-away"), false);
});

test("two fingers on a control over the plan never zoom the whole page (#828)", async () => {
  const { shellStyles } = await import("./editor/styles/shell.ts");
  assert.match(shellStyles.cssText, /:host \{[^}]*touch-action: pan-x pan-y;/);
});
