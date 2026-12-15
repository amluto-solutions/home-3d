// The house as plain triangles for GLB and STL (#634): read from the geometry the 3D view already built (walls with
// their openings cut, floors, the roof, the window and door frames, the glass and, if wanted, the furniture). Nothing
// is modelled twice and the 3D bundle carries no export code: the view's floors and roof are read as they are.
//
// The walls' geometry carries a "fold" value per vertex (viewer/build.ts): the cut view's edges and the caps at the cut
// height (kinds 1 and 3) only show while a wall is cut, so they are left out; the upper and lower parts make the wall.

import type { Floor } from "../model.ts";
import { markOf, WALL_TINT } from "../viewer/palette.ts";

/** What the export reads of a three.js geometry (the view's own; no three.js here). */
export interface GeoLike {
  attributes: Record<string, { array: ArrayLike<number>; itemSize: number; count: number } | undefined>;
  index?: { array: ArrayLike<number>; count: number } | null;
}
interface GeoSource {
  geometry(): GeoLike;
  count: number;
}
/** What the export reads of the 3D view: its floors and roof (private fields, read at run time). */
export interface ViewerParts {
  floors: {
    floor: Floor;
    geo: { floor: GeoLike; walls: GeoLike; furnitureTris: { start: number; end: number }[] };
    framesMesh?: { geometry: GeoLike };
    blindsMesh?: { geometry: GeoLike };
    glassMesh?: { geometry: GeoLike };
  }[];
  roofGeos?: { floor: Floor; base: number; solid: GeoSource; glass: GeoSource; cheeks?: GeoSource; win?: { solid: GeoSource; glass: GeoSource }; winRoof?: { solid: GeoSource; glass: GeoSource } }[];
}

export type PartKind = "walls" | "floors" | "openings" | "glass" | "furniture" | "roof";

/** Triangles of one kind on one floor, in metres (x east-ish, y up, z as the plan), not indexed. */
export interface HousePart {
  /** The floor's name, or "Roof". */
  group: string;
  kind: PartKind;
  positions: Float32Array;
  /** Linear RGB per vertex (0..1). */
  colors: Float32Array;
}

export interface HouseMeshOptions {
  /** Only these floors (null: all). */
  floors: string[] | null;
  furniture: boolean;
  roof: boolean;
  /** The roof group's name. */
  roofName: string;
}

const AREA_MIN = 1e-10;

/** Collects triangles: `keep(t)` decides per triangle (index in the geometry), `dy` lifts them. */
class Collector {
  p: number[] = [];
  c: number[] = [];
  add(g: GeoLike | undefined | null, dy: number, keep: (tri: number) => boolean = () => true): void {
    const pos = g?.attributes.position;
    if (!g || !pos) return;
    const col = g.attributes.color;
    const fold = g.attributes.fold;
    const idx = g.index?.array;
    const count = idx ? g.index!.count : pos.count;
    const P = pos.array;
    const vertex = (i: number) => (idx ? idx[i] : i);
    for (let t = 0; t * 3 + 2 < count; t++) {
      if (!keep(t)) continue;
      const v = [vertex(t * 3), vertex(t * 3 + 1), vertex(t * 3 + 2)];
      if (fold) {
        const f = fold.array[v[0]];
        // the cut view's edges (16-31) and caps (48-63)
        if ((f >= 16 && f < 32) || (f >= 48 && f < 64)) continue;
      }
      const a = v.map((i) => [P[i * 3], P[i * 3 + 1] + dy, P[i * 3 + 2]]);
      const ux = a[1][0] - a[0][0];
      const uy = a[1][1] - a[0][1];
      const uz = a[1][2] - a[0][2];
      const vx = a[2][0] - a[0][0];
      const vy = a[2][1] - a[0][1];
      const vz = a[2][2] - a[0][2];
      const nx = uy * vz - uz * vy;
      const ny = uz * vx - ux * vz;
      const nz = ux * vy - uy * vx;
      // collapsed (a hidden item) or a line drawn as a sliver: nothing to print
      if (nx * nx + ny * ny + nz * nz < AREA_MIN) continue;
      if (a.some((q) => q.some((x) => !Number.isFinite(x)))) continue;
      for (const q of a) this.p.push(q[0], q[1], q[2]);
      for (const i of v) {
        // an own wall, roof or floor colour is marked by an offset (viewer/palette.ts): off it comes, or it exports white (#644)
        const mark = col ? markOf(col.array[i * col.itemSize]) * WALL_TINT : 0;
        for (let k = 0; k < 3; k++) this.c.push(col ? Math.min(1, Math.max(0, col.array[i * col.itemSize + k] - mark)) : 0.8);
      }
    }
  }
  part(group: string, kind: PartKind): HousePart | null {
    return this.p.length ? { group, kind, positions: new Float32Array(this.p), colors: new Float32Array(this.c) } : null;
  }
}

/** The house's parts, floor by floor, then the roof. */
export function houseParts(v: ViewerParts, opt: HouseMeshOptions): HousePart[] {
  const out: HousePart[] = [];
  const push = (p: HousePart | null) => p && out.push(p);
  const floors = v.floors.filter((fv) => !opt.floors || opt.floors.includes(fv.floor.id)).sort((a, b) => a.floor.elevation - b.floor.elevation);
  for (const fv of floors) {
    const dy = fv.floor.elevation;
    const name = fv.floor.name;
    const ranges = fv.geo.furnitureTris ?? [];
    const inItem = (t: number) => ranges.some((r) => t >= r.start && t < r.end);
    const floor = new Collector();
    floor.add(fv.geo.floor, dy);
    push(floor.part(name, "floors"));
    const walls = new Collector();
    walls.add(fv.geo.walls, dy, (t) => !inItem(t));
    push(walls.part(name, "walls"));
    const frames = new Collector();
    frames.add(fv.framesMesh?.geometry, dy);
    frames.add(fv.blindsMesh?.geometry, dy);
    push(frames.part(name, "openings"));
    const glass = new Collector();
    glass.add(fv.glassMesh?.geometry, dy);
    push(glass.part(name, "glass"));
    if (opt.furniture && ranges.length) {
      const items = new Collector();
      items.add(fv.geo.walls, dy, inItem);
      push(items.part(name, "furniture"));
    }
  }
  if (opt.roof) {
    const roof = new Collector();
    const glass = new Collector();
    const shown = new Set(floors.map((fv) => fv.floor.id));
    for (const r of v.roofGeos ?? []) {
      // a roof part sits on a floor: with some floors chosen, only theirs
      if (opt.floors && !shown.has(r.floor.id)) continue;
      const dy = r.floor.elevation + r.base;
      for (const s of [r.solid, r.cheeks, r.win?.solid, r.winRoof?.solid]) if (s?.count) roof.add(s.geometry(), dy);
      for (const s of [r.glass, r.win?.glass, r.winRoof?.glass]) if (s?.count) glass.add(s.geometry(), dy);
    }
    push(roof.part(opt.roofName, "roof"));
    push(glass.part(opt.roofName, "glass"));
  }
  return out;
}

/** How many triangles the parts hold. */
export const triangleCount = (parts: readonly HousePart[]): number => parts.reduce((n, p) => n + p.positions.length / 9, 0);
