// People as dots at their real position (#637): the tracker's two-point alignment, reading x/y and distances,
// trilateration (least squares), keeping points in the rooms, which radar target is whose, the eased walk (at most
// 2 m/s, a fade on a big jump), the opt-in (nobody is read or shown unless ticked), the Settings form's parsing and that
// the layer is a lazy chunk.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import type { Building, Floor, Placement, PersonDotLink } from "./model.ts";
import {
  alignOf,
  assignTargets,
  clampToRooms,
  dotLinks,
  findDistances,
  floorAt,
  PERSON_JUMP,
  PERSON_MAX_SPEED,
  readDistance,
  readXy,
  trackerToPlan,
  trilaterate,
  xyCandidates,
  type Claimant,
  type SeenTarget,
} from "./person-dots.ts";
import { Track } from "./radar.ts";
import { PersonDotsLayer } from "./person-dots-layer.ts";
import { parsePair } from "./components/editor/person-dots-form.ts";
import type { PersonMarker } from "./presence.ts";
import type { HomeAssistant } from "./types.ts";

const near = (a: number, b: number, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} ≈ ${b}`);
const nearP = (a: readonly number[], b: readonly number[], eps = 1e-6) => a.forEach((v, i) => near(v, b[i], eps));

const rect = (x0: number, z0: number, x1: number, z1: number): [number, number][] => [
  [x0, z0],
  [x1, z0],
  [x1, z1],
  [x0, z1],
];
const floor = (id: string, elevation: number, placements: Placement[] = []): Floor =>
  ({
    id,
    name: id,
    elevation,
    height: 2.5,
    cut_height: 1.2,
    rooms: [
      { id: `${id}_lounge`, name: "Lounge", points: rect(0, 0, 5, 4), area_id: null },
      { id: `${id}_kitchen`, name: "Kitchen", points: rect(5, 0, 9, 4), area_id: null },
    ],
    openings: [],
    furniture: [],
    placements,
    background: null,
    outdoor: [],
    ha_floor: null,
  }) as unknown as Floor;
const building = (people: PersonDotLink[], placements: Placement[] = [], align: Building["settings"]["person_dots"] extends infer T ? (T extends { align?: infer A } ? A : never) : never = null): Building =>
  ({
    version: 9,
    floors: [floor("g", 0, placements), floor("f1", 2.7)],
    settings: { person_dots: { people, align } },
    energy: {},
    presence: [],
  }) as unknown as Building;
const st = (states: Record<string, { state: string; attributes?: Record<string, unknown> }>): HomeAssistant["states"] =>
  Object.fromEntries(Object.entries(states).map(([id, s]) => [id, { entity_id: id, state: s.state, attributes: s.attributes ?? {} }])) as HomeAssistant["states"];

// ---------------------------------------------------------------- alignment

test("two point pairs lay the tracker's frame onto the plan: turned, scaled, moved, mirrored", () => {
  // the tracker's x runs along the plan's z, its metres are half the plan's, its origin at plan (2, 1)
  const s = alignOf({ tracker: [[0, 0], [1, 0]], plan: [[2, 1], [2, 3]] });
  assert.ok(s);
  nearP(trackerToPlan(s, 0, 0), [2, 1]);
  nearP(trackerToPlan(s, 1, 0), [2, 3]);
  nearP(trackerToPlan(s, 0.5, 0), [2, 2]);
  nearP(trackerToPlan(s, 0, 1), [0, 1]);
  // mirrored: y runs the other way
  const m = alignOf({ tracker: [[0, 0], [4, 0]], plan: [[0, 0], [4, 0]], mirror: true });
  nearP(trackerToPlan(m, 1, 2), [1, -2]);
  // the pairs map onto each other for any pairs
  const any = alignOf({ tracker: [[1.2, -3], [7, 4.4]], plan: [[10, 2], [3, 8]], mirror: true });
  nearP(trackerToPlan(any, 1.2, -3), [10, 2]);
  nearP(trackerToPlan(any, 7, 4.4), [3, 8]);
  // none, or two tracker points on top of each other: as it is
  assert.equal(alignOf(null), null);
  assert.equal(alignOf({ tracker: [[1, 1], [1, 1]], plan: [[0, 0], [1, 0]] }), null);
  nearP(trackerToPlan(null, 3, 4), [3, 4]);
});

test("x/y trackers: attributes x, y, z, accuracy or confidence; away and unavailable give nothing", () => {
  const s = st({
    "device_tracker.anna_phone": { state: "home", attributes: { x: 2, y: "1.5", z: 3.1, confidence: 100 } },
    "device_tracker.ben_phone": { state: "home", attributes: { x: 1, y: 1, accuracy: 0.8 } },
    "device_tracker.cara_phone": { state: "not_home", attributes: { x: 1, y: 1 } },
    "device_tracker.dan_phone": { state: "home", attributes: { latitude: 51 } },
    "sensor.wifi": { state: "3" },
  });
  const a = readXy(s, "device_tracker.anna_phone", null)!;
  nearP(a.p, [2, 1.5]);
  assert.equal(a.height, 3.1);
  near(a.acc, 0.5);
  near(readXy(s, "device_tracker.ben_phone", null)!.acc, 0.8);
  // the tracker's metres scaled onto the plan: the accuracy too
  near(readXy(s, "device_tracker.ben_phone", alignOf({ tracker: [[0, 0], [1, 0]], plan: [[0, 0], [2, 0]] }))!.acc, 1.6);
  assert.equal(readXy(s, "device_tracker.cara_phone", null), null);
  assert.equal(readXy(s, "device_tracker.dan_phone", null), null);
  assert.equal(readXy(s, "device_tracker.nobody", null), null);
  assert.deepEqual(xyCandidates(s, "person.ben"), ["device_tracker.ben_phone", "device_tracker.anna_phone", "device_tracker.cara_phone"]);
  // the floor by the tracker's height
  const b = building([]);
  assert.equal(floorAt(b, 3.1)!.id, "f1");
  assert.equal(floorAt(b, 0.9)!.id, "g");
  assert.equal(floorAt(b, -2)!.id, "g");
});

test("distances in m, cm, mm; none, 0 or far off give nothing", () => {
  const s = st({
    "sensor.a": { state: "2.5", attributes: { unit_of_measurement: "m" } },
    "sensor.b": { state: "250", attributes: { unit_of_measurement: "cm" } },
    "sensor.c": { state: "2500", attributes: { unit_of_measurement: "mm" } },
    "sensor.d": { state: "unknown" },
    "sensor.e": { state: "0" },
    "sensor.f": { state: "999" },
  });
  for (const id of ["sensor.a", "sensor.b", "sensor.c"]) near(readDistance(s, id)!, 2.5);
  for (const id of ["sensor.d", "sensor.e", "sensor.f", "sensor.g"]) assert.equal(readDistance(s, id), null);
});

// ---------------------------------------------------------------- trilateration

test("trilateration: exact distances give the point; noisy ones a close fit and a wider ring; too few or on a line give none", () => {
  const rx: [number, number][] = [
    [0, 0],
    [8, 0],
    [0, 6],
    [8, 6],
  ];
  const at = (p: [number, number], noise: number[] = []) => rx.map(([x, z], i) => ({ x, z, d: Math.hypot(p[0] - x, p[1] - z) + (noise[i] ?? 0) }));
  for (const p of [
    [2, 3],
    [6.5, 1.2],
    [4, 4.5],
  ] as [number, number][]) {
    const r = trilaterate(at(p))!;
    nearP(r.p, p, 1e-3);
    near(r.acc, 0.5, 1e-9); // never shown sharper than half a metre
  }
  // three receivers are enough
  nearP(trilaterate(at([3, 2]).slice(0, 3))!.p, [3, 2], 1e-3);
  const noisy = trilaterate(at([3, 2], [0.6, -0.5, 0.4, -0.7]))!;
  assert.ok(Math.hypot(noisy.p[0] - 3, noisy.p[1] - 2) < 0.8, `noisy fit ${noisy.p}`);
  assert.ok(noisy.acc >= 0.5);
  assert.equal(trilaterate(at([3, 2]).slice(0, 2)), null);
  assert.equal(
    trilaterate([
      { x: 0, z: 0, d: 2 },
      { x: 2, z: 0, d: 1 },
      { x: 4, z: 0, d: 2 },
    ]),
    null,
    "receivers on one line",
  );
  assert.equal(trilaterate(at([3, 2]).map((r) => ({ ...r, d: 99 }))), null, "too far to use");
});

test("points are kept in the rooms: outside all, pulled just inside the nearest", () => {
  const f = floor("g", 0);
  const inside = clampToRooms(f, [2, 2]);
  assert.equal(inside.room!.id, "g_lounge");
  nearP(inside.p, [2, 2]);
  const out = clampToRooms(f, [2, -1.5]);
  assert.equal(out.room!.id, "g_lounge");
  assert.ok(out.p[1] > 0 && out.p[1] < 0.5, `just inside: ${out.p}`);
  near(out.p[0], 2, 0.3);
  const east = clampToRooms(f, [11, 2]);
  assert.equal(east.room!.id, "g_kitchen");
  assert.ok(east.p[0] < 9 && east.p[0] > 8.5);
});

test("Bermuda's distance sensors are matched to the placed receivers by name", () => {
  const b = building([], [
    { entity_id: "sensor.hall_proxy_signal", x: 1, z: 1, y: null },
    { entity_id: "light.kitchen", x: 7, z: 2, y: null },
  ]);
  const s = st({
    "sensor.anna_phone_distance_to_hall_proxy": { state: "2" },
    "sensor.anna_phone_distance_to_kitchen": { state: "3" },
    "sensor.anna_phone_distance_to_garage": { state: "5" },
    "sensor.ben_phone_distance_to_kitchen": { state: "3" },
    "light.kitchen": { state: "on", attributes: { friendly_name: "Kitchen" } },
  });
  assert.deepEqual(findDistances({ states: s }, b, "anna"), [
    { sensor: "sensor.anna_phone_distance_to_hall_proxy", receiver: "sensor.hall_proxy_signal" },
    { sensor: "sensor.anna_phone_distance_to_kitchen", receiver: "light.kitchen" },
  ]);
});

// ---------------------------------------------------------------- radar targets → people

const T = (key: string, x: number, z: number, roomId: string | null = "g_lounge", floorId = "g"): SeenTarget => ({ key, floorId, roomId, p: [x, z] });
const C = (id: string, o: Partial<Claimant> = {}): Claimant => ({ id, floorId: "g", roomId: "g_lounge", anchor: null, prevKey: null, alone: false, ...o });

test("assignment: the only target in the room is theirs; several people go nearest first; someone without an anchor waits", () => {
  // one person in the lounge, one target there and one in the kitchen
  assert.equal(assignTargets([T("r#0", 1, 1), T("r#1", 7, 2, "g_kitchen")], [C("person.anna")]).get("person.anna")!.key, "r#0");
  // nothing in their room: nothing (the kitchen's target is someone else)
  assert.equal(assignTargets([T("r#1", 7, 2, "g_kitchen")], [C("person.anna")]).size, 0);
  // two people in the lounge, two targets: by their anchors (a BLE fix or the last dot)
  const two = assignTargets([T("r#0", 1, 1), T("r#1", 4, 3)], [C("person.anna", { anchor: { floorId: "g", p: [3.6, 3.2] } }), C("person.ben", { anchor: { floorId: "g", p: [0.5, 1.4] } })]);
  assert.equal(two.get("person.anna")!.key, "r#1");
  assert.equal(two.get("person.ben")!.key, "r#0");
  // two people, one without any anchor: only the one who can be told apart gets a target
  const one = assignTargets([T("r#0", 1, 1), T("r#1", 4, 3)], [C("person.anna", { anchor: { floorId: "g", p: [1, 1.2] } }), C("person.ben")]);
  assert.equal(one.get("person.anna")!.key, "r#0");
  assert.equal(one.has("person.ben"), false);
  // a target is never taken twice
  const keys = [...assignTargets([T("r#0", 1, 1)], [C("person.anna", { anchor: { floorId: "g", p: [1, 1] } }), C("person.ben", { anchor: { floorId: "g", p: [1, 1] } })]).values()].map((t) => t.key);
  assert.deepEqual(keys, ["r#0"]);
});

test("assignment: continuity keeps the slot; the only person home takes a target anywhere when it is clear", () => {
  // anna had slot 1; both targets in her room: she keeps it although slot 0 is nearer her anchor
  const kept = assignTargets([T("r#0", 1, 1), T("r#1", 4, 3)], [C("person.anna", { prevKey: "r#1", anchor: { floorId: "g", p: [1, 1] } })]);
  assert.equal(kept.get("person.anna")!.key, "r#1");
  // her room sensor now says kitchen: the old slot in the lounge is not hers any more
  assert.equal(assignTargets([T("r#1", 4, 3)], [C("person.anna", { prevKey: "r#1", roomId: "g_kitchen" })]).size, 0);
  // alone at home, no room known: the one target is hers; of two, the one nearest her anchor; of two without an anchor, none
  const alone = { roomId: null, floorId: null, alone: true };
  assert.equal(assignTargets([T("r#1", 7, 2, "g_kitchen")], [C("person.anna", alone)]).get("person.anna")!.key, "r#1");
  assert.equal(assignTargets([T("r#0", 1, 1), T("r#1", 7, 2, "g_kitchen")], [C("person.anna", { ...alone, anchor: { floorId: "g", p: [6, 2] } })]).get("person.anna")!.key, "r#1");
  assert.equal(assignTargets([T("r#0", 1, 1), T("r#1", 7, 2, "g_kitchen")], [C("person.anna", alone)]).size, 0);
  // not alone and no room: nothing
  assert.equal(assignTargets([T("r#0", 1, 1)], [C("person.anna", { roomId: null, floorId: null })]).size, 0);
});

// ---------------------------------------------------------------- smoothing

test("a person's dot walks at most 2 m/s, eased, without overshoot; a big jump fades out and in there", () => {
  const t = new Track({ maxSpeed: PERSON_MAX_SPEED, jump: PERSON_JUMP, deadband: 0.05 });
  t.measure([0, 0]);
  for (let i = 0; i < 30; i++) t.step(1 / 60);
  near(t.alpha, 1);
  t.measure([2.8, 0]); // under the jump: walked
  let fastest = 0;
  let prev = t.x;
  let maxX = 0;
  for (let i = 0; i < 240; i++) {
    t.step(1 / 60);
    fastest = Math.max(fastest, (t.x - prev) * 60);
    maxX = Math.max(maxX, t.x);
    prev = t.x;
    assert.equal(t.alpha, 1, "no fade on a walk");
  }
  assert.ok(fastest <= PERSON_MAX_SPEED + 1e-6, `top speed ${fastest}`);
  assert.ok(fastest > 1.2, `walks, not crawls: ${fastest}`);
  near(t.x, 2.8, 1e-3);
  assert.ok(maxX <= 2.8 + 1e-9, "no overshoot");
  // eased start: the first frame is slow
  t.measure([2.8, 2]);
  t.step(1 / 60);
  assert.ok((t.z - 0) * 60 < 1, `eased start ${t.z * 60} m/s`);
  // a jump of 6 m: fades out where it is, comes back there, never seen in between
  for (let i = 0; i < 120; i++) t.step(1 / 60);
  t.measure([2.8, 8.5]);
  let sawBetween = false;
  for (let i = 0; i < 60; i++) {
    t.step(1 / 60);
    if (t.alpha > 0.05 && t.z > 2.5 && t.z < 8) sawBetween = true;
  }
  assert.equal(sawBetween, false);
  near(t.z, 8.5);
  near(t.alpha, 1);
  // a floor change is a jump whatever the distance
  t.measure([2.9, 8.5], true);
  t.step(1 / 60);
  assert.ok(t.alpha < 1);
});

// ---------------------------------------------------------------- the layer (opt-in, sources, 2D)

class Obj {
  children: Obj[] = [];
  parent: Obj | null = null;
  name = "";
  visible = true;
  renderOrder = 0;
  frustumCulled = true;
  position = { x: 0, y: 0, z: 0, set(x: number, y: number, z: number) { this.x = x; this.y = y; this.z = z; } };
  scale = { x: 1, y: 1, z: 1, set(x: number, y: number, z: number) { this.x = x; this.y = y; this.z = z; } };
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
class Mat {
  opacity = 1;
  depthTest = true;
  color = { setRGB() {} };
  dispose() {}
}
class Mesh extends Obj {
  isMesh = true;
  geometry: unknown;
  material: Mat;
  constructor(geometry: unknown, material: Mat) {
    super();
    this.geometry = geometry;
    this.material = material;
  }
}
const LIB = {
  Group: Obj,
  Mesh,
  MeshBasicMaterial: Mat,
  BufferGeometry: class {
    setAttribute() {}
    dispose() {}
  },
  Float32BufferAttribute: class {},
  DoubleSide: 2,
};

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
    restore() {
      Object.defineProperty(globalThis, "performance", { value: perf, configurable: true });
    },
  };
};

const RADAR: Placement = { entity_id: "binary_sensor.lounge_radar_presence", x: 2.5, z: 0, y: null, rotation: 0, radar: { targets: [{ x: "sensor.lounge_radar_target_1_x", y: "sensor.lounge_radar_target_1_y" }] } };
const hass = (s: Record<string, { state: string; attributes?: Record<string, unknown> }>): HomeAssistant =>
  ({
    entities: {},
    states: st({
      "person.anna": { state: "home", attributes: { friendly_name: "Anna Smith" } },
      "person.ben": { state: "home", attributes: { friendly_name: "Ben Jones" } },
      ...s,
    }),
  }) as unknown as HomeAssistant;

test("opt-in: only people ticked are read and shown; opting out drops the dot at once", () => {
  assert.deepEqual(dotLinks(building([{ person: "person.anna", on: false }, { person: "person.ben", on: true }, { person: "sensor.x", on: true }])).map((l) => l.person), ["person.ben"]);
  assert.deepEqual(dotLinks(null), []);
  const clock = raf();
  try {
    const g = new Obj();
    const viewer = { floorMap: new Map([["g", { group: g }], ["f1", { group: new Obj() }]]), floorId: null, invalidate() {} };
    const states = {
      "device_tracker.anna_phone": { state: "home", attributes: { x: 1, y: 1, accuracy: 0.6 } },
      "device_tracker.ben_phone": { state: "home", attributes: { x: 7, y: 2, accuracy: 0.6 } },
    };
    const moved: string[] = [];
    const b = building([
      { person: "person.anna", on: false, xy: "device_tracker.anna_phone" },
      { person: "person.ben", on: true, xy: "device_tracker.ben_phone", radar: false },
    ]);
    const layer = new PersonDotsLayer({ lib: LIB as never, viewer, building: b, hass: hass(states), onMove: (id) => moved.push(id) });
    clock.frames(30);
    assert.deepEqual([...layer.spots().keys()], ["person.ben"]);
    assert.ok(!moved.includes("person.anna"), "anna is never moved");
    const ben = layer.spots().get("person.ben")!;
    assert.equal(ben.floorId, "g");
    assert.equal(ben.roomId, "g_kitchen");
    nearP([ben.x, ben.z], [7, 2], 1e-3);
    // the markers: ben added at his point (he had no room-level place), anna's room-level place untouched
    const anna: PersonMarker = { id: "person.anna", name: "Anna", initials: "AS", picture: null, floorId: "g", roomId: "g_lounge", x: 2, z: 2 };
    const merged = layer.merge([anna]);
    assert.deepEqual(merged[0], anna);
    assert.equal(merged[1].id, "person.ben");
    assert.equal(merged[1].initials, "BJ");
    assert.equal(merged[1].entity, "person.ben");
    // dot, ring and fill on the floor; the ring as wide as the fix is unsure
    const root = g.children[0];
    assert.equal(root.name, "fp3d-person-dot");
    assert.equal(root.visible, true);
    near(root.children[1].scale.x, 0.6, 1e-3);
    // ben opted out: gone at once, nothing drawn
    layer.update(building([{ person: "person.ben", on: false, xy: "device_tracker.ben_phone" }]));
    assert.equal(layer.spots().size, 0);
    assert.equal(g.children.length, 0);
    layer.dispose();
  } finally {
    clock.restore();
  }
});

test("sources: a radar target in their room beats the BLE fix; trilateration without x/y; away: the dot fades", () => {
  const clock = raf();
  try {
    const viewer = { floorMap: new Map([["g", { group: new Obj() }], ["f1", { group: new Obj() }]]), floorId: null, invalidate() {} };
    const rx = [
      { entity_id: "sensor.rx_a", x: 0, z: 0, y: null },
      { entity_id: "sensor.rx_b", x: 9, z: 0, y: null },
      { entity_id: "sensor.rx_c", x: 0, z: 4, y: null },
    ] as Placement[];
    const d = (p: [number, number], r: Placement) => String(Math.hypot(p[0] - r.x, p[1] - r.z));
    const ranges = (p: [number, number]) => ({
      "sensor.anna_phone_distance_to_rx_a": { state: d(p, rx[0]) },
      "sensor.anna_phone_distance_to_rx_b": { state: d(p, rx[1]) },
      "sensor.anna_phone_distance_to_rx_c": { state: d(p, rx[2]) },
    });
    const b = building(
      [
        {
          person: "person.anna",
          on: true,
          distances: rx.map((r) => ({ sensor: `sensor.anna_phone_distance_to_${r.entity_id.slice(7)}`, receiver: r.entity_id })),
        },
      ],
      [...rx, RADAR],
    );
    const target = (x: number, y: number) => ({
      "sensor.lounge_radar_target_1_x": { state: String(x), attributes: { unit_of_measurement: "mm" } },
      "sensor.lounge_radar_target_1_y": { state: String(y), attributes: { unit_of_measurement: "mm" } },
    });
    // anna's phone says the kitchen (6, 2); no radar target
    const layer = new PersonDotsLayer({ lib: LIB as never, viewer, building: b, hass: hass({ ...ranges([6, 2]), ...target(0, 0) }) });
    clock.frames(60);
    nearP([layer.spots().get("person.anna")!.x, layer.spots().get("person.anna")!.z], [6, 2], 0.02);
    // the room sensors put her in the lounge and the radar sees one target there (plan 2, 1.5): it is her, eased there
    layer.setRooms([{ id: "person.anna", floorId: "g", roomId: "g_lounge" }]);
    layer.setHass(hass({ ...ranges([2.5, 1.8]), ...target(500, 1500) }));
    clock.frames(1);
    const mid = layer.spots().get("person.anna")!;
    // 4 m away: a jump, so it fades out where it was rather than sliding through the wall
    assert.ok(mid.x > 5.5 && mid.alpha < 1, `fades, not a teleport: ${mid.x} ${mid.alpha}`);
    clock.frames(180);
    const there = layer.spots().get("person.anna")!;
    nearP([there.x, there.z], [2, 1.5], 0.02);
    assert.equal(there.roomId, "g_lounge");
    // she goes out: the dot fades away
    layer.setHass(hass({ "person.anna": { state: "not_home" }, ...ranges([2.5, 1.8]), ...target(500, 1500) }));
    clock.frames(60);
    assert.equal(layer.spots().size, 0);
    layer.dispose();
  } finally {
    clock.restore();
  }
});

test("on the 2D plan: a dot with the initials and a ring, on its floor, in plan metres", () => {
  const clock = raf();
  const made: { tag: string; attrs: Record<string, string>; children: unknown[]; style: Record<string, string>; textContent: string; remove(): void }[] = [];
  const mk = (tag: string) => {
    const e = {
      tag,
      attrs: {} as Record<string, string>,
      children: [] as unknown[],
      style: {} as Record<string, string>,
      textContent: "",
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
    const host = mk("g");
    const b = building([{ person: "person.anna", on: true, xy: "device_tracker.anna_phone" }], [], { tracker: [[0, 0], [1, 0]], plan: [[1, 1], [2, 1]] });
    const layer = new PersonDotsLayer({ lib: null, viewer: { overlay: () => ({ g: host, floorId: "g" }) }, building: b, hass: hass({ "device_tracker.anna_phone": { state: "home", attributes: { x: 2, y: 1, confidence: 60 } } }) });
    clock.frames(40);
    const g = host.children[0] as (typeof made)[number];
    assert.equal(g.attrs["data-floor"], "g");
    assert.equal(g.attrs.transform, "translate(3.000 2.000)");
    assert.equal(g.attrs.opacity, "1.00");
    assert.equal(made.find((e) => e.tag === "text")!.textContent, "AS");
    near(Number(made.find((e) => e.tag === "circle")!.attrs.r), 1.5, 0.01);
    layer.dispose();
    assert.equal(g.attrs.removed, "1");
  } finally {
    (globalThis as Record<string, unknown>).document = doc;
    clock.restore();
  }
});

test("Settings: points typed as two numbers", () => {
  assert.deepEqual(parsePair("1.5 2"), [1.5, 2]);
  assert.deepEqual(parsePair(" -3, 4.0004 "), [-3, 4]);
  assert.equal(parsePair("1"), null);
  assert.equal(parsePair("1 x"), null);
});

test("the layer is a lazy chunk: loaded only when someone is opted in, three.js lent; set up by an admin only", () => {
  const view = readFileSync(new URL("./components/view3d.ts", import.meta.url), "utf8");
  assert.match(view, /guardImport\(import\("\.\.\/person-dots-layer\.ts"\)\)/);
  assert.ok(!/^import [^t][^\n]*person-dots/m.test(view), "no static import of the layer or its maths");
  assert.match(view, /person_dots\?\.people\?\.some\(\(p\) => p\.on === true\)/);
  const chunk = readFileSync(new URL("./person-dots-layer.ts", import.meta.url), "utf8");
  assert.ok(!/from "three"/.test(chunk.replace(/^import type [^\n]*$/gm, "")));
  const reg = readFileSync(new URL("./settings/registry.ts", import.meta.url), "utf8");
  assert.match(reg, /embedded\("person_dots"[^\n]*"ha_admin"/);
  const form = readFileSync(new URL("./components/editor/person-dots-form.ts", import.meta.url), "utf8");
  assert.match(form, /is_admin === true/);
});
