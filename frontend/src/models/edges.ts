// Own 3D models (#633): the outline of a model's mesh for the neon look, like three.js's EdgesGeometry: an edge is drawn
// where its two faces meet at more than the threshold angle, or where it has one face only. Vertices at the same place
// count as one (a model's faces rarely share vertices at a hard edge). Pure logic, in the models bundle.

/** The line segments (x, y, z pairs) of a mesh's outline, in its own space. */
export function edgeLines(position: ArrayLike<number>, index: ArrayLike<number> | null, thresholdDeg = 35, maxSegments = 120_000): Float32Array {
  const cos = Math.cos((thresholdDeg * Math.PI) / 180);
  const count = index ? index.length : position.length / 3;
  // the same place is the same vertex: positions rounded to 0.01 mm of the file's units
  const ids = new Map<string, number>();
  const vid = (v: number): number => {
    const k = `${Math.round(position[v * 3] * 1e5)},${Math.round(position[v * 3 + 1] * 1e5)},${Math.round(position[v * 3 + 2] * 1e5)}`;
    let id = ids.get(k);
    if (id === undefined) {
      id = ids.size;
      ids.set(k, id);
    }
    return id;
  };
  const open = new Map<number, { a: number; b: number; nx: number; ny: number; nz: number }>();
  const out: number[] = [];
  const push = (a: number, b: number) => {
    if (out.length / 6 >= maxSegments) return;
    out.push(position[a * 3], position[a * 3 + 1], position[a * 3 + 2], position[b * 3], position[b * 3 + 1], position[b * 3 + 2]);
  };
  for (let t = 0; t + 2 < count; t += 3) {
    const v = [0, 1, 2].map((k) => (index ? index[t + k] : t + k));
    const p = v.map((i) => [position[i * 3], position[i * 3 + 1], position[i * 3 + 2]]);
    const ux = p[1][0] - p[0][0];
    const uy = p[1][1] - p[0][1];
    const uz = p[1][2] - p[0][2];
    const wx = p[2][0] - p[0][0];
    const wy = p[2][1] - p[0][1];
    const wz = p[2][2] - p[0][2];
    let nx = uy * wz - uz * wy;
    let ny = uz * wx - ux * wz;
    let nz = ux * wy - uy * wx;
    const len = Math.hypot(nx, ny, nz);
    // a face of no area has no edges of its own
    if (len < 1e-12) continue;
    nx /= len;
    ny /= len;
    nz /= len;
    const id = v.map(vid);
    if (id[0] === id[1] || id[1] === id[2] || id[0] === id[2]) continue;
    for (let e = 0; e < 3; e++) {
      const i0 = id[e];
      const i1 = id[(e + 1) % 3];
      const key = i0 < i1 ? i0 * 4294967296 + i1 : i1 * 4294967296 + i0;
      const other = open.get(key);
      if (!other) {
        open.set(key, { a: v[e], b: v[(e + 1) % 3], nx, ny, nz });
        continue;
      }
      open.delete(key);
      if (other.nx * nx + other.ny * ny + other.nz * nz <= cos) push(other.a, other.b);
    }
  }
  // edges with one face: the rim of an open shell
  for (const e of open.values()) push(e.a, e.b);
  return Float32Array.from(out);
}
