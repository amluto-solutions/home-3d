// Irrigation zones drawn (#636), in 3D and on the 2D plan. Part of the irrigation chunk (components/irrigation-panel.ts):
// nothing of it loads for a plan without zones. three.js comes from the 3D bundle (passed in); the 2D plan lends a group
// of its SVG (`overlay()`).
//
// Each zone is a tint on its lawn or bed (watering blue, wet deeper blue, ok green, dry amber, without a sensor a faint
// outline), eased from one to the next. While it waters, each sprinkler head of the zone throws drops along true
// ballistic arcs (a rotor's stream turning slowly round, an oscillating sprinkler's fan of jets tilting to and fro with
// an eased swing), and a zone without heads gets a soft spray of mist drops falling over it. The pressure builds and
// falls away eased: the jets grow out and shrink back. Reduced motion: still arcs and a still tint. The frame loop runs
// only while a zone waters or a tint fades; it writes numbers into buffers made once.

import type * as THREE from "three";
import type { Vec2 } from "./model.ts";
import { ballistic, dragFall, flightTime, launchSpeed, LOOK_TINT, smooth, sprayCount, sprayPoints, surfaceAt, type Head, type ZoneLook, type ZoneShape } from "./irrigation.ts";
import { triangulate } from "./radar.ts";

/** The three.js classes the drawing needs, lent by the 3D bundle (its `funLib`). */
export type IrrigationLib = Pick<typeof THREE, "Group" | "Mesh" | "MeshBasicMaterial" | "BufferGeometry" | "Float32BufferAttribute"> & { DoubleSide: typeof THREE.DoubleSide };

interface Viewer3d {
  floorMap: Map<string, { group: THREE.Group; o?: number }>;
  floorId?: string | null;
  invalidate(): void;
}

interface Viewer2d {
  overlay(): { g: SVGGElement; floorId: string | null };
}

/** A zone as the drawing needs it. */
export interface DrawZone {
  id: string;
  shape: ZoneShape;
  heads: Head[];
  look: ZoneLook;
}

type RGB = [number, number, number];

/** Above the lawn or bed (m), so the tint does not flicker into it. */
const LIFT = 0.025;
const EDGE_W = 0.06;
/** A rotor throws flat, an oscillating bar steep; its swing goes this far either side of upright (degrees). */
const ROTOR_ELEV = 24;
const OSC_SWING = 55;
/** The nozzle's height above the ground (m). */
const NOZZLE = 0.25;
/** A rotor turns once round in this time (s); an oscillating bar swings across and back in this time (s). */
const ROTOR_TURN = 26;
const OSC_PERIOD = 14;
/** Drops per jet, and jets per head. */
const DROPS = 34;
const OSC_JETS = 7;
/** A drop's streak: length and width (m). */
const STREAK = 0.15;
const STREAK_W = 0.03;
/** Mist without heads: drops fall from this height (m) at most at this speed (m/s). */
const MIST_H = 1.3;
const MIST_VT = 0.9;
const MIST_TAU = 0.35;
/** Tints and the pressure ease over these times (s). */
const TINT_TAU = 0.5;
const PRESSURE_RISE = 1.6;
const PRESSURE_FALL = 1.1;
/** The time the still picture shows under reduced motion (s). */
const STILL_T = 3.3;
const WATER: RGB = [0.78, 0.92, 1];
/** A streak's corners: the tail fainter than the head. */
const TAIL = [0.25, 1, 1, 0.25, 1, 0.25];

const SVG = "http://www.w3.org/2000/svg";
const css = (c: RGB) => `rgb(${c.map((v) => Math.round(v * 255)).join(",")})`;

interface Jet {
  head: Head;
  /** Offset of the nozzle along the bar (oscillating), m. */
  along: number;
  /** Seconds the drops of this jet are ahead (so jets do not move in step). */
  phase: number;
  /** Share of the head's reach (a rotor's short stream). */
  share: number;
}

interface Drawn {
  zone: DrawZone;
  floorId: string;
  tint: RGB;
  fill: number;
  edge: number;
  /** 0 … 1: the water pressure, eased. */
  pressure: number;
  jets: Jet[];
  mist: Vec2[];
  mistY: number[];
  // 3D
  root?: THREE.Group;
  parent?: THREE.Group;
  fillMat?: THREE.MeshBasicMaterial;
  edgeMat?: THREE.MeshBasicMaterial;
  water?: THREE.Mesh;
  waterPos?: Float32Array;
  waterCol?: Float32Array;
  // 2D
  g2?: SVGGElement;
  poly2?: SVGPolygonElement;
  jets2?: SVGPathElement;
  mist2?: SVGPathElement;
}

export class IrrigationDraw {
  private lib: IrrigationLib | null;
  private viewer: unknown;
  private readonly still: boolean;
  private drawn = new Map<string, Drawn>();
  private frame = 0;
  private last = 0;
  private clock = 0;
  private gone = false;

  constructor(lib: IrrigationLib | null, viewer: unknown, still: boolean) {
    this.lib = lib;
    this.viewer = viewer;
    this.still = still;
  }

  private get flat(): boolean {
    return !this.lib;
  }

  /** The 3D view rebuilt its floors: whether the drawings must move to new floor groups. */
  stale(): boolean {
    if (this.flat) return false;
    const v = this.viewer as Viewer3d | null;
    for (const d of this.drawn.values()) if (v?.floorMap.get(d.floorId)?.group !== d.parent) return true;
    return false;
  }

  /** Draws the zones: a zone whose outline or heads changed is drawn anew, one whose look changed eases to it. */
  set(zones: DrawZone[], redraw: boolean): void {
    if (this.gone) return;
    const keep = new Set(zones.map((z) => z.id));
    for (const [id, d] of this.drawn) if (!keep.has(id) || redraw) this.remove(id, d);
    for (const z of zones) {
      const old = this.drawn.get(z.id);
      if (old && old.zone.shape.points === z.shape.points && sameHeads(old.zone.heads, z.heads) && old.zone.shape.floor.id === z.shape.floor.id) {
        old.zone = z;
        continue;
      }
      if (old) this.remove(z.id, old);
      this.add(z, old);
    }
    this.kick();
  }

  private add(z: DrawZone, was?: Drawn): void {
    const t = LOOK_TINT[z.look];
    const d: Drawn = {
      zone: z,
      floorId: z.shape.floor.id,
      // a zone drawn anew keeps its eased tint; a new one starts at its look (or with its water off)
      tint: was ? [...was.tint] : [...t.rgb],
      fill: was ? was.fill : t.fill,
      edge: was ? was.edge : t.edge,
      pressure: was?.pressure ?? (this.still && z.look === "watering" ? 1 : 0),
      jets: jetsOf(z.heads),
      mist: z.heads.length ? [] : sprayPoints(z.shape.points, sprayCount(z.shape.points), z.id),
      mistY: [],
    };
    d.mistY = d.mist.map((p) => surfaceAt(z.shape, p[0], p[1]));
    if (this.flat) this.draw2d(d);
    else this.draw3d(d);
    this.drawn.set(z.id, d);
    this.paint(d);
  }

  private remove(id: string, d: Drawn): void {
    if (d.root) {
      d.root.parent?.remove(d.root);
      d.root.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh) return;
        m.geometry.dispose();
        (m.material as THREE.Material).dispose();
      });
    }
    d.g2?.remove();
    this.drawn.delete(id);
  }

  private kick(): void {
    if (this.frame || this.gone) return;
    this.last = performance.now();
    this.frame = requestAnimationFrame(this.tick);
  }

  private readonly tick = (now: number): void => {
    this.frame = 0;
    if (this.gone) return;
    const dt = Math.min(0.1, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    if (!this.still) this.clock += dt;
    let busy = false;
    for (const d of this.drawn.values()) {
      const goal = LOOK_TINT[d.zone.look];
      const watering = d.zone.look === "watering";
      if (this.still) {
        // reduced motion: straight to the new look, the water at full pressure or none
        d.tint = [...goal.rgb];
        d.fill = goal.fill;
        d.edge = goal.edge;
        d.pressure = watering ? 1 : 0;
      } else {
        const k = 1 - Math.exp(-dt / TINT_TAU);
        let far = Math.abs(d.fill - goal.fill) + Math.abs(d.edge - goal.edge);
        for (let i = 0; i < 3; i++) {
          d.tint[i] += (goal.rgb[i] - d.tint[i]) * k;
          far += Math.abs(goal.rgb[i] - d.tint[i]);
        }
        d.fill += (goal.fill - d.fill) * k;
        d.edge += (goal.edge - d.edge) * k;
        if (far > 0.003) busy = true;
        else {
          d.tint = [...goal.rgb];
          d.fill = goal.fill;
          d.edge = goal.edge;
        }
        const p = watering ? Math.min(1, d.pressure + dt / PRESSURE_RISE) : Math.max(0, d.pressure - dt / PRESSURE_FALL);
        if (p !== d.pressure || watering) busy = true;
        d.pressure = p;
      }
      this.paint(d);
      this.water(d);
    }
    if (!this.flat) (this.viewer as Viewer3d | null)?.invalidate();
    if (busy && !this.still) this.frame = requestAnimationFrame(this.tick);
  };

  // ---- 3D ----

  private shown(floorId: string): number {
    const v = this.viewer as Viewer3d | null;
    const fv = v?.floorMap.get(floorId);
    if (!v || !fv || !fv.group.visible) return 0;
    if (v.floorId && v.floorId !== floorId) return 0;
    return typeof fv.o === "number" ? Math.max(0, Math.min(1, fv.o)) : 1;
  }

  private draw3d(d: Drawn): void {
    const lib = this.lib!;
    const parent = (this.viewer as Viewer3d | null)?.floorMap.get(d.floorId)?.group;
    if (!parent) return;
    const root = new lib.Group();
    root.name = "fp3d-irrigation";
    const shape = d.zone.shape;
    const geo = (pos: number[], col?: number[]) => {
      const g = new lib.BufferGeometry();
      g.setAttribute("position", new lib.Float32BufferAttribute(pos, 3));
      if (col) g.setAttribute("color", new lib.Float32BufferAttribute(col, 4));
      return g;
    };
    const mat = (order: number, opacity: () => number, vertexColors = false) => {
      const m = new lib.MeshBasicMaterial({ transparent: true, depthWrite: false, side: lib.DoubleSide, forceSinglePass: true, vertexColors });
      return { m, order, opacity };
    };
    const mesh = (g: THREE.BufferGeometry, spec: ReturnType<typeof mat>) => {
      const m = new lib.Mesh(g, spec.m);
      m.frustumCulled = false;
      m.renderOrder = spec.order;
      m.name = "fp3d-irrigation";
      m.onBeforeRender = () => {
        spec.m.opacity = spec.opacity() * this.shown(d.floorId);
      };
      root.add(m);
      return m;
    };
    // the tint follows the lawn's or bed's surface (a raised bed, a slope)
    const tri = triangulate(shape.points);
    const fillPos: number[] = [];
    for (const i of tri) {
      const p = shape.points[i];
      fillPos.push(p[0], surfaceAt(shape, p[0], p[1]) + LIFT, p[1]);
    }
    const fill = mat(4, () => d.fill * this.shimmer(d));
    d.fillMat = fill.m;
    mesh(geo(fillPos), fill);
    const edge = mat(4, () => d.edge);
    d.edgeMat = edge.m;
    mesh(geo(edgeBand(shape, EDGE_W)), edge);
    // the drops: streaks made of two crossed quads (12 corners) each, written every frame while it waters
    const n = d.jets.length ? d.jets.length * DROPS : d.mist.length;
    if (n) {
      d.waterPos = new Float32Array(n * 36);
      d.waterCol = new Float32Array(n * 48);
      const w = mat(6, () => 0.85 * smooth(d.pressure), true);
      w.m.color.setRGB(WATER[0], WATER[1], WATER[2]);
      const g = new lib.BufferGeometry();
      g.setAttribute("position", new lib.Float32BufferAttribute(d.waterPos, 3));
      g.setAttribute("color", new lib.Float32BufferAttribute(d.waterCol, 4));
      d.waterPos = (g.getAttribute("position").array as Float32Array) ?? d.waterPos;
      d.waterCol = (g.getAttribute("color").array as Float32Array) ?? d.waterCol;
      d.water = mesh(g, w);
      d.water.visible = false;
    }
    parent.add(root);
    d.root = root;
    d.parent = parent;
  }

  /** While watering the tint shimmers gently (wet grass in the sun); still under reduced motion. */
  private shimmer(d: Drawn): number {
    if (this.still || d.pressure <= 0) return 1;
    return 1 + 0.18 * smooth(d.pressure) * Math.sin(this.clock * 2.4 + d.floorId.length);
  }

  // ---- 2D ----

  private el<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number>, parent: Element): SVGElementTagNameMap[K] {
    const e = document.createElementNS(SVG, tag) as SVGElementTagNameMap[K];
    for (const k in attrs) e.setAttribute(k, String(attrs[k]));
    parent.appendChild(e);
    return e;
  }

  private draw2d(d: Drawn): void {
    const host = (this.viewer as Viewer2d | null)?.overlay?.();
    if (!host) return;
    const g = this.el("g", { "class": "fp3d-p2d-irrigation", "data-floor": d.floorId, "data-zone": d.zone.id }, host.g);
    if (host.floorId !== d.floorId) g.style.display = "none";
    d.poly2 = this.el("polygon", { "points": d.zone.shape.points.map((p) => `${p[0]},${p[1]}`).join(" "), "stroke-width": 2, "vector-effect": "non-scaling-stroke", "stroke-linejoin": "round" }, g);
    d.jets2 = this.el("path", { "fill": "none", "stroke": css(WATER), "stroke-width": 2.5, "stroke-linecap": "round", "stroke-dasharray": "3 7", "vector-effect": "non-scaling-stroke", "opacity": 0 }, g);
    if (d.mist.length) d.mist2 = this.el("path", { "fill": "none", "stroke": css(WATER), "stroke-width": 3, "stroke-linecap": "round", "vector-effect": "non-scaling-stroke", "opacity": 0, "d": d.mist.filter((_, i) => i % 2 === 0).map((p) => `M${p[0].toFixed(2)},${p[1].toFixed(2)}h0.001`).join("") }, g);
    d.g2 = g;
  }

  // ---- both ----

  private paint(d: Drawn): void {
    d.fillMat?.color.setRGB(d.tint[0], d.tint[1], d.tint[2]);
    d.edgeMat?.color.setRGB(d.tint[0], d.tint[1], d.tint[2]);
    if (d.poly2) {
      const c = css(d.tint);
      d.poly2.setAttribute("fill", c);
      d.poly2.setAttribute("stroke", c);
      d.poly2.setAttribute("fill-opacity", (d.fill * this.shimmer(d)).toFixed(3));
      d.poly2.setAttribute("stroke-opacity", d.edge.toFixed(3));
    }
  }

  /** The drops of a zone at this moment (3D), or its jets seen from above (2D). */
  private water(d: Drawn): void {
    const p = smooth(d.pressure);
    const t = this.still ? STILL_T : this.clock;
    if (d.jets2) {
      d.jets2.setAttribute("opacity", (0.9 * p).toFixed(2));
      if (p > 0) {
        // from above a jet is a line from the nozzle to where it lands; its dashes run outwards with the water
        let path = "";
        for (const j of d.jets) {
          const a = aim(j, t, 0);
          const [len] = jetReach(j, a, p);
          const s = headSin(j.head);
          const x = j.head.x + s.c * j.along;
          const z = j.head.z - s.s * j.along;
          path += `M${x.toFixed(3)},${z.toFixed(3)}L${(x + a.dx * len).toFixed(3)},${(z + a.dz * len).toFixed(3)}`;
        }
        if (path) d.jets2.setAttribute("d", path);
        d.jets2.setAttribute("stroke-dashoffset", (-(t * 24) % 10).toFixed(2));
      }
    }
    // the soft spray from above: dots that come and go gently
    d.mist2?.setAttribute("opacity", (p * (this.still ? 0.7 : 0.55 + 0.25 * Math.sin(t * 3.1))).toFixed(2));
    const pos = d.waterPos;
    const col = d.waterCol;
    if (!pos || !col || !d.water) return;
    d.water.visible = p > 0.002;
    if (!d.water.visible) return;
    let k = 0;
    if (d.jets.length) {
      for (const j of d.jets) {
        const base = surfaceAt(d.zone.shape, j.head.x, j.head.z);
        const s = headSin(j.head);
        const nx = j.head.x + s.c * j.along;
        const nz = j.head.z - s.s * j.along;
        for (let i = 0; i < DROPS; i++) {
          // each drop left the nozzle `age` s ago, in the direction the nozzle pointed then
          const [, , , , T] = jetReach(j, aim(j, t, 0), p);
          const age = (((t + j.phase) / T + i / DROPS) % 1) * T;
          const a = aim(j, t, age);
          const [, v, elev, h0, T2] = jetReach(j, a, p);
          const [dist, y] = ballistic(v, elev, h0, Math.min(age, T2));
          const e = (elev * Math.PI) / 180;
          const vx = v * Math.cos(e);
          const vy = v * Math.sin(e) - 9.81 * age;
          // a drop fades in leaving the nozzle and out as it lands
          const fade = age >= T2 ? 0 : Math.min(1, (T2 - age) / (0.25 * T2)) * Math.min(1, age / 0.08);
          k = streak(pos, col, k, nx + a.dx * dist, base + Math.max(0, y), nz + a.dz * dist, a.dx * vx, vy, a.dz * vx, fade);
        }
      }
    } else {
      // the soft spray: mist drops falling over the zone, each on its own beat
      for (let i = 0; i < d.mist.length; i++) {
        const T = 1.9 + (i % 7) * 0.13;
        const age = ((t / T + (i * 0.618) % 1) % 1) * T;
        const fallen = dragFall(MIST_VT, MIST_TAU, age);
        const y = d.mistY[i] + MIST_H * (0.55 + 0.45 * ((i * 0.37) % 1)) - fallen;
        const v = MIST_VT * (1 - Math.exp(-age / MIST_TAU));
        const fade = Math.min(1, age / 0.3) * Math.min(1, Math.max(0, (y - d.mistY[i]) / 0.25));
        k = streak(pos, col, k, d.mist[i][0], Math.max(d.mistY[i], y), d.mist[i][1], 0.0001, -Math.max(0.2, v), 0, fade * 0.7);
      }
    }
    const g = d.water.geometry;
    g.getAttribute("position").needsUpdate = true;
    g.getAttribute("color").needsUpdate = true;
  }

  dispose(): void {
    this.gone = true;
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    for (const [id, d] of [...this.drawn]) this.remove(id, d);
    if (!this.flat) (this.viewer as Viewer3d | null)?.invalidate();
  }
}

const sameHeads = (a: Head[], b: Head[]) => a.length === b.length && a.every((h, i) => h.id === b[i].id && h.x === b[i].x && h.z === b[i].z && h.rotation === b[i].rotation && h.reach === b[i].reach && h.kind === b[i].kind);

const headSin = (h: Head) => {
  const r = (h.rotation * Math.PI) / 180;
  return { c: Math.cos(r), s: Math.sin(r) };
};

/** The jets of the heads: a rotor's main stream and a short close-in stream; an oscillating bar's row of nozzles. */
export function jetsOf(heads: Head[]): Jet[] {
  const out: Jet[] = [];
  heads.forEach((head, h) => {
    if (head.kind === "rotor") {
      out.push({ head, along: 0, phase: h * 0.37, share: 1 });
      out.push({ head, along: 0, phase: h * 0.37 + 0.21, share: 0.38 });
    } else for (let i = 0; i < OSC_JETS; i++) out.push({ head, along: ((i - (OSC_JETS - 1) / 2) / (OSC_JETS - 1)) * 0.36, phase: h * 0.29 + i * 0.07, share: 1 });
  });
  return out;
}

/**
 * Where a jet points `age` s before `t`: a rotor turns round at an even pace (its short stream half a turn behind), an
 * oscillating bar tilts its fan across the item's depth with an eased swing (slowing at each end, as the real cam does).
 * dx, dz: the direction on the ground; tilt: the oscillating bar's angle from upright (degrees, signed).
 */
export function aim(j: Jet, t: number, age: number): { dx: number; dz: number; tilt: number } {
  const at = t - age;
  const r = (j.head.rotation * Math.PI) / 180;
  if (j.head.kind === "rotor") {
    const a = r + (at / ROTOR_TURN) * Math.PI * 2 + (j.share < 1 ? Math.PI : 0);
    return { dx: Math.cos(a), dz: Math.sin(a), tilt: 0 };
  }
  const tilt = OSC_SWING * Math.sin((at / OSC_PERIOD) * Math.PI * 2);
  // across the bar: the item's depth axis (the bar runs along its width)
  const sx = Math.sin(r);
  const sz = Math.cos(r);
  const sgn = tilt < 0 ? -1 : 1;
  return { dx: sx * sgn, dz: sz * sgn, tilt };
}

/** A jet's throw at a pressure: [where it lands (m), launch speed, elevation (degrees), nozzle height, flight time]. */
export function jetReach(j: Jet, a: { tilt: number }, pressure: number): [number, number, number, number, number] {
  const head = j.head;
  // the speed grows with the pressure (the throw with its square, as from a nozzle)
  const rise = 0.35 + 0.65 * pressure;
  if (head.kind === "rotor") {
    const v = launchSpeed(head.reach * j.share, ROTOR_ELEV) * rise;
    const T = flightTime(v, ROTOR_ELEV, NOZZLE);
    return [ballistic(v, ROTOR_ELEV, NOZZLE, T)[0], v, ROTOR_ELEV, NOZZLE, T];
  }
  // the bar's jets: a speed that throws the reach at the swing's end; upright they fall back close by
  const elev = Math.max(35, 90 - Math.abs(a.tilt));
  const v = launchSpeed(head.reach, 90 - OSC_SWING) * rise;
  const T = flightTime(v, elev, NOZZLE);
  return [ballistic(v, elev, NOZZLE, T)[0], v, elev, NOZZLE, T];
}

/**
 * One drop as a short streak along its velocity: two crossed quads (12 corners of 3 numbers, 12 colours of 4) written
 * at index k; returns the next index. `a` is its opacity.
 */
function streak(pos: Float32Array, col: Float32Array, k: number, x: number, y: number, z: number, vx: number, vy: number, vz: number, a: number): number {
  const l = Math.hypot(vx, vy, vz) || 1;
  const ux = vx / l;
  const uy = vy / l;
  const uz = vz / l;
  // a side across the velocity, level; and a second one across both
  let sx = -uz;
  let sz = ux;
  const sl = Math.hypot(sx, sz);
  if (sl < 1e-4) {
    sx = 1;
    sz = 0;
  } else {
    sx /= sl;
    sz /= sl;
  }
  const tx = uy * sz;
  const ty = uz * sx - ux * sz;
  const tz = -uy * sx;
  const h = STREAK / 2;
  const w = STREAK_W / 2;
  const ax = x - ux * h;
  const ay = y - uy * h;
  const az = z - uz * h;
  const bx = x + ux * h;
  const by = y + uy * h;
  const bz = z + uz * h;
  const quad = (px: number, py: number, pz: number) => {
    const qx = px * w;
    const qy = py * w;
    const qz = pz * w;
    let i = k * 3;
    // two triangles: tail-, head-, head+ and tail-, head+, tail+
    pos[i++] = ax - qx; pos[i++] = ay - qy; pos[i++] = az - qz;
    pos[i++] = bx - qx; pos[i++] = by - qy; pos[i++] = bz - qz;
    pos[i++] = bx + qx; pos[i++] = by + qy; pos[i++] = bz + qz;
    pos[i++] = ax - qx; pos[i++] = ay - qy; pos[i++] = az - qz;
    pos[i++] = bx + qx; pos[i++] = by + qy; pos[i++] = bz + qz;
    pos[i++] = ax + qx; pos[i++] = ay + qy; pos[i++] = az + qz;
    for (let v = 0; v < 6; v++) {
      const c = (k + v) * 4;
      col[c] = col[c + 1] = col[c + 2] = 1;
      // the tail fainter than the head
      col[c + 3] = a * TAIL[v];
    }
    k += 6;
  };
  quad(sx, 0, sz);
  quad(tx, ty, tz);
  return k;
}

/** A thin band along an outline on its surface (the zone's edge in 3D). */
function edgeBand(shape: ZoneShape, w: number): number[] {
  const pos: number[] = [];
  const pts = shape.points;
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % n];
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const l = Math.hypot(dx, dz) || 1;
    const nx = (-dz / l) * (w / 2);
    const nz = (dx / l) * (w / 2);
    const ya = surfaceAt(shape, a[0], a[1]) + LIFT + 0.004;
    const yb = surfaceAt(shape, b[0], b[1]) + LIFT + 0.004;
    pos.push(a[0] - nx, ya, a[1] - nz, b[0] - nx, yb, b[1] - nz, b[0] + nx, yb, b[1] + nz);
    pos.push(a[0] - nx, ya, a[1] - nz, b[0] + nx, yb, b[1] + nz, a[0] + nx, ya, a[1] + nz);
  }
  return pos;
}
