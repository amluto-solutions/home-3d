import assert from "node:assert/strict";
import { test } from "node:test";
import { pointInPolygon, type Vec2 } from "../model.ts";
import { cleaningPath, crossesOutline, lawnFor, mowerMode, stepRobot, type RobotInfo, type RobotMotion } from "./robot.ts";

const room: Vec2[] = [[0, 0], [4, 0], [4, 3], [0, 3]];

test("a cleaning path runs in lanes along the longer side and stays inside the room", () => {
  const path = cleaningPath(room);
  assert.ok(path.length >= 16);
  for (const p of path) assert.ok(pointInPolygon(p, room));
  // lanes run along x (the longer side): consecutive points of a lane share their z
  assert.equal(path[0][1], path[1][1]);
  // back and forth
  assert.ok(path[1][0] > path[0][0]);
  assert.ok(path[3][0] < path[2][0]);
});

test("an L-shaped room keeps the robot out of the missing corner", () => {
  const l: Vec2[] = [[0, 0], [4, 0], [4, 2], [2, 2], [2, 4], [0, 4]];
  for (const p of cleaningPath(l)) assert.ok(pointInPolygon(p, l));
});

test("the robot turns before it drives and drives home when returning", () => {
  const info: RobotInfo = { id: "r", floorId: "f", rest: [0, 0], restHeading: 0, mode: "returning", room };
  const m: RobotMotion = { pos: [2, 0], heading: 0, path: [], next: 0 };
  // facing +z, the dock lies at -x: first it only turns
  stepRobot(m, info, 0.1);
  assert.deepEqual(m.pos, [2, 0]);
  for (let i = 0; i < 400 && stepRobot(m, info, 0.05); i++);
  assert.ok(Math.hypot(m.pos[0], m.pos[1]) < 0.03);
  assert.ok(Math.abs(m.heading) < 0.05);
  // resting robots do not move
  assert.equal(stepRobot(m, { ...info, mode: "idle" }, 0.1), false);
});

test("the lanes keep clear of furniture and never cross it between lanes", () => {
  const box: [number, number][] = [[0, 0], [5, 0], [5, 4], [0, 4]];
  // a wardrobe along the bottom wall, a sofa in the middle of the room
  const wardrobe: [number, number][] = [[0, 0], [2, 0], [2, 0.6], [0, 0.6]];
  const sofa: [number, number][] = [[2, 1.8], [4, 1.8], [4, 2.7], [2, 2.7]];
  const path = cleaningPath(box, 0.32, 0.22, [wardrobe, sofa]);
  assert.ok(path.length >= 4);
  const inAny = (p: [number, number]) => [wardrobe, sofa].some((o) => pointInPolygon(p, o));
  for (let i = 1; i < path.length; i++) {
    const [a, b] = [path[i - 1], path[i]];
    for (let t = 0; t <= 1; t += 0.02) assert.ok(!inAny([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]), `segment ${i} crosses furniture`);
  }
});

test("the way to the first lane across the notch of a U-shaped room crosses a wall; along an arm, or off the dock at a wall, it does not (#521)", () => {
  const u: Vec2[] = [[0, 0], [2, 0], [2, 3], [4, 3], [4, 0], [6, 0], [6, 4], [0, 4]];
  assert.equal(crossesOutline(u, [1, 1], [5, 1]), true);
  assert.equal(crossesOutline(u, [1, 1], [1, 3.5]), false);
  assert.equal(crossesOutline(u, [1, 3.5], [5, 3.5]), false);
  // a dock standing right at the wall: the robot drives off it, it does not jump
  assert.equal(crossesOutline(u, [0, 2], [1, 3.5]), false);
  assert.equal(crossesOutline(u, [1, 0], [1, 2]), false);
});

test("a robot mower follows its lawn_mower entity: mowing, returning, docked, paused, error (#605)", () => {
  assert.equal(mowerMode("mowing"), "cleaning");
  assert.equal(mowerMode("returning"), "returning");
  assert.equal(mowerMode("docked"), "docked");
  assert.equal(mowerMode(undefined), "docked");
  assert.equal(mowerMode("paused"), "idle");
  assert.equal(mowerMode("error"), "error");
  assert.equal(mowerMode("unavailable"), "idle");
});

test("a robot mower mows the lawn its dock stands on or next to, in lanes around a pond, and drives home (#605)", () => {
  const lawn: Vec2[] = [[0, 0], [8, 0], [8, 6], [0, 6]];
  const far: Vec2[] = [[20, 0], [24, 0], [24, 4], [20, 4]];
  // on the lawn, at its edge (the dock on the patio 1 m away), and too far from any lawn
  assert.equal(lawnFor([2, 2], [far, lawn]), lawn);
  assert.equal(lawnFor([4, -1], [far, lawn]), lawn);
  assert.equal(lawnFor([12, 12], [far, lawn]), null);
  const pond: Vec2[] = [[3, 2], [5, 2], [5, 4], [3, 4]];
  const path = cleaningPath(lawn, 0.32, 0.22, [pond]);
  assert.ok(path.length >= 20);
  for (const p of path) assert.ok(pointInPolygon(p, lawn) && !pointInPolygon(p, pond));
  // it mows along its lanes, then goes back to the dock when Home Assistant says it returns
  const info: RobotInfo = { id: "m", floorId: "f", rest: [0.5, 0.5], restHeading: 0, mode: mowerMode("mowing"), room: lawn, obstacles: [pond] };
  const m: RobotMotion = { pos: [0.5, 0.5], heading: 0, path, next: 0 };
  for (let i = 0; i < 200; i++) stepRobot(m, info, 0.1);
  assert.ok(Math.hypot(m.pos[0] - 0.5, m.pos[1] - 0.5) > 0.5, "it drove off");
  for (let i = 0; i < 4000 && stepRobot(m, { ...info, mode: mowerMode("returning") }, 0.1); i++);
  assert.ok(Math.hypot(m.pos[0] - 0.5, m.pos[1] - 0.5) < 0.03, "home again");
  // paused: it stops where it is
  m.pos = [3, 1];
  assert.equal(stepRobot(m, { ...info, mode: mowerMode("paused") }, 0.1), false);
  assert.deepEqual(m.pos, [3, 1]);
});

test("a table on the lawn does not cut the mower off from the lanes behind it (#611)", () => {
  // the review garden: a 10 x 7 m lawn, a bistro set near the dock, a pond and a bed further back
  const lawn: Vec2[] = [[0, 0], [10, 0], [10, 7], [0, 7]];
  const dock: Vec2[] = [[4.72, 0.06], [5.28, 0.06], [5.28, 1.04], [4.72, 1.04]];
  const table: Vec2[] = [[2.48, 2.3], [3.93, 2.3], [3.93, 2.9], [2.48, 2.9]];
  const pond: Vec2[] = [[6, 2], [8.2, 2.2], [8.4, 4.4], [6.2, 4.6]];
  const bed: Vec2[] = [[1, 5], [3, 5], [3, 6.4], [1, 6.4]];
  const obstacles = [dock, table, pond, bed];
  const path = cleaningPath(lawn, 0.32, 0.22, obstacles);
  // it reaches the back of the lawn, not only the strip in front of the table
  assert.ok(Math.max(...path.map((p) => p[1])) > 6.5, "lanes at the back of the lawn");
  assert.ok(path.length >= 30, `${path.length} points`);
  // and every stretch it drives stays on the lawn and off the table, pond, bed and dock
  for (let i = 1; i < path.length; i++) {
    const [a, b] = [path[i - 1], path[i]];
    for (let t = 0; t <= 1; t += 0.02) {
      const p: Vec2 = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      assert.ok(pointInPolygon(p, lawn) && !obstacles.some((o) => pointInPolygon(p, o)), `stretch ${i} at ${p}`);
    }
  }
});
