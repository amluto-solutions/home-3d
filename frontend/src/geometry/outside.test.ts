import assert from "node:assert/strict";
import { test } from "node:test";
import { newFloor, type Floor, type Opening } from "../model.ts";
import { leadsOutside } from "./outside.ts";

const room = (id: string, x0: number, x1: number, z1 = 3) => ({ id, name: id, area_id: null, points: [[x0, 0], [x1, 0], [x1, z1], [x0, z1]] });
const floor = { ...newFloor("g", "Ground", 0), rooms: [room("hall", 0, 4), room("cupboard", 4, 4.3), room("lounge", 4.3, 8)], walls: [{ id: "split", a: [2, 0], b: [2, 3] }, { id: "front", a: [0, 0], b: [4, 0] }] } as never as Floor;
const opening = (o: Partial<Opening>) => ({ id: "o", room_id: "hall", edge: 0, offset: 1.5, width: 0.9, height: 2, sill: 0, type: "door", ...o }) as Opening;

test("a door leads outside when no other room is behind it (#679)", () => {
  assert.equal(leadsOutside(floor, opening({})), true);
  assert.equal(leadsOutside(floor, opening({ edge: 1 })), false, "a shallow cupboard is a room too");
  assert.equal(leadsOutside(floor, opening({ room_id: "lounge", edge: 3 })), false);
  assert.equal(leadsOutside(floor, opening({ room_id: "cupboard", offset: 0.15 })), true);
  assert.equal(leadsOutside(floor, opening({ edge: 1, style: "front" as never })), true, "a front door onto a porch");
  assert.equal(leadsOutside(floor, opening({ edge: 1, type: "garage" })), true);
});

test("a wall drawn on its own: inside a room it is an inner wall, along the house's front an outer one (#679)", () => {
  assert.equal(leadsOutside(floor, opening({ wall: "split" })), false);
  assert.equal(leadsOutside(floor, opening({ wall: "front" })), true);
});
