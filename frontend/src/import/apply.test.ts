// Putting an imported plan into the home (#615): counts, the size check and scale fix, fresh ids, new floors, an
// addition to a floor and a new home.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { emptyBuilding, newFloor, type Building, type Floor } from "../model.ts";
import { buildPlan } from "./builder.ts";
import { readSimple } from "./simple.ts";
import { AI_PROMPT } from "./ai-prompt.ts";
import { addFloors, addToFloor, asNewHome, floorUsed, homeNameOf, importStats, planExtent, scaleRaw, sizeCheck, suggestScale, withNewIds } from "./apply.ts";

let n = 0;
const uid = (p: string) => `${p}_t${++n}`;

const simple = {
  format: "home3d-import",
  units: "m",
  floors: [
    {
      name: "Ground floor",
      rooms: [
        { name: "Living room", points: [[0, 0], [6, 0], [6, 4.5], [0, 4.5]] },
        { name: "Kitchen", points: [[6, 0], [10, 0], [10, 4.5], [6, 4.5]] },
      ],
      doors: [{ at: [6, 2.25], width: 0.9 }],
      windows: [{ at: [3, 0], width: 1.5, sill: 0.9 }],
      furniture: [{ type: "sofa", at: [3, 3], rotation: 180 }],
    },
    { name: "First floor", elevation: 2.8, rooms: [{ name: "Bedroom", points: [[0, 0], [10, 0], [10, 4.5], [0, 4.5]] }] },
  ],
};

const imported = (): Building => buildPlan(readSimple(simple)).building;

const square = (id: string, x0: number, z0: number, x1: number, z1: number) => ({
  id,
  name: id,
  area_id: null,
  points: [[x0, z0], [x1, z0], [x1, z1], [x0, z1]] as [number, number][],
  floor_material: "wood",
  wall_color: null,
});

function home(floors: Floor[]): Building {
  const b = emptyBuilding();
  b.floors = floors;
  return b;
}

test("the preview counts floors, rooms, doors, windows and furniture (#615)", () => {
  const s = importStats(imported());
  assert.deepEqual(s, { floors: 2, rooms: 3, walls: 0, doors: 1, windows: 1, furniture: 1 });
});

test("the size check flags a plan read in the wrong unit and suggests the scale that fixes it (#615)", () => {
  const b = imported();
  const ext = planExtent(b);
  assert.ok(ext && Math.abs(ext.w - 10) < 0.5);
  assert.equal(sizeCheck(ext), "ok");
  assert.equal(suggestScale(ext), 1);
  // the same house in millimetres read as metres: 10,000 m across
  assert.equal(sizeCheck({ w: 10000, d: 4500 }), "too_big");
  assert.equal(suggestScale({ w: 10000, d: 4500 }), 0.001);
  assert.equal(suggestScale({ w: 1000, d: 450 }), 0.01);
  // decimetres as metres is a tenth: too small
  assert.equal(sizeCheck({ w: 1, d: 0.45 }), "too_small");
  assert.equal(suggestScale({ w: 1, d: 0.45 }), 10);
  assert.equal(sizeCheck(null), "ok");
});

test("scaling the plan as read scales every length, the elevations included (#615)", () => {
  const raw = readSimple({ ...simple, units: "m" });
  const big = scaleRaw(raw, 1000);
  const small = buildPlan(scaleRaw(big, 0.001)).building;
  assert.deepEqual(importStats(small), importStats(imported()));
  assert.equal(big.floors[1].elevation, 2800);
  assert.equal(big.floors[0].openings[0].width, 900);
  assert.equal(scaleRaw(raw, 1), raw);
});

test("fresh ids keep every reference: an opening still sits in its room and wall (#615)", () => {
  const f = imported().floors[0];
  const g = withNewIds(f, uid);
  assert.notEqual(g.id, f.id);
  assert.ok(g.rooms.every((r, i) => r.id !== f.rooms[i].id));
  const ids = new Set(g.rooms.map((r) => r.id));
  assert.ok(g.openings.every((o) => ids.has(o.room_id)));
  assert.deepEqual(g.rooms.map((r) => r.points), f.rooms.map((r) => r.points));
  assert.notEqual(g.furniture[0].id, f.furniture[0].id);
});

test("new floors: an empty home takes the imported floors in place of its empty floor, keeping its HA floor (#615)", () => {
  const doc = home([{ ...newFloor("f", "Ground", 0), ha_floor: "ground" }]);
  assert.equal(floorUsed(doc.floors[0]), false);
  const { building, floorId } = addFloors(doc, imported().floors, uid);
  assert.equal(building.floors.length, 2);
  assert.deepEqual(building.floors.map((f) => f.elevation), [0, 2.8]);
  assert.equal(building.floors[0].ha_floor, "ground");
  assert.equal(building.floors[1].ha_floor, null);
  assert.equal(floorId, building.floors[0].id);
  // the home it came from is untouched
  assert.equal(doc.floors.length, 1);
});

test("new floors go on top of a home that has rooms, keeping their spacing (#615)", () => {
  const ground = { ...newFloor("f", "Ground", 0), height: 2.6, rooms: [square("r", 0, 0, 5, 5)] };
  const doc = home([ground]);
  const { building, floorId } = addFloors(doc, imported().floors, uid);
  assert.deepEqual(building.floors.map((f) => f.elevation), [0, 2.6, 5.4]);
  assert.equal(building.floors[0].id, "f");
  assert.equal(floorId, building.floors[1].id);
  assert.equal(new Set(building.floors.map((f) => f.id)).size, 3);
  // a floor name the home has already takes the file's name
  const named = home([{ ...ground, name: "Ground floor" }]);
  assert.deepEqual(addFloors(named, imported().floors, uid, "semi").building.floors.map((f) => f.name), ["Ground floor", "Ground floor (semi)", "First floor"]);
  assert.deepEqual(addFloors(named, imported().floors, uid).building.floors.map((f) => f.name), ["Ground floor", "Ground floor (2)", "First floor"]);
});

test("added to a floor: on an empty floor in place, beside what is there otherwise, ids fresh (#615)", () => {
  const plan = imported().floors[0];
  const empty = home([newFloor("f", "Ground", 0)]);
  const a = addToFloor(empty, "f", plan, uid);
  assert.equal(a.shifted, false);
  assert.equal(a.building.floors[0].rooms.length, 2);
  assert.deepEqual(a.building.floors[0].rooms[0].points, plan.rooms[0].points);
  const doc = home([{ ...newFloor("f", "Ground", 0), rooms: [square("r", 0, 0, 5, 4)] }]);
  const b = addToFloor(doc, "f", plan, uid);
  assert.equal(b.shifted, true);
  const f = b.building.floors[0];
  assert.equal(f.rooms.length, 3);
  // the imported rooms start 1 m right of the existing room, top edges level
  const minX = Math.min(...f.rooms.slice(1).flatMap((r) => r.points.map((p) => p[0])));
  const minZ = Math.min(...f.rooms.slice(1).flatMap((r) => r.points.map((p) => p[1])));
  assert.ok(Math.abs(minX - 6) < 0.3, `minX ${minX}`);
  assert.ok(Math.abs(minZ - 0) < 0.3, `minZ ${minZ}`);
  // the furniture moved with its rooms; the openings still name a room of the floor
  assert.ok(f.furniture[0].x > 6);
  const ids = new Set(f.rooms.map((r) => r.id));
  assert.ok(f.openings.every((o) => ids.has(o.room_id)));
  // importing the same file twice gives no clashing ids
  const c = addToFloor(b.building, "f", plan, uid).building.floors[0];
  assert.equal(new Set(c.rooms.map((r) => r.id)).size, c.rooms.length);
  // an unknown floor changes nothing
  assert.deepEqual(addToFloor(doc, "nope", plan, uid).building, doc);
});

test("a new home carries the whole plan with fresh ids; its name comes from the file (#615)", () => {
  const b = imported();
  const h = asNewHome(b, uid);
  assert.equal(h.floors.length, 2);
  assert.notEqual(h.floors[0].id, b.floors[0].id);
  assert.equal(homeNameOf("Our_flat.sh3d"), "Our flat");
  assert.equal(homeNameOf(".json"), "Imported home");
});

test("the AI prompt in the editor is the template of docs/ai-import.md (#615)", () => {
  const doc = readFileSync(join(import.meta.dirname, "..", "..", "..", "docs", "ai-import.md"), "utf8");
  const template = doc.match(/```text\n([\s\S]*?)```/)?.[1];
  assert.equal(AI_PROMPT, template);
});
