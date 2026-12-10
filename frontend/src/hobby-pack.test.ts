// The bundled hobby pack (amluto.hobby, run 25 #600): every item loads through the frontend pack loader and draws in
// the viewer without a fault, sits inside its own size, and the items the ticket names have their true sizes and the
// devices they link to (lights, heater, pump, water level, door contact, screens).

import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { liveGroups } from "./live-parts.ts";
import { newFloor, type Furniture } from "./model.ts";
import { buildIndex } from "./library-index.ts";
import { mountBase, packScreen, setPacks, type FurniturePack, type PackItem } from "./packs.ts";
import { pushFurniture, pushPackLive } from "./viewer/furniture.ts";
import { GeoBuffer, LineBuffer } from "./viewer/geo.ts";

const FOLDER = fileURLToPath(new URL("../../custom_components/home_3d/bundled_packs/amluto.hobby", import.meta.url));

function filesIn(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? filesIn(path) : [path];
  });
}

const meta = JSON.parse(readFileSync(join(FOLDER, "pack.json"), "utf8"));
const items: PackItem[] = filesIn(FOLDER)
  .filter((f) => f.endsWith(".json") && !f.endsWith("pack.json"))
  .map((f) => JSON.parse(readFileSync(f, "utf8")) as PackItem);
const pack = { ...meta, bundled: true, items } as FurniturePack;
const packScreenOf = (i: PackItem) => i.parts.some((p) => p.screen);
const byId = (id: string): PackItem => {
  const item = items.find((i) => i.id === id);
  assert.ok(item, id);
  return item;
};
const placed = (item: PackItem): Furniture => {
  const [w, d, h] = item.size;
  return { id: "x", type: `pack:${meta.id}:${item.id}`, x: 0, z: 0, rotation: 0, w, d, h, variant: null, entity: null, power: null } as unknown as Furniture;
};

test("the hobby pack is ours, MIT, and has the items of the ticket", () => {
  assert.equal(meta.id, "amluto.hobby");
  assert.equal(meta.publisher, "Amluto Solutions");
  assert.equal(meta.licence, "MIT");
  assert.ok(items.length >= 50, String(items.length));
  assert.equal(new Set(items.map((i) => i.id)).size, items.length);
  for (const id of ["half_rack_barbell", "cable_tower", "plate_tree", "kettlebell_rack", "dumbbell_tower", "punching_bag_hanging", "punching_bag_freestanding", "wall_bars", "gym_mirror", "yoga_mat_block", "exercise_ball_65", "walking_pad", "cross_trainer", "smart_fitness_mirror", "sauna_cabin_120", "sauna_panorama", "infrared_cabin", "massage_chair", "guitar_stand_acoustic", "guitar_amp_combo", "digital_piano_88", "music_stand", "dj_desk", "easel_standing", "craft_table", "sewing_table", "knitting_basket", "pool_table_7ft", "pool_table_8ft", "table_football", "table_tennis", "dartboard", "card_table_baize", "chess_table", "model_railway_table", "aquarium_120", "terrarium_90", "telescope_refractor", "piano_upright", "piano_baby_grand", "drum_kit_acoustic", "drum_kit_electronic"]) byId(id);
});

test("every item draws in the viewer: finite triangles, inside its own size, mirrored too", () => {
  setPacks([pack]);
  const faults: string[] = [];
  try {
    for (const item of items) {
      for (const mirror of [false, true]) {
        const f = { ...placed(item), mirror };
        const floor = { ...newFloor("f", "G", 0), furniture: [f] };
        const base = mountBase(floor, f);
        const buf = new GeoBuffer();
        pushFurniture(buf, new LineBuffer(), new GeoBuffer(), f, base, false);
        assert.ok(buf.p.length >= 9 * 12, `${item.id}: ${buf.p.length / 9} triangles`);
        const [w, d, h] = item.size;
        let lo = [Infinity, Infinity, Infinity];
        let hi = [-Infinity, -Infinity, -Infinity];
        for (let i = 0; i < buf.p.length; i += 3) {
          for (let k = 0; k < 3; k++) {
            assert.ok(Number.isFinite(buf.p[i + k]), `${item.id}: a vertex is not a number`);
            lo[k] = Math.min(lo[k], buf.p[i + k]);
            hi[k] = Math.max(hi[k], buf.p[i + k]);
          }
        }
        if (!(hi[0] - lo[0] <= w + 0.03 && hi[2] - lo[2] <= d + 0.03 && hi[1] - lo[1] <= h + 0.03)) faults.push(`${item.id}: drawn ${(hi[0] - lo[0]).toFixed(2)} × ${(hi[2] - lo[2]).toFixed(2)} × ${(hi[1] - lo[1]).toFixed(2)} in ${w} × ${d} × ${h}`);
        if (!(hi[1] - lo[1] >= h * 0.85)) faults.push(`${item.id}: fills the height (${(hi[1] - lo[1]).toFixed(2)} of ${h})`);
        if (!(hi[0] - lo[0] >= w * 0.8 && hi[2] - lo[2] >= d * 0.6)) faults.push(`${item.id}: fills the footprint (${(hi[0] - lo[0]).toFixed(2)} × ${(hi[2] - lo[2]).toFixed(2)} of ${w} × ${d})`);
      }
    }
  } finally {
    setPacks([]);
  }
  assert.deepEqual([...new Set(faults)], []);
});

test("every live part of the pack builds as its own model, and every slot has a part", () => {
  setPacks([pack]);
  try {
    let live = 0;
    for (const item of items) {
      const groups = [...liveGroups(item.parts)];
      assert.equal(new Set(groups.map(([, g]) => g.bind.slot)).size, item.slots?.length ?? 0, `${item.id}: a slot for every live part`);
      for (const [key] of groups) {
        const made = pushPackLive(new GeoBuffer(), new LineBuffer(), item, placed(item), key);
        assert.ok(made, `${item.id}: ${key}`);
        live++;
      }
    }
    assert.ok(live >= 12, String(live));
  } finally {
    setPacks([]);
  }
});

test("every item shows in the library under its own kind, with rooms, and the pack name finds them", () => {
  const entries = buildIndex({ packs: [pack], basics: [], language: "en", basicName: (t) => t, basicNameEn: (t) => t, kindName: (k) => k, size: () => [1, 1, 1] });
  assert.equal(entries.length, items.length);
  assert.ok(entries.every((e) => e.rooms.length > 0), "every item has a room");
  const sport = entries.filter((e) => e.kind === "sport").map((e) => e.type);
  assert.ok(sport.length >= 15, `${sport.length} fitness items`);
});

test("true UK sizes", () => {
  const near = (a: number, b: number, tol = 0.02) => Math.abs(a - b) <= tol;
  // saunas
  assert.deepEqual(byId("sauna_cabin_120").size, [1.2, 1.2, 2]);
  // pool tables: 7 ft and 8 ft
  const p7 = byId("pool_table_7ft").size;
  const p8 = byId("pool_table_8ft").size;
  assert.ok(near(p7[0], 2.13) && near(p7[1], 1.19), String(p7));
  assert.ok(near(p8[0], 2.46) && near(p8[1], 1.35), String(p8));
  // pianos and drums: an upright is 1.5 m wide, 60 cm deep and about 1.2 m high; a baby grand 1.5 m long; stools included
  assert.ok(near(byId("piano_upright").size[0], 1.5) && near(byId("piano_upright").size[2], 1.2));
  assert.ok(near(byId("piano_baby_grand").size[0], 1.5) && byId("piano_baby_grand").parts.some((p) => p.shape === "poly"));
  for (const id of ["piano_upright", "piano_baby_grand", "drum_kit_acoustic", "drum_kit_electronic"]) assert.ok(byId(id).parts.some((p) => p.z * byId(id).size[1] > 0.2 && p.w * byId(id).size[0] > 0.3 && p.w * byId(id).size[0] < 0.4), `${id}: a stool`);
  assert.ok(byId("drum_kit_electronic").electric && packScreenOf(byId("drum_kit_electronic")), "e-drum module screen");
  // table football about 140 x 75
  assert.ok(near(byId("table_football").size[0], 1.4) && near(byId("table_football").size[1], 0.75));
  // table tennis: 2.74 x 1.525, top 76 cm
  const tt = byId("table_tennis");
  assert.ok(near(tt.size[0], 2.74) && near(tt.size[1], 1.525));
  // the dartboard's bull is 1.73 m from the floor, on the wall, in the plain board and in the cabinet
  for (const id of ["dartboard", "dartboard_cabinet"]) {
    const d = byId(id);
    assert.equal(d.mount, "wall", id);
    const board = d.parts.find((p) => p.shape === "cyl" && Math.abs(p.h * d.size[2] - 0.45) < 0.005);
    assert.ok(board, `${id}: the 45 cm board`);
    assert.ok(near((d.wall_y ?? 0) + (board.y + board.h / 2) * d.size[2], 1.73, 0.005), `${id}: bull at ${(d.wall_y ?? 0) + (board.y + board.h / 2) * d.size[2]}`);
  }
});

test("the devices of the saunas, aquariums, screens and lamps link", () => {
  for (const id of ["sauna_cabin_120", "sauna_panorama", "infrared_cabin"]) {
    const s = byId(id);
    assert.ok(s.light && s.electric, `${id}: a light`);
    assert.deepEqual(s.slots?.map((x) => x.id).sort(), ["door", "heater"], id);
    assert.ok(s.parts.some((p) => p.glow), `${id}: lamp parts glow with the light`);
    assert.ok(s.parts.some((p) => p.bind?.slot === "heater" && p.bind.kind === "glow"), `${id}: the heater glows`);
    assert.ok(s.parts.some((p) => p.bind?.slot === "door" && p.bind.kind === "open"), `${id}: the door opens`);
  }
  for (const id of ["aquarium_120", "aquarium_60", "aquarium_nano_30"]) {
    const a = byId(id);
    assert.ok(a.light && a.electric && a.parts.some((p) => p.glow), `${id}: a light`);
    assert.ok(a.parts.some((p) => p.bind?.slot === "pump" && p.bind.kind === "spin"), `${id}: a pump rotor`);
    assert.ok(a.parts.some((p) => p.bind?.slot === "water" && p.bind.kind === "level"), `${id}: the water level`);
  }
  assert.ok(byId("terrarium_90").light, "terrarium lamp");
  assert.ok(byId("pool_table_lamp").light && byId("pool_table_lamp").mount === "ceiling", "pool light");
  setPacks([pack]);
  try {
    for (const id of ["cross_trainer", "smart_fitness_mirror", "dj_desk"]) {
      const item = byId(id);
      assert.ok(item.electric, id);
      assert.ok(packScreen(`pack:${meta.id}:${item.id}`), `${id}: a screen`);
    }
  } finally {
    setPacks([]);
  }
  for (const id of ["walking_pad", "massage_chair", "digital_piano_88", "sewing_table", "guitar_amp_combo", "model_railway_table"]) assert.ok(byId(id).electric, id);
});
