import assert from "node:assert/strict";
import { test } from "node:test";
import type { Floor, Furniture, Vec2 } from "../model.ts";
import { bestRooms, bestSide, frontOf, roomWorth, shotsOf, sidesOf, walledIn, type Seen } from "./shots.ts";
import { outline, type Point } from "./turn.ts";

const box = (x: number, z: number, w: number, d: number): Vec2[] => [[x, z], [x + w, z], [x + w, z + d], [x, z + d]];
let n = 0;
/** A room 10 m apart from the next, with these things in its middle. */
const room = (id: string, w: number, d: number, types: string[], colours = 0) => {
  const x = 10 * n++;
  return {
    room: { id, name: "Ada", points: box(x, 0, w, d) },
    things: types.map((type, i) => ({ id: `${id}${i}`, type, x: x + w / 2, z: d / 2, ...(i < colours ? { colors: { main: `#00000${i}` } } : {}) }) as unknown as Furniture),
  };
};
const LOUNGE = ["pack:a.living:fabric_sofa_3_seater", "coffee_table", "rug", "lamp_floor", "tv_board", "plant"];
const KITCHEN = ["kitchen", "island", "bar_stool", "fridge", "lamp_pendant", "table", "chair"];
const BED = ["bed", "nightstand", "wardrobe", "rug", "lamp_table"];
const floor = (id: string, elevation: number, rooms: ReturnType<typeof room>[], more: object = {}) =>
  ({ id, elevation, height: 2.5, rooms: rooms.map((r) => r.room), furniture: rooms.flatMap((r) => r.things), openings: [], ...more }) as unknown as Floor;
const worth = (r: ReturnType<typeof room>) => roomWorth(r.room as never, r.things).worth;

test("a room is worth a picture for what is in it: never a cupboard, a hall, a toilet, a store or an empty room", () => {
  assert.ok(worth(room("lounge", 5, 4, LOUNGE)) > 0);
  assert.ok(worth(room("bed", 4, 3, BED)) > 0);
  for (const [why, r] of Object.entries({
    small: room("a", 2, 2, LOUNGE),
    hall: room("b", 8, 1.2, LOUNGE),
    toilet: room("c", 3, 3, [...LOUNGE, "toilet"]),
    empty: room("d", 5, 5, []),
    few: room("e", 5, 5, ["sofa", "rug"]),
    "nothing to sit, sleep, cook or work at": room("f", 5, 5, ["rug", "plant", "shelf", "lamp_floor", "radiator", "mirror"]),
    store: room("g", 5, 5, ["desk", "bicycle", "ladder", "pack:a.b:shelving", "pack:a.b:storage_box", "washing_machine", "dryer", "pack:a.b:toolbox"]),
  }))
    assert.equal(worth(r), 0, why);
  assert.ok(worth(room("h", 5, 4, LOUNGE, 4)) > worth(room("i", 5, 4, LOUNGE)), "colour shows");
  assert.ok(worth(room("j", 5, 4, [...LOUNGE, "lamp_table"])) > worth(room("k", 5, 4, [...LOUNGE, "vase"])), "a lamp makes light");
});

test("two or three rooms, of different kinds where the home has them, and not the one on the screen again", () => {
  const f = floor("f", 0, [room("bed1", 4, 4, [...BED, "plant"]), room("bed2", 4, 4, [...BED, "mirror"]), room("lounge", 5, 4, LOUNGE), room("kitchen", 4, 4, KITCHEN), room("wc", 1, 2, ["toilet"])]);
  const ids = (not: string | null) => bestRooms([f], 3, not).map((r) => r.roomId);
  assert.deepEqual([...ids(null)].sort().filter((i) => !i.startsWith("bed")), ["kitchen", "lounge"]);
  assert.equal(ids(null).length, 3);
  assert.ok(!ids("lounge").includes("lounge"));
  assert.deepEqual(bestRooms([floor("g", 0, [room("x", 5, 5, [])])], 3), []);
});

test("the pictures: the screen first, outside by day and at night, the open floor once, the rooms; none twice", () => {
  const floors = [floor("down", 0, [room("lounge", 5, 4, LOUNGE), room("kitchen", 4, 4, KITCHEN)]), floor("up", 2.5, [room("bed", 4, 4, BED)])];
  const see = (s: Partial<Seen>, dark = false) => shotsOf(floors, { floorId: null, roomId: null, explode: false, roof: false, ...s }, dark);
  const all = see({});
  assert.deepEqual(all.map((s) => s.id).slice(0, 4), ["now", "outside|day", "outside|evening", "floor|down"]);
  assert.ok(all.length >= 5 && all.length <= 7);
  assert.equal(new Set(all.map((s) => s.id)).size, all.length);
  assert.equal(all.filter((s) => s.kind === "floor").length, 1, "not every floor");
  assert.ok(all.filter((s) => s.kind === "outside").every((s) => s.closed && s.roof));
  assert.ok(all.every((s) => !s.explode), "floors apart only where the screen had them");
  assert.equal(see({ explode: true })[0]!.explode, true);
  assert.deepEqual([see({ floorId: "up" })[0]!.floorId, see({ floorId: "up" })[3]!.id, see({ floorId: "up" })[3]!.light], ["up", "floor|up", "day"]);
  const inRoom = see({ floorId: "down", roomId: "lounge" });
  assert.equal(inRoom[0]!.roomId, "lounge");
  assert.ok(!inRoom.slice(1).some((s) => s.roomId === "lounge"));
  assert.ok(see({}, true).filter((s) => s.kind === "room").every((s) => s.light === "evening"), "the dark looks live from their lamps");
});

test("the front is the outer door at the path, not the one to the garden or the inner one", () => {
  const door = (id: string, edge: number, type = "door") => ({ id, room_id: "r", edge, offset: 2, width: 0.9, type });
  const base = { id: "f", elevation: 0, height: 2.5, furniture: [], rooms: [{ id: "r", points: box(0, 0, 4, 4) }, { id: "s", points: box(4, 0, 4, 4) }], outdoor: [{ type: "path", points: box(1, 4, 2, 5) }] };
  // edges: 0 back (z 0), 1 to room s, 2 front (z 4), 3 left
  const f = { ...base, openings: [door("back", 0), door("inner", 1), door("front", 2), door("w", 3, "window")] };
  assert.ok(Math.abs(frontOf({ floors: [f] } as never)!) < 1e-6, "the camera stands at +z");
  assert.equal(frontOf({ floors: [{ ...base, openings: [door("inner", 1)] }] } as never), null);
});

test("a room is seen over its outer walls, not over a wall to the next room", () => {
  const near = walledIn({ rooms: [{ id: "a", points: box(0, 0, 4, 4) }, { id: "b", points: box(0, 4.1, 4, 4) }] } as never, "a");
  assert.equal(near(0), 1, "the camera at +z looks over room b");
  assert.equal(near(Math.PI), 0);
  const theta = (walled?: (t: number) => number) => bestSide(() => outline(box(0, 0, 4, 4).flatMap(([x, z]): Point[] => [[x, 0, z], [x, 2.5, z]])), sidesOf({ kind: "room" }, { theta: 0, phi: 0.8 }, null, 1, walled), { aspect: 1, fov: 38 }).theta;
  assert.ok(near(theta(near)) < 0.4 && near(theta()) > near(theta(near)));
});

test("the first picture keeps the direction of the screen in every format; the others choose the side that shows most", () => {
  for (const aspect of [16 / 9, 1, 9 / 16]) assert.ok(sidesOf({ kind: "now" }, { theta: 1.3, phi: 0.75 }, 0, aspect).every((s) => s.theta === 1.3));
  // a long house: a wide picture takes its long side, a tall one its short side
  const pts: Point[] = outline([0, 14].flatMap((x) => [0, 5].flatMap((z) => [0, 5].map((y): Point => [x, y, z]))));
  const at = (aspect: number) => bestSide(() => pts, sidesOf({ kind: "floor" }, { theta: 0, phi: 0.7 }, null, aspect), { aspect, fov: 38 }).theta;
  assert.ok(Math.abs(Math.cos(at(16 / 9))) > 0.7, "wide");
  assert.ok(Math.abs(Math.sin(at(9 / 16))) > 0.7, "tall");
});
