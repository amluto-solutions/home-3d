// Small things stand on the furniture they are put on (#956); the height arrow's stops (#958).
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Floor } from "../../model.ts";
import { mountBase, setPlanRecipes } from "../../packs.ts";
import { makeEditor, square } from "../editor-harness.ts";
import { liftTo } from "./settle.ts";

const one = (id: string, group: string, size: number[], more = {}) => [`pack:test.x:${id}`, { schema: 1, id, name: { en: id }, group, size, parts: [{ shape: "box", x: 0, y: 0, z: 0, w: 1, h: 1, d: 1, color: "#888888" }], ...more }] as const;
const list = [
  one("pot", "plant", [0.3, 0.3, 0.4]), one("bin", "household", [0.3, 0.3, 0.4]), one("radio", "tech", [0.3, 0.15, 0.2], { mount: "surface" }), one("chest", "storage", [0.9, 0.45, 1]),
  one("stool", "seating", [0.4, 0.4, 0.45]), one("cabinet", "storage", [0.9, 0.35, 0.7], { mount: "wall", wall_y: 1.45 }), one("bay", "bed", [1.6, 2, 0.5]),
];
setPlanRecipes(Object.fromEntries(list.map(([type, recipe]) => [type, { hash: type, recipe }])) as never);
const item = (id: string, type: string, x: number, z: number, w: number, d: number, h: number, more = {}) => ({ id, type, x, z, rotation: 0, w, d, h, variant: null, ...more });
const pack = (id: string) => `pack:test.x:${id}`;
const room = () => [
  item("table", "table", 2, 2, 1.6, 0.9, 0.75), item("chest", pack("chest"), 5, 2, 0.9, 0.45, 1), item("over", pack("cabinet"), 5, 2, 0.9, 0.35, 0.7),
  item("pot", pack("pot"), 7, 5, 0.3, 0.3, 0.4), item("bin", pack("bin"), 7, 4, 0.3, 0.3, 0.4), item("radio", pack("radio"), 7, 3, 0.3, 0.15, 0.2), item("stool", pack("stool"), 7, 2, 0.4, 0.4, 0.45),
];
const make = async (more: object[] = []) => (await makeEditor([square("r", 0, 0, 8, 6)], [...room(), ...more] as never)) as any;
const get = (ed: any, id: string) => ed.floor.furniture.find((f: any) => f.id === id);
const y = (ed: any, id: string) => mountBase(ed.floor as Floor, get(ed, id));
const move = (ed: any, id: string, x: number, z: number) => ed.change((_: unknown, f: Floor) => Object.assign(f.furniture.find((m) => m.id === id)!, { x, z }));

test("a small thing goes up on a chest no pack marked, and back to the floor; one Undo", async () => {
  const ed = await make();
  for (const id of ["pot", "bin", "radio"]) {
    move(ed, id, 5, 2);
    assert.equal(y(ed, id), 1, `${id} on the chest, not on the cabinet over it`);
    ed.undo();
    assert.deepEqual([get(ed, id).x, y(ed, id)], [7, 0]);
    move(ed, id, 5, 2);
    move(ed, id, 6.5, 5);
    assert.equal(y(ed, id), 0, id);
    ed.undo();
    ed.undo();
  }
});

test("a pot goes on the table, a bin and a stool go under it", async () => {
  const ed = await make();
  for (const [id, h] of [["pot", 0.75], ["radio", 0.75], ["bin", 0], ["stool", 0]] as const) {
    move(ed, id, 2, 2);
    assert.equal(y(ed, id), h, id);
    ed.undo();
  }
  move(ed, "stool", 5, 2);
  assert.equal(y(ed, "stool"), 0, "furniture stays on the floor");
});

test("a plan that is there already stays as it is; a height set by hand stays", async () => {
  const ed = await make([item("in", pack("pot"), 5, 2, 0.3, 0.3, 0.4), item("hung", pack("pot"), 4, 4, 0.3, 0.3, 0.4, { mount_y: 1.3 })]);
  move(ed, "radio", 7, 3.2);
  assert.equal(y(ed, "in"), 0, "nobody touched it");
  move(ed, "hung", 4.5, 4);
  assert.equal(y(ed, "hung"), 1.3);
  // one that stood on a thing nothing is put on by itself goes with the rest
  ed.change((_: unknown, f: Floor) => f.furniture.push(item("wc", "wc", 1, 5, 0.38, 0.6, 0.8), item("p2", pack("pot"), 1, 5, 0.3, 0.3, 0.4, { mount_y: 0.8 })));
  move(ed, "p2", 5, 2);
  assert.equal(y(ed, "p2"), 1);
  // several, or the chest itself, keep their places to each other
  ed.change((_: unknown, f: Floor) => f.furniture.forEach((m) => (m.x -= 0.1)));
  assert.equal(y(ed, "in"), 0);
});

test("a board further down keeps what stands on it, and what stands on a thing goes up with it", async () => {
  const ed = await make([item("book", pack("radio"), 7, 5, 0.1, 0.1, 0.05, { mount_y: 0.4 })]);
  move(ed, "pot", 5, 2);
  assert.deepEqual([get(ed, "book").x, y(ed, "book")], [5, 1.4]);
});

test("the top of a drawer inside a chest is no board; a shelf's boards are", async () => {
  const box = (y0: number, h: number) => ({ shape: "box", x: 0, z: 0, w: 1, d: 1, y: y0, h, color: "#888888" });
  setPlanRecipes(Object.fromEntries([...list, one("drawers", "storage", [0.8, 0.4, 1], { parts: [box(0, 0.5), box(0.5, 0.3), box(0.8, 0.2)] }), one("rack", "storage", [0.8, 0.4, 1], { parts: [box(0, 0.05), box(0.5, 0.02), box(0.98, 0.02)] })].map(([type, recipe]) => [type, { hash: type, recipe }])) as never);
  const ed = await make([item("d", pack("drawers"), 3, 5, 0.8, 0.4, 1), item("k", pack("rack"), 5, 5, 0.8, 0.4, 1), item("p", pack("pot"), 2, 2, 0.3, 0.3, 0.4, { mount_y: 0.75 })]);
  move(ed, "p", 3, 5);
  assert.equal(y(ed, "p"), 1);
  assert.equal(liftTo(ed.floor, { ...get(ed, "p"), x: 5, z: 5 }, 0.5, 0.05), 0.52);
});

test("a new thing is placed on what is under it", async () => {
  const ed = await make();
  const put = (id: string, x: number, z: number, more = {}) => ed.newFurniture(ed.floor, pack(id), false, { at: [x, z], rotation: 0, roomId: "r", wall: null, ...more });
  assert.equal(put("pot", 5, 2).mount_y, 1);
  assert.equal(put("pot", 5, 2, { y: 0.4 }).mount_y, 0.4, "the board the pointer was on");
  assert.equal(put("pot", 6, 5).mount_y, undefined);
  assert.equal(put("radio", 2, 2).mount_y, undefined, "a table finds it itself");
});

test("the arrow stops at the floor, at the top under it and under the ceiling; freely anywhere", async () => {
  const ed = await make();
  const pot = { ...get(ed, "pot"), x: 5, z: 2 };
  assert.equal(liftTo(ed.floor, pot, 0.96, 0.05), 1);
  assert.equal(liftTo(ed.floor, pot, 0.96, 0), 0.96);
  assert.equal(liftTo(ed.floor, pot, -1, 0.05), 0);
  assert.equal(liftTo(ed.floor, pot, 9, 0.05), Math.round((ed.floor.height - 0.4) * 1000) / 1000);
});
