import assert from "node:assert/strict";
import { test } from "node:test";
import { FestiveRoof } from "./festive-roof.ts";

test("snow and fairy lights go before the roof does, and a roof that is open draws none of them", () => {
  const roof = new FestiveRoof();
  const inside = roof as unknown as { snowO: number; snowTarget: number; lightsO: number; mode: string; snowMat: { opacity: number }; snowObjs: { visible: boolean }[]; lightObjs: { visible: boolean }[] };
  Object.assign(inside, { snowO: 1, snowTarget: 1, lightsO: 1, mode: "warm", snowMat: { opacity: 1 }, snowObjs: [{ visible: true }], lightObjs: [{ visible: true, material: {} }] });
  const at = (r: number) => {
    roof.step(16, 0, 1, r, false, false);
    return { snow: inside.snowMat.opacity, drawn: inside.snowObjs[0].visible, lights: inside.lightObjs[0].visible };
  };
  assert.deepEqual(at(1), { snow: 0.85, drawn: true, lights: true }, "a whole roof: as ever");
  assert.ok(at(0.85).snow < 0.45, "a roof that fades: well before it");
  assert.deepEqual(at(0.6), { snow: 0, drawn: false, lights: false });
  assert.deepEqual(at(0), { snow: 0, drawn: false, lights: false });
});
