// A small picture of a saved view (#823): the plan seen from where its camera stands, as flat shapes. Drawn from the plan
// alone, so nothing is stored and it is right after the plan changed. Pure: no Lit, no three.js, no DOM.

import { zonesOf, type Building, type Floor, type Vec2 } from "./model.ts";
import { viewPlace, type SavedView } from "./saved-views.ts";

export interface PictureShape {
  /** "garden", "room", "here" (the open room), "wall". */
  kind: "garden" | "room" | "here" | "wall";
  /** An SVG path. */
  d: string;
}
type P3 = [number, number, number];

/** The view's own angle (viewer/controls.ts BASE_FOV). */
const TAN = Math.tan((38 * Math.PI) / 360);
const NEAR = 0.4;
/** Walls end here where one looks into a floor, so the rooms show. */
const LOW = 1.1;

/** The shapes back to front, for a picture `w` by `h`. */
export function viewPicture(b: Building, v: SavedView, w = 160, h = 100): PictureShape[] {
  const { floorId, roomId } = viewPlace(b, v);
  const floors = floorId ? b.floors.filter((f) => f.id === floorId) : b.floors;
  const { theta, phi, radius } = v.camera;
  const t = v.camera.target ?? middle(floors);
  const [st, ct, sp, cp] = [Math.sin(theta), Math.cos(theta), Math.sin(phi), Math.cos(phi)];
  const eye: P3 = [t.x + radius * sp * st, t.y + radius * cp, t.z + radius * sp * ct];
  /** Right, up and depth as the camera has them. */
  const see = ([x, y, z]: P3): P3 => {
    const [a, c, e] = [x - eye[0], y - eye[1], z - eye[2]];
    return [a * ct - e * st, -a * cp * st + c * sp - e * cp * ct, -(a * sp * st + c * cp + e * sp * ct)];
  };
  const k = h / 2 / TAN;
  const path = (points: P3[]): string => {
    // what is behind the camera is cut off
    const all = points.map(see);
    const out: P3[] = [];
    all.forEach((p, i) => {
      const q = all[(i + 1) % all.length]!;
      if (p[2] >= NEAR) out.push(p);
      if (p[2] >= NEAR !== q[2] >= NEAR) {
        const s = (NEAR - p[2]) / (q[2] - p[2]);
        out.push([p[0] + (q[0] - p[0]) * s, p[1] + (q[1] - p[1]) * s, NEAR]);
      }
    });
    if (out.length < 3) return "";
    const at = out.map((p) => [w / 2 + (p[0] / p[2]) * k, h / 2 - (p[1] / p[2]) * k] as const);
    if (at.every((p) => p[0] < 0) || at.every((p) => p[0] > w) || at.every((p) => p[1] < 0) || at.every((p) => p[1] > h)) return "";
    return `M${at.map((p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join("L")}Z`;
  };
  const shapes: PictureShape[] = [];
  const add = (kind: PictureShape["kind"], points: P3[]) => {
    const d = path(points);
    if (d) shapes.push({ kind, d });
  };
  for (const f of floors) {
    const base = floorId ? 0 : f.elevation;
    const flat = (points: readonly Vec2[], y = base): P3[] => points.map(([x, z]) => [x, y, z]);
    for (const a of f.outdoor ?? []) if (a.points.length >= 3) add("garden", flat(a.points));
    for (const r of f.rooms) add(r.id === roomId ? "here" : "room", flat(r.points));
    const walls = f.rooms.flatMap((r) =>
      r.points.map((p, i): { far: number; at: P3[] } => {
        const q = r.points[(i + 1) % r.points.length]!;
        const top = base + (floorId ? LOW : f.height);
        const mid = see([(p[0] + q[0]) / 2, base, (p[1] + q[1]) / 2]);
        return { far: mid[2], at: [[p[0], base, p[1]], [q[0], base, q[1]], [q[0], top, q[1]], [p[0], top, p[1]]] };
      }),
    );
    for (const wall of walls.sort((x, y) => y.far - x.far)) add("wall", wall.at);
  }
  return shapes;
}

/** The middle of what is drawn: for a view that keeps no point it looks at. */
function middle(floors: readonly Floor[]): { x: number; y: number; z: number } {
  const all = floors.flatMap((f) => zonesOf(f).flatMap((r) => r.points));
  const mid = (i: 0 | 1) => (all.length ? (Math.min(...all.map((p) => p[i])) + Math.max(...all.map((p) => p[i]))) / 2 : 0);
  return { x: mid(0), y: 0, z: mid(1) };
}
