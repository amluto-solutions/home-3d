// The search of Settings (#862), a part of the search box's chunk. It looks at the settings and at the places outside
// Settings (extensions-index.ts), and gives what fits best first:
//   1. every word typed begins a word of the row: its name, its search words, its choices, the fields inside a part the
//      editor draws, its topic; in the hint it must be a whole word (#254);
//   2. else without the small words around it ("how do i", "turn off", "hide");
//   3. else with a slip of the finger allowed ("langauge", "calender");
//   4. else what has most of the words.
// The names, choices and fields come in the viewer's language; the search words are English.

import type { ExtensionEntry } from "./extensions-index.ts";
import { fold, sectionOf, SETTINGS, shown, type Setting, type SettingsEnv, type TextKey } from "./registry.ts";

/** Words that ask, not name: they count only while no row needs to go without them. */
const SMALL = new Set(
  "a an the my our your how do does did i we you can could to of for in at on off is are be it this that what where which when with and or set setting settings change choose turn switch make show hide disable enable remove use using get want need stop start open close find add edit more less bigger smaller larger".split(" "),
);

/** The fields inside the parts that the editor or a chunk draws: one row for Settings, many things for a person. */
export const INNER_TEXTS: Readonly<Record<string, readonly string[]>> = {
  "energy.balance": ["energy_grid", "energy_solar_sensor", "energy_battery_sensor", "energy_battery_soc", "energy_consumption_sensor", "energy_gas_meter", "energy_water_meter", "energy_import_prefs", "energy_system_add", "energy_system_inverter", "chips_title", "chips_hide_energy", "energy_rates_title", "energy_tariff_sensor", "energy_cheap_rate", "energy_cheap_from", "energy_cheap_to"],
  hologram: ["holo_settings", "holo_place", "holo_place_field", "holo_place_free", "holo_height", "holo_size", "holo_device_room", "holo_device_house", "holo_device_min_w", "holo_card_rule"],
  favorites: ["favorites_add", "favorites_hint"],
  buttons: ["own_buttons", "own_button_add", "own_button_action", "own_button_label", "own_button_admin", "own_buttons_hint"],
  media_presets: ["presets", "preset_add", "preset_type", "preset_content", "presets_hint"],
  editors: ["editors_title", "editors_hint", "editors_reset"],
  tablet_users: ["tablet_users"],
  presence: ["presence", "presence_sensor", "presence_hint"],
  person_dots: ["dots_person_on", "dots_distance", "dots_radar", "dots_receiver", "dots_xy", "dots_find", "dots_align"],
  irrigation: ["irr_valve", "irr_zone_add", "irr_moisture_sensor", "irr_next_sensor", "irr_duration", "irr_area"],
  "director.triggers": ["director_triggers", "director_trigger_add", "director_trigger_entity", "director_doorbell_camera"],
  backup: ["backup_export", "backup_import", "backup_full", "backup_full_export", "backup_full_import", "backup_file", "plan_import", "export_head", "export_open"],
  alert_sensors: ["alert_hand", "alert_sensor", "alert_sensor_add", "alert_sensor_kind"],
  homes: ["home_new_name", "home_rename", "home_duplicate", "home_delete", "home_sample", "home_active_badge"],
  surroundings: ["surround_load", "surround_reload", "surround_align", "surround_pick", "surround_roofs", "surround_flat", "surround_radius", "surround_y", "surround_remove"],
  restore_points: ["backup_restore", "points_all", "points_keep"],
};

const split = (t: string): string[] => fold(t).split(/[^\p{L}\p{N}]+/u).filter(Boolean);

/** Letters added, left out, changed or swapped between two words, up to `max` (more: Infinity). */
export function slips(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return Infinity;
  let [before, last] = [[] as number[], Array.from({ length: b.length + 1 }, (_, i) => i)];
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      const swap = i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1] ? before[j - 2]! + 1 : Infinity;
      row[j] = Math.min(last[j]! + 1, row[j - 1]! + 1, last[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1), swap);
    }
    [before, last] = [last, row];
  }
  return last[b.length]! <= max ? last[b.length]! : Infinity;
}

/** 3: the word itself, 2: its plural or the one of a plural, 1: the word begins so, 0: neither. */
function meets(typed: string, word: string, slip: boolean): 0 | 1 | 2 | 3 {
  if (word === typed) return 3;
  if (typed.length > 3 && word === `${typed}s`) return 2;
  if (typed.length > 3 && typed.endsWith("s") && (word === typed.slice(0, -1) || word === typed.slice(0, -2) || (typed.endsWith("ies") && word === `${typed.slice(0, -3)}y`))) return 2;
  if (word.startsWith(typed)) return 1;
  // one letter off is the word itself; two may be another form of it, as "langauge" is to "languages"
  if (slip && typed.length > 3 && word[0] === typed[0]) {
    const off = slips(typed, word, typed.length > 7 ? 2 : 1);
    if (off < Infinity) return off === 1 ? 2 : 1;
  }
  return 0;
}

/** The words of one row by where they stand: [words, points for the whole word, points for its beginning]. */
type Doc = { name: string; id: string; parts: [string[], number, number][] };

function points(typed: string, doc: Doc, slip: boolean): number {
  let best = 0;
  for (const [words, whole, begin] of doc.parts)
    for (const w of words) {
      const m = whole > best ? meets(typed, w, slip) : 0;
      if (m) best = Math.max(best, m > 1 ? whole - (3 - m) : begin);
    }
  return best;
}

type Text = (key: string) => string;

function settingDoc(s: Setting, env: SettingsEnv, text: Text, more: Readonly<Record<string, readonly string[]>>): Doc {
  const sec = sectionOf(s.section);
  const card = sec?.cards.find((c) => c.id === s.card);
  const c = s.control;
  let choices: string[] = [];
  if (c.kind === "select" || c.kind === "segment" || c.kind === "checks") {
    try {
      choices = (typeof c.options === "function" ? c.options(env) : c.options).flatMap((o) => split(o.raw ? o.label : text(o.label)));
    } catch {
      // choices that need what is not here yet: the row is found by the rest
    }
  }
  return {
    name: fold(text(s.label)),
    id: s.id,
    parts: [
      [split(text(s.label)), 12, 10],
      [split([...(s.keywords ?? []), ...(more[s.id] ?? []), s.id].join(" ")), 9, 6],
      [choices, 7, 5],
      [(INNER_TEXTS[s.id] ?? []).flatMap((k) => split(text(k))), 6, 4],
      [split(`${sec ? text(sec.title) : ""} ${card ? text(card.title) : ""}`), 3, 3],
      [s.hint ? split(text(s.hint)) : [], 2, 0],
    ],
  };
}

const placeDoc = (e: ExtensionEntry, text: Text, group: Text): Doc => ({
  name: fold(e.label.map(text).join(" ")),
  id: "",
  parts: [[e.label.flatMap((k) => split(text(k))), 12, 10], [e.words.flatMap(split), 9, 6], [split(group(e.at ?? "")), 3, 3]],
});

export interface Found {
  /** The settings: topics together, the best topic first, in it the best row first. */
  settings: Setting[];
  /** The places outside Settings, each group together. */
  places: ExtensionEntry[];
  /** The places fit better than any setting. */
  placesFirst: boolean;
}

const by = <T,>(list: { it: T; n: number }[], group: (it: T) => string): T[] => {
  const groups = new Map<string, { it: T; n: number }[]>();
  // sort is stable: rows with the same points keep the order of the page
  for (const x of [...list].sort((a, b) => b.n - a.n)) groups.set(group(x.it), [...(groups.get(group(x.it)) ?? []), x]);
  return [...groups.values()].flat().map((x) => x.it);
};

/** What fits the words typed. `places`: the entries outside Settings this viewer may go to; `group`: the name of such a group. */
export function find(query: string, env: SettingsEnv, text: (key: TextKey) => string, more: Readonly<Record<string, readonly string[]>>, places: readonly ExtensionEntry[], group: Text): Found {
  const typed = split(query);
  const none: Found = { settings: [], places: [], placesFirst: false };
  if (!typed.length) return none;
  const t = text as Text;
  const docs: { doc: Doc; s?: Setting; e?: ExtensionEntry }[] = [
    ...SETTINGS.filter((s) => shown(s, env)).map((s) => ({ s, doc: settingDoc(s, env, t, more) })),
    ...places.map((e) => ({ e, doc: placeDoc(e, t, group) })),
  ];
  const said = fold(query.trim());
  const asked = typed.filter((w) => !SMALL.has(w));
  const words = asked.length ? asked : typed;
  const called = words.join(" ");
  /** The rows with at least `least` of the words, and their points. */
  const pass = (list: string[], slip: boolean, least: number) =>
    docs.flatMap((d) => {
      const each = list.map((w) => points(w, d.doc, slip));
      const hit = each.filter(Boolean).length;
      if (hit < least) return [];
      const extra = list === typed ? 0 : typed.filter((w) => SMALL.has(w)).reduce((n, w) => n + points(w, d.doc, false) / 10, 0);
      const name = d.doc.name === said ? 30 : d.doc.name.startsWith(said) || d.doc.name.startsWith(called) ? 20 : meets(called, d.doc.id, false) > 1 ? 15 : 0;
      return [{ d, hit, least: Math.min(...each), n: each.reduce((a, b) => a + b, 0) / list.length + extra + name }];
    });
  let rows = pass(typed, false, typed.length);
  if (words.length < typed.length) {
    // "my style": a row that has both words does not hide the one that is called "Styles"
    const all = pass(words, false, words.length);
    rows = rows.length ? [...rows, ...all.filter((r) => r.least > 7 && !rows.some((x) => x.d === r.d))] : all;
  }
  if (!rows.length) rows = pass(words, true, words.length);
  if (!rows.length && words.length > 1) {
    rows = pass(words, true, 1);
    const most = Math.max(0, ...rows.map((r) => r.hit));
    rows = rows.filter((r) => r.hit === most);
  }
  const s = rows.filter((r) => r.d.s).map((r) => ({ it: r.d.s!, n: r.n }));
  const e = rows.filter((r) => r.d.e).map((r) => ({ it: r.d.e!, n: r.n }));
  const top = (list: { n: number }[]) => Math.max(0, ...list.map((x) => x.n));
  return { settings: by(s, (x) => x.section), places: by(e, (x) => x.at ?? ""), placesFirst: top(e) > top(s) };
}
