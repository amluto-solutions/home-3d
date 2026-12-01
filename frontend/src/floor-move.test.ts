import assert from "node:assert/strict";
import { test } from "node:test";
import { linkedFloorElevation, moveFloorInHouse, newFloor, type Floor } from "./model.ts";

// Ported from NeonPlan 3D 4.0.4 (MIT, Mastershort).
const floor = (id: string, elevation: number, height = 2.5): Floor => ({ ...newFloor(id, id, elevation), height });
const stand = (floors: Floor[] | null) => floors!.map((f) => [f.id, f.elevation]);

test("a floor moves up and down the house by swapping heights with its neighbour (#565)", () => {
  const house = [floor("eg", 0), floor("og", 2.75), floor("dg", 5.5, 2.2)];
  // the attic one place down: it takes the upper floor's place, the upper floor stands on it with the same gap
  const down = moveFloorInHouse(house, "dg", -1)!;
  assert.deepEqual(stand(down), [["eg", 0], ["dg", 2.75], ["og", 5.2]]);
  // and back up again: as it was
  assert.deepEqual(stand(moveFloorInHouse(down, "dg", 1)), [["eg", 0], ["og", 2.75], ["dg", 5.5]]);
  // nothing above the top floor, nothing below the lowest, nothing for an unknown floor
  assert.equal(moveFloorInHouse(house, "dg", 1), null);
  assert.equal(moveFloorInHouse(house, "eg", -1), null);
  assert.equal(moveFloorInHouse(house, "x", 1), null);
  // the list given is not changed
  assert.equal(house[2].elevation, 5.5);
});

test("a floor hanging in the air comes down onto the one below instead of swapping (#565)", () => {
  // the upper floor was deleted: the attic floats a storey above the ground floor
  assert.deepEqual(stand(moveFloorInHouse([floor("eg", 0), floor("dg", 5.5)], "dg", -1)), [["eg", 0], ["dg", 2.75]]);
});

test("a new floor whose Home Assistant level is above all others goes on top of the house (#565)", () => {
  const house = [floor("eg", 0, 3.1), floor("og", 3.4, 3.1)];
  const levels: Record<string, number> = { eg: 0, og: 1 };
  assert.equal(linkedFloorElevation(house, 2, (f) => levels[f.id]), 6.75);
  // a level between the others keeps its place by the level
  assert.equal(linkedFloorElevation(house, 0.5, (f) => levels[f.id]), 1.38);
  // no linked floors yet: by the level, as before
  assert.equal(linkedFloorElevation(house, 2, () => null), 5.5);
});
