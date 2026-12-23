// The view's bar (#754): the row of floors and the row of rooms, the line of a wide screen, the dock of a phone, and the
// panel "More", with everything today's view can do. Test homes made in code (big-home.fixture.ts).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { oneFloorHome, wideHome } from "./big-home.fixture.ts";
import type { Building } from "./model.ts";

const g = globalThis as Record<string, unknown>;
for (const k of ["VIEWER", "EDITOR", "LOCATE", "ITEMS", "LANG", "PLAN2D", "FUN", "VOICE", "TIMETRAVEL", "CARD_EDITOR", "SETTINGS"]) g[`__FP3D_${k}_HASH__`] = "test";
g.__FP3D_VERSION__ = "0";
g.window ??= {};
Object.assign(g.window as object, { addEventListener: () => undefined, removeEventListener: () => undefined });
g.location = { search: "", hash: "", pathname: "/home_3d" };
g.history = { state: null, replaceState: () => undefined, pushState: () => undefined };

const { Fp3dChipRow, rowSides, rowStep } = await import("./components/chip-row.ts");
const { Fp3dViewBar } = await import("./components/view-bar.ts");
const { Fp3dViewMore, commandHit } = await import("./components/view-more.ts");
const { barRowCount, barRows, HOUSE, roomGroups } = await import("./room-groups.ts");
const { coverFloors, moveCovers } = await import("./components/covers-list.ts");
const { Floorplan3dPanel } = await import("./panel.ts");
const { settingById } = await import("./settings/registry.ts");
const src = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
const sample = JSON.parse(readFileSync(new URL("../../demo/plan.json", import.meta.url), "utf8")) as Building;

/* eslint-disable @typescript-eslint/no-explicit-any */
function flat(v: unknown): string {
  if (v === null || v === undefined || typeof v === "symbol" || typeof v === "function") return "";
  if (Array.isArray(v)) return v.map(flat).join("");
  if (typeof v === "object" && "strings" in (v as object)) {
    const r = v as { strings: readonly string[]; values: unknown[] };
    return r.strings.map((s, i) => s + (i < r.values.length ? flat(r.values[i]) : "")).join("");
  }
  return typeof v === "object" ? "" : String(v);
}
const place = (b: Building, floorId: string | null = null, roomId: string | null = null) => ({ floors: [...b.floors].reverse().map((f) => ({ id: f.id, name: f.name })), floorId, roomId, groups: roomGroups(b) });
const CTX = { cameras: true, camerasOn: false, cards: { total: 3, hidden: 0 }, plan2d: false, timeTravel: false, look: "neon", canEdit: true, share: true, tablet: false, haMenu: false, notices: 0, solo: false, homeName: "" };
const INFO = { walking: false, walk: true, mic: true, central: true, centralOpen: false, canSave: true, views: [], energy: [{ cls: "house", label: "House", value: "2.3 kW" }], stats: "" };
const HASS = { language: "en", locale: { language: "en" }, states: {}, entities: {}, devices: {}, areas: {}, user: { id: "u", is_admin: true } };

function bar(o: Record<string, unknown> = {}, phone = false, info: Record<string, unknown> = {}): any {
  const el = new (Fp3dViewBar as any)();
  const b = (o.building as Building) ?? sample;
  Object.assign(el, { hass: HASS, building: b, ctx: { ...place(b), ...CTX, ...o }, _phone: phone, view: () => ({ barInfo: () => ({ ...INFO, ...info }), nowInput: () => null, quietCards: () => undefined, showNow: () => undefined }) });
  el.events = [] as unknown[];
  el.dispatchEvent = (e: CustomEvent) => (el.events.push([e.type, e.detail]), true);
  return el;
}
function more(o: Record<string, unknown> = {}, phone = false, info: Record<string, unknown> = {}): any {
  const el = new (Fp3dViewMore as any)();
  const b = (o.building as Building) ?? sample;
  Object.assign(el, { hass: HASS, building: b, ctx: { ...place(b), ...CTX, ...o }, info: { ...INFO, ...info }, phone });
  el.events = [] as unknown[];
  el.dispatchEvent = (e: CustomEvent) => (el.events.push([e.type, e.detail]), true);
  return el;
}

// ---- the rows

test("the floors are always there, the top one first after Whole house; the rooms come with a floor and stay with a room", () => {
  const b = sample;
  const [ground, first] = b.floors;
  const house = barRows(place(b), "Whole house");
  assert.deepEqual(house.floors.map((f) => f.name), ["Whole house", first!.name, ground!.name]);
  assert.deepEqual(house.rooms, []);
  assert.equal(barRowCount(place(b)), 1);
  const floor = barRows(place(b, ground!.id), "Whole house");
  assert.deepEqual(floor.floors, house.floors, "the floors stay as they were");
  assert.ok(floor.rooms.some((r) => r.name === "Lounge"));
  assert.equal(floor.room, null, "no room is chosen yet");
  const lounge = ground!.rooms.find((r) => r.name === "Lounge")!;
  const room = barRows(place(b, ground!.id, lounge.id), "Whole house");
  assert.deepEqual(room.rooms, floor.rooms, "the rooms stay while one is open");
  assert.equal(room.room, lounge.id);
  assert.equal(barRowCount(place(b, ground!.id, lounge.id)), 2);
});

test("a home with one floor has the rooms alone, behind Whole house; without rooms there is no row", () => {
  const one = barRows(place(oneFloorHome(sample)), "Whole house");
  assert.deepEqual(one.floors, []);
  assert.equal(one.rooms[0]!.id, HOUSE);
  assert.ok(one.rooms.length > 3);
  assert.equal(one.room, HOUSE, "the whole house is where one is");
  assert.equal(barRowCount(place(oneFloorHome(sample, false))), 0);
});

test("a room hidden from the list (#298) shows in the row only while it is open", () => {
  const b = structuredClone(sample);
  const r = b.floors[0]!.rooms[0]!;
  r.hide_in_picker = true;
  assert.ok(!barRows(place(b, b.floors[0]!.id), "").rooms.some((x) => x.id === r.id));
  assert.ok(barRows(place(b, b.floors[0]!.id, r.id), "").rooms.some((x) => x.id === r.id));
  assert.ok(!flat(more({ building: b }).render()).includes(`<span>${r.name}</span>`), "nor in More");
});

test("a room without a name is left out (#370); areas of one garden with one name are one line (#100)", () => {
  const b = structuredClone(sample);
  b.floors[0]!.rooms[0]!.name = " ";
  const ids = roomGroups(b).flatMap((x) => x.rooms.map((r) => r.id));
  assert.ok(!ids.includes(b.floors[0]!.rooms[0]!.id));
  assert.equal(new Set(ids).size, ids.length);
});

test("the row: one Tab stop, arrow keys, Home and End; right to left the other way round", () => {
  assert.equal(rowStep("ArrowRight", 2, 5, false), 3);
  assert.equal(rowStep("ArrowRight", 4, 5, false), 4, "the last one is the end");
  assert.equal(rowStep("ArrowLeft", 2, 5, false), 1);
  assert.equal(rowStep("ArrowLeft", 2, 5, true), 3);
  assert.equal(rowStep("ArrowRight", 0, 5, true), 0);
  assert.equal(rowStep("Home", 3, 5, false), 0);
  assert.equal(rowStep("End", 1, 5, true), 4);
  assert.equal(rowStep("a", 1, 5, false), null);
  const el = new (Fp3dChipRow as any)();
  el.items = wideHome(sample).floors[0]!.rooms.map((r) => ({ id: r.id, name: r.name }));
  el.value = el.items[17].id;
  const out = flat(el.render());
  assert.equal(out.match(/class="chip"/g)!.length, 30);
  assert.equal(out.match(/tabindex=0/g)!.length, 1);
  assert.equal(out.match(/aria-pressed=true/g)!.length, 1);
  assert.match(out, /role="toolbar"/);
});

test("a row longer than the screen says at which side there is more", () => {
  assert.deepEqual(rowSides(0, 900, 300, false), { left: false, right: true });
  assert.deepEqual(rowSides(300, 900, 300, false), { left: true, right: true });
  assert.deepEqual(rowSides(600, 900, 300, false), { left: true, right: false });
  assert.deepEqual(rowSides(0, 300, 300, false), { left: false, right: false });
  // right to left: the row begins at the right and scrolls to negative values
  assert.deepEqual(rowSides(0, 900, 300, true), { left: true, right: false });
  assert.deepEqual(rowSides(-600, 900, 300, true), { left: false, right: true });
  const css = src("./components/chip-row.ts");
  for (const s of ["more-left", "more-right"]) assert.match(css, new RegExp(`:host\\(\\[${s}\\]\\) \\.row \\{\\s*mask-image`), s);
  assert.match(css, /min-width: 44px;\s*height: var\(--vb-row, 44px\)/, "a finger has 44 px");
});

// ---- the bar

test("a wide screen has one line: how the house is, its power, the way to More, the microphone beside it", () => {
  const out = flat(bar().render());
  assert.match(out, /<nav class="rows" aria-label=Floors>/);
  assert.equal(out.match(/<fp3d-chip-row/g)!.length, 1);
  assert.match(out, /class="say"\s+aria-haspopup="dialog"\s+aria-expanded=false/);
  assert.match(out, /2\.3 kW/);
  assert.match(out, /aria-label=Speak/);
  assert.doesNotMatch(out, /class="dock"/);
  assert.equal(flat(bar({ floorId: sample.floors[0]!.id }).render()).match(/<fp3d-chip-row/g)!.length, 2, "with a floor its rooms");
});

test("a phone has Search, Cameras, Favourites and More at the thumb; without cameras or favourites the rest", () => {
  const ids = (v: unknown) => [...flat(v).matchAll(/class="slot" data-id=([\w-]+)/g)].map((m) => m[1]);
  assert.deepEqual(ids(bar({}, true).render()), ["find", "cameras", "central", "more"]);
  assert.deepEqual(ids(bar({ cameras: false }, true, { central: false }).render()), ["find", "more"]);
  assert.doesNotMatch(flat(bar({}, true).render()), /class="line/);
});

test("in time travel the rows stay with a button for More beside them; while walking there is no bar", () => {
  const out = flat(bar({ timeTravel: true, floorId: sample.floors[0]!.id }).render());
  assert.equal(out.match(/<fp3d-chip-row/g)!.length, 2);
  assert.match(out, /class="ghost plate" aria-haspopup="dialog"/);
  assert.doesNotMatch(out, /class="say"|class="slot"/);
  assert.equal(flat(bar({}, false, { walking: true }).render()), "");
});

test("put-away notices are counted in the bar", () => {
  assert.match(flat(bar({ notices: 2 }).render()), /<i class="count">2<\/i>/);
  assert.doesNotMatch(flat(bar().render()), /class="count"/);
});

test("a sheet opens and closes once, tells its host, and the house check ends where one was", () => {
  const el = bar({ floorId: sample.floors[0]!.id });
  let quiet: boolean[] = [];
  el.view = () => ({ barInfo: () => INFO, nowInput: () => null, quietCards: (on: boolean) => quiet.push(on), showNow: () => undefined });
  el.open("more");
  el.open("more");
  assert.deepEqual(el.events, [["bar-sheet", "more"]]);
  assert.equal(el.close(), true);
  assert.equal(el.close(), false);
  assert.deepEqual(quiet, []);
  el.events.length = 0;
  el.open("check");
  el.open("now");
  assert.deepEqual(quiet, [true, false], "the cards make room for the check");
  assert.deepEqual(el.events, [["bar-sheet", "check"], ["bar-do", { what: "floor", value: sample.floors[0]!.id }], ["bar-sheet", "now"]]);
});

// ---- the panel More: nothing of the old view is lost

const labels = (v: unknown) => [...flat(v).matchAll(/class="tool"[^>]*>.*?<span>([^<]*)<\/span><\/button>/gs)].map((m) => m[1]);

test("More has everything the old header, floor bar, buttons and phone view had", () => {
  const el = more({ notices: 1, haMenu: true });
  const out = flat(el.render());
  assert.deepEqual(labels(el.render()), ["Cameras", "Favourites", "Walk", "Time travel", "Share", "Save this view", "Hide controls", "View", "Edit", "Extensions", "Settings", "Home Assistant", "Messages"]);
  for (const w of ["What's going on?", "3D", "2D", "Neon", "Day", "Realistic", "Styles", "Cards", "Room on its own", "Lounge"]) assert.ok(out.includes(`>${w}<`), w);
  assert.match(out, /<slot name="home">/, "the home switcher");
  assert.match(out, /role="combobox"/);
});

test("a phone's More leaves out what its bar has; its search is the field and the rooms", () => {
  const el = more({}, true);
  assert.ok(!labels(el.render()).includes("Cameras") && !labels(el.render()).includes("Favourites"));
  el.sheet = "find";
  const out = flat(el.render());
  assert.equal(labels(el.render()).length, 0);
  assert.ok(out.includes(">Lounge<"));
});

test("who may not edit has no editor and no extensions; the locked wall tablet neither settings, styles nor time travel", () => {
  const viewer = labels(more({ canEdit: false }).render());
  assert.ok(!viewer.includes("Edit") && !viewer.includes("Extensions") && viewer.includes("Settings"));
  const el = more({ canEdit: false, tablet: true, share: false, haMenu: false });
  const tablet = labels(el.render());
  for (const w of ["Edit", "Extensions", "Settings", "Share", "Time travel", "Home Assistant"]) assert.ok(!tablet.includes(w), w);
  for (const w of ["View", "Hide controls", "Walk"]) assert.ok(tablet.includes(w), w);
  assert.doesNotMatch(flat(el.render()), />Styles</);
});

test("the search finds a room, a command by the start of any word, and what is there says what it is", () => {
  assert.ok(commandHit("Time travel", "tra") && commandHit("Share", "sh"));
  assert.ok(!commandHit("Share", "are"));
  const el = more();
  el._q = "lou";
  let hits = el.hits("lou") as { name: string; run(): void }[];
  assert.equal(hits[0]!.name, "Lounge");
  hits[0]!.run();
  const at = sample.floors.find((f) => f.rooms.some((r) => r.name === "Lounge"))!;
  assert.deepEqual(el.events, [["more-sheet", null], ["bar-do", { what: "room", value: `${at.id}|${at.rooms.find((r) => r.name === "Lounge")!.id}` }]]);
  hits = el.hits("cam");
  assert.equal(hits[0]!.name, "Cameras");
  assert.match(flat(el.render()), /role="option" id=hit-0 aria-selected=true/);
  el._q = "zzzz";
  assert.match(flat(el.render()), /class="none"/);
});

test("the switch of the cards closes them all or opens them again; its name leads to the list", () => {
  const el = more({ cards: { total: 3, hidden: 1 } });
  assert.match(flat(el.render()), />2\/3</);
  assert.match(flat(more({ cards: { total: 3, hidden: 3 } }).render()), /role="switch" aria-checked=false aria-label=Cards/);
  assert.doesNotMatch(flat(more({ cards: { total: 0, hidden: 0 } }).render()), />Cards</, "no cards, no switch");
});

// ---- the blinds

test("the blinds: More has them only in a home with blinds; one tap moves a floor's", () => {
  const id = "cover.test_blind";
  const b = structuredClone(sample);
  b.floors[0]!.placements.push({ entity_id: id, x: 1, z: 1 } as never);
  const calls: unknown[] = [];
  const hass = { ...HASS, states: { [id]: { entity_id: id, state: "open", attributes: { friendly_name: "Test blind", device_class: "blind", current_position: 40, supported_features: 15 } } }, callService: (...a: unknown[]) => (calls.push(a), Promise.resolve()) };
  assert.deepEqual(coverFloors(HASS as never, sample), []);
  const floors = coverFloors(hass as never, b);
  assert.equal(floors.length, 1);
  assert.ok(!labels(more().render()).includes("Blinds"));
  const el = more({ building: b });
  el.hass = hass;
  assert.ok(labels(el.render()).includes("Blinds"));
  moveCovers(hass as never, [id], "close_cover");
  assert.deepEqual(calls.map((c) => (c as unknown[]).slice(0, 2)), [["cover", "close_cover"]]);
});

// ---- the panel behind it

function panel(): any {
  const p = new (Floorplan3dPanel as any)();
  p.hass = { ...HASS, user: { id: "u", is_admin: true, name: "x" }, themes: { darkMode: true } };
  p.data.building = structuredClone(sample);
  p.data.canEdit = true;
  p.willUpdate(new Map());
  p.focusRoomPanel = async () => undefined;
  return p;
}
const ask = (p: any, what: string, value: string | null = null) => p.onBarDo({ detail: { what, value } });

test("the clock shows from the start and stays; a place chosen on this device is kept, Off too", () => {
  const kept = new Map<string, string>();
  g.localStorage = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) };
  const prefs = settingById("clock")!;
  const env = { prefs: { get: (k: string) => kept.get(`home3d.${k}`) ?? null } };
  const p = panel();
  assert.equal(p._clock, "tl");
  kept.set("home3d.clock", "br");
  p.readPrefs();
  assert.equal(p._clock, "br");
  kept.set("home3d.clock", "off");
  p.readPrefs();
  assert.equal(p._clock, "off");
  assert.equal(prefs.read(env as never), "off");
  kept.clear();
  p.readPrefs();
  assert.equal(p._clock, "tl");
  assert.equal(prefs.read(env as never), "tl", "the Settings page says the same");
  delete g.localStorage;
});

test("a floor and a room are one tap; the open room again steps out, and a closed panel comes back", () => {
  const p = panel();
  const [ground, first] = p.data.building.floors;
  const room = ground.rooms[0].id;
  ask(p, "floor", ground.id);
  assert.deepEqual([p._floorId, p._roomId], [ground.id, null]);
  ask(p, "room", `${ground.id}|${room}`);
  assert.deepEqual([p._floorId, p._roomId], [ground.id, room]);
  p._shutRoom = room;
  ask(p, "room", `${ground.id}|${room}`);
  assert.deepEqual([p._roomId, p._shutRoom], [room, null], "its panel is back");
  ask(p, "room", `${ground.id}|${room}`);
  assert.equal(p._roomId, null);
  ask(p, "room", `${first.id}|${first.rooms[0].id}`);
  assert.equal(p._floorId, first.id, "a room of another floor brings its floor");
  ask(p, "floor", null);
  assert.deepEqual([p._floorId, p._roomId], [null, null]);
});

test("with the controls hidden there is no bar, whichever floor is open; the eye brings it back (#317)", () => {
  const p = panel();
  assert.match(flat(p.render()), /<fp3d-view-bar/);
  ask(p, "clean");
  for (const f of [null, ...p.data.building.floors.map((x: { id: string }) => x.id)]) {
    p._floorId = f;
    assert.doesNotMatch(flat(p.render()), /<fp3d-view-bar/, String(f));
  }
});

test("the prototypes are gone", () => {
  for (const f of ["./panel.ts", "./load-parts.ts", "./components/view3d.ts", "./components/editor/toolbar.ts", "./components/extensions.ts", "./settings/settings-page.ts"]) assert.doesNotMatch(src(f), /calm(Here|=|\.ts)|loadCalm/, f);
});

test("a room opens with its devices on a phone, unless one folded the last one; a card's phone view starts folded (#754)", async () => {
  const { Fp3dRoomPanel } = await import("./components/room-panel.ts");
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const el = new (Fp3dRoomPanel as unknown as new () => any)();
  el.findCleaner = () => undefined;
  const opened = (startFolded: boolean) => {
    Object.assign(el, { collapsible: true, startFolded, room: { id: "r" } });
    el.willUpdate(new Map([["room", null]]));
    return el.compact as boolean;
  };
  assert.equal(new (Fp3dRoomPanel as unknown as new () => { startFolded: boolean })().startFolded, true, "a card");
  assert.equal(opened(true), true);
  assert.equal(opened(false), false);
  assert.match(readFileSync(new URL("./panel.ts", import.meta.url), "utf8"), /\.startFolded=\$\{prefs\.get\("room_fold"\) === "1"\}/);
});
