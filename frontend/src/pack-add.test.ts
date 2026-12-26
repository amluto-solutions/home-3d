// Adding several packs with one preview (#724) and the install link (#725): what a link may hold, which lines can be
// ticked, and what the button sends.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { canTick, hasWork, itemCount, itemsOnly, MAX_ADDED, parseAddLink, parseOnly, pick, requestOf, strayOnly, sameAs, setName, setsToAdd, stillAsked, tick, toAdd, withPreview, type AddRow, type WantedPack } from "./pack-add.ts";
import type { IndexPack, PackSet } from "./pack-index.ts";
import { addLinkAfterReload, dropAddLink, hasAddLink, takeAddLink, withoutAddLink } from "./pack-link.ts";
import type { PackPreview } from "./pack-updates.ts";
import type { FurniturePack } from "./packs.ts";

const SHA = "a".repeat(40);
const link = (...values: string[]) => `?${values.map((v) => `add=${encodeURIComponent(v)}`).join("&")}`;

test("a link names packs by account, repository, commit and folder; the host is fixed here", () => {
  assert.deepEqual(parseAddLink(`?add=amluto-solutions/home-3d-packs/${SHA}/amluto.games&add=acme/packs/${SHA}/lists/chairs`), [
    { url: `https://github.com/amluto-solutions/home-3d-packs/tree/${SHA}/amluto.games`, name: "amluto.games" },
    { url: `https://github.com/acme/packs/tree/${SHA}/lists/chairs`, name: "chairs" },
  ]);
  // a pack at the top of its repository, and the same pack twice
  assert.deepEqual(parseAddLink(link(`acme/chairs/${SHA}`, `acme/chairs/${SHA}`)), [{ url: `https://github.com/acme/chairs/tree/${SHA}`, name: "chairs" }]);
});

// tests/pack_vectors/links.json: the packs website, which makes the links, tests with the same file
const vectors = JSON.parse(readFileSync(new URL("../../tests/pack_vectors/links.json", import.meta.url), "utf8")) as {
  good: { add: string[]; urls: string[] }[];
  bad: string[];
  only_good: { only: string[]; items: Record<string, string[]> }[];
  only_bad: string[][];
};

test("the links the packs website makes are taken", () => {
  for (const { add, urls } of vectors.good) assert.deepEqual((parseAddLink(link(...add)) as WantedPack[]).map((p) => p.url), urls);
});

test("one strange value refuses the whole link", () => {
  const good = `acme/packs/${SHA}/chairs`;
  for (const value of vectors.bad) {
    assert.equal(parseAddLink(link(good, value)), "bad", JSON.stringify(value));
  }
  assert.equal(parseAddLink("?add"), "bad");
  // cut off or broken percent encoding is a strange value too
  for (const search of [`?add=acme%2`, `?add=${good}%`, `?add=${good}&add=%ff%fe`, `?add=${good}&add[]=${good}&add=x`]) assert.equal(parseAddLink(search), "bad", search);
});

const THREE = link(...["a", "b", "c"].map((f) => `acme/packs/${SHA}/${f}`));
const withOnly = (...values: string[]) => `${THREE}${values.map((v) => `&only=${encodeURIComponent(v)}`).join("")}`;

test("a link can name some items of a pack (#777)", () => {
  for (const { only, items } of vectors.only_good) {
    assert.deepEqual(Object.fromEntries(parseOnly(withOnly(...only)) as Map<string, string[]>), items);
    assert.equal((parseAddLink(withOnly(...only)) as WantedPack[]).length, 3);
  }
  // the packs are read as without it
  assert.deepEqual(parseAddLink(withOnly("acme.chairs:a")), parseAddLink(THREE));
  assert.equal((parseOnly(THREE) as Map<string, string[]>).size, 0);
});

test("one strange item refuses the whole link (#777)", () => {
  for (const only of vectors.only_bad) assert.equal(parseAddLink(withOnly(...only)), "bad", JSON.stringify(only));
  assert.equal(parseAddLink(`${THREE}&only`), "bad");
  // more packs with items than packs
  assert.equal(parseAddLink(withOnly("a.a:x", "a.b:x", "a.c:x", "a.d:x")), "bad");
  assert.equal(parseAddLink(withOnly(`a.a:${Array.from({ length: 900 }, (_, i) => `item_${i}`).join(",")}`)), "many", "not endless");
});

test("a link names at most twenty packs and is not endless", () => {
  const packs = (n: number) => link(...Array.from({ length: n }, (_, i) => `acme/packs/${SHA}/p${i}`));
  assert.equal((parseAddLink(packs(MAX_ADDED)) as WantedPack[]).length, MAX_ADDED);
  assert.equal(parseAddLink(packs(MAX_ADDED + 1)), "many");
  assert.equal(parseAddLink(packs(1000)), "many");
  assert.equal(parseAddLink(link("x".repeat(9000))), "many");
});

test("the link leaves the address, the rest of it stays as it was", () => {
  assert.equal(hasAddLink("?view=2d"), false);
  assert.equal(hasAddLink("?view=2d&add"), true);
  assert.equal(withoutAddLink(`?view=2d&add=a/b/${SHA}&room=k%C3%BCche&%61dd=x`), "?view=2d&room=k%C3%BCche");
  assert.equal(withoutAddLink("?add=x&add=y"), "");
  assert.equal(withoutAddLink("?add=x&only=a.b:c,d&view=2d&onl%79=a.c:d"), "?view=2d");
});

function preview(id: string, extra: Partial<PackPreview> = {}, pack: Partial<PackPreview["pack"]> = {}): PackPreview {
  return {
    pack: { id, name: `Pack ${id}`, publisher: "Acme", licence: "MIT", release: 2, items: 1, ...pack },
    origin: { url: `https://github.com/acme/packs/tree/${SHA}/${id}`, owner: "acme", repo: "packs", ref: SHA, folder: id, commit: SHA, default_branch: false },
    installed: null,
    changes: { added: [{ id: "chair", name: { en: "Chair" } }], changed: [], removed: [], unchanged: 0 },
    warnings: [],
    official: false,
    listed: false,
    ...extra,
  };
}
const row = (id: string, url = id): AddRow => ({ url, name: id, state: "loading", ticked: false });

test("a pack is ticked unless there is something to decide first", () => {
  assert.equal(withPreview(row("a.b"), preview("a.b")).ticked, true);
  assert.equal(withPreview(row("a.b"), preview("a.b")).name, "Pack a.b");

  const warned = withPreview(row("a.b"), preview("a.b", { warnings: ["foreign_commit"] }));
  assert.deepEqual([warned.ticked, canTick(warned)], [false, true]);
  // the tick is the answer to the warnings shown next to it
  const [ticked] = tick([warned], "a.b", true);
  assert.deepEqual(requestOf(ticked!), { url: "a.b", commit: SHA, pack_id: "a.b", confirmed: ["foreign_commit"] });

  const here = { release: 2, publisher: "Acme", bundled: true, pinned: false, commit: null };
  const same = withPreview(row("a.b"), preview("a.b", { installed: here, changes: { added: [], changed: [], removed: [], unchanged: 1 } }));
  assert.deepEqual([same.ticked, canTick(same)], [false, false]);

  const language = { kind: "language", language: "ja", texts: 3 } as const;
  // a language pack of anybody, and a style pack, are added with the others in one go (#785); they come whole
  for (const kind of [language, { kind: "style", styles: 3 } as const]) {
    const added = withPreview(row("a.b"), preview("a.b", {}, kind));
    assert.deepEqual([added.ticked, canTick(added), added.picks], [true, true, undefined]);
  }
});

const names = (...ids: string[]) => ids.map((id) => ({ id, name: { en: id } }));
const changes = (added: string[], more: Partial<PackPreview["changes"]> = {}) => ({ added: names(...added), changed: [], removed: [], unchanged: 0, ...more });
const three = (extra: Partial<PackPreview> = {}) => preview("a.b", { changes: changes(["x", "y", "z"]), ...extra }, { items: 3 });
const part = (items: string[], release = 2) => ({ release, publisher: "Acme", bundled: false, pinned: false, commit: SHA, items, whole: false });
const sent = (r: AddRow) => requestOf(r).items;

test("without a word about items the whole pack is added; unticking some leaves the rest (#777)", () => {
  const whole = withPreview(row("a.b"), three());
  assert.deepEqual([whole.ticked, whole.picks?.size, sent(whole), itemsOnly(whole)], [true, 3, undefined, undefined]);
  const [two] = pick([whole], "a.b", new Set(["x", "z"]));
  assert.deepEqual([two!.ticked, sent(two!), itemsOnly(two!)], [true, ["x", "z"], 2]);
  // nothing ticked is nothing to add; a tick on the pack then is the whole pack again
  const [none] = pick([two!], "a.b", new Set());
  assert.deepEqual([none!.ticked, canTick(none!), toAdd([none!]).length], [false, true, 0]);
  assert.equal(sent(tick([none!], "a.b", true)[0]!), undefined);
  assert.equal(withPreview(row("a.b"), preview("a.b")).picks, undefined, "a pack of one item leaves no choice");
});

test("the items a link names are ticked and nothing else; one the pack does not have is said (#777)", () => {
  const one = withPreview(row("a.b"), three(), ["y"]);
  assert.deepEqual([one.ticked, sent(one), one.unknown], [true, ["y"], undefined]);
  const mixed = withPreview(row("a.b"), three(), ["y", "gone"]);
  assert.deepEqual([mixed.ticked, sent(mixed), mixed.unknown], [true, ["y"], ["gone"]]);
  // never something else instead, not even a pack of one item
  for (const p of [three(), preview("a.b")]) {
    const gone = withPreview(row("a.b"), p, ["gone"]);
    assert.deepEqual([gone.ticked, gone.unknown], [false, ["gone"]]);
  }
  // looked at again: what the editor had ticked
  assert.deepEqual(sent(withPreview({ ...one, picks: new Set(["x"]) }, three(), ["y"])), ["x"]);
});

test("more items join a pack that is here in part; a whole one has no choice (#777)", () => {
  const here = withPreview(row("a.b"), three({ installed: part(["x"]), changes: changes(["y", "z"], { unchanged: 1 }) }), ["x"]);
  assert.deepEqual([here.ticked, hasWork(here), here.unknown], [false, false, undefined], "it is here already");
  const [more] = pick([here], "a.b", new Set(["z"]));
  assert.deepEqual([more!.ticked, sent(more!)], [true, ["z"]]);
  // a newer release with no new item is an update of the ones that are here
  const update = withPreview(row("a.b"), three({ installed: part(["x"], 1), changes: changes(["y", "z"], { changed: names("x") }) }), ["x"]);
  assert.deepEqual([update.ticked, sent(update), itemsOnly(update)], [true, [], undefined]);
  // even when every other item has left the pack
  assert.deepEqual(sent(withPreview(row("a.b"), three({ installed: part(["x"], 1), changes: changes([], { changed: names("x") }) }))), []);
  const whole = withPreview(row("a.b"), three({ installed: { ...part(["x", "y", "z"]), whole: true }, changes: changes([], { unchanged: 3 }) }), ["x", "gone"]);
  assert.deepEqual([whole.picks, whole.ticked, whole.unknown], [undefined, false, ["gone"]]);
});

test("a link that names items of a pack it does not hold is noticed when all previews are there (#777)", () => {
  const only = new Map([["a.b", ["x"]], ["a.typo", ["x"]]]);
  const rows = [withPreview(row("a.b"), three(), ["x"]), row("a.c")];
  assert.deepEqual(strayOnly(rows, only), [], "one is still on its way");
  assert.deepEqual(strayOnly([rows[0]!, withPreview(row("a.c"), preview("a.c"))], only), ["a.typo"]);
});

test("the button counts items only when nothing but items is added (#777)", () => {
  assert.deepEqual([itemCount([1, 2]), itemCount([1, undefined]), itemCount([])], [3, undefined, undefined]);
});

test("of two lines with the same pack only one can be ticked", () => {
  const rows = [withPreview(row("a.b", "one"), preview("a.b")), { ...withPreview(row("a.b", "two"), preview("a.b")), ticked: false }];
  assert.equal(sameAs(rows, rows[1]!), rows[0]);
  const next = tick(rows, "two", true);
  assert.deepEqual(next.map((r) => r.ticked), [false, true]);
  assert.deepEqual(toAdd(next).map((r) => r.url), ["two"]);
  assert.deepEqual(tick(rows, "nowhere", true).map((r) => r.ticked), [true, false]);
});

test("Try again adds at once only what the editor had asked for", () => {
  const asked: AddRow = { ...row("a.b"), asked: { commit: SHA, warnings: ["pinned"] } };
  assert.equal(stillAsked(asked, preview("a.b", { warnings: ["pinned"] })), true);
  assert.equal(stillAsked(asked, preview("a.b", { warnings: ["pinned", "other_author"] })), false);
  assert.equal(stillAsked(asked, { ...preview("a.b"), origin: { ...preview("a.b").origin, commit: "b".repeat(40) } }), false);
  assert.equal(stillAsked(row("a.b"), preview("a.b")), false);
});

test("the list's sets are offered while one of their packs is missing or older here", () => {
  const listed = (id: string) => ({ id, release: 2, url: `https://x/${id}`, name: id }) as unknown as IndexPack;
  const packs = ["a.one", "a.two", "a.three"].map(listed);
  const sets: PackSet[] = [
    { id: "both", name: { en: "Both", de: "Beide" }, packs: ["a.two", "a.one", "a.gone"] },
    { id: "third", name: { en: "Third" }, packs: ["a.three"] },
  ];
  const have = (id: string, release: number) => ({ id, name: id, publisher: "a", release, items: [] }) as unknown as FurniturePack;
  const shown = (installed: FurniturePack[]) => setsToAdd({ packs, sets }, installed).map((s) => s.set.id);
  assert.deepEqual(shown([]), ["both", "third"]);
  assert.deepEqual(shown([have("a.one", 2), have("a.two", 2), have("a.three", 1)]), ["third"]);
  assert.deepEqual(setsToAdd({ packs, sets }, [])[0]!.packs.map((p) => p.id), ["a.two", "a.one"]);
  assert.deepEqual(setsToAdd({ packs }, []), [], "an older backend sends none");
  assert.deepEqual([setName(sets[0]!, "de-AT"), setName(sets[1]!, "de"), setName(sets[0]!, "en")], ["Beide", "Third", "Both"]);
});

test("a link outlives the one reload that Home Assistant does by itself, and no other", (t) => {
  const kept = new Map<string, string>();
  let type = "navigate";
  let now = 1_000_000;
  const location = { search: `?view=2d&add=a/b/${SHA}`, pathname: "/home_3d", hash: "" };
  const replaced: string[] = [];
  const fake: Record<string, unknown> = {
    location,
    history: { state: null, replaceState: (_: unknown, __: string, url: string) => replaced.push(url) },
    sessionStorage: { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => kept.set(k, v), removeItem: (k: string) => kept.delete(k) },
    performance: { getEntriesByType: () => [{ type }] },
  };
  for (const [name, value] of Object.entries(fake)) {
    const old = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
    t.after(() => (old ? Object.defineProperty(globalThis, name, old) : delete (globalThis as Record<string, unknown>)[name]));
  }
  t.mock.method(Date, "now", () => now);
  const take = () => {
    location.search = `?view=2d&add=a/b/${SHA}`;
    const link = takeAddLink();
    location.search = "?view=2d";
    return link;
  };

  assert.equal(take(), `?view=2d&add=a/b/${SHA}`);
  assert.deepEqual(replaced, ["/home_3d?view=2d"], "it leaves the address at once");
  assert.equal(takeAddLink(), null);

  type = "reload";
  now += 5000;
  assert.equal(addLinkAfterReload(), `?view=2d&add=a/b/${SHA}`);
  assert.equal(addLinkAfterReload(), null, "once");

  take();
  dropAddLink();
  assert.equal(addLinkAfterReload(), null, "closed or added: a reload does not ask again");

  take();
  now += 121_000;
  assert.equal(addLinkAfterReload(), null, "too long ago");

  take();
  type = "navigate";
  assert.equal(addLinkAfterReload(), null, "opened anew, not reloaded");

  type = "reload";
  kept.set("home3d.add", "x <b>");
  assert.equal(addLinkAfterReload(), null, "something else in the storage");
});
