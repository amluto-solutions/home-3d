// What a finger holds follows it over the plan as it stands (#834): the plan itself is drawn once, when it is let go.

import assert from "node:assert/strict";
import { test } from "node:test";
import type { Furniture } from "../model.ts";
import { makeEditor, planEl, square, type TestEditor } from "./editor-harness.ts";
import { heldView, loadHeldView } from "./editor/lazy.ts";
import { makeHeldView, type HeldView } from "./editor/held-view.ts";

const item = (id: string, x: number, z: number, w = 1, d = 1): Furniture => ({ id, type: "sofa", x, z, rotation: 0, w, d, h: 0.8, variant: null }) as Furniture;
const box = planEl({ "data-furniture": "box" });

function finger(el: TestEditor, id = 1, pointerType = "touch") {
  const ev = (type: string, x: number, y: number, target: Element) => ({ type, clientX: x, clientY: y, button: 0, detail: 0, pointerId: id, pointerType, altKey: false, shiftKey: false, ctrlKey: false, metaKey: false, target, currentTarget: el.renderRoot.querySelector("svg"), preventDefault() {}, stopPropagation() {} });
  return {
    down: (x: number, y: number, target = box) => el.onPointerDown(ev("pointerdown", x, y, target)),
    move: (x: number, y: number) => el.onPointerMove(ev("pointermove", x, y, planEl())),
    up: (x: number, y: number) => el.onPointerUp(ev("pointerup", x, y, planEl())),
  };
}

/** An editor whose held thing is counted, not drawn (there is no page here), and how often its plan changed. */
async function start(items = [item("box", 2, 2)]) {
  await loadHeldView();
  const seen = { held: 0, plan: 0 };
  heldView()!.draw = () => (seen.held++, true);
  heldView()!.clear = () => undefined;
  const el = await makeEditor([square("r", 0, 0, 8, 6)], items);
  el._tool = "select";
  el.selectItem("furniture", "box");
  const setDoc = el.setDoc;
  el.setDoc = (...a: unknown[]) => (seen.plan++, setDoc.apply(el, a));
  const at = () => el._doc.floors[0].furniture.find((f: Furniture) => f.id === "box") as Furniture;
  return { el, seen, at, one: finger(el) };
}

test("while a finger holds a thing only the thing is drawn; the plan has it once, with one step of Undo (#834)", async () => {
  const { el, seen, at, one } = await start();
  const doc = el._doc;
  one.down(200, 200);
  for (let x = 210; x <= 400; x += 10) one.move(x, 200);
  assert.ok(seen.held >= 15, String(seen.held));
  assert.equal(seen.plan, 0, "no drawing of the plan on the way");
  assert.equal(el._doc, doc);
  one.up(400, 200);
  assert.equal(seen.plan, 1);
  assert.equal(at().x, 4);
  assert.equal(el.live.next, null);
  el.undo();
  assert.equal(at().x, 2);
  assert.equal(el.history.canUndo, false, "one step");
  clearTimeout(el.live.noteTimer);
});

test("a second finger and a cancelled touch leave no trace of what was held (#834)", async () => {
  const { el, seen, at, one } = await start();
  const doc = el._doc;
  one.down(200, 200);
  one.move(300, 200);
  one.move(320, 200);
  assert.ok(el.live.next);
  finger(el, 2).down(500, 400);
  assert.equal(el.live.next, null);
  assert.equal(el._doc, doc);
  one.up(320, 200);
  assert.equal(at().x, 2);
  assert.equal(seen.plan <= 1, true);
});

test("a small thing goes above the finger that hides it, a large one stays under it (#834)", async () => {
  const small = await start([item("box", 2, 3, 0.4, 0.4)]);
  small.one.down(200, 300);
  small.one.move(260, 300);
  small.one.move(400, 300);
  small.one.up(400, 300);
  assert.deepEqual([small.at().x, small.at().z], [4, 2.45]);
  const large = await start([item("box", 2, 3, 1.4, 1)]);
  large.one.down(200, 300);
  large.one.move(260, 300);
  large.one.move(400, 300);
  large.one.up(400, 300);
  assert.equal(large.at().z, 3);
  for (const e of [small.el, large.el]) clearTimeout(e.live.noteTimer);
});

test("a mouse, and the 3D beside the plan, get every step in the plan as before (#834)", async () => {
  const { el, seen, one } = await start();
  el._split = true;
  one.down(200, 200);
  one.move(260, 200);
  one.move(300, 200);
  one.up(300, 200);
  assert.equal(seen.held, 0);
  assert.ok(seen.plan >= 2);
  el._split = false;
  const plan = seen.plan;
  const mouse = finger(el, 1, "mouse");
  mouse.down(300, 200);
  mouse.move(350, 200);
  mouse.move(400, 200);
  assert.deepEqual([seen.held, seen.plan > plan], [0, true]);
  mouse.up(400, 200);
  clearTimeout(el.live.noteTimer);
});

test("a pull at a wall of the chosen room moves that wall, for a finger over the plan as it stands (#834)", async () => {
  const { el, seen, one } = await start([]);
  const room = planEl({ "data-room": "r" });
  const points = () => el._doc.floors[0].rooms[0].points;
  el.selectItem("room", "r");
  one.down(400, 5, room);
  one.move(400, 60);
  one.move(400, 105);
  assert.deepEqual([seen.plan, points()[0]], [0, [0, 0]]);
  one.up(400, 105);
  assert.deepEqual(points(), [[0, 1], [8, 1], [8, 6], [0, 6]]);
  el.press(400, 103, { target: room });
  el.move(400, 153, { target: room });
  el.release(400, 153, { target: room });
  assert.deepEqual(points(), [[0, 1.5], [8, 1.5], [8, 6], [0, 6]], "a mouse too");
  el.undo();
  el.undo();
  assert.deepEqual(points()[0], [0, 0]);
  clearTimeout(el.live.noteTimer);
});

test("the held thing is drawn alone: itself, a line to where it was, the walls that change (#834)", () => {
  const drawn: string[] = [];
  const flat = (v: unknown): string => (Array.isArray(v) ? v.map(flat).join("") : v && typeof v === "object" && "strings" in v ? (v as unknown as { strings: string[]; values: unknown[] }).strings.map((s, i) => s + flat((v as unknown as { values: unknown[] }).values[i])).join("") : String(v ?? ""));
  const svg = (strings: TemplateStringsArray, ...values: unknown[]) => ({ strings: [...strings], values });
  const view: HeldView = makeHeldView({ svg, render: (v: unknown) => drawn.push(flat(v)), nothing: "", furnitureSymbol: () => "", deviceIcon: () => "M0 0" } as never);
  const marks = new Set<string>();
  const base = { floors: [{ id: "f", rooms: [], placements: [], furniture: [item("box", 1, 1), item("other", 5, 5)] }] };
  const ed = {
    _floorId: "f",
    _view: { scale: 100, ox: 0, oy: 0 },
    drag: { kind: "furniture", id: "box", base, moved: true },
    live: { next: { floors: [{ ...base.floors[0], furniture: [item("box", 2, 1), item("other", 5, 5)] }] } },
    renderRoot: { querySelector: () => ({ classList: { add: (c: string) => marks.add(c), remove: (c: string) => marks.delete(c) } }) },
    toScreen: ([x, z]: [number, number]) => [x * 100, z * 100],
    renderGuides: () => "",
    m: (v: number) => String(v),
  };
  assert.equal(view.draw(ed as never), true);
  assert.equal(drawn[0].match(/fp3d-furn-body/g)?.length, 1, "the other item is not drawn");
  assert.match(drawn[0], /fp3d-held-way" x1=100 y1=100 x2=200 y2=100/);
  assert.ok(marks.has("fp3d-holding"));
  view.clear(ed as never);
  assert.equal(marks.size, 0);
  assert.equal(view.draw({ ...ed, renderRoot: { querySelector: () => null } } as never), false, "no plan on the page");
});

test("a step of a drag copies the held thing alone: the plan under it stays as it was (#834)", async () => {
  const { el, one } = await start([item("box", 2, 2), item("other", 6, 5), { ...item("look", 1, 1), look_of: "camera.a" } as Furniture]);
  el._doc.floors[0].placements = [{ entity_id: "camera.a", x: 1, z: 1 }];
  const was = el._doc.floors[0];
  const before = JSON.stringify(was);
  one.down(200, 200);
  one.move(260, 200);
  one.move(300, 200);
  const now = el.live.next.floors[0];
  const of = (id: string) => now.furniture.find((f: Furniture) => f.id === id);
  assert.equal(of("other"), was.furniture[1]);
  assert.notEqual(of("box"), was.furniture[0]);
  assert.equal(now.rooms, was.rooms);
  one.up(300, 200);
  assert.equal(JSON.stringify(was), before, "nothing of the plan before was changed in place");
  clearTimeout(el.live.noteTimer);
});

test("the first press of all changes nothing that is drawn (#834)", async () => {
  const { el, one } = await start([item("box", 2, 2)]);
  const seen: string[] = [];
  const ask = el.requestUpdate;
  el.requestUpdate = function (name?: string, old?: unknown, ...rest: unknown[]) {
    if (name && this[name] !== old) seen.push(name);
    return ask.call(this, name, old, ...rest);
  };
  one.down(200, 200);
  one.move(202, 200);
  one.up(202, 200);
  assert.ok(!seen.some((k) => k === "_ctx" || k === "_fixedHint"), seen.join());
  clearTimeout(el.live.noteTimer);
});
