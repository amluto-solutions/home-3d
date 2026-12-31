// Everyday searches in Settings (#862): what a person types, and what must be among the first hits. A plain id is a setting,
// "ext:" a place on the Extensions tab, "editor:" one in the editor, "view:" one in the menu of the 3D view. A search that
// somebody missed belongs in this list. Then: the order, slips of the finger, and that no stored setting is out of reach.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { englishTable } from "../i18n.ts";
import { EXTENSION_ENTRIES, PLACE_NAMES } from "./extensions-index.ts";
import { find, INNER_TEXTS, slips } from "./find.ts";
import { deviceKeys, SETTINGS, type SettingsEnv } from "./registry.ts";
import { SEARCH_WORDS } from "./search-words.ts";
import { sampleBuilding, sampleHass } from "./settings.fixture.ts";

const en = englishTable() as Record<string, string>;
const text = (k: string) => en[k] ?? k;
const env = { building: sampleBuilding(), hass: sampleHass(), prefs: { get: () => null, set: () => undefined } } as unknown as SettingsEnv;
/** The hits as the page shows them, from the top. */
const hits = (q: string, t = text): string[] => {
  const f = find(q, env, t, SEARCH_WORDS, EXTENSION_ENTRIES, (g) => t(PLACE_NAMES[g]!));
  const [s, p] = [f.settings.map((x) => x.id), f.places.map((e) => `${e.at ?? "ext"}:${e.anchor}`)];
  return f.placesFirst ? [...p, ...s] : [...s, ...p];
};

/** How far down a person looks. */
const NEAR = 6;

const EVERYDAY: readonly [string, string][] = [
  ["dark mode", "theme"], ["light mode", "theme"], ["night mode", "theme"], ["theme", "theme"], ["colours", "accent"], ["color", "accent"],
  ["language", "language"], ["change language", "language"], ["german", "language"], ["french", "language"], ["translate", "language"],
  ["24 hour", "clock_hours"], ["am pm", "clock_hours"], ["clock", "clock"], ["time", "time_format"], ["date format", "time_format"],
  ["seconds", "clock_seconds"], ["font size", "label_scale"], ["text size", "label_scale"], ["bigger text", "label_scale"],
  ["room names", "display"], ["hide room names", "display"], ["room labels", "label_scale"], ["labels", "label_scale"], ["energy", "energy.balance"],
  ["solar", "energy.balance"], ["solar panels", "energy.balance"], ["battery", "energy.balance"], ["grid", "grid"],
  ["electricity", "energy.balance"], ["electricity price", "energy.balance"], ["tariff", "energy.balance"], ["cost", "energy.balance"],
  ["gas", "energy.balance"], ["water meter", "energy.balance"], ["inverter", "energy.balance"], ["forecast", "energy.balance"],
  ["ev charger", "energy.balance"], ["hologram", "hologram"], ["power flow", "flows"], ["bins", "household.bin_from"],
  ["bin day", "household.bin_days"], ["recycling", "household.bin_from"], ["rubbish", "household.bin_from"], ["trash", "household.bin_from"],
  ["garbage", "household.bin_from"], ["calendar", "household.calendars"], ["notes", "household.notes"], ["pinboard", "household.notes"],
  ["sprinkler", "irrigation"], ["garden", "irrigation"], ["watering", "irrigation"], ["lawn", "irrigation"], ["tiles", "home_tiles"],
  ["power flow tile", "home_tiles"], ["time travel tile", "home_tiles"], ["view tile", "home_tiles"], ["home screen", "home_tiles"], ["first screen", "home_tiles"], ["favourites", "favorites"], ["favorites", "favorites"], ["buttons", "buttons"],
  ["shortcuts", "buttons"], ["scripts", "favorites"], ["scenes", "favorites"], ["radio", "media_presets"], ["playlist", "media_presets"],
  ["music", "media_presets"], ["spotify", "media_presets"], ["speakers", "media_presets"], ["tv", "editor:tv"], ["television", "editor:tv"],
  ["remote", "editor:tv"], ["camera", "effects.camera_seconds"], ["cameras", "effects.camera_seconds"], ["doorbell", "director.doorbell"],
  ["doorbell camera", "director.doorbell_camera"], ["live director", "director_here"], ["motion", "effects.motion_seconds"],
  ["motion detection", "effects.motion_seconds"], ["person detected", "director.motion"], ["motion icons", "motion_pins"],
  ["hide motion icons", "motion_pins"], ["backup", "backup"], ["restore", "restore_points"], ["export", "backup"], ["import", "backup"],
  ["import plan", "backup"], ["undo", "recent_changes"], ["history", "recent_changes"], ["recent changes", "recent_changes"],
  ["reset", "reset_device"], ["delete", "homes"], ["editors", "editors"], ["users", "editors"], ["permissions", "editors"],
  ["who can edit", "editors"], ["admin", "editors"], ["kiosk", "tablet_users"], ["tablet", "tablet_users"], ["wall tablet", "tablet_users"],
  ["lock", "lock_plan"], ["lock plan", "lock_plan"], ["screensaver", "rest"], ["screen saver", "rest"], ["sleep", "rest"], ["idle", "rest"],
  ["dim", "rest"], ["brightness", "rest"], ["burn in", "rest"], ["voice", "voice_here"], ["microphone", "mic_test"],
  ["assist", "voice_pipeline"], ["alexa", "voice_here"], ["people", "person_look"], ["person", "person_look"], ["location", "locate"],
  ["tracker", "person_look"], ["mmwave", "person_dots"], ["bluetooth", "person_dots"], ["weather", "weather"], ["rain", "weather"],
  ["snow", "weather_effects"], ["clouds", "weather_effects"], ["fog", "weather_effects"], ["sun", "sun_shadow"], ["shadow", "sun_shadow"],
  ["shadows", "sun_shadow"], ["stars", "sky"], ["moon", "sky"], ["sky", "sky"], ["background", "backdrop.kind"], ["wallpaper", "backdrop.kind"],
  ["picture", "backdrop.kind"], ["image", "backdrop.kind"], ["north", "north"], ["compass", "north"], ["orientation", "north"],
  ["rotate house", "north"], ["metric", "units"], ["feet", "units"], ["inches", "units"], ["units", "units"], ["grid size", "grid"],
  ["wall thickness", "wall_exterior"], ["walls", "walls"], ["hide walls", "walls"], ["transparent walls", "walls"], ["cut walls", "walls"],
  ["roof", "roof"], ["open roof", "roof"], ["roof colour", "editor:roof"], ["floor", "open_floor"], ["floors", "explode"],
  ["default floor", "open_floor"], ["start floor", "open_floor"], ["start view", "start_view"], ["default view", "start_view"],
  ["saved views", "views"], ["camera angle", "start_view"], ["zoom", "zoom_style"], ["neighbours", "surroundings"],
  ["neighbourhood", "surroundings"], ["map", "surroundings"], ["streets", "surroundings"], ["trees", "surroundings"], ["cellar", "terrain.earth"],
  ["basement", "terrain.earth"], ["ground", "terrain.level"], ["icons", "markers"], ["pins", "markers"], ["icon size", "pinSize"],
  ["hide icons", "markers"], ["device icons", "markers"], ["markers", "markers"], ["cards", "holos"], ["floating cards", "holos"],
  ["hide cards", "card_when"], ["popups", "holos"], ["close card", "card_zoom_close"], ["card templates", "card_templates"],
  ["dashboard", "dashboard_cards"], ["lovelace", "dashboard_cards"], ["temperature", "heat"], ["humidity", "heat"], ["heatmap", "heat"],
  ["heating", "heat"], ["radiator", "effects.radiator_cold"], ["hot water", "effects.tank_hot"], ["thermostat", "heat"], ["climate", "heat"],
  ["door sensors", "door_pins"], ["window open", "editor:opening"], ["windows", "window_glow"], ["lights", "editor:furniture"], 
  ["vacuum", "editor:vacuum"], ["robot", "editor:vacuum"], ["hoover", "editor:vacuum"], ["zigbee", "mesh"], ["thread", "mesh"],
  ["low battery", "health_battery"], ["batteries", "health_battery"], ["offline", "health"], ["unavailable", "health"], ["alarm", "alarm_map"],
  ["burglar", "alarm_map"], ["security", "alarm_map"], ["alarm zones", "alarm_map"], ["smoke", "alert_sensors"], ["leak", "alert_sensors"],
  ["carbon monoxide", "alert_sensors"], ["warnings", "alert_names"], ["alerts", "alert_names"], ["notifications", "alert_names"],
  ["dismissed", "alert_ignored"], ["ignored", "alert_ignored"], ["power cut", "outage_entity"], ["ups", "outage_entity"], ["performance", "quality"],
  ["slow", "quality"], ["fast", "quality"], ["lag", "quality"], ["fps", "stats"], ["graphics", "quality"], ["battery saver", "quality"],
  ["touch", "tap_in_room"], ["accidental", "tap_in_room"], ["homes", "homes"], ["second home", "homes"], ["add home", "homes"], ["home switcher", "home_switcher"], ["barn", "home_switcher"], ["button shows", "home_switcher"], ["switch building", "home_switcher"],
  ["sample home", "homes"], ["rename", "homes"], ["demo", "demo"], ["version", "about.version"], ["about", "about.version"],
  ["update", "pack_updates.frequency"], ["updates", "pack_updates.frequency"], ["auto update", "pack_updates.auto_update"],
  ["halloween", "seasons.halloween"], ["christmas", "seasons.christmas"], ["christmas lights", "winter.roof_lights"], ["easter", "seasons.easter"],
  ["holidays", "ext:holidays"], ["pets", "ext:pets"], ["cat", "ext:pets"], ["dog", "ext:pets"], ["ghost", "halloween.ghost"],
  ["easter eggs", "easter_eggs"], ["fun", "ext:fun"], ["extensions", "modules"], ["plugins", "modules"], ["add-ons", "modules"],
  ["furniture", "ext:more"], ["furniture packs", "ext:more"], ["more packs", "ext:more"], ["get packs", "ext:more"], ["packs", "pack_updates.open"],
  ["download", "ext:styles"], ["github", "ext:from"], ["zip", "ext:from"], ["stairs", "ext:kits"], ["kitchen", "ext:kits"], ["wardrobe", "ext:kits"],
  ["own furniture", "ext:items"], ["custom item", "ext:items"], ["styles", "styles"], ["neon", "theme"], ["realistic", "theme"],
  ["my style", "styles"], ["create style", "styles"], ["menu button", "ha_button"], ["sidebar", "ha_button"], ["full screen", "view:clean"],
  ["fullscreen", "view:clean"], ["2d", "plan2d"], ["plan view", "plan2d"], ["navigation", "nav"], ["zoom buttons", "nav"], ["arrows", "nav"],
  ["turn off ghost", "halloween.ghost"], ["how do i change the language", "language"], ["show fps", "stats"], ["disable shadows", "sun_shadow"],
  ["hide clock", "clock"], ["change floor colour", "heat"], ["turn off snow", "winter.snow"], ["make icons smaller", "pinSize"],
  ["temprature", "heat"], ["calender", "household.calendars"], ["favorits", "favorites"], ["langauge", "language"],
  ["camra", "effects.camera_seconds"], ["vaccum", "editor:vacuum"], ["tablets", "tablet_users"], ["themes", "theme"], ["clocks", "clock"],
  ["backups", "backup"], ["calendars", "household.calendars"], ["doorbells", "director.doorbell"], ["roofs", "roof"], ["high contrast", "theme"],
  ["analogue clock", "clock_style"], ["share picture", "view:share"], ["screenshot", "view:share"], ["walk", "view:walk"],
  ["time travel", "view:tt"], ["solar panels on the roof", "editor:energy"], ["door", "editor:opening"], ["draw a room", "editor:rect"],
  ["pool", "editor:pool"], ["tiles on desktop", "tiles_on"], ["tiles tablet", "tiles_on"], ["tiles", "home_tiles"], ["lawn", "editor:outdoor"], ["octopus", "energy.balance"], ["bin sticker", "household.bin_next_only"],
  ["where are my styles", "styles"], ["import style", "styles"], ["undo a change", "recent_changes"], ["screen burn", "rest"],
  ["sofa", "ext:more"], ["window frames", "frame_color"], ["frame colour", "frame_color"], ["door frame", "frame_color"],
];

test("everyday words find their setting or place", () => {
  const missed = EVERYDAY.flatMap(([q, want]) => {
    const f = find(q, env, text, SEARCH_WORDS, EXTENSION_ENTRIES, (g) => text(PLACE_NAMES[g]!));
    const near = [...f.settings.slice(0, NEAR).map((x) => x.id), ...f.places.slice(0, NEAR).map((e) => `${e.at ?? "ext"}:${e.anchor}`)];
    return near.includes(want) ? [] : [`${q} → ${want} (${hits(q).indexOf(want) + 1 || "not found"}): ${hits(q).slice(0, 5).join(", ")}`];
  });
  assert.deepEqual(missed, []);
});

test("what the home switcher's button says is found while the switcher is on; off, the switch itself is", () => {
  const on = { ...env, remote: { home_switcher: { switcher: true, switcher_text: "homes" } } } as SettingsEnv;
  const ids = (e: SettingsEnv) => find("button shows", e, text, SEARCH_WORDS, EXTENSION_ENTRIES, () => "").settings.map((x) => x.id);
  assert.ok(ids(on).slice(0, NEAR).includes("home_switcher_text"));
  assert.ok(!ids(env).includes("home_switcher_text"));
  assert.equal(SETTINGS.find((x) => x.id === "home_switcher_text")!.read(on), "homes");
});

test("the row of that name comes first", () => {
  for (const [q, id] of [["christmas", "seasons.christmas"], ["easter eggs", "easter_eggs"], ["voice", "voice_here"], ["clock", "clock"], ["language", "language"], ["grid", "grid"], ["roof", "editor:roof"], ["screenshot", "view:share"]] as const) assert.equal(hits(q)[0], id, q);
});

test("small words around the thing do not get in the way, and count where they name something", () => {
  assert.equal(hits("how do i change the language")[0], "language");
  assert.equal(hits("how do i change the langauge")[0], "language");
  assert.ok(hits("get more packs")[0] === "ext:more");
  assert.deepEqual(hits("  "), []);
  assert.deepEqual(hits("zzzz"), []);
  assert.deepEqual(hits("zzzz qqqq"), []);
});

test("a slip: one letter in a short word, two in a long one; another word is not a slip", () => {
  assert.equal(slips("langauge", "language", 2), 1);
  assert.equal(slips("calender", "calendar", 2), 1);
  assert.equal(slips("temprature", "temperature", 2), 1);
  assert.equal(slips("cat", "calendar", 2), Infinity);
  assert.equal(slips("lamp", "ramps", 1), Infinity);
});

test("another language finds the same by the app's own texts: names, choices and the fields inside a part", async () => {
  const { readFileSync: read } = await import("node:fs");
  const de = JSON.parse(read(new URL("../../../custom_components/home_3d/bundled_languages/amluto.lang-de/strings.json", import.meta.url), "utf8")) as { texts?: Record<string, string> } & Record<string, unknown>;
  const table = (de.texts ?? de) as Record<string, string>;
  const t = (k: string) => table[k] ?? text(k);
  for (const [key, id] of [["clock_analogue", "clock_style"], ["energy_gas_meter", "energy.balance"], ["own_button_add", "buttons"], ["views_bar", "views"]] as const) assert.ok(hits(t(key), t).slice(0, 4).includes(id), `${t(key)} finds ${id}`);
});

test("the fields inside a part have their texts, and belong to a row", () => {
  for (const [id, keys] of Object.entries(INNER_TEXTS)) {
    assert.ok(SETTINGS.some((s) => s.id === id), id);
    for (const k of keys) assert.ok(en[k], `${id}: ${k}`);
  }
});

// ------------------------------------------------------------------------------------------- nothing is out of reach

/** Settings of the home whose row has another name, or that have their place elsewhere. */
const HOME_AT: Record<string, string> = {
  styles_custom: "styles",
  start_saved_view: "views",
  rain_warning: "rain_entity",
  outage_entity: "outage_entity",
  halloween: "halloween.ghost",
  season_dates: "ext:holidays",
  season_rules: "ext:holidays",
  winter: "winter.roof_lights",
  surroundings_y: "surroundings",
  home_flat: "flat",
  mods: "ext:modules",
  alarm: "alarm_map",
  roof: "editor:roof",
  vacuum_maps: "editor:vacuum",
  person_dots: "person_dots",
};
/** Not something a person sets (`theme_styles`: the Sample Home's own pair; a person picks a style on the screen, #869). */
const NO_SETTING = new Set(["window_glow", "alert_snoozed", "area_import", "unplaced_hidden", "theme_styles"]);

test("every setting the plan of a home stores has a row or a place", () => {
  const src = readFileSync(new URL("../model.ts", import.meta.url), "utf8");
  const body = src.slice(src.indexOf("export interface BuildingSettings {"));
  const keys = [...body.slice(0, body.indexOf("\n}")).matchAll(/^  ([a-z_0-9]+)\??:/gm)].map((m) => m[1]!);
  assert.ok(keys.length > 60);
  const places = new Set([...SETTINGS.map((s) => s.id), ...EXTENSION_ENTRIES.map((e) => `${e.at ?? "ext"}:${e.anchor}`)]);
  for (const [k, at] of Object.entries(HOME_AT)) assert.ok(keys.includes(k) && places.has(at), `${k}: ${at}`);
  const lost = keys.filter((k) => !NO_SETTING.has(k) && !HOME_AT[k] && !places.has(k) && !SETTINGS.some((s) => s.id.startsWith(`${k}.`)));
  assert.deepEqual(lost, [], "a new setting needs a row in Settings, or a line here that says where it is set");
});

/** What a browser keeps that is no setting (where a window stands, what is folded, a draft), or is set where it is used (the editor's own switches; `cards_always` and `tv_hidden` on the page "card_when" leads to). */
const DEVICE_AT = new Set(
  "add camera_wall_dock camera_wall_rect card_sizes card_walls cards_always changes editor3d editorNames editorSplit energy_fold example flow_unset_seen fromPin hhFolded hintOff itemFolds lab legendMin living mapStart mic module_full projection sideMin sidePinned sideWidth slow_device snap solarDim style_override template_preview template_screen thumbs_compact toolRecent tv_hidden unsaved wall3d wallRecent walls3d wallsOpen warningsAside winter_last_snow".split(" "),
);

test("every choice a device keeps has a row, or is known to be none", () => {
  const files = (dir: URL): URL[] => readdirSync(dir, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? files(new URL(`${f.name}/`, dir)) : /\.ts$/.test(f.name) && !/\.(test|fixture)\.ts$/.test(f.name) ? [new URL(f.name, dir)] : []));
  const rows = new Set(deviceKeys());
  const found = new Set<string>();
  for (const f of files(new URL("../", import.meta.url))) {
    const s = readFileSync(f, "utf8");
    for (const m of s.matchAll(/["'`]home3d\.([a-zA-Z][a-zA-Z0-9_]*)["'`]/g)) found.add(m[1]!);
    for (const m of s.matchAll(/(?:[gs]etPref|[pP]refs\.(?:get|set))\(\s*["'`]([a-zA-Z][a-zA-Z0-9_]*)/g)) found.add(m[1]!);
  }
  assert.deepEqual([...found].filter((k) => !rows.has(k) && !DEVICE_AT.has(k)).sort(), [], "a new choice needs a row in Settings, or a word here");
});
