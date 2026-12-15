// Own 3D models (#651, #652): the colour a model's surface has at each vertex, without its pictures: the material's
// colour, the vertex colours and the average of the picture over the triangles that meet there. The light version keeps
// these colours instead of pictures, and the neon look and the homely styles draw a model in them when its item asks for
// the colours of the file. Pure logic, no DOM: pictures come in as small grids of pixels (pictures.ts pixelsOf).

import type { ModelMaterial, ModelPrimitive } from "./gltf.ts";

/** A picture made small, as linear rgb and alpha (0..1, four numbers a pixel). */
export interface Pixels {
  w: number;
  h: number;
  data: Float32Array;
}

/** Pixels a picture is averaged in (a side): enough for a colour a triangle, little to read. */
export const COLOUR_PIXELS = 128;

const SRGB = Float32Array.from({ length: 256 }, (_, i) => {
  const v = i / 255;
  return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
});

/** Canvas pixels (sRGB bytes with alpha) as linear ones. */
export function linearPixels(w: number, h: number, rgba: ArrayLike<number>): Pixels {
  const data = new Float32Array(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    data[i * 4] = SRGB[rgba[i * 4]];
    data[i * 4 + 1] = SRGB[rgba[i * 4 + 1]];
    data[i * 4 + 2] = SRGB[rgba[i * 4 + 2]];
    data[i * 4 + 3] = rgba[i * 4 + 3] / 255;
  }
  return { w, h, data };
}

/** A material's pictures as pixels (null: none, or it did not decode) and whether they repeat. */
export interface SurfacePictures {
  map: Pixels | null;
  mapRepeats: boolean;
  emissive: Pixels | null;
  emissiveRepeats: boolean;
}

export const NO_PICTURES: SurfacePictures = { map: null, mapRepeats: true, emissive: null, emissiveRepeats: true };

/** The average of a picture over the triangle a, b, c of uv coordinates, weighted by its alpha; [r, g, b, alpha]. */
export function averageOver(px: Pixels, repeats: boolean, a: readonly number[], b: readonly number[], c: readonly number[]): [number, number, number, number] {
  // as many samples as the triangle covers pixels, within reason: a table top of two triangles has the whole picture
  const area = Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])) * 0.5 * px.w * px.h;
  const n = Math.max(1, Math.min(16, Math.ceil(Math.sqrt(Number.isFinite(area) ? area : 1) / 1.5)));
  let r = 0;
  let g = 0;
  let bl = 0;
  let weight = 0;
  let alpha = 0;
  let count = 0;
  const at = (v: number, size: number) => {
    if (!Number.isFinite(v)) return 0;
    const t = repeats ? v - Math.floor(v) : Math.max(0, Math.min(1, v));
    return Math.min(size - 1, Math.floor(t * size));
  };
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n - i; j++) {
      const s = (i + 1 / 3) / n;
      const t = (j + 1 / 3) / n;
      const x = at(a[0] + (b[0] - a[0]) * s + (c[0] - a[0]) * t, px.w);
      const y = at(a[1] + (b[1] - a[1]) * s + (c[1] - a[1]) * t, px.h);
      const k = (y * px.w + x) * 4;
      const w = px.data[k + 3];
      r += px.data[k] * w;
      g += px.data[k + 1] * w;
      bl += px.data[k + 2] * w;
      weight += w;
      alpha += w;
      count++;
    }
  return weight > 1e-4 ? [r / weight, g / weight, bl / weight, alpha / count] : [1, 1, 1, 0];
}

/**
 * Linear rgb a vertex: what the surface looks like there, its own light included (`glow`: false leaves an even glow to
 * the material; a glow drawn by a picture is always in).
 */
export function surfaceColours(p: ModelPrimitive, m: ModelMaterial | undefined, pics: SurfacePictures, glow = true): Float32Array {
  const n = p.position.length / 3;
  const base = m?.color ?? [0.8, 0.8, 0.8, 1];
  const out = new Float32Array(n * 3);
  const map = p.uv && pics.map;
  const light = p.uv && pics.emissive;
  const even = glow || light ? (m?.emissive ?? [0, 0, 0]) : [0, 0, 0];
  const sum = map ? new Float32Array(n * 3) : null;
  const lit = light ? new Float32Array(n * 3) : null;
  if (p.uv && (sum || lit)) {
    const seen = new Float32Array(n);
    const corners = p.index ? p.index.length : n;
    const uv = (v: number) => [p.uv![v * 2], p.uv![v * 2 + 1]];
    for (let t = 0; t + 2 < corners; t += 3) {
      const v = [0, 1, 2].map((k) => (p.index ? p.index[t + k] : t + k));
      const [a, b, c] = v.map(uv);
      const col = map ? averageOver(map, pics.mapRepeats, a, b, c) : null;
      const em = light ? averageOver(light, pics.emissiveRepeats, a, b, c) : null;
      for (const i of v) {
        seen[i]++;
        for (let k = 0; k < 3; k++) {
          if (sum && col) sum[i * 3 + k] += col[k];
          if (lit && em) lit[i * 3 + k] += em[k];
        }
      }
    }
    for (let i = 0; i < n; i++)
      for (let k = 0; k < 3; k++) {
        const by = seen[i] || 1;
        if (sum) sum[i * 3 + k] /= by;
        if (lit) lit[i * 3 + k] /= by;
      }
  }
  for (let i = 0; i < n; i++)
    for (let k = 0; k < 3; k++) {
      const own = p.color ? p.color[i * p.colorSize + k] : 1;
      const c = base[k] * own * (sum ? sum[i * 3 + k] : 1) + even[k] * (lit ? lit[i * 3 + k] : 1);
      out[i * 3 + k] = Math.max(0, Math.min(1, Number.isFinite(c) ? c : 0));
    }
  return out;
}

/** How opaque a material is drawn (0..1): its alpha where it blends, less for clear glass; `pictureAlpha` of its picture. */
export function surfaceAlpha(m: ModelMaterial | undefined, pictureAlpha = 1): number {
  if (!m) return 1;
  const a = m.alpha === "blend" ? m.color[3] * pictureAlpha : 1;
  return Math.max(0, Math.min(1, a * (1 - 0.7 * m.clear)));
}

/** A picture's mean alpha. */
export function meanAlpha(px: Pixels | null): number {
  if (!px) return 1;
  let sum = 0;
  for (let i = 3; i < px.data.length; i += 4) sum += px.data[i];
  return sum / Math.max(1, px.w * px.h);
}
