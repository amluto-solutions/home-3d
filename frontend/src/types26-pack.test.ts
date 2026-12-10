// The furniture round's new types (#631) in amluto.kitchen-bath and amluto.devices (tools/gen_types26.py): every new
// item loads through the pack loader, draws whole and mirrored, stays inside its size, sits in its section's folder,
// has true UK sizes and realistic watts, and its slots match its live parts (fridge doors and lights, oven doors and
// light, hob, dishwasher and washer doors with a running light, boiler burners, the back boiler's fire).

import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { liveGroups } from "./live-parts.ts";
import { bindValue } from "./live-values.ts";
import type { Furniture } from "./model.ts";
import { packItem, setPacks, type FurniturePack, type PackItem } from "./packs.ts";
import type { HassEntity } from "./types.ts";
import { KINDS } from "./vocabulary.ts";
import { pushFurniture, pushPackLive } from "./viewer/furniture.ts";
import { GeoBuffer, LineBuffer } from "./viewer/geo.ts";

const BUNDLED = fileURLToPath(new URL("../../custom_components/home_3d/bundled_packs", import.meta.url));

const NEW: Record<string, string[]> = {
  "amluto.kitchen-bath": [
    "toilet_close_coupled", "toilet_compact", "toilet_back_to_wall_500", "toilet_back_to_wall_600", "toilet_wall_hung",
    "toilet_high_level", "bidet", "bidet_wall_hung", "bath_panel_1500", "bath_panel_1600", "bath_panel_1700",
    "shower_bath_p_left", "shower_bath_p_right", "shower_bath_l_left", "shower_bath_l_right", "bath_freestanding_1700",
    "bath_roll_top_1700", "bath_corner_1200", "bath_corner_1350",
    "fridge_freezer_55_50_50", "fridge_freezer_55_70_30", "fridge_freezer_60_50_50", "fridge_freezer_60_70_30",
    "fridge_freezer_60_70_30_steel", "fridge_freezer_integrated_70_30", "larder_fridge_tall", "freezer_tall",
    "cooker_50_electric", "cooker_55_gas", "cooker_60_electric", "cooker_60_gas", "cooker_50_gas_eye_level_grill",
    "dishwasher_slimline_45", "dishwasher_slimline_45_integrated", "dishwasher_tabletop", "washer_dryer",
    "tumble_dryer_heat_pump",
  ],
  "amluto.devices": ["system_boiler", "heat_only_boiler", "back_boiler_gas_fire"],
};

function filesIn(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? filesIn(path) : [path];
  });
}

interface Loaded {
  meta: { id: string; licence: string; release: number; release_note?: string };
  files: string[];
  all: PackItem[];
  pack: FurniturePack;
}

const packs: Record<string, Loaded> = Object.fromEntries(
  Object.keys(NEW).map((id) => {
    const folder = join(BUNDLED, id);
    const meta = JSON.parse(readFileSync(join(folder, "pack.json"), "utf8"));
    const files = filesIn(folder).filter((p) => p.endsWith(".json") && !p.endsWith("pack.json"));
    const all = files.map((p) => JSON.parse(readFileSync(p, "utf8")) as PackItem);
    return [id, { meta, files, all, pack: { ...meta, bundled: true, items: all } as unknown as FurniturePack }];
  }),
);

const item = (id: string): PackItem => {
  for (const [pid, ids] of Object.entries(NEW)) if (ids.includes(id)) return packs[pid].all.find((i) => i.id === id)!;
  throw new Error(id);
};
const every = (): [string, PackItem][] => Object.entries(NEW).flatMap(([pid, ids]) => ids.map((id) => [pid, item(id)] as [string, PackItem]));

const placed = (pid: string, it: PackItem, extra: Partial<Furniture> = {}): Furniture => {
  const [w, d, h] = it.size;
  return { id: it.id, type: `pack:${pid}:${it.id}`, x: 0, z: 0, rotation: 0, w, d, h, variant: null, entity: null, power: null, ...extra } as unknown as Furniture;
};

const st = (entity_id: string, state: string): HassEntity => ({ entity_id, state, attributes: {}, last_changed: "", last_updated: "" }) as unknown as HassEntity;

test("the new types are in their packs (MIT, release bumped, a short note), in library-section folders, with unique ids", () => {
  for (const [pid, ids] of Object.entries(NEW)) {
    const { meta, files, all } = packs[pid];
    assert.equal(meta.id, pid);
    assert.equal(meta.licence, "MIT");
    assert.ok(meta.release >= 8, pid);
    assert.ok((meta.release_note ?? "").length > 0 && (meta.release_note ?? "").length <= 200, `${pid}: release note`);
    assert.equal(new Set(all.map((i) => i.id)).size, all.length, `${pid}: ids unique`);
    for (const id of ids) {
      const it = all.find((i) => i.id === id);
      assert.ok(it, id);
      assert.ok((KINDS as readonly string[]).includes(it.group!), `${id}: ${it.group} is a library section`);
      const file = files.find((p) => p.endsWith(`${id}.json`))!;
      assert.equal(file.split(/[\\/]/).at(-2), it.group, `${id} sits in the folder of its section`);
    }
  }
  // the sections: sanitaryware in bath, appliances in appliance, boilers in heating
  for (const id of NEW["amluto.kitchen-bath"]) assert.equal(item(id).group, /^(toilet|bidet|bath|shower_bath)/.test(id) ? "bath" : "appliance", id);
  for (const id of NEW["amluto.devices"]) assert.equal(item(id).group, "heating", id);
});

test("true UK sizes", () => {
  const size = (id: string) => item(id).size;
  // a close-coupled WC projects about 650 mm, a compact one 600; a back-to-wall unit is 500 or 600 wide
  assert.ok(Math.abs(size("toilet_close_coupled")[1] - 0.66) < 0.02);
  assert.ok(size("toilet_compact")[1] <= 0.6);
  assert.deepEqual([size("toilet_back_to_wall_500")[0], size("toilet_back_to_wall_600")[0]], [0.5, 0.6]);
  // baths 1500/1600/1700 x 700 with a 550 mm rim; shower baths 1700 x 850; corner baths square
  for (const mm of [1500, 1600, 1700]) assert.deepEqual(size(`bath_panel_${mm}`).slice(0, 2), [mm / 1000, 0.7]);
  for (const id of ["shower_bath_p_left", "shower_bath_l_right"]) assert.deepEqual(size(id).slice(0, 2), [1.7, 0.85]);
  for (const mm of [1200, 1350]) assert.deepEqual(size(`bath_corner_${mm}`).slice(0, 2), [mm / 1000, mm / 1000]);
  // tall fridge freezers 55 and 60 cm wide, 1.75 to 1.9 m high; freestanding cookers 50/55/60 x 60 x 90
  for (const id of ["fridge_freezer_55_50_50", "fridge_freezer_55_70_30"]) assert.equal(size(id)[0], 0.55);
  for (const id of ["fridge_freezer_60_50_50", "fridge_freezer_60_70_30", "larder_fridge_tall", "freezer_tall"]) assert.equal(size(id)[0], 0.6);
  for (const id of NEW["amluto.kitchen-bath"].filter((i) => i.startsWith("fridge_freezer_") && !i.includes("integrated"))) assert.ok(size(id)[2] >= 1.75 && size(id)[2] <= 1.9, id);
  assert.deepEqual(size("cooker_50_electric"), [0.5, 0.6, 0.9]);
  assert.deepEqual(size("cooker_55_gas"), [0.55, 0.6, 0.9]);
  assert.deepEqual(size("cooker_60_gas"), [0.6, 0.6, 0.9]);
  // slimline dishwashers are 45 cm wide; washer-dryers 60 x 60 x 85
  assert.equal(size("dishwasher_slimline_45")[0], 0.45);
  assert.equal(size("dishwasher_slimline_45_integrated")[0], 0.45);
  assert.deepEqual(size("washer_dryer"), [0.6, 0.6, 0.85]);
});

test("appliances are electric with realistic watts; boilers are heaters on the wall", () => {
  const watts = (id: string) => (item(id) as unknown as { watts?: number }).watts ?? 0;
  for (const [, it] of every()) {
    if (it.group === "bath") {
      assert.ok(!it.electric, `${it.id}: sanitaryware is not electric`);
      continue;
    }
    assert.equal(it.electric, true, it.id);
    assert.ok(watts(it.id) > 0, `${it.id}: watts`);
  }
  for (const id of ["fridge_freezer_60_70_30", "larder_fridge_tall", "freezer_tall"]) assert.ok(watts(id) >= 60 && watts(id) <= 200, id);
  assert.ok(watts("cooker_60_electric") >= 2000 && watts("cooker_60_electric") <= 12000);
  assert.ok(watts("cooker_60_gas") <= 300, "a gas cooker only draws for its ignition, light and fan");
  assert.ok(watts("dishwasher_slimline_45") >= 1500 && watts("dishwasher_slimline_45") <= 2400);
  assert.ok(watts("washer_dryer") >= 1500 && watts("washer_dryer") <= 2600);
  assert.ok(watts("tumble_dryer_heat_pump") < watts("washer_dryer"), "a heat pump dryer draws less");
  for (const id of ["system_boiler", "heat_only_boiler"]) {
    assert.equal(item(id).mount, "wall", id);
    assert.ok(item(id).tags!.includes("boiler"), `${id}: tagged boiler, so it links a heater`);
    assert.ok(watts(id) <= 200, id);
  }
});

test("every new item loads through the pack loader, draws whole and mirrored and stays inside its size", () => {
  setPacks(Object.values(packs).map((p) => p.pack));
  try {
    for (const [pid, it] of every()) {
      assert.ok(packItem(`pack:${pid}:${it.id}`), it.id);
      assert.ok(it.parts.length >= 1 && it.parts.length <= 60, `${it.id}: ${it.parts.length} parts`);
      for (const p of it.parts) {
        const e = 1e-3;
        assert.ok(Math.abs(p.x) + p.w / 2 <= 0.5 + e && Math.abs(p.z) + p.d / 2 <= 0.5 + e && p.y + p.h <= 1 + e, `${it.id}: a ${p.shape} sticks out`);
      }
      for (const mirror of [false, true]) {
        for (const still of [true, false]) {
          const buf = new GeoBuffer();
          pushFurniture(buf, new LineBuffer(), new GeoBuffer(), placed(pid, it, { mirror }), 0, still);
          assert.ok(buf.p.length >= 27, `${it.id}: nothing drawn`);
          assert.ok(buf.p.every((v) => Number.isFinite(v)), `${it.id}: a corner is not a number`);
        }
      }
    }
  } finally {
    setPacks([]);
  }
});

test("the slots match the live parts, every live group builds its own model, and the live parts do what the item is", () => {
  setPacks(Object.values(packs).map((p) => p.pack));
  try {
    for (const [pid, it] of every()) {
      const slots = (it.slots ?? []).map((s) => s.id);
      const bound = new Set(it.parts.flatMap((p) => (p.bind ? [p.bind.slot] : [])));
      assert.deepEqual([...bound].sort(), [...slots].sort(), it.id);
      for (const mirror of [false, true]) {
        for (const key of liveGroups(it.parts).keys()) assert.ok(pushPackLive(new GeoBuffer(), new LineBuffer(), it, placed(pid, it, { mirror }), key, 0), `${it.id}: ${key}`);
      }
    }
    const binds = (id: string) => item(id).parts.flatMap((p) => (p.bind ? [`${p.bind.slot}:${p.bind.kind}`] : []));
    // fridge freezers: both doors open, the fridge's light comes on with its door
    for (const id of NEW["amluto.kitchen-bath"].filter((i) => i.startsWith("fridge_freezer_"))) {
      const b = new Set(binds(id));
      for (const k of ["fridge_door:open", "freezer_door:open", "fridge_door:glow"]) assert.ok(b.has(k), `${id}: ${k}`);
    }
    for (const id of ["larder_fridge_tall", "freezer_tall"]) assert.deepEqual(new Set(binds(id)), new Set(["door:open", "door:glow"]), id);
    // cookers: two oven doors fold down, the oven light and the hob glow; gas flames flicker
    for (const id of NEW["amluto.kitchen-bath"].filter((i) => i.startsWith("cooker_"))) {
      const b = new Set(binds(id));
      for (const k of ["top_oven_door:open", "main_oven_door:open", "oven:glow", "hob:glow"]) assert.ok(b.has(k), `${id}: ${k}`);
      assert.ok(item(id).parts.filter((p) => p.bind?.kind === "open").every((p) => p.bind!.hinge === "bottom"), `${id}: oven doors fold down`);
      const flicker = item(id).parts.some((p) => p.bind?.slot === "hob" && (p.bind as { flicker?: boolean }).flicker);
      assert.equal(flicker, id.includes("gas"), `${id}: gas flames flicker, electric rings do not`);
    }
    // dishwashers and laundry: a door and a running light; the front loaders' drums turn
    for (const id of ["dishwasher_slimline_45", "dishwasher_slimline_45_integrated", "dishwasher_tabletop", "washer_dryer", "tumble_dryer_heat_pump"]) {
      const b = new Set(binds(id));
      assert.ok(b.has("door:open") && b.has("running:glow"), id);
      if (!id.startsWith("dishwasher")) assert.ok(b.has("running:spin"), `${id}: drum`);
    }
    // boilers: the burner light; the back boiler's fire flickers
    for (const id of ["system_boiler", "heat_only_boiler"]) assert.deepEqual(new Set(binds(id)), new Set(["burner:glow"]), id);
    assert.deepEqual(new Set(binds("back_boiler_gas_fire")), new Set(["fire:glow", "boiler:glow"]));
    assert.ok(item("back_boiler_gas_fire").parts.some((p) => p.bind?.slot === "fire" && (p.bind as { flicker?: boolean }).flicker));
  } finally {
    setPacks([]);
  }
});

test("a fridge light is on while its door contact is open; an oven light while its switch or power reading is on", () => {
  assert.equal(bindValue("glow", st("binary_sensor.fridge_door", "on")), 1);
  assert.equal(bindValue("glow", st("binary_sensor.fridge_door", "off")), 0);
  assert.equal(bindValue("glow", st("switch.oven", "on")), 1);
  assert.equal(bindValue("open", st("binary_sensor.oven_door", "on")), 1);
});
