// The preview of several packs (#724): nothing is installed before the button is pressed, each pack has its own result,
// and a failed one can be tried again. Driven in plain Node.

import assert from "node:assert/strict";
import { test } from "node:test";
import { undoUse, useHere } from "../pack-use.ts";
import { forgetPackIndex } from "../pack-index.ts";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const { PackAdder } = (await import("./pack-adder.ts")) as unknown as { PackAdder: new () => Record<string, any> };

const SHA = "a".repeat(40);
const flat = (v: unknown): string => {
  if (v == null || typeof v === "function" || typeof v === "symbol") return "";
  if (Array.isArray(v)) return v.map(flat).join("");
  const t = v as { strings?: readonly string[]; values?: unknown[] };
  if (typeof v === "object") return t.strings ? t.strings.map((s, i) => s + (i < t.values!.length ? flat(t.values![i]) : "")).join("") : "";
  return String(v);
};
const text = (el: Record<string, unknown>) => flat((el as { render(): unknown }).render()).replace(/\s+/g, " ");
const url = (id: string) => `https://github.com/acme/packs/tree/${SHA}/${id}`;

type Msg = { type: string; url?: string; packs?: { pack_id: string; items?: string[] }[] };
/** `fail` answers a call with an error (thrown for a preview, one result for an install). */
async function adder(ids: string[], fail: (type: string, id: string, n: number) => { code: string; message: string } | null = () => null, only = "", items: string[] = ["chair"]) {
  const calls: Msg[] = [];
  const events: string[] = [];
  const seen: Record<string, number> = {};
  const count = (key: string) => (seen[key] = (seen[key] ?? 0) + 1);
  const el = new PackAdder();
  el.dispatchEvent = (e: Event) => (events.push(e.type), true);
  el.hass = {
    language: "en",
    callWS: async (msg: Msg) => {
      calls.push(msg);
      if (msg.type === "home_3d/packs/preview_url") {
        const id = msg.url!.split("/").at(-1)!;
        const err = fail("preview", id, count(`p${id}`));
        if (err) throw err;
        return {
          pack: { id, name: `Pack ${id}`, publisher: "Acme", licence: "MIT", release: 1, items: items.length },
          origin: { url: msg.url, owner: "acme", repo: "packs", ref: SHA, folder: id, commit: SHA, default_branch: false },
          installed: null,
          changes: { added: items.map((item) => ({ id: item, name: { en: item.replace(/^./, (c) => c.toUpperCase()) } })), changed: [], removed: [], unchanged: 0 },
          warnings: id.endsWith("odd") ? ["foreign_commit"] : [],
          official: false,
          listed: false,
        };
      }
      return {
        results: msg.packs!.map(({ pack_id }) => {
          const error = fail("install", pack_id, count(`i${pack_id}`));
          return error ? { pack_id, ok: false, error } : { pack_id, ok: true, pack: { id: pack_id } };
        }),
      };
    },
  };
  el.link = `?${ids.map((id) => `add=acme/packs/${SHA}/${id}`).join("&")}${only}`;
  el.willUpdate();
  await settled();
  return { el, calls, events, installs: () => calls.filter((c) => c.type === "home_3d/packs/install_many") };
}
const settled = () => new Promise((r) => setTimeout(r, 20));
const states = (el: Record<string, any>) => el._rows.map((r: { state: string }) => r.state);

test("the preview names every pack and its place, and installs nothing", async () => {
  const { el, calls, installs } = await adder(["a.one", "a.odd"]);
  const out = text(el);
  assert.match(out, /Pack a\.one/);
  assert.match(out, /github\.com\/acme\/packs/);
  assert.match(out, /Not in the pack list/);
  assert.match(out, /not on the main branch of acme\/packs/);
  assert.match(out, /Add 1 pack/, "a pack with a warning is not ticked");
  assert.equal(installs().length, 0);
  assert.deepEqual(calls.map((c) => c.url), [url("a.one"), url("a.odd")]);
  el.disconnectedCallback();
});

const FOUR = ["chair", "lamp", "stool", "table"];

test("a link for one item adds that item, and says so (#777)", async () => {
  const { el, installs } = await adder(["a.one"], undefined, "&only=a.one:lamp", FOUR);
  assert.match(text(el), /Add 1 item/);
  await el.add();
  assert.deepEqual(installs()[0]!.packs!.map((p) => p.items), [["lamp"]]);
  assert.match(text(el), /1 item was added\./);
  el.disconnectedCallback();
});

test("an item the pack does not have is named, and the pack is not added instead (#777)", async () => {
  const { el } = await adder(["a.one"], undefined, "&only=a.one:sofa", FOUR);
  assert.match(text(el), /Not in this pack: sofa/);
  assert.deepEqual(el._rows.map((r: { ticked: boolean }) => r.ticked), [false]);
  el.disconnectedCallback();
});

test("items of a pack that the link does not hold: no other pack is ticked for it (#777)", async () => {
  const { el } = await adder(["a.one", "a.two"], undefined, "&only=a.one:lamp&only=a.typo:lamp", FOUR);
  assert.match(text(el), /The link asks for items of “a\.typo”/);
  assert.deepEqual(el._rows.map((r: { ticked: boolean }) => r.ticked), [true, false]);
  el.disconnectedCallback();
});

test("without a choice the pack is asked for as before (#777)", async () => {
  const { el, installs } = await adder(["a.one"], undefined, "", FOUR);
  assert.match(text(el), /Add 1 pack/);
  await el.add();
  assert.ok(!("items" in installs()[0]!.packs![0]!));
  el.disconnectedCallback();
});

test("the button waits a moment before it takes a press", async () => {
  const { el } = await adder(["a.one"]);
  assert.equal(el._armed, false);
  await new Promise((r) => setTimeout(r, 900));
  assert.equal(el._armed, true);
  el.disconnectedCallback();
  assert.equal(el._armed, false);
});

test("one failure stops no other pack, and Try again adds the one that failed", async () => {
  const { el, installs, events } = await adder(["a.one", "a.two"], (type, id, n) => (type === "install" && id === "a.two" && n === 1 ? { code: "fetch_failed", message: "timeout" } : null));
  await el.add();
  assert.deepEqual(states(el), ["added", "failed"]);
  assert.match(text(el), /1 pack was added\. 1 pack was not added\./);
  assert.match(text(el), /GitHub did not answer\. .*\(timeout\)/);
  await el.again(url("a.two"));
  assert.deepEqual(states(el), ["added", "added"]);
  assert.deepEqual(installs().map((c) => c.packs!.map((p) => p.pack_id)), [["a.one", "a.two"], ["a.two"]]);
  assert.deepEqual(events, ["packs-changed", "packs-changed"]);
  assert.match(text(el), /2 packs were added\./);
  el.disconnectedCallback();
});

test("a preview that failed is only looked at again: the editor never asked to add it", async () => {
  const { el, installs } = await adder(["a.one"], (type, _id, n) => (type === "preview" && n === 1 ? { code: "not_found", message: "x" } : null));
  assert.deepEqual(states(el), ["failed"]);
  await el.again(url("a.one"));
  assert.deepEqual(states(el), ["ready"]);
  assert.equal(installs().length, 0);
  el.disconnectedCallback();
});

test("once GitHub refuses, nothing more is asked", async () => {
  const { el, calls } = await adder(["a.one", "a.two", "a.three", "a.four"], () => ({ code: "rate_limited", message: "1790000000" }));
  assert.deepEqual(states(el), ["failed", "failed", "failed", "failed"]);
  assert.ok(calls.length <= 2, `${calls.length} calls`);
  assert.match(text(el), /GitHub asks us to wait until/);
  el.disconnectedCallback();
});

test("closing the preview during Try again installs nothing, and asks for no more previews (#744)", async () => {
  const { el, installs } = await adder(["a.one"], (type, _id, n) => (type === "install" && n === 1 ? { code: "fetch_failed", message: "x" } : null));
  await el.add();
  const { callWS } = el.hass;
  el.hass = { ...el.hass, callWS: async (m: Msg) => (await new Promise((r) => setTimeout(r, 10)), callWS(m)) };
  const again = el.again(url("a.one"));
  el.disconnectedCallback();
  await again;
  assert.equal(installs().length, 1);

  let asked = 0;
  const many = new PackAdder();
  many.hass = { language: "en", callWS: async () => (asked++, await new Promise((r) => setTimeout(r, 10)), Promise.reject({ code: "not_found", message: "x" })) };
  many.link = `?${Array.from({ length: 20 }, (_, i) => `add=acme/packs/${SHA}/a.p${i}`).join("&")}`;
  many.willUpdate();
  await settled();
  many.disconnectedCallback();
  const before = asked;
  await new Promise((r) => setTimeout(r, 60));
  assert.equal(asked, before);
});

test("a preview that comes back to the page goes on where it was cut off", async () => {
  const { el, installs } = await adder(["a.one", "a.two"]);
  const adding = el.add();
  el.disconnectedCallback();
  await adding;
  assert.deepEqual(states(el), ["adding", "adding"]);
  el.resume();
  await settled();
  assert.deepEqual(states(el), ["ready", "ready"]);
  assert.equal(installs().length, 1, "nothing is added a second time by itself");
  el.disconnectedCallback();
});

test("a link of many places shows its previews in steps; packs of the pack list cost nothing and come at once (#750)", async () => {
  const listed = (i: number) => i >= 12;
  const commit = (i: number) => i.toString(16).padStart(40, "0");
  const place = (i: number) => (listed(i) ? "amluto-solutions/home-3d-packs" : `acme${i}/packs`);
  const link = `?${Array.from({ length: 20 }, (_, i) => `add=${place(i)}/${commit(i)}/a.p${i}`).join("&")}`;
  const first = await adder([]);
  const { callWS } = first.el.hass;
  const asked: string[] = [];
  const el = new PackAdder();
  el.hass = {
    language: "en",
    callWS: async (m: Msg) => {
      if (m.type === "home_3d/packs/index") {
        const packs = Array.from({ length: 20 }, (_, i) => i).filter(listed);
        return { packs: packs.map((i) => ({ id: `a.p${i}`, source: "official", commit: commit(i), url: `https://github.com/${place(i)}/tree/${commit(i)}/a.p${i}` })) };
      }
      asked.push(m.url!);
      return callWS(m);
    },
  };
  el.link = link;
  forgetPackIndex();
  el.willUpdate();
  await settled();
  const waiting = () => states(el).filter((s: string) => s === "waiting").length;
  assert.equal(asked.length, 5 + 8);
  assert.equal(waiting(), 7);
  assert.match(text(el), /Show 5 more/);
  assert.doesNotMatch(text(el), /acme11/, "a pack comes with its step");
  await el.step();
  assert.equal(waiting(), 2);
  assert.match(text(el), /Show 2 more/);
  await el.step();
  assert.equal(waiting(), 0);
  assert.doesNotMatch(text(el), /Show \d+ more/);
  assert.equal(new Set(asked).size, 20);
  el.disconnectedCallback();
  forgetPackIndex();
});

test("a strange link is refused in words and nothing is fetched", async () => {
  const { el, calls } = await adder(["a.one", "../up"]);
  assert.match(text(el), /This link cannot be used/);
  assert.doesNotMatch(text(el), /a\.one/);
  assert.equal(calls.length, 0);
});

test("a lost connection fails every ticked pack, and none is shown as added", async () => {
  const { el, events } = await adder(["a.one", "a.two"]);
  const hass = el.hass;
  el.hass = { ...hass, callWS: async () => Promise.reject({ code: "connection_lost", message: "gone" }) };
  await el.add();
  assert.deepEqual(states(el), ["failed", "failed"]);
  assert.deepEqual(events, []);
  el.disconnectedCallback();
});

test("a style or a language that was added can be used at once, and Undo goes back (#837)", async () => {
  const kept = new Map<string, string>();
  (globalThis as Record<string, unknown>).localStorage = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) };
  const { setChosenLanguage } = await import("../i18n-core.ts");
  try {
    const { el, events } = await adder(["acme.look", "acme.words"]);
    const about = [{ kind: "style", styles: 1 }, { kind: "language", language: "sv", texts: 5 }];
    el._rows = el._rows.map((r: Record<string, any>, i: number) => ({ ...r, preview: { ...r.preview, pack: { ...r.preview.pack, ...about[i] }, ...(i ? {} : { styles: [{ id: "sunny", name: { en: "Sunny" }, base: "day" }] }) } }));
    assert.doesNotMatch(text(el), /Use it/);
    await el.add();
    assert.match(text(el), /Use it: Sunny.*Use it: Pack acme\.words/);
    await useHere(el as never, { kind: "style", id: "acme.look/sunny@day" });
    assert.equal(kept.get("home3d.theme"), "acme.look/sunny@day");
    assert.match(text(el), /✓ In use.*Undo: Sunny/);
    await undoUse(el as never);
    assert.equal(kept.has("home3d.theme"), false);
    await useHere(el as never, { kind: "language", id: "sv" });
    assert.equal(kept.get("home3d.language"), "sv");
    assert.equal(events.filter((e) => e === "view-change").length, 3);
  } finally {
    setChosenLanguage(null);
  }
});

test("a pack that is removed again further down the page is no longer Added, and can be added again (#857)", async () => {
  const { el, calls, installs } = await adder(["a.one", "a.two"]);
  const props = (keys: string[]) => new Map(keys.map((k) => [k, undefined]));
  el.packs = [];
  el.willUpdate(props(["packs"]));
  await el.add();
  assert.deepEqual(states(el), ["added", "added"]);
  // the page's packs come a moment later: that takes nothing back
  el.willUpdate(props(["packs"]));
  assert.deepEqual(states(el), ["added", "added"]);
  el.packs = [{ id: "a.one" }, { id: "a.two" }];
  el.willUpdate(props(["packs"]));
  const asked = calls.length;
  el.packs = [{ id: "a.two" }];
  el.willUpdate(props(["packs"]));
  await settled();
  assert.deepEqual(states(el), ["ready", "added"]);
  assert.equal(calls.length, asked + 1, "only the removed one is looked at again");
  await el.add();
  assert.deepEqual(installs().at(-1)!.packs!.map((p) => p.pack_id), ["a.one"]);
  el.disconnectedCallback();
});
