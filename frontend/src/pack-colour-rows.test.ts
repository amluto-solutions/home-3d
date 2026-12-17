// The colour rows of the bundled models do something: what an admin picks in the item's form shows on the item.
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { itemColourRoles } from "./colour-roles.ts";
import { packType, setPacks, type FurniturePack, type PackItem } from "./packs.ts";
import { pushFurniture, setLightLook } from "./viewer/furniture.ts";
import { GeoBuffer, LineBuffer } from "./viewer/geo.ts";
import { setNaturalPalette, setTrueColours } from "./viewer/palette.ts";

const root = fileURLToPath(new URL("../../custom_components/home_3d/bundled_packs", import.meta.url));
const filesIn = (dir: string): string[] =>
  readdirSync(dir).flatMap((n) => {
    const path = join(dir, n);
    return statSync(path).isDirectory() ? filesIn(path) : [path];
  });
/** The bundled packs; live parts (a drawer, a door) stand still, as a part on a slot is drawn elsewhere. */
const packs = readdirSync(root)
  .map((n) => join(root, n))
  .filter((d) => statSync(d).isDirectory())
  .map((folder) => {
    const items = filesIn(folder)
      .filter((p) => p.endsWith(".json") && relative(folder, p).split(sep).length > 1)
      .map((p) => JSON.parse(readFileSync(p, "utf8")) as PackItem);
    for (const i of items) {
      delete (i as { slots?: unknown }).slots;
      for (const p of i.parts) delete (p as { bind?: unknown }).bind;
    }
    return { ...(JSON.parse(readFileSync(join(folder, "pack.json"), "utf8")) as object), bundled: true, items } as unknown as FurniturePack;
  });

/** The drawn triangles' areas and each one's colour. */
function drawn(type: string, size: readonly number[], colors?: Record<string, string>): { area: number[]; colour: string[] } {
  const b = new GeoBuffer();
  pushFurniture(b, new LineBuffer(), new GeoBuffer(), { id: "f", type, x: 0, z: 0, rotation: 0, w: size[0], d: size[1], h: size[2], variant: null, entity: null, power: null, colors } as never);
  const pos = (b as unknown as { p: ArrayLike<number> }).p;
  const area: number[] = [];
  const colour: string[] = [];
  for (let k = 0; k + 8 < pos.length; k += 9) {
    const u = [0, 1, 2].map((a) => pos[k + 3 + a] - pos[k + a]);
    const v = [0, 1, 2].map((a) => pos[k + 6 + a] - pos[k + a]);
    area.push(Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2);
    colour.push([b.c[k], b.c[k + 1], b.c[k + 2]].map((x) => x.toFixed(4)).join());
  }
  return { area, colour };
}

test("an item that offers colours changes by more than a trim line when all of them are set", () => {
  setPacks(packs);
  setNaturalPalette(true);
  setLightLook(true);
  setTrueColours(true);
  const dead: string[] = [];
  for (const p of packs) {
    // network and rack gear is the maker's own finish; only its brackets follow a colour
    if (/\.(unifi|it)$/.test(p.id)) continue;
    for (const i of p.items) {
      const type = packType(p.id, i.id);
      const roles = itemColourRoles(type);
      if (!roles.length) continue;
      const plain = drawn(type, i.size);
      const dyed = drawn(type, i.size, Object.fromEntries(roles.map((r) => [r, "#d12fb0"])));
      const total = plain.area.reduce((s, a) => s + a, 0);
      const changed = plain.area.reduce((s, a, k) => s + (plain.colour[k] !== dyed.colour[k] ? a : 0), 0);
      if (changed / total < 0.02) dead.push(`${type} ${((100 * changed) / total).toFixed(1)} %`);
    }
  }
  setPacks([]);
  assert.deepEqual(dead, []);
});
