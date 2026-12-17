import assert from "node:assert/strict";
import { test } from "node:test";
import { importPackFolder, saveBuilding, storeImage } from "./api.ts";
import { checkBackup, inParts, restoreBackup } from "./backup-send.ts";
import type { Building } from "./model.ts";
import { checkFits, isConnectionLost, MAX_PLAN_BYTES, messageBytes, MESSAGE_ROOM } from "./ws-size.ts";
import type { HomeAssistant } from "./types.ts";

test("a message is measured as UTF-8 JSON, the way Home Assistant receives it (#375)", () => {
  assert.equal(messageBytes({ a: "é" }), '{"a":"é"}'.length + 1);
  assert.equal(messageBytes({ a: 'say "hi"\n' }), JSON.stringify({ a: 'say "hi"\n' }).length);
  assert.ok(MESSAGE_ROOM < 4 * 1024 * 1024);
  assert.throws(() => checkFits({ files: { "a.json": "é".repeat(MESSAGE_ROOM / 2) } }), { code: "too_large" });
  checkFits({ files: { "a.json": "u".repeat(MESSAGE_ROOM / 2) } });
});

test("items are split into parts that each fit, in order; one item alone too large is named (#375)", () => {
  const items = ["a", "b", "c", "d"].map((id) => ({ id, text: "x".repeat(40) }));
  const split = inParts(items, 130);
  assert.ok("parts" in split);
  assert.deepEqual(split.parts.map((p) => p.map((i) => i.id)), [["a", "b"], ["c", "d"]]);
  for (const part of split.parts) assert.ok(messageBytes(part) <= 130);
  const huge = inParts([items[0], { id: "z", text: "x".repeat(500) }], 130);
  assert.ok("tooLarge" in huge && huge.tooLarge.id === "z");
});

test("a pack folder too large for one message is refused before it is sent (#375)", async () => {
  const calls: unknown[] = [];
  const hass = { callWS: async (msg: unknown) => (calls.push(msg), {}) } as unknown as HomeAssistant;
  await assert.rejects(importPackFolder(hass, { "pack.json": "{}", "big.json": "é".repeat(2_200_000) }), { code: "too_large" });
  assert.deepEqual(calls, []);
  await importPackFolder(hass, { "pack.json": "{}" });
  assert.equal(calls.length, 1);
});

test("a dropped connection is told apart from a file that is no plan (#1213)", () => {
  assert.equal(isConnectionLost("Connection lost"), true);
  assert.equal(isConnectionLost("not_connected"), true);
  assert.equal(isConnectionLost("3"), true);
  assert.equal(isConnectionLost("invalid_format"), false);
});

/** A Home Assistant that keeps the parts of plans sent ahead, by token; every message must fit in one. */
function stagingHass() {
  const staged = new Map<string, string>();
  const calls: Record<string, unknown>[] = [];
  const callWS = async (msg: Record<string, unknown>) => {
    assert.ok(messageBytes(msg) <= MESSAGE_ROOM, `${String(msg.type)} has ${messageBytes(msg)} bytes`);
    if (msg.type !== "home_3d/building/stage") return calls.push(msg), { revision: 1 };
    const token = (msg.token as string | undefined) ?? `t${staged.size}`;
    // as it arrives: UTF-8, where half a character would be lost
    const part = new TextDecoder("utf-8", { fatal: true }).decode(new TextEncoder().encode(msg.part as string));
    staged.set(token, (staged.get(token) ?? "") + part);
    return { token };
  };
  return { hass: { callWS } as unknown as HomeAssistant, calls, plan: (token: unknown) => JSON.parse(staged.get(token as string)!) as Building, staged };
}
const planOf = (text: string) => ({ version: 1, floors: [], settings: { text } }) as unknown as Building;

test("a plan too large for one message is sent in parts and arrives whole, whatever characters it holds (#674)", async () => {
  for (const text of ["x".repeat(MESSAGE_ROOM), '"\\'.repeat(1_200_000), "é€".repeat(1_500_000), `a${"😀".repeat(1_300_000)}`]) {
    const { hass, calls, plan } = stagingHass();
    await saveBuilding(hass, planOf(text), { a: "b" }, "home_2", 7);
    const { staged, ...rest } = calls[0];
    assert.deepEqual(rest, { type: "home_3d/building/save", home_id: "home_2", recipe_bases: { a: "b" }, base_revision: 7 });
    assert.deepEqual(plan(staged), planOf(text));
  }
});

test("a small plan is still saved with one message (#674)", async () => {
  const { hass, calls, staged } = stagingHass();
  await saveBuilding(hass, planOf("x"));
  assert.deepEqual(calls, [{ type: "home_3d/building/save", building: planOf("x") }]);
  assert.equal(staged.size, 0);
});

test("a backup's large plan goes ahead in parts as well, for its check and its restore (#674)", async () => {
  const big = planOf("x".repeat(MESSAGE_ROOM));
  const { hass, calls, plan } = stagingHass();
  await checkBackup(hass, null, [], [], { homes: [{ id: "h1", name: "House", building: big }] });
  await restoreBackup(hass, big, undefined, undefined, undefined, "h1");
  assert.deepEqual(calls[0].homes, [{ id: "h1", name: "House", building: {} }]);
  assert.deepEqual(plan(calls[0].staged_plan), big);
  assert.equal(calls[1].building, undefined);
  assert.equal(calls[1].home_id, "h1");
  assert.deepEqual(plan(calls[1].staged_plan), big);
});

test("a plan over the limit and a picture too large for a message are refused before anything is sent (#674)", async () => {
  const { hass, calls, staged } = stagingHass();
  await assert.rejects(saveBuilding(hass, planOf("x".repeat(MAX_PLAN_BYTES))), { code: "too_large" });
  await assert.rejects(restoreBackup(hass, planOf("x".repeat(MAX_PLAN_BYTES))), { code: "backup_too_large" });
  await assert.rejects(storeImage(hass, "img_1", "x".repeat(MESSAGE_ROOM)), { code: "too_large" });
  assert.equal(calls.length + staged.size, 0);
});
