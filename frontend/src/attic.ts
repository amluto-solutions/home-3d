// An attic: the highest floor with rooms when it lies inside a pitched roof (public issue 12). The roof sections over it start
// below its ceiling; how high the low side walls are (the "knee wall", measured inside from the floor to the slope) follows
// from their eaves, so nothing is stored for it. Used by the importers and the editor only.

import type { Building, Floor, RoofSection, RoofShape } from "./model.ts";
import { pointInPolygon } from "./model.ts";
import { KNEE_MAX } from "./import/draft.ts";
import { ROOF_THICK, sectionAbove, sectionCutsBelow, sectionPolygon, sectionProfile } from "./roof-sections.ts";

/** An attic's walls reach this far into its roof, so its gables close at the ridge (m). */
const INTO_ROOF = 0.05;

const r3 = (v: number) => Math.round(v * 1000) / 1000;
const tan = (deg: number) => Math.tan((deg * Math.PI) / 180);
const FLAT = new Set<RoofShape>(["flat", "parapet"]);
const usable = (f: Floor) => f.rooms.some((r) => r.points.length >= 3);

/** The highest floor with rooms: the only one that can lie inside the roof. */
export function topRooms(b: Building): Floor | null {
  return b.floors.filter(usable).reduce<Floor | null>((a, f) => (!a || f.elevation > a.elevation ? f : a), null);
}

/** Height of the eave at the outer wall faces for a low side wall, and back. */
export const eaveOf = (b: Building, floor: Pick<Floor, "elevation">, knee: number, pitch: number): number => r3(floor.elevation + knee + ROOF_THICK - b.settings.wall_exterior * tan(pitch));
export const kneeOf = (b: Building, floor: Pick<Floor, "elevation">, eave: number, pitch: number): number => r3(eave - floor.elevation - ROOF_THICK + b.settings.wall_exterior * tan(pitch));

type Box = [number, number, number, number];
const boxOf = (points: readonly (readonly [number, number])[]): Box => [Math.min(...points.map((p) => p[0])), Math.min(...points.map((p) => p[1])), Math.max(...points.map((p) => p[0])), Math.max(...points.map((p) => p[1]))];
const near = (a: Box, b: Box, d: number) => a[0] <= b[2] + d && b[0] <= a[2] + d && a[1] <= b[3] + d && b[1] <= a[3] + d;

/** The box an attic's roof covers: its rooms, and those of the floor below it that belong to the same building. */
function atticBox(b: Building, floor: Floor): Box {
  const boxes = (f: Floor | undefined) => (f?.rooms ?? []).filter((r) => r.points.length >= 3).map((r) => boxOf(r.points));
  const below = b.floors.filter((f) => usable(f) && f.elevation < floor.elevation - 0.01).sort((p, q) => q.elevation - p.elevation)[0];
  const taken = boxes(floor);
  const left = boxes(below);
  for (let i = 0; i < taken.length; i++)
    for (let k = left.length - 1; k >= 0; k--) if (near(taken[i], left[k], 0.4)) taken.push(...left.splice(k, 1));
  return [Math.min(...taken.map((t) => t[0])), Math.min(...taken.map((t) => t[1])), Math.max(...taken.map((t) => t[2])), Math.max(...taken.map((t) => t[3]))];
}

/** One roof section over a whole attic. `eave`: its height above the ground, in place of the side walls' height. */
export function atticSection(b: Building, floor: Floor, id: string, o: { shape: "gable" | "hip"; pitch: number; ridge?: "long" | "short" | null; knee: number; eave?: number }): RoofSection {
  const ext = b.settings.wall_exterior;
  const box = atticBox(b, floor);
  const [x0, z0, x1, z1] = [box[0] - ext, box[1] - ext, box[2] + ext, box[3] + ext].map(r3);
  const long = x1 - x0 >= z1 - z0;
  const eave = r3(o.eave ?? eaveOf(b, floor, o.knee, o.pitch));
  return { id, x0, z0, x1, z1, shape: o.shape, axis: (o.ridge === "short" ? !long : long) ? "x" : "z", eave_a: eave, eave_b: eave, pitch_a: o.pitch, pitch_b: o.pitch, base: r3(floor.elevation), overhang: null };
}

/** The height of an attic whose ceiling is the roof itself: up to the underside of the highest ridge over it. */
export function atticHeight(floor: Pick<Floor, "elevation">, sections: readonly RoofSection[]): number {
  return r3(Math.min(8, Math.max(1.8, Math.max(...sections.map((s) => sectionProfile(s).rh)) - ROOF_THICK + INTO_ROOF - floor.elevation)));
}

/** Whether a section lies over rooms of a floor (sampled, so a roof that only touches them does not count). */
export function overRooms(floor: Floor, s: RoofSection): boolean {
  const poly = sectionPolygon(s, 0);
  const [x0, z0, x1, z1] = boxOf(poly);
  for (let i = 1; i < 8; i++)
    for (let k = 1; k < 8; k++) {
      const p: [number, number] = [x0 + ((x1 - x0) * i) / 8, z0 + ((z1 - z0) * k) / 8];
      if (pointInPolygon(p, poly) && floor.rooms.some((r) => pointInPolygon(p, r.points))) return true;
    }
  return false;
}

/** The sloping sections over a floor, without dormers and canopies. */
export function slopesOver(b: Building, floor: Floor): RoofSection[] {
  const roof = b.settings.roof;
  return roof.type === "custom" ? (roof.sections ?? []).filter((s) => !s.dormer && !s.open && !FLAT.has(s.shape) && overRooms(floor, s)) : [];
}

/** The sections that make a floor an attic; empty when it is an ordinary storey. */
export function atticSections(b: Building, floor: Floor): RoofSection[] {
  return slopesOver(b, floor).filter((s) => sectionCutsBelow(s, floor.elevation + floor.height) && sectionAbove(s, floor.elevation));
}

/** The lowest and the highest side wall of an attic (m): the same when its eaves are level. */
export function kneeRange(b: Building, floor: Floor, sections: readonly RoofSection[]): [number, number] {
  const all = sections.flatMap((s) => (s.shape === "pent" ? [kneeOf(b, floor, s.eave_a, s.pitch_a)] : [kneeOf(b, floor, s.eave_a, s.pitch_a), kneeOf(b, floor, s.eave_b, s.pitch_b)]));
  return [Math.max(0, Math.min(...all)), Math.max(0, ...all)];
}

/** Sets the low side walls of an attic: its eaves in place, and its height as well while that follows the ridge (`follow`). */
export function setKnee(b: Building, floor: Floor, sections: readonly RoofSection[], knee: number, follow: boolean): void {
  const k = Math.min(KNEE_MAX, Math.max(0, knee));
  for (const s of sections) {
    s.eave_a = eaveOf(b, floor, k, s.pitch_a);
    s.eave_b = eaveOf(b, floor, k, s.pitch_b);
    s.base = r3(floor.elevation);
  }
  if (follow) floor.height = atticHeight(floor, sections);
}
