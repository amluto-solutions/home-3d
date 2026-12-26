// The line "2 items fit better from: Games & sport" after an import (#732), and the box of an item whose pack is not here (#730).
import assert from "node:assert/strict";
import { test } from "node:test";
import { setPacks, setPlanRecipes, type FurniturePack } from "../packs.ts";
import type { Building } from "../model.ts";

const g = globalThis as Record<string, unknown>;
for (const k of ["VIEWER", "EDITOR", "LOCATE", "ITEMS", "LANG", "PLAN2D", "FUN", "VOICE", "TIMETRAVEL", "CARD_EDITOR", "SETTINGS"]) g[`__FP3D_${k}_HASH__`] = "test";
g.__FP3D_VERSION__ = "test";
const { Fp3dEditor } = await import("./editor.ts");
const { renderBetter, setBetter, useBetter } = await import("./editor/better-items.ts");

const flat = (v: unknown): string => {
  if (v == null || typeof v === "function" || typeof v === "symbol") return "";
  if (Array.isArray(v)) return v.map(flat).join("");
  const t = v as { strings?: readonly string[]; values?: unknown[] };
  if (typeof v === "object") return t.strings ? t.strings.map((s, i) => s + (i < t.values!.length ? flat(t.values![i]) : "")).join("") : "";
  return String(v);
};
const GAMES = { id: "amluto.games", name: "Games & sport", publisher: "Amluto Solutions", items: [{ id: "pool", name: { en: "Pool table" }, size: [2.4, 1.3, 0.8], group: "table", parts: [] }] } as unknown as FurniturePack;
const LIVING = { ...GAMES, id: "amluto.living", name: "Living" } as FurniturePack;
const BETTER = { type: "pack:amluto.games:pool", pack: "amluto.games", packName: "Games & sport" };

function home(): Building {
  const item = (id: string, type: string) => ({ id, type, x: 1, z: 2, rotation: 90, w: 1, d: 1, h: 1, variant: null, name: "Pool table" });
  return {
    floors: [{ id: "f0", name: "Ground", rooms: [], furniture: [item("a", "table"), item("b", "sofa")], placements: [], openings: [], walls: [], height: 2.5, elevation: 0 }],
    settings: { roof: { type: "none" } },
  } as unknown as Building;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function editor(packs: FurniturePack[]): any {
  setPlanRecipes({});
  setPacks(packs);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const ed = new (Fp3dEditor as any)();
  const names = [{ id: "amluto.games", name: "Games & sport", url: "u", items: [] }];
  Object.assign(ed, { hass: { language: "en", user: { is_admin: true }, states: {}, callWS: async () => ({ packs: names }) }, canEdit: true, packs, _doc: home() });
  return ed;
}

test("the line names the pack, and Add pack opens its preview", () => {
  const ed = editor([LIVING]);
  assert.equal(flat(renderBetter(ed)), "");
  setBetter(ed, [{ ...BETTER, id: "a" }, { ...BETTER, id: "deleted" }]);
  assert.match(flat(renderBetter(ed)), /1 item fits better from: Games & sport\.[\s\S]*Add pack[\s\S]*Not now/);
});

test("once the pack is here, Use the better match changes the items in place", () => {
  const ed = editor([LIVING, GAMES]);
  setBetter(ed, [{ ...BETTER, id: "a" }]);
  assert.match(flat(renderBetter(ed)), /Use the better match/);
  let changes = 0;
  ed.change = (f: (doc: Building) => void) => (changes++, f(ed._doc));
  useBetter(ed, [{ ...BETTER, id: "a" }]);
  const [a, b] = ed._doc.floors[0].furniture;
  assert.deepEqual([a.type, a.x, a.z, a.rotation, a.name, changes], [BETTER.type, 1, 2, 90, undefined, 1]);
  assert.equal(b.type, "sofa");
  assert.equal(flat(renderBetter(ed)), "", "said and done");
});

test("a box says which pack it is from; a known item and a built-in one say nothing", async () => {
  const ed = editor([LIVING]);
  ed.renderMissingPack("pack:amluto.games:pool");
  await new Promise((r) => setTimeout(r));
  assert.match(flat(ed.renderMissingPack("pack:amluto.games:pool")), /From the pack Games & sport\.[\s\S]*Add pack/);
  assert.equal(flat(ed.renderMissingPack("pack:amluto.living:pool")), "");
  assert.equal(flat(ed.renderMissingPack("sofa")), "");
  ed.canEdit = false;
  ed.hass = { ...ed.hass, user: { is_admin: false } };
  assert.doesNotMatch(flat(ed.renderMissingPack("pack:amluto.games:pool")), /Add pack/);
});
