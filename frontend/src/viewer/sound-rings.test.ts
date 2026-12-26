import assert from "node:assert/strict";
import { test } from "node:test";
import { growRing, ringAt, RING_POINTS, soundRings, wallReach } from "./sound-rings.ts";

const room = { points: [[0, 0], [4, 0], [4, 3], [0, 3]] as [number, number][] };

test("the rings of a speaker end at the walls of its room (#830)", () => {
  const reach = wallReach([room], 0.5, 1.5, 4)!;
  assert.deepEqual(reach.map((r) => Math.round(r * 100) / 100), [3.38, 1.38, 0.38, 1.38]);
  assert.equal(wallReach([room], 9, 9), null, "outside a room there is no wall");
  for (const ring of soundRings({ x: 0.5, z: 1.5, level: 1 }, [room], 0)) {
    for (let t = 0; t < 8; t += 0.25) {
      growRing(ring, t);
      const p = ring.geometry.attributes.position;
      for (let i = 0; i < RING_POINTS * 2; i++) {
        const [x, z] = [0.5 + p.getX(i), 1.5 + p.getZ(i)];
        assert.ok(x > 0.05 && x < 3.95 && z > 0.05 && z < 2.95, `${x} ${z} at ${t}`);
      }
    }
  }
});

test("the rings are quiet: they come and go softly and stay small (#830)", () => {
  assert.equal(ringAt(0, 1).opacity, 0);
  assert.ok(ringAt(1, 1).opacity < 0.01);
  for (let p = 0; p <= 1; p += 0.05) assert.ok(ringAt(p, 1).opacity <= 0.5 && ringAt(p, 1).r <= 1.7);
});
