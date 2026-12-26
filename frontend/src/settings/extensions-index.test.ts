// The Settings search also finds what lives on the Extensions tab (#302): its cards and main rows have search words
// like the settings do, a hit says it is on the Extensions tab, and opening one asks the tab to scroll to its card.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { englishTable } from "../i18n.ts";
import type { HomeAssistant } from "../types.ts";
import { SEASON_IDS } from "../season-ids.ts";
import { extensionAnchor } from "./extension-anchor.ts";
import { EXTENSION_ENTRIES, extensionLabel, HOLIDAYS, PLACE_NAMES, type ExtensionEntry } from "./extensions-index.ts";
import * as finder from "./find.ts";
import type { SettingsEnv } from "./registry.ts";
import { SEARCH_WORDS } from "./search-words.ts";
import { sampleBuilding } from "./settings.fixture.ts";
import * as results from "./search-results.ts";

const en = englishTable() as Record<string, string>;
const text = (k: string) => en[k] ?? k;
const TAB = EXTENSION_ENTRIES.filter((e) => !e.at);
const searchExtensions = (q: string, t: (k: string) => string): ExtensionEntry[] => finder.find(q, { building: null, hass: undefined, prefs: { get: () => null, set: () => undefined } } as unknown as SettingsEnv, t, SEARCH_WORDS, EXTENSION_ENTRIES, (g) => t(PLACE_NAMES[g]!)).places.filter((e) => !e.at);
const anchors = (q: string) => searchExtensions(q, text).map((e) => e.anchor);

test("every entry has 3 to 15 plain English words, none repeated, and names that exist", () => {
  assert.ok(EXTENSION_ENTRIES.length > 20);
  for (const e of EXTENSION_ENTRIES) {
    const name = extensionLabel(e, text);
    assert.ok(e.words.length >= 3 && e.words.length <= 15, `${name} has ${e.words.length} words`);
    assert.equal(new Set(e.words).size, e.words.length, `${name} repeats a word`);
    for (const w of e.words) assert.match(w, /^[a-z]+(-[a-z]+)?$/, `${name}: "${w}"`);
    for (const k of e.label) assert.ok(en[k], `${k} is a text key`);
  }
});

test("the Settings page only imports the index's type, so the index stays in the search chunk", () => {
  const page = readFileSync(new URL("./settings-page.ts", import.meta.url), "utf8");
  assert.ok(!/^import \{[^}]*\} from "\.\/(extensions-index|search-words)\.ts"/m.test(page));
});

test("every anchor is a part of the Extensions tab, marked with data-ext", () => {
  const src = ["extensions", "season-dates"].map((f) => readFileSync(new URL(`../components/${f}.ts`, import.meta.url), "utf8")).join("");
  for (const a of new Set(TAB.map((e) => e.anchor))) {
    const season = /^season:(.+)$/.exec(a);
    if (season) assert.ok(SEASON_IDS.includes(season[1] as never), a);
    // on a section, or handed to a row
    else assert.ok(src.includes(`data-ext="${a}"`) || src.includes(`ext: "${a}"`) || src.includes(`, "${a}")`), `${a} is marked on the tab`);
  }
  assert.ok(src.includes("data-ext=${`season:${v.id}`}"), "each holiday's dates are marked");
});

test("'holiday dates' finds the holidays' dates, which only the Extensions tab has", () => {
  assert.ok(anchors("holiday dates").includes("holidays"));
  assert.ok(anchors("holidays").includes("holidays"));
  assert.equal(extensionLabel(searchExtensions("holiday dates", text)[0], text), "Holidays · Dates");
});

test("the index lists the same holidays as the calendar", () => {
  assert.deepEqual(HOLIDAYS, [...SEASON_IDS]);
});

test("each holiday is found by its name with 'dates', and opens at its own row", () => {
  assert.ok(anchors("christmas dates").includes("season:christmas"));
  assert.deepEqual(anchors("halloween date"), ["season:halloween"]);
  for (const id of SEASON_IDS) assert.ok(anchors(`${text(`season_name_${id}`)} dates`).includes(`season:${id}`), id);
});

test("the other cards are found by their words", () => {
  const cases: [string, string][] = [
    ["pet eyes", "pets"],
    ["fur colour", "pets"],
    ["update how often", "updates"],
    ["github", "from"],
    ["upload zip", "from"],
    ["translation", "languages"],
    ["custom furniture", "items"],
    ["extension settings", "modules"],
    ["fun extras", "fun"],
    ["style", "styles"],
    ["import style", "styles"],
    ["style packs", "styles"],
    ["share my styles", "make"],
    ["more languages", "languages"],
    ["start a language", "make"],
    ["check my pack", "make"],
  ];
  for (const [q, a] of cases) assert.ok(anchors(q).includes(a), `${q} finds ${a}`);
  assert.deepEqual(anchors("zzzz"), []);
  assert.deepEqual(anchors("  "), []);
});

test("the old fun page's settings open the tab at their card", () => {
  assert.equal(extensionAnchor("seasons.easter"), "season:easter");
  assert.equal(extensionAnchor("halloween.ghost"), "season:halloween");
  assert.equal(extensionAnchor("pets.list"), "pets");
  assert.equal(extensionAnchor("easter_eggs"), "fun");
  assert.equal(extensionAnchor("units"), null);
  assert.equal(extensionAnchor(null), null);
});

// ---- the page

const { SettingsPage } = await import("./settings-page.ts");

function flat(v: unknown): string {
  if (v === null || v === undefined || typeof v === "symbol" || typeof v === "boolean") return "";
  if (Array.isArray(v)) return v.map(flat).join("");
  if (typeof v === "object" && "strings" in (v as object)) {
    const r = v as { strings: readonly string[]; values: unknown[] };
    return r.strings.map((s, i) => s + (i < r.values.length ? flat(r.values[i]) : "")).join("");
  }
  if (typeof v === "function") return "";
  return String(v);
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function page(editor = true): Promise<any> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const p = new (SettingsPage as any)();
  p._results = results; // as the search box loads it
  p.hass = { language: "en", user: { id: "u1", is_admin: editor, name: "x" }, states: {}, connection: {}, callWS: async () => ({}), callService: async () => ({}) } as unknown as HomeAssistant;
  p.building = sampleBuilding();
  p.canEdit = editor;
  p.t = text;
  p.homeName = "Sample Home";
  p._extIndex = await import("./extensions-index.ts");
  p._find = finder;
  p._words = SEARCH_WORDS;
  return p;
}

const key = (k: string) => ({ key: k, preventDefault: () => undefined, stopPropagation: () => undefined }) as unknown as KeyboardEvent;

test("a search hit on the Extensions tab says so, and Enter opens the tab at its card", async () => {
  const p = await page();
  p._query = "holiday dates";
  p.willUpdate(new Map());
  const out = flat(p.render());
  assert.ok(out.includes("Holidays · Dates"));
  assert.ok(out.includes(`${text("ext_tab")} ›`), "the card is headed by the Extensions tab");
  assert.match(out, /data-ext-hit="?holidays/);
  const events: { action: string; focus?: string | null }[] = [];
  p.dispatchEvent = (e: CustomEvent) => (events.push(e.detail), true);
  p.searchKey(key("Enter"));
  assert.equal(events.length, 1);
  assert.equal(events[0].action, "extensions");
  assert.equal(events[0].focus, "holidays");
  assert.equal(p._query, "");
});

test("the arrow keys walk from the settings on to the Extensions hits", async () => {
  const p = await page();
  p._query = "pets";
  p.willUpdate(new Map());
  const settingsHits = p.hits("pets").length;
  assert.ok(settingsHits > 0 && p.found("pets").places.length > 0);
  p._cursor = 0;
  for (let i = 0; i < settingsHits; i++) p.searchKey(key("ArrowDown"));
  assert.equal(p._cursor, settingsHits, "the first Extensions hit");
  assert.match(flat(p.render()), new RegExp(`id="?st-hit-${settingsHits}`));
  p.searchKey(key("ArrowUp"));
  assert.equal(p._cursor, settingsHits - 1);
});

test("people who cannot edit do not get Extensions hits (they have no such tab)", async () => {
  const p = await page(false);
  assert.deepEqual(p.found("holiday dates").places, []);
  assert.ok(p.found("screenshot").places.length > 0, "what the menu of the 3D view does is for everyone");
  assert.deepEqual(p.found("roof").places, [], "the editor is not");
});

test("a hit on a setting of the old fun page opens the Extensions tab, naming the setting", async () => {
  const p = await page();
  const events: { id: string | null }[] = [];
  p.dispatchEvent = (e: CustomEvent) => (events.push(e.detail), true);
  p.open("fun", "seasons.easter");
  p.open("fun", "pets.list");
  p.open("fun");
  // the page names the setting; the panel turns it into the card (extensionAnchor, above)
  assert.deepEqual(events.map((e) => e.id ?? null), ["seasons.easter", "pets.list", null]);
});

test("the styles are found first by their own name, and lead to their page (#861)", async () => {
  const p = await page();
  for (const q of ["style", "Styles"]) assert.equal(p.hits(q)[0].id === "styles" || p.hits(q)[0].section === "look", true, q);
  for (const q of ["styles", "own style", "import style", "style pack", "edit style", "add style", "style file"]) assert.ok(p.hits(q).some((s: { id: string }) => s.id === "styles"), q);
  const events: { action: string }[] = [];
  p.dispatchEvent = (e: CustomEvent) => (events.push(e.detail), true);
  p.act(p.hits("styles").find((s: { id: string }) => s.id === "styles"), "styles");
  assert.equal(events[0].action, "styles");
});

test("on a phone the topic choice leads to Extensions too, and stays on its topic (#861)", async () => {
  const p = await page();
  const events: { action: string }[] = [];
  p.dispatchEvent = (e: CustomEvent) => (events.push(e.detail), true);
  const target = { value: "+extensions" };
  p.pickTopic({ target });
  assert.equal(events[0].action, "extensions");
  assert.equal(target.value, p._section);
  assert.ok(!flat((await page(false)).render()).includes("+extensions"), "not for people who cannot edit");
});
