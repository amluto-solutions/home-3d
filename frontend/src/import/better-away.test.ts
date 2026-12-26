// #732: after the import of an AI's plan, the items that a pack that is not installed has a better match for.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { awayIndex, type NamedPack } from "../away-packs.ts";
import { retypePatch } from "../item-panel.ts";
import { betterAway, markBetter, takeBetter } from "./better-away.ts";
import { bundledLibrary, bundledPacks, SHIPPED } from "./test-library.ts";
import { emptyBuilding, type Furniture } from "../model.ts";

const names = JSON.parse(readFileSync(new URL("../../../custom_components/home_3d/pack_names.json", import.meta.url), "utf8")) as { packs: NamedPack[] };
const away = awayIndex(names.packs, "en", (k) => k);
const better = betterAway(bundledLibrary(bundledPacks().filter((p) => SHIPPED.includes(p.id))), away);

test("what no built-in pack has is found in the pack that has it", () => {
  for (const [find, pack] of [
    ["punching bag", "amluto.hobby"],
    ["christmas tree", "amluto.festive"],
    ["pool table", "amluto.games"],
    ["table saw", "amluto.workshop"],
    ["resin printer", "amluto.makers"],
  ] as const) {
    const found = better({ find });
    assert.equal(found?.pack, pack, `${find}: ${found?.type}`);
    assert.ok(found!.packName && found!.type.startsWith(`pack:${pack}:`));
  }
});

test("everyday things have a good match already, and a guess is no reason to add a pack", () => {
  for (const find of ["sofa", "grey corner sofa", "dining table", "wardrobe", "fridge", "office chair", "bed", "shower", "car", "tv", "rug", "bookcase", "washing machine", "blorf", "a thing for the wall", ""])
    assert.equal(better({ find }), null, find);
  assert.equal(better({}), null);
});

test("an item named by its type is looked up as it is", () => {
  const type = away.find((e) => e.pack === "amluto.hobby")!.type;
  assert.equal(better({ item: type })?.type, type);
  assert.equal(better({ item: "sofa", find: "punching bag" }), null, "the AI chose an item that is here");
  assert.equal(better({ item: "pack:gone.pack:thing" }), null);
});

test("the note travels with the item through its new ids and is taken off before the plan is stored", () => {
  const b = emptyBuilding();
  b.floors = [{ furniture: [{ id: "a", type: "sofa" }, { id: "b", type: "box" }] }] as unknown as typeof b.floors;
  const floor = b.floors[0]!;
  markBetter(floor.furniture[1]!, better({ find: "punching bag" }));
  markBetter(floor.furniture[0]!, null);
  const copy = structuredClone(b);
  copy.floors[0]!.furniture[1]!.id = "new";
  const taken = takeBetter(copy);
  assert.deepEqual(taken.map((i) => [i.id, i.pack]), [["new", "amluto.hobby"]]);
  assert.ok(!JSON.stringify(copy).includes("better"));
  assert.deepEqual(takeBetter(copy), []);
});

test("Use the better match keeps the place and turn of the item", () => {
  const f = { id: "a", type: "tall_cabinet", x: 1, z: 2, rotation: 90, w: 0.4, d: 0.4, h: 1.8 } as unknown as Furniture;
  const patch = retypePatch(f, "pack:amluto.hobby:punching_bag");
  assert.equal(patch.type, "pack:amluto.hobby:punching_bag");
  assert.ok(!("x" in patch) && !("rotation" in patch));
});
