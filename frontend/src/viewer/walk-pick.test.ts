import assert from "node:assert/strict";
import { test } from "node:test";
import { deviceAt, tapDevice, type Picked, type PickViewer } from "./walk-pick.ts";

/** A viewer with one floor: furniture 0-9 is the lamp's shelf (no entity), 10-19 the washer (an entity). */
function viewer(hits: [mesh: string, tri: number, distance: number][]) {
  const group = {};
  const mesh = Object.fromEntries(["wall", "frames", "blinds", "floor", "lamp", "glass"].map((n) => [n, { parent: group, userData: {}, name: n }]));
  const casts = { n: 0 };
  const tapped: Picked[] = [];
  class V {
    floors = [{ group, wallMesh: mesh.wall, framesMesh: mesh.frames, blindsMesh: mesh.blinds, floorMesh: mesh.floor, frameTris: [{ id: "door", start: 0, end: 10 }, { id: "smart", start: 10, end: 20 }], geo: { furnitureTris: [{ id: "shelf", start: 0, end: 10 }, { id: "washer", start: 10, end: 20 }] } }];
    pickFurniture = new Map([["washer", "switch.washer"]]);
    pickOpenings = new Map([["smart", "binary_sensor.door"]]);
    rayAt() {
      casts.n++;
      return { intersectObjects: () => hits.map(([m, faceIndex, distance]) => ({ object: mesh[m], faceIndex, distance })) };
    }
    // as the 3D view does: the first hit with an entity, through walls and plain furniture
    pick(x: number, y: number): Picked | null {
      for (const h of (this.rayAt as (x: number, y: number) => { intersectObjects(m: unknown[]): { object: { name?: string }; faceIndex: number }[] })(x, y).intersectObjects([])) {
        const id = h.object.name === "lamp" ? (h.faceIndex < 5 ? "light.lamp" : "lamp:plain") : h.object.name === "wall" ? (h.faceIndex >= 10 && h.faceIndex < 20 ? "switch.washer" : undefined) : h.object.name === "frames" && h.faceIndex >= 10 ? "binary_sensor.door" : undefined;
        if (id) return { entity: id };
      }
      return { floorId: "f", roomId: "r" };
    }
    onTap(x: number, y: number) {
      tapped.push(this.pick(x, y)!);
    }
  }
  return { v: new V() as unknown as PickViewer, casts, tapped };
}
const WALL = 99;

test("a device in sight is found with one ray, and the viewer is as before (#767)", () => {
  const { v, casts } = viewer([["glass", 1, 1], ["lamp", 1, 2], ["wall", WALL, 3]]);
  assert.deepEqual(deviceAt(v, 5, 5), { entity: "light.lamp" });
  assert.equal(casts.n, 1);
  assert.ok(!Object.hasOwn(v, "rayAt") && !Object.hasOwn(v, "pick"));
});

test("a device behind a wall, a shut door, a blind or the floor is not hit (#767)", () => {
  for (const front of ["wall", "frames", "blinds", "floor"]) assert.equal(deviceAt(viewer([[front, front === "wall" ? WALL : 1, 1], ["lamp", 1, 1.4]]).v, 0, 0), null, front);
});

test("a lamp on a shelf counts, one behind the wardrobe does not (#767)", () => {
  assert.deepEqual(deviceAt(viewer([["wall", 1, 1], ["lamp", 1, 1.3]]).v, 0, 0), { entity: "light.lamp" });
  assert.equal(deviceAt(viewer([["wall", 1, 1], ["lamp", 1, 2]]).v, 0, 0), null);
});

test("linked furniture and doors are devices; a lamp without a light is none: one walks there (#767)", () => {
  assert.deepEqual(deviceAt(viewer([["wall", 12, 1]]).v, 0, 0), { entity: "switch.washer" });
  assert.deepEqual(deviceAt(viewer([["frames", 12, 1]]).v, 0, 0), { entity: "binary_sensor.door" });
  assert.equal(deviceAt(viewer([["lamp", 7, 1]]).v, 0, 0), null);
  assert.equal(deviceAt(viewer([]).v, 0, 0), null);
});

test("the tap is the 3D view's own, without a second ray (#767)", () => {
  const { v, casts, tapped } = viewer([["lamp", 1, 2]]);
  tapDevice(v, deviceAt(v, 5, 5)!, 5, 5);
  assert.deepEqual(tapped, [{ entity: "light.lamp" }]);
  assert.equal(casts.n, 1);
  assert.ok(!Object.hasOwn(v, "pick"));
});
