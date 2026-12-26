import assert from "node:assert/strict";
import { test } from "node:test";
import { FPS, FRAMES, frame, frameAngle, outline, project, SHAPES, spread, turnAt, turnFraming, type Point } from "./turn.ts";

test("the turn starts and ends at rest, never goes back and never jolts", () => {
  assert.equal(turnAt(0), 0);
  assert.ok(Math.abs(turnAt(1) - 1) < 1e-12);
  assert.ok(Math.abs(turnAt(0.5) - 0.5) < 1e-12);
  const n = FRAMES;
  const step = Array.from({ length: n }, (_, i) => frameAngle(i + 1, n, 0) - frameAngle(i, n, 0));
  assert.ok(step.every((s) => s > 0));
  assert.ok(Math.abs(step.reduce((a, b) => a + b, 0) - 2 * Math.PI) < 1e-9, "one whole turn");
  // hardly any movement over the seam, and the speed changes a little at a time – over the seam too
  const top = Math.max(...step);
  assert.ok(step[0]! < top * 0.01 && step[n - 1]! < top * 0.01);
  for (let i = 0; i < n; i++) assert.ok(Math.abs(step[(i + 1) % n]! - step[i]!) < top * 0.03);
  // slow enough to look at: under 50 degrees a second
  assert.ok((top * FPS * 180) / Math.PI < 50);
});

/** An L-shaped house with a roof ridge, off the middle of the plan. */
function house(): Point[] {
  const pts: Point[] = [];
  for (let x = 0; x <= 14; x += 0.5) for (let z = 0; z <= 9; z += 0.5) if (x < 6 || z < 5) for (const y of [0, 2.6, 5.2]) pts.push([x + 20, y, z - 7]);
  for (let x = 0; x <= 14; x += 0.5) pts.push([x + 20, 8, -4.5]);
  return pts;
}

test("the whole house stays in the picture from every side in every shape, and fills it", () => {
  const all = house();
  const pts = outline(all);
  assert.ok(pts.length < all.length * 2 && pts.length > 20);
  for (const s of SHAPES) {
    const aspect = s.video[0] / s.video[1];
    for (const phi of [0.7, 1, 1.25]) {
      const f = frame(pts, { aspect, fov: 38, phi });
      let most = 0;
      for (let i = 0; i < 90; i++)
        for (const p of all) {
          const [u, v] = project(p, f, (i * Math.PI) / 45, phi, 38, aspect);
          assert.ok(Math.abs(u) <= 0.93 && v <= 0.92 && v >= -0.86, `${s.id} ${phi} ${u} ${v}`);
          most = Math.max(most, Math.abs(u) / 0.9, v / 0.88, -v / 0.82);
        }
      assert.ok(most > 0.93, `${s.id}: not needlessly small (${most})`);
    }
  }
});

test("a picture from one side comes closer than the whole turn needs", () => {
  const pts = outline(house());
  const turn = frame(pts, { aspect: 16 / 9, fov: 38, phi: 1 });
  const one = frame(pts, { aspect: 16 / 9, fov: 38, phi: 1, theta: 0.6 });
  assert.ok(one.radius <= turn.radius + 1e-6);
  for (const aspect of [16 / 9, 1, 9 / 16]) {
    const f = frame(pts, { aspect, fov: 38, phi: 1, theta: 0.6 });
    const at = house().map((p) => project(p, f, 0.6, 1, 38, aspect));
    const [us, vs] = [at.map((p) => p[0]), at.map((p) => p[1])];
    assert.ok(Math.max(...us.map(Math.abs)) <= 0.91 && Math.max(...vs) <= 0.89 && Math.min(...vs) >= -0.84, `inside at ${aspect}`);
    // in the middle, also across the way that has room to spare
    assert.ok(Math.abs(Math.max(...us) + Math.min(...us)) < 0.06, `middle across at ${aspect}`);
    assert.ok(Math.abs(Math.max(...vs) + Math.min(...vs) - 0.01) < 0.08, `middle in height at ${aspect}`);
  }
});

test("the house fills 80 to 90 % of the width or the height in every format", () => {
  const pts = outline(house());
  for (const s of SHAPES)
    for (const theta of [0.3, 1.4, 3.8]) {
      const o = { aspect: s.picture[0] / s.picture[1], fov: 38, phi: 1, theta };
      const most = Math.max(...spread(pts, frame(pts, o), o));
      assert.ok(most >= 0.8 && most <= 0.9, `${s.id} ${theta}: ${most}`);
    }
});

test("on the turn the house stays large on its narrow side too, inside the picture, and the camera never jolts", () => {
  // three times as long as deep
  const pts = outline([0, 10, 20].flatMap((x) => [0, 6].flatMap((z) => [0, 5, 7].map((y): Point => [x, y, z]))));
  for (const s of SHAPES) {
    const o = { aspect: s.video[0] / s.video[1], fov: 38, phi: 1 };
    const at = turnFraming(pts, o);
    const whole = frame(pts, o);
    let near = Infinity;
    for (let i = 0; i < FRAMES; i++) {
      const theta = (2 * Math.PI * i) / FRAMES;
      const f = at(theta);
      near = Math.min(near, f.radius);
      for (const p of pts) {
        const [u, v] = project(p, f, theta, 1, 38, o.aspect);
        assert.ok(Math.abs(u) < 0.95 && Math.abs(v) < 0.95, `${s.id} at ${theta}: ${u} ${v}`);
      }
      assert.ok(Math.abs(at(theta + (2 * Math.PI) / FRAMES).radius - f.radius) < 0.02 * f.radius);
    }
    assert.ok(near < whole.radius * 1.001);
    if (s.id === "tall") assert.ok(near < whole.radius * 0.95, "nearer where the house is narrow");
  }
});

test("an empty plan and broken numbers still give a camera", () => {
  assert.deepEqual(outline([[NaN, 0, 0]]), []);
  assert.ok(frame([], { aspect: 1, fov: 38, phi: 1 }).radius > 0);
});

test("every video size is even, as H.264 needs it", () => {
  for (const s of SHAPES) for (const n of [...s.video, ...s.small]) assert.equal(n % 2, 0);
});
