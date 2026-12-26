// The list behind the first screen's tiles (#860): what the first lists still mean, how a list is written, its pages, and
// what each tile of it says and does. Made-up homes only.
import assert from "node:assert/strict";
import { test } from "node:test";
import { houseTiles, tileFacts, tileThere, tileView, touches, type TileView } from "./home-tiles.ts";
import { litRooms } from "./lights-once.ts";
import type { Building, TileSpec } from "./model.ts";
import { goneLinks, replaceEntity } from "./plan-faults.ts";
import { roomTiles } from "./room-tiles.ts";
import { signOf, stateWords, tone } from "./state-words.ts";
import { attributesOf, findIn, pageIndex, refName, serviceIndex, tileIndex } from "./tile-choices.ts";
import { about, changed, isFirstList, keysOf, moved, pagesOf, specOf, without, written, type TileEntry } from "./tile-list.ts";
import { withoutEntities } from "./transfer.ts";
import type { HomeAssistant } from "./types.ts";

const room = (id: string, name: string, x: number) => ({ id, name, area_id: `area_${id}`, points: [[x, 0], [x + 4, 0], [x + 4, 4], [x, 4]] as [number, number][] });
const at = (entity_id: string, x: number) => ({ entity_id, x, z: 2, y: null });

function home(home_tiles?: TileEntry[] | null, settings: object = {}, placements: unknown[] = [at("light.a", 1), at("light.b", 5)]): Building {
  const floor = { id: "f0", name: "Ground floor", elevation: 0, height: 2.5, outline: [], rooms: [room("hall", "Hallway", 0), room("lounge", "Lounge", 4)], openings: [], furniture: [], placements, areas: [], walls: [], stairs: [], voids: [] };
  return { version: 1, floors: [floor], energy: {}, settings: { ...settings, ...(home_tiles === undefined ? {} : { home_tiles }) } } as unknown as Building;
}
const STATES: Record<string, [string, Record<string, unknown>?]> = {
  "light.a": ["on"],
  "light.b": ["off"],
  "sensor.outside": ["7.4", { friendly_name: "Outside", device_class: "temperature", unit_of_measurement: "°C" }],
  "sensor.words": ["ready_to_go", { friendly_name: "Washer" }],
  "binary_sensor.leak": ["on", { friendly_name: "Leak", device_class: "moisture" }],
  "person.sam": ["home", { friendly_name: "Sam" }],
  "timer.egg": ["active", { friendly_name: "Egg", finishes_at: new Date(Date.now() + 249_500).toISOString() }],
  "timer.rest": ["idle", { friendly_name: "Rest" }],
  "weather.home": ["partlycloudy", { friendly_name: "Weather", temperature: 11.6 }],
  "number.speed": ["3", { friendly_name: "Speed", unit_of_measurement: "x" }],
  "switch.freezer": ["on", { friendly_name: "Freezer" }],
  "climate.lounge": ["heat", { friendly_name: "Lounge heat", temperature: 20, current_temperature: 19 }],
};
function ha(extra: Partial<HomeAssistant> = {}): HomeAssistant {
  return { language: "en", locale: { language: "en" }, config: { unit_system: { temperature: "°C" }, state: "RUNNING" }, areas: {}, devices: {}, entities: {}, states: Object.fromEntries(Object.entries(STATES).map(([id, [state, attributes = {}]]) => [id, { entity_id: id, state, attributes, last_changed: "", last_updated: "" }])), ...extra } as unknown as HomeAssistant;
}
function look(b: Building, hass = ha(), guarded = new Set<string>()) {
  const rooms = roomTiles(hass, b, null);
  const f = tileFacts(hass, b, rooms);
  const { auto, tiles } = houseTiles(hass, b, f, rooms, []);
  return { auto, tiles, there: tiles.filter((x) => tileThere(hass, b, f, rooms, [], x)), views: tiles.map((x) => (tileThere(hass, b, f, rooms, [], x) ? tileView(hass, b, x, f, rooms, litRooms(hass, b, rooms), guarded, []) : null)) };
}
const one = (spec: TileSpec, guarded?: Set<string>): TileView => look(home([spec]), ha(), guarded).views[0]!;

test("a list of the first kind means what it meant; null and nothing are automatic", () => {
  assert.ok(isFirstList(["auto", "night"]));
  assert.ok(isFirstList(["lights", "night", "door", "light.a"]));
  for (const l of [null, undefined, ["lights"], ["lights", "night", "door"], [{ ref: "lights" }, "night", "door", "light.a"]]) assert.ok(!isFirstList(l), JSON.stringify(l));
  const auto = look(home()).tiles.map((t) => t.ref);
  assert.deepEqual(look(home(null)).tiles.map((t) => t.ref), auto);
  assert.ok(look(home(["auto", "auto"])).auto);
  const first = look(home(["switch.freezer", "auto", "auto", "auto"]));
  assert.equal(first.tiles[0]!.ref, "switch.freezer");
  assert.ok(first.tiles.length > 1, "the other places are Home 3D's still");
  assert.ok(!first.auto);
});

test("a list of today is these tiles and no others, in this order, as short as it can be", () => {
  const list = ["night", "lights", "light.a"];
  assert.deepEqual(look(home(list)).tiles.map((t) => t.ref), list);
  assert.equal(look(home(["light.a"])).tiles.length, 1, "somebody wants one button");
  assert.deepEqual(written([{ ref: "night" }, { ref: "light.a", name: "", wide: undefined, tap: undefined }]), ["night", "light.a"]);
  const four = written(["a.a", "b.b", "c.c", "d.d"]);
  assert.deepEqual(four, [{ ref: "a.a" }, "b.b", "c.c", "d.d"]);
  assert.ok(!isFirstList(four));
  assert.deepEqual(written(four), four);
  assert.deepEqual(written([{ tap: { action: "service", target: "script.x", data: {} } }]), [{ tap: { action: "service", target: "script.x" } }]);
  assert.equal(written(Array.from({ length: 30 }, () => "night")).length, 24);
});

test("moving, deleting, changing; another device takes the old one's choices away, but not its width", () => {
  assert.deepEqual(moved(["a", "b", "c", "d"], 0, 2), ["b", "c", "a", "d"]);
  assert.deepEqual(moved(["a", "b", "c"], 2, 0), ["c", "a", "b"]);
  assert.deepEqual(moved(["a", "b"], 0, 9), ["b", "a"]);
  assert.deepEqual(without(["a", "b", "c"], 1), ["a", "c"]);
  assert.deepEqual(changed(["a", "b"], 1, { name: "B" }), ["a", { ref: "b", name: "B" }]);
  assert.deepEqual(specOf(changed([{ ref: "b", name: "B" }], 0, { name: undefined })[0]!), { ref: "b" });
  assert.deepEqual(about({ ref: "light.a", name: "Lamp", icon: "lamp", wide: true }, "light.b"), { ref: "light.b", wide: true });
  assert.deepEqual(about({ name: "Film", tap: { action: "service", target: "script.film" } }, "light.b"), { name: "Film", tap: { action: "service", target: "script.film" }, ref: "light.b" });
  assert.deepEqual(keysOf(["a", "b", "a", undefined]), ["a", "b", "a~2", "~1"]);
});

test("pages: four places each, a wide tile takes two, one alone in its row fills it", () => {
  const pages = (s: string) => pagesOf([...s], (c) => c === "W").map((p) => p.map((x) => `${x.item}${x.row}${x.col}${x.full ? "f" : ""}`).join(" "));
  assert.deepEqual(pages("a"), ["a00f"]);
  assert.deepEqual(pages("ab"), ["a00 b01"]);
  assert.deepEqual(pages("abc"), ["a00 b01 c10f"]);
  assert.deepEqual(pages("abcde"), ["a00 b01 c10 d11", "e00f"]);
  assert.deepEqual(pages("Wab"), ["W00f a10 b11"]);
  assert.deepEqual(pages("aWb"), ["a00f W10f", "b00f"]);
  assert.equal(pagesOf(Array.from({ length: 24 }, (_, i) => i), () => false).length, 6);
  assert.deepEqual(pages(""), []);
});

test("a chosen tile whose device is gone keeps its place in the list and is not drawn", () => {
  const { tiles, there } = look(home(["light.gone", "light.a", "room:none", "button:none", "chip:none"]));
  assert.equal(tiles.length, 5);
  assert.deepEqual(there.map((t) => t.ref), ["light.a"]);
  assert.equal(look(home([{ tap: { action: "navigate" } }])).there.length, 0, "nothing to do yet");
});

test("what only tells something shows its value, a number first, and a tap opens its details", () => {
  const v = one({ ref: "sensor.outside" });
  assert.deepEqual([v.title, v.detail, v.mdi, v.open], ["7.4 °C", "Outside", "thermometer", { what: "info", value: "sensor.outside" }]);
  assert.deepEqual([one({ ref: "sensor.words" }).title, one({ ref: "sensor.words" }).detail], ["Washer", "Ready to go"]);
  assert.ok(one({ ref: "binary_sensor.leak" }).warn);
  assert.ok(one({ ref: "person.sam" }).lit);
  const egg = one({ ref: "timer.egg" });
  assert.match(egg.detail, /^4:\d\d$/);
  assert.ok(egg.ticks);
  assert.ok(!one({ ref: "timer.rest" }).ticks);
  assert.match(one({ ref: "weather.home" }).title, /^12° · Partlycloudy$/);
  assert.equal(signOf(ha().states["weather.home"]), "weather-partly-cloudy");
  assert.equal(tone(ha().states["light.a"]), null);
  assert.equal(stateWords(ha(), "sensor.none"), "Does not answer");
  assert.equal(stateWords(ha(), "climate.lounge", "current_temperature"), "19");
});

test("name, value or both, and the value of another device", () => {
  const t = (spec: TileSpec) => { const v = one(spec); return [v.title, v.detail]; };
  assert.deepEqual(t({ ref: "sensor.outside", name: "Garden" }), ["7.4 °C", "Garden"]);
  assert.deepEqual(t({ ref: "sensor.outside", name: "Garden", show: "text" }), ["Garden", ""]);
  assert.deepEqual(t({ ref: "sensor.outside", show: "value" }), ["7.4 °C", ""]);
  assert.deepEqual(t({ ref: "light.b", name: "Lamp", value: "sensor.outside" }), ["Lamp", "7.4 °C"]);
  assert.deepEqual(t({ ref: "light.b", name: "Lamp", value: "climate.lounge", attribute: "temperature" }), ["Lamp", "20"]);
  assert.deepEqual(t({ ref: "light.b", name: "Lamp", value: "sensor.gone" }), ["Lamp", "Does not answer"]);
  assert.equal(one({ ref: "light.b", icon: "sofa" }).mdi, "sofa");
  assert.equal(one({ ref: "light.b", button: false }).button, null);
  assert.ok(one({ ref: "light.b" }).button);
});

test("what a tap does: by itself, details, on and off, a page, an action, nothing", () => {
  const tap = (ref: string | undefined, action: NonNullable<TileSpec["tap"]>, guarded?: Set<string>) => { const v = one({ ref, name: "X", tap: action }, guarded); return [v.open, v.ask] as const; };
  assert.deepEqual(one({ ref: "light.b", name: "X" }).open, { what: "device", value: "light.b" });
  assert.deepEqual(tap("light.b", { action: "more_info" })[0], { what: "info", value: "light.b" });
  assert.deepEqual(tap("light.b", { action: "toggle" })[0], { what: "toggle", value: "light.b", flip: { ids: ["light.b"], to: "on" } });
  assert.deepEqual(tap("room:hall", { action: "toggle" })[0], { what: "toggle", value: "room:hall", flip: { ids: ["light.a"], to: "off" } });
  assert.deepEqual(tap(undefined, { action: "navigate", target: "/lovelace/garden" })[0], { what: "path", value: "/lovelace/garden" });
  assert.deepEqual(tap(undefined, { action: "none" })[0], { what: "none", value: null });
  const data = { entity_id: "light.b" };
  assert.deepEqual(tap("light.b", { action: "service", target: "light.toggle", data }), [{ what: "service", value: "light.toggle", data }, false]);
  assert.equal(tap("light.b", { action: "service", target: "light.toggle", data }, new Set(["light.b"]))[1], true, "a device that asks first asks here too");
  assert.equal(tap("light.b", { action: "toggle" }, new Set(["light.b"]))[1], true);
});

test("ask first: chosen, or because the action reaches a device that asks", () => {
  assert.equal(one({ name: "X", tap: { action: "service", target: "script.x" } }).ask, false);
  assert.equal(one({ name: "X", tap: { action: "service", target: "script.x" }, confirm: true }).ask, true);
  const page = one({ ref: "light.b", tap: { action: "navigate", target: "/x" }, confirm: true });
  assert.deepEqual([page.ask, page.askButton], [false, true], "a page opens at once; the button beside it asks");
  const guarded = new Set(["switch.freezer"]);
  const hass = ha({ entities: { "switch.freezer": { entity_id: "switch.freezer", area_id: "kitchen", device_id: "d1" } } as never });
  assert.ok(touches(hass, "switch.turn_off", { entity_id: ["light.a", "switch.freezer"] }, guarded));
  assert.ok(touches(hass, "switch.turn_off", { target: { area_id: "kitchen" } }, guarded));
  assert.ok(touches(hass, "switch.turn_off", { device_id: "d1" }, guarded));
  assert.ok(touches(hass, "homeassistant.turn_off", { entity_id: "all" }, guarded));
  assert.ok(!touches(hass, "light.turn_off", { entity_id: "all" }, guarded));
});

test("a tile that only does something is called like the device it is for, else like its action or page", () => {
  assert.equal(one({ tap: { action: "service", target: "switch.toggle", data: { entity_id: "switch.freezer" } } }).title, "Freezer");
  assert.equal(one({ tap: { action: "service", target: "script.film_night" } }).title, "Film night");
  assert.equal(one({ tap: { action: "navigate", target: "/my-garden/plants" } }).title, "My garden plants");
});

test("the search: Home 3D's own, rooms, every entity that is not hidden; by any word, the nearest first", () => {
  const b = home(undefined, { buttons: [{ id: "x", label: "Film", action: "service", target: "script.film" }] });
  const hass = ha({ entities: { "sensor.words": { entity_id: "sensor.words", hidden: true } } as never, services: { light: { turn_on: { name: "Turn on" } }, script: { film: {} } }, panels: { a: { url_path: "my-garden", title: "Garden" }, b: { url_path: "x", title: null } } } as never);
  const list = tileIndex(hass, b, roomTiles(hass, b, null), [], (k) => k);
  const refs = list.map((x) => x.ref);
  for (const r of ["lights", "night", "button:x", "room:hall", "sensor.outside", "person.sam", "weather.home"]) assert.ok(refs.includes(r), r);
  assert.ok(!refs.includes("sensor.words"), "hidden in Home Assistant");
  assert.equal(findIn(list, "outs", 5)[0]!.ref, "sensor.outside");
  assert.equal(findIn(list, "LOUNGE heat", 5)[0]!.ref, "climate.lounge");
  assert.deepEqual(findIn(list, "zzz", 5), []);
  assert.ok(findIn(list, "", 60).every((x) => x.rank < 3));
  assert.deepEqual(serviceIndex(hass).map((x) => [x.ref, x.name]), [["light.turn_on", "Turn on"], ["script.film", "script.film"]]);
  assert.deepEqual(pageIndex(hass).map((x) => x.ref), ["/my-garden"]);
  assert.deepEqual(attributesOf(hass, "climate.lounge").map((x) => x[0]), ["current_temperature", "temperature"]);
  assert.equal(refName(hass, b, "light.old_lamp", [], (k) => k), "Old lamp", "one that is gone is still called something");
});

test("what is named so comes before what only its id or its room fits", () => {
  const st = (id: string, name: string) => [id, { entity_id: id, state: "1", attributes: { friendly_name: name }, last_changed: "", last_updated: "" }] as const;
  const hass = ha({ states: Object.fromEntries([st("automation.solar_fan", "Fan on when hot"), st("sensor.a_solar", "A number"), st("sensor.p1", "Power from the solar roof"), st("sensor.p2", "Solar power")]) } as never);
  assert.deepEqual(findIn(tileIndex(hass, home(), [], [], (k) => k), "solar", 60).map((x) => x.ref).slice(0, 2), ["sensor.p2", "sensor.p1"]);
});

test("the search stays quick with many thousand entities", () => {
  const states = Object.fromEntries(Array.from({ length: 6000 }, (_, i) => [`sensor.thing_${i}`, { entity_id: `sensor.thing_${i}`, state: "1", attributes: { friendly_name: `Thing ${i}` }, last_changed: "", last_updated: "" }]));
  const hass = ha({ states } as never);
  const b = home();
  const list = tileIndex(hass, b, [], [], (k) => k);
  const start = performance.now();
  for (const q of ["t", "th", "thing 5", "thing 59", "nothing"]) findIn(list, q, 60);
  assert.ok(performance.now() - start < 1500);
});

test("a shared plan has no tiles; a device that is gone is found, replaced and taken away here too", () => {
  const b = home(["light.gone", { ref: "light.a", value: "sensor.gone" }, "night"]);
  assert.equal(withoutEntities(b).settings.home_tiles, undefined);
  assert.deepEqual(goneLinks(b, ha()).map((x) => x.entity).sort(), ["light.gone", "sensor.gone"]);
  replaceEntity(b, "light.gone", "light.b");
  assert.equal(b.settings.home_tiles![0], "light.b");
  replaceEntity(b, "sensor.gone", null);
  assert.deepEqual(b.settings.home_tiles![1], { ref: "light.a" });
  replaceEntity(b, "light.a", null);
  assert.deepEqual(b.settings.home_tiles, ["light.b", "night"]);
  const last = home(["light.gone"]);
  replaceEntity(last, "light.gone", null);
  assert.equal(last.settings.home_tiles, null);
});
