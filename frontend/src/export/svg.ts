// Drawing sheets as one SVG file (#634): sizes in millimetres, so it prints to scale. Several sheets (all floors)
// stand one under the other in the same file.

import type { PathCmd, Sheet, SheetItem } from "./sheet.ts";

const GAP = 10;
const r = (v: number) => String(Math.round(v * 1000) / 1000);
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function pathData(d: readonly PathCmd[]): string {
  return d.map((c) => c[0] + c.slice(1).map((v) => r(v as number)).join(" ")).join("");
}

function item(it: SheetItem): string {
  if (it.k === "path") {
    const a = [`d="${pathData(it.d)}"`, `fill="${it.fill ?? "none"}"`];
    if (it.stroke) a.push(`stroke="${it.stroke}"`, `stroke-width="${r(it.width ?? 0.25)}"`, `stroke-linejoin="round"`);
    if (it.dash) a.push(`stroke-dasharray="${it.dash.map(r).join(" ")}"`);
    return `<path ${a.join(" ")}/>`;
  }
  const a = [`x="${r(it.x)}"`, `y="${r(it.y)}"`, `font-size="${r(it.size)}"`, `fill="${it.color ?? "#000"}"`];
  if (it.anchor !== "start") a.push(`text-anchor="${it.anchor}"`);
  if (it.bold) a.push(`font-weight="bold"`);
  if (it.halo) a.push(`stroke="${it.halo}" stroke-width="0.8" stroke-linejoin="round" paint-order="stroke"`);
  if (it.angle) a.push(`transform="rotate(${r(it.angle)} ${r(it.x)} ${r(it.y)})"`);
  return `<text ${a.join(" ")}>${esc(it.text)}</text>`;
}

/** The sheets as an SVG document (text). */
export function sheetsToSvg(sheets: readonly Sheet[]): string {
  const w = Math.max(...sheets.map((s) => s.w));
  const h = sheets.reduce((n, s) => n + s.h, 0) + GAP * (sheets.length - 1);
  let y = 0;
  const body = sheets.map((s) => {
    const g = `<g transform="translate(0 ${r(y)})"><rect width="${r(s.w)}" height="${r(s.h)}" fill="#fff"/>${s.items.map(item).join("")}</g>`;
    y += s.h + GAP;
    return g;
  });
  const title = sheets.length === 1 ? sheets[0].title : sheets[0]?.title.split(" – ")[0] ?? "";
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${r(w)}mm" height="${r(h)}mm" viewBox="0 0 ${r(w)} ${r(h)}" font-family="Helvetica, Arial, sans-serif"><title>${esc(title)}</title>${body.join("")}</svg>
`;
}
