// The Kits page (#595), driven as a user would in plain Node (no DOM): a new stair, a change, save, copy, delete.

import assert from "node:assert/strict";
import { test } from "node:test";
import { setAskHost, type AskRequest } from "../ask.ts";
import type { HomeAssistant } from "../types.ts";

(globalThis as Record<string, unknown>).__FP3D_VIEWER_HASH__ = "test";
await import("./all.ts");
const { KitEditor, showNoneYet } = await import("./kit-editor.ts");

const building = {
  floors: [
    { id: "g", name: "Ground", elevation: 0, height: 2.4, furniture: [{ type: "pack:household.custom:oak_stairs" }] },
    { id: "f", name: "First", elevation: 2.7, height: 2.4, furniture: [] },
  ],
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function page(items: unknown[] = [], more: object = {}): { el: any; calls: { type: string; item?: { id: string }; item_id?: string }[]; changed: number[] } {
  const calls: { type: string; item?: { id: string }; item_id?: string }[] = [];
  const changed: number[] = [];
  const hass = { language: "en", callWS: async (msg: { type: string; item?: { id: string } }) => (calls.push(msg), msg.item ? { item: msg.item } : {}) } as unknown as HomeAssistant;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const el = new KitEditor() as any;
  el.options = { hass, t: (k: string) => k, items, building, floorId: "g", changed: () => changed.push(1), ...more };
  el.start();
  return { el, calls, changed };
}

test("a new stair is measured for its floor and saved as a kit item", async () => {
  const { el, calls, changed } = page([], { kit: "stairs" });
  assert.equal(el._draft.kit.id, "stairs");
  assert.equal(el._draft.params.rise, 2.7, "floor to the next floor up");
  el.set("width", 1.0);
  assert.equal(el._dirty, true);
  await el.save();
  const saved = calls[0]!.item as unknown as { id: string; kit: { id: string; params: { width: number } }; hole: boolean; parts: unknown[] };
  assert.equal(calls[0]!.type, "home_3d/items/save");
  assert.equal(saved.id, "kit_stairs_new_name", "a free id from the name");
  assert.equal(saved.kit.id, "stairs");
  assert.equal(saved.kit.params.width, 1.0);
  assert.equal(saved.hole, true);
  assert.equal(el._dirty, false);
  assert.equal(changed.length, 1);
  // a copy is not saved until Save, under a new name
  el.duplicate();
  assert.equal(el._draft.savedId, null);
  assert.match(el._draft.name, /\(2\)$/);
});

test("changing the shape brings the shape's defaults; a spiral gets bars and no wall rail", () => {
  const { el } = page([], { kit: "stairs" });
  el.set("shape", "spiral");
  assert.equal(el._draft.params.infill, "bars");
  assert.equal(el._draft.params.wallRail, false);
  assert.ok(el.build(el._draft).build.parts.length > 10);
});

test("deleting a placed kit item asks first and says how often it is placed", async () => {
  const { el: maker, calls: made } = page([], { kit: "stairs" });
  maker._draft = { ...maker._draft, name: "Oak stairs" };
  await maker.save();
  const item = made[0]!.item!;
  const asked: AskRequest[] = [];
  const answers = [false, true];
  setAskHost({ ask: async (req) => (asked.push(req), { ok: answers.shift()!, value: "" }) });
  const { el, calls, changed } = page([item]);
  assert.equal(el._draft.savedId, "oak_stairs", "the first kit item opens");
  await el.deleteItem();
  assert.equal(calls.length, 0, "not deleted without a yes");
  await el.deleteItem();
  assert.deepEqual(calls.map((c) => [c.type, c.item_id]), [["home_3d/items/remove", "oak_stairs"]]);
  assert.equal(asked[0]!.text, "kit_delete_placed");
  assert.equal(asked[0]!.danger, true);
  assert.equal(el._items.length, 0);
  assert.equal(changed.length, 1);
});

test("a kitchen is saved as one item per run, listed once, placed along its walls and deleted whole (#597)", async () => {
  const placed: { type: string; rotation: number }[][] = [];
  const { el, calls } = page([], { kit: "kitchen", place: (p: { type: string; rotation: number }[]) => placed.push(p) });
  el.set("layout", "l");
  el.set("extra", "island");
  await el.save();
  const saved = calls.filter((c) => c.type === "home_3d/items/save").map((c) => c.item as unknown as { id: string; kit: { params: { piece: string } } });
  assert.deepEqual(saved.map((i) => i.kit.params.piece), ["a", "b", "island"]);
  const base = el._draft.savedId;
  assert.deepEqual(saved.map((i) => i.id), [`${base}_a`, `${base}_b`, `${base}_island`]);
  assert.equal(el.listed().length, 1, "the list shows the kitchen once");
  el.placePieces();
  assert.equal(placed[0]!.length, 3);
  assert.equal(placed[0]![0]!.type, `pack:household.custom:${base}_a`);
  // opened from one piece: the whole kitchen
  el.pick(el._items[2]);
  assert.equal(el._draft.savedId, base);
  // a single run now: the island's item goes, as nothing places it
  el.set("extra", "none");
  el.set("layout", "single");
  await el.save();
  assert.ok(calls.some((c) => c.type === "home_3d/items/remove" && c.item_id === `${base}_island`));
  // the workspace draws without a DOM
  assert.ok(el._draft.kit.workspace(el.workspaceApi(el._draft)));
});

test("a wardrobe round a corner is saved as two pieces and placed against its walls (#602)", async () => {
  const placed: { type: string }[][] = [];
  const { el, calls } = page([], { kit: "wardrobe", place: (p: { type: string }[]) => placed.push(p) });
  assert.equal(el._draft.kit.id, "wardrobe");
  el.set("corner", "right");
  el.set("returnLength", 1.2);
  await el.save();
  const saved = calls.filter((c) => c.type === "home_3d/items/save").map((c) => c.item as unknown as { id: string; kit: { params: { piece: string } } });
  assert.deepEqual(saved.map((i) => i.kit.params.piece), ["main", "return"]);
  el.placePieces();
  assert.equal(placed[0]!.length, 2);
  // a change of type brings its sizes and lays the bays out again
  el.set("type", "shelving");
  assert.equal(el._draft.params.doors, "none");
  assert.equal(el._draft.params.m, "");
  assert.ok(el._draft.kit.workspace(el.workspaceApi(el._draft)));
});

test("'nothing built yet' hides while a new unsaved kit is open", () => {
  assert.equal(showNoneYet(0, null), true);
  assert.equal(showNoneYet(0, { kit: {} }), false);
  assert.equal(showNoneYet(2, null), false);
  const { el } = page([], { kit: "stairs" });
  assert.equal(showNoneYet(el._items.length, el._draft), false);
});
