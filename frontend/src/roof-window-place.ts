// Where a roof window goes: a new one at a point of the plan, and one that is moved, kept whole on its slope (public
// issue 12). Used by the editor and the importers only, so it is not in solar.ts, which every page loads.

import type { Building, RoofWindow, Vec2 } from "./model.ts";
import { sectionGeometry, sectionHeightAt, sectionOverhang, sectionUV } from "./roof-sections.ts";
import { clampField, faceAt, ROOF_WINDOW_H, ROOF_WINDOW_W, roofFaces, roofWindowRoom, windowAsField, windowCorners, windowPlane, type RoofFace } from "./solar.ts";

/**
 * A roof window's corner (u, v) moved so the whole window lies on its face: inside the eave and the ridge, and between the
 * slanted sides of a hip at its lower and its upper edge, `gap` away from all of them. Null when it is too big for the face.
 */
export function windowFit(face: RoofFace, w: Pick<RoofWindow, "u" | "v"> & Partial<RoofWindow>, gap = 0): { u: number; v: number } | null {
  const [ww, wh] = [w.w || ROOF_WINDOW_W, w.h || ROOF_WINDOW_H];
  // whole centimetres, never beyond an edge
  const into = (x: number, lo: number, hi: number) => {
    const [a, b] = [Math.ceil(lo * 100 - 1e-6), Math.floor(hi * 100 + 1e-6)];
    return b < a ? null : Math.min(b, Math.max(a, Math.round(x * 100))) / 100;
  };
  const v = into(w.v, gap, face.ls - wh - gap);
  if (v === null) return null;
  const [a, b] = [face.span(v), face.span(v + wh)];
  const u = into(w.u, Math.max(a[0], b[0]) + gap, Math.min(a[1], b[1]) - ww - gap);
  return u === null ? null : { u, v };
}

/** The same for editing by hand: one too big for its face stays as near as it can. */
export function keepWindow(face: RoofFace, w: Pick<RoofWindow, "u" | "v"> & Partial<RoofWindow>): { u: number; v: number } {
  return windowFit(face, w) ?? clampField(face, windowAsField({ id: "", face: face.key, ...w }));
}

/** How far a new roof window stays from the eave, the ridge and a hip (m). */
const WINDOW_GAP = 0.05;
/** A new window's corners may lie this far from the roof's real surface, its 2 cm of frame included (m). */
const WINDOW_OFF = 0.1;
/** How far along the eave a new window may move to find a place where it lies on the roof (m). */
const WINDOW_SLIDE = 1.5;

/**
 * A new roof window with its middle at a plan point: on the highest roof face there, moved up or down and along the slope
 * until all of it lies on the roof. `moved` says how far its middle went (m). Null where no sloping roof is, or where
 * the window does not fit. Over a room in an attic it also shows when the roof is not drawn.
 */
export function placeRoofWindow(b: Building, at: Vec2, size: { w?: number | null; h?: number | null }, id: string, faces: readonly RoofFace[] = roofFaces(b)): { window: RoofWindow; moved: number } | null {
  const hit = faceAt(faces, at);
  if (!hit || hit.face.flat || hit.face.wall) return null;
  const { face } = hit;
  const [w, h] = [size.w || ROOF_WINDOW_W, size.h || ROOF_WINDOW_H];
  const sec = face.section ? b.settings.roof.sections?.find((s) => s.id === face.section) : undefined;
  const geom = sec && sectionGeometry(sec, sectionOverhang(b, sec, sec.overhang ?? b.settings.roof.overhang));
  const lies = (win: RoofWindow) => {
    const c = windowCorners(face, win);
    // measured square to the slope: on a steep one a little beside it is far above it
    const k = windowPlane(face, win).n[1];
    return !!c && (!sec || c.every((p) => Math.abs((sectionHeightAt(geom!, ...sectionUV(sec, p[0], p[2])) ?? Infinity) - p[1]) * k <= WINDOW_OFF));
  };
  for (let d = 0; d <= WINDOW_SLIDE; d += 0.1)
    for (const way of d ? [d, -d] : [0]) {
      const fit = windowFit(face, { u: hit.u - w / 2 + way, v: hit.s - h / 2, w, h }, WINDOW_GAP);
      if (!fit) return null;
      const win: RoofWindow = { id, face: face.key, ...fit, w: size.w || null, h: size.h || null, cover: null, contact: null, tilt: null };
      if (!lies(win)) continue;
      const c = windowCorners(face, win)!;
      const room = roofWindowRoom(b, face, win);
      const inside = sec && room && Math.min(sec.eave_a, sec.eave_b) < room.floor.elevation + room.floor.height - 0.05;
      return { window: inside ? { ...win, float: true } : win, moved: Math.hypot((c[0][0] + c[2][0]) / 2 - at[0], (c[0][2] + c[2][2]) / 2 - at[1]) };
    }
  return null;
}
