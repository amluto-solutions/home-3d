import assert from "node:assert/strict";
import { test } from "node:test";
import { emptyBuilding, newFloor } from "./model.ts";
import { shownFloor } from "./shown-floor.ts";

test("the flat plan opens on the floor nearest the ground that has rooms", () => {
  const b = emptyBuilding();
  assert.equal(shownFloor(b, null), b.floors[0] ?? null);
  b.floors = [newFloor("cellar", "Cellar", -2.6), newFloor("ground", "Ground floor", 0), newFloor("top", "Top floor", 2.6)];
  for (const f of b.floors) f.rooms = [{ id: `r-${f.id}`, name: "Room", points: [[0, 0], [4, 0], [4, 4], [0, 4]] } as (typeof f.rooms)[number]];
  assert.equal(shownFloor(b, null)!.id, "ground");
  assert.equal(shownFloor(b, "top")!.id, "top");
  b.floors[1].rooms = [];
  assert.equal(shownFloor(b, null)!.id, "top");
});
