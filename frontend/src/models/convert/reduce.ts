// Fewer triangles for an own 3D model (#651), with meshoptimizer's simplifier (MIT, as it ships with three.js). All
// pieces of a model are simplified together to one allowed error in the model's own size, raised step by step until the
// triangles fit: a large flat side gives up its triangles first, a small knob keeps its shape. Only when that does not
// reach the target may small loose pieces go.

import { compact, pick } from "./weld.ts";

/** meshoptimizer's simplifier, the part used here. */
export interface MeshoptSimplifier {
  supported: boolean;
  ready: Promise<void>;
  simplifyWithAttributes(index: Uint32Array, position: Float32Array, stride: number, attributes: Float32Array, attributeStride: number, weights: number[], lock: Uint8Array | null, target: number, error: number, flags: string[]): [Uint32Array, number];
  simplifySloppy(index: Uint32Array, position: Float32Array, stride: number, lock: Uint8Array | null, target: number, error: number): [Uint32Array, number];
}

/** A piece to simplify: an index into its vertices, with attributes whose change counts as an error too. */
export interface Piece {
  index: Uint32Array;
  position: Float32Array;
  attributes: Float32Array;
  weights: number[];
  /** How much larger it is drawn than its own coordinates, and how often. */
  scale: number;
  uses: number;
  /** A live part: it never goes altogether. */
  keep: boolean;
}

/** How far a pass may go: the allowed error as a share of the model's diagonal, and the simplifier's options. */
export interface Pass {
  until: number;
  flags: string[];
}

export const NORMAL_PASSES: readonly Pass[] = [{ until: 0.01, flags: [] }, { until: 0.02, flags: ["Permissive"] }];
export const LIGHT_PASSES: readonly Pass[] = [
  { until: 0.012, flags: [] },
  { until: 0.03, flags: ["Permissive"] },
  { until: 0.08, flags: ["Permissive", "Prune"] },
];

const START = 0.0002;
const STEP = 1.7;

const drawn = (pieces: readonly { index: Uint32Array; uses: number }[]) => pieces.reduce((n, p) => n + (p.index.length / 3) * p.uses, 0);

/** How large a piece is (its longest side): the simplifier's errors are shares of it. */
function extent(position: Float32Array): number {
  let most = 0;
  for (let k = 0; k < 3; k++) {
    let lo = Infinity;
    let hi = -Infinity;
    for (let i = k; i < position.length; i += 3) {
      if (position[i] < lo) lo = position[i];
      if (position[i] > hi) hi = position[i];
    }
    if (hi - lo > most) most = hi - lo;
  }
  return most;
}

/**
 * Simplifies the pieces until together they draw at most `target` triangles, or the passes end. `size`: the model's
 * diagonal. `rough`: what is left over then may be rebuilt coarsely (a light version must be light). Returns for each
 * piece its vertices (numbers in the piece as given) and its index into them.
 */
export function reduce(lib: MeshoptSimplifier, given: readonly Piece[], target: number, size: number, passes: readonly Pass[], rough = false): { from: Uint32Array; index: Uint32Array }[] {
  type State = Piece & { from: Uint32Array; extent: number };
  const squeeze = (p: Piece & { from: Uint32Array | null; extent: number }): State => {
    const c = compact(p.index, p.position.length / 3);
    const stride = p.weights.length;
    return { ...p, index: c.index, position: pick(p.position, 3, c.from), attributes: pick(p.attributes, stride, c.from), from: p.from ? c.from.map((v) => p.from![v]) : c.from };
  };
  let now = given.map((p) => squeeze({ ...p, from: null, extent: extent(p.position) }));
  const simplified = (error: number, flags: string[]): State[] =>
    now.map((p) => {
      if (p.index.length <= 12 || p.extent <= 0) return p;
      const share = Math.min(1, (error * size) / (p.extent * p.scale));
      const [index] = lib.simplifyWithAttributes(p.index, p.position, 3, p.attributes, p.weights.length, p.weights, null, 0, share, p.keep ? flags.filter((f) => f !== "Prune") : flags);
      return index.length || !(p.keep || p.extent * p.scale > size * 0.05) ? { ...p, index } : p;
    });
  let error = 0;
  for (const pass of passes) {
    if (drawn(now) <= target) break;
    let next = error || START;
    while (next <= pass.until) {
      const tried = simplified(next, pass.flags);
      if (drawn(tried) > target) {
        now = tried.map(squeeze);
        error = next;
        next *= STEP;
        continue;
      }
      // enough: the smallest error that still is
      let lo = error;
      let hi = next;
      let best = tried;
      for (let i = 0; i < 5 && drawn(best) < target * 0.93; i++) {
        const mid = (lo + hi) / 2;
        const t = simplified(mid, pass.flags);
        if (drawn(t) <= target) {
          best = t;
          hi = mid;
        } else lo = mid;
      }
      now = best.map(squeeze);
      break;
    }
  }
  const left = drawn(now);
  if (rough && left > target * 1.3) {
    const k = target / left;
    now = now.map((p) => {
      const want = Math.max(4, Math.floor((p.index.length / 3) * k)) * 3;
      if (p.index.length <= want) return p;
      const [index] = lib.simplifySloppy(p.index, p.position, 3, null, want, 1);
      return index.length || !p.keep ? squeeze({ ...p, index }) : p;
    });
  }
  return now.map((p) => ({ from: p.from, index: p.index }));
}

/**
 * Normals for a simplified piece: faces that meet under `crease` degrees are shaded as one round surface, sharper ones
 * keep their edge. Returns the corners as vertices of their own: the vertex each came from and its normal.
 */
export function creased(position: Float32Array, index: Uint32Array, same: Uint32Array, crease = 42): { from: Uint32Array; normal: Float32Array } {
  const cos = Math.cos((crease * Math.PI) / 180);
  const faces = index.length / 3;
  const face = new Float32Array(faces * 3);
  const area = new Float32Array(faces);
  for (let t = 0; t < faces; t++) {
    const [a, b, c] = [index[t * 3] * 3, index[t * 3 + 1] * 3, index[t * 3 + 2] * 3];
    const u = [0, 1, 2].map((k) => position[b + k] - position[a + k]);
    const w = [0, 1, 2].map((k) => position[c + k] - position[a + k]);
    const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    const len = Math.hypot(n[0], n[1], n[2]);
    area[t] = len;
    for (let k = 0; k < 3; k++) face[t * 3 + k] = len > 0 ? n[k] / len : 0;
  }
  // the faces round each place
  const round = new Map<number, number[]>();
  for (let i = 0; i < index.length; i++) {
    const at = same[index[i]];
    const list = round.get(at);
    if (list) list.push((i / 3) | 0);
    else round.set(at, [(i / 3) | 0]);
  }
  const from = new Uint32Array(index.length);
  const normal = new Float32Array(index.length * 3);
  for (let i = 0; i < index.length; i++) {
    const t = (i / 3) | 0;
    const sum = [0, 0, 0];
    for (const o of round.get(same[index[i]])!) {
      const dot = face[t * 3] * face[o * 3] + face[t * 3 + 1] * face[o * 3 + 1] + face[t * 3 + 2] * face[o * 3 + 2];
      if (o === t || dot >= cos) for (let k = 0; k < 3; k++) sum[k] += face[o * 3 + k] * area[o];
    }
    const len = Math.hypot(sum[0], sum[1], sum[2]);
    from[i] = index[i];
    for (let k = 0; k < 3; k++) normal[i * 3 + k] = len > 0 ? sum[k] / len : k === 1 ? 1 : 0;
  }
  return { from, normal };
}
