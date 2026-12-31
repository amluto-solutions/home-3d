// Room effects (#627): smoke or CO haze under the ceiling of a detector's room with a beacon on the detector, a valve's
// lever and colour (red closed, green open), a humidifier's mist plume, a water heater's warm glow with its mode band and
// target line, water and gas flowing from the meter to the plan's water or gas devices. A lazy chunk of the main bundle:
// the 3D view loads it only for a plan with such a device (live-fx.ts envKind); three.js is lent by the 3D bundle
// (its `funLib`), so the chunk carries no copy of it.
//
// The viewer steps it on the frames of the small live effects (viewer/fx-view.ts FxExtra): a frame only moves, fades
// and turns what is there, writing numbers into objects made once (no allocation). Every change is eased: a level
// follows its target as a critically damped spring (it sets off gently and settles without overshoot); smoke banks
// down from the ceiling a layer at a time. Reduced motion: everything stands at its end (a static tint, a still plume).

import type * as THREE from "three";
import { envKind, type EnvKind } from "./live-fx.ts";
import { liveGroups, slotDomains, slotEntity } from "./live-parts.ts";
import { pointInPolygon, type Building, type Floor, type Furniture, type Vec2 } from "./model.ts";
import { mountBase, packItem } from "./packs.ts";
import { triangulate } from "./radar.ts";
import type { HassEntity, HomeAssistant } from "./types.ts";
import type { FxExtra, FxFloor } from "./viewer/fx-view.ts";
import type { DeviceMarker } from "./viewer/viewer3d.ts";

// ---------------------------------------------------------------- what the states mean (pure, tested)

/** A level easing to its target: where it is and how fast it moves. */
export interface Spring {
  x: number;
  v: number;
}

/**
 * One step of `dt` seconds of a critically damped spring towards `target` with the time constant `tau` (s): it
 * leaves gently, never overshoots and comes to rest. Changes `s` in place; true while it still moves.
 */
export function ease2(s: Spring, target: number, dt: number, tau: number): boolean {
  if (dt <= 0) return s.x !== target;
  const w = 1 / tau;
  const e = s.x - target;
  const k = Math.exp(-w * dt);
  const tmp = (s.v + w * e) * dt;
  s.v = (s.v - w * tmp) * k;
  s.x = target + (e + tmp) * k;
  if (Math.abs(s.x - target) < 1e-3 && Math.abs(s.v) < 1e-3) {
    s.x = target;
    s.v = 0;
    return false;
  }
  return true;
}

/** Smoke (grey) or carbon monoxide and gas (amber). */
export type HazeLook = "smoke" | "co";

/** A smoke, CO or gas detector's haze while it reports one, else null. */
export function hazeLook(st: HassEntity | undefined): HazeLook | null {
  if (envKind(st) !== "haze" || st!.state !== "on") return null;
  return st!.attributes.device_class === "smoke" ? "smoke" : "co";
}

export const HAZE_COLOURS: Record<HazeLook, number> = { smoke: 0xb9bdc3, co: 0xffa83a };
/** The haze's layers from the ceiling down: how far under it (m) and how thick each looks at full. */
export const HAZE_DEPTH = [0.08, 0.42, 0.8];
export const HAZE_ALPHA = [0.34, 0.24, 0.14];
/** Smoke banks down: each layer starts this long (s) after the one above it … */
export const HAZE_DELAY = 2.5;
/** … and fills in with this time constant (s). */
export const HAZE_TAU = 1.4;

/** A valve's opening (0 closed to 1 open) from its position or state; null while unknown or unavailable. */
export function valveShare(st: HassEntity | undefined): number | null {
  if (envKind(st) !== "valve") return null;
  const p = st!.attributes.current_position;
  if (typeof p === "number" && Number.isFinite(p)) return Math.max(0, Math.min(1, p / 100));
  if (st!.state === "open" || st!.state === "opening") return 1;
  return st!.state === "closed" || st!.state === "closing" ? 0 : null;
}

/** A valve's colour: red closed, green open, amber part open or unknown. */
export function valveColour(share: number | null): number {
  if (share === null) return 0xffb02e;
  return share < 0.02 ? 0xff3b4f : share > 0.98 ? 0x3dff8a : 0xffb02e;
}

/** A humidifier that makes mist now: on, no dehumidifier, not idle. */
export function mistOn(st: HassEntity | undefined): boolean {
  if (envKind(st) !== "mist" || st!.state !== "on") return false;
  const a = st!.attributes;
  return a.device_class !== "dehumidifier" && a.action !== "idle" && a.action !== "off" && a.action !== "drying";
}

/** A water heater: whether it is on, whether it heats now, its mode and target (°C), null while unavailable. */
export function heaterLook(st: HassEntity | undefined): { on: boolean; heating: boolean; mode: string; target: number | null } | null {
  if (envKind(st) !== "heater" || st!.state === "unavailable" || st!.state === "unknown") return null;
  const a = st!.attributes;
  const f = String(a.unit_of_measurement ?? "").includes("F") || (typeof a.max_temp === "number" && a.max_temp > 100);
  const c = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? (f ? (v - 32) / 1.8 : v) : null);
  const target = c(a.temperature);
  const cur = c(a.current_temperature);
  const on = st!.state !== "off";
  const action = typeof a.action === "string" ? a.action : null;
  const heating = on && (action ? action === "heating" : target !== null && cur !== null ? cur < target - 0.5 : true);
  return { on, heating, mode: String(a.operation_mode ?? st!.state), target };
}

/** The colour of a water heater's mode band. */
export function modeColour(mode: string): number {
  if (/eco|heat_pump|solar/.test(mode)) return 0x3dff8a;
  if (/electric|performance|high_demand|boost/.test(mode)) return 0xff7a3d;
  if (/gas/.test(mode)) return 0xffb02e;
  return mode === "off" ? 0x6b7280 : 0x37e0ff;
}

/** Where a target temperature sits on the cylinder: 30 °C at the bottom of the scale, 70 °C at its top (0–1). */
export function targetShare(target: number | null): number {
  return target === null ? 0.6 : Math.max(0, Math.min(1, (target - 30) / 40));
}

/** Litres a minute in one of Home Assistant's volume flow units (unknown units are read as litres a minute). */
const PER_LPM: Record<string, number> = {
  "L/min": 1,
  "L/h": 1 / 60,
  "L/s": 60,
  "mL/s": 0.06,
  "m³/h": 1000 / 60,
  "m³/min": 1000,
  "m³/s": 60000,
  "ft³/min": 28.317,
  "gal/min": 3.785,
  "gal/h": 3.785 / 60,
};

/** A flow meter's medium and rate (litres a minute), null while it reports no number. */
export function flowOf(st: HassEntity | undefined): { medium: "water" | "gas"; lpm: number } | null {
  if (envKind(st) !== "flow") return null;
  const n = Number(st!.state);
  if (!Number.isFinite(n) || st!.state === "") return null;
  const a = st!.attributes;
  const gas = a.device_class === "gas" || /gas/i.test(`${st!.entity_id} ${a.friendly_name ?? ""}`);
  return { medium: gas ? "gas" : "water", lpm: Math.max(0, n * (PER_LPM[String(a.unit_of_measurement ?? "")] ?? 1)) };
}

/** Below this (litres a minute) nothing flows: a dripping tap's noise. */
export const FLOW_MIN = 0.1;

/** How fast the dashes run (m/s): a square root of the rate, so a bath is not ten times a tap. */
export function dashSpeed(lpm: number): number {
  return lpm < FLOW_MIN ? 0 : Math.min(1.4, 0.15 + Math.sqrt(lpm) / 8);
}

/** What a device draws from a meter: water (a water meter's total, a water heater) or gas (a gas total). */
export function consumerOf(st: HassEntity | undefined): "water" | "gas" | null {
  if (!st) return null;
  if (st.entity_id.startsWith("water_heater.")) return "water";
  if (!st.entity_id.startsWith("sensor.") || envKind(st) === "flow") return null;
  const c = st.attributes.device_class;
  return c === "water" ? "water" : c === "gas" ? "gas" : null;
}

/** A point of a pipe (floor metres; y above the floor). */
export type P3 = [number, number, number];

/** Pipes run this high over the floor (m) … */
export const PIPE_Y = 0.05;
/** … and come up through a floor this far to a device upstairs (m). */
export const RISER = 0.4;

/**
 * The shortest pipe from a meter to a device: straight across the meter's floor; to another floor straight to the
 * spot under (or over) the device and up (or down) through the ceiling (floor), and up out of its floor there.
 */
export function flowRoute(
  from: { floorId: string; x: number; z: number },
  to: { floorId: string; x: number; z: number },
  floors: ReadonlyMap<string, { elevation: number; height: number }>,
): { floorId: string; pts: P3[] }[] {
  const a: P3 = [from.x, PIPE_Y, from.z];
  const b: P3 = [to.x, PIPE_Y, to.z];
  if (from.floorId === to.floorId) return [{ floorId: from.floorId, pts: [a, b] }];
  const f = floors.get(from.floorId);
  const g = floors.get(to.floorId);
  if (!f || !g) return [{ floorId: from.floorId, pts: [a, b] }];
  const up = g.elevation > f.elevation;
  return [
    { floorId: from.floorId, pts: [a, b, [to.x, up ? f.height : 0, to.z]] },
    { floorId: to.floorId, pts: up ? [[to.x, 0, to.z], [to.x, RISER, to.z]] : [[to.x, g.height, to.z], [to.x, g.height - RISER, to.z]] },
  ];
}

// ---------------------------------------------------------------- drawing

/** The three.js classes the effects need, lent by the 3D bundle (its `funLib`). */
export type EnvLib = Pick<typeof THREE, "Group" | "Mesh" | "MeshBasicMaterial" | "CanvasTexture" | "PlaneGeometry" | "BufferGeometry" | "Float32BufferAttribute"> & {
  DoubleSide: typeof THREE.DoubleSide;
  AdditiveBlending: typeof THREE.AdditiveBlending;
  RepeatWrapping: typeof THREE.RepeatWrapping;
};

/** The part of the 3D viewer the effects live in. */
export interface EnvViewer {
  setFxExtra(x: FxExtra | null): void;
  invalidate(): void;
}

type Marker = DeviceMarker & { furnitureId?: string };

interface Part {
  floorId: string;
  group: THREE.Group;
}

interface Item {
  id: string;
  kind: EnvKind;
  sig: string;
  parts: Part[];
  meshes: THREE.Mesh[];
  mats: THREE.MeshBasicMaterial[];
  /** Its own geometries (a room's haze, a cylinder's bands, pipes) and textures (clones that drift), freed with it. */
  own: THREE.BufferGeometry[];
  tex: THREE.Texture[];
  /** Levels easing: [0] the effect's own (haze: the top layer; valve: its opening), more per kind. */
  springs: Spring[];
  on: boolean;
  /** A value per kind: haze 0 smoke / 1 CO; valve its opening; heater its target share; flow litres a minute. */
  value: number;
  /** Haze: when it turned on (s of the effect clock), for smoke banking down; heater: its target's share of the scale. */
  since: number;
  /** Heights: haze the ceiling's, heater the cylinder's base and height, mist the outlet's. */
  base: number;
  height: number;
  /** A valve on a pack item turns the item's own lever; only the colour ring is drawn. */
  packLever: boolean;
  seed: number;
  mode: number;
  /** Flow: has pipes to devices (else a pulse at the meter). */
  piped: boolean;
}

const MIST_N = 12;
const MIST_PERIOD = 4.2;
const MIST_RISE = 0.4;
const SHIMMER_N = 3;
const DASH = 0.3;
const FLOW_COLOURS = { water: 0x37a6ff, gas: 0xffcf3d } as const;

/** A small number from an id (0 to 1), steady between visits. */
function hash01(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  return (h >>> 0) / 4294967296;
}

const frac = (v: number) => v - Math.floor(v);

/** Textures drawn once on a 2D canvas: soft cloud (tiles), a soft puff, a dash. None without a document (tests). */
function canvasTex(lib: EnvLib, w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): THREE.Texture | null {
  if (typeof document === "undefined") return null;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d");
  if (!g) return null;
  draw(g);
  return new lib.CanvasTexture(c);
}

function puff(g: CanvasRenderingContext2D, x: number, y: number, r: number, a: number): void {
  const grad = g.createRadialGradient(x, y, 0, x, y, r);
  grad.addColorStop(0, `rgba(255,255,255,${a})`);
  grad.addColorStop(0.5, `rgba(255,255,255,${a * 0.45})`);
  grad.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grad;
  g.fillRect(x - r, y - r, r * 2, r * 2);
}

interface Shared {
  plane: THREE.BufferGeometry;
  ring: THREE.BufferGeometry;
  disc: THREE.BufferGeometry;
  bar: THREE.BufferGeometry;
  cloud: THREE.Texture | null;
  puff: THREE.Texture | null;
  dash: THREE.Texture | null;
}

function geometry(lib: EnvLib, pos: number[], index?: number[], uv?: number[]): THREE.BufferGeometry {
  const g = new lib.BufferGeometry();
  g.setAttribute("position", new lib.Float32BufferAttribute(pos, 3));
  if (uv) g.setAttribute("uv", new lib.Float32BufferAttribute(uv, 2));
  if (index) g.setIndex(index);
  return g;
}

/** A flat ring (radius 1, lying on y = 0). */
function ringGeo(lib: EnvLib, inner: number, n: number): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= n; i++) {
    const t = (i / n) * Math.PI * 2;
    pos.push(Math.cos(t) * inner, 0, Math.sin(t) * inner, Math.cos(t), 0, Math.sin(t));
    if (i < n) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  return geometry(lib, pos, idx);
}

/** An open cylinder's side (radius r, height h, centred on y = 0). */
function bandGeo(lib: EnvLib, r: number, h: number, n = 40): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= n; i++) {
    const t = (i / n) * Math.PI * 2;
    pos.push(Math.cos(t) * r, -h / 2, Math.sin(t) * r, Math.cos(t) * r, h / 2, Math.sin(t) * r);
    if (i < n) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  return geometry(lib, pos, idx);
}

/** A room's outline as a flat sheet at y = 0, its texture repeating every 2.4 m. */
function sheetGeo(lib: EnvLib, poly: readonly Vec2[]): THREE.BufferGeometry {
  const pos: number[] = [];
  const uv: number[] = [];
  for (const [x, z] of poly) pos.push(x, 0, z), uv.push(x / 2.4, z / 2.4);
  return geometry(lib, pos, triangulate(poly), uv);
}

/**
 * A pipe's dashes as a ribbon along its points: flat on the floor where it runs level, two crossed upright strips
 * where it rises; the texture's u runs in metres from the meter.
 */
function ribbonGeo(lib: EnvLib, pts: readonly P3[], w: number): THREE.BufferGeometry {
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  let run = 0;
  const quad = (a: P3, b: P3, ox: number, oy: number, oz: number, u0: number, u1: number) => {
    const n = pos.length / 3;
    pos.push(a[0] - ox, a[1] - oy, a[2] - oz, a[0] + ox, a[1] + oy, a[2] + oz, b[0] - ox, b[1] - oy, b[2] - oz, b[0] + ox, b[1] + oy, b[2] + oz);
    uv.push(u0, 0, u0, 1, u1, 0, u1, 1);
    idx.push(n, n + 1, n + 2, n + 1, n + 3, n + 2);
  };
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const dz = b[2] - a[2];
    const len = Math.hypot(dx, dy, dz);
    if (len < 1e-4) continue;
    const flat = Math.hypot(dx, dz);
    if (flat > 1e-4) quad(a, b, (-dz / flat) * (w / 2), 0, (dx / flat) * (w / 2), run, run + len);
    else {
      quad(a, b, w / 2, 0, 0, run, run + len);
      quad(a, b, 0, 0, w / 2, run, run + len);
    }
    run += len;
  }
  return geometry(lib, pos, idx, uv);
}

let shared: Shared | null = null;

/** Effects made for a device seen for the first time (not rebuilt): they start at their state. */
const born = new WeakSet<object>();
const had = (it: object) => !born.has(it);

function sharedOf(lib: EnvLib): Shared {
  if (shared) return shared;
  const bar = geometry(lib, [-0.012, 0, -0.011, -0.012, 0, 0.011, 0.12, 0, -0.011, 0.12, 0, 0.011], [0, 1, 2, 1, 3, 2]);
  const disc = ringGeo(lib, 0.001, 24);
  const cloud = canvasTex(lib, 128, 128, (g) => {
    // soft blobs drawn wrapped at the edges, so the sheet tiles without a seam
    let s = 7;
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 46; i++) {
      const x = rnd() * 128;
      const y = rnd() * 128;
      const r = 14 + rnd() * 30;
      const a = 0.12 + rnd() * 0.22;
      for (const ox of [-128, 0, 128]) for (const oy of [-128, 0, 128]) puff(g, x + ox, y + oy, r, a);
    }
  });
  if (cloud) cloud.wrapS = cloud.wrapT = lib.RepeatWrapping;
  const soft = canvasTex(lib, 64, 64, (g) => puff(g, 32, 32, 32, 1));
  const dash = canvasTex(lib, 64, 4, (g) => {
    const grad = g.createLinearGradient(0, 0, 64, 0);
    grad.addColorStop(0, "rgba(255,255,255,0)");
    grad.addColorStop(0.25, "rgba(255,255,255,1)");
    grad.addColorStop(0.5, "rgba(255,255,255,0)");
    grad.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 4);
  });
  if (dash) dash.wrapS = lib.RepeatWrapping;
  shared = { plane: new lib.PlaneGeometry(1, 1), ring: ringGeo(lib, 0.84, 40), disc, bar, cloud, puff: soft, dash };
  return shared;
}

/** Turns a plane to face the camera as it is drawn (its place and size its own): a puff of mist, a glow. */
function billboard(m: THREE.Mesh): void {
  m.onBeforeRender = (_r, _s, cam) => {
    const e = m.matrixWorld.elements;
    const x = e[12];
    const y = e[13];
    const z = e[14];
    const s = Math.hypot(e[0], e[1], e[2]);
    m.matrixWorld.copy(cam.matrixWorld);
    for (let i = 0; i < 3; i++) {
      e[i] *= s;
      e[4 + i] *= s;
      e[8 + i] *= s;
    }
    e[12] = x;
    e[13] = y;
    e[14] = z;
  };
}

/** The room effects of a plan, drawn into the viewer's floors on the small effects' frames. */
export class EnvFx implements FxExtra {
  private items = new Map<string, Item>();
  private clock = 0;
  private last = 0;

  private readonly lib: EnvLib;
  /** The viewer it draws in (the 3D view's, typed loosely: a new viewer needs new effects). */
  readonly viewer: unknown;

  constructor(lib: EnvLib, viewer: EnvViewer) {
    this.lib = lib;
    this.viewer = viewer;
    viewer.setFxExtra(this);
  }

  private get host(): EnvViewer {
    return this.viewer as EnvViewer;
  }

  get size(): number {
    return this.items.size;
  }

  /** The plan's devices and their states now: effects built where new, rebuilt where they moved, dropped where gone. */
  set(hass: HomeAssistant, b: Building, placed: readonly Marker[], dimmed = false): void {
    const keep = new Set<string>();
    const floors = new Map(b.floors.map((f) => [f.id, f] as const));
    const meters: Marker[] = [];
    const users: Marker[] = [];
    for (const m of placed) {
      const st = hass.states[m.id];
      if (consumerOf(st)) users.push(m);
      const kind = envKind(st);
      if (!kind || keep.has(m.id)) continue;
      if (kind === "flow") {
        meters.push(m);
        continue;
      }
      keep.add(m.id);
      const floor = floors.get(m.floorId);
      if (floor) this.update(m, kind, st!, floor, dimmed);
    }
    for (const m of meters) {
      keep.add(m.id);
      this.updateFlow(hass, m, users, floors, dimmed);
    }
    for (const [id, it] of this.items) {
      if (keep.has(id)) continue;
      this.drop(it);
      this.items.delete(id);
    }
    this.host.invalidate();
  }

  private item(id: string, kind: EnvKind, sig: string): { it: Item; fresh: boolean } {
    const had = this.items.get(id);
    if (had && had.sig === sig && had.kind === kind) return { it: had, fresh: false };
    if (had) this.drop(had);
    const it: Item = { id, kind, sig, parts: [], meshes: [], mats: [], own: [], tex: [], springs: [], on: false, value: 0, since: 0, base: 0, height: 0, packLever: false, seed: hash01(id), mode: 0, piped: false };
    // a rebuilt effect keeps its levels: a moved detector's haze does not fade in again
    if (had) it.springs = had.springs;
    else born.add(it);
    this.items.set(id, it);
    return { it, fresh: true };
  }

  private part(it: Item, floorId: string): THREE.Group {
    const group = new this.lib.Group();
    it.parts.push({ floorId, group });
    return group;
  }

  private mesh(it: Item, into: THREE.Group, geo: THREE.BufferGeometry, mat: THREE.MeshBasicMaterial, order: number): THREE.Mesh {
    const m = new this.lib.Mesh(geo, mat);
    m.renderOrder = order;
    m.frustumCulled = false;
    it.meshes.push(m);
    it.mats.push(mat);
    into.add(m);
    return m;
  }

  private mat(colour: number, map: THREE.Texture | null = null, additive = false): THREE.MeshBasicMaterial {
    const m = new this.lib.MeshBasicMaterial({ color: colour, map, transparent: true, opacity: 0, depthWrite: false, side: this.lib.DoubleSide, forceSinglePass: true });
    if (additive) m.blending = this.lib.AdditiveBlending;
    return m;
  }

  private springs(it: Item, n: number): void {
    while (it.springs.length < n) it.springs.push({ x: 0, v: 0 });
  }

  private update(m: Marker, kind: EnvKind, st: HassEntity, floor: Floor, dimmed: boolean): void {
    const sh = sharedOf(this.lib);
    const f: Furniture | undefined = m.furnitureId ? floor.furniture.find((x) => x.id === m.furnitureId) : undefined;
    if (kind === "haze") {
      // the detector's room (by its own room, else the room it stands in); none: a disc of 2.5 m about it
      const room = floor.rooms.find((r) => r.id === m.roomId) ?? floor.rooms.find((r) => pointInPolygon([m.x, m.z], r.points));
      const poly: Vec2[] = room?.points ?? Array.from({ length: 24 }, (_, i): Vec2 => [m.x + Math.cos((i / 24) * Math.PI * 2) * 2.5, m.z + Math.sin((i / 24) * Math.PI * 2) * 2.5]);
      const { it, fresh } = this.item(m.id, kind, `${floor.id}|${m.x},${m.y},${m.z}|${JSON.stringify(poly)}|${floor.height}`);
      if (fresh) {
        const g = this.part(it, floor.id);
        const sheet = sheetGeo(this.lib, poly);
        it.own.push(sheet);
        for (let i = 0; i < HAZE_DEPTH.length; i++) {
          const map = sh.cloud ? sh.cloud.clone() : null;
          if (map) it.tex.push(map), map.offset.set(it.seed * 3 + i * 0.37, it.seed * 5 + i * 0.61);
          this.mesh(it, g, sheet, this.mat(HAZE_COLOURS.smoke, map), 7 - i);
        }
        // the beacon on the detector
        const beacon = this.mesh(it, g, sh.plane, this.mat(0xff3b4f, sh.puff, true), 9);
        beacon.position.set(m.x, m.y, m.z);
        billboard(beacon);
        this.springs(it, HAZE_DEPTH.length);
      }
      const look = dimmed ? null : hazeLook(st);
      if (look && !it.on) it.since = this.clock;
      it.on = !!look;
      if (look) it.value = look === "smoke" ? 0 : 1;
      const c = it.value ? HAZE_COLOURS.co : HAZE_COLOURS.smoke;
      for (let i = 0; i < HAZE_DEPTH.length; i++) it.mats[i].color.setHex(c);
      it.mats[HAZE_DEPTH.length].color.setHex(it.value ? 0xffb02e : 0xff3b4f);
      it.height = floor.height;
      return;
    }
    if (kind === "valve") {
      const item = f ? packItem(f.type) : undefined;
      // the item's own lever turns when one of its opening parts shows this valve (live-values.ts)
      const slots = item?.slots ?? [];
      const packLever =
        !!f && !!item?.parts && [...liveGroups(item.parts).values()].some((g) => g.bind.kind === "open" && slotEntity(f.binds, g.bind.slot, slots.length || 1, m.id, slotDomains(slots.find((x) => x.id === g.bind.slot))) === m.id);
      const { it, fresh } = this.item(m.id, kind, `${floor.id}|${m.x},${m.y},${m.z}|${packLever}`);
      if (fresh) {
        const g = this.part(it, floor.id);
        g.position.set(m.x, Math.max(0.05, m.y - 0.16), m.z);
        this.mesh(it, g, sh.ring, this.mat(0xff3b4f), 6).scale.setScalar(0.085);
        if (!packLever) {
          // a ball valve's handle seen from above: a dark boss and the lever, along the pipe when open, across when shut
          this.mesh(it, g, sh.disc, this.mat(0x2d3136), 6).scale.setScalar(0.03);
          this.mesh(it, g, sh.bar, this.mat(0xff3b4f), 7).position.y = 0.004;
        }
        it.packLever = packLever;
        this.springs(it, 1);
      }
      const share = valveShare(st);
      // a valve first seen stands where it is; only a change turns its lever
      if (fresh && !had(it)) it.springs[0].x = share ?? 0;
      it.on = !dimmed;
      it.value = share ?? it.springs[0].x;
      it.mode = valveColour(share);
      return;
    }
    if (kind === "mist") {
      const x = f ? f.x : m.x;
      const z = f ? f.z : m.z;
      const top = f ? mountBase(floor, f) + f.h : m.y;
      const { it, fresh } = this.item(m.id, kind, `${floor.id}|${x},${top},${z}`);
      if (fresh) {
        const g = this.part(it, floor.id);
        g.position.set(x, top, z);
        for (let i = 0; i < MIST_N; i++) billboard(this.mesh(it, g, sh.plane, this.mat(0xeaf5ff, sh.puff), 8));
        this.springs(it, 1);
      }
      it.on = !dimmed && mistOn(st);
      return;
    }
    // a water heater: bands round its cylinder (the pack item's, else a 210 litre one under the pin)
    const r = f ? Math.max(f.w, f.d) / 2 + 0.012 : 0.29;
    const base = f ? mountBase(floor, f) : 0;
    const h = f ? f.h : 1.45;
    const x = f ? f.x : m.x;
    const z = f ? f.z : m.z;
    const { it, fresh } = this.item(m.id, kind, `${floor.id}|${x},${z},${r},${base},${h}`);
    if (fresh) {
      const g = this.part(it, floor.id);
      g.position.set(x, base, z);
      const band = bandGeo(this.lib, r, 0.05);
      const line = bandGeo(this.lib, r + 0.004, 0.012);
      it.own.push(band, line);
      this.mesh(it, g, band, this.mat(0x37e0ff), 6).position.y = h * 0.12;
      this.mesh(it, g, line, this.mat(0xff4a3d), 7);
      const glow = this.mesh(it, g, sh.plane, this.mat(0xff8a3d, sh.puff, true), 8);
      glow.position.y = h * 0.5;
      glow.scale.set(r * 3.2, h * 1.1, 1);
      billboard(glow);
      for (let i = 0; i < SHIMMER_N; i++) billboard(this.mesh(it, g, sh.plane, this.mat(0xffb070, sh.puff, true), 8));
      it.base = base;
      it.height = h;
      this.springs(it, 3);
      it.springs[1].x = 0.6;
    }
    const look = heaterLook(st);
    it.on = !dimmed && !!look?.on;
    it.value = look?.heating && !dimmed ? 1 : 0;
    it.mode = modeColour(look?.mode ?? "off");
    if (look) it.since = targetShare(look.target);
    if (fresh && !had(it)) it.springs[1].x = it.since;
  }

  private updateFlow(hass: HomeAssistant, m: Marker, users: readonly Marker[], floors: ReadonlyMap<string, Floor>, dimmed: boolean): void {
    const st = hass.states[m.id];
    const flow = flowOf(st);
    const medium = flow?.medium ?? "water";
    const device = (id: string) => hass.entities?.[id]?.device_id ?? null;
    const own = device(m.id);
    // the plan's devices of the same medium, but not the meter itself (its own total beside it, the same device)
    const to = users.filter((u) => consumerOf(hass.states[u.id]) === medium && u.id !== m.id && !(own && device(u.id) === own) && !(u.floorId === m.floorId && Math.hypot(u.x - m.x, u.z - m.z) < 0.5));
    const levels = new Map([...floors.values()].map((f) => [f.id, { elevation: f.elevation, height: f.height }] as const));
    const routes = to.flatMap((u) => flowRoute(m, u, levels));
    const { it, fresh } = this.item(m.id, "flow", `${m.floorId}|${m.x},${m.z}|${medium}|${JSON.stringify(routes)}`);
    if (fresh) {
      const sh = sharedOf(this.lib);
      const colour = FLOW_COLOURS[medium];
      const g = this.part(it, m.floorId);
      g.position.set(m.x, PIPE_Y + 0.004, m.z);
      // the pulse at the meter
      this.mesh(it, g, sh.ring, this.mat(colour), 6);
      const byFloor = new Map<string, THREE.Group>();
      for (const r of routes) {
        let pg = byFloor.get(r.floorId);
        if (!pg) byFloor.set(r.floorId, (pg = this.part(it, r.floorId)));
        const geo = ribbonGeo(this.lib, r.pts, 0.045);
        it.own.push(geo);
        const map = sh.dash ? sh.dash.clone() : null;
        if (map) it.tex.push(map), map.repeat.set(1 / DASH, 1);
        this.mesh(it, pg, geo, this.mat(colour, map), 5);
      }
      it.piped = routes.length > 0;
      this.springs(it, 1);
    }
    it.value = flow?.lpm ?? 0;
    it.on = !dimmed && it.value >= FLOW_MIN;
  }

  step(now: number, floors: ReadonlyMap<string, FxFloor>, cutWalls: boolean, still: boolean): boolean {
    if (!this.items.size) return false;
    const dt = this.last ? Math.min(0.1, Math.max(0, (now - this.last) / 1000)) : 0;
    this.last = now;
    this.clock += dt;
    const t = this.clock;
    let moving = false;
    for (const it of this.items.values()) {
      let fade = 0;
      for (const p of it.parts) {
        const fv = floors.get(p.floorId);
        if (!fv) {
          p.group.removeFromParent();
          continue;
        }
        if (p.group.parent !== fv.group) fv.group.add(p.group);
        p.group.visible = fv.o > 0.02;
        if (p === it.parts[0]) fade = Math.min(1, fv.o);
      }
      if (!fade) continue;
      const sp = it.springs;
      const ease = (s: Spring, target: number, tau: number) => {
        if (still) {
          s.x = target;
          s.v = 0;
        } else if (ease2(s, target, dt, tau)) moving = true;
      };
      switch (it.kind) {
        case "haze": {
          // smoke gathers under the ceiling and banks down a layer at a time; it drifts slowly, each layer its own way
          const fv = floors.get(it.parts[0].floorId)!;
          const top = (cutWalls ? Math.min(it.height, fv.floor.cut_height) : it.height) - 0.02;
          let shown = false;
          for (let i = 0; i < HAZE_DEPTH.length; i++) {
            ease(sp[i], it.on && (still || t - it.since >= i * HAZE_DELAY) ? 1 : 0, HAZE_TAU);
            const m = it.meshes[i];
            m.visible = sp[i].x > 0.003;
            m.position.y = Math.max(0.1, top - HAZE_DEPTH[i]);
            it.mats[i].opacity = HAZE_ALPHA[i] * sp[i].x * fade;
            const map = it.mats[i].map;
            if (map && !still && m.visible) {
              map.offset.x += dt * (i % 2 ? -0.018 : 0.022);
              map.offset.y += dt * (0.011 + i * 0.004);
            }
            shown ||= m.visible;
          }
          // the beacon beats once a second and a bit while the alarm lasts
          const b = it.meshes[HAZE_DEPTH.length];
          b.visible = it.on;
          b.scale.setScalar(0.2);
          it.mats[HAZE_DEPTH.length].opacity = (still ? 0.9 : 0.35 + 0.55 * (0.5 + 0.5 * Math.cos(t * Math.PI * 1.8))) * fade;
          if (shown && !still) moving = true;
          break;
        }
        case "valve": {
          // the lever turns a quarter turn, eased: along the pipe open, across it shut
          ease(sp[0], it.value, 0.25);
          const c = it.mode;
          for (let i = 0; i < it.mats.length; i++) {
            if (i !== 1 || it.packLever) it.mats[i].color.setHex(c);
            it.mats[i].opacity = (i === 0 ? 0.85 : 0.95) * fade * (it.on ? 1 : 0);
          }
          if (!it.packLever) it.meshes[2].rotation.y = (1 - Math.max(0, Math.min(1, sp[0].x))) * (Math.PI / 2);
          break;
        }
        case "mist": {
          // a soft plume: puffs leave the outlet, rise slower as they go, swell and thin out, swaying a little
          ease(sp[0], it.on ? 1 : 0, 1.2);
          const lvl = sp[0].x;
          for (let i = 0; i < MIST_N; i++) {
            const m = it.meshes[i];
            m.visible = lvl > 0.003;
            if (!m.visible) continue;
            const a = still ? (i + 0.5) / MIST_N : frac(t / MIST_PERIOD + i / MIST_N + it.seed);
            const sway = Math.sin((t * 0.21 + i * 0.37 + it.seed) * Math.PI * 2) * 0.05 * a;
            m.position.set(sway, MIST_RISE * (1 - (1 - a) * (1 - a)), Math.cos((t * 0.17 + i * 0.29) * Math.PI * 2) * 0.035 * a);
            m.scale.setScalar(0.06 + 0.22 * a);
            // dense as it leaves the outlet, thinning out as it spreads
            it.mats[i].opacity = lvl * fade * 0.5 * Math.min(1, a * 25) * Math.pow(1 - a, 1.5);
          }
          if (lvl > 0.003 && !still) moving = true;
          break;
        }
        case "heater": {
          // the band in the mode's colour and the target line while it is on; a warm glow that breathes while it heats,
          // with faint warmth rising over the top
          ease(sp[0], it.on ? 1 : 0, 1);
          ease(sp[1], it.since, 0.6);
          ease(sp[2], it.value, 2.5);
          const on = sp[0].x;
          const heat = sp[2].x;
          it.mats[0].color.setHex(it.mode);
          it.mats[0].opacity = 0.8 * on * fade;
          it.meshes[1].position.y = it.height * (0.1 + 0.85 * sp[1].x);
          it.mats[1].opacity = 0.9 * on * fade;
          it.mats[2].opacity = heat * fade * (still ? 0.4 : 0.36 + 0.06 * Math.sin(t * 1.3 + it.seed * 6));
          it.meshes[2].visible = heat > 0.003;
          for (let i = 0; i < SHIMMER_N; i++) {
            const m = it.meshes[3 + i];
            m.visible = heat > 0.003 && !still;
            if (!m.visible) continue;
            const a = frac(t / 3.2 + i / SHIMMER_N + it.seed);
            m.position.set(Math.sin(t * 0.7 + i * 2.1) * 0.04, it.height + 0.04 + 0.4 * (1 - (1 - a) * (1 - a)), 0);
            m.scale.setScalar(0.12 + 0.12 * a);
            it.mats[3 + i].opacity = heat * fade * 0.2 * Math.sin(Math.PI * a);
          }
          it.meshes[0].visible = it.meshes[1].visible = on > 0.003;
          if (heat > 0.003 && !still) moving = true;
          break;
        }
        case "flow": {
          // dashes run from the meter to the devices, faster with more flow; no devices: a ring goes out from the meter
          ease(sp[0], it.on ? 1 : 0, 0.6);
          const lvl = sp[0].x;
          const speed = dashSpeed(it.value);
          const ring = it.meshes[0];
          const k = still ? 0.5 : frac(t * (0.35 + speed * 0.6));
          ring.visible = lvl > 0.003;
          ring.scale.setScalar(it.piped ? 0.09 : 0.08 + 0.32 * (1 - (1 - k) * (1 - k)));
          it.mats[0].opacity = lvl * fade * (it.piped ? 0.85 : 0.9 * (1 - k));
          for (let i = 1; i < it.meshes.length; i++) {
            it.meshes[i].visible = lvl > 0.003;
            it.mats[i].opacity = lvl * fade * 0.95;
            const map = it.mats[i].map;
            if (map && !still) map.offset.x -= (speed * dt) / DASH;
          }
          if (lvl > 0.003 && !still) moving = true;
          break;
        }
      }
    }
    // the frame after the last move draws the effects standing
    if (!moving) this.last = 0;
    return moving;
  }

  /** Out of the floors (they are rebuilt); the next step puts them back. */
  detach(): void {
    for (const it of this.items.values()) for (const p of it.parts) p.group.removeFromParent();
  }

  dispose(): void {
    for (const it of this.items.values()) this.drop(it);
    this.items.clear();
    this.host.setFxExtra(null);
  }

  private drop(it: Item): void {
    for (const p of it.parts) p.group.removeFromParent();
    for (const m of it.mats) m.dispose();
    // the cloned textures share the canvas; each clone is its own texture on the GPU
    for (const x of it.tex) x.dispose();
    for (const g of it.own) g.dispose();
  }
}
