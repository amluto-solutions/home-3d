import assert from "node:assert/strict";
import { test } from "node:test";
import "./i18n.ts";
import { emptyBuilding, newFloor, type Building } from "./model.ts";
import { searchAnswers } from "./search-answers.ts";
import type { HomeAssistant } from "./types.ts";

type Row = [id: string, name: string, state: string, x: number, platform: string, attrs?: Record<string, unknown>, device?: string];

/** A den (0-4 m) with a TV item "Big screen" and an attic (4-8 m), with the given entities as marks. */
function house(rows: Row[], itemName = "Big screen"): { hass: HomeAssistant; b: Building } {
  const b = emptyBuilding();
  const f = newFloor("g", "Ground floor", 0);
  const room = (id: string, name: string, x: number) => ({ id, name, area_id: id, points: [[x, 0], [x + 4, 0], [x + 4, 4], [x, 4]], floor_material: "wood" }) as unknown as (typeof f.rooms)[number];
  f.rooms = [room("den", "Den", 0), room("attic", "Attic", 4)];
  f.furniture = [{ id: "tv", type: "tv", name: itemName, x: 1, z: 0.2, w: 1.2, d: 0.1, h: 0.7, rotation: 0, entity: "media_player.den_androidtv" } as unknown as (typeof f.furniture)[number]];
  const states: Record<string, unknown> = {};
  const entities: Record<string, unknown> = {};
  for (const [id, name, state, x, platform, attrs, device] of rows) {
    states[id] = { entity_id: id, state, attributes: { friendly_name: name, ...attrs } };
    entities[id] = { entity_id: id, platform, device_id: device ?? null };
    f.placements.push({ entity_id: id, x, z: 2, y: null } as (typeof f.placements)[number]);
  }
  b.floors = [f];
  return { hass: { language: "en", states, entities, devices: {}, areas: {} } as unknown as HomeAssistant, b };
}

const SET: Row[] = [
  ["media_player.den_androidtv", "Android TV", "on", 1, "androidtv_remote", { device_class: "tv" }],
  ["media_player.den_maker", "Maker TV", "on", 3, "philips_js", { device_class: "tv" }],
  ["media_player.den_cast", "TV", "off", 2, "cast"],
  ["media_player.den_music", "TV", "unavailable", 2.5, "music_assistant", { device_class: "speaker" }],
];

test("a TV that four integrations know is one row with the plan's name and one Off", () => {
  const { hass, b } = house(SET);
  const rows = searchAnswers(hass, b, "tv");
  assert.deepEqual(rows.map((r) => [r.name, r.where, r.away]), [["Big screen", "Den", undefined]]);
  assert.equal(rows[0]!.act?.to, "off");
  assert.equal(rows[0]!.act?.ids.length, 1);
  assert.deepEqual(searchAnswers(hass, b, "maker").map((r) => r.name), ["Big screen"], "each integration's name still finds it");
  assert.deepEqual(searchAnswers(hass, b, "what is on").map((r) => r.name), ["Big screen"]);
});

test("a TV that is off has no Off; one that nobody reaches is one row, last", () => {
  const off = house(SET.map(([id, n, s, ...r]) => [id, n, s === "on" ? "off" : s, ...r] as Row));
  const [tv, ...others] = searchAnswers(off.hass, off.b, "tv");
  assert.deepEqual([tv!.on, tv!.act, others.length], [false, undefined, 0]);
  const dead = house([...SET.map(([id, n, , ...r]) => [id, n, "unavailable", ...r] as Row), ["media_player.attic_tv", "Attic TV", "off", 6, "samsungtv", { device_class: "tv" }]]);
  assert.deepEqual(searchAnswers(dead.hass, dead.b, "tv").map((r) => [r.where, !!r.away]), [["Attic", false], ["Den", true]]);
});

test("a soundbar beside the TV and a TV of another room stay things of their own", () => {
  const { hass, b } = house([...SET, ["media_player.den_bar", "TV soundbar", "playing", 3.5, "sonos", { device_class: "speaker" }], ["media_player.attic_tv", "Attic TV", "on", 6, "samsungtv", { device_class: "tv" }]]);
  assert.equal(searchAnswers(hass, b, "tv").length, 3);
  const lamp = house([...SET, ["light.den_glow", "TV glow", "on", 1, "hue"]]);
  assert.deepEqual(searchAnswers(lamp.hass, lamp.b, "tv").map((r) => r.name), ["Big screen", "TV glow"], "the TV before the lamp behind it");
});

test("a speaker and a robot with two entries are one row each; the entry that answers speaks", () => {
  const { hass, b } = house([
    ["media_player.attic_speaker", "Attic speaker", "unavailable", 6, "sonos"],
    ["media_player.attic_speaker_2", "Attic speaker", "playing", 6, "music_assistant"],
    ["vacuum.dusty", "Dusty", "unavailable", 6, "roborock", {}, "d1"],
    ["vacuum.dusty_2", "Dusty matter", "docked", 6, "matter", {}, "d1"],
  ]);
  const speakers = searchAnswers(hass, b, "speaker");
  assert.deepEqual(speakers.map((r) => [r.on, !!r.away]), [[true, false]]);
  assert.deepEqual(speakers[0]!.act?.ids, ["media_player.attic_speaker_2"]);
  const robots = searchAnswers(hass, b, "dusty");
  assert.deepEqual(robots.map((r) => [r.item?.entity, !!r.away]), [["vacuum.dusty_2", false]]);
});
