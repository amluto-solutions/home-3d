// Writes a model as a plain GLB (#651): nothing packed, everything inside the file, only what gltf.ts reads back, so the
// backend (models.py) and the 3D view take it like any uncompressed file. Pure logic.

import { IDENTITY, type ModelMaterial, type ParsedModel } from "../gltf.ts";

type Json = Record<string, unknown>;

const round = (v: number) => Math.round(v * 1e6) / 1e6;

/** A model as a GLB. `box`: the box it stands for when that is not its own (a light version, gltf.ts). */
export function writeGlb(model: Omit<ParsedModel, "triangles" | "box" | "light">, box?: readonly number[]): ArrayBuffer {
  const chunks: Uint8Array[] = [];
  let size = 0;
  const views: Json[] = [];
  const accessors: Json[] = [];
  const add = (a: ArrayBufferView, extra: Json): number => {
    const bytes = new Uint8Array(a.buffer, a.byteOffset, a.byteLength);
    chunks.push(bytes);
    views.push({ buffer: 0, byteOffset: size, byteLength: bytes.length, ...extra });
    size += bytes.length;
    const pad = (4 - (size % 4)) % 4;
    if (pad) chunks.push(new Uint8Array(pad));
    size += pad;
    return views.length - 1;
  };
  const accessor = (a: ArrayBufferView, componentType: number, type: string, count: number, view: Json, extra: Json = {}): number => {
    accessors.push({ bufferView: add(a, view), componentType, type, count, ...extra });
    return accessors.length - 1;
  };
  const VERTEX = { target: 34962 };
  const meshes = model.meshes.map((mesh) => ({
    ...(mesh.name ? { name: mesh.name } : {}),
    primitives: mesh.primitives.map((p) => {
      const n = p.position.length / 3;
      const min = [Infinity, Infinity, Infinity];
      const max = [-Infinity, -Infinity, -Infinity];
      for (let i = 0; i < p.position.length; i++) {
        min[i % 3] = Math.min(min[i % 3], p.position[i]);
        max[i % 3] = Math.max(max[i % 3], p.position[i]);
      }
      const attributes: Json = { POSITION: accessor(p.position, 5126, "VEC3", n, VERTEX, { min, max }) };
      if (p.normal) {
        // 16 bits a side (KHR_mesh_quantization), padded to 8 bytes
        const q = new Int16Array(n * 4);
        for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) q[i * 4 + k] = Math.round(Math.max(-1, Math.min(1, p.normal[i * 3 + k])) * 32767);
        attributes.NORMAL = accessor(q, 5122, "VEC3", n, { ...VERTEX, byteStride: 8 }, { normalized: true });
      }
      if (p.uv) {
        const small = p.uv.every((v) => v >= 0 && v <= 1);
        attributes.TEXCOORD_0 = small ? accessor(Uint16Array.from(p.uv, (v) => Math.round(v * 65535)), 5123, "VEC2", n, VERTEX, { normalized: true }) : accessor(p.uv, 5126, "VEC2", n, VERTEX);
      }
      if (p.color) {
        const q = new Uint16Array(n * 4).fill(65535);
        for (let i = 0; i < n; i++) for (let k = 0; k < p.colorSize; k++) q[i * 4 + k] = Math.round(Math.max(0, Math.min(1, p.color[i * p.colorSize + k])) * 65535);
        attributes.COLOR_0 = accessor(q, 5123, "VEC4", n, VERTEX, { normalized: true });
      }
      const out: Json = { attributes };
      if (p.index) out.indices = n < 65536 ? accessor(Uint16Array.from(p.index), 5123, "SCALAR", p.index.length, { target: 34963 }) : accessor(Uint32Array.from(p.index), 5125, "SCALAR", p.index.length, { target: 34963 });
      if (p.material >= 0) out.material = p.material;
      return out;
    }),
  }));
  const used = new Set<string>(["KHR_mesh_quantization"]);
  const materials = model.materials.map((m) => materialJson(m, used));
  const images = model.images.map((img) => ({ bufferView: add(img.bytes, {}), mimeType: img.mime }));
  const samplers = [{ wrapS: 10497, wrapT: 10497 }, { wrapS: 33071, wrapT: 33071 }];
  const doc: Json = {
    asset: { version: "2.0", generator: "Home 3D", ...(box ? { extras: { home3d_box: [...box] } } : {}) },
    extensionsUsed: [...used],
    extensionsRequired: ["KHR_mesh_quantization"],
    scene: 0,
    scenes: [{ nodes: model.roots }],
    nodes: model.nodes.map((n) => ({
      ...(n.name ? { name: n.name } : {}),
      ...(n.matrix.some((v, i) => v !== IDENTITY[i]) ? { matrix: n.matrix } : {}),
      ...(n.mesh !== null ? { mesh: n.mesh } : {}),
      ...(n.children.length ? { children: n.children } : {}),
    })),
    meshes,
    ...(materials.length ? { materials } : {}),
    ...(images.length ? { images, samplers, textures: model.textures.map((t) => ({ source: t.image, sampler: t.repeat ? 0 : 1 })) } : {}),
    accessors,
    bufferViews: views,
    buffers: [{ byteLength: size }],
  };
  const json = new TextEncoder().encode(JSON.stringify(doc));
  const jsonLen = json.length + ((4 - (json.length % 4)) % 4);
  const total = 28 + jsonLen + size;
  const out = new Uint8Array(total);
  const dv = new DataView(out.buffer);
  for (const [at, v] of [[0, 0x46546c67], [4, 2], [8, total], [12, jsonLen], [16, 0x4e4f534a], [20 + jsonLen, size], [24 + jsonLen, 0x004e4942]]) dv.setUint32(at, v, true);
  out.fill(0x20, 20, 20 + jsonLen);
  out.set(json, 20);
  let at = 28 + jsonLen;
  for (const c of chunks) {
    out.set(c, at);
    at += c.length;
  }
  return out.buffer;
}

function materialJson(m: ModelMaterial, used: Set<string>): Json {
  const bright = Math.max(1, ...m.emissive);
  const extensions: Json = {};
  if (m.unlit) extensions.KHR_materials_unlit = {};
  if (bright > 1) extensions.KHR_materials_emissive_strength = { emissiveStrength: bright };
  if (m.clear) extensions.KHR_materials_transmission = { transmissionFactor: m.clear };
  for (const k of Object.keys(extensions)) used.add(k);
  return {
    ...(m.name ? { name: m.name } : {}),
    pbrMetallicRoughness: {
      baseColorFactor: m.color.map((v) => round(Math.max(0, Math.min(1, v)))),
      metallicFactor: Math.max(0, Math.min(1, m.metal)),
      roughnessFactor: Math.max(0, Math.min(1, m.rough)),
      ...(m.map !== null ? { baseColorTexture: { index: m.map } } : {}),
    },
    ...(m.emissive.some((v) => v > 0) ? { emissiveFactor: m.emissive.map((v) => round(Math.max(0, v) / bright)) } : {}),
    ...(m.emissiveMap !== null ? { emissiveTexture: { index: m.emissiveMap } } : {}),
    ...(m.alpha === "blend" ? { alphaMode: "BLEND" } : m.alpha === "mask" ? { alphaMode: "MASK", alphaCutoff: m.cutoff } : {}),
    ...(m.double ? { doubleSided: true } : {}),
    ...(Object.keys(extensions).length ? { extensions } : {}),
  };
}
