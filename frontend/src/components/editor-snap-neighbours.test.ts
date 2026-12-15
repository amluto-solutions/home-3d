// A dragged piece sits flush against the one beside it (#646): in the plan and in the 3D pane. The wall keeps its axis,
// Alt moves freely, a group keeps its shape.

import assert from "node:assert/strict";
import { test } from "node:test";
import type { Furniture } from "../model.ts";
import { makeEditor, planEl, square } from "./editor-harness.ts";

const box = (id: string, x: number, z: number, o: Partial<Furniture> = {}): Furniture => ({ id, type: "box", x, z, rotation: 0, w: 1, d: 0.5, h: 0.9, variant: null, ...o });
const at = (ed: Record<string, any>, id: string) => {
  const f = ed.floor!.furniture.find((q: Furniture) => q.id === id)!;
  return [f.x, f.z];
};
const ev = <T>(detail: T) => ({ detail }) as CustomEvent<T>;

async function plan(items: Furniture[]) {
  const ed = await makeEditor([square("r", 0, 0, 8, 8)], items);
  ed._doc.settings.grid = 0.01;
  return ed;
}

test("dragged in the plan, a piece sits flush against its neighbour; Alt moves it freely", async () => {
  // a: x 2.5..3.5 at z 4; b is dragged from the far side towards it, 3 cm short of touching
  const ed = await plan([box("a", 3, 4), box("b", 6, 6.5)]);
  ed.press(600, 650, { target: planEl({ "data-furniture": "b" }) });
  ed.move(500, 600);
  ed.move(420, 460);
  // b's centre at x 4.2 -> its left side at 3.7; one more step to 3.53 (3 cm off a's right side 3.5)
  ed.move(403, 400);
  ed.release(403, 400);
  const [x, z] = at(ed, "b");
  assert.equal(x, 4.0, "left side flush with a's right side");
  assert.equal(z, 4, "in line with a (z 3.99 → 4)");
  const free = await plan([box("a", 3, 4), box("b", 6, 6.5)]);
  free.press(600, 650, { target: planEl({ "data-furniture": "b" }) });
  free.move(500, 600);
  free.move(403, 400, { altKey: true });
  free.release(403, 400, { altKey: true });
  assert.deepEqual(at(free, "b"), [4.03, 4], "Alt: where it was put");
});

test("dropped from the 3D pane, a piece sits flush; a free drop (Alt) and a group do not snap", async () => {
  const ed = await plan([box("a", 3, 4), box("b", 6, 6.5), box("c", 6, 1.5)]);
  ed.onFurnitureMoved3d(ev({ id: "b", x: 4.03, z: 4.02 }));
  assert.deepEqual(at(ed, "b"), [4, 4]);
  const free = await plan([box("a", 3, 4), box("b", 6, 6.5)]);
  free.onFurnitureMoved3d(ev({ id: "b", x: 4.03, z: 4.02, free: true }));
  assert.deepEqual(at(free, "b"), [4.03, 4.02]);
  // a group: the members move by the same step, none snaps to another
  const grp = await plan([box("a", 3, 4), box("b", 3.97, 5), box("c", 6, 1.5)]);
  grp.setMulti(["a", "b"]);
  grp.onFurnitureMoved3d(ev({ id: "a", x: 3.02, z: 4.03 }));
  assert.deepEqual(at(grp, "a"), [3.02, 4.03]);
  assert.deepEqual(at(grp, "b"), [3.99, 5.03]);
});

test("the wall keeps its axis: a piece dropped near a wall is set against it and only slides flush along its neighbour", async () => {
  const ed = await plan([box("a", 3, 0.25, { type: "wardrobe" }), box("b", 6, 3, { type: "wardrobe" })]);
  // 3 cm short of a's side and 5 cm off the wall: the wall's z, the neighbour's x
  ed.onFurnitureMoved3d(ev({ id: "b", x: 4.03, z: 0.3 }));
  assert.deepEqual(at(ed, "b"), [4, 0.25]);
  // a neighbour 4 cm in front of the wall line does not pull the wall's axis
  const near = await plan([box("a", 3, 0.29, { type: "wardrobe" }), box("b", 6, 3, { type: "wardrobe" })]);
  near.onFurnitureMoved3d(ev({ id: "b", x: 4.03, z: 0.3 }));
  assert.equal(at(near, "b")[1], 0.25, "the wall wins on its axis");
});
