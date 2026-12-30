// What a changed setting is called, the message "Weather outside: off · Undo", and the list "Recent changes" (#835).
// Loaded with the first change (change-note.ts holds the gate all writes pass).
//
// A change keeps the values themselves, by storage key or by their place in the plan, so putting it back needs no
// knowledge of the setting, and "never chosen" comes back as never chosen. The names come from the list of all settings
// (settings/registry.ts, view-settings.ts), so a new setting is named here without another line. The list is this
// browser's: what somebody changed on another screen is not in it. Before an old change is put back its value is
// compared with what is there now; when that is something else, the person is asked.

import { announce } from "./announce.ts";
import { fetchPackNames, fetchPackUpdates, pinPack } from "./api.ts";
import { askConfirm } from "./ask.ts";
import { gate, PREFS_EVENT, type ChangeHost, type Waiting } from "./change-note.ts";
import { errorText, showFailure } from "./failure.ts";
import { lateTextsReady } from "./i18n-core.ts";
import { translate, type I18nKey } from "./i18n.ts";
import { loadSettings } from "./load-settings.ts";
import type { Building } from "./model.ts";
import { cleanName } from "./names.ts";
import { soloOn } from "./phone-solo.ts";
import type { Option, Setting, SettingsEnv } from "./settings/registry.ts";
import { LOOK, optionText, SCREEN } from "./settings/view-settings.ts";
import { refName } from "./tile-choices.ts";
import { isFirstList, specOf, type TileEntry, type TileList } from "./tile-list.ts";
import type { HomeAssistant } from "./types.ts";
import { offerNow, offerUndo, UNDO_EVENT, type UndoDetail } from "./undo-bar.ts";

/** On window: the list has changed. */
export const CHANGES_EVENT = "home3d-changes";
/** How long (ms) the message stays: enough to read it and to reach it with a slow hand. */
export const MESSAGE_MS = 10_000;
/** A second change of the same setting this soon (ms) joins the first. */
export const JOIN_MS = 60_000;
const KEY = "home3d.changes";
const KEEP = 40;
/** The most the list may take in the browser (characters). One change larger than that is only there until a reload. */
const ROOM = 60_000;

type Step = string;
/** One value: of this device, of the plan (its place, "#id" finds an entry of a list), or kept by Home Assistant. */
export type Part = { key: string; old: string | null; now: string | null } | { path: Step[]; old?: unknown; now?: unknown } | { far: string; old: unknown; now: unknown };

export interface Change {
  id: string;
  at: number;
  /** Whose: this device's, or the home's (its id; "" without one). */
  home: string | null;
  /** The settings it changed, for joining. */
  what: string;
  name: string;
  old: string;
  now: string;
  /** The message, where it is not "name: value". */
  say?: string;
  parts: Part[];
}

// ------------------------------------------------------------------------------------------------ comparing plans

const isObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
/** The same value; missing and null are one. */
export const same = (a: unknown, b: unknown): boolean => a === b || JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/** What differs between two values, down to single fields; a list is one value. */
export function differences(old: unknown, now: unknown, path: Step[] = []): { path: Step[]; old?: unknown; now?: unknown }[] {
  if (same(old, now)) return [];
  if ((isObject(old) || old == null) && (isObject(now) || now == null)) {
    const [a, b] = [(old ?? {}) as Record<string, unknown>, (now ?? {}) as Record<string, unknown>];
    return [...new Set([...Object.keys(a), ...Object.keys(b)])].flatMap((k) => differences(a[k], b[k], [...path, k]));
  }
  return [{ path, old, now }];
}

/** Not settings, or the drawing's: the plan's own undo and "Restore points" have them. */
const DRAWING = new Set(["roof", "unplaced_hidden", "alert_snoozed", "area_import", "vacuum_maps"]);
/** Settings that a change of the drawing may bring along: rooms found in a picture set the walls, the whole plan moved takes the hologram with it. */
const BY_DRAWING = new Set(["wall_exterior", "wall_interior", "hologram"]);

/** The settings that differ between two plans; `rooms`: also which icons a room shows and how its list is ordered. */
export function planParts(before: Building, after: Building, rooms: boolean): Part[] {
  // another drawing (an import, a backup): not somebody's change of a setting
  if (before.floors.length !== after.floors.length) return [];
  const out: Part[] = differences(before.settings, after.settings, ["settings"]).filter((p) => !DRAWING.has(p.path[1]!) || p.path[2] === "hologram");
  if (out.some((p) => "path" in p && BY_DRAWING.has(p.path[2] ?? p.path[1]!)) && !same(before.floors, after.floors)) out.splice(0, out.length, ...out.filter((p) => "path" in p && !BY_DRAWING.has(p.path[2] ?? p.path[1]!)));
  for (const k of ["energy", "card_templates"] as const) out.push(...differences(before[k], after[k], [k]));
  // the circuits are drawn like the plan (#871): the editor says what happened to them and has their Undo
  out.splice(0, out.length, ...out.filter((p) => !("path" in p && p.path[0] === "energy" && p.path[1] === "circuits")));
  if (!rooms) return out;
  type Item = Record<string, unknown> & { id?: string; entity_id?: string };
  const lists: [string, (i: Item) => string | undefined, string[]][] = [
    ["placements", (i) => i.entity_id, ["marker"]],
    ["furniture", (i) => i.id, ["marker"]],
    ["rooms", (i) => i.id, ["hidden", "panel_layout"]],
    ["outdoor", (i) => i.id, ["hidden", "panel_layout"]],
  ];
  for (const f of before.floors) {
    const g = after.floors.find((x) => x.id === f.id) as unknown as Record<string, Item[]> | undefined;
    for (const [list, idOf, fields] of g ? lists : []) {
      const was = new Map(((f as unknown as Record<string, Item[]>)[list] ?? []).map((i) => [idOf(i), i]));
      for (const i of g![list] ?? []) {
        const o = was.get(idOf(i));
        if (o) for (const k of fields) if (!same(o[k], i[k])) out.push({ path: ["floors", `#${f.id}`, list, `#${idOf(i)}`, k], old: o[k], now: i[k] });
      }
    }
  }
  return out;
}

const step = (at: unknown, s: Step): unknown => (s[0] === "#" && Array.isArray(at) ? at.find((x: { id?: string; entity_id?: string }) => x.id === s.slice(1) || x.entity_id === s.slice(1)) : (at as Record<string, unknown> | undefined)?.[s]);

/** The value at a place of the plan. */
export const valueAt = (plan: unknown, path: readonly Step[]): unknown => path.reduce<unknown>((at, s) => step(at, s), plan);

/** Puts a value at its place; none: as if never chosen, with the groups that were there for it alone. */
export function putAt(plan: Building, path: readonly Step[], value: unknown): void {
  const way: Record<string, unknown>[] = [plan as unknown as Record<string, unknown>];
  for (const s of path.slice(0, -1)) {
    const at = way[way.length - 1]!;
    let next = step(at, s);
    if (next == null) {
      // the thing itself is gone (a device taken out of the plan)
      if (value == null || s[0] === "#") return;
      next = at[s] = {};
    }
    way.push(next as Record<string, unknown>);
  }
  const last = path[path.length - 1]!;
  if (value != null) {
    way[way.length - 1]![last] = structuredClone(value);
    return;
  }
  delete way[way.length - 1]![last];
  for (let i = way.length - 1; i > 1 && path[0] !== "floors" && !Object.keys(way[i]!).length; i--) delete way[i - 1]![path[i - 1]!];
}

// ------------------------------------------------------------------------------------------------ names

type Registry = { SETTINGS: Setting[]; SECTIONS: { id: string; cards: { id: string; title: string }[] }[]; LOADERS: Record<string, (h: HomeAssistant) => Promise<unknown>>; shownLength(env: SettingsEnv, v: number): string };
interface Said {
  what: string;
  name: string;
  old: string;
  now: string;
  say?: string;
}

const HERE = [...LOOK, ...SCREEN];
/** Written through the same gate, but no setting: which home is open, what was told once, the clean view (its eye is there). */
const SILENT = /^home3d\.(home\.|clean)/;
/** Labels that say too little alone: the name of their group goes before them. */
const GROUPED = new Set(["style_plan", "backdrop", "updates", "rest", "seasons", "director", "hologram", "roof", "points"]);
/** The name the page a person sees gives it, where the row in Settings has another. */
const SEEN: Record<string, string> = { theme: "home_look_of" };
const PARENT: Record<string, string> = { zoom_late: "zoom_style", zoom_scope: "zoom_style" };

const hassNow = (): HomeAssistant | undefined => [...gate.hosts].map((h) => h.changeHass).find(Boolean) ?? undefined;
const text = (key: string, vars?: Record<string, string | number>): string => translate(hassNow(), key as I18nKey, vars);
const small = (s: string): string => s.charAt(0).toLocaleLowerCase() + s.slice(1);
const onOff = (on: boolean): string => small(text(on ? "state_on" : "state_off"));
/** A name without the sign some labels begin with, and without the remark in brackets some end with. */
const plain = (s: string): string => s.replace(/^[^\p{L}\p{N}]+/u, "").replace(/\s*[(（][^()（）]*[)）]$/u, "");

/** Where the list of all settings comes from: the Settings page's bundle (tests put the module itself here). */
export const source = { settings: loadSettings as () => Promise<unknown> };

async function registry(): Promise<Registry> {
  const [m] = await Promise.all([source.settings(), lateTextsReady()]);
  return m as Registry;
}

/** What a setting says for a value; "": nothing one could say in a few words. */
function said(s: Setting, v: unknown, env: SettingsEnv, r: Registry | null): string {
  const c = s.control;
  if (c.kind === "switch") return onOff(!!v);
  if (c.kind === "segment" || c.kind === "select") {
    const o = (typeof c.options === "function" ? c.options(env) : c.options).find((x: Option) => x.value === (v ?? ""));
    // one that is gone (an own style that was deleted): its id says nothing
    return o ? optionText(o, text) : v == null || v === "" ? text("chg_standard") : "";
  }
  if (v == null || v === "") return text(c.kind === "text" || c.kind === "entity" ? "chg_none" : "chg_standard");
  if (c.kind === "colour") return String(v);
  if (c.kind === "range") return `${v} %`;
  if (c.kind === "number") {
    if (c.length && r) return r.shownLength(env, v as number);
    const unit = typeof c.unit === "function" ? c.unit(env) : (c.unit ?? "");
    return `${v} ${unit.startsWith("st_") ? text(unit) : unit}`.trim();
  }
  if (c.kind === "hour") return `${Math.floor(v as number)}:${String(Math.round(((v as number) % 1) * 60)).padStart(2, "0")}`;
  if (c.kind === "entity") return env.hass ? cleanName(env.hass, String(v), { plan: env.building ?? undefined }) : "";
  // an address can hold a key of its own: it is not written out
  if (c.kind === "text") return /:\/\//.test(String(v)) ? "" : `“${String(v).slice(0, 40)}”`;
  if (c.kind === "time") return String(v);
  return Array.isArray(v) ? String(v.length) : "";
}

/** The settings of `list` that read differently, with their words. */
function namesOf(list: readonly Setting[], old: SettingsEnv, now: SettingsEnv, r: Registry | null): Said[] {
  const hits = list.filter((s) => s.control.kind !== "note" && s.control.kind !== "info" && !same(s.read(old), s.read(now)));
  const simple = hits.filter((s) => !["embed", "list", "action", "homes", "surroundings", "card_templates"].includes(s.control.kind));
  return (simple.length ? simple : hits).map((s) => {
    const card = r && GROUPED.has(s.card) ? r.SECTIONS.find((x) => x.id === s.section)?.cards.find((x) => x.id === s.card)?.title : undefined;
    const group = PARENT[s.id] ?? card;
    const own = plain(text(SEEN[s.id] ?? s.label));
    const over = group ? plain(text(group)) : own;
    let name = over === own ? own : `${over} › ${own}`;
    const [a, b] = [s.read(old), s.read(now)];
    if (s.control.kind === "checks" && Array.isArray(a) && Array.isArray(b)) {
      const flipped = [...a.filter((x) => !b.includes(x)), ...b.filter((x) => !a.includes(x))] as string[];
      const opts = typeof s.control.options === "function" ? s.control.options(now) : s.control.options;
      if (flipped.length === 1) {
        const o = opts.find((x) => x.value === flipped[0]);
        name = `${name} › ${o ? optionText(o, text) : flipped[0]}`;
        return { what: s.id, name, old: onOff(a.includes(flipped[0])), now: onOff(b.includes(flipped[0])) };
      }
    }
    let [x, y] = [said(s, a, old, r), said(s, b, now, r)];
    // a value that cannot be said in a few words: then neither
    if (x === y || !y) x = y = "";
    return { what: s.id, name, old: x, now: y };
  });
}

const count = (v: unknown): number => (Array.isArray(v) ? v.length : 0);
const counted = (what: string, name: string, a: unknown, b: unknown): Said => (count(a) === count(b) ? { what, name, old: "", now: "" } : { what, name, old: String(count(a)), now: String(count(b)) });

/** Settings of this device that have no row of their own. */
const LOOSE: Record<string, (old: string | null, now: string | null) => Said> = {
  "home3d.phone_solo": (a, b) => {
    const on = (v: string | null) => onOff(soloOn(v === null ? null : v === "1", undefined));
    return { what: "solo", name: text("nav_solo"), old: on(a), now: on(b) };
  },
  "home3d.card_walls": (a, b) => {
    const wall = (v: string | null) => text(v === "cut" ? "walls_cut" : "walls_auto");
    return { what: "card_walls", name: text("st_walls"), old: a === null ? text("chg_standard") : wall(a), now: b === null ? text("chg_standard") : wall(b) };
  },
  "home3d.cards_always": (a, b) => {
    const say = text((b ?? "").length > (a ?? "").length ? "chg_card_always" : "chg_card_auto");
    return { what: "cards", name: say, old: "", now: "", say };
  },
  "home3d.tv_hidden": (a, b) => {
    const list = (v: string | null) => {
      try {
        return JSON.parse(v ?? "[]") as unknown[];
      } catch {
        return [];
      }
    };
    const n = count(list(b)) - count(list(a));
    const say = n ? text(n > 0 ? (n === 1 ? "chg_card_closed" : "chg_cards_closed") : n === -1 ? "chg_card_open" : "chg_cards_open", { n: Math.abs(n) }) : undefined;
    return { what: "cards", name: say ?? text("holos"), old: "", now: "", ...(say ? { say } : {}) };
  },
};

/** What a tile of the first screen (home-tiles.ts) is called: by its own name, else by what it is about. */
function tileName(tile: TileEntry): string {
  const { ref, name } = specOf(tile);
  if (name) return name;
  const plan = [...gate.hosts].find((h) => h.building)?.building;
  const hass = hassNow();
  if (!ref) return text("tiles_action");
  return hass && plan ? refName(hass, plan, ref, [], text) : ref;
}

/** One change of the tiles: one more, one less, a list of its own or none, one that moved or is something else. */
function tilesSaid(a: TileList | null, b: TileList | null): Said {
  const what = "home_tiles";
  const name = text("home_first_screen");
  if (!a || !b || isFirstList(a) || isFirstList(b)) {
    const by = (v: TileList | null) => (v && !isFirstList(v) ? String(v.length) : text("home_tile_auto"));
    return { what, name, old: by(a), now: by(b) };
  }
  const [x, y] = [a, b].map((v) => v.map((t) => JSON.stringify(specOf(t))));
  const gone = a.filter((_, i) => !y!.includes(x![i]!));
  const come = b.filter((_, i) => !x!.includes(y![i]!));
  if (a.length === b.length && gone.length === 1 && come.length === 1) {
    const [p, q] = [tileName(gone[0]!), tileName(come[0]!)];
    // still about the same thing: only how it looks or what it does changed
    return p === q ? { what, name: `${name} › ${p}`, old: "", now: "" } : { what, name: `${name} › ${b.indexOf(come[0]!) + 1}`, old: p, now: q };
  }
  if (a.length !== b.length) return { what, name, old: String(a.length), now: String(b.length) };
  return { what, name, old: "", now: "" };
}

/** Settings of the home that have no row of their own, by their place in `settings`. */
const LOOSE_HOME: Record<string, (old: unknown, now: unknown) => Said> = {
  home_tiles: (a, b) => tilesSaid((a as TileList | null | undefined) ?? null, (b as TileList | null | undefined) ?? null),
  views: (a, b) => counted("views", text("views_bar"), a, b),
  start_saved_view: () => ({ what: "views", name: text("views_bar"), old: "", now: "" }),
  styles_custom: (a, b) => counted("styles_custom", text("style_group_custom"), a, b),
};

const NO_PREFS = { get: () => null, set: () => undefined };

/** A setting Home Assistant keeps: a row of the registry, or "pin:<pack>" (Keep this release). */
async function farSetting(id: string): Promise<{ name: string; say(v: unknown): string; read(): Promise<unknown>; write(v: unknown): Promise<unknown> } | null> {
  const hass = hassNow();
  if (!hass) return null;
  const r = await registry();
  if (id.startsWith("pin:")) {
    const pack = id.slice(4);
    const find = async () => (await fetchPackUpdates(hass)).packs.find((x) => x.id === pack);
    return { name: `${(await fetchPackNames(hass).catch(() => [])).find((x) => x.id === pack)?.name ?? pack} › ${text("pack_pin")}`, say: (v) => onOff(!!v), read: async () => !!(await find())?.pinned, write: (v) => pinPack(hass, pack, !!v) };
  }
  const s = r.SETTINGS.find((x) => x.id === id);
  if (!s) return null;
  const env: SettingsEnv = { building: null, hass, prefs: NO_PREFS, t: text };
  return {
    name: `${s.section === "packs" ? `${text("upd_title")} › ` : ""}${text(s.label)}`,
    say: (v) => said(s, v, env, r),
    read: async () => s.read({ ...env, remote: s.loader ? { [s.loader]: await r.LOADERS[s.loader]!(hass) } : {} }),
    write: async (v) => s.write?.(env, v),
  };
}

/** The words for a change; null: it is no setting. */
async function words(parts: readonly Part[], host: ChangeHost | null): Promise<Said | null> {
  const hass = hassNow();
  const all: Said[] = [];
  const dev = parts.filter((p) => "key" in p);
  if (dev.length) {
    const read = (side: "old" | "now") => (key: string) => {
      const p = dev.find((x) => x.key === `home3d.${key}`);
      if (p) return p[side];
      try {
        return localStorage.getItem(`home3d.${key}`);
      } catch {
        return null;
      }
    };
    const env = (side: "old" | "now"): SettingsEnv => ({ building: host?.building ?? null, hass, prefs: { get: read(side), set: () => undefined } });
    let rest = dev.filter((p) => !SILENT.test(p.key));
    // a closed card that is to show always changes both lists: one thing to say (#842)
    const always = rest.some((p) => p.key === "home3d.cards_always");
    for (const p of rest) if (LOOSE[p.key] && !(always && p.key === "home3d.tv_hidden")) all.push(LOOSE[p.key]!(p.old, p.now));
    rest = rest.filter((p) => !LOOSE[p.key]);
    const has = (list: readonly Setting[]) => list.filter((s) => s.prefKeys?.some((k) => rest.some((p) => p.key === `home3d.${k}`)));
    const here = has(HERE);
    all.push(...namesOf(here, env("old"), env("now"), null));
    const known = new Set(here.flatMap((s) => s.prefKeys ?? []));
    if (rest.some((p) => !known.has(p.key.slice(7)))) {
      const r = await registry();
      for (const p of rest) if (p.key === "home3d.tt-follow" || p.key === "home3d.tt-stop") all.push({ what: p.key, name: text(p.key.slice(7).replace("-", "_")), old: onOff((p.old ?? (p.key.endsWith("stop") ? "1" : "0")) !== "0"), now: onOff((p.now ?? (p.key.endsWith("stop") ? "1" : "0")) !== "0") });
      all.push(...namesOf(has(r.SETTINGS).filter((s) => !HERE.some((h) => h.id === s.id)), env("old"), env("now"), r));
    }
  }
  const plan = parts.filter((p) => "path" in p);
  if (plan.length && host?.building) {
    const now = host.building;
    const turned = (side: "old" | "now"): Building => {
      const b = structuredClone(now);
      for (const p of plan) putAt(b, p.path, p[side]);
      return b;
    };
    for (const p of plan.filter((x) => x.path[0] === "floors")) {
      const id = p.path[3]!.slice(1);
      const field = p.path[4]!;
      const thing = valueAt(now, p.path.slice(0, 4)) as { name?: string | null; entity_id?: string; entity?: string | null } | undefined;
      const entity = thing?.entity_id ?? thing?.entity ?? null;
      const name = thing?.name || (entity && hass ? cleanName(hass, entity, { plan: now }) : "") || id;
      const show = (v: unknown) => text(v === "always" ? "choose_always" : v === "never" ? "choose_never" : "choose_auto");
      if (field === "marker") all.push({ what: `icon:${id}`, name: text("chg_icon", { name }), old: small(show(p.old)), now: small(show(p.now)) });
      else if (!all.some((x) => x.what === `list:${id}`)) all.push({ what: `list:${id}`, name: text("chg_list", { name }), old: "", now: "" });
    }
    const tops = new Set(plan.filter((x) => x.path[0] !== "floors").map((x) => (x.path[0] === "settings" ? x.path[1]! : x.path[0]!)));
    for (const p of plan) {
      const loose = p.path[0] === "settings" ? LOOSE_HOME[p.path[1]!] : undefined;
      if (!loose) continue;
      tops.delete(p.path[1]!);
      const w = loose(p.old, p.now);
      if (!all.some((x) => x.what === w.what)) all.push(w);
    }
    if (tops.size) {
      const r = await registry();
      const env = (building: Building): SettingsEnv => ({ building, hass, prefs: NO_PREFS });
      const [old, after] = [env(turned("old")), env(turned("now"))];
      // a holiday's dates have a page of their own
      for (const p of plan) {
        if (p.path[1] !== "season_dates" && p.path[1] !== "season_rules") continue;
        tops.delete(p.path[1]!);
        const id = p.path[2]!;
        if (!all.some((x) => x.what === `dates:${id}`)) all.push({ what: `dates:${id}`, name: text("chg_dates", { name: plain(text(`season_name_${id}`)) }), old: "", now: "" });
      }
      if (tops.delete("mods")) all.push({ what: "mods", name: text("chg_mods"), old: "", now: "" });
      if (tops.size) all.push(...namesOf(r.SETTINGS.filter((s) => s.scope === "house"), old, after, r));
    }
  }
  for (const p of parts) {
    if (!("far" in p)) continue;
    const f = await farSetting(p.far);
    if (f) all.push({ what: p.far, name: f.name, old: f.say(p.old), now: f.say(p.now) });
  }
  if (!all.length) return null;
  if (all.length === 1) return all[0]!;
  // "Reset this device's preferences"
  if (parts.length > 2 && parts.every((p) => "key" in p && p.now === null)) return { what: "reset", name: text("chg_reset"), old: "", now: text("chg_standard") };
  const names = all.map((x) => x.name);
  return { what: all.map((x) => x.what).join("+"), name: names.length === 2 ? names.join(", ") : text("chg_many", { n: names.length }), old: "", now: "" };
}

// ------------------------------------------------------------------------------------------------ the list

/** Too large for the browser: there until the page goes. */
const large = new Map<string, Change>();

/** The last changes made on this device, the newest first; of the home on the page only for those who may change it. */
export function changesFor(mayEdit: boolean): Change[] {
  return kept().filter((c) => c.home === null || (mayEdit && !!hostOf(c.home)));
}

function kept(): Change[] {
  let list: Change[] = [];
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    if (Array.isArray(raw)) list = raw.filter((c): c is Change => !!c && typeof c.id === "string" && Array.isArray(c.parts));
  } catch {
    // nothing kept, or not readable
  }
  return [...list, ...large.values()].sort((a, b) => b.at - a.at);
}

function keep(list: Change[]): void {
  large.clear();
  const small: Change[] = [];
  let room = ROOM;
  for (const c of list.slice(0, KEEP)) {
    const size = JSON.stringify(c).length;
    if (size > ROOM) large.set(c.id, c);
    else if ((room -= size) >= 0) small.push(c);
  }
  try {
    localStorage.setItem(KEY, JSON.stringify(small));
  } catch {
    // no room, or a private window: the list lasts as long as the page
    for (const c of small) large.set(c.id, c);
  }
  globalThis.window?.dispatchEvent?.(new CustomEvent(CHANGES_EVENT));
}

const placeOf = (p: Part): string => ("key" in p ? p.key : "path" in p ? p.path.join("/") : p.far);

// A page's own offer wins: when it called offerUndo() for what it changed, nothing is shown here, but the change is kept
// in the list all the same. Its Undo takes the entry out of the list, and what that Undo writes is no change of its own.

/** How near (ms) an offer and the write it is about lie. */
const NEAR = 400;
/** How long (ms) the Undo of a page may take to write. */
const WRITING = 1500;
/** The offers of pages, by number, and the entries each of them is about. */
const offered = new Map<number, string[]>();
/** The messages of this module. */
const mine = new Set<number>();
/** The last message shown here: a page may offer its own a moment later. */
let shown = { at: 0, ids: [] as string[] };
/** The page said this one itself (saidHere). */
let byPage = false;
let saying = false;
/** What the Undo of a page is writing: each place once. */
let writing = { until: 0, places: new Set<string>() };

/** The page's own offer for a change that began at `at`; a switched lamp's (it names its devices) is none. */
function ownOffer(at: number): number | null {
  const o = offerNow();
  return o?.undo && !o.ids?.length && !mine.has(o.id) && o.at! >= at - NEAR ? o.id : null;
}

/** Hears the offers of the pages (tests call it by hand). */
export function onOffer({ id, open, undone }: Pick<UndoDetail, "id" | "open" | "undone">): void {
  if (open) {
    if (saying) mine.add(id);
    if (ownOffer(Date.now()) === id && Date.now() - shown.at < WRITING && shown.ids.length && !offered.has(id)) offered.set(id, shown.ids);
    return;
  }
  const ids = offered.get(id);
  offered.delete(id);
  mine.delete(id);
  if (!undone || !ids) return;
  const list = kept();
  writing = { until: Date.now() + WRITING, places: new Set(list.filter((c) => ids.includes(c.id)).flatMap((c) => c.parts.map(placeOf))) };
  keep(list.filter((c) => !ids.includes(c.id)));
}
globalThis.window?.addEventListener?.(UNDO_EVENT, (e) => onOffer((e as CustomEvent<UndoDetail>).detail));

/** A message of this module. */
function say(o: Parameters<typeof offerUndo>[0]): void {
  // the event comes before the number is back
  saying = true;
  try {
    mine.add(offerUndo(o));
  } finally {
    saying = false;
  }
}

let turn: Promise<void> = Promise.resolve();

/** What was written in one go: named, kept and told; one after the other, the first may wait for the names to load. */
export function settle(w: Waiting): Promise<void> {
  const mine = turn.then(() => settleOne(w));
  turn = mine.catch(() => undefined);
  return mine;
}

async function settleOne(w: Waiting): Promise<void> {
  shown = { at: 0, ids: [] };
  byPage = !!w.said;
  if (w.device.size) {
    const parts: Part[] = [...w.device].map(([key, old]) => ({ key, old, now: readRaw(key) })).filter((p) => p.old !== p.now);
    await add(parts, null, [...gate.hosts][0] ?? null, w.at);
  }
  for (const [host, { before, after, rooms }] of w.home) await add(planParts(before, after, rooms), host.homeId ?? "", host, w.at);
  for (const f of w.far) await add([{ far: f.id, old: f.old, now: f.now }], [...gate.hosts][0]?.homeId ?? "", [...gate.hosts][0] ?? null, w.at);
}

function readRaw(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

async function add(all: Part[], home: string | null, host: ChangeHost | null, at: number): Promise<void> {
  // written by the Undo of a page: its entry is gone already
  const parts = all.filter((p) => !(at <= writing.until && writing.places.delete(placeOf(p))));
  if (!parts.length) return;
  const w = await words(parts, host);
  if (!w) return;
  const list = kept();
  const places = parts.map(placeOf).sort().join();
  const now = Date.now();
  let change: Change = { id: `${now.toString(36)}${Math.random().toString(36).slice(2, 6)}`, at: now, home, ...w, parts };
  const page = ownOffer(at);
  if (page !== null) {
    // a step of its own: the page takes back this one, not the ones before
    offered.set(page, [...(offered.get(page) ?? []), change.id]);
    // where the values alone say little ("My styles: 2 → 3") the words of the page say more
    if (!change.now || /^\d+$/.test(change.now)) change = { ...change, name: offerNow()?.text ?? change.name, old: "", now: "", say: undefined };
    return keep([change, ...list]);
  }
  const last = list.find((c) => c.home === home && c.parts.map(placeOf).sort().join() === places);
  if (last && now - last.at < JOIN_MS) {
    const joined = parts.map((p) => ({ ...p, old: last.parts.find((x) => placeOf(x) === placeOf(p))!.old }) as Part);
    list.splice(list.indexOf(last), 1);
    const j = joined.every((p) => same(p.old, p.now)) ? null : await words(joined, host);
    // back to where it was, or to what counted while nobody had chosen: nothing is left to undo
    if (!j) {
      keep(list);
      return void tell(w, host);
    }
    change = { ...last, ...j, at: now, parts: joined };
  }
  keep([change, ...list]);
  tell(change, host, () => void undoChange(change.id, false));
}

/** "Weather outside: off"; a name with a colon of its own gets a dash. */
const pair = (name: string, value: string): string => `${name}${name.includes(":") ? " –" : ":"} ${value}`;
const line = (c: Said): string => (c.say ? c.say : c.now ? pair(c.name, c.now) : text("chg_one", { name: c.name }));

function tell(c: Said & { id?: string }, host: ChangeHost | null, undo?: () => void): void {
  if (byPage) return;
  shown = { at: Date.now(), ids: c.id ? [...shown.ids, c.id] : shown.ids };
  say({ text: line(c), from: host?.element ?? null, ms: undo ? MESSAGE_MS : undefined, ...(undo ? { undo } : {}) });
}

// ------------------------------------------------------------------------------------------------ putting back

const hostOf = (home: string): ChangeHost | null => [...gate.hosts].find((h) => (h.homeId ?? "") === home && h.building && h.canEdit) ?? null;

/** The value that is there now. */
async function present(p: Part, host: ChangeHost | null): Promise<unknown> {
  if ("key" in p) return readRaw(p.key);
  if ("path" in p) return valueAt(host?.building, p.path);
  return (await farSetting(p.far))?.read();
}

/**
 * Puts a change back; `again`: offers to make it once more (from the list, where a wrong row is easily pressed). When
 * the setting has another value by now, the person decides. Whether it is back.
 */
export async function undoChange(id: string, again = true): Promise<boolean> {
  const c = kept().find((x) => x.id === id);
  if (!c) return false;
  const host = c.home === null ? ([...gate.hosts][0] ?? null) : hostOf(c.home);
  if (c.home !== null && !host) {
    say({ text: text("chg_not_here") });
    return false;
  }
  try {
    const seen = await Promise.all(c.parts.map((p) => present(p, host)));
    const back = c.parts.every((p, i) => same(seen[i], p.old));
    if (!back && !c.parts.every((p, i) => same(seen[i], p.now))) {
      const other = await words(c.parts.map((p, i) => ({ ...p, now: seen[i] }) as Part), host);
      const ask = text(c.home === null ? "chg_since" : "chg_since_home", { name: c.name, now: other?.now || text("chg_else"), old: c.old || text("chg_before") });
      if (!(await askConfirm(ask, { ok: text("chg_put_back"), cancel: text("cancel") }))) return false;
    }
    const written = back || (await write(c.parts, seen, host));
    if (!written) {
      if (written !== null) say({ text: text("chg_meanwhile"), from: host?.element ?? null });
      return false;
    }
    keep(kept().filter((x) => x.id !== id));
    const said = c.old ? pair(c.name, c.old) : text("chg_undone", { name: c.name });
    // the way there was closed in haste: the same change once more
    const redo = () => void write(c.parts.map((p, i) => ({ ...p, old: seen[i], now: p.old }) as Part), c.parts.map((p) => p.old), host).then((ok) => ok && (keep([{ ...c, at: Date.now() }, ...kept()]), announce(line(c))));
    say({ text: said, from: host?.element ?? null, ...(again ? { undo: redo, ms: MESSAGE_MS } : {}) });
    return true;
  } catch (err) {
    showFailure(text("chg_failed", { name: c.name, error: errorText(err) }));
    return false;
  }
}

/** Writes the `old` of each part where `seen` still stands. False: the home was changed by somebody else in this moment. Null: the setting asked, and the answer was no. */
async function write(parts: readonly Part[], seen: readonly unknown[], host: ChangeHost | null): Promise<boolean | null> {
  gate.quiet++;
  try {
    let kept = true;
    let saved = false;
    for (const p of parts) {
      if ("key" in p) {
        if (p.old === null) localStorage.removeItem(p.key);
        else localStorage.setItem(p.key, p.old);
      } else if ("far" in p) {
        if ((await (await farSetting(p.far))!.write(p.old)) === null) return null;
      }
    }
    if (parts.some((p) => "path" in p)) {
      // made again on a newer plan when somebody saved meanwhile (building-controller.ts): then it is looked at anew
      host!.putBack((b) => {
        kept = parts.every((p, i) => !("path" in p) || same(valueAt(b, p.path), seen[i]));
        if (kept) for (const p of parts) if ("path" in p) putAt(b, p.path, p.old);
        else if (saved) say({ text: text("chg_meanwhile"), from: host!.element });
      });
      saved = true;
    }
    globalThis.window?.dispatchEvent?.(new CustomEvent(PREFS_EVENT));
    return kept;
  } finally {
    gate.quiet--;
  }
}
