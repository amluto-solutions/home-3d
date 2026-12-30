// Parts of the panel and the card that are chunks of their own (#245, lazy-part.ts): Home Assistant loads the main bundle
// on every page, and these show only after a tap (the room panel) or only to editors (the home switcher).

import { lateTextsReady } from "./i18n-core.ts";
import { once } from "./lazy-part.ts";

/** The room panel (<h3d-room-panel>): it loads with the 3D view (loadView), so a tapped room rarely waits. */
export const loadRoomPanel = once(() => import("./components/room-panel.ts"));
/** "Recent changes" in More (<h3d-recent-changes>, #835): loaded the first time the page opens. */
export const loadRecentChanges = once(() => import("./components/recent-changes.ts"));
/** The home switcher (<h3d-home-switcher>) in the panel's header, for editors. */
export const loadHomeSwitcher = once(() => import("./components/home-switcher.ts"));
/** The list every <select> opens (<h3d-choice-list>, #827, select-list.ts): loaded when one is first pressed. */
export const loadChoiceList = once(() => import("./components/choice-list.ts"));
/** "What shows" (<h3d-view-panel>, #824), a page of the menu: loaded when it is opened. */
export const loadViewPanel = once(() => import("./components/view-panel.ts"));
/** A camera's live picture beside the mouse (<h3d-device-popup>, #284); loaded the first time the mouse rests on one. */
export const loadDevicePopup = once(() => import("./components/device-popup.ts"));
/** The line of the open room (<h3d-room-strip>, #803): its name, ✕, scenes and quiet devices; loaded with the 3D view. */
export const loadRoomStrip = once(() => import("./components/room-strip.ts"));
/** "Choose what shows" (<h3d-room-choose>, #802): Auto, Always or Never for the icons of the open room. */
export const loadRoomChoose = once(() => import("./components/room-choose.ts"));
/** The list of the floating cards (<h3d-cards-menu>, #671): loaded the first time the Cards button opens it. */
export const loadCardsMenu = once(() => import("./components/cards-menu.ts"));
/** The 3D view's zoom and pan buttons (<h3d-view-nav>, #297): loaded when the stage first draws them. */
export const loadViewNav = once(() => import("./components/view-nav.ts"));
/** The search field and its results (<h3d-find>, #305) of a card: loaded the first time the search opens. */
export const loadFind = once(() => import("./components/find.ts"));
/** The sheet of a device (<h3d-device-sheet>, #809): its controls; loaded the first time one opens. */
export const loadDeviceSheet = once(() => import("./components/device-sheet.ts"));
/** The card's floor tabs (<h3d-floor-tabs>, #548): loaded when a card shows tabs in place of the floor pictures. */
export const loadFloorTabs = once(() => import("./components/floor-tabs.ts"));
/** The power flow (<h3d-flow-key>, <h3d-flow-layer>, #871) with its cables and labels: loaded when it is switched on. `flowKit`: its code, once it is here. */
export let flowKit: typeof import("./flow-kit.ts") | null = null;
export const loadFlow = once(async () => void ([flowKit] = await Promise.all([import("./flow-kit.ts"), import("./components/flow-layer.ts")])));
/** The colour scale of the floors (<h3d-heat-scale>, #822): loaded with the first coloured floor. */
export const loadHeatScale = once(() => import("./components/heat-scale.ts"));
/** The weather tile by the clock (<h3d-weather-tile>, #333): loaded when the option is on and the clock shows. */
export const loadWeatherTile = once(() => import("./components/weather-tile.ts"));
/** The page "Weather" (<h3d-weather-page>, #846): loaded with the first tap on the weather (weather-open.ts). */
export const loadWeatherPage = once(() => import("./components/weather-page.ts"));
/** The shared colour field (<h3d-colour-field>, #403): the View panel's accent and the card editor's; loaded with either. */
export const loadColourField = once(() => import("./components/colour-field.ts"));
/** The styles dialog (<h3d-styles-dialog>, #441): every style as a tile, the house in the chosen one, own styles; loaded when the View panel's Styles button is pressed. */
export const loadStylesDialog = once(() => import("./components/styles-dialog.ts"));
/** The page of the editor's 3D view in a window of its own (<h3d-mirror-page>, #643): loaded only in that window. */
export const loadMirrorPage = once(() => import("./components/mirror-page.ts"));
/** A card's phone view (<h3d-phone-shell>, #493): its bar, the list "What's going on?" and the house check; loaded when it is on. */
export const loadPhoneShell = once(() => import("./components/phone-shell.ts"));
/** The view bar (<h3d-view-bar>, #754) at the foot of the panel's 3D view: the floors, the rooms, the state of the house; loaded with the view. */
export const loadViewBar = once(() => import("./components/view-bar.ts"));
/** The words of a wall at rest (<h3d-rest-view>, #815): loaded when a screen comes to rest for the first time. */
export const loadRestView = once(() => import("./components/rest-view.ts"));
/** The tiles of a phone's first screen (<h3d-home-tiles>, #813), with what a home gets on them. */
export const loadHomeTiles = once(() => import("./components/home-tiles.ts"));
/** The list of the home switcher (<h3d-home-list>): loaded when its button is first pointed at or pressed. */
export const loadHomeList = once(() => import("./components/home-list.ts"));
/** The parts of the view a tile can switch (view-parts.ts, #880): loaded for a home that has such a tile. `viewKit`: its code, once it is here. */
export let viewKit: typeof import("./view-parts.ts") | null = null;
export const loadViewParts = once(async () => void (viewKit = await import("./view-parts.ts")));
/** The page that arranges the tiles of the first screen (<h3d-tile-editor>, #860). First the texts only it shows: its code makes the page draw itself at once. */
export const loadTileEditor = once(() => lateTextsReady().then(() => import("./components/tile-editor.ts")));
/** The column of rooms beside the view bar's line (<h3d-room-column>, #813): only a wide window with a mouse draws it. */
export const loadRoomColumn = once(() => import("./components/room-column.ts"));
/** The view bar's panel "More" (<h3d-view-more>): loaded when it is first opened or pointed at. */
export const loadViewMore = once(() => import("./components/view-more.ts"));
/** What is wrong (<h3d-alert-row>, <h3d-draw-failed>, #811): loaded with the first warning, a lost connection or a house that cannot be drawn. */
export const loadTrouble = once(() => import("./components/trouble.ts"));
/** The sheet about the house's power (<h3d-energy-sheet>, #810): loaded when the energy values are first tapped. */
export const loadEnergySheet = once(() => import("./components/energy-sheet.ts"));
/** "Add these 4" (#814): the adding of the packs that left Home 3D and its message; loaded with the first press. `leftPart`: its code, once it is here. */
export let leftPart: typeof import("./packs-left-add.ts") | null = null;
export const loadLeftPart = once(() => import("./packs-left-add.ts").then((m) => void (leftPart = m)));
