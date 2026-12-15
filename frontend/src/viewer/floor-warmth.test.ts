// Underfloor heating in 3D (#664): the layer over the heated rooms, its pattern's direction, its slow change and its cost.
import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { AdditiveBlending, BufferGeometry, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial, RepeatWrapping, Texture } from "three";
import { newFloor, type Vec2 } from "../model.ts";
import type { FloorHeatState } from "../room-effects.ts";
import { acrossPipes, FloorWarmth, stepLevel, type WarmthFloor } from "./floor-warmth.ts";

(globalThis as Record<string, unknown>).document ??= { createElement: () => ({ getContext: () => null }) };
const lib = { Mesh, MeshBasicMaterial, BufferGeometry, Float32BufferAttribute, CanvasTexture: Texture, AdditiveBlending, RepeatWrapping } as never;

function view(): WarmthFloor {
  const floor = newFloor("g", "Ground", 0);
  const room = (id: string, x: number): Vec2[] => ((void id, [[x, 0], [x + 5, 0], [x + 5, 3], [x, 3]]) as Vec2[]);
  floor.rooms = ["a", "b"].map((id, i) => ({ id, name: id, area_id: null, points: room(id, i * 5), floor_material: "wood" }));
  const pos: number[] = [];
  for (const r of floor.rooms) {
    const [p, q, s, t] = r.points;
    for (const c of [p, s, q, p, t, s]) pos.push(c[0], 0.01, c[1]);
  }
  const geo = new BufferGeometry();
  geo.setAttribute("position", new Float32BufferAttribute(pos, 3));
  return { floor, group: new Group(), geo: { floor: geo, roomTris: [{ roomId: "a", start: 0, end: 2 }, { roomId: "b", start: 2, end: 4 }] }, materials: { floor: new MeshBasicMaterial() } };
}
const heat = (...ids: string[]) => new Map<string, FloorHeatState>(ids.map((id) => [id, "heat"]));
const layer = (f: WarmthFloor) => f.group.children[0] as Mesh | undefined;
const alpha = (f: WarmthFloor, i: number) => layer(f)!.geometry.getAttribute("color").getW(i);

test("the pipes run along the room's longest wall (#664)", () => {
  assert.deepEqual(acrossPipes([[0, 0], [5, 0], [5, 3], [0, 3]]).map(Math.abs), [0, 1]);
  assert.deepEqual(acrossPipes([[0, 0], [2, 0], [2, 6], [0, 6]]).map(Math.abs), [1, 0]);
  assert.deepEqual(acrossPipes([]), [0, 1]);
});

test("a floor warms up and cools down over a moment, then lies still and costs nothing (#664)", () => {
  const w = new FloorWarmth(lib);
  const f = view();
  assert.equal(w.step(16, [f], heat(), true, false), false);
  assert.equal(f.group.children.length, 0, "no floor heats: nothing is built");
  assert.equal(w.step(300, [f], heat("a"), true, false), true);
  const early = alpha(f, 0);
  assert.ok(early > 0 && early < 0.2, String(early));
  assert.equal(layer(f)!.geometry.getAttribute("position").count, 6, "the heated room alone");
  for (let i = 0; i < 10; i++) w.step(300, [f], heat("a"), true, false);
  assert.ok(alpha(f, 0) > 0.5);
  const colours = layer(f)!.geometry.getAttribute("color") as unknown as { version: number };
  const version = colours.version;
  assert.equal(w.step(16, [f], heat("a"), true, false), false, "warm: no more frames are asked for");
  assert.equal(colours.version, version, "and nothing is written again");
  let steps = 0;
  while (w.step(300, [f], heat(), true, false)) steps++;
  assert.ok(steps >= 4, "it cools down slowly too");
  assert.equal(f.group.children.length, 0, "cold: the layer is gone");
});

test("the tablet level shows the change at once; a rebuilt floor gets its layer again (#664)", () => {
  const w = new FloorWarmth(lib);
  const f = view();
  assert.equal(w.step(16, [f], heat("a", "b"), false, true), false);
  assert.ok(alpha(f, 0) > 0.5 && alpha(f, 6) > 0.5);
  assert.notEqual((layer(f)!.material as MeshBasicMaterial).blending, AdditiveBlending, "a bright look is tinted");
  const next = view();
  w.step(16, [next], heat("a", "b"), true, true);
  assert.equal(f.group.children.length, 0);
  assert.equal((layer(next)!.material as MeshBasicMaterial).blending, AdditiveBlending);
  (next.materials.floor as MeshBasicMaterial).opacity = 0.4;
  w.step(16, [next], heat("a", "b"), true, true);
  assert.equal((layer(next)!.material as MeshBasicMaterial).opacity, 0.4, "it fades with its floor");
  w.dispose();
  assert.equal(next.group.children.length, 0);
});

test("the steps end exactly at their goal (#664)", () => {
  assert.equal(stepLevel(0.95, 1, 500), 1);
  assert.equal(stepLevel(0.05, 0, 500), 0);
  assert.ok(stepLevel(0, 1, 100) > 0);
});

test("its code is a chunk of its own, with the 3D bundle's three.js (#664)", () => {
  const read = (f: string) => readFileSync(new URL(f, import.meta.url), "utf8");
  assert.ok(!/^import \{[^}]*\} from "three"/m.test(read("./floor-warmth.ts")));
  assert.match(read("./viewer3d.ts"), /import type \{ FloorWarmth \} from "\.\/floor-warmth\.ts";/);
  assert.match(read("../components/view3d.ts"), /guardImport\(import\("\.\.\/viewer\/floor-warmth\.ts"\)\)/);
});
