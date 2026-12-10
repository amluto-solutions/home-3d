// The plan of one floor as a drawing sheet to scale (#634): walls (cut, filled), doors with their swing, windows,
// furniture outlines, room names with their area and size, a dimension chain along every outer wall (its pieces between
// the openings, and the whole length), a scale bar, a north arrow and a title block, on A4 or A3. Pure: plan in, sheet out.

import { generateWalls, type Wall } from "../geometry/walls.ts";
import { innerPoint, isLamp, pointInPolygon, polygonArea, type Building, type Floor, type Vec2 } from "../model.ts";
import { planOpenings } from "../plan2d/scene.ts";
import { areaText, formatImperial, type LengthUnit } from "../units.ts";
import { arcCurves, circlePath, linePath, polyPath, textWidth, type PathCmd, type Sheet, type SheetItem } from "./sheet.ts";

export type Paper = "a4" | "a3";
export type Orientation = "portrait" | "landscape";

/** The scales offered (1:n); "auto" takes the largest drawing that fits. */
export const SCALES = [50, 100, 200, 500] as const;

export interface PlanSheetOptions {
  paper: Paper;
  orientation: Orientation;
  scale: number | "auto";
  furniture: boolean;
  /** The title block: the home's name and the day (as shown). */
  home: string;
  date: string;
  unit: LengthUnit;
  /** A number in the user's language with `digits` decimals. */
  num: (v: number, digits: number) => string;
  /** Texts of the title block: "Scale {scale}", "Dimensions in metres". */
  scaleText: (scale: string, paper: string) => string;
  unitsText: string;
}

export interface PlanSheet {
  sheet: Sheet;
  scale: number;
  /** False: the floor is larger than the paper at this scale (the drawing runs over its edges). */
  fits: boolean;
}

const MARGIN = 10;
const TITLE_H = 26;
const TITLE_W = 110;
/** Room for the dimension chains on each side of the drawing (mm on paper). */
const DIM_ROOM = 22;
/** The chain of pieces and the whole length: their distance from the outer face of the wall (mm on paper). */
const DIM1 = 8;
const DIM2 = 15;
const INK = "#1d1f23";
const WALL = "#2b2d31";
const SOFT = "#7a7f88";
const ROOM = "#f6f6f4";

export function paperSize(paper: Paper, orientation: Orientation): { w: number; h: number } {
  const [a, b] = paper === "a3" ? [297, 420] : [210, 297];
  return orientation === "portrait" ? { w: a, h: b } : { w: b, h: a };
}

/** Where drawings go on the sheet: inside the frame, above the title block. */
function drawingArea(w: number, h: number): { x0: number; y0: number; x1: number; y1: number } {
  return { x0: MARGIN + 4, y0: MARGIN + 4, x1: w - MARGIN - 4, y1: h - MARGIN - TITLE_H - 4 };
}

/** The box of the floor's rooms and walls in metres; null for a floor without rooms. */
export function floorBox(floor: Floor, walls: readonly Wall[]): { x0: number; z0: number; x1: number; z1: number } | null {
  const pts = [...floor.rooms.filter((r) => r.points.length >= 3).flatMap((r) => r.points), ...walls.flatMap((w) => w.footprint)];
  if (!pts.length) return null;
  const xs = pts.map((p) => p[0]);
  const zs = pts.map((p) => p[1]);
  return { x0: Math.min(...xs), z0: Math.min(...zs), x1: Math.max(...xs), z1: Math.max(...zs) };
}

/** Does a box of metres fit the paper at 1:scale (with room for the dimension chains)? */
export function fitsAt(box: { x0: number; z0: number; x1: number; z1: number }, scale: number, paper: { w: number; h: number }): boolean {
  const k = 1000 / scale;
  const a = drawingArea(paper.w, paper.h);
  return (box.x1 - box.x0) * k + 2 * DIM_ROOM <= a.x1 - a.x0 && (box.z1 - box.z0) * k + 2 * DIM_ROOM <= a.y1 - a.y0;
}

/** The scale to draw at: the one chosen, or the largest drawing that fits (the smallest n of 1:n). */
export function chooseScale(box: { x0: number; z0: number; x1: number; z1: number } | null, scale: number | "auto", paper: { w: number; h: number }): { scale: number; fits: boolean } {
  if (scale !== "auto") return { scale, fits: !box || fitsAt(box, scale, paper) };
  if (!box) return { scale: 100, fits: true };
  for (const s of SCALES) if (fitsAt(box, s, paper)) return { scale: s, fits: true };
  return { scale: SCALES[SCALES.length - 1], fits: false };
}

// ------------------------------------------------------------------------------------------------ dimension chains

/** A straight run of outer wall face: points o + u·s for s in [s0, s1]; n points away from the house. */
export interface Facade {
  o: Vec2;
  u: Vec2;
  n: Vec2;
  s0: number;
  s1: number;
  /** How thick the wall is (to find the openings in it). */
  depth: number;
}

const dot = (a: Vec2, b: Vec2) => a[0] * b[0] + a[1] * b[1];
const sub = (a: Vec2, b: Vec2): Vec2 => [a[0] - b[0], a[1] - b[1]];
const along = (o: Vec2, u: Vec2, s: number, n: Vec2 = [0, 0], d = 0): Vec2 => [o[0] + u[0] * s + n[0] * d, o[1] + u[1] * s + n[1] * d];

/**
 * The outer faces of the floor's outer walls, from corner to corner (the mitred corners included), pieces in one line
 * joined: a facade that two rooms share is one run.
 */
export function facades(walls: readonly Wall[]): Facade[] {
  const runs: Facade[] = [];
  for (const w of walls) {
    if (!w.exterior || w.free) continue;
    const len = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]);
    if (len < 0.05) continue;
    const u: Vec2 = [(w.b[0] - w.a[0]) / len, (w.b[1] - w.a[1]) / len];
    // exterior walls have their room on the left: the outside is the right face
    const n: Vec2 = [u[1], -u[0]];
    const o = along(w.a, u, 0, n, w.right);
    const face = w.footprint.filter((p) => Math.abs(dot(sub(p, w.a), n) - w.right) < 0.005).map((p) => dot(sub(p, o), u));
    const s = face.length >= 2 ? face : [0, len];
    runs.push({ o, u, n, s0: Math.min(...s), s1: Math.max(...s), depth: w.left + w.right });
  }
  // join runs in one line that touch or overlap
  for (let joined = true; joined; ) {
    joined = false;
    for (let i = 0; i < runs.length && !joined; i++) {
      for (let j = i + 1; j < runs.length && !joined; j++) {
        const a = runs[i];
        const b = runs[j];
        if (dot(a.u, b.u) < 0.9999 || Math.abs(dot(sub(b.o, a.o), a.n)) > 0.01) continue;
        const b0 = dot(sub(along(b.o, b.u, b.s0), a.o), a.u);
        const b1 = dot(sub(along(b.o, b.u, b.s1), a.o), a.u);
        if (Math.min(b0, b1) > a.s1 + 0.02 || Math.max(b0, b1) < a.s0 - 0.02) continue;
        runs[i] = { ...a, s0: Math.min(a.s0, b0, b1), s1: Math.max(a.s1, b0, b1), depth: Math.max(a.depth, b.depth) };
        runs.splice(j, 1);
        joined = true;
      }
    }
  }
  return runs;
}

/**
 * Where a dimension chain stops along a facade: its two ends and both sides of each opening in it (s values, sorted).
 * `openings`: each opening's two ends on the wall and a point in the middle of the wall.
 */
export function chainStops(f: Facade, openings: readonly { ends: [Vec2, Vec2]; mid: Vec2 }[]): number[] {
  const stops = [f.s0, f.s1];
  for (const op of openings) {
    const d = dot(sub(op.mid, f.o), f.n);
    const s = dot(sub(op.mid, f.o), f.u);
    if (d > 0.02 || d < -f.depth - 0.05 || s < f.s0 - 0.01 || s > f.s1 + 0.01) continue;
    for (const e of op.ends) stops.push(Math.min(f.s1, Math.max(f.s0, dot(sub(e, f.o), f.u))));
  }
  stops.sort((x, y) => x - y);
  return stops.filter((s, i) => i === 0 || s - stops[i - 1] > 0.005);
}

/** The pieces of a chain: the lengths between its stops (m). */
export const chainLengths = (stops: readonly number[]): number[] => stops.slice(1).map((s, i) => s - stops[i]);

// ------------------------------------------------------------------------------------------------ the sheet

/** A rectangle's two side lengths when the room is one (four corners, right angles), else null. */
export function rectSides(points: readonly Vec2[]): [number, number] | null {
  if (points.length !== 4) return null;
  const e = points.map((p, i) => sub(points[(i + 1) % 4], p));
  const len = e.map((v) => Math.hypot(v[0], v[1]));
  if (len.some((l) => l < 0.05)) return null;
  for (let i = 0; i < 4; i++) if (Math.abs(dot(e[i], e[(i + 1) % 4]) / (len[i] * len[(i + 1) % 4])) > 0.01) return null;
  return [len[0], len[1]];
}

/** The leaf and swing of a door, from the plan view's path "M h L leaf A r r 0 0 sweep f" (floor metres). */
function swingOf(d: string): { h: Vec2; leaf: Vec2; f: Vec2; sweep: boolean } | null {
  const n = d.match(/-?\d+(?:\.\d+)?(?:e-?\d+)?/gi)?.map(Number) ?? [];
  if (n.length !== 11) return null;
  return { h: [n[0], n[1]], leaf: [n[2], n[3]], f: [n[9], n[10]], sweep: n[8] === 1 };
}

export function planSheet(b: Building, floor: Floor, opt: PlanSheetOptions): PlanSheet {
  const { w, h } = paperSize(opt.paper, opt.orientation);
  const wallOpts = { exterior: b.settings.wall_exterior, interior: b.settings.wall_interior };
  const walls = generateWalls(floor.rooms, wallOpts, floor.walls ?? []).walls;
  const box = floorBox(floor, walls);
  const { scale, fits } = chooseScale(box, opt.scale, { w, h });
  const k = 1000 / scale;
  const area = drawingArea(w, h);
  const cx = box ? (box.x0 + box.x1) / 2 : 0;
  const cz = box ? (box.z0 + box.z1) / 2 : 0;
  const mx = (area.x0 + area.x1) / 2;
  const my = (area.y0 + area.y1) / 2;
  const P = (p: readonly [number, number]): [number, number] => [mx + (p[0] - cx) * k, my + (p[1] - cz) * k];
  const items: SheetItem[] = [];
  const path = (d: PathCmd[], style: { stroke?: string; fill?: string; width?: number; dash?: number[] }) => items.push({ k: "path", d, ...style });
  const text = (x: number, y: number, s: string, size: number, more: Partial<Extract<SheetItem, { k: "text" }>> = {}) => items.push({ k: "text", x, y, text: s, size, anchor: "middle", color: INK, ...more });
  const len = (m: number) => (opt.unit === "imperial" ? formatImperial(m, 1) : opt.num(m, 2));

  // rooms: a faint tint, so the spaces read apart from the paper
  for (const r of floor.rooms) if (r.points.length >= 3) path(polyPath(r.points.map(P)), { fill: ROOM });
  // furniture: outlines only, of what stands in a room (not the garden's, not the lamps)
  if (opt.furniture) {
    const rooms = floor.rooms.filter((r) => r.points.length >= 3);
    for (const f of floor.furniture) {
      if (!(f.w >= 0.1 && f.d >= 0.1) || f.w * f.d < 0.03 || isLamp(f.type)) continue;
      if (!rooms.some((r) => pointInPolygon([f.x, f.z], r.points))) continue;
      const a = (f.rotation * Math.PI) / 180;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      const corners = [
        [-f.w / 2, -f.d / 2],
        [f.w / 2, -f.d / 2],
        [f.w / 2, f.d / 2],
        [-f.w / 2, f.d / 2],
      ].map(([x, z]): Vec2 => [f.x + x * c - z * s, f.z + x * s + z * c]);
      path(polyPath(corners.map(P)), { stroke: SOFT, width: 0.18 });
    }
  }
  // walls, cut: filled
  for (const wl of walls) path(polyPath(wl.footprint.map(P)), { fill: WALL });
  // doors and windows: the gap, its jambs, the panes, the leaf and its swing
  const openings = planOpenings(floor, wallOpts, new Map(), new Map(), walls);
  for (const o of openings) {
    const g = o.gap.map(P);
    path(polyPath(g), { fill: "#ffffff" });
    path([...linePath(...g[0], ...g[3]), ...linePath(...g[1], ...g[2])], { stroke: WALL, width: 0.25 });
    for (const [p, q] of o.lines) path(linePath(...P(p), ...P(q)), { stroke: INK, width: 0.2 });
    for (const [p, q] of o.dashed) path(linePath(...P(p), ...P(q)), { stroke: INK, width: 0.18, dash: [1.2, 0.8] });
    for (const arc of o.arcs) {
      const sw = swingOf(arc.d);
      if (!sw) continue;
      const [hp, lp, fp] = [P(sw.h), P(sw.leaf), P(sw.f)];
      const r = Math.hypot(lp[0] - hp[0], lp[1] - hp[1]);
      const a0 = Math.atan2(lp[1] - hp[1], lp[0] - hp[0]);
      let delta = Math.atan2(fp[1] - hp[1], fp[0] - hp[0]) - a0;
      if (sw.sweep) while (delta <= 0) delta += 2 * Math.PI;
      else while (delta >= 0) delta -= 2 * Math.PI;
      path(linePath(...hp, ...lp), { stroke: INK, width: 0.25 });
      path([["M", ...lp], ...arcCurves(hp[0], hp[1], r, a0, delta)], { stroke: INK, width: 0.13 });
    }
  }
  // room names, areas and sizes
  for (const r of floor.rooms) {
    if (r.points.length < 3) continue;
    const at = r.label_offset ? innerPoint(r.points).map((v, i) => v + (r.label_offset as Vec2)[i]) : innerPoint(r.points);
    const [x, y] = P(at as Vec2);
    const sides = rectSides(r.points);
    const lines: [string, number, boolean][] = [[r.name, 3, true], [areaText(polygonArea(r.points), opt.unit, (v) => opt.num(v, 1)), 2.4, false]];
    if (sides) lines.push([`${len(sides[0])} × ${len(sides[1])}`, 2.2, false]);
    let ty = y - ((lines.length - 1) * 3.2) / 2 + 1;
    for (const [s, size, bold] of lines) {
      text(x, ty, s, size, { bold, halo: ROOM });
      ty += 3.4;
    }
  }
  // dimension chains along the outer walls
  const ops = openings.map((o) => ({ ends: [o.gap[0], o.gap[1]] as [Vec2, Vec2], mid: [(o.hit[0][0] + o.hit[1][0]) / 2, (o.hit[0][1] + o.hit[1][1]) / 2] as Vec2 }));
  for (const f of facades(walls)) {
    const stops = chainStops(f, ops);
    const rows: number[][] = stops.length > 2 ? [stops, [f.s0, f.s1]] : [stops];
    rows.forEach((row, i) => dimensionRow(f, row, (i ? DIM2 : DIM1) / k, k, P, path, text, len));
  }
  frame(items, w, h, scale, opt, floor.name, b.settings.north ?? 0);
  return { sheet: { w, h, title: `${opt.home} – ${floor.name}`, items }, scale, fits };
}

/** One line of dimensions along a facade, `off` metres out from its face: extension lines, slash ticks, the lengths. */
function dimensionRow(
  f: Facade,
  stops: readonly number[],
  off: number,
  k: number,
  P: (p: readonly [number, number]) => [number, number],
  path: (d: PathCmd[], style: { stroke?: string; width?: number }) => void,
  text: (x: number, y: number, s: string, size: number, more?: Partial<Extract<SheetItem, { k: "text" }>>) => void,
  len: (m: number) => string,
): void {
  const gap = 1.5 / k;
  const over = 1.5 / k;
  path(linePath(...P(along(f.o, f.u, stops[0], f.n, off)), ...P(along(f.o, f.u, stops[stops.length - 1], f.n, off))), { stroke: INK, width: 0.15 });
  const tick = 1.2 / k;
  const diag: Vec2 = [(f.u[0] + f.n[0]) * Math.SQRT1_2, (f.u[1] + f.n[1]) * Math.SQRT1_2];
  for (const s of stops) {
    path(linePath(...P(along(f.o, f.u, s, f.n, gap)), ...P(along(f.o, f.u, s, f.n, off + over))), { stroke: INK, width: 0.1 });
    const c = along(f.o, f.u, s, f.n, off);
    path(linePath(...P([c[0] - diag[0] * tick, c[1] - diag[1] * tick]), ...P([c[0] + diag[0] * tick, c[1] + diag[1] * tick])), { stroke: INK, width: 0.35 });
  }
  // the lengths: along the line, readable (never upside down), on its outer side
  let angle = (Math.atan2(f.u[1], f.u[0]) * 180) / Math.PI;
  if (angle > 90.01) angle -= 180;
  else if (angle <= -89.99) angle += 180;
  const rad = (angle * Math.PI) / 180;
  // which way the letters stand on the sheet, as a plan direction (the sheet is the plan scaled)
  const up: Vec2 = [Math.sin(rad), -Math.cos(rad)];
  const size = 2.2;
  const outward = dot(up, f.n) > 0;
  for (let i = 1; i < stops.length; i++) {
    const m = stops[i] - stops[i - 1];
    const label = len(m);
    const tight = textWidth(label, size) + 1 > m * k;
    // a short piece's length stands a line further out
    const lift = (outward ? 0.8 : 0.8 + size * 0.72) + (tight ? size + 0.6 : 0);
    const [x, y] = P(along(f.o, f.u, (stops[i] + stops[i - 1]) / 2, f.n, off + lift / k));
    text(x, y, label, size, { angle });
  }
}

/** The frame, the title block, the scale bar and the north arrow. */
function frame(items: SheetItem[], w: number, h: number, scale: number, opt: PlanSheetOptions, floorName: string, north: number): void {
  const line = (d: PathCmd[], width: number, fill?: string) => items.push({ k: "path", d, stroke: INK, width, ...(fill ? { fill } : {}) });
  const text = (x: number, y: number, s: string, size: number, anchor: "start" | "middle" | "end" = "start", bold = false) => items.push({ k: "text", x, y, text: s, size, anchor, bold, color: INK });
  line(polyPath([[MARGIN, MARGIN], [w - MARGIN, MARGIN], [w - MARGIN, h - MARGIN], [MARGIN, h - MARGIN]]), 0.5);
  // title block, bottom right
  const x0 = w - MARGIN - TITLE_W;
  const y0 = h - MARGIN - TITLE_H;
  line(polyPath([[x0, y0], [w - MARGIN, y0], [w - MARGIN, h - MARGIN], [x0, h - MARGIN]]), 0.35, "#ffffff");
  line(linePath(x0, y0 + 10, w - MARGIN, y0 + 10), 0.2);
  line(linePath(x0, y0 + 18, w - MARGIN, y0 + 18), 0.2);
  text(x0 + 3, y0 + 7, clip(opt.home, TITLE_W - 6, 4.2, true), 4.2, "start", true);
  text(x0 + 3, y0 + 15.2, clip(floorName, TITLE_W - 6, 3.2), 3.2);
  const paper = `${opt.paper.toUpperCase()}`;
  text(x0 + 3, y0 + 23.2, opt.scaleText(`1:${scale}`, paper), 2.6);
  text(w - MARGIN - 3, y0 + 23.2, opt.date, 2.6, "end");
  text(w - MARGIN - 3, y0 + 15.2, opt.unitsText, 2.4, "end");
  // scale bar, bottom left: a few metres, alternately filled
  const k = 1000 / scale;
  const metres = [20, 10, 5, 4, 2, 1].find((m) => m * k <= 70) ?? 1;
  const parts = 4;
  const bx = MARGIN + 6;
  const by = h - MARGIN - 12;
  for (let i = 0; i < parts; i++) {
    const a = bx + (metres * k * i) / parts;
    const b2 = bx + (metres * k * (i + 1)) / parts;
    line(polyPath([[a, by], [b2, by], [b2, by + 2], [a, by + 2]]), 0.2, i % 2 ? "#ffffff" : INK);
  }
  const unit = opt.unit === "imperial" ? (m: number) => formatImperial(m, 0) : (m: number) => `${opt.num(m, m % 1 ? 1 : 0)} m`;
  text(bx, by + 6, "0", 2.4, "middle");
  text(bx + (metres * k) / 2, by + 6, unit(metres / 2), 2.4, "middle");
  text(bx + metres * k, by + 6, unit(metres), 2.4, "middle");
  // north arrow, top right: north is `north` degrees clockwise from up in the plan
  const nx = w - MARGIN - 14;
  const ny = MARGIN + 16;
  const r = 7;
  const turn = (north * Math.PI) / 180;
  items.push({ k: "path", d: circlePath(nx, ny, r), stroke: INK, width: 0.25 });
  const rot = (x: number, y: number): [number, number] => [nx + x * Math.cos(turn) - y * Math.sin(turn), ny + x * Math.sin(turn) + y * Math.cos(turn)];
  items.push({ k: "path", d: polyPath([rot(0, -r + 0.5), rot(2.6, r - 2), rot(0, r - 3.6)]), fill: INK });
  items.push({ k: "path", d: polyPath([rot(0, -r + 0.5), rot(-2.6, r - 2), rot(0, r - 3.6)]), stroke: INK, width: 0.25, fill: "#ffffff" });
  const [tx, ty] = rot(0, -r - 3.2);
  text(tx, ty + 1.3, "N", 3.6, "middle", true);
}

/** A text cut short with "…" to fit `width` mm. */
function clip(s: string, width: number, size: number, bold = false): string {
  if (textWidth(s, size, bold) <= width) return s;
  let out = s;
  while (out.length > 1 && textWidth(`${out}…`, size, bold) > width) out = out.slice(0, -1);
  return `${out}…`;
}
