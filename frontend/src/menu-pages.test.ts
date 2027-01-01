// The menu behind "More" (#823-#826): the blinds, the saved views, its pages, the way back after "Hide controls", and who hears that a menu is open.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import type { Building } from "./model.ts";
import { placeParts } from "./view-places.ts";

/* eslint-disable @typescript-eslint/no-explicit-any */
const g = globalThis as Record<string, any>;
for (const k of ["VIEWER", "EDITOR", "LOCATE", "ITEMS", "LANG", "PLAN2D", "FUN", "VOICE", "TIMETRAVEL", "CARD_EDITOR", "SETTINGS"]) g[`__FP3D_${k}_HASH__`] = "test";
g.__FP3D_VERSION__ = "0";
const heard: boolean[] = [];
g.window = { addEventListener: () => undefined, removeEventListener: () => undefined, dispatchEvent: (e: CustomEvent) => (e.type === "home3d-menu" && heard.push(e.detail as boolean), true) };
g.location = { search: "", hash: "", pathname: "/home_3d" };
g.history = { state: null, replaceState: () => undefined, pushState: () => undefined, back: () => undefined, go: () => undefined };
const kept = new Map<string, string>();
g.localStorage = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) };

const { Fp3dViewMore } = await import("./components/view-more.ts");
const { Fp3dView3d } = await import("./components/view3d.ts");
const { coverFloors } = await import("./components/covers-list.ts");
const { menuOpen, openBackLayer } = await import("./back-stack.ts");
const { Floorplan3dPanel } = await import("./panel.ts");
const { Fp3dViewBar } = await import("./components/view-bar.ts");
const { viewSays } = await import("./components/saved-views-page.ts");
const { viewPicture } = await import("./view-picture.ts");
const { onPress, OutsideTaps, quietTaps, tapOutside } = await import("./tap-outside.ts");
const { UNDO_EVENT } = await import("./undo-bar.ts");
const sample = JSON.parse(readFileSync(new URL("../../custom_components/home_3d/sample/sample-home.json", import.meta.url), "utf8")) as Building;
const HASS = { language: "en", locale: { language: "en" }, states: {}, entities: {}, devices: {}, areas: {}, user: { id: "u", is_admin: true } };

interface Tpl {
  strings: readonly string[];
  values: unknown[];
}
const isTpl = (v: unknown): v is Tpl => typeof v === "object" && v !== null && "strings" in v;
function flat(v: unknown): string {
  if (Array.isArray(v)) return v.map(flat).join("");
  if (isTpl(v)) return v.strings.map((s, i) => s + flat(v.values[i])).join("");
  return typeof v === "string" || typeof v === "number" || typeof v === "boolean" ? String(v) : "";
}
/** Every template with this text in it, the innermost last. */
function all(v: unknown, text: string, out: Tpl[] = []): Tpl[] {
  if (Array.isArray(v)) v.forEach((x) => all(x, text, out));
  else if (isTpl(v)) {
    if (flat(v).includes(text)) out.push(v);
    v.values.forEach((x) => all(x, text, out));
  }
  return out;
}
/** Presses the button whose words or label contain the text. */
function press(page: unknown, text: string): void {
  const b = all(page, text).filter((x) => x.strings[0]!.trimStart().startsWith("<button")).at(-1);
  assert.ok(b, `a button "${text}"`);
  (b.values.find((x) => typeof x === "function") as () => void)();
}

function more(sheet: string, o: { building?: Building; states?: Record<string, unknown>; ctx?: object; info?: object; phone?: boolean } = {}): any {
  const el = new (Fp3dViewMore as any)();
  const b = o.building ?? sample;
  Object.assign(el, {
    hass: { ...HASS, states: o.states ?? {} },
    building: b,
    sheet,
    parent: "more",
    phone: !!o.phone,
    ctx: { floors: [], floorId: null, roomId: null, groups: [], cameras: false, camerasOn: false, cards: { total: 3, hidden: 0 }, plan2d: false, timeTravel: false, look: "neon", canEdit: true, share: true, tablet: false, haMenu: false, notices: 0, solo: false, homeName: "", ...o.ctx },
    info: { walking: false, walk: true, mic: false, central: false, centralOpen: false, canSave: true, energy: [], stats: "", ...o.info },
  });
  el.asked = [] as unknown[];
  el.dispatchEvent = (e: CustomEvent) => (e.type === "bar-do" && el.asked.push([e.detail.what, e.detail.value]), true);
  return el;
}

// ---- the blinds (#826)

const blind = (id: string, state: string, attributes: object = {}) => ({ entity_id: id, state, attributes: { friendly_name: id.slice(6), device_class: "blind", supported_features: 15, ...attributes } });
function withBlinds(...list: ReturnType<typeof blind>[]): { building: Building; states: Record<string, unknown> } {
  const building = structuredClone(sample);
  const lounge = building.floors[0]!.rooms.find((r) => r.name === "Lounge")!;
  const mid = (k: 0 | 1) => lounge.points.reduce((n, p) => n + p[k], 0) / lounge.points.length;
  for (const s of list) building.floors[0]!.placements.push({ entity_id: s.entity_id, x: mid(0), z: mid(1) } as never);
  return { building, states: Object.fromEntries(list.map((s) => [s.entity_id, s])) };
}

test("every blind says how it is, also one that tells no position", () => {
  const { building, states } = withBlinds(blind("cover.a", "open", { current_position: 40 }), blind("cover.b", "open", { supported_features: 11 }), blind("cover.c", "closed", { current_position: 0 }), blind("cover.d", "opening", { current_position: 40 }), blind("cover.e", "unavailable"), blind("cover.f", "open", { current_position: 100 }));
  const rows = coverFloors({ ...HASS, states } as never, building)[0]!.items;
  assert.deepEqual(rows.map((r) => r.says), ["40 % open", "Open", "Closed", "Opening", "Unavailable", "Open"].map((x) => `${x} · Lounge`));
  assert.deepEqual(rows.map((r) => [r.up, r.stop, r.down]), [[true, true, true], [true, true, true], [true, true, false], [true, true, true], [false, false, false], [false, true, true]], "a button that would change nothing is grey");
});

test("a tap on the row of a blind opens its sheet with the slider; the three buttons say what they do", () => {
  const { building, states } = withBlinds(blind("cover.a", "open", { current_position: 40 }));
  const el = more("covers", { building, states });
  const calls: string[] = [];
  el.hass.callService = (_d: string, s: string) => (calls.push(s), Promise.resolve());
  press(el.render(), "40 % open");
  assert.deepEqual(el.asked, [["device", "cover.a"]]);
  const out = flat(el.render());
  for (const w of ["Open", "Stop", "Close"]) assert.match(out, new RegExp(`aria-label=\\S+: ${w}`), w);
  assert.doesNotMatch(out, /All up/, "one blind needs no button for all of them");
  press(el.render(), ": Close");
  assert.deepEqual(calls, ["close_cover"]);
});

test("a blind that only turns its slats has the same three buttons, for its slats", async () => {
  const { moveCovers } = await import("./components/covers-list.ts");
  const slats = blind("cover.a", "open", { supported_features: 240, current_tilt_position: 50 });
  const { building, states } = withBlinds(slats);
  assert.deepEqual(coverFloors({ ...HASS, states } as never, building)[0]!.items.map((r) => [r.moves, r.up, r.stop, r.down]), [[true, true, true, true]]);
  const el = more("covers", { building, states });
  const calls: unknown[] = [];
  const callService = (_d: string, s: string, data: { entity_id: string[] }) => (calls.push([s, data.entity_id]), Promise.resolve());
  el.hass.callService = callService;
  press(el.render(), ": Close");
  moveCovers({ ...HASS, states: { ...states, "cover.b": blind("cover.b", "open") }, callService } as never, ["cover.a", "cover.b"], "open_cover");
  assert.deepEqual(calls, [["close_cover_tilt", ["cover.a"]], ["open_cover", ["cover.b"]], ["open_cover_tilt", ["cover.a"]]]);
});

// ---- "Hide controls" (#825)

function panel(): any {
  const p = new (Floorplan3dPanel as any)();
  p.hass = { ...HASS, themes: { darkMode: true } };
  p.data.building = structuredClone(sample);
  p.data.canEdit = true;
  p.willUpdate(new Map());
  return p;
}

test("the eye brings everything back with one press, and a second press at once falls on nothing", () => {
  const p = panel();
  p.onBarDo({ detail: { what: "clean", value: null } });
  assert.equal(p._clean, true);
  p.onEye();
  assert.equal(p._clean, false);
  const second = ev("click", [button("Home")]);
  onPress(second as never);
  assert.ok(second.stopped, "what came up under the finger is not pressed");
});

test("the eye shows on every screen while the controls are hidden, and a finger that moves a little still presses it", () => {
  for (const phone of [false, true]) {
    const v = new (Fp3dView3d as any)();
    Object.assign(v, { hass: HASS, bar: true, cleanButton: true, clean: true, _phoneStage: phone });
    assert.match(flat(v.renderEye()), /data-own-pointer/, String(phone));
    v.clean = false;
    assert.equal(flat(v.renderEye()), "", "with the controls there is no eye: More has it");
  }
});

test("a phone shows the scale of the temperatures with an open floor, not over the whole house, whose roof hides the colours (#851)", () => {
  const floor = (id: string) => ({ id, name: id, rooms: [], items: [] });
  const legend = (over: Record<string, unknown>, floors = [floor("a"), floor("b")]) => {
    const v = new (Fp3dView3d as any)();
    Object.assign(v, { hass: HASS, heat: () => "temperature", heatValues: new Map([["ar", 20]]), explode: false, bar: true, building: { floors, settings: {} }, floorId: null, ...over });
    return /h3d-heat-scale/.test(flat(v.renderLegend()));
  };
  assert.equal(legend({ _phoneStage: true }), false);
  assert.equal(legend({ _phoneStage: true, floorId: "a" }), true);
  assert.equal(legend({ _phoneStage: true, explode: true }), true, "the floors stand apart: no roof");
  assert.equal(legend({ _phoneStage: true }, [floor("a")]), true, "one floor is always open");
  assert.equal(legend({ _phoneStage: false }), true, "a wide screen has the room");
});

test("the first time a message says how to come back, then never again on this device", async () => {
  const said: string[] = [];
  const was = g.window.dispatchEvent;
  g.window.dispatchEvent = (e: CustomEvent) => (e.type === UNDO_EVENT && e.detail.open && said.push(e.type), was(e));
  kept.clear();
  const p = panel();
  p.setClean(true);
  await new Promise((r) => setTimeout(r, 30));
  assert.equal(said.length, 1);
  p.setClean(false);
  p.setClean(true);
  await new Promise((r) => setTimeout(r, 30));
  assert.equal(said.length, 1);
  g.window.dispatchEvent = was;
});

// ---- a tap beside what is open (#836)

interface El {
  tagName: string;
  parentNode: El | null;
  matches(sel: string): boolean;
}
const el = (tagName: string, parentNode: El | null = null, sel = ""): El => ({ tagName, parentNode, matches: (s) => !!sel && s.split(",").includes(sel) });
const button = (_name: string) => el("BUTTON");
interface Ev {
  type: string;
  stopped: boolean;
  [k: string]: unknown;
}
function ev(type: string, path: unknown[], o: object = {}): Ev {
  const e: Ev = { type, stopped: false, isTrusted: true, detail: 1, pointerId: 1, clientX: 10, clientY: 10, composedPath: () => path, stopImmediatePropagation: () => (e.stopped = true), preventDefault: () => (e.prevented = true), ...o };
  return e;
}
/** A finger's whole tap on the first of the path; what of it the page below hears. */
function tap(path: unknown[], move = 0): string[] {
  const all = [ev("pointerdown", path), ev("touchstart", path), ...(move ? [ev("pointermove", path, { clientX: 10 + move })] : []), ev("pointerup", path, { clientX: 10 + move }), ev("touchend", path), ev("mousedown", path), ev("mouseup", path), ev("click", path)];
  for (const e of all) onPress(e as never);
  return all.filter((e) => !e.stopped).map((e) => e.type);
}
const rest = () => new Promise((r) => setTimeout(r, 520));

test("a tap beside a list closes the list alone, the next one the menu; what lies below hears nothing", async () => {
  await rest();
  const page = el("HOME-3D-PANEL");
  const menu = el("DIV", page);
  const list = el("DIV");
  const pet = el("SUMMARY", page);
  const closed: string[] = [];
  const offMenu = tapOutside(menu as never, () => (closed.push("menu"), offMenu()));
  const offList = tapOutside(() => list as never, () => (closed.push("list"), offList()));
  assert.equal(tap([el("LI"), list]).length, 7, "inside the list everything goes on");
  quietTaps();
  assert.deepEqual(tap([el("LI"), list]), [], "but a page that has just come up there is not pressed by a second quick tap");
  assert.deepEqual(closed, [], "and that closes nothing");
  assert.deepEqual(tap([pet, page]), []);
  assert.deepEqual(closed, ["list"]);
  assert.deepEqual(tap([pet, page]), [], "nor does a second quick tap reach it");
  assert.deepEqual(closed, ["list", "menu"]);
  await rest();
  assert.equal(tap([pet, page]).length, 7, "with nothing open the page is the page again");
});

test("a phone's list lies over the whole window: a tap on what is dim closes it, and the row below is not pressed", async () => {
  await rest();
  const page = el("HOME-3D-PANEL");
  const field = el("SELECT", page);
  const box = el("DIV", el("FP3D-CHOICE-LIST"));
  let closed = 0;
  const off = tapOutside(() => [box, field] as never, () => (closed++, off()));
  assert.deepEqual(tap([el("DIV"), el("FP3D-CHOICE-LIST")]), [], "nothing below hears of it");
  assert.equal(closed, 1);
});

test("beside a menu the house still turns, but a tap opens no room; questions, Undo and the side bar work", async () => {
  await rest();
  g.PointerEvent ??= class extends Event {};
  const page = el("HOME-3D-PANEL");
  const menu = el("DIV", page);
  const let_go: string[] = [];
  const canvas = Object.assign(el("CANVAS", page), { dispatchEvent: (e: Event) => (let_go.push(e.type), true) });
  let closed = 0;
  let off = tapOutside(menu as never, () => (closed++, off()));
  assert.ok(!tap([canvas, page]).some((t) => t === "pointerup" || t === "click"), "no tap");
  assert.deepEqual([closed, let_go], [1, ["pointercancel"]]);
  await rest();
  off = tapOutside(menu as never, () => (closed++, off()));
  assert.ok(tap([canvas, page], 40).includes("pointerup"), "a finger that travels turns it to its end");
  assert.equal(closed, 2);
  await rest();
  off = tapOutside(menu as never, () => closed++);
  assert.equal(tap([el("BUTTON"), el("DIV", null, ".fp3d-undo")]).length, 7);
  assert.equal(tap([el("BUTTON"), el("DIV", null, "[aria-modal=true]")]).length, 7);
  assert.equal(closed, 2, "they lie above and close nothing");
  assert.equal(tap([el("A"), el("HA-SIDEBAR")]).length, 7);
  assert.equal(closed, 3, "Home Assistant's side bar closes the menu and works");
  off();
});

test("beside a device's sheet the bar works at the first press: More, a room, the floors", async () => {
  await rest();
  const page = el("HOME-3D-PANEL");
  let closed = 0;
  const off = tapOutside(el("DIV", page) as never, () => (closed++, off()));
  const more = el("BUTTON", page, "[data-goes]");
  assert.equal(tap([el("svg"), more, page]).length, 7, "it opens its menu");
  assert.equal(closed, 1, "and the sheet is gone");
});

test("the sheet stays until the click is there, so the button does not move away under the finger (#918)", async () => {
  await rest();
  const page = el("HOME-3D-PANEL");
  let closed = 0;
  const off = tapOutside(el("DIV", page) as never, () => (closed++, off(), quietTaps()));
  const floor = el("BUTTON", page, "[data-goes]");
  const send = (type: string) => onPress(ev(type, [floor, page]) as never);
  send("pointerdown");
  send("pointerup");
  assert.equal(closed, 0, "nothing moves yet");
  const click = ev("click", [floor, page]);
  onPress(click as never);
  assert.equal(closed, 1);
  assert.ok(!click.stopped, "and the floor's button hears it");
  let gone = 0;
  const away = tapOutside(el("DIV", page) as never, () => (gone++, away()));
  send("pointerdown");
  send("pointercancel");
  await new Promise((ok) => setTimeout(ok, 90));
  assert.equal(gone, 1, "a press that ends without a click closes it too");
});

test("a quick press on a floor, away from the press that closed something, is meant (#918)", async () => {
  await rest();
  const page = el("HOME-3D-PANEL");
  const off = tapOutside(el("DIV", page) as never, () => off());
  assert.deepEqual(tap([el("BUTTON", page), page]), [], "it closes the sheet");
  const floor = el("BUTTON", page, "[data-goes]");
  const at = (x: number) => ["pointerdown", "pointerup", "click"].map((type) => ev(type, [floor, page], { clientX: x, clientY: 0 }));
  const same = at(12);
  for (const e of same) onPress(e as never);
  assert.ok(same.every((e) => e.stopped), "the second tap of the same finger at the same place falls on nothing");
  const away = at(300);
  for (const e of away) onPress(e as never);
  assert.ok(away.every((e) => !e.stopped), "the floor's button works at the first press");
});

test("a small window of the house takes the tap beside it once, however often the house is drawn", async () => {
  await rest();
  const page = el("HOME-3D-PANEL");
  const card = el("DIV", page);
  const below = el("BUTTON", page);
  const root = { querySelectorAll: () => [card] } as never;
  const taps = new OutsideTaps();
  let closed = 0;
  const draw = (open: boolean) => taps.sync("_menu", open, root, "div", () => closed++);
  draw(true);
  draw(true);
  assert.equal(tap([el("LI"), card, page]).length, 7, "inside it everything goes on");
  assert.deepEqual(tap([below, page]), []);
  assert.equal(closed, 1);
  draw(false);
  await rest();
  assert.equal(tap([below, page]).length, 7, "closed: the button below works again");
  draw(true);
  taps.closeAll();
  assert.equal(tap([below, page]).length, 7, "nothing is left behind when the house goes away");
});

test("the house stays where it is while the controls are hidden, so it does not jump when they come back (#825)", async () => {
  const wait = () => new Promise((r) => setTimeout(r, 80));
  const p = panel();
  p._clean = false;
  const box = { width: 412, height: 700, top: 0, left: 0, right: 412, bottom: 700 };
  const view: any = { free: null, getBoundingClientRect: () => box, parentElement: { style: { setProperty: () => undefined } } };
  let over = { top: 90, right: 0, bottom: 120, left: 0 };
  Object.defineProperty(p, "renderRoot", { value: { querySelector: (s: string) => (s === "h3d-view3d" ? view : null) } });
  p.viewBar = () => ({ covered: () => ({ ...over }) });
  g.innerHeight = 700;
  g.innerWidth = 412;
  p.sheetPlace = { bottom: 0, right: 0 };
  p.measureFree();
  await wait();
  assert.deepEqual(view.free, over);
  p._clean = true;
  over = { top: 0, right: 0, bottom: 0, left: 0 };
  p.measureFree();
  await wait();
  assert.deepEqual(view.free, { top: 90, right: 0, bottom: 120, left: 0 }, "hidden controls leave the picture alone");
  Object.assign(box, { width: 750, right: 750 });
  g.innerWidth = 750;
  p.measureFree();
  await wait();
  assert.deepEqual(view.free, over, "another size (the phone was opened) is measured anew");
});

// ---- who hears that a menu is open

test("the clock and the weather hear when a menu opens and when the last one closes; a room or hidden controls are none", async () => {
  const tick = () => new Promise((r) => setTimeout(r, 0));
  heard.length = 0;
  const room = openBackLayer(() => undefined, "panel:room");
  const clean = openBackLayer(() => undefined, "panel:clean");
  // the small card of a TV or a speaker near it (#833)
  const card = openBackLayer(() => undefined, "view3d:asked");
  // the power flow, opened by a tap on the figure (#871)
  const flow = openBackLayer(() => undefined, "view3d:flow");
  await tick();
  assert.equal(menuOpen(), false);
  const menu = openBackLayer(() => undefined, "bar:sheet");
  await tick();
  assert.equal(menuOpen(), true);
  // one makes way for another: nobody hears of it
  menu();
  const sheet = openBackLayer(() => undefined, "view3d:menu");
  await tick();
  assert.deepEqual(heard, [true]);
  sheet();
  flow();
  card();
  clean();
  room();
  await tick();
  assert.deepEqual(heard, [true, false]);
});

// ---- the saved views (#823)

const VIEWS = [
  { id: "a", name: "Desk", floor_id: sample.floors[0]!.id, room_id: null, camera: { theta: 0.5, phi: 0.9, radius: 12, target: { x: 4, y: 1, z: 4 } } },
  { id: "b", name: "Outside", floor_id: null, room_id: null, camera: { theta: 2, phi: 1.1, radius: 30 } },
];
const withViews = (start: string | null = null): Building => ({ ...sample, settings: { ...sample.settings, views: VIEWS, start_saved_view: start } }) as unknown as Building;

test("the saved views have a heading, a picture and a place each, with \"Save this view\" among them", () => {
  const el = more("views", { building: withViews(), info: { canSave: true } });
  const out = flat(el.render());
  assert.match(out, /<h3>Saved views<\/h3>/);
  assert.equal(out.match(/<svg class="shot"/g)?.length, 2);
  assert.ok(viewPicture(sample, VIEWS[0] as never).length > 10 && viewPicture(sample, VIEWS[1] as never).length > 10, "something to see in both");
  assert.ok(out.includes("<b>Desk</b>") && out.includes(`<small>${viewSays(sample, VIEWS[0] as never, "")}</small>`) && out.includes("<small>Whole house</small>"));
  assert.ok(out.includes("Save this view"));
  assert.match(flat(more("views", { info: { canSave: true } }).render()), /One tap brings you back/, "none yet: one line says what they are for");
  assert.doesNotMatch(flat(more("views", { info: { canSave: false } }).render()), /Saved views/, "nothing to look at and nothing to save");
});

test("a tap on a view goes there, closes the menu and says which view it is; from the plan it brings 3D back first", () => {
  const el = more("views", { building: withViews(), ctx: { plan2d: true } });
  let says = 0;
  const was = g.window.dispatchEvent;
  g.window.dispatchEvent = (e: CustomEvent) => (e.type === UNDO_EVENT && e.detail.open && says++, was(e));
  const shut: unknown[] = [];
  const send = el.dispatchEvent;
  el.dispatchEvent = (e: CustomEvent) => (e.type === "more-sheet" && shut.push(e.detail), send(e));
  press(el.render(), "Desk");
  g.window.dispatchEvent = was;
  assert.deepEqual(shut, [null]);
  assert.deepEqual(el.asked, [["plan2d", "0"], ["saved-view", "a"]]);
  assert.equal(says, 1);
});

test("Edit: name, order, delete and the view Home 3D opens with; who may not save sees none of it", () => {
  const el = more("views", { building: withViews("a"), info: { canSave: true } });
  press(el.render(), "Edit");
  assert.equal(el._edit, true);
  const page = el.render();
  assert.match(flat(page), />Done</);
  const said = () => JSON.parse(el.asked.at(-1)[1]) as { views: { id: string; name: string }[]; start: string | null };
  press(page, "Move down: Desk");
  assert.deepEqual([said().views.map((v) => v.id), said().start], [["b", "a"], "a"]);
  press(page, "Delete: Desk");
  assert.deepEqual([said().views.map((v) => v.id), said().start], [["b"], null], "the start view goes with it");
  const field = { value: " Outside " };
  const one = all(page, "Rename: Desk").at(-1)!;
  (one.values.filter((x) => typeof x === "function")[0] as (e: unknown) => void)({ target: field });
  assert.deepEqual(said().views.map((v) => v.name), [field.value, "Outside"]);
  assert.notEqual(field.value, "Outside", "no two of one name");
  assert.doesNotMatch(flat(more("views", { building: withViews(), info: { canSave: false } }).render()), />Edit<|Save this view/);
});

test("the panel writes the views the menu hands it, and only for who may edit", () => {
  const p = new (Floorplan3dPanel as any)();
  p.hass = { ...HASS, user: { id: "u", is_admin: true, name: "x" }, themes: { darkMode: true } };
  p.data.building = withViews("a");
  const saved: any[] = [];
  p.editPlan = (b: Building) => saved.push(b.settings);
  const e = { detail: { what: "views", value: JSON.stringify({ views: [VIEWS[1]], start: null }) } };
  p.onBarDo(e);
  assert.equal(saved.length, 0);
  p.data.canEdit = true;
  p.onBarDo(e);
  assert.deepEqual([saved[0].views.map((v: { id: string }) => v.id), saved[0].start_saved_view], [["b"], null]);
});

// ---- the pages (#824)

test("Back goes page by page: What shows and the floating cards lead to Views, that to More", () => {
  const el = new (Fp3dViewBar as any)();
  Object.assign(el, { hass: HASS, building: sample, ctx: {}, view: () => null, dispatchEvent: () => true });
  el.open("more");
  el.open("views");
  el.open("shows");
  assert.equal(el.parent, "views");
  el.open("views");
  assert.equal(el.parent, "more");
  el.open("cards");
  el.open("more");
  assert.equal(el.parent, null);
  el.open("shows");
  assert.equal(el.parent, null, "from the search it stands alone");
});

// ---- the power flow, opened by a tap (#871)

test("the power flow is no menu: its key, the clock and the list of floors stay after the tap, on a closed fold, an open one and computers", async () => {
  class El {
    kids = new Map<string, El>();
    children: El[] = [];
    marks = new Set<string>();
    dataset = {};
    className = "fp3d-clock fp3d-clock-br";
    style = { setProperty: () => undefined, getPropertyValue: () => "" };
    shadowRoot: El | null = null;
    parentElement = null;
    box: [number, number, number, number];
    constructor(box: [number, number, number, number]) {
      this.box = box;
    }
    get offsetWidth() { return this.box[2]; }
    get offsetHeight() { return this.box[3]; }
    get scrollHeight() { return this.box[3]; }
    querySelector(q: string) { return [...this.kids].find(([k]) => q.includes(k))?.[1] ?? null; }
    querySelectorAll() { return []; }
    hasAttribute(n: string) { return this.marks.has(n); }
    toggleAttribute(n: string, on: boolean) { on ? this.marks.add(n) : this.marks.delete(n); }
    getBoundingClientRect() { const [left, top, width, height] = this.box; return { left, top, width, height, right: left + width, bottom: top + height }; }
  }
  for (const [w, h] of [[344, 882], [720, 800], [1280, 800], [1440, 900]] as const) {
    const view = new El([0, 0, w, h]);
    const [corner, key, clock, list] = [new El([12, 70, w - 24, 60]), new El([12, 70, Math.min(w - 24, 420), 60]), new El([w - 160, h - 260, 148, 70]), new El([12, 300, 90, 160])];
    corner.children = [key];
    view.shadowRoot = new El([0, 0, w, h]);
    view.shadowRoot.kids = new Map([[".fp3d-corner", corner], [".fp3d-clock", clock], [".fp3d-thumbs", list]]);
    const after = () => (placeParts({ view: view as never, stage: { w, h, top: 60, bottom: 150, left: 0, right: 0 }, taken: [], menu: menuOpen(), past: false } as never), [corner, key, clock, list].map((e) => e.hasAttribute("data-away")));
    const flow = openBackLayer(() => undefined, "view3d:flow");
    assert.deepEqual(after(), [false, false, false, false], `${w}: the flow leaves them`);
    const sheet = openBackLayer(() => undefined, "view3d:energy");
    assert.deepEqual(after(), [true, false, true, true], `${w}: a sheet over it does not`);
    sheet();
    assert.deepEqual(after(), [false, false, false, false], `${w}: and back`);
    flow();
  }
});

test("a mouse's click on another room beside a device's sheet goes there at once; a finger, a drag and a click on nothing do not", async () => {
  g.PointerEvent ??= class extends Event {};
  const page = el("HOME-3D-PANEL");
  const went: string[] = [];
  let room: string | null = "kitchen";
  const answer = (e: any) => {
    const to = room;
    if (e.type === "home3d-beside" && to) e.detail.go = () => went.push(to);
    return true;
  };
  const canvas = Object.assign(el("CANVAS", page), { dispatchEvent: answer });
  const plan = el("DIV", page, ".fp3d-p2d");
  const drawing = Object.assign(el("svg", plan), { dispatchEvent: answer });
  const click = async (path: unknown[], pointerType: string, move = 0) => {
    await rest();
    let closed = 0;
    const off = tapOutside(el("DIV", page) as never, () => (closed++, off()));
    for (const e of [ev("pointerdown", path, { pointerType, button: 0 }), ev("pointermove", path, { clientX: 10 + move }), ev("pointerup", path, { pointerType, clientX: 10 + move }), ev("click", path)]) onPress(e as never);
    assert.equal(closed, 1, "the sheet closes");
    return went.splice(0);
  };
  assert.deepEqual(await click([canvas, page], "mouse"), ["kitchen"]);
  assert.deepEqual(await click([drawing, plan, page], "mouse"), ["kitchen"], "on the flat plan too");
  assert.deepEqual(await click([canvas, page], "touch"), []);
  assert.deepEqual(await click([canvas, page], "mouse", 40), [], "that turned the house");
  room = null;
  assert.deepEqual(await click([canvas, page], "mouse"), []);
});
