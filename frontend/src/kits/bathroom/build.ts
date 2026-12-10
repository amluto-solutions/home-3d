// The bathroom's recipes (#614): one item per wall (its tiles, the fittings standing along it and those hung on it),
// each placed along its wall, and the whole bathroom as one picture for the Kits page. UK sizes: baths 550 mm to the
// rim, basins and vanity tops 850, WC seats 420, shower trays 45 mm with 1950 mm glass. Live parts: the shower's head
// (its pump or water heater), the extractor fan's blades, a lit mirror, LED strips, the towel rail's lamp, the
// underfloor heating's thermostat and a leak sensor. Pure logic, no DOM.

import type { PackSlot } from "../../live-parts.ts";
import type { Vec2 } from "../../model.ts";
import type { KitBuild, KitContext, KitHint, KitPiece } from "../kit.ts";
import { frameIn, Pen as SharedPen } from "../pen.ts";
import { arc, RecipeBuilder, type P2, type PartLook } from "../recipe.ts";
import { turnFacing } from "../kitchen/layout.ts";
import { depthOf, fitType, heightOf, sizeOf, SIZES, tapsOf, type Fitting, type Tap } from "./fittings.ts";
import { CHROME, FRONT_WHITE, SANITARY_WHITE, TOP_WHITE, type BathroomParams } from "./params.ts";
import { bathroomPlan, placed, type BathroomPlan, type Placed, type WallPlan } from "./plan.ts";
import { wallPoint } from "./room.ts";
import { bathroomRules, bathroomSummary } from "./rules.ts";
import { tileRects } from "./tiles.ts";

const DARK = "#2b2f33";
const MIRROR = "#cfdde6";
const MIRROR_LIGHT = "#eef5f9";
const MIRROR_EDGE = "#93a6b2";
const LED = "#fff0d8";
const WATER = "#bfe6ff";
const LAMP = "#ff9a4a";
const FLOOR_WASH = "#d8c8a6";
const SHADOW = "#3a3f44";

/** The shared pen (pen.ts) with the shapes a bathroom also needs: plates, turned posts, bars and plan paths. */
class Pen extends SharedPen {
  /** The pen's turn (degrees from the builder's +x towards +z). */
  get turn(): number {
    return (Math.atan2(this.m[3], this.m[2]) * 180) / Math.PI;
  }

  /** A plan outline (x, z) pushed up from y0 to y1. */
  plate(pts: readonly P2[], y0: number, y1: number, look: PartLook): void {
    this.b.plate(pts.map(([x, z]) => this.at(x, z)), y0, y1, look);
  }

  /** An upright box of width w and depth d round a point, turned by `rot` degrees in the wall's frame. */
  post(x: number, z: number, w: number, d: number, y0: number, y1: number, look: PartLook, rot = 0): void {
    this.b.post(this.at(x, z), w, d, y0, y1, look, rot + this.turn);
  }

  bar(a: [number, number, number], b: [number, number, number], w: number, t: number, look: PartLook): void {
    const p = this.at(a[0], a[2]);
    const q = this.at(b[0], b[2]);
    this.b.bar([p[0], a[1], p[1]], [q[0], b[1], q[1]], w, t, look);
  }

  path(pts: readonly P2[]): void {
    this.b.path(pts.map(([x, z]) => this.at(x, z)));
  }
}

/** What a wall is drawn with. */
interface Ctx {
  pen: Pen;
  p: BathroomParams;
  wp: WallPlan;
  ceiling: number;
  live: boolean;
  slots: Set<string>;
  symbol: boolean;
}

const METAL: PartLook = { color: "metal" };
const GLASS: PartLook = { color: "glass", edges: "faint" };

/** A live look: bound to a slot (and the slot counted) when the bathroom's devices are linked, else plain. */
function live(c: Ctx, slot: string, colour: string, kind: "glow" | "blink" = "glow"): PartLook {
  if (!c.live) return { color: kind === "blink" ? "#7fae7f" : colour };
  c.slots.add(slot);
  return { color: colour, bind: { slot, kind } };
}

/** A rounded rectangle in plan (x, z), its corners `r` round, at most 20 points. */
function rounded(x0: number, x1: number, z0: number, z1: number, r: number): P2[] {
  const rr = Math.max(0.002, Math.min(r, (x1 - x0) / 2 - 0.001, (z1 - z0) / 2 - 0.001));
  return [
    ...arc([x1 - rr, z0 + rr], rr, -Math.PI / 2, 0, 4),
    ...arc([x1 - rr, z1 - rr], rr, 0, Math.PI / 2, 4),
    ...arc([x0 + rr, z1 - rr], rr, Math.PI / 2, Math.PI, 4),
    ...arc([x0 + rr, z0 + rr], rr, Math.PI, (3 * Math.PI) / 2, 4),
  ];
}

/**
 * The roles the furniture's fronts and tops are drawn in for the bathroom being drawn: their own colours ("paint" for
 * fronts, "wood" for tops) once they are changed, else the look's white. Fronts are not in "front": a pack item's white
 * parts take the front colour unless white has one of its own. A bowl's inside is a shade of the sanitaryware's own colour
 * (a pale blue suite has pale blue bowls), else the look's body colour.
 */
const roles = { front: "white", top: "white", glass: "metal", bowl: "body" };

function setRoles(p: BathroomParams): void {
  roles.front = p.frontColour !== FRONT_WHITE ? "paint" : "white";
  roles.top = p.topColour !== TOP_WHITE ? "wood" : "white";
  roles.glass = p.tapColour !== CHROME ? "pot" : "metal";
  roles.bowl = p.sanitaryColour !== SANITARY_WHITE ? darker(p.sanitaryColour, 0.86) : "body";
}

function bodyLook(f: Fitting, edges = true): PartLook {
  const t = fitType(f.type);
  return { color: f.colour ?? (t?.furniture ? roles.front : "white"), ...(edges ? { edges: "faint" as const } : {}) };
}

// ------------------------------------------------------------------ taps

/** A monobloc mixer standing at (x, z) on a top at y, its spout reaching `reach` into the room. */
function monoTap(c: Ctx, x: number, z: number, y: number, tall = false, reach = 0.11): void {
  const h = tall ? 0.28 : 0.15;
  c.pen.cyl(x, z, 0.022, y, y + 0.02, METAL);
  c.pen.cyl(x, z, 0.015, y + 0.02, y + h, METAL);
  c.pen.bar([x, y + h - 0.01, z], [x, y + h - 0.03, z + reach], 0.022, 0.016, METAL);
  c.pen.box(x - 0.006, x + 0.006, y + h - 0.005, y + h + 0.012, z - 0.05, z, METAL);
}

/** A pair of pillar taps either side of `x`. */
function pillarTaps(c: Ctx, x: number, z: number, y: number, apart = 0.16): void {
  for (const dx of [-apart / 2, apart / 2]) {
    c.pen.cyl(x + dx, z, 0.018, y, y + 0.08, METAL);
    c.pen.ball(x + dx - 0.024, x + dx + 0.024, y + 0.075, y + 0.105, z - 0.024, z + 0.024, METAL);
  }
}

/** A mixer on the wall over a basin or a bath: its plate, its spout and its lever. */
function wallTap(c: Ctx, x: number, y: number, reach: number): void {
  c.pen.box(x - 0.06, x + 0.06, y - 0.03, y + 0.03, 0.008, 0.016, METAL);
  c.pen.bar([x, y, 0.016], [x, y - 0.01, reach], 0.024, 0.018, METAL);
  c.pen.box(x - 0.008, x + 0.008, y + 0.03, y + 0.09, 0.03, 0.045, METAL);
}

/** A slide rail with a hand shower on the wall at x (for a bath with a shower or a shower). */
function riser(c: Ctx, x: number, y0: number, y1: number): void {
  c.pen.box(x - 0.012, x + 0.012, y0, y1, 0.03, 0.05, METAL);
  for (const y of [y0, y1]) c.pen.box(x - 0.02, x + 0.02, y - 0.02, y + 0.02, 0.008, 0.05, METAL);
  c.pen.ball(x - 0.05, x + 0.05, y1 - 0.18, y1 - 0.08, 0.05, 0.08, METAL);
}

/** The shower's controls on the wall behind it at x: an electric shower (its unit, lamp and hand shower) or a bar mixer with a fixed head. */
function showerControls(c: Ctx, x: number, kind: Tap | null, headZ: number): void {
  if (kind === "electric") {
    c.pen.box(x - 0.12, x + 0.12, 1.22, 1.56, 0.008, 0.1, { color: "white", edges: true });
    c.pen.ball(x - 0.035, x + 0.035, 1.38, 1.45, 0.1, 0.12, { color: "#8a9096" });
    c.pen.box(x - 0.05, x + 0.05, 1.27, 1.3, 0.1, 0.104, live(c, "shower", LAMP));
    riser(c, x + 0.25, 1.0, 1.95);
    c.pen.cyl(x + 0.25, 0.065, 0.06, 1.75, 1.758, live(c, "shower", WATER));
    return;
  }
  // a thermostatic bar mixer, a rail with its hand shower, and a fixed head on an arm from the wall
  c.pen.box(x - 0.17, x + 0.17, 1.06, 1.12, 0.02, 0.07, METAL);
  for (const dx of [-0.17, 0.17]) c.pen.ball(x + dx - 0.035, x + dx + 0.035, 1.055, 1.125, 0.02, 0.09, METAL);
  riser(c, x + 0.3, 1.15, 1.9);
  // the riser up to a 250 mm head at about 2.1 m on a short wall arm, its face a little inside the tray
  c.pen.box(x - 0.012, x + 0.012, 1.12, 2.13, 0.025, 0.05, METAL);
  c.pen.bar([x, 2.13, 0.04], [x, 2.13, headZ], 0.02, 0.02, METAL);
  c.pen.cyl(x, headZ, 0.125, 2.1, 2.115, METAL);
  c.pen.cyl(x, headZ, 0.11, 2.097, 2.1, live(c, "shower", WATER));
}

// ------------------------------------------------------------------ baths

/** The end of a bath that the taps go to: the end against a wall (or the next fitting), else its left. */
function tapEnd(c: Ctx, f: Placed): "left" | "right" {
  const atLeft = f.x0 < 0.02 || placed(c.wp, "floor").some((o) => o !== f && Math.abs(o.x1 - f.x0) < 0.002 && !fitType(o.type)?.flex);
  const atRight = f.x1 > c.wp.wall.length - 0.02;
  return atLeft || !atRight ? "left" : "right";
}

function bath(c: Ctx, f: Placed): void {
  const look = bodyLook(f);
  const s = sizeOf(f) / 1000;
  const top = SIZES.bathTop;
  const { x0, x1 } = f;
  const taps = tapsOf(f);
  const end = tapEnd(c, f);
  const xe = end === "left" ? x0 : x1;
  const dir = end === "left" ? 1 : -1;
  if (f.type === "bath_free") {
    // a freestanding bath: a rounded tub off the wall on a plinth, its rim a little higher at the ends
    const z0 = SIZES.freeOff;
    const z1 = z0 + s;
    c.pen.plate(rounded(x0 + 0.04, x1 - 0.04, z0 + 0.04, z1 - 0.04, 0.25), 0, 0.05, { color: SHADOW });
    c.pen.plate(rounded(x0, x1, z0, z1, 0.32), 0.05, 0.6, look);
    c.pen.plate(rounded(x0 + 0.07, x1 - 0.07, z0 + 0.07, z1 - 0.07, 0.26), 0.6, 0.603, { color: roles.bowl });
    const xt = xe + dir * 0.05;
    if (taps === "floor") {
      c.pen.cyl(xt - dir * 0.12, (z0 + z1) / 2, 0.035, 0, 0.02, METAL);
      c.pen.cyl(xt - dir * 0.12, (z0 + z1) / 2, 0.02, 0.02, 0.95, METAL);
      c.pen.bar([xt - dir * 0.12, 0.93, (z0 + z1) / 2], [xt + dir * 0.12, 0.88, (z0 + z1) / 2], 0.026, 0.02, METAL);
    } else if (taps === "wall") wallTap(c, (x0 + x1) / 2, 0.85, z0 + 0.16);
    else monoTap(c, xt + dir * 0.06, (z0 + z1) / 2, 0.6, true, 0);
    if (c.symbol) c.pen.path([...rounded(x0, x1, z0, z1, 0.32), rounded(x0, x1, z0, z1, 0.32)[0]]);
    return;
  }
  // the tub's outline in plan: straight, P-shaped (wider at its tap end, where the shower is) or a corner bath
  let outline: P2[];
  let inner: P2[];
  if (f.type === "bath_p") {
    // the wide end (the shower's) is s deep for 550 mm, then curves in to 700 mm by a metre from its end
    const n = 0.7;
    const curve = Array.from({ length: 6 }, (_, k) => {
      const t = k / 5;
      return [xe + dir * (1.0 - 0.45 * t), n + (s - n) * Math.sin((t * Math.PI) / 2)] as P2;
    });
    outline = end === "left" ? [[x0, 0], [x1, 0], [x1, n], ...curve, [x0, s]] : [[x0, 0], [x1, 0], [x1, s], ...curve.reverse(), [x0, n]];
    outline = dedupe(outline);
    inner = rounded(x0 + 0.08, x1 - 0.08, 0.08, n - 0.06, 0.2);
  } else if (f.type === "bath_corner") {
    const w = x1 - x0;
    const k = 0.5;
    const left = f.corner !== "right";
    outline = left ? [[x0, 0], [x1, 0], [x1, k], [x0 + k, w], [x0, w]] : [[x0, 0], [x1, 0], [x1, w], [x1 - k, w], [x0, k]];
    const cx = left ? x0 + 0.42 * w : x1 - 0.42 * w;
    inner = rounded(cx - 0.3 * w, cx + 0.3 * w, 0.1, 0.1 + 0.58 * w, 0.25);
  } else {
    outline = [[x0, 0], [x1, 0], [x1, s], [x0, s]];
    inner = rounded(x0 + 0.08, x1 - 0.08, 0.08, s - 0.08, 0.2);
  }
  // its panel on a recessed plinth, its rim and the tub's inside
  c.pen.plate(outline.map(([x, z]) => [x, Math.min(z, Math.max(0.05, z - 0.05))] as P2), 0, 0.05, { color: SHADOW });
  c.pen.plate(outline, 0.05, top - 0.04, look);
  c.pen.plate(outline, top - 0.04, top, { color: "white", edges: "faint" });
  c.pen.plate(inner, top, top + 0.003, { color: roles.bowl });
  // its taps at the end
  const xt = xe + dir * 0.09;
  const zt = f.type === "bath_corner" ? 0.12 : Math.min(s, 0.7) / 2;
  const tx = f.type === "bath_corner" ? (f.corner === "right" ? x1 - 0.5 : x0 + 0.5) : xt;
  if (taps === "pillar") pillarTaps(c, tx, f.type === "bath_corner" ? zt : zt, top, 0.18);
  else {
    pillarTaps(c, tx, zt, top, 0.2);
    c.pen.bar([tx, top + 0.07, zt], [tx + (f.type === "bath_corner" ? 0 : dir * 0.12), top + 0.05, f.type === "bath_corner" ? zt + 0.12 : zt], 0.03, 0.022, METAL);
  }
  // a shower over it: a rail and a hand shower on the wall at the tap end, and a glass screen on the rim
  if (taps === "shower" || f.type === "bath_p") {
    const xr = xe + dir * 0.35;
    riser(c, xr, 1.05, 1.95);
    c.pen.cyl(xr - dir * 0.1, 0.035, 0.012, top, 1.05, METAL);
    const zs = (f.type === "bath_p" ? s : s) - 0.06;
    const xs0 = xe + dir * 0.02;
    const xs1 = xe + dir * (f.type === "bath_p" ? 0.85 : 0.8);
    c.pen.box(Math.min(xs0, xs1), Math.max(xs0, xs1), top + 0.005, top + 1.45, zs - 0.004, zs + 0.004, GLASS);
    c.pen.box(Math.min(xs0, xs1), Math.max(xs0, xs1), top + 1.44, top + 1.46, zs - 0.008, zs + 0.008, METAL);
    if (f.type === "bath_p") c.pen.post(xs1 + dir * 0.13, zs - 0.1, 0.32, 0.008, top + 0.005, top + 1.45, GLASS, dir * 45);
  }
  if (c.symbol) {
    c.pen.path([...outline, outline[0]]);
    c.pen.path([...inner, inner[0]]);
  }
}

function dedupe(pts: P2[]): P2[] {
  return pts.filter((p, i) => {
    const q = pts[(i + pts.length - 1) % pts.length];
    return Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-4;
  });
}

// ------------------------------------------------------------------ showers

function shower(c: Ctx, f: Placed): void {
  const look = bodyLook(f);
  const { x0, x1 } = f;
  const w = x1 - x0;
  const s = f.type === "sh_quad" || f.type === "sh_square" ? w : sizeOf(f) / 1000;
  const tray = f.type === "sh_walkin" ? 0.03 : SIZES.tray;
  const top = tray + SIZES.screen;
  const L = c.wp.wall.length;
  const taps = tapsOf(f);
  if (f.type === "sh_quad") {
    // a quadrant: the tray and curved glass round from the corner
    const left = f.corner !== "right";
    const cx = left ? x0 : x1;
    const a0 = left ? 0 : Math.PI / 2;
    const a1 = left ? Math.PI / 2 : Math.PI;
    const ring: P2[] = left ? [[x0, 0], [x1, 0], ...arc([x0, 0], w, 0, Math.PI / 2, 8).slice(1, -1), [x0, w]] : [[x0, 0], [x1, 0], [x1, w], ...arc([x1, 0], w, Math.PI / 2, Math.PI, 8).slice(1, -1)];
    c.pen.plate(ring, 0, tray, look);
    // the curved glass: short straight panes along the tray's edge, with a frame on top
    const pane = arc([cx, 0], w - 0.03, a0, a1, 6);
    for (let i = 1; i < pane.length; i++) {
      const [ax, az] = pane[i - 1];
      const [bx, bz] = pane[i];
      const len = Math.hypot(bx - ax, bz - az);
      const rot = (Math.atan2(bz - az, bx - ax) * 180) / Math.PI;
      c.pen.post((ax + bx) / 2, (az + bz) / 2, len + 0.004, 0.008, tray, top, GLASS, rot);
      if (i === 3 || i === 4) c.pen.post((ax + bx) / 2, (az + bz) / 2, 0.02, 0.05, tray + 0.9, tray + 1.2, METAL, rot);
    }
    c.pen.cyl(left ? x0 + 0.3 * w : x1 - 0.3 * w, 0.3 * w, 0.045, tray, tray + 0.003, METAL);
    showerControls(c, left ? x0 + 0.45 * w : x1 - 0.45 * w, taps, 0.3 * w);
    if (c.symbol) {
      c.pen.path([...ring, ring[0]]);
      c.pen.line(cx, 0, left ? x1 - 0.2 : x0 + 0.2, w - 0.2);
    }
    return;
  }
  c.pen.box(x0, x1, 0, tray, 0, s, look);
  c.pen.cyl((x0 + x1) / 2, s * 0.5, 0.045, tray, tray + 0.003, METAL);
  // the side panels where the tray is not against a wall: its ends, and its front (a door, or a fixed panel for a walk-in)
  const freeLeft = x0 > 0.02;
  const freeRight = x1 < L - 0.02;
  if (f.type === "sh_walkin") {
    // a fixed screen along the front from the wall end, open at the other end, with a stay to the wall
    const fromLeft = !freeLeft || freeRight;
    const len = Math.min(w - 0.5, Math.max(0.7, w * 0.62));
    const a = fromLeft ? x0 : x1 - len;
    const b = fromLeft ? x0 + len : x1;
    c.pen.box(a, b, tray, top, s - 0.01, s - 0.002, GLASS);
    const xs = fromLeft ? b - 0.02 : a + 0.02;
    c.pen.bar([xs, top - 0.05, s - 0.006], [xs, top - 0.05, 0], 0.018, 0.018, METAL);
    if ((fromLeft && freeLeft) || (!fromLeft && freeRight)) c.pen.box(fromLeft ? x0 : x1 - 0.008, fromLeft ? x0 + 0.008 : x1, tray, top, 0, s, GLASS);
    // a slot drain across the open end
    c.pen.box(fromLeft ? x1 - 0.12 : x0 + 0.06, fromLeft ? x1 - 0.06 : x0 + 0.12, tray, tray + 0.003, 0.08, s - 0.08, METAL);
  } else {
    c.pen.box(x0 + 0.01, x1 - 0.01, tray, top, s - 0.012, s - 0.004, GLASS);
    c.pen.box(x0 + 0.01, x1 - 0.01, top - 0.02, top, s - 0.016, s, METAL);
    // the door's handle
    const xh = freeRight || !freeLeft ? x1 - 0.12 : x0 + 0.12;
    c.pen.box(xh - 0.01, xh + 0.01, tray + 0.85, tray + 1.25, s, s + 0.03, METAL);
    if (freeLeft) c.pen.box(x0, x0 + 0.008, tray, top, 0, s - 0.004, GLASS);
    if (freeRight) c.pen.box(x1 - 0.008, x1, tray, top, 0, s - 0.004, GLASS);
  }
  showerControls(c, (x0 + x1) / 2, taps, Math.min(0.19, s / 2));
  if (c.symbol) {
    c.pen.rect(x0, 0, x1, s);
    c.pen.line(x0, 0, x1, s);
    c.pen.line(x0, s, x1, 0);
  }
}

// ------------------------------------------------------------------ WCs and basins

/** A WC pan (lid down) from the wall at z0 out to z1, round x; `hung`: off the floor. */
function pan(c: Ctx, f: Placed, x: number, z0: number, z1: number, hung: boolean): void {
  const look = bodyLook({ ...f, type: "wc_cc" });
  if (!hung) c.pen.post(x, z0 + 0.13, 0.17, 0.22, 0, 0.26, look);
  else c.pen.box(x - 0.16, x + 0.16, 0.24, 0.32, z0, z0 + 0.14, look);
  c.pen.ball(x - 0.18, x + 0.18, hung ? 0.26 : 0.2, 0.4, z0, z1, look);
  c.pen.box(x - 0.17, x + 0.17, 0.33, 0.4, z0, z0 + 0.12, look);
  c.pen.ball(x - 0.185, x + 0.185, 0.395, 0.43, z0 + 0.02, z1 + 0.005, { color: "white", edges: "faint" });
  if (c.symbol) {
    c.pen.circle(x, (z0 + z1) / 2 + 0.04, 0.17);
    c.pen.rect(x - 0.18, z0, x + 0.18, z0 + 0.12);
  }
}

/** A cistern housing or a frame's boxing on the wall (a back-to-wall unit, a wall-hung WC's frame) with its flush button. */
function housing(c: Ctx, x0: number, x1: number, y1: number, look: PartLook, flush: "top" | "front"): void {
  c.pen.box(x0, x1, y1 > 0.9 ? 0 : 0.08, y1, 0, 0.2, look);
  if (y1 <= 0.9) {
    c.pen.box(x0 + 0.01, x1 - 0.01, 0, 0.08, 0, 0.17, { color: "dark" });
    c.pen.box(x0, x1, y1, y1 + 0.025, 0, 0.22, { color: roles.top, edges: "faint" });
  }
  const xm = (x0 + x1) / 2;
  if (flush === "top") c.pen.cyl(xm, 0.1, 0.03, y1 + 0.025, y1 + 0.032, METAL);
  else c.pen.box(xm - 0.12, xm + 0.12, y1 - 0.2, y1 - 0.05, 0.2, 0.206, METAL);
  if (c.symbol) c.pen.rect(x0, 0, x1, 0.2);
}

function wc(c: Ctx, f: Placed): void {
  const { x0, x1 } = f;
  const x = (x0 + x1) / 2;
  if (f.type === "wc_cc") {
    const look = bodyLook(f);
    c.pen.box(x - 0.19, x + 0.19, 0.42, 0.78, 0.015, 0.19, look);
    c.pen.box(x - 0.2, x + 0.2, 0.78, 0.8, 0.01, 0.2, look);
    c.pen.cyl(x, 0.1, 0.025, 0.8, 0.806, METAL);
    pan(c, f, x, 0.17, 0.65, false);
    if (c.symbol) c.pen.rect(x - 0.19, 0, x + 0.19, 0.19);
    return;
  }
  if (f.type === "wc_btw") {
    housing(c, x0, x1, SIZES.basinTop, bodyLook(f), "top");
    pan(c, f, x, 0.2, 0.72, false);
    return;
  }
  // wall-hung: a boxing round its frame, tiled like the wall, the flush plate on its front
  housing(c, x0, x1, 1.0, { color: c.wp.tiles.colour ?? "accent", edges: "faint" }, "front");
  pan(c, f, x, 0.2, 0.72, true);
}

/** A bowl seen from above in a top at y (a darker oval), and its waste. */
function bowl(c: Ctx, x0: number, x1: number, z0: number, z1: number, y: number): void {
  c.pen.plate(rounded(x0, x1, z0, z1, Math.min(x1 - x0, z1 - z0) / 2.2), y, y + 0.003, { color: roles.bowl });
  c.pen.cyl((x0 + x1) / 2, (z0 + z1) / 2 + 0.02, 0.022, y + 0.003, y + 0.004, METAL);
}

/** The basin's taps behind a bowl at x. */
function basinTaps(c: Ctx, f: Fitting, x: number, z: number, y: number, tall = false): void {
  const t = tapsOf(f);
  if (t === "pillar") pillarTaps(c, x, z, y);
  else if (t === "wall") wallTap(c, x, y + (tall ? 0.28 : 0.2), z + 0.15);
  else monoTap(c, x, z, y, tall);
}

/** Doors and drawers on a unit's front at z, from x0 to x1 and y0 to y1, with bar handles. */
function fronts(c: Ctx, f: Fitting, x0: number, x1: number, y0: number, y1: number, z: number, drawers: boolean): void {
  const look: PartLook = { color: f.colour ?? roles.front, edges: "faint" };
  const g = 0.0015;
  const w = x1 - x0;
  if (drawers && y1 - y0 > 0.3) {
    const m = y0 + (y1 - y0) * 0.45;
    for (const [a, b] of [[m, y1], [y0, m]] as const) {
      c.pen.box(x0 + g, x1 - g, a + g, b - g, z, z + 0.018, look);
      c.pen.box((x0 + x1) / 2 - Math.min(0.12, w * 0.3), (x0 + x1) / 2 + Math.min(0.12, w * 0.3), b - 0.05, b - 0.038, z + 0.018, z + 0.036, METAL);
    }
    return;
  }
  const doors = w > 0.55 ? 2 : 1;
  for (let k = 0; k < doors; k++) {
    const a = x0 + (w / doors) * k;
    const b = a + w / doors;
    c.pen.box(a + g, b - g, y0 + g, y1 - g, z, z + 0.018, look);
    const xh = doors === 2 ? (k ? a + 0.04 : b - 0.04) : b - 0.04;
    c.pen.box(xh - 0.006, xh + 0.006, y1 - 0.2, y1 - 0.06, z + 0.018, z + 0.036, METAL);
  }
}

/** The light strip under a wall-hung unit and its glow on the floor under it (dim while off: its shadow). */
function underLight(c: Ctx, x0: number, x1: number, y: number, z: number): void {
  if (!c.p.leds) return;
  c.pen.box(x0 + 0.03, x1 - 0.03, y - 0.008, y, z - 0.06, z - 0.035, live(c, "leds", LED));
  c.pen.box(x0 + 0.02, x1 - 0.02, 0.001, 0.003, 0.02, z + 0.05, live(c, "leds", FLOOR_WASH));
}

function basin(c: Ctx, f: Placed): void {
  const { x0, x1 } = f;
  const w = x1 - x0;
  const d = depthOf(f);
  const top = SIZES.basinTop;
  const x = (x0 + x1) / 2;
  const look = bodyLook(f);
  switch (f.type) {
    case "basin_ped":
    case "basin_semi":
    case "basin_cloak": {
      const ceramic = bodyLook({ ...f, type: "basin_ped" });
      c.pen.plate(rounded(x0, x1, 0, d, 0.06), top - 0.13, top, ceramic);
      bowl(c, x0 + 0.07, x1 - 0.07, 0.11, d - 0.05, top);
      if (f.type === "basin_ped") c.pen.post(x, d * 0.45, 0.17, 0.2, 0, top - 0.13, ceramic);
      else if (f.type === "basin_semi") c.pen.post(x, 0.12, 0.2, 0.22, top - 0.36, top - 0.13, ceramic);
      basinTaps(c, f, x, 0.07, top);
      if (c.symbol) {
        c.pen.rect(x0, 0, x1, d);
        c.pen.circle(x, d * 0.55, Math.min(w, d) * 0.32);
      }
      return;
    }
    case "counter": {
      // a wall-hung top with a shelf under it and a bowl standing on it
      c.pen.box(x0, x1, top - 0.05, top - 0.02, 0, d, { color: f.colour ?? roles.top, edges: "faint" });
      c.pen.box(x0, x1, 0.35, 0.37, 0, d - 0.04, { color: f.colour ?? roles.top, edges: "faint" });
      const r = Math.min(0.2, w / 2 - 0.05);
      const bx = w >= 1 ? x0 + w * 0.6 : x;
      c.pen.cyl(bx, d * 0.55, r, top - 0.02, top + 0.11, { color: "white", edges: "faint" });
      c.pen.cyl(bx, d * 0.55, r - 0.015, top + 0.11, top + 0.112, { color: roles.bowl });
      basinTaps(c, f, bx, 0.07, top - 0.02, true);
      underLight(c, x0, x1, 0.35, d - 0.04);
      if (c.symbol) {
        c.pen.rect(x0, 0, x1, d);
        c.pen.circle(bx, d * 0.55, r);
      }
      return;
    }
    default: {
      // a vanity unit: floor-standing on a plinth or hung on the wall, a ceramic top with one bowl or two
      const hung = f.type === "vanity_hung";
      const y0 = hung ? 0.35 : 0.1;
      c.pen.box(x0, x1, y0, top - 0.04, 0, d - 0.02, look);
      if (!hung) c.pen.box(x0 + 0.01, x1 - 0.01, 0, 0.1, 0, d - 0.07, { color: "dark" });
      fronts(c, f, x0, x1, y0, top - 0.045, d - 0.02, w >= 0.8 && f.type !== "vanity2");
      c.pen.box(x0, x1, top - 0.04, top, 0, d + 0.01, { color: "white", edges: "faint" });
      const bowls = f.type === "vanity2" ? [x0 + w * 0.27, x0 + w * 0.73] : [x];
      for (const bx of bowls) {
        const bw = Math.min(0.46, w / bowls.length - 0.1);
        bowl(c, bx - bw / 2, bx + bw / 2, 0.11, d - 0.05, top);
        basinTaps(c, f, bx, 0.065, top);
      }
      if (hung) underLight(c, x0, x1, y0, d - 0.02);
      if (c.symbol) {
        c.pen.rect(x0, 0, x1, d);
        for (const bx of bowls) c.pen.circle(bx, d * 0.55, Math.min(0.2, w / bowls.length / 2 - 0.05));
      }
    }
  }
}

/** A WC and a vanity in one fitted run: a back-to-wall WC at its left, a vanity unit at its right, one top over both. */
function combo(c: Ctx, f: Placed): void {
  const { x0, x1 } = f;
  const look = bodyLook(f);
  const xw = x0 + 0.5;
  housing(c, x0, xw, SIZES.basinTop - 0.025, look, "top");
  pan(c, f, x0 + 0.25, 0.2, 0.72, false);
  const d = 0.46;
  c.pen.box(xw, x1, 0.1, SIZES.basinTop - 0.04, 0, d - 0.02, look);
  c.pen.box(xw + 0.01, x1 - 0.01, 0, 0.1, 0, d - 0.07, { color: "dark" });
  fronts(c, f, xw, x1, 0.1, SIZES.basinTop - 0.045, d - 0.02, x1 - xw >= 0.55);
  c.pen.box(xw, x1, SIZES.basinTop - 0.04, SIZES.basinTop, 0, d + 0.01, { color: "white", edges: "faint" });
  const bx = (xw + x1) / 2;
  bowl(c, bx - 0.2, bx + 0.2, 0.11, d - 0.05, SIZES.basinTop);
  basinTaps(c, f, bx, 0.065, SIZES.basinTop);
  if (c.symbol) c.pen.rect(xw, 0, x1, d);
}

// ------------------------------------------------------------------ furniture, rail, the wall

function unit(c: Ctx, f: Placed): void {
  const { x0, x1 } = f;
  const d = SIZES.unitDepth;
  const tall = f.type === "tall";
  const y1 = tall ? SIZES.tallHeight : SIZES.basinTop;
  c.pen.box(x0, x1, 0.1, y1 - (tall ? 0 : 0.025), 0, d - 0.02, bodyLook(f));
  c.pen.box(x0 + 0.01, x1 - 0.01, 0, 0.1, 0, d - 0.06, { color: "dark" });
  fronts(c, f, x0, x1, 0.1, y1 - (tall ? 0.005 : 0.03), d - 0.02, !tall && x1 - x0 >= 0.5);
  if (!tall) c.pen.box(x0, x1, y1 - 0.025, y1, 0, d, { color: roles.top, edges: "faint" });
  if (c.symbol) {
    c.pen.rect(x0, 0, x1, d);
    if (tall) {
      c.pen.line(x0, 0, x1, d);
      c.pen.line(x0, d, x1, 0);
    }
  }
}

function rail(c: Ctx, f: Placed): void {
  const { x0, x1 } = f;
  const [y0, y1] = heightOf(f, c.ceiling);
  const look: PartLook = { color: f.colour ?? "metal" };
  for (const x of [x0 + 0.02, x1 - 0.02]) {
    c.pen.cyl(x, 0.06, 0.016, y0, y1, look);
    c.pen.box(x - 0.008, x + 0.008, y0 + 0.05, y0 + 0.07, 0, 0.06, look);
    c.pen.box(x - 0.008, x + 0.008, y1 - 0.07, y1 - 0.05, 0, 0.06, look);
  }
  const n = Math.max(4, Math.round((y1 - y0 - 0.06) / 0.075));
  for (let k = 0; k <= n; k++) {
    const y = y0 + 0.03 + ((y1 - y0 - 0.06) * k) / n;
    // a gap a third of the way up, for a towel to hang over
    if (n > 8 && (k === Math.round(n * 0.4) || k === Math.round(n * 0.4) + 1)) continue;
    c.pen.box(x0 + 0.02, x1 - 0.02, y - 0.011, y + 0.011, 0.05, 0.072, look);
  }
  // the element's lamp, lit while it is on
  c.pen.box(x1 - 0.035, x1 - 0.005, y0 - 0.06, y0 - 0.03, 0.05, 0.08, live(c, "rail", LAMP));
  c.pen.box(x1 - 0.04, x1, y0 - 0.08, y0 - 0.02, 0.02, 0.05, { color: "white" });
  if (c.symbol) c.pen.line(x0, 0.06, x1, 0.06);
}

/** A mirror's glass from z0 to z1: chrome or silver-blue (glossy), a darker bevel round it, and with silver-blue glass a light streak across it. */
function mirrorFace(c: Ctx, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): void {
  const e = 0.012;
  c.pen.box(x0, x1, y0, y1, z0, z1 - 0.002, { color: roles.glass === "metal" ? "dark" : MIRROR_EDGE });
  c.pen.box(x0 + e, x1 - e, y0 + e, y1 - e, z1 - 0.002, z1, { color: roles.glass });
  // the streak: two thin bands rising to the right over the upper half, as light catches a mirror
  const w = x1 - x0 - 2 * e;
  const h = y1 - y0 - 2 * e;
  // (chrome glass shows the sky in the realistic look on its own; a streak in an own colour would turn warm there)
  if (w < 0.15 || h < 0.25 || c.p.tapColour === CHROME) return;
  const band = (a: number, t: number) => {
    const bx = x0 + e + w * a;
    const by = y0 + e + h * 0.45;
    const run = Math.min(w * 0.35, h * 0.45);
    c.pen.sideZ([[bx, by], [bx + t, by], [bx + t + run, by + run], [bx + run, by + run]], z1, z1 + 0.001, { color: MIRROR_LIGHT });
  };
  band(0.12, Math.min(0.05, w * 0.08));
  band(0.3, Math.min(0.02, w * 0.04));
}

function wallItem(c: Ctx, f: Placed): void {
  const { x0, x1 } = f;
  const [y0, y1] = heightOf(f, c.ceiling);
  switch (f.type) {
    case "mirror":
    case "mirror_lit": {
      mirrorFace(c, x0, x1, y0, y1, 0.004, 0.02);
      if (f.type === "mirror_lit") {
        // a frosted band round its edge that lights
        const k = 0.035;
        const look = live(c, "mirror", LED);
        c.pen.box(x0 + k, x1 - k, y1 - k - 0.02, y1 - k, 0.02, 0.022, look);
        c.pen.box(x0 + k, x1 - k, y0 + k, y0 + k + 0.02, 0.02, 0.022, look);
        c.pen.box(x0 + k, x0 + k + 0.02, y0 + k + 0.02, y1 - k - 0.02, 0.02, 0.022, look);
        c.pen.box(x1 - k - 0.02, x1 - k, y0 + k + 0.02, y1 - k - 0.02, 0.02, 0.022, look);
      }
      return;
    }
    case "mirror_cab": {
      const d = 0.14;
      c.pen.box(x0, x1, y0, y1, 0, d - 0.018, bodyLook(f));
      const doors = x1 - x0 > 0.5 ? 2 : 1;
      const w = (x1 - x0) / doors;
      for (let k = 0; k < doors; k++) mirrorFace(c, x0 + w * k + 0.002, x0 + w * (k + 1) - 0.002, y0 + 0.002, y1 - 0.002, d - 0.018, d);
      c.pen.box(x0 + 0.03, x1 - 0.03, y0 - 0.006, y0, 0.03, d - 0.04, live(c, "mirror", LED));
      return;
    }
    case "shelf":
      c.pen.box(x0, x1, y0 + 0.012, y1, 0, 0.12, GLASS);
      for (const x of [x0 + 0.06, x1 - 0.06]) c.pen.box(x - 0.012, x + 0.012, y0, y0 + 0.012, 0, 0.1, METAL);
      return;
    case "wall_unit":
      c.pen.box(x0, x1, y0, y1, 0, 0.2, bodyLook(f));
      fronts(c, f, x0, x1, y0, y1, 0.2, false);
      underLight(c, x0, x1, y0, 0.2);
      return;
    case "fan":
      fan(c, (x0 + x1) / 2, (y0 + y1) / 2);
      return;
  }
}

/** An extractor fan high on the wall: a square fascia, a dark grille and blades that turn while it runs. */
function fan(c: Ctx, x: number, y: number): void {
  const h = 0.085;
  c.pen.box(x - h, x + h, y - h, y + h, 0.004, 0.028, { color: "white", edges: "faint" });
  const oct = (r: number): P2[] => Array.from({ length: 8 }, (_, k) => [x + r * Math.cos((k * Math.PI) / 4 + Math.PI / 8), y + r * Math.sin((k * Math.PI) / 4 + Math.PI / 8)] as P2);
  c.pen.sideZ(oct(0.062), 0.028, 0.03, { color: DARK });
  const blade: PartLook = c.live ? { color: "#e8eaec", bind: { slot: "fan", kind: "spin", axis: "z" } } : { color: "#e8eaec" };
  if (c.live) c.slots.add("fan");
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2;
    const pts: P2[] = [
      [x + 0.012 * Math.cos(a - 0.9), y + 0.012 * Math.sin(a - 0.9)],
      [x + 0.055 * Math.cos(a - 0.25), y + 0.055 * Math.sin(a - 0.25)],
      [x + 0.058 * Math.cos(a + 0.2), y + 0.058 * Math.sin(a + 0.2)],
      [x + 0.012 * Math.cos(a + 0.7), y + 0.012 * Math.sin(a + 0.7)],
    ];
    c.pen.sideZ(pts, 0.03, 0.034, blade);
  }
  c.pen.sideZ(oct(0.016), 0.03, 0.036, blade);
}

/** The underfloor heating's thermostat on the wall beside the door, its display lit while it heats. */
function thermostat(c: Ctx, x: number): void {
  c.pen.box(x - 0.043, x + 0.043, 1.36, 1.446, 0.002, 0.016, { color: "white", edges: "faint" });
  c.pen.box(x - 0.03, x + 0.03, 1.39, 1.43, 0.016, 0.018, live(c, "ufh", LAMP));
}

/** A leak sensor on the floor beside a fitting: its light shows dry or wet. */
function leakSensor(c: Ctx, x: number, z: number): void {
  c.pen.cyl(x, z, 0.035, 0, 0.022, { color: "white", edges: "faint" });
  c.pen.cyl(x, z, 0.01, 0.022, 0.025, live(c, "leak", "#7fae7f", "blink"));
}

/** The tiles on a wall: a thin layer round its doors and windows, a trim along their top edge. */
function tiles(c: Ctx, plan: BathroomPlan): number {
  const look: PartLook = { color: c.wp.tiles.colour ?? "accent", edges: "faint" };
  const rects = tileRects(plan, c.wp);
  for (const r of rects) {
    c.pen.box(r.x0, r.x1, r.y0, r.y1, 0, 0.008, look);
    if (r.y1 < plan.room.ceiling - 0.02) c.pen.box(r.x0, r.x1, r.y1 - 0.008, r.y1, 0.008, 0.011, METAL);
  }
  return rects.length;
}

// ------------------------------------------------------------------ walls, pieces and the picture

/** Draws one wall's tiles and fittings; whether it drew anything, and the slots its live parts use. */
function drawWall(pen: Pen, plan: BathroomPlan, wp: WallPlan, p: BathroomParams, symbol: boolean): { slots: Set<string>; any: boolean } {
  setRoles(p);
  const c: Ctx = { pen, p, wp, ceiling: plan.room.ceiling, live: p.live, slots: new Set(), symbol };
  let any = tiles(c, plan) > 0;
  const floor = placed(wp, "floor").filter((f) => !fitType(f.type)?.flex);
  for (const f of floor) {
    any = true;
    const t = fitType(f.type)!;
    if (f.type === "combo") combo(c, f);
    else if (t.kind === "bath") bath(c, f);
    else if (t.kind === "shower") shower(c, f);
    else if (t.kind === "wc") wc(c, f);
    else if (t.kind === "basin") basin(c, f);
    else if (t.kind === "rail") rail(c, f);
    else unit(c, f);
  }
  for (const f of placed(wp, "wall").filter((f) => !fitType(f.type)?.flex)) {
    any = true;
    wallItem(c, f);
  }
  // the thermostat beside the bathroom's first door, the leak sensor beside the WC (or the bath)
  const door = plan.room.swings[0] ?? null;
  const doorWall = door ? door.wall : plan.room.walls.find((w) => w.openings.some((o) => o.kind === "door"))?.index ?? 0;
  if (p.ufh && wp.wall.index === doorWall) {
    const o = wp.wall.openings.find((g) => g.kind === "door");
    const x = o ? (o.s1 + 0.2 < wp.wall.length ? o.s1 + 0.15 : o.s0 - 0.15) : 0.3;
    thermostat(c, x);
    any = true;
  }
  if (p.leak) {
    const all = plan.walls.flatMap((w) => placed(w, "floor").map((f) => ({ f, w })));
    const target = all.find((x) => fitType(x.f.type)?.kind === "wc") ?? all.find((x) => ["bath", "basin"].includes(fitType(x.f.type)?.kind ?? ""));
    if (target && target.w === wp) {
      const f = target.f;
      const x = f.type === "combo" ? f.x0 + 0.55 : f.x1 + 0.06 < wp.wall.length - 0.05 ? f.x1 + 0.06 : f.x0 - 0.06;
      leakSensor(c, x, 0.12);
      any = true;
    }
  }
  return { slots: c.slots, any };
}

const SLOT_DEFS: Record<string, PackSlot> = {
  shower: { id: "shower", kind: "power", name: { en: "Shower" } },
  fan: { id: "fan", kind: "fan", name: { en: "Extractor fan" } },
  mirror: { id: "mirror", kind: "glow", name: { en: "Mirror light" } },
  leds: { id: "leds", kind: "glow", name: { en: "LED strip" } },
  rail: { id: "rail", kind: "power", name: { en: "Towel rail" } },
  ufh: { id: "ufh", kind: "power", name: { en: "Underfloor heating" } },
  leak: { id: "leak", kind: "status", name: { en: "Leak sensor" } },
};

/** A colour a quarter darker (the plinth under the fronts). */
function darker(hex: string, k = 0.72): string {
  const n = parseInt(hex.slice(1), 16);
  const ch = (s: number) => Math.round(((n >> s) & 255) * k);
  return `#${[ch(16), ch(8), ch(0)].map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}

/** The item fields every piece shares: its colours by role and their names in the item panel. */
function itemFields(p: BathroomParams): NonNullable<KitBuild["item"]> {
  return {
    // a role keeps the look's own colour while its colour is the default (white, chrome: right in every look, where an
    // own light colour turns warm in the realistic one); fronts and tops in their own roles (see `roles`). The mirror
    // glass is chrome ("metal": a sheen and the sky in it in the realistic look) with the default taps, else silver-blue
    // ("pot"), so black or brass taps do not colour the mirrors.
    colors: {
      ...(p.sanitaryColour !== SANITARY_WHITE ? { white: p.sanitaryColour } : {}),
      ...(p.frontColour !== FRONT_WHITE ? { paint: p.frontColour } : {}),
      ...(p.topColour !== TOP_WHITE ? { wood: p.topColour } : {}),
      ...(p.tapColour !== CHROME ? { metal: p.tapColour, pot: MIRROR } : {}),
      accent: p.tileColour,
      dark: darker(p.frontColour),
    },
    role_names: { white: "main", paint: "fronts", wood: "top", metal: "details", accent: "panels", dark: "base", pot: "glass" },
  };
}

const round = (v: number): number => Math.round(v * 1000) / 1000;

/** The pen matrix that puts wall `w`'s frame into the `main` wall's (pen.ts). */
function wallIn(main: WallPlan["wall"], w: WallPlan["wall"]): [number, number, number, number, number, number] | null {
  return frameIn({ origin: main.p0, ex: main.ex, n: main.n }, { origin: w.p0, ex: w.ex, n: w.n });
}

/** The bathroom: one piece per wall it fits, the whole of it as the picture, the summary and the rules. */
export function buildBathroom(p: BathroomParams, ctx: KitContext): KitBuild & { plan: BathroomPlan } {
  const plan = bathroomPlan(p, ctx);
  const pieces: KitPiece[] = [];
  const main = plan.room.walls[0];
  const picture = new RecipeBuilder();
  for (const wp of plan.walls) {
    const b = new RecipeBuilder();
    const { slots, any } = drawWall(new Pen(b), plan, wp, p, true);
    if (!any) continue;
    const built = b.finish();
    const centre = built.centre ?? [0, 0];
    const at = wallPoint(wp.wall, centre[0], centre[1]);
    const used = [...slots].filter((s) => built.parts.some((q) => q.bind?.slot === s)).map((s) => SLOT_DEFS[s]);
    const item: NonNullable<KitBuild["item"]> = { ...itemFields(p), ...(used.length ? { slots: used, electric: true } : {}) };
    pieces.push({ key: `w${wp.wall.index + 1}`, ...built, item, place: { x: round(at[0]), z: round(at[1]), rotation: turnFacing(wp.wall.n) } });
    const m = main && wallIn(main, wp.wall);
    if (m) drawWall(new Pen(picture, m), plan, wp, p, false);
  }
  if (main) floorOutline(picture, plan, main);
  if (!picture.partCount) picture.box(0, 0.6, 0, 0.85, 0, 0.45, { color: "white" });
  const whole = picture.finish(4000);
  const hints: KitHint[] = bathroomRules(plan, p);
  return { ...whole, symbol: [], item: itemFields(p), pieces, plan, summary: bathroomSummary(plan, p), hints };
}

/** The room's floor and the foot of its walls under the picture, for scale. */
function floorOutline(b: RecipeBuilder, plan: BathroomPlan, main: WallPlan["wall"]): void {
  const to = (q: Vec2): P2 => {
    const d: Vec2 = [q[0] - main.p0[0], q[1] - main.p0[1]];
    return [d[0] * main.ex[0] + d[1] * main.ex[1], d[0] * main.n[0] + d[1] * main.n[1]];
  };
  const pts = plan.room.outline.map(to);
  if (pts.length < 3 || pts.length > 24) return;
  b.plate(pts, 0, 0.004, { color: "#cfcac2" });
  for (let i = 0; i < pts.length; i++) {
    const [x0, z0] = pts[i];
    const [x1, z1] = pts[(i + 1) % pts.length];
    if (Math.abs(x1 - x0) < 1e-3) b.box(x0 - 0.06, x0, 0, 0.06, Math.min(z0, z1), Math.max(z0, z1), { color: "#e9e4da" });
    else if (Math.abs(z1 - z0) < 1e-3) b.box(Math.min(x0, x1), Math.max(x0, x1), 0, 0.06, z0 - 0.06, z0, { color: "#e9e4da" });
  }
}
