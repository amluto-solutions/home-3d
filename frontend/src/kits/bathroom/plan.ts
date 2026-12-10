// The bathroom as laid out (#614): the room, and each wall's fittings as they stand (the stored rows, or the proposal
// where a wall was never changed), fitted to the wall's stretches. Where a fitting stands in a corner (a bath from wall
// to wall, a corner shower) it takes the end of the next wall too: that wall's row starts after it. The build, the
// rules, the elevation view and the Kits page all read this. Pure logic, no DOM.

import type { KitContext } from "../kit.ts";
import { depthOf, fitType, readRow, rowWidth, type Fitting } from "./fittings.ts";
import { MAX_WALLS, wallTiles, type BathroomParams, type Tiling } from "./params.ts";
import { propose, type Proposal } from "./propose.ts";
import { readBathroom, type BRoom, type KWall } from "./room.ts";
import type { Spot } from "./space.ts";

/** A stretch of a wall between its doors, and the fittings in it. */
export interface StretchPlan {
  /** Its extent along the wall (m). */
  s0: number;
  s1: number;
  /** The floor row's span (m): the stretch less what a fitting of the next wall takes in a corner. */
  f0: number;
  f1: number;
  floor: Fitting[];
  wall: Fitting[];
}

/** What a fitting of the next wall takes at one end of this wall (m from the corner) and what it is. */
export interface CornerBlock {
  depth: number;
  type: string;
  wall: number;
}

export interface WallPlan {
  wall: KWall;
  stretches: StretchPlan[];
  block: { left: CornerBlock | null; right: CornerBlock | null };
  /** The stored rows were this much too long for their stretches (mm): fittings were left out at their ends. */
  over: number;
  /** The rows are the kit's proposal (not changed by hand). */
  auto: boolean;
  tiles: { level: Tiling; colour: string | null; own: boolean };
}

export interface BathroomPlan {
  room: BRoom;
  walls: WallPlan[];
  /** What the proposal could not fit (texts kit_bathroom_rule_<key>). */
  problems: string[];
  /** What the bathroom has: a bath, a shower, both or neither (the form's auto, decided). */
  wash: Proposal["wash"];
}

/** A fitting with its place along its wall (m) and its index in its stretch's row. */
export interface Placed extends Fitting, Spot {
  wall: number;
  stretch: number;
  index: number;
}

const isFlex = (f: Fitting) => !!fitType(f.type)?.flex;

/**
 * A stretch's row made exactly as long as its span (mm). A row too long first lets its spaces give way, nearest the
 * `cut` ends first (where a corner fitting of the next wall now stands), then loses fittings at its far end; a row too
 * short gets a space at the cut end.
 */
export function fitStretch(row: readonly Fitting[], span: number, cut: { start: number; end: number }, flex: "space" | "gap"): { row: Fitting[]; over: number } {
  const out = row.map((f) => ({ ...f }));
  let sum = rowWidth(out);
  const over0 = Math.max(0, sum - span);
  const take = (order: number[], need: number) => {
    for (const i of order) {
      if (need <= 0) break;
      if (!isFlex(out[i])) continue;
      const k = Math.min(out[i].w, need);
      out[i].w -= k;
      need -= k;
      sum -= k;
    }
  };
  if (sum > span) {
    const idx = out.map((_, i) => i);
    const fromStart = Math.min(sum - span, cut.start);
    take(idx, fromStart);
    take([...idx].reverse(), sum - span);
    take(idx, sum - span);
  }
  const kept = out.filter((f) => f.w > 0);
  let over = 0;
  while (sum > span && kept.length) {
    const i = cut.start > cut.end ? kept.length - 1 : kept.length - 1;
    sum -= kept[i].w;
    kept.splice(i, 1);
    over = over0;
  }
  if (sum < span) {
    const w = span - sum;
    const atStart = cut.start > 0 && cut.start >= cut.end;
    const i = atStart ? 0 : kept.length - 1;
    if (kept[i] && isFlex(kept[i])) kept[i].w += w;
    else if (atStart) kept.unshift({ type: flex, w });
    else kept.push({ type: flex, w });
  }
  return { row: kept, over };
}

/** The bathroom's room and each wall's fittings. */
export function bathroomPlan(p: BathroomParams, ctx: KitContext): BathroomPlan {
  const room = readBathroom(ctx, p.room);
  const proposal = propose(room, p);
  const n = room.walls.length;
  // each wall's rows as stored (when they match its stretches) or as proposed, before the corners are settled
  const raw = room.walls.map((_w, i) => {
    const count = room.stretches[i].length;
    const floor = i < MAX_WALLS ? readRow(p[`f${i}`], "floor") : [];
    const wall = i < MAX_WALLS ? readRow(p[`w${i}`], "wall") : [];
    const stored = floor.length === count && wall.length === count;
    return { floor: stored ? floor : proposal.floor[i], wall: stored ? wall : proposal.wall[i], auto: !stored };
  });
  // the corners: a fitting at the end of a stretch that reaches a corner claims it; the deeper of two claims wins
  const claim = (i: number, side: "left" | "right"): { depth: number; type: string } | null => {
    const st = room.stretches[i];
    const w = room.walls[i];
    if (!st.length) return null;
    const touches = side === "left" ? st[0][0] < 0.01 : st[st.length - 1][1] > w.length - 0.01;
    const row = side === "left" ? raw[i].floor[0] : raw[i].floor[st.length - 1];
    const f = row && (side === "left" ? row[0] : row[row.length - 1]);
    if (!touches || !f || isFlex(f)) return null;
    return { depth: depthOf(f), type: f.type };
  };
  const blocks = room.walls.map(() => ({ left: null as CornerBlock | null, right: null as CornerBlock | null }));
  for (let i = 0; i < n; i++) {
    const k = room.corners[i].right;
    if (k === null || room.corners[k].left !== i) continue;
    const a = claim(i, "right");
    const b = claim(k, "left");
    // the claim of wall i at its right end against wall k at its left end
    if (a && (!b || a.depth > b.depth + 1e-6 || (Math.abs(a.depth - b.depth) < 1e-6 && i < k))) blocks[k].left = { ...a, wall: i };
    else if (b) blocks[i].right = { ...b, wall: k };
  }
  const walls: WallPlan[] = room.walls.map((w, i) => {
    let over = 0;
    const st = room.stretches[i];
    const stretches = st.map(([s0, s1], j) => {
      const startBlock = j === 0 && s0 < 0.01 && blocks[i].left ? blocks[i].left.depth : 0;
      const endBlock = j === st.length - 1 && s1 > w.length - 0.01 && blocks[i].right ? blocks[i].right.depth : 0;
      const f0 = s0 + startBlock;
      const f1 = Math.max(f0, s1 - endBlock);
      const span = Math.max(0, Math.round((f1 - f0) * 1000));
      const fl = fitStretch(raw[i].floor[j] ?? [], span, { start: Math.round(startBlock * 1000), end: Math.round(endBlock * 1000) }, "space");
      const wl = fitStretch(raw[i].wall[j] ?? [], Math.round((s1 - s0) * 1000), { start: 0, end: 0 }, "gap");
      over += fl.over + wl.over;
      return { s0, s1, f0, f1: f0 + span / 1000, floor: fl.row, wall: wl.row };
    });
    return { wall: w, stretches, block: blocks[i], over, auto: raw[i].auto, tiles: wallTiles(p, i) };
  });
  return { room, walls, problems: proposal.problems, wash: proposal.wash };
}

/** The fittings of a wall with their places: the floor row's and the wall row's. */
export function placed(wp: WallPlan, row: "floor" | "wall"): Placed[] {
  const out: Placed[] = [];
  wp.stretches.forEach((st, j) => {
    let x = row === "floor" ? st.f0 : st.s0;
    const list = row === "floor" ? st.floor : st.wall;
    list.forEach((f, index) => {
      const x0 = x;
      x += f.w / 1000;
      const t = fitType(f.type);
      const corner = t?.corner ? (index === 0 && x0 < 0.01 && j === 0 ? "left" : index === list.length - 1 && x > wp.wall.length - 0.01 ? "right" : undefined) : undefined;
      out.push({ ...f, x0, x1: x, wall: wp.wall.index, stretch: j, index, ...(corner ? { corner } : {}) });
    });
  });
  return out;
}

/** Every fitting of the bathroom with its place (spaces and gaps left out). */
export function allPlaced(plan: BathroomPlan, row: "floor" | "wall"): Placed[] {
  return plan.walls.flatMap((w) => placed(w, row).filter((f) => !isFlex(f)));
}
