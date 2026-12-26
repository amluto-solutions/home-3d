// The rings of a playing speaker (#830): they grow calmly over the floor and end at the walls of its room. Each point of a
// ring knows how far it is to the wall in its direction and stays there, so the ring vanishes where it reaches one.

import { AdditiveBlending, DoubleSide, Float32BufferAttribute, BufferGeometry, Mesh, MeshBasicMaterial, type Object3D } from "three";
import { pointInPolygon } from "../model.ts";

type Pt = readonly [number, number];
export const RING_POINTS = 96;
/** Half a wall and a little: the rings end on the floor this far from the wall's middle (m). */
const INSET = 0.12;
const RINGS = 2;

/** How far it is from (x, z) to the walls round it in `n` directions, for the room of `rooms` that it stands in; null: in none. */
export function wallReach(rooms: readonly { points: readonly Pt[] }[], x: number, z: number, n = RING_POINTS): number[] | null {
  const room = rooms.find((r) => pointInPolygon([x, z], r.points as [number, number][]));
  if (!room) return null;
  const p = room.points;
  return Array.from({ length: n }, (_, i) => {
    const dx = Math.cos((i / n) * 2 * Math.PI);
    const dz = Math.sin((i / n) * 2 * Math.PI);
    let least = Infinity;
    for (let k = 0; k < p.length; k++) {
      const [ax, az] = p[k];
      const [bx, bz] = p[(k + 1) % p.length];
      const [ex, ez] = [bx - ax, bz - az];
      const cross = dx * ez - dz * ex;
      if (Math.abs(cross) < 1e-9) continue;
      const t = ((ax - x) * ez - (az - z) * ex) / cross;
      const u = ((ax - x) * dz - (az - z) * dx) / cross;
      // (along a slanted way the same distance from the wall is more)
      if (t >= 0 && u >= 0 && u <= 1) least = Math.min(least, t - (INSET * Math.hypot(ex, ez)) / Math.abs(cross));
    }
    return Math.max(0, least);
  });
}

/** How big and how bright a ring is on its way out (`phase` 0 to 1) at a volume. */
export const ringAt = (phase: number, level: number): { r: number; opacity: number } => ({ r: 0.2 + phase * (0.5 + 0.9 * level), opacity: Math.sin(Math.PI * phase ** 0.6) * 0.6 * (0.35 + 0.45 * level) });

/** The rings of one speaker (or of a pair, from between them) at height `y`. */
export function soundRings(src: { x: number; z: number; level: number }, rooms: Parameters<typeof wallReach>[0], y: number): Mesh[] {
  const reach = wallReach(rooms, src.x, src.z) ?? new Array<number>(RING_POINTS).fill(Infinity);
  const index: number[] = [];
  for (let i = 0; i < RING_POINTS; i++) {
    const [a, b] = [i * 2, ((i + 1) % RING_POINTS) * 2];
    index.push(a, a + 1, b, b, a + 1, b + 1);
  }
  return Array.from({ length: RINGS }, (_, i) => {
    const geo = new BufferGeometry();
    geo.setAttribute("position", new Float32BufferAttribute(new Float32Array(RING_POINTS * 6), 3));
    geo.setIndex(index);
    const ring = new Mesh(geo, new MeshBasicMaterial({ color: 0x37e0ff, transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false, side: DoubleSide, forceSinglePass: true }));
    ring.position.set(src.x, y + i * 0.002, src.z);
    ring.userData = { sound: true, phase: i / RINGS, level: src.level, reach };
    ring.frustumCulled = false;
    return ring;
  });
}

/** Moves a ring on to the moment `t` (s). */
export function growRing(o: Object3D, t: number): void {
  const { phase: from, level, reach } = o.userData as { phase: number; level: number; reach: number[] };
  const { r, opacity } = ringAt((t * 0.28 + from) % 1, level);
  const at = (o as Mesh).geometry.attributes.position;
  for (let i = 0; i < RING_POINTS; i++) {
    const [dx, dz] = [Math.cos((i / RING_POINTS) * 2 * Math.PI), Math.sin((i / RING_POINTS) * 2 * Math.PI)];
    const [inner, outer] = [Math.min(reach[i], r - 0.035), Math.min(reach[i], r)];
    at.setXYZ(i * 2, dx * inner, 0, dz * inner);
    at.setXYZ(i * 2 + 1, dx * outer, 0, dz * outer);
  }
  at.needsUpdate = true;
  ((o as Mesh).material as MeshBasicMaterial).opacity = opacity;
}
