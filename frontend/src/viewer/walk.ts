// Where one can walk on a floor: walls stop you, doors and passages let you through, and a path finds its way through the
// doors and around furniture. Plain maths, shared by the walk through the house (walk-camera.ts) and the pets: a chunk of
// its own (#179), so that a house with pets does not load the walk.
import { generateWalls, locateOpening, openingHost, type Wall } from "../geometry/walls.ts";
import { centroid, pointInPolygon, type Building, type Floor, type Room, type Vec2 } from "../model.ts";

const RADIUS = 0.2;

interface Solid {
  a: Vec2;
  /** Unit direction along the wall and its length. */
  u: Vec2;
  len: number;
  left: number;
  right: number;
  /** Passable stretches along the wall (doors, passages, French windows). */
  gaps: [number, number][];
}

/** A piece of furniture standing on the floor, as a turned box (pets walk around it). */
export interface Obstacle {
  c: Vec2;
  /** Unit direction of its width, half width and half depth. */
  u: Vec2;
  hw: number;
  hd: number;
}

export interface DoorNode {
  /** Points on both sides of the opening, a little into each room. */
  p: [Vec2, Vec2];
  centre: Vec2;
  /** The opening's id. */
  id: string;
  /** Its width (m). */
  w: number;
}

export class FloorMap {
  readonly solids: Solid[] = [];
  /** Furniture to walk around (only when asked for: the pets do, a person walking through the house does not). */
  readonly obstacles: Obstacle[] = [];
  readonly doors: DoorNode[] = [];
  readonly rooms: Room[];
  readonly walls: Wall[];
  readonly building: Building;
  readonly floor: Floor;

  constructor(building: Building, floor: Floor, obstacles: readonly Obstacle[] = []) {
    this.building = building;
    this.floor = floor;
    this.obstacles.push(...obstacles);
    const s = building.settings;
    this.rooms = floor.rooms.filter((r) => r.points.length >= 3);
    const result = generateWalls(this.rooms, { exterior: s.wall_exterior, interior: s.wall_interior }, floor.walls ?? []);
    this.walls = result.walls;
    const gapsBy = new Map<Wall, [number, number][]>();
    for (const o of floor.openings) {
      const passable = o.type !== "window" || o.sill < 0.1;
      if (!passable) continue;
      const host = openingHost(o, floor.rooms, floor.walls ?? []);
      if (!host) continue;
      const at = locateOpening(this.walls, o, host);
      if (!at) continue;
      const w = at.wall;
      const dx = w.b[0] - w.a[0];
      const dz = w.b[1] - w.a[1];
      const len = Math.hypot(dx, dz) || 1;
      const ux = dx / len;
      const uz = dz / len;
      const c: Vec2 = [w.a[0] + ux * at.s, w.a[1] + uz * at.s];
      // the door points stand 45 cm beyond the wall faces on both sides (normal of the left face: (-uz, ux))
      const nl = w.left + 0.45;
      const nr = w.right + 0.45;
      const pts: [Vec2, Vec2] = [
        [c[0] - uz * nl, c[1] + ux * nl],
        [c[0] + uz * nr, c[1] - ux * nr],
      ];
      // an outer door upstairs leads into the air unless a balcony or terrace is drawn there (#766) or another room
      // lies behind it: rooms drawn a wall's width apart have "outer" walls between them (#444); outer walls have
      // their room on the left, the outside on the right
      const beyond = (areas: readonly { points: Vec2[] }[]) => areas.some((a) => a.points.length >= 3 && pointInPolygon(pts[1], a.points));
      if (w.exterior && floor.elevation > 0.3 && !beyond(floor.outdoor ?? []) && !beyond(this.rooms)) continue;
      const list = gapsBy.get(w) ?? [];
      list.push([at.s - o.width / 2 + 0.05, at.s + o.width / 2 - 0.05]);
      gapsBy.set(w, list);
      this.doors.push({ centre: c, p: pts, id: o.id, w: o.width });
    }
    for (const w of this.walls) {
      if (w.height !== undefined && w.height < 0.9) continue;
      const dx = w.b[0] - w.a[0];
      const dz = w.b[1] - w.a[1];
      const len = Math.hypot(dx, dz);
      if (len < 1e-6) continue;
      this.solids.push({ a: w.a, u: [dx / len, dz / len], len, left: w.left, right: w.right, gaps: gapsBy.get(w) ?? [] });
    }
  }

  /** The map of another floor of the same house. */
  on(floor: Floor, obstacles: readonly Obstacle[] = []): FloorMap {
    return new FloorMap(this.building, floor, obstacles);
  }

  /** True when a body standing at p touches a wall or a piece of furniture to walk around. */
  blocked(p: Vec2, r = RADIUS): boolean {
    return this.wallAt(p, r) || this.obstacleAt(p, r) !== null;
  }

  /** The piece of furniture a body standing at p would touch. */
  obstacleAt(p: Vec2, r = RADIUS): Obstacle | null {
    for (const o of this.obstacles) {
      const dx = p[0] - o.c[0];
      const dz = p[1] - o.c[1];
      if (Math.abs(dx * o.u[0] + dz * o.u[1]) < o.hw + r && Math.abs(-dx * o.u[1] + dz * o.u[0]) < o.hd + r) return o;
    }
    return null;
  }

  /** True when a body standing at p touches a wall. */
  wallAt(p: Vec2, r = RADIUS): boolean {
    for (const s of this.solids) {
      const px = p[0] - s.a[0];
      const pz = p[1] - s.a[1];
      const along = px * s.u[0] + pz * s.u[1];
      if (along < -r || along > s.len + r) continue;
      // left face normal (-uz, ux): positive across = left side
      const across = -px * s.u[1] + pz * s.u[0];
      if (across > s.left + r || across < -s.right - r) continue;
      if (s.gaps.some(([g0, g1]) => along > g0 + r * 0.6 && along < g1 - r * 0.6)) continue;
      return true;
    }
    return false;
  }

  /** Whether a straight walk from a to b stays clear of walls. */
  clear(a: Vec2, b: Vec2): boolean {
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const n = Math.max(1, Math.ceil(d / 0.08));
    for (let i = 1; i <= n; i++) {
      const t = i / n;
      if (this.blocked([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t])) return false;
    }
    return true;
  }

  roomAt(p: Vec2): Room | null {
    return this.rooms.find((r) => pointInPolygon(p, r.points)) ?? null;
  }

  /**
   * A path from a to b through doors and around furniture (Dijkstra over the door points and the corners of the
   * furniture near the way), or null when b cannot be reached. A goal on a piece of furniture (the cat's place on the
   * sofa) is reached from the free floor beside it with a last hop.
   */
  path(a: Vec2, b: Vec2): Vec2[] | null {
    if (this.clear(a, b)) return [b];
    // starting on a piece of furniture (the cat on the sofa): a hop down to the free floor first
    if (this.obstacles.length && !this.wallAt(a) && this.obstacleAt(a)) {
      const down = this.freeNear(a);
      if (down !== a) {
        const way = this.path(down, b);
        return way ? [down, ...way] : null;
      }
    }
    if (this.obstacles.length && !this.wallAt(b) && this.obstacleAt(b)) {
      const beside = this.freeNear(b);
      if (beside !== b) {
        const way = this.path(a, beside);
        return way ? [...way, b] : null;
      }
    }
    // corners of the furniture along the way, a little outside it (the far ones only cost time)
    const ab = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const corners = this.obstacles
      .filter((o) => distanceToSegment(o.c, a, b) < 2.5 + Math.max(o.hw, o.hd) || ab > 12)
      .flatMap((o) => {
        const m = RADIUS + 0.12;
        const v: Vec2 = [-o.u[1], o.u[0]];
        return [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
        ].map(([sx, sz]) => [o.c[0] + o.u[0] * sx * (o.hw + m) + v[0] * sz * (o.hd + m), o.c[1] + o.u[1] * sx * (o.hw + m) + v[1] * sz * (o.hd + m)] as Vec2);
      })
      .filter((p) => !this.blocked(p));
    const nodes: Vec2[] = [a, b, ...this.doors.flatMap((d) => d.p).filter((p) => !this.blocked(p)), ...corners];
    const n = nodes.length;
    const dist = new Array<number>(n).fill(Infinity);
    const prev = new Array<number>(n).fill(-1);
    const done = new Array<boolean>(n).fill(false);
    dist[0] = 0;
    const edge = new Map<string, boolean>();
    const ok = (i: number, j: number) => {
      const k = i < j ? `${i}:${j}` : `${j}:${i}`;
      let v = edge.get(k);
      if (v === undefined) {
        v = this.clear(nodes[i], nodes[j]);
        edge.set(k, v);
      }
      return v;
    };
    for (;;) {
      let u = -1;
      for (let i = 0; i < n; i++) if (!done[i] && dist[i] < Infinity && (u < 0 || dist[i] < dist[u])) u = i;
      if (u < 0) return null;
      if (u === 1) break;
      done[u] = true;
      for (let v = 0; v < n; v++) {
        if (done[v] || v === u) continue;
        const d = Math.hypot(nodes[u][0] - nodes[v][0], nodes[u][1] - nodes[v][1]);
        if (dist[u] + d >= dist[v]) continue;
        if (!ok(u, v)) continue;
        dist[v] = dist[u] + d;
        prev[v] = u;
      }
    }
    const out: Vec2[] = [];
    for (let i = 1; i > 0; i = prev[i]) out.unshift(nodes[i]);
    return out;
  }

  /**
   * A good place to start: the largest room (usually the living room – the best first impression), looking
   * across it; `entrance` starts just inside the front door instead.
   */
  start(entrance = false): { p: Vec2; yaw: number } {
    for (const o of entrance ? this.floor.openings : []) {
      if (o.type !== "door") continue;
      const host = openingHost(o, this.floor.rooms, this.floor.walls ?? []);
      if (!host) continue;
      const at = locateOpening(this.walls, o, host);
      if (!at || !at.wall.exterior) continue;
      const w = at.wall;
      const dx = w.b[0] - w.a[0];
      const dz = w.b[1] - w.a[1];
      const len = Math.hypot(dx, dz) || 1;
      const ux = dx / len;
      const uz = dz / len;
      const c: Vec2 = [w.a[0] + ux * at.s, w.a[1] + uz * at.s];
      // exterior walls have their room on the left
      const p: Vec2 = [c[0] - uz * (w.left + 0.9), c[1] + ux * (w.left + 0.9)];
      if (this.blocked(p)) continue;
      return { p, yaw: this.openYaw(p, Math.atan2(ux, -uz)) };
    }
    const big = [...this.rooms].sort((p, q) => area(q) - area(p))[0];
    const c = big ? this.freeNear(centroid(big.points)) : ([0, 0] as Vec2);
    return { p: c, yaw: this.openYaw(c, null, big && pointInPolygon(c, big.points) ? big.points : null) };
  }

  /**
   * How far one sees from p in a direction before a wall (up to max metres). With `within` the look ends where it
   * leaves that outline: a start that looks across its room, not out of it through a terrace door.
   */
  sight(p: Vec2, yaw: number, max = 9, within: Vec2[] | null = null): number {
    const dx = Math.cos(yaw);
    const dz = Math.sin(yaw);
    for (let d = 0.2; d < max; d += 0.15) {
      const q: Vec2 = [p[0] + dx * d, p[1] + dz * d];
      if (this.blocked(q, 0.05) || (within && !pointInPolygon(q, within))) return d;
    }
    return max;
  }

  /** The direction with the widest view from p (a wish direction counts a little more). */
  openYaw(p: Vec2, wish: number | null = null, within: Vec2[] | null = null): number {
    let best = wish ?? 0;
    let score = -1;
    for (let i = 0; i < 24; i++) {
      const yaw = (i / 24) * Math.PI * 2;
      let s = this.sight(p, yaw, 9, within);
      if (wish !== null) {
        let d = Math.abs(yaw - wish) % (Math.PI * 2);
        if (d > Math.PI) d = Math.PI * 2 - d;
        s *= 1.25 - (d / Math.PI) * 0.5;
      }
      if (s > score) {
        score = s;
        best = yaw;
      }
    }
    return best;
  }

  /** A free spot near p (the middle of a room may hold a table – walls only matter here). */
  freeNear(p: Vec2): Vec2 {
    if (!this.blocked(p)) return p;
    for (let r = 0.2; r < 2; r += 0.2) for (let a = 0; a < 6.28; a += 0.5) {
      const q: Vec2 = [p[0] + Math.cos(a) * r, p[1] + Math.sin(a) * r];
      if (!this.blocked(q)) return q;
    }
    return p;
  }
}

function distanceToSegment(p: Vec2, a: Vec2, b: Vec2): number {
  const ex = b[0] - a[0];
  const ez = b[1] - a[1];
  const l2 = ex * ex + ez * ez || 1;
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * ex + (p[1] - a[1]) * ez) / l2));
  return Math.hypot(p[0] - (a[0] + ex * t), p[1] - (a[1] + ez * t));
}

function area(r: Room): number {
  let a = 0;
  const pts = r.points;
  for (let i = 0; i < pts.length; i++) {
    const [x0, z0] = pts[i];
    const [x1, z1] = pts[(i + 1) % pts.length];
    a += x0 * z1 - x1 * z0;
  }
  return Math.abs(a / 2);
}
