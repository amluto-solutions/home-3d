// Lines and filled shapes on the floor or on a wall of the 3D house (#907): an outline of the chosen room, a guide, the
// place where an item would stand. A line is as wide on the screen as asked for, near and far.

import type { Mesh } from "three";
import { triangulate } from "../../radar.ts";
import type { House } from "./house.ts";

export type P3 = readonly [number, number, number];

export interface Mark {
  /** Plan points (x, z) on the floor, or points (x, y, z) anywhere, in one plane. */
  points: readonly (readonly [number, number] | P3)[];
  /** A closed outline (default) or an open line. */
  open?: boolean;
  /** A CSS colour; default: the editor's accent. */
  color?: string;
  /** Width of the line (px); 0: no line. */
  width?: number;
  /** How strong the inside is filled (0..1); default none. */
  fill?: number;
  /** Dashes this long (px). */
  dash?: number;
  /** Behind walls and furniture it does not show; default: it shines through. */
  behind?: boolean;
}

const LIFT = 0.015;
type V = [number, number, number];
const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: V): V => {
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

/** The triangles of a line of width `w` along the points, and of its filling (metres). Pure. */
export function markTriangles(mark: Pick<Mark, "points" | "open" | "fill">, w: number, dash = 0): { line: number[]; fill: number[] } {
  const pts = mark.points.map((p): V => (p.length === 3 ? [p[0], p[1], p[2]] : [p[0], LIFT, p[1]]));
  const line: number[] = [];
  const fill: number[] = [];
  if (pts.length < 2) return { line, fill };
  // the plane the points lie in (Newell); a straight line lies on the floor, or stands when it goes up
  const n: V = [0, 0, 0];
  pts.forEach((a, i) => {
    const b = pts[(i + 1) % pts.length];
    n[0] += (a[1] - b[1]) * (a[2] + b[2]);
    n[1] += (a[2] - b[2]) * (a[0] + b[0]);
    n[2] += (a[0] - b[0]) * (a[1] + b[1]);
  });
  const normal: V = Math.hypot(...n) > 1e-6 ? unit(n) : pts.some((p) => Math.abs(p[1] - pts[0][1]) > 1e-3) ? [0, 0, 1] : [0, 1, 0];
  if (w > 0)
    for (let i = 0; i < pts.length - (mark.open ? 1 : 0); i++) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      const len = Math.hypot(...sub(b, a));
      if (len < 1e-4) continue;
      const u = unit(sub(b, a));
      const side = unit(cross(normal, u));
      const step = dash > 0 ? dash : len;
      for (let s = 0; s < len - 1e-6; s += dash > 0 ? 2 * step : step) {
        // a corner is filled by letting each side run on by half its width
        const [s0, s1] = [dash > 0 ? s : -w / 2, dash > 0 ? Math.min(len, s + step) : len + w / 2];
        const at = (t: number, k: number): V => [a[0] + u[0] * t + (side[0] * k * w) / 2, a[1] + u[1] * t + (side[1] * k * w) / 2, a[2] + u[2] * t + (side[2] * k * w) / 2];
        const [p, q, r, t] = [at(s0, 1), at(s0, -1), at(s1, -1), at(s1, 1)];
        line.push(...p, ...q, ...r, ...p, ...r, ...t);
      }
    }
  if (mark.fill && pts.length > 2) {
    // flattened along the axis the plane looks at most
    const k = [0, 1, 2].reduce((m, i) => (Math.abs(normal[i]) > Math.abs(normal[m]) ? i : m), 0);
    const [i, j] = [0, 1, 2].filter((x) => x !== k);
    for (const t of triangulate(pts.map((p) => [p[i], p[j]] as [number, number]))) fill.push(...pts[t]);
  }
  return { line, fill };
}

export class Marks {
  private readonly shown = new Map<string, { mark: Mark; meshes: Mesh[] }>();
  private readonly h: House;
  private perPx = 0;

  constructor(h: House) {
    this.h = h;
  }

  /** Draws (or draws anew) the mark `key`; null takes it away. */
  set(key: string, mark: Mark | null): void {
    const had = this.shown.get(key);
    if (had) {
      if (mark && JSON.stringify(had.mark) === JSON.stringify(mark)) return;
      this.free(had.meshes);
      this.shown.delete(key);
    }
    if (mark) this.shown.set(key, { mark, meshes: this.perPx ? this.make(mark) : [] });
    if (mark || had) this.h.viewer.invalidate();
  }

  /** Every mark whose key begins with `prefix` goes. */
  clear(prefix = ""): void {
    for (const key of [...this.shown.keys()]) if (key.startsWith(prefix)) this.set(key, null);
  }

  /** Before a frame: on their floor's height, and as wide as the zoom asks for. */
  ready(): void {
    if (!this.shown.size) return;
    const v = this.h.viewer;
    const perPx = (2 * v.controls.view.radius * Math.tan((v.camera.fov * Math.PI) / 360)) / Math.max(1, v.size.h);
    const redo = !(perPx < this.perPx * 1.15 && perPx > this.perPx / 1.15);
    if (redo) this.perPx = perPx;
    const y = this.h.floorDrawn?.group.position.y ?? 0;
    for (const m of this.shown.values()) {
      if (redo) {
        this.free(m.meshes);
        m.meshes = this.make(m.mark);
      }
      for (const mesh of m.meshes) mesh.position.y = y;
    }
  }

  private make(mark: Mark): Mesh[] {
    const { lib, viewer } = this.h;
    const { line, fill } = markTriangles(mark, (mark.width ?? 3) * this.perPx, (mark.dash ?? 0) * this.perPx);
    const color = new lib.Color(mark.color ?? this.h.accent());
    return ([[fill, mark.fill ?? 0], [line, 1]] as const)
      .filter(([p]) => p.length)
      .map(([p, opacity]) => {
        const g = new lib.BufferGeometry();
        g.setAttribute("position", new lib.Float32BufferAttribute(p, 3));
        const mesh = new lib.Mesh(g, new lib.MeshBasicMaterial({ color, transparent: true, opacity, depthTest: !!mark.behind, depthWrite: false, side: lib.DoubleSide, forceSinglePass: true, toneMapped: false }));
        mesh.renderOrder = 19;
        mesh.frustumCulled = false;
        viewer.scene.add(mesh);
        return mesh;
      });
  }

  private free(meshes: Mesh[]): void {
    for (const m of meshes) {
      m.removeFromParent();
      m.geometry.dispose();
      (m.material as { dispose(): void }).dispose();
    }
  }
}
