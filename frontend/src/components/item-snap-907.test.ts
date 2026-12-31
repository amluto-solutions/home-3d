// Where a dragged item wants to stand (#907): one rule for the plan and the 3D house.

import assert from "node:assert/strict";
import { test } from "node:test";
import { alignLines, itemBox } from "../geometry/snap-guides.ts";
import type { Floor, Furniture } from "../model.ts";
import { square } from "./editor-harness.ts";
import { itemSpot } from "./editor/item-snap.ts";

const item = (id: string, x: number, z: number): Furniture => ({ id, type: "sofa", x, z, rotation: 0, w: 2, d: 0.9, h: 0.8, variant: null });
const floor = (furniture: Furniture[]) => ({ id: "f", rooms: [square("r", 0, 0, 10, 8)], openings: [], walls: [], outdoor: [], placements: [], holes: [], furniture, height: 2.5, elevation: 0 }) as unknown as Floor;
const rules = (f: Floor, id: string, free = false) => ({ grid: 0.05, free, lines: alignLines(f.furniture.filter((m) => m.id !== id).map(itemBox), f.rooms), tolerance: 0.1, wallInterior: 0.1, wallExterior: 0.3 });

test("on the grid in the open, to the centimetre when free", () => {
  const f = floor([item("a", 3, 3)]);
  const p = itemSpot(f, f.furniture[0], 3.312, 2.777, rules(f, "a"));
  assert.deepEqual([p.x, p.z, p.rotation], [3.3, 2.8, 0]);
  const q = itemSpot(f, f.furniture[0], 3.312, 2.777, rules(f, "a", true));
  assert.deepEqual([q.x, q.z, q.guides.length], [3.31, 2.78, 0]);
});

test("on a room's centre line with its guide", () => {
  const f = floor([item("a", 3, 3)]);
  const p = itemSpot(f, f.furniture[0], 5.06, 2.777, rules(f, "a"));
  assert.equal(p.x, 5);
  assert.equal(p.guides.length, 1);
});

test("near a wall it turns its back to it and sits flush", () => {
  const f = floor([item("a", 3, 3)]);
  const p = itemSpot(f, f.furniture[0], 3, 0.6, rules(f, "a"));
  assert.ok(Math.abs(p.z - (0.45 + 0.05)) < 0.06, String(p.z));
});
