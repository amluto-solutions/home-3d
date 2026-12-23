// Parts of the editor that its first paint does not need are one chunk of their own (#245, build.mjs splits the editor
// bundle, lazy-part.ts): the furniture library, the rack sheet, the Extensions page and the settings pickers (time of
// day, the searchable user list). One chunk, not one each: every chunk adds shared chunks the editor's first open has
// to fetch, and on a slow link each extra file is another wait. The editor draws a tag at once and starts loading the
// chunk; once the editor has drawn and the page is idle it loads anyway, so a panel that needs a part rarely waits.

import { css, html, LitElement, nothing, svg } from "lit";
import { once } from "../../lazy-part.ts";
import type { Fp3dEditor } from "../editor.ts";
import { defineElement } from "../../define.ts";
import { uiIcon } from "../../ui-icons.ts";
import { touchWording } from "../../editor-hint.ts";
import { fold, howKey, recentCards, RECENT_KEY, searchCards, useCard } from "../../tool-cards.ts";

export { need } from "../../lazy-part.ts";
const loadParts = once(() => import("./lazy-parts.ts"));
export const loadLibrary = loadParts;
export const loadRackSheet = loadParts;
export const loadMultiSelect = loadParts;
export const loadTimeField = loadParts;
/** The Extensions page (fp3d-extensions), drawn by the panel once the editor bundle and this chunk are there. */
export const loadExtensions = loadParts;
/** The item picker (#293): a chunk of its own, as only an open Item field draws it. */
export const loadItemPicker = once(() => import("../item-picker.ts"));
/** The "Show and hide" rules (#539): a chunk of its own, drawn when an item's visibility, a device or the solar card settings open. */
let rulesPart: typeof import("./show-rules.ts") | null = null;
export const loadShowRules = once(() => import("./show-rules.ts").then((m) => void (rulesPart = m)));
/** The rules chunk once it is there (null: still loading; loadShowRules starts it). */
export const rulesChunk = () => rulesPart;
/** The TV's section (#764): a chunk of its own, drawn when a TV is chosen. */
let tvPart: typeof import("./tv-links.ts") | null = null;
export const loadTvLinks = once(() => import("./tv-links.ts").then((m) => void (tvPart = m)));
export const tvChunk = () => tvPart;
/** The icon picker (#327): a chunk of its own, drawn by every icon field. */
export const loadIconPicker = once(() => import("./icon-picker.ts"));
/** The Library's Browse tab (#336): a chunk of its own, as only an editor who opens the tab draws it. */
export const loadPackBrowser = once(() => import("../pack-browser.ts"));
/** The preview of one or several packs with tick boxes (#724): a chunk of its own, for a set and for an install link. */
export const loadPackAdder = once(() => import("../pack-adder.ts"));
/** The items of a pack with tick boxes (#777), in a preview and for an installed pack: loaded when one of them shows. */
export const loadItemTicks = once(() => import("../item-ticks.ts"));
/** "Add all" and "Choose items" of an installed pack (#777): a chunk of its own, for packs that did not come with Home 3D. */
export const loadPackChoice = once(() => import("../pack-choice.ts"));
/** A pet's panel (#337: its routine and triggers): a chunk of its own, as only an open pet draws it. */
export const loadPetPanel = once(() => import("../pet-panel.ts"));
/** "Start with the map" (#465): the note on an empty ground floor, a chunk of its own, drawn only for an admin there. */
export const loadMapStart = once(() => import("../map-start.ts"));
/** "Import a plan …" (#615): the dialog and the converters of other programs' files, a chunk of their own, loaded when the dialog opens. */
export const loadPlanImport = once(() => import("../plan-import.ts"));
/** The line about an AI agent's waiting plan (#696): a chunk of its own, drawn only with a server that knows agents. */
export const loadAgentLine = once(() => import("./agent-line.ts"));
/** "Find the rooms" in the template picture (#716): a chunk of its own, loaded when the button is pressed. */
export const loadFindRooms = (ed: Fp3dEditor) => import("./find-rooms.ts").then((m) => m.startFindRooms(ed));
/** Robot vacuum maps (#350): the floor's section and the alignment over the plan, a chunk of their own. */
export const loadVacuumPanel = once(() => import("../vacuum-panel.ts"));
/** The phone editor's bottom bar and More (#250): a chunk of its own, as only phone-wide screens draw it. */
export const loadPhoneBar = once(() => import("./phone-bar.ts").then((m) => m.definePhoneBar({ LitElement, html, css, nothing, uiIcon, defineElement })));
/** The Build and Outside panels (#402): a chunk of their own that borrows Lit and the card functions (tool-panel.ts). */
export const loadToolPanel = once(() =>
  import("../tool-panel.ts").then((m) => m.defineToolPanel({ LitElement, html, svg, css, nothing, defineElement, touchWording, cards: { fold, howKey, recentCards, RECENT_KEY, searchCards, useCard } })),
);

let preloaded = false;

/** Loads the lazy parts once the page is idle after the editor's first paint (Safari has no requestIdleCallback). */
export function preloadParts(): void {
  if (preloaded) return;
  preloaded = true;
  const all = () => {
    void loadParts().catch(() => (preloaded = false));
    void loadToolPanel().catch(() => undefined);
  };
  if (typeof requestIdleCallback === "function") requestIdleCallback(all, { timeout: 3000 });
  else setTimeout(all, 1000);
}
