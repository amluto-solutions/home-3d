// Which players of a plan are one TV (#775): by the TV item, by what a player says it is, and by its place alone for a
// music server's or cast player, which knows no TV by itself.

import assert from "node:assert/strict";
import { test } from "node:test";
import { tvGroups } from "./media-groups.ts";
import { newFloor, type Furniture, type Placement } from "./model.ts";
import { powerCall, tvInfo, tvPlace } from "./tv-remote.ts";
import type { HomeAssistant } from "./types.ts";

type Row = [name: string, platform: string, state: string, x: number, z: number, attributes?: Record<string, unknown>];
const M = (n: string) => `media_player.${n}`;

function home(rows: Row[], items: Partial<Furniture>[] = []) {
  const floor = newFloor("up", "Upstairs", 0);
  floor.furniture = items.map((f, i) => ({ id: `tv${i + 1}`, type: "tv_wall", x: 3, z: 1, rotation: 270, w: 1, d: 0.03, h: 0.6, variant: null, ...f }) as Furniture);
  floor.placements = rows.map(([n, , , x, z]) => ({ entity_id: M(n), x, z, y: 1.2 }) as Placement);
  const hass = {
    states: Object.fromEntries(rows.map(([n, , state, , , attributes = {}]) => [M(n), { entity_id: M(n), state, attributes }])),
    entities: Object.fromEntries(rows.map(([n, platform]) => [M(n), { entity_id: M(n), platform, device_id: `d_${n}` }])),
    devices: {},
    areas: {},
  } as unknown as HomeAssistant;
  return { hass, floor, ids: () => tvGroups(hass, [floor], null).map((g) => g.ids.map((id) => id.slice(13))) };
}
const TV = { device_class: "tv" };
const SPEAKER = { device_class: "speaker" };

/** A flat TV without an entity; its own player and three more beside it, none sharing a device with it. */
const bedroom: Row[] = [
  ["queue", "music_assistant", "idle", 2.7, 1.15, { ...SPEAKER, source: "Music Assistant Queue" }],
  ["screen", "samsungtv_smart", "on", 2.7, 1, { ...TV, source: "TV/HDMI", supported_features: 384 }],
  ["frame", "music_assistant", "unavailable", 2.7, 0.85, SPEAKER],
  ["old_stick", "cast", "unavailable", 2.65, 1.2],
];

test("a flat TV and four players beside it, two of a music server: one TV, its own player first", () => {
  assert.deepEqual(home(bedroom, [{}]).ids(), [["screen", "queue", "frame", "old_stick"]]);
});

test("the same without a TV item: the player that says it is a TV takes them", () => {
  assert.deepEqual(home(bedroom).ids(), [["screen", "queue", "frame", "old_stick"]]);
});

test("two TVs in one room are two, each with the player nearest to it", () => {
  const rows: Row[] = [["a", "webostv", "on", 2.8, 1, TV], ["b", "samsungtv", "off", 2.8, 2.2, TV], ["b_cast", "cast", "off", 2.7, 2.1], ["a_ma", "music_assistant", "idle", 2.7, 1.1, SPEAKER]];
  assert.deepEqual(home(rows, [{}, { z: 2.2 }]).ids(), [["a", "a_ma"], ["b", "b_cast"]]);
});

test("a soundbar under the TV is no part of it, nor is the music server's player of that soundbar", () => {
  const rows: Row[] = [["tv", "webostv", "on", 2.95, 1, TV], ["bar", "sonos", "playing", 2.9, 1, { ...SPEAKER, friendly_name: "Beam" }], ["bar_ma", "music_assistant", "playing", 2.9, 1.1, { ...SPEAKER, friendly_name: "Beam" }], ["tv_ma", "music_assistant", "idle", 2.9, 0.9, { ...SPEAKER, friendly_name: "Screen" }]];
  assert.deepEqual(home(rows, [{}]).ids(), [["tv", "tv_ma"]]);
  assert.deepEqual(home([["tv", "webostv", "on", 2.95, 1, TV], ["any", "music_assistant", "idle", 2.9, 1, { friendly_name: "Lounge Soundbar" }]], [{}]).ids(), [["tv"]]);
});

test("a computer beside the TV and a speaker across the room stay apart", () => {
  assert.deepEqual(home([["tv", "webostv", "on", 2.95, 1, TV], ["pc", "hass_agent", "idle", 2.7, 1], ["far", "music_assistant", "idle", 1, 1, SPEAKER]], [{}]).ids(), [["tv"]]);
});

test("the TV view: opened from any of them it is the same TV; an idle queue does not say that it is on", () => {
  const { hass, floor } = home(bedroom, [{ name: "Bedroom TV", binds: { tv_camera: "none" } }]);
  const b = { floors: [floor] } as never;
  for (const n of ["screen", "queue", "frame", "old_stick"]) assert.deepEqual([tvPlace(hass, b, null, M(n)).item?.id, tvPlace(hass, b, null, M(n)).players[0]], ["tv1", M("screen")]);
  hass.states[M("screen")]!.state = "off";
  Object.assign(hass.states[M("queue")]!, { state: "paused", attributes: { ...SPEAKER, media_title: "Last week", supported_features: 384 } });
  const tv = tvInfo(hass, tvPlace(hass, b, null, M("queue")), 0);
  assert.deepEqual([tv.on, tv.away, tv.title], [false, false, ""]);
  assert.equal(powerCall(hass, false, tvPlace(hass, b, null, M("queue")).players, null)?.data.entity_id, M("screen"));
});
