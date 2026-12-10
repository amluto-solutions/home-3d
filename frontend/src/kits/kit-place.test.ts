// Placing a kit's pieces (#597): from the editor and from the Extensions page.

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { bathroomFloorId, bedroomFloorId, kitchenFloorId, kitFloorId, placeKitPieces } from "./kit-place.ts";
import type { Floor } from "../model.ts";

test("pieces go where the kit says; a placed copy moves instead of a second one", () => {
  const floor = { furniture: [{ id: "f1", type: "pack:household.custom:k_a", x: 9, z: 9, rotation: 0, w: 1, d: 1, h: 1, variant: null }] } as unknown as Floor;
  placeKitPieces(floor, [
    { type: "pack:household.custom:k_a", x: 2.1, z: 0.31, rotation: 0, w: 4.2, d: 0.62, h: 2.17 },
    { type: "pack:household.custom:k_island", x: 2.1, z: 2.2, rotation: 180, w: 1.8, d: 0.92, h: 0.9 },
  ]);
  assert.equal(floor.furniture.length, 2);
  assert.deepEqual({ ...floor.furniture[0] }, { id: "f1", type: "pack:household.custom:k_a", x: 2.1, z: 0.31, rotation: 0, w: 4.2, d: 0.62, h: 2.17, variant: null });
  assert.equal(floor.furniture[1].rotation, 180);
});

test("Kits opened from Extensions: the kitchen's floor, and a place callback, so Place in the room shows", () => {
  const floors = [{ id: "up", rooms: [{ name: "Bedroom" }] }, { id: "g", rooms: [{ name: "Kitchen-diner" }] }] as unknown as Floor[];
  assert.equal(kitchenFloorId(floors), "g");
  assert.equal(kitchenFloorId([{ id: "x", rooms: [] }, { id: "y", rooms: [{ name: "Hall" }] }] as unknown as Floor[]), "y");
  assert.equal(kitchenFloorId([]), null);
  // a wardrobe (#602): the floor with a bedroom
  assert.equal(bedroomFloorId(floors), "up");
  assert.equal(kitFloorId(floors, "wardrobe"), "up");
  assert.equal(kitFloorId(floors, "kitchen"), "g");
  // a bathroom (#614): the floor with a bathroom, en-suite or cloakroom, else the kitchen's
  const up = [...floors, { id: "top", rooms: [{ name: "En-suite" }] }] as unknown as Floor[];
  assert.equal(bathroomFloorId(up), "top");
  assert.equal(kitFloorId(up, "bathroom"), "top");
  assert.equal(kitFloorId(floors, "bathroom"), "g");
  assert.equal(kitFloorId(up, "kitchen"), "g");
  const ext = readFileSync(new URL("../components/extensions.ts", import.meta.url), "utf8");
  const at = ext.indexOf("bundle.openKitEditor({");
  const call = ext.slice(at, ext.indexOf("this._kitsError = null", at));
  assert.match(call, /floorId: kitFloorId\(this\.building\?\.floors \?\? \[\], kit\)/);
  assert.match(call, /place: \(pieces, floorId\) =>/);
  assert.match(call, /placeKitPieces\(floor, pieces\)/);
  assert.match(call, /editBuilding\(/);
});
