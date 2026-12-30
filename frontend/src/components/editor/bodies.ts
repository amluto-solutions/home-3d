// The space an item takes, part by part. A small file of its own: placing a thing needs it when the editor opens
// (settle.ts), the rules about bad places (place-rules.ts) only later.

import { isSeatItem } from "../../item-profile.ts";
import type { Floor, Furniture, Vec2 } from "../../model.ts";
import { fitParts } from "../../pack-scale.ts";
import { mountBase, packInfo, packItem } from "../../packs.ts";

/** A plant or a tree counts up to this height only (m): leaves may touch what stands beside it. */
export const STEM = 0.3;

export type Box = readonly [x0: number, z0: number, x1: number, z1: number];
export interface Body {
  poly: Vec2[];
  box: Box;
  y0: number;
  y1: number;
}
export const boxOf = (p: readonly Vec2[]): Box => {
  let [x0, z0, x1, z1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [x, z] of p) [x0, z0, x1, z1] = [Math.min(x0, x), Math.min(z0, z), Math.max(x1, x), Math.max(z1, z)];
  return [x0, z0, x1, z1];
};
export const groupOf = (type: string): string => packInfo(type)?.group ?? "";

/** The space an item takes, part by part, where it stands. */
export function bodiesOf(floor: Floor, f: Furniture): Body[] {
  const base = mountBase(floor, f);
  const a = (f.rotation * Math.PI) / 180;
  const [c, s] = [Math.cos(a), Math.sin(a)];
  const mx = f.mirror ? -1 : 1;
  const body = (x: number, z: number, w: number, d: number, y0: number, y1: number, rot = 0): Body => {
    const r = (rot * Math.PI) / 180;
    const [rc, rs] = [Math.cos(r), Math.sin(r)];
    const poly = ([[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]] as Vec2[]).map(([u, v]): Vec2 => {
      const [px, pz] = [mx * (x + u * rc - v * rs), z + u * rs + v * rc];
      return [f.x + px * c - pz * s, f.z + px * s + pz * c];
    });
    return { poly, box: boxOf(poly), y0: base + y0, y1: base + y1 };
  };
  const { w, d, h } = f;
  const recipe = packItem(f.type);
  let out: Body[];
  // (nothing else stands under the seat of a chair: its slats and legs alone are too slim to meet anything)
  const seat = !!recipe && isSeatItem(f.type);
  if (recipe?.parts.length) out = fitParts(recipe, w, d, h).map((p) => body(p.x * w, p.z * d, p.w * w, p.d * d, seat && p.w * w > 0.25 && p.d * d > 0.25 ? 0 : p.y * h, (p.y + p.h) * h, p.rot));
  else if (f.type === "sofa_l" || f.type === "sofa_u") {
    // as deep as they are drawn (viewer/furniture.ts cornerSofa)
    const u = f.type === "sofa_u";
    const dep = Math.max(0.3, Math.min(0.95, d * 0.5, w * (u ? 0.34 : 0.45)));
    out = [body(0, (dep - d) / 2, w, dep, 0, h), ...(u ? [-1, 1] : [-1]).map((k) => body((k * (w - dep)) / 2, 0, dep, d, 0, h))];
  } else if (f.type === "corner_bench") out = [body(0, (0.5 - d) / 2, w, 0.5, 0, h), body((0.5 - w) / 2, 0, 0.5, d, 0, h)];
  // a table is free between its legs
  else if (/^(table|table_round|coffee_table|desk|worktop)$/.test(f.type))
    out = [body(0, 0, w, d, h - 0.06, h), ...(f.type === "worktop" ? [] : [[-1, -1], [1, -1], [1, 1], [-1, 1]]).map(([i, k]) => body((i * w) / 2.6, (k * d) / 2.6, 0.06, 0.06, 0, h))];
  // its top reaches over its front, for stools
  else if (f.type === "island") out = [body(0, 0, w, d, h - 0.06, h), body(0, -0.15, w - 0.1, Math.max(0.1, d - 0.3), 0, h)];
  // a seat, and a back over its rear side (viewer/furniture.ts chair, officeChair)
  else if (f.type === "chair" || f.type === "office_chair") {
    const [sits, back] = f.type === "chair" ? [Math.min(0.46, h * 0.52) + 0.04, 0.07 - d / 2] : [0.52, -0.3 * Math.min(w, d)];
    out = [body(0, 0, w, d, 0, Math.min(sits, h)), body(0, (back - d / 2) / 2, w, back + d / 2, Math.min(sits, h), h)];
  } else out = [body(0, 0, w, d, 0, h)];
  if (/^(plant|deco|vase)$/.test(groupOf(f.type)) || f.type === "plant") out = out.filter((b) => b.y0 < base + STEM);
  return out;
}
