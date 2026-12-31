// Sidebar page: 3D view and editor.

import { shownFloor } from "./shown-floor.ts";
import { defineElement } from "./define.ts";
import { formatImperial, lengthUnit, parseLength, unitLabel } from "./units.ts";
import { css, html, LitElement, nothing, unsafeCSS, type PropertyValues, type TemplateResult } from "lit";
import { keyed } from "lit/directives/keyed.js";
import { uiIcon } from "./ui-icons.ts";
import { COMPACT_MAX_PX, linkedRoom, onPhone, PHONE_MEDIA, phoneLink, SHORT_MEDIA } from "./phone.ts";
import { BuildingController, type PlanChange } from "./building-controller.ts";
import { loadEditor, loadExtensionsPage, loadPacksPage } from "./load-editor.ts";
import { loadSettings } from "./load-settings.ts";
import { extensionAnchor } from "./settings/extension-anchor.ts";
import { loadLocate } from "./load-locate.ts";
import { loadView, readyView } from "./load-view.ts";
import { preload3d } from "./load3d.ts";
import type { BarContext, BarSheet, BarView, Covered, Fp3dViewBar } from "./components/view-bar.ts";
import type { TilesSave } from "./components/tile-editor.ts";
import { leftPart, loadHomeSwitcher, loadLeftPart, loadMirrorPage, loadRestView, loadRoomPanel, loadStylesDialog, loadViewBar } from "./load-parts.ts";
import { need } from "./lazy-part.ts";
import { keyFor } from "./key-for.ts";
import { devicePrefs, setPrefQuietly } from "./device-prefs.ts";
import { PREFS_EVENT } from "./change-note.ts";
import { mirrorId } from "./mirror-link.ts";
import type { PacksAsk } from "./pack-kinds.ts";
import { styleName } from "./style-names.ts";
import { quietTaps } from "./tap-outside.ts";
import { setTimeFormat } from "./time-format.ts";
import { formatDateTime, timeStyleOf } from "./time-text.ts";
import { fillText, formatNumber, languageOffer, languageReady, loadLanguage, markLanguage, setChosenLanguage, translate, uiLanguage, type I18nKey, type LanguageOffer } from "./i18n.ts";
import type { EditorAt } from "./editor-at.ts";
import type { Building, StartView } from "./model.ts";
import type { SavedView } from "./saved-views.ts";
import type { SearchItem } from "./search.ts";
import type { NowInput, NowTarget } from "./now.ts";
import { barLevel, roomGroups, type RoomGroup } from "./room-groups.ts";
import { controls, tokens } from "./styles.ts";
import type { RoomTv } from "./components/room-panel.ts";
import type { HomeAssistant } from "./types.ts";
import type { MarkerMode } from "./components/view3d.ts";
import { heatModeOf, type HeatMode } from "./heat-modes.ts";
import { homeHeat } from "./home-heat.ts";
import { HEALTH_BATTERY_KEY, HEALTH_KEY, HEALTH_MINUTES_KEY, healthBattery, healthMinutes } from "./health-pref.ts";
import { MESH_KEY, meshAllowed } from "./mesh-pref.ts";
import { ALARM_KEY } from "./alarm-pref.ts";
import { lookOf, type Look } from "./themes.ts";
import { zoomLateOf } from "./zoom-pref.ts";
import { contrastChrome, lightChrome } from "./scheme.ts";
import { accentVars, shownAccent, shownLook, shownStyle } from "./ha-theme.ts";
import type { CustomStyle } from "./looks.ts";
import type { StylePlan } from "./looks.ts";
import { keepInRoom, snapToWall } from "./geometry/snap.ts";
import { furnitureName } from "./furniture-names.ts";
import { defaultHeight, entityName, kindOf } from "./devices.ts";
import { HouseLeft, roomClosed, roomNamed, roomOpened, roomTapped, type RoomPlace, type RoomTap } from "./room-tap.ts";
import { asksFirst } from "./room-asks.ts";
import { canLift, startFloorOf, zonesOf, type LampMount } from "./model.ts";
import { itemKind } from "./item-kind.ts";
import { mountBase } from "./packs.ts";
import { labOn } from "./features.ts";
import { mountLocateLab } from "./locate-lab.ts";
import { directorOnHere } from "./director.ts";
import { loadVoice, micProbeDone, screenName, voiceOnHere } from "./load-voice.ts";
import type { ClockPos } from "./card-config.ts";
import { clockLookOf, type ClockLook } from "./clock.ts";
import { TimeTravel } from "./load-timetravel.ts";
import { IdleClock, tabletIdleSeconds, tabletMode } from "./kiosk.ts";
import type { RestKit } from "./viewer/rest-pace.ts";
import { REST_WAKERS, RestMode, restPrefs, thisTablet, type RestFacts } from "./rest-state.ts";
import type { SunHeight } from "./sun-path.ts";
import type { HistorySpec } from "./timetravel/types.ts";
import type { FloorStack, Quality, WallMode } from "./viewer/viewer3d.ts";
import { UndoHistory } from "./undo-history.ts";
import { showsDemo, withDemo, DEMO_EVENT } from "./demo.ts";
import { forwardHass, HASS_CHILDREN, HassWatch } from "./hass-watch.ts";
import { HomeFeed } from "./home-feed.ts";
import { loadSampleHome } from "./api.ts";
import { tell } from "./ask.ts";
import { addLinkAfterReload, dropAddLink, takeAddLink } from "./pack-link.ts";
import { guardImport } from "./guard-import.ts";
import { LateLoad, PART_EVENT, type LoadState } from "./late-load.ts";
import { favouriteTypes, packsToAdd } from "./packs-left.ts";
import type { LeftPack, LeftView } from "./packs-left-add.ts";
import { announce, lookAnnouncement, viewChange, type ViewSpot } from "./announce.ts";
import { readRoofOpens, type RoofOpens } from "./roof-opens.ts";
import { savedSolo, saveSolo, soloOn, viewRooms } from "./phone-solo.ts";
import { BackLayers, closeNewest, MENU_EVENT, menuOpen, navFollowAddress, navHost, navPage } from "./back-stack.ts";
import { DISPLAY_HIDDEN_KEY, hiddenText, parseHidden, SHOW_FURNITURE_KEY, type ObjectType } from "./display-pref.ts";

type Mode = "view" | "editor" | "extensions" | "settings";

/** What the bar asks for that is another place: the wall of cameras makes way, Back brings it back (#810). */
const WALL_LEAVERS = ["home", "floor", "room", "plan2d", "walk", "clean", "tt"];

/** "#settings/<section>/<id>" (#139): the Settings page's own address; the page checks the names. */
function settingsAddress(hash: string): { section: string | null; id: string | null } | null {
  const m = /^#settings(?:\/([a-z0-9_]+))?(?:\/([^/?#]+))?\/?$/.exec(hash);
  return m ? { section: m[1] ?? null, id: m[2] ? decodeURIComponent(m[2]) : null } : null;
}

/** The panel's page an address hash names (#322): "" the 3D view, "#editor", "#extensions", "#settings/…"; null: none. */
export function pageOf(hash: string): string | null {
  if (hash === "" || hash === "#") return "";
  if (hash === "#editor" || hash === "#extensions") return hash;
  return settingsAddress(hash) ? hash : null;
}

/** The mode a page shows. */
function modeOf(page: string): Mode {
  return page === "#editor" ? "editor" : page === "#extensions" ? "extensions" : page.startsWith("#settings") ? "settings" : "view";
}

/** What counts as someone using a wall tablet: its idle return waits again (#92). */
/** How long (ms) a notice's buttons wait after it appears before a tap acts (#258). */
export const NOTICE_ARM_MS = 800;
/** Whether a tap at `now` came too soon after the notices appeared at `shownAt` to have been aimed at them (#258). */
export const noticeTapTooSoon = (shownAt: number, now: number): boolean => now - shownAt < NOTICE_ARM_MS;

const TOUCHES = ["pointerdown", "keydown", "wheel"] as const;

/** View preferences belong to the device (a wall tablet wants other settings than a desktop). */
const prefs = devicePrefs;

export class Floorplan3dPanel extends LitElement {
  static properties = {
    hass: { attribute: false },
    narrow: { type: Boolean },
    route: { attribute: false },
    panel: { attribute: false },
    _mode: { state: true },
    _stylesOpen: { state: true },
    _packsAsk: { state: true },
    _extFocus: { state: true },
    _editorReady: { state: true },
    _floorId: { state: true },
    _roomId: { state: true },
    _menuRoom: { state: true },
    _lightsRoom: { state: true },
    _walking: { state: true },
    _wallMode: { state: true },
    _explode: { state: true },
    _plan2d: { state: true },
    _roofOpens: { state: true },
    _haButton: { state: true },
    _quality: { state: true },
    _stats: { state: true },
    _markers: { state: true },
    _pinSize: { state: true },
    _heat: { state: true },
    _theme: { state: true },
    _zoomStyle: { state: true },
    _zoomLate: { state: true },
    _zoomScope: { state: true },
    _clock: { state: true },
    _clockLook: { state: true },
    _furnish: { state: true },
    _selFurniture: { state: true },
    _selDevice: { state: true },
    _floorStack: { state: true },
    _roomNames: { state: true },
    _hidden: { state: true },
    _furnitureOn: { state: true },
    _pulse: { state: true },
    _keepView: { state: true },
    _angleLock: { state: true },
    _windowSpill: { state: true },
    _sunHeight: { state: true },
    _clockWeather: { state: true },
    _navButtons: { state: true },
    _trail: { state: true },
    _cameraWall: { state: true },
    _wallUnder: { state: true },
    _clean: { state: true },
    _solo: { state: true },
    _tilesOn: { state: true },
    _barSheet: { state: true },
    _column: { state: true },
    _floorList: { state: true },
    _noticesHidden: { state: true },
    _accent: { state: true },
    _weather: { state: true },
    _flows: { state: true },
    _holos: { state: true },
    _cards: { state: true },
    _doorPins: { state: true },
    _motionPins: { state: true },
    _vacuumMaps: { state: true },
    _health: { state: true },
    _healthBattery: { state: true },
    _healthMinutes: { state: true },
    _mesh: { state: true },
    _alarm: { state: true },
    _director: { state: true },
    _micProbe: { state: true },
    _voiceHere: { state: true },
    _screen: { state: true },
    _tablet: { state: true },
    _settingsReady: { state: true },
    _addLink: { state: true },
    _settingsAt: { state: true },
  };

  /** Home Assistant as handed in; `hass` reads it through `hassWatch` while rendering (#177, as the editor #130).
   * Elements the render draws get the plain object. */
  private rawHass: HomeAssistant | undefined;
  private readonly hassWatch = new HassWatch({ entityLists: false });
  /** The hass the last render handed the 3D view and the room panel (the demo home's states over the live ones). */
  private shownHass: HomeAssistant | undefined;

  get hass(): HomeAssistant {
    const h = this.rawHass;
    return (h && this.hassWatch.recording ? this.hassWatch.wrap(h) : h) as HomeAssistant;
  }

  set hass(value: HomeAssistant) {
    this.rawHass = value;
  }

  declare narrow: boolean;
  declare route: unknown;
  declare panel: unknown;
  private declare _mode: Mode;
  /** The styles dialog (#441) is open over the 3D view. */
  private declare _stylesOpen: boolean;
  /** "More packs" is open over the page, and what it was opened for (#818). */
  private declare _packsAsk: PacksAsk | null;
  /** The card of the Extensions tab to scroll to and light up (a Settings search hit, #302); null: none. */
  private declare _extFocus: string | null;
  /** The editor bundle is loaded (it is fetched the first time the editor opens). */
  private declare _editorReady: boolean;
  private declare _floorId: string | null;
  private declare _roomId: string | null;
  /** The room whose panel was closed with its X (#354): the room stays selected and in view, only the panel goes. */
  private declare _menuRoom: string | null;
  /** The room whose menu shows only its lights: the icon for many lamps opened it (#802). */
  private declare _lightsRoom: string | null;
  /** A walk is on: the room's panel stays away until it ends. */
  private declare _walking: boolean;
  private declare _wallMode: WallMode;
  private declare _explode: boolean;
  /** The read-only 2D plan (#41) instead of the 3D view; remembered per browser, "?view=2d" in the address opens it. */
  private declare _plan2d: boolean;
  private declare _roofOpens: RoofOpens;
  private declare _haButton: boolean;
  private declare _quality: Quality;
  /** Performance display (per device; also switched on by ?fp3d_stats in the URL). */
  private declare _stats: boolean;
  private declare _markers: MarkerMode;
  /** How large the device symbols are (this device). */
  private declare _pinSize: "small" | "normal" | "large";
  /** The floor colours chosen on this device; null: never chosen, the home decides (home-heat.ts). */
  private declare _heat: HeatMode | null;
  private declare _theme: Look;
  /** The zoom style of this device (#456): the style, how late (0–100), "room" for only the room. */
  private declare _zoomStyle: string;
  private declare _zoomLate: number;
  private declare _zoomScope: string;
  private declare _clock: ClockPos;
  private declare _clockLook: ClockLook;
  private declare _furnish: boolean;
  private declare _selFurniture: string | null;
  private declare _selDevice: string | null;
  /** Floors below an opened floor, and whether room names show (both kept per device). */
  private declare _floorStack: FloorStack;
  private declare _roomNames: boolean;
  /** The kinds of objects this device hides (#268) and its Furniture switch (#269). */
  private declare _hidden: ReadonlySet<ObjectType>;
  private declare _furnitureOn: boolean;
  private declare _pulse: boolean;
  private declare _keepView: boolean;
  /** 3D lock on this device: the angle stays fixed. */
  private declare _angleLock: boolean;
  private declare _windowSpill: boolean;
  private declare _sunHeight: SunHeight;
  private declare _clockWeather: boolean;
  private declare _navButtons: boolean;
  /** Motion trail of the last half hour in 3D. */
  private declare _trail: boolean;
  private declare _cameraWall: boolean;
  /** A window of the 3D view lies over the wall of cameras. */
  private declare _wallUnder: boolean;
  /** Clean view (the eye): only the stage, remembered on this device. */
  private declare _clean: boolean;
  /** "Room on its own" (#500): an open room stands alone in the picture; chosen per device. */
  private declare _solo: boolean;
  /** The tiles of the first screen show on a larger screen too (#863). */
  private declare _tilesOn: boolean;
  /**
   * A notification's link (#494): ?view=now opens the list "What's going on?"; ?room= / ?show= open a room or fly to a
   * device once the plan and the view are there.
   */
  private readonly link = phoneLink(typeof location === "undefined" ? "" : location.search);
  private linkFollowed = !this.link;
  /** What the view bar has open (#754): its panel, the list, the blinds, or the house check. */
  private declare _barSheet: BarSheet;
  /** The view bar has the rooms in a column beside the house (a computer, #813). */
  private declare _column: boolean;
  /** The list of floors stands in the picture: not on a phone (the bar's lift), not beside the column of rooms (#821). */
  private declare _floorList: boolean;
  /** The notices (update, save failed …) the person put away (#249): their badge on the save line brings them back. */
  private declare _noticesHidden: string;
  /** Accent colour of the user's choice ("#rrggbb"), null for the stock cyan; remembered on this device. */
  private declare _accent: string | null;
  /** Weather outside the house in 3D. */
  private declare _weather: boolean;
  /** Power flow lines and hologram cards (#315): switches of the menu, read from this device's preferences. */
  private declare _flows: boolean;
  private declare _holos: boolean;
  /** The floating cards of the 3D view, for the Cards button (#671): how many, how many closed, its list open. */
  private declare _cards: { total: number; hidden: number };
  private declare _doorPins: boolean;
  private declare _motionPins: boolean;
  /** Robot vacuum maps on the floors (#350), this device's View switch. */
  private declare _vacuumMaps: boolean;
  /** The device health layer (#619) and its battery threshold (%) and minutes before an unavailable device counts. */
  private declare _health: boolean;
  private declare _healthBattery: number;
  private declare _healthMinutes: number;
  /** The Zigbee and Thread mesh map (#625), this device's View switch (shown to Home Assistant admins only). */
  private declare _mesh: boolean;
  /** The alarm map (#626), this device's View switch. */
  private declare _alarm: boolean;
  /** Kamera-Cockpit: the live director works on this device (its own switch, default off). */
  private declare _director: boolean;
  /** The microphone probe opened from the editor (the live director's section). */
  private declare _micProbe: boolean;
  /** Voice control (the microphone button) on this device. */
  private declare _voiceHere: boolean;
  private declare _screen: string;
  /**
   * Locked tablet mode (#92, wall displays): only the home name, the floors and the View menu; no Editor, no view
   * settings, and back to the whole house after a quiet spell. "?tablet" in the address or a tick for this HA user.
   */
  private declare _tablet: boolean;
  /** The Settings page's bundle is loaded (#139), or why it failed. */
  private declare _settingsReady: boolean;
  /** The section and setting the Settings page opens at (a deep link, a "Settings" link elsewhere). */
  private declare _settingsAt: { section: string | null; id: string | null };
  /** The tab the Settings page was opened from: its "Back to …" link returns there (#248). */
  private settingsFrom: Mode = "view";
  /** The 3D view as it was when the view tab was left: the Settings page's "start view" takes it. */
  private lastView: StartView | null = null;

  /**
   * "3D in its own window" (#643, ?mirror=<id>): this panel only shows the editor's 3D view from another window
   * (components/mirror-page.ts). It loads no plan of its own and none of its modes apply: no tablet or phone view, no
   * pages, no remembered home, no keys.
   */
  private readonly mirror = typeof location === "undefined" ? null : mirrorId(location.search);

  private readonly data = new BuildingController(this);
  /** The home switcher in the bar, off unless an editor turned it on. */
  private readonly homes = new HomeFeed(() => {
    const { now } = this.homes;
    // the home shown here was deleted: the active one
    if (now?.on && this.data.home && !now.homes.some((h) => h.id === this.data.home)) this.openHome(undefined);
    this.requestUpdate();
  });
  /** The editor's undo history (#66): kept here, as the editor element goes whenever another tab opens. */
  private readonly undoHistory = new UndoHistory();
  private locateLab: (() => void) | null = null;
  /** Time travel (Pro): the last 24 hours replayed, read-only. */
  private readonly tt = new TimeTravel(this);
  /** A ?tt= link was looked at (it starts the time travel once). */
  private ttLinked = false;
  /** The tablet's return to the whole house after no one touched it for a while (#92). */
  private readonly idle = new IdleClock(() => this.returnHome());
  private readonly onTouch = () => this.idle.touch();
  private idleSeconds = 0;
  private touchesHeard = false;
  /** The screen at rest (#815, rest-state.ts): the house, a clock, what matters now; the first touch only wakes it. */
  private readonly rest = new RestMode({
    requestUpdate: () => this.requestUpdate(),
    load: loadRestView,
    canRest: () => {
      const view = this.view3d();
      return !!view && this._mode === "view" && !document.hidden && !this.tt.active && !this._furnish && !this._walking && !this._cameraWall && !this._stylesOpen && !this._packsAsk && !view.busyLooking();
    },
    toRest: () => {
      const [place, explode] = [this.place, this._explode];
      this.returnHome();
      this.view3d()?.closeWindows();
      this.viewBar()?.open(null);
      const start = this._floorId;
      this._floorId = null;
      this._explode = false;
      return (touched) => {
        this._explode = explode;
        if (this._tablet) this._floorId = start;
        else if (touched) this.place = place;
      };
    },
    urgent: () => this.view3d()?.restFacts().urgent ?? [],
  });
  /** Late at night the clock is alone on the black screen: the house behind it need not turn. */
  private restDark = false;


  constructor() {
    super();
    // a change taken back is one more step of the undo history (#835)
    this.data.putBack = (change) => this.updatePlan(change);
    this.narrow = false;
    this._mode = "view";
    this._cards = { total: 0, hidden: 0 };
    this._stylesOpen = false;
    this._packsAsk = null;
    this._extFocus = null;
    this._editorReady = !!customElements.get("h3d-editor");
    this._floorId = null;
    this._roomId = null;
    this._menuRoom = null;
    this._lightsRoom = null;
    this._walking = false;
    this._barSheet = null;
    this._column = false;
    this._floorList = false;
    this.readPrefs();
    this._furnish = false;
    this._selFurniture = null;
    this._selDevice = null;
    this._wallUnder = false;
    this._cameraWall = false;
    this._micProbe = false;
    this._tablet = false;
    this._noticesHidden = "";
    this._settingsReady = !!customElements.get("h3d-settings-page");
    this._addLink = null;
    const address = settingsAddress(location.hash);
    this._settingsAt = address ?? { section: null, id: null };
    // a deep link (#322): the page its address names opens, also after a reload
    this._mode = modeOf(pageOf(location.hash) ?? "");
  }

  /**
   * This device's view preferences (`home3d.<key>`), read when the panel starts and again after the Settings page
   * changed one or reset them (#139).
   */
  private readPrefs(): void {
    // the wall view stays as it was last set on this device (#309)
    this._wallMode = prefs.get("walls") === "cut" ? "cut" : "auto";
    this._explode = prefs.get("explode") === "1";
    const asked = new URLSearchParams(location.search).get("view");
    this._plan2d = asked === "2d" || (asked !== "3d" && prefs.get("plan2d") === "1");
    this._roofOpens = readRoofOpens(prefs.get("roof"));
    this._haButton = prefs.get("ha_button") !== "0";
    const quality = prefs.get("quality");
    this._quality = quality === "low" || quality === "high" ? quality : "auto";
    this._stats = prefs.get("stats") === "1" || new URLSearchParams(location.search).has("fp3d_stats");
    const markers = prefs.get("markers");
    this._markers = markers === "none" || markers === "all" || markers === "room" || markers === "important" ? markers : "auto";
    const pinSize = prefs.get("pinSize");
    this._pinSize = pinSize === "small" || pinSize === "large" ? pinSize : "normal";
    this._heat = heatModeOf(prefs.get("heat"));
    this._theme = lookOf(prefs.get("theme"));
    this._zoomStyle = prefs.get("zoom_style") ?? "";
    this._zoomLate = Math.round(zoomLateOf(prefs.get("zoom_late")) * 100);
    this._zoomScope = prefs.get("zoom_scope") === "room" ? "room" : "all";
    const clock = prefs.get("clock");
    this._clockLook = clockLookOf((k) => prefs.get(k));
    // the time always shows (#754), unless this device switched it off
    this._clock = clock === "off" || clock === "tr" || clock === "bl" || clock === "br" ? clock : "tl";
    const accent = prefs.get("accent");
    this._accent = accent && /^#[0-9a-f]{6}$/i.test(accent) ? accent : null;
    const stack = prefs.get("floor_stack");
    this._floorStack = stack === "stacked" || stack === "single" ? stack : "dim";
    const hidden = parseHidden(prefs.get(DISPLAY_HIDDEN_KEY), prefs.get("room_names"), prefs.get(SHOW_FURNITURE_KEY));
    // the very same set while nothing changed, so the 3D view does not look again
    if (!this._hidden || hiddenText(hidden) !== hiddenText(this._hidden)) this._hidden = hidden;
    this._roomNames = !this._hidden.has("room_names");
    // the Furniture switch is gone (#306): its old "off" is in the hidden kinds above, so every item is drawn here
    this._furnitureOn = true;
    this._pulse = prefs.get("pulse") !== "0";
    this._keepView = prefs.get("keep_view") === "1";
    this._solo = soloOn(savedSolo(), undefined);
    this._tilesOn = prefs.get("tiles_on") !== "phone";
    this._angleLock = prefs.get("angle_lock") === "1";
    this._windowSpill = prefs.get("window_spill") === "1";
    this._clockWeather = prefs.get("clock_weather") !== "0";
    const sunHeight = prefs.get("sun_height");
    this._sunHeight = sunHeight === "high" || sunHeight === "real" ? sunHeight : "auto";
    this._navButtons = prefs.get("nav") === "1";
    this._trail = prefs.get("trail") === "1";
    this._clean = prefs.get("clean") === "1";
    this._weather = prefs.get("weather") !== "0";
    this._flows = prefs.get("flows") === "1";
    this._holos = prefs.get("holos") !== "0";
    this._doorPins = prefs.get("door_pins") === "1";
    this._motionPins = prefs.get("motion_pins") !== "0";
    this._vacuumMaps = prefs.get("vacuum_maps") !== "0";
    this._health = prefs.get(HEALTH_KEY) === "1";
    this._healthBattery = healthBattery(prefs.get(HEALTH_BATTERY_KEY));
    this._healthMinutes = healthMinutes(prefs.get(HEALTH_MINUTES_KEY));
    this._mesh = prefs.get(MESH_KEY) === "1";
    this._alarm = prefs.get(ALARM_KEY) === "1";
    this._director = directorOnHere();
    this._voiceHere = voiceOnHere();
    this._screen = screenName();
    // this device's own language (#292): its texts load now when it just changed
    setChosenLanguage(prefs.get("language"));
    setTimeFormat(prefs.get("time_format"));
    if (this.hass && !languageReady(this.hass.language)) void loadLanguage(this.hass.language, this.hass).then(() => this.requestUpdate());
  }

  private t(key: I18nKey, vars?: Record<string, string | number>): string {
    return translate(this.hass, key, vars);
  }

  /**
   * A new `hass` for a state change of nothing the last render read (most of the several updates a second on a wall
   * tablet) needs no render (#177): the plan's loader still gets it, and so do the elements the render hands it to (the
   * 3D view and the editor then decide for themselves).
   */
  protected shouldUpdate(changed: PropertyValues): boolean {
    const old = changed.get("hass") as HomeAssistant | undefined;
    const hass = this.rawHass;
    if (this.retext) {
      this.retext = false;
      return true;
    }
    // while travelling in time the session follows the live states and may move the replay: every update renders
    if (this.mirror || changed.size !== 1 || !changed.has("hass") || !old || !hass || this.tt.active || this.hassWatch.matters(old, hass)) return true;
    this.takeHass(hass);
    const shown = this.shownHass;
    const next = shown && this.viewHass(hass, this.data.building);
    // a demo device that turned real (or went unavailable) changes the demo chip
    if (shown && next && showsDemo(shown) !== showsDemo(next)) return true;
    forwardHass(this.renderRoot, HASS_CHILDREN["panel.ts"], [
      [old, hass],
      [shown, next],
    ]);
    this.shownHass = next;
    return false;
  }

  /** A render notes which states it reads (see shouldUpdate). */
  protected update(changed: PropertyValues): void {
    this.hassWatch.begin();
    try {
      super.update(changed);
    } finally {
      this.hassWatch.end();
    }
  }

  /** What a new hass is handed to besides the render. */
  private takeHass(hass: HomeAssistant): void {
    if (!this.homeRestored) this.restoreHome();
    this.data.setHass(hass);
    this.homes.follow(hass);
    this.tt.session?.setLive(hass);
  }

  /** The hass the 3D view gets: the replayed past while travelling in time, a demo home's states over the live ones. */
  private viewHass(hass: HomeAssistant, b: Building | null | undefined): HomeAssistant {
    return withDemo(this.tt.hass(hass), b);
  }

  protected willUpdate(changed: PropertyValues): void {
    // a search result, an alert or a card led to another room or floor (not Back, which opens the wall in the same update)
    if (this._cameraWall && !changed.has("_cameraWall") && (changed.has("_floorId") || changed.has("_roomId"))) this.leaveWall();
    if (!this._roomId) {
      this._menuRoom = null;
      this.roomFromHouse = false;
    }
    if (!this._menuRoom) this._lightsRoom = null;
    if (changed.has("hass") && this.rawHass && !this.mirror) this.takeHass(this.rawHass);
    // a language other than English: its texts are loaded first, then everything renders
    if (changed.has("hass") && this.hass && !languageReady(this.hass.language)) void loadLanguage(this.hass.language, this.hass).then(() => this.requestUpdate());
    if (this.mirror) return;
    const b = this.data.building;
    this.followTablet(b);
    const asked = this._tablet ? new URLSearchParams(location.search).get("rest") : null;
    // a panel that is not in the page waits for nothing
    this.rest.follow(b && this.isConnected ? restPrefs(prefs.get, this._tablet || thisTablet(), asked) : null);
    // someone not (or no longer) on the editors list leaves a remembered home (#160), unless the bar has the switcher
    if (b && !this.data.canEdit && !this.homes.lets && this.data.home !== undefined) this.openHome(undefined);
    if (b !== this.seenBuilding) this.dropStaleSelection(b);
    // the flat plan always shows one floor: it is the chosen one, never "Whole house" beside a drawing of the ground floor
    if (this._plan2d && b && !this._floorId && b.floors.length > 1) this._floorId = this.planOfHouse = shownFloor(b, null)?.id ?? null;
    if (b && this.hass && this.addAsked && languageReady(this.hass.language)) this.openAddLink();
  }

  /** The home this device remembers was looked up (once, when the panel first gets hass). */
  private homeRestored = false;

  /** Where this device keeps the home its user had open last (#160): per user, so another login starts on the active home. */
  private get homeKey(): string {
    return `home.${this.hass?.user?.id ?? ""}`;
  }

  /**
   * A reload opens the home this device and user had open last (#160), not the one on the displays: someone trying
   * things in a test home is not dropped back into the real house. A tablet shows the active home whatever was open.
   */
  private restoreHome(): void {
    this.homeRestored = true;
    const home = prefs.get(this.homeKey);
    if (!home || tabletMode(location.search, this.hass?.user?.id, undefined)) return;
    this.data.onHomeGone = () => prefs.set(this.homeKey, "");
    this.data.openRemembered(home);
  }

  /** Show a home in this view (the home switcher, the sample) and remember it on this device (#160); unset: the active home. */
  private openHome(home: string | undefined): void {
    prefs.set(this.homeKey, home ?? "");
    this.data.setHome(home);
  }

  /** The switcher in the bar: another home on this screen only. What is open belongs to the one that is left. */
  private switchHome(id: string): void {
    if (id === this.data.homeId) return;
    this.returnHome();
    this.setStylesOpen(false);
    this.view3d()?.closeWindows();
    this.setClean(false);
    this.openHome(id === this.homes.now?.active ? undefined : id);
  }

  /** The plan the selection was last checked against (a new one comes with every edit and every load). */
  private seenBuilding: Building | null = null;
  /** The home that plan belongs to. */
  private seenHome: string | null = null;

  /**
   * Nothing of the selection outlives its home (#150): another home starts with no floor, room, item or device chosen;
   * in the same home a floor, room or item that is gone is let go of (a single-floor home has no floor to miss).
   * Runs only when the plan object changes, not on every hass update.
   */
  private dropStaleSelection(b: Building | null): void {
    this.seenBuilding = b;
    if (!b) return;
    const home = this.data.homeId;
    if (this.seenHome !== null && home !== this.seenHome) {
      this._floorId = null;
      this._roomId = null;
      this._selFurniture = null;
      this._selDevice = null;
      // the camera stood before the home that was left
      void this.updateComplete?.then(() => this.view3d()?.resetView());
    }
    // the home opens with its chosen floor (#666); a link that names a place has the last word (followLink)
    if (home !== this.seenHome && !this._floorId) this._floorId = startFloorOf(b);
    this.seenHome = home;
    if (this._floorId && !b.floors.some((f) => f.id === this._floorId)) {
      this._floorId = null;
      this._roomId = null;
    }
    if (this._roomId && !b.floors.some((f) => zonesOf(f).some((r) => r.id === this._roomId))) this._roomId = null;
    if (this._selFurniture && !b.floors.some((f) => f.furniture.some((m) => m.id === this._selFurniture))) this._selFurniture = null;
  }

  /** Tablet mode on or off as the address and this user's tick say; on, the view is all there is (#92). */
  private followTablet(b: Building | null): void {
    const search = location.search;
    const on = tabletMode(search, this.hass?.user?.id, b?.settings.tablet_users);
    if (on && this._mode !== "view") this.setMode("view", "replace");
    // a tablet shows the home on the displays (#160), also when this device remembered another one
    if (on && this.data.home !== undefined) this.data.setHome(undefined);
    if (on !== this._tablet) {
      this._tablet = on;
      this.viewBar()?.open(null);
    }
    // armed again only when the spell changes: every hass update renders, and must not restart the wait
    const seconds = on ? tabletIdleSeconds(search, b?.settings.tablet_idle) : 0;
    if (seconds !== this.idleSeconds || on !== this.touchesHeard) {
      this.listenTouches(on);
      this.idleSeconds = seconds;
      this.idle.arm(seconds);
    }
  }

  /** Touches, keys and the wheel restart the tablet's wait; heard only while tablet mode is on. */
  private listenTouches(on: boolean): void {
    if (on === this.touchesHeard) return;
    this.touchesHeard = on;
    for (const type of TOUCHES) {
      if (on) window.addEventListener(type, this.onTouch, { capture: true, passive: true });
      else window.removeEventListener(type, this.onTouch, { capture: true });
    }
    if (!on) {
      this.idle.stop();
      this.idleSeconds = 0;
    }
  }

  /** The tablet after its quiet spell: the whole house (or the floor chosen to open first, #666) again, menus shut, the camera at the start view (#92). */
  private returnHome(): void {
    this.tt.stop();
    this._roomId = null;
    this._floorId = startFloorOf(this.data.building ?? null);
    this.viewBar()?.open(null);
    this._cameraWall = false;
    this._packsAsk = null;
    this.renderRoot?.querySelector("h3d-weather-page")?.remove();
    this.view3d()?.resetView();
  }

  /** On the editors list (#7): sees the Editor and Extensions tabs. Everyone else views and controls devices. */
  private get canEdit(): boolean {
    return this.data.canEdit;
  }

  /** First run (#54): add the sample home as a home of its own and open it here; the displays keep their home (#58). */
  private async loadSample(): Promise<void> {
    try {
      const res = await loadSampleHome(this.hass);
      this.openHome(res.home.id);
    } catch (err) {
      await tell(this.t("home_failed", { error: String((err as { message?: string })?.message ?? err) }), { ok: this.t("ask_ok") });
    }
  }

  /** Another page; `how` the history follows (#322): a new entry, this one rewritten, or none (Back and Forward). */
  private setMode(mode: Mode, how: "push" | "replace" | "none" = "push"): void {
    if (mode === this._mode || (this._tablet && mode !== "view")) return;
    // the view as it stands is what the Settings page's "start view" takes (#139)
    if (this._mode === "view") this.lastView = this.view3d()?.currentView() ?? this.lastView;
    this.tt.stop();
    // each page is an entry of the history (#322): what is open over this one stays in its entry, Back opens it again
    if (how !== "none") navPage(this.pageNow(mode), how === "push");
    this.setStylesOpen(false);
    this.closePacks();
    this._barSheet = null;
    if (mode === "view") void this.data.flush();
    if (mode === "settings") this.settingsFrom = this._mode;
    if (mode !== "extensions") this._extFocus = null;
    this._mode = mode;
  }

  private settingsLink(section: string | null, id: string | null): string {
    return `#settings${section ? `/${section}${id ? `/${encodeURIComponent(id)}` : ""}` : ""}`;
  }

  /** The page (its address hash, #322) a mode shows; the Settings page's names its section and setting. */
  private pageNow(mode: Mode = this._mode): string {
    return mode === "view" ? "" : mode === "settings" ? this.settingsLink(this._settingsAt.section, this._settingsAt.id) : `#${mode}`;
  }

  /** Back, Forward or a link brought another page (#322): shown without an entry of its own. */
  private readonly showPage = (page: string): void => {
    const mode = modeOf(page);
    if (mode === "settings") {
      this._settingsAt = settingsAddress(page) ?? { section: null, id: null };
      if (!this._settingsAt.section && !this._settingsAt.id) this.settingsKey++;
    }
    this.setMode(mode, "none");
  };

  private navRelease: (() => void) | null = null;
  /** A new one draws the Settings page afresh. */
  private settingsKey = 0;

  /**
   * Opens the Settings page at a section and setting (#139): the editor's ⚙ menu, the view's popovers, the tool panels
   * and the Extensions page link here. Not in locked tablet mode.
   */
  private openSettings(section: string | null = null, id: string | null = null): void {
    if (this._tablet) return;
    this._settingsAt = { section, id };
    if (this._mode === "settings") navPage(this.pageNow());
    else this.setMode("settings");
  }

  private readonly onOpenSettings = (e: Event) => {
    const d = (e as CustomEvent<{ section?: string | null; id?: string | null }>).detail ?? {};
    e.stopPropagation();
    e.preventDefault();
    this.openSettings(d.section ?? null, d.id ?? null);
  };

  /** A module sheet's "Extension settings ›" (#248): its settings are on the Extensions tab (editors only). */
  private readonly onOpenExtensions = (e: Event) => {
    e.stopPropagation();
    e.preventDefault();
    if (this.canEdit) this.setMode("extensions");
  };

  /**
   * "Get more packs" (Extensions), "More styles …" and "More languages …" (the styles dialog, the lists in Settings, #791),
   * and the editor's library on a phone: the packs open over what is there, which stays as it is (#818).
   */
  private readonly onOpenPacks = (e: Event) => {
    e.stopPropagation();
    if (!this.canEdit) return;
    this.openPacks((e as CustomEvent<PacksAsk | null>).detail ?? {});
  };

  /** The query of an install link (#725), from the address until its packs are added or closed. */
  private declare _addLink: string | null;
  /** One that waits for the plan, which says who may edit it. */
  private addAsked: string | null = null;

  /** Shows the packs of an install link on the Extensions page, to an editor; a wall tablet leaves links alone. */
  private openAddLink(): void {
    const link = this.addAsked;
    this.addAsked = null;
    if (this._tablet) return;
    if (!this.canEdit) {
      // the dialog comes with the 3D view's code, which may still be on its way
      return void loadView().then(() => tell(this.t("add_editors_only"), { ok: this.t("ask_ok") }), () => undefined);
    }
    this._addLink = link;
    this.closePacks();
    this.setMode("extensions");
  }

  /** A link to #settings/… (or #editor, #extensions) typed or clicked while the panel is open (#322: back-stack.ts). */
  private readonly onHash = () => {
    if ((this.addAsked = takeAddLink() ?? this.addAsked)) this.requestUpdate();
    navFollowAddress();
  };

  /** A button on the Settings page that leaves it or opens something of the panel's. */
  private settingsAction(e: CustomEvent<{ action: string; id?: string | null; focus?: string | null }>): void {
    const { action } = e.detail;
    if (action === "extensions") {
      this._extFocus = e.detail.focus ?? extensionAnchor(e.detail.id);
      this.setMode("extensions");
    } else if (action === "editor") this.setMode("editor");
    else if (action === "styles") {
      // the styles lie over the house, which wears each one (#861)
      need(loadStylesDialog);
      this.setMode("view");
      this.setStylesOpen(true);
    } else if (action.startsWith("view:")) {
      // what the menu of the 3D view does (#862)
      this.setMode("view");
      void this.updateComplete.then(() => this.onBarDo(new CustomEvent("bar-do", { detail: { what: action.slice(5), value: null } })));
    } else if (action.startsWith("editor:")) this.openEditorAt(action.slice(7));
    else if (action.startsWith("sheet:")) void this.openSheet(action.slice(6) as BarSheet);
    else if (action === "kerb") this.openBinKerb();
    else if (action === "mic_probe") void loadVoice().then(() => (this._micProbe = true)).catch(() => undefined);
    else if (action === "locate" && this.hass && this.data.building) {
      const b = this.data.building;
      void loadLocate().then((m) =>
        m.openLocateSetup(this.hass, b, () => this.hass, (look) => {
          const cur = this.data.building;
          if (cur) this.editPlan({ ...cur, settings: { ...cur.settings, person_look: look === "figure" ? null : look } });
        }),
      );
    }
  }

  /** A page of the view's menu from the Settings page (#859): the view first, its bar may still have to come. */
  private async openSheet(sheet: BarSheet): Promise<void> {
    this.setMode("view");
    for (let i = 0; i < 50 && this._mode === "view"; i++) {
      await this.updateComplete;
      const bar = this.viewBar();
      if (bar) return bar.open(sheet);
      await new Promise((r) => setTimeout(r, 100));
    }
  }

  /** The editor with a tool on, or with the first thing of a kind selected (#862). */
  private openEditorAt(what: string): void {
    this.setMode("editor");
    void Promise.all([import("./editor-at.ts"), loadEditor()]).then(async ([m]) => {
      this._editorReady = true;
      await this.updateComplete;
      const ed = this.renderRoot.querySelector<EditorAt>("h3d-editor");
      await ed?.updateComplete;
      if (ed) m.editorAt(ed, what, this.data.building, this.hass);
    }, () => undefined);
  }

  /**
   * The Settings page's way to a bin's kerb spot (#226): the editor with the first bin selected, where "Set kerb spot"
   * is at the top of its panel. Without a bin it is the editor alone (add one from the Household items).
   */
  private openBinKerb(): void {
    const bin = this.data.building?.floors.flatMap((f) => f.furniture).find((m) => itemKind(m.type) === "waste_bin");
    this.setMode("editor");
    if (!bin) return;
    void loadEditor().then(async () => {
      this._editorReady = true;
      await this.updateComplete;
      const ed = this.renderRoot.querySelector<HTMLElement & { goToFurniture(id: string): boolean; updateComplete: Promise<unknown> }>("h3d-editor");
      await ed?.updateComplete;
      ed?.goToFurniture(bin.id);
    }, () => undefined);
  }

  /** A change from the 3D view's settings or a module (#149): saved by the controller, which makes it again on a newer
   * plan when someone else saved meanwhile. */
  private onPlanChange(e: CustomEvent<{ change: PlanChange }>): void {
    e.preventDefault();
    this.updatePlan(e.detail.change);
  }

  /** A saved-at-once change (3D view settings, hiding a room): also one more step of the undo history, so an editor
   * opened next keeps its steps (#384). */
  private updatePlan(change: PlanChange): void {
    const b = this.data.building;
    if (!b) return;
    const next = structuredClone(b);
    change(next);
    this.undoHistory.record(b, next, this.data.homeId);
    this.data.update(change);
    // the controller made its own copy of the result: that one is the plan the steps now lead up to
    if (this.data.building) this.undoHistory.track(this.data.building);
  }

  /** A tap in the house, or a place the view goes to (#803, room-tap.ts). */
  private onRoomTap(e: CustomEvent<RoomTap>): void {
    const floors = this.data.building?.floors ?? [];
    const d = e.detail;
    // a phone, the whole house in sight, and the finger on the empty sky: the rows over the house go, or come back (#813)
    if (d.tap && !d.double && !d.roomId && !this._roomId && (floors.length < 2 || (!d.floorId && !this._floorId)) && onPhone()) return this.setClean(!this._clean);
    this.place = roomTapped(this.houseLeft.place(this.place, e.detail), e.detail, { floors: floors.length > 1, outdoor: (id) => !floors.some((f) => f.rooms.some((r) => r.id === id)), wide: !onPhone() });
  }

  private setClean(on: boolean): void {
    this._clean = on;
    prefs.set("clean", on ? "1" : "0");
    // the first time on this device: how they come back (#825)
    if (!on || prefs.get("clean_told")) return;
    prefs.set("clean_told", "1");
    void import("./undo-bar.ts").then((m) => {
      m.offerUndo({ text: this.t("controls_hidden"), from: this });
      // on a phone the message is as wide as the screen: it stands above the eye it speaks of
      const row = () => {
        const eye = innerWidth < 600 ? this.view3d()?.shadowRoot?.querySelector(".fp3d-eye") : null;
        return eye ? ({ getBoundingClientRect: () => new DOMRect(0, eye.getBoundingClientRect().y, innerWidth, 56) } as Element) : null;
      };
      setTimeout(m.undoClear(row), m.UNDO_MS + 500);
    });
  }

  /** The eye: everything is back at once. What comes up under the finger is not pressed by a second tap (#825). */
  private readonly onEye = (): void => {
    this.setClean(!this._clean);
    if (!this._clean) quietTaps(500);
  };

  /** The floor, the open room and its menu, as the taps change them. */
  private get place(): RoomPlace {
    return { floorId: this._floorId, roomId: this._roomId, menu: !!this._roomId && this._menuRoom === this._roomId, ...(this.roomFromHouse && { house: true }) };
  }

  private set place(p: RoomPlace) {
    this._floorId = p.floorId;
    this._roomId = p.roomId;
    this._menuRoom = p.menu ? p.roomId : null;
    this.roomFromHouse = !!p.house;
  }

  /** The open room was tapped with the whole house in view: closing it goes back there (#803). */
  private roomFromHouse = false;
  private readonly houseLeft = new HouseLeft();

  /** The ✕ of the open room, Escape, Back. */
  private closeRoom(): void {
    this.place = roomClosed(this.place);
  }

  /** A room is selected and its panel is showing (closing the panel keeps the room, #354). */
  /** The page drawn: Settings is a dialog over the page it was opened from (#496), which stays as it was behind it. */
  private get pageBehind(): Mode {
    if (this._mode !== "settings" || this._tablet) return this._mode;
    return this.settingsFrom === "settings" ? "view" : this.settingsFrom;
  }

  /** ?room= / ?show= (a notification's link, #494): into the room, or to the device, once the plan and the view are there. */
  private followLink(): void {
    const link = this.link;
    const b = this.data.building;
    if (this.linkFollowed || !link || !b || this._mode !== "view" || !this.view3d()) return;
    // the bar's code follows the view's
    const bar = this.viewBar();
    if (link.now && !bar?.updateComplete) return;
    this.linkFollowed = true;
    if (link.now) bar!.open("now");
    const room = link.room ? linkedRoom(b.floors.map((f) => ({ id: f.id, rooms: zonesOf(f) })), link.room) : null;
    if (room) this.place = roomOpened(this.place, room.floorId, room.roomId, true);
    // the device's place is known once the view has gone through its devices
    const show = link.show;
    if (show) setTimeout(() => this.view3d()?.showNow({ entity: show }), 1200);
  }

  /** The view bar, once its code is there. */
  private viewBar(): Fp3dViewBar | null {
    const bar = this.renderRoot?.querySelector<Fp3dViewBar>("h3d-view-bar");
    return bar?.updateComplete ? bar : null;
  }

  /** Share (#717) belongs to the live 3D view: not on a wall tablet anyone can reach, the flat plan or time travel. */
  private canShare(b: Building): boolean {
    return !this._tablet && !this._plan2d && !this.tt.session && b.floors.some((f) => f.rooms.length > 0);
  }

  private sharing = false;

  private async openShare(): Promise<void> {
    const view = this.view3d();
    if (!view || this.sharing) return;
    this.sharing = true;
    try {
      await (await guardImport(import("./components/open-share.ts"))).openShare(view, (k, v) => this.t(k as I18nKey, v));
    } catch (err) {
      await tell(this.t("share_failed", { error: String((err as Error)?.message ?? err) }), { ok: this.t("ask_ok") });
    } finally {
      this.sharing = false;
    }
  }

  private get roomPanelShown(): boolean {
    return !!this._roomId && this._menuRoom === this._roomId && !this._walking;
  }

  /** The flat plan came from the whole house: the floor it took by itself. The house keeps its tiles, and the 3D view is the whole house again. */
  private planOfHouse: string | null = null;

  private setPlan2d(on: boolean): void {
    if (on !== this._plan2d) {
      if (!on && this.planOfHouse && this._floorId === this.planOfHouse && !this._roomId) this._floorId = null;
      this.planOfHouse = null;
    }
    this._plan2d = on;
    prefs.set("plan2d", on ? "1" : "0");
  }

  /** The language of this device changed: the next update draws the page, not only its parts. */
  private retext = false;

  /**
   * A row of "What shows" changed (#247): it wrote this device's preference where the Settings page does, so the
   * panel reads its preferences again; a new appearance is announced.
   */
  private onViewChange(e: CustomEvent<{ id: string }>): void {
    const before = this._theme;
    this.readPrefs();
    if (e.detail?.id === "language" && this.rawHass) {
      // every part of the page draws its texts anew (#837): a new hass reaches them all
      this.retext = true;
      this.hass = { ...this.rawHass };
    }
    if (e.detail?.id === "theme" && before !== this._theme) announce(lookAnnouncement(before, this._theme, (k, v) => this.t(k as I18nKey, v), (id) => styleName(this.hass, id)));
  }

  /** Opens or closes the styles dialog (#441); closing puts the screen's own style back in the house. */
  private setStylesOpen(open: boolean): void {
    if (open === this._stylesOpen) return;
    this._stylesOpen = open;
    if (open) this.view3d()?.closeWindows();
    if (!open) (this.renderRoot?.querySelector("h3d-view3d") as (HTMLElement & { previewStyle?(s: unknown): void }) | null)?.previewStyle?.(null);
  }

  /** The plan's own styles changed (#838). An Undo may come later and after other changes: it works on the plan as it is then. */
  private readonly onStylesChange = (e: CustomEvent<{ change: (now: CustomStyle[]) => CustomStyle[] }>): void => {
    const b = this.data.building;
    if (!b) return;
    const next = e.detail.change(b.settings.styles_custom ?? []);
    this.editPlan({ ...b, settings: { ...b.settings, styles_custom: next.length ? next : null } });
  };

  /** Some device of the home is a camera: the Cameras button (the camera wall, #266) is there. */
  private hasCameras(b: Building): boolean {
    return b.floors.some((f) => f.placements.some((p) => kindOf(p.entity_id) === "camera"));
  }

  /** A change made here or on the Extensions page: saved, and one more step of the editor's undo history (#66). */
  private editPlan(next: Building, mergeKey: string | null = null): void {
    const b = this.data.building;
    if (b) this.undoHistory.record(b, next, this.data.homeId, mergeKey);
    this.data.edit(next);
  }

  /** Change one furniture item of the building (furnishing in 3D) and save; `mergeKey` joins a run of moves. */
  private editFurniture(id: string, change: (f: Building["floors"][number]["furniture"][number], floor: Building["floors"][number]) => void, mergeKey: string | null = null): void {
    const b = this.data.building;
    if (!b) return;
    const next = structuredClone(b);
    for (const floor of next.floors) {
      const f = floor.furniture.find((m) => m.id === id);
      if (f) change(f, floor);
    }
    this.editPlan(next, mergeKey);
  }

  /** Change one placed device (furnishing in 3D) and save. */
  private editDevice(entityId: string, change: (p: Building["floors"][number]["placements"][number], floor: Building["floors"][number]) => void, mergeKey: string | null = null): void {
    const b = this.data.building;
    if (!b) return;
    const next = structuredClone(b);
    for (const floor of next.floors) {
      const p = floor.placements.find((x) => x.entity_id === entityId);
      if (p) change(p, floor);
    }
    this.editPlan(next, mergeKey);
  }

  private moveDevice(e: CustomEvent<{ id: string; x: number; z: number }>): void {
    const { id, x, z } = e.detail;
    // a device stays in its room (no dragging through walls)
    this.editDevice(id, (p, floor) => {
      const [nx, nz] = keepInRoom(floor, p.x, p.z, x, z);
      Object.assign(p, { x: nx, z: nz });
    }, `move:${id}`);
  }

  /** Cameras turn in finer steps than lamps (the rotation field sets where they look). */
  private turnStep(): number {
    return kindOf(this._selDevice ?? "") === "camera" ? 15 : 45;
  }

  private turnDevice(delta: number): void {
    if (!this._selDevice) return;
    this.editDevice(this._selDevice, (p) => (p.rotation = ((((p.rotation ?? 0) + delta) % 360) + 360) % 360));
  }

  private deleteDevice(): void {
    const id = this._selDevice;
    const b = this.data.building;
    if (!id || !b) return;
    const next = structuredClone(b);
    for (const floor of next.floors) floor.placements = floor.placements.filter((p) => p.entity_id !== id);
    this.editPlan(next);
    this._selDevice = null;
  }

  /** Height and, for lights, the mount of the selected device, editable in the furnish bar. */
  private renderDeviceFields(id: string) {
    const b = this.data.building;
    const floor = b?.floors.find((fl) => fl.placements.some((p) => p.entity_id === id));
    const p = floor?.placements.find((x) => x.entity_id === id);
    if (!floor || !p) return nothing;
    const kind = kindOf(id);
    const light = kind === "light";
    const camera = kind === "camera";
    const dome = p.mount === "ceiling";
    const auto = kind ? defaultHeight(kind, floor.height, light || camera ? (p.mount ?? (camera ? "wall" : "ceiling")) : null) : 1;
    // feet and inches where the plan or Home Assistant says so (#117); a length field (metres) follows it (#170)
    const unit = lengthUnit(this.hass, this.data.building?.settings.units);
    const imperial = unit === "imperial";
    const showLen = (v: number) => (imperial ? formatImperial(v) : String(Math.round(v * 100) / 100));
    const readLen = (text: string) => (imperial ? parseLength(text, "imperial") : parseFloat(text.replace(",", ".")));
    const numField = (label: string, value: number, step: number, min: number, max: number, set: (v: number) => void, length = false) =>
      html`<label class="fp3d-size" title=${length ? unitLabel(label, unit) : label}
        >${length ? unitLabel(label, unit) : label}
        <input
          type=${length && imperial ? "text" : "number"}
          inputmode="decimal"
          step=${step}
          min=${min}
          max=${max}
          .value=${length ? showLen(value) : String(Math.round(value * 100) / 100)}
          @change=${(e: Event) => {
            const v = length ? readLen((e.target as HTMLInputElement).value) : parseFloat((e.target as HTMLInputElement).value.replace(",", "."));
            if (v !== null && Number.isFinite(v)) set(Math.min(max, Math.max(min, v)));
          }}
        />
      </label>`;
    return html`${light
        ? html`<select class="fp3d-size-select" title=${this.t("lamp_mount")} @change=${(e: Event) => this.editDevice(id, (d) => Object.assign(d, { mount: (e.target as HTMLSelectElement).value as LampMount, y: null }))}>
            ${(["ceiling", "floor", "table", "wall"] as const).map((m) => html`<option value=${m} ?selected=${m === (p.mount ?? "ceiling")}>${this.t(`lamp_${m}`)}</option>`)}
          </select>`
        : nothing}
      ${camera
        ? html`<select class="fp3d-size-select" title=${this.t("camera_mount")} @change=${(e: Event) => this.editDevice(id, (d) => Object.assign(d, { mount: (e.target as HTMLSelectElement).value as LampMount, y: null }))}>
              <option value="wall" ?selected=${!dome}>${this.t("camera_mount_wall")}</option>
              <option value="ceiling" ?selected=${dome}>${this.t("camera_mount_ceiling")}</option>
            </select>
            ${numField(this.t("camera_fov_short"), p.fov ?? (dome ? 360 : 90), 5, 10, 360, (v) => this.editDevice(id, (d) => (d.fov = v)))}
            ${numField(this.t("camera_reach_short"), p.reach ?? (dome ? 3 : 4.5), 0.5, 0.5, 50, (v) => this.editDevice(id, (d) => (d.reach = v)), true)}
            ${numField(this.t("camera_tilt_short"), p.tilt ?? (dome ? 65 : 20), 5, 0, 90, (v) => this.editDevice(id, (d) => (d.tilt = v)))}`
        : nothing}
      <label class="fp3d-size" title=${unitLabel(this.t("marker_height"), unit)}
        >${this.t("size_short_h")}
        <input
          type=${imperial ? "text" : "number"}
          inputmode="decimal"
          step="0.05"
          min="0"
          .value=${showLen(p.y ?? auto)}
          @change=${(e: Event) => {
            const v = readLen((e.target as HTMLInputElement).value);
            if (v !== null && Number.isFinite(v) && v >= 0) this.editDevice(id, (d) => (d.y = Math.round(v * 1000) / 1000));
          }}
        />
      </label>
      ${p.y !== null ? html`<button class="fp3d-chip" @click=${() => this.editDevice(id, (d) => (d.y = null))}>${this.t("height_auto")}</button>` : nothing}`;
  }

  private furnitureName(id: string): string {
    const f = this.data.building?.floors.flatMap((fl) => fl.furniture).find((m) => m.id === id);
    return f ? furnitureName(this.hass, f.type) : "";
  }

  private moveFurniture(e: CustomEvent<{ id: string; x: number; z: number }>): void {
    const { id, x, z } = e.detail;
    const wall = this.data.building?.settings.wall_interior ?? 0.12;
    this.editFurniture(id, (f, floor) => {
      // the item stays in its room (no dragging through walls) …
      const [nx, nz] = keepInRoom(floor, f.x, f.z, x, z);
      Object.assign(f, { x: nx, z: nz });
      // … and near a wall it turns its back to it and sits flush, as in the editor
      const snap = snapToWall(floor, f, wall);
      if (snap) Object.assign(f, snap);
      if (f.opening) f.opening = null;
    }, `move:${id}`);
  }

  /** Width, depth and height of the selected item, editable in the furnish bar. */
  private renderSizeFields(id: string) {
    const f = this.data.building?.floors.flatMap((fl) => fl.furniture).find((m) => m.id === id);
    if (!f) return nothing;
    // feet and inches where the plan or Home Assistant says so (#117)
    const imperial = lengthUnit(this.hass, this.data.building?.settings.units) === "imperial";
    const show = (v: number) => (imperial ? formatImperial(v) : String(Math.round(v * 100) / 100));
    const read = (text: string) => (imperial ? parseLength(text, "imperial") : parseFloat(text.replace(",", ".")));
    const field = (key: "w" | "d" | "h", label: string) => html`<label class="fp3d-size" title=${this.t(`size_${key}` as I18nKey)}
      >${label}
      <input
        type=${imperial ? "text" : "number"}
        inputmode="decimal"
        step="0.05"
        min="0.05"
        .value=${show(f[key])}
        @change=${(e: Event) => {
          const v = read((e.target as HTMLInputElement).value) ?? NaN;
          if (Number.isFinite(v) && v > 0) this.editFurniture(id, (m) => (m[key] = Math.round(v * 1000) / 1000));
        }}
    /></label>`;
    const floor = this.data.building?.floors.find((fl) => fl.furniture.some((m) => m.id === id));
    return html`${field("w", this.t("size_short_w"))}${field("d", this.t("size_short_d"))}${field("h", this.t("size_short_h"))}
    ${floor && canLift(f)
      ? html`<label class="fp3d-size" title=${unitLabel(this.t("mount_height"), lengthUnit(this.hass, this.data.building?.settings.units))}
            >↕
            <input
              type=${imperial ? "text" : "number"}
              inputmode="decimal"
              step="0.05"
              min="0"
              .value=${show(f.mount_y ?? mountBase(floor, f))}
              @change=${(e: Event) => {
                const v = read((e.target as HTMLInputElement).value) ?? NaN;
                if (Number.isFinite(v) && v >= 0) this.editFurniture(id, (m) => (m.mount_y = Math.round(v * 1000) / 1000));
              }}
          /></label>
          ${f.mount_y != null ? html`<button class="fp3d-chip" @click=${() => this.editFurniture(id, (m) => (m.mount_y = null))}>${this.t("height_auto")}</button>` : nothing}`
      : nothing}`;
  }

  private turnFurniture(delta: number): void {
    if (!this._selFurniture) return;
    this.editFurniture(this._selFurniture, (f) => (f.rotation = (((f.rotation + delta) % 360) + 360) % 360));
  }

  private deleteFurniture(): void {
    const id = this._selFurniture;
    const b = this.data.building;
    if (!id || !b) return;
    const next = structuredClone(b);
    for (const floor of next.floors) floor.furniture = floor.furniture.filter((m) => m.id !== id);
    this.editPlan(next);
    this._selFurniture = null;
  }

  private readonly roomTvs = (hass: HomeAssistant, roomId: string) => this.view3d()?.roomTvs(hass, roomId) ?? [];

  private view3d() {
    return readyView(this.renderRoot) as (HTMLElement & { resetView(): void; chooseIcons(): void; closeWindows(): void; endWalk(): boolean; lookThrough(entityId: string): void; historyEntities(): HistorySpec; currentView(): StartView | null; roomSheets(roomId: string): { id: string; icon: string; title: string }[]; roomTvs(hass: HomeAssistant, roomId: string): RoomTv[]; openTv(id: string): void; openDevice(id: string): void; openRoomSheet(roomId: string, id: string): void; showNow(target: NowTarget): void; restFacts(): RestFacts; nowInput(): NowInput | null; busyLooking(): boolean }) | null;
  }

  /** Time travel on or off; without the Pro add-on its hint shows. `at`: a start moment from a link. */
  private toggleTimeTravel(at: string | null = null): void {
    if (this.tt.active) {
      this.tt.stop();
      return;
    }
    const view = this.view3d();
    const b = this.data.building;
    if (!view || !b || !this.hass) return;
    this._furnish = false;
    this._cameraWall = false;
    this.tt.start({ live: this.hass, building: b, spec: view.historyEntities(), quality: this._quality, at, t: (k, vars) => translate(this.hass, k as I18nKey, vars), name: (id) => this.viewBar()?.nameOf(id) ?? id });
  }

  /** The home and floor last announced (#196): a screen reader hears when either changes, not on the first load. */
  private announcedView: ViewSpot | null = null;

  private announceView(): void {
    const b = this.data.building;
    if (!b) return;
    const now = { home: this.data.homeId, floor: this._floorId };
    const change = viewChange(this.announcedView, now);
    this.announcedView = now;
    if (change === "home") announce(this.t("announce_home", { name: this.data.homeName ?? "Home 3D" }));
    else if (change === "floor") announce(now.floor ? this.t("announce_floor", { name: b.floors.find((f) => f.id === now.floor)?.name ?? "" }) : this.t("all_floors"));
  }

  /** Android's back gesture closes what is open before it leaves the page (#250, back-stack.ts). */
  private readonly backLayers = new BackLayers("panel");

  /** What is open over the page follows Back and Forward (#322, back-stack.ts). */
  private syncBack(changed: PropertyValues | Map<string, unknown>): void {
    const rows: Parameters<BackLayers["syncAll"]>[0] = [];
    const row = (prop: string, ...r: (typeof rows)[number]) => changed.has(prop) && rows.push(r);
    // the camera wall and the microphone check follow Back too (#322); the view bar's panel does so itself
    row("_cameraWall", "cameras", this._cameraWall && this._mode === "view", () => (this._cameraWall = false), () => (this._cameraWall = true));
    row("_micProbe", "mic", this._micProbe, () => ((this._micProbe = false), micProbeDone()));
    // a picked floor and an open room are steps of their own (#346): Back (Android's gesture, the browser's) takes the
    // same steps as the Back button on the bar, the room first, then the floor, before it leaves the page
    const floor = this._floorId;
    const room = this._roomId;
    // tapped from the whole house, floor and room are one step
    const fromHouse = this.roomFromHouse && !!room;
    row("_floorId", "floor", !!floor && !fromHouse && !this._plan2d && (this.data.building?.floors.length ?? 0) > 1, () => ((this._roomId = null), (this._floorId = null)), floor ? () => (this._floorId = floor) : undefined);
    row("_roomId", "room", !!room, () => this.closeRoom(), room ? () => (this.place = { floorId: floor, roomId: room, menu: false, ...(fromHouse && { house: true }) }) : undefined);
    // the room's menu lies over the room: Back closes it first (#803)
    row("_menuRoom", "room-menu", this.roomPanelShown, () => (this._menuRoom = null), room ? () => (this._menuRoom = room) : undefined);
    // "More packs" lies over all of them, whichever page is open (#818)
    const ask = this._packsAsk;
    row("_packsAsk", "packs", !!ask, () => this.closePacks(), ask ? () => this.openPacks(ask) : undefined);
    row("_stylesOpen", "styles", this._stylesOpen, () => this.setStylesOpen(false));
    row("_clean", "clean", this._clean, () => this.setClean(false));
    // the way through the past (it has no property of its own)
    rows.push(["time", !!this.tt?.active, () => this.tt.stop()]);
    // the wall of cameras made way for a room, a floor, the house: Back brings it back
    if (this.wallLeft) this.backLayers.stepAll(rows);
    else this.backLayers.syncAll(rows);
    this.wallLeft = false;
  }

  /** The wall of cameras was left for another place in this update. */
  private wallLeft = false;

  /** Another place opens: the wall of cameras is a page like the others and makes way (#810). */
  private leaveWall(): void {
    if (!this._cameraWall) return;
    this._cameraWall = false;
    this.wallLeft = true;
  }

  /** The wall of cameras in front: what was open closes. */
  private openWall(): void {
    this._cameraWall = true;
    this.setStylesOpen(false);
    this.view3d()?.closeWindows();
    this.view3d()?.endWalk();
    this.viewBar()?.open(null);
  }

  /** Whether the wall of cameras is what one sees: a window or a sheet that opens hides it until it closes. */
  private get wallInFront(): boolean {
    return this._cameraWall && !this._wallUnder && !this.wallCovered;
  }

  private get wallCovered(): boolean {
    return this._stylesOpen || !!this._barSheet;
  }

  protected updated(changed: PropertyValues): void {
    if (this.mirror) return markLanguage(this, uiLanguage(this.hass));
    this.announceView();
    this.syncBack(changed);
    this.measureFree();
    // the page's language is the one its texts are in (#196): English while a language has no texts here
    markLanguage(this, uiLanguage(this.hass));
    // the chrome goes light with the Day look (#85); Settings, Extensions and the editor follow it too (#263)
    const chromeLook = shownLook(this._theme, this.hass, this.data.building?.settings as StylePlan | undefined);
    this.toggleAttribute("light", lightChrome(chromeLook));
    this.toggleAttribute("contrast", contrastChrome(chromeLook));
    // lab: the locating recorder box for admins (feasibility test, not a feature yet)
    if (!this.locateLab && this.hass?.user?.is_admin && this.data.building && labOn()) {
      this.locateLab = mountLocateLab(() => ({ hass: this.hass, building: this.data.building }));
    }
    // a notification's link (#494): the room or the device (the list opens through the shell's `start`)
    this.followLink();
    // a link with ?tt=07:42 or ?tt=-3h opens the time travel there, once the plan is loaded (it brings the recipes of
    // its items; the view needs no library, #44)
    if (this.ttLinked || !this.data.building || this._mode !== "view" || !this.view3d()) return;
    this.ttLinked = true;
    const at = new URLSearchParams(location.search).get("tt");
    if (at !== null) this.toggleTimeTravel(at);
  }

  private back(): void {
    if (this.view3d()?.endWalk()) return;
    if (this.roomPanelShown) this._menuRoom = null;
    else if (this._roomId) this.closeRoom();
    else if (this._floorId && !this._plan2d && (this.data.building?.floors.length ?? 0) > 1) this._floorId = null;
    else this.view3d()?.resetView();
  }

  /** A row or a tile asks for a device's sheet: the 3D view opens it (without one, Home Assistant's details do). */
  private readonly onDeviceOpen = (e: CustomEvent<{ id: string }>) => {
    const view = this.view3d();
    if (!view?.openDevice) return;
    e.preventDefault();
    view.openDevice(e.detail.id);
  };

  private readonly onKey = (e: KeyboardEvent) => {
    // one step per press, and none for a dialog of Home Assistant over the panel (what is open in the 3D view closed first:
    // view-windows.ts, #761)
    if (e.key !== "Escape" || e.repeat || this._mode !== "view" || !keyFor(e, this)) return;
    // the focus was in the room's panel, which goes: on to the bar (#754)
    const inRoom = !!this.renderRoot?.querySelector?.("h3d-room-panel:focus-within");
    // Escape is Back (#812): what opened last closes first, a room and a floor are steps too
    if (!closeNewest()) this.back();
    if (inRoom) void this.updateComplete.then(() => !this.roomPanelShown && this.viewBar()?.focusMain());
  };

  /** Undo put a setting of this device back (#835): the view and the open pages show it. */
  private readonly onPrefs = (): void => {
    this.readPrefs();
    for (const el of this.renderRoot.querySelectorAll<LitElement>("h3d-view-bar, h3d-view-panel, h3d-styles-dialog, h3d-packs-page")) el.requestUpdate?.();
    this.viewBar()?.renderRoot.querySelectorAll<LitElement>("h3d-view-more *, h3d-view-more").forEach((el) => el.requestUpdate?.());
  };

  /** A device of a demo home did what it was told (demo.ts). */
  private readonly onDemo = (): void => this.requestUpdate();

  connectedCallback(): void {
    super.connectedCallback();
    window.addEventListener(PREFS_EVENT, this.onPrefs);
    window.addEventListener(DEMO_EVENT, this.onDemo);
    if (this.rawHass && !this.mirror) this.homes.follow(this.rawHass);
    this.leftView?.follow(true);
    // the 3D view's code is a chunk of its own (#179); what the panel asks of it waits until it is there. The 3D bundle
    // it starts is fetched alongside (run 6 speed)
    if (!this._plan2d || this.mirror) preload3d();
    if (this.mirror) return need(loadMirrorPage);
    // the browser's number formatting is set up on its first use (tens of milliseconds on a slow tablet): in a pause of
    // the load, not in the 3D view's first device sync (run 6 speed)
    if (typeof requestIdleCallback === "function") requestIdleCallback(() => [0, 1, 2].forEach((d) => formatNumber(this.hass, 0.5, d)), { timeout: 2000 });
    void loadView().then(
      () => this.requestUpdate(),
      (err: unknown) => console.error("Home 3D: the 3D view failed to load", err),
    );
    void loadViewBar().then(
      () => this.requestUpdate(),
      (err: unknown) => console.error("Home 3D: the view bar failed to load", err),
    );
    window.addEventListener("keydown", this.onKey);
    window.addEventListener(PART_EVENT, this.onLatePart);
    this.addAsked = takeAddLink() ?? addLinkAfterReload();
    // the panel's page follows Back, Forward and its address (#322); a page a link asked for while it was away opens
    const asked = pageOf(location.hash);
    if (asked) this.showPage(asked);
    this.navRelease = navHost(this.pageNow(), pageOf, this.showPage);
    window.addEventListener("hashchange", this.onHash);
    window.addEventListener("location-changed", this.onHash);
    this.addEventListener("open-settings", this.onOpenSettings);
    this.addEventListener("open-extensions", this.onOpenExtensions);
    this.addEventListener("open-packs", this.onOpenPacks);
    for (const type of REST_WAKERS) this.addEventListener(type, this.onRestWake);
  }

  private readonly onRestWake = () => this.rest.wake(false);

  disconnectedCallback(): void {
    super.disconnectedCallback();
    window.removeEventListener(PREFS_EVENT, this.onPrefs);
    window.removeEventListener(DEMO_EVENT, this.onDemo);
    this.homes.stop();
    this.leftView?.follow(false);
    window.removeEventListener("keydown", this.onKey);
    window.removeEventListener(PART_EVENT, this.onLatePart);
    window.removeEventListener("hashchange", this.onHash);
    window.removeEventListener("location-changed", this.onHash);
    this.removeEventListener("open-settings", this.onOpenSettings);
    this.removeEventListener("open-extensions", this.onOpenExtensions);
    this.removeEventListener("open-packs", this.onOpenPacks);
    this.listenTouches(false);
    this.rest.stop();
    this.backLayers.closeAll();
    clearTimeout(this.freeTimer);
    this.stageSeen?.disconnect();
    this.stageSeen = null;
    window.removeEventListener(MENU_EVENT, this.placeNow);
    this.partsSeen?.sizes.disconnect();
    this.partsSeen?.tree.disconnect();
    this.partsSeen = null;
    this.navRelease?.();
    this.navRelease = null;
    this.tt.stop();
    this.locateLab?.();
    this.locateLab = null;
  }

  protected render() {
    if (this.hass && !languageReady(this.hass.language)) return nothing;
    if (this.mirror) return html`<h3d-mirror-page .hass=${this.rawHass} .pairId=${this.mirror} .quality=${this._quality}></h3d-mirror-page>`;
    const b = this.data.building;
    if (this.canEdit && this.hass) need(loadHomeSwitcher);
    const notices = this.noticeList(this._clean && this._mode === "view");
    this.noticeKey = notices.map((n) => n.key).join("|");
    return html`
      <div class="fp3d-app ${this._clean && this._mode === "view" ? "fp3d-clean" : ""} " style=${this.accentStyle()}>
        ${this._micProbe && this.hass ? html`<h3d-mic-probe .hass=${this.rawHass} .building=${b} @close=${() => ((this._micProbe = false), micProbeDone())}></h3d-mic-probe>` : nothing}
        ${this.pageBehind === "view" ? nothing : this.renderHeader(notices.length)}
        ${this.renderNotices(notices)}
        ${this.data.error && !b ? html`<div class="fp3d-empty"><p>${this.t("load_error")}: ${this.data.error}</p>${this.wayBack()}</div>` : nothing}
        ${!b && !this.data.error ? html`<p class="fp3d-message">${this.t("loading")}</p>` : nothing}
        ${b ? (this.pageBehind === "editor" && this.canEdit ? this.renderEditor(b) : this.pageBehind === "extensions" && this.canEdit ? this.renderExtensions() : this.renderView(b)) : nothing}
        ${b && this._mode === "settings" && !this._tablet ? this.renderSettings(b) : nothing}
        ${this._packsAsk && this.canEdit && !this._tablet ? this.renderPacks(this._packsAsk) : nothing}
      </div>
    `;
  }

  /** Home Assistant hides its sidebar on a phone, and where its user says so: then the page has a button for it. */
  private get haMenu(): boolean {
    return !this._tablet && (this.narrow || (this.hass as { dockedSidebar?: string } | undefined)?.dockedSidebar === "always_hidden");
  }

  /** The way back to Home Assistant on a page without the view bar: no plan yet, or none that loads. */
  private wayBack() {
    return this.haMenu
      ? html`<button class="fp3d-btn fp3d-way-back" @click=${() => this.dispatchEvent(new CustomEvent("hass-toggle-menu", { bubbles: true, composed: true }))}>${uiIcon("menu")} Home Assistant</button>`
      : nothing;
  }

  /** What the view bar shows of the panel (#754). */
  private barContext(b: Building, noticeCount: number): BarContext {
    return {
      floors: this.floorsDown(b),
      floorId: b.floors.length > 1 ? this._floorId : null,
      roomId: this._roomId,
      groups: this.groups(b),
      cameras: !this.tt.active && this.hasCameras(b),
      camerasOn: this.wallInFront,
      cards: this._cards,
      plan2d: this._plan2d,
      planOfHouse: this._plan2d && !!this.planOfHouse,
      timeTravel: this.tt.active,
      look: shownStyle(this._theme, this.hass, b.settings as StylePlan | undefined),
      canEdit: this.canEdit && !this._tablet,
      share: this.canShare(b),
      tablet: this._tablet,
      haMenu: this.haMenu,
      haButton: this._haButton,
      notices: this._noticesHidden === this.noticeKey ? noticeCount : 0,
      solo: this._solo,
      tilesOn: this._tilesOn,
      homeName: this.data.homeName ?? "",
      homeId: this.data.homeId,
      // a locked wall tablet shows the active home (#160)
      homes: this.homes.now?.on && !this._tablet ? this.homes.now.homes : [],
      homesWord: this.homes.now?.text === "homes",
    };
  }

  private floorsMemo: { b: Building; floors: { id: string; name: string }[]; groups: RoomGroup[] } | null = null;

  private barMemo(b: Building) {
    if (this.floorsMemo?.b !== b) this.floorsMemo = { b, floors: [...b.floors].reverse().map((f) => ({ id: f.id, name: f.name })), groups: roomGroups(b) };
    return this.floorsMemo;
  }

  /** The floors, the top one first; the same list while the plan is the same. */
  private floorsDown(b: Building): { id: string; name: string }[] {
    return this.barMemo(b).floors;
  }

  private groups(b: Building): RoomGroup[] {
    return this.barMemo(b).groups;
  }

  /** What the view bar asks for; what is the 3D view's own goes on to it. */
  private readonly onBarDo = (e: CustomEvent<{ what: string; value: string | null }>): void => {
    const { what, value } = e.detail;
    if (WALL_LEAVERS.includes(what)) this.leaveWall();
    if (what === "home") {
      // the tab "House": out of the room and the floor, the rows are back; there already, the camera shows the whole of it
      if (!this._floorId && !this._roomId) this.view3d()?.resetView();
      this.setClean(false);
      this._floorId = this._roomId = null;
    } else if (what === "floor") {
      // the place one is at already: the camera goes back to where it shows the whole of it
      if (value === this._floorId && !this._roomId) this.view3d()?.resetView();
      this._floorId = value;
      this._roomId = null;
    } else if (what === "room") {
      const [floorId, roomId] = value!.split("|") as [string, string];
      this.place = roomNamed(this.place, (this.data.building?.floors.length ?? 0) > 1 ? floorId : this._floorId, roomId, !onPhone());
      if (this._menuRoom) void this.focusRoomPanel();
    } else if (what === "plan2d") this.setPlan2d(value === "1");
    else if (what === "look") {
      const before = this._theme;
      prefs.set("theme", value!);
      this.readPrefs();
      if (before !== this._theme) announce(lookAnnouncement(before, this._theme, (k, v) => this.t(k as I18nKey, v), (id) => styleName(this.hass, id)));
    } else if (what === "styles") {
      need(loadStylesDialog);
      this.setStylesOpen(true);
    } else if (what === "cameras") {
      if (value === "1" || (value === null && !this.wallInFront)) this.openWall();
      else this._cameraWall = false;
    } else if (what === "tiles") {
      // the first screen's tiles (#813, #860): the plan's, so every phone of the home shows the same. The page that asks may
      // be shut before Undo is pressed, so Undo is offered from here
      const { tiles, say } = JSON.parse(value!) as TilesSave;
      const put = (list: TilesSave["tiles"]) => {
        const b = this.data.building;
        if (b && this.canEdit) this.editPlan({ ...b, settings: { ...b.settings, home_tiles: list } });
      };
      const was = this.data.building?.settings.home_tiles ?? null;
      put(tiles);
      void import("./undo-bar.ts").then((m) => m.offerUndo({ text: say, undo: () => put(was), from: this }));
    } else if (what === "tiles-on") {
      const { all, say } = JSON.parse(value!) as { all: boolean; say: string };
      const was = prefs.get("tiles_on");
      const put = (v: string | null) => (prefs.set("tiles_on", v), this.readPrefs());
      put(all ? "all" : "phone");
      void import("./undo-bar.ts").then((m) => m.offerUndo({ text: say, undo: () => put(was), from: this }));
    } else if (what === "this-device") this.openSettings("screen");
    else if (what === "views") {
      // the saved views as they were named, ordered and thinned out in the menu (#823)
      const { views, start } = JSON.parse(value!) as { views: SavedView[]; start: string | null };
      const b = this.data.building;
      if (b && this.canEdit) this.editPlan({ ...b, settings: { ...b.settings, views, start_saved_view: start } }, "views");
    }
    else if (what === "home-switch") this.switchHome(value!);
    else if (what === "tt") this.toggleTimeTravel();
    else if (what === "share") void this.openShare();
    else if (what === "ha-menu") this.dispatchEvent(new CustomEvent("hass-toggle-menu", { bubbles: true, composed: true }));
    // the editor opens where one is (#249)
    else if (what === "editor") this.openInEditor(this._floorId, this._roomId);
    else if (what === "extensions") this.setMode("extensions");
    else if (what === "settings") this.openSettings(value);
    else if (what === "notices") this._noticesHidden = "";
    else if (what === "solo") saveSolo((this._solo = value === "1"));
    else if (what === "clean") this.setClean(true);
    else if (what === "walk" && this._plan2d) {
      // from the flat plan: the 3D view first
      this.setPlan2d(false);
      void this.updateComplete.then(() => (this.view3d() as unknown as { barDo(what: string, value: null): void } | null)?.barDo("walk", null));
    } else (this.view3d() as unknown as { barDo(what: string, value: string | null): void } | null)?.barDo(what, value);
    // the 3D view draws first; then the bar reads what changed
    setTimeout(() => this.viewBar()?.requestUpdate(), 60);
  };

  /** What lies over the 3D view: its cards and windows keep clear of it (#762). */
  private readonly overView = (): (Element | null)[] => [...(this.viewBar()?.plates() ?? []), this.renderRoot.querySelector("h3d-room-panel"), this.renderRoot.querySelector("h3d-time-bar"), this.renderRoot.querySelector(".fp3d-demo-chip")];

  private freeTimer: ReturnType<typeof setTimeout> | undefined;
  private stageSeen: ResizeObserver | null = null;

  private sheetPlace = { bottom: 0, right: 0 };
  private readonly onSheetPlace = (e: CustomEvent<{ bottom: number; right: number }>): void => {
    this.sheetPlace = e.detail;
    // the floors make room for a device's sheet: they would look out from behind it
    this.viewBar()?.toggleAttribute("under-sheet", e.detail.bottom + e.detail.right > 0);
    this.measureFree();
  };

  /** What the bar covers while it shows, for the size it was measured at; `scale`: the row of a phone's colour scale. */
  private barOver: { size: string; free: Covered; scale: number } | null = null;

  /** "Off" beside the colour scale (#822); the way back is a tap, and later in the menu. */
  private readonly onHeatOff = (e: Event): void => {
    const had = prefs.get("heat");
    prefs.set("heat", "none");
    this.readPrefs();
    const undo = () => {
      if (had === null) prefs.set("heat", null);
      else prefs.set("heat", had);
      this.readPrefs();
    };
    this.viewBar()?.say({ text: this.t("heat_is_off"), from: e.target as Element, undo: had === "none" ? undefined : undo });
  };

  /**
   * How much of the picture the rows and an open room's panel cover, for the 3D view (`free`, #813): the house goes into what
   * is left. Measured after the page has settled, and handed on only when it changed.
   */
  private readonly measureFree = (): void => {
    clearTimeout(this.freeTimer);
    this.freeTimer = setTimeout(() => {
      const m = this.edges();
      if (!m) return;
      const { view, free } = m;
      const was = view.free;
      if (was && was.top === free.top && was.right === free.right && was.bottom === free.bottom && was.left === free.left && was.wide === free.wide) return;
      view.free = free;
    }, 60);
  };

  /** What covers the picture's edges now, and everything over it at its place. Hidden controls keep theirs, so that nothing jumps when they come back (#820, #825). */
  private edges(): { view: HTMLElement & { free: Covered | null }; free: Covered } | null {
    const view = this.renderRoot?.querySelector<HTMLElement & { free: Covered | null }>("h3d-view3d");
    const wrap = view?.parentElement;
    if (!view || !wrap || this._mode !== "view") return null;
    this.stageSeen ??= typeof ResizeObserver === "function" ? new ResizeObserver(this.placeNow) : null;
    this.stageSeen?.observe(wrap);
    const box = view.getBoundingClientRect();
    const size = `${Math.round(box.width)}x${Math.round(box.height)}`;
    const kept = this._clean && this.barOver?.size === size ? this.barOver : null;
    const free = { ...(kept?.free ?? this.viewBar()?.covered?.(box) ?? { top: 0, right: 0, bottom: 0, left: 0 }) };
    if (!kept) wrap.style.setProperty("--vb-top", `${free.top}px`);
    // the phone's own row at the top (its time, its battery): the corner stands 10 px below it
    const corner = view.shadowRoot?.querySelector(".fp3d-corner");
    if (corner && !kept) free.top = Math.max(free.top, Math.round(parseFloat(getComputedStyle(corner).top) - 10) || 0);
    const edge: Covered = { ...free, right: 0, left: 0 };
    // the bar of the time travel, where no line of the view bar stands on it
    const past = this.renderRoot.querySelector("h3d-time-bar")?.shadowRoot;
    const pastBar = past?.querySelector(".bar")?.getBoundingClientRect();
    if (pastBar?.height) edge.bottom = free.bottom = Math.max(free.bottom, Math.round(box.bottom - pastBar.top));
    // counted from the bar's own foot: on a phone it reaches below the picture, to the end of the tabs
    const host = (this.viewBar() as unknown as Element | null)?.getBoundingClientRect?.();
    if (!kept) wrap.style.setProperty("--vb-below", `${free.bottom + Math.max(0, Math.round((host?.bottom ?? 0) - box.bottom))}px`);
    const over = { size, free: { ...free }, scale: 0 };
    const room = this.renderRoot.querySelector("h3d-room-panel");
    const r = room?.getBoundingClientRect();
    if (room && r && r.width && r.height) {
      this.stageSeen?.observe(room);
      // a sheet from the foot, or a panel beside the house
      const side = r.width > box.width * 0.6 ? "bottom" : r.left - box.left > box.right - r.right ? "right" : "left";
      const by = Math.round(side === "bottom" ? box.bottom - r.top : side === "right" ? box.right - r.left : r.right - box.left);
      // the list of floors rests meanwhile: its place is the room's
      if (side !== "bottom" && this._floorList) free[side === "right" ? "left" : "right"] = 0;
      free[side] = Math.max(free[side], by);
      edge[side] = Math.max(edge[side], by);
    }
    wrap.style.setProperty("--fp3d-tt-mid", `${Math.round((edge.left + box.width - edge.right) / 2)}px`);
    wrap.style.setProperty("--fp3d-tt-w", `${Math.round(box.width - edge.left - edge.right - 24)}px`);
    // a device's sheet over the house (sheet-frame.ts)
    // it tells its size from the window's edges, the picture may end before them (the tab bar of a phone)
    free.bottom = Math.max(free.bottom, Math.round(this.sheetPlace.bottom - (innerHeight - box.bottom)));
    const sheet = Math.round(this.sheetPlace.right - (innerWidth - box.right));
    // the list of floors rests while it is open, its place is the house's
    const bar = this.viewBar();
    if (bar?.besideSheet && this.sheetPlace.right + this.sheetPlace.bottom > 0 && !onPhone() && menuOpen()) Object.assign(free, bar.besideSheet(box.width, free, { left: edge.left, right: Math.max(edge.right, sheet) }));
    else free.right = Math.max(free.right, sheet);
    if (!this._clean) {
      this.places(view, box, edge, past);
      // a phone's scale is a row of its own: the house begins below it
      if (onPhone() && !this._roomId) over.scale = view.shadowRoot?.querySelector<HTMLElement>(".fp3d-legend")?.offsetHeight ?? 0;
      this.barOver = over;
    }
    free.top += (kept ?? over).scale;
    return { view, free };
  }

  /** At once, before the change is on the screen; the house follows a moment later. */
  private readonly placeNow = (): void => {
    this.edges();
    this.measureFree();
  };

  private partsSeen: { sizes: ResizeObserver; parts: Element[]; tree: MutationObserver } | null = null;

  /** The clock, the room's row, the floors, a warning, the maps' buttons: each at its place (view-places.ts), again when one of them changes. */
  private places(view: HTMLElement, box: DOMRect, edge: Covered, past: ShadowRoot | null | undefined): void {
    const bar = this.viewBar();
    const stage = view.shadowRoot?.querySelector(".fp3d-stage");
    if (!bar?.place || !stage) return;
    const clock = past?.querySelector(".clock");
    // a menu of the bar opens where the room's menu stands, and may be shorter: the room's rests, at its size, until it closes
    this.renderRoot.querySelector("h3d-room-panel")?.toggleAttribute("data-away", !!bar.sheet);
    const parts = bar.place({ view, stage: { w: box.width, h: box.height, ...edge }, taken: clock ? [clock] : [], menu: menuOpen(), past: !!past });
    if (typeof ResizeObserver !== "function" || typeof MutationObserver !== "function") return;
    if (!this.partsSeen) {
      const tree = new MutationObserver((all) => {
        // what comes and goes, not the many icons of the devices
        const part = (n: Node) => n instanceof Element && (n.localName.startsWith("fp3d-") || n.matches(".fp3d-corner, .fp3d-clock, .fp3d-clockrow, .fp3d-thumbs"));
        // the bar's own rows come back in the same breath: they are drawn before anything is measured
        if (all.some((m) => [...m.addedNodes, ...m.removedNodes].some(part))) void bar.updateComplete.then(this.placeNow);
      });
      this.partsSeen = { sizes: new ResizeObserver(this.placeNow), parts: [], tree };
      tree.observe(stage, { childList: true });
      window.addEventListener(MENU_EVENT, this.placeNow);
    }
    const { sizes, parts: had } = this.partsSeen;
    if (had.length === parts.length && had.every((e, i) => e === parts[i])) return;
    sizes.disconnect();
    for (const e of parts) sizes.observe(e);
    this.partsSeen.parts = parts;
  }

  /** The view bar says how the house is: a warning needs no line of its own in the picture (#811). */
  private stateShown(bar: BarContext): boolean {
    if (this._clean || this._walking || this._cameraWall || bar.timeTravel) return false;
    return onPhone() ? !bar.roomId : this._column || barLevel(bar) === "house";
  }

  private readonly barView = () => this.view3d() as unknown as BarView | null;

  private renderHomeSwitcher(slot: string | typeof nothing) {
    if (!this.canEdit || !this.hass || this._tablet) return nothing;
    return html`<h3d-home-switcher
      slot=${slot}
      .hass=${this.rawHass}
      .home=${this.data.homeId}
      @home-settings=${() => this.openSettings("homes", "homes")}
      @home-open=${(e: CustomEvent<{ home: string | null }>) => this.openHome(e.detail.home ?? undefined)}
    ></h3d-home-switcher>`;
  }

  /** Restart hint, save errors and unsaved edits from an earlier session. */
  /** This device's accent: the one picked here, else the HA theme's while the look follows it (#38). */
  private shownAccent(): string | null {
    return shownAccent(this._theme, this._accent, this.hass, (n) => getComputedStyle(this).getPropertyValue(n));
  }

  private accentStyle(): string {
    return accentVars(this.shownAccent());
  }

  /**
   * (The editor has a "3D" of its own among its views: its way out says "Done", #920.)
   *
   * The header of the editor, Extensions and Settings (#755): these pages are a step away from the house, so it is the way
   * back, the page's name, the home in the editor, and the save line. The 3D view has none.
   */
  private renderHeader(noticeCount: number) {
    return html`<header class="fp3d-header">
      <button class="fp3d-to-view" @click=${() => this.setMode("view")}>${uiIcon("back")} ${this.t(this._mode === "editor" ? "done" : "view_3d")}</button>
      <h1>${this.t(this._mode === "extensions" ? "ext_tab" : this._mode === "settings" ? "settings" : "editor")}</h1>
      ${this._mode === "editor" ? this.renderHomeSwitcher(nothing) : nothing}
      <span class="fp3d-grow"></span>
      ${this.renderSaveLine(noticeCount)}
    </header>`;
  }

  /**
   * The save line (#249): who the last change was saved for, a dot alone on a phone; the Settings page has its own
   * (#248). A badge with the number of notices brings back the messages put away.
   */
  private renderSaveLine(noticeCount: number) {
    const state = this.data.saveState;
    const text = state === "idle" || this._mode === "settings" ? "" : this.t(state === "saving" ? "saving" : state === "saved" ? "st_saved_home" : "save_error");
    const shown = noticeCount > 0 && this._noticesHidden !== this.noticeKey;
    return html`<span class="fp3d-save fp3d-save-${text ? state : "idle"}" role="status" aria-live="polite">
        ${text ? html`<span class="fp3d-save-dot" aria-hidden="true"></span><span class="fp3d-save-text">${text}</span>${state === "saved" ? html`<span class="fp3d-save-short" aria-hidden="true">${this.t("saved")}</span>` : nothing}` : nothing}
      </span>
      ${noticeCount
        ? html`<button
            class="fp3d-note-badge"
            aria-expanded=${shown ? "true" : "false"}
            aria-label=${this.t("notices_badge", { n: noticeCount })}
            title=${this.t("notices_badge", { n: noticeCount })}
            @click=${() => (this._noticesHidden = shown ? this.noticeKey : "")}
          >
            <span>${noticeCount}</span>
          </button>`
        : nothing}`;
  }

  /** Which notices show now: a new one (another key) pops up again after the last ones were put away. */
  private noticeKey = "";

  /**
   * The notices (#249): update ready, restart needed, a repaired plan, a failed save, unsaved edits from an earlier
   * session. The clean view keeps only the update notice (#60). Each has a key, so a new one pops up again.
   */
  private noticeList(clean: boolean): { key: string; body: TemplateResult }[] {
    const d = this.data;
    const notices: { key: string; body: TemplateResult }[] = [];
    // an old bundle in the browser or the companion app: a reload helps, a restart does not
    const update = this.renderUpdateNotice();
    if (update) notices.push({ key: `update:${d.updateNotice}`, body: update });
    if (clean) return notices;
    if (d.needsRestart && d.versionGap !== "frontend") {
      notices.push({ key: "restart", body: html`<div class="fp3d-notice fp3d-notice-warn"><span>${d.backendVersion ? this.t("needs_restart", { version: d.backendVersion, frontend: d.frontendVersion }) : this.t("needs_restart_old")}</span></div>` });
    }
    // a stored plan the backend repaired or cannot read (#165)
    const problem = d.planProblem;
    if (problem && !this._tablet) {
      const text = problem.code === "plan_repaired" ? this.t("plan_repaired", { parts: (problem.dropped ?? []).length }) : problem.code === "plan_too_new" ? this.t("plan_too_new") : this.t("plan_invalid", { error: problem.message });
      notices.push({ key: `plan:${problem.code}`, body: html`<div class="fp3d-notice fp3d-notice-${problem.code === "plan_repaired" ? "warn" : "error"}" role="status"><span>${text}</span></div>` });
    }
    if (d.saveState === "error" && d.saveError) {
      notices.push({ key: "save", body: html`<div class="fp3d-notice fp3d-notice-error"><span>${this.t("save_failed_detail", { error: d.saveError })}</span></div>` });
    }
    if (d.draft && this.canEdit && !this._tablet) {
      const at = formatDateTime(d.draft.savedAt, timeStyleOf(this.hass));
      // edits that would replace a newer plan (#378) say so, and restoring keeps the plan shown as a restore point
      const newer = d.draftNewer;
      const found = !d.draft.home ? "draft_found_old" : newer ? "draft_found_newer" : "draft_found";
      notices.push({
        key: `draft:${d.draft.savedAt}`,
        body: html`<div class="fp3d-notice">
          <span>${d.conflict ? this.t("save_conflict") : this.t(found, { time: at })}</span>
          <button class="fp3d-btn fp3d-primary" @click=${() => void d.restoreDraft()}>${this.t(d.conflict ? "draft_restore_conflict" : newer ? "draft_restore_newer" : "draft_restore")}</button>
          <button class="fp3d-btn" @click=${() => d.discardDraft()}>${this.t("draft_discard")}</button>
        </div>`,
      });
    }
    // sensors linked to doors and windows by themselves wait for a yes (#817)
    const fresh = d.building?.opening_links_new?.length ?? 0;
    if (fresh && this.canEdit && !this._tablet && this._mode !== "settings") {
      notices.push({
        key: `links:${fresh}`,
        body: html`<div class="fp3d-notice" role="status">
          <span>${this.t(fresh === 1 ? "faults_new_notice_one" : "faults_new_notice", { n: fresh })}</span>
          <button class="fp3d-btn fp3d-primary" @click=${() => this.openSettings("general", "plan_faults")}>${this.t("faults_look")}</button>
        </div>`,
      });
    }
    const adding = this.canEdit && !this._tablet ? this.leftNow()?.notice() : null;
    if (adding) notices.push(adding);
    else if (this.canEdit && !this._tablet && !this._leftOpen) {
      const left = packsToAdd(d.packsLeft, d.packsLeft ? favouriteTypes() : [], d.packs);
      const offer = languageOffer();
      if (left.length || offer) notices.push({ key: `left:${[offer?.id, ...left.map((p) => p.id)]}`, body: this.renderLeft(left, d.packsLeft?.ships ?? 0, offer) });
    }
    if (this.lateParts.size) {
      const failed = [...this.lateParts].filter((p) => p.state === "failed");
      notices.push({
        key: `part:${failed.length ? "failed" : "slow"}`,
        body: html`<div class="fp3d-notice" role="status">
          <span>${this.t(failed.length ? "part_failed" : "load_slow")}</span>
          ${failed.length ? html`<button class="fp3d-btn fp3d-primary" @click=${() => failed.forEach((p) => p.retry())}>${this.t("load_retry")}</button>` : nothing}
        </div>`,
      });
    }
    if (d.missing.length && this.canEdit) {
      notices.push({
        key: `missing:${d.missing}`,
        body: html`<div class="fp3d-notice fp3d-notice-warn" role="status">
          <span>${this.t("missing_items", { packs: d.missing.join(", ") })}</span>
          <button class="fp3d-btn" @click=${() => void d.reloadWhenSaved()}>${this.t("reload_page")}</button>
        </div>`,
      });
    }
    return notices;
  }

  /** Small parts of a page that are late or did not come (#779). */
  private readonly lateParts = new Set<LateLoad>();
  private readonly onLatePart = (e: Event): void => {
    const part = (e as CustomEvent<LateLoad>).detail;
    if (part.state === "ready" || part.state === "waiting") this.lateParts.delete(part);
    else this.lateParts.add(part);
    this.requestUpdate();
  };

  /** The preview of these packs is open: the message waits in case nothing is added. */
  private _leftOpen = false;
  private leftView: LeftView | null = null;

  /** "Add these 4" (#814), once its code is here: this panel may be a new one, put up while the packs are added. */
  private leftNow(): LeftView | null {
    if (!leftPart) return null;
    return (this.leftView ??= new leftPart.LeftView({
      hass: () => this.hass,
      root: () => this.renderRoot,
      update: () => (this.requestUpdate(), this.updateComplete),
      changed: (all) => {
        if (all) this.data.packsLeft = null;
        if (this.data.packsLoaded) void this.data.reloadPacks();
      },
      shows: () => this.canEdit && !this._tablet,
      preview: (ids) => ((this._leftOpen = true), this.openPacks({ ids })),
      later: () => void this.data.leftTold(languageOffer()?.language),
    }));
  }

  /** Adds these packs at once, without the editor. Its code that does not come is said like that of every part (#779). */
  private addLeftPacks(packs: LeftPack[], language?: string): void {
    need(loadLeftPart);
    void loadLeftPart().then(
      () => this.leftNow()?.add(packs, language),
      () => undefined,
    );
  }

  /**
   * The packs that no longer come with Home 3D (#729): said once, to an editor, with one way to add those in use again.
   * `offer`: this page's language is one of them (#791). Then the whole message is in that language, and one press adds
   * its pack and the others.
   */
  private renderLeft(left: { id: string; name: string }[], ships: number, offer: LanguageOffer | null): TemplateResult {
    const n = left.length;
    const vars = { ships, n, packs: left.map((p) => p.name).join(", ") };
    const what = n === 1 ? "left_text_one" : "left_text";
    if (offer) {
      const t = offer.texts;
      return html`<div class="fp3d-notice" role="status" lang=${offer.language}>
        <span><b>${t.lang_offer}</b> ${n ? `${t.left_title} ${fillText(t[what], vars)}` : nothing}</span>
        <button class="fp3d-btn fp3d-primary" @click=${() => this.addLeftPacks([{ id: offer.id, name: offer.name }, ...left], offer.language)}>${t.lang_offer_add}</button>
        <button class="fp3d-btn" @click=${() => void this.data.leftTold(offer.language)}>${t.left_later}</button>
      </div>`;
    }
    return html`<div class="fp3d-notice" role="status">
      <span><b>${this.t("left_title")}</b> ${this.t(what, vars)}</span>
      <button class="fp3d-btn fp3d-primary" @click=${() => this.addLeftPacks(left)}>${n === 1 ? this.t("left_add_one") : this.t("left_add", { n })}</button>
      <button class="fp3d-btn" @click=${() => (void this.data.leftTold(), this.openPacks())}>${this.t("left_all")}</button>
      <button class="fp3d-btn" @click=${() => void this.data.leftTold()}>${this.t("left_later")}</button>
    </div>`;
  }

  /** "More packs" over the page that is open (#818): the whole list, the packs of a kind, or one preview of the packs asked for. */
  private openPacks(ask: PacksAsk = {}): void {
    this._packsAsk = ask;
  }

  private closePacks(): void {
    this._packsAsk = null;
    this._leftOpen = false;
  }

  /** When the notices now showing appeared (ms, performance.now()): their buttons wait NOTICE_ARM_MS before they act. */
  private noticeShownAt = 0;
  private noticeShownKey = "";

  /**
   * The notices (#249) in a strip of their own under the header (#258): popped up over the page they covered Walk, the
   * floors row and the editor's toolbar. The plan and the 3D view are only made shorter, never covered. A tap aimed at a
   * control that the strip has just moved lands on it instead, so its buttons do nothing for NOTICE_ARM_MS after it
   * appears. "Hide" puts them away until another one comes; the badge on the save line brings them back.
   */
  private renderNotices(notices: { key: string; body: TemplateResult }[]) {
    if (!notices.length || this._noticesHidden === this.noticeKey) {
      this.noticeShownKey = "";
      return nothing;
    }
    if (this.noticeShownKey !== this.noticeKey) {
      this.noticeShownKey = this.noticeKey;
      this.noticeShownAt = performance.now();
    }
    return html`<div class="fp3d-notices" role="region" aria-label=${this.t("notices")} @click=${{ handleEvent: (e: Event) => this.guardNoticeTap(e), capture: true }}>
      <div class="fp3d-notices-list">${notices.map((n) => n.body)}</div>
      <button class="fp3d-btn fp3d-notices-hide" @click=${() => (this._noticesHidden = this.noticeKey)}>${this.t("notices_hide")}</button>
    </div>`;
  }

  /** Swallows a tap on the notices that came too soon after they appeared: it was aimed at what was there before (#258). */
  private guardNoticeTap(e: Event): void {
    if (noticeTapTooSoon(this.noticeShownAt, performance.now())) {
      e.stopPropagation();
      e.preventDefault();
    }
  }

  /**
   * "Updated, tap to reload" (#60): this page runs older JavaScript than Home Assistant serves now (a new version, or
   * the same one rebuilt). It never reloads by itself; the button waits for edits still being saved and does nothing
   * while the last save failed, so no edit is lost. Shown in the clean view too: wall tablets are never reloaded.
   */
  private renderUpdateNotice() {
    const d = this.data;
    const state = d.updateNotice;
    if (!state) return null;
    // a new version names both (with the companion-app hint); the same version rebuilt just says it was updated
    const text = d.backendVersion !== d.frontendVersion ? this.t("needs_reload", { frontend: d.frontendVersion, backend: d.backendVersion ?? "?" }) : this.t("update_ready");
    return html`<div class="fp3d-notice fp3d-notice-warn fp3d-notice-update" role="status">
      <span>${text}${state === "ready" ? nothing : html` ${this.t(state === "saving" ? "update_saving" : "update_unsaved")}`}</span>
      <button class="fp3d-btn" ?disabled=${state === "unsaved"} @click=${() => void d.reloadWhenSaved()}>${this.t("reload_page")}</button>
    </div>`;
  }

  /** The pages that load late (#52, #779). */
  private readonly latePages = {
    editor: new LateLoad(loadEditor, (state) => this.pageLoad(state, "_editorReady")),
    extensions: new LateLoad(loadExtensionsPage, (state) => this.pageLoad(state)),
    packs: new LateLoad(loadPacksPage, (state) => this.pageLoad(state)),
    settings: new LateLoad(loadSettings, (state) => this.pageLoad(state, "_settingsReady")),
  };

  private pageLoad(state: LoadState, ready?: "_editorReady" | "_settingsReady"): void {
    if (state === "ready" && ready) this[ready] = true;
    this.requestUpdate();
  }

  /** The page while its code is fetched: that it loads, that the connection is slow, or why it failed and a new try. */
  private renderLate(page: LateLoad, cls = "") {
    page.start();
    const text = page.state === "failed" ? `${this.t("load_error")}: ${page.error}` : this.t(page.state === "slow" ? "load_slow" : page.state === "stuck" ? "load_stuck" : "loading");
    return html`<div class="fp3d-empty ${cls}" role="status">
      <p>${text}</p>
      ${page.state === "failed" ? html`<button class="fp3d-btn fp3d-primary" @click=${() => page.retry()}>${this.t("load_retry")}</button>` : nothing}
      ${page.state === "stuck" ? html`<button class="fp3d-btn" @click=${() => void this.data.reloadWhenSaved()}>${this.t("reload_page")}</button>` : nothing}
    </div>`;
  }

  /** The extensions page (built-in features, fun extras, packs); it comes with the editor bundle. */
  private renderExtensions() {
    void this.data.loadLibrary();
    if (!this._editorReady) return this.renderLate(this.latePages.editor);
    // a chunk of the editor bundle (#245): the page shows once its code is there
    if (!customElements.get("h3d-extensions")) return this.renderLate(this.latePages.extensions);
    return html`<h3d-extensions
      class="fp3d-body"
      .hass=${this.rawHass}
      .canEdit=${this.data.canEdit}
      .packs=${this.data.packs}
      .building=${this.data.building}
      .card=${this._extFocus}
      .addLink=${this._addLink}
      @adder-close=${() => {
        dropAddLink();
        this._addLink = null;
      }}
      @building-edit=${(e: CustomEvent<Building>) => this.editPlan(e.detail)}
      @view-change=${this.onViewChange}
      @packs-changed=${() => {
        dropAddLink();
        void this.data.reloadPacks();
      }}
    ></h3d-extensions>`;
  }

  /** "More packs" (#818): the pack browser over the page that is open. A chunk of the editor bundle. */
  private renderPacks(ask: PacksAsk) {
    void this.data.loadLibrary();
    if (!customElements.get("h3d-packs-page")) return this.renderLate(this.latePages.packs, "fp3d-settings-wait");
    return html`<h3d-packs-page
      .hass=${this.rawHass}
      .packs=${this.data.packs}
      .ask=${ask}
      @packs-close=${() => this.closePacks()}
      @packs-changed=${() => void this.data.reloadPacks()}
      @view-change=${(e: CustomEvent<{ id: string }>) => {
        this.onViewChange(e);
        // Settings reads this screen's choices as it draws
        this.renderRoot.querySelector<LitElement>("h3d-settings-page")?.requestUpdate();
      }}
    ></h3d-packs-page>`;
  }

  /** The Settings page (#139), a dialog over the page behind it (#496): its own bundle, loaded the first time the tab opens. */
  private renderSettings(b: Building) {
    if (!this._settingsReady) return this.renderLate(this.latePages.settings, "fp3d-settings-wait");
    // Back to the page's plain address (#322) is a fresh page: its first section
    return keyed(this.settingsKey, html`<h3d-settings-page
      .hass=${this.rawHass}
      .building=${b}
      .canEdit=${this.data.canEdit}
      .packs=${this.data.packs}
      .t=${this.translator}
      .section=${this._settingsAt.section}
      .focusId=${this._settingsAt.id}
      .saveState=${this.data.saveState}
      .homeName=${this.data.homeName ?? ""}
      .homeId=${this.data.homeId}
      .lastView=${this.lastView}
      .loadEditor=${loadEditor}
      .backTo=${this.settingsFrom === "settings" ? "view" : this.settingsFrom}
      .version=${this.versions()}
      @settings-back=${() => this.setMode(this.settingsFrom === "settings" ? "view" : this.settingsFrom)}
      @settings-edit=${(e: CustomEvent<{ building: Building; key: string | null }>) => this.editPlan(e.detail.building, e.detail.key)}
      @device-change=${() => (this.readPrefs(), this.requestUpdate())}
      @settings-action=${this.settingsAction}
      @home-reload=${() => void this.data.reopen()}
      @home-open=${(e: CustomEvent<{ home: string | null }>) => this.openHome(e.detail.home ?? undefined)}
      @settings-nav=${(e: CustomEvent<{ section: string | null; id: string | null }>) => {
        // each section of the Settings page is an entry of the history (#322)
        this._settingsAt = { section: e.detail.section, id: e.detail.id };
        navPage(this.pageNow());
      }}
    ></h3d-settings-page>`);
  }

  private versionsMemo: { frontend: string; backend: string | null } | undefined;

  /** The versions for Settings › Advanced › About (#248), the same object while they stay the same. */
  private versions(): { frontend: string; backend: string | null } {
    const frontend = String(this.data.frontendVersion);
    const backend = this.data.backendVersion ?? null;
    if (this.versionsMemo?.frontend !== frontend || this.versionsMemo.backend !== backend) this.versionsMemo = { frontend, backend };
    return this.versionsMemo;
  }

  /** The main texts for the Settings page's bundle (it has no table of its own beyond its new texts). */
  private readonly translator = (key: string, vars?: Record<string, string | number>) => translate(this.hass, key as I18nKey, vars);

  private renderEditor(b: Building) {
    // the library (#44) is only loaded for the editor and the extensions page
    void this.data.loadLibrary();
    if (!this._editorReady) return this.renderLate(this.latePages.editor);
    return html`<h3d-editor
      class="fp3d-body"
      .hass=${this.rawHass}
      .canEdit=${this.data.canEdit}
      .home=${this.data.homeId}
      .homeName=${this.data.homeName}
      .history=${this.undoHistory}
      .building=${b}
      .narrow=${this.narrow}
      .packs=${this.data.packs}
      .agents=${this.data.speaks(7)}
      @packs-changed=${() => void this.data.reloadPacks()}
      @director-here=${() => (this._director = directorOnHere())}
      @voice-here=${() => {
        this._voiceHere = voiceOnHere();
        this._screen = screenName();
      }}
      @mic-probe=${() => loadVoice().then(() => (this._micProbe = true)).catch(() => undefined)}
      @open-extensions=${() => this.setMode("extensions")}
      @load-sample=${() => void this.loadSample()}
      @home-open=${(e: CustomEvent<{ home: string | null }>) => this.openHome(e.detail.home ?? undefined)}
      @building-changed=${(e: CustomEvent<{ building: Building }>) => this.data.edit(e.detail.building)}
    ></h3d-editor>`;
  }

  /** Focus goes on to the room panel once the room is chosen, not back to the page (#259, V19). */
  private async focusRoomPanel(): Promise<void> {
    await this.updateComplete;
    await customElements.whenDefined("h3d-room-panel");
    await (this.renderRoot.querySelector("h3d-room-panel") as (HTMLElement & { focusHeading?: () => Promise<void> }) | null)?.focusHeading?.();
  }

  /**
   * "Edit room" (#249) from the room panel, "Edit" from the view bar: the editor opens on that floor with the
   * room chosen (it used to take about five taps and lost the place). Replaces the editor's old ⚙ menu as the way in.
   */
  private openInEditor(floorId: string | null, roomId: string | null): void {
    if (!this.canEdit || this._tablet) return;
    this.setMode("editor");
    void loadEditor().then(async () => {
      this._editorReady = true;
      await this.updateComplete;
      const ed = this.renderRoot.querySelector<HTMLElement & { goToRoom(floor: string | null, room: string | null): boolean; updateComplete: Promise<unknown> }>("h3d-editor");
      await ed?.updateComplete;
      ed?.goToRoom(floorId, roomId);
    }, () => undefined);
  }

  private renderView(b: Building) {
    if (!b.floors.length || !b.floors.some((f) => f.rooms.length)) {
      return html`<div class="fp3d-empty">
        <p>${this.t(this.canEdit ? "no_building_admin" : "no_building")}</p>
        ${this.canEdit
          ? html`<button class="fp3d-btn fp3d-primary" @click=${() => this.setMode("editor")}>${this.t("open_editor")}</button>
              <button class="fp3d-btn" @click=${() => void this.loadSample()}>${this.t("home_sample")}</button>
              <p class="fp3d-phone-only">${this.t("phone_hint")}</p>`
          : nothing}
        ${this.wayBack()}
      </div>`;
    }
    const tt = this.tt.active;
    // a sample / demo home: devices this Home Assistant lacks show fixed demo states (#100)
    const hass = this.viewHass(this.rawHass!, b);
    this.shownHass = hass;
    const bar = this.barContext(b, this.noticeList(false).length);
    const check = this._barSheet === "check";
    return html`
      <div
        class="fp3d-stage-wrap ${this.rest.resting ? "fp3d-rest" : ""} ${check ? "fp3d-now-check" : ""} ${this.roomPanelShown && !check ? "fp3d-room-open" : ""} ${tt ? "fp3d-tt" : ""} ${this._column && !this.rest.resting && !this._walking ? "fp3d-column" : ""} ${this._tilesOn && !this._roomId && !this._clean && !tt && !this.wallInFront && !check ? "fp3d-shelf" : ""}"
      >
        <h3d-view3d
          class="fp3d-body"
          .bar=${true}
          .canEdit=${this.data.canEdit && !this._tablet}
          .noSettings=${this._tablet}
          .home=${this.data.homeId}
          .hass=${hass}
          .replay=${this.tt.session?.replay ?? null}
          .building=${b}
          .packs=${this.data.packs}
          .plan2d=${this._plan2d}
          .floorStack=${this._floorStack}
          .roomLabels=${this._roomNames}
          .hiddenTypes=${this._hidden}
          .furnitureOn=${this._furnitureOn}
          .pulse=${this._pulse}
          .floorThumbs=${this._floorList}
          .keepView=${this._keepView}
          .angleLock=${this._angleLock}
          .windowSpill=${this._windowSpill}
          .sunHeight=${this._sunHeight}
          .navButtons=${this._navButtons}
          ?trail=${this._trail}
          .cameraWall=${this._cameraWall && !tt}
          @camera-wall-close=${() => (this._cameraWall = false)}
          @camera-wall-open=${() => this.openWall()}
          .wallUnder=${this.wallCovered}
          @camera-wall-under=${(e: CustomEvent<boolean>) => (this._wallUnder = e.detail)}
          .clean=${this._clean}
          .cleanButton=${true}
          @status-change=${() => setTimeout(() => (this.rest.look(), this.viewBar()?.requestUpdate(), this.renderRoot.querySelector<HTMLElement & { refresh?(): void }>("h3d-rest-view")?.refresh?.()), 0)}
          .rest=${this.restPicture()}
          .dimmed=${this.rest.resting}
          @walk-change=${(e: CustomEvent<boolean>) => (this._walking = e.detail)}
          @clean-toggle=${this.onEye}
          .weather=${this._weather}
          .flows=${this._flows}
          @flow-key-foot=${(e: CustomEvent<string>) => this.style.setProperty("--flow-foot", `${+e.detail - Math.round(this.getBoundingClientRect().top)}px`)}
          .holograms=${this._holos && !this.rest.resting}
          @flows-set=${(e: CustomEvent<boolean>) => {
            this._flows = e.detail;
            // what had the focus goes with the flow: back to what opened it (#871)
            const at = (this.renderRoot as ShadowRoot).activeElement;
            if (!e.detail && (!at || at === this.view3d())) void this.updateComplete.then(() => this.viewBar()?.focusPower());
            setPrefQuietly("flows", e.detail ? "1" : "0");
          }}
          @flow-setup=${(e: CustomEvent<string | undefined>) => this.openEditorAt(e.detail === "board" ? "energy:board" : "energy")}
          @holos-set=${(e: CustomEvent<boolean>) => {
            this._holos = e.detail;
            prefs.set("holos", e.detail ? "1" : "0");
          }}
          @saved-at=${() => this.viewBar()?.requestUpdate()}
          @cards-info=${(e: CustomEvent<{ total: number; hidden: number }>) => {
            this._cards = e.detail;
          }}
          .alertsInBar=${this.stateShown(bar)}
          .overView=${this.overView}
          @window-open=${() => {
            // one window at a time (#761)
            this.setStylesOpen(false);
            this.viewBar()?.open(null);
          }}
          .doorPins=${this._doorPins}
          .motionPins=${this._motionPins}
          .vacuumMaps=${this._vacuumMaps}
          .health=${this._health}
          .healthBattery=${this._healthBattery}
          .healthMinutes=${this._healthMinutes}
          .mesh=${this._mesh && meshAllowed(this.hass)}
          .alarm=${this._alarm}
          .director=${this._director}
          .voice=${this._voiceHere}
          .screen=${this._screen || null}
          .viewButtons=${true}
          .viewTools=${!this._tablet}
          .panelOpen=${this.roomPanelShown && !check}
          .floorId=${b.floors.length > 1 ? this._floorId : (b.floors[0]?.id ?? null)}
          .roomId=${this._roomId}
          .rooms=${viewRooms({ phone: this._plan2d, solo: this._solo, roomId: this._roomId })}
          .solo=${this._solo}
          .wallMode=${this._wallMode}
          .explode=${this._explode}
          .roofOpens=${this._roofOpens}
          .markerMode=${this.rest.resting ? "none" : this._markers}
          .pinSize=${this._pinSize}
          .heatMode=${this.rest.resting ? "none" : (this._heat ?? homeHeat(hass, b))}
          .theme=${this._theme}
          .zoomStyle=${this._zoomStyle || null}
          .zoomLate=${this._zoomLate}
          .zoomScope=${this._zoomScope}
          .clock=${this._clock}
          .clockLook=${this._clockLook}
          .clockWeather=${this._clockWeather}
          .accent=${this.shownAccent()}
          ?furnish=${this._furnish && !tt}
          .selectedFurniture=${this._selFurniture}
          @furniture-select=${(e: CustomEvent<{ id: string | null }>) => (this._selFurniture = e.detail.id)}
          @furniture-move=${this.moveFurniture}
          @device-select=${(e: CustomEvent<{ id: string | null }>) => (this._selDevice = e.detail.id)}
          @device-move=${this.moveDevice}
          .quality=${this._quality}
          ?showStats=${this._stats}
          @sheet-place=${this.onSheetPlace}
          @looking=${(e: CustomEvent<boolean>) => void this.viewBar()?.toggleAttribute("looking", e.detail)}
          @heat-off=${this.onHeatOff}
          @room-tap=${this.onRoomTap}
          @room-menu=${() => {
            // from its lights to all of the room
            this._menuRoom = this.roomPanelShown && !this._lightsRoom ? null : this._roomId;
            this._lightsRoom = null;
          }}
          @room-lights=${() => (this._menuRoom = this._lightsRoom = this._roomId)}
          @room-close=${() => this.closeRoom()}
          @open-extensions=${() => this.setMode("extensions")}
          @floor-tap=${(e: CustomEvent<{ floorId: string | null }>) => {
            this.houseLeft.floor(this._floorId, e.detail.floorId);
            this._floorId = e.detail.floorId;
            this._roomId = null;
          }}
          @back=${() => this.back()}
          @plan-change=${this.onPlanChange}
        ></h3d-view3d>
        ${this.roomPanelShown && !check
          ? (need(loadRoomPanel), html`<h3d-room-panel
              class="h3d-room-panel"
              @camera-look=${(e: CustomEvent<{ entity: string }>) => this.view3d()?.lookThrough(e.detail.entity)}
              .hass=${hass}
              ?readOnly=${tt}
              ?noLook=${this._plan2d}
              ?canEdit=${this.canEdit && !this._tablet}
              @plan-change=${this.onPlanChange}
              .room=${b.floors.flatMap((f) => zonesOf(f)).find((r) => r.id === this._roomId) ?? null}
              .floor=${b.floors.find((f) => zonesOf(f).some((r) => r.id === this._roomId)) ?? null}
              .building=${b}
              .confirmEntities=${asksFirst(this.hass!, b)}
              .sheets=${this._roomId ? (this.view3d()?.roomSheets(this._roomId) ?? null) : null}
              @sheet-open=${(e: CustomEvent<{ id: string }>) => this._roomId && this.view3d()?.openRoomSheet(this._roomId, e.detail.id)}
              .tvs=${this.roomTvs}
              ?lightsOnly=${!!this._lightsRoom && this._lightsRoom === this._roomId}
              @tv-open=${(e: CustomEvent<{ id: string }>) => this.view3d()?.openTv(e.detail.id)}
              @device-open=${this.onDeviceOpen}
              @choose-icons=${() => this.view3d()?.chooseIcons()}
              @close=${() => (this._menuRoom = null)}
            ></h3d-room-panel>`)
          : nothing}
        ${this.tt.session ? html`<h3d-time-bar .session=${this.tt.session} ?demo=${showsDemo(hass)}></h3d-time-bar>` : nothing}
        ${showsDemo(hass) && !this.tt.session ? html`<div class="fp3d-demo-chip" ?data-low=${this._flows} title=${this.t("demo_hint")}>${this.t("demo_chip")}</div>` : nothing}
        <h3d-view-bar
              .bare=${this._clean}
              ?room=${this.roomPanelShown && !check}
              .hass=${hass}
              .building=${b}
              .ctx=${bar}
              .view=${this.barView}
              @bar-do=${this.onBarDo}
              @view-change=${this.onViewChange}
              @bar-drawn=${this.measureFree}
              @bar-column=${(e: CustomEvent<{ column: boolean; list: boolean }>) => ((this._column = e.detail.column), (this._floorList = e.detail.list))}
              @bar-sheet=${(e: CustomEvent<BarSheet>) => {
                this._barSheet = e.detail;
                if (!e.detail) return;
                this.view3d()?.closeWindows();
              }}
              @bar-find=${(e: CustomEvent<SearchItem>) => this.renderRoot.querySelector<HTMLElement & { goTo(item: SearchItem): void }>("h3d-view3d")?.goTo(e.detail)}
              >${this.renderHomeSwitcher("home")}</h3d-view-bar
            >
        ${this._stylesOpen && !this._clean && this._mode === "view"
          ? (need(loadStylesDialog),
            html`<h3d-styles-dialog
              .hass=${this.rawHass}
              .styles=${b.settings.styles_custom}
              .building=${b}
              .canEdit=${this.canEdit}
              .current=${shownStyle(this._theme, this.hass, b.settings as StylePlan | undefined)}
              @view-change=${this.onViewChange}
              @styles-preview=${(e: CustomEvent<{ style: unknown }>) => (this.view3d() as (HTMLElement & { previewStyle?(s: unknown): void }) | null)?.previewStyle?.(e.detail.style)}
              @styles-change=${this.onStylesChange}
              @sheet-place=${this.onSheetPlace}
              @styles-close=${() => this.setStylesOpen(false)}
            ></h3d-styles-dialog>`)
          : nothing}
        ${this._furnish
          ? html`<div class="fp3d-furnish-bar">
              ${this._selFurniture
                ? html`<span>${this.furnitureName(this._selFurniture)}</span>
                    ${this.renderSizeFields(this._selFurniture)}
                    <button class="fp3d-chip" @click=${() => this.turnFurniture(-45)}>↺ 45°</button>
                    <button class="fp3d-chip" @click=${() => this.turnFurniture(45)}>↻ 45°</button>
                    <button class="fp3d-chip" title=${this.t("furn_mirror_hint")} @click=${() => this.editFurniture(this._selFurniture!, (f) => (f.mirror = !f.mirror))}>⇋ ${this.t("furn_mirror")}</button>
                    <button class="fp3d-chip fp3d-danger-chip" @click=${() => this.deleteFurniture()}>${this.t("delete")}</button>`
                : this._selDevice
                  ? html`<span>${entityName(this.hass, this._selDevice)}</span>
                      ${this.renderDeviceFields(this._selDevice)}
                      <button class="fp3d-chip" @click=${() => this.turnDevice(-this.turnStep())}>↺ ${this.turnStep()}°</button>
                      <button class="fp3d-chip" @click=${() => this.turnDevice(this.turnStep())}>↻ ${this.turnStep()}°</button>
                      <button class="fp3d-chip fp3d-danger-chip" @click=${() => this.deleteDevice()}>${this.t("delete")}</button>`
                  : html`<span>${this.t("furnish_hint")}</span>`}
              <button class="fp3d-chip fp3d-chip-on" @click=${() => ((this._furnish = false), (this._selFurniture = null), (this._selDevice = null))}>${this.t("done")}</button>
            </div>`
          : nothing}
        ${this.rest.phase !== "awake"
          ? html`<h3d-rest-view
              .hass=${hass}
              .source=${this.restSource}
              .prefs=${this.rest.prefs}
              .look=${this._clockLook}
              .weather=${b.settings.weather_entity ?? null}
              .roomId=${this.restRoom(b)}
              ?light=${this.hasAttribute("light")}
              ?contrast=${this.hasAttribute("contrast")}
              ?leaving=${this.rest.phase === "waking"}
              ?guard=${this.rest.guarded}
              @rest-finger=${(e: CustomEvent<{ id: number; down: boolean }>) => this.rest.finger(e.detail.id, e.detail.down)}
              @rest-dark=${(e: CustomEvent<boolean>) => ((this.restDark = e.detail), this.requestUpdate())}
            ></h3d-rest-view>`
          : nothing}
      </div>
    `;
  }

  private readonly restSource = () => this.view3d();

  /** How the 3D view rests: the same object while nothing changed. */
  private restPicture(): { drift: boolean; kit: RestKit } | null {
    if (!this.rest.resting) return null;
    const drift = !this.restDark && !!this.rest.prefs?.drift;
    if (this.restShown?.drift !== drift) this.restShown = { drift, kit: (customElements.get("h3d-rest-view") as unknown as { kit: RestKit }).kit };
    return this.restShown;
  }
  private restShown: { drift: boolean; kit: RestKit } | null = null;

  /** The room this tablet hangs in: the screen's name for Assist is a room's name. */
  private restRoom(b: Building): string | null {
    const name = this._screen.trim().toLowerCase();
    return (name && b.floors.flatMap((f) => f.rooms).find((r) => r.name.trim().toLowerCase() === name)?.id) || null;
  }

  static styles = [
    tokens,
    controls,
    css`
      .fp3d-badge {
        display: inline-block;
        margin-left: 6px;
        padding: 1px 8px;
        border-radius: 999px;
        background: #ffb547;
        color: #1a1204;
        font-size: 0.78em;
        font-weight: 700;
        line-height: 1.5;
        box-shadow: 0 0 10px rgba(255, 181, 71, 0.7);
        vertical-align: middle;
        white-space: nowrap;
        animation: fp3d-badge-in 1.6s ease-out 2;
      }
      @keyframes fp3d-badge-in {
        0% {
          box-shadow: 0 0 0 0 rgba(255, 181, 71, 0.9);
        }
        100% {
          box-shadow: 0 0 0 10px rgba(255, 181, 71, 0);
        }
      }
      :host {
        display: block;
        /* HA gives the custom panel's parent no explicit height, so 100% collapses. The parent may pad itself by the
           screen's safe areas (notches; some themes set them on every screen): those are taken off, or the panel is
           taller than the window and its bottom is cut off (#529). */
        height: calc(100vh - var(--safe-area-inset-top, 0px) - var(--safe-area-inset-bottom, 0px));
        background: var(--fp3d-bg);
        /* the screen's safe area at the foot, less what is off the height already: in the app it counted twice (#776).
           Everything in the panel uses this; only what covers the whole window takes env() itself. */
        --fp3d-safe-b: max(0px, env(safe-area-inset-bottom, 0px) - var(--safe-area-inset-bottom, 0px));
        --fp3d-safe-t: max(0px, env(safe-area-inset-top, 0px) - var(--safe-area-inset-top, 0px));
      }
      /* dvh only where the browser knows it: a line with var() is not dropped while it is read, so a WebView without
         dvh (Chrome before 108, the Fire 7) lost the height altogether and the 3D view stayed empty (idea: CasaNeon) */
      @supports (height: 100dvh) {
        :host {
          height: calc(100dvh - var(--safe-area-inset-top, 0px) - var(--safe-area-inset-bottom, 0px));
        }
      }
      .fp3d-app {
        position: relative;
        display: flex;
        flex-direction: column;
        height: 100%;
        min-height: 0;
      }
      /* one header row (#249): 56 px, nothing wraps */
      .fp3d-header {
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 0 12px 0 4px;
        height: 56px;
        box-sizing: border-box;
        border-bottom: 1px solid var(--fp3d-line);
        background: var(--fp3d-chrome-solid);
        flex: none;
        min-width: 0;
      }
      .fp3d-to-view {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        flex: none;
        min-height: 44px;
        padding: 0 14px 0 10px;
        margin-inline-start: 6px;
        border: 0;
        border-radius: 12px;
        background: none;
        color: var(--fp3d-accent);
        font: 600 15px var(--fp3d-font);
        cursor: pointer;
      }
      .fp3d-to-view:hover {
        background: color-mix(in srgb, var(--fp3d-text) 9%, transparent);
      }
      .fp3d-save-saved {
        animation: fp3d-saved 4s forwards;
      }
      @keyframes fp3d-saved {
        80% {
          opacity: 1;
        }
        to {
          opacity: 0;
          visibility: hidden;
        }
      }
      h3d-home-switcher {
        flex: 0 1 auto;
        min-width: 0;
      }
      /* the save line (#249): who it saved for, a dot before it; a notice is a badge beside it */
      .fp3d-save {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        white-space: nowrap;
        min-width: 0;
      }
      .fp3d-save-dot {
        width: 8px;
        height: 8px;
        border-radius: 50%;
        background: var(--fp3d-ok, #4ade80);
        flex: none;
      }
      .fp3d-save-short {
        display: none;
      }
      .fp3d-save-saving .fp3d-save-dot {
        background: var(--fp3d-muted);
      }
      .fp3d-save-error .fp3d-save-dot {
        background: var(--fp3d-danger);
      }
      .fp3d-note-badge {
        font: inherit;
        flex: none;
        display: inline-grid;
        place-items: center;
        min-width: 32px;
        height: 32px;
        padding: 0;
        border: none;
        background: none;
        cursor: pointer;
      }
      .fp3d-note-badge span {
        min-width: 22px;
        height: 22px;
        padding: 0 6px;
        box-sizing: border-box;
        border-radius: 999px;
        background: #ffb547;
        color: #1a1204;
        font-size: 12px;
        font-weight: 800;
        line-height: 22px;
        text-align: center;
      }
      h1 {
        font-family: var(--fp3d-title-font);
        font-weight: 700;
        font-size: 17px;
        letter-spacing: -0.01em;
        margin: 0 4px 0 8px;
        white-space: nowrap;
      }
      /* notices in a strip of their own under the header (#258, were pop-ups over the page, #249): they cover no
         control; the plan and the 3D view below only get shorter */
      .fp3d-notices {
        flex: none;
        display: flex;
        align-items: flex-start;
        gap: 8px;
        padding: 6px 12px;
        border-bottom: 1px solid var(--fp3d-line);
        background: var(--fp3d-chrome-solid);
        /* large text on a phone: the strip scrolls, or the tiles below it cover its last button (#814) */
        max-height: 45vh;
        overflow-y: auto;
      }
      .fp3d-notices-list {
        flex: 1;
        min-width: 0;
        display: grid;
        gap: 6px;
      }
      .fp3d-notices-hide {
        flex: none;
      }
      /* inside the strip a notice is a line of text and its buttons: the strip is its frame */
      .fp3d-notices .fp3d-notice {
        flex-wrap: nowrap;
        padding: 0 0 0 10px;
        border: 0;
        border-left: 3px solid var(--fp3d-line);
        border-radius: 0;
        background: none;
      }
      .fp3d-notices .fp3d-notice span {
        min-width: 0;
      }
      .fp3d-notices .fp3d-notice-warn {
        border-left-color: rgba(255, 181, 71, 0.8);
      }
      .fp3d-notices .fp3d-notice-error {
        border-left-color: rgba(255, 107, 139, 0.8);
      }
      .fp3d-notice {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px 12px;
        padding: 9px 12px;
        border-radius: 10px;
        border: 1px solid var(--fp3d-line);
        background: var(--fp3d-chrome-solid);
        font-size: 13.5px;
      }
      .fp3d-notice span {
        flex: 1;
        min-width: 200px;
      }
      .fp3d-notice-warn {
        border-color: rgba(255, 181, 71, 0.6);
        color: var(--fp3d-warm);
      }
      .fp3d-notice-error {
        border-color: rgba(255, 107, 139, 0.6);
        color: var(--fp3d-danger);
        word-break: break-word;
      }
      .fp3d-chip-on {
        background: var(--fp3d-primary);
        color: var(--fp3d-primary-text);
      }
      .fp3d-furnish-bar {
        position: absolute;
        left: 50%;
        bottom: 16px;
        transform: translateX(-50%);
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: center;
        gap: 8px;
        max-width: calc(100% - 24px);
        padding: 8px 10px 8px 16px;
        border-radius: 999px;
        background: var(--fp3d-chrome);
        box-shadow: var(--fp3d-shadow);
        font-size: 13.5px;
      }
      .fp3d-size-select {
        font: inherit;
        color: var(--fp3d-text);
        background: var(--fp3d-chrome-solid);
        border: 1px solid var(--fp3d-line);
        border-radius: 999px;
        padding: 4px 10px;
      }
      .fp3d-size {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        font-size: 12px;
        color: var(--fp3d-muted);
      }
      .fp3d-size input {
        width: 58px;
        padding: 5px 6px;
        border: 1px solid rgba(127, 127, 127, 0.35);
        border-radius: 8px;
        background: transparent;
        color: inherit;
        font: inherit;
        font-size: 13px;
      }
      .fp3d-danger-chip {
        color: var(--fp3d-danger);
      }
      .fp3d-grow {
        flex: 1;
      }
      .fp3d-save {
        font-size: 12.5px;
        color: var(--fp3d-muted);
      }
      /* compact (#246 size classes): a short save line */
      @media (max-width: ${unsafeCSS(String(COMPACT_MAX_PX))}px) {
        .fp3d-save {
          padding-inline-end: 8px;
        }
        .fp3d-header {
          gap: 8px;
          padding-right: 8px;
        }
        .fp3d-save-text {
          overflow: hidden;
          text-overflow: ellipsis;
        }
      }
      /* phones (#249): one 52 px row, the save line a dot and, once saved, one word (#834) */
      @media ${unsafeCSS(PHONE_MEDIA)} {
        .fp3d-header {
          height: 52px;
          gap: 2px;
          padding: 0 4px 0 0;
        }
        .fp3d-save-text {
          position: absolute;
          width: 1px;
          height: 1px;
          overflow: hidden;
          clip-path: inset(50%);
          white-space: nowrap;
        }
        .fp3d-save-short {
          display: inline;
          font-size: 13px;
        }
        .fp3d-notices {
          padding: 6px 8px;
        }
        /* the text over the whole width with the buttons below it: beside three buttons it was one word wide (#729) */
        .fp3d-notices .fp3d-notice {
          flex-wrap: wrap;
        }
        .fp3d-notices .fp3d-notice span {
          flex: 1 0 100%;
        }
      }
      .fp3d-save-error {
        color: var(--fp3d-danger);
      }
      .fp3d-body {
        flex: 1;
        min-height: 0;
      }
      /* Settings loading: over the page behind, where its dialog will be (#496) */
      .fp3d-settings-wait {
        position: absolute;
        inset: 0;
        z-index: 50;
        display: grid;
        place-items: center;
        background: rgba(2, 6, 14, 0.55);
      }
      .fp3d-demo-chip {
        position: absolute;
        top: 8px;
        left: 50%;
        transform: translateX(-50%);
        z-index: 3;
        padding: 2px 10px;
        border-radius: 999px;
        font-size: 11px;
        letter-spacing: 0.04em;
        color: var(--fp3d-s-text, #e8f4ff);
        background: var(--fp3d-s-chrome, rgba(10, 20, 35, 0.72));
        border: 1px solid var(--fp3d-s-line, rgba(120, 200, 255, 0.35));
        pointer-events: auto;
        cursor: help;
      }
      /* a phone's own row stands at the top of the whole house: the chip below it, beside the holiday greeting */
      @media ${unsafeCSS(PHONE_MEDIA)} {
        .fp3d-shelf > .fp3d-demo-chip {
          top: calc(86px + env(safe-area-inset-top, 0px));
          left: auto;
          inset-inline-start: 14px;
          transform: none;
        }
        /* the power flow's key has that place (#871) */
        .fp3d-shelf > .fp3d-demo-chip[data-low] {
          top: calc(var(--flow-foot, 150px) + 6px);
        }
      }
      /* the height of the view bar's line at the foot, or of a phone's tab bar (#754, #813, components/view-bar.ts). What
         floats over the house keeps clear of it with the same numbers. They never change while one uses the page (#804). */
      .fp3d-stage-wrap {
        --vb-line: 64px;
        --vb-foot: 14px;
        --vb-panel: 414px;
        --vb-h: calc(var(--vb-foot) + var(--vb-line));
        position: relative;
        flex: 1;
        min-height: 0;
        display: flex;
        container-type: size;
        container-name: fp3d;
      }
      @media (pointer: coarse) {
        .fp3d-stage-wrap {
          --vb-line: 68px;
        }
      }
      @media ${unsafeCSS(SHORT_MEDIA)} {
        .fp3d-stage-wrap {
          --vb-line: 56px;
          --vb-foot: 8px;
        }
      }
      @media ${unsafeCSS(PHONE_MEDIA)} {
        .fp3d-stage-wrap {
          --vb-line: 80px;
          --vb-foot: var(--fp3d-safe-b);
        }
      }
      @media ${unsafeCSS(PHONE_MEDIA)} and (max-height: 700px) {
        .fp3d-stage-wrap {
          --vb-line: 64px;
        }
      }
      /* the rooms beside the house on a computer */
      .fp3d-column {
        --vb-column: 290px;
      }
      .fp3d-column h3d-view3d {
        margin-left: var(--vb-column);
      }
      :host(:dir(rtl)) .fp3d-column h3d-view3d {
        margin-left: 0;
        margin-right: var(--vb-column);
      }
      /* the past has its frame and its bar beside the rooms, not under them */
      .fp3d-column h3d-time-bar {
        inset-inline-start: var(--vb-column);
      }
      .fp3d-stage-wrap h3d-view3d {
        flex: 1;
      }
      /* at rest (#815) what stands over the house fades away; it comes back at once */
      .fp3d-stage-wrap.fp3d-rest > :not(h3d-view3d, h3d-rest-view) {
        opacity: 0;
        visibility: hidden;
        transition: opacity 1.4s ease, visibility 0s 1.4s;
      }
      .h3d-room-panel {
        position: absolute;
        top: 14px;
        right: 14px;
        bottom: 14px;
        width: min(400px, calc(100% - 28px));
        display: flex;
        flex-direction: column;
        justify-content: flex-start;
        pointer-events: none;
        /* over the view's passive overlays, the clock (#313) and the falling snow among them */
        z-index: 4;
      }
      .h3d-room-panel[data-away] {
        visibility: hidden;
      }
      /* where the rooms stand at the left, the line at the foot runs through below the room's panel */
      .fp3d-column:not(.fp3d-tt) > .h3d-room-panel {
        bottom: calc(var(--vb-h) + 8px);
      }
      /* ... and on an opened foldable or a small tablet, whose line needs the whole width (#819, view-bar.ts) */
      @container fp3d (max-width: 1100px) and (min-height: 501px) {
        .h3d-room-panel {
          bottom: calc(var(--vb-h) + 8px);
        }
      }
      h3d-view3d {
        --fp3d-bottom-inset: var(--vb-h);
      }
      /* the tiles above the line, unless this device wants them on a phone only (#863) */
      .fp3d-shelf {
        --vb-shelf: 72px;
      }
      @media ${unsafeCSS(SHORT_MEDIA)} {
        .fp3d-shelf {
          --vb-shelf: 0px;
        }
      }
      .fp3d-shelf h3d-view3d {
        --fp3d-bottom-inset: calc(var(--vb-h) + var(--vb-shelf));
      }
      .fp3d-now-check h3d-view3d {
        --fp3d-bottom-inset: calc(190px + var(--fp3d-safe-b));
      }
      .fp3d-clean h3d-view3d {
        --fp3d-bottom-inset: var(--fp3d-safe-b);
      }
      .fp3d-furnish-bar {
        bottom: calc(var(--vb-h) + 12px);
      }
      /* time travel: its bar at the foot; the rows of the view bar (without the line) and the room panel above it */
      .fp3d-tt > * {
        --fp3d-tt-h: 64px;
      }
      .fp3d-tt h3d-view3d {
        --fp3d-bottom-inset: calc(var(--vb-h) + var(--fp3d-tt-h));
      }
      .fp3d-tt .h3d-room-panel {
        bottom: calc(var(--fp3d-tt-h) + 6px);
      }
      @container fp3d (max-width: 1100px) and (min-height: 501px) {
        .fp3d-tt .h3d-room-panel {
          bottom: calc(var(--fp3d-tt-h) + var(--vb-h) + 8px);
        }
      }
      /* phones and portrait tablets: panel as a sheet at the bottom, the switches step aside */
      @container fp3d ((max-width: 700px) or ((orientation: portrait) and (max-width: 1000px))) {
        .h3d-room-panel {
          top: auto;
          left: 8px;
          right: 8px;
          /* on the view bar: the floors and the other rooms stay in reach */
          bottom: calc(var(--vb-h) + 8px);
          width: auto;
          /* dragged taller or shorter by its grab bar (#353) */
          height: var(--fp3d-sheet-h, 46%);
          max-height: calc(100% - var(--vb-h) - 60px);
          justify-content: flex-end;
        }
        .fp3d-tt .h3d-room-panel {
          bottom: calc(var(--fp3d-tt-h) + var(--vb-h) + 8px);
        }
        /* phones: the time bar takes two rows (its height here, the safe area included) (#257) */
        .fp3d-tt > * {
          --fp3d-tt-h: calc(120px + var(--fp3d-safe-b));
        }
        @media (pointer: coarse) {
          .fp3d-tt > * {
            --fp3d-tt-h: calc(138px + var(--fp3d-safe-b));
          }
        }
      }
      /* a tablet held upright: what sits at the foot of the picture (the clock, the navigation buttons) stands on the sheet */
      @container fp3d ((orientation: portrait) and (min-width: 701px) and (max-width: 1000px)) {
        .fp3d-room-open h3d-view3d {
          --fp3d-bottom-inset: calc(var(--vb-h) + var(--fp3d-sheet-h, 46%) + 8px);
        }
      }
      .fp3d-message,
      .fp3d-empty {
        padding: 32px 20px;
        color: var(--fp3d-muted);
        text-align: center;
      }
      .fp3d-way-back {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        min-height: 44px;
      }
      .fp3d-phone-only {
        display: none;
      }
      @media (max-width: 600px) {
        .fp3d-phone-only {
          display: block;
        }
      }
      .fp3d-empty {
        display: grid;
        justify-items: center;
        gap: 12px;
        margin: auto;
      }
      /* phones: the tab bar is one surface along the foot and never goes, so the picture ends above it */
      @media ${unsafeCSS(PHONE_MEDIA)} {
        .fp3d-tt {
          --vb-h: 0px;
        }
        h3d-view3d,
        .fp3d-clean h3d-view3d {
          --fp3d-bottom-inset: 0px;
          margin-bottom: var(--vb-h);
        }
        .fp3d-tt h3d-view3d {
          --fp3d-bottom-inset: 0px;
          margin-bottom: var(--fp3d-tt-h);
        }
        h3d-view3d[walking] {
          margin-bottom: 0;
        }
        .h3d-room-panel {
          left: 0;
          right: 0;
          bottom: var(--vb-h);
          /* it stands on the rows */
          --fp3d-rp-foot: 0;
          max-height: var(--rp-max);
          --rp-max: calc(100% - var(--vb-h) - var(--fp3d-tt-h, 0px) - 78px);
        }
        /* open it shows at least three rows, however low it was dragged (#776) */
        .h3d-room-panel {
          min-height: min(var(--rp-max), 410px, 52cqh);
        }
      }
      @media (pointer: coarse), ${unsafeCSS(PHONE_MEDIA)} {
        .fp3d-note-badge {
          min-width: 44px;
          height: 44px;
        }
      }
    `,
  ];
}

defineElement("home-3d-panel", Floorplan3dPanel);
