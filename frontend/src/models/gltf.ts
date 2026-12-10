// Own 3D models (#633): a GLB or glTF file read as data, for the 3D view and the item editor. Our own reader of the
// part of glTF 2.0 furniture uses (meshes, nodes, materials, embedded pictures), not three.js's GLTFLoader: it runs no
// code from the file, names nothing outside it, and needs no three.js, so it is a small bundle of its own
// (home-3d-models.js, loaded only when a model is drawn) and three.js stays once in the 3D bundle. The backend checks the
// same rules on upload (custom_components/home_3d/models.py); a file is read here only when it passes them again.
// Pure logic, no DOM: pictures come out as bytes (pictures.ts decodes them).

/** Why a file is not drawn (the backend's codes; the item editor shows a text for each). */
export type ModelErrorCode = "not_gltf" | "external" | "compressed" | "unsupported" | "too_many_triangles" | "empty" | "too_large";

export class ModelError extends Error {
  readonly code: ModelErrorCode;
  constructor(code: ModelErrorCode, detail = "") {
    super(detail ? `${code}: ${detail}` : code);
    this.code = code;
  }
}

/** The largest file and the most triangles taken (models.py MAX_MODEL_BYTES, MAX_TRIANGLES); a warning from WARN_TRIANGLES. */
export const MAX_MODEL_BYTES = 10 * 1024 * 1024;
export const MAX_TRIANGLES = 500_000;
export const WARN_TRIANGLES = 150_000;
/** Pictures larger than this (pixels on a side) are drawn smaller. */
export const MAX_TEXTURE = 2048;

/** Extensions that pack the geometry or the pictures (refused), and those a file may require that are read or ignored. */
export const COMPRESSED = ["KHR_draco_mesh_compression", "EXT_meshopt_compression", "KHR_meshopt_compression", "KHR_texture_basisu"];
export const READ_REQUIRED = ["KHR_mesh_quantization", "KHR_texture_transform", "KHR_materials_unlit", "KHR_materials_emissive_strength"];

/** One drawn piece of a mesh: triangles in the mesh's own space. */
export interface ModelPrimitive {
  position: Float32Array;
  normal: Float32Array | null;
  uv: Float32Array | null;
  /** Vertex colours (COLOR_0) as rgb or rgba floats. */
  color: Float32Array | null;
  colorSize: 3 | 4;
  /** Triangle list indices (strips and fans are turned into lists); null: every three vertices are a triangle. */
  index: Uint16Array | Uint32Array | null;
  /** The material's number, -1: the default material. */
  material: number;
}

export interface ModelMesh {
  name: string;
  primitives: ModelPrimitive[];
}

export interface ModelNode {
  name: string;
  /** Its transform relative to its parent: a column-major 4x4 matrix. */
  matrix: number[];
  mesh: number | null;
  children: number[];
}

export interface ModelMaterial {
  name: string;
  /** Base colour (linear rgb) and alpha. */
  color: [number, number, number, number];
  map: number | null;
  emissive: [number, number, number];
  emissiveMap: number | null;
  metal: number;
  rough: number;
  alpha: "opaque" | "mask" | "blend";
  cutoff: number;
  double: boolean;
  unlit: boolean;
  /** KHR_texture_transform of the base colour picture: [offset x, offset y, rotation, scale x, scale y], or null. */
  uvTransform: [number, number, number, number, number] | null;
}

/** A picture in the file: its bytes as stored (PNG, JPEG or WebP). */
export interface ModelImage {
  bytes: Uint8Array;
  mime: string;
}

/** A texture: a picture and whether it repeats (glTF's default) or is clamped at its edge. */
export interface ModelTexture {
  image: number;
  repeat: boolean;
}

export interface ParsedModel {
  nodes: ModelNode[];
  /** The scene's top nodes. */
  roots: number[];
  meshes: ModelMesh[];
  materials: ModelMaterial[];
  textures: ModelTexture[];
  images: ModelImage[];
  triangles: number;
  /** The model's bounding box in the file's own space (min x, y, z, max x, y, z). */
  box: [number, number, number, number, number, number];
}

const GLB = 0x46546c67;
const CHUNK_JSON = 0x4e4f534a;
const CHUNK_BIN = 0x004e4942;
const DATA_BUFFER = /^data:application\/(?:octet-stream|gltf-buffer);base64,/i;
const DATA_IMAGE = /^data:(image\/(?:png|jpeg|webp));base64,/i;

type Json = Record<string, unknown>;

const isObj = (v: unknown): v is Json => typeof v === "object" && v !== null && !Array.isArray(v);
const list = (doc: Json, key: string): unknown[] => {
  const v = doc[key];
  if (v === undefined) return [];
  if (!Array.isArray(v)) throw new ModelError("not_gltf", `"${key}" is no list`);
  return v;
};
const int = (v: unknown, fallback = -1): number => (typeof v === "number" && Number.isInteger(v) && v >= 0 ? v : fallback);

function base64Bytes(text: string): Uint8Array {
  let bin: string;
  try {
    bin = atob(text);
  } catch {
    throw new ModelError("not_gltf", "an embedded buffer does not decode");
  }
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/** The JSON and the binary chunk of a file (GLB, or glTF JSON with everything embedded). */
export function splitModel(data: ArrayBuffer): { doc: Json; bin: Uint8Array | null } {
  if (data.byteLength > MAX_MODEL_BYTES) throw new ModelError("too_large", `${data.byteLength} bytes`);
  const view = new DataView(data);
  const text = (bytes: Uint8Array): Json => {
    let doc: unknown;
    try {
      doc = JSON.parse(new TextDecoder().decode(bytes));
    } catch {
      throw new ModelError("not_gltf", "the glTF JSON does not read");
    }
    if (!isObj(doc)) throw new ModelError("not_gltf", "the glTF JSON is no object");
    return doc;
  };
  if (data.byteLength >= 4 && view.getUint32(0, true) === GLB) {
    if (data.byteLength < 20) throw new ModelError("not_gltf", "the file ends early");
    if (view.getUint32(4, true) !== 2) throw new ModelError("not_gltf", "only GLB version 2 is read");
    if (view.getUint32(8, true) !== data.byteLength) throw new ModelError("not_gltf", "the GLB's length does not match the file");
    const jsonLen = view.getUint32(12, true);
    if (view.getUint32(16, true) !== CHUNK_JSON || 20 + jsonLen > data.byteLength) throw new ModelError("not_gltf", "no JSON chunk");
    const doc = text(new Uint8Array(data, 20, jsonLen));
    const at = 20 + jsonLen;
    let bin: Uint8Array | null = null;
    if (at + 8 <= data.byteLength) {
      const binLen = view.getUint32(at, true);
      if (view.getUint32(at + 4, true) !== CHUNK_BIN || at + 8 + binLen > data.byteLength) throw new ModelError("not_gltf", "the second chunk is no binary chunk");
      bin = new Uint8Array(data, at + 8, binLen);
    }
    return { doc, bin };
  }
  return { doc: text(new Uint8Array(data)), bin: null };
}

/** The checks the backend makes on a model's JSON (models.py check_document): what it may name and require. */
export function checkDocument(doc: Json, glb: boolean): void {
  const asset = doc.asset;
  if (!isObj(asset) || !String(asset.version ?? "").startsWith("2")) throw new ModelError("not_gltf", "only glTF 2.0 is read");
  const required = list(doc, "extensionsRequired").map(String);
  const packed = required.filter((e) => COMPRESSED.includes(e));
  if (packed.length) throw new ModelError("compressed", packed.join(", "));
  const unknown = required.filter((e) => !READ_REQUIRED.includes(e));
  if (unknown.length) throw new ModelError("unsupported", unknown.join(", "));
  list(doc, "buffers").forEach((b, i) => {
    if (!isObj(b)) throw new ModelError("not_gltf", "a buffer is no object");
    if (b.uri === undefined ? !(glb && i === 0) : typeof b.uri !== "string" || !DATA_BUFFER.test(b.uri)) throw new ModelError("external", "a buffer is outside the file");
  });
  for (const img of list(doc, "images")) {
    if (!isObj(img)) throw new ModelError("not_gltf", "an image is no object");
    if (img.uri !== undefined && (typeof img.uri !== "string" || !DATA_IMAGE.test(img.uri))) throw new ModelError("external", "a picture is outside the file");
  }
}

const COMPONENTS: Record<string, number> = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
const BYTES: Record<number, number> = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 };

/** The model's file read as data; throws ModelError. */
export function parseModel(data: ArrayBuffer): ParsedModel {
  const { doc, bin } = splitModel(data);
  checkDocument(doc, bin !== null || data.byteLength >= 4 && new DataView(data).getUint32(0, true) === GLB);
  const buffers = list(doc, "buffers").map((b, i): Uint8Array => {
    const uri = (b as Json).uri;
    if (typeof uri === "string") return base64Bytes(uri.slice(uri.indexOf(",") + 1));
    if (i === 0 && bin) return bin;
    throw new ModelError("external", "a buffer is outside the file");
  });
  const views = list(doc, "bufferViews").map((v) => (isObj(v) ? v : {}));
  const accessors = list(doc, "accessors").map((a) => (isObj(a) ? a : {}));

  /** The bytes of a buffer view, checked to lie inside its buffer. */
  const viewBytes = (n: number): { bytes: Uint8Array; stride: number } => {
    const v = views[n];
    if (!v) throw new ModelError("not_gltf", "a buffer view is missing");
    const buf = buffers[int(v.buffer)];
    const off = int(v.byteOffset, 0);
    const len = int(v.byteLength);
    if (!buf || len < 0 || off + len > buf.byteLength) throw new ModelError("not_gltf", "a buffer view lies outside its buffer");
    return { bytes: new Uint8Array(buf.buffer, buf.byteOffset + off, len), stride: int(v.byteStride, 0) };
  };

  /** An accessor's values as floats (normalized integers scaled to 0..1 or -1..1), `size` per element. */
  const floats = (n: number): { array: Float32Array; size: number; count: number } => {
    const a = accessors[n];
    if (!a) throw new ModelError("not_gltf", "an accessor is missing");
    if (a.sparse !== undefined) throw new ModelError("unsupported", "sparse accessors");
    const size = COMPONENTS[String(a.type)];
    const type = int(a.componentType);
    const bytes = BYTES[type];
    const count = int(a.count);
    if (!size || !bytes || count < 0) throw new ModelError("not_gltf", "an accessor does not read");
    const out = new Float32Array(count * size);
    if (a.bufferView === undefined) return { array: out, size, count };
    const { bytes: raw, stride } = viewBytes(int(a.bufferView));
    const step = stride || size * bytes;
    const start = int(a.byteOffset, 0);
    if (count && start + (count - 1) * step + size * bytes > raw.byteLength) throw new ModelError("not_gltf", "an accessor reads past its buffer view");
    const dv = new DataView(raw.buffer, raw.byteOffset, raw.byteLength);
    const norm = a.normalized === true;
    for (let i = 0; i < count; i++) {
      const base = start + i * step;
      for (let c = 0; c < size; c++) {
        const at = base + c * bytes;
        let v: number;
        switch (type) {
          case 5126:
            v = dv.getFloat32(at, true);
            break;
          case 5120:
            v = dv.getInt8(at);
            if (norm) v = Math.max(v / 127, -1);
            break;
          case 5121:
            v = dv.getUint8(at);
            if (norm) v /= 255;
            break;
          case 5122:
            v = dv.getInt16(at, true);
            if (norm) v = Math.max(v / 32767, -1);
            break;
          case 5123:
            v = dv.getUint16(at, true);
            if (norm) v /= 65535;
            break;
          default:
            v = dv.getUint32(at, true);
        }
        out[i * size + c] = v;
      }
    }
    return { array: out, size, count };
  };

  /** An index accessor as whole numbers. */
  const indices = (n: number, vertices: number): Uint32Array => {
    const { array } = floats(n);
    const out = new Uint32Array(array.length);
    for (let i = 0; i < array.length; i++) {
      const v = array[i];
      if (!(v >= 0 && v < vertices)) throw new ModelError("not_gltf", "an index points past the vertices");
      out[i] = v;
    }
    return out;
  };

  let triangles = 0;
  const meshes: ModelMesh[] = list(doc, "meshes").map((m): ModelMesh => {
    const mesh = isObj(m) ? m : {};
    const primitives: ModelPrimitive[] = [];
    for (const p of Array.isArray(mesh.primitives) ? mesh.primitives : []) {
      if (!isObj(p)) continue;
      const mode = p.mode === undefined ? 4 : int(p.mode);
      if (mode !== 4 && mode !== 5 && mode !== 6) continue;
      const attrs = isObj(p.attributes) ? p.attributes : {};
      if (attrs.POSITION === undefined) continue;
      const pos = floats(int(attrs.POSITION));
      if (pos.size !== 3) throw new ModelError("not_gltf", "positions are no 3D points");
      const vertices = pos.count;
      let list3: Uint32Array | null = p.indices === undefined ? null : indices(int(p.indices), vertices);
      if (mode !== 4) {
        // a strip or a fan as a plain list of triangles
        const src = list3 ?? Uint32Array.from({ length: vertices }, (_, i) => i);
        const out: number[] = [];
        for (let i = 2; i < src.length; i++) {
          if (mode === 5) out.push(...(i % 2 ? [src[i - 1], src[i - 2], src[i]] : [src[i - 2], src[i - 1], src[i]]));
          else out.push(src[0], src[i - 1], src[i]);
        }
        list3 = Uint32Array.from(out);
      }
      const tri = Math.floor((list3 ? list3.length : vertices) / 3);
      if (!tri) continue;
      triangles += tri;
      const normal = attrs.NORMAL !== undefined ? floats(int(attrs.NORMAL)) : null;
      const uv = attrs.TEXCOORD_0 !== undefined ? floats(int(attrs.TEXCOORD_0)) : null;
      const color = attrs.COLOR_0 !== undefined ? floats(int(attrs.COLOR_0)) : null;
      const fits = (a: { count: number } | null) => !a || a.count === vertices;
      if (!fits(normal) || !fits(uv) || !fits(color)) throw new ModelError("not_gltf", "a primitive's attributes differ in length");
      primitives.push({
        position: pos.array,
        normal: normal?.size === 3 ? normal.array : null,
        uv: uv?.size === 2 ? uv.array : null,
        color: color && (color.size === 3 || color.size === 4) ? color.array : null,
        colorSize: color?.size === 4 ? 4 : 3,
        index: list3 ? (vertices < 65536 ? Uint16Array.from(list3) : list3) : null,
        material: p.material === undefined ? -1 : int(p.material),
      });
    }
    return { name: typeof mesh.name === "string" ? mesh.name : "", primitives };
  });

  const rawNodes = list(doc, "nodes");
  const nodes: ModelNode[] = rawNodes.map((n): ModelNode => {
    const node = isObj(n) ? n : {};
    const children = (Array.isArray(node.children) ? node.children : []).map((c) => int(c)).filter((c) => c >= 0 && c < rawNodes.length);
    const mesh = node.mesh === undefined ? null : int(node.mesh);
    if (mesh !== null && (mesh < 0 || mesh >= meshes.length)) throw new ModelError("not_gltf", "a node names a mesh that is not there");
    return { name: typeof node.name === "string" ? node.name : "", matrix: nodeMatrix(node), mesh: mesh !== null && mesh >= 0 && mesh < meshes.length ? mesh : null, children };
  });
  const scenes = list(doc, "scenes");
  const scene = scenes[int(doc.scene, 0)];
  let roots = isObj(scene) && Array.isArray(scene.nodes) ? scene.nodes.map((c) => int(c)).filter((c) => c >= 0 && c < nodes.length) : [];
  if (!roots.length) {
    // no scene: every node no other node holds
    const held = new Set(nodes.flatMap((n) => n.children));
    roots = nodes.map((_, i) => i).filter((i) => !held.has(i));
  }

  // the triangles drawn: a mesh counts as often as the scene shows it (a node graph with a loop is refused)
  let drawn = 0;
  const box: [number, number, number, number, number, number] = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  const walk = (i: number, parent: number[], path: Set<number>): void => {
    if (path.has(i)) throw new ModelError("not_gltf", "the nodes form a loop");
    if (path.size > 64) throw new ModelError("not_gltf", "the nodes nest too deeply");
    const node = nodes[i];
    const world = mul(parent, node.matrix);
    if (node.mesh !== null) {
      for (const p of meshes[node.mesh].primitives) {
        drawn += Math.floor((p.index ? p.index.length : p.position.length / 3) / 3);
        if (drawn > MAX_TRIANGLES) throw new ModelError("too_many_triangles", `more than ${MAX_TRIANGLES}`);
        growBox(box, p.position, world);
      }
    }
    path.add(i);
    for (const c of node.children) walk(c, world, path);
    path.delete(i);
  };
  for (const r of roots) walk(r, [...IDENTITY], new Set());
  if (!drawn || !Number.isFinite(box[0])) throw new ModelError("empty", "the model has no triangles");

  const images = list(doc, "images").map((im): ModelImage => {
    const img = isObj(im) ? im : {};
    if (typeof img.uri === "string") {
      const m = DATA_IMAGE.exec(img.uri);
      if (!m) throw new ModelError("external", "a picture is outside the file");
      return { bytes: base64Bytes(img.uri.slice(img.uri.indexOf(",") + 1)), mime: m[1].toLowerCase() };
    }
    if (img.bufferView === undefined) throw new ModelError("not_gltf", "a picture has no data");
    return { bytes: viewBytes(int(img.bufferView)).bytes, mime: typeof img.mimeType === "string" ? img.mimeType : "image/png" };
  });
  const samplers = list(doc, "samplers").map((s) => (isObj(s) ? s : {}));
  const textures = list(doc, "textures").map((t): ModelTexture => {
    const tex = isObj(t) ? t : {};
    const sampler = tex.sampler === undefined ? {} : (samplers[int(tex.sampler)] ?? {});
    // 33071: clamp to the edge
    return { image: tex.source === undefined ? -1 : int(tex.source), repeat: sampler.wrapS !== 33071 || sampler.wrapT !== 33071 };
  });
  // KHR_texture_transform on the base colour picture: offset, rotation and scale of the uvs (baked in below)
  const uvTransform = (info: unknown): [number, number, number, number, number] | null => {
    const tr = isObj(info) && isObj(info.extensions) ? info.extensions.KHR_texture_transform : undefined;
    if (!isObj(tr)) return null;
    const pair = (v: unknown, d: number): [number, number] => (Array.isArray(v) && v.length === 2 && v.every((x) => typeof x === "number" && Number.isFinite(x)) ? [v[0], v[1]] : [d, d]);
    const [ox, oy] = pair(tr.offset, 0);
    const [sx, sy] = pair(tr.scale, 1);
    const r = typeof tr.rotation === "number" && Number.isFinite(tr.rotation) ? tr.rotation : 0;
    return ox || oy || r || sx !== 1 || sy !== 1 ? [ox, oy, r, sx, sy] : null;
  };
  const texIndex = (info: unknown): number | null => {
    if (!isObj(info)) return null;
    const t = int(info.index);
    return t >= 0 && t < textures.length && textures[t].image >= 0 && textures[t].image < images.length ? t : null;
  };
  const materials = list(doc, "materials").map((mm): ModelMaterial => {
    const m = isObj(mm) ? mm : {};
    const pbr = isObj(m.pbrMetallicRoughness) ? m.pbrMetallicRoughness : {};
    const nums = (v: unknown, n: number, fallback: number[]): number[] => (Array.isArray(v) && v.length === n && v.every((x) => typeof x === "number") ? (v as number[]) : fallback);
    const [r, g, b, a] = nums(pbr.baseColorFactor, 4, [1, 1, 1, 1]);
    const [er, eg, eb] = nums(m.emissiveFactor, 3, [0, 0, 0]);
    const ext = isObj(m.extensions) ? m.extensions : {};
    const strength = isObj(ext.KHR_materials_emissive_strength) && typeof ext.KHR_materials_emissive_strength.emissiveStrength === "number" ? ext.KHR_materials_emissive_strength.emissiveStrength : 1;
    const mode = m.alphaMode === "BLEND" ? "blend" : m.alphaMode === "MASK" ? "mask" : "opaque";
    return {
      name: typeof m.name === "string" ? m.name : "",
      color: [r, g, b, a],
      map: texIndex(pbr.baseColorTexture),
      emissive: [er * strength, eg * strength, eb * strength],
      emissiveMap: texIndex(m.emissiveTexture),
      metal: typeof pbr.metallicFactor === "number" ? pbr.metallicFactor : 1,
      rough: typeof pbr.roughnessFactor === "number" ? pbr.roughnessFactor : 1,
      alpha: mode,
      cutoff: typeof m.alphaCutoff === "number" ? m.alphaCutoff : 0.5,
      double: m.doubleSided === true,
      unlit: isObj(ext.KHR_materials_unlit),
      uvTransform: uvTransform(pbr.baseColorTexture),
    };
  });
  // the transform baked into each primitive's own uvs (u' = T R S u, as the extension defines it)
  for (const mesh of meshes)
    for (const p of mesh.primitives) {
      const tr = materials[p.material]?.uvTransform;
      if (!tr || !p.uv) continue;
      const [ox, oy, r, sx, sy] = tr;
      const c = Math.cos(r);
      const sn = Math.sin(r);
      for (let i = 0; i < p.uv.length; i += 2) {
        const u = p.uv[i] * sx;
        const v = p.uv[i + 1] * sy;
        p.uv[i] = c * u + sn * v + ox;
        p.uv[i + 1] = -sn * u + c * v + oy;
      }
    }
  return { nodes, roots, meshes, materials, textures, images, triangles: drawn, box };
}

/** The 4x4 identity, column-major. */
export const IDENTITY: readonly number[] = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];

/** a * b for column-major 4x4 matrices. */
export function mul(a: readonly number[], b: readonly number[]): number[] {
  const out = new Array<number>(16);
  for (let c = 0; c < 4; c++)
    for (let r = 0; r < 4; r++) {
      let s = 0;
      for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k];
      out[c * 4 + r] = s;
    }
  return out;
}

/** A node's own transform: its matrix, or its translation, rotation (a quaternion) and scale. */
function nodeMatrix(node: Json): number[] {
  const nums = (v: unknown, n: number): number[] | null => (Array.isArray(v) && v.length === n && v.every((x) => typeof x === "number" && Number.isFinite(x)) ? (v as number[]) : null);
  const m = nums(node.matrix, 16);
  if (m) return [...m];
  const [tx, ty, tz] = nums(node.translation, 3) ?? [0, 0, 0];
  const [x, y, z, w] = nums(node.rotation, 4) ?? [0, 0, 0, 1];
  const [sx, sy, sz] = nums(node.scale, 3) ?? [1, 1, 1];
  const x2 = x + x;
  const y2 = y + y;
  const z2 = z + z;
  const xx = x * x2;
  const xy = x * y2;
  const xz = x * z2;
  const yy = y * y2;
  const yz = y * z2;
  const zz = z * z2;
  const wx = w * x2;
  const wy = w * y2;
  const wz = w * z2;
  return [(1 - (yy + zz)) * sx, (xy + wz) * sx, (xz - wy) * sx, 0, (xy - wz) * sy, (1 - (xx + zz)) * sy, (yz + wx) * sy, 0, (xz + wy) * sz, (yz - wx) * sz, (1 - (xx + yy)) * sz, 0, tx, ty, tz, 1];
}

/** Grows `box` by points transformed with `m`. */
export function growBox(box: number[], pos: ArrayLike<number>, m: readonly number[]): void {
  for (let i = 0; i + 2 < pos.length; i += 3) {
    const x = pos[i];
    const y = pos[i + 1];
    const z = pos[i + 2];
    const wx = m[0] * x + m[4] * y + m[8] * z + m[12];
    const wy = m[1] * x + m[5] * y + m[9] * z + m[13];
    const wz = m[2] * x + m[6] * y + m[10] * z + m[14];
    if (wx < box[0]) box[0] = wx;
    if (wy < box[1]) box[1] = wy;
    if (wz < box[2]) box[2] = wz;
    if (wx > box[3]) box[3] = wx;
    if (wy > box[4]) box[4] = wy;
    if (wz > box[5]) box[5] = wz;
  }
}

/** The names of the model's nodes and meshes that can be linked (#633: a door node opens, a shade mesh glows). */
export function modelNames(model: ParsedModel): { nodes: string[]; meshes: string[]; materials: string[] } {
  const uniq = (xs: string[]) => [...new Set(xs.filter(Boolean))];
  return { nodes: uniq(model.nodes.map((n) => n.name)), meshes: uniq(model.meshes.map((m) => m.name)), materials: uniq(model.materials.map((m) => m.name)) };
}

/**
 * The world-space box of a node (with everything under it) or of the nodes showing a mesh or using a material of that
 * name, in the file's own space; null when nothing of that name is drawn.
 */
export function namedBox(model: ParsedModel, name: string): [number, number, number, number, number, number] | null {
  const box: [number, number, number, number, number, number] = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  const walk = (i: number, parent: number[], inside: boolean): void => {
    const node = model.nodes[i];
    const world = mul(parent, node.matrix);
    const mesh = node.mesh !== null ? model.meshes[node.mesh] : null;
    const here = inside || node.name === name || mesh?.name === name;
    if (mesh)
      for (const p of mesh.primitives) {
        const mat = model.materials[p.material];
        if (here || mat?.name === name) growBox(box, p.position, world);
      }
    for (const c of node.children) walk(c, world, here);
  };
  for (const r of model.roots) walk(r, [...IDENTITY], false);
  return Number.isFinite(box[0]) ? box : null;
}
