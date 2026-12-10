// The wardrobe's recipes (#602): one item per run (the run along the wall, and the return round a corner), each placed
// against its wall, and the whole as one picture for the Kits page. A carcass of 18 mm boards on a plinth, bays of
// hanging rails, shelves, drawers, shoe racks, a cupboard under open shelves or a TV space; hinged doors (slab, shaker,
// glass, mirror) or sliding doors on a track; fillers scribed to the walls, a filler up to the ceiling, a cornice; LED
// strips inside that light with a linked light, and doors that open with their contacts. Pure logic, no DOM.

import type { PackSlot } from "../../live-parts.ts";
import type { PackPart } from "../../packs.ts";
import type { KitBuild, KitContext, KitHint, KitPiece } from "../kit.ts";
import { runPoint, turnFacing } from "../kitchen/layout.ts";
import { frameIn, Pen } from "../pen.ts";
import { RecipeBuilder, type P2, type PartLook } from "../recipe.ts";
import { SIZES, type Bay, type BayDoor } from "./bays.ts";
import { bayDoor, doorGroups, effectiveDoors, panelCount, placeBays, topAt, wardrobePlan, type PlacedBay, type WardrobePlan, type WRun } from "./plan.ts";
import type { WardrobeParams } from "./params.ts";
import { wardrobeRules, wardrobeSummary } from "./rules.ts";

const T = SIZES.board;
const GAP = SIZES.gap / 2;
const CHROME = "#d7dbdf";
const MIRROR = "#dde6ec";
const LED = "#ffe3b3";
const SCREEN = "#16181b";
/** The lights' wash on the back panel: bands from the strip down (m) and their colours (as the kitchen's under-cabinet lights). */
const LED_WASH: readonly [number, number, string][] = [
  [0, 0.04, "#efd6a6"],
  [0.04, 0.11, "#c7b089"],
];
/** Clothes, piles, books and shoes: muted colours that read as things in use. */
const CLOTHES = ["#3f4a5a", "#8a6f5a", "#d9d3c7", "#5d7263", "#2b2b2b", "#a3483f", "#6f7f99", "#c2a77a"];
const BOOKS = ["#7a3b2e", "#2f4a6b", "#c9b48a", "#3e5c45", "#8c8c8c", "#5a3d5c", "#d0c6b0", "#a0522d"];

/** What a run is drawn with. */
interface Ctx {
  pen: Pen;
  run: WRun;
  plan: WardrobePlan;
  p: WardrobeParams;
  /** Doors as built: sliding doors under a sloping top are hinged. */
  doors: WardrobeParams["doors"];
  /** Carcass depth, and the depth of the door faces. */
  D: number;
  F: number;
  /** The live parts: door contacts on (and how a door group maps to a slot), the lights' slot, the slots used. */
  contacts: boolean;
  slotOf: (group: number) => string;
  slots: Map<string, PackSlot>;
  /** The next door leaf's number (each leaf moves as a model of its own). */
  leaf: number;
  /** Things inside (clothes, books), while the run has parts to spare for them (`start`: the builder's count when the run began). */
  contents: boolean;
  start: number;
}

/** Things inside only while a run stays well within an item's 400 parts. */
const roomForContents = (c: Ctx) => c.contents && c.pen.b.partCount - c.start < 320;

/** The carcass's top at x (under the top filler to the ceiling, or the cornice). */
function carcassTop(c: Pick<Ctx, "plan" | "p" | "run">, x: number): number {
  const top = topAt(c.plan, c.p, c.run, x);
  if (c.p.slope !== "none" && c.run.key === "m") return top;
  if (c.plan.toCeiling) return top - 0.05;
  return top - (c.p.cornice ? 0.06 : 0);
}

const frontLook = (colour: string | undefined, bind?: PackPart["bind"]): PartLook => ({ color: colour ?? "front", edges: "faint", ...(bind ? { bind } : {}) });
const carcass: PartLook = { color: "white", edges: "faint" };

/** Does a bay get a light strip? */
function lit(c: Pick<Ctx, "p" | "doors">, b: Bay): boolean {
  if (b.type === "filler" || c.p.lights === "none") return false;
  if (c.p.lights === "all") return true;
  const d = bayDoor(c, b);
  return d === "none" || d === "glass" || b.type === "tv" || b.type === "cupboard";
}

// ------------------------------------------------------------------ fronts

/**
 * A door leaf (or a flap) facing the room: its face from xa to xb, its bottom y0 and its top at either side (a sloping
 * top gives a leaf with a slanted top edge), its back at z. Slab, shaker (a frame round a lower panel), glass (a frame
 * round a pane) or mirror (a slab with a mirror on it).
 */
function leafFront(c: Ctx, xa: number, xb: number, y0: number, ya: number, yb: number, z: number, finish: BayDoor, colour: string | undefined, bind?: PackPart["bind"]): void {
  const look = frontLook(colour, bind);
  const w = xb - xa;
  const h = Math.min(ya, yb) - y0;
  if (Math.abs(ya - yb) > 0.002) {
    c.pen.sideZ([[xa, y0], [xb, y0], [xb, yb], [xa, ya]], z, z + SIZES.door, look);
    if (finish === "mirror" && w > 0.2) c.pen.sideZ([[xa + 0.04, y0 + 0.06], [xb - 0.04, y0 + 0.06], [xb - 0.04, yb - 0.06], [xa + 0.04, ya - 0.06]], z + SIZES.door, z + SIZES.door + 0.003, { color: MIRROR, ...(bind ? { bind } : {}) });
    return;
  }
  const y1 = ya;
  if (finish === "slab" || w < 0.15 || h < 0.12) {
    c.pen.box(xa, xb, y0, y1, z, z + SIZES.door, look);
    return;
  }
  if (finish === "mirror") {
    c.pen.box(xa, xb, y0, y1, z, z + SIZES.door, look);
    c.pen.box(xa + 0.03, xb - 0.03, y0 + 0.03, y1 - 0.03, z + SIZES.door, z + SIZES.door + 0.003, { color: MIRROR, ...(bind ? { bind } : {}) });
    return;
  }
  const f = Math.max(0.035, Math.min(finish === "glass" ? 0.055 : 0.075, w * 0.18, h * 0.2));
  c.pen.box(xa, xa + f, y0, y1, z, z + SIZES.door, look);
  c.pen.box(xb - f, xb, y0, y1, z, z + SIZES.door, look);
  c.pen.box(xa + f, xb - f, y1 - f, y1, z, z + SIZES.door, look);
  c.pen.box(xa + f, xb - f, y0, y0 + f, z, z + SIZES.door, look);
  if (finish === "glass") c.pen.box(xa + f, xb - f, y0 + f, y1 - f, z + 0.006, z + 0.011, { color: "glass", ...(bind ? { bind } : {}) });
  else c.pen.box(xa + f, xb - f, y0 + f, y1 - f, z, z + 0.012, look);
}

/**
 * A handle on a front: at its side away from the hinge (a door), at its top middle (a drawer, a flap that opens down) or
 * its bottom middle (a flap that opens up). A tall door's handle is at 1050 mm, a low one's near its top.
 */
function handle(c: Ctx, xa: number, xb: number, y0: number, y1: number, z: number, hinge: "left" | "right" | "bottom" | "top" | "drawer", bind?: PackPart["bind"]): void {
  const style = c.p.handle;
  if (style === "none" || style === "push") return;
  const look: PartLook = { color: "metal", ...(bind ? { bind } : {}) };
  const zf = z + SIZES.door;
  if (hinge === "left" || hinge === "right") {
    const xh = hinge === "left" ? xb - 0.045 : xa + 0.045;
    const tall = y1 - y0 > 1.2;
    const len = tall ? 0.32 : 0.16;
    const yc = tall ? Math.max(y0 + len / 2 + 0.1, Math.min(1.05, y1 - len / 2 - 0.1)) : y1 - 0.06 - len / 2;
    if (style === "knob") c.pen.ball(xh - 0.015, xh + 0.015, yc - 0.015, yc + 0.015, zf, zf + 0.028, look);
    else c.pen.box(xh - 0.006, xh + 0.006, yc - len / 2, yc + len / 2, zf + 0.008, zf + 0.026, look);
    return;
  }
  const xc = (xa + xb) / 2;
  const yc = hinge === "top" ? y0 + 0.05 : y1 - Math.min(0.05, (y1 - y0) / 2);
  if (style === "knob") c.pen.ball(xc - 0.015, xc + 0.015, yc - 0.015, yc + 0.015, zf, zf + 0.028, look);
  else {
    const len = Math.max(0.128, Math.min(0.32, (xb - xa) * 0.4));
    c.pen.box(xc - len / 2, xc + len / 2, yc - 0.006, yc + 0.006, zf + 0.008, zf + 0.026, look);
  }
}

/** A door's live tie: it opens with its group's contact (each leaf a model of its own). */
function doorBind(c: Ctx, group: number, hinge: "left" | "right" | "top" | "bottom"): PackPart["bind"] | undefined {
  if (!c.contacts) return undefined;
  const slot = c.slotOf(group);
  const n = Number(slot.slice(4));
  c.slots.set(slot, { id: slot, kind: "contact", name: { en: c.doors === "sliding" ? `Sliding door ${n}` : `Door ${n}` } });
  return { slot, kind: "open", hinge, amount: hinge === "left" || hinge === "right" ? 100 : 85, piece: ++c.leaf };
}

/** Hinged doors over a bay from y0 to its top (one leaf up to 600 mm, two above, or as the bay says). */
function hingedDoors(c: Ctx, b: PlacedBay, y0: number, top: (x: number) => number, group: number): void {
  const finish = bayDoor(c, b);
  if (finish === "none") return;
  const leaves = b.leaves ?? (b.x1 - b.x0 <= SIZES.maxLeaf + 0.001 ? 1 : 2);
  const z = c.D;
  const edges = leaves === 1 ? [b.x0, b.x1] : [b.x0, (b.x0 + b.x1) / 2, b.x1];
  for (let k = 0; k < leaves; k++) {
    const xa = edges[k] + GAP;
    const xb = edges[k + 1] - GAP;
    // a single leaf hinges on the side nearer the run's end, so it opens away from the middle
    const hinge: "left" | "right" = leaves === 2 ? (k === 0 ? "left" : "right") : (b.x0 + b.x1) / 2 > c.run.length / 2 ? "right" : "left";
    const bind = doorBind(c, group, hinge);
    const ya = top(xa) - GAP;
    const yb = top(xb) - GAP;
    leafFront(c, xa, xb, y0 + GAP, ya, yb, z, finish, b.colour, bind);
    handle(c, xa, xb, y0, Math.min(ya, yb), z, hinge, bind);
  }
}

/** A flap over a stretch of a bay, opening down (a TV unit's cabinet) or up (the bridge over the TV). */
function flap(c: Ctx, b: PlacedBay, y0: number, y1: number, hinge: "bottom" | "top", group: number): void {
  const finish = bayDoor(c, b);
  if (finish === "none") return;
  const bind = doorBind(c, group, hinge);
  leafFront(c, b.x0 + GAP, b.x1 - GAP, y0 + GAP, y1 - GAP, y1 - GAP, c.D, finish === "mirror" ? "slab" : finish, b.colour, bind);
  handle(c, b.x0 + GAP, b.x1 - GAP, y0, y1, c.D, hinge);
}

/** Sliding doors across the run's bays on a two-lane track, each panel a frame of profiles round its infill. */
function slidingDoors(c: Ctx, top: number): void {
  const { run } = c;
  const x0 = run.x0;
  const x1 = run.x1;
  const span = x1 - x0;
  if (span < 0.6) return;
  const n = panelCount(c.p, span);
  const ov = 0.03;
  const pw = (span + (n - 1) * ov) / n;
  const D = c.D;
  const metal: PartLook = { color: "metal", edges: "faint" };
  c.pen.box(x0, x1, 0, 0.018, D, D + SIZES.track, metal);
  c.pen.box(x0, x1, top - 0.05, top, D, D + SIZES.track, metal);
  const y0 = 0.022;
  const y1 = top - 0.052;
  for (let i = 0; i < n; i++) {
    const xa = x0 + i * (pw - ov);
    const xb = xa + pw;
    const z0 = D + (i % 2 ? 0.046 : 0.012);
    const z1 = z0 + 0.022;
    const to: "left" | "right" = i === 0 ? "right" : i === n - 1 ? "left" : i % 2 ? "left" : "right";
    let bind: PackPart["bind"] | undefined;
    if (c.contacts) {
      const slot = c.slotOf(i);
      c.slots.set(slot, { id: slot, kind: "contact", name: { en: `Sliding door ${Number(slot.slice(4))}` } });
      bind = { slot, kind: "slide", to, amount: Math.round(((pw - ov) / run.length) * 1000) / 1000, piece: ++c.leaf };
    }
    const prof: PartLook = { ...metal, ...(bind ? { bind } : {}) };
    // the profiles: upright ones are the handles
    c.pen.box(xa, xa + 0.024, y0, y1, z0, z1 + 0.004, prof);
    c.pen.box(xb - 0.024, xb, y0, y1, z0, z1 + 0.004, prof);
    c.pen.box(xa + 0.024, xb - 0.024, y0, y0 + 0.045, z0, z1, prof);
    c.pen.box(xa + 0.024, xb - 0.024, y1 - 0.03, y1, z0, z1, prof);
    const ia = xa + 0.024;
    const ib = xb - 0.024;
    const iy0 = y0 + 0.045;
    const iy1 = y1 - 0.03;
    const infill = (ya: number, yb: number) => {
      const f = c.p.front;
      const look: PartLook = f === "mirror" ? { color: MIRROR, ...(bind ? { bind } : {}) } : f === "glass" ? { color: "glass", ...(bind ? { bind } : {}) } : frontLook(undefined, bind);
      c.pen.box(ia, ib, ya, yb, z0 + 0.006, z0 + 0.016, look);
    };
    if (c.p.front === "shaker") {
      // three panels with two transoms between
      const h = (iy1 - iy0) / 3;
      for (let k = 0; k < 3; k++) infill(iy0 + k * h + (k ? 0.01 : 0), iy0 + (k + 1) * h - (k < 2 ? 0.01 : 0));
      for (let k = 1; k < 3; k++) c.pen.box(ia, ib, iy0 + k * h - 0.01, iy0 + k * h + 0.01, z0 + 0.002, z1 - 0.002, prof);
    } else infill(iy0, iy1);
  }
}

// ------------------------------------------------------------------ inside a bay

/** Clothes hanging from a rail at y, down to `drop` below it at most (to `floor`). */
function clothes(c: Ctx, xa: number, xb: number, y: number, drop: number, floor: number, seed: number): void {
  if (!roomForContents(c)) return;
  const n = Math.max(2, Math.min(7, Math.floor((xb - xa) / 0.11)));
  const zc = c.D / 2;
  for (let i = 0; i < n; i++) {
    const x = xa + ((i + 0.5) * (xb - xa)) / n;
    const len = drop * (0.78 + 0.22 * (((i * 7 + seed * 3) % 5) / 4));
    const bottom = Math.max(floor + 0.03, y - len);
    if (y - 0.05 - bottom < 0.2) continue;
    c.pen.box(x - 0.022, x + 0.022, bottom, y - 0.05, zc - 0.21, zc + 0.21, { color: CLOTHES[(i + seed) % CLOTHES.length] });
  }
}

/** Folded piles (a wardrobe) or books (shelving) standing on a shelf at y, up to `room` high. */
function onShelf(c: Ctx, xa: number, xb: number, y: number, room: number, seed: number, books: boolean): void {
  if (!roomForContents(c) || room < 0.16) return;
  const w = xb - xa;
  const depth = Math.min(c.D - 0.04, books ? 0.22 : 0.32);
  const z0 = 0.02;
  if (books) {
    // runs of books of different heights and thicknesses, a gap between the runs
    const runs = w > 0.6 ? 2 : 1;
    let x = xa + 0.03;
    for (let i = 0; i < runs; i++) {
      const count = 4 + ((seed + i) % 3);
      for (let k = 0; k < count; k++) {
        const r = (seed * 7 + i * 5 + k * 3) % 8;
        const bw = 0.028 + 0.004 * (r % 4);
        const bh = Math.min(room - 0.03, 0.19 + 0.012 * r);
        if (bh > 0.1 && x + bw < xb - 0.02) c.pen.box(x, x + bw, y, y + bh, z0, z0 + depth - 0.01 * (r % 3), { color: BOOKS[r], edges: "faint" });
        x += bw + 0.002;
      }
      x += (w - 0.06) * (runs > 1 ? 0.35 : 0.2);
    }
    return;
  }
  const piles = w > 0.55 ? 2 : 1;
  for (let i = 0; i < piles; i++) {
    const pw = Math.min(0.3, (w - 0.06) / piles - 0.03);
    const x = xa + 0.03 + i * ((w - 0.06) / piles);
    const ph = Math.min(room - 0.04, 0.12 + 0.04 * ((seed + i) % 3));
    if (ph > 0.06) c.pen.box(x, x + pw, y, y + ph, z0, z0 + depth, { color: CLOTHES[(seed * 3 + i) % CLOTHES.length] });
  }
}

/** Shelves (and what is on them) between y0 and y1, `n` of them or one every 350 mm. */
function shelves(c: Ctx, xa: number, xb: number, y0: number, y1: number, n: number | undefined, depth: number, seed: number, books: boolean): void {
  const count = n ?? Math.max(1, Math.round((y1 - y0) / SIZES.shelfPitch) - 1);
  const pitch = (y1 - y0) / (count + 1);
  for (let k = 0; k <= count; k++) {
    const y = y0 + k * pitch;
    if (k > 0) c.pen.box(xa, xb, y - T / 2, y + T / 2, 0.008, depth - 0.02, carcass);
    onShelf(c, xa, xb, y + (k ? T / 2 : 0), pitch - T, seed + k, books);
  }
}

/** A hanging rail at y across a bay. */
function rail(c: Ctx, xa: number, xb: number, y: number): void {
  const zc = c.D / 2;
  c.pen.box(xa, xb, y - 0.0125, y + 0.0125, zc - 0.008, zc + 0.008, { color: CHROME });
}

/** A bay's inside from the bottom board (yb) to the top board's underside (yt), and its doors. */
function bay(c: Ctx, b: PlacedBay, yb: number, top: (x: number) => number, group: number): void {
  const first = b.index === 0;
  const xa = b.x0 + (first ? T : T / 2);
  const xb = b.x1 - T / 2;
  const yt = Math.min(top(b.x0), top(b.x1)) - T;
  const door = bayDoor(c, b);
  const books = c.p.type === "shelving" || door === "glass" || door === "none";
  const seed = b.index * 3 + (c.run.key === "r" ? 5 : 0);
  // where a hat shelf goes over a rail: at 1950 mm at most, so the rail stays in reach
  const hat = yt - SIZES.hatShelf > 0.25 ? SIZES.hatShelf : yt;
  const overHat = () => {
    if (hat >= yt) return;
    c.pen.box(xa, xb, hat - T / 2, hat + T / 2, 0.008, c.D - 0.02, carcass);
    if (yt - hat > 0.6) c.pen.box(xa, xb, (hat + yt) / 2 - T / 2, (hat + yt) / 2 + T / 2, 0.008, c.D - 0.02, carcass);
    onShelf(c, xa, xb, hat + T / 2, yt - hat - T, seed, false);
  };
  const y0 = c.p.plinth;
  switch (b.type) {
    case "hang": {
      overHat();
      const r = hat - 0.07;
      rail(c, xa, xb, r);
      clothes(c, xa, xb, r, 1.25, yb, seed);
      break;
    }
    case "hang2": {
      overHat();
      const r1 = hat - 0.07;
      const r2 = yb + (r1 - yb) * 0.5;
      rail(c, xa, xb, r1);
      rail(c, xa, xb, r2);
      clothes(c, xa, xb, r1, Math.min(0.85, r1 - r2 - 0.06), r2, seed);
      clothes(c, xa, xb, r2, 0.85, yb, seed + 1);
      break;
    }
    case "shelves":
      shelves(c, xa, xb, yb, yt, b.n, c.D, seed, books);
      break;
    case "drawers": {
      const room = Math.max(1, Math.floor((yt - yb - 0.1) / SIZES.drawer));
      const nd = Math.min(b.n ?? 3, room);
      const outside = door === "none";
      for (let k = 0; k < nd; k++) {
        const ya = (outside ? y0 : yb) + k * SIZES.drawer;
        if (outside) {
          // drawers that are the fronts themselves (a chest, a sideboard)
          const ytop = k === nd - 1 && yt - (y0 + nd * SIZES.drawer) < 0.12 ? yt + T : ya + SIZES.drawer;
          c.pen.box(b.x0 + GAP, b.x1 - GAP, ya + GAP, ytop - GAP, c.D, c.D + SIZES.door, frontLook(b.colour));
          handle(c, b.x0 + GAP, b.x1 - GAP, ya + GAP, ytop - GAP, c.D, "drawer");
        } else c.pen.box(xa + 0.025, xb - 0.025, ya + 0.006, ya + SIZES.drawer - 0.006, c.D - 0.05, c.D - 0.032, carcass);
      }
      const above = (outside ? y0 : yb) + nd * SIZES.drawer;
      if (yt - above > 0.15) {
        c.pen.box(xa, xb, above, above + T, 0.008, c.D - 0.02, carcass);
        shelves(c, xa, xb, above + T, Math.min(yt, hat), undefined, c.D, seed, books);
        if (hat < yt) overHat();
      }
      break;
    }
    case "shoes": {
      const room = Math.max(1, Math.floor((yt - yb - 0.1) / SIZES.shoePitch));
      const ns = Math.min(b.n ?? 3, room);
      for (let k = 0; k < ns; k++) {
        const y = yb + 0.04 + k * SIZES.shoePitch;
        const back = 0.06;
        const fr = c.D - 0.05;
        c.pen.sideX([[back, y + 0.12], [fr, y], [fr, y + 0.016], [back, y + 0.136]], xa, xb, carcass);
        c.pen.box(xa, xb, y, y + 0.035, fr, fr + 0.012, { color: CHROME });
        if (roomForContents(c)) {
          const pairs = Math.max(1, Math.min(4, Math.floor((xb - xa) / 0.2)));
          for (let i = 0; i < pairs; i++) {
            const x = xa + 0.02 + (i * (xb - xa - 0.04)) / pairs;
            const zm = c.D * 0.55;
            const ym = y + 0.12 * (1 - (zm - back) / (fr - back)) + 0.016;
            c.pen.box(x, x + Math.min(0.16, (xb - xa - 0.04) / pairs - 0.02), ym, ym + 0.09, zm - 0.14, zm + 0.12, { color: CLOTHES[(seed + i * 5 + k) % CLOTHES.length] });
          }
        }
      }
      const above = yb + 0.04 + ns * SIZES.shoePitch + 0.06;
      if (yt - above > 0.2) {
        c.pen.box(xa, xb, above, above + T, 0.008, c.D - 0.02, carcass);
        shelves(c, xa, xb, above + T, yt, undefined, c.D, seed, false);
      }
      break;
    }
    case "cupboard": {
      // a cupboard to worktop height with open shelves above, set back to 300 mm
      const yl = Math.min(SIZES.cupboardTop, yt - 0.1);
      const du = upperDepth(c, b);
      c.pen.box(xa, xb, (yb + yl - 0.025) / 2 - T / 2, (yb + yl - 0.025) / 2 + T / 2, 0.008, c.D - 0.02, carcass);
      c.pen.box(b.x0, b.x1, yl - 0.025, yl, 0, c.F + 0.015, { ...carcass, edges: true });
      if (yt - yl > 0.3) shelves(c, xa, xb, yl, yt, b.n, du, seed, true);
      if (c.doors === "hinged") hingedDoors(c, b, y0, () => yl - 0.025, group);
      return;
    }
    case "tv": {
      // a low cabinet with a flap, the TV's space over it, and a bridge of cupboards over that when it is tall enough
      const yl = Math.min(y0 + SIZES.tvBase, yt - 0.1);
      c.pen.box(xa, xb, yl - T, yl, 0.008, c.D, { ...carcass, edges: true });
      const bridge = yt - yl > 1.3 ? yt - SIZES.bridge : null;
      if (bridge !== null) c.pen.box(xa, xb, bridge, bridge + T, 0.008, c.D, carcass);
      if (roomForContents(c)) {
        const sw = Math.min(xb - xa - 0.2, 1.45);
        const sh = sw * 0.5625;
        const xm = (xa + xb) / 2;
        const ys = yl + Math.max(0.12, Math.min(0.3, ((bridge ?? yt) - yl - sh) / 2));
        if (sw > 0.4 && ys + sh < (bridge ?? yt) - 0.02) {
          c.pen.box(xm - sw / 2, xm + sw / 2, ys, ys + sh, 0.03, 0.06, { color: SCREEN, edges: "faint" });
          c.pen.box(xm - 0.1, xm + 0.1, ys + sh / 2 - 0.1, ys + sh / 2 + 0.1, 0.008, 0.03, { color: "dark" });
        }
      }
      if (c.doors === "hinged") {
        flap(c, b, y0, yl, "bottom", group);
        if (bridge !== null) flap(c, b, bridge, yt + T, "top", group);
      }
      return;
    }
    default:
      return;
  }
  if (door !== "none" && c.doors === "hinged") hingedDoors(c, b, y0, top, group);
}

/** How deep a bay's carcass is above its lower part (an alcove unit's open shelves are set back). */
function upperDepth(c: Pick<Ctx, "D">, b: Pick<Bay, "type">): number {
  return b.type === "cupboard" ? Math.min(c.D, SIZES.upperDepth) : c.D;
}

/** A light strip under a bay's top (or its bridge), glowing with the item's light, and its wash on the back panel. */
function bayLight(c: Ctx, b: PlacedBay, y: number): void {
  if (!c.slots.has("lights")) c.slots.set("lights", { id: "lights", kind: "glow", name: { en: "Wardrobe lights" } });
  const xa = b.x0 + T;
  const xb = b.x1 - T;
  const zf = upperDepth(c, b);
  c.pen.box(xa + 0.02, xb - 0.02, y - 0.012, y - 0.004, zf - 0.07, zf - 0.045, { color: LED, bind: { slot: "lights", kind: "glow" } });
  // each band its own `amount` (a glow ignores it), so each keeps its own colour
  LED_WASH.forEach(([a, z, colour], k) => c.pen.box(xa + 0.03, xb - 0.03, y - 0.012 - z, y - 0.012 - a, 0.008, 0.01, { color: colour, bind: { slot: "lights", kind: "glow", amount: k + 1 } }));
}

// ------------------------------------------------------------------ the run

/** Stretches of consecutive bays that pass a test, as [x0, x1]. */
function stretches(bays: readonly PlacedBay[], ok: (b: PlacedBay) => boolean): [number, number][] {
  const out: [number, number][] = [];
  for (const b of bays) {
    if (!ok(b)) continue;
    const last = out[out.length - 1];
    if (last && Math.abs(last[1] - b.x0) < 1e-6) last[1] = b.x1;
    else out.push([b.x0, b.x1]);
  }
  return out;
}

/** Draws one run in a pen; returns the slots its live parts use. */
function drawRun(pen: Pen, plan: WardrobePlan, run: WRun, p: WardrobeParams, live: boolean, withSymbol: boolean): Map<string, PackSlot> {
  const rows = plan.rows[run.key];
  const slots = new Map<string, PackSlot>();
  if (!rows) return slots;
  const doors = effectiveDoors(p, run);
  const bays = placeBays(rows.bays, run.x0);
  const groups = doorGroups(run, rows.bays, p);
  // a slot for the lights, the rest for the doors: one each, or neighbours sharing one when there are more doors than slots
  const lights = live && rows.bays.some((b) => lit({ p, doors }, b));
  const avail = 8 - (lights ? 1 : 0);
  const c: Ctx = {
    pen,
    run,
    plan,
    p,
    doors,
    D: run.depth,
    F: run.front,
    contacts: live && p.contacts,
    slotOf: (g) => `door${(groups <= avail ? g : Math.floor((g * avail) / groups)) + 1}`,
    slots,
    leaf: 0,
    contents: p.contents,
    start: pen.b.partCount,
  };
  const top = (x: number) => carcassTop(c, x);
  const y0 = p.plinth;
  const D = c.D;
  const L = run.length;
  const front = (x0: number, x1: number, ya: number, yb: number, look: PartLook = frontLook(undefined)) => {
    const z = doors === "sliding" ? c.F - T : D;
    if (Math.abs(top(x0) - top(x1)) > 0.002 && yb > ya + 0.5) c.pen.sideZ([[x0, ya], [x1, ya], [x1, top(x1)], [x0, top(x0)]], z, z + T, look);
    else c.pen.box(x0, x1, ya, yb, z, z + T, look);
  };
  // the carcass under the bays that are not fillers: plinth, bottom, back, top boards and the sides between bays
  const solid = stretches(bays, (b) => b.type !== "filler");
  for (const [a, b] of solid) {
    if (y0 > 0.005) c.pen.box(a, b, 0, y0, 0.02, D - 0.05, { color: "dark" });
    c.pen.box(a, b, y0, y0 + T, 0, D, carcass);
    if (Math.abs(top(a) - top(b)) > 0.002) c.pen.sideZ([[a, y0 + T], [b, y0 + T], [b, top(b)], [a, top(a)]], 0, SIZES.back, carcass);
    else c.pen.box(a, b, y0 + T, top(a), 0, SIZES.back, carcass);
  }
  for (const b of bays) {
    if (b.type === "filler") continue;
    const du = upperDepth(c, b);
    if (Math.abs(top(b.x0) - top(b.x1)) > 0.002) c.pen.sideZ([[b.x0, top(b.x0) - T], [b.x1, top(b.x1) - T], [b.x1, top(b.x1)], [b.x0, top(b.x0)]], 0, du, carcass);
    else c.pen.box(b.x0, b.x1, top(b.x0) - T, top(b.x0), 0, du, carcass);
  }
  // the sides: at every edge of a carcass bay, as deep as the deeper bay beside it (an alcove unit's upper part is shallower)
  const edges = new Map<number, { left?: PlacedBay; right?: PlacedBay }>();
  for (const b of bays) {
    if (b.type === "filler") continue;
    const k0 = Math.round(b.x0 * 1e4);
    const k1 = Math.round(b.x1 * 1e4);
    edges.set(k0, { ...edges.get(k0), right: b });
    edges.set(k1, { ...edges.get(k1), left: b });
  }
  for (const [k, e] of edges) {
    const x = k / 1e4;
    const [xa, xb] = e.left && e.right ? [x - T / 2, x + T / 2] : e.right ? [x, x + T] : [x - T, x];
    const yTop = top(x);
    const low = Math.max(...[e.left, e.right].map((b) => (b?.type === "cupboard" ? Math.min(SIZES.cupboardTop, yTop) : 0)));
    const du = Math.max(...[e.left, e.right].filter((b): b is PlacedBay => !!b).map((b) => upperDepth(c, b)));
    if (low > 0 && du < D - 0.001) {
      c.pen.box(xa, xb, y0, low, 0, D, carcass);
      c.pen.box(xa, xb, low, yTop, 0, du, carcass);
    } else c.pen.box(xa, xb, y0, yTop, 0, D, carcass);
  }
  // the bays, their doors and lights
  let group = 0;
  for (const b of bays) {
    if (b.type === "filler") {
      // a filler: a front panel from the floor to the top, and a plinth behind it
      front(b.x0, b.x1, 0, top(b.x0), frontLook(b.colour));
      continue;
    }
    const hasDoor = doors === "hinged" && bayDoor(c, b) !== "none" && !(b.type === "drawers" && bayDoor(c, b) === "none");
    bay(c, b, y0 + T, top, hasDoor ? group : -1);
    if (hasDoor) group++;
    if (live && lit(c, b)) {
      const yt = Math.min(top(b.x0), top(b.x1)) - T;
      const y = b.type === "tv" && yt - (y0 + SIZES.tvBase) > 1.3 ? yt - SIZES.bridge : yt;
      bayLight(c, b, y);
    }
  }
  if (doors === "sliding") slidingDoors(c, top(run.x0));
  // the ends: a filler scribed to the wall, an end panel, the blind corner behind the return, or the gap at the return's end
  for (const [kind, x0, x1] of [[run.start, 0, run.x0], [run.end, run.x1, L]] as const) {
    if (x1 - x0 < 0.001) continue;
    if (kind === "wall" || kind === "butt") front(x0, x1, 0, top(x0));
    else if (kind === "free") c.pen.box(x0, x1, 0, topAt(plan, p, run, x0), 0, c.F, frontLook(undefined));
    else {
      if (y0 > 0.005) c.pen.box(x0, x1, 0, y0, 0.02, D - 0.05, { color: "dark" });
      c.pen.box(x0, x1, y0, top(x0), 0, D, carcass);
      front(x0, x1, y0, top(x0));
    }
  }
  // over the carcass: a filler up to the ceiling, or a cornice
  const level = !(p.slope !== "none" && run.key === "m");
  if (level && plan.toCeiling) {
    const z = doors === "sliding" ? c.F - T : D;
    c.pen.box(0, L, top(0), plan.height, z, z + T, frontLook(undefined));
    c.pen.box(0, L, top(0), plan.height, 0, z, carcass);
  } else if (level && p.cornice) {
    const xa = run.start === "free" ? -0.02 : 0;
    const xb = run.end === "free" ? L + 0.02 : L;
    const yc = top(0);
    c.pen.box(xa, xb, yc, yc + 0.045, 0, c.F + 0.02, { ...frontLook(undefined), edges: true });
    c.pen.box(xa - (xa < 0 ? 0.012 : 0), xb + (xb > L ? 0.012 : 0), yc + 0.045, yc + 0.06, 0, c.F + 0.032, frontLook(undefined));
  }
  if (withSymbol) symbol(c, bays);
  return slots;
}

/** The plan symbol: the outline, the bays, and each hinged door's swing (a sliding door's track). */
function symbol(c: Ctx, bays: readonly PlacedBay[]): void {
  const { pen, run } = c;
  const D = c.D;
  pen.rect(0, 0, run.length, c.F);
  for (const b of bays) if (b.index > 0) pen.line(b.x0, 0, b.x0, D);
  if (c.doors === "sliding") {
    pen.line(run.x0, D + 0.023, run.x1, D + 0.023);
    pen.line(run.x0, D + 0.057, run.x1, D + 0.057);
    return;
  }
  if (c.doors !== "hinged") return;
  for (const b of bays) {
    if (b.type === "filler" || b.type === "tv" || bayDoor(c, b) === "none") continue;
    const leaves = b.leaves ?? (b.x1 - b.x0 <= SIZES.maxLeaf + 0.001 ? 1 : 2);
    const edges = leaves === 1 ? [b.x0, b.x1] : [b.x0, (b.x0 + b.x1) / 2, b.x1];
    for (let k = 0; k < leaves; k++) {
      const hinge = leaves === 2 ? (k === 0 ? "left" : "right") : (b.x0 + b.x1) / 2 > run.length / 2 ? "right" : "left";
      const w = edges[k + 1] - edges[k];
      const hx = hinge === "left" ? edges[k] : edges[k + 1];
      const s = hinge === "left" ? 1 : -1;
      // the leaf open square to the run, and its swing as three chords
      pen.line(hx, c.F, hx, c.F + w);
      const pts: P2[] = [0, 1, 2, 3].map((i) => {
        const a = (i / 3) * (Math.PI / 2);
        return [hx + s * w * Math.cos(a), c.F + w * Math.sin(a)];
      });
      for (let i = 1; i < pts.length; i++) pen.line(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1]);
    }
  }
}

/** A colour a quarter darker (the plinth under the fronts). */
function darker(hex: string, k = 0.72): string {
  const n = parseInt(hex.slice(1), 16);
  const ch = (s: number) => Math.round(((n >> s) & 255) * k);
  return `#${[ch(16), ch(8), ch(0)].map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}

/** The item fields every piece shares: its colours by role and their names in the item panel. */
function itemFields(p: WardrobeParams): NonNullable<KitBuild["item"]> {
  return {
    colors: { front: p.frontColour, white: p.carcassColour, metal: p.handleColour, dark: darker(p.frontColour) },
    role_names: { front: "fronts", white: "carcass", metal: "handles", dark: "base" },
    ...(p.type === "sideboard" ? { surface: true } : {}),
  };
}

const round = (v: number): number => Math.round(v * 1000) / 1000;

/** The wardrobe: one piece per run, the whole as the picture, the summary and the rules. */
export function buildWardrobe(p: WardrobeParams, ctx: KitContext): KitBuild & { plan: WardrobePlan } {
  const plan = wardrobePlan(p, ctx);
  const live = p.lights !== "none" || p.contacts;
  const pieces: KitPiece[] = [];
  const main = plan.runs.find((r) => r.key === "m");
  const picture = new RecipeBuilder();
  for (const run of plan.runs) {
    const b = new RecipeBuilder();
    const slots = drawRun(new Pen(b), plan, run, p, live, true);
    const built = b.finish();
    const centre = built.centre ?? [0, 0];
    const at = runPoint(run, centre[0], centre[1]);
    const used = [...slots.values()].filter((s) => built.parts.some((q) => q.bind?.slot === s.id));
    const item: NonNullable<KitBuild["item"]> = { ...itemFields(p), ...(used.length ? { slots: used.slice(0, 8), electric: used.some((s) => s.id === "lights") } : {}) };
    pieces.push({ key: run.key === "m" ? "main" : "return", ...built, item, place: { x: round(at[0]), z: round(at[1]), rotation: turnFacing(run.n) } });
    const m = main && frameIn(main, run);
    if (m) drawRun(new Pen(picture, m), plan, run, p, live, false);
  }
  if (!picture.partCount) picture.box(0, 0.6, 0, 2, 0, 0.6, { color: "white" });
  const whole = picture.finish(2000);
  const hints: KitHint[] = wardrobeRules(plan, p);
  return { ...whole, symbol: [], item: itemFields(p), pieces, plan, summary: wardrobeSummary(plan, p), hints };
}
