import assert from "node:assert/strict";
import { test } from "node:test";
import { translate, type I18nKey } from "../i18n.ts";
import "../i18n-register-late.ts";
import type { LibraryEntry } from "../library-index.ts";

const { FurnitureLibrary, withRecent } = await import("./library.ts");

const stool = { key: "stool", type: "stool", label: "Stool", kind: "seating", rooms: ["kitchen"], electric: false, light: false, outdoor: false, search: "stool", size: [0.4, 0.4, 0.6] } as unknown as LibraryEntry;

/** A library opened in a kitchen, with every filter switched on. */
function filtered() {
  const lib = new FurnitureLibrary() as unknown as Record<string, any>;
  lib.entries = [stool];
  lib.roomHint = "kitchen";
  lib.willUpdate(new Map([["roomHint", null], ["entries", null]]));
  lib._room = "bath";
  lib._electric = lib._light = lib._outdoor = true;
  lib._pack = "acme.mixed";
  lib._size = 0;
  lib._query = "stool";
  return lib;
}

test("Clear filters switches every chip off and shows all rooms, the typed words stay (#77)", () => {
  const lib = filtered();
  assert.deepEqual(lib.activeFilters, ["room", "pack", "electric", "light", "outdoor"]);
  lib.clearFilters();
  assert.deepEqual(lib.filter, { query: "stool", room: null, near: "kitchen", electric: false, light: false, outdoor: false, live: false, pack: null, size: null, space: null });
  assert.deepEqual(lib.activeFilters, []);
});

test("a card is placed; what is shown stays as it was, for the next one (#912)", () => {
  const lib = filtered();
  const added: unknown[] = [];
  lib.addEventListener("library-add", (e: Event) => added.push((e as CustomEvent).detail));
  const before = lib.filter;
  lib.pick(stool);
  assert.deepEqual(added, [{ type: "stool", mirror: false }]);
  assert.deepEqual(lib.filter, before);
  assert.deepEqual(lib._recent, ["stool"]);
});

const mk = (key: string, kind: string, label: string, size = [0.4, 0.4, 0.6]) => ({ ...stool, key, type: key, kind, label, rooms: [], search: label.toLowerCase(), size }) as unknown as LibraryEntry;
function grouped(store?: Map<string, string>) {
  if (store) (globalThis as any).localStorage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) };
  const lib = new FurnitureLibrary() as unknown as Record<string, any>;
  Object.assign(lib, { entries: [mk("couch", "sofa", "Couch", [2.2, 0.9, 0.8]), mk("chair", "seating", "Chair"), mk("vase", "vase", "Vase", [0.1, 0.1, 0.3]), mk("cot", "bed", "Cot", [1.2, 0.6, 1])], t: (k: string) => k });
  lib.cards = [];
  lib.card = (c: { key: string }) => (lib.cards.push(c.key), null);
  lib.shown = () => {
    lib.cards = [];
    // the cards are drawn as the grid asks for them
    const run = (v: any): void => {
      if (Array.isArray(v)) v.forEach(run);
      else if (v?.values) {
        if (typeof v.values[0]?.[Symbol.iterator] === "function" && typeof v.values[2] === "function") [...v.values[0]].forEach(v.values[2]);
        else v.values.forEach(run);
      }
    };
    run(lib.render());
    return lib.cards;
  };
  return lib;
}

test("the library opens with the group of the open room; one chosen by hand stays, also the next time (#912)", () => {
  const store = new Map<string, string>();
  try {
    const lib = grouped(store);
    assert.deepEqual(lib.shown(), ["couch"]);
    lib.roomHint = "bedroom";
    assert.deepEqual(lib.shown(), ["cot"]);
    lib.setGroup("deco");
    assert.deepEqual(lib.shown(), ["vase"], "the small kinds of decoration are one group");
    lib.roomHint = null;
    assert.equal(lib.group, "deco");
    assert.equal(grouped(store).group, "deco");
    store.set("home3d.lib.group", '"nonsense"');
    assert.equal(grouped(store).group, "sofa");
  } finally {
    delete (globalThis as any).localStorage;
  }
});

test("a search looks in every group, a group narrows it and a second press opens it again; it ends where it began (#912)", () => {
  const lib = grouped();
  lib.setGroup("bed");
  lib.setQuery("c");
  assert.equal(lib.group, null);
  assert.deepEqual([...lib.shown()].sort(), ["chair", "cot", "couch"]);
  lib.setGroup("seating");
  assert.deepEqual(lib.shown(), ["chair"]);
  lib.setGroup("seating");
  assert.equal(lib.group, null);
  lib.setQuery("");
  assert.deepEqual(lib.shown(), ["cot"]);
});

test("Fits the room, the size and the order say what shows (#912)", () => {
  const lib = grouped();
  lib.setQuery("c");
  lib.space = { spans: [[1.5, 1]], height: 2.4 };
  assert.deepEqual([...lib.shown()].sort(), ["chair", "cot"], "the couch is too long for this room");
  lib.setFits(false);
  lib._sort = "large";
  assert.deepEqual(lib.shown(), ["couch", "cot", "chair"]);
  lib._sort = "name";
  assert.deepEqual(lib.shown(), ["chair", "cot", "couch"]);
  lib._size = 0;
  assert.deepEqual(lib.shown(), ["chair"]);
});

test("a pack update draws its pictures again and queued items are asked for anew (#192)", () => {
  const lib = new FurnitureLibrary() as unknown as Record<string, any>;
  const v1 = { ...stool, packRelease: 1 } as LibraryEntry;
  const other = { ...stool, key: "bench", type: "bench", packRelease: 1 } as LibraryEntry;
  lib.entries = [v1, other];
  lib._thumbs = new Map([["stool|1", "data:stool"]]);
  // "bench" was queued but never drawn: it stays wanted unless the change resets it
  lib.wanted = new Set(["stool|1", "bench|1"]);
  lib.queue = [other];
  lib.thumb = async () => "data:x";
  // the pack is updated: release 2
  lib.entries = [{ ...v1, packRelease: 2 } as LibraryEntry, { ...other, packRelease: 1 } as LibraryEntry];
  lib.willUpdate(new Map([["entries", null]]));
  assert.equal(lib._thumbs.has("stool|1"), false, "the old release's picture is dropped");
  assert.equal(lib.wanted.has("bench|1"), false, "queued, never drawn: asked for again");
  assert.deepEqual(lib.queue, []);
  lib.want(lib.entries[1]);
  assert.equal(lib.queue.length + lib.drawing >= 1, true, "it can be queued again");
});

test("pictures of the unchanged items survive a change of the entries (#192)", () => {
  const lib = new FurnitureLibrary() as unknown as Record<string, any>;
  const e = { ...stool, packRelease: 3 } as LibraryEntry;
  lib.entries = [e];
  lib._thumbs = new Map([["stool|3", "data:stool"]]);
  lib.wanted = new Set(["stool|3"]);
  lib.willUpdate(new Map([["entries", null]]));
  assert.equal(lib._thumbs.get("stool|3"), "data:stool");
  assert.equal(lib.wanted.has("stool|3"), true);
});

test("favourites and recent items of a pack that is not installed are kept, not shown, and come back with it (#720)", () => {
  const store = new Map<string, string>([
    ["home3d.lib.fav", '["gone","stool"]'],
    ["home3d.lib.recent", '["gone","stool"]'],
  ]);
  (globalThis as any).localStorage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) };
  try {
    const bench = { ...stool, key: "bench", type: "bench", label: "Bench", search: "bench" } as LibraryEntry;
    const gone = { ...stool, key: "gone", type: "gone", label: "Gone", search: "gone" } as LibraryEntry;
    const lib = new FurnitureLibrary() as unknown as Record<string, any>;
    const shown: Record<string, string[]> = {};
    const load = (entries: LibraryEntry[]) => {
      lib.entries = entries;
      lib.willUpdate(new Map([["entries", null]]));
      for (const g of ["fav", "recent"]) {
        lib.setGroup(g);
        shown[g] = JSON.stringify(lib.render()).match(/"key":"[a-z]+"/g)?.map((k: string) => k.slice(7, -1)) ?? [];
      }
    };
    // no packs yet, then all but one
    load([]);
    load([stool, bench]);
    assert.ok(!shown.fav!.includes("gone") && shown.fav!.includes("stool"));
    assert.ok(!shown.recent!.includes("gone") && shown.recent!.includes("stool"));
    // a change saves the lists with what is not shown
    lib.toggleFav("bench");
    lib.pick(bench);
    assert.equal(store.get("home3d.lib.fav"), '["gone","stool","bench"]');
    assert.equal(store.get("home3d.lib.recent"), '["bench","gone","stool"]');
    // the pack is back
    load([stool, bench, gone]);
    assert.ok(shown.fav!.includes("gone") && shown.recent!.includes("gone"));
    clearTimeout(lib.warmTimer);
  } finally {
    delete (globalThis as any).localStorage;
  }
});

test("ten recently used items are shown whatever is kept next to them, and the list has an end (#720)", () => {
  const known = new Set(Array.from({ length: 20 }, (_, i) => `k${i}`));
  let list: string[] = Array.from({ length: 50 }, (_, i) => `away${i}`);
  for (const k of known) list = withRecent(k, list, known);
  assert.deepEqual(list.filter((k) => known.has(k)), Array.from({ length: 10 }, (_, i) => `k${19 - i}`));
  assert.equal(list.length, 40);
  assert.deepEqual(withRecent("k12", list, known).slice(0, 2), ["k12", "k19"]);
});

/** A library that asked Home Assistant for the names of what is not installed (#726). */
async function searched(query: string, admin: boolean, names: () => Promise<unknown>) {
  let asked = 0;
  const lib = new FurnitureLibrary() as unknown as Record<string, any>;
  const t = (key: string, vars?: Record<string, string | number>) => translate(undefined, key as I18nKey, vars);
  Object.assign(lib, { entries: [stool], admin, t, names: () => (asked++, names()), renderRoot: { querySelector: () => null } });
  lib.willUpdate(new Map([["entries", null]]));
  lib.updated(new Map());
  assert.equal(asked, 0, "asked before anybody searched");
  lib._query = query;
  lib.updated(new Map());
  lib.updated(new Map());
  await new Promise((r) => setTimeout(r));
  assert.equal(asked, 1, "one question for one search");
  return lib;
}
const text = (v: unknown): string => {
  if (Array.isArray(v)) return v.map(text).join("");
  const t = v as { strings?: readonly string[]; values?: unknown[] } | null;
  if (t && typeof t === "object") return t.strings ? t.strings.map((s, i) => s + (i < t.values!.length ? text(t.values![i]) : "")).join("") : "";
  return typeof v === "string" || typeof v === "number" ? String(v) : "";
};
const named = (id: string, en: string) => ({ id, name: { en }, group: "leisure" });
const hobby = async () => [{ id: "amluto.hobby", name: "Hobby and fitness", items: [named("guitar", "Guitar"), named("yoga_mat", "Yoga mat")] }];

test("a search also names items of packs that are not installed; one item can be added, or the pack (#726, #777)", async () => {
  const lib = await searched("guitar", true, hobby);
  const out = text(lib.render());
  for (const said of ["In packs you can add", "Hobby and fitness", "Guitar", "Add this item", "Add the pack (2 items)", "“guitar” is not in your packs"]) assert.ok(out.includes(said), said);
  assert.ok(out.indexOf("Add this item") < out.indexOf("Add the pack"));
  assert.match(lib.resultText, /^0 results\. In packs you can add: 1 result$/);
  const asked: unknown[] = [];
  lib.dispatchEvent = (e: CustomEvent) => (asked.push(e.detail), true);
  const [pack] = [{ id: "amluto.hobby", name: "", hits: [], items: 2, partial: false }];
  lib.addAway(pack, ["guitar"]);
  lib.addAway(pack);
  assert.deepEqual(asked, [
    { pack: "amluto.hobby", query: "guitar", partial: false, items: ["guitar"] },
    { pack: "amluto.hobby", query: "guitar", partial: false },
  ]);
});

test("only packs I have: nothing of other packs, kept on the device, and a way back where nothing is found", async () => {
  const store = new Map<string, string>();
  (globalThis as any).localStorage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) };
  const lib = await searched("guitar", true, hobby);
  lib.setOwn(true);
  const out = text(lib.render());
  assert.ok(!out.includes("Add this item") && !out.includes("In packs you can add"));
  for (const said of ["Packs you do not have are hidden.", "Show all packs", "Search the packs you have"]) assert.ok(out.includes(said), said);
  assert.equal((new FurnitureLibrary() as unknown as Record<string, any>)._own, true);
  lib.setOwn(false);
  assert.ok(text(lib.render()).includes("Add this item"));
  delete (globalThis as any).localStorage;
});

test("nothing anywhere: a link to the packs site's search, and one to ask for the item", async () => {
  const out = text((await searched("zeppelin & co", true, hobby)).render());
  assert.ok(out.includes("https://packs.home3d.amluto.com/items?q=zeppelin%20%26%20co"));
  assert.ok(out.includes("Ask for this item"));
});

test("a group says how many packs have more for it; a press shows their items over the cards", async () => {
  const lib = await searched("guitar", true, async () => [{ id: "amluto.hobby", name: "Hobby and fitness", items: [named("guitar", "Guitar"), { ...named("gym_stool", "Gym stool"), group: "seating" }] }]);
  lib._query = "";
  lib._group = "seating";
  const closed = text(lib.render());
  assert.match(closed, /More in free packs: \d packs/);
  assert.ok(!closed.includes("Gym stool"));
  lib._top = true;
  const open = text(lib.render());
  assert.ok(open.includes("Gym stool") && !open.includes("Guitar"));
  lib._own = true;
  assert.ok(!text(lib.render()).includes("More in free packs"));
});

test("the website's demo cannot add: each find is a link to its page", async () => {
  const out = text((await searched("guitar", true, async () => (await hobby()).map((p) => ({ ...p, see: true })))).render());
  assert.ok(out.includes("https://packs.home3d.amluto.com/items/amluto.hobby/guitar") && !out.includes("Add this item") && !out.includes("Add the pack"));
});

test("many hits of one pack show after a press (#777)", async () => {
  const lib = await searched("guitar", true, async () => [{ id: "a.b", name: "Guitars", items: Array.from({ length: 9 }, (_, i) => named(`g${i}`, `Guitar number ${i}`)) }]);
  const shown = () => text(lib.render()).match(/Add this item(?!:)/g)?.length;
  assert.equal(shown(), 4);
  assert.ok(text(lib.render()).includes("Show 5 more"));
  lib._awayAll = new Set(["a.b"]);
  assert.equal(shown(), 9);
});

test("what was left out of an installed pack is found; the names are asked for again when an item was taken out (#777)", async () => {
  let asked = 0;
  const lib = await searched("guitar", true, async () => (asked++, (await hobby()).map((p) => ({ ...p, partial: true }))));
  const have = (...ids: string[]) => {
    lib.entries = [stool, ...ids.map((id) => ({ ...stool, type: `pack:amluto.hobby:${id}`, key: id, pack: "amluto.hobby" }))];
    lib.willUpdate(new Map([["entries", null]]));
    lib.updated(new Map([["entries", null]]));
    return new Promise((r) => setTimeout(r));
  };
  await have("yoga_mat");
  assert.equal(asked, 2, "a pack came");
  assert.match(text(lib.render()), /Guitar[^]*Add this item/);
  await have("yoga_mat", "guitar");
  assert.equal(asked, 2);
  assert.ok(!text(lib.render()).includes("Add this item"), "it is in the library now");
  await have("yoga_mat");
  assert.equal(asked, 2, "its name is still known");
  assert.ok(text(lib.render()).includes("Add this item"));
  await have("guitar");
  assert.equal(asked, 3, "an item went that was in the library when the names came");
});

test("somebody who may not edit reads which pack has it, without a button (#726)", async () => {
  const out = text((await searched("guitar", false, hobby)).render());
  assert.ok(out.includes("Hobby and fitness") && out.includes("Guitar"));
  assert.ok(!out.includes("Add this item") && !out.includes("Add the pack"));
});

test("an older Home Assistant side without the names list: the search stays as it was (#726)", async () => {
  const out = text((await searched("guitar", true, async () => Promise.reject({ code: "unknown_command" }))).render());
  assert.ok(out.includes("No match for “guitar”") && !out.includes("In packs you can add"));
});

test("the library opens with the search Add pack was pressed in (#726)", () => {
  const lib = new FurnitureLibrary() as unknown as Record<string, any>;
  lib.entries = [stool];
  lib.start = { query: "stool", added: true };
  lib.willUpdate(new Map([["entries", null], ["start", null]]));
  assert.equal(lib.filter.query, "stool");
});
