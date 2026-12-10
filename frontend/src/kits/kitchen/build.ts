// The kitchen's recipes (#597): one item per run of units (its base, tall and wall units, worktop, upstand, splashback,
// hood and appliances) and one for the island or peninsula, each placed along its wall; and the whole kitchen as one
// picture for the Kits page. UK sizes: a 150 plinth, 720 carcass and 40 worktop (910), wall units 720 high from
// 1450 to 1500, 600 deep base and 300 or 350 deep wall units. Pure logic, no DOM.

import type { PackSlot } from "../../live-parts.ts";
import type { PackPart } from "../../packs.ts";
import type { KitBuild, KitContext, KitHint, KitPiece } from "../kit.ts";
import { frameIn, Pen } from "../pen.ts";
import { RecipeBuilder, type P2, type PartLook } from "../recipe.ts";
import { runPoint, turnFacing, type Run } from "./layout.ts";
import type { KitchenParams } from "./params.ts";
import { isTall, kitchenPlan, placeRow, tallTop, type KitchenPlan, type Placed } from "./plan.ts";
import { kitchenRules, kitchenSummary } from "./rules.ts";
import { SIZES, type FrontStyle, type HandleStyle, type Unit } from "./units.ts";

const STEEL = "#b8bdc2";
const GLASS_BLACK = "#16181b";
const CHROME = "#dde1e5";
const HOB_ZONE = "#3b3e44";
const HOB_ON = "#d2461f";
const OVEN_ON = "#f0a24e";
const OVEN_DARK = "#2a2523";
const LED = "#ffe3b3";
/** The under-cabinet lights' wash on the wall: bands from the units down (m) and their colours. */
const LED_WASH: readonly [number, number, string][] = [
  [0, 0.04, "#efd6a6"],
  [0.04, 0.1, "#c7b089"],
  [0.1, 0.18, "#9a8a6c"],
];


/** What a run is drawn with. */
interface Ctx {
  pen: Pen;
  run: Run;
  p: KitchenParams;
  /** The worktop's top, the carcass's top, the tall units' top, the wall units' bottom and the ceiling. */
  top: number;
  ct: number;
  tt: number;
  w0: number;
  ceiling: number;
  /** Wall-unit carcass depth. */
  wd: number;
  /** The units stand from z = back (0 against a wall). */
  back: number;
  live: boolean;
  /** The slots the run's live parts use. */
  slots: Set<string>;
}

const PLINTH = SIZES.plinth;
const FT = SIZES.front;
const GAP = SIZES.gap / 2;

function worktopThickness(p: KitchenParams): number {
  return p.worktop === "quartz" ? 0.03 : p.worktop === "laminate" ? 0.038 : 0.04;
}

// ------------------------------------------------------------------ fronts and handles

interface Style {
  front: FrontStyle;
  colour: string | null;
  handle: HandleStyle;
}

function styleOf(u: Unit, p: KitchenParams): Style {
  const front = u.front ?? p.front;
  return { front, colour: u.colour ?? null, handle: front === "handleless" || p.front === "handleless" ? "none" : (u.handle ?? p.handle) };
}

const frontLook = (s: Style, bind?: PackPart["bind"]): PartLook => ({ color: s.colour ?? "front", edges: "faint", ...(bind ? { bind } : {}) });

/**
 * A front facing +z: its face from x0 to x1 and y0 to y1, its back at z. Slab, shaker (a frame round a lower panel),
 * glass (a frame round a pane) or handleless (a slab). `kind`: a door, a drawer or a plain panel (always a slab).
 */
function front(c: Ctx, x0: number, x1: number, y0: number, y1: number, z: number, s: Style, kind: "door" | "drawer" | "panel", bind?: PackPart["bind"]): void {
  const look = frontLook(s, bind);
  const w = x1 - x0;
  const h = y1 - y0;
  const style = kind === "panel" || w < 0.12 || h < 0.1 ? "slab" : s.front;
  if (style === "slab" || style === "handleless") {
    c.pen.box(x0, x1, y0, y1, z, z + FT, look);
    return;
  }
  const f = Math.max(0.035, Math.min(style === "glass" ? 0.055 : 0.07, w * 0.18, h * 0.24));
  c.pen.box(x0, x0 + f, y0, y1, z, z + FT, look);
  c.pen.box(x1 - f, x1, y0, y1, z, z + FT, look);
  c.pen.box(x0 + f, x1 - f, y1 - f, y1, z, z + FT, look);
  c.pen.box(x0 + f, x1 - f, y0, y0 + f, z, z + FT, look);
  if (style === "glass") c.pen.box(x0 + f, x1 - f, y0 + f, y1 - f, z + 0.006, z + 0.011, { color: "glass", ...(bind ? { bind } : {}) });
  else c.pen.box(x0 + f, x1 - f, y0 + f, y1 - f, z, z + 0.012, look);
}

/**
 * A handle on a front: a bar, a knob or a J-pull along an edge. `at`: where on the front (a drawer's top middle, a
 * door's top, bottom or middle at the side away from its hinge).
 */
function handle(c: Ctx, x0: number, x1: number, y0: number, y1: number, z: number, s: Style, kind: "door" | "drawer", at: "top" | "bottom" | "mid", hinge: "left" | "right", bind?: PackPart["bind"]): void {
  if (s.handle === "none") return;
  const look: PartLook = { color: "metal", ...(bind ? { bind } : {}) };
  const zf = z + FT;
  const w = x1 - x0;
  if (s.handle === "jpull") {
    const yy = at === "bottom" ? y0 : y1 - 0.012;
    c.pen.box(x0 + 0.01, x1 - 0.01, yy, yy + 0.012, zf, zf + 0.018, look);
    return;
  }
  if (kind === "drawer") {
    const yc = y1 - Math.min(0.045, (y1 - y0) / 2);
    const xc = (x0 + x1) / 2;
    if (s.handle === "knob") c.pen.ball(xc - 0.014, xc + 0.014, yc - 0.014, yc + 0.014, zf, zf + 0.026, look);
    else {
      const len = Math.max(0.128, Math.min(0.32, w * 0.45));
      c.pen.box(xc - len / 2, xc + len / 2, yc - 0.006, yc + 0.006, zf + 0.008, zf + 0.026, look);
      // its two stand-offs
      for (const x of [xc - len / 2 + 0.012, xc + len / 2 - 0.012]) c.pen.box(x - 0.004, x + 0.004, yc - 0.004, yc + 0.004, zf, zf + 0.008, look);
    }
    return;
  }
  const xh = hinge === "left" ? x1 - 0.04 : x0 + 0.04;
  const len = at === "mid" ? Math.min(0.32, (y1 - y0) * 0.35) : 0.16;
  const [ya, yb] = at === "top" ? [y1 - 0.05 - len, y1 - 0.05] : at === "bottom" ? [y0 + 0.05, y0 + 0.05 + len] : [(y0 + y1) / 2 - len / 2, (y0 + y1) / 2 + len / 2];
  if (s.handle === "knob") {
    const yk = at === "bottom" ? ya + 0.02 : at === "top" ? yb - 0.02 : (ya + yb) / 2;
    c.pen.ball(xh - 0.014, xh + 0.014, yk - 0.014, yk + 0.014, zf, zf + 0.026, look);
  } else c.pen.box(xh - 0.006, xh + 0.006, ya, yb, zf + 0.008, zf + 0.026, look);
}

/** Doors over a unit: one up to 500 mm wide, two above; with their handles. */
function doors(c: Ctx, x0: number, x1: number, y0: number, y1: number, z: number, s: Style, at: "top" | "bottom" | "mid", bind?: (hinge: "left" | "right") => PackPart["bind"]): void {
  const w = x1 - x0;
  if (w <= 0.501) {
    // a single door hinges on the side nearer the run's end, so it opens away from the middle of the kitchen
    const hinge: "left" | "right" = (x0 + x1) / 2 > c.run.length / 2 ? "right" : "left";
    const b = bind?.(hinge);
    front(c, x0 + GAP, x1 - GAP, y0, y1, z, s, "door", b);
    handle(c, x0 + GAP, x1 - GAP, y0, y1, z, s, "door", at, hinge, b);
    return;
  }
  const m = (x0 + x1) / 2;
  const bl = bind?.("left");
  const br = bind?.("right");
  front(c, x0 + GAP, m - GAP, y0, y1, z, s, "door", bl);
  front(c, m + GAP, x1 - GAP, y0, y1, z, s, "door", br);
  handle(c, x0 + GAP, m - GAP, y0, y1, z, s, "door", at, "left", bl);
  handle(c, m + GAP, x1 - GAP, y0, y1, z, s, "door", at, "right", br);
}

/** Drawers over a unit: heights from the top down (m); with their handles. */
function drawers(c: Ctx, x0: number, x1: number, y0: number, y1: number, z: number, s: Style, heights: readonly number[]): void {
  let top = y1;
  heights.forEach((h, i) => {
    const bottom = i === heights.length - 1 ? y0 : top - h;
    front(c, x0 + GAP, x1 - GAP, bottom + GAP, top - GAP, z, s, "drawer");
    handle(c, x0 + GAP, x1 - GAP, bottom + GAP, top - GAP, z, s, "drawer", "top", "left");
    top = bottom;
  });
}

// ------------------------------------------------------------------ appliances

/** A built-in oven (control panel, black glass door with its window and a bar handle) filling a front's opening. */
function oven(c: Ctx, x0: number, x1: number, y0: number, y1: number, z: number): void {
  const zf = z + FT;
  c.pen.box(x0 + 0.002, x1 - 0.002, y1 - 0.085, y1, z, zf, { color: STEEL, edges: "faint" });
  c.pen.box(x0 + 0.002, x1 - 0.002, y0, y1 - 0.088, z, zf, { color: GLASS_BLACK, edges: "faint" });
  const win: PartLook = c.live ? { color: OVEN_ON, bind: { slot: "oven", kind: "glow" } } : { color: OVEN_DARK };
  if (c.live) c.slots.add("oven");
  c.pen.box(x0 + 0.09, x1 - 0.09, y0 + 0.07, y1 - 0.2, zf, zf + 0.002, win);
  c.pen.box(x0 + 0.05, x1 - 0.05, y1 - 0.13, y1 - 0.115, zf + 0.012, zf + 0.03, { color: STEEL });
}

/** A built-in microwave: black glass with a steel strip. */
function microwave(c: Ctx, x0: number, x1: number, y0: number, y1: number, z: number): void {
  c.pen.box(x0 + 0.002, x1 - 0.002, y0, y1, z, z + FT, { color: GLASS_BLACK, edges: "faint" });
  c.pen.box(x1 - 0.12, x1 - 0.002, y0, y1, z + FT, z + FT + 0.002, { color: STEEL });
}

/** A hob: black glass with four zones that glow while the cooker is on. */
function hob(c: Ctx, x0: number, x1: number): void {
  const b = c.back;
  const w = x1 - x0;
  c.pen.box(x0 + 0.03, x1 - 0.03, c.top, c.top + 0.006, b + 0.05, b + 0.56, { color: GLASS_BLACK, edges: "faint" });
  const zone: PartLook = c.live ? { color: HOB_ON, bind: { slot: "hob", kind: "glow" } } : { color: HOB_ZONE };
  if (c.live) c.slots.add("hob");
  const cols = w >= 0.79 ? [0.22, 0.5, 0.78] : [0.3, 0.7];
  for (const [i, fx] of cols.entries()) {
    for (const [j, fz] of [0.19, 0.42].entries()) {
      if (cols.length === 3 && i === 1 && j === 0) continue;
      const r = (i + j) % 2 ? 0.075 : 0.095;
      c.pen.cyl(x0 + w * fx, b + fz, r, c.top + 0.006, c.top + 0.0075, zone);
    }
  }
}

/** A sink set in the worktop (one bowl, or a bowl, a half bowl and a drainer) and its tap. */
function sink(c: Ctx, x0: number, x1: number, wide: boolean): void {
  const b = c.back;
  const t = c.top;
  const steel: PartLook = { color: STEEL, edges: "faint" };
  c.pen.box(x0 + 0.03, x1 - 0.03, t, t + 0.003, b + 0.06, b + 0.53, steel);
  // the bowls read as darker hollows in the rim
  const bowls: [number, number][] = wide ? [[x0 + 0.06, x0 + 0.46], [x0 + 0.49, x0 + 0.66]] : [[x0 + 0.07, x1 - 0.07]];
  for (const [a, z] of bowls) c.pen.box(a, z, t + 0.003, t + 0.0035, b + 0.1, b + 0.49, { color: "#6f757b" });
  if (wide) for (let i = 0; i < 4; i++) c.pen.box(x0 + 0.72, x1 - 0.07, t + 0.003, t + 0.0034, b + 0.16 + i * 0.08, b + 0.175 + i * 0.08, { color: "#9aa0a6" });
  // a swan-neck tap behind the main bowl
  const xt = wide ? x0 + 0.26 : (x0 + x1) / 2;
  c.pen.cyl(xt, b + 0.07, 0.022, t + 0.003, t + 0.03, { color: CHROME });
  c.pen.cyl(xt, b + 0.07, 0.012, t + 0.03, t + 0.34, { color: CHROME });
  c.pen.b.bar(at3(c, xt, t + 0.33, b + 0.07), at3(c, xt, t + 0.3, b + 0.27), 0.022, 0.022, { color: CHROME });
  c.pen.cyl(xt, b + 0.27, 0.012, t + 0.24, t + 0.3, { color: CHROME });
}

/** A point of the run (x, y, z) in the builder's frame, for a bar. */
function at3(c: Ctx, x: number, y: number, z: number): [number, number, number] {
  const p = c.pen.at(x, z);
  return [p[0], y, p[1]];
}

/** A small light on the plinth: an integrated dishwasher's or washing machine's "running" light. */
function infoLight(c: Ctx, x0: number, x1: number, slot: "dishwasher" | "washer", colour: string): void {
  if (!c.live) return;
  c.slots.add(slot);
  const xc = (x0 + x1) / 2;
  const z = c.back + 0.53;
  c.pen.box(xc - 0.03, xc + 0.03, 0.06, 0.07, z, z + 0.004, { color: colour, bind: { slot, kind: "glow" } });
}

// ------------------------------------------------------------------ the rows

const OPEN_BASE = new Set(["wine", "open_base", "bar", "end_panel"]);
const OPEN_WALL = new Set(["wall_open", "wall_rack", "hood", "gap"]);

/** Stretches of consecutive units that pass a test, as [x0, x1]. */
function stretches(units: readonly Placed[], ok: (u: Placed, i: number) => boolean): [number, number][] {
  const out: [number, number][] = [];
  for (const [i, u] of units.entries()) {
    if (!ok(u, i)) continue;
    const last = out[out.length - 1];
    if (last && Math.abs(last[1] - u.x0) < 1e-6) last[1] = u.x1;
    else out.push([u.x0, u.x1]);
  }
  return out;
}

function baseRow(c: Ctx, row: Placed[]): void {
  const b = c.back;
  const units = row as readonly Unit[];
  const tall = (i: number) => isTall(units, i);
  const carcass: PartLook = { color: "white", edges: "faint" };
  const zf = b + 0.561;
  // carcasses, plinth and worktop run on through the units they serve
  for (const [x0, x1] of stretches(row, (u, i) => !tall(i) && !OPEN_BASE.has(u.type))) c.pen.box(x0, x1, PLINTH, c.ct, b + 0.02, zf, carcass);
  for (const [x0, x1] of stretches(row, (u) => u.type !== "bar" && u.type !== "end_panel")) c.pen.box(x0, x1, 0, PLINTH, b + 0.03, b + 0.53, { color: "dark" });
  const tops = stretches(row, (_, i) => !tall(i));
  for (const [x0, x1] of tops) c.pen.box(x0, x1, c.ct, c.top, 0, b + SIZES.top, { color: "wood", edges: true });
  if (c.run.kind === "wall") backing(c, row, tops);
  else {
    // an island's back: a panel under the overhang, the stools' side
    for (const [x0, x1] of stretches(row, (u) => u.type !== "end_panel")) c.pen.box(x0, x1, 0, c.ct, b - 0.018, b, frontLook({ front: "slab", colour: null, handle: "none" }));
  }
  const handleless = c.p.front === "handleless";
  for (const [i, u] of row.entries()) {
    const s = styleOf(u, c.p);
    const { x0, x1 } = u;
    const yTop = handleless || s.front === "handleless" ? c.ct - 0.034 : c.ct - GAP;
    const y0 = PLINTH + GAP;
    if (tall(i)) {
      tallUnit(c, u, s, i === 0 || i === row.length - 1);
      continue;
    }
    switch (u.type) {
      case "base":
      case "sink":
      case "sink15":
      case "washer":
      case "fridge_under":
        doors(c, x0, x1, y0, yTop, zf, s, "top");
        if (u.type === "sink" || u.type === "sink15") sink(c, x0, x1, u.type === "sink15");
        if (u.type === "washer") infoLight(c, x0, x1, "washer", "#62f0a0");
        break;
      case "dishwasher":
        front(c, x0 + GAP, x1 - GAP, y0, yTop, zf, s, "door");
        handle(c, x0 + GAP, x1 - GAP, y0, yTop, zf, s, "drawer", "top", "left");
        infoLight(c, x0, x1, "dishwasher", "#ff5a40");
        break;
      case "drawers2":
        drawers(c, x0, x1, y0, yTop, zf, s, [(yTop - y0) / 2, (yTop - y0) / 2]);
        break;
      case "drawers3":
      case "hob": {
        const rest = (yTop - y0 - 0.14) / 2;
        drawers(c, x0, x1, y0, yTop, zf, s, [0.14, rest, rest]);
        if (u.type === "hob") hob(c, x0, x1);
        break;
      }
      case "hob_oven":
      case "oven_under":
        oven(c, x0 + GAP, x1 - GAP, yTop - 0.6, yTop, zf);
        drawers(c, x0, x1, y0, yTop - 0.6 - GAP, zf, s, [yTop - 0.6 - y0]);
        if (u.type === "hob_oven") hob(c, x0, x1);
        break;
      case "bin":
        drawers(c, x0, x1, y0, yTop, zf, s, [yTop - y0]);
        break;
      case "corner_blind":
      case "corner_l":
        cornerUnit(c, u, s, i === 0 ? "left" : "right", y0, yTop, zf);
        break;
      case "wine":
        wine(c, x0, x1);
        break;
      case "open_base":
        openBox(c, x0, x1, PLINTH, c.ct, b + 0.02, zf + FT, [PLINTH + 0.33]);
        break;
      case "end_panel":
        c.pen.box(x0, x1, 0, c.ct, c.run.kind === "wall" ? 0 : 0, b + 0.6, frontLook(s));
        break;
      case "filler":
        c.pen.box(x0, x1, y0, yTop, zf, zf + FT, frontLook(s));
        break;
      case "bar":
        break;
    }
  }
}

/** Behind the worktop: an upstand along the wall (lower under a low window) and a glass splashback behind each hob. */
function backing(c: Ctx, row: readonly Placed[], tops: readonly [number, number][]): void {
  const p = c.p;
  const hobs = row.filter((u) => u.type === "hob" || u.type === "hob_oven").map((u) => [u.x0, u.x1] as [number, number]);
  if (p.splashback) {
    for (const [x0, x1] of hobs) c.pen.box(x0, x1, c.top, c.w0 - 0.02, 0, 0.008, { color: "accent", edges: "faint" });
  }
  if (!p.upstand) return;
  const H = 0.1;
  for (const [a, b] of tops) {
    // cut where the splashback is and where a window comes down to the worktop
    const cuts: { from: number; to: number; h: number }[] = [];
    if (p.splashback) for (const [x0, x1] of hobs) cuts.push({ from: x0, to: x1, h: 0 });
    for (const o of c.run.windows) if (o.y0 < c.top + H) cuts.push({ from: o.s0, to: o.s1, h: Math.max(0, o.y0 - c.top - 0.005) });
    cuts.sort((x, y) => x.from - y.from);
    let at = a;
    const piece = (x0: number, x1: number, h: number) => {
      if (x1 - x0 > 0.01 && h > 0.012) c.pen.box(x0, x1, c.top, c.top + h, 0, 0.012, { color: "wood" });
    };
    for (const cut of cuts) {
      const from = Math.max(a, cut.from);
      const to = Math.min(b, cut.to);
      if (to <= from) continue;
      piece(at, from, H);
      piece(from, to, Math.min(H, cut.h));
      at = Math.max(at, to);
    }
    piece(at, b, H);
  }
}

/** A blind corner unit (a door beside a blind panel the other run stands in front of), or an L-shaped one. */
function cornerUnit(c: Ctx, u: Placed, s: Style, corner: "left" | "right", y0: number, y1: number, z: number): void {
  const blind = SIZES.top;
  const [dx0, dx1] = corner === "left" ? [u.x0 + blind, u.x1] : [u.x0, u.x1 - blind];
  const [px0, px1] = corner === "left" ? [u.x0, u.x0 + blind] : [u.x1 - blind, u.x1];
  if (u.type === "corner_blind") {
    front(c, px0 + GAP, px1 - GAP, y0, y1, z, s, "panel");
    doors(c, dx0, dx1, y0, y1, z, s, "top");
    return;
  }
  // the L: its other leg comes out of the corner, its door facing back along this run
  const b = c.back;
  doors(c, dx0, dx1, y0, y1, z, s, "top");
  const [lx0, lx1] = corner === "left" ? [u.x0, u.x0 + 0.561] : [u.x1 - 0.561, u.x1];
  c.pen.box(lx0, lx1, PLINTH, c.ct, z, b + 0.9, { color: "white", edges: "faint" });
  c.pen.box(corner === "left" ? lx0 : lx0 + 0.03, corner === "left" ? lx1 - 0.03 : lx1, 0, PLINTH, b + 0.53, b + 0.9, { color: "dark" });
  c.pen.box(corner === "left" ? u.x0 : u.x1 - SIZES.top, corner === "left" ? u.x0 + SIZES.top : u.x1, c.ct, c.top, b + SIZES.top, b + 0.92, { color: "wood", edges: true });
  // the door across the leg's end
  const fx = corner === "left" ? lx1 : lx0 - FT;
  c.pen.box(fx, fx + FT, y0, y1, z + FT + GAP, b + 0.9 - GAP, frontLook(s));
  if (s.handle !== "none") {
    const hx = corner === "left" ? fx + FT : fx - 0.026;
    c.pen.box(hx, hx + 0.026, y1 - 0.21, y1 - 0.05, b + 0.85, b + 0.862, { color: "metal" });
  }
}

/** An open box: back, sides, bottom and shelves (open base units, open wall units). */
function openBox(c: Ctx, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, shelves: readonly number[]): void {
  const look: PartLook = { color: "white", edges: "faint" };
  const t = 0.018;
  c.pen.box(x0, x1, y0, y1, z0, z0 + t, { color: "white" });
  c.pen.box(x0, x0 + t, y0, y1, z0, z1, look);
  c.pen.box(x1 - t, x1, y0, y1, z0, z1, look);
  c.pen.box(x0 + t, x1 - t, y0, y0 + t, z0, z1, look);
  if (y1 < 1.2) c.pen.box(x0 + t, x1 - t, y1 - t, y1, z0, z1, look);
  else c.pen.box(x0 + t, x1 - t, y1 - t, y1, z0, z1, look);
  for (const y of shelves) c.pen.box(x0 + t, x1 - t, y, y + t, z0 + t, z1 - 0.02, look);
}

/** A wine rack: an open frame with bottles lying in cubbies (their round ends show). */
function wine(c: Ctx, x0: number, x1: number): void {
  const b = c.back;
  const cols = x1 - x0 > 0.2 ? 2 : 1;
  const rows = 5;
  const h = (c.ct - PLINTH - 0.036) / rows;
  const shelves = Array.from({ length: rows - 1 }, (_, i) => PLINTH + 0.018 + h * (i + 1) - 0.009);
  openBox(c, x0, x1, PLINTH, c.ct, b + 0.02, b + 0.58, shelves);
  const cw = (x1 - x0 - 0.036) / cols;
  for (let r = 0; r < rows; r++) {
    for (let k = 0; k < cols; k++) {
      const xc = x0 + 0.018 + cw * (k + 0.5);
      const yc = PLINTH + 0.018 + h * (r + 0.5);
      c.pen.ball(xc - 0.037, xc + 0.037, yc - 0.037, yc + 0.037, b + 0.48, b + 0.55, { color: r % 2 ? "#2c4a35" : "#4a1f27" });
    }
  }
}

/** A tall unit: a fridge-freezer, an oven housing (oven and microwave, or a double oven) or a larder. */
function tallUnit(c: Ctx, u: Placed, s: Style, atEnd: boolean): void {
  void atEnd;
  const b = c.back;
  const { x0, x1 } = u;
  const zf = b + 0.561;
  const tt = c.tt;
  c.pen.box(x0, x1, PLINTH, tt, b + 0.02, zf, { color: "white", edges: "faint" });
  c.pen.box(x0, x1, 0, PLINTH, b + 0.03, b + 0.53, { color: "dark" });
  const y0 = PLINTH + GAP;
  const y1 = tt - GAP;
  const hinge: "left" | "right" = (x0 + x1) / 2 > c.run.length / 2 ? "right" : "left";
  switch (u.type) {
    case "tall_fridge": {
      const split = PLINTH + (tt - PLINTH) * 0.46;
      const bind = c.live ? ({ slot: "fridge", kind: "open", hinge, amount: 100 } as const) : undefined;
      if (bind) c.slots.add("fridge");
      front(c, x0 + GAP, x1 - GAP, split + GAP, y1, zf, s, "door", bind);
      handle(c, x0 + GAP, x1 - GAP, split + GAP, y1, zf, s, "door", "bottom", hinge, bind);
      front(c, x0 + GAP, x1 - GAP, y0, split - GAP, zf, s, "door");
      handle(c, x0 + GAP, x1 - GAP, y0, split - GAP, zf, s, "door", "top", hinge);
      break;
    }
    case "tall_oven": {
      drawers(c, x0, x1, y0, 0.88 - GAP, zf, s, [(0.88 - y0) / 2, (0.88 - y0) / 2]);
      oven(c, x0 + GAP, x1 - GAP, 0.88 + GAP, 1.475, zf);
      microwave(c, x0 + GAP, x1 - GAP, 1.48, 1.935, zf);
      doors(c, x0, x1, 1.94, y1, zf, s, "bottom");
      break;
    }
    case "tall_double": {
      drawers(c, x0, x1, y0, 0.8 - GAP, zf, s, [0.8 - y0]);
      oven(c, x0 + GAP, x1 - GAP, 0.8 + GAP, 1.3, zf);
      oven(c, x0 + GAP, x1 - GAP, 1.305, 1.69, zf);
      doors(c, x0, x1, 1.695, y1, zf, s, "bottom");
      break;
    }
    default: {
      // a larder: a tall door below, a shorter one above
      const split = 1.55;
      doors(c, x0, x1, y0, split - GAP, zf, s, "top");
      doors(c, x0, x1, split + GAP, y1, zf, s, "bottom");
      break;
    }
    case "filler":
      c.pen.box(x0, x1, y0, y1, zf, zf + FT, frontLook(s));
      break;
  }
}

function wallRow(c: Ctx, row: Placed[]): void {
  const wd = c.wd;
  const w0 = c.w0;
  const w1 = c.tt;
  const handleless = c.p.front === "handleless";
  const carcass: PartLook = { color: "white", edges: "faint" };
  for (const [x0, x1] of stretches(row, (u) => !OPEN_WALL.has(u.type))) c.pen.box(x0, x1, w0, w1, 0, wd, carcass);
  // the lights under the wall units
  if (c.p.leds) {
    for (const [x0, x1] of stretches(row, (u) => u.type !== "gap" && u.type !== "hood")) {
      if (x1 - x0 < 0.1) continue;
      c.slots.add("leds");
      c.pen.box(x0 + 0.02, x1 - 0.02, w0 - 0.01, w0 - 0.002, wd - 0.07, wd - 0.045, { color: LED, bind: { slot: "leds", kind: "glow" } });
      // the light they throw on the wall below, fading down (dim while off: the units' shadow)
      // (each band its own `amount`, which a glow ignores, so each keeps its own colour: parts of one bind share one)
      LED_WASH.forEach(([y0, y1, colour], k) => c.pen.box(x0 + 0.03, x1 - 0.03, w0 - y1, w0 - y0, 0.002, 0.004, { color: colour, bind: { slot: "leds", kind: "glow", amount: k + 1 } }));
    }
  }
  for (const u of row) {
    const s = styleOf(u, c.p);
    const { x0, x1 } = u;
    // handleless wall doors reach a little below the carcass: the finger pull
    const y0 = handleless || s.front === "handleless" ? w0 - 0.02 : w0 + GAP;
    const y1 = w1 - GAP;
    switch (u.type) {
      case "wall":
        doors(c, x0, x1, y0, y1, wd, s, "bottom");
        break;
      case "wall_glass":
        doors(c, x0, x1, y0, y1, wd, { ...s, front: "glass" }, "bottom");
        break;
      case "wall_micro":
        microwave(c, x0 + GAP, x1 - GAP, w0 + 0.005, w0 + 0.39, wd);
        drawers(c, x0, x1, w0 + 0.395, y1, wd, s, [y1 - w0 - 0.395]);
        break;
      case "hood_unit":
        c.pen.box(x0 + 0.01, x1 - 0.01, w0 - 0.012, w0 + 0.05, 0.02, wd + 0.06, { color: STEEL, edges: "faint" });
        doors(c, x0, x1, w0 + 0.055, y1, wd, s, "bottom");
        break;
      case "wall_open":
        openBox(c, x0, x1, w0, w1, 0, wd + FT, [w0 + 0.24, w0 + 0.48]);
        jars(c, x0, x1, w0 + 0.018, wd);
        break;
      case "wall_rack": {
        openBox(c, x0, x1, w0, w1, 0, wd + FT, [w0 + 0.36]);
        // a plate rack: rails across the lower half, plates standing in it
        for (const y of [w0 + 0.03, w0 + 0.3]) c.pen.box(x0 + 0.018, x1 - 0.018, y, y + 0.012, wd - 0.03, wd - 0.018, { color: "wood" });
        const n = Math.floor((x1 - x0 - 0.06) / 0.045);
        for (let k = 0; k < n; k++) {
          const x = x0 + 0.05 + k * 0.045;
          c.pen.box(x, x + 0.008, w0 + 0.022, w0 + 0.28, 0.05, wd - 0.04, { color: k % 3 ? "#f4f2ee" : "#9fb4c4" });
        }
        break;
      }
      case "hood":
        chimney(c, x0, x1);
        break;
    }
  }
}

/** A few jars on an open shelf. */
function jars(c: Ctx, x0: number, x1: number, y: number, wd: number): void {
  const n = Math.max(1, Math.min(3, Math.floor((x1 - x0) / 0.15)));
  for (let k = 0; k < n; k++) {
    const x = x0 + (x1 - x0) * ((k + 1) / (n + 1));
    c.pen.cyl(x, wd * 0.55, 0.045, y, y + 0.14 + (k % 2) * 0.05, { color: k % 2 ? "#c9b48a" : "glass" });
  }
}

/** A chimney hood: a sloping steel canopy 650 mm over the worktop and its chimney up to the ceiling. */
function chimney(c: Ctx, x0: number, x1: number): void {
  const hb = Math.max(c.top + 0.65, Math.min(c.w0 + 0.12, c.top + 0.75));
  const steel: PartLook = { color: STEEL, edges: true };
  c.pen.sideX([[0, hb], [0.5, hb], [0.5, hb + 0.055], [0.27, hb + 0.24], [0, hb + 0.24]], x0 + 0.005, x1 - 0.005, steel);
  const xc = (x0 + x1) / 2;
  const top = Math.max(hb + 0.5, c.ceiling - 0.005);
  c.pen.box(xc - 0.13, xc + 0.13, hb + 0.24, top, 0, 0.25, steel);
  hoodLamps(c.pen, c, [x0 + 0.15, x1 - 0.15], 0.3, hb);
}

/** The lamps under a hood's canopy: lit while the hood's entity is on (its light or its fan), when live. */
function hoodLamps(pen: Pen, c: Pick<Ctx, "live" | "slots">, xs: readonly number[], z: number, y: number): void {
  const look: PartLook = c.live ? { color: LED, bind: { slot: "hood", kind: "glow" } } : { color: "#d6d3cc" };
  if (c.live) c.slots.add("hood");
  for (const x of xs) pen.cyl(x, z, 0.03, y - 0.004, y + 0.001, look);
}

/**
 * The hood over an island or peninsula hob (#597), in the run's frame round the hob's middle (xc, zc): a steel canopy
 * hanging on a chimney from the ceiling, or a flush extractor in the ceiling. Its lamps live like a wall hood's.
 */
function islandHood(pen: Pen, c: Pick<Ctx, "live" | "slots">, kind: "chimney" | "ceiling", xc: number, zc: number, top: number, ceiling: number): void {
  const steel: PartLook = { color: STEEL, edges: true };
  if (kind === "ceiling") {
    const y0 = ceiling - 0.05;
    pen.box(xc - 0.45, xc + 0.45, y0, ceiling - 0.002, zc - 0.25, zc + 0.25, { color: "white", edges: true });
    // the grille: a steel panel with its slots, the lamps either side
    pen.box(xc - 0.3, xc + 0.3, y0 - 0.006, y0, zc - 0.17, zc + 0.17, steel);
    for (let k = -3; k <= 3; k++) pen.box(xc - 0.28, xc + 0.28, y0 - 0.008, y0 - 0.006, zc + k * 0.045 - 0.008, zc + k * 0.045 + 0.008, { color: "#55595e" });
    hoodLamps(pen, c, [xc - 0.38, xc + 0.38], zc, y0);
    return;
  }
  // 650 to 750 mm over the hob, as for a wall hood, on a chimney up to the ceiling
  const hb = top + 0.7;
  pen.box(xc - 0.45, xc + 0.45, hb, hb + 0.06, zc - 0.3, zc + 0.3, steel);
  pen.box(xc - 0.3, xc + 0.3, hb + 0.06, hb + 0.2, zc - 0.2, zc + 0.2, steel);
  pen.box(xc - 0.14, xc + 0.14, hb + 0.2, Math.max(hb + 0.5, ceiling - 0.005), zc - 0.14, zc + 0.14, steel);
  hoodLamps(pen, c, [xc - 0.3, xc + 0.3], zc, hb);
}

/** The plan symbol: the worktop's outline, the units' joints, the sink and the hob, the wall units dashed. */
function symbol(c: Ctx, base: readonly Placed[], wall: readonly Placed[]): void {
  const b = c.back;
  const units = base as readonly Unit[];
  for (const [x0, x1] of stretches(base as Placed[], (u) => u.type !== "end_panel")) c.pen.rect(x0, 0, x1, b + SIZES.top);
  for (const [i, u] of base.entries()) {
    if (i > 0) c.pen.line(u.x0, b + 0.02, u.x0, b + 0.58);
    if (isTall(units, i)) {
      c.pen.line(u.x0, b + 0.02, u.x1, b + 0.58);
      c.pen.line(u.x0, b + 0.58, u.x1, b + 0.02);
    }
    if (u.type === "sink" || u.type === "sink15") c.pen.rect(u.x0 + 0.07, b + 0.1, u.type === "sink15" ? u.x0 + 0.46 : u.x1 - 0.07, b + 0.49);
    if (u.type === "hob" || u.type === "hob_oven") for (const [fx, fz] of [[0.3, 0.19], [0.7, 0.19], [0.3, 0.42], [0.7, 0.42]]) c.pen.circle(u.x0 + (u.x1 - u.x0) * fx, b + fz, 0.07);
  }
  for (const [x0, x1] of stretches(wall as Placed[], (u) => u.type !== "gap")) c.pen.line(x0, c.wd + FT, x1, c.wd + FT);
}

// ------------------------------------------------------------------ runs, pieces and the picture

/** Draws one run in a pen; returns the slots its live parts use. */
function drawRun(pen: Pen, plan: KitchenPlan, run: Run, p: KitchenParams, ctx: KitContext, withSymbol: boolean): Set<string> {
  const rows = plan.rows[run.key];
  const slots = new Set<string>();
  if (!rows) return slots;
  const c: Ctx = {
    pen,
    run,
    p,
    top: PLINTH + SIZES.carcass + worktopThickness(p),
    ct: PLINTH + SIZES.carcass,
    tt: tallTop(p),
    w0: p.wallY,
    ceiling: plan.room.ceiling,
    wd: Number(p.wallDeep) / 1000,
    back: run.back,
    live: p.live,
    slots,
  };
  void ctx;
  const base = placeRow(rows.base, run.base0);
  const wall = run.wall0 !== null ? placeRow(rows.wall, run.wall0) : [];
  baseRow(c, base);
  wallRow(c, wall);
  if (withSymbol) symbol(c, base, wall);
  return slots;
}

const SLOT_DEFS: Record<string, PackSlot> = {
  hob: { id: "hob", kind: "power", name: { en: "Hob" } },
  oven: { id: "oven", kind: "power", name: { en: "Oven" } },
  dishwasher: { id: "dishwasher", kind: "power", name: { en: "Dishwasher" } },
  washer: { id: "washer", kind: "power", name: { en: "Washing machine" } },
  fridge: { id: "fridge", kind: "contact", name: { en: "Fridge door" } },
  leds: { id: "leds", kind: "glow", name: { en: "Under-cabinet lights" } },
  hood: { id: "hood", kind: "power", name: { en: "Cooker hood" } },
};

/** A colour a quarter darker (the plinth under the fronts). */
function darker(hex: string, k = 0.72): string {
  const n = parseInt(hex.slice(1), 16);
  const ch = (s: number) => Math.round(((n >> s) & 255) * k);
  return `#${[ch(16), ch(8), ch(0)].map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}

/** The item fields every piece shares: its colours by role and their names in the item panel. */
function itemFields(p: KitchenParams): NonNullable<KitBuild["item"]> {
  return {
    colors: { front: p.frontColour, white: p.carcassColour, wood: p.worktopColour, metal: p.handleColour, dark: darker(p.frontColour), accent: p.splashColour },
    role_names: { front: "fronts", white: "carcass", wood: "top", metal: "handles", dark: "base", accent: "panels" },
  };
}

/** The kitchen: one piece per run and the island, the whole of it as the picture, the summary and the rules. */
export function buildKitchen(p: KitchenParams, ctx: KitContext): KitBuild & { plan: KitchenPlan } {
  const plan = kitchenPlan(p, ctx);
  const pieces: KitPiece[] = [];
  const main = plan.runs.find((r) => r.key === "a");
  const picture = new RecipeBuilder();
  for (const run of plan.runs) {
    const b = new RecipeBuilder();
    const slots = drawRun(new Pen(b), plan, run, p, ctx, true);
    const built = b.finish();
    const centre = built.centre ?? [0, 0];
    const at = runPoint(run, centre[0], centre[1]);
    const used = [...slots].filter((s) => built.parts.some((q) => q.bind?.slot === s)).map((s) => SLOT_DEFS[s]);
    const item: NonNullable<KitBuild["item"]> = { ...itemFields(p), ...(used.length ? { slots: used } : {}), ...(used.length ? { electric: true } : {}) };
    if (run.kind !== "wall") item.surface = true;
    pieces.push({ key: run.key === "island" ? run.kind : run.key, ...built, item, place: { x: round(at[0]), z: round(at[1]), rotation: turnFacing(run.n) } });
    // the picture: every run in the main run's frame (turned by quarter turns)
    if (main) {
      const m = frameIn(main, run);
      if (m) drawRun(new Pen(picture, m), plan, run, p, ctx, false);
    }
  }
  // a hob on the island or peninsula: its hood hangs from the ceiling, an item of its own over the hob
  const hood = islandHob(plan, p);
  if (hood) {
    const slots = new Set<string>();
    const b = new RecipeBuilder();
    islandHood(new Pen(b), { live: p.live, slots }, hood.kind, 0, 0, hood.top, plan.room.ceiling);
    const built = b.finish();
    const at = runPoint(hood.run, hood.xc, hood.zc);
    const used = [...slots].map((s) => SLOT_DEFS[s]);
    pieces.push({ key: "hood", ...built, item: { ...itemFields(p), ...(used.length ? { slots: used, electric: true } : {}) }, place: { x: round(at[0]), z: round(at[1]), rotation: turnFacing(hood.run.n) } });
    const m = main && frameIn(main, hood.run);
    if (m) islandHood(new Pen(picture, m), { live: p.live, slots: new Set() }, hood.kind, hood.xc, hood.zc, hood.top, plan.room.ceiling);
  }
  if (main) floorOutline(picture, plan, main);
  const whole = (picture.partCount ? picture : fallback()).finish(4000);
  const hints: KitHint[] = kitchenRules(plan, p);
  return { ...whole, symbol: [], item: itemFields(p), pieces, plan, summary: kitchenSummary(plan, p), hints };
}

const round = (v: number): number => Math.round(v * 1000) / 1000;

/** The hob on an island or peninsula that gets a hood from the ceiling: its run and its middle in the run's frame. */
export function islandHob(plan: KitchenPlan, p: KitchenParams): { run: Run; xc: number; zc: number; top: number; kind: "chimney" | "ceiling" } | null {
  if (p.islandHood === "none") return null;
  for (const run of plan.runs) {
    if (run.kind === "wall") continue;
    const u = placeRow(plan.rows[run.key]?.base ?? [], run.base0).find((x) => x.type === "hob" || x.type === "hob_oven");
    if (u) return { run, xc: (u.x0 + u.x1) / 2, zc: run.back + SIZES.top / 2, top: PLINTH + SIZES.carcass + worktopThickness(p), kind: p.islandHood };
  }
  return null;
}

/** A builder with one part, for a kitchen with no runs at all (no room to put it in). */
function fallback(): RecipeBuilder {
  const b = new RecipeBuilder();
  b.box(0, 0.6, 0, 0.91, 0, 0.6, { color: "white" });
  return b;
}

/** The room's floor and the foot of its walls under the picture, for scale. */
function floorOutline(b: RecipeBuilder, plan: KitchenPlan, main: Run): void {
  const to = (p: P2): P2 => {
    const d: P2 = [p[0] - main.origin[0], p[1] - main.origin[1]];
    return [d[0] * main.ex[0] + d[1] * main.ex[1], d[0] * main.n[0] + d[1] * main.n[1]];
  };
  const pts = plan.room.outline.map(to);
  if (pts.length < 3 || pts.length > 24) return;
  b.plate(pts, 0, 0.004, { color: "#cfc7b8" });
  for (let i = 0; i < pts.length; i++) {
    const [x0, z0] = pts[i];
    const [x1, z1] = pts[(i + 1) % pts.length];
    if (Math.abs(x1 - x0) < 1e-3) b.box(x0 - 0.06, x0, 0, 0.06, Math.min(z0, z1), Math.max(z0, z1), { color: "#e9e4da" });
    else if (Math.abs(z1 - z0) < 1e-3) b.box(Math.min(x0, x1), Math.max(x0, x1), 0, 0.06, z0 - 0.06, z0, { color: "#e9e4da" });
  }
}
