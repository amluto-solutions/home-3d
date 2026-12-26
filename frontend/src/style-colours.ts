// The few colours a person picks for an own style (#838): the house, its lines and the background. The palette of a
// style (looks.ts) has a dark and a light surface colour; here one colour of the house stands for both. Pure functions.

import { swatch } from "./style-swatch.ts";
import type { CustomStyle, StylePalette } from "./looks.ts";
import type { Theme } from "./themes.ts";

/** Hue 0-360, strength and lightness 0-1. */
export interface Hsl {
  h: number;
  s: number;
  l: number;
}
export type Part = "house" | "line" | "bg";

const clamp = (v: number, lo = 0, hi = 1): number => Math.min(hi, Math.max(lo, v));

export function toHsl(hex: string): Hsl {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number];
  const max = Math.max(r, g, b);
  const d = max - Math.min(r, g, b);
  const l = max - d / 2;
  const h = !d ? 0 : max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: h * 60, s: d ? d / (1 - Math.abs(2 * l - 1)) : 0, l };
}

export function toHex({ h, s, l }: Hsl): string {
  const a = clamp(s) * Math.min(clamp(l), 1 - clamp(l));
  const one = (n: number): string => {
    const k = (n + h / 30) % 12;
    return Math.round(255 * (clamp(l) - a * clamp(Math.min(k - 3, 9 - k), -1))).toString(16).padStart(2, "0");
  };
  return `#${one(0)}${one(8)}${one(4)}`;
}

const tone = (hex: string, l: (l: number) => number, s = 1): string => {
  const c = toHsl(hex);
  return toHex({ h: c.h, s: c.s * s, l: l(c.l) });
};

/** The colours a look without a palette of its own starts from: close to what it shows. */
const START: Record<Theme, StylePalette> = {
  neon: { line: "#39e0ff", dark: "#0a1a2a", light: "#2b6480", hue: 0.7, lift: 0.05, contrast: 2.5 },
  blueprint: { line: "#ffffff", dark: "#12336b", light: "#6f97d6", hue: 0.6, lift: 0.1, contrast: 2.5 },
  day: { line: "#4a4e56", dark: "#c3c8d0", light: "#fbfbf9", hue: 0.4, lift: 0.3, contrast: 3 },
  realistic: { line: "#6d5c4a", dark: "#c4a684", light: "#f6efe3", hue: 0.4, lift: 0.3, contrast: 3 },
};

export const isLight = (base: Theme): boolean => base === "day" || base === "realistic";

/** The palette of a style, or the one its look starts from. */
export const paletteOf = (s: Pick<CustomStyle, "palette" | "base">): StylePalette => s.palette ?? START[s.base];

/** The background that shows: the style's own or that of its look. */
export const backgroundOf = (s: Pick<CustomStyle, "bg" | "base">): [string, string] => s.bg ?? swatch({ base: s.base }).bg;

/** Whether a background of the style shows at all: natural materials by day and the realistic look have the sky. */
export const showsBackground = (s: Pick<CustomStyle, "natural" | "dim" | "base">): boolean => s.base !== "realistic" && (!s.natural || !!s.dim);

export function colourOf(s: CustomStyle, part: Part): string {
  return part === "bg" ? backgroundOf(s)[1] : part === "line" ? paletteOf(s).line : paletteOf(s).light;
}

/** What changes in a style when one of its three colours does. */
export function withColour(s: CustomStyle, part: Part, hex: string): Partial<CustomStyle> {
  const light = isLight(s.base);
  if (part === "bg") return { bg: [tone(hex, (l) => (light ? l + (1 - l) * 0.5 : l * 0.45)), hex] };
  const p = paletteOf(s);
  if (part === "line") return { natural: false, palette: { ...p, line: hex } };
  // the furniture takes the colour of the house too, or one would see little of it
  return { natural: false, palette: { ...p, light: hex, dark: tone(hex, (l) => l * (light ? 0.78 : 0.34)), hue: Math.min(p.hue, 0.15) } };
}

/** The same style by day or by night: the hues stay, dark and light change places. */
export function turned(s: CustomStyle, light: boolean): Partial<CustomStyle> {
  if (light === isLight(s.base)) return {};
  const base: Theme = light ? "day" : "neon";
  if (s.natural) return { base, dim: light ? 0 : 0.7, bg: light ? null : ["#14161c", "#272630"] };
  if (!s.palette) return { base, bg: null };
  const { line, light: house, hue } = s.palette;
  const palette = light
    ? { line: tone(line, () => 0.32, 0.6), dark: tone(house, () => 0.74, 0.7), light: tone(house, () => 0.95, 0.8), hue, lift: 0.3, contrast: 3 }
    : { line: tone(line, () => 0.72), dark: tone(house, () => 0.08), light: tone(house, () => 0.3), hue, lift: 0.05, contrast: 2.5 };
  return { base, palette, bg: s.bg ? [tone(s.bg[1], () => (light ? 0.95 : 0.04)), tone(s.bg[1], () => (light ? 0.86 : 0.12))] : null };
}
