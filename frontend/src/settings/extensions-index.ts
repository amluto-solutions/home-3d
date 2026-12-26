// What lives on the Extensions tab, for the Settings search (#302): its cards and their main rows, each with the
// words people type for it, in the style of search-words.ts, and since #862 the places in the editor and in the menu of the 3D view. A hit opens the tab at its anchor (`data-ext` there:
// components/extensions.ts, season-dates.ts, which open the row it is in: ext-rows.ts). English words only, 3 to 15 per entry. Part of the search-words chunk, so
// the Settings page's first open stays in its budget.

import type { html as Html, TemplateResult } from "lit";

export interface ExtensionEntry {
  /** The text keys of the name, joined with " · " ("Holidays · Dates"). */
  label: string[];
  /** The card or row on the Extensions tab (`data-ext`). */
  anchor: string;
  words: readonly string[];
  /** Not on the Extensions tab: in the editor (`anchor`: a tool, or the kind of thing to select) or over the 3D view (`anchor`: what its menu calls it) (#862). */
  at?: "editor" | "view";
}

/** The holidays (season-ids.ts lists the same; the test checks they agree): a copy here keeps this chunk free of imports, so it adds no shared chunk to the Settings page's first open. */
export const HOLIDAYS = ["nye", "new_year", "chinese_new_year", "christmas_eve", "christmas", "boxing_day", "twixmas", "advent", "bonfire", "remembrance", "valentines", "pancake_day", "mothers_day", "easter", "fathers_day", "halloween"];

const DATES = ["dates", "date", "days", "when", "start", "end"];

export const EXTENSION_ENTRIES: readonly ExtensionEntry[] = [
  // the group of the extras
  { label: ["fun_title"], anchor: "fun", words: ["extras", "fun", "novelty", "bonus", "optional", "built-in"] },
  // holidays, each with its dates (#287)
  { label: ["fun_name_seasons"], anchor: "holidays", words: ["holiday", "holidays", "festive", "seasonal", "celebration", "occasions", "decorations"] },
  { label: ["fun_name_seasons", "season_dates"], anchor: "holidays", words: ["holiday", "calendar", ...DATES] },
  ...HOLIDAYS.map((id): ExtensionEntry => ({ label: [`season_name_${id}`, "season_dates"], anchor: `season:${id}`, words: ["holiday", ...DATES] })),
  // pets: the card's own fields (the switch and the list are settings of their own: registry.ts)
  { label: ["fun_name_pets", "pet_add"], anchor: "pets", words: ["pet", "new", "animal", "cat", "dog", "rabbit"] },
  { label: ["fun_name_pets", "pet_name"], anchor: "pets", words: ["pet", "called", "title", "label", "animal"] },
  { label: ["fun_name_pets", "pet_kind"], anchor: "pets", words: ["pet", "cat", "dog", "rabbit", "species", "type"] },
  { label: ["fun_name_pets", "pet_breed"], anchor: "pets", words: ["pet", "dog", "labrador", "terrier", "type"] },
  { label: ["fun_name_pets", "pet_fur"], anchor: "pets", words: ["pet", "coat", "colour", "color", "hair", "tabby"] },
  { label: ["fun_name_pets", "pet_eyes"], anchor: "pets", words: ["pet", "colour", "color", "blue", "green", "pupils"] },
  { label: ["fun_name_pets", "pet_floor"], anchor: "pets", words: ["pet", "level", "storey", "lives", "upstairs", "downstairs"] },
  { label: ["fun_name_pets", "pet_mode"], anchor: "pets", words: ["pet", "roaming", "static", "wander", "still", "move"] },
  { label: ["fun_name_pets", "pet_pose"], anchor: "pets", words: ["pet", "sit", "sleep", "lie", "stand", "posture"] },
  // each extension's own settings
  { label: ["ext_module_settings"], anchor: "modules", words: ["extension", "extensions", "module", "addon", "options", "configure"] },
  // your own items
  { label: ["own_items_title"], anchor: "items", words: ["custom", "furniture", "build", "shapes", "editor", "create", "library"] },
  // kits: furniture built to measure (#595)
  { label: ["kit_title"], anchor: "kits", words: ["kit", "stairs", "staircase", "measure", "spiral", "winders", "bespoke", "made", "kitchen", "wardrobe", "cupboard", "bathroom", "shelf"] },
  // pack updates
  { label: ["upd_title"], anchor: "updates", words: ["update", "updates", "release", "version", "upgrade", "outdated"] },
  { label: ["upd_title", "upd_frequency"], anchor: "updates", words: ["update", "how", "often", "daily", "weekly", "schedule", "interval"] },
  { label: ["upd_title", "upd_check_now"], anchor: "updates", words: ["update", "refresh", "look", "new", "releases", "manual"] },
  { label: ["upd_title", "upd_auto"], anchor: "updates", words: ["update", "automatic", "automatically", "placed", "items", "release"] },
  // the packs one added, and a pack from elsewhere
  { label: ["ext_yours"], anchor: "packs", words: ["packs", "library", "items", "installed", "bundled", "catalogue"] },
  { label: ["ext_from", "pack_import"], anchor: "from", words: ["packs", "upload", "file", "zip", "json", "add"] },
  { label: ["ext_from", "pack_import_folder"], anchor: "from", words: ["packs", "upload", "directory", "folder", "add"] },
  { label: ["ext_from", "pack_install_url"], anchor: "from", words: ["packs", "github", "download", "link", "url", "repository"] },
  // styles and languages from others, and one's own as a pack (#861)
  { label: ["more_style"], anchor: "styles", words: ["style", "packs", "get", "install", "import", "theme", "download"] },
  { label: ["mp_share_styles"], anchor: "make", words: ["style", "own", "publish", "export", "theme"] },
  { label: ["more_language"], anchor: "languages", words: ["language", "packs", "get", "install", "import", "translation", "download"] },
  { label: ["mp_start_language"], anchor: "make", words: ["language", "translate", "translation", "own", "new"] },
  { label: ["mp_check"], anchor: "make", words: ["packs", "test", "try", "validate", "own"] },
  { label: ["ext_more"], anchor: "more", words: ["furniture", "items", "packs", "library", "catalogue", "install", "import", "download", "sofa", "website", "free"] },
  // language packs
  { label: ["languages"], anchor: "languages", words: ["language", "translation", "translations", "locale", "text", "english"] },
  // what is drawn and set in the editor (#862)
  { at: "editor", label: ["tool_room"], anchor: "rect", words: ["rooms", "draw", "add", "plan", "floorplan", "area"] },
  { at: "editor", label: ["tool_wall"], anchor: "wall", words: ["walls", "draw", "partition", "plan"] },
  { at: "editor", label: ["tool_opening"], anchor: "opening", words: ["door", "window", "garage", "gate", "skylight", "contact", "lock"] },
  { at: "editor", label: ["tool_roof"], anchor: "roof", words: ["roof", "tiles", "pitch", "gable", "dormer", "chimney", "skylight", "colour", "color"] },
  { at: "editor", label: ["solar_fields"], anchor: "energy", words: ["solar", "panels", "pv", "photovoltaic", "roof", "strings"] },
  { at: "editor", label: ["tool_group_outside"], anchor: "outdoor", words: ["garden", "lawn", "terrace", "patio", "driveway", "fence", "hedge", "balcony", "pergola"] },
  { at: "editor", label: ["tool_pool"], anchor: "pool", words: ["swimming", "water", "pump"] },
  { at: "editor", label: ["tool_furniture"], anchor: "furniture", words: ["devices", "lights", "lamps", "sensors", "sofa", "place", "add", "camera", "car", "library"] },
  { at: "editor", label: ["tv_view"], anchor: "tv", words: ["television", "telly", "remote", "media", "player", "screen", "plex", "jellyfin", "chromecast"] },
  { at: "editor", label: ["st_vacuum_maps"], anchor: "vacuum", words: ["vacuum", "robot", "hoover", "roborock", "map", "cleaner"] },
  // what the 3D view's menu does
  { at: "view", label: ["share_btn"], anchor: "share", words: ["picture", "screenshot", "photo", "image", "poster", "export", "send"] },
  { at: "view", label: ["walk_title"], anchor: "walk", words: ["first-person", "inside", "tour", "stroll", "game"] },
  { at: "view", label: ["tt_chip"], anchor: "tt", words: ["history", "past", "replay", "yesterday", "timeline", "playback"] },
  { at: "view", label: ["bar_hide"], anchor: "clean", words: ["fullscreen", "full", "screen", "clean", "buttons", "bars", "menu"] },
];

/** What each group outside Settings is called. */
export const PLACE_NAMES: Readonly<Record<string, string>> = { "": "ext_tab", editor: "editor", view: "st_sec_view3d" };

/** An entry's name as shown. */
export const extensionLabel = (e: ExtensionEntry, text: (key: string) => string): string => e.label.map(text).join(" \u00b7 ");

/** The card of hits of one place outside Settings (#302): `first` is the index of its first row for the arrow keys. */
export function extensionHits(hits: ExtensionEntry[], h: { html: typeof Html; first: number; cursor: number; tr: (key: string) => string; icon: TemplateResult; open: (e: ExtensionEntry | null) => void }): TemplateResult {
  const html = h.html;
  const where = h.tr(PLACE_NAMES[hits[0]?.at ?? ""]!);
  return html`<section class="st-card">
    <h3>${hits[0]?.at ? html`<span class="st-link st-where">${h.icon} ${where}</span>` : html`<button class="st-link" @click=${() => h.open(null)}>${h.icon} ${where} ›</button>`}</h3>
    ${hits.map((e, n) => {
      const at = h.first + n;
      return html`<div class="st-row st-nohint st-k-action ${at === h.cursor ? "st-hit st-active" : ""}" id="st-hit-${at}" data-ext-hit=${e.anchor}>
        <div class="st-lbl"><span class="st-name">${extensionLabel(e, h.tr)}</span></div>
        <div class="st-ctl"><button class="fp3d-btn" @click=${() => h.open(e)}>${where} ›</button></div>
      </div>`;
    })}
  </section>`;
}
