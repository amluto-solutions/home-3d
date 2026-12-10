// The bundled celebrations pack (#608, amluto.celebrations): our own Easter, Bonfire Night, birthday, Valentine's, New
// Year and home bar items. Every item loads through the pack loader, draws without errors (whole, mirrored, and as its
// live groups), every light-up item has a slot, flames flicker while lit, and balloons hang on strings from a weight.

import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { liveGroups, liveKey } from "./live-parts.ts";
import type { Furniture } from "./model.ts";
import { packItem, setPacks, type FurniturePack, type PackItem } from "./packs.ts";
import { pushFurniture, pushPackLive } from "./viewer/furniture.ts";
import { GeoBuffer, LineBuffer } from "./viewer/geo.ts";
import { flicker } from "./viewer/live-view.ts";

const FOLDER = join(fileURLToPath(new URL("../../custom_components/home_3d/bundled_packs", import.meta.url)), "amluto.celebrations");

function filesIn(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? filesIn(path) : [path];
  });
}

const meta = JSON.parse(readFileSync(join(FOLDER, "pack.json"), "utf8"));
const items: PackItem[] = filesIn(FOLDER)
  .filter((p) => p.endsWith(".json") && !p.endsWith("pack.json"))
  .map((p) => JSON.parse(readFileSync(p, "utf8")) as PackItem);
const pack = { ...meta, bundled: true, items } as unknown as FurniturePack;
const byId = (id: string) => items.find((i) => i.id === id)!;

const placed = (item: PackItem, extra: Partial<Furniture> = {}): Furniture => {
  const [w, d, h] = item.size;
  return { id: "x", type: `pack:${meta.id}:${item.id}`, x: 0, z: 0, rotation: 0, w, d, h, variant: null, entity: null, power: null, ...extra } as unknown as Furniture;
};

function drawn(f: Furniture): GeoBuffer {
  const buf = new GeoBuffer();
  pushFurniture(buf, new LineBuffer(), new GeoBuffer(), f, 0, true);
  return buf;
}

test("the celebrations pack is MIT, has every kind of item of the ticket and unique ids", () => {
  assert.equal(meta.id, "amluto.celebrations");
  assert.equal(meta.licence, "MIT");
  assert.ok(items.length >= 40, String(items.length));
  assert.equal(new Set(items.map((i) => i.id)).size, items.length);
  const ids = items.map((i) => i.id).join(" ");
  for (const word of ["egg_tree", "easter_basket", "bunny", "easter_wreath", "bunting", "bonfire", "guy", "sparkler", "firework", "fire_lanterns",
    "balloon_bunch", "balloon_arch", "number_balloon_0", "number_balloon_9", "birthday_banner", "birthday_cake", "party_table", "gift_table",
    "heart_balloons", "rose_bouquet", "heart_marquee_light", "valentine_candles", "champagne", "happy_new_year_sign", "confetti_cannon",
    "bar_cart", "home_bar_counter", "bar_stool", "home_bar_set", "back_bar_shelves", "kegerator", "wine_fridge"]) assert.ok(ids.includes(word), word);
  assert.ok(items.every((i) => i.tags?.includes("celebration")), "every item is found by 'celebration'");
  // true UK sizes: a bar counter about 1.05-1.1 m high, a bar stool's seat 0.76 m, a number balloon 86 cm on its ribbon
  assert.ok(Math.abs(byId("home_bar_counter").size[2] - 1.08) < 0.03);
  assert.equal(byId("bar_stool_round").size[2], 0.76);
  for (let n = 0; n <= 9; n++) assert.equal(byId(`number_balloon_${n}`).variant?.en, String(n));
});

test("every celebrations item loads through the pack loader and draws, whole and mirrored", () => {
  setPacks([pack]);
  try {
    for (const item of items) {
      assert.ok(packItem(`pack:${meta.id}:${item.id}`), item.id);
      assert.ok(item.parts.length >= 1 && item.parts.length <= 60, item.id);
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

test("every light-up item has its slot, every glowing group draws lit, and the fridges glow while they run", () => {
  setPacks([pack]);
  try {
    let lit = 0;
    for (const item of items) {
      const bound = item.parts.filter((p) => p.bind);
      if (!bound.length) {
        assert.ok(!item.slots, `${item.id}: slots without live parts`);
        continue;
      }
      lit++;
      assert.ok(item.electric, `${item.id}: a light-up item can be linked`);
      assert.equal(item.slots?.length, 1, item.id);
      const slot = item.slots![0];
      assert.ok(bound.every((p) => p.bind!.kind === "glow" && p.bind!.slot === slot.id), item.id);
      const f = placed(item);
      for (const key of liveGroups(item.parts).keys()) {
        const made = pushPackLive(new GeoBuffer(), new LineBuffer(), item, f, key, 0);
        assert.ok(made?.lit, `${item.id}: ${key}`);
      }
    }
    assert.ok(lit >= 12, `light-up items: ${lit}`);
    for (const id of ["kegerator", "wine_fridge_tall"]) assert.deepEqual(byId(id).slots, [{ id: "running", kind: "power" }], id);
    assert.deepEqual(byId("bonfire").slots?.map((s) => [s.id, s.kind]), [["lights", "glow"]]);
  } finally {
    setPacks([]);
  }
});

test("flames flicker while lit: the bonfire, the candles and the lanterns; a flickering flame is a live group of its own", () => {
  for (const id of ["bonfire", "birthday_cake_candles", "valentine_candles_petals", "garden_fire_lanterns", "sparkler_bucket"]) {
    assert.ok(byId(id).parts.some((p) => p.bind?.flicker), id);
  }
  // only glowing parts flicker
  assert.ok(items.every((i) => i.parts.every((p) => !p.bind?.flicker || p.bind.kind === "glow")));
  assert.notEqual(liveKey({ slot: "lights", kind: "glow", flicker: true }), liveKey({ slot: "lights", kind: "glow" }));
  // the dip stays between 0 and 1, changes over time and differs from flame to flame
  const at = [0.1, 1.2, -0.3];
  const dips = Array.from({ length: 200 }, (_, i) => flicker(i * 16, at));
  assert.ok(dips.every((v) => v >= 0 && v <= 1));
  assert.ok(Math.max(...dips) - Math.min(...dips) > 0.3, "it wavers");
  assert.notEqual(flicker(1000, at), flicker(1000, [0.5, 1.2, -0.3]));
});

test("balloons float on strings that run down to a weight on the floor", () => {
  for (const item of items.filter((i) => /balloon_bunch|number_balloon|heart_balloons/.test(i.id))) {
    const strings = item.parts.filter((p) => p.shape === "loft" && p.w < 0.02);
    assert.ok(strings.length >= 1, item.id);
    const weight = item.parts.find((p) => p.shape === "rbox" && p.y === 0);
    assert.ok(weight, `${item.id}: a weight on the floor`);
    for (const s of strings) {
      assert.ok(s.y * item.size[2] < 0.12, `${item.id}: a string starts at the weight`);
      assert.ok((s.y + s.h) * item.size[2] > 1, `${item.id}: a string reaches up to its balloon`);
    }
  }
});
