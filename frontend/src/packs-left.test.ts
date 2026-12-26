// The message about the packs that no longer come with Home 3D (#729), and the box of an item whose pack went (#730).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { afterEach, test } from "node:test";
import type { Building } from "./model.ts";

const g = globalThis as Record<string, unknown>;
for (const k of ["VIEWER", "EDITOR", "LOCATE", "ITEMS", "LANG", "PLAN2D", "FUN", "VOICE", "TIMETRAVEL", "CARD_EDITOR", "SETTINGS"]) g[`__FP3D_${k}_HASH__`] = "test";
g.__FP3D_VERSION__ = "0";
g.window ??= {};
Object.assign(g.window as object, { addEventListener: () => undefined, removeEventListener: () => undefined });
g.location = { search: "", hash: "", pathname: "/home_3d" };
g.history = { state: null, replaceState: () => undefined, pushState: () => undefined };
const kept = new Map<string, string>();
const watchers: (() => void)[] = [];
g.localStorage = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) };
afterEach(() => {
  kept.clear();
  endLeftRun();
  forgetPackIndex();
  for (const release of watchers.splice(0)) release();
});

const { Floorplan3dPanel } = await import("./panel.ts");
const { endLanguageOffer, languageOffer, loadLanguage } = await import("./i18n.ts");
const { favouriteTypes, packOf, packsToAdd } = await import("./packs-left.ts");
const { endLeftRun, LEFT_DONE_MS, leftRun } = await import("./packs-left-add.ts");
const { loadLeftPart } = await import("./load-parts.ts");
await loadLeftPart();
const { forgetPackIndex } = await import("./pack-index.ts");
const SHA = "a".repeat(40);
const settled = () => new Promise((r) => setTimeout(r, 5));
/** Until when GitHub asks to wait. */
const UNTIL = new Date(2026, 11, 24, 13, 20).getTime() / 1000;
/** The pack list and the installs, as Home Assistant answers them; `fail`: the packs that do not come. */
const answers = (fail: Record<string, string> = {}, listed = ["amluto.unifi", "amluto.makers", "amluto.festive", "amluto.lang-sv"]) => async (m: { type: string; packs?: { pack_id: string; commit: string; confirmed: string[] }[] }) => {
  calls.push(m.type === "home_3d/packs/install_many" ? `add ${m.packs!.map((p) => p.pack_id)}` : m.type);
  if (m.type === "home_3d/packs/index") {
    if (fail.index) throw { code: fail.index, message: fail.index === "rate_limited" ? String(UNTIL) : "x" };
    return { packs: listed.map((id) => ({ id, name: id, url: `https://github.com/a/b/tree/${SHA}/packs/${id}`, commit: SHA })) };
  }
  if (m.type === "home_3d/packs/install_many") return { results: m.packs!.map((p) => (fail[p.pack_id] ? { pack_id: p.pack_id, ok: false, error: { code: fail[p.pack_id], message: fail[p.pack_id] === "rate_limited" ? String(UNTIL) : "x" } } : { pack_id: p.pack_id, ok: true, pack: {} })) };
  if (m.type === "home_3d/packs/write") {
    const missing = fail.write ? (m.packs as unknown as string[]).filter((id) => id !== fail.kept) : [];
    return { missing, ...(missing.length ? { error: { code: fail.write, message: "x" } } : {}) };
  }
  return {};
};

const LEFT = { names: { "amluto.unifi": "UniFi", "amluto.makers": "Makers", "amluto.festive": "Festive & Christmas" }, used: ["amluto.makers"], ships: 9 };

function flat(v: unknown): string {
  if (v === null || v === undefined || typeof v === "symbol" || typeof v === "boolean" || typeof v === "function") return "";
  if (Array.isArray(v)) return v.map(flat).join("");
  if (typeof v === "object" && "_$litDirective$" in v) return flat((v as unknown as { values: unknown[] }).values.at(-1));
  if (typeof v === "object" && "strings" in v) {
    const r = v as unknown as { strings: readonly string[]; values: unknown[] };
    return r.strings.map((s, i) => s + (i < r.values.length ? flat(r.values[i]) : "")).join("");
  }
  return String(v);
}

/** The handlers of the buttons, in their order. */
function clicks(v: unknown, out: (() => void)[] = []): (() => void)[] {
  if (Array.isArray(v)) for (const x of v) clicks(x, out);
  else if (typeof v === "function") out.push(v as () => void);
  else if (v && typeof v === "object" && "values" in v) clicks((v as { values: unknown[] }).values, out);
  return out;
}

const calls: string[] = [];
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function panel(editor = true, tabletUsers: string[] = []): any {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const p = new (Floorplan3dPanel as any)();
  calls.length = 0;
  const callWS = async (m: { type: string }) => (calls.push(m.type), {});
  p.hass = { language: "en", user: { id: "u1", is_admin: editor, name: "x" }, states: {}, themes: { darkMode: true }, callWS, connection: { sendMessagePromise: callWS } };
  const floor = { id: "f0", name: "Ground", rooms: [], furniture: [], placements: [], openings: [], walls: [], height: 2.5, elevation: 0 };
  p.data.hass = p.hass;
  p.data.building = { floors: [floor], settings: { roof: { type: "none" }, tablet_users: tabletUsers } } as unknown as Building;
  p.data.canEdit = editor;
  p.data.packsLeft = LEFT;
  p.willUpdate(new Map());
  return p;
}
const notices = (p: { noticeList(clean: boolean): { key: string; body: unknown }[] }) => p.noticeList(false).filter((n) => /^(left|missing)/.test(n.key));

test("an editor reads that the home has not changed, with the packs it uses and three buttons", () => {
  kept.set("home3d.lib.fav", JSON.stringify(["pack:amluto.unifi:unifi_g5_turret", "sofa", 3]));
  const p = panel();
  const [left, ...more] = notices(p);
  assert.equal(more.length, 0);
  const text = flat(left!.body).replace(/\s+/g, " ");
  assert.match(text, /Your home has not changed\./);
  assert.match(text, /9 furniture packs, 4 styles and 5 languages/);
  // the pack of the plan first, then the one only a favourite is from
  assert.match(text, /2 packs[^<]*Makers, UniFi/);
  for (const words of ["Add these 2", "See all packs", "Not now"]) assert.ok(text.includes(words), words);
});

test("Home Assistant in Swedish: one message, in Swedish, with the language and the packs together (#791)", async () => {
  const left = JSON.parse(readFileSync(new URL("../../custom_components/home_3d/languages_left.json", import.meta.url), "utf8")).languages as Record<string, { id: string; name: string; texts: Record<string, string> }>;
  const answer = async (m: { type: string }) => (m.type === "home_3d/languages/get" ? { hash: "", offer: left.sv } : answers()(m));
  const p = panel();
  p.hass = { ...p.hass, language: "sv", callWS: answer };
  await loadLanguage("sv", p.hass);
  try {
    assert.equal(languageOffer()?.id, "amluto.lang-sv");
    const [notice, ...more] = notices(p);
    assert.equal(more.length, 0, "never two messages");
    const text = flat(notice!.body).replace(/\s+/g, " ");
    assert.match(text, /lang=sv/);
    for (const words of ["Makers", left.sv!.texts.lang_offer!, left.sv!.texts.lang_offer_add!, left.sv!.texts.left_later!]) assert.ok(text.includes(words), words);
    assert.doesNotMatch(text, /Your home has not changed|Not now/);
    // nothing but the language to offer: the same line without the packs
    p.data.packsLeft = null;
    const alone = flat(notices(p)[0]!.body);
    assert.ok(alone.includes(left.sv!.texts.lang_offer!) && !alone.includes(left.sv!.texts.left_title!));
    // a wall tablet and somebody who may only look see English, and no message
    for (const other of [panel(false), panel(true, ["u1"])]) assert.deepEqual(notices(other), []);
    // one press adds both, and the language is answered with them
    calls.length = 0;
    clicks((notice!.body as { values: unknown[] }).values)[0]!();
    await settled();
    assert.deepEqual(calls.filter((c) => c.startsWith("add")).sort(), ["add amluto.lang-sv", "add amluto.makers"]);
    assert.equal(leftRun()!.state, "added");
    assert.equal(languageOffer(), null);
  } finally {
    endLanguageOffer();
  }
});

test("one pack is said as one", () => {
  const text = flat(notices(panel())[0]!.body);
  assert.match(text, /Makers/);
  assert.doesNotMatch(text, /1 packs|these 1/);
});

test("nobody else sees it: not a viewer, not a wall tablet, not a home without such a pack", () => {
  assert.deepEqual(notices(panel(false)), []);
  assert.deepEqual(notices(panel(true, ["u1"])), []);
  const p = panel();
  p.data.packsLeft = { ...LEFT, used: [] };
  assert.deepEqual(notices(p), []);
  p.data.packsLeft = null;
  assert.deepEqual(notices(p), []);
});

const said = (p: unknown) => notices(p as never).map((n) => flat(n.body).replace(/\s+/g, " ")).join("");
/** Four packs to add, as after an update; `callWS` answers, and the panel is on the page. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function ready(callWS: any, editor = true, tabletUsers: string[] = []): any {
  const p = panel(editor, tabletUsers);
  p.hass = { ...p.hass, callWS };
  p.data.packsLeft = { ...LEFT, used: Object.keys(LEFT.names) };
  p.openPacks = (ask: { ids?: string[] } = {}) => calls.push(`open ${ask.ids ?? "all"}`);
  const view = p.leftNow();
  watchers.push(() => view.follow(false));
  return p;
}
const press = (p: unknown, n = 0) => clicks((notices(p as never)[0]!.body as { values: unknown[] }).values)[n]!();

test("Add these adds them at once, without the editor, shows how far it is, and says that it worked (#814)", async () => {
  const wait: (() => void)[] = [];
  const answer = answers();
  const p = ready(async (m: { type: string }) => {
    if (m.type === "home_3d/packs/install_many") await new Promise<void>((r) => wait.push(r));
    return answer(m as never);
  });
  p.data.packsLoaded = true;
  p.data.reloadPacks = async () => void calls.push("library");
  const twice = clicks((notices(p)[0]!.body as { values: unknown[] }).values)[0]!;
  twice();
  twice();
  await settled();
  assert.equal(wait.length, 3, "all are asked for at once, and a second press asks for nothing");
  assert.match(said(p), /Adding packs …/);
  assert.match(said(p), /0 \/ 3/);
  assert.doesNotMatch(said(p), /has not changed|Not now/);
  wait[1]!();
  await settled();
  assert.match(said(p), /1 \/ 3/);
  wait[0]!();
  wait[2]!();
  await settled();
  assert.match(said(p), /✓.*3 packs added/);
  assert.ok(!calls.some((c) => c.startsWith("editor")));
  assert.ok(calls.includes("home_3d/packs/left_told") && calls.includes("library"));
  endLeftRun();
  assert.deepEqual(notices(p), [], "and it does not come back");
});

test("the good news goes by itself after some seconds (#814)", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const p = ready(answers());
  press(p);
  for (let i = 0; i < 40; i++) await Promise.resolve();
  assert.match(said(p), /3 packs added/);
  t.mock.timers.tick(LEFT_DONE_MS);
  assert.deepEqual(notices(p), []);
});

test("one pack that fails is named and can be tried again; the others are here (#814)", async () => {
  const fail: Record<string, string> = { "amluto.unifi": "fetch_failed" };
  const p = ready(answers(fail));
  press(p);
  await settled();
  assert.match(said(p), /Not added: UniFi\./);
  assert.ok(said(p).includes("Try again") && said(p).includes("Not now"));
  assert.ok(!calls.includes("home_3d/packs/left_told"), "a page opened now asks again for the one that is missing");
  calls.length = 0;
  delete fail["amluto.unifi"];
  press(p);
  await settled();
  assert.deepEqual(calls.filter((c) => c.startsWith("add")), ["add amluto.unifi"]);
  assert.match(said(p), /3 packs added/);
});

test("no internet: said once and calmly, and Try again asks for the list anew (#814)", async () => {
  const fail: Record<string, string> = { index: "offline" };
  const p = ready(answers(fail));
  press(p);
  await settled();
  assert.match(said(p), /No connection to GitHub right now\. Your home works as before/);
  assert.ok(!calls.some((c) => c.startsWith("add")));
  delete fail.index;
  press(p);
  await settled();
  assert.match(said(p), /3 packs added/);
});

test("a full disk is said, not that the packs are here, and Try again adds them (#796)", async () => {
  const fail: Record<string, string> = { "amluto.unifi": "no_space", "amluto.makers": "no_space", "amluto.festive": "no_space" };
  const p = ready(answers(fail));
  press(p);
  await settled();
  assert.match(said(p), /No space left on Home Assistant\. Your home works as before\..*Try again/);
  assert.doesNotMatch(said(p), /✓|Not added|GitHub/);
  assert.ok(!calls.includes("home_3d/packs/left_told"), "the message comes back until they are here");
  // two found room meanwhile: the third is named, with the reason
  delete fail["amluto.unifi"];
  delete fail["amluto.makers"];
  press(p);
  await settled();
  assert.match(said(p), /Not added: Festive & Christmas\. No space left on Home Assistant\./);
  delete fail["amluto.festive"];
  press(p);
  await settled();
  assert.match(said(p), /3 packs added/);
});

test("the packs are written once at the end, and one that is not on the disk is not added (#796)", async () => {
  const fail: Record<string, string> = { write: "no_space", kept: "amluto.unifi" };
  const p = ready(answers(fail));
  press(p);
  await settled();
  assert.equal(calls.filter((c) => c === "home_3d/packs/write").length, 1);
  assert.ok(calls.indexOf("home_3d/packs/write") > calls.findLastIndex((c) => c.startsWith("add ")), "after the last pack");
  assert.match(said(p), /Not added: Makers, Festive & Christmas\. No space left on Home Assistant\./);
  assert.ok(!calls.includes("home_3d/packs/left_told"));
  delete fail.write;
  calls.length = 0;
  press(p);
  await settled();
  assert.deepEqual(calls.filter((c) => c.startsWith("add ")), ["add amluto.makers", "add amluto.festive"]);
  assert.match(said(p), /3 packs added/);
});

test("GitHub's hourly limit says until when, for the list and in the middle (#796)", async () => {
  const fail: Record<string, string> = { index: "rate_limited" };
  const p = ready(answers(fail));
  p.hass = { ...p.hass, locale: { language: "en", time_format: "24" } };
  p.data.hass = p.hass;
  press(p);
  await settled();
  assert.match(said(p), /GitHub asks us to wait until 13:20\./);
  assert.doesNotMatch(said(p), /No connection|Not added/);
  assert.ok(said(p).includes("Try again"));
  delete fail.index;
  fail["amluto.makers"] = "rate_limited";
  press(p);
  await settled();
  assert.match(said(p), /Not added: Makers\. GitHub asks us to wait until 13:20\./);
  delete fail["amluto.makers"];
  press(p);
  await settled();
  assert.match(said(p), /3 packs added/);
});

test("a question is never answered for the editor: the preview shows it (#814)", async () => {
  const p = ready(answers({ "amluto.festive": "foreign_commit" }));
  press(p);
  await settled();
  assert.match(said(p), /Not added: Festive & Christmas\..*Add this pack/);
  press(p);
  assert.equal(calls.at(-1), "open amluto.festive");
  assert.deepEqual(notices(p), [], "it does not stand over the preview");
});

test("a pack that is not in the list, or a lost connection, is a fault like others (#814)", async () => {
  const p = ready(answers({}, ["amluto.unifi", "amluto.festive"]));
  press(p);
  await settled();
  assert.match(said(p), /Not added: Makers\./);
  endLeftRun();
  forgetPackIndex();
  const lost = ready(async (m: { type: string }) => (m.type === "home_3d/packs/index" ? answers()(m) : Promise.reject(3)));
  press(lost);
  await settled();
  assert.match(said(lost), /Not added: UniFi, Makers, Festive & Christmas\./);
});

test("a panel that Home Assistant takes away and brings back shows the same step; nobody else sees it (#814)", async () => {
  const wait: (() => void)[] = [];
  const answer = answers();
  const slow = async (m: { type: string }) => {
    if (m.type === "home_3d/packs/install_many") await new Promise<void>((r) => wait.push(r));
    return answer(m as never);
  };
  press(ready(slow));
  await settled();
  assert.match(said(ready(slow)), /Adding packs/);
  assert.deepEqual(notices(ready(slow, false)), [], "not somebody who may only look");
  assert.deepEqual(notices(ready(slow, true, ["u1"])), [], "not a wall tablet");
  for (const go of wait) go();
  await settled();
  assert.deepEqual(notices(ready(slow, false)), []);
});

test("Not now ends it for everybody; Add these only once the packs are here", async () => {
  const p = panel();
  const opened: unknown[] = [];
  p.openPacks = (ask: unknown) => opened.push(ask ?? "all");
  const [, all, later] = clicks((notices(p)[0]!.body as { values: unknown[] }).values);
  p.data.packs = [{ id: "amluto.makers" }];
  assert.deepEqual(notices(p), [], "added");
  p.data.packs = [];
  all!();
  later!();
  await new Promise((r) => setTimeout(r));
  assert.deepEqual(opened, ["all"]);
  assert.ok(calls.includes("home_3d/packs/left_told"));
  assert.deepEqual(notices(p), []);
});

test("items that nothing can draw are named by their pack, with a reload", () => {
  const p = panel();
  p.data.packsLeft = null;
  p.data.missing = ["Makers"];
  const text = flat(notices(p)[0]!.body);
  assert.match(text, /Makers/);
  assert.match(text, /Reload/);
});

test("favourites and types are read safely", () => {
  assert.equal(packOf("pack:amluto.makers:x"), "amluto.makers");
  assert.equal(packOf("sofa"), "");
  kept.set("home3d.lib.fav", "{");
  assert.deepEqual(favouriteTypes(), []);
  assert.deepEqual(packsToAdd(null, ["pack:amluto.unifi:x"], []), []);
  // a name every object has is no pack
  assert.deepEqual(packsToAdd(LEFT, ["pack:constructor:x"], [{ id: "amluto.makers" }]), []);
});
