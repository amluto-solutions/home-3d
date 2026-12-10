// The kitchen as laid out (#597): the room, its runs, and each run's units as they stand (the stored rows, or the
// proposal where a row was never changed), fitted to the run's length. The build, the rules, the elevation view and
// the Kits page all read this. Pure logic, no DOM.

import type { KitContext } from "../kit.ts";
import { kitchenRuns, runPoint, spans, type Run, type RunKey } from "./layout.ts";
import type { KitchenParams, RowKey } from "./params.ts";
import { propose } from "./propose.ts";
import { readRoom, type KRoom } from "./room.ts";
import { readRow, rowWidth, SIZES, unitType, type Unit } from "./units.ts";

export interface RunRows {
  base: Unit[];
  wall: Unit[];
  /** The stored row was this much too long for the run (mm): units were left out at its end. */
  over: number;
  /** The rows are the kit's proposal (not changed by hand). */
  auto: boolean;
}

export interface KitchenPlan {
  room: KRoom;
  runs: Run[];
  rows: Partial<Record<RunKey, RunRows>>;
  wall: number;
  problems: string[];
  islandRoom?: number;
}

/** The parameter that keeps a run's base row, and its wall row. */
export function rowKeys(key: RunKey): { base: RowKey; wall: RowKey | null } {
  return key === "island" ? { base: "ib", wall: null } : { base: `${key}b` as RowKey, wall: `${key}w` as RowKey };
}

/**
 * A row made exactly as long as its run (mm): a row too short gets a filler (before an end panel at its end) or a gap
 * in the wall units; a row too long first lets its fillers and gaps give way, then loses units at its end.
 */
export function fitRow(units: readonly Unit[], span: number, row: "base" | "wall"): { units: Unit[]; over: number } {
  const out = units.map((u) => ({ ...u }));
  let sum = rowWidth(out);
  const over = Math.max(0, sum - span);
  for (let i = out.length - 1; i >= 0 && sum > span; i--) {
    if (!unitType(out[i].type)?.flex) continue;
    const cut = Math.min(out[i].w, sum - span);
    out[i].w -= cut;
    sum -= cut;
  }
  const kept = out.filter((u) => u.w > 0);
  while (sum > span && kept.length) {
    const last = kept[kept.length - 1].type === "end_panel" && kept.length > 1 ? kept.length - 2 : kept.length - 1;
    sum -= kept[last].w;
    kept.splice(last, 1);
  }
  if (sum < span) {
    const w = span - sum;
    const flex = row === "wall" ? "gap" : "filler";
    const at = kept.length && kept[kept.length - 1].type === "end_panel" ? kept.length - 1 : kept.length;
    const prev = kept[at - 1];
    if (prev && prev.type === flex) prev.w += w;
    else kept.splice(at, 0, { type: flex, w });
  }
  return { units: kept, over };
}

/** The kitchen's room, runs and units. */
export function kitchenPlan(p: KitchenParams, ctx: KitContext): KitchenPlan {
  const room = readRoom(ctx, p.room);
  const wallDepth = Number(p.wallDeep) / 1000;
  const laid = kitchenRuns(room, { layout: p.layout, wall: p.wall, turn: p.turn, extra: p.extra, islandLength: p.islandLength, aisle: p.aisle, wallDepth });
  const proposal = propose(laid.runs, { oven: p.oven, wallUnits: p.wallUnits, hood: p.hood, wallY: p.wallY, dishwasher: p.dishwasher, washer: p.washer, islandHob: p.extra !== "none" && p.islandHob });
  const rows: Partial<Record<RunKey, RunRows>> = {};
  const read = (r: Run): RunRows => {
    const keys = rowKeys(r.key);
    const storedBase = readRow(p[keys.base], r.kind === "wall" ? "base" : "island");
    const storedWall = keys.wall ? readRow(p[keys.wall], "wall") : [];
    const auto = !storedBase.length && !storedWall.length;
    const { base: span, wall: wspan } = spans(r);
    const b = fitRow(storedBase.length ? storedBase : (proposal.base[r.key] ?? []), span, "base");
    const w = r.kind === "wall" ? fitRow(storedWall.length ? storedWall : (proposal.wall[r.key] ?? []), wspan, "wall") : { units: [], over: 0 };
    return { base: b.units, wall: w.units, over: b.over + w.over, auto };
  };
  // the runs that own corners first: a corner unit with a return (an L-shaped one) pushes the run in front of it along
  const order = [...laid.runs].sort((a, b) => Number(!!(a.startOwner || a.endOwner)) - Number(!!(b.startOwner || b.endOwner)));
  for (const r of order) {
    for (const side of ["start", "end"] as const) {
      const owner = laid.runs.find((o) => o.key === (side === "start" ? r.startOwner : r.endOwner));
      const ownerRows = owner && rows[owner.key];
      if (!owner || !ownerRows) continue;
      const corner = cornerUnit(owner, ownerRows.base, runPoint(r, side === "start" ? 0 : r.length, 0));
      if (corner === "corner_l") {
        if (side === "start") r.base0 += 0.3;
        else r.base1 -= 0.3;
      }
    }
    rows[r.key] = read(r);
  }
  return { room, runs: laid.runs, rows, wall: laid.wall, problems: laid.problems, ...(laid.islandRoom !== undefined ? { islandRoom: laid.islandRoom } : {}) };
}

/** The unit at the end of an owner's row nearest a plan point (the corner another run butts against). */
function cornerUnit(owner: Run, base: readonly Unit[], at: [number, number]): string | undefined {
  const s = runPoint(owner, 0, 0);
  const e = runPoint(owner, owner.length, 0);
  const atStart = Math.hypot(at[0] - s[0], at[1] - s[1]) < Math.hypot(at[0] - e[0], at[1] - e[1]);
  return (atStart ? base[0] : base[base.length - 1])?.type;
}

/** A unit with its place along its run (metres, the run's own x) and its index in its row. */
export interface Placed extends Unit {
  x0: number;
  x1: number;
  index: number;
}

/** The units of a row with their places. */
export function placeRow(units: readonly Unit[], from: number): Placed[] {
  let x = from;
  return units.map((u, index) => {
    const x0 = x;
    x += u.w / 1000;
    return { ...u, x0, x1: x, index };
  });
}

/** Is it a tall unit (or a filler standing full height beside one)? */
export function isTall(row: readonly Unit[], i: number): boolean {
  const t = unitType(row[i]?.type ?? "");
  if (!t) return false;
  if (t.row === "tall") return true;
  if (t.id !== "filler") return false;
  return unitType(row[i - 1]?.type ?? "")?.row === "tall" || unitType(row[i + 1]?.type ?? "")?.row === "tall";
}

/** The height of the tall units' and wall units' tops (m). */
export function tallTop(p: Pick<KitchenParams, "wallY">): number {
  return p.wallY + SIZES.wallHeight;
}
