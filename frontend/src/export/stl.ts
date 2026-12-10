// The house as a binary STL for 3D printing (#634): millimetres at a model scale (1:100 makes 10 m a 100 mm print), z up
// (as slicers expect), standing on z = 0 and centred on the bed. The glass is left out: it is too thin to print.

import type { HousePart } from "./house-mesh.ts";

/** Binary STL of the parts at 1:scale (mm); `name` goes into the 80-byte header. */
export function writeStl(parts: readonly HousePart[], scale = 100, name = "Home 3D"): Uint8Array {
  const solid = parts.filter((p) => p.kind !== "glass");
  const count = solid.reduce((n, p) => n + p.positions.length / 9, 0);
  const out = new Uint8Array(84 + count * 50);
  const dv = new DataView(out.buffer);
  const head = new TextEncoder().encode(`${name} – binary STL, mm, 1:${scale}`.replace(/^solid/i, "model")).subarray(0, 80);
  out.set(head, 0);
  dv.setUint32(80, count, true);
  // plan (x, y up, z) to print space (x, -z, y): turned, not mirrored; mm at the scale
  const k = 1000 / scale;
  let min = [Infinity, Infinity, Infinity];
  let max = [-Infinity, -Infinity, -Infinity];
  for (const p of solid) {
    for (let i = 0; i < p.positions.length; i += 3) {
      const v = [p.positions[i] * k, -p.positions[i + 2] * k, p.positions[i + 1] * k];
      min = min.map((m, j) => Math.min(m, v[j]));
      max = max.map((m, j) => Math.max(m, v[j]));
    }
  }
  const shift = count ? [-(min[0] + max[0]) / 2, -(min[1] + max[1]) / 2, -min[2]] : [0, 0, 0];
  let at = 84;
  for (const p of solid) {
    const q = p.positions;
    for (let i = 0; i < q.length; i += 9) {
      const v = [0, 3, 6].map((o) => [q[i + o] * k + shift[0], -q[i + o + 2] * k + shift[1], q[i + o + 1] * k + shift[2]]);
      const u = [v[1][0] - v[0][0], v[1][1] - v[0][1], v[1][2] - v[0][2]];
      const w = [v[2][0] - v[0][0], v[2][1] - v[0][1], v[2][2] - v[0][2]];
      const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
      const l = Math.hypot(n[0], n[1], n[2]) || 1;
      for (const x of [...n.map((c) => c / l), ...v.flat()]) {
        dv.setFloat32(at, x, true);
        at += 4;
      }
      dv.setUint16(at, 0, true);
      at += 2;
    }
  }
  return out;
}
