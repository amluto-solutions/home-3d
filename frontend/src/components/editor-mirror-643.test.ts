// The editor's side of "3D in its own window" (#643): what goes to the window, and that taps and drags there are the
// 3D pane's own (one undo step, the group along, locked items stay, viewers move nothing).

import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import { isToMirror, type FromMirror, type ToMirror } from "../mirror.ts";
import type { Furniture } from "../model.ts";
import { makeEditor, square } from "./editor-harness.ts";

const box = (id: string, x: number, over: Partial<Furniture> = {}): Furniture => ({ id, type: "box", x, z: 2, rotation: 0, w: 0.5, d: 0.5, h: 0.5, variant: null, ...over });

/** The channel with the window at its other end: what the editor sent, and `say` for what the window says. */
class FakeChannel {
  static last: FakeChannel | null = null;
  sent: ToMirror[] = [];
  closed = false;
  onmessage: ((e: { data: unknown }) => void) | null = null;
  constructor() {
    FakeChannel.last = this;
  }
  postMessage(m: ToMirror): void {
    if (this.closed) throw new Error("closed");
    this.sent.push(structuredClone(m));
  }
  close(): void {
    this.closed = true;
  }
  say(m: FromMirror): void {
    this.onmessage?.({ data: m });
  }
}

const g = globalThis as Record<string, unknown>;
const win = { closed: false, focused: 0, focus: () => void win.focused++ };
let opened: string[] = [];
let blocked = false;
const was = { channel: g.BroadcastChannel, location: g.location };

beforeEach(() => {
  g.BroadcastChannel = FakeChannel;
  g.location = { pathname: "/home-3d", search: "?tablet", hash: "#editor" };
  g.window ??= {};
  opened = [];
  blocked = false;
  Object.assign(win, { closed: false, focused: 0 });
  Object.assign(g.window as object, { addEventListener() {}, removeEventListener() {}, open: (url: string) => (opened.push(url), blocked ? null : win) });
});
afterEach(() => {
  g.BroadcastChannel = was.channel;
  g.location = was.location;
});

async function paired(furniture: Furniture[], split = true) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const ed = (await makeEditor([square("r", 0, 0, 8, 8)], furniture)) as any;
  ed.home = "cottage";
  ed._doc3d = ed._doc;
  ed._split = split;
  ed.openMirror();
  const ch = FakeChannel.last!;
  ch.say({ type: "hello" });
  ed.syncMirror();
  return { ed, ch };
}
const xOf = (ed: { floor: { furniture: Furniture[] } }) => Object.fromEntries(ed.floor.furniture.map((f) => [f.id, f.x]));

test("the window opens the panel with the pairing only, and takes over the 3D pane with the home being edited", async (t) => {
  t.mock.timers.enable({ apis: ["setInterval", "setTimeout"] });
  const { ed, ch } = await paired([box("a", 1)]);
  assert.match(opened[0]!, /^\/home-3d\?mirror=[a-z0-9]{6,16}$/);
  assert.equal(ed._split, false, "the plan gets the whole width");
  const first = ch.sent[0]!;
  assert.ok(isToMirror(first) && first.type === "state");
  assert.equal(first.view.home, "cottage");
  assert.equal(first.building!.floors[0]!.furniture.length, 1);
  ed.openMirror();
  assert.equal(opened.length, 1, "pressed again: the open window comes to the front");
  assert.equal(win.focused, 1);
  ed.closeMirror();
});

test("a selection goes without the plan, a new draft with it, the same state not at all", async (t) => {
  t.mock.timers.enable({ apis: ["setInterval", "setTimeout"] });
  const { ed, ch } = await paired([box("a", 1), box("b", 2)]);
  ed.syncMirror();
  assert.equal(ch.sent.length, 1);
  ed.setMulti(["a", "b"]);
  ed.syncMirror();
  const sel = ch.sent[1] as Extract<ToMirror, { type: "state" }>;
  assert.deepEqual(sel.view.set, ["a", "b"]);
  assert.equal(sel.building, undefined);
  ed.change((_: unknown, floor: { furniture: Furniture[] }) => (floor.furniture[0]!.x = 1.5));
  // the pane's pacing: the draft follows a moment after the last change
  ed.syncMirror();
  assert.equal(ch.sent.length, 2);
  ed.queue3d();
  t.mock.timers.tick(150);
  ed.syncMirror();
  assert.equal((ch.sent[2] as Extract<ToMirror, { type: "state" }>).building!.floors[0]!.furniture[0]!.x, 1.5);
  ed.closeMirror();
});

test("a drag in the window is one undo step, and takes a multi selection along", async (t) => {
  t.mock.timers.enable({ apis: ["setInterval", "setTimeout"] });
  const { ed, ch } = await paired([box("a", 1), box("b", 2), box("e", 6)]);
  ed.setMulti(["a", "b"]);
  ch.say({ type: "select", kind: "furniture", id: "b" });
  ch.say({ type: "move", kind: "furniture", id: "b", x: 3, z: 2.5 });
  assert.deepEqual(xOf(ed), { a: 2, b: 3, e: 6 });
  ed.undo();
  assert.deepEqual(xOf(ed), { a: 1, b: 2, e: 6 });
  assert.equal(ed._canUndo, false, "one step");
  ed.closeMirror();
});

test("a locked item and a viewer's drag change nothing; the window gets the plan again", async (t) => {
  t.mock.timers.enable({ apis: ["setInterval", "setTimeout"] });
  const { ed, ch } = await paired([box("a", 1, { locked: true }), box("b", 2)]);
  const doc = ed._doc;
  ch.say({ type: "move", kind: "furniture", id: "a", x: 4, z: 4 });
  assert.equal(ed._doc, doc);
  ed.syncMirror();
  assert.ok((ch.sent.at(-1) as Extract<ToMirror, { type: "state" }>).building, "sent again");
  ed.canEdit = false;
  ch.say({ type: "move", kind: "furniture", id: "b", x: 4, z: 4 });
  assert.equal(ed._doc, doc);
  assert.equal(ed.mirrorView().furnish, false);
  assert.equal(ed._canUndo, false);
  ed.closeMirror();
});

test("closing either side gives the 3D pane back as it was; a reloaded window pairs again", async (t) => {
  t.mock.timers.enable({ apis: ["setInterval", "setTimeout"] });
  const { ed, ch } = await paired([box("a", 1)]);
  ch.say({ type: "bye" });
  assert.deepEqual([ed._mirror, ed._split], [false, true]);
  ch.say({ type: "hello" });
  assert.deepEqual([ed._mirror, ed._split], [true, false]);
  // a window that went without a goodbye
  win.closed = true;
  t.mock.timers.tick(1000);
  assert.deepEqual([ed._mirror, ed._split], [false, true]);
  ch.say({ type: "hello" });
  ed.closeMirror();
  assert.deepEqual([ed._mirror, ed._split], [false, true]);
  assert.equal(ch.sent.at(-1)!.type, "bye");
  assert.ok(ch.closed);

  const without = await paired([box("a", 1)], false);
  without.ch.say({ type: "bye" });
  assert.equal(without.ed._split, false, "no pane before, none after");
  without.ed.closeMirror();
});

test("a 3D pane switched by hand while the window is open stays as chosen", async (t) => {
  t.mock.timers.enable({ apis: ["setInterval", "setTimeout"] });
  const { ed, ch } = await paired([box("a", 1)]);
  ed.toggleSplit();
  ed.toggleSplit();
  ch.say({ type: "bye" });
  assert.equal(ed._split, false);
  ed.closeMirror();
});

test("a blocked window says so in a dialog and leaves the editor as it was", async () => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const ed = (await makeEditor([square("r", 0, 0, 8, 8)], [box("a", 1)])) as any;
  const told: string[] = [];
  ed.tell = async (text: string) => void told.push(text);
  ed._split = true;
  blocked = true;
  ed.openMirror();
  assert.match(told[0]!, /blocked the new window.*Allow pop-ups/);
  assert.deepEqual([ed._mirror, ed._split, ed.mirrorPair], [false, true, null]);
  assert.ok(FakeChannel.last!.closed);
});

test("no button where a second window makes no sense: a phone, a narrow page, a browser without channels", async () => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const ed = (await makeEditor([square("r", 0, 0, 8, 8)])) as any;
  assert.equal(ed.mirrorOffered(), true);
  ed._phone = true;
  assert.equal(ed.mirrorOffered(), false);
  ed._phone = false;
  ed.narrow = true;
  assert.equal(ed.mirrorOffered(), false);
  ed.narrow = false;
  g.BroadcastChannel = undefined;
  assert.equal(ed.mirrorOffered(), false);
});

test("an item dropped in the window sits flush against its neighbour; with Alt held it stays where it was dropped (#646)", async (t) => {
  t.mock.timers.enable({ apis: ["setInterval", "setTimeout"] });
  for (const [free, x] of [[false, 4.5], [true, 4.53]] as const) {
    const { ed, ch } = await paired([box("a", 2), box("b", 4)]);
    ch.say({ type: "select", kind: "furniture", id: "a" });
    ch.say({ type: "move", kind: "furniture", id: "a", x: 4.53, z: 2, free });
    assert.equal(xOf(ed).a, x);
  }
});
