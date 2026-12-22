// Adding several packs with one preview (#724) and the install link (#725): what a link may hold, which lines can be
// ticked, and what the button sends.

import assert from "node:assert/strict";
import { test } from "node:test";
import { canTick, MAX_ADDED, parseAddLink, requestOf, sameAs, setName, setsToAdd, stillAsked, tick, toAdd, withPreview, type AddRow, type WantedPack } from "./pack-add.ts";
import type { IndexPack, PackSet } from "./pack-index.ts";
import { hasAddLink, withoutAddLink } from "./pack-link.ts";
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

test("one strange value refuses the whole link", () => {
  const good = `acme/packs/${SHA}/chairs`;
  const bad = [
    "",
    "acme",
    "acme/packs",
    "acme/packs/main/chairs",
    `acme/packs/${SHA.slice(1)}/chairs`,
    `acme/packs/${SHA.toUpperCase()}/chairs`,
    `acme/packs/${SHA}/`,
    `acme/packs/${SHA}/../other`,
    `acme/packs/${SHA}/a//b`,
    `acme/packs/${SHA}/.git`,
    `acme/packs/${SHA}/chairs?x=1`,
    `acme/packs/${SHA}/chairs#x`,
    `acme/packs/${SHA}/a%2fb`,
    `acme/packs/${SHA}/a\\b`,
    `acme/packs/${SHA}/chairs\n`,
    `acme/packs/${SHA}/cha\u202eirs`,
    `аcme/packs/${SHA}/chairs`, // a Cyrillic a
    `acme/../${SHA}/chairs`,
    `acme/packs.git/${SHA}/chairs`,
    `https://evil.example/acme/packs/${SHA}/chairs`,
    `evil.example/packs/${SHA}/chairs`,
    `acme@evil/packs/${SHA}/chairs`,
    `javascript:alert(1)/packs/${SHA}/x`,
    `acme/packs/${SHA}/${"x/".repeat(6)}x`,
    `acme/packs/${SHA}/${"x".repeat(101)}`,
    `Acme/packs/${"b".repeat(40)}/chairs`, // the good pack at another commit
  ];
  for (const value of bad) assert.equal(parseAddLink(link(good, value)), "bad", JSON.stringify(value));
  assert.equal(parseAddLink("?add"), "bad");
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
  assert.equal(canTick(withPreview(row("a.b"), preview("a.b", {}, language))), false);
  assert.equal(canTick(withPreview(row("a.b"), preview("a.b", { official: true }, language))), true);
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
