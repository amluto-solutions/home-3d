// Room lighting without real-time lights: floors and the inner faces of walls are covered by a fine
// grid of quads (the "light surface"). Every vertex knows its room and the direction it faces; its
// colour is the joined light of the lamps of the same room (soft falloff, facing, lamp characteristic; `cube`). Light
// reaches a neighbouring room only through doors, and walls cast a shadow within a room (a free-standing
// drywall, the inner corner of an L-shaped room, #300). The surface is built once per floor plan, colours are
// recomputed when a light changes – a few thousand vertices times a few lamps, well below a millisecond.

import type { Floor, Vec2 } from "../model.ts";
import { outdoorSurface } from "./outdoor.ts";
import { isHole, groundDrop, outdoorStanding, pointInPolygon } from "../model.ts";
import type { Wall } from "../geometry/walls.ts";
import type { OpeningInfo } from "./build.ts";
import { clipWhere, headAt } from "../geometry/window-shape.ts";
import { LOWER_OFFSET, triangulate } from "./geo.ts";
import { clipConvex } from "../geometry/area.ts";
import { runAll } from "./slices.ts";

/** How a lamp spreads its light. */
export type LightKind = "omni" | "ceiling" | "spot" | "pendant" | "up" | "wall";

export interface LightSource {
  x: number;
  y: number;
  z: number;
  /** Linear colour 0..1 per channel. */
  color: [number, number, number];
  /** Brightness 0..1. */
  level: number;
  kind: LightKind;
  /** Index of the room (floor.rooms) the lamp is in. */
  room: number;
  /** The pieces of one lamp (the three of a strip) follow each other and share this: they add up as one lamp. */
  lamp?: object;
}

export interface LightSurface {
  /** Vertex positions (x, y, z), six vertices per quad. */
  pos: Float32Array;
  /** Direction each vertex faces (x, y, z). */
  normal: Float32Array;
  /** Room index per vertex. */
  room: Int16Array;
  /** Fold value per vertex (see build.ts), so light on walls follows cut and glass walls. */
  fold: Float32Array;
  /** Doors between two rooms: light leaks through them. */
  doors: { id: string; a: number; b: number; x: number; y: number; z: number }[];
  /** Walls as light blockers: centre line, height, the rooms on both sides and their openings. */
  blockers: Blocker[];
}

/** A door's or window's opening in a wall; a shaped window (#663) is open only under its `head`, a round one over its `foot` too. */
interface Gap {
  s0: number;
  s1: number;
  y0: number;
  y1: number;
  head?: Vec2[];
  foot?: Vec2[];
}

/** A wall that stops light within the rooms it borders (openings let it through). */
export interface Blocker {
  a: Vec2;
  b: Vec2;
  /** Height of the wall. */
  h: number;
  /** Room (light zone) index on each side; the outside zone for the outer side of an exterior wall. */
  ra: number;
  rb: number;
  /** Openings along the wall: s from a in metres, y from the floor. */
  gaps: Gap[];
}

/** The light's height over the floor: over a rug (12 mm) and a bath mat (15 mm), or it lies in their very surface and flickers. */
export const LIFT = 0.018;
/** How far from a room, an item or a placed device the ground outside takes light cells (m). */
const LIT_NEAR = 12;
/**
 * A lamp's share below this shows next to nowhere: such a spot is not weighed against the walls. The share is counted from
 * here, so the light runs out to nothing where it ends; it stopped a few steps of colour above that, and the edge of the
 * last lit cells lay on the dark lawn as a stair (#869).
 */
const DARK = 0.002;
/** A light colour below this shows nowhere (one step of a dark screen colour): such a quad is not drawn. */
export const UNSEEN = 0.0003;
const FACE_GAP = 0.012;

/**
 * Builds the light surface of a floor: a grid of `cell` metres on every room floor and strips on the
 * room side of every wall face, split at the cut height and left out where doors and windows are.
 */
export function buildLightSurface(...args: Parameters<typeof lightSurfaceSteps>): LightSurface {
  return runAll(lightSurfaceSteps(...args));
}

/** buildLightSurface in steps (run 6 speed): it stops for now after each room, row of outdoor cells and wall. */
export function* lightSurfaceSteps(
  floor: Floor,
  walls: Wall[],
  wallBuckets: number[],
  openings: OpeningInfo[],
  cell: number,
  holes: Vec2[][] = [],
  roofUnder?: (x: number, z: number) => number | null,
): Generator<void, LightSurface, void> {
  const pos: number[] = [];
  const normal: number[] = [];
  const room: number[] = [];
  const fold: number[] = [];
  const quad = (a: number[], b: number[], c: number[], d: number[], n: number[], r: number, f: number) => {
    for (const v of [a, b, c, a, c, d]) {
      pos.push(v[0], v[1], v[2]);
      normal.push(n[0], n[1], n[2]);
      room.push(r);
      fold.push(f);
    }
  };

  // a cut cell: its triangles, each drawn as a quad with a repeated corner (the surface is read in quads)
  const cutCell = (part: Vec2[], y: (x: number, z: number) => number, r: number) => {
    const at = (p: Vec2) => [p[0], y(p[0], p[1]), p[1]];
    for (const [i0, i1, i2] of triangulate(part)) {
      let p0 = part[i0];
      let p2 = part[i2];
      const p1 = part[i1];
      // facing up like the whole cells
      if ((p1[1] - p0[1]) * (p2[0] - p0[0]) - (p1[0] - p0[0]) * (p2[1] - p0[1]) < 0) [p0, p2] = [p2, p0];
      quad(at(p0), at(p1), at(p2), at(p2), [0, 1, 0], r, -1);
    }
  };

  // floors: the grid's cells, cut to the room – a cell the room's edge runs through keeps only its part inside, so the
  // light reaches every wall (no dark strip where a wall is off the grid) and never spills past it (#300)
  for (const [ri, r] of floor.rooms.entries()) {
    if (r.points.length < 3) continue;
    const xs = r.points.map((p) => p[0]);
    const zs = r.points.map((p) => p[1]);
    const x0 = Math.min(...xs);
    const z0 = Math.min(...zs);
    const x1 = Math.max(...xs);
    const z1 = Math.max(...zs);
    const nx = Math.max(1, Math.ceil((x1 - x0) / cell));
    const nz = Math.max(1, Math.ceil((z1 - z0) / cell));
    for (let i = 0; i < nx; i++) {
      for (let j = 0; j < nz; j++) {
        const a = x0 + i * cell;
        const b = z0 + j * cell;
        // the last row and column end at the room's bounds (a cell never lies twice in a passage, #290)
        const a1 = Math.min(a + cell, x1);
        const b1 = Math.min(b + cell, z1);
        const part = clipConvex(r.points, [
          [a, b],
          [a1, b],
          [a1, b1],
          [a, b1],
        ]);
        const area = part.length >= 3 ? Math.abs(shoelace(part)) : 0;
        if (area < 1e-4) continue;
        // no light over a floor opening: one looks through it
        const mid = centroid(part);
        if (holes.some((h) => pointInPolygon(mid, h))) continue;
        if (area > (a1 - a) * (b1 - b) - 1e-6) {
          quad([a, LIFT, b], [a, LIFT, b1], [a1, LIFT, b1], [a1, LIFT, b], [0, 1, 0], ri, -1);
          continue;
        }
        cutCell(part, () => LIFT, ri);
      }
    }
    yield;
  }

  // outside: one zone (index rooms.length) for all outdoor areas and the outer faces of the walls. All areas
  // share one grid and every cell belongs to the topmost area over its centre (the one listed last, so a bed
  // cut into the lawn owns its cells): neighbouring or overlapping areas no longer lie on top of each other
  // and light their seams twice, and a sloped area's cells follow its slope instead of floating flat (#341)
  const outside = floor.rooms.length;
  const flat = (floor.outdoor ?? []).filter((a) => a.points.length >= 3 && !outdoorStanding(a.type));
  if (flat.length) {
    const xs = flat.flatMap((a) => a.points.map((p) => p[0]));
    const zs = flat.flatMap((a) => a.points.map((p) => p[1]));
    const x0 = Math.floor(Math.min(...xs) / cell) * cell;
    const z0 = Math.floor(Math.min(...zs) / cell) * cell;
    const nx = Math.max(1, Math.ceil((Math.max(...xs) - x0) / cell));
    const nz = Math.max(1, Math.ceil((Math.max(...zs) - z0) / cell));
    const boxes = new Map(flat.map((a) => [a, [Math.min(...a.points.map((p) => p[0])), Math.min(...a.points.map((p) => p[1])), Math.max(...a.points.map((p) => p[0])), Math.max(...a.points.map((p) => p[1]))]]));
    // (its box first: most areas are nowhere near the cell)
    const has = (a: (typeof flat)[number], c: Vec2) => {
      const e = boxes.get(a)!;
      return c[0] >= e[0] && c[0] <= e[2] && c[1] >= e[1] && c[1] <= e[3] && pointInPolygon(c, a.points);
    };
    const yAt = (a: (typeof flat)[number], x: number, z: number) => outdoorSurface(floor, a) - groundDrop(floor, a, x, z) + LIFT;
    // Light only falls near the house and near what stands outside (lamps are furniture or placed devices). A grid
    // over the whole bounding box of large lawns made hundreds of thousands of cells nothing ever lights, and every
    // lamp was weighed against each of them at every change of the plan (#571). Tiles of 4 m within LIT_NEAR of a
    // room, an item or a device are kept; the rest gets no cells.
    const TILE = 4;
    const lit = new Set<string>();
    const mark = (points: readonly Vec2[]) => {
      const bx = points.map((p) => p[0]);
      const bz = points.map((p) => p[1]);
      for (let tx = Math.floor((Math.min(...bx) - LIT_NEAR) / TILE); tx <= Math.floor((Math.max(...bx) + LIT_NEAR) / TILE); tx++)
        for (let tz = Math.floor((Math.min(...bz) - LIT_NEAR) / TILE); tz <= Math.floor((Math.max(...bz) + LIT_NEAR) / TILE); tz++) lit.add(`${tx},${tz}`);
    };
    for (const r of floor.rooms) if (r.points.length >= 3) mark(r.points);
    for (const m of [...(floor.furniture ?? []), ...(floor.placements ?? [])]) mark([[m.x, m.z]]);
    const corners = (i: number, j: number): Vec2[] => [[0, 0], [1, 0], [1, 1], [0, 1]].map(([u, w]) => [x0 + (i + u) * cell, z0 + (j + w) * cell]);
    const ground = new Map<number, boolean>();
    const onGround = (i: number, j: number): boolean => {
      const key = i * (nz + 1) + j;
      let on = ground.get(key);
      if (on === undefined) ground.set(key, (on = flat.some((o) => has(o, [x0 + i * cell, z0 + j * cell]))));
      return on;
    };
    for (let i = 0; i < nx; i++) {
      for (let j = 0; j < nz; j++) {
        const px = x0 + i * cell;
        const pz = z0 + j * cell;
        // (a floor with nothing on it but areas keeps its whole grid)
        if (lit.size && !lit.has(`${Math.floor((px + cell / 2) / TILE)},${Math.floor((pz + cell / 2) / TILE)}`)) continue;
        let a: (typeof flat)[number] | undefined;
        const c: Vec2 = [px + cell / 2, pz + cell / 2];
        // a pool owns its cells whatever is listed after it (it is cut out of the lawn around it)
        a = flat.find((o) => o.type === "pool" && has(o, c));
        for (let k = flat.length - 1; k >= 0 && !a; k--) if (has(flat[k], c)) a = flat[k];
        // a cell at the edge of the ground ends where the ground does: over it, the light was a row of black teeth on a light sky
        const edge = !(onGround(i, j) && onGround(i + 1, j) && onGround(i, j + 1) && onGround(i + 1, j + 1));
        if (!a && edge) a = [...flat].reverse().find((o) => corners(i, j).some((p) => has(o, p)));
        if (!a) continue;
        const v = (x: number, z: number): [number, number, number] => [x, yAt(a, x, z), z];
        if (edge) {
          const part = clipConvex(a.points, corners(i, j));
          if (part.length >= 3 && Math.abs(shoelace(part)) >= 1e-4) cutCell(part, (x, z) => yAt(a, x, z), outside);
          continue;
        }
        quad(v(px, pz), v(px, pz + cell), v(px + cell, pz + cell), v(px + cell, pz), [0, 1, 0], outside, -1);
      }
      yield;
    }
  }

  // walls: the face towards each room
  const cut = Math.min(floor.cut_height, floor.height);
  const blockers: Blocker[] = [];
  for (const [wi, w] of walls.entries()) {
    // rows of light cells up to the wall's own height
    const H = Math.min(floor.height, w.height ?? floor.height);
    const c = Math.min(cut, H - 0.02);
    const dx = w.b[0] - w.a[0];
    const dz = w.b[1] - w.a[1];
    const len = Math.hypot(dx, dz);
    if (len < 0.05) continue;
    const u: Vec2 = [dx / len, dz / len];
    const nLeft: Vec2 = [-u[1], u[0]];
    const bucket = wallBuckets[wi];
    const gaps = openingSpans(w, u, len, openings);
    const sideRoom = (id: string | null, outer: boolean) => (id ? floor.rooms.findIndex((r) => r.id === id) : outer ? outside : -1);
    blockers.push({ a: w.a, b: w.b, h: H, ra: sideRoom(w.roomLeft, false), rb: sideRoom(w.roomRight, w.exterior), gaps });
    // the cells break at the cut and at every sill, top and side of an opening, so the hole a window
    // leaves in the lit face matches the window (a cell is lit or dark as a whole)
    const marks = (vals: number[], lo: number, hi: number) =>
      [lo, hi, ...vals.filter((v) => v > lo + 0.005 && v < hi - 0.005)].sort((a, b) => a - b).filter((v, i, a) => i === 0 || v > a[i - 1] + 0.005);
    const rows = marks([c, (c + H) / 2, ...gaps.flatMap((g) => [g.y0 + 0.01, g.y1 - 0.01])], 0.02, H - 0.02);
    const cols = marks(gaps.flatMap((g) => (g.head ? g.head.map((p) => p[0]) : [g.s0, g.s1])), 0, len);
    for (const side of [1, -1] as const) {
      const roomId = side > 0 ? w.roomLeft : w.roomRight;
      // the outer face of an exterior wall belongs to the outside zone (facade lighting)
      const ri = roomId ? floor.rooms.findIndex((r) => r.id === roomId) : w.exterior ? outside : -1;
      if (ri < 0) continue;
      const face = (side > 0 ? w.left : w.right) + FACE_GAP;
      const n: Vec2 = [nLeft[0] * side, nLeft[1] * side];
      const at = (s: number, y: number) => [w.a[0] + u[0] * s + n[0] * face, y, w.a[1] + u[1] * s + n[1] * face];
      const under = (s: number) => {
        const p = at(s, 0);
        const y = roofUnder?.(p[0], p[2]);
        return y == null ? Infinity : y - 0.02;
      };
      for (let p = 0; p < cols.length - 1; p++) {
        const span = cols[p + 1] - cols[p];
        const steps = Math.max(1, Math.ceil(span / cell));
        for (let k = 0; k < steps; k++) {
          const s0 = cols[p] + (span / steps) * k;
          const s1 = cols[p] + (span / steps) * (k + 1);
          const sm = (s0 + s1) / 2;
          for (let h = 0; h < rows.length - 1; h++) {
            const y0 = rows[h];
            const y1 = rows[h + 1];
            if (y1 - y0 < 0.01) continue;
            const ym = (y0 + y1) / 2;
            const gap = gaps.find((g) => sm > g.s0 && sm < g.s1 && ym > g.y0 && ym < g.y1);
            if (gap && !gap.head) continue;
            const f = y0 >= cut - 1e-6 ? bucket : LOWER_OFFSET + bucket;
            // under a roof slope the lit face ends where the wall does (#201)
            const topA = Math.min(y1, under(s0));
            const topB = Math.min(y1, under(s1));
            if (topA <= y0 + 0.005 && topB <= y0 + 0.005) continue;
            if (gap) {
              // beside a shaped window's head the wall's part of the cell is lit: its triangles, as quads with a repeated corner
              const [ha, hb] = [headAt(gap.head!, s0), headAt(gap.head!, s1)];
              const cell: Vec2[] = [[s0, y0], [s1, y0], [s1, Math.max(y0, topB)], [s0, Math.max(y0, topA)]];
              const parts = [clipWhere(cell, (p) => p[1] - ha - ((hb - ha) * (p[0] - s0)) / (s1 - s0))];
              if (gap.foot) {
                const [fa, fb] = [headAt(gap.foot, s0), headAt(gap.foot, s1)];
                parts.push(clipWhere(cell, (p) => fa + ((fb - fa) * (p[0] - s0)) / (s1 - s0) - p[1]));
              }
              for (const part of parts) for (let i = 1; i + 1 < part.length; i++) quad(at(...part[0]), at(...part[i]), at(...part[i + 1]), at(...part[i + 1]), [n[0], 0, n[1]], ri, f);
              continue;
            }
            quad(at(s0, y0), at(s1, y0), at(s1, Math.max(y0, topB)), at(s0, Math.max(y0, topA)), [n[0], 0, n[1]], ri, f);
          }
        }
      }
    }
    yield;
  }

  // doors between two rooms
  const doors: LightSurface["doors"] = [];
  for (const o of openings) {
    if (o.opening.type !== "door") continue;
    // on the wall piece the door's middle lies in: several rooms' walls can share one straight line (#444)
    const w = walls.find((wall) => onWall(wall, o) && withinWall(wall, o));
    if (!w || !w.roomLeft || !w.roomRight) continue;
    const a = floor.rooms.findIndex((r) => r.id === w.roomLeft);
    const b = floor.rooms.findIndex((r) => r.id === w.roomRight);
    if (a < 0 || b < 0) continue;
    doors.push({ id: o.opening.id, a, b, x: o.start[0] + o.axis[0] * (o.width / 2), y: isHole(o.opening) ? (o.sill + o.top) / 2 : Math.min(1.1, o.top * 0.55), z: o.start[1] + o.axis[1] * (o.width / 2) });
  }
  return { pos: new Float32Array(pos), normal: new Float32Array(normal), room: Int16Array.from(room), fold: new Float32Array(fold), doors, blockers };
}

function onWall(w: Wall, o: OpeningInfo): boolean {
  const dx = w.b[0] - w.a[0];
  const dz = w.b[1] - w.a[1];
  const len = Math.hypot(dx, dz) || 1;
  const off = Math.abs((o.start[0] - w.a[0]) * dz - (o.start[1] - w.a[1]) * dx) / len;
  return off < 0.02 && Math.abs((o.axis[0] * dx + o.axis[1] * dz) / len) > 0.99;
}

/** The middle of an opening lies within a wall's length (5 cm to spare at its ends). */
function withinWall(w: Wall, o: OpeningInfo): boolean {
  const dx = w.b[0] - w.a[0];
  const dz = w.b[1] - w.a[1];
  const len = Math.hypot(dx, dz) || 1;
  const mx = o.start[0] + o.axis[0] * (o.width / 2);
  const mz = o.start[1] + o.axis[1] * (o.width / 2);
  const s = ((mx - w.a[0]) * dx + (mz - w.a[1]) * dz) / len;
  return s > -0.05 && s < len + 0.05;
}

/** Door and window areas on a wall, along its axis (s from wall.a) and in height. */
function openingSpans(w: Wall, u: Vec2, len: number, openings: OpeningInfo[]): Gap[] {
  const out: Gap[] = [];
  for (const o of openings) {
    if (!onWall(w, o)) continue;
    const s = (o.start[0] - w.a[0]) * u[0] + (o.start[1] - w.a[1]) * u[1];
    const forward = o.axis[0] * u[0] + o.axis[1] * u[1] > 0;
    const s0 = forward ? s : s - o.width;
    if (s0 > len || s0 + o.width < 0) continue;
    const gap: Gap = { s0, s1: s0 + o.width, y0: o.sill - 0.01, y1: o.top + 0.01 };
    const placed = (line: Vec2[]) => (forward ? line.map(([x, y]): Vec2 => [s + x, y]) : line.map(([x, y]): Vec2 => [s - x, y]).reverse());
    if (o.head) gap.head = placed(o.head);
    if (o.foot) gap.foot = placed(o.foot);
    out.push(gap);
  }
  return out;
}

// ------------------------------------------------------------------ light

/**
 * How several lamps join (#925): as a power sum, (a³ + b³ + …)^⅓. One lamp alone gives just its own light. Every
 * further one makes it brighter, but less and less, as the eye takes it: eight alike at one spot give twice the light of
 * one. Added up plainly, a small room with a few ceiling spots was burnt out to white. It is taken per vertex, so in a
 * large room each lamp keeps its pool of light, and it changes smoothly while a lamp is dimmed.
 */
const cube = (v: number) => v * v * v;
const joined = (sum: number) => (sum > 0 ? Math.cbrt(sum) : 0);

/** How far (m) a lamp takes strength from another's light cone (half of it at this distance), and how much. */
const CONE_NEAR = 2.5;
const CONE_SHARE = 0.3;

/**
 * How strongly each lamp of a floor draws its light cone (#925), as a share of its strength alone: cones are see-through
 * layers of light, so many in a small room added up to white. Every other lamp of the room takes some, a near and
 * bright one more: two at one spot come to 1.5 cones, four to 2.1, and never more than about three. 1 for a lamp alone.
 */
export function coneShares(lamps: readonly { x: number; z: number; level: number; room: number }[]): number[] {
  return lamps.map((l) => 1 / (1 + CONE_SHARE * lamps.reduce((sum, o) => sum + (o === l || o.room !== l.room ? 0 : o.level / (1 + ((o.x - l.x) ** 2 + (o.z - l.z) ** 2) / CONE_NEAR ** 2)), 0)));
}

/** Share of the light a lamp sends in a direction (dy = vertical part of the unit vector lamp -> point). */
function characteristic(kind: LightKind, dy: number): number {
  const down = Math.max(0, -dy);
  const up = Math.max(0, dy);
  switch (kind) {
    case "ceiling":
      return 0.3 + 0.7 * down;
    case "spot":
      return 0.06 + 0.94 * down ** 5;
    case "pendant":
      return 0.25 + 0.85 * down ** 2 + 0.2 * up;
    case "up":
      return 0.25 + 0.75 * up;
    case "wall":
      return 0.45 + 0.35 * Math.abs(dy);
    default:
      return 1;
  }
}

/** Reach of a lamp (distance at which its light has fallen to half). */
function reach(s: { level: number; kind: LightKind }): number {
  const base = s.kind === "spot" ? 2.0 : s.kind === "wall" ? 1.4 : 2.4;
  return base * (0.55 + 0.45 * s.level);
}

function contribution(s: LightSource, px: number, py: number, pz: number, nx: number, ny: number, nz: number): number {
  const dx = px - s.x;
  const dy = py - s.y;
  const dz = pz - s.z;
  const d2 = dx * dx + dy * dy + dz * dz;
  const d = Math.sqrt(d2) || 1e-6;
  const r = reach(s);
  // squared falloff keeps a bright pool under the lamp and dark corners (the neon look lives on contrast)
  const q = 1 / (1 + d2 / (r * r));
  const atten = q * Math.sqrt(q);
  // surfaces facing the lamp get more light; a floor directly below a lamp faces it fully
  const facing = Math.max(0, -(dx * nx + dy * ny + dz * nz) / d);
  return s.level * atten * (0.2 + 0.8 * facing) * characteristic(s.kind, dy / d);
}

/**
 * Colours of the light surface (r, g, b per vertex) for the given lamps. Lamps light their own room;
 * through a door, a room passes on part of the light that reaches the doorway (`doorOpen` 0..1 per
 * door index, default half open).
 */
export function lightColors(surface: LightSurface, sources: LightSource[], strength = 0.7, doorOpen: number[] = []): Float32Array {
  const byRoom = zoneSources(surface, sources, doorOpen);
  const { room } = surface;
  const out = new Float32Array(surface.pos.length);
  for (let v = 0; v < room.length; v++) {
    const list = byRoom.get(room[v]);
    if (list) shade(surface, list, v, strength, out);
  }
  return out;
}

/** A lamp's piece as one light zone sees it: its colour on the curve, and the walls of that zone that can shadow it. */
type ZoneSource = LightSource & { walls: Blocker[] };
/** A lamp of a zone: its pieces (one, or a strip's three). */
type ZoneLamp = ZoneSource[];

/** The sources lamp by lamp: the pieces of one lie next to each other. */
function byLamp<T extends LightSource>(sources: readonly T[]): T[][] {
  const out: T[][] = [];
  for (const s of sources) {
    const last = out.at(-1);
    if (last && s.lamp !== undefined && last[0].lamp === s.lamp && last[0].room === s.room) last.push(s);
    else out.push([s]);
  }
  return out;
}

/** Per light zone, the lamps that light it: its own and the light that comes in through its open doors. */
function zoneSources(surface: LightSurface, sources: LightSource[], doorOpen: number[]): Map<number, ZoneLamp[]> {
  const all = [...sources];
  const lamps = byLamp(sources);
  surface.doors.forEach((door, i) => {
    const open = doorOpen[i] ?? 0.5;
    if (open <= 0.01) return;
    for (const [from, to] of [
      [door.a, door.b],
      [door.b, door.a],
    ]) {
      const c: [number, number, number] = [0, 0, 0];
      for (const lamp of lamps) {
        if (lamp[0].room !== from) continue;
        let k = 0;
        for (const s of lamp) {
          // the doorway takes the light as if it faced the lamp
          const tx = s.x - door.x;
          const ty = s.y - door.y;
          const tz = s.z - door.z;
          const tl = Math.hypot(tx, ty, tz) || 1;
          k += contribution(s, door.x, door.y, door.z, tx / tl, ty / tl, tz / tl);
        }
        for (let i = 0; i < 3; i++) c[i] += cube(lamp[0].color[i] * k);
      }
      for (let i = 0; i < 3; i++) c[i] = joined(c[i]);
      const level = Math.max(c[0], c[1], c[2]);
      if (level < 0.01) continue;
      all.push({ x: door.x, y: door.y, z: door.z, color: [c[0] / level, c[1] / level, c[2] / level], level: Math.min(1, level * 0.9 * (0.35 + 0.65 * open)), kind: "wall", room: to });
    }
  });
  const byRoom = new Map<number, ZoneLamp[]>();
  for (const lamp of byLamp(all)) {
    const room = lamp[0].room;
    // warm light stays warm on the blue floor (the same curve as before); only the walls of its own
    // room can stand between a lamp and what it lights
    const walls = surface.blockers.filter((w) => w.ra === room || w.rb === room);
    const t = lamp.map((s) => ({ ...s, color: s.color.map((v) => Math.pow(v, 1.5)) as [number, number, number], walls }));
    byRoom.set(room, [...(byRoom.get(room) ?? []), t]);
  }
  return byRoom;
}

/** The colour of vertex `v` under the lamps of its zone, written into `out`. */
function shade(surface: LightSurface, list: readonly ZoneLamp[], v: number, strength: number, out: Float32Array): void {
  const { pos, normal } = surface;
  const i = v * 3;
  let r = 0;
  let g = 0;
  let b = 0;
  for (const lamp of list) {
    let sum = 0;
    for (const s of lamp) {
      // the light's share first (cheap), the walls only where some arrives (#571)
      const k = contribution(s, pos[i], pos[i + 1], pos[i + 2], normal[i], normal[i + 1], normal[i + 2]);
      if (k <= DARK) continue;
      if (s.walls.length && shadowed(s, s.walls, pos[i], pos[i + 1], pos[i + 2])) continue;
      sum += k - DARK;
    }
    if (!sum) continue;
    const { color } = lamp[0];
    r += cube(color[0] * sum);
    g += cube(color[1] * sum);
    b += cube(color[2] * sum);
  }
  // soft saturation: the light never clips to flat white
  out[i] = 1 - Math.exp(-joined(r) * strength * 1.6);
  out[i + 1] = 1 - Math.exp(-joined(g) * strength * 1.6);
  out[i + 2] = 1 - Math.exp(-joined(b) * strength * 1.6);
}

/**
 * The colours of one light surface kept from the last relight (#389): per light zone the signature of the lamps that
 * lit it. A lamp switched in one room then recolours that room (and the rooms its open doors pass light to), not the
 * whole floor: a vertex only ever takes light from the lamps of its own zone.
 */
export interface GlowCache {
  surface: LightSurface;
  /** Strength and anything else that changes every vertex (the heatmap's dimming): a new key relights all. */
  key: string;
  colors: Float32Array;
  sigs: Map<number, string>;
  /**
   * The light each vertex got (r, g, b) as the sum of powers before its root (`cube`), and each zone's lamps then (#393): powers
   * add up, so a lamp switched or dimmed among many is taken out and put in again alone instead of shading the zone anew.
   */
  raw: Float64Array;
  lists: Map<number, ZoneLamp[]>;
}

/**
 * Which vertices of a zone a lamp at a point cannot reach past the walls, per surface, zone and lamp position (most of
 * a relight's time is this test; a lamp switched or dimmed stays where it is, and so do its shadows).
 */
const shadowMasks = new WeakMap<LightSurface, Map<string, Uint8Array>>();
/** Lamp positions remembered per surface at most: a lamp dragged around adds one each time. */
const MAX_MASKS = 600;

function shadowMask(surface: LightSurface, zone: number, s: ZoneSource, vs: readonly number[]): Uint8Array | null {
  if (!s.walls.length) return null;
  let masks = shadowMasks.get(surface);
  if (!masks) shadowMasks.set(surface, (masks = new Map()));
  const key = `${zone}|${s.x},${s.y},${s.z},${s.kind}`;
  let mask = masks.get(key);
  if (!mask) {
    if (masks.size >= MAX_MASKS) masks.clear();
    const { pos, normal } = surface;
    // where not even the lamp at full brightness arrives, the walls need no test (#571)
    const full = { ...s, level: 1 };
    mask = new Uint8Array(vs.length);
    for (let n = 0; n < vs.length; n++) {
      const i = vs[n] * 3;
      mask[n] = contribution(full, pos[i], pos[i + 1], pos[i + 2], normal[i], normal[i + 1], normal[i + 2]) < DARK || shadowed(s, s.walls, pos[i], pos[i + 1], pos[i + 2]) ? 1 : 0;
    }
    masks.set(key, mask);
  }
  return mask;
}

/** The vertices of each light zone of a surface, found once per surface. */
const zoneVertices = new WeakMap<LightSurface, Map<number, number[]>>();

function verticesOf(surface: LightSurface): Map<number, number[]> {
  let map = zoneVertices.get(surface);
  if (!map) {
    map = new Map();
    const { room } = surface;
    for (let v = 0; v < room.length; v++) {
      let list = map.get(room[v]);
      if (!list) map.set(room[v], (list = []));
      list.push(v);
    }
    zoneVertices.set(surface, map);
  }
  return map;
}

const lampSig = (lamp: ZoneLamp) =>
  lamp.map((l) => `${l.x.toFixed(3)},${l.y.toFixed(3)},${l.z.toFixed(3)},${l.kind},${l.level.toFixed(4)},${l.color.map((c) => c.toFixed(4)).join("/")}`).join("+");
const zoneSig = (list: readonly ZoneLamp[]) => list.map(lampSig).join(";");

/**
 * lightColors that recolours only the light zones whose lamps changed since `cache` (#389). `scale` dims a zone's
 * colours after the light (its value must only change with `key`). Returns the new cache (its `colors` are the
 * surface's colours) and the zones it recoloured: null when it recoloured every vertex.
 */
/**
 * One lamp's light on a zone's vertices added to (sign 1) or taken from (-1) the raw sums, without its shadows; `hit`
 * marks the vertices it reached.
 */
function addLamp(surface: LightSurface, zone: number, lamp: ZoneLamp, vs: readonly number[], raw: Float64Array, sign: number, hit: Uint8Array): void {
  const { pos, normal } = surface;
  const masks = lamp.map((s) => shadowMask(surface, zone, s, vs));
  // the colour to the power once: only the light's share differs from vertex to vertex
  const [r, g, b] = lamp[0].color.map((c) => sign * cube(c));
  for (let n = 0; n < vs.length; n++) {
    if (repeats(n)) continue;
    const i = vs[n] * 3;
    let sum = 0;
    for (let j = 0; j < lamp.length; j++) {
      if (masks[j]?.[n] === 1) continue;
      const k = contribution(lamp[j], pos[i], pos[i + 1], pos[i + 2], normal[i], normal[i + 1], normal[i + 2]);
      if (k > DARK) sum += k - DARK;
    }
    if (!sum) continue;
    hit[n] = 1;
    const power = cube(sum);
    raw[i] += r * power;
    raw[i + 1] += g * power;
    raw[i + 2] += b * power;
  }
}

/**
 * How far back the same corner stands: a quad is two triangles (a b c, a c d), so its fourth and fifth vertex repeat the
 * first and the third. Their light is copied instead of worked out twice. 0 for a corner's first mention.
 */
const repeats = (n: number) => (n % 6 === 3 ? 3 : n % 6 === 4 ? 2 : 0);

/** A lamp's place and kind: the same lamp from one relight to the next (its brightness and colour may change). */
const lampKey = (lamp: ZoneLamp) => lamp.map((s) => `${s.x},${s.y},${s.z},${s.kind}`).join("+");

export function relight(
  surface: LightSurface,
  sources: LightSource[],
  strength: number,
  doorOpen: number[],
  cache: GlowCache | null,
  key = "",
  scale?: (zone: number) => number,
): { cache: GlowCache; zones: number[] | null } {
  const byRoom = zoneSources(surface, sources, doorOpen);
  const sigs = new Map([...byRoom].map(([z, list]) => [z, zoneSig(list)]));
  const fullKey = `${strength}|${key}`;
  const verts = verticesOf(surface);
  // a zone's lamps into the raw sums: all of them anew, or (the same lamps as `was`) only those that changed
  const paint = (zone: number, colors: Float32Array, raw: Float64Array, was?: readonly ZoneLamp[]) => {
    const list = byRoom.get(zone) ?? [];
    const vs = verts.get(zone) ?? [];
    const k = scale ? scale(zone) : 1;
    // the vertices whose light changed (all of them when the zone is shaded anew)
    const hit = new Uint8Array(vs.length);
    if (was) {
      // the lamps that went out or changed are taken out, those that came or changed put in
      const gone = new Map<string, ZoneLamp[]>();
      for (const o of was) {
        const k = lampKey(o);
        const at = gone.get(k);
        if (at) at.push(o);
        else gone.set(k, [o]);
      }
      const came: ZoneLamp[] = [];
      for (const s of list) {
        const at = gone.get(lampKey(s));
        const i = at ? at.findIndex((o) => o.every((p, k) => p.level === s[k].level && p.color.every((c, j) => c === s[k].color[j]))) : -1;
        if (i >= 0) at!.splice(i, 1);
        else came.push(s);
      }
      for (const at of gone.values()) for (const o of at) addLamp(surface, zone, o, vs, raw, -1, hit);
      for (const s of came) addLamp(surface, zone, s, vs, raw, 1, hit);
    } else {
      hit.fill(1);
      for (const v of vs) raw.fill(0, v * 3, v * 3 + 3);
      for (const s of list) addLamp(surface, zone, s, vs, raw, 1, hit);
    }
    // soft saturation: the light never clips to flat white
    const f = strength * 1.6;
    for (let n = 0; n < vs.length; n++) {
      const back = repeats(n);
      if (!hit[n - back]) continue;
      for (let i = vs[n] * 3; i < vs[n] * 3 + 3; i++) colors[i] = back ? colors[i - back * 3] : list.length ? (1 - Math.exp(-joined(raw[i]) * f)) * k : 0;
    }
  };
  const lists = new Map(byRoom);
  if (!cache || cache.surface !== surface || cache.key !== fullKey || cache.colors.length !== surface.pos.length) {
    const colors = new Float32Array(surface.pos.length);
    const raw = new Float64Array(surface.pos.length);
    for (const zone of verts.keys()) if (byRoom.has(zone)) paint(zone, colors, raw);
    return { cache: { surface, key: fullKey, colors, sigs, raw, lists }, zones: null };
  }
  const zones = [...new Set([...sigs.keys(), ...cache.sigs.keys()])].filter((z) => sigs.get(z) !== cache.sigs.get(z));
  for (const zone of zones) paint(zone, cache.colors, cache.raw, cache.lists.get(zone));
  return { cache: { surface, key: fullKey, colors: cache.colors, sigs, raw: cache.raw, lists }, zones };
}

/**
 * Whether a wall stands between a lamp and a point: the line between them crosses the wall's centre
 * line below its top and not through an opening. A point on the lamp's side of a wall (its lit face sits
 * in front of the centre line) is never shadowed by that wall.
 */
export function shadowed(s: { x: number; y: number; z: number }, walls: readonly Blocker[], px: number, py: number, pz: number): boolean {
  const dx = px - s.x;
  const dz = pz - s.z;
  for (const w of walls) {
    const ex = w.b[0] - w.a[0];
    const ez = w.b[1] - w.a[1];
    const den = dx * ez - dz * ex;
    if (Math.abs(den) < 1e-9) continue;
    const ax = w.a[0] - s.x;
    const az = w.a[1] - s.z;
    // t along lamp -> point, k along the wall a -> b
    const t = (ax * ez - az * ex) / den;
    if (t <= 1e-6 || t >= 1 - 1e-6) continue;
    const k = (ax * dz - az * dx) / den;
    if (k < 0 || k > 1) continue;
    const y = s.y + (py - s.y) * t;
    if (y >= w.h) continue;
    const along = k * Math.hypot(ex, ez);
    if (w.gaps.some((g) => along > g.s0 && along < g.s1 && y > g.y0 && y < g.y1 && (!g.head || y < headAt(g.head, along)) && (!g.foot || y > headAt(g.foot, along)))) continue;
    return true;
  }
  return false;
}

/** Index of the room a point lies in; outside every room: the outside zone (rooms.length). */
export function roomIndexAt(floor: Floor, x: number, z: number): number {
  const i = floor.rooms.findIndex((r) => r.points.length >= 3 && pointInPolygon([x, z], r.points));
  return i < 0 ? floor.rooms.length : i;
}

/**
 * The light zone a room index belongs to. Indices past the zone list (the outside zone, rooms.length)
 * and -1 keep their own number, so outdoor lamps still light the lawn when rooms are joined (#160).
 */
export function zoneOf(zones: number[] | null, room: number): number {
  return zones && room >= 0 && room < zones.length ? zones[room] : room;
}

function shoelace(p: readonly Vec2[]): number {
  let a = 0;
  for (let i = 0; i < p.length; i++) {
    const q = p[(i + 1) % p.length];
    a += p[i][0] * q[1] - q[0] * p[i][1];
  }
  return a / 2;
}

function centroid(p: readonly Vec2[]): Vec2 {
  let x = 0;
  let z = 0;
  for (const [px, pz] of p) {
    x += px;
    z += pz;
  }
  return [x / p.length, z / p.length];
}
