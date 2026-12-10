// The run 25 visual review (#611): every item of the run 25 packs was drawn in the real renderer beside a person and a
// door, and each kind of fault found there has a check here, so a regenerated pack cannot bring it back.
//
// - a part pushed into its item box: a part that reached past the box was clamped in, so pool balls sank into the cloth
//   and candle flames sat inside the candles (pack_builder `fit` now grows the box instead)
// - a wall item hung above the top of a 2.5 m storey
// - a solid carcass behind an opening door: the open door showed a flat block, not the shelves inside
// - a part standing apart from the rest: a foot under a body, a hose reel beside it, a shade with no rod
// - two faces in one plane in different colours (z-fighting): the present ribbons flickered on the paper
// - redesigned items keep the shapes that make them read: dartboard segments, tilted telescope tubes, a sleigh

import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("../../custom_components/home_3d/bundled_packs", import.meta.url));

interface Part {
  shape: string;
  x: number;
  z: number;
  w: number;
  d: number;
  y: number;
  h: number;
  color: string;
  axis?: string;
  rot?: number;
  tx?: number;
  tz?: number;
  tw?: number;
  td?: number;
  glow?: boolean;
  screen?: boolean;
  bind?: { slot: string; kind: string };
}
interface Item {
  id: string;
  size: [number, number, number];
  mount?: string;
  wall_y?: number;
  parts: Part[];
}

function filesIn(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? filesIn(path) : [path];
  });
}

function itemsOf(pack: string): Item[] {
  return filesIn(join(ROOT, pack))
    .filter((p) => p.endsWith(".json") && !p.endsWith("pack.json"))
    .map((p) => JSON.parse(readFileSync(p, "utf8")) as Item);
}

/** The run 25 packs, whole. */
const PACKS = ["amluto.festive", "amluto.workshop", "amluto.hobby"];
const ALL = new Map<string, Item[]>(PACKS.map((p) => [p, itemsOf(p)]));
const byId = (pack: string, id: string): Item => {
  const it = ALL.get(pack)?.find((i) => i.id === id);
  assert.ok(it, `${pack}/${id} exists`);
  return it;
};

type Box = [number, number, number, number, number, number]; // x0 x1 y0 y1 z0 z1, metres

/** A part's bounds in metres, from the item's middle and floor (loft tops included; a rotated part by its circle). */
function bounds(p: Part, [W, D, H]: [number, number, number]): Box {
  let w = p.w * W;
  let d = p.d * D;
  const cx = p.x * W;
  const cz = p.z * D;
  if (p.shape === "cyl" && p.axis !== "x" && p.axis !== "z") w = d = Math.min(w, d);
  const b: Box = [cx - w / 2, cx + w / 2, p.y * H, (p.y + p.h) * H, cz - d / 2, cz + d / 2];
  if (p.shape === "loft") {
    const tw = (p.tw ?? p.w) * W;
    const td = (p.td ?? p.d) * D;
    const tx = (p.tx ?? p.x) * W;
    const tz = (p.tz ?? p.z) * D;
    b[0] = Math.min(b[0], tx - tw / 2);
    b[1] = Math.max(b[1], tx + tw / 2);
    b[4] = Math.min(b[4], tz - td / 2);
    b[5] = Math.max(b[5], tz + td / 2);
  }
  if (p.rot) {
    const r = Math.hypot(w, d) / 2;
    b[0] = cx - r;
    b[1] = cx + r;
    b[4] = cz - r;
    b[5] = cz + r;
  }
  return b;
}

const touches = (a: Box, b: Box, t = 0.006): boolean =>
  a[0] <= b[1] + t && b[0] <= a[1] + t && a[2] <= b[3] + t && b[2] <= a[3] + t && a[4] <= b[5] + t && b[4] <= a[5] + t;

test("#611: no part of a run 25 item reaches more than 1 cm past its item box", () => {
  const bad: string[] = [];
  for (const [pack, items] of ALL) {
    for (const it of items) {
      const [W, D, H] = it.size;
      it.parts.forEach((p, i) => {
        if (p.rot) return; // a turned part's corners are allowed past the box it was sized in
        const b = bounds(p, it.size);
        const out = Math.max(-W / 2 - b[0], b[1] - W / 2, -b[2], b[3] - H, -D / 2 - b[4], b[5] - D / 2);
        if (out > 0.01) bad.push(`${pack}/${it.id} part ${i} (${p.shape}) by ${Math.round(out * 1000)} mm`);
      });
    }
  }
  assert.deepEqual(bad, []);
});

test("#611: a run 25 wall item stays under the top of a 2.5 m storey", () => {
  const bad: string[] = [];
  for (const [pack, items] of ALL) {
    for (const it of items) {
      if (it.mount !== "wall") continue;
      const top = (it.wall_y ?? 1) + it.size[2];
      if (top > 2.5 + 1e-6) bad.push(`${pack}/${it.id} reaches ${top.toFixed(2)} m`);
    }
  }
  assert.deepEqual(bad, []);
});

test("#611: an opening door shows the inside, not a solid block behind it", () => {
  const bad: string[] = [];
  let doors = 0;
  for (const [pack, items] of ALL) {
    for (const it of items) {
      const opening = it.parts.filter((p) => p.bind?.kind === "open" && p.shape === "box" && p.w * it.size[0] > 0.2 && p.h * it.size[2] > 0.4);
      if (!opening.length) continue;
      doors++;
      const [, D] = it.size;
      for (const door of opening) {
        const db = bounds(door, it.size);
        for (const p of it.parts) {
          if (p.bind || p.color === "glass" || !["box", "rbox"].includes(p.shape)) continue;
          const b = bounds(p, it.size);
          const wide = Math.min(b[1], db[1]) - Math.max(b[0], db[0]) > 0.8 * (db[1] - db[0]);
          const tall = Math.min(b[3], db[3]) - Math.max(b[2], db[2]) > 0.8 * (db[3] - db[2]);
          const deep = b[5] - b[4] > 0.5 * D;
          if (wide && tall && deep) bad.push(`${pack}/${it.id}: a solid ${p.shape} fills the space behind its door`);
        }
      }
    }
  }
  assert.ok(doors >= 4, `doors checked: ${doors}`);
  assert.deepEqual(bad, []);
});

/** Parts not joined to the floor (or ceiling) through a chain of touching parts. */
function loose(it: Item): number[] {
  const H = it.size[2];
  const b = it.parts.map((p) => bounds(p, it.size));
  const base = it.mount === "ceiling" ? (x: Box) => x[3] >= H - 0.005 : (x: Box) => x[2] <= 0.005;
  const held = new Set(b.flatMap((x, i) => (base(x) ? [i] : [])));
  for (let grew = true; grew; ) {
    grew = false;
    b.forEach((x, i) => {
      if (!held.has(i) && [...held].some((k) => touches(x, b[k]))) {
        held.add(i);
        grew = true;
      }
    });
  }
  return b.flatMap((_, i) => (held.has(i) ? [] : [i]));
}

test("#611: the items that had loose parts are joined up from the floor or ceiling", () => {
  const cases: [string, string][] = [
    ["amluto.workshop", "pressure_washer"],
    ["amluto.workshop", "workshop_vacuum"],
    ["amluto.workshop", "drinks_fridge"],
    ["amluto.workshop", "locker_2"],
    ["amluto.workshop", "locker_4"],
    ["amluto.workshop", "workshop_cabinet"],
    ["amluto.workshop", "snow_blower"],
    ["amluto.hobby", "pool_table_lamp"],
    ["amluto.hobby", "telescope_refractor"],
    ["amluto.hobby", "telescope_dobsonian"],
    ["amluto.festive", "table_tree_45"],
  ];
  for (const [pack, id] of cases) assert.deepEqual(loose(byId(pack, id)), [], `${pack}/${id} has loose parts`);
});

test("#611: castors stand under the vacuum drum, not beside it", () => {
  const it = byId("amluto.workshop", "workshop_vacuum");
  const drum = it.parts.reduce((a, p) => (p.w * it.size[0] > a.w * it.size[0] ? p : a));
  const r = (drum.w * it.size[0]) / 2;
  const castors = it.parts.filter((p) => p.y === 0 && p.shape === "cyl" && p.w * it.size[0] < 0.08);
  assert.ok(castors.length >= 4);
  for (const c of castors) assert.ok(Math.hypot(c.x * it.size[0], c.z * it.size[1]) < r, "castor inside the drum outline");
});

test("#611: present ribbons stand proud of the paper on every face (no z-fighting)", () => {
  const it = byId("amluto.festive", "presents_pile");
  // every box a little bigger than a box of another colour round the same middle is a ribbon round a present
  let ribbons = 0;
  for (const p of it.parts) {
    if (p.shape !== "box") continue;
    for (const q of it.parts) {
      if (q === p || q.shape !== "box" || q.color === p.color || q.y !== p.y) continue;
      const a = bounds(p, it.size);
      const b = bounds(q, it.size);
      if (Math.abs((a[0] + a[1]) / 2 - (b[0] + b[1]) / 2) > 1e-4 || Math.abs((a[4] + a[5]) / 2 - (b[4] + b[5]) / 2) > 1e-4) continue;
      const pastX = a[1] - b[1];
      const pastZ = a[5] - b[5];
      const narrow = a[1] - a[0] < 0.5 * (b[1] - b[0]) || a[5] - a[4] < 0.5 * (b[5] - b[4]);
      if (!narrow || (pastX <= 0 && pastZ <= 0)) continue; // p is not a ribbon round q
      ribbons++;
      assert.ok(a[3] - b[3] >= 0.002, `${it.id}: ribbon top ${((a[3] - b[3]) * 1000).toFixed(1)} mm over the paper`);
      assert.ok(Math.max(pastX, pastZ) >= 0.002, `${it.id}: ribbon side over the paper`);
    }
  }
  assert.ok(ribbons >= 4, `ribbons found: ${ribbons}`);
});

test("#611: redesigned items keep the shapes that make them read", () => {
  const board = byId("amluto.hobby", "dartboard");
  assert.ok(board.parts.filter((p) => p.shape === "poly").length >= 20, "dartboard: 20 black segment plates");
  for (const id of ["telescope_refractor", "telescope_dobsonian"]) {
    const scope = byId("amluto.hobby", id);
    const tube = scope.parts.find((p) => p.shape === "poly" && p.axis === "x");
    assert.ok(tube, `${id}: a tilted tube drawn as a side outline`);
  }
  const tree = byId("amluto.festive", "table_tree_45");
  const trunk = tree.parts.find((p) => p.color === "#4a3524");
  assert.ok(trunk && trunk.y + trunk.h < 0.6, "table tree: the trunk ends low inside the branches");
  const sleigh = byId("amluto.festive", "window_silhouette_sleigh");
  assert.ok(sleigh.parts.filter((p) => p.shape === "poly").length >= 15, "window sleigh: sleigh, Santa and two reindeer");
});

// ---------------------------------------------------------------- round 2 and later (#603-#610 items)

const LATER = ["amluto.household", "amluto.bedroom", "amluto.devices", "amluto.outdoor", "amluto.halloween", "amluto.celebrations", "amluto.decor", "amluto.living", "amluto.office"];
const LATER_ITEMS = new Map<string, Item[]>(LATER.map((p) => [p, itemsOf(p)]));
const laterById = (pack: string, id: string): Item => {
  const it = LATER_ITEMS.get(pack)!.find((x) => x.id === id);
  assert.ok(it, `${pack}/${id} exists`);
  return it!;
};

test("#611 round 2: no wall item of the later packs reaches past the top of a 2.5 m storey", () => {
  const bad: string[] = [];
  for (const [pack, items] of LATER_ITEMS) {
    for (const it of items) {
      if (it.mount !== "wall") continue;
      const top = (it.wall_y ?? 1) + it.size[2];
      if (top > 2.5 + 1e-6) bad.push(`${pack}/${it.id} reaches ${top.toFixed(2)} m`);
    }
  }
  assert.deepEqual(bad, []);
});

test("#611 round 2: gates, the shoe bench, the bird cage, the drying rack and the inflatable pumpkin are joined up from the floor", () => {
  const cases: [string, string][] = [
    ["amluto.household", "dog_gate"],
    ["amluto.bedroom", "stair_gate"],
    ["amluto.household", "shoe_bench_baskets_90"],
    ["amluto.household", "bird_cage_stand"],
    ["amluto.household", "drying_rack_wall_concertina_70"],
    ["amluto.halloween", "inflatable_pumpkin"],
  ];
  for (const [pack, id] of cases) assert.deepEqual(loose(laterById(pack, id)), [], `${pack}/${id} has loose parts`);
});

test("#611 round 2: a bike store is hollow behind its doors", () => {
  for (const id of ["bike_store_2", "bike_store_3"]) {
    const it = laterById("amluto.outdoor", id);
    const [W, D, H] = it.size;
    // nothing solid (no door part) fills the middle of the store, where the bikes stand
    const filled = it.parts.filter((p) => {
      if (p.bind) return false;
      const b = bounds(p, it.size);
      return b[0] < -W / 4 && b[1] > W / 4 && b[2] < H / 2 && b[3] > H / 2 && b[4] < -D / 4 && b[5] > D / 4;
    });
    assert.deepEqual(filled.map((p) => p.shape), [], `${id}: a solid part fills the store`);
  }
});

test("#611 round 2: a jack-o'-lantern's face lights up on an unlit skin", () => {
  for (const id of ["jack_o_lantern_small", "jack_o_lantern_medium", "jack_o_lantern_large", "jack_o_lantern_stack_3"]) {
    const it = laterById("amluto.halloween", id);
    const lit = it.parts.filter((p) => p.bind?.kind === "glow");
    // the cut-outs (flat plates) and the glow inside light up; the ribbed skin (the widest lathes) does not
    assert.ok(lit.filter((p) => p.shape === "poly").length >= 5, `${id}: lit cut-outs`);
    const widest = Math.max(...it.parts.filter((p) => p.shape === "lathe").map((p) => p.w));
    for (const p of it.parts.filter((x) => x.shape === "lathe" && x.w === widest)) assert.equal(p.bind, undefined, `${id}: the skin is not lit`);
  }
});
