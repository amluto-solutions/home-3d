import { test } from "node:test";
import assert from "node:assert/strict";
import { rulesInOrder } from "./devices.ts";

test("a value added to the first device's rules counts before the devices below it (#948)", () => {
  const rule = (entity: string, state: string, attribute?: string) => ({ entity, state, attribute });
  const saved = [rule("a", "1"), rule("b", "1"), rule("a", "2"), rule("a", "x", "mode")];
  assert.deepEqual(rulesInOrder(saved).map((r) => r.entity + r.state), ["a1", "a2", "b1", "ax"]);
  assert.deepEqual(saved.map((r) => r.entity + r.state), ["a1", "b1", "a2", "ax"], "the plan's own list stays");
});
