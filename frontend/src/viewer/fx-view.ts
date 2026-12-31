// Small live effects in 3D (#622): a puddle with a ripple at a wet leak sensor, a burst of rings at an event entity's
// pin when a new event fires, a ring per step at an Assist satellite, a pulse on the frame of a door whose lock is
// jammed or locked while the door stands open. The specs come from the view (live-fx.ts FxSpec); the curves are
// live-fx.ts's. Shared geometries, one small material per effect; a frame only scales, turns and fades what is there
// (no new objects). With reduced motion (`still`) nothing moves: the puddle and the rings stand, a burst is left out.
// Run 26 speed: a lazy chunk of the main bundle (home-3d-fx-view-<hash>.js), loaded by the 3D view the first time a plan
// has an effect to show; three.js is lent by the 3D bundle (its `funLib`), so the chunk carries no copy of it.

import type * as THREE from "three";
import type { BufferGeometry, Group, Mesh, MeshBasicMaterial } from "three";
import { LOCK_COLOURS, type FxSpec } from "../live-fx.ts";
import { assistRing, ASSIST_COLOURS, BURST_RINGS, BURST_TIME, burstRing, eventFired, fxSig, lockPulse, puddleRadius, rippleAt } from "../fx-curves.ts";

/** The three.js classes the effects need, lent by the 3D bundle (its `funLib`). */
export type FxLib = Pick<typeof THREE, "Group" | "Mesh" | "MeshBasicMaterial" | "BufferGeometry" | "BufferAttribute" | "RingGeometry" | "CircleGeometry"> & { DoubleSide: typeof THREE.DoubleSide };

/** What a floor of the view lends the effects: its plan heights, its group and how far it has faded in. */
export interface FxFloor {
  floor: { id: string; cut_height: number; height: number };
  group: Group;
  o: number;
}

interface Fx {
  spec: FxSpec;
  group: Group;
  /** The effect's meshes and their own materials, in a fixed order per kind (see make). */
  meshes: Mesh[];
  mats: MeshBasicMaterial[];
  /** Its own geometry (a puddle's outline), else null: the shared ones. */
  own: BufferGeometry | null;
  /** A burst's start (ms, the frame clock), -1 while none runs. */
  start: number;
  /** Where its time began (ms): a step of an Assist satellite, a lock's warning. */
  since: number;
  /** Its own offset in time (s), so two puddles do not ripple in step. */
  seed: number;
  y: number;
}

/** A satellite's ring radius (m) and a lock pulse's (m). */
const ASSIST_R = 0.2;
const LOCK_R = 0.12;
const PUDDLE_COLOUR = 0x3d9bff;

let shared: { flat: BufferGeometry; arc: BufferGeometry; upright: BufferGeometry; dot: BufferGeometry } | null = null;

/** The unit rings (radius 1) every effect shares: lying flat, a short arc lying flat, standing upright facing +z; a dot. */
function geos(L: FxLib): NonNullable<typeof shared> {
  if (!shared) {
    const flat = new L.RingGeometry(0.9, 1, 48);
    flat.rotateX(-Math.PI / 2);
    const arc = new L.RingGeometry(0.84, 1, 20, 1, 0, Math.PI * 0.55);
    arc.rotateX(-Math.PI / 2);
    const upright = new L.RingGeometry(0.86, 1, 40);
    const dot = new L.CircleGeometry(1, 24);
    shared = { flat, arc, upright, dot };
  }
  return shared;
}

/** A small number from an id (0 to 1), steady between visits. */
function hash01(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  return (h >>> 0) / 4294967296;
}

/**
 * A puddle at radius 1: a round blob with a few soft lobes of its own (from its id), lying flat, as a fan of triangles
 * from its middle (the outline is star-shaped about it, so no triangulation is needed).
 */
function puddleGeometry(L: FxLib, seed: number): BufferGeometry {
  const n = 40;
  const a = seed * Math.PI * 2;
  const pos = new Float32Array((n + 1) * 3);
  const index: number[] = [];
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2;
    const r = 1 + 0.12 * Math.sin(3 * t + a) + 0.07 * Math.sin(5 * t + 2.3 * a) + 0.05 * Math.cos(2 * t + 4.1 * a);
    pos[(i + 1) * 3] = Math.cos(t) * r;
    pos[(i + 1) * 3 + 2] = Math.sin(t) * r;
    index.push(0, i + 1, ((i + 1) % n) + 1);
  }
  const g = new L.BufferGeometry();
  g.setAttribute("position", new L.BufferAttribute(pos, 3));
  g.setIndex(index);
  return g;
}

function material(L: FxLib, colour: number, opacity: number): MeshBasicMaterial {
  return new L.MeshBasicMaterial({ color: colour, transparent: true, opacity, depthWrite: false, side: L.DoubleSide, forceSinglePass: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
}

/** The room effects of #627 (env-fx.ts, a lazy chunk): the viewer steps them on the same frames (viewer3d.ts fxExtra). */
export interface FxExtra {
  step(now: number, floors: ReadonlyMap<string, FxFloor>, cutWalls: boolean, still: boolean): boolean;
  detach(): void;
  dispose(): void;
}

export class LiveFx {
  private readonly lib: FxLib;

  constructor(lib: FxLib) {
    this.lib = lib;
  }

  private fx = new Map<string, Fx>();
  private sig = "";
  /** Each event entity's last time stamp seen (ms): a newer, recent one fires a burst. Kept over specs. */
  private seen = new Map<string, number>();

  get size(): number {
    return this.fx.size;
  }

  /**
   * The effects as they are now (view3d.ts): built where new, rebuilt where they changed, dropped where gone. An event
   * entity whose time stamp moved on to a recent one starts a burst at the next frame.
   */
  set(specs: readonly FxSpec[], now = Date.now()): void {
    for (const s of specs) {
      if (s.kind !== "event") continue;
      const prev = this.seen.get(s.id);
      this.seen.set(s.id, s.at);
      if (eventFired(prev, s.at, now)) {
        const f = this.fx.get(s.id);
        if (f) f.start = 0;
        else this.pendingBursts.add(s.id);
      }
    }
    const sig = fxSig(specs);
    if (sig === this.sig && !this.pendingBursts.size) return;
    this.sig = sig;
    const keep = new Set<string>();
    for (const s of specs) {
      keep.add(s.id);
      const cur = this.fx.get(s.id);
      if (cur && sameSpec(cur.spec, s)) {
        cur.spec = s;
        continue;
      }
      if (cur) this.drop(cur);
      const f = make(this.lib, s);
      // a lock or satellite that only changed its step keeps its clock running
      f.since = cur && cur.spec.kind === s.kind ? cur.since : 0;
      if (this.pendingBursts.delete(s.id)) f.start = 0;
      this.fx.set(s.id, f);
    }
    for (const [id, f] of this.fx) {
      if (keep.has(id)) continue;
      this.drop(f);
      this.fx.delete(id);
    }
    for (const id of this.seen.keys()) if (!keep.has(id)) this.seen.delete(id);
    this.pendingBursts.clear();
  }

  private pendingBursts = new Set<string>();

  /**
   * One frame: each effect into its floor's group (left out above cut walls), scaled, turned and faded for `now` (ms).
   * True while something moves (a ripple, a burst, a ring): the view keeps the slow frames of turning fans coming.
   */
  step(now: number, floors: ReadonlyMap<string, FxFloor>, cutWalls: boolean, still: boolean): boolean {
    if (!this.fx.size) return false;
    let moving = false;
    const wall = Date.now();
    for (const f of this.fx.values()) {
      const s = f.spec;
      const fv = floors.get(s.floorId);
      if (!fv) {
        f.group.removeFromParent();
        continue;
      }
      if (f.group.parent !== fv.group) fv.group.add(f.group);
      f.group.visible = fv.o > 0.02 && !(cutWalls && f.y > Math.min(fv.floor.cut_height, fv.floor.height));
      if (!f.group.visible) continue;
      if (f.start === 0) f.start = now;
      if (f.since === 0) f.since = now;
      const fade = Math.min(1, fv.o);
      const t = (now - f.since) / 1000 + f.seed;
      switch (s.kind) {
        case "leak": {
          // the puddle spreads from when the sensor turned wet; a ripple runs out from its middle like a drip
          const R = puddleRadius((wall - s.since) / 1000);
          f.meshes[0].scale.set(R, 1, R);
          f.mats[0].opacity = 0.42 * fade;
          const rip = rippleAt(t);
          f.meshes[1].visible = !still;
          f.meshes[1].scale.setScalar(R * rip.r);
          f.mats[1].opacity = 0.75 * rip.alpha * fade;
          if (!still) moving = true;
          break;
        }
        case "event": {
          // a burst of rings at the pin when a new event fires; none with reduced motion (the pin and the list say it)
          const age = f.start > 0 ? (now - f.start) / 1000 : -1;
          const on = !still && age >= 0 && age < BURST_TIME;
          if (!on) f.start = -1;
          for (let i = 0; i < BURST_RINGS; i++) {
            const ring = on ? burstRing(age, i) : null;
            f.meshes[i].visible = !!ring;
            if (ring) {
              f.meshes[i].scale.setScalar(ring.r);
              f.mats[i].opacity = 0.9 * ring.alpha * fade;
            }
          }
          if (on) moving = true;
          break;
        }
        case "assist": {
          // a ring per step: it breathes while listening, an arc goes round while processing, rings go out while responding
          const ring = assistRing(s.stage, t, still);
          const arc = s.stage === "processing" && !still;
          f.meshes[0].visible = !arc;
          f.meshes[1].visible = arc;
          const m = arc ? f.meshes[1] : f.meshes[0];
          m.scale.setScalar(ASSIST_R * ring.r);
          m.rotation.y = ring.turn;
          f.mats[arc ? 1 : 0].opacity = ring.alpha * fade;
          // a faint steady ring under the arc, so the satellite's place reads while it thinks
          f.meshes[2].visible = arc;
          f.mats[2].opacity = 0.25 * fade;
          if (!still) moving = true;
          break;
        }
        case "lock": {
          // a warning lock: a glow on the door frame beats and a ring goes out from it; standing still with reduced motion
          const p = lockPulse(t);
          f.mats[0].opacity = (still ? 0.8 : 0.35 + 0.55 * p.beat) * fade;
          f.meshes[1].visible = !still;
          f.meshes[1].scale.setScalar(LOCK_R * (0.5 + 1.2 * p.r));
          f.mats[1].opacity = 0.85 * p.alpha * fade;
          if (!still) moving = true;
          break;
        }
      }
    }
    return moving;
  }

  /** Takes every effect out of the scene (the floors are cleared); the next step puts back those whose floor stays. */
  detach(): void {
    for (const f of this.fx.values()) f.group.removeFromParent();
  }

  dispose(): void {
    for (const f of this.fx.values()) this.drop(f);
    this.fx.clear();
    this.seen.clear();
    this.sig = "";
  }

  private drop(f: Fx): void {
    f.group.removeFromParent();
    for (const m of f.mats) m.dispose();
    f.own?.dispose();
  }
}

/** Whether an effect can stay as it is for a new spec: the same kind, place and look (a puddle's start may move). */
function sameSpec(a: FxSpec, b: FxSpec): boolean {
  if (a.kind !== b.kind || a.floorId !== b.floorId || a.x !== b.x || a.z !== b.z) return false;
  if (a.kind === "assist" && b.kind === "assist") return a.stage === b.stage && a.y === b.y;
  if (a.kind === "lock" && b.kind === "lock") return a.look === b.look && a.y === b.y && a.theta === b.theta;
  if (a.kind === "event" && b.kind === "event") return a.colour === b.colour && a.y === b.y;
  return true;
}

/** An effect's group and meshes for its spec. */
function make(L: FxLib, s: FxSpec): Fx {
  const g = geos(L);
  const group = new L.Group();
  const meshes: Mesh[] = [];
  const mats: MeshBasicMaterial[] = [];
  let own: BufferGeometry | null = null;
  const add = (geo: BufferGeometry, mat: MeshBasicMaterial, order: number) => {
    const m = new L.Mesh(geo, mat);
    m.renderOrder = order;
    m.frustumCulled = false;
    meshes.push(m);
    mats.push(mat);
    group.add(m);
    return m;
  };
  const seed = hash01(s.id) * 7;
  let y = 0;
  switch (s.kind) {
    case "leak":
      // just above the floor: a flat blob of water and a ripple ring on it
      own = puddleGeometry(L, hash01(s.id));
      add(own, material(L, PUDDLE_COLOUR, 0.42), 3);
      add(g.flat, material(L, 0xbfe4ff, 0), 4).position.y = 0.002;
      group.position.set(s.x, 0.012, s.z);
      break;
    case "event": {
      for (let i = 0; i < BURST_RINGS; i++) add(g.flat, material(L, s.colour, 0), 6).visible = false;
      y = s.y;
      group.position.set(s.x, s.y, s.z);
      break;
    }
    case "assist": {
      const c = ASSIST_COLOURS[s.stage];
      add(g.flat, material(L, c, 0.8), 6);
      add(g.arc, material(L, c, 0.9), 6);
      add(g.flat, material(L, c, 0.25), 5).scale.setScalar(ASSIST_R);
      y = s.y;
      group.position.set(s.x, s.y, s.z);
      break;
    }
    case "lock": {
      const c = LOCK_COLOURS[s.look];
      add(g.dot, material(L, c, 0.8), 6).scale.setScalar(0.045);
      add(g.upright, material(L, c, 0), 6);
      y = s.y;
      group.position.set(s.x, s.y, s.z);
      group.rotation.y = s.theta;
      break;
    }
  }
  return { spec: s, group, meshes, mats, own, start: -1, since: 0, seed, y };
}
