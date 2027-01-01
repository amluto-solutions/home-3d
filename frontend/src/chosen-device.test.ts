// A device chosen from the search, a warning or a list opens its room (#811).
import assert from "node:assert/strict";
import { test } from "node:test";
import { emptyBuilding, newFloor } from "./model.ts";
import { roomClosed, roomTapped, type RoomPlace } from "./room-tap.ts";

const g = globalThis as Record<string, any>;
for (const k of ["VIEWER", "EDITOR", "LOCATE", "ITEMS", "LANG", "PLAN2D", "FUN", "VOICE", "TIMETRAVEL", "CARD_EDITOR", "SETTINGS"]) g[`__FP3D_${k}_HASH__`] = "test";
g.__FP3D_VERSION__ = "0";
const { Fp3dView3d } = await import("./components/view3d.ts");

const square = (id: string, x: number) => ({ id, name: id, points: [[x, 0], [x + 4, 0], [x + 4, 4], [x, 4]] });

function made(at: RoomPlace) {
  const view = new (Fp3dView3d as any)();
  const b = emptyBuilding();
  b.floors = [newFloor("g", "Ground", 0), newFloor("u", "Upper", 3)];
  b.floors[0].rooms = [square("kitchen", 0), square("lounge", 4)] as any;
  b.floors[1].rooms = [square("bedroom", 0)] as any;
  view.building = b;
  view.openFound = view.markThing = () => undefined;
  const flown: unknown[] = [];
  view.viewer = { focus: (...a: unknown[]) => flown.push(a), resetView: () => flown.push("whole") };
  const s = { at };
  const seat = () => ([view.floorId, view.roomId] = [s.at.floorId, s.at.roomId]);
  // the host, as panel.ts and card.ts
  view.fire = (type: string, detail: any) => {
    if (type === "room-tap") s.at = roomTapped(s.at, detail, { floors: true, outdoor: () => false });
    if (type === "floor-tap") s.at = { floorId: detail.floorId, roomId: null, menu: false };
    seat();
  };
  seat();
  return { view, flown, s };
}
const HOUSE: RoomPlace = { floorId: null, roomId: null, menu: false };
const item = (floorId: string, x: number, roomId: string | null = null) => ({ kind: "device", name: "Lamp", where: "", floorId, roomId, entity: "light.x", icon: null, x, z: 1, y: 2 });

test("from the whole house a chosen lamp opens its room; no close flight; closing the room is the whole house again", () => {
  const { view, flown, s } = made(HOUSE);
  view.goTo(item("g", 1, "kitchen"));
  assert.deepEqual([s.at.floorId, s.at.roomId], ["g", "kitchen"]);
  assert.deepEqual(flown, []);
  assert.deepEqual(roomClosed(s.at), HOUSE);
});

test("the room is found by where the device stands when nothing names it", () => {
  const { view, s } = made({ floorId: "g", roomId: null, menu: false });
  view.goTo(item("u", 1));
  assert.deepEqual([s.at.floorId, s.at.roomId], ["u", "bedroom"]);
});

test("in the open room nothing moves; another room takes its place", () => {
  const { view, flown, s } = made({ floorId: "g", roomId: "kitchen", menu: true });
  view.goTo(item("g", 1));
  assert.deepEqual(s.at, { floorId: "g", roomId: "kitchen", menu: true });
  view.goTo(item("g", 5));
  assert.equal(s.at.roomId, "lounge");
  assert.deepEqual(flown, []);
});

test("a device outside every room shows its floor, whole", () => {
  const { view, flown, s } = made(HOUSE);
  view.goTo(item("g", 20));
  assert.deepEqual([s.at.floorId, s.at.roomId], ["g", null]);
  assert.deepEqual(flown, []);
  view.goTo(item("g", 20));
  assert.deepEqual(flown, ["whole"], "on that floor already: the camera shows all of it");
});

test("with a device's controls open, a click on another room goes there; on its own room, outside and on another floor it only closes them", () => {
  const press = (under: unknown, from: RoomPlace = { floorId: "g", roomId: "kitchen", menu: true }, stay = false) => {
    const { view, s } = made(from);
    view.viewer.under = () => under;
    view.whereIs = (id: string) => (id === "light.lounge" ? { floorId: "g", roomId: "lounge" } : { floorId: "g", roomId: "kitchen" });
    view._menu = { entity: "media_player.tv" };
    const at: { x: number; y: number; go?: () => void } = { x: 1, y: 1 };
    view.onBeside(at);
    if (!stay) view._menu = null;
    at.go?.();
    return s.at.roomId;
  };
  assert.equal(press({ floorId: "g", roomId: "lounge" }), "lounge");
  assert.equal(press({ entity: "light.lounge" }), "lounge", "a lamp there is not switched");
  assert.equal(press({ floorId: "g", roomId: "lounge" }, HOUSE), "lounge", "from the whole house too");
  for (const under of [null, { floorId: "g", roomId: null }, { floorId: "g", roomId: "kitchen" }, { floorId: "u", roomId: "bedroom" }, { floorId: "g", roomId: "garden" }]) assert.equal(press(under), "kitchen");
  assert.equal(press({ floorId: "g", roomId: "lounge" }, undefined, true), "kitchen", "a list over the controls closed instead");
});
