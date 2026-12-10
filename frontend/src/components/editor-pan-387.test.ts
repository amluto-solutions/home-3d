// #387: a pan of the plan moves the drawn plan at once (a transform of its box) and goes into the view when the pointer
// rests or lets go, instead of drawing a large plan anew on every pointer move.
import assert from "node:assert/strict";
import { test } from "node:test";
import { makeEditor } from "./editor-harness.ts";

/** The plan's box as the browser reports it: a transform moves it. */
function planBox(el: Record<string, any>) {
  const style: Record<string, string> & { removeProperty(k: string): void } = { removeProperty: (k: string) => delete style[k] } as never;
  const shift = () => {
    const m = /translate\((-?[\d.]+)px,(-?[\d.]+)px\)/.exec(style.transform ?? "");
    return m ? [Number(m[1]), Number(m[2])] : [0, 0];
  };
  const svg = { style, getBoundingClientRect: () => ({ left: shift()[0], top: shift()[1], width: 800, height: 600 }), setPointerCapture() {}, releasePointerCapture() {}, hasPointerCapture: () => true };
  Object.defineProperty(el, "renderRoot", { value: { querySelector: () => svg, querySelectorAll: () => [], activeElement: null }, configurable: true });
  return { svg, style, shift };
}

test("a pan moves the drawn plan with the pointer and goes into the view when it is let go (#387)", async () => {
  const el = await makeEditor([]);
  const { style } = planBox(el);
  el.press(100, 100);
  assert.equal(el.drag?.kind, "pan");
  for (let i = 1; i <= 10; i++) el.move(100 + i * 5, 100 + i * 2);
  // the view has not changed yet: no plan drawn anew per move, the box moved by the whole way instead
  assert.deepEqual(el._view, { scale: 100, ox: 0, oy: 0 });
  assert.equal(style.transform, "translate(50px,20px)");
  // pointer points still count from where the box stood (it moved under the pointer), so the pan follows the hand
  assert.deepEqual(el.localPoint({ clientX: 150, clientY: 120 }), [150, 120]);
  el.release(150, 120);
  assert.deepEqual(el._view, { scale: 100, ox: 50, oy: 20 }, "the whole pan is in the view");
  assert.equal(el.panShift, null);
  assert.equal(style.transform, undefined, "the box is back in place");
});

test("a pan that rests goes into the view by itself; a zoom takes the pan first (#387)", async () => {
  const el = await makeEditor([]);
  planBox(el);
  el.requestUpdate = () => undefined;
  el.press(100, 100);
  el.move(130, 100);
  await new Promise((r) => setTimeout(r, 250));
  assert.deepEqual(el._view, { scale: 100, ox: 30, oy: 0 }, "rested: the view took it");
  el.move(150, 110);
  // zooming about a point while a pan is on its way: the pan goes in first, so the point stays where it is
  el.zoomAt(2, 400, 300);
  assert.deepEqual(el._view, { scale: 200, ox: 400 - (400 - 50) * 2, oy: 300 - (300 - 10) * 2 });
  el.release(150, 110);
  assert.deepEqual(el._view.ox, 400 - (400 - 50) * 2);
});
