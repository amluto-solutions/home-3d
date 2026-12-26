// Styles of the 3D view (#435): the four classic looks (Neon, High contrast, Day, Realistic) come with Home 3D; the
// styles ported from NeonPlan 3D 3.1 (MIT, (c) 2026 Mastershort), colour palettes and homely styles with natural
// materials and cheap realism, are style packs since 2.0 (#791), as are everybody else's (#783). Shared by the main bundle (menus, card, schedule) and the 3D bundle (shader, palette). Plain data and pure
// functions: no three.js, no Lit. Nothing here costs frames: a palette is a colour mapping in the shader, natural
// materials are chosen when the house is built.
//
// Exported API (kept close to upstream frontend/src/looks.ts so the later style tickets port onto it):
//   StylePalette, StyleDef        a style's settings; `base` is the classic look underneath (themes.ts Theme)
//   StyleId, STYLES, STYLE_IDS    the styles that come with Home 3D, their ids in menu order
//   OLD_STYLES                    the eight that came with it up to 1.x: a screen or a plan that uses one keeps it
//   setPackStyles(list)           the styles of the installed packs, for every bundle of the page; onPackStyles(hear)
//   CustomStyle                   an own style as kept in the plan's settings (`styles_custom`, ids `my_*`)
//   setCustomStyles(list)         the plan's own styles; every place that lists or resolves styles sets them
//   allStyles()                   what a menu offers: the shipped styles, those of the packs, the plan's own
//   knownStyles()                 all that a word may name: these and the eight of 1.x
//   styleById(id)                 a style by id, undefined for anything else; one of a pack that is gone is its base look
//   baseOf(id)                    the classic look under a style id or a classic look ("neon" for anything unknown)
//   isOwnStyleId(v), newStyleId() an own style's id: `my_` and letters/digits; a fresh random one
//   StyleChoice, StylePlan, Phase what a screen chose; the house's plan by time of day; "day" | "evening" | "night"
//   clockMinutes("HH:MM")         minutes after midnight, null for anything else
//   phaseOf(plan, now, sunUp)     the time of day the plan is in, by the sun or by the clock
//   styleFromText(text, names)    the style a word or an entity state names (id, English alias, localised name)
//   StyleInputs, resolveStyle(i)  the style a screen shows now: override > helper entity > choice
//
// Choices a screen can store (themes.ts `Look`): a style id, an own style id, "auto" (Day while the sun is up, else
// Neon), "theme" (follow Home Assistant's theme, #38) and "house" (the house's plan). A pack's style is stored as
// "<pack id>/<style id>@<base look>", so a screen can still show the base when the pack is gone. The eight of 1.x are
// stored by the id they always had, also when they come from their pack: an older Home 3D reads the plan too. Only
// English aliases live here; other languages name styles through `names` (style-names.ts).

import type { Theme } from "./themes.ts";

export interface StylePalette {
  /** Edges and outlines. */
  line: string;
  /** Surfaces from dark … */
  dark: string;
  /** … to light, spread by the neon colours' brightness. */
  light: string;
  /** How much of the original hue stays (0 = none). */
  hue: number;
  /** Brightness every surface starts from. */
  lift: number;
  /** How far the neon brightness spreads between dark and light. */
  contrast: number;
}

export interface StyleDef {
  id: string;
  /** The classic look underneath: line blending, pins and menus, the ground, the chrome (light under Day). */
  base: Theme;
  /** A colour palette instead of the base look's own colours. */
  palette?: StylePalette | null;
  /** Natural materials (wood, tiles, fabric, the rooms' wall colours) instead of a palette. */
  natural?: boolean;
  /** Lit lamps, open windows and screens keep their colour (palettes). */
  signal?: boolean;
  /** Light by direction: faces turned away from the light are darker (0–0.7). */
  sun?: number;
  /** Darker feet of walls and cabinets (0–0.7). */
  ao?: number;
  /** Soft shadows under furniture. */
  shadows?: boolean;
  /** Floor structure: planks, tile joints, grain (0–1, natural materials). */
  floors?: number;
  /** Dark cut wall tops, like an architect's section model (natural materials). */
  cutDark?: boolean;
  /** Evening: the house dims warm, lit lamps keep their glow (0–0.9, natural materials). */
  dim?: number;
  /** The stage behind the house: top and bottom of a gradient. */
  bg?: [string, string] | null;
  /** The menu group: comes with Home 3D, a pack's, the plan's own, or in use while no pack here has it. */
  group: "neon" | "pack" | "custom" | "used";
  /** An own style's name (the shipped ones and the eight of 1.x are named by their `style_<id>` texts). */
  name?: string;
  /** A pack's style: its name by language, and the pack. */
  names?: Record<string, string>;
  pack?: { id: string; name: string };
  /** English words that name it (a helper entity, voice); the id and the localised names always count. */
  aliases: string[];
}

export type StyleId = "neon" | "blueprint" | "day" | "realistic";
export type OldStyleId = "focus" | "synthwave" | "cozy" | "evening" | "winter" | "model" | "pastel" | "warm";

const NATURAL = { natural: true, signal: true, shadows: true, floors: 1, cutDark: true, sun: 0.45, ao: 0.45 } as const;

export const STYLES: readonly (StyleDef & { id: StyleId })[] = [
  { id: "neon", base: "neon", group: "neon", aliases: ["neon", "standard"] },
  // offered as "High contrast" (#88, #216); the id stays for stored choices
  { id: "blueprint", base: "blueprint", group: "neon", aliases: ["blueprint", "high contrast", "contrast"] },
  { id: "day", base: "day", group: "neon", aliases: ["day", "light"] },
  // Home 3D's own Realistic look (#39), lit by realism.ts, not by the cheap style terms
  { id: "realistic", base: "realistic", group: "neon", aliases: ["realistic", "real", "photo"] },
];

/**
 * The eight styles that came with Home 3D up to 1.x and are packs now (#791), as they were: a home, a card or a device
 * that uses one keeps it, offline too, and a word still names it. A menu lists one only while it is in use there or its
 * pack is installed. `ref`: the same style in its pack (packs_left.py has this table too).
 */
export const OLD_STYLES: readonly (StyleDef & { id: OldStyleId; ref: string })[] = [
  {
    id: "focus",
    ref: "amluto.style-night/focus",
    base: "neon",
    group: "used",
    palette: { line: "#394150", dark: "#07090d", light: "#2c313a", hue: 0, lift: 0.05, contrast: 2.5 },
    signal: true,
    sun: 0.2,
    bg: ["#030407", "#0b0e14"],
    aliases: ["focus", "night", "dark"],
  },
  {
    id: "synthwave",
    ref: "amluto.style-night/synthwave",
    base: "neon",
    group: "used",
    palette: { line: "#ff3fd2", dark: "#12051f", light: "#3a1460", hue: 0.2, lift: 0.05, contrast: 2.5 },
    signal: true,
    sun: 0.2,
    bg: ["#08010f", "#2a0838"],
    aliases: ["synthwave", "synth", "retro", "party"],
  },
  { id: "cozy", ref: "amluto.style-cozy/cozy", base: "day", group: "used", ...NATURAL, palette: null, bg: ["#f1efeb", "#d9d5ce"], aliases: ["cozy", "cosy", "homely"] },
  { id: "evening", ref: "amluto.style-cozy/evening", base: "neon", group: "used", ...NATURAL, sun: 0.4, dim: 0.75, bg: ["#14161c", "#272630"], aliases: ["evening", "cozy evening", "cosy evening", "homely evening"] },
  { id: "winter", ref: "amluto.style-cozy/winter", base: "neon", group: "used", ...NATURAL, sun: 0.4, dim: 0.8, bg: ["#0b1322", "#1d2a40"], aliases: ["winter", "winter evening", "christmas"] },
  {
    id: "model",
    ref: "amluto.style-studio/model",
    base: "day",
    group: "used",
    palette: { line: "#8a8f98", dark: "#cfcac2", light: "#fbfaf7", hue: 0.08, lift: 0.35, contrast: 3.2 },
    signal: true,
    sun: 0.3,
    ao: 0.3,
    shadows: true,
    bg: ["#eeece8", "#d6d2cb"],
    aliases: ["model", "architectural model", "architect", "white"],
  },
  {
    id: "pastel",
    ref: "amluto.style-studio/pastel",
    base: "day",
    group: "used",
    palette: { line: "#3b3f5c", dark: "#b7c4e6", light: "#fff4ea", hue: 0.55, lift: 0.3, contrast: 3 },
    signal: true,
    sun: 0.25,
    ao: 0.2,
    shadows: true,
    bg: ["#f4efe8", "#e3e7f2"],
    aliases: ["pastel", "colourful", "colorful", "kids"],
  },
  {
    id: "warm",
    ref: "amluto.style-studio/warm",
    base: "day",
    group: "used",
    palette: { line: "#5a4632", dark: "#b0906c", light: "#f4ead9", hue: 0.15, lift: 0.3, contrast: 3 },
    signal: true,
    sun: 0.3,
    ao: 0.3,
    shadows: true,
    bg: ["#f0e7d7", "#d9cbb3"],
    aliases: ["warm", "wood", "paper", "wood and paper"],
  },
];

// pure: a bundle that only needs a type or two of this file leaves the table out
export const STYLE_IDS: readonly StyleId[] = /* @__PURE__ */ STYLES.map((s) => s.id);
const BY_ID = /* @__PURE__ */ new Map<string, StyleDef>(STYLES.map((s) => [s.id, s]));
const OLD_BY_ID = /* @__PURE__ */ new Map<string, StyleDef>(OLD_STYLES.map((s) => [s.id, s]));
const OLD_BY_REF = /* @__PURE__ */ new Map<string, StyleDef>(OLD_STYLES.map((s) => [s.ref, s]));

// ---------------------------------------------------------------------------- the styles of the installed packs (#783)

/** The styles of one installed pack, as `building/get` sends them: checked by packs.py, a value left out is off. */
export interface PackStyles {
  id: string;
  name: string;
  styles: readonly PackStyle[];
}

export interface PackStyle extends Omit<StyleDef, "group" | "aliases" | "names" | "pack" | "name" | "palette"> {
  /** By language; English, or else the first one, stands in for a language that is missing. */
  name: Record<string, string>;
  palette?: (Pick<StylePalette, "line" | "dark" | "light"> & Partial<StylePalette>) | null;
}

/** Each bundle of the page has its own copy of this module; the packs are the same for all of them. */
interface SharedStyles {
  list: readonly PackStyles[];
  hear: Set<() => void>;
}
const shared = (): SharedStyles => ((globalThis as { [k: symbol]: SharedStyles | undefined })[Symbol.for("home3d.pack-styles")] ??= { list: [], hear: new Set() });

let madeOf: readonly PackStyles[] | null = null;
let made: StyleDef[] = [];

/** A pack's style as it is stored and shown: what the pack leaves out is off, a palette's numbers are an own style's. */
export function packStyle(pack: Pick<PackStyles, "id" | "name">, s: PackStyle): StyleDef {
  const { name, palette, ...rest } = s;
  const ref = `${pack.id}/${s.id}`;
  const old = OLD_BY_REF.get(ref);
  return {
    signal: true,
    ...rest,
    palette: palette ? { hue: 0, lift: 0.2, contrast: 2.5, ...palette } : null,
    id: old?.id ?? `${ref}@${s.base}`,
    group: "pack",
    pack: { id: pack.id, name: pack.name },
    // the eight of 1.x keep their texts, which every language has
    ...(old ? {} : { names: name }),
    aliases: [...new Set([...(old?.aliases ?? [ref]), ...Object.values(name)])],
  };
}

function packStyles(): readonly StyleDef[] {
  const { list } = shared();
  if (list !== madeOf) {
    madeOf = list;
    made = list.flatMap((p) => p.styles.map((s) => packStyle(p, s)));
  }
  return made;
}

/** The styles of the installed packs, from the backend; an older one sends none. Everybody who listens hears a change. */
export function setPackStyles(list: readonly PackStyles[] | null | undefined): void {
  const all = shared();
  if (JSON.stringify(all.list) === JSON.stringify(list ?? [])) return;
  all.list = list ?? [];
  for (const hear of [...all.hear]) hear();
}

/** Calls `hear` after each change of the packs' styles, until the function returned is called. */
export function onPackStyles(hear: () => void): () => void {
  shared().hear.add(hear);
  return () => void shared().hear.delete(hear);
}

const PACK_STYLE = /^([a-z0-9][a-z0-9_-]{0,29}\.[a-z0-9][a-z0-9_-]{0,29}\/([a-z0-9_]{1,30}))(?:@(neon|day|blueprint|realistic))?$/;

/** Whether a value can be a style that a plan or a device keeps, whether or not its pack or its plan is here. */
export function isStyleId(v: unknown): v is string {
  return typeof v === "string" && (BY_ID.has(v) || OLD_BY_ID.has(v) || isOwnStyleId(v) || PACK_STYLE.test(v));
}

/** A stored pack style: the installed one (also after the pack changed its base), else one of the eight, else its base. */
function packStyleById(id: string): StyleDef | undefined {
  const [, ref, own, base] = PACK_STYLE.exec(id) ?? [];
  if (!ref) return undefined;
  const old = OLD_BY_REF.get(ref);
  const here = packStyles().find((s) => (old ? s.id === old.id : s.id.startsWith(`${ref}@`)));
  if (here ?? old) return here ?? old;
  return base ? { id, base: base as Theme, group: "used", names: { en: own!.replace(/_+/g, " ").trim().replace(/^./, (c) => c.toUpperCase()) }, aliases: [] } : undefined;
}

/** An own style, kept in the plan's settings (`styles_custom`): another one adjusted and named. */
export interface CustomStyle extends Omit<StyleDef, "group" | "aliases" | "names" | "pack"> {
  name: string;
}

/** Whether a value has the form of an own style's id (`my_` and letters or digits). */
export function isOwnStyleId(v: unknown): v is `my_${string}` {
  return typeof v === "string" && /^my_[a-z0-9]{1,24}$/i.test(v);
}

let custom: StyleDef[] = [];

/** How many own styles a plan keeps. */
export const MAX_OWN_STYLES = 40;

const HEX = /^#[0-9a-f]{6}$/i;
const num = (v: unknown, lo: number, hi: number, def: number): number => (typeof v === "number" && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : def);
const colour = (v: unknown, def: string): string => (typeof v === "string" && HEX.test(v) ? v : def);

/**
 * An own style as stored, made safe: unknown keys dropped, numbers clamped, colours checked. Stored data is never
 * trusted (a hand-edited plan, a newer version): null when it cannot be a style at all.
 */
export function cleanOwnStyle(raw: unknown): CustomStyle | null {
  const c = raw as Partial<CustomStyle> | null;
  if (!c || typeof c !== "object" || !isOwnStyleId(c.id) || typeof c.name !== "string" || !c.name.trim()) return null;
  const out: CustomStyle = { id: c.id, name: c.name.trim().slice(0, 40), base: c.base === "day" || c.base === "blueprint" || c.base === "realistic" ? c.base : "neon" };
  const p = c.palette;
  if (p && typeof p === "object" && !c.natural) out.palette = { line: colour(p.line, "#8a8f98"), dark: colour(p.dark, "#202020"), light: colour(p.light, "#f0f0f0"), hue: num(p.hue, 0, 1, 0), lift: num(p.lift, 0, 0.6, 0.2), contrast: num(p.contrast, 0.5, 4, 2.5) };
  if (c.natural) {
    out.natural = true;
    out.floors = num(c.floors, 0, 1, 1);
    out.cutDark = c.cutDark !== false;
    out.dim = num(c.dim, 0, 0.9, 0);
  }
  out.signal = c.signal !== false;
  out.shadows = c.shadows !== false;
  out.sun = num(c.sun, 0, 0.7, 0.3);
  out.ao = num(c.ao, 0, 0.7, 0);
  const bg = c.bg;
  if (Array.isArray(bg) && bg.length === 2) out.bg = [colour(bg[0], "#202020"), colour(bg[1], "#101010")];
  return out;
}

/** A new own style from any style (a shipped one, a pack's, an own one): its settings, a name and a fresh id. */
export function ownStyleFrom(from: StyleDef, name: string, id: string = newStyleId()): CustomStyle {
  const { group: _group, aliases: _aliases, ...rest } = structuredClone(from);
  return cleanOwnStyle({ ...rest, id, name }) ?? { id: "my_x", name: "x", base: "neon" };
}

/** The plan's own styles: every place that lists or resolves styles sets them from the building it shows. */
export function setCustomStyles(list: readonly unknown[] | null | undefined): void {
  const seen = new Set<string>();
  custom = [];
  for (const raw of Array.isArray(list) ? list.slice(0, MAX_OWN_STYLES) : []) {
    const c = cleanOwnStyle(raw);
    if (!c || seen.has(c.id)) continue;
    seen.add(c.id);
    custom.push({ ...c, group: "custom", aliases: [c.name] });
  }
}

/** One group of a style menu: `title` is a pack's name, the others are named by their `style_group_<group>` texts. */
export interface StyleGroup {
  group: "none" | "auto" | StyleDef["group"];
  title?: string;
  values: string[];
}

/** The styles a menu lists by group: Home 3D's, each pack's under its name, the plan's own; then `used`, if none has it. */
export function styleGroups(used?: string | null): (StyleGroup & { styles: readonly StyleDef[] })[] {
  const packs = new Map<string, StyleDef[]>();
  for (const s of packStyles()) packs.set(s.pack!.id, [...(packs.get(s.pack!.id) ?? []), s]);
  const groups = [
    { group: "neon" as const, styles: STYLES as readonly StyleDef[] },
    ...[...packs.values()].map((styles) => ({ group: "pack" as const, title: styles[0]!.pack!.name, styles })),
    { group: "custom" as const, styles: custom },
  ];
  const now = styleById(used);
  if (now && !groups.some((g) => g.styles.some((s) => s.id === now.id))) groups.push({ group: "used" as never, styles: [now] });
  return groups.filter((g) => g.styles.length).map((g) => ({ ...g, values: g.styles.map((s) => s.id) }));
}

/**
 * The choices of a style menu (#439), by group: "auto" (follow the HA theme, follow the sun, the house's plan), then the
 * styles of each group. `none` adds an empty choice (a card's evening and night styles); `theme` and `house` only where
 * a screen may follow them. `used`: what is chosen now, which stays a choice when no pack here has it.
 */
export function styleChoices(opts: { auto?: boolean; theme?: boolean; house?: boolean; none?: boolean; used?: string | null } = {}): StyleGroup[] {
  const out: StyleGroup[] = [];
  if (opts.none) out.push({ group: "none", values: [""] });
  const auto = [...(opts.theme ? ["theme"] : []), ...(opts.auto ? ["auto"] : []), ...(opts.house ? ["house"] : [])];
  if (auto.length) out.push({ group: "auto", values: auto });
  for (const { styles: _styles, ...group } of styleGroups(opts.used)) out.push(group);
  return out;
}

/** What a menu offers: the shipped styles, those of the installed packs and the plan's own ones. */
export function allStyles(): readonly StyleDef[] {
  return [...STYLES, ...packStyles(), ...custom];
}

/** Every style a word or an entity may name: also the eight of 1.x, whose packs need not be here. */
export function knownStyles(): readonly StyleDef[] {
  const here = new Set(packStyles().map((s) => s.id));
  return [...STYLES, ...OLD_STYLES.filter((s) => !here.has(s.id)), ...packStyles(), ...custom];
}

export function styleById(id: string | null | undefined): StyleDef | undefined {
  if (!id) return undefined;
  const mine = BY_ID.get(id) ?? custom.find((c) => c.id === id);
  if (mine) return mine;
  return OLD_BY_ID.has(id) ? (packStyles().find((s) => s.id === id) ?? OLD_BY_ID.get(id)) : packStyleById(id);
}

/** A stored style by the id its menu has it under: a pack may have changed the base look that is kept with it. */
export function menuStyleId(id: string): string {
  return styleById(id)?.id ?? id;
}

/** The classic look under a style (or a classic look itself); "neon" for anything unknown. */
export function baseOf(id: string | null | undefined): Theme {
  return styleById(id)?.base ?? "neon";
}

/** An id for a new own style. */
export function newStyleId(): string {
  return `my_${Math.random().toString(36).slice(2, 8)}`;
}

/** A style chosen for a screen: a style, "auto" (Day by sunlight, Neon after dark), "theme" (HA's theme) or "house". */
export type StyleChoice = string;

/** The house's plan: a style per time of day, switched by the sun or by the clock, or named by a helper entity. */
export interface StylePlan {
  style_day?: string | null;
  style_evening?: string | null;
  style_night?: string | null;
  /** "sun": day while the sun is up, evening after sunset until `style_night_at`; "time": by the three times. */
  style_switch?: "sun" | "time" | null;
  style_morning_at?: string | null;
  style_evening_at?: string | null;
  style_night_at?: string | null;
  /** An input_select / input_text whose state names a style: it wins while it names one. */
  style_entity?: string | null;
}

export type Phase = "day" | "evening" | "night";

/** "HH:MM" to minutes after midnight (null for anything else). */
export function clockMinutes(s: string | null | undefined): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(s?.trim() ?? "");
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  return h < 24 && min < 60 ? h * 60 + min : null;
}

/** The time of day the plan is in: by the sun (sunUp known) or by the clock. */
export function phaseOf(plan: StylePlan | null | undefined, now: Date, sunUp: boolean | null): Phase {
  const t = now.getHours() * 60 + now.getMinutes();
  const morning = clockMinutes(plan?.style_morning_at) ?? 7 * 60;
  const evening = clockMinutes(plan?.style_evening_at) ?? 18 * 60;
  const night = clockMinutes(plan?.style_night_at) ?? 23 * 60;
  const isNight = night > morning ? t >= night || t < morning : t >= night && t < morning;
  if ((plan?.style_switch ?? "sun") === "sun" && sunUp !== null) {
    if (sunUp) return "day";
    // after sunset: evening until the night time; before sunrise in the morning: night
    if (now.getHours() < 12) return "night";
    return isNight ? "night" : "evening";
  }
  if (isNight) return "night";
  // a night time after midnight: the evening runs on past midnight until it (upstream showed day there)
  return t >= evening || (night < morning && t < night) ? "evening" : "day";
}

/** Normalises a name for matching: lower case, umlauts folded, only letters and digits. */
function norm(s: string): string {
  return s
    .toLowerCase()
    .replace(/ä/g, "ae")
    .replace(/ö/g, "oe")
    .replace(/ü/g, "ue")
    .replace(/ß/g, "ss")
    .replace(/[^a-z0-9]+/g, "");
}

/** The style a word or entity state names: its id, an alias or a localised name (null when none). */
export function styleFromText(text: string | null | undefined, names: Record<string, string[]> = {}): string | null {
  if (!text) return null;
  const n = norm(text);
  if (!n) return null;
  // a pack's style as it is stored, or without its base look
  const exact = PACK_STYLE.test(text.trim()) ? styleById(text.trim()) : undefined;
  if (exact) return exact.id;
  for (const s of knownStyles()) if (norm(s.id) === n || s.aliases.some((a) => norm(a) === n) || (names[s.id] ?? []).some((a) => norm(a) === n)) return s.id;
  return null;
}

export interface StyleInputs {
  /** What the screen chose: a style id, "auto", "theme" or "house" (empty or unknown = "theme"). */
  choice?: StyleChoice | null;
  /** The card's own evening and night styles (with `choice` as its day style). */
  evening?: string | null;
  night?: string | null;
  /** The house's plan (settings). */
  plan?: StylePlan | null;
  /** State of the helper entity (the card's own, else the house's). */
  entityState?: string | null;
  /** A style set from outside for this screen (an action, a voice command) – wins. */
  override?: string | null;
  now: Date;
  sunUp: boolean | null;
  /** Home Assistant's theme is dark (true) or light (false), for "theme"; unknown counts as dark. */
  darkMode?: boolean | null;
  /** Localised names per style id, for matching an entity's state. */
  names?: Record<string, string[]>;
}

/** The style a screen shows now. */
export function resolveStyle(i: StyleInputs): string {
  const valid = (id: string | null | undefined): string | null => (styleById(id) ? id! : null);
  const over = valid(i.override);
  if (over) return over;
  const named = styleFromText(i.entityState, i.names);
  if (named) return named;
  const choice = i.choice || "theme";
  if (choice === "auto") return i.sunUp === true ? "day" : "neon";
  const byPhase = (day: string | null, evening: string | null, night: string | null, plan: StylePlan | null | undefined): string => {
    const phase = phaseOf(plan, i.now, i.sunUp);
    if (phase === "night") return night ?? evening ?? day ?? "neon";
    if (phase === "evening") return evening ?? day ?? "neon";
    return day ?? "neon";
  };
  if (choice === "house") {
    const p = i.plan;
    return byPhase(valid(p?.style_day), valid(p?.style_evening), valid(p?.style_night), p);
  }
  // "theme", and a choice this version doesn't know (an own style the plan no longer has): follow HA's theme
  const own = valid(choice) ?? (i.darkMode === false ? "day" : "neon");
  const evening = valid(i.evening);
  const night = valid(i.night);
  return evening || night ? byPhase(own, evening, night, i.plan) : own;
}
