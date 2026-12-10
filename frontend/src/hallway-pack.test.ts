// The hallway and security items of amluto.household (#606): they load, draw whole and mirrored, and their live parts
// and links are the ones they claim. The alarm keypad shows an alarm_control_panel's state as a colour (disarmed
// green, armed away red, armed home or night amber, triggered flashing red); the smart lock shows locked and unlocked.

import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { liveGroups } from "./live-parts.ts";
import { bindValue } from "./live-values.ts";
import type { Furniture } from "./model.ts";
import { packItem, setPacks, type FurniturePack, type PackItem } from "./packs.ts";
import type { HassEntity } from "./types.ts";
import { blinkColour } from "./viewer/live-view.ts";
import { pushFurniture, pushPackLive } from "./viewer/furniture.ts";
import { GeoBuffer, LineBuffer } from "./viewer/geo.ts";

const FOLDER = join(fileURLToPath(new URL("../../custom_components/home_3d/bundled_packs", import.meta.url)), "amluto.household");
const meta = JSON.parse(readFileSync(join(FOLDER, "pack.json"), "utf8"));
const folders = new Map<string, string>();
const items: PackItem[] = [];
// the #606 items, written by tools/gen_hallway.py into the library section folders (household, storage, seating, tech)
const IDS = new Set(["alarm_keypad_wall", "alarm_siren_outdoor", "door_window_contact_sensor", "doorbell_chime_plugin", "doorbell_chime_wired", "hall_console_drawer_90", "hall_tree_80", "home_safe_large", "home_safe_small", "key_cabinet_wall_30", "key_hook_rail_40", "key_safe_outdoor", "letter_rack_wall_26", "shoe_bench_baskets_90", "shoe_bench_cushion_90", "smart_lock_deadbolt", "umbrella_stand_round"]);
for (const dir of readdirSync(FOLDER, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name)) {
  for (const file of readdirSync(join(FOLDER, dir))) {
    if (!IDS.has(file.replace(/\.json$/, ""))) continue;
    const item = JSON.parse(readFileSync(join(FOLDER, dir, file), "utf8")) as PackItem;
    items.push(item);
    folders.set(item.id, dir);
  }
}
const pack = { ...meta, bundled: true, items } as unknown as FurniturePack;
const byId = (id: string) => items.find((i) => i.id === id)!;
const st = (entity_id: string, state: string, attributes: Record<string, unknown> = {}) => ({ entity_id, state, attributes }) as unknown as HassEntity;
const placed = (item: PackItem, extra: Partial<Furniture> = {}): Furniture => {
  const [w, d, h] = item.size;
  return { id: "x", type: `pack:${meta.id}:${item.id}`, x: 0, z: 0, rotation: 0, w, d, h, variant: null, entity: null, power: null, ...extra } as unknown as Furniture;
};

test("the hallway and security items are all there, MIT, unique and true to size", () => {
  assert.equal(meta.licence, "MIT");
  assert.ok(meta.release >= 6, "the pack's release is bumped");
  assert.equal(items.length, 17);
  assert.equal(new Set(items.map((i) => i.id)).size, items.length);
  const ids = items.map((i) => i.id);
  for (const id of ["key_hook_rail_40", "key_cabinet_wall_30", "key_safe_outdoor", "letter_rack_wall_26", "hall_console_drawer_90", "shoe_bench_cushion_90", "shoe_bench_baskets_90", "hall_tree_80", "umbrella_stand_round", "home_safe_small", "home_safe_large", "alarm_keypad_wall", "alarm_siren_outdoor", "door_window_contact_sensor", "doorbell_chime_wired", "doorbell_chime_plugin", "smart_lock_deadbolt"]) assert.ok(ids.includes(id), id);
  // not repeated: items the packs already have
  for (const id of ["boot_tray_75", "pir_motion_sensor", "smoke_alarm", "smoke_co_alarm", "heat_alarm", "video_doorbell"]) assert.ok(!ids.includes(id), id);
  assert.deepEqual(byId("shoe_bench_cushion_90").size, [0.9, 0.34, 0.48]);
  assert.equal(byId("hall_tree_80").size[2], 1.8);
  assert.ok(byId("home_safe_large").size[2] > byId("home_safe_small").size[2] * 3);
  for (const i of items) assert.ok(i.parts.length >= 3 && i.parts.length <= 60, i.id);
});

test("every item loads through the pack loader and draws, whole and mirrored", () => {
  setPacks([pack]);
  try {
    for (const item of items) {
      assert.ok(packItem(`pack:${meta.id}:${item.id}`), item.id);
      for (const mirror of [false, true]) {
        const buf = new GeoBuffer();
        pushFurniture(buf, new LineBuffer(), new GeoBuffer(), placed(item, { mirror }), 0, true);
        assert.ok(buf.p.length >= 27, `${item.id}: nothing drawn`);
        assert.ok(buf.p.every((v) => Number.isFinite(v)), `${item.id}: a corner is not a number`);
      }
      // every live group draws as a model of its own
      for (const key of liveGroups(item.parts).keys()) assert.ok(pushPackLive(new GeoBuffer(), new LineBuffer(), item, placed(item), key, 0), `${item.id}: ${key}`);
    }
  } finally {
    setPacks([]);
  }
});

test("doors, drawers, covers and contacts are live with a contact or drawer slot; wall items hang on the wall", () => {
  const kind = (id: string, slot: string) => byId(id).slots?.find((s) => s.id === slot)?.kind;
  assert.equal(kind("key_cabinet_wall_30", "door"), "contact");
  assert.equal(kind("key_safe_outdoor", "cover"), "contact");
  assert.equal(kind("home_safe_small", "door"), "contact");
  assert.equal(kind("home_safe_large", "door"), "contact");
  assert.equal(kind("hall_console_drawer_90", "drawer"), "drawer");
  assert.equal(kind("door_window_contact_sensor", "door"), "contact");
  assert.equal(byId("door_window_contact_sensor").parts.find((p) => p.bind)!.bind!.kind, "slide");
  for (const id of ["key_hook_rail_40", "key_cabinet_wall_30", "key_safe_outdoor", "letter_rack_wall_26", "alarm_keypad_wall", "alarm_siren_outdoor", "door_window_contact_sensor", "doorbell_chime_wired", "doorbell_chime_plugin", "smart_lock_deadbolt"]) assert.equal(byId(id).mount, "wall", id);
  // every item names the slots its parts use (the pack checker's rule too)
  for (const item of items) for (const p of item.parts) if (p.bind) assert.ok(item.slots?.some((s) => s.id === p.bind!.slot), `${item.id}: ${p.bind!.slot}`);
});

test("the alarm keypad shows the alarm panel's state as a colour", () => {
  const keypad = byId("alarm_keypad_wall");
  assert.equal(keypad.electric, true);
  const slot = keypad.slots![0];
  assert.ok(slot.domains!.includes("alarm_control_panel"));
  assert.ok(keypad.parts.some((p) => p.bind?.kind === "blink" && p.bind.slot === slot.id));
  const colour = (state: string) => {
    const v = bindValue("blink", st("alarm_control_panel.house", state));
    return [v, blinkColour(v)] as const;
  };
  const green = 0x3dff8a, red = 0xff3b4f, amber = 0xffb02e, grey = 0x39414f;
  assert.equal(colour("disarmed")[1], green);
  assert.equal(colour("armed_away")[1], red);
  assert.equal(colour("armed_home")[1], amber);
  assert.equal(colour("armed_night")[1], amber);
  assert.equal(colour("armed_vacation")[1], amber);
  assert.equal(colour("arming")[1], amber);
  assert.equal(colour("pending")[1], amber);
  // triggered flashes: a fault (the viewer pulses a value below zero)
  assert.equal(colour("triggered")[0], -1);
  assert.equal(colour("triggered")[1], red);
  assert.equal(colour("unavailable")[0], -1);
  assert.equal(colour("something_new")[1], grey);
  assert.notEqual(colour("armed_away")[0], colour("triggered")[0], "steady red is not the flashing one");
  // other entities keep their colours: a binary sensor on is green, off is grey
  assert.equal(blinkColour(bindValue("blink", st("binary_sensor.x", "on"))), green);
  assert.equal(blinkColour(bindValue("blink", st("binary_sensor.x", "off"))), grey);
  assert.equal(blinkColour(bindValue("blink", undefined)), grey);
});

test("the outdoor siren flashes red while its alarm panel is triggered or its siren is on, the smart lock shows locked and unlocked", () => {
  const siren = byId("alarm_siren_outdoor");
  assert.ok(siren.slots![0].domains!.includes("siren") && siren.slots![0].domains!.includes("alarm_control_panel"));
  assert.ok(siren.parts.some((p) => p.bind?.kind === "blink"));
  assert.equal(bindValue("blink", st("alarm_control_panel.house", "triggered")), -1);
  assert.equal(bindValue("blink", st("siren.hall", "on")), -1);
  assert.equal(blinkColour(bindValue("blink", st("siren.hall", "off"))), 0x39414f);
  const lock = byId("smart_lock_deadbolt");
  assert.deepEqual(lock.slots![0].domains!.slice(0, 1), ["lock"]);
  assert.equal(blinkColour(bindValue("blink", st("lock.front_door", "locked"))), 0x3dff8a);
  assert.equal(blinkColour(bindValue("blink", st("lock.front_door", "unlocked"))), 0xffb02e);
  assert.equal(bindValue("blink", st("lock.front_door", "jammed")), -1);
  assert.equal(bindValue("blink", st("lock.front_door", "unavailable")), -1);
});
