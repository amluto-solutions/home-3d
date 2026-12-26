// The camera of the shared picture and video (#717): one slow turn round the house, and the framing that keeps the
// whole house in the picture from every side, in every shape. Pure maths, tested in node.

export type Point = readonly [number, number, number];

export interface Shape {
  id: ShapeId;
  /** Width and height of the picture. */
  picture: readonly [number, number];
  /** Of the video, and of the smaller one for devices that can not make the first. Even numbers: H.264 needs them. */
  video: readonly [number, number];
  small: readonly [number, number];
}

export type ShapeId = "wide" | "square" | "tall";

export const SHAPES: readonly Shape[] = [
  { id: "wide", picture: [2560, 1440], video: [1920, 1080], small: [1280, 720] },
  { id: "square", picture: [2048, 2048], video: [1080, 1080], small: [720, 720] },
  { id: "tall", picture: [1440, 2560], video: [1080, 1920], small: [720, 1280] },
];

export const TURN_SECONDS = 10;
export const FPS = 30;
export const FRAMES = TURN_SECONDS * FPS;

/**
 * How far round the turn is at a share `t` (0 to 1) of the time: it starts from rest, gathers speed over the first
 * stretch, keeps it, and comes to rest where it began. At both ends the camera stands still, so the loop has no jolt.
 */
export function turnAt(t: number, ramp = 0.22): number {
  const x = Math.min(1, Math.max(0, t));
  // the speed rises and falls as a half cosine; its area over the ramp is half the ramp
  const top = 1 / (1 - ramp);
  const up = (s: number) => (top * (s - (ramp / Math.PI) * Math.sin((Math.PI * s) / ramp))) / 2;
  if (x < ramp) return up(x);
  if (x > 1 - ramp) return 1 - up(1 - x);
  return up(ramp) + top * (x - ramp);
}

/** The angle of frame `i` of `n`: the frame after the last would be the first again. */
export const frameAngle = (i: number, n: number, start: number): number => start + 2 * Math.PI * turnAt(i / n);

export interface Framing {
  target: [number, number, number];
  radius: number;
}

const DEG = Math.PI / 180;

/**
 * The points that can touch the edge of the picture from some side, out of all the points of the house: in slices of
 * its height, those furthest out in each direction. (A turn looks at thousands of points from dozens of sides.)
 */
export function outline(points: Iterable<Point>, slices = 14, directions = 32): Point[] {
  let lo = Infinity;
  let hi = -Infinity;
  const all: Point[] = [];
  for (const p of points) {
    if (!Number.isFinite(p[0] + p[1] + p[2])) continue;
    all.push(p);
    lo = Math.min(lo, p[1]);
    hi = Math.max(hi, p[1]);
  }
  if (!all.length) return [];
  const step = (hi - lo) / slices || 1;
  const best = new Map<number, { p: Point; v: number }>();
  const dirs = Array.from({ length: directions }, (_, i) => [Math.cos((2 * Math.PI * i) / directions), Math.sin((2 * Math.PI * i) / directions)] as const);
  for (const p of all) {
    const s = Math.min(slices - 1, Math.floor((p[1] - lo) / step));
    for (let d = 0; d < directions; d++) {
      const v = p[0] * dirs[d]![0] + p[2] * dirs[d]![1];
      const key = s * directions + d;
      const had = best.get(key);
      if (!had || v > had.v) best.set(key, { p, v });
    }
  }
  // the real point, and the top and foot of its slice: what lies between two kept points is inside then
  const out: Point[] = [];
  for (const [key, { p }] of best) {
    const s = Math.floor(key / directions);
    out.push([p[0], lo + s * step, p[2]], [p[0], lo + (s + 1) * step, p[2]]);
  }
  return out;
}

/** The middle of the smallest box round the points as seen from above. */
function middle(points: readonly Point[]): [number, number] {
  let [x0, x1, z0, z1] = [Infinity, -Infinity, Infinity, -Infinity];
  for (const [x, , z] of points) {
    x0 = Math.min(x0, x);
    x1 = Math.max(x1, x);
    z0 = Math.min(z0, z);
    z1 = Math.max(z1, z);
  }
  return [(x0 + x1) / 2, (z0 + z1) / 2];
}

/** The free part of the picture, as tangents of the view's angles: across, up and down. */
interface Free {
  side: number;
  up: number;
  down: number;
}

/** A point as the camera at `a`, `phi` sees it from its target: towards the camera, to the right and up. */
const seen = (p: Point, target: Point, sa: number, ca: number, sp: number, cp: number): [number, number, number] => {
  const x = p[0] - target[0];
  const y = p[1] - target[1];
  const z = p[2] - target[2];
  return [x * sp * sa + y * cp + z * sp * ca, x * ca - z * sa, -x * cp * sa + y * sp - z * cp * ca];
};

/** How far the camera has to stand for all points to lie in the free part of the picture, from the angles given. */
function distance(points: readonly Point[], target: Point, angles: readonly number[], phi: number, free: Free): number {
  const [sp, cp] = [Math.sin(phi), Math.cos(phi)];
  let r = 0;
  for (const a of angles) {
    const [sa, ca] = [Math.sin(a), Math.cos(a)];
    for (const p of points) {
      const [near, right, up] = seen(p, target, sa, ca, sp, cp);
      r = Math.max(r, near + Math.abs(right) / free.side, near + (up > 0 ? up / free.up : -up / free.down));
    }
  }
  return r;
}

/** The edges of what is seen from a distance, as tangents: left, right, foot, top. */
function edges(points: readonly Point[], target: Point, r: number, angles: readonly number[], phi: number): [number, number, number, number] {
  const [sp, cp] = [Math.sin(phi), Math.cos(phi)];
  const e: [number, number, number, number] = [Infinity, -Infinity, Infinity, -Infinity];
  for (const a of angles) {
    const [sa, ca] = [Math.sin(a), Math.cos(a)];
    for (const p of points) {
      const [near, right, up] = seen(p, target, sa, ca, sp, cp);
      const d = Math.max(0.1, r - near);
      e[0] = Math.min(e[0], right / d);
      e[1] = Math.max(e[1], right / d);
      e[2] = Math.min(e[2], up / d);
      e[3] = Math.max(e[3], up / d);
    }
  }
  return e;
}

export interface FitOptions {
  /** Width over height. */
  aspect: number;
  /** The camera's vertical field of view in degrees. */
  fov: number;
  /** How steep it looks down (0 = straight down). */
  phi: number;
  /** Share of the picture kept free at each side, at the top and at the foot. */
  margin?: { x: number; top: number; bottom: number };
  /** One side only (a picture); none = the whole turn. */
  theta?: number;
}

/** The house takes 86 % of the picture's width or 84 % of its height, whichever is full first (#829). */
const MARGIN = { x: 0.07, top: 0.075, bottom: 0.085 };

/** How much of the picture's width and height the points take from one side. */
export function spread(points: readonly Point[], f: Framing, o: { aspect: number; fov: number; theta: number; phi: number }): [number, number] {
  if (!points.length) return [0, 0];
  const [left, right, foot, top] = edges(points, f.target, f.radius, [o.theta], o.phi);
  const tan = Math.tan((o.fov * DEG) / 2);
  return [(right - left) / (2 * tan * o.aspect), (top - foot) / (2 * tan)];
}

/** Where the camera looks and how far away it stands, so that the house fits from the side(s) asked for. */
export function frame(points: readonly Point[], o: FitOptions): Framing {
  if (!points.length) return { target: [0, 1, 0], radius: 12 };
  const m = o.margin ?? MARGIN;
  const tan = Math.tan((o.fov * DEG) / 2);
  const free: Free = { side: tan * o.aspect * (1 - 2 * m.x), up: tan * (1 - 2 * m.top), down: tan * (1 - 2 * m.bottom) };
  const one = o.theta !== undefined;
  const angles = one ? [o.theta!] : Array.from({ length: 48 }, (_, i) => (i * Math.PI) / 24);
  const [x, z] = middle(points);
  let y0 = Infinity;
  let y1 = -Infinity;
  for (const p of points) {
    y0 = Math.min(y0, p[1]);
    y1 = Math.max(y1, p[1]);
  }
  const target: [number, number, number] = [x, (y0 + y1) / 2, z];
  let radius = distance(points, target, angles, o.phi, free);
  // put the house in the middle of the free part, from there see how near the camera may come, and again: it settles
  // within a few rounds. A turn goes round the middle of the plan, so only its height moves.
  for (let i = 0; i < (one ? 10 : 6); i++) {
    const [left, right, foot, top] = edges(points, target, radius, angles, o.phi);
    const lift = ((top + foot) / 2 - (free.up - free.down) / 2) * radius;
    if (one) {
      const side = ((left + right) / 2) * radius;
      const [sa, ca, sp, cp] = [Math.sin(o.theta!), Math.cos(o.theta!), Math.sin(o.phi), Math.cos(o.phi)];
      target[0] += ca * side - cp * sa * lift;
      target[1] += sp * lift;
      target[2] -= sa * side + cp * ca * lift;
    } else target[1] += lift / Math.max(0.3, Math.sin(o.phi));
    radius = distance(points, target, angles, o.phi, free);
  }
  return { target, radius: Math.max(2, radius) };
}

/**
 * The framing for each side of a turn: the camera goes round the middle of the house and comes a little nearer where the
 * house is narrow, so that it stays large; the way in and out is as slow as the turn.
 */
export function turnFraming(points: readonly Point[], o: Omit<FitOptions, "theta">): (theta: number) => Framing {
  const whole = frame(points, o);
  const n = 72;
  const m = o.margin ?? MARGIN;
  const tan = Math.tan((o.fov * DEG) / 2);
  const free: Free = { side: tan * o.aspect * (1 - 2 * m.x), up: tan * (1 - 2 * m.top), down: tan * (1 - 2 * m.bottom) };
  const need = Array.from({ length: n }, (_, i) => distance(points, whole.target, [(2 * Math.PI * i) / n], o.phi, free));
  // the farthest of the sides near by, then the mean of those: never nearer than a side needs, and smooth
  const w = 4;
  const near = (list: readonly number[], i: number) => Array.from({ length: 2 * w + 1 }, (_, k) => list[(i + k - w + n) % n]!);
  const top = need.map((_, i) => Math.max(...near(need, i)));
  const smooth = top.map((_, i) => near(top, i).reduce((s, v) => s + v, 0) / (2 * w + 1));
  return (theta) => {
    const at = ((((theta / (2 * Math.PI)) % 1) + 1) % 1) * n;
    const i = Math.floor(at) % n;
    return { target: whole.target, radius: points.length ? smooth[i]! + (smooth[(i + 1) % n]! - smooth[i]!) * (at - Math.floor(at)) : whole.radius };
  };
}

/** Where a point lies in the picture: -1 to 1 across and up. */
export function project(p: Point, f: Framing, theta: number, phi: number, fov: number, aspect: number): [number, number] {
  const x = p[0] - f.target[0];
  const y = p[1] - f.target[1];
  const z = p[2] - f.target[2];
  const near = x * Math.sin(phi) * Math.sin(theta) + y * Math.cos(phi) + z * Math.sin(phi) * Math.cos(theta);
  const right = x * Math.cos(theta) - z * Math.sin(theta);
  const up = -x * Math.cos(phi) * Math.sin(theta) + y * Math.sin(phi) - z * Math.cos(phi) * Math.cos(theta);
  const t = Math.tan((fov * DEG) / 2) * (f.radius - near);
  return [right / (t * aspect), up / t];
}
