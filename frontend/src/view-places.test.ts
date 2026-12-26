// Where the things over the panel's picture stand (#820): no two on each other, nothing outside what is free.
import assert from "node:assert/strict";
import { test } from "node:test";
import { besideSheet, type Box, cornersFrom, lineDown, listSpan, placePart, type Stage, stripRoom } from "./view-places.ts";

const stage = (w: number, h: number, o: Partial<Stage> = {}): Stage => ({ w, h, top: 0, bottom: 78, left: 0, right: 0, ...o });
const over = (a: Box, b: Box) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

test("a part takes its own corner, moves past what stands there, and turns to another corner when that is nearer", () => {
  const s = stage(750, 746);
  assert.deepEqual(placePart(s, [], 230, 56, ["br"]), { corner: "br", x: 12, y: 86, box: { left: 508, right: 738, top: 604, bottom: 660 } });
  const clock = placePart(s, [], 230, 56, ["br"])!.box;
  const mesh = placePart(s, [clock], 90, 36, cornersFrom("br"))!;
  assert.equal(mesh.corner, "br");
  assert.equal(mesh.y, 150, "right above the clock");
  assert.equal(placePart(s, [clock, { left: 640, right: 738, top: 500, bottom: 604 }], 90, 36, cornersFrom("br"))!.corner, "bl", "a tall stack: the other side");
  assert.equal(placePart(stage(300, 120), [{ left: 0, right: 300, top: 0, bottom: 60 }], 200, 50, cornersFrom("br")), null, "nowhere");
});

test("beside a sheet the house takes all that is left, and keeps its size where that is little", () => {
  assert.deepEqual(besideSheet(750, { left: 156, right: 0 }, { left: 0, right: 415 }), { left: 0, right: 415 });
  assert.deepEqual(besideSheet(660, { left: 156, right: 0 }, { left: 0, right: 415 }), { left: 0, right: 415, wide: 504 });
});

test("the room's row and the clock share a line only when both fit", () => {
  const s = stage(750, 746);
  const clock = { left: 508, right: 738, top: 604, bottom: 660 };
  assert.deepEqual(stripRoom(stage(1280, 720), 420, { left: 1038, right: 1268, top: 0, bottom: 0 }), { left: 0, right: 0 }, "in the middle, clear of it");
  assert.deepEqual(stripRoom(s, 420, clock), { left: 0, right: 250 }, "in what is left");
  assert.equal(stripRoom(s, 520, clock), null, "the clock has to go");
  assert.deepEqual(stripRoom(s, 420, { left: 12, right: 242, top: 0, bottom: 0 }), { left: 250, right: 0 }, "a clock at the left");
});

test("the floors stand in the middle of their side, lower when the scale needs the room, never over the bar", () => {
  const corner = { left: 12, right: 280, top: 10, bottom: 66 };
  assert.deepEqual(listSpan(stage(750, 746), [corner], 12, 180, 250), { mid: 334, max: 586 });
  const low = listSpan(stage(844, 390), [corner], 12, 180, 250);
  assert.equal(low.max, 230);
  assert.deepEqual([low.mid - 115, low.mid + 115], [74, 304], "all there is between the scale and the bar; it scrolls");
  assert.equal(listSpan(stage(750, 746), [{ left: 500, right: 738, top: 10, bottom: 400 }], 12, 180, 250).max, 652, "what stands elsewhere does not count");
});

test("a warning goes below what stands at the top", () => {
  const row = { left: 200, right: 550, top: 10, bottom: 60 };
  const corner = { left: 12, right: 280, top: 10, bottom: 66 };
  assert.equal(lineDown(row, []), 0);
  assert.equal(lineDown(row, [corner]), 64);
  assert.equal(lineDown(row, [corner, { left: 500, right: 738, top: 70, bottom: 126 }]), 124, "and below the next");
});

test("at every size the scale, the clock, the row and the maps' buttons are clear of each other", () => {
  for (let w = 360; w <= 1440; w += 20)
    for (const h of [330, 560, 746, 860])
      for (const need of [0, 180, 300, 420, 560])
        for (const own of ["tr", "br", "bl"] as const) {
          const s = stage(w, h, { top: w <= 600 ? 78 : 0 });
          const all: Box[] = [{ left: 12, right: 200, top: s.top + 10, bottom: s.top + 66 }];
          let clock = placePart(s, all, 150, 56, [own, "tr", "bl"]);
          let row = { left: 0, right: 0 };
          if (clock && need) {
            const r = clock.corner[0] === "b" ? stripRoom(s, Math.min(need, w), clock.box) : null;
            if (r) row = r;
            else clock = placePart(s, [...all, { left: 0, right: w, top: h - s.bottom - 64, bottom: h - s.bottom - 10 }], 150, 56, ["tr"]);
          }
          if (clock) all.push(clock.box);
          if (need) {
            const n = Math.min(need, w - row.left - row.right);
            const mid = (row.left + w - row.right) / 2;
            all.push({ left: mid - n / 2, right: mid + n / 2, top: h - s.bottom - 64, bottom: h - s.bottom - 10 });
          }
          for (let k = 0; k < 2; k++) {
            const dock = placePart(s, all, 90, 40, cornersFrom("br"));
            if (dock) all.push(dock.box);
          }
          all.forEach((a, i) => {
            assert.ok(a.left >= 0 && a.right <= w && a.bottom <= h - s.bottom, `${w}x${h} ${need} ${own}: inside`);
            for (const b of all.slice(i + 1)) assert.ok(!over(a, b), `${w}x${h} ${need} ${own}: ${JSON.stringify([a, b])}`);
          });
        }
});

test("fractions of a pixel never keep a part moving for ever: what was moved clear is clear", () => {
  let seed = 7;
  const next = (n: number) => ((seed = (seed * 16807) % 2147483647) / 2147483647) * n;
  for (let i = 0; i < 20000; i++) {
    const s = stage(400 + next(900), 600 + next(300), { bottom: next(90), top: next(60) });
    const boxes: Box[] = Array.from({ length: 3 }, () => {
      const left = next(300);
      const top = next(560);
      return { left, right: left + 40 + next(200), top, bottom: top + 20 + next(60) };
    });
    placePart(s, boxes, 90.3, 40.7, cornersFrom("br"));
    assert.ok(lineDown({ left: 20, right: 380, top: next(40), bottom: 60 + next(10) }, boxes) >= 0);
  }
});
