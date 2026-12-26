// The first screen (#808, #813): each lamp counted once, the state in words, the floors' short names, the tiles a home gets
// by itself and those a person chose, "Good night". Made-up homes only.
import assert from "node:assert/strict";
import { test } from "node:test";
import { shortFloorNames } from "./floor-names.ts";
import { nightPlan } from "./home-night.ts";
import { homeState, outsideText } from "./home-state.ts";
import { floorTiles, homeTiles, houseTiles, tileFacts, tileView } from "./home-tiles.ts";
import { lightsOnce, litRooms } from "./lights-once.ts";
import type { Building } from "./model.ts";
import { buttonState, deviceWords, favouriteRefs, ownNight, runnerWords } from "./own-buttons.ts";
import { roomRows, usedRooms, usedRoomsSoon } from "./room-rows.ts";
import { roomGroups } from "./room-groups.ts";
import { roomTiles } from "./room-tiles.ts";
import type { HomeAssistant } from "./types.ts";

const room = (id: string, name: string, x: number, more = {}) => ({ id, name, area_id: `area_${id}`, points: [[x, 0], [x + 4, 0], [x + 4, 4], [x, 4]] as [number, number][], ...more });
const at = (entity_id: string, x: number, more = {}) => ({ entity_id, x, z: 2, y: null, ...more });

function home(o: { placements?: unknown[]; openings?: unknown[]; settings?: object } = {}): Building {
  const floor = { id: "f0", name: "Ground floor", elevation: 0, height: 2.5, outline: [], rooms: [room("hall", "Hallway", 0), room("lounge", "Lounge", 4), room("void", "Chimney", 8)], openings: o.openings ?? [], furniture: [], placements: o.placements ?? [], areas: [], walls: [], stairs: [], voids: [] };
  return { version: 1, floors: [floor], settings: { ...o.settings } } as unknown as Building;
}
function ha(states: Record<string, [string, Record<string, unknown>?]>, extra: Partial<HomeAssistant> = {}): HomeAssistant {
  return { language: "en", locale: { language: "en" }, config: { unit_system: { temperature: "°C" } }, areas: {}, devices: {}, entities: {}, states: Object.fromEntries(Object.entries(states).map(([id, [state, attributes = {}]]) => [id, { entity_id: id, state, attributes, last_changed: "", last_updated: "" }])), ...extra } as unknown as HomeAssistant;
}

test("a group and its lamps are one: by its entities, a Hue room by its lamps' names, or by the model of its device", () => {
  const hass = ha({
    "light.a": ["on", { friendly_name: "Spot a" }],
    "light.b": ["on", { friendly_name: "Spot b" }],
    "light.helper": ["on", { entity_id: ["light.a", "light.b"] }],
    "light.hue": ["on", { is_hue_group: true, lights: ["Spot a", "Spot b"] }],
    "light.zone": ["on"],
  }, {
    entities: { "light.zone": { entity_id: "light.zone", device_id: "d", area_id: "x" }, "light.a": { entity_id: "light.a", area_id: "x" } } as never,
    devices: { d: { id: "d", model: "Room" } } as never,
  });
  for (const g of ["light.helper", "light.hue", "light.zone"]) assert.deepEqual(lightsOnce(hass, ["light.a", "light.b", g]), ["light.a", "light.b"], g);
  assert.deepEqual(lightsOnce(hass, ["light.helper"]), ["light.helper"], "a group whose lamps nobody lists stays");
});

test("which rooms hold a device is worked out in idle time, a floor at a time, and once (#833)", () => {
  const g = globalThis as { requestIdleCallback?: unknown };
  const was = g.requestIdleCallback;
  const waiting: (() => void)[] = [];
  g.requestIdleCallback = (f: () => void) => waiting.push(f);
  try {
    const one = home({ placements: [at("light.a", 1)] });
    const b = { ...one, floors: [...one.floors, { ...one.floors[0]!, id: "up", rooms: one.floors[0]!.rooms.map((r) => ({ ...r, id: `up-${r.id}` })) }] };
    const hass = ha({ "light.a": ["on"] });
    usedRoomsSoon(hass, b);
    usedRoomsSoon(hass, b);
    let turns = 0;
    for (; waiting.length; turns++) waiting.shift()!();
    assert.equal(turns, 2, "one turn for each floor");
    const used = usedRooms(hass, b);
    assert.equal(used.size, 2);
    assert.equal(usedRooms(hass, b), used);
    usedRoomsSoon(hass, b);
    assert.equal(waiting.length, 0, "nothing left to do");
  } finally {
    g.requestIdleCallback = was;
  }
});

test("a lamp two rooms list counts once in the house; one that does not answer counts nowhere", () => {
  const b = home({ placements: [at("light.a", 1), at("light.a", 5), at("light.dead", 5), at("light.b", 6)] });
  const hass = ha({ "light.a": ["on"], "light.b": ["off"], "light.dead": ["unavailable"] });
  const lit = litRooms(hass, b);
  assert.equal(lit.flatMap((r) => r.on).length, 1);
  assert.equal(lit.flatMap((r) => r.lights).length, 2);
});

test("the state: all is well with what is outside; else the first thing to know, where, and how many more", () => {
  const w = { nothingOpen: "Nothing open" };
  const calm = { kind: "calm", level: 0, title: "All is well", detail: "", targets: [] } as never;
  assert.deepEqual(homeState([calm], w, "13° outside"), { title: "All is well", detail: "Nothing open · 13° outside", parts: ["Nothing open", "13° outside"], level: 0 });
  assert.deepEqual(homeState([calm], { ...w, cheap: "Cheap rate now" }, "13° outside").parts, ["13° outside", "Cheap rate now", "Nothing open"]);
  const it = (level: number, title: string, detail = "") => ({ kind: level === 2 ? "alert" : "open", level, title, detail, targets: [] }) as never;
  assert.deepEqual(homeState([it(1, "2 windows open", "Bathroom"), it(2, "Water leak", "Utility"), it(1, "Lock open")], w, null), { title: "Water leak", detail: "Utility · 2 windows open · +1", parts: ["Utility", "2 windows open", "+1"], level: 2 });
  assert.equal(outsideText(ha({ "weather.x": ["sunny", { temperature: 13.4, temperature_unit: "°C" }] }), "weather.x"), "13° outside");
  assert.equal(outsideText(ha({}), "weather.x"), null);
});

test("the lift's names: what all floors share goes, in front or at the end; never two of one name", () => {
  assert.deepEqual(shortFloorNames(["Top floor", "First floor", "Ground floor"]), ["Top", "First", "Ground"]);
  assert.deepEqual(shortFloorNames(["Planta baja", "Planta primera"]), ["Baja", "Primera"]);
  assert.deepEqual(shortFloorNames(["Obergeschoss", "Erdgeschoss"]), ["Obergeschoss", "Erdgeschoss"]);
  assert.deepEqual(shortFloorNames(["Floor", "Floor 1"]), ["Floor", "Floor 1"]);
  assert.deepEqual(shortFloorNames(["Home"]), ["Home"]);
});

const facts = (hass: HomeAssistant, b: Building) => {
  const rooms = roomTiles(hass, b, null);
  return { rooms, f: tileFacts(hass, b, rooms) };
};
const refs = (hass: HomeAssistant, b: Building) => {
  const { rooms, f } = facts(hass, b);
  return homeTiles(hass, b, f, rooms).map((t) => t.ref);
};

test("a home gets lights, heating and good night; what it does not have gives its place to a favourite, the blinds or a room", () => {
  const states = { "light.a": ["on"], "climate.x": ["heat", { current_temperature: 19.7, temperature: 22 }], "scene.film": ["x"] } as never;
  const b = home({ placements: [at("light.a", 5), at("climate.x", 5)], settings: { favorites: ["scene.film"] } });
  assert.deepEqual(refs(ha(states), b), ["lights", "scene.film", "climate", "night"]);
  // no heating, no favourite: the room with the most lamps
  assert.deepEqual(refs(ha({ "light.a": ["on"] }), home({ placements: [at("light.a", 5)] })), ["lights", "room:lounge", "night"]);
  assert.deepEqual(refs(ha({}), home()), [], "an empty plan has no tiles");
});

test("a camera with the name of a front door makes the door's tile, and a tap looks through it", () => {
  const b = home({ placements: [at("light.a", 1), at("camera.porch", 1)] });
  const hass = ha({ "light.a": ["off"], "camera.porch": ["idle", { friendly_name: "Front door" }] });
  const { rooms, f } = facts(hass, b);
  const tile = homeTiles(hass, b, f, rooms).find((t) => t.ref === "door")!;
  const v = tileView(hass, b, tile, f, rooms, []);
  assert.equal(v.camera, "camera.porch");
  assert.deepEqual(v.open, { what: "camera", value: "camera.porch" });
});

test("a chosen device stays in its place; one that is gone gives the place back, and nothing stands there twice", () => {
  const b = home({ placements: [at("light.a", 5), at("switch.kettle", 5)], settings: { home_tiles: ["switch.kettle", "auto", "light.gone", "lights"] } });
  const got = refs(ha({ "light.a": ["on"], "switch.kettle": ["off"] }), b);
  assert.equal(got[0], "switch.kettle");
  assert.equal(got.at(-1), "lights");
  assert.equal(new Set(got).size, got.length);
  assert.ok(!got.includes("light.gone"));
});

test("the lights' tile names the rooms and switches off; a device that asks first has no button on its tile", () => {
  const b = home({ placements: [at("light.a", 1), at("light.b", 5), at("switch.server", 5)] });
  const hass = ha({ "light.a": ["on"], "light.b": ["on"], "switch.server": ["on"] });
  const { rooms, f } = facts(hass, b);
  const view = (ref: string, guarded = new Set<string>()) => tileView(hass, b, { slot: 0, ref, auto: false }, f, rooms, litRooms(hass, b, rooms), guarded);
  const v = view("lights");
  assert.equal(v.title, "2 lights on");
  assert.equal(v.detail, "Hallway, Lounge");
  assert.deepEqual(v.button, { label: "Off", to: "off", ids: ["light.a", "light.b"] });
  assert.ok(view("switch.server").button);
  assert.equal(view("switch.server", new Set(["switch.server"])).button, null);
});

test("the plan's own buttons say how things are, whichever way they name their lights, and follow the tiles by fours", () => {
  const buttons = [
    { id: "list", label: "Lounge lights", action: "service", target: "script.flip", data: { lights: ["light.a", "light.b"] } },
    { id: "area", label: "Garden lights", action: "service", target: "script.flip", data: { area: "garden", exclude: ["light.c"] } },
    { id: "robot", label: "Robot", action: "more_info", target: "vacuum.r" },
    { id: "bed", label: "Goodnight", action: "service", target: "script.bed", data: null, confirm: true },
    { id: "five", label: "Film", action: "service", target: "script.film", data: null },
  ];
  const b = home({ placements: [at("light.a", 5)], settings: { buttons } });
  const hass = ha({ "light.a": ["on"], "light.b": ["off"], "light.c": ["on"], "light.d": ["off"], "vacuum.r": ["docked"] }, { entities: { "light.c": { entity_id: "light.c", area_id: "garden" }, "light.d": { entity_id: "light.d", area_id: "garden" } } as never });
  const say = (i: number) => buttonState(hass, b, buttons[i] as never);
  assert.deepEqual(say(0), { on: true, detail: "1 on" });
  assert.deepEqual(say(1), { on: false, detail: "Off" }, "the one left out does not count");
  assert.deepEqual(say(2), { on: false, detail: "Docked" });
  assert.equal(ownNight(hass, b), "button:bed");
  assert.equal(favouriteRefs(hass, b).length, 5);
  const { rooms, f } = facts(hass, b);
  const { auto, tiles } = houseTiles(hass, b, f, rooms, []);
  assert.ok(auto);
  assert.equal(tiles.length, 2 + 5, "lights, good night and every button once");
  assert.equal(new Set(tiles.map((t) => t.ref)).size, tiles.length);
  const bed = tileView(hass, b, { slot: 9, ref: "button:bed", auto: false }, f, rooms, []);
  assert.deepEqual([bed.ask, bed.open], [true, { what: "button", value: "bed" }]);
});

test("a favourite that moves one blind says how the blind is; a scene says nothing, a script \"Runs\" while it runs", async () => {
  const uses: Record<string, string[]> = { "script.blind": ["cover.blind", "sensor.sun"], "script.film": ["light.a", "cover.blind"] };
  const asked: string[] = [];
  const hass = ha(
    { "cover.blind": ["open", { current_position: 10 }], "light.a": ["on"], "script.blind": ["off"], "script.film": ["off"], "scene.calm": ["2026-01-01"], "button.up": ["unknown"], "sensor.sun": ["1"] },
    { connection: {}, callWS: (m: { item_id: string }) => (asked.push(m.item_id), Promise.resolve({ entity: uses[m.item_id] })), entities: { "button.up": { entity_id: "button.up", device_id: "d" }, "cover.blind": { entity_id: "cover.blind", device_id: "d" } } } as never,
  );
  const b = home({ settings: { buttons: [{ id: "x", label: "Blind", action: "service", target: "script.blind", data: null }] } });
  const own = () => buttonState(hass, b, b.settings.buttons![0]!).detail;
  assert.deepEqual([own(), runnerWords(hass, "script.film")], ["", ""], "nothing until Home Assistant has answered");
  await new Promise((r) => setTimeout(r, 5));
  assert.deepEqual([own(), runnerWords(hass, "script.blind"), runnerWords(hass, "button.up")], ["10 % open", "10 % open", "10 % open"]);
  assert.deepEqual([runnerWords(hass, "script.film"), runnerWords(hass, "scene.calm")], ["", ""], "several things or none: no second line");
  hass.states["script.film"] = { ...hass.states["script.film"]!, state: "on" };
  assert.equal(runnerWords(hass, "script.film"), "Runs");
  assert.deepEqual(asked.sort(), ["script.blind", "script.film"], "each is asked once");
  hass.states["cover.blind"] = { ...hass.states["cover.blind"]!, state: "closed", attributes: { current_position: 0 } };
  assert.deepEqual([own(), deviceWords(hass, "cover.blind")], ["Closed", "Closed"]);
});

test("good night: lamps inside, TVs that are on; what asks first stays; open doors are named, never closed", () => {
  const b = home({ placements: [at("light.a", 1), at("light.server", 5), at("media_player.tv", 5), at("media_player.speaker", 5)] });
  const hass = ha({ "light.a": ["on"], "light.server": ["on"], "media_player.tv": ["idle", { device_class: "tv", supported_features: 384 }], "media_player.speaker": ["idle", { supported_features: 384 }] });
  const plan = nightPlan(hass, b, { openings: [{ id: "o1", kind: "door", name: "Back door", room: "Lounge", open: true, tilted: false }], unlocked: [{ name: "Front lock", entity: "lock.x" }] } as never, new Set(["light.server"]));
  assert.deepEqual(plan.inside, ["light.a"]);
  assert.deepEqual(plan.media, ["media_player.tv"]);
  assert.equal(plan.open.length, 2);
});

test("the list of rooms leaves out a room without any device, but not the open one; a new plan lists them all", () => {
  const b = home({ placements: [at("light.a", 1), at("light.b", 5)] });
  const hass = ha({ "light.a": ["on"], "light.b": ["off"] });
  const rows = (x: Building, h: HomeAssistant, open: string | null = null) => roomRows(h, x, roomGroups(x), roomTiles(h, x, null), litRooms(h, x), open).floors.flatMap((g) => g.rooms);
  assert.deepEqual(rows(b, hass).map((r) => [r.name, r.on]), [["Hallway", 1], ["Lounge", 0]]);
  assert.ok(rows(b, hass, "void").some((r) => r.id === "void"));
  assert.equal(rows(home(), ha({})).length, 3);
});

test("rooms where something is on come first, a room with nothing to do goes under the others", () => {
  const b = home({ placements: [at("light.a", 1), at("light.b", 5)] });
  const hass = ha({ "light.a": ["on"], "light.b": ["off"] });
  const list = roomRows(hass, b, roomGroups(b), roomTiles(hass, b, null), litRooms(hass, b));
  assert.deepEqual(list.now.map((r) => r.name), ["Hallway"]);
  assert.deepEqual(list.other.map((r) => r.id), ["void"]);
  const lounge = list.floors[0]!.rooms.find((r) => r.name === "Lounge")!;
  const warn = roomRows(hass, b, roomGroups(b), roomTiles(hass, b, null), litRooms(hass, b), null, new Set([lounge.id]));
  assert.deepEqual(warn.now.map((r) => r.name), ["Hallway", "Lounge"]);
});

test("a floor has its own tiles: its lights, then its rooms", () => {
  const b = home({ placements: [at("light.a", 1), at("light.b", 5)] });
  const hass = ha({ "light.a": ["on"], "light.b": ["off"] });
  const tiles = roomTiles(hass, b, null);
  const floor = b.floors[0]!;
  const page = floorTiles(floor.id, tiles, usedRooms(hass, b));
  assert.equal(page.length, 3);
  const v = tileView(hass, b, page[0]!, tileFacts(hass, b, tiles), tiles, litRooms(hass, b));
  assert.deepEqual([v.title, v.detail, v.button?.ids], ["1 light on", floor.name, ["light.a"]]);
  assert.deepEqual(floorTiles("elsewhere", tiles, new Set()), []);
  const chips = Array.from({ length: 5 }, (_, i) => ({ id: `c${i}`, entity: `sensor.c${i}`, label: "Pool", value: "24 °C", icon: "", missing: false, level: "ok" as const }));
  const { rooms, f } = facts(hass, b);
  const { tiles: all } = houseTiles(hass, b, f, rooms, chips);
  assert.deepEqual(all.slice(-5).map((t) => t.ref), chips.map((c) => `chip:${c.id}`), "the house's own values come last");
});

test("the heating's tile takes the largest room when two say the same, whatever comes first in the plan", () => {
  const b = home({ placements: [at("climate.store", 1), at("climate.lounge", 5)] });
  b.floors[0]!.rooms[1]!.points = [[4, 0], [10, 0], [10, 4], [4, 4]];
  const says = { current_temperature: 20, temperature: 21 };
  const hass = ha({ "climate.store": ["heat", says], "climate.lounge": ["heat", says] });
  const { rooms, f } = facts(hass, b);
  assert.deepEqual(f.climates.map((c) => c.id), ["climate.lounge", "climate.store"]);
  assert.equal(tileView(hass, b, { slot: 0, ref: "climate", auto: true }, f, rooms, []).name, "Lounge");
});
