import assert from "node:assert/strict";
import { test } from "node:test";
import { stairLinks } from "../geometry/stair-links.ts";
import "../kits/all.ts";
import { getKit, type KitParams } from "../kits/kit.ts";
import { STAIR_SHAPES, type StairShape } from "../kits/stairs/layout.ts";
import type { StairParams } from "../kits/stairs/params.ts";
import { emptyBuilding, newFloor, type Building, type Furniture } from "../model.ts";
import { setPlanRecipes } from "../packs.ts";
import { FloorMap } from "./walk.ts";
import { WalkCamera } from "./walk-camera.ts";
import { fakeSurface, fakeViewer, frames, rect } from "./walk.fixture.ts";
import { kitWay } from "./walk-kit-stairs.ts";
import { placeAt } from "./walk-place.ts";
import { lineAt, nextFloor, stairLength, stairSpot } from "./walk-stairs.ts";

const RISE = 2.7;
let houses = 0;
const kit = getKit("stairs")!;

/** A house of two floors with a stair of the kit in the middle of the lower one, and where the stair's own origin lies. */
function house(more: Partial<StairParams>, place: { rotation?: number; mirror?: boolean } = {}) {
  const ctx = { floorToFloor: RISE };
  const params = kit.normalize({ ...kit.defaults(ctx), ...more } as KitParams, ctx);
  const made = kit.generate(params, ctx);
  const type = "pack:household.custom:my_stair";
  const recipe = { id: "my_stair", name: "My stair", size: made.size, parts: made.parts, symbol: made.symbol, kit: { id: "stairs", params } };
  setPlanRecipes({ [type]: { pack: "household.custom", item: "my_stair", release: 1, hash: `h${++houses}`, recipe } } as never);
  const stair = { id: "s", type, x: 6, z: 6, rotation: 0, w: made.size[0], d: made.size[1], h: made.size[2], variant: null, entity: null, power: null, ...place } as unknown as Furniture;
  const lower = { ...newFloor("ground", "Ground", 0), rooms: [rect("a", 0, 0, 12, 12)], furniture: [stair] };
  const upper = { ...newFloor("upper", "Upper", RISE), rooms: [rect("b", 0, 0, 12, 12)] };
  const b: Building = { ...emptyBuilding(), floors: [lower, upper] };
  return { b, lower, upper, stair, origin: made.origin!, params: params as unknown as StairParams };
}

const every = STAIR_SHAPES.flatMap((shape): { shape: StairShape; turn: "left" | "right"; turnWith: "landing" | "winders" }[] => (["left", "right"] as const).flatMap((turn) => (["landing", "winders"] as const).map((turnWith) => ({ shape, turn, turnWith }))));

test("every shape of the Stair Kit has a way up, from its own foot to its own top, one step at a time (#769)", () => {
  for (const m of every)
    for (const place of [{}, { rotation: 90 }, { rotation: 215, mirror: true }]) {
      const name = `${m.shape} ${m.turn} ${m.turnWith} ${JSON.stringify(place)}`;
      const { b, stair, origin } = house(m, place);
      assert.equal(stairLinks(b).length, 0, "its name tells nothing");
      const [link] = stairLinks(b, kitWay);
      assert.ok(link, name);
      const a = ((place.rotation ?? 0) * Math.PI) / 180;
      const x = origin[0] * (place.mirror ? -1 : 1);
      const foot = [stair.x + x * Math.cos(a) - origin[1] * Math.sin(a), stair.z + x * Math.sin(a) + origin[1] * Math.cos(a)];
      if (m.shape !== "spiral") assert.ok(Math.hypot(link.pts[0][0] - foot[0], link.pts[0][2] - foot[1]) < 0.35, `${name}: the foot`);
      assert.equal(link.pts[0][1], 0);
      assert.ok(Math.abs(link.pts.at(-1)![1] - RISE) < 1e-6);
      for (let i = 1; i < link.pts.length; i++) {
        const [p, q] = [link.pts[i - 1], link.pts[i]];
        const d = Math.hypot(q[0] - p[0], q[2] - p[2]);
        assert.ok(q[1] >= p[1] - 1e-6, `${name}: never down`);
        assert.ok(q[1] - p[1] <= Math.max(0.25, d * 2.2), `${name}: no step up of ${(q[1] - p[1]).toFixed(2)} m over ${d.toFixed(2)} m`);
      }
    }
});

test("holding W takes one up every stair of the kit, softly, and the view turns with it (#769)", () => {
  for (const m of every) {
    const { b, lower } = house(m);
    const [link] = stairLinks(b, kitWay);
    const { dir } = lineAt(link.pts, 0.05);
    const start = { x: link.pts[0][0] - dir[0] * 0.8, z: link.pts[0][2] - dir[1] * 0.8, yaw: Math.atan2(dir[1], dir[0]), pitch: 0 };
    const walk = new WalkCamera(fakeViewer() as never, new FloorMap(b, lower), fakeSurface(), { onRoom() {}, start, stairWay: kitWay });
    const w = walk as unknown as { lift: number };
    window.dispatchEvent(Object.assign(new Event("keydown", { cancelable: true }), { code: "KeyW", key: "w", shiftKey: false }));
    const eye = () => [walk.state.x, walk.map.floor.elevation + w.lift, walk.state.z];
    let last = eye();
    let n = 0;
    const name = `${m.shape} ${m.turn} ${m.turnWith}`;
    for (; n < 60 * 25 && walk.map.floor.id !== "upper"; n++) {
      const yaw = walk.state.yaw;
      frames(1);
      const now = eye();
      assert.ok(Math.hypot(now[0] - last[0], now[2] - last[2]) < 0.06, `${name}: a jump of ${Math.hypot(now[0] - last[0], now[2] - last[2]).toFixed(3)} m`);
      assert.ok(Math.abs(now[1] - last[1]) < 0.09, `${name}: a jump up of ${(now[1] - last[1]).toFixed(3)} m at ${last[1].toFixed(2)} over ${Math.hypot(now[0] - last[0], now[2] - last[2]).toFixed(3)} of ${JSON.stringify(link.pts.slice(0, 3))}`);
      assert.ok(Math.abs(walk.state.yaw - yaw) < 0.07, `${name}: the view jerks`);
      last = now;
    }
    assert.equal(walk.map.floor.id, "upper", `${name}: stopped at ${w.lift.toFixed(2)} m`);
    assert.ok(n / 60 > stairLength(link.pts) / 1.7, `${name}: no faster than one walks`);
    window.dispatchEvent(Object.assign(new Event("keyup"), { code: "KeyW", key: "w", shiftKey: false }));
    walk.dispose();
  }
});

test("one arrives near the same spot; not in a wall, the furniture or a stair's hole (#769)", () => {
  const { b, upper } = house({ shape: "straight" });
  const bed = { id: "bed", type: "bed_double", x: 3, z: 3, rotation: 0, w: 1.6, d: 2, h: 0.5 } as Furniture;
  const rug = { id: "rug", type: "rug", x: 9, z: 3, rotation: 0, w: 2, d: 2, h: 0.02 } as Furniture;
  const map = new FloorMap(b, { ...upper, furniture: [bed, rug] });
  const [link] = stairLinks(b, kitWay);
  const arrival = (m: FloorMap, p: [number, number], holes: (typeof link.pts)[]) => placeAt(m, p, { holes }).p;
  const near = arrival(map, [9, 3], [link.pts]);
  assert.ok(Math.hypot(near[0] - 9, near[1] - 3) <= 2, `on or beside a rug: ${near}`);
  const beside = arrival(map, [3, 3], [link.pts]);
  assert.ok(Math.hypot(beside[0] - 3, beside[1] - 3) <= 2 && (Math.abs(beside[0] - 3) >= 1.05 || Math.abs(beside[1] - 3) >= 1.25), `beside the bed: ${beside}`);
  const mid = lineAt(link.pts, stairLength(link.pts) / 2).p;
  const past = arrival(map, mid, [link.pts]);
  assert.ok(stairSpot(link.pts, past).dist >= 0.7, `not in the hole: ${past}`);
  assert.ok(map.roomAt(arrival(map, [40, 40], [])), "from outside: into a room");
  const full = new FloorMap(b, { ...upper, furniture: [{ ...bed, x: 6, z: 6, w: 12, d: 12 }] });
  assert.ok(full.roomAt(arrival(full, [6, 6], [])), "a floor full of furniture");
});

test("floor up and down in a house without a stair: eased, at once with less motion, and only where a floor is (#769)", () => {
  const floors = [0, 1, 2].map((i) => ({ ...newFloor(`f${i}`, `F${i}`, i * RISE), rooms: [rect(`r${i}`, 0, 0, 8, 6)] }));
  const attic = { ...newFloor("empty", "Empty", 3 * RISE), rooms: [] };
  const b: Building = { ...emptyBuilding(), floors: [floors[2], floors[0], attic, floors[1]] };
  assert.equal(nextFloor(b, floors[2], 1), null, "a floor without a room is none");
  assert.equal(nextFloor(b, floors[1], -1), floors[0]);
  const shown: [string, boolean][] = [];
  const rooms: (string | undefined)[] = [];
  const walk = new WalkCamera(fakeViewer() as never, new FloorMap(b, floors[0]), fakeSurface(), { onRoom: (r) => rooms.push(r?.id), start: { x: 4, z: 3, yaw: 0, pitch: 0 }, onFloor: (f, both) => shown.push([f.id, both]) });
  const w = walk as unknown as { lift: number };
  assert.equal(walk.changeFloor(-1), false);
  assert.equal(walk.changeFloor(1), true);
  assert.equal(walk.floorBy(1), null, "one at a time");
  const height = () => walk.map.floor.elevation + w.lift;
  const speed: number[] = [];
  let y = height();
  for (let i = 0; i < 90; i++) {
    frames(1);
    speed.push(height() - y);
    y = height();
  }
  assert.ok(Math.abs(y - RISE) < 1e-6 && walk.map.floor.id === "f1");
  assert.ok(speed[0] < 0.005 && speed.every((v) => v >= -1e-9 && v < 0.09), "from rest to rest, no jump");
  assert.deepEqual(shown, [["f1", true], ["f1", false]]);
  assert.deepEqual(rooms, ["r0", "r1"]);
  assert.ok(Math.hypot(walk.state.x - 4, walk.state.z - 3) <= 2);
  (globalThis as { matchMedia?: unknown }).matchMedia = () => ({ matches: true });
  walk.changeFloor(1);
  assert.equal(walk.map.floor.id, "f2", "at once");
  assert.deepEqual(shown.at(-1), ["f2", false]);
  delete (globalThis as { matchMedia?: unknown }).matchMedia;
  walk.dispose();
});
