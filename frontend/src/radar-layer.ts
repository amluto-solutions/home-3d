// mmWave radar targets and zones live on the plan (#624), in 3D and on the 2D plan. A lazy chunk of the main bundle:
// the 3D view loads it only for a plan with a radar (a placed device with `radar` set); without one nothing is loaded,
// kept or run. three.js comes from the 3D bundle (passed in); the 2D plan lends a group of its SVG (`overlay()`).
//
// Each radar shows its field of view as a faint wedge, its zones as polygons that light while their occupancy sensor
// is on (a zone without one: while a target is inside) and each target as a dot (in 3D a dot with a soft beam over it).
// Work happens on a state change of the radar's own sensors only; the dots then ease to the new place (radar.ts's
// Track) in a frame loop that runs only while something moves or fades, writing numbers into objects made once.

import type * as THREE from "three";
import type { Building, Placement, RadarTarget, RadarZone, Vec2 } from "./model.ts";
import type { HomeAssistant } from "./types.ts";
import { frameOf, inside, RADAR_FOV, RADAR_REACH, radarTargets, readTarget, sensorToPlan, Track, triangulate, wedge, type RadarFrame } from "./radar.ts";

/** The three.js classes the layer needs, lent by the 3D bundle (its `funLib`). */
export type RadarLib = Pick<typeof THREE, "Group" | "Mesh" | "MeshBasicMaterial" | "BufferGeometry" | "Float32BufferAttribute"> & { DoubleSide: typeof THREE.DoubleSide };

/** The parts of the 3D viewer the layer lives in (reached at run time). */
export interface RadarViewer3d {
  floorMap: Map<string, { group: THREE.Group; o?: number }>;
  floorId?: string | null;
  invalidate(): void;
}

/** The part of the 2D plan the layer draws in. */
export interface RadarViewer2d {
  overlay(): { g: SVGGElement; floorId: string | null };
}

export interface RadarContext {
  /** three.js for the 3D view; null on the 2D plan. */
  lib: RadarLib | null;
  viewer: unknown;
  building: Building;
  hass: HomeAssistant | undefined;
}

type RGB = [number, number, number];

/** The dots' colours, one per target in turn: warm and distinct from the plan's blues. */
export const DOT_COLOURS: RGB[] = [
  [1, 0.5, 0.25],
  [1, 0.3, 0.75],
  [0.55, 1, 0.35],
  [1, 0.85, 0.2],
  [0.65, 0.5, 1],
  [0.2, 0.95, 0.85],
  [1, 0.6, 0.6],
  [0.85, 0.85, 0.85],
];
const WEDGE: RGB = [0.35, 0.8, 1];
const ZONE_OFF: RGB = [0.45, 0.75, 1];
const ZONE_ON: RGB = [1, 0.72, 0.25];
/** Opacities: the wedge, a zone's fill and edge off and on. */
const WEDGE_A = 0.07;
const WEDGE_EDGE_A = 0.28;
const ZONE_FILL = [0.06, 0.34] as const;
const ZONE_EDGE = [0.4, 0.95] as const;
/** Heights above the floor (m). */
const Y_WEDGE = 0.014;
const Y_ZONE = 0.02;
const Y_DOT = 0.03;
const DOT_R = 0.16;
const BEAM_R = 0.11;
const BEAM_H = 1.5;
/** A zone lights up and goes out in this time (s). */
const ZONE_FADE = 0.3;

/** The radars of a plan: placed devices with `radar` set, on a floor. */
export function planRadars(b: Building | null | undefined): { floorId: string; pl: Placement }[] {
  const out: { floorId: string; pl: Placement }[] = [];
  for (const f of b?.floors ?? []) for (const pl of f.placements) if (pl.radar) out.push({ floorId: f.id, pl });
  return out;
}

/** What of the radars is drawn: a new value draws them anew (a move, a turn, a new zone). */
const radarSig = (list: { floorId: string; pl: Placement }[], targets: RadarTarget[][]) =>
  JSON.stringify(list.map(({ floorId, pl }, i) => [floorId, pl.entity_id, pl.x, pl.z, pl.rotation ?? 0, pl.fov ?? null, pl.reach ?? null, pl.radar, targets[i]]));

interface Dot3 {
  disc: THREE.Mesh;
  beam: THREE.Mesh;
  discMat: THREE.MeshBasicMaterial;
  beamMat: THREE.MeshBasicMaterial;
}

interface Dot2 {
  dot: SVGCircleElement;
  halo: SVGCircleElement;
  shown: number;
}

interface Zone {
  zone: RadarZone;
  on: boolean;
  /** 0 off … 1 lit, eased. */
  lvl: number;
  fill3?: THREE.MeshBasicMaterial;
  edge3?: THREE.MeshBasicMaterial;
  poly2?: SVGPolygonElement;
}

interface Radar {
  floorId: string;
  pl: Placement;
  frame: RadarFrame;
  targets: RadarTarget[];
  tracks: Track[];
  zones: Zone[];
  /** The state objects last read (any change of one is news). */
  seen: unknown[];
  root3?: THREE.Group;
  parent3?: THREE.Group;
  dots3: Dot3[];
  g2?: SVGGElement;
  dots2: Dot2[];
}

const SVG = "http://www.w3.org/2000/svg";
const css = (c: RGB) => `rgb(${c.map((v) => Math.round(v * 255)).join(",")})`;
const mix = (a: RGB, b: RGB, t: number, out: RGB): RGB => {
  out[0] = a[0] + (b[0] - a[0]) * t;
  out[1] = a[1] + (b[1] - a[1]) * t;
  out[2] = a[2] + (b[2] - a[2]) * t;
  return out;
};

/** Triangles of a polygon on the level y (plan x, z). */
export function fillTris(poly: readonly Vec2[], y: number): number[] {
  const pos: number[] = [];
  const t = triangulate(poly);
  for (let i = 0; i < t.length; i++) pos.push(poly[t[i]][0], y, poly[t[i]][1]);
  return pos;
}

/** A thin band along a polygon's edges (closed or not), on the level y: its outline in 3D. */
export function edgeTris(poly: readonly Vec2[], y: number, w: number, closed = true): number[] {
  const pos: number[] = [];
  const n = poly.length;
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const a = poly[i];
    const b = poly[(i + 1) % n];
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const l = Math.hypot(dx, dz) || 1;
    const nx = (-dz / l) * (w / 2);
    const nz = (dx / l) * (w / 2);
    pos.push(a[0] - nx, y, a[1] - nz, b[0] - nx, y, b[1] - nz, b[0] + nx, y, b[1] + nz);
    pos.push(a[0] - nx, y, a[1] - nz, b[0] + nx, y, b[1] + nz, a[0] + nx, y, a[1] + nz);
  }
  return pos;
}

export class RadarLayer {
  private lib: RadarLib | null;
  private viewer: unknown;
  private building: Building;
  private hass: HomeAssistant | undefined;
  private radars: Radar[] = [];
  private sig = "";
  private frame = 0;
  private last = 0;
  private gone = false;
  /** Shared by the dots in 3D (made once). */
  private discGeo: THREE.BufferGeometry | null = null;
  private beamGeo: THREE.BufferGeometry | null = null;
  private readonly tmp: RGB = [0, 0, 0];

  constructor(ctx: RadarContext) {
    this.lib = ctx.lib;
    this.viewer = ctx.viewer;
    this.building = ctx.building;
    this.hass = ctx.hass;
    this.build();
  }

  private get flat(): boolean {
    return !this.lib;
  }

  /** A new plan: the radars are drawn anew only where something of them changed; their dots keep their place. */
  update(b: Building): void {
    this.building = b;
    this.build();
  }

  /** A new viewer (switched between 2D and 3D, or started again). */
  setViewer(viewer: unknown, lib: RadarLib | null): void {
    if (viewer === this.viewer && lib === this.lib) return;
    this.clear();
    this.viewer = viewer;
    this.lib = lib;
    this.sig = "";
    this.build();
  }

  /** New states: only a change of a radar's own sensors does any work. */
  setHass(hass: HomeAssistant | undefined): void {
    const regChanged = hass?.entities !== this.hass?.entities;
    this.hass = hass;
    if (regChanged) this.build();
    this.read(false);
  }

  /** The 3D view rebuilt its floors: the drawings move to the new floor groups. */
  check(): void {
    if (this.flat) return;
    const v = this.viewer as RadarViewer3d | null;
    if (!v) return;
    if (this.radars.some((r) => r.root3 && v.floorMap.get(r.floorId)?.group !== r.parent3) || this.radars.some((r) => !r.root3 && v.floorMap.has(r.floorId))) {
      this.sig = "";
      this.build();
    }
  }

  private build(): void {
    if (this.gone) return;
    const list = planRadars(this.building);
    const hass = this.hass;
    const targets = list.map(({ pl }) => (hass ? radarTargets(hass, pl) : (pl.radar?.targets ?? [])));
    const sig = radarSig(list, targets);
    if (sig === this.sig) return;
    this.sig = sig;
    // the dots of a radar that stays keep their place and motion
    const old = new Map(this.radars.map((r) => [r.pl.entity_id, r.tracks]));
    this.clear();
    this.radars = list.map(({ floorId, pl }, i) => {
      const t = targets[i];
      const kept = old.get(pl.entity_id) ?? [];
      return {
        floorId,
        pl,
        frame: frameOf(pl),
        targets: t,
        tracks: t.map((_, k) => kept[k] ?? new Track()),
        zones: (pl.radar?.zones ?? []).filter((z) => z.points.length >= 3).map((zone) => ({ zone, on: false, lvl: 0 })),
        seen: [],
        dots3: [],
        dots2: [],
      };
    });
    for (const r of this.radars) {
      if (this.flat) this.draw2d(r);
      else this.draw3d(r);
    }
    this.read(true);
  }

  /** Reads the radars' sensors; `force` places everything again (after a new drawing). */
  private read(force: boolean): void {
    const hass = this.hass;
    if (!hass || this.gone) return;
    let kick = force;
    for (const r of this.radars) {
      const ids: string[] = [];
      for (const t of r.targets) ids.push(t.x, t.y);
      for (const z of r.zones) if (z.zone.occupancy) ids.push(z.zone.occupancy);
      let same = !force && r.seen.length === ids.length;
      for (let i = 0; same && i < ids.length; i++) if (r.seen[i] !== hass.states[ids[i]]) same = false;
      if (same) continue;
      r.seen = ids.map((id) => hass.states[id]);
      kick = true;
      const goals: Vec2[] = [];
      r.targets.forEach((t, i) => {
        const s = readTarget(hass.states, t);
        const p = s ? sensorToPlan(r.frame, s[0], s[1]) : null;
        r.tracks[i].measure(p);
        if (p) goals.push(p);
      });
      for (const z of r.zones) {
        const occ = z.zone.occupancy;
        z.on = occ ? hass.states[occ]?.state === "on" : goals.some((p) => inside(p, z.zone.points));
      }
    }
    if (kick) this.kick();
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
    let moving = false;
    for (const r of this.radars) {
      for (let i = 0; i < r.tracks.length; i++) {
        if (r.tracks[i].step(dt)) moving = true;
        this.placeDot(r, i);
      }
      for (const z of r.zones) {
        const goal = z.on ? 1 : 0;
        if (z.lvl !== goal) {
          z.lvl = goal > z.lvl ? Math.min(1, z.lvl + dt / ZONE_FADE) : Math.max(0, z.lvl - dt / ZONE_FADE);
          moving = true;
          this.paintZone(z);
        }
      }
    }
    if (!this.flat) (this.viewer as RadarViewer3d | null)?.invalidate();
    if (moving) this.frame = requestAnimationFrame(this.tick);
  };

  // ---- 3D ----

  /** How much of a floor shows (its fade while floors open and close; as the mesh map's). */
  private shown(floorId: string): number {
    const v = this.viewer as RadarViewer3d | null;
    const fv = v?.floorMap.get(floorId);
    if (!v || !fv || !fv.group.visible) return 0;
    if (v.floorId && v.floorId !== floorId) return 0;
    return typeof fv.o === "number" ? Math.max(0, Math.min(1, fv.o)) : 1;
  }

  private geo(pos: number[], col?: number[]): THREE.BufferGeometry {
    const lib = this.lib!;
    const g = new lib.BufferGeometry();
    g.setAttribute("position", new lib.Float32BufferAttribute(pos, 3));
    if (col) g.setAttribute("color", new lib.Float32BufferAttribute(col, 4));
    return g;
  }

  /** A mesh whose opacity is `base()` times its floor's share, worked out as it is drawn (no work while nothing moves). */
  private mesh(geo: THREE.BufferGeometry, rgb: RGB, base: () => number, floorId: string, order: number, vertexColors = false): [THREE.Mesh, THREE.MeshBasicMaterial] {
    const lib = this.lib!;
    const mat = new lib.MeshBasicMaterial({ transparent: true, depthWrite: false, side: lib.DoubleSide, forceSinglePass: true, vertexColors });
    mat.color.setRGB(rgb[0], rgb[1], rgb[2]);
    const m = new lib.Mesh(geo, mat);
    m.frustumCulled = false;
    m.renderOrder = order;
    m.name = "fp3d-radar";
    m.onBeforeRender = () => {
      mat.opacity = base() * this.shown(floorId);
    };
    return [m, mat];
  }

  private dotGeos(): [THREE.BufferGeometry, THREE.BufferGeometry] {
    if (!this.discGeo || !this.beamGeo) {
      const disc: number[] = [];
      const n = 20;
      for (let i = 0; i < n; i++) {
        const a0 = (i / n) * Math.PI * 2;
        const a1 = ((i + 1) / n) * Math.PI * 2;
        disc.push(0, 0, 0, Math.cos(a1) * DOT_R, 0, Math.sin(a1) * DOT_R, Math.cos(a0) * DOT_R, 0, Math.sin(a0) * DOT_R);
      }
      // a soft beam over the dot: an open cylinder fading upwards
      const beam: number[] = [];
      const col: number[] = [];
      const m = 12;
      for (let i = 0; i < m; i++) {
        const a0 = (i / m) * Math.PI * 2;
        const a1 = ((i + 1) / m) * Math.PI * 2;
        const [x0, z0, x1, z1] = [Math.cos(a0) * BEAM_R, Math.sin(a0) * BEAM_R, Math.cos(a1) * BEAM_R, Math.sin(a1) * BEAM_R];
        beam.push(x0, 0, z0, x1, 0, z1, x1, BEAM_H, z1, x0, 0, z0, x1, BEAM_H, z1, x0, BEAM_H, z0);
        for (const up of [0, 0, 1, 0, 1, 1]) col.push(1, 1, 1, up ? 0 : 1);
      }
      this.discGeo = this.geo(disc);
      this.beamGeo = this.geo(beam, col);
    }
    return [this.discGeo, this.beamGeo];
  }

  private draw3d(r: Radar): void {
    const lib = this.lib;
    const v = this.viewer as RadarViewer3d | null;
    const parent = v?.floorMap.get(r.floorId)?.group;
    if (!lib || !parent) return;
    const root = new lib.Group();
    root.name = "fp3d-radar";
    const f = r.floorId;
    const w = wedge(r.frame, r.pl.fov ?? RADAR_FOV, r.pl.reach ?? RADAR_REACH);
    root.add(this.mesh(this.geo(fillTris(w, Y_WEDGE)), WEDGE, () => WEDGE_A, f, 3)[0]);
    root.add(this.mesh(this.geo(edgeTris(w, Y_WEDGE, 0.025)), WEDGE, () => WEDGE_EDGE_A, f, 3)[0]);
    for (const z of r.zones) {
      const [fill, fillMat] = this.mesh(this.geo(fillTris(z.zone.points, Y_ZONE)), ZONE_OFF, () => ZONE_FILL[0] + (ZONE_FILL[1] - ZONE_FILL[0]) * z.lvl, f, 4);
      const [edge, edgeMat] = this.mesh(this.geo(edgeTris(z.zone.points, Y_ZONE, 0.04)), ZONE_OFF, () => ZONE_EDGE[0] + (ZONE_EDGE[1] - ZONE_EDGE[0]) * z.lvl, f, 4);
      z.fill3 = fillMat;
      z.edge3 = edgeMat;
      root.add(fill, edge);
    }
    const [discGeo, beamGeo] = this.dotGeos();
    r.dots3 = r.tracks.map((t, i) => {
      const c = DOT_COLOURS[i % DOT_COLOURS.length];
      const [disc, discMat] = this.mesh(discGeo, c, () => 0.95 * t.alpha, f, 6);
      // the dot shows over a sofa or a table it stands behind, as a pin does; the beam keeps the depth
      discMat.depthTest = false;
      const [beam, beamMat] = this.mesh(beamGeo, c, () => 0.35 * t.alpha, f, 5, true);
      disc.visible = beam.visible = false;
      root.add(disc, beam);
      return { disc, beam, discMat, beamMat };
    });
    parent.add(root);
    r.root3 = root;
    r.parent3 = parent;
  }

  // ---- 2D ----

  private el<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number>, parent: Element): SVGElementTagNameMap[K] {
    const e = document.createElementNS(SVG, tag) as SVGElementTagNameMap[K];
    for (const k in attrs) e.setAttribute(k, String(attrs[k]));
    parent.appendChild(e);
    return e;
  }

  private draw2d(r: Radar): void {
    const v = this.viewer as RadarViewer2d | null;
    const host = v?.overlay?.();
    if (!host) return;
    const g = this.el("g", { "class": "fp3d-p2d-radar", "data-floor": r.floorId, "data-radar": r.pl.entity_id }, host.g);
    if (host.floorId !== r.floorId) g.style.display = "none";
    const pts = (list: readonly Vec2[]) => list.map((p) => `${p[0]},${p[1]}`).join(" ");
    const w = wedge(r.frame, r.pl.fov ?? RADAR_FOV, r.pl.reach ?? RADAR_REACH);
    const line = { "vector-effect": "non-scaling-stroke", "stroke-linejoin": "round" };
    this.el("polygon", { "points": pts(w), "fill": css(WEDGE), "fill-opacity": WEDGE_A + 0.03, "stroke": css(WEDGE), "stroke-opacity": WEDGE_EDGE_A, "stroke-width": 1, ...line }, g);
    for (const z of r.zones) {
      z.poly2 = this.el("polygon", { "class": "fp3d-p2d-radar-zone", "points": pts(z.zone.points), "stroke-width": 2, ...line }, g);
      this.paintZone(z);
    }
    r.dots2 = r.tracks.map((_, i) => {
      const c = css(DOT_COLOURS[i % DOT_COLOURS.length]);
      const halo = this.el("circle", { r: DOT_R * 2, fill: c, opacity: 0 }, g);
      const dot = this.el("circle", { "r": DOT_R, "fill": c, "stroke": "#fff", "stroke-width": 1.5, "vector-effect": "non-scaling-stroke", "opacity": 0 }, g);
      return { dot, halo, shown: 0 };
    });
    r.g2 = g;
  }

  // ---- both ----

  private placeDot(r: Radar, i: number): void {
    const t = r.tracks[i];
    const d3 = r.dots3[i];
    if (d3) {
      const on = t.alpha > 0.002;
      d3.disc.visible = d3.beam.visible = on;
      if (on) {
        d3.disc.position.set(t.x, Y_DOT, t.z);
        d3.beam.position.set(t.x, Y_DOT, t.z);
      }
    }
    const d2 = r.dots2[i];
    if (d2) {
      d2.dot.cx.baseVal.value = d2.halo.cx.baseVal.value = t.x;
      d2.dot.cy.baseVal.value = d2.halo.cy.baseVal.value = t.z;
      // opacity is written only when it changed noticeably (a fade), not every frame of a glide
      if (d2.shown !== t.alpha && (Math.abs(d2.shown - t.alpha) > 0.02 || t.alpha === 0 || t.alpha === 1)) {
        d2.shown = t.alpha;
        d2.dot.setAttribute("opacity", t.alpha.toFixed(2));
        d2.halo.setAttribute("opacity", (0.25 * t.alpha).toFixed(2));
      }
    }
  }

  private paintZone(z: Zone): void {
    const c = mix(ZONE_OFF, ZONE_ON, z.lvl, this.tmp);
    z.fill3?.color.setRGB(c[0], c[1], c[2]);
    z.edge3?.color.setRGB(c[0], c[1], c[2]);
    if (z.poly2) {
      const s = css(c);
      z.poly2.setAttribute("fill", s);
      z.poly2.setAttribute("stroke", s);
      z.poly2.setAttribute("fill-opacity", (ZONE_FILL[0] + 0.04 + (ZONE_FILL[1] - ZONE_FILL[0]) * z.lvl).toFixed(3));
      z.poly2.setAttribute("stroke-opacity", (ZONE_EDGE[0] + (ZONE_EDGE[1] - ZONE_EDGE[0]) * z.lvl).toFixed(3));
    }
  }

  private clear(): void {
    for (const r of this.radars) {
      if (r.root3) {
        r.root3.parent?.remove(r.root3);
        r.root3.traverse((o) => {
          const m = o as THREE.Mesh;
          if (!m.isMesh) return;
          if (m.geometry !== this.discGeo && m.geometry !== this.beamGeo) m.geometry.dispose();
          (m.material as THREE.Material).dispose();
        });
      }
      r.g2?.remove();
    }
    this.radars = [];
    if (!this.flat) (this.viewer as RadarViewer3d | null)?.invalidate();
  }

  dispose(): void {
    this.gone = true;
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.clear();
    this.discGeo?.dispose();
    this.beamGeo?.dispose();
    this.discGeo = this.beamGeo = null;
  }
}

/** Starts the layer (the 3D view calls this once the chunk is there). */
export const startRadars = (ctx: RadarContext): RadarLayer => new RadarLayer(ctx);
