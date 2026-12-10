// The garden and outdoor play round of amluto.outdoor (#630): the items load, draw whole and mirrored, stay inside
// their size, sit in their library sections, and their live parts and slots are the ones they claim (doors and lids
// open on contacts, sheds' doors slide, lights glow, the garden office's air conditioner follows a climate entity).

import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { liveGroups } from "./live-parts.ts";
import { bindValue } from "./live-values.ts";
import type { Furniture } from "./model.ts";
import { isCameraItem, packItem, setPacks, type FurniturePack, type PackItem } from "./packs.ts";
import type { HassEntity } from "./types.ts";
import { KINDS } from "./vocabulary.ts";
import { pushFurniture, pushPackLive } from "./viewer/furniture.ts";
import { GeoBuffer, LineBuffer } from "./viewer/geo.ts";

const FOLDER = join(fileURLToPath(new URL("../../custom_components/home_3d/bundled_packs", import.meta.url)), "amluto.outdoor");
const meta = JSON.parse(readFileSync(join(FOLDER, "pack.json"), "utf8"));
// ours sit beside the pack's other items in its section folders: found by id
const SECTION: Record<string, string> = {
  rattan_corner_sofa_set: "outdoor", patio_set_round_6: "outdoor", sun_lounger_aluminium: "outdoor", sun_lounger_acacia_cushion: "outdoor",
  deck_chair_striped: "outdoor", garden_storage_box_570: "outdoor", parasol_cantilever_3_5m_led: "outdoor", parasol_cantilever_4x3_led: "outdoor",
  garden_office_3x2_5: "outdoor", log_cabin_3_5x3: "outdoor", summerhouse_apex_8x6: "outdoor", summerhouse_corner_8x8: "outdoor",
  shed_apex_10x8: "outdoor", shed_metal_8x6: "outdoor", shed_plastic_8x6: "outdoor", greenhouse_lean_to_6x4: "outdoor",
  climbing_frame_swings_slide: "kids", playhouse_wooden: "kids",
  football_goal_6x4: "sport", football_goal_8x4: "sport", basketball_hoop_portable: "sport", swingball: "sport",
  compost_bin_dalek_330: "outdoor", compost_bin_timber: "outdoor", bird_table: "outdoor", bird_feeding_station: "outdoor", nest_box_camera: "outdoor",
  decking_timber_2_4x2_4: "outdoor", decking_timber_3_6x3_6: "outdoor", decking_composite_3_6x3_6: "outdoor", decking_composite_4_8x3_6: "outdoor",
};
const IDS = Object.keys(SECTION);
const folderOf = new Map<string, string>();
for (const dir of readdirSync(FOLDER, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name))
  for (const file of readdirSync(join(FOLDER, dir))) if (IDS.includes(file.replace(/\.json$/, ""))) folderOf.set(file.replace(/\.json$/, ""), dir);
const items: PackItem[] = IDS.filter((id) => folderOf.has(id)).map((id) => JSON.parse(readFileSync(join(FOLDER, folderOf.get(id)!, `${id}.json`), "utf8")) as PackItem);
const pack = { ...meta, bundled: true, items } as unknown as FurniturePack;
const byId = (id: string) => items.find((i) => i.id === id)!;
const st = (entity_id: string, state: string, attributes: Record<string, unknown> = {}) => ({ entity_id, state, attributes }) as unknown as HassEntity;
const placed = (item: PackItem, extra: Partial<Furniture> = {}): Furniture => {
  const [w, d, h] = item.size;
  return { id: "x", type: `pack:${meta.id}:${item.id}`, x: 0, z: 0, rotation: 0, w, d, h, variant: null, entity: null, power: null, ...extra } as unknown as Furniture;
};
const near = (a: number, b: number, e = 0.03) => Math.abs(a - b) <= e;

test("the garden and play items are all there, unique, in their library sections and inside their size", () => {
  assert.equal(meta.licence, "MIT");
  assert.equal(items.length, IDS.length);
  assert.equal(items.length, 31);
  for (const i of items) {
    assert.equal(folderOf.get(i.id), SECTION[i.id], i.id);
    assert.equal(i.group, SECTION[i.id], i.id);
    assert.ok((KINDS as readonly string[]).includes(i.group!), `${i.id}: ${i.group} is a library section`);
    assert.ok(i.name.en && i.parts.length >= 3 && i.parts.length <= 60, i.id);
    assert.ok(i.size.every((s) => s > 0 && s <= 10), i.id);
    for (const p of i.parts) {
      const e = 2e-4;
      if (p.rot) continue; // a turned part's own box is checked by the generator
      assert.ok(p.x - p.w / 2 >= -0.5 - e && p.x + p.w / 2 <= 0.5 + e, `${i.id}: x`);
      assert.ok(p.z - p.d / 2 >= -0.5 - e && p.z + p.d / 2 <= 0.5 + e, `${i.id}: z`);
      assert.ok(p.y >= -e && p.y + p.h <= 1 + e, `${i.id}: y`);
    }
  }
  // no item of another pack folder has the same id
  for (const dir of readdirSync(FOLDER, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name))
    for (const id of IDS) if (dir !== SECTION[id]) assert.ok(!readdirSync(join(FOLDER, dir)).includes(`${id}.json`), `${id} twice`);
});

test("true UK sizes", () => {
  // goals 6 x 4 and 8 x 4 ft between the posts, the hoop's rim at 10 ft, a 10 x 8 ft shed, a 2.5 m high garden office
  const goal = (id: string, width: number) => assert.ok(near(byId(id).size[0] - 0.068, width) && near(byId(id).size[2] - 0.068, 1.22), id);
  goal("football_goal_6x4", 1.83);
  goal("football_goal_8x4", 2.44);
  const hoop = byId("basketball_hoop_portable");
  const rim = hoop.parts.filter((p) => p.shape === "poly" && p.color === "#e8692b");
  assert.equal(rim.length, 2);
  for (const p of rim) assert.ok(near(p.y * hoop.size[2], 3.04, 0.02));
  const shed = byId("shed_apex_10x8").size;
  assert.ok(near(shed[1], 3.05, 0.1) && near(shed[0], 2.45, 0.1));
  assert.ok(byId("garden_office_3x2_5").size[2] <= 2.5, "under the 2.5 m height of a garden building near a boundary");
  assert.ok(near(byId("parasol_cantilever_3_5m_led").size[1], 3.5));
  assert.ok(near(byId("compost_bin_dalek_330").size[0], 0.8));
  for (const [id, w, d] of [["decking_timber_2_4x2_4", 2.4, 2.4], ["decking_composite_4_8x3_6", 4.8, 3.6]] as const) {
    assert.ok(near(byId(id).size[0], w) && near(byId(id).size[1], d + 0.3), id);
    assert.equal(byId(id).surface, true, `${id}: its top carries other items`);
  }
});

test("every item loads through the pack loader and draws, whole and mirrored, with each live part", () => {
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

test("slots match the parts that use them; doors, lids, lights and the air conditioner", () => {
  for (const item of items) {
    for (const p of item.parts) if (p.bind) assert.ok(item.slots?.some((s) => s.id === p.bind!.slot), `${item.id}: ${p.bind!.slot}`);
    for (const s of item.slots ?? []) assert.ok(item.parts.some((p) => p.bind?.slot === s.id), `${item.id}: slot ${s.id} moves nothing`);
    if (item.parts.some((p) => p.bind?.kind === "glow")) assert.equal(item.electric, true, `${item.id}: lights need power`);
  }
  const kinds = (id: string, slot: string) => [...new Set(byId(id).parts.filter((p) => p.bind?.slot === slot).map((p) => p.bind!.kind))];
  for (const id of ["parasol_cantilever_3_5m_led", "parasol_cantilever_4x3_led", "garden_office_3x2_5", "log_cabin_3_5x3", "summerhouse_apex_8x6", "summerhouse_corner_8x8", "decking_timber_2_4x2_4", "decking_composite_4_8x3_6"])
    assert.deepEqual(kinds(id, "lights"), ["glow"], id);
  assert.deepEqual(kinds("garden_storage_box_570", "lid"), ["open"]);
  assert.ok(byId("garden_storage_box_570").parts.filter((p) => p.bind).every((p) => p.bind!.hinge === "back"));
  // double doors: one model per leaf, hinged on its own side
  for (const id of ["log_cabin_3_5x3", "summerhouse_apex_8x6", "shed_apex_10x8", "shed_plastic_8x6"]) {
    const hinges = new Set(byId(id).parts.filter((p) => p.bind?.kind === "open").map((p) => p.bind!.hinge));
    assert.deepEqual([...hinges].sort(), ["left", "right"], id);
  }
  const slides = new Set(byId("shed_metal_8x6").parts.filter((p) => p.bind?.kind === "slide").map((p) => p.bind!.to));
  assert.deepEqual([...slides].sort(), ["left", "right"]);
  // the greenhouse: a door sliding to the front and a roof vent on its own slot that takes a cover
  const gh = byId("greenhouse_lean_to_6x4");
  assert.deepEqual(kinds("greenhouse_lean_to_6x4", "door"), ["slide"]);
  assert.deepEqual(kinds("greenhouse_lean_to_6x4", "vent"), ["open"]);
  assert.ok(gh.slots!.find((s) => s.id === "vent")!.domains!.includes("cover"));
  // the air conditioner glows while its climate entity heats or cools, not while it is off
  const office = byId("garden_office_3x2_5");
  assert.ok(office.slots!.find((s) => s.id === "climate")!.domains!.includes("climate"));
  assert.deepEqual(kinds("garden_office_3x2_5", "climate"), ["glow"]);
  assert.equal(bindValue("glow", st("climate.office", "heat")), 1);
  assert.equal(bindValue("glow", st("climate.office", "off")), 0);
  // furniture and play kit have nothing live
  for (const id of ["rattan_corner_sofa_set", "patio_set_round_6", "climbing_frame_swings_slide", "football_goal_6x4", "basketball_hoop_portable", "swingball", "bird_table"])
    assert.ok(!byId(id).parts.some((p) => p.bind) && !byId(id).slots, id);
});

test("the nest box links a camera and hangs on a wall", () => {
  const box = byId("nest_box_camera");
  assert.equal(box.mount, "wall");
  setPacks([pack]);
  try {
    assert.ok(isCameraItem(`pack:${meta.id}:nest_box_camera`));
    assert.ok(!isCameraItem(`pack:${meta.id}:bird_table`));
  } finally {
    setPacks([]);
  }
  // only a look of its own: it is no camera model for the placed cameras
  assert.ok(!(box.tags ?? []).includes("security camera"));
});
