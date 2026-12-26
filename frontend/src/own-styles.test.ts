// Own styles (#838): the three colours a person picks, the file a style is kept in, and what the Styles page does with one.

import assert from "node:assert/strict";
import { afterEach, mock, test } from "node:test";
import { cleanOwnStyle, STYLES, type CustomStyle } from "./looks.ts";
import { colourOf, isLight, paletteOf, showsBackground, toHex, toHsl, turned, withColour } from "./style-colours.ts";
import { MAX_STYLE_FILE, readStyles, sameStyle, styleFile } from "./style-file.ts";

/** How bright a colour looks, 0 to 1. */
const luma = (hex: string): number => [0.2126, 0.7152, 0.0722].reduce((sum, w, i) => sum + w * (parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) / 255) ** 2.2, 0);

const kept = new Map<string, string>();
Object.assign(globalThis, { localStorage: { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) } });
(globalThis as Record<string, unknown>).window ??= { dispatchEvent: () => true };
const { Fp3dStylesDialog } = await import("./components/styles-dialog.ts");
const { undoNow } = await import("./undo-bar.ts");

const own = (patch: Partial<CustomStyle> = {}): CustomStyle => cleanOwnStyle({ id: "my_a", name: "Harbour", base: "neon", palette: { line: "#6fd3e8", dark: "#10222c", light: "#8fb3c4", hue: 0.2, lift: 0.1, contrast: 2.5 }, ...patch } as CustomStyle)!;

test("a colour goes to the sliders and back", () => {
  for (const hex of ["#000000", "#ffffff", "#808080", "#6fd3e8", "#c2412e", "#0a1a2a", "#fbfbf9"]) assert.equal(toHex(toHsl(hex)), hex);
});

test("one colour of the house stands for both of its surfaces, and the lines keep theirs", () => {
  for (const base of ["neon", "blueprint", "day", "realistic"] as const) {
    const s = own({ base, palette: null });
    const next = { ...s, ...withColour(s, "house", "#7a4fd0") };
    assert.equal(colourOf(next, "house"), "#7a4fd0");
    assert.ok(luma(next.palette!.dark) < luma(next.palette!.light), base);
    assert.equal(next.palette!.line, paletteOf(s).line);
    assert.ok(next.palette!.hue <= 0.15, "the furniture takes the colour too");
    assert.equal(colourOf({ ...s, ...withColour(s, "bg", "#203040") }, "bg"), "#203040");
  }
  // from wood to a colour: it is a palette then
  const wood = own({ natural: true, palette: null });
  assert.equal(cleanOwnStyle({ ...wood, ...withColour(wood, "house", "#7a4fd0") })!.natural ?? false, false);
});

test("Light makes a light style of the same hues, Dark a dark one", () => {
  const dark = own({ bg: ["#04090c", "#0b1a22"] });
  const light = { ...dark, ...turned(dark, true) } as CustomStyle;
  assert.ok(isLight(light.base) && !isLight(dark.base));
  assert.ok(luma(light.palette!.light) > 0.8 && luma(light.bg![1]) > 0.6 && luma(light.palette!.line) < 0.2);
  assert.ok(Math.abs(toHsl(light.palette!.line).h - toHsl(dark.palette!.line).h) < 4);
  assert.deepEqual(turned(dark, false), {});
  const again = { ...light, ...turned(light, false) } as CustomStyle;
  assert.ok(luma(again.palette!.light) < 0.2 && luma(again.palette!.line) > 0.25);
  // evening light belongs to wood in the dark
  const wood = own({ base: "day", natural: true, palette: null });
  assert.ok(turned(wood, false).dim! > 0);
  assert.ok(showsBackground({ ...wood, ...turned(wood, false) } as CustomStyle) && !showsBackground(wood));
});

test("a style comes back from its file as it was, with an id of its own", async () => {
  const all = [own(), own({ palette: null, natural: true, floors: 0, cutDark: false, dim: 0.4, bg: ["#1c140e", "#33241a"] }), own({ palette: null, natural: true, floors: 0.6, cutDark: true }), own({ palette: null, signal: false, ao: 0.3, name: "Größe & 港" })];
  for (const s of all) {
    const file = styleFile(s, "de-AT");
    assert.match(file.name, /^[a-z0-9_]+\.style\.json$/);
    const [back, ...more] = readStyles(await file.text(), "de");
    assert.equal(more.length, 0);
    assert.ok(sameStyle(back!, s), s.name);
    assert.notEqual(back!.id, s.id);
  }
});

test("what is no style file gives nothing; a style file of somebody else is cleaned", () => {
  for (const bad of ["", "{", "null", "[]", "{}", '{"styles":{}}', '{"styles":[null,1,{"name":"x"}]}', '{"floors":[]}']) assert.deepEqual(readStyles(bad, "en"), [], bad);
  const [s] = readStyles('\uFEFF{"styles":[{"id":"x","name":{"en":"Mine","de":"Meiner"},"base":"neon","ao":99,"bg":["url(evil)","#000"],"script":"x"}]}', "de");
  assert.equal(s!.name, "Meiner");
  assert.ok(s!.ao! <= 0.7 && !("script" in s!));
  assert.deepEqual(s!.bg, ["#202020", "#101010"]);
});

// ---------------------------------------------------------------------------------------------------- the page

// its methods are private: the test calls them as the buttons do
type Page = any;
function page(styles: CustomStyle[] = [], theme: string | null = "blueprint"): { p: Page; sent: string[] } {
  kept.clear();
  if (theme) kept.set("home3d.theme", theme);
  const p = new Fp3dStylesDialog() as Page;
  const sent: string[] = [];
  p.canEdit = true;
  p.styles = styles;
  p.current = theme && theme !== "auto" ? theme : "neon";
  p.dispatchEvent = (e: Event) => (sent.push(e.type), true);
  return { p, sent };
}
const theme = (): string | undefined => kept.get("home3d.theme");
afterEach(() => mock.restoreAll());

test("Make your own starts from the style that is on, under a name nobody has", () => {
  const { p } = page([own({ name: "My style" })]);
  p.make();
  assert.equal(p._work.now.base, "blueprint");
  assert.equal(p._work.now.name, "My style 2");
  assert.equal(p.changed, false);
});

test("Save puts the style first and on; Undo takes it back, also later", () => {
  const { p, sent } = page([own()], "auto");
  p.make();
  p.set("house", withColour(p._work.now, "house", "#7a4fd0"));
  p.save();
  assert.deepEqual(p.styles.map((s: CustomStyle) => s.name), ["My style", "Harbour"]);
  assert.equal(theme(), p.styles[0].id);
  assert.equal(p._open, p.styles[0].id, "what one can do with it is in sight");
  assert.equal(p._work, null);
  assert.ok(sent.includes("styles-change") && sent.includes("view-change"));
  assert.equal(undoNow(), true);
  assert.deepEqual(p.styles.map((s: CustomStyle) => s.name), ["Harbour"]);
  assert.equal(theme(), "auto", "the automatic choice is back, not the style it showed");
});

test("leaving asks once when something changed, and not when nothing did", () => {
  const { p, sent } = page();
  p.make();
  p.leave("away");
  assert.ok(sent.includes("styles-close"));
  p.make();
  p.set("name", { name: "Attic" });
  p.leave("away");
  assert.equal(p._asking, "away");
  assert.ok(p._work, "it is still there");
  p.leave("away");
  assert.ok(p._work, "a second ✕ throws nothing away");
  p.drop("away");
  assert.equal(p._work, null);
  assert.deepEqual(p.styles, []);
});

test("a slider pulled along is one step of Undo; Dark and back brings the style as it was", () => {
  const { p } = page([own()], "my_a");
  p.edit(p.styles[0]);
  for (const c of ["#111111", "#222222", "#333333"]) p.set("house:l", withColour(p._work.now, "house", c));
  assert.equal(p._work.steps.length, 1);
  p.undo();
  assert.equal(p.changed, false);
  p.side(true);
  assert.equal(p._work.now.base, "day");
  p.side(false);
  assert.equal(p.changed, false);
});

test("Delete of the style that is on goes to its look; Undo brings back both", () => {
  const { p } = page([own({ id: "my_b", name: "B" } as never), own()], "my_a");
  p.bin(p.styles[1]);
  assert.equal(theme(), "neon");
  assert.equal(p.styles.length, 1);
  undoNow();
  assert.deepEqual(p.styles.map((s: CustomStyle) => s.id), ["my_b", "my_a"]);
  assert.equal(theme(), "my_a");
});

const pick = (p: Page, text: string | Uint8Array, name = "x.json") => p.openFile({ target: { files: [new File([text as BlobPart], name)], value: "x" } } as never);

test("after Undo of a delete the row of the style is open again", () => {
  const s = own({ id: "my_a" });
  const { p } = page([s], "my_a");
  p._open = "my_a";
  p.bin(s);
  assert.notEqual(p._open, "my_a");
  undoNow();
  assert.equal(p._open, "my_a");
});

test("a quick pull down on a style in work makes room for the house first; the next one leaves", () => {
  const { p, sent } = page();
  p.make();
  Object.defineProperty(p, "box", { value: { style: { removeProperty() {} } } });
  Object.defineProperty(p, "heights", { value: () => [["low", 300]] });
  p.puller.o.close();
  assert.equal(p._height, "low");
  assert.ok(p._work && !sent.includes("styles-close"));
  p.puller.o.close();
  assert.ok(sent.includes("styles-close"));
});

test("Open a style file adds it first and puts it on; the same file again only puts it on", async () => {
  const { p } = page([own({ id: "my_b", name: "B" } as never)]);
  const file = await styleFile(own(), "en").text();
  await pick(p, file);
  assert.deepEqual(p.styles.map((s: CustomStyle) => s.name), ["Harbour", "B"]);
  assert.equal(theme(), p.styles[0].id);
  kept.set("home3d.theme", "day");
  await pick(p, file);
  assert.equal(p.styles.length, 2);
  assert.equal(theme(), p.styles[0].id);
});

test("a wrong file changes nothing and is said", async () => {
  const { p } = page();
  for (const bad of ["hello", '{"floors":[]}', new Uint8Array(MAX_STYLE_FILE + 1)]) {
    p._said = null;
    await pick(p, bad);
    assert.equal(p._said.bad, true);
    assert.match(p._said.text, /no style file/);
    assert.deepEqual(p.styles, []);
  }
});

test("the plan is full: nothing is lost, and it is said", async () => {
  const { p } = page(Array.from({ length: 40 }, (_, i) => own({ id: `my_${i}`, name: `S${i}` } as never)));
  await pick(p, await styleFile(own(), "en").text());
  assert.equal(p.styles.length, 40);
  assert.match(p._said.text, /40/);
});

test("every shipped style makes a start one can change", () => {
  for (const s of STYLES) {
    const { p } = page([], s.id);
    p.make();
    assert.ok(cleanOwnStyle(p._work.now), s.id);
    assert.ok(/^#[0-9a-f]{6}$/.test(colourOf(p._work.now, "house")), s.id);
  }
});
