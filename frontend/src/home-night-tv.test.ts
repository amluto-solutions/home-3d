// "Good night" and a TV whose on or off comes from an entity of the owner's choice (#850).
import assert from "node:assert/strict";
import { test } from "node:test";
import { nightPlan } from "./home-night.ts";
import { emptyBuilding, newFloor, type Furniture } from "./model.ts";
import type { HomeAssistant } from "./types.ts";

const night = (player: string, socket: string | null, features = 384) => {
  const b = emptyBuilding();
  const f = newFloor("g", "Ground", 0);
  f.furniture = [{ id: "tv", type: "tv_wall", x: 1, z: 1, rotation: 0, w: 1, d: 0.1, h: 0.6, variant: null, entity: "media_player.den", binds: socket ? { tv_state: "switch.den" } : null } as unknown as Furniture];
  f.placements = [{ entity_id: "media_player.den", x: 1, z: 1, y: 1 } as never];
  b.floors = [f];
  const st = (id: string, state: string, attributes = {}) => ({ entity_id: id, state, attributes });
  const hass = {
    language: "en",
    states: { "media_player.den": st("media_player.den", player, { device_class: "tv", supported_features: features }), "switch.den": st("switch.den", socket ?? "on") },
    entities: { "media_player.den": { entity_id: "media_player.den", platform: "x" }, "switch.den": { entity_id: "switch.den", platform: "x" } },
    devices: {},
    areas: {},
  } as unknown as HomeAssistant;
  return nightPlan(hass, b, null, new Set()).media;
};

test("the players decide as before without one, and when it does not answer", () => {
  assert.deepEqual(night("on", null), ["media_player.den"]);
  assert.deepEqual(night("off", null), []);
  assert.deepEqual(night("on", "unavailable"), ["media_player.den"]);
});

test("the chosen entity decides: on although the player says off, off although it says on", () => {
  assert.deepEqual(night("off", "on"), ["media_player.den"]);
  assert.deepEqual(night("on", "off"), []);
  assert.deepEqual(night("off", "on", 1), [], "one that cannot be switched off is not offered");
});
