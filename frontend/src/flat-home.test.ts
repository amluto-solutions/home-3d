import assert from "node:assert/strict";
import { test } from "node:test";
import { flatBlock, flatDrop, flatOf } from "./flat-home.ts";
import type { Building, Vec2 } from "./model.ts";
import { placedSurroundings, surroundKey } from "./surroundings.ts";
import { inside, widened, windowsAlong } from "./viewer/flat-block.ts";

const square = (n: number): Vec2[] => [[0, 0], [n, 0], [n, n], [0, n]];
const plan = (home_flat: object | null, more: object = {}): Building =>
  ({ floors: [{ id: "f", elevation: 0, height: 2.5, rooms: [{ id: "r", name: "", points: square(8) }], openings: [], furniture: [], placements: [], outdoor: [], walls: [] }], settings: { wall_exterior: 0.3, home_flat, ...more } }) as unknown as Building;

test("a house has no block and its street lies where it did", () => {
  assert.equal(flatOf(plan(null)), null);
  assert.equal(flatBlock(plan(null)), null);
  assert.equal(flatDrop(plan(null)), 0);
});

test("a flat on the 3rd floor of 6: three floors below it, two above, the street three floors down", () => {
  const b = plan({ floor: 3, floors: 6 });
  const f = flatBlock(b)!;
  assert.ok(Math.abs(f.each - 2.8) < 1e-9);
  assert.ok(Math.abs(flatDrop(b) - 8.4) < 1e-9);
  assert.ok(f.below![0] < -8.3 && f.below![1] < 0);
  assert.ok(Math.abs(f.above![1] - f.above![0] - 5.6) < 1e-9);
  assert.ok(f.p.every(([x, z]) => x < -0.3 || x > 8.3 || z < -0.3 || z > 8.3), "around the walls");
});

test("on the ground floor or at the top there is one block; a building too low for the flat grows", () => {
  assert.equal(flatBlock(plan({ floor: 0, floors: 4 }))!.below, null);
  assert.equal(flatBlock(plan({ floor: 3, floors: 4 }))!.above, null);
  assert.deepEqual(flatOf(plan({ floor: 5, floors: 2 })), { floor: 5, floors: 6 });
  assert.equal(flatBlock(plan({ floor: 0, floors: 1 })), null, "one floor in all: nothing around it");
});

test("with the map the block has the building's outline and the map lies at the street", () => {
  const own: Vec2[] = [[-10, -10], [15, -10], [15, 15], [-10, 15]];
  const surroundings = { on: true, at: 1, x: 0, z: 0, radius: 100, own: 0, buildings: [{ p: own, h: 17 }], ways: [], areas: [], trees: [] };
  const b = plan({ floor: 3, floors: 6 }, { surroundings, north: 0 });
  const xs = flatBlock(b)!.p.map((p) => p[0]);
  assert.deepEqual([Math.min(...xs), Math.max(...xs)], [-10, 15]);
  // the entrance is in the wall at the street, whichever side that is
  for (const [z, side] of [[25, -15], [-25, 10]]) {
    const street = { ...surroundings, ways: [{ p: [[-40, z], [40, z]], w: 5, k: "road" }] };
    const door = flatBlock(plan({ floor: 3, floors: 6 }, { surroundings: street, north: 0 }))!.door;
    assert.deepEqual(door, [2.5, side]);
  }
  const placed = placedSurroundings(b)!;
  assert.ok(Math.abs(placed.y + 8.4) < 1e-9);
  assert.equal(placed.buildings.length, 0, "the building itself is the block");
  assert.notEqual(surroundKey(b), surroundKey(plan(null, { surroundings, north: 0 })));
});

test("the walls around a flat: edges outside, the cut wall inside, none where it is too narrow, windows along it", () => {
  assert.deepEqual(widened(square(10), 1).map((p) => p.map((v) => Math.round(v * 1e6) / 1e6)), [[-1, -1], [11, -1], [11, 11], [-1, 11]]);
  assert.ok(inside(square(10), 0.3));
  assert.equal(inside(square(0.4), 0.3), null);
  assert.equal(windowsAlong(1).length, 0);
  assert.equal(windowsAlong(10).length, 3);
});
