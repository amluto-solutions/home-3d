// Vertices that are the same made one (#651): a model's faces rarely share their vertices, and only shared ones can be
// simplified. Pure logic on typed arrays (an open hash table; a Map of strings takes seconds on a large model).

/** For each of `count` vertices the number of the first one with the same values (`streams`: each `size` a vertex). */
export function weld(count: number, streams: readonly { array: Float32Array; size: number }[]): Uint32Array {
  let cap = 16;
  while (cap < count * 2) cap *= 2;
  const table = new Int32Array(cap).fill(-1);
  const same = new Uint32Array(count);
  const bits = new Uint32Array(1);
  const real = new Float32Array(bits.buffer);
  const equal = (a: number, b: number): boolean => {
    for (const s of streams) for (let k = 0; k < s.size; k++) if (s.array[a * s.size + k] !== s.array[b * s.size + k]) return false;
    return true;
  };
  for (let v = 0; v < count; v++) {
    let h = 2166136261;
    for (const s of streams)
      for (let k = 0; k < s.size; k++) {
        // + 0: minus zero is zero
        real[0] = s.array[v * s.size + k] + 0;
        h = Math.imul(h ^ bits[0], 16777619);
        h ^= h >>> 13;
      }
    h = Math.imul(h ^ (h >>> 16), 0x5bd1e995);
    let at = (h ^ (h >>> 15)) & (cap - 1);
    while (table[at] >= 0 && !equal(table[at], v)) at = (at + 1) & (cap - 1);
    if (table[at] < 0) table[at] = v;
    same[v] = table[at];
  }
  return same;
}

/** The vertices an index names, numbered anew in the order met: the old number of each, and the index in new ones. */
export function compact(index: ArrayLike<number>, vertices: number): { from: Uint32Array; index: Uint32Array } {
  const to = new Int32Array(vertices).fill(-1);
  const from: number[] = [];
  const out = new Uint32Array(index.length);
  for (let i = 0; i < index.length; i++) {
    const v = index[i];
    if (to[v] < 0) {
      to[v] = from.length;
      from.push(v);
    }
    out[i] = to[v];
  }
  return { from: Uint32Array.from(from), index: out };
}

/** The rows of `array` (each `size` values) named by `from`. */
export function pick(array: Float32Array, size: number, from: Uint32Array): Float32Array {
  const out = new Float32Array(from.length * size);
  for (let i = 0; i < from.length; i++) for (let k = 0; k < size; k++) out[i * size + k] = array[from[i] * size + k];
  return out;
}
