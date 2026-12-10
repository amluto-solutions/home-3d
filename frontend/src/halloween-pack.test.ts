// The bundled Halloween pack (#601, amluto.halloween): our own pumpkins, graveyard and decorations. Every item loads through
// the pack loader, draws without errors (whole and mirrored), stays inside its size, and every light-up item has a light slot
// that matches its bound parts. A carved face is a set of glowing plates that lie on the pumpkin's skin.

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

const FOLDER = join(fileURLToPath(new URL("../../custom_components/home_3d/bundled_packs", import.meta.url)), "amluto.halloween");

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

const byId = (id: string): PackItem => items.find((i) => i.id === id)!;

test("the Halloween pack is MIT, has every item of the ticket and unique ids", () => {
  assert.equal(meta.id, "amluto.halloween");
  assert.equal(meta.licence, "MIT");
  assert.ok(items.length >= 29, String(items.length));
  assert.equal(new Set(items.map((i) => i.id)).size, items.length);
  const ids = items.map((i) => i.id).join(" ");
  for (const word of ["jack_o_lantern_small", "jack_o_lantern_medium", "jack_o_lantern_large", "jack_o_lantern_stack_3", "pumpkins_gourds_pile", "hay_bale", "string_lights_orange", "string_lights_purple", "bat_garland", "cobweb_corner", "hanging_ghost", "gravestone_rip", "gravestone_cross", "gravestone_cracked", "skeleton_standing", "skeleton_sitting", "witch_cauldron", "witch_broom", "inflatable_pumpkin", "inflatable_ghost", "inflatable_black_cat", "door_wreath", "doormat", "lantern_candle", "candelabra", "window_silhouette_bats", "window_silhouette_witch", "sweet_bowl", "witch_hat"]) assert.ok(ids.includes(word), word);
  assert.ok(items.every((i) => i.tags?.includes("halloween") && i.tags.includes("seasonal 31 Oct")));
  assert.ok(items.every((i) => i.name.en && Object.keys(i.name).length === 1), "texts are English only");
  // true sizes: three jack-o'-lanterns of growing size, a life-size skeleton, a 3 m string of lights
  const w = (id: string) => byId(id).size[0];
  assert.ok(w("jack_o_lantern_small") < w("jack_o_lantern_medium") && w("jack_o_lantern_medium") < w("jack_o_lantern_large"));
  assert.ok(byId("skeleton_standing").size[2] >= 1.7 && byId("skeleton_standing").size[2] <= 1.85);
  assert.equal(byId("string_lights_orange").size[0], 3);
});

test("every Halloween item loads through the pack loader and draws inside its size, whole and mirrored", () => {
  setPacks([pack]);
  try {
    for (const item of items) {
      assert.ok(packItem(`pack:${meta.id}:${item.id}`), item.id);
      assert.ok(item.parts.length >= 1 && item.parts.length <= 60, item.id);
      const [w, d, h] = item.size;
      for (const mirror of [false, true]) {
        const buf = drawn(placed(item, { mirror }));
        assert.ok(buf.p.length >= 27, `${item.id}: nothing drawn`);
        assert.ok(buf.p.every((v) => Number.isFinite(v)), `${item.id}: a corner is not a number`);
        const eps = 0.006;
        for (let i = 0; i < buf.p.length; i += 3) {
          const [x, y, z] = [buf.p[i], buf.p[i + 1], buf.p[i + 2]];
          assert.ok(Math.abs(x) <= w / 2 + eps && Math.abs(z) <= d / 2 + eps && y >= -eps && y <= h + eps, `${item.id}: a corner at ${x.toFixed(3)}, ${y.toFixed(3)}, ${z.toFixed(3)} is outside ${w} x ${d} x ${h}`);
        }
      }
    }
  } finally {
    setPacks([]);
  }
});

test("every light-up item has a light slot that matches its bound parts, and every glowing group draws", () => {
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
    assert.ok(lit >= 16, `light-up items: ${lit}`);
    // the inanimate pieces carry no light: gravestones, skeletons, the broom, the mat and the bowl
    for (const id of ["gravestone_rip", "gravestone_cross", "gravestone_cracked_skull", "skeleton_standing", "skeleton_sitting", "witch_broom", "doormat_halloween", "sweet_bowl_halloween", "witch_hat_stand"]) assert.ok(!byId(id).slots, id);
    // the lit ones named in the ticket
    for (const id of ["jack_o_lantern_small", "jack_o_lantern_medium", "jack_o_lantern_large", "jack_o_lantern_stack_3", "witch_cauldron", "inflatable_pumpkin", "inflatable_ghost", "inflatable_black_cat", "window_silhouette_bats", "window_silhouette_witch", "lantern_candle_halloween", "candelabra_halloween", "hanging_ghost", "string_lights_orange", "string_lights_purple", "door_wreath_halloween"]) assert.ok(byId(id).slots?.length === 1, id);
  } finally {
    setPacks([]);
  }
});

test("a jack-o'-lantern's carved face glows warm orange, with dark carved edges, and lies on the skin", () => {
  setPacks([pack]);
  try {
    for (const id of ["jack_o_lantern_small", "jack_o_lantern_medium", "jack_o_lantern_large", "jack_o_lantern_stack_3"]) {
      const item = byId(id);
      const faces = item.parts.filter((p) => p.shape === "poly" && p.bind);
      assert.ok(faces.length >= (id.includes("stack") ? 18 : 8), `${id}: ${faces.length} cut-outs`);
      // all one warm orange group, and an inner glow lathe behind the face
      assert.deepEqual([...new Set(faces.map((p) => p.color))], ["#ff9a2e"], id);
      assert.equal([...liveGroups(item.parts).keys()].length, 1, id);
      assert.ok(item.parts.some((p) => p.shape === "lathe" && p.bind), `${id}: inner glow`);
      if (!id.includes("small") && !id.includes("stack")) assert.ok(item.parts.some((p) => p.shape === "poly" && !p.bind && p.color === "#1c0f06"), `${id}: carved edge`);
    }
    // each cut-out turns to lie on the round skin: no corner of a face plate stands more than 1.2 cm off the widest part
    for (const id of ["jack_o_lantern_medium", "jack_o_lantern_large"]) {
      const item = byId(id);
      const face = { ...item, parts: item.parts.filter((p) => p.shape === "poly") };
      const R = item.size[0] / 2;
      for (const mirror of [false, true]) {
        const buf = new GeoBuffer();
        pushFurniture(buf, new LineBuffer(), new GeoBuffer(), placed(face, { mirror }), 0, true);
        let reach = 0;
        for (let i = 0; i < buf.p.length; i += 3) reach = Math.max(reach, Math.hypot(buf.p[i], buf.p[i + 2]));
        assert.ok(reach <= R + 0.012, `${id}: a face plate reaches ${reach.toFixed(3)} m, skin at ${R}`);
        assert.ok(reach >= R - 0.005, `${id}: face plates do not reach the skin`);
      }
    }
  } finally {
    setPacks([]);
  }
});
