// Does an item fit where it stands? The one set of rules for the colour during a drag (editor3d/fit.ts, #910) and for the
// list of warnings (warnings-list.ts, #914): does it block a door, stand in other furniture or in a wall, how far is it
// from what is next to it, and where is the nearest free place. They only say so; nothing here ever stops anybody.
// The measures of the plan check (import/plan-check.ts CHECK) and the walls and doors of the walk (viewer/walk.ts). Pure.
//
// What is normal gives no warning: what lies flat, hangs flat at the ceiling or on a wall of its own, stands on or in something else (a lamp
// on a sideboard, cushions, books on a shelf), a chair with its seat under a table, a mattress in its bed, units and appliances built
// into each other, the parts of a block. An item counts by its parts, not by its box: the open corner of a corner sofa
// and the space under a table are free.

import { clipConvex } from "../../geometry/area.ts";
import { snapToWall } from "../../geometry/snap.ts";
import { hangsOnWall, ridersOf } from "../../geometry/stands-on.ts";
import { nearestSide, poseOn, sidesOf } from "../../geometry/wall-spot.ts";
import { openingHost } from "../../geometry/walls.ts";
import { CHECK, sharedArea } from "../../import/plan-check.ts";
import { isBedItem, isSeatItem, isSofaItem } from "../../item-profile.ts";
import { centroid, isLamp, pointInPolygon, polygonArea, type Building, type Floor, type Furniture, type Room, type Vec2 } from "../../model.ts";
import { mountBase, packInfo } from "../../packs.ts";
import { FloorMap } from "../../viewer/walk.ts";
import { bodiesOf, boxOf, groupOf, STEM, type Body, type Box } from "./bodies.ts";

export const PLACE = {
  /** Two things stand in each other when one had to move more than this (m) to be free. */
  inside: 0.06,
  /** An item reaches this far into a wall; what is thin or hangs: this share of its own depth, and `least` at least. */
  inWall: 0.1,
  share: 0.6,
  least: 0.04,
  /** A piece that is as good against another wall may be this much further away (m). */
  otherWall: 0.5,
  /** A wide thing no higher than this that one walks on (a deck) is ground: what is on it stands on it. */
  deck: 0.35,
  /** Lower than this it lies flat (a rug), thinner than this it hangs or leans flat (a picture, a radiator). */
  flat: 0.06,
  thin: 0.12,
  /** A plant or a tree counts up to this height only: leaves may touch what stands beside it. */
  stem: STEM,
  /** The nearest free place is looked for this far away, in steps of this. */
  reach: 4,
  step: 0.1,
  /** Distances up to this are worth a number. */
  near: 2.5,
  /** Two things on a wall hang before each other when their backs are not further apart than this (m). */
  sameWall: 0.15,
  /** What is smaller than this both ways (a switch, a sensor) may hang on or beside anything. */
  small: 0.2,
  /** A larger block says nothing at rest. */
  many: 12,
  /** A device this far outside every room and area is in none. */
  lost: 1,
} as const;

export type Trouble =
  | { kind: "door"; id: string; /** The room behind the door as seen from the item; null: outside. */ to: string | null }
  | { kind: "item"; id: string }
  | { kind: "wall"; id: string }
  /** It hangs over a window or a door. */
  | { kind: "opening"; id: string }
  /** A stairwell, or stairs that come up from below. */
  | { kind: "hole"; id: "" };

interface Solid {
  f: Furniture;
  bodies: Body[];
  box: Box;
  /** It counts for "stands in"; else only in front of a door. */
  firm: boolean;
  low: boolean;
  /** It stands on the floor: not over a hole. */
  stands: boolean;
  /** Only its walls count: it stands on something, or hangs from the ceiling. */
  loose?: boolean;
  /** So deep (m) it may reach into a wall. */
  sunk: number;
  /** It hangs on a wall. */
  hung: boolean;
}
/** How a piece goes to a free place: this far, and turned by so much (degrees). */
export type Way = readonly [dx: number, dz: number, turn?: number];
interface Door {
  id: string;
  /** The two sides: the space to keep free and the room there. */
  sides: { zone: Vec2[]; room: string | null; other: string | null; u: Vec2; width: number }[];
}
export interface Gap {
  m: number;
  a: Vec2;
  b: Vec2;
}

const joined = (b: readonly Body[]): Box => boxOf(b.flatMap(({ box: [x0, z0, x1, z1] }): Vec2[] => [[x0, z0], [x1, z1]]));
const apart = (a: Box, b: Box, by = 0) => a[0] >= b[2] - by || b[0] >= a[2] - by || a[1] >= b[3] - by || b[1] >= a[3] - by;

/** How far one convex outline had to move to leave the other (0: they do not overlap). */
export function depth(a: readonly Vec2[], b: readonly Vec2[]): number {
  let least = Infinity;
  for (const poly of [a, b])
    for (let i = 0; i < poly.length; i++) {
      const [p, q] = [poly[i], poly[(i + 1) % poly.length]];
      const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
      if (l < 1e-6) continue;
      const [nx, nz] = [(q[1] - p[1]) / l, (p[0] - q[0]) / l];
      let [a0, a1, b0, b1] = [Infinity, -Infinity, Infinity, -Infinity];
      for (const v of a) { const t = v[0] * nx + v[1] * nz; a0 = Math.min(a0, t); a1 = Math.max(a1, t); }
      for (const v of b) { const t = v[0] * nx + v[1] * nz; b0 = Math.min(b0, t); b1 = Math.max(b1, t); }
      least = Math.min(least, a1 - b0, b1 - a0);
      if (least <= 0) return 0;
    }
  return least === Infinity ? 0 : least;
}

/** The nearest points of two outlines that do not overlap. */
function between(a: readonly Vec2[], b: readonly Vec2[]): Gap {
  let best: Gap = { m: Infinity, a: a[0], b: b[0] };
  const look = (from: readonly Vec2[], to: readonly Vec2[], turned: boolean) => {
    for (const p of from)
      for (let i = 0; i < to.length; i++) {
        const [c, d] = [to[i], to[(i + 1) % to.length]];
        const [ux, uz] = [d[0] - c[0], d[1] - c[1]];
        const t = Math.max(0, Math.min(1, ((p[0] - c[0]) * ux + (p[1] - c[1]) * uz) / (ux * ux + uz * uz || 1)));
        const q: Vec2 = [c[0] + ux * t, c[1] + uz * t];
        const m = Math.hypot(p[0] - q[0], p[1] - q[1]);
        if (m < best.m) best = turned ? { m, a: q, b: p } : { m, a: p, b: q };
      }
  };
  look(a, b, false);
  look(b, a, true);
  return best;
}

// ------------------------------------------------------------------ what an item is

const TABLE = /table|desk|island|counter|worktop/;
const FITTED = new Set(["kitchen", "kitchen_tall", "kitchen_wall", "island", "worktop", "sink", "stove", "dishwasher", "washer", "dryer", "fridge", "fridge_smart"]);
const FREE = new Set(["stairs", "stairs_u", "stairwell", "loft_ladder", "awning", "parking", "robot_vacuum", "grid_point"]);
/** Things that are made to be in, round or through others. */
const FREE_GROUPS = new Set(["stairs", "architecture", "vehicle", "cushion", "throw", "tray"]);
const FREE_NAMES = /stair|bed_tent|play_tent|bed_lever|chair_raisers|bath_(panel|lift|mat)|toilet_frame|_gate$|game_mat|fireplace|chimney|parasol|pergola|gazebo|carport|fan$/;
const DECK = /decking|pavement|paving|patio_slab|flagstone|grass_tile/;
/** What is made to go through a wall or over an opening. */
const AT_OPENING = /curtain|blind|flap|door|lock|window|contact_sensor|entity_marker|extractor|skirting|balcony|string_light|oven|fire|hood/;
/** What hangs on, behind or round another thing on a wall by its nature: a bracket, a wall panel, a shelf and what is on it. */
const ON_WALLS = /bracket|mount|wall_panel|panell?ing|slat|tile|pegboard|shelf|shelves|rack|hook|holder|balcony|(grab|curtain).*rail|hand_towel|towel_(leaf|ring|holder)|plant|basket|wreath|garland|sensor|valve|(?<!ambi)light|led_|projector|neon|plug|switch|socket|solar|cover|marker/;
/** What stands with its back to a wall, not in the middle of a room. */
const BACKED = /wardrobe|dresser|chest|sideboard|bookcase|shelf|shelving|cabinet|console|tv_board|tv_bench|hall_tree|coat_rack|headboard|radiator|toilet|basin|^wc$/;
const nameOf = (type: string) => packInfo(type)?.family ?? type.split(":").pop()!;
const words = (type: string) => { const i = packInfo(type); return i ? [i.family ?? "", ...(i.tags ?? [])].join(" ").toLowerCase() : type; };

const isFree = (f: Furniture) => FREE.has(f.type) || FREE_GROUPS.has(groupOf(f.type)) || !!packInfo(f.type)?.vehicle || FREE_NAMES.test(packInfo(f.type)?.family ?? f.type.split(":").pop()!);
const isFitted = (type: string) => FITTED.has(type) || /^(kitchen|appliance)$/.test(groupOf(type));
const isTable = (type: string) => !isSeatItem(type) && (TABLE.test(words(type)) || groupOf(type) === "table");
/** A seat that goes under a table: no sofa, no armchair. */
const isChair = (type: string) => isSeatItem(type) && !isSofaItem(type) && !/armchair|recliner|lounge/.test(words(type));

/** Two things that belong in the same place. */
function together(p: Furniture, q: Furniture): boolean {
  if (p.group && p.group === q.group) return true;
  // only one of them shows at a time (a tree at Christmas), or may do so
  if (p.show_when || q.show_when) return true;
  if (isFitted(p.type) && isFitted(q.type)) return true;
  const bed = (f: Furniture) => isBedItem(f.type) || /mattress|headboard/.test(words(f.type));
  return bed(p) && bed(q);
}

function solidOf(floor: Floor, f: Furniture): Solid | null {
  // what is fitted to a window belongs over it, one before the other
  if (f.opening) return null;
  // the look of a camera, a thing on a surface, at the ceiling, or flat on the floor
  const info = packInfo(f.type);
  if (f.look_of || f.h < PLACE.flat || (f.h <= PLACE.deck && DECK.test(nameOf(f.type)))) return null;
  const lamp = isLamp(f.type);
  const hung = hangsOnWall(f);
  const loose = info?.mount === "surface" || info?.mount === "ceiling" || (lamp && !hung && !(info ? (info.mount ?? "floor") === "floor" : /^lamp_(floor|uplight)$/.test(f.type)));
  const sunk = AT_OPENING.test(nameOf(f.type)) ? Infinity : Math.min(PLACE.inWall, Math.max(PLACE.least, PLACE.share * Math.min(f.w, f.d)));
  const free = isFree(f);
  if (free && !/^(architecture|)$/.test(groupOf(f.type))) return null;
  const bodies = bodiesOf(floor, f);
  if (!bodies.length) return null;
  const base = mountBase(floor, f);
  const thin = Math.min(f.w, f.d) <= PLACE.thin;
  if (loose) return { f, bodies, box: joined(bodies), stands: false, firm: false, low: false, loose, hung, sunk };
  return { f, bodies, box: joined(bodies), hung, sunk: free ? Infinity : sunk, stands: !free && !thin && base < CHECK.doorFloor, firm: !free && !lamp && !thin, low: !free && !thin && base < CHECK.doorFloor && base + f.h > CHECK.doorTall };
}

const moved = (s: Solid, dx: number, dz: number): Solid => {
  const by = ([x0, z0, x1, z1]: Box): Box => [x0 + dx, z0 + dz, x1 + dx, z1 + dz];
  return { ...s, box: by(s.box), bodies: s.bodies.map((b) => ({ ...b, box: by(b.box), poly: b.poly.map(([x, z]): Vec2 => [x + dx, z + dz]) })) };
};

/** Whether one stands on, in or under the other as it should: a box on a shelf, a bin on a worktop. */
function carried(p: Solid, q: Solid): boolean {
  const on = (a: Solid, b: Solid) => {
    const [ya, yb] = [Math.min(...a.bodies.map((v) => v.y0)), Math.min(...b.bodies.map((v) => v.y0))];
    const [w, d] = [a.box[2] - a.box[0], a.box[3] - a.box[1]];
    const [bw, bd] = [b.box[2] - b.box[0], b.box[3] - b.box[1]];
    // set to a height of its own over a larger thing
    return ya > yb + 0.02 && a.f.mount_y != null && w * d < bw * bd && a.f.x > b.box[0] && a.f.x < b.box[2] && a.f.z > b.box[1] && a.f.z < b.box[3];
  };
  return on(p, q) || on(q, p);
}

/** What a chair can meet of a table: its top and what is built under it, not a leg or a rail. */
const met = (s: Solid) => {
  const top = Math.max(...s.bodies.map((b) => b.y1)) - 0.02;
  const slim = ({ poly: [a, b, c] }: Body) => Math.min(Math.hypot(b[0] - a[0], b[1] - a[1]), Math.hypot(c[0] - b[0], c[1] - b[1])) <= PLACE.thin;
  return s.bodies.filter((b) => b.y1 >= top ? !slim(b) || b.y0 > top - 0.2 : !slim(b));
};

/** It hangs on a wall and is worth a look there: nothing small, nothing made to share its place. */
const onWall = ({ f, hung, sunk }: Solid) => hung && sunk < Infinity && !isLamp(f.type) && !ON_WALLS.test(nameOf(f.type)) && Math.max(f.w, f.h) > PLACE.small;

/** Two things on the same wall, one before the other: a picture behind a television (their depth says nothing: both are flat). */
function covers(p: Solid, q: Solid, inside: number): boolean {
  if (!onWall(p) || !onWall(q) || Math.abs(((p.f.rotation - q.f.rotation + 540) % 360) - 180) > 3) return false;
  const a = (p.f.rotation * Math.PI) / 180;
  const [c, s] = [Math.cos(a), Math.sin(a)];
  // (of the bodies: they are what is moved on the way to a free place)
  const back = (o: Solid) => Math.min(...o.bodies.flatMap((b) => b.poly.map(([x, z]) => z * c - x * s)));
  if (Math.abs(back(p) - back(q)) > PLACE.sameWall) return false;
  const span = (...b: Body[]) => {
    const at = b.flatMap(({ poly }) => poly.map(([x, z]) => x * c + z * s));
    return [Math.min(...at), Math.max(...at)];
  };
  // as a whole first: two frames may touch
  const least = inside + 0.02;
  const [p0, p1, q0, q1] = [...span(...p.bodies), ...span(...q.bodies)];
  const [low, top] = [p, q].reduce(([l, t], { bodies }) => [Math.max(l, Math.min(...bodies.map((b) => b.y0))), Math.min(t, Math.max(...bodies.map((b) => b.y1)))], [-Infinity, Infinity]);
  if (Math.min(p1, q1) - Math.max(p0, q0) <= least || top - low <= least) return false;
  return p.bodies.some((v) => {
    const [v0, v1] = span(v);
    return q.bodies.some((w) => {
      const [w0, w1] = span(w);
      // (a frame's edge is narrow)
      const by = (l: number, m: number) => Math.min(inside, l / 2, m / 2);
      return Math.min(v1, w1) - Math.max(v0, w0) > by(v1 - v0, w1 - w0) && Math.min(v.y1, w.y1) - Math.max(v.y0, w.y0) > by(v.y1 - v.y0, w.y1 - w.y0);
    });
  });
}

/**
 * A chest or a cupboard over what hangs flat on the wall behind it. Where it stands only a radiator is said; a free place
 * (`strict`) is not before a picture or a mirror either.
 */
function hides(p: Solid, q: Solid, strict: boolean): boolean {
  if (p.hung) return !q.hung && hides(q, p, false);
  if (!q.hung || !p.firm || !p.stands || Math.min(q.f.w, q.f.d) > PLACE.thin || !onWall(q) || !(strict || (/radiator|heater/.test(nameOf(q.f.type)) && BACKED.test(nameOf(p.f.type)))) || together(p.f, q.f)) return false;
  return p.bodies.some((v) => q.bodies.some((w) => level(v, w) && !apart(v.box, w.box, 0.02) && depth(v.poly, w.poly) > 0.02));
}

/** They are at the same height; two thin tops too, when they lie in each other. */
const level = (v: Body, w: Body) => Math.min(v.y1, w.y1) - Math.max(v.y0, w.y0) > Math.min(PLACE.flat, (v.y1 - v.y0) / 2, (w.y1 - w.y0) / 2);

/** `inside`: so deep (m) one may reach into the other. */
function clash(p: Solid, q: Solid, inside: number): boolean {
  if (p.hung && q.hung && !together(p.f, q.f) && covers(p, q, inside)) return true;
  if (!p.firm || !q.firm || apart(p.box, q.box, inside) || together(p.f, q.f) || carried(p, q)) return false;
  const a = isChair(q.f.type) && isTable(p.f.type) ? met(p) : p.bodies;
  const b = isChair(p.f.type) && isTable(q.f.type) ? met(q) : q.bodies;
  return a.some((v) => !apart(v.box, q.box, inside) && b.some((w) => level(v, w) && !apart(v.box, w.box, inside) && depth(v.poly, w.poly) > inside));
}

// ------------------------------------------------------------------ a floor

/** A floor with everything the rules look at, gathered once (for a drag: without the things that move). */
export class Places {
  readonly floor: Floor;
  private readonly settings: Building["settings"];
  private readonly solids: Solid[];
  private readonly walls: { id: string; poly: Vec2[]; box: Box }[] = [];
  private readonly doors: Door[] = [];
  private readonly rooms: Room[];
  private readonly holes: { poly: Vec2[]; box: Box }[];
  /** The windows and doors with the wall round them: what hangs there hangs on the glass. */
  private readonly panes: { id: string; poly: Vec2[]; box: Box; y0: number; y1: number }[] = [];

  /** `holes`: where the floor is open (geometry/stair-holes.ts), each outline convex. */
  constructor(settings: Building["settings"], floor: Floor, without: readonly string[] = [], holes: readonly Vec2[][] = []) {
    this.floor = floor;
    this.settings = settings;
    this.holes = holes.filter((p) => p.length >= 3).map((poly) => ({ poly, box: boxOf(poly) }));
    this.rooms = floor.rooms.filter((r) => r.points.length >= 3);
    this.solids = floor.furniture.filter((f) => !without.includes(f.id)).flatMap((f) => solidOf(floor, f) ?? []).filter((s) => !s.loose);
    for (const o of floor.openings) {
      const host = openingHost(o, floor.rooms, floor.walls ?? []);
      const [a, b] = host ? [host.room.points[host.edge], host.room.points[(host.edge + 1) % host.room.points.length]] : [];
      const l = a && b ? Math.hypot(b[0] - a[0], b[1] - a[1]) : 0;
      if (!a || !b || l < 0.01) continue;
      const u: Vec2 = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
      const thick = Math.max(settings.wall_exterior, settings.wall_interior) + 0.05;
      const at = (s: number, d: number): Vec2 => [a[0] + u[0] * s - u[1] * d, a[1] + u[1] * s + u[0] * d];
      const [s0, s1] = [o.offset - o.width / 2, o.offset + o.width / 2];
      const poly = [at(s0, thick), at(s1, thick), at(s1, -thick), at(s0, -thick)];
      this.panes.push({ id: o.id, poly, box: boxOf(poly), y0: o.sill, y1: o.sill + o.height });
    }
    const map = new FloorMap({ settings } as Building, floor);
    map.solids.forEach(({ a, u, len, left, right, gaps }, i) => {
      // what is left of a wall between its doors
      const cuts = [...gaps].sort((p, q) => p[0] - q[0]);
      let from = 0;
      for (const [g0, g1] of [...cuts, [len, len]]) {
        if (g0 - from > 0.02) {
          const at = (s: number, d: number): Vec2 => [a[0] + u[0] * s - u[1] * d, a[1] + u[1] * s + u[0] * d];
          const poly = [at(from, left), at(g0, left), at(g0, -right), at(from, -right)];
          this.walls.push({ id: `${i}`, poly, box: boxOf(poly) });
        }
        from = Math.max(from, g1);
      }
    });
    for (const { centre: c, p, id, w } of map.doors) {
      const o = floor.openings.find((x) => x.id === id);
      if (o?.type !== "door" || (w > CHECK.wideOpening && o.style === "passage")) continue;
      const l = Math.hypot(p[0][0] - c[0], p[0][1] - c[1]) || 1;
      const n: Vec2 = [(p[0][0] - c[0]) / l, (p[0][1] - c[1]) / l];
      const u: Vec2 = [-n[1], n[0]];
      const room = p.map((q) => this.roomAt(q)?.id ?? null);
      this.doors.push({
        id,
        sides: [1, -1].map((k, i) => {
          const at = (s: number, d: number): Vec2 => [c[0] + u[0] * s + n[0] * k * d, c[1] + u[1] * s + n[1] * k * d];
          return { zone: [at(-w / 2, 0), at(w / 2, 0), at(w / 2, CHECK.doorClear), at(-w / 2, CHECK.doorClear)], room: room[i], other: room[1 - i], u, width: w };
        }),
      });
    }
  }

  roomAt(p: Vec2): Room | undefined {
    return this.rooms.find((r) => pointInPolygon(p, r.points));
  }

  /** What is wrong with the item where it stands, the worst first; `floor`: the plan it is in now (its height may depend on it). */
  troubles(f: Furniture, floor: Floor = this.floor): Trouble[] {
    const s = solidOf(floor, f);
    return s ? this.of(s) : [];
  }

  /** `own`: what goes along with it. */
  private of(s: Solid, first = false, inside: number = PLACE.inside, own?: ReadonlySet<string>): Trouble[] {
    const out: Trouble[] = [];
    if (s.low)
      for (const d of this.doors)
        for (const side of d.sides) {
          if (!side.room || apart(s.box, boxOf(side.zone))) continue;
          let [lo, hi] = [Infinity, -Infinity];
          for (const b of s.bodies)
            for (const [x, z] of b.y0 < 2 ? clipConvex(b.poly, side.zone) : []) {
              const t = x * side.u[0] + z * side.u[1];
              [lo, hi] = [Math.min(lo, t), Math.max(hi, t)];
            }
          if (hi - lo <= CHECK.doorShare * side.width || out.some((t) => t.id === d.id)) continue;
          out.push({ kind: "door", id: d.id, to: side.other });
          if (first) return out;
        }
    if (s.stands && this.holes.some((o) => !apart(s.box, o.box, PLACE.inside) && s.bodies.some((b) => b.y0 < CHECK.doorFloor && depth(b.poly, o.poly) > PLACE.inside))) {
      out.push({ kind: "hole", id: "" });
      if (first) return out;
    }
    for (const o of this.solids) {
      if (o.f.id === s.f.id || own?.has(o.f.id) || !(clash(s, o, inside) || hides(s, o, first))) continue;
      out.push({ kind: "item", id: o.f.id });
      if (first) return out;
    }
    if (s.sunk < Infinity) {
      const w = this.walls.find((w) => !apart(s.box, w.box, s.sunk) && s.bodies.some((b) => !apart(b.box, w.box, s.sunk) && depth(b.poly, w.poly) > s.sunk));
      if (w) out.push({ kind: "wall", id: w.id });
      if (first && w) return out;
    }
    const pane = s.hung && s.sunk < Infinity ? this.panes.find((o) => !apart(s.box, o.box) && s.bodies.some((b) => over(b, o))) : undefined;
    if (pane) out.push({ kind: "opening", id: pane.id });
    return out;
  }

  /** The way from the item to the nearest wall or piece of furniture beside it; null: nothing is near, or it stands in something. */
  gap(f: Furniture, floor: Floor = this.floor): Gap | null {
    const s = solidOf(floor, f);
    if (!s || s.loose) return null;
    let best: Gap | null = null;
    let least: number = PLACE.near;
    const far = (b: Box) => Math.max(b[0] - s.box[2], s.box[0] - b[2], b[1] - s.box[3], s.box[1] - b[3]) >= least;
    const look = (poly: Vec2[], box: Box) => {
      if (far(box)) return;
      for (const b of s.bodies) {
        const g = depth(b.poly, poly) > 0 ? { m: 0, a: b.poly[0], b: b.poly[0] } : between(b.poly, poly);
        if (g.m < least) [least, best] = [g.m, g];
      }
    };
    for (const o of this.solids) if (o.f.id !== f.id && !far(o.box)) for (const b of o.bodies) look(b.poly, b.box);
    for (const w of this.walls) look(w.poly, w.box);
    return least > 0.02 ? best : null;
  }

  /**
   * The nearest place where nothing is wrong, turned as it is, in the same room (outside: outside): how far to move it, or
   * a whole block. It looks along the first one's own sides, and keeps a piece that has its back to a wall at that wall
   * when it can. What belongs at a wall (a picture, a chest) goes to a wall of the room first, turned with its back to it.
   * What stands on them goes along. `inside`: so deep it may reach into other furniture there.
   */
  nearest(items: readonly Furniture[], floor: Floor = this.floor, inside: number = PLACE.inside): Way | null {
    const [f] = items;
    // a floor lamp may touch a seat where it stands, but it is not sent into one (#917)
    const solids = items.flatMap((m) => solidOf(floor, m) ?? []).map((s) => (s.f.h > 0 && !s.loose && !s.hung && isLamp(s.f.type) ? { ...s, firm: true } : s));
    if (!solids.length) return null;
    const own = new Set(ridersOf(this.floor, items.map((m) => m.id)));
    const homes = solids.map((s) => this.roomAt([s.f.x, s.f.z]));
    const a = (f.rotation * Math.PI) / 180;
    const [c, si] = [Math.cos(a), Math.sin(a)];
    const along = items.length === 1 && (solids[0].hung || BACKED.test(nameOf(f.type))) ? this.alongWalls(f, floor, inside, own) : null;
    if (along) return along;
    const wall = snapToWall(floor, f, this.settings.wall_interior, PLACE.inWall);
    // flush with its wall to begin with
    const [ox, oz] = wall && wall.rotation === ((f.rotation % 360) + 360) % 360 ? [wall.x - f.x, wall.z - f.z] : [0, 0];
    for (const [i, j] of around(Math.round(PLACE.reach / PLACE.step), wall ? 1.5 / PLACE.step : 0)) {
      const [u, v] = [i * PLACE.step, j * PLACE.step];
      const [dx, dz] = [Math.round((ox + u * c - v * si) * 1000) / 1000, Math.round((oz + u * si + v * c) * 1000) / 1000];
      if (solids.every((s, k) => this.roomAt([s.f.x + dx, s.f.z + dz]) === homes[k] && !this.of(moved(s, dx, dz), true, inside, own).length)) return [dx, dz];
    }
    return null;
  }

  /** The nearest free place with its back flush to a wall of its room; null: there is none, or it stands outside. */
  private alongWalls(f: Furniture, floor: Floor, inside: number, own: ReadonlySet<string>): Way | null {
    // (a lamp of the garden: on the outside of its wall)
    const { wall_interior: int, wall_exterior: ext } = this.settings;
    const inRoom = this.roomAt([f.x, f.z])?.id;
    const all = sidesOf(floor, int, inRoom ? undefined : ext);
    const hung = hangsOnWall(f);
    const near = hung ? nearestSide(all, [f.x, f.z]) : null;
    const home = inRoom ?? (near && near.m < 1 ? near.side.roomId : null);
    if (!home) return null;
    const turnOf = (r: number) => Math.round((((r - f.rotation + 540) % 360) - 180) * 10) / 10;
    const spots = all.filter((s) => s.roomId === home && s.len >= Math.min(f.w, 0.3)).flatMap((side) => {
      const s = solidOf(floor, { ...f, ...pose(poseOn(side, f, 0)) });
      const own = (f.x - side.a[0]) * side.u[0] + (f.z - side.a[1]) * side.u[1];
      const n = Math.ceil(side.len / PLACE.step);
      return !s ? [] : [...Array(2 * n + 1).keys()].map((i) => own + (i - n) * PLACE.step).filter((at) => at >= f.w / 2 - 0.02 && at <= side.len - f.w / 2 + 0.02).map((at) => {
        const p = poseOn(side, f, at);
        const turn = turnOf(p.rotation);
        // (last of all with its back to a door or a window that goes down to the floor)
        const hides = !hung && this.panes.some((o) => {
          const ends = o.poly.map(([x, z]) => [(x - side.a[0]) * side.u[0] + (z - side.a[1]) * side.u[1], (x - side.a[0]) * side.n[0] + (z - side.a[1]) * side.n[1]]);
          return o.y0 < 0.3 && ends.every(([, off]) => Math.abs(off) < 0.5) && Math.min(...ends.map((q) => q[0])) < at + f.w / 2 - 0.05 && Math.max(...ends.map((q) => q[0])) > at - f.w / 2 + 0.05;
        });
        return { s, p, turn, hides, far: Math.hypot(p.x - f.x, p.z - f.z) + (Math.abs(turn) > 1 ? PLACE.otherWall : 0) };
      });
    }).filter((q) => q.far <= PLACE.reach).sort((p, q) => +p.hides - +q.hides || p.far - q.far);
    for (const { s, p, turn } of spots) {
      if (this.of(moved(s, p.x - s.f.x, p.z - s.f.z), true, inside, own).length) continue;
      const by = [p.x - f.x, p.z - f.z].map((v) => Math.round(v * 1000) / 1000);
      return turn ? [by[0], by[1], turn] : [by[0], by[1]];
    }
    return null;
  }

  /** A device far outside every room, garden and terrace. */
  lost(p: { x: number; z: number }): boolean {
    const at: Vec2 = [p.x, p.z];
    if (!this.rooms.length || this.roomAt(at)) return false;
    return ![...this.rooms, ...this.floor.outdoor.filter((o) => o.points.length >= 3)].some((r) => pointInPolygon(at, r.points) || between([at], r.points).m < PLACE.lost);
  }

  /** The room nearest to a point. */
  nearestRoom(p: { x: number; z: number }): Room | undefined {
    const m = (r: Room) => between([[p.x, p.z]], r.points).m;
    return this.rooms.reduce<Room | undefined>((b, r) => (!b || m(r) < m(b) ? r : b), undefined);
  }

  /** A point well inside a room: its middle, or in an L the point inside that is nearest to it. */
  middle(room: Room): Vec2 {
    const c = centroid(room.points);
    const [x0, z0, x1, z1] = boxOf(room.points);
    let best = c;
    let least = pointInPolygon(c, room.points) ? 0 : Infinity;
    for (let x = x0 + 0.25; least > 0 && x < x1; x += 0.25)
      for (let z = z0 + 0.25; z < z1; z += 0.25) {
        const m = Math.hypot(x - c[0], z - c[1]);
        if (m < least && pointInPolygon([x, z], room.points) && between([[x, z]], room.points).m > 0.2) [least, best] = [m, [x, z]];
      }
    return best;
  }
}

const pose = ({ x, z, rotation }: { x: number; z: number; rotation: number }) => ({ x, z, rotation });

/** So much of it hangs in front of an opening that it is not on the wall any more. */
function over(b: Body, o: { poly: Vec2[]; y0: number; y1: number }): boolean {
  const high = Math.min(b.y1, o.y1) - Math.max(b.y0, o.y0);
  return high > Math.min(0.1, (b.y1 - b.y0) / 2) && Math.abs(polygonArea(clipConvex(b.poly, o.poly))) > 0.2 * Math.abs(polygonArea(b.poly));
}

let ring: { key: string; list: [number, number][] } | null = null;
/** The steps round a point, the nearest first; `back`: a step off the wall counts as so many more. */
function around(n: number, back: number): readonly [number, number][] {
  const key = `${n}|${back}`;
  if (ring?.key === key) return ring.list;
  const list: [number, number, number][] = [];
  for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) if (Math.hypot(i, j) <= n) list.push([i, j, Math.hypot(i, j) + (j ? back : 0)]);
  ring = { key, list: list.sort((p, q) => p[2] - q[2]).map(([i, j]) => [i, j]) };
  return ring.list;
}

// ------------------------------------------------------------------ the list

export type Warning =
  | { key: string; at: Vec2; kind: "item"; id: string; trouble: Trouble }
  | { key: string; at: Vec2; kind: "device"; id: string }
  | { key: string; at: Vec2; kind: "rooms"; id: string; other: string };

/**
 * Everything on a floor worth a look, one for each thing (its worst trouble; the next one comes when that is put aside).
 * `pairs`: the walls' own words about rooms that overlap ("overlap:<room>:<room>"); `aside`: the keys put aside.
 */
export function warningsOf(places: Places, pairs: readonly string[] = [], aside: ReadonlySet<string> = new Set()): Warning[] {
  const { floor } = places;
  const out: Warning[] = [];
  // rooms first: they are the cause of much below them. As the plan check has it, and where the walls gave up (#1195)
  const said = pairs.map((w) => w.split(":")).filter(([what]) => what === "overlap");
  const crossed = new Set<Room>();
  floor.rooms.forEach((a, i) => {
    for (const b of floor.rooms.slice(i + 1)) {
      const area = a.points.length > 2 && b.points.length > 2 ? sharedArea(a.points, b.points) : 0;
      const least = Math.min(...[a, b].map((r) => Math.abs(polygonArea(r.points))));
      if (!(area > CHECK.overlapArea && area > CHECK.overlapShare * least) && !said.some(([, p, q]) => (p === a.id && q === b.id) || (p === b.id && q === a.id))) continue;
      crossed.add(a).add(b);
      const key = `rooms:${[a.id, b.id].sort().join(":")}`;
      if (aside.has(key)) continue;
      // in the part they share, when that is a plain shape
      const both = clipConvex(a.points, b.points);
      out.push({ key, at: centroid(both.length > 2 && Math.abs(polygonArea(both)) > 0.01 ? both : a.points), kind: "rooms", id: a.id, other: b.id });
    }
  });
  for (const f of floor.furniture)
    for (const t of places.troubles(f)) {
      // the walls of rooms that overlap run through both: that says nothing about the furniture
      if (t.kind === "wall" && [...crossed].some((r) => pointInPolygon([f.x, f.z], r.points))) continue;
      // two things in each other are one warning, about the smaller one: that is the one to move
      if (t.kind === "item") {
        const o = floor.furniture.find((x) => x.id === t.id)!;
        const size = f.w * f.d - o.w * o.d;
        if (size > 0 || (size === 0 && f.id > o.id)) continue;
      }
      const key = `${t.kind}:${f.id}:${t.kind === "wall" ? "" : t.id}`;
      if (aside.has(key)) continue;
      out.push({ key, at: [f.x, f.z], kind: "item", id: f.id, trouble: t });
      break;
    }
  for (const p of floor.placements) if (!aside.has(`device:${p.entity_id}`) && places.lost(p)) out.push({ key: `device:${p.entity_id}`, at: [p.x, p.z], kind: "device", id: p.entity_id });
  return out;
}
