// The other floors of the building around a flat (public #7, ../flat-home.ts): a see-through block below it and one above,
// a line at each floor and the building's corners. Built once per plan; the one above fades as a roof does, when one
// comes near or opens a floor.

import { DoubleSide, Group, LineBasicMaterial, LineSegments, Mesh, MeshBasicMaterial } from "three";
import type { FlatBlock } from "../flat-home.ts";
import { signedArea } from "../model.ts";
import { ALWAYS, GeoBuffer, LineBuffer, pushPrism, shade } from "./geo.ts";
import { palette } from "./palette.ts";

const LOOK = palette({ side: 0x1a2447, top: 0x222e58, edge: 0x5b7cff, edgeAlpha: 0.4 }, { side: 0xd9d4cb, top: 0xe6e2da, edge: 0x6f7690, edgeAlpha: 0.35 });
/** How much of the blocks one sees. */
const SEEN = 0.34;

export interface FlatMesh {
  group: Group;
  /** The block above shows `over` (0 … 1), the whole thing `all`. */
  show(all: number, over: number): void;
  lines: LineBasicMaterial[];
  dispose(): void;
}

/** `dress` gives a material the look of the style shown (theme.ts). */
export function flatMesh(f: FlatBlock, dress: (m: MeshBasicMaterial | LineBasicMaterial, line: boolean) => unknown): FlatMesh {
  const group = new Group();
  const ring = signedArea(f.p) >= 0 ? f.p : [...f.p].reverse();
  const edge = shade(LOOK.edge, LOOK.edgeAlpha);
  const part = (span: [number, number] | null) => {
    if (!span) return null;
    const buf = new GeoBuffer();
    const lines = new LineBuffer();
    const [y0, y1] = span;
    pushPrism(buf, ring, y0, y1, LOOK.side, LOOK.top);
    const levels = Math.max(1, Math.round((y1 - y0) / f.each));
    ring.forEach((p, i) => {
      const q = ring[(i + 1) % ring.length];
      for (let k = 0; k <= levels; k++) {
        const y = y0 + ((y1 - y0) * k) / levels;
        lines.seg([p[0], y, p[1]], [q[0], y, q[1]], edge, ALWAYS);
      }
      lines.seg([p[0], y0, p[1]], [p[0], y1, p[1]], edge, ALWAYS);
    });
    const solid = new MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: SEEN, side: DoubleSide, forceSinglePass: true, depthWrite: false });
    const line = new LineBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false });
    dress(solid, false);
    dress(line, true);
    const [a, b] = [new Mesh(buf.geometry(), solid), new LineSegments(lines.geometry(), line)];
    a.renderOrder = b.renderOrder = 7;
    group.add(a, b);
    return { solid, line, meshes: [a, b] };
  };
  const [below, above] = [part(f.below), part(f.above)];
  const parts = [below, above].filter((x) => !!x);
  const set = (p: typeof below, o: number) => {
    if (!p) return;
    p.solid.opacity = SEEN * o;
    p.line.opacity = o;
    for (const m of p.meshes) m.visible = o > 0.02;
  };
  return {
    group,
    show(all, over) {
      set(below, all);
      set(above, all * over);
    },
    lines: parts.map((p) => p.line),
    dispose() {
      group.removeFromParent();
      for (const p of parts) {
        for (const m of p.meshes) m.geometry.dispose();
        p.solid.dispose();
        p.line.dispose();
      }
    },
  };
}
