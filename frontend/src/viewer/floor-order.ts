// The order a new home's floors are built in, one per frame (#131): the open floor first (the ground floor in the
// whole-house view), then the others from the nearest; of two as near, the upper one (it covers the lower one).

import { pointInPolygon, type Building, type Floor, type Vec2 } from "../model.ts";
import { groundFloor } from "../solar.ts";

/**
 * Whether a lower floor lies under the open one, so it shows as its dim reference. In a split-level house the rooms next
 * door may start lower and end higher than the open floor: they stand beside it, and their walls rose as ghosts round its
 * rooms (#687). A lower floor with any room under the open one's (a tall hall with a gallery) still counts as under it.
 */
export function liesUnder(open: Floor, lower: Floor): boolean {
  if (lower.elevation + lower.height <= open.elevation + 0.3) return true;
  const rooms = (f: Floor) => f.rooms.filter((r) => r.points.length >= 3).map((r) => r.points);
  const mine = rooms(open);
  const theirs = rooms(lower);
  if (!mine.length || !theirs.length) return true;
  const pts = mine.flat();
  const [x0, z0] = [0, 1].map((k) => Math.min(...pts.map((p) => p[k])));
  const [x1, z1] = [0, 1].map((k) => Math.max(...pts.map((p) => p[k])));
  // a grid over the open floor: more than a sliver (rooms drawn a few centimetres into each other) in both
  let own = 0;
  let both = 0;
  for (let i = 0; i < 20; i++)
    for (let j = 0; j < 20; j++) {
      const p: Vec2 = [x0 + ((x1 - x0) * (i + 0.5)) / 20, z0 + ((z1 - z0) * (j + 0.5)) / 20];
      if (!mine.some((r) => pointInPolygon(p, r))) continue;
      own++;
      if (theirs.some((r) => pointInPolygon(p, r))) both++;
    }
  return both > own * 0.05;
}

export function buildOrder(b: Building, floorId: string | null): string[] {
  const first = b.floors.find((f) => f.id === floorId) ?? groundFloor(b);
  const at = first?.elevation ?? 0;
  return [...b.floors]
    .sort((p, q) => (p === first ? -1 : q === first ? 1 : Math.abs(p.elevation - at) - Math.abs(q.elevation - at) || q.elevation - p.elevation))
    .map((f) => f.id);
}
