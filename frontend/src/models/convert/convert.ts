// The import of an own 3D model (#651): a GLB or glTF file up to 100 MB, packed with Draco or meshopt or not, becomes
// two plain GLBs that the rest of Home 3D (and models.py) reads without any of this code: the normal version, with as
// many triangles as the detail chosen allows and its pictures made smaller, and the light version for the Tablet quality
// (light.ts). Nothing else of the import stays. The decoders, the simplifier and the pictures are handed in (worker.ts),
// so the tests run the same code.

import { MAX_MODEL_BYTES, ModelError, parseModel, type ModelImage, type ModelMesh, type ModelPrimitive, type ParsedModel, type Unpack } from "../gltf.ts";
import { surfaceAlpha, type Pixels } from "../surface-colour.ts";
import { compact, pick, weld } from "./weld.ts";
import { DETAIL_LIMITS, MAX_SOURCE_BYTES, MAX_SOURCE_TRIANGLES, type Detail } from "./details.ts";
import { NORMAL_PASSES, reduce, type MeshoptSimplifier, type Piece } from "./reduce.ts";
import { lightModel } from "./light.ts";
import { writeGlb } from "./write-glb.ts";

/** Reading and shrinking pictures (canvas.ts); null where the browser cannot, then they stay as they are. */
export interface PictureTools {
  /** The picture no larger than `max` a side, as JPEG or (with `alpha`) PNG; null when it does not decode. */
  shrink(img: ModelImage, max: number, alpha: boolean): Promise<ModelImage | null>;
  pixels(img: ModelImage): Promise<Pixels | null>;
}

export interface Tools {
  simplifier: MeshoptSimplifier;
  pictures: PictureTools | null;
  /** The decoders a file needs, loaded when it does. */
  unpack(needs: { draco: boolean; meshopt: boolean }): Promise<Unpack>;
}

export interface Converted {
  normal: ArrayBuffer;
  light: ArrayBuffer;
  /** Triangles in the file, in the normal and in the light version. */
  before: number;
  after: number;
  lightTriangles: number;
}

/** Which packing a file uses (read from its JSON without unpacking anything). */
export function packings(data: ArrayBuffer): { draco: boolean; meshopt: boolean } {
  const head = new Uint8Array(data);
  const glb = data.byteLength >= 20 && new DataView(data).getUint32(0, true) === 0x46546c67;
  const len = glb ? Math.min(new DataView(data).getUint32(12, true), data.byteLength - 20) : data.byteLength;
  const text = new TextDecoder().decode(head.subarray(glb ? 20 : 0, (glb ? 20 : 0) + len));
  return { draco: text.includes("KHR_draco_mesh_compression"), meshopt: /(?:EXT|KHR)_meshopt_compression/.test(text) };
}

/** Both versions of a model file; `keep`: the names its live parts use. Throws ModelError. */
export async function convertModel(data: ArrayBuffer, detail: Detail, keep: readonly string[], tools: Tools): Promise<Converted> {
  if (data.byteLength > MAX_SOURCE_BYTES) throw new ModelError("too_large", `${data.byteLength} bytes`);
  const needs = packings(data);
  const source = parseModel(data, { maxBytes: MAX_SOURCE_BYTES, maxTriangles: MAX_SOURCE_TRIANGLES, unpack: await tools.unpack(needs) });
  const before = source.triangles;
  // clear glass (KHR_materials_transmission) is drawn see-through: nothing behind it is bent, but it shows
  const clear = source.materials.some((m) => m.clear > 0);
  let normal = detail === "original" && !clear ? asItIs(data) : null;
  if (!normal) {
    for (const m of source.materials) {
      if (!m.clear) continue;
      m.color = [m.color[0], m.color[1], m.color[2], surfaceAlpha(m)];
      m.alpha = "blend";
      m.clear = 0;
    }
    normal = await normalModel(source, DETAIL_LIMITS[detail], tools);
  }
  // what is stored is read once more as every reader will, so a file that would be refused never leaves here
  const stored = parseModel(normal);
  const light = await lightVersion(stored, keep, tools);
  return { normal, light: light.data, before, after: stored.triangles, lightTriangles: light.triangles };
}

/** The light version of a stored model (also for one imported before there were any, or whose live parts changed). */
export async function lightVersion(model: ParsedModel, keep: readonly string[], tools: Tools): Promise<{ data: ArrayBuffer; triangles: number }> {
  const pixels = await Promise.all(model.images.map((img) => tools.pictures?.pixels(img) ?? null));
  const made = lightModel(tools.simplifier, model, pixels, new Set(keep));
  const out = await withPictures(made.model, 128, tools);
  const data = writeGlb(out, model.box);
  return { data, triangles: parseModel(data).triangles };
}

/** A file kept as it is when it is stored without a change: plain, and within the limits. */
function asItIs(data: ArrayBuffer): ArrayBuffer | null {
  if (data.byteLength > MAX_MODEL_BYTES) return null;
  try {
    parseModel(data);
    return data;
  } catch (err) {
    if (err instanceof ModelError) return null;
    throw err;
  }
}

async function normalModel(source: ParsedModel, limits: { triangles: number; picture: number }, tools: Tools): Promise<ArrayBuffer> {
  let picture = limits.picture;
  let triangles = limits.triangles;
  let meshes = simplified(source, triangles, tools.simplifier);
  for (;;) {
    const out = writeGlb(await withPictures({ ...source, meshes }, picture, tools));
    if (out.byteLength <= MAX_MODEL_BYTES) return out;
    // too large to keep: the pictures give way first, then the triangles
    if (picture > 512 && tools.pictures && source.images.length) picture /= 2;
    else if (triangles > 20_000) {
      triangles = Math.round(Math.min(triangles, source.triangles) / 2);
      meshes = simplified(source, triangles, tools.simplifier);
    } else throw new ModelError("too_large", `${out.byteLength} bytes`);
  }
}

/** The pictures the materials draw with (the others go), each once and no larger than `max` a side. */
async function withPictures<T extends Pick<ParsedModel, "materials" | "textures" | "images">>(model: T, max: number, tools: Tools): Promise<T> {
  const uses = new Map<number, boolean>();
  for (const m of model.materials) {
    for (const t of [m.map, m.emissiveMap]) {
      if (t === null) continue;
      const image = model.textures[t].image;
      uses.set(image, uses.get(image) || (t === m.map && m.alpha !== "opaque"));
    }
  }
  const images: ModelImage[] = [];
  const at = new Map<number, number>();
  for (const [i, alpha] of uses) {
    const img = model.images[i];
    const small = tools.pictures ? await tools.pictures.shrink(img, max, alpha) : img;
    // one that does not decode is left out: its material keeps its colour
    if (!small) continue;
    at.set(i, images.length);
    images.push(small);
  }
  const textures = model.textures.map((t) => ({ image: at.get(t.image) ?? -1, repeat: t.repeat }));
  const kept = textures.map((t, i) => (t.image >= 0 ? i : -1)).filter((i) => i >= 0);
  const to = (t: number | null) => (t === null || textures[t].image < 0 ? null : kept.indexOf(t));
  return { ...model, images, textures: kept.map((i) => textures[i]), materials: model.materials.map((m) => ({ ...m, map: to(m.map), emissiveMap: to(m.emissiveMap) })) };
}

/** The model's meshes with at most about `target` triangles drawn; the nodes, names and materials stay. */
function simplified(model: ParsedModel, target: number, lib: MeshoptSimplifier): ModelMesh[] {
  // how often and how large each mesh is drawn
  const uses = model.meshes.map(() => 0);
  const scale = model.meshes.map(() => 0);
  const walk = (i: number, world: number, depth: number): void => {
    if (depth > 64) return;
    const n = model.nodes[i];
    const m = n.matrix;
    const s = world * Math.max(Math.hypot(m[0], m[1], m[2]), Math.hypot(m[4], m[5], m[6]), Math.hypot(m[8], m[9], m[10]));
    if (n.mesh !== null) {
      uses[n.mesh]++;
      scale[n.mesh] = Math.max(scale[n.mesh], s);
    }
    for (const c of n.children) walk(c, s, depth + 1);
  };
  for (const r of model.roots) walk(r, 1, 0);
  const pieces: Piece[] = [];
  const prims: { mesh: number; p: ModelPrimitive; from: Uint32Array }[] = [];
  model.meshes.forEach((mesh, mi) => {
    if (!uses[mi]) return;
    for (const p of merged(mesh.primitives, model)) {
      const n = p.position.length / 3;
      const streams = [{ array: p.position, size: 3 }];
      if (p.normal) streams.push({ array: p.normal, size: 3 });
      if (p.uv) streams.push({ array: p.uv, size: 2 });
      if (p.color) streams.push({ array: p.color, size: p.colorSize });
      const same = weld(n, streams);
      const c = compact(p.index ? Uint32Array.from(p.index, (v) => same[v]) : same.subarray(0, n - (n % 3)), n);
      const parts = [p.normal ? { array: p.normal, size: 3, weight: 0.02 } : null, p.uv ? { array: p.uv, size: 2, weight: 0.2 } : null, p.color ? { array: p.color, size: p.colorSize as number, weight: 0.1 } : null].filter((x) => x !== null);
      const stride = parts.reduce((s, x) => s + x.size, 0);
      const attributes = new Float32Array(c.from.length * Math.max(1, stride));
      c.from.forEach((v, i) => {
        let at = i * stride;
        for (const x of parts) for (let k = 0; k < x.size; k++) attributes[at++] = x.array[v * x.size + k];
      });
      pieces.push({ index: c.index, position: pick(p.position, 3, c.from), attributes, weights: stride ? parts.flatMap((x) => new Array<number>(x.size).fill(x.weight)) : [0], scale: scale[mi] || 1, uses: uses[mi], keep: true });
      prims.push({ mesh: mi, p, from: c.from });
    }
  });
  const b = model.box;
  const done = reduce(lib, pieces, target, Math.hypot(b[3] - b[0], b[4] - b[1], b[5] - b[2]) || 1, NORMAL_PASSES);
  const meshes: ModelMesh[] = model.meshes.map((m) => ({ name: m.name, primitives: [] }));
  done.forEach((d, i) => {
    const { mesh, p, from } = prims[i];
    const at = d.from.map((v) => from[v]);
    meshes[mesh].primitives.push({ ...p, position: pick(p.position, 3, at), normal: p.normal && pick(p.normal, 3, at), uv: p.uv && pick(p.uv, 2, at), color: p.color && pick(p.color, p.colorSize, at), index: d.index });
  });
  return meshes;
}

/** A mesh's primitives, one a material, with only the data its material draws. */
function merged(prims: readonly ModelPrimitive[], model: ParsedModel): ModelPrimitive[] {
  const groups = new Map<string, ModelPrimitive[]>();
  for (const p of prims) {
    const m = model.materials[p.material];
    const q: ModelPrimitive = { ...p, material: m ? p.material : -1, uv: m && (m.map !== null || m.emissiveMap !== null) ? p.uv : null };
    const key = `${q.material}|${!!q.normal}|${!!q.uv}|${q.color ? q.colorSize : 0}`;
    groups.set(key, [...(groups.get(key) ?? []), q]);
  }
  return [...groups.values()].map((list) => {
    if (list.length === 1) return list[0];
    const join = (of: (p: ModelPrimitive) => Float32Array | null): Float32Array | null => {
      if (!of(list[0])) return null;
      const out = new Float32Array(list.reduce((s, p) => s + of(p)!.length, 0));
      let at = 0;
      for (const p of list) {
        out.set(of(p)!, at);
        at += of(p)!.length;
      }
      return out;
    };
    const counts = list.map((p) => (p.index ? p.index.length : p.position.length / 3));
    const index = new Uint32Array(counts.reduce((s, n) => s + n - (n % 3), 0));
    let at = 0;
    let first = 0;
    list.forEach((p, i) => {
      for (let c = 0; c < counts[i] - (counts[i] % 3); c++) index[at++] = first + (p.index ? p.index[c] : c);
      first += p.position.length / 3;
    });
    return { ...list[0], position: join((p) => p.position)!, normal: join((p) => p.normal), uv: join((p) => p.uv), color: join((p) => p.color), index };
  });
}
