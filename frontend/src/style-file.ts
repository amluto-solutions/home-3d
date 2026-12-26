// An own style as a file (#838): what "Save as a file" writes and "Open a style file" reads. The file is the
// styles.json of a style pack with one style in it, so it can also go into a pack as it is. Everything read is cleaned
// (looks.ts): a file from somebody else holds numbers, colours and a name, nothing that runs.

import { cleanOwnStyle, newStyleId, type CustomStyle } from "./looks.ts";
import { nameIn } from "./style-names.ts";
import { styleEntry, styleIdOf } from "./style-entry.ts";

/** Longer files are no styles: nothing of that size is read. */
export const MAX_STYLE_FILE = 2_000_000;

export function styleFile(own: CustomStyle, language: string): File {
  const id = styleIdOf(own.name);
  const lang = language.toLowerCase().startsWith("zh-hant") ? "zh-hant" : language.toLowerCase().split(/[-_]/)[0]!;
  return new File([`${JSON.stringify({ styles: [styleEntry({ own, id, names: { [lang]: own.name } })] }, null, 2)}\n`], `${id}.style.json`, { type: "application/json" });
}

/** The styles of a file's text, each with a fresh id; none when it is no style file. */
export function readStyles(text: string, language: string): CustomStyle[] {
  let data: unknown;
  try {
    data = JSON.parse(text.replace(/^\uFEFF/, ""));
  } catch {
    return [];
  }
  const list = (data as { styles?: unknown } | null)?.styles;
  if (!Array.isArray(list)) return [];
  return list.flatMap((raw: Record<string, unknown> | null) => {
    if (!raw || typeof raw !== "object" || typeof raw.base !== "string") return [];
    const names = raw.name && typeof raw.name === "object" ? Object.fromEntries(Object.entries(raw.name).filter(([, v]) => typeof v === "string")) : {};
    const name = typeof raw.name === "string" ? raw.name : nameIn(names as Record<string, string>, language);
    // what a pack leaves out is off
    const own = cleanOwnStyle({ ...raw, id: newStyleId(), name, floors: raw.floors ?? 0, cutDark: raw.cutDark === true });
    return own ? [own] : [];
  });
}

/** Two styles that look the same and have the same name. */
export const sameStyle = (a: CustomStyle, b: CustomStyle): boolean => a.name === b.name && JSON.stringify(look(a)) === JSON.stringify(look(b));
const look = (s: CustomStyle) => styleEntry({ own: cleanOwnStyle(s) ?? s, id: "x", names: {} });
