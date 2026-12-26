// This device's look and screen rows of the settings list (#139), and the page "What shows" of the menu that has the
// quick ones (#247, #824). The rows are registry.ts's own (SETTINGS takes LOOK and SCREEN from
// here), so that page and the Settings page read and write the very same entries and can never show different
// values. A file of its own so the page's lazy chunk carries these rows without the whole registry. No Lit, no
// texts table: labels are text keys.

import { HEAT_MODES } from "../heat-modes.ts";
import { ACCENT_DEFAULT } from "../colour-reset.ts";
import { shownStyle } from "../ha-theme.ts";
import { menuStyleId, styleChoices, type StyleGroup, type StylePlan } from "../looks.ts";
import { styleName } from "../style-names.ts";
import { lookOf, type Look } from "../themes.ts";
import { ZOOM_LATE_DEFAULT, zoomChoices, zoomLateOf, zoomStyleOk } from "../zoom-pref.ts";
import { DISPLAY_HIDDEN_KEY, hiddenText, OBJECT_TYPES, parseHidden, SHOW_FURNITURE_KEY } from "../display-pref.ts";
import { parsePinZoom, PLAN_PIN_ZOOM_DEFAULT, PLAN_PIN_ZOOM_KEY, PLAN_PIN_ZOOM_MAX } from "../plan-pins.ts";
import { ROOF_OPENS } from "../roof-opens.ts";
import { MESH_KEY } from "../mesh-pref.ts";
import { ALARM_KEY } from "../alarm-pref.ts";
import { HEALTH_BATTERY_DEFAULT, HEALTH_BATTERY_KEY, HEALTH_KEY, HEALTH_MINUTES_DEFAULT, HEALTH_MINUTES_KEY, healthBattery, healthMinutes } from "../health-pref.ts";
import type { Option, SectionId, Setting, SettingsEnv, TextKey } from "./registry.ts";

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** A device switch kept as "home3d.<key>" = "1" / "0". */
export function deviceSwitch(id: string, section: SectionId, card: string, key: string, def: boolean, label: TextKey, hint?: TextKey, keywords?: string[]): Setting<boolean> {
  return {
    id,
    section,
    card,
    scope: "device",
    permission: "everyone",
    label,
    hint,
    keywords,
    control: { kind: "switch" },
    default: def,
    prefKeys: [key],
    read: (env) => {
      const v = env.prefs.get(key);
      return v === null ? def : v === "1";
    },
    write: (env, v) => env.prefs.set(key, v ? "1" : "0"),
  };
}

/** A device choice of a few values kept as "home3d.<key>" (anything else reads as the default). */
export function deviceChoice(id: string, section: SectionId, card: string, key: string, values: readonly string[], def: string, label: TextKey, options: Option[], hint?: TextKey, keywords?: string[], kind: "segment" | "select" = "segment"): Setting<string> {
  return {
    id,
    section,
    card,
    scope: "device",
    permission: "everyone",
    label,
    hint,
    keywords,
    control: kind === "segment" ? { kind: "segment", options } : { kind: "select", options: () => options },
    default: def,
    prefKeys: [key],
    read: (env) => {
      const v = env.prefs.get(key);
      return v !== null && values.includes(v) ? v : def;
    },
    write: (env, v) => env.prefs.set(key, v),
  };
}

const opts = (pairs: [string, TextKey][]): Option[] => pairs.map(([value, label]) => ({ value, label }));

/** The styles of a menu as its options: each by its name, under Home 3D's own heading, its pack's name or "Own styles". */
export function styleOptions(groups: readonly StyleGroup[], hass: SettingsEnv["hass"]): Option[] {
  return groups.flatMap(({ group, title, values }) =>
    values.map((value): Option => ({ value, label: styleName(hass, value), raw: true, group: `style_group_${group}`, ...(title ? { group: title, rawGroup: true } : {}) })),
  );
}

/**
 * Appearance as one grouped drop-down (#247, #439): Automatic (follow Home Assistant's theme, follow the sun, the house's
 * plan, each naming the style it shows now), then the styles by group: Home 3D's, those of each pack (#783), the plan's own.
 * The stored values are style ids or the old ones ("theme", "auto" …).
 */
export function appearanceOptions(env: Pick<SettingsEnv, "hass" | "building"> & Partial<Pick<SettingsEnv, "prefs">>): Option[] {
  const plan = env.building?.settings as StylePlan | undefined;
  const now = (value: Look): string => styleName(env.hass, shownStyle(value, env.hass, plan));
  return [
    { value: "theme", label: "follow_ha", group: "style_group_auto", now: now("theme") },
    { value: "auto", label: "follow_sun", group: "style_group_auto", now: now("auto") },
    { value: "house", label: "style_house", group: "style_group_auto", now: now("house") },
    ...styleOptions(styleChoices({ used: env.prefs?.get("theme") }), env.hass),
  ];
}

/** The zoom style's choices (#456): it stays as it is, the house's plan, then every style but Realistic (own ones too). */
export function zoomOptions(env: Pick<SettingsEnv, "hass" | "prefs">): Option[] {
  const [, , ...styles] = zoomChoices(env.prefs.get("zoom_style"));
  return [{ value: "", label: "zoom_style_off" }, { value: "house", label: "style_house", group: "style_group_auto" }, ...styleOptions(styles, env.hass)];
}

/** The zoom style's details show while one is chosen. */
const zoomChosen = (env: Pick<SettingsEnv, "prefs">) => zoomStyleOk(env.prefs.get("zoom_style"));

/** What a choice reads: its label, and the look it shows now for a "follow" choice. */
export function optionText(o: Option, t: (key: TextKey, vars?: Record<string, string | number>) => string): string {
  const label = o.raw ? o.label : t(o.label);
  return o.now ? `${label} (${t("follow_now", { look: o.now })})` : label;
}

/** The value of a drop-down's last line, "More styles …" or "More languages …" (#791). */
export const MORE = "+more";

/**
 * Whether that line was picked: the packs of the kind open (the panel shows them), and the drop-down goes back to what
 * it had. A drop-down without the line never answers yes.
 */
export function openedMore(e: Event, value: string, kind: "style" | "language" | undefined): boolean {
  const select = e.target as HTMLSelectElement;
  if (!kind || select.value !== MORE) return false;
  select.value = value;
  select.dispatchEvent(new CustomEvent("open-packs", { detail: { kind }, bubbles: true, composed: true }));
  return true;
}

/** A drop-down's choices by group heading, in order (one untitled group when no choice has a heading). */
export function optionGroups(options: Option[]): { group: TextKey | null; raw?: boolean; options: Option[] }[] {
  const out: { group: TextKey | null; raw?: boolean; options: Option[] }[] = [];
  for (const o of options) {
    const group = o.group ?? null;
    const last = out[out.length - 1];
    if (last && last.group === group) last.options.push(o);
    else out.push({ group, ...(o.rawGroup ? { raw: true } : {}), options: [o] });
  }
  return out;
}

/** This device's Appearance (with the clock) and what its 3D view shows (the View panel shows the quick ones, #247; two Settings pages since #248). */
export const LOOK: Setting[] = [
  {
    ...deviceChoice("theme", "look", "look", "theme", [], "theme", "theme", [], "theme_hint", ["dark", "light", "day", "night", "evening", "style", "cozy", "homely", "neon", "theme", "colour scheme", "sun", "automatic"], "select"),
    // any style is a valid pick, also one whose pack is not here: lookOf drops what this version doesn't know
    read: (env) => lookOf(env.prefs.get("theme")),
    control: { kind: "select", options: appearanceOptions, more: "style" },
  },
  // the page of the styles (make, change, open a file, more of them) lies over the 3D view (#861)
  { id: "styles", section: "look", card: "look", scope: "device", permission: "everyone", label: "styles_title", keywords: ["style", "own", "make", "edit", "import", "add", "more", "packs"], control: { kind: "action", button: "st_open", action: "styles" }, default: null, read: () => null },
  // #456: a second style the house blends into close up, when it sets in, and whether only the room turns
  {
    ...deviceChoice("zoom_style", "look", "look", "zoom_style", [], "", "zoom_style", [], "zoom_style_hint", ["zoom", "close", "near", "blend", "room", "style"], "select"),
    read: (env) => {
      const v = env.prefs.get("zoom_style");
      return zoomStyleOk(v) ? menuStyleId(v) : "";
    },
    write: (env, v) => env.prefs.set("zoom_style", typeof v === "string" && v ? v : null),
    control: { kind: "select", options: zoomOptions, more: "style" },
  },
  {
    id: "zoom_late",
    section: "look",
    card: "look",
    scope: "device",
    permission: "everyone",
    label: "zoom_late",
    hint: "zoom_late_hint",
    keywords: ["zoom", "early", "late", "blend"],
    control: { kind: "range", min: 0, max: 100, step: 5, ends: ["zoom_late_early", "zoom_late_late"] },
    default: ZOOM_LATE_DEFAULT,
    prefKeys: ["zoom_late"],
    read: (env) => Math.round(zoomLateOf(env.prefs.get("zoom_late")) * 100),
    write: (env, v) => env.prefs.set("zoom_late", String(Math.round(clamp(v, 0, 100)))),
    visible: zoomChosen,
  } as Setting<number>,
  {
    id: "zoom_scope",
    section: "look",
    card: "look",
    scope: "device",
    permission: "everyone",
    label: "zoom_scope_room",
    hint: "zoom_scope_hint",
    keywords: ["zoom", "room", "only"],
    control: { kind: "switch" },
    default: false,
    prefKeys: ["zoom_scope"],
    read: (env) => env.prefs.get("zoom_scope") === "room",
    write: (env, v) => env.prefs.set("zoom_scope", v ? "room" : null),
    visible: zoomChosen,
  } as Setting<boolean>,
  {
    id: "accent",
    section: "look",
    card: "look",
    scope: "device",
    permission: "everyone",
    label: "accent",
    hint: "accent_hint",
    keywords: ["colour", "color", "cyan", "highlight"],
    control: { kind: "colour", fallback: ACCENT_DEFAULT, clearable: true },
    default: null,
    prefKeys: ["accent"],
    read: (env) => {
      const v = env.prefs.get("accent");
      return v && /^#[0-9a-f]{6}$/i.test(v) ? v : null;
    },
    write: (env, v) => env.prefs.set("accent", v),
  } as Setting<string | null>,
  deviceChoice("clock", "look", "clock", "clock", ["off", "tl", "tr", "bl", "br"], "tl", "st_clock", opts([["off", "st_clock_off"], ["tl", "st_clock_tl"], ["tr", "st_clock_tr"], ["bl", "st_clock_bl"], ["br", "st_clock_br"]]), undefined, ["time", "clock", "corner"], "select"),
  ...[
  deviceChoice("clock_hours", "look", "clock", "clock_hours", ["auto", "12", "24"], "auto", "st_clock_hours", opts([["auto", "clock_hours_auto"], ["12", "clock_hours_12"], ["24", "clock_hours_24"]]), undefined, ["time", "clock", "12", "24", "am", "pm"]),
  deviceChoice("clock_style", "look", "clock", "clock_style", ["digital", "analogue"], "digital", "st_clock_face", opts([["digital", "clock_digital"], ["analogue", "clock_analogue"]]), undefined, ["time", "clock", "dial", "hands", "face"]),
  deviceSwitch("clock_seconds", "look", "clock", "clock_seconds", false, "st_clock_seconds", undefined, ["time", "clock", "seconds"]),
  deviceSwitch("clock_date", "look", "clock", "clock_date", true, "st_clock_date", undefined, ["time", "clock", "date", "day"]),
  deviceSwitch("clock_weather", "look", "clock", "clock_weather", true, "st_clock_weather", "st_clock_weather_hint"),
  ].map((s): Setting => ({ ...s, visible: (env) => ["tl", "tr", "bl", "br"].includes(env.prefs.get("clock") ?? "tl") })), // the clock's details only while it shows (#256)
  deviceChoice("markers", "view3d", "markers", "markers", ["auto", "none", "room", "important", "all"], "auto", "markers", opts([["auto", "markers_auto"], ["none", "markers_none"], ["room", "markers_room"], ["important", "markers_important"], ["all", "markers_all"]]), "markers_important_hint", ["pins", "icons", "symbols", "devices", "markers"], "select"),
  deviceSwitch("pulse", "view3d", "markers", "pulse", true, "st_pulse", "st_pulse_hint", ["pins", "outline", "pulse", "animation", "motion"]),
  deviceChoice("pinSize", "view3d", "markers", "pinSize", ["small", "normal", "large"], "normal", "pin_size", opts([["small", "pin_size_small"], ["normal", "pin_size_normal"], ["large", "pin_size_large"]]), undefined, ["pins", "icons", "symbols", "size"]),
  {
    id: "plan_pin_zoom",
    section: "view3d",
    card: "markers",
    scope: "device",
    permission: "everyone",
    label: "st_plan_pin_zoom",
    hint: "st_plan_pin_zoom_hint",
    keywords: ["markers", "pins", "zoom", "phone", "plan", "overlap", "hide"],
    control: { kind: "number", step: 5, min: 0, max: PLAN_PIN_ZOOM_MAX, unit: "px/m", clearable: true },
    default: PLAN_PIN_ZOOM_DEFAULT,
    prefKeys: [PLAN_PIN_ZOOM_KEY],
    read: (env) => parsePinZoom(env.prefs.get(PLAN_PIN_ZOOM_KEY)),
    write: (env, v) => env.prefs.set(PLAN_PIN_ZOOM_KEY, v === null ? null : String(Math.round(clamp(v, 0, PLAN_PIN_ZOOM_MAX)))),
  } as Setting<number | null>,
  deviceSwitch("plan2d", "view3d", "show", "plan2d", false, "st_view_2d", undefined, ["2d", "plan", "flat"]),
  deviceChoice("walls", "view3d", "show", "walls", ["auto", "cut"], "auto", "st_walls", opts([["auto", "walls_auto"], ["cut", "walls_cut"]]), undefined, ["walls", "cut", "tall"]),
  deviceChoice("explode", "view3d", "show", "explode", ["1", "0"], "0", "st_floors", opts([["1", "floors_apart"], ["0", "floors_stacked"]]), undefined, ["floors", "apart", "stacked", "explode"]),
  deviceChoice("floor_stack", "view3d", "show", "floor_stack", ["dim", "stacked", "single"], "dim", "st_floor_stack", opts([["dim", "floor_stack_short_dim"], ["stacked", "floor_stack_short_stacked"], ["single", "floor_stack_short_single"]]), undefined, ["floors", "below", "dimmed"]),
  deviceChoice("roof", "view3d", "show", "roof", ROOF_OPENS, "normal", "st_roof_opens", opts([["early", "roof_early"], ["normal", "roof_normal"], ["late", "roof_late"], ["1", "roof_never"]]), undefined, ["roof", "zoom", "fade", "vanish"]),
  // #839: the temperature unless this device chose something else; a home without room temperatures stays plain (home-heat.ts)
  deviceChoice("heat", "view3d", "show", "heat", HEAT_MODES, "temperature", "st_heat", opts([["none", "heat_nothing"], ["temperature", "heat_c_temp"], ["humidity", "heat_c_hum"], ["co2", "heat_c_co2"], ["pm25", "heat_c_pm25"], ["voc", "heat_c_voc"], ["illuminance", "heat_c_illuminance"], ["noise", "heat_c_noise"], ["values", "heat_values"]]), "st_heat_hint", ["heatmap", "temperature", "humidity", "co2", "pm25", "voc", "light", "lux", "noise", "colour"], "select"),
  // #268: the kinds of objects the 3D view shows (what is ticked); the preference keeps the hidden ones, so a kind added later shows
  {
    id: "display",
    section: "view3d",
    card: "show",
    scope: "device",
    permission: "everyone",
    label: "st_display_what",
    hint: "st_display_what_hint",
    keywords: ["display", "show", "hide", "objects", "lights", "furniture", "room names", "cameras", "sensors", "layers"],
    control: { kind: "checks", options: OBJECT_TYPES.map((t): Option => ({ value: t, label: `ot_${t}` })) },
    default: OBJECT_TYPES.filter((t) => t !== "room_names"),
    prefKeys: [DISPLAY_HIDDEN_KEY, "room_names"],
    read: (env) => {
      const hidden = parseHidden(env.prefs.get(DISPLAY_HIDDEN_KEY), env.prefs.get("room_names"), env.prefs.get(SHOW_FURNITURE_KEY));
      return OBJECT_TYPES.filter((t) => !hidden.has(t));
    },
    write: (env, shown) => {
      env.prefs.set(DISPLAY_HIDDEN_KEY, hiddenText(new Set(OBJECT_TYPES.filter((t) => !shown.includes(t)))));
      env.prefs.set("room_names", null);
    },
  } as Setting<string[]>,
  deviceSwitch("trail", "view3d", "show", "trail", false, "st_trail", "trail_hint", ["motion", "trail", "history"]),
  deviceSwitch("weather", "view3d", "show", "weather", true, "st_weather", "st_weather_hint", ["rain", "snow", "weather"]),
  // #274: kept per device and off by default (the light pooling outside looked poor); the old home setting of the same name no longer counts
  deviceSwitch("window_glow", "view3d", "show", "window_spill", false, "window_glow", "window_glow_hint", ["night", "glow", "light", "windows", "spill"]),
  // #307: the zoom, move and turn pad on the view; off by default
  deviceSwitch("nav", "view3d", "show", "nav", false, "st_nav"),
  // Home Assistant hides its own menu on a phone and a narrow screen: the way there is one tap (#848)
  deviceSwitch("ha_button", "view3d", "show", "ha_button", true, "st_ha_button", "st_ha_button_hint", ["home assistant", "menu", "sidebar", "burger", "back"]),
  // #315: the two small switches that sat in the energy row of the 3D view (power flow lines, hologram cards) are View options now
  // #319: how high the sun's way is drawn; the lighting and shadows keep the real sun angle
  deviceChoice("sun_height", "view3d", "show", "sun_height", ["auto", "high", "real"], "auto", "st_sun_height", opts([["auto", "sun_height_auto"], ["high", "sun_height_high"], ["real", "sun_height_real"]]), "st_sun_height_hint"),
  ...["flows", "holos"].map((k) => deviceSwitch(k, "view3d", "show", k, k === "holos", k as TextKey, `${k}_hint` as TextKey)),
  // when each card shows (Auto, Always, Never) is chosen on the menu's page (#842, #859)
  { id: "card_when", section: "view3d", card: "show", scope: "device", permission: "everyone", label: "cards_hint", keywords: ["card", "always", "never", "auto"], control: { kind: "action", button: "st_open", action: "sheet:cards" }, default: null, read: () => null },
  // the tiles of a phone's first screen, on a larger screen too (#863); chosen on their page as well
  deviceChoice("tiles_on", "view3d", "show", "tiles_on", ["phone", "all"], "all", "tiles_on", opts([["phone", "tiles_on_phone"], ["all", "tiles_on_all"]]), undefined, ["tiles", "phone", "tablet", "computer"]),
  // #349: a door or window contact shows its state on the opening; its pin only comes back with this
  deviceSwitch("door_pins", "view3d", "show", "door_pins", false, "door_pins", "door_pins_hint"),
  // #853: the round marks at cameras that see somebody; one camera alone is switched in the plan
  deviceSwitch("motion_pins", "view3d", "show", "motion_pins", true, "st_motion_pins", "st_motion_pins_hint"),
  // #350: robot vacuum maps on the floors (offered only for a plan with maps); on by default
  { ...deviceSwitch("vacuum_maps", "view3d", "show", "vacuum_maps", true, "st_vacuum_maps", "st_vacuum_maps_hint"), visible: (env) => !!env.building?.settings.vacuum_maps?.length },
  // #619: the device health layer (low batteries, unavailable devices, updates) and its two limits; off by default
  deviceSwitch("health", "view3d", "show", HEALTH_KEY, false, "health", "health_hint", ["battery", "batteries", "unavailable", "update", "health"]),
  {
    id: "health_battery",
    section: "view3d",
    card: "show",
    scope: "device",
    permission: "everyone",
    label: "health_battery",
    hint: "health_battery_hint",
    keywords: ["battery", "low", "threshold", "percent", "health"],
    control: { kind: "number", step: 5, min: 1, max: 99, unit: "%" },
    default: HEALTH_BATTERY_DEFAULT,
    prefKeys: [HEALTH_BATTERY_KEY],
    read: (env) => healthBattery(env.prefs.get(HEALTH_BATTERY_KEY)),
    write: (env, v) => env.prefs.set(HEALTH_BATTERY_KEY, v === null || v === HEALTH_BATTERY_DEFAULT ? null : String(Math.round(clamp(v, 1, 99)))),
  } as Setting<number | null>,
  {
    id: "health_minutes",
    section: "view3d",
    card: "show",
    scope: "device",
    permission: "everyone",
    label: "health_minutes",
    hint: "health_minutes_hint",
    keywords: ["unavailable", "unknown", "offline", "minutes", "delay", "health"],
    control: { kind: "number", step: 1, min: 0, max: 1440, unit: "min" },
    default: HEALTH_MINUTES_DEFAULT,
    prefKeys: [HEALTH_MINUTES_KEY],
    read: (env) => healthMinutes(env.prefs.get(HEALTH_MINUTES_KEY)),
    write: (env, v) => env.prefs.set(HEALTH_MINUTES_KEY, v === null || v === HEALTH_MINUTES_DEFAULT ? null : String(Math.round(clamp(v, 0, 1440)))),
  } as Setting<number | null>,
  // #625: the Zigbee and Thread mesh map (network data: Home Assistant admins only); off by default
  { ...deviceSwitch("mesh", "view3d", "show", MESH_KEY, false, "mesh", "mesh_hint", ["zigbee", "thread", "zha", "matter", "lqi", "signal", "network", "mesh"]), permission: "ha_admin", visible: (env) => env.hass?.user?.is_admin === true },
  // #626: the alarm map (state, arming, open doors and windows, zones); off by default
  deviceSwitch("alarm_map", "view3d", "show", ALARM_KEY, false, "alarm_map", "alarm_map_hint", ["alarm", "security", "arm", "disarm", "alarmo", "intruder", "burglar", "zone"]),
];

/**
 * Screen and controls (#246): what the old View menu's unlabelled Controls row (◧ ◨ ⌖ 🔒 FPS) and the floor bar's wrap
 * toggle set, each with its full name. Quality sits on Appearance, as drawn (#248). Same stored keys as before, so
 * nobody loses a choice.
 */
export const SCREEN: Setting[] = [
  deviceChoice("quality", "look", "look", "quality", ["auto", "low", "high"], "auto", "quality", opts([["auto", "quality_auto"], ["low", "st_quality_low"], ["high", "quality_high"]]), "card_quality_hint", ["performance", "tablet", "speed", "graphics", "slow"]),
  deviceSwitch("stats", "screen", "screen", "stats", false, "st_fps", "fps_title", ["fps", "performance", "frames", "speed"]),
  deviceSwitch("keep_view", "screen", "controls", "keep_view", false, "keep_view", "keep_view_hint", ["camera", "floor"]),
  deviceSwitch("angle_lock", "screen", "controls", "angle_lock", false, "angle_lock", "angle_lock_hint", ["lock", "turn", "rotate", "angle"]),
  // #454: for wall tablets: a tap on a device of another room opens that room instead of switching it
  deviceSwitch("tap_in_room", "screen", "controls", "tap_in_room", false, "st_tap_in_room", "st_tap_in_room_hint"),
  // the switch of the menu's Views (#806), here too so that the settings search finds it (#839)
  deviceSwitch("phone_solo", "screen", "controls", "phone_solo", true, "nav_solo", "nav_solo_hint"),
];

// ---------------------------------------------------------------------------------------------------- "What shows"

/** Where the 3D view is: what "What shows" offers depends on it. */
export interface ViewContext {
  /** Floors with rooms. */
  floors: number;
  /** One floor is open (not the whole house). */
  floorOpen: boolean;
  /** The house has a roof. */
  roof: boolean;
  /** The 2D plan shows instead of the 3D view. */
  plan2d: boolean;
  /** A locked wall tablet (#92): only what the 3D shows is offered. */
  kiosk: boolean;
  /** Home Assistant's own menu is out of sight here. */
  haMenu?: boolean;
  /** The plan has robot vacuum maps (#350): their switch is offered. */
  vacuums?: boolean;
  /** A Home Assistant admin looks (#625): the mesh map's switch is offered. */
  admin?: boolean;
}

/** A row of the page: a setting of LOOK or SCREEN by its id. */
export interface ViewRow {
  id: string;
}

export type ViewSectionId = "show" | "markers" | "clock" | "extra";

export interface ViewSection {
  id: ViewSectionId;
  title: TextKey;
  rows: ViewRow[];
}

/** The groups and rows for where the 3D view is, the ones one seldom needs last (#247, #824). A row that does nothing here is left out. */
export function viewSections(ctx: ViewContext): ViewSection[] {
  const several = ctx.floors > 1;
  const solid = !ctx.plan2d;
  const rows = (...of: [string, boolean?][]): ViewRow[] => of.filter(([, on]) => on !== false).map(([id]) => ({ id }));
  const house: ViewSection = {
    id: "show",
    title: "view_sec_house",
    rows: rows(["heat"], ["walls", solid], ["explode", several && solid && !ctx.floorOpen], ["floor_stack", several && solid && ctx.floorOpen], ["roof", ctx.roof && solid && !ctx.floorOpen], ["weather"], ["display"]),
  };
  const extra: ViewSection = {
    id: "extra",
    title: "view_sec_extra",
    rows: rows(["flows"], ["trail"], ["vacuum_maps", !!ctx.vacuums && solid], ["alarm_map"], ["health"], ["mesh", !!ctx.admin && solid], ["nav"], ["ha_button", !!ctx.haMenu]),
  };
  if (ctx.kiosk) return [house, extra];
  return [house, { id: "markers", title: "markers", rows: rows(["markers"], ["pinSize"], ["motion_pins"], ["door_pins"]) }, { id: "clock", title: "st_clock", rows: rows(["clock"], ["clock_weather"]) }, extra];
}

/** Shorter words than on the Settings page: the heading above the row says the rest. */
const SHORT: Record<string, TextKey> = { heat: "view_heat", explode: "view_floors", floor_stack: "view_floors_below", roof: "view_roof", trail: "view_trail", display: "view_objects", markers: "view_icons", clock: "view_place" };
export const viewLabel = (s: Pick<Setting, "id" | "label">): TextKey => SHORT[s.id] ?? s.label;

/** A LOOK or SCREEN row by its id. */
export function viewSetting(id: string): Setting | undefined {
  return LOOK.find((s) => s.id === id) ?? SCREEN.find((s) => s.id === id);
}
