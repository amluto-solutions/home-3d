import { test } from "node:test";
import assert from "node:assert/strict";
import { readRoofOpens, ROOF_OPENS, roofShows } from "./roof-opens.ts";

test("the whole house shows its roof, and it opens on the way in (#841)", () => {
  assert.equal(roofShows("normal", 1), 1);
  assert.equal(roofShows("normal", 0.6), 0);
  assert.ok(roofShows("normal", 0.8) > 0.4 && roofShows("normal", 0.8) < 0.8);
  assert.equal(roofShows("early", 1), 0);
  assert.equal(roofShows("early", 1.3), 1);
  assert.equal(roofShows("1", 0.1), 1);
});

test("each choice opens later than the one before it", () => {
  for (const far of [0.3, 0.5, 0.7, 0.9, 1.1]) {
    const all = ROOF_OPENS.map((o) => roofShows(o, far));
    assert.deepEqual([...all].sort((a, b) => a - b), all, String(far));
  }
});

test("what the old switch kept still counts", () => {
  assert.equal(readRoofOpens("1"), "1");
  assert.equal(readRoofOpens("0"), "normal");
  assert.equal(readRoofOpens(null), "normal");
  assert.equal(readRoofOpens("late"), "late");
});
