// What one points at in a walk (#767). The 3D view's own pick finds the device under a point and its own tap works it, so a
// lamp does the same as in the normal view. That pick looks through walls, as the ones in front of the house are glass
// there; in a walk they stand whole. So the ray ends where one's eye does: at a wall, a shut door or the floor.

interface Hit {
  distance: number;
  faceIndex?: number | null;
  object: { parent: unknown; userData: Record<string, unknown> };
}
interface Ray {
  intersectObjects(meshes: unknown[], deep?: boolean): Hit[];
}
interface Tris {
  id: string;
  start: number;
  end: number;
}
export type Picked = { entity: string } | { floorId: string; roomId: string | null; rack?: unknown };

/** The parts of the viewer used here (private there, reached at run time). */
export interface PickViewer {
  floors: { group: unknown; wallMesh: unknown; framesMesh: unknown; blindsMesh: unknown; floorMesh: unknown; frameTris: Tris[]; geo: { furnitureTris: Tris[] } }[];
  pickFurniture: ReadonlyMap<string, string>;
  pickOpenings: ReadonlyMap<string, string>;
  rayAt(x: number, y: number): Ray;
  pick(x: number, y: number): Picked | null;
  onTap(x: number, y: number): void;
}

/** A device this far behind a piece of furniture still counts (m): a lamp on the shelf, not one behind the wardrobe. */
const BEHIND = 0.6;

const inRange = (list: readonly Tris[], tri: number) => list.find((r) => tri >= r.start && tri < r.end)?.id;

/** The hits one can see, nearest first: none behind a wall, a door, a drawn blind or the floor. */
export function inSight(v: Pick<PickViewer, "floors" | "pickFurniture" | "pickOpenings">, hits: readonly Hit[]): Hit[] {
  let end = Infinity;
  const out: Hit[] = [];
  for (const hit of hits) {
    if (hit.distance > end) break;
    out.push(hit);
    const f = v.floors.find((m) => m.group === hit.object.parent);
    if (!f || hit.faceIndex == null || hit.object.userData.rackId) continue;
    if (hit.object === f.wallMesh) {
      const id = inRange(f.geo.furnitureTris, hit.faceIndex);
      if (!id) end = hit.distance;
      else if (!v.pickFurniture.has(id)) end = Math.min(end, hit.distance + BEHIND);
    } else if (hit.object === f.floorMesh || hit.object === f.blindsMesh) end = hit.distance;
    else if (hit.object === f.framesMesh) {
      const id = inRange(f.frameTris, hit.faceIndex);
      if (!id || !v.pickOpenings.has(id)) end = hit.distance;
    }
  }
  return out;
}

/** The device (or the rack with gear) one sees at a point of the view, with one ray; null: none. */
export function deviceAt(v: PickViewer, x: number, y: number): Picked | null {
  const ray = v.rayAt(x, y);
  const all = ray.intersectObjects.bind(ray);
  ray.intersectObjects = (meshes, deep) => inSight(v, all(meshes, deep));
  v.rayAt = () => ray;
  let hit: Picked | null;
  try {
    hit = v.pick(x, y);
  } finally {
    // the viewer's own again
    delete (v as Partial<PickViewer>).rayAt;
  }
  if (!hit) return null;
  if ("entity" in hit) return /^(lamp|trail):/.test(hit.entity) ? null : hit;
  return hit.rack ? hit : null;
}

/** Works a device found by `deviceAt` as a tap on it in the normal view does. */
export function tapDevice(v: PickViewer, hit: Picked, x: number, y: number): void {
  v.pick = () => hit;
  try {
    v.onTap(x, y);
  } finally {
    delete (v as Partial<PickViewer>).pick;
  }
}
