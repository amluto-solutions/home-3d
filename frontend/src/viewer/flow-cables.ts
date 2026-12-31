// The power flow's cables in 3D (#871). A lazy chunk of the main bundle, loaded when the flow is switched on; three.js is
// lent by the 3D bundle (its `funLib`). Other than the glowing lines a module draws, a cable is as wide on the screen as it
// needs to be to be seen from afar, has a dark edge, and lies over the whole house: walls, roof and furniture never hide it.
//
// Light runs from the source to the user in drops with a bright head and a tail; each keeps the colour of the one source
// it stands for (sun, battery, grid), in the shares they give. Thickness and pace come from the watts (flow-style.ts).
// Cables on one way lie beside each other, as far apart as the picture needs it (cable-lanes.ts); the feed between two
// boards wears a light rim.

import type * as THREE from "three";
import type { BufferGeometry, Camera, Group, Mesh, Object3D, ShaderMaterial } from "three";
import type { SourceMix } from "../power-tree.ts";
import { FLOW_COLORS } from "../flow-colors.ts";
import { CABLE_IDLE, CABLE_PX, cableHalf, cableLevel, cableSize, laneMetres, MAIN_W, MIX_PARTS, mixDrops, type CableLine } from "./flow-style.ts";

export type CableLib = Pick<typeof THREE, "Group" | "Mesh" | "BufferGeometry" | "Float32BufferAttribute" | "ShaderMaterial" | "Vector2" | "Vector3"> & { DoubleSide: typeof THREE.DoubleSide };

/** One straight piece of a cable (floor coordinates), its power and whose it is. */
export interface CablePiece {
  floorId: string;
  a: readonly [number, number, number];
  b: readonly [number, number, number];
  dist: number;
  power: number;
  mix: SourceMix;
  /** Seconds → metres along the cable, continuous when the power changes (viewer3d.ts setFlows). */
  speed: number;
  offset: number;
  /** How far each end stands beside its way (px, along the plan's x and z). */
  oa?: readonly [number, number];
  ob?: readonly [number, number];
  /** It joins two boards. */
  feed?: boolean;
  /** How much of it shows at its ends (0..1): it fades where it leaves an open room. */
  sa?: number;
  sb?: number;
  /** An end that goes on on another floor, at this height there: floors pulled apart keep their cables whole. */
  ja?: { floorId: string; y: number };
  jb?: { floorId: string; y: number };
}

/** What a floor of the view lends. */
export interface CableFloor {
  floor: { id: string };
  group: Object3D;
  o: number;
}

const f = (n: number) => n.toFixed(2);
/** Two drops of light are at least this far apart (px), in steps of the metres below. */
const APART_PX = 24;
const STEPS = [0.35, 0.5, 0.7, 1, 1.4, 2, 2.8, 4, 5.6, 8];
/** How long a cable takes to its new thickness (ms), and the whole flow to come and go. */
const EASE_MS = 350;
const FADE_MS = 520;

/** Metres between two drops of light so that they stay apart on the screen; the step in use stays until it is clearly wrong. */
export function dropGap(pxPerMetre: number, had: number): number {
  const fits = (s: number, slack: number) => s * pxPerMetre >= APART_PX * slack;
  if (had && fits(had, 0.85) && !fits(STEPS[STEPS.indexOf(had) - 1] ?? 0, 1.2)) return had;
  return STEPS.find((s) => fits(s, 1)) ?? STEPS[STEPS.length - 1]!;
}

const VERT = `
attribute vec3 cA;
attribute vec3 cB;
attribute vec4 cKind; // end 0/1, side -1/1, line 3 / rim 2 / edge 1 / core 0, level (under 0: rests)
attribute vec4 cRun;  // metres from the source at a, length, speed, offset
attribute vec4 cMix;  // the sources of its drops (four digits to base 4), -, how much of it shows here, a feed
attribute vec4 cLane; // beside its way at a and at b (px)
uniform vec2 uRes;
uniform float uPx;
uniform float uTime;
uniform vec2 uLane;
varying vec2 vAt;
varying vec4 vForm;   // length, half width (px), edge, rests
varying vec4 vMix;
varying vec2 vDist;   // metres over w, 1 over w: straight on the screen, right in depth
varying float vPull;
void main() {
  vec4 a = modelViewMatrix * vec4(cA + vec3(cLane.x * uLane.x, 0.0, cLane.y * uLane.y), 1.0);
  vec4 b = modelViewMatrix * vec4(cB + vec3(cLane.z * uLane.x, 0.0, cLane.w * uLane.y), 1.0);
  // only a feed has a rim
  if (cKind.z > 1.5 && (cMix.w < 0.5 || cKind.w <= 0.0)) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  // what lies behind the eye is cut off at the nearest plane
  float near = -0.12;
  float ta = 0.0, tb = 1.0;
  if (a.z > near && b.z > near) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  if (a.z > near) ta = (near - a.z) / (b.z - a.z);
  if (b.z > near) tb = (near - a.z) / (b.z - a.z);
  vec4 ca = projectionMatrix * vec4(mix(a.xyz, b.xyz, ta), 1.0);
  vec4 cb = projectionMatrix * vec4(mix(a.xyz, b.xyz, tb), 1.0);
  vec2 pa = ca.xy / ca.w * 0.5 * uRes;
  vec2 pb = cb.xy / cb.w * 0.5 * uRes;
  float len = length(pb - pa);
  vec2 dir = len > 0.01 ? (pb - pa) / len : vec2(1.0, 0.0);
  vec2 nor = vec2(-dir.y, dir.x);
  float w = mix(ca.w, cb.w, cKind.x);
  float metre = projectionMatrix[1][1] * uRes.y * 0.5 / w;
  float level = max(0.0, cKind.w);
  float rests = step(cKind.w, 0.0);
  float width = mix(${f(CABLE_PX.thin)} + ${f(CABLE_PX.thicker)} * level, ${f(CABLE_PX.idle)}, rests) * uPx;
  float halfW = width * 0.5 + (min(cKind.z, 1.0) * ${f(CABLE_PX.edge)} * mix(1.0, 0.5, rests) + step(1.5, cKind.z) * ${f(CABLE_PX.rim)} + step(2.5, cKind.z) * ${f(CABLE_PX.out)}) * uPx;
  float reach = halfW + 1.0;
  float along = mix(-reach, len + reach, cKind.x);
  vec2 p = pa + dir * along + nor * cKind.y * reach;
  vAt = vec2(along, cKind.y * reach);
  vForm = vec4(len, halfW, cKind.z, rests);
  vMix = cMix;
  float d = cRun.x + cRun.y * mix(ta, tb, cKind.x) + (along - len * cKind.x) / metre - uTime * cRun.z - cRun.w;
  vDist = vec2(d, 1.0) / w;
  vPull = 1.0 / metre * w;
  gl_Position = vec4(p / (0.5 * uRes), 0.0, 1.0);
}`;

const FRAG = `
precision highp float;
uniform float uOn;
uniform float uGap;
uniform vec3 uSun;
uniform vec3 uBattery;
uniform vec3 uGrid;
varying vec2 vAt;
varying vec4 vForm;
varying vec4 vMix;
varying vec2 vDist;
varying float vPull;
void main() {
  float over = max(max(-vAt.x, vAt.x - vForm.x), 0.0);
  float away = length(vec2(over, vAt.y));
  float a = clamp(vForm.y - away + 0.5, 0.0, 1.0);
  if (a <= 0.0) discard;
  vec3 col = vec3(0.015, 0.03, 0.07);
  if (vForm.z > 2.5) a *= 0.86;
  else if (vForm.z > 1.5) col = vec3(0.9, 0.95, 1.0);
  else if (vForm.z > 0.5) a *= vMix.w > 0.5 ? 1.0 : mix(0.86, 0.35, vForm.w);
  else {
    // the middle runs ahead of the edges: every drop is an arrow head, plain on a still picture as well
    float run = (vDist.x / vDist.y + abs(vAt.y) * vPull * vDist.y * 0.9) / uGap;
    float ph = fract(run);
    float pick = mod(floor(floor(vMix.x + 0.5) / pow(4.0, mod(floor(run), ${f(MIX_PARTS)})) + 0.001), 4.0);
    vec3 own = pick < 0.5 ? uSun : (pick < 1.5 ? uBattery : uGrid);
    float glow = exp((ph - 1.0) * 4.2);
    col = mix(own * 0.66, mix(own, vec3(1.0), 0.62), glow);
    col = mix(col, own * 0.7, vForm.w);
    a *= mix(1.0, 0.55, vForm.w);
  }
  gl_FragColor = vec4(col, a * uOn * vMix.z);
}`;

/** The digit of a source in the shader. */
const SOURCE_NO = { solar: 0, battery: 1, grid: 2 };

/** A piece is drawn once a layer: the line round its rim, its rim (a feed only), its dark edge, its core. */
const LAYERS = 4;
const layers = (i: number, n: number) => [i, n + i, 2 * n + i, 3 * n + i];

interface Laid {
  /** three.js draws group by group: this one after the roof's. */
  over: Group;
  mesh: Mesh;
  /** The thickness of each piece now and where it goes. */
  now: Float32Array;
  to: Float32Array;
  key: string;
  list: CablePiece[];
  /** How far the floors it goes on to are away now. */
  apart: string;
}

export class FlowCables {
  private readonly lib: CableLib;
  private readonly laid = new Map<string, Laid>();
  private pieces: CablePiece[] = [];
  private fade = 0;
  private gap = 0;
  /** How large they are drawn now. */
  private size = 1;
  /** What a px beside its way is now (m, along x and z). */
  lane: readonly [number, number] = [0, 0];
  private readonly shared;

  constructor(lib: CableLib) {
    this.lib = lib;
    const colour = (c: readonly [number, number, number]) => ({ value: new lib.Vector3(...c) });
    this.shared = { uTime: { value: 0 }, uRes: { value: new lib.Vector2(1, 1) }, uPx: { value: 1 }, uGap: { value: 1 }, uLane: { value: new lib.Vector2() }, uSun: colour(FLOW_COLORS.solar), uBattery: colour(FLOW_COLORS.battery), uGrid: colour(FLOW_COLORS.grid) };
  }

  /** The cables from now on; none: the ones there fade away. */
  set(pieces: CablePiece[]): void {
    this.pieces = pieces;
    if (!pieces.length) return;
    const by = new Map<string, CablePiece[]>();
    for (const p of pieces) by.set(p.floorId, [...(by.get(p.floorId) ?? []), p]);
    for (const [id, l] of this.laid) if (!by.has(id)) this.drop(id, l);
    for (const [id, list] of by) this.lay(id, list);
  }

  get shown(): boolean {
    return this.pieces.length > 0 || this.fade > 0;
  }

  private drop(id: string, l: Laid): void {
    l.over.removeFromParent();
    l.mesh.geometry.dispose();
    (l.mesh.material as ShaderMaterial).dispose();
    this.laid.delete(id);
  }

  private lay(id: string, list: CablePiece[]): void {
    const { lib } = this;
    const n = list.length;
    // the thickest last: a trunk lies over the branches that leave it, and a feed over all
    list.sort((x, y) => Number(!!x.feed) - Number(!!y.feed) || x.power - y.power);
    const feeds = list.findIndex((p) => p.feed);
    const key = list.map((p) => `${p.a}>${p.b}${p.feed ? "f" : ""}`).join("|");
    const had = this.laid.get(id);
    const same = had?.key === key;
    const to = new Float32Array(list.map((p) => (p.power < CABLE_IDLE ? -1 : Math.max(0.001, cableLevel(p.power)))));
    const mesh = had?.mesh ?? new lib.Mesh(new lib.BufferGeometry(), this.material());
    const over = had?.over ?? new lib.Group();
    if (!had) over.renderOrder = 60;
    over.add(mesh);
    if (!same) {
      const g: BufferGeometry = new lib.BufferGeometry();
      const v = n * LAYERS * 4;
      for (const [name, size] of [["cA", 3], ["cB", 3], ["cKind", 4], ["cRun", 4], ["cMix", 4], ["cLane", 4]] as const) g.setAttribute(name, new lib.Float32BufferAttribute(new Float32Array(v * size), size));
      // all edges first, then all cores: the dark edge of one cable never cuts another; then the feeds with their rims
      const index: number[] = [];
      const cut = feeds < 0 ? n : feeds;
      for (const [from, to, first] of [[0, cut, 2], [cut, n, 0]] as const) for (let l = first; l < LAYERS; l++) for (let i = from, q = l * n + i; i < to; i++, q++) index.push(q * 4, q * 4 + 1, q * 4 + 2, q * 4, q * 4 + 2, q * 4 + 3);
      g.setIndex(index);
      mesh.geometry.dispose();
      mesh.geometry = g;
      mesh.frustumCulled = false;
      mesh.name = "power-flow";
    }
    // a cable that is new starts as thin as one at rest
    const before = new Map(had ? had.key.split("|").map((k, i) => [k, had.now[i]!]) : []);
    const now = new Float32Array(list.map((p, i) => (to[i]! < 0 ? -1 : Math.max(0.001, before.get(`${p.a}>${p.b}${p.feed ? "f" : ""}`) ?? to[i]!))));
    const l: Laid = { over, mesh, now, to, key, list, apart: "" };
    this.laid.set(id, l);
    const g = mesh.geometry;
    const at = (name: string) => g.getAttribute(name).array as Float32Array;
    const [A, B, R, M, L] = [at("cA"), at("cB"), at("cRun"), at("cMix"), at("cLane")];
    list.forEach((p, i) => {
      const len = Math.hypot(p.b[0] - p.a[0], p.b[1] - p.a[1], p.b[2] - p.a[2]);
      const moving = p.power >= CABLE_IDLE;
      const code = mixDrops(p.mix).reduce((c, s, k) => c + SOURCE_NO[s] * 4 ** k, 0);
      for (const q of layers(i, n))
        for (let k = 0; k < 4; k++) {
          const v = q * 4 + k;
          A.set(p.a, v * 3);
          B.set(p.b, v * 3);
          R.set([p.dist, len, moving ? p.speed : 0, moving ? p.offset : 0], v * 4);
          M.set([code, 0, (k === 1 || k === 2 ? p.sb : p.sa) ?? 1, p.feed ? 1 : 0], v * 4);
          L.set([...(p.oa ?? [0, 0]), ...(p.ob ?? [0, 0])], v * 4);
        }
    });
    for (const name of ["cA", "cB", "cRun", "cMix", "cLane"]) g.getAttribute(name).needsUpdate = true;
    this.widths(l);
  }

  private widths(l: Laid): void {
    const attr = l.mesh.geometry.getAttribute("cKind");
    const K = attr.array as Float32Array;
    const n = l.now.length;
    for (let q = 0; q < n * LAYERS; q++) for (let k = 0; k < 4; k++) K.set([k === 1 || k === 2 ? 1 : 0, k > 1 ? 1 : -1, LAYERS - 1 - Math.floor(q / n), l.now[q % n]!], (q * 4 + k) * 4);
    attr.needsUpdate = true;
  }

  private material(): ShaderMaterial {
    const m = new this.lib.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { ...this.shared, uOn: { value: 0 } }, transparent: true, depthTest: false, depthWrite: false, side: this.lib.DoubleSide, forceSinglePass: true });
    // the quiet that lies over the house leaves it alone (focus.ts)
    m.userData.fp3dFocus = true;
    return m;
  }

  /**
   * Every frame: the cables ride on their floors and ease to their new thickness. Whether something still changes (the
   * running light alone does not count).
   */
  step(dt: number, seconds: number, still: boolean, floors: ReadonlyMap<string, CableFloor>, view: { w: number; h: number; ratio: number; pxPerMetre: number; theta: number; phi: number }): boolean {
    if (!this.shown) return false;
    const s = this.shared;
    s.uTime.value = still ? 0 : seconds;
    s.uRes.value.set(view.w * view.ratio, view.h * view.ratio);
    this.size = cableSize(view.pxPerMetre);
    s.uPx.value = view.ratio * this.size;
    s.uGap.value = this.gap = dropGap(view.pxPerMetre, this.gap);
    this.lane = laneMetres(view.pxPerMetre, view.theta, view.phi);
    s.uLane.value.set(...this.lane);
    const want = this.pieces.length ? 1 : 0;
    this.fade = still ? want : want ? Math.min(1, this.fade + dt / FADE_MS) : Math.max(0, this.fade - dt / FADE_MS);
    const k = still ? 1 : 1 - Math.exp(-dt / EASE_MS);
    let easing = false;
    for (const [id, l] of this.laid) {
      const fv = floors.get(id);
      if (!fv || !this.fade) {
        if (!this.fade) this.drop(id, l);
        else l.over.removeFromParent();
        continue;
      }
      if (l.over.parent !== fv.group) fv.group.add(l.over);
      // the floors under an open one are only hinted at: their cables would lie over it
      const seen = Math.min(1, Math.max(0, (fv.o - 0.5) * 2));
      (l.mesh.material as ShaderMaterial).uniforms.uOn!.value = seen * this.fade * this.fade * (3 - 2 * this.fade);
      l.mesh.visible = seen > 0;
      this.join(l, floors, fv.group.position.y);
      let moved = false;
      for (let i = 0; i < l.now.length; i++) {
        const d = l.to[i]! - l.now[i]!;
        if (!d) continue;
        moved = true;
        l.now[i] = Math.abs(d) < 0.004 ? l.to[i]! : l.now[i]! + d * k;
      }
      if (moved) this.widths(l), (easing = true);
    }
    return easing || this.fade !== want;
  }

  /** The ends that go on on another floor follow it: up a wall there is no gap, however far apart the floors are pulled. */
  private join(l: Laid, floors: ReadonlyMap<string, CableFloor>, here: number): void {
    const ends = l.list.flatMap((p, i) => (["ja", "jb"] as const).flatMap((e) => (p[e] && floors.has(p[e].floorId) ? [{ i, e, y: floors.get(p[e].floorId)!.group.position.y + p[e].y - here }] : [])));
    const apart = ends.map((x) => x.y.toFixed(3)).join();
    if (apart === l.apart) return;
    l.apart = apart;
    const n = l.list.length;
    for (const { i, e, y } of ends) {
      const attr = l.mesh.geometry.getAttribute(e === "ja" ? "cA" : "cB");
      for (const q of layers(i, n)) for (let k = 0; k < 4; k++) (attr.array as Float32Array)[(q * 4 + k) * 3 + 1] = y;
      attr.needsUpdate = true;
    }
  }

  /** Where the cables run on the picture now. */
  lines(camera: Camera, w: number, h: number): CableLine[] {
    const out: CableLine[] = [];
    const [a, b] = [new this.lib.Vector3(), new this.lib.Vector3()];
    for (const l of this.laid.values()) {
      if (!l.mesh.visible || !l.over.parent) continue;
      for (const p of l.list) {
        if (p.power < CABLE_IDLE || (p.sa ?? 1) + (p.sb ?? 1) < 0.5) continue;
        for (const [v, at, o] of [[a, p.a, p.oa], [b, p.b, p.ob]] as const) v.set(at[0] + (o?.[0] ?? 0) * this.lane[0], at[1], at[2] + (o?.[1] ?? 0) * this.lane[1]).applyMatrix4(l.mesh.matrixWorld).project(camera);
        if (a.z > 1 || b.z > 1) continue;
        out.push({ x0: ((a.x + 1) / 2) * w, y0: ((1 - a.y) / 2) * h, x1: ((b.x + 1) / 2) * w, y1: ((1 - b.y) / 2) * h, half: cableHalf(p.power, p.feed) * this.size, main: p.feed || p.power >= MAIN_W, feed: p.feed });
      }
    }
    return out;
  }

  dispose(): void {
    for (const [id, l] of this.laid) this.drop(id, l);
    this.pieces = [];
    this.fade = 0;
  }
}
