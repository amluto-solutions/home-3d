// The parts of the view a tile of the first screen can switch (#880): one list with the menu, only what the home has, and
// nothing of it changes the plan.
import assert from "node:assert/strict";
import { test } from "node:test";
import { faceClass, isCrowded } from "./components/tile-face.ts";
import type { BarContext, BarInfo } from "./components/view-bar.ts";
import { tileFacts, tileThere, tileView, type HomeTile } from "./home-tiles.ts";
import type { Building, TileSpec } from "./model.ts";
import { viewSections, viewSetting } from "./settings/view-settings.ts";
import { refName, tileIndex, findIn, viewIndex } from "./tile-choices.ts";
import type { HomeAssistant } from "./types.ts";
import { partsById, runPart, viewParts, type ViewEnv } from "./view-parts.ts";

const st = (entity_id: string, state: string, attributes = {}) => ({ entity_id, state, attributes, last_changed: "", last_updated: "" });
const homeOf = (ids: [string, string, object?][], admin = true) => ({ language: "en", locale: { language: "en" }, config: { unit_system: { temperature: "°C" } }, states: Object.fromEntries(ids.map(([id, s, a]) => [id, st(id, s, a)])), entities: {}, devices: {}, areas: {}, user: { id: "u", is_admin: admin } }) as unknown as HomeAssistant;
const plan = (ids: string[] = [], settings = {}) =>
  ({ version: 1, energy: {}, floors: ["Ground floor", "First floor"].map((name, i) => ({ id: `f${i}`, name, rooms: i ? [] : [{ id: "r", name: "Lounge", points: [[0, 0], [5, 0], [5, 5], [0, 5]] }], openings: [], furniture: [], placements: i ? [] : ids.map((entity_id) => ({ entity_id, x: 1, z: 1 })), outline: [], stairs: [], walls: [] })), settings: { roof: { type: "none" }, ...settings } }) as unknown as Building;
const ctx = (over = {}) => ({ floors: [], floorId: null, roomId: null, cameras: false, camerasOn: false, cards: { total: 0, hidden: 0 }, plan2d: false, timeTravel: false, look: "day", canEdit: false, tablet: false, haMenu: false, notices: 0, solo: false, ...over }) as unknown as BarContext;
const info = (over = {}) => ({ energy: [], walk: false, walking: false, flows: null, ...over }) as unknown as BarInfo;
const prefs = (kept: Record<string, string> = {}) => ({ kept, get: (k: string) => kept[k] ?? null, set: (k: string, v: string | null) => void (v === null ? delete kept[k] : (kept[k] = v)) });
const env = (over: Partial<ViewEnv> = {}): ViewEnv => ({ hass: homeOf([]), building: plan(), ctx: ctx(), info: info(), prefs: prefs(), ...over });
const ids = (e: ViewEnv) => viewParts(e).map((p) => p.id);
/** What the panel and the preferences are told by a tap. */
function tap(e: ViewEnv, id: string): unknown[] {
  const told: unknown[] = [];
  runPart(partsById(viewParts(e)).get(id)!, { dispatchEvent: (x: CustomEvent) => (told.push([x.type, x.detail]), true) } as unknown as EventTarget, e);
  return told;
}

test("a home is offered what it has: no meter no power flow, no camera no camera wall, no readings no colours", () => {
  const bare = ids(env());
  for (const id of ["flows", "weather", "trail", "alarm_map", "motion_pins", "door_pins", "cameras", "walk", "cards", "heat:temperature"]) assert.ok(!bare.includes(id), id);
  for (const id of ["solo", "plan2d", "tt", "clean", "styles", "explode", "markers", "floor:f0", "style:day"]) assert.ok(bare.includes(id), id);
  const hass = homeOf([["weather.home", "sunny"], ["binary_sensor.move", "off", { device_class: "motion" }], ["binary_sensor.door", "off", { device_class: "door" }], ["alarm_control_panel.home", "disarmed"], ["sensor.warm", "21", { device_class: "temperature", unit_of_measurement: "°C" }]]);
  const rich = ids(env({ hass, building: plan(["binary_sensor.move", "binary_sensor.door", "sensor.warm"], { views: [{ id: "v1", name: "Garden" }] }), ctx: ctx({ cameras: true, cards: { total: 2, hidden: 0 } }), info: info({ flows: false, walkable: true }) }));
  for (const id of ["flows", "weather", "trail", "alarm_map", "motion_pins", "door_pins", "cameras", "walk", "cards", "heat:temperature", "saved:v1"]) assert.ok(rich.includes(id), id);
  assert.ok(!rich.includes("heat:co2"));
  assert.equal(rich[0], "flows", "the one people ask for first");
  assert.equal(new Set(rich).size, rich.length);
});

test("every switch of the page What shows is offered by itself", () => {
  const hass = homeOf([["weather.home", "sunny"], ["binary_sensor.move", "off", { device_class: "motion" }], ["binary_sensor.door", "off", { device_class: "door" }], ["alarm_control_panel.home", "disarmed"]]);
  const all = ids(env({ hass, building: plan(["binary_sensor.move", "binary_sensor.door"], { vacuum_maps: [{}] }), ctx: ctx({ cameras: true, haMenu: true }), info: info({ flows: true }) }));
  const rows = viewSections({ floors: 2, floorOpen: false, roof: true, plan2d: false, kiosk: false, vacuums: true, haMenu: true, admin: true }).flatMap((s) => s.rows.map((r) => r.id));
  for (const id of rows.filter((x) => viewSetting(x)!.control.kind === "switch")) assert.ok(all.includes(id), id);
});

test("the power flow: a tap opens it, the next one closes it, and the tile says the house's watts", () => {
  const off = env({ info: info({ flows: false, energy: [{ cls: "total", label: "Use", value: "640 W" }] }) });
  assert.deepEqual(tap(off, "flows"), [["bar-do", { what: "flows", value: "1" }]]);
  const on = { ...off, info: { ...off.info!, flows: true } };
  assert.deepEqual(tap(on, "flows"), [["bar-do", { what: "flows", value: "0" }]]);
  const view = (e: ViewEnv, spec: TileSpec) => {
    const f = tileFacts(e.hass, e.building, []);
    const tile: HomeTile = { slot: 0, ref: spec.ref ?? "", auto: false, spec };
    const parts = partsById(viewParts(e));
    return tileThere(e.hass, e.building, f, [], [], tile, parts) ? tileView(e.hass, e.building, tile, f, [], [], new Set(), [], parts) : null;
  };
  const v = view(on, { ref: "view:flows" })!;
  assert.deepEqual([v.title, v.detail, v.lit, v.pressed, v.open], ["Power flow", "On · 640 W", true, true, { what: "view", value: "flows" }]);
  assert.deepEqual([view(off, { ref: "view:flows" })!.detail, view(off, { ref: "view:flows" })!.pressed], ["Off · 640 W", false]);
  // a tile that is on has a tinted face, one that is off has none
  assert.deepEqual([v, view(off, { ref: "view:flows" })!].map((x) => faceClass(x, {})), ["tile lit is-on", "tile"]);
  assert.equal(view(env(), { ref: "view:flows" }), null, "a home without a meter: not there");
  // the tap of another tile, and a tile that only does this
  const lamp = view({ ...on, hass: homeOf([["light.a", "off", { friendly_name: "Lamp" }]]) }, { ref: "light.a", tap: { action: "none", view: "flows" } })!;
  assert.deepEqual([lamp.title, lamp.lit, lamp.pressed, lamp.open.what], ["Lamp", false, true, "view"]);
  assert.deepEqual([view(on, { tap: { action: "none", view: "flows" } })!.title, view(on, { name: "Watts", ref: "view:flows" })!.title], ["Power flow", "Watts"]);
  assert.equal(view({ ...env(), hass: homeOf([["light.a", "off"]]) }, { ref: "light.a", tap: { action: "none", view: "flows" } })!.open.what, "none", "a part that is gone: nothing");
});

test("a switch is written where the menu writes it, on this screen only", () => {
  const hass = homeOf([["weather.home", "sunny"], ["sensor.warm", "21", { device_class: "temperature", unit_of_measurement: "°C" }]]);
  const e = env({ hass, building: plan(["sensor.warm"]) });
  const before = JSON.stringify(e.building);
  assert.deepEqual(tap(e, "weather"), [["view-change", { id: "weather" }]]);
  assert.equal(viewSetting("weather")!.read({ building: null, hass, prefs: e.prefs }), false);
  assert.deepEqual(tap({ ...e, ctx: ctx({ plan2d: true }) }, "weather")[0], ["bar-do", { what: "plan2d", value: "0" }], "nothing of it shows on the flat plan");
  tap(e, "heat:temperature");
  const heat = () => viewSetting("heat")!.read({ building: null, hass, prefs: e.prefs });
  assert.equal(heat(), "none", "it is on by itself (#839)");
  tap(e, "heat:temperature");
  assert.equal(heat(), "temperature");
  assert.equal(JSON.stringify(e.building), before);
});

test("a floor colour is not on while the power flow hides it; a tap then ends the flow (#882)", () => {
  const hass = homeOf([["sensor.warm", "21", { device_class: "temperature", unit_of_measurement: "°C" }], ["sensor.damp", "50", { device_class: "humidity", unit_of_measurement: "%" }]]);
  const e = (flows: boolean | null) => env({ hass, building: plan(["sensor.warm", "sensor.damp"]), info: info({ flows, heat: "temperature" }) });
  const on = (flows: boolean | null) => partsById(viewParts(e(flows))).get("heat:temperature")!.on;
  assert.deepEqual([on(null), on(false), on(true)], [true, true, false]);
  assert.deepEqual(tap(e(true), "heat:temperature"), [["bar-do", { what: "flows", value: "0" }]], "the colour is chosen already");
  assert.deepEqual(tap(e(true), "heat:humidity"), [["bar-do", { what: "flows", value: "0" }], ["bar-do", { what: "layer-off", value: "heat" }], ["view-change", { id: "heat" }]]);
});

test("the tile of the floor and of the style one is at looks as one that is on (#882)", () => {
  const e = env({ ctx: ctx({ floorId: "f1" }) });
  const face = (ref: string) => {
    const f = tileFacts(e.hass, e.building, []);
    return faceClass(tileView(e.hass, e.building, { slot: 0, ref, auto: false, spec: { ref } }, f, [], [], new Set(), [], partsById(viewParts(e))), {});
  };
  assert.deepEqual(["view:floor:f1", "view:floor:f0", "view:style:day", "view:style:neon"].map(face), ["tile lit is-on", "tile", "tile lit is-on", "tile"]);
});

test("a row with several choices comes back as it was", () => {
  const e = env({ prefs: prefs({ clock: "br" }) });
  tap(e, "clock");
  assert.equal(e.prefs.get("clock"), "off");
  tap(e, "clock");
  assert.equal(e.prefs.get("clock"), "br");
});

test("what goes somewhere: a floor, a style, a saved view (from the flat plan by way of 3D)", () => {
  const e = env({ building: plan([], { views: [{ id: "v1", name: "Garden" }] }), ctx: ctx({ plan2d: true, floorId: "f1" }) });
  assert.deepEqual(tap(e, "saved:v1"), [["bar-do", { what: "plan2d", value: "0" }], ["bar-do", { what: "saved-view", value: "v1" }]]);
  assert.deepEqual(tap(e, "floor:f0"), [["bar-do", { what: "floor", value: "f0" }]]);
  assert.deepEqual(tap(e, "style:neon"), [["bar-do", { what: "look", value: "neon" }]]);
  const p = partsById(viewParts(e));
  assert.deepEqual([p.get("floor:f1")!.here, p.get("floor:f0")!.here, p.get("style:day")!.here, p.get("tt")!.on], [true, false, true, null]);
  // the saved view the camera stands at, until it moves on (#885); the flat plan has none
  const at = (saved: string | null, plan2d = false) => partsById(viewParts({ ...e, ctx: ctx({ plan2d }), info: info({ saved }) })).get("saved:v1")!.here;
  assert.deepEqual([at("v1"), at("v2"), at(null), at("v1", true)], [true, false, false, false]);
});

test("the list of the tile page: by words, after the home's own things, and a part that is gone is still called something", () => {
  const e = env({ info: info({ flows: false }) });
  const parts = viewParts(e);
  const t = (k: string) => k;
  const all = tileIndex(e.hass, e.building, [], [], t, parts);
  assert.equal(findIn(all, "power", 5)[0]!.ref, "view:flows");
  assert.ok(!findIn(all, "", 60).some((x) => x.ref.startsWith("view:")), "behind a row of their own until somebody types");
  assert.equal(viewIndex(parts, t).length, parts.length);
  assert.equal(refName(e.hass, e.building, "view:flows", [], t, parts), "Power flow");
  assert.equal(refName(e.hass, e.building, "view:gone", [], t, parts), "card_view_3d");
});

test("a tile knows when its name has no room beside its button on a phone (#879)", () => {
  for (const [title, button] of [["5 luces encendidas", "Apagar"], ["1 lumière allumée", "Éteindre"], ["1 światło włączone", "Wyłącz"], ["5 světel svítí", "Vypnout"], ["Main bedroom", "Apagar"], ["Lamp by the garden door", "Off"]]) assert.ok(isCrowded(title!, button!), title);
  // the button says Undo: its word counts, and where both are long it shows its sign
  const v = { title: "Leuchten", detail: "", button: { label: "Aus" } } as unknown as Parameters<typeof faceClass>[0];
  assert.equal(faceClass(v, { button: true }), "tile two beside");
  // short words stand beside the sign, a long one starts in its line and goes on below it
  assert.equal(faceClass({ ...v, title: "Master bedroom" }, { button: true }), "tile two beside");
  assert.equal(faceClass({ ...v, title: "Wohnzimmer" }, { button: true }), "tile two crowd");
  assert.equal(faceClass(v, {}), "tile");
  // the lights keep every line beside their sign (#941)
  assert.equal(faceClass({ ...v, open: { what: "lights", value: null } }, { button: true }), "tile two beside");
  assert.equal(faceClass(v, { button: true, label: "Annuler" }), "tile two crowd beside");
  assert.equal(faceClass(v, { button: true, label: "Rückgängig" }), "tile two crowd bare beside");
  // these fit: they keep their look
  for (const [title, button] of [["28 lights on", "Off"], ["Airing cupboard", "Off"], ["Main bedroom", "Off"], ["5 Lichter an", "Aus"], ["Lamp", "On"]]) assert.ok(!isCrowded(title!, button!), title);
});
