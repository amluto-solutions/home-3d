import { test } from "node:test";
import assert from "node:assert/strict";
import { fanSpeed, fanSpeeds, speedPercent } from "./fan-speed.ts";

/** homeassistant/util/percentage.py: percentage_to_ranged_value((1, n), p), rounded up as the integrations do. */
const ha = (p: number, n: number) => Math.ceil((p * n) / 100);

test("every speed of every fan arrives as that very speed (#847)", () => {
  for (let n = 1; n <= 100; n++)
    for (let v = 1; v <= n; v++) {
      const p = speedPercent(v, n);
      assert.ok(Number.isInteger(p) && p >= 1 && p <= 100, `${v}/${n}: ${p}`);
      assert.equal(ha(p, n), v, `${v} of ${n}`);
      assert.equal(fanSpeed(p, n), v);
      assert.equal(fanSpeed((v * 100) / n, n), v);
    }
});

test("six speeds: the first is 16 %, never 17", () => {
  assert.equal(fanSpeeds(100 / 6), 6);
  assert.deepEqual([1, 2, 3, 4, 5, 6].map((v) => speedPercent(v, 6)), [16, 33, 50, 66, 83, 100]);
});

test("a fan that says nothing of its speeds, or is off", () => {
  assert.equal(fanSpeeds(undefined), 100);
  assert.equal(fanSpeeds(0), 100);
  assert.equal(fanSpeed(null, 6), 0);
  assert.equal(fanSpeed(0, 6), 0);
});
