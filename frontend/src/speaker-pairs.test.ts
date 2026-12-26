import assert from "node:assert/strict";
import { test } from "node:test";
import { sideOf, speakerPairs, type Speaker } from "./speaker-pairs.ts";
import type { HomeAssistant } from "./types.ts";

const at = (id: string, name: string, x = 0, room: string | null = "r1"): Speaker => ({ id: `media_player.${id}`, floorId: "g", room, x, z: 2, top: 1, name });
const hass = (states: Record<string, [string, Record<string, unknown>?]>) => ({ states: Object.fromEntries(Object.entries(states).map(([id, [state, attributes = {}]]) => [`media_player.${id}`, { entity_id: `media_player.${id}`, state, attributes }])) }) as unknown as HomeAssistant;

test("the side is read in the words of several languages, and the rest of the name is left (#830)", () => {
  assert.deepEqual(sideOf("Desk speaker left"), { side: 0, rest: "Desk speaker" });
  assert.deepEqual(sideOf("Right shelf"), { side: 1, rest: "shelf" });
  assert.deepEqual(sideOf("Box (L)"), { side: 0, rest: "Box" });
  assert.deepEqual(sideOf("Regal rechts"), { side: 1, rest: "Regal" });
  assert.deepEqual(sideOf("Колонка левая"), { side: 0, rest: "Колонка" });
  assert.equal(sideOf("Bright lamp speaker"), null, "a word that only holds 'right'");
  assert.equal(sideOf("Kitchen"), null);
  assert.equal(sideOf("Left and right"), null);
});

test("left and right with the same music are one, between the two (#830)", () => {
  const two = [at("a", "Desk left", 1), at("b", "Desk right", 3)];
  const pairs = speakerPairs(hass({ a: ["playing", { source: "AUX" }], b: ["playing", { source: "AUX" }] }), two);
  const p = pairs.get("media_player.a")!;
  assert.equal(p, pairs.get("media_player.b"));
  assert.deepEqual(p.ids, ["media_player.a", "media_player.b"]);
  assert.deepEqual([p.x, p.name], [2, "Desk"]);
});

test("different music, another room, no side in the names: two (#830)", () => {
  const two = [at("a", "Desk left"), at("b", "Desk right")];
  assert.equal(speakerPairs(hass({ a: ["playing", { media_title: "One" }], b: ["playing", { media_title: "Two" }] }), two).size, 0);
  assert.equal(speakerPairs(hass({ a: ["playing"], b: ["paused"] }), two).size, 0);
  const same = hass({ a: ["playing"], b: ["playing"] });
  assert.equal(speakerPairs(same, [two[0], at("b", "Desk right", 0, "r2")]).size, 0);
  assert.equal(speakerPairs(same, [at("a", "Desk left"), at("b", "Shelf right")]).size, 0);
  assert.equal(speakerPairs(same, [at("a", "Desk"), at("b", "Shelf")]).size, 0);
});

test("a group of Home Assistant in one room is one whatever the names say; its members in other rooms stay (#830)", () => {
  const group = ["media_player.a", "media_player.b", "media_player.c"];
  const h = hass({ a: ["playing", { group_members: group }], b: ["playing", { group_members: group }], c: ["playing", { group_members: group }] });
  const pairs = speakerPairs(h, [at("a", "Desk"), at("b", "Shelf"), at("c", "Kitchen", 0, "r2")]);
  assert.deepEqual(pairs.get("media_player.a")!.ids, ["media_player.a", "media_player.b"]);
  assert.equal(pairs.has("media_player.c"), false);
});
