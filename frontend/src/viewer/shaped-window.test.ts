// Windows with a sloped top, a peak or a triangular shape in 3D (#663), and that no other window changes by them.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";
import type { BufferGeometry } from "three";
import { headAt } from "../geometry/window-shape.ts";
import { newFloor, type Floor, type Opening, type Room } from "../model.ts";
import { buildFloorGeometry, type OpeningInfo } from "./build.ts";
import { buildLightSurface, shadowed } from "./lighting.ts";
import { buildOpeningParts, CLOSED, type OpeningState } from "./openings.ts";
import { meanHeight, sashHinge } from "./shaped-window.ts";

const room = { id: "a", name: "a", area_id: null, points: [[0, 0], [5, 0], [5, 4], [0, 4]], floor_material: "wood" } as Room;
const opening = (id: string, edge: number, offset: number, more: Partial<Opening> = {}): Opening => ({ id, room_id: "a", edge, offset, width: 1.4, type: "window", sill: 0.8, height: 1.4, hinge: "left", leaves: 1, swing: "in", cover: null, contact: null, contact2: null, tilt: null, ...more });
const floorOf = (openings: Opening[]): Floor => ({ ...newFloor("f", "F", 0), rooms: [room], openings });
const build = (openings: Opening[], roof?: (x: number, z: number) => number) => buildFloorGeometry(floorOf(openings), 0.24, 0.12, [], [], roof);
const states = (infos: readonly OpeningInfo[], s: Partial<OpeningState>) => new Map(infos.map((o) => [o.opening.id, { ...CLOSED, ...s }]));
const near = (a: number, b: number, eps = 1e-4) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

type P = [number, number, number];
function triangles(g: BufferGeometry): P[][] {
  const p = g.getAttribute("position");
  const out: P[][] = [];
  for (let i = 0; i < p.count; i += 3) out.push([0, 1, 2].map((k): P => [p.getX(i + k), p.getY(i + k), p.getZ(i + k)]));
  return out;
}

/** Whether a wall face in the plane z = `at` covers the point (x, y). */
function covered(tris: P[][], at: number, x: number, y: number): boolean {
  return tris.some((t) => {
    if (t.some((p) => Math.abs(p[2] - at) > 1e-5)) return false;
    const s = t.map((a, i) => {
      const b = t[(i + 1) % 3];
      return (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]);
    });
    return s.every((v) => v > 1e-9) || s.every((v) => v < -1e-9);
  });
}

const SHAPES: Partial<Opening>[] = [
  { shape: "slope_left", shape_low: 0.5 },
  { shape: "slope_right", shape_low: 0 },
  { shape: "peak", shape_low: 0.4 },
  { shape: "peak", shape_low: 0 },
  { shape: "peak" },
  { shape: "arch" },
  { shape: "round" },
  { shape: "round", width: 1, height: 0.6, sill: 1 },
];

for (const gable of [false, true])
  test(`the wall goes round a shaped window without a gap and without covering its glass${gable ? ", in a wall under a roof" : ""} (#663)`, () => {
    const roof = gable ? (x: number) => 1.3 + 0.8 * Math.min(x, 5 - x) : undefined;
    for (const shape of SHAPES)
      for (const edge of [0, 2]) {
        const geo = build([opening("w", edge, 2.5, shape)], roof);
        const info = geo.openings[0];
                const tris = triangles(geo.walls);
        // the room's face of the wall: z = 0 (edge 0) or 4 (edge 2), as the window's frame tells
        const face = info.start[1] + info.toRoom[1] * info.faceRoom;
        const W = info.width;
        const under = (x: number) => (info.foot ? headAt(info.foot, x) : info.sill);
        for (let i = 0; i < 23; i++)
          for (let j = 0; j < 29; j++) {
            const x = -0.15 + ((W + 0.3) * (i + 0.37)) / 23;
            const y = 0.3 + (1.95 * (j + 0.41)) / 29;
            const world = info.start[0] + info.axis[0] * x;
            if (roof && y > roof(world) - 0.12) continue;
            const inside: boolean = x > 0 && x < W && y > under(x) && y < headAt(info.head!, x);
            const edgeOff = Math.min(Math.abs(x), Math.abs(x - W), Math.abs(y - under(Math.min(W, Math.max(0, x)))), Math.abs(y - headAt(info.head!, Math.min(W, Math.max(0, x)))));
            if (edgeOff < 0.01) continue;
            assert.equal(covered(tris, face, world, y), !inside, `${shape.shape} ${shape.shape_low} edge ${edge} at ${x.toFixed(2)}, ${y.toFixed(2)}`);
          }
      }
  });

test("under a sloping roof the head stays below the wall's top, and one that asks for more runs along the slope (#663)", () => {
  const roof = (x: number) => 0.9 + 0.6 * Math.min(x, 5 - x);
  const { openings } = build([opening("w", 0, 1.4, { shape: "slope_left", shape_low: 4, height: 5 })], roof);
  const [info] = openings;
  for (const [x, y] of info.head!) assert.ok(y <= roof(info.start[0] + info.axis[0] * x) + 1e-6);
  const rise = Math.abs(info.head![info.head!.length - 1][1] - info.head![0][1]) / info.width;
  near(rise, 0.6, 0.03);
});

test("a gable wall has no notch where its top passes the height walls are cut at", () => {
  const roof = (x: number) => 0.5 + 0.7 * Math.min(x, 5 - x);
  const tris = triangles(build([], roof).walls);
  const faces = [0.12, -0.12, 0.06, -0.06, 0].filter((at) => covered(tris, at, 2.503, 0.403));
  assert.ok(faces.length > 0);
  for (const at of faces) for (let x = 0.203; x < 4.8; x += 0.05) assert.ok(covered(tris, at, x, roof(x) - 0.013), `a gap at ${x.toFixed(2)} m in the plane ${at}`);
});

test("every part of a shut window stays within its outline (#663)", () => {
  for (const shape of SHAPES)
    for (const more of [{}, { style: "glass_wall" }, { style: "bars" }] as Partial<Opening>[]) {
      const { openings } = build([opening("w", 0, 2.5, { ...shape, ...more, sill_board: "none" })]);
      const [info] = openings;
      const parts = buildOpeningParts(openings, states(openings, {}), 1.1);
      for (const g of [parts.frames, parts.glass]) {
        const p = g.getAttribute("position");
        assert.ok(p.count > 0);
        for (let i = 0; i < p.count; i++) {
          const x = (p.getX(i) - info.start[0]) * info.axis[0] + (p.getZ(i) - info.start[1]) * info.axis[1];
          assert.ok(x > -1e-4 && x < info.width + 1e-4);
          assert.ok(p.getY(i) < headAt(info.head!, x) + 1e-4, `${shape.shape} ${JSON.stringify(more)}: ${p.getY(i)} at ${x}`);
          assert.ok(p.getY(i) > info.sill - 1e-4);
        }
      }
    }
});

/** The farthest any point of the frames reaches into the room. */
function reach(info: OpeningInfo, s: Partial<OpeningState>): number {
  const p = buildOpeningParts([info], states([info], s), 1.1).frames.getAttribute("position");
  let far = 0;
  for (let i = 0; i < p.count; i++) far = Math.max(far, (p.getX(i) - info.start[0]) * info.toRoom[0] + (p.getZ(i) - info.start[1]) * info.toRoom[1]);
  return far;
}

test("the sash turns and tilts step by step, about a side that can carry hinges (#663)", () => {
  for (const shape of SHAPES) {
    const [info] = build([opening("w", 0, 2.5, { ...shape, sill_board: "none" })]).openings;
    for (const key of ["open", "tilt"] as const) {
      let last = reach(info, {});
      for (let k = 1; k <= 10; k++) {
        const now = reach(info, { [key]: k / 10 });
        assert.ok(now >= last - 1e-3 && now - last < 0.35, `${shape.shape} ${key} ${k}: ${last} -> ${now}`);
        last = now;
      }
      assert.ok(last > reach(info, {}) + 0.06);
    }
  }
  assert.equal(sashHinge([[0, 2], [1, 1]], 1, true), "start");
  assert.equal(sashHinge([[0, 2], [1, 1]], 1, false), "start", "no hinges on a corner");
  assert.equal(sashHinge([[0, 1], [0.5, 2], [1, 1]], 1, true), "sill");
});

test("a round window that a low sloping wall cuts below its middle keeps its glass, and its blind stays at the wall's slope (#663)", () => {
  for (const [name, roof] of Object.entries({
    half: (x: number) => 1.9 - 0.2 * x,
    low: (x: number) => 1.6 - 0.15 * x,
    steep: (x: number) => 2.6 - 0.6 * x,
    gable: (x: number) => 0.55 + 0.35 * Math.min(x, 5 - x),
  }))
    for (const side of ["inside", "outside"]) {
      const o = opening("w", 0, 2.5, { shape: "round", width: 1, height: 1, sill: 0.8, blind_side: side } as Partial<Opening>);
      const [info] = build([o], roof).openings;
      assert.ok(info.head && info.foot, name);
      const shut = buildOpeningParts([info], states([info], {}), 1.1);
      assert.ok(shut.glass.getAttribute("position").count > 0, `${name}: no glass`);
      const wallTop = (x: number) => roof(x) + 0.02;
      for (const s of [{}, { cover: 0.4 }] as const) {
        const parts = buildOpeningParts([info], states([info], s), 1.1);
        for (const g of [parts.frames, parts.glass, parts.blinds]) {
          const p = g.getAttribute("position");
          // the blind's box stays under the wall's top too
          for (let i = 0; i < p.count; i++) assert.ok(p.getY(i) < wallTop(p.getX(i)) + 0.01 + ("cover" in s ? 0.03 : 0), `${name} ${side}: ${p.getX(i)}, ${p.getY(i)}`);
        }
      }
    }
});

test("a blind stays within the window's slants and hangs straight over a curve, inside, outside, plain and with slats (#663)", () => {
  for (const shape of SHAPES)
    for (const side of ["inside", "outside"])
      for (const slats of [null, 0.6])
        for (const cover of [0.5, 1]) {
          const [info] = build([opening("w", 0, 2.5, { ...shape, blind_side: side } as Partial<Opening>)]).openings;
          const parts = buildOpeningParts([info], states([info], { cover, slats }), 1.1);
          const p = parts.blinds.getAttribute("position");
          assert.ok(p.count > 0);
          let low = 9;
          for (let i = 0; i < p.count; i++) {
            const x = (p.getX(i) - info.start[0]) * info.axis[0];
            assert.ok(x > -0.021 && x < info.width + 0.021);
            // no blind bends: before an arch or a circle a straight one hangs
            assert.ok(p.getY(i) < (info.head!.length > 3 ? info.top : headAt(info.head!, Math.min(info.width, Math.max(0, x)))) + 0.05);
            low = Math.min(low, p.getY(i));
          }
          near(low, info.top - cover * (info.top - info.sill), 0.06);
          // its box ends just above the window, whatever the curve does at the side
          const f = parts.frames.getAttribute("position");
          for (let i = 0; i < f.count; i++) assert.ok(f.getY(i) < info.top + 0.2 && f.getY(i) > info.sill - 0.15, `${shape.shape} ${side}: ${f.getY(i)}`);
        }
});

test("a tap on any part of a shaped window finds it (#663)", () => {
  const { openings } = build([opening("one", 0, 1, SHAPES[0]), opening("two", 0, 3.5, SHAPES[2])]);
  const parts = buildOpeningParts(openings, states(openings, { cover: 0.5 }), 1.1);
  for (const [key, ranges] of [["frames", parts.frameTris], ["glass", parts.glassTris], ["blinds", parts.blindTris]] as const) {
    const count = parts[key].getAttribute("position").count / 3;
    assert.deepEqual(ranges.map((r) => r.id), ["one", "two"]);
    assert.equal(ranges[0].start, 0);
    assert.equal(ranges[0].end, ranges[1].start);
    assert.equal(ranges[1].end, count);
  }
});

test("lamp light lies on the wall beside the head and passes only under it (#663)", () => {
  const flat = build([opening("w", 0, 2.5)]);
  const peak = build([opening("w", 0, 2.5, { shape: "peak", shape_low: 0 })]);
  const lit = (geo: typeof flat) => {
    const s = buildLightSurface(floorOf([]), geo.walls2d, geo.wallBuckets, geo.openings, 0.25);
    let sum = 0;
    for (let v = 0; v < s.room.length; v += 3) {
      if (s.normal[v * 3 + 1] === 1) continue;
      const [a, b, c] = [0, 1, 2].map((k) => [0, 1, 2].map((i) => s.pos[(v + k) * 3 + i]));
      const u = a.map((_, i) => b[i] - a[i]);
      const w = a.map((_, i) => c[i] - a[i]);
      sum += Math.hypot(u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]) / 2;
    }
    return { sum, blockers: s.blockers };
  };
  const [a, b] = [lit(flat), lit(peak)];
  // a triangle leaves half of the rectangle as wall, on the room's side and outside
  near(b.sum - a.sum, 1.4 * 1.4, 0.15);
  const through = (blockers: typeof a.blockers, x: number, y: number) => !shadowed({ x, y, z: 1 }, blockers, x, y, -1);
  assert.equal(through(a.blockers, 1.95, 2), true);
  assert.equal(through(b.blockers, 1.95, 2), false);
  assert.equal(through(b.blockers, 2.5, 2), true);
  near(meanHeight(peak.openings[0]), 0.7, 1e-6);
  near(meanHeight(flat.openings[0]), 1.4, 1e-9);
  // a circle: a little over a fifth of its square is wall, above and below
  const round = build([opening("w", 0, 2.5, { shape: "round" })]);
  const c = lit(round);
  near(c.sum - a.sum, 2 * 1.4 * 1.4 * (1 - Math.PI / 4), 0.15);
  for (const y of [0.9, 2.1]) assert.equal(through(c.blockers, 1.95, y), false);
  assert.equal(through(c.blockers, 2.5, 0.9), true);
  near(meanHeight(round.openings[0]), (1.4 * Math.PI) / 4, 0.02);
});

test("a round window: wherever the walls are cut, every part stays in its circle, and no board lies under it", () => {
  for (const cut of [0.9, 1.2, 1.5, 2]) {
    const geo = buildFloorGeometry({ ...floorOf([opening("w", 0, 2.5, { shape: "round" })]), cut_height: cut }, 0.24, 0.12, [], []);
    const info = geo.openings[0];
    const mid = [info.start[0] + info.axis[0] * 0.7, 1.5];
    const parts = buildOpeningParts(geo.openings, states(geo.openings, {}), cut);
    for (const g of [parts.frames, parts.glass])
      for (const t of triangles(g)) for (const p of t) assert.ok(Math.hypot(p[0] - mid[0], p[1] - mid[1]) < 0.705, `cut ${cut}: ${p}`);
    // the line on the cut wall stops at the glass
    const open = triangles(geo.walls).filter((t) => t.every((p) => Math.abs(p[1] - cut) < 1e-5 && Math.abs(p[2] - info.start[1]) < 0.13));
    const half = Math.sqrt(0.49 - (cut - 1.5) ** 2);
    for (const t of open) for (const p of t) assert.ok(Math.abs(p[0] - mid[0]) > half - 0.02, `cut ${cut}: wall in the glass at ${p}`);
  }
});

/** Everything the viewer draws of a floor with these openings, as one hash over the raw bytes. */
function bytes(openings: Opening[]): string {
  const h = createHash("sha256");
  const add = (a: ArrayLike<number>) => h.update(Buffer.from(new Float32Array(a).buffer));
  const geo = (g: BufferGeometry) => {
    for (const k of Object.keys(g.attributes).sort()) add(g.attributes[k].array as Float32Array);
  };
  for (const roof of [undefined, (x: number) => 1.6 + 0.4 * Math.min(x, 5 - x)]) {
    const g = build(openings, roof);
    for (const part of [g.floor, g.walls, g.lines, g.shadow]) geo(part);
    for (const s of [{}, { open: 0.7, cover: 0.5 }, { tilt: 1, cover: 0.6, slats: 0.5 }]) {
      const p = buildOpeningParts(g.openings, states(g.openings, s), 1.1);
      for (const part of [p.frames, p.glass, p.blinds]) geo(part);
    }
    const light = buildLightSurface(floorOf(openings), g.walls2d, g.wallBuckets, g.openings, 0.25);
    add(light.pos);
    add(light.fold);
    h.update(JSON.stringify(light.blockers));
  }
  return h.digest("hex");
}

const PLAIN = [
  opening("w0", 0, 1.2),
  opening("w1", 0, 3.6, { style: "bars", leaves: 2 }),
  opening("w2", 1, 2, { style: "glass_wall", sill: 0, height: 2.2, width: 2.4 }),
  opening("w3", 2, 1.4, { blind_side: "inside" } as Partial<Opening>),
  opening("d0", 3, 2, { type: "door", sill: 0, height: 2.05, width: 0.9 }),
];

// The hash of PLAIN without shapes. Up to #663 it was the one of 1.16.0; then gables lost their notches and kept their point
// (walls under a roof only; without a roof the bytes are still those of 1.16.0); with #869 the light on the floor went from 12 to 18 mm up, over the rugs, the shade along a wall fades out beside a doorway, and the small light over an outside door went from orange to grey. It changes only when the geometry of ordinary walls, doors and
// windows is changed on purpose: then take the new value from the failure.
const BEFORE = "05f7c8e6d8b7e618a202179a06f07c2d4c2c17fb85a2dcad91c42b7e4453be7c";

test("a plan without shaped windows is built byte for byte as before (#663)", () => {
  assert.equal(bytes(PLAIN), BEFORE);
  assert.ok(build(PLAIN).openings.every((o) => !("head" in o)));
  // nor do the keys themselves change anything: no shape, a word from a later release, or a shape no door has
  assert.equal(bytes(PLAIN.map((o) => ({ ...o, shape: null, shape_low: null }))), BEFORE);
  assert.equal(bytes(PLAIN.map((o) => ({ ...o, shape: "star", shape_low: 0.3 }) as unknown as Opening)), BEFORE);
  assert.equal(bytes(PLAIN.map((o) => (o.type === "door" ? { ...o, shape: "peak" as const } : o))), BEFORE);
  assert.notEqual(bytes(PLAIN.map((o) => (o.id === "w0" ? { ...o, shape: "peak" as const } : o))), BEFORE);
});

test("the light goes round a round window's reveal without a jump", () => {
  for (const at of [0.8, 1]) {
    const geo = build([opening("w", 0, 2.5, { shape: "round", sill: at })]);
    const info = geo.openings[0];
    const p = geo.walls.getAttribute("position");
    const c = geo.walls.getAttribute("color");
    const mid = (info.sill + info.top) / 2;
    const ring: { a: number; light: number }[] = [];
    for (let i = 0; i < p.count; i += 3) {
      const t = [0, 1, 2].map((k) => ({ x: p.getX(i + k) - info.start[0] - info.axis[0] * (info.width / 2), y: p.getY(i + k) - mid, z: p.getZ(i + k) }));
      // the faces across the wall, on the circle
      const zs = t.map((q) => q.z);
      // (not the 2 mm step where two pieces of the wall meet)
      if (t.every((q) => Math.abs(q.x - t[0].x) < 1e-4 && Math.abs(q.y - t[0].y) < 0.005) || Math.max(...zs) - Math.min(...zs) < 0.05 || t.some((q) => Math.abs(Math.hypot(q.x, q.y) - info.width / 2) > 0.01)) continue;
      t.forEach((q, k) => ring.push({ a: Math.atan2(q.y, q.x), light: c.getX(i + k) + c.getY(i + k) + c.getZ(i + k) }));
    }
    ring.sort((a, b) => a.a - b.a);
    assert.ok(ring.length > 80, `${ring.length}`);
    const all = ring.map((r) => r.light);
    const range = Math.max(...all) - Math.min(...all);
    assert.ok(range > 0);
    for (let i = 1; i < ring.length; i++) assert.ok(Math.abs(ring[i].light - ring[i - 1].light) < range / 4, `a jump at ${ring[i].a.toFixed(2)}`);
  }
});
