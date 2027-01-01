// The other floors of the building around a flat (public #7, ../flat-home.ts): a plain apartment building with an edge at
// each floor, rows of windows and an entrance. The floors below are solid and the home stands on their roof; the ones
// above are lighter and fade as a roof does, when one comes near or opens a floor. Built once per plan.

import { Color, FrontSide, Group, LineBasicMaterial, LineSegments, Mesh, MeshBasicMaterial } from "three";
import type { FlatBlock } from "../flat-home.ts";
import { signedArea, type Vec2 } from "../model.ts";
import { ALWAYS, GeoBuffer, LineBuffer, pushPrism, shade } from "./geo.ts";
import { palette } from "./palette.ts";

const LOOK = palette(
  { pave: 0x1b2542, side: 0x18223f, top: 0x1e2a4c, band: 0x2a3963, edge: 0x5b7cff, edgeAlpha: 0.55, frame: 0x31436f, glass: 0x0e1a33, lit: 0xf2b866, lights: 0.3, door: 0x0c1428 },
  { pave: 0xb4afa6, side: 0xe2dcd2, top: 0xcfc9bf, band: 0xf1ede6, edge: 0x6f7690, edgeAlpha: 0.16, frame: 0xf6f3ee, glass: 0x7f99a8, lit: 0x9db4c0, lights: 0.25, door: 0x4a5560 },
);
/** How much one sees of the floors above: one's own rooms stay in sight behind them. */
const ABOVE = 0.3;
/** The home's own storey, cut open: how much of its outer wall still stands around the home (m), and how thick it is. */
const CUT = { h: 0.38, wall: 0.28 };
/** A window and the way from one to the next (m). */
const WINDOW = { w: 1.3, h: 1.35, sill: 0.85, every: 2.7 };
/** The paving around the building at the street: how wide and how high (m). */
const PAVE = { out: 1.3, h: 0.05 };
/** The edge at each floor: how high it is and how far it stands out (m). */
const BAND = { h: 0.22, out: 0.09 };

export interface FlatMesh {
  group: Group;
  /** The block above shows `over` (0 … 1), the whole thing `all`. */
  show(all: number, over: number): void;
  lines: LineBasicMaterial[];
  dispose(): void;
}

/** The ring moved outwards by `d` (m): each corner along its two sides' normals. */
export function widened(ring: Vec2[], d: number): Vec2[] {
  const n = ring.length;
  const normal = (a: Vec2, b: Vec2): Vec2 => {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l];
  };
  return ring.map((p, i): Vec2 => {
    const [ax, az] = normal(ring[(i + n - 1) % n], p);
    const [bx, bz] = normal(p, ring[(i + 1) % n]);
    // (a sharp corner would run far out: at most twice the way)
    const k = d / Math.max(0.5, 1 + ax * bx + az * bz);
    return [p[0] + (ax + bx) * k, p[1] + (az + bz) * k];
  });
}

/** The ring moved inwards for the inside of a wall; null when it is too narrow for that somewhere. */
export function inside(ring: Vec2[], d: number): Vec2[] | null {
  const inner = widened(ring, -d);
  const kept = ring.every((p, i) => {
    const j = (i + 1) % ring.length;
    return (ring[j][0] - p[0]) * (inner[j][0] - inner[i][0]) + (ring[j][1] - p[1]) * (inner[j][1] - inner[i][1]) > 0;
  });
  // (a narrow neck between two walls far apart in the outline: a corner of the inside then lies outside)
  const within = (q: Vec2) => ring.reduce((on, a, i) => {
    const b = ring[(i + 1) % ring.length];
    return a[1] > q[1] !== b[1] > q[1] && q[0] < ((b[0] - a[0]) * (q[1] - a[1])) / (b[1] - a[1]) + a[0] ? !on : on;
  }, false);
  return kept && inner.every(within) ? inner : null;
}

/** A number from 0 to 1 for a window, the same each time and with no pattern from floor to floor. */
function chance(i: number, j: number, k: number): number {
  let h = Math.imul(i + 1, 374761393) ^ Math.imul(j + 1, 668265263) ^ Math.imul(k + 1, 2147483629);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Where the windows of a wall of this length stand: the middle of each (m from its start). */
export function windowsAlong(length: number): number[] {
  const n = Math.floor((length - 0.9) / WINDOW.every + 0.35);
  return n < 1 ? [] : Array.from({ length: n }, (_, i) => (length * (i + 0.5)) / n);
}

/** `dress` gives a material the look of the style shown (theme.ts). */
export function flatMesh(f: FlatBlock, dress: (m: MeshBasicMaterial | LineBasicMaterial, line: boolean) => unknown): FlatMesh {
  const group = new Group();
  const ring = signedArea(f.p) >= 0 ? f.p : [...f.p].reverse();
  const wide = widened(ring, BAND.out);
  const edge = shade(LOOK.edge, LOOK.edgeAlpha);
  const [frame, glass, lit, door] = [LOOK.frame, LOOK.glass, LOOK.lit, LOOK.door].map((c) => new Color(c));
  const sides = ring.map((p, i) => {
    const q = ring[(i + 1) % ring.length];
    const length = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
    return { p, length, u: [(q[0] - p[0]) / length, (q[1] - p[1]) / length] as Vec2 };
  });
  const off = (s: (typeof sides)[number]) => Math.hypot(s.p[0] + (s.u[0] * s.length) / 2 - f.door[0], s.p[1] + (s.u[1] * s.length) / 2 - f.door[1]);
  const front = sides.reduce((a, b) => (off(b) < off(a) ? b : a));

  const part = (span: [number, number] | null, count: number, seen: number, street: boolean, open?: [number, number] | false) => {
    if (!span && !open) return null;
    const buf = new GeoBuffer();
    const lines = new LineBuffer();
    const [y0, y1] = span ?? [0, 0];
    const levels = span ? Math.max(1, count) : 0;
    const each = (y1 - y0) / Math.max(1, levels);
    if (span) pushPrism(buf, ring, y0, y1, LOOK.side, LOOK.top);
    if (span && street) pushPrism(buf, widened(ring, PAVE.out), y0, y0 + PAVE.h, LOOK.pave, LOOK.pave);
    // (see-through floors one above the other must not add up to a lid over the home: only their roof is drawn)
    const whole = seen === 1;
    /** A plain panel on a wall, from `a` to `b` along it, `out` in front of it. */
    const panel = (s: (typeof sides)[number], a: number, b: number, low: number, high: number, out: number, c: Color) => {
      const at = (t: number, y: number): [number, number, number] => [s.p[0] + s.u[0] * t + s.u[1] * out, y, s.p[1] + s.u[1] * t - s.u[0] * out];
      buf.tri(at(a, low), at(b, high), at(b, low), c, c, c, undefined, ALWAYS);
      buf.tri(at(a, low), at(a, high), at(b, high), c, c, c, undefined, ALWAYS);
    };
    for (let k = 0; k < levels; k++) {
      const y = y0 + each * k;
      const top = y + each;
      pushPrism(buf, wide, top - BAND.h, top, LOOK.band, LOOK.top, { topFace: whole });
      wide.forEach((p, i) => {
        const q = wide[(i + 1) % wide.length];
        lines.seg([p[0], top, p[1]], [q[0], top, q[1]], edge, ALWAYS);
      });
      const h = Math.min(WINDOW.h, each - WINDOW.sill - BAND.h - 0.15);
      sides.forEach((s, i) =>
        windowsAlong(s.length).forEach((m, j, all) => {
          // the entrance takes the place of the middle window at the street
          if (street && k === 0 && s === front && j === all.length >> 1) {
            panel(s, m - 0.95, m + 0.95, y, y + 2.25, 0.05, frame);
            for (const [a, b] of [[-0.8, -0.04], [0.04, 0.8]]) panel(s, m + a, m + b, y, y + 2.1, 0.08, door);
            // a small roof over it
            const at = (t: number, out: number): Vec2 => [s.p[0] + s.u[0] * (m + t) + s.u[1] * out, s.p[1] + s.u[1] * (m + t) - s.u[0] * out];
            pushPrism(buf, [at(-1.25, 0), at(-1.25, 1), at(1.25, 1), at(1.25, 0)], y + 2.32, y + 2.44, LOOK.band, LOOK.band, { bottom: true });
            return;
          }
          const low = y + WINDOW.sill;
          panel(s, m - WINDOW.w / 2 - 0.09, m + WINDOW.w / 2 + 0.09, low - 0.09, low + h + 0.09, 0.05, frame);
          // (the same windows are lit each time)
          const on = chance(i, j, k) < LOOK.lights;
          for (const [a, b] of [[-WINDOW.w / 2, -0.04], [0.04, WINDOW.w / 2]]) panel(s, m + a, m + b, low, low + h, 0.08, on ? lit : glass);
        }),
      );
    }
    if (span) for (const p of ring) lines.seg([p[0], y0, p[1]], [p[0], y1, p[1]], edge, ALWAYS);
    // the home's own storey: the building's outer wall cut off low, and its corners up to the floors above
    if (open) {
      const top = open[0] + CUT.h;
      const inner = inside(ring, CUT.wall);
      if (inner) pushPrism(buf, ring, open[0], top, LOOK.side, LOOK.band, { holes: [[...inner].reverse()] });
      ring.forEach((p, i) => {
        const q = ring[(i + 1) % ring.length];
        lines.seg([p[0], top, p[1]], [q[0], top, q[1]], edge, ALWAYS);
        lines.seg([p[0], open[0], p[1]], [p[0], open[1], p[1]], edge, ALWAYS);
      });
    }
    const solid = new MeshBasicMaterial({ vertexColors: true, transparent: true, side: FrontSide });
    const line = new LineBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false });
    dress(solid, false);
    dress(line, true);
    const [a, b] = [new Mesh(buf.geometry(), solid), new LineSegments(lines.geometry(), line)];
    group.add(a, b);
    const set = (o: number) => {
      const full = o * seen > 0.99;
      if (solid.transparent === full) {
        solid.transparent = !full;
        solid.needsUpdate = true;
      }
      // (a see-through front must not hide the back of the block, nor the rooms behind it)
      solid.depthWrite = full;
      a.renderOrder = b.renderOrder = full ? 0 : 7;
      solid.opacity = seen * o;
      line.opacity = o;
      a.visible = b.visible = o > 0.02;
    };
    return { solid, line, meshes: [a, b], set };
  };
  const below = part(f.below, f.count.below, 1, true, f.map && [f.own[0], f.above?.[0] ?? f.own[0] + CUT.h]);
  const above = part(f.above, f.count.above, ABOVE, false);
  const parts = [below, above].filter((x) => !!x);
  return {
    group,
    show(all, over) {
      below?.set(all);
      above?.set(all * over);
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
