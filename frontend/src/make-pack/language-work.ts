// The texts of a language pack while somebody works on them: what is there already, what is still English, and the work
// file. The work file is a strings.json that Home 3D takes as it is: a text nobody has translated yet stands there in
// English, which is what shows without it. Texts only Home 3D may word are not in it.

import protectedTexts from "../../../custom_components/home_3d/protected_texts.json" with { type: "json" };
import { placeholders } from "./pack-rules.ts";

export type Table = Record<string, string>;

export const PROTECTED: ReadonlySet<string> = new Set(protectedTexts.keys);

/** Whether there is something to translate in a text ("≥ {n}" is the same everywhere). */
export const hasWords = (english: string): boolean => /\p{L}{2}/u.test(english.replace(/\{\w+\}/g, ""));

/** The texts a pack of anybody may word, in the order of the tables: those every page shows come first. */
export const openKeys = (english: Table): string[] => Object.keys(english).filter((k) => !PROTECTED.has(k));

/** The strings.json to work on: the texts nobody has translated first, then the ones that are there. */
export function workFile(english: Table, now: Table): Table {
  const keys = openKeys(english);
  const todo = (k: string): boolean => hasWords(english[k]!) && (now[k] ?? english[k]) === english[k];
  return Object.fromEntries([...keys.filter(todo), ...keys.filter((k) => !todo(k))].map((k) => [k, now[k] ?? english[k]!]));
}

export interface LanguageReport {
  /** Texts there are to translate, and how many of them the pack has in its language. */
  total: number;
  done: number;
  percent: number;
  /** Keys whose text is the English one. */
  same: string[];
  /** Placeholders that are missing or that the text does not have. */
  placeholders: { key: string; missing: string[]; extra: string[] }[];
  /** Texts of Home 3D alone, and keys this version does not know: both are not used. */
  protected: string[];
  unknown: string[];
  /** Much longer than the English. */
  long: string[];
}

/** What a pack's texts do; `broken` ones (their own faults say why) count as missing. `keepSame`: equal to the English on purpose. */
export function reportOf(strings: Table, english: Table, broken: ReadonlySet<string> = new Set(), keepSame = false): LanguageReport {
  const open = openKeys(english).filter((k) => hasWords(english[k]!));
  const given = open.filter((k) => k in strings && !broken.has(k));
  const same = given.filter((k) => strings[k] === english[k]);
  const wrong = Object.keys(strings)
    .filter((k) => k in english && !PROTECTED.has(k) && !broken.has(k))
    .map((key) => {
      const [ours, theirs] = [placeholders(english[key]!), placeholders(strings[key]!)];
      return { key, missing: ours.filter((p) => !theirs.includes(p)), extra: theirs.filter((p) => !ours.includes(p)) };
    })
    .filter((f) => f.missing.length || f.extra.length);
  const bad = new Set(wrong.map((f) => f.key));
  const done = given.filter((k) => !bad.has(k)).length - (keepSame ? 0 : same.length);
  return {
    total: open.length,
    done,
    percent: open.length ? Math.floor((done / open.length) * 100) : 0,
    same,
    placeholders: wrong,
    protected: Object.keys(strings).filter((k) => PROTECTED.has(k)),
    unknown: Object.keys(strings).filter((k) => !(k in english) && !PROTECTED.has(k) && !broken.has(k)),
    long: given.filter((k) => isLong(english[k]!, strings[k]!)),
  };
}

/** A text that will not fit where the English does. */
const isLong = (english: string, text: string): boolean => (english.length <= 12 ? text.length > 30 : english.length >= 20 && text.length > 3 * english.length);

/**
 * The texts to install or to share: without those that are still English, that nobody uses or that are wrong. `ours`: what
 * Home 3D's own pack of the language says; a text that is the same as there is left out too, so that the pack holds only
 * the changes and a later, better text of that pack still shows.
 */
export function cleanStrings(strings: Table, english: Table, broken: ReadonlySet<string>, keepSame: boolean, ours: Table = {}): Table {
  const wrong = new Set(reportOf(strings, english, broken).placeholders.map((f) => f.key));
  return Object.fromEntries(
    Object.keys(english)
      .filter((k) => k in strings && !PROTECTED.has(k) && !broken.has(k) && !wrong.has(k))
      .filter((k) => (ours[k] !== undefined ? strings[k] !== ours[k] : strings[k] !== english[k] || keepSame))
      .map((k) => [k, strings[k]!]),
  );
}

// ---------------------------------------------------------------------------------------------------- languages

/** Languages with a two-letter code; the browser knows their names. English is built in. */
const CODES =
  "af ak am ar as ay az be bg bm bn bo br bs ca ce co cs cv cy da de dv dz ee el eo es et eu fa ff fi fil fo fr fy ga gd gl gn gsw gu gv ha haw he hi hr hsb ht hu hy ia id ig is it ja jv ka kk kl km kn ko ks ku kw ky la lb lg ln lo lt lv mg mi mk ml mn mr ms mt my nb ne nl nn nso ny oc om or os pa pl ps pt qu rm ro ru rw sa sc sd se si sk sl sm sn so sq sr st su sv sw ta te tg th ti tk tn to tr ts tt ug uk ur uz vi wa wo xh yi yo zh zh-hant zu";

/** The language codes to choose from, by the name each has in the language of the page. */
export function languageCodes(name: (code: string) => string): string[] {
  return CODES.split(" ").sort((a, b) => name(a).localeCompare(name(b)));
}
