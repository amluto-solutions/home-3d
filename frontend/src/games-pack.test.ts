// The bundled games pack (amluto.games) and the gym items of amluto.hobby (#673): every item draws inside its own size,
// is found by the words people use, has its true size, and shows the colours chosen for it.

import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { itemColourRoles } from "./colour-roles.ts";
import { buildIndex, searchLibrary } from "./library-index.ts";
import { liveGroups } from "./live-parts.ts";
import { newFloor, type Furniture } from "./model.ts";
import { mountBase, setPacks, type FurniturePack, type PackItem } from "./packs.ts";
import { pushFurniture, pushPackLive } from "./viewer/furniture.ts";
import { GeoBuffer, LineBuffer } from "./viewer/geo.ts";

const BUNDLED = fileURLToPath(new URL("../../custom_components/home_3d/bundled_packs", import.meta.url));
const filesIn = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? filesIn(path) : [path];
  });

function load(id: string): FurniturePack {
  const dir = join(BUNDLED, id);
  const items = filesIn(dir)
    .filter((f) => f.endsWith(".json") && !f.endsWith("pack.json"))
    .map((f) => JSON.parse(readFileSync(f, "utf8")) as PackItem);
  return { ...JSON.parse(readFileSync(join(dir, "pack.json"), "utf8")), bundled: true, items } as FurniturePack;
}

const games = load("amluto.games");
const hobby = load("amluto.hobby");
const itemsOf = (p: FurniturePack) => p.items as PackItem[];
const byId = (id: string): PackItem => {
  const item = [...itemsOf(games), ...itemsOf(hobby)].find((i) => i.id === id);
  assert.ok(item, id);
  return item;
};
const placed = (item: PackItem, more: object = {}): Furniture => {
  const [w, d, h] = item.size;
  return { id: "x", type: `pack:amluto.games:${item.id}`, x: 0, z: 0, rotation: 0, w, d, h, variant: null, entity: null, power: null, ...more } as unknown as Furniture;
};
function draw(f: Furniture): GeoBuffer {
  const buf = new GeoBuffer();
  pushFurniture(buf, new LineBuffer(), new GeoBuffer(), f, mountBase({ ...newFloor("f", "G", 0), furniture: [f] }, f), false);
  return buf;
}

test("every item draws inside its own size, mirrored too", () => {
  setPacks([games]);
  const faults: string[] = [];
  try {
    for (const item of itemsOf(games)) {
      for (const mirror of [false, true]) {
        const buf = draw(placed(item, { mirror }));
        assert.ok(buf.p.length >= 9 * 12, `${item.id}: ${buf.p.length / 9} triangles`);
        assert.ok(buf.p.length / 9 < 12000, `${item.id}: ${buf.p.length / 9} triangles are too many`);
        const lo = [Infinity, Infinity, Infinity];
        const hi = [-Infinity, -Infinity, -Infinity];
        for (let i = 0; i < buf.p.length; i++) {
          assert.ok(Number.isFinite(buf.p[i]), `${item.id}: a vertex is not a number`);
          lo[i % 3] = Math.min(lo[i % 3], buf.p[i]);
          hi[i % 3] = Math.max(hi[i % 3], buf.p[i]);
        }
        const [w, d, h] = item.size;
        const size = [w, h, d];
        for (const k of [0, 1, 2]) {
          if (hi[k] - lo[k] > size[k] + 0.03 || hi[k] - lo[k] < size[k] * 0.75 - 0.01) faults.push(`${item.id}: axis ${k} drawn ${(hi[k] - lo[k]).toFixed(2)} of ${size[k]}`);
        }
      }
    }
  } finally {
    setPacks([]);
  }
  assert.deepEqual([...new Set(faults)], []);
});

test("true sizes: cloth tables, shuffleboard, table tennis, and the ring of every full-size hoop at 3.05 m", () => {
  const near = (a: number, b: number, tol = 0.03) => Math.abs(a - b) <= tol;
  for (const [id, w, d] of [["pool_table_6ft", 1.88, 1.02], ["pool_table_9ft", 2.9, 1.63], ["snooker_table_12ft", 3.88, 2.08], ["shuffleboard_12ft", 3.66, 0.72], ["table_tennis_green", 2.74, 1.725]] as const) {
    const size = byId(id).size;
    assert.ok(near(size[0], w) && near(size[1], d), `${id}: ${size}`);
  }
  for (const id of ["basketball_hoop_wall", "basketball_hoop_in_ground", "basketball_hoop_portable_glass"]) {
    const item = byId(id);
    const bars = item.parts.filter((p) => p.color === "#d9692a" && p.shape === "poly");
    assert.equal(bars.length, 12, `${id}: the ring`);
    assert.ok(near((item.mount === "wall" ? (item.wall_y ?? 0) : 0) + bars[0].y * item.size[2], 3.05), id);
  }
});

test("people find the games by the words they use", () => {
  const packs = [games, hobby];
  setPacks(packs);
  try {
    const entries = buildIndex({ packs, basics: [], language: "en", basicName: (t) => t, basicNameEn: (t) => t, kindName: (k) => k, size: () => [1, 1, 1] });
    for (const [words, id] of [["foosball", "foosball_table_pub"], ["fussball", "foosball_table_pub"], ["punch bag", "punch_bag_heavy_black"], ["punching bag", "punch_bag_heavy_black"], ["air hockey", "air_hockey_7ft"], ["ping pong", "table_tennis_green"], ["pingpong", "table_tennis"], ["pool table", "pool_table_9ft"], ["snooker", "snooker_table_12ft"], ["shuffle board", "shuffleboard_12ft"], ["shuffleboard", "shuffleboard_12ft"], ["basketball hoop", "basketball_hoop_wall"], ["pinball", "pinball_machine"], ["treadmill", "treadmill"], ["boxing ring", "boxing_ring_4m"]] as const) {
      const found = searchLibrary(entries, { query: words, room: null, electric: false, light: false, outdoor: false }).hits.map((e) => e.type.split(":").pop());
      assert.ok(found.includes(id), `"${words}" finds ${id}: ${found.slice(0, 8)}`);
    }
  } finally {
    setPacks([]);
  }
});

test("a table takes a colour for its cloth and its frame, and every item has a colour row", () => {
  setPacks([games]);
  try {
    for (const item of itemsOf(games)) assert.ok(itemColourRoles(`pack:amluto.games:${item.id}`).length > 0, item.id);
    const table = byId("pool_table_7ft_blue");
    const plain = draw(placed(table)).c.join();
    assert.notEqual(draw(placed(table, { colors: { fabric: "#aa2233" } })).c.join(), plain, "the cloth");
    assert.notEqual(draw(placed(table, { colors: { wood: "#ddccbb" } })).c.join(), plain, "the frame");
  } finally {
    setPacks([]);
  }
});

test("arcade machines light up: one slot, every live part builds, at most one media screen", () => {
  setPacks([games]);
  try {
    let lit = 0;
    for (const item of itemsOf(games)) {
      assert.ok(item.parts.filter((p) => p.screen).length <= 1, `${item.id}: screens`);
      const groups = [...liveGroups(item.parts)];
      assert.equal(new Set(groups.map(([, g]) => g.bind.slot)).size, item.slots?.length ?? 0, `${item.id}: a slot for every live part`);
      for (const [key] of groups) assert.ok(pushPackLive(new GeoBuffer(), new LineBuffer(), item, placed(item), key), `${item.id}: ${key}`);
      if (groups.length) lit++;
    }
    assert.ok(lit >= 18, String(lit));
  } finally {
    setPacks([]);
  }
});
