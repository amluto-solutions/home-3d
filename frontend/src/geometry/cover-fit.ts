// What hangs at a window: a blind, a curtain, a shutter, an awning takes the place and the size of the opening it is put
// at, and goes with it when that is moved or made wider. An item says it with `opening` (the opening's id); a person who
// wants a size of their own has `opening_fit` false. Also where a thing for a wall hangs outside the house. Pure.

import { openingStyle, pointInPolygon, type Building, type Floor, type Furniture, type Opening, type Vec2 } from "../model.ts";
import { itemSlots, slotDomains } from "../live-parts.ts";
import { furnitureSize, packInfo, packItem } from "../packs.ts";
import { hangsOnWall } from "./stands-on.ts";
import { nearestSide, onFace, poseOn, sidesOf, type Side, type WallPose } from "./wall-spot.ts";
import { openingHost, pointOnRoomEdge } from "./walls.ts";

/** `out`: on the outer face; null: on the side it is put. */
export interface Cover {
  kind: "film" | "insect" | "door" | "blind" | "shutter" | "box" | "awning" | "curtain" | "half" | "valance";
  out: boolean | null;
}

const NONE = /roof_window|(^|_)bay_|arched|round_top|dogs|pole_bare|chain_motor|robot|pull_cord|winder|sun_sensor|clamp|canopy_net|curtain_track$|pergola|divider|shower|_lights|meteor|greenhouse|blind_corner|switch|cabinet|cupboard|remote|lamp|bench/;

/** The last of a type's name says what it is (docs/packs.md); null: nothing for a window. */
export function coverOf(type: string): Cover | null {
  const id = type.split(":").pop()!;
  if (NONE.test(id) || (id === type && id !== "awning")) return null;
  const is = (re: RegExp) => re.test(id);
  if (is(/(^|_)awning/)) return { kind: "awning", out: true };
  if (is(/(^|_)film$/)) return { kind: "film", out: false };
  if (is(/^(insect|pollen)_screen/)) return { kind: "insect", out: null };
  if (is(/^insect_door|fly_curtain|door_(\w+_)?curtain$/)) return { kind: "door", out: null };
  if (is(/roller_shutter|^external_|_grille(_|$)/)) return { kind: is(/^security/) ? "shutter" : "box", out: true };
  if (is(/(^|_)shutters?(_|$)/)) return { kind: is(/_cafe$/) ? "half" : "shutter", out: !is(/plantation|solid_panels|doors_patio|sliding_track|cafe|inside|interior/) };
  if (is(/cafe_curtain|net_curtain_half/)) return { kind: "half", out: false };
  if (is(/valance$/)) return { kind: "valance", out: false };
  if (is(/(^|_)blinds?(_|$)|^vertical_|panel_screens$|_roll_motor$/)) return { kind: "blind", out: false };
  return is(/(^|_)(curtains?|drapes|voile)(_|$)/) ? { kind: "curtain", out: false } : null;
}

export type Walls = Pick<Building["settings"], "wall_interior" | "wall_exterior">;
/** What a fitted item takes from its opening. */
export type Fit = Pick<Furniture, "x" | "z" | "rotation" | "w" | "h" | "mount_y" | "opening">;

const mm = (v: number) => Math.round(v * 1000) / 1000;
const along = (s: Side, [x, z]: Vec2) => (x - s.a[0]) * s.u[0] + (z - s.a[1]) * s.u[1];
const off = (s: Side, [x, z]: Vec2) => (x - s.a[0]) * s.n[0] + (z - s.a[1]) * s.n[1];

/** Whether a covering belongs at an opening: at glass; a fly curtain at any door. A sloped window is left to the hand. */
function suits(o: Opening, { kind }: Cover, outer: boolean): boolean {
  if (o.shape || o.type === "garage") return false;
  if (kind === "door") return o.type === "door" || o.sill < 0.1;
  if (o.type === "window") return true;
  const style = openingStyle(o, outer);
  return kind === "awning" ? outer : style === "passage" ? kind === "curtain" : /glass|slid|sidelight/.test(style);
}

/** The faces of the wall at an opening, with the opening's middle on each. */
function facesAt(floor: Floor, walls: Walls, o: Opening): { side: Side; s: number }[] {
  const host = openingHost(o, floor.rooms, floor.walls ?? []);
  if (!host) return [];
  const at = pointOnRoomEdge(host.room, host.edge, o.offset);
  if (o.wall) {
    const [a, b] = host.room.points;
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const u: Vec2 = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
    const face = (floor.walls!.find((w) => w.id === o.wall)!.thickness ?? walls.wall_interior) / 2;
    return [1, -1].map((k) => ({ side: { roomId: o.room_id, edge: k, a, u, n: [-u[1] * k, u[0] * k], len, face }, s: o.offset }));
  }
  const sides = sidesOf(floor, walls.wall_interior, walls.wall_exterior);
  const own = sides.find((s) => s.roomId === o.room_id && s.edge === o.edge);
  // its room's face, the outer one, and in a wall between two rooms the other room's
  return sides.flatMap((side) => {
    const s = along(side, at);
    const same = side === own || (own && (side.out ? side.roomId === own.roomId && side.edge === own.edge : own.face > 0 && side.n[0] * own.n[0] + side.n[1] * own.n[1] < -0.99 && Math.abs(off(side, at)) < 0.03 && s > 0 && s < side.len));
    return same ? [{ side, s }] : [];
  });
}

/** The pane stands this far (m) from the middle of the wall, into the room (viewer/openings.ts). */
const GLASS = 0.068;

/** Where item `f` hangs at an opening, and how large; null: it is not for it. `like`: the face it had before. */
function fitOn(floor: Floor, walls: Walls, f: Furniture, o: Opening, like?: Side): { fit: Fit; side: Side; s: number } | null {
  const cover = coverOf(f.type);
  if (!cover) return null;
  const all = facesAt(floor, walls, o);
  if (!suits(o, cover, all.some((q) => q.side.out))) return null;
  const { kind } = cover;
  const from = (q: Side) => (like ? (!!q.out === !!like.out && q.roomId === like.roomId ? 0 : 9) + 1 - q.n[0] * like.n[0] - q.n[1] * like.n[1] : Math.abs(off(q, [f.x, f.z]) - q.face - f.d / 2));
  const { side, s } = all.filter((q) => cover.out === null || cover.out === !!q.side.out).sort((a, b) => from(a.side) - from(b.side))[0] ?? {};
  if (!side || s === undefined) return null;
  const id = f.type;
  const top = o.sill + o.height;
  // made for the floor, or the opening goes down to it
  const long = o.sill < 0.3 || (packInfo(f.type)?.wall_y ?? 0) < 0.3;
  const [wide, over, under] = {
    // the glass: without the frame and the sash
    film: [-0.23, -0.115, -0.115],
    insect: [0.05, 0.03, 0.02],
    door: [0.06, 0.05, 0],
    blind: [0.06, 0.04, 0],
    shutter: [0.12, 0.04, 0.02],
    box: [0.14, 0.2, 0.02],
    awning: [/drop_arm|dutch/.test(id) ? 0.3 : 0.6, /drop_arm|dutch/.test(id) ? 0.18 : 0.35, 0],
    curtain: [0.5, 0.15, 0],
    half: [0.06, 0, 0],
    valance: [0.5, 0.19, 0],
  }[kind];
  // (nothing inside goes below the opening: the window board is there; outside the sill)
  // shutters that stand open beside the window take as much again
  let w = /held_open|sliding_timber/.test(id) ? o.width * 2.1 : Math.max(0.2, o.width + wide);
  // folds that are pulled out too far look like none
  if (kind === "curtain" || kind === "valance") w = Math.min(w, 2 * furnitureSize(f.type)[0]);
  // no further than the corner of the room
  if (!side.out) w = Math.min(w, Math.max(o.width, 2 * Math.min(s, side.len - s)));
  const ceiling = (side.out ? 0 : floor.rooms.find((r) => r.id === side.roomId)?.ceiling_height) || floor.height;
  let high = Math.min(top + over, ceiling - 0.01);
  if (/ceiling/.test(id) && kind === "curtain") high = ceiling - 0.01;
  let low = Math.max(0, kind === "curtain" && long ? 0.015 : o.sill - (side.out ? under : Math.min(0, under)));
  if (kind === "half") high = o.sill + o.height * 0.52;
  if (kind === "awning" || kind === "valance") low = Math.max(0, high - f.h);
  const h = Math.min(10, Math.max(0.1, high - low));
  const { x, z, rotation } = poseOn(side, { w: 0, d: f.d }, s);
  // a panel that slides on a rail fills the left half of its item: that half goes over the opening
  const aside = /sliding_timber/.test(id) ? 0.24 * w : 0;
  const turn = (rotation * Math.PI) / 180;
  // how far its back is from the wall's face: a film lies on the glass, everything else hangs before the sash, which
  // stands out of a thin wall (the window pack's own items have that room in them), and a long curtain before the board
  const outer = all.find((q) => q.side.out);
  const deep = outer ? Math.abs(off(outer.side, side.a)) : 2 * side.face;
  const back = side.out ? 0 : kind === "film" ? GLASS - deep / 2 : (id.startsWith("pack:amluto.windows:") ? 0 : 0.04) + (o.sill > 0.05 && low < o.sill - 0.05 ? 0.035 : 0);
  return { side, s, fit: { x: mm(x + side.n[0] * back + Math.cos(turn) * aside), z: mm(z + side.n[1] * back + Math.sin(turn) * aside), rotation, w: mm(Math.min(10, w)), h: mm(h), mount_y: mm(low), opening: o.id } };
}

export const fitTo = (floor: Floor, walls: Walls, f: Furniture, o: Opening): Fit | null => fitOn(floor, walls, f, o)?.fit ?? null;

/** How far (m) from its place at a window a covering is taken by it. */
const NEAR = 0.45;

/**
 * The opening a covering at (x, z) belongs to, with its place and size there; null: none is near. Without `reach`'s
 * bound (Infinity) the nearest one of the floor, first one where nothing hangs yet. */
export function coverSpot(floor: Floor, walls: Walls, f: Furniture, x: number, z: number, reach = NEAR): Fit | null {
  const cover = coverOf(f.type);
  if (!cover) return null;
  // one for inside that is pulled past the wall still goes to its window, not on the outer face
  if (cover.out === false && !floor.rooms.some((r) => r.points.length >= 3 && pointInPolygon([x, z], r.points))) reach += 0.3;
  let best: Fit | null = null;
  let least = Infinity;
  for (const o of floor.openings) {
    const hit = fitOn(floor, walls, { ...f, x, z }, o);
    if (!hit) continue;
    const { fit, side, s } = hit;
    const [i, k] = [Math.min(Math.abs(along(side, [x, z]) - s), Math.abs(along(side, [x, z]) - along(side, [fit.x, fit.z]))), Math.abs(off(side, [x, z]) - off(side, [fit.x, fit.z]))];
    if (reach < Infinity && (i > Math.max(0.3, o.width / 2) || k > reach + (f.d + walls.wall_exterior) / 2)) continue;
    const far = i + k + (reach === Infinity && floor.furniture.some((m) => m.id !== f.id && m.opening === o.id) ? 4 : 0);
    if (far < least) [best, least] = [fit, far];
  }
  return best;
}

/** A thing for a wall, dragged outside the rooms or in a wall, or from there into a room: on the nearest face, its back to it; null: it stays in its rooms, or no wall is near. */
export function outerSpot(floor: Floor, walls: Walls, f: Furniture, x: number, z: number): WallPose | null {
  const room = (at: Vec2) => floor.rooms.find((r) => r.points.length >= 3 && pointInPolygon(at, r.points))?.id;
  const to = room([x, z]);
  if (!hangsOnWall(f) || (to && room([f.x, f.z]))) return null;
  const near = nearestSide(sidesOf(floor, walls.wall_interior, walls.wall_exterior).filter((s) => !to || (!s.out && s.roomId === to)), [x, z]);
  return near && near.m < 0.35 + f.d / 2 ? poseOn(near.side, f, near.s) : null;
}

/** Where a dragged thing hangs: a covering at its window, a thing for a wall on the outer face; null: neither. */
export function hungSpot(floor: Floor, f: Furniture, x: number, z: number, walls: Walls): (Partial<Fit> & { x: number; z: number; rotation: number }) | null {
  const at = coverSpot(floor, walls, f, x, z);
  // (one that was given its own size there keeps it)
  if (at && !(f.opening_fit === false && f.opening === at.opening)) return at;
  const out = outerSpot(floor, walls, f, x, z);
  return out && { x: out.x, z: out.z, rotation: out.rotation };
}

type Ray = readonly [number, number, number];

/** What a covering takes from the window a look from `o` along `d` meets nearer than `least`; null: it is none, or it keeps its own size there. */
export function aimCover(floor: Floor, walls: Walls, f: Furniture, o: Ray, d: Ray, least: number): (Fit & WallPose) | null {
  let best: Fit | null = null;
  if (coverOf(f.type))
    for (const q of floor.openings)
      for (const { side, s } of facesAt(floor, walls, q)) {
        const hit = onFace(side, o, d);
        if (!hit || hit.t >= least || Math.abs(hit.s - s) > q.width / 2 + 0.1 || hit.y < q.sill - 0.15 || hit.y > q.sill + q.height + 0.25) continue;
        const k = side.face + f.d / 2;
        const fit = fitTo(floor, walls, { ...f, x: side.a[0] + side.u[0] * s + side.n[0] * k, z: side.a[1] + side.u[1] * s + side.n[1] * k }, q);
        if (fit) [best, least] = [fit, hit.t];
      }
  return best && !(f.opening_fit === false && f.opening === best.opening) ? (best as Fit & WallPose) : null;
}

const fitted = (f: Furniture) => !!f.opening && f.opening_fit !== false;

/** The panel's switch: whether it is on and can be moved, and what a press does to the item. */
export function fitSwitch(floor: Floor, walls: Walls, f: Furniture): { on: boolean; can: boolean; set(m: Furniture): void } {
  const on = fitted(f);
  const fit = on ? null : coverSpot(floor, walls, f, f.x, f.z, Infinity);
  return { on, can: on || !!fit, set: (m) => void (on ? (m.opening_fit = false) : (Object.assign(m, fit), delete m.opening_fit)) };
}

const POSE = ["x", "z", "rotation", "w", "h", "mount_y"] as const;
const same = (a: Partial<Furniture>, b: Partial<Furniture> | null, keys: readonly (keyof Furniture)[] = POSE) => !!b && keys.every((k) => Math.abs(((a[k] as number) ?? -1) - ((b[k] as number) ?? -1)) < 0.0015);

/** The covering uses the cover of its opening, and gives it back when it leaves: `cover` for one that has it. */
function useCover(floor: Floor, f: Furniture, cover: string | null | undefined, take: boolean): void {
  if (!cover || cover === "none") return;
  const slots = itemSlots(packItem(f.type)).filter((s, _i, all) => all.length > 1 && slotDomains(s).includes("cover"));
  if (!take) {
    if (f.entity === cover) f.entity = null;
    const left = Object.entries(f.binds ?? {}).filter(([k, v]) => v !== cover || !slots.some((s) => s.id === k));
    if (f.binds) f.binds = left.length ? Object.fromEntries(left) : null;
  } else if (!f.entity && !/film|insect|door/.test(coverOf(f.type)!.kind) && !floor.furniture.some((m) => m !== f && m.opening === f.opening && m.entity === cover)) {
    f.entity = cover;
    if (slots.length) f.binds = { ...Object.fromEntries(slots.map((s) => [s.id, cover])), ...f.binds };
  }
}

/**
 * After a change from `from` to `to`: what hangs at an opening follows it; one that was dragged off is on its own again,
 * and one with a new size keeps that. `coverAt`: the cover an opening has when nobody chose one.
 */
export function followOpenings(from: Floor, to: Floor, was: Walls, walls: Walls, coverAt: (openingId: string) => string | null | undefined = () => null): void {
  const still = from.openings === to.openings && from.rooms === to.rooms && was === walls;
  to.furniture.forEach((f, i) => {
    const a = from.furniture.find((m) => m.id === f.id);
    if ((!f.opening && !a?.opening) || (still && a === f)) return;
    // (a drag copies only what it moves)
    if (a === f) f = to.furniture[i] = { ...f };
    const linked = (q: Floor, id?: string | null) => q.openings.find((o) => o.id === id)?.cover ?? (id ? coverAt(id) : null);
    const o = to.openings.find((q) => q.id === f.opening);
    const leave = () => {
      if (o) useCover(to, f, linked(to, o.id), false);
      delete f.opening;
      delete f.opening_fit;
    };
    // still in the same window, only not as it hung there
    const at = () => coverSpot(to, walls, f, f.x, f.z, 0.1)?.opening === f.opening;
    if (a?.opening && a.opening !== f.opening && f.entity === a.entity) useCover(to, f, linked(from, a.opening), false);
    if (!f.opening) delete f.opening;
    else if (!o || !coverOf(f.type)) leave();
    else if (f.opening_fit === false) {
      if ((!a || !same(a, f, ["x", "z"])) && !at()) leave();
    } else if (a?.opening !== o.id) {
      // new here: put there, or a copy that stands somewhere else
      if (same(f, fitTo(to, walls, f, o))) useCover(to, f, linked(to, o.id), true);
      else leave();
    } else {
      const old = from.openings.find((q) => q.id === o.id);
      const p0 = old && fitOn(from, was, a, old);
      const p1 = fitOn(to, walls, f, o, p0?.side)?.fit;
      if (!p1) return;
      if (!p0 || a.opening_fit === false || a.type !== f.type || a.d !== f.d || !same(p0.fit, p1)) Object.assign(f, p1);
      else if (!same(a, f)) {
        if (at()) f.opening_fit = false;
        else leave();
      }
      // its opening was given another cover
      if (old && (old.cover ?? null) !== (o.cover ?? null)) {
        useCover(to, f, linked(from, o.id), false);
        useCover(to, f, linked(to, o.id), true);
      }
    }
  });
}
