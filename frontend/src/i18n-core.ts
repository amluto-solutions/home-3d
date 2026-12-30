// How texts are looked up and loaded (#196): the language a page shows, its texts from language packs, English as the
// fallback (#217: there is no other source of texts). No table here: i18n.ts holds the English one and registers it, so
// the editor and card editor bundles can share it (i18n-borrowed.ts) instead of carrying a copy each.

import type { I18nKey } from "./i18n.ts";
import { iso } from "./text-direction.ts";
import type { HomeAssistant } from "./types.ts";

export { iso, markLanguage } from "./text-direction.ts";

/**
 * English is built in; every other language is loaded once when Home Assistant runs in it (#196), so wall tablets
 * never load texts they do not need. Its texts come from language packs in Home Assistant (`home_3d/languages/get`): the
 * four that come with Home 3D (#791) and the ones installed from a folder or GitHub, like furniture packs. A key a pack lacks shows in English.
 */
type Table = Record<string, string>;
// shared on the page: every bundle that names texts carries its own copy of this module, and a language one of them
// loaded is at hand in the others at once (no English flash, no second fetch). The English table is the main bundle's
// (i18n.ts registers it); the editor and card-editor bundles borrow it (#196, i18n-borrowed.ts).
interface Shared {
  extra: Map<string, Table>;
  pending: Map<string, Promise<void>>;
  en?: Table;
  /** This device's chosen language (#292); undefined: not read yet, null: follow Home Assistant. */
  chosen?: string | null;
  /** The pack that has this page's language while none here does (#791), as Home Assistant told an editor. */
  offer?: LanguageOffer | null;
  /** Loads the English texts of the lazy bundles (the main bundle sets it, i18n.ts). */
  late?: () => Promise<void>;
}
const shared: Shared = ((globalThis as { __home3dLanguages?: Shared }).__home3dLanguages ??= { extra: new Map(), pending: new Map() });
const { extra, pending } = shared;

/**
 * Make `table` the page's English texts (i18n.ts, in the main bundle). A page can run two copies of the main bundle
 * (#218: one a cached page still names), and the lazy bundles borrow whatever is registered (#238): the tables are
 * merged, the later one's texts first, so a key either copy knows never shows as its key.
 */
export function registerEnglish(table: Table): void {
  shared.en = shared.en && shared.en !== table ? { ...shared.en, ...table } : table;
}

/** The main bundle's way to fetch the English texts that only the lazy bundles show (i18n-late.ts). */
export function setLateTexts(load: () => Promise<void>): void {
  let loading: Promise<void> | undefined;
  shared.late = () =>
    (loading ??= load().catch((err: unknown) => {
      loading = undefined;
      throw err;
    }));
}

/** Resolves once the English texts of the editor, Settings, time travel … are registered (at once where there is nothing to load). */
export function lateTextsReady(): Promise<void> {
  return shared.late ? shared.late() : Promise.resolve();
}

/** The page's English texts (empty until the main bundle registered them). */
export function english(): Table {
  return shared.en ?? {};
}

/** The pref this device keeps its language choice in ("home3d.language"; absent or "auto": follow Home Assistant, #292). */
export const LANGUAGE_PREF = "home3d.language";

/** A language's code: its base code, or "zh-hant" (Traditional Chinese has texts of its own, #649). */
const CODE = /^[a-z]{2,3}(-hant)?$/;

/** Use `code` instead of Home Assistant's language on this page (null or "auto": follow Home Assistant again). */
export function setChosenLanguage(code: string | null | undefined): void {
  shared.chosen = code && code !== "auto" && CODE.test(code.toLowerCase()) ? code.toLowerCase() : null;
}

/** The language this device chose, read from its pref once; null: it follows Home Assistant. */
export function chosenLanguage(): string | null {
  if (shared.chosen === undefined) {
    try {
      setChosenLanguage(localStorage.getItem(LANGUAGE_PREF));
    } catch {
      shared.chosen = null;
    }
  }
  return shared.chosen ?? null;
}

/** The language a Home Assistant language reads (its base code, "de" of "de-AT"); null: English, built in. This device's own choice (#292) comes first. */
export function languageCode(lang: string | undefined): string | null {
  const raw = (chosenLanguage() ?? lang ?? navigator.language ?? "en").toLowerCase();
  // plain "no" (Norwegian) reads as Bokmål
  // Chinese in the Traditional script (Taiwan, Hong Kong, Macau) has its own texts (ported from NeonPlan 3D 4.2.0, MIT, Mastershort)
  // "iw" is the old code of Hebrew, which some clients still send
  const code = /^iw\b/.test(raw) ? "he" : raw.startsWith("no") ? "nb" : /^zh[-_](hant|tw|hk|mo)/.test(raw) ? "zh-hant" : raw.split(/[-_]/)[0]!;
  return code === "en" || !CODE.test(code) ? null : code;
}

/** Whether the texts for a language are at hand (English, or already loaded). */
export function languageReady(lang: string | undefined): boolean {
  const code = languageCode(lang);
  return !code || extra.has(code);
}

/** Put a language's texts in place without loading them (tests); a key the table lacks still falls back to English. */
export function useLanguage(code: string, table: Table): void {
  extra.set(code, table);
}

/** A language that is a pack of its own (#791), offered to an editor once: the texts of the message are in that language. */
export interface LanguageOffer {
  /** The pack. */
  id: string;
  /** The language's own name. */
  name: string;
  texts: Record<"lang_offer" | "lang_offer_add" | "left_title" | "left_text" | "left_text_one" | "left_later", string>;
  language: string;
}

/** What `languages/get` answers (#196). */
interface LanguageAnswer {
  hash: string;
  strings?: Table;
  offer?: Omit<LanguageOffer, "language">;
}

/** The language to offer on this page; none once it is answered or its pack is here. */
export function languageOffer(): LanguageOffer | null {
  return shared.offer ?? null;
}

/** The offer was answered. */
export function endLanguageOffer(): void {
  shared.offer = null;
}

/** Something that reaches Home Assistant (a hass). */
type Caller = { callWS<T>(msg: Record<string, unknown>): Promise<T> };

const CACHE = "home3d.lang.";

/** The pack texts this browser kept for a language, by their hash (a wall tablet does not fetch them again). */
function cached(code: string): { hash: string; strings: Table } | null {
  try {
    const kept = JSON.parse(localStorage.getItem(CACHE + code) ?? "null") as { hash?: unknown; strings?: unknown } | null;
    return kept && typeof kept.hash === "string" && kept.strings && typeof kept.strings === "object" ? (kept as { hash: string; strings: Table }) : null;
  } catch {
    return null;
  }
}

function keep(code: string, hash: string, strings: Table): void {
  try {
    if (Object.keys(strings).length) localStorage.setItem(CACHE + code, JSON.stringify({ hash, strings }));
    else localStorage.removeItem(CACHE + code);
  } catch {
    // a private window or a full storage: they are fetched again next time
  }
}

/** A language's texts from its packs in Home Assistant; none (an older backend, no connection): empty. */
async function packTexts(code: string, hass: Caller | undefined): Promise<Table> {
  if (!hass?.callWS) return {};
  const had = cached(code);
  try {
    const res = await hass.callWS<LanguageAnswer>({ type: "home_3d/languages/get", language: code, ...(had ? { hash: had.hash } : {}) });
    shared.offer = res.offer ? { ...res.offer, language: code } : null;
    if (res.strings && typeof res.strings === "object") {
      keep(code, res.hash, res.strings);
      return res.strings;
    }
    return had && res.hash === had.hash ? had.strings : {};
  } catch {
    return had?.strings ?? {};
  }
}

/** Reads a language's texts anew, whether or not this page shows it (#837). */
export async function loadTexts(lang: string, hass?: Caller): Promise<void> {
  if (lang !== "en" && CODE.test(lang)) extra.set(lang, await packTexts(lang, hass));
}

/**
 * Load a language's texts (once): its packs from Home Assistant. Nothing
 * found leaves English in place. `again`: load anew (a language pack was installed or removed); the texts shown stay
 * until the new ones are there.
 */
export function loadLanguage(lang: string | undefined, hass?: Caller, again = false): Promise<void> {
  const code = languageCode(lang);
  if (!code || (extra.has(code) && !again)) return Promise.resolve();
  let p = pending.get(code);
  if (!p) {
    p = packTexts(code, hass)
      .then((pack) => void extra.set(code, pack))
      .finally(() => pending.delete(code));
    pending.set(code, p);
  }
  return p;
}

/**
 * The language the texts are shown in, for the `lang` attribute (#196: a screen reader picks its voice by it): Home
 * Assistant's language when texts for it are at hand, else English (the texts fall back to it).
 */
export function uiLanguage(hass: HomeAssistant | undefined): string {
  const lang = chosenLanguage() ?? hass?.language ?? navigator.language ?? "en";
  const code = languageCode(lang);
  if (!code) return /^en(?:-|$)/i.test(lang) ? lang : "en";
  const table = extra.get(code);
  for (const _ in table) return lang;
  return "en";
}

export function translate(hass: HomeAssistant | undefined, key: I18nKey, vars: Record<string, string | number> = {}): string {
  const code = languageCode(hass?.language ?? navigator.language);
  const table = code ? extra.get(code) : undefined;
  const s: string = table?.[key] ?? shared.en?.[key] ?? key;
  // the name of a copy is kept in the plan: it stays plain
  return fillText(s, vars, /_(?:copy|new)_name$/.test(key) ? String : undefined);
}

/** A text with its {placeholders} filled in. */
export function fillText(s: string, vars: Record<string, string | number>, put: (v: string | number) => string = (v) => iso(String(v))): string {
  for (const [k, v] of Object.entries(vars)) s = s.replace(`{${k}}`, put(v));
  return s;
}

/** One number format per language and digits (run 6 speed): `toLocaleString` with options builds a new one each call. */
const numberFormats = new Map<string, Intl.NumberFormat>();

export function formatNumber(hass: HomeAssistant | undefined, value: number, digits = 2, least = 0): string {
  const lang = hass?.language ?? "";
  const key = `${lang}|${digits}|${least}`;
  let f = numberFormats.get(key);
  if (!f) {
    try {
      f = new Intl.NumberFormat(lang || undefined, { maximumFractionDigits: digits, minimumFractionDigits: least });
    } catch {
      // a language tag the browser does not know: as toLocaleString would have thrown, but the page keeps going
      f = new Intl.NumberFormat(undefined, { maximumFractionDigits: digits, minimumFractionDigits: least });
    }
    numberFormats.set(key, f);
  }
  return f.format(value);
}
