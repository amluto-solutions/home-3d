import assert from "node:assert/strict";
import { test } from "node:test";
import { markUndersides, recolorLamps, shadeFactors } from "./lamp-colors.ts";
import { LIT_MARK, WALL_TINT } from "./palette.ts";

test("sentinel vertices become shade factors, body vertices stay at 0", () => {
  // two triangles: a shaded side (factor 0.7), a top (factor 1), a body vertex and a dark body vertex
  const colors = [0, 0.7, 0, 0, 1, 0, 0.16, 0.22, 0.38, 0, 0, 0, 0.04, 0.1, 0.2, 0, 0.55, 0];
  const f = shadeFactors(colors);
  assert.deepEqual([...f].map((v) => Math.round(v * 100) / 100), [0.7, 1, 0, 0, 0, 0.55]);
});

test("recolouring writes the light's colour times the factor into the lamp's range only", () => {
  const colors = new Float32Array([0, 0.5, 0, 0, 1, 0, 0.1, 0.1, 0.1, 0, 1, 0, 0, 1, 0, 0, 1, 0]);
  const factors = shadeFactors(colors);
  // range in triangles: the first triangle (vertices 0..2) belongs to the lamp, the second to another
  recolorLamps(colors, factors, { start: 0, end: 1 }, [1, 0.5, 0.2]);
  assert.deepEqual([...colors.slice(0, 3)].map((v) => Math.round(v * 100) / 100), [0.5, 0.25, 0.1]);
  assert.deepEqual([...colors.slice(3, 6)].map((v) => Math.round(v * 100) / 100), [1, 0.5, 0.2]);
  // the body vertex keeps its colour
  assert.deepEqual([...colors.slice(6, 9)].map((v) => Math.round(v * 100) / 100), [0.1, 0.1, 0.1]);
  // the other lamp is untouched
  assert.deepEqual([...colors.slice(9, 12)], [0, 1, 0]);
  // channels never exceed 1
  recolorLamps(colors, factors, { start: 1, end: 2 }, [1.5, 1.2, 1]);
  assert.deepEqual([...colors.slice(9, 12)], [1, 1, 1]);
});

test("the underside of a shade shines while the lamp is lit, and is not darkened twice while it is off", () => {
  // the same triangle facing down and facing up, both at factor 0.5
  const down = [0, 2, 0, 1, 2, 0, 0, 2, 1];
  const up = [0, 2, 0, 0, 2, 1, 1, 2, 0];
  const colors = new Float32Array(18).map((_, i) => (i % 3 === 1 ? 0.5 : 0));
  const factors = markUndersides(shadeFactors(colors), [...down, ...up]);
  const range = { start: 0, end: 2 };
  recolorLamps(colors, factors, range, [1, 0.5, 0.25], 0, true);
  const mark = LIT_MARK * WALL_TINT;
  assert.deepEqual([...colors.slice(0, 3)], [1 + mark, 0.5 + mark, 0.25 + mark]);
  assert.deepEqual([...colors.slice(9, 12)], [0.5 + mark, 0.25 + mark, 0.125 + mark]);
  recolorLamps(colors, factors, range, [1, 0.5, 0.25]);
  assert.deepEqual([...colors.slice(0, 3)], [1, 0.5, 0.25]);
  assert.deepEqual([...colors.slice(9, 12)], [0.5, 0.25, 0.125]);
});

// ---- a lit lamp reads against an unlit one in every look (#216) ----
import { contrast } from "../scheme.ts";
import { LINEN_SHADE, litShade, LIT_MIN_LUMINANCE, relLuminance, UNLIT_OWN_LUMINANCE, UNLIT_SHADE, unlitOwn, unlitShade } from "./lamp-colors.ts";
import { themedSurface, type Theme } from "./theme.ts";
import { THEMES } from "../themes.ts";

const hexOf = (c: ArrayLike<number>) => `#${[0, 1, 2].map((i) => Math.round(Math.min(1, Math.max(0, c[i])) * 255).toString(16).padStart(2, "0")).join("")}`;
const unit = (n: number): [number, number, number] => [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
const LIGHTS: [string, number[]][] = [
  ["warm white", [1, 0.83, 0.42]],
  ["white", [1, 1, 1]],
  ["cool white", [0.8, 0.9, 1]],
  ["blue", [0, 0, 1]],
  ["red", [1, 0, 0]],
  ["green", [0, 1, 0]],
  ["orange", [1, 0.5, 0]],
  ["violet", [0.5, 0, 1]],
];

for (const theme of THEMES as Theme[]) {
  test(`${theme}: every lit shade stands off the unlit one by 3:1, dimmest and brightest (#216)`, () => {
    const unlit = hexOf(themedSurface(theme, unit(UNLIT_SHADE[theme])));
    for (const [name, color] of LIGHTS) {
      for (const level of [0, 0.5, 1]) {
        const lit = litShade(color, level);
        const shown = hexOf(themedSurface(theme, lit));
        assert.ok(contrast(shown, unlit) >= 3, `${name} at ${level} on ${theme}: ${contrast(shown, unlit).toFixed(2)}`);
      }
    }
  });
}

test("a lit shade is a signal colour the looks leave as it is, whatever the light's colour and level (#216)", () => {
  for (const [name, color] of LIGHTS) {
    for (const level of [0, 1]) {
      const lit = litShade(color, level);
      const mx = Math.max(...lit);
      // the side faces of a lamp are 0.7 of the top: still a signal colour there
      assert.ok(mx * 0.7 > 0.45, `${name} bright enough`);
      assert.ok((mx - Math.min(...lit)) / mx > 0.45, `${name} saturated enough`);
      assert.ok(relLuminance(lit) >= LIT_MIN_LUMINANCE - 0.005, `${name} luminance ${relLuminance(lit).toFixed(2)}`);
    }
  }
});

test("a brighter light shows a brighter shade (#216)", () => {
  const dim = litShade([1, 0.83, 0.42], 0);
  const full = litShade([1, 0.83, 0.42], 1);
  assert.ok(relLuminance(full) > relLuminance(dim));
});

// ---- the unlit shade on natural materials (#474) ----
// Cozy (a day base with natural materials) showed unlit discs as black holes: the natural shader turns the neon's dark
// blue into a neutral grey (theme.ts, "neon leftovers") but leaves a true black black.

/** The shader's test for a neon leftover on natural materials (theme.ts fp3dStyled): such a colour turns neutral grey. */
const toLinear = (c: number[]) => c.map((v) => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)));
const turnsGrey = (c0: number[]) => {
  // the vertex colours are linear in the shader (colour management)
  const c = toLinear(c0);
  return Math.max(...c) < 0.2 && c[2] > c[0] * 2 && c[2] > c[1] * 1.5;
};

test("an unlit shade on natural materials is one the natural shader turns grey, in every base look (#474)", () => {
  for (const theme of THEMES as Theme[]) assert.ok(turnsGrey(unit(unlitShade(theme, true))), `${theme} natural`);
  assert.ok(!turnsGrey(unit(UNLIT_SHADE.day)), "a true black would stay black");
});

test("Realistic, Neon, Day and High contrast keep their unlit shades without natural materials (#474)", () => {
  for (const theme of THEMES as Theme[]) assert.equal(unlitShade(theme, false), UNLIT_SHADE[theme], theme);
  assert.equal(unlitShade("realistic", false), 0x000000);
  assert.equal(unlitShade("day", false), 0x000000);
  assert.equal(unlitShade("neon", false), 0x1d2946);
});

test("Cozy's unlit shade is the one Evening already shows (#474)", () => {
  assert.equal(unlitShade("day", true), unlitShade("neon", true));
  assert.equal(unlitShade("day", true), unlitShade("neon", false));
});

test("the walls are left out of the rule that turns neon leftovers grey (#522)", async () => {
  const { readFileSync } = await import("node:fs");
  const theme = readFileSync(new URL("./theme.ts", import.meta.url), "utf8");
  const viewer = readFileSync(new URL("./viewer3d.ts", import.meta.url), "utf8");
  assert.match(theme, /#ifdef FP3D_WALL\s+vec3 cc = c;\s+#else\s+vec3 cc = \(!tint/);
  assert.ok(viewer.includes('{ defines: { FP3D_WALL: "" } }'));
});

// ---- the unlit shade's own colour in Realistic (#703) ----

test("Realistic: a lamp that is off keeps its shade's hue, dimmed; one without a light shows it as it is (#703)", () => {
  const cream: [number, number, number] = [0.81, 0.74, 0.62];
  const off = unlitOwn(cream, true);
  assert.ok(Math.abs(0.2126 * off[0] + 0.7152 * off[1] + 0.0722 * off[2] - UNLIT_OWN_LUMINANCE) < 1e-9);
  assert.ok(Math.abs(off[0] / off[2] - cream[0] / cream[2]) < 1e-9, "the same hue");
  assert.deepEqual(unlitOwn(cream, false), cream);
  assert.deepEqual(unlitOwn([0.02, 0.02, 0.05], true), [0.02, 0.02, 0.05], "a dark shade is not changed");
});

test("a natural style's lamp that is off is linen, not a grey disc (#869)", async () => {
  const c = [16, 8, 0].map((s) => ((LINEN_SHADE >> s) & 255) / 255);
  assert.ok(Math.max(...c) - Math.min(...c) > 0.25, "warm enough to be a colour when it is dimmed");
  const { readFileSync } = await import("node:fs");
  assert.match(readFileSync(new URL("./viewer3d.ts", import.meta.url), "utf8"), /d\.lamp && \(this\.theme === "realistic" \|\| natural\)/);
});

test("Realistic: a warm white light at full stands off its own unlit shade by 3:1 (#703)", () => {
  for (const color of [[1, 0.83, 0.42], [1, 1, 1]]) assert.ok((relLuminance(litShade(color, 1)) + 0.05) / (UNLIT_OWN_LUMINANCE + 0.05) >= 3);
});

test("a shade shown as it is carries the mark on its own vertices only (#703)", () => {
  const colors = new Float32Array([0, 1, 0, 0.3, 0.3, 0.3, 0, 0.5, 0]);
  recolorLamps(colors, shadeFactors(colors), { start: 0, end: 1 }, [0.4, 0.2, 0.1], 2);
  assert.deepEqual([...colors].map((v) => Math.round(v * 100) / 100), [2.4, 2.2, 2.1, 0.3, 0.3, 0.3, 2.2, 2.1, 2.05]);
});

test("a hanging lamp that is off is drawn dot by dot from above; without the mark nothing changes (#869)", async () => {
  const { MeshBasicMaterial } = await import("three");
  const { fadeUnlit } = await import("./lamp-colors.ts");
  const seen: string[] = [];
  const m = new MeshBasicMaterial();
  m.onBeforeCompile = () => void seen.push("before");
  const plain = m.customProgramCacheKey();
  fadeUnlit(m);
  const s = { vertexShader: "#include <common>\nvoid main() {\n#include <project_vertex>\n}", fragmentShader: "#include <common>\nvoid main() {\n}", uniforms: {} };
  m.onBeforeCompile(s as never, null as never);
  assert.deepEqual(seen, ["before"], "the look's own patch stays");
  assert.match(s.vertexShader, /attribute float unlit;/);
  assert.match(s.vertexShader, /if \(unlit < -0\.5 && uGlass < 65536 && [^;]*< cameraPosition\.y\) gl_Position = vec4\(2\.0/);
  assert.match(s.vertexShader, /unlit > 1\.5 \? \(uGlass < 65536 \? .* : unlit > 0\.5 && position\.y > 1\.7 && .*< cameraPosition\.y/);
  assert.match(s.fragmentShader, /void main\(\) \{\nif \(vFp3dOff > 0\.5 && mod/);
  assert.notEqual(m.customProgramCacheKey(), plain);
});

test("a shade in a chosen colour is that colour when it is off, and keeps its hue when it is on (#923)", async () => {
  const { ownShade } = await import("./lamp-colors.ts");
  const { CHOSEN_MARK, LIT_MARK, WALL_TINT } = await import("./palette.ts");
  const { Color } = await import("three");
  const hue = (c: readonly number[]) => new Color(c[0], c[1], c[2]).getHSL({ h: 0, s: 0, l: 0 });
  for (const hex of [0x2e3f66, 0xc0643f, 0x3f6b4f]) {
    const own = new Color(hex);
    const [off, mark] = ownShade(hex, null);
    assert.deepEqual(off, [own.r, own.g, own.b]);
    assert.equal(mark, CHOSEN_MARK * WALL_TINT);
    const [on, lit] = ownShade(hex, { color: [1, 0.85, 0.6], level: 1 });
    assert.equal(lit, LIT_MARK * WALL_TINT);
    assert.ok(relLuminance(on) > 1.4 * relLuminance(off), "lit it is brighter");
    const turn = Math.abs(hue(on).h - hue(off).h);
    assert.ok(Math.min(turn, 1 - turn) < 0.1, `the same hue: ${hex.toString(16)} ${turn}`);
    assert.ok(on.every((v) => v >= 0 && v <= 1));
  }
});
