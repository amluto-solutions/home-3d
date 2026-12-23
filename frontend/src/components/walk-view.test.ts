import assert from "node:assert/strict";
import { test } from "node:test";
import { nothing } from "lit";
import { emptyBuilding, newFloor } from "../model.ts";
import { FloorMap } from "../viewer/walk.ts";
import { fakeViewer, frames, rect } from "../viewer/walk.fixture.ts";

for (const k of ["VIEWER", "EDITOR", "LOCATE", "ITEMS", "LANG", "PLAN2D", "FUN", "VOICE", "TIMETRAVEL", "CARD_EDITOR"]) (globalThis as Record<string, unknown>)[`__FP3D_${k}_HASH__`] = "test";
(globalThis as Record<string, unknown>).__FP3D_VERSION__ = "test";
(globalThis as Record<string, unknown>).ShadowRoot ??= class {};
const { Fp3dView3d } = (await import("./view3d.ts")) as unknown as { Fp3dView3d: { new (): Record<string, any> } };
const { WalkView } = await import("./walk-view.ts");

/** The functions bound in a lit template, in order. */
function handlers(v: unknown, out: ((e: unknown) => void)[] = []): ((e: unknown) => void)[] {
  if (typeof v === "function") out.push(v as (e: unknown) => void);
  else if (Array.isArray(v)) v.forEach((x) => handlers(x, out));
  else if (v && typeof v === "object" && "values" in (v as object)) handlers((v as { values: unknown[] }).values, out);
  return out;
}

const plan = { ...emptyBuilding(), floors: [{ ...newFloor("f", "Ground", 0), rooms: [rect("hall", 0, 0, 8, 5)] }] };

/** The 3D view, as far as a walk uses it, with a walk on. */
async function walking(over: Record<string, unknown> = {}) {
  const root = Object.assign(new EventTarget(), { pointerLockElement: null as unknown, querySelector: () => surface as unknown });
  const surface = Object.assign(new EventTarget(), {
    getRootNode: () => root,
    requestPointerLock: () => {
      root.pointerLockElement = surface;
      document.dispatchEvent(new Event("pointerlockchange"));
    },
  });
  (document as { exitPointerLock(): void }).exitPointerLock = () => (root.pointerLockElement = null);
  const calls: string[] = [];
  const view: Record<string, any> = Object.assign(new EventTarget(), {
    hass: { language: "en", locale: { language: "en" }, states: {}, config: { unit_system: {} } },
    building: plan,
    viewer: { ...fakeViewer(), setFloor: (id: string | null) => calls.push(`floor ${id}`), setWallMode: (m: string) => calls.push(`walls ${m}`), setFloorStack: (m: string) => calls.push(`stack ${m}`), selectRoom: (id: string | null) => calls.push(`room ${id}`) },
    cards: { windows: { any: false } },
    renderRoot: root,
    updateComplete: Promise.resolve(),
    roomId: null,
    floorId: null,
    wallMode: "cut",
    floorStack: "none",
    _walk: false,
    syncDevices() {},
    getRootNode: () => view,
    ...over,
  });
  const walk = new WalkView(view as never, FloorMap);
  await walk.start();
  return { view, walk, calls, surface, camera: (walk as unknown as { camera: { state: { x: number; z: number } } }).camera };
}

const node = (tagName: string, more: Record<string, unknown> = {}) => ({ tagName, matches: () => false, closest: () => null, ...more });
/** A key press with the focus on the first of `path`; true when the walk took it. */
function press(code: string, path: unknown[] = [node("BODY")], more: Record<string, unknown> = {}): boolean {
  const e = new Event("keydown", { cancelable: true });
  Object.assign(e, { code, key: code, ctrlKey: false, metaKey: false, altKey: false, shiftKey: false, repeat: false, ...more, composedPath: () => path });
  window.dispatchEvent(e);
  const up = new Event("keyup");
  Object.assign(up, { code, key: code });
  frames(3);
  window.dispatchEvent(up);
  return e.defaultPrevented;
}

test("a walk starts on the floor with whole walls, and gives the view back as it was (#765)", async () => {
  const { view, walk, calls } = await walking();
  assert.deepEqual(calls, ["floor f", "walls auto"]);
  assert.equal(view._walk.room, "hall");
  assert.equal(walk.roomPts?.length, 4);
  walk.stop();
  assert.deepEqual(calls.slice(2), ["walls cut", "stack none", "floor null"]);
  assert.equal(view._walk, false);
  assert.equal(walk.render(), nothing);
  walk.stop();
  assert.equal(calls.length, 5, "a second end changes nothing");
});

test("the walk stick keeps steering after the view redraws mid-drag (#311)", async () => {
  const { walk } = await walking();
  const sticks: ({ x: number; y: number } | null)[] = [];
  (walk as unknown as { camera: { setStick(v: { x: number; y: number } | null): void } }).camera.setStick = (v) => void sticks.push(v);
  const knob = { style: { transform: "" } };
  const pad = { getBoundingClientRect: () => ({ left: 0, top: 0, width: 100, height: 100 }), setPointerCapture() {}, firstElementChild: knob };
  const ev = (x: number, y: number) => ({ pointerId: 1, clientX: x, clientY: y, currentTarget: pad });
  // the last four: pointerdown, pointermove, pointerup, pointercancel
  const first = handlers(walk.render()).slice(-4);
  first[0](ev(50, 10)); // finger down, pushing forward
  // the view redraws (a room change): the new template's handlers take over
  const second = handlers(walk.render()).slice(-4);
  second[1](ev(90, 50)); // the finger slides to the right
  const last = sticks.at(-1)!;
  assert.ok(last && last.x > 0.9 && Math.abs(last.y) < 0.1, `the stick follows the finger (${JSON.stringify(last)})`);
  second[2](ev(90, 50));
  assert.equal(sticks.at(-1), null);
  walk.stop();
});

test("while a dialog has the focus, one types or a window is open, the walk takes no key (#765)", async () => {
  const { view, walk, camera } = await walking();
  const z = () => [camera.state.x, camera.state.z].join();
  const at = z();
  assert.equal(press("KeyW", [node("INPUT"), node("HA-MORE-INFO-DIALOG"), node("BODY")]), false, "Home Assistant's details");
  assert.equal(press("KeyW", [node("BUTTON"), node("FP3D-ASK-DIALOG"), node("BODY")]), false, "a question of ours");
  assert.equal(press("KeyW", [node("INPUT", { closest: () => ({}) }), node("BODY")]), false, "a text field");
  view.cards.windows.any = true;
  assert.equal(press("ArrowUp"), false, "the TV view has the arrow keys");
  assert.equal(z(), at, "one stands still");
  view.cards.windows.any = false;
  assert.equal(press("KeyW"), true);
  assert.notEqual(z(), at);
  walk.stop();
});

test("Escape ends the walk with a press of its own (#765)", async () => {
  const { view, walk } = await walking();
  view.cards.windows.any = true;
  press("Escape");
  assert.ok(view._walk, "a window over it closes first (view-windows.ts)");
  view.cards.windows.any = false;
  assert.equal(press("Escape", undefined, { repeat: true }), true, "the key is still down");
  assert.ok(view._walk);
  press("Escape", [node("BUTTON"), node("HA-DIALOG")]);
  assert.ok(view._walk, "the dialog's Escape");
  assert.equal(press("Escape"), true, "taken: the panel does not go up a level as well");
  assert.equal(view._walk, false);
  walk.stop();
});

test("Back ends the walk, and the clock stays away while walking (#351)", () => {
  const el = new Fp3dView3d();
  el.hass = { language: "en", locale: { language: "en" }, states: {}, config: { unit_system: {} } };
  el.building = { floors: [] };
  el.clock = "br";
  assert.ok(el.renderClock() !== undefined && typeof el.renderClock() === "object", "the clock shows");
  assert.equal(el.endWalk(), false, "no walk, nothing to end");
  el._walk = { room: null, hint: false };
  assert.equal(el.renderClock(), nothing, "no clock while walking");
  el.walker = { stop: () => (el._walk = false) };
  assert.equal(el.endWalk(), true);
  assert.equal(el._walk, false);
  assert.equal(el.walker, null);
  // the clock's ticking timer would keep the test process alive
  clearInterval(el.clockTimer);
});

test("devices only in the opened room (#454): in a walk that is the room one stands in; another room's device leads there (#767)", async () => {
  const store = new Map<string, string>();
  const { TAP_IN_ROOM_KEY } = await import("../tap-room.ts");
  store.set(TAP_IN_ROOM_KEY, "1");
  (globalThis as { localStorage?: unknown }).localStorage = { getItem: (k: string) => store.get(k) ?? null, setItem() {}, removeItem() {} };
  const el = new Fp3dView3d();
  const home = { floors: [{ id: "f", rooms: [rect("hall", 0, 0, 4, 4), rect("bath", 4, 0, 8, 4)], furniture: [], openings: [], outdoor: [] }] };
  el.whereInput = { building: home, markers: [{ id: "light.hall", floorId: "f", roomId: "hall" }, { id: "light.bath", floorId: "f", roomId: "bath" }], furnitureTargets: new Map(), openingTargets: new Map() };
  el.roomId = "hall";
  el.floorId = "f";
  const events: string[] = [];
  el.fire = (name: string) => events.push(name);
  el.defaultTap = (id: string) => events.push(id);
  const went: unknown[] = [];
  el.walker = { at: { roomId: "bath", floorId: "f" }, goTo: (r: string) => went.push(r) };
  el.onDeviceTap("light.bath");
  el.onDeviceTap("light.hall");
  assert.deepEqual([events, went], [["light.bath"], ["hall"]]);
  // the walk ended: the opened room counts again
  el.walker.at = null;
  el.onDeviceTap("light.bath");
  assert.deepEqual(events, ["light.bath", "room-tap"]);
});

test("one Escape does one thing: the window, then the mouse, then the walk (#768)", async () => {
  (globalThis as { matchMedia?: unknown }).matchMedia = (q: string) => ({ matches: /hover/.test(q) });
  const { view, walk } = await walking();
  assert.equal(view._walk.mouse, "free", "the walk line has the button");
  const mouse = (walk as unknown as { mouse: { catch(): void; caught: boolean } }).mouse;
  mouse.catch();
  assert.equal(view._walk.mouse, "caught");
  // a window opens: the mouse is free for it, and its Escape is not the walk's
  view.cards.windows.any = true;
  view.dispatchEvent(new Event("window-open"));
  assert.equal(view._walk.mouse, "free");
  press("Escape");
  assert.ok(view._walk);
  view.cards.windows.any = false;
  mouse.catch();
  assert.equal(press("Escape"), true);
  assert.equal(view._walk.mouse, "free", "the mouse only");
  press("Escape");
  assert.equal(view._walk, false, "then the walk");
  delete (globalThis as { matchMedia?: unknown }).matchMedia;
});

test("Page Up and Page Down go to another floor, and the line has a button only where there is one (#769)", async () => {
  const upper = { ...newFloor("up", "Up", 2.7), rooms: [rect("bed", 0, 0, 8, 5)] };
  const { view, walk, calls } = await walking({ building: { ...plan, floors: [...plan.floors, upper] } });
  assert.deepEqual([view._walk.up, view._walk.down], [true, false]);
  view.cards.windows.any = true;
  assert.equal(press("PageUp"), false, "a window is open");
  view.cards.windows.any = false;
  assert.equal(press("PageUp"), true);
  frames(90);
  assert.deepEqual([view._walk.up, view._walk.down, view._walk.room], [false, true, "bed"]);
  assert.deepEqual(calls.slice(-4), ["stack stacked", "floor up", "stack none", "floor up"]);
  assert.equal(press("PageUp"), true, "the key stays the walk's");
  press("PageDown");
  frames(90);
  assert.equal(view._walk.room, "hall");
  walk.stop();
});
