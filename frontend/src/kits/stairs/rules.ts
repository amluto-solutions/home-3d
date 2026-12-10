// The stair kit's checks (#596): Approved Document K (England) for a private stair, as hints, never a block. Each hint
// is a text `kit_stairs_rule_<key>` with the measured value. Pure maths.

import type { KitHint } from "../kit.ts";
import type { StairLayout, StairShape } from "./layout.ts";

export interface RuleInput {
  shape: StairShape;
  going: number;
  nosing: number;
  headroom: number;
  rail: number;
  railing: "none" | "left" | "right" | "both";
  openRisers: boolean;
  thickness: number;
  landing: number;
  width: number;
  /** The clear gap between spindles (null: no spindles, a glass or solid panel). */
  spindleGap: number | null;
}

const mm = (m: number): number => Math.round(m * 1000);
const deg = (r: number): number => Math.round(((r * 180) / Math.PI) * 10) / 10;

/** The pitch of a straight flight: rise over going. */
export function pitch(riser: number, going: number): number {
  return Math.atan2(riser, going);
}

/** The hints for a stair. */
export function stairRules(p: RuleInput, layout: StairLayout): KitHint[] {
  const out: KitHint[] = [];
  const R = layout.riser;
  const alternating = p.shape === "alternating";
  const spiral = p.shape === "spiral";
  const ok = (cond: boolean) => (cond ? "ok" : "warn") as KitHint["level"];
  // rise of each step: at most 220 mm (and at least 150 mm is comfortable)
  out.push({ level: ok(R <= 0.2205), key: "rise", vars: { v: mm(R) } });
  if (R < 0.15) out.push({ level: "info", key: "rise_low", vars: { v: mm(R) } });
  if (spiral) {
    const s = layout.spiral!;
    const at = (r: number) => Math.abs(s.step) * r;
    const walkR = Math.max(s.column + 0.12, s.outer - 0.27);
    // BS 5395-2 (private stair): going on the walking line at least 145 mm; headroom one full turn up
    out.push({ level: ok(at(walkR) >= 0.145), key: "spiral_going", vars: { v: mm(at(walkR)) } });
    const perTurn = (2 * Math.PI) / Math.abs(s.step);
    const clear = perTurn * R - p.thickness;
    out.push({ level: ok(clear >= Math.min(2, p.headroom) - 1e-3), key: "spiral_headroom", vars: { v: mm(clear) } });
    out.push({ level: ok(s.outer * 2 >= 1.3), key: "spiral_size", vars: { v: mm(s.outer * 2) } });
  } else {
    const G = p.going;
    out.push({ level: ok(G >= 0.2195 && G <= 0.3005), key: alternating ? "going_alt" : "going", vars: { v: mm(G) } });
    if (!alternating) {
      const twoRG = 2 * R + G;
      out.push({ level: ok(twoRG >= 0.5495 && twoRG <= 0.7005), key: "two_r_g", vars: { v: mm(twoRG) } });
      out.push({ level: ok(pitch(R, G) <= (42 * Math.PI) / 180 + 1e-6), key: "pitch", vars: { v: deg(pitch(R, G)) } });
    } else {
      // alternating treads: only for a loft room, with a handrail on both sides
      out.push({ level: "info", key: "alt_loft", vars: { v: deg(pitch(R, G / 2)) } });
      out.push({ level: ok(p.railing === "both"), key: "alt_rails" });
    }
  }
  // headroom over the pitch line: 2.0 m, or 1.9 m in the middle of a loft conversion's stair
  out.push({ level: p.headroom >= 1.9995 ? "ok" : p.headroom >= 1.8995 ? "info" : "warn", key: p.headroom >= 1.9995 ? "headroom" : "headroom_loft", vars: { v: mm(p.headroom) } });
  // handrail 900 to 1000 mm above the pitch line, on one side at least (both when wider than 1 m)
  if (p.railing === "none") out.push({ level: "warn", key: "no_rail" });
  else {
    out.push({ level: ok(p.rail >= 0.8995 && p.rail <= 1.0005), key: "rail", vars: { v: mm(p.rail) } });
    if (p.width > 1.0 && p.railing !== "both" && !spiral) out.push({ level: "warn", key: "rail_both", vars: { v: mm(p.width) } });
  }
  // nothing a 100 mm sphere passes through: balusters, open risers
  if (p.spindleGap !== null && p.railing !== "none") out.push({ level: ok(p.spindleGap <= 0.1), key: "gap", vars: { v: mm(p.spindleGap) } });
  if (p.openRisers) {
    const gap = R - p.thickness;
    out.push({ level: ok(gap <= 0.1), key: "open_risers", vars: { v: mm(gap) } });
    out.push({ level: ok(p.nosing >= 0.016), key: "overlap", vars: { v: mm(p.nosing) } });
  }
  // landings at least as deep as the stair is wide
  if (p.shape === "landing" || (p.shape === "u" && layout.turns.some((t) => t.kind === "half"))) {
    const depth = p.landing > 0 ? p.landing : p.width;
    out.push({ level: ok(depth >= p.width - 1e-3), key: "landing", vars: { v: mm(depth) } });
  }
  // winders: the going on the walking line (the middle of a stair under 1 m wide) like the straight treads, and at
  // least 50 mm at the narrow end (here: at the newel post)
  if (layout.steps.some((s) => s.kind === "winder") && !spiral) {
    const walk = (p.width / 2) * (Math.PI / 6);
    out.push({ level: ok(walk >= 0.2195), key: "winder_going", vars: { v: mm(walk) } });
    out.push({ level: "info", key: "winder_narrow" });
  }
  return out;
}
