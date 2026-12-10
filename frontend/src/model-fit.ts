// Own 3D models (#633): how a model's file space becomes the item's space. The file is stood up (a Z-up file), turned
// about the upright in steps of 90 degrees, then scaled so its box fills the item's width, depth and height, with the
// middle of its box on the floor at the item's origin (or the file's own origin kept). The item editor sizes an item
// from the file's units with it, and finds where a node lies in the item (a door's box, for its hinge). Pure maths on
// column-major 4x4 matrices, no three.js: the 3D view and the item editor both use it.

import type { ModelSpec, PackPart } from "./packs.ts";

export type Box6 = readonly [number, number, number, number, number, number];

/** Metres per unit of the file. */
export const UNIT_METRES: Record<NonNullable<ModelSpec["units"]>, number> = { m: 1, cm: 0.01, mm: 0.001, in: 0.0254, ft: 0.3048 };
export const MODEL_UNITS = Object.keys(UNIT_METRES) as NonNullable<ModelSpec["units"]>[];

/** The file's up fix and turn as one matrix: a Z-up file is stood up (z becomes y), then it turns about y. */
export function orientMatrix(spec: Pick<ModelSpec, "up" | "turn">): number[] {
  const a = ((spec.turn ?? 0) * Math.PI) / 180;
  const c = Math.round(Math.cos(a) * 1e9) / 1e9;
  const s = Math.round(Math.sin(a) * 1e9) / 1e9;
  // about y (as three.js turns): x' = c x + s z, z' = -s x + c z
  const turn = [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1];
  // Z-up to Y-up: (x, y, z) -> (x, z, -y)
  const up = spec.up === "z" ? [1, 0, 0, 0, 0, 0, -1, 0, 0, 1, 0, 0, 0, 0, 0, 1] : [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  return mul4(turn, up);
}

/** a * b, column-major 4x4. */
export function mul4(a: readonly number[], b: readonly number[]): number[] {
  const out = new Array<number>(16);
  for (let c = 0; c < 4; c++)
    for (let r = 0; r < 4; r++) {
      let sum = 0;
      for (let k = 0; k < 4; k++) sum += a[k * 4 + r] * b[c * 4 + k];
      out[c * 4 + r] = sum;
    }
  return out;
}

/** A box through a matrix: the box around its eight corners. */
export function boxThrough(box: Box6, m: readonly number[]): [number, number, number, number, number, number] {
  const out: [number, number, number, number, number, number] = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  for (const x of [box[0], box[3]])
    for (const y of [box[1], box[4]])
      for (const z of [box[2], box[5]]) {
        const p = [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]];
        for (let i = 0; i < 3; i++) {
          out[i] = Math.min(out[i], p[i]);
          out[i + 3] = Math.max(out[i + 3], p[i]);
        }
      }
  return out;
}

/** The model's size in the file's units once stood up and turned: [width, depth, height]. */
export function orientedSize(spec: Pick<ModelSpec, "up" | "turn">, box: Box6): [number, number, number] {
  const b = boxThrough(box, orientMatrix(spec));
  return [b[3] - b[0], b[5] - b[2], b[4] - b[1]];
}

/** A size in metres within 1 cm to 10 m, rounded to the millimetre; one over 10 m shrinks whole, in proportion. */
function fitSize(size: number[]): [number, number, number] {
  const k = Math.min(1, 10 / Math.max(...size));
  return size.map((v) => Math.min(10, Math.max(0.01, Math.round(v * k * 1000) / 1000))) as [number, number, number];
}

/** The item's size for the file's own size in its units (a file larger than 10 m comes in at 10 m, in proportion). */
export function sizeFromFile(spec: Pick<ModelSpec, "up" | "turn" | "units">, box: Box6): [number, number, number] {
  const k = UNIT_METRES[spec.units ?? "m"];
  return fitSize(orientedSize(spec, box).map((v) => v * k));
}

/** A size kept in proportion when one of its measures (0 width, 1 depth, 2 height) changes to `value`. */
export function keepProportion(size: readonly [number, number, number], axis: 0 | 1 | 2, value: number): [number, number, number] {
  const k = size[axis] > 0 ? value / size[axis] : 1;
  return fitSize(size.map((v, i) => (i === axis ? value : v * k)));
}

/**
 * The matrix from the file's space to the item's (metres; x across, y up, z to the front): stood up and turned, its
 * box stretched to `size` ([w, d, h]) and its middle on the floor at the origin (or, with origin "file", scaled about
 * the file's own origin). A side of no thickness (a flat rug) is not stretched.
 */
export function fitMatrix(spec: Pick<ModelSpec, "up" | "turn" | "origin">, box: Box6, size: readonly [number, number, number]): number[] {
  const a = orientMatrix(spec);
  const b = boxThrough(box, a);
  const scale = (want: number, have: number) => (have > 1e-9 ? want / have : 1);
  const sx = scale(size[0], b[3] - b[0]);
  const sy = scale(size[2], b[4] - b[1]);
  const sz = scale(size[1], b[5] - b[2]);
  const file = spec.origin === "file";
  const tx = file ? 0 : (-(b[0] + b[3]) / 2) * sx;
  const ty = file ? 0 : -b[1] * sy;
  const tz = file ? 0 : (-(b[2] + b[5]) / 2) * sz;
  return mul4([sx, 0, 0, 0, 0, sy, 0, 0, 0, 0, sz, 0, tx, ty, tz, 1], a);
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const r3 = (v: number) => Math.round(v * 1000) / 1000;

/**
 * Where a node's box (in the file's space) lies in the item, as a part's box: fractions of the item's size, kept within
 * the part ranges (docs/packs.md). A link part (#633) has this box, so its door turns about the node's own edge.
 */
export function partBoxOf(spec: Pick<ModelSpec, "up" | "turn" | "origin">, box: Box6, node: Box6, size: readonly [number, number, number]): Pick<PackPart, "x" | "z" | "w" | "d" | "y" | "h"> {
  const b = boxThrough(node, fitMatrix(spec, box, size));
  const [W, D, H] = size;
  return {
    x: r3(clamp((b[0] + b[3]) / 2 / W, -0.5, 0.5)),
    z: r3(clamp((b[2] + b[5]) / 2 / D, -0.5, 0.5)),
    w: r3(clamp((b[3] - b[0]) / W, 0.001, 1)),
    d: r3(clamp((b[5] - b[2]) / D, 0.001, 1)),
    y: r3(clamp(b[1] / H, 0, 1)),
    h: r3(clamp((b[4] - b[1]) / H, 0.001, 1)),
  };
}
