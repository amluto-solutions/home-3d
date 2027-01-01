// The ways of the power cables through the plan: from the consumer units along the wall bases to every user, between two
// boards, from the street, the roof, the inverters and batteries; with the watts on every piece, the way they run and the
// source they come from (power-tree.ts). Pure functions, no three.js.
//
// Routing: every room gets a "cable ring" just inside its walls; rings of neighbouring rooms are linked through the middle
// of their shared walls. The board, what hangs on it and the risers to other floors are attached to the nearest ring.
// Dijkstra from the board gives a tree; the power of all users behind a cable is added up, so trunk lines carry more than
// branches.

import { laneCables } from "./cable-lanes.ts";
import { carries, laneHalf } from "./viewer/flow-style.ts";
import { boardsOf, type Board } from "./boards.ts";
import { devicesOf, powerBalance, type Balance, type DevicePos } from "./power-balance.ts";
import { type Consumer, type EnergySummary } from "./energy.ts";
import { generateWalls } from "./geometry/walls.ts";
import { pointInPolygon, signedArea, type Building, type CableRoute, type Floor, type Room, type SolarField, type Vec2 } from "./model.ts";
import { fieldFace, fieldSize, roofFaces, surfacePoint, topFloor, wallFaces } from "./solar.ts";
import { PURE, type SourceMix } from "./power-tree.ts";

const CABLE_Y = 0.03;
/** How far from its wall a cable runs (m). */
const RING_GAP = 0.07;
/** How far from the ends of a wall between two rooms a cable goes through it (m). */
const LINK_IN = 0.25;
/** From here on a thing hangs up under a roof (m): its cable goes up to it; everything else is met at its foot. */
const HIGH = 1.9;
type V3 = [number, number, number];

export type FlowKind = "consumer" | "grid" | "export" | "solar" | "battery" | "inverter" | "wallbox" | "feed";

/** One straight piece of glowing cable (floor-local coordinates, y up from the floor). */
export interface FlowSegment {
  floorId: string;
  a: [number, number, number];
  b: [number, number, number];
  /** Cable length from the source to `a`, so the stripes run on continuously. */
  dist: number;
  /** Power carried (W, >= 0); the flow runs from a to b. */
  power: number;
  kind: FlowKind;
  /** Which sources it comes from, in their shares. */
  mix: SourceMix;
  /** Pro: which cable this piece belongs to ("solar:<field>", "inv:<inverter>", "bat:<battery>", "feed:<board>", "grid"); none: the house tree. */
  key?: string;
  /** The cable it is a piece of: its key, or "tree:<board>". */
  cable: string;
  /** What hangs behind this piece of a tree (consumers and batteries). */
  to?: string[];
  /** Beside other cables: how far its ends stand out of the way, in lanes (cable-lanes.ts). */
  oa: Vec2;
  ob: Vec2;
}
/** A piece before it has its lane. */
type Raw = Omit<FlowSegment, "oa" | "ob">;
/** A piece of one cable as its route gives it. */
type Bare = Omit<Raw, "mix" | "cable">;

// ------------------------------------------------------------------ routing graph

interface Graph {
  pos: Vec2[];
  adj: { to: number; w: number }[][];
  /** Ring segments per room: [node a, node b]. */
  rings: Map<string, [number, number][]>;
}

function addNode(g: Graph, p: Vec2): number {
  g.pos.push(p);
  g.adj.push([]);
  return g.pos.length - 1;
}

function link(g: Graph, a: number, b: number): void {
  const w = Math.hypot(g.pos[a][0] - g.pos[b][0], g.pos[a][1] - g.pos[b][1]);
  g.adj[a].push({ to: b, w });
  g.adj[b].push({ to: a, w });
}

/** Polygon moved inwards by a distance per edge (counter-clockwise input). */
function insetPolygon(poly: Vec2[], dist: number[]): Vec2[] {
  const n = poly.length;
  const lines = poly.map((a, i) => {
    const b = poly[(i + 1) % n];
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const l = Math.hypot(dx, dz) || 1;
    const nx = -dz / l;
    const nz = dx / l; // left normal = inside for a counter-clockwise polygon
    return { p: [a[0] + nx * dist[i], a[1] + nz * dist[i]] as Vec2, d: [dx / l, dz / l] as Vec2, n: [nx, nz] as Vec2 };
  });
  return poly.map((v, i) => {
    const l1 = lines[(i - 1 + n) % n];
    const l2 = lines[i];
    const den = l1.d[0] * l2.d[1] - l1.d[1] * l2.d[0];
    if (Math.abs(den) < 1e-6) return [v[0] + l2.n[0] * dist[i], v[1] + l2.n[1] * dist[i]];
    const t = ((l2.p[0] - l1.p[0]) * l2.d[1] - (l2.p[1] - l1.p[1]) * l2.d[0]) / den;
    return [l1.p[0] + l1.d[0] * t, l1.p[1] + l1.d[1] * t];
  });
}

function ccwRoom(room: Room): { pts: Vec2[]; flipped: boolean } {
  return signedArea(room.points) >= 0 ? { pts: room.points, flipped: false } : { pts: [...room.points].reverse(), flipped: true };
}

/** `root`: many cables from one board share one way through a wall, so that they add up, the one straight on from the board. */
function buildGraph(floor: Floor, exterior: number, interior: number, root: Vec2 | null = null): Graph {
  const g: Graph = { pos: [], adj: [], rings: new Map() };
  const { walls } = generateWalls(floor.rooms, { exterior, interior }, floor.walls ?? []);
  for (const room of floor.rooms) {
    if (room.points.length < 3) continue;
    const { pts, flipped } = ccwRoom(room);
    const n = pts.length;
    // interior walls sit on the room edge, so the ring keeps half their thickness away
    const dist = pts.map((_, i) => {
      const stored = flipped ? (n - 2 - i + n) % n : i;
      const shared = walls.some((w) => !w.exterior && w.sources.some((s) => s.room_id === room.id && s.edge === stored));
      return RING_GAP + (shared ? interior / 2 : 0);
    });
    const ring = insetPolygon(pts, dist).map((p) => addNode(g, p));
    const segs: [number, number][] = ring.map((a, i) => [a, ring[(i + 1) % n]]);
    for (const [a, b] of segs) link(g, a, b);
    g.rings.set(room.id, segs);
  }
  // doorless links through every interior wall; one cable alone takes the nearest of three
  for (const w of walls) {
    if (w.exterior || !w.roomLeft || !w.roomRight) continue;
    const len = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]);
    const edge = len > 4 * LINK_IN ? LINK_IN / len : 0.5;
    const on = root && ((root[0] - w.a[0]) * (w.b[0] - w.a[0]) + (root[1] - w.a[1]) * (w.b[1] - w.a[1])) / (len * len);
    for (const t of on === null ? [0.5, edge, 1 - edge] : [Math.min(1 - edge, Math.max(edge, on))]) {
      const m: Vec2 = [w.a[0] + (w.b[0] - w.a[0]) * t, w.a[1] + (w.b[1] - w.a[1]) * t];
      const a = attach(g, w.roomLeft, m);
      const b = attach(g, w.roomRight, m);
      if (a !== null && b !== null) link(g, a, b);
    }
  }
  bridgeGaps(g);
  return g;
}

/** Rooms drawn a little apart (no shared wall between them) are still one house: up to this gap a cable crosses. */
const BRIDGE_GAP = 1.0;

/**
 * Links the parts of the cable graph that no shared wall joins (rooms drawn with a gap, #731) at their closest
 * ring points – as long as the gap is a wall's width, not a garden between a house and a detached garage.
 */
function bridgeGaps(g: Graph): void {
  const rooms = [...g.rings.entries()];
  for (;;) {
    // the part of the graph each node belongs to
    const part = new Array<number>(g.pos.length).fill(-1);
    let parts = 0;
    for (let start = 0; start < g.pos.length; start++) {
      if (part[start] >= 0) continue;
      const stack = [start];
      part[start] = parts;
      while (stack.length) for (const { to } of g.adj[stack.pop()!]) if (part[to] < 0) stack.push(to), (part[to] = parts);
      parts++;
    }
    if (parts < 2) return;
    // the closest ring corner of one part to a ring edge of another
    let best: { a: number; room: string; d: number } | null = null;
    for (const [, segsA] of rooms)
      for (const a of new Set(segsA.flat()))
        for (const [roomB, segsB] of rooms) {
          if (part[segsB[0][0]] === part[a]) continue;
          for (const [s0, s1] of segsB) {
            const p = g.pos[a];
            const q0 = g.pos[s0];
            const q1 = g.pos[s1];
            const dx = q1[0] - q0[0];
            const dz = q1[1] - q0[1];
            const t = Math.min(1, Math.max(0, ((p[0] - q0[0]) * dx + (p[1] - q0[1]) * dz) / (dx * dx + dz * dz || 1)));
            const d = Math.hypot(p[0] - q0[0] - dx * t, p[1] - q0[1] - dz * t);
            if (!best || d < best.d) best = { a, room: roomB, d };
          }
        }
    // the rings keep a little distance from the walls: their gap is the rooms' gap plus that
    if (!best || best.d > BRIDGE_GAP + 2 * RING_GAP) return;
    const b = attach(g, best.room, g.pos[best.a]);
    if (b === null) return;
    link(g, best.a, b);
  }
}

/** New node at the point of a room's ring closest to p, linked to that segment's ends. */
function attach(g: Graph, roomId: string, p: Vec2): number | null {
  const segs = g.rings.get(roomId);
  if (!segs) return null;
  let best: { i: number; seg: [number, number]; q: Vec2; d: number } | null = null;
  for (const [i, seg] of segs.entries()) {
    const a = g.pos[seg[0]];
    const b = g.pos[seg[1]];
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const l2 = dx * dx + dz * dz || 1;
    const t = Math.min(1, Math.max(0, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / l2));
    const q: Vec2 = [a[0] + dx * t, a[1] + dz * t];
    const d = Math.hypot(p[0] - q[0], p[1] - q[1]);
    if (!best || d < best.d) best = { i, seg, q, d };
  }
  if (!best) return null;
  const node = addNode(g, best.q);
  link(g, node, best.seg[0]);
  link(g, node, best.seg[1]);
  // the next one on this side goes on from here, not round by its far end
  const from = (end: number) => Math.hypot(g.pos[end][0] - best.q[0], g.pos[end][1] - best.q[1]);
  if (Math.min(from(best.seg[0]), from(best.seg[1])) > 1e-3) segs.splice(best.i, 1, [best.seg[0], node], [node, best.seg[1]]);
  return node;
}

/**
 * Links a device's node to its room's ring. A leg that would run slant to the wall (a device in a corner, or
 * outside the room) becomes an L: first along the ring's other direction, then square to the device (#256).
 */
function attachDevice(g: Graph, room: Room, node: number): boolean {
  const p = g.pos[node];
  const at = attach(g, room.id, p);
  if (at === null) return false;
  const q = g.pos[at];
  // attach() linked the new ring node to its segment's two ends first
  const a = g.pos[g.adj[at][0].to];
  const b = g.pos[g.adj[at][1].to];
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  const s: Vec2 = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
  const along = (p[0] - q[0]) * s[0] + (p[1] - q[1]) * s[1];
  const across = (p[1] - q[1]) * s[0] - (p[0] - q[0]) * s[1];
  if (Math.abs(along) < 0.01 || Math.abs(across) < 0.01) {
    link(g, node, at);
    return true;
  }
  const c1: Vec2 = [q[0] + s[0] * along, q[1] + s[1] * along];
  const c2: Vec2 = [q[0] - s[1] * across, q[1] + s[0] * across];
  const corner = addNode(g, pointInPolygon(c2, room.points) || !pointInPolygon(c1, room.points) ? c2 : c1);
  link(g, at, corner);
  link(g, corner, node);
  return true;
}

/** Room containing p, or the one whose outline is nearest. */
function roomAt(floor: Floor, p: Vec2): Room | null {
  const rooms = floor.rooms.filter((r) => r.points.length >= 3);
  const inside = rooms.find((r) => pointInPolygon(p, r.points));
  if (inside) return inside;
  let best: { room: Room; d: number } | null = null;
  for (const r of rooms) {
    for (const q of r.points) {
      const d = Math.hypot(p[0] - q[0], p[1] - q[1]);
      if (!best || d < best.d) best = { room: r, d };
    }
  }
  return best?.room ?? null;
}

function dijkstra(g: Graph, source: number): { dist: number[]; prev: number[] } {
  const dist = g.pos.map(() => Infinity);
  const prev = g.pos.map(() => -1);
  const done = g.pos.map(() => false);
  dist[source] = 0;
  // graphs are small (a few hundred nodes): a linear scan is fast enough
  for (;;) {
    let u = -1;
    for (let i = 0; i < dist.length; i++) if (!done[i] && dist[i] < Infinity && (u < 0 || dist[i] < dist[u])) u = i;
    if (u < 0) break;
    done[u] = true;
    for (const { to, w } of g.adj[u]) {
      if (dist[u] + w < dist[to] - 1e-9) {
        dist[to] = dist[u] + w;
        prev[to] = u;
      }
    }
  }
  return { dist, prev };
}

// ------------------------------------------------------------------ flows

export { devicesOf };

export interface FlowInput {
  building: Building;
  consumers: Consumer[];
  summary: EnergySummary;
  /** Position of a placed battery (for the battery cable), if any. */
  battery?: { floorId: string; x: number; z: number } | null;
  /** Pro: power of every solar field (W) for the cables from the roof to the inverter (none: no roof cables). */
  fieldPower?: Map<string, number> | null;
  /** Pro: the energy devices' own sensors by furniture id (W; a battery positive = discharging). */
  devicePower?: ReadonlyMap<string, number> | null;
  /** The reading of a sensor in the plan with its sign: the feeds of further boards and the circuits (none: worked out from what hangs there). */
  read?: (sensor: string, invert: boolean) => number | null;
  carSensor?: (sensor: string) => boolean;
}

/** Cable route independent of the current power: which targets each piece feeds. */
interface PlannedSegment {
  floorId: string;
  a: [number, number, number];
  b: [number, number, number];
  dist: number;
  /** Indices of the targets (consumers, then the battery) fed through this piece. */
  members: number[];
  kind: FlowKind;
}

interface Target {
  floorId: string;
  x: number;
  z: number;
  kind: FlowKind;
}

/** The kind of a shared cable: all battery = battery, all wallbox = wallbox, else a consumer cable. */
function sharedKind(members: number[], targets: Target[]): FlowKind {
  if (members.every((m) => targets[m].kind === "battery")) return "battery";
  if (members.every((m) => targets[m].kind === "wallbox")) return "wallbox";
  return "consumer";
}

/** Routes per building object and target layout; power changes only re-weigh the planned pieces. */
const planCache = new WeakMap<Building, Map<string, { key: string; plan: PlannedSegment[] }>>();

function planRoutes(building: Building, meter: { floorId: string; x: number; z: number }, targets: Target[]): PlannedSegment[] {
  const meterFloor = building.floors.find((f) => f.id === meter.floorId)!;
  const out: PlannedSegment[] = [];
  const { wall_exterior: ext, wall_interior: int } = building.settings;
  const riserDist = new Map<string, number>();
  const byFloor = new Map<string, number[]>();
  targets.forEach((t, i) => byFloor.set(t.floorId, [...(byFloor.get(t.floorId) ?? []), i]));
  const floorsWithLoad = building.floors.filter((f) => byFloor.has(f.id));

  // vertical risers at the meter position: power for every other floor goes through them
  for (const f of floorsWithLoad) {
    if (f.id === meterFloor.id) continue;
    const up = f.elevation > meterFloor.elevation;
    const members = byFloor.get(f.id)!;
    const kind = sharedKind(members, targets);
    // on the meter floor: straight up to the ceiling (or down into the slab)
    out.push({ floorId: meterFloor.id, a: [meter.x, CABLE_Y, meter.z], b: [meter.x, up ? meterFloor.height : -0.2, meter.z], dist: 0, members, kind });
    // on the other floor: up out of the slab (or down from the ceiling) to the floor
    const h = Math.abs(f.elevation - meterFloor.elevation);
    out.push({ floorId: f.id, a: [meter.x, up ? -0.2 : f.height, meter.z], b: [meter.x, CABLE_Y, meter.z], dist: h, members, kind });
    riserDist.set(f.id, h + 0.25);
  }

  for (const f of floorsWithLoad) {
    const g = buildGraph(f, ext, int, [meter.x, meter.z]);
    const rootRoom = roomAt(f, [meter.x, meter.z]);
    if (!rootRoom) continue;
    const root = addNode(g, [meter.x, meter.z]);
    if (!attachDevice(g, rootRoom, root)) continue;
    const ends: { node: number; member: number }[] = [];
    for (const i of byFloor.get(f.id)!) {
      const t = targets[i];
      const room = roomAt(f, [t.x, t.z]);
      if (!room) continue;
      const node = addNode(g, [t.x, t.z]);
      if (!attachDevice(g, room, node)) continue;
      ends.push({ node, member: i });
    }
    const { dist, prev } = dijkstra(g, root);
    // collect the targets behind every edge of the tree
    const edges = new Map<string, { a: number; b: number; members: number[] }>();
    for (const e of ends) {
      if (!Number.isFinite(dist[e.node])) continue;
      for (let v = e.node; prev[v] >= 0; v = prev[v]) {
        const u = prev[v];
        const key = `${u}>${v}`;
        const cur = edges.get(key) ?? { a: u, b: v, members: [] };
        cur.members.push(e.member);
        edges.set(key, cur);
      }
    }
    const base = riserDist.get(f.id) ?? 0;
    for (const { a, b, members } of edges.values()) {
      const pa = g.pos[a];
      const pb = g.pos[b];
      // a cable shared by the battery and consumers is drawn as consumer cable
      const kind = sharedKind(members, targets);
      out.push({ floorId: f.id, a: [pa[0], CABLE_Y, pa[1]], b: [pb[0], CABLE_Y, pb[1]], dist: base + dist[a], members, kind });
    }
  }
  return out;
}

/** The cables, and the balance their watts come from (power-balance.ts). */
export interface FlowPlan extends Balance {
  segments: FlowSegment[];
}

/** The planned pieces of one board's tree, kept while its targets stand where they are. */
function boardRoutes(building: Building, board: Board, targets: Target[]): PlannedSegment[] {
  const key = `${board.floorId}:${board.x},${board.z}|${targets.map((t) => `${t.floorId}:${t.x},${t.z}:${t.kind}`).join(";")}`;
  let per = planCache.get(building);
  if (!per) planCache.set(building, (per = new Map()));
  const had = per.get(board.id);
  if (had?.key === key) return had.plan;
  const plan = planRoutes(building, board, targets);
  per.set(board.id, { key, plan });
  return plan;
}

const turned = <T extends Bare>(segs: readonly T[]): T[] => {
  const end = segs.reduce((n, s) => Math.max(n, s.dist + Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1], s.b[2] - s.a[2])), 0);
  return segs.map((s) => ({ ...s, a: s.b, b: s.a, dist: end - s.dist - Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1], s.b[2] - s.a[2]) })).reverse();
};

/** All cable segments: the trees from the boards, the feeds between them, the grid, the sun and the batteries. */
export function flowSegments(input: FlowInput): FlowSegment[] {
  return flowPlan(input)?.segments ?? [];
}

/** The cables with their power, and the balance they come from; null: there is no board to start at. */
export function flowPlan(input: FlowInput): FlowPlan | null {
  const { building, consumers, summary } = input;
  const plan = powerBalance(input);
  if (!plan) return null;
  const { boards, tree, inverters, batteries, onInverter } = plan;
  const main = boards[0]!;
  const floorOf = (id: string) => building.floors.find((f) => f.id === id);
  const mainFloor = floorOf(main.floorId)!;
  const boardOf = (id: string) => boards.find((b) => b.id === id)!;
  const laid = (key: string) => building.settings.roof.cables?.find((c) => c.id === key);
  const stored = (id: string) => plan.store.get(id) ?? 0;

  const targets = new Map<string, (Target & { id: string; load: number })[]>(boards.map((b) => [b.id, []]));
  consumers.forEach((c, i) => targets.get(plan.at[i]!.board)!.push({ floorId: c.floorId, x: c.x, z: c.z, kind: c.wallbox ? "wallbox" : "consumer", id: c.id, load: plan.loads[i]! }));
  for (const x of plan.things) {
    const bat = x.kind === "battery" ? batteries.find((y) => y.id === x.id) : null;
    if (bat) targets.get(x.board)!.push({ floorId: bat.floorId, x: bat.x, z: bat.z, kind: "battery", id: bat.id, load: x.watts });
  }

  const mixOf = (board: string) => tree.boards.get(board)!.mix;
  const out: Raw[] = [];
  const add = (segs: readonly Bare[], mix: SourceMix, key?: string) => void out.push(...segs.map((s) => ({ ...s, mix, cable: key ?? "sun", ...(key ? { key } : {}) })));

  // ---- the trees: from each board to what hangs on it
  for (const b of boards) {
    const mine = targets.get(b.id)!;
    for (const s of boardRoutes(building, b, mine)) {
      // a battery's own cable carries its watts either way; a shared one what is left of them after the users behind it
      const sum = s.members.reduce((n, m) => n + mine[m]!.load, 0);
      const back = sum < 0;
      out.push({ floorId: s.floorId, a: back ? s.b : s.a, b: back ? s.a : s.b, dist: s.dist, power: Math.abs(sum), kind: s.kind, mix: back ? PURE.battery : mixOf(b.id), cable: `tree:${b.id}`, to: s.members.map((m) => mine[m]!.id) });
    }
  }
  // ---- up the wall to a car charger that hangs there (#885)
  for (const [i, c] of consumers.entries()) {
    if ((c.y ?? 0) < 0.3) continue;
    const foot = out.find((s) => s.floorId === c.floorId && s.to?.length === 1 && s.to[0] === c.id && Math.hypot(s.b[0] - c.x, s.b[2] - c.z) < 0.01 && s.b[1] === CABLE_Y);
    if (foot) out.push({ ...foot, a: foot.b, b: [c.x, c.y!, c.z], dist: foot.dist + Math.hypot(foot.b[0] - foot.a[0], foot.b[2] - foot.a[2]), power: plan.loads[i]! });
  }
  // ---- between two boards: towards the one that needs it
  for (const b of boards) {
    const up = boards.find((x) => x.id === b.parent);
    if (!up && b === main) continue;
    const { feed } = tree.boards.get(b.id)!;
    const street = up ? null : gridPoint(building);
    const from = up ?? (street ? { floorId: street.floorId, x: street.wall[0], z: street.wall[1] } : null);
    if (!from) continue;
    const hand = laid(`feed:${b.id}`);
    const [ff, bf] = [floorOf(from.floorId)!, floorOf(b.floorId)!];
    const way = hand
      ? absolutePolyline(building, manualPoints(building, hand, [from.x, ff.elevation + heightOf(up?.item), from.z], [b.x, bf.elevation + heightOf(b.item), b.z]), Math.abs(feed), "feed", bf)
      : between(building, from, heightOf(up?.item), b, heightOf(b.item), Math.abs(feed), "feed");
    add(feed < 0 ? turned(way) : way, feed < 0 ? mixOf(b.id) : up ? mixOf(up.id) : PURE.grid, `feed:${b.id}`);
  }
  // ---- the grid: from the street through the nearest exterior wall to the main board
  const street = summary.grid !== null ? gridPoint(building) : null;
  if (street) {
    const importing = summary.grid! >= 0;
    const hand = laid("grid");
    const route: V3[] = hand
      ? manualPoints(building, hand, [street.end[0], mainFloor.elevation + Math.max(CABLE_Y, street.height), street.end[1]], [main.x, mainFloor.elevation + heightOf(main.item), main.z])
      : [
          // a grid connection mounted on a wall: the cable comes down from it first
          ...(street.height > 0.05 ? [[street.end[0], street.height, street.end[1]] as V3] : []),
          [street.end[0], CABLE_Y, street.end[1]],
          [street.wall[0], CABLE_Y, street.wall[1]],
          [main.x, CABLE_Y, main.z],
        ];
    const way = importing ? route : [...route].reverse();
    const kind = importing ? "grid" : "export";
    add(hand ? absolutePolyline(building, way, Math.abs(summary.grid!), kind, mainFloor) : polyline(mainFloor.id, way, Math.abs(summary.grid!), kind, 0), importing ? PURE.grid : mixOf(main.id), "grid");
  }
  // ---- the sun
  for (const ray of plan.rays) {
    const { to } = ray;
    const end = to ?? boardOf(ray.board);
    const y = heightOf(to);
    const f = ray.field ? building.settings.roof.solar!.find((x) => x.id === ray.id)! : null;
    const key = `solar:${ray.id}`;
    if (!f) {
      const panel = devicesOf(building, "solar").find((x) => x.id === ray.id)!;
      add(between(building, panel, heightOf(panel), end, y, ray.watts, "solar"), PURE.solar, key);
      continue;
    }
    const hand = laid(key);
    const start = hand ? fieldStart(building, f) : null;
    const floor = floorOf(end.floorId);
    add(hand && start && floor ? absolutePolyline(building, manualPoints(building, hand, start, [end.x, floor.elevation + y, end.z]), ray.watts, "solar", floor) : solarRoute(building, f, ray.watts, end, y), PURE.solar, key);
  }
  if (plan.oldSun) add([{ floorId: mainFloor.id, a: [main.x + 0.08, mainFloor.height + 0.6, main.z + 0.08], b: [main.x + 0.08, CABLE_Y, main.z + 0.08], dist: 0, power: summary.solar!, kind: "solar" }], PURE.solar);
  // ---- every inverter with its board, and its batteries
  for (const inv of inverters) {
    const { feed, mix } = tree.inverters.get(inv.id)!;
    const floor = floorOf(inv.floorId);
    const board = boardOf(plan.nodes.find((n) => n.id === inv.id)!.board);
    let down: Bare[] = [];
    if (floor && (summary.solar !== null || summary.battery !== null || plan.store.size)) {
      const hand = laid(`inv:${inv.id}`);
      const way = hand
        ? absolutePolyline(building, manualPoints(building, hand, [inv.x, floor.elevation + heightOf(inv), inv.z], [board.x, floorOf(board.floorId)!.elevation + heightOf(board.item), board.z]), Math.abs(feed), "inverter", floor)
        : between(building, inv, heightOf(inv), board, heightOf(board.item), Math.abs(feed), "inverter");
      down = way.filter((s) => s.floorId === floor.id);
      add(feed < 0 ? turned(way) : way, feed < 0 ? mixOf(board.id) : mix, `inv:${inv.id}`);
    }
    const mine = batteries.filter((bat) => floor && onInverter.get(bat.id) === inv && plan.store.has(bat.id));
    // the ones beside it share one cable (each has its own where they are laid by hand)
    const near = floor && mine.some((bat) => stored(bat.id)) ? mine.filter((bat) => !laid(`bat:${bat.id}`) && besideIt(floor, inv, bat)) : [];
    for (const s of near.length > 1 ? batteryBus(floor!, inv, near.map((bat) => ({ ...bat, y: heightOf(bat), gives: stored(bat.id) })), down) : []) out.push({ ...s, mix: s.gives ? PURE.battery : mix, cable: `bus:${inv.id}`, key: `bat:${s.id}` });
    for (const bat of mine) {
      if (!floor || (near.length > 1 && near.includes(bat))) continue;
      const p = stored(bat.id);
      const hand = laid(`bat:${bat.id}`);
      const way = hand
        ? absolutePolyline(building, manualPoints(building, hand, [inv.x, floor.elevation + heightOf(inv), inv.z], [bat.x, floor.elevation + heightOf(bat), bat.z]), Math.abs(p), "battery", floor)
        : between(building, inv, heightOf(inv), bat, heightOf(bat), Math.abs(p), "battery");
      // charging: from the inverter to the battery; discharging: the other way round
      add(p <= 0 ? way : turned(way), p <= 0 ? mix : PURE.battery, `bat:${bat.id}`);
    }
  }

  // cables on the same way lie side by side
  const indoors = (id: string, spot: Vec2) => !!floorOf(id)?.rooms.some((r) => pointInPolygon(spot, r.points));
  const laned = laneCables(out.filter(carries).map((s) => ({ ...s, half: laneHalf(s.power, s.kind === "feed") })), indoors);
  return { ...plan, segments: [...laned, ...out.filter((s) => !carries(s)).map((s): FlowSegment => ({ ...s, oa: [0, 0], ob: [0, 0] }))] };
}

/** Where a cable meets a thing, over its floor: at its foot, so that the flow lies flat; one up under a roof up there. */
export const heightOf = (x: { mount_y?: number | null } | null | undefined): number => ((x?.mount_y ?? 0) >= HIGH ? x!.mount_y! : CABLE_Y);

/** A cable between two devices along the walls; on two floors it goes up (or down) where the first one stands. */
function between(building: Building, from: { floorId: string; x: number; z: number }, fromY: number, to: { floorId: string; x: number; z: number }, toY: number, power: number, kind: FlowKind): Bare[] {
  if (from.floorId === to.floorId) return deviceRoute(building, from, fromY, to, toY, power, kind, 0);
  if (!building.floors.some((f) => f.id === from.floorId) || !building.floors.some((f) => f.id === to.floorId)) return [];
  const key = `${from.floorId}:${from.x},${from.z}>${to.floorId}:${to.x},${to.z}`;
  let per = betweenCache.get(building);
  if (!per) betweenCache.set(building, (per = new Map()));
  let plan = per.get(key);
  if (!plan) per.set(key, (plan = planRoutes(building, from, [{ floorId: to.floorId, x: to.x, z: to.z, kind }])));
  // the tree's pieces come in no order: from the start on
  return [...plan].sort((x, y) => x.dist - y.dist).map((s) => ({ floorId: s.floorId, a: s.a, b: s.b, dist: s.dist, power, kind }));
}
const betweenCache = new WeakMap<Building, Map<string, PlannedSegment[]>>();

// ------------------------------------------------------------------ Pro: the roof and the devices

/**
 * Where the grid cable leaves the house and where it ends: through the exterior wall nearest to the meter and on
 * to the edge of the plot in that direction (the outermost outdoor area, else a few metres out) – the street.
 */
/** Where the grid cable leaves the house: the wall it passes, its end at the street, and the height of that end above the floor (a grid connection mounted on a wall, #256). */
export function gridPoint(building: Building): { floorId: string; wall: Vec2; end: Vec2; height: number } | null {
  const meter = boardsOf(building)[0];
  const floor = meter ? building.floors.find((f) => f.id === meter.floorId) : undefined;
  if (!meter || !floor) return null;
  const { wall_exterior: ext, wall_interior: int } = building.settings;
  const { walls } = generateWalls(floor.rooms, { exterior: ext, interior: int }, floor.walls ?? []);
  const set = devicesOf(building, "grid_point")[0];
  const exterior = walls.filter((w) => w.exterior);
  if (set) {
    // the way out: where the straight line from the meter to the set point crosses an exterior wall first
    let hit: { q: Vec2; out: Vec2; t: number } | null = null;
    for (const w of exterior) {
      const ex = w.b[0] - w.a[0];
      const ez = w.b[1] - w.a[1];
      const dx = set.x - meter.x;
      const dz = set.z - meter.z;
      const den = dx * ez - dz * ex;
      if (Math.abs(den) < 1e-9) continue;
      const t = ((w.a[0] - meter.x) * ez - (w.a[1] - meter.z) * ex) / den;
      const u = ((w.a[0] - meter.x) * dz - (w.a[1] - meter.z) * dx) / den;
      if (t <= 0 || t > 1 || u < 0 || u > 1 || (hit && t >= hit.t)) continue;
      const l = Math.hypot(ex, ez) || 1;
      hit = { q: [meter.x + dx * t, meter.z + dz * t], out: [ez / l, -ex / l], t };
    }
    const wall: Vec2 = hit ? [hit.q[0] + hit.out[0] * (ext / 2 + 0.05), hit.q[1] + hit.out[1] * (ext / 2 + 0.05)] : [meter.x, meter.z];
    const height = building.floors.flatMap((f) => f.furniture).find((m) => m.id === set.id)?.mount_y ?? 0;
    return { floorId: floor.id, wall, end: [set.x, set.z], height: Math.max(0, height) };
  }
  let best: { q: Vec2; out: Vec2; d: number } | null = null;
  for (const w of exterior) {
    const dx = w.b[0] - w.a[0];
    const dz = w.b[1] - w.a[1];
    const l2 = dx * dx + dz * dz || 1;
    const t = Math.min(1, Math.max(0, ((meter.x - w.a[0]) * dx + (meter.z - w.a[1]) * dz) / l2));
    const q: Vec2 = [w.a[0] + dx * t, w.a[1] + dz * t];
    const d = Math.hypot(meter.x - q[0], meter.z - q[1]);
    const l = Math.sqrt(l2);
    if (!best || d < best.d) best = { q, out: [dz / l, -dx / l], d };
  }
  if (!best) return null;
  const { q, out } = best;
  // along the way out: the farthest edge of any outdoor area (on any floor) it crosses – the plot's border, at most 15 m
  let far = 0;
  for (const fl of building.floors) {
    for (const area of fl.outdoor ?? []) {
      const n = area.points.length;
      for (let i = 0; i < n; i++) {
        const a = area.points[i];
        const c = area.points[(i + 1) % n];
        const ex = c[0] - a[0];
        const ez = c[1] - a[1];
        const den = out[0] * ez - out[1] * ex;
        if (Math.abs(den) < 1e-9) continue;
        const t = ((a[0] - q[0]) * ez - (a[1] - q[1]) * ex) / den;
        const u = ((a[0] - q[0]) * out[1] - (a[1] - q[1]) * out[0]) / den;
        if (t > 0 && u >= 0 && u <= 1) far = Math.max(far, Math.min(15, t));
      }
    }
  }
  const t = far > ext + 1 ? far : ext + 2.5;
  return { floorId: floor.id, wall: [q[0] + out[0] * (ext / 2 + 0.05), q[1] + out[1] * (ext / 2 + 0.05)], end: [q[0] + out[0] * t, q[1] + out[1] * t], height: 0 };
}

/** Cables between two devices on one floor along the walls of the rooms (like the meter's tree), at floor level. */
const routeCache = new WeakMap<Building, Map<string, Vec2[]>>();

function roomPath(building: Building, floor: Floor, from: Vec2, to: Vec2): Vec2[] {
  const key = `${floor.id}:${from.join(",")}>${to.join(",")}`;
  let per = routeCache.get(building);
  if (!per) routeCache.set(building, (per = new Map()));
  const cached = per.get(key);
  if (cached) return cached;
  const { wall_exterior: ext, wall_interior: int } = building.settings;
  const g = buildGraph(floor, ext, int);
  const path: Vec2[] = [from, to];
  const a = roomAt(floor, from);
  const b = roomAt(floor, to);
  if (a && b) {
    const na = addNode(g, from);
    const nb = addNode(g, to);
    if (attachDevice(g, a, na) && attachDevice(g, b, nb)) {
      const { dist, prev } = dijkstra(g, na);
      if (Number.isFinite(dist[nb])) {
        path.length = 0;
        for (let v = nb; v >= 0; v = prev[v]) path.unshift(g.pos[v]);
      }
    }
  }
  per.set(key, path);
  return path;
}

/** An inverter and its battery this near to each other are joined straight (m). */
const BESIDE = 3;

const besideIt = (floor: Floor, a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(b.x - a.x, b.z - a.z) < BESIDE && roomAt(floor, [a.x, a.z]) === roomAt(floor, [b.x, b.z]);
/** Things this near to one line stand in a row (m), and a cable to all of them runs this far in front of the row. */
const IN_ROW = 0.25;
const BEFORE_ROW = 0.35;
/** What still counts as the same place, and as the same height (m). */
const SAME_SPOT = 0.05;

/** Where the inverter's cable crosses the line at `row` before its batteries: how far along it, or null. */
function meets(down: readonly Bare[], inv: DevicePos, u: Vec2, n: Vec2, row: number, y: number): number | null {
  for (const { a, b } of down) {
    if (Math.max(Math.abs(a[1] - y), Math.abs(b[1] - y)) > SAME_SPOT) continue;
    const [oa, ob] = [a, b].map((q) => (q[0] - inv.x) * n[0] + (q[2] - inv.z) * n[1] - row) as [number, number];
    if (oa * ob > 0 || Math.abs(oa - ob) < SAME_SPOT) continue;
    const t = oa / (oa - ob);
    return (a[0] + (b[0] - a[0]) * t - inv.x) * u[0] + (a[2] + (b[2] - a[2]) * t - inv.z) * u[1];
  }
  return null;
}

/**
 * Several batteries beside their inverter: one flat cable along their row with a short end to each. It meets the
 * inverter's own cable where that one passes between them (`down`), else a piece goes to the inverter. Straight ones from
 * one point, or a piece back beside the cable that leaves, would look like the head of a big arrow, the wrong way round
 * in the evening. Every piece runs the way its power goes.
 */
function batteryBus(floor: Floor, inv: DevicePos, bats: readonly { id: string; x: number; z: number; y: number; gives: number }[], down: readonly Bare[]): (Bare & { id: string; gives: boolean })[] {
  const a = ((inv.rotation ?? 0) * Math.PI) / 180;
  const axes: [Vec2, Vec2] = [[Math.cos(a), Math.sin(a)], [-Math.sin(a), Math.cos(a)]];
  const along = (u: Vec2) => bats.map((b) => (b.x - inv.x) * u[0] + (b.z - inv.z) * u[1]);
  const wide = (u: Vec2) => Math.max(...along(u)) - Math.min(...along(u));
  const [u, n] = wide(axes[0]) >= wide(axes[1]) ? axes : [axes[1], axes[0]];
  const [at, off] = [along(u), along(n)];
  const y0 = heightOf(inv);
  const up = Math.max(y0, ...bats.map((b) => b.y));
  const room = roomAt(floor, [inv.x, inv.z]);
  const mid = room ? room.points.reduce((m, p) => m + ((p[0] - inv.x) * n[0] + (p[1] - inv.z) * n[1]) / room.points.length, 0) : 1;
  const least = off.reduce((m, o) => (Math.abs(o) < Math.abs(m) ? o : m));
  // half way to the row; in front of it where the inverter stands in it; past the inverter where they stand on both sides
  const meet = off.every((o) => o * least > 0) ? meets(down, inv, u, n, least, up) : null;
  const start = meet !== null && meet > Math.min(...at) - SAME_SPOT && meet < Math.max(...at) + SAME_SPOT ? meet : null;
  const row = start !== null ? least : off.some((o) => o * least < 0 && Math.abs(o) > IN_ROW) ? 0 : Math.abs(least) < IN_ROW ? Math.sign(mid || 1) * BEFORE_ROW : least / 2;
  const p = (s: number, o: number, y = up): V3 => [inv.x + u[0] * s + n[0] * o, y, inv.z + u[1] * s + n[1] * o];
  const out: (Bare & { id: string; gives: boolean })[] = [];
  /** From the inverter on: a piece carries what the batteries behind it give or take. */
  const lay = (pts: V3[], behind: readonly number[], from: number): number => {
    const sum = behind.reduce((m, i) => m + bats[i]!.gives, 0);
    const way = polyline(floor.id, pts, Math.abs(sum), "battery", from);
    out.push(...way.map((s) => ({ ...s, id: bats[behind[0]!]!.id, gives: sum > 0 })));
    return from + way.reduce((m, s) => m + Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1], s.b[2] - s.a[2]), 0);
  };
  const all = bats.map((_, i) => i);
  const from = start ?? 0;
  const trunk = start !== null ? 0 : lay([p(0, 0, y0), p(0, 0), p(0, row)], all, 0);
  for (const side of [1, -1]) {
    const mine = all.filter((i) => (at[i]! < from ? -1 : 1) === side).sort((i, j) => Math.abs(at[i]! - from) - Math.abs(at[j]! - from));
    let [s, far] = [from, trunk];
    mine.forEach((i, k) => {
      far = lay([p(s, row), p(at[i]!, row)], mine.slice(k), far);
      s = at[i]!;
      lay([p(s, row), p(s, off[i]!), p(s, off[i]!, bats[i]!.y)], [i], far);
    });
  }
  const end = Math.max(...out.map((s) => s.dist + Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1], s.b[2] - s.a[2])));
  return out.map((s) => (s.gives ? { ...s, a: s.b, b: s.a, dist: end - s.dist - Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1], s.b[2] - s.a[2]) } : s));
}

/** A cable from a device down its wall, along the rooms' walls and up to the other device. */
function deviceRoute(building: Building, from: { floorId: string; x: number; z: number }, fromY: number, to: { floorId: string; x: number; z: number }, toY: number, power: number, kind: FlowKind, dist: number): Bare[] {
  const floor = building.floors.find((f) => f.id === from.floorId);
  if (!floor || from.floorId !== to.floorId) return [];
  // up under the roof there are no walls to follow: straight and round one corner, and down at the end that stands below
  const up = Math.max(fromY, toY);
  // a battery beside its inverter: no way round by the walls either
  const beside = kind === "battery" && besideIt(floor, from, to);
  const path: Vec2[] = beside ? [] : up > CABLE_Y ? [[from.x, from.z], Math.abs(to.x - from.x) > Math.abs(to.z - from.z) ? [to.x, from.z] : [from.x, to.z], [to.x, to.z]] : roomPath(building, floor, [from.x, from.z], [to.x, to.z]);
  const pts: V3[] = [[from.x, fromY, from.z], ...path.map((p): V3 => [p[0], up, p[1]]), [to.x, toY, to.z]];
  return polyline(floor.id, pts, power, kind, dist);
}

/** Consecutive pieces of one cable (floor-local), the distance running on from piece to piece. */
function polyline(floorId: string, pts: V3[], power: number, kind: FlowKind, dist: number): Bare[] {
  const out: Bare[] = [];
  for (let i = 0; i + 1 < pts.length; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    if (len < 1e-4) continue;
    out.push({ floorId, a, b, dist, power, kind });
    dist += len;
  }
  return out;
}

/** A cable laid by hand: from its start to its first point, along its points at its height, and on to its end. */
function manualPoints(building: Building, route: CableRoute, from: V3, to: V3): V3[] {
  const base = building.floors.find((f) => f.id === route.floor_id)?.elevation ?? 0;
  return [from, ...route.points.map((p, i): V3 => [p[0], base + Math.max(CABLE_Y, route.heights?.[i] ?? route.height), p[1]]), to];
}

/** Where a field's cable starts (building coordinates): under its lower edge, or under a garden field's middle. */
export function fieldStart(building: Building, f: SolarField): V3 | null {
  const face = fieldFace(building, f, [...roofFaces(building), ...wallFaces(building)]);
  if (!face) return null;
  const [w, d] = fieldSize(face, f);
  const u = f.u + w / 2;
  const sv = face.unbounded ? f.v + d / 2 : f.v;
  return surfacePoint(face, u, sv).p;
}

/** The point of a floor's cable rings (just inside the walls) nearest to a plan point. */
function nearestRingPoint(building: Building, floor: Floor, p: Vec2): Vec2 {
  const { wall_exterior: ext, wall_interior: int } = building.settings;
  const g = buildGraph(floor, ext, int);
  const room = roomAt(floor, p);
  const node = room ? attach(g, room.id, p) : null;
  return node === null ? p : g.pos[node];
}

/** Pieces of a cable in building coordinates, handed to the floors they run through (vertical runs are split). */
function absolutePolyline(building: Building, pts: V3[], power: number, kind: FlowKind, homeFloor: Floor): Bare[] {
  const floors = [...building.floors].sort((a, b) => a.elevation - b.elevation);
  const floorAt = (y: number): Floor => {
    let best = homeFloor;
    for (const f of floors) if (y >= f.elevation - 0.01) best = f;
    // above the top floor the roof's cables belong to the top floor; below the lowest floor to that floor
    return best;
  };
  const out: Bare[] = [];
  let dist = 0;
  for (let i = 0; i + 1 < pts.length; i++) {
    let a = pts[i];
    const b = pts[i + 1];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    if (len < 1e-4) continue;
    // a vertical run through several floors: one piece per floor
    const cuts: number[] = [];
    if (Math.abs(b[1] - a[1]) > 0.01) {
      const lo = Math.min(a[1], b[1]);
      const hi = Math.max(a[1], b[1]);
      for (const f of floors) if (f.elevation > lo + 0.01 && f.elevation < hi - 0.01) cuts.push(f.elevation);
      if (b[1] < a[1]) cuts.reverse();
    }
    for (const y of [...cuts, b[1]]) {
      const t = (y - a[1]) / (b[1] - a[1] || 1);
      const q: V3 = Math.abs(b[1] - a[1]) > 0.01 ? [a[0] + (b[0] - a[0]) * t, y, a[2] + (b[2] - a[2]) * t] : b;
      const f = floorAt((a[1] + q[1]) / 2);
      const l = Math.hypot(q[0] - a[0], q[1] - a[1], q[2] - a[2]);
      if (l > 1e-4) out.push({ floorId: f.id, a: [a[0], a[1] - f.elevation, a[2]], b: [q[0], q[1] - f.elevation, q[2]], dist, power, kind });
      dist += l;
      a = q;
    }
  }
  return out;
}

/**
 * The cable of a solar field: down the slope to the eave, down the facade, along the outer walls and in to the
 * inverter (building coordinates; a garden field runs along the ground, a wall field straight down its wall).
 */
function solarRoute(building: Building, f: SolarField, power: number, target: { floorId: string; x: number; z: number }, targetY: number): Bare[] {
  const faces = [...roofFaces(building), ...wallFaces(building)];
  const face = fieldFace(building, f, faces);
  const floor = building.floors.find((x) => x.id === target.floorId);
  if (!face || !floor) return [];
  const [w, d] = fieldSize(face, f);
  const at = (u: number, s: number): V3 => surfacePoint(face, u, s).p;
  const u = f.u + w / 2;
  const ground = floor.elevation + CABLE_Y;
  const pts: V3[] = [];
  let into: V3;
  if (face.unbounded) {
    // a garden field: its cable starts under the middle of the field and runs over the ground to the house
    const c = at(u, f.v + d / 2);
    into = [c[0], ground, c[2]];
    pts.push(into);
  } else if (face.wall) {
    // a wall field: straight down the wall from the field's lower edge
    const bottom = at(u, f.v);
    into = [bottom[0], ground, bottom[2]];
    pts.push(bottom, into);
  } else {
    // a roof field: from its lower edge in through the roof to the wall below, and down the wall inside
    const bottom = at(u, f.v);
    const top = topFloor(building) ?? floor;
    const ceiling = Math.max(floor.elevation + 0.5, Math.min(bottom[1] - 0.25, top.elevation + top.height - 0.12));
    into = [bottom[0], ceiling, bottom[2]];
    pts.push(bottom);
  }
  // to the nearest wall of the device's floor (inside), down to the floor and along the walls to the device
  const ring = nearestRingPoint(building, floor, [into[0], into[2]]);
  pts.push([ring[0], into[1], ring[1]]);
  if (Math.abs(into[1] - ground) > 0.05) pts.push([ring[0], ground, ring[1]]);
  for (const q of roomPath(building, floor, ring, [target.x, target.z]).slice(1)) pts.push([q[0], ground, q[1]]);
  pts.push([target.x, floor.elevation + targetY, target.z]);
  return absolutePolyline(building, pts, power, "solar", floor);
}

