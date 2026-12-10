// The garage and workshop pack (#599): every item loads, draws without error, shows in the library under its folder's
// section and in a garage or workshop room, and its live parts and device links are the ones the item claims.

import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { buildIndex } from "./library-index.ts";
import { isLiveItem, itemSlots, liveGroups } from "./live-parts.ts";
import { bindValue } from "./live-values.ts";
import { newFloor, type Furniture } from "./model.ts";
import { setPacks, type FurniturePack, type PackItem } from "./packs.ts";
import { pushFurniture } from "./viewer/furniture.ts";
import { GeoBuffer, LineBuffer } from "./viewer/geo.ts";
import type { HassEntity } from "./types.ts";

const FOLDER = fileURLToPath(new URL("../../custom_components/home_3d/bundled_packs/amluto.workshop", import.meta.url));
const meta = JSON.parse(readFileSync(join(FOLDER, "pack.json"), "utf8"));
const folders = new Map<string, string>();
const items: PackItem[] = [];
for (const dir of readdirSync(FOLDER)) {
  const sub = join(FOLDER, dir);
  if (!statSync(sub).isDirectory()) continue;
  for (const file of readdirSync(sub)) {
    const item = JSON.parse(readFileSync(join(sub, file), "utf8")) as PackItem;
    items.push(item);
    folders.set(item.id, dir);
  }
}
const pack = { ...meta, bundled: true, items } as FurniturePack;
const byId = (id: string) => items.find((i) => i.id === id)!;
const placed = (item: PackItem): Furniture =>
  ({ id: item.id, type: `pack:${pack.id}:${item.id}`, x: 0, z: 0, rotation: 0, w: item.size[0], d: item.size[1], h: item.size[2], variant: null, entity: null, power: null }) as Furniture;
const st = (entity_id: string, state: string, attributes: Record<string, unknown> = {}): HassEntity => ({ entity_id, state, attributes }) as HassEntity;

test("the workshop pack is MIT, has its own folder per section and enough items", () => {
  assert.equal(pack.id, "amluto.workshop");
  assert.equal(pack.licence, "MIT");
  assert.ok(items.length >= 25, `${items.length} items`);
  for (const item of items) assert.equal(folders.get(item.id), item.group, `${item.id} sits in the folder of its group`);
});

test("every item shows in the library in a garage or workshop room", () => {
  const entries = buildIndex({ packs: [pack], basics: [], language: "en", basicName: (t) => t, basicNameEn: (t) => t, kindName: (k) => k, size: () => [1, 1, 1] });
  for (const item of items) {
    const entry = entries.find((e) => e.type === `pack:${pack.id}:${item.id}`);
    assert.ok(entry, `${item.id} is in the library`);
    assert.ok(entry.rooms.some((r) => r === "garage" || r === "workshop" || r === "shed"), `${item.id}: ${entry.rooms.join(",")}`);
  }
});

test("every item draws, closed and with its live parts left to the viewer, and stays inside its box", () => {
  setPacks([pack]);
  try {
    for (const item of items) {
      for (const still of [true, false]) {
        const buf = new GeoBuffer();
        pushFurniture(buf, new LineBuffer(), new GeoBuffer(), placed(item), 0, still);
        assert.ok(buf.p.length > 0, `${item.id} draws`);
      }
      for (const p of item.parts) {
        assert.ok(Math.abs(p.x) + p.w / 2 <= 0.5001 && Math.abs(p.z) + p.d / 2 <= 0.5001 && p.y + p.h <= 1.0001, `${item.id}: a part inside the box`);
      }
    }
    void newFloor;
  } finally {
    setPacks([]);
  }
});

test("slots and live parts agree; every moving item can be linked", () => {
  for (const item of items) {
    const slots = itemSlots(item);
    const bound = new Set([...liveGroups(item.parts).values()].map((g) => g.bind.slot));
    assert.deepEqual([...bound].sort(), slots.map((s) => s.id).sort(), `${item.id}: slots and bound parts`);
    assert.equal(isLiveItem(item), bound.size > 0, item.id);
  }
  // the lights glow, the machines plug in
  for (const id of ["hex_led_ceiling_grid", "tripod_work_light", "workshop_batten_120", "workshop_batten_150"]) {
    assert.ok(byId(id).light && byId(id).electric, id);
    assert.ok(byId(id).parts.some((p) => p.glow), `${id} glows`);
  }
  for (const id of ["table_saw", "mitre_saw_stand", "bandsaw", "bench_grinder", "welder_cart", "air_compressor", "workshop_vacuum", "pressure_washer", "car_lift_two_post", "ebike_charging_station", "drinks_fridge"]) {
    assert.equal(byId(id).electric, true, `${id} plugs in`);
  }
  assert.ok(byId("locker_4").parts.length < 60 && itemSlots(byId("locker_4")).length === 2);
});

test("the parking traffic light shows each lamp from its own entity; the signal light turns red on a fault", () => {
  const light = byId("parking_traffic_light");
  assert.deepEqual(
    itemSlots(light).map((s) => s.id),
    ["stop", "wait", "go"],
  );
  const kinds = new Map([...liveGroups(light.parts).values()].map((g) => [g.bind.slot, g.bind.kind]));
  assert.deepEqual([...kinds.values()], ["glow", "glow", "glow"]);
  assert.equal(bindValue("glow", st("binary_sensor.stop", "on")), 1);
  assert.equal(bindValue("glow", st("binary_sensor.stop", "off")), 0);
  const signal = byId("parking_signal_light");
  assert.equal(bindValue("blink", st("binary_sensor.too_close", "on", { device_class: "safety" })), -1, "red");
  assert.equal(bindValue("blink", st("binary_sensor.too_close", "off", { device_class: "safety" })), 1, "green");
  assert.equal(itemSlots(signal)[0].kind, "status");
});
