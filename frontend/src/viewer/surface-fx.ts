// Roof, facade and floor patterns in 3D (#635). A lazy chunk of the main bundle (home-3d-surface-fx-<hash>.js), loaded by
// the 3D view only for a plan that uses a patterned material and never on the Tablet level (that draws their colours
// flat, as the house is built); three.js is lent by the 3D bundle (its `funLib`), so the chunk carries no copy of it.
//
// Each floor gets one overlay mesh: the tops of its patterned rooms and the outer faces of walls with a facade finish,
// each vertex with its pattern coordinates in metres (u, v) and its pattern code. Each roof part gets one with the top
// faces the roof builder marked (roof.ts: fold = ROOF_FOLD + code). The overlay changes only how light the surface
// under it is (black or white with an alpha: a multiply that can fade with the floor or the roof); in the neon look it
// adds faint lines at the joints instead, and in High contrast it is off. Nothing of the house's own programs changes.

import type * as THREE from "three";
import type { BufferGeometry, Material, Mesh, MeshBasicMaterial, Object3D } from "three";
import type { Building, Floor, Room, Vec2 } from "../model.ts";
import { facadeOf, roofMaterialOf, ROOF_FOLD, SURFACE_CODE } from "../surface-materials.ts";
import { makeFoldable, type FoldMasks } from "./fold.ts";
import { PATTERN_GLSL } from "./surface-pattern.ts";

/** The three.js classes the patterns need, lent by the 3D bundle (its `funLib`). */
export type SurfaceLib = Pick<typeof THREE, "Mesh" | "MeshBasicMaterial" | "BufferGeometry" | "Float32BufferAttribute"> & { DoubleSide: typeof THREE.DoubleSide; AdditiveBlending: typeof THREE.AdditiveBlending };

/** What a floor of the view lends: its plan, its group, its geometry and its floor and wall materials (opacity, fold masks). */
export interface SurfaceFloor {
  floor: Floor;
  group: Object3D;
  geo: { floor: BufferGeometry; walls: BufferGeometry; wallTris?: number; roomTris: { roomId: string; start: number; end: number }[]; walls2d: { a: Vec2; b: Vec2; right: number; exterior: boolean; free?: string; sources: { room_id: string; edge: number }[] }[]; furnitureTris: { start: number }[] };
  materials: { floor: Material; wall: Material };
}

/** A roof part of the view: its group (the solid mesh first). */
export interface SurfaceRoof {
  group: Object3D;
}

/** The look's way (the viewer passes it each frame): 0 off (High contrast), 1 neon lines, 2 shading. */
export type SurfaceMode = 0 | 1 | 2;

/** The material code of every pattern-carrying vertex: (u, v, code) in metres. */
const ATTR = "fp3dSurf";

/**
 * The overlay's triangles from a list of corner positions and their pattern coordinates; null when there are none.
 * Exported for the tests: the facade's coordinates run along the wall from its start and up from the ground floor.
 */
export function facadeTriangles(fl: SurfaceFloor, rooms: readonly Room[]): { pos: number[]; surf: number[]; fold: number[] } {
  const out = { pos: [] as number[], surf: [] as number[], fold: [] as number[] };
  const geo = fl.geo;
  const p = geo.walls.getAttribute("position");
  const f = geo.walls.getAttribute("fold");
  if (!p) return out;
  const end = Math.min(p.count / 3, geo.wallTris ?? geo.furnitureTris[0]?.start ?? p.count / 3);
  const byId = new Map(rooms.map((r) => [r.id, r]));
  // each outer wall with a finish: its outer face (the right one, at `right` from the line a-b), its axis and code
  const faces = geo.walls2d.flatMap((w) => {
    if (!w.exterior || w.free || !w.sources.length) return [];
    const room = byId.get(w.sources[0].room_id);
    const fin = room ? facadeOf(room, w.sources[0].edge) : null;
    if (!fin) return [];
    const dx = w.b[0] - w.a[0];
    const dz = w.b[1] - w.a[1];
    const len = Math.hypot(dx, dz);
    if (len < 1e-6) return [];
    return [{ w, ax: [dx / len, dz / len] as Vec2, n: [dz / len, -dx / len] as Vec2, len, code: SURFACE_CODE[fin] }];
  });
  if (!faces.length) return out;
  const y0 = fl.floor.elevation;
  for (let t = 0; t < end; t++) {
    const v = [0, 1, 2].map((k) => [p.getX(t * 3 + k), p.getY(t * 3 + k), p.getZ(t * 3 + k)]);
    // vertical faces only: the plan normal of the triangle
    const e1 = [v[1][0] - v[0][0], v[1][1] - v[0][1], v[1][2] - v[0][2]];
    const e2 = [v[2][0] - v[0][0], v[2][1] - v[0][1], v[2][2] - v[0][2]];
    const ny = e1[2] * e2[0] - e1[0] * e2[2];
    const nx = e1[1] * e2[2] - e1[2] * e2[1];
    const nz = e1[0] * e2[1] - e1[1] * e2[0];
    const nl = Math.hypot(nx, ny, nz);
    if (nl < 1e-9 || Math.abs(ny) / nl > 0.05) continue;
    const c: Vec2 = [(v[0][0] + v[1][0] + v[2][0]) / 3, (v[0][2] + v[1][2] + v[2][2]) / 3];
    const face = faces.find(({ w, ax, n, len }) => {
      const rx = c[0] - w.a[0];
      const rz = c[1] - w.a[1];
      const s = rx * ax[0] + rz * ax[1];
      return Math.abs(rx * n[0] + rz * n[1] - w.right) < 0.004 && s > -w.right - 0.01 && s < len + w.right + 0.01;
    });
    if (!face) continue;
    for (const q of v) {
      out.pos.push(q[0], q[1], q[2]);
      out.surf.push((q[0] - face.w.a[0]) * face.ax[0] + (q[2] - face.w.a[1]) * face.ax[1], q[1] + y0, face.code);
    }
    const fold = f ? f.getX(t * 3) : -1;
    out.fold.push(fold, fold, fold);
  }
  return out;
}

/** The tops of the rooms with a patterned floor: their plan coordinates are the pattern's. */
export function floorTriangles(fl: SurfaceFloor): { pos: number[]; surf: number[]; fold: number[] } {
  const out = { pos: [] as number[], surf: [] as number[], fold: [] as number[] };
  const p = fl.geo.floor.getAttribute("position");
  if (!p) return out;
  const rooms = new Map(fl.floor.rooms.map((r) => [r.id, r]));
  for (const rt of fl.geo.roomTris) {
    const code = SURFACE_CODE[rooms.get(rt.roomId)?.floor_material ?? ""] ?? 0;
    if (code < 9) continue;
    for (let i = rt.start * 3; i < rt.end * 3; i++) {
      out.pos.push(p.getX(i), p.getY(i), p.getZ(i));
      out.surf.push(p.getX(i), p.getZ(i), code);
      out.fold.push(-1);
    }
  }
  return out;
}

/**
 * A roof's marked tops: each triangle's coordinates along the eave (u, level) and up its slope (v, along the surface),
 * so a covering lies in courses whatever way the face looks.
 */
export function roofTriangles(geometry: BufferGeometry): { pos: number[]; surf: number[]; fold: number[] } {
  const out = { pos: [] as number[], surf: [] as number[], fold: [] as number[] };
  const p = geometry.getAttribute("position");
  const f = geometry.getAttribute("fold");
  if (!p || !f) return out;
  for (let t = 0; t < p.count / 3; t++) {
    const code = f.getX(t * 3) - ROOF_FOLD;
    if (code < 0.5 || code > 4.5) continue;
    const v = [0, 1, 2].map((k) => [p.getX(t * 3 + k), p.getY(t * 3 + k), p.getZ(t * 3 + k)]);
    const e1 = [v[1][0] - v[0][0], v[1][1] - v[0][1], v[1][2] - v[0][2]];
    const e2 = [v[2][0] - v[0][0], v[2][1] - v[0][1], v[2][2] - v[0][2]];
    let n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    const nl = Math.hypot(n[0], n[1], n[2]);
    if (nl < 1e-9) continue;
    n = n.map((x) => x / nl);
    if (n[1] < 0) n = n.map((x) => -x);
    // up the slope: the world's up, less its part along the normal; along the eave: level, across it
    let s = [-n[1] * n[0], 1 - n[1] * n[1], -n[1] * n[2]];
    const sl = Math.hypot(s[0], s[1], s[2]);
    s = sl < 1e-4 ? [0, 0, 1] : s.map((x) => x / sl);
    const e = sl < 1e-4 ? [1, 0, 0] : [s[1] * n[2] - s[2] * n[1], s[2] * n[0] - s[0] * n[2], s[0] * n[1] - s[1] * n[0]];
    for (const q of v) {
      out.pos.push(q[0], q[1], q[2]);
      out.surf.push(q[0] * e[0] + q[1] * e[1] + q[2] * e[2], q[0] * s[0] + q[1] * s[1] + q[2] * s[2], code);
      out.fold.push(-1);
    }
  }
  return out;
}

/** The overlay's shader: the pattern's shade as black or white with an alpha, or the neon look's faint joint lines. */
function patternMaterial(lib: SurfaceLib, masks: FoldMasks | null, offset: number): MeshBasicMaterial {
  const m = new lib.MeshBasicMaterial({ transparent: true, depthWrite: false, side: lib.DoubleSide, forceSinglePass: true, polygonOffset: true, polygonOffsetFactor: offset, polygonOffsetUnits: offset });
  const mode = { value: 2 };
  if (masks) makeFoldable(m, masks, "solid");
  const before = m.onBeforeCompile.bind(m);
  m.onBeforeCompile = (shader, renderer) => {
    before(shader, renderer);
    shader.uniforms.uSurfMode = mode;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\nattribute vec3 ${ATTR};\nvarying vec3 vSurf;`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>\nvSurf = ${ATTR};`);
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>\nuniform int uSurfMode;\nvarying vec3 vSurf;\n${PATTERN_GLSL}`).replace(
      "#include <opaque_fragment>",
      `float fw = length(fwidth(vSurf.xy)) * 0.75;
      vec2 pat = fp3dPat(vSurf.xy, vSurf.z, fw);
      if (uSurfMode == 1) gl_FragColor = vec4(vec3(0.22, 0.88, 1.0) * pat.y * 0.09 * diffuseColor.a, 1.0);
      else gl_FragColor = vec4(vec3(step(1.0, pat.x)), clamp(abs(pat.x - 1.0), 0.0, 0.6) * diffuseColor.a);`,
    );
  };
  m.customProgramCacheKey = () => `fp3d-surface${masks ? "-fold" : ""}`;
  m.userData.surfMode = mode;
  return m;
}

/** The overlay mesh for a set of triangles, or null when there are none. */
function overlay(lib: SurfaceLib, tris: { pos: number[]; surf: number[]; fold: number[] }, mat: MeshBasicMaterial): Mesh | null {
  if (!tris.pos.length) return null;
  const g = new lib.BufferGeometry();
  g.setAttribute("position", new lib.Float32BufferAttribute(tris.pos, 3));
  g.setAttribute(ATTR, new lib.Float32BufferAttribute(tris.surf, 3));
  g.setAttribute("fold", new lib.Float32BufferAttribute(tris.fold, 1));
  g.computeBoundingSphere();
  const mesh = new lib.Mesh(g, mat);
  mesh.userData.fp3dSurface = true;
  // the view disposes a floor's and a roof's geometries with them: the overlay's own material goes along
  g.addEventListener("dispose", () => mat.dispose());
  // the fold patch moves hidden parts: the bounding sphere must not cull them early
  mesh.frustumCulled = false;
  return mesh;
}

/** One look's way on a material: its blending and its mode. */
function look(lib: SurfaceLib, m: MeshBasicMaterial, mode: SurfaceMode, opacity: number): void {
  const blending = mode === 1 ? lib.AdditiveBlending : 1; // 1: NormalBlending
  if (m.blending !== blending) {
    m.blending = blending;
    m.needsUpdate = true;
  }
  (m.userData.surfMode as { value: number }).value = mode;
  m.opacity = opacity;
  m.visible = mode !== 0 && opacity > 0.02;
}

/** The patterns of a view: laid on each new floor and roof part, put in the look's way each frame. */
export class SurfaceFx {
  private done = new WeakMap<object, Mesh[]>();

  private lib: SurfaceLib;
  constructor(lib: SurfaceLib) {
    this.lib = lib;
  }

  /**
   * Each frame (cheap: new floors and roofs only are dressed). `b` null: none (the tablet level), the overlays hide.
   * Hands back what it laid just now: hidden, until the view has their shaders ready and shows them.
   */
  dress(b: Building | null, floors: readonly SurfaceFloor[], roofs: readonly SurfaceRoof[], mode: SurfaceMode): Mesh[] {
    const laid: Mesh[] = [];
    for (const fl of floors) {
      let meshes = this.done.get(fl.geo);
      if (!meshes) {
        meshes = b ? this.floorMeshes(fl) : [];
        laid.push(...meshes);
        if (b) this.done.set(fl.geo, meshes);
      }
      const op = (fl.materials.floor as MeshBasicMaterial).opacity ?? 1;
      for (const m of meshes) look(this.lib, m.material as MeshBasicMaterial, b ? mode : 0, op);
    }
    for (const r of roofs) {
      const solid = r.group.children[0] as Mesh | undefined;
      if (!solid?.geometry) continue;
      let meshes = this.done.get(solid.geometry);
      if (!meshes) {
        const mesh = b && roofUsed(b) ? overlay(this.lib, roofTriangles(solid.geometry), patternMaterial(this.lib, null, -2)) : null;
        if (mesh) {
          mesh.renderOrder = 9;
          r.group.add(mesh);
          laid.push(mesh);
        }
        meshes = mesh ? [mesh] : [];
        if (b) this.done.set(solid.geometry, meshes);
      }
      const op = (solid.material as MeshBasicMaterial).opacity ?? 1;
      for (const m of meshes) look(this.lib, m.material as MeshBasicMaterial, b ? mode : 0, op);
    }
    for (const m of laid) m.visible = false;
    return laid;
  }

  private floorMeshes(fl: SurfaceFloor): Mesh[] {
    const out: Mesh[] = [];
    const floorMesh = overlay(this.lib, floorTriangles(fl), patternMaterial(this.lib, null, -2));
    if (floorMesh) {
      floorMesh.renderOrder = 2;
      out.push(floorMesh);
    }
    const masks = (fl.materials.wall.userData.fp3dFold as { masks: FoldMasks } | undefined)?.masks ?? null;
    const wallMesh = overlay(this.lib, facadeTriangles(fl, fl.floor.rooms), patternMaterial(this.lib, masks, -1));
    if (wallMesh) {
      wallMesh.renderOrder = 2;
      out.push(wallMesh);
    }
    for (const m of out) fl.group.add(m);
    return out;
  }
}

/** Whether the roof or a section has a covering. */
function roofUsed(b: Building): boolean {
  const roof = b.settings.roof;
  return !!roofMaterialOf(roof) || !!roof?.sections?.some((s) => roofMaterialOf(null, s));
}
