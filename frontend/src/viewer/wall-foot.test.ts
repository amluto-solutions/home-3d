import assert from "node:assert/strict";
import { test } from "node:test";
import { SLAB, wallFoot } from "./build.ts";

test("the walls of a storey start where the walls below end, and no lower than a thick slab", () => {
  const floors = (elevation: number, height = 2.5) => [{ elevation: 0, height }, { elevation, height: 2.5 }];
  assert.equal(wallFoot(floors(2.75), 2.75), 0.25);
  assert.equal(wallFoot(floors(2.6), 2.6), SLAB);
  assert.equal(wallFoot(floors(4), 4), SLAB, "a storey that floats far above the other");
  assert.equal(wallFoot(floors(2.75), 0), SLAB, "the lowest storey");
  assert.equal(wallFoot([...floors(2.75), { elevation: 0, height: 2.7 }], 2.75), SLAB, "two parts of one storey: the higher one counts");
});
