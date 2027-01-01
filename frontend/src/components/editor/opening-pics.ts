// The small pictures of the opening Type cards (#417): a door, window or garage door seen from the front, drawn in code
// as SVG like the Build cards (#402, tool-pics.ts). The colours come from the scheme tokens through classes
// (styles/type-cards.ts), so every look draws them in its own colours.

import { svg, type SVGTemplateResult } from "lit";

// classes: w = frame (text colour), l = thin line, a = accent, d = handle dot, x = dashed, s = glass, m = muted fill
const floor = svg`<path class="l" d="M4 37H60" />`;
const leaf = (x: number, w: number, handleAt: number) => svg`<rect class="w" x=${x} y="6" width=${w} height="31" /><circle class="d" cx=${handleAt} cy="23" r="1.8" />`;
const pane = (x: number, y: number, w: number, h: number) => svg`<rect class="s" x=${x} y=${y} width=${w} height=${h} />`;

const PICS: Record<string, () => SVGTemplateResult> = {
  door: () => svg`${floor}${leaf(24, 16, 37)}<path class="a dash" d="M20 4H44" />`,
  interior: () => svg`${floor}${leaf(24, 16, 37)}<rect class="l" x="27" y="10" width="10" height="10" /><rect class="l" x="27" y="24" width="10" height="10" />`,
  door_double: () => svg`${floor}${leaf(16, 16, 29)}${leaf(32, 16, 35)}`,
  front: () => svg`${floor}<rect class="m" x="20" y="4" width="24" height="33" />${leaf(24, 16, 37)}`,
  front_glass: () => svg`${floor}<rect class="m" x="20" y="4" width="24" height="33" />${leaf(24, 16, 37)}${pane(28, 10, 8, 14)}`,
  sidelight: () => svg`${floor}${pane(14, 6, 8, 31)}${leaf(24, 16, 37)}`,
  sidelights: () => svg`${floor}${pane(10, 6, 8, 31)}${leaf(24, 16, 37)}${pane(46, 6, 8, 31)}`,
  glass: () => svg`${floor}${pane(24, 6, 16, 31)}<rect class="w" x="24" y="6" width="16" height="31" />`,
  sliding: () => svg`${floor}${pane(18, 6, 16, 31)}<rect class="w" x="30" y="6" width="16" height="31" /><path class="a" d="M22 21H28M25 18L28 21L25 24" />`,
  passage: () => svg`${floor}<path class="w" d="M22 37V6H42V37" />`,
  hole: () => svg`${floor}<path class="l" d="M4 4H60" /><rect class="w" x="16" y="10" width="32" height="16" /><path class="l" d="M16 26L20 23H44L48 26M20 23V10" />`,
  window: () => svg`${pane(18, 8, 28, 22)}<rect class="w" x="18" y="8" width="28" height="22" />`,
  window_double: () => svg`${pane(12, 8, 40, 22)}<rect class="w" x="12" y="8" width="40" height="22" /><path class="w" d="M32 8V30" />`,
  window_tilt: () => svg`${pane(18, 8, 28, 22)}<rect class="w" x="18" y="8" width="28" height="22" /><path class="l" d="M18 30L32 8L46 30" />`,
  window_bars: () => svg`${pane(18, 8, 28, 22)}<rect class="w" x="18" y="8" width="28" height="22" /><path class="l" d="M32 8V30M18 19H46" />`,
  window_slope: () => svg`<path class="s" d="M18 30V20L46 8V30Z" /><path class="w" d="M18 30V20L46 8V30Z" />`,
  window_triangle: () => svg`<path class="s" d="M14 30L48 8V30Z" /><path class="w" d="M14 30L48 8V30Z" />`,
  window_peak: () => svg`<path class="x" d="M6 26L32 3L58 26" /><path class="s" d="M18 33V22L32 10L46 22V33Z" /><path class="w" d="M18 33V22L32 10L46 22V33Z" />`,
  cellar: () => svg`<path class="l" d="M4 4H60" />${pane(20, 7, 24, 10)}<rect class="w" x="20" y="7" width="24" height="10" /><path class="x" d="M4 30H60" />`,
  terrace: () => svg`${floor}${pane(22, 5, 20, 32)}<rect class="w" x="22" y="5" width="20" height="32" />`,
  terrace_double: () => svg`${floor}${pane(14, 5, 36, 32)}<rect class="w" x="14" y="5" width="36" height="32" /><path class="w" d="M32 5V37" />`,
  glass_wall: () => svg`${floor}${pane(6, 4, 52, 33)}<path class="l" d="M6 4H58M19 4V37M32 4V37M45 4V37" />`,
  front_double: () => svg`${floor}<rect class="m" x="12" y="4" width="40" height="33" />${leaf(16, 16, 29)}${leaf(32, 16, 35)}`,
  door_double_glass: () => svg`${floor}${pane(16, 6, 32, 31)}<rect class="w" x="16" y="6" width="32" height="31" /><path class="w" d="M32 6V37" />`,
  pocket: () => svg`${floor}<rect class="x" x="8" y="6" width="18" height="31" /><rect class="w" x="26" y="6" width="26" height="31" /><rect class="m" x="26" y="6" width="12" height="31" /><path class="a" d="M48 21H42M45 18L42 21L45 24" />`,
  barn: () => svg`${floor}<path class="w" d="M6 6H58" /><rect class="w" x="26" y="10" width="20" height="27" /><path class="l" d="M31 10V37M36 10V37M41 10V37M30 6V10M42 6V10" /><path class="a" d="M21 22H13M16 19L13 22L16 25" />`,
  fold: () => svg`${floor}<path class="w" d="M20 6V37M20 6L28 9V34L20 37M28 9L36 6V37L28 34M36 6H46V37" /><circle class="d" cx="33" cy="22" r="1.6" />`,
  stable: () => svg`${floor}<rect class="w" x="23" y="6" width="18" height="31" /><path class="w" d="M23 22H41" /><circle class="d" cx="37" cy="26" r="1.6" /><path class="l" d="M26 9L38 19M38 9L26 19" />`,
  door_arch: () => svg`${floor}<path class="w" d="M23 37V15A9 9 0 0 1 41 15V37" /><circle class="d" cx="37" cy="24" r="1.8" />`,
  door_arch_double: () => svg`${floor}<path class="w" d="M18 37V18A14 14 0 0 1 46 18V37M32 4V37" /><circle class="d" cx="29" cy="24" r="1.8" /><circle class="d" cx="35" cy="24" r="1.8" />`,
  door_arch_glass: () => svg`${floor}<path class="s" d="M23 37V15A9 9 0 0 1 41 15V37Z" /><path class="w" d="M23 37V15A9 9 0 0 1 41 15V37" />`,
  door_arch_double_glass: () => svg`${floor}<path class="s" d="M18 37V18A14 14 0 0 1 46 18V37Z" /><path class="w" d="M18 37V18A14 14 0 0 1 46 18V37M32 4V37" />`,
  passage_arch: () => svg`${floor}<path class="w" d="M4 37H19V17A13 13 0 0 1 45 17V37H60" />`,
  sliding_glass: () => svg`${floor}${pane(8, 5, 48, 32)}<rect class="w" x="8" y="5" width="26" height="32" /><rect class="w" x="30" y="5" width="26" height="32" /><path class="a" d="M48 21H38M42 17L38 21L42 25" />`,
  bifold_glass: () => svg`${floor}<path class="s" d="M8 5L18 9V33L8 37ZM18 9L28 5V37L18 33ZM28 5L38 9V33L28 37Z" /><path class="w" d="M8 5L18 9V33L8 37ZM18 9L28 5V37L18 33M28 5L38 9V33L28 37M8 5H56V37" />`,
  window_sash: () => svg`${pane(20, 4, 24, 32)}<rect class="w" x="20" y="4" width="24" height="17" /><rect class="w" x="20" y="19" width="24" height="17" /><path class="a" d="M32 32V24M29 27L32 24L35 27" />`,
  window_slide: () => svg`${pane(12, 8, 40, 22)}<rect class="w" x="12" y="8" width="22" height="22" /><rect class="w" x="30" y="8" width="22" height="22" /><path class="a" d="M45 19H37M40 16L37 19L40 22" />`,
  window_awning: () => svg`${pane(18, 8, 28, 22)}<rect class="w" x="18" y="8" width="28" height="22" /><path class="l" d="M18 8L32 30L46 8" />`,
  window_fixed: () => svg`${pane(16, 6, 32, 26)}<rect class="w" x="16" y="6" width="32" height="26" />`,
  window_louvre: () => svg`${pane(18, 6, 28, 26)}<rect class="w" x="18" y="6" width="28" height="26" /><path class="l" d="M18 11H46M18 16H46M18 21H46M18 26H46" />`,
  window_fold: () => svg`<path class="s" d="M12 8L20 11V27L12 30ZM20 11L28 8V30L20 27Z" /><path class="w" d="M12 8L20 11V27L12 30ZM20 11L28 8V30L20 27M12 8H52V30H12" />`,
  window_arch: () => svg`<path class="s" d="M20 34V17A12 12 0 0 1 44 17V34Z" /><path class="w" d="M20 34V17A12 12 0 0 1 44 17V34Z" />`,
  window_round: () => svg`<circle class="s" cx="32" cy="19" r="13" /><circle class="w" cx="32" cy="19" r="13" />`,
  side_hinged: () => svg`${floor}<rect class="w" x="10" y="8" width="22" height="29" /><rect class="w" x="32" y="8" width="22" height="29" /><path class="l" d="M15 8V37M21 8V37M27 8V37M37 8V37M43 8V37M49 8V37" /><circle class="d" cx="29.5" cy="24" r="1.5" /><circle class="d" cx="34.5" cy="24" r="1.5" />`,
  side_slide: () => svg`${floor}<rect class="w" x="10" y="8" width="44" height="29" /><path class="l" d="M19 8V37M28 8V37M37 8V37M46 8V37" /><path class="a" d="M36 22H22M26 18L22 22L26 26" />`,
  garage: () => svg`${floor}<rect class="w" x="10" y="8" width="44" height="29" /><path class="l" d="M10 15H54M10 22H54M10 29H54" />`,
  roller: () => svg`${floor}<rect class="m" x="8" y="5" width="48" height="6" /><rect class="w" x="10" y="11" width="44" height="26" /><path class="l" d="M10 15H54M10 19H54M10 23H54M10 27H54M10 31H54M12 11V37M52 11V37" />`,
  up_and_over: () => svg`${floor}<rect class="w" x="10" y="8" width="44" height="29" /><path class="l" d="M16 12V33M22 12V33M28 12V33M36 12V33M42 12V33M48 12V33" />`,
};

/** The picture of an opening card (an empty frame for an id without one). */
export function openingPic(id: string) {
  return svg`<svg class="fp3d-oc-svg" viewBox="0 0 64 40" aria-hidden="true" focusable="false">${PICS[id]?.() ?? svg`<rect class="x" x="12" y="8" width="40" height="24" />`}</svg>`;
}

/** The ids that have a picture (tested: every card has one). */
export const OPENING_PIC_IDS = Object.keys(PICS);
