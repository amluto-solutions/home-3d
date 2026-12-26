// Phone layout (#346): Cameras as a full screen page.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const src = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");

// The camera wall

test("the camera wall is a page over the whole view (#346, #810); the bar under it shuts it again (#754)", () => {
  assert.match(src("./components/camera-wall-view.ts"), /inset: 0 0 var\(--fp3d-bottom-inset, 0px\) 0;[^}]*z-index: 12;/);
  const panel = src("./panel.ts");
  assert.match(panel, /what === "cameras"\) \{\s*if \(value === "1" \|\| \(value === null && !this\.wallInFront\)\) this\.openWall\(\);\s*else this\._cameraWall = false;/);
  // Back closes it (#322)
  assert.match(panel, /row\("_cameraWall", "cameras"/);
});
