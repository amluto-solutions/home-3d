import assert from "node:assert/strict";
import { test } from "node:test";

let onKey: ((e: unknown) => void) | null = null;
const g = globalThis as Record<string, unknown>;
g.ShadowRoot = class {};
g.addEventListener = (_: string, fn: (e: unknown) => void) => (onKey = fn);
g.removeEventListener = () => (onKey = null);
const { ViewWindows } = await import("./view-windows.ts");
const { keyFor } = await import("../key-for.ts");

const node = (tagName: string, dialog = false) => ({ tagName, matches: (q: string) => dialog && q.includes("dialog") });

function made() {
  const v: Record<string, unknown> = { menu: null, zoom: null, wall: false, getRootNode: () => v };
  const w = (prop: string) => ({ prop, open: () => !!v[prop], close: () => (v[prop] = null) });
  const windows = new ViewWindows(v as unknown as HTMLElement, [w("menu"), w("zoom")], [w("wall")]);
  const press = (path: unknown[] = [node("BODY")], repeat = false) => {
    let taken = false;
    onKey!({ key: "Escape", repeat, composedPath: () => path, preventDefault: () => undefined, stopImmediatePropagation: () => (taken = true) });
    return taken;
  };
  return { v, windows, press };
}

test("Escape closes what is on top, one step per press, wherever the focus is; with nothing open it is the panel's (#761)", () => {
  const { v, press } = made();
  Object.assign(v, { zoom: "x", wall: true });
  assert.equal(press(), true, "the focus is on the page itself");
  assert.deepEqual([v.zoom, v.wall], [null, true]);
  assert.equal(press(), true);
  assert.equal(v.wall, null);
  assert.equal(press(), false);
});

test("the card a tap brought closes after its large controls and before what lies under it (#833)", () => {
  const { v, windows, press } = made();
  windows.last = { prop: "asked", open: () => !!v.asked, close: () => (v.asked = null) };
  Object.assign(v, { zoom: "controls", asked: "tv", wall: true });
  press();
  assert.deepEqual([v.zoom, v.asked, v.wall], [null, "tv", true]);
  press();
  assert.deepEqual([v.asked, v.wall], [null, true]);
});

test("a key held down closes one window, not all (#761)", () => {
  const { v, press } = made();
  Object.assign(v, { zoom: "x", wall: true });
  press();
  assert.equal(press(undefined, true), true, "taken, so that nothing behind closes either");
  assert.equal(v.wall, true);
});

test("opening one window closes the other; a change of what is open closes nothing (#761)", () => {
  const { v, windows } = made();
  v.menu = "a";
  assert.equal(windows.changed(new Map([["menu", null]])), true);
  v.zoom = "z";
  assert.equal(windows.changed(new Map([["zoom", null]])), true);
  assert.deepEqual([v.menu, v.zoom], [null, "z"]);
  assert.equal(windows.changed(new Map([["other", 1]])), false);
  assert.equal(windows.any, true);
  windows.closeAll();
  assert.equal(windows.any, false);
});

test("a dialog over the view, of ours or of Home Assistant, has its own Escape (#761)", () => {
  const { v, press } = made();
  v.zoom = "z";
  assert.equal(press([node("INPUT"), node("HA-MORE-INFO-DIALOG"), node("BODY")]), false);
  assert.equal(press([node("BUTTON"), node("DIV", true), node("BODY")]), false);
  assert.equal(v.zoom, "z");
  // one inside the view is the view's
  assert.equal(press([node("BUTTON"), node("DIV", true), v]), true);
  assert.equal(keyFor({ composedPath: () => [node("BODY")] } as unknown as Event, v as unknown as EventTarget), true);
});
