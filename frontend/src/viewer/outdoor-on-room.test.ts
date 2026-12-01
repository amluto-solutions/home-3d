import assert from "node:assert/strict";
import { test } from "node:test";
import type { Floor, OutdoorArea, Room } from "../model.ts";
import { newFloor, OUTDOOR_TOP } from "../model.ts";
import { buildFloorGeometry } from "./build.ts";

// Ported from NeonPlan 3D 4.0.4 (MIT, Mastershort).
const garden: Room = { id: "g", name: "Garden", area_id: null, floor_material: "wood", points: [[0, 0], [6, 0], [6, 4], [0, 4]] };
// lifted from the ground (-0.2 m) to the room's floor: the lawn lies millimetres above it
const lawn: OutdoorArea = { id: "l", type: "lawn", offset: 0.2, points: [[1, 1], [5, 1], [5, 3], [1, 3]] };
const floorWith = (outdoor: OutdoorArea[]): Floor => ({ ...newFloor("eg", "Ground", 0), rooms: [garden], outdoor });

/** The heights of the floor mesh's triangles that come after the rooms' own. */
function tops(floor: Floor): number[] {
  const geo = buildFloorGeometry(floor, 0.24, 0.12);
  const at = geo.floor.getAttribute("position");
  const ys: number[] = [];
  for (let v = geo.areaTops * 3; v < at.count; v++) ys.push(at.getY(v));
  return ys;
}

test("a lawn on a room's floor puts its top into the floor mesh too, after every room's triangles (#566)", () => {
  const ys = tops(floorWith([lawn]));
  assert.equal(ys.length, 6, "two triangles for the lawn");
  for (const y of ys) assert.ok(Math.abs(y - (OUTDOOR_TOP.lawn + 0.0005)) < 1e-6, `top at ${y}`);
  const geo = buildFloorGeometry(floorWith([lawn]), 0.24, 0.12);
  for (const r of geo.roomTris) assert.ok(r.end <= geo.areaTops, "no room's range reaches into the tops");
});

test("an area beside the house, a standing, a sloped or a low one puts no second top (#566)", () => {
  const beside: OutdoorArea = { ...lawn, points: [[10, 0], [14, 0], [14, 4], [10, 4]] };
  assert.equal(tops(floorWith([beside])).length, 0);
  assert.equal(tops(floorWith([{ ...lawn, type: "hedge" }])).length, 0);
  assert.equal(tops(floorWith([{ ...lawn, slope: 0.3, slope_dir: "z" }])).length, 0);
  // left on the ground, under the room's slab
  assert.equal(tops(floorWith([{ ...lawn, offset: 0 }])).length, 0);
});
