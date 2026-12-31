// A press in the editor's 3D house (#921): no item behind a solid wall, none that is not drawn.
import assert from "node:assert/strict";
import { test } from "node:test";
import { Group, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from "three";
import { hitAt, wallAt } from "../components/editor3d/pick.ts";
import type { FloorDrawn, HouseViewer } from "../components/editor3d/viewer.ts";
import { newFloor, type Floor, type Furniture, type Opening, type Vec2 } from "../model.ts";
import { buildFloorGeometry } from "./build.ts";
import { foldShown, NO_UPSTAIRS } from "./fold.ts";
import { itemHit, type ItemHit } from "./item-hit.ts";
import { FloorplanViewer as Viewer } from "./viewer3d.ts";

const item = (id: string, x: number, z: number, more: Partial<Furniture> = {}): Furniture => ({ id, type: "sideboard", x, z, rotation: 0, w: 1, d: 0.4, h: 0.8, variant: null, ...more }) as Furniture;
// two rooms side by side, 4 m x 4 m each, a window in a's wall at z = 0
const FLOOR: Floor = {
  ...newFloor("f", "", 0),
  height: 2.5,
  cut_height: 1.1,
  rooms: ([[[0, 0], [4, 0], [4, 4], [0, 4]], [[4, 0], [8, 0], [8, 4], [4, 4]]] as Vec2[][]).map((points, i) => ({ id: "ab"[i]!, name: "", area_id: null, points, floor_material: "wood" })),
  openings: [{ id: "win", type: "window", room_id: "a", edge: 0, offset: 3, width: 1, height: 1.2, sill: 0.9, hinge: "left", swing: "in" } as unknown as Opening],
  furniture: [item("desk", 6, 2), item("chest", 1.5, 2), item("picture", 3.92, 1, { type: "shelf", rotation: 90, w: 0.6, d: 0.04, h: 0.6, mount_y: 1.4 })],
};
const geo = buildFloorGeometry(FLOOR, 0.24, 0.12);

/** A press along a ray in the house as it is drawn: the viewer's own hit test, with the floor's real geometry. */
function press(from: number[], to: number[], look: { cut?: boolean; glass?: number; lamp?: Mesh } = {}) {
  const group = new Group();
  const wallMesh = new Mesh(geo.walls, new MeshBasicMaterial());
  const none = () => Object.assign(new Mesh(), { visible: false });
  const lampMesh = look.lamp ?? none();
  group.add(wallMesh, lampMesh);
  group.updateMatrixWorld(true);
  const fv = {
    group, wallMesh, lampMesh, framesMesh: none(), glassMesh: none(), blindsMesh: none(), screenMesh: none(), ringMesh: none(), fridgeMesh: none(), screenPics: new Map(), rackDetail: [], racks: [],
    geo, lampTris: look.lamp ? [{ id: "light.a", start: 0, end: 99 }] : [], lampFurnTris: [], frameTris: [], glassTris: [], blindTris: [],
    mask: { standing: { value: look.cut ? 0 : 0xffff | NO_UPSTAIRS }, glass: { value: look.glass ?? 0 } },
  } as unknown as FloorDrawn;
  let rays = 0;
  const v = {
    wallMode: look.cut ? "cut" : "auto",
    live: { pickables: () => [] }, models: {},
    floorMap: new Map([["f", fv]]),
    activeFloors: () => [fv],
    furnitureNear: () => null,
    rayAt: () => {
      rays++;
      const o = new Vector3(...(from as [number, number, number]));
      return new Raycaster(o, new Vector3(...(to as [number, number, number])).sub(o).normalize());
    },
    pick: () => (look.lamp ? { entity: "light.a" } : { floorId: "f", roomId: "behind" }),
  };
  const own = Viewer.prototype as unknown as { itemAt(x: number, y: number): ItemHit<FloorDrawn> | null; furnitureAt(x: number, y: number): { id: string } | null };
  const viewer = Object.assign(v, { itemAt: own.itemAt, furnitureAt: own.furnitureAt });
  const plan = look.lamp ? { ...FLOOR, placements: [{ entity_id: "light.a" }] as never } : FLOOR;
  const hit = hitAt(viewer as unknown as HouseViewer, fv, plan, 0, 0);
  const n = rays;
  return { hit: hit && `${hit.kind} ${hit.id}`, rays: n, item: viewer.furnitureAt(0, 0)?.id ?? null, wall: wallAt(viewer as unknown as HouseViewer, fv, FLOOR, 0, 0) };
}
/** Every outer wall as glass. */
const GLASS = geo.buckets.reduce((m, n, b) => (n ? m | (1 << b) : m), 0);

test("a press on a solid wall is the wall's room's, not the item's behind it", () => {
  // from room a through the wall between the rooms at the desk in b
  const inside = press([3, 1, 2], [6, 0.5, 2]);
  assert.equal(inside.hit, "room a");
  assert.equal(inside.item, null, "no drag of it either");
  // from the garden through the outer wall at the chest
  assert.equal(press([1.5, 1, -4], [1.5, 0.5, 2]).hit, "room a");
  // and without a wall between, the desk
  assert.equal(press([5, 1.5, 3.5], [6, 0.5, 2]).hit, "furniture desk");
});

test("a wall that is glass or cut away lets the press through to what one sees", () => {
  assert.equal(press([1.5, 1, -4], [1.5, 0.5, 2], { glass: GLASS }).hit, "furniture chest");
  // over the cut walls at the desk, and through the part of the wall that is gone
  assert.equal(press([2, 3, 2], [6, 0.7, 2], { cut: true }).hit, "furniture desk");
  // the low part that stands still hides it
  assert.equal(press([3, 0.6, 2], [6, 0.5, 2], { cut: true }).hit, "room a");
  // the window's hole
  assert.equal(press([3, 1.6, -3], [3, 1.3, 0.5]).item, null);
});

test("a picture on its wall is before the wall, from its own side only", () => {
  assert.equal(press([2, 1.7, 1], [3.92, 1.7, 1]).hit, "furniture picture");
  assert.equal(press([6, 1.7, 1], [3.92, 1.7, 1]).hit, "room b");
});

test("in Cut an item that is not drawn takes no press, and the wall behind it can be painted", () => {
  const whole = press([1.5, 1.6, 1], [3.92, 1.7, 1]);
  assert.equal(whole.item, "picture");
  const cut = press([1.5, 1.6, 1], [3.92, 1.7, 1], { cut: true });
  assert.equal(cut.item, null);
  assert.equal(cut.hit, "room behind", "what the view itself finds there");
  // steeply down: through the picture's place to the low wall
  assert.equal(press([3.2, 2.9, 1], [3.95, 0.9, 1], { cut: true }).wall?.roomId, "a");
});

test("a lamp of a device hangs before the wall, and a press looks no more often than before", () => {
  const lamp = new Mesh(geo.walls.clone(), new MeshBasicMaterial());
  lamp.geometry = new Mesh(buildFloorGeometry({ ...FLOOR, id: "l", rooms: [], openings: [], furniture: [item("x", 3.2, 2, { w: 0.2, d: 0.2, h: 1.5 })] }, 0.24, 0.12).walls).geometry;
  assert.equal(press([2, 1, 2], [6, 0.9, 2], { lamp }).hit, "device light.a");
  // one look for the items and walls, one for the openings: the third one, for the room, is not needed at a wall
  assert.equal(press([3, 1, 2], [6, 0.5, 2]).rays, 2);
});

test("what the shader leaves out is left out here (fold.ts)", () => {
  const all = 0xffff;
  for (const [fold, standing, glass, shown] of [
    [-1, 0, 0, true], [-0.75, 0, 0, true], [2, all, 0, true], [2, 0, 0, false], [2, all, 4, false], [34, 0, 0, true], [34, all, 4, false], [18, 0, 0, true], [50, all, 0, false],
    [64.25, 0, 0, false], [64.25, all, 0, true], [98.25, 0, 0, true], [114.25, 0, 0, false], [114.25, all, 4, true], [80, all, 0, true], [80, all | NO_UPSTAIRS, 0, false],
    // the editor's cut view (#917): what hangs on wall 2 is there when that wall does not face the camera, the wall itself is cut
    [114.25, 1 << 18, 0, true], [114.25, 1 << 17, 0, false], [67, 1 << 18, 0, true], [67, 1 << 17, 0, false], [64, 0xfffe0000, 0, false], [2, 1 << 18, 0, false],
  ] as const) assert.equal(foldShown(fold, standing, glass), shown, `${fold} ${standing} ${glass}`);
  assert.equal(itemHit([], () => undefined, () => null), null);
});
