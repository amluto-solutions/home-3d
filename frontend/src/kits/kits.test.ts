// The kit framework (#595): the registry, the recipe builder, kit items and their place in the library.

import { test } from "node:test";
import assert from "node:assert/strict";
import "./all.ts";
import { allKits, getKit, readParams, shownValue, storedValue } from "./kit.ts";
import { KIT_LIST } from "./kit-list.ts";
import { copyName, kitContext, kitItem, kitItems, placedCount } from "./kit-items.ts";
import { RecipeBuilder, splitBand } from "./recipe.ts";
import { classify } from "../library-index.ts";
import { CUSTOM_PACK_ID } from "../custom-items.ts";

test("the kits the editor offers are the kits the bundle registers", () => {
  assert.deepEqual(KIT_LIST.map((k) => k.id), allKits().map((k) => k.id));
  for (const k of KIT_LIST) assert.equal(getKit(k.id)?.icon, k.icon);
});

test("parameters: numbers clamped to the field, choices from the list, mm shown for metres", () => {
  const kit = getKit("stairs")!;
  const d = kit.defaults({ floorToFloor: 2.6 });
  const p = readParams(kit, { width: 50, shape: "zigzag", led: "yes" }, d);
  assert.ok((p.width as number) <= 2);
  assert.equal(p.shape, d.shape);
  assert.equal(p.led, d.led);
  const f = { key: "w", type: "number" as const, unit: "mm" as const, min: 0.5, max: 2, step: 0.01 };
  assert.equal(shownValue(f, 0.86), 860);
  assert.equal(storedValue(f, 860), 0.86);
});

test("the recipe builder: parts as fractions of the item's box, rotated corners inside it", () => {
  const b = new RecipeBuilder();
  b.box(-1, 1, 0, 1, -0.5, 0.5, { color: "wood" });
  b.post([1, 1], 0.5, 0.5, 0, 2, { color: "dark" }, 45);
  const r = b.finish();
  assert.ok(r.size[0] > 2 && r.size[2] === 2);
  for (const p of r.parts) {
    assert.ok(Math.abs(p.x) <= 0.5 && Math.abs(p.z) <= 0.5);
    assert.ok(p.w > 0 && p.w <= 1 && p.d > 0 && p.d <= 1);
  }
  // a long band is cut into pieces of at most 24 points that share their cut edges
  const top = Array.from({ length: 30 }, (_, i) => [i * 0.2, i % 2 ? 0.2 * i : 0.2 * (i - 1)] as [number, number]);
  const pieces = splitBand(top, [[0, -0.2], [6, 5]], 24);
  assert.ok(pieces.length >= 2);
  for (const piece of pieces) assert.ok(piece.length <= 24);
});

test("kit items: built with the kit, saved as a custom item, in My furniture, counted when placed", () => {
  const kit = getKit("stairs")!;
  const params = kit.defaults({ floorToFloor: 2.6 });
  const built = kit.generate(params, { floorToFloor: 2.6 });
  const item = kitItem(kit, params, built, { id: "oak_stairs", name: "Oak stairs" });
  assert.equal(item.kit?.id, "stairs");
  assert.equal(item.hole, true);
  assert.deepEqual(item.size, built.size);
  assert.ok(item.parts.length > 20);
  assert.deepEqual(kitItems([item, { ...item, id: "plain", kit: undefined }]).map((i) => i.id), ["oak_stairs"]);
  assert.equal(classify(CUSTOM_PACK_ID, item).kind, "mine");
  assert.equal(classify(CUSTOM_PACK_ID, { ...item, kit: undefined, group: "table" }).kind, "table", "an own item with a section keeps it");
  assert.equal(classify(CUSTOM_PACK_ID, { ...item, kit: undefined }).kind, "mine");
  const building = {
    floors: [
      { id: "g", name: "Ground", elevation: 0, height: 2.4, furniture: [{ type: "pack:household.custom:oak_stairs" }, { type: "sofa" }] },
      { id: "f", name: "First", elevation: 2.65, height: 2.3, furniture: [{ type: "pack:household.custom:oak_stairs" }] },
    ],
  } as never;
  assert.equal(placedCount(building, "oak_stairs"), 2);
  assert.deepEqual(kitContext(building, "g"), { floorToFloor: 2.65, ceiling: 2.4, floorName: "Ground" });
  assert.equal(kitContext(building, "f").floorToFloor, 2.55, "the top floor: its height and a floor slab");
  assert.equal(copyName("Oak stairs", ["Oak stairs", "Oak stairs (2)"]), "Oak stairs (3)");
  assert.equal(copyName("Oak stairs (3)", []), "Oak stairs (2)");
});
