// mmWave radar targets and zones (#624): the sensor frame on the plan (mm to m, turned, mirrored), the target and zone
// sensors found on the device, reading targets, zones read from and written back to the device, the smoothing of the
// dots (eased, capped speed, no jumps), the layer's drawing in 3D (with a stand-in three.js) and on the 2D plan, and
// that the layer is a lazy chunk that runs nothing without a radar.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import type { Building, Placement } from "./model.ts";
import {
  DEADBAND,
  findRadar,
  frameOf,
  importZones,
  inside,
  JUMP,
  MAX_SPEED,
  planToSensor,
  radarTargets,
  readTarget,
  rectToPlan,
  sensorToPlan,
  toMetres,
  Track,
  triangulate,
  wedge,
  zoneCorner,
  zoneWrites,
  type RadarFrame,
} from "./radar.ts";
import { edgeTris, fillTris, planRadars, RadarLayer } from "./radar-layer.ts";
import { parsePoints, pointsText } from "./components/editor/radar-form.ts";
import type { HomeAssistant } from "./types.ts";

const near = (a: number, b: number, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} ≈ ${b}`);
const nearP = (a: readonly number[], b: readonly number[], eps = 1e-6) => a.forEach((v, i) => near(v, b[i], eps));

test("sensor frame to plan: facing +z the sensor's right is -x; turned like a camera; mirrored", () => {
  const f: RadarFrame = { x: 2, z: 3, rotation: 0, mirror: false };
  nearP(sensorToPlan(f, 0, 1.5), [2, 4.5]); // straight out
  nearP(sensorToPlan(f, 1, 0), [1, 3]); // its right
  // turned 90°: straight out is -x (as pushCameraModel turns local +z)
  const t: RadarFrame = { ...f, rotation: 90 };
  nearP(sensorToPlan(t, 0, 2), [0, 3]);
  nearP(sensorToPlan(t, 1, 0), [2, 2]);
  nearP(sensorToPlan({ ...f, mirror: true }, 1, 0), [3, 3]);
  // and back, for any turn and mirror
  for (const rot of [0, 33, 90, 180, 271]) {
    for (const mirror of [false, true]) {
      const g = { ...f, rotation: rot, mirror };
      const p = sensorToPlan(g, -0.7, 2.4);
      nearP(planToSensor(g, p[0], p[1]), [-0.7, 2.4]);
    }
  }
});

test("lengths in mm (also no unit), cm, m, in, ft", () => {
  near(toMetres(1500, "mm"), 1.5);
  near(toMetres(1500, undefined), 1.5);
  near(toMetres(150, "cm"), 1.5);
  near(toMetres(1.5, "m"), 1.5);
  near(toMetres(10, "in"), 0.254);
  near(toMetres(2, "ft"), 0.6096);
});

/** An LD2450-like device: three targets (x/y in mm), zones with begin/end numbers, and another device's entities. */
const reg = (ids: string[], device: string) => Object.fromEntries(ids.map((id) => [id, { entity_id: id, device_id: device }]));
const LD = [
  "binary_sensor.office_radar_presence",
  "sensor.office_radar_target_1_x",
  "sensor.office_radar_target_1_y",
  "sensor.office_radar_target_2_x",
  "sensor.office_radar_target_2_y",
  "sensor.office_radar_target_3_x",
  "sensor.office_radar_target_3_y",
  "sensor.office_radar_target_1_speed",
  "number.office_radar_zone_1_begin_x",
  "number.office_radar_zone_1_begin_y",
  "number.office_radar_zone_1_end_x",
  "number.office_radar_zone_1_end_y",
  "binary_sensor.office_radar_zone_1_occupancy",
  "number.office_radar_zone_2_x1",
  "number.office_radar_zone_2_y1",
  "number.office_radar_zone_2_x2",
  "number.office_radar_zone_2_y2",
  "binary_sensor.office_radar_zone_2",
];
const hassOf = (states: Record<string, { state: string; attributes?: Record<string, unknown> }>): HomeAssistant =>
  ({
    entities: { ...reg(LD, "dev_ld"), ...reg(["sensor.other_target_1_x", "sensor.other_target_1_y"], "dev_other"), ...reg(["sensor.polar_target_1_distance", "sensor.polar_target_1_angle"], "dev_polar") },
    states: Object.fromEntries(Object.entries(states).map(([id, s]) => [id, { entity_id: id, state: s.state, attributes: s.attributes ?? {} }])),
  }) as unknown as HomeAssistant;

test("auto-detect: target x/y and zone numbers by name, only within the same Home Assistant device", () => {
  const found = findRadar(hassOf({}), "binary_sensor.office_radar_presence");
  assert.deepEqual(found.targets, [
    { x: "sensor.office_radar_target_1_x", y: "sensor.office_radar_target_1_y" },
    { x: "sensor.office_radar_target_2_x", y: "sensor.office_radar_target_2_y" },
    { x: "sensor.office_radar_target_3_x", y: "sensor.office_radar_target_3_y" },
  ]);
  assert.deepEqual(found.zones, [
    { n: 1, x1: "number.office_radar_zone_1_begin_x", y1: "number.office_radar_zone_1_begin_y", x2: "number.office_radar_zone_1_end_x", y2: "number.office_radar_zone_1_end_y", occupancy: "binary_sensor.office_radar_zone_1_occupancy" },
    { n: 2, x1: "number.office_radar_zone_2_x1", y1: "number.office_radar_zone_2_y1", x2: "number.office_radar_zone_2_x2", y2: "number.office_radar_zone_2_y2", occupancy: "binary_sensor.office_radar_zone_2" },
  ]);
  // distance and angle sensors are read as polar targets
  assert.deepEqual(findRadar(hassOf({}), "sensor.polar_target_1_angle").targets.find((t) => t.polar), { x: "sensor.polar_target_1_distance", y: "sensor.polar_target_1_angle", polar: true });
  // a device without a registry entry finds nothing
  assert.deepEqual(findRadar(hassOf({}), "binary_sensor.nowhere"), { targets: [], zones: [] });
  // targets chosen by hand win
  const own = { entity_id: "binary_sensor.office_radar_presence", radar: { targets: [{ x: "sensor.a", y: "sensor.b" }] } };
  assert.deepEqual(radarTargets(hassOf({}), own), [{ x: "sensor.a", y: "sensor.b" }]);
  assert.equal(radarTargets(hassOf({}), { ...own, radar: {} }).length, 3);
});

test("zone corner names: begin/end, start/stop, x1/y2", () => {
  assert.equal(zoneCorner("begin_x"), "x1");
  assert.equal(zoneCorner("x_end"), "x2");
  assert.equal(zoneCorner("start_y"), "y1");
  assert.equal(zoneCorner("y2"), "y2");
  assert.equal(zoneCorner("x1"), "x1");
  assert.equal(zoneCorner("timeout"), null);
});

test("reading targets: mm to m, 0/0 is no target, unavailable is none, polar in degrees", () => {
  const h = hassOf({
    "sensor.x": { state: "-500", attributes: { unit_of_measurement: "mm" } },
    "sensor.y": { state: "2000", attributes: { unit_of_measurement: "mm" } },
    "sensor.z0": { state: "0" },
    "sensor.na": { state: "unavailable" },
    "sensor.d": { state: "2", attributes: { unit_of_measurement: "m" } },
    "sensor.a": { state: "30", attributes: { unit_of_measurement: "°" } },
  });
  nearP(readTarget(h.states, { x: "sensor.x", y: "sensor.y" })!, [-0.5, 2]);
  assert.equal(readTarget(h.states, { x: "sensor.z0", y: "sensor.z0" }), null);
  assert.equal(readTarget(h.states, { x: "sensor.na", y: "sensor.y" }), null);
  nearP(readTarget(h.states, { x: "sensor.d", y: "sensor.a", polar: true })!, [1, Math.sqrt(3)]);
});

test("zones read from the device land on the plan; written back as the rectangle round them", () => {
  const h = hassOf({
    "number.office_radar_zone_1_begin_x": { state: "-1000", attributes: { unit_of_measurement: "mm", min: -4000, max: 4000 } },
    "number.office_radar_zone_1_begin_y": { state: "500", attributes: { unit_of_measurement: "mm", min: 0, max: 6000 } },
    "number.office_radar_zone_1_end_x": { state: "1000", attributes: { unit_of_measurement: "mm", min: -4000, max: 4000 } },
    "number.office_radar_zone_1_end_y": { state: "2500", attributes: { unit_of_measurement: "mm", min: 0, max: 6000 } },
    // zone 2 is unset (all 0): left out
    "number.office_radar_zone_2_x1": { state: "0" },
    "number.office_radar_zone_2_y1": { state: "0" },
    "number.office_radar_zone_2_x2": { state: "0" },
    "number.office_radar_zone_2_y2": { state: "0" },
  });
  const f: RadarFrame = { x: 5, z: 0, rotation: 0, mirror: false };
  const found = findRadar(h, "binary_sensor.office_radar_presence");
  const zones = importZones(h.states, f, found.zones);
  assert.equal(zones.length, 1);
  assert.equal(zones[0].device_zone, 1);
  assert.equal(zones[0].occupancy, "binary_sensor.office_radar_zone_1_occupancy");
  assert.deepEqual(zones[0].points, [
    [6, 0.5],
    [4, 0.5],
    [4, 2.5],
    [6, 2.5],
  ]);
  // turned and moved on the plan, it writes the same numbers back (in its frame)
  const g: RadarFrame = { x: 1, z: 1, rotation: 37, mirror: true };
  const z2 = { points: rectToPlan(g, -1, 0.5, 1, 2.5) };
  const writes = zoneWrites(h.states, g, z2, found.zones[0])!;
  // (the plan keeps corners to the cm: a few mm off at a turn)
  writes.forEach((w, i) => assert.ok(Math.abs(w.value - [-1000, 500, 1000, 2500][i]) <= 6, `${w.entity} ${w.value}`));
  assert.deepEqual(
    writes.map((w) => w.entity),
    ["number.office_radar_zone_1_begin_x", "number.office_radar_zone_1_begin_y", "number.office_radar_zone_1_end_x", "number.office_radar_zone_1_end_y"],
  );
  // clamped to the number's range
  const far = zoneWrites(h.states, f, { points: rectToPlan(f, -9, 0.5, 9, 9) }, found.zones[0])!;
  assert.deepEqual(far.map((w) => w.value), [-4000, 500, 4000, 6000]);
});

test("field of view wedge: apex at the sensor, arc at its reach; 360° is a circle", () => {
  const f: RadarFrame = { x: 0, z: 0, rotation: 0, mirror: false };
  const w = wedge(f, 120, 6, 12);
  nearP(w[0], [0, 0]);
  assert.equal(w.length, 14);
  for (const p of w.slice(1)) near(Math.hypot(p[0], p[1]), 6);
  // its middle points straight out
  nearP(w[7], [0, 6]);
  const c = wedge(f, 360, 3, 8);
  assert.equal(c.length, 16);
  for (const p of c) near(Math.hypot(p[0], p[1]), 3);
});

test("triangulation of a concave zone covers its area exactly; inside test", () => {
  const L: [number, number][] = [
    [0, 0],
    [3, 0],
    [3, 1],
    [1, 1],
    [1, 3],
    [0, 3],
  ];
  for (const poly of [L, [...L].reverse()]) {
    const t = triangulate(poly);
    assert.equal(t.length, 12);
    let area = 0;
    for (let i = 0; i < t.length; i += 3) {
      const [a, b, c] = [poly[t[i]], poly[t[i + 1]], poly[t[i + 2]]];
      area += Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / 2;
    }
    near(area, 5);
  }
  assert.ok(inside([0.5, 2], L));
  assert.ok(!inside([2, 2], L));
  assert.equal(fillTris(L, 0.02).length, 4 * 9);
  assert.equal(edgeTris(L, 0.02, 0.04).length, 6 * 18);
});

/** Runs a track for `secs` at 60 frames a second; returns the largest step of a frame (m). */
const run = (t: Track, secs: number): number => {
  let max = 0;
  for (let i = 0; i < secs * 60; i++) {
    const [x, z] = [t.x, t.z];
    t.step(1 / 60);
    max = Math.max(max, Math.hypot(t.x - x, t.z - z));
  }
  return max;
};

test("smoothing: appears in place, eases to a new reading without overshoot, never faster than walking", () => {
  const t = new Track();
  t.measure([1, 1]);
  assert.equal(t.x, 1);
  run(t, 0.5);
  near(t.alpha, 1);
  // a step of 1.5 m: eased, capped at a walk, arriving without overshoot
  t.measure([2.5, 1]);
  const xs: number[] = [];
  let max = 0;
  for (let i = 0; i < 180; i++) {
    const x = t.x;
    t.step(1 / 60);
    xs.push(t.x);
    max = Math.max(max, t.x - x);
  }
  assert.ok(max <= (MAX_SPEED / 60) * 1.05, `step ${max}`);
  assert.ok(xs.every((x, i) => i === 0 || x >= xs[i - 1] - 1e-9), "moves one way only");
  assert.ok(Math.max(...xs) <= t.gx + 1e-9, "no overshoot");
  // it arrives where the target stands, with no newer reading needed
  run(t, 2);
  near(t.x, 2.5, 1e-3);
  // eased: slow at the start, faster in the middle
  const u = new Track();
  u.measure([0, 0]);
  run(u, 0.5);
  u.measure([1, 0]);
  const steps: number[] = [];
  for (let i = 0; i < 30; i++) {
    const x = u.x;
    u.step(1 / 60);
    steps.push(u.x - x);
  }
  assert.ok(steps[0] < steps[5], "speeds up from rest");
});

test("smoothing: noise under the dead band does not move the dot; a far reading fades out and back, no glide across", () => {
  const t = new Track();
  t.measure([2, 2]);
  run(t, 1);
  t.measure([2 + DEADBAND * 0.5, 2 - DEADBAND * 0.5]);
  assert.equal(t.step(1 / 60), false, "nothing to animate");
  nearP([t.x, t.z], [2, 2]);
  // someone else far away: it fades out where it is, then shows up there
  t.measure([2 + JUMP + 1, 2]);
  const max = run(t, 0.2);
  assert.ok(max < 0.01, "no glide while fading out");
  run(t, 1);
  nearP([t.x, t.z], [2 + JUMP + 1, 2]);
  near(t.alpha, 1);
  // gone: fades out in place and stops
  t.measure(null);
  run(t, 1);
  near(t.alpha, 0);
  assert.equal(t.step(1 / 60), false);
});

// ---- the layer ----

/** A stand-in for the three.js classes the layer borrows. */
class Obj {
  children: Obj[] = [];
  parent: Obj | null = null;
  visible = true;
  name = "";
  renderOrder = 0;
  frustumCulled = true;
  position = { x: 0, y: 0, z: 0, set(x: number, y: number, z: number) { this.x = x; this.y = y; this.z = z; } };
  onBeforeRender: () => void = () => {};
  add(...o: Obj[]) {
    for (const c of o) {
      c.parent = this;
      this.children.push(c);
    }
  }
  remove(o: Obj) {
    this.children = this.children.filter((c) => c !== o);
    o.parent = null;
  }
  traverse(fn: (o: Obj) => void) {
    fn(this);
    for (const c of this.children) c.traverse(fn);
  }
}
class Mesh extends Obj {
  isMesh = true;
  geometry: { dispose(): void; attrs: Record<string, number[]> };
  material: Mat;
  constructor(geometry: { dispose(): void; attrs: Record<string, number[]> }, material: Mat) {
    super();
    this.geometry = geometry;
    this.material = material;
  }
}
class Mat {
  opacity = 1;
  disposed = false;
  color = { r: 0, g: 0, b: 0, setRGB(r: number, g: number, b: number) { this.r = r; this.g = g; this.b = b; } };
  o: Record<string, unknown>;
  constructor(o: Record<string, unknown>) {
    this.o = o;
  }
  dispose() {
    this.disposed = true;
  }
}
class Geo {
  attrs: Record<string, number[]> = {};
  disposed = false;
  setAttribute(k: string, a: { arr: number[] }) {
    this.attrs[k] = a.arr;
  }
  dispose() {
    this.disposed = true;
  }
}
const LIB = { Group: Obj, Mesh, MeshBasicMaterial: Mat, BufferGeometry: Geo, Float32BufferAttribute: class {
    arr: number[];
    constructor(arr: number[]) {
      this.arr = arr;
    }
  }, DoubleSide: 2 };

const RADAR_PL: Placement = {
  entity_id: "binary_sensor.office_radar_presence",
  x: 2,
  z: 0,
  y: null,
  rotation: 0,
  radar: { zones: [{ id: "zone_1", points: [[1, 1], [3, 1], [3, 3], [1, 3]], occupancy: "binary_sensor.office_radar_zone_1_occupancy" }, { id: "sofa", points: [[1, 4], [3, 4], [3, 5], [1, 5]] }] },
};
const plan = (pl: Placement[]): Building => ({ version: 9, floors: [{ id: "g", name: "G", elevation: 0, height: 2.5, cut_height: 1.2, rooms: [], openings: [], furniture: [], placements: pl, background: null, outdoor: [], ha_floor: null }], settings: {} as never, energy: {} as never, presence: [] });
const states = (t1: [number, number] | null, t2: [number, number] | null, zone: "on" | "off") =>
  hassOf({
    "sensor.office_radar_target_1_x": { state: String(t1?.[0] ?? 0), attributes: { unit_of_measurement: "mm" } },
    "sensor.office_radar_target_1_y": { state: String(t1?.[1] ?? 0), attributes: { unit_of_measurement: "mm" } },
    "sensor.office_radar_target_2_x": { state: String(t2?.[0] ?? 0), attributes: { unit_of_measurement: "mm" } },
    "sensor.office_radar_target_2_y": { state: String(t2?.[1] ?? 0), attributes: { unit_of_measurement: "mm" } },
    "sensor.office_radar_target_3_x": { state: "0" },
    "sensor.office_radar_target_3_y": { state: "0" },
    "binary_sensor.office_radar_zone_1_occupancy": { state: zone },
  });

/** requestAnimationFrame by hand: `frames(n)` runs n frames of 1/60 s. */
const raf = () => {
  let queue: ((t: number) => void)[] = [];
  let now = 0;
  (globalThis as Record<string, unknown>).requestAnimationFrame = (fn: (t: number) => void) => (queue.push(fn), queue.length);
  (globalThis as Record<string, unknown>).cancelAnimationFrame = () => (queue = []);
  const perf = globalThis.performance;
  Object.defineProperty(globalThis, "performance", { value: { now: () => now }, configurable: true });
  return {
    frames(n: number) {
      for (let i = 0; i < n; i++) {
        now += 1000 / 60;
        const q = queue;
        queue = [];
        for (const fn of q) fn(now);
      }
    },
    get pending() {
      return queue.length;
    },
    restore() {
      Object.defineProperty(globalThis, "performance", { value: perf, configurable: true });
    },
  };
};

test("layer in 3D: wedge, zones and two dots on the floor; dots glide on a new reading; the zone lights; work only on change", () => {
  const clock = raf();
  try {
    const floor = new Obj();
    let drawn = 0;
    const viewer = { floorMap: new Map([["g", { group: floor }]]), floorId: null, invalidate: () => drawn++ };
    const h0 = states([0, 1000], [-1000, 2000], "off");
    const layer = new RadarLayer({ lib: LIB as never, viewer, building: plan([RADAR_PL]), hass: h0 });
    const root = floor.children[0];
    assert.equal(root.name, "fp3d-radar");
    // wedge + its edge, two zones of fill and edge, three targets of dot and beam
    assert.equal(root.children.length, 2 + 4 + 6);
    clock.frames(30);
    const dots = (root.children as Mesh[]).filter((m) => m.renderOrder === 6);
    assert.equal(dots.filter((d) => d.visible).length, 2, "two targets show, the empty third does not");
    nearP([dots[0].position.x, dots[0].position.z], [2, 1]);
    nearP([dots[1].position.x, dots[1].position.z], [3, 2]);
    // nothing moves: the loop stops
    clock.frames(60);
    assert.equal(clock.pending, 0);
    // the same states again: no work at all
    const before = drawn;
    // (another entity changed: a new hass whose radar states are the same objects)
    layer.setHass({ ...h0, states: { ...h0.states, "light.other": { entity_id: "light.other", state: "on" } } } as unknown as HomeAssistant);
    assert.equal(clock.pending, 0);
    assert.equal(drawn, before);
    // target 1 walks 0.5 m, the zone turns on: the dot glides there, the zone fades in
    const zoneFill = (root.children as Mesh[]).filter((m) => m.renderOrder === 4)[0].material;
    const offColour = zoneFill.color.g;
    layer.setHass(states([0, 1500], [-1000, 2000], "on"));
    clock.frames(1);
    const z1 = dots[0].position.z;
    assert.ok(z1 > 1 && z1 < 1.1, `eased start ${z1}`);
    clock.frames(120);
    assert.ok(dots[0].position.z > 1.25 && dots[0].position.z <= 1.5);
    assert.notEqual(zoneFill.color.g, offColour, "the zone lit");
    // the floor's share of the view sets the opacity as it draws
    dots[0].onBeforeRender();
    assert.ok((dots[0].material as Mat).opacity > 0.9);
    // a target leaves: its dot fades out
    layer.setHass(states(null, [-1000, 2000], "on"));
    clock.frames(60);
    assert.equal(dots[0].visible, false);
    assert.equal(dots[1].visible, true);
    layer.dispose();
    assert.equal(floor.children.length, 0);
  } finally {
    clock.restore();
  }
});

test("layer on the 2D plan: an SVG group per radar on its floor, dots placed in plan metres", () => {
  const clock = raf();
  // a minimal SVG document for the layer
  const made: { tag: string; attrs: Record<string, string>; children: unknown[]; style: Record<string, string>; cx?: unknown; cy?: unknown; remove(): void }[] = [];
  const mk = (tag: string) => {
    const e = {
      tag,
      attrs: {} as Record<string, string>,
      children: [] as unknown[],
      style: {} as Record<string, string>,
      cx: { baseVal: { value: 0 } },
      cy: { baseVal: { value: 0 } },
      setAttribute(k: string, v: string) {
        this.attrs[k] = v;
      },
      appendChild(c: unknown) {
        this.children.push(c);
      },
      remove() {
        e.attrs.removed = "1";
      },
    };
    made.push(e);
    return e;
  };
  const doc = globalThis.document;
  (globalThis as Record<string, unknown>).document = { createElementNS: (_: string, tag: string) => mk(tag) };
  try {
    const g = mk("g");
    const viewer = { overlay: () => ({ g, floorId: "g" }) };
    const layer = new RadarLayer({ lib: null, viewer, building: plan([RADAR_PL]), hass: states([0, 1000], [-1000, 2000], "on") });
    const group = g.children[0] as (typeof made)[number];
    assert.equal(group.attrs["data-floor"], "g");
    clock.frames(30);
    const circles = made.filter((e) => e.tag === "circle" && e.attrs.stroke === "#fff");
    assert.equal(circles.length, 3);
    const c0 = circles[0] as unknown as { cx: { baseVal: { value: number } }; cy: { baseVal: { value: number } }; attrs: Record<string, string> };
    nearP([c0.cx.baseVal.value, c0.cy.baseVal.value], [2, 1]);
    assert.equal(c0.attrs.opacity, "1.00");
    const zone = made.find((e) => e.attrs.class === "fp3d-p2d-radar-zone")!;
    assert.ok(Number(zone.attrs["fill-opacity"]) > 0.3, "the occupied zone is lit");
    // the sofa zone has no sensor: it lights while a target is inside (target 2 is at 3, 2: not inside)
    const sofa = made.filter((e) => e.attrs.class === "fp3d-p2d-radar-zone")[1];
    assert.ok(Number(sofa.attrs["fill-opacity"]) < 0.2);
    layer.setHass(states([0, 1000], [-500, 4500], "on"));
    clock.frames(120);
    assert.ok(Number(sofa.attrs["fill-opacity"]) > 0.3, "a target in the sofa zone lights it");
    layer.dispose();
    assert.equal(group.attrs.removed, "1");
  } finally {
    (globalThis as Record<string, unknown>).document = doc;
    clock.restore();
  }
});

test("only placed devices with radar set are radars", () => {
  assert.equal(planRadars(plan([RADAR_PL, { entity_id: "light.a", x: 0, z: 0, y: null }])).length, 1);
  assert.equal(planRadars(plan([{ ...RADAR_PL, radar: null }])).length, 0);
});

test("zone corners typed in the editor", () => {
  assert.deepEqual(parsePoints("1 2; 3,4; 5 6.004"), [
    [1, 2],
    [3, 4],
    [5, 6],
  ]);
  assert.equal(parsePoints("1 2; 3 4"), null);
  assert.equal(parsePoints("1 2; 3 x; 5 6"), null);
  assert.equal(pointsText([[1, 2], [3.5, 4]]), "1 2; 3.5 4");
});

test("the layer is a lazy chunk: loaded only for a plan with a radar, with three.js lent by the 3D bundle", () => {
  const view = readFileSync(new URL("./components/view3d.ts", import.meta.url), "utf8");
  assert.match(view, /import\("\.\.\/radar-layer\.ts"\)/);
  assert.ok(!/^import [^t][^\n]*radar-layer/m.test(view), "no static import of the layer");
  assert.match(view, /placements\.some\(\(p\) => p\.radar\)/);
  const chunk = readFileSync(new URL("./radar-layer.ts", import.meta.url), "utf8");
  assert.ok(!/from "three"/.test(chunk.replace(/^import type [^\n]*$/gm, "")), "three.js is lent by the 3D bundle");
  // frame by frame only numbers are written: no new objects in the loop's placing code
  const place = chunk.slice(chunk.indexOf("private placeDot"), chunk.indexOf("private clear"));
  assert.ok(!/new |[=(,]\s*\[|\.map\(|=> \{|\$\{/.test(place.replace(/\/\/[^\n]*/g, "")), "no allocation per frame");
});

test("frameOf takes a placement's place, turn and mirror", () => {
  assert.deepEqual(frameOf({ x: 1, z: 2, rotation: 45, radar: { mirror: true } }), { x: 1, z: 2, rotation: 45, mirror: true });
  assert.deepEqual(frameOf({ x: 1, z: 2 }), { x: 1, z: 2, rotation: 0, mirror: false });
});
