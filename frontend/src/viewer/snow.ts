// Festive roof (#594): the fairy lights along the eaves and the snow layer on the roof faces, as plain arrays and
// geometry for the 3D view (viewer/festive-roof.ts draws them).
// Ported from NeonPlan 3D 4.0.2 (MIT, Mastershort), frontend/src/viewer/snow.ts, and adapted: eaves only unless the
// outline is asked for, bulbs that would hang under (or lie in) another roof are left out, and the snow keeps off roof
// windows and solar modules.
import { BufferAttribute, BufferGeometry, CanvasTexture } from "three";
import { facePlanes, fieldModules, pointOnFace, windowAsField, type RoofFace } from "../solar.ts";
import { pointInPolygon, polygonArea, type SolarField, type RoofWindow, type Vec2 } from "../model.ts";

type V3 = [number, number, number];

// linear colours (the picture is drawn in sRGB): a warm white that stays warm on screen
const WARM = [1, 0.55, 0.18];
const COLOURS = [
  [1, 0.25, 0.3],
  [1, 0.8, 0.25],
  [0.3, 1, 0.45],
  [0.3, 0.55, 1],
];

/** Distance between two bulbs along an edge (m). */
export const BULB_STEP = 0.25;
/** How far a bulb hangs below its eave and stands out from it, at the front of the gutter (m). */
const HANG = 0.04;
const OUT = 0.08;
/** A bulb this close above another roof's surface (or under it) would lie in that roof: left out (m). */
const CLEAR = 0.15;

/** How far along a face's eave a point lies. */
const alongEave = (f: RoofFace, q: number[]) => (q[0] - f.o[0]) * f.eu[0] + (q[2] - f.o[2]) * f.eu[2];

/** The height of a face at a point of it. */
const heightAt = (f: RoofFace, u: number, s: number) => f.o[1] + f.eu[1] * u + f.es[1] * s;

/**
 * Whether a bulb at this point would hang under another roof or lie in it: a lower wing's eave running in under the
 * main roof, the break of a mansard (an eave of its upper part that is no edge of the roof at all), a dormer's foot.
 */
function underOtherRoof(faces: readonly RoofFace[], own: RoofFace, p: number[], others: (g: RoofFace) => boolean): boolean {
  for (const g of faces) {
    if (g === own || g.unbounded || g.wall || !others(g) || (g.outline && !pointInPolygon([p[0], p[2]], g.outline))) continue;
    const hit = pointOnFace(g, [p[0], p[2]]);
    if (hit && heightAt(g, hit.u, hit.s) > p[1] - CLEAR) return true;
  }
  return false;
}

/**
 * The fairy lights of these faces: a bulb every 25 cm along every eave (the low edges) and, with `outline`, up the
 * gable edges (a hip roof's hips) and along the ridge. Just in front of the edges, hanging a little under the eaves
 * and on top of the ridge; where two faces share an edge it gets one chain. Warm white or the colours in turn
 * (positions and colours for points; heights `dy` lower, the roof part's own origin). `all` are every face of the
 * roof, so the bulbs keep out from under the other roofs; `holes` (snowHoles) the openings of the slopes, where a dormer or
 * a bay stands in the eave's line (#688).
 */
export function roofLightPoints(faces: readonly RoofFace[], dy: number, colourful: boolean, outline = false, all: readonly RoofFace[] = faces, holes: ReadonlyMap<string, readonly FaceHole[]> = new Map()): { positions: Float32Array; colors: Float32Array } | null {
  // a mansard's side has two planes: only the lower one has an eave, only the upper one a ridge
  const planes = faces.flatMap(facePlanes);
  const every = all.flatMap(facePlanes);
  const p: number[] = [];
  const c: number[] = [];
  const seen = new Set<string>();
  let k = 0;
  const bulb = (q: number[], f: RoofFace, eave: boolean) => {
    // one bulb where two faces' edges meet (a ridge, a hip): the second chain would sit on the first
    const key = `${Math.round(q[0] / 0.08)},${Math.round(q[1] / 0.08)},${Math.round(q[2] / 0.08)}`;
    if (seen.has(key)) return;
    // eaves keep out of every other face; the outline (on top of the ridge, along the gables) only of other sections
    if (eave && !f.flat && holes.get(f.key)?.some((h) => h.open && h.s0 < 0.05 && h.s1 > 0 && alongEave(f, q) > h.u0 && alongEave(f, q) < h.u1)) return;
    if (underOtherRoof(every, f, q, eave ? () => true : (g) => g.section !== f.section)) return;
    seen.add(key);
    p.push(q[0], q[1] - dy, q[2]);
    c.push(...(colourful ? COLOURS[k++ % COLOURS.length] : WARM));
  };
  const along = (f: RoofFace, a: number[], b: number[], away: number[], lift = -HANG, eave = true) => {
    const l = Math.hypot(away[0], away[2]);
    const ox = l ? (away[0] / l) * OUT : 0;
    const oz = l ? (away[2] / l) * OUT : 0;
    const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const n = Math.max(2, Math.round(len / BULB_STEP) + 1);
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      bulb([a[0] + (b[0] - a[0]) * t + ox, a[1] + (b[1] - a[1]) * t + lift, a[2] + (b[2] - a[2]) * t + oz], f, eave);
    }
  };
  const at = (f: RoofFace, u: number, s: number) => [f.o[0] + f.eu[0] * u + f.es[0] * s, f.o[1] + f.eu[1] * u + f.es[1] * s, f.o[2] + f.eu[2] * u + f.es[2] * s];
  for (const f of planes) {
    if (f.unbounded || f.wall) continue;
    const [u0, u1] = f.span(0);
    if (!f.flat) {
      if (u1 > u0 && !f.from) along(f, at(f, u0, 0), at(f, u1, 0), [-f.es[0], 0, -f.es[2]]);
      if (outline && f.ls > 0) {
        const [t0, t1] = f.span(f.ls);
        // the gable edges (or hips) up to the ridge, and the ridge on top
        along(f, at(f, u0, 0), at(f, t0, f.ls), [-f.eu[0], 0, -f.eu[2]], -HANG, false);
        along(f, at(f, u1, 0), at(f, t1, f.ls), [f.eu[0], 0, f.eu[2]], -HANG, false);
        if (t1 - t0 > 0.05 && f.from !== 0) along(f, at(f, t0, f.ls), at(f, t1, f.ls), [0, 0, 0], HANG, false);
      }
      continue;
    }
    if (f.outline) {
      // a free shape: along its own edges, not round the box it lies in (#688)
      const way = polygonArea(f.outline) >= 0 ? 1 : -1;
      f.outline.forEach(([x, z], i, all) => {
        const [x1, z1] = all[(i + 1) % all.length];
        if (Math.hypot(x1 - x, z1 - z) >= 0.05) along(f, [x, f.o[1], z], [x1, f.o[1], z1], [(z1 - z) * way, 0, (x - x1) * way]);
      });
      continue;
    }
    // a flat roof: its whole rim, each side outwards from the middle
    const [w0, w1] = f.span(f.ls);
    const q = [at(f, u0, 0), at(f, u1, 0), at(f, w1, f.ls), at(f, w0, f.ls)];
    const mid = at(f, (u0 + u1 + w0 + w1) / 4, f.ls / 2);
    for (let i = 0; i < 4; i++) {
      const a = q[i];
      const b = q[(i + 1) % 4];
      if (Math.hypot(b[0] - a[0], b[2] - a[2]) < 0.05) continue;
      along(f, a, b, [(a[0] + b[0]) / 2 - mid[0], 0, (a[2] + b[2]) / 2 - mid[2]]);
    }
  }
  return p.length ? { positions: new Float32Array(p), colors: new Float32Array(c) } : null;
}

/** A rectangle on a face (u along the eave, s up the slope) the snow keeps off. */
export interface FaceHole {
  u0: number;
  u1: number;
  s0: number;
  s1: number;
  /** An opening of the slope (a dormer), not something lying on it: no eave there either. */
  open?: boolean;
}

/** Where a point lies on a face (u, s), by projection onto its eave and slope directions. */
function faceCoords(f: RoofFace, p: V3): [number, number] {
  const q = [p[0] - f.o[0], p[1] - f.o[1], p[2] - f.o[2]];
  return [q[0] * f.eu[0] + q[1] * f.eu[1] + q[2] * f.eu[2], q[0] * f.es[0] + q[1] * f.es[1] + q[2] * f.es[2]];
}

/**
 * The places on each face the snow keeps off: every solar module and roof window (by face key), each as its outline
 * on the face plus a few centimetres, so the panels and the glass stay in sight; and the openings of the slopes under their
 * dormers (roof.ts dormerOpenings), where the snow crossed the room behind the dormer's glass front (#645).
 */
export function snowHoles(faces: readonly RoofFace[], solar: readonly SolarField[] = [], windows: readonly RoofWindow[] = [], openings: readonly { section: string; corners: readonly Vec2[] }[] = []): Map<string, FaceHole[]> {
  const byKey = new Map(faces.map((f) => [f.key, f]));
  const out = new Map<string, FaceHole[]>();
  const add = (f: RoofFace, corners: readonly V3[]) => {
    const us = corners.map((p) => faceCoords(f, p));
    const pad = 0.03;
    const hole = { u0: Math.min(...us.map((x) => x[0])) - pad, u1: Math.max(...us.map((x) => x[0])) + pad, s0: Math.min(...us.map((x) => x[1])) - pad, s1: Math.max(...us.map((x) => x[1])) + pad };
    out.set(f.key, [...(out.get(f.key) ?? []), hole]);
  };
  for (const field of solar) {
    const f = byKey.get(field.face);
    if (f) for (const m of fieldModules(f, field)) add(m.on ?? f, m.corners);
  }
  for (const w of windows) {
    const f = byKey.get(w.face);
    if (f) for (const m of fieldModules(f, windowAsField(w))) add(m.on ?? f, m.corners);
  }
  for (const { section, corners } of openings)
    for (const f of faces.flatMap(facePlanes)) {
      if (f.section !== section || f.wall) continue;
      // straight down onto the face: its eave and slope directions are square to each other in the plan too
      const along = (d: readonly number[]) => {
        const t = corners.map(([x, z]) => ((x - f.o[0]) * d[0] + (z - f.o[2]) * d[2]) / (d[0] * d[0] + d[2] * d[2]));
        return [Math.min(...t), Math.max(...t)];
      };
      const [u0, u1] = along(f.eu);
      const [s0, s1] = along(f.es);
      if (s1 > 0 && s0 < f.ls) out.set(f.key, [...(out.get(f.key) ?? []), { u0, u1, s0, s1, open: true }]);
    }
  return out;
}

/** The pieces of an outline (u, s) between two heights with no corner between them: [left, right] at `s0`, then at `s1`. */
function within(rim: readonly [number, number][], s0: number, s1: number): number[][] {
  const mid = (s0 + s1) / 2;
  const sides: number[][] = [];
  rim.forEach(([u, s], i) => {
    const [v, t] = rim[(i + 1) % rim.length];
    if (s < mid === t < mid) return;
    const at = (h: number) => u + ((v - u) * (h - s)) / (t - s);
    sides.push([at(s0), at(s1), at(mid)]);
  });
  sides.sort((p, q) => p[2] - q[2]);
  return sides.flatMap((l, i) => (i % 2 || !sides[i + 1] ? [] : [[l[0], sides[i + 1][0], l[1], sides[i + 1][1]]]));
}

/** What is left of [a, b] once the holes' ranges are taken out. */
function minus(a: number, b: number, cuts: readonly [number, number][]): [number, number][] {
  let parts: [number, number][] = [[a, b]];
  for (const [c0, c1] of cuts) parts = parts.flatMap(([x0, x1]): [number, number][] => (c1 <= x0 || c0 >= x1 ? [[x0, x1]] : ([[x0, c0], [c1, x1]] as [number, number][]).filter(([y0, y1]) => y1 - y0 > 0.01)));
  return parts;
}

/**
 * The snow layer of these faces: a thin white skin a little above each face (no fighting with the roof's own
 * surface), in strips up the slope so it follows a hip end as it narrows towards the ridge, with the holes left open.
 * Heights are taken `dy` lower (the roof part's own origin). Null without faces.
 */
export function roofSnowGeometry(faces: readonly RoofFace[], dy: number, holes: ReadonlyMap<string, readonly FaceHole[]> = new Map()): BufferGeometry | null {
  const p = roofSnowPositions(faces, dy, holes);
  if (!p) return null;
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(p, 3));
  return g;
}

/** The snow's triangles as positions (see roofSnowGeometry). */
export function roofSnowPositions(faces: readonly RoofFace[], dy: number, holes: ReadonlyMap<string, readonly FaceHole[]> = new Map()): Float32Array | null {
  const p: number[] = [];
  const LIFT = 0.035;
  const STRIPS = 6;
  for (const f of faces.flatMap(facePlanes)) {
    if (f.unbounded || f.wall || f.ls <= 0) continue;
    const at = (u: number, s: number) => [
      f.o[0] + f.eu[0] * u + f.es[0] * s + f.n[0] * LIFT,
      f.o[1] + f.eu[1] * u + f.es[1] * s + f.n[1] * LIFT - dy,
      f.o[2] + f.eu[2] * u + f.es[2] * s + f.n[2] * LIFT,
    ];
    const mine = holes.get(f.key) ?? [];
    // the strips' edges: six even steps up the slope and every hole's lower and upper edge
    const cuts = new Set<number>();
    for (let k = 0; k <= STRIPS; k++) cuts.add((f.ls * k) / STRIPS);
    for (const h of mine) for (const s of [h.s0, h.s1]) if (s > 0 && s < f.ls) cuts.add(s);
    // a free-shaped flat roof: the strips end at its corners, so each is a row of pieces with straight sides (#688)
    const rim = f.outline?.map(([x, z]) => faceCoords(f, [x, f.o[1], z]));
    for (const [, s] of rim ?? []) if (s > 0 && s < f.ls) cuts.add(s);
    const rows = [...cuts].sort((a, b) => a - b);
    for (let k = 0; k + 1 < rows.length; k++) {
      const s0 = rows[k];
      const s1 = rows[k + 1];
      if (s1 - s0 < 1e-4) continue;
      const mid = (s0 + s1) / 2;
      for (const [a0, b0, a1, b1] of rim ? within(rim, s0, s1) : [[...f.span(s0), ...f.span(s1)]]) {
        if (b0 <= a0 && b1 <= a1) continue;
        const open = mine.filter((h) => h.s0 < mid && h.s1 > mid).map((h): [number, number] => [h.u0, h.u1]);
        for (const [x0, x1] of minus(Math.min(a0, a1), Math.max(b0, b1), open)) {
          // the piece of the strip between x0 and x1, cut to the face as it narrows
          const l0 = Math.max(x0, a0);
          const r0 = Math.min(x1, b0);
          const l1 = Math.max(x0, a1);
          const r1 = Math.min(x1, b1);
          if (r0 - l0 <= 1e-4 && r1 - l1 <= 1e-4) continue;
          const q = [at(l0, s0), at(Math.max(l0, r0), s0), at(Math.max(l1, r1), s1), at(l1, s1)];
          for (const i of [0, 1, 2, 0, 2, 3]) p.push(...q[i]);
        }
      }
    }
  }
  return p.length ? new Float32Array(p) : null;
}

let dot: CanvasTexture | null = null;

/** A round, soft spot for points (bulbs) instead of squares: drawn once, shared by every view. */
export function dotTexture(): CanvasTexture | null {
  if (dot) return dot;
  if (typeof document === "undefined") return null;
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d");
  if (!g) return null;
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, "rgba(255,255,255,1)");
  r.addColorStop(0.35, "rgba(255,255,255,0.9)");
  r.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  dot = new CanvasTexture(c);
  return dot;
}
