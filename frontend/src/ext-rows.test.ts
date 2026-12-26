// The rows of the Extensions page (#818): which packs stand on it, what a row says, which part is folded, and where a hit of
// the Settings search opens it.
import assert from "node:assert/strict";
import { test } from "node:test";
import { addedPacks, checkedWhen, foldsFor, keptOpen, packHas, petsText, shippedPacks, shipsLine, updatesRow, waitingUpdates } from "./ext-rows.ts";
import { englishTable } from "./i18n.ts";
import type { PackUpdateState, PackUpdateStatus } from "./pack-updates.ts";
import type { FurniturePack } from "./packs.ts";

const pack = (id: string, o: Partial<FurniturePack> = {}): FurniturePack => ({ id, name: id.split(".")[1]!, publisher: "Ada", items: [], ...o });
const items = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `i${i}`, name: { en: "x" }, size: [1, 1, 1] })) as unknown as FurniturePack["items"];
const state = (id: string, o: Partial<PackUpdateState> = {}): PackUpdateState => ({ id, release: 1, bundled: false, pinned: false, checked: true, previous_release: null, ...o });
const status = (o: Partial<PackUpdateStatus> = {}): PackUpdateStatus => ({ settings: { auto_update: false, frequency: "weekly", time: "03:00", weekday: 0 }, last_check: null, packs: [], items: [], ...o });
const placed = (o: object = {}) => ({ type: "pack:a.b:c", pack: "a.b", item: "c", name: { en: "C" }, release: 1, new_release: 2, placed: 3, pinned: false, ...o });
const t = (key: string, vars?: Record<string, string | number>) => `${key}${vars ? JSON.stringify(vars) : ""}`;

test("your packs: every added pack of the three kinds, furniture first, by name; nothing that came with Home 3D or was built here", () => {
  const all = [
    pack("a.sv", { kind: "language", language: "sv" }),
    pack("a.dusk", { kind: "style" }),
    pack("a.zoo"),
    pack("a.attic"),
    pack("amluto.living", { bundled: true }),
    pack("amluto.lang-de", { bundled: true, kind: "language", language: "de" }),
    pack("household.custom", { custom: true }),
  ];
  assert.deepEqual(addedPacks(all, null).map((p) => p.id), ["a.attic", "a.zoo", "a.dusk", "a.sv"]);
  assert.deepEqual(addedPacks(undefined, null), []);
});

test("a pack with an update stands first, so that a long list never hides it", () => {
  const all = [pack("a.attic"), pack("a.sv", { kind: "language" }), pack("a.zoo")];
  const st = status({ packs: [state("a.sv", { available: { release: 2, commit: "c" } })] });
  assert.deepEqual(addedPacks(all, st).map((p) => p.id), ["a.sv", "a.attic", "a.zoo"]);
});

test("what comes with Home 3D is counted by kind: the four styles and English are built in", () => {
  const s = shippedPacks([pack("m.a", { bundled: true }), pack("m.b", { bundled: true }), pack("m.de", { bundled: true, kind: "language", language: "de" }), pack("a.x"), pack("household.custom", { custom: true, bundled: true })]);
  assert.deepEqual(s.furniture.map((p) => p.id), ["m.a", "m.b"]);
  assert.deepEqual([s.furniture.length, s.styles, s.languages.length + 1], [2, 4, 2]);
});

test("one of a kind is said in the singular", () => {
  const say = (key: string, vars?: Record<string, string | number>) => (englishTable() as Record<string, string>)[key]!.replace("{n}", String(vars?.n ?? ""));
  const line = (packs: number, languages: number) => shipsLine({ furniture: Array.from({ length: packs }, (_, i) => pack(`a.p${i}`)), styles: 4, languages: Array.from({ length: languages }, (_, i) => pack(`a.l${i}`)) }, say as never);
  assert.equal(line(9, 4), "9 packs · 4 styles · 5 languages");
  assert.equal(line(1, 0), "1 pack · 4 styles · 1 language");
});

test("a row says how much is in the pack: items, styles, or the language in the reader's words", () => {
  assert.equal(packHas(pack("a.b", { items: items(193) }), t, "en"), 'item_picker_count{"n":193}');
  assert.equal(packHas(pack("a.b", { items: items(3), total: 23 }), t, "en"), 'pi_some{"n":3,"total":23}');
  assert.equal(packHas(pack("a.b", { kind: "style", styles: [{}, {}, {}] as never }), t, "en"), 'ext_styles{"n":3}');
  assert.equal(packHas(pack("a.b", { kind: "style", styles: [{}] as never }), t, "en"), "ext_styles_one");
  assert.equal(packHas(pack("a.b", { kind: "language", language: "sv", name: "Svenska" }), t, "en"), "Swedish");
  // the reader's own language would only say its name twice
  assert.equal(packHas(pack("a.b", { kind: "language", language: "sv", name: "Svenska" }), t, "sv"), "");
  assert.equal(packHas(pack("a.b", { kind: "language", language: "not a code", name: "X" }), t, "en"), "not a code");
});

test("updates that wait: new releases an editor has to look at and placed items; a kept release never asks", () => {
  const st = status({
    packs: [state("a.b", { available: { release: 2, commit: "c" } }), state("a.c", { pinned: true, available: { release: 9, commit: "c" } }), state("a.d")],
    items: [placed(), placed({ type: "pack:a.c:c", pinned: true })],
  });
  const w = waitingUpdates(st);
  assert.deepEqual([w.packs.map((p) => p.id), w.items.length, w.n], [["a.b"], 1, 2]);
  assert.equal(waitingUpdates(null).n, 0);
});

test("the row about updates: up to date only when a check says so, a failed check is not hidden", () => {
  const now = new Date(2026, 11, 24, 12);
  const at = (d: Date) => d.getTime() / 1000;
  const date = () => "21 Dec";
  assert.deepEqual(updatesRow(status(), now, t, date), { title: "upd_title", state: "ext_never_checked", bad: false });
  const today = at(new Date(2026, 11, 24, 0, 5));
  assert.deepEqual(updatesRow(status({ last_check: today }), now, t, date), { title: "ext_up_to_date", state: "ext_checked_today", bad: false });
  assert.deepEqual(updatesRow(status({ last_check: at(new Date(2026, 11, 21, 23)) }), now, t, date), { title: "ext_up_to_date", state: 'ext_checked{"date":"21 Dec"}', bad: false });
  assert.equal(updatesRow(status({ last_check: today, items: [placed()] }), now, t, date).title, "upd_title");
  assert.deepEqual(updatesRow(status({ last_check: today, packs: [state("a.b", { error: "404" })] }), now, t, date), { title: "upd_title", state: "ext_check_failed", bad: true });
  assert.equal(checkedWhen(at(new Date(2026, 11, 23, 23, 59)), now, t, date), 'ext_checked{"date":"21 Dec"}', "yesterday evening is not today");
});

test("the pets are counted by kind; switched off says so; none says nothing", () => {
  const pet = (kind: string) => ({ id: kind, kind, name: "", fur: "black" }) as never;
  assert.equal(petsText({ on: true, list: [pet("cat"), pet("dog"), pet("cat")] }, t), 'ext_cats{"n":2}, ext_dogs_one');
  assert.equal(petsText({ on: true, list: [pet("rabbit")] }, t), "ext_rabbits_one");
  assert.equal(petsText({ on: false, list: [pet("cat")] }, t), "nav_dev_off");
  assert.equal(petsText({ on: true, list: [] }, t), "");
  assert.equal(petsText(null, t), "");
});

test("a hit of the Settings search opens the part it is in", () => {
  assert.deepEqual(foldsFor("season:christmas", []), ["holidays", "dates:christmas"]);
  assert.deepEqual(foldsFor("holidays", []), ["holidays"]);
  assert.deepEqual(foldsFor("pets", []), ["pets"]);
  assert.deepEqual(foldsFor("updates", []), ["updates"]);
  assert.deepEqual(foldsFor("from", []), ["from"]);
  assert.deepEqual(foldsFor("ships", []), ["ships"]);
  assert.deepEqual(foldsFor("kits", []), ["kits"]);
  assert.deepEqual(foldsFor("modules", ["sample.module", "b"]), ["mod:sample.module"]);
  // what is never folded
  for (const a of ["packs", "items", "make", "fun", "languages"]) assert.deepEqual(foldsFor(a, []), [], a);
});

test("what stays open for the next visit: the parts of the page, never a single pack or a list of 1.x", () => {
  assert.deepEqual(keptOpen(["packs", "pack:a.b", "pet:x", "waits", "pets", "holidays", "dates:easter", "mod:x", "updates", "ships", "from", "kits"]), ["pets", "holidays", "dates:easter", "mod:x", "updates", "ships", "from", "kits"]);
  assert.deepEqual(keptOpen("nonsense"), []);
});
