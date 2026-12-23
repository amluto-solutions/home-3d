// The list of a pack's items with tick boxes, and an installed pack's own choice (#777). Driven in plain Node.

import assert from "node:assert/strict";
import { test } from "node:test";
import { setAskHost } from "../ask.ts";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type El = Record<string, any>;
const { ItemTicks } = (await import("./item-ticks.ts")) as unknown as { ItemTicks: new () => El };
const { PackChoice } = (await import("./pack-choice.ts")) as unknown as { PackChoice: new () => El };

const flat = (v: unknown): string => {
  if (v == null || typeof v === "function" || typeof v === "symbol") return "";
  if (Array.isArray(v)) return v.map(flat).join("");
  const t = v as { strings?: readonly string[]; values?: unknown[] };
  if (typeof v === "object") return t.strings ? t.strings.map((s, i) => s + (i < t.values!.length ? flat(t.values![i]) : "")).join("") : "";
  return String(v);
};
const text = (el: El) => flat(el.render()).replace(/\s+/g, " ");
const item = (id: string, en: string, de = en) => ({ id, name: { en, de } });
const ITEMS = [item("lamp", "Street lamp", "Straßenlaterne"), item("bench", "Bench", "Bank"), item("arbour", "Arbour", "Laube")];

function ticks(picks: string[], more: El = {}) {
  const el = new ItemTicks();
  const said: string[][] = [];
  el.dispatchEvent = (e: CustomEvent<{ picks: Set<string> }>) => (said.push([...e.detail.picks]), true);
  Object.assign(el, { hass: { language: "de" }, items: ITEMS, picks: new Set(picks), ...more });
  return { el, said };
}

test("the folded list says what is ticked, in the language of the page", () => {
  assert.match(text(ticks(["lamp"], { fold: true }).el), /1 of 3 items: Straßenlaterne/);
  assert.doesNotMatch(text(ticks(["lamp", "bench", "arbour"], { fold: true }).el), /Bank/, "all of them need no names");
});

test("the search finds an item by its name here or in English, and Select all takes what it shows", () => {
  const { el, said } = ticks(["lamp"]);
  el._query = "BENCH";
  assert.deepEqual(el.shown().map((i: { id: string }) => i.id), ["bench"]);
  el._query = "strass";
  assert.equal(el.shown().length, 0);
  el._query = "laterne";
  assert.equal(el.shown().length, 1);
  el.set(["bench", "arbour"], true);
  el.set(["lamp"], false);
  assert.deepEqual(said, [["lamp", "bench", "arbour"], ["bench", "arbour"]]);
});

const part = { id: "acme.garden", name: "Garden", publisher: "Acme", items: [ITEMS[0]], total: 3 };

async function choice(pack: El, fail: (msg: El) => { code: string; message: string } | null = () => null) {
  const calls: El[] = [];
  const events: string[] = [];
  const el = new PackChoice();
  el.dispatchEvent = (e: Event) => (events.push(e.type), true);
  el.pack = pack;
  Object.defineProperty(el, "updateComplete", { value: Promise.resolve(true) });
  el.hass = {
    language: "en",
    callWS: async (msg: El) => {
      calls.push(msg);
      const err = fail(msg);
      if (err) throw err;
      return msg.type === "home_3d/packs/names" ? { packs: [{ items: ITEMS, ...(pack.total ? { chosen: ["lamp"] } : {}) }] } : {};
    },
  };
  return { el, calls, events, chosen: () => calls.filter((c) => c.type === "home_3d/packs/choose") };
}

test("a pack that is here in part offers the rest; a whole one only the list", async () => {
  const { el, chosen, events } = await choice(part);
  assert.match(text(el), /Add all[^]*Choose items/);
  await el.change({ all: true });
  assert.deepEqual(chosen(), [{ type: "home_3d/packs/choose", pack_id: "acme.garden", all: true }]);
  assert.deepEqual(events, ["packs-changed"]);
  assert.doesNotMatch(text((await choice({ ...part, total: undefined })).el), /Add all/);
});

test("only what changed is sent; nothing for no change", async () => {
  const { el, chosen, events } = await choice(part);
  await el.open();
  assert.match(text(el), /1 of 3 items/);
  await el.save();
  assert.deepEqual([chosen().length, el._items], [0, null]);
  await el.open();
  el._picks = new Set(["bench"]);
  await el.save();
  assert.deepEqual(chosen()[0], { type: "home_3d/packs/choose", pack_id: "acme.garden", add: ["bench"], remove: ["lamp"] });
  assert.deepEqual(events, ["packs-changed"]);
});

test("the last item out is the pack's Remove, with its own question", async () => {
  const { el, chosen, events } = await choice(part);
  await el.open();
  el._picks = new Set();
  await el.save();
  assert.deepEqual([chosen().length, events], [0, ["pack-remove"]]);
});

test("a placed item is taken out only after the question", async () => {
  for (const ok of [false, true]) {
    const asked: string[] = [];
    setAskHost({ ask: async (req) => (asked.push(req.text), { ok, value: "" }) });
    const { el, chosen, events } = await choice(part, (m) => (m.remove && !m.confirm ? { code: "removes_placed", message: "lamp" } : null));
    await el.open();
    el._picks = new Set(["bench"]);
    await el.save();
    assert.match(asked[0]!, /Street lamp/);
    assert.equal(chosen().length, ok ? 2 : 1);
    assert.equal(chosen().at(-1)!.confirm, ok ? true : undefined);
    assert.deepEqual(events, ok ? ["packs-changed"] : []);
    assert.equal(el._items === null, ok, "after No the list stays as it was");
  }
});

test("a refusal is shown in words", async () => {
  const { el, events } = await choice(part, (m) => (m.type.endsWith("choose") ? { code: "unknown_items", message: "bench" } : null));
  await el.change({ all: true });
  assert.match(text(el), /does not have these items: bench/);
  assert.deepEqual(events, []);
});
