// The space under a phone's foot (#776): the app of Home Assistant takes the safe area off the panel's height and the
// browser reports it as well. The panel's parts use one value that counts it once.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const src = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");

test("inside the panel nothing adds the bottom safe area by itself", () => {
  const panel = src("./panel.ts");
  assert.match(panel, /--fp3d-safe-b: max\(0px, env\(safe-area-inset-bottom, 0px\) - var\(--safe-area-inset-bottom, 0px\)\);/);
  assert.equal(panel.match(/env\(safe-area-inset-bottom/g)?.length, 1);
  for (const f of ["view-bar", "time-bar", "view-panel", "view3d"])
    assert.doesNotMatch(src(`./components/${f}.ts`).replaceAll("var(--fp3d-safe-b, env(safe-area-inset-bottom, 0px))", ""), /env\(safe-area-inset-bottom/, f);
});

test("nor the top one (#820)", () => {
  assert.match(src("./panel.ts"), /--fp3d-safe-t: max\(0px, env\(safe-area-inset-top, 0px\) - var\(--safe-area-inset-top, 0px\)\);/);
  for (const f of ["view-bar", "time-bar", "view-panel", "view3d", "trouble"])
    assert.doesNotMatch(src(`./components/${f}.ts`).replaceAll("var(--fp3d-safe-t, env(safe-area-inset-top, 0px))", ""), /env\(safe-area-inset-top/, f);
});

test("the room sheet on a phone has a least height", () => {
  assert.match(src("./panel.ts"), /\.fp3d-room-panel\s*\{\s*min-height: min\(var\(--rp-max\), 410px/);
});
