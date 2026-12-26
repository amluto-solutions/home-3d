import assert from "node:assert/strict";
import { test } from "node:test";
import { commanded, mainAct, playService } from "./media-play.ts";
import type { HassEntity, HomeAssistant } from "./types.ts";

const st = (state: string, supported_features?: number) => ({ entity_id: "media_player.sample", state, attributes: { supported_features } }) as unknown as HassEntity;

test("one main button: turn on, play or pause (#833)", () => {
  assert.equal(mainAct(st("off", 128 | 16384)), "on");
  assert.equal(mainAct(st("off", 16384)), "play", "a speaker that cannot be turned on");
  assert.equal(mainAct(st("off", 4)), null);
  assert.equal(mainAct(st("off", 0), true), "on", "a TV is turned on by its own way");
  assert.equal(mainAct(st("idle", 16384)), "play");
  assert.equal(mainAct(st("paused", 1)), "play", "one that only says it can pause (#400)");
  assert.equal(mainAct(st("playing", 1)), "pause");
  assert.equal(mainAct(st("on", 1 | 16384), true), "off", "a TV with nothing to play is only turned off");
  assert.equal(mainAct(st("playing", 0), true), "off");
  assert.equal(mainAct(st("unavailable", 1)), null);
  assert.equal(mainAct(undefined), null);
});

test("a player without play resumes with play_pause; a group of Home Assistant is told once (#400, #830)", () => {
  assert.equal(playService(st("paused", 1), true), "media_play_pause");
  assert.equal(playService(st("paused", 16385), true), "media_play");
  assert.equal(playService(st("playing", 1), false), "media_pause");
  const hass = (members?: string[]) => ({ states: { a: { attributes: { group_members: members } } } }) as unknown as HomeAssistant;
  assert.deepEqual(commanded(hass(["a", "b"]), ["a", "b"]), ["a"]);
  assert.deepEqual(commanded(hass(), ["a", "b"]), ["a", "b"]);
});
