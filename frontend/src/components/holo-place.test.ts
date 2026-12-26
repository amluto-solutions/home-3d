import assert from "node:assert/strict";
import { test } from "node:test";
import { besideRoom, fitIn, HoloPlacer, nearDevice, type Box, type PlacedCard } from "./holo-place.ts";

const box = (x: number, y: number, w: number, h: number): Box => ({ x0: x, y0: y, x1: x + w, y1: y + h });
const AREA = box(8, 8, 984, 584);

test("a card is moved in from every edge and off what lies over the view, by the shortest way (#762)", () => {
  assert.deepEqual(fitIn(box(900, 300, 200, 100), AREA, []), box(792, 300, 200, 100));
  assert.deepEqual(fitIn(box(-50, -50, 200, 100), AREA, []), box(8, 8, 200, 100));
  // the line at the bottom: up
  const line = box(300, 540, 400, 60);
  assert.deepEqual(fitIn(box(400, 470, 200, 100), AREA, [line]), box(400, 432, 200, 100));
  // two things side by side: not from one into the other
  const free = fitIn(box(620, 100, 200, 100), AREA, [box(700, 0, 300, 600), box(500, 90, 150, 40)]);
  for (const o of [box(700, 0, 300, 600), box(500, 90, 150, 40)]) assert.ok(free.x1 <= o.x0 || free.x0 >= o.x1 || free.y1 <= o.y0 || free.y0 >= o.y1, JSON.stringify(free));
});

test("in an open room a card hangs beside the room, on the side nearer to its device, and stays there (#803)", () => {
  const room = box(300, 100, 400, 400);
  assert.deepEqual(besideRoom(box(640, 200, 200, 100), room, AREA), { left: 708, side: "r" });
  assert.deepEqual(besideRoom(box(340, 200, 200, 100), room, AREA), { left: 92, side: "l" });
  assert.deepEqual(besideRoom(box(640, 200, 200, 100), room, AREA, "l"), { left: 92, side: "l" }, "it keeps its side while the house turns");
  assert.equal(besideRoom(box(340, 20, 200, 60), room, AREA), null, "one above the room is not in the way");
  assert.deepEqual(besideRoom(box(640, 200, 200, 100), room, AREA, undefined, [box(800, 0, 200, 600)]), { left: 92, side: "l" }, "a panel lies on the right side");
  // no space on either side: the edge with more of it
  assert.deepEqual(besideRoom(box(340, 200, 200, 100), box(150, 100, 700, 400), AREA), { left: 792, side: "r" });
  assert.deepEqual(besideRoom(box(640, 200, 200, 100), box(300, 100, 690, 400), AREA), { left: 92, side: "l" });
});

test("the card of a TV or a speaker hangs close to its device, over no other card or button, whole on a narrow screen (#830)", () => {
  const gap = (b: Box, x: number, y: number) => Math.hypot(Math.max(b.x0 - x, 0, x - b.x1), Math.max(b.y0 - y, 0, y - b.y1));
  // above it where there is room
  assert.deepEqual(nearDevice({ x: 500, y: 300 }, 200, 100, AREA, [])!.box, box(400, 184, 200, 100));
  // a phone 370 px wide: it slides along the edge
  const phone = box(8, 8, 354, 700);
  for (const x of [10, 60, 185, 350]) for (const y of [20, 300, 690]) {
    const n = nearDevice({ x, y }, 256, 130, phone, [])!;
    assert.ok(n.box.x0 >= 8 && n.box.x1 <= 362 && n.box.y0 >= 8 && n.box.y1 <= 708, JSON.stringify(n));
    assert.ok(gap(n.box, x, y) <= 60, `${gap(n.box, x, y)}`);
  }
  // something lies above: beside it; it keeps that side when the place above is free again
  const beside = nearDevice({ x: 500, y: 300 }, 200, 100, AREA, [box(300, 100, 400, 150)])!;
  assert.ok(beside.box.x0 >= 516 || beside.box.x1 <= 484);
  assert.equal(nearDevice({ x: 505, y: 300 }, 200, 100, AREA, [], [], beside.way)!.way, beside.way);
  // rather not over the device of another sticker
  const n = nearDevice({ x: 500, y: 300 }, 200, 100, AREA, [], [{ x: 500, y: 230 }])!;
  assert.ok(!(n.box.x0 < 500 && n.box.x1 > 500 && n.box.y0 < 230 && n.box.y1 > 230));
  assert.equal(nearDevice({ x: 500, y: 300 }, 200, 100, AREA, [AREA]), null);
});

/** A stage of 1000 x 600 with cards of the given sizes; `reads` counts how often a card's size was read. */
function stage(cards: { key: string; w: number; h: number; tag?: boolean }[]) {
  let reads = 0;
  const attr = () => {
    const a: Record<string, string> = {};
    return { a, setAttribute: (k: string, v: string) => (a[k] = v) };
  };
  const els = cards.map((c, i) => ({
    hidden: true,
    dataset: { holo: String(i) },
    get offsetWidth() {
      reads++;
      return c.w;
    },
    get offsetHeight() {
      return c.h;
    },
    style: { transform: "", getPropertyValue: () => "", setProperty: () => undefined },
    classList: { contains: () => false, toggle: () => undefined, add: () => undefined, remove: () => undefined },
  }));
  const links = cards.map((_, i) => ({ dataset: { holo: String(i) }, line: attr(), dot: attr(), get firstElementChild() { return this.line; }, get lastElementChild() { return this.dot; }, hasAttribute: () => false, toggleAttribute: () => undefined }));
  const over: Box[] = [];
  const frames: number[] = [];
  const rect = (b: Box) => ({ left: b.x0, top: b.y0, right: b.x1, bottom: b.y1, width: b.x1 - b.x0, height: b.y1 - b.y0 });
  const root = {
    querySelector: () => ({ offsetWidth: 1000, getBoundingClientRect: () => rect(box(0, 0, 1000, 600)) }),
    querySelectorAll: (q: string) => (q.includes("link") ? links : els),
  };
  const placer = new HoloPlacer({
    root: () => root as unknown as ParentNode,
    cards: () => cards.map((c): PlacedCard => ({ key: c.key, tag: !!c.tag, sign: false, off: false })),
    over: () => over.map((b) => ({ getBoundingClientRect: () => rect(b) }) as unknown as Element),
    top: () => 0,
    frame: () => void frames.push(1),
  });
  const at = (i: number) => {
    const m = /translate\((-?[\d.]+)px, (-?[\d.]+)px\) scale\(([\d.-]+)\)/.exec(els[i].style.transform)!;
    const [x, y, s] = [Number(m[1]), Number(m[2]), Number(m[3])];
    return { x, y, s, x1: x + cards[i].w * s, y1: y + cards[i].h * s };
  };
  /** One frame of the viewer: where every card's device is. Scale 1.25 draws a card at its own size. */
  const frame = (...p: [number, number][]) => p.forEach(([x, y], i) => placer.anchor(i, p.length, x, y, true, 1.25));
  return { placer, frame, at, over, cards, els, frames, links, reads: () => reads };
}

test("a card hangs right of its device and is never mirrored, from whichever side the house is seen (#758)", () => {
  const s = stage([{ key: "a", w: 200, h: 100 }]);
  for (let x = 100; x <= 700; x += 20) {
    s.frame([x, 400]);
    assert.equal(s.at(0).x, x + 34);
    assert.equal(s.at(0).s, 1);
  }
  // at the right edge it slides in and stays readable
  s.frame([960, 400]);
  assert.equal(s.at(0).x, 792);
  assert.equal(s.at(0).s, 1);
});

test("a card that grows, or another that comes, leaves it where it is; it grows down from its upper left corner (#762)", () => {
  const s = stage([{ key: "a", w: 200, h: 100 }, { key: "b", w: 200, h: 100 }]);
  s.frame([200, 300], [600, 300]);
  const was = s.at(0);
  // the solar card shows its details: 80 px taller
  s.cards[0].h = 180;
  s.cards[1].w = 260;
  s.placer["sizes"] = new WeakMap();
  s.frame([200, 300], [600, 300]);
  assert.deepEqual([s.at(0).x, s.at(0).y], [was.x, was.y]);
  assert.equal(s.at(0).y1, was.y1 + 80);
  // too tall for the space under it: it moves in, no further than it must
  s.cards[0].h = 480;
  s.placer["sizes"] = new WeakMap();
  s.frame([200, 300], [600, 300]);
  assert.equal(s.at(0).y1, 592);
});

test("a card that gets smaller stays where it is, also beside the household's list (#762)", () => {
  const s = stage([{ key: "a", w: 240, h: 170 }]);
  s.over.push(box(700, 0, 300, 150));
  s.frame([560, 330]);
  const was = s.at(0);
  assert.ok(was.y > 150, JSON.stringify(was));
  // small enough now to fit left of the list, higher up: it does not go there
  Object.assign(s.cards[0], { w: 100, h: 60 });
  s.placer.hold("a");
  (s.placer as unknown as { sizes: WeakMap<object, unknown> }).sizes = new WeakMap();
  s.frame([560, 330]);
  assert.deepEqual([s.at(0).x, s.at(0).y], [was.x, was.y]);
  s.placer.hold(null);
  s.frame([560, 330]);
  assert.deepEqual([s.at(0).x, s.at(0).y], [was.x, was.y]);
  // neither a longer word in the list nor the list that goes sends it off
  const place = s.placer as unknown as { measure(now: boolean): boolean };
  s.over[0] = box(690, 0, 310, 150);
  assert.ok(place.measure(true));
  s.frame([560, 330]);
  assert.deepEqual([s.at(0).x, s.at(0).y], [was.x, was.y]);
  const list = s.over.pop()!;
  place.measure(true);
  s.frame([560, 330]);
  assert.deepEqual([s.at(0).x, s.at(0).y], [was.x, was.y]);
  s.over.push(list);
  Object.assign(s.cards[0], { w: 240, h: 170 });
  (s.placer as unknown as { sizes: WeakMap<object, unknown> }).sizes = new WeakMap();
  place.measure(true);
  s.frame([560, 330]);
  assert.deepEqual([s.at(0).x, s.at(0).y], [was.x, was.y]);
  Object.assign(s.cards[0], { w: 100, h: 60 });
  (s.placer as unknown as { sizes: WeakMap<object, unknown> }).sizes = new WeakMap();
  s.frame([560, 330]);
  // bigger again: from there
  Object.assign(s.cards[0], { w: 240, h: 170 });
  (s.placer as unknown as { sizes: WeakMap<object, unknown> }).sizes = new WeakMap();
  s.frame([560, 330]);
  assert.deepEqual([s.at(0).x, s.at(0).y], [was.x, was.y]);
});

test("a card at the bottom edge moves in to grow and goes back when it gets smaller (#762)", () => {
  const s = stage([{ key: "a", w: 200, h: 100 }]);
  const size = (h: number) => {
    s.cards[0].h = h;
    (s.placer as unknown as { sizes: WeakMap<object, unknown> }).sizes = new WeakMap();
  };
  s.frame([300, 600]);
  const was = s.at(0);
  size(300);
  // the camera may still settle by a pixel
  s.frame([300, 601]);
  assert.ok(s.at(0).y < was.y && s.at(0).y1 <= 592, JSON.stringify(s.at(0)));
  size(60);
  s.frame([300, 601]);
  assert.ok(Math.abs(s.at(0).y - was.y) <= 2, JSON.stringify(s.at(0)));
});

test("a camera that still settles by a pixel sends no card back in one jump; the turning house brings it back (#762)", () => {
  const s = stage([{ key: "a", w: 240, h: 170 }]);
  s.over.push(box(700, 0, 300, 150));
  s.frame([560, 330]);
  Object.assign(s.cards[0], { w: 100, h: 60 });
  (s.placer as unknown as { sizes: WeakMap<object, unknown> }).sizes = new WeakMap();
  let was = s.at(0);
  let far = 0;
  // to the left, a pixel at a time
  for (let x = 559; x > 300; x--) {
    s.frame([x, 330]);
    const now = s.at(0);
    far = Math.max(far, Math.abs(now.x - was.x) + Math.abs(now.y - was.y));
    was = now;
  }
  assert.ok(far <= 4, `a jump of ${far}`);
  // and it is back at its own corner
  assert.equal(s.at(0).x, 301 + 34);
  assert.equal(s.at(0).y, 330 - 46 - 170);
});

test("a card let go after the house turned under it stays, also with the next small move (#762)", () => {
  const s = stage([{ key: "a", w: 200, h: 100 }]);
  s.frame([300, 300]);
  const was = s.at(0);
  s.placer.hold("a");
  s.frame([500, 360]);
  s.placer.hold(null);
  s.frame([501, 360]);
  assert.ok(Math.abs(s.at(0).x - was.x) + Math.abs(s.at(0).y - was.y) <= 3, JSON.stringify(s.at(0)));
  for (let x = 500; x > 300; x--) s.frame([x, 360]);
  assert.equal(s.at(0).x, 301 + 34);
});

test("the card in use does not move, not even with the house; the others go round it (#762)", () => {
  const s = stage([{ key: "a", w: 200, h: 100 }, { key: "b", w: 200, h: 100 }]);
  s.frame([200, 300], [600, 300]);
  const was = s.at(0);
  s.placer.hold("a");
  for (let k = 1; k <= 20; k++) s.frame([200 + k * 9, 300], [600 - k * 15, 300]);
  assert.deepEqual(s.at(0), was);
  const b = s.at(1);
  assert.ok(b.y1 <= was.y || b.y >= was.y1 || b.x >= was.x1 || b.x1 <= was.x, "the other card is not over it");
  // let go, it still does not move by itself; it hangs on its device again as the house turns on
  s.placer.hold(null);
  assert.deepEqual(s.at(0), was);
  s.frame([382, 300], [300, 300]);
  assert.ok(Math.abs(s.at(0).x - was.x) <= 4);
  for (let x = 382; x <= 582; x += 10) s.frame([x, 300], [300, 300]);
  assert.equal(s.at(0).x, 582 + 34);
});

test("two cards over one place: one of them takes a step, and keeps it while the house turns (#762)", () => {
  const s = stage([{ key: "a", w: 200, h: 100 }, { key: "b", w: 200, h: 100 }]);
  s.frame([400, 300], [400, 310]);
  const step = s.at(1).y - s.at(0).y;
  assert.ok(Math.abs(step) >= 104, `apart: ${step}`);
  for (let k = 1; k < 12; k++) {
    s.frame([400 + k * 3, 300], [400 + k * 3, 310]);
    assert.equal(s.at(1).y - s.at(0).y, step);
  }
});

test("a step taken far away does not grow as one comes nearer (#762)", () => {
  const s = stage([{ key: "bin", w: 120, h: 46, tag: true }, { key: "a", w: 200, h: 200 }]);
  const from = (k: number, b: [number, number], x = 400) => {
    s.placer.anchor(0, 2, ...b, true, 0.75);
    s.placer.anchor(1, 2, x, 400, true, 1.25 * k);
  };
  // far away the bin's tag lies where the card belongs, near by it is well below
  from(0.2, [420, 395]);
  assert.ok(Math.abs(s.at(1).y - (400 - 246 * 0.2)) > 5, "a step");
  from(1, [440, 460]);
  assert.equal(s.at(1).y, 400 - 246);
  // its place was taken for a moment as the camera flew by; six pixels of room are enough to come back
  from(1, [440, 300], 410);
  assert.ok(Math.abs(s.at(1).y - 154) > 60, "a far step");
  from(1, [440, 354 + 27.6 + 6], 400);
  assert.equal(s.at(1).y, 154);
});

test("a grown card over its neighbour stays while the camera settles by a pixel, and makes room as the house turns (#762)", () => {
  const s = stage([{ key: "b", w: 200, h: 100 }, { key: "a", w: 200, h: 100 }]);
  s.frame([400, 420], [400, 300]);
  const was = s.at(1);
  s.cards[1].h = 200;
  (s.placer as unknown as { sizes: WeakMap<object, unknown> }).sizes = new WeakMap();
  s.frame([400, 421], [400, 301]);
  assert.ok(Math.abs(s.at(1).y - was.y) <= 1, JSON.stringify(s.at(1)));
  for (let k = 1; k < 4; k++) s.frame([400 + k * 4, 421], [400 + k * 4, 301]);
  assert.ok(s.at(1).y1 <= s.at(0).y || s.at(1).y >= s.at(0).y1, "clear of each other");
});

test("what lies over the view is kept free, and a card taller than the view is drawn smaller (#762)", () => {
  const s = stage([{ key: "a", w: 200, h: 700 }]);
  s.over.push(box(700, 0, 300, 600));
  s.frame([600, 300]);
  const a = s.at(0);
  assert.ok(a.x1 <= 700, `right ${a.x1}`);
  assert.ok(a.y >= 8 && a.y1 <= 592.5, `${a.y} to ${a.y1}`);
  assert.ok(a.s < 1);
});

test("a card's size is read once, not in every frame (run 6 speed)", () => {
  const s = stage([{ key: "a", w: 200, h: 100 }, { key: "b", w: 200, h: 100 }]);
  for (let k = 0; k < 30; k++) s.frame([200 + k, 300], [600, 300]);
  assert.ok(s.reads() <= 2, `${s.reads()} reads`);
});

test("a tag is whole while its bin is in sight and leaves the view with it, without a jump", () => {
  const s = stage([{ key: "bin", w: 80, h: 20, tag: true }]);
  s.frame([500, 300]);
  assert.equal(s.at(0).x, 460);
  s.frame([980, 300]);
  assert.equal(s.at(0).x1, 992);
  s.frame([993, 300]);
  assert.equal(s.at(0).x1, 993);
  s.frame([1100, 300]);
  assert.equal(s.at(0).x1, 1100);
});

test("cards and anchors of different lists are not mixed: nothing is placed until the viewer's next frame", () => {
  const s = stage([{ key: "a", w: 200, h: 100 }, { key: "b", w: 200, h: 100 }]);
  s.frame([200, 300], [600, 300]);
  const was = s.at(0);
  s.cards.reverse();
  s.placer.hold("a");
  s.placer.hold(null);
  assert.deepEqual(s.at(0), was);
});

test("a card that comes or goes: the others keep their places in the same update, without a blink (#762)", () => {
  const s = stage([{ key: "a", w: 200, h: 100 }, { key: "b", w: 200, h: 100 }]);
  s.frame([200, 300], [600, 300]);
  const a = s.at(0);
  const b = s.at(1);
  // the elements stay, each shows another card now
  s.cards.reverse();
  s.placer.drawn();
  assert.deepEqual(s.at(0), b);
  assert.deepEqual(s.at(1), a);
  assert.ok(!s.els[0].hidden && !s.els[1].hidden);
  // a new one waits for the viewer's word on its place
  s.cards[0] = { key: "c", w: 200, h: 100 };
  s.placer.drawn();
  assert.ok(s.els[0].hidden && !s.els[1].hidden);
  assert.equal(s.frames.length, 2);
  s.placer.drawn();
  assert.equal(s.frames.length, 2, "no frame for an update that changes no card");
  assert.deepEqual(s.at(1), a);
  s.placer.dispose();
});
