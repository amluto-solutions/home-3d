// Kit stairs follow the floor height (#613): a placed copy that no longer fits its floor is found, the one-tap rebuild
// recalculates the risers, keeps each copy's foot in place, and changes the shared item only when every copy stands on
// a floor of the new height (else it makes a copy for those copies).

import assert from "node:assert/strict";
import { test } from "node:test";
import "./all.ts";
import type { CustomItem } from "../custom-items.ts";
import type { Building, Furniture } from "../model.ts";
import { getKit, type KitParams } from "./kit.ts";
import { followPlan, kitContext, kitHeightOff, kitItemsOff, placedCopies } from "./kit-follow.ts";
import { kitItem } from "./kit-items.ts";
import { rebuildForFloor } from "./kit-rebuild.ts";
import { stairLayout } from "./stairs/layout.ts";
import type { StairParams } from "./stairs/params.ts";

const TYPE = "pack:household.custom:oak_stairs";
const kit = getKit("stairs")!;

/** A stair kit item built for a rise. */
function stairItem(rise: number, more: Partial<StairParams> = {}): CustomItem {
  const ctx = { floorToFloor: rise };
  const params = kit.normalize({ ...kit.defaults(ctx), ...more } as KitParams, ctx);
  return kitItem(kit, params, kit.generate(params, ctx), { id: "oak_stairs", name: "Oak stairs" });
}

const copy = (id: string, item: CustomItem, extra: Partial<Furniture> = {}): Furniture => ({ id, type: TYPE, x: 2, z: 3, rotation: 0, w: item.size[0], d: item.size[1], h: item.size[2], variant: null, ...extra }) as Furniture;

/** A house: ground at 0, first floor at `first`, a loft at `loft` (a copy on each floor listed in `on`). */
function house(first: number, item: CustomItem, on: Record<string, Partial<Furniture>[]>): Building {
  const floor = (id: string, elevation: number, height: number) => ({ id, name: id, elevation, height, furniture: (on[id] ?? []).map((x, i) => copy(`${id}${i}`, item, x)) });
  return { floors: [floor("g", 0, 2.4), floor("f", first, 2.4), floor("l", first + 2.6, 2.2)] } as unknown as Building;
}

test("a kit stair that no longer fits its floor is found; one that fits, or no kit item, is not", () => {
  const item = stairItem(2.6);
  assert.equal(kitHeightOff(house(2.6, item, {}), "g", item.kit), null, "built for this floor");
  assert.deepEqual(kitHeightOff(house(2.8, item, {}), "g", item.kit), { built: 2.6, floor: 2.8 });
  assert.equal(kitHeightOff(house(2.604, item, {}), "g", item.kit), null, "within 5 mm");
  assert.equal(kitHeightOff(house(2.8, item, {}), "g", null), null);
  assert.equal(kitHeightOff(house(2.8, item, {}), "g", { id: "kitchen", params: { rise: 1 } }), null, "a kit that takes nothing from the floor");
  const b = house(2.8, item, { g: [{}], f: [{}] });
  assert.equal(kitItemsOff(b, (t) => (t === TYPE ? item.kit : null)), 1, "the copy on the ground floor (2.8 m) is off; the first floor's (2.6 m to the loft) fits");
  assert.deepEqual(placedCopies(b, "oak_stairs").map((c) => [c.floorId, c.floorToFloor]), [["g", 2.8], ["f", 2.6]]);
});

test("rebuilt for the new height: the rise follows, the risers are worked out again and the foot stays put", () => {
  for (const [rotation, mirror] of [[0, false], [90, false], [210, true]] as const) {
    const item = stairItem(2.6, { shape: "l", turn: "right" });
    const b = house(2.8, item, { g: [{ rotation, mirror }] });
    const done = rebuildForFloor(item, b, "g", ["oak_stairs"], ["Oak stairs"], "Oak stairs")!;
    assert.ok(done.inPlace, "the only copy: the item itself changes");
    assert.equal(done.item.id, "oak_stairs");
    assert.equal(done.item.kit!.params.rise, 2.8);
    assert.equal(done.built, 2.6);
    assert.equal(done.floor, 2.8);
    assert.equal(stairLayout(done.item.kit!.params as unknown as StairParams).risers, 14, "2.8 m: 14 risers of 200 mm");
    assert.ok(done.item.size[2] > item.size[2], "taller");
    // the foot (the kit's 0, 0) is where it was: before and after, in the plan
    const f = b.floors[0].furniture[0];
    const [m] = done.moves;
    assert.equal(m.furnitureId, f.id);
    assert.deepEqual([m.w, m.d, m.h], done.item.size);
    const foot = (x: number, z: number, item2: CustomItem) => {
      const ctx = kitContext(b, "g");
      const o = kit.generate(kit.normalize(item2.kit!.params as KitParams, ctx), ctx).origin!;
      const a = (rotation * Math.PI) / 180;
      const mx = mirror ? -1 : 1;
      return [x + mx * o[0] * Math.cos(a) - o[1] * Math.sin(a), z + mx * o[0] * Math.sin(a) + o[1] * Math.cos(a)];
    };
    const [fx0, fz0] = foot(f.x, f.z, item);
    const [fx1, fz1] = foot(m.x, m.z, done.item);
    assert.ok(Math.hypot(fx1 - fx0, fz1 - fz0) < 1e-3, `rotation ${rotation}${mirror ? " mirrored" : ""}: the foot stays`);
    assert.ok(Math.hypot(m.x - f.x, m.z - f.z) > 0.05, "the middle moves");
  }
});

test("a fixed riser count stays while its steps stay comfortable, and goes back to Auto when they would not", () => {
  const keep = stairItem(2.6, { risers: 13 });
  const k = rebuildForFloor(keep, house(2.75, keep, { g: [{}] }), "g", [], [], "Oak stairs")!;
  assert.equal(k.item.kit!.params.risers, 13, "13 risers of 212 mm");
  const lose = stairItem(2.6, { risers: 13 });
  const l = rebuildForFloor(lose, house(3.0, lose, { g: [{}] }), "g", [], [], "Oak stairs")!;
  assert.equal(l.item.kit!.params.risers, 0, "13 risers of 231 mm would be too steep");
});

test("copies on floors of different heights: the rebuild makes a copy of the item for this floor's copies only", () => {
  const item = stairItem(2.6);
  // the ground floor is now 2.8 m to the first floor; the first floor's copy still fits its 2.6 m to the loft
  const b = house(2.8, item, { g: [{}, { x: 6 }], f: [{}] });
  const plan = followPlan(b, "oak_stairs", "g");
  assert.equal(plan.inPlace, false);
  assert.deepEqual(plan.copies.map((c) => c.furnitureId), ["g0", "g1"]);
  const done = rebuildForFloor(item, b, "g", ["oak_stairs"], ["Oak stairs"], "Oak stairs")!;
  assert.equal(done.inPlace, false);
  assert.equal(done.item.name.en, "Oak stairs (2)");
  assert.notEqual(done.item.id, "oak_stairs");
  assert.equal(done.item.kit!.params.rise, 2.8);
  assert.deepEqual(done.moves.map((m) => [m.furnitureId, m.type]), [["g0", `pack:household.custom:${done.item.id}`], ["g1", `pack:household.custom:${done.item.id}`]]);
  // every copy on one floor height: in place
  assert.equal(followPlan(house(2.8, item, { g: [{}, {}] }), "oak_stairs", "g").inPlace, true);
});

test("a kit of several pieces (a kitchen, #597) takes nothing from the floor height: never flagged, never rebuilt", () => {
  const stair = stairItem(2.6);
  const b = house(2.8, stair, {});
  const piece: CustomItem = { ...stair, id: "my_kitchen_run1", kit: { id: "kitchen", params: { piece: "run1" } } } as CustomItem;
  assert.equal(kitHeightOff(b, "g", piece.kit), null);
  assert.equal(rebuildForFloor(piece, b, "g", [], [], "My kitchen"), null);
  // a stair item whose params say it is a saved piece is not rebuilt alone either
  const stairPiece = { ...stair, id: "oak_stairs_a", kit: { ...stair.kit!, params: { ...stair.kit!.params, piece: "a" } } } as CustomItem;
  assert.equal(rebuildForFloor(stairPiece, b, "g", [], [], "Oak stairs"), null);
});
