import assert from "node:assert/strict";
import { test } from "node:test";
import { alarmArmed, calmMark } from "./calm-marks.ts";
import type { HassEntity } from "./types.ts";

const st = (entity_id: string, state: string, device_class?: string): HassEntity => ({ entity_id, state, attributes: device_class ? { device_class } : {} }) as unknown as HassEntity;

test("from afar only trouble and what is truly going on has a mark (#807)", () => {
  assert.equal(calmMark({ st: st("binary_sensor.front", "on", "door") }, false), 2, "an open door");
  assert.equal(calmMark({ st: st("lock.front", "unlocked") }, false), 2);
  assert.equal(calmMark({ st: st("binary_sensor.sink", "on", "moisture") }, false), 3, "a leak");
  assert.equal(calmMark({ st: st("sensor.washer", "finished") }, false), 1, "a machine that has finished");
  for (const quiet of [st("light.a", "on"), st("switch.a", "on"), st("sensor.a", "850", "power"), st("sensor.b", "21", "temperature"), st("media_player.a", "playing"), st("binary_sensor.front", "off", "door"), st("binary_sensor.a", "unavailable", "door")])
    assert.equal(calmMark({ st: quiet }, false), 0, quiet.entity_id);
  assert.equal(calmMark({ st: undefined }, false), 0);
});

test("motion counts only while the alarm watches", () => {
  const motion = st("binary_sensor.hall", "on", "motion");
  assert.equal(calmMark({ st: motion }, false), 0);
  assert.equal(calmMark({ st: motion }, true), 3);
  const states = { "alarm_control_panel.a": st("alarm_control_panel.a", "armed_away"), "alarm_control_panel.b": st("alarm_control_panel.b", "armed_home") };
  assert.equal(alarmArmed(states, ["alarm_control_panel.a"]), true);
  assert.equal(alarmArmed(states, ["alarm_control_panel.b"]), false, "at home one moves about");
  assert.equal(alarmArmed(states, []), false);
});

test("the owner's own wish comes first", () => {
  const lamp = st("light.a", "off"), door = st("binary_sensor.front", "on", "door");
  assert.equal(calmMark({ st: lamp, show: "always" }, false), 1);
  assert.equal(calmMark({ st: lamp, rule: true }, false), 1);
  assert.equal(calmMark({ st: door, show: "never" }, false), 0);
  assert.equal(calmMark({ st: door, rule: false }, false), 0);
});
