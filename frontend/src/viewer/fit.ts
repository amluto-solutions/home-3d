/** Camera framing for the house view (#93): how far back the camera stands so the house fits the free part of the screen. */

const DEG = Math.PI / 180;

/** Share of the view kept free on EACH side for the controls over it (0.1 = a tenth at the left and a tenth at the right). */
export interface FitMargin {
  x: number;
  y: number;
}

/**
 * Distance at which a ball of `radius` fits the screen under a vertical field of view `fovDeg` and
 * width/height `aspect`, leaving `margin` free at the edges: the narrower of the two free angles decides.
 */
export function fitDistance(radius: number, fovDeg: number, aspect: number, margin: FitMargin = { x: 0, y: 0 }): number {
  const tv = Math.tan((fovDeg * DEG) / 2);
  const free = (m: number) => Math.max(0.1, 1 - 2 * m);
  const t = Math.min(tv * free(margin.y), tv * aspect * free(margin.x));
  // sin(atan t) = t / √(1 + t²)
  return (radius * Math.sqrt(1 + t * t)) / t;
}

/** A camera pose: how far, which way round, how steep, looking at which point. */
export interface FitView {
  radius: number;
  theta: number;
  phi: number;
  target: { x: number; y: number; z: number };
}

/** Whether the camera still stands (or is headed) where the last fit put it: nobody turned, zoomed or moved it. */
export function stillFitted(fitted: FitView | null, current: FitView): boolean {
  if (!fitted) return false;
  const same = (a: number, b: number, tol: number) => Math.abs(a - b) <= tol;
  const r = Math.max(1, fitted.radius) * 0.01;
  return (
    same(current.radius, fitted.radius, r) &&
    same(current.theta, fitted.theta, 0.005) &&
    same(current.phi, fitted.phi, 0.005) &&
    same(current.target.x, fitted.target.x, r) &&
    same(current.target.y, fitted.target.y, r) &&
    same(current.target.z, fitted.target.z, r)
  );
}

/** Whether a resize frames the house again: the view is still the fitted one and the screen's shape changed noticeably. */
export function refitOnResize(fitted: FitView | null, current: FitView, oldAspect: number, newAspect: number): boolean {
  return Math.abs(Math.log(newAspect / oldAspect)) >= 0.02 && stillFitted(fitted, current);
}

/**
 * The distance of a saved start view on this screen. Start views are saved on wide screens; on a portrait
 * one the camera stands back by as much as a fitted house would, so what was framed still fits across.
 */
export function startViewRadius(radius: number, fovDeg: number, aspect: number): number {
  return radius * Math.max(1, fitDistance(1, fovDeg, aspect) / fitDistance(1, fovDeg, 16 / 9));
}

/** Whether a saved start view was the whole picture (all of `points`) on a usual PC window, not a part of it seen from near. */
export function showsAll(start: Angle & { radius: number }, points: readonly P3[], fovDeg: number): boolean {
  if (!points.length) return false;
  return start.radius >= 0.85 * framePoints(points, start, fovDeg, 900, { w: 1600, h: 900 }, { x: 0.94, y: 0.94 }).radius;
}

/** One floor as the framing sees it: its base height, its height and the outlines of its rooms and outdoor areas. */
export interface FitFloor {
  y0: number;
  height: number;
  rooms: readonly (readonly (readonly [number, number])[])[];
  outdoor: readonly (readonly (readonly [number, number])[])[];
}

export interface FitBox {
  min: [number, number, number];
  max: [number, number, number];
}

/**
 * The box the house view frames (#194): the rooms and, with them, the lawn and terrace around the house, so the
 * roof and the garden are not cropped. A very large plot (a field, a long drive) must not shrink the house to a dot,
 * so outdoor points are held within `reach` (a share of the house's longest side, at least 4 m) of the rooms.
 * Null: nothing to frame.
 */
export function plotBox(floors: readonly FitFloor[], reach = 0.75): FitBox | null {
  const lo: [number, number, number] = [Infinity, Infinity, Infinity];
  const hi: [number, number, number] = [-Infinity, -Infinity, -Infinity];
  const grow = (x: number, y: number, z: number) => {
    lo[0] = Math.min(lo[0], x); lo[1] = Math.min(lo[1], y); lo[2] = Math.min(lo[2], z);
    hi[0] = Math.max(hi[0], x); hi[1] = Math.max(hi[1], y); hi[2] = Math.max(hi[2], z);
  };
  for (const f of floors) {
    for (const room of f.rooms) for (const [x, z] of room) { grow(x, f.y0, z); grow(x, f.y0 + f.height, z); }
  }
  const house = lo[0] <= hi[0];
  const slack = house ? Math.max(4, reach * Math.max(hi[0] - lo[0], hi[2] - lo[2])) : 0;
  const x0 = lo[0] - slack, x1 = hi[0] + slack, z0 = lo[2] - slack, z1 = hi[2] + slack;
  const gy = house ? lo[1] : 0;
  for (const f of floors) {
    for (const area of f.outdoor) {
      for (const [x, z] of area) grow(house ? Math.min(x1, Math.max(x0, x)) : x, house ? gy : f.y0, house ? Math.min(z1, Math.max(z0, z)) : z);
    }
  }
  return lo[0] <= hi[0] ? { min: lo, max: hi } : null;
}

// ---- the picture in the free part of the window (#806, #807) ----
// The rows, tiles and sheets lie over the view. What the camera shows is fitted by the points it has to show (not by a
// ball around them) into the part they leave free, and the camera's lens is shifted there: the view turns and zooms
// round the middle of that part, and a sheet that grows moves the picture without turning it.

/** What lies over the view at each edge (CSS px). */
export interface Insets {
  top: number;
  right: number;
  bottom: number;
  left: number;
  /** The picture keeps the size it has in this width, round the middle of the free part (a sheet that leaves little). */
  wide?: number;
}

export interface Part {
  x: number;
  y: number;
  w: number;
  h: number;
}

export type P3 = readonly [number, number, number];

/** The part of the view that is free. A window with nearly nothing left (a full sheet) keeps a strip: the picture behind it need not shrink to nothing. */
export function freePart(size: { w: number; h: number }, over: Insets | null, margin: FitMargin = { x: 0, y: 0 }): Part {
  const o = over ?? { top: size.h * margin.y, bottom: size.h * margin.y, left: size.w * margin.x, right: size.w * margin.x };
  const axis = (length: number, a: number, b: number): [number, number] => {
    const lo = Math.max(0, a);
    const free = length - lo - Math.max(0, b);
    const least = Math.min(length, Math.max(length * 0.2, 96));
    return free >= least ? [lo, free] : [Math.min(lo, length - least), least];
  };
  const [x, w] = axis(size.w, o.left, o.right);
  const [y, h] = axis(size.h, o.top, o.bottom);
  const wide = Math.max(w, over?.wide ?? 0);
  return { x: x - (wide - w) / 2, y, w: wide, h };
}

/** The angle a view is taken from. */
export interface Angle {
  theta: number;
  phi: number;
}

/** Distance and point to look at so that `points`, seen from `angle`, fill the share `fill` of a part of the view (its height is `viewH` px in all). */
export function framePoints(points: readonly P3[], angle: Angle, fovDeg: number, viewH: number, part: { w: number; h: number }, fill: { x: number; y: number }): { radius: number; target: P3 } {
  const f = viewH / 2 / Math.tan((fovDeg * DEG) / 2);
  const st = Math.sin(angle.theta), ct = Math.cos(angle.theta), sp = Math.sin(angle.phi), cp = Math.cos(angle.phi);
  // the camera's right, its up, and the way from the point it looks at to the camera
  const R: P3 = [ct, 0, -st], U: P3 = [-st * cp, sp, -ct * cp], C: P3 = [st * sp, cp, ct * sp];
  const dot = (p: P3, q: P3) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
  const ps = points.map((p): P3 => [dot(p, R), dot(p, U), dot(p, C)]);
  const mid = (k: 0 | 1 | 2) => (Math.min(...ps.map((p) => p[k])) + Math.max(...ps.map((p) => p[k]))) / 2;
  let a = mid(0), b = mid(1);
  const d = mid(2);
  const nearest = Math.max(...ps.map((p) => p[2])) - d;
  let radius = Math.max(2, nearest * 2 + 4);
  for (let i = 0; i < 24; i++) {
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const p of ps) {
      const k = f / Math.max(0.05 * radius, d + radius - p[2]);
      const x = (p[0] - a) * k, y = (p[1] - b) * k;
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    }
    const s = Math.max((x1 - x0) / Math.max(1, part.w * fill.x), (y1 - y0) / Math.max(1, part.h * fill.y));
    a += (((x0 + x1) / 2) * radius) / f;
    b += (((y0 + y1) / 2) * radius) / f;
    if (!(s > 0)) break;
    // the nearest point stays before the camera
    radius = Math.max(nearest + 0.5, radius * s);
    if (Math.abs(s - 1) < 0.002 && Math.abs(x0 + x1) < 1 && Math.abs(y0 + y1) < 1) break;
  }
  return { radius, target: [a * R[0] + b * U[0] + d * C[0], a * R[1] + b * U[1] + d * C[1], a * R[2] + b * U[2] + d * C[2]] };
}

/** The angle, of those offered, that shows the points largest; one far from `from` has to be worth its turn (`turn`, `tilt`: what a radian costs, as a share of the distance). */
export function bestAngle(points: readonly P3[] | ((at: Angle) => readonly P3[]), from: Angle, offers: readonly Angle[], fovDeg: number, viewH: number, part: { w: number; h: number }, fill: { x: number; y: number }, cost = { turn: 0.15, tilt: 0.3 }): Angle {
  let best = from;
  let least = Infinity;
  for (const o of offers) {
    const away = Math.abs(Math.atan2(Math.sin(o.theta - from.theta), Math.cos(o.theta - from.theta)));
    const c = framePoints(typeof points === "function" ? points(o) : points, o, fovDeg, viewH, part, fill).radius * (1 + cost.turn * away + cost.tilt * Math.abs(o.phi - from.phi));
    if (c < least - 1e-6) {
      least = c;
      best = o;
    }
  }
  return best;
}

/** The corners a house view shows: its rooms from floor to ceiling, the plot around them (held near the house as in plotBox). */
export function plotPoints(floors: readonly FitFloor[], reach = 0.75): P3[] {
  const box = plotBox(floors, reach);
  if (!box) return [];
  const rooms = floors.some((f) => f.rooms.some((r) => r.length));
  const y0 = rooms ? Math.min(...floors.filter((f) => f.rooms.length).map((f) => f.y0)) : 0;
  const out: P3[] = [];
  for (const f of floors) {
    for (const room of f.rooms) for (const [x, z] of room) out.push([x, f.y0, z], [x, f.y0 + f.height, z]);
    for (const area of f.outdoor)
      for (const [x, z] of area) out.push([Math.min(box.max[0], Math.max(box.min[0], x)), rooms ? y0 : f.y0, Math.min(box.max[2], Math.max(box.min[2], z))]);
  }
  return out;
}
