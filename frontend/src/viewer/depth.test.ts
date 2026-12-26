import test from "node:test";
import assert from "node:assert/strict";
import { NEAR_PLANE, nearPlane } from "./depth.ts";

/** The smallest step in depth `z` m away with a buffer of `bits` (the far plane hardly counts). */
const step = (z: number, near: number, bits: number) => (z * z) / (near * 2 ** bits);

test("a phone's camera, 74 m from the house, tells the lawn from the ground 2 cm under it (#852)", () => {
  assert.ok(step(74, nearPlane(74), 16) < 0.01, "even with the smallest buffer a phone has");
  assert.ok(step(74, NEAR_PLANE, 16) > 0.5, "as it was");
});

test("in a room nothing changes: what stands close to the camera stays whole", () => {
  for (const r of [0.5, 3, 8, 12]) assert.equal(nearPlane(r), NEAR_PLANE);
  // never more than a small part of the way to the house
  for (let r = 1; r < 300; r += 7) assert.ok(nearPlane(r) <= Math.max(NEAR_PLANE, r * 0.15));
});
