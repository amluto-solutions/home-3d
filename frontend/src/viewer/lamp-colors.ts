// Lamp shades are built with a sentinel colour, so the colour of the light can be written into the
// merged lamp mesh later without rebuilding it (colour effects change several times per second).

import { Color, type Material } from "three";
import { ALL_THERE, type FoldMask } from "./fold.ts";
import { CHOSEN_MARK, LIT_MARK, WALL_TINT } from "./palette.ts";

/** Pure green: no body colour has r = b = 0, so sentinel vertices are told apart by that. */
export const SHADE_SENTINEL = 0x00ff00;

/** Shade factor per vertex: the green channel of sentinel-coloured vertices (r = b = 0), else 0. */
export function shadeFactors(colors: ArrayLike<number>): Float32Array {
  const n = colors.length / 3;
  const out = new Float32Array(n);
  for (let v = 0; v < n; v++) {
    const g = colors[v * 3 + 1];
    if (colors[v * 3] === 0 && colors[v * 3 + 2] === 0 && g > 0) out[v] = g;
  }
  return out;
}

/**
 * Marks the triangles of a shade that face down (the underside of a ceiling lamp): their factor turns negative. No sun and
 * no sky reaches them, so in Realistic a lit disc under the ceiling stood there as a dark brown bowl; lit, they light
 * themselves (recolorLamps).
 */
export function markUndersides(factors: Float32Array, positions: ArrayLike<number>): Float32Array {
  for (let v = 0; v + 2 < factors.length; v += 3) {
    if (!(factors[v] > 0 && factors[v + 1] > 0 && factors[v + 2] > 0)) continue;
    const [ux, uy, uz, vx, vy, vz] = [3, 6].flatMap((k) => [0, 1, 2].map((i) => positions[v * 3 + k + i] - positions[v * 3 + i]));
    const ny = uz * vx - ux * vz;
    if (ny < -0.1 * Math.hypot(uy * vz - uz * vy, ny, ux * vy - uy * vx)) for (let k = 0; k < 3; k++) factors[v + k] *= -1;
  }
  return factors;
}

/** Write a shade colour into a lamp's triangle range, scaled by each vertex's factor; bodies stay. `mark`: the colour is shown as it is (palette.ts WALL_TINT); `lit`: the shade lights itself, by night too, and its undersides shine in the light's full colour. Off, an underside has its plain colour. */
export function recolorLamps(colors: Float32Array, factors: Float32Array, range: { start: number; end: number }, color: [number, number, number], mark = 0, lit = false): void {
  for (let v = range.start * 3; v < range.end * 3; v++) {
    if (!factors[v]) continue;
    const f = factors[v] < 0 ? 1 : factors[v]; // (an underside has no sky over it: its own shade on top of that made it black)
    const m = lit ? LIT_MARK * WALL_TINT : mark;
    for (let i = 0; i < 3; i++) colors[v * 3 + i] = Math.min(1, color[i] * f) + m;
  }
}

/** From this height up (over the floor) an unlit shade hangs in the air when one looks down into the house. */
const HANGS = 1.7;

/**
 * A lamp that is off and hangs under a ceiling, which is never drawn, seen from above: every other dot of its shade goes,
 * in the whole house as in an open room (focus.ts, the same dots). They stood as solid brown hats over the rooms (#869).
 * Which ones these are says the mesh's `unlit` (1 or 0 per vertex; a mesh without it has none). One that is fixed to a wall
 * has 2 and the wall's fold bucket: it is faint while that wall is glass. A camera at the ceiling has UP_THERE: like every
 * small device there it is not drawn at all from above.
 */
export const UP_THERE = -1;
export function fadeUnlit<T extends Material>(material: T, glass: FoldMask = { value: 0 }): T {
  const before = material.onBeforeCompile.bind(material);
  const key = material.customProgramCacheKey.bind(material);
  material.onBeforeCompile = (shader, renderer) => {
    before(shader, renderer);
    shader.uniforms.uGlass = glass;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float unlit;\nuniform int uGlass;\nvarying float vFp3dOff;")
      .replace("#include <project_vertex>", `#include <project_vertex>\nvFp3dOff = unlit > 1.5 ? (uGlass < ${ALL_THERE} ? float((uGlass >> int(unlit - 1.5)) & 1) : 0.0) : unlit > 0.5 && position.y > ${HANGS} && (modelMatrix * vec4(transformed, 1.0)).y < cameraPosition.y ? 1.0 : 0.0;
if (unlit < -0.5 && uGlass < ${ALL_THERE} && (modelMatrix * vec4(transformed, 1.0)).y < cameraPosition.y) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vFp3dOff;")
      .replace(/void main\s*\(\)\s*\{/, (main) => `${main}\nif (vFp3dOff > 0.5 && mod(floor(gl_FragCoord.x) + floor(gl_FragCoord.y), 2.0) < 0.5) discard;`);
  };
  material.customProgramCacheKey = () => `${key()}-unlit`;
  return material;
}

// ---- the lit and unlit shade (#216) ----
// A lit shade must read against an unlit one at a glance in every look (3:1, WCAG 1.4.11). Lit shades are signal
// colours (the looks leave them as they are); unlit shades are dark in every look, so the pair holds for any light.

/** The unlit shade's neon colour per look: dark after the look's own mapping (black is mapped to the look's darkest tone). */
export const UNLIT_SHADE: Record<"neon" | "blueprint" | "day" | "realistic", number> = {
  neon: 0x1d2946,
  blueprint: 0x000000,
  day: 0x000000,
  realistic: 0x000000,
};

/**
 * The unlit shade as the viewer paints it (#474). The natural styles (Cozy, Evening, Winter) leave a dark blue neon colour
 * to their own grey (theme.ts, "neon leftovers") but a true black stays black: so on natural materials every look takes the
 * neon blue, and Cozy's unlit shades read as grey discs like Evening's, not as black holes. Realistic, Neon and Day (no
 * natural materials) keep their own.
 */
// (since #869 only a camera's lens still takes it in the natural styles: a lamp shows its shade's own colour there)
export function unlitShade(theme: keyof typeof UNLIT_SHADE, natural: boolean): number {
  return natural ? UNLIT_SHADE.neon : UNLIT_SHADE[theme];
}

/** A built-in lamp's shade, and a pack lamp's whose glowing part has no colour of its own: cream. */
export const PLAIN_SHADE = 0xe9e0cf;
/** The same in the natural styles: linen, warm enough not to read as grey when it is dimmed (#869). */
export const LINEN_SHADE = 0xe3c294;
/** The most an unlit shade's relative luminance in Realistic: a warm white light's shade is brighter by 3:1; every lit one also has its glow. */
export const UNLIT_OWN_LUMINANCE = 0.194;

/**
 * The unlit shade in Realistic (#703): the shade's own colour instead of a black hole. `own`: linear channels. With a
 * light linked to it the colour is dimmed, so on and off still differ at a glance; without one the lamp has no state
 * and shows the colour as it is.
 */
export function unlitOwn(own: readonly [number, number, number], linked: boolean): [number, number, number] {
  const l = 0.2126 * own[0] + 0.7152 * own[1] + 0.0722 * own[2];
  const k = linked && l > UNLIT_OWN_LUMINANCE ? UNLIT_OWN_LUMINANCE / l : 1;
  return [own[0] * k, own[1] * k, own[2] * k];
}

/** The least a lit shade's brightness drops to (a dim light still reads as lit). */
const LIT_MIN = 0.7;
/** A lit shade's least relative luminance: a deep blue or red glow is lifted towards white until it reaches it. */
export const LIT_MIN_LUMINANCE = 0.25;
const LIT_MIN_SATURATION = 0.6;
/** The least saturation a lit shade keeps (the looks leave colours above 0.45 alone). */
const LIT_SIGNAL_SATURATION = 0.52;
/** What a white or colourless light shows as: a warm white. */
const WARM: [number, number, number] = [1, 0.83, 0.42];

const lin = (v: number) => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
/** WCAG relative luminance of an sRGB colour given as 0–1 channels. */
export function relLuminance(c: ArrayLike<number>): number {
  return 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
}

/**
 * The colour of a lit lamp shade (0–1 channels): the light's colour at `level` (0–1), kept a saturated, bright signal
 * colour (the looks' shader leaves those alone) with a relative luminance of at least {@link LIT_MIN_LUMINANCE}.
 */
export function litShade(color: ArrayLike<number>, level: number): [number, number, number] {
  const k = LIT_MIN + (1 - LIT_MIN) * Math.min(1, Math.max(0, level));
  let c = [0, 1, 2].map((i) => Math.min(1, color[i] * k));
  const mx = Math.max(...c);
  const mn = Math.min(...c);
  if (mx <= 0 || mx - mn < 0.05 * mx) {
    // a colourless light is a warm white
    c = WARM.map((v) => v * (mx > 0 ? mx : k));
  } else if ((mx - mn) / mx < LIT_MIN_SATURATION) {
    // a pale light gets the saturation of a signal colour
    const s = LIT_MIN_SATURATION / ((mx - mn) / mx);
    c = c.map((v) => Math.max(0, mx - (mx - v) * s));
  }
  // a dark glow (deep blue, red) gets brighter: at full strength, its weaker channels lifted as far as a signal colour allows
  if (relLuminance(c) < LIT_MIN_LUMINANCE) {
    const top = Math.max(...c);
    c = c.map((v) => v / top);
    const cap = 1 - LIT_SIGNAL_SATURATION;
    for (let i = 0; i < 40 && relLuminance(c) < LIT_MIN_LUMINANCE; i++) c = c.map((v) => (v >= 1 ? v : Math.min(cap, v + 0.02)));
  }
  return c as [number, number, number];
}

/** How much of the light's own colour a lit shade in a chosen colour takes on, and the most it is brightened. */
const SHADE_TINT = 0.4;
const SHADE_GAIN = 2.4;

/**
 * A lamp's shade in the colour someone chose for it (#923), linear channels and their mark. Off (`glow` null) it is that
 * colour as it is; on, the light shines through it: the same hue, brighter, a little of the light's colour in it. `flash`: a tap
 * flashes it towards white.
 */
export function ownShade(hex: number, glow: { color: ArrayLike<number>; level: number } | null, flash = 0): [[number, number, number], number] {
  const c = new Color(hex);
  if (glow) {
    const top = Math.max(glow.color[0], glow.color[1], glow.color[2], 1e-3);
    // a white light is a warm one, as in every lit shade
    const pale = Math.min(glow.color[0], glow.color[1], glow.color[2]) > 0.9 * top;
    const light = pale ? new Color(...WARM) : new Color(glow.color[0] / top, glow.color[1] / top, glow.color[2] / top);
    const k = LIT_MIN + (1 - LIT_MIN) * Math.min(1, Math.max(0, glow.level));
    c.multiply(new Color(1, 1, 1).lerp(light, SHADE_TINT));
    const most = Math.max(c.r, c.g, c.b, 1e-3);
    c.multiplyScalar(Math.min(SHADE_GAIN, 1 / most) * k);
    // a dark shade lets a glimmer through
    c.add(light.multiplyScalar(0.025 * k));
  }
  if (flash > 0) c.lerp(new Color(1, 1, 1), 0.7 * flash);
  return [[Math.min(1, c.r), Math.min(1, c.g), Math.min(1, c.b)], (glow || flash > 0 ? LIT_MARK : CHOSEN_MARK) * WALL_TINT];
}
