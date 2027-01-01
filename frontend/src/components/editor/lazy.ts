// Parts of the editor that its first paint does not need are one chunk of their own (#245, build.mjs splits the editor
// bundle, lazy-part.ts): the furniture library, the rack sheet, the Extensions page and the settings pickers (time of
// day, the searchable user list). One chunk, not one each: every chunk adds shared chunks the editor's first open has
// to fetch, and on a slow link each extra file is another wait. The editor draws a tag at once and starts loading the
// chunk; once the editor has drawn and the page is idle it loads anyway, so a panel that needs a part rarely waits.

import { css, html, LitElement, nothing, render, svg } from "lit";
import { once } from "../../lazy-part.ts";
import type { Fp3dEditor } from "../editor.ts";
import type { HeldView } from "./held-view.ts";
import { defineElement } from "../../define.ts";
import { uiIcon } from "../../ui-icons.ts";
import { kindOf } from "../../devices.ts";
import { iconPath } from "../../icons.ts";
import { furnitureSymbol } from "../furniture2d.ts";
import { touchWording } from "../../editor-hint.ts";
import { fold, howKey, recentCards, RECENT_KEY, searchCards, useCard } from "../../tool-cards.ts";

export { need } from "../../lazy-part.ts";
let helpDraw: typeof import("./help-view.ts").helpView | null = null;
const loadParts = once(() => import("./lazy-parts.ts").then((m) => void (helpDraw = m.helpView)));
/** The '?' help, once the chunk is there (drawn then). */
export function drawHelp(ed: Fp3dEditor) {
  if (!helpDraw) void loadParts().then(() => ed.requestUpdate(), () => undefined);
  return helpDraw?.(ed);
}
export const loadLibrary = loadParts;
export const loadRackSheet = loadParts;
export const loadMultiSelect = loadParts;
export const loadTimeField = loadParts;
/** The Extensions page (h3d-extensions), drawn by the panel once the editor bundle and this chunk are there. */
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
/** "This floor is inside the roof" (public issue 12): a chunk of its own, drawn when a floor's details are open. */
let atticPart: typeof import("./attic-form.ts") | null = null;
export const loadAttic = once(() => import("./attic-form.ts").then((m) => void (atticPart = m)));
export const atticChunk = () => atticPart;
/** The plan check and the warning sensors chosen by hand (#817): a chunk of its own, drawn in Settings only. */
let faultsPart: typeof import("./plan-faults-form.ts") | null = null;
export const loadPlanFaults = once(() => import("./plan-faults-form.ts").then((m) => void (faultsPart = m)));
export const faultsChunk = () => faultsPart;
/** The energy tool's boards and circuits (#871): a chunk of its own, drawn when the tool or a consumer unit is open. */
let boardsPart: typeof import("./boards-form.ts") | null = null;
export const loadBoards = once(() => import("./boards-form.ts").then((m) => void (boardsPart = m)));
export const boardsChunk = () => boardsPart;
/** What only the Settings page shows of the editor (topic-parts.ts): a chunk of its own. */
let topicParts: typeof import("./topic-parts.ts") | null = null;
export const loadTopics = once(() => import("./topic-parts.ts").then((m) => void (topicParts = m)));
export const topicsChunk = () => topicParts;
/** The icon picker (#327): a chunk of its own, drawn by every icon field. */
export const loadIconPicker = once(() => import("./icon-picker.ts"));
/** The Library's Browse tab (#336): a chunk of its own, as only an editor who opens the tab draws it. */
export const loadPackBrowser = once(() => import("../pack-browser.ts"));
/** The same on a page of its own over whatever is open (#818): drawn by the panel for every "open-packs". */
export const loadPacksPage = once(() => Promise.all([loadPackBrowser(), import("../packs-page.ts")]));
/** The preview of one or several packs with tick boxes (#724): a chunk of its own, for a set and for an install link. */
export const loadPackAdder = once(() => import("../pack-adder.ts"));
/** The items of a pack with tick boxes (#777), in a preview and for an installed pack: loaded when one of them shows. */
export const loadItemTicks = once(() => import("../item-ticks.ts"));
/** "Add all" and "Choose items" of an installed pack (#777): a chunk of its own, for packs that did not come with Home 3D. */
export const loadPackChoice = once(() => import("../pack-choice.ts"));
/** The parts of the Extensions page that show when they are opened (#818), each a chunk of its own: a pack from a file or an
 * address with its preview, the pets, and the holidays with their dates (#287; its row says which one is on). */
export const loadPackImport = once(() => import("../ext-import.ts"));
let petsPart: typeof import("../ext-pets.ts") | null = null;
export const loadPets = once(() => import("../ext-pets.ts").then((m) => void (petsPart = m)));
export const petsChunk = () => petsPart;
let seasonsPart: typeof import("../season-dates.ts") | null = null;
export const loadSeasons = once(() => import("../season-dates.ts").then((m) => void (seasonsPart = m)));
export const seasonsChunk = () => seasonsPart;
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
/** What a finger holds, drawn over the plan (#834): a chunk of its own, loaded with the other lazy parts so that the first drag has it. */
let heldPart: HeldView | null = null;
export const loadHeldView = once(() => import("./held-view.ts").then((m) => void (heldPart = m.makeHeldView({ svg, render, nothing, furnitureSymbol, deviceIcon: (id) => iconPath(kindOf(id)!) }))));
export const heldView = () => heldPart;

/** Blinds, curtains and shutters that fit their window, and things on the outside of a wall: a chunk of its own, loaded at once with the editor. */
let coverPart: typeof import("../../geometry/cover-fit.ts") | null = null;
export const loadCoverKit = once(() => import("../../geometry/cover-fit.ts").then((m) => void (coverPart = m)));
export const coverKit = () => coverPart;

/** The editor's hands in the 3D house (#907): a chunk of its own, loaded with the first 3D pane. */
let housePart: typeof import("../editor3d/house.ts") | null = null;
export const loadHouse = once(() => import("../editor3d/house.ts").then((m) => void (housePart = m)));
export const houseChunk = () => housePart;

let preloaded = false;

/** Loads the lazy parts once the page is idle after the editor's first paint (Safari has no requestIdleCallback). */
export function preloadParts(): void {
  if (preloaded) return;
  preloaded = true;
  void loadCoverKit().catch(() => undefined);
  const all = () => {
    void loadParts().catch(() => (preloaded = false));
    void loadToolPanel().catch(() => undefined);
    void loadHeldView().catch(() => undefined);
  };
  if (typeof requestIdleCallback === "function") requestIdleCallback(all, { timeout: 3000 });
  else setTimeout(all, 1000);
}
