// mmWave radar targets and zones on the plan (#624): the maths, free of three.js and of the view, so the editor, the
// lazy layer (radar-layer.ts) and the tests share it.
//
// A radar is a placed device pin with `radar` set. Its place (x, z) and its turn (`rotation`, the way it faces: 0 = +z,
// as cameras) set the sensor's frame; `fov` and `reach` its field of view (defaults RADAR_FOV, RADAR_REACH). Sensors
// such as the LD2450 (ESPHome), Everything Presence One / Lite and the Apollo R PRO-1 / MSR-2 report each target as x
// (across, + = the sensor's right as it looks into the room; `mirror` flips it) and y (straight out) in mm, or as a
// distance and an angle. Zones are polygons in plan metres; one read from the device (its zone number entities) keeps
// the device's zone number so it can be written back as the rectangle round it.

import type { Placement, RadarTarget, RadarZone, Vec2 } from "./model.ts";
import type { HomeAssistant } from "./types.ts";

/** Field of view (degrees) and reach (m) of a radar that sets none: the LD2450's ±60° and 6 m. */
export const RADAR_FOV = 120;
export const RADAR_REACH = 6;
/** At most this many targets and zones per radar (the schema's limits). */
export const MAX_RADAR_TARGETS = 8;
export const MAX_RADAR_ZONES = 16;

const DEG = Math.PI / 180;

/** Where the sensor stands on the plan and which way it faces. */
export interface RadarFrame {
  x: number;
  z: number;
  /** Degrees, as a placement's `rotation`: 0 faces +z. */
  rotation: number;
  /** + x is the sensor's left instead of its right. */
  mirror: boolean;
}

export const frameOf = (pl: Pick<Placement, "x" | "z" | "rotation" | "radar">): RadarFrame => ({
  x: pl.x,
  z: pl.z,
  rotation: pl.rotation ?? 0,
  mirror: pl.radar?.mirror === true,
});

/**
 * A point of the sensor's frame (m: `sx` across, + its right; `sy` straight out) on the plan. Facing +z, the sensor's
 * right is -x (the plan is a view from above), then turned as `pushCameraModel` turns a camera.
 */
export function sensorToPlan(f: RadarFrame, sx: number, sy: number, out: Vec2 = [0, 0]): Vec2 {
  const lx = f.mirror ? sx : -sx;
  const a = f.rotation * DEG;
  const c = Math.cos(a);
  const s = Math.sin(a);
  out[0] = f.x + lx * c - sy * s;
  out[1] = f.z + lx * s + sy * c;
  return out;
}

/** The other way: a plan point in the sensor's frame (m). */
export function planToSensor(f: RadarFrame, x: number, z: number): Vec2 {
  const dx = x - f.x;
  const dz = z - f.z;
  const a = f.rotation * DEG;
  const c = Math.cos(a);
  const s = Math.sin(a);
  const lx = dx * c + dz * s;
  const sy = -dx * s + dz * c;
  return [f.mirror ? lx : -lx, sy];
}

/** A length in the entity's unit, in metres (no unit: mm, as the sensors report). */
export function toMetres(v: number, unit: unknown): number {
  switch (String(unit ?? "mm").toLowerCase()) {
    case "m":
      return v;
    case "cm":
      return v / 100;
    case "in":
      return v * 0.0254;
    case "ft":
      return v * 0.3048;
    default:
      return v / 1000;
  }
}

/** Metres in the entity's unit (for writing a zone back). */
export const fromMetres = (m: number, unit: unknown): number => m / toMetres(1, unit);

type States = HomeAssistant["states"];

const numberOf = (states: States, id: string): { v: number; unit: unknown } | null => {
  const st = states[id];
  if (!st || st.state === "unavailable" || st.state === "unknown" || st.state === "") return null;
  const v = Number(st.state);
  return Number.isFinite(v) ? { v, unit: st.attributes?.unit_of_measurement } : null;
};

/**
 * One target in the sensor's frame (m), or null while it reports none: unavailable or unknown, or x and y both 0 (an
 * LD2450 reports an empty slot so), or a distance of 0.
 */
export function readTarget(states: States, t: RadarTarget): Vec2 | null {
  const a = numberOf(states, t.x);
  const b = numberOf(states, t.y);
  if (!a || !b) return null;
  if (t.polar) {
    const d = toMetres(a.v, a.unit);
    if (!(d > 0)) return null;
    const ang = String(b.unit ?? "°").toLowerCase() === "rad" ? b.v : b.v * DEG;
    return [d * Math.sin(ang), d * Math.cos(ang)];
  }
  if (a.v === 0 && b.v === 0) return null;
  return [toMetres(a.v, a.unit), toMetres(b.v, b.unit)];
}

// ---- found on the device ----

/** A zone the device itself has: its corner numbers (any may be missing) and its occupancy sensor. */
export interface DeviceZone {
  n: number;
  x1: string | null;
  y1: string | null;
  x2: string | null;
  y2: string | null;
  occupancy: string | null;
}

export interface FoundRadar {
  targets: RadarTarget[];
  zones: DeviceZone[];
}

const TARGET_RE = /^sensor\..*?target_?(\d+)_(x|y|distance|angle)$/;
const ZONE_NUM_RE = /^number\..*?zone_?(\d+)_(.+)$/;
const ZONE_BIN_RE = /^binary_sensor\..*?zone_?(\d+)(?:_(occupancy|presence|occupied|present))?$/;

/** Which corner number a zone number entity's ending names (begin_x, x_begin, start_x, x1 …), or null. */
export function zoneCorner(suffix: string): "x1" | "y1" | "x2" | "y2" | null {
  const axis = /(^|_)x(_|$|[12])/.test(suffix) ? "x" : /(^|_)y(_|$|[12])/.test(suffix) ? "y" : null;
  if (!axis) return null;
  const end = /(end|stop|2)/.test(suffix);
  const begin = /(begin|start|1)/.test(suffix);
  if (end === begin) return null;
  return `${axis}${end ? 2 : 1}` as "x1" | "y1" | "x2" | "y2";
}

/** The entities of the Home Assistant device the entity belongs to (none: just itself). */
export function deviceEntities(hass: Pick<HomeAssistant, "entities">, entityId: string): string[] {
  const reg = hass.entities;
  const device = reg?.[entityId]?.device_id;
  if (!reg || !device) return [entityId];
  const out: string[] = [];
  for (const id in reg) if (reg[id]?.device_id === device) out.push(id);
  return out.sort();
}

/**
 * The target sensors and zones of a radar's device, by their entity ids: `…_target_1_x` / `…_target_1_y` (or
 * `…_distance` / `…_angle`), `number.…_zone_1_begin_x` … and `binary_sensor.…_zone_1_occupancy` (or `…_zone_1`).
 */
export function findRadar(hass: Pick<HomeAssistant, "entities">, entityId: string): FoundRadar {
  const byTarget = new Map<number, Partial<Record<"x" | "y" | "distance" | "angle", string>>>();
  const byZone = new Map<number, DeviceZone>();
  const zone = (n: number) => {
    let z = byZone.get(n);
    if (!z) byZone.set(n, (z = { n, x1: null, y1: null, x2: null, y2: null, occupancy: null }));
    return z;
  };
  for (const id of deviceEntities(hass, entityId)) {
    let m = TARGET_RE.exec(id);
    if (m) {
      const n = Number(m[1]);
      const t = byTarget.get(n) ?? {};
      t[m[2] as "x"] ??= id;
      byTarget.set(n, t);
      continue;
    }
    m = ZONE_NUM_RE.exec(id);
    if (m) {
      const corner = zoneCorner(m[2]);
      if (corner) zone(Number(m[1]))[corner] ??= id;
      continue;
    }
    m = ZONE_BIN_RE.exec(id);
    if (m) {
      const z = zone(Number(m[1]));
      // the occupancy sensor wins over a plain "zone 1" one
      if (!z.occupancy || m[2]) z.occupancy = id;
    }
  }
  const targets: RadarTarget[] = [];
  for (const [, t] of [...byTarget].sort((a, b) => a[0] - b[0])) {
    if (t.x && t.y) targets.push({ x: t.x, y: t.y });
    else if (t.distance && t.angle) targets.push({ x: t.distance, y: t.angle, polar: true });
  }
  return { targets: targets.slice(0, MAX_RADAR_TARGETS), zones: [...byZone.values()].sort((a, b) => a.n - b.n).slice(0, MAX_RADAR_ZONES) };
}

/** The targets a radar reads: chosen by hand, else those found on its device. */
export function radarTargets(hass: Pick<HomeAssistant, "entities">, pl: Pick<Placement, "entity_id" | "radar">): RadarTarget[] {
  const own = pl.radar?.targets;
  return own?.length ? own : findRadar(hass, pl.entity_id).targets;
}

const round2 = (v: number) => Math.round(v * 100) / 100;

/** A rectangle of the sensor's frame (m) as a polygon on the plan (rounded to cm). */
export function rectToPlan(f: RadarFrame, x1: number, y1: number, x2: number, y2: number): Vec2[] {
  return [
    [x1, y1],
    [x2, y1],
    [x2, y2],
    [x1, y2],
  ].map(([sx, sy]) => {
    const p = sensorToPlan(f, sx, sy);
    return [round2(p[0]), round2(p[1])] as Vec2;
  });
}

/** The device's zones as plan zones: those with all four corner numbers set (an unused zone is all 0). */
export function importZones(states: States, f: RadarFrame, zones: readonly DeviceZone[]): RadarZone[] {
  const out: RadarZone[] = [];
  for (const z of zones) {
    if (!z.x1 || !z.y1 || !z.x2 || !z.y2) continue;
    const v = [z.x1, z.y1, z.x2, z.y2].map((id) => numberOf(states, id));
    if (v.some((n) => !n)) continue;
    const [x1, y1, x2, y2] = v.map((n) => toMetres(n!.v, n!.unit));
    if (Math.abs(x2 - x1) < 0.05 || Math.abs(y2 - y1) < 0.05) continue;
    out.push({ id: `zone_${z.n}`, name: null, points: rectToPlan(f, x1, y1, x2, y2), occupancy: z.occupancy, device_zone: z.n });
  }
  return out;
}

/**
 * A zone written back to its device: the rectangle of the sensor's frame round its polygon, each corner in its
 * number's unit and range (rounded to whole units). Null where the device has no such numbers.
 */
export function zoneWrites(states: States, f: RadarFrame, zone: Pick<RadarZone, "points">, dz: DeviceZone): { entity: string; value: number }[] | null {
  if (!dz.x1 || !dz.y1 || !dz.x2 || !dz.y2 || zone.points.length < 3) return null;
  let x1 = Infinity;
  let y1 = Infinity;
  let x2 = -Infinity;
  let y2 = -Infinity;
  for (const p of zone.points) {
    const [sx, sy] = planToSensor(f, p[0], p[1]);
    x1 = Math.min(x1, sx);
    x2 = Math.max(x2, sx);
    y1 = Math.min(y1, sy);
    y2 = Math.max(y2, sy);
  }
  const out: { entity: string; value: number }[] = [];
  for (const [id, m] of [
    [dz.x1, x1],
    [dz.y1, y1],
    [dz.x2, x2],
    [dz.y2, y2],
  ] as const) {
    const a = states[id]?.attributes ?? {};
    let v = Math.round(fromMetres(m, a.unit_of_measurement));
    if (typeof a.min === "number") v = Math.max(a.min, v);
    if (typeof a.max === "number") v = Math.min(a.max, v);
    out.push({ entity: id, value: v });
  }
  return out;
}

// ---- drawing helpers ----

/** The field of view as a polygon on the plan: the sensor first, then the arc (a full circle at 360°). */
export function wedge(f: RadarFrame, fov: number, reach: number, steps = 24): Vec2[] {
  const full = fov >= 359.5;
  const pts: Vec2[] = full ? [] : [[f.x, f.z]];
  const half = (Math.min(360, fov) / 2) * DEG;
  const n = full ? steps * 2 : steps;
  for (let i = 0; i <= n; i++) {
    if (full && i === n) break;
    const a = -half + (2 * half * i) / n;
    pts.push(sensorToPlan(f, reach * Math.sin(a), reach * Math.cos(a)));
  }
  return pts;
}

/** Whether a point lies inside a polygon (even-odd). */
export function inside(p: Vec2, poly: readonly Vec2[]): boolean {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i];
    const [xj, zj] = poly[j];
    if (zi > p[1] !== zj > p[1] && p[0] < ((xj - xi) * (p[1] - zi)) / (zj - zi) + xi) hit = !hit;
  }
  return hit;
}

const area2 = (poly: readonly Vec2[]) => {
  let s = 0;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) s += (poly[j][0] - poly[i][0]) * (poly[j][1] + poly[i][1]);
  return s;
};

/** Triangles of a simple polygon (ear clipping; any winding): index triples. */
export function triangulate(poly: readonly Vec2[]): number[] {
  const n = poly.length;
  if (n < 3) return [];
  const idx = [...Array(n).keys()];
  if (area2(poly) < 0) idx.reverse();
  const out: number[] = [];
  const cross = (a: Vec2, b: Vec2, c: Vec2) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const inTri = (p: Vec2, a: Vec2, b: Vec2, c: Vec2) => cross(a, b, p) >= 0 && cross(b, c, p) >= 0 && cross(c, a, p) >= 0;
  let guard = n * n;
  while (idx.length > 3 && guard-- > 0) {
    let cut = false;
    for (let i = 0; i < idx.length; i++) {
      const ia = idx[(i + idx.length - 1) % idx.length];
      const ib = idx[i];
      const ic = idx[(i + 1) % idx.length];
      const [a, b, c] = [poly[ia], poly[ib], poly[ic]];
      // the plan's z runs down: a counter-clockwise polygon (after the turn above) has its ears on this side
      if (cross(a, b, c) <= 0) continue;
      if (idx.some((k) => k !== ia && k !== ib && k !== ic && inTri(poly[k], a, b, c))) continue;
      out.push(ia, ib, ic);
      idx.splice(i, 1);
      cut = true;
      break;
    }
    if (!cut) break;
  }
  if (idx.length === 3) out.push(idx[0], idx[1], idx[2]);
  else if (idx.length > 3) for (let i = 1; i < idx.length - 1; i++) out.push(idx[0], idx[i], idx[i + 1]);
  return out;
}

// ---- smooth motion ----

/** Moves under this (m) are sensor noise: the dot stays. */
export const DEADBAND = 0.04;
/** The time the dot takes to catch up (s): eased, as a person walks. */
export const SMOOTH_TIME = 0.35;
/** The fastest a dot moves (m/s): a person walking briskly. */
export const MAX_SPEED = 3;
/** A reading further than this (m) from the dot is someone else: the dot fades out and comes back there. */
export const JUMP = 2.5;
/** Fade in and out (s). */
export const FADE = 0.3;

/**
 * One target's dot: its goal follows the readings (a dead band against noise), the dot follows its
 * goal with a critically damped spring at no more than MAX_SPEED, so it eases off and in and never jumps; it fades in
 * where a target appears and out where it goes. Plain numbers: no allocation per frame.
 */
export class Track {
  /** The fastest this dot moves (m/s), the reading that counts as a jump (m) and the noise it ignores (m). */
  private readonly maxSpeed: number;
  private readonly jump: number;
  private readonly deadband: number;
  x = 0;
  z = 0;
  vx = 0;
  vz = 0;
  /** The goal (the smoothed reading). */
  gx = 0;
  gz = 0;
  /** 0 hidden … 1 shown. */
  alpha = 0;
  present = false;
  /** A far reading waiting for the fade out (then the dot moves there at once, hidden). */
  private jumpTo: Vec2 | null = null;

  /** Limits other than a radar target's (#637: a person's dot walks at most 2 m/s, a BLE fix is noisier). */
  constructor(limits: { maxSpeed?: number; jump?: number; deadband?: number } = {}) {
    this.maxSpeed = limits.maxSpeed ?? MAX_SPEED;
    this.jump = limits.jump ?? JUMP;
    this.deadband = limits.deadband ?? DEADBAND;
  }

  /** A new reading (plan m), or null: the target is gone. `far`: treat it as a jump whatever the distance (a floor change). */
  measure(p: Vec2 | null, far = false): void {
    if (!p) {
      this.present = false;
      this.jumpTo = null;
      return;
    }
    if (this.alpha <= 0.001 && !this.present) {
      // appears where it is
      this.x = this.gx = p[0];
      this.z = this.gz = p[1];
      this.vx = this.vz = 0;
      this.present = true;
      this.jumpTo = null;
      return;
    }
    this.present = true;
    if (far || Math.hypot(p[0] - this.x, p[1] - this.z) > this.jump) {
      this.jumpTo = [p[0], p[1]];
      return;
    }
    this.jumpTo = null;
    const dx = p[0] - this.gx;
    const dz = p[1] - this.gz;
    if (Math.hypot(dx, dz) < this.deadband) return;
    // the goal is the reading itself (the dot reaches where the target stands, also when no newer reading follows);
    // the spring below is the smoothing
    this.gx = p[0];
    this.gz = p[1];
  }

  /** One step of dt seconds; true while it still moves or fades. */
  step(dt: number): boolean {
    dt = Math.min(Math.max(dt, 0), 0.1);
    const fadeOut = !this.present || this.jumpTo !== null;
    const goal = fadeOut ? 0 : 1;
    const da = dt / FADE;
    this.alpha = goal > this.alpha ? Math.min(goal, this.alpha + da) : Math.max(goal, this.alpha - da);
    if (this.jumpTo && this.alpha <= 0) {
      this.x = this.gx = this.jumpTo[0];
      this.z = this.gz = this.jumpTo[1];
      this.vx = this.vz = 0;
      this.jumpTo = null;
    }
    // a critically damped spring towards the goal (as Unity's SmoothDamp), its pull capped at MAX_SPEED
    const omega = 2 / SMOOTH_TIME;
    const k = omega * dt;
    const e = 1 / (1 + k + 0.48 * k * k + 0.235 * k * k * k);
    let cx = this.x - this.gx;
    let cz = this.z - this.gz;
    const maxLen = this.maxSpeed * SMOOTH_TIME;
    const len = Math.hypot(cx, cz);
    if (len > maxLen) {
      cx *= maxLen / len;
      cz *= maxLen / len;
    }
    const tx = this.x - cx;
    const tz = this.z - cz;
    const ux = (this.vx + omega * cx) * dt;
    const uz = (this.vz + omega * cz) * dt;
    this.vx = (this.vx - omega * ux) * e;
    this.vz = (this.vz - omega * uz) * e;
    let nx = tx + (cx + ux) * e;
    let nz = tz + (cz + uz) * e;
    // no overshoot past the goal
    if ((this.gx - this.x) * (nx - this.gx) + (this.gz - this.z) * (nz - this.gz) > 0) {
      nx = this.gx;
      nz = this.gz;
      this.vx = this.vz = 0;
    }
    // the speed itself never above MAX_SPEED
    const sp = Math.hypot(this.vx, this.vz);
    if (sp > this.maxSpeed) {
      this.vx *= this.maxSpeed / sp;
      this.vz *= this.maxSpeed / sp;
    }
    this.x = nx;
    this.z = nz;
    const moving = Math.abs(this.x - this.gx) > 1e-3 || Math.abs(this.z - this.gz) > 1e-3 || Math.hypot(this.vx, this.vz) > 1e-3;
    return moving || this.alpha !== goal || this.jumpTo !== null;
  }
}
