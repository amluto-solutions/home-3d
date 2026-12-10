// A bathroom's wall tiles (#614): how high each wall is tiled along its length, and the tiled rectangles round its doors
// and windows. Splashback tiles go behind the wet fittings only (a shower to the ceiling, a bath to 600 mm over its rim,
// or to the ceiling with a shower over it, a basin to 300 mm over its top); half tiling is 1200 mm all along the wall,
// full tiling to the ceiling, with the splashback still going higher where it does. Pure logic, no DOM.

import { fitType, SIZES, tapsOf } from "./fittings.ts";
import type { Tiling } from "./params.ts";
import { placed, type BathroomPlan, type WallPlan } from "./plan.ts";

/** A tiled rectangle on a wall (m along it from its left end, and up). */
export interface TileRect {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}

/** Half tiling's height. */
export const HALF = 1.2;

/** A wall's tiling when it follows the fittings: full beside a shower, half beside a bath, splashbacks, else none. */
export function autoTiling(wp: WallPlan): Exclude<Tiling, "auto"> {
  const fits = placed(wp, "floor");
  const kinds = fits.map((f) => fitType(f.type)?.kind);
  if (kinds.includes("shower") || fits.some((f) => fitType(f.type)?.kind === "bath" && (f.type === "bath_p" || tapsOf(f) === "shower"))) return "full";
  if (kinds.includes("bath")) return "half";
  if (kinds.includes("basin") || fits.some((f) => f.type === "combo") || wp.block.left || wp.block.right) return "splash";
  return "none";
}

/** The level a wall is tiled to, as chosen (its own, else the form's; auto follows its fittings). */
export function tilingOf(wp: WallPlan): Exclude<Tiling, "auto"> {
  return wp.tiles.level === "auto" ? autoTiling(wp) : wp.tiles.level;
}

/** The height tiled behind each wet fitting of a wall (and the end of a bath or shower of the next wall in a corner). */
function splashes(wp: WallPlan, ceiling: number): { x0: number; x1: number; y: number; from: number }[] {
  const out: { x0: number; x1: number; y: number; from: number }[] = [];
  const wet = (type: string, taps: string | null): number => {
    const t = fitType(type);
    if (t?.kind === "shower") return ceiling;
    if (t?.kind === "bath") return type === "bath_p" || taps === "shower" ? ceiling : SIZES.bathTop + 0.6;
    if (t?.kind === "basin" || type === "combo") return SIZES.basinTop + 0.3;
    return 0;
  };
  for (const f of placed(wp, "floor")) {
    const y = wet(f.type, tapsOf(f));
    if (!y) continue;
    const t = fitType(f.type);
    const pad = t?.kind === "basin" || f.type === "combo" ? 0.05 : 0;
    // a basin's splashback starts a little under its rim; a bath's and a shower's tiles from the floor
    out.push({ x0: f.type === "combo" ? f.x0 + 0.5 : f.x0 - pad, x1: f.x1 + pad, y, from: pad ? SIZES.basinTop - 0.1 : 0 });
  }
  const L = wp.wall.length;
  if (wp.block.left) {
    const y = wet(wp.block.left.type, null);
    if (y) out.push({ x0: 0, x1: wp.block.left.depth, y: Math.max(y, fitType(wp.block.left.type)?.kind === "bath" ? SIZES.bathTop + 0.6 : y), from: 0 });
  }
  if (wp.block.right) {
    const y = wet(wp.block.right.type, null);
    if (y) out.push({ x0: L - wp.block.right.depth, x1: L, y, from: 0 });
  }
  return out;
}

/** The tiled rectangles of a wall, round its doors and windows. */
export function tileRects(plan: BathroomPlan, wp: WallPlan): TileRect[] {
  const level = tilingOf(wp);
  if (level === "none") return [];
  const ceiling = plan.room.ceiling;
  const L = wp.wall.length;
  const base = level === "full" ? ceiling : level === "half" ? HALF : 0;
  const zones = splashes(wp, ceiling).map((z) => ({ ...z, x0: Math.max(0, z.x0), x1: Math.min(L, z.x1) })).filter((z) => z.x1 > z.x0 + 0.01);
  const opens = wp.wall.openings.map((o) => ({ x0: Math.max(0, o.s0), x1: Math.min(L, o.s1), y0: o.y0, y1: o.y1, door: o.kind === "door" }));
  const cuts = new Set<number>([0, L]);
  for (const z of zones) cuts.add(z.x0).add(z.x1);
  for (const o of opens) cuts.add(o.x0).add(o.x1);
  const xs = [...cuts].filter((x) => x >= 0 && x <= L).sort((a, b) => a - b);
  const out: TileRect[] = [];
  for (let i = 1; i < xs.length; i++) {
    const [x0, x1] = [xs[i - 1], xs[i]];
    if (x1 - x0 < 0.005) continue;
    const m = (x0 + x1) / 2;
    const here = zones.filter((z) => z.x0 <= m && z.x1 >= m);
    const h = Math.min(ceiling, Math.max(base, ...here.map((z) => z.y)));
    if (h < 0.01) continue;
    // up the wall from the floor (or from under a basin's rim where only a splashback is tiled), round the openings
    let y = base > 0 || !here.length ? 0 : Math.min(...here.map((z) => z.from));
    for (const o of opens.filter((o) => o.x0 <= m && o.x1 >= m).sort((a, b) => a.y0 - b.y0)) {
      if (o.y0 > y + 0.005) out.push({ x0, x1, y0: y, y1: Math.min(h, o.y0) });
      y = Math.max(y, o.y1);
      if (y >= h) break;
    }
    if (h > y + 0.005) out.push({ x0, x1, y0: y, y1: h });
  }
  // neighbouring rectangles at the same heights as one
  const merged: TileRect[] = [];
  for (const r of out.filter((r) => r.y1 > r.y0 + 0.005)) {
    const prev = merged.find((q) => Math.abs(q.x1 - r.x0) < 1e-6 && Math.abs(q.y0 - r.y0) < 1e-6 && Math.abs(q.y1 - r.y1) < 1e-6);
    if (prev) prev.x1 = r.x1;
    else merged.push({ ...r });
  }
  return merged;
}

/** The tiled area of the whole bathroom (m², walls only). */
export function tiledArea(plan: BathroomPlan): number {
  return plan.walls.reduce((s, wp) => s + tileRects(plan, wp).reduce((a, r) => a + (r.x1 - r.x0) * (r.y1 - r.y0), 0), 0);
}
