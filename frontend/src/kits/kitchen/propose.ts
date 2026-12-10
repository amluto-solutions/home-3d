// The kitchen's first layout (#597): which unit goes where along each run, by the rules a kitchen fitter keeps. The
// sink sits under a window when there is one, the dishwasher beside it, the hob at least 300 mm from a corner and from
// a tall unit (and not under a window), tall units at the ends of the runs, a corner unit where two runs meet, fillers
// against the walls, wall units clear of the windows and a hood over the hob. Pure logic, no DOM.

import type { Run } from "./layout.ts";
import { spans } from "./layout.ts";
import { SIZES, type Unit } from "./units.ts";

export interface ProposeParams {
  /** The oven under the hob, or in a tall housing. */
  oven: "under" | "tall";
  /** Wall units over the base units (the hood over the hob is always there). */
  wallUnits: boolean;
  /** A chimney hood, or one built into a wall unit. */
  hood: "chimney" | "integrated";
  /** Wall units' underside and the window rule (m). */
  wallY: number;
  dishwasher: boolean;
  washer: boolean;
  /** The hob on the island or peninsula (under a ceiling hood) rather than on a wall run. */
  islandHob?: boolean;
}

/** One unit placed in a row: millimetres from the row's start. */
interface Placed extends Unit {
  x: number;
}

/** Widths of base and wall units the filling uses (mm), and a small extra cost for the less usual ones. */
const BASE_WIDTHS: [number, number][] = [
  [600, 0],
  [500, 0.05],
  [400, 0.1],
  [800, 0.1],
  [1000, 0.25],
  [450, 0.3],
  [300, 0.2],
  [150, 0.9],
];
/** Base widths without the 150 mm one (a wine rack or a tray space is no first choice beside a hob). */
const CUPBOARDS = BASE_WIDTHS.filter(([w]) => w !== 150);
const WALL_WIDTHS: [number, number][] = [
  [600, 0],
  [500, 0.05],
  [400, 0.1],
  [800, 0.15],
  [1000, 0.3],
  [300, 0.2],
];

/**
 * The widths that fill most of `gap` (mm) with the fewest, most usual units: what is left (under the smallest width)
 * becomes a filler. In 10 mm steps.
 */
export function fillWidths(gap: number, widths: [number, number][] = BASE_WIDTHS): number[] {
  const n = Math.floor(gap / 10);
  if (n <= 0) return [];
  const best: { cost: number; from: number; w: number }[] = Array.from({ length: n + 1 }, () => ({ cost: Infinity, from: -1, w: 0 }));
  best[0] = { cost: 0, from: -1, w: 0 };
  for (let i = 0; i <= n; i++) {
    if (!Number.isFinite(best[i].cost)) continue;
    for (const [w, extra] of widths) {
      const j = i + w / 10;
      if (j > n) continue;
      const cost = best[i].cost + 1 + extra;
      if (cost < best[j].cost) best[j] = { cost, from: i, w };
    }
  }
  // the most filled, then the cheapest
  let end = n;
  while (end > 0 && !Number.isFinite(best[end].cost)) end--;
  const out: number[] = [];
  for (let i = end; i > 0; i = best[i].from) out.push(best[i].w);
  // wide ones to the middle reads better: largest first
  return out.sort((a, b) => b - a);
}

/** A row being planned: the units fixed so far, and the stretches still free. */
class RowPlan {
  units: Placed[] = [];
  readonly span: number;
  constructor(span: number) {
    this.span = span;
  }

  free(): [number, number][] {
    const out: [number, number][] = [];
    let at = 0;
    for (const u of [...this.units].sort((a, b) => a.x - b.x)) {
      if (u.x > at) out.push([at, u.x]);
      at = Math.max(at, u.x + u.w);
    }
    if (this.span > at) out.push([at, this.span]);
    return out;
  }

  fits(x: number, w: number): boolean {
    return x >= 0 && x + w <= this.span && this.free().some(([a, b]) => x >= a && x + w <= b);
  }

  put(type: string, w: number, x: number): Placed | null {
    if (!this.fits(x, w)) return null;
    const u = { type, w, x };
    this.units.push(u);
    return u;
  }

  sorted(): Placed[] {
    return [...this.units].sort((a, b) => a.x - b.x);
  }
}

/** What the proposal decided for all runs: rows by run key (base and wall), in millimetres. */
export interface Proposal {
  base: Record<string, Unit[]>;
  wall: Record<string, Unit[]>;
}

const mm = (m: number): number => Math.round(m * 1000);

/** The first layout of every run. */
export function propose(runs: readonly Run[], p: ProposeParams): Proposal {
  const plans = new Map<string, RowPlan>();
  for (const r of runs) plans.set(r.key, new RowPlan(spans(r).base));
  const wallRuns = runs.filter((r) => r.kind === "wall");
  const main = runs.find((r) => r.key === "a");
  // the ends: an end panel where a run ends in the room, a corner unit where another run butts against it
  for (const r of runs) {
    const plan = plans.get(r.key)!;
    if (r.start === "own" && plan.span >= 1300) plan.put("corner_blind", 1000, 0);
    if (r.end === "own" && plan.span >= 1300) plan.put("corner_blind", 1000, plan.span - 1000);
    if (r.start === "free") plan.put("end_panel", 20, 0);
    if (r.end === "free") plan.put("end_panel", 20, plan.span - 20);
  }
  // the sink: under a window of a wall run (the main run's first), else in the main run
  const windowed = [...wallRuns].sort((a, b) => (a.key === "a" ? -1 : b.key === "a" ? 1 : 0)).find((r) => sinkWindow(r));
  const sinkRun = windowed ?? main;
  let sink: Placed | null = null;
  const tall = { fridge: false, oven: false };
  if (sinkRun) {
    const plan = plans.get(sinkRun.key)!;
    const free = Math.max(0, ...plan.free().map(([a, b]) => b - a));
    const wide = free >= 3200;
    const w = wide ? 1000 : 600;
    const win = sinkWindow(sinkRun);
    const centre = win ? mm((win.s0 + win.s1) / 2 - sinkRun.base0) : Math.round(plan.span * (wallRuns.length > 1 ? 0.5 : 0.4));
    sink = placeNear(plan, wide ? "sink15" : "sink", w, centre - w / 2);
    if (sink && p.dishwasher) {
      // the dishwasher beside the sink, on the side with more room (away from a corner unit)
      const left = room(plan, sink.x, -1);
      const right = room(plan, sink.x + sink.w, 1);
      const order = right >= left ? [sink.x + sink.w, sink.x - 600] : [sink.x - 600, sink.x + sink.w];
      for (const x of order) if (plan.put("dishwasher", 600, x)) break;
    }
  }
  // tall units at the ends: the fridge-freezer, then the oven housing beside it (or at the far end of another run)
  const tallRuns = tallOrder(runs, sinkRun?.key);
  for (const r of tallRuns) {
    const plan = plans.get(r.key)!;
    const ends: ("start" | "end")[] = [];
    if (r.end === "wall" || r.end === "free") ends.push("end");
    if (r.start === "wall" || r.start === "free") ends.push("start");
    // away from the sink when it is in this run
    if (sink && r.key === sinkRun?.key && sink.x + sink.w / 2 > plan.span / 2) ends.reverse();
    for (const end of ends) {
      const want = [!tall.fridge ? "tall_fridge" : null, p.oven === "tall" && !tall.oven ? "tall_oven" : null].filter(Boolean) as string[];
      if (!want.length) break;
      // a run keeps at least 1.8 m of worktop beside its tall units
      const [a, b] = edgeFree(plan, end);
      const left = b - a;
      const take = want.filter((_, i) => left - (i + 1) * 600 >= 1800).length;
      for (let i = 0; i < take; i++) {
        const [fa, fb] = edgeFree(plan, end);
        const x = end === "end" ? fb - 600 : fa;
        if (plan.put(want[i], 600, x)) tall[want[i] === "tall_fridge" ? "fridge" : "oven"] = true;
      }
    }
  }
  // the hob: in another run than the sink when there is one with room, at least 300 mm from corners and tall units
  const hobType = p.oven === "tall" && tall.oven ? "hob" : "hob_oven";
  const hobRuns = [...runs].sort((a, b) => hobRank(b, sinkRun?.key, plans, !!p.islandHob) - hobRank(a, sinkRun?.key, plans, !!p.islandHob));
  let hob: { run: Run; unit: Placed } | null = null;
  for (const r of hobRuns) {
    const unit = placeHob(plans.get(r.key)!, r, hobType, sink && r.key === sinkRun?.key ? sink : null);
    if (unit) {
      hob = { run: r, unit };
      break;
    }
  }
  // no room for a tall fridge: an under-counter one; a washing machine beside the dishwasher when asked for
  if (!tall.fridge && main) {
    // at a run's end (against its wall or end panel), in the run without the sink when there is one
    const order = [...wallRuns].sort((a, b) => Number(a.key === sinkRun?.key) - Number(b.key === sinkRun?.key));
    done: for (const r of order) {
      const plan = plans.get(r.key)!;
      for (const end of ["end", "start"] as const) {
        const [a, b] = edgeFree(plan, end);
        if (b - a < 900) continue;
        const wallEnd = (end === "end" ? r.end : r.start) === "wall" ? 30 : 0;
        if (plan.put("fridge_under", 600, end === "end" ? b - 600 - wallEnd : a + wallEnd)) break done;
      }
    }
  }
  if (p.washer && sinkRun) {
    const plan = plans.get(sinkRun.key)!;
    const dw = plan.units.find((u) => u.type === "dishwasher");
    const near = dw ?? sink;
    if (near) for (const x of [near.x + near.w, near.x - 600]) if (plan.put("washer", 600, x)) break;
  }
  // fill what is left: pan drawers beside the hob, drawers and cupboards elsewhere, fillers against the walls
  const base: Record<string, Unit[]> = {};
  for (const r of runs) base[r.key] = fillRow(plans.get(r.key)!, r, hob?.run.key === r.key ? hob.unit : null);
  const wall: Record<string, Unit[]> = {};
  for (const r of runs) if (r.kind === "wall") wall[r.key] = wallRow(r, base[r.key], hob?.run.key === r.key ? hob.unit : null, p);
  return { base, wall };
}

/** The window over a run's base units that a sink can sit under (its middle over the worktop, sill above it). */
export function sinkWindow(r: Run): { s0: number; s1: number } | null {
  const w = r.windows.filter((o) => o.y0 >= SIZES.worktop - 0.11 && (o.s0 + o.s1) / 2 > r.base0 + 0.4 && (o.s0 + o.s1) / 2 < r.base1 - 0.4);
  return w.sort((a, b) => b.s1 - b.s0 - (a.s1 - a.s0))[0] ?? null;
}

/** Free room beside x in one direction (mm) until the next unit or the row's end. */
function room(plan: RowPlan, x: number, dir: 1 | -1): number {
  const f = plan.free().find(([a, b]) => (dir > 0 ? a === x : b === x));
  return f ? f[1] - f[0] : 0;
}

/** The free stretch at a row's start or end (inside an end panel there). */
function edgeFree(plan: RowPlan, end: "start" | "end"): [number, number] {
  const f = plan.free();
  if (!f.length) return [0, 0];
  const panel = (a: number, b: number) => plan.units.every((u) => u.x + u.w <= a || u.x >= b || u.type === "end_panel");
  if (end === "end") {
    const last = f[f.length - 1];
    return panel(last[1], plan.span) ? last : [plan.span, plan.span];
  }
  return panel(0, f[0][0]) ? f[0] : [0, 0];
}

/** A unit as close to `x` as it fits, in 10 mm steps; null when it fits nowhere. */
function placeNear(plan: RowPlan, type: string, w: number, x: number): Placed | null {
  const x0 = Math.round(x / 10) * 10;
  for (let d = 0; d <= plan.span; d += 10) {
    for (const at of d ? [x0 - d, x0 + d] : [x0]) {
      if (plan.fits(at, w)) return plan.put(type, w, at);
    }
  }
  return null;
}

/** Runs for tall units, best first: the second and third runs' open ends, then the main run. */
function tallOrder(runs: readonly Run[], sinkKey: string | undefined): Run[] {
  const walls = runs.filter((r) => r.kind === "wall");
  return [...walls].sort((a, b) => rank(b) - rank(a));
  function rank(r: Run): number {
    return (r.key === "c" ? 3 : r.key === "b" ? 2 : 1) - (r.key === sinkKey ? 0.5 : 0) + (r.end === "wall" || r.start === "wall" ? 0.2 : 0);
  }
}

function hobRank(r: Run, sinkKey: string | undefined, plans: Map<string, RowPlan>, islandHob: boolean): number {
  const free = Math.max(0, ...plans.get(r.key)!.free().map(([a, b]) => b - a));
  // a wall run first (a hood over it); an island or a peninsula only when asked for or when no wall run has room
  return ((r.kind === "wall") !== islandHob ? 100 : 0) + (r.key !== sinkKey && free >= 1300 ? 10 : 0) + free / 1000;
}

/**
 * The hob in a row: at least 300 mm of worktop from a corner (the run in front of a corner unit), a tall unit, a wall
 * or an open end; not under a window; 400 mm from the sink. In the middle of the largest stretch where it may go.
 */
function placeHob(plan: RowPlan, r: Run, type: string, sink: Placed | null): Placed | null {
  const w = 600;
  const blocked = (x: number) =>
    r.windows.some((o) => o.y0 < SIZES.worktop + 0.75 && mm(o.s0 - r.base0) < x + w + 50 && mm(o.s1 - r.base0) > x - 50) ||
    (sink !== null && x < sink.x + sink.w + 400 && x + w > sink.x - 400);
  let best: { x: number; score: number } | null = null;
  // a stretch between two units should fill with whole units: what it would leave over (a filler in the middle of
  // the run) counts heavily against a place; a stretch against a wall or the room's end takes its filler there
  const waste = (gap: number, inner: boolean) => (!inner || gap <= 0 ? 0 : gap - fillWidths(gap, CUPBOARDS).reduce((s, v) => s + v, 0));
  for (const [a, b] of plan.free()) {
    const lo = a + clearance(plan, a, "left");
    const hi = b - clearance(plan, b, "right") - w;
    const innerLeft = plan.units.some((u) => u.x + u.w === a && u.type !== "end_panel");
    const innerRight = plan.units.some((u) => u.x === b && u.type !== "end_panel");
    for (let x = lo; x <= hi; x += 10) {
      if (blocked(x) || !plan.fits(x, w)) continue;
      const mid = (lo + hi) / 2;
      const score = -Math.abs(x - mid) - 1000 * (waste(x - a, innerLeft) + waste(b - x - w, innerRight));
      if (!best || score > best.score) best = { x, score };
    }
  }
  return best ? plan.put(type, w, best.x) : null;
}

/**
 * The worktop a hob keeps from what is beside a free stretch's end (mm): 300 from a tall unit, a wall, an open end or
 * the run in front of a corner (a corner unit's own door counts: its blind part is where the corner is).
 */
function clearance(plan: RowPlan, at: number, side: "left" | "right"): number {
  const u = plan.units.find((q) => (side === "left" ? q.x + q.w === at : q.x === at));
  if (!u || u.type === "end_panel" || u.type === "filler") return 300;
  if (u.type === "corner_blind" || u.type === "corner_l") return Math.max(0, 300 - (u.w - 620));
  if (u.type.startsWith("tall_") || u.type === "larder") return 300;
  return 0;
}

/** The finished row: the fixed units with the stretches between them filled, left to right. */
function fillRow(plan: RowPlan, r: Run, hob: Placed | null): Unit[] {
  for (const [a, b] of plan.free()) {
    // against a wall or another run's front a filler of at least 30 (50) mm lets doors and drawers open
    const atStart = a === 0 && (r.start === "wall" || r.start === "butt");
    const atEnd = b === plan.span && (r.end === "wall" || r.end === "butt");
    const keepStart = atStart ? (r.start === "butt" ? 50 : 30) : 0;
    const keepEnd = atEnd ? (r.end === "butt" ? 50 : 30) : 0;
    const gap = b - a - keepStart - keepEnd;
    const widths = fillWidths(gap, r.kind === "wall" ? BASE_WIDTHS : BASE_WIDTHS.filter(([w]) => w !== 150));
    const left = gap - widths.reduce((s, w) => s + w, 0);
    // the filler goes to the wall end (else split, or at the stretch's end)
    let fillStart = keepStart;
    let fillEnd = keepEnd;
    if (atStart && !atEnd) fillStart += left;
    else if (atEnd) fillEnd += left;
    else fillEnd += left;
    let x = a;
    if (fillStart > 0) {
      plan.put("filler", fillStart, x);
      x += fillStart;
    }
    // units nearest the hob get pan drawers; one drawer unit in each stretch; the rest cupboards
    const order = hob && b === hob.x ? [...widths].reverse() : widths;
    order.forEach((w, i) => {
      const nextToHob = hob && ((b === hob.x && i === order.length - 1) || (a === hob.x + hob.w && i === 0));
      const type = w === 150 ? "wine" : nextToHob && w >= 400 ? "drawers2" : i === 1 && w >= 400 && w <= 600 ? "drawers3" : "base";
      plan.put(type, w, x);
      x += w;
    });
    if (fillEnd > 0) plan.put("filler", fillEnd, x);
  }
  return compact(plan.sorted().map(({ type, w }) => ({ type, w })));
}

/** Units a filler does not move past: they keep their place at a run's end or corner. */
const STAYS = (t: string) => t === "end_panel" || t.startsWith("tall_") || t === "larder" || t.startsWith("corner_");

/**
 * Fillers left between units move to the nearer end of the row (the units between them shift a little), so a run
 * has its fillers against its walls and beside its tall units, not in the middle.
 */
export function compact(row: Unit[]): Unit[] {
  const out = row.map((u) => ({ ...u }));
  for (let i = 1; i < out.length - 1; i++) {
    if (out[i].type !== "filler") continue;
    const dir = i < out.length / 2 ? -1 : 1;
    let k = i;
    while (k + dir >= 0 && k + dir < out.length && !STAYS(out[k + dir].type)) {
      if (out[k + dir].type === "filler") {
        out[k + dir].w += out[k].w;
        out.splice(k, 1);
        k = -1;
        break;
      }
      [out[k], out[k + dir]] = [out[k + dir], out[k]];
      k += dir;
    }
    if (k === -1) i--;
  }
  return out;
}

/** The wall units over a run: clear of windows and tall units, a hood over the hob, gaps where nothing goes. */
function wallRow(r: Run, base: readonly Unit[], hob: Placed | null, p: ProposeParams): Unit[] {
  const span = spans(r).wall;
  if (!span || r.wall0 === null) return [];
  const off = mm(r.base0 - r.wall0);
  const plan = new RowPlan(span);
  const top = p.wallY + SIZES.wallHeight;
  // the hood over the hob, the width of the hob
  if (hob) plan.put(p.hood === "integrated" ? "hood_unit" : "hood", 600, hob.x + off);
  // nothing over tall units or in front of a window
  const blocks: [number, number][] = [];
  let x = off;
  for (const u of base) {
    if (u.type.startsWith("tall_") || u.type === "larder") blocks.push([x, x + u.w]);
    x += u.w;
  }
  for (const o of r.windows) if (o.y1 > p.wallY && o.y0 < top) blocks.push([mm(o.s0 - r.wall0) - 50, mm(o.s1 - r.wall0) + 50]);
  // past a free end of the base units nothing hangs
  if (r.start === "free") blocks.push([-1e6, off]);
  if (r.end === "free") blocks.push([off + base.reduce((s, u) => s + u.w, 0), 1e6]);
  for (const [a, b] of blocks) {
    const s = Math.max(0, a);
    const e = Math.min(span, b);
    if (e > s) for (const [fa, fb] of plan.free()) if (Math.max(s, fa) < Math.min(e, fb)) plan.put("gap", Math.min(e, fb) - Math.max(s, fa), Math.max(s, fa));
  }
  if (p.wallUnits) {
    for (const [a, b] of plan.free()) {
      const widths = fillWidths(b - a, WALL_WIDTHS);
      let at = a;
      // the leftover to the wall end of the stretch, else to its end
      const left = b - a - widths.reduce((s, w) => s + w, 0);
      if (a === 0 && left > 0 && b !== span) {
        plan.put("gap", left, at);
        at += left;
      }
      for (const w of widths) {
        plan.put("wall", w, at);
        at += w;
      }
      if (b > at) plan.put("gap", b - at, at);
    }
  } else for (const [a, b] of plan.free()) plan.put("gap", b - a, a);
  // neighbouring gaps become one
  const out: Unit[] = [];
  for (const u of plan.sorted()) {
    const last = out[out.length - 1];
    if (last && last.type === "gap" && u.type === "gap") last.w += u.w;
    else out.push({ type: u.type, w: u.w });
  }
  return out;
}
