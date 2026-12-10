// The space fittings take in a bathroom (#614): each fitting's footprint on the floor, and the space a person needs in
// front of it (UK guidance, BS 6465-2 and the Approved Documents: 700 mm in front of a WC and a basin, a 1100 × 700 mm
// space beside a bath to dry, 700 mm in front of a shower, 200 mm each side of a WC), as rectangles in a wall's frame
// and as rings in plan. Pure geometry, no DOM.

import type { Vec2 } from "../../model.ts";
import { depthOf, fitType, type Fitting } from "./fittings.ts";
import { wallPoint, type KRoom, type KWall } from "./room.ts";

/** A rectangle in a wall's frame: x along it (m), z into the room. */
export type Rect = [x0: number, x1: number, z0: number, z1: number];

/** The space a person needs at a fitting: in front of it (or beside it, a WC's elbows). */
export interface Zone {
  rect: Rect;
  kind: "front" | "side";
}

/** The rule's depth in front of a fitting (m), and the bath's drying space along it. */
export const FRONT = 0.7;
export const BATH_SPACE = 1.1;
export const WC_HALF = 0.4;

/** Where a fitting stands: along its wall, and whether it stands in the corner at its left or right end. */
export interface Spot {
  x0: number;
  x1: number;
  corner?: "left" | "right";
}

/** A fitting's footprint in its wall's frame. */
export function footprint(f: Fitting, at: Spot): Rect {
  return [at.x0, at.x1, 0, depthOf(f)];
}

/** The WC's middle along the wall (a combination unit has its WC at its left). */
export function wcMiddle(f: Fitting, at: Spot): number {
  return f.type === "combo" ? at.x0 + 0.25 : (at.x0 + at.x1) / 2;
}

/**
 * The spaces a fitting needs (in its wall's frame). A bath's drying space may be anywhere along its front: `bathAt`
 * says where (its left end along the bath, m); without it, the bath's middle.
 */
export function zones(f: Fitting, at: Spot, bathAt?: number): Zone[] {
  const t = fitType(f.type);
  if (!t) return [];
  const d = depthOf(f);
  const w = at.x1 - at.x0;
  if (t.corner) {
    // the front of a corner fitting faces the room across the corner: the space stands off its curved front
    const k = 0.62 * w;
    return [{ kind: "front", rect: at.corner === "right" ? [at.x0 - 0.35, at.x1 - 0.35 * w, k, k + FRONT] : [at.x0 + 0.35 * w, at.x1 + 0.35, k, k + FRONT] }];
  }
  switch (t.kind) {
    case "wc": {
      const c = wcMiddle(f, at);
      const out: Zone[] = [{ kind: "front", rect: [c - WC_HALF, c + WC_HALF, d, d + FRONT] }];
      if (f.type !== "combo") out.push({ kind: "side", rect: [c - WC_HALF, c + WC_HALF, 0.05, d] });
      if (f.type === "combo") out.push({ kind: "front", rect: [at.x0 + 0.5, Math.max(at.x1, at.x0 + 1.1), 0.46, 0.46 + FRONT] });
      return out;
    }
    case "basin": {
      const c = (at.x0 + at.x1) / 2;
      const half = Math.max(w + 0.2, 0.8) / 2;
      return [{ kind: "front", rect: [c - half, c + half, d, d + FRONT] }];
    }
    case "bath": {
      const x = bathAt ?? (at.x0 + at.x1) / 2 - BATH_SPACE / 2;
      return [{ kind: "front", rect: [x, x + BATH_SPACE, d, d + FRONT] }];
    }
    case "shower": {
      const c = (at.x0 + at.x1) / 2;
      const half = Math.min(w, 0.9) / 2;
      return [{ kind: "front", rect: [c - half, c + half, d, d + FRONT] }];
    }
    default:
      return [];
  }
}

/** Where a bath's drying space may go along it (its left ends), the best first: its two ends and its middle. */
export function bathSpots(at: Spot): number[] {
  const w = at.x1 - at.x0;
  if (w <= BATH_SPACE) return [at.x0 + w / 2 - BATH_SPACE / 2];
  return [at.x0 + w / 2 - BATH_SPACE / 2, at.x0, at.x1 - BATH_SPACE];
}

/** A rectangle of a wall's frame as a ring in plan. */
export function ring(w: Pick<KWall, "p0" | "ex" | "n">, r: Rect): Vec2[] {
  const [x0, x1, z0, z1] = r;
  return [wallPoint(w, x0, z0), wallPoint(w, x1, z0), wallPoint(w, x1, z1), wallPoint(w, x0, z1)];
}

/** Do two convex rings overlap by more than `by` (m)? Rings that only touch do not. */
export function overlap(a: readonly Vec2[], b: readonly Vec2[], by = 0.003): boolean {
  for (const poly of [a, b]) {
    for (let i = 0; i < poly.length; i++) {
      const p = poly[i];
      const q = poly[(i + 1) % poly.length];
      const ax: Vec2 = [q[1] - p[1], p[0] - q[0]];
      const l = Math.hypot(ax[0], ax[1]);
      if (l < 1e-9) continue;
      const proj = (r: readonly Vec2[]) => r.map((v) => (v[0] * ax[0] + v[1] * ax[1]) / l);
      const pa = proj(a);
      const pb = proj(b);
      if (Math.max(...pa) <= Math.min(...pb) + by || Math.max(...pb) <= Math.min(...pa) + by) return false;
    }
  }
  return true;
}

function inside(pt: Vec2, poly: readonly Vec2[]): boolean {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i];
    const [xj, zj] = poly[j];
    if (zi > pt[1] !== zj > pt[1] && pt[0] < ((xj - xi) * (pt[1] - zi)) / (zj - zi) + xi) c = !c;
  }
  return c;
}

/** Is a rectangle of a wall's frame inside the room (its corners inside, no corner of the room inside it)? */
export function inRoom(room: Pick<KRoom, "outline">, w: Pick<KWall, "p0" | "ex" | "n">, r: Rect): boolean {
  const e = 0.004;
  const inner = ring(w, [r[0] + e, r[1] - e, Math.max(r[2], 0) + e, r[3] - e]);
  if (!inner.every((p) => inside(p, room.outline))) return false;
  return !room.outline.some((p) => inside(p, inner));
}

/** How deep the free space in front of a rectangle reaches (m, up to `max`): before it meets a ring or leaves the room. */
export function freeDepth(room: Pick<KRoom, "outline">, w: Pick<KWall, "p0" | "ex" | "n">, r: Rect, obstacles: readonly Vec2[][], max = 1.5): number {
  let d = 0;
  for (let k = 0.05; k <= max + 1e-9; k += 0.05) {
    const rr: Rect = [r[0], r[1], r[2], r[2] + k];
    if (!inRoom(room, w, rr) || obstacles.some((o) => overlap(ring(w, rr), o))) break;
    d = k;
  }
  return Math.round(d * 1000);
}
