import assert from "node:assert/strict";
import { test } from "node:test";

const store = new Map<string, string>();
(globalThis as Record<string, unknown>).localStorage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) };
const { CardSizes, nextSize, zoomKey } = await import("./card-state.ts");

test("a click takes the solar card round three sizes, every other card between two (#763)", () => {
  assert.deepEqual([0, 1, 2].map((s) => nextSize("main", s as 0)), [1, 2, 0]);
  assert.deepEqual([0, 1].map((s) => nextSize("media", s as 0)), [1, 0]);
});

test("a card's size is kept on this device, by its kind and what it hangs over (#763)", () => {
  const sizes = new CardSizes();
  const tv = zoomKey({ kind: "media", rule: "f:tv" });
  assert.equal(sizes.of("media", tv), 1);
  assert.equal(sizes.of("rack", "rack|f:r"), 0, "a rack's card can be long: small until it is asked for");
  sizes.set("media", tv, 0);
  sizes.set("main", "main|main", 2);
  const later = new CardSizes();
  assert.equal(later.of("media", tv), 0);
  assert.equal(later.of("main", "main|main"), 2);
  later.set("media", tv, 1);
  assert.deepEqual(JSON.parse(store.get("home3d.card_sizes")!), { "main|main": 2 }, "the usual size leaves no entry");
});

test("a broken entry, or a third size of a card that has two, gives the usual size", () => {
  store.set("home3d.card_sizes", "{nope");
  assert.equal(new CardSizes().of("main", "main|"), 1);
  store.set("home3d.card_sizes", JSON.stringify({ "device|x": 2, "main|": 7 }));
  assert.equal(new CardSizes().of("device", "device|x"), 1);
  assert.equal(new CardSizes().of("main", "main|"), 1);
});
