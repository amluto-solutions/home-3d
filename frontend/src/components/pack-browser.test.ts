// The Library's Browse tab (#336): the list, the quiet offline note, a pack's page with its pictures, and Install /
// Update / Remove through the install-by-URL path (#25) with the preview's commit (#189). Driven in plain Node.

import assert from "node:assert/strict";
import { test } from "node:test";
import { setAskHost } from "../ask.ts";
import { undoUse, useHere } from "../pack-use.ts";
import { forgetPackIndex, type IndexPack, type PackIndex } from "../pack-index.ts";
import type { FurniturePack, PackItem } from "../packs.ts";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const { PackBrowser } = (await import("./pack-browser.ts")) as unknown as { PackBrowser: new () => Record<string, any> };

const flat = (v: unknown): string => {
  if (v == null || typeof v === "function" || typeof v === "symbol") return "";
  if (Array.isArray(v)) return v.map(flat).join("");
  const t = v as { strings?: readonly string[]; values?: unknown[] };
  // repeat(): each entry's row
  if (typeof v === "object" && "_$litDirective$" in v && t.values?.length === 3) return flat((t.values[0] as unknown[]).map(t.values[2] as (e: unknown) => unknown));
  if (typeof v === "object") return t.strings ? t.strings.map((s, i) => s + (i < t.values!.length ? flat(t.values![i]) : "")).join("") : "";
  return String(v);
};

const chair: PackItem = { id: "cube_chair", name: { en: "Cube chair" }, size: [0.8, 0.8, 0.75], group: "seating", parts: [] } as unknown as PackItem;

function listed(id: string, extra: Partial<IndexPack> = {}): IndexPack {
  return {
    id,
    name: `Pack ${id}`,
    description: "Chairs for testing.",
    publisher: id.split(".")[0],
    licence: "MIT",
    release: 2,
    url: `https://github.com/someone/packs/tree/main/${id}`,
    source: "community",
    kind: "furniture",
    items: 8,
    categories: { seating: 8 },
    thumbnail: "cube_chair",
    previews: [chair],
    ...extra,
  };
}

const COMMIT = "c".repeat(40);
const LISTED = "d".repeat(40);
/** What Home Assistant answers for a pack that is added at once. */
let many = (id: string): Record<string, unknown> => ({ pack_id: id, ok: true, pack: { id } });

function fakeHass(index: PackIndex | null, calls: Record<string, unknown>[]) {
  return {
    language: "en",
    callWS: async (msg: Record<string, unknown>) => {
      calls.push(msg);
      if (msg.type === "home_3d/packs/index") return index ?? Promise.reject({ code: "offline", message: "no route" });
      if (msg.type === "home_3d/packs/preview_url")
        return {
          pack: { id: "acme.chairs", name: "Pack acme.chairs", publisher: "acme", licence: "MIT", release: 2, items: 8 },
          origin: { url: msg.url, owner: "someone", repo: "packs", ref: "main", folder: "acme.chairs", commit: COMMIT, default_branch: false },
          installed: null,
          changes: { added: [{ id: "cube_chair", name: { en: "Cube chair" } }], changed: [], removed: [], unchanged: 0 },
          warnings: [],
        };
      if (msg.type === "home_3d/packs/install_many") return { results: (msg.packs as { pack_id: string }[]).map((p) => many(p.pack_id)) };
      if (msg.type === "home_3d/packs/install_url") return { id: "acme.chairs", name: "Pack acme.chairs", publisher: "acme", licence: "MIT", items: 8, origin: {} };
      return {};
    },
  };
}

async function browser(index: PackIndex | null, packs: FurniturePack[] = []) {
  forgetPackIndex();
  const calls: Record<string, unknown>[] = [];
  const el = new PackBrowser();
  el.hass = fakeHass(index, calls);
  el.packs = packs;
  el.picture = async (item: PackItem) => `data:image/png;base64,${item.id}`;
  await el.load(false);
  return { el, calls };
}

const index = (...packs: IndexPack[]): PackIndex => ({ url: "https://raw.githubusercontent.com/x/y/main/index.json", fetched_at: 1, packs });

test("a row says the name, what the pack holds and what can be done; publisher, licence and release are on the pack's page", async () => {
  const { el } = await browser(index(listed("acme.chairs"), listed("bob.lamps", { source: "official" })), [{ id: "bob.lamps", name: "x", publisher: "bob", release: 1, items: [] }]);
  const out = flat(el.render());
  assert.match(out, /Pack acme\.chairs/);
  assert.match(out, /8 items · Community/);
  assert.match(out, />Add</);
  assert.match(out, />Update</);
  assert.doesNotMatch(out.slice(0, out.indexOf("pb-foot")), /MIT|· v2/);
  // the one with an update stands first
  assert.ok(out.indexOf("Pack bob.lamps") < out.indexOf("Pack acme.chairs"));
  el._open = "acme.chairs";
  assert.match(flat(el.render()), /8 items · v2 · MIT/);
  el._open = null;
  el._query = "lamps";
  assert.doesNotMatch(flat(el.render()), /Pack acme\.chairs/);
});

test("without internet the tab says so quietly and offers to try again", async () => {
  const { el } = await browser(null);
  const out = flat(el.render());
  assert.match(out, /No connection to GitHub/);
  assert.match(out, /Try again/);
});

test("a pack's page shows pictures of its items, drawn from the index's copies", async () => {
  const { el } = await browser(index(listed("acme.chairs")));
  el._open = "acme.chairs";
  flat(el.render());
  await new Promise((r) => setTimeout(r, 0));
  const out = flat(el.render());
  assert.match(out, /data:image\/png;base64,cube_chair/);
  assert.match(out, /Cube chair/);
  assert.match(out, /\+ 7 more items/);
  assert.match(out, />Add</);
});

test("Install previews the pack from GitHub, then installs exactly the previewed commit of the listed pack (#372)", async () => {
  const { el, calls } = await browser(index(listed("acme.chairs")));
  const events: string[] = [];
  el.dispatchEvent = (e: Event) => (events.push(e.type), true);
  el._open = "acme.chairs";
  await el.previewInstall(listed("acme.chairs"));
  assert.match(flat(el.render()), /Install “Pack acme\.chairs” v2\?/);
  await el.install(listed("acme.chairs"), COMMIT, 2);
  const url = "https://github.com/someone/packs/tree/main/acme.chairs";
  assert.deepEqual(calls.find((c) => c.type === "home_3d/packs/preview_url"), { type: "home_3d/packs/preview_url", url, pack_id: "acme.chairs" });
  const sent = calls.find((c) => c.type === "home_3d/packs/install_url");
  assert.deepEqual(sent, { type: "home_3d/packs/install_url", url, commit: COMMIT, pack_id: "acme.chairs" });
  assert.deepEqual(events, ["packs-changed"]);
  assert.match(flat(el.render()), /v2 is installed/);
});

test("an installed copy can be removed; a pack that ships with Home 3D cannot", async () => {
  const mine = await browser(index(listed("acme.chairs")), [{ id: "acme.chairs", name: "x", publisher: "acme", release: 2, items: [] }]);
  mine.el._open = "acme.chairs";
  assert.match(flat(mine.el.render()), /✓ Added[^]*Remove/);
  setAskHost({ ask: async () => ({ ok: true, value: "" }) });
  mine.el.dispatchEvent = () => true;
  await mine.el.removeEntry(listed("acme.chairs"));
  setAskHost(null);
  assert.ok(mine.calls.some((c) => c.type === "home_3d/packs/remove" && c.pack_id === "acme.chairs"));

  const bundled = await browser(index(listed("amluto.living")), [{ id: "amluto.living", name: "x", publisher: "t", release: 2, bundled: true, items: [] }]);
  bundled.el._open = "amluto.living";
  const out = flat(bundled.el.render());
  assert.doesNotMatch(out, /Remove/);
  assert.match(out, /Comes with Home 3D/);
});

test("the tab asks for the index once it has a hass (a lazy element gets its properties on its first update)", async () => {
  forgetPackIndex();
  const calls: Record<string, unknown>[] = [];
  const el = new PackBrowser();
  el.willUpdate();
  assert.equal(calls.length, 0);
  el.hass = fakeHass(index(listed("acme.chairs")), calls);
  el.willUpdate();
  el.willUpdate();
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(calls.filter((c) => c.type === "home_3d/packs/index").length, 1);
  assert.match(flat(el.render()), /Pack acme\.chairs/);
});

/** The Browse tab as "Add pack" in the library's search opens it (#726). */
async function wanted(list: PackIndex | null, want: string, wantItems: string[] | null = null) {
  forgetPackIndex();
  const calls: Record<string, unknown>[] = [];
  const el = new PackBrowser();
  Object.assign(el, { hass: fakeHass(list, calls), packs: [], want, wantItems, renderRoot: { querySelector: () => null } });
  // (never on a page, so it never updates by itself)
  Object.defineProperty(el, "updateComplete", { value: Promise.resolve(true) });
  await el.load(false);
  return { el, calls };
}

test("Add pack in the library's search opens that pack's preview (#726)", async () => {
  const { el, calls } = await wanted(index(listed("bob.lamps"), listed("acme.chairs")), "acme.chairs");
  assert.equal(el._open, "acme.chairs");
  assert.deepEqual(calls.map((c) => c.type), ["home_3d/packs/index", "home_3d/packs/preview_url"]);
  assert.equal(el.want, null);
});

test("Add this item opens the preview of that item alone (#777)", async () => {
  const { el, calls } = await wanted(index(listed("acme.chairs")), "acme.chairs", ["cube_chair"]);
  assert.deepEqual(el._set.wanted.map((w: { id: string; only: string[] }) => [w.id, w.only]), [["acme.chairs", ["cube_chair"]]]);
  assert.deepEqual(calls.map((c) => c.type), ["home_3d/packs/index"], "the preview itself is the adder's");
});

test("the ticked items are installed; a pack that is here in part says how much of it (#777)", async () => {
  const calls: Record<string, unknown>[] = [];
  const el = new PackBrowser();
  el.hass = fakeHass(index(listed("acme.chairs")), calls);
  el.dispatchEvent = () => true;
  forgetPackIndex();
  await el.load(false);
  const entry = listed("acme.chairs");
  el._open = entry.id;
  await el.previewInstall(entry);
  const named = ["a", "b", "c"].map((id) => ({ id, name: { en: id } }));
  el._preview = { ...el._preview, changes: { ...el._preview.changes, added: named } };
  el._picks = new Set(["b"]);
  await el.install(entry, COMMIT, 2);
  assert.deepEqual(calls.at(-1)!.items, ["b"]);
  el.packs = [{ id: "acme.chairs", name: "Pack", publisher: "acme", release: 2, total: 8, items: [chair] }];
  assert.match(flat(el.render()), /1 of 8 items/);
});

test("a pack that is not in the list says so; offline it opens after Try again (#726)", async () => {
  const gone = await wanted(index(listed("bob.lamps")), "acme.chairs");
  assert.equal(gone.el._open, null);
  assert.ok(gone.el._msg && !gone.el._msg.ok);
  const off = await wanted(null, "acme.chairs");
  assert.equal(off.el.want, "acme.chairs");
  off.el.hass = fakeHass(index(listed("acme.chairs")), off.calls);
  await off.el.load(true);
  assert.equal(off.el._open, "acme.chairs");
});

test("the packs that no longer come with Home 3D open in one preview, in the order asked for (#729)", async () => {
  const { el, calls } = await wanted(index(listed("acme.chairs"), listed("bob.lamps")), "");
  Object.assign(el, { wantPacks: ["bob.lamps", "gone.pack", "acme.chairs"], _set: null });
  await el.load(false);
  assert.deepEqual(el._set.wanted.map((w: { id: string }) => w.id), ["bob.lamps", "acme.chairs"]);
  // the editor writes the same list at each of its updates (Lit does for a list), and Home Assistant sends one with every
  // change of a state: the preview, its ticks and its result stay (#814)
  const shown = el._set;
  el.willUpdate(new Map([["wantPacks", null]]));
  await el.load(false);
  assert.equal(el._set, shown);
  el.closeSet();
  el.willUpdate(new Map([["wantPacks", null]]));
  await el.load(false);
  assert.equal(el._set, null, "closed is closed");
  // asked for again: a new list, a new preview
  el.wantPacks = ["bob.lamps"];
  await el.load(false);
  assert.deepEqual(el._set!.wanted.map((w: { id: string }) => w.id), ["bob.lamps"]);
  assert.ok(!calls.some((c) => c.type === "home_3d/packs/install_url"), "nothing is added before the person says so");
});

test("offline, the packs that left are no worry: the home works as before (#729)", async () => {
  const { el } = await wanted(null, "");
  assert.match(flat(el.render()), /No connection to GitHub/);
  el.wantPacks = ["bob.lamps"];
  const text = flat(el.render());
  assert.match(text, /Your home works as before/);
  assert.match(text, /Try again/);
});

/** A pack of ours, at the commit the list names. */
const ours = (id: string, extra: Partial<IndexPack> = {}) => listed(id, { source: "official", commit: LISTED, ...extra });
const here = (id: string, extra: Partial<FurniturePack> = {}): FurniturePack => ({ id, name: id, publisher: "amluto", release: 2, items: [], ...extra });
/** A browser that is not on a page: no focus to move, no updates by itself. */
async function still(list: PackIndex, packs: FurniturePack[] = []) {
  const { el, calls } = await browser(list, packs);
  Object.defineProperty(el, "updateComplete", { value: Promise.resolve(true) });
  Object.defineProperty(el, "renderRoot", { value: { querySelector: () => null, activeElement: null } });
  const events: string[] = [];
  el.dispatchEvent = (e: Event) => (events.push(e.type), true);
  return { el, calls, events };
}

test("Add brings a pack of ours at once, at the listed commit, and the row says so (#818)", async () => {
  const { el, calls, events } = await still(index(ours("amluto.makers"), ours("amluto.unifi")));
  el.willUpdate(new Map());
  const adding = el.add(ours("amluto.makers"));
  assert.match(flat(el.render()), /Being added …/);
  await adding;
  assert.deepEqual(calls.at(-1), { type: "home_3d/packs/install_many", packs: [{ url: ours("amluto.makers").url, commit: LISTED, pack_id: "amluto.makers", confirmed: [] }] });
  assert.deepEqual(events, ["packs-changed"]);
  assert.equal(el._open, null, "the list stays");
  assert.match(flat(el.render()), /✓ Added/);
  // the library follows: the row stays where it was
  el.packs = [here("amluto.makers")];
  el.willUpdate(new Map([["packs", []]]));
  const out = flat(el.render());
  assert.ok(out.indexOf("Pack amluto.makers") < out.indexOf("Pack amluto.unifi"));
});

test("Add shows somebody else's pack, one without a commit and every question first (#818)", async () => {
  for (const [entry, first] of [
    [listed("acme.chairs"), "home_3d/packs/preview_url"],
    [ours("acme.chairs", { commit: undefined }), "home_3d/packs/preview_url"],
    [ours("acme.chairs"), "home_3d/packs/install_many"],
  ] as const) {
    many = (id) => ({ pack_id: id, ok: false, error: { code: "other_author", message: "x" } });
    const { el, calls, events } = await still(index(entry));
    await el.add(entry);
    many = (id) => ({ pack_id: id, ok: true, pack: { id } });
    assert.deepEqual([...new Set(calls.slice(1).map((c) => c.type))], [...new Set([first, "home_3d/packs/preview_url"])]);
    assert.equal(el._open, "acme.chairs");
    assert.match(flat(el.render()), /Install “Pack acme\.chairs” v2\?/);
    assert.deepEqual(events, []);
  }
});

test("a pack that could not be added says why under its row, with Add still there (#818)", async () => {
  many = (id) => ({ pack_id: id, ok: false, error: { code: "offline", message: "no route" } });
  const { el, events } = await still(index(ours("amluto.makers")));
  await el.add(ours("amluto.makers"));
  many = (id) => ({ pack_id: id, ok: true, pack: { id } });
  const out = flat(el.render());
  assert.match(out, /role="alert"/);
  assert.match(out, />Add</);
  assert.deepEqual(events, []);
});

test("a new style can be used at once; of several one is chosen on the pack's page (#818)", async () => {
  const kept = new Map<string, string>();
  (globalThis as Record<string, unknown>).localStorage = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) };
  const style = (id: string) => ({ id, name: { en: id }, base: "day" }) as unknown as NonNullable<FurniturePack["styles"]>[number];
  const entry = (id: string, n: number) => ours(id, { kind: "style", items: 0, styles: n, categories: {}, previews: [] });
  const { el, events } = await still(index(entry("amluto.one", 1), entry("amluto.two", 2)), [here("amluto.one", { kind: "style", styles: [style("sunny")] }), here("amluto.two", { kind: "style", styles: [style("a"), style("b")] })]);
  assert.equal(flat(el.render()).match(/>Use it</g)!.length, 2);
  await useHere(el as never, { kind: "style", id: el.stylesHere(entry("amluto.one", 1))[0].id });
  assert.deepEqual(events, ["view-change"]);
  assert.match(kept.get("home3d.theme")!, /^amluto\.one\/sunny/);
  assert.match(flat(el.render()), /✓ In use.*Undo/);
  await undoUse(el as never);
  assert.equal(kept.has("home3d.theme"), false);
  assert.doesNotMatch(flat(el.render()), /In use|Undo/);
  await useHere(el as never, { kind: "style", id: el.stylesHere(entry("amluto.one", 1))[0].id });
  events.pop();
  events.pop();
  el._open = "amluto.two";
  assert.equal(flat(el.render()).match(/>Use it</g)!.length, 2);
});

test("Back goes from a pack to the list and then off the page; a preview somebody was sent to closes the page (#818)", async () => {
  const { el, events } = await still(index(ours("amluto.makers")));
  el.paged = true;
  el._open = "amluto.makers";
  el.updated();
  assert.equal(el.goBack(), true);
  el.updated();
  assert.equal(el._open, null);
  assert.equal(el.goBack(), false);
  assert.deepEqual(events, ["browse-inside", "browse-inside"]);
  el.wantPacks = ["amluto.makers"];
  await el.load(false);
  assert.ok(el._set);
  assert.equal(el.goBack(), true);
  assert.equal(events.at(-1), "browse-done");
});

test("an answer that is no pack list is said like a list that did not come (#818)", async () => {
  const { el } = await browser({} as PackIndex);
  assert.match(flat(el.render()), /didn't load/);
});

test("a list without styles or languages says so and shows what Home 3D has, a style with Use it (#832, #837)", async () => {
  const { el, calls } = await still(index(ours("amluto.workshop")));
  el.packs = [{ id: "amluto.lang-de", name: "Deutsch", publisher: "x", release: 1, bundled: true, kind: "language", language: "de", items: [] }];
  el.showKind("style");
  let out = flat(el.render());
  assert.match(out, /The pack list has no styles right now\./);
  for (const name of ["Neon", "Day", "Realistic", "High contrast"]) assert.match(out, new RegExp(name));
  assert.match(out, /Use it: Day/);
  assert.match(out, /Load the list again/);
  assert.doesNotMatch(out, /No packs match/);
  el.showKind("language");
  out = flat(el.render());
  assert.match(out, /The pack list has no languages right now\..*English.*Deutsch/s);
  el.showKind("furniture");
  el._query = "nothing like it";
  assert.match(flat(el.render()), /No packs match\./);
  assert.equal(calls.length, 1);
  assert.match(flat((await still(index())).el.render()), /The pack list is empty right now\./);
});

test("no list: the page says the cause and what helps (#837)", async () => {
  for (const [error, said] of [
    [{ code: "offline", message: "fetch_failed: the pack index: Cannot connect" }, /No connection to GitHub/],
    [{ code: "offline", message: "invalid_index: the pack index is not JSON" }, /can't read the pack list/],
    [{ code: "offline", message: "not_found: the pack index: not found on GitHub" }, /no pack list at its address/],
    [{ code: "rate_limited", message: String(Date.now() / 1000 + 600) }, /GitHub asks us to wait until/],
    [new Error("lost"), /didn't load/],
  ] as const) {
    const el = new PackBrowser();
    el.hass = { language: "en", callWS: () => Promise.reject(error) };
    forgetPackIndex();
    await el.load(false);
    const out = flat(el.render());
    assert.match(out, said);
    assert.match(out, /Try again/);
  }
});

test("a language that is here can be used at once, and Undo goes back (#837)", async () => {
  const kept = new Map<string, string>([["home3d.language", "nl"]]);
  (globalThis as Record<string, unknown>).localStorage = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) };
  const { setChosenLanguage } = await import("../i18n-core.ts");
  try {
    const entry = ours("amluto.lang-sv", { kind: "language", language: "sv", items: 0, texts: 5, categories: {}, previews: [] } as Partial<IndexPack>);
    const { el, events } = await still(index(entry), [here("amluto.lang-sv", { kind: "language", language: "sv" } as Partial<FurniturePack>)]);
    assert.match(flat(el.render()), /Use it: /);
    await useHere(el as never, { kind: "language", id: "sv" });
    assert.equal(kept.get("home3d.language"), "sv");
    assert.deepEqual(events, ["view-change"]);
    assert.match(flat(el.render()), /✓ In use.*Undo/);
    el._open = "amluto.lang-sv";
    assert.match(flat(el.render()), /✓ In use.*Undo/);
    await undoUse(el as never);
    assert.equal(kept.get("home3d.language"), "nl");
    assert.match(flat(el.render()), /Use it: /);
  } finally {
    setChosenLanguage(null);
  }
});
