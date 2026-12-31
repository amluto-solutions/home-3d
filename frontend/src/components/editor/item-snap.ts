// Where a dragged item wants to stand: the one rule of the plan (pointer.ts) and the 3D house (editor3d/move.ts, #907).
// The room's centre lines and other items' edges and centres first (#143), an axis no guide takes goes on the grid; near
// a wall its back (or a side) turns to it and it sits flush; then flush against the pieces beside it, on the axes the
// wall left alone. Pure.

import type { Floor, Furniture } from "../../model.ts";
import type { Fit } from "../../geometry/cover-fit.ts";
import { coverKit } from "./lazy.ts";
import { NEIGHBOUR_SNAP, snapToNeighbours, snapToWall } from "../../geometry/snap.ts";
import { halfSize, snapPoint, type AlignLines, type Guide } from "../../geometry/snap-guides.ts";
import { neighbourPieces } from "../../packs.ts";
import { round } from "./helpers.ts";

export interface SnapRules {
  grid: number;
  /** No snapping, to the centimetre (Shift, Alt or the snap switch). */
  free: boolean;
  /** The floor's alignment lines without the item's own (alignLinesFor), gathered once per drag. */
  lines: AlignLines;
  /** How near a guide takes it (m): snapTolerance of the pixels a metre has. */
  tolerance: number;
  wallInterior: number;
  wallExterior: number;
}

export interface ItemSpot extends Partial<Fit> {
  x: number;
  z: number;
  rotation: number;
  /** The guides that hold it there. */
  guides: Guide[];
}

/** The place for item `f` of `floor` (as it was when the drag began) when it is pulled to (rx, rz). */
export function itemSpot(floor: Floor, f: Furniture, rx: number, rz: number, rules: SnapRules): ItemSpot {
  const { free } = rules;
  if (!free) {
    const own = coverKit()?.hungSpot(floor, f, rx, rz, { wall_interior: rules.wallInterior, wall_exterior: rules.wallExterior });
    if (own) return { ...own, guides: [] };
  }
  const g = free ? 0.01 : rules.grid;
  const aligned = free ? null : snapPoint([rx, rz], halfSize(f), rules.lines, rules.tolerance);
  let x = aligned?.x ? round(aligned.p[0]) : round(Math.round(rx / g) * g);
  let z = aligned?.z ? round(aligned.p[1]) : round(Math.round(rz / g) * g);
  let rotation = f.rotation;
  const gx = x;
  const gz = z;
  const snap = free ? null : snapToWall(floor, { ...f, x, z }, rules.wallInterior);
  if (snap) ({ x, z, rotation } = snap);
  if (!free) {
    const open = { x: !snap || Math.abs(snap.x - gx) < 0.0005, z: !snap || Math.abs(snap.z - gz) < 0.0005 };
    if (open.x || open.z) [x, z] = snapToNeighbours({ ...f, rotation }, x, z, neighbourPieces(floor, f), Math.max(NEIGHBOUR_SNAP, g / 2), open);
  }
  // a wall that pulled the item off a guide drops that guide
  const guides = aligned?.guides.filter((q) => Math.abs(q.axis === "x" ? x - aligned.p[0] : z - aligned.p[1]) < 0.002) ?? [];
  return { x, z, rotation, guides };
}
