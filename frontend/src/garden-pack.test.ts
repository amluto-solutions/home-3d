// The smart garden items (#605) in amluto.outdoor: every new item loads through the pack loader, draws whole and
// mirrored, stays inside its size, and its slots and live parts match. The robot mower's dock keeps the dock and the
// viewer drives the mower, linked to a lawn_mower entity.

import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { linkField, mainLinkAccepts } from "./furniture-links.ts";
import { liveGroups } from "./live-parts.ts";
import type { Furniture } from "./model.ts";
import { isDockedRobot, isRobotMower, isRobotVacuum, packItem, packRobotCentre, setPacks, type FurniturePack, type PackItem } from "./packs.ts";
import type { HomeAssistant } from "./types.ts";
import { pushFurniture, pushPackLive, pushPackRobot } from "./viewer/furniture.ts";
import { GeoBuffer, LineBuffer } from "./viewer/geo.ts";

const FOLDER = join(fileURLToPath(new URL("../../custom_components/home_3d/bundled_packs", import.meta.url)), "amluto.outdoor");

const NEW = [
  "robot_mower", "sprinkler_popup", "sprinkler_oscillating", "drip_line_5m", "smart_water_timer", "garden_tap",
  "garden_pond_200x150", "garden_pond_300x200", "pond_pump_fountain", "bird_bath", "water_butt_stand_210", "hammock_frame",
  "swing_seat_3", "beehive_national", "dog_kennel_large", "bike_store_2", "bike_store_3", "bin_store_2", "bin_store_3",
  "log_store_150", "smart_parcel_box", "festoon_lights_5m", "festoon_lights_10m", "garden_spike_spots_3",
];

function filesIn(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? filesIn(path) : [path];
  });
}

const meta = JSON.parse(readFileSync(join(FOLDER, "pack.json"), "utf8"));
const all: PackItem[] = filesIn(FOLDER)
  .filter((p) => p.endsWith(".json") && !p.endsWith("pack.json"))
  .map((p) => JSON.parse(readFileSync(p, "utf8")) as PackItem);
const items = NEW.map((id) => all.find((i) => i.id === id)!);
const pack = { ...meta, bundled: true, items: all } as unknown as FurniturePack;

const placed = (item: PackItem, extra: Partial<Furniture> = {}): Furniture => {
  const [w, d, h] = item.size;
  return { id: "x", type: `pack:${meta.id}:${item.id}`, x: 0, z: 0, rotation: 0, w, d, h, variant: null, entity: null, power: null, ...extra } as unknown as Furniture;
};

function drawn(f: Furniture, still = true): GeoBuffer {
  const buf = new GeoBuffer();
  pushFurniture(buf, new LineBuffer(), new GeoBuffer(), f, 0, still);
  return buf;
}

test("the garden items are in amluto.outdoor, MIT, with unique ids and a new release", () => {
  assert.equal(meta.id, "amluto.outdoor");
  assert.equal(meta.licence, "MIT");
  assert.ok(meta.release >= 10);
  for (const [i, id] of NEW.entries()) assert.ok(items[i], id);
  assert.equal(new Set(all.map((i) => i.id)).size, all.length);
  // no chicken coop here: it comes with the pets work (#603)
  assert.ok(!all.some((i) => /chicken/.test(i.id)));
  // true sizes: a 210 l water butt on its stand, a National hive, a 3 seat swing
  const size = (id: string) => items.find((i) => i.id === id)!.size;
  assert.ok(size("water_butt_stand_210")[2] > 1.2 && size("water_butt_stand_210")[2] < 1.4);
  assert.equal(size("beehive_national")[0], 0.52);
  assert.ok(size("swing_seat_3")[0] >= 1.9 && size("swing_seat_3")[0] <= 2.2);
});

test("every garden item loads through the pack loader, draws whole and mirrored and stays inside its size", () => {
  setPacks([pack]);
  try {
    for (const item of items) {
      assert.ok(packItem(`pack:${meta.id}:${item.id}`), item.id);
      assert.ok(item.parts.length >= 1 && item.parts.length <= 60, item.id);
      for (const p of item.parts) {
        const e = 1e-3;
        assert.ok(Math.abs(p.x) + p.w / 2 <= 0.5 + e && Math.abs(p.z) + p.d / 2 <= 0.5 + e && p.y + p.h <= 1 + e, `${item.id}: a ${p.shape} sticks out`);
        if (p.shape === "loft") assert.ok(Math.abs(p.tx ?? p.x) + (p.tw ?? p.w) / 2 <= 0.5 + e && Math.abs(p.tz ?? p.z) + (p.td ?? p.d) / 2 <= 0.5 + e, `${item.id}: a loft's top sticks out`);
      }
      for (const mirror of [false, true]) {
        const buf = drawn(placed(item, { mirror }));
        assert.ok(buf.p.length >= 27, `${item.id}: nothing drawn`);
        assert.ok(buf.p.every((v) => Number.isFinite(v)), `${item.id}: a corner is not a number`);
      }
    }
  } finally {
    setPacks([]);
  }
});

test("the slots match the live parts: water shows with its valve, the fountain with its pump, lids and doors open", () => {
  setPacks([pack]);
  try {
    for (const item of items) {
      const slots = (item.slots ?? []).map((s) => s.id);
      const bound = new Set(item.parts.flatMap((p) => (p.bind ? [p.bind.slot] : [])));
      assert.deepEqual([...bound].sort(), [...slots].sort(), item.id);
      const f = placed(item);
      for (const key of liveGroups(item.parts).keys()) assert.ok(pushPackLive(new GeoBuffer(), new LineBuffer(), item, f, key, 0), `${item.id}: ${key}`);
    }
    const kinds = (id: string) => items.find((i) => i.id === id)!.parts.flatMap((p) => (p.bind ? [p.bind.kind] : []));
    for (const id of ["sprinkler_popup", "sprinkler_oscillating", "drip_line_5m", "pond_pump_fountain"]) assert.ok(kinds(id).includes("level"), id);
    assert.ok(kinds("smart_water_timer").includes("blink"));
    assert.ok(kinds("smart_parcel_box").includes("open"));
    assert.ok(kinds("bike_store_2").includes("open"));
    const timer = items.find((i) => i.id === "sprinkler_popup")!;
    assert.ok(timer.slots![0].domains!.includes("valve"));
    // the lights are lamps with glowing bulbs
    for (const id of ["festoon_lights_5m", "festoon_lights_10m", "garden_spike_spots_3"]) {
      const it = items.find((i) => i.id === id)!;
      assert.equal(it.light, "garden", id);
      assert.ok(it.parts.some((p) => p.glow), id);
    }
  } finally {
    setPacks([]);
  }
});

test("the robot mower is a dock whose mower drives: it takes a lawn_mower entity, not a vacuum", () => {
  const type = `pack:${meta.id}:robot_mower`;
  assert.ok(isRobotMower(type) && isDockedRobot(type) && !isRobotVacuum(type));
  assert.ok(!isRobotMower(`pack:${meta.id}:lawn_mower_robot`));
  assert.deepEqual(linkField(type), { label: "furn_entity_mower", domains: ["lawn_mower"] });
  const hass = { states: {} } as unknown as HomeAssistant;
  assert.ok(mainLinkAccepts(hass, type, "lawn_mower.garden"));
  assert.ok(!mainLinkAccepts(hass, type, "vacuum.downstairs"));
  setPacks([pack]);
  try {
    const item = packItem(type)!;
    // the mower turns about its blade disc, in front of the dock
    const centre = packRobotCentre(item);
    assert.ok(centre > 0.15 && centre < 0.4, String(centre));
    const robot = new GeoBuffer();
    const { radius, top } = pushPackRobot(robot, item, ...item.size);
    assert.ok(radius > 0.1 && radius < 0.2 && top > 0.2 && top <= item.size[2], `${radius} ${top}`);
    assert.ok(robot.p.length > 27);
    // in the house the dock stays and the mower is left to the viewer; a picture (still) shows both
    const dock = drawn(placed(item), false).p.length;
    const whole = drawn(placed(item), true).p.length;
    assert.ok(dock > 27 && dock < whole, `${dock} ${whole}`);
  } finally {
    setPacks([]);
  }
});
