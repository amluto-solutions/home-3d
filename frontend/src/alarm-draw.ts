// The alarm map in 3D (#626): a glowing band round the foot of the house's outer walls in the alarm panel's colour (a
// soft glow on the ground beside the lowest floor), a faint film over the rooms of the zones armed now, and a ring on
// the floor at each door, window and motion sensor that is open or would block arming (amber; grey while
// unavailable). The sensor that set the alarm off gets a red ring with a ripple running out from it. While the panel
// counts down (arming, pending) or is triggered the band and the films pulse: an eased swell, about 0.7 per second,
// drawn only while something pulses; with reduced motion they stand still at full strength. Part of the layer's chunk
// (components/alarm-panel.ts); three.js comes from the 3D bundle (its `funLib`), so the chunk carries no copy of it.

import type * as THREE from "three";
import { ALARM_AMBER, ALARM_GREY, ALARM_RED, type RGB } from "./alarm.ts";

/** The three.js classes the map needs, lent by the 3D bundle (its `funLib`). */
export type AlarmLib = Pick<typeof THREE, "Group" | "Mesh" | "MeshBasicMaterial" | "BufferGeometry" | "Float32BufferAttribute"> & { DoubleSide: typeof THREE.DoubleSide };

type V2 = [number, number];
type V3 = [number, number, number];

/** What of a floor the map reads (reached at run time): its group, its outer walls and its room floors. */
interface FloorViewLike {
  group: THREE.Group;
  o?: number;
  floor: { id: string; elevation?: number };
  geo: {
    floor: THREE.BufferGeometry;
    roomTris: { roomId: string; start: number; end: number }[];
    walls2d: { a: V2; b: V2; right: number; exterior: boolean; free?: string }[];
  };
}

/** The parts of Home 3D's viewer the map lives in (reached at run time). */
export interface AlarmViewer {
  floorMap: Map<string, FloorViewLike>;
  floorId?: string | null;
  invalidate(): void;
}

/** A ring to draw at a sensor. */
export interface AlarmRing {
  floorId: string;
  x: number;
  z: number;
  tone: "open" | "active" | "unavailable" | "triggered";
}

/** What to draw: the outline's colour (null: none), whether it pulses, the zones' rooms, the rings. */
export interface AlarmScene {
  colour: RGB | null;
  pulse: boolean;
  rooms: Map<string, { colour: RGB; pulse: boolean }>;
  rings: AlarmRing[];
}

/** Height of the band at the walls' foot, and how far the glow reaches out on the ground (m). */
const BAND = 0.32;
const GROUND = 0.55;
/** One pulse (ms): a swell and back. */
const PULSE_MS = 1400;
const RIPPLE_MS = 1700;
/** How strongly the rings show through walls and furniture. */
const XRAY = 0.5;

const TONE: Record<AlarmRing["tone"], RGB> = { open: ALARM_AMBER, active: [1, 0.82, 0.45], unavailable: ALARM_GREY, triggered: ALARM_RED };

/** Eased swell between 0 and 1 (a cosine: no sudden turn at either end). */
export const swell = (t: number, period = PULSE_MS): number => 0.5 - 0.5 * Math.cos(((t % period) / period) * Math.PI * 2);
/** A ripple's growth (ease out) and fade at t (0-1 of its run). */
export const ripple = (p: number): { scale: number; alpha: number } => ({ scale: 0.35 + 1.1 * (1 - (1 - p) ** 3), alpha: (1 - p) ** 2 });

/** Triangles with a colour and an alpha per corner, gathered for one mesh. */
export class Tris {
  pos: number[] = [];
  col: number[] = [];
  vert(p: V3, rgb: RGB, a: number): void {
    this.pos.push(p[0], p[1], p[2]);
    this.col.push(rgb[0], rgb[1], rgb[2], a);
  }
  /** A quad a-b-c-d (a, b at alpha ab; c, d at alpha cd). */
  quad(a: V3, b: V3, c: V3, d: V3, rgb: RGB, ab: number, cd: number): void {
    this.vert(a, rgb, ab), this.vert(b, rgb, ab), this.vert(c, rgb, cd);
    this.vert(a, rgb, ab), this.vert(c, rgb, cd), this.vert(d, rgb, cd);
  }
  get count(): number {
    return this.pos.length / 9;
  }
}

/**
 * The band along the outer face of each exterior wall (the room is on the wall's left, so outside is its right: the
 * normal (dz, -dx) at `right`): a strip standing at the foot of the wall that fades upwards, and on the lowest floor
 * a glow on the ground that fades outwards. Each piece reaches a little past its wall's ends, so corners close.
 */
export function pushOutline(out: Tris, walls: FloorViewLike["geo"]["walls2d"], rgb: RGB, ground: boolean): void {
  for (const w of walls) {
    if (!w.exterior || w.free) continue;
    const dx = w.b[0] - w.a[0];
    const dz = w.b[1] - w.a[1];
    const len = Math.hypot(dx, dz);
    if (len < 0.05) continue;
    const u: V2 = [dx / len, dz / len];
    const n: V2 = [u[1], -u[0]];
    const off = w.right + 0.015;
    const ext = w.right;
    const a: V2 = [w.a[0] + n[0] * off - u[0] * ext, w.a[1] + n[1] * off - u[1] * ext];
    const b: V2 = [w.b[0] + n[0] * off + u[0] * ext, w.b[1] + n[1] * off + u[1] * ext];
    out.quad([a[0], 0.01, a[1]], [b[0], 0.01, b[1]], [b[0], BAND, b[1]], [a[0], BAND, a[1]], rgb, 0.95, 0);
    if (!ground) continue;
    const g = (p: V2): V3 => [p[0] + n[0] * GROUND, 0.012, p[1] + n[1] * GROUND];
    out.quad([a[0], 0.012, a[1]], [b[0], 0.012, b[1]], g(b), g(a), rgb, 0.6, 0);
  }
}

/** The room floors of the rooms given, a little above the floor (from the floor's own triangles). */
export function pushRooms(out: Tris, geo: FloorViewLike["geo"], rooms: Map<string, { colour: RGB }>): void {
  const src = geo.floor.getAttribute("position");
  for (const r of geo.roomTris) {
    const c = rooms.get(r.roomId);
    if (!c) continue;
    for (let v = r.start * 3; v < r.end * 3; v++) out.vert([src.getX(v), 0.008, src.getZ(v)], c.colour, 0.26);
  }
}

/** A flat ring round (x, z). */
export function pushRing(out: Tris, x: number, z: number, r: number, width: number, rgb: RGB, alpha = 1, sides = 32): void {
  for (let i = 0; i < sides; i++) {
    const a0 = (i / sides) * Math.PI * 2;
    const a1 = ((i + 1) / sides) * Math.PI * 2;
    const p = (a: number, rr: number): V3 => [x + Math.cos(a) * rr, 0.02, z + Math.sin(a) * rr];
    out.quad(p(a0, r - width), p(a1, r - width), p(a1, r), p(a0, r), rgb, alpha, alpha);
  }
}

type Part = { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; floorId: string; group: THREE.Group; strength: () => number };

/** The alarm map in the viewer: per floor a mesh of the steady parts and one of the pulsing ones, and the ripples. */
export class AlarmDraw {
  private readonly lib: AlarmLib;
  private readonly viewer: AlarmViewer;
  private parts: Part[] = [];
  private sig = "";
  private frame = 0;
  private k = 1;
  /** Where the ripples are in their run (0-1). */
  private p = 0;
  private ripples: THREE.Mesh[] = [];
  private readonly still: boolean;

  constructor(lib: AlarmLib, viewer: AlarmViewer, reducedMotion: boolean) {
    this.lib = lib;
    this.viewer = viewer;
    this.still = reducedMotion;
  }

  /** How much of a floor shows (its fade while floors open and close). */
  private shown(floorId: string): number {
    const fv = this.viewer.floorMap.get(floorId);
    if (!fv || !fv.group.visible) return 0;
    const open = this.viewer.floorId;
    if (open && open !== floorId) return 0;
    return typeof fv.o === "number" ? Math.max(0, Math.min(1, fv.o)) : 1;
  }

  private attached(): boolean {
    return this.parts.every((p) => this.viewer.floorMap.get(p.floorId)?.group === p.group && p.mesh.parent === p.group);
  }

  /**
   * One mesh in its floor's group, its strength read as it is drawn (times the floor's fade). `xray`: a faint twin
   * drawn without the depth test, so a ring behind a wall or a bed still shows a little.
   */
  private add(floorId: string, t: Tris, strength: () => number, at?: V3, xray = false): THREE.Mesh | null {
    const fv = this.viewer.floorMap.get(floorId);
    if (!fv || !t.count) return null;
    const g = new this.lib.BufferGeometry();
    g.setAttribute("position", new this.lib.Float32BufferAttribute(t.pos, 3));
    g.setAttribute("color", new this.lib.Float32BufferAttribute(t.col, 4));
    const mat = new this.lib.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: this.lib.DoubleSide, forceSinglePass: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const mesh = new this.lib.Mesh(g, mat);
    mesh.name = "fp3d-alarm-map";
    mesh.frustumCulled = false;
    mesh.renderOrder = 5;
    if (at) mesh.position.set(at[0], at[1], at[2]);
    mesh.onBeforeRender = () => {
      mat.opacity = strength() * this.shown(floorId);
    };
    if (xray) {
      const ghostMat = mat.clone();
      ghostMat.depthTest = false;
      const ghost = new this.lib.Mesh(g, ghostMat);
      ghost.frustumCulled = false;
      ghost.renderOrder = 4;
      ghost.onBeforeRender = () => {
        ghostMat.opacity = XRAY * strength() * this.shown(floorId);
      };
      mesh.add(ghost);
      mesh.userData.ghostMat = ghostMat;
    }
    fv.group.add(mesh);
    this.parts.push({ mesh, mat, floorId, group: fv.group, strength });
    return mesh;
  }

  /** Draws the scene (again only when it or the floors changed). */
  draw(scene: AlarmScene | null, sig: string): void {
    if (scene && sig === this.sig && this.attached()) return;
    this.clear();
    if (!scene) return;
    this.sig = sig;
    const floors = [...this.viewer.floorMap.values()];
    const lowest = floors.reduce<FloorViewLike | null>((lo, f) => (!lo || (f.floor.elevation ?? 0) < (lo.floor.elevation ?? 0) ? f : lo), null);
    const ripples: AlarmRing[] = [];
    for (const fv of floors) {
      const steady = new Tris();
      const pulsing = new Tris();
      const rings = new Tris();
      const alarmRings = new Tris();
      if (scene.colour) pushOutline(scene.pulse ? pulsing : steady, fv.geo.walls2d, scene.colour, fv === lowest);
      const film = (pulse: boolean) => new Map([...scene.rooms].filter(([, r]) => r.pulse === pulse));
      pushRooms(steady, fv.geo, film(false));
      pushRooms(pulsing, fv.geo, film(true));
      for (const r of scene.rings) {
        if (r.floorId !== fv.floor.id) continue;
        if (r.tone === "triggered") {
          pushRing(alarmRings, r.x, r.z, 0.42, 0.09, ALARM_RED);
          ripples.push(r);
        } else pushRing(rings, r.x, r.z, r.tone === "active" ? 0.3 : 0.36, 0.07, TONE[r.tone], r.tone === "unavailable" ? 0.75 : 1);
      }
      this.add(fv.floor.id, steady, () => 1);
      this.add(fv.floor.id, pulsing, () => 0.4 + 0.6 * this.k);
      this.add(fv.floor.id, rings, () => 1, undefined, true);
      this.add(fv.floor.id, alarmRings, () => 0.4 + 0.6 * this.k, undefined, true);
    }
    // the ripple: a ring drawn round its own middle, so it grows by its scale (set each frame by the pulse)
    for (const r of ripples) {
      const t = new Tris();
      pushRing(t, 0, 0, 1, 0.06, ALARM_RED);
      const mesh = this.add(r.floorId, t, () => (this.still ? 0.55 : ripple(this.p).alpha), [r.x, 0.005, r.z], true);
      if (mesh) this.ripples.push(mesh);
    }
    this.grow();
    this.viewer.invalidate();
    this.animate(scene.pulse || ripples.length > 0 || [...scene.rooms.values()].some((r) => r.pulse));
  }

  /** The pulse runs frame by frame only while something pulses (and the user has not asked for less motion). */
  private animate(on: boolean): void {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.k = 1;
    if (!on || this.still) return;
    const tick = (now: number) => {
      this.k = swell(now);
      this.p = (now % RIPPLE_MS) / RIPPLE_MS;
      this.grow();
      this.viewer.invalidate();
      this.frame = requestAnimationFrame(tick);
    };
    this.frame = requestAnimationFrame(tick);
  }

  private grow(): void {
    const s = this.still ? 0.9 : ripple(this.p).scale;
    for (const m of this.ripples) m.scale.set(s, 1, s);
  }

  private clear(): void {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    for (const p of this.parts) {
      p.group.remove(p.mesh);
      p.mesh.geometry.dispose();
      p.mat.dispose();
      (p.mesh.userData.ghostMat as THREE.Material | undefined)?.dispose();
    }
    if (this.parts.length) this.viewer.invalidate();
    this.parts = [];
    this.ripples = [];
    this.sig = "";
  }

  dispose(): void {
    this.clear();
  }
}
