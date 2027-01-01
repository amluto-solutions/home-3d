// The parts of a window with a sloped top, a peak or a triangular shape (#663): its frame, sash, glass, glazing bars,
// the mullions of a glass wall and its blind, all cut to the window's outline. openings.ts calls it only for an opening
// with a head line (build.ts); every other window is drawn as before.

import { Color } from "three";
import type { Vec2 } from "../model.ts";
import { clipWhere, frameBars, inset, outlineOfHead, rectInside, spanAt, type Bar } from "../geometry/window-shape.ts";
import type { OpeningInfo } from "./build.ts";
import { ALWAYS, type GeoBuffer, shade } from "./geo.ts";
import { CHOSEN_MARK, WALL_TINT } from "./palette.ts";

type Tf = (x: number, n: number, y: number) => number[];

/** Frame colours someone chose (#923): what is drawn in one keeps it in every look (palette.ts CHOSEN_MARK). */
const OWN = new WeakSet<Color>();
export const ownPaint = (c: Color): Color => (OWN.add(c), c);
/** Marks what was drawn since `from` when its colour is one of those. */
export function keepOwn(buf: GeoBuffer, from: number, side: Color): void {
  if (OWN.has(side)) for (let i = from; i < buf.c.length; i++) buf.c[i] += CHOSEN_MARK * WALL_TINT;
}

/** What openings.ts draws a window with: its buffers, the window's local frame and the colours of this look. */
export interface WindowPen {
  frames: GeoBuffer;
  glass: GeoBuffer;
  blinds: GeoBuffer;
  tf: Tf;
  cut: number;
  bucket: number;
  frame: Color;
  top: Color;
  glassColor: Color;
}

/** A jamb lower than this carries no hinges: the sash turns about the other side, or tips in where neither is higher. */
const HINGE_JAMB = 0.25;
/** How far the sash of a window without an upright side tips into the room about its sill when it is open (radians). */
export const HOPPER_ANGLE = 0.5;

/** The parts of a flat polygon below and above the cut height, each with its fold. */
function parts(poly: Vec2[], cut: number, bucket: number): [Vec2[], number][] {
  const ys = poly.map((p) => p[1]);
  if (Math.max(...ys) <= cut + 1e-6) return [[poly, ALWAYS]];
  if (Math.min(...ys) >= cut - 1e-6) return [[poly, bucket]];
  return [
    [clipWhere(poly, (p) => cut - p[1]), ALWAYS],
    [clipWhere(poly, (p) => p[1] - cut), bucket],
  ];
}

/** Whether the side p–q runs along one of a bar's mitres. */
function onJoint(bar: Bar, p: Vec2, q: Vec2): boolean {
  return bar.joint.some((joint, i) => {
    if (!joint) return false;
    const a = bar.poly[i];
    const b = bar.poly[(i + 1) % bar.poly.length];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [p, q].every((c) => Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / l < 1e-5);
  });
}

/** A flat polygon (counter-clockwise, [x, height]) as a solid between n0 and n1, in the colours of a box (openings.ts). */
export function slab(buf: GeoBuffer, tf: Tf, bar: Bar, n0: number, n1: number, side: Color, top: Color, cut: number, bucket: number): void {
  const back = shade(side.getHex(), 0.85);
  const upright = shade(side.getHex(), 0.92);
  const under = shade(side.getHex(), 0.6);
  const from = buf.c.length;
  for (const [poly, fold] of parts(bar.poly, cut, bucket)) {
    for (let i = 1; i + 1 < poly.length; i++) {
      const [a, b, c] = [poly[0], poly[i], poly[i + 1]];
      buf.tri(tf(a[0], n1, a[1]), tf(b[0], n1, b[1]), tf(c[0], n1, c[1]), side, side, side, undefined, fold);
      buf.tri(tf(a[0], n0, a[1]), tf(b[0], n0, b[1]), tf(c[0], n0, c[1]), back, back, back, undefined, fold);
    }
    for (let i = 0; i < poly.length; i++) {
      const p = poly[i];
      const q = poly[(i + 1) % poly.length];
      if (onJoint(bar, p, q)) continue;
      // how far this side looks up (1) or down (-1)
      const up = (p[0] - q[0]) / (Math.hypot(q[0] - p[0], q[1] - p[1]) || 1);
      const c = upright.clone().lerp(up > 0 ? top : under, Math.abs(up));
      const [a, b, d, e] = [tf(p[0], n0, p[1]), tf(q[0], n0, q[1]), tf(q[0], n1, q[1]), tf(p[0], n1, p[1])];
      buf.tri(a, b, d, c, c, c, undefined, fold);
      buf.tri(a, d, e, c, c, c, undefined, fold);
    }
  }
  keepOwn(buf, from, side);
}

export const whole = (poly: Vec2[]): Bar => ({ poly, joint: poly.map(() => false) });

/** A flat polygon (glass, cloth), with the texture's place of a point when it has one. */
export function sheet(buf: GeoBuffer, tf: Tf, poly: Vec2[], n: number, color: Color, cut: number, bucket: number, uv: (p: Vec2) => [number, number] = () => [0.5, 0.5]): void {
  if (poly.length < 3) return;
  for (const [part, fold] of parts(poly, cut, bucket))
    for (let i = 1; i + 1 < part.length; i++) {
      const tri = [part[0], part[i], part[i + 1]];
      const [a, b, c] = tri.map((p) => tf(p[0], n, p[1]));
      buf.tri(a, b, c, color, color, color, tri.flatMap(uv), fold);
    }
}

export interface ShapedSash {
  open: number;
  tilt: number;
  /** Opens to the outside (a terrace door). */
  out: boolean;
  side: Color;
  top: Color;
  glass: Color;
  /** The panes its glazing bars part it into, columns by rows; null: one sheet. */
  bars: readonly [number, number] | null;
  /** The free edge's colours while a smart lock is unlocked. */
  edge: [Color, Color] | null;
  openAngle: number;
  tiltAngle: number;
}

/** The side the sash is hinged at: the window's own where its jamb is high enough; "sill" where neither is. */
export function sashHinge(head: readonly Vec2[], sill: number, atStart: boolean): "start" | "end" | "sill" {
  const jamb = (start: boolean) => (start ? head[0][1] : head[head.length - 1][1]) - sill;
  if (jamb(atStart) >= HINGE_JAMB) return atStart ? "start" : "end";
  return jamb(!atStart) >= HINGE_JAMB ? (atStart ? "end" : "start") : "sill";
}

/** A fixed glass front cut to its shape: a slim frame and mullions about every 0.9 m. */
export function shapedGlassWall(info: OpeningInfo, pen: WindowPen, mid: number, fw: number, fd: number): void {
  const outline = outlineOfHead(info.head!, info.sill, info.foot);
  const by = (i: number) => (i === 0 && !info.foot ? 0.03 : fw);
  for (const bar of frameBars(outline, by)) slab(pen.frames, pen.tf, bar, mid - fd, mid + fd, pen.frame, pen.top, pen.cut, pen.bucket);
  const inner = inset(outline, by);
  const W = info.width;
  const n = Math.max(1, Math.round((W - 2 * fw) / 0.9));
  const pane = (W - 2 * fw) / n;
  for (let k = 0; k < n; k++) {
    const x = fw + k * pane;
    if (k) {
      const post = rectInside(inner, x - 0.02, x + 0.02, info.sill, info.top);
      if (post.length) slab(pen.frames, pen.tf, whole(post), mid - fd, mid + fd, pen.frame, pen.top, pen.cut, pen.bucket);
    }
    sheet(pen.glass, pen.tf, rectInside(inner, x + (k ? 0.02 : 0), x + pane - (k < n - 1 ? 0.02 : 0), info.sill, info.top), mid, pen.glassColor, pen.cut, pen.bucket);
  }
}

/** The fixed frame and the one sash of a shaped window; the sash turns or tilts as a rectangular one does. */
export function shapedWindow(info: OpeningInfo, pen: WindowPen, s: ShapedSash, mid: number, fw: number, fd: number): void {
  const { tf, cut, bucket, frames, glass } = pen;
  // a round sash turns past the curve of its own hole: it hangs at the room's face, or the wall would cut into it
  if (info.foot) mid = Math.max(mid, info.faceRoom - 0.02 - fd);
  const outline = outlineOfHead(info.head!, info.sill, info.foot);
  const by = (i: number) => (i === 0 && info.sill <= 0.05 && !info.foot ? 0.03 : fw);
  for (const bar of frameBars(outline, by)) slab(frames, tf, bar, mid - fd, mid + fd, pen.frame, pen.top, cut, bucket);
  const inner = inset(outline, by);
  if (!inner.length) return;
  const xs = inner.map((p) => p[0]);
  const x0 = Math.min(...xs);
  const x1 = Math.max(...xs);
  const y0 = Math.min(...inner.map((p) => p[1]));
  // a round one turns about its side, however small it is
  const hinge = info.foot ? (info.hingeAtStart ? "start" : "end") : sashHinge(info.head!, info.sill, info.hingeAtStart);
  const atStart = hinge !== "end";
  const theta = hinge === "sill" ? 0 : s.open * s.openAngle * (s.out ? -1 : 1);
  const phi = Math.max(s.tilt * s.tiltAngle, hinge === "sill" ? s.open * HOPPER_ANGLE : 0);
  const n0 = mid + fd;
  const n1 = n0 + 0.06;
  // the sash's own measure: u from its hinge side, the height as in the wall
  const own = atStart ? inner.map((p): Vec2 => [p[0] - x0, p[1]]) : inner.map((p): Vec2 => [x1 - p[0], p[1]]).reverse();
  const sashTf: Tf = (u, n, y) => {
    const dy = y - y0;
    const lean = n - n0 + dy * Math.sin(phi);
    const along = u * Math.cos(theta) - lean * Math.sin(theta);
    return tf(atStart ? x0 + along : x1 - along, n0 + lean * Math.cos(theta) + u * Math.sin(theta), y0 + dy * Math.cos(phi));
  };
  const sashCut = y0 + (cut - y0) / Math.cos(phi);
  const sw = 0.055;
  for (const bar of frameBars(own, () => sw)) slab(frames, sashTf, bar, n0, n1, s.side, s.top, sashCut, bucket);
  const pane = inset(own, sw);
  const nm = (n0 + n1) / 2;
  sheet(glass, sashTf, pane, nm, s.glass, sashCut, bucket);
  const put = (poly: Vec2[], a: number, b: number, side: Color, top: Color) => poly.length && slab(frames, sashTf, whole(poly), a, b, side, top, sashCut, bucket);
  if (s.edge && hinge !== "sill") put(clipWhere(inset(own, 0.004), (p) => p[0] - (x1 - x0 - 0.022)), n0 - 0.006, n1 + 0.006, s.edge[0], s.edge[1]);
  if (s.bars && pane.length) {
    const high = Math.max(...own.map((p) => p[1])) - y0;
    const [cols, rows] = s.bars;
    for (let i = 1; i < rows; i++) put(rectInside(pane, 0, x1 - x0, y0 + (high * i) / rows - 0.012, y0 + (high * i) / rows + 0.012), nm - 0.012, nm + 0.012, s.side, s.top);
    for (let i = 1; i < cols; i++) put(rectInside(pane, ((x1 - x0) * i) / cols - 0.012, ((x1 - x0) * i) / cols + 0.012, y0, info.top), nm - 0.012, nm + 0.012, s.side, s.top);
  }
}

/** The blind's box along the slants of `head`, `high` square to them, from n0 to n1. */
function slantedBox(head: readonly Vec2[], pen: WindowPen, n0: number, n1: number, high: number, side: Color): void {
  const last = head.length - 1;
  for (let i = 1; i <= last; i++) {
    const [xa, ya] = head[i - 1];
    const [xb, yb] = head[i];
    const rise = (yb - ya) / (xb - xa || 1);
    // the box ends upright, a little past the window; two boxes meet under the peak
    const a = i === 1 ? xa - 0.04 : xa;
    const b = i === last ? xb + 0.04 : xb;
    const y = (x: number) => ya + (x - xa) * rise;
    const h = high * Math.hypot(1, rise);
    slab(pen.frames, pen.tf, whole([[a, y(a)], [b, y(b)], [b, y(b) + h], [a, y(a) + h]]), n0, n1, side, pen.top, pen.cut, pen.bucket);
  }
}

export interface ShapedBlind {
  /** Closed fraction. */
  closed: number;
  /** Open slats of a venetian blind, or null for a plain one. */
  slats: number | null;
  inside: boolean;
  box: Color;
  /** openings.ts' slats, drawn between `span`'s ends at each height. */
  strips: (n: number, y0: number, span: (y: number) => [number, number] | null) => void;
}

/** A shaped window's blind (a straight one over an arch or a circle): its box follows the slants of the head, its cloth or slats come down within the window's outline. */
export function shapedBlind(info: OpeningInfo, pen: WindowPen, b: ShapedBlind): void {
  const face = b.inside ? info.faceRoom : -info.faceOut;
  const { sill: S, width: W } = info;
  const line = info.hang ?? info.head!;
  const T = Math.max(...line.map((p) => p[1]));
  const [n0, n1, high] = b.inside ? [face, face + 0.07, 0.07] : [face - 0.15, face, 0.08];
  slantedBox(line, pen, n0, n1, high, b.box);
  if (b.closed <= 0.01) return;
  const outline = outlineOfHead(line, S);
  // in front of a round sash, which stands a little into the room
  const clear = info.foot ? 0.025 : 0;
  const bottom = T - b.closed * (T - S);
  // the roller shade covers the reveal's edge a little, beside the window and not under its sill; under the slanted box it ends at the head
  const cloth = b.inside ? outline.map(([x, y], i): Vec2 => (i === 0 ? [x - 0.02, y] : i === 1 ? [x + 0.02, y] : [x < 1e-6 ? x - 0.02 : x > W - 1e-6 ? x + 0.02 : x, y])) : outline;
  if (b.slats !== null) b.strips(b.inside ? face + 0.04 + clear : face - 0.07, bottom, (y) => spanAt(outline, y));
  else {
    const drawn = clipWhere(cloth, (p) => p[1] - bottom);
    if (b.inside) sheet(pen.blinds, pen.tf, drawn, face + 0.03 + clear, new Color(0xffffff), pen.cut, pen.bucket);
    else sheet(pen.blinds, pen.tf, drawn, face - 0.07, new Color(0xffffff), pen.cut, pen.bucket, (p) => [p[0] / W, (T - p[1]) / 0.045]);
  }
  if (b.inside) {
    const rail = rectInside(cloth, -0.02, W + 0.02, bottom, bottom + 0.025);
    if (rail.length) slab(pen.frames, pen.tf, whole(rail), face + 0.02 + clear, face + 0.045 + clear, b.box, pen.top, pen.cut, pen.bucket);
  }
}

/** Mean height of a shaped window above its sill (m): how much light it lets through beside a rectangle. */
export function meanHeight(info: Pick<OpeningInfo, "head" | "foot" | "sill" | "top" | "width">): number {
  if (!info.head) return info.top - info.sill;
  let a = 0;
  for (let i = 1; i < info.head.length; i++) a += ((info.head[i][0] - info.head[i - 1][0]) * (info.head[i][1] + info.head[i - 1][1])) / 2;
  // a round one leaves out as much below as above
  for (let i = 1; info.foot && i < info.foot.length; i++) a -= ((info.foot[i][0] - info.foot[i - 1][0]) * (info.foot[i][1] + info.foot[i - 1][1] - 2 * info.sill)) / 2;
  return a / (info.width || 1) - info.sill;
}
