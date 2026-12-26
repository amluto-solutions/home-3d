import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { mayPull, restAt, speedOf } from "./sheet-pull.ts";

test("let go, a panel goes to the nearest rest, and a flick carries it further", () => {
  assert.equal(restAt([0, 400], 300, 0), 400, "a short pull springs back");
  assert.equal(restAt([0, 400], 150, 0), 0, "past half it goes");
  assert.equal(restAt([0, 400], 340, 0.7), 0, "a flick shuts it from anywhere");
  assert.equal(restAt([0, 400], 150, -0.7), 400, "a flick up keeps it");
  // the editor's details: full, half, a peek, shut
  const rests = [0, 100, 320, 600];
  assert.equal(restAt(rests, 560, 0.1), 600);
  assert.equal(restAt(rests, 520, 0.6), 320);
  assert.equal(restAt(rests, 60, 0.3), 0);
});

test("the speed is that of the last tenth of a second", () => {
  assert.equal(speedOf([{ y: 0, t: 0 }, { y: 100, t: 100 }], 100), 1);
  assert.equal(speedOf([{ y: 0, t: 0 }, { y: 100, t: 100 }], 400), 0, "a finger that stood still has none");
  assert.equal(speedOf([{ y: 0, t: 5 }], 5), 0);
});

test("the header pulls both ways; the list only down, from its top, and never a slider or a sideways swipe", () => {
  const list = { head: false, own: false, scrolled: false, dx: 0 };
  assert.equal(mayPull({ ...list, dy: 10 }), true);
  assert.equal(mayPull({ ...list, dy: -10 }), false);
  assert.equal(mayPull({ ...list, dy: 10, scrolled: true }), false);
  assert.equal(mayPull({ ...list, dy: 10, dx: 12 }), false);
  assert.equal(mayPull({ ...list, dy: 10, own: true }), false);
  assert.equal(mayPull({ ...list, dy: -10, head: true }), true);
  assert.equal(mayPull({ ...list, dy: 10, head: true, scrolled: true }), true);
});

test("every panel that comes up from the bottom of a phone is pulled the same way and shows a grab bar", () => {
  const parts = ["room-panel", "view-more", "phone-nav", "time-bar", "tool-panel", "editor/phone"].map((f) => `./components/${f}.ts`);
  for (const f of [...parts, "./share/share-dialog.ts"]) {
    const src = readFileSync(new URL(f, import.meta.url), "utf8");
    assert.match(src, /new SheetPull\(\{/, f);
    assert.match(src, /data-pull/, f);
  }
});
