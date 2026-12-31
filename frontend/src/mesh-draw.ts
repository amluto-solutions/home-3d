// The Zigbee and Thread mesh map in 3D (#625): the links between placed devices as thin glowing tubes that arc over the
// rooms (green strong, amber medium, red weak and dashed, grey not known), and a ring round each placed node (the
// coordinator and the border routers a double ring, routers a wider one than end devices; red while down). Part of the
// layer's chunk (components/mesh-panel.ts); three.js comes from the 3D bundle (its `funLib`), so the chunk carries no
// copy of it. A link between two floors is drawn in the lower floor's group and follows the floors as they move apart;
// while one of the two floors is not shown it shrinks to a short stub that points up or down.

import type * as THREE from "three";
import { nodeColour, STRENGTH_COLOURS, type MeshNode, type MeshPlacement, type MeshSpot, type PlacedLink } from "./mesh.ts";

/** The three.js classes the map needs, lent by the 3D bundle (its `funLib`). */
export type MeshLib = Pick<typeof THREE, "Group" | "Mesh" | "MeshBasicMaterial" | "BufferGeometry" | "Float32BufferAttribute"> & { DoubleSide: typeof THREE.DoubleSide };

/** The parts of Home 3D's viewer the map lives in (reached at run time). */
export interface MeshViewer {
  floorMap: Map<string, { group: THREE.Group; o?: number }>;
  /** The open floor (null: the whole house). */
  floorId?: string | null;
  invalidate(): void;
}

type V3 = [number, number, number];
type RGB = [number, number, number];

/** Tube radius (m) by strength: a strong link reads a little bolder. */
const RADIUS = { strong: 0.045, medium: 0.04, weak: 0.036, unknown: 0.03 } as const;
/** How strongly the map shows through walls and floors (a faint second pass without the depth test). */
const XRAY = 0.22;
const SIDES = 6;
const SEGMENTS = 18;
/** The length of a stub that stands for a link to a floor not shown (m). */
const STUB = 0.75;

/** The arc's top above the straight line between two spots: a little more for longer links, at most 0.7 m. */
export const arcLift = (a: V3, b: V3): number => Math.min(0.7, 0.12 + 0.08 * Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]));

/** A point of the link's arc at t (0-1): a parabola over the straight line. */
export function arcPoint(a: V3, b: V3, t: number, lift = arcLift(a, b)): V3 {
  const up = 4 * t * (1 - t) * lift;
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + up, a[2] + (b[2] - a[2]) * t];
}

const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a: V3): V3 => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

/** Triangles and their colours, gathered for one mesh. */
export class Tris {
  pos: number[] = [];
  col: number[] = [];
  tri(a: V3, b: V3, c: V3, rgb: RGB, alpha = 1): void {
    this.pos.push(...a, ...b, ...c);
    for (let i = 0; i < 3; i++) this.col.push(rgb[0], rgb[1], rgb[2], alpha);
  }
  get count(): number {
    return this.pos.length / 9;
  }
}

/**
 * A tube along the arc from a to b. Dashed: every other piece is left out, so a weak link reads as weak without its
 * colour too. The ends fade a little so the tube meets the pins softly.
 */
export function pushArc(out: Tris, a: V3, b: V3, rgb: RGB, radius: number, dashed: boolean, lift = arcLift(a, b)): void {
  const pts: V3[] = [];
  for (let i = 0; i <= SEGMENTS; i++) pts.push(arcPoint(a, b, i / SEGMENTS, lift));
  const rings: V3[][] = pts.map((p, i) => {
    const t = norm(sub(pts[Math.min(i + 1, SEGMENTS)], pts[Math.max(i - 1, 0)]));
    // a frame round the tangent: across it on the level, then the third way (a vertical link takes x as its side)
    let n1 = cross(t, [0, 1, 0]);
    if (Math.hypot(...n1) < 1e-3) n1 = [1, 0, 0];
    n1 = norm(n1);
    const n2 = norm(cross(t, n1));
    const ring: V3[] = [];
    for (let k = 0; k < SIDES; k++) {
      const ang = (k / SIDES) * Math.PI * 2;
      const c = Math.cos(ang) * radius;
      const s = Math.sin(ang) * radius;
      ring.push([p[0] + n1[0] * c + n2[0] * s, p[1] + n1[1] * c + n2[1] * s, p[2] + n1[2] * c + n2[2] * s]);
    }
    return ring;
  });
  for (let i = 0; i < SEGMENTS; i++) {
    if (dashed && i % 2 === 1) continue;
    const alpha = i === 0 || i === SEGMENTS - 1 ? 0.55 : 1;
    const r0 = rings[i];
    const r1 = rings[i + 1];
    for (let k = 0; k < SIDES; k++) {
      const k1 = (k + 1) % SIDES;
      out.tri(r0[k], r1[k], r1[k1], rgb, alpha);
      out.tri(r0[k], r1[k1], r0[k1], rgb, alpha);
    }
  }
}

/** A flat ring (on the level) round a spot. */
export function pushRing(out: Tris, c: V3, r: number, width: number, rgb: RGB, alpha = 1, sides = 28): void {
  for (let i = 0; i < sides; i++) {
    const a0 = (i / sides) * Math.PI * 2;
    const a1 = ((i + 1) / sides) * Math.PI * 2;
    const p = (a: number, rr: number): V3 => [c[0] + Math.cos(a) * rr, c[1], c[2] + Math.sin(a) * rr];
    out.tri(p(a0, r - width), p(a1, r), p(a0, r), rgb, alpha);
    out.tri(p(a0, r - width), p(a1, r - width), p(a1, r), rgb, alpha);
  }
}

/** The ring(s) of a placed node: size by role, a hub gets a second ring. */
export function pushNode(out: Tris, n: Pick<MeshNode, "role" | "net" | "available">, s: MeshSpot): void {
  const rgb = nodeColour(n);
  const at: V3 = [s.x, s.y + 0.01, s.z];
  const hub = n.role === "coordinator" || n.role === "border_router";
  const r = hub ? 0.36 : n.role === "router" ? 0.27 : 0.2;
  pushRing(out, at, r, 0.06, rgb);
  if (hub) pushRing(out, at, r + 0.15, 0.04, rgb, 0.65);
}

const spotV = (s: MeshSpot): V3 => [s.x, s.y, s.z];
const dashedOf = (l: PlacedLink) => l.strength === "weak";

interface Cross {
  link: PlacedLink;
  /** The floor whose group carries it, and the other one. */
  home: string;
  other: string;
  mesh: THREE.Mesh;
  /** What it was last drawn for: the other floor's height against this one's, or "stub". */
  drawn: string;
}

/** The map in the viewer: one mesh of links and rings per floor, and one per link between floors. */
export class MeshDraw {
  private readonly lib: MeshLib;
  private readonly viewer: MeshViewer;
  private readonly material: THREE.MeshBasicMaterial;
  /** What sits in which floor group (removed again on a redraw or dispose). */
  private parts: { group: THREE.Group; mesh: THREE.Mesh; floorId: string }[] = [];
  private crosses: Cross[] = [];
  private sig = "";

  constructor(lib: MeshLib, viewer: MeshViewer) {
    this.lib = lib;
    this.viewer = viewer;
    this.material = new lib.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: lib.DoubleSide, forceSinglePass: true, opacity: 0.92 });
  }

  private geometry(t: Tris): THREE.BufferGeometry {
    const g = new this.lib.BufferGeometry();
    g.setAttribute("position", new this.lib.Float32BufferAttribute(t.pos, 3));
    g.setAttribute("color", new this.lib.Float32BufferAttribute(t.col, 4));
    return g;
  }

  /** How much of a floor shows (its fade while floors open and close; 1 where the viewer says nothing). */
  private shown(floorId: string): number {
    const fv = this.viewer.floorMap.get(floorId);
    if (!fv || !fv.group.visible) return 0;
    const open = this.viewer.floorId;
    if (open && open !== floorId) return 0;
    return typeof fv.o === "number" ? Math.max(0, Math.min(1, fv.o)) : 1;
  }

  /** The groups the map was drawn into are still the viewer's (a new plan builds new floors). */
  private attached(): boolean {
    return this.parts.every((p) => this.viewer.floorMap.get(p.floorId)?.group === p.group && p.mesh.parent === p.group);
  }

  /** Draws the placed map (again only when it or the floors changed); null clears it. */
  draw(place: MeshPlacement | null, nodes: MeshNode[], sig: string): void {
    if (place && sig === this.sig && this.attached()) return;
    this.clear();
    if (!place) return;
    this.sig = sig;
    const perFloor = new Map<string, Tris>();
    const trisOf = (floorId: string) => {
      let t = perFloor.get(floorId);
      if (!t) perFloor.set(floorId, (t = new Tris()));
      return t;
    };
    for (const n of nodes) {
      const s = place.spots.get(n.key);
      if (s) pushNode(trisOf(s.floorId), n, s);
    }
    for (const l of place.links) {
      const rgb = STRENGTH_COLOURS[l.strength];
      if (l.from.floorId === l.to.floorId) pushArc(trisOf(l.from.floorId), spotV(l.from), spotV(l.to), rgb, RADIUS[l.strength], dashedOf(l));
      else this.addCross(l);
    }
    for (const [floorId, t] of perFloor) {
      const group = this.viewer.floorMap.get(floorId)?.group;
      if (!group || !t.count) continue;
      const mesh = new this.lib.Mesh(this.geometry(t), this.material);
      this.hook(mesh, floorId);
      group.add(mesh);
      this.parts.push({ group, mesh, floorId });
    }
    this.viewer.invalidate();
  }

  /**
   * The map's meshes fade with their floor (checked as each is drawn: no work while nothing moves). Each gets a faint
   * twin drawn without the depth test, so a link behind a wall or under the floor above still shows a little.
   */
  private hook(mesh: THREE.Mesh, floorId: string, cross?: Cross): void {
    mesh.frustumCulled = false;
    mesh.renderOrder = 5;
    mesh.name = "fp3d-mesh-map";
    const mat = this.material.clone();
    mesh.material = mat;
    const ghostMat = this.material.clone();
    ghostMat.depthTest = false;
    const ghost = new this.lib.Mesh(mesh.geometry, ghostMat);
    ghost.frustumCulled = false;
    ghost.renderOrder = 4;
    mesh.add(ghost);
    mesh.onBeforeRender = () => {
      const k = this.shown(floorId);
      mat.opacity = 0.92 * k;
      if (cross) this.updateCross(cross);
    };
    ghost.onBeforeRender = () => {
      ghostMat.opacity = XRAY * this.shown(floorId);
      if (cross) this.updateCross(cross);
    };
  }

  private addCross(l: PlacedLink): void {
    const [home, other] = this.floorOrder(l.from.floorId, l.to.floorId);
    const group = this.viewer.floorMap.get(home)?.group;
    if (!group) return;
    const mesh = new this.lib.Mesh(new this.lib.BufferGeometry(), this.material);
    const cross: Cross = { link: l, home, other, mesh, drawn: "" };
    this.updateCross(cross);
    this.hook(mesh, home, cross);
    group.add(mesh);
    this.parts.push({ group, mesh, floorId: home });
    this.crosses.push(cross);
  }

  /** Of two floors, the lower one first (by its group's height). */
  private floorOrder(a: string, b: string): [string, string] {
    const ya = this.viewer.floorMap.get(a)?.group.position.y ?? 0;
    const yb = this.viewer.floorMap.get(b)?.group.position.y ?? 0;
    return ya <= yb ? [a, b] : [b, a];
  }

  /** A link between floors: to the other floor where it shows, else a stub pointing its way. */
  private updateCross(c: Cross): void {
    const home = this.viewer.floorMap.get(c.home)?.group;
    const other = this.viewer.floorMap.get(c.other)?.group;
    if (!home || !other) return;
    const [mine, theirs] = c.link.from.floorId === c.home ? [c.link.from, c.link.to] : [c.link.to, c.link.from];
    const stub = this.shown(c.other) < 0.5;
    const dy = other.position.y - home.position.y;
    const key = stub ? "stub" : dy.toFixed(3);
    if (key === c.drawn) return;
    c.drawn = key;
    const a = spotV(mine);
    const far: V3 = [theirs.x, theirs.y + dy, theirs.z];
    let b = far;
    if (stub) {
      // a short way towards the other device, mostly up (or down)
      const dir = norm(sub(far, a));
      b = [a[0] + dir[0] * STUB * 0.5, a[1] + Math.sign(dy || 1) * STUB, a[2] + dir[2] * STUB * 0.5];
    }
    const t = new Tris();
    pushArc(t, a, b, STRENGTH_COLOURS[c.link.strength], RADIUS[c.link.strength], dashedOf(c.link), stub ? 0.05 : undefined);
    // the same number of corners each time: written in place, so the mesh and its faint twin keep one geometry
    const pos = c.mesh.geometry.getAttribute("position") as THREE.BufferAttribute | undefined;
    if (pos && pos.array.length === t.pos.length) {
      (pos.array as Float32Array).set(t.pos);
      pos.needsUpdate = true;
      return;
    }
    c.mesh.geometry.dispose();
    c.mesh.geometry = this.geometry(t);
    for (const g of c.mesh.children) (g as THREE.Mesh).geometry = c.mesh.geometry;
  }

  private clear(): void {
    for (const p of this.parts) {
      p.group.remove(p.mesh);
      p.mesh.geometry.dispose();
      (p.mesh.material as THREE.Material).dispose();
      for (const c of p.mesh.children) ((c as THREE.Mesh).material as THREE.Material).dispose();
    }
    this.parts = [];
    this.crosses = [];
    this.sig = "";
  }

  dispose(): void {
    this.clear();
    this.material.dispose();
    this.viewer.invalidate();
  }
}
