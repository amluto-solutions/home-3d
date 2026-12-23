// The furniture round of #629 (tools/gen_living26.py): fire surrounds, curtains, printers, laptops, filing cabinets,
// electric showers, storage and portable heaters, a humidifier, radiator covers, vented-system tanks, oil and
// LPG tanks, small sensors, blanket boxes and mobility aids. Every new item loads through the pack loader, draws whole and
// mirrored, stays inside its size, its slots match its live parts, and it links to the entities its kind needs.

import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { isSensorItem, mainLinkAccepts } from "./furniture-links.ts";
import { liveGroups } from "./live-parts.ts";
import { bindValue } from "./live-values.ts";
import type { Furniture } from "./model.ts";
import { PACKS_DIR } from "./pack-source.ts";
import { packItem, packMotion, setPacks, type FurniturePack, type PackItem } from "./packs.ts";
import type { HassEntity, HomeAssistant } from "./types.ts";
import { packMotionParts, pushFurniture, pushPackLive } from "./viewer/furniture.ts";
import { GeoBuffer, LineBuffer } from "./viewer/geo.ts";

const ROOT = PACKS_DIR;

const NEW: Record<string, string[]> = {
  "amluto.living": ["fire_surround_gas", "fire_surround_electric", "fire_surround_open_grate", "dab_radio", "clock_radio"],
  "amluto.decor": ["curtains_pole_117x137", "curtains_pole_168x183", "curtains_pole_229x229", "curtains_track_168x183", "curtains_track_229x229", "curtain_motor"],
  "amluto.office": ["printer_inkjet_aio", "printer_laser_aio", "laptop_open", "laptop_closed", "laptop_on_stand", "filing_cabinet_2", "filing_cabinet_3", "filing_cabinet_4"],
  "amluto.kitchen-bath": ["electric_shower_8_5kw", "electric_shower_9_5kw", "electric_shower_10_5kw", "smart_scale", "boiling_water_tap", "boiling_water_tank"],
  "amluto.devices": [
    "storage_heater_1700", "storage_heater_2550", "storage_heater_3400", "fan_heater_2kw", "convector_heater_2kw", "humidifier_nursery",
    "radiator_cover_780", "radiator_cover_1120", "radiator_cover_1520", "cold_water_tank_227", "feed_expansion_tank",
    "oil_tank_bunded_1000", "oil_tank_bunded_1800", "oil_tank_bunded_2500", "lpg_cylinders_47kg_pair",
    "mmwave_presence_sensor", "temperature_humidity_sensor", "smart_button", "co2_monitor",
  ],
  "amluto.bedroom": ["blanket_box", "ottoman_storage_bench"],
  "amluto.household": ["commode_chair", "bed_lever", "bath_lift", "chair_raisers", "careline_alarm"],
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
}

const loaded = new Map<string, Loaded>();
for (const id of Object.keys(NEW)) {
  const folder = join(ROOT, id);
  const files = filesIn(folder).filter((p) => p.endsWith(".json") && !p.endsWith("pack.json"));
  loaded.set(id, { meta: JSON.parse(readFileSync(join(folder, "pack.json"), "utf8")), files, all: files.map((p) => JSON.parse(readFileSync(p, "utf8")) as PackItem) });
}
const packs = [...loaded.values()].map((l) => ({ ...l.meta, bundled: true, items: l.all }) as unknown as FurniturePack);
const entries = Object.entries(NEW).flatMap(([pack, ids]) => ids.map((id) => ({ pack, item: loaded.get(pack)!.all.find((i) => i.id === id)! })));
const item = (id: string) => entries.find((e) => e.item?.id === id)!.item;
const type = (id: string) => `pack:${entries.find((e) => e.item?.id === id)!.pack}:${id}`;

const placed = (it: PackItem, extra: Partial<Furniture> = {}): Furniture => {
  const [w, d, h] = it.size;
  return { id: it.id, type: "pack:x:" + it.id, x: 0, z: 0, rotation: 0, w, d, h, variant: null, entity: null, power: null, ...extra } as unknown as Furniture;
};
const st = (entity_id: string, state: string, attributes: Record<string, unknown> = {}): HassEntity => ({ entity_id, state, attributes, last_changed: "", last_updated: "" }) as unknown as HassEntity;

test("the #629 items are in their packs, in library-section folders, with unique ids and a release note each", () => {
  for (const [pack, ids] of Object.entries(NEW)) {
    const { meta, files, all } = loaded.get(pack)!;
    assert.equal(meta.id, pack);
    assert.equal(meta.licence, "MIT");
    assert.ok(meta.release >= 8 || (pack === "amluto.decor" && meta.release >= 7), pack);
    // later releases push the #629 text out of the note, so only its form is pinned
    assert.ok(meta.release_note && meta.release_note.length <= 200 && meta.release_note.startsWith(`Release ${meta.release}:`), `${pack}: release note`);
    assert.equal(new Set(all.map((i) => i.id)).size, all.length, pack);
    for (const id of ids) {
      const it = all.find((i) => i.id === id);
      assert.ok(it, `${pack}/${id}`);
      const file = files.find((p) => p.endsWith(`${id}.json`))!;
      assert.equal(file.split(/[\\/]/).at(-2), it.group, `${id} sits in the folder of its section`);
      assert.ok(!/neonplan|mastershort/i.test(JSON.stringify(it)), id);
    }
  }
});

test("true UK sizes and realistic watts", () => {
  // electric showers draw their rating; storage heaters 1.7, 2.55 and 3.4 kW at 0.7, 0.9 and 1.1 m wide
  assert.equal(item("electric_shower_9_5kw").watts, 9500);
  assert.equal(item("electric_shower_8_5kw").watts, 8500);
  assert.equal(item("electric_shower_10_5kw").watts, 10500);
  for (const [w, width] of [[1700, 0.7], [2550, 0.9], [3400, 1.1]] as const) {
    assert.equal(item(`storage_heater_${w}`).watts, w);
    assert.equal(item(`storage_heater_${w}`).size[0], width);
  }
  for (const id of ["fan_heater_2kw", "convector_heater_2kw"]) assert.equal(item(id).watts, 2000);
  assert.equal(item("boiling_water_tank").watts, 2200);
  // filing cabinets 470 wide, 620 deep; 710, 1020 and 1320 tall
  assert.deepEqual(item("filing_cabinet_4").size, [0.47, 0.62, 1.32]);
  assert.equal(item("filing_cabinet_2").size[2], 0.71);
  // ready-made curtains: the drop is the item's height less its pole or track
  for (const [id, drop] of [["curtains_pole_117x137", 1.37], ["curtains_pole_168x183", 1.83], ["curtains_track_229x229", 2.29]] as const) {
    assert.ok(item(id).size[2] - drop > 0 && item(id).size[2] - drop <= 0.08, id);
  }
  // every heater and shower that draws power is electric
  for (const it of entries.map((e) => e.item)) if (it.watts) assert.equal(it.electric, true, it.id);
});

test("every #629 item loads through the pack loader, draws whole and mirrored and stays inside its size", () => {
  setPacks(packs);
  try {
    for (const { pack, item: it } of entries) {
      assert.ok(packItem(`pack:${pack}:${it.id}`), it.id);
      assert.ok(it.parts.length >= 1 && it.parts.length <= 60, it.id);
      for (const p of it.parts) {
        const e = 1e-3;
        assert.ok(Math.abs(p.x) + p.w / 2 <= 0.5 + e && Math.abs(p.z) + p.d / 2 <= 0.5 + e && p.y + p.h <= 1 + e, `${it.id}: a ${p.shape} sticks out`);
      }
      for (const mirror of [false, true]) {
        for (const still of [true, false]) {
          const buf = new GeoBuffer();
          pushFurniture(buf, new LineBuffer(), new GeoBuffer(), placed(it, { mirror }), 0, still);
          assert.ok(buf.p.length >= 27, `${it.id}: nothing drawn`);
          assert.ok(buf.p.every((v) => Number.isFinite(v)), `${it.id}: a corner is not a number`);
        }
      }
    }
  } finally {
    setPacks([]);
  }
});

test("the slots match the live parts, and every live group builds its own model", () => {
  setPacks(packs);
  try {
    for (const { item: it } of entries) {
      const slots = (it.slots ?? []).map((s) => s.id);
      const bound = new Set(it.parts.flatMap((p) => (p.bind ? [p.bind.slot] : [])));
      assert.deepEqual([...bound].sort(), [...slots].sort(), it.id);
      for (const mirror of [false, true]) {
        for (const key of liveGroups(it.parts).keys()) assert.ok(pushPackLive(new GeoBuffer(), new LineBuffer(), it, placed(it, { mirror }), key, 0), `${it.id}: ${key}`);
      }
    }
    const kinds = (id: string) => new Set(item(id).parts.flatMap((p) => (p.bind ? [p.bind.kind] : [])));
    // flames waver; drawers slide; lids lift; tanks fill
    for (const id of ["fire_surround_gas", "fire_surround_electric", "fire_surround_open_grate"]) {
      assert.ok(item(id).parts.some((p) => p.bind?.kind === "glow" && p.bind.flicker), id);
      assert.ok(item(id).slots![0].domains!.includes(id === "fire_surround_open_grate" ? "input_boolean" : "climate"), id);
    }
    assert.deepEqual([...kinds("filing_cabinet_4")], ["slide"]);
    assert.equal(item("filing_cabinet_4").slots!.length, 4);
    assert.deepEqual([...kinds("blanket_box")], ["open"]);
    for (const id of ["cold_water_tank_227", "feed_expansion_tank", "oil_tank_bunded_1800", "lpg_cylinders_47kg_pair"]) assert.ok(kinds(id).has("level"), id);
    assert.deepEqual(item("printer_inkjet_aio").slots!.map((s) => s.id), ["status", "ink_black", "ink_cyan", "ink_magenta", "ink_yellow"]);
    assert.ok(item("humidifier_nursery").slots!.find((s) => s.id === "running")!.domains!.includes("humidifier"));
  } finally {
    setPacks([]);
  }
});

test("the motorised curtains draw back with their cover: only the folds move, gathering at the ends of the track", () => {
  setPacks(packs);
  try {
    assert.equal(packMotion(type("curtain_motor")), "curtain");
    const it = item("curtain_motor");
    const folds = it.parts.filter((p) => p.color === "fabric");
    assert.ok(folds.length >= 20);
    assert.ok(folds.every((p) => !p.bind));
    const open = packMotionParts(it, "curtain", 1);
    assert.equal(open.length, folds.length);
    // open, the folds bunch at the ends of the track: each fold's middle stays on it
    for (const p of open) assert.ok(Math.abs(p.x) <= 0.5 && Math.abs(p.x) >= 0.4, "an open fold is gathered at an end of the track");
    // drawn closed: the folds cover the window from end to end
    const xs = folds.map((p) => p.x);
    assert.ok(Math.min(...xs) < -0.45 && Math.max(...xs) > 0.45);
    // its main link is the curtain motor's cover
    assert.ok(mainLinkAccepts({ states: {} } as unknown as HomeAssistant, type("curtain_motor"), "cover.living_curtains"));
    // the static curtains have no motor
    assert.equal(packMotion(type("curtains_pole_168x183")), null);
  } finally {
    setPacks([]);
  }
});

test("sensors link their sensors, a storage heater its thermostat, and a climate in heat lights the fire", () => {
  setPacks(packs);
  try {
    const hass = { states: {} } as unknown as HomeAssistant;
    for (const id of ["mmwave_presence_sensor", "temperature_humidity_sensor", "smart_button", "co2_monitor"]) {
      assert.ok(isSensorItem(type(id)), id);
      assert.ok(mainLinkAccepts(hass, type(id), "sensor.living_room"), id);
    }
    assert.ok(mainLinkAccepts(hass, type("storage_heater_3400"), "climate.storage_heater"));
    assert.equal(bindValue("glow", st("climate.fire", "heat")), 1);
    assert.equal(bindValue("glow", st("climate.fire", "off")), 0);
    assert.equal(bindValue("level", st("sensor.oil_level", "40", { unit_of_measurement: "%" })), 0.4);
    assert.equal(bindValue("glow", st("humidifier.nursery", "on")), 1);
  } finally {
    setPacks([]);
  }
});
