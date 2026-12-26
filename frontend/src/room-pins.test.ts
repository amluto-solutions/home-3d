import assert from "node:assert/strict";
import { test } from "node:test";
import { outline, placeRoomPins, type RoomPin, type RoomPlaces } from "./room-pins.ts";

const AREA = { x0: 8, y0: 8, x1: 352, y1: 620 };
const pin = (key: string, x: number, y: number, rank = 1, w = 90): RoomPin => ({ key, x, y, w, h: 38, rank });
const box = (p: RoomPin, at: { x: number; y: number; word: boolean }) => ({ x0: at.x - (at.word ? p.w : p.h) / 2, x1: at.x + (at.word ? p.w : p.h) / 2, y0: at.y - p.h / 2, y1: at.y + p.h / 2 });
const hit = (a: ReturnType<typeof box>, b: typeof AREA) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;

/** No icon covers another, a card or a button, and every one is whole on the screen. */
function clean(pins: RoomPin[], places: RoomPlaces, over: (typeof AREA)[] = []) {
  const boxes = pins.filter((p) => places.has(p.key)).map((p) => box(p, places.get(p.key)!));
  boxes.forEach((b, i) => {
    assert.ok(b.x0 >= AREA.x0 && b.x1 <= AREA.x1 && b.y0 >= AREA.y0 && b.y1 <= AREA.y1, "on the screen");
    for (const o of over) assert.ok(!hit(b, o), "off what lies on the stage");
    for (const o of boxes.slice(i + 1)) assert.ok(!hit(b, o), "off each other");
  });
}

test("an icon with space round it stands on its device, with its word (#802)", () => {
  const p = pin("a", 180, 300);
  assert.deepEqual(placeRoomPins([p], AREA, [], new Map()).get("a"), { x: 180, y: 300, word: true, dx: 0, dy: 0 });
});

test("twenty devices of one room on a 360 px phone: none covers another or a card, none runs off the screen", () => {
  const pins = Array.from({ length: 20 }, (_, i) => pin(`d${i}`, 40 + ((i * 53) % 300), 200 + ((i * 37) % 220), i % 3, 60 + ((i * 31) % 90)));
  const over = [
    { x0: 8, y0: 60, x1: 200, y1: 190 },
    { x0: 60, y0: 560, x1: 300, y1: 612 },
  ];
  const places = placeRoomPins(pins, AREA, over, new Map());
  clean(pins, places, over);
  assert.equal(places.size, 20);
});

test("where there is no space for the word the icon shows alone, the less important first", () => {
  const pins = Array.from({ length: 60 }, (_, i) => pin(`d${i}`, 180, 300, i === 59 ? 3 : 1));
  const places = placeRoomPins(pins, AREA, [], new Map());
  clean(pins, places);
  assert.deepEqual(places.get("d59"), { x: 180, y: 300, word: true, dx: 0, dy: 0 });
  assert.ok([...places.values()].some((p) => !p.word));
});

test("an icon at the edge is pushed in whole; one whose device is far outside has none", () => {
  const near = pin("near", 356, 300);
  const places = placeRoomPins([near, pin("far", 480, 300)], AREA, [], new Map());
  clean([near], places);
  assert.equal(places.has("far"), false);
});

test("while the view turns an icon keeps the step it has taken", () => {
  const at = (x: number) => [pin("a", x, 300, 2), pin("b", x + 10, 300)];
  let had = placeRoomPins(at(150), AREA, [], new Map());
  const step = had.get("b")!;
  for (let x = 151; x < 190; x++) {
    had = placeRoomPins(at(x), AREA, [], had);
    assert.deepEqual([had.get("b")!.dx, had.get("b")!.dy], [step.dx, step.dy], `at ${x}`);
  }
});

test("the number of lamps never stands without its number: it steps further, or waits", () => {
  const p = { ...pin("lights:r", 180, 300, 1, 70), whole: true };
  const wall = { x0: 60, y0: 180, x1: 300, y1: 420 };
  const at = placeRoomPins([p], AREA, [wall], new Map()).get(p.key)!;
  assert.equal(at.word, true);
  clean([p], new Map([[p.key, at]]), [wall]);
  assert.equal(placeRoomPins([p], AREA, [AREA], new Map()).size, 0);
});

test("a sticker stands at its device or in the room, never in the empty space round it (#831)", () => {
  const room = outline([[200, 200], [400, 200], [400, 400], [200, 400], [300, 300]]);
  assert.equal(room.length, 4);
  // eight devices in one corner of the room: without the outline some went out into the air
  const pins = Array.from({ length: 8 }, (_, i) => ({ key: `k${i}`, x: 205, y: 205, w: 90, h: 44, rank: 8 - i }));
  const area = { x0: 0, y0: 0, x1: 800, y1: 800 };
  const out = placeRoomPins(pins, area, [], new Map(), room);
  assert.ok(out.size >= 6, String(out.size));
  const away = (o: ReturnType<typeof placeRoomPins>) =>
    [...o.values()].filter((p) => {
      const w = p.word ? 45 : 22;
      return !(p.x + w > 200 && p.x - w < 400 && p.y > 200 && p.y < 400) && !(Math.abs(p.x - 205) <= w + 12 && Math.abs(p.y - 205) <= 34);
    }).length;
  assert.equal(away(out), 0);
  assert.ok(away(placeRoomPins(pins, area, [], new Map())) > 0);
});
