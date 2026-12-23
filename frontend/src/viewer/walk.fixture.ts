// For the tests of the walk: a page without a browser, and what the walk's camera uses of the 3D view.
import type { Room } from "../model.ts";

const g = globalThis as unknown as Record<string, unknown>;
let queue: ((t: number) => void)[] = [];
let now = 0;
// one clock for the frames and the page
performance.now = () => now;
g.window ??= new EventTarget();
g.document ??= new EventTarget();
g.requestAnimationFrame = (fn: (t: number) => void) => queue.push(fn);
g.cancelAnimationFrame = () => (queue = []);

/** Draws `n` frames, 1/60 s apart. */
export function frames(n: number): void {
  for (let i = 0; i < n; i++) {
    now += 1000 / 60;
    for (const fn of queue.splice(0)) fn(now);
  }
}

/** What one touches while walking: its size, for the drag. */
export function fakeSurface(): HTMLElement {
  return Object.assign(new EventTarget(), { clientHeight: 600, parentElement: new EventTarget() }) as unknown as HTMLElement;
}

/** A finger or mouse event on the surface. */
export function point(on: EventTarget, type: string, clientX: number, clientY: number, more: Record<string, unknown> = {}): void {
  on.dispatchEvent(Object.assign(new Event(type, { cancelable: true }), { clientX, clientY, pointerId: 1, pointerType: "mouse", button: 0, ...more }));
}

export function rect(id: string, x0: number, z0: number, x1: number, z1: number): Room {
  return { id, name: id, area_id: null, points: [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], floor_material: "wood" };
}

export function fakeViewer() {
  return {
    camera: { position: { set() {}, x: 0, y: 0, z: 0 }, lookAt() {}, fov: 50, near: 0.1, updateProjectionMatrix() {}, aspect: 1 },
    controls: { update: () => false as boolean, view: { target: { x: 0, y: 0, z: 0, set() {} }, radius: 1, theta: 0, phi: 0 } },
    floorMap: new Map(),
    floors: [],
    labels: { style: { visibility: "" } },
    renderer: { domElement: { getBoundingClientRect: () => ({ left: 100, top: 50, width: 1000, height: 600 }) } },
    invalidate() {},
    updateWalls() {},
    onControls: null as (() => void) | null,
  };
}
