import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { useLanguage } from "./i18n.ts";
import { emptyBuilding, newFloor, type Building } from "./model.ts";
import { allRooms, cutDense, searchAnswers } from "./search-answers.ts";
import type { HomeAssistant } from "./types.ts";

/** A made-up house: a den with three lamps, a TV and a blind; a study with a lamp and a washer's plug. */
function house(): { hass: HomeAssistant; b: Building } {
  const b = emptyBuilding();
  const f = newFloor("g", "Ground floor", 0);
  const room = (id: string, name: string, x: number) => ({ id, name, area_id: id, points: [[x, 0], [x + 4, 0], [x + 4, 4], [x, 4]], floor_material: "wood" }) as unknown as (typeof f.rooms)[number];
  f.rooms = [room("den", "Den", 0), room("study", "Study", 4)];
  const rows: [string, string, string, number, Record<string, unknown>?][] = [
    ["light.den_ceiling", "Den ceiling", "on", 1, { brightness: 128 }],
    ["light.den_corner", "Den corner lamp", "off", 1],
    ["light.den_shelf", "Den shelf", "on", 1],
    ["media_player.den_tv", "Den TV", "playing", 2, { device_class: "tv" }],
    ["cover.den_blind", "Den blind", "open", 2, { device_class: "blind" }],
    ["light.study_desk", "Study desk", "off", 5],
    ["switch.plug7_washing_machine", "TasmotaPlug7_Washing_Machine", "on", 5],
    ["vacuum.dusty", "Dusty", "docked", 5],
  ];
  const states: Record<string, unknown> = {};
  const entities: Record<string, unknown> = {};
  for (const [id, name, state, x, attrs] of rows) {
    states[id] = { entity_id: id, state, attributes: { friendly_name: name, ...attrs } };
    entities[id] = { entity_id: id, area_id: x < 4 ? "den" : "study" };
    f.placements.push({ entity_id: id, x, z: 2, y: null } as (typeof f.placements)[number]);
  }
  f.openings = [{ id: "w", room_id: "den", edge: 0, offset: 2, width: 1.2, type: "window", sill: 0.9, height: 1.3, hinge: "left", leaves: 1, swing: "in", cover: null, contact: "binary_sensor.den_window", contact2: null, tilt: null } as unknown as (typeof f.openings)[number]];
  states["binary_sensor.den_window"] = { entity_id: "binary_sensor.den_window", state: "on", attributes: { friendly_name: "Den window", device_class: "window" } };
  b.floors = [f];
  const areas = { den: { area_id: "den", name: "Den" }, study: { area_id: "study", name: "Study" } };
  return { hass: { language: "en", states, entities, devices: {}, areas } as unknown as HomeAssistant, b };
}
const { hass, b } = house();
const ask = (q: string) => searchAnswers(hass, b, q);

test("a room comes first, with what is on in it and its switch", () => {
  const [first, ...others] = ask("den");
  assert.equal(first!.kind, "room");
  assert.equal(first!.state, "2 lights on");
  assert.deepEqual([first!.act?.to, first!.act?.ids], ["off", ["light.den_ceiling", "light.den_shelf"]]);
  assert.ok(others.some((a) => a.item?.entity === "media_player.den_tv"));
});

test("'den lights' is the room's lights together, then each lamp, also with typing errors", () => {
  for (const q of ["den lights", "den lamps", "den ligths", "the lights in the den"]) {
    const [first, ...others] = ask(q);
    assert.equal(first!.name, "Den lights", q);
    assert.deepEqual(first!.act?.ids, ["light.den_ceiling", "light.den_shelf"], q);
    assert.deepEqual(others.map((a) => a.item!.entity!.split(".")[0]), ["light", "light", "light"], q);
  }
  assert.equal(ask("den lights")[1]!.state, "50 %");
});

test("'all off' and 'what is on' and 'open' are answered", () => {
  assert.deepEqual(ask("all off").map((a) => [a.name, a.act?.to]), [["All lights", "off"], ["Den", "off"]]);
  assert.deepEqual(ask("what's on").map((a) => a.name), ["Den", "TV", "Washing machine"]);
  assert.deepEqual(ask("open").map((a) => [a.name, a.act?.to]), [["Window", undefined], ["Blind", "close"]]);
  assert.deepEqual(ask("open windows").map((a) => [a.name, a.where, a.state]), [["Window", "Den", "Open"]]);
});

test("the words people use find the thing; a switch for what can be switched", () => {
  assert.equal(ask("hoover")[0]!.item?.entity, "vacuum.dusty");
  assert.equal(ask("telly")[0]!.item?.entity, "media_player.den_tv");
  const [washer] = ask("washing");
  assert.equal(washer!.name, "Washing machine");
  assert.deepEqual(washer!.act, { look: "switch", to: "off", ids: ["switch.plug7_washing_machine"] });
  assert.equal(ask("turn off the study lights")[0]!.act, undefined, "nothing is on: asking for off never switches on");
});

test("nothing found: all rooms are offered", () => {
  assert.deepEqual(ask("xyzzy"), []);
  assert.deepEqual(ask("  "), []);
  assert.deepEqual(allRooms(hass, b).map((r) => r.name), ["Den", "Study"]);
  const more = structuredClone(b);
  more.floors[0]!.rooms.push({ ...more.floors[0]!.rooms[0]!, id: "chimney", name: "Chimney", area_id: null, points: [[20, 0], [21, 0], [21, 1], [20, 1]] });
  assert.deepEqual(allRooms(hass, more).map((r) => r.name), ["Den", "Study"], "a room without a device answers nothing");
});

test("a plug that must stay on has no switch in the search, and 'off' leaves out what asks first", () => {
  const { hass, b } = house();
  const f = b.floors[0]!;
  f.placements.find((p) => p.entity_id === "switch.plug7_washing_machine")!.name = "Chest freezer";
  f.placements.find((p) => p.entity_id === "light.den_shelf")!.confirm = true;
  const [freezer] = searchAnswers(hass, b, "chest freezer");
  assert.deepEqual([freezer!.name, freezer!.act], ["Chest freezer", undefined]);
  assert.deepEqual(searchAnswers(hass, b, "all off")[0]!.act?.ids, ["light.den_ceiling"]);
});

test("Chinese is written without spaces: a phrase is cut at the words and names that are known", () => {
  for (const [lang, room, other, q] of [
    ["zh", "厨房", "客厅", { lights: ["厨房灯", "厨房的灯", "厨房 灯"], tv: ["客厅电视", "客厅TV"], off: "关闭所有灯", lamp: "厨房吊灯架", part: "吊灯架" }],
    ["zh-hant", "廚房", "客廳", { lights: ["廚房燈", "廚房的燈"], tv: ["客廳電視", "客廳TV"], off: "關閉所有燈", lamp: "廚房吊燈架", part: "吊燈架" }],
  ] as const) {
    useLanguage(lang, JSON.parse(readFileSync(new URL(`../../packs/amluto.lang-${lang}/strings.json`, import.meta.url), "utf8")));
    const { hass, b } = house();
    hass.language = lang;
    [b.floors[0]!.rooms[0]!.name, b.floors[0]!.rooms[1]!.name] = [other, room];
    hass.areas!.den!.name = other;
    hass.areas!.study!.name = room;
    hass.states["media_player.den_tv"]!.attributes.friendly_name = `${other}${lang === "zh" ? "电视" : "電視"}`;
    hass.states["light.study_desk"]!.attributes.friendly_name = q.lamp;
    const ask = (s: string) => searchAnswers(hass, b, s);
    assert.equal(ask(room)[0]?.room?.roomId, "study", room);
    for (const s of q.lights) assert.equal(ask(s)[0]?.id, "lights:study", s);
    for (const s of q.tv) assert.equal(ask(s)[0]?.item?.entity, "media_player.den_tv", s);
    assert.deepEqual(ask(q.off)[0]?.act?.ids, ["light.den_ceiling", "light.den_shelf"], q.off);
    for (const s of [q.lamp, q.part]) assert.ok(ask(s).some((a) => a.item?.entity === "light.study_desk"), s);
  }
});

test("a word without spaces is cut at the longest known words; what is between them stays", () => {
  const known = new Set(["厨房", "灯", "灯光", "开关"]);
  assert.deepEqual(cutDense("厨房灯光", known), ["厨房", "灯光"]);
  assert.deepEqual(cutDense("大厨房小灯", known), ["大", "厨房", "小", "灯"]);
  assert.deepEqual(cutDense("kitchen", known), ["kitchen"]);
});
