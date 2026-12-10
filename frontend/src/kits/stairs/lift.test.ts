// The stairlift on L and U stairs (#613): a part travelling a path (live-parts.ts pathTrack, pathAt, travelStep), the
// stair kit's rail round landings and winders, and the carriage in the viewer: it stays on the rail, its seat stays
// level and turns with the rail smoothly, mirrored too.

import assert from "node:assert/strict";
import { test } from "node:test";
import { Group, MeshBasicMaterial, type Mesh, type Object3D } from "three";
import { liveGroups, liveKey, MAX_PATH_POINTS, pathAt, pathTrack, travelStep, travelTop, TRAVEL_MIN_TIME, TRAVEL_MPS, type PathPoint } from "../../live-parts.ts";
import { newFloor, type Floor, type Furniture } from "../../model.ts";
import { setPacks, type FurniturePack, type PackItem } from "../../packs.ts";
import { pushPackLive } from "../../viewer/furniture.ts";
import { GeoBuffer, LineBuffer } from "../../viewer/geo.ts";
import { LiveParts, type LiveFloor } from "../../viewer/live-view.ts";
import { stairKit } from "./index.ts";
import { stairLayout } from "./layout.ts";
import { carriagePath, headingOf, stairliftRail } from "./lift.ts";
import type { StairParams } from "./params.ts";

const ctx = { floorToFloor: 2.6, ceiling: 2.4 };
const DEG = Math.PI / 180;

function params(shape: string, more: Partial<StairParams> = {}): StairParams {
  let p = { ...stairKit.defaults(ctx), shape } as Record<string, unknown>;
  p = stairKit.changed?.(p as never, "shape") ?? p;
  return stairKit.normalize({ ...p, ...more } as never, ctx) as unknown as StairParams;
}

/** Every L and U stair (landing and winders, both turns) with the stairlift on either side, and a mid landing and winders at the foot. */
const CASES: { name: string; p: StairParams; turn: number }[] = [];
for (const shape of ["l", "u"] as const)
  for (const turnWith of ["landing", "winders"] as const)
    for (const turn of ["left", "right"] as const)
      for (const side of ["left", "right"] as const) CASES.push({ name: `${shape} ${turnWith} ${turn}, lift ${side}`, p: params(shape, { turnWith, turn, stairlift: side }), turn: (shape === "u" ? 180 : 90) * (turn === "left" ? 1 : -1) });
CASES.push({ name: "mid landing", p: params("landing", { stairlift: "left" }), turn: 0 });
CASES.push({ name: "winders at the foot", p: params("foot", { turn: "right", stairlift: "right" }), turn: -90 });

test("a path: travelled by distance, its heading exact at either end and eased round a corner, mirrored the other way", () => {
  // an L in shares of a 2 × 2 × 2 item: 1 m ahead (−z), a sharp corner, 1 m to the left (−x) and up
  const path: PathPoint[] = [
    [0, 0, 0, 0],
    [0, 0, -0.5, 0],
    [0, 0, -0.5, 90],
    [-0.5, 0.5, -0.5, 90],
  ];
  const tr = pathTrack(path, 2, 2, 2);
  assert.ok(Math.abs(tr.length - (1 + Math.SQRT2)) < 1e-9);
  assert.deepEqual(pathAt(tr, 0), [0, 0, 0, 0]);
  const end = pathAt(tr, 1);
  assert.ok(Math.abs(end[0] + 1) < 1e-9 && Math.abs(end[1] - 1) < 1e-9 && Math.abs(end[3] - 90 * DEG) < 1e-9);
  // half way along the first metre: on the straight, not yet turning
  const a = pathAt(tr, 0.5 / tr.length);
  assert.ok(Math.abs(a[2] + 0.5) < 1e-9 && Math.abs(a[3]) < 1e-9);
  // at the corner: half turned, and the turn spread over the stretch either side (never a jump)
  assert.ok(Math.abs(pathAt(tr, 1 / tr.length)[3] - 45 * DEG) < 1e-6);
  let last = 0;
  for (let i = 1; i <= 400; i++) {
    const h = pathAt(tr, i / 400)[3];
    assert.ok(h - last >= -1e-9 && h - last < 2 * DEG, `step ${i}: ${(h - last) / DEG}°`);
    last = h;
  }
  // mirrored: x and the turn the other way round
  const m = pathAt(pathTrack(path, 2, 2, 2, true), 1);
  assert.ok(Math.abs(m[0] - 1) < 1e-9 && Math.abs(m[3] + 90 * DEG) < 1e-9);
  // a path keys its own model, apart from a straight run
  assert.notEqual(liveKey({ slot: "p", kind: "travel", path }), liveKey({ slot: "p", kind: "travel", run: [0, 0, -1] }));
  assert.notEqual(liveKey({ slot: "p", kind: "travel", path }), liveKey({ slot: "p", kind: "travel", path: path.slice(1) }));
});

test("travel speeds up and slows down: no jump at the start, no sudden stop, turns back smoothly", () => {
  const top = travelTop(6);
  assert.equal(top, TRAVEL_MPS / 6);
  assert.equal(travelTop(0.5), 1 / TRAVEL_MIN_TIME, "a short way still takes four seconds");
  let [v, s] = [0, 0];
  const dt = 1 / 60;
  let steps = 0;
  let maxAcc = 0;
  while ((v !== 1 || s !== 0) && steps < 5000) {
    const before = s;
    [v, s] = travelStep(v, s, 1, dt, top);
    if (s !== 0) maxAcc = Math.max(maxAcc, Math.abs(s - before) / dt);
    assert.ok(Math.abs(s) <= top + 1e-12 && v <= 1, `step ${steps}`);
    steps++;
  }
  assert.equal(v, 1);
  // about the way at top speed and the time to speed up (and to slow down) besides
  const secs = steps * dt;
  assert.ok(secs > 1 / top && secs < 1 / top + 1.2, `${secs} s`);
  assert.ok(maxAcc <= top / 0.8 + 1e-9);
  // sent back half way: it slows, stops and goes back without a jump in speed
  [v, s] = [0.5, top];
  let lastS = s;
  for (let i = 0; i < 2000 && (v !== 0 || s !== 0); i++) {
    [v, s] = travelStep(v, s, 0, dt, top);
    // within one step of its stop it may stop at once (at most two steps' change of speed)
    assert.ok(Math.abs(s - lastS) <= 2 * (top / 0.8) * dt + 1e-9);
    lastS = s;
  }
  assert.equal(v, 0);
});

test("the stair kit's rail goes round every turn without a gap, over the treads, and the carriage's path fits", () => {
  for (const { name, p, turn } of CASES) {
    const L = stairLayout(p);
    const rail = stairliftRail(p, L, p.stairlift as "left" | "right")!;
    assert.ok(rail, name);
    for (let i = 1; i < rail.pts.length; i++) {
      const [a, b] = [rail.pts[i - 1], rail.pts[i]];
      const step = Math.hypot(b.p[0] - a.p[0], b.p[1] - a.p[1]);
      // no gap: each point follows on along the way the last one headed (round a bend at most 15 degrees on)
      assert.ok(step < 2.6 && b.s > a.s, `${name}: point ${i}`);
      const turned = Math.acos(Math.max(-1, Math.min(1, a.dir[0] * b.dir[0] + a.dir[1] * b.dir[1]))) / DEG;
      assert.ok(turned <= 15.01, `${name}: point ${i} turns ${turned}°`);
      assert.ok(b.y >= a.y - 1e-9, `${name}: the rail never drops (${i})`);
    }
    // over every step it passes: at least 90 mm above its top, nosings included (round the newel the winders' nosings
    // reach under the steep inside rail)
    for (const q of rail.pts) {
      for (const st of L.steps) if (inside(st.ring, q.p)) assert.ok(q.y >= st.top + 0.09 - 1e-6, `${name}: ${q.y} over a step at ${st.top}`);
    }
    // the rail climbs the whole stair: from the floor to the floor above
    assert.ok(rail.pts[0].y < 0.2 && rail.pts.at(-1)!.y > p.rise, name);
    const path = carriagePath(rail);
    assert.ok(path.length >= 2 && path.length <= MAX_PATH_POINTS, `${name}: ${path.length} points`);
    // headings unwound: the whole turn of the stair, one way only
    assert.ok(Math.abs(path.at(-1)![3] - path[0][3] - turn) < 0.2, `${name}: turns ${path.at(-1)![3] - path[0][3]}`);
    for (let i = 1; i < path.length; i++) assert.ok(Math.sign(path[i][3] - path[i - 1][3]) * Math.sign(turn) >= 0, `${name}: never back`);
    assert.equal(headingOf([0, -1]), 0);
    // the recipe: within the part limit, nothing cut, the slot and the travelling groups
    const b = stairKit.generate(p as never, ctx);
    assert.equal(b.clipped, undefined, name);
    assert.deepEqual(b.item?.slots?.map((s) => s.id), ["position"]);
    const groups = [...liveGroups(b.parts).values()];
    assert.equal(groups.length, 4, name);
    for (const g of groups) assert.ok(p.shape === "straight" ? g.bind.run : g.bind.path?.length, name);
  }
});

/** A point inside a convex ring (or on its edge). */
function inside(ring: readonly [number, number][], q: [number, number]): boolean {
  let sign = 0;
  for (let i = 0; i < ring.length; i++) {
    const [a, b] = [ring[i], ring[(i + 1) % ring.length]];
    const c = (b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0]);
    if (Math.abs(c) < 1e-9) continue;
    if (sign && Math.sign(c) !== sign) return false;
    sign = Math.sign(c);
  }
  return true;
}

/** The stair as a placed item with its slot linked; the viewer's live models stepped to `value`, every frame given to `each`. */
function carriage(p: StairParams, value: number, mirror: boolean, each?: (models: Object3D[]) => void): { it: PackItem; models: { key: string; inner: Object3D; mesh: Mesh }[] } {
  const b = stairKit.generate(p as never, ctx);
  const it = { id: "kit", name: { en: "Kit stair" }, size: b.size, parts: b.parts, slots: b.item!.slots } as unknown as PackItem;
  setPacks([{ id: "household.custom", name: { en: "Mine" }, bundled: false, items: [it] } as unknown as FurniturePack]);
  const [w, d, h] = it.size;
  const f = { id: "s", type: "pack:household.custom:kit", x: 0, z: 0, rotation: 0, w, d, h, variant: null, entity: null, power: null, mirror } as unknown as Furniture;
  const floor: Floor = { ...newFloor("f", "Ground", 0), furniture: [f] };
  const fv: LiveFloor = { floor, group: new Group(), materials: { wall: new MeshBasicMaterial(), lines: new MeshBasicMaterial() } };
  const live = new LiveParts();
  live.sync([fv], "dark");
  const keys = [...liveGroups(it.parts).keys()];
  live.setValues(new Map(keys.map((k) => [`s|${k}`, value])));
  let t = 1000;
  for (let i = 0; i < 1200; i++) {
    live.step((t += 1000 / 60), new Map([["f", fv]]), false, new Set());
    each?.(fv.group.children.map((g) => g.children[0]));
  }
  const models = fv.group.children.map((g, i) => ({ key: keys[i], inner: g.children[0], mesh: g.children[0].children[0] as Mesh }));
  live.dispose();
  return { it, models };
}

test("the carriage rides the rail round an L and a U stair: level, turned with the rail, folded at either end, mirrored too", () => {
  try {
    for (const { name, p, turn } of CASES.filter((c) => c.name.endsWith("lift left") || c.name.endsWith("lift right")).filter((_, i) => i % 3 === 0)) {
      for (const mirror of [false, true]) {
        const side = mirror ? -1 : 1;
        const label = `${name}${mirror ? " mirrored" : ""}`;
        // from the foot to the top: every frame level (turned about the upright only) and never turned by more than a few degrees a frame
        let last: number[] | null = null;
        const { it, models } = carriage(p, 1, mirror, (inners) => {
          const ys = inners.map((m) => m.rotation.y);
          for (const m of inners) assert.ok(Math.abs(m.rotation.x) < 1e-12 && Math.abs(m.rotation.z) < 1e-12, `${label}: level`);
          if (last) for (const [i, y] of ys.entries()) assert.ok(Math.abs(y - last[i]) < 3 * DEG, `${label}: a smooth turn (${(y - last[i]) / DEG}°)`);
          last = ys;
        });
        for (const m of models) {
          // at the top: turned by the stair's whole turn (the other way when mirrored)
          assert.ok(Math.abs(m.inner.rotation.y - turn * DEG * side) < 0.5 * DEG, `${label}: ${m.inner.rotation.y / DEG}`);
          // and the path's first point carried to its last
          const bind = it.parts.find((q) => q.bind && liveKey(q.bind) === m.key)!.bind!;
          const tr = pathTrack(bind.path!, it.size[0], it.size[2], it.size[1], mirror);
          const model = pushPackLive(new GeoBuffer(), new LineBuffer(), it, { w: it.size[0], d: it.size[1], h: it.size[2], mirror, type: "pack:household.custom:kit" } as never, m.key, 0)!;
          const [x0, y0, z0] = tr.pts[0];
          const [x1, y1, z1] = tr.pts.at(-1)!;
          const a = m.inner.rotation.y;
          // where the path's first point went: the pivot group's place less the pivot's offset, turned
          const vx = model.pivot[0] - x0;
          const vz = model.pivot[2] - z0;
          const px = m.inner.position.x - (vx * Math.cos(a) + vz * Math.sin(a));
          const pz = m.inner.position.z - (-vx * Math.sin(a) + vz * Math.cos(a));
          assert.ok(Math.hypot(px - x1, pz - z1) < 1e-6 && Math.abs(m.inner.position.y - model.pivot[1] - (y1 - y0)) < 1e-6, label);
          // the seat folded at the top as at the foot
          if (bind.fold) assert.ok(Math.abs(m.mesh.rotation.z) > 1.3, `${label}: folded at the top`);
        }
        // at 0 % everything stands as drawn
        for (const m of carriage(p, 0, mirror).models) assert.ok(Math.abs(m.inner.rotation.y) < 1e-12, label);
      }
    }
  } finally {
    setPacks([]);
  }
});
