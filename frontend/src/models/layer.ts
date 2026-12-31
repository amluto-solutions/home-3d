// Own 3D models in the 3D view (#633), in the models bundle (home-3d-models.js): loaded by the 3D bundle only when a
// plan has an item drawn from an own model, or by the item editor for such an item; three.js and the view's helpers are
// lent by the 3D bundle (lend), so this bundle carries no copy of them. A model file is read once per page; its meshes
// become geometry shared by every copy placed. In the neon look and the homely styles a model is drawn like the other
// items, in the floor's own materials (so it takes the look and fades with its floor) with outlines where its faces
// meet at an angle (edges.ts), or in the colours of its file when the item asks for them (#652, fileColours); in the realistic look it keeps its own materials and pictures, lit by the sun and the
// sky. Its links move with their entities like live parts (#466): a node turns open, slides or spins, a mesh glows in
// the linked light's colour. The Tablet quality draws a model's light version (#651, convert/light.ts). While a model
// loads, when it fails, and at the Tablet quality without a light version the item's own parts stand in (a box of its
// size). Nothing per frame unless a link moves.

import type {
  Scene,
  Vector3,
  BufferAttribute,
  BufferGeometry,
  Color,
  Group,
  LineSegments,
  Material,
  Mesh,
  MeshBasicMaterial,
  MeshPhongMaterial,
  Object3D,
  Texture,
} from "three";
import type * as Three from "three";
import type { Floor, Furniture } from "../model.ts";
import type { PackItem, PackPart } from "../packs.ts";
import { fitMatrix, mul4 } from "../model-fit.ts";
import { liveKey, type GlowTint, type PartBind } from "../live-parts.ts";
import type { ParsedModel } from "./gltf.ts";
import { readModel, type ReadModel } from "./read.ts";
import { edgeLines } from "./edges.ts";
import { pixelsOf } from "./pictures.ts";
import { meanAlpha, surfaceAlpha, surfaceColours, type Pixels } from "./surface-colour.ts";
import { WALL_TINT } from "../viewer/palette.ts";
import { NEON_OWN } from "../look-surface.ts";

/** The three.js classes and constants the models need, lent by the 3D bundle (its `modelLib`). */
export type ModelLib = Pick<
  typeof Three,
  | "BufferAttribute"
  | "BufferGeometry"
  | "ClampToEdgeWrapping"
  | "Color"
  | "DoubleSide"
  | "Float32BufferAttribute"
  | "FrontSide"
  | "Group"
  | "LineSegments"
  | "Mesh"
  | "MeshBasicMaterial"
  | "MeshPhongMaterial"
  | "Object3D"
  | "RepeatWrapping"
  | "SRGBColorSpace"
  | "Texture"
  | "Box3"
  | "DirectionalLight"
  | "HemisphereLight"
  | "Scene"
  | "Vector3"
>;

/** A floor of the view as the models see it (live-view.ts LiveFloor). */
export interface LiveFloor {
  floor: Floor;
  group: Group;
  materials: { wall: Material; lines: Material };
}

/** A live part's tie, as live-view.ts poses it (furniture.ts LiveModel). */
export interface LiveModel {
  pivot: [number, number, number];
  bind: PartBind;
  depth: number;
  width: number;
  height: number;
  travel: number;
  lit: boolean;
  rest: number;
  mirrored: boolean;
}

/** What the 3D bundle lends besides three.js: its pack registry, colours, the stand-in box and the live parts' poses. */
export interface ModelHost {
  packItem(type: string): PackItem | undefined | null;
  mountBase(floor: Floor, f: Furniture): number;
  packsVersion(): number | string;
  modelColours(): { side: number; top: number; edge: number };
  pose(p: { mesh: Mesh; mat: null; model: LiveModel; value: number }, now: number): void;
  glowColour(out: Color, rest: number, on: number, tint: GlowTint | null): void;
  /** The item editor's offscreen renderer and materials, and its fitted drawing (preview.ts). */
  /** preview.ts: draws what `more` adds, fitted, as a PNG data URL; the picture frees the materials it hands in. */
  scenePicture(size: number, dir: Vector3, light: boolean, zoom: number, more: (scene: Scene, wall: Material, lines: Material) => void): string;
  /** Home Assistant's signed-in fetch, once the view or the item editor has handed it in. */
  source(): ModelSource | null;
}

/** geo.ts ALWAYS: a part that never folds away (the neon look's fold attribute). */
const ALWAYS = -1;

let L: ModelLib;
let H: ModelHost;

/**
 * An object (an own model's copy) seen from `yaw` and `pitch` into a square PNG data URL like the item editor's
 * picture: in the neon look's materials (`light`: the day look's) or, with `lit`, in its own materials under a sky
 * and a sun. `build` makes the object with the materials it is handed; the caller frees what it made.
 */
export function drawPicture(build: (wall: Material, lines: Material) => Object3D, size: number, yaw: number, pitch: number, light: boolean, zoom: number, lit: boolean): string {
  const a = (yaw * Math.PI) / 180;
  const b = (Math.max(-80, Math.min(80, pitch)) * Math.PI) / 180;
  const dir = new L.Vector3(Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b));
  return H.scenePicture(size, dir, light, zoom, (scene, wall, lines) => {
    const root = build(wall, lines);
    scene.add(root);
    if (lit) {
      const sun = new L.DirectionalLight(0xffffff, 2.2);
      sun.position.set(-3, 6, 4);
      scene.add(new L.HemisphereLight(0xdde8f4, 0x5a5048, 1.4), sun);
    }
    root.updateMatrixWorld(true);
  });
}

/**
 * The editor picture's material for the file's colours (#652): its own neon and day looks have no marked colours
 * (theme.ts reads the mark), so it is taken off here and the colours toned as the view's neon look does.
 */
export function pictureMaterial(light: boolean): Material {
  const m = new L.MeshBasicMaterial({ vertexColors: true });
  const tone = light ? "c" : `c * ${(NEON_OWN.gain * 1.3).toFixed(3)} + vec3(${NEON_OWN.base.map((v) => v.toFixed(3)).join(", ")})`;
  m.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace("#include <color_fragment>", `vec3 c = vColor.rgb - ${WALL_TINT.toFixed(1)};\n  diffuseColor.rgb = ${tone};`);
  };
  m.customProgramCacheKey = () => `fp3d-own-picture-${light}`;
  return m;
}

/** Takes three.js and the view's helpers from the 3D bundle (each load of it lends the same). */
export function lend(lib: ModelLib, host: ModelHost): void {
  L = lib;
  H = host;
}

/** The element with Home Assistant (the view or the item editor): `hass.fetchWithAuth` is its signed-in fetch. */
export type ModelSource = { hass: { fetchWithAuth: (path: string) => Promise<Response> } };

/** A stored model file's bytes (custom_components/home_3d/models.py serves them to signed-in users). */
async function fetchFile(file: string): Promise<ArrayBuffer> {
  const source = H.source();
  if (!source) throw new Error("no model source");
  if (!/^[0-9a-f]{32}\.(glb|gltf)$/.test(file)) throw new Error(`not a model file: ${file}`);
  const res = await source.hass.fetchWithAuth(`/api/home_3d/models/${file}`);
  if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
  return res.arrayBuffer();
}

/** One drawn piece of a model's mesh: its geometry in the neon look and in its own colours, its outline. */
interface Piece {
  neon: BufferGeometry;
  own: BufferGeometry;
  edges: BufferGeometry | null;
  material: number;
  /** In the file's colours (#652), made when a copy first asks for them; `alpha` under 1 is see-through. */
  file?: { geometry: BufferGeometry; alpha: number };
}

/** A model read once per page: its pieces (shared by every copy), its own materials, the colours they were made in. */
export interface ModelTemplate {
  read: ReadModel;
  pieces: Piece[][];
  textures: (Texture | null)[];
  ownMaterials: Material[] | null;
  /** The palette the neon colours were made in. */
  colours: string;
  /** The pictures made small, read for the file's colours (#652). */
  pixels?: (Pixels | null)[];
}

const templates = new Map<string, Promise<ModelTemplate>>();
const ready = new Map<string, ModelTemplate | Error>();
/** When a model failed to load: it is tried again a minute later (the next sync after that), not in a loop. */
const failedAt = new Map<string, number>();
const RETRY_MS = 60_000;

/**
 * A model's template, read once; the same promise afterwards. A failure stays known for a minute, then the next call
 * tries again. `started`: called when this call started a new load and it has settled (the view draws again).
 */
export function modelTemplate(file: string, data?: ArrayBuffer, started?: () => void): Promise<ModelTemplate> {
  let t = templates.get(file);
  const failed = failedAt.get(file);
  if (t && failed !== undefined && Date.now() - failed > RETRY_MS && !data) t = undefined;
  if (!t) {
    failedAt.delete(file);
    t = (async () => {
      const buf = data ?? (await fetchFile(file));
      const read = await readModel(buf);
      return makeTemplate(read);
    })();
    t.then(
      (tpl) => {
        ready.set(file, tpl);
        started?.();
      },
      (err: unknown) => {
        ready.set(file, err instanceof Error ? err : new Error(String(err)));
        failedAt.set(file, Date.now());
        started?.();
      },
    );
    templates.set(file, t);
  }
  return t;
}

/** A template ready now (null while it loads, an Error when it failed). */
export function readyTemplate(file: string): ModelTemplate | Error | null {
  return ready.get(file) ?? null;
}

function makeTemplate(read: ReadModel): ModelTemplate {
  const pieces = read.model.meshes.map((mesh, mi) =>
    mesh.primitives.map((p, pi): Piece => {
      const own = new L.BufferGeometry();
      const position = new L.BufferAttribute(p.position, 3);
      own.setAttribute("position", position);
      if (p.index) own.setIndex(new L.BufferAttribute(p.index, 1));
      if (p.normal) own.setAttribute("normal", new L.BufferAttribute(p.normal, 3));
      else own.computeVertexNormals();
      if (p.uv) own.setAttribute("uv", new L.BufferAttribute(p.uv, 2));
      if (p.color) own.setAttribute("color", new L.BufferAttribute(p.color, p.colorSize));
      const neon = new L.BufferGeometry();
      neon.setAttribute("position", position);
      neon.setAttribute("normal", own.getAttribute("normal"));
      if (own.index) neon.setIndex(own.index);
      const n = p.position.length / 3;
      neon.setAttribute("color", new L.Float32BufferAttribute(new Float32Array(n * 3), 3));
      neon.setAttribute("fold", new L.Float32BufferAttribute(new Float32Array(n).fill(ALWAYS), 1));
      const seg = read.edges[mi]?.[pi];
      let edges: BufferGeometry | null = null;
      if (seg?.length) {
        edges = new L.BufferGeometry();
        edges.setAttribute("position", new L.BufferAttribute(seg, 3));
        edges.setAttribute("color", new L.Float32BufferAttribute(new Float32Array(seg.length), 3));
        edges.setAttribute("fold", new L.Float32BufferAttribute(new Float32Array(seg.length / 3).fill(ALWAYS), 1));
      }
      for (const g of [own, neon, edges]) g?.computeBoundingSphere();
      return { neon, own, edges, material: p.material };
    }),
  );
  const textures = read.pictures.map((pic) => {
    if (!pic) return null;
    const t = new L.Texture(pic as unknown as HTMLImageElement);
    // glTF pictures start at the top left
    t.flipY = false;
    t.needsUpdate = true;
    return t;
  });
  return { read, pieces, textures, ownMaterials: null, colours: "" };
}

/** Paints the neon pieces in the palette's item colours: tops a little lighter, the sides shaded towards the light. */
function paintNeon(tpl: ModelTemplate): void {
  const c = H.modelColours();
  const key = `${c.side}|${c.top}|${c.edge}`;
  if (tpl.colours === key) return;
  tpl.colours = key;
  const side = new L.Color(c.side);
  const top = new L.Color(c.top);
  const edge = new L.Color(c.edge);
  for (const list of tpl.pieces)
    for (const p of list) {
      const nrm = p.neon.getAttribute("normal");
      const col = p.neon.getAttribute("color") as BufferAttribute;
      for (let i = 0; i < col.count; i++) {
        const ny = nrm ? nrm.getY(i) : 0;
        const lit = nrm ? 0.86 + 0.14 * (-0.55 * nrm.getX(i) + 0.83 * nrm.getZ(i)) : 1;
        const from = ny > 0.7 ? top : side;
        col.setXYZ(i, from.r * lit, from.g * lit, from.b * lit);
      }
      col.needsUpdate = true;
      if (p.edges) {
        const ec = p.edges.getAttribute("color") as BufferAttribute;
        for (let i = 0; i < ec.count; i++) ec.setXYZ(i, edge.r, edge.g, edge.b);
        ec.needsUpdate = true;
      }
    }
}

/** Less than this opaque is drawn as glass. */
const GLASS = 0.98;

/**
 * A piece in the file's colours (#652), made once and shared by every copy in every look: a colour a vertex, its pictures
 * averaged into it, shaded by the way it faces like the other items. The colours carry the wall colours' mark
 * (palette.ts WALL_TINT), so the looks' shader tones them (theme.ts) and nothing is painted again when the look changes
 * or blends (the zoom style). Glass keeps plain colours: it is drawn with a see-through material of the copy's own.
 */
function filePiece(tpl: ModelTemplate, mesh: number, prim: number): NonNullable<Piece["file"]> {
  const piece = tpl.pieces[mesh][prim];
  if (piece.file) return piece.file;
  const model = tpl.read.model;
  const p = model.meshes[mesh].primitives[prim];
  const m = model.materials[p.material];
  const pixels = (tpl.pixels ??= tpl.read.pictures.map((pic) => (pic ? pixelsOf(pic) : null)));
  const picture = (t: number | null | undefined) => (t == null ? null : (pixels[model.textures[t]?.image] ?? null));
  const repeats = (t: number | null | undefined) => (t == null ? true : (model.textures[t]?.repeat ?? true));
  const map = picture(m?.map);
  const alpha = surfaceAlpha(m, m?.alpha === "blend" ? meanAlpha(map) : 1);
  const glass = alpha < GLASS;
  const c = surfaceColours(p, m, { map, mapRepeats: repeats(m?.map), emissive: picture(m?.emissiveMap), emissiveRepeats: repeats(m?.emissiveMap) });
  const normal = piece.neon.getAttribute("normal");
  for (let i = 0; i < c.length / 3; i++) {
    const lit = m?.unlit || !normal || normal.getY(i) > 0.7 ? 1 : 0.8 + 0.14 * (-0.55 * normal.getX(i) + 0.83 * normal.getZ(i)) + 0.08 * normal.getY(i);
    for (let k = 0; k < 3; k++) c[i * 3 + k] = c[i * 3 + k] * lit + (glass ? 0 : WALL_TINT);
  }
  const geometry = new L.BufferGeometry();
  for (const name of ["position", "normal", "fold"]) if (piece.neon.getAttribute(name)) geometry.setAttribute(name, piece.neon.getAttribute(name));
  if (piece.neon.index) geometry.setIndex(piece.neon.index);
  geometry.setAttribute("color", new L.BufferAttribute(c, 3));
  geometry.computeBoundingSphere();
  return (piece.file = { geometry, alpha });
}

/** The glass of a copy in the file's colours: see-through, fading with its floor like the surfaces beside it. */
function glassMaterial(alpha: number): Material {
  return new L.MeshBasicMaterial({ vertexColors: true, color: 0xb4b4b4, transparent: true, opacity: alpha, depthWrite: false, side: L.DoubleSide, forceSinglePass: true });
}

/** The model's own materials (realistic look), made once per template. */
function ownMaterials(tpl: ModelTemplate): Material[] {
  if (tpl.ownMaterials) return tpl.ownMaterials;
  const tex = (i: number | null, srgb: boolean): Texture | null => {
    if (i === null) return null;
    const def = tpl.read.model.textures[i];
    const t = def ? tpl.textures[def.image] : null;
    if (!t) return null;
    if (srgb) t.colorSpace = L.SRGBColorSpace;
    t.wrapS = t.wrapT = def.repeat ? L.RepeatWrapping : L.ClampToEdgeWrapping;
    return t;
  };
  const coloured = new Set<number>();
  for (const mesh of tpl.read.model.meshes) for (const p of mesh.primitives) if (p.color) coloured.add(p.material);
  const make = (m: ParsedModel["materials"][number] | undefined, i: number): Material => {
    const color = new L.Color().setRGB(m?.color[0] ?? 0.8, m?.color[1] ?? 0.8, m?.color[2] ?? 0.8);
    const alpha = m?.color[3] ?? 1;
    const common = {
      color,
      map: tex(m?.map ?? null, true),
      transparent: m?.alpha === "blend" && alpha < 1,
      opacity: m?.alpha === "blend" ? alpha : 1,
      alphaTest: m?.alpha === "mask" ? m.cutoff : 0,
      side: m?.double ? L.DoubleSide : L.FrontSide,
      vertexColors: coloured.has(i),
    };
    if (m?.unlit) return new L.MeshBasicMaterial(common);
    const metal = Math.max(0, Math.min(1, m?.metal ?? 0));
    const rough = Math.max(0, Math.min(1, m?.rough ?? 1));
    // without a picture of the room around it a metal would look black: its own colour lights it instead
    return new L.MeshPhongMaterial({
      ...common,
      emissive: new L.Color().setRGB(...(m?.emissive ?? [0, 0, 0])),
      emissiveMap: tex(m?.emissiveMap ?? null, true),
      shininess: 4 + (1 - rough) * (1 - rough) * 90,
      specular: new L.Color(0x111111).lerp(color, metal * 0.7),
    });
  };
  const mats = tpl.read.model.materials.map((m, i) => make(m, i));
  // the default material (a primitive without one) is the last
  mats.push(make(undefined, -1));
  tpl.ownMaterials = mats;
  return mats;
}

/** What a placed copy is drawn with. */
export interface CopyLook {
  /** Own materials (the realistic look); else the floor's wall and line materials. */
  own: boolean;
  wall: Material;
  lines: Material;
}

/** A copy as built: its links, and the materials made for it alone (freed with it). */
export interface Copy {
  root: Group;
  links: Link[];
  materials: Material[];
}

/** A placed copy's link: the object that moves, its tie and its value now. */
export interface Link {
  key: string;
  mover: Object3D;
  model: LiveModel;
  glow: { neon: MeshBasicMaterial[]; own: MeshPhongMaterial[] } | null;
  target: number;
  value: number;
  tint: GlowTint | null;
}

/** The glowing colour a link starts from (warm white) when no light is linked. */
const GLOW_REST = 0xffe2a8;

/**
 * A copy of a model for a placed item, in the item's own space (x across, y up, z to the front, metres; the item's
 * origin on its floor): its meshes share the template's geometry. `parts`: the item's link parts (#633), whose nodes are
 * moved or lit; `size`: [w, d, h]. Returns the copy and its links (the movers stand at rest).
 */
export function buildCopy(tpl: ModelTemplate, item: Pick<PackItem, "model" | "parts">, size: readonly [number, number, number], look: CopyLook): Copy {
  const spec = item.model!;
  const model = tpl.read.model;
  if (!look.own) paintNeon(tpl);
  const own = look.own ? ownMaterials(tpl) : null;
  // the file's colours in every other look (#652)
  const file = !look.own && spec.colors === "file";
  const materials: Material[] = [];
  const panes = new Map<number, Material>();
  const pane = (m: Mesh, alpha: number): void => {
    let mat = panes.get(alpha);
    if (!mat) {
      panes.set(alpha, (mat = glassMaterial(alpha)));
      materials.push(mat);
    }
    m.material = mat;
    m.renderOrder = 5;
    const glass = mat;
    m.onBeforeRender = () => void (glass.opacity = alpha * look.wall.opacity);
  };
  const fit = fitMatrix(spec, model.box, size);
  const root = new L.Group();
  const fitted = new L.Group();
  fitted.matrixAutoUpdate = false;
  fitted.matrix.fromArray(fit);
  root.add(fitted);
  const links: Link[] = [];
  const links3d = item.parts.filter((p) => p.node && p.bind);
  // node by name (or the first node showing a mesh of that name)
  const nodeOf = (name: string): number => {
    const i = model.nodes.findIndex((n) => n.name === name);
    if (i >= 0) return i;
    const m = model.meshes.findIndex((mm) => mm.name === name);
    return m >= 0 ? model.nodes.findIndex((n) => n.mesh === m) : -1;
  };
  const moving = new Map<number, PackPart>();
  for (const p of links3d) if (p.bind!.kind !== "glow") {
    const n = nodeOf(p.node!);
    if (n >= 0 && !moving.has(n)) moving.set(n, p);
  }
  const glowing = links3d.filter((p) => p.bind!.kind === "glow");
  const glowMeshes = new Map<PackPart, Mesh[]>(glowing.map((p) => [p, []]));
  const shown: Mesh[] = [];

  const make = (i: number, parent: Object3D, world: readonly number[], under: PackPart[], path: Set<number>): void => {
    if (path.has(i) || path.size > 64) return;
    const node = model.nodes[i];
    const obj = new L.Object3D();
    obj.matrixAutoUpdate = false;
    obj.matrix.fromArray(node.matrix);
    const here = mul4(world, node.matrix);
    let holder = parent;
    const link = moving.get(i);
    if (link) {
      // a moving node: turned about its pivot in the item's space, the node itself drawn as fitted below the mover
      const live = liveModel(link, size);
      const pivot = new L.Group();
      pivot.position.set(live.pivot[0], live.pivot[1], live.pivot[2]);
      const mover = new L.Group();
      pivot.add(mover);
      const offset = new L.Group();
      offset.matrixAutoUpdate = false;
      offset.matrix.fromArray(mul4([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -live.pivot[0], -live.pivot[1], -live.pivot[2], 1], mul4(fit, world)));
      mover.add(offset);
      root.add(pivot);
      holder = offset;
      links.push({ key: liveKey(link.bind!), mover, model: live, glow: null, target: NaN, value: NaN, tint: null });
    }
    holder.add(obj);
    const named = glowing.filter((p) => p.node === node.name);
    const lit = [...under, ...named];
    if (node.mesh !== null) {
      const mesh = model.meshes[node.mesh];
      mesh.primitives.forEach((prim, pi) => {
        const piece = tpl.pieces[node.mesh!][pi];
        const glowBy = [...lit, ...glowing.filter((p) => p.node === mesh.name || p.node === model.materials[prim.material]?.name)];
        const m = new L.Mesh(look.own ? piece.own : piece.neon, look.own ? own![prim.material >= 0 ? prim.material : own!.length - 1] : look.wall);
        if (file) {
          const own = filePiece(tpl, node.mesh!, pi);
          m.geometry = own.geometry;
          if (own.alpha < GLASS) pane(m, own.alpha);
        }
        if (piece.edges && !look.own) m.add(new L.LineSegments(piece.edges, look.lines));
        obj.add(m);
        shown.push(m);
        for (const p of glowBy) glowMeshes.get(p)?.push(m);
      });
    }
    path.add(i);
    for (const c of node.children) make(c, obj, here, lit, path);
    path.delete(i);
  };
  for (const r of model.roots) make(r, fitted, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], [], new Set());

  // glowing meshes: a material of their own each copy, tinted by the step
  for (const p of glowing) {
    const meshes = glowMeshes.get(p) ?? [];
    if (!meshes.length) continue;
    const glow = { neon: [] as MeshBasicMaterial[], own: [] as MeshPhongMaterial[] };
    for (const m of meshes) {
      if (look.own && m.material instanceof L.MeshPhongMaterial) {
        const mat = m.material.clone();
        m.material = mat;
        glow.own.push(mat);
        materials.push(mat);
      } else if (!look.own) {
        const mat = new L.MeshBasicMaterial({ color: GLOW_REST });
        m.material = mat;
        glow.neon.push(mat);
        materials.push(mat);
      }
    }
    const live = liveModel(p, size);
    links.push({ key: liveKey(p.bind!), mover: new L.Object3D(), model: { ...live, lit: true, rest: GLOW_REST }, glow, target: NaN, value: NaN, tint: null });
  }
  for (const m of shown) m.userData.ownModel = true;
  return { root, links, materials };
}

/** A link part as a live model (live-view.ts pose): its pivot from its box, like pushPackLive finds a drawn part's. */
function liveModel(p: PackPart, size: readonly [number, number, number]): LiveModel {
  const [W, D, H] = size;
  const b = p.bind!;
  const x0 = (p.x - p.w / 2) * W;
  const x1 = (p.x + p.w / 2) * W;
  const y0 = p.y * H;
  const y1 = Math.min(1, p.y + p.h) * H;
  const z0 = (p.z - p.d / 2) * D;
  const z1 = (p.z + p.d / 2) * D;
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  const cz = (z0 + z1) / 2;
  let pivot: [number, number, number] = [cx, cy, cz];
  if (b.kind === "open") {
    const h = b.hinge ?? "left";
    pivot = h === "left" ? [x0, cy, z1] : h === "right" ? [x1, cy, z1] : h === "top" ? [cx, y1, z1] : h === "back" ? [cx, y0, z0] : [cx, y0, z1];
  }
  return { pivot, bind: b, depth: D, width: W, height: H, travel: 0, lit: false, rest: 0xffffff, mirrored: false };
}

/** One placed copy in the view. */
interface Placed {
  group: Group;
  links: Link[];
  floor: LiveFloor;
  furnitureId: string;
  /** The item stays whole in the cut view (Furniture.uncut): shown above cut walls too. */
  uncut: boolean;
  sig: string;
  /** Its height above the floor (left out above cut walls). */
  y: number;
  /** A stand-in box (the model loads, failed, or has no light version at the Tablet quality). */
  standIn: boolean;
  dispose: () => void;
}

const SPEED = 1.6;

/** The models of the floors' items drawn from own models: kept in step with the plan, the look and the values. */
export class OwnModels {
  private placed = new Map<string, Placed>();
  private values = new Map<string, number>();
  private tints = new Map<string, GlowTint>();
  private last = 0;

  /** A model finished loading: the view syncs again and draws. */
  private readonly changed: () => void;

  constructor(changed: () => void) {
    this.changed = changed;
  }

  get size(): number {
    return this.placed.size;
  }

  setValues(values: Map<string, number>, tints: Map<string, GlowTint> = new Map()): void {
    this.values = values;
    this.tints = tints;
    for (const p of this.placed.values())
      for (const l of p.links) {
        l.target = values.get(`${p.furnitureId}|${l.key}`) ?? NaN;
        l.tint = tints.get(`${p.furnitureId}|${l.key}`) ?? (l.target <= 0 ? l.tint : null);
      }
    this.last = 0;
  }

  /**
   * The copies for the floors' items with an own model: made where missing, made again when the item, its place or
   * size, the look (`own`, `look`) or the floor view changed, dropped for items that are gone. `low`: the Tablet
   * quality (the light versions, a stand-in box for a model without one).
   */
  sync(floors: readonly LiveFloor[], own: boolean, low: boolean, look: string): void {
    const seen = new Set<string>();
    const version = H.packsVersion();
    for (const fv of floors) {
      for (const f of fv.floor.furniture) {
        if (!f.type.startsWith("pack:")) continue;
        const item = H.packItem(f.type);
        if (!item?.model) continue;
        seen.add(f.id);
        const base = H.mountBase(fv.floor, f);
        const file = low ? item.model.light?.file : item.model.file;
        const tpl = file ? readyTemplate(file) : null;
        // loads it (once; a failed one again after a minute), and draws again when it is read
        if (file && !(tpl && !(tpl instanceof Error))) modelTemplate(file, undefined, this.changed).catch(() => undefined);
        const drawn = tpl && !(tpl instanceof Error) ? tpl : null;
        const sig = [f.x, f.z, f.rotation, f.w, f.d, f.h, f.mirror ? 1 : 0, f.uncut ? 1 : 0, base, own ? 1 : 0, drawn ? file : 0, look, version, JSON.stringify(item.model), JSON.stringify(item.parts)].join("|");
        let p = this.placed.get(f.id);
        if (p && (p.sig !== sig || p.floor !== fv)) {
          p.dispose();
          this.placed.delete(f.id);
          p = undefined;
        }
        if (p) continue;
        const group = new L.Group();
        group.position.set(f.x, base, f.z);
        group.rotation.y = -(f.rotation * (Math.PI / 180));
        if (f.mirror) group.scale.x = -1;
        const size: [number, number, number] = [Math.max(0.005, f.w), Math.max(0.005, f.d), Math.max(0.005, f.h)];
        let links: Link[] = [];
        let dispose: () => void = () => group.removeFromParent();
        if (drawn) {
          const copy = buildCopy(drawn, item, size, { own, wall: fv.materials.wall, lines: fv.materials.lines });
          group.add(copy.root);
          links = copy.links;
          dispose = () => {
            group.removeFromParent();
            for (const m of copy.materials) m.dispose();
          };
          if (own) group.traverse((o) => ((o as Mesh).isMesh ? ((o as Mesh).castShadow = (o as Mesh).receiveShadow = true) : undefined));
        } else {
          const stand = standIn(size, fv.materials);
          group.add(stand);
          dispose = () => {
            group.removeFromParent();
            stand.geometry.dispose();
            for (const c of stand.children) (c as LineSegments).geometry.dispose();
          };
        }
        group.traverse((o) => {
          o.userData.modelItem = f.id;
          o.userData.floorId = fv.floor.id;
        });
        for (const l of links) {
          l.target = this.values.get(`${f.id}|${l.key}`) ?? NaN;
          l.value = l.target;
          l.tint = this.tints.get(`${f.id}|${l.key}`) ?? null;
          poseLink(l, 0);
        }
        this.placed.set(f.id, { group, links, floor: fv, furnitureId: f.id, uncut: !!f.uncut, sig, y: base, standIn: !drawn, dispose });
      }
    }
    for (const [id, p] of this.placed) {
      if (seen.has(id)) continue;
      p.dispose();
      this.placed.delete(id);
    }
    this.last = 0;
  }

  /** One frame: each copy in its floor's group (hidden with its item or above cut walls), its links a step on. */
  step(now: number, floors: ReadonlyMap<string, LiveFloor>, cutWalls: boolean, hidden: ReadonlySet<string>, reduced = false): { moving: boolean; turning: boolean } {
    if (!this.placed.size) return { moving: false, turning: false };
    const dt = this.last ? Math.min(0.2, (now - this.last) / 1000) : 0;
    this.last = now;
    let moving = false;
    let turning = false;
    for (const p of this.placed.values()) {
      const fv = floors.get(p.floor.floor.id);
      if (!fv || fv !== p.floor) {
        p.group.removeFromParent();
        continue;
      }
      if (p.group.parent !== fv.group) fv.group.add(p.group);
      p.group.visible = !hidden.has(p.furnitureId) && !(cutWalls && !p.uncut && p.y > Math.min(fv.floor.cut_height, fv.floor.height));
      for (const l of p.links) {
        const b = l.model.bind;
        if (b.kind === "spin") {
          // reduced motion: blades stand (#622)
          if (l.target > 0 && !reduced) {
            turning = true;
            const turn = l.target * ((b.amount ?? 60) / 60) * Math.PI * 2 * dt;
            if (b.axis === "x") l.mover.rotation.x -= turn;
            else if (b.axis === "z") l.mover.rotation.z -= turn;
            else l.mover.rotation.y -= turn;
          }
          continue;
        }
        if (Number.isNaN(l.target) !== Number.isNaN(l.value)) {
          l.value = Number.isNaN(l.target) ? NaN : 0;
          moving = true;
        }
        if (!Number.isNaN(l.target) && l.value !== l.target) {
          const step = dt * SPEED;
          // eased: slower at both ends, like a door swung by hand
          const gap = Math.abs(l.target - l.value);
          const pace = step * (0.35 + 0.65 * Math.min(1, gap * 3));
          l.value = gap <= pace ? l.target : l.value + Math.sign(l.target - l.value) * pace;
          moving = true;
        }
        poseLink(l, now);
      }
    }
    if (!moving && !turning) this.last = 0;
    return { moving, turning };
  }

  /** The meshes to pick an item by (a tap on a model opens its device, the editor selects it). */
  pickables(): Object3D[] {
    const out: Object3D[] = [];
    for (const p of this.placed.values()) if (p.group.parent && p.group.visible) p.group.traverse((o) => ((o as Mesh).isMesh ? out.push(o) : undefined));
    return out;
  }

  /** Takes every copy out of the scene (the floors are cleared); the next step puts back those whose floor stays. */
  detach(): void {
    for (const p of this.placed.values()) p.group.removeFromParent();
  }

  dispose(): void {
    for (const p of this.placed.values()) p.dispose();
    this.placed.clear();
  }
}

let TMP: Color;

/** A link at its value: a node turned, slid or spun (pose), a mesh glowing. */
function poseLink(l: Link, now: number): void {
  TMP ??= new L.Color();
  if (l.glow) {
    const on = Number.isNaN(l.value) ? 0 : Math.max(0, Math.min(1, l.value));
    H.glowColour(TMP, l.model.rest, on, l.tint);
    for (const m of l.glow.neon) m.color.copy(TMP);
    for (const m of l.glow.own) m.emissive.copy(TMP);
    return;
  }
  H.pose({ mesh: l.mover as unknown as Mesh, mat: null, model: l.model, value: l.value }, now);
}

/**
 * A box of the item's size in the item colours with its outline, standing in for the model (while it loads, when it
 * failed, at the Tablet quality), as the item's own part (one box) would be drawn.
 */
function standIn([w, d, h]: readonly [number, number, number], m: { wall: Material; lines: Material }): Mesh {
  const c = H.modelColours();
  const side = new L.Color(c.side);
  const top = new L.Color(c.top);
  const x = w / 2;
  const z = d / 2;
  // each face's corners: right, left, top, bottom, front, back
  const faces = [
    [x, 0, z, x, 0, -z, x, h, -z, x, h, z],
    [-x, 0, -z, -x, 0, z, -x, h, z, -x, h, -z],
    [-x, h, z, x, h, z, x, h, -z, -x, h, -z],
    [-x, 0, -z, x, 0, -z, x, 0, z, -x, 0, z],
    [-x, 0, z, x, 0, z, x, h, z, -x, h, z],
    [x, 0, -z, -x, 0, -z, -x, h, -z, x, h, -z],
  ];
  const pos = new Float32Array(faces.flat());
  const col = new Float32Array(72);
  const index: number[] = [];
  faces.forEach((_, f) => {
    const from = f === 2 ? top : side;
    for (let k = 0; k < 4; k++) col.set([from.r, from.g, from.b], (f * 4 + k) * 3);
    index.push(f * 4, f * 4 + 1, f * 4 + 2, f * 4, f * 4 + 2, f * 4 + 3);
  });
  const g = new L.BufferGeometry();
  g.setAttribute("position", new L.BufferAttribute(pos, 3));
  g.setAttribute("color", new L.BufferAttribute(col, 3));
  g.setAttribute("fold", new L.Float32BufferAttribute(new Float32Array(24).fill(ALWAYS), 1));
  g.setIndex(index);
  const mesh = new L.Mesh(g, m.wall);
  const seg = edgeLines(pos, index, 35);
  const e = new L.BufferGeometry();
  e.setAttribute("position", new L.BufferAttribute(seg, 3));
  const edge = new L.Color(c.edge);
  const ec = new Float32Array(seg.length);
  for (let i = 0; i < ec.length; i += 3) ec.set([edge.r, edge.g, edge.b], i);
  e.setAttribute("color", new L.BufferAttribute(ec, 3));
  e.setAttribute("fold", new L.Float32BufferAttribute(new Float32Array(seg.length / 3).fill(ALWAYS), 1));
  mesh.add(new L.LineSegments(e, m.lines));
  return mesh;
}
