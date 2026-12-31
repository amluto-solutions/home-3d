// Every setting of Home 3D, registered once (#139): its section and card, whether it belongs to the house (saved in the
// plan, every screen sees it) or to this device (this browser only), who may change it, its control, its default and
// how it is read and written. The Settings page, its search and its deep links all come from this list, so a new
// setting is one entry here. Pure data and functions: no Lit, no texts table (labels are text keys), so tests run it
// and the page's own bundle stays small.

import { drawnStyle } from "../drawn-style.ts";
import { FLAT_FLOORS_MAX, flatOf, ownFloors } from "../flat-home.ts";
import { houseInLook } from "../look-surface.ts";
import type { Building, BuildingSettings, StartView } from "../model.ts";
import { DEFAULT_WEATHER_EFFECTS, householdCalendars, labelScale, WEATHER_EFFECTS } from "../model.ts";
import type { HomeAssistant } from "../types.ts";
import { entityName, fromCelsius, tempUnit, toCelsius } from "../devices.ts";
import { DIRECTOR_DEFAULT, directorOf, doorbellCamera, doorbellEntities, HOLD_DEFAULT, HOLD_MAX, HOLD_MIN } from "../director.ts";
import { isRainSource, weatherEntity } from "../weather.ts";
import { backdropImage } from "../backdrop.ts";
import { TABLET_IDLE_DEFAULT } from "../kiosk.ts";
import { CARD_HOLD_DEFAULT, CARD_HOLD_KEY, CARD_TIME_MAX, ZOOM_CLOSE_KEY } from "../card-times.ts";
import { fetchPackUpdates, getPointLimits, getVoiceSettings, listHomes, setHomeSwitcher, setPackUpdateSettings, setVoiceSentences, type HomesList, type PointLimits, type SentenceMode } from "../api.ts";
import type { PackUpdateSettings, PackUpdateStatus } from "../pack-updates.ts";
import { SHOW_PRESENCE } from "../flags.ts";
import { released } from "../features.ts";
import { SEASON_EFFECT_MODES, SEASON_IDS, type SeasonEffectMode } from "../season-ids.ts";
import { EFFECT_DEFAULTS } from "../room-effects.ts";
import { formatImperial, lengthUnit, parseLength, unitLabel, type LengthUnit } from "../units.ts";
// this device's look and screen rows live with the View panel's list (#247), which the panel loads without this file
import { REST } from "./rest-settings.ts";
import { deviceSwitch, LOOK, SCREEN, styleOptions } from "./view-settings.ts";
import { LANGUAGE } from "./language.ts";
import { menuStyleId, styleChoices } from "../looks.ts";

export { deviceChoice, deviceSwitch } from "./view-settings.ts";

/** house: saved in this plan. install: kept by Home Assistant for every home (outside the plan). device: this browser only. */
export type Scope = "house" | "install" | "device";
/** Who may change it: anyone (device rows), editors (house and install rows), Home Assistant admins. */
export type Permission = "everyone" | "editor" | "ha_admin";
export type GroupId = "house" | "live" | "device" | "device_use" | "system";
/** Who a Settings page affects (#248, the menus redesign #219): the menu shows one side at a time, then topics. */
export type Audience = "home" | "device";
export type SectionId =
  | "general"
  | "scene"
  | "energy"
  | "fun"
  | "warnings"
  | "effects"
  | "cameras"
  | "household"
  | "favourites"
  | "look"
  | "screen"
  | "voice"
  | "homes"
  | "access"
  | "packs"
  | "backup"
  | "advanced"
  | "view3d"
  | "people"
  | "tablets"
  | "cards";

/** A text key: the page's own ("st_…") or a main one (i18n.ts). */
export type TextKey = string;

export interface Card {
  id: string;
  title: TextKey;
}

export interface Section {
  id: SectionId;
  group: GroupId;
  /** A line icon's name (settings-icons.ts), drawn beside the section's name (#248: no glyphs). */
  icon: string;
  title: TextKey;
  hint: TextKey;
  cards: Card[];
  /** Not in the menu (search and links still reach it): the fun switches live on the Extensions tab (#248). */
  hidden?: boolean;
}

/** This device's preferences ("home3d.<key>" in localStorage). */
export interface DevicePrefs {
  get(key: string): string | null;
  /** null removes the key (back to the default). */
  set(key: string, value: string | null): void;
}

/** What a setting is read from and written to. */
export interface SettingsEnv {
  building: Building | null;
  hass: HomeAssistant | undefined;
  prefs: DevicePrefs;
  /** The 3D view as it was last shown on this device (the start view takes it), null before it was shown. */
  lastView?: StartView | null;
  /** Answers of settings kept outside the plan (pack updates, voice sentences …), by loader id; filled by the page. */
  remote?: Record<string, unknown>;
  /** The packs that are here: a language pack adds its language to the choice (#791). */
  packs?: readonly { language?: string }[];
  /** The page's texts, for a setting that asks before it writes. */
  t?: (key: string, vars?: Record<string, string | number>) => string;
  /** The versions running (the About card, #248): this page's code and Home Assistant's side. */
  version?: { frontend: string; backend: string | null };
}

export interface Option {
  value: string;
  /** A text key, or the text itself with `raw`. */
  label: TextKey;
  raw?: boolean;
  /** A drop-down's group heading (a text key): options with the same group are listed together (#247). */
  group?: TextKey;
  /** The heading is the text itself (a pack's name). */
  rawGroup?: boolean;
  /** The look a "follow" choice shows now, as it is called: the choice reads "Follow the sun (now Day)" (#247). */
  now?: string;
}

export type Control =
  | { kind: "switch" }
  | {
      kind: "number";
      step: number;
      min?: number;
      max?: number;
      /** Shown after the field (a text key or a unit like "s"). */
      unit?: string | ((env: SettingsEnv) => string);
      /** An empty field is allowed and means the default (null). */
      clearable?: boolean;
      /** What an empty field means, shown in it (a text key): "always" (#256). */
      empty?: TextKey;
      /** A length: stored in metres, shown and typed in the plan's unit (feet and inches when imperial, #117). */
      length?: boolean;
    }
  | { kind: "segment"; options: Option[] | ((env: SettingsEnv) => Option[]) }
  /** `more`: its last line leads an editor to the packs of this kind (#791). */
  | { kind: "select"; options: (env: SettingsEnv) => Option[]; more?: "style" | "language" }
  | {
      kind: "entity";
      filter: (id: string, env: SettingsEnv) => boolean;
      /** What "automatic" picks now (undefined: no automatic choice, only "none"). */
      auto?: (env: SettingsEnv) => string | null | undefined;
    }
  | { kind: "text"; placeholder?: TextKey; maxLength?: number }
  | { kind: "time" }
  /** A time of day stored as a number of hours (14.5 = 14:30), picked with the time field (#225). */
  | { kind: "hour" }
  | { kind: "colour"; fallback: string | ((env: SettingsEnv) => string); clearable?: boolean }
  | { kind: "range"; min: number; max: number; step: number; /** Words at the two ends instead of the number (#456). */ ends?: [TextKey, TextKey] }
  | { kind: "checks"; options: Option[] | ((env: SettingsEnv) => Option[]) }
  /** A button; `action` names what the page does (it may also write, see Setting.write). */
  | { kind: "action"; button: TextKey; action: string }
  /** A list the page draws itself (the warnings dismissed for good). */
  | { kind: "list"; list: "alert_ignored" }
  /** The list of homes with its buttons (#296); a lazy chunk draws it. */
  | { kind: "homes" }
  /** The neighbourhood map from OpenStreetMap (#464): load, align, hide houses; a lazy chunk draws it. */
  | { kind: "surroundings" }
  /** The card templates (#495): the templates by kind, the card form in tabs and a preview; a lazy chunk draws it. */
  | { kind: "card_templates" }
  /** The restore points of the home (#845): how many, how much room, and each with what to do with it; a lazy chunk draws it. */
  | { kind: "restore_points" }
  /** Connect a SpaceMouse (#766); a lazy chunk draws it. */
  | { kind: "spacemouse" }
  /** A block the editor bundle draws (lists with their own logic: favourites, own buttons, backup …). */
  | { kind: "embed"; topic: EmbedTopic }
  /** Only words: where something is set instead (the card options, the modules' settings). */
  | { kind: "note" }
  /** A line to read, not change: what `read` gives (the installed version on the About card, #248). */
  | { kind: "info" };

/** The editor parts the page shows as they are (`<h3d-editor topic=…>`, see editor.ts renderTopic). */
export type EmbedTopic =
  | "favorites"
  | "own_buttons"
  | "media_presets"
  | "director_triggers"
  | "editors"
  | "tablet_users"
  | "backup"
  | "backdrop_picture"
  | "energy_balance"
  | "hologram"
  | "household_card"
  | "presence"
  | "person_dots"
  | "irrigation"
  | "plan_faults"
  | "alert_sensors";

/** What a write did: a new plan to save, a promise (a setting kept elsewhere), or nothing more (a device pref). */
export type WriteResult = Building | Promise<unknown> | void;

export interface Setting<V = unknown> {
  /** Unique; the deep link's last part (#settings/<section>/<id>). */
  id: string;
  section: SectionId;
  card: string;
  scope: Scope;
  permission: Permission;
  label: TextKey;
  hint?: TextKey;
  /** A second sentence after the hint, shown only while lengths show in feet and inches (the typing tip, #324). */
  hintImperial?: TextKey;
  /** Extra words search finds it by ("dark" finds the look). */
  keywords?: string[];
  control: Control;
  default: V;
  read(env: SettingsEnv): V;
  write?(env: SettingsEnv, value: V): WriteResult;
  /** Shown only when this says so (feature flags, released(), other settings). */
  visible?(env: SettingsEnv): boolean;
  /** Device prefs this row keeps (reset with "Reset this device's preferences"). */
  prefKeys?: string[];
  /** Loader (see LOADERS in the page) whose answer `read` takes from env.remote. */
  loader?: string;
}

// ---------------------------------------------------------------------------------------------------- sections

/**
 * Who a change affects (#248, option B of the redesign #219): each group belongs to one side, and each page says its
 * side once. The dialog's menu (#496) lists the sections by TOPIC_GROUPS instead.
 */
export const GROUPS: { id: GroupId; audience: Audience; title: TextKey }[] = [
  { id: "house", audience: "home", title: "st_group_house" },
  { id: "live", audience: "home", title: "st_group_live" },
  { id: "system", audience: "home", title: "st_group_system" },
  { id: "device", audience: "device", title: "st_group_looks" },
  { id: "device_use", audience: "device", title: "st_group_works" },
];

/** The side of the menu a section is on. */
export function audienceOf(sec: Pick<Section, "group">): Audience {
  return GROUPS.find((g) => g.id === sec.group)?.audience ?? "home";
}

/**
 * The Settings dialog's topics (#496, ported from NeonPlan 3D 4.0.0): five groups on its left, both sides of the old
 * menu together (each page still says who a change affects). Every section in the menu is in exactly one group.
 */
export const TOPIC_GROUPS: { id: string; title: TextKey; sections: SectionId[] }[] = [
  { id: "house", title: "st_topics_house", sections: ["homes", "general", "scene", "energy", "favourites"] },
  { id: "look", title: "st_topics_look", sections: ["look", "view3d", "effects"] },
  { id: "screens", title: "st_topics_screens", sections: ["screen", "tablets", "cards", "cameras"] },
  { id: "live", title: "st_topics_live", sections: ["warnings", "household", "people", "voice", "packs"] },
  { id: "system", title: "st_topics_system", sections: ["access", "backup", "advanced"] },
];

export const SECTIONS: Section[] = [
  {
    id: "general",
    group: "house",
    icon: "home",
    title: "st_sec_general",
    hint: "st_sec_general_hint",
    cards: [
      { id: "plan", title: "st_card_plan" },
      { id: "opening", title: "st_card_opening" },
      { id: "check", title: "st_card_faults" },
    ],
  },
  {
    id: "scene",
    group: "house",
    icon: "sun",
    title: "st_sec_scene",
    hint: "st_sec_scene_hint",
    cards: [
      { id: "sun", title: "st_card_sun" },
      { id: "weather", title: "st_card_weather" },
      { id: "backdrop", title: "st_card_backdrop" },
      { id: "facade", title: "st_card_facade" },
      { id: "style_plan", title: "st_card_style_plan" },
      { id: "flat", title: "st_card_flat" },
      { id: "surroundings", title: "st_card_surround" },
    ],
  },
  {
    id: "energy",
    group: "house",
    icon: "zap",
    title: "st_sec_energy",
    hint: "st_sec_energy_hint",
    cards: [
      { id: "meters", title: "st_card_meters" },
      { id: "hologram", title: "st_card_hologram" },
    ],
  },
  {
    id: "favourites",
    group: "house",
    icon: "star",
    title: "st_sec_favourites",
    hint: "st_sec_favourites_hint",
    cards: [
      { id: "favourites", title: "st_card_favourites" },
      { id: "buttons", title: "st_card_buttons" },
      { id: "presets", title: "st_card_presets" },
    ],
  },
  /* the fun switches sit on the Extensions tab (#248); search and old links still find them here */
  {
    id: "fun",
    group: "house",
    icon: "sparkles",
    title: "st_sec_fun",
    hint: "st_sec_fun_hint",
    hidden: true,
    cards: [
      { id: "eggs", title: "st_card_eggs" },
      { id: "pets", title: "st_card_pets" },
      { id: "seasons", title: "st_card_seasons" },
    ],
  },
  {
    id: "warnings",
    group: "live",
    icon: "alert",
    title: "st_sec_warnings",
    hint: "st_sec_warnings_hint",
    cards: [
      { id: "warnings", title: "st_card_warnings" },
      { id: "dismissed", title: "st_card_dismissed" },
    ],
  },
  { id: "effects", group: "live", icon: "waves", title: "st_sec_effects", hint: "st_sec_effects_hint", cards: [{ id: "motion", title: "st_card_motion" }] },
  {
    id: "cameras",
    group: "live",
    icon: "camera",
    title: "st_sec_cameras",
    hint: "st_sec_cameras_hint",
    cards: [
      { id: "cameras", title: "st_card_cameras" },
      { id: "director", title: "st_card_director" },
    ],
  },
  {
    id: "household",
    group: "live",
    icon: "calendar",
    title: "st_sec_household",
    hint: "st_sec_household_hint",
    cards: [
      { id: "bins", title: "st_card_bins" },
      { id: "pinboard", title: "st_card_pinboard" },
      { id: "garden", title: "st_card_garden" },
    ],
  },
  /* the Locating assistant, how located people show and presence (were under Advanced, #248) */
  { id: "people", group: "live", icon: "users", title: "st_sec_people", hint: "st_sec_people_hint", cards: [{ id: "people", title: "st_card_people" }] },
  /* the homes: open, add, rename, duplicate, delete (moved here from the top bar, #296) */
  { id: "homes", group: "system", icon: "home", title: "st_sec_homes", hint: "st_sec_homes_hint", cards: [{ id: "homes", title: "st_card_homes" }] },
  /* "Tablets & access" split in two (#248) */
  { id: "access", group: "system", icon: "key", title: "st_sec_editors", hint: "st_sec_access_hint", cards: [{ id: "editors", title: "st_card_editors" }] },
  { id: "tablets", group: "system", icon: "tablet", title: "st_sec_tablets", hint: "st_sec_tablets_hint", cards: [{ id: "tablets", title: "st_card_tablets" }] },
  /* dashboard cards set up once, picked by a tablet or a phone (#495) */
  { id: "cards", group: "system", icon: "tablet", title: "st_sec_cards", hint: "st_sec_cards_hint", cards: [{ id: "cards", title: "st_card_cards" }] },
  { id: "packs", group: "system", icon: "package", title: "st_sec_packs", hint: "st_sec_packs_hint", cards: [{ id: "updates", title: "st_card_updates" }] },
  { id: "backup", group: "system", icon: "history", title: "st_sec_backup", hint: "st_sec_backup_hint", cards: [{ id: "points", title: "backup_history" }, { id: "backup", title: "st_card_backup" }] },
  {
    id: "advanced",
    group: "system",
    icon: "sliders",
    title: "st_sec_advanced",
    hint: "st_sec_advanced_hint",
    cards: [
      { id: "advanced", title: "st_card_advanced" },
      { id: "about", title: "st_card_about" },
    ],
  },
  /* this device: how it looks (Appearance with the clock, the 3D view) and how it works (#248) */
  {
    id: "look",
    group: "device",
    icon: "palette",
    title: "st_sec_look",
    hint: "st_sec_look_hint",
    cards: [
      { id: "look", title: "st_card_look" },
      { id: "clock", title: "st_clock" },
    ],
  },
  {
    id: "view3d",
    group: "device",
    icon: "cube",
    title: "st_sec_view3d",
    hint: "st_sec_view3d_hint",
    cards: [
      { id: "show", title: "st_card_show" },
      { id: "markers", title: "st_card_markers" },
      { id: "cards", title: "st_cards_title" },
    ],
  },
  /* the old View menu's Controls row and FPS, with full labels (#246) */
  {
    id: "screen",
    group: "device_use",
    icon: "monitor",
    title: "st_sec_screen",
    hint: "st_sec_screen_hint",
    cards: [
      { id: "screen", title: "st_card_screen" },
      { id: "rest", title: "st_card_rest" },
      { id: "controls", title: "st_card_controls" },
      { id: "device_reset", title: "st_card_device_reset" },
    ],
  },
  { id: "voice", group: "device_use", icon: "mic", title: "st_sec_voice", hint: "st_sec_voice_hint", cards: [{ id: "voice", title: "st_card_voice" }] },
];

export function sectionOf(id: string): Section | undefined {
  return SECTIONS.find((s) => s.id === id);
}

// ---------------------------------------------------------------------------------------------------- helpers

/** A copy of the plan with some settings changed (the plan itself is never changed in place). */
export function withSettings(b: Building, patch: Partial<BuildingSettings>): Building {
  const next = structuredClone(b);
  Object.assign(next.settings, patch);
  return next;
}

/** A copy of the plan with one part of the settings (director, household …) merged. */
function withPart<K extends "director" | "household" | "halloween" | "terrain" | "backdrop" | "winter">(b: Building, key: K, patch: Partial<NonNullable<BuildingSettings[K]>>): Building {
  const next = structuredClone(b);
  // the first change of the director keeps what was on by default (#839): the server fills missing events with "off"
  next.settings[key] = { ...((next.settings[key] ?? (key === "director" ? DIRECTOR_DEFAULT : {})) as object), ...patch } as BuildingSettings[K];
  return next;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const settingsOf = (env: SettingsEnv): Partial<BuildingSettings> => env.building?.settings ?? {};

/** A plain on / off house setting stored as `key` (missing = `def`). */
function houseSwitch(id: string, section: SectionId, card: string, key: keyof BuildingSettings, def: boolean, label: TextKey, hint?: TextKey, keywords?: string[]): Setting<boolean> {
  return {
    id,
    section,
    card,
    scope: "house",
    permission: "editor",
    label,
    hint,
    keywords,
    control: { kind: "switch" },
    default: def,
    read: (env) => {
      const v = settingsOf(env)[key];
      return typeof v === "boolean" ? v : def;
    },
    write: (env, v) => withSettings(env.building!, { [key]: v }),
  };
}

/** A house entity choice stored as `key` (null: none / automatic). */
function houseEntity(id: string, section: SectionId, card: string, key: keyof BuildingSettings, label: TextKey, hint: TextKey | undefined, filter: (id: string, env: SettingsEnv) => boolean, auto?: (env: SettingsEnv) => string | null | undefined, keywords?: string[]): Setting<string | null> {
  return {
    id,
    section,
    card,
    scope: "house",
    permission: "editor",
    label,
    hint,
    keywords,
    control: { kind: "entity", filter, auto },
    default: null,
    read: (env) => (settingsOf(env)[key] as string | null | undefined) ?? null,
    write: (env, v) => withSettings(env.building!, { [key]: v }),
  };
}

type EffectKey = keyof typeof EFFECT_DEFAULTS;

/** One live-effect value (#10): stored in °C (temperatures) or seconds, shown in Home Assistant's unit; empty = default. */
function effect(id: EffectKey, section: SectionId, card: string, label: TextKey, temperature: boolean, keywords: string[], hint?: TextKey): Setting<number | null> {
  const toShown = (env: SettingsEnv, v: number) => (temperature && env.hass ? Math.round(fromCelsius(env.hass, v) * 10) / 10 : v);
  return {
    id: `effects.${id}`,
    section,
    card,
    scope: "house",
    permission: "editor",
    label,
    hint,
    keywords,
    control: { kind: "number", step: temperature ? 1 : 5, min: temperature ? -20 : 0, max: temperature ? 212 : 3600, clearable: true, unit: (env) => (temperature ? (env.hass ? tempUnit(env.hass) : "°C") : "st_seconds") },
    default: toShownDefault(id),
    read: (env) => {
      const v = env.building?.settings.effects?.[id];
      return typeof v === "number" ? toShown(env, v) : null;
    },
    write: (env, v) => {
      const stored = v === null || !Number.isFinite(v) ? null : temperature ? clamp(toCelsius(v, env.hass ? tempUnit(env.hass) : "°C"), -20, 100) : clamp(Math.round(v), 0, 3600);
      const next: NonNullable<BuildingSettings["effects"]> = { ...(env.building!.settings.effects ?? {}), [id]: stored };
      for (const k of Object.keys(next) as EffectKey[]) if (next[k] === null || next[k] === undefined) delete next[k];
      return withSettings(env.building!, { effects: Object.keys(next).length ? next : null });
    },
  };
}

function toShownDefault(id: EffectKey): number {
  return EFFECT_DEFAULTS[id];
}

/** "Automatic (…)" / "None" are added by the page for entity controls. */
const domain = (id: string) => id.split(".")[0];

// ---------------------------------------------------------------------------------------------------- the settings

const GENERAL: Setting[] = [
  {
    id: "units",
    section: "general",
    card: "plan",
    scope: "house",
    permission: "editor",
    label: "units",
    hint: "units_hint",
    hintImperial: "units_tip",
    keywords: ["feet", "inches", "metres", "meters", "imperial", "metric"],
    control: {
      kind: "segment",
      options: [
        { value: "auto", label: "quality_auto" },
        { value: "metric", label: "units_metric" },
        { value: "imperial", label: "units_imperial" },
      ],
    },
    default: "auto",
    read: (env) => settingsOf(env).units ?? "auto",
    write: (env, v) => withSettings(env.building!, { units: v === "metric" || v === "imperial" ? v : null }),
  } as Setting<string>,
  {
    id: "grid",
    section: "general",
    card: "plan",
    scope: "house",
    permission: "editor",
    label: "grid",
    keywords: ["snap", "step"],
    control: { kind: "number", step: 0.01, min: 0.01, max: 1, length: true },
    default: 0.05,
    read: (env) => settingsOf(env).grid ?? 0.05,
    write: (env, v) => withSettings(env.building!, { grid: clamp(v, 0.01, 1) }),
  } as Setting<number>,
  {
    id: "terrain.level",
    section: "general",
    card: "plan",
    scope: "house",
    permission: "editor",
    label: "terrain_level",
    hint: "terrain_hint",
    keywords: ["ground", "cellar", "basement", "hill"],
    control: { kind: "number", step: 0.05, min: -20, max: 20, unit: "m", clearable: true, length: true },
    default: -0.2,
    read: (env) => env.building?.settings.terrain?.level ?? null,
    write: (env, v) => withPart(env.building!, "terrain", { level: v === null ? null : clamp(v, -20, 20) }),
  } as Setting<number | null>,
  {
    id: "wall_exterior",
    section: "general",
    card: "plan",
    scope: "house",
    permission: "editor",
    label: "wall_exterior",
    keywords: ["thickness", "outer"],
    control: { kind: "number", step: 0.01, min: 0.02, max: 1, length: true },
    default: 0.24,
    read: (env) => settingsOf(env).wall_exterior ?? 0.24,
    write: (env, v) => withSettings(env.building!, { wall_exterior: clamp(v, 0.02, 1) }),
  } as Setting<number>,
  {
    id: "wall_interior",
    section: "general",
    card: "plan",
    scope: "house",
    permission: "editor",
    label: "wall_interior",
    keywords: ["thickness", "inner"],
    control: { kind: "number", step: 0.01, min: 0.02, max: 1, length: true },
    default: 0.12,
    read: (env) => settingsOf(env).wall_interior ?? 0.12,
    write: (env, v) => withSettings(env.building!, { wall_interior: clamp(v, 0.02, 1) }),
  } as Setting<number>,
  {
    id: "north",
    section: "general",
    card: "plan",
    scope: "house",
    permission: "editor",
    label: "north",
    hint: "north_hint",
    keywords: ["compass", "sun", "orientation"],
    control: { kind: "number", step: 1, min: 0, max: 359, unit: "°" },
    default: 0,
    read: (env) => settingsOf(env).north ?? 0,
    write: (env, v) => withSettings(env.building!, { north: ((Math.round(v) % 360) + 360) % 360 }),
  } as Setting<number>,
  {
    id: "label_scale",
    section: "general",
    card: "plan",
    scope: "house",
    permission: "editor",
    label: "room_names_size",
    hint: "room_names_size_hint",
    keywords: ["room names", "labels", "size", "text"],
    control: { kind: "number", step: 10, min: 50, max: 200, unit: "%" },
    default: 100,
    read: (env) => Math.round(labelScale(settingsOf(env)) * 100),
    // 100 % is the usual size: the key goes (null)
    write: (env, v) => withSettings(env.building!, { label_scale: Math.abs(v - 100) < 1 ? null : clamp(v, 50, 200) / 100 }),
  } as Setting<number>,
  houseSwitch("lock_plan", "general", "plan", "lock_plan", false, "plan_lock", "st_lock_plan_hint", ["lock", "fixed", "accident"]),
  {
    id: "start_view",
    section: "general",
    card: "opening",
    scope: "house",
    permission: "editor",
    label: "st_start_view",
    hint: "st_start_view_hint",
    keywords: ["camera", "angle", "opens", "remember", "pin"],
    control: { kind: "action", button: "st_start_view_use", action: "start_view" },
    default: null,
    read: (env) => settingsOf(env).start_view ?? null,
    // the action takes the last 3D view; null (the page's "Default" button) goes back to the fitted view
    write: (env, v) => withSettings(env.building!, { start_view: (v as StartView | null) ?? null }),
  } as Setting<StartView | null>,
  // named views, their order and which one the house opens with are kept on the page of the views (#620, #862)
  { id: "views", section: "general", card: "opening", scope: "device", permission: "everyone", label: "views_bar", keywords: ["view", "camera", "position", "angle", "start"], control: { kind: "action", button: "st_open", action: "sheet:views" }, default: null, read: () => null },
  {
    id: "open_floor",
    section: "general",
    card: "opening",
    scope: "house",
    permission: "editor",
    label: "st_start_floor",
    hint: "st_start_floor_hint",
    control: {
      kind: "select",
      options: (env) => [{ value: "", label: "st_start_floor_house" }, ...(env.building?.floors ?? []).map((f) => ({ value: f.id, label: f.name, raw: true }))],
    },
    default: "",
    read: (env) => settingsOf(env).open_floor ?? "",
    write: (env, v) => withSettings(env.building!, { open_floor: v || null }),
  } as Setting<string>,
  {
    id: "editor_floor",
    section: "general",
    card: "opening",
    scope: "house",
    permission: "editor",
    label: "editor_floor",
    hint: "editor_floor_hint",
    control: {
      kind: "select",
      options: (env) => [{ value: "", label: "editor_floor_auto" }, ...(env.building?.floors ?? []).map((f) => ({ value: f.id, label: f.name, raw: true }))],
    },
    default: "",
    read: (env) => settingsOf(env).editor_floor ?? "",
    write: (env, v) => withSettings(env.building!, { editor_floor: v || null }),
  } as Setting<string>,
];

const WARNINGS: Setting[] = [
  houseSwitch("rain_warning", "warnings", "warnings", "rain_warning", true, "rain_warning", undefined, ["window", "rain"]),
  houseEntity("rain_entity", "warnings", "warnings", "rain_entity", "rain_entity", "rain_entity_hint", (id, env) => !!env.hass && isRainSource(env.hass, id), undefined, ["weather station", "rain sensor"]),
  houseSwitch("alert_names", "warnings", "warnings", "alert_names", true, "alert_names", "alert_names_hint", ["device", "names", "banner"]),
  houseSwitch("alert_unavailable", "warnings", "warnings", "alert_unavailable", false, "alert_unavailable", "alert_unavailable_hint", ["battery", "contact", "offline"]),
  houseEntity("outage_entity", "warnings", "warnings", "outage_entity", "outage_entity", "outage_entity_hint", (id) => /^(binary_sensor|sensor|input_boolean|switch)\./.test(id), undefined, ["power", "grid", "ups", "blackout"]),
  {
    id: "alert_ignored",
    section: "warnings",
    card: "dismissed",
    scope: "house",
    permission: "editor",
    label: "alert_ignored",
    hint: "alert_ignored_hint",
    keywords: ["dismissed", "ignored", "restore", "banner"],
    control: { kind: "list", list: "alert_ignored" },
    default: [],
    read: (env) => settingsOf(env).alert_ignored ?? [],
    write: (env, v) => withSettings(env.building!, { alert_ignored: v as BuildingSettings["alert_ignored"] }),
  },
];

const EFFECTS: Setting[] = [
  effect("motion_seconds", "effects", "motion", "effects_motion_seconds", false, ["motion", "light up", "presence"], "effects_hint"),
  effect("radiator_cold", "effects", "motion", "effects_radiator_cold", true, ["radiator", "heating", "blue"]),
  effect("radiator_hot", "effects", "motion", "effects_radiator_hot", true, ["radiator", "heating", "red"]),
  effect("tank_cold", "effects", "motion", "effects_tank_cold", true, ["cylinder", "hot water", "tank"]),
  effect("tank_hot", "effects", "motion", "effects_tank_hot", true, ["cylinder", "hot water", "tank"]),
];

/**
 * A row that only points to where a setting moved to (#295): its button opens `target` ("<section>:<setting id>").
 * It is a device row (it opens a device page) that anyone may use, so it works for viewers too.
 */
function linkRow(id: string, section: SectionId, card: string, target: string, label: TextKey, button: TextKey, keywords?: string[]): Setting<null> {
  return { id, section, card, scope: "device", permission: "everyone", label, keywords, control: { kind: "action", button, action: `goto:${target}` }, default: null, read: () => null };
}

/** The live director's events (house) and its switch on this device; Camera Cockpit. */
const directorPart = (env: SettingsEnv) => directorOf(env.building);
const directorSwitch = (id: "doorbell" | "appliances" | "alerts" | "live", label: TextKey, hint?: TextKey, keywords?: string[]): Setting<boolean> => ({
  id: `director.${id}`,
  section: "cameras",
  card: "director",
  scope: "house",
  permission: "editor",
  label,
  hint,
  keywords,
  control: { kind: "switch" },
  default: !!DIRECTOR_DEFAULT[id],
  read: (env) => !!directorPart(env)[id],
  write: (env, v) => withPart(env.building!, "director", { [id]: v }),
});
const placedCameras = (env: SettingsEnv) => new Set((env.building?.floors ?? []).flatMap((f) => f.placements.map((p) => p.entity_id)).filter((id) => id.startsWith("camera.")));

const CAMERAS: Setting[] = [
  effect("camera_seconds", "cameras", "cameras", "effects_camera_seconds", false, ["camera", "red", "motion", "hold"]),
  // the live director on this device: the same key the panel reads (director.ts directorOnHere, "home3d.director")
  // kept per device, so it sits on This device > Screen now (#295); a link stays here
  deviceSwitch("director_here", "screen", "screen", "director", false, "director_here", "st_director_here_hint", ["director", "tablet", "move by itself"]),
  linkRow("director_here_link", "cameras", "director", "screen:director_here", "st_director_here_moved", "st_go_screen", ["director", "tablet", "this device"]),
  directorSwitch("doorbell", "director_doorbell", undefined, ["doorbell", "ring", "door"]),
  {
    id: "director.doorbell_entity",
    section: "cameras",
    card: "director",
    scope: "house",
    permission: "editor",
    label: "director_doorbell_entity",
    keywords: ["doorbell"],
    control: { kind: "entity", filter: (id) => id.startsWith("event.") || id.startsWith("binary_sensor."), auto: (env) => (env.hass ? (doorbellEntities(env.hass)[0] ?? null) : undefined) },
    default: null,
    visible: (env) => !!directorPart(env).doorbell,
    read: (env) => directorPart(env).doorbell_entity ?? null,
    write: (env, v) => withPart(env.building!, "director", { doorbell_entity: v }),
  } as Setting<string | null>,
  {
    id: "director.doorbell_camera",
    section: "cameras",
    card: "director",
    scope: "house",
    permission: "editor",
    label: "director_doorbell_camera",
    hint: "director_no_camera",
    keywords: ["doorbell", "camera"],
    control: {
      kind: "entity",
      filter: (id, env) => placedCameras(env).has(id),
      // the doorbell's own camera, found on its device, unless one is chosen
      auto: (env) => {
        const bell = env.hass ? (directorPart(env).doorbell_entity ?? doorbellEntities(env.hass)[0] ?? null) : null;
        return env.hass && bell ? doorbellCamera(env.hass, bell, [...placedCameras(env)]) : null;
      },
    },
    default: null,
    visible: (env) => !!directorPart(env).doorbell,
    read: (env) => directorPart(env).doorbell_camera ?? null,
    write: (env, v) => withPart(env.building!, "director", { doorbell_camera: v }),
  } as Setting<string | null>,
  {
    id: "director.motion",
    section: "cameras",
    card: "director",
    scope: "house",
    permission: "editor",
    label: "director_motion",
    hint: "director_no_camera",
    keywords: ["person", "people", "motion"],
    control: {
      kind: "segment",
      options: [
        { value: "off", label: "director_motion_off" },
        { value: "person", label: "director_motion_person" },
        { value: "all", label: "director_motion_all" },
      ],
    },
    default: "off",
    read: (env) => directorPart(env).motion ?? "off",
    write: (env, v) => withPart(env.building!, "director", { motion: v as "off" | "person" | "all" }),
  } as Setting<string>,
  directorSwitch("appliances", "director_appliances", undefined, ["washer", "dryer", "dishwasher"]),
  directorSwitch("alerts", "director_alerts", undefined, ["warning", "smoke"]),
  directorSwitch("live", "director_live", "director_live_hint", ["stream", "video"]),
  {
    id: "director.hold",
    section: "cameras",
    card: "director",
    scope: "house",
    permission: "editor",
    label: "director_hold",
    hint: "director_back_hint",
    keywords: ["back", "return", "seconds"],
    control: { kind: "number", step: 5, min: HOLD_MIN, max: HOLD_MAX, unit: "st_seconds" },
    default: HOLD_DEFAULT,
    read: (env) => directorPart(env).hold ?? HOLD_DEFAULT,
    write: (env, v) => withPart(env.building!, "director", { hold: clamp(Math.round(v), HOLD_MIN, HOLD_MAX) }),
  } as Setting<number>,
  {
    id: "director.triggers",
    section: "cameras",
    card: "director",
    scope: "house",
    permission: "editor",
    label: "director_triggers",
    hint: "director_triggers_hint",
    keywords: ["garage", "gate", "trigger"],
    control: { kind: "embed", topic: "director_triggers" },
    default: [],
    read: (env) => directorPart(env).triggers ?? [],
  },
];

/** Whether the house shows easter eggs at all (#139): on unless switched off. */
export function easterEggsOn(settings: Pick<BuildingSettings, "easter_eggs"> | null | undefined): boolean {
  return settings?.easter_eggs !== false;
}

/** One switch per holiday (#239): off is stored as false under its id, on removes it. */
const SEASON_SETTINGS: Setting<boolean>[] = SEASON_IDS.map((id) => ({
  id: `seasons.${id}`,
  section: "fun",
  card: "seasons",
  scope: "house",
  permission: "editor",
  label: `season_name_${id}` as TextKey,
  keywords: ["holiday", "season", "christmas", "easter", "theme", id.replace(/_/g, " ")],
  control: { kind: "switch" },
  default: true,
  visible: (env) => released("fun_seasons") && easterEggsOn(env.building?.settings),
  read: (env) => env.building?.settings.seasons?.[id] !== false,
  write: (env, v) => {
    const next = structuredClone(env.building!);
    const seasons = { ...(next.settings.seasons ?? {}) };
    if (v) delete seasons[id];
    else seasons[id] = false;
    next.settings.seasons = seasons;
    return next;
  },
}));

/** Festive roof (#594): the fairy lights along the eaves and the snow on the roof, beside the holidays on their card. */
const seasonsShown = (env: SettingsEnv) => released("fun_seasons") && easterEggsOn(env.building?.settings);
const winterPart = (env: SettingsEnv): NonNullable<BuildingSettings["winter"]> => env.building?.settings.winter ?? {};
const lightsShown = (env: SettingsEnv) => seasonsShown(env) && winterPart(env).roof_lights !== false;

function winterSwitch(key: "roof_lights" | "roof_outline" | "christmas_snow" | "snow", label: TextKey, hint: TextKey | undefined, def: boolean, keywords: string[], visible: (env: SettingsEnv) => boolean): Setting<boolean> {
  return {
    id: `winter.${key}`,
    section: "fun",
    card: "seasons",
    scope: "house",
    permission: "editor",
    label,
    ...(hint ? { hint } : {}),
    keywords,
    control: { kind: "switch" },
    default: def,
    visible,
    read: (env) => (def ? winterPart(env)[key] !== false : winterPart(env)[key] === true),
    write: (env, v) => withPart(env.building!, "winter", { [key]: v }),
  };
}

const WINTER_SETTINGS: Setting[] = [
  winterSwitch("roof_lights", "winter_roof_lights", "winter_roof_lights_hint", true, ["fairy lights", "christmas lights", "roof", "eaves", "festive", "december"], seasonsShown) as Setting,
  {
    id: "winter.roof_color",
    section: "fun",
    card: "seasons",
    scope: "house",
    permission: "editor",
    label: "winter_roof_color",
    keywords: ["fairy lights", "colour", "color", "warm white", "multicolour"],
    control: {
      kind: "segment",
      options: [
        { value: "warm", label: "winter_color_warm" },
        { value: "multi", label: "winter_color_multi" },
      ],
    },
    default: "warm",
    visible: lightsShown,
    read: (env) => (winterPart(env).roof_color ? "multi" : "warm"),
    write: (env, v) => withPart(env.building!, "winter", { roof_color: v === "multi" }),
  } as Setting<string>,
  {
    id: "winter.roof_entity",
    section: "fun",
    card: "seasons",
    scope: "house",
    permission: "editor",
    label: "winter_roof_entity",
    hint: "winter_roof_entity_hint",
    keywords: ["fairy lights", "christmas lights", "light", "switch", "plug", "follow"],
    control: { kind: "entity", filter: (id) => id.startsWith("light.") || id.startsWith("switch.") },
    default: null,
    visible: lightsShown,
    read: (env) => winterPart(env).roof_entity ?? null,
    write: (env, v) => withPart(env.building!, "winter", { roof_entity: v }),
  } as Setting<string | null>,
  winterSwitch("roof_outline", "winter_roof_outline", undefined, false, ["fairy lights", "gable", "ridge", "outline", "whole roof"], lightsShown) as Setting,
  winterSwitch("christmas_snow", "winter_christmas_snow", "winter_christmas_snow_hint", true, ["snow", "white christmas", "roof", "christmas", "festive"], seasonsShown) as Setting,
  winterSwitch("snow", "winter_snow", "winter_snow_hint", true, ["snow", "roof", "lawn", "weather", "winter"], seasonsShown) as Setting,
];

const FUN: Setting[] = [
  houseSwitch("easter_eggs", "fun", "eggs", "easter_eggs", true, "st_easter_eggs", "st_easter_eggs_hint", ["surprise", "halloween", "ghost", "fun", "egg"]),
  {
    id: "halloween.ghost",
    section: "fun",
    card: "seasons",
    scope: "house",
    permission: "editor",
    label: "halloween_ghost",
    hint: "st_ghost_hint",
    keywords: ["halloween", "ghost", "spooky"],
    control: { kind: "switch" },
    default: true,
    visible: (env) => released("fun_halloween") && easterEggsOn(env.building?.settings),
    read: (env) => env.building?.settings.halloween?.ghost !== false,
    write: (env, v) => withPart(env.building!, "halloween", { ghost: v }),
  } as Setting<boolean>,
  {
    id: "season_effect",
    section: "fun",
    card: "seasons",
    scope: "house",
    permission: "editor",
    label: "st_season_effect",
    hint: "st_season_effect_hint",
    keywords: ["holiday", "season", "snow", "effect", "glow", "animation", "calm"],
    control: { kind: "select", options: () => SEASON_EFFECT_MODES.map((m) => ({ value: m, label: `season_fx_${m}` as TextKey })) },
    default: "brief",
    visible: (env) => released("fun_seasons") && easterEggsOn(env.building?.settings),
    read: (env) => env.building?.settings.season_effect ?? "brief",
    write: (env, v) => withSettings(env.building!, { season_effect: v === "brief" ? null : (v as SeasonEffectMode) }),
  } as Setting<string>,
  ...(SEASON_SETTINGS as Setting[]),
  ...(WINTER_SETTINGS as Setting[]),
  {
    id: "pets.on",
    section: "fun",
    card: "pets",
    scope: "house",
    permission: "editor",
    label: "pets_show",
    keywords: ["cat", "dog", "rabbit", "animals"],
    control: { kind: "switch" },
    default: true,
    visible: () => released("fun_pets"),
    read: (env) => env.building?.settings.pets?.on !== false,
    write: (env, v) => {
      const next = structuredClone(env.building!);
      next.settings.pets = { on: v, list: [...(next.settings.pets?.list ?? [])] };
      return next;
    },
  } as Setting<boolean>,
  {
    id: "pets.list",
    section: "fun",
    card: "pets",
    scope: "house",
    permission: "editor",
    label: "fun_name_pets",
    hint: "st_pets_edit_hint",
    keywords: ["cat", "dog", "rabbit", "fur", "name"],
    control: { kind: "action", button: "st_pets_edit", action: "extensions" },
    default: [],
    visible: () => released("fun_pets"),
    read: (env) => env.building?.settings.pets?.list ?? [],
  },
];

type Backdrop = NonNullable<BuildingSettings["backdrop"]>;
const backdropOf = (env: SettingsEnv): Backdrop => env.building?.settings.backdrop ?? {};
const backdropColour = (id: string, key: "color" | "color2", label: TextKey, fallback: string, kinds: string[]): Setting<string | null> => ({
  id,
  section: "scene",
  card: "backdrop",
  scope: "house",
  permission: "editor",
  label,
  keywords: ["background", "colour", "color", "sky"],
  control: { kind: "colour", fallback },
  default: null,
  visible: (env) => kinds.includes(backdropOf(env).kind ?? ""),
  read: (env) => backdropOf(env)[key] ?? null,
  write: (env, v) => withPart(env.building!, "backdrop", { [key]: v }),
});

/** The styles of the house's plan (#440) by group; evening and night may repeat the one before. */
const planStyleOptions = (same: boolean, used: string | null | undefined, hass: SettingsEnv["hass"]): Option[] => [
  ...(same ? [{ value: "", label: "st_style_same" }] : []),
  ...styleOptions(styleChoices({ used }), hass),
];

type PlanStyleKey = "style_day" | "style_evening" | "style_night";
const planStyle = (key: PlanStyleKey, label: TextKey, same: boolean, keywords: string[]): Setting<string> => ({
  id: key,
  section: "scene",
  card: "style_plan",
  scope: "house",
  permission: "editor",
  label,
  hint: key === "style_day" ? "st_style_plan_hint" : undefined,
  keywords: ["style", "house", "plan", "look", ...keywords],
  control: { kind: "select", options: (env) => planStyleOptions(same, settingsOf(env)[key], env.hass), more: "style" },
  default: same ? "" : "neon",
  read: (env) => menuStyleId(settingsOf(env)[key] || (same ? "" : "neon")),
  write: (env, v) => withSettings(env.building!, { [key]: v || null }),
});

type PlanTimeKey = "style_morning_at" | "style_evening_at" | "style_night_at";
const planTime = (key: PlanTimeKey, label: TextKey, def: string, visible: (env: SettingsEnv) => boolean): Setting<string | null> => ({
  id: key,
  section: "scene",
  card: "style_plan",
  scope: "house",
  permission: "editor",
  label,
  keywords: ["style", "house", "plan", "time", "clock", "morning", "evening", "night"],
  control: { kind: "time" },
  default: def,
  visible,
  read: (env) => settingsOf(env)[key] || def,
  write: (env, v) => withSettings(env.building!, { [key]: v && v !== def ? v : null }),
});

const planByClock = (env: SettingsEnv): boolean => settingsOf(env).style_switch === "time";

/** The floor of the flat (0 = the ground floor) and how many floors the building has (public #7). */
function flatNumber(key: "floor" | "floors", label: TextKey, hint: TextKey, keywords: string[]): Setting<number> {
  const read = (env: SettingsEnv) => flatOf(env.building)?.[key] ?? 0;
  return {
    id: `flat.${key}`,
    section: "scene",
    card: "flat",
    scope: "house",
    permission: "editor",
    label,
    hint,
    keywords,
    control: { kind: "number", step: 1, min: key === "floor" ? 0 : 1, max: FLAT_FLOORS_MAX },
    default: key === "floor" ? 1 : 3,
    visible: (env) => !!flatOf(env.building),
    read,
    write: (env, v) => {
      const next = { ...flatOf(env.building)!, [key]: Math.round(v) };
      // the building always reaches up to the flat
      if (key === "floors") next.floor = Math.max(0, Math.min(next.floor, next.floors - ownFloors(env.building!)));
      return withSettings(env.building!, { home_flat: { floor: next.floor, floors: Math.max(next.floors, next.floor + ownFloors(env.building!)) } });
    },
  };
}

const SCENE: Setting[] = [
  /* a flat (public #7): the other floors of the building as plain blocks */
  {
    id: "flat",
    section: "scene",
    card: "flat",
    scope: "house",
    permission: "editor",
    label: "st_flat",
    hint: "st_flat_hint",
    keywords: ["apartment", "condo", "building", "block of flats", "floors", "storeys", "neighbours"],
    control: { kind: "switch" },
    default: false,
    read: (env) => !!flatOf(env.building),
    write: (env, v) => withSettings(env.building!, { home_flat: v ? { floor: 1, floors: 2 + ownFloors(env.building!) } : null }),
  } as Setting<boolean>,
  flatNumber("floor", "st_flat_floor", "st_flat_floor_hint", ["storey", "level"]),
  flatNumber("floors", "st_flat_floors", "st_flat_floors_hint", ["storeys", "levels", "tall"]),
  /* the neighbourhood from OpenStreetMap (#464): the map is fetched from public servers, so only Home Assistant admins load it */
  {
    id: "surroundings",
    section: "scene",
    card: "surroundings",
    scope: "house",
    permission: "ha_admin",
    label: "st_surround",
    hint: "surround_hint",
    keywords: ["map", "neighbours", "neighbourhood", "streets", "osm", "openstreetmap", "houses", "trees", "outlines", "align", "north"],
    control: { kind: "surroundings" },
    default: null,
    read: (env) => env.building?.settings.surroundings ?? null,
  },
  planStyle("style_day", "st_style_day", false, ["day", "sun"]),
  planStyle("style_evening", "st_style_evening", true, ["evening", "sunset"]),
  planStyle("style_night", "st_style_night", true, ["night", "dark"]),
  {
    id: "style_switch",
    section: "scene",
    card: "style_plan",
    scope: "house",
    permission: "editor",
    label: "st_style_switch",
    hint: "st_style_switch_hint",
    keywords: ["style", "house", "plan", "sun", "clock", "time", "switch"],
    control: {
      kind: "segment",
      options: [
        { value: "sun", label: "st_style_switch_sun" },
        { value: "time", label: "st_style_switch_time" },
      ],
    },
    default: "sun",
    read: (env) => settingsOf(env).style_switch ?? "sun",
    write: (env, v) => withSettings(env.building!, { style_switch: v === "time" ? "time" : null }),
  } as Setting<string>,
  planTime("style_morning_at", "st_style_morning_at", "07:00", () => true),
  planTime("style_evening_at", "st_style_evening_at", "18:00", planByClock),
  planTime("style_night_at", "st_style_night_at", "23:00", () => true),
  houseEntity("style_entity", "scene", "style_plan", "style_entity", "st_style_entity", "st_style_entity_hint", (id) => id.startsWith("input_select.") || id.startsWith("input_text."), undefined, ["style", "helper", "input_select", "input_text", "scene", "mode"]),
  {
    id: "facade_color",
    section: "scene",
    card: "facade",
    scope: "house",
    permission: "editor",
    label: "st_facade_color",
    hint: "st_facade_color_hint",
    keywords: ["facade", "outside", "walls", "colour", "color", "paint"],
    control: { kind: "colour", fallback: "#d9d3c9" },
    default: null,
    read: (env) => settingsOf(env).facade_color ?? null,
    write: (env, v) => withSettings(env.building!, { facade_color: v || null }),
  } as Setting<string | null>,
  {
    id: "frame_color",
    section: "scene",
    card: "facade",
    scope: "house",
    permission: "editor",
    label: "st_frame_color",
    hint: "st_frame_color_hint",
    keywords: ["window", "door", "frame", "paint"],
    control: { kind: "colour", fallback: (env) => houseInLook("frame", drawnStyle(env.hass, env.building)) },
    default: null,
    read: (env) => settingsOf(env).frame_color ?? null,
    write: (env, v) => withSettings(env.building!, { frame_color: v || null }),
  } as Setting<string | null>,
  {
    id: "door_color",
    section: "scene",
    card: "facade",
    scope: "house",
    permission: "editor",
    label: "st_door_color",
    hint: "st_door_color_hint",
    keywords: ["door", "inside", "leaf", "paint"],
    control: { kind: "colour", fallback: (env) => houseInLook("leaf", drawnStyle(env.hass, env.building)) },
    default: null,
    read: (env) => settingsOf(env).door_color ?? null,
    write: (env, v) => withSettings(env.building!, { door_color: v || null }),
  } as Setting<string | null>,
  houseSwitch("sun_shadow", "scene", "sun", "sun_shadow", true, "sun_shadow", "st_sun_shadow_hint", ["sun", "arc", "shadow"]),
  houseSwitch("sun_patches", "scene", "sun", "sun_patches", true, "sun_patches", "st_sun_patches_hint", ["sun", "floor", "light"]),
  houseSwitch("sky", "scene", "sun", "sky", true, "real_sky", "st_real_sky_hint", ["sky", "stars", "moon", "clouds"]),
  houseSwitch("flyin", "scene", "sun", "flyin", false, "st_flyin", "st_flyin_hint", ["fly", "space", "globe", "intro", "opening", "animation"]),
  houseEntity("weather_entity", "scene", "weather", "weather_entity", "weather_entity", "weather_entity_hint", (id) => id.startsWith("weather."), (env) => (env.hass ? weatherEntity(env.hass, null) : undefined), ["forecast", "rain", "snow"]),
  {
    id: "weather_effects",
    section: "scene",
    card: "weather",
    scope: "house",
    permission: "editor",
    label: "weather_effects",
    hint: "st_weather_effects_hint",
    keywords: ["rain", "snow", "fog", "clouds", "lightning", "moon"],
    control: { kind: "checks", options: WEATHER_EFFECTS.map((e) => ({ value: e, label: `weather_effect_${e}` })) },
    default: [...DEFAULT_WEATHER_EFFECTS],
    read: (env) => [...(settingsOf(env).weather_effects ?? DEFAULT_WEATHER_EFFECTS)],
    write: (env, v) => withSettings(env.building!, { weather_effects: WEATHER_EFFECTS.filter((e) => v.includes(e)) }),
  } as Setting<string[]>,
  {
    id: "backdrop.kind",
    section: "scene",
    card: "backdrop",
    scope: "house",
    permission: "editor",
    label: "backdrop_kind",
    hint: "backdrop_hint",
    keywords: ["background", "sky", "picture", "gradient", "wallpaper"],
    control: {
      kind: "segment",
      options: [
        { value: "", label: "backdrop_look" },
        { value: "color", label: "backdrop_color" },
        { value: "gradient", label: "backdrop_gradient" },
        { value: "image", label: "backdrop_image" },
      ],
    },
    default: "",
    read: (env) => backdropOf(env).kind ?? "",
    write: (env, v) => withPart(env.building!, "backdrop", { kind: (v || null) as Backdrop["kind"] }),
  } as Setting<string>,
  backdropColour("backdrop.color", "color", "backdrop_color", "#0b1426", ["color"]),
  backdropColour("backdrop.top", "color", "backdrop_top", "#0b1426", ["gradient"]),
  backdropColour("backdrop.bottom", "color2", "backdrop_bottom", "#03060c", ["gradient"]),
  {
    id: "backdrop.image",
    section: "scene",
    card: "backdrop",
    scope: "house",
    permission: "editor",
    label: "backdrop_image_url",
    keywords: ["background", "picture", "photo", "local"],
    control: { kind: "text", placeholder: "st_backdrop_placeholder", maxLength: 500 },
    default: "",
    visible: (env) => backdropOf(env).kind === "image",
    read: (env) => backdropOf(env).image ?? "",
    write: (env, v) => withPart(env.building!, "backdrop", { image: v.trim() ? (backdropImage(v) ?? v.trim()) : null }),
  } as Setting<string>,
  {
    id: "backdrop.dim",
    section: "scene",
    card: "backdrop",
    scope: "house",
    permission: "editor",
    label: "backdrop_dim",
    keywords: ["background", "darken", "picture"],
    control: { kind: "range", min: 0, max: 90, step: 5 },
    default: 45,
    visible: (env) => backdropOf(env).kind === "image",
    read: (env) => Math.round((backdropOf(env).dim ?? 0.45) * 100),
    write: (env, v) => withPart(env.building!, "backdrop", { dim: clamp(v, 0, 90) / 100 }),
  } as Setting<number>,
  {
    id: "terrain.earth",
    section: "scene",
    card: "backdrop",
    scope: "house",
    permission: "editor",
    label: "terrain_earth",
    hint: "terrain_earth_hint",
    keywords: ["ground", "cellar", "basement", "earth"],
    control: { kind: "switch" },
    default: true,
    read: (env) => env.building?.settings.terrain?.earth !== false,
    write: (env, v) => withPart(env.building!, "terrain", { earth: v }),
  } as Setting<boolean>,
];

const householdOf = (env: SettingsEnv) => env.building?.settings.household ?? {};
/** The calendars to choose from for "Today in the household" (#457): all `calendar.*` entities, plus any chosen one that is gone. */
function householdCalendarOptions(env: SettingsEnv): Option[] {
  const ids = new Set([...Object.keys(env.hass?.states ?? {}).filter((id) => id.startsWith("calendar.")), ...householdCalendars(householdOf(env).calendars)]);
  return [...ids].sort().map((id) => ({ value: id, label: env.hass ? entityName(env.hass, id) : id, raw: true }));
}
/** A time of day of the bins' glow (Household), stored as hours (14.5 = 14:30), for every bin. */
const binHour = (id: "bin_from" | "bin_until", label: TextKey, def: number, hint?: TextKey): Setting<number> => ({
  id: `household.${id}`,
  section: "household",
  card: "bins",
  scope: "house",
  permission: "editor",
  label,
  hint,
  keywords: ["bin", "waste", "rubbish", "glow", "pickup"],
  control: { kind: "hour" },
  default: def,
  read: (env) => householdOf(env)[id] ?? def,
  write: (env, v) => withPart(env.building!, "household", { [id]: clamp(v, 0, 24) }),
});

const HOUSEHOLD: Setting[] = [
  binHour("bin_from", "st_bin_from", 14, "bin_hint"),
  binHour("bin_until", "st_bin_until", 12),
  {
    id: "household.bin_next_only",
    section: "household",
    card: "bins",
    scope: "house",
    permission: "editor",
    label: "bin_next_only",
    keywords: ["bin", "tag", "label", "pickup"],
    control: { kind: "switch" },
    default: false,
    read: (env) => !!householdOf(env).bin_next_only,
    write: (env, v) => withPart(env.building!, "household", { bin_next_only: v || null }),
  } as Setting<boolean>,
  {
    id: "household.bin_days",
    section: "household",
    card: "bins",
    scope: "house",
    permission: "editor",
    label: "st_bin_days",
    hint: "bin_tags_hint",
    keywords: ["bin", "tag", "days", "before"],
    control: { kind: "number", step: 1, min: 0, max: 60, clearable: true, unit: "st_days", empty: "bin_days_always" },
    default: null,
    read: (env) => householdOf(env).bin_days ?? null,
    write: (env, v) => withPart(env.building!, "household", { bin_days: v === null ? null : clamp(Math.round(v), 0, 60) }),
  } as Setting<number | null>,
  {
    id: "household.kerb",
    section: "household",
    card: "bins",
    scope: "house",
    permission: "editor",
    label: "bin_kerb",
    hint: "st_kerb_note",
    keywords: ["bin", "kerb", "street", "calendar"],
    control: { kind: "action", button: "st_kerb_go", action: "kerb" },
    default: null,
    read: () => null,
  },
  {
    id: "household.notes",
    section: "household",
    card: "pinboard",
    scope: "house",
    permission: "editor",
    label: "hh_notes",
    hint: "hh_notes_hint",
    keywords: ["pinboard", "notes", "text", "household"],
    control: { kind: "entity", filter: (id) => /^(input_text|text|sensor)\./.test(id) },
    default: null,
    read: (env) => env.building?.settings.household?.notes ?? null,
    write: (env, v) => withPart(env.building!, "household", { notes: v }),
  } as Setting<string | null>,
  {
    id: "household.calendars",
    section: "household",
    card: "pinboard",
    scope: "house",
    permission: "editor",
    label: "hh_calendars",
    hint: "hh_calendars_hint",
    keywords: ["calendar", "appointment", "today", "household", "agenda"],
    // every calendar of Home Assistant, by its name; a calendar chosen earlier that is gone stays listed by its id
    control: { kind: "checks", options: householdCalendarOptions },
    default: [],
    read: (env) => householdCalendars(householdOf(env).calendars),
    write: (env, v) => withPart(env.building!, "household", { calendars: householdCalendars(v).length ? householdCalendars(v) : null }),
  } as Setting<string[]>,
];

/** A list the editor draws (its own logic), shown as one row. */
const embedded = (id: string, section: SectionId, card: string, topic: EmbedTopic, label: TextKey, hint: TextKey | undefined, keywords: string[], permission: Permission = "editor", read: (env: SettingsEnv) => unknown = () => null): Setting => ({
  id,
  section,
  card,
  scope: "house",
  permission,
  label,
  hint,
  keywords,
  control: { kind: "embed", topic },
  default: null,
  read,
});

// when "Today in the household" shows (#537): its card rule, drawn by the editor's rule chunk
const HOUSEHOLD_RULE: Setting[] = [
  embedded("household.card_rule", "household", "pinboard", "household_card", "hh_card_rule", "hh_card_rule_hint", ["rule", "hide", "show", "when", "time", "today"], "editor", (env) => householdOf(env).card_rule ?? null),
  // irrigation zones on the lawn and beds (#636): set up by a Home Assistant admin
  embedded("irrigation", "household", "garden", "irrigation", "irr_form_title", "irr_form_title_hint", ["irrigation", "sprinkler", "valve", "lawn", "bed", "watering", "moisture", "rachio", "hydrawise", "opensprinkler"], "ha_admin", (env) => env.building?.settings.irrigation ?? null),
];

// what is wrong in the plan, each with its repair (#817), drawn by the editor
const PLAN_CHECK: Setting[] = [
  embedded("plan_faults", "general", "check", "plan_faults", "faults_title", "faults_hint", ["check", "repair", "missing", "dead", "link", "entity", "renamed", "letters", "unknown"], "editor", (env) => env.building?.opening_links_new ?? null),
];

// smoke, CO, gas and leak sensors Home Assistant gives no device class (#817)
const HAND_SENSORS: Setting[] = [
  embedded("alert_sensors", "warnings", "warnings", "alert_sensors", "alert_hand", "alert_hand_hint", ["smoke", "carbon monoxide", "co", "gas", "leak", "water", "device class", "sensor"], "editor", (env) => env.building?.settings.alert_sensors ?? []),
];

const FAVOURITES: Setting[] = [
  // a long press on a tile and the menu lead to the same page; here so that Settings and its search find it (#859)
  { id: "home_tiles", section: "favourites", card: "favourites", scope: "house", permission: "editor", label: "home_first_screen", keywords: ["tile", "phone", "first screen", "good night", "lights", "door"], control: { kind: "action", button: "st_open", action: "sheet:tile" }, default: null, read: () => null },
  embedded("favorites", "favourites", "favourites", "favorites", "favorites", undefined, ["star", "scene", "script", "central menu"], "editor", (env) => env.building?.settings.favorites ?? []),
  embedded("buttons", "favourites", "buttons", "own_buttons", "own_buttons", "own_buttons_hint", ["button", "navigate", "dashboard", "popup", "browser_mod"], "editor", (env) => env.building?.settings.buttons ?? []),
  embedded("media_presets", "favourites", "presets", "media_presets", "presets", "presets_hint", ["radio", "spotify", "playlist", "speaker", "station"], "editor", (env) => env.building?.settings.media_presets ?? []),
];

/** Assist's pipelines, for this device's choice (loaded when the Voice section opens). */
interface Pipelines {
  pipelines?: { id: string; name: string; stt_engine: string | null }[];
}

const VOICE: Setting[] = [
  deviceSwitch("voice_here", "voice", "voice", "voice", false, "st_voice_here", "voice_hint", ["microphone", "speak", "assist"]),
  {
    id: "screen_name",
    section: "voice",
    card: "voice",
    scope: "device",
    permission: "everyone",
    label: "screen_name",
    hint: "screen_name_hint",
    keywords: ["assist", "screen", "name", "home_3d.ask"],
    control: { kind: "text", placeholder: "screen_name_placeholder", maxLength: 60 },
    default: "",
    prefKeys: ["screen"],
    read: (env) => env.prefs.get("screen") ?? "",
    write: (env, v) => env.prefs.set("screen", v.trim() || null),
  } as Setting<string>,
  {
    id: "voice_pipeline",
    section: "voice",
    card: "voice",
    scope: "device",
    permission: "everyone",
    label: "voice_pipeline",
    keywords: ["assist", "pipeline", "speech to text"],
    loader: "voice_pipelines",
    control: {
      kind: "select",
      options: (env) => [
        { value: "", label: "voice_pipeline_preferred" },
        ...((env.remote?.voice_pipelines as Pipelines | undefined)?.pipelines ?? []).map((p) => ({ value: p.id, label: p.name, raw: true })),
        // a choice whose pipeline is gone still shows, so the select doesn't jump
        ...(env.prefs.get("voicePipeline") && !((env.remote?.voice_pipelines as Pipelines | undefined)?.pipelines ?? []).some((p) => p.id === env.prefs.get("voicePipeline"))
          ? [{ value: env.prefs.get("voicePipeline")!, label: env.prefs.get("voicePipeline")!, raw: true }]
          : []),
      ],
    },
    default: "",
    prefKeys: ["voicePipeline"],
    read: (env) => env.prefs.get("voicePipeline") ?? "",
    write: (env, v) => env.prefs.set("voicePipeline", v || null),
  } as Setting<string>,
  {
    id: "voice_sentences",
    section: "voice",
    card: "voice",
    scope: "install",
    permission: "ha_admin",
    label: "voice_sentences",
    hint: "voice_sentences_hint",
    keywords: ["assist", "sentences", "custom_sentences"],
    loader: "voice_sentences",
    control: {
      kind: "select",
      options: () => (["off", "distinct", "all"] as const).map((m) => ({ value: m, label: `voice_sentences_${m}` })),
    },
    default: "off",
    read: (env) => (env.remote?.voice_sentences as { sentences?: SentenceMode } | undefined)?.sentences ?? "off",
    // kept by Home Assistant (a sentence file), not in the plan
    write: (env, v) => (env.hass ? setVoiceSentences(env.hass, v as SentenceMode) : undefined),
  } as Setting<string>,
  {
    id: "mic_test",
    section: "voice",
    card: "voice",
    scope: "device",
    permission: "everyone",
    label: "st_mic_test",
    hint: "director_mic_hint",
    keywords: ["microphone", "test", "https"],
    control: { kind: "action", button: "director_mic_test", action: "mic_probe" },
    default: null,
    read: () => null,
  },
];

/** What the page loads for the settings kept outside the plan (by a setting's `loader`). */
export const LOADERS: Record<string, (hass: HomeAssistant) => Promise<unknown>> = {
  voice_sentences: (hass) => getVoiceSettings(hass),
  voice_pipelines: (hass) => hass.callWS<Pipelines>({ type: "assist_pipeline/pipeline/list" }),
  pack_updates: (hass) => fetchPackUpdates(hass),
  point_limits: (hass) => getPointLimits(hass),
  home_switcher: listHomes,
};

/** The pack update schedule (#26) as the backend last sent it (its defaults until then). */
const UPDATE_DEFAULTS: PackUpdateSettings = { auto_update: false, frequency: "daily", time: "04:00", weekday: 0 };
const updatesOf = (env: SettingsEnv): PackUpdateSettings => ({ ...UPDATE_DEFAULTS, ...((env.remote?.pack_updates as PackUpdateStatus | undefined)?.settings ?? {}) });
/** One value of the schedule; kept by Home Assistant (.storage), not in the plan. */
const updateSetting = <K extends keyof PackUpdateSettings>(key: K, extra: Omit<Setting<PackUpdateSettings[K]>, "id" | "section" | "card" | "scope" | "permission" | "default" | "read" | "write" | "loader">): Setting<PackUpdateSettings[K]> => ({
  id: `pack_updates.${key}`,
  section: "packs",
  card: "updates",
  scope: "install",
  permission: "editor",
  default: UPDATE_DEFAULTS[key],
  loader: "pack_updates",
  read: (env) => updatesOf(env)[key],
  write: (env, v) => (env.hass ? setPackUpdateSettings(env.hass, { [key]: v }) : undefined),
  ...extra,
});

const PACKS: Setting[] = [
  updateSetting("frequency", {
    label: "upd_frequency",
    keywords: ["packs", "updates", "github", "release", "schedule"],
    control: { kind: "select", options: () => (["off", "daily", "weekly", "monthly"] as const).map((f) => ({ value: f, label: `upd_freq_${f}` })) },
  }) as Setting,
  {
    id: "pack_updates.weekday",
    section: "packs",
    card: "updates",
    scope: "install",
    permission: "editor",
    label: "upd_weekday",
    hint: "st_upd_weekday_hint",
    keywords: ["packs", "updates", "day"],
    loader: "pack_updates",
    control: { kind: "select", options: () => [0, 1, 2, 3, 4, 5, 6].map((d) => ({ value: String(d), label: `upd_day_${d}` })) },
    default: "0",
    visible: (env) => updatesOf(env).frequency === "weekly",
    read: (env) => String(updatesOf(env).weekday),
    write: (env, v) => (env.hass ? setPackUpdateSettings(env.hass, { weekday: Number(v) }) : undefined),
  } as Setting<string>,
  updateSetting("time", {
    label: "upd_time",
    keywords: ["packs", "updates", "time", "night"],
    control: { kind: "time" },
    visible: (env) => updatesOf(env).frequency !== "off",
  }) as Setting,
  updateSetting("auto_update", { label: "upd_auto", keywords: ["packs", "updates", "automatic", "placed items"], control: { kind: "switch" } }) as Setting,
  {
    id: "pack_updates.open",
    section: "packs",
    card: "updates",
    scope: "install",
    permission: "editor",
    label: "upd_title",
    hint: "st_upd_open",
    keywords: ["packs", "install", "github", "pin", "roll back"],
    control: { kind: "action", button: "st_upd_open_btn", action: "extensions" },
    default: null,
    read: () => null,
  },
];

const ACCESS: Setting[] = [
  embedded("editors", "access", "editors", "editors", "editors_title", undefined, ["edit", "permission", "users", "admin"], "ha_admin"),
  embedded("tablet_users", "tablets", "tablets", "tablet_users", "tablet_users", "st_tablet_users_hint", ["kiosk", "wall", "locked", "tablet"], "ha_admin", (env) => env.building?.settings.tablet_users ?? []),
  {
    id: "tablet_idle",
    section: "tablets",
    card: "tablets",
    scope: "house",
    permission: "editor",
    label: "tablet_idle",
    keywords: ["kiosk", "idle", "return", "whole house"],
    control: { kind: "number", step: 10, min: 0, max: 86400, unit: "st_seconds", clearable: true },
    default: TABLET_IDLE_DEFAULT,
    read: (env) => settingsOf(env).tablet_idle ?? null,
    write: (env, v) => withSettings(env.building!, { tablet_idle: v === null ? null : clamp(Math.round(v), 0, 86400) }),
  } as Setting<number | null>,
];

const ENERGY: Setting[] = [
  embedded("energy.balance", "energy", "meters", "energy_balance", "energy_balance", "energy_balance_hint", ["grid", "solar", "battery", "tariff", "cheap rate", "off-peak", "gas", "water", "meter", "sensor", "import"], "editor", (env) => env.building?.energy ?? null),
  {
    ...embedded("hologram", "energy", "hologram", "hologram", "holo_settings", "holo_settings_hint", ["hologram", "solar", "cards", "energy pro"], "editor", (env) => env.building?.settings.roof.hologram ?? null),
  },
];

/** The home switcher in the bar: false until Home Assistant answered, undefined from one that has none. */
const homesOf = (env: SettingsEnv) => (env.remote?.home_switcher ?? { switcher: false }) as HomesList;

/** The homes (#296): kept by Home Assistant for every home, editors only (the backend checks again). */
const HOMES: Setting[] = [
  {
    id: "homes",
    section: "homes",
    card: "homes",
    scope: "install",
    permission: "editor",
    label: "st_homes_list",
    hint: "st_homes_hint",
    keywords: ["home", "homes", "switch", "change", "new", "sample", "rename", "duplicate", "copy", "delete", "displays", "active", "tablet"],
    control: { kind: "homes" },
    default: null,
    read: () => null,
  },
  {
    id: "home_switcher",
    section: "homes",
    card: "homes",
    scope: "install",
    permission: "editor",
    label: "home_switch",
    hint: "home_switch_hint",
    loader: "home_switcher",
    control: { kind: "switch" },
    default: false,
    // a server from before it has no such row
    visible: (env) => homesOf(env).switcher !== undefined,
    read: (env) => !!homesOf(env).switcher,
    write: (env, v) => (env.hass ? setHomeSwitcher(env.hass, { on: v }) : undefined),
  } as Setting<boolean>,
  {
    id: "home_switcher_text",
    section: "homes",
    card: "homes",
    scope: "install",
    permission: "editor",
    label: "home_switch_shows",
    loader: "home_switcher",
    control: { kind: "segment", options: ["name", "homes"].map((value) => ({ value, label: `home_switch_${value}` })) },
    default: "name",
    visible: (env) => !!homesOf(env).switcher,
    read: (env) => homesOf(env).switcher_text ?? "name",
    write: (env, text) => (env.hass ? setHomeSwitcher(env.hass, { text }) : undefined),
  } as Setting<string>,
];

/** How many restore points are kept and how long (#845): options of the integration. A server from before them has neither row. */
const POINTS = [5, 10, 20, 50, 100];
const AGES = [0, 7, 30, 90, 365];
const limitsOf = (env: SettingsEnv): PointLimits => ({ points: 20, days: 0, ...(env.remote?.point_limits as Partial<PointLimits> | undefined) });
const pointSetting = (key: keyof PointLimits, choices: number[], name: (n: number, env: SettingsEnv) => Option, extra: Pick<Setting<string>, "label" | "hint" | "keywords" | "default">): Setting<string> => ({
  id: `restore_points.${key}`,
  section: "backup",
  card: "points",
  scope: "install",
  permission: "ha_admin",
  loader: "point_limits",
  // another number set under Configure is in the list too
  control: { kind: "select", options: (env) => [...new Set([...choices, limitsOf(env)[key]])].sort((a, b) => a - b).map((n) => name(n, env)) },
  visible: (env) => !(env.remote?.point_limits as { error?: string } | undefined)?.error,
  read: (env) => String(limitsOf(env)[key]),
  // it asks first when restore points would go
  write: (env, v) => (env.hass && env.t ? import("./restore-points.ts").then((m) => m.changeLimits(env.hass!, { [key]: Number(v) }, env.t!)) : undefined),
  ...extra,
});

const BACKUP: Setting[] = [
  // each change of a setting can be taken back (#835); the page is with the 3D view (#862)
  { id: "recent_changes", section: "backup", card: "points", scope: "device", permission: "everyone", label: "chg_title", keywords: ["undo", "history", "back", "changed"], control: { kind: "action", button: "st_open", action: "sheet:recent" }, default: null, read: () => null },
  pointSetting("points", POINTS, (n) => ({ value: String(n), label: String(n), raw: true }), { label: "points_max", hint: "points_max_hint", keywords: ["restore point", "history", "number", "limit"], default: "20" }) as Setting,
  pointSetting("days", AGES, (n, env) => (n === 0 ? { value: "0", label: "points_age_never" } : n === 365 ? { value: "365", label: "points_age_year" } : { value: String(n), label: env.t?.("points_age_days", { n }) ?? String(n), raw: true }), { label: "points_age", keywords: ["restore point", "history", "age", "days", "purge", "clean up"], default: "0" }) as Setting,
  {
    id: "restore_points",
    section: "backup",
    card: "points",
    scope: "house",
    permission: "editor",
    label: "backup_history",
    keywords: ["restore", "history", "earlier", "undo", "keep", "delete"],
    control: { kind: "restore_points" },
    default: null,
    read: () => null,
  },
  embedded("backup", "backup", "backup", "backup", "backup", undefined, ["restore", "export", "import", "file"]),
];

const ADVANCED: Setting[] = [
  linkRow("reset_device_link", "advanced", "advanced", "screen:reset_device", "st_reset_device_moved", "st_go_screen", ["reset", "defaults", "preferences", "browser", "this device"]),
  {
    id: "reset_device",
    section: "screen",
    card: "device_reset",
    scope: "device",
    permission: "everyone",
    label: "st_reset_device",
    hint: "st_reset_device_hint",
    keywords: ["reset", "defaults", "preferences", "browser"],
    control: { kind: "action", button: "st_reset", action: "reset_device" },
    default: null,
    read: () => null,
  },
  houseSwitch("demo", "advanced", "advanced", "demo", false, "demo_states", "st_demo_hint", ["sample", "example", "fake"]),
  {
    id: "modules",
    section: "advanced",
    card: "advanced",
    scope: "house",
    permission: "editor",
    label: "st_modules",
    hint: "st_modules_note",
    keywords: ["module", "pack", "plugin", "sentences", "speakers", "extension"],
    // each extension's own settings are on its card on the Extensions tab (#248)
    control: { kind: "action", button: "st_open_extensions", action: "extensions" },
    default: null,
    read: () => null,
  },
  {
    id: "locate",
    section: "people",
    card: "people",
    scope: "house",
    permission: "ha_admin",
    label: "st_locate",
    hint: "st_locate_hint",
    keywords: ["locating", "people", "presence", "bluetooth", "position"],
    control: { kind: "action", button: "st_open", action: "locate" },
    default: null,
    visible: () => released("locate"),
    read: () => null,
  },
  {
    id: "person_look",
    section: "people",
    card: "people",
    scope: "house",
    permission: "editor",
    label: "st_person_look",
    keywords: ["people", "person", "figure", "pin", "located"],
    control: {
      kind: "segment",
      options: [
        { value: "figure", label: "st_person_figure" },
        { value: "pin", label: "st_person_pin" },
        { value: "off", label: "st_person_off" },
      ],
    },
    default: "figure",
    read: (env) => settingsOf(env).person_look ?? "figure",
    write: (env, v) => withSettings(env.building!, { person_look: v === "pin" || v === "off" ? v : null }),
  } as Setting<string>,
  // people as dots at their real position (#637): per person opt-in (off by default), set up by a Home Assistant admin only
  embedded("person_dots", "people", "people", "person_dots", "dots_title", "dots_hint", ["dot", "position", "trilateration", "bermuda", "mmwave", "tracker", "privacy"], "ha_admin", (env) => env.building?.settings.person_dots ?? null),
  // presence sensors per person: built, not released yet (flags.ts SHOW_PRESENCE)
  { ...embedded("presence", "people", "people", "presence", "presence", "presence_hint", ["presence", "espresense", "bermuda", "room sensor"]), visible: () => SHOW_PRESENCE },
  // the installed version (#248: the header's version moves here in #249)
  {
    id: "about.version",
    section: "advanced",
    card: "about",
    scope: "install",
    permission: "editor",
    label: "st_version",
    keywords: ["about", "version", "release", "update", "build"],
    control: { kind: "info" },
    default: null,
    read: (env) => (env.version ? (env.version.backend && env.version.backend !== env.version.frontend ? `v${env.version.frontend} (Home Assistant: v${env.version.backend})` : `v${env.version.frontend}`) : null),
  },
];

/** Where the dashboard cards' options are (they stay in each card's editor, as decided on #139). */
/** This device's card times (card-times.ts): read by the 3D view and the zoom view each time they are used. */
const CARD_TIMES: Setting[] = [
  // #543: a touched card that its rule would hide stays this long without a touch on it, then follows its rule again
  {
    id: "card_hold",
    section: "view3d",
    card: "show",
    scope: "device",
    permission: "everyone",
    label: "st_card_hold",
    hint: "st_card_hold_hint",
    keywords: ["card", "rule", "touch", "hold", "hide", "tablet", "seconds"],
    control: { kind: "number", step: 5, min: 0, max: CARD_TIME_MAX, unit: "st_seconds", clearable: true },
    default: CARD_HOLD_DEFAULT,
    prefKeys: [CARD_HOLD_KEY],
    read: (env) => {
      const raw = env.prefs.get(CARD_HOLD_KEY);
      const v = Number(raw);
      return raw && Number.isFinite(v) && v >= 0 ? v : CARD_HOLD_DEFAULT;
    },
    write: (env, v) => env.prefs.set(CARD_HOLD_KEY, v === null ? null : String(Math.round(clamp(v, 0, CARD_TIME_MAX)))),
  } as Setting<number | null>,
  // #541: a card opened near full screen closes by itself after this time without a touch (a wall tablet); off by default
  {
    id: "card_zoom_close",
    section: "view3d",
    card: "show",
    scope: "device",
    permission: "everyone",
    label: "st_zoom_close",
    hint: "st_zoom_close_hint",
    keywords: ["zoom", "larger", "full screen", "card", "close", "tablet", "timer"],
    control: { kind: "number", step: 5, min: 0, max: CARD_TIME_MAX, unit: "st_seconds", clearable: true },
    default: null,
    prefKeys: [ZOOM_CLOSE_KEY],
    read: (env) => {
      const v = Number(env.prefs.get(ZOOM_CLOSE_KEY));
      return env.prefs.get(ZOOM_CLOSE_KEY) && Number.isFinite(v) && v > 0 ? v : null;
    },
    write: (env, v) => env.prefs.set(ZOOM_CLOSE_KEY, v === null || v <= 0 ? null : String(Math.round(clamp(v, 1, CARD_TIME_MAX)))),
  } as Setting<number | null>,
];

const CARDS: Setting[] = [
  /* the card templates (#495): saved in the plan, so every card that names one follows it */
  {
    id: "card_templates",
    section: "cards",
    card: "cards",
    scope: "house",
    permission: "editor",
    label: "tpl_title",
    keywords: ["template", "card", "dashboard", "tablet", "phone", "screen"],
    control: { kind: "card_templates" },
    default: null,
    read: () => null,
  },
  {
    id: "dashboard_cards",
    section: "view3d",
    card: "cards",
    scope: "device",
    permission: "everyone",
    label: "st_cards_title",
    hint: "st_cards_note",
    keywords: ["card", "dashboard", "lovelace", "options"],
    control: { kind: "note" },
    default: null,
    read: () => null,
  },
];

/** Every setting, in the order the page shows them. */
/**
 * A SpaceMouse moves the house (#766). The row is there where the browser can read one: Chrome and Edge on a computer,
 * which give WebHID on a secure address only. On another address the row says so.
 */
const SPACEMOUSE: Setting = {
  id: "spacemouse",
  section: "screen",
  card: "controls",
  scope: "device",
  permission: "everyone",
  label: "st_spacemouse",
  hint: "st_spacemouse_hint",
  keywords: ["3dconnexion"],
  control: { kind: "spacemouse" },
  default: null,
  prefKeys: ["spacemouse", "spacemouse_other"],
  read: () => null,
  visible: () => "hid" in navigator || (!isSecureContext && /Chrome(?!.*Mobile)/.test(navigator.userAgent)),
};

export const SETTINGS: Setting[] = [...GENERAL, ...PLAN_CHECK, ...SCENE, ...ENERGY, ...FUN, ...WARNINGS, ...HAND_SENSORS, ...EFFECTS, ...CAMERAS, ...HOUSEHOLD, ...HOUSEHOLD_RULE, ...FAVOURITES, ...LOOK, ...LANGUAGE, ...CARDS, ...SCREEN, ...REST, SPACEMOUSE, ...CARD_TIMES, ...VOICE, ...HOMES, ...ACCESS, ...PACKS, ...BACKUP, ...ADVANCED] as Setting[];

// ---------------------------------------------------------------------------------------------------- lengths

/** The unit the plan's lengths show in: its own setting, else Home Assistant's unit system (#117). */
export function planUnit(env: SettingsEnv): LengthUnit {
  return lengthUnit(env.hass, env.building?.settings.units);
}

/** A stored length (metres) as its field shows it: feet and inches when imperial, else the plain number. */
export function shownLength(env: SettingsEnv, metres: number): string {
  return planUnit(env) === "imperial" ? formatImperial(metres) : String(Math.round(metres * 1000) / 1000);
}

/** What was typed into a length field, in metres (8' 2", 98in, 2.5m …; null: not a length). */
export function typedLength(env: SettingsEnv, text: string): number | null {
  return parseLength(text, planUnit(env));
}

/** A length row's label in the unit shown ("Grid (m)" becomes "Grid (ft)"). */
export function lengthLabel(env: SettingsEnv, label: string): string {
  return unitLabel(label, planUnit(env));
}

// ---------------------------------------------------------------------------------------------------- queries

/**
 * Every preference this device keeps (`home3d.<key>`): the device rows' keys, and the view's own toggles that have no
 * row (the eye's clean view). "Reset this device's preferences" removes them.
 */
export function deviceKeys(): string[] {
  return [...new Set([...SETTINGS.flatMap((s) => s.prefKeys ?? []), "clean", "clean_told"])];
}

export function settingById(id: string): Setting | undefined {
  return SETTINGS.find((s) => s.id === id);
}

/** Whether a setting shows (its own visible-when). */
export function shown(s: Setting, env: SettingsEnv): boolean {
  try {
    return s.visible ? s.visible(env) : true;
  } catch {
    return false;
  }
}

/** The settings of a section, in order. */
export function settingsIn(section: SectionId, env: SettingsEnv): Setting[] {
  return SETTINGS.filter((s) => s.section === section && shown(s, env));
}

/** Sections that have at least one setting shown (a section with none yet, or all hidden, is left out). */
export function liveSections(env: SettingsEnv): Section[] {
  return SECTIONS.filter((sec) => settingsIn(sec.id, env).length > 0);
}

/** Who the viewer is: what they may change. */
export interface Viewer {
  editor: boolean;
  haAdmin: boolean;
}

export function mayChange(s: Pick<Setting, "permission">, who: Viewer): boolean {
  if (s.permission === "everyone") return true;
  if (s.permission === "ha_admin") return who.haAdmin;
  return who.editor;
}

/** Folds case and accents ("Café" finds "cafe"). */
export function fold(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");
}

/**
 * Search over labels, hints, keywords and the section's name, across every section: every word typed must be found
 * somewhere in the setting's texts. `text` turns a text key into its words in the viewer's language. `more` holds the
 * search words of each setting (#286, search-words.ts), which the page loads with its search box.
 */
export function searchSettings(query: string, env: SettingsEnv, text: (key: TextKey) => string, more: Readonly<Record<string, readonly string[]>> = {}): Setting[] {
  const words = fold(query).split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  return SETTINGS.filter((s) => {
    if (!shown(s, env)) return false;
    const sec = sectionOf(s.section);
    const card = sec?.cards.find((c) => c.id === s.card);
    // a typed word must start a word of the name, keywords, section or card; in the hint it must be a whole word, so
    // "clock" finds "clock" rows but not a hint that says "clockwise" (#254)
    const split = (t: string): string[] => fold(t).split(/[^\p{L}\p{N}]+/u).filter(Boolean);
    const names = split([text(s.label), ...(s.keywords ?? []), ...(more[s.id] ?? []), sec ? text(sec.title) : "", card ? text(card.title) : "", s.id].join(" "));
    const hint = new Set(s.hint ? split(text(s.hint)) : []);
    return words.every((w) => names.some((h) => h.startsWith(w)) || hint.has(w));
  });
}

// ---------------------------------------------------------------------------------------------------- deep links

/** "#settings/<section>/<id>" (the page's address part); without a section: the page's start. */
export function settingsHash(section?: string | null, id?: string | null): string {
  return `#settings${section ? `/${section}${id ? `/${encodeURIComponent(id)}` : ""}` : ""}`;
}

/** The section and setting a "#settings/…" address opens (null: not a settings address). */
export function parseSettingsHash(hash: string): { section: SectionId | null; id: string | null } | null {
  const m = /^#settings(?:\/([a-z0-9_]+))?(?:\/([^/?#]+))?\/?$/.exec(hash);
  if (!m) return null;
  const section = m[1] && sectionOf(m[1]) ? (m[1] as SectionId) : null;
  let id = m[2] ? decodeURIComponent(m[2]) : null;
  if (id && !settingById(id)) id = null;
  // a setting's link alone (#settings/x/<id> with an unknown section) still finds its section, and so does an old link
  // to a row that moved (#settings/look/quality, #246)
  return { section: (id ? settingById(id)?.section : null) ?? section, id };
}

// for the page: entity options lists and the weather effects' choices
export const WEATHER_OPTIONS: Option[] = WEATHER_EFFECTS.map((e) => ({ value: e, label: `weather_effect_${e}` }));
export { DEFAULT_WEATHER_EFFECTS, domain };
