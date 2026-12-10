// The stair kit's layout (#596): where every step of a stair lies in plan and how high, worked out from its parameters.
// A stair is walked up as a "turtle": flights of straight treads, landings and winders that turn it left or right, from
// the foot (at z = 0, climbing towards -z) to the floor above. Pure maths, no parts: build.ts turns the layout into a
// recipe, rules.ts checks it. All lengths in metres.

import type { P2 } from "../recipe.ts";

export type StairShape = "straight" | "landing" | "l" | "u" | "foot" | "spiral" | "alternating" | "floating";
export const STAIR_SHAPES: readonly StairShape[] = ["straight", "landing", "l", "u", "foot", "spiral", "alternating", "floating"];

/** What the layout needs of the parameters. */
export interface LayoutInput {
  shape: StairShape;
  /** The way the stair turns as you climb (L, U, winders at the foot, spiral). */
  turn: "left" | "right";
  /** L and U: a landing or winders at the turn. */
  turnWith: "landing" | "winders";
  /** Treads before the turn or the mid landing; 0: about half way. */
  before: number;
  rise: number;
  /** Number of risers; 0: worked out from the rise. */
  risers: number;
  width: number;
  going: number;
  nosing: number;
  /** Depth of a mid or half landing; 0: as deep as the stair is wide. */
  landing: number;
  /** U: the gap between the two flights. */
  gap: number;
  /** Spiral: the overall diameter. */
  diameter: number;
}

/** One step: its outline in plan (with its nosing), the height of its top and the line its riser stands on. */
export interface Step {
  ring: P2[];
  top: number;
  kind: "tread" | "landing" | "winder";
  /** The front edge (where the riser stands, behind the nosing), from the climber's left to right. */
  front: [P2, P2];
  /** The back edge, left to right (where the next step's riser stands). */
  back: [P2, P2];
  /** The flight it belongs to (-1: a landing or winder). */
  flight: number;
  /** Alternating treads: the side it is on. */
  half?: "left" | "right";
}

/** A straight run of treads: a string and a balustrade follow it on each side. */
export interface Flight {
  /** The left corner at the front of its first riser. */
  start: P2;
  /** Walking direction and the climber's right (unit vectors in plan). */
  dir: P2;
  right: P2;
  /** Treads in it, and the advance per tread. */
  count: number;
  going: number;
  /** The height its first riser starts from (the floor or a landing), and the riser height. */
  base: number;
  rise: number;
  /** Index into steps of its first tread. */
  first: number;
  /** The last flight: it arrives at the floor above. */
  last: boolean;
  /** Its left and right side end at a turn on that side (the inner side of a landing or winders after it). */
  turnAfter?: "left" | "right";
  turnBefore?: "left" | "right";
}

/** A landing or a set of winders that turns the stair: the newel post stands at its inner corner. */
export interface Turn {
  kind: "quarter" | "half" | "winders" | "mid";
  side: "left" | "right";
  /** The inner corner(s): where the newel posts stand. */
  newels: P2[];
  /** The outline of the whole turn (square, or the half landing). */
  ring: P2[];
  /** Its outer edges as a path, start to end of the turn, with the height of the step top at each point. */
  outer: [P2, number][];
  top: number;
  /** Index into steps of its first step (a landing, or the first winder). */
  first: number;
  /** The turtle as the turn is entered and left (#613): the left corner of the edge, the heading and the climber's right. */
  enter: Turtle;
  leave: Turtle;
}

/** Where the climber is: the left corner of the front edge of the next step, the heading and the climber's right. */
export interface Turtle {
  at: P2;
  dir: P2;
  right: P2;
}

export interface Spiral {
  centre: P2;
  outer: number;
  column: number;
  /** Angle of each tread in radians (signed: + turns right), and where the first one starts. */
  step: number;
  start: number;
}

export interface StairLayout {
  steps: Step[];
  flights: Flight[];
  turns: Turn[];
  /** The walking line, foot to top (in plan). */
  walk: P2[];
  /** The edge the stair arrives at the floor above, left to right, and the way it heads there. */
  arrive: { a: P2; b: P2; dir: P2 };
  /** Riser height and count, the total rise. */
  riser: number;
  risers: number;
  rise: number;
  width: number;
  spiral?: Spiral;
}

/** The riser count for a rise: the fewest risers of at most 200 mm (a comfortable domestic stair), at least 2. */
export function riserCount(rise: number, asked = 0): number {
  if (asked >= 2) return Math.round(asked);
  return Math.max(2, Math.ceil(rise / 0.2 - 1e-9));
}

const add = (a: P2, b: P2, k = 1): P2 => [a[0] + b[0] * k, a[1] + b[1] * k];
const neg = (a: P2): P2 => [-a[0], -a[1]];
/** The climber's right of a heading (heading -z: right is +x). */
const rightOf = (h: P2): P2 => [-h[1], h[0]];

/** Treads needed by the turn pieces of a shape (a landing counts as one, a set of winders as three). */
function turnSteps(p: LayoutInput): number {
  switch (p.shape) {
    case "landing":
      return 1;
    case "l":
      return p.turnWith === "winders" ? 3 : 1;
    case "foot":
      return 3;
    case "u":
      return p.turnWith === "winders" ? 6 + (p.gap >= 0.05 ? 1 : 0) : 1;
    default:
      return 0;
  }
}

/** The stair's layout: every step, flight and turn. */
export function stairLayout(p: LayoutInput): StairLayout {
  const n = riserCount(p.rise, p.risers);
  const R = p.rise / n;
  if (p.shape === "spiral") return spiralLayout(p, n, R);
  const W = p.width;
  const G = p.shape === "alternating" ? p.going / 2 : p.going;
  const treads = n - 1;
  const steps: Step[] = [];
  const flights: Flight[] = [];
  const turns: Turn[] = [];
  const walk: P2[] = [];
  const nose = p.shape === "alternating" ? 0 : p.nosing;
  // the turtle: the left corner of the front edge of the next step, the heading and the climber's right
  let O: P2 = [-W / 2, 0];
  let h: P2 = [0, -1];
  let r: P2 = rightOf(h);
  let level = 0;
  let pendingTurn: "left" | "right" | undefined;
  walk.push(add(O, r, W / 2));

  const flight = (count: number, last: boolean, going = G) => {
    if (count <= 0 && !last) return;
    const G = going;
    const f: Flight = { start: O, dir: h, right: r, count: Math.max(0, count), going: G, base: level * R, rise: R, first: steps.length, last, ...(pendingTurn ? { turnBefore: pendingTurn } : {}) };
    pendingTurn = undefined;
    for (let j = 0; j < count; j++) {
      level++;
      const a = O;
      const b = add(O, r, W);
      const c = add(b, h, G);
      const d = add(a, h, G);
      // the nosing reaches over the riser in front of it
      const ring: P2[] = [add(a, h, -nose), add(b, h, -nose), c, d];
      const step: Step = { ring, top: level * R, kind: "tread", front: [a, b], back: [d, c], flight: flights.length };
      if (p.shape === "alternating") {
        // paddles: the left foot's tread, then the right foot's, each a little over half the width
        const half = level % 2 === 1 ? "left" : "right";
        const share = 0.56;
        const s0 = half === "left" ? 0 : W * (1 - share);
        const s1 = half === "left" ? W * share : W;
        step.ring = [add(add(O, r, s0), h, -0.01), add(add(O, r, s1), h, -0.01), add(add(O, r, s1), h, G * 2 - 0.01), add(add(O, r, s0), h, G * 2 - 0.01)];
        step.half = half;
      }
      steps.push(step);
      O = d;
    }
    flights.push(f);
    walk.push(add(O, r, W / 2));
  };

  /** A mid landing straight ahead. */
  const midLanding = (depth: number) => {
    const enter: Turtle = { at: O, dir: h, right: r };
    const first = steps.length;
    level++;
    const a = O;
    const b = add(O, r, W);
    const c = add(b, h, depth);
    const d = add(a, h, depth);
    steps.push({ ring: [add(a, h, -nose), add(b, h, -nose), c, d], top: level * R, kind: "landing", front: [a, b], back: [d, c], flight: -1 });
    O = d;
    turns.push({ kind: "mid", side: p.turn, newels: [], ring: [a, b, c, d], outer: [], top: level * R, first, enter, leave: { at: O, dir: h, right: r } });
    walk.push(add(O, r, W / 2));
  };

  /** A quarter landing or three winders in a W × W square, turning to `side`. */
  const quarter = (side: "left" | "right", winders: boolean) => {
    const enter: Turtle = { at: O, dir: h, right: r };
    const first = steps.length;
    const A = O;
    const B = add(O, r, W);
    const C = add(B, h, W);
    const D = add(A, h, W);
    const right = side === "right";
    const pivot = right ? B : A;
    // e0: from the pivot along the entry edge, e1: along the exit edge
    const e0 = right ? neg(r) : r;
    const e1 = h;
    const top0 = level;
    if (!winders) {
      level++;
      steps.push({ ring: [add(A, h, -nose), add(B, h, -nose), C, D], top: level * R, kind: "landing", front: [A, B], back: right ? [C, B] : [A, D], flight: -1 });
    } else {
      for (let i = 0; i < 3; i++) {
        level++;
        const a0 = (i * Math.PI) / 6;
        const a1 = ((i + 1) * Math.PI) / 6;
        const local = winderPiece(W, a0, a1, nose, i === 0);
        const ring = local.map(([x, y]) => add(add(pivot, e0, x), e1, y));
        const reach = (a: number): P2 => {
          const t = W / Math.max(Math.cos(a), Math.sin(a));
          return add(add(pivot, e0, t * Math.cos(a)), e1, t * Math.sin(a));
        };
        // the front edge from the climber's left to right: for a right turn the pivot is on the right
        const f0 = reach(a0);
        const f1 = reach(a1);
        steps.push({ ring: right ? ring : ring.reverse(), top: level * R, kind: "winder", front: right ? [f0, pivot] : [pivot, f0], back: right ? [f1, pivot] : [pivot, f1], flight: -1 });
      }
    }
    // the outer edges, from where the entry edge meets them round to the exit
    const outerPath: P2[] = right ? [A, D, C] : [B, C, D];
    const heights = winders ? [top0 + 1, top0 + 2, top0 + 3] : [top0 + 1, top0 + 1, top0 + 1];
    const turn: Turn = { kind: winders ? "winders" : "quarter", side, newels: [pivot], ring: [A, B, C, D], outer: outerPath.map((q, i) => [q, heights[i] * R] as [P2, number]), top: level * R, first, enter, leave: enter };
    turns.push(turn);
    walk.push(add(add(pivot, e0, (W / 2) * Math.SQRT1_2), e1, (W / 2) * Math.SQRT1_2));
    if (flights.length) flights[flights.length - 1].turnAfter = side;
    pendingTurn = side;
    // carry on out of the exit edge
    if (right) {
      O = C;
      h = r;
    } else {
      O = A;
      h = neg(r);
    }
    r = rightOf(h);
    turn.leave = { at: O, dir: h, right: r };
    walk.push(add(O, r, W / 2));
  };

  /** A half landing across both flights (U), turning back to `side`. */
  const half = (side: "left" | "right", depth: number) => {
    const enter: Turtle = { at: O, dir: h, right: r };
    const first = steps.length;
    level++;
    const right = side === "right";
    // (across, ahead) from the front left corner of the landing's first-flight half
    const q = (x: number, y: number): P2 => add(add(O, r, x), h, y);
    const g = p.gap;
    const ring = right ? [q(0, -nose), q(W, -nose), q(W, 0), q(2 * W + g, 0), q(2 * W + g, depth), q(0, depth)] : [q(-W - g, 0), q(0, 0), q(0, -nose), q(W, -nose), q(W, depth), q(-W - g, depth)];
    const rect = right ? [q(0, 0), q(2 * W + g, 0), q(2 * W + g, depth), q(0, depth)] : [q(-W - g, 0), q(W, 0), q(W, depth), q(-W - g, depth)];
    const next = right ? q(2 * W + g, 0) : q(-g, 0);
    steps.push({ ring, top: level * R, kind: "landing", front: [q(0, 0), q(W, 0)], back: right ? [next, q(W + g, 0)] : [next, q(-W - g, 0)], flight: -1 });
    const inner: P2[] = right ? [q(W, 0), q(W + g, 0)] : [q(-g, 0), q(0, 0)];
    const outer: P2[] = right ? [q(0, 0), q(0, depth), q(2 * W + g, depth), q(2 * W + g, 0)] : [q(W, 0), q(W, depth), q(-W - g, depth), q(-W - g, 0)];
    const turn: Turn = { kind: "half", side, newels: inner, ring: rect, outer: outer.map((pt) => [pt, level * R] as [P2, number]), top: level * R, first, enter, leave: enter };
    turns.push(turn);
    if (flights.length) flights[flights.length - 1].turnAfter = side;
    pendingTurn = side;
    walk.push(q(right ? W / 2 : W / 2, depth / 2), q(right ? 1.5 * W + g : -W / 2 - g, depth / 2));
    O = next;
    h = neg(h);
    r = rightOf(h);
    turn.leave = { at: O, dir: h, right: r };
    walk.push(add(O, r, W / 2));
  };

  const need = turnSteps(p);
  const free = Math.max(0, treads - need);
  const before = (auto: number) => Math.min(free, p.before > 0 ? Math.round(p.before) : auto);
  const landingDepth = p.landing > 0 ? p.landing : W;
  switch (p.shape) {
    case "landing": {
      const b = before(Math.floor(free / 2));
      flight(b, false);
      midLanding(landingDepth);
      flight(free - b, true);
      break;
    }
    case "l": {
      const b = before(Math.floor(free / 2));
      flight(b, false);
      quarter(p.turn, p.turnWith === "winders");
      flight(free - b, true);
      break;
    }
    case "foot":
      quarter(p.turn, true);
      flight(free, true);
      break;
    case "u": {
      const b = before(Math.floor(free / 2));
      flight(b, false);
      if (p.turnWith === "winders") {
        quarter(p.turn, true);
        if (p.gap >= 0.05) {
          // a tread across the gap between the two sets of winders
          flight(1, false, p.gap);
        }
        quarter(p.turn, true);
      } else half(p.turn, landingDepth);
      flight(free - b, true);
      break;
    }
    default:
      flight(treads, true);
  }
  // the arrival: the back edge of the last step, or the start when there is none
  const lastStep = steps[steps.length - 1];
  const arrive = lastStep ? { a: lastStep.back[0], b: lastStep.back[1], dir: h } : { a: O, b: add(O, r, W), dir: h };
  if (p.shape === "alternating" && lastStep) {
    // the paddles reach a going further than their advance: the stair arrives at the back of the last paddle
    const end = add(O, h, G);
    arrive.a = end;
    arrive.b = add(end, r, W);
  }
  return { steps, flights, turns, walk: dedupeWalk(walk), arrive, riser: R, risers: n, rise: p.rise, width: W };
}

/**
 * One winder of a set of three in a W × W square, in the square's own frame: x along the entry edge from the pivot,
 * y along the exit edge. It is the part of the square between the rays at angles a0 and a1 from the pivot, with its
 * nosing: its front reaches `nose` over the winder before (the first one over the straight tread before the square).
 */
export function winderPiece(W: number, a0: number, a1: number, nose: number, first: boolean): P2[] {
  let poly: P2[] = [
    [0, first ? -nose : 0],
    [W, first ? -nose : 0],
    [W, W],
    [0, W],
  ];
  // in front of the back ray: (x, y) · n1 <= 0, n1 the normal of the ray at a1 towards larger angles
  poly = clip(poly, [-Math.sin(a1), Math.cos(a1)], 0);
  // behind the front ray, moved forward by the nosing
  if (!first) poly = clip(poly, [Math.sin(a0), -Math.cos(a0)], nose);
  return poly;
}

/** A convex polygon cut to where p · n <= c (Sutherland–Hodgman). */
function clip(poly: P2[], n: P2, c: number): P2[] {
  const out: P2[] = [];
  const side = (q: P2) => q[0] * n[0] + q[1] * n[1] - c;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const sa = side(a);
    const sb = side(b);
    if (sa <= 1e-12) out.push(a);
    if ((sa < -1e-12 && sb > 1e-12) || (sa > 1e-12 && sb < -1e-12)) {
      const t = sa / (sa - sb);
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  }
  return out;
}

function dedupeWalk(pts: P2[]): P2[] {
  const out: P2[] = [];
  for (const q of pts) {
    const last = out[out.length - 1];
    if (last && Math.hypot(q[0] - last[0], q[1] - last[1]) < 1e-4) continue;
    // a point on the line between its neighbours adds nothing
    if (out.length >= 2) {
      const [a, b] = [out[out.length - 2], last];
      const cross = (b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0]);
      if (Math.abs(cross) < 1e-6 && (b[0] - a[0]) * (q[0] - b[0]) + (b[1] - a[1]) * (q[1] - b[1]) >= 0) out.pop();
    }
    out.push(q);
  }
  return out;
}

/** A spiral: tapered treads round a central column, the first one entered heading -z. */
function spiralLayout(p: LayoutInput, n: number, R: number): StairLayout {
  const Ro = p.diameter / 2;
  const rc = 0.06;
  const s = p.turn === "right" ? 1 : -1;
  // the angle per tread: the going on the walking line, 270 mm in from the outside, within 20° to 40°
  const walkR = Math.max(rc + 0.12, Ro - 0.27);
  const step = s * Math.min((40 * Math.PI) / 180, Math.max((20 * Math.PI) / 180, p.going / walkR));
  // entered heading -z: the first tread lies left of the centre for a right turn, right of it for a left one
  const start = s > 0 ? Math.PI : 0;
  const centre: P2 = [0, -Ro];
  const at = (a: number, rad: number): P2 => [centre[0] + rad * Math.cos(a), centre[1] + rad * Math.sin(a)];
  const steps: Step[] = [];
  const walk: P2[] = [];
  const nose = Math.min(p.nosing, 0.03) / Ro;
  for (let k = 1; k < n; k++) {
    const a0 = start + (k - 1) * step;
    const a1 = start + k * step;
    const f0 = a0 - s * nose;
    const ring: P2[] = [at(f0, rc), ...Array.from({ length: 5 }, (_, i) => at(f0 + ((a1 - f0) * i) / 4, Ro)), at(a1, rc)];
    // the climber's left is outside for a right turn
    const front: [P2, P2] = s > 0 ? [at(a0, Ro), at(a0, rc)] : [at(a0, rc), at(a0, Ro)];
    const back: [P2, P2] = s > 0 ? [at(a1, Ro), at(a1, rc)] : [at(a1, rc), at(a1, Ro)];
    steps.push({ ring, top: k * R, kind: "winder", front, back, flight: -1 });
  }
  for (let k = 0; k <= Math.max(1, n - 1); k++) walk.push(at(start + k * step, walkR));
  const endA = start + (n - 1) * step;
  const arrive = { a: s > 0 ? at(endA, Ro) : at(endA, rc), b: s > 0 ? at(endA, rc) : at(endA, Ro), dir: [-Math.sin(endA) * s, Math.cos(endA) * s] as P2 };
  return { steps, flights: [], turns: [], walk, arrive, riser: R, risers: n, rise: p.rise, width: Ro - rc, spiral: { centre, outer: Ro, column: rc, step, start } };
}
