// The bundled festive pack (#598, amluto.festive): our own Christmas items. Every item loads through the pack loader,
// draws without errors (whole, mirrored, and as its live groups), and every light-up item has a light slot. The Advent
// wreath's flames burn by the date: one more candle from each Sunday of Advent (advent.ts).

import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { mock, test } from "node:test";
import { fileURLToPath } from "node:url";
import { liveGroups } from "./live-parts.ts";
import type { Furniture } from "./model.ts";
import { packItem, setPacks, type FurniturePack, type PackItem } from "./packs.ts";
import { pushFurniture, pushPackLive } from "./viewer/furniture.ts";
import { GeoBuffer, LineBuffer } from "./viewer/geo.ts";

const FOLDER = join(fileURLToPath(new URL("../../custom_components/home_3d/bundled_packs", import.meta.url)), "amluto.festive");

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

const placed = (item: PackItem, extra: Partial<Furniture> = {}): Furniture => {
  const [w, d, h] = item.size;
  return { id: "x", type: `pack:${meta.id}:${item.id}`, x: 0, z: 0, rotation: 0, w, d, h, variant: null, entity: null, power: null, ...extra } as unknown as Furniture;
};

function drawn(f: Furniture): GeoBuffer {
  const buf = new GeoBuffer();
  pushFurniture(buf, new LineBuffer(), new GeoBuffer(), f, 0, true);
  return buf;
}

test("the festive pack is MIT, has every kind of item of the ticket and unique ids", () => {
  assert.equal(meta.id, "amluto.festive");
  assert.equal(meta.licence, "MIT");
  const trees = items.filter((i) => i.tags?.includes("christmas tree"));
  assert.ok(trees.length >= 20, `trees: ${trees.length}`);
  assert.ok(items.length - trees.length >= 80, `other items: ${items.length - trees.length}`);
  assert.equal(new Set(items.map((i) => i.id)).size, items.length);
  const ids = items.map((i) => i.id).join(" ");
  for (const word of ["christmas_tree_150", "christmas_tree_180", "christmas_tree_210", "table_tree", "advent_wreath", "window_star", "candle_arch", "reindeer", "snowman", "present", "string_lights", "poinsettia", "nativity", "stocking", "garland", "door_wreath", "window_wreath", "icicle", "net_lights", "path_stakes", "wall_star", "sleigh", "inflatable_santa", "inflatable_snowman", "christmas_village", "centrepiece", "window_silhouette", "christmas_cactus", "gingerbread", "spruce", "pencil_tree", "white_tree"]) assert.ok(ids.includes(word), word);
  // true sizes: the three trees
  const h = (id: string) => items.find((i) => i.id === id)!.size[2];
  assert.deepEqual([h("christmas_tree_150"), h("christmas_tree_180"), h("christmas_tree_210")], [1.5, 1.8, 2.1]);
  assert.ok(items.every((i) => i.tags?.includes("christmas")));
});

test("every festive item loads through the pack loader and draws, whole and mirrored", () => {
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

test("every light-up item has a light slot, every glowing group draws, and all the bulbs of a group are one live part", () => {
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
      assert.deepEqual(item.slots?.map((s) => [s.id, s.kind]), [["lights", "glow"]], item.id);
      assert.ok(bound.every((p) => p.bind!.kind === "glow" && p.bind!.slot === "lights"), item.id);
      const f = placed(item);
      for (const key of liveGroups(item.parts).keys()) {
        const made = pushPackLive(new GeoBuffer(), new LineBuffer(), item, f, key, 0);
        assert.ok(made?.lit, `${item.id}: ${key}`);
      }
    }
    assert.ok(lit >= 50, `light-up items: ${lit}`);
    // the trees glow with their plug: warm bulbs are one group
    const tree = items.find((i) => i.id === "christmas_tree_180")!;
    assert.equal([...liveGroups(tree.parts).keys()].length, 1);
  } finally {
    setPacks([]);
  }
});

test("the Advent wreath burns one more candle on each Sunday of Advent", () => {
  const wreath = items.find((i) => i.id === "advent_wreath")!;
  assert.deepEqual(wreath.parts.filter((p) => p.advent).map((p) => p.advent).sort(), [1, 2, 3, 4]);
  setPacks([pack]);
  try {
    // 2026: the Sundays of Advent are 29 November, 6, 13 and 20 December
    const tris = (y: number, m: number, d: number) => {
      mock.timers.enable({ apis: ["Date"], now: new Date(y, m - 1, d, 12) });
      try {
        return drawn(placed(wreath)).p.length;
      } finally {
        mock.timers.reset();
      }
    };
    const counts = [tris(2026, 11, 28), tris(2026, 11, 29), tris(2026, 12, 6), tris(2026, 12, 13), tris(2026, 12, 20), tris(2027, 1, 6), tris(2027, 1, 7)];
    const flame = (counts[1] - counts[0]) | 0;
    assert.ok(flame > 0, "a flame adds triangles");
    assert.deepEqual(counts.slice(0, 5).map((c) => (c - counts[0]) / flame), [0, 1, 2, 3, 4]);
    assert.equal(counts[5], counts[4], "all four burn until 6 January");
    assert.equal(counts[6], counts[0], "none after it");
  } finally {
    setPacks([]);
  }
});
