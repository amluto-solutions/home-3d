// The view's bar (#754, #813): a phone's first row, lift, tiles and tab bar, the line of a wide screen, the column of rooms,
// and the pages that open from them, with everything today's view can do. Test homes made in code (big-home.fixture.ts).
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

const { Fp3dChipRow, rowPage, rowStep, rowTurn, rowWindow } = await import("./components/chip-row.ts");
const { Fp3dViewBar } = await import("./components/view-bar.ts");
const { Fp3dViewMore, commandHit } = await import("./components/view-more.ts");
const { Fp3dHomeList } = await import("./components/home-list.ts");
const { barLevel, barRows, roomGroups } = await import("./room-groups.ts");
const { coverFloors, moveCovers } = await import("./components/covers-list.ts");
const { Floorplan3dPanel } = await import("./panel.ts");
const { settingById } = await import("./settings/registry.ts");
const src = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
const sample = JSON.parse(readFileSync(new URL("../../custom_components/home_3d/sample/sample-home.json", import.meta.url), "utf8")) as Building;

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
const INFO = { walking: false, walk: true, mic: true, central: true, centralOpen: false, canSave: true, energy: [{ cls: "house", label: "House", value: "2.3 kW" }], stats: "" };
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

test("the rooms beside the one shown are those of its floor; the whole house has none", () => {
  const b = sample;
  const [ground] = b.floors;
  assert.deepEqual(barRows(place(b)).rooms, []);
  assert.equal(barLevel(place(b)), "house");
  const floor = barRows(place(b, ground!.id));
  assert.ok(floor.rooms.some((r) => r.name === "Lounge"));
  assert.equal(barLevel(place(b, ground!.id)), "floor");
  const lounge = ground!.rooms.find((r) => r.name === "Lounge")!;
  assert.deepEqual(barRows(place(b, ground!.id, lounge.id)).rooms, floor.rooms, "they stay while one is open");
  assert.equal(barLevel(place(b, ground!.id, lounge.id)), "room");
});

test("a home with one floor has no floor to choose: its rooms alone", () => {
  const one = oneFloorHome(sample);
  assert.ok(barRows(place(one)).rooms.length > 3);
  assert.equal(barLevel(place(one, one.floors[0]!.id)), "house");
  assert.deepEqual(barRows(place(oneFloorHome(sample, false))).rooms, []);
});

test("a room hidden from the list (#298) shows in the row only while it is open", () => {
  const b = structuredClone(sample);
  const r = b.floors[0]!.rooms[0]!;
  r.hide_in_picker = true;
  assert.ok(!barRows(place(b, b.floors[0]!.id)).rooms.some((x) => x.id === r.id));
  assert.ok(barRows(place(b, b.floors[0]!.id, r.id)).rooms.some((x) => x.id === r.id));
  const el = more({ building: b });
  el.sheet = "rooms";
  assert.ok(!flat(el.render()).includes(`<b>${r.name}</b>`), "nor on the page of rooms");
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

test("the row shows whole names only, two at least, and an arrow only where there are more (#819)", () => {
  const w = [100, 80, 120, 60, 90];
  assert.deepEqual(rowPage(w, 460, 0), { from: 0, to: 4, width: 458 }, "all fit: no arrow");
  assert.deepEqual(rowWindow(w, 300, 0, -1), { from: 0, to: 1, width: 182 }, "the arrow takes 44 px");
  assert.deepEqual(rowWindow(w, 360, 0, -1), { from: 0, to: 2, width: 304 });
  assert.equal(rowWindow(w, 200, 0, -1), null, "room for one name: no row");
  assert.equal(rowWindow([], 500, 0, -1), null);
  assert.deepEqual(rowWindow([90], 100, 0, 0), { from: 0, to: 0, width: 90 }, "a floor with one room");
  // the chosen one is always there
  for (let keep = 0; keep < w.length; keep++)
    for (const avail of [280, 320, 400])
      for (let from = 0; from < w.length; from++) {
        const p = rowWindow(w, avail, from, keep);
        if (p) assert.ok(p.from <= keep && keep <= p.to, `${keep} in ${avail} from ${from}`);
      }
  // forward and back reach every name, and end
  for (const avail of [320, 400, 460]) {
    const seen = new Set<number>();
    let p = rowWindow(w, avail, 0, -1)!;
    for (let n = 0; n < 9; n++) {
      for (let i = p.from; i <= p.to; i++) seen.add(i);
      assert.ok(p.width + (p.from > 0 ? 44 : 0) + (p.to < w.length - 1 ? 44 : 0) <= avail, `${avail}`);
      if (p.to === w.length - 1) break;
      p = rowWindow(w, avail, rowTurn(w, avail, p, 1), -1)!;
    }
    assert.equal(seen.size, w.length, `${avail}`);
    while (p.from > 0) {
      const back = rowWindow(w, avail, rowTurn(w, avail, p, -1), -1)!;
      assert.ok(back.from < p.from, `${avail}`);
      p = back;
    }
  }
  assert.match(src("./components/chip-row.ts"), /min-width: 44px;\s*height: var\(--vb-row, 44px\)/, "a finger has 44 px");
});

// ---- the bar

test("a wide screen has one line: the state of the house, its power, cameras, search, the microphone, More; the floors are the list in the picture (#821)", () => {
  const out = flat(bar().render());
  assert.match(out, /class="say"\s+aria-haspopup="dialog"\s+aria-expanded=false/);
  assert.match(out, /aria-label=Speak/);
  assert.match(out, /aria-label=Cameras/);
  assert.doesNotMatch(out, /class="lift/);
  assert.doesNotMatch(out, /class="tabs"|h3d-chip-row|h3d-home-tiles/);
  // the state leads to what is going on, not to the search (#808)
  const el = bar();
  el.open("now");
  assert.match(flat(el.render()), /<h3d-view-more/);
});

test("with a floor or a room the line is the way back, the rooms of the floor and all rooms (#813)", () => {
  const out = flat(bar({ floorId: sample.floors[0]!.id }).render());
  assert.match(out, /class="line place plate"/);
  assert.equal(out.match(/<h3d-chip-row/g)!.length, 1);
  assert.match(out, />All rooms</);
  assert.doesNotMatch(out, /class="say"/);
});

test("a computer has the rooms in a column and keeps the line of the house in a room", () => {
  const el = bar({ floorId: sample.floors[0]!.id });
  el._column = true;
  const out = flat(el.render());
  assert.match(out, /<h3d-room-column/);
  assert.match(out, /class="say"/);
  assert.doesNotMatch(out, /class="lift|line place/);
});

const tabIds = (v: unknown) => [...flat(v).matchAll(/class="tab" data-id=([\w-]+)/g)].map((m) => m[1]);
const activeTab = (v: unknown) => /class="tab" data-id=(\w+) aria-current=page/.exec(flat(v))?.[1];

test("Home Assistant's menu is one tap away where it is out of sight, unless switched off (#848)", () => {
  const has = (ctx: Record<string, unknown>, phone: boolean) => /aria-label="Home Assistant"/.test(flat(bar(ctx, phone).render()));
  for (const phone of [true, false]) {
    assert.equal(has({ haMenu: true }, phone), true);
    assert.equal(has({ haMenu: true, haButton: false }, phone), false);
    assert.equal(has({ haMenu: false }, phone), false, "its sidebar is there");
  }
});

test("a phone has the state, the search, the lift, the tiles and a real tab bar", () => {
  const el = bar({}, true);
  const out = flat(el.render());
  assert.deepEqual(tabIds(el.render()), ["house", "rooms", "cameras", "more"]);
  assert.deepEqual(tabIds(bar({ cameras: false }, true).render()), ["house", "rooms", "more"]);
  for (const w of [/class="head plate"/, /class="state"/, /class="seek"/, /class="lift one"/, /<h3d-home-tiles/]) assert.match(out, w);
  assert.doesNotMatch(out, /class="line/);
  assert.equal(activeTab(el.render()), "house");
  el.open("rooms");
  assert.equal(activeTab(el.render()), "rooms");
  el.open("more");
  el.open("views");
  assert.equal(activeTab(el.render()), "more", "a page behind More");
  assert.equal(activeTab(bar({ camerasOn: true }, true).render()), "cameras");
});

test("the home switcher: one button with the home shown where it is on and there are two homes; its list opens one here", () => {
  const homes = [{ id: "a", name: "House" }, { id: "b", name: "Barn" }];
  const has = (o: Record<string, unknown>, phone: boolean) => / pick"/.test(flat(bar(o, phone).render()));
  const f = sample.floors[0]!.id;
  for (const phone of [true, false]) {
    assert.equal(has({}, phone), false, "off");
    assert.equal(has({ homes: homes.slice(0, 1), homeId: "a" }, phone), false, "one home");
    assert.equal(has({ homes, homeId: "b" }, phone), true);
    assert.equal(has({ homes, homeId: "b", floorId: f }, phone), true, "on a floor");
    assert.equal(has({ homes, homeId: "b", floorId: f, timeTravel: true }, phone), false);
    const el = bar({ homes, homeId: "b" }, phone);
    assert.match(flat(el.render()), /aria-label=Home switcher: Barn/);
    assert.match(flat(el.render()), /<span dir="auto">Barn</);
    const word = flat(bar({ homes, homeId: "b", homesWord: true }, phone).render());
    assert.match(word, /aria-label=Home switcher: Barn[^]*<span dir="auto">Homes</);
    assert.doesNotMatch(flat(el.render()), /<h3d-home-list/);
    el.toggleHomes();
    assert.match(flat(el.render()), /<h3d-home-list/);
    // a page of the menu takes its place
    el.open("more");
    assert.equal(el._homes, false);
  }
  const list = new (Fp3dHomeList as any)();
  Object.assign(list, { homes, home: "b", label: "Home switcher" });
  assert.match(flat(list.render()), /House[^]*aria-current=true[^]*Barn/);
  const said: unknown[] = [];
  list.dispatchEvent = (e: CustomEvent) => (said.push(e.detail), true);
  list.pick("a");
  list.pick("b");
  assert.deepEqual(said, ["a", null], "the one shown only closes the list");
});

test("a phone on a floor has the tiles of that floor, in a room only the way back; the tab bar stays, with the rows hidden too", () => {
  const b = sample;
  const floor = flat(bar({ floorId: b.floors[0]!.id }, true).render());
  assert.match(floor, /<h3d-home-tiles/);
  assert.match(floor, /class="lift/);
  const room = flat(bar({ floorId: b.floors[0]!.id, roomId: b.floors[0]!.rooms[0]!.id }, true).render());
  assert.match(room, /class="home plate"/);
  assert.doesNotMatch(room, /class="lift|class="seek|<h3d-home-tiles/);
  const bare = bar({}, true);
  bare.bare = true;
  assert.equal(tabIds(bare.render()).length, 4);
  assert.doesNotMatch(flat(bare.render()), /class="state|class="lift|home-tiles/);
  const wide = bar();
  wide.bare = true;
  assert.equal(flat(wide.render()).trim(), "", "a wide screen hides the whole bar");
});

test("a larger screen has the tiles in one row above its line where this device wants them; what needs the room takes it (#863)", () => {
  const f = sample.floors[0]!;
  const tiles = (over: object, phone = false) => /<h3d-home-tiles[^>]*class="thumb shelf \s*"[^>]*row=true/.test(flat(bar({ tilesOn: true, ...over }, phone).render()));
  assert.equal(tiles({}), true);
  assert.equal(tiles({ tilesOn: false }), false, "where one chose phones only");
  assert.equal(tiles({ floorId: f.id }), true, "a floor keeps the house's tiles");
  assert.equal(tiles({ floorId: f.id, roomId: f.rooms[0]!.id }), false, "an open room");
  assert.equal(tiles({ camerasOn: true }), false);
  assert.equal(tiles({ timeTravel: true }), false);
  assert.equal(tiles({}, true), false, "a phone has its four at the thumb");
  // a lamp is on: "All lights off" stands in the bar, unless the first tiles have it
  const lamp = "light.lamp";
  const pts = f.rooms[0]!.points;
  const mid = (k: 0 | 1) => pts.reduce((n, p) => n + p[k], 0) / pts.length;
  const lit = { ...sample, floors: [{ ...f, placements: [{ entity_id: lamp, x: mid(0), z: mid(1) }] }] } as unknown as Building;
  const lights = (over: Record<string, unknown>, own: object = {}) => {
    const el = bar({ building: lit, ...over });
    Object.assign(el, { hass: { ...HASS, states: { [lamp]: { entity_id: lamp, state: "on", attributes: {}, last_changed: "", last_updated: "" } } } }, own);
    return />All lights off</.test(flat(el.render()));
  };
  assert.equal(lights({ tilesOn: false }), true);
  assert.equal(lights({ tilesOn: true }), false, "its first tile has that button");
  assert.equal(lights({ tilesOn: true, building: { ...lit, settings: { ...lit.settings, home_tiles: ["night"] } } }), true, "no such tile");
  // a phone on its side is too low for the tiles
  assert.equal(lights({ tilesOn: true }, { _short: true }), true);
  const bare = bar({ tilesOn: true });
  bare.bare = true;
  assert.equal(flat(bare.render()).trim(), "");
});

test("the floors of a phone are one small button that says where one is; a tap opens the list, a choice closes it (#851)", () => {
  const f = sample.floors[0]!;
  const el = bar({}, true) as unknown as { _floors: boolean; render(): unknown };
  const count = () => (/<nav[^>]*class="lift[\s\S]*?<\/nav>/.exec(flat(el.render()))?.[0].match(/<button/g) ?? []).length;
  assert.equal(count(), 0);
  assert.match(flat(el.render()), /class="lift one" aria-expanded="false"/);
  el._floors = true;
  assert.equal(count(), sample.floors.length + 1, "each floor and the whole house");
  assert.doesNotMatch(flat(el.render()), /class="lift one"/);
  assert.ok(flat(bar({ floorId: f.id }, true).render()).includes(`: ${f.name}"`), "its name for a screen reader");
});

test("a home with one floor has no lift", () => {
  assert.doesNotMatch(flat(bar({ building: oneFloorHome(sample) }, true).render()), /class="lift/);
});

test("in time travel a phone keeps the floors alone, a wide screen its way back; while walking there is no bar", () => {
  const at = { timeTravel: true, floorId: sample.floors[0]!.id };
  const phone = flat(bar(at, true).render());
  assert.match(phone, /class="lift/);
  assert.doesNotMatch(phone, /class="tabs"|class="state/);
  assert.match(flat(bar(at).render()), /class="line place/);
  assert.equal(flat(bar({}, false, { walking: true }).render()), "");
});

test("put-away notices are counted in the bar", () => {
  assert.match(flat(bar({ notices: 2 }).render()), /<i class="count">2<\/i>/);
  assert.match(flat(bar({ notices: 2 }, true).render()), /<i class="dot l1">/);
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

test("Back from a page behind More leads to More, then to the house", () => {
  const el = bar({}, true);
  el.open("more");
  el.open("change");
  assert.equal(el.parent, "more");
  el.changeTile(2);
  assert.deepEqual([el.sheet, el.parent, el.slotAt], ["tile", "change", 2]);
  el.open("change");
  assert.equal(el.parent, "more", "the way on stays known");
  el.open(null);
  el.changeTile(1);
  assert.equal(el.parent, null, "from the tile itself: back to the house");
});

// ---- the pages: nothing of the old view is lost

const labels = (v: unknown) => [...flat(v).matchAll(/class="row(?: switch)?"[^>]*>.*?<span>([^<]*)<\/span>/gs)].map((m) => m[1]);
/** The switches of a page: their names, how they stand, and a press. */
function switches(v: unknown, out: { label: string; on: boolean; press: () => void }[] = []): { label: string; on: boolean; press: () => void }[] {
  if (Array.isArray(v)) v.forEach((x) => switches(x, out));
  else if (v && typeof v === "object" && "strings" in v) {
    const r = v as { strings: readonly string[]; values: unknown[] };
    if (r.strings[0]!.startsWith('<button class="row switch"')) out.push({ on: r.values[0] === "true", label: String(r.values[4]), press: r.values[2] as () => void });
    else r.values.forEach((x) => switches(x, out));
  }
  return out;
}
const page = (el: any, sheet: string) => ((el.sheet = sheet), el.render());

test("More is a short list, last the editor and what else changes the house, for those who may; nothing of the old view is lost", () => {
  const el = more({ notices: 1, haMenu: true }, true);
  assert.deepEqual(labels(page(el, "more")), ["Style of the house", "Views", "Share", "This phone", "Recent changes", "Messages", "Open editor", "Change the house"], "its button stands in the bar (#848)");
  assert.ok(labels(page(more({ haMenu: true, haButton: false }, true), "more")).includes("Home Assistant"), "switched off: under More");
  assert.match(flat(el.render()), /<slot name="home">/, "the home switcher");
  assert.deepEqual(labels(page(el, "change")), ["Tiles of the first screen", "Extensions", "Settings"], "the editor is there once, under More itself (#920)");
  assert.deepEqual(labels(page(el, "views")), ["Walk", "Time travel", "Room on its own", "Floating cards", "What shows", "Hide controls"]);
  assert.equal(labels(page(more(), "views")).filter((x) => x === "Floating cards").length, 1, "a wide screen has their page too");
  assert.match(flat(page(el, "views")), /<h3>Saved views<\/h3>.*<b>Save this view<\/b>/s);
  assert.ok(flat(page(el, "rooms")).includes("<b>Lounge</b>"));
  const find = flat(page(el, "find"));
  assert.match(find, /type="search"/);
  assert.ok(find.includes("<b>Lounge</b>"), "the rooms under the empty field");
  // and every command is in the search
  const all = (el.commands() as { label: string }[]).map((c) => c.label);
  for (const w of ["Cameras", "Favourites", "Walk", "Time travel", "Share", "Save this view", "Hide controls", "What shows", "Edit", "Extensions", "Settings", "Home Assistant", "Messages"]) assert.ok(all.includes(w), w);
});

test("who may not edit has no last row; the locked wall tablet neither settings, styles nor time travel", () => {
  const viewer = more({ canEdit: false });
  assert.ok(!labels(page(viewer, "more")).includes("Change the house"));
  assert.ok(labels(page(viewer, "more")).includes("This screen"));
  const el = more({ canEdit: false, tablet: true, share: false, haMenu: false });
  assert.deepEqual(labels(page(el, "more")), ["Views", "Recent changes"]);
  assert.deepEqual(labels(page(el, "views")).includes("Time travel"), false);
  const all = (el.commands() as { label: string }[]).map((c) => c.label);
  for (const w of ["Edit", "Extensions", "Settings", "Share", "Time travel", "Home Assistant"]) assert.ok(!all.includes(w), w);
  for (const w of ["What shows", "Hide controls", "Walk"]) assert.ok(all.includes(w), w);
});

test("the search finds a room, a command by the start of any word, and what is there says what it is", () => {
  assert.ok(commandHit("Time travel", "tra") && commandHit("Share", "sh"));
  assert.ok(!commandHit("Share", "are"));
  const el = more();
  el.sheet = "find";
  el._q = "lou";
  assert.match(flat(el.render()), /<h3d-results[^>]*\.q=lou/, "the answers have a part of their own (#810)");
  // a room of the answers opens it
  const at = sample.floors.find((f) => f.rooms.some((r) => r.name === "Lounge"))!;
  const room = at.rooms.find((r) => r.name === "Lounge")!;
  el.run("room", `${at.id}|${room.id}`);
  assert.deepEqual(el.events, [["more-sheet", null], ["bar-do", { what: "room", value: `${at.id}|${room.id}` }]]);
});

test("the floating cards have a page: all of them with one switch, then each by its name (#824)", () => {
  const cardList = [{ key: "a", name: "Washer", icon: "w", on: true, when: "always" }, { key: "b", name: "Dryer", icon: "d", on: false, when: "never" }];
  const el = more({ cards: { total: 2, hidden: 1 } }, false, { cardList });
  assert.match(flat(page(el, "views")), />1\/2</);
  const rows = switches(page(el, "cards"));
  assert.deepEqual(rows.map((r) => [r.label, r.on]), [["All cards", true]]);
  rows[0]!.press();
  assert.deepEqual(el.events, [["bar-do", { what: "cards-all", value: "0" }]]);
  const out = flat(page(el, "cards"));
  for (const w of ["Washer", "Dryer"]) assert.match(out, new RegExp(`role="radiogroup" aria-label=${w}`), w);
  assert.equal(out.match(/aria-checked=true/g)?.length, 3, "all of them, and one choice for each card (#842)");
  assert.doesNotMatch(flat(page(more({ cards: { total: 0, hidden: 0 } }), "views")), />Floating cards</, "no cards, no row");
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

test("a floor and a room are one tap; on a phone the open room again opens its menu, and then shuts it (#803)", (t) => {
  g.matchMedia = () => ({ matches: true, addEventListener: () => undefined, removeEventListener: () => undefined });
  t.after(() => delete g.matchMedia);
  const p = panel();
  const [ground, first] = p.data.building.floors;
  const room = ground.rooms[0].id;
  ask(p, "floor", ground.id);
  assert.deepEqual([p._floorId, p._roomId], [ground.id, null]);
  ask(p, "room", `${ground.id}|${room}`);
  assert.deepEqual([p._floorId, p._roomId], [ground.id, room]);
  assert.equal(p.roomPanelShown, false);
  ask(p, "room", `${ground.id}|${room}`);
  assert.deepEqual([p._roomId, p.roomPanelShown], [room, true]);
  ask(p, "room", `${ground.id}|${room}`);
  assert.deepEqual([p._roomId, p.roomPanelShown], [room, false]);
  ask(p, "room", `${first.id}|${first.rooms[0].id}`);
  assert.equal(p._floorId, first.id, "a room of another floor brings its floor");
  ask(p, "floor", null);
  assert.deepEqual([p._floorId, p._roomId], [null, null]);
});

test("with the controls hidden the bar knows it, whichever floor is open; the tab House brings the rows back (#317, #813)", () => {
  const p = panel();
  assert.match(flat(p.render()), /<h3d-view-bar/);
  ask(p, "clean");
  for (const f of [null, ...p.data.building.floors.map((x: { id: string }) => x.id)]) {
    p._floorId = f;
    assert.match(flat(p.render()), /<h3d-view-bar\s+\.bare=true/, String(f));
  }
  ask(p, "home");
  assert.equal(p._clean, false);
  assert.equal(p._floorId, null);
});

test("the prototypes are gone", () => {
  for (const f of ["./panel.ts", "./load-parts.ts", "./components/view3d.ts", "./components/editor/toolbar.ts", "./components/extensions.ts", "./settings/settings-page.ts"]) assert.doesNotMatch(src(f), /calm(Here|=|\.ts)|loadCalm/, f);
});

test("the message with Undo stands at the foot of an open sheet: the tiles under it are no obstacle (#835)", () => {
  const at = (top: number, bottom: number) => ({ getBoundingClientRect: () => ({ left: 0, right: 412, top, bottom, width: 412, height: bottom - top }) });
  const [tiles, sheet, tabs] = [at(463, 760), at(52, 772), at(772, 852)];
  const foot = (open: boolean) => {
    const has: Record<string, unknown[]> = { ".thumb, .line, .tabs": [tiles, tabs], ".sheet": open ? [sheet] : [] };
    const root = { querySelectorAll: (sel: string) => has[sel] ?? [], querySelector: (sel: string) => has[sel]?.[0] ?? null };
    return (Fp3dViewBar.prototype as unknown as { atFoot(): unknown[] }).atFoot.call({ renderRoot: root });
  };
  assert.deepEqual(foot(false), [tiles, tabs]);
  assert.deepEqual(foot(true), [sheet, tabs]);
});

test("a long press on a tile of any page opens that tile's own settings (#854, #860)", () => {
  const at = (slot: number) => {
    const did: unknown[] = [];
    const el = Object.create(Fp3dViewBar.prototype) as { slotAt: number };
    Object.defineProperties(el, { do: { value: (...a: unknown[]) => did.push(a) }, open: { value: (s: string) => did.push(s) }, requestUpdate: { value: () => {} } });
    (el as unknown as { changeTile(n: number): void }).changeTile(slot);
    return did;
  };
  assert.deepEqual(at(3), ["tile"]);
  assert.deepEqual(at(4), ["tile"]);
});
