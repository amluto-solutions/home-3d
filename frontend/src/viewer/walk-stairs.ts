// Changing floors in a walk: where one is on a stair (#270), and which floor lies above and below (#769). Plain maths,
// no 3D.
import type { Building, Floor, Vec2 } from "../model.ts";

export type Line = readonly [number, number, number][];

export interface StairSpot {
  /** Arc length along the steps (m), the distance from the line of the steps, and the height there (m above the lower floor). */
  s: number;
  dist: number;
  h: number;
}

/** Where a point lies on the way up a stair (nearest point of its line; `near` limits the search to arc lengths around it). */
export function stairSpot(pts: readonly [number, number, number][], p: Vec2, near?: number): StairSpot {
  let best: StairSpot = { s: 0, dist: Infinity, h: 0 };
  let acc = 0;
  for (let i = 0; i + 1 < pts.length; i++) {
    const [ax, ah, az] = pts[i];
    const [bx, bh, bz] = pts[i + 1];
    const dx = bx - ax;
    const dz = bz - az;
    const len = Math.hypot(dx, dz) || 1e-6;
    if (near === undefined || (acc + len >= near - 1.2 && acc <= near + 1.2)) {
      const t = Math.max(0, Math.min(1, ((p[0] - ax) * dx + (p[1] - az) * dz) / (len * len)));
      const dist = Math.hypot(p[0] - (ax + dx * t), p[1] - (az + dz * t));
      if (dist < best.dist) best = { s: acc + len * t, dist, h: ah + (bh - ah) * t };
    }
    acc += len;
  }
  return best;
}

export const stairLength = (pts: readonly [number, number, number][]) => pts.reduce((a, q, i) => (i ? a + Math.hypot(q[0] - pts[i - 1][0], q[2] - pts[i - 1][2]) : 0), 0);

/** The point of a stair's line at an arc length, the way up there (unit vector in plan) and how steep it is (rise per metre). */
export function lineAt(pts: Line, s: number): { p: Vec2; dir: Vec2; slope: number } {
  let acc = 0;
  for (let i = 0; i + 1 < pts.length; i++) {
    const [a, b] = [pts[i], pts[i + 1]];
    const len = Math.hypot(b[0] - a[0], b[2] - a[2]);
    if (len < 1e-6 || (acc + len < s && i + 2 < pts.length)) {
      acc += len;
      continue;
    }
    const dir: Vec2 = [(b[0] - a[0]) / len, (b[2] - a[2]) / len];
    const t = Math.max(0, Math.min(len, s - acc));
    return { p: [a[0] + dir[0] * t, a[2] + dir[1] * t], dir, slope: (b[1] - a[1]) / len };
  }
  const z = pts[pts.length - 1];
  return { p: [z[0], z[2]], dir: [0, 0], slope: 0 };
}

/** The floor above (1) or below (-1), as the floors with rooms lie over one another; null: none. */
export function nextFloor(b: Building, from: Floor, by: 1 | -1): Floor | null {
  const floors = b.floors.filter((f) => f === from || f.rooms.some((r) => r.points.length >= 3)).sort((x, y) => x.elevation - y.elevation);
  return floors[floors.indexOf(from) + by] ?? null;
}
