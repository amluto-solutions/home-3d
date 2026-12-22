// Finding the rooms in a picture (#716): small plans drawn here pixel by pixel. How often it is right on drawn plans of
// many kinds is measured by scripts/measure-rooms.mjs.

import assert from "node:assert/strict";
import { test } from "node:test";
import { findRooms, type FindJob, type FindResult } from "./find.ts";
import { outline, parts, strips } from "./masks.ts";
import { evened, greyOf, leanOf, type Picture } from "./sheet.ts";
import { areaOf, cornersOf, joinSides, sidesOf } from "./sides.ts";
import { closeGaps } from "../geometry/gaps.ts";
import type { Vec2 } from "../model.ts";

const PPM = 40;
type Rect = [x: number, y: number, w: number, h: number];

/** A white sheet of `w` × `h` metres with dark blocks on it (metres), turned by `deg` about its middle. */
function sheet(w: number, h: number, dark: Rect[], { paper = 250, ink = 30, deg = 0, light = [] as Rect[] } = {}): Picture {
  const [pw, ph] = [Math.round(w * PPM), Math.round(h * PPM)];
  const data = new Uint8ClampedArray(pw * ph * 4).fill(255);
  const [c, s] = [Math.cos((deg * Math.PI) / 180), Math.sin((deg * Math.PI) / 180)];
  const inside = (x: number, y: number, [a, b, rw, rh]: Rect) => x >= a && y >= b && x < a + rw && y < b + rh;
  for (let y = 0; y < ph; y++)
    for (let x = 0; x < pw; x++) {
      const [dx, dy] = [(x + 0.5) / PPM - w / 2, (y + 0.5) / PPM - h / 2];
      const [u, v] = [dx * c + dy * s + w / 2, -dx * s + dy * c + h / 2];
      const on = dark.some((r) => inside(u, v, r)) && !light.some((r) => inside(u, v, r));
      data.fill(on ? ink : paper, (y * pw + x) * 4, (y * pw + x) * 4 + 3);
    }
  return { data, width: pw, height: ph, scale: 1 / PPM };
}

/** A house of 8 × 5 m inside: a wall at x = 5 with a door, outer walls 0.3 m, inner 0.1 m, on a sheet of 10 × 7 m. */
const HOUSE: Rect[] = [[0.7, 0.7, 8.6, 0.3], [0.7, 6, 8.6, 0.3], [0.7, 0.7, 0.3, 5.6], [9, 0.7, 0.3, 5.6], [5.95, 1, 0.1, 5]];
const DOOR: Rect = [5.95, 3, 0.1, 0.9];

function find(picture: Picture, more: Partial<FindJob> = {}): FindResult {
  const run = findRooms({ picture, rotation: 0, drawn: [], square: true, ...more });
  let step = run.next();
  let last = 0;
  while (!step.done) {
    assert.ok(step.value > last && step.value < 1, "it tells how far it is");
    last = step.value;
    step = run.next();
  }
  return step.value;
}
const box = (r: Vec2[]) => [Math.min(...r.map((p) => p[0])), Math.min(...r.map((p) => p[1])), Math.max(...r.map((p) => p[0])), Math.max(...r.map((p) => p[1]))];
const near = (a: number[], b: number[], tol = 0.03) => assert.ok(a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) <= tol), `${a.map((v) => v.toFixed(3))} is not ${b}`);

test("two rooms with a door between them share the middle of their wall; outside they end at the wall's inner face", () => {
  const r = find(sheet(10, 7, HOUSE, { light: [DOOR] }));
  assert.equal(r.rooms.length, 2);
  assert.ok(r.rooms.every((x) => x.length === 4));
  const [a, b] = r.rooms.map(box);
  near(a, [-4, -2.5, 1, 2.5]);
  near(b, [1, -2.5, 4, 2.5]);
  assert.equal(a[2], b[0], "one line, no sliver and no overlap");
  assert.equal(closeGaps(r.rooms.map((points, i) => ({ id: `${i}`, name: "", area_id: null, points, floor_material: "wood" as const }))).gaps.length, 0);
  assert.ok(Math.abs(r.inner! - 0.1) < 0.03 && Math.abs(r.outer! - 0.3) < 0.04, `${r.inner} ${r.outer}`);
  assert.equal(r.lean, 0);
});

test("a scan that leans gives straight rooms and says by how much; the plan's quarter turns are kept", () => {
  const tilted = find(sheet(10, 7, HOUSE, { light: [DOOR], deg: 3 }));
  assert.ok(Math.abs(tilted.lean - 3) < 0.15, `${tilted.lean}`);
  assert.equal(tilted.rooms.length, 2);
  near(box(tilted.rooms[0]), [-4, -2.5, 1, 2.5], 0.05);
  for (const room of tilted.rooms) room.forEach((p, i) => assert.ok(p[0] === room[(i + 1) % 4][0] || p[1] === room[(i + 1) % 4][1], "square corners"));
  const quarter = find(sheet(10, 7, HOUSE, { light: [DOOR] }), { rotation: 90 });
  assert.equal(quarter.lean, 0);
  near(box(quarter.rooms[0]), [-2.5, -4, 2.5, 1]);
});

test("in a house that stands at an angle the rooms do too", () => {
  const r = find(sheet(10, 7, HOUSE, { light: [DOOR] }), { rotation: 20, square: false });
  assert.equal(r.lean, 0);
  assert.equal(r.rooms.length, 2);
  const [a, b] = r.rooms[0];
  const deg = (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI;
  assert.ok(Math.abs((((deg % 90) + 90) % 90) - 20) < 0.2, `${deg}`);
});

test("a room drawn already is left alone, and its neighbour comes to its wall", () => {
  const drawn: Vec2[] = [[1.04, -2.5], [4, -2.5], [4, 2.5], [1.04, 2.5]];
  const r = find(sheet(10, 7, HOUSE, { light: [DOOR] }), { drawn: [drawn] });
  assert.equal(r.taken, 1);
  assert.equal(r.rooms.length, 1);
  assert.equal(box(r.rooms[0])[2], 1.04);
});

test("text, thin lines and furniture are no walls", () => {
  const clutter: Rect[] = [[2, 2, 0.1, 0.12], [2.2, 2, 0.1, 0.12], [2, 3, 1.5, 0.025], [2, 4, 1.5, 0.025], [2, 3, 0.025, 1], [3.5, 3, 0.025, 1.025], [7, 4, 0.6, 0.6], [1, 0.3, 8, 0.025]];
  const r = find(sheet(10, 7, [...HOUSE, ...clutter], { light: [DOOR] }));
  assert.deepEqual(r.rooms.map((x) => x.length), [4, 4]);
});

test("walls drawn as two lines are read as walls", () => {
  const lines: Rect[] = HOUSE.map(([x, y, w, h]) => [x, y, w, h]);
  const inside: Rect[] = [[0.73, 0.73, 8.54, 0.24], [0.73, 6.03, 8.54, 0.24], [0.73, 0.73, 0.24, 5.54], [9.03, 0.73, 0.24, 5.54]];
  const r = find(sheet(10, 7, lines, { light: inside }));
  assert.equal(r.rooms.length, 2);
  near(box(r.rooms[0]), [-4, -2.5, 1, 2.5], 0.04);
});

test("a picture that cannot be read says why", () => {
  assert.equal(find(sheet(10, 7, HOUSE, { paper: 40, ink: 5 })).problem, "dark");
  assert.equal(find(sheet(10, 7, [])).problem, "faint");
  // three walls enclose nothing
  assert.equal(find(sheet(10, 7, HOUSE.slice(0, 3))).problem, "open");
});

test("masks: areas are told apart and walked round, gaps are found between two ends", () => {
  const size = { w: 7, h: 4 };
  const m = Uint8Array.from("0000000" + "0110110" + "0110110" + "0000000", Number);
  const { labels, list } = parts(m, size);
  assert.deepEqual(list.map((p) => p.area), [4, 4]);
  assert.deepEqual([...outline(labels, size, 1, list[0])].sort(), [[1, 1], [1, 3], [3, 1], [3, 3]]);
  const [gap] = strips(m, size, 1, 3, true, 0);
  assert.deepEqual([gap.from, gap.to, ...gap.runs[0]], [1, 2, 3, 3]);
});

test("sheet: a shadow over the paper is evened out, a straight picture has no lean", () => {
  const p = sheet(10, 7, HOUSE);
  for (let i = 0; i < p.data.length; i += 4) for (let k = 0; k < 3; k++) p.data[i + k] *= 1 - (0.5 * ((i / 4) % p.width)) / p.width;
  const g = evened(greyOf(p));
  assert.ok(g.px[2 * PPM * g.w + 9.5 * PPM] > 200, "paper in the shadow is light");
  assert.ok(g.px[2 * PPM * g.w + 9.1 * PPM] < 100, "a wall in the shadow is dark");
  assert.equal(leanOf(g), 0);
});

test("sides: a jagged outline becomes a rectangle, facing sides meet in the middle", () => {
  const rough: Vec2[] = [[0, 0], [2, 0.02], [4, 0], [4, 3], [2, 2.98], [0, 3]];
  const a = sidesOf(rough);
  const b = sidesOf([[4.1, 0], [8, 0], [8, 3], [4.1, 3]]);
  assert.equal(cornersOf(a)!.length, 4);
  joinSides([a, b], 0.5);
  const [ra, rb] = [cornersOf(a)!, cornersOf(b)!];
  near([box(ra)[2]], [4.05], 0.001);
  assert.equal(box(ra)[2], box(rb)[0]);
  assert.ok(Math.abs(areaOf(ra) - 4.05 * 3) < 0.1);
});

test("sides: a window's niche does not draw the room into the wall", () => {
  const niche = sidesOf([[0, 0], [4, 0], [4, 3], [0, 3], [0, 2.2], [-0.13, 2.2], [-0.13, 0.9], [0, 0.9]]);
  assert.equal(box(cornersOf(niche)!)[0], 0);
});
