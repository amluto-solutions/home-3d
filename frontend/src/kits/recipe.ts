// A kit's recipe builder (#595): a kit lays out its parts in metres, anywhere around its own origin, and this turns them
// into a pack item recipe (docs/packs.md): the item's size is the box around every part, and each part, plan symbol and
// opening outline becomes fractions of that size. Pure logic, no DOM; it is in the kits bundle only.

import { MAX_KIT_PARTS, MAX_KIT_SYMBOLS, MAX_OPENING_POINTS, MAX_OPENINGS, MAX_POLY_POINTS } from "../item-format.ts";
import type { PartBind, PathPoint } from "../live-parts.ts";
import type { PackPart, PackSymbol } from "../packs.ts";

/** A point in plan: x across, z in depth (front at +z), metres. */
export type P2 = [number, number];

/** What every part may carry besides its shape. */
export interface PartLook {
  color: string;
  edges?: PackPart["edges"];
  glow?: boolean;
  /** Another colour for the top face (a worktop's edge and its top). */
  top?: string;
  /**
   * A live part (#466, #607): it moves or lights with the entity of one of the item's slots (a fridge door, a hob zone).
   * A travelling part's `run` is in metres (x, y, z) here, or its `path` (#613) as points in the kit's own space
   * (metres, heading in degrees); `finish` turns them into shares of the item's width, height and depth.
   */
  bind?: PartBind;
}

/** A part in metres, before it becomes fractions of the item. */
type MetricPart = PartLook &
  (
    | { shape: "box"; x0: number; x1: number; y0: number; y1: number; z0: number; z1: number; rot?: number }
    | { shape: "cyl"; cx: number; cz: number; r: number; y0: number; y1: number }
    | { shape: "sphere"; x0: number; x1: number; y0: number; y1: number; z0: number; z1: number }
    | { shape: "poly"; axis: "x" | "y" | "z"; pts: P2[]; from: number; to: number; y0?: number; y1?: number; rot?: number }
  );

type MetricSymbol = { shape: "line"; a: P2; b: P2 } | { shape: "rect"; a: P2; b: P2; fill?: boolean } | { shape: "circle"; c: P2; r: number };

/** What a kit's recipe comes to: the item's size and its recipe fields. */
export interface BuiltRecipe {
  size: [number, number, number];
  parts: PackPart[];
  symbol: PackSymbol[];
  opening?: [number, number][][];
  /** Parts larger than the item's box (cut to it): a kit bug, checked by the tests; never stored. */
  clipped?: number;
  /** The middle of the item's box in the kit's own metres (x, z): where the item's centre lies, to place it (#597). */
  centre?: [number, number];
  /** Where the kit's own (0, 0) lies in the item, from its middle (m): a stair's foot, kept in place by a rebuild (#613). Never stored. */
  origin?: [number, number];
}

const round = (v: number, n = 5): number => {
  const k = 10 ** n;
  return Math.round(v * k) / k || 0;
};

/** Twice the signed area of a ring (positive: counter-clockwise in x, z as the plan's footprints are). */
export function ringArea2(ring: readonly P2[]): number {
  let a = 0;
  for (let i = 0; i < ring.length; i++) {
    const [x0, z0] = ring[i];
    const [x1, z1] = ring[(i + 1) % ring.length];
    a += x0 * z1 - x1 * z0;
  }
  return a;
}

/** The ring grown by `by` metres outwards from its centre (a convex outline stays convex). */
export function growRing(ring: readonly P2[], by: number): P2[] {
  const cx = ring.reduce((s, p) => s + p[0], 0) / ring.length;
  const cz = ring.reduce((s, p) => s + p[1], 0) / ring.length;
  return ring.map(([x, z]) => {
    const dx = x - cx;
    const dz = z - cz;
    const l = Math.hypot(dx, dz) || 1;
    return [x + (dx / l) * by, z + (dz / l) * by];
  });
}

/** Points on a circle (centre, radius, from angle a0 to a1 in radians, `n` steps). Angle 0 points to +x, π/2 to +z. */
export function arc(c: P2, r: number, a0: number, a1: number, n: number): P2[] {
  const out: P2[] = [];
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    out.push([c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)]);
  }
  return out;
}

/**
 * Collects a kit's parts in metres and makes the recipe. y is up from the floor the item stands on (0); x and z may be
 * anywhere: the finished item is centred on the box around its parts.
 */
export class RecipeBuilder {
  private parts: MetricPart[] = [];
  private symbols: MetricSymbol[] = [];
  private openings: P2[][] = [];

  get partCount(): number {
    return this.parts.length;
  }

  /** An upright box between two corners. */
  box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, look: PartLook): void {
    if (Math.abs(x1 - x0) < 1e-4 || Math.abs(y1 - y0) < 1e-4 || Math.abs(z1 - z0) < 1e-4) return;
    this.parts.push({ shape: "box", x0: Math.min(x0, x1), x1: Math.max(x0, x1), y0: Math.min(y0, y1), y1: Math.max(y0, y1), z0: Math.min(z0, z1), z1: Math.max(z0, z1), ...look });
  }

  /** An upright box of width `w` and depth `d` around a point, turned by `rot` degrees about the vertical. */
  post(c: P2, w: number, d: number, y0: number, y1: number, look: PartLook, rot = 0): void {
    if (y1 - y0 < 1e-4) return;
    this.parts.push({ shape: "box", x0: c[0] - w / 2, x1: c[0] + w / 2, y0, y1, z0: c[1] - d / 2, z1: c[1] + d / 2, ...(rot ? { rot } : {}), ...look });
  }

  /** An upright cylinder. */
  cyl(c: P2, r: number, y0: number, y1: number, look: PartLook): void {
    if (y1 - y0 < 1e-4 || r < 5e-4) return;
    this.parts.push({ shape: "cyl", cx: c[0], cz: c[1], r, y0, y1, ...look });
  }

  /** A ball or an oval knob filling a box (a cabinet knob). */
  ball(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, look: PartLook): void {
    if (Math.abs(x1 - x0) < 1e-4 || Math.abs(y1 - y0) < 1e-4 || Math.abs(z1 - z0) < 1e-4) return;
    this.parts.push({ shape: "sphere", x0: Math.min(x0, x1), x1: Math.max(x0, x1), y0: Math.min(y0, y1), y1: Math.max(y0, y1), z0: Math.min(z0, z1), z1: Math.max(z0, z1), ...look });
  }

  /**
   * An outline pushed along an axis (#597): `axis` "x" takes (z, y) points pushed from x = from to x = to (a cooker
   * hood's side seen from the end), "z" takes (x, y) points pushed along z, "y" (x, z) points pushed up.
   */
  prism(axis: "x" | "y" | "z", pts: readonly P2[], from: number, to: number, look: PartLook): void {
    if (pts.length < 3 || Math.abs(to - from) < 1e-4) return;
    this.polyChunks(axis, pts, Math.min(from, to), Math.max(from, to), look);
  }

  /** A plate: an outline in plan (x, z) pushed up from y0 to y1 (a winder, a landing, a spiral tread). */
  plate(pts: readonly P2[], y0: number, y1: number, look: PartLook): void {
    if (pts.length < 3 || y1 - y0 < 1e-4) return;
    this.polyChunks("y", pts, y0, y1, look);
  }

  /**
   * A side view along a run that starts at `start` and heads along `dir` (a unit vector in plan, one of ±x or ±z):
   * the band between a `top` and a `bottom` path of (along, y) points, both from the run's start to its end, pushed
   * `thick` metres to the right of the run from `offset` (a stringer, a balustrade panel). A band with more points than
   * a part may have is cut into pieces in the middle of its level stretches.
   */
  side(start: P2, dir: P2, top: readonly P2[], bottom: readonly P2[], offset: number, thick: number, look: PartLook): void {
    if (top.length + bottom.length < 3 || thick < 1e-4) return;
    const right: P2 = [-dir[1], dir[0]];
    const at = (u: number): P2 => [start[0] + dir[0] * u + right[0] * offset, start[1] + dir[1] * u + right[1] * offset];
    const alongX = Math.abs(dir[0]) > 0.5;
    const o = at(0);
    const from = alongX ? o[1] : o[0];
    const to = from + (alongX ? right[1] : right[0]) * thick;
    for (const ring of splitBand(top, bottom, MAX_POLY_POINTS)) {
      // pushed along z the outline is in (x, y), pushed along x in (z, y)
      const pts = ring.map(([u, y]) => [alongX ? at(u)[0] : at(u)[1], y] as P2);
      const clean = dedupe(pts);
      if (clean.length >= 3) this.parts.push({ shape: "poly", axis: alongX ? "z" : "x", pts: clean, from: Math.min(from, to), to: Math.max(from, to), ...look });
    }
  }

  /**
   * A straight bar from `a` to `b` (x, y, z), `w` wide and `t` thick measured upright (a handrail on a slope, a spiral's
   * rail between two balusters): a side outline pushed across, turned about the vertical to point from a to b.
   */
  bar(a: [number, number, number], b: [number, number, number], w: number, t: number, look: PartLook): void {
    const along = Math.abs(b[0] - a[0]) >= Math.abs(b[2] - a[2]) ? 0 : 2;
    // drawn along the axis it runs closest to (+x or +z, from its lower end on that axis), turned at most 45 degrees:
    // a part's box is measured in the item's own width and depth, so a long bar must not lie across them
    if (b[along] < a[along]) [a, b] = [b, a];
    const dx = b[0] - a[0];
    const dz = b[2] - a[2];
    const len = Math.hypot(dx, dz);
    if (len < 1e-3) return;
    const cx = (a[0] + b[0]) / 2;
    const cz = (a[2] + b[2]) / 2;
    const c = along === 0 ? cx : cz;
    const pts: P2[] = [
      [c - len / 2, a[1] - t / 2],
      [c + len / 2, b[1] - t / 2],
      [c + len / 2, b[1] + t / 2],
      [c - len / 2, a[1] + t / 2],
    ];
    // +x turned by rot points along (dx, dz); so does +z turned by rot (rotated in viewer/furniture.ts)
    const rot = along === 0 ? (Math.atan2(dz, dx) * 180) / Math.PI : (Math.atan2(-dx, dz) * 180) / Math.PI;
    const across = along === 0 ? cz : cx;
    this.parts.push({ shape: "poly", axis: along === 0 ? "z" : "x", pts, from: across - w / 2, to: across + w / 2, ...(Math.abs(rot) > 1e-6 ? { rot: round(rot, 3) } : {}), ...look });
  }

  /** Plan symbols. */
  line(a: P2, b: P2): void {
    this.symbols.push({ shape: "line", a, b });
  }

  rect(a: P2, b: P2, fill = false): void {
    this.symbols.push({ shape: "rect", a, b, ...(fill ? { fill } : {}) });
  }

  circle(c: P2, r: number): void {
    this.symbols.push({ shape: "circle", c, r });
  }

  /** A polyline in plan as line symbols. */
  path(pts: readonly P2[]): void {
    for (let i = 1; i < pts.length; i++) this.line(pts[i - 1], pts[i]);
  }

  /** A convex outline of the opening it cuts into the floor above. */
  opening(ring: readonly P2[]): void {
    if (ring.length >= 3) this.openings.push([...ring]);
  }

  /** A poly whose outline has more points than a part may: cut into fans that overlap at their seams. */
  private polyChunks(axis: "x" | "y" | "z", pts: readonly P2[], from: number, to: number, look: PartLook): void {
    const clean = dedupe(pts);
    if (clean.length < 3) return;
    this.parts.push({ shape: "poly", axis, pts: clean.slice(0, MAX_POLY_POINTS), from, to, ...look });
  }

  /**
   * The recipe: size, parts, plan symbols and opening in fractions of the box around the parts. `maxParts`: a picture
   * that is never saved (a whole kitchen on the Kits page) may have more parts than an item.
   */
  finish(maxParts = MAX_KIT_PARTS): BuiltRecipe {
    let x0 = Infinity,
      x1 = -Infinity,
      y1 = 0,
      z0 = Infinity,
      z1 = -Infinity;
    const reach = (x: number, z: number) => {
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
      z0 = Math.min(z0, z);
      z1 = Math.max(z1, z);
    };
    for (const p of this.parts) {
      const b = metricBox(p);
      for (const [x, z] of b.corners) reach(x, z);
      y1 = Math.max(y1, b.y1);
    }
    if (!Number.isFinite(x0)) throw new Error("a kit made no parts");
    const W = Math.max(0.01, x1 - x0);
    const D = Math.max(0.01, z1 - z0);
    const H = Math.max(0.01, y1);
    const cx = (x0 + x1) / 2;
    const cz = (z0 + z1) / 2;
    const fx = (x: number) => round((x - cx) / W);
    const fz = (z: number) => round((z - cz) / D);
    const over = { n: 0 };
    const parts = this.parts.slice(0, maxParts).map((p) => fractionPart(p, W, D, H, cx, cz, over));
    const symbol: PackSymbol[] = this.symbols.slice(0, MAX_KIT_SYMBOLS).map((s) => {
      if (s.shape === "line") return { shape: "line", x1: clampF(fx(s.a[0])), z1: clampF(fz(s.a[1])), x2: clampF(fx(s.b[0])), z2: clampF(fz(s.b[1])) };
      if (s.shape === "rect") {
        const [ax, bx] = [Math.min(s.a[0], s.b[0]), Math.max(s.a[0], s.b[0])];
        const [az, bz] = [Math.min(s.a[1], s.b[1]), Math.max(s.a[1], s.b[1])];
        return { shape: "rect", x: clampF(fx((ax + bx) / 2)), z: clampF(fz((az + bz) / 2)), w: clampS((bx - ax) / W), d: clampS((bz - az) / D), ...(s.fill ? { fill: true } : {}) };
      }
      return { shape: "circle", x: clampF(fx(s.c[0])), z: clampF(fz(s.c[1])), r: clampS(round(s.r / Math.min(W, D))) };
    });
    const opening = this.openings.slice(0, MAX_OPENINGS).map((ring) => {
      const ccw = ringArea2(ring) >= 0 ? ring : [...ring].reverse();
      return thin(ccw, MAX_OPENING_POINTS).map(([x, z]) => [clampF(fx(x)), clampF(fz(z))] as [number, number]);
    });
    over.n += Math.max(0, this.parts.length - maxParts) + Math.max(0, this.symbols.length - MAX_KIT_SYMBOLS);
    return { size: [round(W, 4), round(D, 4), round(H, 4)], parts, symbol, ...(opening.length ? { opening } : {}), ...(over.n ? { clipped: over.n } : {}), centre: [round(cx), round(cz)], origin: [round(-cx, 4), round(-cz, 4)] };
  }
}

const clampF = (v: number): number => Math.min(0.5, Math.max(-0.5, v));
const clampS = (v: number): number => Math.min(1, Math.max(0.001, round(v)));

/** The box a metric part fills: its plan corners (turned ones turned) and its top. */
function metricBox(p: MetricPart): { corners: P2[]; y1: number } {
  if (p.shape === "cyl") return { corners: [[p.cx - p.r, p.cz - p.r], [p.cx + p.r, p.cz + p.r]], y1: p.y1 };
  if (p.shape === "sphere") return { corners: [[p.x0, p.z0], [p.x1, p.z1]], y1: p.y1 };
  if (p.shape === "box") return { corners: turned([[p.x0, p.z0], [p.x1, p.z0], [p.x1, p.z1], [p.x0, p.z1]], p.rot), y1: p.y1 };
  const b = polyBox(p);
  return { corners: turned([[b.x0, b.z0], [b.x1, b.z0], [b.x1, b.z1], [b.x0, b.z1]], p.rot), y1: b.y1 };
}

/** A poly's own box in metres. */
function polyBox(p: Extract<MetricPart, { shape: "poly" }>): { x0: number; x1: number; y0: number; y1: number; z0: number; z1: number } {
  const as = p.pts.map((q) => q[0]);
  const cs = p.pts.map((q) => q[1]);
  const [a0, a1, c0, c1] = [Math.min(...as), Math.max(...as), Math.min(...cs), Math.max(...cs)];
  if (p.axis === "y") return { x0: a0, x1: a1, z0: c0, z1: c1, y0: p.from, y1: p.to };
  if (p.axis === "z") return { x0: a0, x1: a1, y0: c0, y1: c1, z0: p.from, z1: p.to };
  return { z0: a0, z1: a1, y0: c0, y1: c1, x0: p.from, x1: p.to };
}

/** Corners turned about their centre by `rot` degrees, as the 3D view turns a part (viewer/furniture.ts rotated). */
function turned(corners: P2[], rot: number | undefined): P2[] {
  if (!rot) return corners;
  const cx = (Math.min(...corners.map((c) => c[0])) + Math.max(...corners.map((c) => c[0]))) / 2;
  const cz = (Math.min(...corners.map((c) => c[1])) + Math.max(...corners.map((c) => c[1]))) / 2;
  const a = (rot * Math.PI) / 180;
  const c = Math.cos(a);
  const s = Math.sin(a);
  return corners.map(([x, z]) => [cx + (x - cx) * c - (z - cz) * s, cz + (x - cx) * s + (z - cz) * c]);
}

function fractionPart(p: MetricPart, W: number, D: number, H: number, cx: number, cz: number, over: { n: number }): PackPart {
  const bind = p.bind
    ? {
        ...p.bind,
        ...(p.bind.run ? { run: [round(p.bind.run[0] / W), round(p.bind.run[1] / H), round(p.bind.run[2] / D)] as [number, number, number] } : {}),
        // a path (#613) in metres in the kit's space: placed as a part is, x and z from the item's middle
        ...(p.bind.path ? { path: p.bind.path.map(([x, y, z, h]) => [round((x - cx) / W, 4), round(y / H, 4), round((z - cz) / D, 4), round(h, 1)] as PathPoint) } : {}),
      }
    : null;
  const look = { color: p.color, ...(p.edges ? { edges: p.edges } : {}), ...(p.top ? { top: p.top } : {}), ...(p.glow ? { glow: true } : {}), ...(bind ? { bind } : {}) };
  const span = (v: number, s: number) => {
    if (v / s > 1.002) over.n++;
    return clampS(v / s);
  };
  if (p.shape === "box") {
    return { shape: "box", x: clampF(round(((p.x0 + p.x1) / 2 - cx) / W)), z: clampF(round(((p.z0 + p.z1) / 2 - cz) / D)), w: span(p.x1 - p.x0, W), d: span(p.z1 - p.z0, D), y: round(p.y0 / H), h: span(p.y1 - p.y0, H), ...(p.rot ? { rot: round(p.rot, 3) } : {}), ...look };
  }
  if (p.shape === "sphere") {
    return { shape: "sphere", x: clampF(round(((p.x0 + p.x1) / 2 - cx) / W)), z: clampF(round(((p.z0 + p.z1) / 2 - cz) / D)), w: span(p.x1 - p.x0, W), d: span(p.z1 - p.z0, D), y: round(p.y0 / H), h: span(p.y1 - p.y0, H), ...look };
  }
  if (p.shape === "cyl") {
    return { shape: "cyl", x: clampF(round((p.cx - cx) / W)), z: clampF(round((p.cz - cz) / D)), w: span(2 * p.r, W), d: span(2 * p.r, D), y: round(p.y0 / H), h: span(p.y1 - p.y0, H), ...look };
  }
  const b = polyBox(p);
  const bw = Math.max(1e-6, b.x1 - b.x0);
  const bd = Math.max(1e-6, b.z1 - b.z0);
  const bh = Math.max(1e-6, b.y1 - b.y0);
  const [sa, sc, ca, cc] = p.axis === "y" ? [bw, bd, (b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2] : p.axis === "z" ? [bw, bh, (b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2] : [bd, bh, (b.z0 + b.z1) / 2, (b.y0 + b.y1) / 2];
  const pts = p.pts.map(([a, c]) => [clampF(round((a - ca) / sa, 4)), clampF(round((c - cc) / sc, 4))] as [number, number]);
  return {
    shape: "poly",
    ...(p.axis !== "y" ? { axis: p.axis } : {}),
    pts,
    x: clampF(round(((b.x0 + b.x1) / 2 - cx) / W)),
    z: clampF(round(((b.z0 + b.z1) / 2 - cz) / D)),
    w: span(bw, W),
    d: span(bd, D),
    y: round(Math.max(0, b.y0) / H),
    h: span(bh, H),
    ...(p.rot ? { rot: round(p.rot, 3) } : {}),
    ...look,
  };
}

/** The ring without points repeated one after another. */
function dedupe(pts: readonly P2[]): P2[] {
  const out: P2[] = [];
  for (const p of pts) {
    const last = out[out.length - 1];
    if (!last || Math.hypot(p[0] - last[0], p[1] - last[1]) > 1e-5) out.push([p[0], p[1]]);
  }
  if (out.length > 1 && Math.hypot(out[0][0] - out[out.length - 1][0], out[0][1] - out[out.length - 1][1]) < 1e-5) out.pop();
  return out;
}

/**
 * A band between a top and a bottom path (both from start to end along the first coordinate, upright steps allowed)
 * as rings of at most `max` points: one ring when it fits, else pieces cut in the middle of the top's level stretches
 * (a tread of a cut string), each piece the top's slice and the bottom's slice back. Neighbouring pieces share their cut.
 */
export function splitBand(top: readonly P2[], bottom: readonly P2[], max: number): P2[][] {
  if (top.length + bottom.length <= max) return [[...top, ...[...bottom].reverse()]];
  const t = top.map((q) => [q[0], q[1]] as P2);
  const m = bottom.map((q) => [q[0], q[1]] as P2);
  // where to cut: the middle of a level stretch of the top, every so many top points
  const per = Math.max(3, Math.floor((max - 6) / 1.4));
  const cuts: number[] = [];
  let since = 0;
  for (let i = 1; i < t.length; i++) {
    since++;
    const [a, c] = [t[i - 1], t[i]];
    if (since >= per && c[0] - a[0] > 1e-3 && Math.abs(c[1] - a[1]) < 1e-9 && i < t.length - 1) {
      cuts.push((a[0] + c[0]) / 2);
      since = 0;
    }
  }
  const insert = (path: P2[], u: number): number => {
    for (let i = 1; i < path.length; i++) {
      const [a, c] = [path[i - 1], path[i]];
      if (Math.abs(a[0] - u) < 1e-9) return i - 1;
      if (a[0] < u && c[0] > u) {
        path.splice(i, 0, [u, a[1] + ((c[1] - a[1]) * (u - a[0])) / (c[0] - a[0])]);
        return i;
      }
    }
    return path.length - 1;
  };
  const ti = [0];
  const bi = [0];
  for (const u of cuts) {
    ti.push(insert(t, u));
    bi.push(insert(m, u));
  }
  ti.push(t.length - 1);
  bi.push(m.length - 1);
  const out: P2[][] = [];
  for (let k = 1; k < ti.length; k++) out.push([...t.slice(ti[k - 1], ti[k] + 1), ...m.slice(bi[k - 1], bi[k] + 1).reverse()].slice(0, max));
  return out;
}

/** At most `max` points of a ring (every so many kept). */
function thin(ring: P2[], max: number): P2[] {
  if (ring.length <= max) return ring;
  const step = ring.length / max;
  return Array.from({ length: max }, (_, i) => ring[Math.floor(i * step)]);
}
