import assert from "node:assert/strict";
import { test } from "node:test";
import { HouseLeft, keepTapClick, roomClosed, roomNamed, roomTapped, sameTap, type RoomPlace } from "./room-tap.ts";

const host = { floors: true, outdoor: (id: string) => id === "garden" };
const at = (floorId: string | null, roomId: string | null, menu = false): RoomPlace => ({ floorId, roomId, menu });
const tap = (from: RoomPlace, floorId: string, roomId: string | null, double = false) => roomTapped(from, { floorId, roomId, tap: true, double }, host);

test("one tap opens a room, a second one its menu, a third one shuts the menu (#803)", () => {
  assert.deepEqual(tap(at("g", null), "g", "lounge"), at("g", "lounge"));
  assert.deepEqual(tap(at("g", "lounge"), "g", "lounge"), at("g", "lounge", true));
  assert.deepEqual(tap(at("g", "lounge", true), "g", "lounge"), at("g", "lounge"));
});

test("a double tap goes straight to the menu, also when its first tap opened the room", () => {
  assert.deepEqual(tap(at("g", null), "g", "lounge", true), at("g", "lounge", true));
  assert.deepEqual(tap(at("g", "lounge"), "g", "lounge", true), at("g", "lounge", true));
});

test("a tap beside every room closes the open one: the road, the garden, a floor below", () => {
  const open = at("g", "lounge");
  for (const [floor, room] of [["g", null], ["g", "garden"], ["cellar", "store"], ["", null]] as const) assert.deepEqual(tap(open, floor, room), at("g", null), `${floor} ${room}`);
  assert.deepEqual(tap(at("g", "garden"), "g", "lounge"), at("g", "lounge"), "from the garden into the house");
  assert.deepEqual(tap(open, "g", "kitchen"), at("g", "kitchen"), "the room next to it opens");
});

test("with the menu of the room open, a tap beside the room closes the menu alone; the next one the room (#836)", () => {
  const open = { ...at("g", "lounge", true), house: true as const };
  for (const [floor, room] of [["g", null], ["g", "garden"], ["cellar", "store"], ["", null]] as const) {
    const menu = tap(open, floor, room);
    assert.deepEqual(menu, { ...at("g", "lounge"), house: true }, `${floor} ${room}`);
    assert.deepEqual(tap(menu, floor, room), at(null, null), "and then what was there before");
  }
});

test("from the whole house a tap opens the room at once, and closing it shows the house again", () => {
  const lounge = tap(at(null, null), "g", "lounge");
  assert.deepEqual(lounge, { ...at("g", "lounge"), house: true });
  const menu = tap(lounge, "g", "lounge");
  assert.deepEqual(menu, { ...at("g", "lounge", true), house: true });
  assert.deepEqual(roomClosed(menu), at(null, null));
  assert.deepEqual(tap(lounge, "g", null), at(null, null), "a tap beside it does the same");
  assert.deepEqual(roomClosed(tap(lounge, "g", "kitchen")), at(null, null), "also from the room next to it");
  assert.deepEqual(roomClosed(roomNamed(lounge, "up", "bed")), at(null, null));
  assert.deepEqual(roomClosed(at("g", "lounge")), at("g", null), "opened from its floor: back to the floor");
  assert.deepEqual(tap(at(null, null), "g", "lounge", true), { ...at("g", "lounge", true), house: true }, "a double tap");
});

test("from the whole house a roof or an outer wall opens its floor; nothing happens beside the house", () => {
  assert.deepEqual(tap(at(null, null), "g", null), at("g", null));
  assert.deepEqual(roomTapped(at(null, null), { floorId: "g", roomId: "lounge", tap: true }, { ...host, floors: false }), { ...at(null, "lounge"), house: true });
  assert.deepEqual(tap(at(null, null), "", null), at(null, null));
  assert.deepEqual(tap(at("g", null), "g", null), at("g", null));
});

test("the search or a tour goes to a room and leaves its menu as it is; the name in the bar opens it", () => {
  assert.deepEqual(roomTapped(at("g", "lounge", true), { floorId: "g", roomId: "lounge" }, host), at("g", "lounge", true));
  assert.deepEqual(roomTapped(at("g", "lounge", true), { floorId: "up", roomId: "bed" }, host), at("up", "bed"));
  assert.deepEqual(roomTapped(at("g", "lounge", true), { floorId: "g", roomId: null }, host), at("g", null));
  assert.deepEqual(roomNamed(at("g", null), "g", "lounge"), at("g", "lounge"));
  assert.deepEqual(roomNamed(at("g", "lounge"), "g", "lounge"), at("g", "lounge", true));
});

test("the click after a finger's tap does not press what the tap has just opened under the finger", () => {
  const on = (list: Record<string, (e: any) => void>) => ({ addEventListener: (k: string, f: (e: any) => void) => void (list[k] = f), removeEventListener: (k: string) => void delete list[k] });
  const stage: Record<string, (e: any) => void> = {};
  const win: Record<string, (e: any) => void> = {};
  keepTapClick(on(stage) as never, on(win) as never);
  const canvas = { closest: () => canvas };
  const click = (target: unknown) => {
    let stopped = false;
    win.click?.({ composedPath: () => [target], stopPropagation: () => (stopped = true), preventDefault: () => undefined });
    return stopped;
  };
  stage.pointerup({ pointerType: "touch", target: canvas });
  assert.equal(click("a switch in the sheet"), true);
  assert.equal(click("the same switch, pressed on purpose"), false);
  stage.pointerup({ pointerType: "touch", target: canvas });
  assert.equal(click(canvas), false, "the picture's own click passes");
  stage.pointerup({ pointerType: "mouse", target: canvas });
  assert.equal(win.click, undefined, "a mouse's click belongs to what it pressed");
  stage.pointerup({ pointerType: "touch", target: { closest: () => null } });
  assert.equal(win.click, undefined, "a button over the picture");
});

test("the second tap on the same spot, soon or before the camera has arrived, is meant for the room of the first", () => {
  const first = { x: 300, y: 500, t: 1000 };
  assert.equal(sameTap(first, { x: 318, y: 490, t: 2000 }, false), true, "soon");
  assert.equal(sameTap(first, { x: 300, y: 500, t: 9000 }, false), false, "later one looks again");
  assert.equal(sameTap(first, { x: 300, y: 500, t: 9000 }, true), true, "a slow device: the camera still flies");
  assert.equal(sameTap(first, { x: 345, y: 500, t: 1500 }, true), false, "elsewhere");
});

test("closing a room goes back to the whole house, also when the list of rooms, the search or a jump opened it", () => {
  assert.deepEqual(roomClosed(roomNamed(at(null, null), "g", "lounge")), at(null, null), "the list of rooms");
  assert.deepEqual(roomClosed(roomTapped(at(null, null), { floorId: "g", roomId: "lounge" }, host)), at(null, null), "the search");
  assert.deepEqual(roomClosed(roomNamed(at("g", null), "g", "lounge")), at("g", null), "from a floor: the floor");
  const left = new HouseLeft();
  const jump = { floorId: "g", roomId: "lounge" };
  left.floor(null, "g", 100);
  assert.deepEqual(roomClosed(roomTapped(left.place(at("g", null), jump, 160), jump, host)), at(null, null), "the floor first, then the room");
  assert.deepEqual(left.place(at("g", null), { ...jump, tap: true }, 160), at("g", null), "a tap is a step of its own");
  assert.deepEqual(left.place(at("g", null), jump, 9000), at("g", null));
  left.floor("up", "g", 100);
  assert.deepEqual(left.place(at("g", null), jump, 160), at("g", null), "from another floor");
});
