import assert from "node:assert/strict";
import { test } from "node:test";
import type { Opening, Vec2 } from "../model.ts";
import { areaOf, clipWhere, fitHead, frameBars, headAbove, headAt, inset, mirroredShape, outlineOfHead, rectInside, shapeHead, shapeLow, spanAt, windowShape } from "./window-shape.ts";

const win = (shape: string | null, shape_low: number | null = null, more: Partial<Opening> = {}) => ({ type: "window", height: 1.2, shape, shape_low, ...more }) as Opening;
const near = (a: number, b: number, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);
const points = (a: readonly Vec2[], b: readonly Vec2[]) => {
  assert.equal(a.length, b.length, JSON.stringify(a));
  a.forEach((p, i) => p.forEach((v, k) => near(v, b[i][k], 1e-9)));
};

test("only a window has a shape, and an unknown word is a rectangle (#663)", () => {
  assert.equal(windowShape(win("peak")), "peak");
  assert.equal(windowShape(win("round")), null);
  assert.equal(windowShape(win(null)), null);
  assert.equal(windowShape(win("peak", 0, { type: "door" })), null);
  assert.equal(shapeHead(win(null), 1, true), null);
});

test("the low side is half the height unless set, and never above the height", () => {
  assert.equal(shapeLow(win("peak")), 0.6);
  assert.equal(shapeLow(win("peak", 0)), 0);
  assert.ok(shapeLow(win("peak", 5)) <= 1.2);
});

test("left and right are as the room sees them, whichever end the wall starts at", () => {
  points(shapeHead(win("slope_left", 0.4), 2, true)!, [[0, 0.4], [2, 1.2]]);
  points(shapeHead(win("slope_left", 0.4), 2, false)!, [[0, 1.2], [2, 0.4]]);
  points(shapeHead(win("slope_right", 0.4), 2, true)!, [[0, 1.2], [2, 0.4]]);
  points(shapeHead(win("peak", 0.4), 2, false)!, [[0, 0.4], [1, 1.2], [2, 0.4]]);
  assert.equal(mirroredShape("slope_left"), "slope_right");
  assert.equal(mirroredShape("slope_right"), "slope_left");
  assert.equal(mirroredShape("peak"), "peak");
  assert.equal(mirroredShape(null), null);
});

test("a triangle's outline has three corners, a peak's five", () => {
  const tri = outlineOfHead([[0, 1], [2, 2]], 1);
  assert.equal(tri.length, 3);
  near(areaOf(tri), 1);
  assert.equal(outlineOfHead([[0, 1.5], [1, 2], [2, 1.5]], 1).length, 5);
});

test("the head ends below a wall top that slopes too, and runs parallel to it (#663)", () => {
  // a gable wall rising 1 m per metre, the window asks for more than there is
  const top = (x: number) => 1.5 + x;
  const fit = fitHead([[0, 3], [1, 4]], 1, top)!;
  for (const [x, y] of fit.head) assert.ok(y <= top(x) + 1e-9);
  near(headAt(fit.head, 1) - headAt(fit.head, 0), 1, 1e-6);
  assert.equal(fit.sill, 1);
  near(fit.top, Math.max(...fit.head.map((p) => p[1])));
});

test("an even inset keeps its distance to every side, and is empty when the frame fills the window", () => {
  const o = outlineOfHead([[0, 0.5], [1, 1.5], [2, 0.5]], 0);
  for (const [x, y] of inset(o, 0.1)) {
    assert.ok(x >= 0.1 - 1e-9 && x <= 1.9 + 1e-9 && y >= 0.1 - 1e-9);
    // square to the slants, not straight up
    assert.ok((headAt([[0, 0.5], [1, 1.5], [2, 0.5]], x) - y) / Math.SQRT2 >= 0.1 - 1e-9);
  }
  assert.equal(inset(outlineOfHead([[0, 0], [0.2, 0.1]], 0), 0.1).length, 0);
});

test("the bars of a frame fill exactly the outline outside the glass", () => {
  for (const head of [[[0, 0], [1.5, 1.2]], [[0, 0.5], [1, 1.5], [2, 0.5]], [[0, 1.2], [1.5, 0.4]]] as Vec2[][]) {
    const o = outlineOfHead(head, 0);
    const bars = frameBars(o, () => 0.06).reduce((n, b) => n + areaOf(b.poly), 0);
    near(bars, areaOf(o) - areaOf(inset(o, 0.06)), 1e-9);
  }
});

test("a rectangle is cut to the outline, and spans follow its width", () => {
  const o = outlineOfHead([[0, 0], [1, 1], [2, 0]], 0);
  near(areaOf(rectInside(o, 0, 2, 0.5, 1)), 0.25);
  assert.equal(rectInside(o, 0, 0.2, 0.5, 1).length, 0);
  const [a, b] = spanAt(o, 0.5)!;
  near(a, 0.5);
  near(b, 1.5);
  assert.equal(spanAt(o, 1.2), null);
  const [c, d] = headAbove([[0, 0], [1, 1], [2, 0]], 0.25)!;
  near(c, 0.25);
  near(d, 1.75);
  assert.equal(clipWhere(o, () => -1).length, 0);
});
