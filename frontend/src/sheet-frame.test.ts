import assert from "node:assert/strict";
import { test } from "node:test";
import { growth, quietly } from "./sheet-frame.ts";

test("a sheet starts as the card it grows out of: over it, and as large as it (#833)", () => {
  const card = { left: 280, top: 400, width: 256, height: 130 };
  const sheet = { left: 0, top: 440, width: 750, height: 262 };
  const { translate, clipPath } = growth(card, sheet);
  const [x, y] = translate.split(" ").map((v) => parseInt(v));
  const [v, h] = clipPath.match(/\d+/g)!.map(Number);
  assert.deepEqual([sheet.left + x + h, sheet.top + y + v, sheet.width - 2 * h, sheet.height - 2 * v].map((n, i) => Math.abs(n - [280, 400, 256, 130][i]) <= 1), [true, true, true, true]);
  assert.match(growth(sheet, card).clipPath, /^inset\(0px 0px /, "a card larger than the sheet cuts nothing");
});

test("a sheet that closes by its X or a pull keeps a quick second tap from what comes up there (#836)", () => {
  let closed = 0;
  quietly(() => closed++);
  assert.equal(closed, 1);
  const { until } = (globalThis as unknown as { __home3dOutside: { until: number } }).__home3dOutside;
  assert.ok(until > performance.now());
});
