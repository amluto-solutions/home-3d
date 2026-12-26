import assert from "node:assert/strict";
import { test } from "node:test";
import { cardRests, cardWhen, readCardChoice } from "./card-rests.ts";

test("only what plays, prints, runs, charges or warns has a card (#799)", () => {
  assert.equal(cardRests({ media: { rests: true } }), true, "a TV that is off, a speaker that is paused");
  assert.equal(cardRests({ media: {} }), false);
  assert.equal(cardRests({ printer: { phase: "idle" } }), true);
  assert.equal(cardRests({ printer: { phase: "offline" } }), true);
  for (const phase of ["printing", "paused", "error", "finished"]) assert.equal(cardRests({ printer: { phase } }), false, phase);
  assert.equal(cardRests({ car: { charging: false, climateOn: null } }), true, "a parked car");
  assert.equal(cardRests({ car: { charging: true, climateOn: false } }), false);
  assert.equal(cardRests({ car: { charging: false, climateOn: true } }), false);
  assert.equal(cardRests({}), false, "the solar card, a bin that goes out");
});

test("a card that was chosen to show always does not rest (#842)", () => {
  assert.equal(cardRests({ always: true, media: { rests: true } }), false);
  assert.equal(cardRests({ always: true, printer: { phase: "offline" } }), false);
  assert.equal(cardRests({ always: true, car: { charging: false, climateOn: false } }), false);
});

test("closed goes before always; what the menu sends is read back", () => {
  assert.equal(cardWhen("a", new Set(["a"]), new Set(["a"])), "never");
  assert.equal(cardWhen("a", new Set(), new Set(["a"])), "always");
  assert.equal(cardWhen("a", new Set(), new Set()), null);
  assert.deepEqual(readCardChoice("always|card:main|main"), { key: "card:main|main", when: "always" });
  assert.deepEqual(readCardChoice("auto|x"), { key: "x", when: null });
});
