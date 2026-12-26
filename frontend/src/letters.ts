// Letters broken by an import (#817): a plan written as UTF-8 and read as Windows-1252 has "KÃ¼che" for "Küche" and
// "12 Ã— 400 W" for "12 × 400 W". The text is turned back into its bytes and read again. Only a text whose every letter
// fits is changed, so "CAFÉ" and "Ærø" stay as they are. Pure code.

/** What Windows-1252 has at 0x80 to 0x9F (0: nothing, a reader leaves the control character there). */
const CP1252 = [
  0x20ac, 0, 0x201a, 0x0192, 0x201e, 0x2026, 0x2020, 0x2021, 0x02c6, 0x2030, 0x0160, 0x2039, 0x0152, 0, 0x017d, 0, 0, 0x2018, 0x2019, 0x201c, 0x201d, 0x2022, 0x2013,
  0x2014, 0x02dc, 0x2122, 0x0161, 0x203a, 0x0153, 0, 0x017e, 0x0178,
];
const BYTE = new Map(CP1252.flatMap((c, i) => (c ? [[c, 0x80 + i] as const] : [])));

/** A text may have been through it more than once ("KÃƒÂ¼che"); more often than this is no accident any more. */
const MOST_TIMES = 3;

const utf8 = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });

function once(text: string): string | null {
  const bytes = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    const b = c <= 0xff ? c : BYTE.get(c);
    if (b === undefined) return null;
    bytes[i] = b;
  }
  try {
    return utf8.decode(bytes);
  } catch {
    return null;
  }
}

/** The text with its letters repaired; the same text when nothing is broken. */
export function repairText(text: string): string {
  let out = text;
  for (let n = 0; n < MOST_TIMES && /[^\x00-\x7f]/.test(out); n++) {
    const next = once(out);
    if (next === null || next === out) break;
    out = next;
  }
  return out;
}

/** Repairs every text of a plan (or of a part of it) in place, but for the packs' own recipes; how many changed. */
export function repairLetters(node: unknown): number {
  if (!node || typeof node !== "object") return 0;
  let changed = 0;
  const holder = node as Record<string, unknown>;
  for (const [key, v] of Object.entries(holder)) {
    if (key === "recipes") continue;
    if (typeof v !== "string") {
      changed += repairLetters(v);
      continue;
    }
    const good = repairText(v);
    if (good === v) continue;
    holder[key] = good;
    changed++;
  }
  return changed;
}
