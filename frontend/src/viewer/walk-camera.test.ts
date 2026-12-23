import assert from "node:assert/strict";
import { test } from "node:test";
import { flightA, flightB, twoFloors } from "../geometry/stair-fixture.ts";
import { emptyBuilding, newFloor, type Opening, type Room } from "../model.ts";
import { FloorMap } from "./walk.ts";
import { WalkCamera } from "./walk-camera.ts";
import { stairSpot } from "./walk-stairs.ts";
import { fakeSurface, fakeViewer, frames, point, rect } from "./walk.fixture.ts";

const floor = { ...newFloor("f", "Ground", 0), rooms: [rect("r", 0, 0, 8, 5)] };
const building = { ...emptyBuilding(), floors: [floor] };

/** A key as the browser sends it: its place on the keyboard and the letter on it. */
const key = (type: "keydown" | "keyup", code: string, letter: string, more: Record<string, unknown> = {}) => {
  const e = new Event(type, { cancelable: true });
  Object.assign(e, { code, key: letter, ctrlKey: false, metaKey: false, altKey: false, shiftKey: false, ...more });
  window.dispatchEvent(e);
  return e;
};

/** Which way a key moves one who looks along +x: [ahead, to the right, turned]. */
function moved(code: string, letter: string, mine = () => true): [number, number, number] {
  const walk = new WalkCamera(fakeViewer() as never, new FloorMap(building, floor), fakeSurface(), { onRoom() {}, start: { x: 4, z: 2.5, yaw: 0, pitch: 0 }, mine });
  key("keydown", code, letter);
  frames(10);
  key("keyup", code, letter);
  walk.dispose();
  const { x, z, yaw } = walk.state;
  return [Math.sign(Math.round((x - 4) * 100)), Math.sign(Math.round((z - 2.5) * 100)), Math.sign(yaw)];
}

test("the walk's keys go by their place: the same on an English, a French and a Hebrew keyboard (#765)", () => {
  const letters = { KeyW: ["w", "z", "'"], KeyS: ["s", "s", "ד"], KeyA: ["a", "q", "ש"], KeyD: ["d", "d", "ג"], KeyQ: ["q", "a", "/"], KeyE: ["e", "e", "ק"] };
  const way = { KeyW: [1, 0, 0], KeyS: [-1, 0, 0], KeyA: [0, -1, 0], KeyD: [0, 1, 0], KeyQ: [0, 0, -1], KeyE: [0, 0, 1] };
  for (const [code, all] of Object.entries(letters)) for (const letter of all) assert.deepEqual(moved(code, letter), way[code as keyof typeof way], `${code} "${letter}"`);
  assert.deepEqual(moved("ArrowUp", "ArrowUp"), [1, 0, 0]);
  assert.deepEqual(moved("ArrowLeft", "ArrowLeft"), [0, 0, -1]);
  // the French W lies where the English Z does: no key of the walk
  assert.deepEqual(moved("KeyZ", "w"), [0, 0, 0]);
  // a remote that sends no place
  assert.deepEqual(moved("", "ArrowUp"), [1, 0, 0]);
  assert.deepEqual(moved("", "w"), [1, 0, 0]);
});

test("a key that is not the walk's stays with the page, and one held down stops (#765)", () => {
  assert.deepEqual(moved("KeyW", "w", () => false), [0, 0, 0]);
  let mine = true;
  const walk = new WalkCamera(fakeViewer() as never, new FloorMap(building, floor), fakeSurface(), { onRoom() {}, start: { x: 1, z: 2.5, yaw: 0, pitch: 0 }, mine: () => mine });
  assert.equal(key("keydown", "KeyW", "w").defaultPrevented, true);
  frames(5);
  const x = walk.state.x;
  assert.ok(x > 1);
  // a dialog opens while W is held: the browser goes on repeating the key
  mine = false;
  assert.equal(key("keydown", "KeyW", "w", { repeat: true }).defaultPrevented, false);
  frames(30);
  assert.ok(walk.state.x - x < 0.2, "stands still");
  // shortcuts of the browser are left alone
  mine = true;
  assert.equal(key("keydown", "KeyW", "w", { ctrlKey: true }).defaultPrevented, false);
  walk.dispose();
});

test("the walk takes the camera again when the viewer swaps its controls, and gives it back on dispose (#200)", () => {
  const v = fakeViewer();
  const protoUpdate = v.controls.update;
  const surface = fakeSurface();
  const walk = new WalkCamera(v as never, new FloorMap(building, floor), surface, { onRoom() {} });
  assert.notEqual(v.controls.update, protoUpdate, "the walk drives the camera");
  // a quality change: new controls, the walk's hook runs
  v.controls = { ...fakeViewer().controls, update: protoUpdate };
  assert.equal(v.controls.update, protoUpdate);
  v.onControls?.();
  assert.notEqual(v.controls.update, protoUpdate, "the walk took the camera again");
  walk.dispose();
  assert.equal(v.controls.update, protoUpdate, "the orbit camera is back");
  assert.equal(v.onControls, null);
});

/** A walk on a lower floor with the given rooms and a straight stair (foot at z 4, top at z 1) up to a first floor. */
function stairWalk(lowerRooms: Room[]) {
  const lower = { ...newFloor("ground", "Ground", 0), rooms: lowerRooms };
  const upper = { ...newFloor("upper", "Upper", 2.7), rooms: [rect("b", 0, -4, 8, 6)] };
  // a straight stair, its foot at the front (+z), its top at the back
  lower.furniture.push({ id: "s", type: "stairs", x: 4, z: 2.5, rotation: 0, w: 1, d: 3, h: 2.7, variant: null, entity: null, power: null });
  const b = { ...emptyBuilding(), floors: [lower, upper] };
  const shown: string[] = [];
  const stairs: boolean[] = [];
  const v = fakeViewer();
  const walk = new WalkCamera(v as never, new FloorMap(b, lower), fakeSurface(), { onRoom() {}, start: { x: 4, z: 5.2, yaw: -Math.PI / 2, pitch: 0 }, onFloor: (f, st) => (shown.push(f.id), stairs.push(st)) });
  const w = walk as unknown as { move(dx: number, dz: number): void; stairs(): void; lift: number; map: FloorMap };
  const step = (dz: number, n: number) => {
    for (let i = 0; i < n; i++) {
      w.move(0, dz);
      w.stairs();
    }
  };
  return { walk, w, shown, stairs, step };
}

test("walking onto a stair climbs it and switches to the upper floor at the top, and back down (#270)", () => {
  const { walk, w, shown, step } = stairWalk([rect("a", 0, -4, 8, 6)]);
  step(-0.05, 30);
  assert.equal(w.map.floor.id, "ground", "still on the steps of the lower floor");
  assert.ok(w.lift > 0.1 && w.lift < 2.7, `lifted part of the way (${w.lift})`);
  assert.deepEqual(shown, ["upper"], "the stairs show while on them");
  step(-0.05, 60);
  assert.equal(w.map.floor.id, "upper", "up on the first floor");
  assert.equal(w.lift, 0);
  assert.equal(shown.at(-1), "upper");
  // away from the top and back onto it: down the stair
  step(-0.05, 30);
  assert.equal(w.map.floor.id, "upper", "no stair taken on the way away");
  step(0.05, 50);
  assert.equal(w.map.floor.id, "ground", "on the steps down (lower floor)");
  assert.ok(w.lift > 0 && w.lift < 2.7, `part of the way down (${w.lift})`);
  step(0.05, 80);
  assert.equal(w.lift, 0);
  assert.equal(shown.at(-1), "ground");
  walk.dispose();
});

test("on the steps both floors show; stepping off at the top ends that (#312)", () => {
  const { walk, w, stairs, step } = stairWalk([rect("a", 0, -4, 8, 6)]);
  step(-0.05, 30);
  assert.deepEqual(stairs, [true], "on the steps");
  step(-0.05, 60);
  assert.equal(w.map.floor.id, "upper");
  assert.deepEqual(stairs, [true, false], "off the top");
  walk.dispose();
});

test("a wall of the lower floor under the top step does not stop the climb", () => {
  // the hall ends where the stair arrives upstairs; behind that wall, a cupboard under the landing
  const { walk, w, step } = stairWalk([rect("hall", 0, 1, 8, 6), rect("cupboard", 0, -4, 8, 1)]);
  step(-0.05, 90);
  assert.equal(w.map.floor.id, "upper", `up on the first floor (stopped at lift ${w.lift})`);
  walk.dispose();
});

test("stairSpot finds the nearest point on the way and its height", () => {
  const way: [number, number, number][] = [[0, 0, 4], [0, 2.7, 1]];
  const mid = stairSpot(way, [0.2, 2.5]);
  assert.ok(Math.abs(mid.s - 1.5) < 1e-9 && Math.abs(mid.dist - 0.2) < 1e-9 && Math.abs(mid.h - 1.35) < 1e-9);
});

test("a stair drawn as two flights is climbed round the corner and switches floors only at the top (#304)", () => {
  const run = (flights: ReturnType<typeof flightA>[]) => {
    const b = twoFloors(...flights);
    const v = fakeViewer();
    const walk = new WalkCamera(v as never, new FloorMap(b, b.floors[0]), fakeSurface(), { onRoom() {}, start: { x: 6.4, z: 11.688, yaw: 0, pitch: 0 }, onFloor() {} });
    const w = walk as unknown as { move(dx: number, dz: number): void; stairs(): void; lift: number; map: FloorMap; state: { x: number; z: number } };
    const to = (x: number, z: number) => {
      for (let i = 0; i < 400; i++) {
        const dx = x - w.state.x;
        const dz = z - w.state.z;
        const d = Math.hypot(dx, dz);
        if (d < 0.03) return;
        w.move((dx / d) * Math.min(0.05, d), (dz / d) * Math.min(0.05, d));
        w.stairs();
      }
    };
    return { walk, w, to };
  };
  // both flights: along the first, round the corner, up the second
  const full = run([flightA(), flightB()]);
  full.to(7.2, 11.688);
  assert.ok(full.w.lift > 0 && full.w.lift < 0.55, `on the first flight (${full.w.lift})`);
  full.to(8.2, 11.688);
  assert.ok(Math.abs(full.w.lift - 0.55) < 0.15, `at the turn (${full.w.lift})`);
  assert.equal(full.w.map.floor.id, "ground");
  full.to(7.7, 11.188);
  full.to(7.7, 10.3);
  assert.ok(full.w.lift > 1 && full.w.lift < 2.75, `well up the second flight (${full.w.lift})`);
  full.to(7.7, 8.5);
  assert.equal(full.w.map.floor.id, "upper", "up on the next floor");
  full.walk.dispose();
  // the short flight alone: no floor change, no lift
  const alone = run([flightA()]);
  alone.to(8.6, 11.688);
  assert.equal(alone.w.map.floor.id, "ground");
  assert.equal(alone.w.lift, 0);
  alone.walk.dispose();
});

test("a tap works a device or walks to the floor, a drag looks (#767)", () => {
  const surface = fakeSurface();
  const taps: [number, number][] = [];
  let device = true;
  const walk = new WalkCamera(fakeViewer() as never, new FloorMap(building, floor), surface, { onRoom() {}, start: { x: 2, z: 2.5, yaw: 0, pitch: -0.1 }, onTap: (x, y) => (taps.push([x, y]), device) });
  const tap = (x: number, y: number) => (point(surface, "pointerdown", x, y), point(surface, "pointerup", x, y));
  tap(600, 500);
  frames(20);
  assert.deepEqual(taps, [[500, 450]], "a point of the 3D view");
  assert.equal(walk.state.x, 2, "the device took it: one stays");
  device = false;
  tap(600, 500);
  frames(20);
  assert.ok(walk.state.x > 2.1, "to the floor there");
  // the click after a finger's tap is not for what the tap opened
  const end = new Event("touchend", { cancelable: true });
  surface.dispatchEvent(end);
  assert.ok(end.defaultPrevented);
  // the right button uses nothing
  point(surface, "pointerdown", 600, 500, { button: 2 });
  point(surface, "pointerup", 600, 500, { button: 2 });
  assert.equal(taps.length, 2);
  // a drag asks for no device: the ray is cast on a click only
  const { yaw } = walk.state;
  point(surface, "pointerdown", 600, 300);
  for (let i = 1; i < 9; i++) point(surface, "pointermove", 600 + i * 20, 300);
  point(surface, "pointerup", 760, 300);
  assert.equal(taps.length, 2);
  assert.ok(walk.state.yaw < yaw - 0.1);
  walk.dispose();
});

test("one gets up to the pace and stops softly; Shift walks faster, two keys at once do not (#768)", () => {
  const go = (codes: string[], more: Record<string, unknown> = {}, still = false) => {
    (globalThis as { matchMedia?: unknown }).matchMedia = () => ({ matches: still });
    const walk = new WalkCamera(fakeViewer() as never, new FloorMap(building, floor), fakeSurface(), { onRoom() {}, start: { x: 1, z: 1, yaw: 0, pitch: 0 } });
    const steps: number[] = [];
    const step = (n: number) => {
      for (let i = 0; i < n; i++) {
        const { x, z } = walk.state;
        frames(1);
        steps.push(Math.hypot(walk.state.x - x, walk.state.z - z) * 60);
      }
    };
    for (const c of codes) key("keydown", c, c, more);
    step(45);
    for (const c of codes) key("keyup", c, c);
    const at = steps.length;
    step(60);
    walk.dispose();
    delete (globalThis as { matchMedia?: unknown }).matchMedia;
    return { top: Math.max(...steps), first: steps.find((v) => v > 0)!, end: steps.at(-1), stop: steps[at], most: Math.max(...steps.slice(1).map((v, i) => Math.abs(v - steps[i]))) };
  };
  const plain = go(["KeyW"]);
  assert.ok(Math.abs(plain.top - 1.5) < 0.05, `${plain.top} m/s`);
  assert.ok(plain.first < 0.5 && plain.stop > 1 && plain.end === 0 && plain.most < 0.4, JSON.stringify(plain));
  assert.ok(Math.abs(go(["KeyW"], { shiftKey: true }).top - 2.8) < 0.1);
  assert.ok(go(["KeyW", "KeyD"]).top < 1.55);
  const still = go(["KeyW"], {}, true);
  assert.ok(still.stop === 0 && still.first > 1.4, "less motion: at the pace at once, no gliding");
});

test("a doorway helps one through instead of stopping one at its frame; a wall beside it does not (#768)", () => {
  const rooms = [rect("a", 0, 0, 4, 4), rect("b", 4, 0, 8, 4)];
  const door: Opening = { id: "d", type: "door", room_id: "a", edge: 1, offset: 2, width: 0.9, height: 2, sill: 0, entity: null } as unknown as Opening;
  const f = { ...newFloor("f", "Ground", 0), rooms, openings: [door] };
  const b = { ...emptyBuilding(), floors: [f] };
  const map = new FloorMap(b, f);
  assert.equal(map.doors.length, 1);
  const [mx, mz] = map.doors[0].centre;
  const through = (off: number, yaw = 0) => {
    const walk = new WalkCamera(fakeViewer() as never, map, fakeSurface(), { onRoom() {}, start: { x: mx - 1.2, z: mz + off, yaw, pitch: 0 } });
    key("keydown", "KeyW", "w");
    let most = 0;
    for (let i = 0; i < 120; i++) {
      const { x, z } = walk.state;
      frames(1);
      most = Math.max(most, Math.hypot(walk.state.x - x, walk.state.z - z) * 60);
    }
    key("keyup", "KeyW", "w");
    walk.dispose();
    assert.ok(most < 1.6, `no jump (${most} m/s)`);
    return walk.state.x > mx + 0.5;
  };
  for (const off of [0, 0.35, -0.35, 0.5, -0.5]) assert.equal(through(off), true, `${off} m beside the middle`);
  for (const off of [0.9, -0.9]) assert.equal(through(off), false, `${off} m beside it is the wall`);
});

test("with the mouse caught a click is for the middle, and walking there leaves the view alone (#768)", () => {
  const surface = fakeSurface();
  const taps: [number, number][] = [];
  const walk = new WalkCamera(fakeViewer() as never, new FloorMap(building, floor), surface, { onRoom() {}, start: { x: 2, z: 2, yaw: 0.3, pitch: -0.5 }, onTap: (x, y) => (taps.push([x, y]), false) });
  walk.caught = true;
  walk.look(100, -50);
  assert.ok(Math.abs(walk.state.yaw - 0.52) < 1e-9 && Math.abs(walk.state.pitch + 0.39) < 1e-9, "to the right and up");
  walk.look(0, -100000);
  assert.equal(walk.state.pitch, 0.8);
  walk.state.pitch = -0.5;
  point(surface, "pointerdown", 0, 0);
  point(surface, "pointerup", 0, 0);
  assert.deepEqual(taps, [[500, 300]]);
  const { yaw } = walk.state;
  frames(30);
  assert.ok(walk.state.x > 2.3, "one walks to the floor there");
  assert.equal(walk.state.yaw, yaw);
  walk.dispose();
});
