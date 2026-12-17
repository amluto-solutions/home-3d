// The plan's picture (#695): a bounded size, the file's own coordinates on the grid, names and sizes as text.
import assert from "node:assert/strict";
import { test } from "node:test";
import { buildPlan } from "./builder.ts";
import { drawPicture, labelSpot, pictureBox } from "./picture.ts";
import { readSimple } from "./simple.ts";

const floorOf = (k = 1) =>
  buildPlan(readSimple({ floors: [{ name: "G", rooms: [{ name: "<b>Hall</b>", points: [[2, 1], [2 + 5 * k, 1], [2 + 5 * k, 1 + 4 * k], [2, 1 + 4 * k]] }], doors: [{ at: [3, 1] }], furniture: [{ type: "sofa", at: [4, 3], rotation: 90 }], outdoor: [{ type: "lawn", points: [[2, 6], [6, 6], [6, 8]] }] }] })).building.floors[0];

/** A canvas context that notes the texts drawn. */
function context() {
  const texts: string[] = [];
  const ctx = new Proxy({} as Record<string, unknown>, {
    get: (t, k: string) => (k in t ? t[k] : k === "measureText" ? (s: string) => ({ width: s.length * 6 }) : k === "fillText" ? (s: string) => texts.push(s) : () => undefined),
    set: (t, k: string, v) => ((t[k] = v), true),
  });
  return { ctx: ctx as unknown as CanvasRenderingContext2D, texts };
}

test("a picture fits its floor and never grows past its limit", () => {
  const box = pictureBox(floorOf());
  assert.ok(box.width < 1200 && box.height < 1200 && box.scale === 90);
  const large = pictureBox(floorOf(40));
  assert.ok(large.width <= 2400 && large.height <= 2444, `${large.width} × ${large.height}`);
});

test("the edges count in the file's coordinates; rooms and items carry their names, sizes and marks", () => {
  const { ctx, texts } = context();
  // the file's room starts at [2, 1], the plan's at [0, 0]
  drawPicture(ctx, floorOf(), { title: "G", len: (m) => `${m} m`, area: (a) => `${a} m²`, item: (m) => m.type }, [{ n: 7, at: [1, 1] }], [-2, -1]);
  assert.ok(["G", "<b>Hall</b>", "5 m × 4 m · 20 m²", "sofa", "7"].every((s) => texts.includes(s)), texts.join("|"));
  assert.ok(texts.includes("2") && texts.includes("8"));
});

test("a room's name keeps clear of the furniture, and stays in an L-shaped room", () => {
  const room = floorOf().rooms[0];
  const sofa = { ...floorOf().furniture[0], x: 2.5, z: 2, w: 2, d: 1, rotation: 0 };
  assert.deepEqual(labelSpot(room, [], 1, 0.4), [2.5, 2]);
  const [x, z] = labelSpot(room, [sofa], 1, 0.4);
  assert.ok(Math.abs(x - 2.5) >= 1.5 || Math.abs(z - 2) >= 0.7, `${x}, ${z}`);
  // no free place: the middle
  assert.deepEqual(labelSpot(room, [{ ...sofa, w: 9, d: 9 }], 1, 0.4), [2.5, 2]);
});
