// An own style as the files hold it: the styles.json of a pack (make-pack/pack-files.ts) and the file of one style
// (style-file.ts, #838).

import { fileStem } from "./export/files.ts";
import type { CustomStyle } from "./looks.ts";

/** One style of a pack: an own style, its id in the pack and its names. */
export interface PickedStyle {
  own: CustomStyle;
  id: string;
  names: Record<string, string>;
}

const round = (v: number): number => Math.round(v * 1000) / 1000;

/** An own style as a pack holds it. The shadows and the light by direction are left out: they draw nothing. */
export function styleEntry({ own, id, names }: PickedStyle): Record<string, unknown> {
  const p = own.palette;
  return {
    id,
    name: names,
    base: own.base,
    ...(p ? { palette: { line: p.line, dark: p.dark, light: p.light, hue: round(p.hue), lift: round(p.lift), contrast: round(p.contrast) } } : {}),
    ...(own.natural ? { natural: true, floors: round(own.floors ?? 1), cutDark: own.cutDark !== false, ...(own.dim ? { dim: round(own.dim) } : {}) } : {}),
    ...(own.signal === false ? { signal: false } : {}),
    ...(own.ao ? { ao: round(own.ao) } : {}),
    ...(own.bg ? { bg: own.bg } : {}),
  };
}

/** The id of a style from its name: "Alter Hafen" -> "alter_hafen"; one that is `used` already gets a number. */
export function styleIdOf(name: string, used: readonly string[] = []): string {
  const plain = fileStem(name).replace(/-/g, "_");
  const stem = (plain === "home" && !/home/i.test(name) ? "style" : plain).slice(0, 27);
  for (let n = 1; ; n++) {
    const id = n === 1 && stem !== "style" ? stem : `${stem}_${n}`;
    if (!used.includes(id)) return id;
  }
}
