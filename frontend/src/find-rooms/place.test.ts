// Where found rooms lie in the plan, and the worker's page side (#716).

import assert from "node:assert/strict";
import { test } from "node:test";
import { findInWorker } from "./client.ts";
import type { FindJob } from "./find.ts";
import { alongAxes, fromMiddle, middleOfPicture, noScaleYet, oddScale, placed, turnedBy } from "./place.ts";
import type { Vec2 } from "../model.ts";

const bg = { image_id: "i", x: 2, z: 1, width: 10, opacity: 0.5 };
const square: Vec2[] = [[0, 0], [4, 0], [4, 3], [0, 3]];

test("points go from the picture's middle into the plan and back", () => {
  const c = middleOfPicture(bg, 0.5);
  assert.deepEqual(c, [7, 3.5]);
  assert.deepEqual(placed([[1, 2]], c), [[8, 5.5]]);
  assert.deepEqual(placed([[1, 0]], c, 90), [[7, 4.5]]);
  assert.deepEqual(fromMiddle([[8, 5.5]], c), [[1, 2]]);
  assert.equal(turnedBy(undefined, -2.3), -2.3);
  assert.equal(turnedBy(-179, -2), 179);
});

test("drawn rooms are straight or not, a new picture has no scale, odd sizes are told", () => {
  assert.equal(alongAxes([]), true);
  assert.equal(alongAxes([square]), true);
  assert.equal(alongAxes([placed(square, [0, 0], 20)]), false);
  assert.equal(noScaleYet({ ...bg, width: 12 }, []), true);
  assert.equal(noScaleYet(bg, []), false);
  assert.equal(noScaleYet({ ...bg, width: 4 }, [square]), true);
  assert.equal(noScaleYet(bg, [square]), false);
  assert.equal(oddScale([12, 9, 4]), false);
  assert.equal(oddScale([0.9, 1, 1.2]), true);
  assert.equal(oddScale([200]), true);
});

function fake() {
  const w = { ended: false, sent: null as unknown, moved: null as unknown, onmessage: null as unknown as (e: unknown) => void, onerror: null as unknown as (e: unknown) => void, postMessage: (m: unknown, t: unknown) => ((w.sent = m), (w.moved = t)), terminate: () => (w.ended = true) };
  return w;
}
const job: FindJob = { picture: { data: new Uint8ClampedArray(4), width: 1, height: 1, scale: 1 }, rotation: 0, drawn: [], square: true };

test("the worker gets the pixels, tells how far it is and ends after its answer", async () => {
  const w = fake();
  const parts: number[] = [];
  const f = findInWorker(job, (p) => parts.push(p), () => w as unknown as Worker);
  assert.equal(w.sent, job);
  assert.deepEqual(w.moved, [job.picture.data.buffer]);
  w.onmessage({ data: { part: 0.5 } });
  w.onmessage({ data: { found: { rooms: [] } } });
  assert.deepEqual(await f.done, { rooms: [] });
  assert.deepEqual(parts, [0.5]);
  assert.equal(w.ended, true);
});

test("a worker that fails or does not start rejects, one that is stopped is ended", async () => {
  const w = fake();
  const f = findInWorker(job, () => {}, () => w as unknown as Worker);
  w.onmessage({ data: { failed: "no memory" } });
  await assert.rejects(f.done, /no memory/);
  await assert.rejects(findInWorker(job, () => {}, () => { throw new Error("no workers"); }).done, /no workers/);
  const s = fake();
  findInWorker(job, () => {}, () => s as unknown as Worker).stop();
  assert.equal(s.ended, true);
});
