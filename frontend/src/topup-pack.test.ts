// The small top-up items of #610 (amluto.bedroom, amluto.decor, amluto.living, amluto.office, amluto.outdoor): every new
// item loads through the pack loader and draws, whole and mirrored, inside its size; its slots match its live parts; and
// the signature parts are there (a dolls house front that opens, a grow light that glows, chandeliers that light up).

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
  "amluto.bedroom": ["dolls_house_georgian", "dolls_house_georgian_open", "play_tent_teepee", "dressing_table_mirror_stool"],
  "amluto.decor": ["vanity_mirror_hollywood", "grow_tent_80", "grow_tent_120", "propagator_heated", "herb_garden_smart_light"],
  "amluto.living": ["chandelier_crystal_6", "chandelier_rings_3", "party_speaker_karaoke"],
  "amluto.office": ["paper_shredder"],
  "amluto.outdoor": ["car_cover_hatchback", "boat_on_trailer_4m", "kayak_wall_rack", "paddleboard_wall_rack", "fishing_rod_rack_6"],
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
  assert.equal(mine.length, 4 + 5 + 3 + 1 + 5);
  for (const { item } of mine) {
    assert.ok(item, "item missing");
    assert.equal(allIds.filter((i) => i === item.id).length, 1, `${item.id}: duplicated`);
    assert.ok(item.parts.length >= 2 && item.parts.length <= 60, item.id);
    assert.ok(item.size.every((v) => v >= 0.01 && v <= 10), item.id);
  }
  // true sizes of the things people know by size
  assert.deepEqual(byId("grow_tent_80").size, [0.8, 0.8, 1.6]);
  assert.deepEqual(byId("grow_tent_120").size, [1.2, 1.2, 2]);
  assert.equal(byId("boat_on_trailer_4m").size[1], 5);
  assert.ok(byId("car_cover_hatchback").size[1] > 4 && byId("car_cover_hatchback").size[0] < 1.9);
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
    assert.ok(live >= 8, `live items: ${live}`);
  } finally {
    setPacks([]);
  }
});

test("the dolls house front opens on its contact and its rooms light up; the open one has only lights", () => {
  const dh = byId("dolls_house_georgian");
  assert.deepEqual(dh.slots!.map((s) => [s.id, s.kind]), [["front", "contact"], ["lights", "glow"]]);
  assert.equal(dh.parts.filter((p) => p.bind?.slot === "front" && p.bind.kind === "open").length >= 2, true, "two front halves");
  assert.ok(dh.parts.filter((p) => p.bind?.slot === "lights").length >= 6, "a light in each room");
  assert.deepEqual(byId("dolls_house_georgian_open").slots!.map((s) => s.id), ["lights"]);
  assert.equal(byId("dolls_house_georgian_open").family, dh.family);
  assert.ok(byId("play_tent_teepee").parts.filter((p) => p.bind?.slot === "lights").length >= 6, "fairy lights");
});

test("the grow tents and the herb garden have a grow light that glows; the propagator heater shows its power", () => {
  for (const id of ["grow_tent_80", "grow_tent_120", "herb_garden_smart_light"]) {
    const item = byId(id);
    assert.ok(item.electric, id);
    assert.deepEqual(item.slots!.map((s) => [s.id, s.kind]), [["light", "glow"]], id);
  }
  assert.equal(byId("grow_tent_80").family, byId("grow_tent_120").family);
  const prop = byId("propagator_heated");
  assert.deepEqual(prop.slots!.map((s) => [s.id, s.kind]), [["heater", "power"]]);
});

test("the chandeliers and the vanity mirror are lights with glowing parts; the speaker and the shredder link", () => {
  for (const id of ["chandelier_crystal_6", "chandelier_rings_3"]) {
    const item = byId(id);
    assert.equal(item.light, "pendant", id);
    assert.equal(item.mount, "ceiling", id);
    assert.ok(item.parts.some((p) => p.glow), id);
    assert.equal(item.family, "chandelier");
  }
  const mirror = byId("vanity_mirror_hollywood");
  assert.ok(mirror.light && mirror.parts.filter((p) => p.glow).length >= 10, "bulbs round the mirror");
  const speaker = byId("party_speaker_karaoke");
  assert.ok(/speaker/.test(speaker.id) && speaker.electric && speaker.parts.some((p) => p.glow));
  assert.deepEqual(byId("paper_shredder").slots!.map((s) => [s.id, s.kind]), [["power", "power"]]);
  assert.equal(byId("dressing_table_mirror_stool").family, "dressing_table");
});

test("the car cover and the boat are vehicles; the racks hang on the wall", () => {
  assert.ok(byId("car_cover_hatchback").vehicle);
  assert.ok(byId("boat_on_trailer_4m").vehicle);
  for (const id of ["kayak_wall_rack", "paddleboard_wall_rack"]) {
    assert.equal(byId(id).mount, "wall", id);
    assert.equal(byId(id).family, "watersports_wall_rack");
  }
  assert.ok(byId("fishing_rod_rack_6").tags!.some((t) => /fishing/.test(t)));
});
