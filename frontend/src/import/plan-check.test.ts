// The checks of a plan in the import format (#695): every plan in tests/fixtures/agent-plans/ gives exactly its codes
// (the server's checks read the same files), the texts say where and how much, and nothing a draft holds makes them throw.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { AI_PROMPT } from "./ai-prompt.ts";
import { planFromAnswer } from "./answer.ts";
import { lateEnglish } from "../i18n-late.ts";
import { findEntry } from "./find-item.ts";
import { CHECK, CHECK_LEVELS, checkPlan, crossesItself, sharedArea } from "./plan-check.ts";
import { bundledLibrary } from "./test-library.ts";

const DIR = new URL("../../../tests/fixtures/agent-plans/", import.meta.url);
const files = readdirSync(DIR).filter((f) => f.endsWith(".json"));
const sq = (x0: number, z0: number, x1: number, z1: number) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]] as [number, number][];

test("every shared plan gives exactly its codes", () => {
  assert.ok(files.length >= 15, `${files.length} plans`);
  // the items are checked against the library a fresh install has, as the server does
  const entries = bundledLibrary();
  const sizes = new Map(entries.map((e) => [e.type, e.size] as const));
  const library = { knownItem: (t: string) => sizes.has(t), knownFind: (t: string) => !!findEntry(entries, t), itemSize: (t: string) => sizes.get(t) ?? null, findSize: (t: string, w: number, d: number) => findEntry(entries, t, w, d)?.size ?? null };
  for (const f of files) {
    const { plan, codes } = JSON.parse(readFileSync(new URL(f, DIR), "utf8")) as { plan: unknown; codes: string[] };
    assert.deepEqual(checkPlan(plan, library).map((x) => x.code).sort(), codes, f);
  }
});

test("a finding names the floor, the things and the numbers, in the file's own units", () => {
  const [f] = checkPlan({ units: "cm", roof: { type: "none" }, floors: [{ name: "Attic", rooms: [{ name: "Bath", points: sq(0, 0, 300, 400) }, { name: "Hall", points: sq(280, 0, 500, 400) }], doors: [{ at: [400, 400] }, { at: [100, 400] }] }] });
  assert.equal(f.code, "rooms_overlap");
  assert.equal(f.text, 'Attic: "Bath" and "Hall" overlap by 0.8 m2 around [290, 200]. Move the corners so the two rooms share one edge.');
  assert.deepEqual([f.floor, f.floor_index, f.room, f.at, f.level], ["Attic", 0, "Bath", [290, 200], "error"]);
  assert.deepEqual([f.vars.name, f.vars.other, +f.vars.area!.toFixed(3)], ["Bath", "Hall", 0.8]);
});

test("items, entities and areas are checked only where they are known", () => {
  const plan = { roof: { type: "none" }, floors: [{ rooms: [{ name: "Hall", points: sq(0, 0, 4, 4), area: "Hallway" }], doors: [{ at: [2, 4], lock: "lock.front", contact: "not an id" }], furniture: [{ item: "pack:a:b", at: [1, 1], width: 0.5, depth: 0.5, entity: "switch.plug" }, { find: "flugelhorn", at: [3, 3] }] }] };
  assert.deepEqual(checkPlan(plan).map((f) => f.code), []);
  const found = checkPlan(plan, { knownItem: () => false, knownFind: () => false, knownEntity: (id) => id === "switch.plug", knownArea: () => false });
  assert.deepEqual(found.map((f) => [f.code, f.vars.name]), [["item_unknown", "pack:a:b"], ["item_unknown", "flugelhorn"], ["entity_unknown", "Hallway"], ["entity_unknown", "not an id"], ["entity_unknown", "lock.front"]]);
});

test("odd drafts never throw and the list is bounded", () => {
  const odd = [null, 3, [], "x", {}, { floors: 5 }, { floors: [null, 3, {}] }, { units: 7, floors: [{ rooms: [null, { points: [null, [1], ["a", "b"], [0, 0], { x: 1 }] }], doors: [null, {}, { at: "x" }], windows: {}, furniture: [{}, { at: [NaN, 1] }, { at: [1, 1], width: "wide", rotation: {} }], outdoor: [{}], walls: [{ from: [0, 0] }] }], unsure: [null, 5, {}, { text: "x".repeat(900), at: [1] }], roof: 9 }];
  for (const d of odd) assert.ok(Array.isArray(checkPlan(d)));
  const many = { floors: [{ rooms: [{ name: "Hall", points: sq(0, 0, 9, 9) }], furniture: Array.from({ length: 1000 }, (_, i) => ({ type: "sofa", at: [100 + i * 10, 0] })) }] };
  assert.equal(checkPlan(many).length, CHECK.max);
});

test("a control character or a very long name in a draft stays short and on one line", () => {
  const [f] = checkPlan({ floors: [{ name: `a\nb${"c".repeat(500)}`, rooms: [] }] });
  assert.equal(f.floor.length, 100);
  assert.ok(!/[\n\r]/.test(f.text));
});

test("shared areas are exact for L-shapes and turned outlines; an outline that crosses itself is seen", () => {
  const l: [number, number][] = [[0, 0], [4, 0], [4, 1], [1, 1], [1, 4], [0, 4]];
  assert.equal(+sharedArea(l, sq(0, 0, 2, 2)).toFixed(6), 3);
  assert.equal(sharedArea(l, sq(2, 2, 4, 4)), 0);
  const diamond: [number, number][] = [[2, 0], [4, 2], [2, 4], [0, 2]];
  assert.equal(+sharedArea(diamond, sq(0, 0, 2, 2)).toFixed(6), 2);
  assert.ok(crossesItself([[0, 0], [2, 2], [2, 0], [0, 2]]));
  assert.ok(!crossesItself(l));
});

test("every code has a text for the window", () => {
  for (const code of Object.keys(CHECK_LEVELS)) assert.ok([code, `${code}_door`].some((k) => `plan_check_${k}` in lateEnglish), code);
});

test("the example in the prompt passes the checks", () => {
  // the prompt itself is no answer, so its example is taken out of it and changed a little
  const json = AI_PROMPT.slice(AI_PROMPT.indexOf("{\n"));
  const found = checkPlan(planFromAnswer(json.replace('"Living room"', '"Lounge"')));
  assert.deepEqual(found.map((f) => f.code), ["unsure"]);
});

test("the window names a library item by its own name; the AI's text keeps the type it wrote", () => {
  const plan = {
    format: "home3d-import",
    floors: [
      {
        rooms: [{ name: "Kitchen", points: [[0, 0], [4, 0], [4, 3], [0, 3]] }, { name: "Utility", points: [[4, 0], [6, 0], [6, 3], [4, 3]] }],
        doors: [{ at: [4, 1.5], width: 0.8 }],
        furniture: [{ item: "pack:test:base_unit", at: [3.7, 1.5], width: 0.6, depth: 0.6, height: 0.9, rotation: 90 }],
      },
    ],
  };
  const named = checkPlan(plan, { itemName: (t) => (t === "pack:test:base_unit" ? "Base cabinet 60" : null) });
  const hit = named.find((f) => f.code === "door_blocked");
  assert.ok(hit, JSON.stringify(named.map((f) => f.code)));
  assert.equal(hit.vars.name, "Base cabinet 60");
  assert.match(hit.text, /pack:test:base_unit/);
  assert.equal(checkPlan(plan).find((f) => f.code === "door_blocked")?.vars.name, "pack:test:base_unit");
});
