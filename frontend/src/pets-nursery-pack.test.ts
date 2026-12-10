// The pet and nursery items added to amluto.household and amluto.bedroom (#603): every new item loads through the
// pack loader, draws whole and mirrored inside its size, has the live parts and slots it needs (they match both ways)
// and carries the right device link (camera, light, switch).

import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { liveGroups } from "./live-parts.ts";
import type { Furniture } from "./model.ts";
import { packItem, setPacks, type FurniturePack, type PackItem } from "./packs.ts";
import { pushFurniture, pushPackLive } from "./viewer/furniture.ts";
import { GeoBuffer, LineBuffer } from "./viewer/geo.ts";

const BUNDLED = fileURLToPath(new URL("../../custom_components/home_3d/bundled_packs", import.meta.url));

const NEW_PETS = [
  "dog_bed_cushion_s", "dog_bed_cushion_m", "dog_bed_cushion_l", "dog_bed_bolster_s", "dog_bed_bolster_m", "dog_bed_bolster_l",
  "dog_crate_s", "dog_crate_m", "dog_crate_l", "dog_crate_covered_s", "dog_crate_covered_m", "dog_crate_covered_l",
  "dog_gate", "dog_water_fountain", "cat_water_fountain", "automatic_pet_feeder", "rabbit_hutch_run", "guinea_pig_cage",
  "chicken_coop_run", "bird_cage_stand", "hamster_cage", "cat_window_perch", "cat_wall_shelves",
];
const NEW_KIDS = [
  "high_chair", "changing_unit_mat", "nursing_glider_chair", "baby_monitor_camera", "night_light", "night_light_plug",
  "moses_basket_stand", "play_mat_arch", "baby_bouncer", "stair_gate", "pushchair", "pram_carrycot",
];

function filesIn(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? filesIn(path) : [path];
  });
}

function load(id: string): FurniturePack {
  const folder = join(BUNDLED, id);
  const meta = JSON.parse(readFileSync(join(folder, "pack.json"), "utf8"));
  const items = filesIn(folder)
    .filter((p) => p.endsWith(".json") && !p.endsWith("pack.json"))
    .map((p) => JSON.parse(readFileSync(p, "utf8")) as PackItem);
  return { ...meta, bundled: true, items } as unknown as FurniturePack;
}

const household = load("amluto.household");
const bedroom = load("amluto.bedroom");
const cases: [FurniturePack, string, string][] = [
  ...NEW_PETS.map((id) => [household, id, "pets"] as [FurniturePack, string, string]),
  ...NEW_KIDS.map((id) => [bedroom, id, "kids"] as [FurniturePack, string, string]),
];
const find = (pack: FurniturePack, id: string): PackItem => {
  const item = pack.items.find((i) => i.id === id);
  assert.ok(item, `${pack.id}: ${id} is missing`);
  return item as PackItem;
};

const placed = (pack: FurniturePack, item: PackItem, extra: Partial<Furniture> = {}): Furniture => {
  const [w, d, h] = item.size;
  return { id: "x", type: `pack:${pack.id}:${item.id}`, x: 0, z: 0, rotation: 0, w, d, h, variant: null, entity: null, power: null, ...extra } as unknown as Furniture;
};

function extent(buf: GeoBuffer): { min: number[]; max: number[] } {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i + 2 < buf.p.length; i += 3) {
    for (let k = 0; k < 3; k++) {
      min[k] = Math.min(min[k], buf.p[i + k]);
      max[k] = Math.max(max[k], buf.p[i + k]);
    }
  }
  return { min, max };
}

test("the new items are in their packs, in their group, with unique ids and a bumped release", () => {
  for (const pack of [household, bedroom]) {
    assert.equal(pack.licence, "MIT");
    assert.ok((pack.release ?? 0) >= 6, `${pack.id} release ${pack.release}`);
    assert.equal(new Set(pack.items.map((i) => i.id)).size, pack.items.length);
  }
  for (const [pack, id, group] of cases) assert.equal(find(pack, id).group, group, id);
  assert.equal(NEW_PETS.length + NEW_KIDS.length, 35);
});

test("sizes are true UK sizes", () => {
  const size = (id: string) => find(household, id).size;
  assert.deepEqual(size("dog_crate_s"), [0.43, 0.61, 0.48]);
  assert.deepEqual(size("dog_crate_m"), [0.58, 0.91, 0.64]);
  assert.deepEqual(size("dog_crate_l"), [0.71, 1.07, 0.77]);
  assert.ok(find(bedroom, "stair_gate").size[0] >= 0.75 && find(bedroom, "stair_gate").size[0] <= 0.85);
  assert.ok(find(bedroom, "high_chair").size[2] >= 0.85 && find(bedroom, "high_chair").size[2] <= 1);
});

test("every new item loads through the pack loader and draws inside its size, whole and mirrored", () => {
  setPacks([household, bedroom]);
  const bad: string[] = [];
  try {
    for (const [pack, id] of cases) {
      const item = find(pack, id);
      assert.ok(packItem(`pack:${pack.id}:${id}`), id);
      assert.ok(item.parts.length >= 1 && item.parts.length <= 60, `${id}: ${item.parts.length} parts`);
      assert.ok(item.name?.en, `${id}: an English name`);
      const [w, d, h] = item.size;
      for (const mirror of [false, true]) {
        const f = placed(pack, item, { mirror });
        const buf = new GeoBuffer();
        pushFurniture(buf, new LineBuffer(), new GeoBuffer(), f, 0, true);
        // the live groups are models of their own about a pivot: they only have to draw
        for (const key of liveGroups(item.parts).keys()) assert.ok(pushPackLive(new GeoBuffer(), new LineBuffer(), item, f, key, 0), `${id}: live group ${key} draws`);
        assert.ok(buf.p.length >= 27, `${id}: nothing drawn`);
        assert.ok(buf.p.every((v) => Number.isFinite(v)), `${id}: a corner is not a number`);
        const { min, max } = extent(buf);
        const tol = 0.012;
        const tag = `${id}${mirror ? " (mirrored)" : ""}`;
        if (!(min[0] >= -w / 2 - tol && max[0] <= w / 2 + tol)) bad.push(`${tag}: x ${min[0]}..${max[0]} outside ${w}`);
        if (!(min[2] >= -d / 2 - tol && max[2] <= d / 2 + tol)) bad.push(`${tag}: z ${min[2]}..${max[2]} outside ${d}`);
        if (!(min[1] >= -tol && max[1] <= h + tol)) bad.push(`${tag}: y ${min[1]}..${max[1]} outside ${h}`);
      }
    }
  } finally {
    setPacks([]);
  }
  assert.deepEqual(bad, []);
});

test("slots and live parts match both ways", () => {
  for (const [pack, id] of cases) {
    const item = find(pack, id);
    const used = new Set(item.parts.filter((p) => p.bind).map((p) => p.bind!.slot));
    const declared = new Set((item.slots ?? []).map((s) => s.id));
    assert.deepEqual([...used].sort(), [...declared].sort(), `${id}: slots and bound parts differ`);
  }
  // the two gates: one door, a contact, opening about its free edge
  for (const id of ["dog_gate"]) {
    const g = find(household, id);
    assert.deepEqual(g.slots?.map((s) => [s.id, s.kind]), [["door", "contact"]]);
    assert.ok(g.parts.filter((p) => p.bind).every((p) => p.bind!.kind === "open"));
  }
  const stair = find(bedroom, "stair_gate");
  assert.deepEqual(stair.slots?.map((s) => [s.id, s.kind]), [["door", "contact"]]);
});

test("device links: camera, light and switch", () => {
  const cam = find(bedroom, "baby_monitor_camera");
  assert.ok(cam.electric);
  assert.ok(cam.tags?.includes("camera"), "a camera: the camera link");
  assert.ok(/camera$/.test(cam.family ?? ""));
  for (const id of ["night_light", "night_light_plug"]) {
    const l = find(bedroom, id);
    assert.ok(l.light, `${id}: a light link`);
    assert.ok(l.parts.some((p) => p.glow), `${id}: a glowing part`);
  }
  for (const id of ["dog_water_fountain", "cat_water_fountain", "automatic_pet_feeder"]) assert.ok(find(household, id).electric, `${id}: a switch or power link`);
});

test("no Sure Petcare item is repeated", () => {
  const sure = household.items.filter((i) => (i.tags ?? []).includes("sure petcare"));
  assert.equal(sure.length, 8); // the hub is in amluto.it
  for (const id of NEW_PETS) assert.ok(!(find(household, id).tags ?? []).includes("sure petcare"), id);
});
