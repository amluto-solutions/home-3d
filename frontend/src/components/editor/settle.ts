// Small things stand on the furniture they are put on (#956), whether or not a pack says so. It happens when one is placed
// or moved, and the height is written into it (mount_y): a plan that is only opened stays as it is.

import { FLAT, hangsOnWall, ridersOf } from "../../geometry/stands-on.ts";
import { builtinBase, canLift, furnitureFootprint, isLamp, pointInPolygon, surfaceHeight, SURFACES, type Floor, type Furniture } from "../../model.ts";
import { mountBase, packInfo } from "../../packs.ts";
import { MAX_MOUNT_Y } from "./helpers.ts";
import { bodiesOf } from "./bodies.ts";

/** Larger than this (width and depth, height; m) it is furniture and stands on the floor. */
const SMALL = [0.56, 0.72];
/** What of a thing reaches lower than this has no room under it. */
const CLOSED = 0.25;
/** A board has at least this much room over it. */
const ROOM = 0.08;
const NEAR = 0.025;
/** Also found under a table: only a closed piece lifts them. */
const LOW = new Set(["household", "sport", "tech", "media", "pets", "kids", "energy"]);
const BUILT_IN = new Set(["wardrobe", "shelf", "fridge", "fridge_smart", "stove", "sink", "stool"]);
/** Nothing is put on these. */
const NO_CARRIER = new Set(["plant", "vehicle", "stairs", "architecture", "cushion", "throw", "lamp", "vase"]);

const round = (v: number) => Math.round(v * 1000) / 1000;

/** "any": it goes on whatever is under it. "closed": only on what has no room beneath it. null: it stays where it is put. */
function goesOn(f: Furniture): "any" | "closed" | null {
  if (hangsOnWall(f) || !canLift(f)) return null;
  const info = packInfo(f.type);
  if (info ? info.mount === "surface" : f.type === "lamp_table") return "any";
  if (!info || (info.mount ?? "floor") !== "floor" || info.light || Math.max(f.w, f.d) > SMALL[0] || f.h > SMALL[1] || f.h <= FLAT) return null;
  const group = info.group ?? "";
  if (group === "plant" || group === "deco") return /basket/.test(f.type) ? "closed" : "any";
  return LOW.has(group) || (group === "storage" && /box|basket|crate/.test(f.type)) ? "closed" : null;
}

const marked = (f: Furniture) => SURFACES.has(f.type) || !!packInfo(f.type)?.surface;
function carries(q: Furniture): boolean {
  if (marked(q)) return true;
  const info = packInfo(q.type);
  if (!info) return BUILT_IN.has(q.type);
  return info.mount !== "surface" && info.mount !== "ceiling" && !info.vehicle && !NO_CARRIER.has(info.group ?? "") && !isLamp(q.type);
}

/** The tops under the middle of `f` that hold it, by furniture: a table's one, all the boards of a shelf. */
export function topsUnder(floor: Floor, f: Furniture): { on: Furniture; tops: number[]; closed: boolean }[] {
  const out: { on: Furniture; tops: number[]; closed: boolean }[] = [];
  // (asked of a copy: what stands on what is kept per floor, and this one is still being changed)
  let mine: string[] | undefined;
  for (const q of floor.furniture) {
    if (q.id === f.id || q.h <= FLAT || q.look_of || !carries(q) || !pointInPolygon([f.x, f.z], furnitureFootprint(q))) continue;
    if (q.w * q.d < 0.5 * f.w * f.d || (mine ??= ridersOf({ ...floor }, [f.id])).includes(q.id)) continue;
    const there = bodiesOf(floor, q).filter((b) => pointInPolygon([f.x, f.z], b.poly));
    // (a drawer in a chest has a top as well: only one with room over it is a place)
    const tops = there.filter((b) => !there.some((o) => o !== b && o.y0 < b.y1 + ROOM && o.y1 > b.y1 + 0.005)).map((b) => round(b.y1));
    // between two slats, or with a rim round it
    if (!tops.length && marked(q)) tops.push(round(mountBase(floor, q) + q.h));
    if (tops.length) out.push({ on: q, tops: [...new Set(tops)].sort((a, b) => a - b), closed: there.some((b) => b.y0 < CLOSED) });
  }
  return out;
}

/** The height a small thing stands at where it is; undefined: it finds its own (the floor, or a table it knows). */
function restAt(floor: Floor, f: Furniture, how: "any" | "closed"): number | undefined {
  const own = { ...f, mount_y: null };
  // (a table finds the things that are marked for it, in every version)
  if (packInfo(f.type)?.mount === "surface" || f.type === "lamp_table") if (surfaceHeight(floor, f.x, f.z, f.h) > 0) return undefined;
  let top = 0;
  for (const { on, tops, closed } of topsUnder(floor, f)) {
    // a shelf or a cupboard on the wall is over it, not under it
    if ((how === "closed" && !closed) || hangsOnWall(on) || (!packInfo(on.type) && builtinBase(on) > 0)) continue;
    const y = tops[tops.length - 1];
    if (y + f.h <= floor.height + NEAR) top = Math.max(top, y);
  }
  return top > FLAT && Math.abs(top - mountBase(floor, own)) > NEAR ? top : undefined;
}

/** Whether a thing goes on what it is put on. */
export const isSmallThing = (f: Furniture): boolean => goesOn(f) !== null;

/** A new thing takes its height from what it is put on. */
export function settleNew(floor: Floor, f: Furniture): void {
  const how = f.mount_y == null ? goesOn(f) : null;
  const y = how ? restAt(floor, f, how) : undefined;
  if (y !== undefined) f.mount_y = y;
}

/**
 * After a change from `from` to `to`: one small thing that was moved stands on what is under it now, or goes back to the
 * floor. One that hangs at a height of its own keeps that, and so does one that still has its board under it.
 */
export function settleMoved(from: Floor, to: Floor): void {
  if (from.furniture === to.furniture) return;
  const was = new Map(from.furniture.map((f) => [f.id, f]));
  const moved = to.furniture.filter((f) => {
    const a = was.get(f.id);
    return a && a !== f && !f.look_of && (a.x !== f.x || a.z !== f.z);
  });
  if (!moved.length) return;
  // the one in hand, with what stands on it; several, or a room, keep their places to each other
  const f = moved.length === 1 ? moved[0] : moved.find((m) => goesOn(m) && ridersOf(from, [m.id]).length >= moved.length - 1);
  const how = f && goesOn(f);
  if (!f || !how) return;
  const a = was.get(f.id)!;
  if ((a.mount_y ?? null) !== (f.mount_y ?? null)) return;
  const high = f.mount_y;
  if (high != null) {
    if (topsUnder(to, f).some((t) => t.tops.some((y) => Math.abs(y - high) <= NEAR))) return;
    // (it stood on something, of whatever kind: a cistern, a sill)
    if (high > FLAT && !from.furniture.some((q) => q.id !== f.id && ridersOf(from, [q.id]).includes(f.id))) return;
  }
  const before = mountBase(to, f);
  f.mount_y = restAt(to, f, how) ?? null;
  if (high == null && f.mount_y === null) delete f.mount_y;
  if (high == null && a.mount_y === null && f.mount_y === undefined) f.mount_y = null;
  // what stands on it goes up and down with it
  const by = mountBase(to, f) - before;
  if (by)
    for (const id of ridersOf(from, [f.id])) {
      const m = to.furniture.find((q) => q.id === id) ?? to.placements.find((p) => p.entity_id === id);
      if (m && "mount_y" in m && m.mount_y != null) m.mount_y = round(Math.max(0, m.mount_y + by));
      else if (m && "entity_id" in m && m.y != null) m.y = round(Math.max(0, m.y + by));
    }
}

/** Pulled to `y`: on the floor, a top or a board near it, just under the ceiling, else to the centimetre. */
export function liftTo(floor: Floor, f: Furniture, y: number, tolerance: number): number {
  const most = Math.max(0, Math.min(MAX_MOUNT_Y, floor.height - f.h));
  const stops = [0, most, ...topsUnder(floor, f).flatMap((t) => t.tops)].filter((v) => v <= most + NEAR);
  const stop = tolerance > 0 ? stops.filter((v) => Math.abs(v - y) <= tolerance).sort((a, b) => Math.abs(a - y) - Math.abs(b - y))[0] : undefined;
  return round(stop ?? Math.min(most, Math.max(0, Math.round(y * 100) / 100)));
}
