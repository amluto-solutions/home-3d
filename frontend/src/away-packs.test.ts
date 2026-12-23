// The library's search in packs that are not installed (#726): what is found, how it is grouped, and when it says nothing.

import assert from "node:assert/strict";
import { test } from "node:test";
import { awayIndex, searchAway, type NamedPack } from "./away-packs.ts";
import type { LibraryFilter } from "./library-index.ts";

const item = (id: string, en: string, extra: Record<string, unknown> = {}) => ({ id, name: { en }, group: "leisure", ...extra });
const packs = [
  { id: "amluto.games", name: "Games room", items: [item("guitar_game", "Rhythm game with a guitar"), item("darts", "Dartboard")] },
  {
    id: "amluto.hobby",
    name: "Hobby and fitness",
    items: [
      item("guitar_acoustic", "Guitar", { name: { en: "Guitar", de: "Gitarre" } }),
      item("guitar_stand_1", "Guitar stand, single", { family: "guitar_stand" }),
      item("guitar_stand_3", "Guitar stand, triple", { family: "guitar_stand" }),
      item("yoga_mat", "Yoga mat", { tags: ["exercise"] }),
    ],
  },
] as unknown as NamedPack[];
const filter = (query: string, extra: Partial<LibraryFilter> = {}): LibraryFilter => ({ query, room: null, electric: false, light: false, outdoor: false, live: false, pack: null, ...extra });
const index = (language = "en") => awayIndex(packs, language, (k) => k);
const none = new Set<string>();

test("a search names the packs that hold a match, the best match first", () => {
  const found = searchAway(index(), filter("guitar"), none);
  assert.equal(found.count, 3);
  assert.deepEqual(found.packs.map((p) => [p.id, p.name]), [["amluto.hobby", "Hobby and fitness"], ["amluto.games", "Games room"]]);
  assert.equal(found.packs[0].hits[0].name, "Guitar");
  // two sizes of one stand are one name
  assert.equal(found.packs[0].hits.length, 2);
});

test("a weak match names a pack only while nothing matches better, in the library too", () => {
  const streets = [
    { id: "a.street", name: "Hardscape", items: [item("lamp", "Street lamp"), item("bench", "Bench")] },
    { id: "a.plants", name: "Plants", items: [item("olive", "Olive tree"), item("fir", "Fir", { tags: ["tree"] })] },
  ] as unknown as NamedPack[];
  const entries = awayIndex(streets, "en", (k) => k);
  assert.deepEqual(searchAway(entries, filter("tree"), none).packs.map((p) => p.hits.map((h) => h.name)), [["Olive tree", "Fir"]]);
  const only = new Set(["a.plants"]);
  assert.deepEqual(searchAway(entries, filter("tree"), only).packs.map((p) => p.hits.map((h) => h.name)), [["Street lamp"]]);
  // the library has a tree of its own
  assert.equal(searchAway(entries, filter("tree"), only, entries.filter((e) => e.pack === "a.plants")).count, 0);
});

test("tags are searched, and the item's name in the user's language", () => {
  assert.deepEqual(searchAway(index(), filter("exercise"), none).packs.map((p) => p.hits.map((h) => h.name)), [["Yoga mat"]]);
  assert.deepEqual(searchAway(index("de"), filter("gitarre"), none).packs[0].hits[0].name, "Gitarre");
});

test("a pack that was installed since is not named again", () => {
  assert.deepEqual(searchAway(index(), filter("guitar"), new Set(["amluto.hobby"])).packs.map((p) => p.id), ["amluto.games"]);
  assert.equal(searchAway(index(), filter("guitar"), new Set(["amluto.hobby", "amluto.games"])).count, 0);
});

test("a hit has the ids of its sizes, and its pack how many items it has (#777)", () => {
  const [hobby] = searchAway(index(), filter("guitar"), none).packs;
  assert.deepEqual(hobby!.hits, [{ name: "Guitar", ids: ["guitar_acoustic"] }, { name: "Guitar stand, single", ids: ["guitar_stand_1", "guitar_stand_3"] }]);
  assert.deepEqual([hobby!.items, hobby!.partial], [4, false]);
});

test("of a pack that is here in part the items that were left out are found, until they are here (#777)", () => {
  const installed = new Set(["amluto.hobby"]);
  const search = (here: string[]) => searchAway(index(), filter("guitar"), installed, [], installed, new Set(here.map((id) => `pack:amluto.hobby:${id}`))).packs.find((p) => p.id === "amluto.hobby");
  assert.deepEqual([search([])?.partial, search([])?.items], [true, 4]);
  assert.deepEqual(search(["guitar_acoustic"])?.hits.map((h) => h.ids), [["guitar_stand_1", "guitar_stand_3"]]);
  assert.equal(search(["guitar_acoustic", "guitar_stand_1", "guitar_stand_3"]), undefined);
});

test("nothing without a search, for one or two letters, and while a chip narrows the library", () => {
  for (const f of [filter(""), filter("  "), filter("g"), filter("gu"), filter("zzzz"), ...(["electric", "light", "outdoor", "live"] as const).map((k) => filter("guitar", { [k]: true })), filter("guitar", { pack: "amluto.living" })])
    assert.deepEqual(searchAway(index(), f, none), { packs: [], count: 0 }, JSON.stringify(f));
  // the open room only sorts the library, so it does not hide them
  assert.equal(searchAway(index(), filter("guitar", { room: "bath" }), none).count, 3);
  assert.equal(searchAway(awayIndex([], "en", (k) => k), filter("guitar"), none).count, 0);
});
