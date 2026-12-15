// The decoders of packed geometry for the import of own 3D models (#651): meshoptimizer's decoder (MIT) and Google's
// Draco decoder (Apache-2.0), both as they ship with three.js, behind the plain functions gltf.ts asks for. What a file
// claims is checked by gltf.ts before anything is unpacked, and here again against what came out.

import type { Unpack, UnpackedMesh } from "../gltf.ts";

/** meshoptimizer's decoder, the part used here. */
export interface MeshoptDecoder {
  supported: boolean;
  ready: Promise<void>;
  decodeGltfBuffer(target: Uint8Array, count: number, size: number, source: Uint8Array, mode: string, filter?: string): void;
}

/** Filters with the element sizes they work on (the decoder itself does not check them). */
const FILTERS: Record<string, number[]> = { NONE: [], OCTAHEDRAL: [4, 8], QUATERNION: [8], COLOR: [4, 8], EXPONENTIAL: [] };

export function meshoptUnpack(decoder: MeshoptDecoder): NonNullable<Unpack["meshopt"]> {
  return (bytes, count, stride, mode, filter) => {
    const sizes = FILTERS[filter];
    if (!sizes || (sizes.length && !sizes.includes(stride)) || (filter !== "NONE" && mode !== "ATTRIBUTES")) throw new Error(`filter ${filter} on ${stride} bytes`);
    const out = new Uint8Array(count * stride);
    decoder.decodeGltfBuffer(out, count, stride, bytes, mode, filter);
    return out;
  };
}

/** The Draco decoder module (Emscripten), the part used here. */
export interface DracoModule {
  Decoder: new () => {
    GetEncodedGeometryType(b: unknown): number;
    DecodeBufferToMesh(b: unknown, mesh: unknown): { ok(): boolean; error_msg(): string };
    GetAttributeByUniqueId(mesh: unknown, id: number): { ptr: number; num_components(): number };
    GetTrianglesUInt32Array(mesh: unknown, bytes: number, ptr: number): boolean;
    GetAttributeDataArrayForAllPoints(mesh: unknown, attribute: unknown, type: number, bytes: number, ptr: number): boolean;
  };
  DecoderBuffer: new () => { Init(bytes: Int8Array, size: number): void };
  Mesh: new () => { num_points(): number; num_faces(): number; ptr: number };
  TRIANGULAR_MESH: number;
  DT_FLOAT32: number;
  HEAPF32: Float32Array;
  HEAPU32: Uint32Array;
  _malloc(bytes: number): number;
  _free(ptr: number): void;
  destroy(o: unknown): void;
}

export function dracoUnpack(draco: DracoModule): NonNullable<Unpack["draco"]> {
  return (bytes, ids, vertices, indices) => {
    const buffer = new draco.DecoderBuffer();
    const decoder = new draco.Decoder();
    const mesh = new draco.Mesh();
    let ptr = 0;
    try {
      buffer.Init(new Int8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength), bytes.byteLength);
      if (decoder.GetEncodedGeometryType(buffer) !== draco.TRIANGULAR_MESH) throw new Error("no triangle mesh");
      const status = decoder.DecodeBufferToMesh(buffer, mesh);
      if (!status.ok() || !mesh.ptr) throw new Error(status.error_msg());
      const points = mesh.num_points();
      const corners = mesh.num_faces() * 3;
      if (points !== vertices || corners !== indices) throw new Error("other counts than the file says");
      ptr = draco._malloc(Math.max(corners, points * 4) * 4);
      if (!ptr) throw new Error("out of memory");
      decoder.GetTrianglesUInt32Array(mesh, corners * 4, ptr);
      const index = new Uint32Array(corners);
      index.set(draco.HEAPU32.subarray(ptr >> 2, (ptr >> 2) + corners));
      const attributes: UnpackedMesh["attributes"] = {};
      for (const [name, id] of Object.entries(ids)) {
        const a = decoder.GetAttributeByUniqueId(mesh, id);
        const size = a.ptr ? a.num_components() : 0;
        if (size < 2 || size > 4) throw new Error(`no ${name}`);
        // quantized and normalized integers come out as the floats they stand for
        if (!decoder.GetAttributeDataArrayForAllPoints(mesh, a, draco.DT_FLOAT32, points * size * 4, ptr)) throw new Error(`no ${name}`);
        const array = new Float32Array(points * size);
        array.set(draco.HEAPF32.subarray(ptr >> 2, (ptr >> 2) + points * size));
        attributes[name] = { array, size };
      }
      if (attributes.POSITION?.size !== 3) throw new Error("no positions");
      return { vertices: points, index, attributes };
    } finally {
      if (ptr) draco._free(ptr);
      draco.destroy(mesh);
      draco.destroy(decoder);
      draco.destroy(buffer);
    }
  };
}
