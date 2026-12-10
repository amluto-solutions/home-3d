// The kitchen's runs (#597): where each run of units stands in the room (along a wall, or an island or a peninsula in
// the room), how its ends meet the walls and the other runs, and the windows in front of it. Pure geometry, no DOM.
//
// A run is drawn in its own frame: x along the run from its left end (seen from the front), z from its back (the wall)
// to the front, y up. `origin`, `ex` and `n` put that frame into the plan: a point (x, z) of the run lies at
// origin + ex·x + n·z.

import type { Vec2 } from "../../model.ts";
import { clearStretches, reach, type KRoom, type KWall, type WallGap } from "./room.ts";
import { SIZES } from "./units.ts";

export const LAYOUTS = ["single", "galley", "l", "u"] as const;
export type Layout = (typeof LAYOUTS)[number];
export const EXTRAS = ["none", "island", "peninsula"] as const;
export type Extra = (typeof EXTRAS)[number];

/**
 * How a run's end meets the room: against a side wall, open (a door, the room), owning a corner (it runs into the corner
 * and another run butts against its front), or butting against another run's front.
 */
export type EndKind = "wall" | "free" | "own" | "butt";

export type RunKey = "a" | "b" | "c" | "island";

export interface Run {
  key: RunKey;
  kind: "wall" | "island" | "peninsula";
  origin: Vec2;
  ex: Vec2;
  n: Vec2;
  /** Its length along x (metres): the item covers 0 to length. */
  length: number;
  /** Where its base units stand along x, and its wall units (null: none, an island). */
  base0: number;
  base1: number;
  wall0: number | null;
  wall1: number | null;
  /** The units stand this far in front of z = 0: 0 against a wall, the overhang on an island or a peninsula. */
  back: number;
  start: EndKind;
  end: EndKind;
  /** Windows in the wall behind it, along x. */
  windows: WallGap[];
  /** The wall it stands against (index in the room's walls), null for an island or a peninsula. */
  wall: number | null;
  /** The run whose corner it butts against at its start or end. */
  startOwner?: RunKey;
  endOwner?: RunKey;
}

export interface LayoutParams {
  layout: Layout;
  /** The wall of the main run (index in the room's walls), -1: the kit picks one. */
  wall: number;
  /** L: the second run's side of the main run; single: the peninsula's side. */
  turn: "left" | "right";
  extra: Extra;
  /** The island's or the peninsula's length (m). */
  islandLength: number;
  /** The walkway in front of the main run to the island (m). */
  aisle: number;
  /** Wall-unit depth to the face of their doors (m). */
  wallDepth: number;
}

export interface KitchenRuns {
  runs: Run[];
  /** The wall of the main run (index), as picked. */
  wall: number;
  /** What did not work out (texts kit_kitchen_rule_<key>). */
  problems: string[];
  /** The island has this much room behind it for stools (m), when there is one. */
  islandRoom?: number;
}

const add = (p: Vec2, v: Vec2, k: number): Vec2 => [p[0] + v[0] * k, p[1] + v[1] * k];
const dot = (a: Vec2, b: Vec2): number => a[0] * b[0] + a[1] * b[1];
const near = (a: Vec2, b: Vec2, tol = 0.05): boolean => Math.hypot(a[0] - b[0], a[1] - b[1]) < tol;

/** A run's own point (x, z) in the plan. */
export function runPoint(r: Pick<Run, "origin" | "ex" | "n">, x: number, z: number): Vec2 {
  return [r.origin[0] + r.ex[0] * x + r.n[0] * z, r.origin[1] + r.ex[1] * x + r.n[1] * z];
}

/** The turn of a placed item whose front faces `n` (degrees, as the plan turns furniture). */
export function turnFacing(n: Vec2): number {
  const r = Math.round((Math.atan2(-n[0], n[1]) * 180) / Math.PI * 1000) / 1000;
  return ((r % 360) + 360) % 360;
}

/** The wall's end at its left (s = 0) or right (s = length). */
const wallEnd = (w: KWall, right: boolean): Vec2 => add(w.p0, w.ex, right ? w.length : 0);

/** The wall next to `w` at its left or right end, when the two meet square. */
function neighbour(room: KRoom, w: KWall, right: boolean): KWall | undefined {
  const at = wallEnd(w, right);
  return room.walls.find((o) => o !== w && Math.abs(dot(o.ex, w.ex)) < 0.2 && (near(wallEnd(o, false), at) || near(wallEnd(o, true), at)));
}

/** The wall facing `w` across the room (for a galley), with the most length opposite it. */
function opposite(room: KRoom, w: KWall): KWall | undefined {
  let best: { w: KWall; overlap: number } | undefined;
  for (const o of room.walls) {
    if (o === w || dot(o.n, w.n) > -0.95) continue;
    const gap = dot([o.p0[0] - w.p0[0], o.p0[1] - w.p0[1]], w.n);
    if (gap < 1.8) continue;
    // its stretch along w's direction
    const a = dot([o.p0[0] - w.p0[0], o.p0[1] - w.p0[1]], w.ex);
    const b = a - o.length;
    const overlap = Math.min(w.length, Math.max(a, b)) - Math.max(0, Math.min(a, b));
    if (overlap > 1 && (!best || overlap > best.overlap)) best = { w: o, overlap };
  }
  return best?.w;
}

/** A wall's best stretch for units: the longest one, or the longest that reaches the given end. */
function stretch(w: KWall, mustReach?: "left" | "right"): [number, number] | null {
  const all = clearStretches(w);
  if (mustReach) {
    const reaching = all.find(([a, b]) => (mustReach === "left" ? a < 0.01 : b > w.length - 0.01));
    if (reaching) return reaching;
  }
  return all[0] ?? null;
}

function windowsOn(w: KWall, s0: number, s1: number): WallGap[] {
  return w.openings
    .filter((o) => o.kind === "window" && o.s1 > s0 && o.s0 < s1)
    .map((o) => ({ ...o, s0: o.s0 - s0, s1: o.s1 - s0 }));
}

function wallRun(key: RunKey, w: KWall, s: [number, number]): Run {
  const [s0, s1] = s;
  const length = s1 - s0;
  return {
    key,
    kind: "wall",
    origin: add(w.p0, w.ex, s0),
    ex: w.ex,
    n: w.n,
    length,
    base0: 0,
    base1: length,
    wall0: 0,
    wall1: length,
    back: 0,
    start: s0 < 0.01 ? "wall" : "free",
    end: s1 > w.length - 0.01 ? "wall" : "free",
    windows: windowsOn(w, s0, s1),
    wall: w.index,
  };
}

/** How good a wall is for the main run of a layout (the kit's pick when none is chosen). */
function score(room: KRoom, w: KWall, layout: Layout): number {
  const s = stretch(w);
  if (!s) return -1;
  const len = s[1] - s[0];
  const win = w.openings.some((o) => o.kind === "window" && o.s1 > s[0] && o.s0 < s[1]) ? 1.5 : 0;
  const other = layout === "galley" ? (opposite(room, w) ? 0 : -5) : layout === "single" ? 0 : (neighbour(room, w, false) ? 0.6 : 0) + (neighbour(room, w, true) ? 0.6 : 0);
  return len + win + other;
}

/** The runs of a kitchen in a room. */
export function kitchenRuns(room: KRoom, p: LayoutParams): KitchenRuns {
  const problems: string[] = [];
  const walls = room.walls.filter((w) => stretch(w));
  const pick = room.walls[p.wall] && stretch(room.walls[p.wall]) ? room.walls[p.wall] : [...walls].sort((a, b) => score(room, b, p.layout) - score(room, a, p.layout))[0];
  if (!pick) return { runs: [], wall: -1, problems: ["no_wall"] };
  const runs: Run[] = [];
  const corner = (side: "left" | "right"): KWall | undefined => neighbour(room, pick, side === "right");
  // which sides of the main run get a run round the corner
  const sides: ("left" | "right")[] = p.layout === "l" ? [p.turn] : p.layout === "u" ? ["left", "right"] : [];
  const mainStretch = stretch(pick, sides.length === 1 ? sides[0] : undefined)!;
  const a = wallRun("a", pick, sides.length === 2 ? (stretchBoth(pick) ?? mainStretch) : mainStretch);
  runs.push(a);
  for (const side of sides) {
    const other = corner(side);
    if (!other) {
      problems.push("no_corner");
      continue;
    }
    // the other wall meets the main one at its left or right end
    const at = wallEnd(pick, side === "right");
    const otherEnd: "left" | "right" = near(wallEnd(other, false), at) ? "left" : "right";
    const s = stretch(other, otherEnd);
    if (!s) {
      problems.push("no_corner");
      continue;
    }
    const r = wallRun(sides.length === 2 ? (side === "left" ? "b" : "c") : "b", other, s);
    const mainReaches = side === "left" ? a.start === "wall" : a.end === "wall";
    const otherReaches = otherEnd === "left" ? r.start === "wall" : r.end === "wall";
    if (mainReaches && otherReaches) {
      // the main run owns the corner; the other butts against its front
      if (side === "left") a.start = "own";
      else a.end = "own";
      if (otherEnd === "left") {
        r.start = "butt";
        r.startOwner = "a";
        r.base0 = SIZES.top;
        r.wall0 = p.wallDepth + 0.02;
      } else {
        r.end = "butt";
        r.endOwner = "a";
        r.base1 = r.length - SIZES.top;
        r.wall1 = r.length - p.wallDepth - 0.02;
      }
    } else problems.push("no_corner");
    runs.push(r);
  }
  if (p.layout === "galley") {
    const o = opposite(room, pick);
    const s = o && stretch(o);
    if (o && s) runs.push(wallRun("b", o, s));
    else problems.push("no_opposite");
  }
  let islandRoom: number | undefined;
  if (p.extra === "island") {
    if (p.layout === "galley") problems.push("island_galley");
    else {
      const island = islandRun(room, a, p);
      runs.push(island.run);
      islandRoom = island.room;
    }
  } else if (p.extra === "peninsula") {
    if (p.layout === "galley" || p.layout === "u") problems.push("peninsula_layout");
    else {
      // single: on the chosen side; L: on the main run's other end
      const side: "left" | "right" = p.layout === "l" ? (p.turn === "left" ? "right" : "left") : p.turn;
      runs.push(peninsulaRun(a, side, p));
    }
  }
  return { runs, wall: pick.index, problems, ...(islandRoom !== undefined ? { islandRoom } : {}) };
}

/** A U's main wall: the one stretch from corner to corner when the wall has one. */
function stretchBoth(w: KWall): [number, number] | null {
  return clearStretches(w).find(([a, b]) => a < 0.01 && b > w.length - 0.01) ?? null;
}

const DEPTH = SIZES.top + SIZES.overhang;

/** An island in front of the main run, its units facing it across the walkway, stools on its far side. */
function islandRun(room: KRoom, a: Run, p: LayoutParams): { run: Run; room: number } {
  const len = p.islandLength;
  const mid = runPoint(a, (a.base0 + a.base1) / 2, 0);
  const depthAt = reach(room, add(mid, a.n, 0.01), a.n);
  const back = SIZES.top + p.aisle + DEPTH;
  // facing the main run: its x runs the other way
  const ex: Vec2 = [-a.ex[0], -a.ex[1]];
  const n: Vec2 = [-a.n[0], -a.n[1]];
  const origin = add(add(mid, a.n, back), ex, -len / 2);
  return {
    run: { key: "island", kind: "island", origin, ex, n, length: len, base0: 0, base1: len, wall0: null, wall1: null, back: SIZES.overhang, start: "free", end: "free", windows: [], wall: null },
    room: Number.isFinite(depthAt) ? depthAt - back : 0,
  };
}

/** A peninsula from the main run's wall into the room at one end, its units facing in, stools on its outer side. */
function peninsulaRun(a: Run, side: "left" | "right", p: LayoutParams): Run {
  const len = p.islandLength;
  // against a side wall the peninsula stands off it, leaving room for the stools behind it, and the main run stops there
  const off = a.length > 3 && (side === "right" ? a.end : a.start) !== "free" ? 0.9 : 0;
  if (off && side === "right") {
    a.length -= off;
    a.wall1 = a.length;
    a.end = "free";
  } else if (off) {
    a.origin = add(a.origin, a.ex, off);
    a.length -= off;
    a.wall1 = a.length;
    a.base1 = a.length;
    a.start = "free";
    a.windows = a.windows.map((w) => ({ ...w, s0: w.s0 - off, s1: w.s1 - off }));
  }
  // the main run stops at the peninsula's front
  if (side === "right") {
    a.end = "butt";
    a.endOwner = "island";
    a.base1 = a.length - DEPTH;
  } else {
    a.start = "butt";
    a.startOwner = "island";
    a.base0 = DEPTH;
  }
  const atEnd = runPoint(a, side === "right" ? a.length : 0, 0);
  // its front faces back along the main run
  const n: Vec2 = side === "right" ? [-a.ex[0], -a.ex[1]] : [a.ex[0], a.ex[1]];
  const ex: Vec2 = [n[1], -n[0]];
  // its x runs from the wall into the room on the right side, from the room to the wall on the left
  const origin = side === "right" ? atEnd : add(atEnd, a.n, len);
  return {
    key: "island",
    kind: "peninsula",
    origin,
    ex,
    n,
    length: len,
    base0: 0,
    base1: len,
    wall0: null,
    wall1: null,
    back: SIZES.overhang,
    start: side === "right" ? "own" : "free",
    end: side === "right" ? "free" : "own",
    windows: [],
    wall: null,
  };
}

/** The base row's length of a run in whole millimetres, and the wall row's. */
export function spans(r: Run): { base: number; wall: number } {
  return { base: Math.round((r.base1 - r.base0) * 1000), wall: r.wall0 === null || r.wall1 === null ? 0 : Math.round((r.wall1 - r.wall0) * 1000) };
}
