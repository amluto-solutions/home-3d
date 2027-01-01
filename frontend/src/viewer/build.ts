// Builds merged, vertex-coloured geometry for one floor: room floors with material patterns, walls
// with door and window openings, edge lines and baked wall shadows.
//
// Walls are grouped into buckets by the direction they face. Every vertex carries a "fold" value and a
// shader patch (see fold.ts) decides per bucket: in the cut view the upper parts disappear; in the tall
// view the walls turned towards the camera are drawn as tinted glass instead.
//   fold = -1        always visible, never glass (furniture, lines of the lower part)
//   fold = b         upper wall part: visible while bucket b stands
//   fold = 16 + b    cut edge: visible while bucket b is cut
//   fold = 32 + b    lower wall part: always visible, glass when the bucket is
//   fold = 48 + b    top face of the lower part at the cut height: visible while bucket b is cut

import { HOUSE_NATURAL, HOUSE_NEON } from "../look-surface.ts";
import { Color, type BufferGeometry } from "three";
import type { Floor, Furniture, Opening, Room, SolarField, Vec2 } from "../model.ts";
import { GANG_TYPES, isLamp, pointInPolygon, polygonArea, STAIR_TYPES } from "../model.ts";
import { freeWallRoomLeft, generateWalls, locateOpening, openingHost, placeWallPlate, slopeTop, wallContinuation, type Wall } from "../geometry/walls.ts";
import { clipConvex, isConvex } from "../geometry/area.ts";
import { fitHead, hangLine, headAt, headCrossings, levelAt, openSpan, roundHole, shapeHead, windowShape } from "../geometry/window-shape.ts";
import { holeInRoom, insetHole, mergeHoles } from "../geometry/holes.ts";
import { ccw } from "../geometry/stair-holes.ts";
import { currentShellDetail, furnitureLook, hasOwnColours, ownModels, pushFurniture, pushRackGear, realRoles } from "./furniture.ts";
import { inGarden, mountBase, packItem, packsVersion } from "../packs.ts";
import { pushOutdoor } from "./outdoor.ts";
import { pushModules } from "./roof.ts";
import type { RoofFace } from "../solar.ts";
import { hangsOf } from "./hangs.ts";
import { cutAbove, cutLinesAbove, FURN_OFFSET, ON_WALL, ON_WALL_UP, OUTSIDE, ALWAYS, CAP_OFFSET, CUT_OFFSET, EDGE_BASE, EDGE_CUT, EDGE_SOFT, EDGE_TOP, type FlatPart, GeoBuffer, LineBuffer, type GeoSlice, type LineSlice, LOWER_OFFSET, pushPrism, triangulate, UPSTAIRS_OFFSET } from "./geo.ts";
import { runAll } from "./slices.ts";
import type { StoredFloor } from "./piece-store.ts";
import { cutTopColor, facadeColor, FLOOR_MARK, hexColor, naturalPalette, palette, paletteKey, signColor, WALL_TINT, wallTinting } from "./palette.ts";
import { layTiles, tilesOf } from "./wall-tiles.ts";
import { FACADE_COLOURS, facadeOf, FLOOR_REAL, PATTERN_FLOORS } from "../surface-materials.ts";

export { FLOOR_REAL } from "../surface-materials.ts";
export { packStairHole, stairHoleParts, stairHoles, uStairHole } from "../geometry/stair-holes.ts";

export { ALWAYS, CUT_OFFSET, FURN_OFFSET, GeoBuffer, LineBuffer, pushPrism, shade } from "./geo.ts";

/** The house's colours: neon, or natural materials while a homely style is on (palette.ts, #436). */
export const NEON = palette(
  { floor: 0x0e1629, slab: 0x0a1120, wall: HOUSE_NEON.wall, wallTop: 0x14303f, edge: 0x37e0ff, edgeSoft: 0x5b7cff },
  {
    floor: 0xd9d3c9,
    slab: 0xc9c3b9,
    wall: HOUSE_NATURAL.wall,
    get wallTop() {
      return cutTopColor() ?? 0xf7f5f1;
    },
    edge: 0x37e0ff,
    edgeSoft: 0x5b7cff,
  },
);

// #635's floors take the atlas's empty tile: their pattern is their own (surface-fx.ts)
const TILES: Record<string, [number, number]> = { wood: [0, 0], oak: [1, 0], tiles: [2, 0], carpet: [0, 1], stone: [1, 1], concrete: [2, 1], herringbone: [0, 1], large_tiles: [0, 1], vinyl: [0, 1] };
const NEON_FLOOR: Record<string, number> = { wood: 0x111a2e, oak: 0x131b2d, tiles: 0x0e182f, carpet: 0x10152b, stone: 0x0f172b, concrete: 0x111827, herringbone: 0x121b2f, large_tiles: 0x0f1830, vinyl: 0x12192c };
const floorLook = (colors: Record<string, number>) => Object.fromEntries(Object.keys(TILES).map((k) => [k, { color: colors[k], tile: TILES[k] }]));

/** Floor tint and pattern tile (column, row in the pattern atlas) per floor material; the homely styles' are the real materials. */
export const FLOOR_LOOK: Record<string, { color: number; tile: [number, number] }> = palette(floorLook(NEON_FLOOR), floorLook(FLOOR_REAL));

/**
 * The structure an own floor colour keeps from its material (#644): what the styles' shader reads from the material's own
 * colour (theme.ts FLOOR_STRUCTURE, the same rule).
 */
export function floorMark(material: string): number {
  if ((PATTERN_FLOORS as readonly string[]).includes(material)) return FLOOR_MARK.own;
  const c = new Color(FLOOR_REAL[material] ?? FLOOR_REAL.wood);
  const mx = Math.max(c.r, c.g, c.b);
  const sat = (mx - Math.min(c.r, c.g, c.b)) / mx;
  return c.r - c.b > 0.16 && sat > 0.2 ? FLOOR_MARK.planks : sat < 0.12 && mx > 0.55 ? FLOOR_MARK.joints : FLOOR_MARK.grain;
}

/** A room's floor top: its material's colour as built and, where own colours are built in, the room's own (#644). */
export interface RoomTop {
  color: number;
  /** `mark`: the structure (FLOOR_MARK). `natural`: built in natural materials (a Homely style), not for Realistic. */
  own?: { color: number; mark: number; natural: boolean };
}

/** The floor's highlight when its room is selected. */
const ACTIVE_FLOOR = new Color(0x1a2a4d);
/** The light of motion in a room on its floor (linear: a warm white). */
const MOTION_LIGHT = new Color(1, 0.84, 0.5);

/**
 * The colour a room's floor top is drawn in: its own or its material's, under the heatmap's tint, the light of motion and
 * the selection. The heatmap covers own colours (its scale must read alike in every room); so does the selection in
 * Realistic, whose highlight is made from the neon colours. Otherwise an own colour keeps its mark. `sign`: the tint is a
 * warning's, which every style shows as it is (palette.ts SIGN_MARK). `open`: the light on the open room says already
 * which one it is (focus.ts), so its floor keeps its colour; only the dark floors of the neon looks glow a little (#869).
 */
export function roomTopColor(top: RoomTop, s: { tint?: readonly [number, number, number]; sign?: boolean; glow?: boolean; active?: boolean; open?: boolean } = {}): Color {
  const own = top.own && !s.tint && (!s.active || s.open || top.own.natural) ? top.own : null;
  const c = new Color(own ? own.color : top.color);
  // heatmap: a clear, saturated floor colour (the room light is dimmed meanwhile)
  if (s.tint) c.lerp(new Color(...s.tint).multiplyScalar(0.6), 0.9);
  // motion lights the room: a warm light on its floor (a warning's colour wins)
  else if (s.glow) c.lerp(MOTION_LIGHT, 0.6);
  if (s.active && !(s.open && !s.tint && (own || c.g > ACTIVE_FLOOR.g))) c.lerp(ACTIVE_FLOOR, s.tint ? 0.3 : 0.75);
  if (s.tint && s.sign) return signColor(c);
  const up = own ? own.mark * WALL_TINT : 0;
  return c.setRGB(c.r + up, c.g + up, c.b + up);
}

/** Opening resolved onto its wall, as needed for frames, sashes and blinds. */
export interface OpeningInfo {
  opening: Opening;
  /** Fold bucket of the wall it sits in. */
  bucket: number;
  /** Start of the opening on the wall axis and the axis direction (x, z). */
  start: Vec2;
  axis: Vec2;
  width: number;
  /** Unit normal pointing into the opening's room. */
  toRoom: Vec2;
  /** Distance from the wall axis to the room-side face and to the other face. */
  faceRoom: number;
  faceOut: number;
  sill: number;
  top: number;
  /** A shaped window's head (#663): points along the opening (from `start`) and their heights; a rectangle has none. */
  head?: Vec2[];
  /** A round window's lower half, at the head's places. */
  foot?: Vec2[];
  /** The line a straight blind hangs along over an arch or a circle. */
  hang?: Vec2[];
  /** True when the sash hinge is at the start of the opening (as seen along the axis). */
  hingeAtStart: boolean;
  exterior: boolean;
  /** Items hang here (cover-fit.ts): one that is its blind, one in the room in place of its decoration. */
  blind?: boolean;
  dressed?: boolean;
}

export interface FloorGeometry {
  floor: BufferGeometry;
  /** Triangle ranges of room tops (for picking and highlighting) with their colours. */
  roomTris: ({ roomId: string; start: number; end: number } & RoomTop)[];
  /** First floor triangle that is the top of an outdoor area on a room (#566): a tap goes through it. */
  areaTops: number;
  /** Openings cut into the floor (stairwells, galleries): the light surface leaves them out. */
  holes: Vec2[][];
  /** Walls (with folding upper parts) and furniture. */
  walls: BufferGeometry;
  /** The walls' own triangles come first in `walls`: this many (#635: the facades' patterns look only at them). */
  wallTris?: number;
  /** The joints of tiled walls (#923, wall-tiles.ts); only on a floor that has some. */
  tileJoints?: BufferGeometry;
  /** Water surfaces of pools (see-through: the basin shows below). */
  water: BufferGeometry;
  lines: BufferGeometry;
  /** Multiply layer darkening the floor along walls and under furniture (baked occlusion). */
  shadow: BufferGeometry;
  /** Outward direction (x, z) of each fold bucket; null for interior walls. Index = bucket id. */
  buckets: (Vec2 | null)[];
  openings: OpeningInfo[];
  walls2d: Wall[];
  /** Room pairs joined by "no wall": one space, also for the light. */
  openRooms: [string, string][];
  /** Fold bucket of each wall in walls2d. */
  wallBuckets: number[];
  /**
   * Triangle ranges of furniture in `walls`, for tapping furniture in 3D. `line` and `shadow` are the vertex ranges of
   * its edges in `lines` and its contact shadow in `shadow` (#268: hiding an item collapses all three in place).
   */
  furnitureTris: { id: string; start: number; end: number; line?: [number, number]; shadow?: [number, number] }[];
  /**
   * Racks with gear (#121): their gear is not in `walls`; the viewer draws it on its own (buildRackGear), in detail
   * near the camera and as slabs further away.
   */
  racks: RackGearAt[];
  /** Under roof slopes: the roof's underside above a plan point, in floor coordinates (null = no roof there). */
  roofUnder?: (x: number, z: number) => number | null;
}

export const SLAB = 0.2;

/** How far a floor's walls start below it: at the top of the walls of the storey below, when those end a little lower than the slab is thick (a light line ran around the house between them). */
export function wallFoot(floors: readonly Pick<Floor, "elevation" | "height">[], elevation: number): number {
  const gap = elevation - Math.max(...floors.filter((f) => f.elevation < elevation - 1).map((f) => f.elevation + f.height));
  return gap > SLAB && gap <= 0.6 ? gap : SLAB;
}
/**
 * A wall ends under a roof at its underside, but never lower than 5 cm: where the underside lies this far below
 * the floor, even that stub would show above the roof's top face (0.14 m slab), so the wall is left out there.
 */
const BURIED = -0.06;
/** How far the slab under a doorway stays below the floor. */
const DOORWAY_DROP = 0.01;
/** How far the wall ends below a door that starts above the floor: the step in front of it is as high and reaches into the wall. */
const RAISED_DROP = 0.002;
/** Fold buckets a floor can have (fold = 16 · kind + bucket, one bit each in the shader's masks). */
const MAX_BUCKETS = 16;
/** Outer walls facing within this angle of each other share a bucket (radians, 1°). */
const SAME_FACING = Math.PI / 180;

const turnBetween = (a: number, b: number) => Math.abs(((((a - b) % (2 * Math.PI)) + 3 * Math.PI) % (2 * Math.PI)) - Math.PI);

/**
 * Outer walls grouped by the direction they face (#1189, NeonPlan 3D 3.5.1): walls within 1° share a group, whose
 * direction is the length-weighted mean of theirs. More directions than `max` (a round tower): the two closest groups
 * are merged until they fit. Returns each group's outward unit normal and each wall's group.
 */
export function facingGroups(walls: { out: Vec2; len: number }[], max: number): { normals: Vec2[]; of: number[] } {
  const groups: { x: number; z: number; ang: number; ids: number[] }[] = [];
  const add = (g: (typeof groups)[number], x: number, z: number) => {
    g.x += x;
    g.z += z;
    g.ang = Math.atan2(g.z, g.x);
  };
  walls.forEach((w, i) => {
    const ang = Math.atan2(w.out[1], w.out[0]);
    const x = w.out[0] * Math.max(w.len, 1e-3);
    const z = w.out[1] * Math.max(w.len, 1e-3);
    const g = groups.find((g) => turnBetween(g.ang, ang) < SAME_FACING);
    if (g) {
      add(g, x, z);
      g.ids.push(i);
    } else groups.push({ x, z, ang, ids: [i] });
  });
  while (groups.length > max) {
    let [bi, bj, gap] = [0, 1, Infinity];
    for (let i = 0; i < groups.length; i++)
      for (let j = i + 1; j < groups.length; j++) {
        const d = turnBetween(groups[i].ang, groups[j].ang);
        if (d < gap) [bi, bj, gap] = [i, j, d];
      }
    const [gone] = groups.splice(bj, 1);
    add(groups[bi], gone.x, gone.z);
    groups[bi].ids.push(...gone.ids);
  }
  const of: number[] = [];
  groups.forEach((g, gi) => g.ids.forEach((i) => (of[i] = gi)));
  return { normals: groups.map((g) => [g.x / (Math.hypot(g.x, g.z) || 1), g.z / (Math.hypot(g.x, g.z) || 1)] as Vec2), of };
}
const SHADOW_WIDTH = 0.42;
const SHADOW_DARK = 0.42;

/** Openings placed on a wall, as spans along its axis (metres from wall.a). */
interface Span {
  s0: number;
  s1: number;
  sill: number;
  top: number;
  info: OpeningInfo;
  /** A shaped window's head in the wall's own measure (#663), and a round one's foot. */
  head?: Vec2[];
  foot?: Vec2[];
  /** The part of an opening reaching into the next wall across a transition (#624): cuts it, draws no frame lines. */
  cont?: boolean;
}

/** A stair up to the floor above: a built-in one, or a pack item with a hole for it in that floor. */
const isStair = (type: string): boolean => STAIR_TYPES.has(type) || !!packItem(type)?.hole || !!packItem(type)?.opening;

/** How far above the ceiling a stair's tread still ends with it. */
const TREAD_OVER = 0.06;
/** Where a stair is cut: at the ceiling `y`, or just over a level face that lies a little above it. */
function stepNear(buf: GeoBuffer, fromTri: number, y: number): number {
  let top = y;
  const pos = buf.p;
  for (let i = fromTri * 9; i < pos.length; i += 9) {
    const h = pos[i + 1]!;
    if (h > top && h < y + TREAD_OVER && Math.abs(pos[i + 4]! - h) < 1e-5 && Math.abs(pos[i + 7]! - h) < 1e-5) top = h + 0.001;
  }
  return top;
}

/**
 * A stair's top step lies on the edge of the floor above, level with it: the two flickered through each other (#869).
 * Every level face there comes up by a few millimetres, less than a rug. What is higher up is the railing: its bars and
 * posts are joined to the handrail with faces that touch, and stay as they are.
 */
const STEP_PROUD = 0.004;
/** The floor above lies at most this far over the ceiling (metres); a railing begins higher. */
const STEP_MOST = 0.6;
export function liftSteps(p: number[], from: number, stride: 6 | 9, ceiling: number): void {
  for (let i = from; i < p.length; i += stride) {
    const y = p[i + 1]!;
    if (y < ceiling + TREAD_OVER || y > ceiling + STEP_MOST || Math.abs(p[i + 4]! - y) > 1e-5 || (stride === 9 && Math.abs(p[i + 7]! - y) > 1e-5)) continue;
    for (let k = i + 1; k < i + stride; k += 3) p[k] = y + STEP_PROUD;
  }
}

/** Distance of a point from a segment. */
function segmentDistance(p: Vec2, a: Vec2, b: Vec2): number {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const l2 = dx * dx + dz * dz || 1;
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / l2));
  return Math.hypot(p[0] - (a[0] + dx * t), p[1] - (a[1] + dz * t));
}

/** An edge this much further off than the nearest one (m) can still be the one a side near a corner stands on. */
const NEAR_CORNER = 0.12;

/** Where corners of the rooms lie along a wall, between its ends (m from its start). */
function cornersAlong(rooms: readonly Room[], wall: Wall, ax: Vec2): number[] {
  const len = Math.hypot(wall.b[0] - wall.a[0], wall.b[1] - wall.a[1]);
  const out: number[] = [];
  for (const r of rooms)
    for (const q of r.points) {
      const [dx, dz] = [q[0] - wall.a[0], q[1] - wall.a[1]];
      const t = dx * ax[0] + dz * ax[1];
      const off = dz * ax[0] - dx * ax[1];
      if (t > 0.01 && t < len - 0.01 && off < wall.left + 0.05 && off > -wall.right - 0.05 && !out.some((o) => Math.abs(o - t) < 1e-3)) out.push(t);
    }
  return out.sort((a, b) => a - b);
}

/**
 * Wall colours (#437, from NeonPlan 3D 3.1, MIT, (c) 2026 Mastershort): a wall side facing into a room takes that room's
 * colour for the nearest of its edges (each side of a shared wall belongs to its own room), a side facing out takes
 * the facade colour. Undefined unless colours are built in (the Homely styles, Realistic) and something is coloured:
 * then every side keeps the wall colour.
 */
export function wallColors(floor: Floor): ((a: Vec2, b: Vec2, nx: number, nz: number) => number | null) | undefined {
  if (!wallTinting()) return undefined;
  const facade = facadeColor();
  const rooms = floor.rooms.filter((r) => r.points.length >= 3);
  const finishes = rooms.some((r) => r.facades?.some(Boolean));
  if (facade === null && !finishes && !rooms.some((r) => r.wall_color || r.wall_colors?.some(Boolean)) && !floor.walls?.some((w) => w.color)) return undefined;
  // the room's edge a side facing (nx, nz) stands on: the nearest one; close to a corner the one that runs along the side
  // (a narrow piece there, as under a roof, took the next wall's colour)
  const edgeOf = (room: Room, p: Vec2, nx: number, nz: number) => {
    const edges = room.points.map((q, i) => {
      const r = room.points[(i + 1) % room.points.length];
      const along = Math.abs((r[0] - q[0]) * nx + (r[1] - q[1]) * nz) < 0.3 * Math.hypot(r[0] - q[0], r[1] - q[1]);
      return { i, along, d: segmentDistance(p, q, r) };
    });
    const nearest = (list: typeof edges) => list.reduce((m, e) => (e.d < m.d ? e : m));
    const near = nearest(edges);
    const beside = edges.filter((e) => e.along && e.d < near.d + NEAR_CORNER);
    return (beside.length ? nearest(beside) : near).i;
  };
  return (a, b, nx, nz) => {
    // a probe 5 cm in front of the side tells which room it faces
    const m: Vec2 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const p: Vec2 = [m[0] + nx * 0.05, m[1] + nz * 0.05];
    const room = rooms.find((r) => pointInPolygon(p, r.points));
    if (!room) {
      // an outer face: the finish of the room behind it (#635), probed through the wall
      if (finishes)
        for (let d = 0.1; d < 1.6; d += 0.1) {
          const q: Vec2 = [m[0] - nx * d, m[1] - nz * d];
          const inner = rooms.find((r) => pointInPolygon(q, r.points));
          if (!inner) continue;
          const f = facadeOf(inner, edgeOf(inner, q, nx, nz));
          return f ? (f === "render" && facade !== null ? facade : FACADE_COLOURS[f]) : facade;
        }
      return facade;
    }
    const best = edgeOf(room, p, nx, nz);
    return hexColor(room.wall_colors?.[best]) ?? hexColor(room.wall_color);
  };
}

/**
 * Equal items that stand into each other at the same turn and height (a row of cushions on a bench) have their faces in
 * one plane, and those flicker: how much smaller (m) the later ones are drawn so that each has a face of its own.
 */
export function twins(furniture: Furniture[]): Map<Furniture, number> {
  const out = new Map<Furniture, number>();
  const same = new Map<string, Furniture[]>();
  for (const f of furniture) {
    const key = `${f.type}|${f.rotation}|${f.w}|${f.d}|${f.h}|${f.mount_y ?? ""}`;
    const before = same.get(key);
    if (!before) {
      same.set(key, [f]);
      continue;
    }
    const a = (f.rotation * Math.PI) / 180;
    const taken = new Set<number>();
    for (const o of before) {
      const [x, z] = [f.x - o.x, f.z - o.z];
      if (Math.abs(x * Math.cos(a) + z * Math.sin(a)) < f.w && Math.abs(z * Math.cos(a) - x * Math.sin(a)) < f.d) taken.add(out.get(o) ?? 0);
    }
    for (let k = 0; k < 5; k++) {
      if (taken.has(k * 0.003)) continue;
      if (k) out.set(f, k * 0.003);
      break;
    }
    before.push(f);
  }
  return out;
}

export function buildFloorGeometry(...args: Parameters<typeof floorGeometrySteps>): FloorGeometry {
  return runAll(floorGeometrySteps(...args));
}

/**
 * buildFloorGeometry in steps (run 6 speed): it stops for now (`yield`) after each part and each item, so a new home's
 * floors can be modelled in short slices (slices.ts) with the page free in between. Run to the end, the same result.
 */
export function* floorGeometrySteps(
  floor: Floor,
  wallExterior: number,
  wallInterior: number,
  holes: Vec2[][] = [],
  /** Solar fields standing in this floor's garden, with their ground. */
  solar: { face: RoofFace; field: SolarField }[] = [],
  /**
   * The roof's underside above a plan point, relative to this floor (null = no roof there). Walls end
   * there: knee walls at the eaves, gables up to the ridge, inner walls cut by the slope.
   */
  roofUnder?: (x: number, z: number) => number | null,
  /**
   * Under a dormer: how high a wall whose own top is `top` rises there, relative to this floor (null = not above its
   * top). The roof above still cuts it (#480, NeonPlan 3D 3.4.2). Left out without dormers.
   */
  roofRise?: (x: number, z: number, top: number) => number | null,
  /** The roof's underside over the items, also where no slope starts on this floor: they end under it (#686). */
  itemRoof: ((x: number, z: number) => number | null) | undefined = roofUnder,
  /** How far the walls start below the floor (wallFoot). */
  foot = SLAB,
): Generator<void, FloorGeometry, void> {
  const { walls, open: openRooms } = generateWalls(floor.rooms, { exterior: wallExterior, interior: wallInterior }, floor.walls ?? []);
  // the top of a wall at a point: its own height (a sloping wall's at that point; under a dormer up to where the
  // dormer's front starts), or the roof above when lower
  const topAt = (x: number, z: number, H: number, wall?: Wall): number => {
    let own = wall?.slope ? Math.min(H, slopeTop(wall.slope, x, z)) : H;
    const up = roofRise && roofUnder && !wall?.slope ? roofRise(x, z, H) : null;
    if (up !== null && up > own) own = up;
    const r = roofUnder ? roofUnder(x, z) : null;
    return r === null ? own : Math.max(0.05, Math.min(own, r));
  };
  // the highest a wall rises anywhere under a dormer: its pieces reach up to there, the roof cuts them
  const reachOf = (wall: Wall, H: number): number => {
    if (!roofRise || !roofUnder || wall.slope) return H;
    const len = Math.hypot(wall.b[0] - wall.a[0], wall.b[1] - wall.a[1]);
    const n = Math.max(2, Math.ceil(len / 0.1) + 1);
    const probes: Vec2[] = [...wall.footprint, ...Array.from({ length: n }, (_, i): Vec2 => [wall.a[0] + ((wall.b[0] - wall.a[0]) * i) / (n - 1), wall.a[1] + ((wall.b[1] - wall.a[1]) * i) / (n - 1)])];
    let top = H;
    for (const [x, z] of probes) top = Math.max(top, roofRise(x, z, H) ?? H);
    return top;
  };
  // a wall under a roof that lies below this floor's own level there (the corner of a room beside a hip, #638):
  // even the shortest stub would stand out above the roof's top face, so nothing is built there
  const buried = (x: number, z: number): boolean => {
    const r = roofUnder ? roofUnder(x, z) : null;
    return r !== null && r < BURIED;
  };
  // the lowest wall top along a stretch of a wall (sampled), for openings and the top edge line
  const lowestTop = (a: Vec2, ax: Vec2, s0: number, s1: number, H: number, wall?: Wall): number => {
    if (!roofUnder && !wall?.slope) return H;
    // the samples decide: under a dormer they may lie above the wall's own height (#480)
    let lo = roofRise ? Infinity : H;
    const n = Math.max(2, Math.ceil((s1 - s0) / 0.25) + 1);
    for (let i = 0; i < n; i++) {
      const s = s0 + ((s1 - s0) * i) / (n - 1);
      lo = Math.min(lo, topAt(a[0] + ax[0] * s, a[1] + ax[1] * s, H, wall));
    }
    return lo;
  };

  // ---------------------------------------------------------------- floors (with stair holes)
  const floorBuf = new GeoBuffer(true, true);
  const roomTris: FloorGeometry["roomTris"] = [];
  const holeLines = new LineBuffer();
  const cutHoles: Vec2[][] = [];
  for (const room of floor.rooms) {
    if (room.points.length < 3) continue;
    const poly = ccw(room.points);
    const look = FLOOR_LOOK[room.floor_material] ?? FLOOR_LOOK.wood;
    // the room's own floor colour over its material (#644, from NeonPlan 3D 4.3.0, MIT, Mastershort), where wall colours show
    const tint = wallTinting() ? hexColor(room.floor_color) : null;
    const colours: RoomTop = { color: look.color, ...(tint === null ? {} : { own: { color: tint, mark: floorMark(room.floor_material), natural: naturalPalette() } }) };
    const top = roomTopColor(colours);
    // an opening snapped to the room's edge is still cut, a few millimetres in from it
    // an opening across a room line is cut in every room it covers: here, the part inside this room (#353)
    // the openings are clipped one by one and only then merged: an opening joined with the stairs' own hole before
    // (overlapping, no longer convex) and reaching past the room was not cut at all (#375)
    const parts = holes.flatMap((h) => {
      if (holeInRoom(h, poly)) return [h];
      if (!isConvex(h)) return [];
      const part = clipConvex(poly, h);
      return part.length >= 3 && Math.abs(polygonArea(part)) > 0.01 ? [ccw(part)] : [];
    });
    const inside = mergeHoles(parts).map((h) => insetHole(ccw(h), 0.003));
    cutHoles.push(...inside);
    const all = [...poly, ...inside.flat()];
    const start = floorBuf.count;
    for (const [i, j, l] of triangulate(poly, inside)) {
      const a = all[i];
      const b = all[j];
      const c = all[l];
      floorBuf.tri([a[0], 0, a[1]], [c[0], 0, c[1]], [b[0], 0, b[1]], top, top, top, [a[0], a[1], c[0], c[1], b[0], b[1]], ALWAYS, look.tile);
    }
    roomTris.push({ roomId: room.id, start, end: floorBuf.count, ...colours });
    const slab = new Color(NEON.slab);
    const sides = (ring: Vec2[]) => {
      for (let i = 0; i < ring.length; i++) {
        const a = ring[i];
        const b = ring[(i + 1) % ring.length];
        floorBuf.tri([a[0], -SLAB, a[1]], [a[0], 0, a[1]], [b[0], 0, b[1]], slab);
        floorBuf.tri([a[0], -SLAB, a[1]], [b[0], 0, b[1]], [b[0], -SLAB, b[1]], slab);
      }
    };
    sides(poly);
    for (const h of inside) {
      // the hole's inner faces look into the hole
      sides([...ccw(h)].reverse());
      for (let i = 0; i < h.length; i++) {
        const a = h[i];
        const b = h[(i + 1) % h.length];
        // a bright rim like the walls' tops, so the opening reads from above
        holeLines.seg([a[0], 0.006, a[1]], [b[0], 0.006, b[1]], EDGE_TOP);
        holeLines.seg([a[0], -SLAB, a[1]], [b[0], -SLAB, b[1]], EDGE_SOFT);
      }
    }
  }

  yield;
  // ---------------------------------------------------------------- buckets and openings
  const bucketIndex = new Map<string, number>();
  const buckets: (Vec2 | null)[] = [];
  const wallBucket = new Map<Wall, number>();
  // free walls drawn as outer walls (rooms on one side only): their room side, so they turn to glass and carry
  // blinds outside like the room's own outer walls (#542)
  const freeOuter = new Map<Wall, boolean>();
  for (const wall of walls) {
    if (!wall.free) continue;
    const left = freeWallRoomLeft(wall, floor.rooms);
    if (left !== null) freeOuter.set(wall, left);
  }
  // outer walls are grouped by the direction they really face, so each turns to glass at its own angle (#1189):
  // eight fixed sectors put a turned room's walls into a neighbouring sector's bucket
  const outer = walls.flatMap((wall) => {
    const freeLeft = freeOuter.get(wall);
    if (!wall.exterior && freeLeft === undefined) return [];
    const dx = wall.b[0] - wall.a[0];
    const dz = wall.b[1] - wall.a[1];
    const l = Math.hypot(dx, dz) || 1;
    const k = freeLeft === false ? -1 : 1;
    return [{ wall, out: [(k * dz) / l, (-k * dx) / l] as Vec2, len: l }]; // right normal: away from the room
  });
  const faces = facingGroups(outer, MAX_BUCKETS - 1);
  const groupOf = new Map(outer.map((o, i) => [o.wall, faces.of[i]]));
  for (const wall of walls) {
    const g = groupOf.get(wall);
    const key = g === undefined ? "interior" : `g${g}`;
    const normal: Vec2 | null = g === undefined ? null : faces.normals[g];
    let b = bucketIndex.get(key);
    if (b === undefined) {
      b = buckets.length;
      bucketIndex.set(key, b);
      buckets.push(normal);
    }
    wallBucket.set(wall, b);
  }

  const spans = new Map<Wall, Span[]>();
  const openings: OpeningInfo[] = [];
  for (const o of floor.openings) {
    const host = openingHost(o, floor.rooms, floor.walls ?? []);
    if (!host) continue;
    const hit = locateOpening(walls, o, host);
    if (!hit) continue;
    const { wall, s } = hit;
    const ax: Vec2 = unit([wall.b[0] - wall.a[0], wall.b[1] - wall.a[1]]);
    const len = Math.hypot(wall.b[0] - wall.a[0], wall.b[1] - wall.a[1]);
    // across a transition without a wall the opening may reach into the wall carrying on in line (#624)
    const prev = s - o.width / 2 < -1e-6 ? wallContinuation(walls, wall, false) : null;
    const next = s + o.width / 2 > len + 1e-6 ? wallContinuation(walls, wall, true) : null;
    const lenOf = (w: Wall | null) => (w ? Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]) : 0);
    const lo = -lenOf(prev);
    const hi = len + lenOf(next);
    const width = Math.min(o.width, hi - lo);
    const s0 = Math.max(lo, Math.min(hi - width, s - width / 2));
    // in a free wall the "room" side is the side with the rooms, else the left of the wall as drawn; an outer wall has its room on the left, whatever
    // room the opening was given (a window filed under the neighbouring room had its blind inside, #542)
    const hp = host.room.points;
    const freeLeft = freeOuter.get(wall);
    const roomLeft = wall.free
      ? (freeLeft ?? ax[0] * (hp[1][0] - hp[0][0]) + ax[1] * (hp[1][1] - hp[0][1]) > 0)
      : wall.exterior || wall.roomLeft === o.room_id;
    const nLeft: Vec2 = [-ax[1], ax[0]];
    const toRoom: Vec2 = roomLeft ? nLeft : [-nLeft[0], -nLeft[1]];
    let top = Math.min(lowestTop(wall.a, ax, s0, s0 + width, wallHeight(wall, floor.height), wall) - 0.02, o.sill + o.height);
    let sill = Math.max(0, Math.min(o.sill, top - 0.1));
    // looking at the wall from the room, "right" is (toRoom.z, -toRoom.x)
    const right: Vec2 = [toRoom[1], -toRoom[0]];
    const startIsLeft = ax[0] * right[0] + ax[1] * right[1] > 0;
    // a sloped top or a peak: each point of the head ends below the wall's own top there (#663)
    const shape = shapeHead(o, width, startIsLeft);
    const wallTop = (x: number) => topAt(wall.a[0] + ax[0] * (s0 + x), wall.a[1] + ax[1] * (s0 + x), wallHeight(wall, floor.height), wall) - 0.02;
    let fit = shape && fitHead(shape, o.sill, wallTop);
    const hole = fit && windowShape(o) === "round" ? roundHole(o, fit.head) : null;
    if (fit && windowShape(o) === "round") fit = hole;
    if (fit) ({ top, sill } = fit);
    const foot = hole?.foot;
    const info: OpeningInfo = {
      opening: o,
      bucket: wallBucket.get(wall)!,
      start: [wall.a[0] + ax[0] * s0, wall.a[1] + ax[1] * s0],
      axis: ax,
      width,
      toRoom,
      faceRoom: roomLeft ? wall.left : wall.right,
      faceOut: roomLeft ? wall.right : wall.left,
      sill,
      top,
      ...(fit ? { head: fit.head } : {}),
      ...(foot ? { foot } : {}),
      ...(fit && fit.head.length > 3 ? { hang: hangLine(width, o.sill + o.height, (x) => wallTop(x) - 0.07) } : {}),
      hingeAtStart: (o.hinge === "left") === startIsLeft,
      exterior: wall.exterior || freeLeft !== undefined,
    };
    for (const m of floor.furniture) {
      if (m.opening !== o.id || /film|insect|pollen|fly_/.test(m.type)) continue;
      if (o.cover ? o.cover === m.entity : m.entity?.startsWith("cover.")) info.blind = true;
      if ((m.x - info.start[0]) * toRoom[0] + (m.z - info.start[1]) * toRoom[1] > 0) info.dressed = true;
    }
    openings.push(info);
    let list = spans.get(wall);
    if (!list) spans.set(wall, (list = []));
    const headFrom = (at: (x: number) => number) => (fit ? { head: fit.head.map(([x, y]): Vec2 => [at(x), y]), ...(foot ? { foot: foot.map(([x, y]): Vec2 => [at(x), y]) } : {}) } : {});
    list.push({ s0, s1: s0 + width, sill, top, info, ...headFrom((x) => s0 + x) });
    for (const w of [prev, next]) {
      if (!w) continue;
      // the same stretch in the next wall's own measure
      const t = (k: number) => (wall.a[0] + ax[0] * k - w.a[0]) * ax[0] + (wall.a[1] + ax[1] * k - w.a[1]) * ax[1];
      const c0 = Math.max(0, t(s0));
      const c1 = Math.min(lenOf(w), t(s0 + width));
      if (c1 - c0 < 1e-4) continue;
      let more = spans.get(w);
      if (!more) spans.set(w, (more = []));
      more.push({ s0: c0, s1: c1, sill, top, info, cont: true, ...headFrom((x) => t(s0 + x)) });
    }
  }

  yield;
  // ---------------------------------------------------------------- wall solids
  const cut = Math.min(floor.cut_height, floor.height);
  const wallBuf = new GeoBuffer();
  const floorSide = wallColors(floor);
  const tiled = floor.rooms.filter((r) => r.points.length >= 3).some((r) => r.points.some((_, i) => tilesOf(r, i))) ? floor.rooms.filter((r) => r.points.length >= 3) : null;
  const joints = tiled ? new GeoBuffer(true, true) : null;
  for (const wall of walls) {
    const wallStart = wallBuf.count;
    const b = wallBucket.get(wall)!;
    const ax = unit([wall.b[0] - wall.a[0], wall.b[1] - wall.a[1]]);
    const list = (spans.get(wall) ?? []).sort((p, q) => p.s0 - q.s0);
    // a wall drawn on its own may have a colour of its own, on both sides (#460)
    const ownColour = wall.free && floorSide ? hexColor(floor.walls?.find((w) => w.id === wall.free)?.color) : null;
    const sideColor = ownColour !== null ? () => ownColour : floorSide;
    // The inside of an opening (#921): its frame stands in the middle of the wall, and each half goes with the wall's face
    // on that side: the room's colour up to the frame, the facade's beyond it.
    const nLeft: Vec2 = [-ax[1], ax[0]];
    const middle = (wall.left - wall.right) / 2;
    const tOf = (p: Vec2) => (p[0] - wall.a[0]) * ax[0] + (p[1] - wall.a[1]) * ax[1];
    const across = (p: Vec2) => (p[0] - wall.a[0]) * nLeft[0] + (p[1] - wall.a[1]) * nLeft[1] - middle;
    // edges in one line are one wall: where another begins, its colour does
    const corners = sideColor && ownColour === null ? cornersAlong(floor.rooms, wall, ax) : [];
    const alongParts = (p: Vec2, q: Vec2) => {
      const [tp, tq] = [tOf(p), tOf(q)];
      const inside = corners.filter((t) => t > Math.min(tp, tq) + 1e-3 && t < Math.max(tp, tq) - 1e-3);
      if (!inside.length) return null;
      if (tp > tq) inside.reverse();
      const k = across(p) + across(q) > 0 ? 1 : -1;
      const stops = [p, ...inside.map((t): Vec2 => [p[0] + ((q[0] - p[0]) * (t - tp)) / (tq - tp), p[1] + ((q[1] - p[1]) * (t - tp)) / (tq - tp)]), q];
      const parts: { to: Vec2; color: number | null }[] = [];
      for (let i = 1; i < stops.length; i++) {
        const color = sideColor!(stops[i - 1], stops[i], nLeft[0] * k, nLeft[1] * k);
        const last = parts[parts.length - 1];
        if (last && last.color === color) last.to = stops[i];
        else parts.push({ to: stops[i], color });
      }
      return parts.length > 1 ? parts : null;
    };
    const insides = new Map<Span, { left: number | null; right: number | null }>();
    const insideAt = (t: number) => {
      const sp = sideColor && list.find((o) => t > o.s0 - 1e-4 && t < o.s1 + 1e-4);
      if (!sp) return null;
      let c = insides.get(sp);
      if (!c) {
        const s = (sp.s0 + sp.s1) / 2;
        const face = (off: number, k: number) => {
          const p: Vec2 = [wall.a[0] + ax[0] * s + nLeft[0] * off, wall.a[1] + ax[1] * s + nLeft[1] * off];
          return sideColor(p, p, nLeft[0] * k, nLeft[1] * k);
        };
        insides.set(sp, (c = { left: face(wall.left, 1), right: face(-wall.right, -1) }));
      }
      return c;
    };
    /** The two halves of a sill or of an opening's head; null: in the wall's plain colours. */
    const halves = (poly: Vec2[], t: number): FlatPart[] | null => {
      const c = insideAt(t);
      if (!c) return null;
      return [
        { poly: clipAlong(poly, wall.a, nLeft, middle, Infinity), color: c.left },
        { poly: clipAlong(poly, wall.a, nLeft, -Infinity, middle), color: c.right },
      ].filter((h) => h.poly.length >= 3);
    };
    const H = wallHeight(wall, floor.height);
    // under a dormer it may rise above its own height (#480)
    const reach = reachOf(wall, H);
    // pieces along the axis, cut at every opening edge: each piece leaves out all the openings above it
    // (two windows one above the other, a window over a door), the wall fills what remains
    // (over a shaped window the wall starts at its slanted head, #663: the range's third value)
    const pieces: { t0: number; t1: number; ranges: WallRange[] }[] = [];
    const len = Math.hypot(wall.b[0] - wall.a[0], wall.b[1] - wall.a[1]);
    const stops = [-Infinity, ...new Set(list.flatMap((sp) => (sp.head ? headStops(sp, sp.head, cut, (t) => topAt(wall.a[0] + ax[0] * t, wall.a[1] + ax[1] * t, H, wall)) : [sp.s0, sp.s1]))).values(), Infinity].sort((a, b) => a - b);
    for (let i = 0; i + 1 < stops.length; i++) {
      const t0 = stops[i];
      const t1 = stops[i + 1];
      if (t1 - t0 < 1e-6) continue;
      const mid = Number.isFinite(t0) && Number.isFinite(t1) ? (t0 + t1) / 2 : Number.isFinite(t0) ? t0 + 1 : t1 - 1;
      const covering = list.filter((sp) => sp.s0 < mid && sp.s1 > mid).map((sp) => [sp.foot ? headAt(sp.foot, mid) : sp.info?.opening.type === "door" && sp.sill > 0.01 ? sp.sill - RAISED_DROP : sp.sill, sp.head ? headAt(sp.head, mid) : sp.top, sp.head, sp.foot] as WallRange).sort((a, b) => a[0] - b[0]);
      const ranges: WallRange[] = [];
      let y = -foot;
      let over: Vec2[] | undefined;
      for (const [a, b, head, foot] of covering) {
        // the slab under a doorway ends just below the floor: a top at floor level fights with the room
        // floors over the gap and flickers as a strip in every passage (#290)
        if (a > y + 1e-4) ranges.push(wallRange(y, a < 1e-4 ? -DOORWAY_DROP : a, over, foot));
        if (b >= y) over = head;
        y = Math.max(y, b);
      }
      if (reach > y + 1e-4) ranges.push(wallRange(y, reach, over));
      pieces.push({ t0, t1, ranges });
    }
    // under a roof the pieces are cut into short steps, so each step's top lies in one roof plane
    // under a roof or with a sloping top of its own (D569)
    const underRoof = (roofUnder || wall.slope) && (lowestTop(wall.a, ax, 0, len, H, wall) < H - 1e-3 || reach > H + 1e-3);
    const steps = underRoof
      ? pieces.flatMap((piece) => {
          const t0 = Math.max(piece.t0, -0.5);
          const t1 = Math.min(piece.t1, len + 0.5);
          const n = Math.max(1, Math.ceil((t1 - t0) / 0.3));
          return Array.from({ length: n }, (_, i) => ({ t0: i === 0 ? piece.t0 : t0 + ((t1 - t0) * i) / n, t1: i === n - 1 ? piece.t1 : t0 + ((t1 - t0) * (i + 1)) / n, ranges: piece.ranges, inner0: i > 0, inner1: i < n - 1 }));
        })
      : pieces.map((piece) => ({ ...piece, inner0: false, inner1: false }));
    // a step partly over a roof below the floor is cut finer, and the buried bits are left out (#638)
    const fine = (piece: (typeof steps)[number]): (typeof steps)[number][] => {
      if (!roofUnder) return [piece];
      const poly = clipAlong(wall.footprint, wall.a, ax, piece.t0, piece.t1);
      const hits = poly.filter(([x, z]) => buried(x, z)).length;
      if (hits === 0) return [piece];
      if (hits === poly.length) return [];
      const t0 = Math.max(piece.t0, -0.5);
      const t1 = Math.min(piece.t1, len + 0.5);
      const n = Math.max(1, Math.ceil((t1 - t0) / 0.05));
      return Array.from({ length: n }, (_, i) => ({
        t0: i === 0 ? piece.t0 : t0 + ((t1 - t0) * i) / n,
        t1: i === n - 1 ? piece.t1 : t0 + ((t1 - t0) * (i + 1)) / n,
        ranges: piece.ranges,
        inner0: i > 0 || piece.inner0,
        inner1: i < n - 1 || piece.inner1,
      })).filter((st) => !clipAlong(wall.footprint, wall.a, ax, st.t0, st.t1).every(([x, z]) => buried(x, z)));
    };
    // a step across a jump of the roof (the edge of a dormer's opening) is split where it jumps: built whole, its top
    // slanted across the step from the low roof to the high one (#480, NeonPlan 3D 3.4.2); the lower side's face at the
    // step lies inside the taller one's and is left out. Only with dormers: other plans build as before.
    const jumps = (piece: (typeof steps)[number]): (typeof steps)[number][] => {
      const topOn = (t: number) => topAt(wall.a[0] + ax[0] * t, wall.a[1] + ax[1] * t, H, wall);
      const j = roofRise ? topJump(topOn, Math.max(piece.t0, 0), Math.min(piece.t1, len)) : null;
      if (!j) return [piece];
      const lowFirst = topOn(j[0]) < topOn(j[1]);
      return [
        { ...piece, t1: j[0], inner1: lowFirst },
        { ...piece, t0: j[1], inner0: !lowFirst },
      ];
    };
    // a step with the ridge inside it is split at the ridge: built whole, its top ran straight below it and cut the
    // gable's point off
    const atRidge = (piece: (typeof steps)[number]): (typeof steps)[number][] => {
      const top = (t: number) => topAt(wall.a[0] + ax[0] * t, wall.a[1] + ax[1] * t, H, wall);
      const t0 = Math.max(piece.t0, 0);
      const t1 = Math.min(piece.t1, len);
      const d = (t1 - t0) / 50;
      if (d < 1e-3) return [piece];
      const [y0, y1] = [top(t0), top(t1)];
      const up = (top(t0 + d) - y0) / d;
      const down = (y1 - top(t1 - d)) / d;
      if (up - down < 1e-3) return [piece];
      // where the two slopes meet, if the roof is that high there (a jump or a second bend is none of this)
      const t = (y1 - y0 + up * t0 - down * t1) / (up - down);
      if (!(t > t0 + 1e-3 && t < t1 - 1e-3) || Math.abs(top(t) - (y0 + up * (t - t0))) > 2e-3) return [piece];
      return [
        { ...piece, t1: t, inner1: true },
        { ...piece, t0: t, inner0: true },
      ];
    };
    // a step whose top rises through the height walls are cut at is split right there: its part above that height was left
    // out, a notch in every gable near the eaves
    const atCut = (piece: (typeof steps)[number]): (typeof steps)[number][] => {
      const over = (t: number) => topAt(wall.a[0] + ax[0] * t, wall.a[1] + ax[1] * t, H, wall) - cut;
      let lo = Math.max(piece.t0, 0);
      let hi = Math.min(piece.t1, len);
      if (hi - lo < 1e-3) return [piece];
      const from = over(lo);
      const to = over(hi);
      if (Math.abs(from) < 1e-4 || Math.abs(to) < 1e-4 || from > 0 === to > 0) return [piece];
      for (let i = 0; i < 30; i++) {
        const mid = (lo + hi) / 2;
        if (over(mid) > 0 === from > 0) lo = mid;
        else hi = mid;
      }
      return [
        { ...piece, t1: lo, inner1: true },
        { ...piece, t0: lo, inner0: true },
      ];
    };
    const kept = (underRoof ? steps.flatMap(fine).flatMap(jumps).flatMap(atRidge).flatMap(atCut) : steps).flatMap((piece) => {
      const poly = clipAlong(wall.footprint, wall.a, ax, piece.t0, piece.t1);
      // an opening starting right at the wall's end leaves a piece of no area there: drawn, it stood as a thin
      // plate in the passage (#1158, NeonPlan 3D 3.4.2) – and it is no neighbour that would hide the lintel's end face
      return poly.length < 3 || Math.abs(polygonArea(poly)) < 1e-6 ? [] : [{ piece, poly }];
    });
    for (let i = 0; i < kept.length; i++) {
      const { piece, poly } = kept[i];
      // the faces between two steps of one piece are inside the wall: left out, or they show as stripes
      // through the see-through walls (D180)
      const on = (p: Vec2, t: number) => Math.abs(tOf(p) - t) < 1e-4;
      const skipSide = (p: Vec2, q: Vec2) => (piece.inner0 && on(p, piece.t0) && on(q, piece.t0)) || (piece.inner1 && on(p, piece.t1) && on(q, piece.t1));
      // at an opening's edge the pieces on both sides stand against each other (steps of one piece share its ranges):
      // the end faces are drawn only where the other piece has no wall – the reveal between sill and lintel; drawn
      // whole, they stood as strips from the floor to the top inside the see-through walls (#1182, NeonPlan 3D 3.5.0)
      const prev = i > 0 ? kept[i - 1].piece : null;
      const next = i + 1 < kept.length ? kept[i + 1].piece : null;
      const open0 = prev && prev.ranges !== piece.ranges && Math.abs(prev.t1 - piece.t0) < 1e-6 ? wallGaps(prev.ranges, piece.t0) : null;
      const open1 = next && next.ranges !== piece.ranges && Math.abs(next.t0 - piece.t1) < 1e-6 ? wallGaps(next.ranges, piece.t1) : null;
      const sideBands = open0 || open1 ? (p: Vec2, q: Vec2) => (open0 && on(p, piece.t0) && on(q, piece.t0) ? open0 : open1 && on(p, piece.t1) && on(q, piece.t1) ? open1 : null) : undefined;
      const sideParts = (p: Vec2, q: Vec2) => {
        const t = [piece.t0, piece.t1].find((e) => on(p, e) && on(q, e));
        if (t === undefined && corners.length) return alongParts(p, q);
        const c = t === undefined ? null : insideAt(t);
        if (!c) return null;
        const [d0, d1] = [across(p), across(q)];
        if (d0 * d1 >= 0) return [{ to: q, color: d0 + d1 > 0 ? c.left : c.right }];
        const k = d0 / (d0 - d1);
        return [
          { to: [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k] as Vec2, color: d0 > 0 ? c.left : c.right },
          { to: q, color: d0 > 0 ? c.right : c.left },
        ];
      };
      const inHole = halves(poly, (piece.t0 + piece.t1) / 2);
      // the roof over this step: the lowest point of its footprint decides what is left of each range
      const roofTop = underRoof ? Math.min(...poly.map(([x, z]) => topAt(x, z, H, wall))) : H;
      for (const [y0, y1raw, head, foot] of piece.ranges) {
        if (head || foot) {
          // over a shaped window (#663) or under a round one: the slant lies wholly below or above the cut height (headStops)
          const bottomY = (x: number, z: number) => (head ? headAt(head, tOf([x, z])) : y0);
          const upTo = (x: number, z: number) => (foot ? headAt(foot, tOf([x, z])) : y1raw);
          const topY = (x: number, z: number) => Math.max(bottomY(x, z) + 0.002, underRoof ? Math.min(upTo(x, z), topAt(x, z, H, wall)) : upTo(x, z));
          const below = Math.min(...poly.map(([x, z]) => bottomY(x, z))) < cut - 1e-6;
          const tops = poly.map(([x, z]) => topY(x, z));
          const stands = Math.max(...tops) > cut + 1e-6 && Math.min(...tops) > cut - 1e-3;
          const look = { sideColor, sideParts, bottomParts: inHole, aoFrom: 0, skipSide, sideBands };
          const sillParts = foot ? inHole : null;
          // an arch and a circle bend: their light goes round with them
          const bent = (line?: Vec2[]) => (line && line.length > 3 ? (p: Vec2) => levelAt(line, tOf(p)) : null);
          const topLevel = bent(foot);
          const bottomLevel = bent(head);
          const lifted = !!head || y0 > 0.01;
          if (below) pushPrism(wallBuf, poly, y0, (x, z) => Math.min(cut, topY(x, z)), NEON.wall, NEON.wallTop, { ...look, topParts: stands ? null : sillParts, topLevel: stands ? null : topLevel, bottom: lifted, bottomY, bottomLevel, fold: LOWER_OFFSET + b, topFold: (stands ? CAP_OFFSET : LOWER_OFFSET) + b });
          if (stands) pushPrism(wallBuf, poly, below ? cut : y0, topY, NEON.wall, NEON.wallTop, { ...look, topParts: sillParts, topLevel, fold: b, ...(below ? {} : { bottom: lifted, bottomY, bottomLevel }) });
          continue;
        }
        const y1 = Math.min(y1raw, underRoof ? Math.max(...poly.map(([x, z]) => topAt(x, z, H, wall))) : y1raw);
        if (y1 - y0 < 1e-4 || roofTop - y0 < 0.01) continue;
        const lintel = y0 > 0.01;
        const sloped = underRoof && y1raw > roofTop;
        const topOf = (x: number, z: number) => Math.min(y1raw, topAt(x, z, H, wall));
        // it ends under an opening (not at a doorway's floor): its top is that one's sill
        const sill = y1raw > 0.01 && y1raw < reach - 1e-4 ? inHole : null;
        if (y0 < cut - 1e-6) {
          // the top face at the cut height is only seen while the wall is cut
          const topFold = y1 > cut + 1e-6 ? CAP_OFFSET + b : LOWER_OFFSET + b;
          const capped = sloped && roofTop < cut ? (x: number, z: number) => Math.min(cut, topOf(x, z)) : Math.min(y1, cut);
          pushPrism(wallBuf, poly, y0, capped, NEON.wall, NEON.wallTop, { sideColor, sideParts, topParts: y1 > cut + 1e-6 ? null : sill, bottomParts: inHole, aoFrom: 0, bottom: lintel, fold: LOWER_OFFSET + b, topFold, skipSide, sideBands });
        }
        if (y1 > cut + 1e-6 && roofTop > cut - 1e-4) pushPrism(wallBuf, poly, Math.max(y0, cut), sloped ? (x: number, z: number) => Math.max(cut, topOf(x, z)) : y1, NEON.wall, NEON.wallTop, { sideColor, sideParts, topParts: sill, bottomParts: inHole, aoFrom: 0, fold: b, bottom: lintel && y0 >= cut, skipSide, sideBands });
      }
    }
    if (joints && !wall.free) layTiles(wallBuf, wallStart, ax, tiled!, joints);
    yield;
  }

  const wallTris = wallBuf.count;
  yield;
  // ---------------------------------------------------------------- edges
  const points = walls.flatMap((w) => w.footprint);
  const outline = outlineOf(walls, points);
  const lines = new LineBuffer();
  lines.p.push(...holeLines.p);
  lines.c.push(...holeLines.c);
  lines.f.push(...holeLines.f);
  const spansOf = (w: Wall, keep: (sp: Span) => boolean) => (spans.get(w) ?? []).filter(keep);
  // a wall end an opening reaches stands open below the opening's top: its end face draws no base, cut or corner
  // lines there (#1158, NeonPlan 3D 3.4.2)
  const openEnds = new Map<string, Span>();
  for (const e of outline.edges) {
    const sp = openEndSpan(e, spans.get(e.wall) ?? []);
    if (sp) for (const p of [e.a, e.b]) openEnds.set(vkey(p), sp);
  }
  const openAt = (p: Vec2) => openEnds.has(vkey(p));
  for (const e of outline.edges) {
    const b = wallBucket.get(e.wall)!;
    const open = openEndSpan(e, spans.get(e.wall) ?? []);
    if (open) {
      if (open.sill > 0.005) lines.seg([e.a[0], 0.004, e.a[1]], [e.b[0], 0.004, e.b[1]], EDGE_BASE);
      if (!(open.sill < cut && open.top > cut)) lines.seg([e.a[0], cut, e.a[1]], [e.b[0], cut, e.b[1]], EDGE_CUT, CUT_OFFSET + b);
      const H = wallHeight(e.wall, floor.height);
      if (open.top < H - 0.021) {
        const ya = topAt(e.a[0], e.a[1], H, e.wall);
        const yb = topAt(e.b[0], e.b[1], H, e.wall);
        lines.seg([e.a[0], ya, e.a[1]], [e.b[0], yb, e.b[1]], EDGE_TOP, Math.max(ya, yb) <= cut + 1e-6 ? LOWER_OFFSET + b : b);
      }
      continue;
    }
    // base line along the floor: not across doorways
    for (const [p, q] of subtractSpans(e, spansOf(e.wall, (sp) => sp.sill <= 0.005))) lines.seg([p[0], 0.004, p[1]], [q[0], 0.004, q[1]], EDGE_BASE);
    // cut line: not where an opening crosses the cut height
    for (const [p, q] of subtractSpans(e, spansOf(e.wall, (sp) => sp.sill < cut && sp.top > cut).map((sp) => openAtCut(sp, cut)))) lines.seg([p[0], cut, p[1]], [q[0], cut, q[1]], EDGE_CUT, CUT_OFFSET + b);
    // top line: not where an opening reaches the top; a wall below the cut height keeps its top line;
    // under a roof it follows the slope in short steps
    const H = wallHeight(e.wall, floor.height);
    // an opening reaches the top unless the wall rises above it under a dormer (#480)
    const eAx = unit([e.wall.b[0] - e.wall.a[0], e.wall.b[1] - e.wall.a[1]]);
    const reachesTop = (sp: Span) => {
      if (sp.head || sp.top < H - 0.021) return false;
      const m = (sp.s0 + sp.s1) / 2;
      return !roofRise || topAt(e.wall.a[0] + eAx[0] * m, e.wall.a[1] + eAx[1] * m, H, e.wall) <= sp.top + 0.021;
    };
    for (const [p, q] of subtractSpans(e, spansOf(e.wall, reachesTop))) {
      if (!roofUnder && !e.wall.slope) {
        lines.seg([p[0], H, p[1]], [q[0], H, q[1]], EDGE_TOP, H <= cut + 1e-6 ? LOWER_OFFSET + b : b);
        continue;
      }
      const n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 0.3));
      for (let i = 0; i < n; i++) {
        const a: Vec2 = [p[0] + ((q[0] - p[0]) * i) / n, p[1] + ((q[1] - p[1]) * i) / n];
        const c: Vec2 = [p[0] + ((q[0] - p[0]) * (i + 1)) / n, p[1] + ((q[1] - p[1]) * (i + 1)) / n];
        if (buried(a[0], a[1]) && buried(c[0], c[1])) continue;
        const ya = topAt(a[0], a[1], H, e.wall);
        const yc = topAt(c[0], c[1], H, e.wall);
        const fold = (y0: number, y1: number) => (Math.max(y0, y1) <= cut + 1e-6 ? LOWER_OFFSET + b : b);
        // where the roof jumps (the edge of a dormer's opening) the line steps straight up or down (#480)
        const pt = (k: number): Vec2 => [a[0] + (c[0] - a[0]) * k, a[1] + (c[1] - a[1]) * k];
        const top = (k: number) => topAt(pt(k)[0], pt(k)[1], H, e.wall);
        const j = roofRise ? topJump(top, 0, 1, 0.01, Math.hypot(c[0] - a[0], c[1] - a[1])) : null;
        if (!j) {
          lines.seg([a[0], ya, a[1]], [c[0], yc, c[1]], EDGE_TOP, fold(ya, yc));
          continue;
        }
        const [p0, p1] = [pt(j[0]), pt(j[1])];
        const [y0, y1] = [top(j[0]), top(j[1])];
        lines.seg([a[0], ya, a[1]], [p0[0], y0, p0[1]], EDGE_TOP, fold(ya, y0));
        lines.seg([p0[0], y0, p0[1]], [p1[0], y1, p1[1]], EDGE_TOP, fold(y0, y1));
        lines.seg([p1[0], y1, p1[1]], [c[0], yc, c[1]], EDGE_TOP, fold(y1, yc));
      }
    }
  }
  const topOfWall = (w: Wall, p: Vec2) => topAt(p[0], p[1], wallHeight(w, floor.height), w);
  for (const c of outline.corners) {
    if (buried(c.p[0], c.p[1])) continue;
    // the corner line reaches up to the tallest wall meeting there, not to whichever came first (#417)
    const tall = c.walls.reduce((m, w) => (topOfWall(w, c.p) > topOfWall(m, c.p) + 1e-6 ? w : m), c.wall);
    const H = topAt(c.p[0], c.p[1], wallHeight(tall, floor.height), tall);
    const open = c.walls.length === 1 ? openEnds.get(vkey(c.p)) : undefined;
    if (open) {
      // an open wall end: the corner stands only below the sill and above the opening
      if (open.sill > 0.01) lines.segSplit([c.p[0], 0.004, c.p[1]], [c.p[0], open.sill, c.p[1]], EDGE_SOFT, cut, wallBucket.get(tall)!);
      if (H > open.top + 0.01) lines.segSplit([c.p[0], open.top, c.p[1]], [c.p[0], H, c.p[1]], EDGE_SOFT, Math.min(cut, H), wallBucket.get(tall)!);
      continue;
    }
    lines.segSplit([c.p[0], 0.004, c.p[1]], [c.p[0], H, c.p[1]], EDGE_SOFT, Math.min(cut, H), wallBucket.get(tall)!);
  }
  // a joint between walls of different heights: the taller wall's end stands free above the lower one, so
  // its top edge runs across the joint and its edges come down to the lower wall's top (#417)
  for (const j of outline.joints) {
    const [lo, hi] = j.walls;
    const ya = [topOfWall(lo, j.a), topOfWall(hi, j.a)];
    const yb = [topOfWall(lo, j.b), topOfWall(hi, j.b)];
    if (Math.abs(ya[0] - ya[1]) < 0.01 && Math.abs(yb[0] - yb[1]) < 0.01) continue;
    const tall = ya[1] + yb[1] >= ya[0] + yb[0] ? hi : lo;
    const b = wallBucket.get(tall)!;
    const ha = Math.max(...ya);
    const hb = Math.max(...yb);
    lines.seg([j.a[0], ha, j.a[1]], [j.b[0], hb, j.b[1]], EDGE_TOP, Math.max(ha, hb) <= cut + 1e-6 ? LOWER_OFFSET + b : b);
    for (const [p, y] of [[j.a, ya], [j.b, yb]] as const) {
      const low = Math.min(...y);
      const high = Math.max(...y);
      if (high - low > 0.01) lines.segSplit([p[0], low, p[1]], [p[0], high, p[1]], EDGE_SOFT, cut, b);
    }
  }
  for (const list of spans.values()) for (const sp of list) if (!sp.cont) pushOpeningLines(lines, sp, cut, openAt);

  yield;
  // ---------------------------------------------------------------- furniture and shadows
  const shadow = buildShadow(outline.edges, floor.rooms, spans);
  const waterBuf = new GeoBuffer();
  // from here on the floor buffer holds the tops of outdoor areas lying on a room (#566): no room's, so no tap's
  const areaTops = floorBuf.count;
  const plot = wallBuf.f.length;
  pushOutdoor(wallBuf, lines, floor, waterBuf, floorBuf);
  for (let i = plot; i < wallBuf.f.length; i++) wallBuf.f[i]! += OUTSIDE;
  for (const s of solar) pushModules(wallBuf, lines, s.face, s.field, floor.elevation);

  // lamps are drawn live by the viewer (they glow with their light)
  const furnitureTris: FloorGeometry["furnitureTris"] = [];
  const racks: RackGearAt[] = [];
  // an item drawn exactly as in this floor's last build is copied from it instead of modelled again (#131): an edit
  // in the editor's 3D beside moves one item, the other hundreds stay as they were
  // (own models drawn by their bundle or stood in for, #633, count too)
  const keptLook = `${cut}|${currentShellDetail()}|${paletteKey()}|${ownModels()}`;
  const look = `${packsVersion()}|${keptLook}`;
  const last = furnitureCache.get(floor.id);
  const had = last?.look === look ? last.pieces : null;
  const pieces = new Map<string, FurniturePiece>();
  furnitureCache.set(floor.id, { look, pieces });
  // only items in colours of their own draw differently in the neon and the light looks
  const lookOf = furnitureLook();
  const otherLook = furnitureLook(true);
  // Realistic draws the wood and the fabric of every item in real colours (#875)
  const plainLook = realRoles() ? "real" : "";
  // a floor modelled for the first picture of a home (run 6 speed): its pieces may come from an earlier load (stored)
  // and what it draws is collected to be kept for the next one
  const stored = storedPieces.get(floor.id);
  const collect = collecting.get(floor.id);
  const hangs = hangsOf(floor, walls, buckets, walls.map((w) => wallBucket.get(w)!), openings);
  const less = twins(floor.furniture);
  for (const item of floor.furniture) {
    if (isLamp(item.type)) continue;
    const start = wallBuf.count;
    const lineStart = lines.count;
    const shadowStart = shadow.count * 3;
    // indices into the arrays count from the last copied item (GeoBuffer.append)
    const t0 = wallBuf.p.length / 9;
    const l0 = lines.p.length / 6;
    const thin = less.get(item);
    let f = thin ? { ...item, w: item.w - thin, d: item.d - thin, h: item.h - thin } : item;
    let base = mountBase(floor, f);
    if (GANG_TYPES.has(f.type)) {
      // a switch or socket dropped into a wall stands on its face, on a low wall below its top (#593)
      const at = placeWallPlate(walls, f, floor.height, base);
      f = { ...f, x: at.x, z: at.z };
      base = at.y;
    }
    // a rack's gear is drawn on its own by the viewer (#121)
    const gear = !!f.rack?.slots?.length && !!packItem(f.type)?.rack_frame;
    const own = hasOwnColours(f);
    const slope = itemRoof ? slopeOver(floor, f, base, itemRoof) : "";
    const ceiling = isStair(f.type) && base + f.h > floor.height + 0.05 ? floor.height : 0;
    const { hung, bucket, back } = hangs.get(item.id) ?? { hung: 0, bucket: -1, back: -1 };
    const whole = !!f.uncut || !!packItem(f.type)?.vehicle || inGarden(floor, f);
    const drawn = `|${hung},${bucket},${back},${whole ? 1 : 0}|${base}|${JSON.stringify(f)}${slope}${ceiling ? `|^^${ceiling}` : ""}`;
    const key = `${own ? lookOf : plainLook}${drawn}`;
    const sk = collect ? `${keptLook}|${key}|${packSignature(f.type)}` : "";
    const piece = had?.get(key) ?? stored?.pieces.get(sk);
    if (piece) {
      wallBuf.append(piece.solid);
      lines.append(piece.lines);
      shadow.append(piece.shadow);
      cacheStats.hits++;
    } else {
      const s0 = shadow.p.length / 9;
      pushFurniture(wallBuf, lines, shadow, f, base, false, !gear);
      if (slope) {
        endUnder(wallBuf.p, t0 * 9, base, itemRoof!);
        endUnder(lines.p, l0 * 6, base, itemRoof!);
      }
      // a wardrobe or a stair reaching above the cut height is cut with the walls, so it hides nothing behind it; a
      // vehicle stays whole: cut, it is an open shell with its pillars standing up out of it (#242), and so does the garden (#917)
      if (base + f.h > cut + 0.05 && !whole) {
        cutAbove(wallBuf, t0, cut, FURN_OFFSET);
        cutLinesAbove(lines, l0, cut, FURN_OFFSET);
      }
      // a stair goes on through the ceiling: with its floor alone in the picture it ends there, in one flat cut (#869)
      if (ceiling) {
        // (a tread that lies on that very line stays: without it the strings under it stood out into the air)
        const at = stepNear(wallBuf, t0, ceiling);
        cutAbove(wallBuf, t0, at, UPSTAIRS_OFFSET, new Color(NEON.wallTop));
        cutLinesAbove(lines, l0, at, UPSTAIRS_OFFSET);
        liftSteps(wallBuf.p, t0 * 9, 9, ceiling);
        liftSteps(lines.p, l0 * 6, 6, ceiling);
      }
      if (hung) {
        // (kind 4 has no wall that takes it along; the editor's cut view asks which one is behind it)
        const up = back >= 0 && back < 15 ? FURN_OFFSET + 1 + back : FURN_OFFSET;
        const on = (v: number) => hung + (bucket < 0 ? (v === FURN_OFFSET ? up : v) : v === ALWAYS ? ON_WALL + bucket : v === FURN_OFFSET ? ON_WALL_UP + bucket : v);
        for (let i = t0 * 3; i < wallBuf.f.length; i++) wallBuf.f[i] = on(wallBuf.f[i]!);
        for (let i = l0 * 2; i < lines.f.length; i++) lines.f[i] = on(lines.f[i]!);
      }
      cacheStats.misses++;
      pieces.set(key, { solid: wallBuf.slice(t0), lines: lines.slice(l0 * 2), shadow: shadow.slice(s0) });
      if (collect) collect.fresh = true;
    }
    if (piece) pieces.set(key, piece);
    if (collect) collect.pieces.set(sk, pieces.get(key)!);
    // the other look's copy stays too: a look switch back and forth models it only once
    const other = own ? had?.get(`${otherLook}${drawn}`) : undefined;
    if (other) pieces.set(`${otherLook}${drawn}`, other);
    if (gear) racks.push({ f, base });
    furnitureTris.push({ id: f.id, start, end: wallBuf.count, line: [lineStart, lines.count], shadow: [shadowStart, shadow.count * 3] });
    yield;
  }

  // the buffers for the GPU, one a step (the walls with every item are the biggest)
  const floorGeo = floorBuf.geometry();
  yield;
  const wallsGeo = wallBuf.geometry();
  yield;
  const linesGeo = lines.geometry();
  yield;
  return {
    floor: floorGeo,
    roomTris,
    areaTops,
    holes: cutHoles,
    walls: wallsGeo,
    wallTris,
    ...(joints?.count ? { tileJoints: joints.geometry() } : {}),
    water: waterBuf.geometry(),
    lines: linesGeo,
    shadow: shadow.geometry(),
    buckets,
    openings,
    walls2d: walls,
    openRooms,
    wallBuckets: walls.map((w) => wallBucket.get(w)!),
    furnitureTris,
    racks,
    roofUnder,
  };
}

/** Items made to go through the roof. */
const THROUGH_ROOF = /chimney|flue|antenna|aerial/;

/**
 * The roof's underside over an item in a room that reaches up to it, as text for the item's key; empty for one that
 * stays below. Not for vehicles, what stands on the roof or outdoors, and what is made to go through it (#686).
 */
function slopeOver(floor: Floor, f: Furniture, base: number, under: (x: number, z: number) => number | null): string {
  if (f.uncut || THROUGH_ROOF.test(f.type) || packItem(f.type)?.vehicle) return "";
  const mid = under(f.x, f.z);
  if (mid !== null && base > mid - 0.15) return "";
  const a = (f.rotation * Math.PI) / 180;
  const at: (number | null)[] = [];
  for (let i = -2; i <= 2; i++)
    for (let j = -2; j <= 2; j++) {
      const [u, v] = [(i * f.w) / 4, (j * f.d) / 4];
      const y = under(f.x + u * Math.cos(a) - v * Math.sin(a), f.z + u * Math.sin(a) + v * Math.cos(a));
      at.push(y === null ? null : Math.round(y * 1000) / 1000);
    }
  if (!at.some((y) => y !== null && y < base + f.h)) return "";
  return floor.rooms.some((r) => !r.outdoor && r.points.length >= 3 && pointInPolygon([f.x, f.z], r.points)) ? `|${at}` : "";
}

/** Points (x, y, z in a row, from index `i`) above the roof come down to just under it: the shape stays closed. */
function endUnder(p: number[], i: number, base: number, under: (x: number, z: number) => number | null): void {
  for (; i < p.length; i += 3) {
    const y = under(p[i], p[i + 2]);
    if (y !== null && p[i + 1] > y - 0.005) p[i + 1] = Math.max(Math.min(base, p[i + 1]), y - 0.005);
  }
}

/** An item's triangles, edges and contact shadow as one floor build drew them (#131). */
interface FurniturePiece {
  solid: GeoSlice;
  lines: LineSlice;
  shadow: GeoSlice;
}

/**
 * Per floor: the items of its last build, by what they were drawn from (the look for items in colours of their own,
 * base height and the item), valid while the packs and the cut height stay (`look`). Only the items of the last build
 * are kept, those in colours of their own also as the other look drew them: never more than two copies.
 */
const furnitureCache = new Map<string, { look: string; pieces: Map<string, FurniturePiece> }>();
const cacheStats = { hits: 0, misses: 0 };

/** Pieces of an earlier load, by floor (primeStoredPieces), and what this load's build drew, to keep for the next. */
const storedPieces = new Map<string, StoredFloor>();
const collecting = new Map<string, { pieces: Map<string, FurniturePiece>; fresh: boolean }>();

/**
 * The next build of this floor takes its pieces from `stored` (an earlier load's record, piece-store.ts) where they
 * were drawn from the same item, pack item and look, and collects what it draws (takeCollected).
 */
export function primeStoredPieces(floorId: string, stored: StoredFloor | null): void {
  storedPieces.set(floorId, stored ?? { pieces: new Map(), light: null });
  collecting.set(floorId, { pieces: new Map(), fresh: false });
}

/** What the floor's last primed build drew, and whether it modelled any of it anew (then it is worth keeping). */
export function takeCollected(floorId: string): { pieces: Map<string, FurniturePiece>; fresh: boolean } | null {
  const c = collecting.get(floorId) ?? null;
  collecting.delete(floorId);
  storedPieces.delete(floorId);
  return c;
}

/** A pack item as its pieces were modelled from (the plan's own recipe copy wins, #2), per type while the packs stay. */
const signatures = new Map<string, string>();
let signaturesOf = -1;
function packSignature(type: string): string {
  if (signaturesOf !== packsVersion()) {
    signatures.clear();
    signaturesOf = packsVersion();
  }
  let sig = signatures.get(type);
  if (sig === undefined) {
    sig = hashText(JSON.stringify(packItem(type) ?? null));
    signatures.set(type, sig);
  }
  return sig;
}

/** A short hash of a text (cyrb53): a key part, not a security measure. */
export function hashText(text: string): string {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const ch = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}

/** Forget every floor's items (the next build models them all). */
export function clearFurnitureCache(): void {
  furnitureCache.clear();
}

/** Forget the items of every floor but these (#131: the floors of another home). */
export function keepFurnitureOf(floorIds: Iterable<string>): void {
  const keep = new Set(floorIds);
  for (const id of furnitureCache.keys()) if (!keep.has(id)) furnitureCache.delete(id);
}

/** Items copied from the last build (hits) and modelled (misses) so far. */
export function furnitureCacheStats(): { hits: number; misses: number } {
  return { ...cacheStats };
}

/** A rack whose gear the viewer draws on its own (#121): the item as drawn and its mount height. */
export interface RackGearAt {
  f: Furniture;
  base: number;
}

/**
 * The gear of a rack listed in FloorGeometry.racks (#121): `detail` every part, else one slab per piece. Like the
 * rack around it, what reaches above the floor's cut height folds away with the walls.
 */
export function buildRackGear(floor: Floor, at: RackGearAt, detail: boolean): { mesh: BufferGeometry; lines: BufferGeometry } {
  const buf = new GeoBuffer();
  const lines = new LineBuffer();
  pushRackGear(buf, lines, at.f, at.base, detail);
  const cut = Math.min(floor.cut_height, floor.height);
  if (at.base + at.f.h > cut + 0.05 && !at.f.uncut) {
    cutAbove(buf, 0, cut, FURN_OFFSET);
    cutLinesAbove(lines, 0, cut, FURN_OFFSET);
  }
  return { mesh: buf.geometry(), lines: lines.geometry() };
}

/** Jambs, sill and lintel edges of an opening on both wall faces, split at the cut height. */
function pushOpeningLines(lines: LineBuffer, sp: Span, cut: number, openAt: (p: Vec2) => boolean): void {
  const { info } = sp;
  const b = info.bucket;
  const at = (s: number, n: number, y: number) => [
    info.start[0] + info.axis[0] * (s - sp.s0) + info.toRoom[0] * n,
    y,
    info.start[1] + info.axis[1] * (s - sp.s0) + info.toRoom[1] * n,
  ];
  const foldAt = (y: number) => (y > cut + 1e-6 ? b : ALWAYS);
  const bottom = Math.max(sp.sill, 0.004);
  // a jamb at an open wall end has no wall beside it: no jamb line there (#1158)
  const open = (s: number, n: number) => {
    const p = at(s, n, 0);
    return openAt([p[0], p[2]]);
  };
  if (sp.head) {
    // a shaped window (#663): the jambs up to the head's ends, the head's slants, and the cut section where the wall
    // at the cut height really opens
    const head = sp.head;
    const ends = sp.foot ? [] : [head[0], head[head.length - 1]].filter((p) => p[1] - bottom > 0.005);
    for (const n of [info.faceRoom, -info.faceOut]) {
      for (const [s, y] of ends) if (!open(s, n)) lines.segSplit(at(s, n, bottom), at(s, n, y), EDGE_SOFT, cut, b);
      for (const line of sp.foot ? [head, sp.foot] : [head])
        for (let i = 1; i < line.length; i++) lines.segSplit(at(line[i - 1][0], n, line[i - 1][1]), at(line[i][0], n, line[i][1]), EDGE_SOFT, cut, b);
      if (sp.sill > 0.01 && !sp.foot) lines.seg(at(sp.s0, n, sp.sill), at(sp.s1, n, sp.sill), EDGE_SOFT, foldAt(sp.sill));
    }
    // across the wall at every corner; a curve has none but its ends
    for (const [s, y] of sp.foot ? [] : head.length > 3 ? [head[0], head[head.length - 1]] : head) lines.seg(at(s, info.faceRoom, y), at(s, -info.faceOut, y), EDGE_SOFT, foldAt(y));
    if (sp.sill > 0.01) for (const [s] of ends) lines.seg(at(s, info.faceRoom, sp.sill), at(s, -info.faceOut, sp.sill), EDGE_SOFT, foldAt(sp.sill));
    const gap = sp.sill < cut ? openSpan(head, sp.foot, cut) : null;
    for (const s of gap ?? []) if (!open(s, info.faceRoom) && !open(s, -info.faceOut)) lines.seg(at(s, info.faceRoom, cut), at(s, -info.faceOut, cut), EDGE_CUT, CUT_OFFSET + b);
    return;
  }
  for (const n of [info.faceRoom, -info.faceOut]) {
    for (const s of [sp.s0, sp.s1]) if (!open(s, n)) lines.segSplit(at(s, n, bottom), at(s, n, sp.top), EDGE_SOFT, cut, b);
    lines.seg(at(sp.s0, n, sp.top), at(sp.s1, n, sp.top), EDGE_SOFT, foldAt(sp.top));
    if (sp.sill > 0.01) lines.seg(at(sp.s0, n, sp.sill), at(sp.s1, n, sp.sill), EDGE_SOFT, foldAt(sp.sill));
  }
  // edges across the wall thickness (reveals), and the cut section of the jambs
  for (const s of [sp.s0, sp.s1]) {
    lines.seg(at(s, info.faceRoom, sp.top), at(s, -info.faceOut, sp.top), EDGE_SOFT, foldAt(sp.top));
    if (sp.sill > 0.01) lines.seg(at(s, info.faceRoom, sp.sill), at(s, -info.faceOut, sp.sill), EDGE_SOFT, foldAt(sp.sill));
    if (sp.sill < cut && sp.top > cut && !open(s, info.faceRoom) && !open(s, -info.faceOut)) lines.seg(at(s, info.faceRoom, cut), at(s, -info.faceOut, cut), EDGE_CUT, CUT_OFFSET + b);
  }
}

/** Part of a polygon between two lines perpendicular to `axis` (t measured from `origin`). */
export function clipAlong(poly: Vec2[], origin: Vec2, axis: Vec2, t0: number, t1: number): Vec2[] {
  const t = (p: Vec2) => (p[0] - origin[0]) * axis[0] + (p[1] - origin[1]) * axis[1];
  let out = poly;
  if (Number.isFinite(t0)) out = clipHalf(out, (p) => t(p) - t0);
  if (Number.isFinite(t1)) out = clipHalf(out, (p) => t1 - t(p));
  return out;
}

/** Sutherland–Hodgman against one half-plane (keeps d(p) >= 0). */
function clipHalf(poly: Vec2[], d: (p: Vec2) => number): Vec2[] {
  const out: Vec2[] = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const da = d(a);
    const db = d(b);
    if (da >= 0) out.push(a);
    if (da >= 0 !== db >= 0) {
      const k = da / (da - db);
      out.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]);
    }
  }
  return out;
}

interface OutlineEdge {
  a: Vec2;
  b: Vec2;
  wall: Wall;
}

interface Outline {
  /** Edges of the merged wall footprints (joints between walls left out), counter-clockwise per wall. */
  edges: OutlineEdge[];
  /** Vertices where the outline turns a corner, with a wall they belong to (and every wall meeting there). */
  corners: { p: Vec2; wall: Wall; walls: Wall[] }[];
  /** Edges two walls share (where they are joined), with both walls. */
  joints: { a: Vec2; b: Vec2; walls: [Wall, Wall] }[];
}

const r3 = (v: number) => Math.round(v * 1000);
const vkey = (p: Vec2) => `${r3(p[0])},${r3(p[1])}`;
const ekey = (a: Vec2, b: Vec2) => {
  const s = vkey(a);
  const t = vkey(b);
  return s < t ? `${s}|${t}` : `${t}|${s}`;
};

/** Edges of a polygon, split wherever one of `points` lies on them (so T-joints line up). */
function splitEdges(poly: Vec2[], points: Vec2[]): [Vec2, Vec2][] {
  const out: [Vec2, Vec2][] = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const l2 = dx * dx + dz * dz;
    if (l2 < 1e-8) continue;
    const cuts: number[] = [];
    for (const p of points) {
      const t = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / l2;
      if (t <= 1e-6 || t >= 1 - 1e-6) continue;
      const off = Math.abs((p[0] - a[0]) * dz - (p[1] - a[1]) * dx) / Math.sqrt(l2);
      if (off < 1e-4) cuts.push(t);
    }
    cuts.sort((p, q) => p - q);
    let prev = a;
    for (const t of cuts) {
      const q: Vec2 = [a[0] + dx * t, a[1] + dz * t];
      if (vkey(q) !== vkey(prev)) out.push([prev, q]);
      prev = q;
    }
    out.push([prev, b]);
  }
  return out;
}

/**
 * Outline of the walls' footprints: edges no other footprint shares, and the vertices where those
 * edges change direction. Edges are split at `points` first, so an edge partly covered by another
 * wall (T-joint) keeps only its free part.
 */
export function outlineOf(walls: Wall[], points: Vec2[]): Outline {
  const pieces = walls.map((w) => ({ wall: w, edges: splitEdges(w.footprint, points) }));
  const count = new Map<string, number>();
  const owners = new Map<string, { a: Vec2; b: Vec2; walls: Wall[] }>();
  for (const { wall, edges } of pieces) {
    for (const [a, b] of edges) {
      const k = ekey(a, b);
      count.set(k, (count.get(k) ?? 0) + 1);
      const o = owners.get(k);
      if (o) o.walls.push(wall);
      else owners.set(k, { a, b, walls: [wall] });
    }
  }
  const joints: Outline["joints"] = [];
  for (const o of owners.values()) if (o.walls.length === 2 && o.walls[0] !== o.walls[1]) joints.push({ a: o.a, b: o.b, walls: [o.walls[0], o.walls[1]] });
  const edges: OutlineEdge[] = [];
  const dirs = new Map<string, { p: Vec2; wall: Wall; walls: Wall[]; d: Vec2[] }>();
  const addDir = (p: Vec2, wall: Wall, d: Vec2) => {
    const k = vkey(p);
    let e = dirs.get(k);
    if (!e) dirs.set(k, (e = { p, wall, walls: [], d: [] }));
    e.d.push(d);
    if (!e.walls.includes(wall)) e.walls.push(wall);
  };
  for (const { wall, edges: list } of pieces) {
    for (const [a, b] of list) {
      if (count.get(ekey(a, b)) !== 1) continue;
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (l < 1e-4) continue;
      edges.push({ a, b, wall });
      const d: Vec2 = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
      addDir(a, wall, d);
      addDir(b, wall, d);
    }
  }
  const corners: Outline["corners"] = [];
  for (const { p, wall, walls: at, d } of dirs.values()) {
    // a vertex where the outline just continues straight (e.g. a T-joint seen from outside) is no corner
    if (d.some((u) => d.some((v) => Math.abs(u[0] * v[1] - u[1] * v[0]) > 0.05))) corners.push({ p, wall, walls: at });
  }
  return { edges, corners, joints };
}

/** Parts of an outline edge outside the given opening spans (only for edges along the wall axis). */
function subtractSpans(e: OutlineEdge, list: Span[]): [Vec2, Vec2][] {
  if (!list.length) return [[e.a, e.b]];
  const ax = unit([e.wall.b[0] - e.wall.a[0], e.wall.b[1] - e.wall.a[1]]);
  const ex = unit([e.b[0] - e.a[0], e.b[1] - e.a[1]]);
  if (Math.abs(ax[0] * ex[0] + ax[1] * ex[1]) < 0.99) return [[e.a, e.b]];
  const t = (p: Vec2) => (p[0] - e.wall.a[0]) * ax[0] + (p[1] - e.wall.a[1]) * ax[1];
  const ta = t(e.a);
  const tb = t(e.b);
  const lo = Math.min(ta, tb);
  const hi = Math.max(ta, tb);
  let parts: [number, number][] = [[lo, hi]];
  for (const sp of list) {
    parts = parts.flatMap(([p, q]): [number, number][] => {
      if (sp.s1 <= p || sp.s0 >= q) return [[p, q]];
      const out: [number, number][] = [];
      if (sp.s0 > p) out.push([p, sp.s0]);
      if (sp.s1 < q) out.push([sp.s1, q]);
      return out;
    });
  }
  const at = (tt: number): Vec2 => {
    const k = (tt - ta) / (tb - ta || 1);
    return [e.a[0] + (e.b[0] - e.a[0]) * k, e.a[1] + (e.b[1] - e.a[1]) * k];
  };
  // keep the edge's direction: its normal tells which side the room is on
  return parts.filter(([p, q]) => q - p > 1e-4).map(([p, q]) => (ta <= tb ? [at(p), at(q)] : [at(q), at(p)]));
}

/** A stretch of wall in height, from and to; over a shaped window it starts at that window's head (#663), under a round one it ends at its foot. */
type WallRange = [number, number, Vec2[]?, Vec2[]?];
const wallRange = (from: number, to: number, head?: Vec2[], foot?: Vec2[]): WallRange => (foot ? [from, to, head, foot] : head ? [from, to, head] : [from, to]);

/**
 * Where the wall is cut along a shaped window (#663): its ends, its peak, and where its head or the wall's own sloping
 * top passes the cut height, so each piece over it has a straight bottom and lies on one side of the cut.
 */
function headStops(sp: Span, head: readonly Vec2[], cut: number, wallTop: (t: number) => number): number[] {
  const n = Math.max(2, Math.ceil((sp.s1 - sp.s0) / 0.1) + 1);
  const tops = Array.from({ length: n }, (_, i): Vec2 => {
    const t = sp.s0 + ((sp.s1 - sp.s0) * i) / (n - 1);
    return [t, wallTop(t)];
  });
  const inside = [...head.slice(1, -1).map((p) => p[0]), ...headCrossings(head, cut), ...(sp.foot ? headCrossings(sp.foot, cut) : []), ...headCrossings(tops, cut)];
  return [sp.s0, ...inside.filter((t) => t > sp.s0 + 1e-4 && t < sp.s1 - 1e-4), sp.s1];
}

/** A span as far as the opening is open at the cut height: a shaped window only under its head (#663). */
function openAtCut(sp: Span, cut: number): Span {
  const gap = sp.head && openSpan(sp.head, sp.foot, cut);
  return gap ? { ...sp, s0: Math.max(sp.s0, gap[0]), s1: Math.min(sp.s1, gap[1]) } : sp;
}

/** The heights where a wall piece has no wall (its ranges run upwards): only there is its neighbour's end face seen (#1182). */
function wallGaps(ranges: WallRange[], t: number): [number, number][] {
  const out: [number, number][] = [];
  let y = -Infinity;
  for (const [from, to, head, foot] of ranges) {
    const a = head ? headAt(head, t) : from;
    const c = foot ? headAt(foot, t) : to;
    if (a > y + 1e-6) out.push([y, a]);
    y = Math.max(y, c);
  }
  out.push([y, Infinity]);
  return out;
}

/** The opening that reaches a free wall end, when the outline edge is that end's face (across the wall). */
function openEndSpan(e: OutlineEdge, list: Span[]): Span | undefined {
  if (!list.length) return undefined;
  const ax = unit([e.wall.b[0] - e.wall.a[0], e.wall.b[1] - e.wall.a[1]]);
  const ex = unit([e.b[0] - e.a[0], e.b[1] - e.a[1]]);
  if (Math.abs(ax[0] * ex[0] + ax[1] * ex[1]) >= 0.99) return undefined;
  const t = (p: Vec2) => (p[0] - e.wall.a[0]) * ax[0] + (p[1] - e.wall.a[1]) * ax[1];
  const lo = Math.min(t(e.a), t(e.b));
  const hi = Math.max(t(e.a), t(e.b));
  const sp = list.find((sp) => lo >= sp.s0 - 1e-4 && hi <= sp.s1 + 1e-4);
  if (!sp?.head) return sp;
  // a shaped window is as high there as its head (#663): a triangle's corner leaves the wall's end whole
  const top = headAt(sp.head, (lo + hi) / 2);
  return top - (sp.foot ? headAt(sp.foot, (lo + hi) / 2) : sp.sill) > 0.01 ? { ...sp, top } : undefined;
}

/** Strips on the floor along every wall face that borders a room (not across doorways). */
function buildShadow(edges: OutlineEdge[], rooms: readonly Room[], spans: Map<Wall, Span[]>): GeoBuffer {
  const buf = new GeoBuffer();
  const dark = new Color(SHADOW_DARK, SHADOW_DARK, SHADOW_DARK);
  const clear = new Color(1, 1, 1);
  const y = 0.002;
  for (const e of edges) {
    const doorways = (spans.get(e.wall) ?? []).filter((sp) => sp.sill <= 0.005);
    if (openEndSpan(e, doorways)) continue;
    for (const [a, b] of subtractSpans(e, doorways)) {
      const dx = b[0] - a[0];
      const dz = b[1] - a[1];
      const l = Math.hypot(dx, dz);
      if (l < 0.05) continue;
      // footprints are counter-clockwise, so the right normal points away from the wall
      const n: Vec2 = [dz / l, -dx / l];
      const probe: Vec2 = [(a[0] + b[0]) / 2 + n[0] * 0.05, (a[1] + b[1]) / 2 + n[1] * 0.05];
      if (!rooms.some((r) => r.points.length >= 3 && pointInPolygon(probe, r.points))) continue;
      const a2: Vec2 = [a[0] + n[0] * SHADOW_WIDTH, a[1] + n[1] * SHADOW_WIDTH];
      const b2: Vec2 = [b[0] + n[0] * SHADOW_WIDTH, b[1] + n[1] * SHADOW_WIDTH];
      // beside a doorway it runs out: cut off there, it was a grey step on a light floor (#869)
      const ends = [a, b].map((p, i) => (Math.hypot(p[0] - [e.a, e.b][i][0], p[1] - [e.a, e.b][i][1]) > 0.01 ? Math.min(SHADOW_WIDTH / l, 0.5) : 0));
      const at = (p: Vec2, q: Vec2, t: number): number[] => [p[0] + (q[0] - p[0]) * t, y, p[1] + (q[1] - p[1]) * t];
      const cuts = [0, ends[0], 1 - ends[1], 1];
      const tone = [ends[0] ? clear : dark, dark, dark, ends[1] ? clear : dark];
      // the layer is drawn double-sided, so the winding does not matter
      for (let i = 0; i < 3; i++) {
        const [s, t] = [cuts[i], cuts[i + 1]];
        if (t - s < 1e-6) continue;
        buf.tri(at(a, b, s), at(a2, b2, s), at(a2, b2, t), tone[i], clear, clear);
        buf.tri(at(a, b, s), at(a2, b2, t), at(a, b, t), tone[i], clear, tone[i + 1]);
      }
    }
  }
  return buf;
}

/**
 * Where a wall's top along its length jumps between `lo` and `hi` (the edge of a dormer's opening in the roof, #480):
 * two points a hair apart with the jump between them, or null where the top runs on without a jump of at least `min`
 * (a ridge or a slope is none). `scale` is the length of the stretch in metres when `lo`…`hi` is not.
 */
export function topJump(top: (t: number) => number, lo: number, hi: number, min = 0.01, scale = hi - lo): [number, number] | null {
  if (hi - lo <= 0 || scale < 1e-3) return null;
  let a = top(lo);
  let c = top(hi);
  // a straight top (one roof plane) has its middle halfway between its ends; a jump puts it half the jump off
  if (Math.abs(top((lo + hi) / 2) - (a + c) / 2) < min / 4) return null;
  // halve towards the side that changes most, down to well under a millimetre
  const steps = Math.ceil(Math.log2(scale / 1e-6));
  for (let i = 0; i < steps; i++) {
    const mid = (lo + hi) / 2;
    const m = top(mid);
    if (Math.abs(m - a) >= Math.abs(c - m)) {
      hi = mid;
      c = m;
    } else {
      lo = mid;
      a = m;
    }
  }
  return Math.abs(c - a) >= min ? [lo, hi] : null;
}

/** How tall a wall stands: its own height (a low wall, a counter), never above the floor height. */
export function wallHeight(wall: Wall, floorHeight: number): number {
  // a sloping wall may rise above the floor height at its high end (a lean-to's tall side, D569)
  if (wall.slope) return Math.max(wall.slope.h0, wall.slope.h1);
  return Math.min(floorHeight, wall.height ?? floorHeight);
}

function unit(v: Vec2): Vec2 {
  const l = Math.hypot(v[0], v[1]) || 1;
  return [v[0] / l, v[1] / l];
}

