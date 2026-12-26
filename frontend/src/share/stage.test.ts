import assert from "node:assert/strict";
import { test } from "node:test";
import { DEFAULT_SETTINGS } from "../model.ts";

const g = globalThis as Record<string, any>;
// a page whose canvases draw nothing
const ctx = () => new Proxy({}, { get: (_, k) => (/^create/.test(String(k)) ? () => ({ addColorStop: () => undefined }) : () => undefined), set: () => true });
g.window ??= g;
g.document ??= { createElement: () => ({ style: {}, append: () => undefined, remove: () => undefined, getContext: ctx, width: 0, height: 0 }) };
const { day, evening, ShareStage } = await import("./stage.ts");
const { SHAPES } = await import("./turn.ts");

/** A 3D view of two floors with one outer wall (bit 0) before the camera. */
function viewer() {
  const calls: string[] = [];
  const floor = (id: string, elevation: number) => ({ floor: { id, elevation, height: 2.5, rooms: [{ id: `${id}r`, points: [[0, 0], [8, 0], [8, 6], [0, 6]] }] }, mask: { glass: { value: 0 }, standing: { value: 0 } }, y: 0, ty: 0, o: 1, to: 1 });
  const v: any = {
    calls,
    floors: [floor("down", 0), floor("up", 2.5)],
    roof: { group: { visible: false }, cheekMask: { glass: { value: 0 } } },
    updateWalls() {
      for (const f of v.floors) [f.mask.glass.value, f.mask.standing.value] = [1, 0xffff];
      v.roof.cheekMask.glass.value = 1;
    },
    camera: { near: 0.1, far: 400, updateProjectionMatrix: () => calls.push("lens") },
    controls: { view: { radius: 45, theta: 0, phi: 1, target: { x: 0, y: 0, z: 0, set: () => undefined } }, velocity: {} },
    realism: { lawn: { scale: { x: 20, setScalar: (n: number) => void (v.realism.lawn.scale.x = n) }, material: {} } },
    renderer: { info: { render: { frame: 0 } }, domElement: {}, setPixelRatio: () => undefined },
    sky: { canvas: { hidden: true } },
    focus3d: { shared: { uFocus: { value: 0 } } },
    render: () => (v.updateWalls(), v.renderer.info.render.frame++),
    selectRoom: (id: string) => (calls.push(`room ${id}`), (v.focus3d.shared.uFocus.value = 1)),
    busy: () => false,
  };
  const known = new Set(Object.keys(v));
  return new Proxy(v, { get: (t, k: string) => (known.has(k) || !/^(set|invalidate|resize|dispose)/.test(k) ? t[k] : (...a: unknown[]) => void calls.push(`${k} ${JSON.stringify(a[0])}`)) });
}

const scene = (o: object) =>
  ({ plan: { floors: [], settings: DEFAULT_SETTINGS }, lamps: [], floorId: null, roomId: null, explode: false, roof: false, closed: false, asSeen: false, outside: day(180), festive: { snow: 0, lights: "off", outline: false }, spill: false, ...o }) as never;
const stage = () => {
  const v = viewer();
  return { v, s: new ShareStage({ append: () => undefined } as never, () => v as never, { style: { base: "neon" }, accent: null, wallMode: "auto" } as never, SHAPES[0]!) };
};
const walls = (v: any) => v.floors.map((f: any) => [f.mask.glass.value, f.mask.standing.value & 1]);

test("from outside every wall stands; on an open floor those before the camera are cut low; the first picture has them as on the screen", async () => {
  const { v, s } = stage();
  assert.equal(await s.show(scene({ roof: true, closed: true }), () => false), true);
  assert.deepEqual([walls(v), v.roof.cheekMask.glass.value], [[[0, 1], [0, 1]], 0]);
  await s.show(scene({ floorId: "up" }), () => false);
  assert.deepEqual(walls(v), [[0, 1], [0, 0]], "the floor below stays whole");
  await s.show(scene({ floorId: "up", asSeen: true }), () => false);
  assert.deepEqual(walls(v), [[1, 1], [1, 1]]);
  await s.show(scene({ floorId: "up", roomId: "upr" }), () => false);
  assert.ok(v.calls.includes("room upr"));
});

test("the lawn of a picture has no edge in sight (#829)", async () => {
  const { v, s } = stage();
  await s.show(scene({}), () => false);
  assert.ok(v.realism.lawn.scale.x > 200 && v.camera.far > 2000);
});

test("the made-up lights: a high sun by day, the hour after sunset", () => {
  assert.ok(day(180).sun!.elevation > 25);
  assert.ok(evening(180).sun!.elevation < 0 && evening(180).sun!.elevation > -6);
});
