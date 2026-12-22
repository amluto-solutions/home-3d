// "Find the rooms" in the editor (#716): the proposal is looked at first, some rooms are left, one Undo takes the rest
// back, and rooms drawn already stay as they are. The search itself: find-rooms/find-rooms.test.ts.

import assert from "node:assert/strict";
import { test } from "node:test";
import { makeEditor, square } from "./editor-harness.ts";
import { startFindRooms } from "./editor/find-rooms.ts";
import type { Room, Vec2 } from "../model.ts";

const rect = (x0: number, z0: number, x1: number, z1: number): Vec2[] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];

/** A floor with a 6 × 4 m picture at the origin and a proposal of two rooms over it (100 px a metre). */
async function proposed(rooms: Room[] = [], result: object = {}) {
  const ed = await makeEditor(rooms);
  ed._doc.floors[0].background = { image_id: "img", x: 0, z: 0, width: 6, opacity: 0.5, rotation: 1.5 };
  ed._images = { img: { url: "data:", aspect: 4 / 6 } };
  ed.bgPicture = () => new Promise(() => {});
  startFindRooms(ed as never);
  ed._find.result = { rooms: [rect(-3, -2, 0, 2), rect(0, -2, 3, 2)], lean: 0, taken: 0, inner: 0.1, outer: 0.3, ...result };
  ed._find.stage = { at: "found" };
  return ed;
}

test("the rooms are added in one step: Undo takes them back, a room left out is not there", async () => {
  const ed = await proposed();
  const before = structuredClone(ed._doc);
  assert.equal(ed._doc.floors[0].rooms.length, 0, "a proposal changes nothing");
  // a tap leaves a room out, a pull over it only moves the plan
  ed.press(400, 200);
  ed.release(400, 200);
  ed.press(100, 200);
  ed.move(180, 200);
  ed.release(180, 200);
  ed._find.add();
  const [room, ...more] = ed._doc.floors[0].rooms;
  assert.equal(more.length, 0);
  assert.deepEqual(room.points, rect(0, 0, 3, 4));
  assert.equal(room.name, "Room 1");
  assert.equal(ed._doc.settings.wall_interior, 0.1);
  assert.equal(ed._doc.settings.wall_exterior, 0.3);
  assert.equal(ed._find, null);
  ed.undo();
  assert.deepEqual(ed._doc, before);
});

test("a picture that leans is turned straight in the same step; until then the proposal leans with it", async () => {
  const ed = await proposed([], { lean: 1.5 });
  const shown = ed._find.shown()[0];
  assert.ok(Math.abs(shown[1][1] - shown[0][1]) > 0.05);
  ed._find.add();
  assert.equal(ed._doc.floors[0].background.rotation, 0);
  assert.deepEqual(ed._doc.floors[0].rooms[0].points, rect(0, 0, 3, 4));
  ed.undo();
  assert.equal(ed._doc.floors[0].background.rotation, 1.5);
  assert.equal(ed._doc.floors[0].rooms.length, 0);
});

test("rooms drawn already, and the walls of a home that has rooms, stay as they are", async () => {
  const mine = square("mine", 10, 0, 14, 4);
  const ed = await proposed([mine]);
  const walls = [ed._doc.settings.wall_interior, ed._doc.settings.wall_exterior];
  ed._find.add();
  assert.deepEqual(ed._doc.floors[0].rooms[0], mine);
  assert.deepEqual(ed._doc.floors[0].rooms.map((r: Room) => r.name), ["mine", "Room 2", "Room 3"]);
  assert.deepEqual([ed._doc.settings.wall_interior, ed._doc.settings.wall_exterior], walls);
});

test("the proposal goes when the floor, the picture's scale or the tool is another, and moves with the picture", async () => {
  const ed = await proposed();
  const bg = ed._doc.floors[0].background;
  ed.updateFloor({ background: { ...bg, x: 1 } });
  assert.equal(ed._find.live, true);
  assert.deepEqual(ed._find.shown()[0][0], [1, 0]);
  ed._tool = "room";
  assert.equal(ed._find.live, false);
  ed._tool = "select";
  ed.updateFloor({ background: { ...bg, width: 7 } });
  assert.equal(ed._find.live, false);
  ed._find.add();
  assert.equal(ed._doc.floors[0].rooms.length, 0);
});

test("a picture whose width nobody has set is asked about first", async () => {
  const ed = await makeEditor([]);
  ed._doc.floors[0].background = { image_id: "img", x: 0, z: 0, width: 12, opacity: 0.5 };
  ed._images = { img: { url: "data:", aspect: 1 } };
  let read = 0;
  ed.bgPicture = () => (read++, new Promise(() => {}));
  startFindRooms(ed as never);
  assert.equal(ed._find.stage.at, "scale");
  assert.equal(read, 0);
  void ed._find.search();
  assert.equal(ed._find.stage.at, "busy");
  ed._find.end();
  assert.equal(ed._find, null);
});
