import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { contrast, DARK, HIGH, LIGHT } from "../scheme.ts";

// #780: in the light look the symbols of a TV card's buttons were dark on dark, and a switch that is off white on white.

const css = (file: string, rule: string): string => {
  const text = readFileSync(new URL(file, import.meta.url), "utf8");
  const at = text.indexOf(`\n      ${rule} {`);
  assert.ok(at > 0, rule);
  return text.slice(at, text.indexOf("}", at));
};
/** A half see-through colour on a solid one. */
const over = (rgb: number[], a: number, under: string): string => "#" + rgb.map((c, i) => Math.round(c * a + parseInt(under.slice(1 + 2 * i, 3 + 2 * i), 16) * (1 - a)).toString(16).padStart(2, "0")).join("");

test("the symbols on a TV card's buttons can be read in every look", () => {
  const rule = css("./view3d.ts", ".fp3d-holo-media-controls button");
  const colour = /[^-]color: (#[0-9a-f]{6});/.exec(rule)?.[1];
  assert.ok(colour, "a colour of its own: the look's text colour is dark in the light look, the card is not");
  const [r, g, b, a] = /background: rgba\(([\d., ]+)\)/.exec(rule)![1]!.split(",").map(Number) as [number, number, number, number];
  // the glass of the card in the Day look, at its lightest
  for (const glass of ["#163a64", "#0c1a32", "#000000"]) assert.ok(contrast(colour, over([r, g, b], a, glass)) >= 7, glass);
  const on = /[^-]color: (#[0-9a-f]{6})/.exec(css("./view3d.ts", ":host([light]) .fp3d-holo-media-controls .fp3d-holo-on"))![1]!;
  assert.ok(contrast(on, over([r, g, b], a, "#163a64")) >= 4.5);
});

test("a switch that is off shows its track and its knob", () => {
  assert.match(css("./room-panel.ts", ".fp3d-switch::before"), /background: var\(--fp3d-switch-off\)/);
  const knob = /background: (#[0-9a-f]{6})/.exec(css("./room-panel.ts", ".fp3d-switch::after"))![1]!;
  assert.ok(contrast(LIGHT.switchOff, LIGHT.chromeSolid) >= 3);
  assert.ok(contrast(LIGHT.switchOff, knob) >= 3);
  assert.ok(contrast(HIGH.switchOff, HIGH.chromeSolid) >= 3);
  assert.ok(contrast(HIGH.switchOff, knob) >= 3);
  // on the dark card the light knob alone says it
  assert.ok(contrast(knob, DARK.chromeSolid) >= 7);
});

test("the card of a TV or a speaker is a plate in the look's own colours, not dark glass with the light look's grey on it (#830)", () => {
  const view = readFileSync(new URL("./view3d.ts", import.meta.url), "utf8");
  for (const [, not] of view.matchAll(/:host\(\[light\]\) \.fp3d-holo(:not\([^)]*\))? \{/g)) assert.match(not ?? "", /\.fp3d-mc/);
  for (const look of [LIGHT, DARK, HIGH]) assert.ok(contrast(look.muted, look.chromeSolid) >= 4.5);
});
