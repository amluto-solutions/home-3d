// The stair kit's parts (#596): the layout (layout.ts) made into treads with nosings, risers, strings, landings, newel
// posts, handrails along the pitch line, balusters no more than 100 mm apart, LED step lights, the plan symbol (treads,
// walking line, up arrow) and the opening cut into the floor above. Pure logic: the recipe builder does the fractions.

import type { KitBuild, KitContext } from "../kit.ts";
import { arc, RecipeBuilder, type P2, type PartLook } from "../recipe.ts";
import { stairLayout, type Flight, type Step, type StairLayout } from "./layout.ts";
import type { StairParams } from "./params.ts";
import { stairRules } from "./rules.ts";
import { STAIRLIFT_DOMAINS, STAIRLIFT_SLOT, stairliftParts } from "./lift.ts";

export { STAIRLIFT_SLOT };

// colour roles: the item's own colour for each (item.colors) is the one picked in the kit
const TREAD: PartLook = { color: "wood" };
const RISER: PartLook = { color: "white" };
const STRING: PartLook = { color: "paint" };
const RAIL: PartLook = { color: "dark" };
const INFILL: PartLook = { color: "metal" };
const GLASS: PartLook = { color: "glass" };
const LED: PartLook = { color: "accent", glow: true };

const RISER_BOARD = 0.018;
const NEWEL = 0.09;
const RAIL_W = 0.055;
const RAIL_T = 0.045;

const add = (a: P2, b: P2, k = 1): P2 => [a[0] + b[0] * k, a[1] + b[1] * k];
const sub = (a: P2, b: P2): P2 => [a[0] - b[0], a[1] - b[1]];
const len = (a: P2): number => Math.hypot(a[0], a[1]);
const unit = (a: P2): P2 => {
  const l = len(a) || 1;
  return [a[0] / l, a[1] / l];
};

/** The string's thickness and depth (square to its slope) for a material. */
function stringSize(p: StairParams): { t: number; depth: number } {
  return p.material === "steel" ? { t: 0.012, depth: 0.2 } : { t: 0.032, depth: 0.25 };
}

/** Whether a side of the climber has a balustrade. */
const railed = (p: StairParams, side: "left" | "right"): boolean => p.railing === "both" || p.railing === side;

/** The clear gap between spindles the kit uses, or null for panels (rules.ts checks it). */
export function spindleLayout(p: Pick<StairParams, "infill" | "going">): { n: number; size: number; gap: number } | null {
  if (p.infill === "glass" || p.infill === "panel") return null;
  const size = p.infill === "bars" ? 0.02 : 0.035;
  // as few per tread as keep the gap at or under 100 mm
  const n = Math.max(1, Math.ceil((p.going - 1e-9) / (0.1 + size)));
  return { n, size, gap: p.going / n - size };
}

/** The height the opening starts from: a step whose top is within the headroom of the ceiling above needs it. */
export function openingFrom(p: Pick<StairParams, "headroom" | "rise">, ctx: KitContext): number {
  const ceiling = Math.min(p.rise, ctx.ceiling && ctx.ceiling > 0.5 ? ctx.ceiling : p.rise - 0.25);
  return ceiling - p.headroom;
}

/** Axis-aligned bounds of a ring when it is an axis-aligned rectangle (4 corners), else null. */
function rectOf(ring: readonly P2[]): [number, number, number, number] | null {
  if (ring.length !== 4) return null;
  const xs = ring.map((q) => q[0]);
  const zs = ring.map((q) => q[1]);
  const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
  const onEdge = ring.every((q) => (Math.abs(q[0] - x0) < 1e-6 || Math.abs(q[0] - x1) < 1e-6) && (Math.abs(q[1] - z0) < 1e-6 || Math.abs(q[1] - z1) < 1e-6));
  return onEdge ? [x0, x1, z0, z1] : null;
}

/** A slab of a step's outline: a box when it is a rectangle, else a plate. */
function slab(b: RecipeBuilder, ring: readonly P2[], y0: number, y1: number, look: PartLook): void {
  const r = rectOf(ring);
  if (r) b.box(r[0], r[1], y0, y1, r[2], r[3], look);
  else b.plate(ring, y0, y1, look);
}

/** A band along an edge a→b, `depth` deep towards `into` (a unit vector), from y0 to y1 (a riser, an LED strip). */
function band(b: RecipeBuilder, a: P2, c: P2, into: P2, depth: number, y0: number, y1: number, look: PartLook, inset = 0): void {
  const dir = unit(sub(c, a));
  const a2 = add(a, dir, inset);
  const c2 = add(c, dir, -inset);
  slab(b, [a2, c2, add(c2, into, depth), add(a2, into, depth)], y0, y1, look);
}

/** The unit vector from a step's front edge into the step. */
function intoStep(s: Step): P2 {
  const [a, c] = s.front;
  const d = unit(sub(c, a));
  // the climber's left to right: the step lies ahead, to the left of a→c turned a quarter
  const n: P2 = [d[1], -d[0]];
  const centre = s.ring.reduce<P2>((m, q) => [m[0] + q[0] / s.ring.length, m[1] + q[1] / s.ring.length], [0, 0]);
  const mid: P2 = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2];
  return (centre[0] - mid[0]) * n[0] + (centre[1] - mid[1]) * n[1] >= 0 ? n : [-n[0], -n[1]];
}

/** A point of a flight: `u` along it from its first riser, `across` from its left edge. */
const flightAt = (f: Flight, u: number, across: number): P2 => add(add(f.start, f.dir, u), f.right, across);

/** The height of the pitch line (through the nosings) over a flight at `u`. */
const pitchAt = (f: Flight, u: number): number => f.base + f.rise + (u * f.rise) / f.going;

/** The stair's recipe. */
export function buildStairs(p: StairParams, ctx: KitContext): KitBuild & { layout: StairLayout } {
  const layout = stairLayout(p);
  const b = new RecipeBuilder();
  const R = layout.riser;
  const t = Math.min(p.thickness, R - 0.01);
  if (p.shape === "spiral") spiralParts(b, p, layout, t);
  else straightParts(b, p, layout, t, ctx);
  const lift = stairliftParts(b, p, layout);
  planSymbol(b, layout);
  stairOpening(b, p, layout, ctx);
  const spindles = spindleLayout(p);
  const hints = stairRules(
    { shape: p.shape, going: p.going, nosing: p.nosing, headroom: p.headroom, rail: p.railHeight, railing: p.railing, openRisers: p.openRisers || ["spiral", "alternating", "floating"].includes(p.shape), thickness: t, landing: p.landing, width: p.width, spindleGap: spindles?.gap ?? null },
    layout,
  );
  const built = b.finish();
  const colors: Record<string, string> = { wood: p.treadColour, white: p.riserColour, paint: p.stringColour, dark: p.railColour, metal: p.infillColour };
  return {
    ...built,
    layout,
    item: {
      hole: true,
      colors,
      role_names: { wood: "top", white: "panels", paint: "frame", dark: "handles", metal: "details" },
      ...(p.led ? { light: "strip" as const, electric: true } : {}),
      ...(lift ? { slots: [{ id: STAIRLIFT_SLOT, name: { en: "Stairlift position" }, domains: [...STAIRLIFT_DOMAINS] }] } : {}),
    },
    summary: [
      { level: "info", key: "risers", vars: { n: layout.risers, r: Math.round(R * 1000) } },
      { level: "info", key: "going", vars: { g: Math.round((p.shape === "spiral" ? Math.abs(layout.spiral!.step) * Math.max(layout.spiral!.column + 0.12, layout.spiral!.outer - 0.27) : p.going) * 1000) } },
      { level: "info", key: "size", vars: { w: Math.round(built.size[0] * 100) / 100, d: Math.round(built.size[1] * 100) / 100 } },
    ],
    hints,
  };
}

function straightParts(b: RecipeBuilder, p: StairParams, L: StairLayout, t: number, ctx: KitContext): void {
  const H = p.rise;
  const R = L.riser;
  const W = p.width;
  const floating = p.shape === "floating";
  const alternating = p.shape === "alternating";
  const concrete = p.material === "concrete" && !floating && !alternating;
  const open = p.openRisers || floating || alternating;
  const { t: ts, depth } = stringSize(p);
  const strings = !floating && !alternating && !concrete && p.stringer !== "none";
  // treads and landings
  for (const s of L.steps) {
    slab(b, s.ring, s.top - t, s.top, TREAD);
    if (s.kind === "landing") slab(b, s.ring, s.top - Math.max(0.2, t + 0.12), s.top - t, STRING);
    // risers behind the nosings
    if (!open) band(b, s.front[0], s.front[1], intoStep(s), RISER_BOARD, s.top - R, s.top - t, RISER, 0);
    if (p.led && s.kind !== "landing") {
      // a strip of light under the nosing
      const into = intoStep(s);
      band(b, add(s.front[0], into, -p.nosing + 0.004), add(s.front[1], into, -p.nosing + 0.004), into, 0.014, s.top - t - 0.01, s.top - t, LED, 0.03);
    }
  }
  // the top: the last riser up to the floor above and a nosing on its edge
  const into: P2 = L.arrive.dir;
  if (!open) band(b, L.arrive.a, L.arrive.b, into, RISER_BOARD, H - R, H - t, RISER);
  band(b, add(L.arrive.a, into, -p.nosing), add(L.arrive.b, into, -p.nosing), into, p.nosing + 0.09, H - t, H, TREAD);
  // concrete: one solid flight, cut to the steps underneath its treads
  for (const f of L.flights) {
    if (f.count <= 0) continue;
    const level = f.last ? H : f.base + (f.count + 1) * R;
    if (concrete) {
      const o = cutString(f, t, 0.16, level);
      b.side(f.start, f.dir, o.top, o.bottom, 0, W, STRING);
    } else if (strings) {
      const o = p.stringer === "cut" ? cutString(f, t, 0.12, level) : closedString(f, p.nosing, depth, level);
      b.side(f.start, f.dir, o.top, o.bottom, -ts, ts, STRING);
      b.side(f.start, f.dir, o.top, o.bottom, W, ts, STRING);
    } else if (alternating) {
      // one steel spine down the middle under the paddles
      const o = closedString(f, -0.02, 0.16, level, -0.05);
      b.side(f.start, f.dir, o.top, o.bottom, W / 2 - 0.04, 0.08, STRING);
    } else if (floating) {
      // the treads hang on the wall: a slim wall plate on the wall side
      const wall = p.railing === "left" ? "right" : "left";
      const o = closedString(f, p.nosing, 0.05, level, -0.03 - t);
      b.side(f.start, f.dir, o.top, o.bottom, wall === "left" ? -0.012 : W, 0.012, STRING);
    }
  }
  // turns: the landing frame and the wall strings round winders, and the newel posts at their inner corners
  for (const turn of L.turns) {
    if (strings && turn.outer.length >= 2) {
      for (let i = 1; i < turn.outer.length; i++) {
        const [a, ya] = turn.outer[i - 1];
        const [c, yc] = turn.outer[i];
        const run = len(sub(c, a));
        if (run < 0.05) continue;
        const dir = unit(sub(c, a));
        // outside the treads: to the left of the outer path for a right turn, to its right for a left one
        const off = turn.side === "right" ? -ts : 0;
        b.side(a, dir, [[0, ya + 0.06], [run, yc + 0.06]], [[0, Math.max(0, ya - depth)], [run, Math.max(0, yc - depth)]], off, ts, STRING);
      }
    }
    const posts = turn.kind === "mid" ? [] : turn.newels;
    for (const at of posts) {
      const inner = railed(p, turn.side);
      b.post(at, NEWEL, NEWEL, 0, turn.top + (inner ? p.railHeight + 0.1 : -t), STRING);
    }
  }
  // balustrades and handrails
  for (const f of L.flights) {
    if (f.count <= 0) continue;
    for (const side of ["left", "right"] as const) {
      if (railed(p, side)) balustrade(b, p, f, side, ts, t, H);
      else if (p.wallRail) wallRail(b, p, f, side);
    }
  }
  // round the turns: along the outer side of a landing or winders, and both sides of a mid landing (#611: only a
  // string ran there, so a stair railed on both sides stood open at its turn)
  for (const turn of L.turns) {
    if (turn.kind === "mid") {
      const [a, bb, c, d] = turn.ring;
      if (railed(p, "left")) railAlong(b, p, [[a, turn.top], [d, turn.top]], -ts / 2, false);
      if (railed(p, "right")) railAlong(b, p, [[bb, turn.top], [c, turn.top]], ts / 2, false);
    } else if (railed(p, turn.side === "right" ? "left" : "right")) railAlong(b, p, turn.outer, turn.side === "right" ? -ts / 2 : ts / 2, strings);
  }
  if (p.landingRail) landingBalustrade(b, p, L, ctx);
}

/**
 * A closed string's side outline (along the flight, height): a board whose top runs `above` the nosings' line,
 * `depth` deep square to the slope, from the floor (or landing) the flight starts on to the level it ends at.
 */
function closedString(f: Flight, nosing: number, depth: number, top: number, above = 0.06): Band {
  const slope = f.rise / f.going;
  const dv = depth * Math.hypot(1, slope);
  const us = -nosing - 0.02;
  const ue = f.count * f.going;
  const up = (u: number) => Math.min(top, pitchAt(f, u) + above);
  const down = (u: number) => pitchAt(f, u) + above - dv;
  const topPath: [number, number][] = [[us, up(us)]];
  // where the top reaches the level it ends at
  const uTop = ((top - above - f.base - f.rise) * f.going) / f.rise;
  if (uTop > us && uTop < ue) topPath.push([uTop, top]);
  topPath.push([ue, up(ue)]);
  const bottom: [number, number][] = [[ue, Math.max(f.base, down(ue))]];
  const uFloor = ((f.base - (f.base + f.rise + above - dv)) * f.going) / f.rise;
  if (uFloor > us && uFloor < ue) bottom.push([uFloor, f.base]);
  bottom.push([us, Math.max(f.base, down(us))]);
  if (bottom[bottom.length - 1][1] > f.base + 1e-6) bottom.push([us, f.base]);
  return { top: topPath, bottom: bottom.reverse() };
}

/** A side outline as a top and a bottom path along the run (recipe.ts side). */
interface Band {
  top: [number, number][];
  bottom: [number, number][];
}

/** A cut string's outline: its top steps under each tread and riser, its underside `waist` below the inner corners. */
function cutString(f: Flight, t: number, waist: number, top: number): Band {
  const slope = f.rise / f.going;
  const dv = waist * Math.hypot(1, slope);
  const G = f.going;
  const R = f.rise;
  const topPath: [number, number][] = [[0, f.base]];
  for (let j = 0; j < f.count; j++) {
    const y = f.base + (j + 1) * R - t;
    topPath.push([j * G, y], [(j + 1) * G, y]);
  }
  const end = f.count * G;
  const yEnd = Math.min(top, f.base + (f.count + 1) * R) - t;
  topPath.push([end, yEnd]);
  // the underside: parallel to the inner corners' line, down to the floor
  const under = (u: number) => f.base + R - t + (u * R) / G - dv - R;
  const bottom: [number, number][] = [[end, Math.max(f.base, under(end))]];
  const uFloor = ((dv + t) * G) / R;
  if (uFloor > 0 && uFloor < end) bottom.push([uFloor, f.base]);
  bottom.push([0, f.base]);
  return { top: topPath, bottom: bottom.reverse() };
}

/** A balustrade along one side of a flight: newel posts, the handrail along the pitch line and its infill. */
function balustrade(b: RecipeBuilder, p: StairParams, f: Flight, side: "left" | "right", ts: number, t: number, H: number): void {
  const floating = p.shape === "floating";
  const across = side === "left" ? (floating ? 0.03 : -ts / 2) : floating ? p.width - 0.03 : p.width + ts / 2;
  const rail = p.railHeight;
  const u0 = 0;
  const u1 = Math.max(0, (f.count - 1) * f.going);
  const y = (u: number) => pitchAt(f, u) + rail;
  const P3 = (u: number, yy: number): [number, number, number] => {
    const q = flightAt(f, u, across);
    return [q[0], yy, q[1]];
  };
  const newelBottom = f.turnBefore === side;
  const newelTop = f.turnAfter === side;
  // newel posts at the foot and at the top of the flight (a turn on this side has its own at the corner)
  if (!newelBottom && !floating) b.post(flightAt(f, -p.nosing - 0.02 + NEWEL / 2, across), NEWEL, NEWEL, f.base, y(0) + 0.12, STRING);
  if (!newelTop && !floating) {
    const top = f.base + (f.count + 1) * f.rise;
    b.post(flightAt(f, f.count * f.going - NEWEL / 2, across), NEWEL, NEWEL, Math.max(0, top - 0.5), Math.max(y(u1), top + rail) + 0.06, STRING);
  }
  // the handrail along the pitch line, from newel to newel
  const ra = newelBottom ? u0 - 0.1 : u0 + 0.02;
  const rb = newelTop ? u1 + f.going * 0.9 : u1 + f.going * 0.75;
  if (rb - ra > 0.05) b.bar(P3(ra, y(ra) - RAIL_T / 2), P3(rb, y(rb) - RAIL_T / 2), RAIL_W, RAIL_T, RAIL);
  // a baserail on a closed string carries the spindles; on an open one they stand in the treads
  const sp = spindleLayout(p);
  if (sp) {
    const look = p.infill === "bars" ? INFILL : INFILL;
    for (let j = 0; j < f.count; j++) {
      const tread = f.base + (j + 1) * f.rise;
      for (let k = 0; k < sp.n; k++) {
        const u = j * f.going + ((k + 0.5) * f.going) / sp.n;
        const top = y(u) - RAIL_T;
        if (p.infill === "bars") b.cyl(flightAt(f, u, across), sp.size / 2, tread, top, look);
        else b.post(flightAt(f, u, across), sp.size, sp.size, tread, top, look);
      }
    }
  } else {
    // a glass or a solid panel along the flight, between the nosing line and the handrail
    const thick = p.infill === "glass" ? 0.012 : 0.025;
    const a = ra + 0.04;
    const c = rb - 0.04;
    const low = (u: number) => pitchAt(f, u) + 0.05;
    const high = (u: number) => y(u) - RAIL_T - 0.03;
    if (c > a) b.side(f.start, f.dir, [[a, high(a)], [c, high(c)]], [[a, low(a)], [c, low(c)]], across - thick / 2, thick, p.infill === "glass" ? GLASS : INFILL);
  }
  void t;
  void H;
}

/**
 * A balustrade along a path round a turn (points with the step top there): the handrail `railHeight` over it, spindles
 * or a panel under it, a post at each corner. `centre`: its offset to the right of the path; `onString`: it stands on the
 * outer string (60 mm over the steps).
 */
function railAlong(b: RecipeBuilder, p: StairParams, path: [P2, number][], centre: number, onString: boolean): void {
  const rail = p.railHeight;
  const sp = spindleLayout(p);
  const right = (dir: P2): P2 => [-dir[1], dir[0]];
  for (let i = 1; i < path.length; i++) {
    const [a, ya] = path[i - 1];
    const [c, yc] = path[i];
    const run = len(sub(c, a));
    if (run < 0.05) continue;
    const dir = unit(sub(c, a));
    const p0 = add(a, right(dir), centre);
    const p1 = add(c, right(dir), centre);
    b.bar([p0[0], ya + rail - RAIL_T / 2, p0[1]], [p1[0], yc + rail - RAIL_T / 2, p1[1]], RAIL_W, RAIL_T, RAIL);
    const foot = (k: number) => ya + (yc - ya) * k + (onString ? 0.06 : 0);
    const head = (k: number) => ya + (yc - ya) * k + rail - RAIL_T;
    if (sp) {
      const n = Math.max(1, Math.ceil(run / (0.1 + sp.size)));
      for (let j = 0; j < n; j++) {
        const k = (j + 0.5) / n;
        const q = add(p0, dir, k * run);
        if (p.infill === "bars") b.cyl(q, sp.size / 2, foot(k), head(k), INFILL);
        else b.post(q, sp.size, sp.size, foot(k), head(k), INFILL);
      }
    } else if (run > 0.1) {
      const thick = p.infill === "glass" ? 0.012 : 0.025;
      const k0 = 0.04 / run;
      const k1 = 1 - k0;
      b.side(a, dir, [[0.04, head(k0) - 0.03], [run - 0.04, head(k1) - 0.03]], [[0.04, foot(k0) + 0.05], [run - 0.04, foot(k1) + 0.05]], centre - thick / 2, thick, p.infill === "glass" ? GLASS : INFILL);
    }
    // a post at the corner to the next side
    if (i < path.length - 1) {
      const next = unit(sub(path[i + 1][0], c));
      b.post(add(p1, right(next), centre), NEWEL, NEWEL, Math.max(0, yc - 0.3), yc + rail + 0.06, STRING);
    }
  }
}

/** A handrail on the wall: on brackets 60 mm off it, 900 mm over the pitch line. */
function wallRail(b: RecipeBuilder, p: StairParams, f: Flight, side: "left" | "right"): void {
  if (f.count < 2) return;
  const across = side === "left" ? 0.035 : p.width - 0.035;
  const wall = side === "left" ? -0.01 : p.width + 0.01;
  const y = (u: number) => pitchAt(f, u) + p.railHeight;
  const ua = 0;
  const ub = (f.count - 1) * f.going;
  const P3 = (u: number, across2: number, yy: number): [number, number, number] => {
    const q = flightAt(f, u, across2);
    return [q[0], yy, q[1]];
  };
  b.bar(P3(ua, across, y(ua) - 0.02), P3(ub, across, y(ub) - 0.02), 0.042, 0.042, RAIL);
  // brackets about every metre
  const n = Math.max(2, Math.ceil((ub - ua) / 1.0) + 1);
  for (let i = 0; i < n; i++) {
    const u = ua + ((ub - ua) * i) / (n - 1);
    const q = flightAt(f, u, (across + wall) / 2);
    const dirAcross = Math.abs(f.right[0]) > 0.5;
    const w = dirAcross ? Math.abs(across - wall) : 0.014;
    const d = dirAcross ? 0.014 : Math.abs(across - wall);
    b.post(q, w, d, y(u) - 0.075, y(u) - 0.04, RAIL);
  }
}

/** A balustrade round the opening on the floor above, along the last flight's railed sides and across its head. */
function landingBalustrade(b: RecipeBuilder, p: StairParams, L: StairLayout, ctx: KitContext): void {
  const f = L.flights.find((x) => x.last);
  if (!f || f.count <= 0) return;
  const H = p.rise;
  const from = openingFrom(p, ctx);
  // the first tread of the flight inside the opening
  let j0 = 0;
  while (j0 < f.count && f.base + (j0 + 1) * f.rise + p.headroom <= from + p.headroom) j0++;
  const ua = j0 * f.going - p.nosing - 0.05;
  const ub = f.count * f.going;
  const edgeL = -0.08;
  const edgeR = p.width + 0.08;
  const top = H + p.railHeight;
  const runs: [P2, P2][] = [];
  if (railed(p, "left") || p.railing === "none") runs.push([flightAt(f, ub, edgeL), flightAt(f, ua, edgeL)]);
  runs.push([flightAt(f, ua, edgeL), flightAt(f, ua, edgeR)]);
  if (railed(p, "right") || p.railing === "none") runs.push([flightAt(f, ua, edgeR), flightAt(f, ub, edgeR)]);
  const sp = spindleLayout({ infill: p.infill, going: 0.12 });
  for (const [a, c] of runs) {
    const run = len(sub(c, a));
    if (run < 0.1) continue;
    b.post(a, NEWEL, NEWEL, H, top + 0.08, STRING);
    b.post(c, NEWEL, NEWEL, H, top + 0.08, STRING);
    b.bar([a[0], top - RAIL_T / 2, a[1]], [c[0], top - RAIL_T / 2, c[1]], RAIL_W, RAIL_T, RAIL);
    const dir = unit(sub(c, a));
    if (sp) {
      const n = Math.max(1, Math.ceil(run / (0.1 + sp.size)));
      for (let k = 1; k < n; k++) {
        const q = add(a, dir, (run * k) / n);
        if (p.infill === "bars") b.cyl(q, sp.size / 2, H, top - RAIL_T, INFILL);
        else b.post(q, sp.size, sp.size, H, top - RAIL_T, INFILL);
      }
    } else {
      const thick = p.infill === "glass" ? 0.012 : 0.025;
      b.side(a, dir, [[0.06, top - RAIL_T - 0.03], [run - 0.06, top - RAIL_T - 0.03]], [[0.06, H + 0.05], [run - 0.06, H + 0.05]], -thick / 2, thick, p.infill === "glass" ? GLASS : INFILL);
    }
  }
}

/** A spiral: column, tapered treads, balusters and a helical handrail on the outside, a platform at the top. */
function spiralParts(b: RecipeBuilder, p: StairParams, L: StairLayout, t: number): void {
  const s = L.spiral!;
  const H = p.rise;
  const R = L.riser;
  const c = s.centre;
  const at = (a: number, r: number): P2 => [c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)];
  b.cyl(c, 0.057, 0, H + (p.railing !== "none" ? p.railHeight : 0) + 0.05, STRING);
  const railR = s.outer - 0.03;
  const sp = spindleLayout({ infill: p.infill === "glass" || p.infill === "panel" ? "bars" : p.infill, going: Math.abs(s.step) * railR });
  L.steps.forEach((st, i) => {
    b.plate(st.ring, st.top - t, st.top, TREAD);
    // a collar round the column under each tread
    b.cyl(c, 0.075, st.top - t - 0.06, st.top - t, STRING);
    if (p.led) {
      const a0 = s.start + i * s.step;
      const d: P2 = [-Math.sin(a0) * Math.sign(s.step), Math.cos(a0) * Math.sign(s.step)];
      band(b, at(a0, 0.12), at(a0, s.outer - 0.04), d, 0.014, st.top - t - 0.01, st.top - t, LED);
    }
    if (p.railing === "none" || !sp) return;
    const a0 = s.start + i * s.step;
    for (let k = 0; k < sp.n; k++) {
      const a = a0 + ((k + 0.5) * s.step) / sp.n;
      const yRail = st.top + ((k + 0.5) / sp.n) * R + p.railHeight - RAIL_T;
      b.cyl(at(a, railR), sp.size / 2, st.top, yRail, INFILL);
    }
    // the handrail: a short straight piece per tread
    const a1 = a0 + s.step;
    const p0 = at(a0, railR);
    const p1 = at(a1, railR);
    b.bar([p0[0], st.top + p.railHeight - RAIL_T / 2, p0[1]], [p1[0], st.top + R + p.railHeight - RAIL_T / 2, p1[1]], RAIL_W, RAIL_T, RAIL);
  });
  // the platform at the top: a quarter round the column, level with the floor above
  const end = s.start + L.steps.length * s.step;
  const quarter = (Math.PI / 2) * Math.sign(s.step);
  b.plate([at(end, 0.06), ...arc(c, s.outer, end, end + quarter, 6), at(end + quarter, 0.06)], H - t, H, TREAD);
}

/** The plan symbol: the treads, the walking line with a dot at its foot and an arrow at its top. */
function planSymbol(b: RecipeBuilder, L: StairLayout): void {
  if (L.spiral) {
    const s = L.spiral;
    b.circle(s.centre, s.outer);
    b.circle(s.centre, s.column + 0.02);
    for (const st of L.steps) b.line(st.front[0], st.front[1]);
  } else {
    for (const st of L.steps) {
      const r = rectOf(st.ring);
      if (r) b.rect([r[0], r[2]], [r[1], r[3]]);
      else st.ring.forEach((q, i) => b.line(q, st.ring[(i + 1) % st.ring.length]));
    }
  }
  const walk = L.walk;
  if (walk.length < 2) return;
  b.path(walk);
  b.circle(walk[0], 0.03);
  const end = walk[walk.length - 1];
  const dir = unit(sub(end, walk[walk.length - 2]));
  const side: P2 = [-dir[1], dir[0]];
  const back = add(end, dir, -0.16);
  b.line(end, add(back, side, 0.08));
  b.line(end, add(back, side, -0.08));
}

/**
 * The opening in the floor above: every step whose top lies within the headroom of the ceiling, the straight treads of
 * a flight joined into one rectangle (with its strings), a turn of winders into one outline, a spiral's whole circle. Each outline is convex, grown 1 cm.
 */
function stairOpening(b: RecipeBuilder, p: StairParams, L: StairLayout, ctx: KitContext): void {
  const from = openingFrom(p, ctx);
  const needs = (s: Step) => s.top > from + 1e-6;
  if (L.spiral) {
    b.opening(arc(L.spiral.centre, L.spiral.outer + 0.05, 0, Math.PI * 2 * (23 / 24), 23));
    return;
  }
  const ts = p.shape === "floating" || p.shape === "alternating" || p.stringer === "none" || p.material === "concrete" ? 0 : stringSize(p).t;
  const used = new Set<number>();
  for (const f of L.flights) {
    const idx: number[] = [];
    for (let j = 0; j < f.count; j++) if (needs(L.steps[f.first + j])) idx.push(f.first + j);
    if (!idx.length) continue;
    idx.forEach((i) => used.add(i));
    const j0 = idx[0] - f.first;
    const j1 = idx[idx.length - 1] - f.first;
    const ua = j0 * f.going - p.nosing;
    const ub = (j1 + 1) * f.going + (p.shape === "alternating" ? f.going : 0);
    b.opening(widen([flightAt(f, ua, -ts), flightAt(f, ua, p.width + ts), flightAt(f, ub, p.width + ts), flightAt(f, ub, -ts)], 0.014));
  }
  // a turn (landing or winders): one outline as wide as the flights' with their strings. A ring per tread left steps of a
  // few centimetres along the edge, where the treads' nosings and the flights' strings end (#685)
  for (const t of L.turns) {
    const last = t.kind === "winders" ? t.first + 2 : t.first;
    const first = L.steps.findIndex((s, i) => i >= t.first && needs(s));
    if (first < 0 || first > last) continue;
    const pts: P2[] = first === t.first ? [...t.ring] : [];
    for (let i = first; i <= last; i++) {
      used.add(i);
      // (only part of the winders: from the first one's front edge round to the way out)
      if (!pts.length || first !== t.first) pts.push(...L.steps[i].front, ...L.steps[i].back, ...L.steps[i].ring.filter((q) => t.ring.some((c) => len(sub(q, c)) < 1e-6)));
    }
    b.opening(widen(convexHull(pts), ts + 0.014));
  }
  // a U's two flights: no sliver of floor left standing between their openings
  if (p.shape === "u" && p.gap - 2 * ts < 0.1 && L.flights.length > 1) {
    const f = L.flights[0];
    const open = L.steps.slice(f.first, f.first + f.count).filter(needs).length;
    const back = L.flights[L.flights.length - 1].count;
    const ub = f.count * f.going;
    const ua = ub - Math.min(open * f.going + p.nosing, back * f.going);
    const [a, c] = f.turnAfter === "left" ? [-p.gap, 0] : [p.width, p.width + p.gap];
    if (open && back) b.opening(widen([flightAt(f, ua, a), flightAt(f, ua, c), flightAt(f, ub, c), flightAt(f, ub, a)], 0.014));
  }
  L.steps.forEach((s, i) => {
    if (used.has(i) || !needs(s)) return;
    b.opening(widen(convexHull(s.ring), 0.014));
  });
}

/** A convex outline with every edge moved out by `by` metres. */
function widen(ring: readonly P2[], by: number): P2[] {
  const n = ring.length;
  const ccw = ring.reduce((a, q, i) => a + q[0] * ring[(i + 1) % n][1] - ring[(i + 1) % n][0] * q[1], 0) > 0 ? 1 : -1;
  return ring.map((q, i) => {
    const d0 = unit(sub(q, ring[(i + n - 1) % n]));
    const d1 = unit(sub(ring[(i + 1) % n], q));
    const k = (by * ccw) / (1 + d0[0] * d1[0] + d0[1] * d1[1]);
    return [q[0] + (d0[1] + d1[1]) * k, q[1] - (d0[0] + d1[0]) * k];
  });
}

/** The convex hull of points (Andrew's monotone chain). */
export function convexHull(pts: readonly P2[]): P2[] {
  const s = [...pts].sort((a, c) => a[0] - c[0] || a[1] - c[1]);
  if (s.length < 3) return s;
  const cross = (o: P2, a: P2, c: P2) => (a[0] - o[0]) * (c[1] - o[1]) - (a[1] - o[1]) * (c[0] - o[0]);
  const lower: P2[] = [];
  for (const q of s) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], q) <= 1e-12) lower.pop();
    lower.push(q);
  }
  const upper: P2[] = [];
  for (const q of [...s].reverse()) {
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], q) <= 1e-12) upper.pop();
    upper.push(q);
  }
  return [...lower.slice(0, -1), ...upper.slice(0, -1)];
}
