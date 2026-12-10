// The wardrobe as laid out (#602): the room (the kitchen kit's room reading, kitchen/room.ts), the wall or alcove it
// stands against, its run along that wall and a return along the wall round a corner, and the bays of each run (the
// stored rows, or the proposal where a row was never changed) fitted to the run. The build, the rules, the elevation
// view and the Kits page all read this. Pure logic, no DOM.
//
// A run is drawn in its own frame (pen.ts): x along the wall from the run's left end (seen from the room), z from the
// wall to the room, y up. Its ends are zones outside the bays: a filler scribed to a wall, an end panel, the blind
// corner behind the return, or the gap where the return meets the run's front.

import type { Room, Vec2 } from "../../model.ts";
import type { KitContext } from "../kit.ts";
import type { Frame } from "../pen.ts";
import { clearStretches, readRoom, type KRoom, type KWall, type WallGap } from "../kitchen/room.ts";
import { MAX_ROW_BAYS, rowWidth, readRow, SIZES, type Bay, type BayDoor, type BayType } from "./bays.ts";
import { carcassDepth, type RowKey, type UnitKind, type WardrobeParams } from "./params.ts";

/** How a run's end meets the room: a wall (scribed filler), open (end panel), the blind corner, or the run in front. */
export type EndKind = "wall" | "free" | "blind" | "butt";

export interface WRun extends Frame {
  key: RowKey;
  /** The wall it stands against (index in the room's walls). */
  wall: number;
  /** Where it starts along that wall (m from the wall's left end), and its length. */
  s0: number;
  length: number;
  /** Where its bays stand along x. */
  x0: number;
  x1: number;
  start: EndKind;
  end: EndKind;
  /** Carcass depth, and the depth to the face of its doors (m). */
  depth: number;
  front: number;
  /** Windows in the wall behind it, along its x. */
  windows: WallGap[];
}

export interface RunRows {
  bays: Bay[];
  /** The stored row was this much too long for the run (mm): bays were left out at its end. */
  over: number;
  /** The row is the kit's proposal (not changed by hand). */
  auto: boolean;
}

export interface WardrobePlan {
  room: KRoom;
  wall: number;
  runs: WRun[];
  rows: Partial<Record<RowKey, RunRows>>;
  /** What did not work out (texts kit_wardrobe_rule_<key>). */
  problems: string[];
  /** The unit's full height, the room's ceiling, and whether it runs up to the ceiling. */
  height: number;
  ceiling: number;
  toCeiling: boolean;
  /** The depth of the alcove it stands in (the chimney breast beside it), when the wall is one (m). */
  alcove?: number;
  /** The width asked for was this much wider than the wall has (mm). */
  tooWide?: number;
}

const BEDROOM = /bed|schlaf|chambre|slaap|dormitorio|camera|sovrum|soverom|soveværelse|makuu|sypialnia|ložnice|quarto|háló|nursery/i;

function polyArea(pts: readonly Vec2[]): number {
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    const q = pts[(i + 1) % pts.length];
    a += p[0] * q[1] - q[0] * p[1];
  }
  return Math.abs(a) / 2;
}

/** The room a new wardrobe goes into: the room open in the editor, else a bedroom by its name, else the largest. */
export function wardrobeRoom(ctx: KitContext, id: string): string {
  if (id) return id;
  const rooms: Room[] = (ctx.floor?.rooms ?? []).filter((r) => r.points.length >= 3 && !r.outdoor);
  return (rooms.find((r) => r.id === ctx.roomId) ?? rooms.find((r) => BEDROOM.test(r.name)) ?? [...rooms].sort((a, b) => polyArea(b.points) - polyArea(a.points))[0])?.id ?? "";
}

const wallEnd = (w: KWall, right: boolean): Vec2 => [w.p0[0] + w.ex[0] * (right ? w.length : 0), w.p0[1] + w.ex[1] * (right ? w.length : 0)];
const near = (a: Vec2, b: Vec2, tol = 0.05) => Math.hypot(a[0] - b[0], a[1] - b[1]) < tol;

/** The wall that meets `w` square at its left or right end, and which of its own ends is there (true: its right end). */
export function neighbour(room: KRoom, w: KWall, right: boolean): { wall: KWall; atRight: boolean } | null {
  const at = wallEnd(w, right);
  for (const o of room.walls) {
    if (o === w || Math.abs(o.ex[0] * w.ex[0] + o.ex[1] * w.ex[1]) > 0.2) continue;
    if (near(wallEnd(o, false), at)) return { wall: o, atRight: false };
    if (near(wallEnd(o, true), at)) return { wall: o, atRight: true };
  }
  return null;
}

/** An alcove's depth: a wall with a short wall beside it (a chimney breast, 150 to 900 mm), else undefined. */
export function alcoveDepth(room: KRoom, w: KWall): number | undefined {
  const sides = [neighbour(room, w, false), neighbour(room, w, true)].filter((n) => n && n.wall.length >= 0.15 && n.wall.length <= 0.9).map((n) => n!.wall.length);
  return sides.length ? Math.min(...sides) : undefined;
}

/** The stretches of a wall a unit of height `h` may stand on: clear of doors, and of windows lower than its top; longest first. */
export function freePieces(w: KWall, h: number): [number, number][] {
  const out: [number, number][] = [];
  const windows = w.openings.filter((o) => o.kind === "window" && o.y0 < h - 0.01);
  for (const [a, b] of clearStretches(w)) {
    let at = a;
    for (const o of windows.filter((o) => o.s1 > a && o.s0 < b).sort((p, q) => p.s0 - q.s0)) {
      if (o.s0 - 0.05 - at >= 0.3) out.push([at, o.s0 - 0.05]);
      at = Math.max(at, o.s1 + 0.05);
    }
    if (b - at >= 0.3) out.push([at, b]);
  }
  return out.sort((p, q) => q[1] - q[0] - (p[1] - p[0]));
}

/** The kinds of unit that fill their wall from end to end and are scribed to it. */
const FITTED: ReadonlySet<UnitKind> = new Set(["fitted", "alcove", "understairs"]);

/** The unit's full height: as asked, else up to the ceiling. */
export function unitHeight(p: Pick<WardrobeParams, "height">, ceiling: number): number {
  return Math.min(p.height || ceiling, ceiling);
}

/** The wall a wardrobe goes on when the form leaves it to the kit: an alcove for an alcove unit, else the longest free wall. */
function pickWall(room: KRoom, type: UnitKind, h: number): number {
  const score = (w: KWall) => freePieces(w, h)[0]?.[1] - freePieces(w, h)[0]?.[0] || 0;
  if (type === "alcove") {
    const alcoves = room.walls.filter((w) => alcoveDepth(room, w) !== undefined && w.length >= 0.5 && w.length <= 1.8 && score(w) >= 0.5);
    if (alcoves.length) return alcoves.sort((a, b) => score(b) - score(a))[0].index;
  }
  return [...room.walls].sort((a, b) => score(b) - score(a))[0]?.index ?? 0;
}

/** A run's frame and its windows, standing on `w` from s0 for `length`. */
function runOn(key: RowKey, w: KWall, s0: number, length: number): Pick<WRun, "key" | "wall" | "s0" | "length" | "origin" | "ex" | "n" | "windows"> {
  return {
    key,
    wall: w.index,
    s0,
    length,
    origin: [w.p0[0] + w.ex[0] * s0, w.p0[1] + w.ex[1] * s0],
    ex: w.ex,
    n: w.n,
    windows: w.openings.filter((o) => o.kind === "window" && o.s1 > s0 && o.s0 < s0 + length).map((o) => ({ ...o, s0: o.s0 - s0, s1: o.s1 - s0 })),
  };
}

/** The width of a run's end zone. */
export function endWidth(kind: EndKind, p: Pick<WardrobeParams, "scribe" | "sidePanels">, blind: number): number {
  if (kind === "wall") return p.scribe;
  if (kind === "free") return p.sidePanels ? SIZES.board : 0;
  if (kind === "blind") return blind;
  return 0.05;
}

/** The depth from the wall to the face of the doors (sliding doors run on a track in front of the carcass). */
export function frontDepth(p: Pick<WardrobeParams, "depthPreset" | "depth" | "doors">): number {
  return carcassDepth(p) + (p.doors === "sliding" ? SIZES.track : p.doors === "hinged" ? SIZES.door : 0);
}

/** Sliding door panels over a stretch (m): as asked, else by its width (a panel 600 to 1200 mm). */
export function panelCount(p: Pick<WardrobeParams, "panels">, span: number): number {
  const auto = span <= 1.8 ? 2 : span <= 2.7 ? 3 : span <= 3.6 ? 4 : span <= 4.8 ? 5 : 6;
  return Math.max(2, Math.min(p.panels || auto, Math.max(2, Math.floor(span / 0.45))));
}

/** The top of a run's units at x (m): the full height, or the slope under the stairs or the eaves (the main run only). */
export function topAt(plan: Pick<WardrobePlan, "height">, p: Pick<WardrobeParams, "slope" | "lowHeight">, run: Pick<WRun, "key" | "length">, x: number): number {
  const h = plan.height;
  if (run.key !== "m" || p.slope === "none") return h;
  const low = Math.min(p.lowHeight, h);
  const t = Math.max(0, Math.min(1, x / Math.max(0.01, run.length)));
  return p.slope === "left" ? low + (h - low) * t : h - (h - low) * t;
}

/**
 * A row made exactly as long as its run (mm): a row too short gets a filler at its end, a row too long first lets its
 * fillers give way, then loses bays at its end.
 */
export function fitRow(bays: readonly Bay[], span: number): { bays: Bay[]; over: number } {
  const out = bays.map((b) => ({ ...b }));
  let sum = rowWidth(out);
  const over = Math.max(0, sum - span);
  for (let i = out.length - 1; i >= 0 && sum > span; i--) {
    if (out[i].type !== "filler") continue;
    const cut = Math.min(out[i].w, sum - span);
    out[i].w -= cut;
    sum -= cut;
  }
  const kept = out.filter((b) => b.w > 0);
  while (sum > span && kept.length) sum -= kept.pop()!.w;
  if (sum < span) {
    const last = kept[kept.length - 1];
    if (last && last.type === "filler") last.w += span - sum;
    else kept.push({ type: "filler", w: span - sum });
  }
  return { bays: kept, over };
}

/** Equal widths (mm) that add up to `span`. */
function split(span: number, n: number): number[] {
  const base = Math.floor(span / n);
  return Array.from({ length: n }, (_, i) => base + (i < span - base * n ? 1 : 0));
}

/** What the wardrobe's bays hold, in order, by how many there are. */
const WARDROBE_CYCLE: readonly BayType[] = ["hang", "drawers", "hang2", "shelves", "shoes", "hang"];

/**
 * The first split of a run into bays (mm): 400 to 1000 mm each (sliding doors: a bay or two behind each panel), what
 * each holds by the type of unit and the height it has there, doors where the type wants none.
 */
export function propose(p: WardrobeParams, span: number, top: (x: number) => number, x0: number, plinth: number): Bay[] {
  if (span < 300) return span > 0 ? [{ type: "filler", w: span }] : [];
  const type = p.type;
  const at = (ws: number[]) => {
    let x = x0;
    return ws.map((w) => {
      const a = x;
      x += w / 1000;
      return Math.min(top(a), top(x)) - plinth;
    });
  };
  if (type === "tv" && span >= 1300) {
    const tv = Math.round(Math.min(2000, Math.max(1000, span * 0.45)));
    const side = span - tv;
    const left = Math.floor(side / 2);
    const right = side - left;
    const sideBays = (w: number): Bay[] => (w < 300 ? (w ? [{ type: "filler", w }] : []) : split(w, Math.ceil(w / 800)).map((x): Bay => ({ type: "shelves", w: x, door: "glass" })));
    const row: Bay[] = [...sideBays(left), { type: "tv", w: tv }, ...sideBays(right)];
    return row.slice(0, MAX_ROW_BAYS);
  }
  if (type === "tv" && span >= 600) return [{ type: "tv", w: span }];
  // bays of 400 to 900 mm, so shelves do not sag (a sideboard's cupboards narrower)
  let n = Math.ceil(span / (type === "sideboard" ? 700 : 900));
  if (p.doors === "sliding" && type !== "sideboard") {
    const panels = panelCount(p, span / 1000);
    n = span / panels <= 900 ? panels : 2 * panels;
  }
  n = Math.max(1, Math.min(MAX_ROW_BAYS, n, Math.floor(span / 300)));
  const ws = split(span, n);
  const heights = at(ws);
  return ws.map((w, i): Bay => {
    const h = heights[i];
    if (type === "shelving") return { type: "shelves", w };
    if (type === "alcove") return { type: "cupboard", w };
    if (type === "sideboard") return n >= 3 && i > 0 && i < n - 1 ? { type: "drawers", w, door: "none" } : n === 1 || (n === 2 && i === 1) ? { type: "drawers", w, door: "none" } : { type: "shelves", w, n: 1 };
    // under a sloping top what fits the height there: shelves where it is low, drawers and short hanging higher up
    if (h < 1.0) return { type: "shelves", w };
    if (h < 1.65) return { type: i % 2 ? "drawers" : "shelves", w };
    if (h < 1.9) return { type: i % 2 ? "drawers" : "hang", w };
    const t = n === 1 ? "hang" : WARDROBE_CYCLE[i % WARDROBE_CYCLE.length];
    return { type: t, w };
  });
}

/** A bay with its place along its run (metres) and its index in the row. */
export interface PlacedBay extends Bay {
  x0: number;
  x1: number;
  index: number;
}

export function placeBays(bays: readonly Bay[], from: number): PlacedBay[] {
  let x = from;
  return bays.map((b, index) => {
    const x0 = x;
    x += b.w / 1000;
    return { ...b, x0, x1: x, index };
  });
}

/** The wardrobe's room, wall, runs and bays. */
export function wardrobePlan(p: WardrobeParams, ctx: KitContext): WardrobePlan {
  const room = readRoom(ctx, wardrobeRoom(ctx, p.room));
  const ceiling = room.ceiling;
  const height = unitHeight(p, ceiling);
  const problems: string[] = [];
  if ((p.height || 0) > ceiling + 0.001) problems.push("too_tall");
  const wallIndex = p.wall >= 0 && p.wall < room.walls.length ? p.wall : pickWall(room, p.type, height);
  const wall = room.walls[wallIndex];
  const depth = carcassDepth(p);
  const front = frontDepth(p);
  const runs: WRun[] = [];
  const out: WardrobePlan = { room, wall: wallIndex, runs, rows: {}, problems, height, ceiling, toCeiling: height >= ceiling - 0.03 };
  if (!wall) {
    problems.push("no_wall");
    return out;
  }
  const alcove = alcoveDepth(room, wall);
  if (alcove !== undefined && p.type === "alcove") out.alcove = alcove;
  // the stretch: clear of doors (and of windows below its top), the longest; a wall with none takes its longest door-free stretch
  let piece = freePieces(wall, height)[0];
  if (!piece) {
    piece = clearStretches(wall)[0];
    if (piece) problems.push("window");
  }
  if (!piece) {
    problems.push("no_wall");
    return out;
  }
  const room0 = piece[1] - piece[0];
  let width = p.width > 0 ? Math.min(p.width, room0) : room0;
  if (p.width > room0 + 0.001) out.tooWide = Math.round((p.width - room0) * 1000);
  width = Math.max(0.3, width);
  const s0 = p.align === "left" || p.width === 0 ? piece[0] : p.align === "right" ? piece[1] - width : piece[0] + (room0 - width) / 2;
  const fitted = FITTED.has(p.type);
  const atStart = s0 < 0.01;
  const atEnd = s0 + width > wall.length - 0.01;
  let start: EndKind = atStart && fitted ? "wall" : "free";
  let end: EndKind = atEnd && fitted ? "wall" : "free";
  // the return round a corner: along the next wall, from the run's front out into the room
  let ret: WRun | null = null;
  if (p.corner !== "none") {
    const right = p.corner === "right";
    const nb = (right ? atEnd : atStart) ? neighbour(room, wall, right) : null;
    if (!nb) problems.push("corner_far");
    else {
      const o = nb.wall;
      const at = nb.atRight ? o.length : 0;
      const pieceO = freePieces(o, height).find(([a, b]) => Math.abs((nb.atRight ? b : a) - at) < 0.02);
      const avail = pieceO ? pieceO[1] - pieceO[0] - front : 0;
      const len = Math.min(p.returnLength > 0 ? p.returnLength : avail, avail);
      if (len < 0.45) problems.push("corner_blocked");
      else {
        const rs0 = nb.atRight ? o.length - front - len : front;
        const farWall = nb.atRight ? rs0 < 0.01 : rs0 + len > o.length - 0.01;
        const far: EndKind = farWall && fitted ? "wall" : "free";
        const rStart: EndKind = nb.atRight ? far : "butt";
        const rEnd: EndKind = nb.atRight ? "butt" : far;
        const r = runOn("r", o, rs0, len);
        const rx0 = endWidth(rStart, p, 0);
        const rx1 = len - endWidth(rEnd, p, 0);
        ret = { ...r, x0: rx0, x1: rx1, start: rStart, end: rEnd, depth, front };
        if (right) end = "blind";
        else start = "blind";
      }
    }
  }
  const blind = front + 0.05;
  const main: WRun = { ...runOn("m", wall, s0, width), x0: endWidth(start, p, blind), x1: width - endWidth(end, p, blind), start, end, depth, front };
  runs.push(main);
  if (ret) runs.push(ret);
  const plinth = p.plinth;
  for (const r of runs) {
    const span = Math.max(0, Math.round((r.x1 - r.x0) * 1000));
    const stored = readRow(p[r.key]);
    const fit = fitRow(stored.length ? stored : propose(p, span, (x) => topAt(out, p, r, x), r.x0, plinth), span);
    out.rows[r.key] = { bays: fit.bays, over: fit.over, auto: !stored.length };
  }
  return out;
}

/** The door a bay has as built: none, or its front (its own, else the wardrobe's). */
export function bayDoor(c: { p: Pick<WardrobeParams, "front">; doors: WardrobeParams["doors"] }, b: Bay): BayDoor {
  if (b.type === "filler") return "none";
  if (c.doors === "none") return "none";
  if (c.doors === "sliding") return c.p.front;
  return b.door ?? c.p.front;
}

/** The door groups of a run (a bay's doors, or a sliding panel): what the contacts are shared over. */
export function doorGroups(run: WRun, bays: readonly Bay[], p: WardrobeParams): number {
  const doors = effectiveDoors(p, run);
  if (doors === "none") return 0;
  if (doors === "sliding") return run.x1 - run.x0 >= 0.6 ? panelCount(p, run.x1 - run.x0) : 0;
  return bays.filter((b) => bayDoor({ p, doors }, b) !== "none").length;
}

/** Doors as built: sliding doors need a level top. */
export function effectiveDoors(p: WardrobeParams, run: Pick<WRun, "key">): WardrobeParams["doors"] {
  return p.doors === "sliding" && p.slope !== "none" && run.key === "m" ? "hinged" : p.doors;
}

