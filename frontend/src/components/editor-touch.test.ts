// A finger on the plan (#834): one finger moves the plan, two zoom it, a tap chooses, only the chosen thing can be changed.

import assert from "node:assert/strict";
import { test } from "node:test";
import type { Furniture, Opening } from "../model.ts";
import { itemsAt } from "../geometry/pick.ts";
import { makeEditor, planEl, square, type PressOptions, type TestEditor } from "./editor-harness.ts";
import { LIFT_MS } from "./editor/touch.ts";

const item = (id: string, x: number, z: number, w = 1, d = 1, type = "sofa"): Furniture => ({ id, type, x, z, rotation: 0, w, d, h: 0.8, variant: null }) as Furniture;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** A finger with the events a browser sends. */
function finger(el: TestEditor, id = 1) {
  const plan = el.renderRoot.querySelector("svg");
  const ev = (type: string, x: number, y: number, target: Element) => ({ type, clientX: x, clientY: y, button: 0, detail: 0, pointerId: id, pointerType: "touch", altKey: false, shiftKey: false, ctrlKey: false, metaKey: false, target, currentTarget: plan, preventDefault() {}, stopPropagation() {} });
  const f = {
    down: (x: number, y: number, target = planEl()) => el.onPointerDown(ev("pointerdown", x, y, target)),
    move: (x: number, y: number) => el.onPointerMove(ev("pointermove", x, y, planEl())),
    up: (x: number, y: number) => el.onPointerUp(ev("pointerup", x, y, planEl())),
    tap: (x: number, y: number, target?: Element) => (f.down(x, y, target), f.up(x, y)),
    pull: (x: number, y: number, to: [number, number], target?: Element) => (f.down(x, y, target), f.move((x + to[0]) / 2, (y + to[1]) / 2), f.move(...to), f.up(...to)),
  };
  return f;
}
const start = async (items: Furniture[] = [item("box", 2, 2)]) => {
  const el = await makeEditor([square("r", 0, 0, 8, 6)], items);
  el._tool = "select";
  return { el, one: finger(el), room: planEl({ "data-room": "r" }), at: (id: string) => el._doc.floors[0].furniture.find((f: Furniture) => f.id === id) as Furniture };
};

test("one finger that starts on a thing not chosen moves the plan, never the thing (#834)", async () => {
  const { el, one } = await start();
  const doc = el._doc;
  for (const target of [planEl({ "data-furniture": "box" }), planEl({ "data-device": "light.a" }), planEl({ "data-room": "r" })]) {
    const { ox } = el._view;
    one.pull(200, 200, [245, 230], target);
    assert.equal(el._view.ox, ox + 45);
  }
  assert.equal(el._doc, doc, "the plan is the same one");
  assert.deepEqual([el._furnitureId, el._deviceId, el._roomId, el.history.canUndo], [null, null, null, false], "and nothing is chosen");
});

test("a tap chooses, then a pull moves what is chosen, says so and offers Undo (#834)", async () => {
  const { el, one, at, room } = await start();
  one.tap(200, 200, room);
  assert.equal(el._furnitureId, "box");
  assert.equal(el.planNote(), null);
  one.pull(200, 200, [300, 200], room);
  assert.equal(at("box").x, 3);
  const note = el.planNote();
  assert.equal(note.text, "Moved");
  assert.equal(note.acts[0][0], "Undo");
  note.acts[0][1]();
  assert.equal(at("box").x, 2);
  assert.equal(el.planNote(), null, "taken back: nothing to say");
  assert.equal(el._view.ox, 0);
  clearTimeout(el.live.noteTimer);
});

test("a finger that wavers a little is still a tap (#834)", async () => {
  const { el, one, at } = await start();
  one.down(200, 200, planEl({ "data-furniture": "box" }));
  one.move(205, 204);
  one.up(205, 204);
  assert.equal(el._furnitureId, "box");
  assert.equal(at("box").x, 2);
});

test("a resting finger lifts a thing, to move at once; let go it shows its menu (#834)", async () => {
  const { el, one, at } = await start();
  const box = planEl({ "data-furniture": "box" });
  one.down(200, 200, box);
  await wait(LIFT_MS + 40);
  assert.equal(el._furnitureId, "box");
  assert.equal(el._multiMode, false, "no Select several by accident");
  one.move(300, 200);
  one.up(300, 200);
  assert.equal(at("box").x, 3);
  assert.equal(el._ctx, null);

  one.down(300, 200, box);
  await wait(LIFT_MS + 40);
  one.up(300, 200);
  assert.deepEqual([el._ctx!.kind, el._ctx!.id], ["furniture", "box"]);
  const several = el.itemActions("furniture", "box").find((a: { key: string }) => a.key === "several");
  several.run();
  assert.equal(el._multiMode, true);
  clearTimeout(el.live.noteTimer);
});

test("a second finger takes back all the first one did, at any time (#834)", async () => {
  const { el, one, at } = await start();
  const doc = el._doc;
  one.down(200, 200, planEl({ "data-furniture": "box" }));
  await wait(LIFT_MS + 40);
  one.move(320, 200);
  assert.equal(at("box").x, 3.2);
  finger(el, 2).down(400, 400);
  assert.equal(el._doc, doc, "the thing is back");
  assert.equal(el._furnitureId, null, "and not chosen");
  assert.ok(el.pinch);
  one.up(320, 200);
  assert.equal(el._ctx, null, "no menu either");
});

test("in Select several a finger taps things in and out, moves the plan, and moves the chosen ones together (#834)", async () => {
  const { el, one, at, room } = await start([item("a", 1, 1), item("b", 3, 1), item("c", 5, 1)]);
  el._multiMode = true;
  one.tap(100, 100, room);
  one.tap(300, 100, room);
  assert.deepEqual(el.selection(), ["a", "b"]);
  el._phone = true;
  assert.equal(el.planNote().text, "2 items selected");
  one.pull(500, 100, [540, 100], room);
  assert.deepEqual([at("c").x, el._view.ox], [5, 40]);
  one.pull(140, 100, [240, 100], room);
  assert.deepEqual([at("a").x, at("b").x, at("c").x], [2, 4, 5]);
  el.planNote().acts[0][1]();
  assert.equal(el._multiMode, false);
  clearTimeout(el.live.noteTimer);
});

test("a pull at a wall of the chosen room never moves the room, by finger or mouse; a locked one says so (#834)", async () => {
  const { el, one, room } = await start([]);
  const corner = () => el._doc.floors[0].rooms[0].points[0];
  const far = () => el._doc.floors[0].rooms[0].points[2];
  one.tap(400, 300, room);
  one.pull(400, 5, [400, 105], room);
  assert.deepEqual([corner()[0], far()], [0, [8, 6]]);
  el._view = { scale: 100, ox: 0, oy: 0 };
  const y = corner()[1] * 100 + 3;
  const mouse = (o: PressOptions) => (el.press(400, y, o), el.move(400, y + 100, o), el.release(400, y + 100, o));
  mouse({ target: room });
  assert.deepEqual([corner()[0], far()], [0, [8, 6]]);
  const now = corner()[1];
  el.live.note = null;

  el._view = { scale: 100, ox: 0, oy: 0 };
  el.toggleLockPlan();
  one.pull(400, now * 100 + 5, [400, now * 100 + 105], room);
  assert.equal(corner()[1], now);
  assert.equal(el.planNote().text, "Rooms and walls are locked");
  // also from the room behind the wall, whose floor the finger is on
  el._fixedHint = false;
  el._view = { scale: 100, ox: 0, oy: 0 };
  one.pull(400, now * 100 - 5, [400, 95], planEl({ "data-room": "next" }));
  const note = el.planNote();
  assert.deepEqual([el._roomId, note.text], ["r", "Rooms and walls are locked"]);
  note.acts[0][1]();
  assert.equal(el._doc.settings.lock_plan, false);
  assert.equal(el.planNote(), null);

  // the mouse still moves a chosen room by its floor
  el._view = { scale: 100, ox: 0, oy: 0 };
  el.press(400, 300, { target: room });
  assert.equal(el.drag.kind, "room");
  el.release(400, 300);
});

test("a pull at a locked chosen thing moves the plan and offers Unlock (#834)", async () => {
  const { el, one, at, room } = await start();
  one.tap(200, 200, room);
  el.toggleFixed("furniture", "box");
  one.pull(200, 200, [260, 200], room);
  assert.equal(at("box").x, 2);
  assert.equal(el._view.ox, 60);
  assert.equal(el.planNote().text, "This item is locked");
  el.planNote().acts[0][1]();
  assert.equal(at("box").locked, false);
});

test("an armed library card waits for a tap: a pull moves the plan, Select, Done and Close put it away (#834)", async () => {
  const { el, one, room } = await start();
  el._phone = true;
  let placed = 0;
  el.placeArmed = () => placed++;
  el._tool = "furniture";
  el._placing = { type: "armchair", mirror: false };
  assert.match(el.planNote().text, /^Tap the plan to place /);
  one.pull(400, 300, [450, 300], room);
  assert.equal(placed, 0);
  one.tap(400, 300, room);
  assert.equal(placed, 1);
  el.closeSheet();
  assert.equal(el._placing, null);
  el._placing = { type: "armchair", mirror: false };
  el.setTool("select");
  assert.equal(el._placing, null);
});

test("a door goes in where the finger is lifted, once: the next tap adds no other, a button does (#834)", async () => {
  const { el, one, room } = await start([]);
  const doors = (): Opening[] => el._doc.floors[0].openings;
  el.setTool("opening");
  el._openingPreset = "door";
  one.pull(400, 4, [400, 80], room);
  assert.equal(doors().length, 0, "a pull moves the plan");
  el._view = { scale: 100, ox: 0, oy: 0 };
  one.tap(400, 4, room);
  assert.equal(doors().length, 1);
  assert.deepEqual([el._tool, el._openingId], ["select", doors()[0].id]);
  assert.equal(el.planNote().text, "Added");
  one.tap(200, 4, room);
  assert.equal(doors().length, 1);
  el.sayChange("note_added", [["again", () => el.setTool("opening")]]);
  el.planNote().acts[0][1]();
  assert.equal(el._tool, "opening");
  clearTimeout(el.live.noteTimer);
});

test("what hangs under the ceiling takes a press last; a second tap goes on to it (#834)", async () => {
  const over = (f: Furniture) => f.type === "lamp_ceiling";
  const items = [item("lamp", 2, 2, 0.4, 0.4, "lamp_ceiling"), item("table", 2, 2, 1.6, 0.9, "table")];
  assert.deepEqual(itemsAt(items, [2, 2], 100, 44), ["lamp", "table"]);
  assert.deepEqual(itemsAt(items, [2, 2], 100, 44, undefined, over), ["table", "lamp"]);

  const { el, one, room } = await start(items);
  one.tap(200, 200, room);
  assert.equal(el._furnitureId, "table");
  await wait(420);
  one.tap(203, 200, room);
  assert.equal(el._furnitureId, "lamp");
  await wait(420);
  one.tap(200, 200, room);
  assert.equal(el._furnitureId, "table", "round again");
});

test("the toolbar steps aside while its item is held, and small items show no corners to a finger (#834)", async () => {
  const { renderItemBar } = await import("./editor/item-bar.ts");
  const { nothing } = await import("lit");
  const { el, one, room } = await start([item("box", 2, 2, 0.5, 0.5)]);
  const drawn = (): string => JSON.stringify(el.renderFurniture(el.floor), (_, v) => (typeof v === "function" ? undefined : v));
  one.tap(200, 200, room);
  assert.notEqual(renderItemBar(el as never), nothing);
  assert.doesNotMatch(drawn(), /data-resize/);
  el._view = { scale: 130, ox: 0, oy: 0 };
  assert.match(drawn(), /data-resize/);
  one.down(260, 260, room);
  one.move(300, 260);
  assert.equal(renderItemBar(el as never), nothing);
  one.up(300, 260);
  assert.notEqual(renderItemBar(el as never), nothing);
  clearTimeout(el.live.noteTimer);
});
