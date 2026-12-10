// The wardrobe's rules (#602): what a fitter checks, as hints (never a block). Room in front for hinged doors to swing,
// door leaves no wider than 600 mm, 550 mm of depth for hangers, about 600 mm overall for sliding doors on their track,
// shelves that do not sag, hanging space for long and double hanging, a unit clear of windows and doors, and how it sits
// in an alcove. Pure logic, no DOM.

import type { KitHint } from "../kit.ts";
import { reach } from "../kitchen/room.ts";
import { runPoint } from "../kitchen/layout.ts";
import { SIZES } from "./bays.ts";
import type { WardrobeParams } from "./params.ts";
import { bayDoor, doorGroups, effectiveDoors, placeBays, topAt, type WardrobePlan } from "./plan.ts";

const mm = (m: number) => Math.round(m * 1000);

export function wardrobeRules(plan: WardrobePlan, p: WardrobeParams): KitHint[] {
  const out: KitHint[] = [];
  if (plan.room.assumed) out.push({ level: "info", key: "room_assumed" });
  for (const k of plan.problems) out.push({ level: "warn", key: k });
  if (plan.tooWide) out.push({ level: "warn", key: "too_wide", vars: { mm: plan.tooWide } });
  const main = plan.runs.find((r) => r.key === "m");
  if (!main) return out;
  if (p.doors === "sliding" && p.slope !== "none") out.push({ level: "info", key: "slope_sliding" });
  let leafMax = 0;
  let span = 0;
  let hangShallow = false;
  let hangLow = false;
  for (const run of plan.runs) {
    const rows = plan.rows[run.key];
    if (!rows) continue;
    const doors = effectiveDoors(p, run);
    for (const b of placeBays(rows.bays, run.x0)) {
      if (b.type === "filler") continue;
      const w = b.x1 - b.x0;
      const door = doors === "hinged" && bayDoor({ p, doors }, b) !== "none";
      if (door && b.type !== "tv") leafMax = Math.max(leafMax, w / (b.leaves ?? (w <= SIZES.maxLeaf + 0.001 ? 1 : 2)));
      if (b.type === "shelves" || b.type === "cupboard" || b.type === "drawers" || b.type === "shoes") span = Math.max(span, w - SIZES.board);
      const inside = Math.min(topAt(plan, p, run, b.x0), topAt(plan, p, run, b.x1)) - p.plinth - 2 * SIZES.board;
      if (b.type === "hang" || b.type === "hang2") {
        if (run.depth < SIZES.hangDepth - 0.001) hangShallow = true;
        if (inside < (b.type === "hang2" ? 1.6 : 1.0)) hangLow = true;
      }
    }
    if (rows.over) out.push({ level: "warn", key: "too_long", vars: { mm: rows.over } });
    for (const b of rows.bays) if (b.type === "filler" && b.w > 150) out.push({ level: "info", key: "big_filler", vars: { mm: b.w } });
    const groups = doorGroups(run, rows.bays, p);
    const lights = p.lights !== "none" ? 1 : 0;
    if (p.contacts && groups > 8 - lights) out.push({ level: "info", key: "doors_shared", vars: { n: groups, slots: 8 - lights } });
  }
  // hinged doors: no wider than 600 mm a leaf, and room in front of the unit to swing open
  if (leafMax > 0) {
    out.push(leafMax <= SIZES.maxLeaf + 0.001 ? { level: "ok", key: "leaf", vars: { mm: mm(leafMax) } } : { level: "warn", key: "leaf_wide", vars: { mm: mm(leafMax) } });
    const mid = runPoint(main, main.length / 2, main.front + 0.01);
    const free = reach(plan.room, mid, main.n);
    if (Number.isFinite(free)) {
      const need = leafMax + 0.1;
      out.push(free >= need ? { level: "ok", key: "swing", vars: { mm: mm(free) } } : { level: "warn", key: "swing_tight", vars: { mm: mm(Math.max(0, free)), need: mm(need) } });
    }
  }
  // sliding doors run on a track in front of the carcass: about 600 mm overall
  if (effectiveDoors(p, main) === "sliding") out.push(main.front >= 0.6 - 0.001 ? { level: "ok", key: "slide_depth", vars: { mm: mm(main.front) } } : { level: "warn", key: "slide_shallow", vars: { mm: mm(main.front) } });
  if (hangShallow) out.push({ level: "warn", key: "hang_depth", vars: { mm: mm(main.depth) } });
  if (hangLow) out.push({ level: "warn", key: "hang_low" });
  if (span > SIZES.maxShelfSpan + 0.001) out.push({ level: "warn", key: "shelf_span", vars: { mm: mm(span) } });
  // an alcove unit flush with the chimney breast, or standing proud of it
  if (plan.alcove !== undefined) {
    const proud = mm(main.front - plan.alcove);
    out.push(proud > 10 ? { level: "info", key: "alcove_proud", vars: { mm: proud } } : { level: "ok", key: "alcove_flush" });
  }
  if (plan.toCeiling && p.slope === "none") out.push({ level: "ok", key: "ceiling" });
  return out;
}

export function wardrobeSummary(plan: WardrobePlan, p: WardrobeParams): KitHint[] {
  const bays = plan.runs.reduce((n, r) => n + (plan.rows[r.key]?.bays.filter((b) => b.type !== "filler").length ?? 0), 0);
  const length = plan.runs.reduce((s, r) => s + r.length, 0);
  const sliding = plan.runs.length > 0 && effectiveDoors(p, plan.runs[0]) === "sliding";
  // hinged: every leaf and flap; sliding: the panels
  const doors = plan.runs.reduce((n, r) => {
    const bays = plan.rows[r.key]?.bays ?? [];
    if (sliding) return n + doorGroups(r, bays, p);
    const d = effectiveDoors(p, r);
    return n + bays.reduce((k, b) => k + (d !== "hinged" || bayDoor({ p, doors: d }, b) === "none" ? 0 : b.type === "tv" ? 1 : (b.leaves ?? (b.w <= 600 ? 1 : 2))), 0);
  }, 0);
  return [
    { level: "info", key: "size", vars: { m: length.toFixed(2), h: mm(plan.height) } },
    { level: "info", key: "bays", vars: { n: bays } },
    ...(doors ? [{ level: "info" as const, key: sliding ? "panels" : "doors", vars: { n: doors } }] : []),
    ...(plan.room.name ? [{ level: "info" as const, key: "room", vars: { room: plan.room.name } }] : []),
  ];
}
