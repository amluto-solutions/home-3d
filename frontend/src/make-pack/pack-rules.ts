// The rules of a style pack and a language pack, for the page: the same ones custom_components/home_3d/packs.py checks
// at an import (that file decides; tests/pack_vectors holds both to the same answer, pack-rules.test.ts). Here they give
// every fault, not only the first, and a text that says what to change. Pure functions: no Home Assistant, no page.

export const PACK_FORMAT = "home3d-pack";
export const PACK_VERSION = 2;
export const PACK_FILE = "pack.json";
export const STYLES_FILE = "styles.json";
export const STRINGS_FILE = "strings.json";

export const LIMITS = { part: 30, name: 80, description: 400, note: 200, release: 100_000, file: 50_000, stringsFile: 400_000, strings: 10_000, string: 2_000, styles: 40, styleNames: 10, styleName: 40, styleRef: 54 } as const;
export const STYLE_BASES = ["neon", "day", "blueprint", "realistic"] as const;
export const STYLE_CONTRAST = { line: 1.5, faces: 1.2, background: 1.3 } as const;
/** The numbers of a style and their range. */
export const STYLE_RANGES = { floors: [0, 1], sun: [0, 0.7], ao: [0, 0.7], dim: [0, 0.9] } as const;
export const PALETTE_RANGES = { hue: [0, 1], lift: [0, 0.6], contrast: [0.5, 4] } as const;
const STYLE_SWITCHES = ["natural", "signal", "shadows", "cutDark"] as const;

export const RESERVED_WORDS = ["amluto", "home3d", "homeassistant"];
export const RESERVED_NAMES = ["official", "admin", "moderator", "support", "staff", "security", "system", "household"];
export const STYLE_NAMES = [
  "neon", "standard", "blueprint", "high contrast", "contrast", "day", "light", "focus", "night", "dark", "synthwave", "synth", "retro", "party", "realistic", "real", "photo",
  "cozy", "cosy", "homely", "evening", "cozy evening", "cosy evening", "homely evening", "winter", "winter evening", "christmas", "model", "architectural model", "architect", "white",
  "pastel", "colourful", "colorful", "kids", "warm", "wood", "paper", "wood and paper", "auto", "theme", "house", "reset",
];
/** Letters and digits drawn alike: every one of the string reads as the key. */
export const LOOKS: Record<string, string> = {
  a: "\u0430\u03b1\u0251\u1d00", c: "\u0441\u03f2\u1d04", d: "\u0501\u0111\u1d05", e: "\u0435\u03b5\u1d07", h: "\u043d\u04bb\u03b7\u0127\u029c", l: "1i|\u0456\u04cf\u03b9\u0131\u0142\u029f\u026a",
  m: "\u043c\u03bc\u1d0d", n: "\u0578\u03bd\u0274", o: "0\u043e\u03bf\u00f8\u0585\u1d0f", p: "\u0440\u03c1\u1d18", s: "\u0455\ua731", t: "\u0442\u03c4\u0167\u1d1b", u: "\u03c5\u057d\u1d1c",
  y: "\u0443\u04af\u028f", 3: "\u0437\u0292\u025c",
};
const LETTER = /* @__PURE__ */ new Map(Object.entries(LOOKS).flatMap(([letter, looks]) => [...looks].map((c) => [c, letter] as const)));

export type Vars = Record<string, string | number>;

/** Something that keeps a pack from being installed. */
export interface Fault {
  /** The code Home 3D gives at an import (docs/styles.md and docs/languages.md list them). */
  code: string;
  /** The text that says what to change (an `mp_` key), and what fills it in. */
  text: string;
  vars?: Vars;
  /** The field of pack.json, the id of the style or the key of the text it is about. */
  at?: string;
}

const PART = "[a-z0-9][a-z0-9_-]{0,29}";
const PACK_ID = new RegExp(`^${PART}\\.${PART}$`);
const LICENCE = /^[A-Za-z0-9][A-Za-z0-9.+-]{1,39}$/;
const LANGUAGE = /^[a-z]{2,3}(-hant)?$/;
const STYLE_ID = /^[a-z0-9_]{1,30}$/;
const STRING_KEY = /^[a-z][a-z0-9_]{0,79}$/;
const HEX = /^#[0-9a-f]{6}$/i;
// \b as Python means it: a letter or digit of any script before the word makes it another word
const LINK = /(?:^|[^\p{L}\p{N}_])(?:(?:https?|ftp|f[iıİ]le|data|javascr[iıİ]pt|ma[iıİ]lto):|www\.)/iu;
const TEXT_LINK = /(?:^|[^\p{L}\p{N}_])(?:(?:https?|ftp):\/\/[\p{L}\p{N}_-]|(?:javascr[iıİ]pt|data|f[iıİ]le|ma[iıİ]lto):\S|www\.[\p{L}\p{N}_-])/iu;
// eslint-disable-next-line no-control-regex
const HIDDEN = /[\u0000-\u001f\u007f-\u009f\u00ad\u061c\u115f\u1160\u180e\u200b\u200e\u200f\u2028-\u202e\u2060-\u206f\u3164\ud800-\uf8ff\ufeff\uffa0\ufff0-\ufffb\ufffe\uffff\u{e0000}-\u{10ffff}]/gu;
const IN_TEXTS = "\n\r\t\u00ad\u200e\u200f";
const FLAG = /\u{1f3f4}[\u{e0020}-\u{e007e}]+\u{e007f}/gu;
const PLACEHOLDER = /\{([\p{L}\p{N}_]+)\}/gu;

/** How many characters a text has, as Python counts them (an emoji is one). */
export const chars = (s: string): number => [...s].length;

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/** Whether a joiner may stand next to a character: a letter or a sign on one of a script that joins, an emoji. */
const joins = (c: string): boolean => c > "\u007f" && /[\p{L}\p{M}\p{S}]/u.test(c);

/** The first character of a text that nobody sees, as "U+202E", or null; `allowed` ones are fine. */
export function hiddenIn(text: string, allowed = ""): string | null {
  // eslint-disable-next-line no-control-regex
  if (/^[\u0020-\u007e]*$/.test(text)) return null;
  const s = text.replace(FLAG, "");
  const name = (c: string) => `U+${c.codePointAt(0)!.toString(16).toUpperCase().padStart(4, "0")}`;
  for (const [c] of s.matchAll(HIDDEN)) if (!allowed.includes(c)) return name(c);
  const all = [...s];
  for (let i = 0; i < all.length; i++) {
    if (all[i] !== "\u200c" && all[i] !== "\u200d") continue;
    const before = all[i - 1];
    const after = all[i + 1];
    if (!before || !joins(before) || !(after ? joins(after) : /\p{Mn}/u.test(before))) return name(all[i]!);
  }
  return null;
}

/** What a name looks like: without case, accents, blanks and signs, and with one letter for all that are drawn alike. */
export function skeleton(text: string): string {
  // Python's casefold where it differs from lower case for the letters a name has
  const folded = text.normalize("NFKC").toLowerCase().replace(/ß/g, "ss").replace(/ς/g, "σ").replace(/ſ/g, "s").replace(/ŉ/g, "ʼn");
  return [...folded.normalize("NFKD")]
    .map((c) => LETTER.get(c) ?? c)
    .filter((c) => /[\p{L}\p{N}]/u.test(c))
    .join("")
    .replaceAll("rn", "m");
}

/** Whether a name holds a word that belongs to Home 3D. */
const namesUs = (name: string): boolean => RESERVED_WORDS.some((w) => skeleton(name).includes(skeleton(w)));

/** Whether a publisher or the first part of a pack id looks like Home 3D's own. */
export const looksReserved = (name: string, whole: boolean): boolean => namesUs(name) || (whole && RESERVED_NAMES.some((w) => skeleton(w) === skeleton(name)));

/** The contrast of two colours "#rrggbb" as WCAG counts it: 1 (the same) to 21. */
export function contrast(one: string, other: string): number {
  const [a, b] = [one, other].map((c) => {
    const [r, g, bl] = [1, 3, 5].map((at) => parseInt(c.slice(at, at + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)) as [number, number, number];
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl + 0.05;
  }) as [number, number];
  return Math.max(a, b) / Math.min(a, b);
}

/** The names of the {placeholders} in a text, each once and in order. */
export const placeholders = (text: string): string[] => [...new Set([...text.matchAll(PLACEHOLDER)].map((m) => m[1]!))].sort();

/** The first text of some JSON with a link in it, and the field it is in. */
function linkIn(data: unknown, at = ""): { at: string } | null {
  if (typeof data === "string") return LINK.test(data) ? { at } : null;
  const values = Array.isArray(data) ? data.map((v) => [at, v] as const) : isObject(data) ? Object.entries(data) : [];
  for (const [key, v] of values) {
    const found = linkIn(v, key);
    if (found) return found;
  }
  return null;
}

// ---------------------------------------------------------------------------------------------------- one field

const bad = (text: string, at: string, vars: Vars = {}, code = "invalid_content"): Fault => ({ code, text, at, vars: { field: at, ...vars } });

function textFault(at: string, v: unknown, max: number, min = 1, allowed = ""): Fault | null {
  if (typeof v !== "string") return bad("mp_need_text", at);
  if (chars(v) < min || chars(v) > max) return bad(min ? "mp_length" : "mp_length_most", at, { max, n: chars(v) });
  const found = hiddenIn(v, allowed);
  return found ? bad("mp_hidden", at, { char: found }) : null;
}

const numberFault = (at: string, v: unknown, [min, max]: readonly [number, number]): Fault | null => (typeof v === "number" && v >= min && v <= max ? null : bad("mp_range", at, { min, max }));
const colourFault = (at: string, v: unknown): Fault | null => (typeof v === "string" && HEX.test(v) ? null : bad("mp_colour", at));

/** Fields that no pack may have (a typing mistake is one too). */
const unknownFields = (data: Record<string, unknown>, known: readonly string[]): Fault[] =>
  Object.keys(data)
    .filter((k) => !known.includes(k))
    .map((k) => bad("mp_unknown_field", k));

// ---------------------------------------------------------------------------------------------------- pack.json

/** The id of a pack, checked while it is typed. */
export function packIdFault(id: unknown): Fault | null {
  if (typeof id !== "string" || !PACK_ID.test(id)) return bad("mp_bad_id", "id");
  return looksReserved(id.split(".")[0]!, false) ? { code: "reserved_id", text: "mp_reserved", at: "id", vars: { name: id.split(".")[0]! } } : null;
}

export function publisherFault(v: unknown): Fault | null {
  const fault = textFault("publisher", v, LIMITS.name);
  if (fault) return fault;
  if (LINK.test(v as string)) return bad("mp_link", "publisher", {}, "not_data");
  return looksReserved(v as string, true) ? { code: "reserved_id", text: "mp_reserved", at: "publisher", vars: { name: v as string } } : null;
}

/** A name, a description or a release note, checked while it is typed. */
export function plainFault(at: "name" | "description" | "release_note", v: string): Fault | null {
  const fault =
    at === "name" ? textFault(at, v, LIMITS.name) : at === "description" ? textFault(at, v, LIMITS.description, 0, IN_TEXTS) : textFault(at, v, LIMITS.note, 0);
  return fault ?? (LINK.test(v) ? bad("mp_link", at, {}, "not_data") : null);
}

const PACK_FIELDS = ["format", "version", "id", "name", "publisher", "licence", "release", "description", "release_note", "kind", "language"];

/** Every fault of a pack.json (parsed). */
export function packFaults(data: unknown): Fault[] {
  const link = linkIn(data);
  if (!isObject(data) || data.format !== PACK_FORMAT) return [...(link ? [bad("mp_link", link.at, {}, "not_data")] : []), { code: "not_a_pack", text: "mp_not_a_pack", at: "format", vars: { field: "format" } }];
  const pack = { ...data };
  if (!("licence" in pack) && "license" in pack) {
    pack.licence = pack.license;
    delete pack.license;
  }
  const out: (Fault | null)[] = link ? [bad("mp_link", link.at, {}, "not_data")] : [];
  // an empty one of any type is none
  if (!pack.licence || (typeof pack.licence === "object" && !Object.keys(pack.licence).length)) out.push(bad("mp_no_licence", "licence", {}, "no_licence"));
  else if (typeof pack.licence !== "string" || !LICENCE.test(pack.licence)) out.push(bad("mp_bad_licence", "licence"));
  if (pack.version !== PACK_VERSION) out.push(bad("mp_version", "version"));
  for (const need of ["id", "name", "publisher"]) if (!(need in pack)) out.push(bad("mp_missing", need));
  if ("id" in pack) out.push(packIdFault(pack.id));
  if ("name" in pack) out.push(textFault("name", pack.name, LIMITS.name));
  if ("publisher" in pack) out.push(link?.at === "publisher" ? null : publisherFault(pack.publisher));
  if ("release" in pack && !(Number.isInteger(pack.release) && numberFault("release", pack.release, [1, LIMITS.release]) === null)) out.push(bad("mp_whole", "release", { max: LIMITS.release }));
  if ("description" in pack) out.push(textFault("description", pack.description, LIMITS.description, 0, IN_TEXTS));
  if ("release_note" in pack) out.push(textFault("release_note", pack.release_note, LIMITS.note, 0));
  if ("kind" in pack && !["furniture", "language", "style"].includes(pack.kind as string)) out.push(bad("mp_one_of", "kind", { list: "furniture, style, language" }, "needs_update"));
  if ("language" in pack && (typeof pack.language !== "string" || !LANGUAGE.test(pack.language))) out.push(bad("mp_bad_language", "language"));
  else if ("language" in pack && pack.kind !== "language") out.push(bad("mp_language_kind", "language"));
  else if (!("language" in pack) && pack.kind === "language") out.push(bad("mp_missing", "language"));
  else if (pack.kind === "language" && usualCode(pack.language as string)) out.push(bad("mp_lang_usual", "language", { code: usualCode(pack.language as string)! }));
  return [...out.filter((f): f is Fault => !!f), ...unknownFields(pack, PACK_FIELDS)];
}

/** The usual code of a language when somebody typed another one ("ukr" -> "uk"); null when it is the usual one. */
export function usualCode(code: string): string | null {
  if (code === "zh-hant") return null;
  try {
    const short = Intl.getCanonicalLocales(code)[0]!.split("-")[0]!.toLowerCase();
    const usual = short === "no" ? "nb" : short;
    return usual === code ? null : usual;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------------------------------- styles.json

/** A style's name in one language, checked while it is typed. */
export function styleNameFault(v: unknown, at: string): Fault | null {
  const fault = textFault("name", v, LIMITS.styleName);
  if (fault) return { ...fault, at };
  const name = v as string;
  if (/^\s|[<>]/.test(name)) return bad("mp_style_signs", at, { field: "name" });
  if (LINK.test(name)) return bad("mp_link", at, { field: "name" }, "not_data");
  return takenFault(name, at);
}

/** A name or an id that belongs to one of Home 3D's own styles, or to Home 3D. */
function takenFault(name: string, at: string): Fault | null {
  const looks = skeleton(name);
  if (STYLE_NAMES.some((w) => skeleton(w) === looks)) return { code: "style_name_taken", text: "mp_style_taken", at, vars: { name } };
  return namesUs(name) ? { code: "reserved_id", text: "mp_reserved", at, vars: { name } } : null;
}

const STYLE_FIELDS = ["id", "name", "base", "palette", "bg", ...STYLE_SWITCHES, ...Object.keys(STYLE_RANGES)];
const COLOURS = ["line", "dark", "light"] as const;

/** Every fault of one style of a pack. */
export function styleFaults(style: unknown, packId: string): Fault[] {
  if (!isObject(style)) return [bad("mp_not_a_style", "styles")];
  const id = typeof style.id === "string" ? style.id : "";
  const at = id || "styles";
  const out: (Fault | null)[] = [];
  // every fault says which style it is about
  const add = (f: Fault | null): void => void out.push(f && { ...f, at });
  if (!STYLE_ID.test(id)) add(bad("id" in style ? "mp_bad_style_id" : "mp_missing", "id"));
  else {
    add(takenFault(id, at));
    const n = packId.length + 1 + id.length;
    if (n > LIMITS.styleRef) add(bad("mp_ref_long", at, { n, max: LIMITS.styleRef }));
  }
  if (!isObject(style.name)) add(bad("name" in style ? "mp_style_name_form" : "mp_missing", "name"));
  else {
    const names = Object.entries(style.name);
    if (!names.length || names.length > LIMITS.styleNames) add(bad("mp_style_names", "name", { max: LIMITS.styleNames }));
    for (const [code, name] of names) {
      if (!LANGUAGE.test(code)) add(bad("mp_style_language", "name", { code }));
      else add(styleNameFault(name, at));
    }
  }
  if (!STYLE_BASES.includes(style.base as never)) add(bad("base" in style ? "mp_one_of" : "mp_missing", "base", { list: STYLE_BASES.join(", ") }, "base" in style ? "needs_update" : "invalid_content"));
  for (const key of STYLE_SWITCHES) if (key in style && typeof style[key] !== "boolean") add(bad("mp_switch", key));
  for (const [key, range] of Object.entries(STYLE_RANGES)) if (key in style) add(numberFault(key, style[key], range));
  const bg = style.bg;
  const bgOk = Array.isArray(bg) && bg.length === 2 && bg.every((c) => !colourFault("bg", c));
  if ("bg" in style && !bgOk) add(bad("mp_bg", "bg"));
  if ("palette" in style) {
    const p = style.palette;
    if (!isObject(p)) add(bad("mp_palette", "palette"));
    else {
      for (const key of COLOURS) add(key in p ? colourFault(key, p[key]) : bad("mp_missing", key));
      for (const [key, range] of Object.entries(PALETTE_RANGES)) if (key in p) add(numberFault(key, p[key], range));
      for (const f of unknownFields(p, [...COLOURS, ...Object.keys(PALETTE_RANGES)])) add(f);
      if (style.natural === true) add(bad("mp_natural_palette", "palette"));
      if (COLOURS.every((k) => !colourFault(k, p[k]))) for (const f of contrastFaults(p as never, bgOk ? (bg as string[]) : [])) add(f);
    }
  }
  for (const f of unknownFields(style, STYLE_FIELDS)) add(f);
  return out.filter((f): f is Fault => !!f);
}

/** What of a palette can hardly be told apart. */
export function contrastFaults(p: { line: string; dark: string; light: string }, bg: readonly string[] | null | undefined): Fault[] {
  const seen = {
    line: Math.max(contrast(p.line, p.dark), contrast(p.line, p.light)),
    faces: contrast(p.dark, p.light),
    background: Math.min(21, ...(bg ?? []).map((c) => contrast(p.line, c))),
  };
  return (Object.keys(STYLE_CONTRAST) as (keyof typeof STYLE_CONTRAST)[])
    .filter((k) => seen[k] < STYLE_CONTRAST[k])
    .map((k) => ({ code: "style_contrast", text: `mp_contrast_${k}`, vars: { n: (Math.floor(seen[k] * 100) / 100).toFixed(2), min: STYLE_CONTRAST[k] } }));
}

/** Every fault of a styles.json (parsed). */
export function stylesFaults(data: unknown, packId: string): Fault[] {
  const list = isObject(data) ? data.styles : undefined;
  if (!isObject(data) || !Array.isArray(list) || !list.length) return [bad("mp_styles_list", "styles")];
  if (list.length > LIMITS.styles) return [bad("mp_styles_many", "styles", { n: list.length, max: LIMITS.styles }, "too_many_items")];
  const link = linkIn(data);
  const out = [...(link ? [bad("mp_link", link.at, {}, "not_data")] : []), ...unknownFields(data, ["styles"]), ...list.flatMap((s) => styleFaults(s, packId))];
  const ids = list.map((s) => (isObject(s) ? s.id : undefined)).filter((id) => typeof id === "string");
  for (const id of new Set(ids.filter((v, i) => ids.indexOf(v) !== i))) out.push(bad("mp_style_twice", id as string));
  return out;
}

// ---------------------------------------------------------------------------------------------------- strings.json

/** What is wrong with one text of a language pack. */
export function stringFault(key: string, value: unknown): Fault | null {
  if (!STRING_KEY.test(key)) return bad("mp_bad_key", key.slice(0, 60));
  if (value === "") return bad("mp_empty", key);
  if (typeof value !== "string") return bad("mp_need_text", key);
  if (chars(value) > LIMITS.string) return bad("mp_length", key, { max: LIMITS.string, n: chars(value) });
  if (TEXT_LINK.test(value)) return bad("mp_link", key, {}, "not_data");
  const found = hiddenIn(value, IN_TEXTS);
  return found ? bad("mp_hidden", key, { char: found }) : null;
}

/** Every fault of a strings.json (parsed). */
export function stringsFaults(data: unknown): Fault[] {
  if (!isObject(data) || !Object.keys(data).length) return [bad("mp_strings_list", STRINGS_FILE)];
  const all = Object.entries(data);
  if (all.length > LIMITS.strings) return [bad("mp_strings_many", STRINGS_FILE, { n: all.length, max: LIMITS.strings }, "too_many_items")];
  return all.map(([k, v]) => stringFault(k, v)).filter((f): f is Fault => !!f);
}
