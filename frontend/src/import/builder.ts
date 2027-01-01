// The common end of every importer: floors with rooms, walls, doors, windows and furniture as another program
// describes them (plan units in metres, x to the right, z down the plan) become a clean Home 3D plan – rooms
// tidied and joined, every door and window placed on a room edge, furniture mapped to Home 3D's types.

import { markBetter, type Better } from "./better-away.ts";
import type { Building, Floor, FreeWall, Furniture, FurnitureType, Opening, OpeningStyle, OutdoorType, Room, RoofSection, RoofShape, SillBoard, Vec2 } from "../model.ts";
import { canLift, signedArea, DEFAULT_ROOF, emptyBuilding, FURNITURE_SIZE, FURNITURE_TYPES, newFloor, normalizeBuilding, pointInPolygon, polygonArea } from "../model.ts";
import { atticHeight, atticSection, eaveOf, overRooms, topRooms } from "../attic.ts";
import { KNEE_MAX } from "./draft.ts";
import { singleRoofSection } from "../roof-sections.ts";
import { roofFaces } from "../solar.ts";
import { placeRoofWindow } from "../roof-window-place.ts";
import { closeGaps, suggestedThickness } from "../geometry/gaps.ts";
import { bridgeGaps, cleanPolygon, faces, minMax, squareUp, type Seg } from "./geom.ts";
import { furnitureType, isDecor } from "./furniture-map.ts";

/** A Home Assistant entity or area a draft suggests for a room, a door, a window or an item (#697). */
export interface RawLink {
  /** Says which entry of the file it belongs to, so a tick stays when the plan is built again. */
  key: string;
  field: "entity" | "contact" | "lock" | "cover" | "area";
  value: string;
}

export interface RawRoom {
  name: string;
  points: Vec2[];
  floor_material?: string;
  floor_color?: string;
  wall_color?: string;
  links?: RawLink[];
}

export interface RawWall {
  a: Vec2;
  b: Vec2;
  thickness?: number | null;
  height?: number | null;
}

export interface RawOpening {
  /** null: told by its size (low and tall = door, else window). */
  kind: "door" | "window" | "garage" | null;
  /** Its middle in the plan. */
  at: Vec2;
  width: number;
  height: number;
  /** Bottom edge above the floor. */
  sill: number;
  /** Windows: board and sill as the plan says (default automatic, #655). */
  sill_board?: SillBoard;
  /** The kind was said, so a wide door stays a door. */
  exact?: boolean;
  leaves?: 1 | 2;
  /** A terrace door (a window down to the floor) or a passage without a leaf. */
  look?: "patio" | "passage";
  /** How it moves and looks, in the plan format's own words: read and checked before. */
  action?: string;
  leaf_count?: number;
  shape?: "arch" | "round";
  shape_low?: number;
  style?: OpeningStyle;
  /** The end of the opening where its hinge is (a point near it, in the plan). */
  hinge?: Vec2;
  /** The room the leaf swings into, by its name; OUTSIDE for the side away from the rooms. */
  opensInto?: string;
  links?: RawLink[];
}

/** `opensInto` for the side where no room is. */
export const OUTSIDE = "\u0000outside";

/** A window in the slope of the roof: its middle seen from above, its width along the eave and its height up the slope. */
export interface RawRoofWindow {
  at: Vec2;
  width: number;
  height: number;
  links?: RawLink[];
}

export interface RawFurniture {
  name: string;
  /** Known already (an exact category); else told by the name. */
  type?: FurnitureType | null;
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  /** Degrees, clockwise in the plan; 0 = its front facing down the plan (+z). */
  rotation: number;
  /** Bottom above the floor (a wall cabinet, a lamp). */
  y?: number;
  /** A library type to take when it exists, else words that describe the item (#694). */
  item?: string;
  find?: string;
  /** Its main colour. */
  color?: string;
  links?: RawLink[];
}

export interface RawOutdoor {
  type: OutdoorType;
  points: Vec2[];
  height?: number;
  name?: string;
}

export interface RawRoof {
  type?: "none" | "flat" | "gable" | "hip";
  pitch?: number;
  ridge?: "long" | "short";
  overhang?: number;
  /** Where the slope starts, above the ground. */
  eave?: number;
  material?: string;
  color?: string;
  /** Parts of a roof over the rooms between two corners (on the room outlines; the walls' thickness is added). */
  sections?: { shape: RoofShape; from: Vec2; to: Vec2; ridge?: "x" | "z"; eave?: number; pitch?: number }[];
}

export interface RawFloor {
  name: string;
  elevation: number;
  height?: number | null;
  /** The floor lies inside the roof: the height of its low side walls (an attic). */
  knee_wall?: number;
  /** The file only said that the floor lies under the roof. */
  knee_guessed?: boolean;
  roof_windows?: RawRoofWindow[];
  rooms: RawRoom[];
  walls: RawWall[];
  openings: RawOpening[];
  furniture: RawFurniture[];
  /** Texts in the plan (a CAD drawing's room names): a room without a name takes the one inside it. */
  labels?: { at: Vec2; text: string }[];
  outdoor?: RawOutdoor[];
}

export interface RawPlan {
  source: string;
  floors: RawFloor[];
  /** Rooms were drawn at the inner faces of their walls (Sweet Home 3D, scans, CAD): neighbours get joined. */
  roomsAtInnerFaces?: boolean;
  /** Walls are drawn as their two faces (CAD, a model's section), not as centre lines. */
  wallFaces?: boolean;
  /** Gaps in the wall lines are doors (CAD, a model's section). */
  doorsFromGaps?: boolean;
  /** The plan may lie at any angle (a scan, a model, a robot map): turn it so its walls run along x and z. */
  align?: boolean;
  warnings?: Warning[];
  facade_color?: string;
  roof?: RawRoof;
  /** What the writer of the file could not read, with its place. */
  unsure?: { text: string; floor: string | null; at: Vec2 | null }[];
}

/** The library's answer to an item's `item` or `find`. */
export interface Found {
  type: string;
  /** Round seen from above: one size for width and depth. */
  round?: boolean;
  size: readonly [number, number, number];
  mirror?: boolean;
}

export interface BuildOptions {
  /** Join rooms whose facing edges lie a wall's thickness apart (default: when rooms are at inner faces). */
  join?: boolean;
  /** Without rooms: find them as the areas the walls enclose. */
  roomsFromWalls?: boolean;
  /** Edges a few degrees off made exactly straight. */
  square?: boolean;
  furniture?: boolean;
  /** Mirror left–right (some programs save the plan mirrored). */
  mirror?: boolean;
  /** Turn the whole plan by 90° steps. */
  turn?: 0 | 90 | 180 | 270;
  /** Turn the plan so most walls run along x and z (default: for scans, models and robot maps). */
  align?: boolean;
  /** Looks an item up in the library (find-item.ts); null when nothing fits. */
  find?: (m: RawFurniture) => Found | null;
  /** A better item in a pack that is not installed (better-away.ts). */
  better?: (m: RawFurniture) => Better | null;
}

export interface Warning {
  code: string;
  floor?: string;
  n?: number;
  name?: string;
}

/** A link a draft suggests, with what it would go to in the plan built (links.ts). */
export interface PlanLink extends RawLink {
  floor: number;
  target: "room" | "opening" | "roof_window" | "furniture";
  id: string;
  /** What it goes to, in words of the file: a room's or an item's name; "" for a door or window. */
  name: string;
  /** The type of the opening or item, for the entity domains that fit. */
  type: string;
}

export interface BuildResult {
  building: Building;
  warnings: Warning[];
  links: PlanLink[];
  /** The main colour an item should get, by its id: set once its recipe is known (apply.ts paintItems). */
  colours: Map<string, string>;
  /** Where a point of the raw plan lies in the plan built, and which of its floors (by place in the file) became which. */
  place: (p: Vec2) => Vec2;
  floorOf: number[];
  /** The floor built inside the roof (its place in the building), and its height as an ordinary storey: a home that keeps its own roof takes that. */
  attic: { floor: number; height: number } | null;
  stats: { floors: number; rooms: number; doors: number; windows: number; walls: number; furniture: number };
}

const r3 = (v: number) => Math.round(v * 1000) / 1000;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

function median(values: number[]): number | null {
  const v = values.filter((x) => Number.isFinite(x)).sort((a, b) => a - b);
  return v.length ? v[Math.floor(v.length / 2)] : null;
}

/** Distance of a point to a segment, and how far along it (metres from a) its foot lies. */
function toSegment(p: Vec2, a: Vec2, b: Vec2): { d: number; s: number; len: number } {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (len < 1e-9) return { d: Math.hypot(p[0] - a[0], p[1] - a[1]), s: 0, len };
  const s = ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / len;
  const t = clamp(s, 0, len);
  const fx = a[0] + ((b[0] - a[0]) * t) / len;
  const fz = a[1] + ((b[1] - a[1]) * t) / len;
  return { d: Math.hypot(p[0] - fx, p[1] - fz), s, len };
}

const KNOWN = new Set<string>(FURNITURE_TYPES);

const centroidOf = (pts: readonly Vec2[]): Vec2 => [pts.reduce((s, p) => s + p[0], 0) / pts.length, pts.reduce((s, p) => s + p[1], 0) / pts.length];

export function buildPlan(raw: RawPlan, options: BuildOptions = {}): BuildResult {
  const warnings: Warning[] = [...(raw.warnings ?? [])];
  const opt = { join: raw.roomsAtInnerFaces ?? false, roomsFromWalls: true, square: true, furniture: true, mirror: false, turn: 0, ...options };
  let ids = 0;
  const id = (p: string) => `${p}_${(++ids).toString(36)}${Math.random().toString(36).slice(2, 6)}`;

  // a scan lies at any angle: the walls' main direction (lengths weighted, folded onto 90°) turned onto x
  let tilt = 0;
  if (opt.align ?? raw.align ?? false) {
    let sx = 0;
    let sz = 0;
    const edge = (a: Vec2, b: Vec2) => {
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const ang = Math.atan2(b[1] - a[1], b[0] - a[0]) * 4;
      sx += len * Math.cos(ang);
      sz += len * Math.sin(ang);
    };
    for (const f of raw.floors) {
      for (const r of f.rooms) r.points.forEach((p, i) => edge(p, r.points[(i + 1) % r.points.length]));
      for (const w of f.walls) edge(w.a, w.b);
    }
    if (Math.hypot(sx, sz) > 1e-6) tilt = -Math.atan2(sz, sx) / 4;
  }
  const ct = Math.cos(tilt);
  const st = Math.sin(tilt);
  // the whole plan turned or mirrored first, so everything below works in the final orientation
  const turn = (p: Vec2): Vec2 => {
    let [x, z] = [p[0] * ct - p[1] * st, p[0] * st + p[1] * ct];
    if (opt.mirror) x = -x;
    switch (opt.turn) {
      case 90:
        return [-z, x];
      case 180:
        return [-x, -z];
      case 270:
        return [z, -x];
      default:
        return [x, z];
    }
  };
  const turnAngle = (deg: number) => (opt.mirror ? -(deg + (tilt * 180) / Math.PI) : deg + (tilt * 180) / Math.PI) + opt.turn;
  const floorsIn = raw.floors.map((f) => ({
    ...f,
    rooms: f.rooms.map((r) => ({ ...r, points: r.points.map(turn) })),
    walls: f.walls.map((w) => ({ ...w, a: turn(w.a), b: turn(w.b) })),
    roof_windows: f.roof_windows?.map((w) => ({ ...w, at: turn(w.at) })),
    openings: f.openings.map((o) => ({ ...o, at: turn(o.at), ...(o.hinge ? { hinge: turn(o.hinge) } : {}) })),
    furniture: f.furniture.map((m) => {
      const [x, z] = turn([m.x, m.z]);
      return { ...m, x, z, rotation: turnAngle(m.rotation) };
    }),
    outdoor: f.outdoor?.map((a) => ({ ...a, points: a.points.map(turn) })),
  }));

  // the plan moved so it starts near the origin (other programs often keep large offsets)
  const all: Vec2[] = floorsIn.flatMap((f) => [...f.rooms.flatMap((r) => r.points), ...f.walls.flatMap((w) => [w.a, w.b])]);
  const minX = all.length ? minMax(all.map((p) => p[0]))[0] : 0;
  const minZ = all.length ? minMax(all.map((p) => p[1]))[0] : 0;
  const shift = (p: Vec2): Vec2 => [r3(p[0] - minX), r3(p[1] - minZ)];

  const thickAll = floorsIn.flatMap((f) => f.walls.map((w) => w.thickness ?? NaN)).filter((t) => t > 0.03 && t < 1);
  const thickSorted = [...thickAll].sort((a, b) => a - b);
  // the thicker walls are the outer ones, the thinner the inner ones
  let exterior = thickSorted.length ? thickSorted[Math.floor(thickSorted.length * 0.85)] : null;
  let interior = thickSorted.length ? thickSorted[Math.floor(thickSorted.length * 0.25)] : null;
  const gapsSeen: number[] = [];

  const sortedFloors = [...floorsIn].sort((a, b) => a.elevation - b.elevation);
  const floors: Floor[] = [];
  const links: PlanLink[] = [];
  const colours = new Map<string, string>();
  const plainHeight = new Map<number, number>();
  const link = (from: RawLink[] | undefined, floor: number, target: PlanLink["target"], o: { id: string; name: string; type: string }) => {
    for (const l of from ?? []) links.push({ ...l, floor, target, ...o });
  };
  const stats = { floors: 0, rooms: 0, doors: 0, windows: 0, walls: 0, furniture: 0 };
  sortedFloors.forEach((src, fi) => {
    const floor = newFloor(`floor_${fi + 1}`, src.name.trim() || (sortedFloors.length === 1 ? "Ground floor" : `Floor ${fi + 1}`), r3(sortedFloors.length === 1 ? 0 : src.elevation));
    const wallHeights = src.walls.map((w) => w.height ?? NaN).filter((h) => h > 1.5 && h < 8);
    floor.height = r3(clamp(src.height ?? median(wallHeights) ?? 2.5, 1.8, 8));
    // an attic without a height goes up to the ridge, which is known once the roof stands: nothing is cut off before that
    if (src.knee_wall !== undefined) plainHeight.set(fi, floor.height);
    if (src.knee_wall !== undefined && src.height == null) floor.height = 8;
    const walls = src.walls.map((w) => ({ ...w, a: shift(w.a), b: shift(w.b) })).filter((w) => Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]) > 0.02);

    // rooms: the drawn ones, else the areas the walls enclose
    const roomLinks = new Map<string, RawLink[]>();
    let rooms: Room[] = src.rooms
      .map((r) => ({ raw: r, points: cleanPolygon(r.points.map(shift)) }))
      .filter((r) => r.points.length >= 3)
      .map(({ raw: r, points }) => {
        const room: Room = { id: id("room"), name: r.name.trim(), area_id: null, points, floor_material: r.floor_material ?? "wood", ...(r.floor_color ? { floor_color: r.floor_color } : {}), ...(r.wall_color ? { wall_color: r.wall_color } : {}) };
        if (r.links) roomLinks.set(room.id, r.links);
        return room;
      });
    let fromWalls = false;
    if (!rooms.length && walls.length && opt.roomsFromWalls) {
      // wall ends a little longer, so walls that stop just short of each other (a scan) still meet; the stubs
      // that stick out are left over as loose ends and ignored
      const segs: Seg[] = walls.map((w) => {
        const len = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]);
        const e = Math.min(0.1, len * 0.2) / len;
        return { a: [w.a[0] - (w.b[0] - w.a[0]) * e, w.a[1] - (w.b[1] - w.a[1]) * e] as Vec2, b: [w.b[0] + (w.b[0] - w.a[0]) * e, w.b[1] + (w.b[1] - w.a[1]) * e] as Vec2 };
      });
      const bridges = bridgeGaps(walls.map((w) => ({ a: w.a, b: w.b })));
      // a gap in the wall lines is a door (drawn as an opening, not as a door symbol)
      if (raw.doorsFromGaps) for (const g of bridges) src.openings.push({ kind: "door", at: [(g.a[0] + g.b[0]) / 2 + minX, (g.a[1] + g.b[1]) / 2 + minZ], width: Math.hypot(g.b[0] - g.a[0], g.b[1] - g.a[1]), height: 2.01, sill: 0 });
      const found = faces([...segs, ...bridges], 0.02);
      // drawn as two faces per wall: the thin strips between them are the walls themselves, not rooms
      const isStrip = (pts: Vec2[], area: number) => {
        let per = 0;
        for (let i = 0; i < pts.length; i++) per += Math.hypot(pts[(i + 1) % pts.length][0] - pts[i][0], pts[(i + 1) % pts.length][1] - pts[i][1]);
        return (2 * area) / per < 0.35;
      };
      // an area that holds another one is no room: the outline of the whole house around the rooms (an outer
      // wall face that touches nothing inside)
      // (a wardrobe cut through inside a room is no reason: what it holds must make up much of its area)
      const box = (pts: Vec2[]) => {
        const [x0, x1] = minMax(pts.map((p) => p[0]));
        const [z0, z1] = minMax(pts.map((p) => p[1]));
        return { x0, z0, x1, z1 };
      };
      const boxes = new Map(found.map((f) => [f, box(f.points)]));
      const holds = (f: { points: Vec2[]; area: number }) => {
        const fb = boxes.get(f)!;
        let held = 0;
        for (const g of found) {
          if (g === f || g.area >= f.area * 0.98) continue;
          const gb = boxes.get(g)!;
          if (gb.x0 < fb.x0 - 0.05 || gb.x1 > fb.x1 + 0.05 || gb.z0 < fb.z0 - 0.05 || gb.z1 > fb.z1 + 0.05) continue;
          if (pointInPolygon(centroidOf(g.points), f.points) && g.points.every((p) => pointInPolygon(p, f.points) || f.points.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < 0.03))) held += g.area;
        }
        return held >= f.area * 0.4;
      };
      rooms = found
        .filter((f) => f.area >= 1.0 && !isStrip(f.points, f.area) && !holds(f))
        .map((f) => ({ id: id("room"), name: "", area_id: null, points: cleanPolygon(f.points), floor_material: "wood" }));
      fromWalls = true;
      if (!rooms.length) warnings.push({ code: "no_rooms_found", floor: floor.name });
    }
    rooms = rooms.filter((r) => {
      if (polygonArea(r.points) >= 0.3) return true;
      warnings.push({ code: "room_tiny", floor: floor.name, name: r.name });
      return false;
    });
    if (opt.square) rooms = rooms.map((r) => ({ ...r, points: cleanPolygon(squareUp(r.points)) }));
    // rooms at inner faces (or found between wall faces): neighbours a wall apart share one edge
    if (rooms.length > 1 && (opt.join || (fromWalls && raw.wallFaces))) {
      const maxGap = clamp((exterior ?? 0.4) + 0.08, 0.2, 0.7);
      const res = closeGaps(rooms, maxGap);
      rooms = res.rooms.map((r) => ({ ...r, points: cleanPolygon(r.points) }));
      gapsSeen.push(...res.gaps);
    }
    // unnamed rooms take a label lying inside them
    for (const l of src.labels ?? []) {
      const at = shift(l.at);
      const r = rooms.find((x) => !x.name && pointInPolygon(at, x.points));
      if (r) r.name = l.text;
    }
    rooms.forEach((r, i) => (r.name = r.name || `Room ${i + 1}`));
    floor.rooms = rooms;
    for (const r of rooms) link(roomLinks.get(r.id), fi, "room", { id: r.id, name: r.name, type: "room" });

    // walls not along any room edge stand on their own (a partition, a half-height wall)
    const edges = rooms.flatMap((r) => r.points.map((p, i) => ({ room: r, edge: i, a: p, b: r.points[(i + 1) % r.points.length] })));
    const covered = (w: RawWall) => {
      const t = (w.thickness ?? interior ?? 0.12) / 2 + 0.08;
      let hit = 0;
      for (let k = 0; k <= 8; k++) {
        const p: Vec2 = [w.a[0] + ((w.b[0] - w.a[0]) * k) / 8, w.a[1] + ((w.b[1] - w.a[1]) * k) / 8];
        if (edges.some((e) => toSegment(p, e.a, e.b).d <= t)) hit++;
      }
      return hit >= 6;
    };
    const free: FreeWall[] = [];
    if (!(fromWalls && raw.wallFaces))
      for (const w of walls) {
        if (rooms.length && covered(w)) continue;
        if (rooms.length || !fromWalls) {
          free.push({ id: id("wall"), a: w.a, b: w.b, thickness: w.thickness ? r3(clamp(w.thickness, 0.05, 0.6)) : null, height: w.height && w.height < floor.height - 0.05 ? r3(w.height) : null });
        }
      }
    floor.walls = free;
    stats.walls += free.length;

    // doors and windows: onto the nearest room edge (or a free wall), centred where they were
    const openings: Opening[] = [];
    let dropped = 0;
    for (const o of src.openings) {
      const at = shift(o.at);
      const reach = Math.max(0.35, (exterior ?? 0.3) * 0.75 + 0.1);
      let best: { room: Room; edge: number; s: number; len: number; d: number } | null = null;
      for (const e of edges) {
        const m = toSegment(at, e.a, e.b);
        if (m.d <= reach && m.s > -0.05 && m.s < m.len + 0.05 && (!best || m.d < best.d)) best = { room: e.room, edge: e.edge, s: m.s, len: m.len, d: m.d };
      }
      let wallId: string | null = null;
      if (!best) {
        for (const w of free) {
          const m = toSegment(at, w.a, w.b);
          if (m.d <= reach && (!best || m.d < best.d)) {
            best = { room: rooms[0], edge: 0, s: m.s, len: m.len, d: m.d };
            wallId = w.id;
          }
        }
        if (best && !rooms.length) best = null;
      }
      if (!best) {
        dropped++;
        continue;
      }
      const width = r3(clamp(Math.min(o.width, best.len - 0.04), 0.3, 12));
      const offset = r3(clamp(best.s, width / 2 + 0.01, Math.max(width / 2 + 0.01, best.len - width / 2 - 0.01)));
      const height = r3(clamp(o.height, 0.3, floor.height));
      const sill = r3(clamp(o.sill, 0, Math.max(0, floor.height - height)));
      let type: Opening["type"] = o.look === "patio" ? "window" : (o.kind ?? (sill < 0.15 && height > 1.7 ? "door" : "window"));
      if (type === "door" && width >= 2.2 && !o.exact) type = "garage";
      // the hinge as seen from the room: its end of the opening, and which way the room's outline runs (as the editor draws it)
      const seg = o.hinge && !wallId ? edges.find((e) => e.room === best!.room && e.edge === best!.edge) : undefined;
      const hinge: Opening["hinge"] = seg && o.hinge ? (toSegment(shift(o.hinge), seg.a, seg.b).s < offset) === signedArea(best.room.points) >= 0 ? "left" : "right" : "left";
      // into its own room, or to the other side; an opening in a free wall keeps the usual way
      const into = o.opensInto && !wallId ? o.opensInto : null;
      const swing: Opening["swing"] = into === null || into.toLowerCase() === best.room.name.trim().toLowerCase() ? "in" : "out";
      // the same opening twice (both rooms of a wall listed it): keep one – a window above another one
      // (a transom light, a split front) is no duplicate
      const bottom = type === "window" || o.look === "passage" ? sill : 0;
      if (openings.some((x) => x.room_id === best!.room.id && x.edge === best!.edge && (x.wall ?? null) === wallId && Math.abs(x.offset - offset) < 0.2 && x.sill < bottom + height - 0.05 && bottom < x.sill + x.height - 0.05)) continue;
      openings.push({
        id: id("opening"),
        room_id: best.room.id,
        edge: best.edge,
        offset,
        wall: wallId,
        width,
        type,
        sill: bottom,
        height,
        hinge,
        leaves: o.look === "passage" ? 1 : (o.leaves ?? (o.action || o.shape === "round" ? 1 : type === "window" && width > 1.4 ? 2 : type === "door" && width > 1.25 ? 2 : 1)),
        swing,
        ...(o.look === "passage" && type === "door" ? { style: "passage" as const } : o.style && type === "door" ? { style: o.style } : {}),
        ...(o.action ? { action: o.action } : {}),
        ...(o.leaf_count ? { leaf_count: o.leaf_count } : {}),
        ...(o.shape ? { shape: o.shape } : {}),
        ...(o.shape && o.shape_low !== undefined ? { shape_low: r3(clamp(o.shape_low, 0, height)) } : {}),
        cover: null,
        contact: null,
        contact2: null,
        tilt: null,
        ...(type === "window" && o.sill_board && o.sill_board !== "auto" ? { sill_board: o.sill_board } : {}),
      });
      link(o.links, fi, "opening", { id: openings[openings.length - 1].id, name: "", type });
      if (type === "window") stats.windows++;
      else stats.doors++;
    }
    if (dropped) warnings.push({ code: "openings_dropped", floor: floor.name, n: dropped });
    floor.openings = openings;

    // furniture
    const furniture: Furniture[] = [];
    let unknown = 0;
    let skipped = 0;
    if (opt.furniture)
      for (let m of src.furniture) {
        const [x, z] = shift([m.x, m.z]);
        const y = m.y ?? 0;
        // a library item by its id or its description first, then the built-in kind, then the name
        const hit = m.item || m.find ? (opt.find?.(m) ?? null) : null;
        let type: string | null = hit?.type ?? (m.type && KNOWN.has(m.type) ? m.type : null) ?? furnitureType(m.name || (m.find ?? ""), m.h, y);
        let name: string | null = null;
        // decoration and small things (frames, vases, curtains, sockets, fence posts …) are left out
        if (!type && (isDecor(m.name || (m.find ?? "")) || Math.max(m.w, m.d) < 0.35 || m.h < 0.12)) {
          skipped++;
          continue;
        }
        if (!type) {
          type = "sideboard";
          name = (m.name || (m.find ?? "")).trim().slice(0, 60) || null;
          unknown++;
        }
        const def = hit?.size ?? FURNITURE_SIZE[type as FurnitureType];
        const ok = (v: number, d: number) => (Number.isFinite(v) && v > 0.02 && v < 20 ? v : d);
        // a round thing is never stretched to an oval: the mean of the two sizes written, or the one written for both
        if (hit?.round) {
          const [a, b] = [ok(m.w, NaN), ok(m.d, NaN)];
          const side = Number.isFinite(a) && Number.isFinite(b) ? (a + b) / 2 : Number.isFinite(a) ? a : b;
          if (Number.isFinite(side)) m = { ...m, w: side, d: side };
        }
        const f: Furniture = {
          id: id("furn"),
          type,
          x,
          z,
          rotation: r3(((m.rotation % 360) + 360) % 360),
          w: r3(ok(m.w, def[0])),
          d: r3(ok(m.d, def[1])),
          h: r3(ok(m.h, def[2])),
          variant: null,
          entity: null,
          power: null,
          ...(name ? { name } : {}),
          ...(hit?.mirror ? { mirror: true } : {}),
        };
        if (m.item || m.find) markBetter(f, opt.better?.(m));
        if (m.color) colours.set(f.id, m.color);
        link(m.links, fi, "furniture", { id: f.id, name: m.name || m.find || "", type });
        if (y > 0.05 && canLift(f)) f.mount_y = r3(clamp(y, 0, floor.height));
        furniture.push(f);
      }
    if (unknown) warnings.push({ code: "furniture_unknown", floor: floor.name, n: unknown });
    if (skipped) warnings.push({ code: "furniture_decor", floor: floor.name, n: skipped });
    floor.furniture = furniture;
    floor.outdoor = (src.outdoor ?? []).map((a) => ({ id: id("outdoor"), type: a.type, points: a.points.map(shift), ...(a.height ? { height: r3(clamp(a.height, 0.1, 8)) } : {}), ...(a.name ? { name: a.name } : {}) }));
    stats.furniture += furniture.length;
    stats.rooms += rooms.length;
    floors.push(floor);
  });
  stats.floors = floors.length;

  const b = emptyBuilding();
  b.floors = floors;
  const fromGaps = suggestedThickness(gapsSeen);
  interior = fromGaps ?? interior;
  if (exterior !== null && interior !== null && exterior < interior) [exterior, interior] = [interior, exterior];
  if (exterior) b.settings.wall_exterior = r3(clamp(exterior, 0.1, 0.6));
  if (interior) b.settings.wall_interior = r3(clamp(interior, 0.06, 0.4));
  if (raw.facade_color) b.settings.facade_color = raw.facade_color;
  // the attic: the highest floor with rooms, when the file says how high its low side walls are
  const top = topRooms(b);
  const ti = top ? floors.indexOf(top) : -1;
  const knee = top && sortedFloors[ti].knee_wall !== undefined ? { floor: top, wall: clamp(sortedFloors[ti].knee_wall!, 0, KNEE_MAX) } : null;
  const built = raw.roof ? roofOf(raw.roof, b, (p) => shift(turn(p)), opt.turn === 90 || opt.turn === 270, id, knee, plainHeight.get(ti)) : null;
  if (built) b.settings.roof = built.roof;
  const inside = knee && built?.attic.length ? built.attic : null;
  for (const [fi, height] of plainHeight) {
    const { name, height: given, knee_guessed } = sortedFloors[fi];
    if (inside && fi === ti) {
      if (given == null) fitHeight(floors[fi], atticHeight(floors[fi], inside));
      if (knee_guessed) warnings.push({ code: "attic_guessed", floor: floors[fi].name });
      continue;
    }
    if (given == null) fitHeight(floors[fi], height);
    if (fi === ti) warnings.push({ code: "attic_no_roof", floor: floors[fi].name });
    // only the highest floor can lie inside the roof
    else if (!knee_guessed) {
      const odd = warnings.find((w) => w.code === "values_odd" && w.floor === name);
      if (odd) odd.n = (odd.n ?? 0) + 1;
      else warnings.push({ code: "values_odd", floor: name, n: 1 });
    }
  }
  const slopes = floorsIn.some((f) => f.roof_windows) ? roofFaces(b) : [];
  let lost = 0;
  let moved = 0;
  sortedFloors.forEach((f, fi) => {
    for (const w of f.roof_windows ?? []) {
      const hit = placeRoofWindow(b, shift(w.at), { w: r3(clamp(w.width, 0.3, 6)), h: r3(clamp(w.height, 0.3, 6)) }, id("rwin"), slopes);
      if (!hit) {
        lost++;
        continue;
      }
      if (hit.moved > WINDOW_MOVED) moved++;
      (b.settings.roof.windows ??= []).push(hit.window);
      stats.windows++;
      link(w.links, fi, "roof_window", { id: hit.window.id, name: "", type: "window" });
    }
  });
  if (moved) warnings.push({ code: "roof_windows_moved", n: moved });
  if (lost) warnings.push({ code: "roof_windows_dropped", n: lost });
  if (!stats.rooms) warnings.push({ code: "no_rooms" });
  return { building: normalizeBuilding(b), warnings, stats, links, colours, place: (p) => shift(turn(p)), floorOf: floorsIn.map((f) => sortedFloors.indexOf(f)), attic: inside ? { floor: ti, height: plainHeight.get(ti)! } : null };
}

/** A roof window placed this far from where the file has it is told (m). */
const WINDOW_MOVED = 0.3;

/** Sets a floor's height, with its doors, windows and hanging items kept under its ceiling. */
export function fitHeight(floor: Floor, height: number): void {
  floor.height = height;
  for (const o of floor.openings) {
    o.height = Math.min(o.height, height);
    o.sill = r3(Math.min(o.sill, Math.max(0, height - o.height)));
  }
  for (const m of floor.furniture) if (m.mount_y) m.mount_y = Math.min(m.mount_y, height);
}

/**
 * The roof a draft describes, on the plan built: the whole-house roof, or its sections. A hip roof is one section over the top
 * floor. Over an attic (`knee`: how high its low side walls are) the roof starts at those; `attic` holds the sections that do.
 */
function roofOf(raw: RawRoof, b: Building, place: (p: Vec2) => Vec2, quarter: boolean, id: (prefix: string) => string, knee: { floor: Floor; wall: number } | null, plain: number | undefined): { roof: Building["settings"]["roof"]; attic: RoofSection[] } {
  const dress = { ...(raw.material ? { material: raw.material } : {}), ...(raw.color ? { color: raw.color } : {}) };
  const roof: Building["settings"]["roof"] = { ...DEFAULT_ROOF, pitch: raw.pitch ?? DEFAULT_ROOF.pitch, overhang: clamp(raw.overhang ?? DEFAULT_ROOF.overhang, 0, 2), ...(raw.ridge ? { ridge: raw.ridge } : {}), ...dress };
  // an attic that gets its height from the roof counts as an ordinary storey here
  const top = Math.max(0, ...b.floors.filter((f) => f.rooms.length).map((f) => f.elevation + (f === knee?.floor ? (plain ?? f.height) : f.height)));
  const ext = b.settings.wall_exterior;
  const attic: RoofSection[] = [];
  if (raw.sections?.length) {
    const sections = raw.sections.flatMap((s): RoofSection[] => {
      const [p, q] = [place(s.from), place(s.to)];
      const [x0, x1] = minMax([p[0], q[0]]);
      const [z0, z1] = minMax([p[1], q[1]]);
      if (x1 - x0 < 0.3 || z1 - z0 < 0.3) return [];
      const pitch = s.shape === "flat" || s.shape === "parapet" ? 0 : (s.pitch ?? roof.pitch);
      const along = s.ridge ? (quarter ? (s.ridge === "x" ? "z" : "x") : s.ridge) : x1 - x0 >= z1 - z0 ? "x" : "z";
      const box = { x0: r3(x0 - ext), z0: r3(z0 - ext), x1: r3(x1 + ext), z1: r3(z1 + ext) };
      const eave = r3(clamp(s.eave ?? top, 0, 40));
      const made: RoofSection = { id: id("roof"), ...box, shape: s.shape, axis: along, eave_a: eave, eave_b: eave, pitch_a: pitch, pitch_b: pitch, base: eave, overhang: null };
      if (!knee || s.shape === "flat" || s.shape === "parapet" || !overRooms(knee.floor, made)) return [made];
      // over the attic: its own eave, else the low side walls
      const low = s.eave === undefined ? eaveOf(b, knee.floor, knee.wall, pitch) : eave;
      const over = { ...made, eave_a: low, eave_b: low, base: r3(knee.floor.elevation) };
      attic.push(over);
      return [over];
    });
    if (sections.length) return { roof: { ...roof, type: "custom", sections }, attic };
  }
  const shape = raw.type === "gable" || raw.type === "hip" ? raw.type : null;
  const floor = knee?.floor ?? (raw.eave !== undefined ? topRooms(b) : null);
  if (shape && floor && (knee || raw.eave! < top - 0.05)) {
    const over = atticSection(b, floor, id("roof"), { shape, pitch: roof.pitch, ridge: raw.ridge, knee: knee?.wall ?? 0, eave: raw.eave === undefined ? undefined : clamp(raw.eave, 0, 40) });
    return { roof: { ...roof, type: "custom", sections: [over] }, attic: [over] };
  }
  if (raw.type === "hip") {
    const whole = singleRoofSection({ ...b, settings: { ...b.settings, roof: { ...roof, type: "gable" } } }, id("roof"));
    return { roof: whole ? { ...roof, type: "custom", sections: [{ ...whole, shape: "hip", eave_a: whole.base, eave_b: whole.base }] } : roof, attic };
  }
  return { roof: { ...roof, type: raw.type ?? "none" }, attic };
}
