// Windows with a sloped top, a peak or a triangular shape (#663): pure geometry of the window's outline, used by the
// wall builder, the opening parts, the light and the editor. Everything is flat and convex: points are [along, height]
// in metres, `along` from the opening's start (or any other line the caller measures from).

import type { Opening, Vec2 } from "../model.ts";
import { clipConvex } from "./area.ts";

export const WINDOW_SHAPES = ["slope_left", "slope_right", "peak", "arch", "round"] as const;
export type WindowShape = (typeof WINDOW_SHAPES)[number];

/** The lowest a shaped window may be at its highest point above its sill; anything flatter is drawn as a rectangle. */
const MIN_RISE = 0.1;

/** An arch is drawn as this many straight pieces, and each half of a round window too. */
const ARCH_PIECES = 14;

/** The window's shape, or null for a rectangle (a word this version does not know too). A door may have an arch, with one leaf, two or none. */
export function windowShape(o: Pick<Opening, "type" | "shape"> & Partial<Pick<Opening, "style" | "action">>): WindowShape | null {
  if (o.type === "door") return o.shape === "arch" && o.style !== "sliding" && o.style !== "sidelight" && o.style !== "sidelights" ? "arch" : null;
  return o.type === "window" && (WINDOW_SHAPES as readonly unknown[]).includes(o.shape) ? (o.shape as WindowShape) : null;
}

/** Height of the low side(s) above the sill: the window's own, else half its height (an arch: what makes a half circle); never above the height. */
export function shapeLow(o: Pick<Opening, "height" | "shape_low"> & Partial<Pick<Opening, "shape" | "width">>): number {
  // a round window is a circle, or an oval: nothing of it stands straight
  if (o.shape === "round") return o.height / 2;
  const low = typeof o.shape_low === "number" && Number.isFinite(o.shape_low) ? o.shape_low : o.shape === "arch" && o.width ? o.height - o.width / 2 : o.height / 2;
  return Math.min(o.height, Math.max(0, low));
}

/** The same window seen from the other side of its wall: the low side changes hands. */
export function mirroredShape<T>(shape: T): T | WindowShape {
  return shape === "slope_left" ? "slope_right" : shape === "slope_right" ? "slope_left" : shape;
}

/**
 * The window's head as a line of points from its start (0) to its end (`width`), in heights above the sill, or null for
 * a rectangle. `startIsLeft`: the start is the left side as seen from the room.
 */
export function shapeHead(o: Pick<Opening, "type" | "shape" | "shape_low" | "height"> & Partial<Pick<Opening, "style" | "action" | "width">>, width: number, startIsLeft: boolean): Vec2[] | null {
  const shape = windowShape(o);
  if (!shape) return null;
  const low = shapeLow(o);
  if (shape === "arch" || shape === "round")
    return Array.from({ length: ARCH_PIECES + 1 }, (_, i): Vec2 => {
      const a = (Math.PI * i) / ARCH_PIECES;
      return [(width / 2) * (1 - Math.cos(a)), low + (o.height - low) * Math.sin(a)];
    });
  if (shape === "peak") return [[0, low], [width / 2, o.height], [width, low]];
  return (shape === "slope_left") === startIsLeft ? [[0, low], [width, o.height]] : [[0, o.height], [width, low]];
}

/** Height of a circle's lower half (or an oval's) at `x`. */
const circleFoot = (o: Pick<Opening, "height">, width: number, sill: number, x: number) => sill + (o.height / 2) * (1 - Math.sqrt(Math.max(0, 1 - ((2 * x) / width - 1) ** 2)));

/**
 * The lower half of a round window under its fitted head, at the same places along it, or null for a window that stands
 * on a straight sill.
 */
export function shapeFoot(o: Parameters<typeof windowShape>[0] & Pick<Opening, "height">, head: readonly Vec2[] | null, sill: number): Vec2[] | null {
  if (!head || windowShape(o) !== "round") return null;
  const W = head[head.length - 1][0];
  return head.map(([x, top]): Vec2 => [x, Math.min(top, circleFoot(o, W, sill, x))]);
}

/**
 * A round window as its wall leaves it: its head and foot at the same places, with a point where the wall's top cuts the
 * circle below its middle (beyond it the two lie on each other), and the lowest and highest point that is open. Null
 * for another shape, and where nothing is left.
 */
export function roundHole(o: Parameters<typeof shapeFoot>[0] & Pick<Opening, "sill">, fitted: readonly Vec2[]): { head: Vec2[]; foot: Vec2[]; sill: number; top: number } | null {
  if (windowShape(o) !== "round") return null;
  const W = fitted[fitted.length - 1][0];
  const head: Vec2[] = [];
  const over = (x: number) => headAt(fitted, x) - circleFoot(o, W, o.sill, x);
  fitted.forEach(([x, y], i) => {
    const before = fitted[i - 1];
    if (before && Math.min(over(before[0]), over(x)) < -1e-4 && Math.max(over(before[0]), over(x)) > 1e-4) {
      let [shut, open] = over(x) > 0 ? [before[0], x] : [x, before[0]];
      for (let k = 0; k < 24; k++) {
        const mid = (shut + open) / 2;
        if (over(mid) > 0) open = mid;
        else shut = mid;
      }
      head.push([open, headAt(fitted, open)]);
    }
    head.push([x, y]);
  });
  const foot = shapeFoot(o, head, o.sill)!;
  const isOpen = head.map((p, i) => p[1] - foot[i][1] > 1e-4);
  if (!isOpen.includes(true)) return null;
  return { head, foot, sill: Math.min(...foot.filter((_, i) => isOpen[i]).map((p) => p[1])), top: Math.max(...head.filter((_, i) => isOpen[i]).map((p) => p[1])) };
}

/** Where a straight blind hangs over an arch or a circle: level with its highest point, and along the wall's top, with room for its box, where that is lower. */
export function hangLine(width: number, level: number, wallTop: (x: number) => number): Vec2[] {
  const n = Math.max(2, Math.ceil(width / 0.05) + 1);
  const at = Array.from({ length: n }, (_, i): Vec2 => [(width * i) / (n - 1), Math.min(level, wallTop((width * i) / (n - 1)))]);
  const line: Vec2[] = [];
  for (const p of at) {
    while (line.length > 1) {
      const [a, b] = line.slice(-2);
      if (Math.abs(a[1] + ((p[1] - a[1]) * (b[0] - a[0])) / (p[0] - a[0]) - b[1]) > 1e-3) break;
      line.pop();
    }
    line.push(p);
  }
  return line;
}

/**
 * How level a curved line (an arch, a round window's head or foot) lies at `x`: 1 at its crown, 0 where it stands
 * upright. Smooth along the line, so its short straight pieces do not show.
 */
export function levelAt(line: readonly Vec2[], x: number): number {
  const turn = line.slice(1).map(([bx, by], i) => Math.atan2(by - line[i][1], Math.max(1e-9, bx - line[i][0])));
  const n = turn.length;
  // at a point halfway between its two pieces; at an end the curve runs on
  const at = line.map((_, i) => (n < 2 ? turn[0] : i === 0 ? 1.5 * turn[0] - 0.5 * turn[1] : i === n ? 1.5 * turn[n - 1] - 0.5 * turn[n - 2] : (turn[i - 1] + turn[i]) / 2));
  const angle = headAt(line.map(([px], i): Vec2 => [px, at[i]]), x);
  return Math.cos(Math.min(Math.PI / 2, Math.abs(angle)));
}

/** Height of the head at `x` (between its points straight, past its ends level). */
export function headAt(head: readonly Vec2[], x: number): number {
  if (x <= head[0][0]) return head[0][1];
  for (let i = 1; i < head.length; i++) {
    const [x1, y1] = head[i];
    if (x > x1) continue;
    const [x0, y0] = head[i - 1];
    return x1 - x0 < 1e-9 ? y1 : y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
  }
  return head[head.length - 1][1];
}

/**
 * Head and sill of a shaped window in its wall: `head` as from shapeHead, `sill` the window's own, `wallTop` how high
 * the head may reach at `x`. Every point ends below the wall's top, so a head higher than a sloping wall runs on
 * parallel under it. A sill above the wall's top at a corner comes down to it, as a rectangle's does. Null where
 * nothing of a window is left to see (the caller draws the rectangle it would draw anyway).
 */
export function fitHead(head: readonly Vec2[], sill: number, wallTop: (x: number) => number): { head: Vec2[]; sill: number; top: number } | null {
  const W = head[head.length - 1][0];
  const n = Math.max(2, Math.ceil(W / 0.1) + 1);
  const at = Array.from({ length: n }, (_, i) => (W * i) / (n - 1));
  const own = Math.max(0, Math.min(sill, ...at.map(wallTop)));
  const pts = head.map(([x, y]): Vec2 => [x, Math.min(sill + y, wallTop(x))]);
  // a wall top that dips between two points (a valley): the whole head comes down under it
  const over = Math.max(0, ...at.map((x) => headAt(pts, x) - wallTop(x)));
  const fit = pts.map(([x, y]): Vec2 => [x, Math.max(own, y - over)]);
  const top = Math.max(...fit.map((p) => p[1]));
  return top - own < MIN_RISE ? null : { head: fit, sill: own, top };
}

/** The window's outline, counter-clockwise from its start at the sill (or along its round `foot`); a corner of no height is one point. */
export function outlineOfHead(head: readonly Vec2[], sill: number, foot?: readonly Vec2[] | null): Vec2[] {
  const last = head.length - 1;
  if (foot) {
    // what is open, with the point at either side where head and foot meet
    const open = head.flatMap((p, i) => (p[1] - foot[i][1] > 1e-4 ? [i] : []));
    if (!open.length) return [];
    return [...foot.slice(Math.max(0, open[0] - 1), open[open.length - 1] + 2), ...open.map((i) => head[i]).reverse()].map(([x, y]): Vec2 => [x, y]);
  }
  const pts: Vec2[] = [[head[0][0], sill], [head[last][0], sill]];
  for (let i = last; i >= 0; i--) if ((i > 0 && i < last) || head[i][1] - sill > 1e-4) pts.push([head[i][0], head[i][1]]);
  return pts;
}

/** Signed distance of a point from side `i` of a counter-clockwise outline: positive inside. */
function sideDistance(poly: readonly Vec2[], i: number, p: Vec2): number {
  const a = poly[i];
  const b = poly[(i + 1) % poly.length];
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  return ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) / l;
}

/** The part of a convex polygon where `d` (linear in the point) is not negative. */
export function clipWhere(poly: readonly Vec2[], d: (p: Vec2) => number): Vec2[] {
  const out: Vec2[] = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const da = d(a);
    const db = d(b);
    if (da >= 0) out.push(a);
    if (da >= 0 !== db >= 0) {
      const k = da / (da - db);
      out.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]);
    }
  }
  return cleaned(out);
}

/** Without points that lie on top of each other, and empty when nothing with an area is left. */
function cleaned(poly: readonly Vec2[]): Vec2[] {
  const out = poly.filter((p, i) => {
    const q = poly[(i + 1) % poly.length];
    return Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-6;
  });
  return out.length >= 3 && areaOf(out) > 1e-7 ? out : [];
}

/** Area of a polygon (m²). */
export function areaOf(poly: readonly Vec2[]): number {
  return Math.abs(poly.reduce((a, p, i) => a + p[0] * poly[(i + 1) % poly.length][1] - poly[(i + 1) % poly.length][0] * p[1], 0)) / 2;
}

/**
 * The outline moved in by `by` (one width for every side, or the width of side i), square to each side, so a frame is
 * as wide along a slope as along the sill; a negative width moves it out. Empty when nothing is left.
 */
export function inset(poly: readonly Vec2[], by: number | ((i: number) => number)): Vec2[] {
  const w = typeof by === "number" ? () => by : by;
  const xs = poly.map((p) => p[0]);
  const ys = poly.map((p) => p[1]);
  const m = 10 + Math.max(0, ...poly.map((_, i) => -w(i)));
  const [x0, x1, y0, y1] = [Math.min(...xs) - m, Math.max(...xs) + m, Math.min(...ys) - m, Math.max(...ys) + m];
  let out: Vec2[] = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
  for (let i = 0; i < poly.length; i++) out = clipWhere(out, (p) => sideDistance(poly, i, p) - w(i));
  return out;
}

/** One bar of a frame: its outline, and for each side whether it lies inside the frame (a mitre: no face to draw). */
export interface Bar {
  poly: Vec2[];
  joint: boolean[];
}

/**
 * The frame between an outline and its inset as one bar per side, mitred at the corners. Where the window runs into a
 * point narrower than two bars, the bars meet in the middle and fill it.
 */
export function frameBars(poly: readonly Vec2[], by: (i: number) => number): Bar[] {
  const bars: Bar[] = [];
  for (let i = 0; i < poly.length; i++) {
    const w = by(i);
    let bar = clipWhere(poly, (p) => w - sideDistance(poly, i, p));
    for (let j = 0; j < poly.length && bar.length; j++) if (j !== i) bar = clipWhere(bar, (p) => sideDistance(poly, j, p) / by(j) - sideDistance(poly, i, p) / w);
    if (!bar.length) continue;
    const on = (p: Vec2) => {
      const d = sideDistance(poly, i, p);
      return d < 1e-5 ? 1 : d > w - 1e-5 ? 2 : 0;
    };
    bars.push({ poly: bar, joint: bar.map((p, k) => !on(p) || on(p) !== on(bar[(k + 1) % bar.length])) });
  }
  return bars;
}

/** A rectangle's part inside an outline. */
export function rectInside(outline: readonly Vec2[], x0: number, x1: number, y0: number, y1: number): Vec2[] {
  return x1 - x0 < 1e-6 || y1 - y0 < 1e-6 ? [] : cleaned(clipConvex([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], outline));
}

/** Where the outline is crossed at height `y`: from where to where, or null above and below it. */
export function spanAt(outline: readonly Vec2[], y: number): [number, number] | null {
  const xs: number[] = [];
  for (let i = 0; i < outline.length; i++) {
    const a = outline[i];
    const b = outline[(i + 1) % outline.length];
    if (Math.min(a[1], b[1]) > y || Math.max(a[1], b[1]) < y) continue;
    if (Math.abs(b[1] - a[1]) < 1e-9) xs.push(a[0], b[0]);
    else xs.push(a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]));
  }
  return xs.length && Math.max(...xs) - Math.min(...xs) > 1e-4 ? [Math.min(...xs), Math.max(...xs)] : null;
}

/** Where along a head its height passes `y` (none, one or two places). */
export function headCrossings(head: readonly Vec2[], y: number): number[] {
  const out: number[] = [];
  for (let i = 1; i < head.length; i++) {
    const [x0, y0] = head[i - 1];
    const [x1, y1] = head[i];
    if (y0 < y !== y1 < y) out.push(x0 + ((x1 - x0) * (y - y0)) / (y1 - y0));
  }
  return out;
}

/** The stretch of a shaped window that is open at height `y`: under its head, and over its foot when it has a round one. */
export function openSpan(head: readonly Vec2[], foot: readonly Vec2[] | null | undefined, y: number): [number, number] | null {
  const up = headAbove(head, y);
  const down = foot ? headAbove(foot.map(([x, f]): Vec2 => [x, -f]), -y) : up;
  return up && down ? [Math.max(up[0], down[0]), Math.min(up[1], down[1])] : null;
}

/** The stretch of a head that rises above `y`, or null. */
export function headAbove(head: readonly Vec2[], y: number): [number, number] | null {
  const xs = [...head.filter((p) => p[1] > y).map((p) => p[0]), ...headCrossings(head, y)];
  return xs.length ? [Math.min(...xs), Math.max(...xs)] : null;
}
