// Doors, windows and garage doors whose leaves do not just swing: panels that slide behind each other or fold up, a leaf
// that goes into the wall or along a rail on it, a door in two halves, a sash that goes up or hangs from its top, glass
// slats, a pane that never opens, side-hinged and side-sliding garage doors, and a door with an arch. openings.ts calls it
// for an opening with an `action` (model.ts OPENING_ACTIONS) and draws everything else itself.

import { Color } from "three";
import { frameBars, inset, outlineOfHead, rectInside, shapeLow } from "../geometry/window-shape.ts";
import { leafCount, panesOf, type Opening, type OpeningAction, type Vec2 } from "../model.ts";
import type { OpeningInfo } from "./build.ts";
import { LOCK_COLOURS } from "../live-fx.ts";
import { type GeoBuffer, shade } from "./geo.ts";
import { boards, DOOR_ANGLE, footOf, type FramePaint, leafBoard, type LeafPaint, LOCK_TINT, lockBadge, OP, OPEN_WARM, type OpeningState, paneBars, panel, splitBox, UNLOCKED } from "./openings.ts";
import { sheet, slab, whole, type WindowPen } from "./shaped-window.ts";

type Tf = (x: number, n: number, y: number) => number[];

/** One opening to draw: where it is, its state, and the colours openings.ts found for it. */
export interface LeafJob {
  info: OpeningInfo;
  st: OpeningState;
  tf: Tf;
  /** The middle of the wall, from its axis. */
  mid: number;
  frames: GeoBuffer;
  glass: GeoBuffer;
  cut: number;
  bucket: number;
  frame: Color;
  top: Color;
  sash: Color;
  paint: FramePaint | null;
  leaf: LeafPaint;
  /** A door with the look of a front door. */
  front: boolean;
  /** Highlighted while closed, not while open. */
  markClosed: boolean;
}

const RAIL = 0.055;
const STILE = 0.055;
const clamp = (v: number | null | undefined) => Math.min(1, Math.max(0, v ?? 0));

/** Whether a leaf stands out in the warm colour. */
const warmOf = (j: LeafJob, open: number, from = 0.02): boolean => (j.markClosed ? !!j.st.sensed && open <= from : open > from && !j.st.rest);

const box = (j: LeafJob, tf: Tf, x0: number, x1: number, n0: number, n1: number, y0: number, y1: number, side: Color, top: Color, cut = j.cut) => splitBox(j.frames, tf, x0, x1, n0, n1, y0, y1, side, top, cut, j.bucket);

/** A framed pane from `u0` to `u1`: stiles, rails, its glazing bars and, down to the floor, its solid part. `from`: what lies before it is hidden. `bare`: glass begins or ends here, where another pane already stands (two behind each other glare). */
function glassLeaf(j: LeafJob, tf: Tf, u0: number, u1: number, n0: number, n1: number, y0: number, y1: number, warm: boolean, cut = j.cut, from = -Infinity, bare: { u?: number; y?: number } = {}): void {
  const side = warm ? shade(OPEN_WARM, 0.75) : j.sash;
  const top = warm ? shade(OPEN_WARM, 0.95) : j.top;
  const part = (a: number, b: number, c: number, d: number, m0 = n0, m1 = n1) => b > from && box(j, tf, Math.max(a, from), b, m0, m1, c, d, side, top, cut);
  part(u0, u0 + STILE, y0, y1);
  part(u1 - STILE, u1, y0, y1);
  const [a, b] = [u0 + STILE, u1 - STILE];
  part(a, b, y0, y0 + RAIL);
  part(a, b, y1 - RAIL, y1);
  const nm = (n0 + n1) / 2;
  const foot = j.info.sill < 0.1 ? footOf(j.info.opening, j.info.sill, y0 + RAIL, y1 - RAIL) : y0 + RAIL;
  if (foot > y0 + RAIL) {
    part(a, b, y0 + RAIL, foot - 0.05, nm - 0.01, nm + 0.01);
    part(a, b, foot - 0.05, foot);
  }
  const [ga, gy] = [Math.max(a, from, bare.u ?? a), Math.min(y1 - RAIL, bare.y ?? y1)];
  if (b > ga && gy > foot) panel(j.glass, tf, ga, b, nm, foot, gy, warm ? shade(OPEN_WARM, 0.16) : OP.GLASS, cut, j.bucket);
  const [cols, rows] = panesOf(j.info.opening);
  paneBars(cols, a, b, (x) => x - 0.011 > from && part(x - 0.011, x + 0.011, foot, y1 - RAIL, nm - 0.012, nm + 0.012));
  paneBars(rows, foot, y1 - RAIL, (y) => part(a, b, y - 0.011, y + 0.011, nm - 0.012, nm + 0.012));
}

/** A solid leaf in the door's colours, or a framed pane when the door is of glass. */
function doorLeaf(j: LeafJob, tf: Tf, u0: number, u1: number, n0: number, n1: number, y0: number, y1: number, warm: boolean, flip: boolean, from = -Infinity): void {
  if (j.info.opening.style === "glass") return glassLeaf(j, tf, u0, u1, n0, n1, y0, y1, warm, j.cut, from);
  const a = Math.max(u0, from);
  if (u1 > a + 1e-4) leafBoard(j.frames, tf, a, u1, n0, n1, y0, y1, warm ? orange() : j.leaf, flip, j.cut, j.bucket);
}
const orange = (): LeafPaint => {
  const face = { side: shade(OPEN_WARM, 0.7), top: shade(OPEN_WARM, 0.9) };
  return { room: face, out: face, two: false };
};

/** An upright pull on both faces of a leaf, its middle at `u`. */
function pull(j: LeafJob, tf: Tf, u: number, n0: number, n1: number, y: number, high: number): void {
  const [side, top] = [new Color(OP.HANDLE), new Color(OP.HANDLE_TOP)];
  for (const [a, b] of [[n1, n1 + 0.028], [n0 - 0.028, n0]]) box(j, tf, u - 0.012, u + 0.012, a, b, y - high / 2, y + high / 2, side, top);
}

/** The glow of an unlocked smart lock on the free edge, and the lock's badge over the pull. */
function lockMarks(j: LeafJob, tf: Tf, u: number, n0: number, n1: number, y0: number, y1: number, y: number): void {
  if (j.st.unlocked) box(j, tf, u - 0.022, u + 0.004, n0 - 0.006, n1 + 0.006, y0 + 0.02, y1 - 0.02, shade(UNLOCKED, 0.85), shade(UNLOCKED, 1));
  // (the badge sits on a leaf whose room side is 0)
  if (j.st.lock) lockBadge(j.frames, (x, n, h) => tf(x, n1 + n, h), u - 0.06, y, n1 - n0, j.st.lock, j.cut, j.bucket);
}

/** The fixed frame around the opening, `half` to each side of the middle; `low`: how high its lower bar is. */
function surround(j: LeafJob, fw: number, half: number, low = j.info.sill > 0.05 ? fw : 0.03): void {
  const { width: W, sill: S, top: T } = j.info;
  const [n0, n1] = [j.mid - half, j.mid + half];
  box(j, j.tf, 0, fw, n0, n1, S, T, j.frame, j.top);
  box(j, j.tf, W - fw, W, n0, n1, S, T, j.frame, j.top);
  box(j, j.tf, fw, W - fw, n0, n1, S, S + low, j.frame, j.top);
  box(j, j.tf, fw, W - fw, n0, n1, T - fw, T, j.frame, j.top);
}

/** The opening seen from one of its ends: u runs from there along it. */
const fromEnd = (j: LeafJob, atStart: boolean): Tf => (atStart ? j.tf : (u, n, y) => j.tf(j.info.width - u, n, y));

/** The sides the leaves go to, with how far each stands open; the second follows the first without a sensor of its own. */
function sidesOf(j: LeafJob): { tf: Tf; open: number }[] {
  const { hingeAtStart, opening: o } = j.info;
  const first = { tf: fromEnd(j, hingeAtStart), open: clamp(Math.max(j.st.open, o.type === "window" ? j.st.tilt : 0)) };
  if (o.leaves !== 2) return [first];
  return [first, { tf: fromEnd(j, !hingeAtStart), open: o.contact2 && o.contact2 !== "none" ? clamp(Math.max(j.st.open2 ?? 0, j.st.tilt2 ?? 0)) : first.open }];
}

/** Glass panels behind each other: the one at the end stands still, the others slide over to it. */
function slidingPanels(j: LeafJob): void {
  const { width: W, sill: S, top: T } = j.info;
  const sides = sidesOf(j);
  const n = Math.round(leafCount(j.info.opening) / sides.length);
  const pitch = Math.min(0.05, 0.16 / n);
  const thick = pitch * 0.84;
  const fw = 0.05;
  const half = (n * pitch) / 2 + 0.006;
  surround(j, fw, half);
  const [y0, y1] = [S + (S > 0.05 ? fw : 0.03), T - fw];
  const span = (W - 2 * fw) / sides.length;
  const wide = (span + (n - 1) * STILE) / n;
  const step = wide - STILE;
  for (const s of sides) {
    for (let i = 0; i < n; i++) {
      const u = fw + i * step * (1 - s.open);
      const n0 = j.mid - half + 0.006 + i * pitch;
      // its glass begins where the pane before it ends
      glassLeaf(j, s.tf, u, u + wide, n0, n0 + thick, y0, y1, i > 0 && warmOf(j, s.open), j.cut, -Infinity, i > 0 ? { u: fw + (i - 1) * step * (1 - s.open) + wide } : {});
      if (i < n - 1) continue;
      const y = S > 0.05 ? (y0 + y1) / 2 : S + 1.05;
      const high = S > 0.05 ? 0.14 : 0.4;
      // the pull stands in the free stile
      pull(j, s.tf, u + wide - STILE / 2, n0, n0 + thick, y, high);
      if (s === sides[0]) lockMarks(j, s.tf, u + wide, n0, n0 + thick, y0, y1, y + high / 2 + 0.05);
    }
  }
}

/** How far panels of this width fold up: until they lie against each other. */
const foldAngle = (wide: number, thick: number) => Math.min(1.46, Math.acos(Math.min(1, (1.25 * thick) / wide)));

/** Panels hinged to each other: they fold up like a concertina beside the end they hang at. */
function foldingPanels(j: LeafJob): void {
  const { width: W, sill: S, top: T, opening: o } = j.info;
  const door = o.type === "door";
  const sides = sidesOf(j);
  const n = Math.round(leafCount(o) / sides.length);
  const fw = door ? 0.022 : 0.05;
  const thick = door ? 0.032 : 0.046;
  if (!door) surround(j, fw, 0.04);
  const [y0, y1] = door ? [S + 0.012, T - 0.024] : [S + (S > 0.05 ? fw : 0.03), T - fw];
  const wide = (W - 2 * fw) / sides.length / n;
  const way = o.swing === "out" ? -1 : 1;
  for (const s of sides) {
    const a = s.open * foldAngle(wide, thick);
    const [c, k] = [Math.cos(a), Math.sin(a)];
    const warm = warmOf(j, s.open, door ? 0.9 : 0.02);
    for (let i = 0; i < n; i++) {
      // every other panel comes back to the line of the door
      const back = i % 2 === 1;
      const at = fw + i * wide * c;
      const out = back ? wide * k : 0;
      const turn = back ? -k : k;
      const tf: Tf = (u, m, y) => s.tf(at + u * c - m * turn, j.mid + way * (out + u * turn + m * c), y);
      const gap = 0.002;
      if (door) doorLeaf(j, tf, gap, wide - gap, -thick / 2, thick / 2, y0, y1, warm, way < 0);
      else glassLeaf(j, tf, gap, wide - gap, -thick / 2, thick / 2, y0, y1, warm);
      if (i < n - 1) continue;
      const y = S > 0.05 ? (y0 + y1) / 2 : S + 1.05;
      // the pull of a cupboard's folding door is a knob in the middle of the last fold
      pull(j, tf, door && back ? 0.06 : wide - STILE / 2, -thick / 2, thick / 2, y, door ? 0.03 : 0.2);
      if (s === sides[0]) lockMarks(j, tf, wide - gap, -thick / 2, thick / 2, y0, y1, y + 0.15);
    }
  }
}

/** A leaf that goes into the wall: only what stands in the opening is drawn. */
function pocketDoor(j: LeafJob): void {
  const { width: W, sill: S, top: T } = j.info;
  const sides = sidesOf(j);
  const wide = (W - 0.04) / sides.length;
  const t = 0.018;
  for (const s of sides) {
    // the pull's edge stays in reach
    const u = 0.02 - s.open * (wide - 0.07);
    doorLeaf(j, s.tf, u, u + wide, j.mid - t, j.mid + t, S + 0.01, T - 0.02, warmOf(j, s.open, 0.9), false, 0.02);
    const y = S + 1.05;
    pull(j, s.tf, u + wide - 0.03, j.mid - t, j.mid + t, y, 0.16);
    if (s === sides[0]) lockMarks(j, s.tf, u + wide, j.mid - t, j.mid + t, S, T - 0.02, y + 0.13);
  }
}

/** A leaf of boards on two hangers, along a rail on the wall over the opening. */
function barnDoor(j: LeafJob): void {
  const { width: W, sill: S, top: T, opening: o } = j.info;
  const sides = sidesOf(j);
  const wide = W / sides.length + (sides.length === 2 ? 0.05 : 0.1);
  const out = o.swing === "out";
  const face = out ? -j.info.faceOut : j.info.faceRoom;
  const way = out ? -1 : 1;
  const [metal, metalTop] = [shade(OP.FRAME, 0.55), shade(OP.FRAME_TOP, 0.55)];
  const high = T + 0.05;
  for (const s of sides) {
    // m: how far off the wall
    const tf: Tf = (u, m, y) => s.tf(u, face + way * m, y);
    const at = -0.05 - s.open * (wide - 0.02);
    const leafTf: Tf = (u, m, y) => tf(at + u, m, y);
    const paint = warmOf(j, s.open, 0.9) ? orange() : j.leaf;
    boards(j.frames, leafTf, 0, wide, 0.05, S + 0.015, high, paint, j.cut, j.bucket);
    // the ledges across the boards
    for (const y of [S + 0.08, (S + high) / 2 - 0.05, high - 0.18]) leafBoard(j.frames, leafTf, 0.02, wide - 0.02, 0.065, 0.085, y, y + 0.1, paint, way < 0, j.cut, j.bucket);
    const rail = high + 0.06;
    box(j, tf, -0.05 - wide, wide - 0.05, 0.03, 0.042, rail, rail + 0.04, metal, metalTop);
    for (const u of [wide * 0.16, wide * 0.84]) {
      box(j, leafTf, u - 0.02, u + 0.02, 0.085, 0.093, high - 0.2, rail + 0.05, metal, metalTop);
      box(j, leafTf, u - 0.035, u + 0.035, 0.045, 0.085, rail + 0.035, rail + 0.09, metal, metalTop);
    }
    const y = S + 1.05;
    box(j, leafTf, wide - 0.1, wide - 0.07, 0.085, 0.12, y - 0.15, y + 0.15, metal, metalTop);
    if (s === sides[0]) lockMarks(j, leafTf, wide, 0.03, 0.085, S, high, y + 0.2);
  }
}

/** A stable door: the upper half opens alone, by its own sensor, or both together. */
function stableDoor(j: LeafJob): void {
  const { width: W, sill: S, top: T, opening: o, hingeAtStart } = j.info;
  const way = o.swing === "out" ? -1 : 1;
  const face = way > 0 ? j.info.faceRoom : -j.info.faceOut;
  const thick = 0.045;
  const wide = W - 0.04;
  const split = S + Math.min(1.12, (T - S) * 0.53);
  // without any sensor the upper half stands open, so the door is seen for what it is
  const own = o.contact2 && o.contact2 !== "none";
  const linked = !!o.contact && o.contact !== "none";
  const low = linked || (!own && (j.st.sensed || j.st.rest)) ? clamp(j.st.open) : 0;
  const upper = own ? clamp(j.st.open2) : clamp(j.st.open);
  // an angle of its own is how far it stands open without a sensor too
  const angle = o.open_angle ? (Math.min(170, o.open_angle) * Math.PI) / 180 : DOOR_ANGLE;
  // the main sensor is not there, or does not answer: what follows it stands half open, and that is its whole angle
  const half = o.open_angle && !j.st.sensed && !j.st.rest ? 2 : 1;
  for (const [y0, y1, open, of] of [[S + 0.01, split - 0.004, low, half], [split + 0.004, T - 0.02, upper, own ? 1 : half]]) {
    const a = Math.min(1, open * of) * angle;
    const [c, k] = [Math.cos(a), Math.sin(a)];
    const tf: Tf = (u, n, y) => {
      const along = 0.02 + u * c - n * k;
      return j.tf(hingeAtStart ? along : W - along, face + way * (n * c + u * k), y);
    };
    const warm = warmOf(j, open, 0.9);
    const paint = warm ? orange() : j.leaf;
    leafBoard(j.frames, tf, 0, wide, -thick, 0, y0, y1, paint, way < 0, j.cut, j.bucket);
    // a raised border on both faces, and the ledge on the lower half
    const edge = (a0: number, a1: number, b0: number, b1: number) => leafBoard(j.frames, tf, a0, a1, -thick - 0.01, 0.01, b0, b1, paint, way < 0, j.cut, j.bucket);
    edge(0, 0.09, y0, y1);
    edge(wide - 0.09, wide, y0, y1);
    edge(0.09, wide - 0.09, y0, y0 + 0.09);
    edge(0.09, wide - 0.09, y1 - 0.09, y1);
    if (y0 < split - 0.1) leafBoard(j.frames, tf, 0.005, wide - 0.005, -thick - 0.03, 0.03, y1 - 0.03, y1, paint, way < 0, j.cut, j.bucket);
    const y = y0 < split - 0.1 ? y1 - 0.14 : y0 + 0.12;
    const [side, top] = [new Color(OP.HANDLE), new Color(OP.HANDLE_TOP)];
    for (const [n0, n1] of [[0.01, 0.05], [-thick - 0.05, -thick - 0.01]]) box(j, tf, wide - 0.15, wide - 0.05, n0, n1, y - 0.012, y + 0.012, side, top);
    if (y0 > S + 0.1) lockMarks(j, tf, wide, -thick, 0.01, y0, y1, y + 0.06);
  }
}

/** Two sashes one over the other; the lower one goes up behind the upper. */
function sashWindow(j: LeafJob): void {
  const { width: W, sill: S, top: T } = j.info;
  const fw = 0.05;
  surround(j, fw, 0.05);
  const [y0, y1] = [S + (S > 0.05 ? fw : 0.03), T - fw];
  const high = (y1 - y0 + RAIL) / 2;
  const open = clamp(Math.max(j.st.open, j.st.tilt));
  glassLeaf(j, j.tf, fw, W - fw, j.mid - 0.043, j.mid - 0.003, y1 - high, y1, false);
  const at = y0 + open * (high - RAIL) * 0.9;
  glassLeaf(j, j.tf, fw, W - fw, j.mid + 0.003, j.mid + 0.043, at, at + high, warmOf(j, open), j.cut, -Infinity, { y: y1 - high });
  const [side, top] = [new Color(OP.HANDLE), new Color(OP.HANDLE_TOP)];
  // the catch where the sashes meet, and two lifts below
  box(j, j.tf, W / 2 - 0.03, W / 2 + 0.03, j.mid + 0.01, j.mid + 0.036, at + high, at + high + 0.018, side, top);
  for (const x of [W * 0.3, W * 0.7]) box(j, j.tf, x - 0.03, x + 0.03, j.mid + 0.043, j.mid + 0.062, at + 0.02, at + 0.035, side, top);
}

/** How far a top-hung sash swings out (radians). */
const AWNING_ANGLE = 0.7;

/** A sash hinged at its top: its lower edge swings out. */
function awningWindow(j: LeafJob): void {
  const { width: W, sill: S, top: T } = j.info;
  const fw = 0.06;
  surround(j, fw, 0.035);
  const [y0, y1] = [S + (S > 0.05 ? fw : 0.03), T - fw];
  const open = clamp(Math.max(j.st.open, j.st.tilt));
  const a = open * AWNING_ANGLE;
  const [c, k] = [Math.cos(a), Math.sin(a)];
  const pivot = j.mid - 0.035;
  // m: outwards from the frame
  const tf: Tf = (u, m, y) => j.tf(u, pivot - (y1 - y) * k + m * c, y1 - (y1 - y) * c - m * k);
  glassLeaf(j, tf, fw, W - fw, -0.055, 0, y0, y1, warmOf(j, open), y1 - (y1 - j.cut + 0.055 * k) / c);
  box(j, j.tf, W / 2 - 0.012, W / 2 + 0.012, j.mid + 0.035, j.mid + 0.06, y0 + 0.01, y0 + 0.1, new Color(OP.HANDLE), new Color(OP.HANDLE_TOP));
}

/** One pane that never opens. */
function fixedWindow(j: LeafJob): void {
  const { width: W, sill: S, top: T } = j.info;
  const fw = 0.05;
  surround(j, fw, 0.035);
  const [y0, y1] = [S + (S > 0.05 ? fw : 0.03), T - fw];
  panel(j.glass, j.tf, fw, W - fw, j.mid, y0, y1, OP.GLASS, j.cut, j.bucket);
  const [cols, rows] = panesOf(j.info.opening);
  paneBars(cols, fw, W - fw, (x) => box(j, j.tf, x - 0.012, x + 0.012, j.mid - 0.012, j.mid + 0.012, y0, y1, j.frame, j.top));
  paneBars(rows, y0, y1, (y) => box(j, j.tf, fw, W - fw, j.mid - 0.012, j.mid + 0.012, y - 0.012, y + 0.012, j.frame, j.top));
}

/** The height of a glass slat, and how far it turns (radians). */
const BLADE = 0.13;
const BLADE_ANGLE = 1.3;

/** Glass slats over each other that turn together, in bays of about 0.9 m. */
function louvreWindow(j: LeafJob): void {
  const { width: W, sill: S, top: T } = j.info;
  const fw = 0.05;
  surround(j, fw, 0.04);
  const [y0, y1] = [S + (S > 0.05 ? fw : 0.03), T - fw];
  const open = clamp(Math.max(j.st.open, j.st.tilt));
  const warm = warmOf(j, open);
  const a = 0.12 + open * (BLADE_ANGLE - 0.12);
  const [c, k] = [Math.cos(a), Math.sin(a)];
  const bays = Math.max(1, Math.round((W - 2 * fw) / 0.9));
  const bay = (W - 2 * fw) / bays;
  for (let b = 1; b < bays; b++) box(j, j.tf, fw + b * bay - 0.02, fw + b * bay + 0.02, j.mid - 0.04, j.mid + 0.04, y0, y1, j.frame, j.top);
  const n = Math.max(1, Math.round((y1 - y0) / (BLADE - 0.015)));
  const pitch = (y1 - y0) / n;
  const half = pitch / 2 + 0.006;
  const [side, top] = warm ? [shade(OPEN_WARM, 0.75), shade(OPEN_WARM, 0.95)] : [j.sash, j.top];
  for (let i = 0; i < n; i++) {
    const at = y0 + (i + 0.5) * pitch;
    // the lower edge goes out, so rain runs off; a slat folds away with its wall as one
    const tf: Tf = (x, m, v) => j.tf(x, j.mid + v * k + m * c, at + v * c - m * k);
    const cut = at + half <= j.cut ? Infinity : -Infinity;
    for (let b = 0; b < bays; b++) {
      const [x0, x1] = [fw + b * bay + (b ? 0.02 : 0), fw + (b + 1) * bay - (b < bays - 1 ? 0.02 : 0)];
      panel(j.glass, tf, x0, x1, 0, -half, half, warm ? shade(OPEN_WARM, 0.16) : OP.GLASS, cut, j.bucket);
      for (const v of [-half, half]) box(j, tf, x0, x1, -0.004, 0.004, v - 0.004, v + 0.004, side, top, cut);
      for (const x of [x0, x1 - 0.014]) box(j, tf, x, x + 0.014, -0.006, 0.006, -half * 0.8, half * 0.8, side, top, cut);
    }
  }
}

/** Two leaves of boards that swing out of the garage. */
function sideHinged(j: LeafJob): void {
  const { width: W, sill: S, top: T } = j.info;
  const open = 1 - clamp(j.st.cover ?? 1);
  const wide = W / 2 - 0.024;
  const a = open * 1.6;
  const [c, k] = [Math.cos(a), Math.sin(a)];
  for (const atStart of [true, false]) {
    const end = fromEnd(j, atStart);
    const tf: Tf = (u, m, y) => end(0.02 + u * c + m * k, -j.info.faceOut - u * k + m * c, y);
    boards(j.frames, tf, 0, wide, 0.02, S + 0.015, T - 0.025, j.leaf, j.cut, j.bucket);
    for (const y of [S + 0.12, (S + T) / 2 - 0.06, T - 0.27]) leafBoard(j.frames, tf, 0.02, wide - 0.02, 0.034, 0.056, y, y + 0.12, j.leaf, false, j.cut, j.bucket);
    pull(j, tf, wide - 0.07, 0.004, 0.036, S + 1.05, 0.22);
  }
}

/** The width of a section of a side-sliding door. */
const SECTION = 0.45;

/** A door of upright sections that runs round the corner and along the side wall. */
function sideSliding(j: LeafJob): void {
  const { width: W, sill: S, top: T, hingeAtStart } = j.info;
  const open = 1 - clamp(j.st.cover ?? 1);
  const end = fromEnd(j, hingeAtStart);
  const plane = j.info.faceRoom + 0.03;
  const len = W - 0.04;
  const n = Math.max(2, Math.round(len / SECTION));
  const wide = len / n;
  // its way: along the opening, round a bend beside it, then into the garage
  const r = 0.1;
  const bend = (r * Math.PI) / 2;
  const at = (s: number): Vec2 => {
    if (s >= 0) return [0.02 + s, plane];
    if (s > -bend) return [0.02 - r * Math.sin(-s / r), plane + r - r * Math.cos(-s / r)];
    return [0.02 - r, plane + r + (-s - bend)];
  };
  for (let i = 0; i < n; i++) {
    const s0 = i * wide - open * (len - 0.06);
    const [p, q] = [at(s0), at(s0 + wide)];
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
    const [dx, dn] = [(q[0] - p[0]) / l, (q[1] - p[1]) / l];
    const tf: Tf = (u, m, y) => end(p[0] + dx * u - dn * m, p[1] + dn * u + dx * m, y);
    if (j.leaf.wood) boards(j.frames, tf, 0.004, l - 0.004, 0, S + 0.015, T - 0.02, j.leaf, j.cut, j.bucket);
    else leafBoard(j.frames, tf, 0.004, l - 0.004, -0.018, 0.018, S + 0.015, T - 0.02, j.leaf, false, j.cut, j.bucket);
    if (i === n - 1) pull(j, tf, l - 0.06, -0.018, 0.018, S + 1.05, 0.2);
  }
  // the rail over it, round the corner as far as the door went
  const end0 = -open * (len - 0.06);
  const stops = [len, 0, -bend / 3, (-2 * bend) / 3, -bend, end0].filter((s, i) => i < 2 || i === 5 || s > end0);
  for (let k = 1; k < stops.length; k++) {
    const [p, q] = [at(stops[k - 1]!), at(stops[k]!)];
    if (stops[k - 1]! - stops[k]! < 1e-4) continue;
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
    const [dx, dn] = [(q[0] - p[0]) / l, (q[1] - p[1]) / l];
    box(j, (u, m, y) => end(p[0] + dx * u - dn * m, p[1] + dn * u + dx * m, y), 0, l, -0.02, 0.02, T - 0.015, T + 0.025, new Color(OP.FRAME), new Color(OP.FRAME_TOP));
  }
}

const DRAW: Record<OpeningAction, (j: LeafJob) => void> = {
  slide: slidingPanels,
  fold: foldingPanels,
  pocket: pocketDoor,
  barn: barnDoor,
  stable: stableDoor,
  sash: sashWindow,
  awning: awningWindow,
  louvre: louvreWindow,
  fixed: fixedWindow,
  side_hinged: sideHinged,
  side_slide: sideSliding,
};

export function movingLeaves(j: LeafJob, action: OpeningAction): void {
  DRAW[action](j);
}

/** A door with an arch: its frame follows the head through the wall, and its leaf, or each of its two, is cut to it. */
export function archedDoor(j: LeafJob, pen: WindowPen): void {
  const { info, st } = j;
  const o: Opening = info.opening;
  const outline = outlineOfHead(info.head!, info.sill);
  // the frame says what the lock says, as a rectangular door's does
  const tint = st.lock ? LOCK_TINT[st.lock] : 0;
  const frame = tint ? j.frame.clone().lerp(shade(LOCK_COLOURS[st.lock!], 0.8), tint) : j.frame;
  const top0 = tint ? j.top.clone().lerp(shade(LOCK_COLOURS[st.lock!], 1), tint) : j.top;
  const by = (i: number) => (i === 0 ? 0.004 : 0.05);
  for (const bar of frameBars(outline, by)) slab(pen.frames, j.tf, bar, -info.faceOut - 0.012, info.faceRoom + 0.012, frame, top0, j.cut, j.bucket);
  const inner = inset(outline, (i) => (i === 0 ? 0.01 : 0.046));
  if (!inner.length) return;
  const xs = inner.map((p) => p[0]);
  const [left, right] = [Math.min(...xs), Math.max(...xs)];
  const middle = (left + right) / 2;
  if (o.leaves === 2)
    for (const atStart of [info.hingeAtStart, !info.hingeAtStart])
      archedLeaf(j, pen, rectInside(inner, atStart ? left : middle + 0.002, atStart ? middle - 0.002 : right, info.sill, info.top), atStart, atStart === info.hingeAtStart);
  else archedLeaf(j, pen, inner, info.hingeAtStart, true);
}

/** One leaf of it: `inner` is its outline in the wall, `main` the one that carries the lock. */
function archedLeaf(j: LeafJob, pen: WindowPen, inner: Vec2[], atStart: boolean, main: boolean): void {
  if (!inner.length) return;
  const { info, st } = j;
  const o: Opening = info.opening;
  const xs = inner.map((p) => p[0]);
  const [x0, x1] = [Math.min(...xs), Math.max(...xs)];
  const way = o.swing === "out" ? -1 : 1;
  const face = way > 0 ? info.faceRoom : -info.faceOut;
  const wide = x1 - x0;
  const thick = j.front ? 0.06 : 0.045;
  const open = clamp(main ? st.open : (st.open2 ?? 0));
  const a = o.open_angle ? (st.sensed || st.rest ? open : Math.min(1, open * 2)) * ((Math.min(170, o.open_angle) * Math.PI) / 180) : open * DOOR_ANGLE;
  const [c, k] = [Math.cos(a), Math.sin(a)];
  const tf: Tf = (u, n, y) => {
    const along = u * c - n * k;
    return j.tf(atStart ? x0 + along : x1 - along, face + way * (n * c + u * k), y);
  };
  // turned round for a leaf hinged at the end, with its bottom side first again
  const turned = inner.map((p): Vec2 => [x1 - p[0], p[1]]).reverse();
  const own = atStart ? inner.map((p): Vec2 => [p[0] - x0, p[1]]) : [...turned.slice(-2), ...turned.slice(0, -2)];
  const paint = warmOf(j, open, 0.9) ? orange() : j.leaf;
  const mid = -thick / 2;
  // each face in its own colour: the room's side is the one it lies flush with when it swings in
  const halves: [number, number, LeafPaint["room"]][] = paint.two ? [[mid, 0, way > 0 ? paint.room : paint.out], [-thick, mid, way > 0 ? paint.out : paint.room]] : [[-thick, 0, paint.room]];
  for (const [n0, n1, f] of halves) {
    if (o.style === "glass") for (const bar of frameBars(own, (i) => (i === 0 ? 0.12 : 0.07))) slab(pen.frames, tf, bar, n0, n1, f.side, f.top, j.cut, j.bucket);
    else slab(pen.frames, tf, whole(own), n0, n1, f.side, f.top, j.cut, j.bucket);
  }
  if (o.style === "glass") sheet(pen.glass, tf, inset(own, (i) => (i === 0 ? 0.12 : 0.07)), mid, OP.GLASS, j.cut, j.bucket);
  const y = info.sill + 1.05;
  const [side, top] = [new Color(OP.HANDLE), new Color(OP.HANDLE_TOP)];
  const high = j.front ? 0.3 : 0.012;
  const [u0, u1] = j.front ? [wide - 0.11, wide - 0.08] : [wide - 0.16, wide - 0.05];
  for (const [n0, n1] of [[0.004, 0.05], [-thick - 0.05, -thick - 0.004]]) box(j, tf, u0, u1, n0, n1, y - high, y + high, side, top);
  if (st.unlocked && main) box(j, tf, wide - 0.022, wide + 0.004, -thick - 0.006, 0.006, info.sill + 0.03, (o.leaves === 2 ? info.top - 0.08 : info.sill + shapeLow(o) - 0.03), shade(UNLOCKED, 0.85), shade(UNLOCKED, 1));
  if (st.lock && main) lockBadge(j.frames, tf, (u0 + u1) / 2, y + high + 0.07, thick, st.lock, j.cut, j.bucket);
}
