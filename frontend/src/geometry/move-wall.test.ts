import assert from "node:assert/strict";
import { test } from "node:test";
import { newFloor, type Floor, type Opening, type Room, type Vec2 } from "../model.ts";
import { generateWalls } from "./walls.ts";
import { pullWall } from "./move-wall.ts";

const box = (id: string, x0: number, z0: number, x1: number, z1: number): Room => ({ id, name: id, area_id: null, points: [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], floor_material: "wood" }) as Room;
const door = (id: string, room_id: string, edge: number, offset: number): Opening => ({ id, room_id, edge, offset, width: 0.8, type: "door", sill: 0, height: 2 }) as Opening;
const floorOf = (rooms: Room[], openings: Opening[] = []): Floor => ({ ...newFloor("f", "F", 0), rooms, openings });
const pts = (f: { rooms: Room[] }, id: string) => f.rooms.find((r) => r.id === id)!.points;
const off = (f: { openings: Opening[] }, id: string) => f.openings.find((o) => o.id === id)!;
const at = (r: Room, o: Opening): Vec2 => {
  const a = r.points[o.edge];
  const b = r.points[(o.edge + 1) % r.points.length];
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
  return [a[0] + ((b[0] - a[0]) / l) * o.offset, a[1] + ((b[1] - a[1]) / l) * o.offset].map((v) => Math.round(v * 1000) / 1000) as Vec2;
};
/** How far along x (or z) a pull goes, whatever way the wall's normal points. */
const by = (p: { normal: Vec2 }, dx: number, dz = 0) => dx * p.normal[0] + dz * p.normal[1];

test("a wall between two rooms moves in parallel: one gets wider, the other narrower, its door goes with it (#834)", () => {
  const floor = floorOf([box("a", 0, 0, 4, 3), box("b", 4, 0, 7, 3)], [door("shared", "a", 1, 1), door("top", "b", 0, 2), door("low", "a", 2, 1)]);
  const kept = structuredClone(floor);
  const p = pullWall(floor, "a", 1)!;
  const next = p.step(by(p, 0.5))!;
  assert.deepEqual(pts(next, "a"), [[0, 0], [4.5, 0], [4.5, 3], [0, 3]]);
  assert.deepEqual(pts(next, "b"), [[4.5, 0], [7, 0], [7, 3], [4.5, 3]]);
  const [a, b] = next.rooms;
  assert.deepEqual(at(a, off(next, "shared")), [4.5, 1], "the door in the wall goes with it");
  assert.deepEqual(at(b, off(next, "top")), [6, 0], "a door in a wall beside it stays where it is");
  assert.deepEqual(at(a, off(next, "low")), [3, 3]);
  assert.deepEqual(floor, kept, "the floor given is not changed");
  assert.deepEqual([...p.rooms].sort(), ["a", "b"]);
});

test("a longer room across the wall gets a step, no slanting wall (#834)", () => {
  // two rooms over one long hall
  const floor = floorOf([box("a", 0, 0, 3, 3), box("b", 3, 0, 6, 3), box("hall", 0, 3, 6, 5)], [door("d", "hall", 0, 4.5)]);
  const p = pullWall(floor, "a", 2)!;
  const next = p.step(by(p, 0, 0.5))!;
  assert.deepEqual(pts(next, "a"), [[0, 0], [3, 0], [3, 3.5], [0, 3.5]]);
  assert.deepEqual(pts(next, "b"), pts(floor, "b"), "the room beside it stays");
  assert.deepEqual(pts(next, "hall"), [[0, 3.5], [3, 3.5], [3, 3], [6, 3], [6, 5], [0, 5]]);
  const hall = next.rooms[2];
  assert.deepEqual(at(hall, off(next, "d")), [4.5, 3], "its door stays in the part that did not move");
  assert.equal(generateWalls(next.rooms, { exterior: 0.24, interior: 0.12 }, []).warnings.length, 0);
});

test("the long hall's own wall takes the rooms behind it along (#834)", () => {
  const floor = floorOf([box("a", 0, 0, 3, 3), box("b", 3, 0, 6, 3), box("hall", 0, 3, 6, 5)]);
  const p = pullWall(floor, "hall", 0)!;
  const next = p.step(by(p, 0, -0.4))!;
  assert.deepEqual([pts(next, "a")[2], pts(next, "b")[2], pts(next, "hall")[0]], [[3, 2.6], [6, 2.6], [0, 2.6]]);
});

test("a wall split by corners in line moves as one; a slanting wall beside it keeps its direction (#834)", () => {
  const split = floorOf([{ ...box("a", 0, 0, 4, 3), points: [[0, 0], [2, 0], [4, 0], [4, 3], [0, 3]] } as Room]);
  const p = pullWall(split, "a", 0)!;
  assert.deepEqual(pts(p.step(by(p, 0, -1))!, "a"), [[0, -1], [2, -1], [4, -1], [4, 3], [0, 3]]);

  const slant = floorOf([{ ...box("a", 0, 0, 4, 4), points: [[0, 0], [4, 0], [8, 4], [0, 4]] } as Room]);
  const q = pullWall(slant, "a", 2)!;
  assert.deepEqual(pts(q.step(by(q, 0, -1))!, "a"), [[0, 0], [4, 0], [7, 3], [0, 3]]);
});

test("a wall stops before it closes a room or takes a door out of the wall beside it (#834)", () => {
  const floor = floorOf([box("a", 0, 0, 4, 3), box("b", 4, 0, 6, 3)], [door("d", "b", 0, 1.4)]);
  const p = pullWall(floor, "a", 1)!;
  const far = p.step(by(p, 5))!;
  // the door from 5.0 to 5.8 m stays inside its wall
  assert.ok(pts(far, "a")[1][0] <= 5 && pts(far, "a")[1][0] > 4.9, String(pts(far, "a")[1][0]));
  const back = p.step(by(p, -9))!;
  assert.ok(pts(back, "a")[1][0] >= 0.2 && pts(back, "a")[1][0] < 0.3);
});

test("the wall keeps to the grid and to other walls in line; a free wall that ends at it follows (#834)", () => {
  const floor = { ...floorOf([box("a", 0, 0, 4, 3), box("c", 0, 5, 4.63, 8)]), walls: [{ id: "w", a: [4, 1], b: [5, 1] }] } as unknown as Floor;
  const p = pullWall(floor, "a", 1)!;
  const sign = by(p, 1);
  assert.equal(p.snap(0.23 * sign, 0.05, 0.1) * sign, 0.25);
  assert.equal(p.snap(0.6 * sign, 0.05, 0.1) * sign, 0.63);
  assert.deepEqual(p.step(0.5 * sign)!.walls![0].a, [4.5, 1]);
  assert.equal(pullWall(floor, "none", 0), null);
});
