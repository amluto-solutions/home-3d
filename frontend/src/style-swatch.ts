// The small picture of a style: the stage behind the house and three chips, for the styles dialog (#441) and for the packs
// that have styles (#783), whose pictures need no download and no 3D view.

import { css, html, svg, type TemplateResult } from "lit";
import { packStyle, type PackStyle, type StyleDef } from "./looks.ts";

/** The colours shown for a style: the stage (the realistic look: sky and grass), then three chips (the surfaces and the lines). */
export function swatch(s: Pick<StyleDef, "base" | "bg" | "natural" | "dim" | "palette">): { bg: [string, string]; chips: [string, string, string] } {
  const bg = s.bg ?? (s.base === "neon" ? ["#0a0f1c", "#141c30"] : s.base === "blueprint" ? ["#0b1b3a", "#10285a"] : s.base === "realistic" ? ["#9cc7ea", "#7fa76a"] : ["#eef1f5", "#d8dde6"]);
  const dim = s.natural && s.dim ? 1 - s.dim * 0.6 : 1;
  const shade = (hex: string): string => `#${[1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * dim).toString(16).padStart(2, "0")).join("")}`;
  if (s.palette) return { bg: bg as [string, string], chips: [s.palette.light, s.palette.dark, s.palette.line] };
  if (s.natural) return { bg: bg as [string, string], chips: [shade("#e9e2d6"), shade("#c9a37a"), shade("#7d6b5a")] };
  return { bg: bg as [string, string], chips: s.base === "neon" ? ["#39e0ff", "#1b4f66", "#0a2a38"] : s.base === "blueprint" ? ["#ffffff", "#9fb8e8", "#1b3a78"] : s.base === "realistic" ? ["#f3eadb", "#c39a6b", "#7d5a3c"] : ["#ffffff", "#c9ced8", "#4a4e56"] };
}

/** The picture; whoever shows it gives it its height. */
export function styleSwatch(s: Parameters<typeof swatch>[0]): TemplateResult {
  const { bg, chips } = swatch(s);
  return html`<span class="sw" style="background:linear-gradient(${bg[0]},${bg[1]})" aria-hidden="true">${chips.map((c) => html`<i style="background:${c}"></i>`)}</span>`;
}

/** The colours of the little house below: its floor, the wall in the light, the one in the shade, the lines. */
function houseInk(s: Parameters<typeof swatch>[0]): [string, string, string, string] {
  const { chips } = swatch(s);
  if (s.palette) return [s.palette.light, s.palette.light, s.palette.dark, s.palette.line];
  if (s.natural) return [chips[1], chips[0], chips[1], chips[2]];
  return s.base === "neon"
    ? ["#143a4e", "#1b4f66", "#0a2a38", "#39e0ff"]
    : s.base === "blueprint"
      ? ["#2c5aa8", "#3a6cbf", "#173c80", "#ffffff"]
      : s.base === "realistic"
        ? ["#c39a6b", "#f3eadb", "#d9c6aa", "#8b745b"]
        : ["#eceff3", "#ffffff", "#c9ced8", "#4a4e56"];
}

/** A little house in the colours of a style, for a tile where one chooses it (#838). It fills its box. */
export function styleHouse(s: Parameters<typeof swatch>[0]): TemplateResult {
  const { bg } = swatch(s);
  const [floor, light, dark, line] = houseInk(s);
  // prettier-ignore
  return html`<span class="sw-house" style="background:linear-gradient(${bg[0]},${bg[1]})" aria-hidden="true"><svg viewBox="0 0 120 66" stroke=${line} stroke-width="1.4" stroke-linejoin="round">
    ${svg`<path fill=${floor} d="M20 38 60 18 100 38 60 60z"/><path fill=${light} d="M20 38V22L60 4v14z"/><path fill=${dark} d="M60 18V4l40 18v16z"/><path fill=${light} d="m42 27 30 16.500V32L42 16z"/><path fill=${dark} d="m46 44 9-4.500 8 4-9 4.500zM46 44v4l8 4.500V48z"/><circle cx="82" cy="33" r="3.500" fill="#ffd98a" stroke="none"/><circle cx="82" cy="33" r="8" fill="#ffd98a" opacity=".28" stroke="none"/>`}
  </svg></span>`;
}

export const houseCss = css`
  .sw-house {
    display: grid;
    place-items: center;
    height: 66px;
    overflow: hidden;
    border-radius: 10px;
  }
  .sw-house svg {
    display: block;
    width: 100%;
    height: 88%;
  }
`;

/** The picture of a style in a pack that is not here yet. */
export const packSwatch = (pack: { id: string; name: string }, s: PackStyle): TemplateResult => styleSwatch(packStyle(pack, s));

export const swatchCss = css`
  .sw {
    display: flex;
    align-items: flex-end;
    gap: 3px;
    height: 40px;
    padding: 4px;
    border-radius: 6px;
  }
  .sw i {
    flex: 1;
    height: 16px;
    border-radius: 3px;
    border: 1px solid rgba(128, 128, 128, 0.4);
  }
`;
