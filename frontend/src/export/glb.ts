// The house as a binary glTF 2.0 file (.glb, #634): one node per floor (and the roof) with a mesh per kind of part
// (walls, floors, openings, glass, furniture, roof), flat normals and the colours of the 3D view as vertex colours.
// Metres, y up, as glTF wants and as the 3D view draws: Blender and most viewers open it as it is.

import type { HousePart, PartKind } from "./house-mesh.ts";

const KIND_NAMES: Record<PartKind, string> = { walls: "Walls", floors: "Floors", openings: "Doors and windows", glass: "Glass", furniture: "Furniture", roof: "Roof" };

/** Flat normals of non-indexed triangles. */
export function flatNormals(p: Float32Array): Float32Array {
  const out = new Float32Array(p.length);
  for (let i = 0; i < p.length; i += 9) {
    const ux = p[i + 3] - p[i];
    const uy = p[i + 4] - p[i + 1];
    const uz = p[i + 5] - p[i + 2];
    const vx = p[i + 6] - p[i];
    const vy = p[i + 7] - p[i + 1];
    const vz = p[i + 8] - p[i + 2];
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l;
    ny /= l;
    nz /= l;
    for (let k = 0; k < 3; k++) out.set([nx, ny, nz], i + k * 3);
  }
  return out;
}

export function writeGlb(parts: readonly HousePart[], generator = "Home 3D"): Uint8Array {
  const chunks: Float32Array[] = [];
  let offset = 0;
  const bufferViews: object[] = [];
  const accessors: object[] = [];
  /** A float array as a buffer view and its accessor; returns the accessor's index. */
  const accessor = (data: Float32Array, type: "VEC3", bounds: boolean): number => {
    chunks.push(data);
    bufferViews.push({ buffer: 0, byteOffset: offset, byteLength: data.byteLength, target: 34962 });
    offset += data.byteLength;
    const a: Record<string, unknown> = { bufferView: bufferViews.length - 1, componentType: 5126, count: data.length / 3, type };
    if (bounds) {
      const min = [Infinity, Infinity, Infinity];
      const max = [-Infinity, -Infinity, -Infinity];
      for (let i = 0; i < data.length; i++) {
        min[i % 3] = Math.min(min[i % 3], data[i]);
        max[i % 3] = Math.max(max[i % 3], data[i]);
      }
      a.min = min;
      a.max = max;
    }
    accessors.push(a);
    return accessors.length - 1;
  };
  const kinds = [...new Set(parts.map((p) => p.kind))];
  const materials = kinds.map((k) => ({
    name: KIND_NAMES[k],
    pbrMetallicRoughness: { baseColorFactor: [1, 1, 1, k === "glass" ? 0.35 : 1], metallicFactor: 0, roughnessFactor: k === "glass" ? 0.1 : 0.9 },
    doubleSided: true,
    ...(k === "glass" ? { alphaMode: "BLEND" } : {}),
  }));
  const meshes: object[] = [];
  const nodes: { name: string; mesh?: number; children?: number[] }[] = [];
  const groups = new Map<string, number[]>();
  for (const p of parts) {
    const pos = accessor(p.positions, "VEC3", true);
    const nor = accessor(flatNormals(p.positions), "VEC3", false);
    const col = accessor(p.colors, "VEC3", false);
    meshes.push({ name: `${p.group} – ${KIND_NAMES[p.kind]}`, primitives: [{ attributes: { POSITION: pos, NORMAL: nor, COLOR_0: col }, material: kinds.indexOf(p.kind), mode: 4 }] });
    nodes.push({ name: KIND_NAMES[p.kind], mesh: meshes.length - 1 });
    const list = groups.get(p.group) ?? [];
    list.push(nodes.length - 1);
    groups.set(p.group, list);
  }
  const roots: number[] = [];
  for (const [name, children] of groups) {
    nodes.push({ name, children });
    roots.push(nodes.length - 1);
  }
  const json = {
    asset: { version: "2.0", generator },
    scene: 0,
    scenes: [{ name: "House", nodes: roots }],
    nodes,
    meshes,
    materials,
    accessors,
    bufferViews,
    buffers: [{ byteLength: offset }],
  };
  const text = new TextEncoder().encode(JSON.stringify(json));
  const jsonLen = Math.ceil(text.length / 4) * 4;
  const binLen = Math.ceil(offset / 4) * 4;
  const total = 12 + 8 + jsonLen + 8 + binLen;
  const out = new Uint8Array(total);
  const dv = new DataView(out.buffer);
  dv.setUint32(0, 0x46546c67, true); // "glTF"
  dv.setUint32(4, 2, true);
  dv.setUint32(8, total, true);
  dv.setUint32(12, jsonLen, true);
  dv.setUint32(16, 0x4e4f534a, true); // "JSON"
  out.set(text, 20);
  out.fill(0x20, 20 + text.length, 20 + jsonLen);
  dv.setUint32(20 + jsonLen, binLen, true);
  dv.setUint32(24 + jsonLen, 0x004e4942, true); // "BIN"
  let at = 28 + jsonLen;
  for (const c of chunks) {
    out.set(new Uint8Array(c.buffer, c.byteOffset, c.byteLength), at);
    at += c.byteLength;
  }
  return out;
}
