// The open room as the subject of the picture (#806) and the house in the free part of the window (#807): made-up plans.
import assert from "node:assert/strict";
import { test } from "node:test";
import { AdditiveBlending, Group, LineBasicMaterial, LineSegments, Mesh, MeshBasicMaterial, PerspectiveCamera, Vector3 } from "three";
import { mainPart, partsOf, zonesOf, type Floor, type Room } from "../model.ts";
import { bestAngle, framePoints, freePart, type Angle, type P3, showsAll } from "./fit.ts";
import { generateWalls } from "../geometry/walls.ts";
import { dressFocus, FIELD_PX, focusShader, makeFocusUniforms, RoomField, screenColour } from "./focus.ts";
import { frontDistance, frontWalls, groundDistance, placeDistance, roomDistance, type RoomGround, wallsOf } from "./room-ground.ts";
import { compileAhead } from "./warm.ts";

const box = (w: number, h: number, d: number): P3[] => [0, w].flatMap((x) => [0, h].flatMap((y) => [0, d].map((z): P3 => [x, y, z])));

/** Where three.js draws the points: px from the view's middle, with the view's height `h`. */
function shown(points: readonly P3[], at: { radius: number; target: P3 }, a: Angle, fov: number, w: number, h: number): { x: number; y: number }[] {
  const cam = new PerspectiveCamera(fov, w / h, 0.1, 1000);
  const t = new Vector3(...at.target);
  cam.position.set(Math.sin(a.theta) * Math.sin(a.phi), Math.cos(a.phi), Math.cos(a.theta) * Math.sin(a.phi)).multiplyScalar(at.radius).add(t);
  cam.lookAt(t);
  cam.updateMatrixWorld();
  return points.map((p) => new Vector3(...p).project(cam)).map((v) => ({ x: (v.x * w) / 2, y: (v.y * h) / 2 }));
}

test("the free part is what rows, tiles and sheets leave; without them the margins count", () => {
  assert.deepEqual(freePart({ w: 400, h: 800 }, { top: 60, right: 0, bottom: 440, left: 0 }), { x: 0, y: 60, w: 400, h: 300 });
  assert.deepEqual(freePart({ w: 1200, h: 800 }, { top: 0, right: 400, bottom: 80, left: 200 }), { x: 200, y: 0, w: 600, h: 720 });
  assert.deepEqual(freePart({ w: 400, h: 800 }, null, { x: 0.1, y: 0.05 }), { x: 40, y: 40, w: 320, h: 720 });
  assert.deepEqual(freePart({ w: 700, h: 800 }, { top: 0, right: 450, bottom: 0, left: 0, wide: 560 }), { x: -155, y: 0, w: 560, h: 800 }, "as large as before, round the middle of what is left");
  const full = freePart({ w: 400, h: 800 }, { top: 60, right: 0, bottom: 760, left: 0 });
  assert.ok(full.h >= 96 && full.y + full.h <= 800, "a sheet over everything leaves a strip, the camera does not fly off");
});

test("the house fills the free part to the asked share, whatever the window's shape", () => {
  const house = box(12, 6, 9);
  for (const [w, h, part] of [[412, 839, { w: 412, h: 420 }], [1440, 900, { w: 1000, h: 760 }], [1280, 800, { w: 1280, h: 650 }], [300, 900, { w: 300, h: 900 }]] as const)
    for (const angle of [{ theta: 0.7, phi: 1 }, { theta: -2.2, phi: 0.5 }]) {
      const at = framePoints(house, angle, 40, h, part, { x: 0.92, y: 0.94 });
      const px = shown(house, at, angle, 40, w, h);
      const wide = (Math.max(...px.map((p) => p.x)) - Math.min(...px.map((p) => p.x))) / part.w;
      const high = (Math.max(...px.map((p) => p.y)) - Math.min(...px.map((p) => p.y))) / part.h;
      assert.ok(wide <= 0.93 && high <= 0.95, `${w}: ${wide} ${high}`);
      assert.ok(wide > 0.9 || high > 0.92, `${w}: ${wide} ${high}`);
      assert.ok(Math.abs(Math.max(...px.map((p) => p.x)) + Math.min(...px.map((p) => p.x))) < 3, "in its middle");
    }
});

test("a long house turns its long side to a wide window and its end to a tall one, and not for nothing", () => {
  const long = box(18, 3, 5);
  const from = { theta: 0, phi: 0.9 };
  const offers = [0, 1, 2, 3].map((k) => ({ theta: (k * Math.PI) / 6, phi: 0.9 }));
  assert.equal(bestAngle(long, from, offers, 40, 800, { w: 1200, h: 600 }, { x: 0.92, y: 0.94 }).theta, 0);
  assert.ok(bestAngle(long, from, offers, 40, 800, { w: 300, h: 700 }, { x: 0.92, y: 0.94 }).theta > 1);
  const cube = box(6, 3, 6);
  assert.equal(bestAngle(cube, from, offers, 40, 800, { w: 700, h: 700 }, { x: 0.92, y: 0.94 }).theta, 0);
});

test("a saved view of the whole house gives the side only; a close-up is kept as it is", () => {
  const house = box(12, 8, 14);
  const at = { theta: -0.6, phi: 0.75 };
  const all = framePoints(house, at, 40, 900, { w: 1600, h: 900 }, { x: 0.94, y: 0.94 }).radius;
  assert.equal(showsAll({ ...at, radius: all * 1.1 }, house, 40), true);
  assert.equal(showsAll({ ...at, radius: all * 0.5 }, house, 40), false);
  assert.equal(showsAll({ ...at, radius: 10 }, [], 40), false);
});

const L: [number, number][] = [[0, 0], [6, 0], [6, 2], [3, 2], [3, 5], [0, 5]];

type P = [number, number];
const rooms = (list: Record<string, P[]>) => Object.entries(list).map(([id, points]) => ({ id, name: id, points }) as unknown as Room);
const groundOf = (id: string, list: Record<string, P[]>): RoomGround => ({ parts: [list[id]!], walls: wallsOf(id, generateWalls(rooms(list), { exterior: 0.24, interior: 0.12 }).walls) });

test("the open room ends with its walls: square corners, and nothing of the rooms beside it (#831)", () => {
  assert.ok(roomDistance(L, 1, 1) < 0 && roomDistance(L, 5, 4) > 0);
  assert.ok(Math.abs(roomDistance(L, 8, 1) - 2) < 1e-9);
  const g = groundOf("a", { a: [[0, 0], [4, 0], [4, 4], [0, 4]], b: [[4, 0], [8, 0], [8, 4], [4, 4]] });
  const own = (x: number, z: number) => groundDistance(g, x, z) <= 0;
  assert.ok(own(-0.23, -0.23), "the outer corner is whole");
  assert.ok(!own(-0.26, 1) && own(-0.23, 1), "the outer wall in its own thickness");
  assert.ok(own(4.05, 2) && !own(4.07, 2), "of the wall between two rooms its half");
  assert.ok(!own(4.1, -0.1), "the outer wall that goes on past the corner is the neighbour's");
  // the shader takes a thing away from 5 cm before the edge on: one of the room beside that comes through the wall goes,
  // a cupboard of this room stays, along every wall and up to its middle
  const thing = (x: number, z: number) => groundDistance(g, x, z) + 0.069 < 0.012 - 0.0024;
  for (let v = -0.4; v <= 0.001; v += 0.01) assert.ok(thing(2, -v) && thing(4 + v, 2) && thing(-v, 2), `against the walls, ${v}`);
  assert.ok(!thing(4.02, 2) && thing(3.96, 3.96));
  // the end of a worktop beside, on the wall's middle line: not a finger's breadth of it
  assert.ok(!thing(4.004, 2));
  const l = groundOf("l", { l: L });
  assert.ok(groundDistance(l, 1, 1) < 0 && groundDistance(l, 3.2, 2.2) <= 0 && groundDistance(l, 3.3, 2.3) > 0, "an inner corner too");
});

test("a wall is in front of the room as a whole or not at all, and a turn on the edge does not flicker (#831)", () => {
  const g = groundOf("a", { a: [[0, 0], [4, 0], [4, 4], [0, 4]], b: [[4, 0], [8, 0], [8, 4], [4, 4]] });
  const names = (bits: number) => g.walls.filter((_, i) => bits & (1 << i)).map((w) => w.n.map((v) => Math.round(v) + 0).join()).sort();
  assert.deepEqual(names(frontWalls(g, 2, 9)), ["0,1"], "the side walls stand");
  const front = frontWalls(g, 9, 9);
  assert.deepEqual(names(front), ["0,1", "1,0"]);
  // the whole of it, with the half that stands in the room and its corner; the room before it stays
  for (const x of [0.5, 2, 3.5]) assert.ok(frontDistance(g, front, x, 4.1) < -0.02 && frontDistance(g, front, x, 3.9) > 0.03, `at ${x}`);
  assert.ok(frontDistance(g, front, 3.95, 2) < 0 && frontDistance(g, front, 3.9, 2) > 0);
  assert.ok(frontDistance(g, front, -0.1, 2) > 0.03, "a wall behind the room is not touched");
  const at = 4.24 + 0.2;
  assert.equal(frontWalls(g, 2, at), 0);
  assert.deepEqual(names(frontWalls(g, 2, at, front)), ["0,1"], "it stays gone a little longer than it took to go");
});

test("the picture holds both numbers, for the room as it is and as it will be; only what changed is worked out", () => {
  const f = new RoomField();
  const g = groundOf("a", { a: [[0, 0], [4, 0], [4, 4], [0, 4]] });
  let looks = 0;
  const counted: RoomGround = { get parts() { looks++; return g.parts; }, walls: g.walls };
  const now = { ground: counted, front: 0 };
  f.write(now, now);
  const once = looks;
  const data = f.texture.image.data as Uint8Array;
  const read = (x: number, z: number, c: number) => data[(Math.floor(((z - f.box.z0) / f.box.d) * FIELD_PX) * FIELD_PX + Math.floor(((x - f.box.x0) / f.box.w) * FIELD_PX)) * 4 + c]! / 255 * 1.2 - 0.3;
  assert.ok(read(2, 2, 0) < -0.25 && Math.abs(read(2, -0.6, 0) - 0.36) < 0.03 && read(2, -0.9, 1) > 0.85);
  for (let i = 0; i < data.length; i += 4) if (data[i] !== data[i + 2] || data[i + 1] !== data[i + 3]) assert.fail("both halves hold the room");
  const front = frontWalls(counted, 2, 9);
  f.write(now, { ground: counted, front });
  assert.ok(looks - once < 10, "another side of the same room: its ground is known");
  assert.ok(read(2, 4.1, 3) < -0.02 && read(2, 4.1, 1) > 0.85, "the wall in front goes in the picture to come only");
  const at = f.texture.version;
  f.write(now, { ground: counted, front });
  assert.equal(f.texture.version, at, "nothing new, nothing sent to the GPU");
});

test("a garden of several parts is one place; a room is on its own", () => {
  const area = (id: string, name: string, w: number, area_id: string | null) => ({ id, name, type: "lawn", area_id, points: [[0, 0], [w, 0], [w, 2], [0, 2]] });
  const floor = { id: "g", name: "Ground", rooms: [], outdoor: [area("a", "Garden", 3, "garden"), area("b", "garden ", 8, "garden"), area("c", "Garden", 5, "other")] } as unknown as Floor;
  const zones = zonesOf(floor);
  const a = zones.find((r) => r.id === "a");
  if (!a) return assert.equal(zones.length > 0, true);
  assert.deepEqual(partsOf(floor, a).map((r) => r.id), ["a", "b"]);
  assert.equal(mainPart(floor, a).id, "b", "the largest carries the name");
  const room = { id: "r", name: "Garden", points: [[0, 0], [1, 0], [1, 1]] } as unknown as Room;
  assert.deepEqual(partsOf(floor, room), [room]);
  assert.equal(placeDistance([L, [[10, 0], [12, 0], [12, 2]]], 11.5, 1) < 0, true);
});

const shader = () => ({ uniforms: {} as Record<string, unknown>, vertexShader: "#include <common>\nvoid main() {\n#include <project_vertex>\n}", fragmentShader: "#include <common>\nvoid main(){\n#include <colorspace_fragment>\n}" });

test("the programs carry the focus only while a room is open; materials keep what they had", () => {
  const u = makeFocusUniforms();
  const root = new Group();
  let had = 0;
  const wall = new MeshBasicMaterial();
  wall.onBeforeCompile = () => void had++;
  const line = new LineBasicMaterial();
  root.add(new Mesh(undefined, wall), new Mesh(undefined, wall), new LineSegments(undefined, line), new Mesh(undefined, new MeshBasicMaterial({ blending: AdditiveBlending })));
  assert.equal(dressFocus(root, u).size, 3, "one patch per material, not per mesh");
  const off = wall.customProgramCacheKey();
  dressFocus(root, u);
  const a = shader();
  wall.onBeforeCompile(a as never, null as never);
  assert.equal(had, 1);
  assert.ok(!a.fragmentShader.includes("uFocus") && a.uniforms.uFocus === u.shared.uFocus, "the numbers are there for later");
  u.on = true;
  assert.notEqual(wall.customProgramCacheKey(), off);
  assert.notEqual(wall.customProgramCacheKey(), line.customProgramCacheKey());
  const b = shader();
  wall.onBeforeCompile(b as never, null as never);
  assert.ok(b.fragmentShader.indexOf("float fp3dD") > b.fragmentShader.indexOf("void main") && b.fragmentShader.includes("discard"), "also in a build that shortens the shaders");
  u.on = false;
  assert.equal(wall.customProgramCacheKey(), off);
});

test("a shader without three.js's places stays as it is", () => {
  const own = { vertexShader: "void main() {}", fragmentShader: "void main() {}" };
  assert.equal(focusShader(own, "solid"), false);
  assert.equal(own.fragmentShader, "void main() {}");
});

test("a lamp shade of the room beside that reaches through the wall goes, one in the room stays (#831)", () => {
  const g = groundOf("a", { a: [[0, 0], [4, 0], [4, 3], [0, 3]], b: [[4, 0], [8, 0], [8, 3], [4, 3]] });
  const gone = (x: number) => groundDistance(g, x, 1.5) + 0.1 > 0.012;
  assert.ok(gone(3.98) && gone(4.03) && gone(4.2), "through the wall at x = 4");
  assert.ok(!gone(3.9) && !gone(3.5), "in the room");
});

test("what hangs flat on a wall that goes, goes with it; a mesh without marks has none (#831)", () => {
  const text = (extra: string) => ({ vertexShader: `#include <common>\n${extra}\nvoid main() {\n#include <project_vertex>\n}`, fragmentShader: "#include <common>\nvoid main() {\n#include <colorspace_fragment>\n}" });
  const marked = text("attribute float fold;"), plain = text("");
  assert.ok(focusShader(marked, "line") && focusShader(plain, "line"));
  assert.match(marked.vertexShader, /vFp3dHung = step\(0\.1, fract\(fold\)\);/);
  assert.match(plain.vertexShader, /vFp3dHung = 0\.0;/);
  assert.match(marked.fragmentShader, /if \(vFp3dHung > 0\.5\) fp3dFront = 0\.2;/);
});

test("the second set of programs compiles in slices and gives every material its own back", async () => {
  const root = new Group();
  const solid = new MeshBasicMaterial();
  root.add(new Mesh(undefined, solid), new Mesh(undefined, new LineBasicMaterial() as never));
  let on = false, pauses = 0;
  const seen: string[] = [];
  const programs: { isReady(): boolean; getUniforms(): void; getAttributes(): void }[] = [];
  let read = 0;
  const renderer = { info: { programs }, compile: () => (seen.push(`${on ? "lit" : "own"}${solid.transparent ? " faded" : ""}`), programs.push({ isReady: () => true, getUniforms: () => void read++, getAttributes: () => undefined })) };
  let t = 0;
  await compileAhead(renderer as never, root, new PerspectiveCamera(), [() => ((on = true), () => void (on = false)), (mats) => (mats.includes(solid) ? ((solid.transparent = true), () => void (solid.transparent = false)) : null)], { clock: { now: () => (t += 50), pause: async () => void pauses++ } }).done;
  // each way of drawing it, then its own at once: the next frame has nothing to set up. A way that changes nothing is left out
  assert.deepEqual(seen, ["lit", "own", "own faded", "own", "lit", "own"]);
  assert.deepEqual([on, solid.transparent], [false, false]);
  assert.equal(read, 6);
  assert.ok(pauses >= 2, "the page gets its turn in between");
});

test("a colour of the screen as a finished pixel has it", () => assert.deepEqual(screenColour("#ff0080").map((v) => +v.toFixed(3)), [1, 0, 0.502]));
