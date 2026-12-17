// The packs that ship with Home 3D (custom_components/home_3d/bundled_packs): every item shows in the library under
// the category its folder names. The backend reads the same folders (packs.py load_bundled).

import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { buildIndex, cardsOf, filterEntries, KINDS } from "./library-index.ts";
import { packName, type FurniturePack, type PackItem } from "./packs.ts";

const BUNDLED = fileURLToPath(new URL("../../custom_components/home_3d/bundled_packs", import.meta.url));

function filesIn(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? filesIn(path) : [path];
  });
}

/** A bundled pack as the backend sends it, with the category folder of each item. */
function readPack(folder: string): { pack: Omit<FurniturePack, "items"> & { items: PackItem[] }; folders: Map<string, string> } {
  const meta = JSON.parse(readFileSync(join(folder, "pack.json"), "utf8"));
  const folders = new Map<string, string>();
  const items: PackItem[] = [];
  for (const path of filesIn(folder)) {
    const rel = relative(folder, path).split(sep);
    if (rel.length < 2 || !path.endsWith(".json")) continue;
    const item = JSON.parse(readFileSync(path, "utf8")) as PackItem;
    items.push(item);
    folders.set(item.id, rel[0]);
  }
  return { pack: { ...meta, bundled: true, items }, folders };
}

const packs = readdirSync(BUNDLED)
  .map((name) => join(BUNDLED, name))
  .filter((dir) => statSync(dir).isDirectory())
  .map(readPack);

test("the core pack is split into themed packs (#111): none is left, each ships MIT with items", () => {
  assert.equal(packs.find((p) => p.pack.id === "amluto.core"), undefined);
  for (const id of ["living", "bedroom", "kitchen-bath", "office", "it", "decor", "outdoor", "household"]) {
    const found = packs.find((p) => p.pack.id === `amluto.${id}`);
    assert.ok(found, `bundled_packs/amluto.${id}`);
    assert.equal(found.pack.licence, "MIT");
    assert.ok(found.pack.items.length >= 5, id);
  }
});

test("every bundled item shows in the library under the category its folder names", () => {
  for (const { pack, folders } of packs) {
    const entries = buildIndex({ packs: [pack], basics: [], language: "en", basicName: (t) => t, basicNameEn: (t) => t, kindName: (k) => k, size: () => [1, 1, 1] });
    for (const item of pack.items) {
      const folder = folders.get(item.id)!;
      assert.ok((KINDS as readonly string[]).includes(folder), `${pack.id}/${folder}: a category folder is named after a library section`);
      const entry = entries.find((e) => e.type === `pack:${pack.id}:${item.id}`);
      assert.ok(entry, `${pack.id}/${item.id} is in the library`);
      assert.equal(entry.kind, folder, `${pack.id}/${item.id} shows under "${folder}"`);
      assert.equal(entry.label, item.name.en);
      assert.ok(cardsOf(entries, entry.kind).some((c) => c.entries.includes(entry)), `${item.id} has a card in its section`);
    }
  }
});

test("the bundled packs show off every part shape: at least one item draws with each", () => {
  const used = new Set(packs.flatMap((p) => p.pack.items).flatMap((item) => item.parts.map((part) => part.shape)));
  for (const shape of ["box", "cyl", "loft", "sphere", "lathe", "rbox"]) assert.ok(used.has(shape as never), `no bundled item uses a ${shape}`);
});

test("every bundled lamp is linked as a light and has parts that glow with it", () => {
  for (const { pack, folders } of packs) {
    for (const item of pack.items) {
      if (folders.get(item.id) !== "lamp") continue;
      assert.ok(item.light, `${pack.id}/${item.id} says how it lights the room`);
      assert.ok(item.parts.some((p) => p.glow), `${pack.id}/${item.id} has glowing parts`);
    }
  }
});

test("amluto.devices has an item for every part of the energy flow, and each is electric (#22)", async () => {
  const { energyRole, setPacks, packType } = await import("./packs.ts");
  const core = packs.find((p) => p.pack.id === "amluto.devices")!;
  setPacks([core.pack]);
  const roles = new Map<string, string[]>();
  for (const item of core.pack.items) {
    const role = energyRole(packType(core.pack.id, item.id));
    if (!role) continue;
    assert.ok(item.electric, `${item.id} links a power sensor`);
    roles.set(role, [...(roles.get(role) ?? []), item.id]);
  }
  for (const role of ["meter", "inverter", "home_battery", "wallbox", "solar"]) assert.ok(roles.get(role)?.length, `no devices item is a ${role}`);
  setPacks([]);
});

test("amluto.ikea-uk ships with Home 3D: every item has its IKEA name, and both names find it (#30)", () => {
  const ikea = packs.find((p) => p.pack.id === "amluto.ikea-uk");
  assert.ok(ikea, "bundled_packs/amluto.ikea-uk");
  assert.equal(ikea.pack.licence, "MIT");
  const entries = buildIndex({ packs: [ikea.pack], basics: [], language: "en", basicName: (t) => t, basicNameEn: (t) => t, kindName: (k) => k, size: () => [1, 1, 1] });
  const find = (query: string) => filterEntries(entries, { query, room: null, electric: false, light: false, outdoor: false }).map((e) => e.type);
  for (const item of ikea.pack.items) {
    assert.ok(item.ikea, `${item.id} carries its IKEA product name`);
    assert.notEqual(item.name.en.toUpperCase(), item.ikea, `${item.id}: the readable name is not the product name`);
    const typeId: string = `pack:${ikea.pack.id}:${item.id}`;
    assert.ok(find(item.ikea).includes(typeId), `"${item.ikea}" finds ${item.id}`);
    assert.ok(find(item.name.en).includes(typeId), `"${item.name.en}" finds ${item.id}`);
  }
  // a known pair: the cube shelving unit is found as KALLAX and as a shelving unit
  assert.ok(find("kallax").some((t) => t.startsWith("pack:amluto.ikea-uk:")));
  // colourways are search words: an IKEA name with its colour finds the item
  assert.ok(find("kallax black-brown").some((t) => t.startsWith("pack:amluto.ikea-uk:kallax_")));
});

test("the RISHOLMEN wing chair is in the IKEA UK pack at IKEA's size, found by both names (run 6)", () => {
  const ikea = packs.find((p) => p.pack.id === "amluto.ikea-uk");
  const item = ikea?.pack.items.find((i) => i.id === "risholmen_wing_chair");
  assert.ok(item, "risholmen_wing_chair");
  assert.deepEqual(item.size, [0.68, 0.67, 0.8]);
  assert.equal(item.ikea, "RISHOLMEN");
  assert.ok(item.parts.some((part) => part.shape === "shell"), "its seat is a curved shell");
  assert.ok((ikea?.pack.release ?? 0) >= 4);
});

const RUN6_ITEMS: [string, string, string][] = [
  ["amluto.ikea-uk", "skruvby_coffee_table_60x60", "skruvby"],
  ["amluto.outdoor", "rattan_tub_chair_black_legs", "rattan tub chair"],
  ["amluto.outdoor", "rattan_bench_2_black_legs", "rattan bench"],
  ["amluto.outdoor", "rattan_glass_coffee_table_small", "rattan coffee table"],
  ["amluto.outdoor", "bike_helmet", "bike helmet"],
  ["amluto.outdoor", "pizza_peel_wall", "pizza peel"],
  ["amluto.household", "cat_tunnel_crinkle_90", "cat tunnel"],
  ["amluto.household", "boot_tray_75", "boot tray"],
  ["amluto.kitchen-bath", "pedal_bin_5l", "pedal bin"],
  ["amluto.kitchen-bath", "pedal_bin_30l", "pedal bin"],
  ["amluto.kitchen-bath", "toilet_roll_holder_freestanding", "toilet roll"],
  ["amluto.kitchen-bath", "toilet_roll_holder_wall", "toilet roll"],
  ["amluto.kitchen-bath", "shower_curtain_rail_170", "shower curtain"],
  ["amluto.outdoor-plants", "silver_birch_young", "silver birch"],
  ["amluto.outdoor-plants", "silver_birch_mature", "silver birch"],
  ["amluto.living", "uplighter_slim_floor", "uplighter"],
  ["amluto.living", "uplighter_slim_desk", "uplighter"],
  ["amluto.decor", "cardboard_cutout_person", "cardboard cutout"],
];

test("the run 6 library items ship in their packs and are found by their everyday words (run 6)", () => {
  for (const [packId, id, words] of RUN6_ITEMS) {
    const bundled = packs.find((p) => p.pack.id === packId);
    assert.ok(bundled, packId);
    const entries = buildIndex({ packs: [bundled.pack], basics: [], language: "en", basicName: (t) => t, basicNameEn: (t) => t, kindName: (k) => k, size: () => [1, 1, 1] });
    const found = filterEntries(entries, { query: words, room: null, electric: false, light: false, outdoor: false }).map((e) => e.type);
    assert.ok(found.includes(`pack:${packId}:${id}`), `"${words}" finds ${id}`);
  }
  const skruvby = packs.find((p) => p.pack.id === "amluto.ikea-uk")?.pack.items.find((i) => i.id === "skruvby_coffee_table_60x60");
  assert.deepEqual(skruvby?.size, [0.6, 0.6, 0.5]);
  assert.equal(skruvby?.ikea, "SKRUVBY");

});

test("the SMÅSTAD / PLATSA white/birch bookcase and wardrobe are in the IKEA UK pack at IKEA's size (run 6)", () => {
  const ikea = packs.find((p) => p.pack.id === "amluto.ikea-uk");
  for (const id of ["smastad_platsa_bookcase_6dr_60x57x181", "smastad_platsa_wardrobe_60x57x181"]) {
    const item = ikea?.pack.items.find((i) => i.id === id);
    assert.ok(item, id);
    assert.deepEqual(item.size, [0.6, 0.57, 1.81]);
    assert.ok(item.parts.some((part) => part.color === "wood") && item.parts.some((part) => part.color === "white"));
  }
});

test("amluto.makers and amluto.devices ship with Home 3D beside the others (#109)", () => {
  for (const [id, name] of [["amluto.makers", "Makers"], ["amluto.devices", "Smart-home devices"]] as const) {
    const bundled = packs.find((p) => p.pack.id === id);
    assert.ok(bundled, `bundled_packs/${id}`);
    assert.equal(bundled.pack.name, name);
    assert.equal(bundled.pack.licence, "MIT");
    assert.ok(bundled.pack.items.length >= 1, `${id} starts with an item`);
  }
});

test("every bundled pack stays under the item limit and shows under its own name in the library", () => {
  for (const { pack } of packs) {
    assert.ok(pack.items.length <= 1000, `${pack.id} has ${pack.items.length} items`);
    const entries = buildIndex({ packs: [pack], basics: [], language: "en", basicName: (t) => t, basicNameEn: (t) => t, kindName: (k) => k, size: () => [1, 1, 1] });
    const label = packName(pack as FurniturePack, "en");
    assert.ok(entries.length && entries.every((e) => e.packLabel === label), `${pack.id} entries carry the pack name`);
    // the pack name finds its items
    assert.equal(filterEntries(entries, { query: label.split(" ")[0], room: null, electric: false, light: false, outdoor: false }).length, entries.length, pack.id);
  }
});

test("the library can be narrowed to one pack (#109)", () => {
  const entries = packs.flatMap(({ pack }) => buildIndex({ packs: [pack], basics: [], language: "en", basicName: (t) => t, basicNameEn: (t) => t, kindName: (k) => k, size: () => [1, 1, 1] }));
  const none = { query: "", room: null, electric: false, light: false, outdoor: false };
  const makers = filterEntries(entries, { ...none, pack: "amluto.makers" });
  assert.ok(makers.length >= 1 && makers.every((e) => e.pack === "amluto.makers"));
  assert.equal(filterEntries(entries, { ...none, pack: null }).length, entries.length);
  assert.equal(filterEntries(entries, none).length, entries.length, "no pack filter: everything");
  // the query still applies inside the pack
  assert.ok(filterEntries(entries, { ...none, pack: "amluto.makers", query: "sofa" }).length === 0);
});

test("every device on the IT checklist is in amluto.it at the size the checklist gives (#118)", () => {
  const it = packs.find((p) => p.pack.id === "amluto.it")!;
  const doc = readFileSync(fileURLToPath(new URL("../../docs/it-devices.md", import.meta.url)), "utf8");
  const rows = doc.split("\n").filter((l) => /^\| `[a-z0-9_]+` \|/.test(l));
  assert.ok(rows.length >= 30, `${rows.length} rows in the checklist`);
  for (const row of rows) {
    const id = /^\| `([a-z0-9_]+)`/.exec(row)![1];
    const item = it.pack.items.find((i) => i.id === id);
    assert.ok(item, `${id} is in amluto.it`);
    assert.ok(/\b(maker|retailer|unverified)\b/.test(row), `${id} says where its size comes from`);
    const mm = item.size.map((n) => String(Math.round(n * 10000) / 10)).join(" x ");
    assert.ok(row.includes(`| ${mm} |`), `${id}: the checklist size matches the item (${mm})`);
  }
  for (const id of ["esp32_devkitc", "raspberry_pi_board", "ha_green", "zbt2_connect", "hue_bridge", "sure_petcare_hub", "nas_5_bay"]) assert.ok(rows.some((r) => r.startsWith(`| \`${id}\``)), `${id} is on the checklist`);
});

test("smart-home models batch 2 (#80): radiators take a thermostat, speakers a media player, lamps and fires glow", async () => {
  const { setPacks, packType, isThermostatItem } = await import("./packs.ts");
  const { mainLinkAccepts } = await import("./furniture-links.ts");
  const devices = packs.find((p) => p.pack.id === "amluto.devices")!;
  const living = packs.find((p) => p.pack.id === "amluto.living")!;
  setPacks([devices.pack, living.pack]);
  const hass = { states: {} } as never;
  const byId = (pk: typeof devices, id: string) => pk.pack.items.find((i) => i.id === id)!;
  // radiators in common styles each link a climate entity and no light
  const styles = ["radiator_column", "radiator_vertical", "radiator_cast_iron", "towel_rail", "radiator_single_panel", "radiator_low", "radiator_flat_tube", "radiator_electric"];
  for (const family of styles) {
    const items = devices.pack.items.filter((i) => i.family === family);
    assert.ok(items.length >= 2, `${family} has two sizes`);
    for (const item of items) {
      const type = packType(devices.pack.id, item.id);
      assert.ok(isThermostatItem(type), `${item.id} is run by a thermostat`);
      assert.ok(mainLinkAccepts(hass, type, "climate.sample_room"), `${item.id} takes a climate entity`);
      assert.ok(!mainLinkAccepts(hass, type, "light.sample_room"), `${item.id} takes no light`);
    }
  }
  // speakers take a media player
  for (const id of ["google_home", "nest_audio", "echo_dot", "echo", "echo_studio", "echo_pop", "homepod", "homepod_mini"]) {
    const item = byId(devices, id);
    assert.equal(item.group ?? "media", "media");
    assert.ok(item.electric && item.parts.some((p) => p.glow), `${id} has a light ring`);
    assert.ok(mainLinkAccepts(hass, packType(devices.pack.id, id), "media_player.sample_speaker"), `${id} takes a media player`);
  }
  // about 30 new desk and table lamps, each with a light and glowing parts, and fires that glow
  const lamps = living.pack.items.filter((i) => (i.tags ?? []).includes("desk lamp") && i.light === "table");
  assert.ok(lamps.length >= 30, `${lamps.length} desk and table lamps`);
  assert.equal(new Set(lamps.map((l) => l.id)).size, lamps.length);
  const fires = living.pack.items.filter((i) => (i.tags ?? []).some((t) => /fire pit|ethanol fire|electric fire|chiminea|electric stove/.test(t)));
  assert.ok(fires.length >= 10, `${fires.length} fires`);
  for (const f of fires) assert.ok(f.light && f.parts.some((p) => p.glow), `${f.id} glows with its light or switch`);
  setPacks([]);
});

/** A pack radiator that warms a room with the house's heating: no storage or plug-in heater, no cover round one, no valve. */
const isRadiator = (i: { family?: string; id: string }) => (/^radiator/.test(i.family ?? "") && !/cover|valve/.test(i.id)) || /towel_rail/.test(i.id) || /^radiator_towel/.test(i.family ?? "");

test("every pack radiator and towel rail links a thermostat and a heating sensor, the tall and designer ones too (#675)", async () => {
  const { setPacks, packType, isElectric, isThermostatItem } = await import("./packs.ts");
  const { mainLinkAccepts } = await import("./furniture-links.ts");
  setPacks(packs.map((p) => p.pack));
  const all = packs.flatMap((p) => p.pack.items.filter(isRadiator).map((i) => packType(p.pack.id, i.id)));
  assert.ok(all.length >= 50, `${all.length} radiators`);
  const missing = all.filter((t) => !isElectric(t) || !isThermostatItem(t) || !mainLinkAccepts({ states: {} } as never, t, "climate.sample_room"));
  setPacks([]);
  assert.deepEqual(missing, []);
});

test("a door chime is no camera: only the doorbell with the lens offers a camera entity", async () => {
  const { setPacks, packType, isCameraItem } = await import("./packs.ts");
  setPacks(packs.map((p) => p.pack));
  const cams = packs.flatMap((p) => p.pack.items.filter((i) => /doorbell|chime/.test(i.id)).map((i) => packType(p.pack.id, i.id)).filter((t) => isCameraItem(t)));
  setPacks([]);
  assert.deepEqual(cams.filter((t) => /chime/.test(t)), []);
});

test("a pack radiator that heats glows on its front like the built-in one, a towel rail on the wall behind it, a valve not at all (#675)", async () => {
  const { setPacks, packType, heatGlow } = await import("./packs.ts");
  const { screenRect } = await import("./viewer/furniture.ts");
  setPacks(packs.map((p) => p.pack));
  const rect = (type: string, [w, d, h]: readonly number[]) => screenRect({ id: "f", type, x: 0, z: 0, rotation: 0, w, d, h, variant: null, entity: null, power: null } as never);
  assert.ok(heatGlow("radiator") === "front" && rect("radiator", [1, 0.1, 0.6]), "the built-in radiator has a place for its glow");
  const dark: string[] = [];
  let towels = 0;
  for (const p of packs)
    for (const i of p.pack.items.filter(isRadiator)) {
      const type = packType(p.pack.id, i.id);
      const [w, d, h] = i.size;
      if (/towel/.test(i.id)) {
        towels++;
        // what the viewer needs to draw a glow on the wall
        if (heatGlow(type) !== "wall" || i.mount !== "wall" || h < d * 3) dark.push(i.id);
        continue;
      }
      const r = rect(type, i.size);
      // on the item's front, over most of it
      if (heatGlow(type) !== "front" || !r || r.x0 < -w / 2 || r.x1 > w / 2 || r.x1 - r.x0 < w * 0.6 || r.y1 > (i.mount === "wall" ? 1 : 0) + h || r.y1 - r.y0 < h * 0.6 || r.z < d / 2) dark.push(`${i.id} ${JSON.stringify(r)}`);
    }
  for (const id of ["radiator_valve_trv", "radiator_valve_smart", "thermostat_round", "radiator_cover_780"]) if (heatGlow(packType("amluto.devices", id))) dark.push(id);
  setPacks([]);
  assert.ok(towels >= 10, `${towels} towel rails`);
  assert.deepEqual(dark, []);
});

test("a towel rail also takes a smart plug, and leaves the room's thermostat to the radiator (#675)", async () => {
  const { setPacks, packType } = await import("./packs.ts");
  const { mainLinkAccepts } = await import("./furniture-links.ts");
  const { furnitureEntities } = await import("./devices.ts");
  const { itemProfile } = await import("./item-profile.ts");
  setPacks(packs.map((p) => p.pack));
  const rail = packType("amluto.kitchen-bath", "electric_towel_rail_500_800");
  const trv = packType("amluto.devices", "radiator_trv_600");
  try {
    assert.ok(mainLinkAccepts({ states: {} } as never, rail, "switch.sample_plug"));
    assert.ok(!mainLinkAccepts({ states: {} } as never, trv, "switch.sample_plug"));
    assert.ok(itemProfile(rail).folds.includes("energy"), "its plug's power");
    const item = (id: string, type: string, x: number) => ({ id, type, x, z: 1, rotation: 0, w: 0.5, d: 0.1, h: 0.8, variant: null, entity: null, power: null });
    const floor = { id: "g", name: "", elevation: 0, height: 2.5, rooms: [{ id: "bath", name: "Bath", area_id: "bath", points: [[0, 0], [4, 0], [4, 3], [0, 3]] }], openings: [], placements: [], furniture: [item("rail", rail, 1), item("rad", trv, 3)] };
    const id = "climate.sample_bathroom";
    const hass = { states: { [id]: { entity_id: id, state: "heat", attributes: {} } }, entities: { [id]: { entity_id: id, area_id: "bath" } }, devices: {}, areas: { bath: { area_id: "bath" } } };
    const links = furnitureEntities(hass as never, [floor] as never);
    assert.equal(links.get("rad")?.entity, id);
    assert.equal(links.get("rail")?.entity ?? null, null);
  } finally {
    setPacks([]);
  }
});
