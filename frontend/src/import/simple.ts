// The simple import format (docs/plan-format.md): what a person, a script or an AI writes easily – floors with rooms
// as outlines, walls, doors and windows by their middle, furniture by kind and size. The importer turns it into a
// proper plan. And the check for complete Home 3D plans that were written by hand or by an AI: broken parts are
// repaired or left out, with a warning for each.

import type { Building, FurnitureType, OpeningType, OutdoorType, RoofShape, SillBoard, Vec2 } from "../model.ts";
import { FLOOR_MATERIALS, FURNITURE_SIZE, FURNITURE_TYPES, OPENING_ACTIONS, OUTDOOR_TYPES, ROOF_SHAPES, SILL_BOARDS, knownPlanVersion, normalizeBuilding, PLAN_VERSION, uid } from "../model.ts";
import { parseHex } from "../colour-roles.ts";
import { ROOF_MATERIALS } from "../surface-materials.ts";
import { OUTSIDE, type RawFloor, type RawLink, type RawOpening, type RawOutdoor, type RawPlan, type RawRoof, type RawRoofWindow, type RawRoom, type Warning } from "./builder.ts";
import { DOOR, DOOR_KINDS, DRAFT_LIMITS, OUTSIDE_WORDS, PATIO, entityId, floorElevation, floorName, floorUnder, FLOOR_HEIGHT, HATCH_HEIGHT, inRoof, isObject, kneeWall, LOOKS, LOW_SILL, num as n, objects, openingType, outline, point as pt, readUnsure, ROOF_WINDOW, roofLights, SIMPLE_FORMAT, text, unitOf, WINDOW, type Json } from "./draft.ts";
import { cleanPolygon } from "./geom.ts";
import { furnitureType } from "./furniture-map.ts";

export { SIMPLE_FORMAT };

const KNOWN = new Set<string>(FURNITURE_TYPES);

export function isSimple(data: unknown): boolean {
  if (!isObject(data)) return false;
  return data.format === SIMPLE_FORMAT || (!data.version && objects(data.floors, DRAFT_LIMITS.floors).some((f) => objects(f.rooms, DRAFT_LIMITS.rooms).some((r) => Array.isArray(r.points))));
}

/** Reads the values a plan takes from a closed list or as a colour; what it does not know, and what has no place, is left out and counted. */
class Values {
  odd = 0;
  private miss(v: unknown): undefined {
    if (v !== undefined && v !== null && v !== "") this.odd++;
    return undefined;
  }
  of<T extends string>(list: readonly T[], v: unknown): T | undefined {
    const s = text(v, DRAFT_LIMITS.name).toLowerCase();
    return (list as readonly string[]).includes(s) ? (s as T) : this.miss(v);
  }
  colour(v: unknown): string | undefined {
    return (typeof v === "string" && v.length <= 9 ? parseHex(v) : null) ?? this.miss(v);
  }
  /** A number of a range; one outside it is left out. */
  within(v: unknown, from: number, to: number): number | undefined {
    const x = n(v, NaN);
    return x >= from && x <= to ? x : this.miss(v);
  }
  leaves(v: unknown): 1 | 2 | undefined {
    return n(v, 0) === 1 ? 1 : n(v, 0) === 2 ? 2 : this.miss(v);
  }
}

/** The entities (or the area) an entry suggests; nothing is linked before the person ticks it (links.ts). */
function linksOf(o: Json, key: string, fields: readonly RawLink["field"][]): RawLink[] | undefined {
  const links = fields.flatMap((field): RawLink[] => {
    const value = field === "area" ? text(o.area, DRAFT_LIMITS.name) : (entityId(o[field]) ?? text(o[field], DRAFT_LIMITS.id));
    return value ? [{ key: `${key}:${field}`, field, value }] : [];
  });
  return links.length ? links : undefined;
}

/**
 * How an opening moves and what outline and look it has (2.13.0 and 2.14.1), in the plan format's words. A word that does
 * not belong to its kind is left out and counted: the opening is then the plain one.
 */
function kindOf(o: Json, type: OpeningType, passage: boolean, values: Values, unit: number): Pick<RawOpening, "action" | "leaf_count" | "shape" | "shape_low" | "style"> {
  const shape = values.of(type === "window" ? (["arch", "round"] as const) : type === "door" ? (["arch"] as const) : [], o.shape);
  // an outline of its own has plain leaves
  const action = values.of<string>(passage || shape ? [] : OPENING_ACTIONS[type], o.action);
  const count = values.within(o.leaf_count, 2, 8);
  const low = values.within(o.shape_low, 0, MAX_ARCH / unit);
  return {
    action,
    leaf_count: action === "slide" || action === "fold" ? count && Math.round(count) : undefined,
    shape,
    shape_low: shape === "arch" && low !== undefined ? low * unit : undefined,
    style: type === "door" && !passage ? values.of(LOOKS, o.style) : undefined,
  };
}
/** The highest straight sides of an arch (m). */
const MAX_ARCH = 12;

/** Leaves out the keys without a value, so an entry without the newer keys is exactly what it was before them. */
const given = <T extends object>(o: T): T => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as T;

export function readSimple(data: unknown): RawPlan {
  const d: Json = isObject(data) ? data : {};
  const unit = unitOf(d.units);
  const u = (p: Vec2 | null): Vec2 | null => p && [p[0] * unit, p[1] * unit];
  const shape = (v: unknown): Vec2[] => outline(v).map((p) => u(p)!);
  const warnings: Warning[] = [];
  // a window in the slope: its place from above and its size; what belongs to a window in a wall means nothing there
  const roofWindow = (o: Json, key: string): RawRoofWindow | null => {
    const at = u(pt(o.at));
    return at && given({ at, width: n(o.width, ROOF_WINDOW.width / unit) * unit, height: n(o.height, ROOF_WINDOW.height / unit) * unit, links: linksOf(o, key, ["contact", "cover"]) });
  };
  const floors: RawFloor[] = objects(d.floors, DRAFT_LIMITS.floors).map((f, i) => {
    const name = floorName(f, i);
    const values = new Values();
    let skipped = 0;
    const rooms = objects(f.rooms, DRAFT_LIMITS.rooms).flatMap((r, k): RawRoom[] => {
      const points = shape(r.points);
      if (points.length < 3) {
        skipped++;
        return [];
      }
      return [given({ name: text(r.name, DRAFT_LIMITS.name), points, floor_material: values.of(FLOOR_MATERIALS, r.floor_material), floor_color: values.colour(r.floor_color), wall_color: values.colour(r.wall_color), links: linksOf(r, `${i}:room:${k}`, ["area"]) })];
    });
    if (skipped) warnings.push({ code: "rooms_skipped", floor: name, n: skipped });
    const names = new Set(rooms.map((r) => r.name.trim().toLowerCase()));
    const opening = (kind: "door" | "window", o: Json, k: number): RawOpening[] => {
      const at = u(pt(o.at));
      if (!at) {
        values.odd++;
        return [];
      }
      // a door that moves as only a garage door does is one
      const said = kind === "door" ? (values.of(DOOR_KINDS, o.kind) ?? ((OPENING_ACTIONS.garage as readonly unknown[]).includes(o.action) ? "garage" : undefined)) : undefined;
      const size = said === "patio" ? PATIO : kind === "door" ? DOOR : WINDOW;
      const how = kindOf(o, openingType(kind, said), said === "opening", values, unit);
      const width = n(o.width, size.width / unit) * unit;
      const high = how.shape === "round" ? width : said === "opening" && n(o.sill, 0) * unit >= LOW_SILL ? HATCH_HEIGHT : size.height;
      const base = { at, width, height: n(o.height, high / unit) * unit, ...how };
      // the room the leaf swings into: one of this floor's rooms, or the outside
      const into = text(o.opens_into, DRAFT_LIMITS.name);
      const room = into && names.has(into.toLowerCase()) ? into : into && OUTSIDE_WORDS.test(into) ? OUTSIDE : undefined;
      if (into && !room) values.odd++;
      const hinge = o.hinge !== undefined ? u(pt(o.hinge)) : null;
      if (o.hinge !== undefined && !hinge) values.odd++;
      const more = { hinge: hinge ?? undefined, opensInto: room, leaves: values.leaves(o.leaves) ?? (said === "patio" && !how.action ? PATIO.leaves : undefined), links: linksOf(o, `${i}:${kind}:${k}`, kind === "door" ? ["contact", "lock", "cover"] : ["contact", "cover"]) };
      if (kind === "window") return [given({ kind, ...base, sill: n(o.sill, size.sill / unit) * unit, sill_board: (SILL_BOARDS as readonly string[]).includes(String(o.sill_board)) ? (o.sill_board as SillBoard) : undefined, ...more })];
      if (said === "patio") return [given({ kind: "window", look: "patio", exact: true, ...base, sill: 0, ...more })];
      if (said === "opening") return [given({ kind: "door", look: "passage", exact: true, ...base, sill: n(o.sill, 0) * unit, ...more, leaves: undefined })];
      return [given({ kind: said ?? kind, exact: said || how.action || how.style ? true : undefined, ...base, sill: 0, ...more })];
    };
    const windows = objects(f.windows, DRAFT_LIMITS.openings).map((o, k) => ({ o, k }));
    const roofWindows = windows.filter(({ o }) => inRoof(o)).flatMap(({ o, k }) => {
      const w = roofWindow(o, `${i}:window:${k}`);
      if (!w) values.odd++;
      return w ? [w] : [];
    });
    const attic = kneeWall(f, unit);
    if (attic.odd) values.odd++;
    const floor: RawFloor = given({
      name,
      elevation: floorElevation(f, i, unit),
      height: f.height !== undefined ? n(f.height, FLOOR_HEIGHT / unit) * unit : null,
      knee_wall: attic.knee ?? undefined,
      knee_guessed: attic.guessed,
      rooms,
      walls: objects(f.walls, DRAFT_LIMITS.walls).flatMap((w) => {
        const a = u(pt(w.from));
        const b = u(pt(w.to));
        return a && b ? [{ a, b, thickness: w.thickness !== undefined ? n(w.thickness, 0.12 / unit) * unit : null, height: w.height !== undefined ? n(w.height, FLOOR_HEIGHT / unit) * unit : null }] : [];
      }),
      openings: [...objects(f.doors, DRAFT_LIMITS.openings).flatMap((o, k) => opening("door", o, k)), ...windows.filter(({ o }) => !inRoof(o)).flatMap(({ o, k }) => opening("window", o, k))],
      roof_windows: roofWindows.length ? roofWindows : undefined,
      furniture: objects(f.furniture, DRAFT_LIMITS.furniture).flatMap((m, k) => {
        const at = u(pt(m.at));
        if (!at) {
          values.odd++;
          return [];
        }
        const kind = text(m.type, DRAFT_LIMITS.name);
        const type = KNOWN.has(kind) ? (kind as FurnitureType) : null;
        const item = text(m.item, DRAFT_LIMITS.id) || undefined;
        const find = text(m.find, DRAFT_LIMITS.find) || undefined;
        // a library item brings its own size: only a size that was written counts (NaN: none)
        const def = item || find ? [NaN, NaN, NaN] : type ? FURNITURE_SIZE[type] : [0.6, 0.6, 0.8];
        return [
          given({
            name: text(m.name, 200) || kind,
            type,
            x: at[0],
            z: at[1],
            w: n(m.width, def[0] / unit) * unit,
            d: n(m.depth, def[1] / unit) * unit,
            h: n(m.height, def[2] / unit) * unit,
            rotation: n(m.rotation, 0),
            y: n(m.elevation, 0) * unit,
            item,
            find,
            color: values.colour(m.color),
            links: linksOf(m, `${i}:item:${k}`, ["entity"]),
          }),
        ];
      }),
      outdoor: f.outdoor === undefined ? undefined : readOutdoor(f.outdoor, values, shape, unit),
    });
    if (values.odd) warnings.push({ code: "values_odd", floor: name, n: values.odd });
    return floor;
  });
  if (!floors.length) throw new Error("nothing_found");
  const values = new Values();
  // listed at the roof: each goes to the floor under it
  roofLights(d.roof).forEach((o, k) => {
    const w = roofWindow(o, `roof:window:${k}`);
    const f = w && floorUnder(floors, w.at, (x) => x.rooms.map((r) => r.points));
    if (w && f) (f.roof_windows ??= []).push(w);
    else values.odd++;
  });
  const plan: RawPlan = given({
    source: "Home 3D",
    floors,
    roomsAtInnerFaces: d.rooms_at === "inner",
    warnings,
    facade_color: values.colour(d.facade_color),
    roof: isObject(d.roof) ? readRoof(d.roof, values, u, unit) : undefined,
    unsure: d.unsure === undefined ? undefined : readUnsure(d.unsure).map((x) => ({ ...x, at: u(x.at) })),
  });
  if (values.odd) warnings.push({ code: "values_odd_house", n: values.odd });
  return plan;
}

/** Lawns, terraces, paths and the like; one of an unknown type, or with too few corners, is left out. */
function readOutdoor(v: unknown, values: Values, shape: (v: unknown) => Vec2[], unit: number): RawOutdoor[] {
  return objects(v, DRAFT_LIMITS.outdoor).flatMap((a): RawOutdoor[] => {
    const type: OutdoorType | undefined = values.of(OUTDOOR_TYPES, a.type);
    const points = shape(a.points);
    if (!type) return [];
    if (points.length < 3) {
      values.odd++;
      return [];
    }
    return [given({ type, points, height: a.height !== undefined && n(a.height, 0) > 0 ? n(a.height, 0) * unit : undefined, name: text(a.name, DRAFT_LIMITS.name) || undefined })];
  });
}

const HOUSE_ROOFS = ["none", "flat", "gable", "hip"] as const;

/** The roof: one word for a simple house, or its sections. */
function readRoof(r: Json, values: Values, u: (p: Vec2 | null) => Vec2 | null, unit: number): RawRoof {
  const length = (v: unknown) => (v !== undefined && Number.isFinite(n(v, NaN)) ? n(v, 0) * unit : undefined);
  const degrees = (v: unknown) => (v !== undefined && Number.isFinite(n(v, NaN)) ? Math.min(80, Math.max(0, n(v, 0))) : undefined);
  const sections = objects(r.sections, DRAFT_LIMITS.roofSections).flatMap((s) => {
    const shape: RoofShape | undefined = values.of(ROOF_SHAPES, s.shape);
    const [from, to] = [u(pt(s.from)), u(pt(s.to))];
    if (!shape) return [];
    if (!from || !to) {
      values.odd++;
      return [];
    }
    return [given({ shape, from, to, ridge: values.of(["x", "z"], s.ridge), eave: length(s.eave), pitch: degrees(s.pitch) })];
  });
  return given({
    type: values.of(HOUSE_ROOFS, r.type),
    pitch: degrees(r.pitch),
    ridge: values.of(["long", "short"], r.ridge),
    overhang: length(r.overhang),
    eave: length(r.eave),
    material: values.of(ROOF_MATERIALS, r.material),
    color: values.colour(r.color),
    sections: sections.length ? sections : undefined,
  });
}

/**
 * A complete Home 3D plan as a person or an AI wrote it, checked and repaired: rooms with fewer than three usable
 * points go, outlines are tidied, doors and windows on edges that do not exist go, positions are kept on their
 * edge, unknown furniture becomes the nearest known kind, ids are made unique.
 */
export function repairPlan(input: Building): { building: Building; warnings: Warning[] } {
  const warnings: Warning[] = [];
  const b = structuredClone(input);
  const ids = new Set<string>();
  const fresh = (id: unknown, prefix: string) => {
    let s = typeof id === "string" && id && id.length <= 64 ? id : uid(prefix);
    while (ids.has(s)) s = uid(prefix);
    ids.add(s);
    return s;
  };
  b.floors = (Array.isArray(b.floors) ? b.floors : []).map((f, i) => {
    const floor = { ...f };
    floor.id = fresh(f.id, "floor");
    floor.name = String(f.name ?? `Floor ${i + 1}`);
    floor.elevation = n(f.elevation, 0);
    floor.height = Math.min(8, Math.max(1.8, n(f.height, 2.5)));
    floor.cut_height = n(f.cut_height, 1.15);
    let dropped = 0;
    const roomIds = new Map<string, string>();
    floor.rooms = (Array.isArray(f.rooms) ? f.rooms : []).flatMap((r) => {
      const pts = cleanPolygon((Array.isArray(r.points) ? r.points : []).map((p) => pt(p)).filter((p): p is Vec2 => !!p && Number.isFinite(p[0]) && Number.isFinite(p[1])));
      if (pts.length < 3) {
        dropped++;
        return [];
      }
      const id = fresh(r.id, "room");
      roomIds.set(r.id, id);
      // the edges may have changed with tidying: per-edge lists only fit when the count stayed
      const same = pts.length === r.points?.length;
      return [{ ...r, id, name: String(r.name ?? ""), area_id: r.area_id ?? null, points: pts, floor_material: r.floor_material ?? "wood", ...(same ? {} : { wall_heights: undefined, wall_thickness: undefined, wall_splits: undefined }) }];
    });
    if (dropped) warnings.push({ code: "rooms_skipped", floor: floor.name, n: dropped });
    let bad = 0;
    floor.openings = (Array.isArray(f.openings) ? f.openings : []).flatMap((o) => {
      const room = floor.rooms.find((r) => r.id === roomIds.get(o.room_id));
      const edge = Math.round(n(o.edge, -1));
      if (!room || edge < 0 || edge >= room.points.length) {
        bad++;
        return [];
      }
      const a = room.points[edge];
      const c = room.points[(edge + 1) % room.points.length];
      const len = Math.hypot(c[0] - a[0], c[1] - a[1]);
      const width = Math.min(Math.max(0.3, n(o.width, 0.9)), Math.max(0.3, len - 0.02));
      const type = o.type === "window" || o.type === "garage" ? o.type : "door";
      const height = Math.min(floor.height, Math.max(0.3, n(o.height, type === "window" ? 1.3 : 2.01)));
      return [{ ...o, id: fresh(o.id, "opening"), room_id: room.id, edge, type, width, height, sill: type === "window" ? Math.max(0, Math.min(floor.height - height, n(o.sill, 0.9))) : type === "door" && o.style === "passage" ? Math.max(0, Math.min(floor.height - height, n(o.sill, 0))) : 0, offset: Math.min(Math.max(width / 2, n(o.offset, len / 2)), Math.max(width / 2, len - width / 2)) }];
    });
    if (bad) warnings.push({ code: "openings_dropped", floor: floor.name, n: bad });
    let unknown = 0;
    floor.furniture = (Array.isArray(f.furniture) ? f.furniture : []).flatMap((m) => {
      if (!Number.isFinite(n(m.x, NaN)) || !Number.isFinite(n(m.z, NaN))) return [];
      let type = String(m.type ?? "");
      if (!KNOWN.has(type) && !type.startsWith("pack:")) {
        type = furnitureType(`${type} ${m.name ?? ""}`) ?? "sideboard";
        unknown++;
      }
      const def = FURNITURE_SIZE[type as FurnitureType] ?? [0.6, 0.6, 0.8];
      return [{ ...m, id: fresh(m.id, "furn"), type, x: n(m.x, 0), z: n(m.z, 0), rotation: ((n(m.rotation, 0) % 360) + 360) % 360, w: n(m.w, def[0]), d: n(m.d, def[1]), h: n(m.h, def[2]), variant: m.variant ?? null }];
    });
    if (unknown) warnings.push({ code: "furniture_mapped", floor: floor.name, n: unknown });
    floor.placements = Array.isArray(f.placements) ? f.placements : [];
    floor.outdoor = Array.isArray(f.outdoor) ? f.outdoor.filter((a) => Array.isArray(a.points) && a.points.length >= 3) : [];
    floor.walls = Array.isArray(f.walls) ? f.walls.filter((w) => pt(w.a) && pt(w.b)).map((w) => ({ ...w, id: fresh(w.id, "wall") })) : [];
    floor.background = null;
    floor.ha_floor = f.ha_floor ?? null;
    return floor;
  });
  // the version it came with (#165): the backend migrates an older one; one without is made in the current format
  b.version = knownPlanVersion(input.version) ? input.version : PLAN_VERSION;
  if (!b.floors.length) throw new Error("not_plan");
  return { building: normalizeBuilding(b), warnings };
}
