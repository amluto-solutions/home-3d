// `find` in the import format (#694): an AI's words become a library item of about the right size.
import assert from "node:assert/strict";
import { test } from "node:test";
import { findEntry, finder, isRound, queries } from "./find-item.ts";
import { bundledLibrary } from "./test-library.ts";

const entries = bundledLibrary();
const name = (find: string, w?: number, d?: number) => findEntry(entries, find, w, d)?.label ?? null;

test("common descriptions find the thing, not something tagged with one of its words", () => {
  const want: [string, RegExp, number?, number?][] = [
    ["grey corner sofa", /corner sofa/i, 2.5, 2.2],
    ["three-seat sofa", /sofa/i, 2.1, 0.9],
    ["65 inch TV on the wall", /^TV/i],
    ["white double bed with drawers", /bed/i, 1.4, 2],
    ["tall white bookshelf", /bookcase/i],
    ["single wardrobe, white", /wardrobe/i],
    ["wall-hung toilet", /toilet/i],
    ["bar stools", /bar stool/i],
    ["straight staircase", /^stairs/i],
    ["kitchen cabinets", /^(?!.*outdoor).*kitchen/i, 2.4, 0.6],
    ["pendant lamp over the table", /pendant/i],
    ["washing machine", /washing machine/i],
  ];
  for (const [find, label, w, d] of want) assert.match(name(find, w, d) ?? "none", label, find);
});

test("among good hits the nearest in size wins", () => {
  const widths = [0.6, 1, 1.6].map((w) => findEntry(entries, "wardrobe", w, 0.6)!.size[0]);
  assert.ok(widths[0] < widths[1] && widths[1] < widths[2], widths.join());
  // a raised bed of the same size has "table" only inside "vegetables"
  assert.doesNotMatch(name("garden table", 1.8, 0.9)!, /vegetables/);
  assert.deepEqual(findEntry(entries, "rug", 2, 3)!.size.slice(0, 2), [2, 3]);
});

test("words nobody has find nothing; odd text is no error", () => {
  assert.notEqual(findEntry(entries, "flugelhorn stand")?.type, "tv_board");
  for (const s of ["qzxwvk", "", "   ", "()[]*+?", "a", "\u0000"]) assert.equal(name(s), null, JSON.stringify(s));
  assert.ok(queries("word ".repeat(500)).length < 30);
});

test("an item's own id goes first, then its words (#694)", () => {
  const find = finder(entries);
  const raw = { name: "", type: null, x: 0, z: 0, w: NaN, d: NaN, h: NaN, rotation: 0 };
  assert.equal(find({ ...raw, item: "sofa", find: "bed" })!.type, "sofa");
  assert.match(find({ ...raw, item: "pack:no:such", find: "washing machine" })!.type, /washer|washing/);
  assert.equal(find({ ...raw, item: "pack:no:such" }), null);
  assert.equal(find(raw), null);
});

test("a size with two sides takes an item of that shape, and a round one only when the sides are about equal", () => {
  for (const [w, d] of [[3, 2.1], [2.2, 1.6], [1.6, 2.3]]) assert.ok(!isRound(findEntry(entries, "rug", w, d)!), `${w} × ${d}`);
  assert.ok(isRound(findEntry(entries, "rug", 2, 2)!));
  assert.ok(isRound(findEntry(entries, "round rug", 2, 1.9)!));
  const table = findEntry(entries, "dining table", 1.8, 0.9)!;
  assert.ok(table.size[0] / table.size[1] > 1.5, table.label);
});
