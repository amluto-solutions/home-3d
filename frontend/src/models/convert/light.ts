// The light version of an own 3D model (#651): what a wall tablet draws at the Tablet quality instead of a box. About
// 3,000 triangles without pictures: every surface keeps its average colour in its vertices (surface-colour.ts), and the
// whole model becomes one mesh a kind of material, so it takes a handful of draw calls. The nodes, meshes and materials
// the item's live parts name (`keep`) stay apart under their names, so a door still opens. Leaves and grilles cut out by
// their picture keep a small one. Pure logic; the simplifier is handed in.

import { IDENTITY, mul, type ModelMaterial, type ModelMesh, type ModelNode, type ModelPrimitive, type ParsedModel } from "../gltf.ts";
import { meanAlpha, NO_PICTURES, surfaceAlpha, surfaceColours, type Pixels } from "../surface-colour.ts";
import { compact, pick, weld } from "./weld.ts";
import { creased, LIGHT_PASSES, reduce, type MeshoptSimplifier, type Piece } from "./reduce.ts";

export const LIGHT_TRIANGLES = 3000;
/** Colours at one place further apart than this (0..1 as the eye sees them) stay two surfaces with an edge between. */
const COLOUR_STEP = 0.2;

const DEFAULT: ModelMaterial = { name: "", color: [0.8, 0.8, 0.8, 1], map: null, emissive: [0, 0, 0], emissiveMap: null, metal: 0, rough: 1, alpha: "opaque", cutoff: 0.5, double: false, unlit: false, clear: 0, uvTransform: null };

/** The surfaces that become one mesh: drawn alike, under the same live part. */
interface Group {
  owner: number;
  material: ModelMaterial;
  position: number[][];
  colour: Float32Array[];
  uv: Float32Array[];
  index: number[][];
  vertices: number;
}

export interface LightModel {
  model: Omit<ParsedModel, "triangles" | "box" | "light">;
  triangles: number;
}

/**
 * The light version of `model`, drawn where the model is: `pixels` are its pictures made small (null: not read), `keep`
 * the names its live parts use.
 */
export function lightModel(lib: MeshoptSimplifier, model: ParsedModel, pixels: readonly (Pixels | null)[], keep: ReadonlySet<string>, target = LIGHT_TRIANGLES): LightModel {
  const groups = new Map<string, Group>();
  const picture = (t: number | null): Pixels | null => (t === null ? null : (pixels[model.textures[t]?.image] ?? null));
  const repeats = (t: number | null): boolean => (t === null ? true : (model.textures[t]?.repeat ?? true));
  /** What each material becomes: its colour goes into the vertices, the rest is rounded so that alike ones merge. */
  const looks = [...model.materials, DEFAULT].map((m): ModelMaterial => {
    const cut = m.alpha === "mask" && m.map !== null;
    const alpha = surfaceAlpha(m, m.alpha === "blend" ? meanAlpha(picture(m.map)) : 1);
    const glass = alpha < 0.98;
    return {
      ...DEFAULT,
      name: keep.has(m.name) ? m.name : "",
      color: cut ? [m.color[0], m.color[1], m.color[2], 1] : [1, 1, 1, glass ? Math.round(alpha * 10) / 10 : 1],
      map: cut ? m.map : null,
      alpha: cut ? "mask" : glass ? "blend" : "opaque",
      cutoff: cut ? m.cutoff : 0.5,
      emissive: m.emissiveMap === null ? m.emissive : [0, 0, 0],
      metal: m.metal > 0.5 ? 1 : 0,
      rough: m.rough < 0.5 ? 0.35 : 0.85,
      double: m.double,
      unlit: m.unlit,
    };
  });
  // the first node of a name is the one that moves (layer.ts), every node showing a mesh of a kept name glows
  const kept = new Set(model.nodes.map((n, i) => (keep.has(n.name) || (n.mesh !== null && keep.has(model.meshes[n.mesh].name)) ? i : -1)).filter((i) => i >= 0));
  const parent = new Map<number, number>();
  const colours = new Map<ModelPrimitive, Float32Array>();
  const walk = (i: number, world: readonly number[], owner: number, depth: number): void => {
    if (depth > 64) return;
    const node = model.nodes[i];
    const at = mul(world, node.matrix);
    if (kept.has(i)) {
      if (!parent.has(i)) parent.set(i, owner);
      owner = i;
    }
    if (node.mesh !== null)
      for (const p of model.meshes[node.mesh].primitives) {
        const which = p.material >= 0 && p.material < model.materials.length ? p.material : model.materials.length;
        const look = looks[which];
        const { map, emissiveMap } = model.materials[which] ?? DEFAULT;
        const key = `${owner}|${JSON.stringify(look)}`;
        let g = groups.get(key);
        if (!g) groups.set(key, (g = { owner, material: look, position: [], colour: [], uv: [], index: [], vertices: 0 }));
        let colour = colours.get(p);
        if (!colour) {
          const pics = look.map !== null ? NO_PICTURES : { map: picture(map), mapRepeats: repeats(map), emissive: picture(emissiveMap), emissiveRepeats: repeats(emissiveMap) };
          colours.set(p, (colour = surfaceColours(p, look.map !== null ? { ...look, color: [1, 1, 1, 1] } : model.materials[which], pics, false)));
        }
        const n = p.position.length / 3;
        const pos = new Array<number>(n * 3);
        for (let v = 0; v < n; v++) {
          const [x, y, z] = [p.position[v * 3], p.position[v * 3 + 1], p.position[v * 3 + 2]];
          for (let k = 0; k < 3; k++) pos[v * 3 + k] = at[k] * x + at[4 + k] * y + at[8 + k] * z + at[12 + k];
        }
        // a mirrored node turns its triangles inside out
        const det = at[0] * (at[5] * at[10] - at[6] * at[9]) - at[4] * (at[1] * at[10] - at[2] * at[9]) + at[8] * (at[1] * at[6] - at[2] * at[5]);
        const corners = p.index ?? Uint32Array.from({ length: n }, (_, c) => c);
        const index = new Array<number>(corners.length - (corners.length % 3));
        for (let t = 0; t + 2 < corners.length; t += 3) {
          const [a, b, c] = [corners[t], corners[t + 1], corners[t + 2]];
          index[t] = a + g.vertices;
          index[t + 1] = (det < 0 ? c : b) + g.vertices;
          index[t + 2] = (det < 0 ? b : c) + g.vertices;
        }
        g.position.push(pos);
        g.colour.push(colour);
        g.uv.push(p.uv ?? new Float32Array(n * 2));
        g.index.push(index);
        g.vertices += n;
      }
    for (const c of node.children) walk(c, at, owner, depth + 1);
  };
  for (const r of model.roots) walk(r, IDENTITY, -1, 0);

  const list = [...groups.values()].filter((g) => g.index.some((x) => x.length));
  const made = list.map((g) => welded(g));
  const box = model.box;
  const size = Math.hypot(box[3] - box[0], box[4] - box[1], box[5] - box[2]) || 1;
  const pieces = made.map((m, i): Piece => ({ index: m.index, position: m.position, attributes: m.uv ?? m.colour, weights: m.uv ? [0.1, 0.1] : [0.06, 0.06, 0.06], scale: 1, uses: 1, keep: list[i].owner >= 0 || !!list[i].material.name }));
  const reduced = reduce(lib, pieces, target, size, LIGHT_PASSES, true);

  const materials: ModelMaterial[] = [];
  const meshes: ModelMesh[] = [];
  // the kept nodes first, in the file's order (a name used twice finds the same one), then the rest as one node
  const order = [...kept].filter((i) => parent.has(i)).sort((a, b) => a - b);
  const nodes: ModelNode[] = [...order, -1].map((i) => ({ name: i < 0 ? "" : model.nodes[i].name, matrix: [...IDENTITY], mesh: null, children: [] }));
  const roots: number[] = [];
  order.forEach((i, n) => {
    const up = parent.get(i)!;
    if (up < 0) roots.push(n);
    else nodes[order.indexOf(up)].children.push(n);
  });
  roots.push(nodes.length - 1);
  let triangles = 0;
  reduced.forEach((r, i) => {
    if (!r.index.length) return;
    const g = list[i];
    const m = made[i];
    const position = pick(m.position, 3, r.from);
    const c = creased(position, r.index, weld(position.length / 3, [{ array: position, size: 3 }]));
    const corner = { position: pick(position, 3, c.from), colour: pick(pick(m.colour, 3, r.from), 3, c.from), uv: m.uv ? pick(pick(m.uv, 2, r.from), 2, c.from) : null };
    const streams = [{ array: corner.position, size: 3 }, { array: c.normal, size: 3 }, corner.uv ? { array: corner.uv, size: 2 } : { array: corner.colour, size: 3 }];
    const out = compact(weld(c.from.length, streams), c.from.length);
    triangles += out.index.length / 3;
    materials.push(g.material);
    const prim: ModelPrimitive = {
      position: pick(corner.position, 3, out.from),
      normal: pick(c.normal, 3, out.from),
      uv: corner.uv ? pick(corner.uv, 2, out.from) : null,
      color: corner.uv ? null : pick(corner.colour, 3, out.from),
      colorSize: 3,
      index: out.index,
      material: materials.length - 1,
    };
    const node = nodes[g.owner < 0 ? nodes.length - 1 : order.indexOf(g.owner)];
    if (node.mesh === null) {
      const was = g.owner < 0 ? null : model.nodes[g.owner].mesh;
      meshes.push({ name: was === null ? "" : model.meshes[was].name, primitives: [] });
      node.mesh = meshes.length - 1;
    }
    meshes[node.mesh].primitives.push(prim);
  });
  return { model: { nodes, roots, meshes, materials, textures: model.textures, images: model.images }, triangles };
}

/** A group's surfaces as one mesh whose faces share their vertices, except along an edge between two colours. */
function welded(g: Group): { index: Uint32Array; position: Float32Array; colour: Float32Array; uv: Float32Array | null } {
  const n = g.vertices;
  const position = new Float32Array(n * 3);
  const colour = new Float32Array(n * 3);
  const uv = g.material.map !== null ? new Float32Array(n * 2) : null;
  let at = 0;
  g.position.forEach((p, i) => {
    position.set(p, at * 3);
    colour.set(g.colour[i], at * 3);
    uv?.set(g.uv[i], at * 2);
    at += p.length / 3;
  });
  const corners = new Uint32Array(g.index.reduce((s, x) => s + x.length, 0));
  at = 0;
  for (const x of g.index) {
    corners.set(x, at);
    at += x.length;
  }
  if (uv) {
    const same = weld(n, [{ array: position, size: 3 }, { array: uv, size: 2 }]);
    const c = compact(corners.map((v) => same[v]), n);
    return { index: c.index, position: pick(position, 3, c.from), colour: pick(colour, 3, c.from), uv: pick(uv, 2, c.from) };
  }
  const place = weld(n, [{ array: position, size: 3 }]);
  // at each place: the colours that meet there, near ones averaged
  const first = new Int32Array(n).fill(-1);
  const next: number[] = [];
  const sum: number[] = [];
  const count: number[] = [];
  const where: number[] = [];
  const index = new Uint32Array(corners.length);
  const seen = Math.sqrt;
  for (let t = 0; t < corners.length; t += 3) {
    // a triangle's own colour: the mean of its corners
    const c = [0, 1, 2].map((k) => (colour[corners[t] * 3 + k] + colour[corners[t + 1] * 3 + k] + colour[corners[t + 2] * 3 + k]) / 3);
    for (let i = t; i < t + 3; i++) {
      const p = place[corners[i]];
      let v = first[p];
      while (v >= 0 && Math.max(...[0, 1, 2].map((k) => Math.abs(seen(sum[v * 3 + k] / count[v]) - seen(c[k])))) > COLOUR_STEP) v = next[v];
      if (v < 0) {
        v = next.length;
        next.push(first[p]);
        first[p] = v;
        sum.push(0, 0, 0);
        count.push(0);
        where.push(p);
      }
      for (let k = 0; k < 3; k++) sum[v * 3 + k] += c[k];
      count[v]++;
      index[i] = v;
    }
  }
  const from = Uint32Array.from(where);
  return { index, position: pick(position, 3, from), colour: Float32Array.from(sum, (s, i) => s / count[(i / 3) | 0]), uv: null };
}
