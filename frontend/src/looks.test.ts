// Ported from NeonPlan 3D 3.1 frontend/src/looks.test.ts (MIT, (c) 2026 Mastershort), with Home 3D's ids and English
// aliases (#435).
import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { swatch } from "./style-swatch.ts";
import { allStyles, baseOf, isOwnStyleId, isStyleId, menuStyleId, newStyleId, OLD_STYLES, onPackStyles, phaseOf, resolveStyle, setPackStyles, STYLE_IDS, styleById, styleChoices, styleFromText, STYLES, type PackStyles } from "./looks.ts";
import { THEMES } from "./themes.ts";

const at = (h: number, m = 0) => new Date(2026, 10, 12, h, m);

test("every style has a unique id and a classic look underneath; the classic looks and Realistic are styles", () => {
  assert.equal(new Set(STYLES.map((s) => s.id)).size, STYLES.length);
  for (const s of STYLES) assert.ok(THEMES.includes(s.base), s.id);
  for (const t of THEMES) assert.equal(baseOf(t), t);
  assert.deepEqual([...STYLE_IDS].sort(), ["blueprint", "day", "neon", "realistic"]);
  assert.equal(baseOf("nonsense"), "neon");
});

test("only English words in the aliases; no upstream names", () => {
  for (const s of [...STYLES, ...OLD_STYLES]) for (const a of s.aliases) assert.match(a, /^[a-z ]+$/, `${s.id}: ${a}`);
  const all = [...STYLES, ...OLD_STYLES].flatMap((s) => s.aliases);
  for (const word of ["wohnlich", "abend", "bauplan", "modell", "pastell", "holz", "neonplan"]) assert.ok(!all.includes(word), word);
});

test("phase by the sun: day while it is up, evening after sunset until the night time, night before sunrise", () => {
  assert.equal(phaseOf(null, at(14), true), "day");
  assert.equal(phaseOf(null, at(18, 30), false), "evening");
  assert.equal(phaseOf(null, at(23, 30), false), "night");
  assert.equal(phaseOf(null, at(6), false), "night");
  assert.equal(phaseOf({ style_night_at: "22:00" }, at(22, 15), false), "night");
});

test("phase by the clock, also when the sun is unknown", () => {
  const plan = { style_switch: "time" as const, style_morning_at: "06:30", style_evening_at: "17:00", style_night_at: "22:30" };
  assert.equal(phaseOf(plan, at(6, 15), true), "night");
  assert.equal(phaseOf(plan, at(7), true), "day");
  assert.equal(phaseOf(plan, at(17, 30), true), "evening");
  assert.equal(phaseOf(plan, at(23), true), "night");
  assert.equal(phaseOf(null, at(19), null), "evening");
  // a night time after midnight, and a time that is no time
  assert.equal(phaseOf({ style_switch: "time", style_night_at: "01:00" }, at(0, 30), null), "evening");
  assert.equal(phaseOf({ style_switch: "time", style_night_at: "01:00" }, at(2), null), "night");
  assert.equal(phaseOf({ style_switch: "time", style_evening_at: "25:00" }, at(19), null), "evening");
});

test("a screen's own style; auto keeps the old sun rule; theme and an unknown choice follow HA's theme", () => {
  assert.equal(resolveStyle({ choice: "cozy", now: at(20), sunUp: false }), "cozy");
  assert.equal(resolveStyle({ choice: "auto", now: at(12), sunUp: true }), "day");
  assert.equal(resolveStyle({ choice: "auto", now: at(22), sunUp: false }), "neon");
  assert.equal(resolveStyle({ choice: "auto", now: at(22), sunUp: null }), "neon");
  assert.equal(resolveStyle({ choice: "theme", now: at(12), sunUp: true, darkMode: false }), "day");
  assert.equal(resolveStyle({ choice: "theme", now: at(12), sunUp: true, darkMode: true }), "neon");
  assert.equal(resolveStyle({ choice: "nonsense", now: at(12), sunUp: true }), "neon");
  assert.equal(resolveStyle({ choice: "nonsense", now: at(12), sunUp: true, darkMode: false }), "day");
  assert.equal(resolveStyle({ choice: null, now: at(12), sunUp: true }), "neon");
  assert.equal(resolveStyle({ choice: "realistic", now: at(12), sunUp: true }), "realistic");
});

test("the house plan: day, evening, night with fallbacks", () => {
  const plan = { style_day: "cozy", style_evening: "evening", style_night: "focus" };
  assert.equal(resolveStyle({ choice: "house", plan, now: at(12), sunUp: true }), "cozy");
  assert.equal(resolveStyle({ choice: "house", plan, now: at(20), sunUp: false }), "evening");
  assert.equal(resolveStyle({ choice: "house", plan, now: at(23, 30), sunUp: false }), "focus");
  // only a day style: it stays all day and night
  assert.equal(resolveStyle({ choice: "house", plan: { style_day: "warm" }, now: at(23, 30), sunUp: false }), "warm");
  // no plan at all: neon
  assert.equal(resolveStyle({ choice: "house", now: at(12), sunUp: true }), "neon");
  // a style this version doesn't know is skipped
  assert.equal(resolveStyle({ choice: "house", plan: { style_day: "cozy", style_evening: "gone" }, now: at(20), sunUp: false }), "cozy");
});

test("a card's own evening and night styles", () => {
  assert.equal(resolveStyle({ choice: "cozy", evening: "evening", now: at(12), sunUp: true }), "cozy");
  assert.equal(resolveStyle({ choice: "cozy", evening: "evening", now: at(20), sunUp: false }), "evening");
  assert.equal(resolveStyle({ choice: "cozy", evening: "evening", now: at(23, 30), sunUp: false }), "evening");
  assert.equal(resolveStyle({ choice: "cozy", evening: "evening", night: "neon", now: at(23, 30), sunUp: false }), "neon");
});

test("a helper entity and an override win; names match loosely", () => {
  assert.equal(styleFromText("Cozy Evening"), "evening");
  assert.equal(styleFromText("  architectural model "), "model");
  assert.equal(styleFromText("COSY"), "cozy");
  assert.equal(styleFromText("High-contrast"), "blueprint");
  assert.equal(styleFromText("synth"), "synthwave");
  assert.equal(styleFromText("real"), "realistic");
  assert.equal(styleFromText("nothing"), null);
  assert.equal(styleFromText(""), null);
  assert.equal(resolveStyle({ choice: "neon", entityState: "Pastel", now: at(12), sunUp: true }), "pastel");
  assert.equal(resolveStyle({ choice: "neon", entityState: "unknown", now: at(12), sunUp: true }), "neon");
  assert.equal(resolveStyle({ choice: "neon", entityState: "Pastel", override: "synthwave", now: at(12), sunUp: true }), "synthwave");
  assert.equal(resolveStyle({ choice: "neon", entityState: "Pastel", override: "gone", now: at(12), sunUp: true }), "pastel");
  // localised names come in as `names` (the style_<id> texts), umlauts folded
  assert.equal(resolveStyle({ choice: "neon", names: { cozy: ["Gemütlich"] }, entityState: "gemuetlich", now: at(12), sunUp: true }), "cozy");
});

test("own styles: listed, resolved, named by voice; gone again when the plan has none", async () => {
  const { setCustomStyles, allStyles, styleById: byId } = await import("./looks.ts");
  setCustomStyles([{ id: "my_pink", name: "Synthwave Pink", base: "neon", palette: { line: "#ff66cc", dark: "#100010", light: "#401040", hue: 0.3, lift: 0.05, contrast: 2.5 } }]);
  assert.equal(allStyles().length, STYLES.length + 1);
  assert.equal(byId("my_pink")?.group, "custom");
  assert.equal(baseOf("my_pink"), "neon");
  assert.equal(resolveStyle({ choice: "my_pink", now: at(12), sunUp: true }), "my_pink");
  assert.equal(styleFromText("synthwave pink"), "my_pink");
  // an id that does not look like an own one is not taken
  setCustomStyles([{ id: "cozy", name: "x", base: "day" } as never]);
  assert.equal(allStyles().length, STYLES.length);
  setCustomStyles(null);
  assert.equal(resolveStyle({ choice: "my_pink", now: at(12), sunUp: true }), "neon");
});

test("own style ids: my_ and letters or digits; new ones have that form", () => {
  for (let i = 0; i < 20; i++) assert.ok(isOwnStyleId(newStyleId()));
  for (const v of ["my_", "my-x", "cozy", "my_a b", null, 3]) assert.equal(isOwnStyleId(v), false, String(v));
});

test("the style menu: automatic first, then the styles that ship; a card's evening and night choices may be empty", () => {
  assert.deepEqual(styleChoices({ theme: true, auto: true, house: true }).map((g) => [g.group, g.values.length]), [["auto", 3], ["neon", 4]]);
  assert.deepEqual(styleChoices({ none: true })[0], { group: "none", values: [""] });
  assert.equal(styleChoices({}).flatMap((g) => g.values).length, STYLE_IDS.length);
});

test("an own style made from cozy keeps its settings, is clamped, and survives a save and a reload (#441)", async () => {
  const { cleanOwnStyle, ownStyleFrom, setCustomStyles, allStyles, styleById: byId, styleChoices } = await import("./looks.ts");
  const cozy = OLD_STYLES.find((s) => s.id === "cozy")!;
  const mine = ownStyleFrom(cozy, "Cosy blue");
  assert.ok(isOwnStyleId(mine.id));
  assert.equal(mine.natural, true);
  assert.equal(mine.name, "Cosy blue");
  assert.ok(!("group" in mine) && !("aliases" in mine));
  const changed = { ...mine, dim: 0.5, ao: 0.2, floors: 0.4, cutDark: false, bg: ["#102030", "#405060"] as [string, string] };
  // the plan is stored as JSON and read again: the same style comes back
  const stored = JSON.parse(JSON.stringify([changed]));
  setCustomStyles(stored);
  const back = byId(mine.id)!;
  assert.equal(back.group, "custom");
  assert.deepEqual([back.natural, back.dim, back.ao, back.floors, back.cutDark, back.bg], [true, 0.5, 0.2, 0.4, false, ["#102030", "#405060"]]);
  // in every list, and by name
  assert.ok(styleChoices({ house: true }).find((g) => g.group === "custom")?.values.includes(mine.id));
  assert.equal(styleFromText("cosy blue"), mine.id);
  assert.equal(allStyles().length, STYLES.length + 1);
  // stored data is not trusted: numbers clamped, colours checked, junk dropped, 40 at most
  const wild = cleanOwnStyle({ id: "my_w", name: "  Wild  ", base: "nope", palette: { line: "red", dark: "#000000", light: "#ffffff", hue: 9, lift: -1, contrast: 99 }, ao: 5, bg: ["x", "#ffffff"] })!;
  assert.deepEqual([wild.name, wild.base, wild.ao, wild.palette?.line, wild.palette?.hue, wild.palette?.lift, wild.palette?.contrast, wild.bg], ["Wild", "neon", 0.7, "#8a8f98", 1, 0, 4, ["#202020", "#ffffff"]]);
  assert.equal(cleanOwnStyle({ id: "my_w", name: "" }), null);
  assert.equal(cleanOwnStyle(null), null);
  setCustomStyles(Array.from({ length: 60 }, (_, i) => ({ id: `my_n${i}`, name: `n${i}`, base: "day" })));
  assert.equal(allStyles().length, STYLES.length + 40);
  // the same id twice counts once
  setCustomStyles([{ id: "my_a", name: "a", base: "day" }, { id: "my_a", name: "b", base: "day" }]);
  assert.equal(allStyles().length, STYLES.length + 1);
  setCustomStyles(null);
});

// ------------------------------------------------------------------ the eight that are packs since 2.0 (#791)

const backend = (f: string) => readFileSync(new URL(`../../custom_components/home_3d/${f}`, import.meta.url), "utf8");
const SUNNY: PackStyles = { id: "some.pack", name: "Some looks", styles: [{ id: "sunny", name: { en: "Sunny side", de: "Sonnenseite" }, base: "day", palette: { line: "#112233", dark: "#998877", light: "#ffeedd" } }] };
const COZY: PackStyles = { id: "amluto.style-cozy", name: "Cozy looks", styles: [{ id: "cozy", name: { en: "Cozy" }, base: "day", natural: true, floors: 0.5 }] };

test("the eight styles of 1.x keep their look without their packs, and a menu lists one only while it is in use", () => {
  assert.deepEqual(OLD_STYLES.map((s) => s.id).sort(), ["cozy", "evening", "focus", "model", "pastel", "synthwave", "warm", "winter"]);
  const menu = styleChoices({}).flatMap((g) => g.values);
  for (const s of OLD_STYLES) {
    assert.ok(isStyleId(s.id));
    assert.equal(resolveStyle({ choice: s.id, now: at(12), sunUp: true }), s.id);
    assert.equal(styleById(s.id), s);
    assert.equal(baseOf(s.id), s.base);
    assert.ok(!menu.includes(s.id), s.id);
    assert.deepEqual(styleChoices({ used: s.id }).at(-1), { group: "used", values: [s.id] });
  }
  assert.ok(!styleChoices({ used: "neon" }).some((g) => g.group === "used"));
});

test("packs_left.py has the same table of the eight", () => {
  const table = backend("packs_left.py").split("STYLES_LEFT = {")[1]!.split("}")[0]!;
  assert.deepEqual(Object.fromEntries([...table.matchAll(/"([a-z]+)": "([^"]+)"/g)].map((m) => [m[1], m[2]])), Object.fromEntries(OLD_STYLES.map((s) => [s.id, s.ref])));
});

test("every word for a style of ours is refused in the packs of others (packs.py STYLE_NAMES)", () => {
  const names = backend("packs.py").split("\nSTYLE_NAMES = (")[1]!.split("\n)")[0]!;
  const taken = new Set([...names.matchAll(/"([^"]+)"/g)].map((m) => m[1]!));
  const ours = [...STYLES, ...OLD_STYLES].flatMap((s) => [s.id, ...s.aliases]);
  assert.deepEqual([...new Set(ours)].filter((n) => !taken.has(n)), []);
  for (const choice of ["auto", "theme", "house", "reset"]) assert.ok(taken.has(choice), choice);
});

// ------------------------------------------------------------------------------------------- style packs (#783)

test("a pack's styles: listed under its name, named by every language's word, kept with their base look", () => {
  let heard = 0;
  const stop = onPackStyles(() => heard++);
  setPackStyles([SUNNY]);
  setPackStyles(structuredClone([SUNNY])); // the same again: nobody hears it
  assert.equal(heard, 1);
  const id = "some.pack/sunny@day";
  assert.deepEqual(styleChoices({}).at(-1), { group: "pack", title: "Some looks", values: [id] });
  assert.equal(allStyles().length, STYLES.length + 1);
  assert.equal(resolveStyle({ choice: id, now: at(12), sunUp: true }), id);
  assert.deepEqual(styleById(id)?.palette, { hue: 0, lift: 0.2, contrast: 2.5, line: "#112233", dark: "#998877", light: "#ffeedd" });
  for (const said of ["Sunny side", "sonnenseite", "some.pack/sunny", id]) assert.equal(styleFromText(said), id, said);
  stop();
  setPackStyles([]);
  assert.equal(heard, 1);
});

test("a pack that is gone: its base look, still chosen in the menu; back again: its look", () => {
  const id = "some.pack/sunny@day";
  setPackStyles(null);
  assert.ok(isStyleId(id));
  assert.equal(baseOf(id), "day");
  assert.equal(styleById(id)?.palette, undefined);
  assert.deepEqual(styleChoices({ used: id }).at(-1), { group: "used", values: [id] });
  // a new release of the pack with another base: the stored choice still finds it
  setPackStyles([{ ...SUNNY, styles: [{ ...SUNNY.styles[0]!, base: "neon" }] }]);
  assert.equal(menuStyleId(id), "some.pack/sunny@neon");
  assert.equal(baseOf(id), "neon");
  setPackStyles(null);
  for (const no of ["some.pack/sunny@gone", "some.pack/", "../x/y@day", "some.pack/Sunny@day"]) assert.equal(isStyleId(no), false, no);
});

test("a pack of the eight: the id stays the old one, the pack's values win, and it is listed once", () => {
  setPackStyles([COZY]);
  assert.deepEqual(styleChoices({ used: "cozy" }).at(-1), { group: "pack", title: "Cozy looks", values: ["cozy"] });
  assert.equal(styleById("cozy")?.floors, 0.5);
  assert.equal(styleById("amluto.style-cozy/cozy@day")?.id, "cozy");
  assert.equal(styleFromText("cosy"), "cozy");
  setPackStyles(null);
  assert.equal(styleById("cozy")?.floors, 1);
  assert.equal(styleById("amluto.style-cozy/cozy")?.id, "cozy");
});

test("the numbers a pack's style may have are the ones an own style keeps (packs.py _STYLE_SCHEMA)", async () => {
  const { cleanOwnStyle } = await import("./looks.ts");
  const schema = backend("packs.py").split("_STYLE_SCHEMA = vol.Schema(")[1]!.split("\n)\n")[0]!;
  const ranges = Object.fromEntries([...schema.matchAll(/vol\.Optional\("(\w+)"\): _amount\(([\d.]+), ([\d.]+)\)/g)].map((m) => [m[1]!, [Number(m[2]), Number(m[3])]]));
  assert.deepEqual(Object.keys(ranges).sort(), ["ao", "contrast", "dim", "floors", "hue", "lift", "sun"]);
  for (const [key, [low, high]] of Object.entries(ranges)) {
    for (const [given, kept] of [[-9, low], [99, high]] as const) {
      const inPalette = ["contrast", "hue", "lift"].includes(key);
      const style = cleanOwnStyle({ id: "my_a", name: "a", base: "day", natural: !inPalette, ...(inPalette ? { palette: { line: "#111111", dark: "#222222", light: "#eeeeee", [key]: given } } : { [key]: given }) });
      assert.equal((inPalette ? style!.palette : style)![key as never], kept, key);
    }
  }
});

test("each style that comes with Home 3D has a small picture of its own (#856)", () => {
  assert.equal(new Set(STYLES.map((s) => JSON.stringify(swatch(s)))).size, STYLES.length);
});
