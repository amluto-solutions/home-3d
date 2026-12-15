// The sensing pin's waves (#648): the look's own tokens, only transform and opacity move, and a steady ring on the tablet
// level and with reduced motion.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const css = readFileSync(new URL("./components/view3d.ts", import.meta.url), "utf8");
const block = (start: string): string => {
  const i = css.indexOf(start);
  assert.ok(i >= 0, start);
  return css.slice(i, css.indexOf("\n      }", i) + 8);
};

test("the waves move only transform and opacity (#648)", () => {
  const frames = block("@keyframes fp3d-sense-wave");
  const props = [...frames.matchAll(/^\s+([a-z-]+):/gm)].map((m) => m[1]);
  assert.deepEqual([...new Set(props)].sort(), ["opacity", "transform"]);
});

test("the waves use the look's tokens, no colours of their own (#648)", () => {
  const section = css.slice(css.indexOf("tokens. */", css.indexOf("a motion, occupancy or presence sensor is no lamp")), css.indexOf("@keyframes fp3d-sense-wave"));
  assert.match(section, /var\(--fp3d-accent\)/);
  assert.match(section, /var\(--fp3d-chrome\)/);
  assert.match(section, /var\(--fp3d-text\)/);
  assert.doesNotMatch(section.replace(/\/\*[^]*?\*\//g, "").replace(/rgba\(91, 124, 255, 0\.14\)/, ""), /#[0-9a-f]{3,8}\b/i);
});

test("the tablet level and reduced motion get one steady ring, no animation (#648)", () => {
  const low = block(".fp3d-stage.fp3d-low .fp3d-dev-sense.fp3d-dev-on::before,");
  assert.match(low, /animation: none/);
  const reduced = css.slice(css.indexOf("@media (prefers-reduced-motion: reduce) {\n        .fp3d-stage .fp3d-dev-sense"));
  assert.match(reduced.slice(0, 700), /animation: none/);
  assert.match(reduced.slice(0, 900), /opacity: 0\.6/);
});

test("the pin takes the sense class from the marker (#648)", () => {
  const viewer = readFileSync(new URL("./viewer/viewer3d.ts", import.meta.url), "utf8");
  assert.match(viewer, /classList\.toggle\("fp3d-dev-sense", sense\)/);
  assert.match(readFileSync(new URL("./plan2d/viewer2d.ts", import.meta.url), "utf8"), /fp3d-dev-sense/);
});
