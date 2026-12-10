// Small glTF files made in code (#633) for the tests and the test models: boxes as named nodes, a material each, an
// optional picture. Not part of any bundle.

export interface FixtureBox {
  /** The node's (and its mesh's) name. */
  name: string;
  /** Its box: [x0, y0, z0, x1, y1, z1] in the file's units. */
  box: [number, number, number, number, number, number];
  /** Its colour (linear rgb 0..1) and material name. */
  color?: [number, number, number];
  material?: string;
  /** Where the node's origin is in the file (its box is drawn about it); with `parent`, it is under that node. */
  at?: [number, number, number];
  parent?: string;
  emissive?: [number, number, number];
  textured?: boolean;
}

export interface FixtureOptions {
  /** Embedded as data: URIs (a .gltf) instead of a GLB. */
  gltf?: boolean;
  /** A PNG for the textured boxes' material. */
  png?: Uint8Array;
  /** Extra top-level fields (extensionsUsed, extensionsRequired …) or changes to buffers and images. */
  extra?: Record<string, unknown>;
  /** Called with the document before it is written, to break it on purpose. */
  edit?: (doc: Record<string, unknown>) => void;
}

const b64 = (bytes: Uint8Array): string => {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s);
};

/** One box as 24 vertices (4 a face, flat normals, uvs) and 36 indices. */
function boxMesh(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): { pos: number[]; nrm: number[]; uv: number[]; idx: number[] } {
  const faces: [number[], number[][]][] = [
    [[1, 0, 0], [[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]]],
    [[-1, 0, 0], [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]]],
    [[0, 1, 0], [[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]]],
    [[0, -1, 0], [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]]],
    [[0, 0, 1], [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]]],
    [[0, 0, -1], [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]]],
  ];
  const pos: number[] = [];
  const nrm: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  faces.forEach(([n, corners], f) => {
    for (const c of corners) {
      pos.push(...c);
      nrm.push(...n);
    }
    uv.push(0, 1, 1, 1, 1, 0, 0, 0);
    const o = f * 4;
    idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
  });
  return { pos, nrm, uv, idx };
}

/** A model of boxes as a GLB (or a .gltf with data: URIs). */
export function fixtureModel(boxes: FixtureBox[], opts: FixtureOptions = {}): ArrayBuffer {
  const chunks: Uint8Array[] = [];
  let offset = 0;
  const views: Record<string, unknown>[] = [];
  const accessors: Record<string, unknown>[] = [];
  const add = (bytes: Uint8Array, target?: number): number => {
    const pad = (4 - (offset % 4)) % 4;
    if (pad) {
      chunks.push(new Uint8Array(pad));
      offset += pad;
    }
    chunks.push(bytes);
    views.push({ buffer: 0, byteOffset: offset, byteLength: bytes.length, ...(target ? { target } : {}) });
    offset += bytes.length;
    return views.length - 1;
  };
  const materials: Record<string, unknown>[] = [];
  const matIndex = new Map<string, number>();
  const meshes: Record<string, unknown>[] = [];
  const nodes: Record<string, unknown>[] = [];
  const children = new Map<string, number[]>();
  let image = -1;
  if (opts.png && boxes.some((b) => b.textured)) image = add(opts.png);
  // where each node's origin is in the file (a child's translation is from its parent's origin)
  const origin = new Map<string, [number, number, number]>();
  for (const b of boxes) {
    const world = b.at ?? [0, 0, 0];
    const up = (b.parent && origin.get(b.parent)) || [0, 0, 0];
    origin.set(b.name, world);
    const at: [number, number, number] = [world[0] - up[0], world[1] - up[1], world[2] - up[2]];
    const [x0, y0, z0, x1, y1, z1] = b.box;
    const m = boxMesh(x0 - world[0], y0 - world[1], z0 - world[2], x1 - world[0], y1 - world[1], z1 - world[2]);
    const pos = new Float32Array(m.pos);
    const min = [0, 1, 2].map((k) => Math.min(...m.pos.filter((_, i) => i % 3 === k)));
    const max = [0, 1, 2].map((k) => Math.max(...m.pos.filter((_, i) => i % 3 === k)));
    const pv = add(new Uint8Array(pos.buffer), 34962);
    accessors.push({ bufferView: pv, componentType: 5126, count: 24, type: "VEC3", min, max });
    const pa = accessors.length - 1;
    accessors.push({ bufferView: add(new Uint8Array(new Float32Array(m.nrm).buffer), 34962), componentType: 5126, count: 24, type: "VEC3" });
    const na = accessors.length - 1;
    accessors.push({ bufferView: add(new Uint8Array(new Float32Array(m.uv).buffer), 34962), componentType: 5126, count: 24, type: "VEC2" });
    const ua = accessors.length - 1;
    accessors.push({ bufferView: add(new Uint8Array(new Uint16Array(m.idx).buffer), 34963), componentType: 5123, count: 36, type: "SCALAR" });
    const ia = accessors.length - 1;
    const mname = b.material ?? `${b.name} material`;
    let mi = matIndex.get(mname);
    if (mi === undefined) {
      const c = b.color ?? [0.8, 0.8, 0.8];
      materials.push({
        name: mname,
        pbrMetallicRoughness: { baseColorFactor: [...c, 1], metallicFactor: 0, roughnessFactor: 0.8, ...(b.textured && image >= 0 ? { baseColorTexture: { index: 0 } } : {}) },
        ...(b.emissive ? { emissiveFactor: b.emissive } : {}),
      });
      mi = materials.length - 1;
      matIndex.set(mname, mi);
    }
    meshes.push({ name: b.name, primitives: [{ attributes: { POSITION: pa, NORMAL: na, TEXCOORD_0: ua }, indices: ia, material: mi }] });
    nodes.push({ name: b.name, mesh: meshes.length - 1, ...(b.at || b.parent ? { translation: at } : {}) });
    if (b.parent) children.set(b.parent, [...(children.get(b.parent) ?? []), nodes.length - 1]);
  }
  const names = nodes.map((n) => n.name as string);
  for (const [parent, list] of children) {
    const p = names.indexOf(parent);
    if (p >= 0) nodes[p].children = list;
  }
  const childSet = new Set([...children.values()].flat());
  const roots = nodes.map((_, i) => i).filter((i) => !childSet.has(i));
  const bin = new Uint8Array(offset + ((4 - (offset % 4)) % 4));
  let o = 0;
  for (const c of chunks) {
    bin.set(c, o);
    o += c.length;
  }
  const doc: Record<string, unknown> = {
    asset: { version: "2.0", generator: "home-3d fixture" },
    scene: 0,
    scenes: [{ nodes: roots }],
    nodes,
    meshes,
    materials,
    accessors,
    bufferViews: views,
    buffers: [opts.gltf ? { byteLength: bin.length, uri: `data:application/octet-stream;base64,${b64(bin)}` } : { byteLength: bin.length }],
    ...(image >= 0 ? { images: [{ bufferView: image, mimeType: "image/png" }], textures: [{ source: 0 }] } : {}),
    ...opts.extra,
  };
  if (opts.gltf && image >= 0) {
    // a .gltf has its picture as a data URI too
    (doc.images as Record<string, unknown>[])[0] = { uri: `data:image/png;base64,${b64(opts.png!)}` };
  }
  opts.edit?.(doc);
  const json = new TextEncoder().encode(JSON.stringify(doc));
  if (opts.gltf) return json.buffer.slice(json.byteOffset, json.byteOffset + json.byteLength) as ArrayBuffer;
  const jlen = json.length + ((4 - (json.length % 4)) % 4);
  const total = 12 + 8 + jlen + 8 + bin.length;
  const out = new Uint8Array(total);
  const dv = new DataView(out.buffer);
  dv.setUint32(0, 0x46546c67, true);
  dv.setUint32(4, 2, true);
  dv.setUint32(8, total, true);
  dv.setUint32(12, jlen, true);
  dv.setUint32(16, 0x4e4f534a, true);
  out.fill(0x20, 20, 20 + jlen);
  out.set(json, 20);
  dv.setUint32(20 + jlen, bin.length, true);
  dv.setUint32(24 + jlen, 0x004e4942, true);
  out.set(bin, 28 + jlen);
  return out.buffer;
}
