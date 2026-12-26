import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import { englishTable } from "../i18n.ts";
import { lateEnglish } from "../i18n-late.ts";
import { cleanOwnStyle, STYLES, type CustomStyle } from "../looks.ts";
import { readZip } from "../import/zip.ts";
import { checkPack, openFiles, type RawFile } from "./check-pack.ts";
import { cleanStrings, hasWords, languageCodes, openKeys, PROTECTED, reportOf, workFile, type Table } from "./language-work.ts";
import { editorSettings, languagePackFiles, packIdOf, styleEntry, styleIdOf, stylePackFiles, type Details } from "./pack-files.ts";
import { packFaults, packIdFault, usualCode } from "./pack-rules.ts";
import { noteOf, placeOf } from "./text-notes.ts";
import { PAGE_TEXTS, translatePage } from "./translate-page.ts";
import { writeZip } from "./zip-write.ts";

const ENGLISH: Table = { ...englishTable(), ...lateEnglish };
const root = new URL("../../../", import.meta.url);
const json = (path: string): any => JSON.parse(readFileSync(new URL(path, root), "utf8"));
const bytes = (files: Record<string, string>): RawFile[] => Object.entries(files).map(([path, text]) => ({ path, data: new TextEncoder().encode(text) }));
const about = (more: Partial<Details> = {}): Details => ({ id: "ada.looks", name: "Harbour looks", publisher: "Ada", description: "", release: 1, note: "", ...more });
const own = (more: Partial<CustomStyle>): CustomStyle => ({ id: "my_x", name: "X", base: "neon", ...more }) as CustomStyle;
const texts = (kind: string): string[] => readdirSync(new URL("frontend/src/make-pack/", root)).filter((f) => f.endsWith(".ts") && !f.endsWith(".test.ts")).flatMap((f) => [...readFileSync(new URL(`frontend/src/make-pack/${f}`, root), "utf8").matchAll(new RegExp(kind, "g"))].map((m) => m[1]!));

test("every text the dialogs name is there, and none is left over", () => {
  const used = new Set([...texts('"(mp_[a-z_]+)"'), ...PAGE_TEXTS.map((k) => `mp_page_${k}`), ...["comma", "extra", "quote", "colon", "end", "sign", "break", "mark"].map((k) => `mp_json_${k}`), ...["line", "faces", "background"].map((k) => `mp_contrast_${k}`), "mp_share_styles", "mp_start_language", "mp_check"]);
  assert.deepEqual([...used].filter((k) => !(k in ENGLISH)), []);
  assert.deepEqual(Object.keys(ENGLISH).filter((k) => k.startsWith("mp_") && !used.has(k)), []);
});

test("every text somebody may translate says where it shows, and the editors' schema says the same", () => {
  const schema = json("schemas/strings.schema.json").properties as Record<string, { title: string; description?: string; deprecationMessage?: string }>;
  const open = new Set(openKeys(ENGLISH));
  assert.deepEqual([...open].filter((k) => !placeOf(k)), []);
  assert.deepEqual(Object.keys(schema).sort(), Object.keys(ENGLISH).sort());
  assert.deepEqual(Object.keys(ENGLISH).filter((k) => schema[k]!.title !== ENGLISH[k] || (open.has(k) ? schema[k]!.description !== noteOf(k, ENGLISH[k]!) : !schema[k]!.deprecationMessage)), []);
});

test("an own style becomes a pack that Home 3D takes, and looks the same from there", () => {
  const packed = readdirSync(new URL("packs/", root)).filter((f) => f.startsWith("amluto.style-")).flatMap((f) => json(`packs/${f}/styles.json`).styles);
  const styles = [...STYLES, ...packed].filter((s) => s.palette || s.natural).map((s, i) => cleanOwnStyle({ ...s, id: `my_${i}`, name: `Look ${i}`, bg: s.bg ?? ["#101418", "#181c24"] })!);
  styles.push(own({ palette: { line: "#6fd3e8", dark: "#10222c", light: "#8fb3c4", hue: 0.123456, lift: 0.1, contrast: 2.5 }, ao: 0.3, signal: false, shadows: false, sun: 0.4 }));
  assert.ok(styles.length > 12);
  const picked = styles.map((s, i) => ({ own: s, id: `look_${i}`, names: { en: `Look ${i}` } }));
  const files = stylePackFiles(about(), picked);
  assert.deepEqual(Object.keys(files), ["ada.looks/pack.json", "ada.looks/styles.json", "ada.looks/LICENSE", "ada.looks/README.md"]);
  const checked = checkPack(bytes(files));
  assert.deepEqual([checked.kind, checked.faults.filter((f) => f.code !== "style_contrast"), checked.packs], ["style", [], 1]);
  assert.equal(checked.styles.length, styles.length);
  // what is drawn: the two that draw nothing are left out
  const drawn = (s: any) => { const { id, name, shadows, sun, ...rest } = s; const c = cleanOwnStyle({ ...rest, id: "my_y", name: "Y" })! as any; delete c.shadows; delete c.sun; if (c.palette) c.palette.hue = Math.round(c.palette.hue * 1000) / 1000; return c; };
  styles.forEach((s, i) => assert.deepEqual(drawn(checked.styles[i]), drawn(s)));
  assert.equal("shadows" in styleEntry(picked.at(-1)!) || "sun" in styleEntry(picked.at(-1)!), false);
});

test("ids are made from the names, and are valid", () => {
  assert.equal(packIdOf("Ada L.", "Harbour looks", "style"), "ada-l.harbour-looks");
  assert.equal(packIdOf("", "", "language"), "yourname.language");
  for (const [who, what] of [["Ada", "x"], ["Zoë Müller", "Größe & Licht"], ["李", "风格"], ["a".repeat(60), "b".repeat(60)]]) assert.equal(packIdFault(packIdOf(who!, what!, "style")), null, who);
  assert.deepEqual([styleIdOf("Alter Hafen"), styleIdOf("Alter Hafen", ["alter_hafen"]), styleIdOf("风格")], ["alter_hafen", "alter_hafen_2", "style_1"]);
});

test("a ZIP file of a pack opens again, with the help for editors beside it", async () => {
  const files = { ...languagePackFiles(about({ id: "ada.lang-eo", language: "eo" }), { room: "Ĉambro" }, "Esperanto", 0), ...editorSettings() };
  const zip = await writeZip(files);
  assert.deepEqual(readZip(zip).map((e) => e.name), Object.keys(files));
  const opened = await openFiles([{ name: "ada.lang-eo.zip", arrayBuffer: async () => zip.buffer.slice(zip.byteOffset, zip.byteOffset + zip.byteLength) as ArrayBuffer }]);
  const checked = checkPack(opened);
  assert.deepEqual([checked.kind, checked.faults, checked.strings], ["language", [], { room: "Ĉambro" }]);
  for (const s of (JSON.parse(files[".vscode/settings.json"]!) as any)["json.schemas"]) assert.equal(json(`schemas/${s.url.split("/").pop()}`).$id, s.url);
});

test("the work file is a valid pack from the start, open texts first, without the texts of Home 3D alone", () => {
  const now = { room: "Ĉambro", undo: "Malfari" };
  const work = workFile(ENGLISH, now);
  const keys = Object.keys(work);
  assert.deepEqual(keys.filter((k) => PROTECTED.has(k)), []);
  assert.equal(keys.length, openKeys(ENGLISH).length);
  assert.ok(keys.indexOf("room") > keys.indexOf("floor") && keys.indexOf("room") > keys.indexOf(Object.keys(ENGLISH).findLast((k) => !PROTECTED.has(k) && hasWords(ENGLISH[k]!))!));
  const checked = checkPack(bytes(languagePackFiles(about({ id: "ada.lang-eo", language: "eo" }), work, "Esperanto", 0)));
  assert.deepEqual([checked.faults, checked.textFaults], [[], []]);
  const report = reportOf(work, ENGLISH);
  assert.deepEqual([report.done, report.percent, report.placeholders, report.protected, report.unknown, report.long], [2, 0, [], [], [], []]);
  // what is shared holds the translated ones alone: signs and numbers are the same without it
  assert.deepEqual(Object.entries(cleanStrings(work, ENGLISH, new Set(), false)), Object.entries(now).sort(([a], [b]) => Object.keys(ENGLISH).indexOf(a) - Object.keys(ENGLISH).indexOf(b)));
});

test("the report names what does not work, and it is left out of the pack", () => {
  const secret = [...PROTECTED][0]!;
  const strings = { room: "Ĉambro", floor: "Floor", floor_lights: "lampoj", settings: "", [secret]: "Jes", no_such_text: "x", undo: "u".repeat(31) };
  const r = reportOf(strings, ENGLISH, new Set(["settings"]));
  assert.deepEqual([r.done, r.same, r.placeholders, r.protected, r.unknown, r.long], [2, ["floor"], [{ key: "floor_lights", missing: ["n"], extra: [] }], [secret], ["no_such_text"], ["undo"]]);
  assert.equal(reportOf(strings, ENGLISH, new Set(["settings"]), true).done, 3);
  assert.deepEqual(Object.keys(cleanStrings(strings, ENGLISH, new Set(["settings"]), false)).sort(), ["room", "undo"]);
  assert.ok("floor" in cleanStrings(strings, ENGLISH, new Set(["settings"]), true));
  // a language that Home 3D has: only what is worded in another way
  assert.deepEqual(cleanStrings(strings, ENGLISH, new Set(["settings"]), false, { room: "Ĉambro", undo: "Malfari", floor: "Etaĝo" }), { floor: "Floor", undo: strings.undo });
  // all of our own packs' texts are translated or the same on purpose, with their placeholders
  const it = json("packs/amluto.lang-it/strings.json") as Table;
  const full = reportOf(it, ENGLISH, new Set(), true);
  assert.deepEqual([full.placeholders, full.unknown], [[], []]);
});

test("files that are not what they should be say so, with the line", () => {
  const pack = `${JSON.stringify({ format: "home3d-pack", version: 2, kind: "language", language: "eo", id: "ada.lang-eo", name: "Esperanto", publisher: "Ada", licence: "MIT", release: 1 }, null, 2)}\n`;
  const of = (strings: string, more: Record<string, string> = {}) => checkPack(bytes({ "x/pack.json": pack, "x/strings.json": strings, ...more }));
  const said = (c: ReturnType<typeof of>) => c.faults.map((f) => [f.file, f.text, f.line]);
  assert.deepEqual(said(of('{\n  "room": "a"\n  "floor": "b"\n}')), [["strings.json", "mp_json_comma", 3]]);
  assert.deepEqual(said(of('\ufeff{"room": "a"}')), [["strings.json", "mp_encoding", undefined]]);
  assert.deepEqual(said(of('{"room": "a"}', { "x/photo.png": "" })).map((f) => f[1]), ["mp_extra_files"]);
  assert.deepEqual(said(checkPack(bytes({ "x/pack.json": pack }))), [["strings.json", "mp_no_file", undefined]]);
  assert.deepEqual(said(checkPack(bytes({ "x/readme.txt": "" }))), [["pack.json", "mp_no_pack", undefined]]);
  // one text that cannot be used does not stop the others
  const c = of('{\n  "room": "",\n  "floor": "Etaĝo",\n  "floor": "Etaĝo 2"\n}');
  assert.deepEqual([c.faults, c.textFaults.map((f) => [f.at, f.line]), c.twice], [[], [["room", 2]], ["floor"]]);
  // the strings.json that translate.html saves, on its own
  const lone = checkPack(bytes({ "strings (2).json": '{"room": "Ĉambro"}' }), () => JSON.parse(pack));
  assert.deepEqual([lone.faults, lone.kind, lone.strings], [[], "language", { room: "Ĉambro" }]);
});

test("languages to choose from have the code Home Assistant uses", () => {
  const codes = languageCodes((c) => c);
  assert.ok(codes.includes("eo") && codes.includes("zh-hant") && !codes.includes("en"));
  assert.deepEqual(codes.filter((c) => usualCode(c) !== null), []);
  assert.deepEqual(["ukr", "no", "iw", "deu", "eo"].map(usualCode), ["uk", "nb", "he", "de", null]);
  // no screen asks for the long code, so a pack made by hand with it would never show
  const pack = { format: "home3d-pack", version: 2, kind: "language", id: "ada.lang-cy", name: "Cymraeg", publisher: "Ada", licence: "MIT" };
  assert.deepEqual(packFaults({ ...pack, language: "cy" }), []);
  assert.deepEqual(packFaults({ ...pack, language: "cym" }).map((f) => [f.text, f.vars?.code]), [["mp_lang_usual", "cy"]]);
});

test("translate.html stands on its own and keeps hostile texts as texts", () => {
  const page = translatePage({ id: "ada.lang-ar", language: "ar", name: 'Arabic </title><script>alert(1)</script>', english: { ...ENGLISH, room: "</script><script>alert(2)</script>" }, now: {}, t: (k, v) => (ENGLISH[k] ?? k).replace("{language}", String(v?.language ?? "{language}")), shown: "en" });
  assert.equal(page.match(/<script/g)!.length, 2);
  assert.ok(!/\b(?:src|href)=/.test(page.replace(/a\.href = url/, "")), "nothing is loaded from elsewhere");
  const data = JSON.parse(/id="data">([\s\S]*?)<\/script>/.exec(page)![1]!);
  assert.equal(data.dir, "rtl");
  assert.equal(data.rows.length + Object.keys(data.rest).length, openKeys(ENGLISH).length);
  // the script is written as text here: it must at least be one a browser can read
  const script = /<script>([\s\S]*?)<\/script>\s*<\/body>/.exec(page)![1]!;
  assert.throws(() => runInNewContext(script, {}), (e: Error) => e.name === "ReferenceError");
});
