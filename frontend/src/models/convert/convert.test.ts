// The import of own 3D models (#651): packed and heavy files become plain ones within the limits, the light version keeps
// the live parts apart and stands where the model stands, and files made to break a reader are refused.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { MeshoptSimplifier } from "three/examples/jsm/libs/meshopt_simplifier.module.js";
import { fixtureModel } from "../glb-fixture.ts";
import { IDENTITY, MAX_MODEL_BYTES, ModelError, namedBox, parseModel, splitModel, type ModelMaterial, type ParsedModel } from "../gltf.ts";
import { modelItem } from "../../items/model-item.ts";
import { pictureSize } from "../pictures.ts";
import { averageOver, linearPixels, surfaceAlpha, surfaceColours } from "../surface-colour.ts";
import { runImport } from "./client.ts";
import { convertModel, lightVersion, packings, type Tools } from "./convert.ts";
import { DETAIL_LIMITS } from "./details.ts";
import type { MeshoptSimplifier as Simplifier } from "./reduce.ts";
import { dracoUnpack, meshoptUnpack, type DracoModule, type MeshoptDecoder as Decoder } from "./unpack.ts";
import { weld } from "./weld.ts";
import { writeGlb } from "./write-glb.ts";

const DRACO_DIR = new URL("../../../node_modules/three/examples/jsm/libs/draco/gltf/", import.meta.url);
let draco: Promise<DracoModule> | undefined;
/** The shipped decoder, started as draco.ts does (node cannot import its .wasm). */
const loadDraco = (): Promise<DracoModule> =>
  (draco ??= new Promise((ok) => {
    const create = new Function("require", "process", `${readFileSync(new URL("draco_wasm_wrapper.js", DRACO_DIR), "utf8")}\nreturn DracoDecoderModule;`)(undefined, undefined) as (c: object) => void;
    create({
      wasmBinary: new Uint8Array(readFileSync(new URL("draco_decoder.wasm", DRACO_DIR))).buffer,
      onModuleLoaded: (m: DracoModule & { then?: unknown }) => {
        delete m.then;
        ok(m);
      },
    });
  }));

const simplifier = MeshoptSimplifier as unknown as Simplifier;
const tools: Tools = {
  simplifier,
  pictures: null,
  async unpack(needs) {
    await (MeshoptDecoder as unknown as Decoder).ready;
    return { meshopt: meshoptUnpack(MeshoptDecoder as unknown as Decoder), draco: needs.draco ? dracoUnpack(await loadDraco()) : null };
  },
};
await simplifier.ready;

const bytes = (b64: string) => Uint8Array.from(Buffer.from(b64, "base64"));
const refused = (code: string) => (err: unknown) => err instanceof ModelError && err.code === code;

/** A GLB of a JSON and its binary chunk. */
function glb(doc: object, bin: Uint8Array): ArrayBuffer {
  const json = Buffer.from(JSON.stringify(doc).padEnd(Math.ceil(JSON.stringify(doc).length / 4) * 4));
  const body = Buffer.concat([bin, Buffer.alloc((4 - (bin.length % 4)) % 4)]);
  const head = Buffer.alloc(20);
  head.writeUInt32LE(0x46546c67, 0);
  head.writeUInt32LE(2, 4);
  head.writeUInt32LE(28 + json.length + body.length, 8);
  head.writeUInt32LE(json.length, 12);
  head.writeUInt32LE(0x4e4f534a, 16);
  const mid = Buffer.alloc(8);
  mid.writeUInt32LE(body.length, 0);
  mid.writeUInt32LE(0x004e4942, 4);
  return Uint8Array.from(Buffer.concat([head, json, mid, body])).buffer;
}

// a cube of 8 corners and 12 triangles, packed by the encoders of draco3d 1.5 and meshoptimizer 1.1
const DRACO_CUBE = bytes("RFJBQ08CAgEBAAAACAwACwAAA19LFQEBEAH/AAABAAkDAAACAQEBAAMDASABIAMAUEOOCBQKCAAAAAD/BwAAAAAAAAAAAAAAAAAAAACAPws=");
const MESHOPT_VERTICES = bytes("oVpaagCIAP//AKoAf35/fgAQAP8AVAB/fn8AEAB/AAAAAAAAAAAAAAAAAAAAAAAAAAAAAQEB");
const MESHOPT_INDEX = bytes("4f4u/w5yA1QWTwVWE/AE/wICAgAAdodWZ3iphmWJaJgBaQAA");

const CUBE = { asset: { version: "2.0" }, scenes: [{ nodes: [0] }], nodes: [{ name: "Cube", mesh: 0 }] };
const accessors = (vertices = 8, corners = 36) => [
  { componentType: 5126, count: vertices, type: "VEC3" },
  { componentType: 5123, count: corners, type: "SCALAR" },
];

function dracoCube(vertices = 8, corners = 36, data = DRACO_CUBE): ArrayBuffer {
  const ext = { KHR_draco_mesh_compression: { bufferView: 0, attributes: { POSITION: 0 } } };
  return glb({ ...CUBE, extensionsRequired: ["KHR_draco_mesh_compression"], meshes: [{ primitives: [{ attributes: { POSITION: 0 }, indices: 1, extensions: ext }] }], accessors: accessors(vertices, corners), bufferViews: [{ buffer: 0, byteLength: data.length }], buffers: [{ byteLength: data.length }] }, data);
}

function meshoptCube(patch: { count?: number; stride?: number; filter?: string; data?: Uint8Array } = {}): ArrayBuffer {
  const vertices = patch.data ?? MESHOPT_VERTICES;
  const bin = new Uint8Array(80 + MESHOPT_INDEX.length);
  bin.set(vertices);
  bin.set(MESHOPT_INDEX, 80);
  const view = (o: object) => ({ buffer: 1, byteLength: 1, extensions: { EXT_meshopt_compression: { buffer: 0, ...o } } });
  return glb(
    {
      ...CUBE,
      extensionsRequired: ["EXT_meshopt_compression"],
      meshes: [{ primitives: [{ attributes: { POSITION: 0 }, indices: 1 }] }],
      accessors: accessors().map((a, i) => ({ ...a, bufferView: i })),
      bufferViews: [
        view({ byteLength: vertices.length, byteStride: patch.stride ?? 12, count: patch.count ?? 8, mode: "ATTRIBUTES", ...(patch.filter ? { filter: patch.filter } : {}) }),
        view({ byteOffset: 80, byteLength: MESHOPT_INDEX.length, byteStride: 2, count: 36, mode: "TRIANGLES" }),
      ],
      buffers: [{ byteLength: bin.length }, { byteLength: 200, extensions: { EXT_meshopt_compression: { fallback: true } } }],
    },
    bin,
  );
}

const WHITE: ModelMaterial = { name: "", color: [1, 1, 1, 1], map: null, emissive: [0, 0, 0], emissiveMap: null, metal: 0, rough: 1, alpha: "opaque", cutoff: 0.5, double: false, unlit: false, clear: 0, uvTransform: null };

/** A ball of `rings` × 2 `rings` faces, flat (its vertices not shared), as a file; `parts`: so many side by side. */
function balls(rings: number, parts: string[]): ArrayBuffer {
  const at = (i: number, j: number) => {
    const a = (Math.PI * i) / rings;
    const b = (Math.PI * j) / rings;
    return [Math.sin(a) * Math.cos(b), Math.cos(a), Math.sin(a) * Math.sin(b)];
  };
  const p: number[] = [];
  for (let i = 0; i < rings; i++) for (let j = 0; j < rings * 2; j++) p.push(...at(i, j), ...at(i + 1, j + 1), ...at(i + 1, j), ...at(i, j), ...at(i, j + 1), ...at(i + 1, j + 1));
  const position = Float32Array.from(p);
  const model: Omit<ParsedModel, "triangles" | "box" | "light"> = {
    nodes: parts.map((name, i) => ({ name, matrix: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, i * 3, 0, 0, 1], mesh: 0, children: [] })),
    roots: parts.map((_, i) => i),
    meshes: [{ name: "Ball", primitives: [{ position, normal: position, uv: null, color: null, colorSize: 3, index: null, material: 0 }] }],
    materials: [{ ...WHITE, name: "Red", color: [1, 0, 0, 1] }],
    textures: [],
    images: [],
  };
  return writeGlb(model);
}

test("a Draco and a meshopt file come out as the same plain cube", async () => {
  for (const file of [dracoCube(), meshoptCube()]) {
    assert.throws(() => parseModel(file), refused("compressed"), "stored files stay plain");
    const made = await convertModel(file, "medium", [], tools);
    const { doc } = splitModel(made.normal);
    assert.deepEqual(doc.extensionsRequired, ["KHR_mesh_quantization"]);
    const model = parseModel(made.normal);
    assert.equal(model.triangles, 12);
    assert.equal(model.nodes[0].name, "Cube");
    model.box.forEach((v, i) => assert.ok(Math.abs(v - (i < 3 ? 0 : 1)) < 1e-3));
    assert.equal(parseModel(made.light).triangles, 12);
  }
  assert.deepEqual(packings(dracoCube()), { draco: true, meshopt: false });
  assert.deepEqual(packings(meshoptCube()), { draco: false, meshopt: true });
});

test("packed data that lies about its size, is cut short or is noise is refused before it takes memory", async () => {
  const convert = (f: ArrayBuffer) => convertModel(f, "medium", [], tools);
  // the JSON claims other counts than the stream holds, or counts no file may have
  await assert.rejects(convert(dracoCube(9)), refused("not_gltf"));
  await assert.rejects(convert(dracoCube(8, 33)), refused("not_gltf"));
  await assert.rejects(convert(dracoCube(2_000_000_000)), refused("too_many_triangles"));
  await assert.rejects(convert(dracoCube(8, 36, DRACO_CUBE.slice(0, 40))), refused("not_gltf"));
  await assert.rejects(convert(dracoCube(8, 36, Uint8Array.from({ length: 80 }, (_, i) => (i < 11 ? DRACO_CUBE[i] : (i * 37) & 255)))), refused("not_gltf"));
  // the decoder still works after a broken file
  assert.equal((await convert(dracoCube())).before, 12);
  await assert.rejects(convert(meshoptCube({ count: 2_000_000_000 })), refused("not_gltf"));
  await assert.rejects(convert(meshoptCube({ count: 11_000_000, stride: 256 })), refused("too_large"));
  await assert.rejects(convert(meshoptCube({ count: 5000 })), refused("not_gltf"));
  await assert.rejects(convert(meshoptCube({ stride: 7 })), refused("not_gltf"));
  await assert.rejects(convert(meshoptCube({ filter: "OCTAHEDRAL" })), refused("not_gltf"));
  await assert.rejects(convert(meshoptCube({ data: MESHOPT_VERTICES.slice(0, 20) })), refused("not_gltf"));
});

test("a plain file that claims more values than it has is refused before any memory is taken", () => {
  const broken = (edit: (doc: { accessors: Record<string, unknown>[] }) => void) => fixtureModel([{ name: "A", box: [0, 0, 0, 1, 1, 1] }], { edit: edit as never });
  assert.throws(() => parseModel(broken((d) => (d.accessors[0].count = 4_000_000_000))), refused("too_many_triangles"));
  assert.throws(() => parseModel(broken((d) => (d.accessors[0].count = 1_000_000))), refused("not_gltf"));
  assert.throws(() => parseModel(broken((d) => Object.assign(d.accessors[0], { count: 1_400_000, bufferView: undefined }))), refused("not_gltf"));
});

test("a heavy model keeps to the detail chosen, its shape and its names", async () => {
  const source = balls(90, ["Left", "Right"]);
  assert.equal(parseModel(source).triangles, 2 * 90 * 2 * 90 * 2);
  const made = await convertModel(source, "low", [], tools);
  assert.equal(made.before, 64_800);
  assert.ok(made.after <= DETAIL_LIMITS.low.triangles && made.after > 5000, `${made.after}`);
  const model = parseModel(made.normal);
  assert.deepEqual(model.nodes.map((n) => n.name), ["Left", "Right"]);
  assert.deepEqual(model.materials.map((m) => m.name), ["Red"]);
  // every vertex still lies on the ball
  const p = model.meshes[0].primitives[0].position;
  for (let i = 0; i < p.length; i += 3) assert.ok(Math.abs(Math.hypot(p[i], p[i + 1], p[i + 2]) - 1) < 1e-3);
  const high = await convertModel(source, "high", [], tools);
  assert.equal(high.after, 64_800, "one within the detail keeps every triangle");
  // the original stays the same file
  assert.equal((await convertModel(source, "original", [], tools)).normal, source);
});

test("the light version is light, stands where the model stands and keeps the live parts apart", async () => {
  const model = parseModel(balls(60, ["Body", "Door", "Lamp"]));
  const light = await lightVersion(model, ["Door"], tools);
  const read = parseModel(light.data);
  assert.ok(read.light);
  assert.ok(light.triangles <= 3900 && light.triangles > 1000, `${light.triangles}`);
  assert.deepEqual(read.box, model.box, "fitted into an item alike");
  assert.deepEqual(read.nodes.map((n) => n.name), ["Door", ""]);
  // the door where it was, in the file's space; the rest is one mesh
  const door = namedBox(read, "Door")!;
  namedBox(model, "Door")!.forEach((v, i) => assert.ok(Math.abs(v - door[i]) < 0.1));
  assert.equal(read.meshes.reduce((n, m) => n + m.primitives.length, 0), 2);
  assert.deepEqual(read.nodes[0].matrix, [...IDENTITY]);
  const c = read.meshes[0].primitives[0].color!;
  assert.ok(Math.abs(c[0] - 1) < 1e-3 && c[1] < 1e-3, "the material's colour is in the vertices");
  // the meshes' and the materials' names are kept as well
  const byMesh = parseModel((await lightVersion(model, ["Ball"], tools)).data);
  assert.equal(byMesh.meshes.filter((m) => m.name === "Ball").length, 3);
  assert.ok(parseModel((await lightVersion(model, ["Red"], tools)).data).materials.some((m) => m.name === "Red"));
});

test("a live part under another one stays under it in the light version", async () => {
  const file = fixtureModel([
    { name: "Case", box: [0, 0, 0, 1, 2, 1] },
    { name: "Door", box: [0, 0, 1, 1, 2, 1.1], at: [0, 0, 1], parent: "Case" },
    { name: "Handle", box: [0.8, 1, 1.1, 0.9, 1.1, 1.2], at: [0.8, 1, 1.1], parent: "Door" },
  ]);
  const read = parseModel((await lightVersion(parseModel(file), ["Handle", "Door"], tools)).data);
  const door = read.nodes.findIndex((n) => n.name === "Door");
  const handle = read.nodes.findIndex((n) => n.name === "Handle");
  assert.deepEqual(read.nodes[door].children, [handle]);
  assert.ok(!read.roots.includes(handle));
  assert.deepEqual(namedBox(read, "Handle")!.map((v) => +v.toFixed(3)), [0.8, 1, 1.1, 0.9, 1.1, 1.2]);
});

test("a model written as a GLB reads back the same, within the limits", () => {
  const png = new Uint8Array([1, 2, 3, 4, 5]);
  const a = parseModel(fixtureModel([{ name: "Box", box: [0, 0, 0, 1, 1, 1], textured: true, color: [0.2, 0.4, 0.6], emissive: [1, 0.5, 0] }], { png }));
  a.materials[0].emissive = [3, 1.5, 0];
  a.materials[0].alpha = "mask";
  a.materials[0].cutoff = 0.3;
  const b = parseModel(writeGlb(a));
  assert.deepEqual(b.materials, a.materials);
  assert.deepEqual([...b.images[0].bytes], [...png]);
  assert.deepEqual(b.meshes[0].primitives[0].position, a.meshes[0].primitives[0].position);
  assert.deepEqual(b.meshes[0].primitives[0].uv, a.meshes[0].primitives[0].uv);
  assert.ok(!b.light && writeGlb(a).byteLength < MAX_MODEL_BYTES);
});

test("equal vertices are found, a difference in any value keeps two", () => {
  const position = Float32Array.of(0, 0, 0, 1, 2, 3, -0, 0, 0, 1, 2, 3);
  assert.deepEqual([...weld(4, [{ array: position, size: 3 }])], [0, 1, 0, 1]);
  assert.deepEqual([...weld(4, [{ array: position, size: 3 }, { array: Float32Array.of(0, 0, 0, 1), size: 1 }])], [0, 1, 0, 3]);
});

test("a surface's colour is its picture's average where a triangle lies on it, times the material's", () => {
  // left half red, right half blue
  const px = linearPixels(4, 4, Array.from({ length: 16 }, (_, i) => (i % 4 < 2 ? [255, 0, 0, 255] : [0, 0, 255, 255])).flat());
  assert.deepEqual(averageOver(px, true, [0, 0], [0.4, 0], [0, 1]).map((v) => +v.toFixed(2)), [1, 0, 0, 1]);
  const all = averageOver(px, true, [0, 0], [1, 0], [1, 1]);
  assert.ok(all[0] > 0.2 && all[2] > 0.2);
  const position = new Float32Array(9);
  const prim = { position, normal: null, uv: Float32Array.of(0.6, 0, 0.9, 0, 0.6, 1), color: null, colorSize: 3 as const, index: null, material: 0 };
  const c = surfaceColours(prim, { ...WHITE, map: 0, color: [0.5, 0.5, 0.5, 1] }, { map: px, mapRepeats: true, emissive: null, emissiveRepeats: true });
  assert.deepEqual([...c.slice(0, 3)], [0, 0, 0.5]);
  // broken uvs (a file may hold any bits) never read outside the picture
  assert.ok(averageOver(px, true, [NaN, 0], [Infinity, 0], [-1e30, 1]).every((v) => Number.isFinite(v)));
  assert.equal(surfaceAlpha({ ...WHITE, alpha: "blend", color: [1, 1, 1, 0.4] }), 0.4);
  assert.ok(surfaceAlpha({ ...WHITE, clear: 1 }) < 0.5);
});

test("a picture's size is read from its first bytes, so one that claims gigabytes is never decoded", () => {
  const png = new Uint8Array(24);
  png.set([0x89, 0x50, 0x4e, 0x47]);
  new DataView(png.buffer).setUint32(16, 60000);
  new DataView(png.buffer).setUint32(20, 50000);
  assert.deepEqual(pictureSize(png), [60000, 50000]);
  assert.deepEqual(pictureSize(Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0, 4, 0, 0, 0xff, 0xc0, 0, 17, 8, 1, 0, 2, 0, 3, 0, 0])), [512, 256]);
  assert.equal(pictureSize(new Uint8Array(10)), null);
  assert.equal(pictureSize(Uint8Array.from([0xff, 0xd8, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])), null);
});

test("the import's worker: its answer, its refusal, one that hangs and a browser without workers", async () => {
  const job = { data: new ArrayBuffer(4), detail: "low" as const, keep: [] };
  let ended = 0;
  const fake = (act: (w: { onmessage: (e: unknown) => void; onerror: (e: unknown) => void }) => void) => () => {
    const w = { onmessage: () => undefined, onerror: () => undefined, postMessage: () => queueMicrotask(() => act(w)), terminate: () => ended++ };
    return w as unknown as Worker;
  };
  const made = { light: new ArrayBuffer(1), lightTriangles: 3 };
  assert.equal(await runImport(job, fake((w) => w.onmessage({ data: { ok: true, made } }))), made);
  const code = (c: string) => (e: unknown) => (e as { code: string }).code === c;
  await assert.rejects(runImport(job, fake((w) => w.onmessage({ data: { ok: false, code: "empty", detail: "" } }))), code("empty"));
  await assert.rejects(runImport(job, fake((w) => w.onerror({ message: "no" }))), code("unavailable"));
  await assert.rejects(runImport(job, fake(() => undefined), 5), code("too_slow"));
  assert.equal(ended, 4, "each worker is ended");
  const none = () => {
    throw new ReferenceError("Worker is not defined");
  };
  await assert.rejects(runImport(job, none), code("unavailable"));
});

test("an item names its light version, one without stays as it was", () => {
  const facts = { box: [0, 0, 0, 1, 1, 1] as [number, number, number, number, number, number], boxes: {} };
  assert.equal("light" in modelItem("a.glb", { file: "a", triangles: 1 }, facts, []).model!, false);
  assert.deepEqual(modelItem("a.glb", { file: "a", triangles: 1, light: { file: "b", triangles: 2 } }, facts, []).model!.light, { file: "b", triangles: 2 });
});
