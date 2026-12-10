// The outdoor living and pool items of amluto.outdoor (#609): they load, draw whole and mirrored, stay inside their size,
// and their live parts and slots are the ones they claim. The louvred pergola's blades tilt open with its cover, each
// about its own middle (the "tilt" bind kind and "piece").

import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { Mesh, MeshBasicMaterial } from "three";
import { liveGroups, liveKey } from "./live-parts.ts";
import { bindValue } from "./live-values.ts";
import type { Furniture } from "./model.ts";
import { packItem, setPacks, type FurniturePack, type PackItem } from "./packs.ts";
import type { HassEntity } from "./types.ts";
import { pushFurniture, pushPackLive, type LiveModel } from "./viewer/furniture.ts";
import { GeoBuffer, LineBuffer } from "./viewer/geo.ts";
import { pose } from "./viewer/live-view.ts";

const FOLDER = join(fileURLToPath(new URL("../../custom_components/home_3d/bundled_packs", import.meta.url)), "amluto.outdoor");
const meta = JSON.parse(readFileSync(join(FOLDER, "pack.json"), "utf8"));
const items: PackItem[] = [];
// ours sit beside the pack's other items in its section folders: found by id
const IDS = ["pergola_timber_3x3", "pergola_aluminium_3x4", "pergola_louvred_3x4", "gazebo_popup_3x3", "gazebo_hardtop_3x3_6", "sail_shade_triangle_3_6", "sail_shade_square_3_6", "patio_heater_standing", "patio_heater_wall_infrared", "outdoor_kitchen_fridge_60", "pool_ladder_stainless", "pool_robot_cleaner_caddy"];
const folderOf = new Map<string, string>();
for (const dir of readdirSync(FOLDER, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name))
  for (const file of readdirSync(join(FOLDER, dir))) if (IDS.includes(file.replace(/\.json$/, ""))) folderOf.set(file.replace(/\.json$/, ""), dir);
for (const id of IDS) if (folderOf.has(id)) items.push(JSON.parse(readFileSync(join(FOLDER, folderOf.get(id)!, `${id}.json`), "utf8")) as PackItem);
const pack = { ...meta, bundled: true, items } as unknown as FurniturePack;
const byId = (id: string) => items.find((i) => i.id === id)!;
const st = (entity_id: string, state: string, attributes: Record<string, unknown> = {}) => ({ entity_id, state, attributes }) as unknown as HassEntity;
const placed = (item: PackItem, extra: Partial<Furniture> = {}): Furniture => {
  const [w, d, h] = item.size;
  return { id: "x", type: `pack:${meta.id}:${item.id}`, x: 0, z: 0, rotation: 0, w, d, h, variant: null, entity: null, power: null, ...extra } as unknown as Furniture;
};

test("the outdoor living and pool items are all there, MIT, unique and true to size", () => {
  assert.equal(meta.licence, "MIT");
  const ids = items.map((i) => i.id);
  assert.equal(new Set(ids).size, items.length);
  for (const id of IDS) assert.ok(ids.includes(id), id);
  assert.equal(items.length, 12);
  // in the library sections their folders name: the heaters under heating, the rest under outdoor
  for (const i of items) assert.equal(folderOf.get(i.id), i.id.startsWith("patio_heater") ? "heating" : "outdoor", i.id);
  // not repeated: the built-in awning, pool area (water, cover, light, skimmer) and pool plant, and IKEA's outdoor kitchen
  for (const id of ["awning", "pool_cover", "pool_pump", "pool_heat_pump", "pool_light", "outdoor_kitchen_bbq", "outdoor_kitchen_sink"]) assert.ok(!ids.includes(id), id);
  for (const i of items) {
    assert.ok(i.parts.length >= 3 && i.parts.length <= 60, i.id);
    assert.ok(i.size.every((s) => s > 0 && s <= 10), i.id);
    // every part inside the item's box (to the packs' four places)
    for (const p of i.parts) {
      const e = 2e-4;
      assert.ok(p.x - p.w / 2 >= -0.5 - e && p.x + p.w / 2 <= 0.5 + e, `${i.id}: x`);
      assert.ok(p.z - p.d / 2 >= -0.5 - e && p.z + p.d / 2 <= 0.5 + e, `${i.id}: z`);
      assert.ok(p.y >= -e && p.y + p.h <= 1 + e, `${i.id}: y`);
    }
  }
  assert.ok(byId("pergola_louvred_3x4").size[0] >= 3 && byId("pergola_louvred_3x4").size[1] >= 4);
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
        for (const key of liveGroups(item.parts).keys()) assert.ok(pushPackLive(new GeoBuffer(), new LineBuffer(), item, placed(item, { mirror }), key, 0), `${item.id}: ${key}`);
      }
    }
  } finally {
    setPacks([]);
  }
});

test("slots match the parts that use them; heaters glow, the fridge door opens, the pool robot only shows its status", () => {
  for (const item of items) {
    for (const p of item.parts) if (p.bind) assert.ok(item.slots?.some((s) => s.id === p.bind!.slot), `${item.id}: ${p.bind!.slot}`);
    for (const s of item.slots ?? []) assert.ok(item.parts.some((p) => p.bind?.slot === s.id), `${item.id}: slot ${s.id} moves nothing`);
  }
  for (const id of ["patio_heater_standing", "patio_heater_wall_infrared"]) assert.ok(byId(id).parts.some((p) => p.bind?.kind === "glow"), id);
  assert.equal(byId("patio_heater_wall_infrared").mount, "wall");
  const fridge = byId("outdoor_kitchen_fridge_60");
  assert.equal(fridge.slots!.find((s) => s.id === "door")!.kind, "contact");
  assert.ok(fridge.parts.some((p) => p.bind?.kind === "open" && p.bind.slot === "door"));
  // the robot stays put: a status light, no moving parts
  assert.deepEqual([...new Set(byId("pool_robot_cleaner_caddy").parts.filter((p) => p.bind).map((p) => p.bind!.kind))], ["blink"]);
});

test("the louvred pergola's blades each tilt about their own middle with the roof's cover", () => {
  const item = byId("pergola_louvred_3x4");
  const blades = item.parts.filter((p) => p.bind?.kind === "tilt");
  assert.ok(blades.length >= 12);
  const slot = item.slots!.find((s) => s.id === "roof")!;
  assert.ok(slot.domains!.includes("cover"));
  // one live model per blade
  const keys = new Set(blades.map((p) => liveKey(p.bind!)));
  assert.equal(keys.size, blades.length);
  assert.equal(liveKey({ slot: "roof", kind: "tilt" }), liveKey({ slot: "roof", kind: "tilt", piece: 0 }), "no piece, the same key as before");
  // a pivot at each blade's own middle
  setPacks([pack]);
  try {
    const groups = liveGroups(item.parts);
    for (const [key, { parts }] of groups) {
      if (!parts.some((p) => p.bind?.kind === "tilt")) continue;
      const model = pushPackLive(new GeoBuffer(), new LineBuffer(), item, placed(item), key, 0)!;
      const p = parts[0];
      assert.ok(Math.abs(model.pivot[2] - p.z * item.size[1]) < 1e-6, key);
    }
  } finally {
    setPacks([]);
  }
  // shut at 0, half at 50 %, upright at 100 %
  const at = (v: number, axis?: "x" | "z", mirrored = false) => {
    const mesh = new Mesh(undefined, new MeshBasicMaterial());
    const model = { pivot: [0, 0, 0], bind: { slot: "roof", kind: "tilt", amount: 90, axis }, depth: 4, width: 3, lit: false, rest: 0, mirrored } as LiveModel;
    pose({ mesh, mat: mesh.material as MeshBasicMaterial, model, value: v }, 0);
    return mesh.rotation;
  };
  assert.equal(at(0).x, -0);
  assert.ok(Math.abs(at(0.5).x + Math.PI / 4) < 1e-9);
  assert.ok(Math.abs(at(1).x + Math.PI / 2) < 1e-9);
  assert.ok(Math.abs(at(2).x + Math.PI / 2) < 1e-9, "never past its stop");
  assert.ok(Math.abs(at(1, "z").z + Math.PI / 2) < 1e-9);
  assert.ok(Math.abs(at(1, "z", true).z - Math.PI / 2) < 1e-9, "mirrored, the other way");
  // a tilt-only cover gives its tilt position; a plain cover its position
  assert.equal(bindValue("tilt", st("cover.roof", "open", { current_tilt_position: 40 })), 0.4);
  assert.equal(bindValue("tilt", st("cover.roof", "open", { current_position: 100, current_tilt_position: 40 })), 1);
  assert.equal(bindValue("tilt", st("cover.roof", "closed", { current_position: 0 })), 0);
});
