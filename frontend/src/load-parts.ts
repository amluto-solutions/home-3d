// Parts of the panel and the card that are chunks of their own (#245, lazy-part.ts): Home Assistant loads the main bundle
// on every page, and these show only after a tap (the room panel) or only to editors (the home switcher).

import { once } from "./lazy-part.ts";

/** The room panel (<fp3d-room-panel>): it loads with the 3D view (loadView), so a tapped room rarely waits. */
export const loadRoomPanel = once(() => import("./components/room-panel.ts"));
/** The home switcher (<fp3d-home-switcher>) in the panel's header, for editors. */
export const loadHomeSwitcher = once(() => import("./components/home-switcher.ts"));
/** The View panel (<fp3d-view-panel>, #247) on the 3D view: loaded when the View button is first pointed at or pressed. */
export const loadViewPanel = once(() => import("./components/view-panel.ts"));
/** The device popup (<fp3d-device-popup>, #272 #271 #284): a light's, a robot vacuum's or a camera's card; loaded the first time one opens. */
export const loadDevicePopup = once(() => import("./components/device-popup.ts"));
/** The list of the floating cards (<fp3d-cards-menu>, #671): loaded the first time the Cards button opens it. */
export const loadCardsMenu = once(() => import("./components/cards-menu.ts"));
/** The 3D view's zoom and pan buttons (<fp3d-view-nav>, #297): loaded when the stage first draws them. */
export const loadViewNav = once(() => import("./components/view-nav.ts"));
/** The search field and its results (<fp3d-find>, #305) of a card: loaded the first time the search opens. */
export const loadFind = once(() => import("./components/find.ts"));
/** The quick menu (<fp3d-quick-menu>): a device's controls; loaded the first time one opens. */
export const loadQuickMenu = once(() => import("./components/quick-menu.ts"));
/** The card's floor tabs (<fp3d-floor-tabs>, #548): loaded when a card shows tabs in place of the floor pictures. */
export const loadFloorTabs = once(() => import("./components/floor-tabs.ts"));
/** The weather tile by the clock (<fp3d-weather-tile>, #333): loaded when the option is on and the clock shows. */
export const loadWeatherTile = once(() => import("./components/weather-tile.ts"));
/** Today's forecast under the weather tile (<fp3d-weather-forecast>, #333): loaded the first time the tile is tapped. */
export const loadWeatherForecast = once(() => import("./components/weather-forecast.ts"));
/** The shared colour field (<fp3d-colour-field>, #403): the View panel's accent and the card editor's; loaded with either. */
export const loadColourField = once(() => import("./components/colour-field.ts"));
/** The styles dialog (<fp3d-styles-dialog>, #441): every style as a tile, the house in the chosen one, own styles; loaded when the View panel's Styles button is pressed. */
export const loadStylesDialog = once(() => import("./components/styles-dialog.ts"));
/** The page of the editor's 3D view in a window of its own (<fp3d-mirror-page>, #643): loaded only in that window. */
export const loadMirrorPage = once(() => import("./components/mirror-page.ts"));
/** A card's phone view (<fp3d-phone-shell>, #493): its bar, the list "What's going on?" and the house check; loaded when it is on. */
export const loadPhoneShell = once(() => import("./components/phone-shell.ts"));
/** The view bar (<fp3d-view-bar>, #754) at the foot of the panel's 3D view: the floors, the rooms, the state of the house; loaded with the view. */
export const loadViewBar = once(() => import("./components/view-bar.ts"));
/** The view bar's panel "More" (<fp3d-view-more>): loaded when it is first opened or pointed at. */
export const loadViewMore = once(() => import("./components/view-more.ts"));
