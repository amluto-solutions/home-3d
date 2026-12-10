// Smooth heatmap of a floor (#623): the values of the sensors are spread over the floor by inverse distance
// weighting, each room on its own (walls hold a value in its room), rooms joined by "no wall" as one, and blended
// across doors. The result is a small picture of the floor (about 10 cm a cell) that the 3D view lays on the floor as
// one texture and the 2D plan as one image. Pure: no three.js, no Lit, no Home Assistant; worked out only when the
// values or the plan change, never per frame.

import { pointInPolygon, polygonArea, type Floor, type Vec2 } from "./model.ts";
import { generateWalls } from "./geometry/walls.ts";

/** A sensor value at a point of the floor (m). */
export interface HeatSample {
  x: number;
  z: number;
  value: number;
}

/** Which room each cell of a floor lies in. */
export interface HeatGrid {
  /** The plan point (m) of the first cell's corner. */
  x0: number;
  z0: number;
  /** Cell size (m). */
  cell: number;
  cols: number;
  rows: number;
  /** Room index per cell (row by row), -1 outside every room (walls, garden). */
  room: Int16Array;
  /** Room ids by index. */
  rooms: string[];
  /** Zone per room index: rooms joined by "no wall" share one. */
  zones: number[];
  /** Doors between two rooms: their middle and the room indices on both sides. */
  doors: { x: number; z: number; a: number; b: number; reach: number }[];
}

/** The picture of a floor's values the viewers lay on the floor: where it lies (m) and its pixels (RGBA, row by row). */
export interface HeatField {
  floorId: string;
  x0: number;
  z0: number;
  width: number;
  depth: number;
  cols: number;
  rows: number;
  pixels: Uint8ClampedArray;
}

type Rgb = readonly [number, number, number];

/** Cell size and largest side in cells: about 10 cm, at most 160 cells (the tablet level: 20 cm, 80 cells). */
export function gridSize(low: boolean): { cell: number; max: number } {
  return low ? { cell: 0.2, max: 80 } : { cell: 0.1, max: 160 };
}

/** Which room each cell of the floor lies in, its doors and open joins; made once per plan of the floor. */
export function floorGrid(floor: Pick<Floor, "rooms" | "openings" | "walls">, cell = 0.1, max = 160): HeatGrid | null {
  const rooms = floor.rooms.filter((r) => r.points.length >= 3 && !r.outdoor);
  if (!rooms.length) return null;
  let x0 = Infinity;
  let z0 = Infinity;
  let x1 = -Infinity;
  let z1 = -Infinity;
  for (const r of rooms)
    for (const [x, z] of r.points) {
      x0 = Math.min(x0, x);
      z0 = Math.min(z0, z);
      x1 = Math.max(x1, x);
      z1 = Math.max(z1, z);
    }
  // a cell of margin all round: the picture's edge is filtered against cells that still carry a colour
  const size = Math.max(cell, Math.max(x1 - x0, z1 - z0) / (max - 2));
  x0 -= size;
  z0 -= size;
  const cols = Math.min(max, Math.ceil((x1 - x0) / size) + 1);
  const rows = Math.min(max, Math.ceil((z1 - z0) / size) + 1);
  const room = new Int16Array(cols * rows).fill(-1);
  // a room inside another wins (the smaller is drawn later)
  const order = rooms.map((r, i) => ({ i, area: Math.abs(polygonArea(r.points)) })).sort((a, b) => b.area - a.area);
  for (const { i } of order) {
    const pts = rooms[i].points;
    let rx0 = Infinity;
    let rz0 = Infinity;
    let rx1 = -Infinity;
    let rz1 = -Infinity;
    for (const [x, z] of pts) {
      rx0 = Math.min(rx0, x);
      rz0 = Math.min(rz0, z);
      rx1 = Math.max(rx1, x);
      rz1 = Math.max(rz1, z);
    }
    const c0 = Math.max(0, Math.floor((rx0 - x0) / size));
    const c1 = Math.min(cols - 1, Math.ceil((rx1 - x0) / size));
    const r0 = Math.max(0, Math.floor((rz0 - z0) / size));
    const r1 = Math.min(rows - 1, Math.ceil((rz1 - z0) / size));
    for (let row = r0; row <= r1; row++)
      for (let col = c0; col <= c1; col++) {
        if (pointInPolygon([x0 + (col + 0.5) * size, z0 + (row + 0.5) * size], pts)) room[row * cols + col] = i;
      }
  }
  const ids = rooms.map((r) => r.id);
  // rooms joined by "no wall" are one space: their sensors count for both
  const zones = rooms.map((_, i) => i);
  const find = (i: number): number => (zones[i] === i ? i : (zones[i] = find(zones[i])));
  let open: [string, string][] = [];
  try {
    open = generateWalls(rooms, { exterior: 0.3, interior: 0.1 }, floor.walls ?? []).open;
  } catch {
    // a plan the walls cannot be worked out for: every room on its own
  }
  for (const [a, b] of open) {
    const ia = ids.indexOf(a);
    const ib = ids.indexOf(b);
    if (ia < 0 || ib < 0) continue;
    const ra = find(ia);
    const rb = find(ib);
    if (ra !== rb) zones[Math.max(ra, rb)] = Math.min(ra, rb);
  }
  for (let i = 0; i < zones.length; i++) zones[i] = find(i);
  const grid: HeatGrid = { x0, z0, cell: size, cols, rows, room, rooms: ids, zones, doors: [] };
  // doors: the room a little in front of and behind the middle of each
  for (const o of floor.openings ?? []) {
    if (o.type !== "door" && o.type !== "garage") continue;
    let a: Vec2 | undefined;
    let b: Vec2 | undefined;
    if (o.wall) {
      const w = floor.walls?.find((x) => x.id === o.wall);
      a = w?.a;
      b = w?.b;
    } else {
      const r = floor.rooms.find((x) => x.id === o.room_id);
      a = r?.points[o.edge];
      b = r?.points[(o.edge + 1) % (r?.points.length ?? 1)];
    }
    if (!a || !b) continue;
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (len < 1e-6) continue;
    const dx = (b[0] - a[0]) / len;
    const dz = (b[1] - a[1]) / len;
    const x = a[0] + dx * o.offset;
    const z = a[1] + dz * o.offset;
    const side = Math.max(0.3, size * 2.5);
    const ia = roomAt(grid, x - dz * side, z + dx * side);
    const ib = roomAt(grid, x + dz * side, z - dx * side);
    if (ia < 0 || ib < 0 || zones[ia] === zones[ib]) continue;
    grid.doors.push({ x, z, a: ia, b: ib, reach: Math.max(1.2, o.width * 1.5) });
  }
  return grid;
}

/** The room index at a plan point (-1: none). */
export function roomAt(grid: HeatGrid, x: number, z: number): number {
  const col = Math.floor((x - grid.x0) / grid.cell);
  const row = Math.floor((z - grid.z0) / grid.cell);
  if (col < 0 || row < 0 || col >= grid.cols || row >= grid.rows) return -1;
  return grid.room[row * grid.cols + col];
}

/** Inverse distance weighted value of samples at a point (power 2); NaN without samples. */
export function idw(samples: readonly HeatSample[], x: number, z: number): number {
  let sw = 0;
  let sv = 0;
  for (const s of samples) {
    const d2 = (s.x - x) ** 2 + (s.z - z) ** 2;
    if (d2 < 1e-6) return s.value;
    const w = 1 / d2;
    sw += w;
    sv += w * s.value;
  }
  return sw > 0 ? sv / sw : Number.NaN;
}

/**
 * The value of every cell: inverse distance weighting of the samples of its room (and of the rooms open to it); near a
 * door the mean of both rooms at the door joins in, fading out within about a door and a half, so the colours meet
 * at the door and stay apart along the walls. Cells of a room without samples, and outside the rooms, are NaN.
 */
export function heatValues(grid: HeatGrid, samples: ReadonlyMap<string, readonly HeatSample[]>): Float32Array {
  const zoneSamples = new Map<number, HeatSample[]>();
  grid.rooms.forEach((id, i) => {
    const own = samples.get(id);
    if (!own?.length) return;
    const z = grid.zones[i];
    zoneSamples.set(z, [...(zoneSamples.get(z) ?? []), ...own]);
  });
  // a door's value: the mean of the two rooms there (rooms without samples take no part)
  const doorSamples = new Map<number, (HeatSample & { reach: number })[]>();
  for (const d of grid.doors) {
    const sa = zoneSamples.get(grid.zones[d.a]);
    const sb = zoneSamples.get(grid.zones[d.b]);
    if (!sa || !sb) continue;
    const value = (idw(sa, d.x, d.z) + idw(sb, d.x, d.z)) / 2;
    for (const z of [grid.zones[d.a], grid.zones[d.b]]) doorSamples.set(z, [...(doorSamples.get(z) ?? []), { x: d.x, z: d.z, value, reach: d.reach }]);
  }
  const out = new Float32Array(grid.cols * grid.rows).fill(Number.NaN);
  for (let row = 0; row < grid.rows; row++) {
    const z = grid.z0 + (row + 0.5) * grid.cell;
    for (let col = 0; col < grid.cols; col++) {
      const k = row * grid.cols + col;
      const r = grid.room[k];
      if (r < 0) continue;
      const zone = grid.zones[r];
      const own = zoneSamples.get(zone);
      if (!own) continue;
      const x = grid.x0 + (col + 0.5) * grid.cell;
      let sw = 0;
      let sv = 0;
      let exact = Number.NaN;
      for (const s of own) {
        const d2 = (s.x - x) ** 2 + (s.z - z) ** 2;
        if (d2 < 1e-6) {
          exact = s.value;
          break;
        }
        sw += 1 / d2;
        sv += s.value / d2;
      }
      if (!Number.isNaN(exact)) {
        out[k] = exact;
        continue;
      }
      for (const s of doorSamples.get(zone) ?? []) {
        const d = Math.hypot(s.x - x, s.z - z);
        if (d >= s.reach) continue;
        const fade = (1 - d / s.reach) ** 2;
        const w = fade / Math.max(d * d, 1e-4);
        sw += w;
        sv += w * s.value;
      }
      out[k] = sv / sw;
    }
  }
  return out;
}

/**
 * The picture of the values (RGBA, row by row): each cell in its colour; cells without a value take their
 * neighbour's colour (so the picture's filtering shows no dark seams at walls) and are clear unless they lie outside
 * every room (under a wall).
 */
export function heatPixels(grid: HeatGrid, values: Float32Array, color: (v: number) => Rgb): Uint8ClampedArray {
  const n = grid.cols * grid.rows;
  const px = new Uint8ClampedArray(n * 4);
  const has = new Uint8Array(n);
  for (let k = 0; k < n; k++) {
    const v = values[k];
    if (Number.isNaN(v)) continue;
    const c = color(v);
    px[k * 4] = c[0] * 255;
    px[k * 4 + 1] = c[1] * 255;
    px[k * 4 + 2] = c[2] * 255;
    px[k * 4 + 3] = 255;
    has[k] = 1;
  }
  // two steps out from the coloured cells: walls between two rooms take a colour of one of them
  for (let step = 0; step < 2; step++) {
    const next = has.slice();
    for (let row = 0; row < grid.rows; row++)
      for (let col = 0; col < grid.cols; col++) {
        const k = row * grid.cols + col;
        if (has[k]) continue;
        for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
          const c = col + dc;
          const r = row + dr;
          if (c < 0 || r < 0 || c >= grid.cols || r >= grid.rows) continue;
          const j = r * grid.cols + c;
          if (!has[j]) continue;
          px[k * 4] = px[j * 4];
          px[k * 4 + 1] = px[j * 4 + 1];
          px[k * 4 + 2] = px[j * 4 + 2];
          // under a wall it stays opaque; in a room without a value it stays clear
          px[k * 4 + 3] = grid.room[k] < 0 ? 255 : 0;
          next[k] = 1;
          break;
        }
      }
    has.set(next);
  }
  return px;
}
