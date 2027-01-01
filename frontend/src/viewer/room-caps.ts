// What closes the open room's cut walls (#869). The shader takes the walls before the room away, spot by spot: what was
// left was a hollow kerb with a ragged rim, and at each corner a look into the hollow wall beside it, with crumbs of the
// colours behind. So each wall that went gets one flat top at the height of its kerb, a face on its far side and a sill
// in its doorways, and each wall that stays gets a clean end where the one before it was cut.
import type { Color } from "three";
import { slopeTop } from "../geometry/walls.ts";
import type { Vec2 } from "../model.ts";
import { NEON, type FloorGeometry } from "./build.ts";
import { CAPPED, GeoBuffer, LOWER_OFFSET, shade } from "./geo.ts";
import type { RoomGround } from "./room-ground.ts";

/** The height of the kerb: a hair above where focus.ts cuts the walls (0.1), or their rims show through. */
const KERB = 0.103;
/** The height of a doorway's sill: over the light on the floors (LIFT in lighting.ts), half of which was the other room's. */
const SILL = 0.021;
/** Where a side wall ends before the one that went, from that one's inner face (focus.ts FRONT cuts at 0.05), and how thick its end is. */
const END = 0.044;
const THICK = 0.018;
/** The caps stand this much out of the walls, so that no edge of a wall shows through. */
const OVER = 0.003;
/** Two caps that meet lie this far over each other: no light between them. */
const LAP = 0.012;
/** They go with no wall bucket: the last one is never glass. */
const FOLD = LOWER_OFFSET + 15 + CAPPED;

/** The caps for the walls of an open room that stand before it now (`front`: one bit each); in the colours of the look that is set (palette.ts). */
export function roomCaps(ground: RoomGround, front: number, geo: Pick<FloorGeometry, "walls2d" | "openings" | "roofUnder">, height: number): GeoBuffer {
  const { walls2d: walls, openings } = geo;
  const buf = new GeoBuffer();
  const colours = { top: shade(NEON.wallTop, 1), side: shade(NEON.wallTop, 0.8), sill: shade(NEON.slab, 0.85) };
  const quad = (a: number[], b: number[], c: number[], d: number[], col: Color) => {
    // both sides: which one is seen depends on where the camera stands
    buf.tri(a, b, c, col, col, col, undefined, FOLD);
    buf.tri(a, c, d, col, col, col, undefined, FOLD);
    buf.tri(a, c, b, col, col, col, undefined, FOLD);
    buf.tri(a, d, c, col, col, col, undefined, FOLD);
  };
  const goes = (i: number) => i >= 0 && i < 31 && (front & (1 << i)) !== 0;
  ground.walls.forEach((w, i) => {
    const len = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]);
    const d: Vec2 = [(w.b[0] - w.a[0]) / len, (w.b[1] - w.a[1]) / len];
    /** A spot of the wall: `u` along it, `v` across it (away from the room), `y` up. */
    const at = (u: number, v: number, y: number) => [w.a[0] + d[0] * u + w.n[0] * v, y, w.a[1] + d[1] * u + w.n[1] * v];
    const [inn, out] = [-w.inn, w.out + OVER];
    if (goes(i)) {
      // doors and windows down to the floor: a sill there, the kerb on both sides of it
      const gaps = openings.flatMap((o): [number, number][] => {
        if (o.sill > 0.05) return [];
        const [x, z] = [o.start[0] - w.a[0], o.start[1] - w.a[1]];
        if (Math.abs(x * w.n[0] + z * w.n[1]) > 0.02 || Math.abs(o.axis[0] * w.n[0] + o.axis[1] * w.n[1]) > 0.02) return [];
        const u0 = x * d[0] + z * d[1];
        const u1 = u0 + o.width * (o.axis[0] * d[0] + o.axis[1] * d[1]);
        const [s0, s1] = [Math.max(0, Math.min(u0, u1)), Math.min(len, Math.max(u0, u1))];
        return s1 - s0 > 0.05 ? [[s0, s1]] : [];
      }).sort((a, b) => a[0] - b[0]);
      /** From one end to the other; at a corner the cut goes to where the faces of both walls meet. */
      const strip = (u0: number | null, u1: number | null, y: number, top: Color) => {
        // (the other wall's far face stands OVER out as well: without that a hair of light shows along the corner)
        const [a0, a1] = u0 === null ? [w.shortA, -w.pastA - OVER] : [u0, u0];
        const [b0, b1] = u1 === null ? [len - w.shortB, len + w.pastB + OVER] : [u1, u1];
        quad(at(a0, inn, y), at(b0, inn, y), at(b1, out, y), at(a1, out, y), top);
        quad(at(a1, out, 0), at(b1, out, 0), at(b1, out, y), at(a1, out, y), colours.side);
        // (at a doorway a hair before the wall's own end, which has the colour of its room)
        for (const [u, end] of [[u0, a0 - OVER], [u1, b0 + OVER]] as const) if (u !== null) quad(at(end, inn, 0), at(end, out, 0), at(end, out, y), at(end, inn, y), colours.side);
      };
      let from: number | null = null;
      for (const [s0, s1] of gaps) {
        if (s0 > (from ?? w.shortA) + 0.02) strip(from, s0, KERB, colours.top);
        quad(at(s0, inn, SILL), at(s1, inn, SILL), at(s1, out, SILL), at(s0, out, SILL), colours.sill);
        for (const v of [inn, out]) quad(at(s0, v, 0), at(s1, v, 0), at(s1, v, SILL), at(s0, v, SILL), colours.sill);
        from = s1;
      }
      if ((from ?? 0) < len - Math.max(0, w.shortB) - 0.02) strip(from, null, KERB, colours.top);
      return;
    }
    const wall = walls[w.index];
    if (!wall) return;
    for (const [next, u, way, edge] of [[w.nextA, w.shortA + END, 1, -w.pastA], [w.nextB, len - w.shortB - END, -1, len + w.pastB]] as const) {
      if (!goes(next)) continue;
      // the kerb goes round the corner up to that end
      const [seam, far] = [u - way * (END + LAP), edge - way * LAP];
      quad(at(u, inn, KERB), at(u, out, KERB), at(far, out, KERB), at(seam, inn, KERB), colours.top);
      quad(at(u, out, 0), at(edge, out, 0), at(edge, out, KERB), at(u, out, KERB), colours.side);
      // up to the wall's own top there: straight, sloping, or under the roof
      const top = (v: number) => {
        const [x, , z] = at(u, v, 0) as [number, number, number];
        // (the outer face can stand just past the roof's edge: the roof beside it counts, or a spike stood up at the corner)
        let roof = geo.roofUnder?.(x, z) ?? null;
        for (let back = 0.05; roof === null && geo.roofUnder && back < out - inn; back += 0.05) {
          const [bx, , bz] = at(u, v - back, 0) as [number, number, number];
          const [cx, , cz] = at(u + way * back, v, 0) as [number, number, number];
          roof = geo.roofUnder(cx, cz) ?? geo.roofUnder(bx, bz);
        }
        return Math.min(wall.slope ? slopeTop(wall.slope, x, z) : (wall.height ?? height), roof ?? Infinity) + OVER;
      };
      const [v0, v1, u1] = [inn - OVER, out, u + way * THICK];
      const [t0, t1] = [top(v0), top(v1)];
      if (Math.min(t0, t1) <= KERB) continue;
      quad(at(u, v0, KERB), at(u, v1, KERB), at(u, v1, t1), at(u, v0, t0), colours.top);
      quad(at(u, v0, KERB), at(u1, v0, KERB), at(u1, v0, t0), at(u, v0, t0), colours.top);
      quad(at(u, v1, KERB), at(u1, v1, KERB), at(u1, v1, t1), at(u, v1, t1), colours.top);
      quad(at(u, v0, t0), at(u1, v0, t0), at(u1, v1, t1), at(u, v1, t1), colours.top);
    }
  });
  return buf;
}
