// Geometry primitives shared by walls, furniture and opening parts: merged vertex-coloured buffers
// with a per-vertex fold value (see build.ts), line buffers and vertical prisms.

import { BufferGeometry, Color, Float32BufferAttribute, ShapeUtils, Vector2 } from "three";
import type { Vec2 } from "../model.ts";
import { WALL_TINT } from "./palette.ts";

/** Line colours are added on top of the scene, so they are pre-scaled to their intended strength. */
export const EDGE_TOP = shade(0x37e0ff, 0.95);
export const EDGE_CUT = shade(0x37e0ff, 1);
export const EDGE_SOFT = shade(0x5b7cff, 0.34);
export const EDGE_BASE = shade(0x5b7cff, 0.22);

/** Direction the fake light comes from (x, z); faces turned towards it are slightly brighter. */
const LIGHT: Vec2 = [-0.55, 0.83];

/** How light a side facing (nx, nz) in the plan is drawn (unit normal). */
export const sideLight = (nx: number, nz: number): number => 0.8 + 0.14 * (nx * LIGHT[0] + nz * LIGHT[1] + 1);

export const ALWAYS = -1;
/** Fold kinds (value = kind * 16 + bucket), see build.ts. */
export const CUT_OFFSET = 16;
export const LOWER_OFFSET = 32;
export const CAP_OFFSET = 48;
/** Fold kind 4: the part of a tall piece of furniture above the cut height – folds away with the walls. */
export const FURN_OFFSET = 64;
/** Fold kind 5: the part of a stair above the ceiling of its floor. It goes with the floor above (fold.ts NO_UPSTAIRS, #869). */
export const UPSTAIRS_OFFSET = 80;
/** Fold kinds 6 and 7: what hangs on the wall of the bucket, below and above the cut height (#869). The wall as glass takes it along (hangs.ts). */
export const ON_WALL = 96;
export const ON_WALL_UP = 112;
/** On top of a thing's fold value: it hangs flat on a wall (a picture, a mirror) and goes with it in an open room (#831). */
export const HUNG = 0.25;
/** The same for a deeper one that hangs high: a wall cupboard, a cooker hood, a shelf (#869). */
export const HUNG_DEEP = 0.375;
/** A small device on a wall (a thermostat, a meter): faint while its wall is away, not gone (#869). */
export const SMALL = 0.3125;
/** The caps on the open room's cut walls (room-caps.ts): part of the room, and never cut themselves (#869). */
export const CAPPED = 0.4375;
/** A flat thing on a wall that its own room keeps (a radiator, a switch): beyond a wall that went it goes with that wall (#869). */
export const FLAT = 0.46875;
/** What is fixed to the ceiling, which is never drawn (a fan, a projector): seen from above it hangs in the air, and is faint. */
export const HUNG_UP = 0.125;
/** A small device there (a smoke alarm, an access point): from above it is not drawn at all (#869). */
export const HUNG_UP_SMALL = 0.1875;
/** A lawn, a path, a terrace: it reaches in under the house walls, and no open room has any of it (#869). */
export const OUTSIDE = 0.0625;

/** The glass of a screen (a monitor) in `m`: glass (3) like any other, but Day and High contrast draw it solid (#874, neon-glass.ts). */
export const SCREEN_GLASS = 3.25;

export class GeoBuffer {
  p: number[] = [];
  c: number[] = [];
  f: number[] = [];
  /** Texture coordinates; only kept when the buffer is created with uvs = true. */
  uv: number[] | null;
  /** Pattern atlas tile per vertex (floors only). */
  tile: number[] | null;
  /**
   * Material per vertex for the realistic look (#40, the numbers of role-materials.ts): null while everything drawn
   * is matt, so walls and floors carry none and their geometry stays as it was.
   */
  m: number[] | null = null;
  /** While an item draws: the material of a colour it draws with (its role's; undefined: not a role's colour). */
  private materialOf: ((hex: number) => number | undefined) | null = null;
  private mat = 0;
  /**
   * How far the buffer's own y = 0 stands above the floor (m). The ambient-occlusion ramp and the "raised, so it has an
   * underside" test count from the floor, so a model drawn about its pivot (a live part, #466) sets it and is shaded
   * like the same part drawn in place.
   */
  lift = 0;

  constructor(uvs = false, tiles = false) {
    this.uv = uvs ? [] : null;
    this.tile = tiles ? [] : null;
  }

  /** Draws with materials per colour (an item's roles) until it is called again; returns the ones before. */
  useMaterials(materialOf: ((hex: number) => number | undefined) | null): ((hex: number) => number | undefined) | null {
    const was = this.materialOf;
    this.materialOf = materialOf;
    this.mat = 0;
    return was;
  }

  /**
   * The next triangles are drawn in the colour `hex`: they take its material, or the one of `or` (a top drawn a
   * little lighter than its side takes the side's); matt for any other colour.
   */
  paint(hex: number, or = hex): void {
    const m = this.materialOf ? (this.materialOf(hex) ?? this.materialOf(or) ?? 0) : 0;
    this.mat = m;
    if (m && !this.m) this.m = new Array<number>(this.p.length / 3).fill(0);
  }

  tri(a: number[], b: number[], c: number[], ca: Color, cb: Color = ca, cc: Color = ca, uv?: number[], fold = ALWAYS, tile: [number, number] = [0, 1]): void {
    this.p.push(...a, ...b, ...c);
    this.c.push(ca.r, ca.g, ca.b, cb.r, cb.g, cb.b, cc.r, cc.g, cc.b);
    this.f.push(fold, fold, fold);
    if (this.m) this.m.push(this.mat, this.mat, this.mat);
    // without explicit uvs, point into an empty spot of the texture
    // no `a?.b(...x)`: old Fire-tablet WebViews (before Chrome 91) fail on it (see build.mjs)
    if (this.uv) this.uv.push(...(uv ?? [0.5, 0.5, 0.5, 0.5, 0.5, 0.5]));
    if (this.tile) this.tile.push(...tile, ...tile, ...tile);
  }

  /** Triangles in the buffer, the appended copies included. */
  get count(): number {
    return this.sealedTris + this.p.length / 9;
  }

  /**
   * A copy of the triangles from `fromTri` on (#131: an item's triangles, kept for the next build). Like every index
   * into `p`, `fromTri` counts from the last `append` (the arrays hold only what was drawn since).
   */
  slice(fromTri: number): GeoSlice {
    const v = fromTri * 3;
    const part = (a: number[] | null, n: number) => (a ? Float32Array.from(a.slice(v * n)) : null);
    return { p: part(this.p, 3)!, c: part(this.c, 3)!, f: part(this.f, 1)!, m: part(this.m, 1), uv: part(this.uv, 2), tile: part(this.tile, 2) };
  }

  /**
   * Adds triangles copied with `slice` from a buffer made the same way (uvs, tiles). They are not copied into the
   * arrays: what was drawn so far is put aside with them and `p`, `c` ... start empty again; geometry() joins it all.
   */
  append(s: GeoSlice): void {
    this.seal();
    this.sealed.push(s);
    this.sealedTris += s.p.length / 9;
  }

  private sealed: GeoSlice[] = [];
  private sealedTris = 0;

  private seal(): void {
    if (!this.p.length) return;
    const tail = this.slice(0);
    this.sealed.push(tail);
    this.sealedTris += this.p.length / 9;
    this.p = [];
    this.c = [];
    this.f = [];
    this.m = null;
    if (this.uv) this.uv = [];
    if (this.tile) this.tile = [];
  }

  private joined(): BufferGeometry {
    this.seal();
    const parts = this.sealed;
    const join = (pick: (s: GeoSlice) => Float32Array | null, n: number, fill: number): Float32Array => {
      const out = new Float32Array(this.sealedTris * 3 * n);
      let at = 0;
      for (const s of parts) {
        const a = pick(s);
        const len = (s.p.length / 3) * n;
        if (a) out.set(a, at);
        else if (fill) out.fill(fill, at, at + len);
        at += len;
      }
      return out;
    };
    const g = new BufferGeometry();
    g.setAttribute("position", new Float32BufferAttribute(join((s) => s.p, 3, 0), 3));
    g.setAttribute("color", new Float32BufferAttribute(join((s) => s.c, 3, 0), 3));
    g.setAttribute("fold", new Float32BufferAttribute(join((s) => s.f, 1, 0), 1));
    if (this.uv) g.setAttribute("uv", new Float32BufferAttribute(join((s) => s.uv, 2, 0.5), 2));
    if (this.tile) g.setAttribute("tile", new Float32BufferAttribute(join((s) => s.tile, 2, 0), 2));
    if (parts.some((s) => s.m)) g.setAttribute("fp3dMat", new Float32BufferAttribute(join((s) => s.m, 1, 0), 1));
    g.computeBoundingSphere();
    return g;
  }

  geometry(): BufferGeometry {
    if (this.sealed.length) return this.joined();
    const g = new BufferGeometry();
    g.setAttribute("position", new Float32BufferAttribute(this.p, 3));
    g.setAttribute("color", new Float32BufferAttribute(this.c, 3));
    g.setAttribute("fold", new Float32BufferAttribute(this.f, 1));
    if (this.uv) g.setAttribute("uv", new Float32BufferAttribute(this.uv, 2));
    if (this.tile) g.setAttribute("tile", new Float32BufferAttribute(this.tile, 2));
    if (this.m) g.setAttribute("fp3dMat", new Float32BufferAttribute(this.m, 1));
    g.computeBoundingSphere();
    return g;
  }
}

/** Triangles copied out of a GeoBuffer (#131), as 32-bit floats like the geometry they end up in. */
export interface GeoSlice {
  p: Float32Array;
  c: Float32Array;
  f: Float32Array;
  m: Float32Array | null;
  uv: Float32Array | null;
  tile: Float32Array | null;
}

/** Line segments copied out of a LineBuffer (#131). */
export interface LineSlice {
  p: Float32Array;
  c: Float32Array;
  f: Float32Array;
}

export class LineBuffer {
  p: number[] = [];
  c: number[] = [];
  f: number[] = [];

  /** A copy of the segments from vertex `fromVertex` on, counted from the last `append` (#131). */
  slice(fromVertex: number): LineSlice {
    return { p: Float32Array.from(this.p.slice(fromVertex * 3)), c: Float32Array.from(this.c.slice(fromVertex * 3)), f: Float32Array.from(this.f.slice(fromVertex)) };
  }

  /** Adds segments copied with `slice`; like GeoBuffer.append, the arrays start empty again after it. */
  append(s: LineSlice): void {
    if (this.p.length) this.sealed.push(this.slice(0));
    this.p = [];
    this.c = [];
    this.f = [];
    this.sealed.push(s);
  }

  private sealed: LineSlice[] = [];

  /** Vertices in the buffer, the appended copies included (#268: where an item's edges lie). */
  get count(): number {
    return this.sealed.reduce((n, s) => n + s.f.length, 0) + this.f.length;
  }

  seg(a: number[], b: number[], color: Color = EDGE_TOP, fold = ALWAYS): void {
    this.p.push(...a, ...b);
    this.c.push(color.r, color.g, color.b, color.r, color.g, color.b);
    this.f.push(fold, fold);
  }

  /** A vertical or sloped segment split at the cut height: below always visible, above with the bucket. */
  segSplit(a: number[], b: number[], color: Color, cut: number, bucket: number): void {
    const [lo, hi] = a[1] <= b[1] ? [a, b] : [b, a];
    if (hi[1] <= cut + 1e-6 || bucket < 0) return this.seg(lo, hi, color, ALWAYS);
    if (lo[1] >= cut - 1e-6) return this.seg(lo, hi, color, bucket);
    const t = (cut - lo[1]) / (hi[1] - lo[1]);
    const mid = [lo[0] + (hi[0] - lo[0]) * t, cut, lo[2] + (hi[2] - lo[2]) * t];
    this.seg(lo, mid, color, ALWAYS);
    this.seg(mid, hi, color, bucket);
  }

  geometry(): BufferGeometry {
    const g = new BufferGeometry();
    if (this.sealed.length) {
      if (this.p.length) this.append({ p: new Float32Array(0), c: new Float32Array(0), f: new Float32Array(0) });
      const join = (pick: (s: LineSlice) => Float32Array) => {
        const out = new Float32Array(this.sealed.reduce((n, s) => n + pick(s).length, 0));
        let at = 0;
        for (const s of this.sealed) {
          out.set(pick(s), at);
          at += pick(s).length;
        }
        return out;
      };
      g.setAttribute("position", new Float32BufferAttribute(join((s) => s.p), 3));
      g.setAttribute("color", new Float32BufferAttribute(join((s) => s.c), 3));
      g.setAttribute("fold", new Float32BufferAttribute(join((s) => s.f), 1));
      return g;
    }
    g.setAttribute("position", new Float32BufferAttribute(this.p, 3));
    g.setAttribute("color", new Float32BufferAttribute(this.c, 3));
    g.setAttribute("fold", new Float32BufferAttribute(this.f, 1));
    return g;
  }
}

/**
 * Cut the triangles from `fromTri` on at the height `cut`: pieces above it get `fold`, pieces below keep
 * theirs; a triangle across the plane is split (its colours and uvs interpolated). New triangles go to
 * the end of the buffer, so the range stays contiguous. For tall furniture in the cut view. `cap`: what stays is
 * closed with a flat lid of this colour, else one looks into a hollow post.
 */
export function cutAbove(buf: GeoBuffer, fromTri: number, cut: number, fold: number, cap?: Color): void {
  const rims: Rim[] = [];
  const eps = 1e-6;
  const uvN = buf.uv ? 2 : 0;
  const read = (tri: number, k: number) => {
    const v = tri * 3 + k;
    return {
      p: buf.p.slice(v * 3, v * 3 + 3),
      c: buf.c.slice(v * 3, v * 3 + 3),
      uv: buf.uv ? buf.uv.slice(v * 2, v * 2 + 2) : null,
      tile: buf.tile ? buf.tile.slice(v * 2, v * 2 + 2) : null,
      m: buf.m ? buf.m[v] : 0,
    };
  };
  type V = ReturnType<typeof read>;
  const mix = (a: V, b: V, t: number): V => ({
    p: a.p.map((x, i) => x + (b.p[i] - x) * t),
    c: a.c.map((x, i) => x + (b.c[i] - x) * t),
    uv: a.uv && b.uv ? a.uv.map((x, i) => x + (b.uv![i] - x) * t) : null,
    tile: a.tile,
    m: a.m,
  });
  const write = (tri: number, vs: V[], f: number) => {
    for (let k = 0; k < 3; k++) {
      const v = tri * 3 + k;
      for (let i = 0; i < 3; i++) {
        buf.p[v * 3 + i] = vs[k].p[i];
        buf.c[v * 3 + i] = vs[k].c[i];
      }
      if (buf.uv && vs[k].uv) for (let i = 0; i < uvN; i++) buf.uv[v * 2 + i] = vs[k].uv![i];
      if (buf.tile && vs[k].tile) for (let i = 0; i < 2; i++) buf.tile[v * 2 + i] = vs[k].tile![i];
      buf.f[v] = f;
    }
  };
  const append = (vs: V[], f: number) => {
    const tri = buf.p.length / 9;
    for (const v of vs) {
      buf.p.push(...v.p);
      buf.c.push(...v.c);
      buf.f.push(f);
      if (buf.uv) buf.uv.push(...(v.uv ?? [0.5, 0.5]));
      if (buf.tile) buf.tile.push(...(v.tile ?? [0, 1]));
      if (buf.m) buf.m.push(v.m);
    }
    return tri;
  };
  const n = buf.p.length / 9;
  for (let tri = fromTri; tri < n; tri++) {
    const vs = [read(tri, 0), read(tri, 1), read(tri, 2)];
    const above = vs.map((v) => v.p[1] > cut + eps);
    const below = vs.map((v) => v.p[1] < cut - eps);
    if (!above.some(Boolean)) continue;
    if (!below.some(Boolean)) {
      for (let k = 0; k < 3; k++) buf.f[tri * 3 + k] = fold;
      continue;
    }
    const keep = buf.f[tri * 3];
    const at = (a: V, b: V) => mix(a, b, (cut - a.p[1]) / (b.p[1] - a.p[1]));
    const up = above.filter(Boolean).length;
    // rotate so the odd vertex comes first, keeping the cyclic order (and so the winding)
    const odd = up === 1 ? above.indexOf(true) : above.indexOf(false);
    const a = vs[odd];
    const b = vs[(odd + 1) % 3];
    const c = vs[(odd + 2) % 3];
    const ab = at(a, b);
    const ca = at(c, a);
    if (cap) rims.push(up === 1 ? [ca.p, ab.p, keep] : [ab.p, ca.p, keep]);
    if (up === 1) {
      // a above: a small cap above, the rest below
      write(tri, [a, ab, ca], fold);
      append([ab, b, c], keep);
      append([ab, c, ca], keep);
    } else {
      // a below: a small piece below, the rest above
      write(tri, [a, ab, ca], keep);
      append([ab, b, c], fold);
      append([ab, c, ca], fold);
    }
  }
  if (cap) capRims(buf, rims, cut, cap);
}

/** Where a cut goes through a triangle: from here to there, and the fold value of what stays. */
type Rim = [number[], number[], number];
/** Closes solids that `cutAbove` opened: the rims of the cut, joined into rings, each with a flat lid. */
function capRims(buf: GeoBuffer, rims: readonly Rim[], y: number, color: Color): void {
  const same = (a: readonly number[], b: readonly number[]) => Math.abs(a[0]! - b[0]!) + Math.abs(a[2]! - b[2]!) < 1e-5;
  const left = [...rims];
  while (left.length) {
    const [first, second, fold] = left.shift()!;
    const ring: Vec2[] = [[first[0]!, first[2]!]];
    let end = second;
    while (!same(end, first)) {
      const k = left.findIndex((r) => same(r[0], end));
      if (k < 0) break;
      ring.push([end[0]!, end[2]!]);
      end = left.splice(k, 1)[0]![1];
    }
    if (!same(end, first) || ring.length < 3) continue;
    for (const [a, b, c] of triangulate(ring, [])) {
      const [p, q, r] = [ring[a]!, ring[b]!, ring[c]!];
      const up = (q[1] - p[1]) * (r[0] - p[0]) - (q[0] - p[0]) * (r[1] - p[1]) > 0;
      const at = (v: Vec2) => [v[0], y, v[1]];
      buf.tri(at(p), at(up ? q : r), at(up ? r : q), color, color, color, undefined, fold);
    }
  }
}

/** The same for edge lines: segments from `fromSeg` on are split at the cut height, the upper part gets `fold`. */
export function cutLinesAbove(lines: LineBuffer, fromSeg: number, cut: number, fold: number): void {
  const n = lines.p.length / 6;
  for (let s = fromSeg; s < n; s++) {
    const a = lines.p.slice(s * 6, s * 6 + 3);
    const b = lines.p.slice(s * 6 + 3, s * 6 + 6);
    const [lo, hi] = a[1] <= b[1] ? [a, b] : [b, a];
    if (hi[1] <= cut + 1e-6) continue;
    if (lo[1] >= cut - 1e-6) {
      lines.f[s * 2] = fold;
      lines.f[s * 2 + 1] = fold;
      continue;
    }
    const t = (cut - lo[1]) / (hi[1] - lo[1]);
    const mid = [lo[0] + (hi[0] - lo[0]) * t, cut, lo[2] + (hi[2] - lo[2]) * t];
    // the lower part stays in place, the upper part is appended
    for (let i = 0; i < 3; i++) {
      lines.p[s * 6 + i] = lo[i];
      lines.p[s * 6 + 3 + i] = mid[i];
    }
    const col = lines.c.slice(s * 6, s * 6 + 3);
    lines.p.push(...mid, ...hi);
    lines.c.push(...col, ...col);
    lines.f.push(fold, fold);
  }
}

/**
 * Light round a panel that fades out evenly on all sides, round its corners too: with straight corners and one step it
 * was a frame, a box on the wall (#869). `at`: the panel's own plane.
 */
export function softHalo(buf: GeoBuffer, at: (x: number, y: number) => number[], r: { x0: number; x1: number; y0: number; y1: number }, reach: number, color: Color): void {
  const TURN = 6;
  const ring = (k: number) => [[r.x1, r.y1], [r.x0, r.y1], [r.x0, r.y0], [r.x1, r.y0]].flatMap(([x, y], q) =>
    Array.from({ length: TURN + 1 }, (_, i) => {
      const a = (q + i / TURN) * (Math.PI / 2);
      return at(x! + Math.cos(a) * reach * k, y! + Math.sin(a) * reach * k);
    }));
  const steps = [0, 0.15, 0.35, 0.6, 1];
  const light = (k: number) => color.clone().multiplyScalar((1 - k) ** 2.5);
  for (let s = 1; s < steps.length; s++) {
    const [a, b, ca, cb] = [ring(steps[s - 1]!), ring(steps[s]!), light(steps[s - 1]!), light(steps[s]!)];
    a.forEach((p, i) => {
      const j = (i + 1) % a.length;
      if (s > 1 || i % (TURN + 1) === TURN) buf.tri(p, b[j]!, a[j]!, ca, cb, ca);
      buf.tri(p, b[i]!, b[j]!, ca, cb, cb);
    });
  }
}

/** Colour scaled by k with channels clamped to 1 (Color.multiplyScalar alone can overflow). */
/** Degrees to radians. */
export const DEG = Math.PI / 180;

export function shade(hex: number, k: number): Color {
  const c = new Color(hex).multiplyScalar(k);
  c.r = Math.min(1, c.r);
  c.g = Math.min(1, c.g);
  c.b = Math.min(1, c.b);
  return c;
}

/** Twice the signed area of a ring in (x, z): positive when counter-clockwise. */
function ringArea(ring: Vec2[]): number {
  let a = 0;
  for (let i = 0; i < ring.length; i++) {
    const p = ring[i];
    const q = ring[(i + 1) % ring.length];
    a += p[0] * q[1] - q[0] * p[1];
  }
  return a;
}

export function triangulate(poly: Vec2[], holes: Vec2[][] = []): number[][] {
  const contour = poly.map(([x, z]) => new Vector2(x, z));
  return ShapeUtils.triangulateShape(
    contour,
    holes.map((h) => h.map(([x, z]) => new Vector2(x, z))),
  );
}

/**
 * Vertical prism over a counter-clockwise polygon. Side colours fade darker towards the floor (baked
 * occlusion) and vary slightly with the direction the face points to, so neighbouring faces separate.
 */
/**
 * A box whose top rectangle differs from the bottom one (sloped sides): `lo` and `hi` are the four
 * corners in the same order. Faces that tilt upwards blend towards the top colour.
 */
export function pushLoft(buf: GeoBuffer, lo: Vec2[], hi: Vec2[], y0: number, y1: number, side: number, top: number): void {
  const topC = new Color(top);
  const k = (y: number) => 0.5 + 0.5 * Math.min(1, Math.max(0, (y + buf.lift) / 1.6));
  for (let i = 0; i < 4; i++) {
    const a = lo[i];
    const b = lo[(i + 1) % 4];
    const A = hi[i];
    const B = hi[(i + 1) % 4];
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const l = Math.hypot(dx, dz);
    if (l < 1e-6) continue;
    const facing = ((dz / l) * LIGHT[0] - (dx / l) * LIGHT[1] + 1) / 2;
    const dir = 0.8 + 0.28 * facing;
    // how far the face leans back: the top edge moved inwards (the outward normal is (dz, -dx))
    const lean = ((A[0] + B[0] - a[0] - b[0]) / 2) * (-dz / l) + ((A[1] + B[1] - a[1] - b[1]) / 2) * (dx / l);
    const up = Math.max(0, Math.min(1, lean / Math.max(1e-6, Math.hypot(lean, y1 - y0))));
    const lo1 = shade(side, k(y0) * dir).lerp(topC, up);
    const hi1 = shade(side, k(y1) * dir).lerp(topC, up);
    // a face leaning back more than half way is drawn like the top
    buf.paint(up > 0.5 ? top : side, side);
    buf.tri([a[0], y0, a[1]], [A[0], y1, A[1]], [B[0], y1, B[1]], lo1, hi1, hi1);
    buf.tri([a[0], y0, a[1]], [B[0], y1, B[1]], [b[0], y0, b[1]], lo1, hi1, lo1);
  }
  const [h0, h1, h2, h3] = hi;
  if (Math.hypot(h2[0] - h0[0], h2[1] - h0[1]) > 1e-4) {
    buf.paint(top, side);
    buf.tri([h0[0], y1, h0[1]], [h2[0], y1, h2[1]], [h1[0], y1, h1[1]], topC);
    buf.tri([h0[0], y1, h0[1]], [h3[0], y1, h3[1]], [h2[0], y1, h2[1]], topC);
  }
}

/**
 * A prism lying in any direction: the flat polygon `face` (world points, any order of turn) pushed along `dir`. A
 * winder's wedge (pushed up), a stringer's side view or a sloped handrail (pushed across): one piece instead of
 * layers of boxes. Faces are lit like the boxes' sides by where they look; those looking up take `top`.
 * Ported from NeonPlan 3D 4.0.7 (MIT, Mastershort).
 */
export function pushSlab(buf: GeoBuffer, face: [number, number, number][], dir: [number, number, number], side: number, top: number): void {
  const n = face.length;
  const len = Math.hypot(dir[0], dir[1], dir[2]);
  if (n < 3 || len < 1e-5) return;
  const sub = (a: number[], b: number[]) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const cross = (a: number[], b: number[]) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  // a basis of the face's plane: u x v points against dir, the outside of the first face
  const dh = dir.map((v) => v / len);
  const u0 = sub(face[1], face[0]);
  const ul = Math.hypot(u0[0], u0[1], u0[2]) || 1;
  const u = u0.map((v) => v / ul);
  const v = cross(u, dh);
  const flat: Vec2[] = face.map((p) => [dot(sub(p, face[0]), u), dot(sub(p, face[0]), v)]);
  // counter-clockwise in (u, v) from here on
  if (ringArea(flat) < 0) {
    face = [...face].reverse();
    flat.reverse();
  }
  const topC = new Color(top);
  const k = (y: number) => 0.5 + 0.5 * Math.min(1, Math.max(0, (y + buf.lift) / 1.6));
  const tint = (nrm: number[], y: number): Color => {
    const l = Math.hypot(nrm[0], nrm[1], nrm[2]) || 1;
    const ny = nrm[1] / l;
    if (ny < -0.7) return shade(side, 0.55);
    const hl = Math.hypot(nrm[0], nrm[2]);
    const facing = hl > 1e-6 ? ((nrm[0] / hl) * LIGHT[0] + (nrm[2] / hl) * LIGHT[1] + 1) / 2 : 0.5;
    return shade(side, k(y) * (0.8 + 0.28 * facing)).lerp(topC, Math.max(0, ny));
  };
  const far = face.map((p) => [p[0] + dir[0], p[1] + dir[1], p[2] + dir[2]]);
  const put = (a: number[], b: number[], c: number[]) => {
    const nrm = cross(sub(b, a), sub(c, a));
    // a face looking more up than sideways takes the top's material, as a loft's leaning faces do
    buf.paint(nrm[1] / (Math.hypot(nrm[0], nrm[1], nrm[2]) || 1) > 0.5 ? top : side, side);
    buf.tri(a, b, c, tint(nrm, a[1]), tint(nrm, b[1]), tint(nrm, c[1]));
  };
  for (const [i, j, l] of triangulate(flat)) {
    // (the triangulation keeps no turn: each triangle is turned so the first face looks out, against dir)
    const ccwTri = (flat[j][0] - flat[i][0]) * (flat[l][1] - flat[i][1]) - (flat[j][1] - flat[i][1]) * (flat[l][0] - flat[i][0]) > 0;
    const [a, b, c] = ccwTri ? [i, j, l] : [i, l, j];
    put(face[a], face[b], face[c]);
    put(far[a], far[c], far[b]);
  }
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    put(face[i], far[j], face[j]);
    put(face[i], far[i], far[j]);
  }
}

/**
 * A cylinder lying along the x or z axis (wheels, rollers, pipes): `at` maps the along-axis value
 * and the across value to world (x, z); `c` is the across-centre, `cy` the centre height.
 */
type V3 = [number, number, number];

export function pushLyingCyl(buf: GeoBuffer, at: (along: number, across: number) => Vec2, a0: number, a1: number, c: number, cy: number, r: number, side: number, cap: number, n: number): void {
  const capC = new Color(cap);
  const ring: { y: number; s: number }[] = [];
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2;
    ring.push({ y: cy + Math.cos(t) * r, s: c + Math.sin(t) * r });
  }
  const P = (along: number, i: number): V3 => {
    const p = at(along, ring[i % n].s);
    return [p[0], ring[i % n].y, p[1]];
  };
  const axis0 = at(a0, c);
  const axis1 = at(a1, c);
  // every face turned outwards, whatever way `at` maps the axes (along z the swap of x and z mirrors the winding,
  // and the two caps need opposite windings): a face pointing inwards is culled and the part looks hollow (#534)
  const tri = (p: V3, q: V3, w: V3, out: V3, col: Color) => {
    const n0 = (q[1] - p[1]) * (w[2] - p[2]) - (q[2] - p[2]) * (w[1] - p[1]);
    const n1 = (q[2] - p[2]) * (w[0] - p[0]) - (q[0] - p[0]) * (w[2] - p[2]);
    const n2 = (q[0] - p[0]) * (w[1] - p[1]) - (q[1] - p[1]) * (w[0] - p[0]);
    if (n0 * out[0] + n1 * out[1] + n2 * out[2] < 0) buf.tri(p, w, q, col);
    else buf.tri(p, q, w, col);
  };
  buf.paint(side);
  for (let i = 0; i < n; i++) {
    const mid = ((i + 0.5) / n) * Math.PI * 2;
    const col = shade(side, 0.62 + 0.4 * Math.max(0, Math.cos(mid)));
    // outwards: from the axis to the middle of the strip
    const m = at((a0 + a1) / 2, c + Math.sin(mid) * r);
    const o = at((a0 + a1) / 2, c);
    const out: V3 = [m[0] - o[0], Math.cos(mid) * r, m[1] - o[1]];
    tri(P(a0, i), P(a1, i + 1), P(a1, i), out, col);
    tri(P(a0, i), P(a0, i + 1), P(a1, i + 1), out, col);
  }
  for (const [along, from, to] of [
    [a0, axis1, axis0],
    [a1, axis0, axis1],
  ] as const) {
    buf.paint(cap, side);
    const m = at(along, c);
    const centre: V3 = [m[0], cy, m[1]];
    const out: V3 = [to[0] - from[0], 0, to[1] - from[1]];
    for (let i = 0; i < n; i++) tri(centre, P(along, i), P(along, i + 1), out, capC);
  }
}

/** A part of a level face with a colour of its own. */
export interface FlatPart {
  poly: Vec2[];
  color: number | null;
}

/** How light a curved opening's side is where it stands upright: between its sill (1) and its head (0.55). */
const UPRIGHT = 0.775;

/** A colour with the wall colours' mark (palette.ts WALL_TINT). */
const marked = (c: Color): Color => c.setRGB(c.r + WALL_TINT, c.g + WALL_TINT, c.b + WALL_TINT);

export function pushPrism(
  buf: GeoBuffer,
  poly: Vec2[],
  y0: number,
  y1: number | ((x: number, z: number) => number),
  side: number,
  top: number,
  opts: {
    aoFrom?: number;
    fold?: number;
    topFold?: number;
    bottom?: boolean;
    topFace?: boolean;
    holes?: Vec2[][];
    skipSide?: (a: Vec2, b: Vec2) => boolean;
    /**
     * Only these height bands of a side are drawn, each clipped to the prism (the rest lies against a neighbouring
     * solid, #1182); null draws the side whole.
     */
    sideBands?: (a: Vec2, b: Vec2) => [number, number][] | null;
    /** A bottom that follows a height function instead of `y0`: the wall over a window with a sloped top (#663). */
    bottomY?: (x: number, z: number) => number;
    /** An own colour for one side (a wall colour, #437): given the side's corners and its outward unit normal in the plan. */
    sideColor?: (a: Vec2, b: Vec2, nx: number, nz: number) => number | null;
    /** A side in several colours along its way, each up to `to` (the inside of an opening, #921); null: one colour. */
    sideParts?: (a: Vec2, b: Vec2) => { to: Vec2; color: number | null }[] | null;
    /** The top or the bottom in parts with a colour each (null: the plain one): the sill and the head of an opening. */
    topParts?: FlatPart[] | null;
    bottomParts?: FlatPart[] | null;
    /** How level a curved top or bottom lies at a point (1 level, 0 upright): its light runs on smoothly round the curve. */
    topLevel?: ((p: Vec2) => number) | null;
    bottomLevel?: ((p: Vec2) => number) | null;
  } = {},
): void {
  // a top that follows a height function (a wall ending under a roof slope): planar for a wall piece
  // within one roof plane, so the top quad and the vertical sides stay flat
  const low = opts.bottomY;
  const botY = low ? (p: Vec2) => low(p[0], p[1]) : () => y0;
  const topY = typeof y1 === "number" ? () => y1 : (p: Vec2) => Math.max(botY(p) + 0.002, y1(p[0], p[1]));
  const aoFrom = opts.aoFrom ?? y0;
  const fold = opts.fold ?? ALWAYS;
  const k = (y: number) => 0.5 + 0.5 * Math.min(1, Math.max(0, (y + buf.lift - aoFrom) / 1.6));
  // holes (an area with a patch cut out): their rings run clockwise so the inner sides face the hole
  const holes = (opts.holes ?? []).map((h) => (ringArea(h) > 0 ? [...h].reverse() : h));
  const all = holes.length ? [...poly, ...holes.flat()] : poly;
  const tris = opts.topFace === false && !opts.bottom ? [] : triangulate(poly, holes);
  const flat = (parts: FlatPart[], y: (p: Vec2) => number, up: boolean, light: number, plain: Color) => {
    for (const part of parts) {
      const level = up ? opts.topLevel : opts.bottomLevel;
      const flatCol = part.color === null ? plain : marked(shade(part.color, light));
      const col = (p: Vec2): Color => {
        if (!level) return flatCol;
        const v = level(p);
        // an upright face lies halfway between what looks up and what looks down
        return part.color === null ? shade(side, UPRIGHT).lerp(plain, v) : marked(shade(part.color, UPRIGHT + (light - UPRIGHT) * v));
      };
      for (const [i, j, l] of triangulate(part.poly, [])) {
        const [a, b, c] = up ? [part.poly[i], part.poly[l], part.poly[j]] : [part.poly[i], part.poly[j], part.poly[l]];
        buf.tri([a[0], y(a), a[1]], [b[0], y(b), b[1]], [c[0], y(c), c[1]], col(a), col(b), col(c), undefined, up ? (opts.topFold ?? fold) : fold);
      }
    }
  };
  const topParts = opts.topParts ?? (opts.topLevel ? [{ poly, color: null }] : null);
  const bottomParts = opts.bottomParts ?? (opts.bottomLevel ? [{ poly, color: null }] : null);
  if (opts.topFace !== false && topParts) {
    buf.paint(top, side);
    flat(topParts, topY, true, 1, new Color(top));
  } else if (opts.topFace !== false) {
    buf.paint(top, side);
    const topC = new Color(top);
    for (const [i, j, l] of tris) {
      // polygon is counter-clockwise in (x, z); seen from above (+y) that is clockwise, so swap
      const a = all[i];
      const b = all[j];
      const c = all[l];
      buf.tri([a[0], topY(a), a[1]], [c[0], topY(c), c[1]], [b[0], topY(b), b[1]], topC, topC, topC, undefined, opts.topFold ?? fold);
    }
  }
  buf.paint(side);
  if (opts.bottom) {
    const botC = shade(side, 0.55);
    if (bottomParts) flat(bottomParts, botY, false, 0.55, botC);
    else for (const [i, j, l] of tris) {
      const a = all[i];
      const b = all[j];
      const c = all[l];
      buf.tri([a[0], botY(a), a[1]], [b[0], botY(b), b[1]], [c[0], botY(c), c[1]], botC, botC, botC, undefined, fold);
    }
  }
  for (const ring of [poly, ...holes]) {
    // the outward side of a counter-clockwise ring (x, z) lies at (dz, -dx); a clockwise one (a hole) the other way
    const ccw = !opts.sideColor || ringArea(ring) > 0;
    for (let i = 0; i < ring.length; i++) {
      const from = ring[i];
      const end = ring[(i + 1) % ring.length];
      const dx = end[0] - from[0];
      const dz = end[1] - from[1];
      const l = Math.hypot(dx, dz);
      if (l < 1e-6 || opts.skipSide?.(from, end)) continue;
      const dir = sideLight(dz / l, -dx / l);
      const bands = opts.sideBands?.(from, end);
      let a = from;
      for (const { to: b, color: own } of opts.sideParts?.(from, end) ?? [{ to: end, color: opts.sideColor ? opts.sideColor(from, end, (ccw ? dz : -dz) / l, (ccw ? -dx : dx) / l) : null }]) {
        const ya = topY(a);
        const yb = topY(b);
        const col = own ?? side;
        const p = a;
        const face = (u: number, va: number, vb: number, w = u) => {
          const lo = shade(col, k(u) * dir);
          const loB = w === u ? lo : shade(col, k(w) * dir);
          const hiA = shade(col, k(va) * dir);
          const hiB = shade(col, k(vb) * dir);
          if (own !== null) for (const c of w === u ? [lo, hiA, hiB] : [lo, loB, hiA, hiB]) marked(c);
          buf.tri([p[0], u, p[1]], [p[0], va, p[1]], [b[0], vb, b[1]], lo, hiA, hiB, undefined, fold);
          buf.tri([p[0], u, p[1]], [b[0], vb, b[1]], [b[0], w, b[1]], lo, hiB, loB, undefined, fold);
        };
        if (!bands) face(botY(a), ya, yb, botY(b));
        else for (const [u0, v] of bands) {
          const u = Math.max(u0, low ? Math.min(botY(a), botY(b)) : y0);
          const va = Math.max(u, Math.min(v, ya));
          const vb = Math.max(u, Math.min(v, yb));
          if (Math.max(va, vb) - u > 1e-4) face(u, va, vb);
        }
        a = b;
      }
    }
  }
}


/** A ring of a turned or rounded solid: points (counter-clockwise in x, z, the same count in every ring) at height y. */
export interface Ring {
  pts: Vec2[];
  y: number;
}

/**
 * Draws triangles shaded like the round shapes (#4, #252): sides fade darker towards the floor and vary with the
 * direction they face; faces that tilt upwards blend towards the top colour, faces that tilt downwards darken like an
 * underside. The triangles must face outwards (counter-clockwise seen from outside).
 */
export function shadedTri(buf: GeoBuffer, side: number, top: number): (a: V3, b: V3, c: V3) => void {
  const topC = new Color(top);
  const k = (y: number) => 0.5 + 0.5 * Math.min(1, Math.max(0, (y + buf.lift) / 1.6));
  return (a: V3, b: V3, c: V3) => {
    const ux = b[0] - a[0];
    const uy = b[1] - a[1];
    const uz = b[2] - a[2];
    const vx = c[0] - a[0];
    const vy = c[1] - a[1];
    const vz = c[2] - a[2];
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz);
    if (l < 1e-10) return;
    const flat = Math.hypot(nx, nz);
    const facing = flat > 1e-9 ? ((nx / flat) * LIGHT[0] + (nz / flat) * LIGHT[1] + 1) / 2 : 0.5;
    const dir = 0.8 + 0.28 * facing;
    const up = ny / l;
    const col = (y: number) => {
      const c = shade(side, k(y) * dir * (up < 0 ? 1 + 0.45 * up : 1));
      return up > 0 ? c.lerp(topC, up) : c;
    };
    buf.paint(up > 0.5 ? top : side, side);
    buf.tri(a, b, c, col(a[1]), col(b[1]), col(c[1]));
  };
}

/**
 * A closed solid stitched from rings (spheres, lathes, rounded boxes, #4): each ring is joined to the next by a band
 * of quads; the first ring is closed with a flat cap facing down, the last with one facing up (a ring shrunk to a
 * point needs none). Rings run counter-clockwise and, as a profile seen from the side, counter-clockwise from the
 * bottom cap to the top cap: the faces then point outwards also where a profile turns back inwards (inside a bowl).
 * Like the prisms, sides fade darker towards the floor and vary with the direction they face; faces that tilt upwards
 * blend towards the top colour, faces that tilt downwards darken like an underside.
 */
export function pushRings(buf: GeoBuffer, rings: Ring[], side: number, top: number): void {
  if (rings.length < 2) return;
  const tri = shadedTri(buf, side, top);
  const P = (r: Ring, i: number): V3 => {
    const p = r.pts[i % r.pts.length];
    return [p[0], r.y, p[1]];
  };
  for (let j = 0; j + 1 < rings.length; j++) {
    const lo = rings[j];
    const hi = rings[j + 1];
    for (let i = 0; i < lo.pts.length; i++) {
      tri(P(lo, i), P(hi, i), P(hi, i + 1));
      tri(P(lo, i), P(hi, i + 1), P(lo, i + 1));
    }
  }
  // caps: a fan from the ring's centre; the first ring's faces down, the last ring's up
  const cap = (r: Ring, facesUp: boolean) => {
    const n = r.pts.length;
    const cx = r.pts.reduce((s, p) => s + p[0], 0) / n;
    const cz = r.pts.reduce((s, p) => s + p[1], 0) / n;
    if (r.pts.every((p) => Math.hypot(p[0] - cx, p[1] - cz) < 1e-6)) return;
    const c: V3 = [cx, r.y, cz];
    for (let i = 0; i < n; i++) {
      if (facesUp) tri(c, P(r, i + 1), P(r, i));
      else tri(c, P(r, i), P(r, i + 1));
    }
  };
  cap(rings[0], false);
  cap(rings[rings.length - 1], true);
}
