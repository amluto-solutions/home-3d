// The kitchen's rules (#597): what a kitchen fitter checks, as hints (never a block). The sink under a window, the
// dishwasher beside it, 300 mm of worktop each side of the hob (from a corner and from a tall unit), no hob under a
// window, a hood over it, wall units clear of windows and of tall units, tall units at the ends of the runs, corner
// units where runs meet, the work triangle, and the room an island leaves. Pure logic, no DOM.

import type { KitHint } from "../kit.ts";
import { runPoint, type Run } from "./layout.ts";
import type { KitchenParams } from "./params.ts";
import { isTall, placeRow, type KitchenPlan, type Placed } from "./plan.ts";
import { SIZES, type Unit } from "./units.ts";

const RUN_NAME: Record<string, string> = { a: "A", b: "B", c: "C", island: "I" };

const isHob = (u: Unit) => u.type === "hob" || u.type === "hob_oven";
const isSink = (u: Unit) => u.type === "sink" || u.type === "sink15";

interface RunUnits {
  run: Run;
  base: Placed[];
  wall: Placed[];
}

function placedRuns(plan: KitchenPlan): RunUnits[] {
  return plan.runs.flatMap((run) => {
    const rows = plan.rows[run.key];
    if (!rows) return [];
    return [{ run, base: placeRow(rows.base, run.base0), wall: run.wall0 !== null ? placeRow(rows.wall, run.wall0) : [] }];
  });
}

/** The free worktop from a hob to what is beside it on one side (mm): a tall unit, the corner, a wall or the run's end. */
export function hobClearance(r: RunUnits, i: number, side: "left" | "right"): number {
  const u = r.base[i];
  const units = r.base as readonly Unit[];
  const step = side === "left" ? -1 : 1;
  for (let k = i + step; k >= 0 && k < r.base.length; k += step) {
    const o = r.base[k];
    if (isTall(units, k)) return Math.round((side === "left" ? u.x0 - o.x1 : o.x0 - u.x1) * 1000);
    // the corner: where the run in front of a corner unit stands
    if (o.type === "corner_blind" || o.type === "corner_l") {
      const zone = side === "left" ? o.x0 + SIZES.top : o.x1 - SIZES.top;
      return Math.round((side === "left" ? u.x0 - zone : zone - u.x1) * 1000);
    }
  }
  // the row's own end: a corner when another run's front is there, else a wall or the open room
  const end = side === "left" ? r.run.base0 : r.run.base1;
  return Math.round((side === "left" ? u.x0 - end : end - u.x1) * 1000);
}

const overlaps = (a0: number, a1: number, b0: number, b1: number, by = 0.001) => Math.min(a1, b1) - Math.max(a0, b0) > by;

export function kitchenRules(plan: KitchenPlan, p: KitchenParams): KitHint[] {
  const out: KitHint[] = [];
  if (plan.room.assumed) out.push({ level: "info", key: "room_assumed" });
  for (const k of plan.problems) out.push({ level: "warn", key: k });
  const runs = placedRuns(plan);
  const top = p.wallY + SIZES.wallHeight;
  // the sink and the dishwasher
  const sinks = runs.flatMap((r) => r.base.filter(isSink).map((u) => ({ r, u })));
  if (sinks.length) {
    const s = sinks[0];
    const mid = (s.u.x0 + s.u.x1) / 2;
    const under = s.r.run.windows.some((o) => o.y0 >= SIZES.worktop - 0.11 && mid > o.s0 && mid < o.s1);
    const anyWindow = runs.some((r) => r.run.windows.some((o) => o.y0 >= SIZES.worktop - 0.11 && overlaps(o.s0, o.s1, r.run.base0, r.run.base1)));
    if (under) out.push({ level: "ok", key: "sink_window" });
    else if (anyWindow) out.push({ level: "info", key: "sink_no_window" });
  } else out.push({ level: "warn", key: "no_sink" });
  for (const r of runs) {
    for (const [i, u] of r.base.entries()) {
      if (u.type !== "dishwasher") continue;
      const next = [r.base[i - 1], r.base[i + 1]].some((o) => o && isSink(o));
      out.push(next ? { level: "ok", key: "dishwasher_sink" } : { level: "warn", key: "dishwasher_far" });
    }
  }
  // the hob
  const hobs = runs.flatMap((r) => r.base.map((u, i) => ({ r, u, i })).filter((h) => isHob(h.u)));
  if (!hobs.length) out.push({ level: "warn", key: "no_hob" });
  for (const h of hobs) {
    const gap = Math.min(hobClearance(h.r, h.i, "left"), hobClearance(h.r, h.i, "right"));
    out.push(gap >= 300 ? { level: "ok", key: "hob_space", vars: { mm: gap } } : { level: "warn", key: "hob_tight", vars: { mm: Math.max(0, gap) } });
    if (h.r.run.windows.some((o) => o.y0 < SIZES.worktop + 0.75 && overlaps(o.s0, o.s1, h.u.x0, h.u.x1))) out.push({ level: "warn", key: "hob_window" });
    if (h.r.run.kind === "wall") {
      const hood = h.r.wall.some((w) => (w.type === "hood" || w.type === "hood_unit") && overlaps(w.x0, w.x1, h.u.x0, h.u.x1, (h.u.x1 - h.u.x0) * 0.6));
      out.push(hood ? { level: "ok", key: "hood" } : { level: "warn", key: "no_hood" });
      // a wall unit straight over a hob without a hood
      if (!hood && h.r.wall.some((w) => w.type !== "gap" && overlaps(w.x0, w.x1, h.u.x0, h.u.x1, 0.05))) out.push({ level: "warn", key: "wall_over_hob" });
    } else out.push(p.islandHood !== "none" ? { level: "ok", key: "hood_island", vars: { kind: p.islandHood } } : { level: "warn", key: "no_island_hood" });
  }
  // wall units: clear of windows and of tall units
  let clash = 0;
  let overTall = 0;
  for (const r of runs) {
    for (const w of r.wall) {
      if (w.type === "gap") continue;
      if (r.run.windows.some((o) => o.y1 > p.wallY && o.y0 < top && overlaps(o.s0, o.s1, w.x0, w.x1, 0.01))) clash++;
      if (r.base.some((b, i) => isTall(r.base as readonly Unit[], i) && b.type !== "filler" && overlaps(b.x0, b.x1, w.x0, w.x1, 0.01))) overTall++;
    }
  }
  const wallRuns = runs.filter((r) => r.run.kind === "wall" && r.run.windows.length);
  if (clash) out.push({ level: "warn", key: "wall_window", vars: { n: clash } });
  else if (wallRuns.length && p.wallUnits) out.push({ level: "ok", key: "wall_clear" });
  if (overTall) out.push({ level: "warn", key: "wall_tall", vars: { n: overTall } });
  // tall units at the ends of their runs
  for (const r of runs) {
    const units = r.base as readonly Unit[];
    for (const [i, u] of r.base.entries()) {
      if (!isTall(units, i) || u.type === "filler") continue;
      const toStart = r.base.slice(0, i).every((o, k) => isTall(units, k) || o.type === "end_panel" || o.type === "filler");
      const toEnd = r.base.slice(i + 1).every((o, k) => isTall(units, i + 1 + k) || o.type === "end_panel" || o.type === "filler");
      if (!toStart && !toEnd) out.push({ level: "warn", key: "tall_middle", vars: { run: RUN_NAME[r.run.key] } });
    }
  }
  // corners: a corner unit where another run butts against a run
  for (const r of runs) {
    for (const side of ["start", "end"] as const) {
      if ((side === "start" ? r.run.start : r.run.end) !== "own") continue;
      const u = side === "start" ? r.base[0] : r.base[r.base.length - 1];
      out.push(u && (u.type === "corner_blind" || u.type === "corner_l") ? { level: "ok", key: "corner", vars: { run: RUN_NAME[r.run.key] } } : { level: "warn", key: "corner_missing", vars: { run: RUN_NAME[r.run.key] } });
    }
  }
  // the rows fill their runs
  for (const r of runs) {
    const rows = plan.rows[r.run.key];
    if (rows?.over) out.push({ level: "warn", key: "too_long", vars: { run: RUN_NAME[r.run.key], mm: rows.over } });
    const big = r.base.filter((u) => u.type === "filler" && u.w > 150);
    for (const u of big) out.push({ level: "info", key: "big_filler", vars: { run: RUN_NAME[r.run.key], mm: u.w } });
  }
  // the work triangle: sink, hob and fridge, each side 1.2 to 2.7 m, together at most 7.9 m
  const fridge = runs.flatMap((r) => r.base.filter((u) => u.type === "tall_fridge" || u.type === "fridge_under").map((u) => ({ r, u })))[0];
  if (sinks.length && hobs.length && fridge) {
    const at = (x: { r: RunUnits; u: Placed }) => runPoint(x.r.run, (x.u.x0 + x.u.x1) / 2, x.r.run.back + 0.6);
    const pts = [at(sinks[0]), at(hobs[0]), at(fridge)];
    const sides = pts.map((q, i) => Math.hypot(q[0] - pts[(i + 1) % 3][0], q[1] - pts[(i + 1) % 3][1]));
    const total = Math.round(sides.reduce((s, v) => s + v, 0) * 10) / 10;
    const ok = total <= 7.9 && sides.every((v) => v >= 1.0);
    out.push({ level: ok ? "ok" : "info", key: ok ? "triangle" : "triangle_off", vars: { m: total.toFixed(1) } });
  }
  // the island's walkway and room for its stools
  if (plan.islandRoom !== undefined) {
    const mm = Math.round(plan.islandRoom * 1000);
    out.push(mm >= 900 ? { level: "ok", key: "island_room", vars: { mm } } : { level: "warn", key: "island_tight", vars: { mm: Math.max(0, mm) } });
  }
  return out;
}

export function kitchenSummary(plan: KitchenPlan, p: KitchenParams): KitHint[] {
  void p;
  const runs = placedRuns(plan);
  const units = runs.reduce((n, r) => n + r.base.filter((u) => u.type !== "filler" && u.type !== "end_panel").length + r.wall.filter((u) => u.type !== "gap").length, 0);
  const length = runs.reduce((s, r) => s + (r.run.base1 - r.run.base0), 0);
  return [
    { level: "info", key: "runs", vars: { n: runs.length, m: length.toFixed(1) } },
    { level: "info", key: "units", vars: { n: units } },
    ...(plan.room.name ? [{ level: "info" as const, key: "room", vars: { room: plan.room.name } }] : []),
  ];
}
