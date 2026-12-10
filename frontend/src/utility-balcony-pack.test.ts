// The utility, building-services and balcony items of #604 (amluto.devices, amluto.household, amluto.outdoor): every new
// item loads through the pack loader and draws, whole and mirrored, inside its size; its slots match its live parts; and
// the signature shapes are there (MVHR with four duct spigots, a softener with a brine tank, a manifold with one flow
// meter and one actuator per loop).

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

const ROOT = fileURLToPath(new URL("../../custom_components/home_3d/bundled_packs", import.meta.url));

const NEW: Record<string, string[]> = {
  "amluto.devices": [
    "mvhr_unit_loft", "mvhr_unit_wall", "water_softener_twin_tank", "water_softener_salt_block", "water_filter_whole_house", "stopcock_brass",
    "smart_water_valve", "leak_sensor_puck", "ufh_manifold_6", "ufh_manifold_10", "expansion_vessel_heating_24", "expansion_vessel_potable_18",
    "hot_water_cylinder_unvented_150", "hot_water_cylinder_unvented_210", "hot_water_cylinder_unvented_300", "buffer_tank", "consumer_unit_metal_12",
    "distribution_board_garage_4", "smart_meter_electricity", "smart_meter_ihd", "gas_meter_box",
  ],
  "amluto.household": ["drying_rack_wall_concertina_70", "drying_rack_ceiling_pulley_180"],
  "amluto.outdoor": [
    "bistro_set_folding_metal_round", "bistro_set_folding_acacia_square", "bistro_set_folded_flat", "balcony_rail_table_60", "balcony_rail_table_90",
    "balcony_rail_planter_60", "balcony_rail_planter_100", "balcony_screen_hdpe_300", "balcony_screen_reed_300", "balcony_storage_box_90",
    "balcony_storage_box_120", "balcony_solar_mini_stand_200", "balcony_solar_mini_rail_200", "artificial_grass_tile_100", "artificial_grass_tile_50",
    "balcony_string_lights_warm_5m", "balcony_festoon_lights_5m", "parasol_compact_round_200", "parasol_compact_square_180",
  ],
};

function filesIn(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? filesIn(path) : [path];
  });
}

function load(id: string): FurniturePack {
  const folder = join(ROOT, id);
  const meta = JSON.parse(readFileSync(join(folder, "pack.json"), "utf8"));
  const items = filesIn(folder)
    .filter((p) => p.endsWith(".json") && !p.endsWith("pack.json"))
    .map((p) => JSON.parse(readFileSync(p, "utf8")) as PackItem);
  return { ...meta, bundled: true, items } as unknown as FurniturePack;
}

const packs = Object.keys(NEW).map(load);
const allIds = packs.flatMap((p) => p.items.map((i) => i.id));
const mine: { pack: FurniturePack; item: PackItem }[] = Object.entries(NEW).flatMap(([id, ids]) => {
  const pack = packs.find((p) => (p as unknown as { id: string }).id === id)!;
  const items = pack.items as unknown as PackItem[];
  return ids.map((iid) => ({ pack, item: items.find((i) => i.id === iid)! }));
});
const type = (pack: FurniturePack, item: PackItem) => `pack:${(pack as unknown as { id: string }).id}:${item.id}`;

const placed = (pack: FurniturePack, item: PackItem, extra: Partial<Furniture> = {}): Furniture => {
  const [w, d, h] = item.size;
  return { id: "x", type: type(pack, item), x: 0, z: 0, rotation: 0, w, d, h, variant: null, entity: null, power: null, ...extra } as unknown as Furniture;
};

function drawn(f: Furniture): GeoBuffer {
  const buf = new GeoBuffer();
  pushFurniture(buf, new LineBuffer(), new GeoBuffer(), f, 0, true);
  return buf;
}

const byId = (id: string) => mine.find((m) => m.item.id === id)!.item;

test("every new item exists once, in the pack of its kind, with true sizes and more than one part", () => {
  assert.equal(mine.length, 21 + 2 + 19);
  for (const { item } of mine) {
    assert.ok(item, "item missing");
    assert.equal(allIds.filter((i) => i === item.id).length, 1, `${item.id}: duplicated`);
    assert.ok(item.parts.length >= 2 && item.parts.length <= 60, item.id);
    assert.ok(item.size.every((v) => v >= 0.01 && v <= 10), item.id);
  }
  // true UK sizes of the things people know by size
  assert.deepEqual(byId("artificial_grass_tile_100").size.slice(0, 2), [1, 1]);
  assert.deepEqual(byId("artificial_grass_tile_50").size.slice(0, 2), [0.5, 0.5]);
  assert.equal(byId("stopcock_brass").size[0] >= 0.1, true);
  for (const [id, h] of [["hot_water_cylinder_unvented_150", 1.2], ["hot_water_cylinder_unvented_210", 1.45], ["hot_water_cylinder_unvented_300", 1.8]] as const) assert.equal(byId(id).size[2], h);
});

test("every new item loads through the pack loader and draws, whole and mirrored", () => {
  setPacks(packs);
  try {
    for (const { pack, item } of mine) {
      assert.ok(packItem(type(pack, item)), item.id);
      for (const mirror of [false, true]) {
        const buf = drawn(placed(pack, item, { mirror }));
        assert.ok(buf.p.length >= 27, `${item.id}: nothing drawn`);
        assert.ok(buf.p.every((v) => Number.isFinite(v)), `${item.id}: a corner is not a number`);
      }
    }
  } finally {
    setPacks([]);
  }
});

test("every part stays inside the item's size, whole and mirrored", () => {
  setPacks(packs);
  try {
    for (const { pack, item } of mine) {
      const [w, d, h] = item.size;
      const eps = 0.002;
      for (const mirror of [false, true]) {
        const buf = drawn(placed(pack, item, { mirror }));
        // vertices are x, y, z triples; y runs up from the floor (a wall item sits at its mount height, so only the span counts)
        let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, z0 = Infinity, z1 = -Infinity;
        for (let i = 0; i < buf.p.length; i += 3) {
          x0 = Math.min(x0, buf.p[i]); x1 = Math.max(x1, buf.p[i]);
          y0 = Math.min(y0, buf.p[i + 1]); y1 = Math.max(y1, buf.p[i + 1]);
          z0 = Math.min(z0, buf.p[i + 2]); z1 = Math.max(z1, buf.p[i + 2]);
        }
        assert.ok(x1 - x0 <= w + eps, `${item.id}: ${x1 - x0} wide, size ${w}`);
        assert.ok(y1 - y0 <= h + eps, `${item.id}: ${y1 - y0} high, size ${h}`);
        assert.ok(z1 - z0 <= d + eps, `${item.id}: ${z1 - z0} deep, size ${d}`);
      }
      // and in the recipe: every part's box lies in the unit box
      for (const p of item.parts) {
        assert.ok(Math.abs(p.x) + p.w / 2 <= 0.5 + 0.004 && Math.abs(p.z) + p.d / 2 <= 0.5 + 0.004, `${item.id}: a part leaves the box sideways`);
        assert.ok(p.y >= 0 && p.y + p.h <= 1.004, `${item.id}: a part leaves the box in height`);
      }
    }
  } finally {
    setPacks([]);
  }
});

test("slots match the live parts: every bound part names a slot, every slot has a part, and every live group draws", () => {
  setPacks(packs);
  try {
    let live = 0;
    for (const { pack, item } of mine) {
      const bound = item.parts.filter((p) => p.bind);
      const slotIds = new Set((item.slots ?? []).map((s) => s.id));
      assert.equal(slotIds.size, (item.slots ?? []).length, `${item.id}: duplicate slot ids`);
      assert.ok(slotIds.size <= 8, item.id);
      for (const p of bound) assert.ok(slotIds.has(p.bind!.slot), `${item.id}: part bound to unknown slot ${p.bind!.slot}`);
      for (const id of slotIds) assert.ok(bound.some((p) => p.bind!.slot === id), `${item.id}: slot ${id} has no live part`);
      if (!bound.length) continue;
      live++;
      assert.ok(item.electric || !item.slots?.some((s) => s.kind === "glow"), item.id);
      const f = placed(pack, item);
      for (const mirror of [false, true]) {
        for (const key of liveGroups(item.parts).keys()) {
          const made = pushPackLive(new GeoBuffer(), new LineBuffer(), item, { ...f, mirror }, key, 0);
          assert.ok(made, `${item.id}: ${key}`);
        }
      }
    }
    assert.ok(live >= 14, `live items: ${live}`);
  } finally {
    setPacks([]);
  }
});

test("the MVHR units have four duct spigots, a fan wheel that spins and a filter alert", () => {
  for (const id of ["mvhr_unit_loft", "mvhr_unit_wall"]) {
    const item = byId(id);
    const tall = item.parts.filter((p) => p.shape === "cyl" && p.d !== undefined && !p.axis && p.color === "#b9c0c6");
    assert.equal(tall.length, 4, `${id}: duct spigots`);
    assert.deepEqual(item.slots!.map((s) => s.id).filter((s) => s === "fan" || s === "filter").sort(), ["fan", "filter"]);
    assert.ok(item.parts.some((p) => p.bind?.kind === "spin" && p.bind.slot === "fan"), `${id}: fan wheel`);
    assert.ok(item.parts.some((p) => p.bind?.kind === "blink" && p.bind.slot === "filter"), `${id}: filter lamp`);
    assert.equal(item.family, "mvhr");
  }
});

test("the water softener has a resin tank and a brine tank with an opening lid; the valve shows its state", () => {
  const soft = byId("water_softener_twin_tank");
  assert.ok(soft.parts.some((p) => p.shape === "lathe"), "resin tank");
  assert.ok(soft.parts.some((p) => p.bind?.slot === "lid" && p.bind.kind === "open" && p.bind.hinge === "back"), "brine lid");
  assert.equal(soft.family, "water_softener");
  assert.equal(byId("water_softener_salt_block").family, "water_softener");
  const valve = byId("smart_water_valve");
  assert.ok(valve.parts.some((p) => p.bind?.slot === "valve" && p.bind.kind === "open"), "valve position flag");
  assert.ok(valve.slots!.find((s) => s.id === "valve")!.domains!.includes("valve"));
  const puck = byId("leak_sensor_puck");
  assert.equal(puck.family, "sensor");
  assert.ok(puck.tags!.includes("leak sensor"));
});

test("an underfloor heating manifold has one flow meter and one actuator for every loop, and a pump lamp", () => {
  for (const loops of [6, 10]) {
    const item = byId(`ufh_manifold_${loops}`);
    const meters = item.parts.filter((p) => p.shape === "cyl" && p.color === "glass");
    const actuators = item.parts.filter((p) => p.shape === "cyl" && p.color === "#f1f2ee" && !p.axis);
    assert.equal(meters.length, loops, `${loops} flow meters`);
    assert.equal(actuators.length, loops, `${loops} actuators`);
    assert.ok(item.parts.some((p) => p.bind?.slot === "pump" && p.bind.kind === "glow"));
    assert.equal(item.family, "ufh_manifold");
  }
  assert.ok(byId("ufh_manifold_10").size[0] > byId("ufh_manifold_6").size[0]);
});

test("building-services items link where they should: cylinders and the buffer tank as heaters, meters, sensors and the consumer unit", () => {
  for (const id of ["hot_water_cylinder_unvented_150", "hot_water_cylinder_unvented_210", "hot_water_cylinder_unvented_300"]) {
    assert.ok(/^hot_water_cylinder/.test(id) && byId(id).electric, id);
    assert.equal(byId(id).family, "hot_water_cylinder");
  }
  assert.equal(byId("buffer_tank").id, "buffer_tank");
  assert.equal(byId("consumer_unit_metal_12").family, "consumer_unit");
  assert.equal(byId("smart_meter_electricity").family, "meter");
  assert.ok(byId("gas_meter_box").tags!.includes("gas meter"));
  assert.ok(byId("gas_meter_box").parts.some((p) => p.bind?.slot === "door"));
  assert.ok(byId("balcony_solar_mini_stand_200").electric && byId("balcony_solar_mini_stand_200").family === "solar_panel");
  assert.ok(byId("balcony_solar_mini_rail_200").electric && byId("balcony_solar_mini_rail_200").mount === "wall");
});

test("the balcony string lights glow with one light slot, and the storage boxes open", () => {
  for (const id of ["balcony_string_lights_warm_5m", "balcony_festoon_lights_5m"]) {
    const item = byId(id);
    assert.ok(item.electric);
    assert.deepEqual(item.slots!.map((s) => [s.id, s.kind]), [["lights", "glow"]]);
    assert.ok(item.parts.filter((p) => p.bind?.kind === "glow").length >= 10, id);
    assert.equal(item.size[0], 5);
  }
  for (const id of ["balcony_storage_box_90", "balcony_storage_box_120"]) {
    assert.ok(byId(id).parts.some((p) => p.bind?.slot === "lid" && p.bind.hinge === "back"), id);
  }
});

test("balcony items are meant for balconies", () => {
  for (const { item } of mine.filter((m) => m.item.id.startsWith("balcony_") || /bistro|parasol_compact|grass_tile/.test(m.item.id))) {
    assert.ok(item.room?.includes("balcony"), `${item.id}: room balcony`);
  }
});
