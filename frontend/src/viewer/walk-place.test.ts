import assert from "node:assert/strict";
import { test } from "node:test";
import { emptyBuilding, newFloor, type Building, type Floor, type Furniture, type Vec2 } from "../model.ts";
import { FloorMap } from "./walk.ts";
import { WalkCamera } from "./walk-camera.ts";
import { fakeSurface, fakeViewer, frames, rect } from "./walk.fixture.ts";
import { placeAt } from "./walk-place.ts";

const item = (type: string, x: number, z: number, w: number, d: number, h: number, more: Partial<Furniture> = {}) => ({ id: `${type}${x}`, type, x, z, rotation: 0, w, d, h, ...more }) as Furniture;
const floorOf = (rooms: Floor["rooms"], furniture: Furniture[] = []): Floor => ({ ...newFloor("f", "F", 0), rooms, furniture });
const mapOf = (floor: Floor) => new FloorMap({ ...emptyBuilding(), floors: [floor] }, floor);
/** How far one sees over the floor before a wall or one of these boxes (axis-aligned). */
const view = (map: FloorMap, p: Vec2, yaw: number, tall: Furniture[] = []) => {
  const [dx, dz] = [Math.cos(yaw), Math.sin(yaw)];
  for (let t = 0; t < 9; t += 0.05) {
    const q: Vec2 = [p[0] + dx * t, p[1] + dz * t];
    if (map.blocked(q, 0.01) || tall.some((f) => Math.abs(q[0] - f.x) < f.w / 2 && Math.abs(q[1] - f.z) < f.d / 2)) return t;
  }
  return 9;
};

test("in a small room one looks along it, away from the wall one stood at (#769)", () => {
  // 2 m by 2.4 m: a bathroom
  const map = mapOf(floorOf([rect("bath", 0, 0, 2, 2.4)]));
  const near: Vec2 = [1, 0.5];
  const { p, yaw } = placeAt(map, near, { wish: -Math.PI / 2 });
  assert.ok(map.roomAt(p) && Math.hypot(p[0] - near[0], p[1] - near[1]) < 0.8, `${p}`);
  assert.ok(view(map, p, yaw) >= 1.4, `free view ${view(map, p, yaw)} at ${yaw}`);
  assert.ok(Math.sin(yaw) > 0, "away from the wall one stood at");
  // smaller than the view one wants (a store room): the best it has, and no error
  const store = mapOf(floorOf([rect("store", 0, 0, 1, 1.2)]));
  const best = placeAt(store, [0.5, 0.6]);
  assert.ok(store.roomAt(best.p) && view(store, best.p, best.yaw) > 0.4);
});

test("in a long room one looks down its length, whichever way one came (#769)", () => {
  const map = mapOf(floorOf([rect("hall", 0, 0, 1.6, 8)]));
  for (const wish of [null, 0, Math.PI / 2, -Math.PI / 2, Math.PI]) {
    const { p, yaw } = placeAt(map, [0.8, 1], { wish });
    assert.ok(p[1] < 1.4, `from its end: ${p}`);
    assert.ok(Math.sin(yaw) > 0.9 && view(map, p, yaw) > 5, `wish ${wish}: ${yaw}`);
  }
  // in its middle both ways are alike: the one nearer to the look one had
  assert.ok(Math.sin(placeAt(map, [0.8, 4], { wish: 1.2 }).yaw) > 0.9);
  assert.ok(Math.sin(placeAt(map, [0.8, 4], { wish: -1.2 }).yaw) < -0.9);
});

test("in a furnished room tall things stand in the view, low ones do not, and one steps aside for it (#769)", () => {
  const wardrobe = item("wardrobe", 2, 1.7, 4, 0.6, 2);
  const lamp = item("lamp_floor", 2, 3, 0.4, 0.4, 1.7);
  const bed = item("bed_double", 1, 5, 1.6, 2, 0.5);
  const map = mapOf(floorOf([rect("r", 0, 0, 4, 6)], [wardrobe, lamp, bed]));
  // between the wall and the wardrobe across the room: one looks along the gap, not at its doors
  const gap = placeAt(map, [0.6, 0.8], { wish: Math.PI / 2 });
  assert.ok(view(map, gap.p, gap.yaw, [wardrobe, lamp]) >= 1.4, `${gap.p} ${gap.yaw}`);
  // in the lamp: beside it, and not with the nose at its shade
  const aside = placeAt(map, [2, 3], { wish: -Math.PI / 2 });
  assert.ok(Math.hypot(aside.p[0] - 2, aside.p[1] - 3) > 0.4 && view(map, aside.p, aside.yaw, [wardrobe, lamp]) >= 1.4, `${aside.p} ${aside.yaw}`);
  // over the low bed one can look
  const over = placeAt(map, [1, 3.4], { wish: Math.PI / 2 });
  assert.ok(Math.sin(over.yaw) > 0, `${over.yaw}`);
  // on a rug and below a ceiling lamp one can stand
  const hung = mapOf(floorOf([rect("r", 0, 0, 4, 6)], [item("rug", 2, 3, 2, 3, 0.02), item("lamp_ceiling", 2, 3, 0.4, 0.4, 0.1, { mount_y: 2.4 })]));
  assert.ok(!hung.blocked(placeAt(hung, [2, 3]).p, 0.25));
});

test("a walk starts with a free view too: the chosen room or the largest (#765)", () => {
  const fridge = item("kitchen_tall", 2, 1.2, 2.4, 0.7, 2);
  const floor = floorOf([rect("kitchen", 0, 0, 4, 3), rect("small", 4, 0, 6, 3)], [fridge]);
  const b: Building = { ...emptyBuilding(), floors: [floor] };
  for (const room of [undefined, floor.rooms[1]]) {
    const walk = new WalkCamera(fakeViewer() as never, new FloorMap(b, floor), fakeSurface(), { onRoom: () => {}, room });
    const p: Vec2 = [walk.state.x, walk.state.z];
    assert.equal(walk.map.roomAt(p)?.id, room ? "small" : "kitchen");
    assert.ok(view(walk.map, p, walk.state.yaw, [fridge]) >= 1.4, `${p} ${walk.state.yaw}`);
    walk.dispose();
  }
});

test("on the way to another floor the view turns softly into the room there, the short way (#769)", () => {
  const down = { ...floorOf([rect("a", 0, 0, 8, 3)]), id: "a" };
  const up = { ...floorOf([rect("b", 0, 0, 8, 3)]), id: "b", elevation: 2.75 };
  const b: Building = { ...emptyBuilding(), floors: [down, up] };
  const walk = new WalkCamera(fakeViewer() as never, new FloorMap(b, down), fakeSurface(), { onRoom: () => {}, start: { x: 7, z: 1.5, yaw: 0.1, pitch: 0 } });
  walk.changeFloor(1);
  const turns: number[] = [];
  for (let i = 0; i < 90; i++) {
    const before = walk.state.yaw;
    frames(1);
    turns.push(walk.state.yaw - before);
  }
  assert.ok(Math.cos(walk.state.yaw) < -0.9, `into the room (${walk.state.yaw})`);
  assert.ok(Math.abs(turns.reduce((s, v) => s + v, 0)) <= Math.PI + 1e-6, "not the long way round");
  assert.ok(Math.abs(turns[0]) < 0.01 && turns.every((v) => Math.abs(v) < 0.11), "from rest to rest, no jump");
  assert.equal(walk.map.floor.id, "b");
  walk.dispose();
});

test("one sees the room, not a near corner: in the middle of the picture and beside it (#769)", () => {
  // a bedroom of 4.4 m by 4.5 m, its bed in the way; one comes from below near a corner, from any side
  const bed = item("bed_double", 1.4, 2.2, 2, 1.5, 0.95);
  const wardrobe = item("wardrobe", 1.6, 0.35, 1.6, 0.6, 2);
  const floor = floorOf([rect("bed", 0, 0, 4.4, 4.5)], [bed, wardrobe]);
  const map = mapOf(floor);
  for (const from of [[0.5, 4], [4, 0.5], [4, 4], [2.2, 2.2], [1.6, 0.4]] as Vec2[])
    for (const wish of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
      const { p, yaw } = placeAt(map, from, { wish });
      const [left, ahead, right] = [-0.4, 0, 0.4].map((d) => view(map, p, yaw + d, [wardrobe]));
      assert.ok(ahead > 2.5 && left > 1.5 && right > 1.5, `${from} ${wish} -> ${p} ${yaw}: ${[left, ahead, right]}`);
      assert.ok(Math.hypot(p[0] - from[0], p[1] - from[1]) <= 2.3, `near: ${from} -> ${p}`);
    }
});

test("one does not stand at a door, where its open leaf would fill the picture (#769)", () => {
  const door = { id: "d", room_id: "r", edge: 1, offset: 1, width: 0.9, type: "door" as const, sill: 0, height: 2.1, hinge: "left" as const, leaves: 1 as const, swing: "in" as const, cover: null, contact: null, contact2: null, tilt: null };
  const floor = { ...floorOf([rect("r", 0, 0, 4, 4.5)]), openings: [door] };
  const map = mapOf(floor);
  assert.equal(map.doors.length, 1);
  for (const from of [[3.6, 0.9], [3, 1.5], [2, 2]] as Vec2[]) {
    const { p } = placeAt(map, from);
    assert.ok(Math.hypot(p[0] - 4, p[1] - 1) >= 1.1, `${from} -> ${p}`);
  }
});
